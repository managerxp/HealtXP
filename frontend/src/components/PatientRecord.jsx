// "Past records": one patient's history in a side panel, the same from every desk.
import { useCallback, useEffect, useState } from "react";
import { Badge, Box, Button, Drawer, DrawerBody, DrawerCloseButton, DrawerContent, DrawerHeader, DrawerOverlay, Flex, Heading, Link, Spinner, Text, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";
import { API_ORIGIN } from "../utils/apiOrigin";

const day = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const list = (x) => (Array.isArray(x) ? x : []);

// voice notes need the sign-in token, so they are fetched and then played
export function VoiceNote({ load }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  if (src) return <audio controls autoPlay src={src} style={{ width: "100%", marginTop: 8 }} />;
  return (
    <button type="button" className="hxp-unstyled" style={{ marginTop: 8, fontWeight: 600, textDecoration: "underline" }}
      onClick={() => load().then((r) => setSrc(URL.createObjectURL(r.data))).catch(() => setFailed(true))}>
      {failed ? "Could not play. Try again" : "▶ Play doctor's voice note"}
    </button>
  );
}

const Section = ({ title, empty, children }) => (
  <Box mb={5}>
    <Heading size="sm" mb={2}>{title}</Heading>
    {children.length ? children : <Text fontSize="14px" color="gray.500">{empty}</Text>}
  </Box>
);
const Card = (props) => <Box border="1px solid var(--hx-line-soft)" borderRadius="10px" p={3} mb={2} bg="white" fontSize="14px" {...props} />;

// where the latest visit has reached
const steps = (r) => {
  const v = r.visits[0];
  if (!v) return [];
  const mine = (x) => x.visit_id === v.visit_id;
  const bills = r.bills.filter(mine), tests = r.tests.filter(mine);
  const seen = r.prescriptions.some(mine) || tests.length > 0 || !!v.diagnosis;
  return [
    ["Registered", true],
    ["Seen by doctor", seen],
    bills.length ? ["Paid", bills.every((b) => b.is_paid)] : null,
    tests.length ? ["Lab done", tests.every((t) => /complet|report/i.test(t.status))] : null,
  ].filter(Boolean);
};

export default function PatientRecord({ patientId, label = "Past records", ...button }) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [r, setRecord] = useState(null);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(null);
  const toast = useToast();

  const load = useCallback(() => api.get(`/patient-record/${patientId}`)
    .then(({ data }) => { setRecord(data); setError(""); })
    .catch((e) => setError(e.response?.data?.message || "Could not open the record")), [patientId]);
  useEffect(() => { setRecord(null); if (isOpen) load(); }, [isOpen, load]);

  const pay = async (bill, mode, name) => {
    if (!window.confirm(`Record ${rupees(bill.amount)} received by ${name} for bill ${bill.invoice_number}?`)) return;
    setPaying(bill.invoice_id);
    try {
      await api.post("/invoice-payments", { invoice_id: bill.invoice_id, amount: bill.amount, payment_mode: mode });
      toast({ title: `${rupees(bill.amount)} received`, status: "success" });
      await load();
    } catch (e) {
      toast({ title: e.response?.data?.message || "Payment not recorded", status: "error" });
    } finally { setPaying(null); }
  };

  if (!patientId) return null;
  const due = r ? r.bills.filter((b) => !b.is_paid).reduce((s, b) => s + b.amount, 0) : 0;
  return (
    <>
      <Button size="sm" variant="outline" {...button} onClick={(e) => { e.stopPropagation(); onOpen(); }}>{label}</Button>
      <Drawer isOpen={isOpen} onClose={onClose} size="md">
        <DrawerOverlay />
        {/* clicks in the panel must not reach the row that holds the button */}
        <DrawerContent bg="#F6F6F7" onClick={(e) => e.stopPropagation()}>
          <DrawerCloseButton />
          <DrawerHeader bg="white">
            {r?.patient.name || "Patient record"}
            {r && <Text fontSize="13px" fontWeight="500" color="gray.500">{[r.patient.umr_no, r.patient.age && `${r.patient.age} yrs`, r.patient.gender, r.patient.blood_group].filter(Boolean).join(" · ")}</Text>}
            {r?.patient.allergies && <Badge colorScheme="red" mt={1}>Allergy: {r.patient.allergies}</Badge>}
          </DrawerHeader>
          <DrawerBody>
            {error ? <Text color="red.500">{error}</Text> : !r ? <Spinner /> : (
              <>
                {r.visits[0] && (
                  <Card>
                    <Text fontWeight="700" mb={1}>Latest visit, {day(r.visits[0].visit_date)}</Text>
                    <Flex wrap="wrap" gap={2}>{steps(r).map(([name, done]) => <Badge key={name} colorScheme={done ? "green" : "orange"}>{done ? "✓ " : ""}{name}</Badge>)}</Flex>
                    <Text mt={2} fontWeight="700" color={due ? "orange.600" : "green.600"}>{due ? `${rupees(due)} to collect` : "Nothing to collect"}</Text>
                  </Card>
                )}

                <Section title="Prescriptions" empty="No prescriptions yet.">
                  {r.prescriptions.map((p) => (
                    <Card key={p.prescription_id}>
                      <Text fontWeight="700">{day(p.prescription_date)}{p.doctor ? ` · Dr ${p.doctor}` : ""}</Text>
                      {list(p.medicine).map((m, i) => <Text key={i} mt={1}><b>{m.drug_name}</b> {m.dosage} {[m.frequency, m.duration && `${m.duration} days`, m.food_timing].filter(Boolean).join(", ")}</Text>)}
                      {list(p.investigations).length > 0 && <Text mt={1}>Tests: {p.investigations.map((t) => t.order_name).join(", ")}</Text>}
                      {p.instructions && <Text mt={1}>Advice: {p.instructions}</Text>}
                      {p.follow_up_date && <Text mt={1}>Come back on {day(p.follow_up_date)}</Text>}
                      {p.has_voice && <VoiceNote load={() => api.get(`/patient-record/voice/${p.prescription_id}`, { responseType: "blob" })} />}
                    </Card>
                  ))}
                </Section>

                <Section title="Bills" empty="No bills yet.">
                  {r.bills.map((b) => (
                    <Card key={b.invoice_id}>
                      <Flex justify="space-between" gap={2}>
                        <Box><Text fontWeight="700">{rupees(b.amount)}</Text><Text color="gray.600">{b.items || b.invoice_number} · {day(b.invoice_date)}</Text></Box>
                        <Badge alignSelf="flex-start" colorScheme={b.is_paid ? "green" : "orange"}>{b.is_paid ? "Paid" : "Not paid"}</Badge>
                      </Flex>
                      {!b.is_paid && r.can_take_payment && (
                        <Flex gap={2} mt={2} align="center" wrap="wrap">
                          <Text>Received by</Text>
                          {[["cash", "Cash"], ["upi", "UPI"], ["card", "Card"]].map(([mode, name]) => <Button key={mode} size="xs" colorScheme="green" isLoading={paying === b.invoice_id} onClick={() => pay(b, mode, name)}>{name}</Button>)}
                        </Flex>
                      )}
                    </Card>
                  ))}
                </Section>

                <Section title="Lab tests and reports" empty="No lab tests yet.">
                  {[
                    ...r.reports.map((x) => (
                      <Card key={`r${x.report_id}`}>
                        <b>{x.test_name}</b> · {day(x.reported_at)}{" "}
                        {x.report_file_url ? <Link href={`${API_ORIGIN}/${x.report_file_url.replace(/^\/+/, "")}`} isExternal textDecoration="underline" ml={2}>Open report</Link> : " · report ready"}
                      </Card>
                    )),
                    ...r.tests.filter((t) => !/complet|report/i.test(t.status)).map((t) => (
                      <Card key={`o${t.order_id}`}><b>{t.test_name}</b> · {day(t.created_at)} · {t.paid ? String(t.status).replace(/_/g, " ") : "waiting for payment"}</Card>
                    )),
                  ]}
                </Section>

                <Section title="Visits" empty="No visits yet.">
                  {r.visits.map((v) => (
                    <Card key={v.visit_id}><b>{day(v.visit_date)}</b>{v.complaint ? ` · ${v.complaint}` : ""}{v.diagnosis ? <Text>Diagnosis: {v.diagnosis}</Text> : null}</Card>
                  ))}
                </Section>
              </>
            )}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
}

// The doctor speaks to the patient; onChange gets the recording (or null).
export function VoiceRecorder({ value, onChange }) {
  const [recorder, setRecorder] = useState(null);
  const [url, setUrl] = useState("");
  const toast = useToast();
  useEffect(() => {
    const u = value ? URL.createObjectURL(value) : "";
    setUrl(u);
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [value]);
  useEffect(() => () => { if (recorder?.state === "recording") recorder.stop(); }, [recorder]);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const next = new MediaRecorder(stream);
      const parts = [];
      next.ondataavailable = (e) => parts.push(e.data);
      next.onstop = () => { stream.getTracks().forEach((t) => t.stop()); onChange(new Blob(parts, { type: next.mimeType })); setRecorder(null); };
      next.start();
      setRecorder(next);
    } catch {
      toast({ title: "The microphone is not available", description: "Allow the microphone for this site, then try again.", status: "warning" });
    }
  };

  return (
    <Flex gap={3} align="center" wrap="wrap">
      {recorder
        ? <Button size="sm" colorScheme="red" onClick={() => recorder.stop()}>■ Stop recording</Button>
        : <Button size="sm" variant="outline" onClick={start}>● {value ? "Record again" : "Record voice note"}</Button>}
      {value && !recorder && <><audio controls src={url} style={{ height: 36 }} /><Button size="sm" variant="ghost" onClick={() => onChange(null)}>Remove</Button></>}
      <Text fontSize="13px" color="gray.500">The patient hears it in their login. Press Save to send it.</Text>
    </Flex>
  );
}
