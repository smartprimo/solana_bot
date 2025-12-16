import TelegramBot from "node-telegram-bot-api";
import config from "./config.js";

const bot = new TelegramBot(config.TELEGRAM_BOT_TOKEN, { polling: true });

// In-memory state
const userSessions = new Map();
const boostedTokens = new Map();

/* =========================
   /start — PRIVATE ONLY
========================= */
bot.onText(/\/start/, (msg) => {
  if (msg.chat.type !== "private") return;

  const userId = msg.from.id;
  userSessions.set(userId, { step: 1 });

  bot.sendMessage(
    msg.chat.id,
    `
⚡️ SOL Trending Fast-Track | TOS

@Trending & @SOLTrending — The largest trending platform in crypto.

🚀 Drop your token CA below to get started
`
  );
});

/* =========================
   /bind — GROUP ONLY
========================= */
bot.onText(/\/bind/, (msg) => {
  if (msg.chat.type === "private") {
    bot.sendMessage(msg.chat.id, "❌ Use /bind inside a group.");
    return;
  }

  const userId = msg.from.id;
  const groupId = msg.chat.id;
  const session = userSessions.get(userId);

  if (!session) {
    bot.sendMessage(groupId, "❌ Start in DM first using /start.");
    return;
  }

  session.groupId = groupId;
  session.step = 2;
  userSessions.set(userId, session);

  // Notify group
  bot.sendMessage(groupId, "✅ Bot successfully binded to this group!");

  // Continue in DM
  bot.sendMessage(userId, "Select trending duration / SOL:", {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "4h — 1.9 SOL", callback_data: "duration_4" },
          { text: "8h — 3.4 SOL", callback_data: "duration_8" },
        ],
        [
          { text: "12h — 4.9 SOL", callback_data: "duration_12" },
          { text: "24h — 6.5 SOL", callback_data: "duration_24" },
        ],
      ],
    },
  });
});

/* =========================
   /skip — PRIVATE ONLY
========================= */
bot.onText(/\/skip/, (msg) => {
  if (msg.chat.type !== "private") return;

  const userId = msg.from.id;
  const session = userSessions.get(userId);

  if (!session || session.step < 1) {
    bot.sendMessage(msg.chat.id, "❌ Start first using /start.");
    return;
  }

  session.groupId = null;
  session.step = 2;
  userSessions.set(userId, session);

  bot.sendMessage(
    msg.chat.id,
    "⏭️ Group binding skipped.\n\nSelect trending duration / SOL:",
    {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "4h — 1.9 SOL", callback_data: "duration_4" },
            { text: "8h — 3.4 SOL", callback_data: "duration_8" },
          ],
          [
            { text: "12h — 4.9 SOL", callback_data: "duration_12" },
            { text: "24h — 6.5 SOL", callback_data: "duration_24" },
          ],
        ],
      },
    }
  );
});

/* =========================
   HANDLE PRIVATE MESSAGES
========================= */
bot.on("message", (msg) => {
  if (msg.chat.type !== "private") return;

  const userId = msg.from.id;
  const session = userSessions.get(userId);
  if (!session) return;

  // STEP 1 — Token CA
  if (session.step === 1 && !msg.text.startsWith("/")) {
    session.tokenCA = msg.text.trim();
    session.step = 2;
    userSessions.set(userId, session);

    bot.sendMessage(
      userId,
      "✅ Token saved.\n\nBind a group using /bind inside your group, or type /skip to continue without a group."
    );
  }
});

/* =========================
   HANDLE BUTTON CLICKS
========================= */
bot.on("callback_query", (query) => {
  const userId = query.from.id;
  const session = userSessions.get(userId);
  if (!session) return;

  const data = query.data;

  // Duration selection
  if (data.startsWith("duration_") && session.step === 2) {
    const duration = parseInt(data.split("_")[1]);
    session.duration = duration;
    session.step = 3;
    userSessions.set(userId, session);

    bot.answerCallbackQuery(query.id, {
      text: `Selected ${duration}h`,
    });

    bot.sendMessage(
      userId,
      `
⚡️ Trending Boost // Fast-Track
Top 15 Trending | Priority Listing

🔽 Send the selected amount to the wallet below:

\`${config.SOL_WALLET_ADDRESS}\`

After sending, click **Paid** to confirm.
`,
      {
        parse_mode: "Markdown",
        reply_markup: {
          inline_keyboard: [
            [{ text: "Paid ✅", callback_data: "paid" }],
            [
              {
                text: "View Wallet on Solscan",
                url: `https://solscan.io/account/${config.SOL_WALLET_ADDRESS}`,
              },
            ],
          ],
        },
      }
    );
  }

  // Paid confirmation
  if (data === "paid" && session.step === 3) {
    const expiresAt = Date.now() + session.duration * 60 * 60 * 1000;

    boostedTokens.set(session.tokenCA, {
      group: session.groupId,
      expiresAt,
    });

    bot.answerCallbackQuery(query.id, {
      text: "Payment received",
    });

    bot.sendMessage(
      userId,
      "💫 Please remain patient while your transaction undergoes confirmation. Upon successful verification, your token will ascend to the trending list 🔥"
    );

    if (session.groupId) {
      bot.sendMessage(
        session.groupId,
        `🔥 TOKEN TRENDING 🔥\n\nCA: ${session.tokenCA}\nDuration: ${session.duration} Hour(s)\nStatus: ACTIVE`
      );
    } else {
      bot.sendMessage(
        userId,
        "✅ Boost activated privately (no group selected)."
      );
    }

    session.step = 4;
    userSessions.set(userId, session);
  }
});

/* =========================
   EXPIRE BOOSTS
========================= */
setInterval(() => {
  const now = Date.now();

  for (const [token, info] of boostedTokens.entries()) {
    if (info.expiresAt <= now) {
      boostedTokens.delete(token);

      if (info.group) {
        bot.sendMessage(info.group, `⏰ Boost ended for ${token}`);
      }
    }
  }
}, 60_000);

console.log("✅ Bot is running...");
