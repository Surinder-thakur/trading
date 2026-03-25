import { useState, useEffect, useCallback, useRef } from "react";

const TAX_RATE = 0.30;

function estFees(bp, sp, qty) {
  const bv = bp * qty, sv = sp * qty, to = bv + sv;
  const brokerage = 40;
  const stt = Math.round(sv * 0.001 * 100) / 100;
  const exc = Math.round(to * 0.0003554 * 100) / 100;
  const gst = Math.round((brokerage + exc) * 0.18 * 100) / 100;
  const stamp = Math.round(bv * 0.00003 * 100) / 100;
  const sebi = Math.round(to * 0.000001 * 100) / 100;
  return Math.round((brokerage + stt + exc + gst + stamp + sebi) * 100) / 100;
}

const SK = "nifty-trades-v18";
const CK = "nifty-capital-v4";

function mk(id, date, type, strike, qty, bp, sp, notes, af) {
  const gross = Math.round((sp - bp) * qty * 100) / 100;
  const fees = af != null ? af : estFees(bp, sp, qty);
  const net = Math.round((gross - fees) * 100) / 100;
  const ret = Math.round(((sp - bp) / bp) * 10000) / 100;
  return { id, date, type, strike, qty, buyPrice: bp, sellPrice: sp, grossPnl: gross, fees, netPnl: net, returnPct: ret, notes };
}

const SEED = [
  // Mar 24 — 0DTE trades
  mk("t1","2026-03-24","PE",22800,65,101.00,105.50,"Quick scalp.",null),
  mk("t2","2026-03-24","PE",22800,130,144.10,155.10,"GTT hit target.",null),
  mk("t3","2026-03-24","CE",22750,130,86.15,98.65,"Reversal play.",null),
  mk("t4","2026-03-24","CE",22800,195,62.20,80.25,"Breakout trade.",null),
  mk("t5","2026-03-24","CE",22850,195,56.62,30.30,"Manual exit.",null),
  // Mar 25 — Weekly trades (30 Mar expiry)
  mk("t6","2026-03-25","CE",23250,130,277.20,295.35,"Gap-up momentum. Clean entry.",null),
  mk("t7","2026-03-25","CE",23300,65,285.00,285.00,"Breakeven SL hit. Too tight.",null),
  mk("t8","2026-03-25","CE",23350,65,301.00,340.00,"Breakout entry. TP hit.",null),
];

