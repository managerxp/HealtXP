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
import { useReactToPrint } from 'react-to-print';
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
    queue_stage = '',
    nurse_queue_no = null,
    doctor_queue_no = null,
    valid_date = null,
    charges = [],
    total_amount = 0,
    payment_mode = '',
    payment_reference = '',
    invoice_number = '',
  } = data;
  const trackUrl = visit_id && visit_id !== 'N/A' ? `${window.location.origin}/queue/${encodeURIComponent(visit_id)}` : '';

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

  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    documentTitle: 'OPD Receipt',
    pageStyle: '@page { size: A4; margin: 0.5cm; }',
  });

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
        width="100%" maxW="210mm"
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
            {doctor_queue_no ? (
              <Text fontSize="sm" color="gray.700" fontWeight="600">
                Doctor Queue: #{String(doctor_queue_no).padStart(5, '0')}
              </Text>
            ) : nurse_queue_no ? (
              <Text fontSize="sm" color="gray.700" fontWeight="600">
                Nurse Queue: #{String(nurse_queue_no).padStart(5, '0')}
              </Text>
            ) : seq_number ? (
              <Text fontSize="sm" color="gray.600">
                Seq: {seq_number}
              </Text>
            ) : null}
            {queue_stage && (
              <Text fontSize="sm" color="gray.500">
                Stage: {queue_stage === 'nurse_queue' ? 'Nurse Vitals & Exam' : 'Doctor Consultation'}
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
                  <Text fontSize="sm" fontWeight="bold" color="gray.600">Name</Text>
                  <Text fontSize="md" fontWeight="600">{patient_name || 'N/A'}</Text>
                </Box>
                <Box>
                  <Text fontSize="sm" fontWeight="bold" color="gray.600">UMR No.</Text>
                  <Text fontSize="md" fontWeight="600">{umr_no || 'N/A'}</Text>
                </Box>
                <Box>
                  <Text fontSize="sm" fontWeight="bold" color="gray.600">Visit ID</Text>
                  <Text fontSize="md" fontWeight="600">{visit_id || 'N/A'}</Text>
                </Box>
              </SimpleGrid>

              <SimpleGrid columns={3} spacing={4}>
                <Box>
                  <Text fontSize="sm" fontWeight="bold" color="gray.600">Age</Text>
                  <Text fontSize="md" fontWeight="600">{age || 'N/A'}</Text>
                </Box>
                <Box>
                  <Text fontSize="sm" fontWeight="bold" color="gray.600">Gender</Text>
                  <Text fontSize="md" fontWeight="600">{gender || 'N/A'}</Text>
                </Box>
                <Box>
                  <Text fontSize="sm" fontWeight="bold" color="gray.600">Department</Text>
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
                <Text fontSize="sm" color="gray.500" mt={1}>
                  {qr_code_value}
                </Text>
              </Box>
            )}
          </HStack>
        </Box>

        {charges.length > 0 && (
          <Box mb={3}>
            <Text fontSize="sm" fontWeight="bold" color="gray.600" mb={1}>Charges{invoice_number && invoice_number !== 'N/A' ? ` (Bill ${invoice_number})` : ''}</Text>
            {charges.map((c) => (
              <Flex key={c.label} justify="space-between" fontSize="md"><Text>{c.label}</Text><Text>₹{Number(c.amount).toFixed(2)}</Text></Flex>
            ))}
            <Flex justify="space-between" fontSize="md" fontWeight="700" borderTop="1px solid" borderColor="gray.300" mt={1} pt={1}>
              <Text>Total{payment_mode ? ` paid by ${String(payment_mode).replace(/_/g, ' ')}` : ''}{payment_reference ? ` (ref ${payment_reference})` : ''}</Text>
              <Text>₹{Number(total_amount).toFixed(2)}</Text>
            </Flex>
          </Box>
        )}

        <Divider borderColor="gray.400" my={2} />

        {/* LARGE BLANK SPACE FOR PRESCRIPTION - 500px */}
        <Box h="500px" border="1px dashed" borderColor="gray.300" borderRadius="md" p={2}>
          {/* Empty space for doctor to write prescription */}
        </Box>

        {/* Footer - Minimal with Sequence Number */}
        <Box mt={4} pt={2} borderTop="1px solid" borderColor="gray.300">
          <Text fontSize="sm" textAlign="center" color="gray.500">
            This is a computer generated receipt. No signature required.
          </Text>
          {seq_number && (
            <Text fontSize="sm" textAlign="center" color="gray.500" mt={1}>
              Sequence: {seq_number} | Visit: {visit_id}
            </Text>
          )}
          {trackUrl && (
            <Flex align="center" justify="center" gap={3} mt={2}>
              <QRCodeSVG value={trackUrl} size={70} level="M" />
              <Text fontSize="sm" color="gray.600" textAlign="left">Scan to see your token<br />on your phone</Text>
            </Flex>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default OPDReceipt;