import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Text,
  Badge,
  Flex,
  Stack,
  Card,
  CardBody,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Input,
  Select,
  VStack,
  HStack,
  useToast,
  Button,
  Grid,
  GridItem,
  Divider,
  FormControl,
  FormLabel,
  Textarea,
  Checkbox,
  Progress,
} from '@chakra-ui/react';
import { 
  CheckCircleIcon, 
  WarningIcon,
  ArrowBackIcon,
} from '@chakra-ui/icons';
import { format, parseISO } from 'date-fns';

const BaseUrl = import.meta.env.VITE_API_URL;

const ProcessPayment = ({ bill, onClose, onPaymentSuccess }) => {
  const [selectedServices, setSelectedServices] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  const [paymentMode, setPaymentMode] = useState('cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);
  const toast = useToast();

  // Get only unpaid services
  const unpaidServices = bill?.billing_details?.filter(service => !service.is_paid) || [];

  useEffect(() => {
    // Initially select all unpaid services
    if (unpaidServices.length > 0) {
      setSelectedServices(unpaidServices.map(s => s.billing_id));
      setSelectAll(true);
    }
  }, [bill]);

  // Auto-select all services when payment mode is not insurance
  useEffect(() => {
    if (paymentMode !== 'insurance' && unpaidServices.length > 0) {
      setSelectedServices(unpaidServices.map(s => s.billing_id));
      setSelectAll(true);
    }
  }, [paymentMode]);

  const formatDate = (dateString) => {
    try {
      return format(parseISO(dateString), 'dd MMM yyyy, HH:mm');
    } catch {
      return dateString;
    }
  };

  const formatCurrency = (amount, currency = 'INR') => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const handleServiceToggle = (billingId) => {
    setSelectedServices(prev => {
      const newSelection = prev.includes(billingId)
        ? prev.filter(id => id !== billingId)
        : [...prev, billingId];
      
      // Update select all checkbox state
      setSelectAll(newSelection.length === unpaidServices.length);
      
      return newSelection;
    });
  };

  const handleSelectAll = (checked) => {
    setSelectAll(checked);
    if (checked) {
      setSelectedServices(unpaidServices.map(s => s.billing_id));
    } else {
      setSelectedServices([]);
    }
  };

  const calculateTotalAmount = () => {
    const selectedServicesTotal = unpaidServices
      .filter(service => selectedServices.includes(service.billing_id))
      .reduce((sum, service) => sum + parseFloat(service.total_amount), 0);
    
    const advanceAmount = parseFloat(bill?.advance_amount || 0);
    const amountToPay = selectedServicesTotal - advanceAmount;
    
    // Return 0 if the result is negative (advance covers all)
    return amountToPay > 0 ? amountToPay : 0;
  };

  const processPayment = async () => {
    if (selectedServices.length === 0) {
      toast({
        title: 'No Services Selected',
        description: 'Please select at least one service to process payment',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const totalAmount = calculateTotalAmount();

    if (totalAmount <= 0) {
      toast({
        title: 'No Payment Required',
        description: 'Advance amount covers all selected services. No additional payment needed.',
        status: 'info',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // Validate payment amount
    const enteredAmount = parseFloat(paymentAmount);
    if (!paymentAmount || isNaN(enteredAmount)) {
      toast({
        title: 'Invalid Amount',
        description: 'Please enter a valid payment amount',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (enteredAmount <= 0) {
      toast({
        title: 'Invalid Amount',
        description: 'Payment amount must be greater than zero',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (enteredAmount > totalAmount) {
      toast({
        title: 'Amount Exceeds Limit',
        description: `Payment amount cannot exceed ${formatCurrency(totalAmount)}`,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setPaymentLoading(true);

    try {
      // Get employee_id from localStorage or session
      const userData = JSON.parse(localStorage.getItem('user') || '{}');
      const received_by = userData.employee_id || userData.id;

      const paymentData = {
        patient_id: bill.patient_id,
        casesheet_id: bill.casesheet_id,
        amount: enteredAmount,
        currency: bill.currency || 'INR',
        payment_mode: paymentMode,
        payment_reference: paymentReference || null,
        received_by: received_by,
        remarks: paymentNotes || null,
        logs: {
          timestamp: new Date().toISOString(),
          action: 'payment_processed',
          selected_services: selectedServices.length,
          payment_mode: paymentMode,
        },
      };

      const response = await fetch(`${BaseUrl}/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(paymentData),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to process payment');
      }

      toast({
        title: 'Payment Successful',
        description: `Paid ${formatCurrency(enteredAmount)} for ${selectedServices.length} service(s)`,
        status: 'success',
        duration: 5000,
        isClosable: true,
      });

      if (onPaymentSuccess) {
        onPaymentSuccess();
      }

      onClose();
    } catch (error) {
      console.error('Payment error:', error);
      toast({
        title: 'Payment Failed',
        description: error.message || 'Failed to process payment',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setPaymentLoading(false);
    }
  };

  if (!bill) {
    return (
      <Container maxW="container.xl" py={8}>
        <Alert status="error">
          <AlertIcon />
          <AlertTitle>No bill data available</AlertTitle>
        </Alert>
      </Container>
    );
  }

  const totalAmount = calculateTotalAmount();
  const paidAmount = parseFloat(bill.paid_amount);
  const advanceAmount = parseFloat(bill.advance_amount || 0);
  const billTotalAmount = parseFloat(bill.total_amount);

  return (
    <Container maxW="container.xl" py={6}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Flex justify="space-between" align="center">
          <HStack spacing={4}>
            <Button
              leftIcon={<ArrowBackIcon />}
              variant="ghost"
              onClick={onClose}
            >
              Back
            </Button>
            <Box>
              <Heading as="h1" size="lg" color="gray.800">
                Process Payment
              </Heading>
              <Text color="gray.600" fontSize="sm">
                Case #{bill.casesheet_id} - {bill.patient_name}
              </Text>
            </Box>
          </HStack>
          <Badge
            colorScheme={paymentMode === 'insurance' ? 'purple' : 'blue'}
            fontSize="md"
            px={4}
            py={2}
            borderRadius="md"
          >
            {paymentMode === 'insurance' 
              ? `Insurance: ${selectedServices.length} of ${unpaidServices.length} Service(s)`
              : `${unpaidServices.length} Unpaid Service(s)`
            }
          </Badge>
        </Flex>

        {/* Patient & Bill Summary */}
        <Grid templateColumns={{ base: '1fr', md: 'repeat(2, 1fr)' }} gap={6}>
          <GridItem>
            <Card variant="outline" h="100%">
              <CardBody>
                <VStack align="start" spacing={3}>
                  <Heading size="sm" color="gray.700">Patient Information</Heading>
                  <Divider />
                  <VStack align="start" spacing={2} w="100%">
                    <Flex justify="space-between" w="100%">
                      <Text color="gray.600">Name:</Text>
                      <Text fontWeight="bold">{bill.patient_name}</Text>
                    </Flex>
                    <Flex justify="space-between" w="100%">
                      <Text color="gray.600">Patient ID:</Text>
                      <Text fontWeight="medium">{bill.patient_id}</Text>
                    </Flex>
                    <Flex justify="space-between" w="100%">
                      <Text color="gray.600">Phone:</Text>
                      <Text fontWeight="medium">{bill.patient_phone}</Text>
                    </Flex>
                    {bill.patient_email && (
                      <Flex justify="space-between" w="100%">
                        <Text color="gray.600">Email:</Text>
                        <Text fontWeight="medium" fontSize="sm">{bill.patient_email}</Text>
                      </Flex>
                    )}
                  </VStack>
                </VStack>
              </CardBody>
            </Card>
          </GridItem>

          <GridItem>
            <Card variant="outline" h="100%">
              <CardBody>
                <VStack align="start" spacing={3}>
                  <Heading size="sm" color="gray.700">Bill Summary</Heading>
                  <Divider />
                  <VStack align="start" spacing={2} w="100%">
                    <Flex justify="space-between" w="100%">
                      <Text color="gray.600">Total Bill Amount:</Text>
                      <Text fontWeight="bold" color="blue.600">
                        {formatCurrency(billTotalAmount)}
                      </Text>
                    </Flex>
                    <Flex justify="space-between" w="100%">
                      <Text color="gray.600">Already Paid:</Text>
                      <Text fontWeight="bold" color="green.600">
                        {formatCurrency(paidAmount)}
                      </Text>
                    </Flex>
                    {advanceAmount > 0 && (
                      <Flex justify="space-between" w="100%">
                        <Text color="gray.600">Advance Amount:</Text>
                        <Text fontWeight="bold" color="purple.600">
                          {formatCurrency(advanceAmount)}
                        </Text>
                      </Flex>
                    )}
                    <Flex justify="space-between" w="100%">
                      <Text color="gray.600">
                        {advanceAmount > 0 ? 'Amount to Pay:' : 'Remaining Amount:'}
                      </Text>
                      <Text fontWeight="bold" color="orange.600" fontSize="lg">
                        {formatCurrency(bill.amount_to_pay || bill.unpaid_amount)}
                      </Text>
                    </Flex>
                  </VStack>
                  <Progress
                    value={billTotalAmount > 0 ? (paidAmount / billTotalAmount) * 100 : 0}
                    size="sm"
                    colorScheme="green"
                    w="100%"
                  />
                </VStack>
              </CardBody>
            </Card>
          </GridItem>
        </Grid>

        {/* Services List - Show for Non-Insurance Payments */}
        {paymentMode !== 'insurance' && unpaidServices.length > 0 && (
          <Card variant="outline" bg="blue.50" borderColor="blue.200">
            <CardBody>
              <VStack spacing={3} align="stretch">
                <HStack justify="space-between">
                  <Heading size="sm" color="gray.700">Services to be Paid</Heading>
                  <Badge colorScheme="blue" fontSize="sm">
                    All {unpaidServices.length} Service(s)
                  </Badge>
                </HStack>
                <Divider />
                <Box overflowX="auto" maxH="300px" overflowY="auto">
                  <Table variant="simple" size="sm">
                    <Thead bg="blue.100" position="sticky" top={0}>
                      <Tr>
                        <Th>Bill ID</Th>
                        <Th>Service Name</Th>
                        <Th>Type</Th>
                        <Th isNumeric>Qty</Th>
                        <Th isNumeric>Amount</Th>
                      </Tr>
                    </Thead>
                    <Tbody bg="white">
                      {unpaidServices.map((service) => (
                        <Tr key={service.billing_id}>
                          <Td>
                            <Text fontWeight="bold" color="blue.600" fontSize="sm">
                              #{service.billing_id}
                            </Text>
                          </Td>
                          <Td>
                            <VStack align="start" spacing={0}>
                              <Text fontWeight="medium" fontSize="sm">
                                {service.service_name || '-'}
                              </Text>
                              <Text fontSize="sm" color="gray.500">
                                SC ID: {service.service_consumed_id}
                              </Text>
                            </VStack>
                          </Td>
                          <Td>
                            <Badge colorScheme="blue" variant="subtle" size="sm">
                              {service.service_type || '-'}
                            </Badge>
                          </Td>
                          <Td isNumeric fontWeight="medium" fontSize="sm">
                            {service.service_qty || 1}
                          </Td>
                          <Td isNumeric>
                            <Text fontWeight="bold" color="green.600" fontSize="sm">
                              {formatCurrency(service.total_amount)}
                            </Text>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              </VStack>
            </CardBody>
          </Card>
        )}

        {/* Services Selection - Show only for Insurance */}
        {paymentMode === 'insurance' && (
          <Card variant="outline" borderColor="purple.300">
            <CardBody>
              <VStack spacing={4} align="stretch">
                <Alert status="info" variant="left-accent" colorScheme="purple">
                  <AlertIcon />
                  <Box fontSize="sm">
                    <AlertTitle fontSize="sm">Insurance Payment Mode</AlertTitle>
                    <AlertDescription fontSize="sm">
                      Select the specific services to be claimed under insurance coverage.
                    </AlertDescription>
                  </Box>
                </Alert>
                
                <Flex justify="space-between" align="center">
                  <Heading size="sm" color="gray.700">Select Services for Insurance Claim</Heading>
                  <Checkbox
                    isChecked={selectAll}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    colorScheme="purple"
                    fontWeight="medium"
                  >
                    Select All
                  </Checkbox>
                </Flex>
                <Divider />

                {unpaidServices.length === 0 ? (
                  <Alert status="success">
                    <AlertIcon />
                    <AlertTitle>All Services Paid!</AlertTitle>
                    <AlertDescription>
                      There are no pending services to pay for this case.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <Box overflowX="auto">
                    <Table variant="simple" size="sm">
                      <Thead bg="gray.50">
                        <Tr>
                          <Th width="40px">Select</Th>
                          <Th>Bill ID</Th>
                          <Th>Service Name</Th>
                          <Th>Type</Th>
                          <Th isNumeric>Qty</Th>
                          <Th isNumeric>Price</Th>
                          <Th isNumeric>Total Amount</Th>
                          <Th>Date Consumed</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {unpaidServices.map((service) => (
                          <Tr
                            key={service.billing_id}
                            bg={selectedServices.includes(service.billing_id) ? 'purple.50' : 'white'}
                            _hover={{ bg: 'gray.50' }}
                          >
                            <Td>
                              <Checkbox
                                isChecked={selectedServices.includes(service.billing_id)}
                                onChange={() => handleServiceToggle(service.billing_id)}
                                colorScheme="purple"
                              />
                            </Td>
                            <Td>
                              <Text fontWeight="bold" color="blue.600">
                                #{service.billing_id}
                              </Text>
                            </Td>
                            <Td>
                              <VStack align="start" spacing={0}>
                                <Text fontWeight="medium" fontSize="sm">
                                  {service.service_name || '-'}
                                </Text>
                                <Text fontSize="sm" color="gray.500">
                                  SC ID: {service.service_consumed_id}
                                </Text>
                              </VStack>
                            </Td>
                            <Td>
                              <Badge colorScheme="blue" variant="subtle">
                                {service.service_type || '-'}
                              </Badge>
                            </Td>
                            <Td isNumeric fontWeight="medium">
                              {service.service_qty || 1}
                            </Td>
                            <Td isNumeric>
                              <Text color="gray.600">
                                {formatCurrency(service.service_price)}
                              </Text>
                            </Td>
                            <Td isNumeric>
                              <Text fontWeight="bold" color="green.600">
                                {formatCurrency(service.total_amount)}
                              </Text>
                            </Td>
                            <Td>
                              <Text fontSize="sm" color="gray.600">
                                {formatDate(service.date_consumed)}
                              </Text>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                )}
              </VStack>
            </CardBody>
          </Card>
        )}

        {/* Payment Details Form */}
        {selectedServices.length > 0 && (
          <Grid templateColumns={{ base: '1fr', md: 'repeat(2, 1fr)' }} gap={6}>
            <GridItem>
              <Card variant="outline">
                <CardBody>
                  <VStack spacing={4} align="stretch">
                    <Heading size="sm" color="gray.700">Payment Details</Heading>
                    <Divider />

                    <FormControl isRequired>
                      <FormLabel>Payment Mode</FormLabel>
                      <Select
                        value={paymentMode}
                        onChange={(e) => setPaymentMode(e.target.value)}
                        bg="white"
                      >
                        <option value="cash">Cash</option>
                        <option value="card">Card</option>
                        <option value="upi">UPI</option>
                        <option value="bank_transfer">Bank Transfer</option>
                        <option value="cheque">Cheque</option>
                        <option value="insurance">Insurance</option>
                      </Select>
                    </FormControl>

                    <FormControl>
                      <FormLabel>
                        Payment Reference
                        {['card', 'upi', 'bank_transfer', 'cheque', 'insurance'].includes(paymentMode) && (
                          <Text as="span" color="red.500"> *</Text>
                        )}
                      </FormLabel>
                      <Input
                        placeholder={
                          paymentMode === 'insurance' 
                            ? "Insurance Policy No, Claim ID, etc." 
                            : "Transaction ID, Cheque No, etc."
                        }
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        bg="white"
                      />
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel>
                        Payment Amount
                        <Text as="span" fontSize="sm" color="gray.500" ml={2}>
                          (Enter amount: 0.01 to {formatCurrency(totalAmount)})
                        </Text>
                      </FormLabel>
                      <Input
                        type="number"
                        step="0.01"
                        min="0.01"
                        max={totalAmount}
                        placeholder={`Enter amount (max ${formatCurrency(totalAmount)})`}
                        value={paymentAmount}
                        onChange={(e) => {
                          const value = e.target.value;
                          const numValue = parseFloat(value);
                          
                          // Allow empty string for clearing
                          if (value === '') {
                            setPaymentAmount('');
                            return;
                          }
                          
                          // Prevent zero or less
                          if (numValue <= 0) {
                            toast({
                              title: 'Invalid Amount',
                              description: 'Amount must be greater than zero',
                              status: 'warning',
                              duration: 2000,
                              isClosable: true,
                            });
                            return;
                          }
                          
                          // Prevent more than total amount
                          if (numValue > totalAmount) {
                            toast({
                              title: 'Amount Exceeds Limit',
                              description: `Amount cannot exceed ${formatCurrency(totalAmount)}`,
                              status: 'warning',
                              duration: 2000,
                              isClosable: true,
                            });
                            setPaymentAmount(totalAmount.toString());
                            return;
                          }
                          
                          setPaymentAmount(value);
                        }}
                        bg="white"
                        isInvalid={
                          paymentAmount && 
                          (parseFloat(paymentAmount) <= 0 || parseFloat(paymentAmount) > totalAmount)
                        }
                      />
                      {paymentAmount && parseFloat(paymentAmount) > 0 && parseFloat(paymentAmount) <= totalAmount && (
                        <Text fontSize="sm" color="green.500" mt={1}>
                          ✓ Valid amount entered: {formatCurrency(parseFloat(paymentAmount))}
                        </Text>
                      )}
                      {paymentAmount && (parseFloat(paymentAmount) <= 0 || parseFloat(paymentAmount) > totalAmount) && (
                        <Text fontSize="sm" color="red.500" mt={1}>
                          Amount must be between 0.01 and {formatCurrency(totalAmount)}
                        </Text>
                      )}
                    </FormControl>

                    <FormControl>
                      <FormLabel>Payment Notes (Optional)</FormLabel>
                      <Textarea
                        placeholder="Add any notes about this payment..."
                        value={paymentNotes}
                        onChange={(e) => setPaymentNotes(e.target.value)}
                        bg="white"
                        rows={3}
                      />
                    </FormControl>
                  </VStack>
                </CardBody>
              </Card>
            </GridItem>

            <GridItem>
              <Card variant="outline" bg="green.50" borderColor="green.200">
                <CardBody>
                  <VStack spacing={4} align="stretch">
                    <Heading size="sm" color="gray.700">Payment Summary</Heading>
                    <Divider borderColor="green.300" />

                    <VStack spacing={3} align="stretch">
                      <Flex justify="space-between">
                        <Text color="gray.600">Selected Services:</Text>
                        <Text fontWeight="bold" fontSize="lg">
                          {selectedServices.length}
                        </Text>
                      </Flex>

                      <Divider />

                      <Flex justify="space-between" align="center">
                        <Text color="gray.700" fontWeight="medium">Selected Services Total</Text>
                        <Text fontWeight="bold" fontSize="xl" color="blue.600">
                          {formatCurrency(unpaidServices
                            .filter(service => selectedServices.includes(service.billing_id))
                            .reduce((sum, service) => sum + parseFloat(service.total_amount), 0))}
                        </Text>
                      </Flex>

                      {parseFloat(bill?.advance_amount || 0) > 0 && (
                        <Flex justify="space-between" align="center">
                          <Text color="gray.700" fontWeight="medium">Advance Amount (Deducted)</Text>
                          <Text fontWeight="bold" fontSize="xl" color="purple.600">
                            - {formatCurrency(bill.advance_amount)}
                          </Text>
                        </Flex>
                      )}

                      <Divider borderColor="green.400" />

                      <Flex justify="space-between" align="center">
                        <VStack align="start" spacing={0}>
                          <Text color="gray.700" fontWeight="bold" fontSize="lg">Final Payment Amount</Text>
                          <Text fontSize="sm" color="gray.600">
                            ({selectedServices.length} service{selectedServices.length !== 1 ? 's' : ''})
                          </Text>
                        </VStack>
                        <Text fontWeight="bold" fontSize="3xl" color="green.600">
                          {formatCurrency(totalAmount)}
                        </Text>
                      </Flex>

                      <Alert status="info" variant="subtle" borderRadius="md">
                        <AlertIcon />
                        <Box fontSize="sm">
                          <Text fontWeight="medium">Payment will be processed for:</Text>
                          <Text fontSize="sm" mt={1}>
                            {paymentMode === 'insurance' 
                              ? `${selectedServices.length} selected service(s) for insurance claim`
                              : `All ${unpaidServices.length} unpaid service(s)`
                            }
                            {parseFloat(bill?.advance_amount || 0) > 0 && ' (after advance deduction)'}
                          </Text>
                        </Box>
                      </Alert>

                      <Button
                        colorScheme="green"
                        size="lg"
                        leftIcon={<CheckCircleIcon />}
                        onClick={processPayment}
                        isLoading={paymentLoading}
                        loadingText="Processing..."
                        isDisabled={
                          selectedServices.length === 0 ||
                          (['card', 'upi', 'bank_transfer', 'cheque', 'insurance'].includes(paymentMode) && !paymentReference) ||
                          totalAmount <= 0 ||
                          !paymentAmount ||
                          parseFloat(paymentAmount) <= 0 ||
                          parseFloat(paymentAmount) > totalAmount
                        }
                        mt={4}
                      >
                        Process Payment
                      </Button>

                      {['card', 'upi', 'bank_transfer', 'cheque', 'insurance'].includes(paymentMode) && !paymentReference && (
                        <Alert status="warning" size="sm" variant="subtle" borderRadius="md">
                          <AlertIcon />
                          <Text fontSize="sm">
                            Payment reference is required for {paymentMode === 'insurance' ? 'insurance claims' : paymentMode}
                          </Text>
                        </Alert>
                      )}

                      {totalAmount <= 0 && selectedServices.length > 0 && (
                        <Alert status="success" size="sm" variant="subtle" borderRadius="md">
                          <AlertIcon />
                          <Text fontSize="sm">
                            Advance amount covers the selected services. No additional payment needed.
                          </Text>
                        </Alert>
                      )}
                    </VStack>
                  </VStack>
                </CardBody>
              </Card>
            </GridItem>
          </Grid>
        )}

        {/* Info Alert */}
        <Alert status="info" borderRadius="md">
          <AlertIcon />
          <Box>
            <AlertTitle fontSize="sm">Payment Information</AlertTitle>
            <AlertDescription fontSize="sm">
              {paymentMode === 'insurance' ? (
                <>
                  Select specific services to be claimed under insurance. You can choose individual services or all services at once.
                  {parseFloat(bill?.advance_amount || 0) > 0 && (
                    <Text mt={1} fontWeight="medium">
                      Note: Advance amount of {formatCurrency(bill.advance_amount)} will be deducted from the selected services total.
                    </Text>
                  )}
                </>
              ) : (
                <>
                  Payment will be processed for all unpaid services ({unpaidServices.length} service{unpaidServices.length !== 1 ? 's' : ''}).
                  {parseFloat(bill?.advance_amount || 0) > 0 && (
                    <Text mt={1} fontWeight="medium">
                      Note: Advance amount of {formatCurrency(bill.advance_amount)} will be deducted from the total.
                    </Text>
                  )}
                </>
              )}
            </AlertDescription>
          </Box>
        </Alert>
      </VStack>
    </Container>
  );
};

export default ProcessPayment;

