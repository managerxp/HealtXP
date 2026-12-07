// DrugIssueForm.jsx
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  VStack,
  HStack,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Button,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Divider,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  useToast,
  Flex,
  Icon,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Tag,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  SimpleGrid,
  Spinner,
  Progress,
  Radio,
  RadioGroup,
  Stack,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Select
} from '@chakra-ui/react';
import {
  FaUserInjured,
  FaFilePrescription,
  FaMedkit,
  FaWarehouse,
  FaCheckCircle,
  FaArrowLeft,
  FaSave,
  FaCalendarAlt,
  FaPills,
  FaCheck,
  FaTimes,
  FaCreditCard,
  FaMoneyBillWave,
  FaMobileAlt,
  FaQrcode,
  FaReceipt,
  FaPrint
} from 'react-icons/fa';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';

const BaseUrl = import.meta.env.VITE_API_URL;

const DrugIssueForm = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [fulfillment, setFulfillment] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [summary, setSummary] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [issueData, setIssueData] = useState({
    fulfillment_id: '',
    patient_id: '',
    hospital_id: 1,
    medicines_issued: [],
    remarks: '',
    issued_by: 1,
    payment_method: '',
    payment_reference: '',
    total_amount: 0
  });
  const [paymentStep, setPaymentStep] = useState('review'); // 'review', 'payment', 'complete'
  const [showSuccess, setShowSuccess] = useState(false);
  const [transactionSummary, setTransactionSummary] = useState(null);
  const [redirectCountdown, setRedirectCountdown] = useState(5);

  useEffect(() => {
    const fulfillmentId = location.state?.fulfillmentId || location.pathname.split('/').pop();
    if (fulfillmentId && fulfillmentId !== 'new') {
      fetchFulfillmentDetails(fulfillmentId);
    } else {
      toast({
        title: 'Error',
        description: 'No fulfillment ID provided',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      navigate('/drug-issues');
    }
  }, [location]);

  useEffect(() => {
    if (showSuccess && redirectCountdown > 0) {
      const timer = setTimeout(() => {
        setRedirectCountdown(redirectCountdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (showSuccess && redirectCountdown === 0) {
      navigate('/drug-issues');
    }
  }, [showSuccess, redirectCountdown, navigate]);

  const fetchFulfillmentDetails = async (fulfillmentId) => {
    try {
      setLoading(true);
      const response = await axios.get(`${BaseUrl}/prescription-fulfillments/${fulfillmentId}`);
      if (response.data.success) {
        const data = response.data.data;
        setFulfillment(data.fulfillment);
        setInvoices(data.invoices || []);
        setSummary(data.summary);
        
        // Select the first unpaid invoice
        const unpaidInvoice = data.invoices?.find(inv => !inv.is_paid);
        if (unpaidInvoice) {
          setSelectedInvoice(unpaidInvoice);
        } else if (data.invoices?.length > 0) {
          setSelectedInvoice(data.invoices[0]);
        }

        // Prepare issue data
        const medications = data.fulfillment.medications_dispensed.map(med => ({
          ...med,
          dispensed_quantity: med.quantity_dispensed || 0,
          item_id: med.item_id,
          store_id: med.store_id,
          batch_no: med.batch_number || '',
          rate: med.rate || med.unit_price || 0,
          item_name: med.item_name || med.drug_name,
          quantity_prescribed: med.quantity_prescribed || med.quantity_dispensed || 0
        }));

        setIssueData({
          fulfillment_id: data.fulfillment.fulfillment_id,
          patient_id: data.fulfillment.patient_id,
          hospital_id: data.fulfillment.hospital_id || 1,
          medicines_issued: medications,
          remarks: '',
          issued_by: 1,
          payment_method: '',
          payment_reference: '',
          total_amount: data.summary?.total_amount || 0
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to fetch fulfillment details',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      navigate('/drug-issues');
    } finally {
      setLoading(false);
    }
  };

  const handleQuantityChange = (index, value) => {
    const updatedMedicines = [...issueData.medicines_issued];
    updatedMedicines[index].dispensed_quantity = parseFloat(value) || 0;
    setIssueData({
      ...issueData,
      medicines_issued: updatedMedicines
    });
  };

  const handleBatchChange = (index, value) => {
    const updatedMedicines = [...issueData.medicines_issued];
    updatedMedicines[index].batch_no = value;
    setIssueData({
      ...issueData,
      medicines_issued: updatedMedicines
    });
  };

  const handlePaymentMethodChange = (value) => {
    setIssueData({
      ...issueData,
      payment_method: value,
      payment_reference: value === 'cash' ? `CASH-${Date.now()}` : ''
    });
  };

  const handlePaymentReferenceChange = (value) => {
    setIssueData({
      ...issueData,
      payment_reference: value
    });
  };

  const validatePayment = () => {
    if (!issueData.payment_method) {
      toast({
        title: 'Payment Method Required',
        description: 'Please select a payment method',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return false;
    }

    if (!issueData.payment_reference) {
      toast({
        title: 'Payment Reference Required',
        description: 'Please provide payment reference/transaction ID',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return false;
    }

    return true;
  };

  const validateMedications = () => {
    const missingFields = [];
    issueData.medicines_issued.forEach((med, idx) => {
      if (!med.dispensed_quantity || med.dispensed_quantity <= 0) {
        missingFields.push(`Quantity for ${med.drug_name || med.item_name}`);
      }
      if (!med.batch_no || med.batch_no.trim() === '') {
        missingFields.push(`Batch No for ${med.drug_name || med.item_name}`);
      }
    });

    if (missingFields.length > 0) {
      toast({
        title: 'Validation Error',
        description: `Please fill: ${missingFields.join(', ')}`,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
      return false;
    }

    return true;
  };

  const handlePaymentAndIssue = async () => {
    // First validate payment
    if (!validatePayment()) return;
    if (!validateMedications()) return;

    try {
      setProcessingPayment(true);
      
      // Prepare final data
      const finalData = {
        ...issueData,
        total_amount: calculateTotalValue()
      };

      const response = await axios.post(`${BaseUrl}/drug-issues`, finalData);
      
      if (response.data.success) {
        const summary = {
          totalItems: calculateTotalItems(),
          totalValue: calculateTotalValue(),
          medicinesCount: issueData.medicines_issued.length,
          patientId: fulfillment.patient_id,
          referenceNo: response.data.data.drug_issue?.issue_id || `DIG-${Date.now()}`,
          invoiceNumber: response.data.data.pharmacy_invoice?.invoice_number || '',
          paymentMethod: issueData.payment_method,
          paymentReference: issueData.payment_reference
        };
        
        setTransactionSummary(summary);
        setPaymentStep('complete');
        setShowSuccess(true);
        setRedirectCountdown(5);
        
        toast({
          title: 'Success',
          description: 'Payment processed and drugs issued successfully',
          status: 'success',
          duration: 2000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to process payment and issue drugs',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setProcessingPayment(false);
    }
  };

  const calculateTotalItems = () => {
    return issueData.medicines_issued.reduce((total, med) => total + (med.dispensed_quantity || 0), 0);
  };

  const calculateTotalValue = () => {
    return issueData.medicines_issued.reduce((total, med) => 
      total + ((med.dispensed_quantity || 0) * (med.rate || med.unit_price || 0)), 0
    );
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const formatCurrency = (amount) => {
    return `₹${parseFloat(amount || 0).toFixed(2)}`;
  };

  const getPaymentMethodIcon = (method) => {
    switch(method) {
      case 'cash': return FaMoneyBillWave;
      case 'card': return FaCreditCard;
      case 'upi': return FaMobileAlt;
      case 'insurance': return FaReceipt;
      default: return FaQrcode;
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minH="60vh">
        <Spinner size="xl" color="blue.500" thickness="4px" />
      </Box>
    );
  }

  if (!fulfillment) {
    return null;
  }

  // Success View
  if (showSuccess && transactionSummary) {
    return (
      <Container maxW="container.md" py={8}>
        <Card boxShadow="2xl" borderRadius="xl">
          <CardHeader bg="green.50" borderTopRadius="xl">
            <Flex align="center" gap={3}>
              <Icon as={FaCheckCircle} boxSize={8} color="green.500" />
              <Box>
                <Heading size="lg" color="green.800">Payment & Issue Complete</Heading>
                <Text color="green.600" mt={1}>Payment processed and drugs issued successfully</Text>
              </Box>
            </Flex>
          </CardHeader>
          
          <CardBody>
            <VStack spacing={6} align="stretch">
              <Alert status="success" borderRadius="lg">
                <AlertIcon />
                <Box>
                  <AlertTitle>Transaction Complete!</AlertTitle>
                  <AlertDescription>
                    Payment has been processed and drugs have been issued. Stock updated in system.
                  </AlertDescription>
                </Box>
              </Alert>
              
              <Card variant="outline" borderColor="green.200">
                <CardHeader bg="green.50" py={3}>
                  <Heading size="md">Transaction Summary</Heading>
                </CardHeader>
                <CardBody>
                  <SimpleGrid columns={2} spacing={4}>
                    <Stat>
                      <StatLabel>Items Issued</StatLabel>
                      <StatNumber>{transactionSummary.totalItems}</StatNumber>
                    </Stat>
                    <Stat>
                      <StatLabel>Total Amount</StatLabel>
                      <StatNumber color="green.600">{formatCurrency(transactionSummary.totalValue)}</StatNumber>
                    </Stat>
                    <Stat>
                      <StatLabel>Payment Method</StatLabel>
                      <StatNumber fontSize="md" textTransform="capitalize">
                        {transactionSummary.paymentMethod}
                      </StatNumber>
                    </Stat>
                    <Stat>
                      <StatLabel>Reference</StatLabel>
                      <StatNumber fontSize="sm">{transactionSummary.paymentReference}</StatNumber>
                    </Stat>
                  </SimpleGrid>
                  
                  <Box mt={4} p={3} bg="blue.50" borderRadius="md">
                    <VStack align="start" spacing={1}>
                      <Text fontWeight="semibold" color="blue.700">
                        Invoice #{transactionSummary.invoiceNumber}
                      </Text>
                      <Text fontSize="sm" color="blue.600">
                        Issue ID: {transactionSummary.referenceNo}
                      </Text>
                    </VStack>
                  </Box>
                </CardBody>
              </Card>
              
              <Box textAlign="center" py={4}>
                <Progress 
                  value={(5 - redirectCountdown) * 20} 
                  colorScheme="green" 
                  size="sm" 
                  borderRadius="full"
                  mb={3}
                />
                <Text color="gray.600" fontSize="sm">
                  Redirecting to drug issues list in {redirectCountdown} seconds...
                </Text>
              </Box>
            </VStack>
          </CardBody>
          
          <CardFooter borderTop="1px solid" borderColor="gray.200">
            <Flex gap={4} width="full" justify="center">
              <Button
                colorScheme="blue"
                onClick={() => navigate('/drug-issues')}
                size="lg"
              >
                Go to Issues List Now
              </Button>
              <Button
                leftIcon={<FaPrint />}
                variant="outline"
                onClick={() => window.print()}
                size="lg"
              >
                Print Receipt
              </Button>
            </Flex>
          </CardFooter>
        </Card>
      </Container>
    );
  }

  // Main Form View
  return (
    <Container maxW="container.xl" py={8}>
      <Box mb={8}>
        <Flex align="center" gap={4} mb={4}>
          <Button
            leftIcon={<FaArrowLeft />}
            variant="outline"
            onClick={() => navigate('/drug-issues')}
          >
            Back to List
          </Button>
          <Heading size="xl" color="gray.700">Payment & Drug Issue</Heading>
        </Flex>

        {/* Summary Cards */}
        <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} mb={6}>
          <Card bg="blue.50" borderLeft="4px solid" borderColor="blue.400">
            <CardBody>
              <Stat>
                <StatLabel>Patient</StatLabel>
                <StatNumber fontSize="lg">#{fulfillment.patient_id}</StatNumber>
                <StatHelpText fontSize="sm">{fulfillment.patient_name || 'Unknown'}</StatHelpText>
              </Stat>
            </CardBody>
          </Card>
          
          <Card bg="green.50" borderLeft="4px solid" borderColor="green.400">
            <CardBody>
              <Stat>
                <StatLabel>Total Amount</StatLabel>
                <StatNumber fontSize="lg" color="green.600">
                  {formatCurrency(summary?.total_amount || 0)}
                </StatNumber>
                <StatHelpText>
                  {summary?.total_invoices || 0} invoice(s)
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>
          
          <Card bg="yellow.50" borderLeft="4px solid" borderColor="yellow.400">
            <CardBody>
              <Stat>
                <StatLabel>Medications</StatLabel>
                <StatNumber fontSize="lg">
                  {issueData.medicines_issued.length}
                </StatNumber>
                <StatHelpText>
                  Total Items: {calculateTotalItems()}
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>

          <Card bg="purple.50" borderLeft="4px solid" borderColor="purple.400">
            <CardBody>
              <Stat>
                <StatLabel>Payment Status</StatLabel>
                <Badge colorScheme={selectedInvoice?.is_paid ? "green" : "red"} fontSize="lg" px={3} py={1}>
                  {selectedInvoice?.is_paid ? 'Paid' : 'Pending'}
                </Badge>
                <StatHelpText>
                  Invoice: {selectedInvoice?.invoice_number || 'N/A'}
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>
        </SimpleGrid>
      </Box>

      {/* Payment Section */}
      <Card mb={6} boxShadow="lg" borderRadius="lg" borderColor="blue.200" borderWidth={2}>
        <CardHeader bg="blue.50" borderTopRadius="lg" borderBottom="1px solid" borderColor="blue.200">
          <Flex align="center" gap={3}>
            <Icon as={FaCreditCard} boxSize={5} color="blue.600" />
            <Heading size="md">Payment Details</Heading>
          </Flex>
          <Text fontSize="sm" color="gray.600" mt={1}>
            Complete payment before issuing medications
          </Text>
        </CardHeader>
        
        <CardBody>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
            <FormControl isRequired>
              <FormLabel>Payment Method</FormLabel>
              <RadioGroup
                value={issueData.payment_method}
                onChange={handlePaymentMethodChange}
              >
                <Stack direction="column" spacing={3}>
                  <Radio value="cash">
                    <Flex align="center" gap={2}>
                      <Icon as={FaMoneyBillWave} color="green.500" />
                      <Text>Cash</Text>
                    </Flex>
                  </Radio>
                  <Radio value="card">
                    <Flex align="center" gap={2}>
                      <Icon as={FaCreditCard} color="blue.500" />
                      <Text>Card</Text>
                    </Flex>
                  </Radio>
                  <Radio value="upi">
                    <Flex align="center" gap={2}>
                      <Icon as={FaMobileAlt} color="purple.500" />
                      <Text>UPI</Text>
                    </Flex>
                  </Radio>
                  <Radio value="insurance">
                    <Flex align="center" gap={2}>
                      <Icon as={FaReceipt} color="orange.500" />
                      <Text>Insurance</Text>
                    </Flex>
                  </Radio>
                </Stack>
              </RadioGroup>
            </FormControl>

            <VStack spacing={4} align="stretch">
              <FormControl isRequired>
                <FormLabel>Payment Reference / Transaction ID</FormLabel>
                <Input
                  value={issueData.payment_reference}
                  onChange={(e) => handlePaymentReferenceChange(e.target.value)}
                  placeholder="Enter payment reference or transaction ID"
                  bg="white"
                />
              </FormControl>

              <FormControl>
                <FormLabel>Total Amount to Pay</FormLabel>
                <Input
                  value={formatCurrency(calculateTotalValue())}
                  isReadOnly
                  bg="gray.50"
                  fontWeight="bold"
                  fontSize="lg"
                  color="green.600"
                />
              </FormControl>

              {issueData.payment_method && (
                <Alert status="info" borderRadius="md">
                  <AlertIcon />
                  <Box>
                    <Text fontWeight="medium">
                      {issueData.payment_method === 'cash' && 'Cash payment will be recorded'}
                      {issueData.payment_method === 'card' && 'Card payment requires transaction reference'}
                      {issueData.payment_method === 'upi' && 'UPI payment requires transaction ID'}
                      {issueData.payment_method === 'insurance' && 'Insurance claim reference required'}
                    </Text>
                    <Text fontSize="sm" color="gray.600">
                      Please ensure payment is processed before issuing drugs
                    </Text>
                  </Box>
                </Alert>
              )}
            </VStack>
          </SimpleGrid>
        </CardBody>
      </Card>

      {/* Medications Table */}
      <Card mb={6} boxShadow="lg" borderRadius="lg">
        <CardHeader bg="gray.50" borderTopRadius="lg" borderBottom="1px solid" borderColor="gray.200">
          <Flex align="center" gap={3}>
            <Icon as={FaMedkit} boxSize={5} color="blue.600" />
            <Heading size="md">Medications to Issue</Heading>
          </Flex>
          <Text fontSize="sm" color="gray.600" mt={1}>
            Review and confirm batch numbers and quantities for each medication
          </Text>
        </CardHeader>
        
        <CardBody p={0}>
          <Box overflowX="auto">
            <Table variant="simple" size="md">
              <Thead bg="blue.50">
                <Tr>
                  <Th>Drug Details</Th>
                  <Th>Dosage & Frequency</Th>
                  <Th isNumeric>Prescribed</Th>
                  <Th>Batch No</Th>
                  <Th>Store</Th>
                  <Th isNumeric>Rate</Th>
                  <Th isNumeric>Issue Qty</Th>
                  <Th isNumeric>Amount</Th>
                  <Th>Status</Th>
                </Tr>
              </Thead>
              <Tbody>
                {issueData.medicines_issued.map((medicine, index) => (
                  <Tr key={index} _hover={{ bg: 'gray.50' }}>
                    <Td>
                      <VStack align="start" spacing={1}>
                        <Text fontWeight="semibold">{medicine.drug_name || medicine.item_name}</Text>
                        <Text fontSize="sm" color="gray.600">{medicine.item_name}</Text>
                        {medicine.expiry_date && (
                          <Badge 
                            colorScheme={new Date(medicine.expiry_date) > new Date() ? "green" : "red"}
                            size="sm"
                          >
                            <Flex align="center" gap={1}>
                              <FaCalendarAlt size={10} />
                              Exp: {formatDate(medicine.expiry_date)}
                            </Flex>
                          </Badge>
                        )}
                      </VStack>
                    </Td>
                    
                    <Td>
                      <VStack align="start" spacing={1}>
                        <Tag colorScheme="blue" size="sm">{medicine.dosage}</Tag>
                        <Tag colorScheme="teal" size="sm">{medicine.frequency}</Tag>
                        {medicine.food_timing && (
                          <Tag colorScheme="orange" size="sm">{medicine.food_timing}</Tag>
                        )}
                      </VStack>
                    </Td>
                    
                    <Td isNumeric>
                      <Badge colorScheme="blue" fontSize="md" px={3} py={1} borderRadius="md">
                        {medicine.quantity_prescribed}
                      </Badge>
                    </Td>
                    
                    <Td>
                      <Input
                        value={medicine.batch_no || ''}
                        onChange={(e) => handleBatchChange(index, e.target.value)}
                        placeholder="Enter batch"
                        size="sm"
                        width="100px"
                        isRequired
                      />
                    </Td>
                    
                    <Td>
                      <Tag colorScheme="purple" size="sm">
                        <Flex align="center" gap={1}>
                          <FaWarehouse />
                          {medicine.store_name}
                        </Flex>
                      </Tag>
                    </Td>
                    
                    <Td isNumeric>
                      <Text fontWeight="medium">{formatCurrency(medicine.rate || medicine.unit_price)}</Text>
                    </Td>
                    
                    <Td isNumeric>
                      <NumberInput
                        value={medicine.dispensed_quantity}
                        onChange={(value) => handleQuantityChange(index, value)}
                        min={0}
                        max={medicine.quantity_prescribed}
                        width="90px"
                        size="sm"
                        isRequired
                      >
                        <NumberInputField />
                        <NumberInputStepper>
                          <NumberIncrementStepper />
                          <NumberDecrementStepper />
                        </NumberInputStepper>
                      </NumberInput>
                    </Td>
                    
                    <Td isNumeric>
                      <Text fontWeight="semibold" color="green.600">
                        {formatCurrency((medicine.dispensed_quantity || 0) * (medicine.rate || medicine.unit_price || 0))}
                      </Text>
                    </Td>
                    
                    <Td>
                      <Badge 
                        colorScheme={
                          medicine.dispensed_quantity === medicine.quantity_prescribed ? "green" : 
                          medicine.dispensed_quantity > 0 ? "yellow" : "gray"
                        }
                        borderRadius="full"
                        px={3}
                        py={1}
                        fontSize="sm"
                      >
                        {medicine.dispensed_quantity === medicine.quantity_prescribed ? 'Full' :
                         medicine.dispensed_quantity > 0 ? 'Partial' : 'Pending'}
                      </Badge>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        </CardBody>
        
        <CardFooter bg="gray.50" borderTop="1px solid" borderColor="gray.200">
          <SimpleGrid columns={3} spacing={6} width="full">
            <Box textAlign="center">
              <Text fontSize="sm" color="gray.600">Total Items</Text>
              <Text fontSize="xl" fontWeight="bold" color="blue.600">
                {calculateTotalItems()}
              </Text>
            </Box>
            <Box textAlign="center">
              <Text fontSize="sm" color="gray.600">Total Value</Text>
              <Text fontSize="xl" fontWeight="bold" color="green.600">
                {formatCurrency(calculateTotalValue())}
              </Text>
            </Box>
            <Box textAlign="center">
              <Text fontSize="sm" color="gray.600">Medications</Text>
              <Text fontSize="xl" fontWeight="bold" color="purple.600">
                {issueData.medicines_issued.length}
              </Text>
            </Box>
          </SimpleGrid>
        </CardFooter>
      </Card>

      {/* Issue Details */}
      <Card boxShadow="lg" borderRadius="lg">
        <CardHeader bg="gray.50" borderTopRadius="lg" borderBottom="1px solid" borderColor="gray.200">
          <Heading size="md">Additional Details</Heading>
        </CardHeader>
        
        <CardBody>
          <VStack spacing={6} align="stretch">
            <FormControl>
              <FormLabel>Remarks (Optional)</FormLabel>
              <Textarea
                value={issueData.remarks}
                onChange={(e) => setIssueData({...issueData, remarks: e.target.value})}
                placeholder="Add any remarks or notes about this transaction..."
                rows={3}
                bg="white"
              />
            </FormControl>
            
            <Alert status="info" borderRadius="md">
              <AlertIcon />
              <Box>
                <Text fontWeight="medium">Issued By: Staff #1</Text>
                <Text fontSize="sm" color="gray.600">
                  In a real application, this will be automatically set from your login credentials
                </Text>
              </Box>
            </Alert>
          </VStack>
        </CardBody>
        
        <CardFooter bg="gray.50" borderTop="1px solid" borderColor="gray.200">
          <Flex gap={4} width="full" justify="flex-end">
            <Button
              leftIcon={<FaArrowLeft />}
              variant="outline"
              onClick={() => navigate('/drug-issues')}
              size="lg"
            >
              Cancel
            </Button>
            <Button
              leftIcon={<FaCreditCard />}
              colorScheme="green"
              isLoading={processingPayment}
              loadingText="Processing Payment..."
              onClick={handlePaymentAndIssue}
              size="lg"
              px={8}
            >
              Process Payment & Issue Drugs
            </Button>
          </Flex>
        </CardFooter>
      </Card>
    </Container>
  );
};

export default DrugIssueForm; 