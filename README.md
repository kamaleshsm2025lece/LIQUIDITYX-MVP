# LIQUIDITYX — Cross-chain DeFi Yield Aggregator

A hackathon MVP demonstrating cross-chain yield discovery, risk-aware ranking, route estimation and portfolio monitoring.

## Important scope
- This starter runs in **demo mode** with clearly labelled sample opportunities.
- It does not custody funds, bridge assets, or execute swaps.
- APYs and risk scores in demo mode are illustrative, not live offers or financial advice.
- Never paste a seed phrase or private key into this project.
- Real execution requires audited contracts, verified protocol integrations, chain-specific testing and explicit wallet approvals.

## Requirements
- Node.js 20+
- MongoDB optional for persistence (the demo works without it)

## Run
```bash
npm install
npm --prefix Backend install
npm --prefix Frontend install
npm run dev
```
Frontend: http://localhost:5173  
API health: http://localhost:5000/api/health

Copy `Backend/.env.example` to `Backend/.env` to enable MongoDB.

## Current MVP features
- Responsive dark-luxury dashboard
- Opportunity comparison and filters
- Risk-aware route ranking (illustrative scoring model)
- Route quote preview (no transaction execution)
- Portfolio demo metrics
- Express API and optional MongoDB connection

## Next integration milestones
1. Replace sample opportunity data with a documented DeFiLlama adapter.
2. Add protocol-specific adapters and validate chain IDs, tokens, pool addresses and TVL.
3. Integrate wallet connection using a maintained wallet SDK.
4. Add LI.FI quote retrieval for cross-chain route estimates.
5. Add audited smart-contract integration only after testnet validation and security review.
