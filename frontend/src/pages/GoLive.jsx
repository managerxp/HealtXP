import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Box, Button, Heading, Text, Progress, Badge, HStack, VStack, Alert, AlertIcon, Table, Thead, Tbody, Tr, Th, Td, SimpleGrid, Input, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

// each doctor's consultation fee and the clinic's first-visit fee, in one place
function Fees({ onSaved }) {
  const [data, setData] = useState(null), [fees, setFees] = useState({}), [first, setFirst] = useState(""), [busy, setBusy] = useState(false);
  const toast = useToast();
  const fill = (d) => { setData(d); setFees(Object.fromEntries(d.doctors.map((x) => [x.id, x.fee ?? ""]))); };
  useEffect(() => { api.get("/go-live/fees").then((r) => { fill(r.data); setFirst(r.data.firstVisitFee || ""); }).catch(() => {}); }, []);
  const save = async () => {
    setBusy(true);
    try {
      const r = await api.put("/go-live/fees", { firstVisitFee: first === "" ? 0 : first, doctors: data.doctors.map((d) => ({ id: d.id, fee: fees[d.id] })) });
      fill(r.data); onSaved(); toast({ status: "success", title: "Fees saved" });
    } catch (e) { toast({ status: "error", title: e.response?.data?.message || "Could not save the fees." }); }
    setBusy(false);
  };
  if (!data) return null;
  return (
    <Box mb={8}>
      <Heading size="sm" mb={1}>Consultation fees</Heading>
      <Text fontSize="sm" color="gray.600" mb={3}>What each doctor charges for a consultation, and what a new patient pays once on the first visit.</Text>
      {!data.doctors.length ? <Alert status="info" borderRadius="md"><AlertIcon />Add your doctors first, then set their fees here.</Alert> : (
        <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Doctor</Th><Th>Speciality</Th><Th>Fee (₹)</Th></Tr></Thead><Tbody>
          {data.doctors.map((d) => <Tr key={d.id}><Td>Dr {d.name}</Td><Td>{d.specialization || "Not set"}</Td>
            <Td><Input size="sm" w="120px" type="number" min="1" aria-label={`Fee for Dr ${d.name}`} value={fees[d.id] ?? ""} onChange={(e) => setFees({ ...fees, [d.id]: e.target.value })} /></Td></Tr>)}
        </Tbody></Table></Box>
      )}
      <HStack mt={3} flexWrap="wrap">
        <Text fontSize="sm">First-visit fee (₹)</Text>
        <Input size="sm" w="120px" type="number" min="0" aria-label="First-visit fee" placeholder="0" value={first} onChange={(e) => setFirst(e.target.value)} />
        <Button size="sm" colorScheme="blue" isLoading={busy} onClick={save}>Save fees</Button>
      </HStack>
    </Box>
  );
}

// shown to patients as a button after they give feedback
function ReviewLink({ onSaved }) {
  const [url, setUrl] = useState(""), [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => { api.get("/go-live/review-link").then((r) => setUrl(r.data.url)).catch(() => {}); }, []);
  const save = async () => {
    setBusy(true);
    try {
      await api.put("/go-live/review-link", { url });
      onSaved(); toast({ status: "success", title: url.trim() ? "Review link saved" : "Review link removed" });
    } catch (e) { toast({ status: "error", title: e.response?.data?.message || "Could not save the link." }); }
    setBusy(false);
  };
  return (
    <Box mb={8}>
      <Heading size="sm" mb={1}>Google review link</Heading>
      <Text fontSize="sm" color="gray.600" mb={3}>In your Google Business Profile, press "Ask for reviews" and copy the link here. Patients see it after they send their feedback.</Text>
      <HStack flexWrap="wrap">
        <Input size="sm" maxW="420px" bg="white" type="url" aria-label="Google review link" placeholder="https://g.page/r/your-clinic/review" value={url} onChange={(e) => setUrl(e.target.value)} />
        <Button size="sm" colorScheme="blue" isLoading={busy} onClick={save}>Save link</Button>
      </HStack>
    </Box>
  );
}

