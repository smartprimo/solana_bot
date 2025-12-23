export class AdminCommands {
  constructor(bot, userSessions, boostedTokens, adminNotifier) {
    this.bot = bot;
    this.userSessions = userSessions;
    this.boostedTokens = boostedTokens;
    this.adminNotifier = adminNotifier;
  }

  // Check if user is admin
  isAdmin(userId) {
    const adminId = process.env.TELEGRAM_ADMIN_ID;
    return userId.toString() === adminId;
  }

  // Handle admin commands
  async handleCommand(msg) {
    const userId = msg.from.id;
    const chatId = msg.chat.id;
    const text = msg.text;

    if (!this.isAdmin(userId)) {
      this.bot.sendMessage(chatId, "❌ Unauthorized access.");
      return;
    }

    const command = text.split(" ")[0];

    switch (command) {
      case "/admin":
        await this.showAdminPanel(chatId);
        break;

      case "/stats":
        await this.showStats(chatId);
        break;

      case "/users":
        await this.showActiveUsers(chatId);
        break;

      case "/boosts":
        await this.showActiveBoosts(chatId);
        break;

      case "/revenue":
        await this.showRevenue(chatId);
        break;

      case "/notify":
        await this.sendNotification(chatId, text);
        break;

      case "/restart":
        await this.restartBot(chatId);
        break;

      default:
        this.bot.sendMessage(
          chatId,
          "Unknown admin command. Use /admin for panel."
        );
    }
  }

  async showAdminPanel(chatId) {
    const stats = this.getStats();

    const message = `
🔧 *ADMIN PANEL*

📊 *Statistics:*
• Active Users: ${stats.activeUsers}
• Active Sessions: ${stats.activeSessions}
• Active Boosts: ${stats.activeBoosts}
• Total Revenue: ${stats.totalRevenue} SOL

🛠️ *Commands:*
• /stats - View detailed statistics
• /users - List active users
• /boosts - List active boosts
• /revenue - View revenue report
• /notify [message] - Send notification
• /restart - Restart bot

💡 *Quick Actions:*
• Monitor payments in real-time
• View token submissions
• Manage active boosts
• Track revenue
`;

    this.bot.sendMessage(chatId, message, {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [
            { text: "📊 Stats", callback_data: "admin_stats" },
            { text: "👥 Users", callback_data: "admin_users" },
          ],
          [
            { text: "🚀 Boosts", callback_data: "admin_boosts" },
            { text: "💰 Revenue", callback_data: "admin_revenue" },
          ],
          [
            { text: "🔄 Restart", callback_data: "admin_restart" },
            { text: "📨 Notify", callback_data: "admin_notify" },
          ],
        ],
      },
    });
  }

  async showStats(chatId) {
    const stats = this.getStats();

    const message = `
📈 *SYSTEM STATISTICS*

👥 *Users:*
• Total Users: ${stats.totalUsers}
• Active Users: ${stats.activeUsers}
• New Today: ${stats.newUsersToday}

💰 *Financial:*
• Total Revenue: ${stats.totalRevenue} SOL
• Today's Revenue: ${stats.todayRevenue} SOL
• Pending Payments: ${stats.pendingPayments}

🚀 *Boosts:*
• Active Boosts: ${stats.activeBoosts}
• Completed Today: ${stats.completedToday}
• Expiring Soon: ${stats.expiringSoon}

📊 *Performance:*
• Uptime: ${stats.uptime}
• Avg Response Time: ${stats.avgResponseTime}ms
• Errors Today: ${stats.errorsToday}
`;

    this.bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
  }

  async showActiveUsers(chatId) {
    const activeUsers = Array.from(this.userSessions.values()).map(
      (session) => ({
        id: session.userId,
        username: session.username || "No username",
        step: session.step,
        time: new Date(session.createdAt).toLocaleTimeString(),
      })
    );

    let message = "👥 *ACTIVE USERS*\n\n";

    if (activeUsers.length === 0) {
      message += "No active users.";
    } else {
      activeUsers.forEach((user, index) => {
        message += `${index + 1}. ${user.username} (ID: ${user.id})\n`;
        message += `   Step: ${user.step} | Joined: ${user.time}\n\n`;
      });
    }

    this.bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
  }

  async showActiveBoosts(chatId) {
    const activeBoosts = Array.from(this.boostedTokens.values())
      .filter((boost) => boost.status === "active")
      .map((boost) => ({
        token: boost.tokenInfo.symbol,
        tier: boost.tier.name,
        user: boost.userId,
        ends: new Date(boost.expiresAt).toLocaleTimeString(),
        duration: boost.tier.duration,
      }));

    let message = "🚀 *ACTIVE BOOSTS*\n\n";

    if (activeBoosts.length === 0) {
      message += "No active boosts.";
    } else {
      activeBoosts.forEach((boost, index) => {
        message += `${index + 1}. ${boost.token} (Tier: ${boost.tier})\n`;
        message += `   User: ${boost.user} | Ends: ${boost.ends}\n`;
        message += `   Duration: ${boost.duration}h\n\n`;
      });
    }

    this.bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
  }

  async showRevenue(chatId) {
    // Calculate revenue from boosted tokens
    const allBoosts = Array.from(this.boostedTokens.values());
    const totalRevenue = allBoosts.reduce(
      (sum, boost) => sum + boost.tier.price,
      0
    );

    // Group by tier
    const tierRevenue = {};
    allBoosts.forEach((boost) => {
      const tierName = boost.tier.name;
      tierRevenue[tierName] = (tierRevenue[tierName] || 0) + boost.tier.price;
    });

    let message = `💰 *REVENUE REPORT*\n\n`;
    message += `*Total Revenue:* ${totalRevenue.toFixed(2)} SOL\n\n`;
    message += `*By Tier:*\n`;

    Object.entries(tierRevenue).forEach(([tier, revenue]) => {
      message += `• ${tier}: ${revenue.toFixed(2)} SOL\n`;
    });

    message += `\n*Active Boosts:* ${
      allBoosts.filter((b) => b.status === "active").length
    }`;
    message += `\n*Completed:* ${
      allBoosts.filter((b) => b.status === "expired").length
    }`;

    this.bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
  }

  async sendNotification(chatId, text) {
    const message = text.replace("/notify ", "");

    if (!message) {
      this.bot.sendMessage(
        chatId,
        "Please provide a message: /notify [message]"
      );
      return;
    }

    // Send to all active users
    const activeUsers = Array.from(this.userSessions.keys());
    let sent = 0;

    for (const userId of activeUsers) {
      try {
        await this.bot.sendMessage(
          userId,
          `📢 *Admin Notification*\n\n${message}`,
          {
            parse_mode: "Markdown",
          }
        );
        sent++;
      } catch (error) {
        console.log(`Failed to send to user ${userId}`);
      }
    }

    this.bot.sendMessage(chatId, `✅ Notification sent to ${sent} users.`);
  }

  async restartBot(chatId) {
    this.bot.sendMessage(chatId, "🔄 Restarting bot...");
    process.exit(0); // Will be restarted by nodemon/pm2
  }

  getStats() {
    const activeUsers = Array.from(this.userSessions.keys()).length;
    const activeBoosts = Array.from(this.boostedTokens.values()).filter(
      (boost) => boost.status === "active"
    ).length;

    const allBoosts = Array.from(this.boostedTokens.values());
    const totalRevenue = allBoosts.reduce(
      (sum, boost) => sum + boost.tier.price,
      0
    );

    return {
      activeUsers,
      activeSessions: this.userSessions.size,
      activeBoosts,
      totalRevenue: totalRevenue.toFixed(2),
      todayRevenue: "0.00",
      totalUsers: "N/A",
      newUsersToday: "N/A",
      pendingPayments: "N/A",
      completedToday: "N/A",
      expiringSoon: "N/A",
      uptime: this.formatUptime(),
      avgResponseTime: "N/A",
      errorsToday: "N/A",
    };
  }

  formatUptime() {
    const uptime = process.uptime();
    const hours = Math.floor(uptime / 3600);
    const minutes = Math.floor((uptime % 3600) / 60);
    return `${hours}h ${minutes}m`;
  }
}
