import config from "../../../config/index.js";

export const Keyboards = {
  getTierSelection() {
    const tiers = config.tiers;

    return {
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
    };
  },

  getPaymentOptions(walletAddress) {
    return {
      inline_keyboard: [
        [
          {
            text: "✅ I've Paid",
            callback_data: "check_payment",
          },
          {
            text: "❌ Cancel",
            callback_data: "cancel_payment",
          },
        ],
        [
          {
            text: "📋 Copy Wallet Address",
            callback_data: `copy_${walletAddress}`,
          },
        ],
        [
          {
            text: "🔍 View on Solscan",
            url: `https://solscan.io/account/${walletAddress}`,
          },
          {
            text: "📖 How to Send",
            url: "https://docs.solana.com/wallet-guide",
          },
        ],
      ],
    };
  },

  getBindSkipOptions() {
    return {
      inline_keyboard: [
        [
          {
            text: "👥 Bind to Group",
            callback_data: "bind_group",
          },
          {
            text: "⏭️ Skip Group",
            callback_data: "skip_group",
          },
        ],
      ],
    };
  },

  getGroupBindInstructions(botUsername) {
    return {
      inline_keyboard: [
        [
          {
            text: "📋 Copy Bot Username",
            callback_data: `copy_bot_${botUsername}`,
          },
        ],
        [
          {
            text: "🔙 Back to Setup",
            callback_data: "back_to_setup",
          },
        ],
      ],
    };
  },
};
