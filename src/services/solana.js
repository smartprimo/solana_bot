const BOOST_WALLET_ADDRESS = "HC8tG8XXm68jdcsvDQBDXVmbkG4jZrxVEf2qoy2XNrZu";

export async function verifyPayment(chatId, amount) {
  // For now, simulate payment: user types "paid"
  // Later, you can integrate Solana transaction check:
  // 1. Check transactions to BOOST_WALLET_ADDRESS
  // 2. Confirm amount matches 'amount'
  return true;
}

export { BOOST_WALLET_ADDRESS };
