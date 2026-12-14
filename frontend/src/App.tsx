
const navigation = [
  "Dashboard",
  "Market Intelligence",
  "Setup Scanner",
  "Setup Monitor",
  "Performance",
];

function App() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">TA</div>
          <div>
            <strong>Trading Assistant</strong>
            <small>Market Intelligence</small>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav>
          {navigation.map((item, index) => (
            <div
              className={`nav-item ${index === 0 ? "active" : ""}`}
              key={item}
            >
              <span>{["⌂", "◈", "⌕", "◷", "▥"][index]}</span>
              {item}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="nav-label">SUPPORT</div>
          <div className="nav-item">⚙ Account & Settings</div>
          <div className="nav-item">✉ Contact Admin</div>
          <div className="user-profile">
            <div className="avatar">U</div>
            <div>
              <strong>User Account</strong>
              <small>Free Trial</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="dashboard">
        <header className="topbar">
          <div>
            <div className="eyebrow">MARKET WORKSPACE</div>
            <h1>Dashboard</h1>
          </div>
          <div className="topbar-right">
            <span className="market-clock">WIB</span>
            <span className="demo-label">SIMULATION DATA</span>
          </div>
        </header>

        <section className="instrument-bar">
          <div>
            <span className="eyebrow">SELECTED INSTRUMENT</span>
            <h2>XAUUSD <small>Gold / US Dollar</small></h2>
          </div>
          <div className="timeframe">H4 · H1 · M15 · M5</div>
        </section>

        <section className="status-grid">
          <article className="metric-card">
            <span>ENGINE STATUS</span>
            <strong className="status-pending">NOT CONNECTED</strong>
            <small>Analysis engine initialization pending</small>
          </article>
          <article className="metric-card">
            <span>MARKET DATA</span>
            <strong>NOT CONNECTED</strong>
            <small>Waiting for provider configuration</small>
          </article>
          <article className="metric-card">
            <span>MARKET REGIME</span>
            <strong>WAITING</strong>
            <small>Requires validated market data</small>
          </article>
          <article className="metric-card">
            <span>ACTIVE SETUPS</span>
            <strong>0</strong>
            <small>No live setup data yet</small>
          </article>
        </section>

        <section className="decision-panel">
          <div>
            <span className="eyebrow">CENTRAL ANALYSIS DECISION</span>
            <h2>WAIT</h2>
            <p>Analysis is not available until the data connection is active.</p>
          </div>
          <div className="decision-status">AWAITING DATA</div>
        </section>

        <section className="main-grid">
          <article className="panel chart-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">MARKET INTELLIGENCE</span>
                <h3>XAUUSD Chart Preview</h3>
              </div>
              <span className="panel-tag">CHART PLACEHOLDER</span>
            </div>
            <div className="chart-placeholder">
              <div className="chart-center">
                <span className="chart-symbol">◈</span>
                <strong>Market Chart</strong>
                <small>Chart integration will be added later</small>
              </div>
            </div>
            <div className="chart-footer">
              <span>H4 · H1 · M15 · M5</span>
              <span>TradingView Integration: Pending</span>
            </div>
          </article>

          <article className="panel snapshot-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">MARKET OVERVIEW</span>
                <h3>Market Snapshot</h3>
              </div>
            </div>
            <div className="snapshot-row">
              <span>H4 Direction</span>
              <strong>Waiting</strong>
            </div>
            <div className="snapshot-row">
              <span>H1 Context</span>
              <strong>Waiting</strong>
            </div>
            <div className="snapshot-row">
              <span>M15 Setup</span>
              <strong>Waiting</strong>
            </div>
            <div className="snapshot-row">
              <span>M5 Entry</span>
              <strong>Waiting</strong>
            </div>
            <div className="snapshot-row">
              <span>News Risk</span>
              <strong>Unavailable</strong>
            </div>
          </article>
        </section>

        <section className="bottom-grid">
          <article className="panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">SETUP MONITOR</span>
                <h3>Latest Setups</h3>
              </div>
              <span className="panel-tag">0 RECORDS</span>
            </div>
            <div className="empty-state">
              No setup records available.
              <small>Setups will appear after the Analysis Engine is connected.</small>
            </div>
          </article>

          <article className="panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">MARKET INTELLIGENCE</span>
                <h3>News & Insight</h3>
              </div>
              <span className="panel-tag">PENDING</span>
            </div>
            <div className="empty-state">
              News data is not connected.
              <small>Economic events and fundamental analysis will appear here.</small>
            </div>
          </article>
        </section>

        <footer className="dashboard-footer">
          Trading Assistant · Central Analysis Engine · WIB
          <span>Development Environment</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
