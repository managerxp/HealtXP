import React, { useRef } from "react";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Button,
  Box,
  Flex,
  Text,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Divider,
  Badge,
  HStack,
  VStack,
} from "@chakra-ui/react";
import { FaPrint, FaCheckCircle } from "react-icons/fa";
import { useReactToPrint } from "react-to-print";

const DispensingReceiptModal = ({ isOpen, onClose, dispenseData }) => {
  const printRef = useRef(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Pharmacy_Receipt_${dispenseData?.dispense_number || "Receipt"}`,
  });

  if (!dispenseData) return null;

  const items = dispenseData.items || dispenseData.dispensed_items || [];
  const hospitalName = dispenseData.hospital_name || "Hospital Pharmacy";
  const hospitalAddress = dispenseData.hospital_address || "";
  const hospitalContact = dispenseData.hospital_contact || "";

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="3xl" scrollBehavior="inside">
      <ModalOverlay bg="blackAlpha.600" />
      <ModalContent borderRadius="xl" shadow="2xl">
        <ModalHeader borderBottomWidth="1px" borderColor="gray.100" py={4} bg="teal.50">
          <Flex justify="space-between" align="center" pr={6}>
            <HStack spacing={3}>
              <Box color="teal.600" fontSize="2xl">
                <FaCheckCircle />
              </Box>
              <Box>
                <Heading size="md" color="teal.800">
                  Dispensing Receipt
                </Heading>
                <Text fontSize="sm" color="gray.500">
                  Dispense No: {dispenseData.dispense_number}
                </Text>
              </Box>
            </HStack>
            <Badge colorScheme="green" fontSize="sm" px={3} py={1} borderRadius="full">
              {dispenseData.payment_status || "COMPLETED"}
            </Badge>
          </Flex>
        </ModalHeader>
        <ModalCloseButton mt={2} />

        <ModalBody p={6}>
          {/* Printable Container */}
          <Box
            ref={printRef}
            p={6}
            bg="white"
            borderRadius="md"
            borderWidth="1px"
            borderColor="gray.200"
            fontSize="sm"
            color="gray.800"
          >
            {/* Header */}
            <Flex justify="space-between" align="flex-start" borderBottom="2px solid" borderColor="teal.600" pb={4} mb={4}>
              <Box>
                <Heading size="md" color="teal.800">
                  {hospitalName}
                </Heading>
                <Text fontSize="sm" color="gray.600">
                  {hospitalAddress}
                </Text>
                <Text fontSize="sm" color="gray.600">
                  {hospitalContact}
                </Text>
                {dispenseData.drug_license_no && (
                  <Text fontSize="sm" color="gray.600">
                    Drug Licence No: {dispenseData.drug_license_no}
                  </Text>
                )}
              </Box>
              <Box textAlign="right">
                <Heading size="sm" color="gray.700">
                  PHARMACY RECEIPT
                </Heading>
                <Text fontSize="sm" fontWeight="bold" color="teal.700">
                  Invoice #: {dispenseData.invoice_number || "N/A"}
                </Text>
                <Text fontSize="sm" color="gray.500">
                  Date: {new Date(dispenseData.created_at || Date.now()).toLocaleString()}
                </Text>
              </Box>
            </Flex>

            {/* Patient & Dispense Details */}
            <SimpleGrid2Col>
              <Box>
                <Text fontSize="sm" color="gray.500" fontWeight="bold">
                  Patient Information
                </Text>
                <Text fontWeight="bold" fontSize="sm" color="gray.800">
                  {dispenseData.patient_name ||
                    `${dispenseData.first_name || ""} ${dispenseData.last_name || ""}`.trim() ||
                    "Direct / OTC Walk-in"}
                </Text>
                <Text fontSize="sm">
                  <strong>UMR No:</strong> {dispenseData.umr_no || "N/A"}
                </Text>
                {dispenseData.phone && (
                  <Text fontSize="sm">
                    <strong>Phone:</strong> {dispenseData.phone}
                  </Text>
                )}
                {dispenseData.gender && (
                  <Text fontSize="sm">
                    <strong>Gender/Age:</strong> {dispenseData.gender}
                  </Text>
                )}
              </Box>

              <Box textAlign="right">
                <Text fontSize="sm" color="gray.500" fontWeight="bold">
                  Dispense Details
                </Text>
                <Text fontSize="sm">
                  <strong>Store:</strong> {dispenseData.store_name || "Main Pharmacy"}
                </Text>
                <Text fontSize="sm">
                  <strong>Dispense Type:</strong> {dispenseData.dispense_type || "OPD"}
                </Text>
                {dispenseData.prescription_id && (
                  <Text fontSize="sm">
                    <strong>Prescription #:</strong> {dispenseData.prescription_id}
                  </Text>
                )}
                <Text fontSize="sm">
                  <strong>Pharmacist:</strong> {dispenseData.pharmacist_name || "Authorized Pharmacist"}
                </Text>
              </Box>
            </SimpleGrid2Col>

            <Divider my={4} />

            {/* Items Table */}
            <Table size="sm" variant="simple" my={3}>
              <Thead bg="gray.50">
                <Tr>
                  <Th fontSize="sm">#</Th>
                  <Th fontSize="sm">Medicine / Item</Th>
                  <Th fontSize="sm">Batch No</Th>
                  <Th fontSize="sm">Expiry</Th>
                  <Th fontSize="sm" isNumeric>Qty</Th>
                  <Th fontSize="sm" isNumeric>Rate (₹)</Th>
                  <Th fontSize="sm" isNumeric>Total (₹)</Th>
                </Tr>
              </Thead>
              <Tbody>
                {items.map((item, idx) => (
                  <Tr key={idx} _hover={{ bg: "gray.50" }}>
                    <Td fontSize="sm">{idx + 1}</Td>
                    <Td fontSize="sm">
                      <Text fontWeight="bold">{item.item_name || `Medicine #${item.item_id}`}</Text>
                      {item.dosage_instructions && (
                        <Text fontSize="sm" color="gray.500 italic">
                          {item.dosage_instructions}
                        </Text>
                      )}
                    </Td>
                    <Td fontSize="sm">
                      <Badge variant="outline" colorScheme="purple" fontSize="sm">
                        {item.batch_no || "N/A"}
                      </Badge>
                    </Td>
                    <Td fontSize="sm" color="gray.600">
                      {item.expiry_date || "N/A"}
                    </Td>
                    <Td fontSize="sm" isNumeric fontWeight="bold">
                      {item.dispensed_quantity || item.quantity || 0}
                    </Td>
                    <Td fontSize="sm" isNumeric>
                      ₹{parseFloat(item.unit_price || 0).toFixed(2)}
                    </Td>
                    <Td fontSize="sm" isNumeric fontWeight="bold">
                      ₹{parseFloat(item.total_amount || (item.unit_price * (item.dispensed_quantity || 1))).toFixed(2)}
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>

            <Divider my={3} />

            {/* Financial Summary */}
            <Flex justify="flex-end">
              <Box w="280px">
                <Flex justify="space-between" py={1} fontSize="sm">
                  <Text color="gray.600">Subtotal:</Text>
                  <Text fontWeight="bold">₹{parseFloat(dispenseData.subtotal_amount || 0).toFixed(2)}</Text>
                </Flex>
                {parseFloat(dispenseData.discount_amount || 0) > 0 && (
                  <Flex justify="space-between" py={1} fontSize="sm" color="green.600">
                    <Text>Discount:</Text>
                    <Text fontWeight="bold">-₹{parseFloat(dispenseData.discount_amount).toFixed(2)}</Text>
                  </Flex>
                )}
                {parseFloat(dispenseData.tax_amount || 0) > 0 && (
                  <Flex justify="space-between" py={1} fontSize="sm">
                    <Text color="gray.600">Tax:</Text>
                    <Text fontWeight="bold">+₹{parseFloat(dispenseData.tax_amount).toFixed(2)}</Text>
                  </Flex>
                )}
                <Divider my={1} />
                <Flex justify="space-between" py={1} fontSize="md" fontWeight="bold" color="teal.800">
                  <Text>Net Amount:</Text>
                  <Text>₹{parseFloat(dispenseData.net_amount || dispenseData.subtotal_amount || 0).toFixed(2)}</Text>
                </Flex>
              </Box>
            </Flex>

            {/* Footer / Signatures */}
            <Flex justify="space-between" align="flex-end" mt={8} pt={6} borderTop="1px dashed" borderColor="gray.300">
              <Box fontSize="sm" color="gray.500">
                <Text>• Medicines once sold cannot be returned without original receipt.</Text>
                <Text>• Storage: Store in a cool & dry place as directed.</Text>
                <Text>• Computer generated receipt. Valid without physical stamp.</Text>
              </Box>
              <Box textAlign="center" minW="160px">
                <Box borderBottom="1px solid" borderColor="gray.400" mb={1} h="35px" />
                <Text fontSize="sm" fontWeight="bold" color="gray.600">
                  Registered Pharmacist Signature
                </Text>
              </Box>
            </Flex>
          </Box>
        </ModalBody>

        <ModalFooter borderTopWidth="1px" borderColor="gray.100" py={3}>
          <HStack spacing={3}>
            <Button variant="ghost" onClick={onClose} size="sm">
              Close
            </Button>
            <Button colorScheme="teal" leftIcon={<FaPrint />} onClick={handlePrint} size="sm">
              Print Receipt
            </Button>
          </HStack>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

// Simple 2-column flex helper
const SimpleGrid2Col = ({ children }) => (
  <Flex justify="space-between" wrap="wrap" gap={4}>
    {children}
  </Flex>
);

export default DispensingReceiptModal;

