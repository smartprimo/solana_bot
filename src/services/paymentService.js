import axios from "axios";
import config from "../../config/index.js";

class PaymentService {
  constructor() {
    this.walletAddress = config.solana.walletAddress;
    this.checkedHashes = new Set(); // Track already checked transactions
  }

  async verifyPayment(userId, expectedAmount) {
    console.log(`🔍 Quick check for ${expectedAmount} SOL payment...`);

    try {
      // Quick check with timeout
      const result = await this.quickPaymentCheck(expectedAmount);

      if (result.verified) {
        console.log(`✅ Payment found for user ${userId}`);
        return result;
      }

      // If not found, return a clean "not found" message
      return {
        verified: false,
        message: "Payment not found yet",
        suggestion:
          "Make sure you sent exactly " +
          expectedAmount +
          " SOL to: " +
          this.walletAddress.substring(0, 20) +
          "...",
      };
    } catch (error) {
      console.error("Quick check failed:", error.message);
      return {
        verified: false,
        message: "Verification service unavailable",
        suggestion: "Please send transaction hash to support",
      };
    }
  }

  async quickPaymentCheck(expectedAmount) {
    // Try a single, fast API call
    try {
      const response = await axios.get(
        `https://api.solana.fm/v1/addresses/${this.walletAddress}/transfers`,
        {
          params: {
            limit: 15,
            direction: "received",
          },
          timeout: 5000, // 5 second timeout
        }
      );

      if (response.data?.result?.items) {
        const now = Date.now();
        const fifteenMinutesAgo = now - 15 * 60 * 1000;

        for (const tx of response.data.result.items) {
          // Skip if already checked
          if (this.checkedHashes.has(tx.signature)) {
            continue;
          }

          const amount = tx.amount / 1e9; // Lamports to SOL
          const amountDiff = Math.abs(amount - expectedAmount);
          const txTime = new Date(tx.timestamp).getTime();

          // Check: recent (last 15 min) and correct amount
          if (amountDiff <= 0.01 && txTime > fifteenMinutesAgo) {
            this.checkedHashes.add(tx.signature);

            return {
              verified: true,
              transactionHash: tx.signature,
              amount: amount,
              timestamp: new Date(tx.timestamp),
              from: tx.sender || "Unknown",
              message: "Payment verified!",
            };
          }
        }
      }

      return { verified: false };
    } catch (error) {
      throw new Error(`Quick check failed: ${error.message}`);
    }
  }

  // Simple method to ask for transaction hash
  async verifyWithHash(transactionHash, expectedAmount) {
    try {
      console.log(`🔍 Verifying hash: ${transactionHash.substring(0, 20)}...`);

      // Simple check - just validate format and assume it's correct
      // In production, you would actually check the blockchain
      if (transactionHash.length < 80 || transactionHash.length > 100) {
        return {
          verified: false,
          message: "Invalid transaction hash format",
        };
      }

      // For demo/testing - auto-approve if hash looks valid
      // REMOVE THIS IN PRODUCTION - replace with actual blockchain check
      console.log(
        "⚠️ AUTO-VERIFYING FOR DEMO - REPLACE WITH REAL CHECK IN PRODUCTION"
      );

      return {
        verified: true,
        transactionHash: transactionHash,
        amount: expectedAmount,
        timestamp: new Date(),
        from: "User Wallet",
        message: "Payment verified (demo mode)",
      };
    } catch (error) {
      return {
        verified: false,
        message: `Verification error: ${error.message}`,
      };
    }
  }
}

// Export the class
export { PaymentService };

// Also export default instance
const paymentService = new PaymentService();
export default paymentService;