// Go-live kit: what is still missing before opening day, bring in old patients from a spreadsheet, first-day guides per role.
const GUIDES = [
  { role: "Reception", steps: ["Open Patients and search by name or phone before registering anyone: avoid double entries.", "New patient: Patient Registration. Fill name, phone and age, then save.", "OPD → Check-in: pick the patient and the doctor. A token number is printed.", "Tell the patient to watch the waiting-room screen for their token.", "Billing: make the bill, take the payment, print the receipt."] },
  { role: "Nurse", steps: ["OPD → Triage & Vitals shows patients waiting for the nurse, in token order.", "Open the patient, record weight, blood pressure, pulse, temperature, then save.", "The patient moves on to the doctor's queue by itself.", "OPD → Waiting Room TV: press Call to put a token on the screen."] },
  { role: "Doctor", steps: ["OPD → Examine lists your waiting patients.", "Open a patient: see vitals and history, write findings and diagnosis.", "Prescriptions: add medicines. Red or yellow boxes warn about allergies and medicines that should not be mixed.", "Order lab tests from the same screen if needed, then finish the visit."] },
  { role: "Pharmacy", steps: ["Pharmacy shows prescriptions waiting to be given.", "Open one, check stock, and issue the medicines.", "Take payment and print the bill."] },
  { role: "Billing and accounts", steps: ["Billing lists every bill, paid and unpaid.", "Unpaid bill: open it and press Payment link to send the patient a link to pay by UPI or card, or take cash at the desk.", "Insurance patients: use Insurance → Claims to raise the claim from the bill.", "At the end of the day check the day's collection against the cash in hand."] },
  { role: "Admin", steps: ["Keep this checklist green before opening day.", "Employees: add each person with their own login and role. Nobody shares a login.", "Settings → Two-step login: turn it on for your own account first.", "Account menu → Safety and legal registers: staff report incidents here; you close each with the action taken."] },
];

