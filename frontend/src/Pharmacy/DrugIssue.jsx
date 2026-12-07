import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  Button,
  Badge,
  Flex,
  Spinner,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Divider,
  useToast,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Grid,
  GridItem,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Progress,
  Icon,
  Tag,
  TagLabel,
  TagLeftIcon,
  HStack,
  VStack,
  SimpleGrid,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Wrap,
  WrapItem,
  Image,
  Tfoot 
} from '@chakra-ui/react';
import {
  FaUserInjured,
  FaCalendarAlt,
  FaFilePrescription,
  FaCheckCircle,
  FaExclamationTriangle,
  FaEye,
  FaMedkit,
  FaPills,
  FaWarehouse,
  FaClipboard,
  FaHistory,
  FaArrowRight,
  FaDollarSign,
  FaBox,
  FaClock,
  FaIdCard,
  FaHospital,
  FaStethoscope,
  FaSearch,
  FaFilter,
  FaUser,
  FaUserMd,
  FaReceipt,
  FaFileInvoice,
  FaPrint,
  FaDownload
} from 'react-icons/fa';
import { GiMedicinePills } from 'react-icons/gi';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

const BaseUrl = import.meta.env.VITE_API_URL;

const DrugIssuePage = () => {
  const [fulfillments, setFulfillments] = useState([]);
  const [issuedHistory, setIssuedHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedFulfillment, setSelectedFulfillment] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const { isOpen: isDetailsOpen, onOpen: onDetailsOpen, onClose: onDetailsClose } = useDisclosure();
  const { isOpen: isIssueOpen, onOpen: onIssueOpen, onClose: onIssueClose } = useDisclosure();
  const { isOpen: isInvoiceOpen, onOpen: onInvoiceOpen, onClose: onInvoiceClose } = useDisclosure();
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  console.log('User Info:', user);
  const hospitalId = user?.hospital_id;
  const [hospitalInfo, setHospitalInfo] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const invoiceRef = useRef();

  useEffect(() => {
    fetchAllData();
    fetchHospitalInfo();
  }, []);

  const fetchHospitalInfo = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/hospital-info/${hospitalId}`);
      if (response.data.success) {
        setHospitalInfo(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching hospital info:', error);
    }
  };

  const fetchAllData = async () => {
    try {
      setLoading(true);
      
      // Fetch both fulfillments and issued history in parallel
      const [fulfillmentsResponse, historyResponse] = await Promise.all([
        axios.get(`${BaseUrl}/prescription-fulfillments/all?hospital_id=${hospitalId}`),
        axios.get(`${BaseUrl}/drug-issues?hospital_id=${hospitalId}`)
      ]);

      if (fulfillmentsResponse.data.success) {
        const allFulfillments = fulfillmentsResponse.data.data || [];
        const issuedFulfillmentIds = new Set();
        
        // Get all fulfillment IDs that have been issued
        if (historyResponse.data.success) {
          const issuedData = historyResponse.data.data || [];
          setIssuedHistory(issuedData);
          
          // Extract fulfillment IDs from issued history
          issuedData.forEach(issue => {
            if (issue.fulfillment_id) {
              issuedFulfillmentIds.add(issue.fulfillment_id);
            }
          });
        }
        
        // Filter out fulfillments that have been issued
        const pendingFulfillments = allFulfillments.filter(fulfillment => {
          // Check if this fulfillment ID exists in issued history
          if (issuedFulfillmentIds.has(fulfillment.fulfillment_id)) {
            return false; // Already issued, exclude from pending
          }
          
          // Also check if all medications are marked as issued
          const medications = fulfillment.medications_dispensed || [];
          return !medications.every(med => med.issued);
        });
        
        setFulfillments(pendingFulfillments);
      } else {
        setError('Failed to fetch prescription fulfillments');
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch data');
      toast({
        title: 'Error',
        description: 'Failed to fetch data',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const refreshData = async () => {
    setLoading(true);
    setHistoryLoading(true);
    try {
      // Fetch both endpoints again
      const [fulfillmentsResponse, historyResponse] = await Promise.all([
        axios.get(`${BaseUrl}/prescription-fulfillments/all?hospital_id=${hospitalId}`),
        axios.get(`${BaseUrl}/drug-issues?hospital_id=${hospitalId}`)
      ]);

      if (fulfillmentsResponse.data.success && historyResponse.data.success) {
        const allFulfillments = fulfillmentsResponse.data.data || [];
        const issuedData = historyResponse.data.data || [];
        
        // Create a set of issued fulfillment IDs
        const issuedFulfillmentIds = new Set();
        issuedData.forEach(issue => {
          if (issue.fulfillment_id) {
            issuedFulfillmentIds.add(issue.fulfillment_id);
          }
        });
        
        // Filter out issued fulfillments
        const pendingFulfillments = allFulfillments.filter(fulfillment => {
          return !issuedFulfillmentIds.has(fulfillment.fulfillment_id) &&
                 !fulfillment.medications_dispensed?.every(med => med.issued);
        });
        
        setFulfillments(pendingFulfillments);
        setIssuedHistory(issuedData);
        
        toast({
          title: 'Success',
          description: 'Data refreshed successfully',
          status: 'success',
          duration: 2000,
          isClosable: true,
        });
      }
    } catch (err) {
      toast({
        title: 'Error',
        description: 'Failed to refresh data',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
      setHistoryLoading(false);
    }
  };

  const handleViewDetails = (fulfillment) => {
    setSelectedFulfillment(fulfillment);
    onDetailsOpen();
  };

  const handleIssueDrugs = (fulfillment) => {
    setSelectedFulfillment(fulfillment);
    onIssueOpen();
  };

  const confirmIssueDrugs = async () => {
    try {
      // After issuing, refresh the data
      onIssueClose();
      // Navigate to issuance page
      navigate('/drug-issues/issue', { 
        state: { fulfillmentId: selectedFulfillment.fulfillment_id } 
      });
      
      // Data will be refreshed when user comes back to this page
    } catch (err) {
      toast({
        title: 'Error',
        description: 'Failed to process issuance',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleViewInvoice = (invoiceData) => {
    if (invoiceData) {
      setSelectedInvoice(invoiceData);
      onInvoiceOpen();
    } else {
      toast({
        title: 'No Invoice',
        description: 'This issue does not have an invoice',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handlePrintInvoice = () => {
    const printContent = document.getElementById('invoice-content');
    if (printContent) {
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <html>
          <head>
            <title>Invoice</title>
            <style>
              body { 
                font-family: Arial, sans-serif; 
                padding: 20px;
                background: white;
              }
              .invoice-container {
                max-width: 800px;
                margin: 0 auto;
              }
              @media print {
                body { padding: 0; }
                .no-print { display: none; }
              }
            </style>
          </head>
          <body>
            ${printContent.innerHTML}
            <script>
              window.onload = function() {
                window.print();
                window.close();
              }
            <\/script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  const handleDownloadPDF = async () => {
    const element = document.getElementById('invoice-content');
    if (element) {
      try {
        const canvas = await html2canvas(element, {
          scale: 2,
          backgroundColor: '#ffffff',
          logging: false
        });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'a4');
        const imgWidth = 210;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
        pdf.save(`invoice-${selectedInvoice?.invoice?.invoice_number || 'download'}.pdf`);
      } catch (error) {
        console.error('Error generating PDF:', error);
        toast({
          title: 'Error',
          description: 'Failed to generate PDF',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    }
  };

  const formatCurrency = (amount) => {
    const currency = hospitalInfo?.currency || 'INR';
    return `${currency} ${parseFloat(amount || 0).toFixed(2)}`;
  };

  const getStatusBadge = (fulfillment) => {
    const medications = fulfillment.medications_dispensed || [];
    const issued = medications.every(med => med.issued);
    
    if (issued) {
      return (
        <Badge colorScheme="green" borderRadius="full" px={4} py={1} fontSize="sm">
          <Flex align="center" gap={2}>
            <FaCheckCircle /> Issued
          </Flex>
        </Badge>
      );
    }
    
    const pendingCount = medications.filter(med => !med.issued).length;
    return (
      <Badge colorScheme="orange" borderRadius="full" px={4} py={1} fontSize="sm">
        <Flex align="center" gap={2}>
          <FaExclamationTriangle /> {pendingCount} Pending
        </Flex>
      </Badge>
    );
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const formatTime = (dateString) => {
    return new Date(dateString).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Filter history based on search and filter
  const filteredHistory = issuedHistory.filter(issue => {
    const matchesSearch = searchQuery === '' || 
      issue.patient_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      `Patient #${issue.patient_id}`.includes(searchQuery) ||
      issue.issue_id?.toString().includes(searchQuery) ||
      issue.fulfillment_id?.toString().includes(searchQuery) ||
      issue.medicines_issued?.some(med => 
        med.drug_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        med.item_name?.toLowerCase().includes(searchQuery.toLowerCase())
      );

    return matchesSearch;
  });

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minH="60vh">
        <Spinner size="xl" color="blue.500" thickness="4px" />
      </Box>
    );
  }

  if (error) {
    return (
      <Container maxW="container.xl" py={8}>
        <Alert status="error" borderRadius="lg" variant="left-accent">
          <AlertIcon />
          <Box>
            <AlertTitle>Error Loading Data</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Box>
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxW="container.xl" py={8}>
      {/* Header Section */}
      <Box mb={8}>
        <Flex align="center" justify="space-between" mb={6}>
          <Flex align="center" gap={4}>
            <Icon as={GiMedicinePills} boxSize={10} color="blue.500" />
            <Box>
              <Heading size="xl" color="gray.800">Drug Issuance Management</Heading>
              <Text color="gray.600" fontSize="lg">
                Process and manage medication dispensing for patients
              </Text>
            </Box>
          </Flex>
          <Flex align="center" gap={4}>
            <Badge colorScheme="blue" fontSize="lg" px={4} py={2} borderRadius="full">
              {fulfillments.length} Pending
            </Badge>
            <Button
              colorScheme="blue"
              variant="outline"
              size="sm"
              leftIcon={<FaCheckCircle />}
              onClick={refreshData}
              isLoading={loading || historyLoading}
            >
              Refresh
            </Button>
          </Flex>
        </Flex>
        <Divider />
      </Box>

      {/* Main Content */}
      <Tabs colorScheme="blue" variant="enclosed-colored">
        <TabList>
          <Tab fontWeight="semibold" fontSize="md">
            <Flex align="center" gap={2}>
              <FaClipboard /> Pending Issues ({fulfillments.length})
            </Flex>
          </Tab>
          <Tab fontWeight="semibold" fontSize="md">
            <Flex align="center" gap={2}>
              <FaHistory /> Issue History ({issuedHistory.length})
            </Flex>
          </Tab>
        </TabList>

        <TabPanels>
          <TabPanel px={0}>
            {fulfillments.length === 0 ? (
              <Box textAlign="center" py={20} bg="gray.50" borderRadius="lg">
                <Icon as={GiMedicinePills} boxSize={16} color="gray.300" mb={4} />
                <Heading size="md" color="gray.500" mb={2}>
                  No Pending Issues
                </Heading>
                <Text color="gray.400" maxW="md" mx="auto">
                  All prescription fulfillments have been processed. Check back later for new requests.
                </Text>
              </Box>
            ) : (
              <VStack spacing={6} align="stretch">
                {fulfillments.map((fulfillment) => (
                  <Card 
                    key={fulfillment.fulfillment_id} 
                    borderLeft="6px solid"
                    borderColor="blue.500"
                    boxShadow="lg"
                    borderRadius="xl"
                    _hover={{ boxShadow: '2xl', transform: 'translateY(-2px)', transition: 'all 0.3s' }}
                    transition="all 0.3s"
                  >
                    <CardBody p={6}>
                      <Grid templateColumns={{ base: '1fr', lg: '2fr 1fr 1fr 1fr auto' }} gap={6} alignItems="center">
                        {/* Patient & Prescription Info */}
                        <GridItem>
                          <VStack align="start" spacing={3}>
                            <Flex align="center" gap={3}>
                              <Icon as={FaUserInjured} color="blue.500" boxSize={5} />
                              <Box>
                                <Heading size="md" color="gray.800">
                                  Patient #{fulfillment.patient_id}
                                </Heading>
                                <Text fontSize="sm" color="gray.600">
                                  Case Sheet: #{fulfillment.casesheet_id} • Prescription: #{fulfillment.prescription_id}
                                </Text>
                              </Box>
                            </Flex>
                            
                            <HStack spacing={4}>
                              <Tag colorScheme="blue" size="md">
                                <TagLeftIcon as={FaCalendarAlt} />
                                <TagLabel>{formatDate(fulfillment.fulfillment_date)}</TagLabel>
                              </Tag>
                              <Tag colorScheme="purple" size="md">
                                <TagLeftIcon as={FaClock} />
                                <TagLabel>{formatTime(fulfillment.fulfillment_date)}</TagLabel>
                              </Tag>
                            </HStack>
                          </VStack>
                        </GridItem>

                        {/* Medications Summary */}
                        <GridItem>
                          <VStack align="center" spacing={2}>
                            <Stat>
                              <StatLabel fontSize="sm" color="gray.600">Medications</StatLabel>
                              <StatNumber fontSize="2xl">
                                {fulfillment.medications_dispensed?.length || 0}
                              </StatNumber>
                              <StatHelpText fontSize="xs">
                                {fulfillment.medications_dispensed?.filter(m => !m.issued).length || 0} pending
                              </StatHelpText>
                            </Stat>
                          </VStack>
                        </GridItem>

                        {/* Store & Batch Info */}
                        <GridItem>
                          <VStack align="center" spacing={2}>
                            <Icon as={FaWarehouse} color="purple.500" boxSize={6} />
                            <Box textAlign="center">
                              <Text fontWeight="semibold" fontSize="sm">
                                {fulfillment.medications_dispensed?.[0]?.store_name || 'Main Store'}
                              </Text>
                              <Text fontSize="xs" color="gray.500">
                                {fulfillment.medications_dispensed?.[0]?.batch_number ? 
                                  `Batch: ${fulfillment.medications_dispensed[0].batch_number}` : 
                                  'Multiple Batches'}
                              </Text>
                            </Box>
                          </VStack>
                        </GridItem>

                        {/* Status & Actions */}
                        <GridItem>
                          <VStack spacing={3} align="stretch">
                            {getStatusBadge(fulfillment)}
                            
                            <HStack spacing={2}>
                              <Button
                                leftIcon={<FaEye />}
                                variant="outline"
                                colorScheme="blue"
                                size="sm"
                                onClick={() => handleViewDetails(fulfillment)}
                                flex={1}
                              >
                                View
                              </Button>
                              <Button
                                leftIcon={<FaMedkit />}
                                colorScheme="green"
                                size="sm"
                                onClick={() => handleIssueDrugs(fulfillment)}
                                flex={1}
                                isDisabled={fulfillment.medications_dispensed?.every(m => m.issued)}
                              >
                                Issue
                              </Button>
                            </HStack>
                          </VStack>
                        </GridItem>
                      </Grid>
                    </CardBody>
                  </Card>
                ))}
              </VStack>
            )}
          </TabPanel>

          <TabPanel px={0}>
            <Box mb={6}>
              <Card>
                <CardBody>
                  <Grid templateColumns={{ base: '1fr', md: '2fr 1fr auto' }} gap={4}>
                    <GridItem>
                      <InputGroup>
                        <InputLeftElement pointerEvents="none">
                          <FaSearch color="gray.300" />
                        </InputLeftElement>
                        <Input
                          placeholder="Search by patient name, ID, drug name..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                        />
                      </InputGroup>
                    </GridItem>
                    <GridItem>
                      <Select
                        placeholder="All Status"
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value)}
                      >
                        <option value="all">All Issues</option>
                        <option value="today">Today</option>
                        <option value="week">This Week</option>
                        <option value="month">This Month</option>
                      </Select>
                    </GridItem>
                    <GridItem>
                      <Button
                        leftIcon={<FaFilter />}
                        variant="outline"
                        colorScheme="blue"
                        onClick={() => {
                          setSearchQuery('');
                          setFilterStatus('all');
                        }}
                        isFullWidth
                      >
                        Clear Filters
                      </Button>
                    </GridItem>
                  </Grid>
                </CardBody>
              </Card>
            </Box>

            {historyLoading ? (
              <Box display="flex" justifyContent="center" alignItems="center" minH="40vh">
                <Spinner size="lg" color="blue.500" />
              </Box>
            ) : filteredHistory.length === 0 ? (
              <Box textAlign="center" py={20} bg="gray.50" borderRadius="lg">
                <Icon as={FaHistory} boxSize={16} color="gray.300" mb={4} />
                <Heading size="md" color="gray.500" mb={2}>
                  No Issued History Found
                </Heading>
                <Text color="gray.400" maxW="md" mx="auto">
                  {searchQuery ? 'No matching results found. Try different search terms.' : 'No drug issuance history available yet.'}
                </Text>
              </Box>
            ) : (
              <VStack spacing={4} align="stretch">
                {filteredHistory.map((issue) => (
                  <Card 
                    key={issue.issue_id}
                    borderLeft="6px solid"
                    borderColor="green.500"
                    boxShadow="md"
                    borderRadius="xl"
                    _hover={{ boxShadow: 'lg', transform: 'translateY(-1px)', transition: 'all 0.2s' }}
                    transition="all 0.2s"
                  >
                    <CardBody p={5}>
                      <Grid templateColumns={{ base: '1fr', lg: '2fr 1fr 1fr 1fr auto' }} gap={4} alignItems="center">
                        {/* Patient & Issue Info */}
                        <GridItem>
                          <VStack align="start" spacing={2}>
                            <Flex align="center" gap={3}>
                              <Icon as={FaUser} color="blue.500" boxSize={5} />
                              <Box>
                                <Heading size="md" color="gray.800">
                                  {issue.patient_name || `Patient #${issue.patient_id}`}
                                </Heading>
                                <Text fontSize="sm" color="gray.600">
                                  Issue ID: {issue.issue_id} • Fulfillment ID: {issue.fulfillment_id} • 
                                  Prescription: {issue.prescription_id}
                                </Text>
                              </Box>
                            </Flex>
                            <HStack spacing={3}>
                              <Tag colorScheme="blue" size="sm">
                                <TagLeftIcon as={FaCalendarAlt} />
                                <TagLabel>{formatDate(issue.issue_date)}</TagLabel>
                              </Tag>
                              <Tag colorScheme="purple" size="sm">
                                <TagLeftIcon as={FaClock} />
                                <TagLabel>{formatTime(issue.issue_date)}</TagLabel>
                              </Tag>
                            </HStack>
                          </VStack>
                        </GridItem>

                        {/* Issued By */}
                        <GridItem>
                          <VStack align="center" spacing={1}>
                            <Icon as={FaUserMd} color="teal.500" boxSize={5} />
                            <Text fontSize="sm" fontWeight="medium" textAlign="center">
                              {issue.issued_by_name || 'Unknown'}
                            </Text>
                            <Text fontSize="xs" color="gray.500">Issued By</Text>
                          </VStack>
                        </GridItem>

                        {/* Medications Summary */}
                        <GridItem>
                          <VStack align="center" spacing={1}>
                            <Icon as={FaPills} color="orange.500" boxSize={5} />
                            <Text fontSize="lg" fontWeight="bold">
                              {issue.medicines_issued?.length || 0}
                            </Text>
                            <Text fontSize="xs" color="gray.500">Medications</Text>
                          </VStack>
                        </GridItem>

                        {/* Total Value */}
                        <GridItem>
                          <VStack align="center" spacing={1}>
                            <Icon as={FaDollarSign} color="green.500" boxSize={5} />
                            <Text fontSize="lg" fontWeight="bold">
                              {formatCurrency(issue.medicines_issued?.reduce((sum, med) => sum + (med.total_price || 0), 0) || 0)}
                            </Text>
                            <Text fontSize="xs" color="gray.500">Total Value</Text>
                          </VStack>
                        </GridItem>

                        {/* Actions */}
                        <GridItem>
                          <VStack spacing={2}>
                            <Button
                              leftIcon={<FaEye />}
                              variant="outline"
                              colorScheme="blue"
                              size="sm"
                              onClick={() => {
                                // Create a fulfillment-like object for viewing details
                                const fulfillmentForView = {
                                  fulfillment_id: issue.fulfillment_id,
                                  patient_id: issue.patient_id,
                                  casesheet_id: null,
                                  prescription_id: issue.prescription_id,
                                  fulfillment_date: issue.issue_date,
                                  fulfilled_by: issue.issued_by,
                                  medications_dispensed: issue.medicines_issued?.map(med => ({
                                    ...med,
                                    issued: true,
                                    quantity_dispensed: med.dispensed_quantity,
                                    batch_number: med.batch_no,
                                    drug_name: med.drug_name,
                                    dosage: med.dosage,
                                    frequency: med.frequency,
                                    item_name: med.item_name,
                                    store_name: med.store_name,
                                    unit_price: med.unit_price,
                                    expiry_date: med.expiry_date,
                                    food_timing: med.food_timing,
                                    instructions: med.instructions,
                                    quantity_prescribed: med.quantity_prescribed
                                  })) || []
                                };
                                setSelectedFulfillment(fulfillmentForView);
                                onDetailsOpen();
                              }}
                              w="full"
                            >
                              View Details
                            </Button>
                            {issue.invoice && (
                              <Button
                                leftIcon={<FaFileInvoice />}
                                colorScheme="green"
                                size="sm"
                                onClick={() => handleViewInvoice(issue)}
                                w="full"
                              >
                                View Invoice
                              </Button>
                            )}
                          </VStack>
                        </GridItem>
                      </Grid>

                      {/* Medicines Preview */}
                      <Box mt={4} pt={4} borderTop="1px solid" borderColor="gray.100">
                        <Text fontSize="sm" fontWeight="medium" color="gray.600" mb={2}>
                          Medications Issued:
                        </Text>
                        <Wrap spacing={2}>
                          {issue.medicines_issued?.slice(0, 5).map((med, idx) => (
                            <WrapItem key={idx}>
                              <Tag colorScheme="blue" size="sm">
                                <TagLeftIcon as={FaPills} />
                                <TagLabel>
                                  {med.drug_name} ({med.dispensed_quantity} units)
                                </TagLabel>
                              </Tag>
                            </WrapItem>
                          ))}
                          {issue.medicines_issued?.length > 5 && (
                            <WrapItem>
                              <Tag size="sm">
                                <TagLabel>
                                  +{issue.medicines_issued.length - 5} more
                                </TagLabel>
                              </Tag>
                            </WrapItem>
                          )}
                        </Wrap>
                      </Box>
                    </CardBody>
                  </Card>
                ))}
              </VStack>
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* Details Modal */}
      {selectedFulfillment && (
        <FulfillmentDetailsModal
          isOpen={isDetailsOpen}
          onClose={onDetailsClose}
          fulfillment={selectedFulfillment}
        />
      )}

      {/* Issue Confirmation Modal */}
      {selectedFulfillment && selectedFulfillment.fulfillment_date && !selectedFulfillment.medications_dispensed?.every(m => m.issued) && (
        <IssueConfirmationModal
          isOpen={isIssueOpen}
          onClose={onIssueClose}
          onConfirm={confirmIssueDrugs}
          fulfillment={selectedFulfillment}
        />
      )}

      {/* Invoice View Modal */}
      {selectedInvoice && hospitalInfo && (
        <Modal isOpen={isInvoiceOpen} onClose={onInvoiceClose} size="6xl">
          <ModalOverlay />
          <ModalContent maxW="900px">
            <ModalHeader bg="blue.50" borderBottom="1px solid" borderColor="blue.100">
              <Flex align="center" justify="space-between">
                <Flex align="center" gap={3}>
                  <Icon as={FaFileInvoice} color="blue.500" />
                  <Box>
                    <Heading size="md">Invoice Details</Heading>
                    <Text fontSize="sm" color="gray.600">
                      {selectedInvoice.invoice.invoice_number}
                    </Text>
                  </Box>
                </Flex>
                <HStack spacing={2}>
                  <Button
                    leftIcon={<FaPrint />}
                    colorScheme="blue"
                    variant="outline"
                    size="sm"
                    onClick={handlePrintInvoice}
                  >
                    Print
                  </Button>
                  <Button
                    leftIcon={<FaDownload />}
                    colorScheme="green"
                    size="sm"
                    onClick={handleDownloadPDF}
                  >
                    Download PDF
                  </Button>
                </HStack>
              </Flex>
            </ModalHeader>
            <ModalCloseButton />
            
            <ModalBody py={6} bg="gray.50">
              <Box id="invoice-content" ref={invoiceRef} bg="white" p={8} borderRadius="lg" shadow="sm">
                {/* Invoice Header */}
                <Flex justify="space-between" mb={6} borderBottom="2px solid" borderColor="gray.200" pb={4}>
                  <Flex align="center" gap={4}>
                    {hospitalInfo.hospital_logo && (
                      <Image 
                        src={hospitalInfo.hospital_logo} 
                        alt="Hospital Logo" 
                        height="60px" 
                        objectFit="contain"
                      />
                    )}
                    <Box>
                      <Heading size="lg" color="blue.700">{hospitalInfo.hospital_name}</Heading>
                      <Text fontSize="sm" color="gray.600">{hospitalInfo.hospital_address}</Text>
                      <Text fontSize="sm" color="gray.600">Email: {hospitalInfo.email}</Text>
                    </Box>
                  </Flex>
                  <Box textAlign="right">
                    <Heading size="md" color="gray.700">INVOICE</Heading>
                    <Text fontSize="sm" color="gray.600">#{selectedInvoice.invoice.invoice_number}</Text>
                    <Badge colorScheme={selectedInvoice.invoice.is_paid ? "green" : "yellow"} fontSize="md" mt={1}>
                      {selectedInvoice.invoice.is_paid ? 'PAID' : 'UNPAID'}
                    </Badge>
                  </Box>
                </Flex>

                {/* Invoice Details */}
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} mb={6}>
                  <Box>
                    <Text fontWeight="bold" color="gray.700" mb={2}>Bill To:</Text>
                    <Box bg="gray.50" p={3} borderRadius="md">
                      <Text fontWeight="semibold">{selectedInvoice.patient_name || `Patient #${selectedInvoice.patient_id}`}</Text>
                      <Text fontSize="sm" color="gray.600">Issue ID: #{selectedInvoice.issue_id}</Text>
                      <Text fontSize="sm" color="gray.600">Fulfillment: #{selectedInvoice.fulfillment_id}</Text>
                      <Text fontSize="sm" color="gray.600">Prescription: #{selectedInvoice.prescription_id}</Text>
                    </Box>
                  </Box>
                  <Box>
                    <Text fontWeight="bold" color="gray.700" mb={2}>Invoice Details:</Text>
                    <Box bg="gray.50" p={3} borderRadius="md">
                      <Flex justify="space-between">
                        <Text fontSize="sm" color="gray.600">Date:</Text>
                        <Text fontWeight="medium">{new Date(selectedInvoice.invoice.created_at).toLocaleDateString()}</Text>
                      </Flex>
                      <Flex justify="space-between">
                        <Text fontSize="sm" color="gray.600">Time:</Text>
                        <Text fontWeight="medium">{new Date(selectedInvoice.invoice.created_at).toLocaleTimeString()}</Text>
                      </Flex>
                      <Flex justify="space-between">
                        <Text fontSize="sm" color="gray.600">Store:</Text>
                        <Text fontWeight="medium">{selectedInvoice.medicines_issued?.[0]?.store_name || 'N/A'}</Text>
                      </Flex>
                      <Flex justify="space-between">
                        <Text fontSize="sm" color="gray.600">Payment:</Text>
                        <Badge colorScheme={selectedInvoice.invoice.is_paid ? "green" : "yellow"}>
                          {selectedInvoice.invoice.is_paid ? 'Paid' : 'Unpaid'}
                        </Badge>
                      </Flex>
                      {selectedInvoice.invoice.payment_method && (
                        <Flex justify="space-between">
                          <Text fontSize="sm" color="gray.600">Payment Method:</Text>
                          <Text fontWeight="medium">{selectedInvoice.invoice.payment_method}</Text>
                        </Flex>
                      )}
                    </Box>
                  </Box>
                </SimpleGrid>

                {/* Invoice Items Table */}
                <Box overflowX="auto" mb={6}>
                  <Table variant="simple" size="sm">
                    <Thead bg="blue.50">
                      <Tr>
                        <Th>#</Th>
                        <Th>Item Name</Th>
                        <Th isNumeric>Qty</Th>
                        <Th isNumeric>Rate</Th>
                        <Th isNumeric>Total</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {selectedInvoice.invoice.items?.map((item, idx) => (
                        <Tr key={idx}>
                          <Td>{idx + 1}</Td>
                          <Td>
                            <Text fontWeight="medium">{item.item_name}</Text>
                            <Text fontSize="xs" color="gray.500">{item.item_code}</Text>
                          </Td>
                          <Td isNumeric>{parseFloat(item.quantity).toFixed(2)}</Td>
                          <Td isNumeric>{formatCurrency(item.rate)}</Td>
                          <Td isNumeric fontWeight="bold">{formatCurrency(item.total_amount)}</Td>
                        </Tr>
                      ))}
                    </Tbody>
                    <Tfoot bg="gray.50">
                      <Tr>
                        <Td colSpan={4} textAlign="right" fontWeight="bold">Total Amount:</Td>
                        <Td isNumeric fontWeight="bold" fontSize="lg" color="blue.600">
                          {formatCurrency(selectedInvoice.invoice.total_amount)}
                        </Td>
                      </Tr>
                    </Tfoot>
                  </Table>
                </Box>

                {/* Footer */}
                <Flex justify="space-between" borderTop="2px solid" borderColor="gray.200" pt={4}>
                  <Box>
                    <Text fontSize="sm" color="gray.500">
                      Payment Status: {selectedInvoice.invoice.is_paid ? 'Paid' : 'Pending'}
                    </Text>
                    {selectedInvoice.invoice.payment_method && (
                      <Text fontSize="sm" color="gray.500">
                        Payment Method: {selectedInvoice.invoice.payment_method}
                      </Text>
                    )}
                  </Box>
                  <Box textAlign="right">
                    <Text fontSize="sm" color="gray.500">Thank you for your business!</Text>
                    <Text fontSize="xs" color="gray.400">Generated on: {new Date().toLocaleString()}</Text>
                  </Box>
                </Flex>
              </Box>
            </ModalBody>

            <ModalFooter borderTop="1px solid" borderColor="gray.200">
              <Button variant="outline" mr={3} onClick={onInvoiceClose}>
                Close
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </Container>
  );
};

