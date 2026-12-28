import React, { useEffect, useState } from "react";
import { Box, Button, Checkbox, FormControl, FormHelperText, FormLabel, Heading, Input, Text, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

// Admin only: how big an order may be before an admin has to approve it, and whether people may approve their own.
export default function PurchaseSettings() {
  const [s, setS] = useState(null), toast = useToast();
  useEffect(() => { api.get("/purchase-requisitions/settings").then((r) => setS(r.data.data)).catch(() => setS({ po_limit: 50000, allow_self_approval: false })); }, []);
  if (!s) return <Box p={6}>Loading…</Box>;
  const save = async () => { try { await api.put("/purchase-requisitions/settings", { po_limit: Number(s.po_limit), allow_self_approval: s.allow_self_approval }); toast({ status: "success", title: "Saved" }); } catch (e) { toast({ status: "error", title: e.response?.data?.error || "Could not save" }); } };
  return (
    <Box p={6} maxW="520px"><Heading size="md" mb={2}>Purchase approval settings</Heading>
      <Text color="gray.600" fontSize="sm" mb={4}>Managers and store staff can approve requisitions and orders up to the limit. Bigger orders need an admin. Only an admin can change this page.</Text>
      <FormControl mb={4}><FormLabel>Order limit for non-admin approvers</FormLabel><Input type="number" min="0" value={s.po_limit} onChange={(e) => setS({ ...s, po_limit: e.target.value })} /><FormHelperText>Orders above this amount need an admin.</FormHelperText></FormControl>
      <Checkbox mb={4} isChecked={s.allow_self_approval} onChange={(e) => setS({ ...s, allow_self_approval: e.target.checked })}>Let a person approve what they created themselves (only for clinics where one person does everything)</Checkbox>
      <Box><Button colorScheme="blue" onClick={save}>Save</Button></Box></Box>
  );
}
