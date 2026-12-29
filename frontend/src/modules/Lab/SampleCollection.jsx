import PatientRecord from "../../components/PatientRecord";
import { Link } from 'react-router-dom';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Heading, Text, Table, Thead, Tbody, Tr, Th, Td, Button, Flex,
  SimpleGrid, useToast, Container, Tooltip, HStack, IconButton, Spinner,
  Tabs, TabList, TabPanels, Tab, TabPanel, Input, InputGroup, InputLeftElement,
  Select, Stack, InputRightElement, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalBody, ModalCloseButton, useDisclosure, Image, Center, VStack,
  Badge, Tag, TagLabel, TagLeftIcon
} from '@chakra-ui/react';
import { 
  SearchIcon, AddIcon, CloseIcon, TimeIcon, ViewIcon,
  ChevronLeftIcon, ChevronRightIcon, InfoIcon, CopyIcon
} from '@chakra-ui/icons';
import { FaFilter, FaQrcode, FaHospital, FaFlask, FaVial, FaHashtag } from 'react-icons/fa';
import { Scan } from 'lucide-react';
import axios from 'axios';
import { format } from 'date-fns';
import { useAuth } from '../../context/AuthContext';
import QRCodeScanner from '../../components/QRCodeScanner';

const API_BASE_URL = import.meta.env.VITE_API_URL;
const ITEMS_PER_PAGE = 5;

// Helper functions for flat badge colors
const getPriorityColors = (priority) => {
  switch (priority?.toLowerCase()) {
    case 'stat': return { bg: '#fef2f2', color: '#B91C1C' };
    case 'urgent': return { bg: '#fff7ed', color: '#C2410C' };
    case 'routine': return { bg: '#F0EEFE', color: '#111111' };
    default: return { bg: '#f5f7fa', color: '#5f6b7a' };
  }
};

const getStatusColors = (status) => {
  switch (status?.toLowerCase()) {
    case 'collected':
    case 'sample collected':
      return { bg: '#f0fdf4', color: '#166534' };
    case 'pending':
      return { bg: '#fffbeb', color: '#92400E' };
    case 'rejected':
      return { bg: '#fef2f2', color: '#B91C1C' };
    case 'in_progress':
      return { bg: '#F0EEFE', color: '#111111' };
    default: return { bg: '#f5f7fa', color: '#5f6b7a' };
  }
};

const getLabQueueStatusColors = (status) => {
  switch (status?.toLowerCase()) {
    case 'created':
      return { bg: '#F0EEFE', color: '#2563eb' };
    case 'completed':
      return { bg: '#f0fdf4', color: '#16a34a' };
    case 'cancelled':
      return { bg: '#fef2f2', color: '#B91C1C' };
    default: return { bg: '#f5f7fa', color: '#5f6b7a' };
  }
};

// Custom Pagination Component (Styled)
const CustomPagination = ({ currentPage, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;
  
  const pages = [];
  const maxVisible = 3;
  
  if (totalPages <= maxVisible) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    if (currentPage <= 2) {
      pages.push(1, 2, 3);
      if (totalPages > 3) pages.push('...', totalPages);
    } else if (currentPage >= totalPages - 1) {
      pages.push(1, '...');
      pages.push(totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages);
    }
  }
  
  return (
    <HStack spacing="4px">
      <Button
        size="sm" h="30px" px="10px"
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        isDisabled={currentPage === 1}
        leftIcon={<ChevronLeftIcon size={12} />}
        variant="outline" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" borderRadius="6px" fontSize="13px"
        _hover={{ bg: "#F1F1F1" }} _disabled={{ opacity: 0.5 }}
      >
        Prev
      </Button>
      
      {pages.map((page, index) => {
        if (page === '...') return <Text key={`ellipsis-${index}`} px="4px" color="var(--hx-muted)" fontSize="13px">...</Text>;
        
        return (
          <Button
            key={page} size="sm" h="30px" minW="30px" px="10px"
            onClick={() => onPageChange(page)}
            variant={currentPage === page ? "solid" : "outline"}
            bg={currentPage === page ? "#111111" : "white"}
            color={currentPage === page ? "white" : "#5f6b7a"}
            borderColor={currentPage === page ? "#111111" : "#EFEFEF"}
            borderRadius="6px" fontSize="13px" fontWeight="500"
            _hover={currentPage === page ? { bg: "#262629" } : { bg: "#F1F1F1" }}
          >
            {page}
          </Button>
        );
      })}
      
      <Button
        size="sm" h="30px" px="10px"
        onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        isDisabled={currentPage === totalPages}
        rightIcon={<ChevronRightIcon size={12} />}
        variant="outline" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" borderRadius="6px" fontSize="13px"
        _hover={{ bg: "#F1F1F1" }} _disabled={{ opacity: 0.5 }}
      >
        Next
      </Button>
    </HStack>
  );
};

