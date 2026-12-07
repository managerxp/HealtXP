// pages/SurgeryClearance.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  IconButton,
  useToast,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Stack,
  HStack,
  Flex,
  Card,
  CardBody,
  Grid,
  GridItem,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  InputGroup,
  InputLeftElement,
  Tag,
  Tooltip,
  Spinner,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  VStack,
  Wrap,
  WrapItem,
  SimpleGrid,
  Collapse,
  Divider
} from '@chakra-ui/react';
import {
  AddIcon,
  EditIcon,
  DeleteIcon,
  SearchIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CheckCircleIcon,
  WarningIcon,
  TimeIcon,
  RepeatIcon,
  PlusSquareIcon,
} from '@chakra-ui/icons';
import { FaHeartPulse } from "react-icons/fa6";
import axios from 'axios';
import {
  CARD_BOX,
  TH_STYLE,
  SurgeryPageHeader,
} from './surgeryUiTheme';

const API_BASE_URL = import.meta.env.VITE_API_URL;

const SurgeryClearance = () => {
  const [surgeryOrders, setSurgeryOrders] = useState([]);
  const [clearances, setClearances] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingLabResults, setLoadingLabResults] = useState(false);
  const [loadingFitnessRecords, setLoadingFitnessRecords] = useState(false);
  const [expandedRows, setExpandedRows] = useState({});
  const [selectedClearance, setSelectedClearance] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [labResults, setLabResults] = useState([]);
  const [fitnessRecords, setFitnessRecords] = useState([]);
  const [selectedLabResult, setSelectedLabResult] = useState(null);
  const [selectedFitnessRecord, setSelectedFitnessRecord] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    clearance_status: '',
    clearance_type: ''
  });
  
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure();
  const { isOpen: isLabResultsOpen, onOpen: onLabResultsOpen, onClose: onLabResultsClose } = useDisclosure();
  const { isOpen: isFitnessRecordsOpen, onOpen: onFitnessRecordsOpen, onClose: onFitnessRecordsClose } = useDisclosure();
  const cancelRef = React.useRef();
  
  const toast = useToast();

  // Form state
  const [formData, setFormData] = useState({
    order_id: '',
    patient_id: '',
    clearance_type: '',
    ref_id: '',
    clearance_status: 'Pending',
    remarks: '',
    created_by: 1
  });

  // Fetch surgery orders
  const fetchSurgeryOrders = async () => {
    setLoadingOrders(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/surgery-orders`);
      setSurgeryOrders(response.data.data);
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to fetch surgery orders',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingOrders(false);
    }
  };

  // Fetch all clearances
  const fetchClearances = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/surgery-clearance`);
      setClearances(response.data.data);
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to fetch clearances',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch lab test results by casesheet_id
  const fetchLabResults = async (casesheetId) => {
    setLoadingLabResults(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/lab-test-results/caseSheet/${casesheetId}`);
      setLabResults(response.data.data);
      if (response.data.data.length === 0) {
        toast({
          title: 'No Results',
          description: 'No lab test results found for this patient',
          status: 'info',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to fetch lab results',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setLabResults([]);
    } finally {
      setLoadingLabResults(false);
    }
  };

  // Fetch fitness clearance records by surgery_order_id
  const fetchFitnessRecords = async (surgeryOrderId) => {
    setLoadingFitnessRecords(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/fitness-clearance/surgeryOrder/${surgeryOrderId}`);
      setFitnessRecords(response.data.data);
      if (response.data.data.length === 0) {
        toast({
          title: 'No Records',
          description: 'No fitness clearance records found for this surgery order',
          status: 'info',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to fetch fitness records',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setFitnessRecords([]);
    } finally {
      setLoadingFitnessRecords(false);
    }
  };

  useEffect(() => {
    fetchSurgeryOrders();
    fetchClearances();
  }, []);

  // Toggle row expansion
  const toggleRow = (orderId) => {
    setExpandedRows(prev => ({
      ...prev,
      [orderId]: !prev[orderId],
    }));
  };

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Handle clearance type change
  const handleClearanceTypeChange = async (e) => {
    const value = e.target.value;
    setFormData(prev => ({ ...prev, clearance_type: value, ref_id: '' }));
    
    if (value === 'Laboratory' && selectedOrder) {
      const order = selectedOrder;
      if (order && order.casesheet_id) {
        await fetchLabResults(order.casesheet_id);
        onLabResultsOpen();
      } else {
        toast({
          title: 'Info',
          description: 'Casesheet ID not found for this order',
          status: 'info',
          duration: 3000,
          isClosable: true,
        });
      }
    }
    
    if (value === 'Fitness' && selectedOrder) {
      const order = selectedOrder;
      if (order && order.order_id) {
        await fetchFitnessRecords(order.order_id);
        onFitnessRecordsOpen();
      } else {
        toast({
          title: 'Info',
          description: 'Order ID not found',
          status: 'info',
          duration: 3000,
          isClosable: true,
        });
      }
    }
  };

  // Handle lab result selection
  const handleLabResultSelect = (result) => {
    setSelectedLabResult(result);
    setFormData(prev => ({ 
      ...prev, 
      ref_id: result.result_id,
      remarks: prev.remarks || `Selected Lab Result: ${Object.keys(result.result_data).join(', ')}`
    }));
    toast({
      title: 'Lab Result Selected',
      description: `Result ID ${result.result_id} has been linked`,
      status: 'success',
      duration: 2000,
      isClosable: true,
    });
    onLabResultsClose();
  };

  // Handle fitness record selection
  const handleFitnessRecordSelect = (record) => {
    setSelectedFitnessRecord(record);
    setFormData(prev => ({ 
      ...prev, 
      ref_id: record.clearance_id,
      remarks: prev.remarks || `Selected Fitness Clearance: ${record.fitness_status} - ${record.recommendations || 'No recommendations'}`
    }));
    toast({
      title: 'Fitness Record Selected',
      description: `Fitness clearance ID ${record.clearance_id} has been linked`,
      status: 'success',
      duration: 2000,
      isClosable: true,
    });
    onFitnessRecordsClose();
  };

  // Open clearance form for specific order
  const handleAddClearanceForOrder = (order) => {
    setSelectedOrder(order);
    setFormData({
      order_id: order.order_id,
      patient_id: order.patient_id,
      clearance_type: '',
      ref_id: '',
      clearance_status: 'Pending',
      remarks: '',
      created_by: 1
    });
    setSelectedClearance(null);
    setSelectedLabResult(null);
    setSelectedFitnessRecord(null);
    setLabResults([]);
    setFitnessRecords([]);
    onOpen();
  };

  // Create or update clearance
  const handleSubmit = async () => {
    try {
      if (selectedClearance) {
        await axios.put(`${API_BASE_URL}/surgery-clearance/${selectedClearance.clearance_id}`, formData);
        toast({
          title: 'Success',
          description: 'Clearance updated successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
      } else {
        await axios.post(`${API_BASE_URL}/surgery-clearance`, formData);
        toast({
          title: 'Success',
          description: 'Clearance created successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
      }
      onClose();
      resetForm();
      fetchClearances();
      fetchSurgeryOrders();
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Operation failed',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Delete clearance
  const handleDelete = async () => {
    try {
      await axios.delete(`${API_BASE_URL}/surgery-clearance/${selectedClearance.clearance_id}`);
      toast({
        title: 'Success',
        description: 'Clearance deleted successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      onDeleteClose();
      fetchClearances();
      fetchSurgeryOrders();
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to delete',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Update status only
  const handleStatusUpdate = async (id, newStatus) => {
    try {
      await axios.patch(`${API_BASE_URL}/surgery-clearance/${id}/status`, {
        clearance_status: newStatus,
        updated_by: 1
      });
      toast({
        title: 'Success',
        description: `Status updated to ${newStatus}`,
        status: 'success',
        duration: 2000,
        isClosable: true,
      });
      fetchClearances();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to update status',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      order_id: '',
      patient_id: '',
      clearance_type: '',
      ref_id: '',
      clearance_status: 'Pending',
      remarks: '',
      created_by: 1
    });
    setSelectedClearance(null);
    setSelectedOrder(null);
    setSelectedLabResult(null);
    setSelectedFitnessRecord(null);
    setLabResults([]);
    setFitnessRecords([]);
  };

  // Open edit modal
  const handleEdit = (clearance) => {
    setSelectedClearance(clearance);
    setFormData({
      order_id: clearance.order_id,
      patient_id: clearance.patient_id,
      clearance_type: clearance.clearance_type || '',
      ref_id: clearance.ref_id || '',
      clearance_status: clearance.clearance_status,
      remarks: clearance.remarks || '',
      created_by: clearance.created_by
    });
    onOpen();
  };

  // Get clearances for an order
  const getClearancesForOrder = (orderId) => {
    return clearances.filter(c => c.order_id === orderId);
  };

  // Get status badge
  const getStatusBadge = (status) => {
    const statusConfig = {
      'Pending': { color: 'yellow', icon: TimeIcon },
      'Cleared': { color: 'green', icon: CheckCircleIcon },
      'Not Cleared': { color: 'red', icon: WarningIcon }
    };
    const config = statusConfig[status] || statusConfig['Pending'];
    return (
      <Badge colorScheme={config.color} px={2} py={1} borderRadius="full">
        <HStack spacing={1}>
          <config.icon boxSize={3} />
          <Text fontSize="xs">{status}</Text>
        </HStack>
      </Badge>
    );
  };

  // Get fitness status badge
  const getFitnessStatusBadge = (status) => {
    const statusConfig = {
      'Fit': { color: 'green' },
      'Requires Optimization': { color: 'orange' },
      'Not Fit': { color: 'red' }
    };
    const config = statusConfig[status] || { color: 'gray' };
    return <Badge colorScheme={config.color}>{status}</Badge>;
  };

  // Get priority badge
  const getPriorityBadge = (priority) => {
    const priorityConfig = {
      'Routine': { color: 'blue' },
      'Urgent': { color: 'orange' },
      'Emergency': { color: 'red' }
    };
    const config = priorityConfig[priority] || { color: 'gray' };
    return <Badge colorScheme={config.color}>{priority}</Badge>;
  };

  // Get complexity badge
  const getComplexityBadge = (complexity) => {
    const complexityConfig = {
      'Low': { color: 'green' },
      'Medium': { color: 'yellow' },
      'High': { color: 'red' }
    };
    const config = complexityConfig[complexity] || { color: 'gray' };
    return <Badge colorScheme={config.color}>{complexity}</Badge>;
  };

  // Filter and search orders with their clearances
  const filteredOrders = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();
    
    let filtered = surgeryOrders.filter(order => {
      const matchesSearch = search
        ? (order.patient_name || "").toLowerCase().includes(search) ||
          (order.surgery_name || "").toLowerCase().includes(search) ||
          order.order_id.toString().includes(search)
        : true;
      
      return matchesSearch;
    });

    // Apply status filter - check if any clearance matches
    if (filters.clearance_status) {
      filtered = filtered.filter(order => {
        const orderClearances = getClearancesForOrder(order.order_id);
        return orderClearances.some(c => c.clearance_status === filters.clearance_status);
      });
    }

    // Apply type filter
    if (filters.clearance_type) {
      filtered = filtered.filter(order => {
        const orderClearances = getClearancesForOrder(order.order_id);
        return orderClearances.some(c => c.clearance_type === filters.clearance_type);
      });
    }

    return filtered;
  }, [surgeryOrders, clearances, searchTerm, filters]);

  // Statistics
  const stats = {
    total: clearances.length,
    cleared: clearances.filter(c => c.clearance_status === 'Cleared').length,
    pending: clearances.filter(c => c.clearance_status === 'Pending').length,
    notCleared: clearances.filter(c => c.clearance_status === 'Not Cleared').length,
    totalOrders: surgeryOrders.length,
    ordersWithClearance: clearances.length,
    ordersWithoutClearance: surgeryOrders.length - clearances.length
  };

  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        {/* Header */}
        <SurgeryPageHeader
          title="Surgery Clearance Management"
          count={stats.totalOrders}
          subtitle="Manage patient clearances for surgical procedures"
        />

        {/* Statistics Cards */}
        <Grid templateColumns={{ base: "1fr", md: "repeat(4, 1fr)" }} gap="12px">
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Total Surgery Orders</Text>
            <Text fontSize="22px" fontWeight="700" color="#2c3e50" mt={1}>{stats.totalOrders}</Text>
            <Text fontSize="11px" color="#7f8c9b">All surgical procedures</Text>
          </Box>
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Clearance Given</Text>
            <Text fontSize="22px" fontWeight="700" color="#27ae60" mt={1}>{stats.cleared}</Text>
            <Text fontSize="11px" color="#7f8c9b">
              {((stats.cleared / stats.totalOrders) * 100 || 0).toFixed(1)}% cleared
            </Text>
          </Box>
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Pending Clearance</Text>
            <Text fontSize="22px" fontWeight="700" color="#d97706" mt={1}>{stats.pending}</Text>
            <Text fontSize="11px" color="#7f8c9b">Awaiting review</Text>
          </Box>
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Pending Orders</Text>
            <Text fontSize="22px" fontWeight="700" color="#1a73e8" mt={1}>{stats.ordersWithoutClearance}</Text>
            <Text fontSize="11px" color="#7f8c9b">No clearance yet</Text>
          </Box>
        </Grid>

        {/* Filters and Search */}
        <Box {...CARD_BOX} px="14px" py="10px">
          <VStack spacing={3} align="stretch">
            <Flex gap={3} wrap="wrap">
              <InputGroup maxW="300px" size="sm">
                <InputLeftElement pointerEvents="none">
                  <SearchIcon color="#b0b8c4" />
                </InputLeftElement>
                <Input
                  placeholder="Search patient / surgery / order ID"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  borderColor="#e8ecf1"
                  borderRadius="6px"
                  fontSize="13px"
                />
              </InputGroup>
              <Select
                placeholder="All Statuses"
                maxW="180px"
                size="sm"
                borderColor="#e8ecf1"
                borderRadius="6px"
                fontSize="12px"
                value={filters.clearance_status}
                onChange={(e) => setFilters({ ...filters, clearance_status: e.target.value })}
              >
                <option value="Pending">Pending</option>
                <option value="Cleared">Cleared</option>
                <option value="Not Cleared">Not Cleared</option>
              </Select>
              <Select
                placeholder="All Types"
                maxW="180px"
                value={filters.clearance_type}
                onChange={(e) => setFilters({ ...filters, clearance_type: e.target.value })}
              >
                <option value="Medical">Medical</option>
                <option value="Cardiac">Cardiac</option>
                <option value="Respiratory">Respiratory</option>
                <option value="Neurological">Neurological</option>
                <option value="Laboratory">Laboratory</option>
                <option value="Anesthesia">Anesthesia</option>
                <option value="Fitness">Fitness</option>
              </Select>
              {(filters.clearance_status || filters.clearance_type || searchTerm) && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setSearchTerm('');
                    setFilters({ clearance_status: '', clearance_type: '' });
                  }}
                >
                  Clear Filters
                </Button>
              )}
              <Button
                leftIcon={<RepeatIcon />}
                onClick={() => {
                  fetchSurgeryOrders();
                  fetchClearances();
                }}
                variant="outline"
                size="sm"
              >
                Refresh
              </Button>
            </Flex>
            <Divider />
            <Flex gap={4} wrap="wrap" align="center">
              <Badge colorScheme="blue" px={3} py={1} borderRadius="md">
                Total Orders: {stats.totalOrders}
              </Badge>
              <Badge colorScheme="purple" px={3} py={1} borderRadius="md">
                Total Clearances: {stats.total}
              </Badge>
            </Flex>
          </VStack>
        </Box>

        {/* Accordion Style Orders */}
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
          {loadingOrders ? (
            <Flex justify="center" py={10}>
              <Spinner size="lg" />
              <Text ml={3}>Loading orders...</Text>
            </Flex>
          ) : filteredOrders.length === 0 ? (
            <Flex direction="column" align="center" py={10} color="gray.500">
              <Text fontWeight="semibold">No surgery orders found</Text>
              <Text fontSize="sm">Try adjusting filters or create a new order.</Text>
            </Flex>
          ) : (
            <VStack spacing={0} align="stretch">
              {filteredOrders.map((order) => {
                const orderClearances = getClearancesForOrder(order.order_id);
                const isExpanded = expandedRows[order.order_id];
                
                return (
                  <Box 
                    key={order.order_id} 
                    borderBottom="1px" 
                    borderColor="gray.200"
                    _last={{ borderBottom: 0 }}
                  >
                    {/* Accordion Header */}
                    <Flex
                      bg={isExpanded ? "blue.50" : "white"}
                      p={4}
                      justify="space-between"
                      align="center"
                      cursor="pointer"
                      _hover={{ bg: isExpanded ? "blue.50" : "gray.50" }}
                      onClick={() => toggleRow(order.order_id)}
                      transition="all 0.2s"
                    >
                      <HStack spacing={4} flex="1">
                        <IconButton
                          icon={isExpanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
                          size="sm"
                          variant="ghost"
                          aria-label="Toggle details"
                        />
                        <VStack align="start" spacing={1}>
                          <HStack spacing={2}>
                            <Text fontWeight="bold" fontSize="md">
                              {order.patient_name}
                            </Text>
                            <Badge colorScheme="blue">Order #{order.order_id}</Badge>
                            {order.priority && getPriorityBadge(order.priority)}
                          </HStack>
                          <HStack fontSize="sm" color="gray.600" spacing={3}>
                            <Text>
                              <strong>Surgery:</strong> {order.surgery_name}
                            </Text>
                            <Text>•</Text>
                            <Text>
                              <strong>Age:</strong> {order.patient_age} yrs
                            </Text>
                            <Text>•</Text>
                            <Text>
                              <strong>Gender:</strong> {order.patient_gender}
                            </Text>
                          </HStack>
                        </VStack>
                      </HStack>
                      <HStack spacing={6}>
                        <VStack align="end" spacing={0}>
                          <Text fontSize="xs" color="gray.500">Clearances</Text>
                          <Text fontWeight="bold" fontSize="lg">{orderClearances.length}</Text>
                        </VStack>
                        <VStack align="end" spacing={0}>
                          <Text fontSize="xs" color="gray.500">Status</Text>
                          <HStack spacing={1}>
                            {orderClearances.filter(c => c.clearance_status === 'Cleared').length > 0 && (
                              <Badge colorScheme="green" variant="subtle">
                                Cleared ({orderClearances.filter(c => c.clearance_status === 'Cleared').length})
                              </Badge>
                            )}
                            {orderClearances.filter(c => c.clearance_status === 'Pending').length > 0 && (
                              <Badge colorScheme="yellow" variant="subtle">
                                Pending ({orderClearances.filter(c => c.clearance_status === 'Pending').length})
                              </Badge>
                            )}
                          </HStack>
                        </VStack>
                        <Button
                          leftIcon={<PlusSquareIcon />}
                          size="sm"
                          colorScheme="blue"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddClearanceForOrder(order);
                          }}
                        >
                          Add Clearance
                        </Button>
                      </HStack>
                    </Flex>

                    {/* Accordion Content */}
                    <Collapse in={isExpanded} animateOpacity>
                      <Box p={4} bg="gray.50" overflowX="auto">
                        {orderClearances.length === 0 ? (
                          <Text color="gray.500" textAlign="center" py={4}>
                            No clearances recorded for this order
                          </Text>
                        ) : (
                          <Table size="sm" variant="simple">
                            <Thead bg="#fafbfc">
                              <Tr>
                                <Th {...TH_STYLE}>Type</Th>
                                <Th {...TH_STYLE}>Ref ID</Th>
                                <Th {...TH_STYLE}>Status</Th>
                                <Th {...TH_STYLE}>Remarks</Th>
                                <Th {...TH_STYLE}>Created By</Th>
                                <Th {...TH_STYLE}>Date</Th>
                                <Th {...TH_STYLE}>Actions</Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {orderClearances.map((clearance) => (
                                <Tr key={clearance.clearance_id} _hover={{ bg: "white" }}>
                                  <Td>
                                    <Tag size="sm" colorScheme="blue">{clearance.clearance_type || 'N/A'}</Tag>
                                  </Td>
                                  <Td>
                                    {clearance.ref_id ? (
                                      <Tooltip label={clearance.clearance_type === 'Laboratory' ? 'Lab Result ID' : 'Fitness Clearance ID'}>
                                        <Tag size="sm" colorScheme="purple">
                                          {clearance.ref_id}
                                        </Tag>
                                      </Tooltip>
                                    ) : '-'}
                                  </Td>
                                  <Td>{getStatusBadge(clearance.clearance_status)}</Td>
                                  <Td>
                                    <Text fontSize="sm" noOfLines={2} maxW="250px">
                                      {clearance.remarks || '-'}
                                    </Text>
                                  </Td>
                                  <Td>
                                    <Text fontSize="sm">{clearance.created_by || '-'}</Text>
                                  </Td>
                                  <Td>
                                    <Text fontSize="xs" color="gray.600">
                                      {new Date(clearance.created_at).toLocaleDateString()}
                                    </Text>
                                  </Td>
                                  <Td>
                                    <HStack spacing={1}>
                                      <Menu>
                                        <MenuButton
                                          as={IconButton}
                                          icon={<ChevronDownIcon />}
                                          variant="ghost"
                                          size="sm"
                                          aria-label="Status"
                                        />
                                        <MenuList>
                                          <MenuItem onClick={() => handleStatusUpdate(clearance.clearance_id, 'Pending')}>
                                            <TimeIcon mr={2} /> Set Pending
                                          </MenuItem>
                                          <MenuItem onClick={() => handleStatusUpdate(clearance.clearance_id, 'Cleared')}>
                                            <CheckCircleIcon mr={2} color="green.500" /> Set Cleared
                                          </MenuItem>
                                          <MenuItem onClick={() => handleStatusUpdate(clearance.clearance_id, 'Not Cleared')}>
                                            <WarningIcon mr={2} color="red.500" /> Set Not Cleared
                                          </MenuItem>
                                        </MenuList>
                                      </Menu>
                                      <IconButton
                                        icon={<EditIcon />}
                                        size="sm"
                                        variant="ghost"
                                        colorScheme="blue"
                                        onClick={() => handleEdit(clearance)}
                                      />
                                      <IconButton
                                        icon={<DeleteIcon />}
                                        size="sm"
                                        variant="ghost"
                                        colorScheme="red"
                                        onClick={() => {
                                          setSelectedClearance(clearance);
                                          onDeleteOpen();
                                        }}
                                      />
                                    </HStack>
                                  </Td>
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        )}
                      </Box>
                    </Collapse>
                  </Box>
                );
              })}
            </VStack>
          )}
        </Box>
      </VStack>

      {/* Create/Edit Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            {selectedClearance ? 'Edit Surgery Clearance' : selectedOrder ? `Add Clearance for Order #${selectedOrder.order_id}` : 'New Surgery Clearance'}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selectedOrder && (
              <Alert status="info" mb={4} borderRadius="md">
                <AlertIcon />
                <Box flex="1">
                  <AlertTitle fontSize="sm">Order Details</AlertTitle>
                  <AlertDescription fontSize="sm">
                    Patient: {selectedOrder.patient_name} | Surgery: {selectedOrder.surgery_name} | Priority: {selectedOrder.priority}
                    {selectedOrder.casesheet_id && <Text fontSize="xs" mt={1}>Casesheet ID: {selectedOrder.casesheet_id}</Text>}
                  </AlertDescription>
                </Box>
              </Alert>
            )}
            <Stack spacing={4}>
              <Grid templateColumns="1fr 1fr" gap={4}>
                <FormControl isRequired>
                  <FormLabel>Order ID</FormLabel>
                  <Input
                    name="order_id"
                    type="number"
                    value={formData.order_id}
                    onChange={handleInputChange}
                    placeholder="Enter order ID"
                    isReadOnly={!!selectedOrder}
                    bg={selectedOrder ? "gray.50" : "white"}
                  />
                </FormControl>
                <FormControl isRequired>
                  <FormLabel>Patient ID</FormLabel>
                  <Input
                    name="patient_id"
                    type="number"
                    value={formData.patient_id}
                    onChange={handleInputChange}
                    placeholder="Enter patient ID"
                    isReadOnly={!!selectedOrder}
                    bg={selectedOrder ? "gray.50" : "white"}
                  />
                </FormControl>
              </Grid>
              <Grid templateColumns="1fr 1fr" gap={4}>
                <FormControl>
                  <FormLabel>Clearance Type</FormLabel>
                  <Select
                    name="clearance_type"
                    value={formData.clearance_type}
                    onChange={handleClearanceTypeChange}
                    placeholder="Select type"
                  >
                    <option value="Medical">Medical</option>
                    <option value="Cardiac">Cardiac</option>
                    <option value="Respiratory">Respiratory</option>
                    <option value="Neurological">Neurological</option>
                    <option value="Laboratory">Laboratory</option>
                    <option value="Anesthesia">Anesthesia</option>
                    <option value="Fitness">Fitness</option>
                  </Select>
                </FormControl>
                <FormControl>
                  <FormLabel>Reference ID</FormLabel>
                  <Input
                    name="ref_id"
                    type="number"
                    value={formData.ref_id}
                    onChange={handleInputChange}
                    placeholder="Reference ID (auto-filled for lab/fitness results)"
                    isReadOnly={(formData.clearance_type === 'Laboratory' && formData.ref_id) || (formData.clearance_type === 'Fitness' && formData.ref_id)}
                    bg={(formData.clearance_type === 'Laboratory' && formData.ref_id) || (formData.clearance_type === 'Fitness' && formData.ref_id) ? "gray.50" : "white"}
                  />
                  {formData.clearance_type === 'Laboratory' && formData.ref_id && (
                    <Text fontSize="xs" color="green.500" mt={1}>
                      ✓ Lab result linked (ID: {formData.ref_id})
                    </Text>
                  )}
                  {formData.clearance_type === 'Fitness' && formData.ref_id && (
                    <Text fontSize="xs" color="green.500" mt={1}>
                      ✓ Fitness clearance linked (ID: {formData.ref_id})
                    </Text>
                  )}
                </FormControl>
              </Grid>
              <FormControl>
                <FormLabel>Status</FormLabel>
                <Select
                  name="clearance_status"
                  value={formData.clearance_status}
                  onChange={handleInputChange}
                >
                  <option value="Pending">Pending</option>
                  <option value="Cleared">Cleared</option>
                  <option value="Not Cleared">Not Cleared</option>
                </Select>
              </FormControl>
              <FormControl>
                <FormLabel>Remarks</FormLabel>
                <Textarea
                  name="remarks"
                  value={formData.remarks}
                  onChange={handleInputChange}
                  placeholder="Add any remarks or notes..."
                  rows={3}
                />
              </FormControl>
            </Stack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              Cancel
            </Button>
            <Button colorScheme="blue" onClick={handleSubmit}>
              {selectedClearance ? 'Update' : 'Create'} Clearance
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Lab Results Selection Modal */}
      <Modal isOpen={isLabResultsOpen} onClose={onLabResultsClose} size="4xl">
        <ModalOverlay />
        <ModalContent maxW="900px">
          <ModalHeader>
            Select Laboratory Result
            <Text fontSize="sm" fontWeight="normal" color="gray.600" mt={1}>
              Choose a lab result to link with this clearance
            </Text>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {loadingLabResults ? (
              <Flex justify="center" py={10}>
                <Spinner size="xl" />
              </Flex>
            ) : labResults.length === 0 ? (
              <Alert status="warning">
                <AlertIcon />
                No lab results found for this patient
              </Alert>
            ) : (
              <VStack spacing={4} align="stretch">
                {labResults.map((result) => (
                  <Card
                    key={result.result_id}
                    variant="outline"
                    cursor="pointer"
                    onClick={() => handleLabResultSelect(result)}
                    _hover={{ shadow: 'md', borderColor: 'blue.400' }}
                    transition="all 0.2s"
                  >
                    <CardBody>
                      <Flex justify="space-between" align="start">
                        <Box flex="1">
                          <HStack mb={2}>
                            <Tag colorScheme="blue">Result ID: {result.result_id}</Tag>
                            <Tag colorScheme="green">Test ID: {result.test_id}</Tag>
                            <Tag colorScheme="purple">Casesheet: {result.casesheet_id}</Tag>
                          </HStack>
                          <Text fontSize="sm" color="gray.600" mb={2}>
                            Entered on: {new Date(result.result_entry_date).toLocaleString()}
                          </Text>
                          <Box bg="gray.50" p={3} borderRadius="md">
                            <Text fontWeight="bold" mb={2}>Test Results:</Text>
                            <Grid templateColumns="repeat(2, 1fr)" gap={2}>
                              {Object.entries(result.result_data).map(([testName, testData]) => (
                                <Box key={testName}>
                                  <Text fontSize="sm" fontWeight="semibold">{testName}:</Text>
                                  <HStack>
                                    <Text fontSize="sm">Value: {testData.value}</Text>
                                    <Badge colorScheme={testData.result === 'normal' ? 'green' : testData.result === 'abnormal' ? 'red' : 'yellow'}>
                                      {testData.result}
                                    </Badge>
                                  </HStack>
                                </Box>
                              ))}
                            </Grid>
                          </Box>
                          {result.remarks && (
                            <Text fontSize="sm" color="gray.500" mt={2}>
                              Remarks: {result.remarks}
                            </Text>
                          )}
                        </Box>
                        <Button
                          colorScheme="blue"
                          size="sm"
                          leftIcon={<AddIcon />}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleLabResultSelect(result);
                          }}
                        >
                          Select
                        </Button>
                      </Flex>
                    </CardBody>
                  </Card>
                ))}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <Button onClick={onLabResultsClose}>Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Fitness Records Selection Modal */}
      <Modal isOpen={isFitnessRecordsOpen} onClose={onFitnessRecordsClose} size="4xl">
        <ModalOverlay />
        <ModalContent maxW="1000px">
          <ModalHeader>
            Select Fitness Clearance Record
            <Text fontSize="sm" fontWeight="normal" color="gray.600" mt={1}>
              Choose a fitness clearance record to link with this surgery clearance
            </Text>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {loadingFitnessRecords ? (
              <Flex justify="center" py={10}>
                <Spinner size="xl" />
              </Flex>
            ) : fitnessRecords.length === 0 ? (
              <Alert status="warning">
                <AlertIcon />
                No fitness clearance records found for this surgery order
              </Alert>
            ) : (
              <VStack spacing={4} align="stretch">
                {fitnessRecords.map((record) => (
                  <Card
                    key={record.clearance_id}
                    variant="outline"
                    cursor="pointer"
                    onClick={() => handleFitnessRecordSelect(record)}
                    _hover={{ shadow: 'md', borderColor: 'blue.400' }}
                    transition="all 0.2s"
                  >
                    <CardBody>
                      <Flex justify="space-between" align="start">
                        <Box flex="1">
                          <HStack mb={3} wrap="wrap" spacing={2}>
                            <Tag colorScheme="blue" size="lg">Clearance ID: {record.clearance_id}</Tag>
                            <Tag colorScheme="purple">Surgery Order: {record.surgery_order_id}</Tag>
                            <Tag colorScheme="green">Patient ID: {record.patient_id}</Tag>
                          </HStack>
                          
                          <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4} mb={3}>
                            <Box>
                              <Text fontSize="sm" fontWeight="bold" color="gray.600">Vitals</Text>
                              <SimpleGrid columns={2} spacing={1} mt={1}>
                                <Text fontSize="sm">Height: {record.height_cm} cm</Text>
                                <Text fontSize="sm">Weight: {record.weight_kg} kg</Text>
                                <Text fontSize="sm">BMI: {record.bmi}</Text>
                                <Text fontSize="sm">BP: {record.blood_pressure}</Text>
                                <Text fontSize="sm">HR: {record.heart_rate} bpm</Text>
                                <Text fontSize="sm">RR: {record.respiratory_rate}</Text>
                                <Text fontSize="sm">Temp: {record.temperature}°C</Text>
                                <Text fontSize="sm">SpO2: {record.spo2}%</Text>
                              </SimpleGrid>
                            </Box>
                            
                            <Box>
                              <Text fontSize="sm" fontWeight="bold" color="gray.600">Medical Conditions</Text>
                              <VStack align="start" spacing={1} mt={1}>
                                <HStack>
                                  <Badge colorScheme={record.dibetic_status ? "red" : "green"}>
                                    Diabetes: {record.dibetic_status ? "Yes" : "No"}
                                  </Badge>
                                  <Badge colorScheme={record.hypertension_status ? "red" : "green"}>
                                    Hypertension: {record.hypertension_status ? "Yes" : "No"}
                                  </Badge>
                                </HStack>
                                <HStack>
                                  <Badge colorScheme={record.cardiac_issues ? "red" : "green"}>
                                    Cardiac: {record.cardiac_issues ? "Yes" : "No"}
                                  </Badge>
                                  <Badge colorScheme={record.pulmonary_issues ? "red" : "green"}>
                                    Pulmonary: {record.pulmonary_issues ? "Yes" : "No"}
                                  </Badge>
                                </HStack>
                                <HStack>
                                  <Badge colorScheme={record.renal_issues ? "red" : "green"}>
                                    Renal: {record.renal_issues ? "Yes" : "No"}
                                  </Badge>
                                  <Badge colorScheme={record.hepatic_issues ? "red" : "green"}>
                                    Hepatic: {record.hepatic_issues ? "Yes" : "No"}
                                  </Badge>
                                </HStack>
                                {record.blood_sugar_level && (
                                  <Text fontSize="sm">Blood Sugar: {record.blood_sugar_level} mg/dL</Text>
                                )}
                              </VStack>
                            </Box>
                          </Grid>
                          
                          {record.other_comorbidities && record.other_comorbidities.length > 0 && (
                            <Box mb={3}>
                              <Text fontSize="sm" fontWeight="bold" color="gray.600">Other Comorbidities:</Text>
                              <Wrap mt={1}>
                                {record.other_comorbidities.map((comorbidity, idx) => (
                                  <WrapItem key={idx}>
                                    <Tooltip label={comorbidity.notes}>
                                      <Tag colorScheme="orange" size="sm">
                                        {comorbidity.name}
                                      </Tag>
                                    </Tooltip>
                                  </WrapItem>
                                ))}
                              </Wrap>
                            </Box>
                          )}
                          
                          {record.prevoius_surgeries && record.prevoius_surgeries.length > 0 && (
                            <Box mb={3}>
                              <Text fontSize="sm" fontWeight="bold" color="gray.600">Previous Surgeries:</Text>
                              <VStack align="start" spacing={1} mt={1}>
                                {record.prevoius_surgeries.map((surgery, idx) => (
                                  <Box key={idx} fontSize="sm">
                                    <Text>{surgery.surgery_name} ({surgery.surgery_date}) at {surgery.hospital_name}</Text>
                                    {surgery.surgery_details && (
                                      <Text fontSize="xs" color="gray.500">Details: {surgery.surgery_details}</Text>
                                    )}
                                  </Box>
                                ))}
                              </VStack>
                            </Box>
                          )}
                          
                          <Box bg="gray.50" p={3} borderRadius="md" mt={2}>
                            <HStack justify="space-between" mb={2}>
                              <Text fontWeight="bold" fontSize="sm">Fitness Status:</Text>
                              {getFitnessStatusBadge(record.fitness_status)}
                            </HStack>
                            {record.recommendations && (
                              <Text fontSize="sm" mt={2}>
                                <strong>Recommendations:</strong> {record.recommendations}
                              </Text>
                            )}
                          </Box>
                          
                          <Text fontSize="xs" color="gray.500" mt={2}>
                            Created: {new Date(record.created_at).toLocaleString()}
                          </Text>
                        </Box>
                        <Button
                          colorScheme="blue"
                          size="sm"
                          leftIcon={<FaHeartPulse />}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleFitnessRecordSelect(record);
                          }}
                          ml={4}
                        >
                          Select
                        </Button>
                      </Flex>
                    </CardBody>
                  </Card>
                ))}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <Button onClick={onFitnessRecordsClose}>Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Delete Clearance
            </AlertDialogHeader>
            <AlertDialogBody>
              Are you sure you want to delete this clearance? This action cannot be undone.
            </AlertDialogBody>
            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onDeleteClose}>
                Cancel
              </Button>
              <Button colorScheme="red" onClick={handleDelete} ml={3}>
                Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
};

export default SurgeryClearance;