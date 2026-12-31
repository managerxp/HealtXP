// Super admin: the WhatsApp add-ons on offer, and a recharge for one clinic or hospital (paid outside the app).
import React, { useCallback, useEffect, useState } from "react";
import { Button, Flex, Input, Select, Text, useToast } from "@chakra-ui/react";
import { SurfacePanel } from "./hims";

export default function RechargePanel({ apiBase }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ hospital_id: "", pack: "custom", credits: "", amount: "" });
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const load = useCallback(async () => {
    const body = await (await fetch(`${apiBase}/usage/whatsapp`)).json().catch(() => ({}));
    if (body.success) setData(body);
  }, [apiBase]);
  useEffect(() => { load(); }, [load]);
  if (!data) return null;

  const n = (x) => Number(x).toLocaleString("en-IN");
  const paid = data.clinics.filter((c) => c.credits);
  const clinic = paid.find((c) => String(c.hospital_id) === form.hospital_id);
  const pack = data.packs.find((p) => p.code === form.pack);
  const credits = pack ? pack.credits : Number(form.credits);
  const amount = pack ? pack.price : Number(form.amount);
  const ready = clinic && Number.isInteger(credits) && credits > 0 && (pack || (form.amount !== "" && amount >= 0));

  const add = async () => {
    if (!window.confirm(`Add ${n(credits)} credits to ${clinic.hospital_name}? Do this after ₹${n(amount)} (including GST) is paid.`)) return;
    setBusy(true);
    const body = await fetch(`${apiBase}/plans/credits`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hospital_id: clinic.hospital_id, ...(pack ? { pack: pack.code } : { credits, amount }) }),
    }).then((r) => r.json()).catch(() => ({}));
    setBusy(false);
    toast({ title: body.message || "Could not add credits", status: body.success ? "success" : "error", duration: 4000 });
    if (body.success) { setForm((f) => ({ ...f, credits: "", amount: "" })); load(); }
  };

  return (
    <SurfacePanel title="WhatsApp add-ons and recharge" subtitle="Add a pack, or any number of credits you agreed with the customer. It shows on their account straight away.">
      <Text fontSize="13px" mb={3}>
        Packs (including GST): {data.packs.map((p) => `${n(p.credits)} for ₹${n(p.price)}`).join(", ")}. Free each year with a paid plan: {n(data.free.clinic)} for up to 5 doctors, {n(data.free.hospital)} for more doctors or overnight patients.
      </Text>
      <Flex gap="10px" wrap="wrap" align="center">
        <Select size="sm" w="260px" aria-label="Customer" placeholder="Choose customer" value={form.hospital_id} onChange={set("hospital_id")}>
          {paid.map((c) => <option key={c.hospital_id} value={c.hospital_id}>{c.hospital_name}</option>)}
        </Select>
        <Select size="sm" w="190px" aria-label="Pack or custom amount" value={form.pack} onChange={set("pack")}>
          <option value="custom">Custom amount</option>
          {data.packs.map((p) => <option key={p.code} value={p.code}>{n(p.credits)} credits pack</option>)}
        </Select>
        {!pack && <Input size="sm" w="130px" type="number" min="1" aria-label="Credits" placeholder="Credits" value={form.credits} onChange={set("credits")} />}
        {!pack && <Input size="sm" w="170px" type="number" min="0" aria-label="Amount paid in rupees" placeholder="Amount paid ₹ (0 if free)" value={form.amount} onChange={set("amount")} />}
        <Button size="sm" colorScheme="blackAlpha" bg="#111111" isDisabled={!ready} isLoading={busy} onClick={add}>Add credits</Button>
      </Flex>
      <Text fontSize="13px" color="var(--hx-muted)" mt={3}>
        {clinic ? `${clinic.hospital_name} now has ${n(clinic.credits.left)} free and ${n(clinic.credits.extra)} bought credits. ` : paid.length ? "" : "No customer is on a paid plan yet. "}
        Only customers on a paid plan are listed. No GST invoice is made for a recharge added here.
      </Text>
    </SurfacePanel>
  );
}
