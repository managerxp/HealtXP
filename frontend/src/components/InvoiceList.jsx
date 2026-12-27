import React, { useEffect, useState } from "react";
import { Box, Button, Flex, Text, useToast } from "@chakra-ui/react";
import { rupees } from "./SeatPicker";

// GST invoices for online payments. "Print" opens the print window, where "Save as PDF" also works.
export default function InvoiceList({ apiBase, refresh }) {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  useEffect(() => {
    fetch(`${apiBase}/plans/invoices`).then((r) => r.json()).then((b) => setRows(b?.data || [])).catch(() => {});
  }, [apiBase, refresh]);
  if (!rows.length) return null;

  const print = async (id) => {
    const res = await fetch(`${apiBase}/plans/invoices/${id}`);
    if (!res.ok) return toast({ title: "Could not open the invoice", status: "error" });
    const frame = document.createElement("iframe");
    frame.sandbox = "allow-same-origin allow-modals"; // no scripts run inside the invoice
    frame.style.cssText = "position:fixed;width:0;height:0;border:0";
    frame.onload = () => { frame.contentWindow.onafterprint = () => frame.remove(); frame.contentWindow.print(); };
    frame.srcdoc = await res.text();
    document.body.appendChild(frame);
  };

  return (
    <Box bg="#FFFFFF" border="1px solid #EFEFEF" borderRadius="12px" p="16px 20px" my="16px">
      <Text fontSize="16px" fontWeight="700" mb="8px">Invoices</Text>
      {rows.map((r) => (
        <Flex key={r.id} gap="12px" wrap="wrap" align="center" py="8px" borderTop="1px solid #EFEFEF" fontSize="14px">
          <Box flex="1" minW="220px">
            <Text fontWeight="600">{r.invoice_no}, {r.date}</Text>
            <Text color="#6B6B75" fontSize="13px">{r.clinic}: {r.description}</Text>
          </Box>
          <Text fontWeight="700">{rupees(r.total)}</Text>
          <Button size="sm" variant="outline" borderRadius="999px" onClick={() => print(r.id)}>Print or save</Button>
        </Flex>
      ))}
    </Box>
  );
}
