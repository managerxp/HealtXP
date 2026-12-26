import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Box, Button, Heading, Input, Text, VStack, Spinner } from "@chakra-ui/react";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../utils/api";

// Opened from the link the hospital sends: shows the bill and the ways this clinic takes money.
const loadCheckout = () => new Promise((ok, no) => {
  if (window.Razorpay) return ok();
  const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = ok; s.onerror = no; document.body.appendChild(s);
});

export default function PayOnline() {
  const { token } = useParams();
  const [bill, setBill] = useState(null), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const load = () => api.get(`/pay/${token}`).then((r) => { setBill(r.data.data); setDone(r.data.data.status === "paid"); }).catch((e) => setMsg(e.response?.data?.message || "This payment link is not valid."));
  useEffect(() => { load(); }, [token]);

  const pay = async () => {
    setBusy(true); setMsg("");
    try {
      const o = (await api.post(`/pay/${token}/order`)).data;
      await loadCheckout();
      new window.Razorpay({
        key: o.keyId, order_id: o.orderId, amount: o.amount, currency: "INR", name: o.name, description: bill.booking || `Bill ${bill.invoiceNumber}`,
        handler: async (r) => {
          try { await api.post(`/pay/${token}/verify`, r); setDone(true); }
          catch (e) { setMsg(e.response?.data?.message || "We could not confirm the payment. If money was taken, it will be matched automatically."); }
        },
        modal: { ondismiss: () => setBusy(false) },
      }).open();
    } catch (e) { setMsg(e.response?.data?.message || "Could not start the payment. Please try again."); setBusy(false); }
  };

  const [reference, setReference] = useState("");
  const claim = async (e) => {
    e.preventDefault(); setMsg("");
    try { await api.post(`/pay/${token}/claim`, { reference }); load(); }
    catch (err) { setMsg(err.response?.data?.message || "Could not send. Please try again."); }
  };
  const upiLink = bill?.upi && `upi://pay?pa=${encodeURIComponent(bill.upi.id)}&pn=${encodeURIComponent(bill.upi.name || bill.hospital)}&am=${bill.amount}&cu=INR`;

  return (
    <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center" p={4}>
      <VStack bg="white" p={8} borderRadius="xl" boxShadow="sm" spacing={4} maxW="420px" w="100%" align="stretch">
        {!bill && !msg && <Spinner alignSelf="center" />}
        {bill && <>
          <Text color="gray.500" fontSize="sm">{bill.hospital}</Text>
          <Heading size="md">{bill.booking || `Bill ${bill.invoiceNumber}`}</Heading>
          {bill.patient && <Text>For {bill.patient}</Text>}
          <Text fontSize="3xl" fontWeight="700">₹{bill.amount.toLocaleString("en-IN")}</Text>
          {bill.status === "refunded" ? <Text fontWeight="600">This payment was refunded.</Text>
            : done ? <Text color="green.600" fontWeight="600">Paid. Thank you.{bill.booking ? "" : " You can close this page."}</Text>
            : bill.status === "cancelled" ? <Text color="red.600">This booking was cancelled. There is nothing to pay.</Text>
            : bill.status === "expired" ? <Text color="red.600">This link has expired. Please ask the hospital for a new one.</Text>
            : bill.status === "checking" ? <Text color="green.700" fontWeight="600">Thank you. The front desk will check the payment and mark it paid.</Text>
            : <>
              {bill.razorpay && <Button colorScheme="green" size="lg" onClick={pay} isLoading={busy}>Pay now</Button>}
              {(bill.upi || bill.bankLink) && (
                <VStack as="form" onSubmit={claim} align="stretch" spacing={3} borderWidth="1px" borderRadius="lg" p={4}>
                  {bill.upi && <>
                    <Text fontWeight="600">Pay by UPI</Text>
                    <Box alignSelf="center" bg="white" p={2}><QRCodeSVG value={upiLink} size={160} /></Box>
                    <Text fontSize="sm" textAlign="center">{bill.upi.id}</Text>
                    <Button as="a" href={upiLink} variant="outline">Open my UPI app</Button>
                  </>}
                  {bill.bankLink && <Button as="a" href={bill.bankLink} target="_blank" rel="noreferrer" variant="outline">Pay on the bank's page</Button>}
                  <Text fontSize="sm">After paying, enter the transaction number so the desk can check it.</Text>
                  <Input aria-label="Transaction number" placeholder="Transaction number" value={reference} onChange={(e) => setReference(e.target.value)} />
                  <Button type="submit" isDisabled={reference.trim().length < 6}>I have paid</Button>
                </VStack>
              )}
              <Text fontSize="sm" color="gray.500">You can also pay at the hospital.</Text>
            </>}
          {bill.booking && <Button variant="ghost" onClick={() => window.history.back()}>Back to my bookings</Button>}
        </>}
        {msg && <Text color="red.600">{msg}</Text>}
      </VStack>
    </Box>
  );
}
