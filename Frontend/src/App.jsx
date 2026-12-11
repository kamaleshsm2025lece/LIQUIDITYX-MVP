import { useCallback, useEffect, useMemo, useState } from "react";
import "./style.css";

const API_URL = "https://liquidityx-mvp-1.onrender.com/api/yields";

const money = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(n);
};

const number = (value) =>
  new Intl.NumberFormat("en-US").format(Number(value) || 0);

const percent = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? `${n.toFixed(2)}%` : "—";
};

function App() {
  const [pools, setPools] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const [search, setSearch] = useState("");
  const [chain, setChain] = useState("All chains");
  const [category, setCategory] = useState("All pools");
  const [sortBy, setSortBy] = useState("tvl");
  const [stableOnly, setStableOnly] = useState(false);

  const [selectedPool, setSelectedPool] = useState(null);
  const [activeNav, setActiveNav] = useState("Overview");
  const [showAllPools, setShowAllPools] = useState(false);

  // FETCH LIVE YIELD DATA
  const loadPools = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(API_URL);

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const result = await response.json();

      if (!result.success || !Array.isArray(result.data)) {
        throw new Error(
          result.message || "The API returned an unexpected response"
        );
      }

      setPools(result.data);
      setLastUpdated(result.fetchedAt || new Date().toISOString());
    } catch (err) {
      setError(
        `${err.message}. Please check the backend connection and try again.`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPools();
  }, [loadPools]);

  // KEYBOARD SHORTCUTS
  useEffect(() => {
    const handleShortcut = (event) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        document.querySelector(".lx-search input")?.focus();
      }

      if (event.key === "Escape") {
        setSelectedPool(null);
      }
    };

    window.addEventListener("keydown", handleShortcut);

    return () => {
      window.removeEventListener("keydown", handleShortcut);
    };
  }, []);

  // AVAILABLE CHAINS
  const chains = useMemo(
    () => [
      "All chains",
      ...new Set(
        pools.map((pool) => pool.chain).filter(Boolean).sort()
      ),
    ],
    [pools]
  );

  // SEARCH, FILTER AND SORT
  const filteredPools = useMemo(() => {
    let result = [...pools];

    const term = search.trim().toLowerCase();

    if (term) {
      result = result.filter((pool) =>
        [
          pool.project,
          pool.symbol,
          pool.chain,
          pool.pool,
          pool.exposure,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(term)
      );
    }

    if (chain !== "All chains") {
      result = result.filter((pool) => pool.chain === chain);
    }

    if (stableOnly || category === "Stablecoins") {
      result = result.filter((pool) => Boolean(pool.stablecoin));
    }

    if (category === "Single asset") {
      result = result.filter(
        (pool) => pool.exposure?.toLowerCase() === "single"
      );
    }

    if (category === "Liquidity pools") {
      result = result.filter(
        (pool) =>
          (pool.symbol || "").includes("-") ||
          (pool.symbol || "").includes("/")
      );
    }

    result.sort((a, b) => {
      if (sortBy === "apy") {
        return (Number(b.apy) || 0) - (Number(a.apy) || 0);
      }

      if (sortBy === "base") {
        return (
          (Number(b.apyBase) || 0) -
          (Number(a.apyBase) || 0)
        );
      }

      return (
        (Number(b.tvlUsd) || 0) -
        (Number(a.tvlUsd) || 0)
      );
    });

    return result;
  }, [pools, search, chain, category, stableOnly, sortBy]);

  // DASHBOARD STATISTICS
  const stats = useMemo(() => {
    const totalTvl = pools.reduce(
      (sum, pool) => sum + (Number(pool.tvlUsd) || 0),
      0
    );

    const validApy = pools
      .map((pool) => Number(pool.apy))
      .filter(Number.isFinite);

    const averageApy = validApy.length
      ? validApy.reduce((sum, value) => sum + value, 0) /
        validApy.length
      : 0;

    return {
      totalTvl,
      averageApy,
      protocolCount: new Set(
        pools.map((pool) => pool.project).filter(Boolean)
      ).size,
      chainCount: new Set(
        pools.map((pool) => pool.chain).filter(Boolean)
      ).size,
      stableCount: pools.filter((pool) => pool.stablecoin).length,
    };
  }, [pools]);

  // TOP APY POOLS
  const topPools = useMemo(
    () =>
      [...pools]
        .sort(
          (a, b) =>
            (Number(b.apy) || 0) - (Number(a.apy) || 0)
        )
        .slice(0, 5),
    [pools]
  );

  // PROTOCOL DIRECTORY DATA
  const protocols = useMemo(() => {
    const grouped = new Map();

    pools.forEach((pool) => {
      const key = pool.project || "Unknown protocol";

      if (!grouped.has(key)) {
        grouped.set(key, {
          name: key,
          pools: 0,
          tvl: 0,
          bestApy: -Infinity,
          chains: new Set(),
        });
      }

      const item = grouped.get(key);

      item.pools += 1;
      item.tvl += Number(pool.tvlUsd) || 0;
      item.bestApy = Math.max(
        item.bestApy,
        Number(pool.apy) || 0
      );

      if (pool.chain) {
        item.chains.add(pool.chain);
      }
    });

    return [...grouped.values()].sort(
      (a, b) => b.tvl - a.tvl
    );
  }, [pools]);

  // RESET FILTERS
  const clearFilters = () => {
    setSearch("");
    setChain("All chains");
    setCategory("All pools");
    setSortBy("tvl");
    setStableOnly(false);
  };

  // OPEN POOL DETAILS
  const openPool = (pool) => {
    setSelectedPool(pool);
  };

  // REUSABLE POOL TABLE
  const renderPoolTable = (items, limit = 100) => (
    <div className="lx-table-wrap">
      <div className="lx-table-title">
        <div>
          <h3>Live market list</h3>
          <span>{number(items.length)} opportunities found</span>
        </div>

        <label className="lx-stable-toggle">
          <input
            type="checkbox"
            checked={stableOnly}
            onChange={(event) =>
              setStableOnly(event.target.checked)
            }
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
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="lx-skeleton-row">
                  <td colSpan="8">
                    <div className="lx-skeleton" />
                  </td>
                </tr>
              ))
            ) : items.length ? (
              items.slice(0, limit).map((pool) => (
                <tr
                  key={
                    pool.pool ||
                    `${pool.project}-${pool.symbol}`
                  }
                  onClick={() => openPool(pool)}
                  className="lx-data-row"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      openPool(pool);
                    }
                  }}
                >
                  <td>
                    <div className="lx-pool-cell">
                      <div className="lx-pool-symbol">
                        {(pool.symbol || "?").slice(0, 1)}
                      </div>

                      <div>
                        <strong>
                          {pool.project || "Unknown"}
                        </strong>
                        <span>{pool.symbol || "—"}</span>
                      </div>
                    </div>
                  </td>

                  <td>
                    <span className="lx-chain-pill">
                      {pool.chain || "—"}
                    </span>
                  </td>

                  <td className="lx-tvl-cell">
                    {money(pool.tvlUsd)}
                  </td>

                  <td>{percent(pool.apyBase)}</td>
                  <td>{percent(pool.apyReward)}</td>

                  <td>
                    <span className="lx-apy">
                      {percent(pool.apy)}
                    </span>
                  </td>

                  <td>
                    <span
                      className={`lx-type-pill ${
                        pool.stablecoin ? "stable" : ""
                      }`}
                    >
                      {pool.stablecoin
                        ? "Stablecoin"
                        : pool.exposure || "Variable"}
                    </span>
                  </td>

                  <td>
                    <button
                      className="lx-row-arrow"
                      aria-label={`View ${
                        pool.symbol || "pool"
                      } details`}
                      onClick={(event) => {
                        event.stopPropagation();
                        openPool(pool);
                      }}
                    >
                      ↗
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="8" className="lx-empty">
                  <span>⌕</span>
                  <strong>No yield pools found</strong>
                  <p>Change your search or filters.</p>
                  <button onClick={clearFilters}>
                    Clear filters
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="lx-table-footer">
        <span>
          Showing {Math.min(items.length, limit)} of{" "}
          {number(items.length)} results
        </span>

        <span>
          Powered by <strong>DeFiLlama</strong>
        </span>
      </div>
    </div>
  );

  // PAGE HEADINGS
  const pageHeading = {
    Overview: [
      "DEFI YIELD INTELLIGENCE",
      "Discover your next",
      "yield opportunity.",
    ],
    "Yield Explorer": [
      "MARKET SCANNER",
      "Explore live",
      "yield opportunities.",
    ],
    Protocols: [
      "PROTOCOL DIRECTORY",
      "Explore DeFi",
      "protocols.",
    ],
    Analytics: [
      "MARKET INSIGHTS",
      "Understand the",
      "yield market.",
    ],
    Settings: [
      "WORKSPACE PREFERENCES",
      "Your workspace,",
      "your controls.",
    ],
    Documentation: [
      "LIQUIDITYX GUIDE",
      "Understand the",
      "platform.",
    ],
  }[activeNav];

  return (
    <div className="lx-app">
      {/* SIDEBAR */}
      <aside className="lx-sidebar">
        <div className="lx-brand">
          <div className="lx-brand-mark">L</div>

          <div>
            <div className="lx-brand-name">
              LIQUIDITY<span>X</span>
            </div>

            <div className="lx-brand-caption">
              INTELLIGENT YIELD
            </div>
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
              className={`lx-nav-item ${
                activeNav === name ? "active" : ""
              }`}
              onClick={() => setActiveNav(name)}
            >
              <span className="lx-nav-icon">{icon}</span>
              <span>{name}</span>

              {name === "Yield Explorer" && (
                <span className="lx-nav-dot" />
              )}
            </button>
          ))}
        </nav>

        <div className="lx-side-label lx-side-label-second">
          PREFERENCES
        </div>

        <nav className="lx-nav">
          <button
            className={`lx-nav-item ${
              activeNav === "Settings" ? "active" : ""
            }`}
            onClick={() => setActiveNav("Settings")}
          >
            <span className="lx-nav-icon">⚙</span>
            <span>Settings</span>
          </button>

          <button
            className={`lx-nav-item ${
              activeNav === "Documentation" ? "active" : ""
            }`}
            onClick={() => setActiveNav("Documentation")}
          >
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

            <strong>
              {error
                ? "Connection issue"
                : loading
                ? "Connecting..."
                : "DeFiLlama connected"}
            </strong>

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

      {/* MAIN CONTENT */}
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

            <button
              className="lx-icon-button"
              title="Refresh data"
              aria-label="Refresh data"
              onClick={loadPools}
              disabled={loading}
            >
              {loading ? "…" : "↻"}
            </button>

            <div className="lx-top-avatar">LX</div>
          </div>
        </header>

        <div className="lx-content">
          {/* HERO */}
          <section className="lx-welcome">
            <div>
              <div className="lx-eyebrow">
                <span />
                {pageHeading[0]}
              </div>

              <h1>
                {pageHeading[1]}
                <br />
                <em>{pageHeading[2]}</em>
              </h1>

              <p className="lx-welcome-copy">
                {activeNav === "Documentation"
                  ? "A clear guide to the data, filters and risk information shown in LIQUIDITYX."
                  : "Explore live DeFi yields across protocols and chains. Compare opportunities with transparent market data."}
              </p>
            </div>

            <div className="lx-hero-art" aria-hidden="true">
              <div className="lx-orbit lx-orbit-one" />
              <div className="lx-orbit lx-orbit-two" />
              <div className="lx-orbit lx-orbit-three" />
              <div className="lx-hero-core">
                L<span>X</span>
              </div>
              <div className="lx-hero-star">✳</div>
            </div>
          </section>

          {/* API ERROR */}
          {error && (
            <div className="lx-error">
              <div>
                <strong>Unable to load live yield data</strong>
                <p>{error}</p>
              </div>

              <button onClick={loadPools} disabled={loading}>
                Try again
              </button>
            </div>
          )}

          {/* DASHBOARD STATS */}
          {activeNav !== "Settings" &&
            activeNav !== "Documentation" && (
              <section className="lx-stats-grid">
                <article className="lx-stat-card lx-stat-primary">
                  <div className="lx-stat-top">
                    <span>Total tracked TVL</span>
                    <span className="lx-stat-icon">◈</span>
                  </div>

                  <strong>
                    {loading && !pools.length
                      ? "—"
                      : money(stats.totalTvl)}
                  </strong>

                  <div className="lx-stat-foot">
                    <span className="lx-stat-indicator" />
                    Across tracked yield pools
                  </div>
                </article>

                <article className="lx-stat-card">
                  <div className="lx-stat-top">
                    <span>Average pool APY</span>
                    <span className="lx-stat-icon">↗</span>
                  </div>

                  <strong>
                    {loading && !pools.length
                      ? "—"
                      : percent(stats.averageApy)}
                  </strong>

                  <div className="lx-stat-foot">
                    Average across returned pools
                  </div>
                </article>

                <article className="lx-stat-card">
                  <div className="lx-stat-top">
                    <span>Protocols tracked</span>
                    <span className="lx-stat-icon">⬡</span>
                  </div>

                  <strong>{number(stats.protocolCount)}</strong>

                  <div className="lx-stat-foot">
                    Distinct protocols
                  </div>
                </article>

                <article className="lx-stat-card">
                  <div className="lx-stat-top">
                    <span>Supported chains</span>
                    <span className="lx-stat-icon">⌘</span>
                  </div>

                  <strong>{number(stats.chainCount)}</strong>

                  <div className="lx-stat-foot">
                    {number(stats.stableCount)} stablecoin pools
                  </div>
                </article>
              </section>
            )}

          {/* OVERVIEW AND YIELD EXPLORER */}
          {(activeNav === "Overview" ||
            activeNav === "Yield Explorer") && (
            <section className="lx-market-section">
              <div className="lx-section-heading">
                <div>
                  <div className="lx-eyebrow">
                    MARKET OVERVIEW
                  </div>

                  <h2>
                    {activeNav === "Overview"
                      ? "Yield opportunities"
                      : "Yield explorer"}
                  </h2>

                  <p>
                    Find and compare available pools from across DeFi.
                  </p>
                </div>

                <div className="lx-updated">
                  <span className="lx-live-pulse" />

                  {lastUpdated
                    ? `Updated ${new Date(
                        lastUpdated
                      ).toLocaleTimeString()}`
                    : "Waiting for data"}
                </div>
              </div>

              {/* FILTERS */}
              <div className="lx-filter-bar">
                <div className="lx-search">
                  <span>⌕</span>

                  <input
                    value={search}
                    onChange={(event) =>
                      setSearch(event.target.value)
                    }
                    placeholder="Search asset, protocol or chain..."
                  />

                  <kbd>Ctrl K</kbd>
                </div>

                <select
                  value={chain}
                  onChange={(event) =>
                    setChain(event.target.value)
                  }
                  aria-label="Filter by chain"
                >
                  {chains.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>

                <select
                  value={category}
                  onChange={(event) =>
                    setCategory(event.target.value)
                  }
                  aria-label="Filter by pool type"
                >
                  <option>All pools</option>
                  <option>Stablecoins</option>
                  <option>Single asset</option>
                  <option>Liquidity pools</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(event) =>
                    setSortBy(event.target.value)
                  }
                  aria-label="Sort pools"
                >
                  <option value="tvl">Sort: TVL</option>
                  <option value="apy">Sort: APY</option>
                  <option value="base">Sort: Base APY</option>
                </select>

                <button
                  className="lx-clear-filters"
                  onClick={clearFilters}
                >
                  Reset
                </button>
              </div>

              {renderPoolTable(
                filteredPools,
                showAllPools ? filteredPools.length : 100
              )}

              {filteredPools.length > 100 && (
                <button
                  className="lx-clear-filters"
                  onClick={() =>
                    setShowAllPools((value) => !value)
                  }
                >
                  {showAllPools
                    ? "Show first 100"
                    : `Show all ${number(
                        filteredPools.length
                      )} pools`}
                </button>
              )}
            </section>
          )}

          {/* OVERVIEW BOTTOM PANELS */}
          {activeNav === "Overview" && (
            <section className="lx-bottom-grid">
              <div className="lx-panel">
                <div className="lx-panel-heading">
                  <div>
                    <div className="lx-eyebrow">
                      TOP PERFORMERS
                    </div>
                    <h2>Highest APY pools</h2>
                  </div>

                  <span className="lx-panel-icon">↗</span>
                </div>

                <div className="lx-top-list">
                  {topPools.map((pool, index) => (
                    <button
                      className="lx-top-item"
                      key={pool.pool || index}
                      onClick={() => openPool(pool)}
                    >
                      <span className="lx-rank">
                        0{index + 1}
                      </span>

                      <span className="lx-top-asset">
                        <strong>{pool.symbol}</strong>
                        <small>
                          {pool.project} · {pool.chain}
                        </small>
                      </span>

                      <strong className="lx-top-apy">
                        {percent(pool.apy)}
                      </strong>
                    </button>
                  ))}

                  {!loading && !topPools.length && (
                    <p className="lx-muted">
                      No pool data available.
                    </p>
                  )}
                </div>
              </div>

              <div className="lx-panel lx-source-panel">
                <div className="lx-eyebrow">
                  DATA TRANSPARENCY
                </div>

                <h2>
                  Know what
                  <br />
                  <em>you're looking at.</em>
                </h2>

                <p>
                  Market information is retrieved from DeFiLlama.
                  APY is a reported yield metric and can change.
                  It is not a guaranteed return.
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

                <a
                  href="https://defillama.com/yields"
                  target="_blank"
                  rel="noreferrer"
                >
                  Explore DeFiLlama ↗
                </a>
              </div>
            </section>
          )}

          {/* PROTOCOLS PAGE */}
          {activeNav === "Protocols" && (
            <section className="lx-market-section">
              <div className="lx-section-heading">
                <div>
                  <div className="lx-eyebrow">ECOSYSTEM</div>
                  <h2>Protocol directory</h2>
                  <p>
                    {number(protocols.length)} protocols found in
                    the current yield dataset.
                  </p>
                </div>
              </div>

              <div className="lx-table-wrap">
                <div className="lx-table-scroll">
                  <table className="lx-table">
                    <thead>
                      <tr>
                        <th>PROTOCOL</th>
                        <th>POOLS</th>
                        <th>TVL</th>
                        <th>BEST APY</th>
                        <th>CHAINS</th>
                      </tr>
                    </thead>

                    <tbody>
                      {protocols.slice(0, 200).map((item) => (
                        <tr
                          key={item.name}
                          className="lx-data-row"
                        >
                          <td>
                            <strong>{item.name}</strong>
                          </td>
                          <td>{number(item.pools)}</td>
                          <td>{money(item.tvl)}</td>
                          <td>
                            <span className="lx-apy">
                              {percent(item.bestApy)}
                            </span>
                          </td>
                          <td>{number(item.chains.size)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="lx-table-footer">
                  Showing top 200 protocols by TVL
                </div>
              </div>
            </section>
          )}

          {/* ANALYTICS PAGE */}
          {activeNav === "Analytics" && (
            <section className="lx-bottom-grid">
              <div className="lx-panel">
                <div className="lx-eyebrow">
                  DATASET BREAKDOWN
                </div>

                <h2>Market analytics</h2>

                <div className="lx-detail-grid">
                  <div>
                    <span>Total pools</span>
                    <strong>{number(pools.length)}</strong>
                  </div>

                  <div>
                    <span>Stablecoin pools</span>
                    <strong>{number(stats.stableCount)}</strong>
                  </div>

                  <div>
                    <span>Protocols</span>
                    <strong>{number(stats.protocolCount)}</strong>
                  </div>

                  <div>
                    <span>Chains</span>
                    <strong>{number(stats.chainCount)}</strong>
                  </div>

                  <div>
                    <span>Total TVL</span>
                    <strong>{money(stats.totalTvl)}</strong>
                  </div>

                  <div>
                    <span>Average APY</span>
                    <strong>{percent(stats.averageApy)}</strong>
                  </div>
                </div>
              </div>

              <div className="lx-panel">
                <div className="lx-eyebrow">TOP BY APY</div>
                <h2>Highest reported yields</h2>

                <div className="lx-top-list">
                  {topPools.map((pool, i) => (
                    <button
                      className="lx-top-item"
                      key={pool.pool || i}
                      onClick={() => openPool(pool)}
                    >
                      <span className="lx-rank">0{i + 1}</span>

                      <span className="lx-top-asset">
                        <strong>{pool.symbol}</strong>
                        <small>
                          {pool.project} · {pool.chain}
                        </small>
                      </span>

                      <strong className="lx-top-apy">
                        {percent(pool.apy)}
                      </strong>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* SETTINGS PAGE */}
          {activeNav === "Settings" && (
            <section className="lx-panel">
              <div className="lx-eyebrow">PREFERENCES</div>
              <h2>Workspace settings</h2>

              <p>
                These settings control the current dashboard view.
              </p>

              <div className="lx-source-line">
                <label className="lx-stable-toggle">
                  <input
                    type="checkbox"
                    checked={stableOnly}
                    onChange={(event) =>
                      setStableOnly(event.target.checked)
                    }
                  />

                  <span className="lx-toggle-ui" />
                  Show stablecoin pools only
                </label>
              </div>

              <div className="lx-source-line">
                <span>Data provider</span>
                <strong>DeFiLlama API</strong>
              </div>

              <div className="lx-source-line">
                <span>Backend</span>
                <strong>Render · liquidityx-mvp-1</strong>
              </div>

              <button
                className="lx-clear-filters"
                onClick={clearFilters}
              >
                Reset dashboard filters
              </button>
            </section>
          )}

          {/* DOCUMENTATION PAGE */}
          {activeNav === "Documentation" && (
            <section className="lx-panel lx-source-panel">
              <div className="lx-eyebrow">
                GETTING STARTED
              </div>

              <h2>How LIQUIDITYX works</h2>

              <p>
                <strong>Yield Explorer:</strong> Search assets,
                protocols and networks. Filter by chain or pool
                category, then sort by TVL or APY.
              </p>

              <p>
                <strong>Protocol Directory:</strong> Compare
                protocols by pool count, tracked TVL, highest
                reported APY and chain coverage.
              </p>

              <p>
                <strong>Analytics:</strong> Review summary metrics
                calculated from the pool data returned by the API.
              </p>

              <p>
                <strong>Pool details:</strong> Select any pool to
                inspect its reported APY, TVL, exposure and pool
                identifier.
              </p>

              <p>
                <strong>Risk note:</strong> APY is variable and
                historical/reported yield is not guaranteed. This
                dashboard does not execute deposits or connect a
                wallet.
              </p>

              <a
                href="https://defillama.com/yields"
                target="_blank"
                rel="noreferrer"
              >
                View DeFiLlama yield methodology ↗
              </a>
            </section>
          )}

          {/* FOOTER */}
          <footer className="lx-footer">
            <span>
              © 2026 LIQUIDITYX. BUILT FOR THE ONCHAIN ECONOMY.
            </span>

            <span>
              MARKET DATA BY DEFILLAMA · NOT FINANCIAL ADVICE
            </span>
          </footer>
        </div>
      </main>

      {/* POOL DETAILS MODAL */}
      {selectedPool && (
        <div
          className="lx-modal-backdrop"
          onClick={() => setSelectedPool(null)}
        >
          <section
            className="lx-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Pool details"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="lx-modal-head">
              <div>
                <div className="lx-eyebrow">POOL DETAILS</div>

                <h2>{selectedPool.project}</h2>

                <p>
                  {selectedPool.symbol} · {selectedPool.chain}
                </p>
              </div>

              <button
                aria-label="Close details"
                onClick={() => setSelectedPool(null)}
              >
                ✕
              </button>
            </div>

            <div className="lx-modal-apy">
              <span>Reported APY</span>
              <strong>{percent(selectedPool.apy)}</strong>
            </div>

            <div className="lx-detail-grid">
              <div>
                <span>Total value locked</span>
                <strong>{money(selectedPool.tvlUsd)}</strong>
              </div>

              <div>
                <span>Base APY</span>
                <strong>{percent(selectedPool.apyBase)}</strong>
              </div>

              <div>
                <span>Reward APY</span>
                <strong>{percent(selectedPool.apyReward)}</strong>
              </div>

              <div>
                <span>Stablecoin pool</span>
                <strong>
                  {selectedPool.stablecoin ? "Yes" : "No"}
                </strong>
              </div>

              <div>
                <span>Impermanent loss risk</span>
                <strong>
                  {selectedPool.ilRisk || "Unknown"}
                </strong>
              </div>

              <div>
                <span>Exposure</span>
                <strong>
                  {selectedPool.exposure || "Unknown"}
                </strong>
              </div>
            </div>

            <div className="lx-pool-id">
              <span>POOL IDENTIFIER</span>
              <code>{selectedPool.pool}</code>
            </div>

            <p className="lx-modal-note">
              APY and TVL are reported market data, not guaranteed
              future results. Always verify pool contracts and
              protocol risks before depositing.
            </p>

            {selectedPool.url && (
              <a
                className="lx-modal-link"
                href={selectedPool.url}
                target="_blank"
                rel="noreferrer"
              >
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