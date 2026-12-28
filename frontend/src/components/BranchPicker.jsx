import React, { useState } from "react";
import { Alert, AlertIcon, Box, Button, Flex, Input, Text, useToast } from "@chakra-ui/react";
import { rupees } from "./SeatPicker";
import PayNow from "./PayNow";

// Extra branches, bought by the main clinic per year. The server works out the real charge (utils/branches.js).
const listPrice = (prices, n) => Math.floor(n / 3) * prices[2] + [0, ...prices][n % 3];

export default function BranchPicker({ info, apiBase, paid, onDone }) {
  const b = info?.branches;
  const toast = useToast();
  const [count, setCount] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!b) return null;

  if (b.is_branch) {
    return (
      <Alert status={b.covered_by_main ? "success" : "info"} borderRadius="12px" mb="16px" fontSize="14px">
        <AlertIcon />
        {b.covered_by_main
          ? `This branch is covered by ${b.main_name}'s plan. Changes to the plan are made there.`
          : `To run this branch on ${b.main_name}'s plan, add it as an extra branch under My Plan in ${b.main_name}.`}
      </Alert>
    );
  }

  const n = count ?? Math.max(1, b.active?.branches || b.have);
  const send = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/plans/branches`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ branches: n }) });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Could not add branches");
      toast({ title: "Request sent", description: `${rupees(data.data.amount)} including GST. ${data.message}`, status: "info", duration: 6000, isClosable: true });
      await onDone();
    } catch (error) {
      toast({ title: "Branches not added", description: error.message, status: "error", duration: 5000, isClosable: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box bg="#FFFFFF" border="1px solid #EFEFEF" borderRadius="12px" p="16px 20px" mb="16px">
      {b.requested && (
        <Alert status="info" borderRadius="8px" mb="12px" fontSize="14px" flexWrap="wrap">
          <AlertIcon />
          Request sent for {b.requested.branches} extra branch{b.requested.branches > 1 ? "es" : ""} ({rupees(b.requested.amount)} including GST). It starts once {info.payment ? "you pay" : "payment is confirmed"}.
          <PayNow what="branches" amount={b.requested.amount} payment={info.payment} apiBase={apiBase} onPaid={onDone} />
        </Alert>
      )}
      <Flex align="center" gap="14px" wrap="wrap">
        <Text as="label" htmlFor="branch-count" fontSize="14px" fontWeight="700">Extra branches</Text>
        <Input id="branch-count" type="number" min={1} max={60} w="100px" value={n} isDisabled={!paid}
          onChange={(e) => setCount(e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value))))} />
        <Text fontSize="14px" fontWeight="700">{rupees(listPrice(b.prices, Number(n) || 0))} a year</Text>
        <Button size="sm" borderRadius="999px" bg="#111111" color="#FFFFFF" _hover={{ bg: "#262629" }} isLoading={busy} isDisabled={!paid || !n} onClick={send}>
          Request branches
        </Button>
      </Flex>
      <Text fontSize="13px" color="#6B6B75" mt="8px">
        {!paid ? "Start a paid plan first, then add branches."
          : b.active ? `${b.active.branches} paid until ${new Date(b.active.ends_at).toLocaleDateString()}; you have ${b.have}. Adding more costs only the days left.`
            : `You have ${b.have} branch${b.have === 1 ? "" : "es"}. Paid branches use your plan, and their doctors count towards your plan's doctors.`}
        {b.active && b.have > b.covered ? " Branches beyond the paid number need their own plan." : ""}
      </Text>
    </Box>
  );
}
