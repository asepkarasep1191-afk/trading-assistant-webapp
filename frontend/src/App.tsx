
import { useEffect, useState } from "react";
import {
  checkBackendHealth,
  getInstruments,
  type BackendHealth,
  type Instrument,
} from "./lib/api";

const navigation = [
  { name: "Dashboard", icon: "⌂" },
  { name: "Market Intelligence", icon: "◇" },
  { name: "Setup Scanner", icon: "⌕" },
  { name: "Setup Monitor", icon: "◷" },
  { name: "Performance", icon: "▥" },
];

const supportNavigation = [
  { name: "Account & Settings", icon: "⚙" },
  { name: "Contact Admin", icon: "✉" },
];

const pageDescriptions: Record<string, string> = {
  "Market Intelligence":
    "Analisis Market Regime, Multi-Timeframe, Market Structure, Liquidity, Order Blocks, Momentum, dan News.",
  "Setup Scanner":
    "Temukan dan tinjau peluang BUY, SELL, atau WAIT berdasarkan aturan strategi.",
  "Setup Monitor":
    "Pantau perkembangan setup, Entry, Stop Loss, dan target secara terstruktur.",
  Performance:
    "Evaluasi kinerja Central Analysis Engine berdasarkan instrumen, timeframe, strategi, dan berita.",
};

