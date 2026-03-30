// FORCE ADMIN ID TO WORK
console.log("🛠️ INITIALIZING SOLANA TRENDING BOT...");

// Set admin ID
process.env.TELEGRAM_ADMIN_ID = "5938993848";
global.adminId = "5938993848";

console.log("✅ Admin ID set to: 5938993848");
console.log("📱 Bot will send notifications to THIS Telegram ID");

// Now import everything else
import TelegramBot from "node-telegram-bot-api";
import config from "./../config/index.js";
import { AdminCommands } from "./services/adminCommands.js";
import { AdminNotifier } from "./services/adminNotifier.js";
import paymentService from "./services/paymentService.js";
import dexService from "./services/dexService.js";
import { Formatters } from "./bot/utils/formatters.js";
import { Keyboards } from "./bot/utils/keyboards.js";

console.log(`🤖 ${config.app.name} v${config.app.version}`);
console.log(
  `👑 Admin: @${config.telegram.adminUsername} (${config.telegram.adminId})`,
);

// Initialize bot
const bot = new TelegramBot(config.telegram.botToken, {
  polling: true,
  request: {
    timeout: 60000,
  },
});

// Initialize services and state
const userSessions = new Map();
const boostedTokens = new Map();
const adminNotifier = new AdminNotifier(bot);
const adminCommands = new AdminCommands(
  bot,
  userSessions,
  boostedTokens,
  adminNotifier,
);

// Helper function to get or create user session
function getUserSession(userId) {
  if (!userSessions.has(userId)) {
    userSessions.set(userId, {
      userId,
      step: "idle",
      tokenCA: null,
      tokenInfo: null,
      selectedTier: null,
      createdAt: Date.now(),
      username: null,
    });
  }
  return userSessions.get(userId);
}

// ==================== BOT COMMANDS ====================

// START COMMAND
bot.onText(/\/start/, async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const username = msg.from.username;

  const session = getUserSession(userId);
  session.step = "idle";
  session.username = username;

  const welcomeMessage = `
⚡️ SOL Trending Fast-Track | TOS

@Trending & @SOLTrending  The largest trending platform in crypto.

📈 Boost your token visibility

⚡ How it works:
1️⃣ Send your token contract address
2️⃣ View token information
3️⃣ Select boost duration
4️⃣ Make payment
5️⃣ Go trending!


🚀 Drop your token CA below to get started
`;

  bot.sendMessage(chatId, welcomeMessage, {
    parse_mode: "Markdown",
    reply_markup: {
      inline_keyboard: [
        [{ text: "🚀 Start Boosting", callback_data: "start_boosting" }],
      ],
    },
  });

  // Notify admin of new user - WORKS FOR ALL USERS
  console.log(`👤 New user: @${username || "no-username"} (ID: ${userId})`);

  // Use simple notification
  try {
    await adminNotifier.sendSimpleNotification(
      `New user started:\n📛 @${username || "no-username"}\n🆔 ${userId}`,
    );
  } catch (error) {
    console.log(`⚠️ Could not notify admin: ${error.message}`);
  }
});

// HELP COMMAND
bot.onText(/\/help/, (msg) => {
  const chatId = msg.chat.id;

  const helpMessage = `
📖 *HOW TO USE SOLANA TRENDING BOT*

*Step-by-Step Guide:*

1️⃣ *Submit Your Token*
• Send your token's contract address (CA)
• Example: \`7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU\`
• We'll verify it on DexScreener

2️⃣ *Choose Your Tier*
• Select from 4 available tiers
• Each tier offers different duration & exposure
• Higher tiers = More visibility

3️⃣ *Make Payment*
• Send EXACT SOL amount to provided address
• Only send to the official bot wallet
• Click "✅ I've Paid" after sending

4️⃣ *Get Boosted*
• Your token will be promoted to trending
• Track performance via provided links
• Monitor in real-time

⚠️ *Important Notes:*
• Ensure token has sufficient liquidity (>$10k)
• Payment must be exact amount
• Keep transaction hash for reference
• Contact @${config.telegram.adminUsername} for support
• No refunds for incorrect payments

📋 *Available Commands:*
• /start - Start the bot & main menu
• /help - Show this guide
• /tiers - View all tiers with details
• /status - Check your active boosts
• /admin - Admin panel (admin only)

🔗 *Useful Links:*
• [How to find token CA](https://solscan.io/)
• [How to send SOL](https://docs.solana.com/wallet-guide)
• [Bot Support](tg://user?id=${config.telegram.adminId})
`;

  bot.sendMessage(chatId, helpMessage, { parse_mode: "Markdown" });
});

