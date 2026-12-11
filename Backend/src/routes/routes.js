const router = require("express").Router();
const opportunities = require("../data/opportunities");
router.post("/quote", (req, res) => {
  const amount = Number(req.body.amount);
  const asset = String(req.body.asset || "USDC").toUpperCase();
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000)
    return res.status(400).json({ error:"Enter an amount greater than 0 and at most 1,000,000." });
  const ranked = opportunities.filter(x => x.asset === asset).map(x => {
    const riskPenalty = x.risk * 0.75;
    const feePenalty = Math.min(x.fee * 0.35, 1.5);
    const liquidityBonus = Math.min(Math.log10(x.tvl) - 6, 1.5);
    const score = Math.max(0, x.apy - riskPenalty - feePenalty + liquidityBonus);
    return {...x, score:Number(score.toFixed(2)), estimatedAnnualYield:Number((amount*x.apy/100).toFixed(2))};
  }).sort((a,b)=>b.score-a.score);
  res.json({mode:"demo", amount, asset, routes:ranked,
    disclaimer:"Ranking is an educational heuristic, not a security audit or personalized financial advice. No funds are moved."});
});
module.exports = router;