const SampleCollectionPage = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  
  const [newCollectionData, setNewCollectionData] = useState({
    investigations: [], masterTests: [], filteredInvestigations: [],
    loading: true, searchTerm: '', searchUmr: '', searchVisitId: '',
    statusFilter: 'all', priorityFilter: 'all', testNameFilter: '', currentPage: 1,
    unpaid: [],
    sortBy: 'sequence',
    sortOrder: 'asc'
  });

  const [collectedSamplesData, setCollectedSamplesData] = useState({
    collections: [], filteredCollections: [], loading: false,
    searchTerm: '', searchUmr: '', searchVisitId: '', statusFilter: 'all',
    priorityFilter: 'all', sampleTypeFilter: 'all', currentPage: 1,
  });

  const [activeTab, setActiveTab] = useState(0);
  const [selectedQRCode, setSelectedQRCode] = useState(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const { isOpen: isQROpen, onOpen: onQROpen, onClose: onQRClose } = useDisclosure();
  const { isOpen: isQrScannerOpen, onOpen: onQrScannerOpen, onClose: onQrScannerClose } = useDisclosure();

  useEffect(() => {
    if (activeTab === 0) fetchInvestigations();
    else fetchSampleCollections();
  }, [activeTab]);

  // Apply global search to both tabs
  useEffect(() => {
    if (activeTab === 0) {
      updateNewCollectionData({ searchTerm: globalSearch });
    } else {
      updateCollectedSamplesData({ searchTerm: globalSearch });
    }
  }, [globalSearch, activeTab]);

  useEffect(() => { applyFiltersToInvestigations(); }, [
    newCollectionData.investigations, newCollectionData.searchTerm, newCollectionData.searchUmr,
    newCollectionData.searchVisitId, newCollectionData.statusFilter, newCollectionData.priorityFilter, 
    newCollectionData.testNameFilter, newCollectionData.sortBy, newCollectionData.sortOrder,
  ]);

  useEffect(() => { applyFiltersToCollections(); }, [
    collectedSamplesData.collections, collectedSamplesData.searchTerm, collectedSamplesData.searchUmr,
    collectedSamplesData.searchVisitId, collectedSamplesData.statusFilter, collectedSamplesData.priorityFilter, 
    collectedSamplesData.sampleTypeFilter,
  ]);

  const updateNewCollectionData = (updates) => setNewCollectionData(prev => ({ ...prev, ...updates }));
  const updateCollectedSamplesData = (updates) => setCollectedSamplesData(prev => ({ ...prev, ...updates }));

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

  const fetchInvestigations = async () => {
    try {
      updateNewCollectionData({ loading: true });
      const [investigationsResponse, masterTestsResponse] = await Promise.all([
        axios.get(`${API_BASE_URL}/investigations/filter/type-status?hospital_id=${hospitalId}`),
        axios.get(`${API_BASE_URL}/lab-test-master?hospital_id=${hospitalId}`),
      ]);

      if (investigationsResponse.data.success) {
        const transformedData = investigationsResponse.data.data
          .filter(item => item.invoice_is_paid === true || !item.invoice_id) // unpriced tests have no invoice and go straight to the lab
          .map(item => ({
            order_id: item.order_id, 
            test_name: item.test_name, 
            test_id: item.test_id,
            patient_id: item.patient_id, 
            patient_name: item.patient_name || item.patient_details?.patient_name,
            patient_umr: item.patient_umr || item.patient_details?.umr_no || item.umr_no,
            patient_gender: item.patient_gender || item.patient_details?.gender,
            patient_age: item.patient_age || item.patient_details?.age,
            doctor_name: item.doctor_name || item.doctor_details?.doctor_name,
            priority: item.priority, 
            status: item.status, 
            created_at: item.created_at,
            visit_id: item.visit_id, 
            visit_details: item.visit_details, 
            invoice_details: item.invoice_details,
            test_details: item.test_details, 
            patient_details: item.patient_details, 
            doctor_details: item.doctor_details,
            lab_queue: item.lab_queue || null,
            has_lab_queue: !!item.lab_queue,
            sequence_number: item.lab_queue?.sequence_number || null,
            formatted_sequence: item.lab_queue?.formatted_sequence || item.lab_queue?.formatted_sequence_number || null
          }));
        
        updateNewCollectionData({
          unpaid: investigationsResponse.data.data.filter(item => item.invoice_id && item.invoice_is_paid !== true && item.status?.toLowerCase() === 'ordered'),
          investigations: transformedData, 
          filteredInvestigations: transformedData,
          masterTests: masterTestsResponse.data.success ? masterTestsResponse.data.data : [],
        });
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to fetch investigations', status: 'error', duration: 3000, isClosable: true });
    } finally {
      updateNewCollectionData({ loading: false });
    }
  };

  const fetchSampleCollections = async () => {
    try {
      updateCollectedSamplesData({ loading: true });
      const response = await axios.get(`${API_BASE_URL}/lab-test-sample-collections?hospital_id=${hospitalId}`);
      
      let collectionsData = [];
      if (response.data.success && Array.isArray(response.data.data)) {
        collectionsData = response.data.data;
      } else if (Array.isArray(response.data)) {
        collectionsData = response.data;
      }
      
      updateCollectedSamplesData({ collections: collectionsData, filteredCollections: collectionsData });
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to fetch sample collections', status: 'error', duration: 3000, isClosable: true });
    } finally {
      updateCollectedSamplesData({ loading: false });
    }
  };

  const applyFiltersToInvestigations = () => {
    const { investigations, searchTerm, searchUmr, searchVisitId, statusFilter, priorityFilter, testNameFilter, sortBy, sortOrder } = newCollectionData;
    let filtered = [...investigations];
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(item => 
        item.test_name?.toLowerCase().includes(term) || 
        item.patient_name?.toLowerCase().includes(term) || 
        item.doctor_name?.toLowerCase().includes(term) ||
        (item.formatted_sequence && item.formatted_sequence.includes(term)) ||
        item.patient_umr?.toLowerCase().includes(term) ||
        item.patient_id?.toString().includes(term) ||
        item.order_id?.toString().includes(term)
      );
    }
    if (searchUmr) filtered = filtered.filter(item => item.patient_umr?.toLowerCase().includes(searchUmr.toLowerCase()));
    if (searchVisitId) filtered = filtered.filter(item => item.visit_id?.toLowerCase().includes(searchVisitId.toLowerCase()));
    if (statusFilter !== 'all') filtered = filtered.filter(item => item.status?.toLowerCase() === statusFilter.toLowerCase());
    if (priorityFilter !== 'all') filtered = filtered.filter(item => item.priority?.toLowerCase() === priorityFilter.toLowerCase());
    if (testNameFilter) filtered = filtered.filter(item => item.test_name?.toLowerCase().includes(testNameFilter.toLowerCase()));
    
    if (sortBy === 'sequence') {
      filtered.sort((a, b) => {
        const seqA = a.sequence_number || 999999;
        const seqB = b.sequence_number || 999999;
        return sortOrder === 'asc' ? seqA - seqB : seqB - seqA;
      });
    } else if (sortBy === 'date') {
      filtered.sort((a, b) => {
        const dateA = new Date(a.created_at).getTime();
        const dateB = new Date(b.created_at).getTime();
        return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
      });
    } else if (sortBy === 'name') {
      filtered.sort((a, b) => {
        const nameA = a.patient_name || '';
        const nameB = b.patient_name || '';
        return sortOrder === 'asc' ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
      });
    }
    
    updateNewCollectionData({ filteredInvestigations: filtered, currentPage: 1 });
  };

  const applyFiltersToCollections = () => {
    const { collections, searchTerm, searchUmr, searchVisitId, statusFilter, priorityFilter, sampleTypeFilter } = collectedSamplesData;
    let filtered = [...collections];
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(item => 
        item.test_name?.toLowerCase().includes(term) || 
        `${item.patient_first_name} ${item.patient_last_name}`.toLowerCase().includes(term) || 
        item.container_id?.toLowerCase().includes(term) ||
        item.umr_no?.toLowerCase().includes(term) ||
        item.collection_id?.toString().includes(term)
      );
    }
    if (searchUmr) filtered = filtered.filter(item => item.umr_no?.toLowerCase().includes(searchUmr.toLowerCase()));
    if (searchVisitId) filtered = filtered.filter(item => item.visit_id?.toLowerCase().includes(searchVisitId.toLowerCase()));
    if (statusFilter !== 'all') filtered = filtered.filter(item => item.status?.toLowerCase() === statusFilter.toLowerCase());
    if (priorityFilter !== 'all') filtered = filtered.filter(item => item.priority?.toLowerCase().includes(priorityFilter.toLowerCase()));
    if (sampleTypeFilter !== 'all') filtered = filtered.filter(item => item.sample_type?.toLowerCase() === sampleTypeFilter.toLowerCase());
    updateCollectedSamplesData({ filteredCollections: filtered, currentPage: 1 });
  };

  const handleClearNewCollectionFilters = () => updateNewCollectionData({ 
    searchTerm: '', searchUmr: '', searchVisitId: '', statusFilter: 'all', 
    priorityFilter: 'all', testNameFilter: '', sortBy: 'sequence', sortOrder: 'asc' 
  });
  const handleClearCollectedSamplesFilters = () => updateCollectedSamplesData({ 
    searchTerm: '', searchUmr: '', searchVisitId: '', statusFilter: 'all', 
    priorityFilter: 'all', sampleTypeFilter: 'all' 
  });

  const toggleSortOrder = () => {
    updateNewCollectionData({ 
      sortOrder: newCollectionData.sortOrder === 'asc' ? 'desc' : 'asc' 
    });
  };

  const handleViewQRCode = (collection) => {
    if (collection.qr_code_url) { setSelectedQRCode(collection); onQROpen(); }
    else toast({ title: 'No QR Code', description: 'QR code not available for this sample', status: 'warning', duration: 2000 });
  };

  const findMatchingTest = (investigationTestName) => {
    const { masterTests } = newCollectionData;
    if (!investigationTestName || !masterTests.length) return null;
    const normalizedInvestigationName = investigationTestName.trim().toLowerCase();
    for (const masterTest of masterTests) {
      const normalizedMasterName = masterTest.test_name.trim().toLowerCase();
      if (normalizedInvestigationName === normalizedMasterName) return masterTest;
      if (normalizedInvestigationName.includes(normalizedMasterName) || normalizedMasterName.includes(normalizedInvestigationName)) return masterTest;
      const cleanInv = normalizedInvestigationName.replace(/[()\-]/g, ' ').replace(/\s+/g, ' ').trim();
      const cleanMas = normalizedMasterName.replace(/[()\-]/g, ' ').replace(/\s+/g, ' ').trim();
      if (cleanInv === cleanMas) return masterTest;
    }
    return null;
  };

  const handleCollectClick = (test) => {
    const matchedTest = findMatchingTest(test.test_name);
    if (!matchedTest) {
      toast({ title: 'Test Not Found', description: `Master test entry not found for "${test.test_name}"`, status: 'warning', duration: 5000, isClosable: true });
      return;
    }
    const testData = {
      order_id: test.order_id, test_id: test.test_id, test_name: test.test_name,
      patient_id: test.patient_id, patient_name: test.patient_name,
      patient_umr: test.patient_umr || test.umr_no, visit_id: test.visit_id, priority: test.priority,
      status: test.status, created_at: test.created_at, matched_test_id: matchedTest.test_id,
      master_test_name: matchedTest.test_name, parameters: matchedTest.parameters,
      patient_gender: test.patient_gender, patient_age: test.patient_age, doctor_name: test.doctor_name,
      umr_no: test.patient_umr || test.umr_no,
      lab_queue: test.lab_queue,
      has_lab_queue: test.has_lab_queue
    };
    navigate('/sample-collection-form', { state: { selectedTest: testData, umr_no: testData.umr_no, visit_id: testData.visit_id } });
  };

  const copyToClipboard = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast({ title: 'Copied!', description: `Copied ${text} to clipboard`, status: 'success', duration: 2000, isClosable: true });
  };

  const handleClearGlobalSearch = () => {
    setGlobalSearch('');
  };

  const newCollectionTotalPages = Math.ceil(newCollectionData.filteredInvestigations.length / ITEMS_PER_PAGE);
  const newCollectionStartIndex = (newCollectionData.currentPage - 1) * ITEMS_PER_PAGE;
  const newCollectionEndIndex = newCollectionStartIndex + ITEMS_PER_PAGE;
  const currentNewCollections = newCollectionData.filteredInvestigations.slice(newCollectionStartIndex, newCollectionEndIndex);

  const collectedSamplesTotalPages = Math.ceil(collectedSamplesData.filteredCollections.length / ITEMS_PER_PAGE);
  const collectedSamplesStartIndex = (collectedSamplesData.currentPage - 1) * ITEMS_PER_PAGE;
  const collectedSamplesEndIndex = collectedSamplesStartIndex + ITEMS_PER_PAGE;
  const currentCollectedSamples = collectedSamplesData.filteredCollections.slice(collectedSamplesStartIndex, collectedSamplesEndIndex);

  const qrGeneratedCount = collectedSamplesData.collections.filter(c => c.qr_code_url).length;
  const labQueueCount = collectedSamplesData.collections.filter(c => c.lab_queue_info || c.formatted_sequence).length;

  if (newCollectionData.loading && activeTab === 0) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F1F1F1">
        <Spinner size="xl" color="#111111" thickness="4px" />
      </Flex>
    );
  }

  return (
    <Box bg="#F1F1F1" minH="100vh">
      <Container maxW="container.xxl" px="24px" py="24px">
        {/* QR Scanner Component */}
        <QRCodeScanner
          isOpen={isQrScannerOpen}
          onClose={onQrScannerClose}
          onScanSuccess={handleQRScanSuccess}
          onScanError={handleQRScanError}
        />

        {/* QR Code Modal */}
        <Modal isOpen={isQROpen} onClose={onQRClose} size="md">
          <ModalOverlay bg="rgba(0,0,0,0.1)" />
          <ModalContent borderRadius="8px" border="1px solid #EFEFEF" overflow="hidden">
            <ModalHeader bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px">
              <Text fontSize="14px" fontWeight="600" color="#161616">QR Code Details</Text>
              <Text fontSize="13px" color="var(--hx-muted)" mt="2px">Collection #{selectedQRCode?.collection_id}</Text>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody p="24px" bg="#F1F1F1">
              {selectedQRCode && (
                <VStack spacing="20px">
                  <Center p="12px" bg="white" borderRadius="8px" border="1px solid #EFEFEF">
                    <Image src={selectedQRCode.qr_code_url} alt="QR Code" width="180px" height="180px" objectFit="contain" />
                  </Center>
                  <SimpleGrid columns={2} spacing="16px" w="full">
                    <Box><Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">Test</Text><Text fontSize="13px" color="var(--hx-ink)" fontWeight="500">{selectedQRCode.test_name}</Text></Box>
                    <Box><Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">Patient</Text><Text fontSize="13px" color="var(--hx-ink)" fontWeight="500">{selectedQRCode.patient_first_name} {selectedQRCode.patient_last_name}</Text></Box>
                    <Box><Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">Collection ID</Text><Text fontSize="13px" color="var(--hx-ink)" fontWeight="500">#{selectedQRCode.collection_id}</Text></Box>
                    <Box>
                      <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">Status</Text>
                      <Flex bg={getStatusColors(selectedQRCode.status).bg} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                        <Text fontSize="13px" fontWeight="500" color={getStatusColors(selectedQRCode.status).color}>{selectedQRCode.status}</Text>
                      </Flex>
                    </Box>
                    <Box><Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">Sample Type</Text><Text fontSize="13px" color="var(--hx-ink)" fontWeight="500">{selectedQRCode.sample_type}</Text></Box>
                    <Box><Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">Container ID</Text><Text fontSize="13px" color="var(--hx-ink)" fontWeight="500">{selectedQRCode.container_id || 'N/A'}</Text></Box>
                  </SimpleGrid>
                </VStack>
              )}
            </ModalBody>
          </ModalContent>
        </Modal>

        {/* Header */}
        <Flex justify="space-between" align="center" mb="20px" flexWrap="wrap" gap="12px">
          <Box>
            <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="2px">
              Diagnostics / Laboratory
            </Text>
            <Heading fontSize="26px" fontWeight="700" color="#161616" letterSpacing="-0.03em">
              Laboratory sample collection
            </Heading>
            <Text fontSize="13px" color="#6B6B75" mt="2px">
              Manage laboratory orders, sample collection, QR labels, and queue sequence
            </Text>
          </Box>
          <HStack spacing="10px">
            <Button
              leftIcon={<Scan size={14} />}
              variant="outline"
              borderColor="#E5E5E5"
              bg="white"
              color="#161616"
              size="sm"
              h="38px"
              px="16px"
              borderRadius="full"
              fontSize="14px"
              _hover={{ bg: "#F7F7F9" }}
              onClick={onQrScannerOpen}
            >
              Scan QR
            </Button>
            <Button
              leftIcon={<SearchIcon size={10} />}
              bg="#111111"
              color="white"
              size="sm"
              h="38px"
              px="18px"
              borderRadius="full"
              fontSize="14px"
              _hover={{ bg: "#262629" }}
              onClick={activeTab === 0 ? fetchInvestigations : fetchSampleCollections}
            >
              Refresh
            </Button>
          </HStack>
        </Flex>

        {/* Statistics Cards (Pastel Green, Lavender, Cream, White) */}
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 5 }} spacing="14px" mb="20px">
          <Box bg="white" border="1px solid var(--hx-line-soft)" borderRadius="12px" p="18px">
            <Text fontSize="13px" color="rgba(22,22,22,0.72)" fontWeight="600">Tests for Collection</Text>
            <Text fontSize="26px" fontWeight="700" color="#161616" mt="4px">{newCollectionData.investigations.length}</Text>
            <Text fontSize="13px" color="rgba(22,22,22,0.68)" mt="4px">Awaiting collection</Text>
          </Box>
          <Box bg="white" border="1px solid var(--hx-line-soft)" borderRadius="12px" p="18px">
            <Text fontSize="13px" color="var(--hx-accent-ink)" fontWeight="600">Collected Samples</Text>
            <Text fontSize="26px" fontWeight="700" color="#161616" mt="4px">{collectedSamplesData.collections.length}</Text>
            <Text fontSize="13px" color="var(--hx-ink-2)" mt="4px">Total samples collected</Text>
          </Box>
          <Box bg="white" border="1px solid var(--hx-line-soft)" borderRadius="12px" p="18px">
            <Text fontSize="13px" color="#3D3E2B" fontWeight="600">With QR Codes</Text>
            <Text fontSize="26px" fontWeight="700" color="#161616" mt="4px">{qrGeneratedCount}</Text>
            <Text fontSize="13px" color="var(--hx-ink-2)" mt="4px">QR tracking enabled</Text>
          </Box>
          <Box bg="white" border="1px solid var(--hx-line-soft)" borderRadius="12px" p="18px">
            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Lab Queue Entries</Text>
            <Text fontSize="26px" fontWeight="700" color="#161616" mt="4px">{labQueueCount}</Text>
            <Text fontSize="13px" color="var(--hx-muted)" mt="4px">With sequence numbers</Text>
          </Box>
          <Box bg="white" border="1px solid var(--hx-line-soft)" borderRadius="12px" p="18px">
            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Today's Date</Text>
            <Text fontSize="18px" fontWeight="700" color="#161616" mt="6px">{format(new Date(), 'dd MMM yyyy')}</Text>
            <Text fontSize="13px" color="var(--hx-muted)" mt="4px">{format(new Date(), 'EEEE')}</Text>
          </Box>
        </SimpleGrid>

        {/* Single Global Search Bar with QR Scanner */}
        <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #EFEFEF" borderRadius="8px" px="14px" py="10px">
          <SearchIcon size={12} color="#b0b8c4" />
          <Input
            placeholder="Search by UMR, Patient, Test, Seq, Visit ID, Order ID..."
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            variant="unstyled"
            fontSize="14px"
            color="#161616"
            _placeholder={{ color: "#b0b8c4" }}
            flex="1"
          />
          <HStack spacing="8px">
            {globalSearch && (
              <Flex 
                bg="#EFEFEF" 
                borderRadius="4px" 
                px="8px" 
                py="4px" 
                cursor="pointer" 
                onClick={handleClearGlobalSearch}
                _hover={{ bg: "#d0d5dd" }}
              >
                <Text fontSize="13px" color="var(--hx-ink-2)" fontWeight="500">Clear</Text>
              </Flex>
            )}
            <Tooltip label="Scan QR Code" placement="top">
              <IconButton
                icon={<Scan size={16} />}
                size="sm"
                variant="ghost"
                color="#111111"
                _hover={{ bg: "#F0EEFE" }}
                onClick={onQrScannerOpen}
                aria-label="Scan QR Code"
              />
            </Tooltip>
          </HStack>
        </Flex>

        {/* Tabs */}
        <Tabs onChange={setActiveTab} variant="unstyled">
          <TabList borderBottom="1px solid #EFEFEF" mb="16px">
            <Tab _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", borderBottom: "2px solid" }} color="var(--hx-muted)" fontWeight="500" fontSize="14px" py="10px" px="16px" borderBottom="2px solid transparent" mb="-1px">
              <HStack spacing="6px"><AddIcon size={12} /><Text>New Collection</Text>{newCollectionData.filteredInvestigations.length > 0 && <Flex bg="var(--hx-accent-soft)" borderRadius="4px" px="4px" py="1px"><Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{newCollectionData.filteredInvestigations.length}</Text></Flex>}</HStack>
            </Tab>
            <Tab _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", borderBottom: "2px solid" }} color="var(--hx-muted)" fontWeight="500" fontSize="14px" py="10px" px="16px" borderBottom="2px solid transparent" mb="-1px">
              <HStack spacing="6px"><TimeIcon size={12} /><Text>Collected Samples</Text>{collectedSamplesData.filteredCollections.length > 0 && <Flex bg="var(--hx-success-soft)" borderRadius="4px" px="4px" py="1px"><Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">{collectedSamplesData.filteredCollections.length}</Text></Flex>}</HStack>
            </Tab>
          </TabList>

          <TabPanels>
            {/* Tab 1: New Collection */}
            <TabPanel p={0}>
              {newCollectionData.unpaid?.length > 0 && (
                <Box mb="12px" p="12px" borderRadius="12px" bg="var(--hx-accent-soft)" fontSize="13px">
                  Waiting for payment at Billing, then they show here: {newCollectionData.unpaid.map(t => `${t.patient_name || t.patient_details?.patient_name || 'Patient'} (${t.test_name})`).join(', ')}. <Link to="/billing" style={{ textDecoration: 'underline', fontWeight: 600 }}>Open Billing</Link>
                </Box>
              )}
              {/* Additional Filters for New Collection */}
              <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px" mb="16px">
                <Text fontSize="13px" color="var(--hx-muted)" mb="12px" fontWeight="600">Filter Tests</Text>
                <Stack direction={{ base: 'column', md: 'row' }} spacing="8px" flexWrap="wrap">
                  <InputGroup size="sm" width="160px">
                    <InputLeftElement pointerEvents="none"><FaQrcode size={12} color="#b0b8c4" /></InputLeftElement>
                    <Input placeholder="UMR No..." value={newCollectionData.searchUmr} onChange={(e) => updateNewCollectionData({ searchUmr: e.target.value })} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _placeholder={{ color: "var(--hx-placeholder)" }} _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                  </InputGroup>
                  <InputGroup size="sm" width="160px">
                    <InputLeftElement pointerEvents="none"><FaHospital size={12} color="#b0b8c4" /></InputLeftElement>
                    <Input placeholder="Visit ID..." value={newCollectionData.searchVisitId} onChange={(e) => updateNewCollectionData({ searchVisitId: e.target.value })} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _placeholder={{ color: "var(--hx-placeholder)" }} _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                  </InputGroup>
                  <Select size="sm" placeholder="Status" value={newCollectionData.statusFilter} onChange={(e) => updateNewCollectionData({ statusFilter: e.target.value })} width="120px" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                    <option value="all">All Status</option><option value="ordered">Ordered</option><option value="pending">Pending</option><option value="sample collected">Collected</option>
                  </Select>
                  <Select size="sm" placeholder="Priority" value={newCollectionData.priorityFilter} onChange={(e) => updateNewCollectionData({ priorityFilter: e.target.value })} width="120px" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                    <option value="all">All Priority</option><option value="routine">Routine</option><option value="urgent">Urgent</option><option value="stat">STAT</option>
                  </Select>
                  <InputGroup size="sm" width="160px">
                    <InputLeftElement pointerEvents="none"><FaFlask size={12} color="#b0b8c4" /></InputLeftElement>
                    <Input placeholder="Test Name..." value={newCollectionData.testNameFilter} onChange={(e) => updateNewCollectionData({ testNameFilter: e.target.value })} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _placeholder={{ color: "var(--hx-placeholder)" }} _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                  </InputGroup>
                  <Button leftIcon={<FaFilter size={10} />} size="sm" h="30px" px="12px" bg="var(--hx-accent)" color="white" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={applyFiltersToInvestigations}>Apply</Button>
                  <Button size="sm" h="30px" px="12px" variant="outline" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-surface-2)" }} onClick={handleClearNewCollectionFilters}>Clear</Button>
                </Stack>
              </Box>

              {/* Table */}
              <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
                <Flex justify="space-between" align="center" px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
                  <Box>
                    <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">Available Tests ({newCollectionData.filteredInvestigations.length})</Text>
                    <Text fontSize="13px" color="var(--hx-muted)" mt="2px">
                      Sorted by Sequence {newCollectionData.sortOrder === 'asc' ? '↑' : '↓'}
                      <Button size="xs" ml="2" variant="ghost" onClick={toggleSortOrder}>
                        {newCollectionData.sortOrder === 'asc' ? 'Desc' : 'Asc'}
                      </Button>
                    </Text>
                  </Box>
                </Flex>
                
                {newCollectionData.filteredInvestigations.length === 0 ? (
                  <Flex justify="center" align="center" h="200px" flexDirection="column">
                    <FaFlask size={24} color="#b0b8c4" />
                    <Text fontSize="13px" color="#6B6B75" fontWeight="500" mt="8px">No tests available</Text>
                  </Flex>
                ) : (
                  <>
                    <Box overflowX="auto">
                      <Table variant="simple" size="sm">
                        <Thead bg="#fafbfc">
                          <Tr>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">#</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Test Name</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Patient</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">UMR</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Priority</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Status</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Lab Seq</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Ordered</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Action</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {currentNewCollections.map((test, index) => {
                            const matchedTest = findMatchingTest(test.test_name);
                            const isMatched = !!matchedTest;
                            const pColors = getPriorityColors(test.priority);
                            const sColors = getStatusColors(test.status);
                            const labQueue = test.lab_queue;
                            const hasLabSeq = !!labQueue;
                            const labSeq = hasLabSeq ? labQueue.formatted_sequence || labQueue.formatted_sequence_number : null;
                            const labStatus = hasLabSeq ? labQueue.status : null;
                            const lqColors = getLabQueueStatusColors(labStatus);
                            const rowNumber = (newCollectionData.currentPage - 1) * ITEMS_PER_PAGE + index + 1;
                            
                            return (
                              <Tr key={test.order_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                                <Td>
                                  <Text fontSize="13px" color="var(--hx-placeholder)">{rowNumber}</Text>
                                </Td>
                                <Td>
                                  <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{test.test_name}</Text>
                                  <Text fontSize="13px" color="var(--hx-placeholder)">Order #{test.order_id}</Text>
                                </Td>
                                <Td>
                                  <Text fontSize="13px" color="var(--hx-ink)">{test.patient_name}</Text>
                                  <PatientRecord patientId={test.patient_id} size="xs" />
                                </Td>
                                <Td fontSize="13px" color="var(--hx-ink-2)">{test.patient_umr || '—'}</Td>
                                <Td>
                                  <Flex bg={pColors.bg} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                                    <Text fontSize="13px" fontWeight="500" color={pColors.color} textTransform="capitalize">{test.priority}</Text>
                                  </Flex>
                                </Td>
                                <Td>
                                  <Flex bg={sColors.bg} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                                    <Text fontSize="13px" fontWeight="500" color={sColors.color} textTransform="capitalize">{test.status}</Text>
                                  </Flex>
                                </Td>
                                <Td>
                                  {hasLabSeq && labSeq ? (
                                    <VStack spacing={0} align="start">
                                      <Tag size="sm" colorScheme="blue" variant="subtle" borderRadius="4px">
                                        <TagLeftIcon as={FaHashtag} size={10} />
                                        <TagLabel fontSize="13px" fontWeight="600">{labSeq}</TagLabel>
                                      </Tag>
                                      {labStatus && (
                                        <Flex bg={lqColors.bg} borderRadius="3px" px="4px" py="1px" mt="2px">
                                          <Text fontSize="13px" fontWeight="500" color={lqColors.color}>{labStatus}</Text>
                                        </Flex>
                                      )}
                                    </VStack>
                                  ) : (
                                    <Text fontSize="13px" color="var(--hx-placeholder)">—</Text>
                                  )}
                                </Td>
                                <Td>
                                  <Text fontSize="13px" color="var(--hx-ink-2)">{format(new Date(test.created_at), 'dd/MM/yy')}</Text>
                                  <Text fontSize="13px" color="var(--hx-placeholder)">{format(new Date(test.created_at), 'HH:mm')}</Text>
                                </Td>
                                <Td textAlign="right">
                                  <Tooltip label={isMatched ? "Open collection form" : "Master test not found"} placement="top">
                                    <Button leftIcon={<AddIcon size={10} />} size="sm" h="28px" px="10px" bg="var(--hx-accent)" color="white" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={() => handleCollectClick(test)} isDisabled={!isMatched}>Collect</Button>
                                  </Tooltip>
                                </Td>
                              </Tr>
                            );
                          })}
                        </Tbody>
                      </Table>
                    </Box>
                    <Flex p="12px 16px" justify="space-between" align="center" borderTop="1px solid #EFEFEF">
                      <Text fontSize="13px" color="var(--hx-muted)">Page {newCollectionData.currentPage} of {newCollectionTotalPages}, {newCollectionData.filteredInvestigations.length} records</Text>
                      <CustomPagination currentPage={newCollectionData.currentPage} totalPages={newCollectionTotalPages} onPageChange={(page) => updateNewCollectionData({ currentPage: page })} />
                    </Flex>
                  </>
                )}
              </Box>
            </TabPanel>

            {/* Tab 2: Collected Samples */}
            <TabPanel p={0}>
              {/* Additional Filters for Collected Samples */}
              <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px" mb="16px">
                <Text fontSize="13px" color="var(--hx-muted)" mb="12px" fontWeight="600">Filter Collected Samples</Text>
                <Stack direction={{ base: 'column', md: 'row' }} spacing="8px" flexWrap="wrap">
                  <InputGroup size="sm" width="160px">
                    <InputLeftElement pointerEvents="none"><FaQrcode size={12} color="#b0b8c4" /></InputLeftElement>
                    <Input placeholder="UMR No..." value={collectedSamplesData.searchUmr} onChange={(e) => updateCollectedSamplesData({ searchUmr: e.target.value })} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _placeholder={{ color: "var(--hx-placeholder)" }} _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                  </InputGroup>
                  <InputGroup size="sm" width="160px">
                    <InputLeftElement pointerEvents="none"><FaHospital size={12} color="#b0b8c4" /></InputLeftElement>
                    <Input placeholder="Visit ID..." value={collectedSamplesData.searchVisitId} onChange={(e) => updateCollectedSamplesData({ searchVisitId: e.target.value })} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _placeholder={{ color: "var(--hx-placeholder)" }} _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                  </InputGroup>
                  <Select size="sm" placeholder="Status" value={collectedSamplesData.statusFilter} onChange={(e) => updateCollectedSamplesData({ statusFilter: e.target.value })} width="120px" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                    <option value="all">All Status</option><option value="Pending">Pending</option><option value="Collected">Collected</option><option value="In Progress">In Progress</option><option value="Rejected">Rejected</option>
                  </Select>
                  <Select size="sm" placeholder="Priority" value={collectedSamplesData.priorityFilter} onChange={(e) => updateCollectedSamplesData({ priorityFilter: e.target.value })} width="120px" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                    <option value="all">All Priority</option><option value="Routine">Routine</option><option value="Urgent">Urgent</option><option value="STAT">STAT</option>
                  </Select>
                  <Select size="sm" placeholder="Sample Type" value={collectedSamplesData.sampleTypeFilter} onChange={(e) => updateCollectedSamplesData({ sampleTypeFilter: e.target.value })} width="130px" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                    <option value="all">All Types</option><option value="Blood">Blood</option><option value="Urine">Urine</option><option value="Stool">Stool</option><option value="Sputum">Sputum</option><option value="CSF">CSF</option><option value="Other">Other</option>
                  </Select>
                  <Button leftIcon={<FaFilter size={10} />} size="sm" h="30px" px="12px" bg="var(--hx-accent)" color="white" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={applyFiltersToCollections}>Apply</Button>
                  <Button size="sm" h="30px" px="12px" variant="outline" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-surface-2)" }} onClick={handleClearCollectedSamplesFilters}>Clear</Button>
                </Stack>
              </Box>

              {/* Table */}
              <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
                <Flex justify="space-between" align="center" px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
                  <Box>
                    <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">Collected Samples ({collectedSamplesData.filteredCollections.length})</Text>
                    <Text fontSize="13px" color="var(--hx-muted)" mt="2px">View all collected records</Text>
                  </Box>
                </Flex>

                {collectedSamplesData.loading ? (
                  <Flex justify="center" align="center" h="200px">
                    <Spinner size="lg" color="#111111" />
                  </Flex>
                ) : collectedSamplesData.filteredCollections.length === 0 ? (
                  <Flex justify="center" align="center" h="200px" flexDirection="column">
                    <FaVial size={24} color="#b0b8c4" />
                    <Text fontSize="13px" color="#6B6B75" fontWeight="500" mt="8px">No samples collected</Text>
                  </Flex>
                ) : (
                  <>
                    <Box overflowX="auto">
                      <Table variant="simple" size="sm">
                        <Thead bg="#fafbfc">
                          <Tr>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">#</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Collection ID</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">QR Code</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Test Name</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Patient</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">UMR</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Sample Type</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Status</Th>
                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Actions</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {currentCollectedSamples.map((collection, index) => {
                            const sColors = getStatusColors(collection.status);
                            const rowNumber = (collectedSamplesData.currentPage - 1) * ITEMS_PER_PAGE + index + 1;
                            
                            return (
                              <Tr key={collection.collection_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                                <Td>
                                  <Text fontSize="13px" color="var(--hx-placeholder)">{rowNumber}</Text>
                                </Td>
                                <Td fontSize="13px" fontWeight="600" color="var(--hx-ink)">#{collection.collection_id}</Td>
                                <Td>
                                  {collection.qr_code_url ? (
                                    <Box onClick={() => handleViewQRCode(collection)} cursor="pointer" _hover={{ opacity: 0.8 }}>
                                      <Image src={collection.qr_code_url} alt={`QR Code`} boxSize="32px" objectFit="contain" borderRadius="4px" border="1px solid #EFEFEF" />
                                    </Box>
                                  ) : <Text fontSize="13px" color="var(--hx-placeholder)">—</Text>}
                                </Td>
                                <Td fontSize="13px" fontWeight="500" color="var(--hx-ink)">{collection.test_name}</Td>
                                <Td>
                                  <Text fontSize="13px" color="var(--hx-ink)">{collection.patient_first_name} {collection.patient_last_name}</Text>
                                  <Text fontSize="13px" color="var(--hx-placeholder)">ID: {collection.patient_id}</Text>
                                </Td>
                                <Td fontSize="13px" color="var(--hx-ink-2)">{collection.umr_no || '—'}</Td>
                                <Td>
                                  <Flex bg="#F0EEFE" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                                    <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">{collection.sample_type || 'N/A'}</Text>
                                  </Flex>
                                </Td>
                                <Td>
                                  <Flex bg={sColors.bg} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                                    <Text fontSize="13px" fontWeight="500" color={sColors.color}>{collection.status}</Text>
                                  </Flex>
                                </Td>
                                <Td>
                                  <HStack spacing="2px" justify="flex-end">
                                    {collection.qr_code_url && (
                                      <IconButton 
                                        icon={<ViewIcon size={11} />} 
                                        size="sm" w="28px" h="28px" minW="28px" 
                                        variant="ghost" color="#6B6B75" borderRadius="6px" 
                                        _hover={{ bg: "#F0EEFE", color: "#111111" }} 
                                        onClick={() => handleViewQRCode(collection)} 
                                        aria-label="View QR" 
                                      />
                                    )}
                                    <IconButton 
                                      icon={<InfoIcon size={11} />} 
                                      size="sm" w="28px" h="28px" minW="28px" 
                                      variant="ghost" color="#6B6B75" borderRadius="6px" 
                                      _hover={{ bg: "#f5f7fa", color: "#5f6b7a" }} 
                                      aria-label="Details" 
                                    />
                                  </HStack>
                                </Td>
                              </Tr>
                            );
                          })}
                        </Tbody>
                      </Table>
                    </Box>
                    <Flex p="12px 16px" justify="space-between" align="center" borderTop="1px solid #EFEFEF">
                      <Text fontSize="13px" color="var(--hx-muted)">Page {collectedSamplesData.currentPage} of {collectedSamplesTotalPages}, {collectedSamplesData.filteredCollections.length} records</Text>
                      <CustomPagination currentPage={collectedSamplesData.currentPage} totalPages={collectedSamplesTotalPages} onPageChange={(page) => updateCollectedSamplesData({ currentPage: page })} />
                    </Flex>
                  </>
                )}
              </Box>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Container>
    </Box>
  );
};

export default SampleCollectionPage;