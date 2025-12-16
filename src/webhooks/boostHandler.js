export function handleBoostFlow(
  bot,
  userSessions,
  boostedTokens,
  msg,
  solAddress
) {
  const userId = msg.from.id;
  const session = userSessions.get(userId);

  if (!session) return;

  // Step 1: Token CA input
  if (session.step === 1) {
    const tokenCA = msg.text.trim();
    session.tokenCA = tokenCA;
    session.step = 2;
    userSessions.set(userId, session);

    bot.sendMessage(
      userId,
      "Token CA saved! Please bind your group using /bind in your group chat."
    );
    return;
  }

  // Step 2: Duration selection
  if (session.step === 2 && /^[4|8|12|24]$/.test(msg.text.trim())) {
    const duration = parseInt(msg.text.trim());
    session.duration = duration;
    session.step = 3;
    userSessions.set(userId, session);

    // Send SOL address + Paid button
    bot.sendMessage(
      userId,
      `Send SOL to this address (click to copy):\n\n${solAddress}`,
      {
        reply_markup: {
          inline_keyboard: [[{ text: "Paid ✅", callback_data: "paid" }]],
        },
      }
    );

    return;
  }

  // Invalid duration
  if (session.step === 2) {
    bot.sendMessage(
      userId,
      "Please reply with one of the following durations: 4, 8, 12, or 24 hours."
    );
    return;
  }
}

// Handle Paid button click
export function handlePaidCallback(
  bot,
  userSessions,
  boostedTokens,
  callbackQuery
) {
  const userId = callbackQuery.from.id;
  const session = userSessions.get(userId);

  if (!session || !session.groupId) {
    return bot.answerCallbackQuery(callbackQuery.id, {
      text: "You haven't linked a group yet.",
    });
  }

  if (callbackQuery.data === "paid") {
    const groupId = session.groupId;
    const tokenCA = session.tokenCA;
    const duration = session.duration;

    bot.answerCallbackQuery(callbackQuery.id, {
      text: "Payment acknowledged! Boost starting...",
    });
    bot.sendMessage(
      userId,
      "💫 Please remain patient while your transaction undergoes confirmation. Upon successful verification, your token will ascend to the trending list and you will get a notification in the group 🔥."
    );

    // Save boost info
    const expiresAt = Date.now() + duration * 60 * 60 * 1000;
    boostedTokens.set(tokenCA, { group: groupId, expiresAt });

    // Post in group
    bot.sendMessage(
      groupId,
      `🔥 TOKEN TRENDING 🔥\n\nCA: ${tokenCA}\nDuration: ${duration} Hour(s)\nStatus: ACTIVE`
    );
  }
}
