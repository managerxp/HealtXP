import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  VStack,
  HStack,
  Card,
  CardBody,
  Badge,
  Button,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  useToast,
  Spinner,
  Flex,
  Tooltip,
  Alert,
  AlertIcon,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Avatar,
  Icon,
  useColorModeValue,
  Drawer,
  DrawerBody,
  DrawerHeader,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  SimpleGrid,
  Divider,
  FormControl,
  FormLabel,
  Textarea,
  Radio,
  RadioGroup,
  Stack,
  Checkbox,
  ButtonGroup,
  Center,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow,
} from '@chakra-ui/react';
import {
  CalendarIcon,
  TimeIcon,
  ViewIcon,
  SearchIcon,
  RepeatIcon,
  InfoIcon,
  AddIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  CheckIcon,
} from '@chakra-ui/icons';
import { useNavigate } from 'react-router-dom';
import { FaProcedures, FaUserMd, FaHospitalUser, FaChartLine, FaHeartbeat, FaHospitalAlt, FaCheckCircle, FaClock, FaUserCheck } from 'react-icons/fa';
import {
  CARD_BOX,
  TH_STYLE,
  BTN_OUTLINE,
  SurgeryPageHeader,
} from './surgeryUiTheme';

const BaseUrl = import.meta.env.VITE_API_URL;

