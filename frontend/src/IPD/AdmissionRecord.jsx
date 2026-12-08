import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Activity, ArrowLeftRight, BedDouble, ClipboardList, History, UserRound } from "lucide-react";
import { useToast } from "@chakra-ui/react";
import { useAuth } from "../context/AuthContext";
import { api } from "../utils/api";
import "./admission-record.css";

function date(value, withTime = true) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleString(undefined, withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" });
}

function Fields({ entries }) {
  return <dl className="ir-fields">{entries.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value || value === 0 ? value : "—"}</dd></div>
  )}</dl>;
}

function Card({ title, icon: Icon, action, children }) {
  return <section className="ir-card"><header><Icon size={18}/><h2>{title}</h2>{action}</header>{children}</section>;
}

function Timeline({ events }) {
  return <ol className="ir-timeline">{events.map(event =>
    <li key={event.key}><strong>{event.title}</strong>{event.detail && <p>{event.detail}</p>}<small>{date(event.time) || "Time unavailable"}</small></li>
  )}</ol>;
}

function TransferForm({ admission, hospitalId, overview, onSuccess }) {
  const { user } = useAuth();
  const [beds, setBeds] = useState(null);
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setBeds(null); setTarget("");
    api.get("/ipd/bed-chart", { params: { hospital_id: hospitalId, status: "Available" }, signal: controller.signal })
      .then(({data}) => {
        if (!data.success || !Array.isArray(data.data?.beds)) throw Error();
        setBeds(data.data.beds.filter(b => b.status === "Available" && String(b.bed_id) !== String(admission.bed_id)));
      }).catch(() => { if (!controller.signal.aborted) { setError("Could not load available beds."); setBeds([]); } });
    return () => controller.abort();
  }, [hospitalId, admission.bed_id, attempt]);

  async function submit(e) {
    e.preventDefault();
    if (!target || pending.current) return;
    pending.current = true; setSaving(true); setError("");
    try {
      const {data} = await api.post("/ipd/transfer-bed", {
        hospital_id: hospitalId, admission_id: admission.admission_id, new_bed_id: target,
        requested_by: user.employee_id || user.id, transfer_reason: reason.trim() || "Bed transfer requested",
      });
      if (!data.success) throw Error(data.message || "Transfer failed.");
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.message || err.message);
      retry(n => n + 1);
    } finally { pending.current = false; setSaving(false); }
  }

  return <Card title="Transfer details" icon={ArrowLeftRight}><form className="ir-form" onSubmit={submit}>
    <label>Destination bed<select required value={target} disabled={!beds?.length || saving} onChange={e => setTarget(e.target.value)}>
      <option value="">{!beds ? "Loading beds…" : beds.length ? "Choose an available bed" : "No available beds"}</option>
      {beds?.map(b => <option key={b.bed_id} value={b.bed_id}>{[b.bed_number ? "Bed " + b.bed_number : "Bed #" + b.bed_id,b.ward_name,b.room_name,b.floor_name,b.building_name].filter(Boolean).join(" · ")}</option>)}
    </select></label>
    <label>Transfer reason (optional)<input value={reason} disabled={saving} onChange={e => setReason(e.target.value)}/></label>
    {error && <p role="alert">{error}</p>}
    {beds?.length === 0 && <button type="button" onClick={() => {setError("");retry(n => n+1);}}>Refresh available beds</button>}
    <footer><Link to={overview}>Cancel</Link><button disabled={!target || saving}>{saving ? "Transferring…" : "Confirm bed transfer"}</button></footer>
  </form></Card>;
}

