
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