const ScheduledSurgeryOrders = () => {
  const [orders, setOrders] = useState([]);
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [fitnessClearances, setFitnessClearances] = useState([]);
  const [filteredFitnessClearances, setFilteredFitnessClearances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingFitness, setLoadingFitness] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [fitnessSearchTerm, setFitnessSearchTerm] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [complexityFilter, setComplexityFilter] = useState('all');
  const [fitnessStatusFilter, setFitnessStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedFitnessRecord, setSelectedFitnessRecord] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [fitnessCurrentPage, setFitnessCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [activeTab, setActiveTab] = useState(0);
  const [fitnessData, setFitnessData] = useState({
    height_cm: '',
    weight_kg: '',
    bmi: '',
    blood_pressure: '',
    heart_rate: '',
    respiratory_rate: '',
    temperature: '',
    spo2: '',
    dibetic_status: false,
    hypertension_status: false,
    cardiac_issues: false,
    pulmonary_issues: false,
    renal_issues: false,
    hepatic_issues: false,
    other_comorbidities: [],
    blood_sugar_level: '',
    previous_surgeries: [],
    fitness_status: 'Requires Optimization',
    recommendations: ''
  });
  const [newComorbidity, setNewComorbidity] = useState({ name: '', notes: '' });
  const [newSurgery, setNewSurgery] = useState({ surgery_name: '', surgery_date: '', surgery_details: '', hospital_name: '' });

  const toast = useToast();
  const navigate = useNavigate();
  const { isOpen: isDrawerOpen, onOpen: onDrawerOpen, onClose: onDrawerClose } = useDisclosure();
  const { isOpen: isFitnessDrawerOpen, onOpen: onFitnessDrawerOpen, onClose: onFitnessDrawerClose } = useDisclosure();
  const { isOpen: isFitnessModalOpen, onOpen: onFitnessModalOpen, onClose: onFitnessModalClose } = useDisclosure();
  const [selectedPatient, setSelectedPatient] = useState(null);

  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const hoverBg = useColorModeValue('gray.50', 'gray.700');

  useEffect(() => {
    fetchScheduledOrders();
    fetchFitnessClearances();
  }, []);

  useEffect(() => {
    filterOrders();
  }, [searchTerm, priorityFilter, complexityFilter, orders]);

  useEffect(() => {
    filterFitnessClearances();
  }, [fitnessSearchTerm, fitnessStatusFilter, fitnessClearances]);

  // Calculate BMI when height or weight changes
  useEffect(() => {
    if (fitnessData.height_cm && fitnessData.weight_kg) {
      const heightInMeters = fitnessData.height_cm / 100;
      const bmiValue = (fitnessData.weight_kg / (heightInMeters * heightInMeters)).toFixed(1);
      setFitnessData(prev => ({ ...prev, bmi: bmiValue }));
    }
  }, [fitnessData.height_cm, fitnessData.weight_kg]);

  const fetchScheduledOrders = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/surgery-orders/scheduled`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch scheduled orders');
      
      const data = await response.json();
      if (data.success) {
        setOrders(data.data);
        setFilteredOrders(data.data);
      }
    } catch (error) {
      console.error('Error fetching scheduled orders:', error);
      toast({
        title: 'Error',
        description: 'Failed to load scheduled surgery orders',
        status: 'error',
        duration: 5000,
        isClosable: true,
        position: 'top-right',
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchFitnessClearances = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/fitness-clearance`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch fitness clearances');
      
      const data = await response.json();
      if (data.success) {
        setFitnessClearances(data.data);
        setFilteredFitnessClearances(data.data);
      }
    } catch (error) {
      console.error('Error fetching fitness clearances:', error);
      toast({
        title: 'Error',
        description: 'Failed to load fitness clearances',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    }
  };

  const filterOrders = () => {
    let filtered = orders;
    
    if (searchTerm) {
      filtered = filtered.filter(order => 
        order.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.surgery_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.order_id.toString().includes(searchTerm) ||
        (order.patient_id && order.patient_id.toString().includes(searchTerm))
      );
    }
    
    if (priorityFilter !== 'all') {
      filtered = filtered.filter(order => order.priority === priorityFilter);
    }
    
    if (complexityFilter !== 'all') {
      filtered = filtered.filter(order => order.complexity_level === complexityFilter);
    }
    
    setFilteredOrders(filtered);
    setCurrentPage(1);
  };

  const filterFitnessClearances = () => {
    let filtered = fitnessClearances;
    
    if (fitnessSearchTerm) {
      filtered = filtered.filter(record => 
        record.patient_first_name?.toLowerCase().includes(fitnessSearchTerm.toLowerCase()) ||
        record.patient_last_name?.toLowerCase().includes(fitnessSearchTerm.toLowerCase()) ||
        record.clearance_id.toString().includes(fitnessSearchTerm) ||
        (record.patient_id && record.patient_id.toString().includes(fitnessSearchTerm))
      );
    }
    
    if (fitnessStatusFilter !== 'all') {
      filtered = filtered.filter(record => record.fitness_status === fitnessStatusFilter);
    }
    
    setFilteredFitnessClearances(filtered);
    setFitnessCurrentPage(1);
  };

  const getPriorityColor = (priority) => {
    const colors = {
      'Routine': 'green',
      'Urgent': 'orange',
      'Emergency': 'red'
    };
    return colors[priority] || 'gray';
  };

  const getComplexityColor = (complexity) => {
    const colors = {
      'Low': 'green',
      'Medium': 'orange',
      'High': 'red'
    };
    return colors[complexity] || 'gray';
  };

  const getFitnessStatusColor = (status) => {
    const colors = {
      'Fit': 'green',
      'Unfit': 'red',
      'Requires Optimization': 'orange'
    };
    return colors[status] || 'gray';
  };

  const getFitnessStatusIcon = (status) => {
    switch(status) {
      case 'Fit': return <FaCheckCircle />;
      case 'Unfit': return <CloseIcon />;
      default: return <FaClock />;
    }
  };

  const handleViewDetails = (order) => {
    setSelectedOrder(order);
    onDrawerOpen();
  };

  const handleViewFitnessDetails = (record) => {
    setSelectedFitnessRecord(record);
    onFitnessDrawerOpen();
  };

  const handleFitnessClearance = async (order) => {
    setSelectedPatient({
      id: order.patient_id,
      name: order.patient_name,
      age: order.patient_age,
      gender: order.patient_gender,
      surgery_id: order.surgery_id,
      casheet_id: order.casesheet_id,
      order_id: order.order_id
    });
    
    await fetchExistingFitnessData(order.patient_id);
    onFitnessModalOpen();
  };

  const fetchExistingFitnessData = async (patientId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/fitness-clearance/patient/${patientId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success && data.data.length > 0) {
          const latestData = data.data[0];
          setFitnessData({
            height_cm: latestData.height_cm || '',
            weight_kg: latestData.weight_kg || '',
            bmi: latestData.bmi || '',
            blood_pressure: latestData.blood_pressure || '',
            heart_rate: latestData.heart_rate || '',
            respiratory_rate: latestData.respiratory_rate || '',
            temperature: latestData.temperature || '',
            spo2: latestData.spo2 || '',
            dibetic_status: latestData.dibetic_status || false,
            hypertension_status: latestData.hypertension_status || false,
            cardiac_issues: latestData.cardiac_issues || false,
            pulmonary_issues: latestData.pulmonary_issues || false,
            renal_issues: latestData.renal_issues || false,
            hepatic_issues: latestData.hepatic_issues || false,
            other_comorbidities: latestData.other_comorbidities || [],
            blood_sugar_level: latestData.blood_sugar_level || '',
            previous_surgeries: latestData.prevoius_surgeries || [],
            fitness_status: latestData.fitness_status || 'Requires Optimization',
            recommendations: latestData.recommendations || ''
          });
        }
      }
    } catch (error) {
      console.error('Error fetching fitness data:', error);
    }
  };

  const handleFitnessInputChange = (field, value) => {
    setFitnessData(prev => ({ ...prev, [field]: value }));
  };

  const calculateAutoBMI = () => {
    if (fitnessData.height_cm && fitnessData.weight_kg) {
      const heightInMeters = fitnessData.height_cm / 100;
      const bmiValue = (fitnessData.weight_kg / (heightInMeters * heightInMeters)).toFixed(1);
      setFitnessData(prev => ({ ...prev, bmi: bmiValue }));
      toast({
        title: 'BMI Calculated',
        description: `BMI: ${bmiValue}`,
        status: 'info',
        duration: 2000,
        isClosable: true,
      });
    } else {
      toast({
        title: 'Missing Data',
        description: 'Please enter both height and weight to calculate BMI',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleAddComorbidity = () => {
    if (!newComorbidity.name.trim()) {
      toast({
        title: 'Error',
        description: 'Please enter comorbidity name',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setFitnessData(prev => ({
      ...prev,
      other_comorbidities: [...prev.other_comorbidities, { ...newComorbidity, id: Date.now() }]
    }));
    setNewComorbidity({ name: '', notes: '' });
    
    toast({
      title: 'Added',
      description: 'Comorbidity added successfully',
      status: 'success',
      duration: 2000,
      isClosable: true,
    });
  };

  const handleRemoveComorbidity = (id) => {
    setFitnessData(prev => ({
      ...prev,
      other_comorbidities: prev.other_comorbidities.filter(item => item.id !== id)
    }));
  };

  const handleAddSurgery = () => {
    if (!newSurgery.surgery_name.trim()) {
      toast({
        title: 'Error',
        description: 'Please enter surgery name',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!newSurgery.surgery_date) {
      toast({
        title: 'Error',
        description: 'Please select surgery date',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setFitnessData(prev => ({
      ...prev,
      previous_surgeries: [...prev.previous_surgeries, { ...newSurgery, id: Date.now() }]
    }));
    setNewSurgery({ surgery_name: '', surgery_date: '', surgery_details: '', hospital_name: '' });
    
    toast({
      title: 'Added',
      description: 'Previous surgery added successfully',
      status: 'success',
      duration: 2000,
      isClosable: true,
    });
  };

  const handleRemoveSurgery = (id) => {
    setFitnessData(prev => ({
      ...prev,
      previous_surgeries: prev.previous_surgeries.filter(item => item.id !== id)
    }));
  };

  const submitFitnessClearance = async () => {
    if (!selectedPatient) {
      toast({
        title: 'Error',
        description: 'Patient information missing',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setLoadingFitness(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/fitness-clearance`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          patient_id: selectedPatient.id,
          casheet_id: selectedPatient.casheet_id,
          surgery_id: selectedPatient.surgery_id,
          surgery_order_id: selectedPatient.order_id,
          ...fitnessData,
          created_by: localStorage.getItem('employeeId')
        })
      });

      if (!response.ok) throw new Error('Failed to submit fitness clearance');
      
      const data = await response.json();
      if (data.success) {
        toast({
          title: 'Success',
          description: `Fitness clearance submitted successfully. Status: ${fitnessData.fitness_status}`,
          status: 'success',
          duration: 5000,
          isClosable: true,
          position: 'top-right',
        });
        onFitnessModalClose();
        resetFitnessForm();
        fetchFitnessClearances(); // Refresh the fitness clearances list
      }
    } catch (error) {
      console.error('Error submitting fitness clearance:', error);
      toast({
        title: 'Error',
        description: 'Failed to submit fitness clearance',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoadingFitness(false);
    }
  };

  const resetFitnessForm = () => {
    setFitnessData({
      height_cm: '',
      weight_kg: '',
      bmi: '',
      blood_pressure: '',
      heart_rate: '',
      respiratory_rate: '',
      temperature: '',
      spo2: '',
      dibetic_status: false,
      hypertension_status: false,
      cardiac_issues: false,
      pulmonary_issues: false,
      renal_issues: false,
      hepatic_issues: false,
      other_comorbidities: [],
      blood_sugar_level: '',
      previous_surgeries: [],
      fitness_status: 'Requires Optimization',
      recommendations: ''
    });
  };

  const handleRefresh = () => {
    fetchScheduledOrders();
    fetchFitnessClearances();
    setSearchTerm('');
    setPriorityFilter('all');
    setComplexityFilter('all');
    setFitnessSearchTerm('');
    setFitnessStatusFilter('all');
  };

  const clearFilters = () => {
    setSearchTerm('');
    setPriorityFilter('all');
    setComplexityFilter('all');
  };

  const clearFitnessFilters = () => {
    setFitnessSearchTerm('');
    setFitnessStatusFilter('all');
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const formatDateTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Pagination for orders
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredOrders.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);

  // Pagination for fitness clearances
  const fitnessIndexOfLastItem = fitnessCurrentPage * itemsPerPage;
  const fitnessIndexOfFirstItem = fitnessIndexOfLastItem - itemsPerPage;
  const currentFitnessItems = filteredFitnessClearances.slice(fitnessIndexOfFirstItem, fitnessIndexOfLastItem);
  const fitnessTotalPages = Math.ceil(filteredFitnessClearances.length / itemsPerPage);

  const stats = {
    total: fitnessClearances.length,
    fit: fitnessClearances.filter(f => f.fitness_status === 'Fit').length,
    unfit: fitnessClearances.filter(f => f.fitness_status === 'Unfit').length,
    requiresOptimization: fitnessClearances.filter(f => f.fitness_status === 'Requires Optimization').length,
  };

  if (loading) {
    return (
      <Box minH="100vh" bg="gray.50">
        <Center h="100vh">
          <VStack spacing={4}>
            <Spinner size="xl" color="red.500" thickness="4px" />
            <Text fontSize="lg" color="gray.600">Loading...</Text>
          </VStack>
        </Center>
      </Box>
    );
  }

  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        {/* Header Section */}
        <SurgeryPageHeader
          title="Surgery Fitness Management"
          count={filteredOrders.length}
          subtitle="Manage scheduled surgeries and fitness clearances"
          rightContent={
            <Button
              leftIcon={<RepeatIcon boxSize={3} />}
              onClick={handleRefresh}
              {...BTN_OUTLINE}
            >
              Refresh
            </Button>
          }
        />

        {/* Tabs */}
        <Tabs variant="enclosed" colorScheme="blue" onChange={(index) => setActiveTab(index)}>
          <TabList mb="12px" bg="#fafbfc" p={1} borderRadius="8px" border="1px solid #e8ecf1">
            <Tab fontSize="13px" fontWeight="600" _selected={{ bg: '#1a73e8', color: 'white' }}>
              <HStack spacing={2}>
                <FaProcedures />
                <Text>Scheduled Surgeries</Text>
                <Badge ml={1} bg="#e8f0fe" color="#1a73e8" borderRadius="full" fontSize="10px">
                  {filteredOrders.length}
                </Badge>
              </HStack>
            </Tab>
            <Tab fontSize="13px" fontWeight="600" _selected={{ bg: '#1a73e8', color: 'white' }}>
              <HStack spacing={2}>
                <FaUserCheck />
                <Text>Fitness Clearances</Text>
                <Badge ml={1} bg="#e8f5ee" color="#27ae60" borderRadius="full" fontSize="10px">
                  {fitnessClearances.length}
                </Badge>
              </HStack>
            </Tab>
          </TabList>

          <TabPanels>
            {/* Tab 1: Scheduled Surgeries */}
            <TabPanel p={0}>
              <Card {...CARD_BOX} overflow="hidden">
                {/* Filter Bar */}
                <Box p="14px" borderBottom="1px solid #e8ecf1" bg="white">
                  <Flex direction={{ base: 'column', md: 'row' }} gap={3} align="flex-end">
                    <Box flex={2}>
                      <Text fontSize="11px" fontWeight="600" mb={1} color="#7f8c9b" textTransform="uppercase">Search</Text>
                      <InputGroup size="sm">
                        <InputLeftElement pointerEvents="none">
                          <SearchIcon color="#b0b8c4" />
                        </InputLeftElement>
                        <Input
                          placeholder="Search by patient, surgery, or order ID..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          borderRadius="6px"
                          borderColor="#e8ecf1"
                          bg="white"
                        />
                      </InputGroup>
                    </Box>

                    <Box flex={1}>
                      <Text fontSize="11px" fontWeight="600" mb={1} color="#7f8c9b" textTransform="uppercase">Priority</Text>
                      <Select
                        size="sm"
                        value={priorityFilter}
                        onChange={(e) => setPriorityFilter(e.target.value)}
                        borderRadius="6px"
                        borderColor="#e8ecf1"
                        bg="white"
                      >
                        <option value="all">All Priorities</option>
                        <option value="Routine">Routine</option>
                        <option value="Urgent">Urgent</option>
                        <option value="Emergency">Emergency</option>
                      </Select>
                    </Box>

                    <Box flex={1}>
                      <Text fontSize="sm" fontWeight="semibold" mb={2} color="gray.600">Complexity</Text>
                      <Select
                        value={complexityFilter}
                        onChange={(e) => setComplexityFilter(e.target.value)}
                        borderRadius="lg"
                        bg="white"
                      >
                        <option value="all">All Complexities</option>
                        <option value="Low">Low Risk</option>
                        <option value="Medium">Medium Risk</option>
                        <option value="High">High Risk</option>
                      </Select>
                    </Box>

                    <Box>
                      <Button
                        leftIcon={<CloseIcon />}
                        onClick={clearFilters}
                        variant="ghost"
                        colorScheme="red"
                        size="md"
                        isDisabled={!searchTerm && priorityFilter === 'all' && complexityFilter === 'all'}
                      >
                        Clear
                      </Button>
                    </Box>
                  </Flex>
                </Box>

                {/* Orders Table */}
                <Box overflow="auto">
                  <Table variant="simple" size="sm">
                    <Thead bg="#fafbfc">
                      <Tr>
                        <Th {...TH_STYLE} width="80px">Order ID</Th>
                        <Th {...TH_STYLE}>Patient Details</Th>
                        <Th {...TH_STYLE}>Surgery Procedure</Th>
                        <Th {...TH_STYLE} width="100px">Priority</Th>
                        <Th {...TH_STYLE} width="100px">Complexity</Th>
                        <Th {...TH_STYLE} width="100px">Admission</Th>
                        <Th {...TH_STYLE} width="150px">Ordered On</Th>
                        <Th {...TH_STYLE} width="140px">Actions</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {currentItems.length === 0 ? (
                        <Tr>
                          <Td colSpan={8} textAlign="center" py={12}>
                            <VStack spacing={3}>
                              <InfoIcon boxSize={12} color="gray.300" />
                              <Text fontSize="lg" color="gray.500" fontWeight="medium">
                                No scheduled surgery orders found
                              </Text>
                              <Button colorScheme="red" size="sm" onClick={clearFilters} mt={2}>
                                Clear Filters
                              </Button>
                            </VStack>
                          </Td>
                        </Tr>
                      ) : (
                        currentItems.map((order) => (
                          <Tr key={order.order_id} _hover={{ bg: hoverBg }}>
                            <Td>
                              <Badge colorScheme="blue" fontSize="sm" fontWeight="bold" borderRadius="full" px={3}>
                                #{order.order_id}
                              </Badge>
                            </Td>
                            <Td>
                              <HStack spacing={3}>
                                <Avatar size="sm" name={order.patient_name} bg="red.500" />
                                <Box>
                                  <Text fontWeight="semibold" fontSize="sm">{order.patient_name}</Text>
                                  <Text fontSize="xs" color="gray.500">
                                    Age: {order.patient_age} • {order.patient_gender}
                                  </Text>
                                  <Text fontSize="xs" color="gray.400">
                                    Patient ID: {order.patient_id}
                                  </Text>
                                </Box>
                              </HStack>
                            </Td>
                            <Td>
                              <VStack align="start" spacing={1}>
                                <Text fontWeight="medium" fontSize="sm">{order.surgery_name}</Text>
                                <Text fontSize="xs" color="gray.500">
                                  Surgery ID: {order.surgery_id}
                                </Text>
                              </VStack>
                            </Td>
                            <Td>
                              <Badge
                                colorScheme={getPriorityColor(order.priority)}
                                borderRadius="full"
                                px={3}
                                py={1}
                                fontSize="xs"
                                textTransform="capitalize"
                              >
                                {order.priority}
                              </Badge>
                            </Td>
                            <Td>
                              <Badge
                                colorScheme={getComplexityColor(order.complexity_level)}
                                borderRadius="full"
                                px={3}
                                py={1}
                                fontSize="xs"
                                textTransform="capitalize"
                              >
                                {order.complexity_level} Risk
                              </Badge>
                            </Td>
                            <Td>
                              <Badge
                                colorScheme={order.is_admission_required ? 'red' : 'gray'}
                                borderRadius="full"
                                px={3}
                                py={1}
                                fontSize="xs"
                              >
                                {order.is_admission_required ? 'Required' : 'Not Required'}
                              </Badge>
                            </Td>
                            <Td>
                              <VStack align="start" spacing={0}>
                                <HStack spacing={1}>
                                  <CalendarIcon boxSize={3} color="gray.500" />
                                  <Text fontSize="xs">{formatDate(order.created_at)}</Text>
                                </HStack>
                                <HStack spacing={1}>
                                  <TimeIcon boxSize={3} color="gray.500" />
                                  <Text fontSize="xs" color="gray.500">{formatDate(order.created_at)}</Text>
                                </HStack>
                              </VStack>
                            </Td>
                            <Td>
                              <ButtonGroup size="sm" spacing={2}>
                                <Tooltip label="View Details">
                                  <IconButton
                                    icon={<ViewIcon />}
                                    onClick={() => handleViewDetails(order)}
                                    colorScheme="blue"
                                    variant="ghost"
                                    aria-label="View Details"
                                  />
                                </Tooltip>
                                <Tooltip label="Fitness Clearance">
                                  <Button
                                    leftIcon={<FaHeartbeat />}
                                    onClick={() => handleFitnessClearance(order)}
                                    colorScheme="green"
                                    size="sm"
                                    variant="solid"
                                  >
                                    Fitness
                                  </Button>
                                </Tooltip>
                              </ButtonGroup>
                            </Td>
                          </Tr>
                        ))
                      )}
                    </Tbody>
                  </Table>
                </Box>

                {/* Pagination */}
                {filteredOrders.length > 0 && (
                  <Flex justify="space-between" align="center" p={4} borderTop="1px" borderColor={borderColor}>
                    <Text fontSize="sm" color="gray.500">
                      Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, filteredOrders.length)} of {filteredOrders.length} orders
                    </Text>
                    <HStack spacing={2}>
                      <Button
                        size="sm"
                        onClick={() => setCurrentPage(currentPage - 1)}
                        isDisabled={currentPage === 1}
                        leftIcon={<ChevronLeftIcon />}
                        variant="outline"
                      >
                        Previous
                      </Button>
                      <ButtonGroup spacing={1}>
                        {[...Array(totalPages)].map((_, i) => (
                          <Button
                            key={i}
                            size="sm"
                            onClick={() => setCurrentPage(i + 1)}
                            colorScheme={currentPage === i + 1 ? 'red' : 'gray'}
                            variant={currentPage === i + 1 ? 'solid' : 'outline'}
                          >
                            {i + 1}
                          </Button>
                        ))}
                      </ButtonGroup>
                      <Button
                        size="sm"
                        onClick={() => setCurrentPage(currentPage + 1)}
                        isDisabled={currentPage === totalPages}
                        rightIcon={<ChevronRightIcon />}
                        variant="outline"
                      >
                        Next
                      </Button>
                    </HStack>
                  </Flex>
                )}
              </Card>
            </TabPanel>

            {/* Tab 2: Fitness Clearances */}
            <TabPanel p={0}>
              <VStack align="stretch" spacing={4}>
                {/* Statistics Cards */}
                <SimpleGrid columns={{ base: 2, md: 4 }} spacing="12px">
                  <Box {...CARD_BOX} p="14px">
                    <HStack justify="space-between">
                      <VStack align="start" spacing={0}>
                        <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Total Clearances</Text>
                        <Text fontSize="22px" fontWeight="700" color="#1a73e8">{stats.total}</Text>
                      </VStack>
                      <Icon as={FaUserCheck} boxSize={5} color="#1a73e8" />
                    </HStack>
                  </Box>

                  <Box {...CARD_BOX} p="14px">
                    <HStack justify="space-between">
                      <VStack align="start" spacing={0}>
                        <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Fit for Surgery</Text>
                        <Text fontSize="22px" fontWeight="700" color="#27ae60">{stats.fit}</Text>
                      </VStack>
                      <Icon as={FaCheckCircle} boxSize={5} color="#27ae60" />
                    </HStack>
                  </Box>

                  <Box {...CARD_BOX} p="14px">
                    <HStack justify="space-between">
                      <VStack align="start" spacing={0}>
                        <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Requires Optimization</Text>
                        <Text fontSize="22px" fontWeight="700" color="#d97706">{stats.requiresOptimization}</Text>
                      </VStack>
                      <Icon as={FaClock} boxSize={5} color="#d97706" />
                    </HStack>
                  </Box>

                  <Box {...CARD_BOX} p="14px">
                    <HStack justify="space-between">
                      <VStack align="start" spacing={0}>
                        <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Unfit for Surgery</Text>
                        <Text fontSize="22px" fontWeight="700" color="#dc2626">{stats.unfit}</Text>
                      </VStack>
                      <Icon as={CloseIcon} boxSize={4} color="#dc2626" />
                    </HStack>
                  </Box>
                </SimpleGrid>

                {/* Fitness Clearances Table */}
                <Card {...CARD_BOX} overflow="hidden">
                  <Box p="14px" borderBottom="1px solid #e8ecf1" bg="white">
                    <Flex direction={{ base: 'column', md: 'row' }} gap={3} align="flex-end">
                      <Box flex={2}>
                        <Text fontSize="11px" fontWeight="600" mb={1} color="#7f8c9b" textTransform="uppercase">Search</Text>
                        <InputGroup size="sm">
                          <InputLeftElement pointerEvents="none">
                            <SearchIcon color="#b0b8c4" />
                          </InputLeftElement>
                          <Input
                            placeholder="Search by patient name or ID..."
                            value={fitnessSearchTerm}
                            onChange={(e) => setFitnessSearchTerm(e.target.value)}
                            borderRadius="6px"
                            borderColor="#e8ecf1"
                            bg="white"
                          />
                        </InputGroup>
                      </Box>

                      <Box flex={1}>
                        <Text fontSize="11px" fontWeight="600" mb={1} color="#7f8c9b" textTransform="uppercase">Fitness Status</Text>
                        <Select
                          size="sm"
                          value={fitnessStatusFilter}
                          onChange={(e) => setFitnessStatusFilter(e.target.value)}
                          borderRadius="6px"
                          borderColor="#e8ecf1"
                          bg="white"
                        >
                          <option value="all">All Status</option>
                          <option value="Fit">Fit for Surgery</option>
                          <option value="Requires Optimization">Requires Optimization</option>
                          <option value="Unfit">Unfit for Surgery</option>
                        </Select>
                      </Box>

                      <Box>
                        <Button
                          leftIcon={<CloseIcon boxSize={2.5} />}
                          onClick={clearFitnessFilters}
                          {...BTN_OUTLINE}
                          isDisabled={!fitnessSearchTerm && fitnessStatusFilter === 'all'}
                        >
                          Clear
                        </Button>
                      </Box>
                    </Flex>
                  </Box>

                  <Box overflow="auto">
                    <Table variant="simple" size="sm">
                      <Thead bg="#fafbfc">
                        <Tr>
                          <Th {...TH_STYLE} width="80px">ID</Th>
                          <Th {...TH_STYLE}>Patient Details</Th>
                          <Th {...TH_STYLE}>Vitals</Th>
                          <Th {...TH_STYLE} width="120px">BMI</Th>
                          <Th {...TH_STYLE} width="150px">Fitness Status</Th>
                          <Th {...TH_STYLE} width="150px">Assessment Date</Th>
                          <Th {...TH_STYLE} width="100px">Actions</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {currentFitnessItems.length === 0 ? (
                          <Tr>
                            <Td colSpan={7} textAlign="center" py={12}>
                              <VStack spacing={3}>
                                <InfoIcon boxSize={12} color="gray.300" />
                                <Text fontSize="lg" color="gray.500" fontWeight="medium">
                                  No fitness clearance records found
                                </Text>
                                <Button colorScheme="green" size="sm" onClick={() => setActiveTab(0)} mt={2}>
                                  Go to Scheduled Surgeries
                                </Button>
                              </VStack>
                            </Td>
                          </Tr>
                        ) : (
                          currentFitnessItems.map((record) => (
                            <Tr key={record.clearance_id} _hover={{ bg: hoverBg }}>
                              <Td>
                                <Badge colorScheme="purple" fontSize="sm" fontWeight="bold" borderRadius="full" px={3}>
                                  #{record.clearance_id}
                                </Badge>
                              </Td>
                              <Td>
                                <HStack spacing={3}>
                                  <Avatar size="sm" name={`${record.patient_first_name} ${record.patient_last_name}`} bg="green.500" />
                                  <Box>
                                    <Text fontWeight="semibold" fontSize="sm">
                                      {record.patient_first_name} {record.patient_last_name}
                                    </Text>
                                    <Text fontSize="xs" color="gray.500">
                                      Patient ID: {record.patient_id}
                                    </Text>
                                  </Box>
                                </HStack>
                              </Td>
                              <Td>
                                <VStack align="start" spacing={0}>
                                  <Text fontSize="xs">BP: {record.blood_pressure || 'N/A'}</Text>
                                  <Text fontSize="xs">HR: {record.heart_rate || 'N/A'} bpm</Text>
                                  <Text fontSize="xs">SpO2: {record.spo2 || 'N/A'}%</Text>
                                </VStack>
                              </Td>
                              <Td>
                                <Badge colorScheme="blue" fontSize="sm" borderRadius="full" px={3}>
                                  {record.bmi || 'N/A'}
                                </Badge>
                              </Td>
                              <Td>
                                <Badge
                                  colorScheme={getFitnessStatusColor(record.fitness_status)}
                                  borderRadius="full"
                                  px={3}
                                  py={1}
                                  fontSize="xs"
                                >
                                  <HStack spacing={1}>
                                    {getFitnessStatusIcon(record.fitness_status)}
                                    <Text>{record.fitness_status}</Text>
                                  </HStack>
                                </Badge>
                              </Td>
                              <Td>
                                <VStack align="start" spacing={0}>
                                  <Text fontSize="xs">{formatDateTime(record.created_at)}</Text>
                                </VStack>
                              </Td>
                              <Td>
                                <Tooltip label="View Details">
                                  <IconButton
                                    icon={<ViewIcon />}
                                    onClick={() => handleViewFitnessDetails(record)}
                                    colorScheme="green"
                                    variant="ghost"
                                    aria-label="View Details"
                                    size="sm"
                                  />
                                </Tooltip>
                              </Td>
                            </Tr>
                          ))
                        )}
                      </Tbody>
                    </Table>
                  </Box>

                  {/* Pagination for Fitness */}
                  {filteredFitnessClearances.length > 0 && (
                    <Flex justify="space-between" align="center" p={4} borderTop="1px" borderColor={borderColor}>
                      <Text fontSize="sm" color="gray.500">
                        Showing {fitnessIndexOfFirstItem + 1} to {Math.min(fitnessIndexOfLastItem, filteredFitnessClearances.length)} of {filteredFitnessClearances.length} records
                      </Text>
                      <HStack spacing={2}>
                        <Button
                          size="sm"
                          onClick={() => setFitnessCurrentPage(fitnessCurrentPage - 1)}
                          isDisabled={fitnessCurrentPage === 1}
                          leftIcon={<ChevronLeftIcon />}
                          variant="outline"
                        >
                          Previous
                        </Button>
                        <ButtonGroup spacing={1}>
                          {[...Array(fitnessTotalPages)].map((_, i) => (
                            <Button
                              key={i}
                              size="sm"
                              onClick={() => setFitnessCurrentPage(i + 1)}
                              colorScheme={fitnessCurrentPage === i + 1 ? 'green' : 'gray'}
                              variant={fitnessCurrentPage === i + 1 ? 'solid' : 'outline'}
                            >
                              {i + 1}
                            </Button>
                          ))}
                        </ButtonGroup>
                        <Button
                          size="sm"
                          onClick={() => setFitnessCurrentPage(fitnessCurrentPage + 1)}
                          isDisabled={fitnessCurrentPage === fitnessTotalPages}
                          rightIcon={<ChevronRightIcon />}
                          variant="outline"
                        >
                          Next
                        </Button>
                      </HStack>
                    </Flex>
                  )}
                </Card>
              </VStack>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </VStack>

      {/* Order Details Drawer */}
      <Drawer isOpen={isDrawerOpen} onClose={onDrawerClose} size="md">
        <DrawerOverlay />
        <DrawerContent>
          <DrawerCloseButton />
          <DrawerHeader bg="red.500" color="white" py={4}>
            Surgery Order Details
          </DrawerHeader>

          <DrawerBody p={6}>
            {selectedOrder && (
              <VStack align="stretch" spacing={6}>
                <Box textAlign="center" pb={2}>
                  <Badge colorScheme="blue" fontSize="md" mb={3} borderRadius="full" px={4} py={2}>
                    Order #{selectedOrder.order_id}
                  </Badge>
                  <Heading size="lg" color="gray.800" mt={2}>
                    {selectedOrder.surgery_name}
                  </Heading>
                  <Badge colorScheme="blue" mt={2} fontSize="sm">
                    Status: {selectedOrder.status}
                  </Badge>
                </Box>

                <Divider />

                <Box>
                  <Heading size="sm" color="red.500" mb={3} display="flex" alignItems="center" gap={2}>
                    <InfoIcon /> Patient Information
                  </Heading>
                  <SimpleGrid columns={2} spacing={4}>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Full Name</Text>
                      <Text fontWeight="semibold" fontSize="md">{selectedOrder.patient_name}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Patient ID</Text>
                      <Text fontWeight="semibold" fontSize="md">{selectedOrder.patient_id}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Age</Text>
                      <Text fontWeight="semibold" fontSize="md">{selectedOrder.patient_age} years</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Gender</Text>
                      <Text fontWeight="semibold" fontSize="md" textTransform="capitalize">
                        {selectedOrder.patient_gender}
                      </Text>
                    </Box>
                  </SimpleGrid>
                </Box>

                <Divider />

                <Box>
                  <Heading size="sm" color="red.500" mb={3} display="flex" alignItems="center" gap={2}>
                    <FaProcedures /> Surgery Details
                  </Heading>
                  <SimpleGrid columns={2} spacing={4}>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Surgery Name</Text>
                      <Text fontWeight="semibold" fontSize="md">{selectedOrder.surgery_name}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Surgery ID</Text>
                      <Text fontWeight="semibold" fontSize="md">{selectedOrder.surgery_id}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Priority</Text>
                      <Badge colorScheme={getPriorityColor(selectedOrder.priority)} mt={1}>
                        {selectedOrder.priority}
                      </Badge>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Complexity Level</Text>
                      <Badge colorScheme={getComplexityColor(selectedOrder.complexity_level)} mt={1}>
                        {selectedOrder.complexity_level} Risk
                      </Badge>
                    </Box>
                  </SimpleGrid>
                </Box>
              </VStack>
            )}
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      {/* Fitness Clearance Details Drawer */}
      <Drawer isOpen={isFitnessDrawerOpen} onClose={onFitnessDrawerClose} size="lg">
        <DrawerOverlay />
        <DrawerContent>
          <DrawerCloseButton />
          <DrawerHeader bg="green.500" color="white" py={4}>
            Fitness Clearance Details
          </DrawerHeader>

          <DrawerBody p={6}>
            {selectedFitnessRecord && (
              <VStack align="stretch" spacing={6}>
                <Box textAlign="center" pb={2}>
                  <Badge colorScheme="purple" fontSize="md" mb={3} borderRadius="full" px={4} py={2}>
                    Clearance #{selectedFitnessRecord.clearance_id}
                  </Badge>
                  <Heading size="lg" color="gray.800" mt={2}>
                    {selectedFitnessRecord.patient_first_name} {selectedFitnessRecord.patient_last_name}
                  </Heading>
                  <Badge
                    colorScheme={getFitnessStatusColor(selectedFitnessRecord.fitness_status)}
                    mt={2}
                    fontSize="sm"
                    p={2}
                  >
                    <HStack spacing={1}>
                      {getFitnessStatusIcon(selectedFitnessRecord.fitness_status)}
                      <Text>{selectedFitnessRecord.fitness_status}</Text>
                    </HStack>
                  </Badge>
                </Box>

                <Divider />

                <Box>
                  <Heading size="sm" color="green.600" mb={3}>Patient Information</Heading>
                  <SimpleGrid columns={2} spacing={4}>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Patient ID</Text>
                      <Text fontWeight="semibold">{selectedFitnessRecord.patient_id}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Surgery Order ID</Text>
                      <Text fontWeight="semibold">{selectedFitnessRecord.surgery_order_id || 'N/A'}</Text>
                    </Box>
                  </SimpleGrid>
                </Box>

                <Divider />

                <Box>
                  <Heading size="sm" color="green.600" mb={3}>Anthropometric Measurements</Heading>
                  <SimpleGrid columns={3} spacing={4}>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Height</Text>
                      <Text fontWeight="semibold">{selectedFitnessRecord.height_cm || 'N/A'} cm</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Weight</Text>
                      <Text fontWeight="semibold">{selectedFitnessRecord.weight_kg || 'N/A'} kg</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">BMI</Text>
                      <Text fontWeight="semibold">{selectedFitnessRecord.bmi || 'N/A'}</Text>
                    </Box>
                  </SimpleGrid>
                </Box>

                <Divider />

                <Box>
                  <Heading size="sm" color="green.600" mb={3}>Vital Signs</Heading>
                  <SimpleGrid columns={2} spacing={4}>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Blood Pressure</Text>
                      <Text fontWeight="semibold">{selectedFitnessRecord.blood_pressure || 'N/A'} mmHg</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Heart Rate</Text>
                      <Text fontWeight="semibold">{selectedFitnessRecord.heart_rate || 'N/A'} bpm</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Respiratory Rate</Text>
                      <Text fontWeight="semibold">{selectedFitnessRecord.respiratory_rate || 'N/A'} /min</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Temperature</Text>
                      <Text fontWeight="semibold">{selectedFitnessRecord.temperature || 'N/A'} °C</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">SpO2</Text>
                      <Text fontWeight="semibold">{selectedFitnessRecord.spo2 || 'N/A'} %</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Blood Sugar</Text>
                      <Text fontWeight="semibold">{selectedFitnessRecord.blood_sugar_level || 'N/A'} mg/dL</Text>
                    </Box>
                  </SimpleGrid>
                </Box>

                <Divider />

                <Box>
                  <Heading size="sm" color="green.600" mb={3}>Comorbidities</Heading>
                  <SimpleGrid columns={2} spacing={2}>
                    <Checkbox isChecked={selectedFitnessRecord.dibetic_status} isReadOnly>Diabetes</Checkbox>
                    <Checkbox isChecked={selectedFitnessRecord.hypertension_status} isReadOnly>Hypertension</Checkbox>
                    <Checkbox isChecked={selectedFitnessRecord.cardiac_issues} isReadOnly>Cardiac Issues</Checkbox>
                    <Checkbox isChecked={selectedFitnessRecord.pulmonary_issues} isReadOnly>Pulmonary Issues</Checkbox>
                    <Checkbox isChecked={selectedFitnessRecord.renal_issues} isReadOnly>Renal Issues</Checkbox>
                    <Checkbox isChecked={selectedFitnessRecord.hepatic_issues} isReadOnly>Hepatic Issues</Checkbox>
                  </SimpleGrid>
                  
                  {selectedFitnessRecord.other_comorbidities?.length > 0 && (
                    <Box mt={3}>
                      <Text fontSize="sm" fontWeight="semibold" mb={2}>Other Comorbidities:</Text>
                      <VStack align="stretch" spacing={1}>
                        {selectedFitnessRecord.other_comorbidities.map((item, idx) => (
                          <Text key={idx} fontSize="sm">• {item.name}{item.notes && ` - ${item.notes}`}</Text>
                        ))}
                      </VStack>
                    </Box>
                  )}
                </Box>

                <Divider />

                <Box>
                  <Heading size="sm" color="green.600" mb={3}>Previous Surgeries</Heading>
                  {selectedFitnessRecord.prevoius_surgeries?.length > 0 ? (
                    <VStack align="stretch" spacing={2}>
                      {selectedFitnessRecord.prevoius_surgeries.map((surgery, idx) => (
                        <Card key={idx} variant="outline" p={3}>
                          <Text fontWeight="semibold">{surgery.surgery_name}</Text>
                          <Text fontSize="sm">Date: {formatDate(surgery.surgery_date)}</Text>
                          {surgery.hospital_name && <Text fontSize="sm">Hospital: {surgery.hospital_name}</Text>}
                          {surgery.surgery_details && <Text fontSize="sm">Details: {surgery.surgery_details}</Text>}
                        </Card>
                      ))}
                    </VStack>
                  ) : (
                    <Text>No previous surgeries recorded</Text>
                  )}
                </Box>

                {selectedFitnessRecord.recommendations && (
                  <>
                    <Divider />
                    <Box>
                      <Heading size="sm" color="green.600" mb={3}>Recommendations</Heading>
                      <Text>{selectedFitnessRecord.recommendations}</Text>
                    </Box>
                  </>
                )}

                <Divider />

                <Box>
                  <Heading size="sm" color="green.600" mb={3}>Assessment Timeline</Heading>
                  <SimpleGrid columns={2} spacing={4}>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Created At</Text>
                      <Text fontWeight="semibold" fontSize="sm">{formatDateTime(selectedFitnessRecord.created_at)}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Last Updated</Text>
                      <Text fontWeight="semibold" fontSize="sm">{formatDateTime(selectedFitnessRecord.updated_at)}</Text>
                    </Box>
                  </SimpleGrid>
                </Box>
              </VStack>
            )}
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      {/* Fitness Clearance Modal */}
      <Modal isOpen={isFitnessModalOpen} onClose={onFitnessModalClose} size="xl" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent maxH="90vh">
          <ModalHeader bg="green.500" color="white">
            <HStack>
              <FaHeartbeat />
              <Text>Fitness Clearance Assessment</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton color="white" />
          
          <ModalBody p={6}>
            {selectedPatient && (
              <VStack align="stretch" spacing={6}>
                <Alert status="info" borderRadius="lg">
                  <AlertIcon />
                  <Box>
                    <Text fontWeight="bold">{selectedPatient.name}</Text>
                    <Text fontSize="sm">Patient ID: {selectedPatient.id} | Age: {selectedPatient.age} | Gender: {selectedPatient.gender}</Text>
                  </Box>
                </Alert>

                <Box>
                  <Heading size="sm" mb={3} color="green.600">Anthropometric Measurements</Heading>
                  <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                    <FormControl>
                      <FormLabel fontSize="sm">Height (cm)</FormLabel>
                      <NumberInput
                        value={fitnessData.height_cm}
                        onChange={(value) => handleFitnessInputChange('height_cm', value)}
                        min={0}
                        max={300}
                      >
                        <NumberInputField placeholder="Enter height" />
                        <NumberInputStepper>
                          <NumberIncrementStepper />
                          <NumberDecrementStepper />
                        </NumberInputStepper>
                      </NumberInput>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">Weight (kg)</FormLabel>
                      <NumberInput
                        value={fitnessData.weight_kg}
                        onChange={(value) => handleFitnessInputChange('weight_kg', value)}
                        min={0}
                        max={500}
                      >
                        <NumberInputField placeholder="Enter weight" />
                        <NumberInputStepper>
                          <NumberIncrementStepper />
                          <NumberDecrementStepper />
                        </NumberInputStepper>
                      </NumberInput>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">BMI</FormLabel>
                      <HStack>
                        <NumberInput value={fitnessData.bmi} isReadOnly flex={1}>
                          <NumberInputField placeholder="Auto-calculated" />
                        </NumberInput>
                        <Tooltip label="Calculate BMI">
                          <IconButton
                            icon={<CheckIcon />}
                            onClick={calculateAutoBMI}
                            colorScheme="green"
                            size="sm"
                            aria-label="Calculate BMI"
                          />
                        </Tooltip>
                      </HStack>
                    </FormControl>
                  </SimpleGrid>
                </Box>

                <Box>
                  <Heading size="sm" mb={3} color="green.600">Vital Signs</Heading>
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    <FormControl>
                      <FormLabel fontSize="sm">Blood Pressure (mmHg)</FormLabel>
                      <Input
                        placeholder="e.g., 120/80"
                        value={fitnessData.blood_pressure}
                        onChange={(e) => handleFitnessInputChange('blood_pressure', e.target.value)}
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">Heart Rate (bpm)</FormLabel>
                      <NumberInput
                        value={fitnessData.heart_rate}
                        onChange={(value) => handleFitnessInputChange('heart_rate', value)}
                        min={0}
                        max={300}
                      >
                        <NumberInputField placeholder="Enter heart rate" />
                        <NumberInputStepper>
                          <NumberIncrementStepper />
                          <NumberDecrementStepper />
                        </NumberInputStepper>
                      </NumberInput>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">Respiratory Rate (breaths/min)</FormLabel>
                      <NumberInput
                        value={fitnessData.respiratory_rate}
                        onChange={(value) => handleFitnessInputChange('respiratory_rate', value)}
                        min={0}
                        max={100}
                      >
                        <NumberInputField placeholder="Enter respiratory rate" />
                        <NumberInputStepper>
                          <NumberIncrementStepper />
                          <NumberDecrementStepper />
                        </NumberInputStepper>
                      </NumberInput>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">Temperature (°C)</FormLabel>
                      <NumberInput
                        value={fitnessData.temperature}
                        onChange={(value) => handleFitnessInputChange('temperature', value)}
                        min={30}
                        max={45}
                        step={0.1}
                      >
                        <NumberInputField placeholder="Enter temperature" />
                        <NumberInputStepper>
                          <NumberIncrementStepper />
                          <NumberDecrementStepper />
                        </NumberInputStepper>
                      </NumberInput>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">SpO2 (%)</FormLabel>
                      <NumberInput
                        value={fitnessData.spo2}
                        onChange={(value) => handleFitnessInputChange('spo2', value)}
                        min={0}
                        max={100}
                      >
                        <NumberInputField placeholder="Enter SpO2" />
                        <NumberInputStepper>
                          <NumberIncrementStepper />
                          <NumberDecrementStepper />
                        </NumberInputStepper>
                      </NumberInput>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm">Blood Sugar Level (mg/dL)</FormLabel>
                      <NumberInput
                        value={fitnessData.blood_sugar_level}
                        onChange={(value) => handleFitnessInputChange('blood_sugar_level', value)}
                        min={0}
                        max={600}
                      >
                        <NumberInputField placeholder="Enter blood sugar" />
                        <NumberInputStepper>
                          <NumberIncrementStepper />
                          <NumberDecrementStepper />
                        </NumberInputStepper>
                      </NumberInput>
                    </FormControl>
                  </SimpleGrid>
                </Box>

                <Box>
                  <Heading size="sm" mb={3} color="green.600">Common Comorbidities</Heading>
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                    <Checkbox
                      isChecked={fitnessData.dibetic_status}
                      onChange={(e) => handleFitnessInputChange('dibetic_status', e.target.checked)}
                    >
                      Diabetes
                    </Checkbox>
                    <Checkbox
                      isChecked={fitnessData.hypertension_status}
                      onChange={(e) => handleFitnessInputChange('hypertension_status', e.target.checked)}
                    >
                      Hypertension
                    </Checkbox>
                    <Checkbox
                      isChecked={fitnessData.cardiac_issues}
                      onChange={(e) => handleFitnessInputChange('cardiac_issues', e.target.checked)}
                    >
                      Cardiac Issues
                    </Checkbox>
                    <Checkbox
                      isChecked={fitnessData.pulmonary_issues}
                      onChange={(e) => handleFitnessInputChange('pulmonary_issues', e.target.checked)}
                    >
                      Pulmonary Issues
                    </Checkbox>
                    <Checkbox
                      isChecked={fitnessData.renal_issues}
                      onChange={(e) => handleFitnessInputChange('renal_issues', e.target.checked)}
                    >
                      Renal Issues
                    </Checkbox>
                    <Checkbox
                      isChecked={fitnessData.hepatic_issues}
                      onChange={(e) => handleFitnessInputChange('hepatic_issues', e.target.checked)}
                    >
                      Hepatic Issues
                    </Checkbox>
                  </SimpleGrid>
                </Box>

                <Box>
                  <Heading size="sm" mb={3} color="green.600">Other Comorbidities</Heading>
                  <Card variant="outline" mb={4} p={3}>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                      <FormControl>
                        <FormLabel fontSize="xs">Comorbidity Name</FormLabel>
                        <Input
                          size="sm"
                          placeholder="e.g., Asthma, Arthritis"
                          value={newComorbidity.name}
                          onChange={(e) => setNewComorbidity({ ...newComorbidity, name: e.target.value })}
                        />
                      </FormControl>
                      <FormControl>
                        <FormLabel fontSize="xs">Notes (Optional)</FormLabel>
                        <Input
                          size="sm"
                          placeholder="Additional details"
                          value={newComorbidity.notes}
                          onChange={(e) => setNewComorbidity({ ...newComorbidity, notes: e.target.value })}
                        />
                      </FormControl>
                    </SimpleGrid>
                    <Button
                      leftIcon={<AddIcon />}
                      onClick={handleAddComorbidity}
                      size="sm"
                      colorScheme="green"
                      mt={2}
                      width="full"
                    >
                      Add Comorbidity
                    </Button>
                  </Card>

                  {fitnessData.other_comorbidities.length > 0 ? (
                    <VStack align="stretch" spacing={2}>
                      {fitnessData.other_comorbidities.map((comorbidity) => (
                        <Card key={comorbidity.id} variant="outline" p={2}>
                          <Flex justify="space-between" align="center">
                            <Box flex={1}>
                              <Text fontWeight="semibold" fontSize="sm">{comorbidity.name}</Text>
                              {comorbidity.notes && (
                                <Text fontSize="xs" color="gray.500">{comorbidity.notes}</Text>
                              )}
                            </Box>
                            <IconButton
                              icon={<DeleteIcon />}
                              onClick={() => handleRemoveComorbidity(comorbidity.id)}
                              size="sm"
                              colorScheme="red"
                              variant="ghost"
                              aria-label="Remove"
                            />
                          </Flex>
                        </Card>
                      ))}
                    </VStack>
                  ) : (
                    <Text fontSize="sm" color="gray.500" textAlign="center" py={2}>
                      No additional comorbidities added
                    </Text>
                  )}
                </Box>

                <Box>
                  <Heading size="sm" mb={3} color="green.600">Previous Surgeries</Heading>
                  <Card variant="outline" mb={4} p={3}>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                      <FormControl isRequired>
                        <FormLabel fontSize="xs">Surgery Name</FormLabel>
                        <Input
                          size="sm"
                          placeholder="e.g., Appendectomy"
                          value={newSurgery.surgery_name}
                          onChange={(e) => setNewSurgery({ ...newSurgery, surgery_name: e.target.value })}
                        />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel fontSize="xs">Surgery Date</FormLabel>
                        <Input
                          size="sm"
                          type="date"
                          value={newSurgery.surgery_date}
                          onChange={(e) => setNewSurgery({ ...newSurgery, surgery_date: e.target.value })}
                        />
                      </FormControl>
                      <FormControl>
                        <FormLabel fontSize="xs">Hospital Name (Optional)</FormLabel>
                        <Input
                          size="sm"
                          placeholder="Hospital name"
                          value={newSurgery.hospital_name}
                          onChange={(e) => setNewSurgery({ ...newSurgery, hospital_name: e.target.value })}
                        />
                      </FormControl>
                      <FormControl>
                        <FormLabel fontSize="xs">Surgery Details (Optional)</FormLabel>
                        <Input
                          size="sm"
                          placeholder="Any complications or notes"
                          value={newSurgery.surgery_details}
                          onChange={(e) => setNewSurgery({ ...newSurgery, surgery_details: e.target.value })}
                        />
                      </FormControl>
                    </SimpleGrid>
                    <Button
                      leftIcon={<AddIcon />}
                      onClick={handleAddSurgery}
                      size="sm"
                      colorScheme="blue"
                      mt={2}
                      width="full"
                    >
                      Add Previous Surgery
                    </Button>
                  </Card>

                  {fitnessData.previous_surgeries.length > 0 ? (
                    <VStack align="stretch" spacing={2}>
                      {fitnessData.previous_surgeries.map((surgery) => (
                        <Card key={surgery.id} variant="outline" p={3}>
                          <Flex justify="space-between" align="start">
                            <Box flex={1}>
                              <HStack spacing={2} mb={1}>
                                <Icon as={FaHospitalAlt} boxSize={3} color="blue.500" />
                                <Text fontWeight="bold" fontSize="sm">{surgery.surgery_name}</Text>
                                <Badge colorScheme="purple" fontSize="xs">
                                  {formatDate(surgery.surgery_date)}
                                </Badge>
                              </HStack>
                              {surgery.hospital_name && (
                                <Text fontSize="xs" color="gray.600" mb={1}>
                                  Hospital: {surgery.hospital_name}
                                </Text>
                              )}
                              {surgery.surgery_details && (
                                <Text fontSize="xs" color="gray.500">
                                  Details: {surgery.surgery_details}
                                </Text>
                              )}
                            </Box>
                            <IconButton
                              icon={<DeleteIcon />}
                              onClick={() => handleRemoveSurgery(surgery.id)}
                              size="sm"
                              colorScheme="red"
                              variant="ghost"
                              aria-label="Remove"
                            />
                          </Flex>
                        </Card>
                      ))}
                    </VStack>
                  ) : (
                    <Text fontSize="sm" color="gray.500" textAlign="center" py={2}>
                      No previous surgeries added
                    </Text>
                  )}
                </Box>

                <Box>
                  <Heading size="sm" mb={3} color="green.600">Fitness Assessment</Heading>
                  <FormControl>
                    <FormLabel fontSize="sm">Fitness Status</FormLabel>
                    <RadioGroup
                      value={fitnessData.fitness_status}
                      onChange={(value) => handleFitnessInputChange('fitness_status', value)}
                    >
                      <Stack direction={{ base: 'column', md: 'row' }} spacing={4}>
                        <Radio value="Fit"> Fit for Surgery</Radio>
                        <Radio value="Requires Optimization"> Requires Optimization</Radio>
                        <Radio value="Unfit"> Unfit for Surgery</Radio>
                      </Stack>
                    </RadioGroup>
                  </FormControl>

                  <FormControl mt={4}>
                    <FormLabel fontSize="sm">Recommendations / Notes</FormLabel>
                    <Textarea
                      placeholder="Enter any recommendations or notes for the surgical team..."
                      value={fitnessData.recommendations}
                      onChange={(e) => handleFitnessInputChange('recommendations', e.target.value)}
                      rows={4}
                    />
                  </FormControl>
                </Box>
              </VStack>
            )}
          </ModalBody>

          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onFitnessModalClose}>
              Cancel
            </Button>
            <Button
              colorScheme="green"
              onClick={submitFitnessClearance}
              isLoading={loadingFitness}
              loadingText="Submitting..."
              leftIcon={<CheckIcon />}
            >
              Submit Fitness Clearance
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default ScheduledSurgeryOrders;