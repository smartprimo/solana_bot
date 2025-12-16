import axios from "axios";

export async function getDexStats(tokenCA) {
  try {
    const { data } = await axios.get(
      `https://api.dexscreener.com/latest/dex/search?q=${tokenCA}`
    );
    if (!data.pairs || data.pairs.length === 0) return null;
    const pair = data.pairs[0];
    return {
      symbol: pair.baseToken.symbol,
      price: pair.priceUsd,
      liquidity: pair.liquidity?.usd || 0,
      volume: pair.volume?.h24 || 0,
    };
  } catch (err) {
    console.error("DexScreener fetch error:", err.message);
    return null;
  }
}
