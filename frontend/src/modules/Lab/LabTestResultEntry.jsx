import { API_ORIGIN } from '../../utils/apiOrigin';
import React, { useState, useEffect } from 'react';
import {
  Box, Container, VStack, HStack, Heading, Text, Button, Flex,
  useToast, Spinner, Icon, Divider, IconButton, Menu, MenuButton,
  MenuList, MenuItem, Input, InputGroup, InputLeftElement, Select,
  Checkbox, Table, Thead, Tbody, Tr, Th, Td, TableContainer, Tooltip,
  SimpleGrid, Tabs, TabList, TabPanels, Tab, TabPanel, Modal, ModalOverlay,
  ModalContent, ModalHeader, ModalFooter, ModalBody, ModalCloseButton,
  useDisclosure, Grid, GridItem
} from '@chakra-ui/react';
import axios from 'axios';
import { 
  FiSearch, FiFilter, FiCalendar, FiUser, FiDroplet, FiClock,
  FiAlertCircle, FiCheckCircle, FiSend, FiEdit, FiEye, FiDownload,
  FiMoreVertical, FiChevronRight, FiFileText, FiActivity, FiExternalLink,
  FiTrendingUp, FiTrendingDown, FiChevronLeft, FiChevronRight as FiChevronRightIcon,
  FiFile, FiHash
} from 'react-icons/fi';
import { FaFlask, FaRegCalendarAlt, FaRegUserCircle, FaHistory, FaQrcode, FaHospital } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

// Helper functions for flat badge colors
const getStatusColors = (status) => {
  switch(status?.toLowerCase()) {
    case 'verified': return { bg: '#f0fdf4', color: '#166534' };
    case 'pending': return { bg: '#fffbeb', color: '#92400E' };
    case 'collected': return { bg: '#F0EEFE', color: '#111111' };
    case 'in_progress': return { bg: '#fff7ed', color: '#C2410C' };
    case 'completed': return { bg: '#f5f3ff', color: '#4A3FD1' };
    default: return { bg: '#f5f7fa', color: '#5f6b7a' };
  }
};

const getPriorityColors = (priority) => {
  switch(priority?.toLowerCase()) {
    case 'urgent': return { bg: '#fef2f2', color: '#B91C1C' };
    case 'stat': return { bg: '#f5f3ff', color: '#4A3FD1' };
    case 'routine': return { bg: '#F0EEFE', color: '#111111' };
    default: return { bg: '#f5f7fa', color: '#5f6b7a' };
  }
};

