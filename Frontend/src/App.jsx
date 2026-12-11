
import { useEffect, useMemo, useState } from "react";
import "./style.css";

const API_URL = "https://liquidityx-mvp-1.onrender.com/api/yields";

const money = (value) => {
  if (!Number.isFinite(Number(value))) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(Number(value));
};

const number = (value) =>
  new Intl.NumberFormat("en-US").format(Number(value) || 0);

const percent = (value) =>
  Number.isFinite(Number(value)) ? `${Number(value).toFixed(2)}%` : "—";

const shortId = (value = "") =>
  value.length > 15 ? `${value.slice(0, 8)}...${value.slice(-5)}` : value;

function App() {
  const [pools, setPools] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const [search, setSearch] = useState("");
  const [chain, setChain] = useState("All chains");
  const [category, setCategory] = useState("All pools");
  const [sortBy, setSortBy] = useState("tvl");
  const [stableOnly, setStableOnly] = useState(false);
  const [selectedPool, setSelectedPool] = useState(null);

  const [activeNav, setActiveNav] = useState("Overview");

  async function loadPools() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(API_URL);
      if (!response.ok) {
        throw new Error(`Backend returned ${response.status}`);
      }

      const result = await response.json();

      if (!result.success || !Array.isArray(result.data)) {
        throw new Error(result.message || "Invalid API response");
      }

      setPools(result.data);
      setLastUpdated(result.fetchedAt || new Date().toISOString());
    } catch (err) {
      setError(
        `${err.message}. Make sure your backend is running on port 5000 and /api/yields is registered.`
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPools();
  }, []);

  const chains = useMemo(
    () => [
      "All chains",
      ...new Set(pools.map((pool) => pool.chain).filter(Boolean).sort()),
    ],
    [pools]
  );

  const filteredPools = useMemo(() => {
    let result = [...pools];

    if (search.trim()) {
      const term = search.toLowerCase();
      result = result.filter((pool) =>
        [
          pool.project,
          pool.symbol,
          pool.chain,
          pool.pool,
          pool.exposure,
        ]
          .join(" ")
          .toLowerCase()
          .includes(term)
      );
    }

    if (chain !== "All chains") {
      result = result.filter((pool) => pool.chain === chain);
    }

    if (stableOnly) {
      result = result.filter((pool) => pool.stablecoin);
    }

    if (category === "Stablecoins") {
      result = result.filter((pool) => pool.stablecoin);
    }

    if (category === "Single asset") {
      result = result.filter(
        (pool) => pool.exposure?.toLowerCase() === "single"
      );
    }

    if (category === "Liquidity pools") {
      result = result.filter(
        (pool) =>
          pool.symbol.includes("-") ||
          pool.symbol.includes("/")
      );
    }

    if (sortBy === "apy") {
      result.sort((a, b) => b.apy - a.apy);
    } else if (sortBy === "tvl") {
      result.sort((a, b) => b.tvlUsd - a.tvlUsd);
    } else if (sortBy === "base") {
      result.sort((a, b) => (b.apyBase || 0) - (a.apyBase || 0));
    }

    return result;
  }, [pools, search, chain, category, stableOnly, sortBy]);

  const stats = useMemo(() => {
    const totalTvl = pools.reduce((sum, pool) => sum + pool.tvlUsd, 0);
    const averageApy = pools.length
      ? pools.reduce((sum, pool) => sum + pool.apy, 0) / pools.length
      : 0;

    const protocols = new Set(pools.map((pool) => pool.project));
    const chainCount = new Set(pools.map((pool) => pool.chain));

    return {
      totalTvl,
      averageApy,
      protocolCount: protocols.size,
      chainCount: chainCount.size,
    };
  }, [pools]);

  const topPools = useMemo(
    () => [...pools].sort((a, b) => b.apy - a.apy).slice(0, 5),
    [pools]
  );

  function openPool(pool) {
    setSelectedPool(pool);
  }

  return (
    <div className="lx-app">
      <aside className="lx-sidebar">
        <div className="lx-brand">
          <div className="lx-brand-mark">L</div>
          <div>
            <div className="lx-brand-name">LIQUIDITY<span>X</span></div>
            <div className="lx-brand-caption">INTELLIGENT YIELD</div>
          </div>
        </div>

        <div className="lx-side-label">WORKSPACE</div>
        <nav className="lx-nav">
          {[
            ["Overview", "◫"],
            ["Yield Explorer", "⌕"],
            ["Protocols", "⬡"],
            ["Analytics", "⌁"],
          ].map(([name, icon]) => (
            <button
              key={name}
              className={`lx-nav-item ${activeNav === name ? "active" : ""}`}
              onClick={() => setActiveNav(name)}
            >
              <span className="lx-nav-icon">{icon}</span>
              <span>{name}</span>
              {name === "Yield Explorer" && <span className="lx-nav-dot" />}
            </button>
          ))}
        </nav>

        <div className="lx-side-label lx-side-label-second">PREFERENCES</div>
        <nav className="lx-nav">
          <button className="lx-nav-item" onClick={() => setActiveNav("Settings")}>
            <span className="lx-nav-icon">⚙</span>
            <span>Settings</span>
          </button>
          <button className="lx-nav-item" onClick={() => setActiveNav("Documentation")}>
            <span className="lx-nav-icon">◇</span>
            <span>Documentation</span>
          </button>
        </nav>

        <div className="lx-sidebar-bottom">
          <div className="lx-live-card">
            <div className="lx-live-top">
              <span className="lx-live-pulse" />
              DATA CONNECTION
            </div>
            <strong>{error ? "Connection issue" : loading ? "Connecting..." : "DeFiLlama connected"}</strong>
            <p>Yield market data provider</p>
          </div>
          <div className="lx-profile">
            <div className="lx-avatar">LX</div>
            <div>
              <strong>LiquidityX</strong>
              <span>Personal workspace</span>
            </div>
            <span className="lx-profile-more">•••</span>
          </div>
        </div>
      </aside>

      <main className="lx-main">
        <header className="lx-topbar">
          <div className="lx-breadcrumb">
            <span>Workspace</span>
            <b>/</b>
            <strong>{activeNav}</strong>
          </div>
          <div className="lx-top-actions">
            <div className="lx-network-status">
              <span className="lx-live-pulse" />
              LIVE DATA
            </div>
            <button className="lx-icon-button" title="Refresh data" onClick={loadPools}>↻</button>
            <div className="lx-top-avatar">LX</div>
          </div>
        </header>

        <div className="lx-content">
          <section className="lx-welcome">
            <div>
              <div className="lx-eyebrow"><span /> DEFI YIELD INTELLIGENCE</div>
              <h1>Discover your next<br /><em>yield opportunity.</em></h1>
              <p className="lx-welcome-copy">
                Explore live DeFi yields across protocols and chains.
                Compare opportunities with transparent market data.
              </p>
            </div>
            <div className="lx-hero-art" aria-hidden="true">
              <div className="lx-orbit lx-orbit-one" />
              <div className="lx-orbit lx-orbit-two" />
              <div className="lx-orbit lx-orbit-three" />
              <div className="lx-hero-core">L<span>X</span></div>
              <div className="lx-hero-star">✳</div>
            </div>
          </section>

          {error && (
            <div className="lx-error">
              <div>
                <strong>Unable to load live yield data</strong>
                <p>{error}</p>
              </div>
              <button onClick={loadPools}>Try again</button>
            </div>
          )}

          <section className="lx-stats-grid">
            <article className="lx-stat-card lx-stat-primary">
              <div className="lx-stat-top">
                <span>Total tracked TVL</span>
                <span className="lx-stat-icon">◈</span>
              </div>
              <strong>{loading && !pools.length ? "—" : money(stats.totalTvl)}</strong>
              <div className="lx-stat-foot"><span className="lx-stat-indicator" /> Across tracked yield pools</div>
            </article>
            <article className="lx-stat-card">
              <div className="lx-stat-top">
                <span>Average pool APY</span>
                <span className="lx-stat-icon">↗</span>
              </div>
              <strong>{loading && !pools.length ? "—" : percent(stats.averageApy)}</strong>
              <div className="lx-stat-foot">Average across returned pools</div>
            </article>
            <article className="lx-stat-card">
              <div className="lx-stat-top">
                <span>Protocols tracked</span>
                <span className="lx-stat-icon">⬡</span>
              </div>
              <strong>{loading && !pools.length ? "—" : number(stats.protocolCount)}</strong>
              <div className="lx-stat-foot">Distinct protocols in dataset</div>
            </article>
            <article className="lx-stat-card">
              <div className="lx-stat-top">
                <span>Supported chains</span>
                <span className="lx-stat-icon">⌘</span>
              </div>
              <strong>{loading && !pools.length ? "—" : number(stats.chainCount)}</strong>
              <div className="lx-stat-foot">Networks represented in dataset</div>
            </article>
          </section>

          <section className="lx-market-section">
            <div className="lx-section-heading">
              <div>
                <div className="lx-eyebrow">MARKET OVERVIEW</div>
                <h2>Yield opportunities</h2>
                <p>Find and compare available pools from across DeFi.</p>
              </div>
              <div className="lx-updated">
                <span className="lx-live-pulse" />
                {lastUpdated
                  ? `Updated ${new Date(lastUpdated).toLocaleTimeString()}`
                  : "Waiting for data"}
              </div>
            </div>

            <div className="lx-filter-bar">
              <div className="lx-search">
                <span>⌕</span>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search asset, protocol or chain..."
                />
                <kbd>⌘ K</kbd>
              </div>

              <select value={chain} onChange={(event) => setChain(event.target.value)}>
                {chains.map((item) => <option key={item}>{item}</option>)}
              </select>

              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                <option>All pools</option>
                <option>Stablecoins</option>
                <option>Single asset</option>
                <option>Liquidity pools</option>
              </select>

              <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option value="tvl">Sort: TVL</option>
                <option value="apy">Sort: APY</option>
                <option value="base">Sort: Base APY</option>
              </select>
            </div>

            <div className="lx-table-wrap">
              <div className="lx-table-title">
                <div>
                  <h3>Live market list</h3>
                  <span>{number(filteredPools.length)} opportunities found</span>
                </div>
                <label className="lx-stable-toggle">
                  <input
                    type="checkbox"
                    checked={stableOnly}
                    onChange={(event) => setStableOnly(event.target.checked)}
                  />
                  <span className="lx-toggle-ui" />
                  Stablecoins only
                </label>
              </div>

              <div className="lx-table-scroll">
                <table className="lx-table">
                  <thead>
                    <tr>
                      <th>PROTOCOL / ASSET</th>
                      <th>NETWORK</th>
                      <th>TVL</th>
                      <th>BASE APY</th>
                      <th>REWARD APY</th>
                      <th>NET APY</th>
                      <th>POOL TYPE</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {loading && !pools.length ? (
                      Array.from({ length: 6 }).map((_, index) => (
                        <tr key={index} className="lx-skeleton-row">
                          <td colSpan="8"><div className="lx-skeleton" /></td>
                        </tr>
                      ))
                    ) : filteredPools.length ? (
                      filteredPools.slice(0, 100).map((pool) => (
                        <tr key={pool.pool} onClick={() => openPool(pool)} className="lx-data-row">
                          <td>
                            <div className="lx-pool-cell">
                              <div className="lx-pool-symbol">
                                {(pool.symbol || "?").slice(0, 1)}
                              </div>
                              <div>
                                <strong>{pool.project}</strong>
                                <span>{pool.symbol}</span>
                              </div>
                            </div>
                          </td>
                          <td><span className="lx-chain-pill">{pool.chain}</span></td>
                          <td className="lx-tvl-cell">{money(pool.tvlUsd)}</td>
                          <td>{percent(pool.apyBase)}</td>
                          <td>{percent(pool.apyReward)}</td>
                          <td><span className="lx-apy">{percent(pool.apy)}</span></td>
                          <td>
                            <span className={`lx-type-pill ${pool.stablecoin ? "stable" : ""}`}>
                              {pool.stablecoin ? "Stablecoin" : pool.exposure || "Variable"}
                            </span>
                          </td>
                          <td><button className="lx-row-arrow" aria-label="View pool details">↗</button></td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="8" className="lx-empty">
                          <span>⌕</span>
                          <strong>No yield pools found</strong>
                          <p>Try changing your search or filters.</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="lx-table-footer">
                <span>Showing {Math.min(filteredPools.length, 100)} of {number(filteredPools.length)} results</span>
                <span>Powered by <strong>DeFiLlama</strong></span>
              </div>
            </div>
          </section>

          <section className="lx-bottom-grid">
            <div className="lx-panel">
              <div className="lx-panel-heading">
                <div>
                  <div className="lx-eyebrow">TOP PERFORMERS</div>
                  <h2>Highest APY pools</h2>
                </div>
                <span className="lx-panel-icon">↗</span>
              </div>
              <div className="lx-top-list">
                {topPools.map((pool, index) => (
                  <button className="lx-top-item" key={pool.pool} onClick={() => openPool(pool)}>
                    <span className="lx-rank">0{index + 1}</span>
                    <span className="lx-top-asset">
                      <strong>{pool.symbol}</strong>
                      <small>{pool.project} · {pool.chain}</small>
                    </span>
                    <strong className="lx-top-apy">{percent(pool.apy)}</strong>
                  </button>
                ))}
                {!loading && !topPools.length && <p className="lx-muted">No pool data available.</p>}
              </div>
            </div>

            <div className="lx-panel lx-source-panel">
              <div className="lx-eyebrow">DATA TRANSPARENCY</div>
              <h2>Know what<br /><em>you're looking at.</em></h2>
              <p>
                Market information is retrieved from DeFiLlama. APY is a reported
                yield metric and can change. It is not a guaranteed return.
              </p>
              <div className="lx-source-line">
                <span className="lx-source-check">✓</span>
                <span>Live pool data from DeFiLlama</span>
              </div>
              <div className="lx-source-line">
                <span className="lx-source-check">✓</span>
                <span>Base and reward APY shown separately</span>
              </div>
              <div className="lx-source-line">
                <span className="lx-source-check">✓</span>
                <span>TVL displayed in USD</span>
              </div>
              <a href="https://defillama.com/yields" target="_blank" rel="noreferrer">
                Explore DeFiLlama ↗
              </a>
            </div>
          </section>

          <footer className="lx-footer">
            <span>© 2026 LIQUIDITYX. BUILT FOR THE ONCHAIN ECONOMY.</span>
            <span>MARKET DATA BY DEFILLAMA · NOT FINANCIAL ADVICE</span>
          </footer>
        </div>
      </main>

      {selectedPool && (
        <div className="lx-modal-backdrop" onClick={() => setSelectedPool(null)}>
          <section className="lx-modal" onClick={(event) => event.stopPropagation()}>
            <div className="lx-modal-head">
              <div>
                <div className="lx-eyebrow">POOL DETAILS</div>
                <h2>{selectedPool.project}</h2>
                <p>{selectedPool.symbol} · {selectedPool.chain}</p>
              </div>
              <button onClick={() => setSelectedPool(null)}>✕</button>
            </div>

            <div className="lx-modal-apy">
              <span>Reported APY</span>
              <strong>{percent(selectedPool.apy)}</strong>
            </div>

            <div className="lx-detail-grid">
              <div><span>Total value locked</span><strong>{money(selectedPool.tvlUsd)}</strong></div>
              <div><span>Base APY</span><strong>{percent(selectedPool.apyBase)}</strong></div>
              <div><span>Reward APY</span><strong>{percent(selectedPool.apyReward)}</strong></div>
              <div><span>Stablecoin pool</span><strong>{selectedPool.stablecoin ? "Yes" : "No"}</strong></div>
              <div><span>Impermanent loss risk</span><strong>{selectedPool.ilRisk || "Unknown"}</strong></div>
              <div><span>Exposure</span><strong>{selectedPool.exposure || "Unknown"}</strong></div>
            </div>

            <div className="lx-pool-id">
              <span>POOL IDENTIFIER</span>
              <code>{selectedPool.pool}</code>
            </div>

            <p className="lx-modal-note">
              APY and TVL are reported market data, not guaranteed future results.
              Always verify pool contracts and protocol risks before depositing.
            </p>

            {selectedPool.url && (
              <a className="lx-modal-link" href={selectedPool.url} target="_blank" rel="noreferrer">
                Visit protocol ↗
              </a>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
