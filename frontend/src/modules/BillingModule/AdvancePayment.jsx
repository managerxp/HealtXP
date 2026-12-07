import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Container,
  Flex,
  FormControl,
  FormLabel,
  Grid,
  GridItem,
  Heading,
  Input,
  Select,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  useToast,
  Spinner,
  Card,
  CardBody,
  CardHeader,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Textarea,
  Badge,
} from '@chakra-ui/react';

const API_BASE_URL = import.meta.env.VITE_API_URL;

export const AdvancePayment = () => {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  // Form states
  const [formData, setFormData] = useState({
    patient_id: '',
    casesheet_id: '',
    advance_amount: '',
    currency: 'INR',
    payment_mode: '',
    payment_reference: '',
    remarks: '',
  });

  // Display states
  const [allAdvancePayments, setAllAdvancePayments] = useState([]);
  const [patientAdvancePayments, setPatientAdvancePayments] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeAdmissions, setActiveAdmissions] = useState([]);
  const [selectedAdmission, setSelectedAdmission] = useState(null);

  // Handle form input change
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Submit form
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      // Add created_by and received_by as 1 (will be replaced with auth context later)
      const submitData = {
        ...formData,
        created_by: 1,
        received_by: 1,
      };

      const response = await fetch(`${API_BASE_URL}/advance-payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submitData),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: 'Success',
          description: 'Advance payment created successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        resetForm();
        onClose();
        fetchAllAdvancePayments();
      } else {
        toast({
          title: 'Error',
          description: data.message || 'Failed to create advance payment',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      patient_id: '',
      casesheet_id: '',
      advance_amount: '',
      currency: 'INR',
      payment_mode: '',
      payment_reference: '',
      remarks: '',
    });
    setSelectedAdmission(null);
  };

  // Fetch all advance payments
  const fetchAllAdvancePayments = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/advance-payments`);
      const data = await response.json();

      if (data.success) {
        setAllAdvancePayments(data.data);
      } else {
        toast({
          title: 'Error',
          description: data.message || 'Failed to fetch advance payments',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch advance payments by patient
  const fetchAdvancePaymentsByPatient = async (patientId) => {
    if (!patientId) {
      toast({
        title: 'Error',
        description: 'Please enter a patient ID',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/advance-payments/patient/${patientId}`);
      const data = await response.json();

      if (data.success) {
        setPatientAdvancePayments(data.data);
        toast({
          title: 'Success',
          description: `Found ${data.count} advance payment(s) for patient`,
          status: 'success',
          duration: 2000,
          isClosable: true,
        });
      } else {
        toast({
          title: 'Error',
          description: data.message || 'Failed to fetch advance payments',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Load all advance payments and active admissions on mount
  useEffect(() => {
    fetchAllAdvancePayments();
    fetchActiveAdmissions();
  }, []);

  // Fetch active admissions
  const fetchActiveAdmissions = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/admissions/active-admissions/details`);
      const data = await response.json();

      if (data.success) {
        setActiveAdmissions(data.activeAdmissionsDetails);
      } else {
        toast({
          title: 'Error',
          description: data.message || 'Failed to fetch active admissions',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Handle patient selection
  const handlePatientSelect = (e) => {
    const admissionId = parseInt(e.target.value);
    const admission = activeAdmissions.find(a => a.admission_id === admissionId);
    
    if (admission) {
      setSelectedAdmission(admission);
      setFormData((prev) => ({
        ...prev,
        patient_id: admission.patient_id,
        casesheet_id: admission.case_sheet_id,
      }));
    } else {
      setSelectedAdmission(null);
      setFormData((prev) => ({
        ...prev,
        patient_id: '',
        casesheet_id: '',
      }));
    }
  };

  return (
    <Container maxW="100%" py={6} px={6}>
      <Flex justify="space-between" align="center" mb={8}>
        <Heading as="h1" size="lg" color="teal.600">
          Advance Payment Management
        </Heading>
        <Button
          colorScheme="teal"
          size="lg"
          onClick={onOpen}
        >
          + Create Advance Payment
        </Button>
      </Flex>

      {/* Create Advance Payment Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Create Advance Payment</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <form>
              <Grid templateColumns="repeat(2, 1fr)" gap={4} mb={4}>
                <GridItem colSpan={2}>
                  <FormControl isRequired>
                    <FormLabel>Select Patient (Active Admission)</FormLabel>
                    <Select
                      placeholder="Select a patient"
                      onChange={handlePatientSelect}
                      value={selectedAdmission?.admission_id || ''}
                    >
                      {activeAdmissions.map((admission) => (
                        <option key={admission.admission_id} value={admission.admission_id}>
                          {admission.patient_name} - {admission.gender} - {admission.age}y - Bed: {admission.bed_number} ({admission.complete_location})
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                </GridItem>

                {selectedAdmission && (
                  <GridItem colSpan={2}>
                    <Box p={4} bg="teal.50" borderRadius="md" border="1px" borderColor="teal.200">
                      <Grid templateColumns="repeat(3, 1fr)" gap={4}>
                        <Box>
                          <Text fontSize="sm" color="gray.600">Patient ID</Text>
                          <Text fontWeight="bold">{selectedAdmission.patient_id}</Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">Casesheet ID</Text>
                          <Text fontWeight="bold">{selectedAdmission.case_sheet_id}</Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">Blood Group</Text>
                          <Text fontWeight="bold">{selectedAdmission.blood_group}</Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">Admission ID</Text>
                          <Text fontWeight="bold">{selectedAdmission.admission_id}</Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">Admission Type</Text>
                          <Text fontWeight="bold">{selectedAdmission.admission_type}</Text>
                        </Box>
                        <Box>
                          <Text fontSize="sm" color="gray.600">Status</Text>
                          <Badge colorScheme="green">{selectedAdmission.status}</Badge>
                        </Box>
                      </Grid>
                    </Box>
                  </GridItem>
                )}

                <FormControl isRequired>
                  <FormLabel>Advance Amount</FormLabel>
                  <Input
                    type="number"
                    step="0.01"
                    name="advance_amount"
                    value={formData.advance_amount}
                    onChange={handleInputChange}
                    placeholder="Enter advance amount"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Currency</FormLabel>
                  <Select
                    name="currency"
                    value={formData.currency}
                    onChange={handleInputChange}
                  >
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Payment Mode</FormLabel>
                  <Select
                    name="payment_mode"
                    value={formData.payment_mode}
                    onChange={handleInputChange}
                  >
                    <option value="">Select payment mode</option>
                    <option value="Cash">Cash</option>
                    <option value="Check">Check</option>
                    <option value="Credit Card">Credit Card</option>
                    <option value="Debit Card">Debit Card</option>
                    <option value="Online Transfer">Online Transfer</option>
                    <option value="UPI">UPI</option>
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Payment Reference</FormLabel>
                  <Input
                    type="text"
                    name="payment_reference"
                    value={formData.payment_reference}
                    onChange={handleInputChange}
                    placeholder="Enter payment reference (optional)"
                  />
                </FormControl>
              </Grid>

              <FormControl mb={4}>
                <FormLabel>Remarks</FormLabel>
                <Textarea
                  name="remarks"
                  value={formData.remarks}
                  onChange={handleInputChange}
                  placeholder="Enter any remarks (optional)"
                  rows={3}
                />
              </FormControl>
            </form>
          </ModalBody>

          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              Cancel
            </Button>
            <Button
              colorScheme="teal"
              isLoading={submitting}
              onClick={handleSubmit}
            >
              Create Payment
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Tabs for displaying data */}
      <Tabs variant="enclosed" colorScheme="teal">
        <TabList>
          <Tab>All Advance Payments</Tab>
          <Tab>Search by Patient</Tab>
        </TabList>

        <TabPanels>
          {/* All Advance Payments Tab */}
          <TabPanel>
            <Card>
              <CardHeader>
                <Heading as="h2" size="md">
                  All Advance Payments
                </Heading>
              </CardHeader>
              <CardBody>
                {loading ? (
                  <Flex justify="center" align="center" py={10}>
                    <Spinner
                      thickness="4px"
                      speed="0.65s"
                      emptyColor="gray.200"
                      color="teal.500"
                      size="lg"
                    />
                  </Flex>
                ) : allAdvancePayments.length > 0 ? (
                  <Box overflowX="auto">
                    <Table variant="striped" colorScheme="teal">
                      <Thead>
                        <Tr>
                          <Th>ID</Th>
                          <Th>Patient ID</Th>
                          <Th>Amount</Th>
                          <Th>Currency</Th>
                          <Th>Payment Mode</Th>
                          <Th>Reference</Th>
                          <Th>Received By</Th>
                          <Th>Received At</Th>
                          <Th>Remarks</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {allAdvancePayments.map((payment) => (
                          <Tr key={payment.advance_payment_id}>
                            <Td fontWeight="bold">{payment.advance_payment_id}</Td>
                            <Td>{payment.patient_id}</Td>
                            <Td isNumeric fontWeight="bold">
                              {parseFloat(payment.amount).toFixed(2)}
                            </Td>
                            <Td>{payment.currency}</Td>
                            <Td>
                              <Badge colorScheme="blue">
                                {payment.payment_mode}
                              </Badge>
                            </Td>
                            <Td>{payment.payment_reference || '-'}</Td>
                            <Td>{payment.received_by || '-'}</Td>
                            <Td fontSize="sm">
                              {new Date(payment.received_at).toLocaleDateString()}
                            </Td>
                            <Td fontSize="sm">{payment.remarks || '-'}</Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                ) : (
                  <Text textAlign="center" py={10} color="gray.500">
                    No advance payments found
                  </Text>
                )}
              </CardBody>
            </Card>
          </TabPanel>

          {/* Search by Patient Tab */}
          <TabPanel>
            <Card mb={6}>
              <CardHeader>
                <Heading as="h2" size="md">
                  Search Advance Payments by Patient
                </Heading>
              </CardHeader>
              <CardBody>
                <Flex gap={4}>
                  <FormControl flex={1}>
                    <FormLabel>Patient ID</FormLabel>
                    <Input
                      type="number"
                      value={selectedPatientId}
                      onChange={(e) => setSelectedPatientId(e.target.value)}
                      placeholder="Enter patient ID"
                    />
                  </FormControl>
                  <Button
                    colorScheme="teal"
                    alignSelf="flex-end"
                    onClick={() => fetchAdvancePaymentsByPatient(selectedPatientId)}
                    isLoading={loading}
                  >
                    Search
                  </Button>
                </Flex>
              </CardBody>
            </Card>

            {patientAdvancePayments.length > 0 && (
              <Card>
                <CardHeader>
                  <Heading as="h2" size="md">
                    Results for Patient ID: {selectedPatientId}
                  </Heading>
                </CardHeader>
                <CardBody>
                  <Box overflowX="auto">
                    <Table variant="striped" colorScheme="teal">
                      <Thead>
                        <Tr>
                          <Th>ID</Th>
                          <Th>Amount</Th>
                          <Th>Currency</Th>
                          <Th>Payment Mode</Th>
                          <Th>Reference</Th>
                          <Th>Received By</Th>
                          <Th>Received At</Th>
                          <Th>Remarks</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {patientAdvancePayments.map((payment) => (
                          <Tr key={payment.advance_payment_id}>
                            <Td fontWeight="bold">{payment.advance_payment_id}</Td>
                            <Td isNumeric fontWeight="bold">
                              {parseFloat(payment.amount).toFixed(2)}
                            </Td>
                            <Td>{payment.currency}</Td>
                            <Td>
                              <Badge colorScheme="blue">
                                {payment.payment_mode}
                              </Badge>
                            </Td>
                            <Td>{payment.payment_reference || '-'}</Td>
                            <Td>{payment.received_by || '-'}</Td>
                            <Td fontSize="sm">
                              {new Date(payment.received_at).toLocaleDateString()}
                            </Td>
                            <Td fontSize="sm">{payment.remarks || '-'}</Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                </CardBody>
              </Card>
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>
    </Container>
  );
};

export default AdvancePayment;
