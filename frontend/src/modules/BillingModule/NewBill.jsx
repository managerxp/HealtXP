// One-screen billing: find the patient, tap the services, take the money.
import React, { useEffect, useState } from "react";
import {
  Box, Button, Flex, Grid, Input, Modal, ModalBody, ModalCloseButton, ModalContent,
  ModalHeader, ModalOverlay, Select, Text, useToast,
} from "@chakra-ui/react";
import axios from "axios";
import { Minus, Plus, Printer, X } from "lucide-react";
import SplitPayment, { splitIsValid, splitPayload } from "../../components/hims/SplitPayment";
import { autoPrintReceipt, printReceipt } from "../../utils/printing";

const BaseUrl = import.meta.env.VITE_API_URL;
const money = (n) => `₹${Number(n || 0).toFixed(2)}`;
const MODES = [["cash", "Cash"], ["upi", "UPI"], ["card", "Card"], ["bank_transfer", "Bank"], ["insurance", "Insurance"], ["other", "Other"]];
const field = { bg: "white", borderColor: "#E5E5E5", borderRadius: "10px", fontSize: "14px" };

const Pick = ({ onClick, title, detail, end }) => (
  <Flex as="button" type="button" onClick={onClick} w="100%" textAlign="left" justify="space-between" align="center" gap="12px" px="14px" py="10px" minH="44px" borderBottom="1px solid #F0F0F0" _hover={{ bg: "#F6F6F6" }}>
    <Box><Text fontSize="14px" fontWeight="600">{title}</Text><Text fontSize="12px" color="#5F5F6B">{detail}</Text></Box>
    <Text fontSize="14px" fontWeight="600">{end}</Text>
  </Flex>
);

