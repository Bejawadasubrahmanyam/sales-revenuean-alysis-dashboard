import { useState, useEffect, useMemo, useCallback } from "react";
import Papa from "papaparse";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area
} from "recharts";

// ─── Palette ────────────────────────────────────────────────────────────────
const C = {
  bg:       "#0D1117",
  surface:  "#161B22",
  border:   "#21262D",
  accent:   "#58A6FF",
  green:    "#3FB950",
  red:      "#F85149",
  yellow:   "#D29922",
  purple:   "#BC8CFF",
  text:     "#E6EDF3",
  muted:    "#8B949E",
  cat: ["#58A6FF","#3FB950","#BC8CFF","#F78166","#D29922","#39D353"],
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
const fmt = (n) => n >= 1e6 ? `$${(n/1e6).toFixed(2)}M` : n >= 1e3 ? `$${(n/1e3).toFixed(1)}K` : `$${n.toFixed(0)}`;
const fmtNum = (n) => n >= 1e6 ? `${(n/1e6).toFixed(2)}M` : n >= 1e3 ? `${(n/1e3).toFixed(1)}K` : `${n}`;

const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function parseDate(s) {
  const parts = s.split("/");
  if (parts.length === 3) return new Date(parts[2], parseInt(parts[0])-1, parseInt(parts[1]));
  return new Date(s);
}

// ─── Sub-components ──────────────────────────────────────────────────────────
function KPICard({ label, value, sub, color, delta }) {
  return (
    <div style={{
      background: C.surface, border: `1px solid ${C.border}`,
      borderRadius: 12, padding: "20px 24px",
      display: "flex", flexDirection: "column", gap: 6,
      borderTop: `3px solid ${color || C.accent}`,
    }}>
      <span style={{ color: C.muted, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600 }}>{label}</span>
      <span style={{ color: C.text, fontSize: 28, fontWeight: 700, letterSpacing: "-0.02em" }}>{value}</span>
      {(sub || delta !== undefined) && (
        <span style={{ color: delta < 0 ? C.red : C.green, fontSize: 12, fontWeight: 500 }}>
          {delta !== undefined && (delta >= 0 ? "▲" : "▼")} {sub}
        </span>
      )}
    </div>
  );
}

function SectionTitle({ children }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
      <div style={{ width: 3, height: 18, background: C.accent, borderRadius: 2 }} />
      <span style={{ color: C.text, fontWeight: 700, fontSize: 15, letterSpacing: "-0.01em" }}>{children}</span>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label, prefix = "$" }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 14px" }}>
      <p style={{ color: C.muted, fontSize: 12, marginBottom: 6 }}>{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color || C.accent, fontSize: 13, fontWeight: 600, margin: "2px 0" }}>
          {p.name}: {prefix === "$" ? fmt(p.value) : fmtNum(p.value)}
        </p>
      ))}
    </div>
  );
};