// TIERS COMMAND
bot.onText(/\/tiers/, (msg) => {
  const chatId = msg.chat.id;

  let tiersMessage = `
💎 *AVAILABLE BOOST TIERS* 💎

*Choose the perfect package for your token:*
`;

  Object.values(config.tiers).forEach((tier) => {
    tiersMessage += `
━━━━━━━━━━━━━━━━━━━━
${tier.name}
⏱️ *Duration:* ${tier.duration} hours
💰 *Price:* ${tier.price} SOL
📊 *Features:* ${tier.description}

`;
  });

  tiersMessage += `
━━━━━━━━━━━━━━━━━━━━
💡 *Recommendation:*
• New tokens → 🥉 Bronze
• Established tokens → 🥇 Gold  
• Maximum exposure → 💎 Platinum

📝 *Send your token contract address to begin!*
`;

  bot.sendMessage(chatId, tiersMessage, {
    parse_mode: "Markdown",
    reply_markup: Keyboards.getTierSelection(),
  });
});

// STATUS COMMAND
bot.onText(/\/status/, (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  const userBoosts = Array.from(boostedTokens.values()).filter(
    (boost) => boost.userId === userId,
  );

  if (userBoosts.length === 0) {
    const statusMessage = `
📊 *YOUR BOOST STATUS*

🔄 *Active Boosts:* 0
💰 *Total Spent:* 0 SOL
📈 *Tokens Boosted:* 0

💡 *Get started:*
1. Use /start to begin
2. Submit your token CA
3. Choose a tier
4. Make payment

🚀 *Boost your first token now!*
`;

    bot.sendMessage(chatId, statusMessage, { parse_mode: "Markdown" });
    return;
  }

  const activeBoosts = userBoosts.filter((b) => b.status === "active");
  const expiredBoosts = userBoosts.filter((b) => b.status === "expired");
  const totalSpent = userBoosts.reduce(
    (sum, boost) => sum + boost.tier.price,
    0,
  );

  let statusMessage = `
📊 *YOUR BOOST STATUS*

🔄 *Active Boosts:* ${activeBoosts.length}
⏸️ *Expired Boosts:* ${expiredBoosts.length}
💰 *Total Spent:* ${totalSpent.toFixed(2)} SOL
📈 *Tokens Boosted:* ${userBoosts.length}
`;

  if (activeBoosts.length > 0) {
    statusMessage += `\n🚀 *ACTIVE BOOSTS:*\n`;

    activeBoosts.forEach((boost, index) => {
      const timeLeft = Math.max(0, boost.expiresAt - Date.now());
      const hoursLeft = Math.floor(timeLeft / (1000 * 60 * 60));
      const minutesLeft = Math.floor(
        (timeLeft % (1000 * 60 * 60)) / (1000 * 60),
      );

      statusMessage += `
${index + 1}. *${boost.tokenInfo.symbol}*
   • Tier: ${boost.tier.name}
   • Time Left: ${hoursLeft}h ${minutesLeft}m
   • Started: ${new Date(boost.startedAt).toLocaleTimeString()}
`;
    });
  }

  statusMessage += `
━━━━━━━━━━━━━━━━━━━━
💡 *Need more boosts? Use /start*
`;

  bot.sendMessage(chatId, statusMessage, { parse_mode: "Markdown" });
});

// ADMIN COMMANDS
bot.onText(/\/admin/, (msg) => {
  adminCommands.handleCommand(msg);
});

bot.onText(/\/stats/, (msg) => {
  adminCommands.handleCommand(msg);
});

bot.onText(/\/users/, (msg) => {
  adminCommands.handleCommand(msg);
});

bot.onText(/\/boosts/, (msg) => {
  adminCommands.handleCommand(msg);
});

bot.onText(/\/revenue/, (msg) => {
  adminCommands.handleCommand(msg);
});

bot.onText(/\/notify/, (msg) => {
  adminCommands.handleCommand(msg);
});

bot.onText(/\/restart/, (msg) => {
  adminCommands.handleCommand(msg);
});

