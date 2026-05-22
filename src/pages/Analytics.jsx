import { useState, useEffect, useMemo, useCallback } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid,
  AreaChart, Area, Legend, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, ComposedChart,
} from "recharts";
import { obtenerDashboard } from "../services/analyticsApi";

const C = {
  bg:       "#080c14",
  panel:    "#0d1220",
  card:     "#111827",
  cardB:    "#0f1623",
  border:   "#1a2338",
  borderB:  "#243050",
  accent:   "#2563eb",
  accentB:  "#3b82f6",
  accentC:  "#60a5fa",
  accentD:  "#93c5fd",
  cyan:     "#0891b2",
  cyanB:    "#06b6d4",
  emerald:  "#059669",
  emeraldB: "#10b981",
  amber:    "#d97706",
  amberB:   "#f59e0b",
  red:      "#dc2626",
  redB:     "#ef4444",
  violet:   "#7c3aed",
  violetB:  "#8b5cf6",
  rose:     "#e11d48",
  roseB:    "#f43f5e",
  text:     "#f8fafc",
  textB:    "#e2e8f0",
  muted:    "#64748b",
  mutedB:   "#94a3b8",
  mutedC:   "#cbd5e1",
};

const PIE_COLORS = [C.accentB, C.cyanB, C.emeraldB, C.amberB, C.violetB, C.roseB];
const BAR_COLORS = [C.accentB, C.cyanB, C.emeraldB, C.amberB, C.violetB, C.redB, C.accentC];

const RISK_META = {
  CRITICO: { color: C.redB,     bg: "rgba(220,38,38,.12)",  border: "rgba(220,38,38,.25)" },
  ALTO:    { color: C.amberB,   bg: "rgba(217,119,6,.12)",  border: "rgba(217,119,6,.25)" },
  MEDIO:   { color: C.accentB,  bg: "rgba(37,99,235,.12)",  border: "rgba(37,99,235,.25)" },
  BAJO:    { color: C.emeraldB, bg: "rgba(5,150,105,.12)",  border: "rgba(5,150,105,.25)" },
};

const PRIORITY_META = {
  URGENTE: { bg: "rgba(220,38,38,.08)",   border: "rgba(220,38,38,.2)",  text: C.redB,     accent: C.red },
  ALTA:    { bg: "rgba(217,119,6,.08)",   border: "rgba(217,119,6,.2)",  text: C.amberB,   accent: C.amber },
  MEDIA:   { bg: "rgba(37,99,235,.08)",   border: "rgba(37,99,235,.2)",  text: C.accentC,  accent: C.accent },
  BAJA:    { bg: "rgba(5,150,105,.08)",   border: "rgba(5,150,105,.2)",  text: C.emeraldB, accent: C.emerald },
};

const EFF_META = {
  "ÓPTIMO": { color: C.emeraldB, bg: "rgba(5,150,105,.1)"  },
  NORMAL:   { color: C.accentB,  bg: "rgba(37,99,235,.1)"  },
  LENTO:    { color: C.amberB,   bg: "rgba(217,119,6,.1)"  },
};

const SEV_META = {
  EXTREMA:  { color: C.redB,    bg: "rgba(220,38,38,.08)"  },
  ALTA:     { color: C.amberB,  bg: "rgba(217,119,6,.08)"  },
  MODERADA: { color: C.violetB, bg: "rgba(124,58,237,.08)" },
};

