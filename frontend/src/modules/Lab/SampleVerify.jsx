import React, { useState, useEffect } from 'react';
import {
  Box, Container, Heading, Text, Table, Thead, Tbody, Tr, Th, Td,
  Button, HStack, VStack, Modal, ModalOverlay, ModalContent, ModalHeader,
  ModalFooter, ModalBody, ModalCloseButton, FormControl, FormLabel, Select,
  Textarea, useDisclosure, useToast, Spinner, SimpleGrid, Divider, Flex,
  IconButton, Tooltip, Image, Input, InputGroup, InputLeftElement, InputRightElement,
  Tabs, TabList, TabPanels, Tab, TabPanel, Grid, GridItem
} from '@chakra-ui/react';
import { 
  FiSearch, FiChevronLeft, FiChevronRight, FiX 
} from 'react-icons/fi';
import { 
  FaVial, FaCheck, FaTimes, FaEye, FaDownload, FaQrcode, FaHospital 
} from 'react-icons/fa';
import { Scan } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import QRCodeScanner from '../../components/QRCodeScanner';

const API_BASE_URL = import.meta.env.VITE_API_URL;

// Helper functions for flat badge colors
const getPriorityColors = (priority) => {
  switch (priority?.toLowerCase()) {
    case 'stat': return { bg: '#fef2f2', color: '#dc2626' };
    case 'urgent': return { bg: '#fff7ed', color: '#ea580c' };
    case 'routine': return { bg: '#e8f0fe', color: '#1a73e8' };
    default: return { bg: '#f5f7fa', color: '#5f6b7a' };
  }
};

const getStatusColors = (status) => {
  switch (status?.toLowerCase()) {
    case 'verified': return { bg: '#f0fdf4', color: '#0d9488' };
    case 'rejected': return { bg: '#fef2f2', color: '#dc2626' };
    case 'pending': return { bg: '#fffbeb', color: '#d97706' };
    default: return { bg: '#f5f7fa', color: '#5f6b7a' };
  }
};