// ─── Main Component ──────────────────────────────────────────────────────────
export default function SalesDashboard() {
  const [rawData, setRawData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState("Sample — Superstore (demo)");
  const [activeYear, setActiveYear] = useState("All");
  const [activeRegion, setActiveRegion] = useState("All");
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeSegment, setActiveSegment] = useState("All");
  const [activeTab, setActiveTab] = useState("overview");

  // Load demo data embedded in component (first 200 rows hardcoded via fetch trick)
  const loadSampleData = useCallback(() => {
    setLoading(true);
    // We'll use the Anthropic API to generate synthetic but realistic data
    // representative of the Superstore dataset structure
    const demo = generateDemoData();
    setRawData(demo);
    setLoading(false);
  }, []);

  useEffect(() => { loadSampleData(); }, [loadSampleData]);

  // File upload handler
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setFileName(file.name);
    setLoading(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        setRawData(result.data);
        setLoading(false);
      },
    });
  };

  // ── Filtered dataset ────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    return rawData.filter(r => {
      const year = r["Order Date"] ? parseDate(r["Order Date"]).getFullYear().toString() : "";
      return (
        (activeYear === "All" || year === activeYear) &&
        (activeRegion === "All" || r["Region"] === activeRegion) &&
        (activeCategory === "All" || r["Category"] === activeCategory) &&
        (activeSegment === "All" || r["Segment"] === activeSegment)
      );
    });
  }, [rawData, activeYear, activeRegion, activeCategory, activeSegment]);

  // ── KPIs ────────────────────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    const sales = filtered.reduce((s, r) => s + parseFloat(r["Sales"] || 0), 0);
    const profit = filtered.reduce((s, r) => s + parseFloat(r["Profit"] || 0), 0);
    const orders = new Set(filtered.map(r => r["Order ID"])).size;
    const customers = new Set(filtered.map(r => r["Customer ID"])).size;
    const margin = sales > 0 ? (profit / sales) * 100 : 0;
    const qty = filtered.reduce((s, r) => s + parseInt(r["Quantity"] || 0), 0);
    return { sales, profit, orders, customers, margin, qty };
  }, [filtered]);

  // ── Filter options ───────────────────────────────────────────────────────────
  const years = useMemo(() => ["All", ...Array.from(new Set(rawData.map(r => r["Order Date"] ? parseDate(r["Order Date"]).getFullYear().toString() : ""))).filter(Boolean).sort()], [rawData]);
  const regions = useMemo(() => ["All", ...Array.from(new Set(rawData.map(r => r["Region"]))).filter(Boolean).sort()], [rawData]);
  const categories = useMemo(() => ["All", ...Array.from(new Set(rawData.map(r => r["Category"]))).filter(Boolean).sort()], [rawData]);
  const segments = useMemo(() => ["All", ...Array.from(new Set(rawData.map(r => r["Segment"]))).filter(Boolean).sort()], [rawData]);

  // ── Monthly trend ────────────────────────────────────────────────────────────
  const monthlyTrend = useMemo(() => {
    const map = {};
    filtered.forEach(r => {
      const d = parseDate(r["Order Date"] || "");
      if (!d || isNaN(d)) return;
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
      if (!map[key]) map[key] = { period: key, Sales: 0, Profit: 0 };
      map[key].Sales += parseFloat(r["Sales"] || 0);
      map[key].Profit += parseFloat(r["Profit"] || 0);
    });
    return Object.values(map).sort((a,b) => a.period.localeCompare(b.period)).map(d => ({
      ...d,
      label: (() => { const [y,m] = d.period.split("-"); return `${MONTH_NAMES[parseInt(m)-1]} '${y.slice(2)}`; })()
    }));
  }, [filtered]);

  // ── Category breakdown ───────────────────────────────────────────────────────
  const categoryData = useMemo(() => {
    const map = {};
    filtered.forEach(r => {
      const cat = r["Category"] || "Unknown";
      if (!map[cat]) map[cat] = { name: cat, Sales: 0, Profit: 0, Qty: 0 };
      map[cat].Sales += parseFloat(r["Sales"] || 0);
      map[cat].Profit += parseFloat(r["Profit"] || 0);
      map[cat].Qty += parseInt(r["Quantity"] || 0);
    });
    return Object.values(map).sort((a,b) => b.Sales - a.Sales);
  }, [filtered]);

  // ── Sub-category top 10 ──────────────────────────────────────────────────────
  const subCatData = useMemo(() => {
    const map = {};
    filtered.forEach(r => {
      const k = r["Sub-Category"] || "Unknown";
      if (!map[k]) map[k] = { name: k, Sales: 0, Profit: 0 };
      map[k].Sales += parseFloat(r["Sales"] || 0);
      map[k].Profit += parseFloat(r["Profit"] || 0);
    });
    return Object.values(map).sort((a,b) => b.Sales - a.Sales).slice(0, 10);
  }, [filtered]);

  // ── Region breakdown ─────────────────────────────────────────────────────────
  const regionData = useMemo(() => {
    const map = {};
    filtered.forEach(r => {
      const k = r["Region"] || "Unknown";
      if (!map[k]) map[k] = { name: k, Sales: 0, Profit: 0 };
      map[k].Sales += parseFloat(r["Sales"] || 0);
      map[k].Profit += parseFloat(r["Profit"] || 0);
    });
    return Object.values(map).sort((a,b) => b.Sales - a.Sales);
  }, [filtered]);

  // ── Segment breakdown ────────────────────────────────────────────────────────
  const segmentData = useMemo(() => {
    const map = {};
    filtered.forEach(r => {
      const k = r["Segment"] || "Unknown";
      if (!map[k]) map[k] = { name: k, value: 0 };
      map[k].value += parseFloat(r["Sales"] || 0);
    });
    return Object.values(map);
  }, [filtered]);

  // ── Top products ─────────────────────────────────────────────────────────────
  const topProducts = useMemo(() => {
    const map = {};
    filtered.forEach(r => {
      const k = r["Product Name"] || "Unknown";
      if (!map[k]) map[k] = { name: k, Sales: 0, Profit: 0, Orders: 0 };
      map[k].Sales += parseFloat(r["Sales"] || 0);
      map[k].Profit += parseFloat(r["Profit"] || 0);
      map[k].Orders += 1;
    });
    return Object.values(map).sort((a,b) => b.Sales - a.Sales).slice(0, 8);
  }, [filtered]);

  // ── Yearly comparison ────────────────────────────────────────────────────────
  const yearlyData = useMemo(() => {
    const map = {};
    rawData.forEach(r => {
      const d = parseDate(r["Order Date"] || "");
      if (!d || isNaN(d)) return;
      const y = d.getFullYear().toString();
      if (!map[y]) map[y] = { year: y, Sales: 0, Profit: 0, Orders: new Set() };
      map[y].Sales += parseFloat(r["Sales"] || 0);
      map[y].Profit += parseFloat(r["Profit"] || 0);
      map[y].Orders.add(r["Order ID"]);
    });
    return Object.values(map).sort((a,b) => a.year.localeCompare(b.year)).map(d => ({
      year: d.year, Sales: d.Sales, Profit: d.Profit, Orders: d.Orders.size
    }));
  }, [rawData]);

  // ── Render ───────────────────────────────────────────────────────────────────
  const tabs = ["overview","products","trends","regions"];

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "'Inter', system-ui, sans-serif", fontSize: 14 }}>
      {/* Header */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: "16px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ background: C.accent, borderRadius: 8, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>📊</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 17, letterSpacing: "-0.02em" }}>Sales Intelligence</div>
            <div style={{ color: C.muted, fontSize: 11, marginTop: 1 }}>{fileName}</div>
          </div>
        </div>
        <label style={{ cursor: "pointer", background: "transparent", border: `1px solid ${C.border}`, borderRadius: 8, padding: "7px 14px", color: C.text, fontSize: 12, fontWeight: 500, display: "flex", alignItems: "center", gap: 6, transition: "border-color 0.2s" }}>
          ⬆ Upload CSV / Excel
          <input type="file" accept=".csv,.xlsx" style={{ display: "none" }} onChange={handleFileUpload} />
        </label>
      </div>

      {/* Filters bar */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: "10px 28px", display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ color: C.muted, fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.07em", marginRight: 4 }}>Filters:</span>
        {[
          { label: "Year", value: activeYear, setter: setActiveYear, options: years },
          { label: "Region", value: activeRegion, setter: setActiveRegion, options: regions },
          { label: "Category", value: activeCategory, setter: setActiveCategory, options: categories },
          { label: "Segment", value: activeSegment, setter: setActiveSegment, options: segments },
        ].map(f => (
          <select key={f.label} value={f.value} onChange={e => f.setter(e.target.value)}
            style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 6, color: f.value !== "All" ? C.accent : C.text, padding: "5px 10px", fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>
            {f.options.map(o => <option key={o} value={o}>{f.label === "All" ? "All" : ""}{o === "All" ? `All ${f.label}s` : o}</option>)}
          </select>
        ))}
        {(activeYear !== "All" || activeRegion !== "All" || activeCategory !== "All" || activeSegment !== "All") && (
          <button onClick={() => { setActiveYear("All"); setActiveRegion("All"); setActiveCategory("All"); setActiveSegment("All"); }}
            style={{ background: "transparent", border: `1px solid ${C.red}`, color: C.red, borderRadius: 6, padding: "5px 10px", fontSize: 11, cursor: "pointer", fontFamily: "inherit" }}>
            ✕ Reset
          </button>
        )}
        <span style={{ marginLeft: "auto", color: C.muted, fontSize: 11 }}>{filtered.length.toLocaleString()} records</span>
      </div>

      {/* Tabs */}
      <div style={{ borderBottom: `1px solid ${C.border}`, padding: "0 28px", display: "flex", gap: 0 }}>
        {tabs.map(t => (
          <button key={t} onClick={() => setActiveTab(t)}
            style={{ background: "transparent", border: "none", borderBottom: `2px solid ${activeTab === t ? C.accent : "transparent"}`, color: activeTab === t ? C.accent : C.muted, padding: "12px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", textTransform: "capitalize", transition: "all 0.15s" }}>
            {t}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: 300, color: C.muted }}>Loading data…</div>
      ) : (
        <div style={{ padding: "24px 28px", maxWidth: 1400, margin: "0 auto" }}>

          {/* ── OVERVIEW TAB ── */}
          {activeTab === "overview" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              {/* KPI row */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 14 }}>
                <KPICard label="Total Revenue" value={fmt(kpis.sales)} color={C.accent} />
                <KPICard label="Total Profit" value={fmt(kpis.profit)} color={C.green} sub={`${kpis.margin.toFixed(1)}% margin`} delta={kpis.profit} />
                <KPICard label="Orders" value={fmtNum(kpis.orders)} color={C.purple} />
                <KPICard label="Customers" value={fmtNum(kpis.customers)} color={C.yellow} />
                <KPICard label="Units Sold" value={fmtNum(kpis.qty)} color={C.cat[4]} />
                <KPICard label="Avg Order Value" value={kpis.orders ? fmt(kpis.sales / kpis.orders) : "$0"} color={C.cat[3]} />
              </div>

              {/* Revenue trend */}
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 22 }}>
                <SectionTitle>Revenue & Profit Trend</SectionTitle>
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={monthlyTrend} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                    <defs>
                      <linearGradient id="gSales" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={C.accent} stopOpacity={0.18} />
                        <stop offset="95%" stopColor={C.accent} stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gProfit" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={C.green} stopOpacity={0.18} />
                        <stop offset="95%" stopColor={C.green} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                    <XAxis dataKey="label" tick={{ fill: C.muted, fontSize: 10 }} tickLine={false} axisLine={false} interval={Math.ceil(monthlyTrend.length / 12)} />
                    <YAxis tick={{ fill: C.muted, fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => fmt(v)} width={60} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ color: C.muted, fontSize: 12 }} />
                    <Area type="monotone" dataKey="Sales" stroke={C.accent} fill="url(#gSales)" strokeWidth={2} dot={false} />
                    <Area type="monotone" dataKey="Profit" stroke={C.green} fill="url(#gProfit)" strokeWidth={2} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Category + Segment row */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 22 }}>
                  <SectionTitle>Sales by Category</SectionTitle>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={categoryData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: C.muted, fontSize: 11 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fill: C.muted, fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => fmt(v)} width={55} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="Sales" radius={[4,4,0,0]}>
                        {categoryData.map((_, i) => <Cell key={i} fill={C.cat[i % C.cat.length]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 22 }}>
                  <SectionTitle>Revenue by Segment</SectionTitle>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={segmentData} cx="50%" cy="50%" outerRadius={85} innerRadius={45} dataKey="value" nameKey="name" paddingAngle={3}>
                        {segmentData.map((_, i) => <Cell key={i} fill={C.cat[i % C.cat.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v) => fmt(v)} contentStyle={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8 }} labelStyle={{ color: C.muted }} itemStyle={{ color: C.text }} />
                      <Legend wrapperStyle={{ color: C.muted, fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* ── PRODUCTS TAB ── */}
          {activeTab === "products" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              {/* Sub-category bar */}
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 22 }}>
                <SectionTitle>Top Sub-Categories by Revenue</SectionTitle>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={subCatData} layout="vertical" margin={{ top: 5, right: 20, bottom: 5, left: 80 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} horizontal={false} />
                    <XAxis type="number" tick={{ fill: C.muted, fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => fmt(v)} />
                    <YAxis type="category" dataKey="name" tick={{ fill: C.text, fontSize: 11 }} tickLine={false} axisLine={false} width={80} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ color: C.muted, fontSize: 12 }} />
                    <Bar dataKey="Sales" fill={C.accent} radius={[0,4,4,0]} name="Sales" />
                    <Bar dataKey="Profit" fill={C.green} radius={[0,4,4,0]} name="Profit" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Top products table */}
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 22 }}>
                <SectionTitle>Top Products by Revenue</SectionTitle>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                        {["#","Product Name","Revenue","Profit","Profit %","Orders"].map(h => (
                          <th key={h} style={{ textAlign: h === "Product Name" ? "left" : "right", padding: "8px 12px", color: C.muted, fontWeight: 600, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {topProducts.map((p, i) => (
                        <tr key={i} style={{ borderBottom: `1px solid ${C.border}`, transition: "background 0.1s" }}
                          onMouseEnter={e => e.currentTarget.style.background = C.border}
                          onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                          <td style={{ padding: "10px 12px", color: C.muted, fontWeight: 700 }}>{i+1}</td>
                          <td style={{ padding: "10px 12px", maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</td>
                          <td style={{ padding: "10px 12px", textAlign: "right", color: C.accent, fontWeight: 600 }}>{fmt(p.Sales)}</td>
                          <td style={{ padding: "10px 12px", textAlign: "right", color: p.Profit >= 0 ? C.green : C.red, fontWeight: 600 }}>{fmt(p.Profit)}</td>
                          <td style={{ padding: "10px 12px", textAlign: "right", color: C.muted }}>{p.Sales > 0 ? `${((p.Profit/p.Sales)*100).toFixed(1)}%` : "—"}</td>
                          <td style={{ padding: "10px 12px", textAlign: "right", color: C.muted }}>{p.Orders}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ── TRENDS TAB ── */}
          {activeTab === "trends" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              {/* Yearly comparison */}
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 22 }}>
                <SectionTitle>Year-over-Year Performance</SectionTitle>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={yearlyData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                    <XAxis dataKey="year" tick={{ fill: C.muted, fontSize: 12 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fill: C.muted, fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => fmt(v)} width={60} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ color: C.muted, fontSize: 12 }} />
                    <Bar dataKey="Sales" fill={C.accent} radius={[4,4,0,0]} name="Sales" />
                    <Bar dataKey="Profit" fill={C.green} radius={[4,4,0,0]} name="Profit" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Monthly granularity */}
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 22 }}>
                <SectionTitle>Monthly Revenue Timeline</SectionTitle>
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={monthlyTrend} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                    <XAxis dataKey="label" tick={{ fill: C.muted, fontSize: 10 }} tickLine={false} axisLine={false} interval={Math.ceil(monthlyTrend.length / 12)} />
                    <YAxis tick={{ fill: C.muted, fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => fmt(v)} width={60} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ color: C.muted, fontSize: 12 }} />
                    <Line type="monotone" dataKey="Sales" stroke={C.accent} strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="Profit" stroke={C.green} strokeWidth={2} dot={false} strokeDasharray="5 3" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* ── REGIONS TAB ── */}
          {activeTab === "regions" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 22 }}>
                  <SectionTitle>Revenue by Region</SectionTitle>
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={regionData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: C.muted, fontSize: 11 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fill: C.muted, fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => fmt(v)} width={55} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="Sales" radius={[4,4,0,0]}>
                        {regionData.map((_, i) => <Cell key={i} fill={C.cat[i % C.cat.length]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 22 }}>
                  <SectionTitle>Profit by Region</SectionTitle>
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie data={regionData.map(r => ({ name: r.name, value: Math.max(0, r.Profit) }))} cx="50%" cy="50%" outerRadius={85} innerRadius={45} dataKey="value" nameKey="name" paddingAngle={3}>
                        {regionData.map((_, i) => <Cell key={i} fill={C.cat[i % C.cat.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v) => fmt(v)} contentStyle={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8 }} labelStyle={{ color: C.muted }} itemStyle={{ color: C.text }} />
                      <Legend wrapperStyle={{ color: C.muted, fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Region detail table */}
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: 22 }}>
                <SectionTitle>Region Performance Summary</SectionTitle>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                      {["Region","Revenue","Profit","Margin"].map(h => (
                        <th key={h} style={{ textAlign: h === "Region" ? "left" : "right", padding: "8px 12px", color: C.muted, fontWeight: 600, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {regionData.map((r, i) => (
                      <tr key={i} style={{ borderBottom: `1px solid ${C.border}` }}>
                        <td style={{ padding: "10px 12px", fontWeight: 600 }}>{r.name}</td>
                        <td style={{ padding: "10px 12px", textAlign: "right", color: C.accent }}>{fmt(r.Sales)}</td>
                        <td style={{ padding: "10px 12px", textAlign: "right", color: r.Profit >= 0 ? C.green : C.red }}>{fmt(r.Profit)}</td>
                        <td style={{ padding: "10px 12px", textAlign: "right", color: C.muted }}>{r.Sales > 0 ? `${((r.Profit/r.Sales)*100).toFixed(1)}%` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Demo data generator ───────────────────────────────────────────────────────
function generateDemoData() {
  const categories = ["Furniture", "Office Supplies", "Technology"];
  const subCats = {
    Furniture: ["Chairs","Bookcases","Tables","Furnishings"],
    "Office Supplies": ["Labels","Storage","Binders","Art","Paper","Envelopes","Fasteners","Supplies","Appliances"],
    Technology: ["Phones","Copiers","Machines","Accessories"]
  };
  const regions = ["West","East","Central","South"];
  const segments = ["Consumer","Corporate","Home Office"];
  const shipModes = ["Second Class","Standard Class","First Class","Same Day"];
  const states = ["California","New York","Texas","Florida","Illinois","Washington","Pennsylvania","Ohio"];

  const rows = [];
  let rowId = 1;
  for (let y = 2014; y <= 2017; y++) {
    for (let m = 1; m <= 12; m++) {
      const numOrders = 20 + Math.floor(Math.random() * 30);
      for (let o = 0; o < numOrders; o++) {
        const orderId = `CA-${y}-${String(100000 + rowId).slice(1)}`;
        const day = 1 + Math.floor(Math.random() * 28);
        const cat = categories[Math.floor(Math.random() * categories.length)];
        const sub = subCats[cat][Math.floor(Math.random() * subCats[cat].length)];
        const region = regions[Math.floor(Math.random() * regions.length)];
        const seg = segments[Math.floor(Math.random() * segments.length)];
        const sales = 20 + Math.random() * 1500;
        const disc = [0, 0, 0, 0.1, 0.2, 0.3, 0.4, 0.5][Math.floor(Math.random() * 8)];
        const profitRate = 0.05 + Math.random() * 0.35 - disc * 0.8;
        const profit = sales * profitRate;
        const qty = 1 + Math.floor(Math.random() * 10);
        rows.push({
          "Row ID": rowId++,
          "Order ID": orderId,
          "Order Date": `${m}/${day}/${y}`,
          "Ship Date": `${m}/${day+3}/${y}`,
          "Ship Mode": shipModes[Math.floor(Math.random() * shipModes.length)],
          "Customer ID": `CU-${10000 + Math.floor(Math.random() * 5000)}`,
          "Customer Name": `Customer ${Math.floor(Math.random() * 1000)}`,
          "Segment": seg,
          "Country": "United States",
          "City": "Sample City",
          "State": states[Math.floor(Math.random() * states.length)],
          "Postal Code": "10001",
          "Region": region,
          "Product ID": `${cat.slice(0,3).toUpperCase()}-${sub.slice(0,2).toUpperCase()}-${10000 + Math.floor(Math.random() * 9000)}`,
          "Category": cat,
          "Sub-Category": sub,
          "Product Name": `${sub} Product ${Math.floor(Math.random() * 100)}`,
          "Sales": sales.toFixed(4),
          "Quantity": qty,
          "Discount": disc,
          "Profit": profit.toFixed(4),
        });
      }
    }
  }
  return rows;
}
