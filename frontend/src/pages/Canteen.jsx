import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, Button, Heading, HStack, Input, Table, Thead, Tbody, Tr, Th, Td, Text, Tabs, TabList, Tab, SimpleGrid, Flex, Select, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";

const err = (e, f) => e.response?.data?.message || f;
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const today = () => new Date().toLocaleDateString("en-CA");
const newRef = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
const MODES = [["cash", "Cash"], ["upi", "UPI"], ["card", "Card"]];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const rs = (n) => `₹${n.toFixed(2)}`;
// menu prices include GST: show what is inside the total, half central and half state
const gstRows = (total, rate) => {
  const tax = Math.round(total * 100 - (total * 10000) / (100 + rate)), half = Math.floor(tax / 2);
  return [["Taxable value", total - tax / 100], [`CGST ${rate / 2}%`, half / 100], [`SGST ${rate / 2}%`, (tax - half) / 100]].map(([k, v]) => `<tr><td>${k}</td><td class="r">${rs(v)}</td></tr>`).join("");
};
// 80mm slip; false when the browser blocked the window
const printBill = (clinic, b) => {
  const w = window.open("", "_blank", "width=360,height=600");
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Bill ${b.bill_no}</title><style>body{font:12px monospace;width:72mm;margin:0 auto}h3,p{text-align:center;margin:4px 0}table{width:100%;border-collapse:collapse}td{padding:2px 0}.r{text-align:right}hr{border:0;border-top:1px dashed #000}</style></head><body>
    <h3>${esc(clinic)}</h3><p>Canteen</p>${b.gstin ? `<p>GSTIN ${esc(b.gstin)}</p>` : ""}<p>Bill ${b.bill_no}, ${new Date(b.created_at).toLocaleString("en-IN")}</p>${b.customer ? `<p>${esc(b.customer)}</p>` : ""}<hr>
    <table>${b.items.map((l) => `<tr><td>${esc(l.name)} x ${l.qty}</td><td class="r">${inr(l.price * l.qty)}</td></tr>`).join("")}</table><hr>
    <table>${b.gst_rate > 0 ? gstRows(b.total, b.gst_rate) : ""}<tr><td><b>Total</b></td><td class="r"><b>${inr(b.total)}</b></td></tr><tr><td>Paid by</td><td class="r">${esc(b.payment_mode.toUpperCase())}</td></tr></table>
    <p>Thank you</p><script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
  return true;
};

// Canteen counter: tap items, choose how they paid, print the bill. Day totals and the menu are on the other tabs.
export default function Canteen() {
  const toast = useToast(), { user } = useAuth();
  const canSet = /admin|manager|canteen|kitchen/i.test(user?.role || ""), canCancel = /admin|manager/i.test(user?.role || "");
  const [tab, setTab] = useState(0), [items, setItems] = useState([]), [cart, setCart] = useState({}), [customer, setCustomer] = useState(""), [busy, setBusy] = useState(false), [last, setLast] = useState(null);
  const [date, setDate] = useState(today()), [day, setDay] = useState({ data: [], totals: {} }), [item, setItem] = useState({ name: "", price: "" }), [prices, setPrices] = useState({});
  const [gst, setGst] = useState({ gst_rate: 0, gstin: "" }), [rates, setRates] = useState([0]);
  const ref = useRef(newRef()); // one per bill, so a double press cannot bill twice

  const loadItems = useCallback(() => api.get("/canteen/items").then((r) => setItems(r.data.data)).catch((e) => toast({ id: "cnt", status: "error", title: err(e, "Could not load the menu") })), [toast]);
  const loadDay = useCallback(() => api.get("/canteen/sales", { params: { date } }).then((r) => setDay(r.data)).catch(() => {}), [date]);
  useEffect(() => { loadItems(); }, [loadItems]);
  useEffect(() => { loadDay(); }, [loadDay]);
  useEffect(() => { api.get("/canteen/settings").then((r) => { setGst({ gst_rate: r.data.data.gst_rate, gstin: r.data.data.gstin || "" }); setRates(r.data.rates); }).catch(() => {}); }, []);

  const onSale = items.filter((i) => i.is_active);
  const lines = onSale.filter((i) => cart[i.item_id]).map((i) => ({ ...i, qty: cart[i.item_id] }));
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const add = (id, n) => setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] || 0) + n) }));
  const print = (bill) => { if (!printBill(user?.hospital_name, bill)) toast({ status: "warning", title: "Allow pop-ups for this site to print" }); };

  const bill = async (payment_mode) => {
    setBusy(true);
    try {
      const r = await api.post("/canteen/sales", { ref: ref.current, payment_mode, customer, items: lines.map((l) => ({ item_id: l.item_id, qty: l.qty })) });
      ref.current = newRef(); setCart({}); setCustomer(""); setLast(r.data.data); loadDay(); print(r.data.data);
    } catch (e) { toast({ status: "error", title: err(e, "Could not make the bill") }); loadItems(); }
    setBusy(false);
  };
  const save = async (request, ok) => { try { await request(); toast({ status: "success", title: ok }); loadItems(); return true; } catch (e) { toast({ status: "error", title: err(e, "Could not save") }); return false; } };
  const addItem = async (e) => { e.preventDefault(); if (await save(() => api.post("/canteen/items", item), "Item added")) setItem({ name: "", price: "" }); };
  const cancel = async (s) => { if (!window.confirm(`Cancel bill ${s.bill_no} for ${inr(s.total)}?`)) return; try { await api.post(`/canteen/sales/${s.sale_id}/cancel`); loadDay(); } catch (e) { toast({ status: "error", title: err(e, "Could not cancel") }); } };

  return (
    <Box p={6}><Heading size="md" mb={1}>Canteen</Heading>
      <Text color="gray.600" fontSize="sm" mb={3}>Food and drinks sold at the counter. Staff meals taken from salary are on the Staff Meals screen.</Text>
      <Tabs index={tab} onChange={setTab} size="sm" mb={3}><TabList><Tab>Counter</Tab><Tab>Day's bills</Tab>{canSet && <Tab>Menu</Tab>}</TabList></Tabs>

      {tab === 0 && <Flex gap={4} direction={{ base: "column", lg: "row" }} align="flex-start">
        <Box flex="1" w="100%">
          {!onSale.length && <Text color="gray.500">Nothing on the menu yet. {canSet ? "Add items under Menu." : "Ask the canteen to add them."}</Text>}
          <SimpleGrid columns={{ base: 2, md: 4 }} spacing={2}>
            {onSale.map((i) => <Button key={i.item_id} h="64px" variant="outline" bg="white" color="gray.800" borderRadius="lg" flexDirection="column" whiteSpace="normal" onClick={() => add(i.item_id, 1)}><Text fontSize="sm">{i.name}</Text><Text fontSize="xs" color="gray.600">{inr(i.price)}</Text></Button>)}
          </SimpleGrid>
        </Box>
        <Box w={{ base: "100%", lg: "340px" }} bg="white" borderWidth="1px" borderRadius="lg" p={4}>
          <Text fontWeight="700" mb={2}>This bill</Text>
          {!lines.length && <Text fontSize="sm" color="gray.500">Tap an item to add it.</Text>}
          {lines.map((l) => <HStack key={l.item_id} justify="space-between" mb={1}>
            <Text fontSize="sm" flex="1">{l.name}</Text>
            <Button size="xs" aria-label={`One less ${l.name}`} onClick={() => add(l.item_id, -1)}>-</Button><Text fontSize="sm" minW="20px" textAlign="center">{l.qty}</Text><Button size="xs" aria-label={`One more ${l.name}`} onClick={() => add(l.item_id, 1)}>+</Button>
            <Text fontSize="sm" minW="60px" textAlign="right">{inr(l.price * l.qty)}</Text>
          </HStack>)}
          <HStack justify="space-between" mt={3} mb={2}><Text fontWeight="700">Total</Text><Text fontWeight="700">{inr(total)}</Text></HStack>
          <Input size="sm" mb={3} placeholder="Name or token (optional)" aria-label="Customer" value={customer} onChange={(e) => setCustomer(e.target.value)} />
          <Text fontSize="xs" color="gray.600" mb={1}>Take the money, then press how they paid.</Text>
          <HStack>{MODES.map(([k, label]) => <Button key={k} flex="1" size="sm" colorScheme="green" isDisabled={!lines.length || busy} onClick={() => bill(k)}>{label}</Button>)}</HStack>
          {last && <Button mt={3} size="xs" variant="ghost" onClick={() => print(last)}>Print bill {last.bill_no} again</Button>}
        </Box>
      </Flex>}

      {tab === 1 && <Box>
        <HStack mb={3} flexWrap="wrap"><Input type="date" w="170px" size="sm" aria-label="Date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          <Text fontSize="sm">{MODES.map(([k, l]) => `${l} ${inr(day.totals[k])}`).join(", ")}. <b>Total {inr(MODES.reduce((s, [k]) => s + (day.totals[k] || 0), 0))}</b></Text></HStack>
        <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Bill</Th><Th>Time</Th><Th>Items</Th><Th>Paid by</Th><Th isNumeric>Total</Th><Th /></Tr></Thead><Tbody>
          {day.data.map((s) => <Tr key={s.sale_id} opacity={s.cancelled ? 0.5 : 1}><Td>{s.bill_no}</Td><Td>{new Date(s.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</Td>
            <Td>{s.items.map((l) => `${l.name} x ${l.qty}`).join(", ")}</Td><Td>{s.payment_mode.toUpperCase()}</Td><Td isNumeric>{inr(s.total)}</Td>
            <Td>{s.cancelled ? "Cancelled" : <HStack><Button size="xs" variant="ghost" onClick={() => print(s)}>Print</Button>{canCancel && <Button size="xs" variant="ghost" colorScheme="red" onClick={() => cancel(s)}>Cancel</Button>}</HStack>}</Td></Tr>)}
          {!day.data.length && <Tr><Td colSpan={6}><Text color="gray.500">No bills on this day.</Text></Td></Tr>}
        </Tbody></Table></Box>
      </Box>}

      {tab === 2 && canSet && <Box maxW="640px">
        {canCancel && <Box mb={4} bg="white" borderWidth="1px" borderRadius="lg" p={3}>
          <Text fontSize="sm" mb={2}>GST on canteen bills. Menu prices already include it. Ask your accountant which rate applies.</Text>
          <HStack flexWrap="wrap">
            <Select size="sm" w="150px" aria-label="GST rate" value={gst.gst_rate} onChange={(e) => setGst({ ...gst, gst_rate: Number(e.target.value) })}>{rates.map((r) => <option key={r} value={r}>{r ? `GST ${r}%` : "No GST"}</option>)}</Select>
            <Input size="sm" w="220px" placeholder="GST number" aria-label="GST number" maxLength={15} value={gst.gstin} onChange={(e) => setGst({ ...gst, gstin: e.target.value.toUpperCase() })} />
            <Button size="sm" onClick={() => save(() => api.put("/canteen/settings", gst), "GST saved")}>Save GST</Button>
          </HStack>
        </Box>}
        <HStack as="form" onSubmit={addItem} mb={4}>
          <Input size="sm" bg="white" placeholder="Item name" aria-label="Item name" isRequired value={item.name} onChange={(e) => setItem({ ...item, name: e.target.value })} />
          <Input size="sm" bg="white" w="140px" type="number" min="1" step="0.01" placeholder="Price (₹)" aria-label="Price" isRequired value={item.price} onChange={(e) => setItem({ ...item, price: e.target.value })} />
          <Button type="submit" size="sm" colorScheme="green" flexShrink={0}>Add item</Button>
        </HStack>
        <Table size="sm" bg="white"><Thead><Tr><Th>Item</Th><Th>Price (₹)</Th><Th /></Tr></Thead><Tbody>
          {items.map((i) => <Tr key={i.item_id} opacity={i.is_active ? 1 : 0.5}><Td>{i.name}</Td>
            <Td><Input size="sm" w="110px" type="number" aria-label={`Price of ${i.name}`} value={prices[i.item_id] ?? i.price} onChange={(e) => setPrices({ ...prices, [i.item_id]: e.target.value })} /></Td>
            <Td><HStack><Button size="xs" onClick={() => save(() => api.put(`/canteen/items/${i.item_id}`, { ...i, price: prices[i.item_id] ?? i.price }), "Price saved")}>Save</Button>
              <Button size="xs" variant="ghost" onClick={() => save(() => api.put(`/canteen/items/${i.item_id}`, { ...i, is_active: !i.is_active }), i.is_active ? "Taken off the menu" : "Back on the menu")}>{i.is_active ? "Take off" : "Put back"}</Button></HStack></Td></Tr>)}
        </Tbody></Table>
      </Box>}
    </Box>
  );
}