const PendingSamples = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [pendingSamples, setPendingSamples] = useState([]);
  const [verifiedSamples, setVerifiedSamples] = useState([]);
  const [rejectedSamples, setRejectedSamples] = useState([]);
  const [filteredSamples, setFilteredSamples] = useState([]);
  const [selectedSample, setSelectedSample] = useState(null);
  const [verificationStatus, setVerificationStatus] = useState('Verified');
  const [rejectionReason, setRejectionReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchUmr, setSearchUmr] = useState('');
  const [searchVisitId, setSearchVisitId] = useState('');
  const [searchLabelId, setSearchLabelId] = useState('');
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterSampleType, setFilterSampleType] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [totalPages, setTotalPages] = useState(1);
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isDetailsOpen, onOpen: onDetailsOpen, onClose: onDetailsClose } = useDisclosure();
  const { isOpen: isQrScannerOpen, onOpen: onQrScannerOpen, onClose: onQrScannerClose } = useDisclosure();

  useEffect(() => {
    fetchSamples();
  }, [activeTab]);

  useEffect(() => {
    applyFilters();
  }, [activeTab, pendingSamples, verifiedSamples, rejectedSamples, globalSearch, searchUmr, searchVisitId, searchLabelId, filterPriority, filterSampleType]);

  // Handle QR scan success
  const handleQRScanSuccess = (scannedData) => {
    console.log('QR Code scanned:', scannedData);
    const searchValue = scannedData.trim();
    setGlobalSearch(searchValue);
    
    toast({
      title: 'QR Code Scanned',
      description: `Searching for: ${searchValue}`,
      status: 'success',
      duration: 3000,
      isClosable: true,
    });
  };

  const handleQRScanError = (error) => {
    console.error('QR Scan Error:', error);
    toast({
      title: 'Scan Error',
      description: 'Failed to scan QR code. Please try again.',
      status: 'error',
      duration: 3000,
      isClosable: true,
    });
  };

  const fetchSamples = async () => {
    try {
      setLoading(true);
      let endpoint = '';
      switch(activeTab) {
        case 0: endpoint = `/lab-test-sample-collections/pending?hospital_id=${hospitalId}`; break;
        case 1: endpoint = `/lab-test-sample-collections/verified?hospital_id=${hospitalId}`; break;
        case 2: endpoint = `/lab-test-sample-collections/rejected?hospital_id=${hospitalId}`; break;
        default: endpoint = `/lab-test-sample-collections/pending?hospital_id=${hospitalId}`;
      }

      const response = await axios.get(`${API_BASE_URL}${endpoint}`);
      const samples = response.data.data || response.data || [];
      
      switch(activeTab) {
        case 0: setPendingSamples(samples); break;
        case 1: setVerifiedSamples(samples); break;
        case 2: setRejectedSamples(samples); break;
      }
      
      setFilteredSamples(samples);
      setCurrentPage(1);
    } catch (error) {
      toast({ title: 'Error', description: `Failed to load ${getTabLabel(activeTab).toLowerCase()} samples`, status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  const getCurrentSamples = () => {
    switch(activeTab) {
      case 0: return pendingSamples;
      case 1: return verifiedSamples;
      case 2: return rejectedSamples;
      default: return pendingSamples;
    }
  };

  const applyFilters = () => {
    let samples = [...getCurrentSamples()];
    
    // Global search - search across multiple fields
    if (globalSearch) {
      const term = globalSearch.toLowerCase();
      samples = samples.filter(sample => 
        sample.patient_first_name?.toLowerCase().includes(term) || 
        sample.patient_last_name?.toLowerCase().includes(term) || 
        sample.test_name?.toLowerCase().includes(term) || 
        sample.collection_id?.toString().includes(term) || 
        sample.order_id?.toString().includes(term) ||
        sample.umr_no?.toLowerCase().includes(term) ||
        sample.visit_id?.toLowerCase().includes(term) ||
        sample.lable_id?.toLowerCase().includes(term) ||
        sample.patient_id?.toString().includes(term)
      );
    }
    
    // Additional filters
    if (searchUmr) samples = samples.filter(sample => sample.umr_no?.toLowerCase().includes(searchUmr.toLowerCase()));
    if (searchVisitId) samples = samples.filter(sample => sample.visit_id?.toLowerCase().includes(searchVisitId.toLowerCase()));
    if (searchLabelId) samples = samples.filter(sample => sample.lable_id?.toLowerCase().includes(searchLabelId.toLowerCase()));
    if (filterPriority !== 'all') samples = samples.filter(sample => sample.priority?.toLowerCase() === filterPriority.toLowerCase());
    if (filterSampleType !== 'all') samples = samples.filter(sample => sample.sample_type?.toLowerCase() === filterSampleType.toLowerCase());

    setFilteredSamples(samples);
    const newTotalPages = Math.max(1, Math.ceil(samples.length / itemsPerPage));
    setTotalPages(newTotalPages);
    if (currentPage > newTotalPages) setCurrentPage(1);
  };

  const clearAllFilters = () => {
    setGlobalSearch('');
    setSearchUmr('');
    setSearchVisitId('');
    setSearchLabelId('');
    setFilterPriority('all');
    setFilterSampleType('all');
  };

  const getCurrentPageItems = () => {
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    return filteredSamples.slice(indexOfFirstItem, indexOfLastItem);
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTabChange = (index) => {
    setActiveTab(index);
    setCurrentPage(1);
    clearAllFilters();
  };

  const handleVerifySample = (sample) => { setSelectedSample(sample); setVerificationStatus('Verified'); setRejectionReason(''); onOpen(); };
  const handleRejectSample = (sample) => { setSelectedSample(sample); setVerificationStatus('Rejected'); setRejectionReason(''); onOpen(); };
  const handleViewDetails = (sample) => { setSelectedSample(sample); onDetailsOpen(); };

  const handleSubmitVerification = async () => {
    if (!selectedSample) return;
    if (verificationStatus === 'Rejected' && !rejectionReason.trim()) {
      toast({ title: 'Validation Error', description: 'Rejection reason is required', status: 'warning', duration: 3000, isClosable: true });
      return;
    }
    try {
      setSubmitting(true);
      const requestData = { status: verificationStatus, verified_by: 1, ...(verificationStatus === 'Rejected' && { rejection_reason: rejectionReason }) };
      await axios.patch(`${API_BASE_URL}/lab-test-sample-collections/${selectedSample.collection_id}/verify`, requestData);
      toast({ title: 'Success', description: `Sample ${verificationStatus.toLowerCase()} successfully`, status: 'success', duration: 3000, isClosable: true });
      fetchSamples();
      onClose();
    } catch (error) {
      toast({ title: 'Error', description: `Failed to ${verificationStatus.toLowerCase()} sample`, status: 'error', duration: 3000, isClosable: true });
    } finally {
      setSubmitting(false);
    }
  };

  const downloadQRCode = (qrCodeUrl) => {
    if (!qrCodeUrl) return;
    const link = document.createElement('a');
    link.href = qrCodeUrl;
    link.download = `sample-qr-${selectedSample?.collection_id || 'code'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const getUniqueSampleTypes = () => {
    const samples = getCurrentSamples();
    const types = samples.map(sample => sample.sample_type).filter(type => type).filter((value, index, self) => self.indexOf(value) === index);
    return types;
  };

  const getTabLabel = (tabIndex) => {
    switch(tabIndex) { case 0: return 'Pending'; case 1: return 'Verified'; case 2: return 'Rejected'; default: return 'Pending'; }
  };

  const getStats = () => {
    return { pending: pendingSamples.length, verified: verifiedSamples.length, rejected: rejectedSamples.length, total: pendingSamples.length + verifiedSamples.length + rejectedSamples.length };
  };

  const stats = getStats();

  const renderPaginationButtons = () => {
    const buttons = [];
    buttons.push(
      <Button key={1} size="sm" h="30px" minW="30px" px="10px" variant={currentPage === 1 ? "solid" : "outline"} bg={currentPage === 1 ? "#1a73e8" : "white"} color={currentPage === 1 ? "white" : "#5f6b7a"} borderColor={currentPage === 1 ? "#1a73e8" : "#e8ecf1"} borderRadius="6px" fontSize="11px" fontWeight="500" _hover={currentPage === 1 ? { bg: "#1557b0" } : { bg: "#f8f9fb" }} onClick={() => handlePageChange(1)}>1</Button>
    );

    let startPage = Math.max(2, currentPage - 1);
    let endPage = Math.min(totalPages - 1, currentPage + 1);

    if (currentPage <= 3) endPage = Math.min(4, totalPages - 1);
    if (currentPage >= totalPages - 2) startPage = Math.max(totalPages - 3, 2);

    if (startPage > 2) buttons.push(<Text key="ellipsis1" color="#7f8c9b" px="4px" fontSize="12px">...</Text>);

    for (let i = startPage; i <= endPage; i++) {
      if (i > 1 && i < totalPages) {
        buttons.push(
          <Button key={i} size="sm" h="30px" minW="30px" px="10px" variant={currentPage === i ? "solid" : "outline"} bg={currentPage === i ? "#1a73e8" : "white"} color={currentPage === i ? "white" : "#5f6b7a"} borderColor={currentPage === i ? "#1a73e8" : "#e8ecf1"} borderRadius="6px" fontSize="11px" fontWeight="500" _hover={currentPage === i ? { bg: "#1557b0" } : { bg: "#f8f9fb" }} onClick={() => handlePageChange(i)}>{i}</Button>
        );
      }
    }

    if (endPage < totalPages - 1) buttons.push(<Text key="ellipsis2" color="#7f8c9b" px="4px" fontSize="12px">...</Text>);

    if (totalPages > 1) {
      buttons.push(
        <Button key={totalPages} size="sm" h="30px" minW="30px" px="10px" variant={currentPage === totalPages ? "solid" : "outline"} bg={currentPage === totalPages ? "#1a73e8" : "white"} color={currentPage === totalPages ? "white" : "#5f6b7a"} borderColor={currentPage === totalPages ? "#1a73e8" : "#e8ecf1"} borderRadius="6px" fontSize="11px" fontWeight="500" _hover={currentPage === totalPages ? { bg: "#1557b0" } : { bg: "#f8f9fb" }} onClick={() => handlePageChange(totalPages)}>{totalPages}</Button>
      );
    }
    return buttons;
  };

  if (loading && activeTab === 0 && pendingSamples.length === 0) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F8FAFC">
        <VStack spacing={4}>
          <Spinner size="xl" color="#1a73e8" thickness="4px" />
          <Text color="#7f8c9b" fontSize="12px">Loading samples...</Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box bg="#F8FAFC" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        {/* QR Scanner Component */}
        <QRCodeScanner
          isOpen={isQrScannerOpen}
          onClose={onQrScannerClose}
          onScanSuccess={handleQRScanSuccess}
          onScanError={handleQRScanError}
        />

        <VStack spacing="16px" align="stretch">
          {/* Header */}
          <Flex justify="space-between" align="center" mb="4px" pb="16px" borderBottom="1px solid #e8ecf1">
            <Box>
              <Flex align="center" gap="10px" mb="4px">
                <Box bg="#e8f0fe" p="8px" borderRadius="6px"><FaVial size={16} color="#1a73e8" /></Box>
                <Heading fontSize="18px" fontWeight="600" color="#2c3e50">Sample Verification</Heading>
              </Flex>
              <Text fontSize="12px" color="#7f8c9b">Manage and review laboratory sample collections</Text>
            </Box>
          </Flex>

          {/* Stats Cards */}
          <SimpleGrid columns={{ base: 1, md: 4 }} spacing="12px" mb="16px">
            <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #1a73e8" borderRadius="8px" p="14px">
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Total Samples</Text>
              <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{stats.total}</Text>
              <Text fontSize="11px" color="#b0b8c4" mt="2px">All statuses</Text>
            </Box>
            <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #d97706" borderRadius="8px" p="14px">
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Pending</Text>
              <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{stats.pending}</Text>
              <Text fontSize="11px" color="#b0b8c4" mt="2px">Awaiting verification</Text>
            </Box>
            <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #0d9488" borderRadius="8px" p="14px">
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Verified</Text>
              <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{stats.verified}</Text>
              <Text fontSize="11px" color="#b0b8c4" mt="2px">Approved samples</Text>
            </Box>
            <Box bg="white" border="1px solid #e8ecf1" borderTop="3px solid #dc2626" borderRadius="8px" p="14px">
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Rejected</Text>
              <Text fontSize="18px" fontWeight="700" color="#2c3e50" mt="4px">{stats.rejected}</Text>
              <Text fontSize="11px" color="#b0b8c4" mt="2px">Declined samples</Text>
            </Box>
          </SimpleGrid>

          {/* Main Content with Tabs */}
          <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
            <Tabs variant="unstyled" index={activeTab} onChange={handleTabChange}>
              <TabList borderBottom="1px solid #e8ecf1" px="8px">
                <Tab _selected={{ color: "#1a73e8", borderBottom: "2px solid #1a73e8" }} color="#7f8c9b" fontWeight="500" fontSize="12.5px" py="12px" px="12px" borderBottom="2px solid transparent" mb="-1px">
                  <HStack spacing="6px"><Text>Pending</Text>{stats.pending > 0 && <Flex bg="#fffbeb" borderRadius="4px" px="4px" py="1px"><Text fontSize="10px" fontWeight="600" color="#d97706">{stats.pending}</Text></Flex>}</HStack>
                </Tab>
                <Tab _selected={{ color: "#1a73e8", borderBottom: "2px solid #1a73e8" }} color="#7f8c9b" fontWeight="500" fontSize="12.5px" py="12px" px="12px" borderBottom="2px solid transparent" mb="-1px">
                  <HStack spacing="6px"><Text>Verified</Text>{stats.verified > 0 && <Flex bg="#f0fdf4" borderRadius="4px" px="4px" py="1px"><Text fontSize="10px" fontWeight="600" color="#0d9488">{stats.verified}</Text></Flex>}</HStack>
                </Tab>
                <Tab _selected={{ color: "#1a73e8", borderBottom: "2px solid #1a73e8" }} color="#7f8c9b" fontWeight="500" fontSize="12.5px" py="12px" px="12px" borderBottom="2px solid transparent" mb="-1px">
                  <HStack spacing="6px"><Text>Rejected</Text>{stats.rejected > 0 && <Flex bg="#fef2f2" borderRadius="4px" px="4px" py="1px"><Text fontSize="10px" fontWeight="600" color="#dc2626">{stats.rejected}</Text></Flex>}</HStack>
                </Tab>
              </TabList>

              <TabPanels>
                {[0, 1, 2].map((tabIndex) => {
                  const currentItems = getCurrentPageItems();
                  const totalItems = filteredSamples.length;
                  const startItem = ((currentPage - 1) * itemsPerPage) + 1;
                  const endItem = Math.min(currentPage * itemsPerPage, totalItems);
                  
                  return (
                    <TabPanel key={tabIndex} p="16px">
                      <VStack spacing="12px" align="stretch">
                        {/* Single Global Search Bar with QR Scanner */}
                        <Flex mb="8px" gap="12px" align="center" bg="#fafbfc" border="1px solid #e8ecf1" borderRadius="8px" px="14px" py="8px">
                          <FiSearch size={12} color="#b0b8c4" />
                          <Input
                            placeholder="Search by UMR, Patient, Test, ID, Visit, Label..."
                            value={globalSearch}
                            onChange={(e) => setGlobalSearch(e.target.value)}
                            variant="unstyled"
                            fontSize="12.5px"
                            color="#2c3e50"
                            _placeholder={{ color: "#b0b8c4" }}
                            flex="1"
                          />
                          <HStack spacing="8px">
                            {globalSearch && (
                              <Flex 
                                bg="#e8ecf1" 
                                borderRadius="4px" 
                                px="8px" 
                                py="4px" 
                                cursor="pointer" 
                                onClick={() => setGlobalSearch('')}
                                _hover={{ bg: "#d0d5dd" }}
                              >
                                <Text fontSize="10px" color="#5f6b7a" fontWeight="500">Clear</Text>
                              </Flex>
                            )}
                            <Tooltip label="Scan QR Code" placement="top">
                              <IconButton
                                icon={<Scan size={16} />}
                                size="sm"
                                variant="ghost"
                                color="#1a73e8"
                                _hover={{ bg: "#e8f0fe" }}
                                onClick={onQrScannerOpen}
                                aria-label="Scan QR Code"
                              />
                            </Tooltip>
                          </HStack>
                        </Flex>

                        {/* Additional Filters */}
                        <Grid templateColumns={{ base: "1fr", md: "repeat(4, 1fr)" }} gap="8px">
                          <InputGroup size="sm">
                            <InputLeftElement pointerEvents="none"><FaQrcode size={10} color="#b0b8c4" /></InputLeftElement>
                            <Input placeholder="UMR No..." value={searchUmr} onChange={(e) => setSearchUmr(e.target.value)} bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _placeholder={{ color: "#b0b8c4" }} _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                          </InputGroup>
                          <InputGroup size="sm">
                            <InputLeftElement pointerEvents="none"><FaHospital size={10} color="#b0b8c4" /></InputLeftElement>
                            <Input placeholder="Visit ID..." value={searchVisitId} onChange={(e) => setSearchVisitId(e.target.value)} bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _placeholder={{ color: "#b0b8c4" }} _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                          </InputGroup>
                          <InputGroup size="sm">
                            <InputLeftElement pointerEvents="none"><FaQrcode size={10} color="#b0b8c4" /></InputLeftElement>
                            <Input placeholder="Label ID..." value={searchLabelId} onChange={(e) => setSearchLabelId(e.target.value)} bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _placeholder={{ color: "#b0b8c4" }} _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                          </InputGroup>
                          <Select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}>
                            <option value="all">All Priorities</option><option value="stat">STAT</option><option value="urgent">Urgent</option><option value="routine">Routine</option>
                          </Select>
                        </Grid>

                        <Flex gap="6px" flexWrap="wrap" align="center">
                          {getUniqueSampleTypes().map((type, index) => (
                            <Button key={index} size="sm" h="26px" px="10px" variant={filterSampleType === type ? "solid" : "outline"} bg={filterSampleType === type ? "#7c3aed" : "white"} color={filterSampleType === type ? "white" : "#5f6b7a"} borderColor={filterSampleType === type ? "#7c3aed" : "#e8ecf1"} borderRadius="4px" fontSize="11px" _hover={filterSampleType === type ? { bg: "#6d28d9" } : { bg: "#f8f9fb" }} onClick={() => setFilterSampleType(type)}>{type}</Button>
                          ))}
                          {getUniqueSampleTypes().length > 0 && (
                            <Button size="sm" h="26px" px="10px" variant="ghost" color="#7f8c9b" borderRadius="4px" fontSize="11px" _hover={{ bg: "#f5f7fa" }} onClick={() => setFilterSampleType('all')}>All Types</Button>
                          )}
                          <Button size="sm" h="26px" px="10px" variant="ghost" color="#7f8c9b" borderRadius="4px" fontSize="11px" _hover={{ bg: "#f5f7fa" }} onClick={clearAllFilters}>Clear All</Button>
                        </Flex>

                        <Flex justify="space-between" align="center">
                          <Text fontSize="11px" color="#7f8c9b">Showing {startItem} to {endItem} of {totalItems} {getTabLabel(tabIndex).toLowerCase()} samples</Text>
                          <Text fontSize="11px" color="#7f8c9b">Page {currentPage} of {totalPages}</Text>
                        </Flex>

                        {/* Table */}
                        <Box overflowX="auto" minH="300px" border="1px solid #e8ecf1" borderRadius="6px">
                          <Table variant="simple" size="sm">
                            <Thead bg="#fafbfc">
                              <Tr>
                                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Collection ID</Th>
                                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Patient</Th>
                                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">UMR</Th>
                                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Visit ID</Th>
                                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Test</Th>
                                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Label ID</Th>
                                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Priority</Th>
                                {tabIndex !== 0 && <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Status</Th>}
                                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Actions</Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {loading ? (
                                <Tr><Td colSpan={10} textAlign="center" py="40px"><VStack spacing="8px"><Spinner size="sm" color="#1a73e8" /><Text fontSize="12px" color="#7f8c9b">Loading {getTabLabel(tabIndex).toLowerCase()} samples...</Text></VStack></Td></Tr>
                              ) : currentItems.length === 0 ? (
                                <Tr><Td colSpan={10} textAlign="center" py="40px"><VStack spacing="8px"><FaVial size={24} color="#b0b8c4" /><Text fontSize="12px" color="#7f8c9b" fontWeight="500">No {getTabLabel(tabIndex).toLowerCase()} samples found</Text></VStack></Td></Tr>
                              ) : (
                                currentItems.map((sample) => {
                                  const pColors = getPriorityColors(sample.priority);
                                  const sColors = getStatusColors(sample.status);
                                  return (
                                    <Tr key={sample.collection_id} _hover={{ bg: "#f8f9fb" }} borderBottom="1px solid #f0f2f5">
                                      <Td fontSize="12px" fontWeight="600" color="#2c3e50">#{sample.collection_id}</Td>
                                      <Td>
                                        <Text fontSize="12px" color="#2c3e50">{sample.patient_first_name} {sample.patient_last_name}</Text>
                                        <Text fontSize="11px" color="#b0b8c4">ID: {sample.patient_id}</Text>
                                      </Td>
                                      <Td fontSize="12px" color="#5f6b7a">{sample.umr_no || '—'}</Td>
                                      <Td fontSize="12px" color="#5f6b7a">{sample.visit_id || '—'}</Td>
                                      <Td>
                                        <Text fontSize="12px" color="#2c3e50">{sample.test_name}</Text>
                                        <Text fontSize="11px" color="#b0b8c4">Order: #{sample.order_id}</Text>
                                      </Td>
                                      <Td fontSize="12px" color="#5f6b7a">{sample.lable_id || '—'}</Td>
                                      <Td>
                                        <Flex bg={pColors.bg} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                                          <Text fontSize="11px" fontWeight="500" color={pColors.color}>{sample.priority || 'Routine'}</Text>
                                        </Flex>
                                      </Td>
                                      {tabIndex !== 0 && (
                                        <Td>
                                          <Flex bg={sColors.bg} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                                            <Text fontSize="11px" fontWeight="500" color={sColors.color}>{sample.status}</Text>
                                          </Flex>
                                        </Td>
                                      )}
                                      <Td>
                                        <HStack spacing="2px" justify="flex-end">
                                          <Tooltip label="View Details" placement="top">
                                            <IconButton icon={<FaEye size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#7f8c9b" borderRadius="6px" _hover={{ bg: "#e8f0fe", color: "#1a73e8" }} onClick={() => handleViewDetails(sample)} aria-label="View" />
                                          </Tooltip>
                                          {tabIndex === 0 && (
                                            <>
                                              <Tooltip label="Verify Sample" placement="top">
                                                <IconButton icon={<FaCheck size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#7f8c9b" borderRadius="6px" _hover={{ bg: "#f0fdf4", color: "#0d9488" }} onClick={() => handleVerifySample(sample)} aria-label="Verify" />
                                              </Tooltip>
                                              <Tooltip label="Reject Sample" placement="top">
                                                <IconButton icon={<FaTimes size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#7f8c9b" borderRadius="6px" _hover={{ bg: "#fef2f2", color: "#dc2626" }} onClick={() => handleRejectSample(sample)} aria-label="Reject" />
                                              </Tooltip>
                                            </>
                                          )}
                                        </HStack>
                                      </Td>
                                    </Tr>
                                  );
                                })
                              )}
                            </Tbody>
                          </Table>
                        </Box>

                        {filteredSamples.length > itemsPerPage && (
                          <Flex justify="center" align="center" pt="8px">
                            <HStack spacing="4px">
                              <Button size="sm" h="30px" px="10px" variant="outline" borderColor="#e8ecf1" color="#5f6b7a" borderRadius="6px" fontSize="11px" _hover={{ bg: "#f8f9fb" }} isDisabled={currentPage === 1} onClick={() => handlePageChange(currentPage - 1)}>Prev</Button>
                              {renderPaginationButtons()}
                              <Button size="sm" h="30px" px="10px" variant="outline" borderColor="#e8ecf1" color="#5f6b7a" borderRadius="6px" fontSize="11px" _hover={{ bg: "#f8f9fb" }} isDisabled={currentPage === totalPages} onClick={() => handlePageChange(currentPage + 1)}>Next</Button>
                            </HStack>
                          </Flex>
                        )}
                      </VStack>
                    </TabPanel>
                  );
                })}
              </TabPanels>
            </Tabs>
          </Box>
        </VStack>
      </Container>

      {/* Verification/Rejection Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="16px" px="20px">
            <Text fontSize="14px" fontWeight="600" color="#2c3e50">{verificationStatus === 'Verified' ? 'Verify Sample' : 'Reject Sample'}</Text>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody p="24px" bg="#F8FAFC">
            {selectedSample && (
              <VStack spacing="20px" align="stretch">
                <Box bg="white" p="16px" borderRadius="6px" border="1px solid #e8ecf1">
                  <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="12px">Sample Details</Text>
                  <SimpleGrid columns={2} spacing="12px">
                    <Box><Text fontSize="10px" color="#b0b8c4">Collection ID</Text><Text fontSize="12px" fontWeight="600" color="#2c3e50">#{selectedSample.collection_id}</Text></Box>
                    <Box><Text fontSize="10px" color="#b0b8c4">Patient</Text><Text fontSize="12px" fontWeight="500" color="#2c3e50">{selectedSample.patient_first_name} {selectedSample.patient_last_name}</Text></Box>
                    <Box><Text fontSize="10px" color="#b0b8c4">UMR No</Text><Text fontSize="12px" fontWeight="500" color="#2c3e50">{selectedSample.umr_no || 'N/A'}</Text></Box>
                    <Box><Text fontSize="10px" color="#b0b8c4">Visit ID</Text><Text fontSize="12px" fontWeight="500" color="#2c3e50">{selectedSample.visit_id || 'N/A'}</Text></Box>
                    <Box><Text fontSize="10px" color="#b0b8c4">Label ID</Text><Text fontSize="12px" fontWeight="500" color="#2c3e50">{selectedSample.lable_id || 'N/A'}</Text></Box>
                    <Box><Text fontSize="10px" color="#b0b8c4">Test</Text><Text fontSize="12px" fontWeight="500" color="#2c3e50">{selectedSample.test_name}</Text></Box>
                  </SimpleGrid>
                </Box>

                <FormControl>
                  <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Action</FormLabel>
                  <Select value={verificationStatus} onChange={(e) => setVerificationStatus(e.target.value)} size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}>
                    <option value="Verified">Verify Sample</option>
                    <option value="Rejected">Reject Sample</option>
                  </Select>
                </FormControl>

                {verificationStatus === 'Rejected' && (
                  <FormControl isRequired>
                    <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Reason for Rejection</FormLabel>
                    <Textarea placeholder="Please specify the reason for rejection..." value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} rows={3} bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#dc2626", boxShadow: "0 0 0 1px #dc2626" }} />
                  </FormControl>
                )}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter bg="white" borderTop="1px solid #e8ecf1">
            <Button variant="ghost" mr="8px" onClick={onClose} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>Cancel</Button>
            <Button bg={verificationStatus === 'Verified' ? "#0d9488" : "#dc2626"} color="white" onClick={handleSubmitVerification} isLoading={submitting} isDisabled={verificationStatus === 'Rejected' && !rejectionReason.trim()} size="sm" h="32px" px="16px" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={verificationStatus === 'Verified' ? { bg: "#0f766e" } : { bg: "#b91c1c" }}>
              {verificationStatus === 'Verified' ? 'Verify Sample' : 'Reject Sample'}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Sample Details Modal */}
      <Modal isOpen={isDetailsOpen} onClose={onDetailsClose} size="4xl">
        <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="16px" px="20px">
            <Text fontSize="14px" fontWeight="600" color="#2c3e50">Sample Collection Details</Text>
            <Text fontSize="12px" color="#7f8c9b" mt="2px">Collection ID: #{selectedSample?.collection_id}</Text>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody p="24px" bg="#F8FAFC" maxH="70vh" overflowY="auto">
            {selectedSample && (
              <VStack spacing="16px" align="stretch">
                <SimpleGrid columns={{ base: 2, md: 4 }} spacing="12px">
                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="12px">
                    <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="4px">Patient</Text>
                    <Text fontSize="12px" fontWeight="600" color="#2c3e50">{selectedSample.patient_first_name} {selectedSample.patient_last_name}</Text>
                  </Box>
                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="12px">
                    <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="4px">UMR No</Text>
                    <Text fontSize="12px" fontWeight="600" color="#2c3e50">{selectedSample.umr_no || 'N/A'}</Text>
                  </Box>
                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="12px">
                    <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="4px">Visit ID</Text>
                    <Text fontSize="12px" fontWeight="600" color="#2c3e50">{selectedSample.visit_id || 'N/A'}</Text>
                  </Box>
                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="12px">
                    <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="4px">Priority</Text>
                    <Flex bg={getPriorityColors(selectedSample.priority).bg} borderRadius="4px" px="6px" py="2px" display="inline-flex"><Text fontSize="11px" fontWeight="500" color={getPriorityColors(selectedSample.priority).color}>{selectedSample.priority}</Text></Flex>
                  </Box>
                </SimpleGrid>

                <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="16px">
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing="16px">
                    <Box>
                      <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="8px">Sample Information</Text>
                      <VStack align="stretch" spacing="6px" fontSize="12px">
                        <Flex justify="space-between"><Text color="#7f8c9b">Collection ID:</Text><Text fontWeight="500" color="#2c3e50">#{selectedSample.collection_id}</Text></Flex>
                        <Flex justify="space-between"><Text color="#7f8c9b">Label ID:</Text><Text fontWeight="500" color="#2c3e50">{selectedSample.lable_id || 'N/A'}</Text></Flex>
                        <Flex justify="space-between"><Text color="#7f8c9b">Sample Type:</Text><Text fontWeight="500" color="#2c3e50">{selectedSample.sample_type || 'N/A'}</Text></Flex>
                        <Flex justify="space-between"><Text color="#7f8c9b">Container:</Text><Text fontWeight="500" color="#2c3e50">{selectedSample.container_type || 'N/A'}</Text></Flex>
                      </VStack>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="8px">Test Information</Text>
                      <VStack align="stretch" spacing="6px" fontSize="12px">
                        <Flex justify="space-between"><Text color="#7f8c9b">Order ID:</Text><Text fontWeight="500" color="#2c3e50">#{selectedSample.order_id}</Text></Flex>
                        <Flex justify="space-between"><Text color="#7f8c9b">Test Name:</Text><Text fontWeight="500" color="#2c3e50">{selectedSample.test_name}</Text></Flex>
                        <Flex justify="space-between"><Text color="#7f8c9b">Order Status:</Text><Flex bg="#e8f0fe" borderRadius="4px" px="6px" py="1px"><Text fontSize="11px" fontWeight="500" color="#1a73e8">{selectedSample.order_status}</Text></Flex></Flex>
                        <Flex justify="space-between"><Text color="#7f8c9b">Casesheet ID:</Text><Text fontWeight="500" color="#2c3e50">#{selectedSample.casesheet_id || 'N/A'}</Text></Flex>
                      </VStack>
                    </Box>
                  </SimpleGrid>
                </Box>

                {selectedSample.status === 'Rejected' && selectedSample.rejection_reason && (
                  <Box bg="white" border="1px solid #fed7d7" borderRadius="6px" p="16px">
                    <Text fontSize="10px" color="#dc2626" textTransform="uppercase" fontWeight="600" mb="8px">Rejection Details</Text>
                    <Box bg="#fef2f2" p="12px" borderRadius="4px">
                      <Text fontSize="12px" color="#2c3e50">{selectedSample.rejection_reason}</Text>
                    </Box>
                  </Box>
                )}

                {selectedSample.test_parameters && selectedSample.test_parameters.length > 0 && (
                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" overflow="hidden">
                    <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #e8ecf1"><Text fontSize="11px" fontWeight="600" color="#5f6b7a" textTransform="uppercase">Test Parameters</Text></Flex>
                    <Box overflowX="auto">
                      <Table variant="simple" size="sm">
                        <Thead bg="#fafbfc">
                          <Tr>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Parameter</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Unit</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Min Range</Th>
                            <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Max Range</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {selectedSample.test_parameters.map((param, index) => (
                            <Tr key={index} _hover={{ bg: "#f8f9fb" }} borderBottom="1px solid #f0f2f5">
                              <Td fontSize="12px" color="#2c3e50" fontWeight="500">{param.name}</Td>
                              <Td fontSize="12px" color="#5f6b7a">{param.unit || '—'}</Td>
                              <Td fontSize="12px" color="#5f6b7a">{param.min_range || '—'}</Td>
                              <Td fontSize="12px" color="#5f6b7a">{param.max_range || '—'}</Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    </Box>
                  </Box>
                )}

                {selectedSample.qr_code_url && (
                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="16px">
                    <Flex justify="space-between" align="center" mb="12px">
                      <Text fontSize="11px" fontWeight="600" color="#5f6b7a" textTransform="uppercase">QR Code</Text>
                      <Button leftIcon={<FaDownload size={10} />} variant="outline" borderColor="#1a73e8" color="#1a73e8" size="sm" h="28px" px="12px" borderRadius="6px" fontSize="11px" _hover={{ bg: "#eff6ff" }} onClick={() => downloadQRCode(selectedSample.qr_code_url)}>Download</Button>
                    </Flex>
                    <Flex justify="center">
                      <Box p="8px" border="1px solid #e8ecf1" borderRadius="6px" bg="white">
                        <Image src={selectedSample.qr_code_url} alt="QR Code" w="160px" h="160px" objectFit="contain" />
                      </Box>
                    </Flex>
                  </Box>
                )}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter bg="white" borderTop="1px solid #e8ecf1">
            <HStack spacing="8px">
              {selectedSample?.status === 'Pending' && (
                <>
                  <Button leftIcon={<FaCheck size={12} />} bg="#0d9488" color="white" _hover={{ bg: "#0f766e" }} onClick={() => { onDetailsClose(); handleVerifySample(selectedSample); }} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500">Verify Sample</Button>
                  <Button leftIcon={<FaTimes size={12} />} variant="outline" borderColor="#dc2626" color="#dc2626" _hover={{ bg: "#fef2f2" }} onClick={() => { onDetailsClose(); handleRejectSample(selectedSample); }} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500">Reject Sample</Button>
                </>
              )}
              <Button variant="ghost" onClick={onDetailsClose} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>Close</Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default PendingSamples;