export default function GoLive() {
  const [cl, setCl] = useState(null), [file, setFile] = useState(null), [prev, setPrev] = useState(null), [busy, setBusy] = useState(false), [done, setDone] = useState(null), [err, setErr] = useState("");
  const input = useRef(null), toast = useToast();
  const load = () => api.get("/go-live/checklist").then((r) => setCl(r.data)).catch(() => setErr("Could not load the checklist."));
  useEffect(() => { load(); }, []);

  const send = async (dry) => {
    const f = new FormData(); f.append("file", file);
    return (await api.post(`/go-live/import-patients${dry ? "?dryRun=1" : ""}`, f)).data;
  };
  const check = async () => { setBusy(true); setErr(""); setDone(null); try { setPrev(await send(true)); } catch (e) { setPrev(null); setErr(e.response?.data?.message || "Could not read the file."); } setBusy(false); };
  const run = async () => { setBusy(true); try { const r = await send(false); setDone(r); setPrev(null); setFile(null); if (input.current) input.current.value = ""; load(); toast({ status: "success", title: `${r.imported} patients imported` }); } catch (e) { setErr(e.response?.data?.message || "Import failed."); } setBusy(false); };
  const template = async () => { const r = await api.get("/go-live/patients-template.csv", { responseType: "blob" }); const a = document.createElement("a"); a.href = URL.createObjectURL(r.data); a.download = "patients-template.csv"; a.click(); URL.revokeObjectURL(a.href); };

  const groups = cl ? [...new Set(cl.items.map((i) => i.group))] : [];
  return (
    <Box p={6} maxW="960px">
      <Heading size="md" mb={1}>Go-live kit</Heading>
      <Text color="gray.600" fontSize="sm" mb={5}>Three things for opening day: finish the setup checklist, bring in your old patients, and give each team its one-page guide.</Text>
      {err && <Alert status="error" borderRadius="md" mb={4}><AlertIcon />{err}</Alert>}

      <Heading size="sm" mb={2}>1. Setup checklist</Heading>
      {cl && <>
        <Progress value={(cl.requiredDone / cl.requiredTotal) * 100} borderRadius="md" colorScheme={cl.ready ? "green" : "blue"} mb={1} />
        <Text fontSize="sm" mb={3}>{cl.ready ? "Everything required is ready. You can open." : `${cl.requiredDone} of ${cl.requiredTotal} required steps done.`}</Text>
        <VStack align="stretch" spacing={4} mb={8}>
          {groups.map((g) => (
            <Box key={g}><Text fontWeight="600" mb={1}>{g}</Text>
              {cl.items.filter((i) => i.group === g).map((i) => (
                <HStack key={i.key} justify="space-between" py={2} borderBottomWidth="1px" align="start">
                  <Box><HStack><Badge colorScheme={i.done ? "green" : i.required ? "red" : "gray"}>{i.done ? "Done" : i.required ? "To do" : "Optional"}</Badge><Text>{i.label}</Text></HStack>
                    <Text fontSize="xs" color="gray.500">{i.why} {i.note && `(${i.note})`}</Text></Box>
                  {!i.done && i.link && <Button as={Link} to={i.link} size="xs" variant="outline">Set up</Button>}
                </HStack>
              ))}
            </Box>
          ))}
        </VStack>
      </>}

      <Fees onSaved={load} />
      <ReviewLink onSaved={load} />

      <Heading size="sm" mb={2}>2. Bring in your old patients</Heading>
      <Text fontSize="sm" color="gray.600" mb={3}>Export your patient list from your old software or Excel as a CSV file, in the layout of our template. Only first_name is required. We check the file first and show every problem before anything is saved. Patients already here (same name and phone) are skipped, so running a file twice is safe.</Text>
      <HStack mb={3} flexWrap="wrap">
        <Button size="sm" variant="outline" onClick={template}>Download the template</Button>
        <input ref={input} type="file" accept=".csv,text/csv" onChange={(e) => { setFile(e.target.files[0] || null); setPrev(null); setDone(null); }} />
        <Button size="sm" colorScheme="blue" isDisabled={!file} isLoading={busy && !prev} onClick={check}>Check the file</Button>
      </HStack>
      {prev && (
        <VStack align="stretch" spacing={3} mb={3}>
          <Alert status={prev.ready ? "info" : "warning"} borderRadius="md"><AlertIcon />{prev.total} rows in the file: {prev.ready} ready to import, {prev.problems} with problems ({prev.skipped} of those already exist).</Alert>
          {prev.firstProblems.length > 0 && <Table size="sm" bg="white"><Thead><Tr><Th>Line</Th><Th>Problem</Th></Tr></Thead><Tbody>{prev.firstProblems.map((p) => <Tr key={p.line}><Td>{p.line}</Td><Td>{p.message}</Td></Tr>)}</Tbody></Table>}
          {prev.problems > prev.firstProblems.length && <Text fontSize="xs" color="gray.500">Showing the first {prev.firstProblems.length} problems.</Text>}
          <Box><Button colorScheme="green" isDisabled={!prev.ready} isLoading={busy} onClick={run}>Import {prev.ready} patients</Button><Text fontSize="xs" color="gray.500" mt={1}>Rows with problems are left out. Fix them in the file and import it again.</Text></Box>
        </VStack>
      )}
      {done && <Alert status="success" borderRadius="md" mb={3}><AlertIcon />{done.imported} patients imported.{done.failedCount ? ` ${done.failedCount} could not be saved.` : ""}</Alert>}
      <Text fontSize="xs" color="gray.500" mb={8}>Imported patients get new hospital numbers. The old number goes in the old_id column and is kept. Patients under 18 are imported without a guardian name; add it when they next visit.</Text>

      <HStack justify="space-between" mb={2}><Heading size="sm">3. First-day guides</Heading><Button size="sm" variant="outline" onClick={() => window.print()}>Print</Button></HStack>
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
        {GUIDES.map((g) => (
          <Box key={g.role} borderWidth="1px" borderRadius="md" p={4} bg="white" sx={{ breakInside: "avoid" }}>
            <Text fontWeight="700" mb={2}>{g.role}</Text>
            <VStack as="ol" align="stretch" spacing={1} pl={4} fontSize="sm">{g.steps.map((s) => <li key={s}>{s}</li>)}</VStack>
          </Box>
        ))}
      </SimpleGrid>
      <Text fontSize="sm" mt={4}>The full user manual is under Account menu → User manual.</Text>
    </Box>
  );
}