const GS = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,300&family=DM+Mono:wght@300;400;500&display=swap');
  *{box-sizing:border-box;margin:0;padding:0}
  ::-webkit-scrollbar{width:4px;background:transparent}
  ::-webkit-scrollbar-thumb{background:#1e293b;border-radius:2px}
  input::placeholder{color:${C.muted}}
  @keyframes spin{to{transform:rotate(360deg)}}
  @keyframes pulse{0%,100%{opacity:.3}50%{opacity:1}}
  @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  @keyframes ping{0%,100%{box-shadow:0 0 0 2px rgba(16,185,129,.15)}50%{box-shadow:0 0 0 5px rgba(16,185,129,.03)}}
  @keyframes blink{0%,100%{opacity:1}50%{opacity:.25}}
  .fade-up{animation:fadeUp .35s ease forwards}
  .blink{animation:blink 2.5s ease-in-out infinite}
`;

const Tip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "#0d1829", border: `1px solid ${C.borderB}`, borderRadius: 8, padding: "10px 14px", fontSize: 12, fontFamily: "'DM Mono', monospace" }}>
      {label && <div style={{ color: C.muted, marginBottom: 8, fontSize: 10, letterSpacing: ".1em", textTransform: "uppercase" }}>{label}</div>}
      {payload.map((p, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, color: C.textB, marginBottom: i < payload.length - 1 ? 4 : 0 }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: p.color, flexShrink: 0 }} />
          <span style={{ color: C.muted, fontSize: 10 }}>{p.name}</span>
          <span style={{ marginLeft: "auto", fontWeight: 500 }}>{typeof p.value === "number" ? p.value.toLocaleString() : p.value}</span>
        </div>
      ))}
    </div>
  );
};

function Spark({ data, color, width = 80, height = 28 }) {
  if (!data?.length || data.length < 2) return null;
  const max = Math.max(...data), min = Math.min(...data), pad = 2;
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = pad + (i / (data.length - 1)) * (width - pad * 2);
    const y = height - pad - ((v - min) / range) * (height - pad * 2);
    return `${x},${y}`;
  }).join(" ");
  const last = pts.split(" ").at(-1).split(",");
  return (
    <svg width={width} height={height} style={{ overflow: "visible" }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={2.5} fill={color} />
    </svg>
  );
}

function Counter({ to, duration = 900 }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (typeof to !== "number" || !to) return;
    let s = null;
    const step = ts => {
      if (!s) s = ts;
      const p = Math.min((ts - s) / duration, 1);
      setVal(Math.floor((1 - Math.pow(1 - p, 3)) * to));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [to, duration]);
  return <>{typeof to === "number" ? val.toLocaleString() : to}</>;
}

function Badge({ label, color, bg }) {
  return (
    <span style={{
      fontSize: 9, fontWeight: 600, letterSpacing: ".12em", textTransform: "uppercase",
      color, background: bg || `${color}18`, border: `1px solid ${color}30`,
      padding: "2px 7px", borderRadius: 3, fontFamily: "'DM Mono', monospace", whiteSpace: "nowrap",
    }}>{label}</span>
  );
}

function EmptyState({ message = "Sin datos disponibles" }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 10, opacity: .4 }}>
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3l18 18M9 9H5a2 2 0 00-2 2v3a2 2 0 002 2h4m6-6h4a2 2 0 012 2v3a2 2 0 01-2 2h-4M9 15V9m6 6V9" />
      </svg>
      <span style={{ fontSize: 11, color: C.muted, fontFamily: "'DM Mono', monospace", letterSpacing: ".05em" }}>{message}</span>
    </div>
  );
}

function SideNav({ tab, setTab, alertCount }) {
  const items = [
    { id: "overview",   icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6", label: "General" },
    { id: "forecast",   icon: "M13 7h8m0 0v8m0-8l-8 8-4-4-6 6", label: "Forecast" },
    { id: "products",   icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4", label: "Productos" },
    { id: "efficiency", icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z", label: "Eficiencia" },
    { id: "alerts",     icon: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z", label: "Alertas", badge: alertCount },
  ];
  return (
    <nav style={{ width: 200, flexShrink: 0, background: C.panel, borderRight: `1px solid ${C.border}`, display: "flex", flexDirection: "column", padding: "24px 0" }}>
      <div style={{ padding: "0 20px 24px", borderBottom: `1px solid ${C.border}`, marginBottom: 16 }}>
        <div style={{ fontFamily: "'DM Sans', sans-serif", fontWeight: 600, fontSize: 15, color: C.text, letterSpacing: "-.02em" }}>
          SGICE
        </div>
        <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: C.muted, marginTop: 2, letterSpacing: ".1em" }}>
          ANALYTICS v3
        </div>
      </div>
      {items.map(item => (
        <button key={item.id} onClick={() => setTab(item.id)} style={{
          display: "flex", alignItems: "center", gap: 10, padding: "9px 20px",
          background: tab === item.id ? `${C.accentB}12` : "transparent",
          borderLeft: tab === item.id ? `2px solid ${C.accentB}` : "2px solid transparent",
          border: "none", borderRight: "none", cursor: "pointer", width: "100%", textAlign: "left",
          transition: "all .15s",
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={tab === item.id ? C.accentB : C.muted} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d={item.icon} />
          </svg>
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 13, color: tab === item.id ? C.textB : C.muted, fontWeight: tab === item.id ? 500 : 400 }}>{item.label}</span>
          {item.badge > 0 && (
            <span style={{ marginLeft: "auto", background: C.red, color: "#fff", fontSize: 9, fontWeight: 700, padding: "1px 5px", borderRadius: 10, fontFamily: "'DM Mono'" }}>
              {item.badge}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}

export default function Analytics() {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [tab, setTab]         = useState("overview");
  const [fadeIn, setFadeIn]   = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch]   = useState("");
  const [sortBy, setSortBy]   = useState("consumo_total");
  const [filterRisk, setFilterRisk] = useState("todos");
  const [lastUpdate, setLastUpdate] = useState(null);

  const reload = useCallback(() => {
    setLoading(true); setFadeIn(false); setRefresh(r => r + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function cargar() {
      try {
        const res = await obtenerDashboard();
        if (!cancelled) { setData(res); setLastUpdate(new Date()); setError(null); }
      } catch (e) {
        if (!cancelled) setError(e.message || "Error cargando datos");
      } finally {
        if (!cancelled) { setLoading(false); setTimeout(() => setFadeIn(true), 50); }
      }
    }
    cargar();
    return () => { cancelled = true; };
  }, [refresh]);

  const pieData = useMemo(() => {
    if (!data?.top_consumidos?.length) return [];
    return data.top_consumidos.slice(0, 6).map(p => ({ name: p.producto, value: p.consumo }));
  }, [data]);

  const radarData = useMemo(() => {
    if (!data?.comparativa?.length) return [];
    return data.comparativa.map(m => ({
      modulo: m.modulo, Consumo: m.consumo, Entradas: m.entradas,
      Productos: m.productos_activos, Rotación: m.rotacion * 100,
    }));
  }, [data]);

  const filteredProducts = useMemo(() => {
    if (!data?.recomendaciones) return [];
    return data.recomendaciones.filter(r => {
      const matchSearch = (r.producto ?? "").toLowerCase().includes(search.toLowerCase());
      const matchRisk   = filterRisk === "todos" || r.riesgo === filterRisk;
      return matchSearch && matchRisk;
    }).sort((a, b) => {
      if (sortBy === "consumo_total") return b.consumo_promedio_diario - a.consumo_promedio_diario;
      if (sortBy === "stock")         return a.stock_actual - b.stock_actual;
      if (sortBy === "dias")          return a.dias_restantes - b.dias_restantes;
      return 0;
    });
  }, [data, search, filterRisk, sortBy]);

  const tendenciaData = useMemo(() => (!data?.tendencia ? [] : data.tendencia.slice(-60)), [data]);
  const alertasCriticas = useMemo(() => {
    if (!data?.alertas) return [];
    return [...(data.alertas.criticos || []), ...(data.alertas.agotados || [])].slice(0, 5);
  }, [data]);

  if (loading) return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", gap: 20, flexDirection: "column" }}>
      <style>{GS}</style>
      <div style={{ width: 36, height: 36, border: `1.5px solid ${C.border}`, borderTop: `1.5px solid ${C.accentB}`, borderRadius: "50%", animation: "spin .8s linear infinite" }} />
      <div style={{ fontFamily: "'DM Mono', monospace", color: C.muted, fontSize: 11, letterSpacing: ".2em", animation: "pulse 2s ease-in-out infinite" }}>
        CARGANDO SGICE
      </div>
    </div>
  );

  if (error || !data) return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16 }}>
      <style>{GS}</style>
      <div style={{ width: 48, height: 48, borderRadius: 12, background: "rgba(220,38,38,.1)", border: "1px solid rgba(220,38,38,.2)", display: "grid", placeItems: "center" }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={C.redB} strokeWidth="1.75" strokeLinecap="round"><path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
      </div>
      <div style={{ fontFamily: "'DM Sans', sans-serif", fontWeight: 500, fontSize: 16, color: C.text }}>Error al cargar datos</div>
      <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: C.muted, maxWidth: 340, textAlign: "center", lineHeight: 1.6 }}>{error}</div>
      <button onClick={reload} style={{ marginTop: 8, background: C.accent, color: "#fff", border: "none", borderRadius: 8, padding: "9px 22px", fontSize: 13, cursor: "pointer", fontFamily: "'DM Sans'", fontWeight: 500 }}>
        Reintentar
      </button>
    </div>
  );

  const { kpis, anomalias, recomendaciones, top_consumidos, forecast, eficiencia, alertas, consumo_semanal, comparativa } = data;
  const risk = RISK_META[kpis?.riesgo_operacional] || RISK_META.MEDIO;

  const kpiCards = [
    { label: "Productos",     value: kpis.total_productos,    icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4", color: C.accentB,  spark: [70,75,78,80,79,kpis.total_productos],  sub: "En inventario" },
    { label: "Movimientos",   value: kpis.total_movimientos,  icon: "M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15", color: C.cyanB, spark: null, sub: `Últ. 7d: ${(kpis.consumo_ult_7d||0).toLocaleString()}` },
    { label: "Críticos",      value: kpis.productos_criticos, icon: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z", color: C.redB, spark: null, sub: "Stock ≤ 5 uds", alert: true },
    { label: "Agotados",      value: kpis.productos_agotados || 0, icon: "M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636", color: C.roseB, spark: null, sub: "Sin existencias" },
    { label: "Consumo total", value: kpis.consumo_total,      icon: "M13 7h8m0 0v8m0-8l-8 8-4-4-6 6", color: C.emeraldB, spark: null, sub: `Tendencia: ${kpis.tendencia_7d_pct > 0 ? "+" : ""}${kpis.tendencia_7d_pct || 0}%` },
    { label: "Riesgo op.",    value: kpis.riesgo_operacional, icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z", color: risk.color, spark: null, sub: "Estado sistema", bg: risk.bg, border: risk.border },
  ];

  return (
     <div style={{ minHeight: "100vh", width: "100%", background: C.bg, color: C.text, fontFamily: "'DM Sans', sans-serif", display: "flex", opacity: fadeIn ? 1 : 0, transition: "opacity .4s ease" }}>
      <SideNav tab={tab} setTab={setTab} alertCount={alertasCriticas.length} />

      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, overflow: "hidden" }}>

        {/* Topbar */}
        <header style={{ height: 52, borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 24px", flexShrink: 0, background: C.panel }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: C.muted, letterSpacing: ".08em" }}>
              {tab === "overview" && "GENERAL"}
              {tab === "forecast" && "FORECAST"}
              {tab === "products" && "PRODUCTOS"}
              {tab === "efficiency" && "EFICIENCIA"}
              {tab === "alerts" && "ALERTAS"}
            </span>
            {alertasCriticas.length > 0 && (
              <div className="blink" style={{ background: "rgba(220,38,38,.1)", border: "1px solid rgba(220,38,38,.2)", borderRadius: 4, padding: "2px 8px", fontSize: 10, color: C.redB, fontFamily: "'DM Mono'", fontWeight: 500, letterSpacing: ".08em" }}>
                ⚠ {alertasCriticas.length} ALERTAS
              </div>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {lastUpdate && (
              <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: C.muted }}>
                {lastUpdate.toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </span>
            )}
            <button onClick={reload} style={{ background: "transparent", border: `1px solid ${C.border}`, borderRadius: 6, padding: "5px 12px", fontSize: 11, cursor: "pointer", color: C.muted, fontFamily: "'DM Mono'", transition: "border-color .15s", letterSpacing: ".05em" }}
              onMouseEnter={e => e.target.style.borderColor = C.borderB}
              onMouseLeave={e => e.target.style.borderColor = C.border}>
              ↻ SYNC
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 6, background: "rgba(5,150,105,.06)", border: "1px solid rgba(5,150,105,.2)", borderRadius: 6, padding: "4px 10px" }}>
              <span style={{ width: 5, height: 5, borderRadius: "50%", background: C.emeraldB, animation: "ping 2.5s ease-in-out infinite" }} />
              <span style={{ fontFamily: "'DM Mono'", fontSize: 9, color: C.emeraldB, letterSpacing: ".15em", fontWeight: 500 }}>LIVE</span>
            </div>
          </div>
        </header>

        <main style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: 24 }}>

          {/* KPI strip */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 12, marginBottom: 20 }}>
            {kpiCards.map((k, i) => (
              <div key={i} style={{ background: k.bg || C.card, border: `1px solid ${k.border || C.border}`, borderRadius: 10, padding: "16px 16px 14px", transition: "border-color .2s" }}
                onMouseEnter={e => e.currentTarget.style.borderColor = k.border || C.borderB}
                onMouseLeave={e => e.currentTarget.style.borderColor = k.border || C.border}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: C.muted, letterSpacing: ".12em", textTransform: "uppercase" }}>{k.label}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={k.color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: .7 }}>
                    <path d={k.icon} />
                  </svg>
                </div>
                <div style={{ fontFamily: "'DM Sans', sans-serif", fontWeight: 600, fontSize: typeof k.value === "number" ? 26 : 16, color: k.color, lineHeight: 1, marginBottom: 10 }}>
                  {typeof k.value === "number" ? <Counter to={k.value} /> : k.value}
                </div>
                <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 4 }}>
                  <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: C.muted, lineHeight: 1.4 }}>{k.sub}</span>
                  {k.spark && <Spark data={k.spark} color={k.color} />}
                </div>
              </div>
            ))}
          </div>

          {/* OVERVIEW */}
          {tab === "overview" && (
            <div className="fade-up" style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "3fr 2fr", gap: 16 }}>
                <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                  <div style={{ marginBottom: 18 }}>
                    <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.textB }}>Top Consumidos</div>
                    <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>Productos con mayor salida del período</div>
                  </div>
                  <div style={{ height: 240 }}>
                    {top_consumidos?.length ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={top_consumidos} barSize={22} margin={{ left: -15, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="2 4" stroke={C.border} vertical={false} />
                          <XAxis dataKey="producto" stroke="transparent" tick={{ fontSize: 9, fill: C.muted, fontFamily: "'DM Mono'" }} tickFormatter={v => v.length > 8 ? v.slice(0,8)+"…" : v} />
                          <YAxis stroke="transparent" tick={{ fontSize: 9, fill: C.muted, fontFamily: "'DM Mono'" }} />
                          <Tooltip content={<Tip />} cursor={{ fill: `${C.accentB}06` }} />
                          <Bar dataKey="consumo" radius={[4,4,0,0]} name="Consumo">
                            {top_consumidos.map((_, i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    ) : <EmptyState message="Sin movimientos registrados" />}
                  </div>
                </div>
                <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                  <div style={{ marginBottom: 18 }}>
                    <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.textB }}>Distribución</div>
                    <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>% participación por producto</div>
                  </div>
                  <div style={{ height: 240 }}>
                    {pieData.length ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={pieData} dataKey="value" nameKey="name" outerRadius={90} innerRadius={46} paddingAngle={2}>
                            {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} stroke="transparent" />)}
                          </Pie>
                          <Tooltip content={<Tip />} />
                          <Legend iconType="circle" iconSize={6} formatter={v => <span style={{ fontSize: 10, color: C.muted, fontFamily: "'DM Mono'" }}>{v.length > 12 ? v.slice(0,12)+"…" : v}</span>} />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : <EmptyState message="Sin datos de distribución" />}
                  </div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                  <div style={{ marginBottom: 18 }}>
                    <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.textB }}>Consumo Semanal</div>
                    <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>Volumen de salidas por semana</div>
                  </div>
                  <div style={{ height: 200 }}>
                    {consumo_semanal?.length ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={consumo_semanal.slice(-12)} barSize={16} margin={{ left: -15 }}>
                          <CartesianGrid strokeDasharray="2 4" stroke={C.border} vertical={false} />
                          <XAxis dataKey="label" stroke="transparent" tick={{ fontSize: 8, fill: C.muted, fontFamily: "'DM Mono'" }} />
                          <YAxis stroke="transparent" tick={{ fontSize: 9, fill: C.muted, fontFamily: "'DM Mono'" }} />
                          <Tooltip content={<Tip />} cursor={{ fill: `${C.violetB}06` }} />
                          <Bar dataKey="consumo" fill={C.violetB} radius={[3,3,0,0]} name="Consumo" />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : <EmptyState message="Sin movimientos semanales" />}
                  </div>
                </div>
                <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                  <div style={{ marginBottom: 18 }}>
                    <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.textB }}>Comparativa Módulos</div>
                    <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>Consumo vs entradas por categoría</div>
                  </div>
                  <div style={{ height: 200 }}>
                    {comparativa?.length ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={comparativa} barSize={24} margin={{ left: -15 }}>
                          <CartesianGrid strokeDasharray="2 4" stroke={C.border} vertical={false} />
                          <XAxis dataKey="modulo" stroke="transparent" tick={{ fontSize: 9, fill: C.muted, fontFamily: "'DM Mono'" }} />
                          <YAxis stroke="transparent" tick={{ fontSize: 9, fill: C.muted, fontFamily: "'DM Mono'" }} />
                          <Tooltip content={<Tip />} />
                          <Legend iconType="circle" iconSize={6} formatter={v => <span style={{ fontSize: 10, color: C.muted, fontFamily: "'DM Mono'" }}>{v}</span>} />
                          <Bar dataKey="consumo"  name="Consumo"  fill={C.accentB}  radius={[3,3,0,0]} />
                          <Bar dataKey="entradas" name="Entradas" fill={C.emeraldB} radius={[3,3,0,0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : <EmptyState message="Sin comparativa disponible" />}
                  </div>
                </div>
              </div>

              {anomalias?.length > 0 && (
                <div style={{ background: C.card, border: "1px solid rgba(220,38,38,.2)", borderRadius: 12, padding: 20 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                    <div>
                      <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.textB }}>Anomalías Recientes</div>
                      <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>{anomalias.length} desviaciones detectadas</div>
                    </div>
                    <Badge label={`${anomalias.length} total`} color={C.redB} />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10 }}>
                    {anomalias.slice(0,8).map((a, i) => {
                      const sev = SEV_META[a.severidad] || SEV_META.MODERADA;
                      return (
                        <div key={i} style={{ background: sev.bg, border: `1px solid ${sev.color}20`, borderRadius: 8, padding: 14 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                            <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 12, color: sev.color, lineHeight: 1.3 }}>{a.producto}</div>
                            <Badge label={a.severidad} color={sev.color} />
                          </div>
                          <div style={{ fontFamily: "'DM Mono'", fontSize: 9, color: C.muted, marginBottom: 8 }}>{a.dia} · {a.modulo}</div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                            <span style={{ color: C.muted, fontFamily: "'DM Mono'", fontSize: 9 }}>Q: <span style={{ color: C.textB, fontWeight: 500 }}>{a.cantidad}</span></span>
                            <span style={{ color: sev.color, fontFamily: "'DM Mono'", fontSize: 9, fontWeight: 500 }}>+{((a.porcentaje_exceso||0)-100).toFixed(0)}%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* FORECAST */}
          {tab === "forecast" && (
            <div className="fade-up" style={{ display: "grid", gap: 16 }}>
              <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                <div style={{ marginBottom: 18 }}>
                  <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.textB }}>Tendencia Histórica de Consumo</div>
                  <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>Consumo diario con medias móviles MA7 y MA30</div>
                </div>
                <div style={{ height: 280 }}>
                  {tendenciaData.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={tendenciaData} margin={{ left: -15 }}>
                        <CartesianGrid strokeDasharray="2 4" stroke={C.border} vertical={false} />
                        <XAxis dataKey="dia" stroke="transparent" tick={{ fontSize: 8, fill: C.muted, fontFamily: "'DM Mono'" }} tickFormatter={v => v.slice(5)} interval={6} />
                        <YAxis stroke="transparent" tick={{ fontSize: 9, fill: C.muted, fontFamily: "'DM Mono'" }} />
                        <Tooltip content={<Tip />} />
                        <Legend iconType="circle" iconSize={6} formatter={v => <span style={{ fontSize: 10, color: C.muted, fontFamily: "'DM Mono'" }}>{v}</span>} />
                        <Area type="monotone" dataKey="consumo" fill={`${C.accentB}10`} stroke={C.accentB} strokeWidth={1.5} name="Consumo diario" dot={false} />
                        <Line type="monotone" dataKey="ma7"  stroke={C.cyanB}   strokeWidth={2} dot={false} name="MA 7d" />
                        <Line type="monotone" dataKey="ma30" stroke={C.emeraldB} strokeWidth={2} dot={false} name="MA 30d" strokeDasharray="4 2" />
                      </ComposedChart>
                    </ResponsiveContainer>
                  ) : <EmptyState message="Sin historial de consumo" />}
                </div>
              </div>
              <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.textB }}>Forecast de Consumo</div>
                  <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>Predicciones 7 / 30 / 90 días por producto</div>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                        {["Módulo","Producto","Prom/día","7 días","30 días","90 días","Var."].map(h => (
                          <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontFamily: "'DM Mono'", fontSize: 9, color: C.muted, letterSpacing: ".1em", textTransform: "uppercase", fontWeight: 400 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {forecast?.slice(0,20).map((f, i) => (
                        <tr key={i} style={{ borderBottom: `1px solid ${C.border}`, transition: "background .1s" }}
                          onMouseEnter={e => e.currentTarget.style.background = C.cardB}
                          onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                          <td style={{ padding: "10px 12px", fontFamily: "'DM Mono'", fontSize: 10, color: C.muted }}>{f.modulo}</td>
                          <td style={{ padding: "10px 12px", fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 13 }}>{f.producto}</td>
                          <td style={{ padding: "10px 12px", fontFamily: "'DM Mono'", fontSize: 11, color: C.accentC }}>{f.consumo_promedio_diario}</td>
                          <td style={{ padding: "10px 12px", fontFamily: "'DM Mono'", fontSize: 11, color: C.cyanB }}>{f.prediccion_7_dias?.toLocaleString()}</td>
                          <td style={{ padding: "10px 12px", fontFamily: "'DM Mono'", fontSize: 11, color: C.emeraldB, fontWeight: 500 }}>{f.prediccion_30_dias?.toLocaleString()}</td>
                          <td style={{ padding: "10px 12px", fontFamily: "'DM Mono'", fontSize: 11, color: C.amberB }}>{f.prediccion_90_dias?.toLocaleString()}</td>
                          <td style={{ padding: "10px 12px", fontFamily: "'DM Mono'", fontSize: 10, color: C.muted }}>{f.varianza?.toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS */}
          {tab === "products" && (
            <div className="fade-up" style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar producto…"
                  style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 7, padding: "7px 12px", fontSize: 12, color: C.text, outline: "none", width: 200, fontFamily: "'DM Sans'" }} />
                <select value={filterRisk} onChange={e => setFilterRisk(e.target.value)}
                  style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 7, padding: "7px 10px", fontSize: 11, color: C.muted, outline: "none", cursor: "pointer", fontFamily: "'DM Mono'" }}>
                  <option value="todos">Todos los riesgos</option>
                  {["CRITICO","ALTO","MEDIO","BAJO"].map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                <select value={sortBy} onChange={e => setSortBy(e.target.value)}
                  style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 7, padding: "7px 10px", fontSize: 11, color: C.muted, outline: "none", cursor: "pointer", fontFamily: "'DM Mono'" }}>
                  <option value="consumo_total">Ordenar: consumo</option>
                  <option value="stock">Ordenar: stock</option>
                  <option value="dias">Ordenar: días rest.</option>
                </select>
                <span style={{ marginLeft: "auto", fontFamily: "'DM Mono'", fontSize: 10, color: C.muted }}>{filteredProducts.length} productos</span>
              </div>
              <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.textB }}>Recomendaciones de Compra</div>
                  <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>Basado en consumo promedio y stock actual</div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
                  {filteredProducts.slice(0,12).map((r, i) => {
                    const pm = PRIORITY_META[r.prioridad_compra] || PRIORITY_META.BAJA;
                    const rm = RISK_META[r.riesgo] || RISK_META.BAJO;
                    return (
                      <div key={i} style={{ background: pm.bg, border: `1px solid ${pm.border}`, borderRadius: 10, padding: 16, transition: "transform .2s" }}
                        onMouseEnter={e => e.currentTarget.style.transform = "translateY(-2px)"}
                        onMouseLeave={e => e.currentTarget.style.transform = "none"}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                          <div>
                            <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 13, marginBottom: 2 }}>{r.producto}</div>
                            <div style={{ fontFamily: "'DM Mono'", fontSize: 9, color: C.muted }}>{r.modulo}</div>
                          </div>
                          <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end" }}>
                            <Badge label={r.prioridad_compra} color={pm.text} bg={pm.bg} />
                            <Badge label={r.riesgo} color={rm.color} />
                          </div>
                        </div>
                        <div style={{ fontFamily: "'DM Sans'", fontWeight: 600, fontSize: 28, color: pm.text, lineHeight: 1, marginBottom: 10 }}>
                          {r.recomendacion_compra?.toLocaleString()}
                          <span style={{ fontFamily: "'DM Mono'", fontSize: 10, fontWeight: 400, color: C.muted, marginLeft: 4 }}>uds</span>
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontFamily: "'DM Mono'", fontSize: 9 }}>
                          <div><div style={{ color: C.muted, marginBottom: 2 }}>Stock</div><div style={{ color: C.textB, fontWeight: 500 }}>{r.stock_actual}</div></div>
                          <div><div style={{ color: C.muted, marginBottom: 2 }}>Días rest.</div><div style={{ color: rm.color, fontWeight: 500 }}>{r.dias_restantes === 999 ? "∞" : r.dias_restantes}</div></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* EFFICIENCY */}
          {tab === "efficiency" && (
            <div className="fade-up" style={{ display: "grid", gap: 16 }}>
              {radarData.length > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                    <div style={{ marginBottom: 16 }}>
                      <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.textB }}>Radar de Módulos</div>
                      <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>Métricas comparativas por categoría</div>
                    </div>
                    <div style={{ height: 260 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart data={radarData} cx="50%" cy="50%" outerRadius={100}>
                          <PolarGrid stroke={C.border} />
                          <PolarAngleAxis dataKey="modulo" tick={{ fontSize: 10, fill: C.muted, fontFamily: "'DM Mono'" }} />
                          <Radar name="Rotación" dataKey="Rotación" stroke={C.violetB} fill={C.violetB} fillOpacity={.15} />
                          <Radar name="Productos" dataKey="Productos" stroke={C.cyanB} fill={C.cyanB} fillOpacity={.1} />
                          <Legend iconType="circle" iconSize={6} formatter={v => <span style={{ fontSize: 10, color: C.muted, fontFamily: "'DM Mono'" }}>{v}</span>} />
                          <Tooltip content={<Tip />} />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                    <div style={{ marginBottom: 16 }}>
                      <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.textB }}>Resumen de Eficiencia</div>
                      <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>Tasa de rotación por estado</div>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 16 }}>
                      {["ÓPTIMO","NORMAL","LENTO"].map(estado => {
                        const count = eficiencia?.filter(e => e.estado === estado).length || 0;
                        const meta = EFF_META[estado];
                        return (
                          <div key={estado} style={{ background: meta.bg, border: `1px solid ${meta.color}20`, borderRadius: 8, padding: "12px 14px", textAlign: "center" }}>
                            <div style={{ fontFamily: "'DM Sans'", fontWeight: 600, fontSize: 22, color: meta.color }}>{count}</div>
                            <div style={{ fontFamily: "'DM Mono'", fontSize: 9, color: C.muted, marginTop: 4, letterSpacing: ".08em" }}>{estado}</div>
                          </div>
                        );
                      })}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {eficiencia?.slice(0,7).map((e, i) => {
                        const meta = EFF_META[e.estado] || EFF_META.NORMAL;
                        return (
                          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ width: 5, height: 5, borderRadius: "50%", background: meta.color, flexShrink: 0 }} />
                            <span style={{ fontFamily: "'DM Sans'", fontSize: 12, flex: 1 }}>{e.producto}</span>
                            <div style={{ width: 80, height: 3, background: C.border, borderRadius: 2 }}>
                              <div style={{ height: "100%", width: `${Math.min(e.tasa_rotacion * 100, 100)}%`, background: meta.color, borderRadius: 2, transition: "width 1s" }} />
                            </div>
                            <Badge label={e.estado} color={meta.color} />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
              <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.textB }}>Tabla de Eficiencia</div>
                  <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>Tasa de rotación y estado por producto</div>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                      {["#","Módulo","Producto","Stock","Consumo","Rotación","Estado"].map(h => (
                        <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontFamily: "'DM Mono'", fontSize: 9, color: C.muted, letterSpacing: ".1em", textTransform: "uppercase", fontWeight: 400 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {eficiencia?.slice(0,25).map((e, i) => {
                      const meta = EFF_META[e.estado] || EFF_META.NORMAL;
                      return (
                        <tr key={i} style={{ borderBottom: `1px solid ${C.border}`, transition: "background .1s" }}
                          onMouseEnter={ev => ev.currentTarget.style.background = C.cardB}
                          onMouseLeave={ev => ev.currentTarget.style.background = "transparent"}>
                          <td style={{ padding: "9px 12px", fontFamily: "'DM Mono'", fontSize: 10, color: C.muted }}>{String(i+1).padStart(2,"0")}</td>
                          <td style={{ padding: "9px 12px", fontFamily: "'DM Mono'", fontSize: 10, color: C.muted }}>{e.modulo}</td>
                          <td style={{ padding: "9px 12px", fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 13 }}>{e.producto}</td>
                          <td style={{ padding: "9px 12px", fontFamily: "'DM Mono'", fontSize: 11, color: C.textB }}>{e.stock_actual?.toLocaleString()}</td>
                          <td style={{ padding: "9px 12px", fontFamily: "'DM Mono'", fontSize: 11, color: C.accentC }}>{e.consumo_total?.toLocaleString()}</td>
                          <td style={{ padding: "9px 12px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <div style={{ height: 3, width: 60, background: C.border, borderRadius: 2 }}>
                                <div style={{ height: "100%", width: `${Math.min(e.tasa_rotacion*100,100)}%`, background: meta.color, borderRadius: 2 }} />
                              </div>
                              <span style={{ fontFamily: "'DM Mono'", fontSize: 9, color: meta.color }}>{(e.tasa_rotacion*100).toFixed(0)}%</span>
                            </div>
                          </td>
                          <td style={{ padding: "9px 12px" }}><Badge label={e.estado} color={meta.color} bg={meta.bg} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ALERTS */}
          {tab === "alerts" && (
            <div className="fade-up" style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
                {[
                  { label: "Críticos",    value: alertas?.total_criticos || 0,  color: C.redB,    bg: "rgba(220,38,38,.07)",  border: "rgba(220,38,38,.2)",  desc: "≤ 3 días de stock" },
                  { label: "Alto riesgo", value: alertas?.total_altos || 0,     color: C.amberB,  bg: "rgba(217,119,6,.07)",  border: "rgba(217,119,6,.2)",  desc: "≤ 7 días de stock" },
                  { label: "Agotados",    value: alertas?.total_agotados || 0,  color: C.roseB,   bg: "rgba(225,29,72,.07)",  border: "rgba(225,29,72,.2)",  desc: "Sin existencias" },
                ].map((s, i) => (
                  <div key={i} style={{ background: s.bg, border: `1px solid ${s.border}`, borderRadius: 12, padding: "20px 22px" }}>
                    <div style={{ fontFamily: "'DM Sans'", fontWeight: 600, fontSize: 36, color: s.color, lineHeight: 1, marginBottom: 6 }}>
                      <Counter to={s.value} />
                    </div>
                    <div style={{ fontFamily: "'DM Sans'", fontSize: 13, color: C.textB, marginBottom: 2 }}>{s.label}</div>
                    <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted }}>{s.desc}</div>
                  </div>
                ))}
              </div>

              {alertas?.criticos?.length > 0 && (
                <div style={{ background: C.card, border: "1px solid rgba(220,38,38,.2)", borderRadius: 12, padding: 20 }}>
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.redB }}>Críticos — Acción Inmediata</div>
                    <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>Productos que se agotan en menos de 3 días</div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10 }}>
                    {alertas.criticos.map((c, i) => (
                      <div key={i} style={{ background: "rgba(220,38,38,.06)", border: "1px solid rgba(220,38,38,.2)", borderRadius: 8, padding: 14 }}>
                        <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 13, color: C.redB, marginBottom: 4 }}>{c.producto}</div>
                        <div style={{ fontFamily: "'DM Mono'", fontSize: 9, color: C.muted, marginBottom: 10 }}>{c.modulo}</div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "'DM Mono'", fontSize: 10 }}>
                          <span style={{ color: C.muted }}>Días: <span style={{ color: C.redB, fontWeight: 500 }}>{c.dias_restantes}</span></span>
                          <span style={{ color: C.muted }}>{c.fecha_agotamiento}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.textB }}>Anomalías Detectadas</div>
                  <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>Consumos que superan 2σ del promedio histórico</div>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                      {["Módulo","Producto","Fecha","Cantidad","Promedio","Desv.","Severidad"].map(h => (
                        <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontFamily: "'DM Mono'", fontSize: 9, color: C.muted, letterSpacing: ".1em", textTransform: "uppercase", fontWeight: 400 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {anomalias?.slice(0,30).map((a, i) => {
                      const sm = SEV_META[a.severidad] || SEV_META.MODERADA;
                      return (
                        <tr key={i} style={{ borderBottom: `1px solid ${C.border}`, transition: "background .1s" }}
                          onMouseEnter={e => e.currentTarget.style.background = C.cardB}
                          onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                          <td style={{ padding: "9px 12px", fontFamily: "'DM Mono'", fontSize: 10, color: C.muted }}>{a.modulo}</td>
                          <td style={{ padding: "9px 12px", fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 13 }}>{a.producto}</td>
                          <td style={{ padding: "9px 12px", fontFamily: "'DM Mono'", fontSize: 10, color: C.muted }}>{a.dia}</td>
                          <td style={{ padding: "9px 12px", fontFamily: "'DM Mono'", fontSize: 11, fontWeight: 500, color: sm.color }}>{a.cantidad?.toLocaleString()}</td>
                          <td style={{ padding: "9px 12px", fontFamily: "'DM Mono'", fontSize: 10, color: C.muted }}>{a.promedio?.toFixed(1)}</td>
                          <td style={{ padding: "9px 12px", fontFamily: "'DM Mono'", fontSize: 10, color: sm.color, fontWeight: 500 }}>+{((a.porcentaje_exceso||100)-100).toFixed(0)}%</td>
                          <td style={{ padding: "9px 12px" }}><Badge label={a.severidad} color={sm.color} bg={sm.bg} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {alertas?.agotados?.length > 0 && (
                <div style={{ background: C.card, border: "1px solid rgba(225,29,72,.18)", borderRadius: 12, padding: 20 }}>
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 14, color: C.roseB }}>Productos Agotados</div>
                    <div style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted, marginTop: 2 }}>Sin existencias en bodega</div>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {alertas.agotados.map((a, i) => (
                      <div key={i} style={{ background: "rgba(225,29,72,.06)", border: "1px solid rgba(225,29,72,.2)", borderRadius: 7, padding: "8px 14px" }}>
                        <div style={{ fontFamily: "'DM Sans'", fontWeight: 500, fontSize: 12, color: C.roseB }}>{a.nombre}</div>
                        <div style={{ fontFamily: "'DM Mono'", fontSize: 9, color: C.muted, marginTop: 2 }}>{a.modulo}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer */}
          <footer style={{ marginTop: 28, paddingTop: 16, borderTop: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontFamily: "'DM Mono'", fontSize: 10, color: C.muted }}>
              SGICE Analytics · v3.0 · {lastUpdate ? lastUpdate.toLocaleString("es-CR") : "—"}
            </span>
            <div style={{ display: "flex", gap: 16 }}>
              {[
                { label: `${kpis.total_productos} productos`, color: C.accentB },
                { label: `${kpis.total_movimientos} movimientos`, color: C.cyanB },
                { label: `${kpis.productos_criticos} críticos`, color: C.redB },
                { label: `Riesgo ${kpis.riesgo_operacional}`, color: risk.color },
              ].map((b, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 5, fontFamily: "'DM Mono'", fontSize: 9 }}>
                  <span style={{ width: 4, height: 4, borderRadius: "50%", background: b.color }} />
                  <span style={{ color: C.muted }}>{b.label}</span>
                </div>
              ))}
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}