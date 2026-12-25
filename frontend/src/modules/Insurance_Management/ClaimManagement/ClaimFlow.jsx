import React, { useCallback, useEffect, useState } from "react";
import { Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, Drawer, DrawerOverlay, DrawerContent, DrawerHeader, DrawerBody, DrawerCloseButton,
  Button, Select, Input, Textarea, Text, VStack, HStack, Box, Badge, Alert, AlertIcon, FormControl, FormLabel, NumberInput, NumberInputField, useToast } from "@chakra-ui/react";
import { ClaimAPI } from "../../../utils/api";

// Claim workflow pieces used on the claim list: start a claim from an admission's bill, and move a claim through the insurer's answers.
const msg = (e) => e?.response?.data?.message || "Something went wrong. Try again.";
const rs = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const day = (d) => (d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
const WHAT = { SUBMITTED: "Sent to the insurer", UNDER_REVIEW: "Insurer is reviewing", QUERY: "Insurer asked a question", QUERY_ANSWERED: "Question answered, sent again", APPROVED: "Approved in full", PARTIALLY_APPROVED: "Approved in part", REJECTED: "Rejected", RESUBMITTED: "Sent again after rejection", PART_PAYMENT: "Part payment received", SETTLED: "Paid in full, claim closed" };

export function NewClaimFromBill({ isOpen, onClose, onDone }) {
  const [list, setList] = useState([]), [id, setId] = useState(""), [pv, setPv] = useState(null), [amt, setAmt] = useState(""), [ref, setRef] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => { if (isOpen) { setId(""); setPv(null); setErr(""); ClaimAPI.claimableAdmissions().then((r) => setList(r.data.data)).catch((e) => setErr(msg(e))); } }, [isOpen]);
  const pick = async (v) => { setId(v); setPv(null); setErr(""); if (!v) return; try { const d = (await ClaimAPI.previewFromAdmission(v)).data.data; setPv(d); setAmt(String(d.suggestedClaim)); } catch (e) { setErr(msg(e)); } };
  const create = async () => { setBusy(true); setErr(""); try { await ClaimAPI.createFromAdmission(id, { claimedAmount: Number(amt), claimReferenceNo: ref || undefined }); toast({ status: "success", title: "Claim created and sent" }); onDone(); onClose(); } catch (e) { setErr(msg(e)); } setBusy(false); };
  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
      <ModalOverlay /><ModalContent><ModalHeader>New claim from the bill</ModalHeader><ModalCloseButton />
        <ModalBody>
          <VStack align="stretch" spacing={3}>
            <Text fontSize="sm" color="gray.600">Shows insured patients who have a bill and no claim yet. The amounts come from the bill, so nothing is typed twice.</Text>
            <FormControl><FormLabel>Admission</FormLabel>
              <Select placeholder="Choose an admission" value={id} onChange={(e) => pick(e.target.value)}>
                {list.map((a) => <option key={a.admission_id} value={a.admission_id}>{a.patient_name} · {a.admission_number || `#${a.admission_id}`} · bill {rs(a.bill)}</option>)}
              </Select></FormControl>
            {!list.length && !err && <Text fontSize="sm" color="gray.500">No admission is waiting for a claim.</Text>}
            {err && <Alert status="error" borderRadius="md"><AlertIcon />{err}</Alert>}
            {pv && <>
              <Box borderWidth="1px" borderRadius="md" p={3} fontSize="sm">
                <Text><b>Insurer / TPA:</b> {pv.policy?.tpa_name || "—"} · policy {pv.policy?.policy_number || "—"}</Text>
                <Text><b>Total bill:</b> {rs(pv.totalBill)} ({pv.invoices.length} invoice{pv.invoices.length === 1 ? "" : "s"})</Text>
                <Text><b>Pre-authorised:</b> {pv.preauth?.approved_amount != null ? rs(pv.preauth.approved_amount) : "none found"}</Text>
              </Box>
              {pv.warnings.map((w) => <Alert key={w} status="warning" borderRadius="md" py={2}><AlertIcon />{w}</Alert>)}
              <HStack>
                <FormControl><FormLabel>Amount to claim</FormLabel><NumberInput value={amt} onChange={setAmt} min={0}><NumberInputField /></NumberInput></FormControl>
                <FormControl><FormLabel>Insurer's reference (if you have it)</FormLabel><Input value={ref} onChange={(e) => setRef(e.target.value)} /></FormControl>
              </HStack>
              <Text fontSize="sm" color="gray.600">The patient pays the rest: {rs(Math.max(pv.totalBill - Number(amt || 0), 0))}</Text>
            </>}
          </VStack>
        </ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={onClose}>Cancel</Button><Button colorScheme="blue" onClick={create} isLoading={busy} isDisabled={!pv || !pv.policy || !pv.invoices.length || pv.existingClaim}>Create claim</Button></ModalFooter>
      </ModalContent>
    </Modal>
  );
}

// the steps open for each status
const ACTIONS = {
  SUBMITTED: ["UNDER_REVIEW", "QUERY", "APPROVED", "PARTIALLY_APPROVED", "REJECTED"], UNDER_REVIEW: ["QUERY", "APPROVED", "PARTIALLY_APPROVED", "REJECTED"],
  QUERY: ["SUBMITTED", "REJECTED"], REJECTED: ["SUBMITTED"], APPROVED: [], PARTIALLY_APPROVED: [], SETTLED: [],
};
const LABEL = { UNDER_REVIEW: "Insurer is reviewing", QUERY: "Insurer asked a question", APPROVED: "Approved in full", PARTIALLY_APPROVED: "Approved in part", REJECTED: "Rejected", SUBMITTED: "Send again" };