// Enhanced Details Modal
const FulfillmentDetailsModal = ({ isOpen, onClose, fulfillment }) => {
  const medications = fulfillment.medications_dispensed || [];
  const isIssued = medications.every(med => med.issued);

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="6xl">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader 
          bg={isIssued ? "green.50" : "blue.50"} 
          borderBottom="1px solid" 
          borderColor={isIssued ? "green.100" : "blue.100"}
        >
          <Flex align="center" gap={3}>
            <Icon as={isIssued ? FaReceipt : FaFilePrescription} color={isIssued ? "green.500" : "blue.500"} />
            <Box>
              <Heading size="md">
                {isIssued ? 'Issued Prescription Details' : 'Prescription Fulfillment Details'}
              </Heading>
              <Text fontSize="sm" color="gray.600" mt={1}>
                {isIssued ? 'Issue' : 'Fulfillment'} ID: {fulfillment.fulfillment_id} • 
                Patient ID: {fulfillment.patient_id} • 
                Date: {new Date(fulfillment.fulfillment_date || fulfillment.issue_date).toLocaleDateString()}
              </Text>
            </Box>
          </Flex>
        </ModalHeader>
        <ModalCloseButton />
        
        <ModalBody py={6}>
          <SimpleGrid columns={{ base: 1, lg: 3 }} spacing={6}>
            {/* Patient & Prescription Info */}
            <Box>
              <Heading size="sm" mb={4} color="gray.700">Patient Information</Heading>
              <Card variant="outline">
                <CardBody>
                  <VStack spacing={4} align="stretch">
                    <InfoItem label="Patient ID" value={fulfillment.patient_id} icon={FaUserInjured} />
                    <InfoItem label="Case Sheet ID" value={fulfillment.casesheet_id || 'N/A'} icon={FaHospital} />
                    <InfoItem label="Prescription ID" value={fulfillment.prescription_id || 'N/A'} icon={FaStethoscope} />
                    <InfoItem 
                      label={isIssued ? "Issued By" : "Fulfilled By"} 
                      value={isIssued ? `Staff #${fulfillment.fulfilled_by || 'Unknown'}` : `Staff #${fulfillment.fulfilled_by}`} 
                      icon={FaIdCard} 
                    />
                  </VStack>
                </CardBody>
              </Card>
            </Box>

            {/* Medications Summary */}
            <Box>
              <Heading size="sm" mb={4} color="gray.700">Medications Summary</Heading>
              <Card variant="outline">
                <CardBody>
                  <VStack spacing={4}>
                    <Stat>
                      <StatLabel>Total Medications</StatLabel>
                      <StatNumber fontSize="3xl">{medications.length}</StatNumber>
                      <StatHelpText>
                        <Flex align="center" gap={1}>
                          <Icon as={FaPills} /> 
                          {isIssued ? 
                            'All issued' : 
                            `${medications.filter(m => !m.issued).length} pending issuance`
                          }
                        </Flex>
                      </StatHelpText>
                    </Stat>
                    
                    <Divider />
                    
                    <Box width="full">
                      <Text fontSize="sm" color="gray.600" mb={2}>Primary Store</Text>
                      <Tag colorScheme="purple" size="lg" px={3} py={2}>
                        <Icon as={FaWarehouse} mr={2} />
                        {medications[0]?.store_name || 'Not Specified'}
                      </Tag>
                    </Box>
                  </VStack>
                </CardBody>
              </Card>
            </Box>

            {/* Financial Summary */}
            <Box>
              <Heading size="sm" mb={4} color="gray.700">Financial Summary</Heading>
              <Card variant="outline">
                <CardBody>
                  <VStack spacing={4}>
                    <InfoItem 
                      label="Total Value" 
                      value={formatCurrency(medications.reduce((t, m) => t + (m.quantity_dispensed || m.dispensed_quantity || 0) * (m.unit_price || 0), 0))}
                      icon={FaDollarSign}
                      valueSize="2xl"
                    />
                    <Divider />
                    <Box width="full">
                      <Text fontSize="sm" color="gray.600" mb={2}>Items Breakdown</Text>
                      {medications.slice(0, 3).map((med, idx) => (
                        <Flex key={idx} justify="space-between" mb={1} fontSize="sm">
                          <Text>{med.drug_name}</Text>
                          <Text fontWeight="semibold">
                            {formatCurrency((med.quantity_dispensed || med.dispensed_quantity || 0) * (med.unit_price || 0))}
                          </Text>
                        </Flex>
                      ))}
                      {medications.length > 3 && (
                        <Text fontSize="xs" color="gray.500" textAlign="center" mt={2}>
                          +{medications.length - 3} more items
                        </Text>
                      )}
                    </Box>
                  </VStack>
                </CardBody>
              </Card>
            </Box>
          </SimpleGrid>

          {/* Medications Table */}
          <Box mt={8}>
            <Heading size="sm" mb={4} color="gray.700">Medications List</Heading>
            <Card variant="outline">
              <Box overflowX="auto">
                <Table size="md">
                  <Thead bg={isIssued ? "green.50" : "blue.50"}>
                    <Tr>
                      <Th>Drug Name</Th>
                      <Th>Dosage</Th>
                      <Th>Frequency</Th>
                      <Th isNumeric>Prescribed</Th>
                      <Th isNumeric>{isIssued ? 'Issued' : 'To Dispense'}</Th>
                      <Th>Batch No</Th>
                      <Th>Store</Th>
                      <Th>Expiry</Th>
                      <Th>Status</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {medications.map((med, index) => (
                      <Tr key={index} _hover={{ bg: 'gray.50' }}>
                        <Td>
                          <Flex align="center" gap={3}>
                            <Icon as={FaPills} color={isIssued ? "green.500" : "blue.500"} />
                            <Box>
                              <Text fontWeight="semibold">{med.drug_name}</Text>
                              <Text fontSize="xs" color="gray.600">{med.item_name}</Text>
                            </Box>
                          </Flex>
                        </Td>
                        <Td>{med.dosage}</Td>
                        <Td>
                          <Tag colorScheme="teal" size="sm">{med.frequency}</Tag>
                        </Td>
                        <Td isNumeric>
                          <Badge colorScheme="blue" variant="subtle" px={2} py={1}>
                            {med.quantity_prescribed}
                          </Badge>
                        </Td>
                        <Td isNumeric>
                          <Badge colorScheme="green" variant="subtle" px={2} py={1}>
                            {med.quantity_dispensed || med.dispensed_quantity}
                          </Badge>
                        </Td>
                        <Td>
                          <Tag colorScheme="orange" size="sm">{med.batch_number || med.batch_no}</Tag>
                        </Td>
                        <Td>
                          <Flex align="center" gap={2}>
                            <Icon as={FaWarehouse} color="purple.500" />
                            {med.store_name}
                          </Flex>
                        </Td>
                        <Td>
                          {med.expiry_date ? (
                            <Badge 
                              colorScheme={new Date(med.expiry_date) > new Date() ? "green" : "red"}
                              variant="subtle"
                            >
                              {new Date(med.expiry_date).toLocaleDateString()}
                            </Badge>
                          ) : (
                            <Text fontSize="sm" color="gray.500">N/A</Text>
                          )}
                        </Td>
                        <Td>
                          <Badge 
                            colorScheme={med.issued || isIssued ? "green" : "orange"}
                            borderRadius="full"
                            px={3}
                            py={1}
                          >
                            {med.issued || isIssued ? 'Issued' : 'Pending'}
                          </Badge>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            </Card>
          </Box>
        </ModalBody>

        <ModalFooter borderTop="1px solid" borderColor="gray.200">
          <Button variant="outline" mr={3} onClick={onClose}>
            Close
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

// Issue Confirmation Modal
const IssueConfirmationModal = ({ isOpen, onClose, onConfirm, fulfillment }) => {
  const medications = fulfillment.medications_dispensed || [];
  const pendingCount = medications.filter(m => !m.issued).length;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader bg="green.50" borderBottom="1px solid" borderColor="green.100">
          <Flex align="center" gap={3}>
            <Icon as={FaMedkit} color="green.500" />
            <Heading size="md">Confirm Drug Issuance</Heading>
          </Flex>
        </ModalHeader>
        <ModalCloseButton />
        
        <ModalBody py={6}>
          <VStack spacing={6} align="stretch">
            <Alert status="info" borderRadius="md">
              <AlertIcon />
              <Box>
                <AlertTitle>Issuance Summary</AlertTitle>
                <AlertDescription>
                  You are about to issue {pendingCount} medication(s) for Patient #{fulfillment.patient_id}
                </AlertDescription>
              </Box>
            </Alert>

            <Card variant="outline">
              <CardBody>
                <VStack spacing={4} align="stretch">
                  <InfoItem label="Patient ID" value={fulfillment.patient_id} />
                  <InfoItem label="Fulfillment ID" value={fulfillment.fulfillment_id} />
                  <InfoItem label="Total Items" value={medications.length} />
                  <InfoItem 
                    label="Store" 
                    value={medications[0]?.store_name || 'Not Specified'} 
                  />
                  
                  <Divider />
                  
                  <Box>
                    <Text fontWeight="semibold" mb={2}>Items to be issued:</Text>
                    {medications.filter(m => !m.issued).map((med, idx) => (
                      <Flex key={idx} justify="space-between" mb={1} fontSize="sm">
                        <Text>{med.drug_name}</Text>
                        <Text fontWeight="semibold">{med.quantity_dispensed} units</Text>
                      </Flex>
                    ))}
                  </Box>
                </VStack>
              </CardBody>
            </Card>

            <Alert status="warning" borderRadius="md">
              <AlertIcon />
              <Text fontSize="sm">
                This action will update inventory records and cannot be undone. 
                Please verify all details before proceeding.
              </Text>
            </Alert>
          </VStack>
        </ModalBody>

        <ModalFooter borderTop="1px solid" borderColor="gray.200">
          <Button variant="outline" mr={3} onClick={onClose}>
            Cancel
          </Button>
          <Button colorScheme="green" onClick={onConfirm} leftIcon={<FaCheckCircle />}>
            Confirm & Proceed
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

// Reusable InfoItem Component
const InfoItem = ({ label, value, icon: IconComponent, valueSize = "lg" }) => (
  <Flex align="center" justify="space-between">
    <Flex align="center" gap={2}>
      {IconComponent && <Icon as={IconComponent} color="gray.500" />}
      <Text fontSize="sm" color="gray.600">{label}</Text>
    </Flex>
    <Text fontSize={valueSize} fontWeight="semibold" color="gray.800">
      {value}
    </Text>
  </Flex>
);

// Helper function for currency formatting
const formatCurrency = (amount) => {
  return `INR ${parseFloat(amount || 0).toFixed(2)}`;
};

export default DrugIssuePage;