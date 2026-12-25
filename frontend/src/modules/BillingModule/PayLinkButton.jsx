import React, { useState } from "react";
import { Button, Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, Input, Text, VStack, Alert, AlertIcon, useToast } from "@chakra-ui/react";
import { api } from "../../utils/api";

// "Payment link" on an unpaid invoice: makes a link the patient opens on their phone to pay by UPI, card or netbanking.
export default function PayLinkButton({ invoice }) {
  const [busy, setBusy] = useState(false), [link, setLink] = useState(null), [err, setErr] = useState("");
  const toast = useToast();
  const make = async () => {
    setBusy(true); setErr("");
    try { setLink((await api.post("/online-pay/link", { invoiceId: invoice.id })).data); }
    catch (e) { setErr(e.response?.data?.message || "Could not make the link."); setLink({}); }
    setBusy(false);
  };
  const copy = () => navigator.clipboard?.writeText(link.url).then(() => toast({ status: "success", title: "Link copied", duration: 2000 }));
  const text = link?.url ? `Pay your bill ${link.invoiceNumber} (Rs ${link.amount}) here: ${link.url}` : "";
  return (
    <>
      <Button size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" colorScheme="blue" variant="outline" onClick={make} isLoading={busy}>Payment link</Button>
      <Modal isOpen={!!link} onClose={() => setLink(null)}>
        <ModalOverlay /><ModalContent><ModalHeader>Pay online</ModalHeader><ModalCloseButton />
          <ModalBody>
            {err ? <Alert status="warning" borderRadius="md"><AlertIcon />{err}</Alert> : link?.url && (
              <VStack align="stretch" spacing={3}>
                <Text fontSize="sm">Send this link to the patient. They pay on their phone and the bill is marked paid by itself.</Text>
                <Input value={link.url} isReadOnly onFocus={(e) => e.target.select()} />
              </VStack>
            )}
          </ModalBody>
          <ModalFooter gap={2}>
            {link?.url && <>
              <Button variant="outline" onClick={copy}>Copy link</Button>
              <Button as="a" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" colorScheme="green">Share on WhatsApp</Button>
            </>}
            <Button variant="ghost" onClick={() => setLink(null)}>Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