export function ClaimSteps({ claim, onClose, onChanged }) {
  const [c, setC] = useState(claim), [hist, setHist] = useState([]), [to, setTo] = useState(""), [approved, setApproved] = useState(""), [reason, setReason] = useState(""), [pay, setPay] = useState({ amount: "", tds: "", reference: "" }), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setC((await ClaimAPI.getClaimById(claim.claim_id)).data.data || claim); setHist((await ClaimAPI.history(claim.claim_id)).data.data); } catch (e) { setErr(msg(e)); } }, [claim]);
  useEffect(() => { load(); }, [load]);
  const run = async (fn) => { setBusy(true); setErr(""); try { await fn(); await load(); onChanged(); setTo(""); setApproved(""); setReason(""); setPay({ amount: "", tds: "", reference: "" }); } catch (e) { setErr(msg(e)); } setBusy(false); };
  const due = Math.max(Number(c.approved_amount || 0) - Number(c.payment_received_amount || 0) - Number(c.tds_amount || 0), 0);
  const money = ["APPROVED", "PARTIALLY_APPROVED"].includes(c.status);
  return (
    <Drawer isOpen onClose={onClose} size="md">
      <DrawerOverlay /><DrawerContent><DrawerCloseButton /><DrawerHeader>Claim #{c.claim_id} <Badge ml={2}>{String(c.status).replace("_", " ")}</Badge></DrawerHeader>
        <DrawerBody pb={6}>
          <VStack align="stretch" spacing={4}>
            <Box fontSize="sm" borderWidth="1px" borderRadius="md" p={3}>
              <Text>Claimed {rs(c.claimed_amount)} · Approved {rs(c.approved_amount)} · Received {rs(c.payment_received_amount)}{Number(c.tds_amount) ? ` · TDS ${rs(c.tds_amount)}` : ""}</Text>
              {Number(c.deduction_amount) > 0 && <Text color="orange.600">Insurer deducted {rs(c.deduction_amount)}</Text>}
              {money && <Text fontWeight="600">Still to receive: {rs(due)}</Text>}
              {c.rejection_reason && <Text color="red.600">Rejected: {c.rejection_reason}</Text>}
            </Box>
            {err && <Alert status="error" borderRadius="md"><AlertIcon />{err}</Alert>}
            {(ACTIONS[c.status] || []).length > 0 && <Box>
              <FormControl><FormLabel>What did the insurer say?</FormLabel>
                <Select placeholder="Choose" value={to} onChange={(e) => setTo(e.target.value)}>{ACTIONS[c.status].map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}</Select></FormControl>
              {(to === "APPROVED" || to === "PARTIALLY_APPROVED") && <FormControl mt={2}><FormLabel>Approved amount (claimed {rs(c.claimed_amount)})</FormLabel><NumberInput value={approved} onChange={setApproved} min={0}><NumberInputField /></NumberInput></FormControl>}
              {(to === "REJECTED" || to === "QUERY") && <FormControl mt={2}><FormLabel>{to === "REJECTED" ? "Insurer's reason" : "What they asked"}</FormLabel><Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} /></FormControl>}
              {to === "SUBMITTED" && <FormControl mt={2}><FormLabel>Note (what you added or fixed)</FormLabel><Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} /></FormControl>}
              <Button mt={3} colorScheme="blue" isDisabled={!to} isLoading={busy} onClick={() => run(() => ClaimAPI.transition(c.claim_id, { to, approvedAmount: approved === "" ? undefined : Number(approved), reason: to === "REJECTED" ? reason : undefined, note: to !== "REJECTED" ? reason : undefined }))}>Save</Button>
            </Box>}
            {money && <Box borderTopWidth="1px" pt={3}>
              <Text fontWeight="600" mb={2}>Money received from the insurer</Text>
              <HStack align="end">
                <FormControl><FormLabel>Amount</FormLabel><NumberInput value={pay.amount} onChange={(v) => setPay({ ...pay, amount: v })} min={0}><NumberInputField /></NumberInput></FormControl>
                <FormControl><FormLabel>TDS cut</FormLabel><NumberInput value={pay.tds} onChange={(v) => setPay({ ...pay, tds: v })} min={0}><NumberInputField /></NumberInput></FormControl>
              </HStack>
              <FormControl mt={2}><FormLabel>Reference (UTR / cheque no.)</FormLabel><Input value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} /></FormControl>
              <Button mt={3} colorScheme="green" isLoading={busy} isDisabled={!pay.amount || !pay.reference} onClick={() => run(() => ClaimAPI.recordPayment(c.claim_id, { amount: Number(pay.amount), tds: Number(pay.tds || 0), reference: pay.reference }))}>Record payment</Button>
            </Box>}
            <Box borderTopWidth="1px" pt={3}>
              <Text fontWeight="600" mb={2}>History</Text>
              {hist.map((h) => <Box key={h.event_id} mb={2}><Text fontSize="sm" fontWeight="600">{WHAT[h.action] || h.action}{h.amount != null ? ` · ${rs(h.amount)}` : ""}</Text><Text fontSize="xs" color="gray.500">{day(h.created_at)}{h.note ? ` · ${h.note}` : ""}</Text></Box>)}
              {!hist.length && <Text fontSize="sm" color="gray.500">No steps recorded yet.</Text>}
            </Box>
          </VStack>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
