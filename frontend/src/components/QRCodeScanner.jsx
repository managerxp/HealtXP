// Scans QR codes and barcodes: live camera (needs https or localhost) or a photo (works anywhere,
// including a phone on the hospital Wi-Fi over plain http). USB scanners need none of this.
import React, { useEffect, useRef, useState } from "react";
import { Box, Button, Modal, ModalBody, ModalCloseButton, ModalContent, ModalHeader, ModalOverlay, Text } from "@chakra-ui/react";
import { Html5Qrcode } from "html5-qrcode";

const QRCodeScanner = ({ isOpen, onClose, onScanSuccess }) => {
  const [message, setMessage] = useState("");
  const scanner = useRef(null);
  const found = useRef(false);

  const stop = async () => {
    const s = scanner.current;
    scanner.current = null;
    if (s?.isScanning) await s.stop().catch(() => {});
  };
  const done = async (text) => {
    if (found.current) return; // the camera reports the same code many times a second
    found.current = true;
    await stop();
    onScanSuccess(text.trim());
    onClose();
  };
  // the modal body mounts after isOpen, so start from the element's ref
  const start = (element) => {
    if (!element || scanner.current) return;
    found.current = false;
    scanner.current = new Html5Qrcode(element.id);
    if (!window.isSecureContext) {
      setMessage("The live camera needs a secure (https) address. Take a photo of the code instead.");
      return;
    }
    scanner.current
      .start({ facingMode: "environment" }, { fps: 10 }, done, () => {})
      .catch(() => setMessage("The camera could not be opened. Take a photo of the code instead."));
  };
  useEffect(() => { if (!isOpen) { stop(); setMessage(""); } }, [isOpen]);
  useEffect(() => () => { stop(); }, []);

  const fromPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (scanner.current?.isScanning) await scanner.current.stop().catch(() => {});
    // the library shrinks a photo to its element before reading; a large off-screen one keeps barcode lines sharp
    new Html5Qrcode("hx-scanner-photo").scanFile(file, false).then(done).catch(() => setMessage("No code found in that photo. Move closer, hold steady and try again."));
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <ModalOverlay />
      <ModalContent borderRadius="16px">
        <ModalHeader fontSize="16px">Scan a QR code or barcode</ModalHeader>
        <ModalCloseButton />
        <ModalBody pb="20px">
          <Box id="hx-scanner" ref={start} borderRadius="12px" overflow="hidden" bg="#F1F1F1" />
          <Box id="hx-scanner-photo" position="fixed" left="-10000px" top="0" w="1400px" h="1400px" aria-hidden="true" />
          {message && <Text mt="10px" fontSize="14px">{message}</Text>}
          <Button as="label" mt="12px" w="100%" variant="outline" cursor="pointer">
            Take or choose a photo
            <input type="file" accept="image/*" capture="environment" aria-label="Photo of the code" onChange={fromPhoto} hidden />
          </Button>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default QRCodeScanner;
