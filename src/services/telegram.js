import TelegramBot from "node-telegram-bot-api";
import dotenv from "dotenv";

dotenv.config();

export const telegramBot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN, {
  polling: true,
});

telegramBot.onText(/\/start/, (msg) => {
  telegramBot.sendMessage(msg.chat.id, "Solana Trading Bot is online.");
});
