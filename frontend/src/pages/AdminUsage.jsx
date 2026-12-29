import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Box, HStack, Input, SimpleGrid, Text, useToast } from "@chakra-ui/react";
import { Download, MessageCircle, RefreshCw, Send, TriangleAlert } from "lucide-react";
import AdminLayout from "../components/ui/Layout/AdminLayout";
import { DataTable, MetricCard, PageHeader, SurfacePanel } from "../components/hims";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.VITE_API_BASE_URL || API_ORIGIN) + "/api";

const thisMonth = () => new Date().toISOString().slice(0, 7);

export default function AdminUsage() {
  const toast = useToast();
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState(null);
  const [rate, setRate] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const body = await (await fetch(`${API_BASE}/usage/whatsapp?month=${month}`)).json();
      if (!body.success) throw new Error(body.message || "Could not load usage");
      setData(body);
      setRate((r) => r || String(body.rate));
    } catch (e) {
      toast({ title: "Could not load usage", description: e.message, status: "error", duration: 3000 });
    } finally {
      setLoading(false);
    }
  }, [month, toast]);

  useEffect(() => { load(); }, [load]);

  // a pack, or a custom number of credits, paid for outside the app
  const addPack = async (clinic, code) => {
    let add, credits, amount;
    if (code === "custom") {
      credits = Number(window.prompt(`How many WhatsApp credits for ${clinic.hospital_name}?`));
      if (!Number.isInteger(credits) || credits <= 0) return;
      const paid = window.prompt("Amount paid in ₹, including GST (0 if free)");
      if (paid === null || paid.trim() === "" || !(Number(paid) >= 0)) return;
      amount = Number(paid);
      add = { credits, amount };
    } else {
      const pack = data.packs.find((p) => p.code === code);
      if (!pack) return;
      ({ credits, price: amount } = pack);
      add = { pack: code };
    }
    if (!window.confirm(`Add ${credits.toLocaleString("en-IN")} credits to ${clinic.hospital_name}? Do this after ₹${amount.toLocaleString("en-IN")} (including GST) is paid.`)) return;
    const body = await (await fetch(`${API_BASE}/plans/credits`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hospital_id: clinic.hospital_id, ...add }) })).json();
    toast({ title: body.message || "Could not add credits", status: body.success ? "success" : "error", duration: 4000 });
    if (body.success) load();
  };

  const price = Number(rate) || 0;
  const cost = (n) => `₹${(n * price).toFixed(2)}`;
  const clinics = data?.clinics ?? [];
  const sum = useMemo(() => clinics.reduce((t, c) => ({ sent: t.sent + c.templates + c.replies, failed: t.failed + c.failed }), { sent: 0, failed: 0 }), [clinics]);
  const platformSent = data?.platform?.sent ?? 0;

  // a spreadsheet for billing: one row per clinic for the month on screen, at the price typed above
  const downloadCsv = () => {
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const kind = (c) => (c.facility_type === "clinic" ? (c.parent_hospital_id ? "Branch" : "Clinic") : "Hospital");
    const lines = [["Clinic or hospital", "Type", "Reminders and notes", "Chat replies", "Not delivered", "Total this month", `Estimated charge (price ${price})`, "All time"],
      ...clinics.map((c) => [c.hospital_name, kind(c), c.templates, c.replies, c.failed, c.templates + c.replies, ((c.templates + c.replies) * price).toFixed(2), c.all_time])];
    const url = URL.createObjectURL(new Blob(["\uFEFF" + lines.map((l) => l.map(q).join(",")).join("\r\n")], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: `whatsapp-usage-${month}.csv` }).click();
    URL.revokeObjectURL(url);
  };

  const columns = [
    { key: "hospital_name", label: "Clinic or hospital", render: (c) => (
      <Box>
        <Text fontWeight="600" fontSize="13px" color="#161616">{c.hospital_name}</Text>
        <Text fontSize="13px" color="var(--hx-muted)">{c.facility_type === "clinic" ? (c.parent_hospital_id ? "Branch" : "Clinic") : "Hospital"}</Text>
      </Box>
    ) },
    { key: "templates", label: "Reminders and notes" },
    { key: "replies", label: "Chat replies" },
    { key: "failed", label: "Not delivered" },
    { key: "month_total", label: "Total this month", render: (c) => c.templates + c.replies },
    { key: "charge", label: "Estimated charge", render: (c) => cost(c.templates + c.replies) },
    { key: "all_time", label: "All time" },
    { key: "credits", label: "Credits left", render: (c) => (!c.credits ? "No paid plan" : c.credits.over ? `Used up, ${c.credits.over} over` : `${c.credits.left} free, ${c.credits.extra} bought`) },
    { key: "add", label: "Add credits", render: (c) => (c.credits && (
      <select aria-label={`Add credits to ${c.hospital_name}`} value="" onChange={(e) => addPack(c, e.target.value)}>
        <option value="">Add credits</option>
        {data.packs.map((p) => <option key={p.code} value={p.code}>{p.credits.toLocaleString("en-IN")}</option>)}
        <option value="custom">Custom amount</option>
      </select>
    )) },
    { key: "last_sent", label: "Last message", render: (c) => (c.last_sent ? new Date(c.last_sent).toLocaleDateString() : "-") },
  ];

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Administration / WhatsApp usage"
        greetingPrefix="WhatsApp"
        greetingName="Usage"
        subtitle="Messages the system sent for each clinic and hospital, and what they cost. Use it to see who is using the most and to bill each one."
        actions={
          <HStack spacing={2} wrap="wrap">
            <Input type="month" size="sm" w="auto" borderRadius="999px" value={month} max={thisMonth()} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="Month" />
            <button type="button" className="hxp-pill-btn is-secondary is-sm" disabled={loading || !clinics.length} onClick={downloadCsv}>
              <Download size={15} /><span>Download CSV</span>
            </button>
            <button type="button" className="hxp-pill-btn is-secondary is-sm" disabled={loading} onClick={load}>
              <RefreshCw size={15} /><span>{loading ? "Refreshing" : "Refresh"}</span>
            </button>
          </HStack>
        }
      />

      <SimpleGrid columns={{ base: 1, md: 3 }} spacing="16px" mb="20px">
        <MetricCard tone="green" icon={Send} label="Messages sent" value={sum.sent + platformSent} detail="In the month chosen, all clinics" />
        <MetricCard tone="lavender" icon={MessageCircle} label="Estimated charge" value={cost(sum.sent + platformSent)} detail={`At ₹${price || 0} a message`} />
        <MetricCard tone="cream" icon={TriangleAlert} label="Not delivered" value={sum.failed + (data?.platform?.failed ?? 0)} detail="Failed, not charged" />
      </SimpleGrid>

      <SurfacePanel title="Per clinic and hospital" subtitle="WhatsApp charges differ by country and message kind, so this is an estimate. Change the price here to match your latest bill.">
        <HStack mb={3} spacing={2}>
          <Text fontSize="13px" color="var(--hx-ink-2)">Price per message (₹)</Text>
          <Input size="sm" w="90px" type="number" min="0" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} aria-label="Price per message" />
        </HStack>
        <DataTable columns={columns} rows={clinics} keyField="hospital_id" emptyTitle="No clinics yet" emptyDetail="Clinics appear here once they register." />
        <Text fontSize="13px" color="var(--hx-muted)" mt={3}>
          Login codes sent by the platform itself (not for one clinic): {platformSent} this month.
        </Text>
      </SurfacePanel>

      <SurfacePanel title="What was sent" subtitle="By message kind, all clinics together">
        <DataTable
          columns={[{ key: "name", label: "Message kind" }, { key: "n", label: "Sent" }]}
          rows={data?.types ?? []}
          keyField="name"
          emptyTitle="Nothing sent this month"
          emptyDetail="Counting started when this screen was added, so earlier months stay empty."
        />
      </SurfacePanel>
    </AdminLayout>
  );
}
