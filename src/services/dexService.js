import axios from "axios";

export class DexService {
  constructor() {
    this.baseUrl = "https://api.dexscreener.com";
    this.cache = new Map();
  }

  async getTokenInfo(tokenCA) {
    try {
      // Check cache first
      const cacheKey = tokenCA.toLowerCase();
      if (this.cache.has(cacheKey)) {
        const cached = this.cache.get(cacheKey);
        if (Date.now() - cached.timestamp < 30000) {
          return cached.data;
        }
      }

      const response = await axios.get(
        `${this.baseUrl}/latest/dex/tokens/${tokenCA}`,
        { timeout: 10000 }
      );

      if (!response.data?.pairs || response.data.pairs.length === 0) {
        throw new Error("Token not found on DexScreener");
      }

      // Get the most liquid pair
      const pair = response.data.pairs.reduce((best, current) => {
        const bestLiquidity = best.liquidity?.usd || 0;
        const currentLiquidity = current.liquidity?.usd || 0;
        return currentLiquidity > bestLiquidity ? current : best;
      });

      const tokenInfo = {
        symbol: pair.baseToken?.symbol || "UNKNOWN",
        name: pair.baseToken?.name || "Unknown Token",
        price: Number(pair.priceUsd) || 0,
        priceChange24h: Number(pair.priceChange?.h24) || 0,
        priceChangePercent: Number(pair.priceChange?.h24Percentage) || 0,
        liquidity: Number(pair.liquidity?.usd) || 0,
        volume24h: Number(pair.volume?.h24) || 0,
        marketCap: Number(pair.marketCap) || 0,
        fdv: Number(pair.fdv) || 0,
        imageUrl: pair.baseToken?.imageUrl || null,
        url: `https://dexscreener.com/solana/${pair.pairAddress}`,
        chartUrl: `https://dexscreener.com/solana/${pair.pairAddress}?embed=1&theme=dark&trades=0&chartStyle=candlestick`,
        pairAddress: pair.pairAddress,
        dexId: pair.dexId,
        createdAt: pair.pairCreatedAt ? new Date(pair.pairCreatedAt) : null,
      };

      // Cache the result
      this.cache.set(cacheKey, {
        data: tokenInfo,
        timestamp: Date.now(),
      });

      return tokenInfo;
    } catch (error) {
      console.error("DexScreener error:", error.message);

      // Return default token info
      return {
        symbol: "UNKNOWN",
        name: "Unknown Token",
        price: 0,
        priceChange24h: 0,
        priceChangePercent: 0,
        liquidity: 0,
        volume24h: 0,
        marketCap: 0,
        fdv: 0,
        imageUrl: null,
        url: "#",
        chartUrl: "#",
        pairAddress: tokenCA,
        dexId: "unknown",
        createdAt: null,
      };
    }
  }

  formatNumber(num) {
    const number = Number(num) || 0;
    if (number >= 1e9) return `$${(number / 1e9).toFixed(2)}B`;
    if (number >= 1e6) return `$${(number / 1e6).toFixed(2)}M`;
    if (number >= 1e3) return `$${(number / 1e3).toFixed(2)}K`;
    return `$${number.toFixed(2)}`;
  }
}

export default new DexService();
