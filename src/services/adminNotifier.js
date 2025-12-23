import config from "../../config/index.js";

export class AdminNotifier {
  constructor(bot) {
    this.bot = bot;

    // USE CONFIG ADMIN ID
    this.adminId = config.telegram.adminId || "5938993848";
    this.adminUsername = config.telegram.adminUsername;

    console.log(
      `👑 Admin Notifier for: ${this.adminId} (@${this.adminUsername})`
    );
  }

  // SIMPLE NOTIFICATION - Show username AND ID
  async sendTokenSubmission(user, tokenCA, tokenInfo) {
    console.log(`\n📤 USER TOKEN SUBMISSION`);
    console.log(`👤 User: @${user.username || "no-username"} (ID: ${user.id})`);
    console.log(`🎯 Token CA: ${tokenCA}`);

    try {
      const message = this.formatTokenSubmission(user, tokenCA, tokenInfo);
      await this.sendToAdminSafe(message);
    } catch (error) {
      console.error(`❌ Notification failed:`, error.message);
    }
  }

  // SIMPLE PAYMENT REQUEST - Show username AND ID
  async sendPaymentRequest(user, tokenCA, tier) {
    console.log(`\n💰 PAYMENT REQUESTED`);
    console.log(`👤 User: @${user.username || "no-username"} (ID: ${user.id})`);
    console.log(`🎯 Token CA: ${tokenCA}`);
    console.log(`💎 Tier: ${tier.name}, Amount: ${tier.price} SOL`);

    try {
      const message = this.formatPaymentRequest(user, tokenCA, tier);
      await this.sendToAdminSafe(message);
    } catch (error) {
      console.error(`❌ Notification failed:`, error.message);
    }
  }

  // SIMPLE PAYMENT VERIFIED - Show username AND ID
  async sendPaymentVerified(user, tokenCA, tier, transactionHash) {
    console.log(`\n✅ PAYMENT VERIFIED`);
    console.log(`👤 User: @${user.username || "no-username"} (ID: ${user.id})`);
    console.log(`🎯 Token CA: ${tokenCA}`);

    try {
      const message = this.formatPaymentVerified(
        user,
        tokenCA,
        tier,
        transactionHash
      );
      await this.sendToAdminSafe(message);
    } catch (error) {
      console.error(`❌ Notification failed:`, error.message);
    }
  }

  // SIMPLE BOOST ACTIVATED - Show username AND ID
  async sendBoostActivated(user, tokenCA, tier, duration) {
    console.log(`\n🚀 BOOST ACTIVATED`);
    console.log(`👤 User: @${user.username || "no-username"} (ID: ${user.id})`);
    console.log(`🎯 Token CA: ${tokenCA}`);

    try {
      const message = this.formatBoostActivated(user, tokenCA, tier, duration);
      await this.sendToAdminSafe(message);
    } catch (error) {
      console.error(`❌ Notification failed:`, error.message);
    }
  }

  // SIMPLE MESSAGE - For basic notifications
  async sendSimpleNotification(text) {
    console.log(`\n📨 SIMPLE NOTIFICATION: ${text}`);

    try {
      const message = `🔔 ${text}\n⏰ ${new Date().toLocaleTimeString()}`;
      await this.bot.sendMessage(this.adminId, message);
      console.log(`✅ Simple notification sent`);
    } catch (error) {
      console.error(`❌ Simple notification failed:`, error.message);
    }
  }

  // SAFE SEND METHOD - FIXED MARKDOWN ESCAPING
  async sendToAdminSafe(message) {
    console.log(`📨 Sending to admin ${this.adminId}...`);

    try {
      // FIX: Escape ALL markdown in the entire message
      const escapedMessage = this.escapeAllMarkdown(message);

      const result = await this.bot.sendMessage(this.adminId, escapedMessage, {
        parse_mode: "MarkdownV2", // Changed to MarkdownV2 for better escaping
        disable_web_page_preview: false,
      });

      console.log(`✅ Notification sent to Telegram!`);
      return result;
    } catch (error) {
      console.error(`❌ Telegram markdown failed:`, error.message);

      // Try without any markdown
      try {
        console.log(`🔄 Trying without ANY markdown...`);
        const plainMessage = this.removeAllMarkdown(message);
        const result = await this.bot.sendMessage(this.adminId, plainMessage);
        console.log(`✅ Sent as plain text`);
        return result;
      } catch (plainError) {
        console.error(`❌ Even plain text failed:`, plainError.message);
        console.log(`\n📋 NOTIFICATION (Failed to send):\n${message}\n`);
      }
    }
  }