// TEST COMMAND
bot.onText(/\/testadmin/, async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  console.log(`\n🔍 ADMIN NOTIFICATION TEST REQUESTED BY ${userId}`);

  // Check if admin
  if (userId.toString() !== config.telegram.adminId) {
    // If not admin, send their details to admin
    await adminNotifier.sendSimpleNotification(
      `User tried /testadmin\n👤 User: @${
        msg.from.username || "no-username"
      }\n🆔 ID: ${userId}`,
    );

    bot.sendMessage(
      chatId,
      "❌ This command is for admin only. Your attempt has been logged.",
    );
    return;
  }

  const testTokenCA = "CJE9tBErXmJRNAfheqqgb6qtjXWVrHfqw3YdT98Npump";
  const testUser = {
    id: userId,
    username: msg.from.username || "admin_test_user",
  };

  // Send test notification
  bot.sendMessage(
    chatId,
    `🔍 Testing admin notifications...\n\nSending to: ${config.telegram.adminId}`,
  );

  try {
    console.log(
      `\n🚀 SENDING TEST NOTIFICATION TO ADMIN ${config.telegram.adminId}`,
    );

    await adminNotifier.sendPaymentRequest(
      testUser,
      testTokenCA,
      config.tiers.bronze,
    );

    bot.sendMessage(
      chatId,
      `✅ Test notification sent!\n\nYou should receive a Telegram message with:\n\n👤 User: @${testUser.username}\n🎯 Token CA: ${testTokenCA}\n💰 Amount: ${config.tiers.bronze.price} SOL\n\nCheck your Telegram messages NOW!`,
      {
        parse_mode: "Markdown",
      },
    );
  } catch (error) {
    console.error(`❌ Test failed:`, error);
    bot.sendMessage(
      chatId,
      `❌ Test failed: ${error.message}\n\nCheck console for details.`,
    );
  }
});

// ==================== MESSAGE HANDLERS ====================

// Handle token CA input
bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const username = msg.from.username;
  const text = msg.text;

  // Skip if message is a command
  if (text?.startsWith("/")) return;

  const session = getUserSession(userId);
  session.username = username;

  // Handle token CA submission - WORKS FOR ALL USERS
  if (
    session.step === "awaiting_token" ||
    (!session.step && text?.length > 30 && text?.length < 50)
  ) {
    try {
      const tokenCA = text.trim();

      // Show loading
      const loadingMsg = await bot.sendMessage(
        chatId,
        "🔍 Verifying token on DexScreener...",
      );

      // Get token info - WILL WORK FOR ALL TOKENS
      const tokenInfo = await dexService.getTokenInfo(tokenCA);

      // Update session
      session.tokenCA = tokenCA;
      session.tokenInfo = tokenInfo;
      session.step = "awaiting_tier";

      // Format token info
      const tokenMessage = Formatters.formatTokenInfo(tokenCA, tokenInfo);

      // Edit loading message with token info
      await bot.editMessageText(tokenMessage, {
        chat_id: chatId,
        message_id: loadingMsg.message_id,
        parse_mode: "Markdown",
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "✅ Select Tier & Continue",
                callback_data: "proceed_to_tier",
              },
            ],
            [{ text: "🔄 Submit Different Token", callback_data: "new_token" }],
          ],
        },
      });

      // Notify admin with TOKEN CA - WILL WORK FOR ALL USERS
      await adminNotifier.sendTokenSubmission(msg.from, tokenCA, tokenInfo);
    } catch (error) {
      console.error("Token verification error:", error.message);

      // Even if there's an error, create basic token info and notify admin
      const basicTokenInfo = {
        symbol: "UNKNOWN",
        name: "Unknown Token",
        price: 0,
        priceChangePercent: 0,
        liquidity: 0,
        url: "#",
        chartUrl: "#",
      };

      session.tokenCA = text.trim();
      session.tokenInfo = basicTokenInfo;
      session.step = "awaiting_tier";

      // Still notify admin
      await adminNotifier.sendTokenSubmission(
        msg.from,
        text.trim(),
        basicTokenInfo,
      );

      bot.sendMessage(
        chatId,
        `⚠️ *Token submitted*\n\nCould not verify on DexScreener.\n\n🔗 *Token CA:* \`${text
          .trim()
          .substring(
            0,
            20,
          )}...\`\n\n💎 *You can still proceed with boosting.*\n👇 *Click 'Select Tier & Continue'*`,
        {
          parse_mode: "Markdown",
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: "✅ Select Tier & Continue",
                  callback_data: "proceed_to_tier",
                },
              ],
            ],
          },
        },
      );
    }
    return;
  }

  // Handle TX hash input for manual verification
  if (session.step === "awaiting_tx_hash" && text?.length > 30) {
    const transactionHash = text.trim();

    // Notify admin about manual TX hash submission
    await adminNotifier.sendSimpleNotification(
      `Manual TX Hash Submitted\n👤 User: @${
        username || "no-username"
      } (ID: ${userId})\n🎯 Token: ${
        session.tokenCA
      }\n🔗 TX: ${transactionHash.substring(0, 20)}...`,
    );

    bot.sendMessage(
      chatId,
      `✅ Transaction hash received!\n\n🔗 *TX Submitted:* \`${transactionHash.substring(
        0,
        20,
      )}...\`\n\nOur team will verify your payment manually and activate your boost soon.\n\n📞 Contact @Soltrending_service for updates.`,
      { parse_mode: "Markdown" },
    );

    session.step = "waiting_manual_verification";
    return;
  }

  if (text && session.step === "idle") {
    // User sent random message
    bot.sendMessage(
      chatId,
      "🤔 I didn't understand that.\n\nClick '🚀 Start Boosting' or use /help for instructions.",
    );
  }
});