function DashboardHome() {
  const [backendStatus, setBackendStatus] = useState<
    "checking" | "online" | "offline"
  >("checking");

  const [backendInfo, setBackendInfo] = useState<BackendHealth | null>(null);
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [selectedSymbol, setSelectedSymbol] = useState("XAUUSD");
  const [instrumentStatus, setInstrumentStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let active = true;

    checkBackendHealth()
      .then((data) => {
        if (!active) return;
        setBackendInfo(data);
        setBackendStatus("online");
      })
      .catch(() => {
        if (!active) return;
        setBackendInfo(null);
        setBackendStatus("offline");
      });

    getInstruments()
      .then((instrumentData) => {
        if (!active) return;
        setInstruments(instrumentData);
        setInstrumentStatus("ready");
        setSelectedSymbol((currentSymbol) => {
          if (instrumentData.some((item) => item.symbol === currentSymbol)) {
            return currentSymbol;
          }
          return instrumentData[0]?.symbol ?? currentSymbol;
        });
      })
      .catch(() => {
        if (!active) return;
        setInstrumentStatus("error");
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedInstrument = instruments.find(
    (instrument) => instrument.symbol === selectedSymbol,
  );

  return (
    <>
      <section className="instrument-bar">
        <div>
          <span className="eyebrow">SELECTED INSTRUMENT</span>
          <h2>
            {selectedSymbol} <small>{selectedInstrument?.name ?? "Select an instrument"}</small>
          </h2>
        </div>
        <div className="instrument-controls">
          <label className="instrument-select-label" htmlFor="instrument-select">INSTRUMENT</label>
          <select
            id="instrument-select"
            className="instrument-select"
            value={selectedSymbol}
            onChange={(event) => setSelectedSymbol(event.target.value)}
            disabled={instrumentStatus !== "ready" || instruments.length === 0}
          >
            {instruments.map((instrument) => (
              <option key={instrument.id} value={instrument.symbol}>
                {instrument.symbol} — {instrument.name}
              </option>
            ))}
          </select>
          <span className="timeframe">H4 · H1 · M15 · M5</span>
          <small className={`instrument-status ${instrumentStatus}`}>
            {instrumentStatus === "loading" ? "Loading instruments…" : instrumentStatus === "ready" ? `${instruments.length} active instruments` : "Instrument data unavailable"}
          </small>
        </div>
      </section>

      <section className="status-grid">
        <article className="metric-card">
          <span>BACKEND API STATUS</span>
          <strong>
            {backendStatus === "checking"
              ? "CHECKING"
              : backendStatus === "online"
                ? "ONLINE"
                : "OFFLINE"}
          </strong>
          <small>
            {backendStatus === "online" && backendInfo
              ? `${backendInfo.service} · v${backendInfo.version}`
              : backendStatus === "checking"
                ? "Checking Railway connection..."
                : "Railway backend unavailable"}
          </small>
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
          <p>
            Analysis is not available until the data connection is active.
          </p>
        </div>
        <span className="panel-tag">AWAITING DATA</span>
      </section>

      <section className="main-grid">
        <article className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">MARKET INTELLIGENCE</span>
              <h3>{selectedSymbol} Chart Preview</h3>
            </div>
            <span className="panel-tag">CHART PLACEHOLDER</span>
          </div>

          <div className="chart-placeholder">
            <div className="chart-center">
              <span className="chart-symbol">◇</span>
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

          {[
            "H4 Direction",
            "H1 Context",
            "M15 Setup",
            "M5 Entry",
            "News Risk",
          ].map((item) => (
            <div className="snapshot-row" key={item}>
              <span>{item}</span>
              <strong>
                {item === "News Risk" ? "Unavailable" : "Waiting"}
              </strong>
            </div>
          ))}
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
            <small>
              Setups will appear after the Analysis Engine is connected.
            </small>
          </div>
        </article>

        <article className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">MARKET INTELLIGENCE</span>
              <h3>News &amp; Insight</h3>
            </div>
            <span className="panel-tag">PENDING</span>
          </div>

          <div className="empty-state">
            News data is not connected.
            <small>
              Economic events and fundamental analysis will appear here.
            </small>
          </div>
        </article>
      </section>
    </>
  );
}

function SupportPage({ page }: { page: string }) {
  if (page === "Account & Settings") {
    return (
      <section className="panel page-placeholder">
        <span className="eyebrow">PERSONAL WORKSPACE</span>
        <h2>Account &amp; Settings</h2>
        <p>Pengaturan akun dan preferensi pengguna.</p>

        <div className="snapshot-row">
          <span>Profile</span>
          <strong>User Account</strong>
        </div>
        <div className="snapshot-row">
          <span>Account Security</span>
          <strong>Not configured</strong>
        </div>
        <div className="snapshot-row">
          <span>Subscription &amp; Plan</span>
          <strong>Free Trial</strong>
        </div>
        <div className="snapshot-row">
          <span>Notification Settings</span>
          <strong>Not configured</strong>
        </div>
        <div className="snapshot-row">
          <span>Display Preferences</span>
          <strong>WIB</strong>
        </div>
      </section>
    );
  }

  return (
    <section className="panel page-placeholder">
      <span className="eyebrow">SUPPORT CENTER</span>
      <h2>Contact Admin</h2>
      <p>
        Pusat bantuan untuk menyampaikan kendala dan permintaan bantuan.
      </p>

      <div className="snapshot-row">
        <span>Technical Bug</span>
        <strong>Support category</strong>
      </div>
      <div className="snapshot-row">
        <span>Website Error</span>
        <strong>Support category</strong>
      </div>
      <div className="snapshot-row">
        <span>Login &amp; Account</span>
        <strong>Support category</strong>
      </div>
      <div className="snapshot-row">
        <span>Subscription &amp; Payment</span>
        <strong>Support category</strong>
      </div>
      <div className="snapshot-row">
        <span>Feature Request</span>
        <strong>Support category</strong>
      </div>

      <div className="empty-state">
        Ticket submission is not connected yet.
        <small>
          Form tiket dan percakapan dengan administrator akan dibuat pada
          tahap pengembangan Support.
        </small>
      </div>
    </section>
  );
}

function App() {
  const [activePage, setActivePage] = useState("Dashboard");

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
          {navigation.map((item) => (
            <button
              type="button"
              key={item.name}
              className={`nav-item ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => setActivePage(item.name)}
              aria-current={activePage === item.name ? "page" : undefined}
            >
              <span>{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="nav-label">SUPPORT</div>

          {supportNavigation.map((item) => (
            <button
              type="button"
              key={item.name}
              className={`nav-item ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => setActivePage(item.name)}
              aria-current={activePage === item.name ? "page" : undefined}
            >
              <span>{item.icon}</span>
              {item.name}
            </button>
          ))}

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
            <h1>{activePage}</h1>
          </div>

          <div className="topbar-right">
            <span className="market-clock">WIB</span>
            <span className="demo-label">SIMULATION DATA</span>
          </div>
        </header>

        {activePage === "Dashboard" ? (
          <DashboardHome />
        ) : supportNavigation.some((item) => item.name === activePage) ? (
          <SupportPage page={activePage} />
        ) : (
          <section className="panel page-placeholder">
            <span className="eyebrow">TRADING ASSISTANT WORKSPACE</span>
            <h2>{activePage}</h2>
            <p>{pageDescriptions[activePage]}</p>
            <div className="empty-state">
              <strong>PAGE INITIALIZATION</strong>
              <small>
                Kerangka halaman sudah aktif. Modul dan data akan dibangun
                pada tahap berikutnya.
              </small>
            </div>
          </section>
        )}

        <footer className="dashboard-footer">
          Trading Assistant · Central Analysis Engine · WIB
          <span>Development Environment</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
