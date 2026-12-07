import React, { useState, useEffect } from 'react';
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
  useDisclosure,
  Flex,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Stack,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  SimpleGrid,
  Card,
  CardHeader,
  CardBody,
  Spinner,
  Alert,
  AlertIcon,
  useToast,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Textarea,
  RadioGroup,
  Radio,
  VStack,
  Divider,
  Tooltip,
  Grid,
  GridItem,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
} from '@chakra-ui/react';
import {
  AddIcon,
  ViewIcon,
  EditIcon,
  DeleteIcon,
  SearchIcon,
  RepeatIcon,
  DownloadIcon,
  CheckCircleIcon,
  WarningIcon,
  InfoIcon,
} from '@chakra-ui/icons';
import axios from 'axios';
import {
  CARD_BOX,
  TH_STYLE,
  SurgeryPageHeader,
} from './surgeryUiTheme';

const API_BASE_URL = import.meta.env.VITE_API_URL;

const SurgeryExecution = () => {
  const [executions, setExecutions] = useState([]);
  const [inProgressOrders, setInProgressOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [selectedExecution, setSelectedExecution] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [statistics, setStatistics] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const { isOpen: isEditOpen, onOpen: onEditOpen, onClose: onEditClose } = useDisclosure();
  const { isOpen: isViewOpen, onOpen: onViewOpen, onClose: onViewClose } = useDisclosure();
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure();
  const { isOpen: isProgressNotesOpen, onOpen: onProgressNotesOpen, onClose: onProgressNotesClose } = useDisclosure();
  const cancelRef = React.useRef();
  
  const toast = useToast();

  // Form state for new execution
  const [formData, setFormData] = useState({
    order_id: '',
    schedule_id: '',
    patient_id: '',
    surgery_id: '',
    intra_op_observations: '',
    outcome: 'Successful',
    complications: '',
    post_op_plan: '',
    patient_status: 'Stable',
    notes: '',
    procedure_notes: '',
    surgon_notes: '',
    created_by: 1,
  });

  // Progress notes state
  const [progressNotes, setProgressNotes] = useState('');

  useEffect(() => {
    fetchExecutions();
    fetchInProgressOrders();
    fetchStatistics();
  }, []);

  const fetchExecutions = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/surgery-execution`);
      setExecutions(response.data.data);
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to fetch executions',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchInProgressOrders = async () => {
    setLoadingOrders(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/surgery-orders/in-progress`);
      setInProgressOrders(response.data.data);
    } catch (error) {
      console.error('Error fetching in-progress orders:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch in-progress surgeries',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingOrders(false);
    }
  };

  const fetchStatistics = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/surgery-execution/statistics/overview`);
      setStatistics(response.data.data);
    } catch (error) {
      console.error('Error fetching statistics:', error);
    }
  };

  // Handle selecting an in-progress order
  const handleSelectOrder = (order) => {
    setSelectedOrder(order);
    // Auto-populate form with order data
    setFormData({
      order_id: order.order_id,
      schedule_id: order.schedule_id,
      patient_id: order.patient_id,
      surgery_id: order.surgery_id,
      intra_op_observations: '',
      outcome: 'Successful',
      complications: '',
      post_op_plan: '',
      patient_status: 'Stable',
      notes: '',
      procedure_notes: '',
      surgon_notes: '',
      created_by: 1,
    });
    
    toast({
      title: 'Order Selected',
      description: `Selected: ${order.patient_name} - ${order.surgery_name}`,
      status: 'success',
      duration: 2000,
      isClosable: true,
    });
  };

  const handleCreateExecution = async () => {
    if (!formData.order_id) {
      toast({
        title: 'Validation Error',
        description: 'Please select a surgery order first',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await axios.post(`${API_BASE_URL}/surgery-execution`, formData);
      toast({
        title: 'Success',
        description: 'Surgery execution record created successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      // Reset form and selected order
      resetForm();
      setSelectedOrder(null);
      // Refresh data
      await fetchExecutions();
      await fetchStatistics();
      await fetchInProgressOrders();
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to create execution',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateExecution = async () => {
    setIsSubmitting(true);
    try {
      await axios.put(`${API_BASE_URL}/surgery-execution/${selectedExecution.execution_id}`, formData);
      toast({
        title: 'Success',
        description: 'Surgery execution updated successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      onEditClose();
      fetchExecutions();
      fetchStatistics();
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to update execution',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteExecution = async () => {
    setIsSubmitting(true);
    try {
      await axios.delete(`${API_BASE_URL}/surgery-execution/${selectedExecution.execution_id}`);
      toast({
        title: 'Success',
        description: 'Surgery execution deleted successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      onDeleteClose();
      fetchExecutions();
      fetchStatistics();
      fetchInProgressOrders();
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to delete execution',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddProgressNotes = () => {
    if (!progressNotes.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Please enter progress notes',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // Update the notes field with progress notes
    setFormData({
      ...formData,
      notes: (formData.notes ? formData.notes + '\n' : '') + `[${new Date().toLocaleString()}] ${progressNotes}`,
    });

    toast({
      title: 'Success',
      description: 'Progress notes added successfully',
      status: 'success',
      duration: 2000,
      isClosable: true,
    });

    setProgressNotes('');
    onProgressNotesClose();
  };

  const resetForm = () => {
    setFormData({
      order_id: '',
      schedule_id: '',
      patient_id: '',
      surgery_id: '',
      intra_op_observations: '',
      outcome: 'Successful',
      complications: '',
      post_op_plan: '',
      patient_status: 'Stable',
      notes: '',
      procedure_notes: '',
      surgon_notes: '',
      created_by: 1,
    });
  };

  const openEditModal = (execution) => {
    setSelectedExecution(execution);
    setFormData({
      schedule_id: execution.schedule_id,
      order_id: execution.order_id,
      patient_id: execution.patient_id,
      surgery_id: execution.surgery_id,
      intra_op_observations: execution.intra_op_observations || '',
      outcome: execution.outcome,
      complications: execution.complications || '',
      post_op_plan: execution.post_op_plan || '',
      patient_status: execution.patient_status,
      notes: execution.notes || '',
      procedure_notes: execution.procedure_notes || '',
      surgon_notes: execution.surgon_notes || '',
      updated_by: 1,
    });
    onEditOpen();
  };

  const openDeleteModal = (execution) => {
    setSelectedExecution(execution);
    onDeleteOpen();
  };

  const openViewModal = (execution) => {
    setSelectedExecution(execution);
    onViewOpen();
  };

  const getOutcomeBadge = (outcome) => {
    const config = {
      Successful: { color: 'green', icon: CheckCircleIcon },
      Complicated: { color: 'orange', icon: WarningIcon },
      Failed: { color: 'red', icon: WarningIcon },
    };
    const { color, icon: Icon } = config[outcome] || config.Successful;
    return <Badge colorScheme={color}>{outcome}</Badge>;
  };

  const getStatusBadge = (status) => {
    const config = {
      Stable: { color: 'green', icon: CheckCircleIcon },
      Critical: { color: 'red', icon: WarningIcon },
      Deceased: { color: 'gray', icon: InfoIcon },
    };
    const { color } = config[status] || config.Stable;
    return <Badge colorScheme={color}>{status}</Badge>;
  };

  const filteredExecutions = executions.filter(exec => {
    const matchesSearch = exec.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         exec.surgery_name?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = !statusFilter || exec.patient_status === statusFilter;
    const matchesOutcome = !outcomeFilter || exec.outcome === outcomeFilter;
    return matchesSearch && matchesStatus && matchesOutcome;
  });

  if (loading && executions.length === 0) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minH="100vh">
        <Spinner size="xl" />
      </Box>
    );
  }

  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        {/* Header */}
        <SurgeryPageHeader
          title="Surgery Execution Management"
          count={executions.length}
          subtitle="Real-time tracking and comprehensive management of surgical procedures"
        />

        {/* Statistics Cards */}
        {statistics && (
          <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing="12px">
            <Box {...CARD_BOX} p="14px">
              <Text color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase">Total Executions</Text>
              <Text fontSize="22px" fontWeight="700" color="#1a73e8" mt={1}>
                {statistics.total_executions || 0}
              </Text>
              <Text color="#7f8c9b" fontSize="11px" mt={0.5}>
                {statistics.unique_patients || 0} unique patients
              </Text>
            </Box>

            <Box {...CARD_BOX} p="14px">
              <Text color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase">Success Rate</Text>
              <Text fontSize="22px" fontWeight="700" color="#27ae60" mt={1}>
                {statistics.success_rate || 0}%
              </Text>
              <Text color="#7f8c9b" fontSize="11px" mt={0.5}>
                {statistics.successful_count || 0} successful
              </Text>
            </Box>

            <Box {...CARD_BOX} p="14px">
              <Text color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase">Stable Patients</Text>
              <Text fontSize="22px" fontWeight="700" color="#0d9488" mt={1}>
                {statistics.stable_patients || 0}
              </Text>
              <Text color="#7f8c9b" fontSize="11px" mt={0.5}>
                Good condition
              </Text>
            </Box>

            <Box {...CARD_BOX} p="14px">
              <Text color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase">Complicated Cases</Text>
              <Text fontSize="22px" fontWeight="700" color="#d97706" mt={1}>
                {statistics.complicated_count || 0}
              </Text>
              <Text color="#7f8c9b" fontSize="11px" mt={0.5}>
                Require attention
              </Text>
            </Box>
          </SimpleGrid>
        )}

        {/* Tabs Section */}
        <Card {...CARD_BOX}>
          <Tabs isFitted variant="enclosed" colorScheme="blue">
            <TabList
              p={0}
              bg="#fafbfc"
              borderBottom="1px solid #e8ecf1"
              borderRadius="8px 8px 0 0"
            >
              <Tab
                py={3}
                px={6}
                fontSize="13px"
                fontWeight="600"
                color="#5f6b7a"
                borderBottom="3px solid transparent"
                _selected={{ 
                  color: "blue.600",
                  borderColor: "blue.600",
                  bg: "white"
                }}
                fontSize="md"
              >
                <Flex align="center" gap={2}>
                  <Box fontSize="lg"></Box>
                  In-Progress Surgeries
                  <Badge ml={2} colorScheme="blue" variant="subtle">
                    {inProgressOrders.length}
                  </Badge>
                </Flex>
              </Tab>
              <Tab 
                py={4}
                px={6}
                fontWeight="600"
                color="gray.600"
                borderBottom="3px solid transparent"
                _selected={{ 
                  color: "blue.600",
                  borderColor: "blue.600",
                  bg: "white"
                }}
                fontSize="md"
              >
                <Flex align="center" gap={2}>
                  <Box fontSize="lg"></Box>
                  Surgery History
                  <Badge ml={2} colorScheme="gray" variant="subtle">
                    {executions.length}
                  </Badge>
                </Flex>
              </Tab>
            </TabList>

            <TabPanels>
              {/* In-Progress Tab */}
              <TabPanel p={8}>
                <VStack spacing={8} align="stretch">
                  {loadingOrders ? (
                    <Box textAlign="center" py={16}>
                      <Spinner 
                        thickness="4px"
                        speed="0.65s"
                        emptyColor="gray.200"
                        color="blue.500"
                        size="xl"
                      />
                      <Text mt={4} color="gray.600" fontWeight="500">Loading surgeries...</Text>
                    </Box>
                  ) : inProgressOrders.length === 0 ? (
                    <Box textAlign="center" py={16}>
                      <Box fontSize="4xl" mb={4}></Box>
                      <Text color="gray.600" fontSize="lg" fontWeight="500">
                        No in-progress surgeries at the moment
                      </Text>
                      <Text color="gray.500" fontSize="sm" mt={2}>
                        All surgeries are scheduled or completed
                      </Text>
                    </Box>
                  ) : (
                    <VStack spacing={6} align="stretch">
                      {inProgressOrders.map((order) => (
                        <Box
                          key={order.order_id}
                          p={6}
                          border="2px solid"
                          borderColor={selectedOrder?.order_id === order.order_id ? "blue.500" : "gray.200"}
                          borderRadius="12px"
                          bg={selectedOrder?.order_id === order.order_id ? "blue.50" : "white"}
                          _hover={{ borderColor: "blue.300", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}
                          transition="all 0.3s"
                          cursor="pointer"
                        >
                          <Flex justify="space-between" align="start" mb={4}>
                            <Box flex={1}>
                              <Flex align="center" gap={3} mb={2}>
                                <Box fontSize="xl"></Box>
                                <Box>
                                  <Heading size="md" color="gray.900">
                                    {order.patient_name}
                                  </Heading>
                                  <Text fontSize="sm" color="gray.500" mt={1}>
                                    Age: {order.patient_age} | Gender: {order.patient_gender} | ID: {order.patient_id}
                                  </Text>
                                </Box>
                              </Flex>
                            </Box>
                            {selectedOrder?.order_id === order.order_id && (
                              <Flex align="center" gap={2} ml={4}>
                                <Box as="span" color="green.500" fontSize="lg"></Box>
                                <Text color="green.600" fontWeight="600" fontSize="sm">Selected</Text>
                              </Flex>
                            )}
                          </Flex>

                          <Divider my={4} />

                          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={4}>
                            <Box>
                              <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" mb={1}>Surgery</Text>
                              <Heading size="sm" color="gray.900">{order.surgery_name}</Heading>
                              <Text fontSize="xs" color="gray.600" mt={1}>{order.surgery_type}</Text>
                            </Box>
                            <Box>
                              <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" mb={1}>Operating Room</Text>
                              <Heading size="sm" color="gray.900">Room #{order.room_id}</Heading>
                            </Box>
                            <Box>
                              <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" mb={1}>Scheduled Time</Text>
                              <Text fontSize="sm" color="gray.700">{new Date(order.scheduled_start_time).toLocaleString()}</Text>
                            </Box>
                            <Box>
                              <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" mb={1}>Order #</Text>
                              <Heading size="sm" color="blue.600">#{order.order_id}</Heading>
                            </Box>
                          </SimpleGrid>

                          <Flex gap={2} mb={4} flexWrap="wrap">
                            <Badge colorScheme="purple" variant="subtle" px={3} py={1}>Priority: {order.priority}</Badge>
                            <Badge colorScheme="cyan" variant="subtle" px={3} py={1}>Complexity: {order.complexity_level}</Badge>
                            <Badge colorScheme="blue" variant="subtle" px={3} py={1}>Status: {order.schedule_status}</Badge>
                          </Flex>

                          {order.notes && (
                            <Box bg="blue.50" p={3} borderRadius="md" mb={4} borderLeft="4px solid" borderColor="blue.500">
                              <Text fontSize="sm" color="gray.700">
                                <strong>Notes:</strong> {order.notes}
                              </Text>
                            </Box>
                          )}

                          <Flex gap={3}>
                            <Button
                              colorScheme="blue"
                              size="sm"
                              onClick={() => handleSelectOrder(order)}
                              isDisabled={selectedOrder?.order_id === order.order_id}
                              fontWeight="600"
                            >
                              {selectedOrder?.order_id === order.order_id ? 'Selected' : 'Select for Execution'}
                            </Button>
                          </Flex>
                        </Box>
                      ))}
                    </VStack>
                  )}

                  {/* Execution Form */}
                  {selectedOrder && (
                    <Card 
                      bg="white"
                      border="2px solid"
                      borderColor="blue.100"
                      boxShadow="0 4px 16px rgba(59, 130, 246, 0.1)"
                    >
                      <CardHeader 
                        bg="blue.50" 
                        borderBottom="2px solid" 
                        borderColor="blue.100"
                        py={6}
                      >
                        <Flex align="center" gap={3} mb={2}>
                          <Box fontSize="2xl"></Box>
                          <Box>
                            <Heading size="lg" color="gray.900">Create Surgery Execution Record</Heading>
                            <Text fontSize="sm" color="gray.600" mt={1}>
                              For: <strong>{selectedOrder.patient_name}</strong> - <strong>{selectedOrder.surgery_name}</strong>
                            </Text>
                          </Box>
                        </Flex>
                      </CardHeader>
                      <CardBody p={8}>
                        <VStack spacing={8} align="stretch">
                          {/* Summary */}
                          <Box 
                            bg="gray.50" 
                            p={4} 
                            borderRadius="lg" 
                            border="1px solid"
                            borderColor="gray.200"
                          >
                            <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
                              <Box>
                                <Text fontSize="xs" color="gray.600" fontWeight="600" textTransform="uppercase" mb={1}>Order ID</Text>
                                <Heading size="sm" color="gray.900">#{formData.order_id}</Heading>
                              </Box>
                              <Box>
                                <Text fontSize="xs" color="gray.600" fontWeight="600" textTransform="uppercase" mb={1}>Schedule ID</Text>
                                <Heading size="sm" color="gray.900">{formData.schedule_id}</Heading>
                              </Box>
                              <Box>
                                <Text fontSize="xs" color="gray.600" fontWeight="600" textTransform="uppercase" mb={1}>Patient ID</Text>
                                <Heading size="sm" color="gray.900">{formData.patient_id}</Heading>
                              </Box>
                              <Box>
                                <Text fontSize="xs" color="gray.600" fontWeight="600" textTransform="uppercase" mb={1}>Surgery ID</Text>
                                <Heading size="sm" color="gray.900">{formData.surgery_id}</Heading>
                              </Box>
                            </SimpleGrid>
                          </Box>

                          {/* Form Fields */}
                          <Box>
                            <Heading size="sm" color="gray.900" mb={4} textTransform="uppercase" fontSize="xs" letterSpacing="1px">
                              Procedure Details
                            </Heading>
                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                              <FormControl>
                                <FormLabel fontWeight="600" color="gray.700">Intra-operative Observations</FormLabel>
                                <Textarea
                                  value={formData.intra_op_observations}
                                  onChange={(e) => setFormData({ ...formData, intra_op_observations: e.target.value })}
                                  placeholder="Record observations during surgery..."
                                  rows={4}
                                  borderColor="gray.200"
                                  focusBorderColor="blue.500"
                                  _hover={{ borderColor: "gray.300" }}
                                  bg="white"
                                />
                              </FormControl>

                              <FormControl>
                                <FormLabel fontWeight="600" color="gray.700">Complications</FormLabel>
                                <Textarea
                                  value={formData.complications}
                                  onChange={(e) => setFormData({ ...formData, complications: e.target.value })}
                                  placeholder="Any complications during surgery..."
                                  rows={4}
                                  borderColor="gray.200"
                                  focusBorderColor="blue.500"
                                  _hover={{ borderColor: "gray.300" }}
                                  bg="white"
                                />
                              </FormControl>
                            </SimpleGrid>
                          </Box>

                          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                            <FormControl>
                              <FormLabel fontWeight="600" color="gray.700" mb={3}>Outcome</FormLabel>
                              <RadioGroup
                                value={formData.outcome}
                                onChange={(value) => setFormData({ ...formData, outcome: value })}
                              >
                                <Stack direction="row" spacing={6}>
                                  <Radio value="Successful" colorScheme="green">Successful</Radio>
                                  <Radio value="Complicated" colorScheme="orange">Complicated</Radio>
                                  <Radio value="Failed" colorScheme="red">Failed</Radio>
                                </Stack>
                              </RadioGroup>
                            </FormControl>

                            <FormControl>
                              <FormLabel fontWeight="600" color="gray.700" mb={3}>Patient Status</FormLabel>
                              <RadioGroup
                                value={formData.patient_status}
                                onChange={(value) => setFormData({ ...formData, patient_status: value })}
                              >
                                <Stack direction="row" spacing={6}>
                                  <Radio value="Stable" colorScheme="green">Stable</Radio>
                                  <Radio value="Critical" colorScheme="red">Critical</Radio>
                                  <Radio value="Deceased" colorScheme="gray">Deceased</Radio>
                                </Stack>
                              </RadioGroup>
                            </FormControl>
                          </SimpleGrid>

                          <FormControl>
                            <FormLabel fontWeight="600" color="gray.700">Post-operative Plan</FormLabel>
                            <Textarea
                              value={formData.post_op_plan}
                              onChange={(e) => setFormData({ ...formData, post_op_plan: e.target.value })}
                              placeholder="Post-operative care instructions..."
                              rows={3}
                              borderColor="gray.200"
                              focusBorderColor="blue.500"
                              _hover={{ borderColor: "gray.300" }}
                              bg="white"
                            />
                          </FormControl>

                          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                            <FormControl>
                              <FormLabel fontWeight="600" color="gray.700">Procedure Notes</FormLabel>
                              <Textarea
                                value={formData.procedure_notes}
                                onChange={(e) => setFormData({ ...formData, procedure_notes: e.target.value })}
                                placeholder="Detailed procedural notes..."
                                rows={3}
                                borderColor="gray.200"
                                focusBorderColor="blue.500"
                                _hover={{ borderColor: "gray.300" }}
                                bg="white"
                              />
                            </FormControl>

                            <FormControl>
                              <FormLabel fontWeight="600" color="gray.700">Surgeon Notes</FormLabel>
                              <Textarea
                                value={formData.surgon_notes}
                                onChange={(e) => setFormData({ ...formData, surgon_notes: e.target.value })}
                                placeholder="Surgeon's observations and notes..."
                                rows={3}
                                borderColor="gray.200"
                                focusBorderColor="blue.500"
                                _hover={{ borderColor: "gray.300" }}
                                bg="white"
                              />
                            </FormControl>
                          </SimpleGrid>

                          <FormControl>
                            <FormLabel fontWeight="600" color="gray.700">Additional Notes</FormLabel>
                            <Textarea
                              value={formData.notes}
                              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                              placeholder="Any other relevant information..."
                              rows={3}
                              borderColor="gray.200"
                              focusBorderColor="blue.500"
                              _hover={{ borderColor: "gray.300" }}
                              bg="white"
                            />
                          </FormControl>

                          <Divider />

                          <Flex gap={4} justify="flex-end">
                            <Button 
                              onClick={() => {
                                setSelectedOrder(null);
                                resetForm();
                              }}
                              variant="outline"
                              colorScheme="gray"
                              size="lg"
                              fontWeight="600"
                            >
                              Cancel
                            </Button>
                            <Button 
                              colorScheme="green"
                              size="lg"
                              onClick={handleCreateExecution}
                              isLoading={isSubmitting}
                              loadingText="Creating..."
                              fontWeight="600"
                            >
                              Create Execution Record
                            </Button>
                          </Flex>
                        </VStack>
                      </CardBody>
                    </Card>
                  )}
                </VStack>
              </TabPanel>

              {/* History Tab */}
              <TabPanel p={8}>
                <VStack spacing={6} align="stretch">
                  {/* Filters */}
                  <Flex gap={4} align="center" flexWrap="wrap" pb={6} borderBottom="1px solid" borderColor="gray.200">
                    <InputGroup maxW="300px">
                      <InputLeftElement pointerEvents="none">
                        <SearchIcon color="gray.400" />
                      </InputLeftElement>
                      <Input
                        placeholder="Search patient or surgery..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        borderColor="gray.200"
                        focusBorderColor="blue.500"
                        _hover={{ borderColor: "gray.300" }}
                      />
                    </InputGroup>
                    <Select
                      placeholder="Filter by outcome"
                      maxW="200px"
                      value={outcomeFilter}
                      onChange={(e) => setOutcomeFilter(e.target.value)}
                      borderColor="gray.200"
                      focusBorderColor="blue.500"
                    >
                      <option value="Successful">Successful</option>
                      <option value="Complicated">Complicated</option>
                      <option value="Failed">Failed</option>
                    </Select>
                    <Select
                      placeholder="Filter by status"
                      maxW="200px"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      borderColor="gray.200"
                      focusBorderColor="blue.500"
                    >
                      <option value="Stable">Stable</option>
                      <option value="Critical">Critical</option>
                      <option value="Deceased">Deceased</option>
                    </Select>
                    <Button 
                      leftIcon={<RepeatIcon />}
                      variant="ghost"
                      colorScheme="gray"
                      onClick={() => {
                        setSearchTerm('');
                        setOutcomeFilter('');
                        setStatusFilter('');
                        fetchExecutions();
                      }}
                      fontWeight="600"
                    >
                      Reset
                    </Button>
                  </Flex>

                  {/* Table */}
                  <Box overflowX="auto" border="1px solid #e8ecf1" borderRadius="8px">
                    <Table variant="simple" size="sm">
                      <Thead bg="#fafbfc">
                        <Tr>
                          <Th {...TH_STYLE}>ID</Th>
                          <Th {...TH_STYLE}>Patient</Th>
                          <Th {...TH_STYLE}>Surgery</Th>
                          <Th {...TH_STYLE}>Outcome</Th>
                          <Th {...TH_STYLE}>Status</Th>
                          <Th {...TH_STYLE}>Complications</Th>
                          <Th {...TH_STYLE}>Date</Th>
                          <Th {...TH_STYLE}>Actions</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {filteredExecutions.map((execution) => (
                          <Tr
                            key={execution.execution_id}
                            borderBottom="1px solid #f0f2f5"
                            _hover={{ bg: '#f8f9fb' }}
                          >
                            <Td fontWeight="600" color="blue.600">#{execution.execution_id}</Td>
                            <Td>
                              <Box>
                                <Text fontWeight="600" color="gray.900">{execution.patient_name}</Text>
                                <Text fontSize="xs" color="gray.500">ID: {execution.patient_id}</Text>
                              </Box>
                            </Td>
                            <Td>
                              <Box>
                                <Text fontWeight="500" color="gray.900">{execution.surgery_name}</Text>
                                <Text fontSize="xs" color="gray.500">Order #{execution.order_id}</Text>
                              </Box>
                            </Td>
                            <Td>{getOutcomeBadge(execution.outcome)}</Td>
                            <Td>{getStatusBadge(execution.patient_status)}</Td>
                            <Td>
                              <Tooltip label={execution.complications || 'No complications'}>
                                <Text noOfLines={1} maxW="200px" color="gray.700" fontSize="sm">
                                  {execution.complications || '-'}
                                </Text>
                              </Tooltip>
                            </Td>
                            <Td fontSize="sm" color="gray.700">
                              {new Date(execution.created_at).toLocaleDateString()}
                            </Td>
                            <Td>
                              <Flex gap={1}>
                                <Tooltip label="View Details">
                                  <IconButton
                                    icon={<ViewIcon />}
                                    size="sm"
                                    variant="ghost"
                                    colorScheme="blue"
                                    onClick={() => openViewModal(execution)}
                                    aria-label="View"
                                  />
                                </Tooltip>
                              </Flex>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                    {filteredExecutions.length === 0 && (
                      <Box textAlign="center" py={12}>
                        <Text color="gray.500" fontSize="lg">No surgery executions found</Text>
                      </Box>
                    )}
                  </Box>
                </VStack>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Card>

        {/* Edit Modal */}
        <Modal isOpen={isEditOpen} onClose={onEditClose} size="xl">
          <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(5px)" />
          <ModalContent borderRadius="12px" boxShadow="0 20px 25px -5px rgba(0,0,0,0.1)">
            <ModalHeader 
              bg="blue.50" 
              borderBottom="2px solid" 
              borderColor="blue.100"
              py={6}
              fontSize="xl"
              fontWeight="700"
              color="gray.900"
            >
              Edit Surgery Execution
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody py={6}>
              <VStack spacing={6}>
                <FormControl>
                  <FormLabel fontWeight="600" color="gray.700">Intra-operative Observations</FormLabel>
                  <Textarea
                    value={formData.intra_op_observations}
                    onChange={(e) => setFormData({ ...formData, intra_op_observations: e.target.value })}
                    borderColor="gray.200"
                    focusBorderColor="blue.500"
                    _hover={{ borderColor: "gray.300" }}
                    rows={4}
                  />
                </FormControl>
                <FormControl>
                  <FormLabel fontWeight="600" color="gray.700">Complications</FormLabel>
                  <Textarea
                    value={formData.complications}
                    onChange={(e) => setFormData({ ...formData, complications: e.target.value })}
                    borderColor="gray.200"
                    focusBorderColor="blue.500"
                    _hover={{ borderColor: "gray.300" }}
                    rows={4}
                  />
                </FormControl>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                  <FormControl>
                    <FormLabel fontWeight="600" color="gray.700" mb={3}>Outcome</FormLabel>
                    <RadioGroup
                      value={formData.outcome}
                      onChange={(value) => setFormData({ ...formData, outcome: value })}
                    >
                      <Stack direction="column" spacing={3}>
                        <Radio value="Successful" colorScheme="green">Successful</Radio>
                        <Radio value="Complicated" colorScheme="orange">Complicated</Radio>
                        <Radio value="Failed" colorScheme="red">Failed</Radio>
                      </Stack>
                    </RadioGroup>
                  </FormControl>
                  <FormControl>
                    <FormLabel fontWeight="600" color="gray.700" mb={3}>Patient Status</FormLabel>
                    <RadioGroup
                      value={formData.patient_status}
                      onChange={(value) => setFormData({ ...formData, patient_status: value })}
                    >
                      <Stack direction="column" spacing={3}>
                        <Radio value="Stable" colorScheme="green">Stable</Radio>
                        <Radio value="Critical" colorScheme="red">Critical</Radio>
                        <Radio value="Deceased" colorScheme="gray">Deceased</Radio>
                      </Stack>
                    </RadioGroup>
                  </FormControl>
                </SimpleGrid>
                <FormControl>
                  <FormLabel fontWeight="600" color="gray.700">Post-operative Plan</FormLabel>
                  <Textarea
                    value={formData.post_op_plan}
                    onChange={(e) => setFormData({ ...formData, post_op_plan: e.target.value })}
                    borderColor="gray.200"
                    focusBorderColor="blue.500"
                    _hover={{ borderColor: "gray.300" }}
                    rows={3}
                  />
                </FormControl>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} width="100%">
                  <FormControl>
                    <FormLabel fontWeight="600" color="gray.700">Procedure Notes</FormLabel>
                    <Textarea
                      value={formData.procedure_notes}
                      onChange={(e) => setFormData({ ...formData, procedure_notes: e.target.value })}
                      borderColor="gray.200"
                      focusBorderColor="blue.500"
                      _hover={{ borderColor: "gray.300" }}
                      rows={3}
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontWeight="600" color="gray.700">Surgeon Notes</FormLabel>
                    <Textarea
                      value={formData.surgon_notes}
                      onChange={(e) => setFormData({ ...formData, surgon_notes: e.target.value })}
                      borderColor="gray.200"
                      focusBorderColor="blue.500"
                      _hover={{ borderColor: "gray.300" }}
                      rows={3}
                    />
                  </FormControl>
                </SimpleGrid>
                <FormControl>
                  <FormLabel fontWeight="600" color="gray.700">Additional Notes</FormLabel>
                  <Textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    borderColor="gray.200"
                    focusBorderColor="blue.500"
                    _hover={{ borderColor: "gray.300" }}
                    rows={3}
                  />
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter borderTop="1px solid" borderColor="gray.200" bg="gray.50" gap={3}>
              <Button 
                variant="outline" 
                colorScheme="gray"
                onClick={onEditClose}
                fontWeight="600"
              >
                Cancel
              </Button>
              <Button 
                colorScheme="blue" 
                onClick={handleUpdateExecution}
                isLoading={isSubmitting}
                fontWeight="600"
              >
                Save Changes
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Progress Notes Modal */}
        <Modal isOpen={isProgressNotesOpen} onClose={onProgressNotesClose} size="md">
          <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(5px)" />
          <ModalContent borderRadius="12px" boxShadow="0 20px 25px -5px rgba(0,0,0,0.1)">
            <ModalHeader 
              bg="orange.50" 
              borderBottom="2px solid" 
              borderColor="orange.200"
              py={6}
              fontSize="xl"
              fontWeight="700"
              color="gray.900"
            >
              Add Progress Notes
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody py={6}>
              <VStack spacing={4}>
                <FormControl>
                  <FormLabel fontWeight="600" color="gray.700">Progress Update</FormLabel>
                  <Textarea
                    value={progressNotes}
                    onChange={(e) => setProgressNotes(e.target.value)}
                    placeholder="Enter your progress notes here... (will be timestamped automatically)"
                    rows={6}
                    borderColor="gray.200"
                    focusBorderColor="orange.500"
                    _hover={{ borderColor: "gray.300" }}
                  />
                  <Text fontSize="xs" color="gray.500" mt={2} fontWeight="500">
                    💡 A timestamp will be automatically added to your note
                  </Text>
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter borderTop="1px solid" borderColor="gray.200" bg="gray.50" gap={3}>
              <Button 
                variant="outline"
                colorScheme="gray"
                onClick={onProgressNotesClose}
                fontWeight="600"
              >
                Cancel
              </Button>
              <Button 
                colorScheme="orange" 
                onClick={handleAddProgressNotes}
                fontWeight="600"
              >
                + Add Note
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* View Modal */}
        <Modal isOpen={isViewOpen} onClose={onViewClose} size="lg">
          <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(5px)" />
          <ModalContent borderRadius="12px" boxShadow="0 20px 25px -5px rgba(0,0,0,0.1)">
            <ModalHeader 
              bg="blue.50" 
              borderBottom="2px solid" 
              borderColor="blue.100"
              py={6}
              fontSize="xl"
              fontWeight="700"
              color="gray.900"
            >
              Execution Details
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody py={6}>
              {selectedExecution && (
                <VStack align="stretch" spacing={6}>
                  <Box bg="gray.50" p={4} borderRadius="lg" border="1px solid" borderColor="gray.200">
                    <Flex align="center" gap={2} mb={3}>
                      <Box fontSize="lg"></Box>
                      <Text fontWeight="700" color="gray.900">Patient Information</Text>
                    </Flex>
                    <SimpleGrid columns={2} spacing={3}>
                      <Box>
                        <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" mb={1}>Name</Text>
                        <Text fontWeight="600" color="gray.900">{selectedExecution.patient_name}</Text>
                      </Box>
                      <Box>
                        <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" mb={1}>Patient ID</Text>
                        <Text fontWeight="600" color="gray.900">{selectedExecution.patient_id}</Text>
                      </Box>
                      <Box>
                        <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" mb={1}>Surgery</Text>
                        <Text fontWeight="600" color="gray.900">{selectedExecution.surgery_name}</Text>
                      </Box>
                      <Box>
                        <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" mb={1}>Order #</Text>
                        <Text fontWeight="600" color="blue.600">#{selectedExecution.order_id}</Text>
                      </Box>
                    </SimpleGrid>
                  </Box>
                  
                  <Box>
                    <Flex align="center" gap={2} mb={4}>
                      <Box fontSize="lg"></Box>
                      <Text fontWeight="700" color="gray.900">Procedure Details</Text>
                    </Flex>
                    <SimpleGrid columns={2} spacing={4}>
                      <Box>
                        <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" mb={1}>Outcome</Text>
                        {getOutcomeBadge(selectedExecution.outcome)}
                      </Box>
                      <Box>
                        <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" mb={1}>Patient Status</Text>
                        {getStatusBadge(selectedExecution.patient_status)}
                      </Box>
                    </SimpleGrid>
                  </Box>
                  
                  {selectedExecution.intra_op_observations && (
                    <Box>
                      <Text fontWeight="600" color="gray.900" mb={2}>Intra-operative Observations</Text>
                      <Box p={3} bg="gray.50" borderRadius="md" borderLeft="4px solid" borderColor="blue.500">
                        <Text fontSize="sm" color="gray.700">{selectedExecution.intra_op_observations}</Text>
                      </Box>
                    </Box>
                  )}
                  
                  {selectedExecution.complications && (
                    <Box>
                      <Text fontWeight="600" color="gray.900" mb={2}>Complications</Text>
                      <Box p={3} bg="red.50" borderRadius="md" borderLeft="4px solid" borderColor="red.500">
                        <Text fontSize="sm" color="gray.700">{selectedExecution.complications}</Text>
                      </Box>
                    </Box>
                  )}
                  
                  {selectedExecution.post_op_plan && (
                    <Box>
                      <Text fontWeight="600" color="gray.900" mb={2}>Post-operative Plan</Text>
                      <Box p={3} bg="green.50" borderRadius="md" borderLeft="4px solid" borderColor="green.500">
                        <Text fontSize="sm" color="gray.700">{selectedExecution.post_op_plan}</Text>
                      </Box>
                    </Box>
                  )}
                  
                  {selectedExecution.procedure_notes && (
                    <Box>
                      <Text fontWeight="600" color="gray.900" mb={2}>Procedure Notes</Text>
                      <Box p={3} bg="gray.50" borderRadius="md">
                        <Text fontSize="sm" color="gray.700">{selectedExecution.procedure_notes}</Text>
                      </Box>
                    </Box>
                  )}
                  
                  {selectedExecution.surgon_notes && (
                    <Box>
                      <Text fontWeight="600" color="gray.900" mb={2}>Surgeon Notes</Text>
                      <Box p={3} bg="gray.50" borderRadius="md">
                        <Text fontSize="sm" color="gray.700">{selectedExecution.surgon_notes}</Text>
                      </Box>
                    </Box>
                  )}
                  
                  {selectedExecution.notes && (
                    <Box>
                      <Text fontWeight="600" color="gray.900" mb={2}>Additional Notes</Text>
                      <Box p={3} bg="gray.50" borderRadius="md">
                        <Text fontSize="sm" color="gray.700">{selectedExecution.notes}</Text>
                      </Box>
                    </Box>
                  )}
                  
                  
                  <Divider />
                  
                  <Box bg="gray.50" p={4} borderRadius="lg" border="1px solid" borderColor="gray.200">
                    <Flex justify="space-between" align="center">
                      <Box>
                        <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" mb={1}>Created</Text>
                        <Text fontSize="sm" color="gray.700">{new Date(selectedExecution.created_at).toLocaleString()}</Text>
                      </Box>
                      <Box>
                        <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" mb={1}>Last Updated</Text>
                        <Text fontSize="sm" color="gray.700">{new Date(selectedExecution.updated_at).toLocaleString()}</Text>
                      </Box>
                    </Flex>
                  </Box>
                </VStack>
              )}
            </ModalBody>
            <ModalFooter borderTop="1px solid" borderColor="gray.200" bg="gray.50">
              <Button 
                onClick={onViewClose}
                fontWeight="600"
              >
                Close
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Delete Confirmation Dialog */}
        <AlertDialog
          isOpen={isDeleteOpen}
          leastDestructiveRef={cancelRef}
          onClose={onDeleteClose}
        >
          <AlertDialogOverlay bg="blackAlpha.300" backdropFilter="blur(5px)" />
          <AlertDialogContent borderRadius="12px" boxShadow="0 20px 25px -5px rgba(0,0,0,0.1)">
            <AlertDialogHeader 
              fontSize="lg" 
              fontWeight="700"
              color="gray.900"
              bg="red.50"
              borderBottom="2px solid"
              borderColor="red.100"
              py={6}
            >
              Delete Surgery Execution
            </AlertDialogHeader>

            <AlertDialogBody py={6}>
              <VStack spacing={4}>
                <Box bg="red.50" p={4} borderRadius="lg" border="1px solid" borderColor="red.200">
                  <Flex gap={3}>
                    <Box fontSize="2xl"></Box>
                    <Box>
                      <Text fontWeight="700" color="gray.900" mb={1}>
                        Permanent Action
                      </Text>
                      <Text color="gray.700" fontSize="sm">
                        Are you sure you want to delete this execution record? This action cannot be undone.
                      </Text>
                    </Box>
                  </Flex>
                </Box>
              </VStack>
            </AlertDialogBody>

            <AlertDialogFooter borderTop="1px solid" borderColor="gray.200" bg="gray.50" gap={3}>
              <Button 
                ref={cancelRef} 
                onClick={onDeleteClose}
                variant="outline"
                colorScheme="gray"
                fontWeight="600"
              >
                Keep It
              </Button>
              <Button 
                colorScheme="red" 
                onClick={handleDeleteExecution} 
                isLoading={isSubmitting}
                fontWeight="600"
              >
                Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </VStack>
    </Box>
  );
};

export default SurgeryExecution;