import config from "../../config/index.js";
import { Formatters } from "../utils/formatters.js";
import { Keyboards } from "../utils/keyboards.js";
import paymentService from "../../services/paymentService.js";
import { AdminNotifier } from "../../services/adminNotifier.js";

export class CallbackHandler {
  constructor(bot, userSessions, boostedTokens) {
    this.bot = bot;
    this.userSessions = userSessions;
    this.boostedTokens = boostedTokens;
    this.adminNotifier = new AdminNotifier(bot);
    this.paymentChecks = new Map();
  }

  async handleCallback(callbackQuery) {
    const data = callbackQuery.data;
    const userId = callbackQuery.from.id;
    const session = this.userSessions.get(userId);

    try {
      if (data.startsWith("tier_")) {
        await this.handleTierSelection(callbackQuery, session);
      } else if (data === "check_payment") {
        await this.handlePaymentCheck(callbackQuery, session);
      } else if (data.startsWith("copy_")) {
        await this.handleCopyAddress(callbackQuery);
      } else if (data === "cancel_payment") {
        await this.handleCancelPayment(callbackQuery);
      } else if (data === "bind_group") {
        await this.handleBindGroup(callbackQuery, session);
      } else if (data === "skip_group") {
        await this.handleSkipGroup(callbackQuery, session);
      }
    } catch (error) {
      console.error("Callback error:", error);
      this.bot.answerCallbackQuery(callbackQuery.id, {
        text: "An error occurred",
      });
    }
  }

  async handleTierSelection(callbackQuery, session) {
    if (!session) return;

    const tierType = callbackQuery.data.replace("tier_", "");
    const tier = config.tiers[tierType];

    if (!tier) return;

    // Update session
    session.selectedTier = tier;
    session.step = 4;
    this.userSessions.set(callbackQuery.from.id, session);

    await this.bot.answerCallbackQuery(callbackQuery.id, {
      text: `Selected: ${tier.name}`,
    });

    // Send payment instructions
    const paymentMessage = Formatters.formatPaymentInstructions(
      config.solana.walletAddress,
      tier
    );

    await this.bot.sendMessage(callbackQuery.from.id, paymentMessage, {
      parse_mode: "Markdown",
      reply_markup: Keyboards.getPaymentOptions(config.solana.walletAddress),
    });

    // Notify admin
    await this.adminNotifier.sendPaymentRequest(
      { id: callbackQuery.from.id, username: session.username },
      session.tokenCA,
      tier
    );
  }

  async handlePaymentCheck(callbackQuery, session) {
    if (!session) return;

    await this.bot.answerCallbackQuery(callbackQuery.id, {
      text: "Checking for payment...",
    });

    // Show checking animation
    const checkMsg = await this.bot.sendMessage(
      callbackQuery.from.id,
      "🔍 *Checking for payment...*\n\n" +
        "⏳ Please wait while we verify your transaction...",
      { parse_mode: "Markdown" }
    );

    // Start payment verification with retries
    await this.verifyPaymentWithRetry(
      callbackQuery.from.id,
      session,
      checkMsg.message_id
    );
  }

  async verifyPaymentWithRetry(userId, session, messageId) {
    const maxRetries = 30; // Check for 5 minutes (30 * 10 seconds)
    let retries = 0;

    const checkInterval = setInterval(async () => {
      retries++;

      try {
        // Update message with rotating icon
        const icons = ["🔍", "⏳", "📡", "🔎"];
        const icon = icons[retries % icons.length];

        await this.bot.editMessageText(
          `${icon} *Checking for payment...*\n\n` +
            `⏱️ Checking attempt ${retries}/${maxRetries}\n` +
            `${Formatters.formatProgressBar((retries / maxRetries) * 100)}`,
          {
            chat_id: userId,
            message_id: messageId,
            parse_mode: "Markdown",
          }
        );

        // Check payment
        const paymentResult = await paymentService.verifyPayment(
          userId,
          session.selectedTier.price
        );

        if (paymentResult.verified) {
          clearInterval(checkInterval);
          await this.processVerifiedPayment(
            userId,
            session,
            messageId,
            paymentResult
          );
          return;
        }

        if (retries >= maxRetries) {
          clearInterval(checkInterval);
          await this.handlePaymentTimeout(userId, messageId);
        }
      } catch (error) {
        console.error("Payment check error:", error);
      }
    }, 10000); // Check every 10 seconds
  }

  async processVerifiedPayment(userId, session, messageId, paymentResult) {
    // Update message
    await this.bot.editMessageText(
      "✅ *Payment Verified!*\n\n" +
        `💎 Tier: ${session.selectedTier.name}\n` +
        `💰 Amount: ${paymentResult.amount} SOL\n` +
        `⏰ Time: ${paymentResult.timestamp.toLocaleString()}\n` +
        `🔗 TX: ${paymentResult.transactionHash.substring(0, 20)}...\n\n` +
        "🚀 *Activating boost...*",
      {
        chat_id: userId,
        message_id: messageId,
        parse_mode: "Markdown",
      }
    );

    // Activate boost
    await this.activateBoost(userId, session, paymentResult.transactionHash);

    // Notify admin
    await this.adminNotifier.sendPaymentVerified(
      { id: userId, username: session.username },
      session.tokenCA,
      session.selectedTier,
      paymentResult.transactionHash
    );

    // Send final confirmation
    setTimeout(async () => {
      await this.bot.editMessageText(
        Formatters.formatBoostConfirmation(
          session.tokenInfo,
          session.selectedTier,
          session.groupName
        ),
        {
          chat_id: userId,
          message_id: messageId,
          parse_mode: "Markdown",
        }
      );
    }, 2000);
  }

