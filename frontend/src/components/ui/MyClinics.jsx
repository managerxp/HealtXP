import { useState } from "react";
import { Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalCloseButton, Input, Button } from "@chakra-ui/react";
import { api } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";

// For people who work at, or own, several clinics: type the password once, see every clinic with today's numbers, open one.
const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export default function MyClinics({ isOpen, onClose }) {
  const { user, login } = useAuth();
  const [password, setPassword] = useState("");
  const [clinics, setClinics] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const close = () => { setPassword(""); setClinics(null); setError(""); onClose(); };

  const show = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      setClinics((await api.post("/clinics/mine", { password })).data.clinics);
    } catch (err) {
      setError(err.response?.status === 401 ? "Wrong password." : "Could not load your clinics. Try again.");
    } finally { setBusy(false); }
  };

  const open = async (clinic) => {
    setBusy(true); setError("");
    const result = await login(user.email, password, clinic.hospital_id);
    if (result.success) window.location.assign("/dashboard");
    else { setError(result.error || "Could not open that clinic."); setBusy(false); }
  };

  return (
    <Modal isOpen={isOpen} onClose={close} isCentered size="lg">
      <ModalOverlay />
      <ModalContent borderRadius="18px">
        <ModalHeader>My clinics</ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={6}>
          {!clinics ? (
            <form onSubmit={show}>
              <p style={{ marginBottom: 10, fontSize: 14 }}>Enter your password to see every clinic you work at.</p>
              <Input type="password" autoFocus autoComplete="current-password" placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} />
              {error && <p role="alert" style={{ color: "#B42318", marginTop: 8, fontSize: 14 }}>{error}</p>}
              <Button type="submit" mt={4} isLoading={busy} isDisabled={!password}>Show my clinics</Button>
            </form>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {clinics.length === 1 && <p style={{ fontSize: 14 }}>This email is used at one clinic only.</p>}
              {clinics.map((c) => (
                <div key={c.hospital_id} style={{ border: "1px solid #E5E5E5", borderRadius: 14, padding: 14, display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                  <div>
                    <strong>{c.hospital_name}</strong>{c.current ? <span style={{ marginLeft: 8, fontSize: 12 }}>(you are here)</span> : null}
                    <div style={{ fontSize: 13, opacity: 0.75, textTransform: "capitalize" }}>{c.role}</div>
                    {c.today && <div style={{ fontSize: 13, marginTop: 4 }}>Today: {c.today.appointments} appointments · {c.today.visits} visits · {rupees(c.today.collected)} collected</div>}
                  </div>
                  <Button size="sm" isDisabled={c.current} isLoading={busy} onClick={() => open(c)}>Open</Button>
                </div>
              ))}
              {error && <p role="alert" style={{ color: "#B42318", fontSize: 14 }}>{error}</p>}
            </div>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
