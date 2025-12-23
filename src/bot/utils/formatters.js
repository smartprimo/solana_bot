import config from "../../../config/index.js";

export const Formatters = {
  formatTokenInfo(tokenCA, tokenInfo) {
    // Safely get price and ensure it's a number
    const price = Number(tokenInfo.price) || 0;
    const priceChangePercent = Number(tokenInfo.priceChangePercent) || 0;
    const liquidity = Number(tokenInfo.liquidity) || 0;
    const volume24h = Number(tokenInfo.volume24h) || 0;
    const marketCap = Number(tokenInfo.marketCap) || 0;

    const changeIcon = priceChangePercent > 0 ? "🟢" : "🔴";
    const changeText = priceChangePercent > 0 ? "+" : "";

    return `
🎯 **TOKEN VERIFIED** ✅

📊 **Market Overview:**
┌────────────────────────────
│ 🪙 *Symbol:* \`${tokenInfo.symbol || "UNKNOWN"}\`
│ 📛 *Name:* ${tokenInfo.name || "Unknown Token"}
│ 💰 *Price:* \`$${price.toFixed(8)}\`
│ 📈 *24h Change:* ${changeIcon} ${changeText}${priceChangePercent.toFixed(2)}%
│ 💧 *Liquidity:* \`${this.formatCurrency(liquidity)}\`
│ 📊 *24h Volume:* \`${this.formatCurrency(volume24h)}\`
│ 🏦 *Market Cap:* \`${this.formatCurrency(marketCap)}\`
└────────────────────────────

🔗 **Quick Links:**
• [📈 DexScreener Chart](${tokenInfo.chartUrl || "#"})
• [🔍 Solscan](https://solscan.io/token/${tokenCA})
• [🌐 View Pair](${tokenInfo.url || "#"})

━━━━━━━━━━━━━━━━━━━━
✅ **Status:** Verified & Ready for Boost
━━━━━━━━━━━━━━━━━━━━
`;
  },

  formatPaymentInstructions(walletAddress, tier) {
    return `
💰 **PAYMENT INSTRUCTIONS** 💰

💎 **Selected Tier:** ${tier.name}
⏱️ **Duration:** ${tier.duration} hours
💸 **Amount Due:** ${tier.price} SOL

📤 **Send SOL to this address:**
\`\`\`
${walletAddress}
\`\`\`

⚠️ **Important Instructions:**
1. Send **exactly ${tier.price} SOL**
2. Use **Solana mainnet** only
3. Transaction may take 1-2 minutes to confirm
4. Keep transaction hash for reference

🔗 **Quick Links:**
• [📤 Send with Phantom](https://phantom.app/)
• [🔍 View Wallet](https://solscan.io/account/${walletAddress})
• [📖 How to Send SOL](https://docs.solana.com/wallet-guide)

━━━━━━━━━━━━━━━━━━━━
✅ Click **"I've Paid"** after sending
━━━━━━━━━━━━━━━━━━━━
`;
  },

  formatBoostConfirmation(tokenInfo, tier, groupName = null) {
    // Safely get values
    const price = Number(tokenInfo.price) || 0;
    const priceChangePercent = Number(tokenInfo.priceChangePercent) || 0;
    const liquidity = Number(tokenInfo.liquidity) || 0;

    const endTime = new Date(Date.now() + tier.duration * 60 * 60 * 1000);

    let message = `
🚀 **BOOST CONFIRMED!** 🚀

🎯 **Token:** ${tokenInfo.symbol || "UNKNOWN"} (${
      tokenInfo.name || "Unknown Token"
    })
💎 **Tier:** ${tier.name}
⏱️ **Duration:** ${tier.duration} hours
💰 **Price:** ${tier.price} SOL

📅 **Start Time:** ${new Date().toLocaleString()}
⏰ **End Time:** ${endTime.toLocaleString()}

📊 **Current Stats:**
• Price: $${price.toFixed(8)}
• 24h Change: ${
      priceChangePercent > 0 ? "🟢" : "🔴"
    } ${priceChangePercent.toFixed(2)}%
• Liquidity: ${this.formatCurrency(liquidity)}
`;

    if (groupName) {
      message += `\n👥 **Group:** ${groupName}\n`;
    }

    message += `
🎉 **Your token is now trending!**

🔗 **Track Performance:**
• [📈 Live Chart](${tokenInfo.chartUrl || "#"})
• [📊 DexScreener](${tokenInfo.url || "#"})
• [🔍 Solscan](https://solscan.io/token/${
      tokenInfo.ca || tokenInfo.pairAddress || ""
    })

━━━━━━━━━━━━━━━━━━━━
⭐ **Thank you for using our service!**
━━━━━━━━━━━━━━━━━━━━
`;

    return message;
  },

  formatPaymentCheckProgress(current, total) {
    const percentage = Math.round((current / total) * 100);
    const progressBar = this.formatProgressBar(percentage);

    const icons = ["🔍", "⏳", "📡", "🔎", "⏱️"];
    const icon = icons[current % icons.length];

    return `
${icon} **Checking for Payment...**

${progressBar} ${percentage}%

⏱️ **Checking attempt ${current}/${total}**
⏰ **Please wait, this may take a few minutes...**

⚠️ *Make sure you sent exactly the required amount*
`;
  },

  formatPaymentVerified(tier, transactionHash, amount) {
    const shortHash = transactionHash
      ? transactionHash.substring(0, 20) + "..."
      : "Unknown";

    return `
✅ **PAYMENT VERIFIED!**

💎 **Tier:** ${tier.name}
💰 **Amount:** ${amount} SOL
🔗 **Transaction:** \`${shortHash}\`

📤 **Processing boost activation...**
`;
  },

  formatCurrency(amount) {
    const numAmount = Number(amount) || 0;
    if (numAmount >= 1e9) return `$${(numAmount / 1e9).toFixed(2)}B`;
    if (numAmount >= 1e6) return `$${(numAmount / 1e6).toFixed(2)}M`;
    if (numAmount >= 1e3) return `$${(numAmount / 1e3).toFixed(2)}K`;
    return `$${numAmount.toFixed(2)}`;
  },

  formatProgressBar(percentage, length = 10) {
    const filled = Math.round((percentage / 100) * length);
    const empty = length - filled;
    return `[${"█".repeat(filled)}${"░".repeat(empty)}]`;
  },
};
