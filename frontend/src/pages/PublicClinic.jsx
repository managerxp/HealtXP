import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { API_ORIGIN } from "../utils/apiOrigin";
import SlotPicker from "../components/SlotPicker";
import "./PatientPortal.css";

const API = import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_BASE_URL || API_ORIGIN}/api`;

// A clinic's public page: who you can see, what it costs, when. Booking itself needs the WhatsApp code sign-in.
export default function PublicClinic() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [clinic, setClinic] = useState(undefined);
  const [open, setOpen] = useState(null);
  const [slots, setSlots] = useState(null);

  useEffect(() => { axios.get(`${API}/public-clinic/${id}`).then((r) => setClinic(r.data.data)).catch(() => setClinic(null)); }, [id]);
  const pick = (doctor) => {
    setOpen(doctor); setSlots(null);
    axios.get(`${API}/public-clinic/${id}/slots?doctor=${doctor}`).then((r) => setSlots(r.data.data)).catch(() => setSlots([]));
  };
  const book = (doctor, slot) => {
    sessionStorage.setItem("patientWants", JSON.stringify({ hospital: Number(id), doctor, date: slot.date, time: slot.time, slot_id: slot.slot_id }));
    navigate(`/patient-login?h=${id}`);
  };

  if (clinic === undefined) return <main className="pp-page"><div className="pp-card"><p className="pp-empty">Loading…</p></div></main>;
  if (!clinic) return <main className="pp-page"><div className="pp-card"><h1 className="pp-title">Online booking is not available</h1><p className="pp-sub">Please call the clinic to book.</p></div></main>;
  const tel = String(clinic.contact_number || "").replace(/[^\d+]/g, "");
  const wa = tel.replace(/\D/g, "").slice(-10);
  return (
    <main className="pp-page">
      <div className="pp-card pp-wide">
        <h1 className="pp-title">{clinic.hospital_name}</h1>
        {clinic.address && <p className="pp-sub">{clinic.address}</p>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20 }}>
          {tel && <a className="pp-open" href={`tel:${tel}`}>Call {clinic.contact_number}</a>}
          {wa.length === 10 && <a className="pp-open" href={`https://wa.me/91${wa}`} target="_blank" rel="noreferrer">WhatsApp</a>}
          <a className="pp-open" href={`/patient-login?h=${id}`}>My reports and bookings</a>
        </div>
        {clinic.first_visit_fee > 0 && <p className="pp-sub">New patients also pay a first-visit fee of ₹{clinic.first_visit_fee} at the clinic.</p>}
        {!clinic.doctors.length ? <p className="pp-empty">No doctors are listed yet.</p> : (
          <ul className="pp-list">
            {clinic.doctors.map((d) => (
              <li key={d.id} className="pp-item" style={{ display: "block" }}>
                <div className="pp-row">
                  <div><strong>Dr {d.name}</strong><span>{[[d.specialization, d.qualification].filter(Boolean).join(", "), d.fee != null && `Consultation ₹${d.fee}`].filter(Boolean).join(" · ")}</span></div>
                  <button type="button" className="pp-open" aria-expanded={open === d.id} onClick={() => (open === d.id ? setOpen(null) : pick(d.id))}>{open === d.id ? "Close" : "See times"}</button>
                </div>
                {open === d.id && <div style={{ marginTop: 12 }}><SlotPicker slots={slots} onPick={(s) => book(d.id, s)} /></div>}
              </li>
            ))}
          </ul>
        )}
        <p className="pp-note">You pay at the clinic. <a href="/privacy" target="_blank" rel="noreferrer">How your details are used</a></p>
      </div>
    </main>
  );
}