const f2 = (v) => { const a = Math.abs(v).toFixed(2).split("."); return a[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + a[1]; };
const sgn = (v) => v >= 0 ? "+" : "-";
const isP = (v) => v >= 0;

// INDmoney exact colors
const NAVY = "#1B2444";
const NAVY_LIGHT = "#243056";
const GREEN = "#4CD964";
const GREEN_DARK = "#34C759";
const RED = "#FF3B30";
const WHITE = "#FFFFFF";
const GRAY1 = "#8E8E93";
const GRAY2 = "#C7C7CC";
const GRAY3 = "#F2F2F7";
const TEXT = "#1C1C1E";
const TEXT2 = "#3A3A3C";
const TEXT3 = "#8A8A8E";

export default function App() {
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [view, setView] = useState("overall");
  const [capital, setCapital] = useState(21691);
  const [showCapEdit, setShowCapEdit] = useState(false);
  const [capInput, setCapInput] = useState("21691");
  const [expandedDay, setExpandedDay] = useState(null);
  const [screenshot, setScreenshot] = useState(null);
  const fileRef = useRef(null);
  const [form, setForm] = useState({ date: new Date().toISOString().split("T")[0], type: "CE", strike: "", qty: "65", buyPrice: "", sellPrice: "", actualFees: "", notes: "" });

  useEffect(() => {
    let loaded = false;
    try { const r = localStorage.getItem(SK); if (r) { const p = JSON.parse(r); if (p.length) { setTrades(p); loaded = true; } } } catch(e){}
    try { const c = localStorage.getItem(CK); if (c) { setCapital(parseInt(c)); setCapInput(c); } } catch(e){}
    if (!loaded) { setTrades(SEED); try { localStorage.setItem(SK, JSON.stringify(SEED)); } catch(e){} }
    setLoading(false);
  }, []);

  const save = useCallback((t) => { setTrades(t); try { localStorage.setItem(SK, JSON.stringify(t)); } catch(e){} }, []);
  const saveCap = (v) => { setCapital(v); try { localStorage.setItem(CK, v.toString()); } catch(e){} };
  const reset = () => { setForm({ date: new Date().toISOString().split("T")[0], type: "CE", strike: "", qty: "65", buyPrice: "", sellPrice: "", actualFees: "", notes: "" }); setEditId(null); setShowForm(false); setScreenshot(null); };

  const submit = () => {
    const bp = parseFloat(form.buyPrice), sp = parseFloat(form.sellPrice), q = parseInt(form.qty), st = parseInt(form.strike);
    if (!bp || !sp || !q || !st) return;
    const t = mk(editId || Date.now().toString(), form.date, form.type, st, q, bp, sp, form.notes, form.actualFees ? parseFloat(form.actualFees) : null);
    let u = editId ? trades.map((x) => x.id === editId ? t : x) : [...trades, t];
    u.sort((a, b) => a.date.localeCompare(b.date) || parseInt(a.id) - parseInt(b.id));
    save(u); reset();
  };

  const del = (id) => save(trades.filter((t) => t.id !== id));
  const edit = (t) => { setForm({ date: t.date, type: t.type, strike: t.strike+"", qty: t.qty+"", buyPrice: t.buyPrice+"", sellPrice: t.sellPrice+"", actualFees: t.fees+"", notes: t.notes || "" }); setEditId(t.id); setShowForm(true); };
  const handleFile = (e) => { const f = e.target.files[0]; if (f) { const r = new FileReader(); r.onload = (ev) => setScreenshot(ev.target.result); r.readAsDataURL(f); } };

  const today = new Date().toISOString().split("T")[0];
  const thisMonth = today.substring(0, 7);
  const fl = view === "daily" ? trades.filter(t => t.date === today) : view === "monthly" ? trades.filter(t => t.date.startsWith(thisMonth)) : trades;
  const grouped = (() => { const g={}; fl.forEach((t)=>{if(!g[t.date])g[t.date]=[];g[t.date].push(t);}); return Object.entries(g).sort(([a],[b])=>b.localeCompare(a)); })();

  const tG = Math.round(fl.reduce((s,t)=>s+t.grossPnl,0)*100)/100;
  const tF = Math.round(fl.reduce((s,t)=>s+t.fees,0)*100)/100;
  const tN = Math.round(fl.reduce((s,t)=>s+t.netPnl,0)*100)/100;
  const pT = tN > 0 ? Math.round(tN * TAX_RATE * 100) / 100 : 0;
  const pA = Math.round((tN - pT)*100)/100;
  const wT = fl.filter((t)=>t.grossPnl>0), lT = fl.filter((t)=>t.grossPnl<=0);
  const w = wT.length, l = lT.length;
  const wr = fl.length > 0 ? Math.round((w/fl.length)*100) : 0;
  const oRet = capital > 0 ? Math.round((tN/capital)*10000)/100 : 0;

  const fd = (d) => new Date(d+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});

  if (loading) return <div style={{display:"flex",justifyContent:"center",alignItems:"center",height:"100vh",background:WHITE}}><div style={{width:24,height:24,border:`2.5px solid ${GRAY2}`,borderTopColor:NAVY,borderRadius:"50%",animation:"sp .7s linear infinite"}}/><style>{`@keyframes sp{to{transform:rotate(360deg)}}`}</style></div>;

  return (
    <>
    <style>{`
      * { box-sizing: border-box; }
      .nj-root { max-width:480px; margin:0 auto; font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','SF Pro Text','Helvetica Neue',sans-serif; background:${WHITE}; min-height:100vh; padding-bottom:140px; position:relative; }
      .nj-hero { background:${NAVY}; padding-top:20px; padding-bottom:0; border-radius:0 0 24px 24px; }
      .nj-hero-topbar { padding:0 20px 16px; display:flex; justify-content:space-between; align-items:center; }
      .nj-hero-pad { padding:0 20px; }
      .nj-hero-pnl { margin:4px 0 0; font-size:32px; font-weight:700; letter-spacing:-0.02em; line-height:1.1; }
      .nj-hero-row { display:flex; padding:18px 20px 0; gap:0; }
      .nj-blue-card { margin:18px 14px 0; background:${NAVY_LIGHT}; border-radius:14px; padding:16px 18px; display:flex; align-items:center; }
      .nj-blue-label { margin:0; font-size:11px; color:rgba(255,255,255,0.4); font-weight:400; }
      .nj-blue-val { margin:2px 0 0; font-size:16px; font-weight:700; }
      .nj-perf { padding:20px 20px 0; }
      .nj-tax { padding:0 20px 16px; display:flex; gap:16px; }
      .nj-tabs-row { display:flex; gap:8px; padding:0 20px 16px; border-bottom:1px solid ${GRAY3}; }
      .nj-section-label { padding:18px 20px 10px; font-size:14px; font-weight:400; color:${TEXT3}; }
      .nj-day-header { padding:10px 20px; display:flex; justify-content:space-between; align-items:center; cursor:pointer; background:${GRAY3}; }
      .nj-card-wrap { padding:0 14px 8px; }
      .nj-trade-card { margin:0 0 10px; background:${WHITE}; border-radius:14px; border:1px solid ${GRAY3}; padding:16px 16px 14px; box-shadow:0 1px 3px rgba(0,0,0,0.04); }
      .nj-collapsed-wrap { padding:0 20px 8px; }
      .nj-collapsed-row { display:flex; justify-content:space-between; align-items:center; padding:12px 0; border-bottom:1px solid ${GRAY3}; cursor:pointer; }
      .nj-bottom-nav { position:fixed; bottom:0; left:50%; transform:translateX(-50%); width:100%; max-width:480px; background:rgba(255,255,255,0.95); backdrop-filter:blur(20px); -webkit-backdrop-filter:blur(20px); border-top:1px solid ${GRAY3}; display:flex; z-index:40; padding-bottom:env(safe-area-inset-bottom,6px); }
      .nj-fab { position:fixed; bottom:76px; right:18px; width:52px; height:52px; border-radius:26px; z-index:50; }
      .nj-modal-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
      .nj-modal-sheet { max-width:480px; }
      .nj-preview { margin-top:16px; border-radius:14px; padding:16px 18px; }
      .nj-preview-pnl { font-size:24px; }
      .nj-preview-ret { font-size:16px; }
      .nj-spacer { height:100px; }

      /* ═══ TABLET ═══ */
      @media (min-width: 768px) {
        .nj-root { max-width:680px; padding-bottom:80px; }
        .nj-hero { border-radius:0 0 32px 32px; padding-top:28px; }
        .nj-hero-topbar { padding:0 32px 20px; }
        .nj-hero-pad { padding:0 32px; }
        .nj-hero-pnl { font-size:44px; }
        .nj-hero-row { padding:24px 32px 0; }
        .nj-hero-row > div > p:first-child { font-size:13px !important; }
        .nj-hero-row > div > p:last-child { font-size:17px !important; }
        .nj-blue-card { margin:24px 22px 0; padding:20px 24px; border-radius:18px; }
        .nj-blue-label { font-size:12px; }
        .nj-blue-val { font-size:19px; }
        .nj-perf { padding:28px 32px 0; }
        .nj-perf-stats { font-size:20px !important; }
        .nj-tax { padding:0 32px 20px; font-size:13px; }
        .nj-tabs-row { padding:0 32px 20px; gap:10px; }
        .nj-tabs-row button { padding:9px 22px; font-size:14px; }
        .nj-section-label { padding:22px 32px 12px; font-size:15px; }
        .nj-day-header { padding:14px 32px; }
        .nj-day-header span:first-child { font-size:14px !important; }
        .nj-card-wrap { padding:0 22px 10px; display:grid; grid-template-columns:1fr 1fr; gap:12px; }
        .nj-trade-card { margin:0; padding:18px 18px 16px; }
        .nj-trade-card .tc-strike { font-size:16px !important; }
        .nj-trade-card .tc-gain { font-size:17px !important; }
        .nj-collapsed-wrap { padding:0 32px 10px; }
        .nj-bottom-nav { max-width:680px; border-radius:14px 14px 0 0; box-shadow:0 -2px 16px rgba(0,0,0,0.05); }
        .nj-fab { right:calc(50% - 340px + 22px); bottom:80px; width:56px; height:56px; border-radius:28px; }
        .nj-modal-grid { grid-template-columns:1fr 1fr 1fr 1fr; gap:14px; }
        .nj-modal-sheet { max-width:520px; }
        .nj-spacer { height:40px; }
      }

      /* ═══ DESKTOP ═══ */
      @media (min-width: 1024px) {
        body { background: #F2F2F7; }
        .nj-root { max-width:800px; box-shadow:0 0 80px rgba(27,36,68,0.08); border-radius:0; margin-top:0; }
        .nj-hero { border-radius:0 0 36px 36px; padding-top:36px; }
        .nj-hero-topbar { padding:0 44px 22px; }
        .nj-hero-topbar span:first-child { font-size:20px !important; }
        .nj-hero-pad { padding:0 44px; }
        .nj-hero-pnl { font-size:52px; letter-spacing:-0.03em; }
        .nj-hero-row { padding:28px 44px 0; }
        .nj-hero-row > div > p:first-child { font-size:14px !important; }
        .nj-hero-row > div > p:last-child { font-size:19px !important; }
        .nj-blue-card { margin:28px 32px 0; padding:22px 30px; border-radius:20px; }
        .nj-blue-label { font-size:13px; }
        .nj-blue-val { font-size:22px; }
        .nj-perf { padding:36px 44px 0; }
        .nj-perf-stats { font-size:22px !important; }
        .nj-tax { padding:0 44px 24px; font-size:14px; }
        .nj-tabs-row { padding:0 44px 22px; gap:10px; }
        .nj-tabs-row button { padding:10px 26px; font-size:14px; }
        .nj-section-label { padding:26px 44px 14px; font-size:16px; }
        .nj-day-header { padding:16px 44px; }
        .nj-day-header span:first-child { font-size:15px !important; }
        .nj-card-wrap { padding:0 32px 14px; grid-template-columns:1fr 1fr 1fr; gap:14px; }
        .nj-trade-card { padding:20px 20px 16px; border-radius:16px; }
        .nj-trade-card .tc-strike { font-size:17px !important; }
        .nj-trade-card .tc-gain { font-size:18px !important; }
        .nj-collapsed-wrap { padding:0 44px 12px; }
        .nj-bottom-nav { max-width:800px; border-radius:16px 16px 0 0; box-shadow:0 -4px 24px rgba(0,0,0,0.06); }
        .nj-fab { right:calc(50% - 400px + 28px); bottom:82px; width:58px; height:58px; border-radius:29px; }
        .nj-fab svg { width:24px; height:24px; }
        .nj-modal-sheet { max-width:560px; border-radius:24px 24px 0 0; }
        .nj-preview { padding:20px 22px; border-radius:16px; }
        .nj-preview-pnl { font-size:28px !important; }
        .nj-preview-ret { font-size:18px !important; }
        .nj-spacer { height:40px; }
      }

      /* ═══ WIDE DESKTOP ═══ */
      @media (min-width: 1280px) {
        body { background: #EEEEF2; }
        .nj-root { max-width:900px; margin-top:24px; margin-bottom:24px; border-radius:20px; overflow:hidden; box-shadow:0 8px 60px rgba(27,36,68,0.1); }
        .nj-hero { border-radius:0 0 40px 40px; padding-top:44px; }
        .nj-hero-pad { padding:0 56px; }
        .nj-hero-pnl { font-size:56px; }
        .nj-hero-row { padding:30px 56px 0; }
        .nj-blue-card { margin:30px 40px 0; padding:24px 34px; }
        .nj-perf { padding:40px 56px 0; }
        .nj-tax { padding:0 56px 26px; }
        .nj-tabs-row { padding:0 56px 24px; }
        .nj-section-label { padding:28px 56px 16px; }
        .nj-day-header { padding:16px 56px; }
        .nj-card-wrap { padding:0 40px 16px; }
        .nj-collapsed-wrap { padding:0 56px 14px; }
        .nj-bottom-nav { max-width:900px; }
        .nj-fab { right:calc(50% - 450px + 32px); }
      }
    `}</style>
    <div className="nj-root">

      {/* ═══ NAVY HERO — exact INDmoney style ═══ */}
      <div className="nj-hero">

        {/* Top bar */}
        <div style={{padding:"0 20px 16px",display:"flex",justifyContent:"space-between",alignItems:"center"}} className="nj-hero-pad">
          <span style={{fontSize:17,fontWeight:700,color:WHITE,letterSpacing:"-0.01em"}}>F&O</span>
          <span style={{fontSize:13,color:"rgba(255,255,255,0.4)",fontWeight:400}}>
            {view === "daily" ? "Today" : view === "monthly" ? "This Month" : "Overall"}
          </span>
        </div>

        {/* P&L Section */}
        <div className="nj-hero-pad">
          <p style={{margin:0,fontSize:13,color:"rgba(255,255,255,0.5)",fontWeight:400}}>Total P&L</p>
          <div style={{display:"flex",alignItems:"center",gap:8,marginTop:4}}>
            <h1 className="nj-hero-pnl" style={{margin:0,fontWeight:700,color:isP(tN)?GREEN:RED}}>
              {sgn(tN)}{"\u20b9"}{f2(tN)}
            </h1>
            <svg width="16" height="16" viewBox="0 0 16 16" style={{opacity:0.3,marginTop:2}}>
              <path d="M4 6l4 4 4-4" stroke={WHITE} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <p style={{margin:"6px 0 0",fontSize:13,color:WHITE,fontWeight:400}}>Funds in use <span style={{fontWeight:600}}>{"\u20b9"}0.00</span></p>
        </div>

        {/* Unrealised / Realised row */}
        <div className="nj-hero-row" style={{display:"flex",gap:0}}>
          <div style={{flex:1}}>
            <p style={{margin:0,fontSize:12,color:"rgba(255,255,255,0.45)",fontWeight:400}}>Charges & Fees</p>
            <p style={{margin:"2px 0 0",fontSize:15,fontWeight:600,color:"#FF9500"}}>-{"\u20b9"}{f2(tF)}</p>
          </div>
          <div style={{flex:1,textAlign:"right"}}>
            <div style={{display:"inline-flex",alignItems:"center",gap:4}}>
              <p style={{margin:0,fontSize:12,color:"rgba(255,255,255,0.45)",fontWeight:400}}>Realised P&L</p>
              <svg width="12" height="12" viewBox="0 0 12 12" style={{opacity:0.3}}><path d="M4.5 2.5l5 3.5-5 3.5" stroke={WHITE} strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </div>
            <p style={{margin:"2px 0 0",fontSize:15,fontWeight:600,color:WHITE}}>{sgn(tG)}{"\u20b9"}{f2(tG)}</p>
          </div>
        </div>

        {/* Dark blue bottom card */}
        <div className="nj-blue-card">
          <div style={{flex:1}}>
            <p style={{margin:0,fontSize:11,color:"rgba(255,255,255,0.4)",fontWeight:400}}>Capital</p>
            <p className="nj-blue-val" style={{margin:"2px 0 0",fontWeight:700,color:WHITE}}>{"\u20b9"}{capital.toLocaleString("en-IN")}</p>
          </div>
          <div style={{width:1,height:32,background:"rgba(255,255,255,0.08)",margin:"0 14px"}}/>
          <div style={{flex:1}}>
            <p style={{margin:0,fontSize:11,color:"rgba(255,255,255,0.4)",fontWeight:400}}>Return</p>
            <p className="nj-blue-val" style={{margin:"2px 0 0",fontWeight:700,color:isP(oRet)?GREEN:RED}}>{sgn(oRet)}{Math.abs(oRet)}%</p>
          </div>
          <div style={{width:1,height:32,background:"rgba(255,255,255,0.08)",margin:"0 14px"}}/>
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",cursor:"pointer"}} onClick={()=>{setCapInput(capital+"");setShowCapEdit(true)}}>
            <div style={{width:28,height:28,borderRadius:14,border:"1.5px solid rgba(255,255,255,0.15)",display:"flex",alignItems:"center",justifyContent:"center"}}>
              <svg width="14" height="14" viewBox="0 0 14 14"><path d="M7 3v8M3 7h8" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" strokeLinecap="round"/></svg>
            </div>
            <span style={{fontSize:10,color:"rgba(255,255,255,0.35)",marginTop:3,fontWeight:500}}>Edit</span>
          </div>
        </div>

        <div style={{height:18}}/>
      </div>

      {/* ═══ WIN RATE STRIP ═══ */}
      {fl.length > 0 && (
        <div className="nj-perf">
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
            <div style={{display:"flex",gap:3}}>
              {fl.map((t)=>(<div key={t.id} style={{width:4,height:14,borderRadius:2,background:t.grossPnl>0?GREEN_DARK:RED}}/>))}
            </div>
            <div style={{display:"flex",gap:12}}>
              <span style={{fontSize:13,fontWeight:600,color:GREEN_DARK}}>{w}W</span>
              <span style={{fontSize:13,fontWeight:600,color:l>0?RED:GRAY2}}>{l}L</span>
              <span style={{fontSize:13,color:TEXT3}}>{wr}%</span>
            </div>
          </div>
        </div>
      )}

      {/* ═══ TAX STRIP ═══ */}
      <div className="nj-tax">
        <span style={{fontSize:12,color:TEXT3}}>Tax @30%: <span style={{fontWeight:600,color:TEXT2}}>-{"\u20b9"}{f2(pT)}</span></span>
        <span style={{fontSize:12,color:TEXT3}}>After tax: <span style={{fontWeight:600,color:isP(pA)?GREEN_DARK:RED}}>{sgn(pA)}{"\u20b9"}{f2(pA)}</span></span>
      </div>

      {/* ═══ TABS — exact INDmoney pill style ═══ */}
      <div className="nj-tabs-row">
        {[
          {key:"daily",label:"Today"},
          {key:"monthly",label:"Monthly"},
          {key:"overall",label:"Overall"},
        ].map((tab)=>(
          <button key={tab.key} onClick={()=>setView(tab.key)} style={{
            padding:"8px 18px",
            borderRadius:20,
            border:"none",
            cursor:"pointer",
            fontSize:13,
            fontWeight:view===tab.key?600:500,
            background:view===tab.key?NAVY:GRAY3,
            color:view===tab.key?WHITE:TEXT2,
            transition:"all 0.2s",
          }}>{tab.label}</button>
        ))}
      </div>

      {/* ═══ SECTION LABEL ═══ */}
      <div className="nj-section-label">
        <span style={{fontSize:14,fontWeight:400,color:TEXT3}}>Closed F&O Positions ({fl.length})</span>
      </div>

      {/* ═══ POSITION CARDS — exact INDmoney style ═══ */}
      {grouped.length === 0 ? (
        <div style={{textAlign:"center",padding:"48px 20px"}}>
          <p style={{fontSize:15,fontWeight:600,color:TEXT,margin:"0 0 4px"}}>{view==="daily"?"No trades today":"No trades yet"}</p>
          <p style={{fontSize:13,color:TEXT3,margin:0}}>Tap + to log a trade</p>
        </div>
      ) : grouped.map(([date, dt]) => {
        const dN = Math.round(dt.reduce((s,t)=>s+t.netPnl,0)*100)/100;
        const isOpen = expandedDay === date;

        return (
          <div key={date}>
            {/* Date header */}
            <div onClick={()=>setExpandedDay(isOpen?null:date)} className="nj-day-header" style={{display:"flex",justifyContent:"space-between",alignItems:"center",cursor:"pointer",background:GRAY3}}>
              <span style={{fontSize:12,fontWeight:500,color:TEXT3}}>{fd(date)}</span>
              <div style={{display:"flex",alignItems:"center",gap:6}}>
                <span style={{fontSize:13,fontWeight:600,color:isP(dN)?GREEN_DARK:RED}}>{sgn(dN)}{"\u20b9"}{f2(dN)}</span>
                <svg width="10" height="10" viewBox="0 0 10 10" style={{transform:isOpen?"rotate(180deg)":"",transition:"transform 0.2s",opacity:0.3}}>
                  <path d="M2 3.5l3 3 3-3" stroke={TEXT} strokeWidth="1.2" fill="none" strokeLinecap="round"/>
                </svg>
              </div>
            </div>

            {/* Position cards */}
            {isOpen && <div className="nj-card-wrap">
            {dt.map((t) => {
              const isW = t.grossPnl > 0;
              return (
                <div key={t.id} className="nj-trade-card">
                  {/* Top row: icon + name + qty */}
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                    <div style={{display:"flex",alignItems:"center",gap:10}}>
                      <div style={{width:36,height:36,borderRadius:18,background:NAVY,display:"flex",alignItems:"center",justifyContent:"center"}}>
                        <span style={{color:WHITE,fontSize:11,fontWeight:800,letterSpacing:"-0.02em"}}>N50</span>
                      </div>
                      <div>
                        <div style={{display:"flex",alignItems:"center",gap:6}}>
                          <span style={{fontSize:14,fontWeight:600,color:TEXT}}>NIFTY {t.date.substring(8)} Mar {"\u20b9"}{t.strike} {t.type==="CE"?"Call":"Put"}</span>
                        </div>
                        <div style={{display:"flex",alignItems:"center",gap:4,marginTop:3}}>
                          <span style={{fontSize:12,color:TEXT3}}>Price: {"\u20b9"}{t.sellPrice.toFixed(2)}</span>
                          <span style={{fontSize:12,fontWeight:600,color:isW?GREEN_DARK:RED}}>
                            {isW?"\u25B2":"\u25BC"} {Math.abs(t.returnPct)}%
                          </span>
                        </div>
                      </div>
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:6}}>
                      <svg width="14" height="14" viewBox="0 0 14 14" style={{opacity:0.15}}><rect x="1" y="1" width="12" height="12" rx="2" stroke={TEXT} strokeWidth="1" fill="none"/><path d="M5 7h4M7 5v4" stroke={TEXT} strokeWidth="1" strokeLinecap="round"/></svg>
                      <span style={{fontSize:12,color:TEXT3,fontWeight:500}}>{t.qty} Qty Traded</span>
                    </div>
                  </div>

                  {/* Divider */}
                  <div style={{height:1,background:GRAY3,margin:"14px 0 12px"}}/>

                  {/* Bottom row: Buy / Sell / Gain */}
                  <div style={{display:"flex"}}>
                    <div style={{flex:1}}>
                      <p style={{margin:0,fontSize:11,color:TEXT3,fontWeight:400}}>Avg. Buy Price</p>
                      <p style={{margin:"3px 0 0",fontSize:15,fontWeight:700,color:TEXT}}>{"\u20b9"}{t.buyPrice.toFixed(2)}</p>
                    </div>
                    <div style={{flex:1}}>
                      <p style={{margin:0,fontSize:11,color:TEXT3,fontWeight:400}}>Avg. Sell Price</p>
                      <p style={{margin:"3px 0 0",fontSize:15,fontWeight:700,color:TEXT}}>{"\u20b9"}{t.sellPrice.toFixed(2)}</p>
                    </div>
                    <div style={{flex:1,textAlign:"right"}}>
                      <p style={{margin:0,fontSize:11,color:TEXT3,fontWeight:400}}>Gain/Loss</p>
                      <p style={{margin:"3px 0 0",fontSize:15,fontWeight:700,color:isW?GREEN_DARK:RED}}>{"\u20b9"}{f2(t.grossPnl)}</p>
                    </div>
                  </div>

                  {/* Fee row */}
                  <div style={{marginTop:10,paddingTop:10,borderTop:`1px solid ${GRAY3}`,display:"flex",justifyContent:"space-between"}}>
                    <span style={{fontSize:11,color:TEXT3}}>Fee: {"\u20b9"}{f2(t.fees)}</span>
                    <span style={{fontSize:11,fontWeight:600,color:isP(t.netPnl)?GREEN_DARK:RED}}>Net: {sgn(t.netPnl)}{"\u20b9"}{f2(t.netPnl)}</span>
                    <button onClick={(e)=>{e.stopPropagation();edit(t)}} style={{background:"none",border:"none",padding:0,cursor:"pointer",fontSize:11,color:TEXT3,textDecoration:"underline",opacity:0.5}}>Edit</button>
                  </div>
                </div>
              );
            })}
            </div>}

            {/* Show collapsed summary if not open */}
            {!isOpen && dt.length > 0 && (
              <div className="nj-collapsed-wrap">
                {dt.slice(0,2).map((t) => {
                  const isW = t.grossPnl > 0;
                  return (
                    <div key={t.id} onClick={()=>setExpandedDay(date)} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 0",borderBottom:`1px solid ${GRAY3}`,cursor:"pointer"}}>
                      <div style={{display:"flex",alignItems:"center",gap:10}}>
                        <div style={{width:32,height:32,borderRadius:16,background:NAVY,display:"flex",alignItems:"center",justifyContent:"center"}}>
                          <span style={{color:WHITE,fontSize:10,fontWeight:800}}>N50</span>
                        </div>
                        <div>
                          <span style={{fontSize:13,fontWeight:600,color:TEXT}}>NIFTY {"\u20b9"}{t.strike} {t.type==="CE"?"Call":"Put"}</span>
                          <div style={{display:"flex",alignItems:"center",gap:4,marginTop:2}}>
                            <span style={{fontSize:11,color:TEXT3}}>{t.qty} Qty</span>
                            <span style={{fontSize:11,fontWeight:600,color:isW?GREEN_DARK:RED}}>{isW?"\u25B2":"\u25BC"} {Math.abs(t.returnPct)}%</span>
                          </div>
                        </div>
                      </div>
                      <span style={{fontSize:14,fontWeight:700,color:isW?GREEN_DARK:RED}}>{"\u20b9"}{f2(t.grossPnl)}</span>
                    </div>
                  );
                })}
                {dt.length > 2 && (
                  <div onClick={()=>setExpandedDay(date)} style={{padding:"10px 0",textAlign:"center",cursor:"pointer"}}>
                    <span style={{fontSize:12,fontWeight:600,color:NAVY}}>View all {dt.length} trades {"\u203A"}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* ═══ BOTTOM SPACER ═══ */}
      <div style={{height:100}}/>

      {/* ═══ FAB ═══ */}
      <button className="nj-fab" onClick={()=>{reset();setShowForm(true)}} style={{position:"fixed",bottom:76,width:52,height:52,borderRadius:26,background:GREEN_DARK,color:WHITE,border:"none",cursor:"pointer",boxShadow:"0 4px 14px rgba(52,199,89,0.4)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:50}}>
        <svg width="22" height="22" viewBox="0 0 22 22"><path d="M11 5v12M5 11h12" stroke={WHITE} strokeWidth="2.5" strokeLinecap="round"/></svg>
      </button>

      {/* ═══ BOTTOM NAV ═══ */}
      <div className="nj-bottom-nav" style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",background:"rgba(255,255,255,0.95)",backdropFilter:"blur(20px)",WebkitBackdropFilter:"blur(20px)",borderTop:`1px solid ${GRAY3}`,display:"flex",zIndex:40,paddingBottom:"env(safe-area-inset-bottom,6px)"}}>
        {[
          {key:"daily",label:"Today",d:"M12 8v4l3 3M21 12a9 9 0 11-18 0 9 9 0 0118 0z"},
          {key:"monthly",label:"Monthly",d:"M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"},
          {key:"overall",label:"Overall",d:"M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6m6 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0h6m4 0v-4a2 2 0 00-2-2h-2a2 2 0 00-2 2v4m0 0h4"},
        ].map((tab)=>(
          <button key={tab.key} onClick={()=>setView(tab.key)} style={{flex:1,padding:"10px 0 6px",border:"none",cursor:"pointer",background:"transparent",display:"flex",flexDirection:"column",alignItems:"center",gap:2}}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={view===tab.key?NAVY:GRAY1} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={tab.d}/></svg>
            <span style={{fontSize:10,fontWeight:view===tab.key?600:400,color:view===tab.key?NAVY:GRAY1}}>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* ═══ CAPITAL EDIT ═══ */}
      {showCapEdit && (
        <div style={ov} onClick={()=>setShowCapEdit(false)}>
          <div style={ms} onClick={(e)=>e.stopPropagation()}>
            <div style={hd}/>
            <h3 style={{margin:"0 0 6px",fontSize:18,fontWeight:700,color:TEXT}}>Update Capital</h3>
            <p style={{margin:"0 0 16px",fontSize:13,color:TEXT3}}>Used to calculate your return %</p>
            <input type="number" style={inp} value={capInput} onChange={(e)=>setCapInput(e.target.value)} placeholder="50000" />
            <button onClick={()=>{const v=parseInt(capInput);if(v>0){saveCap(v);setShowCapEdit(false)}}} style={bt}>Save</button>
          </div>
        </div>
      )}

      {/* ═══ FORM ═══ */}
      {showForm && (
        <div style={ov} onClick={reset}>
          <div style={{...ms,maxWidth:480}} onClick={(e)=>e.stopPropagation()}>
            <div style={hd}/>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
              <h3 style={{margin:0,fontSize:18,fontWeight:700,color:TEXT}}>{editId?"Edit Trade":"Log Trade"}</h3>
              <button onClick={reset} style={{background:GRAY3,border:"none",width:32,height:32,borderRadius:16,color:TEXT3,fontSize:15,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>{"\u2715"}</button>
            </div>

            <input ref={fileRef} type="file" accept="image/*" style={{display:"none"}} onChange={handleFile}/>
            {screenshot ? (
              <div style={{position:"relative",marginBottom:16}}>
                <img src={screenshot} style={{width:"100%",borderRadius:12,maxHeight:140,objectFit:"cover"}} alt=""/>
                <button onClick={()=>setScreenshot(null)} style={{position:"absolute",top:6,right:6,width:26,height:26,borderRadius:13,background:"rgba(0,0,0,0.4)",color:WHITE,border:"none",cursor:"pointer",fontSize:11,display:"flex",alignItems:"center",justifyContent:"center"}}>{"\u2715"}</button>
              </div>
            ) : (
              <button onClick={()=>fileRef.current?.click()} style={{width:"100%",padding:"12px",border:`1.5px dashed ${GRAY2}`,borderRadius:12,background:GRAY3,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6,color:TEXT3,fontSize:13,fontWeight:500,marginBottom:16}}>
                📷 Attach screenshot
              </button>
            )}

            <div className="nj-modal-grid">
              <FI l="Date" t="date" v={form.date} s={(v)=>setForm({...form,date:v})} />
              <div style={{display:"flex",flexDirection:"column",gap:5}}>
                <label style={lb}>Type</label>
                <div style={{display:"flex",gap:8}}>
                  <button onClick={()=>setForm({...form,type:"CE"})} style={form.type==="CE"?{...tb,background:"#E8FAE8",borderColor:GREEN_DARK,color:GREEN_DARK}:tb}>Call</button>
                  <button onClick={()=>setForm({...form,type:"PE"})} style={form.type==="PE"?{...tb,background:"#FFE8E8",borderColor:RED,color:RED}:tb}>Put</button>
                </div>
              </div>
              <FI l="Strike" t="number" p="22800" v={form.strike} s={(v)=>setForm({...form,strike:v})} />
              <FI l="Quantity" t="number" p="65" v={form.qty} s={(v)=>setForm({...form,qty:v})} />
              <FI l="Buy Price" t="number" p="101.00" v={form.buyPrice} s={(v)=>setForm({...form,buyPrice:v})} st="0.05" />
              <FI l="Sell Price" t="number" p="115.00" v={form.sellPrice} s={(v)=>setForm({...form,sellPrice:v})} st="0.05" />
              <FI l="Actual Fees" t="number" p="Auto if blank" v={form.actualFees} s={(v)=>setForm({...form,actualFees:v})} st="0.01" />
              <FI l="Notes" t="text" p="Optional" v={form.notes} s={(v)=>setForm({...form,notes:v})} />
            </div>

            {/* Live preview */}
            {form.buyPrice && form.sellPrice && form.qty && (() => {
              const bp=parseFloat(form.buyPrice),sp=parseFloat(form.sellPrice),q=parseInt(form.qty);
              if (!bp||!sp||!q) return null;
              const gross=Math.round((sp-bp)*q*100)/100;
              const fees=form.actualFees?parseFloat(form.actualFees):estFees(bp,sp,q);
              const net=Math.round((gross-fees)*100)/100;
              const ret=capital>0?Math.round((net/capital)*10000)/100:0;
              return (
                <div style={{marginTop:16,background:NAVY,borderRadius:14,padding:"16px 18px",color:WHITE}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
                    <div>
                      <span style={{fontSize:11,color:"rgba(255,255,255,0.45)"}}>Net P&L</span>
                      <div style={{fontSize:24,fontWeight:700,color:isP(net)?GREEN:RED,marginTop:2}}>{sgn(net)}{"\u20b9"}{f2(net)}</div>
                    </div>
                    <div style={{textAlign:"right"}}>
                      <span style={{fontSize:11,color:"rgba(255,255,255,0.45)"}}>Return</span>
                      <div style={{fontSize:16,fontWeight:700,color:isP(ret)?GREEN:RED,marginTop:2}}>{sgn(ret)}{Math.abs(ret)}%</div>
                    </div>
                  </div>
                  <div style={{display:"flex",gap:14,marginTop:10,fontSize:12,color:"rgba(255,255,255,0.4)"}}>
                    <span>Gross: {sgn(gross)}{"\u20b9"}{f2(gross)}</span>
                    <span>Fees: {"\u20b9"}{f2(fees)}</span>
                  </div>
                </div>
              );
            })()}

            <button onClick={submit} style={{...bt,marginTop:18}}>{editId?"Update":"Save Trade"}</button>
          </div>
        </div>
      )}
    </div>
    </>
  );
}

function FI({l,t,p,v,s,st}) {
  return <div style={{display:"flex",flexDirection:"column",gap:5}}><label style={lb}>{l}</label><input type={t} step={st} style={inp} placeholder={p} value={v} onChange={(e)=>s(e.target.value)} /></div>;
}

const ov = {position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(27,36,68,0.3)",backdropFilter:"blur(8px)",WebkitBackdropFilter:"blur(8px)",display:"flex",justifyContent:"center",alignItems:"flex-end",zIndex:100};
const ms = {background:WHITE,borderRadius:"20px 20px 0 0",padding:"8px 22px 36px",width:"100%",maxWidth:420,maxHeight:"92vh",overflowY:"auto"};
const hd = {width:32,height:4,borderRadius:2,background:"#D1D1D6",margin:"4px auto 20px"};
const inp = {background:"#F2F2F7",border:"1px solid #E5E5EA",borderRadius:10,padding:"12px 14px",color:"#1C1C1E",fontSize:15,outline:"none",fontFamily:"inherit",width:"100%"};
const lb = {fontSize:12,color:"#8A8A8E",fontWeight:400};
const bt = {width:"100%",background:"#34C759",color:WHITE,border:"none",borderRadius:12,padding:"15px 0",fontSize:16,fontWeight:600,cursor:"pointer",marginTop:14};
const tb = {flex:1,background:"#F2F2F7",border:"1px solid #E5E5EA",borderRadius:10,padding:"10px 0",color:"#8A8A8E",fontSize:13,fontWeight:600,cursor:"pointer"};
