import config from "../../../config/index.js";
import { Formatters } from "../utils/formatters.js";
import { Keyboards } from "../utils/keyboards.js";
import dexService from "../../services/dexService.js";
import paymentService from "../../services/paymentService.js";
import { AdminNotifier } from "../../services/adminNotifier.js";

export class CommandHandler {
  constructor(bot, userSessions, boostedTokens) {
    this.bot = bot;
    this.userSessions = userSessions;
    this.boostedTokens = boostedTokens;
    this.adminNotifier = new AdminNotifier(bot);
    this.paymentChecks = new Map(); // Store payment check intervals
  }

  async handleStart(msg) {
    const userId = msg.from.id;

    if (msg.chat.type !== "private") {
      this.bot.sendMessage(msg.chat.id, "Please use /start in private chat.");
      return;
    }

    this.userSessions.set(userId, {
      step: 1,
      userId: userId,
      username: msg.from.username,
      chatId: msg.chat.id,
      createdAt: new Date(),
    });

    const welcomeMessage = `
🚀 **Welcome to Solana Trending Bot** 🚀

📈 *Boost your token to trending status*

👇 *Send your token contract address to begin:*
`;

    this.bot.sendMessage(msg.chat.id, welcomeMessage, {
      parse_mode: "Markdown",
    });
  }

  async handleTokenInput(msg) {
    const userId = msg.from.id;
    const session = this.userSessions.get(userId);

    if (!session || session.step !== 1) return;

    const tokenCA = msg.text.trim();

    // Validate Solana address
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(tokenCA)) {
      this.bot.sendMessage(msg.chat.id, "❌ Invalid Solana address format.");
      return;
    }

    // Show loading
    let loadingMsg;
    try {
      loadingMsg = await this.bot.sendMessage(
        msg.chat.id,
        "🔍 *Fetching token information...*",
        { parse_mode: "Markdown" }
      );
    } catch (error) {
      console.error("Error sending loading message:", error);
      // Continue without loading message
    }

    try {
      // Get token info from DexScreener
      const tokenInfo = await dexService.getTokenInfo(tokenCA);

      // Update session
      session.step = 2;
      session.tokenCA = tokenCA;
      session.tokenInfo = tokenInfo;
      this.userSessions.set(userId, session);

      // Delete loading message if it exists
      if (loadingMsg) {
        try {
          await this.bot.deleteMessage(msg.chat.id, loadingMsg.message_id);
        } catch (deleteError) {
          // Message might already be deleted, ignore the error
          if (
            deleteError.response &&
            deleteError.response.body &&
            deleteError.response.body.error_code === 400 &&
            deleteError.response.body.description.includes(
              "message to delete not found"
            )
          ) {
            console.log("Loading message already deleted, continuing...");
          } else {
            console.error(
              "Error deleting loading message:",
              deleteError.message
            );
          }
        }
      }

      // Send token information with image
      const tokenMessage = Formatters.formatTokenInfo(tokenCA, tokenInfo);

      // Try to send with image if available
      if (tokenInfo.imageUrl) {
        try {
          await this.bot.sendPhoto(msg.chat.id, tokenInfo.imageUrl, {
            caption: tokenMessage,
            parse_mode: "Markdown",
          });
        } catch (error) {
          // If image fails, send text only
          await this.bot.sendMessage(msg.chat.id, tokenMessage, {
            parse_mode: "Markdown",
          });
        }
      } else {
        await this.bot.sendMessage(msg.chat.id, tokenMessage, {
          parse_mode: "Markdown",
        });
      }

      // Send bind/skip options
      const bindMessage = `
👥 **Would you like to bind this boost to a Telegram group?**

✅ *Benefits:*
• Automatic announcements in your group
• Community engagement
• Increased visibility

*Choose an option:*
`;

      await this.bot.sendMessage(msg.chat.id, bindMessage, {
        parse_mode: "Markdown",
        reply_markup: Keyboards.getBindSkipOptions(),
      });

      // Notify admin about token submission
      await this.adminNotifier.sendTokenSubmission(
        { id: userId, username: msg.from.username },
        tokenCA,
        tokenInfo
      );
    } catch (error) {
      // Delete loading message if it exists
      if (loadingMsg) {
        try {
          await this.bot.deleteMessage(msg.chat.id, loadingMsg.message_id);
        } catch (deleteError) {
          // Ignore deletion errors
        }
      }

      console.error("Token info fetch error:", error);
      this.bot.sendMessage(
        msg.chat.id,
        "❌ Could not fetch token information. Please check the address and try again."
      );
    }
  }

  handleBind(msg) {
    if (msg.chat.type === "private") {
      this.bot.sendMessage(
        msg.chat.id,
        "❌ Use /bind in a group, not private chat."
      );
      return;
    }

    const userId = msg.from.id;
    const session = this.userSessions.get(userId);

    if (!session) {
      this.bot.sendMessage(
        msg.chat.id,
        "❌ Please start with /start in DM first."
      );
      return;
    }

    // Update session
    session.groupId = msg.chat.id;
    session.groupName = msg.chat.title;
    session.step = 3;
    this.userSessions.set(userId, session);

    // Notify group
    this.bot.sendMessage(
      msg.chat.id,
      `✅ **Group linked!**\n\nAnnouncements will be posted here.`,
      { parse_mode: "Markdown" }
    );

    // Show tier selection to user
    this.showTierSelection(userId);
  }

  handleSkip(msg) {
    if (msg.chat.type !== "private") return;

    const userId = msg.from.id;
    const session = this.userSessions.get(userId);

    if (!session) {
      this.bot.sendMessage(msg.chat.id, "❌ Start with /start first.");
      return;
    }

    session.groupId = null;
    session.step = 3;
    this.userSessions.set(userId, session);

    this.bot.sendMessage(
      msg.chat.id,
      "⏭️ **Skipped group binding.**\n\nSelect your boost tier:",
      { parse_mode: "Markdown" }
    );

    this.showTierSelection(userId);
  }

  showTierSelection(userId) {
    const tiers = config.tiers;
    let tierMessage = `💎 **SELECT BOOST TIER**\n\n`;

    Object.values(tiers).forEach((tier) => {
      tierMessage += `*${tier.name}*\n`;
      tierMessage += `Duration: ${tier.duration}h\n`;
      tierMessage += `Price: ${tier.price} SOL\n\n`;
    });

    this.bot.sendMessage(userId, tierMessage, {
      parse_mode: "Markdown",
      reply_markup: Keyboards.getTierSelection(),
    });
  }
}
