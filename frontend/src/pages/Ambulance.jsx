import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, Button, Heading, HStack, Input, Select, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Tabs, TabList, Tab, SimpleGrid, Link, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";

const err = (e, f) => e.response?.data?.message || f;
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const today = () => new Date().toLocaleDateString("en-CA");
const time = (v) => (v ? new Date(v).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "");
const blankTrip = { patient_name: "", patient_phone: "", pickup: "", drop_to: "" };
const blankVehicle = { vehicle_no: "", vehicle_type: "", driver_name: "", driver_phone: "" };
const MODES = [["cash", "Cash"], ["upi", "UPI"], ["card", "Card"]];

// Which ambulance is free or out, send one, and keep a record of every trip.
export default function Ambulance() {
  const toast = useToast(), { user } = useAuth();
  const canEdit = /admin|manager/i.test(user?.role || "");
  const [tab, setTab] = useState(0), [vehicles, setVehicles] = useState([]), [trips, setTrips] = useState([]), [date, setDate] = useState(today());
  const [sending, setSending] = useState(null), [trip, setTrip] = useState(blankTrip), [done, setDone] = useState(null), [vehicle, setVehicle] = useState(blankVehicle), [busy, setBusy] = useState(false);

  const [matches, setMatches] = useState([]), [sharing, setSharing] = useState(null);
  const watch = useRef(null);
  const stopSharing = useCallback(() => { if (watch.current !== null) navigator.geolocation.clearWatch(watch.current); watch.current = null; setSharing(null); }, []);
  useEffect(() => stopSharing, [stopSharing]);
  // used on the driver's own phone: sends where it is at most every 20 seconds while this screen stays open
  const share = (id) => {
    if (!navigator.geolocation) return toast({ status: "error", title: "This device cannot give its location" });
    stopSharing();
    let sent = 0;
    watch.current = navigator.geolocation.watchPosition(({ coords }) => {
      if (Date.now() - sent < 20000) return;
      sent = Date.now();
      api.post(`/ambulance/trips/${id}/location`, { lat: coords.latitude, lng: coords.longitude }).then(() => load()).catch((e) => { if (e.response?.status === 409) stopSharing(); });
    }, (e) => { if (e.code === 1) { stopSharing(); toast({ status: "error", title: "Allow location for this site, then try again" }); } }, { enableHighAccuracy: true, maximumAge: 10000 });
    setSharing(id);
  };
  // registered patients for "add to bill": starts from the caller's mobile number
  const findPatient = (q) => api.get("/ambulance/patients", { params: { q } }).then((r) => { setMatches(r.data.data); setDone((d) => d && { ...d, q, patient_id: r.data.data[0]?.patient_id || "" }); }).catch(() => {});

  const load = useCallback(() => {
    api.get("/ambulance/vehicles").then((r) => setVehicles(r.data.data)).catch((e) => toast({ id: "amb", status: "error", title: err(e, "Could not load the ambulances") }));
    api.get("/ambulance/trips", { params: { date } }).then((r) => setTrips(r.data.data)).catch(() => {});
  }, [date, toast]);
  // the board stays current while the screen is left open
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  const run = async (request, ok) => {
    setBusy(true);
    try { await request(); if (ok) toast({ status: "success", title: ok }); return true; }
    catch (e) { toast({ status: "error", title: err(e, "Could not save") }); return false; }
    finally { setBusy(false); load(); }
  };
  const dispatch = async (e) => { e.preventDefault(); if (await run(() => api.post("/ambulance/trips", { ...trip, vehicle_id: sending.vehicle_id }), `${sending.vehicle_no} sent`)) { setSending(null); setTrip(blankTrip); } };
  const finish = async (e) => {
    e.preventDefault();
    const body = { charge: done.charge, payment_mode: done.payment_mode || null, patient_id: done.patient_id };
    if (await run(() => api.post(`/ambulance/trips/${done.trip_id}/complete`, body), done.payment_mode === "bill" ? "Trip finished and added to the patient's bill" : "Trip finished")) { if (sharing === done.trip_id) stopSharing(); setDone(null); }
  };
  const addVehicle = async (e) => { e.preventDefault(); if (await run(() => api.post("/ambulance/vehicles", vehicle), "Ambulance added")) setVehicle(blankVehicle); };
  const field = (value, set, key, label, props) => <Input size="sm" bg="white" placeholder={label} aria-label={label} value={value[key]} onChange={(e) => set({ ...value, [key]: e.target.value })} {...props} />;
  const active = vehicles.filter((v) => v.is_active);

  return (
    <Box p={6}><Heading size="md" mb={1}>Ambulance</Heading>
      <Text color="gray.600" fontSize="sm" mb={3}>{active.filter((v) => !v.trip_id).length} free, {active.filter((v) => v.trip_id).length} out. This screen refreshes by itself.</Text>
      <Tabs index={tab} onChange={setTab} size="sm" mb={3}><TabList><Tab>Now</Tab><Tab>Trips</Tab>{canEdit && <Tab>Vehicles</Tab>}</TabList></Tabs>

      {tab === 0 && <Box>
        {!active.length && <Text color="gray.500">No ambulance added yet. {canEdit ? "Add one under Vehicles." : "Ask the admin to add one."}</Text>}
        <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} spacing={3}>
          {active.map((v) => <Box key={v.vehicle_id} bg="white" borderWidth="1px" borderRadius="lg" p={4}>
            <HStack justify="space-between" mb={2}><Text fontWeight="700">{v.vehicle_no}</Text><Badge colorScheme={v.trip_id ? "orange" : "green"}>{v.trip_id ? (v.picked_at ? "Patient on board" : "On the way") : "Free"}</Badge></HStack>
            <Text fontSize="sm" color="gray.600">{[v.vehicle_type, v.driver_name, v.driver_phone].filter(Boolean).join(", ") || "No driver noted"}</Text>
            {v.trip_id ? <Box mt={2} fontSize="sm">
              <Text><b>From</b> {v.pickup}</Text>{v.drop_to && <Text><b>To</b> {v.drop_to}</Text>}{v.patient_name && <Text><b>Patient</b> {v.patient_name}</Text>}
              <Text color="gray.600">Left at {time(v.started_at)}, {v.minutes_out} min ago</Text>
              {v.lat != null && <Text>Location {v.located_minutes < 1 ? "just now" : `${v.located_minutes} min ago`}. <Link href={`https://www.google.com/maps?q=${v.lat},${v.lng}`} isExternal color="blue.600" textDecoration="underline">See on map</Link></Text>}
              <HStack mt={3} flexWrap="wrap">
                {!v.picked_at && <Button size="xs" onClick={() => run(() => api.post(`/ambulance/trips/${v.trip_id}/picked`))} isDisabled={busy}>Patient picked up</Button>}
                <Button size="xs" colorScheme="green" onClick={() => { setSending(null); setMatches([]); setDone({ trip_id: v.trip_id, vehicle_no: v.vehicle_no, phone: v.patient_phone || "", q: v.patient_phone || "", charge: "", payment_mode: "", patient_id: "" }); }}>Finish trip</Button>
                <Button size="xs" variant="outline" onClick={() => (sharing === v.trip_id ? stopSharing() : share(v.trip_id))}>{sharing === v.trip_id ? "Stop sharing location" : "Share my location"}</Button>
                <Button size="xs" variant="ghost" colorScheme="red" onClick={() => window.confirm("Cancel this trip?") && run(() => api.post(`/ambulance/trips/${v.trip_id}/cancel`), "Trip cancelled")}>Cancel</Button>
              </HStack>
            </Box> : <Button mt={3} size="sm" colorScheme="red" onClick={() => { setDone(null); setTrip(blankTrip); setSending(v); }}>Send</Button>}
          </Box>)}
        </SimpleGrid>
        {active.some((v) => v.trip_id) && <Text mt={2} fontSize="xs" color="gray.600">For the map, the driver signs in on their phone, opens this screen, presses Share my location and keeps the screen on.</Text>}

        {sending && <Box as="form" onSubmit={dispatch} mt={4} bg="white" borderWidth="1px" borderRadius="lg" p={4}>
          <Text fontWeight="700" mb={3}>Send {sending.vehicle_no}</Text>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
            {field(trip, setTrip, "pickup", "Pickup place (needed)", { autoFocus: true, isRequired: true })}
            {field(trip, setTrip, "drop_to", "Drop place")}
            {field(trip, setTrip, "patient_name", "Patient or caller name")}
            {field(trip, setTrip, "patient_phone", "Mobile number", { type: "tel" })}
          </SimpleGrid>
          <HStack mt={3}><Button type="submit" size="sm" colorScheme="red" isLoading={busy}>Send now</Button><Button size="sm" variant="ghost" onClick={() => setSending(null)}>Close</Button></HStack>
        </Box>}

        {done && <Box as="form" onSubmit={finish} mt={4} bg="white" borderWidth="1px" borderRadius="lg" p={4}>
          <Text fontWeight="700" mb={3}>Finish the trip of {done.vehicle_no}</Text>
          <HStack flexWrap="wrap">
            {field(done, setDone, "charge", "Charge (₹)", { type: "number", min: 0, maxW: "160px", autoFocus: true })}
            <Select size="sm" maxW="200px" aria-label="Payment" value={done.payment_mode} onChange={(e) => { setDone({ ...done, payment_mode: e.target.value }); if (e.target.value === "bill") findPatient(done.q); }}>
              <option value="">Not paid yet</option>{MODES.map(([k, l]) => <option key={k} value={k}>Paid by {l}</option>)}<option value="bill">Add to patient's bill</option>
            </Select>
            {done.payment_mode === "bill" && <>
              <Input size="sm" maxW="200px" bg="white" placeholder="Patient mobile or UMR" aria-label="Patient mobile or UMR" value={done.q} onChange={(e) => { setDone({ ...done, q: e.target.value, patient_id: "" }); if (e.target.value.trim().length >= 10) findPatient(e.target.value.trim()); else setMatches([]); }} />
              <Select size="sm" maxW="260px" aria-label="Patient" value={done.patient_id} onChange={(e) => setDone({ ...done, patient_id: e.target.value })}>
                {!matches.length && <option value="">No patient found</option>}{matches.map((p) => <option key={p.patient_id} value={p.patient_id}>{p.name} ({p.umr_no})</option>)}
              </Select>
            </>}
            <Button type="submit" size="sm" colorScheme="green" isLoading={busy}>Finish</Button><Button size="sm" variant="ghost" onClick={() => setDone(null)}>Close</Button>
          </HStack>
        </Box>}
      </Box>}

      {tab === 1 && <Box>
        <HStack mb={3}><Input type="date" w="170px" size="sm" aria-label="Date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} /><Text fontSize="sm" color="gray.600">Trips of this day, and any still unpaid.</Text></HStack>
        <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Time</Th><Th>Ambulance</Th><Th>Patient</Th><Th>From and to</Th><Th>Status</Th><Th isNumeric>Charge</Th><Th>Payment</Th></Tr></Thead><Tbody>
          {trips.map((t) => <Tr key={t.trip_id}>
            <Td>{new Date(t.started_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} {time(t.started_at)}</Td><Td>{t.vehicle_no}</Td><Td>{t.patient_name}<br />{t.patient_phone}</Td>
            <Td>{t.pickup}{t.drop_to ? ` to ${t.drop_to}` : ""}</Td><Td>{t.cancelled ? "Cancelled" : t.completed_at ? `Done ${time(t.completed_at)}` : "Out"}</Td><Td isNumeric>{t.charge > 0 ? inr(t.charge) : ""}</Td>
            <Td>{t.payment_mode ? (t.payment_mode === "bill" ? "On patient's bill" : t.payment_mode.toUpperCase()) : t.completed_at && t.charge > 0 ? <HStack>{MODES.map(([k, l]) => <Button key={k} size="xs" onClick={() => run(() => api.post(`/ambulance/trips/${t.trip_id}/paid`, { payment_mode: k }), "Payment recorded")}>{l}</Button>)}</HStack> : ""}</Td>
          </Tr>)}
          {!trips.length && <Tr><Td colSpan={7}><Text color="gray.500">No trips.</Text></Td></Tr>}
        </Tbody></Table></Box>
      </Box>}

      {tab === 2 && canEdit && <Box>
        <Box as="form" onSubmit={addVehicle} mb={4}><SimpleGrid columns={{ base: 1, md: 5 }} spacing={2}>
          {field(vehicle, setVehicle, "vehicle_no", "Vehicle number", { isRequired: true })}
          {field(vehicle, setVehicle, "vehicle_type", "Type (basic, ICU)")}
          {field(vehicle, setVehicle, "driver_name", "Driver name")}
          {field(vehicle, setVehicle, "driver_phone", "Driver mobile", { type: "tel" })}
          <Button type="submit" size="sm" colorScheme="green" isLoading={busy}>Add ambulance</Button>
        </SimpleGrid></Box>
        <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Vehicle</Th><Th>Type</Th><Th>Driver</Th><Th>Mobile</Th><Th /></Tr></Thead><Tbody>
          {vehicles.map((v) => <Tr key={v.vehicle_id} opacity={v.is_active ? 1 : 0.5}><Td>{v.vehicle_no}</Td><Td>{v.vehicle_type}</Td><Td>{v.driver_name}</Td><Td>{v.driver_phone}</Td>
            <Td><Button size="xs" variant="ghost" isDisabled={!!v.trip_id} onClick={() => run(() => api.put(`/ambulance/vehicles/${v.vehicle_id}`, { ...v, is_active: !v.is_active }))}>{v.is_active ? "Take off the road" : "Put back"}</Button></Td></Tr>)}
        </Tbody></Table></Box>
      </Box>}
    </Box>
  );
}
