import React, { useState } from "react";
import { Button, Flex, Input, Select, useToast } from "@chakra-ui/react";
import { loadCheckout } from "../utils/checkout";

// "Pay now" for a plan or extra branches that were asked for. Shown only when the server takes payments online.
export default function PayNow({ what, pack, amount, payment, apiBase, onPaid }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [gstin, setGstin] = useState(payment?.gstin || "");
  const [state, setState] = useState(payment?.state || "");
  if (!payment) return null;
  const taxed = payment.gstPercent > 0;
  const tell = (title, status) => toast({ title, status, duration: 6000, isClosable: true });
  const post = async (path, body) => {
    const res = await fetch(`${apiBase}/plans/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || "The payment did not go through");
    return data;
  };
  const pay = async () => {
    setBusy(true);
    try {
      const o = await post("pay", { what, pack, gstin, state });
      await loadCheckout();
      new window.Razorpay({
        key: o.keyId, order_id: o.orderId, amount: o.amount, currency: "INR", name: "HealthXP", description: { plan: "Plan", branches: "Extra branches", credits: "WhatsApp credits" }[what],
        handler: async (r) => {
          try { tell((await post("pay/verify", r)).message, "success"); await onPaid?.(); }
          catch (e) { tell(e.message, "error"); }
          finally { setBusy(false); }
        },
        modal: { ondismiss: () => setBusy(false) },
      }).open();
    } catch (e) { tell(e.message || "Could not open the payment window", "error"); setBusy(false); }
  };
  return (
    <Flex w="100%" mt="10px" gap="10px" wrap="wrap" align="center">
      {taxed && (
        <>
          <Input size="sm" w="210px" bg="#FFFFFF" maxLength={15} aria-label="Your GSTIN, if you have one" placeholder="Your GSTIN (if any)" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} />
          <Select size="sm" w="210px" bg="#FFFFFF" aria-label="Your state" placeholder="Your state" value={gstin.length >= 2 ? gstin.slice(0, 2) : state} isDisabled={gstin.length >= 2} onChange={(e) => setState(e.target.value)}>
            {payment.states.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </Select>
        </>
      )}
      <Button size="sm" flexShrink={0} borderRadius="999px" bg="#111111" color="#FFFFFF" _hover={{ bg: "#262629" }} isLoading={busy} onClick={pay}>
        Pay ₹{amount.toLocaleString("en-IN")} now
      </Button>
    </Flex>
  );
}
