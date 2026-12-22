import { useState } from "react";
import { Input, Button } from "@chakra-ui/react";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";

// One screen for an owner with several clinics or branches: today's numbers side by side, with totals.
// The password is asked again (same rule as My clinics), and only clinics where this person is the administrator show numbers.
const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
const sum = (rows, key) => rows.reduce((t, c) => t + Number(c.today[key] || 0), 0);
const cell = { padding: "10px 12px", textAlign: "right", whiteSpace: "nowrap" };

export default function BranchOverview() {
  const { user, login } = useAuth();
  const [password, setPassword] = useState("");
  const [clinics, setClinics] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const show = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      setClinics((await api.post("/clinics/mine", { password })).data.clinics);
    } catch (err) {
      setError(err.response?.status === 401 ? "Wrong password." : "Could not load. Try again.");
    } finally { setBusy(false); }
  };

  const open = async (c) => {
    setBusy(true); setError("");
    const result = await login(user.email, password, c.hospital_id);
    if (result.success) window.location.assign("/dashboard");
    else { setError(result.error || "Could not open that branch."); setBusy(false); }
  };

  const shown = (clinics || []).filter((c) => c.today);

  return (
    <div style={{ maxWidth: 900, display: "grid", gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 26, fontWeight: 700 }}>Branch overview</h1>
        <p style={{ fontSize: 14, opacity: 0.75 }}>Today's numbers for every clinic and branch you manage.</p>
      </div>
      {!clinics ? (
        <form onSubmit={show} style={{ maxWidth: 380, display: "grid", gap: 8 }}>
          <label htmlFor="bo-pass" style={{ fontSize: 14 }}>Enter your password to see your branches.</label>
          <Input id="bo-pass" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <p role="alert" style={{ color: "#B42318", fontSize: 14 }}>{error}</p>}
          <Button type="submit" isLoading={busy} isDisabled={!password} alignSelf="start">Show branches</Button>
        </form>
      ) : !shown.length ? (
        <p>No numbers to show. Only clinics where you are the administrator appear here.</p>
      ) : (
        <div style={{ overflowX: "auto", border: "1px solid #E5E5E5", borderRadius: 14 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ textAlign: "right", borderBottom: "1px solid #E5E5E5" }}>
                <th style={{ ...cell, textAlign: "left" }}>Clinic or branch</th>
                <th style={cell}>Appointments today</th><th style={cell}>Visits today</th><th style={cell}>Collected today</th><th style={cell}>Collected this month</th><th style={cell} />
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.hospital_id} style={{ borderBottom: "1px solid #F0F0F0" }}>
                  <td style={{ ...cell, textAlign: "left", whiteSpace: "normal" }}><strong>{c.hospital_name}</strong>{c.is_branch ? <span style={{ marginLeft: 8, fontSize: 12 }}>(branch)</span> : null}{c.current ? <span style={{ marginLeft: 8, fontSize: 12 }}>(you are here)</span> : null}</td>
                  <td style={cell}>{c.today.appointments}</td><td style={cell}>{c.today.visits}</td><td style={cell}>{rupees(c.today.collected)}</td><td style={cell}>{rupees(c.today.month_collected)}</td>
                  <td style={cell}><Button size="sm" isDisabled={c.current} isLoading={busy} onClick={() => open(c)}>Open</Button></td>
                </tr>
              ))}
              <tr style={{ fontWeight: 700 }}>
                <td style={{ ...cell, textAlign: "left" }}>All together</td>
                <td style={cell}>{sum(shown, "appointments")}</td><td style={cell}>{sum(shown, "visits")}</td><td style={cell}>{rupees(sum(shown, "collected"))}</td><td style={cell}>{rupees(sum(shown, "month_collected"))}</td><td style={cell} />
              </tr>
            </tbody>
          </table>
        </div>
      )}
      {clinics && error && <p role="alert" style={{ color: "#B42318", fontSize: 14 }}>{error}</p>}
    </div>
  );
}
