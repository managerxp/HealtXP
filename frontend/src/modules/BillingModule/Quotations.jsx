import React, { useState, useEffect, useRef } from 'react';
import {
  Box, Container, VStack, HStack, Heading, Text, Button, Badge,
  Alert, AlertIcon, Spinner, Flex, useToast, SimpleGrid,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
  ModalCloseButton, useDisclosure, Table, Thead, Tbody, Tr, Th, Td,
  TableContainer, Input, InputGroup, InputLeftElement,
  FormControl, FormLabel, Select, IconButton, Card, CardBody,
  Divider, Tag, TagLabel, TagLeftIcon, Wrap, WrapItem, Grid 
} from '@chakra-ui/react';
import axios from 'axios';
import {
  FiSearch, FiPlus, FiTrash2, FiUser, FiFileText, FiX,
  FiCheckCircle, FiPrinter, FiDownload, FiEye
} from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { useReactToPrint } from 'react-to-print';

const BaseUrl = import.meta.env.VITE_API_URL;

// Helper function to convert number to words
const numberToWords = (num) => {
  if (num === 0) return 'Zero';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const inWords = (n) => {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' : '') + a[n % 10];
    if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' : '') + inWords(n % 100);
    if (n < 100000) return inWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' : '') + inWords(n % 1000);
    if (n < 10000000) return inWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' : '') + inWords(n % 100000);
    return inWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' : '') + inWords(n % 10000000);
  };
  let str = inWords(Math.floor(num));
  return str + ' Rupees Only';
};