// ==================== CALLBACK QUERIES ====================

bot.on("callback_query", async (callbackQuery) => {
  const msg = callbackQuery.message;
  const chatId = msg.chat.id;
  const userId = callbackQuery.from.id;
  const username = callbackQuery.from.username;
  const data = callbackQuery.data;

  const session = getUserSession(userId);
  session.username = username;

  try {
    // Handle start boosting
    if (data === "start_boosting") {
      session.step = "awaiting_token";
      bot.sendMessage(
        chatId,
        "📥 *Please send your token's contract address (CA):*\n\nExample: `7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU`\n\nYou can find it on:\n• Solscan.io\n• DexScreener.com\n• Birdeye.so",
        {
          parse_mode: "Markdown",
        },
      );
      bot.answerCallbackQuery(callbackQuery.id, {
        text: "Waiting for token address...",
      });
      return;
    }

    // Handle view tiers
    if (data === "view_tiers") {
      let tiersMessage = `
💎 *SELECT YOUR BOOST TIER*

*Choose the perfect package:*
`;

      Object.values(config.tiers).forEach((tier) => {
        tiersMessage += `
━━━━━━━━━━━━━━━━━━━━
${tier.name}
⏱️ *Duration:* ${tier.duration} hours
💰 *Price:* ${tier.price} SOL

`;
      });

      tiersMessage += `
━━━━━━━━━━━━━━━━━━━━
💡 *Recommendation:*
• Bronze = Good start
• Gold = Best value  
• Platinum = Maximum exposure
`;

      bot.editMessageText(tiersMessage, {
        chat_id: chatId,
        message_id: msg.message_id,
        parse_mode: "Markdown",
        reply_markup: Keyboards.getTierSelection(),
      });
      bot.answerCallbackQuery(callbackQuery.id);
      return;
    }

    // Handle check status
    if (data === "check_status") {
      const userBoosts = Array.from(boostedTokens.values()).filter(
        (boost) => boost.userId === userId && boost.status === "active",
      );

      if (userBoosts.length === 0) {
        bot.answerCallbackQuery(callbackQuery.id, {
          text: "No active boosts found",
          show_alert: true,
        });
        bot.sendMessage(
          chatId,
          "You have no active boosts. Click '🚀 Start Boosting' to begin!",
        );
      } else {
        let statusMessage = `📊 *YOUR ACTIVE BOOSTS*\n\n`;
        userBoosts.forEach((boost, index) => {
          const timeLeft = Math.max(0, boost.expiresAt - Date.now());
          const hoursLeft = Math.floor(timeLeft / (1000 * 60 * 60));
          const minutesLeft = Math.floor(
            (timeLeft % (1000 * 60 * 60)) / (1000 * 60),
          );

          statusMessage += `${index + 1}. *${boost.tokenInfo.symbol}*\n`;
          statusMessage += `   • Tier: ${boost.tier.name}\n`;
          statusMessage += `   • Time Left: ${hoursLeft}h ${minutesLeft}m\n`;
          statusMessage += `   • Started: ${new Date(
            boost.startedAt,
          ).toLocaleTimeString()}\n\n`;
        });

        bot.sendMessage(chatId, statusMessage, { parse_mode: "Markdown" });
        bot.answerCallbackQuery(callbackQuery.id);
      }
      return;
    }

    // Handle show help
    if (data === "show_help") {
      bot.answerCallbackQuery(callbackQuery.id, {
        text: "Opening help guide...",
      });
      bot.sendMessage(chatId, "📖 Type /help for the complete user guide!");
      return;
    }

    // Handle proceed to tier
    if (data === "proceed_to_tier") {
      if (!session.tokenCA) {
        bot.answerCallbackQuery(callbackQuery.id, {
          text: "No token selected. Start over.",
        });
        return;
      }

      let tiersMessage = `
💎 *SELECT TIER FOR ${session.tokenInfo.symbol.toUpperCase()}*

*Token Details:*
• Symbol: ${session.tokenInfo.symbol}
• Price: $${Number(session.tokenInfo.price).toFixed(8)}
• Liquidity: ${Formatters.formatCurrency(session.tokenInfo.liquidity)}

*Available Tiers:*
`;

      Object.values(config.tiers).forEach((tier) => {
        tiersMessage += `
━━━━━━━━━━━━━━━━━━━━
${tier.name}
⏱️ *Duration:* ${tier.duration} hours
💰 *Price:* ${tier.price} SOL
`;
      });

      bot.editMessageText(tiersMessage, {
        chat_id: chatId,
        message_id: msg.message_id,
        parse_mode: "Markdown",
        reply_markup: Keyboards.getTierSelection(),
      });
      bot.answerCallbackQuery(callbackQuery.id);
      return;
    }

    // Handle new token
    if (data === "new_token") {
      session.step = "awaiting_token";
      session.tokenCA = null;
      session.tokenInfo = null;
      bot.sendMessage(
        chatId,
        "🔄 *Send new token contract address:*\n\nExample: `7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU`",
        {
          parse_mode: "Markdown",
        },
      );
      bot.answerCallbackQuery(callbackQuery.id);
      return;
    }

    // Handle tier selection - THIS WILL SEND NOTIFICATION FOR ALL USERS
    if (data.startsWith("tier_")) {
      const tierName = data.replace("tier_", "");
      const tier = config.tiers[tierName];

      if (!tier) {
        bot.answerCallbackQuery(callbackQuery.id, {
          text: "Invalid tier selected",
        });
        return;
      }

      if (!session.tokenCA) {
        bot.answerCallbackQuery(callbackQuery.id, {
          text: "No token selected. Start over.",
        });
        return;
      }

      session.selectedTier = tier;
      session.step = "awaiting_payment";

      console.log(
        `💰 User ${userId} selected ${tier.name} for token: ${session.tokenCA}`,
      );

      // Show payment instructions
      const paymentMessage = Formatters.formatPaymentInstructions(
        config.solana.walletAddress,
        tier,
      );

      bot.editMessageText(paymentMessage, {
        chat_id: chatId,
        message_id: msg.message_id,
        parse_mode: "Markdown",
        reply_markup: Keyboards.getPaymentOptions(config.solana.walletAddress),
      });

      bot.answerCallbackQuery(callbackQuery.id);

      // SEND ADMIN NOTIFICATION WITH TOKEN CA - WORKS FOR ALL USERS
      await adminNotifier.sendPaymentRequest(
        { id: userId, username: username || "no-username" },
        session.tokenCA,
        tier,
      );

      return;
    }

    // Handle payment check
    if (data === "check_payment") {
      if (!session.selectedTier || !session.tokenCA) {
        bot.answerCallbackQuery(callbackQuery.id, {
          text: "Session expired. Start over.",
        });
        return;
      }

      // Show checking progress
      let checkCount = 0;
      const maxChecks = 10;

      const progressMsg = await bot.sendMessage(
        chatId,
        Formatters.formatPaymentCheckProgress(0, maxChecks),
      );

      // Check payment
      const checkInterval = setInterval(async () => {
        checkCount++;

        // Update progress
        await bot.editMessageText(
          Formatters.formatPaymentCheckProgress(checkCount, maxChecks),
          {
            chat_id: chatId,
            message_id: progressMsg.message_id,
            parse_mode: "Markdown",
          },
        );

        // Check payment
        const result = await paymentService.verifyPayment(
          userId,
          session.selectedTier.price,
        );

        if (result.verified) {
          clearInterval(checkInterval);

          // Update session
          session.step = "boost_active";

          // Create boost record
          const boostId = `${session.tokenCA}_${Date.now()}`;
          const boostData = {
            id: boostId,
            userId,
            tokenCA: session.tokenCA,
            tokenInfo: session.tokenInfo,
            tier: session.selectedTier,
            amount: result.amount,
            transactionHash: result.transactionHash,
            status: "active",
            startedAt: Date.now(),
            expiresAt:
              Date.now() + session.selectedTier.duration * 60 * 60 * 1000,
          };

          boostedTokens.set(boostId, boostData);

          // Show success message
          const successMessage = Formatters.formatPaymentVerified(
            session.selectedTier,
            result.transactionHash,
            result.amount,
          );

          bot.editMessageText(successMessage, {
            chat_id: chatId,
            message_id: progressMsg.message_id,
            parse_mode: "Markdown",
          });

          // Send BOOSTED confirmation
          const boostMessage = `
🚀 *BOOST ACTIVATED!* 🚀

✅ *Payment Verified & Boost Started!*

🎯 *Token:* ${session.tokenInfo.symbol}
💎 *Tier:* ${session.selectedTier.name}
⏱️ *Duration:* ${session.selectedTier.duration} hours
💰 *Amount:* ${session.selectedTier.price} SOL

📈 *Your token is now BOOSTED to trending!*

🔗 *Track Performance:*
• [📊 DexScreener](${session.tokenInfo.url})
• [🔍 Solscan](https://solscan.io/token/${session.tokenCA})
• [📈 Chart](${session.tokenInfo.chartUrl})

⏰ *Boost ends:* ${new Date(boostData.expiresAt).toLocaleString()}

🎉 *Thank you for using Solana Trending Bot!*
`;

          bot.sendMessage(chatId, boostMessage, {
            parse_mode: "Markdown",
            reply_markup: {
              inline_keyboard: [
                [
                  {
                    text: "📊 Track on DexScreener",
                    url: session.tokenInfo.url,
                  },
                ],
                [
                  {
                    text: "🔍 View on Solscan",
                    url: `https://solscan.io/token/${session.tokenCA}`,
                  },
                ],
              ],
            },
          });

          // SEND ADMIN NOTIFICATIONS - WORKS FOR ALL USERS
          await adminNotifier.sendPaymentVerified(
            { id: userId, username: username || "no-username" },
            session.tokenCA,
            session.selectedTier,
            result.transactionHash,
          );

          await adminNotifier.sendBoostActivated(
            { id: userId, username: username || "no-username" },
            session.tokenCA,
            session.selectedTier,
            session.selectedTier.duration,
          );
        } else if (checkCount >= maxChecks) {
          clearInterval(checkInterval);

          // Payment failed - show options
          const failureMessage = `
❌ *Payment Verification Failed*

We couldn't find your payment of *${session.selectedTier.price} SOL*.

🔍 *What to do next:*

1️⃣ *Retry Check* - If you just sent payment, wait 2 minutes
2️⃣ *Input TX Hash* - Send your transaction hash manually  
3️⃣ *Contact Support* - Get help with payment issues

👇 *Choose an option below:*
`;

          bot.editMessageText(failureMessage, {
            chat_id: chatId,
            message_id: progressMsg.message_id,
            parse_mode: "Markdown",
            reply_markup: {
              inline_keyboard: [
                [
                  {
                    text: "🔄 Retry Payment Check",
                    callback_data: "retry_payment_check",
                  },
                  { text: "📝 Input TX Hash", callback_data: "input_tx_hash" },
                ],
                [
                  {
                    text: "📞 Contact @Soltrending_service",
                    url: "https://t.me/Soltrending_service",
                  },
                ],
                [{ text: "🏠 Back to Start", callback_data: "back_to_start" }],
              ],
            },
          });
        }
      }, 5000); // Check every 5 seconds

      bot.answerCallbackQuery(callbackQuery.id);
      return;
    }

    // Handle retry payment check
    if (data === "retry_payment_check") {
      if (!session.selectedTier || !session.tokenCA) {
        bot.answerCallbackQuery(callbackQuery.id, { text: "Session expired" });
        return;
      }

      bot.answerCallbackQuery(callbackQuery.id, {
        text: "Retrying payment check...",
      });

      // Show payment instructions again
      const paymentMessage = Formatters.formatPaymentInstructions(
        config.solana.walletAddress,
        session.selectedTier,
      );

      bot.editMessageText(paymentMessage, {
        chat_id: chatId,
        message_id: msg.message_id,
        parse_mode: "Markdown",
        reply_markup: Keyboards.getPaymentOptions(config.solana.walletAddress),
      });

      return;
    }

    // Handle input TX hash
    if (data === "input_tx_hash") {
      session.step = "awaiting_tx_hash";

      bot.editMessageText(
        `📝 *Please send your transaction hash (TX ID):*\n\nSend the exact transaction hash from your wallet.\n\nExample: \`5verv...8hjsd\`\n\n⚠️ *Make sure you sent exactly ${session.selectedTier.price} SOL*`,
        {
          chat_id: chatId,
          message_id: msg.message_id,
          parse_mode: "Markdown",
        },
      );

      bot.answerCallbackQuery(callbackQuery.id, {
        text: "Waiting for TX hash...",
      });
      return;
    }

    // Handle back to start
    if (data === "back_to_start") {
      session.step = "idle";
      session.selectedTier = null;

      const welcomeMessage = `
⚡️ SOL Trending Fast-Track | TOS

@Trending & @SOLTrending  The largest trending platform in crypto.

📈 Boost your token visibility

⚡ How it works:
1️⃣ Send your token contract address
2️⃣ View token information
3️⃣ Select boost duration
4️⃣ Make payment
5️⃣ Go trending!


🚀 Drop your token CA below to get started
`;

      bot.editMessageText(welcomeMessage, {
        chat_id: chatId,
        message_id: msg.message_id,
        parse_mode: "Markdown",
        reply_markup: {
          inline_keyboard: [
            [{ text: "🚀 Start Boosting", callback_data: "start_boosting" }],
          ],
        },
      });

      bot.answerCallbackQuery(callbackQuery.id);
      return;
    }

    // Handle cancel payment
    if (data === "cancel_payment") {
      session.step = "idle";
      session.selectedTier = null;

      bot.editMessageText("❌ Payment cancelled. Use /start to begin again.", {
        chat_id: chatId,
        message_id: msg.message_id,
      });
      bot.answerCallbackQuery(callbackQuery.id);
      return;
    }

    // Handle copy wallet address
    if (data.startsWith("copy_")) {
      const walletAddress = data.replace("copy_", "");
      bot.answerCallbackQuery(callbackQuery.id, {
        text: `✅ Wallet address copied!\n\n${walletAddress.substring(
          0,
          10,
        )}...`,
        show_alert: true,
      });
      return;
    }

    bot.answerCallbackQuery(callbackQuery.id);
  } catch (error) {
    console.error("Callback error:", error);
    bot.answerCallbackQuery(callbackQuery.id, { text: "An error occurred" });
  }
});