  async activateBoost(userId, session, transactionHash) {
    const expiresAt =
      Date.now() + session.selectedTier.duration * 60 * 60 * 1000;

    // Store boost
    this.boostedTokens.set(session.tokenCA, {
      userId: userId,
      tokenInfo: session.tokenInfo,
      tier: session.selectedTier,
      groupId: session.groupId,
      groupName: session.groupName,
      transactionHash: transactionHash,
      expiresAt: expiresAt,
      activatedAt: new Date(),
      status: "active",
    });

    // Send to group if bound
    if (session.groupId) {
      const groupMessage = `
🚀 **TRENDING BOOST ACTIVATED**

🎯 *Token:* ${session.tokenInfo.symbol} (${session.tokenInfo.name})
💎 *Tier:* ${session.selectedTier.name}
⏱️ *Duration:* ${session.selectedTier.duration} hours

🔗 *Links:*
• [📈 Live Chart](${session.tokenInfo.chartUrl})
• [🔍 Solscan](https://solscan.io/token/${session.tokenCA})

━━━━━━━━━━━━━━━━━━━━
⭐ *This token is now trending!*
━━━━━━━━━━━━━━━━━━━━
`;

      await this.bot.sendMessage(session.groupId, groupMessage, {
        parse_mode: "Markdown",
      });
    }

    // Clear session
    this.userSessions.delete(userId);
  }

  async handlePaymentTimeout(userId, messageId) {
    await this.bot.editMessageText(
      "❌ *Payment Not Found*\n\n" +
        "We could not verify your payment.\n\n" +
        "⚠️ *Please ensure:*\n" +
        "• You sent the exact amount\n" +
        "• Transaction is confirmed\n" +
        "• You used Solana mainnet\n\n" +
        "Try again or contact support.",
      {
        chat_id: userId,
        message_id: messageId,
        parse_mode: "Markdown",
      }
    );
  }

  async handleCopyAddress(callbackQuery) {
    const walletAddress = callbackQuery.data.replace("copy_", "");

    await this.bot.answerCallbackQuery(callbackQuery.id, {
      text: "Address copied to clipboard!",
      show_alert: false,
    });

    // Send the address in a way user can copy
    await this.bot.sendMessage(
      callbackQuery.from.id,
      `📋 *Copy this address:*\n\n\`${walletAddress}\``,
      { parse_mode: "Markdown" }
    );
  }

  async handleCancelPayment(callbackQuery) {
    const userId = callbackQuery.from.id;

    await this.bot.answerCallbackQuery(callbackQuery.id, {
      text: "Payment cancelled",
    });

    await this.bot.sendMessage(
      userId,
      "❌ *Payment cancelled.*\n\nUse /start to begin again.",
      { parse_mode: "Markdown" }
    );

    this.userSessions.delete(userId);
  }

  async handleBindGroup(callbackQuery, session) {
    if (!session) return;

    session.step = 2.1;
    this.userSessions.set(callbackQuery.from.id, session);

    await this.bot.answerCallbackQuery(callbackQuery.id);

    await this.bot.sendMessage(
      callbackQuery.from.id,
      `👥 *Group Binding Instructions*\n\n` +
        `1. Add @${this.bot.options.username} to your group\n` +
        `2. Make me an admin\n` +
        `3. Type \`/bind\` in the group\n\n` +
        `*Or type \`/skip\` to continue without group*`,
      { parse_mode: "Markdown" }
    );
  }

  async handleSkipGroup(callbackQuery, session) {
    if (!session) return;

    session.groupId = null;
    session.step = 3;
    this.userSessions.set(callbackQuery.from.id, session);

    await this.bot.answerCallbackQuery(callbackQuery.id);

    await this.bot.sendMessage(
      callbackQuery.from.id,
      "⏭️ *Skipped group binding.*\n\nSelect your boost tier:",
      { parse_mode: "Markdown" }
    );

    // Show tier selection
    const tiers = config.tiers;
    let tierMessage = `💎 **SELECT BOOST TIER**\n\n`;

    Object.values(tiers).forEach((tier) => {
      tierMessage += `*${tier.name}*\n`;
      tierMessage += `Duration: ${tier.duration}h\n`;
      tierMessage += `Price: ${tier.price} SOL\n\n`;
    });

    await this.bot.sendMessage(callbackQuery.from.id, tierMessage, {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: `${tiers.bronze.name} - ${tiers.bronze.price} SOL`,
              callback_data: "tier_bronze",
            },
          ],
          [
            {
              text: `${tiers.silver.name} - ${tiers.silver.price} SOL`,
              callback_data: "tier_silver",
            },
          ],
          [
            {
              text: `${tiers.gold.name} - ${tiers.gold.price} SOL`,
              callback_data: "tier_gold",
            },
          ],
          [
            {
              text: `${tiers.platinum.name} - ${tiers.platinum.price} SOL`,
              callback_data: "tier_platinum",
            },
          ],
        ],
      },
    });
  }
}
