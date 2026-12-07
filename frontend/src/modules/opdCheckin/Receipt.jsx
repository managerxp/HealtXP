import React, { useRef } from 'react';
import {
  Box,
  Text,
  HStack,
  SimpleGrid,
  Divider,
  Button,
  Icon,
  VStack,
  Flex,
} from '@chakra-ui/react';
import { Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

const OPDReceipt = ({ data, onClose }) => {
  const componentRef = useRef();

  const {
    patient_name = '',
    age = '',
    gender = '',
    umr_no = '',
    visit_id = '',
    visit_date = new Date(),
    doctor_name = '',
    department = '',
    qr_code_value = '',
    seq_number = '',
    valid_date = null,
  } = data;

  const formatDate = (date) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDateOnly = (date) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const handlePrint = () => {
    const printContents = componentRef.current.innerHTML;
    const originalContents = document.body.innerHTML;
    
    document.body.innerHTML = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>OPD Receipt</title>
          <style>
            @page {
              margin: 0.5cm;
              size: A4;
              @top-center {
                content: none !important;
              }
              @bottom-center {
                content: none !important;
              }
            }
            @media print {
              body {
                margin: 0;
                padding: 0;
                background: white;
                font-family: 'Times New Roman', serif;
              }
              .no-print {
                display: none !important;
              }
              .receipt-container {
                padding: 20px;
                background: white;
                font-family: 'Times New Roman', serif;
                min-height: 100vh;
              }
              .doctor-section {
                display: flex;
                justify-content: space-between;
                align-items: flex-start;
                margin-bottom: 16px;
              }
              .left-section {
                display: flex;
                flex-direction: column;
                gap: 4px;
              }
              .right-section {
                display: flex;
                flex-direction: column;
                gap: 4px;
                text-align: right;
              }
            }
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
            }
          </style>
        </head>
        <body>
          <div class="receipt-container">
            ${printContents}
          </div>
        </body>
      </html>
    `;
    
    window.print();
    document.body.innerHTML = originalContents;
    window.location.reload();
  };

  return (
    <Box>
      {/* Print Button */}
      <Box mb={4} display="flex" justifyContent="flex-end" gap={2} className="no-print">
        <Button colorScheme="blue" leftIcon={<Icon as={Printer} />} onClick={handlePrint}>
          Print Receipt
        </Button>
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      </Box>

      {/* Receipt Content - Only this prints */}
      <Box
        ref={componentRef}
        bg="white"
        p={8}
        width="210mm"
        mx="auto"
        fontFamily="'Times New Roman', serif"
      >
        {/* TOP SPACE FOR LETTERHEAD - 120px */}
        <Box h="120px" mb={2}>
          {/* Letterhead space */}
        </Box>

        {/* Doctor Name with Seq No - Left Side */}
        {/* Department with Valid Date - Right Side */}
        <Flex justify="space-between" align="flex-start" mb={4}>
          {/* Left Side - Doctor & Seq No */}
          <VStack align="flex-start" spacing={1}>
            <Text fontSize="md" fontWeight="600">
              {doctor_name || 'Unknown Doctor'}
            </Text>
            {seq_number && (
              <Text fontSize="sm" color="gray.600">
                Seq: {seq_number}
              </Text>
            )}
          </VStack>

          {/* Right Side - Department & Valid Date */}
          <VStack align="flex-end" spacing={1}>
            <Text fontSize="sm" color="gray.600">
              {department || 'General'} | {formatDate(visit_date)}
            </Text>
            {valid_date && (
              <Text fontSize="sm" color="gray.600">
                Valid: {formatDateOnly(valid_date)}
              </Text>
            )}
          </VStack>
        </Flex>

        <Divider borderColor="gray.400" my={2} />

        {/* Patient Information - Two Rows with QR Code on Rightmost side */}
        <Box mb={3}>
          <HStack spacing={4} align="flex-start">
            <Box flex="1">
              <SimpleGrid columns={3} spacing={4} mb={2}>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.600">Name</Text>
                  <Text fontSize="md" fontWeight="600">{patient_name || 'N/A'}</Text>
                </Box>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.600">UMR No.</Text>
                  <Text fontSize="md" fontWeight="600">{umr_no || 'N/A'}</Text>
                </Box>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.600">Visit ID</Text>
                  <Text fontSize="md" fontWeight="600">{visit_id || 'N/A'}</Text>
                </Box>
              </SimpleGrid>

              <SimpleGrid columns={3} spacing={4}>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.600">Age</Text>
                  <Text fontSize="md" fontWeight="600">{age || 'N/A'}</Text>
                </Box>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.600">Gender</Text>
                  <Text fontSize="md" fontWeight="600">{gender || 'N/A'}</Text>
                </Box>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.600">Department</Text>
                  <Text fontSize="md" fontWeight="600">{department || 'N/A'}</Text>
                </Box>
              </SimpleGrid>
            </Box>

            {/* QR Code - Rightmost side */}
            {qr_code_value && (
              <Box ml={4} display="flex" flexDirection="column" alignItems="center" justifyContent="center">
                <QRCodeSVG 
                  value={qr_code_value} 
                  size={100}
                  level="H"
                  includeMargin={true}
                />
                <Text fontSize="xs" color="gray.500" mt={1}>
                  {qr_code_value}
                </Text>
              </Box>
            )}
          </HStack>
        </Box>

        <Divider borderColor="gray.400" my={2} />

        {/* LARGE BLANK SPACE FOR PRESCRIPTION - 500px */}
        <Box h="500px" border="1px dashed" borderColor="gray.300" borderRadius="md" p={2}>
          {/* Empty space for doctor to write prescription */}
        </Box>

        {/* Footer - Minimal with Sequence Number */}
        <Box mt={4} pt={2} borderTop="1px solid" borderColor="gray.300">
          <Text fontSize="xs" textAlign="center" color="gray.500">
            This is a computer generated receipt. No signature required.
          </Text>
          {seq_number && (
            <Text fontSize="xs" textAlign="center" color="gray.500" mt={1}>
              Sequence: {seq_number} | Visit: {visit_id}
            </Text>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default OPDReceipt;