export default function AdmissionRecord({ admissionId, hospitalId }) {
  const [params] = useSearchParams();
  const view = params.get("view");
  const navigate = useNavigate();
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [revision, refresh] = useState(0);
  const overview = "/ipd/patients?admission=" + encodeURIComponent(admissionId);

  useEffect(() => {
    const controller = new AbortController();
    setProfile(null); setError("");
    api.get("/ipd/patient/" + encodeURIComponent(admissionId), { params: {hospital_id: hospitalId}, signal: controller.signal })
      .then(({data}) => {
        if (!data.success || !data.data?.admission) throw Error("Admission not found.");
        setProfile(data.data);
      }).catch(err => {if (!controller.signal.aborted) setError(err.response?.data?.message || err.message);});
    return () => controller.abort();
  }, [hospitalId, admissionId, revision]);

  const census = <Link to="/ipd/patients">Admitted patients</Link>;
  if (!profile) return <section className="ir-page">{census}<div className="ir-card" role={error ? "alert" : "status"}>{error || "Loading admission…"} {error && <button onClick={() => refresh(n=>n+1)}>Retry</button>}</div></section>;
  const a = profile.admission;
  const name = [a.first_name,a.last_name].filter(Boolean).join(" ") || "Patient";
  const admitted = a.status === "admitted" && !a.discharge_time;
  const events = [{key:"admission",title:"Admission recorded",time:a.admission_time,detail:a.admission_type}];
  for (const t of profile.bed_transfers || []) {
    if (String(t.admission_id) !== String(a.admission_id)) continue;
    events.push({key:"transfer-"+t.transfer_id,title:"Bed transferred",time:t.transferred_at,
      detail:[`Bed ${t.from_bed_number || t.from_bed_id} → ${t.to_bed_number || t.to_bed_id}`,t.transfer_reason,t.requested_by_name?.trim()].filter(Boolean).join(" · ")});
  }
  if (a.discharge_time) events.push({key:"discharge",title:"Discharged",time:a.discharge_time,detail:a.discharge_reason});
  events.sort((x,y)=>new Date(y.time)-new Date(x.time));
  const location = [a.room_name,a.ward_name,a.floor_name,a.building_name].filter(Boolean).join(" · ");
  const currentBed = <Card title={admitted ? "Current bed" : "Bed assignment"} icon={BedDouble}>
    <div className="ir-bed"><strong>{a.bed_number || (a.bed_id ? "#"+a.bed_id : "Unassigned")}</strong><div>{a.bed_type}<small>{location || "Location unavailable"}</small></div></div>
    {a.bed_status && <p className="ir-muted">Bed status · {a.bed_status}</p>}</Card>;
  const tabs = [["Overview",overview],["Stay history",overview+"&view=history"]];
  if (view==="transfer") tabs.push(["Bed transfer",overview+"&view=transfer"]);
  const active = view==="history" ? "Stay history" : view==="transfer" ? "Bed transfer" : "Overview";

  return <div className="ir-layout"><nav className="ir-rail" aria-label="Inpatient record navigation"><b>Inpatient care</b>{census}<Link to={overview} aria-current="true">Admission record</Link></nav><section className="ir-page"><nav className="ir-crumb" aria-label="Breadcrumb">Inpatient care <span>/</span> {census} <span>/</span> {a.admission_number || "#"+a.admission_id}</nav>
    <header className="ir-hero"><div className="ir-identity"><div className="ir-avatar" aria-hidden="true">{[a.first_name,a.last_name].map(v=>v?.[0]).join("") || "—"}</div>
      <div><h1>{name}</h1><p>{[a.umr_no,a.age!=null && a.age!=="" ? a.age+" years" : null,a.gender].filter(Boolean).join(" · ")}</p></div>
      <div className="ir-actions"><span className="ir-status">{a.status || "Status unavailable"}</span>
      {admitted && view!=="transfer" && <Link to={overview+"&view=transfer"}><ArrowLeftRight size={16}/>Transfer bed</Link>}</div></div>
      <Fields entries={[["Admission number",a.admission_number || "#"+a.admission_id],["Admitted on",date(a.admission_time)],["Department",a.department_name],["Attending consultant",a.doctor_name?.trim()]]}/></header>
    <nav className="ir-tabs" aria-label="Admission sections">{tabs.map(([label,url])=><Link to={url} key={label} aria-current={active===label?"page":undefined}>{label}</Link>)}<Link className="ir-chart" to={"/ipd/patient/"+a.admission_id}>Clinical chart ↗</Link></nav>
    {active==="Bed transfer" ? <div className="ir-grid">{admitted ? <TransferForm admission={a} hospitalId={hospitalId} overview={overview} onSuccess={()=>{
      toast({title:"Bed transfer recorded",status:"success"});refresh(n=>n+1);navigate(overview,{replace:true});
    }}/> : <div className="ir-card">This admission is closed.</div>}{currentBed}</div>
    : active==="Stay history" ? <Card title="Stay history" icon={History}><Timeline events={events}/></Card>
    : <div className="ir-grid"><div className="ir-stack"><Card title="Admission details" icon={ClipboardList}><Fields entries={[
      ["Admission type",a.admission_type],["Length of stay",a.length_of_stay_days!=null?a.length_of_stay_days+" days":null],["Admission reason",a.admission_reason],["Diagnosis",a.diagnosis],
      ...(a.doctor_specialization?[["Specialization",a.doctor_specialization]]:[]),...(a.notes?[["Clinical notes",a.notes]]:[]),
      ...(a.discharge_time?[["Discharged on",date(a.discharge_time)],["Discharge reason",a.discharge_reason],["Condition at discharge",a.discharge_condition]]:[])
    ]}/></Card><Card title="Patient information" icon={UserRound}><Fields entries={[["Date of birth",date(a.date_of_birth,false)],["Blood group",a.blood_group],["Primary phone",a.phone_number],["Emergency contact",a.attender_ph_no || a.emergency_contact_no],["Attender",a.attender_name],["Allergies",a.allergies],...(a.email_id?[["Email",a.email_id]]:[]),...(a.address_line1?[["Address",[a.address_line1,a.city,a.state].filter(Boolean).join(", ")]]:[])]}/></Card></div>
    <div className="ir-stack">{currentBed}<Card title="Recent activity" icon={Activity} action={<Link to={overview+"&view=history"}>View history →</Link>}><Timeline events={events.slice(0,3)}/></Card></div></div>}
  </section></div>;
}
