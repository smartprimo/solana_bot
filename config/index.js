import dotenv from "dotenv";

dotenv.config();

// Validate required variables
const requiredVars = ["TELEGRAM_BOT_TOKEN", "SOL_WALLET_ADDRESS"];
const missingVars = requiredVars.filter((varName) => !process.env[varName]);

if (missingVars.length > 0) {
  console.error(
    `❌ Missing required environment variables: ${missingVars.join(", ")}`,
  );
  process.exit(1);
}

// Use admin ID from env
const adminId = process.env.TELEGRAM_ADMIN_ID || "5938993848";
console.log(`✅ Config loaded - Admin ID: ${adminId}`);

export default {
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
    adminUsername: process.env.TELEGRAM_ADMIN_USERNAME || "Claw_onchain",
    adminId: adminId,
    defaultChatId: adminId,
  },

  solana: {
    walletAddress: process.env.SOL_WALLET_ADDRESS,
    rpcUrl: process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",
    network: "mainnet-beta",
  },

  tiers: {
    bronze: {
      name: "🥉 Bronze",
      duration: 4,
      price: 1.65,
      description: "4 hours trending, Basic analytics",
    },
    silver: {
      name: "🥈 Silver",
      duration: 8,
      price: 3.15,
      description: "8 hours trending, Twitter promotion",
    },
    gold: {
      name: "🥇 Gold",
      duration: 12,
      price: 4.65,
      description: "12 hours trending, Multi-channel promotion",
    },
    platinum: {
      name: "💎 Platinum",
      duration: 24,
      price: 6.25,
      description: "24 hours trending, VIP features",
    },
  },

  adminPassword: process.env.ADMIN_PASSWORD || "admin123",

  app: {
    name: "Solana Trending Bot",
    version: "2.0",
  },
};
