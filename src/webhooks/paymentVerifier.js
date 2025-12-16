// import { Connection, clusterApiUrl, PublicKey } from "@solana/web3.js";
// import config from "../config.js";

// // Solana connection
// const connection = new Connection(clusterApiUrl(config.SOL_NETWORK));

// export async function verifyPayment(txHash, expectedAmount) {
//   try {
//     const tx = await connection.getTransaction(txHash, {
//       commitment: "confirmed",
//     });
//     if (!tx) return false;

//     const instructions = tx.transaction.message.instructions;

//     for (const instr of instructions) {
//       if (instr.parsed?.type === "transfer") {
//         const destination = instr.parsed.info.destination;
//         const lamports = instr.parsed.info.lamports;
//         const solAmount = lamports / 1e9;

//         if (
//           destination === config.SOL_WALLET_ADDRESS &&
//           solAmount >= expectedAmount
//         ) {
//           return true;
//         }
//       }
//     }

//     return false;
//   } catch (error) {
//     console.error("Payment verification error:", error);
//     return false;
//   }
// }
