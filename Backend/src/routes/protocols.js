
const router = require("express").Router();

const DEFILLAMA_URL = "https://api.llama.fi/protocols";

let cachedData = null;
let lastFetched = 0;

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

router.get("/", async (_req, res) => {
  try {
    // Return cached response if it is still valid
    if (
      cachedData &&
      Date.now() - lastFetched < CACHE_DURATION
    ) {
      return res.json({
        mode: "live",
        source: "DeFiLlama",
        cached: true,
        count: cachedData.length,
        data: cachedData
      });
    }

    // Fetch live protocol data
    const response = await fetch(DEFILLAMA_URL, {
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error(
        `DeFiLlama API returned status ${response.status}`
      );
    }

    const protocols = await response.json();

    if (!Array.isArray(protocols)) {
      throw new Error("Invalid response from DeFiLlama");
    }

    // Format and sort protocol data
    const formattedData = protocols
      .filter(
        (protocol) =>
          protocol.name &&
          Number.isFinite(Number(protocol.tvl)) &&
          Number(protocol.tvl) > 0
      )
      .map((protocol) => ({
        name: protocol.name,
        slug: protocol.slug,
        symbol: protocol.symbol || null,
        category: protocol.category || "Other",
        chains: Array.isArray(protocol.chains)
          ? protocol.chains
          : [],
        tvl: Number(protocol.tvl),
        change1d: protocol.change_1d ?? null,
        change7d: protocol.change_7d ?? null,
        url: protocol.url || null
      }))
      .sort((a, b) => b.tvl - a.tvl)
      .slice(0, 50);

    // Save cache
    cachedData = formattedData;
    lastFetched = Date.now();

    return res.json({
      mode: "live",
      source: "DeFiLlama",
      cached: false,
      fetchedAt: new Date(lastFetched).toISOString(),
      count: formattedData.length,
      data: formattedData
    });

  } catch (error) {
    console.error("DeFiLlama API error:", error.message);

    return res.status(502).json({
      mode: "unavailable",
      source: "DeFiLlama",
      error:
        "Unable to fetch live protocol data. Please try again later."
    });
  }
});

module.exports = router;