  // FIX: Escape ALL markdown in the entire message
  escapeAllMarkdown(text) {
    const escapeChars = [
      "_",
      "*",
      "[",
      "]",
      "(",
      ")",
      "~",
      "`",
      ">",
      "#",
      "+",
      "-",
      "=",
      "|",
      "{",
      "}",
      ".",
      "!",
    ];

    let escaped = text;
    escapeChars.forEach((char) => {
      const regex = new RegExp(`\\${char}`, "g");
      escaped = escaped.replace(regex, `\\${char}`);
    });

    return escaped;
  }

  // Remove ALL markdown
  removeAllMarkdown(message) {
    // Remove markdown formatting
    let plain = message
      .replace(/\*\*/g, "")
      .replace(/\*/g, "")
      .replace(/`/g, "")
      .replace(/_/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

    // Add simple formatting
    plain = "🔔 BOT NOTIFICATION\n\n" + plain;

    return plain;
  }

  // FALLBACK METHODS
  async sendToAdmin(message) {
    return await this.sendToAdminSafe(message);
  }

  async sendToAdminGuaranteed(message) {
    console.log(`📨 Using sendToAdminGuaranteed`);
    return await this.sendToAdminSafe(message);
  }

  async sendToAdminSimple(message) {
    console.log(`📨 Using sendToAdminSimple`);
    return await this.sendToAdminSafe(message);
  }

  // 🔧 FORMATTING METHODS - SIMPLIFIED TO AVOID MARKDOWN ISSUES

  formatTokenSubmission(user, tokenCA, tokenInfo) {
    const username = user.username ? `@${user.username}` : "No Username";

    // FIX: Use simple formatting without complex markdown
    return `
👤 NEW TOKEN SUBMISSION

📛 Username: ${username}
🆔 User ID: ${user.id}
🎯 Token CA: ${tokenCA}
💰 Symbol: ${tokenInfo.symbol || "UNKNOWN"}

⏰ Time: ${new Date().toLocaleString()}
━━━━━━━━━━━━━━━━━━━━
`;
  }

  formatPaymentRequest(user, tokenCA, tier) {
    const username = user.username ? `@${user.username}` : "No Username";

    // FIX: Simple formatting
    return `
💰 PAYMENT REQUESTED

📛 Username: ${username}
🆔 User ID: ${user.id}
🎯 Token CA: ${tokenCA}
💎 Tier: ${tier.name}
💰 Amount: ${tier.price} SOL

⏰ Time: ${new Date().toLocaleString()}
━━━━━━━━━━━━━━━━━━━━
`;
  }

  formatPaymentVerified(user, tokenCA, tier, transactionHash) {
    const username = user.username ? `@${user.username}` : "No Username";
    const shortHash = transactionHash
      ? transactionHash.substring(0, 20) + "..."
      : "Unknown";

    // FIX: Simple formatting
    return `
✅ PAYMENT VERIFIED

📛 Username: ${username}
🆔 User ID: ${user.id}
🎯 Token CA: ${tokenCA}
💰 Amount: ${tier.price} SOL
🔗 TX: ${shortHash}

⏰ Time: ${new Date().toLocaleString()}
━━━━━━━━━━━━━━━━━━━━
`;
  }

  formatBoostActivated(user, tokenCA, tier, duration) {
    const username = user.username ? `@${user.username}` : "No Username";

    // FIX: Simple formatting
    return `
🚀 BOOST ACTIVATED

📛 Username: ${username}
🆔 User ID: ${user.id}
🎯 Token CA: ${tokenCA}
⏱️ Duration: ${duration} hours
💎 Tier: ${tier.name}

⏰ Time: ${new Date().toLocaleString()}
━━━━━━━━━━━━━━━━━━━━
`;
  }
}