export default function NewBill({ isOpen, onClose, onSaved, hospitalId, employeeId, bankAccounts }) {
  const toast = useToast();
  const [patients, setPatients] = useState([]);
  const [services, setServices] = useState([]);
  const [discounts, setDiscounts] = useState([]);
  const [patient, setPatient] = useState(null);
  const [findPatient, setFindPatient] = useState("");
  const [findService, setFindService] = useState("");
  const [items, setItems] = useState([]);
  const [discountId, setDiscountId] = useState("");
  const [mode, setMode] = useState("cash");
  const [splitRows, setSplitRows] = useState(null);
  const [bankId, setBankId] = useState("");
  const [reference, setReference] = useState("");
  const [saving, setSaving] = useState("");
  const [done, setDone] = useState(null);

  const reset = () => {
    setPatient(null); setFindPatient(""); setFindService(""); setItems([]); setDiscountId("");
    setMode("cash"); setSplitRows(null); setBankId(""); setReference(""); setDone(null);
  };

  useEffect(() => {
    if (!isOpen) return;
    reset();
    const get = (path, set, pick) => axios.get(`${BaseUrl}${path}?hospital_id=${hospitalId}`)
      .then((r) => set(pick(r.data) || []))
      .catch(() => toast({ title: "Could not load billing data", status: "error", duration: 4000 }));
    get("/patients", setPatients, (d) => d.patients || d.data);
    get("/revised-service-map", setServices, (d) => d.data);
    get("/discount", setDiscounts, (d) => d.data);
  }, [isOpen, hospitalId]);

  const q = findPatient.trim().toLowerCase();
  const patientHits = patients.filter((p) => !q || `${p.first_name} ${p.last_name} ${p.umr_no} ${p.phone_number || p.mobile || ""}`.toLowerCase().includes(q)).slice(0, 8);
  const s = findService.trim().toLowerCase();
  const serviceHits = services
    .filter((x) => x.is_active !== false && x.service_type !== "Operation Surgery")
    .filter((x) => !s || `${x.service_name} ${x.service_type}`.toLowerCase().includes(s))
    .slice(0, 8);

  const add = (x) => {
    setItems((list) => list.some((i) => i.service_id === x.service_id)
      ? list.map((i) => (i.service_id === x.service_id ? { ...i, quantity: i.quantity + 1 } : i))
      : [...list, { service_id: x.service_id, service_name: x.service_name, service_type: x.service_type, quantity: 1, unit_price: Number(x.price) }]);
    setFindService("");
  };
  const setQty = (id, quantity) => setItems((list) => list.map((i) => (i.service_id === id ? { ...i, quantity: Math.max(1, quantity || 1) } : i)));

  const subtotal = items.reduce((sum, i) => sum + i.unit_price * i.quantity, 0);
  const discount = discounts.find((d) => String(d.discount_id) === discountId);
  const off = !discount ? 0 : Math.min(subtotal, discount.discount_type === "PERCENT" ? (subtotal * Number(discount.discount_value)) / 100 : Number(discount.discount_value));
  const total = subtotal - off;
  const ready = Boolean(patient) && items.length > 0;

  const save = async (pay) => {
    if (saving || !ready) return;
    if (pay && !splitIsValid(splitRows, total)) {
      toast({ title: "Split payment does not match the bill", description: `The amounts must add up to ${money(total)}.`, status: "warning", duration: 4000 });
      return;
    }
    const body = {
      patient_id: Number(patient.patient_id),
      hospital_id: Number(hospitalId),
      visits_id: null,
      umr_number: patient.umr_no || null,
      invoice_date: new Date().toISOString(),
      created_by: employeeId ? Number(employeeId) : null,
      items,
      discount_id: discount?.discount_id || null,
    };
    if (pay) Object.assign(body, {
      ...(splitRows ? { payments: splitPayload(splitRows) } : {}),
      payment_mode: mode,
      bank_account_id: mode !== "cash" && bankId ? Number(bankId) : null,
      payment_reference: reference || null,
      currency: "INR",
    });
    setSaving(pay ? "pay" : "later");
    try {
      const { data } = await axios.post(`${BaseUrl}/new-billing/${pay ? "create-invoice-with-payment" : "create-invoice"}`, body);
      if (!data.success) throw new Error(data.message || "The bill was not saved");
      const id = data.data?.id ?? data.data?.invoice_id;
      if (pay) autoPrintReceipt(id, body.payments || [{ mode }]).catch((e) => toast({ title: `Receipt not printed: ${e.message}`, status: "warning", duration: 6000, isClosable: true }));
      setDone({ id, number: data.data.invoice_number, total, paid: pay });
      onSaved();
    } catch (e) {
      toast({ title: "Bill not saved", description: e.response?.data?.message || e.message, status: "error", duration: 5000, isClosable: true });
    } finally {
      setSaving("");
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size={done ? "md" : "6xl"} scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent borderRadius="20px">
        <ModalHeader fontSize="18px">{done ? "Bill saved" : "New bill"}</ModalHeader>
        <ModalCloseButton />
        <ModalBody pb="24px">
          {done ? (
            <Box textAlign="center" py="24px">
              <Text fontSize="20px" fontWeight="700">{done.number}</Text>
              <Text mt="6px" color="#5F5F6B">{money(done.total)} {done.paid ? "paid" : "to be paid"} by {patient.first_name} {patient.last_name}</Text>
              <Flex mt="24px" gap="10px" justify="center">
                <Button variant="outline" leftIcon={<Printer size={16} />} onClick={() => printReceipt(done.id, {}).catch((e) => toast({ title: `Receipt not printed: ${e.message}`, status: "warning", duration: 6000 }))}>Print receipt</Button>
                <Button bg="#111111" color="white" _hover={{ bg: "#262629" }} onClick={reset}>New bill</Button>
              </Flex>
            </Box>
          ) : (
            <Grid templateColumns={{ base: "1fr", lg: "minmax(0,1fr) 340px" }} gap="24px" alignItems="start">
              <Box minW={0}>
                {patient ? (
                  <Flex justify="space-between" align="center" bg="#F6F6F6" borderRadius="12px" px="14px" py="10px">
                    <Box><Text fontWeight="700">{patient.first_name} {patient.last_name}</Text><Text fontSize="12px" color="#5F5F6B">UMR {patient.umr_no}</Text></Box>
                    <Button size="sm" variant="outline" onClick={() => setPatient(null)}>Change</Button>
                  </Flex>
                ) : (
                  <Box>
                    <Input autoFocus aria-label="Find patient" placeholder="1. Find the patient: name, UMR or phone" value={findPatient} onChange={(e) => setFindPatient(e.target.value)} {...field} />
                    <Box mt="6px" border="1px solid #F0F0F0" borderRadius="12px" overflow="hidden">
                      {patientHits.map((p) => <Pick key={p.patient_id} onClick={() => setPatient(p)} title={`${p.first_name} ${p.last_name}`} detail={`UMR ${p.umr_no}`} />)}
                      {!patientHits.length && <Text p="14px" fontSize="14px" color="#5F5F6B">No patient found.</Text>}
                    </Box>
                  </Box>
                )}

                {patient && (
                  <Box mt="14px">
                    <Input autoFocus aria-label="Find service" placeholder="2. Search a service, then tap it to add" value={findService} onChange={(e) => setFindService(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && serviceHits[0]) add(serviceHits[0]); }} {...field} />
                    <Box mt="6px" border="1px solid #F0F0F0" borderRadius="12px" overflow="hidden">
                      {serviceHits.map((x) => <Pick key={x.service_id} onClick={() => add(x)} title={x.service_name} detail={x.service_type} end={money(x.price)} />)}
                      {!serviceHits.length && <Text p="14px" fontSize="14px" color="#5F5F6B">No service found.</Text>}
                    </Box>
                  </Box>
                )}
              </Box>

              <Box border="1px solid #E5E5E5" borderRadius="16px" p="16px">
                {!items.length && <Text fontSize="14px" color="#5F5F6B">Nothing on the bill yet.</Text>}
                {items.map((i) => (
                  <Box key={i.service_id} py="8px" borderBottom="1px solid #F0F0F0">
                    <Flex justify="space-between" gap="8px">
                      <Text fontSize="14px" fontWeight="600">{i.service_name}</Text>
                      <Box as="button" type="button" aria-label={`Remove ${i.service_name}`} onClick={() => setItems((l) => l.filter((x) => x.service_id !== i.service_id))} p="4px"><X size={16} /></Box>
                    </Flex>
                    <Flex mt="4px" align="center" gap="6px">
                      <Button size="sm" variant="outline" aria-label="One less" onClick={() => setQty(i.service_id, i.quantity - 1)}><Minus size={14} /></Button>
                      <Input aria-label={`Quantity of ${i.service_name}`} value={i.quantity} inputMode="numeric" w="56px" size="sm" textAlign="center" onChange={(e) => setQty(i.service_id, parseInt(e.target.value, 10))} />
                      <Button size="sm" variant="outline" aria-label="One more" onClick={() => setQty(i.service_id, i.quantity + 1)}><Plus size={14} /></Button>
                      <Text ml="auto" fontSize="14px" fontWeight="600">{money(i.unit_price * i.quantity)}</Text>
                    </Flex>
                  </Box>
                ))}

                {discounts.some((d) => d.is_active) && (
                  <Select aria-label="Discount" placeholder="No discount" value={discountId} onChange={(e) => setDiscountId(e.target.value)} mt="12px" {...field}>
                    {discounts.filter((d) => d.is_active).map((d) => <option key={d.discount_id} value={d.discount_id}>{d.discount_code} - {d.discount_name}</option>)}
                  </Select>
                )}

                {off > 0 && (
                  <Flex justify="space-between" mt="12px" fontSize="14px" color="#5F5F6B"><Text>Discount on {money(subtotal)}</Text><Text>−{money(off)}</Text></Flex>
                )}
                <Flex justify="space-between" mt="10px" fontSize="20px" fontWeight="800"><Text>Total</Text><Text>{money(total)}</Text></Flex>

                <Flex role="group" aria-label="Payment method" wrap="wrap" gap="6px" mt="12px">
                  {MODES.map(([value, label]) => (
                    <Button key={value} size="sm" borderRadius="999px" variant={mode === value ? "solid" : "outline"} bg={mode === value ? "#111111" : "white"} color={mode === value ? "white" : "#161616"} _hover={{ bg: mode === value ? "#262629" : "#F6F6F6" }} aria-pressed={mode === value} onClick={() => setMode(value)}>{label}</Button>
                  ))}
                </Flex>
                {items.length > 0 && <Box mt="8px"><SplitPayment total={total} mode={mode} value={splitRows} onChange={setSplitRows} /></Box>}
                {mode !== "cash" && (
                  <>
                    {bankAccounts.length > 0 && (
                      <Select aria-label="Bank account" placeholder="Default bank account" value={bankId} onChange={(e) => setBankId(e.target.value)} mt="8px" {...field}>
                        {bankAccounts.map((b) => <option key={b.bank_account_id} value={b.bank_account_id}>{b.bank_name} - {String(b.account_number).slice(-4)}</option>)}
                      </Select>
                    )}
                    <Input aria-label="Payment reference" placeholder="Reference number (optional)" value={reference} onChange={(e) => setReference(e.target.value)} mt="8px" {...field} />
                  </>
                )}

                <Button w="100%" mt="14px" size="lg" borderRadius="999px" bg="#166534" color="white" _hover={{ bg: "#14532D" }} isDisabled={!ready} isLoading={saving === "pay"} onClick={() => save(true)}>Charge {money(total)}</Button>
                <Button w="100%" mt="8px" variant="ghost" isDisabled={!ready} isLoading={saving === "later"} onClick={() => save(false)}>Save unpaid, collect later</Button>
              </Box>
            </Grid>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
