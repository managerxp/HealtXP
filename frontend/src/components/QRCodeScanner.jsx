// components/QRCodeScanner.jsx
import React, { useState } from 'react';
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  Box,
  Center,
  VStack,
  Text,
  Button,
  HStack,
  useToast
} from '@chakra-ui/react';
import { QrCode } from 'lucide-react';
import QrScanner from 'react-qr-scanner';

const QRCodeScanner = ({ isOpen, onClose, onScanSuccess, onScanError }) => {
  const [scanning, setScanning] = useState(false);
  const toast = useToast();

  const handleScan = (data) => {
    if (data && data.text) {
      onScanSuccess(data.text);
      onClose();
      setScanning(false);
    }
  };

  const handleError = (err) => {
    console.error('QR Scan error:', err);
    if (onScanError) {
      onScanError(err);
    } else {
      toast({
        title: 'Scan Error',
        description: 'Failed to access camera. Please check permissions.',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleOpen = () => {
    setScanning(true);
  };

  const handleClose = () => {
    setScanning(false);
    onClose();
  };

  const previewStyle = {
    height: 240,
    width: '100%',
    objectFit: 'cover'
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="md" closeOnOverlayClick={false}>
      <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.5)" />
      <ModalContent borderRadius="12px" overflow="hidden">
        <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="14px" px="20px">
          <HStack spacing="8px">
            <QrCode size={18} color="#1a73e8" />
            <Text fontSize="15px" fontWeight="600" color="#2c3e50">Scan QR Code</Text>
          </HStack>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody p="20px" bg="#F8FAFC">
          <VStack spacing="16px">
            <Box 
              bg="white" 
              borderRadius="8px" 
              overflow="hidden" 
              border="2px solid #e8ecf1"
              w="full"
              position="relative"
            >
              {scanning ? (
                <QrScanner
                  delay={300}
                  style={previewStyle}
                  onError={handleError}
                  onScan={handleScan}
                  facingMode="environment"
                />
              ) : (
                <Center h="240px" bg="#fafbfc" flexDirection="column">
                  <QrCode size={48} color="#b0b8c4" />
                  <Text fontSize="13px" color="#7f8c9b" mt="12px">Camera is off</Text>
                  <Text fontSize="11px" color="#b0b8c4" mt="4px">Click "Start Camera" to begin scanning</Text>
                </Center>
              )}
            </Box>
            
            <Text fontSize="11px" color="#7f8c9b" textAlign="center">
              Position the QR code within the frame to scan
            </Text>
            
            <HStack w="full" spacing="8px">
              <Button
                size="sm"
                flex={1}
                bg={scanning ? "#38a169" : "#1a73e8"}
                color="white"
                _hover={{ bg: scanning ? "#2f855a" : "#1557b0" }}
                onClick={() => setScanning(!scanning)}
              >
                {scanning ? 'Scanning...' : 'Start Camera'}
              </Button>
              <Button
                size="sm"
                flex={1}
                variant="outline"
                borderColor="#e8ecf1"
                color="#5f6b7a"
                _hover={{ bg: "#f5f7fa" }}
                onClick={handleClose}
              >
                Cancel
              </Button>
            </HStack>
          </VStack>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default QRCodeScanner;