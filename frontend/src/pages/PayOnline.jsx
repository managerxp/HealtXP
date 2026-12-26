import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Box, Button, Heading, Text, VStack, Spinner } from "@chakra-ui/react";
import { api } from "../utils/api";

// Opened from the link the hospital sends: shows the bill and opens Razorpay's own payment window.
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
            : <Button colorScheme="green" size="lg" onClick={pay} isLoading={busy}>Pay now</Button>}
          {bill.booking && <Button variant="ghost" onClick={() => window.history.back()}>Back to my bookings</Button>}
        </>}
        {msg && <Text color="red.600">{msg}</Text>}
      </VStack>
    </Box>
  );
}