const QuotationsPage = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const employeeId = user?.id || user?.employee_id;
  const hospitalName = user?.hospital_name || 'Hospital Name';
  const hospitalAddress = user?.hospital_address || 'Hospital Address Line 1, City - 000000';
  const hospitalPhone = user?.hospital_phone || '+91 00000 00000';
  const hospitalEmail = user?.hospital_email || 'info@hospital.com';
  
  const [quotations, setQuotations] = useState([]);
  const [filteredQuotations, setFilteredQuotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState({
    total_quotations: 0,
    total_amount: 0,
    total_items: 0,
    approved_count: 0,
    pending_count: 0,
    unique_patients: 0
  });
  const [selectedQuotation, setSelectedQuotation] = useState(null);
  
  // Create Quotation State
  const [patientsList, setPatientsList] = useState([]);
  const [servicesList, setServicesList] = useState([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [quotationItems, setQuotationItems] = useState([]);
  const [newServiceType, setNewServiceType] = useState('');
  const [newServiceId, setNewServiceId] = useState('');
  const [newQty, setNewQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isViewOpen, onOpen: onViewOpen, onClose: onViewClose } = useDisclosure();
  const toast = useToast();
  const printRef = useRef();

  // Fetch quotations on load
  useEffect(() => {
    if (hospitalId) fetchQuotations();
  }, [hospitalId]);

  useEffect(() => {
    applyFilters();
  }, [quotations, searchTerm]);

  const fetchQuotations = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${BaseUrl}/quotations?hospital_id=${hospitalId}`);
      if (response.data.success) {
        setQuotations(response.data.data);
        setFilteredQuotations(response.data.data);
        setSummary(response.data.summary);
        setTotalPages(Math.ceil(response.data.data.length / itemsPerPage));
      }
    } catch (error) {
      toast({ 
        title: 'Error', 
        description: 'Failed to fetch quotations', 
        status: 'error', 
        duration: 3000 
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchPatients = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/patients?hospital_id=${hospitalId}`);
      if (response.data) {
        setPatientsList(response.data.patients || response.data.data || []);
      }
    } catch (error) {
      console.error('Error fetching patients:', error);
    }
  };

  const fetchServices = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/revised-service-map?hospital_id=${hospitalId}`);
      if (response.data) {
        setServicesList(response.data.data || []);
      }
    } catch (error) {
      console.error('Error fetching services:', error);
    }
  };

  const handleOpenCreateModal = () => {
    setSelectedPatient(null);
    setPatientSearch('');
    setQuotationItems([]);
    setNewServiceType('');
    setNewServiceId('');
    setNewQty(1);
    fetchPatients();
    fetchServices();
    onOpen();
  };

  const handleViewQuotation = (quotation) => {
    setSelectedQuotation(quotation);
    onViewOpen();
  };

  // Extract unique active service types
  const activeServicesList = servicesList.filter(s => s.is_active !== false);
  const serviceTypes = [...new Set(activeServicesList.map(s => s.service_type).filter(Boolean))];
  const availableServices = activeServicesList.filter(s => s.service_type === newServiceType);

  const handleAddServiceRow = () => {
    if (!newServiceId) {
      toast({ 
        title: 'Select Service', 
        description: 'Please select a service to add.', 
        status: 'warning', 
        duration: 2000 
      });
      return;
    }
    
    const service = servicesList.find(s => s.service_id === parseInt(newServiceId));
    if (service) {
      const exists = quotationItems.find(item => item.service_id === service.service_id);
      if (exists) {
        toast({ 
          title: 'Already Added', 
          description: 'This service is already in the quotation.', 
          status: 'info', 
          duration: 2000 
        });
        return;
      }

      const qty = Math.max(1, parseInt(newQty) || 1);
      const newItem = {
        service_id: service.service_id,
        service_name: service.service_name,
        service_type: service.service_type,
        quantity: qty,
        unit_price: parseFloat(service.price).toFixed(2),
        total_price: (parseFloat(service.price) * qty).toFixed(2)
      };
      
      setQuotationItems([...quotationItems, newItem]);
      setNewServiceId(''); 
      setNewQty(1);
    }
  };

  const handleQtyChange = (serviceId, qty) => {
    const updatedItems = quotationItems.map(item => {
      if (item.service_id === serviceId) {
        const newQty = Math.max(1, parseInt(qty) || 1);
        return {
          ...item,
          quantity: newQty,
          total_price: (parseFloat(item.unit_price) * newQty).toFixed(2)
        };
      }
      return item;
    });
    setQuotationItems(updatedItems);
  };

  const handleRemoveItem = (serviceId) => {
    setQuotationItems(quotationItems.filter(item => item.service_id !== serviceId));
  };

  const calculateTotal = () => {
    return quotationItems.reduce((sum, item) => sum + parseFloat(item.total_price), 0).toFixed(2);
  };

  const handleCreateQuotation = async () => {
    if (!selectedPatient) {
      toast({ 
        title: 'No Patient Selected', 
        description: 'Please search and select a patient.', 
        status: 'warning', 
        duration: 3000 
      });
      return;
    }
    
    if (quotationItems.length === 0) {
      toast({ 
        title: 'No Items Added', 
        description: 'Please add at least one service.', 
        status: 'warning', 
        duration: 3000 
      });
      return;
    }

    setSubmitting(true);
    try {
      const formattedItems = quotationItems.map(item => ({
        service_id: item.service_id,
        service_name: item.service_name,
        quantity: parseInt(item.quantity),
        unit_price: parseFloat(item.unit_price)
      }));

      const payload = {
        patient_id: parseInt(selectedPatient.patient_id),
        hospital_id: parseInt(hospitalId),
        umr_number: selectedPatient.umr_no || null,
        created_by: employeeId ? parseInt(employeeId) : null,
        items: formattedItems
      };

      const response = await axios.post(`${BaseUrl}/quotations`, payload);

      if (response.data.success) {
        toast({ 
          title: 'Success', 
          description: `Quotation ${response.data.data.quotation_number} created successfully.`, 
          status: 'success', 
          duration: 3000 
        });
        
        onClose();
        setSelectedPatient(null);
        setPatientSearch('');
        setQuotationItems([]);
        setNewServiceType('');
        setNewServiceId('');
        setNewQty(1);
        fetchQuotations();
      } else {
        throw new Error(response.data.message || 'Failed to create quotation');
      }
    } catch (error) {
      console.error('Error creating quotation:', error);
      toast({ 
        title: 'Error', 
        description: error.response?.data?.message || error.message || 'Failed to create quotation.', 
        status: 'error', 
        duration: 3000 
      });
    } finally {
      setSubmitting(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...quotations];
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(item =>
        item.patient_name?.toLowerCase().includes(term) ||
        item.quotation_number?.toLowerCase().includes(term) ||
        item.umr_number?.toLowerCase().includes(term) ||
        item.id?.toLowerCase().includes(term)
      );
    }
    setFilteredQuotations(filtered);
    setTotalPages(Math.ceil(filtered.length / itemsPerPage));
    setCurrentPage(1);
  };

  const getPaginatedData = () => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredQuotations.slice(startIndex, endIndex);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const formatCurrency = (amount) => parseFloat(amount).toFixed(2);

  const filteredPatients = patientsList.filter(p => 
    p.umr_no?.toLowerCase().includes(patientSearch.toLowerCase()) || 
    `${p.first_name} ${p.last_name}`.toLowerCase().includes(patientSearch.toLowerCase())
  );

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Quotation-${selectedQuotation?.quotation_number || 'print'}`,
    pageStyle: `
      @page { margin: 10mm; size: A4; }
      @media print {
        body { background: white; -webkit-print-color-adjust: exact; }
        .no-print { display: none !important; }
        .quotation-print { border: 1px solid #000 !important; box-shadow: none !important; padding: 0 !important; }
        .quotation-table th, .quotation-table td { border-color: #000 !important; }
      }
    `,
  });

  const handleDownloadPDF = () => handlePrint();

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F1F1F1">
        <VStack spacing={4}>
          <Spinner size="xl" color="#111111" thickness="4px" />
          <Text color="var(--hx-muted)" fontSize="13px">Loading quotations...</Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box bg="#F1F1F1" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        <VStack spacing="16px" align="stretch">
          {/* Header */}
          <Flex justify="space-between" align="center" mb="4px" pb="16px" borderBottom="1px solid #EFEFEF">
            <Box>
              <Flex align="center" gap="10px" mb="4px">
                <Box bg="#f0fdf4" p="8px" borderRadius="6px">
                  <FiFileText size={16} color="#166534" />
                </Box>
                <Heading fontSize="18px" fontWeight="600" color="#161616">Quotations</Heading>
              </Flex>
              <Text fontSize="13px" color="var(--hx-muted)">Manage patient quotations and estimates</Text>
            </Box>
            <Button 
              leftIcon={<FiPlus size={12} />} 
              bg="#166534" 
              color="white" 
              onClick={handleOpenCreateModal} 
              size="sm" 
              h="32px" 
              px="14px" 
              borderRadius="6px" 
              fontSize="13px" 
              fontWeight="500" 
              _hover={{ bg: "#14532D" }}
            >
              Create Quotation
            </Button>
          </Flex>

          {/* Stats */}
          <SimpleGrid columns={{ base: 1, md: 5 }} spacing="12px" mb="8px">
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #166534" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Total Quotations</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{summary.total_quotations}</Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #111111" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Total Amount</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">₹{formatCurrency(summary.total_amount)}</Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #4A3FD1" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Total Items</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{summary.total_items}</Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #166534" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Approved</Text>
              <Text fontSize="18px" fontWeight="700" color="#166534" mt="4px">{summary.approved_count}</Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #C2410C" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Pending</Text>
              <Text fontSize="18px" fontWeight="700" color="#C2410C" mt="4px">{summary.pending_count}</Text>
            </Box>
          </SimpleGrid>

          {/* Search */}
          <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #EFEFEF" borderRadius="8px" px="14px" py="10px">
            <FiSearch size={12} color="#b0b8c4" />
            <Input
              placeholder="Search quotation number, patient, or UMR..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              variant="unstyled"
              fontSize="14px"
              color="#161616"
              _placeholder={{ color: "#b0b8c4" }}
              flex="1"
            />
          </Flex>

          {/* Results Table */}
          <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
            <Flex justify="space-between" align="center" px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
              <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">Quotations List</Text>
            </Flex>
            
            {filteredQuotations.length === 0 ? (
              <Flex justify="center" align="center" h="250px" flexDirection="column">
                <FiFileText size={24} color="#b0b8c4" />
                <Text fontSize="13px" color="#6B6B75" fontWeight="500" mt="8px">No quotations found</Text>
                <Text fontSize="13px" color="var(--hx-placeholder)">Create a new quotation to get started</Text>
              </Flex>
            ) : (
              <>
                <TableContainer>
                  <Table variant="simple" size="sm">
                    <Thead bg="#fafbfc">
                      <Tr>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)">Quotation #</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)">Patient</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)">UMR</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)">Amount</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)">Items</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)">Status</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)">Date</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" textAlign="right">Action</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {getPaginatedData().map((quotation) => (
                        <Tr key={quotation.id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                          <Td>
                            <Flex bg="#F0EEFE" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{quotation.quotation_number}</Text>
                            </Flex>
                          </Td>
                          <Td>
                            <Text fontSize="13px" color="var(--hx-ink)">{quotation.patient_name}</Text>
                            <Text fontSize="13px" color="var(--hx-placeholder)">ID: {quotation.patient_id}</Text>
                          </Td>
                          <Td>
                            <Flex bg="#f5f3ff" borderRadius="4px" px="6px" py="1px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="500" color="var(--hx-accent-ink)">{quotation.umr_number}</Text>
                            </Flex>
                          </Td>
                          <Td>
                            <Text fontSize="13px" fontWeight="700" color="#161616">₹{formatCurrency(quotation.final_amount || quotation.total_amount)}</Text>
                          </Td>
                          <Td>
                            <Flex bg="#F0EEFE" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">{quotation.items?.length || 0} items</Text>
                            </Flex>
                          </Td>
                          <Td>
                            {quotation.is_approved ? (
                              <Badge colorScheme="green" fontSize="13px" px="6px" py="2px" borderRadius="4px">
                                Approved
                              </Badge>
                            ) : (
                              <Badge colorScheme="orange" fontSize="13px" px="6px" py="2px" borderRadius="4px">
                                Pending
                              </Badge>
                            )}
                          </Td>
                          <Td fontSize="13px" color="var(--hx-ink-2)">{formatDate(quotation.quotation_date)}</Td>
                          <Td textAlign="right">
                            <Button 
                              leftIcon={<FiEye size={10} />} 
                              size="sm" 
                              h="28px" 
                              px="10px" 
                              bg="#111111" 
                              color="white" 
                              borderRadius="6px" 
                              fontSize="13px" 
                              fontWeight="500" 
                              _hover={{ bg: "#262629" }}
                              onClick={() => handleViewQuotation(quotation)}
                            >
                              View
                            </Button>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>

                {totalPages > 1 && (
                  <Flex justify="center" align="center" p="12px" borderTop="1px solid #EFEFEF">
                    <HStack spacing="4px">
                      <Button 
                        size="sm" 
                        h="30px" 
                        px="10px" 
                        variant="outline" 
                        borderColor="#EFEFEF" 
                        color="#5f6b7a" 
                        borderRadius="6px" 
                        fontSize="13px" 
                        isDisabled={currentPage === 1} 
                        onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                      >
                        Previous
                      </Button>
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum = i + 1;
                        if (totalPages > 5 && currentPage > 3) {
                          pageNum = currentPage - 2 + i;
                          if (pageNum > totalPages) pageNum = totalPages - 4 + i;
                        }
                        return (
                          <Button 
                            key={pageNum} 
                            size="sm" 
                            h="30px" 
                            minW="30px" 
                            px="10px" 
                            variant={currentPage === pageNum ? "solid" : "outline"} 
                            bg={currentPage === pageNum ? "#111111" : "white"} 
                            color={currentPage === pageNum ? "white" : "#5f6b7a"} 
                            borderColor={currentPage === pageNum ? "#111111" : "#EFEFEF"} 
                            borderRadius="6px" 
                            fontSize="13px" 
                            onClick={() => setCurrentPage(pageNum)}
                          >
                            {pageNum}
                          </Button>
                        );
                      })}
                      <Button 
                        size="sm" 
                        h="30px" 
                        px="10px" 
                        variant="outline" 
                        borderColor="#EFEFEF" 
                        color="#5f6b7a" 
                        borderRadius="6px" 
                        fontSize="13px" 
                        isDisabled={currentPage === totalPages} 
                        onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                      >
                        Next
                      </Button>
                    </HStack>
                  </Flex>
                )}
              </>
            )}
          </Box>
        </VStack>
      </Container>

      {/* Create Quotation Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="6xl" scrollBehavior="inside">
        <ModalOverlay bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #EFEFEF" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px">
            <Flex align="center" gap="8px">
              <FiPlus size={14} color="#166534" />
              <Box>
                <Text fontSize="14px" fontWeight="600" color="#161616">Create Quotation</Text>
                <Text fontSize="13px" color="var(--hx-muted)" mt="2px">Search patient and add services to generate quotation</Text>
              </Box>
            </Flex>
          </ModalHeader>
          <ModalCloseButton />
          
          <ModalBody p="24px" bg="#F1F1F1" overflowY="auto">
            <VStack spacing="20px" align="stretch">
              {/* Step 1: Patient Search */}
              {!selectedPatient ? (
                <Box bg="white" border="1px solid #EFEFEF" borderRadius="6px" p="16px">
                  <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="12px">
                    <FiUser size={12} style={{ display: 'inline', marginRight: '6px' }} />
                    Step 1: Select Patient
                  </Text>
                  <InputGroup size="sm" mb="16px">
                    <InputLeftElement pointerEvents="none">
                      <FiSearch size={12} color="#b0b8c4" />
                    </InputLeftElement>
                    <Input
                      placeholder="Search by UMR No or Patient Name..."
                      value={patientSearch}
                      onChange={(e) => setPatientSearch(e.target.value)}
                      bg="white"
                      borderColor="#EFEFEF"
                      borderRadius="6px"
                      fontSize="13px"
                      _placeholder={{ color: "#b0b8c4" }}
                      _hover={{ borderColor: "#d0d5dd" }}
                      _focus={{ borderColor: "#166534", boxShadow: "0 0 0 1px #166534" }}
                    />
                  </InputGroup>
                  <Box maxH="300px" overflowY="auto" border="1px solid #f0f2f5" borderRadius="6px">
                    {filteredPatients.length > 0 ? (
                      filteredPatients.map(p => (
                        <Flex
                          key={p.patient_id}
                          p="12px"
                          borderBottom="1px solid #f0f2f5"
                          _hover={{ bg: "#F1F1F1", cursor: "pointer" }}
                          onClick={() => setSelectedPatient(p)}
                          align="center"
                          justify="space-between"
                        >
                          <HStack spacing="12px">
                            <Flex w="32px" h="32px" bg="#F0EEFE" borderRadius="6px" align="center" justify="center">
                              <FiUser size={12} color="#111111" />
                            </Flex>
                            <Box>
                              <Text fontSize="13px" color="var(--hx-ink)" fontWeight="600">{p.first_name} {p.last_name}</Text>
                              <Text fontSize="13px" color="var(--hx-placeholder)">ID: {p.patient_id} • {p.gender} • {p.age}y</Text>
                            </Box>
                          </HStack>
                          <Flex bg="#f5f3ff" borderRadius="4px" px="8px" py="4px">
                            <Text fontSize="13px" color="var(--hx-accent-ink)" fontWeight="500">UMR: {p.umr_no}</Text>
                          </Flex>
                        </Flex>
                      ))
                    ) : (
                      <Flex p="20px" justify="center" align="center" flexDirection="column">
                        <FiUser size={20} color="#b0b8c4" />
                        <Text fontSize="13px" color="var(--hx-muted)" mt="8px">No patients found. Try a different search.</Text>
                      </Flex>
                    )}
                  </Box>
                </Box>
              ) : (
                <Box bg="white" border="1px solid var(--hx-line-soft)" borderLeft="1px solid var(--hxp-green-ink)" borderRadius="6px" p="16px">
                  <Flex justify="space-between" align="center">
                    <HStack spacing="12px">
                      <Flex w="36px" h="36px" bg="#F0EEFE" borderRadius="6px" align="center" justify="center">
                        <FiUser size={14} color="#111111" />
                      </Flex>
                      <Box>
                        <Text fontSize="13px" color="#161616" fontWeight="600">{selectedPatient.first_name} {selectedPatient.last_name}</Text>
                        <Text fontSize="13px" color="var(--hx-muted)">
                          ID: {selectedPatient.patient_id} • {selectedPatient.gender} • {selectedPatient.age}y
                        </Text>
                      </Box>
                    </HStack>
                    <HStack spacing="12px">
                      <Flex bg="#f5f3ff" borderRadius="4px" px="8px" py="4px">
                        <Text fontSize="13px" color="var(--hx-accent-ink)" fontWeight="500">UMR: {selectedPatient.umr_no}</Text>
                      </Flex>
                      <Button 
                        size="xs" 
                        h="24px" 
                        px="8px" 
                        variant="outline" 
                        borderColor="#EFEFEF" 
                        color="#5f6b7a" 
                        borderRadius="4px" 
                        fontSize="13px" 
                        onClick={() => setSelectedPatient(null)}
                      >
                        Change
                      </Button>
                    </HStack>
                  </Flex>
                </Box>
              )}

              {/* Step 2: Service Entry */}
              {selectedPatient && (
                <Box bg="white" border="1px solid #EFEFEF" borderRadius="6px" p="16px">
                  <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="12px">
                    Step 2: Add Services
                  </Text>
                  
                  <TableContainer border="1px solid #f0f2f5" borderRadius="6px">
                    <Table variant="simple" size="sm">
                      <Thead bg="#fafbfc">
                        <Tr>
                          <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Type</Th>
                          <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Service Name</Th>
                          <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Qty</Th>
                          <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Rate</Th>
                          <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Amount</Th>
                          <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Action</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {quotationItems.map(item => (
                          <Tr key={item.service_id} borderBottom="1px solid #f0f2f5" _hover={{ bg: "#F1F1F1" }}>
                            <Td fontSize="13px" color="var(--hx-ink-2)">{item.service_type}</Td>
                            <Td fontSize="13px" color="var(--hx-ink)" fontWeight="500">{item.service_name}</Td>
                            <Td textAlign="right">
                              <Input
                                type="number"
                                value={item.quantity}
                                onChange={(e) => handleQtyChange(item.service_id, e.target.value)}
                                size="xs"
                                w="60px"
                                textAlign="right"
                                bg="white"
                                borderColor="#EFEFEF"
                                borderRadius="4px"
                              />
                            </Td>
                            <Td fontSize="13px" color="var(--hx-ink-2)" textAlign="right">₹{item.unit_price}</Td>
                            <Td fontSize="13px" color="var(--hx-ink)" fontWeight="600" textAlign="right">₹{item.total_price}</Td>
                            <Td textAlign="right">
                              <IconButton
                                icon={<FiTrash2 size={11} />}
                                size="sm"
                                w="28px"
                                h="28px"
                                minW="28px"
                                variant="ghost"
                                color="#6B6B75"
                                borderRadius="6px"
                                _hover={{ bg: "#fef2f2", color: "#B91C1C" }}
                                onClick={() => handleRemoveItem(item.service_id)}
                                aria-label="Remove"
                              />
                            </Td>
                          </Tr>
                        ))}
                        
                        {/* Data Entry Row */}
                        <Tr bg="#F1F1F1" borderBottom="1px solid #f0f2f5">
                          <Td>
                            <Select
                              placeholder="Type"
                              value={newServiceType}
                              onChange={(e) => { setNewServiceType(e.target.value); setNewServiceId(''); }}
                              size="xs"
                              bg="white"
                              borderColor="#EFEFEF"
                              borderRadius="4px"
                              fontSize="13px"
                            >
                              {serviceTypes.map(type => <option key={type} value={type}>{type}</option>)}
                            </Select>
                          </Td>
                          <Td>
                            <Select
                              placeholder="Select Service"
                              value={newServiceId}
                              onChange={(e) => setNewServiceId(e.target.value)}
                              size="xs"
                              bg="white"
                              borderColor="#EFEFEF"
                              borderRadius="4px"
                              fontSize="13px"
                              isDisabled={!newServiceType}
                            >
                              {availableServices.map(s => (
                                <option key={s.service_id} value={s.service_id}>{s.service_name}</option>
                              ))}
                            </Select>
                          </Td>
                          <Td textAlign="right">
                            <Input
                              type="number"
                              value={newQty}
                              onChange={(e) => setNewQty(e.target.value)}
                              size="xs"
                              w="60px"
                              textAlign="right"
                              bg="white"
                              borderColor="#EFEFEF"
                              borderRadius="4px"
                              fontSize="13px"
                              isDisabled={!newServiceId}
                            />
                          </Td>
                          <Td fontSize="13px" color="var(--hx-ink-2)" textAlign="right">
                            ₹{newServiceId ? parseFloat(servicesList.find(s => s.service_id === parseInt(newServiceId))?.price || 0).toFixed(2) : '0.00'}
                          </Td>
                          <Td fontSize="13px" color="var(--hx-ink)" fontWeight="600" textAlign="right">
                            ₹{newServiceId && newQty ? (parseFloat(servicesList.find(s => s.service_id === parseInt(newServiceId))?.price || 0) * parseInt(newQty || 0)).toFixed(2) : '0.00'}
                          </Td>
                          <Td textAlign="right">
                            <Button
                              leftIcon={<FiPlus size={10} />}
                              bg="#166534"
                              color="white"
                              onClick={handleAddServiceRow}
                              size="xs"
                              h="24px"
                              px="8px"
                              borderRadius="4px"
                              fontSize="13px"
                              isDisabled={!newServiceId}
                              _hover={{ bg: "#14532D" }}
                            >
                              Add
                            </Button>
                          </Td>
                        </Tr>
                      </Tbody>
                    </Table>
                  </TableContainer>
                  
                  <Flex justify="flex-end" align="center" width="100%" gap="12px" p="12px 16px" mt="8px" bg="#fafbfc" borderTop="1px solid #EFEFEF" borderRadius="6px">
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">Total:</Text>
                    <Text fontSize="16px" fontWeight="700" color="#166534">₹{calculateTotal()}</Text>
                  </Flex>
                </Box>
              )}
            </VStack>
          </ModalBody>

          <ModalFooter bg="white" borderTop="1px solid #EFEFEF" py="12px">
            <Flex justify="space-between" align="center" w="100%">
              <Button 
                variant="ghost" 
                onClick={onClose} 
                size="sm" 
                h="32px" 
                px="16px" 
                borderRadius="6px" 
                fontSize="13px" 
                color="#5f6b7a" 
                _hover={{ bg: "#f5f7fa" }}
              >
                Cancel
              </Button>
              
              <Button
                bg="#166534"
                color="white"
                onClick={handleCreateQuotation}
                isLoading={submitting}
                loadingText="Creating..."
                size="sm"
                h="32px"
                px="20px"
                borderRadius="6px"
                fontSize="13px"
                fontWeight="500"
                _hover={{ bg: "#14532D" }}
                isDisabled={!selectedPatient || quotationItems.length === 0}
                leftIcon={<FiFileText size={12} />}
              >
                Create Quotation
              </Button>
            </Flex>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* View Quotation Modal with Print and Download */}
      <Modal isOpen={isViewOpen} onClose={onViewClose} size="6xl" scrollBehavior="inside">
        <ModalOverlay bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #EFEFEF" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px">
            <Flex justify="space-between" align="center">
              <Flex align="center" gap="8px">
                <FiFileText size={14} color="#166534" />
                <Box>
                  <Text fontSize="14px" fontWeight="600" color="#161616">Quotation Details</Text>
                  <Text fontSize="13px" color="var(--hx-muted)" mt="2px">{selectedQuotation?.quotation_number}</Text>
                </Box>
              </Flex>
              <HStack spacing="8px" className="no-print">
                <Button 
                  leftIcon={<FiPrinter size={12} />} 
                  bg="#166534" 
                  color="white" 
                  onClick={handlePrint} 
                  size="sm" 
                  h="32px" 
                  px="14px" 
                  borderRadius="6px" 
                  fontSize="13px" 
                  isDisabled={!selectedQuotation} 
                  _hover={{ bg: "#14532D" }}
                >
                  Print
                </Button>
                <Button 
                  leftIcon={<FiDownload size={12} />} 
                  variant="outline" 
                  borderColor="#166534" 
                  color="#166534" 
                  onClick={handleDownloadPDF} 
                  size="sm" 
                  h="32px" 
                  px="14px" 
                  borderRadius="6px" 
                  fontSize="13px" 
                  isDisabled={!selectedQuotation} 
                  _hover={{ bg: "#EAF9E7" }}
                >
                  Download PDF
                </Button>
                <Button 
                  leftIcon={<FiX size={12} />} 
                  variant="ghost" 
                  onClick={onViewClose} 
                  size="sm" 
                  h="32px" 
                  px="14px" 
                  borderRadius="6px" 
                  fontSize="13px" 
                  color="#5f6b7a" 
                  _hover={{ bg: "#f5f7fa" }}
                >
                  Close
                </Button>
              </HStack>
            </Flex>
          </ModalHeader>
          
          <ModalBody p="24px" bg="#F1F1F1" overflowY="auto">
            {selectedQuotation && (
              <VStack spacing="16px" align="stretch">
                <Box bg="white" border="1px solid #EFEFEF" borderRadius="6px" p="16px">
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing="16px">
                    <Box>
                      <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="8px">Patient Information</Text>
                      <VStack align="start" spacing="6px" fontSize="13px">
                        <Box><Text color="var(--hx-placeholder)" fontSize="13px">Patient Name</Text><Text color="var(--hx-ink)" fontWeight="500">{selectedQuotation.patient_name}</Text></Box>
                        <Box><Text color="var(--hx-placeholder)" fontSize="13px">Patient ID</Text><Text color="var(--hx-ink)" fontWeight="500">#{selectedQuotation.patient_id}</Text></Box>
                        <Box><Text color="var(--hx-placeholder)" fontSize="13px">UMR Number</Text><Text color="var(--hx-ink)" fontWeight="500">{selectedQuotation.umr_number}</Text></Box>
                      </VStack>
                    </Box>
                    <Box>
                      <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="8px">Quotation Information</Text>
                      <VStack align="start" spacing="6px" fontSize="13px">
                        <Box><Text color="var(--hx-placeholder)" fontSize="13px">Quotation Number</Text><Text color="var(--hx-ink)" fontWeight="500">{selectedQuotation.quotation_number}</Text></Box>
                        <Box><Text color="var(--hx-placeholder)" fontSize="13px">Quotation Date</Text><Text color="var(--hx-ink)" fontWeight="500">{formatDate(selectedQuotation.quotation_date)}</Text></Box>
                        <Box>
                          <Text color="var(--hx-placeholder)" fontSize="13px">Status</Text>
                          {selectedQuotation.is_approved ? (
                            <Badge colorScheme="green" fontSize="13px" px="6px" py="2px" borderRadius="4px">Approved</Badge>
                          ) : (
                            <Badge colorScheme="orange" fontSize="13px" px="6px" py="2px" borderRadius="4px">Pending</Badge>
                          )}
                        </Box>
                        <Box>
                          <Text color="var(--hx-placeholder)" fontSize="13px">Total Amount</Text>
                          <Text fontSize="16px" fontWeight="700" color="#161616">₹{formatCurrency(selectedQuotation.total_amount)}</Text>
                        </Box>
                        {selectedQuotation.final_amount && selectedQuotation.final_amount !== selectedQuotation.total_amount && (
                          <Box>
                            <Text color="var(--hx-placeholder)" fontSize="13px">Final Amount</Text>
                            <Text fontSize="16px" fontWeight="700" color="#166534">₹{formatCurrency(selectedQuotation.final_amount)}</Text>
                          </Box>
                        )}
                      </VStack>
                    </Box>
                  </SimpleGrid>
                </Box>

                <Box bg="white" border="1px solid #EFEFEF" borderRadius="6px" overflow="hidden">
                  <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">Quotation Items</Text>
                  </Flex>
                  <TableContainer>
                    <Table variant="simple" size="sm">
                      <Thead bg="#fafbfc">
                        <Tr>
                          <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">#</Th>
                          <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Service Name</Th>
                          <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Qty</Th>
                          <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Unit Price</Th>
                          <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Total</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {selectedQuotation.items && selectedQuotation.items.length > 0 ? (
                          selectedQuotation.items.map((item, index) => (
                            <Tr key={item.id || index} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                              <Td fontSize="13px" color="var(--hx-muted)">{index + 1}</Td>
                              <Td fontSize="13px" color="var(--hx-ink)">{item.service_name}</Td>
                              <Td fontSize="13px" color="var(--hx-ink-2)" textAlign="right">{item.quantity}</Td>
                              <Td fontSize="13px" color="var(--hx-ink-2)" textAlign="right">₹{formatCurrency(item.unit_price)}</Td>
                              <Td fontSize="13px" color="var(--hx-ink)" fontWeight="600" textAlign="right">₹{formatCurrency(item.total_price)}</Td>
                            </Tr>
                          ))
                        ) : (
                          <Tr><Td colSpan={5} textAlign="center" py="16px"><Text fontSize="13px" color="var(--hx-muted)">No items found</Text></Td></Tr>
                        )}
                      </Tbody>
                    </Table>
                  </TableContainer>
                  <Flex justify="flex-end" align="center" width="100%" gap="12px" p="12px 16px" bg="#fafbfc" borderTop="1px solid #EFEFEF">
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">Total:</Text>
                    <Text fontSize="16px" fontWeight="700" color="#166534">₹{formatCurrency(selectedQuotation.final_amount || selectedQuotation.total_amount)}</Text>
                    <Text fontSize="13px" color="var(--hx-placeholder)">({selectedQuotation.items?.length || 0} items)</Text>
                  </Flex>
                </Box>

                <Text fontSize="13px" color="var(--hx-placeholder)" textAlign="right">Created by: {selectedQuotation.created_by_name || 'N/A'} • {formatDate(selectedQuotation.created_at)}</Text>
              </VStack>
            )}
          </ModalBody>

          <ModalFooter borderTop="1px solid #EFEFEF" bg="white">
            <Button 
              variant="ghost" 
              onClick={onViewClose} 
              size="sm" 
              h="32px" 
              px="14px" 
              borderRadius="6px" 
              fontSize="13px" 
              color="#5f6b7a" 
              _hover={{ bg: "#f5f7fa" }}
            >
              Close
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* HIDDEN PRINT LAYOUT - Quotation Print Style */}
      {selectedQuotation && (
        <Box style={{ position: 'absolute', left: '-9999px', top: 0, width: '210mm' }}>
          <Box className="quotation-print" ref={printRef} bg="white" color="var(--hx-ink)" p="24px" fontFamily="'Helvetica Neue, Arial, sans-serif'" fontSize="13px">
            <Flex direction="column" align="center" borderBottom="2px solid #000" pb="8px" mb="16px">
              <Heading fontSize="20px" fontWeight="bold" color="#000">{hospitalName}</Heading>
              <Text fontSize="13px" color="var(--hx-ink-2)">{hospitalAddress}</Text>
              <Text fontSize="13px" color="var(--hx-ink-2)">Ph: {hospitalPhone} | Email: {hospitalEmail}</Text>
            </Flex>

            <Flex justify="space-between" align="flex-end" mb="16px">
              <Box>
                <Text fontSize="18px" fontWeight="bold" color="var(--hx-ink)">Quotation</Text>
              </Box>
              <VStack align="flex-start" spacing="1" fontSize="13px">
                <Text><strong>Quotation No:</strong> {selectedQuotation.quotation_number}</Text>
                <Text><strong>Date:</strong> {formatDate(selectedQuotation.quotation_date)}</Text>
              </VStack>
            </Flex>

            <Grid templateColumns="1fr 1fr" gap="0" border="1px solid #000" mb="16px">
              <Box p="12px" borderRight="1px solid #000">
                <Text fontSize="13px" fontWeight="bold" mb="6px" borderBottom="1px solid var(--hx-line)" pb="4px">Patient Details</Text>
                <Text fontWeight="bold" fontSize="13px">{selectedQuotation.patient_name}</Text>
                <Text fontSize="13px">Patient ID: {selectedQuotation.patient_id}</Text>
                <Text fontSize="13px">UMR No: {selectedQuotation.umr_number}</Text>
              </Box>
              <Box p="12px">
                <Text fontSize="13px" fontWeight="bold" mb="6px" borderBottom="1px solid var(--hx-line)" pb="4px">Other Details</Text>
                <Text fontSize="13px"><strong>Status:</strong> {selectedQuotation.is_approved ? 'Approved' : 'Pending'}</Text>
                <Text fontSize="13px"><strong>Created By:</strong> {selectedQuotation.created_by_name || 'N/A'}</Text>
              </Box>
            </Grid>

            <Table className="quotation-table" variant="simple" size="sm" border="1px solid #000" mb="16px">
              <Thead bg="#f0f0f0" borderBottom="1px solid #000">
                <Tr>
                  <Th borderRight="1px solid #000" textAlign="center" color="#000" fontWeight="bold">Sl No</Th>
                  <Th borderRight="1px solid #000" color="#000" fontWeight="bold">Item Details</Th>
                  <Th borderRight="1px solid #000" textAlign="right" color="#000" fontWeight="bold">Qty</Th>
                  <Th borderRight="1px solid #000" textAlign="right" color="#000" fontWeight="bold">Rate</Th>
                  <Th textAlign="right" color="#000" fontWeight="bold">Amount</Th>
                </Tr>
              </Thead>
              <Tbody>
                {selectedQuotation.items && selectedQuotation.items.length > 0 ? (
                  selectedQuotation.items.map((item, index) => (
                    <Tr key={item.id || index} borderBottom="1px solid #ccc">
                      <Td borderRight="1px solid var(--hx-line)" textAlign="center" fontSize="13px">{index + 1}</Td>
                      <Td borderRight="1px solid var(--hx-line)" fontSize="13px">{item.service_name}</Td>
                      <Td borderRight="1px solid var(--hx-line)" textAlign="right" fontSize="13px">{item.quantity}</Td>
                      <Td borderRight="1px solid var(--hx-line)" textAlign="right" fontSize="13px">{formatCurrency(item.unit_price)}</Td>
                      <Td textAlign="right" fontSize="13px">{formatCurrency(item.total_price)}</Td>
                    </Tr>
                  ))
                ) : (
                  <Tr><Td colSpan={5} textAlign="center" fontSize="13px">No items found</Td></Tr>
                )}
              </Tbody>
            </Table>

            <Flex justify="space-between" align="stretch" mb="16px">
              <Box width="60%" p="12px" border="1px solid #000" mr="16px">
                <Text fontSize="13px" fontWeight="bold" mb="4px">Amount in Words:</Text>
                <Text fontSize="13px" fontStyle="italic">{numberToWords(selectedQuotation.final_amount || selectedQuotation.total_amount)}</Text>
                <Text fontSize="13px" mt="12px" color="var(--hx-ink-2)">This is a computer generated quotation and does not require physical signature.</Text>
              </Box>
              <VStack align="stretch" width="40%" spacing="0">
                <Flex justify="space-between" p="8px 12px" border="1px solid #000" borderBottom="none">
                  <Text fontSize="13px" fontWeight="medium">Subtotal:</Text>
                  <Text fontSize="13px" fontWeight="medium">₹{formatCurrency(selectedQuotation.total_amount)}</Text>
                </Flex>
                {selectedQuotation.final_amount && selectedQuotation.final_amount !== selectedQuotation.total_amount && (
                  <Flex justify="space-between" p="8px 12px" border="1px solid #000" borderBottom="none" bg="#f5f3ff">
                    <Text fontSize="13px" fontWeight="medium" color="var(--hx-accent-ink)">Discount:</Text>
                    <Text fontSize="13px" fontWeight="medium" color="var(--hx-accent-ink)">
                      -₹{(parseFloat(selectedQuotation.total_amount) - parseFloat(selectedQuotation.final_amount)).toFixed(2)}
                    </Text>
                  </Flex>
                )}
                <Flex justify="space-between" p="12px" border="1px solid #000" bg="#f0fdf4">
                  <Text fontSize="13px" fontWeight="bold">Grand Total:</Text>
                  <Text fontSize="13px" fontWeight="bold" color="#166534">
                    ₹{formatCurrency(selectedQuotation.final_amount || selectedQuotation.total_amount)}
                  </Text>
                </Flex>
              </VStack>
            </Flex>

            <Flex justify="space-between" align="flex-end" mt="32px">
              <Box fontSize="13px" color="var(--hx-ink-2)">
                <Text>This quotation is valid for 30 days from the date of issue.</Text>
              </Box>
              <VStack align="center">
                <Text fontSize="13px" fontWeight="medium">For {hospitalName}</Text>
                <Box h="40px" />
                <Text fontSize="13px" fontWeight="bold" borderTop="1px solid var(--hx-accent)" pt="4px" width="100%" textAlign="center">Authorized Signatory</Text>
              </VStack>
            </Flex>
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default QuotationsPage;