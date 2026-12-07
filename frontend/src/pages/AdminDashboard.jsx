import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Building2, CircleCheck, Globe2, PauseCircle, Plus, RefreshCw, Activity } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AdminLayout from "../components/ui/Layout/AdminLayout";

const api = import.meta.env.VITE_API_URL || ((import.meta.env.VITE_API_BASE_URL || "http://localhost:6100") + "/api");

export default function AdminDashboard() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(true);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setBusy(true);
    fetch(api + "/hospital-info", { signal: controller.signal })
      .then(async res => {
        if (!res.ok) throw Error();
        const result = await res.json();
        if (!Array.isArray(result.data)) throw Error();
        setRows(result.data);
      }).catch(err => { if (err.name !== "AbortError") setError("Hospital data could not be loaded."); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [attempt]);
  const hospitals = rows || [];
  const active = hospitals.filter(h => h.is_active).length;
  const countries = new Map();
  for (const h of hospitals) if (h.country_name) countries.set(h.country_name, (countries.get(h.country_name) || 0) + 1);
  const coverage = [...countries].sort((a,b) => b[1]-a[1]).slice(0,5);
  const share = hospitals.length ? Math.round(100 * active / hospitals.length) : 0;
  const recent = [...hospitals].sort((a,b) => b.hospital_id-a.hospital_id).slice(0,5);
  return <AdminLayout><section className="ws-overview">
    <header className="ws-welcome">
      <div><div className="ws-crumb">Administration <span>/</span> <b>Network overview</b></div>
      <h1>Welcome, {user?.name || "Administrator"}</h1>
      <p>{user?.role || "Super admin"} <span>&middot;</span> {new Intl.DateTimeFormat(undefined,{weekday:"long", month:"long",day:"numeric",year:"numeric"}).format(new Date())}</p></div>
      <div className="ws-actions"><button className="ws-secondary" disabled={busy} onClick={() => retry(n => n + 1)}><RefreshCw size={16}/>{busy ? "Refreshing" : "Refresh"}</button>
      <Link className="ws-primary" to="/hospital-info?action=register"><Plus size={16}/>Register hospital</Link></div>
    </header>
    {error ? <div role="alert" className="ws-panel">{error} <button onClick={() => retry(attempt+1)}>Retry</button></div>
    : !rows ? <div role="status" className="ws-panel">Loading hospital network…</div> : <>
    <div className="ws-metrics">{[
      [Building2,"Registered hospitals",hospitals.length,"blue","Hospital directory","/hospital-info"],
      [CircleCheck,"Active hospitals",active,"green","View active hospitals","/hospital-info?status=active"],
      [PauseCircle,"Inactive hospitals",hospitals.length-active,"orange","Review inactive","/hospital-info?status=inactive"],
      [Globe2,"Countries served",countries.size,"purple","Country settings","/country-currency"]
    ].map(([Icon,label,value,tone,action,path]) => <article className="ws-metric" key={label}>
      <div><p>{label}</p><strong>{value}</strong></div><span className={"ws-icon "+tone}><Icon size={20}/></span>
      <Link to={path}>{action}<ArrowUpRight size={15}/></Link></article>)}</div>
    <div className="ws-charts"><article className="ws-panel"><h2 className="ws-section-heading"><Activity size={18}/>Hospital activation</h2><div className="ws-activation">
      <div className="ws-ring" style={{"--share":share+"%"}}><strong>{share}%</strong></div>
      <div><p><i className="ws-dot"/>Active <b>{active}</b></p><p><i className="ws-dot muted"/>Inactive <b>{hospitals.length-active}</b></p></div>
    </div></article><article className="ws-panel"><h2 className="ws-section-heading"><Globe2 size={18}/>Hospitals by country</h2>{coverage.length ? coverage.map(([name,count]) => <div className="ws-bar-row" key={name}><div>{name}<b>{count}</b></div><progress value={count} max={hospitals.length}/></div>) : <p className="ws-empty">Country coverage appears when hospitals are registered.</p>}</article></div>
    <article className="ws-panel"><div className="ws-title compact"><h2>Latest registrations</h2><Link to="/hospital-info">View directory <ArrowUpRight size={15}/></Link></div>
      {recent.length ? <div className="ws-scroll"><table className="ws-table"><thead><tr>{["Hospital","Code","Country","Status"].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{recent.map(h=><tr key={h.hospital_id}><td>{h.hospital_name}</td><td>{h.hospital_code || "—"}</td><td>{h.country_name || "—"}</td><td><span className={h.is_active?"ws-status active":"ws-status"}>{h.is_active?"Active":"Inactive"}</span></td></tr>)}</tbody></table></div> : <p className="ws-empty">No hospitals registered yet.</p>}
    </article></>}
  </section></AdminLayout>;
}