const LabTestListPage = () => {
  const [activeTab, setActiveTab] = useState(0);
  const { user } = useAuth();
  const hospitalId = user?.hospital_id; 
  const [verifiedTests, setVerifiedTests] = useState([]);
  const [historyResults, setHistoryResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchLabelId, setSearchLabelId] = useState('');
  const [searchUmr, setSearchUmr] = useState('');
  const [searchVisitId, setSearchVisitId] = useState('');
  const [historySearchTerm, setHistorySearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [historyStatusFilter, setHistoryStatusFilter] = useState('all');
  const [selectedTests, setSelectedTests] = useState([]);
  const [stats, setStats] = useState({
    total: 0, verified: 0, urgent: 0, pending: 0, today: 0,
    totalHistory: 0, todayHistory: 0
  });

  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selectedResult, setSelectedResult] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [historyCurrentPage, setHistoryCurrentPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(5);

  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    fetchVerifiedTests();
    fetchHistoryResults();
  }, []);

  useEffect(() => {
    calculateStats();
  }, [verifiedTests, historyResults]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, searchLabelId, searchUmr, searchVisitId, statusFilter]);

  useEffect(() => {
    setHistoryCurrentPage(1);
  }, [historySearchTerm, historyStatusFilter]);

  const fetchVerifiedTests = async (page = 1) => {
    try {
      setLoading(true);
      const response = await axios.get(`${BaseUrl}/lab-test-sample-collections/verified?hospital_id=${hospitalId}`);
      if (response.data.success) {
        const allTests = response.data.data;
        setVerifiedTests(allTests);
        setTotalPages(Math.ceil(allTests.length / pageSize));
        const startIndex = (page - 1) * pageSize;
        const endIndex = startIndex + pageSize;
        return allTests.slice(startIndex, endIndex);
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to fetch verified lab tests', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  const fetchHistoryResults = async (page = 1) => {
    try {
      setHistoryLoading(true);
      const response = await axios.get(`${BaseUrl}/lab-test-results?hospital_id=${hospitalId}`);
      if (response.data.success) {
        const allResults = response.data.data;
        setHistoryResults(allResults);
        setHistoryTotalPages(Math.ceil(allResults.length / historyPageSize));
        const startIndex = (page - 1) * historyPageSize;
        const endIndex = startIndex + historyPageSize;
        return allResults.slice(startIndex, endIndex);
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to fetch history results', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setHistoryLoading(false);
    }
  };

  const filterTests = () => {
    let filtered = verifiedTests;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(test =>
        test.test_name?.toLowerCase().includes(term) ||
        test.patient_first_name?.toLowerCase().includes(term) ||
        test.patient_last_name?.toLowerCase().includes(term) ||
        test.order_id?.toString().includes(term) ||
        test.patient_id?.toString().includes(term)
      );
    }
    if (searchLabelId) filtered = filtered.filter(test => test.lable_id?.toLowerCase().includes(searchLabelId.toLowerCase()));
    if (searchUmr) filtered = filtered.filter(test => test.umr_no?.toLowerCase().includes(searchUmr.toLowerCase()));
    if (searchVisitId) filtered = filtered.filter(test => test.visit_id?.toLowerCase().includes(searchVisitId.toLowerCase()));
    if (statusFilter !== 'all') filtered = filtered.filter(test => test.status === statusFilter);
    return filtered;
  };

  const filterHistoryResults = () => {
    let filtered = historyResults;
    if (historySearchTerm) {
      const term = historySearchTerm.toLowerCase();
      filtered = filtered.filter(result =>
        result.test_name?.toLowerCase().includes(term) ||
        result.patient_first_name?.toLowerCase().includes(term) ||
        result.patient_last_name?.toLowerCase().includes(term) ||
        result.test_order_id?.toString().includes(term) ||
        result.patient_id?.toString().includes(term)
      );
    }
    return filtered;
  };

  const getPaginatedData = (data, page, size) => {
    const startIndex = (page - 1) * size;
    const endIndex = startIndex + size;
    return data.slice(startIndex, endIndex);
  };

  const clearAllFilters = () => {
    setSearchTerm(''); setSearchLabelId(''); setSearchUmr(''); setSearchVisitId(''); setStatusFilter('all');
  };

  const filteredTests = filterTests();
  const filteredHistory = filterHistoryResults();
  const paginatedTests = getPaginatedData(filteredTests, currentPage, pageSize);
  const paginatedHistory = getPaginatedData(filteredHistory, historyCurrentPage, historyPageSize);

  const calculateStats = () => {
    const today = new Date().toLocaleDateString("en-CA");
    const total = verifiedTests.length;
    const verified = verifiedTests.filter(t => t.status === 'Verified').length;
    const urgent = verifiedTests.filter(t => t.priority === 'urgent').length;
    const pending = total - verified;
    const todayCount = verifiedTests.filter(t => new Date(t.collection_created_at).toLocaleDateString("en-CA") === today).length;
    const totalHistory = historyResults.length;
    const todayHistory = historyResults.filter(r => new Date(r.result_entry_date).toLocaleDateString("en-CA") === today).length;
    setStats({ total, verified, urgent, pending, today: todayCount, totalHistory, todayHistory });
  };

  const calculateAge = (dateOfBirth) => {
    if (!dateOfBirth) return 'N/A';
    const dob = new Date(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) age--;
    return age;
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const formatTimeAgo = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return formatDateTime(dateString);
  };

  const handleSelectTest = (testId) => {
    setSelectedTests(prev => prev.includes(testId) ? prev.filter(id => id !== testId) : [...prev, testId]);
  };

  const handleSelectAll = () => {
    if (selectedTests.length === paginatedTests.length) setSelectedTests([]);
    else setSelectedTests(paginatedTests.map(t => t.collection_id));
  };

  const handleSendForResult = (test) => {
    const testData = {
      ...test, umr_no: test.umr_no, visit_id: test.visit_id, patient_id: test.patient_id,
      test_order_id: test.order_id, test_id: test.test_id,
      patient_first_name: test.patient_first_name, patient_last_name: test.patient_last_name,
      test_name: test.test_name, test_parameters: test.test_parameters,
      date_of_birth: test.date_of_birth, gender: test.gender, blood_group: test.blood_group,
      casesheet_id: test.casesheet_id, collection_id: test.collection_id
    };
    navigate('/lab-result-entry', { state: { testData: testData } });
  };

  const handleBulkSend = () => {
    if (selectedTests.length === 0) {
      toast({ title: 'No tests selected', description: 'Please select at least one test to send for result entry', status: 'warning', duration: 3000, isClosable: true });
      return;
    }
    if (selectedTests.length === 1) {
      const test = verifiedTests.find(t => t.collection_id === selectedTests[0]);
      handleSendForResult(test);
    } else {
      toast({ title: 'Processing Multiple Tests', description: `Preparing ${selectedTests.length} tests for result entry...`, status: 'info', duration: 3000, isClosable: true });
    }
  };

  const handleViewResult = (result) => {
    if (result.result_url) window.open(`${API_ORIGIN}${result.result_url}`, '_blank');
  };

  const handleViewDetails = (result) => {
    setSelectedResult(result);
    onOpen();
  };

  const StatCard = ({ label, value, icon, color, description }) => (
    <div style={{ borderTop: "2px solid var(--hx-line)", padding: "10px 0 4px" }}>
      <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--hx-muted)" }}>{label}</div>
      <div style={{ fontSize: "26px", fontWeight: 700, lineHeight: 1.2, color: "var(--hx-ink)", marginTop: "4px" }}>{value ?? "—"}</div>
      {description && <div style={{ fontSize: "13px", color: "var(--hx-muted)", marginTop: "2px" }}>{description}</div>}
    </div>
  );

  const PaginationControls = ({ currentPage, totalPages, onPageChange, pageSize, onPageSizeChange, totalItems }) => (
    <Flex justify="space-between" align="center" mt="12px" pt="12px" borderTop="1px solid #EFEFEF">
      <Text fontSize="13px" color="var(--hx-muted)">
        Showing {Math.min((currentPage - 1) * pageSize + 1, totalItems)} to {Math.min(currentPage * pageSize, totalItems)} of {totalItems} entries
      </Text>
      <HStack spacing="4px">
        <Select size="sm" h="30px" value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))} width="auto" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px">
          <option value={5}>5 / page</option>
          <option value={10}>10 / page</option>
          <option value={25}>25 / page</option>
          <option value={50}>50 / page</option>
        </Select>
        <IconButton icon={<FiChevronLeft size={12} />} size="sm" w="30px" h="30px" minW="30px" variant="outline" borderColor="#EFEFEF" color="#5f6b7a" borderRadius="6px" _hover={{ bg: "#F1F1F1" }} onClick={() => onPageChange(Math.max(1, currentPage - 1))} isDisabled={currentPage === 1} aria-label="Previous" />
        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
          let pageNum;
          if (totalPages <= 5) pageNum = i + 1;
          else if (currentPage <= 3) pageNum = i + 1;
          else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
          else pageNum = currentPage - 2 + i;
          return (
            <Button key={pageNum} size="sm" h="30px" minW="30px" px="10px" variant={currentPage === pageNum ? "solid" : "outline"} bg={currentPage === pageNum ? "var(--hx-accent)" : "white"} color={currentPage === pageNum ? "white" : "var(--hx-ink-2)"} borderColor={currentPage === pageNum ? "var(--hx-accent)" : "var(--hx-line-soft)"} borderRadius="6px" fontSize="13px" fontWeight="500" _hover={currentPage === pageNum ? { bg: "var(--hx-accent-hover)" } : { bg: "var(--hx-surface-2)" }} onClick={() => onPageChange(pageNum)}>{pageNum}</Button>
          );
        })}
        <IconButton icon={<FiChevronRightIcon size={12} />} size="sm" w="30px" h="30px" minW="30px" variant="outline" borderColor="#EFEFEF" color="#5f6b7a" borderRadius="6px" _hover={{ bg: "#F1F1F1" }} onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))} isDisabled={currentPage === totalPages} aria-label="Next" />
      </HStack>
    </Flex>
  );

  if (loading && activeTab === 0) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F1F1F1">
        <VStack spacing={4}>
          <Spinner size="xl" color="#111111" thickness="4px" />
          <Text color="var(--hx-muted)" fontSize="13px">Loading verified lab tests...</Text>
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
                <Box bg="#F0EEFE" p="8px" borderRadius="6px"><FaFlask size={16} color="#111111" /></Box>
                <Heading fontSize="18px" fontWeight="600" color="#161616">Lab Test Management</Heading>
              </Flex>
              <Text fontSize="13px" color="var(--hx-muted)">Manage and process laboratory tests</Text>
            </Box>
            {activeTab === 0 && (
              <Button leftIcon={<FiSend size={12} />} bg="var(--hx-accent)" color="white" onClick={handleBulkSend} isDisabled={selectedTests.length === 0} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }}>
                Process Selected ({selectedTests.length})
              </Button>
            )}
          </Flex>

          {/* Stats Overview */}
          <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing="12px" mb="8px">
            <StatCard label={activeTab === 0 ? "Total Tests" : "Total Results"} value={activeTab === 0 ? stats.total : stats.totalHistory} icon={FaFlask} color="blue" />
            <StatCard label={activeTab === 0 ? "Today's Tests" : "Today's Results"} value={activeTab === 0 ? stats.today : stats.todayHistory} icon={FiCheckCircle} color="green" description="Last 24 hours" />
            {activeTab === 0 && (
              <>
                <StatCard label="Urgent Priority" value={stats.urgent} icon={FiAlertCircle} color="red" />
                <StatCard label="Pending Results" value={stats.pending} icon={FiClock} color="yellow" />
              </>
            )}
            {activeTab === 1 && (
              <>
                <StatCard label="Abnormal Results" value={historyResults.filter(r => Object.values(r.result_data || {}).some(param => param.result === 'abnormal')).length} icon={FiAlertCircle} color="red" />
                <StatCard label="Avg. Parameters" value={historyResults.length > 0 ? (historyResults.reduce((acc, r) => acc + Object.keys(r.result_data || {}).length, 0) / historyResults.length).toFixed(1) : "0"} icon={FiFile} color="purple" />
              </>
            )}
          </SimpleGrid>

          {/* Main Content */}
          <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
            <Tabs index={activeTab} onChange={setActiveTab} variant="unstyled">
              <TabList borderBottom="1px solid #EFEFEF" px="8px">
                <Tab _selected={{ color: "var(--hx-ink)", borderBottom: "2px solid var(--hx-accent)" }} color="var(--hx-muted)" fontWeight="500" fontSize="14px" py="12px" px="12px" borderBottom="2px solid transparent" mb="-1px">
                  <HStack spacing="6px"><FaFlask size={12} /><Text>Verified Tests</Text>{filteredTests.length > 0 && <Flex bg="var(--hx-accent-soft)" borderRadius="4px" px="4px" py="1px"><Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{filteredTests.length}</Text></Flex>}</HStack>
                </Tab>
                <Tab _selected={{ color: "var(--hx-ink)", borderBottom: "2px solid var(--hx-accent)" }} color="var(--hx-muted)" fontWeight="500" fontSize="14px" py="12px" px="12px" borderBottom="2px solid transparent" mb="-1px">
                  <HStack spacing="6px"><FaHistory size={12} /><Text>History Results</Text>{filteredHistory.length > 0 && <Flex bg="var(--hx-success-soft)" borderRadius="4px" px="4px" py="1px"><Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">{filteredHistory.length}</Text></Flex>}</HStack>
                </Tab>
              </TabList>

              <TabPanels>
                {/* Verified Tests Tab */}
                <TabPanel p="16px">
                  {/* Filters */}
                  <VStack spacing="12px" align="stretch" mb="16px">
                    <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="12px">
                      <InputGroup size="sm">
                        <InputLeftElement pointerEvents="none"><FiSearch size={12} color="#b0b8c4" /></InputLeftElement>
                        <Input placeholder="Search test, patient, or ID..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _placeholder={{ color: "var(--hx-placeholder)" }} _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                      </InputGroup>
                      <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="12px">
                        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                          <option value="all">All Status</option><option value="Verified">Verified</option><option value="Collected">Collected</option><option value="Pending">Pending</option><option value="in_progress">In Progress</option>
                        </Select>
                        <Button leftIcon={<FiFilter size={12} />} variant="outline" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" size="sm" h="30px" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-surface-2)" }} onClick={clearAllFilters}>Clear Filters</Button>
                      </Grid>
                    </Grid>

                    <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap="12px">
                      <InputGroup size="sm">
                        <InputLeftElement pointerEvents="none"><FiHash size={12} color="#b0b8c4" /></InputLeftElement>
                        <Input placeholder="Label ID..." value={searchLabelId} onChange={(e) => setSearchLabelId(e.target.value)} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _placeholder={{ color: "var(--hx-placeholder)" }} _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                      </InputGroup>
                      <InputGroup size="sm">
                        <InputLeftElement pointerEvents="none"><FaQrcode size={10} color="#b0b8c4" /></InputLeftElement>
                        <Input placeholder="UMR No..." value={searchUmr} onChange={(e) => setSearchUmr(e.target.value)} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _placeholder={{ color: "var(--hx-placeholder)" }} _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                      </InputGroup>
                      <InputGroup size="sm">
                        <InputLeftElement pointerEvents="none"><FaHospital size={10} color="#b0b8c4" /></InputLeftElement>
                        <Input placeholder="Visit ID..." value={searchVisitId} onChange={(e) => setSearchVisitId(e.target.value)} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _placeholder={{ color: "var(--hx-placeholder)" }} _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                      </InputGroup>
                    </Grid>
                  </VStack>

                  <Flex justify="space-between" align="center" mb="12px">
                    <Box>
                      <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">Verified Tests</Text>
                      <Text fontSize="13px" color="var(--hx-muted)">{filteredTests.length} tests found, {selectedTests.length} selected</Text>
                    </Box>
                    <HStack spacing="12px">
                      <Checkbox isChecked={selectedTests.length === paginatedTests.length && paginatedTests.length > 0} isIndeterminate={selectedTests.length > 0 && selectedTests.length < paginatedTests.length} onChange={handleSelectAll} colorScheme="blue">Select All</Checkbox>
                      <Button variant="ghost" size="sm" h="28px" color="var(--hx-muted)" fontSize="13px" onClick={() => setSelectedTests([])} isDisabled={selectedTests.length === 0}>Clear</Button>
                    </HStack>
                  </Flex>

                  {paginatedTests.length === 0 ? (
                    <Flex justify="center" align="center" h="200px" flexDirection="column">
                      <FaFlask size={24} color="#b0b8c4" />
                      <Text fontSize="13px" color="#6B6B75" fontWeight="500" mt="8px">No tests found</Text>
                      <Text fontSize="13px" color="var(--hx-placeholder)">Try adjusting your search or filter criteria</Text>
                    </Flex>
                  ) : (
                    <>
                      <VStack spacing="8px" align="stretch">
                        {paginatedTests.map((test) => {
                          const sColors = getStatusColors(test.status);
                          const pColors = getPriorityColors(test.priority);
                          return (
                            <Box key={test.collection_id} bg="white" border="1px solid #EFEFEF" borderRadius="6px" p="12px" _hover={{ borderColor: "#d0d5dd", bg: "#F1F1F1" }}>
                              <Flex justify="space-between" align="center">
                                <Flex align="center" gap="12px" flex={1}>
                                  <Checkbox isChecked={selectedTests.includes(test.collection_id)} onChange={() => handleSelectTest(test.collection_id)} colorScheme="blue" />
                                  <Box>
                                    <Flex align="center" gap="6px" mb="4px">
                                      <FaFlask size={10} color="#111111" />
                                      <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">{test.test_name}</Text>
                                      <Flex bg={pColors.bg} borderRadius="4px" px="6px" py="2px"><Text fontSize="13px" fontWeight="500" color={pColors.color}>{test.priority || 'Routine'}</Text></Flex>
                                    </Flex>
                                    <HStack spacing="8px" fontSize="13px" color="var(--hx-ink-2)" flexWrap="wrap">
                                      <HStack spacing="3px"><FaRegUserCircle size={10} color="#b0b8c4" /><Text>{test.patient_first_name} {test.patient_last_name}</Text></HStack>
                                      <Text color="#d0d5dd">•</Text>
                                      <HStack spacing="3px"><FiUser size={10} color="var(--hx-placeholder)" /><Text>{calculateAge(test.date_of_birth)}y, {test.gender || 'N/A'}</Text></HStack>
                                      <Text color="#d0d5dd">•</Text>
                                      <HStack spacing="3px"><FaQrcode size={10} color="#b0b8c4" /><Text>UMR: {test.umr_no || 'N/A'}</Text></HStack>
                                      <Text color="#d0d5dd">•</Text>
                                      <HStack spacing="3px"><FaHospital size={10} color="#b0b8c4" /><Text>Visit: {test.visit_id || 'N/A'}</Text></HStack>
                                    </HStack>
                                  </Box>
                                </Flex>

                                <Flex align="center" gap="12px">
                                  <Box textAlign="right">
                                    <Flex bg={sColors.bg} borderRadius="4px" px="6px" py="2px" justifyContent="flex-end"><Text fontSize="13px" fontWeight="500" color={sColors.color}>{test.status}</Text></Flex>
                                    <Text fontSize="13px" color="var(--hx-placeholder)" mt="4px">{formatTimeAgo(test.collection_created_at)}</Text>
                                  </Box>
                                  <Button rightIcon={<FiChevronRight size={12} />} bg="var(--hx-accent)" color="white" size="sm" h="28px" px="12px" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={() => handleSendForResult(test)}>Enter Results</Button>
                                </Flex>
                              </Flex>
                            </Box>
                          );
                        })}
                      </VStack>
                      {filteredTests.length > pageSize && (
                        <PaginationControls currentPage={currentPage} totalPages={Math.ceil(filteredTests.length / pageSize)} onPageChange={setCurrentPage} pageSize={pageSize} onPageSizeChange={setPageSize} totalItems={filteredTests.length} />
                      )}
                    </>
                  )}

                  {selectedTests.length > 0 && (
                    <Box position="sticky" bottom="4" bg="white" border="1px solid #111111" borderRadius="8px" boxShadow="0 4px 12px rgba(26, 115, 232, 0.15)" mt="16px" p="12px">
                      <Flex justify="space-between" align="center">
                        <HStack spacing="8px">
                          <Box bg="#F0EEFE" p="6px" borderRadius="6px"><FiCheckCircle size={14} color="#111111" /></Box>
                          <Box>
                            <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{selectedTests.length} test(s) selected</Text>
                            <Text fontSize="13px" color="var(--hx-muted)">Ready for result entry</Text>
                          </Box>
                        </HStack>
                        <HStack spacing="8px">
                          <Button variant="outline" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" size="sm" h="30px" px="12px" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-surface-2)" }} onClick={() => setSelectedTests([])}>Deselect All</Button>
                          <Button leftIcon={<FiSend size={12} />} bg="var(--hx-accent)" color="white" size="sm" h="30px" px="14px" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={handleBulkSend}>Process Selected</Button>
                        </HStack>
                      </Flex>
                    </Box>
                  )}
                </TabPanel>

                {/* History Results Tab */}
                <TabPanel p="16px">
                  <Flex mb="16px" gap="12px" flexWrap="wrap">
                    <InputGroup size="sm" flex={1}>
                      <InputLeftElement pointerEvents="none"><FiSearch size={12} color="#b0b8c4" /></InputLeftElement>
                      <Input placeholder="Search history by test, patient, or ID..." value={historySearchTerm} onChange={(e) => setHistorySearchTerm(e.target.value)} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _placeholder={{ color: "var(--hx-placeholder)" }} _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                    </InputGroup>
                    <Select size="sm" w="180px" value={historyStatusFilter} onChange={(e) => setHistoryStatusFilter(e.target.value)} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                      <option value="all">All Dates</option><option value="today">Today</option><option value="week">This Week</option><option value="month">This Month</option>
                    </Select>
                    <Button leftIcon={<FiFilter size={12} />} variant="outline" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" size="sm" h="30px" px="12px" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-surface-2)" }} onClick={() => { setHistorySearchTerm(''); setHistoryStatusFilter('all'); }}>Clear Filters</Button>
                  </Flex>

                  {historyLoading ? (
                    <Flex justify="center" align="center" h="200px">
                      <VStack spacing="8px"><Spinner size="lg" color="var(--hx-ink)" /><Text fontSize="13px" color="var(--hx-muted)">Loading history results...</Text></VStack>
                    </Flex>
                  ) : paginatedHistory.length === 0 ? (
                    <Flex justify="center" align="center" h="200px" flexDirection="column">
                      <FaHistory size={24} color="#b0b8c4" />
                      <Text fontSize="13px" color="#6B6B75" fontWeight="500" mt="8px">No results found</Text>
                      <Text fontSize="13px" color="var(--hx-placeholder)">Try adjusting your search or filter criteria</Text>
                    </Flex>
                  ) : (
                    <>
                      <Box overflowX="auto" border="1px solid #EFEFEF" borderRadius="6px">
                        <Table variant="simple" size="sm">
                          <Thead bg="#fafbfc">
                            <Tr>
                              <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Test Details</Th>
                              <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Patient Info</Th>
                              <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">UMR/Visit</Th>
                              <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Entry Details</Th>
                              <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Actions</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {paginatedHistory.map((result) => (
                              <Tr key={result.result_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                                <Td>
                                  <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{result.test_name}</Text>
                                  <Flex bg="var(--hx-accent-soft)" borderRadius="4px" px="6px" py="1px" mt="2px" display="inline-flex"><Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">Order #{result.test_order_id}</Text></Flex>
                                  <Text fontSize="13px" color="var(--hx-placeholder)" mt="2px">Result ID: {result.result_id}</Text>
                                </Td>
                                <Td>
                                  <Text fontSize="13px" color="var(--hx-ink)">{result.patient_first_name} {result.patient_last_name}</Text>
                                  <Text fontSize="13px" color="var(--hx-placeholder)" mt="2px">ID: {result.patient_id}</Text>
                                  <Text fontSize="13px" color="var(--hx-placeholder)">Case: #{result.casesheet_id}</Text>
                                </Td>
                                <Td>
                                  <VStack align="start" spacing="4px">
                                    <Flex bg="var(--hx-accent-soft)" borderRadius="4px" px="6px" py="1px"><Text fontSize="13px" fontWeight="500" color="var(--hx-accent-ink)">UMR: {result.umr_no || 'N/A'}</Text></Flex>
                                    <Flex bg="var(--hx-success-soft)" borderRadius="4px" px="6px" py="1px"><Text fontSize="13px" fontWeight="500" color="var(--hxp-green-ink)">Visit: {result.visit_id || 'N/A'}</Text></Flex>
                                  </VStack>
                                </Td>
                                <Td>
                                  <Text fontSize="13px" color="var(--hx-ink-2)">{formatDateTime(result.result_entry_date)}</Text>
                                  <Text fontSize="13px" color="var(--hx-placeholder)" mt="2px">By: #{result.result_entered_by}</Text>
                                  <Text fontSize="13px" color="var(--hx-placeholder)">{formatTimeAgo(result.created_at)}</Text>
                                </Td>
                                <Td>
                                  <HStack spacing="2px" justify="flex-end">
                                    <Tooltip label="View Test Results" placement="top">
                                      <IconButton icon={<FiEye size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#6B6B75" borderRadius="6px" _hover={{ bg: "#F0EEFE", color: "#111111" }} onClick={() => handleViewDetails(result)} aria-label="View Results" />
                                    </Tooltip>
                                    {result.result_url && (
                                      <Tooltip label="View PDF Report" placement="top">
                                        <IconButton icon={<FiFile size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#6B6B75" borderRadius="6px" _hover={{ bg: "#f0fdf4", color: "#166534" }} onClick={() => handleViewResult(result)} aria-label="View PDF" />
                                      </Tooltip>
                                    )}
                                  </HStack>
                                </Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </Box>
                      {filteredHistory.length > historyPageSize && (
                        <PaginationControls currentPage={historyCurrentPage} totalPages={Math.ceil(filteredHistory.length / historyPageSize)} onPageChange={setHistoryCurrentPage} pageSize={historyPageSize} onPageSizeChange={setHistoryPageSize} totalItems={filteredHistory.length} />
                      )}
                    </>
                  )}
                </TabPanel>
              </TabPanels>
            </Tabs>
          </Box>
        </VStack>
      </Container>

      {/* Test Results Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="md">
        <ModalOverlay bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #EFEFEF" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px">
            <Flex align="center" gap="8px"><FiEye size={14} color="#111111" /><Text fontSize="14px" fontWeight="600" color="#161616">Test Results Details</Text></Flex>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody p="24px" bg="#F1F1F1">
            {selectedResult && (
              <VStack spacing="16px" align="stretch">
                <Box bg="white" p="12px" borderRadius="6px" border="1px solid #EFEFEF">
                  <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="8px">Test Information</Text>
                  <VStack align="start" spacing="4px" fontSize="13px">
                    <Text color="#161616"><strong>Test Name:</strong> {selectedResult.test_name}</Text>
                    <Text color="#5f6b7a"><strong>Order ID:</strong> #{selectedResult.test_order_id}</Text>
                    <Text color="#5f6b7a"><strong>Result ID:</strong> {selectedResult.result_id}</Text>
                  </VStack>
                </Box>

                <Box bg="white" p="12px" borderRadius="6px" border="1px solid #EFEFEF">
                  <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="8px">Patient Information</Text>
                  <VStack align="start" spacing="4px" fontSize="13px">
                    <Text color="#161616"><strong>Patient:</strong> {selectedResult.patient_first_name} {selectedResult.patient_last_name}</Text>
                    <Text color="#5f6b7a"><strong>Patient ID:</strong> {selectedResult.patient_id}</Text>
                    <Text color="#5f6b7a"><strong>Case Sheet:</strong> #{selectedResult.casesheet_id}</Text>
                    {selectedResult.umr_no && <Text color="#5f6b7a"><strong>UMR:</strong> {selectedResult.umr_no}</Text>}
                    {selectedResult.visit_id && <Text color="#5f6b7a"><strong>Visit ID:</strong> {selectedResult.visit_id}</Text>}
                  </VStack>
                </Box>

                <Box bg="white" p="12px" borderRadius="6px" border="1px solid #EFEFEF">
                  <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="8px">Test Results</Text>
                  <VStack align="start" spacing="6px">
                    {Object.entries(selectedResult.result_data || {}).map(([key, value]) => {
                      const valColors = value.result === 'abnormal' ? { bg: '#fef2f2', color: '#B91C1C' } : { bg: '#f0fdf4', color: '#166534' };
                      return (
                        <Flex key={key} width="100%" p="8px" bg="#F1F1F1" borderRadius="4px" border="1px solid #EFEFEF" justify="space-between" align="center">
                          <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">{key}</Text>
                          <Flex bg={valColors.bg} borderRadius="4px" px="6px" py="2px"><Text fontSize="13px" fontWeight="500" color={valColors.color}>{value.value} ({value.result})</Text></Flex>
                        </Flex>
                      );
                    })}
                  </VStack>
                </Box>

                {selectedResult.remarks && (
                  <Box bg="white" p="12px" borderRadius="6px" border="1px solid #EFEFEF">
                    <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="8px">Remarks</Text>
                    <Text fontSize="13px" color="var(--hx-ink-2)">{selectedResult.remarks}</Text>
                  </Box>
                )}

                <Box bg="white" p="12px" borderRadius="6px" border="1px solid #EFEFEF">
                  <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="8px">Entry Details</Text>
                  <VStack align="start" spacing="4px" fontSize="13px">
                    <Text color="#5f6b7a"><strong>Entry Date:</strong> {formatDateTime(selectedResult.result_entry_date)}</Text>
                    <Text color="#5f6b7a"><strong>Entered By:</strong> User #{selectedResult.result_entered_by}</Text>
                    <Text color="#5f6b7a"><strong>Created:</strong> {formatTimeAgo(selectedResult.created_at)}</Text>
                  </VStack>
                </Box>
              </VStack>
            )}
          </ModalBody>
          <ModalFooter bg="white" borderTop="1px solid #EFEFEF">
            <Button variant="ghost" mr="8px" onClick={onClose} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" fontWeight="500" color="var(--hx-ink-2)" _hover={{ bg: "var(--hx-surface-2)" }}>Close</Button>
            {selectedResult?.result_url && (
              <Button leftIcon={<FiFile size={12} />} variant="outline" borderColor="var(--hx-accent)" color="var(--hx-ink)" size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-accent-soft)" }} onClick={() => handleViewResult(selectedResult)}>View PDF Report</Button>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default LabTestListPage;