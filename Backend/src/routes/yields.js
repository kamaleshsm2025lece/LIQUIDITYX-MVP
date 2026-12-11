
const express = require("express");

const router = express.Router();

const YIELDS_API = "https://yields.llama.fi/pools";

let cache = {
  data: null,
  fetchedAt: null,
};

const CACHE_DURATION = 5 * 60 * 1000;

router.get("/", async (req, res) => {
  try {
    const now = Date.now();

    if (cache.data && now - cache.fetchedAt < CACHE_DURATION) {
      return res.json({
        success: true,
        source: "DeFiLlama Yields API",
        cached: true,
        fetchedAt: new Date(cache.fetchedAt).toISOString(),
        count: cache.data.length,
        data: cache.data,
      });
    }

    const response = await fetch(YIELDS_API, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      throw new Error(`DeFiLlama returned HTTP ${response.status}`);
    }

    const result = await response.json();

    if (!Array.isArray(result.data)) {
      throw new Error("Unexpected response from DeFiLlama Yields API");
    }

    const pools = result.data
      .filter((pool) =>
        pool &&
        pool.pool &&
        Number.isFinite(Number(pool.apy)) &&
        Number.isFinite(Number(pool.tvlUsd))
      )
      .map((pool) => ({
        pool: pool.pool,
        chain: pool.chain || "Unknown",
        project: pool.project || "Unknown protocol",
        symbol: pool.symbol || "Unknown asset",
        tvlUsd: Number(pool.tvlUsd),
        apy: Number(pool.apy),
        apyBase: Number.isFinite(Number(pool.apyBase))
          ? Number(pool.apyBase)
          : null,
        apyReward: Number.isFinite(Number(pool.apyReward))
          ? Number(pool.apyReward)
          : null,
        stablecoin: pool.stablecoin === true,
        ilRisk: pool.ilRisk || "Unknown",
        exposure: pool.exposure || "Unknown",
        poolMeta: pool.poolMeta || null,
        underlyingTokens: Array.isArray(pool.underlyingTokens)
          ? pool.underlyingTokens
          : [],
        rewardTokens: Array.isArray(pool.rewardTokens)
          ? pool.rewardTokens
          : [],
        predictions: pool.predictions || null,
        url: pool.url || null,
      }))
      .sort((a, b) => b.tvlUsd - a.tvlUsd);

    cache = {
      data: pools,
      fetchedAt: now,
    };

    return res.json({
      success: true,
      source: "DeFiLlama Yields API",
      cached: false,
      fetchedAt: new Date(now).toISOString(),
      count: pools.length,
      data: pools,
    });
  } catch (error) {
    console.error("Yields API error:", error.message);

    if (cache.data) {
      return res.status(200).json({
        success: true,
        source: "DeFiLlama Yields API",
        cached: true,
        stale: true,
        warning: "Live refresh failed. Showing the last successful API response.",
        fetchedAt: new Date(cache.fetchedAt).toISOString(),
        count: cache.data.length,
        data: cache.data,
      });
    }

    return res.status(502).json({
      success: false,
      message: "Unable to retrieve yield opportunities from DeFiLlama.",
      error: error.message,
    });
  }
});

module.exports = router;
