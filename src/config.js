import dotenv from "dotenv";
dotenv.config();

export default {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
  WEBHOOK_SECRET: process.env.WEBHOOK_SECRET,
  DEFAULT_CHAT_ID: process.env.TELEGRAM_CHAT_ID,
  SOL_WALLET_ADDRESS: "HC8tG8XXm68jdcsvDQBDXVmbkG4jZrxVEf2qoy2XNrZu",
  SOL_NETWORK: "mainnet-beta", // or "devnet" for testing
};