// ==================== ERROR HANDLING ====================

bot.on("polling_error", (error) => {
  console.error("❌ Polling error:", error);
});

// ==================== START BOT ====================

console.log("✅ All handlers registered");
console.log("🤖 Bot is now running...");

// Get bot info
bot
  .getMe()
  .then((botInfo) => {
    console.log(`🤖 Bot username: @${botInfo.username}`);
    console.log(
      `👑 Admin notifications will go to: ${config.telegram.adminId}`,
    );
    console.log("📡 Waiting for messages...");
    console.log("💡 Send /testadmin to test admin notifications");
  })
  .catch((error) => {
    console.error("❌ Failed to get bot info:", error);
  });

// ==================== RENDER PORT FIX ====================

// Small HTTP server so Render detects an open port
import express from "express";

const app = express();
const PORT = process.env.PORT || 3000;

app.get("/", (req, res) => {
  res.send("🤖 Solana Trending Bot is running");
});

app.listen(PORT, () => {
  console.log(`🌐 Web server running on port ${PORT}`);
});

import axios from "axios";

const SERVICE_URL = process.env.RENDER_EXTERNAL_URL;

setInterval(
  async () => {
    try {
      await axios.get(SERVICE_URL);
      console.log("🔄 Self-ping successful");
    } catch (error) {
      console.log("⚠️ Self-ping failed:", error.message);
    }
  },
  10 * 60 * 1000,
); // every 10 minutes
