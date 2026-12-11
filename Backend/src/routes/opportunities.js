
const router = require("express").Router();

const MORPHO_API = "https://api.morpho.org";
const CACHE_DURATION = 5 * 60 * 1000;

let cachedData = null;
let lastFetched = 0;

const chainNames = {
  1: "Ethereum",
  10: "Optimism",
  137: "Polygon",
  8453: "Base",
  42161: "Arbitrum",
  43114: "Avalanche"
};

async function fetchJson(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000)
  });

  if (!response.ok) {
    throw new Error(`Morpho API error: HTTP ${response.status}`);
  }

  return response.json();
}

async function fetchMarkets() {
  const url =
    `${MORPHO_API}/v0/blue/markets?listed=true&limit=50`;

  const result = await fetchJson(url);

  if (!Array.isArray(result.data)) {
    throw new Error("Invalid market data received from Morpho");
  }

  // Fetch historical supply APY averages for each market.
  const markets = await Promise.all(
    result.data.map(async (market) => {
      try {
        const selector =
          `${market.chain_id}:${market.market_id}`;

        const apyResult = await fetchJson(
          `${MORPHO_API}/v0/blue/markets/${selector}/apy-averages`
        );

        const averages =
          apyResult.data?.supply_apy_averages || {};

        const apy = averages["24h"];

        if (typeof apy !== "number" || !Number.isFinite(apy)) {
          return null;
        }

        return {
          id: market.market_id,
          asset: "Token",
          loanTokenAddress: market.loan_token,
          collateralTokenAddress: market.collateral_token,
          chain: chainNames[market.chain_id] || `Chain ${market.chain_id}`,
          chainId: market.chain_id,
          protocol: "Morpho Blue",
          apy: Number((apy * 100).toFixed(2)),
          apyWindow: "24h average",
          source: "Morpho",
          marketUrl: `https://app.morpho.org/`,
          risk: "Not assessed"
        };
      } catch (error) {
        console.error(
          `Could not fetch APY for market ${market.market_id}:`,
          error.message
        );
        return null;
      }
    })
  );

  return markets
    .filter(Boolean)
    .sort((a, b) => b.apy - a.apy);
}

router.get("/", async (req, res) => {
  try {
    if (
      !cachedData ||
      Date.now() - lastFetched > CACHE_DURATION
    ) {
      cachedData = await fetchMarkets();
      lastFetched = Date.now();
    }

    let rows = [...cachedData];

    const { asset, chain } = req.query;

    if (asset) {
      rows = rows.filter(
        (item) =>
          item.asset.toLowerCase() === asset.toLowerCase()
      );
    }

    if (chain) {
      rows = rows.filter(
        (item) =>
          item.chain.toLowerCase() === chain.toLowerCase()
      );
    }

    res.json({
      mode: "live",
      source: "Morpho Public Read API",
      apyType: "24-hour historical average supply APY",
      disclaimer:
        "Historical APY is not guaranteed future yield. Rewards are excluded.",
      count: rows.length,
      fetchedAt: new Date(lastFetched).toISOString(),
      data: rows
    });
  } catch (error) {
    console.error("Morpho opportunities error:", error);

    res.status(502).json({
      mode: "unavailable",
      error: "Unable to fetch live Morpho market opportunities.",
      details: error.message
    });
  }
});

module.exports = router;
