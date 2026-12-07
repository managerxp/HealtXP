// preSurgeryVitals.jsx - without moment dependency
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
  Button,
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
  Textarea,
  Grid,
  GridItem,
  Card,
  CardBody,
  Text,
  Badge,
  HStack,
  VStack,
  Divider,
  Spinner,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useDisclosure,
  Tooltip,
  Flex,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  SimpleGrid,
  Checkbox,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
} from '@chakra-ui/react';
import {
  AddIcon,
  EditIcon,
  DeleteIcon,
  ViewIcon,
  SearchIcon
} from '@chakra-ui/icons';
import axios from 'axios';
import { IoIosRefresh } from "react-icons/io";
import {
  CARD_BOX,
  TH_STYLE,
  BTN_PRIMARY,
  SurgeryPageHeader,
} from './surgeryUiTheme';

// Helper function to format date
const formatDate = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleString('en-US', {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

// Helper function to check if date is today
const isToday = (dateString) => {
  const date = new Date(dateString);
  const today = new Date();
  return date.toDateString() === today.toDateString();
};

const API_BASE_URL = import.meta.env.VITE_API_URL;

const PreSurgeryVitals = () => {
  const [vitals, setVitals] = useState([]);
  const [surgeryOrders, setSurgeryOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [selectedVitals, setSelectedVitals] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedRow, setExpandedRow] = useState(null);
  const [formData, setFormData] = useState({
    order_id: '',
    patient_id: '',
    recorded_by: '',
    vitas: {
      blood_pressure: { systolic: '', diastolic: '' },
      heart_rate: '',
      respiratory_rate: '',
      temperature: '',
      oxygen_saturation: '',
      blood_glucose: '',
      weight: '',
      height: '',
      bmi: '',
    },
    additional_observations: {
      allergies: '',
      medications: '',
      medical_history: '',
      physical_examination: '',
      lab_results: '',
      notes: '',
    },
    is_ot_reshedule_required: false,
    reason_for_reschedule: '',
  });

  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure();
  const cancelRef = React.useRef();
  const toast = useToast();

  // Fetch all vitals
  const fetchVitals = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/pre-surgery-vitals`);
      setVitals(response.data.data);
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to fetch vitals',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch OT-Scheduled surgery orders
  const fetchSurgeryOrders = async () => {
    setLoadingOrders(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/surgery-orders/ot-scheduled`);
      setSurgeryOrders(response.data.data || []);
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to fetch surgery orders',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    fetchVitals();
    fetchSurgeryOrders();
  }, []);

  // Handle form input changes
  const handleInputChange = (section, field, value) => {
    if (section === 'reschedule') {
      setFormData({
        ...formData,
        [field]: value,
      });
    } else if (section === 'vitas') {
      if (field === 'blood_pressure_systolic') {
        setFormData({
          ...formData,
          vitas: {
            ...formData.vitas,
            blood_pressure: {
              ...formData.vitas.blood_pressure,
              systolic: value,
            },
          },
        });
      } else if (field === 'blood_pressure_diastolic') {
        setFormData({
          ...formData,
          vitas: {
            ...formData.vitas,
            blood_pressure: {
              ...formData.vitas.blood_pressure,
              diastolic: value,
            },
          },
        });
      } else {
        setFormData({
          ...formData,
          vitas: {
            ...formData.vitas,
            [field]: value,
          },
        });
      }
    } else if (section === 'additional_observations') {
      setFormData({
        ...formData,
        additional_observations: {
          ...formData.additional_observations,
          [field]: value,
        },
      });
    } else {
      setFormData({
        ...formData,
        [field]: value,
      });
    }
  };

  // Calculate BMI
  const calculateBMI = () => {
    const weight = parseFloat(formData.vitas.weight);
    const height = parseFloat(formData.vitas.height);
    if (weight && height && height > 0) {
      const bmi = weight / ((height / 100) ** 2);
      setFormData({
        ...formData,
        vitas: {
          ...formData.vitas,
          bmi: bmi.toFixed(1),
        },
      });
    }
  };

  // Create or update vitals
  const handleSubmit = async () => {
    try {
      if (selectedVitals) {
        await axios.put(`${API_BASE_URL}/pre-surgery-vitals/${selectedVitals.id}`, formData);
        toast({
          title: 'Success',
          description: 'Vitals updated successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
      } else {
        await axios.post(`${API_BASE_URL}/pre-surgery-vitals`, formData);
        toast({
          title: 'Success',
          description: 'Vitals recorded successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
      }
      fetchVitals();
      onClose();
      resetForm();
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Operation failed',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    }
  };

  // Delete vitals
  const handleDelete = async () => {
    try {
      await axios.delete(`${API_BASE_URL}/pre-surgery-vitals/${selectedVitals.id}`);
      toast({
        title: 'Success',
        description: 'Vitals deleted successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      fetchVitals();
      onDeleteClose();
      resetForm();
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Delete failed',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    }
  };

  // Reset form
  const resetForm = () => {
    setSelectedVitals(null);
    setSelectedOrder(null);
    setFormData({
      order_id: '',
      patient_id: '',
      recorded_by: '',
      vitas: {
        blood_pressure: { systolic: '', diastolic: '' },
        heart_rate: '',
        respiratory_rate: '',
        temperature: '',
        oxygen_saturation: '',
        blood_glucose: '',
        weight: '',
        height: '',
        bmi: '',
      },
      additional_observations: {
        allergies: '',
        medications: '',
        medical_history: '',
        physical_examination: '',
        lab_results: '',
        notes: '',
      },
      is_ot_reshedule_required: false,
      reason_for_reschedule: '',
    });
  };

  // Edit vitals
  const handleEdit = (vital) => {
    setSelectedVitals(vital);
    setSelectedOrder(null);
    setFormData({
      order_id: vital.order_id,
      patient_id: vital.patient_id,
      recorded_by: vital.recorded_by || '',
      vitas: {
        blood_pressure: vital.vitas?.blood_pressure || { systolic: '', diastolic: '' },
        heart_rate: vital.vitas?.heart_rate || '',
        respiratory_rate: vital.vitas?.respiratory_rate || '',
        temperature: vital.vitas?.temperature || '',
        oxygen_saturation: vital.vitas?.oxygen_saturation || '',
        blood_glucose: vital.vitas?.blood_glucose || '',
        weight: vital.vitas?.weight || '',
        height: vital.vitas?.height || '',
        bmi: vital.vitas?.bmi || '',
      },
      additional_observations: {
        allergies: vital.additional_observations?.allergies || '',
        medications: vital.additional_observations?.medications || '',
        medical_history: vital.additional_observations?.medical_history || '',
        physical_examination: vital.additional_observations?.physical_examination || '',
        lab_results: vital.additional_observations?.lab_results || '',
        notes: vital.additional_observations?.notes || '',
      },
      is_ot_reshedule_required: vital.is_ot_reshedule_required || false,
      reason_for_reschedule: vital.reason_for_reschedule || '',
    });
    onOpen();
  };

  // Record vitals for scheduled surgery order
  const handleRecordVitalsForOrder = (order) => {
    setSelectedOrder(order);
    setSelectedVitals(null);
    setFormData({
      order_id: order.order_id || '',
      patient_id: order.patient_id || '',
      recorded_by: '',
      vitas: {
        blood_pressure: { systolic: '', diastolic: '' },
        heart_rate: '',
        respiratory_rate: '',
        temperature: '',
        oxygen_saturation: '',
        blood_glucose: '',
        weight: '',
        height: '',
        bmi: '',
      },
      additional_observations: {
        allergies: '',
        medications: '',
        medical_history: '',
        physical_examination: '',
        lab_results: '',
        notes: order.notes || '',
      },
      is_ot_reshedule_required: false,
      reason_for_reschedule: '',
    });
    onOpen();
  };

  // Filter vitals based on search
  const filteredVitals = vitals.filter(vital =>
    `${vital.patient_first_name} ${vital.patient_last_name}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
    vital.order_id.toString().includes(searchTerm)
  );

  // Get vital status color
  const getVitalStatusColor = (vital) => {
    const bpSystolic = vital.vitas?.blood_pressure?.systolic;
    if (bpSystolic > 140 || bpSystolic < 90) return 'red';
    return 'green';
  };

  // Helper functions to check if values are abnormal
  const isAbnormalBPSystolic = (value) => value > 140 || value < 90;
  const isAbnormalBPDiastolic = (value) => value > 90 || value < 60;
  const isAbnormalHeartRate = (value) => value > 100 || value < 60;
  const isAbnormalRespiratoryRate = (value) => value > 20 || value < 12;
  const isAbnormalTemperature = (value) => value > 99.5 || value < 97;
  const isAbnormalOxygenSaturation = (value) => value < 95;
  const isAbnormalBloodGlucose = (value) => value > 180 || value < 70;

  const getAbnormalStatus = (isAbnormal) => {
    return isAbnormal ? 'red' : 'green';
  };

  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        {/* Header */}
        <SurgeryPageHeader
          title="Pre-Surgery Vitals Management"
          count={vitals.length}
          subtitle="Manage and monitor patient pre-surgery vital signs"
          rightContent={
            <Button
              leftIcon={<AddIcon boxSize={2.5} />}
              {...BTN_PRIMARY}
              onClick={() => {
                resetForm();
                onOpen();
              }}
            >
              Record New Vitals
            </Button>
          }
        />

        {/* Statistics Cards */}
        <SimpleGrid columns={{ base: 1, md: 4 }} spacing="12px">
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Total Records</Text>
            <Text fontSize="22px" fontWeight="700" color="#1a73e8" mt={1}>{vitals.length}</Text>
            <Text fontSize="11px" color="#7f8c9b">All time</Text>
          </Box>
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Today's Records</Text>
            <Text fontSize="22px" fontWeight="700" color="#27ae60" mt={1}>
              {vitals.filter(v => isToday(v.recorded_at)).length}
            </Text>
            <Text fontSize="11px" color="#7f8c9b">Last 24 hours</Text>
          </Box>
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Average Heart Rate</Text>
            <Text fontSize="22px" fontWeight="700" color="#7c3aed" mt={1}>
              {Math.round(vitals.reduce((acc, v) => acc + (parseInt(v.vitas?.heart_rate) || 0), 0) / (vitals.length || 1)) || 0}
            </Text>
            <Text fontSize="11px" color="#7f8c9b">BPM</Text>
          </Box>
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Avg Oxygen Level</Text>
            <Text fontSize="22px" fontWeight="700" color="#d97706" mt={1}>
              {Math.round(vitals.reduce((acc, v) => acc + (parseInt(v.vitas?.oxygen_saturation) || 0), 0) / (vitals.length || 1)) || 0}%
            </Text>
            <Text fontSize="11px" color="#7f8c9b">SpO2</Text>
          </Box>
        </SimpleGrid>

        {/* Tabs Section - Pending Vitals and History */}
        <Card {...CARD_BOX}>
          <CardBody p={3}>
            <Tabs variant="enclosed" colorScheme="blue">
              <TabList mb="12px" bg="#fafbfc" borderBottom="1px solid #e8ecf1">
                <Tab fontSize="13px" fontWeight="600" _selected={{ color: '#1a73e8', bg: 'white', borderColor: '#e8ecf1' }}>
                  Pending Vitals - OT Scheduled
                </Tab>
                <Tab fontSize="13px" fontWeight="600" _selected={{ color: '#1a73e8', bg: 'white', borderColor: '#e8ecf1' }}>
                  History
                </Tab>
              </TabList>

              <TabPanels>
                {/* Pending Vitals Tab */}
                <TabPanel p={0}>
                  <Box overflowX="auto">
                    <Table variant="simple" size="sm">
                      <Thead bg="#fafbfc">
                        <Tr>
                          <Th {...TH_STYLE}>Order ID</Th>
                          <Th {...TH_STYLE}>Patient Name</Th>
                          <Th {...TH_STYLE}>Age</Th>
                          <Th {...TH_STYLE}>Gender</Th>
                          <Th {...TH_STYLE}>Surgery</Th>
                          <Th {...TH_STYLE}>Priority</Th>
                          <Th {...TH_STYLE}>Status</Th>
                          <Th {...TH_STYLE}>Notes</Th>
                          <Th {...TH_STYLE}>Action</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {loadingOrders ? (
                          <Tr>
                            <Td colSpan={9} textAlign="center" py={4}>
                              <Spinner size="sm" />
                            </Td>
                          </Tr>
                        ) : surgeryOrders.length === 0 ? (
                          <Tr>
                            <Td colSpan={9} textAlign="center" py={4} color="gray.500">
                              No OT-scheduled surgeries pending vitals
                            </Td>
                          </Tr>
                        ) : (
                          surgeryOrders.map((order) => (
                            <Tr key={order.order_id} _hover={{ bg: 'blue.50' }}>
                              <Td fontWeight="bold">{order.order_id}</Td>
                              <Td>
                                <Text fontWeight="medium">{order.patient_name}</Text>
                              </Td>
                              <Td>{order.patient_age}</Td>
                              <Td textTransform="capitalize">{order.patient_gender}</Td>
                              <Td>{order.surgery_name}</Td>
                              <Td>
                                <Badge colorScheme={
                                  order.priority === 'Emergency' ? 'red' :
                                  order.priority === 'Urgent' ? 'orange' :
                                  'green'
                                }>
                                  {order.priority}
                                </Badge>
                              </Td>
                              <Td>
                                <Badge colorScheme="blue">{order.status}</Badge>
                              </Td>
                              <Td fontSize="sm" color="gray.600">
                                {order.notes?.substring(0, 30)}
                                {order.notes?.length > 30 ? '...' : ''}
                              </Td>
                              <Td>
                                <Button
                                  size="sm"
                                  colorScheme="blue"
                                  onClick={() => handleRecordVitalsForOrder(order)}
                                  leftIcon={<AddIcon />}
                                >
                                  Record Vitals
                                </Button>
                              </Td>
                            </Tr>
                          ))
                        )}
                      </Tbody>
                    </Table>
                  </Box>
                </TabPanel>

                {/* History Tab */}
                <TabPanel>
                  <VStack spacing={4} align="stretch">
                    <HStack spacing={4} mb={4}>
                      <SearchIcon color="gray.400" />
                      <Input
                        placeholder="Search by patient name or order ID..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        size="md"
                        variant="filled"
                      />
                      <IconButton
                        icon={<IoIosRefresh/>}
                        onClick={fetchVitals}
                        isLoading={loading}
                        aria-label="Refresh"
                      />
                    </HStack>

                    <Box overflowX="auto">
                      <Table variant="simple" size="sm">
                        <Thead bg="#fafbfc">
                          <Tr>
                            <Th {...TH_STYLE}>ID</Th>
                            <Th {...TH_STYLE}>Order ID</Th>
                            <Th {...TH_STYLE}>Patient Name</Th>
                            <Th {...TH_STYLE}>BP (Sys/Dia)</Th>
                            <Th {...TH_STYLE}>HR</Th>
                            <Th {...TH_STYLE}>Temp</Th>
                            <Th {...TH_STYLE}>SpO2</Th>
                            <Th {...TH_STYLE}>RR</Th>
                            <Th {...TH_STYLE}>Blood Glucose</Th>
                            <Th {...TH_STYLE}>Recorded At</Th>
                            <Th {...TH_STYLE}>Reschedule</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {loading ? (
                            <Tr>
                              <Td colSpan={11} textAlign="center" py={4}>
                                <Spinner size="sm" />
                              </Td>
                            </Tr>
                          ) : filteredVitals.length === 0 ? (
                            <Tr>
                              <Td colSpan={11} textAlign="center" py={4} color="gray.500">
                                No vitals records found
                              </Td>
                            </Tr>
                          ) : (
                            filteredVitals.map((vital) => (
                              <Tr key={vital.id} _hover={{ bg: 'green.50' }}>
                                <Td fontWeight="bold" fontSize="sm">{vital.id}</Td>
                                <Td fontWeight="bold">{vital.order_id}</Td>
                                <Td>
                                  <VStack spacing={0} align="start">
                                    <Text fontWeight="medium">
                                      {vital.patient_first_name} {vital.patient_last_name}
                                    </Text>
                                    <Text fontSize="xs" color="gray.500">
                                      {vital.recorded_by_first_name && vital.recorded_by_last_name 
                                        ? `By: ${vital.recorded_by_first_name} ${vital.recorded_by_last_name}`
                                        : 'By: N/A'}
                                    </Text>
                                  </VStack>
                                </Td>
                                <Td>
                                  <Badge
                                    colorScheme={
                                      vital.vitas?.blood_pressure?.systolic > 140 ||
                                      vital.vitas?.blood_pressure?.systolic < 90
                                        ? 'red'
                                        : 'green'
                                    }
                                  >
                                    {vital.vitas?.blood_pressure?.systolic}/{vital.vitas?.blood_pressure?.diastolic}
                                  </Badge>
                                </Td>
                                <Td>
                                  <Badge
                                    colorScheme={
                                      vital.vitas?.heart_rate > 100 || vital.vitas?.heart_rate < 60
                                        ? 'red'
                                        : 'green'
                                    }
                                  >
                                    {vital.vitas?.heart_rate}
                                  </Badge>
                                </Td>
                                <Td>
                                  <Badge
                                    colorScheme={
                                      vital.vitas?.temperature > 99.5 || vital.vitas?.temperature < 97
                                        ? 'red'
                                        : 'green'
                                    }
                                  >
                                    {vital.vitas?.temperature}°F
                                  </Badge>
                                </Td>
                                <Td>
                                  <Badge
                                    colorScheme={
                                      vital.vitas?.oxygen_saturation < 95
                                        ? 'red'
                                        : 'green'
                                    }
                                  >
                                    {vital.vitas?.oxygen_saturation}%
                                  </Badge>
                                </Td>
                                <Td>
                                  <Badge
                                    colorScheme={
                                      vital.vitas?.respiratory_rate > 20 ||
                                      vital.vitas?.respiratory_rate < 12
                                        ? 'red'
                                        : 'green'
                                    }
                                  >
                                    {vital.vitas?.respiratory_rate}
                                  </Badge>
                                </Td>
                                <Td>
                                  <Badge
                                    colorScheme={
                                      vital.vitas?.blood_glucose > 180 ||
                                      vital.vitas?.blood_glucose < 70
                                        ? 'red'
                                        : 'green'
                                    }
                                  >
                                    {vital.vitas?.blood_glucose}
                                  </Badge>
                                </Td>
                                <Td fontSize="sm">{formatDate(vital.recorded_at)}</Td>
                                <Td>
                                  {vital.is_ot_reshedule_required ? (
                                    <Tooltip label={vital.reason_for_reschedule}>
                                      <Badge colorScheme="orange">Yes</Badge>
                                    </Tooltip>
                                  ) : (
                                    <Badge colorScheme="gray">No</Badge>
                                  )}
                                </Td>
                              </Tr>
                            ))
                          )}
                        </Tbody>
                      </Table>
                    </Box>
                  </VStack>
                </TabPanel>
              </TabPanels>
            </Tabs>
          </CardBody>
        </Card>

        {/* Create/Edit Modal */}
        <Modal isOpen={isOpen} onClose={onClose} size="xl" scrollBehavior="inside">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>
              {selectedVitals 
                ? 'Edit Vitals' 
                : selectedOrder 
                ? `Record Vitals - ${selectedOrder.patient_name}` 
                : 'Record New Vitals'
              }
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <VStack spacing={4}>
                <Grid templateColumns="repeat(2, 1fr)" gap={4} w="full">
                  <GridItem>
                    <FormControl isRequired>
                      <FormLabel>Order ID</FormLabel>
                      <Input
                        type="number"
                        value={formData.order_id}
                        onChange={(e) => handleInputChange('', 'order_id', e.target.value)}
                      />
                    </FormControl>
                  </GridItem>
                  <GridItem>
                    <FormControl isRequired>
                      <FormLabel>Patient ID</FormLabel>
                      <Input
                        type="number"
                        value={formData.patient_id}
                        onChange={(e) => handleInputChange('', 'patient_id', e.target.value)}
                      />
                    </FormControl>
                  </GridItem>
                </Grid>

                <Heading size="sm" alignSelf="start" mt={2}>Vital Signs</Heading>
                <Grid templateColumns="repeat(2, 1fr)" gap={4} w="full">
                  <GridItem>
                    <FormControl>
                      <Flex justify="space-between" align="center" mb={1}>
                        <FormLabel mb={0}>Blood Pressure (Systolic)</FormLabel>
                        {formData.vitas.blood_pressure.systolic && isAbnormalBPSystolic(parseInt(formData.vitas.blood_pressure.systolic)) && (
                          <Badge colorScheme="red">Abnormal</Badge>
                        )}
                      </Flex>
                      <Input
                        type="number"
                        placeholder="Systolic"
                        value={formData.vitas.blood_pressure.systolic}
                        onChange={(e) => handleInputChange('vitas', 'blood_pressure_systolic', e.target.value)}
                        borderColor={formData.vitas.blood_pressure.systolic && isAbnormalBPSystolic(parseInt(formData.vitas.blood_pressure.systolic)) ? 'red.500' : ''}
                        _focus={{borderColor: formData.vitas.blood_pressure.systolic && isAbnormalBPSystolic(parseInt(formData.vitas.blood_pressure.systolic)) ? 'red.500' : ''}}
                      />
                      <Text fontSize="xs" color="gray.500" mt={1}>Normal: 90-140 mmHg</Text>
                    </FormControl>
                  </GridItem>
                  <GridItem>
                    <FormControl>
                      <Flex justify="space-between" align="center" mb={1}>
                        <FormLabel mb={0}>Blood Pressure (Diastolic)</FormLabel>
                        {formData.vitas.blood_pressure.diastolic && isAbnormalBPDiastolic(parseInt(formData.vitas.blood_pressure.diastolic)) && (
                          <Badge colorScheme="red">Abnormal</Badge>
                        )}
                      </Flex>
                      <Input
                        type="number"
                        placeholder="Diastolic"
                        value={formData.vitas.blood_pressure.diastolic}
                        onChange={(e) => handleInputChange('vitas', 'blood_pressure_diastolic', e.target.value)}
                        borderColor={formData.vitas.blood_pressure.diastolic && isAbnormalBPDiastolic(parseInt(formData.vitas.blood_pressure.diastolic)) ? 'red.500' : ''}
                        _focus={{borderColor: formData.vitas.blood_pressure.diastolic && isAbnormalBPDiastolic(parseInt(formData.vitas.blood_pressure.diastolic)) ? 'red.500' : ''}}
                      />
                      <Text fontSize="xs" color="gray.500" mt={1}>Normal: 60-90 mmHg</Text>
                    </FormControl>
                  </GridItem>
                  <GridItem>
                    <FormControl>
                      <Flex justify="space-between" align="center" mb={1}>
                        <FormLabel mb={0}>Heart Rate (BPM)</FormLabel>
                        {formData.vitas.heart_rate && isAbnormalHeartRate(parseInt(formData.vitas.heart_rate)) && (
                          <Badge colorScheme="red">Abnormal</Badge>
                        )}
                      </Flex>
                      <Input
                        type="number"
                        value={formData.vitas.heart_rate}
                        onChange={(e) => handleInputChange('vitas', 'heart_rate', e.target.value)}
                        borderColor={formData.vitas.heart_rate && isAbnormalHeartRate(parseInt(formData.vitas.heart_rate)) ? 'red.500' : ''}
                        _focus={{borderColor: formData.vitas.heart_rate && isAbnormalHeartRate(parseInt(formData.vitas.heart_rate)) ? 'red.500' : ''}}
                      />
                      <Text fontSize="xs" color="gray.500" mt={1}>Normal: 60-100 BPM</Text>
                    </FormControl>
                  </GridItem>
                  <GridItem>
                    <FormControl>
                      <Flex justify="space-between" align="center" mb={1}>
                        <FormLabel mb={0}>Respiratory Rate</FormLabel>
                        {formData.vitas.respiratory_rate && isAbnormalRespiratoryRate(parseInt(formData.vitas.respiratory_rate)) && (
                          <Badge colorScheme="red">Abnormal</Badge>
                        )}
                      </Flex>
                      <Input
                        type="number"
                        value={formData.vitas.respiratory_rate}
                        onChange={(e) => handleInputChange('vitas', 'respiratory_rate', e.target.value)}
                        borderColor={formData.vitas.respiratory_rate && isAbnormalRespiratoryRate(parseInt(formData.vitas.respiratory_rate)) ? 'red.500' : ''}
                        _focus={{borderColor: formData.vitas.respiratory_rate && isAbnormalRespiratoryRate(parseInt(formData.vitas.respiratory_rate)) ? 'red.500' : ''}}
                      />
                      <Text fontSize="xs" color="gray.500" mt={1}>Normal: 12-20 breaths/min</Text>
                    </FormControl>
                  </GridItem>
                  <GridItem>
                    <FormControl>
                      <Flex justify="space-between" align="center" mb={1}>
                        <FormLabel mb={0}>Temperature (°F)</FormLabel>
                        {formData.vitas.temperature && isAbnormalTemperature(parseFloat(formData.vitas.temperature)) && (
                          <Badge colorScheme="red">Abnormal</Badge>
                        )}
                      </Flex>
                      <Input
                        type="number"
                        step="0.1"
                        value={formData.vitas.temperature}
                        onChange={(e) => handleInputChange('vitas', 'temperature', e.target.value)}
                        borderColor={formData.vitas.temperature && isAbnormalTemperature(parseFloat(formData.vitas.temperature)) ? 'red.500' : ''}
                        _focus={{borderColor: formData.vitas.temperature && isAbnormalTemperature(parseFloat(formData.vitas.temperature)) ? 'red.500' : ''}}
                      />
                      <Text fontSize="xs" color="gray.500" mt={1}>Normal: 97°F - 99.5°F</Text>
                    </FormControl>
                  </GridItem>
                  <GridItem>
                    <FormControl>
                      <Flex justify="space-between" align="center" mb={1}>
                        <FormLabel mb={0}>Oxygen Saturation (%)</FormLabel>
                        {formData.vitas.oxygen_saturation && isAbnormalOxygenSaturation(parseInt(formData.vitas.oxygen_saturation)) && (
                          <Badge colorScheme="red">Abnormal</Badge>
                        )}
                      </Flex>
                      <Input
                        type="number"
                        value={formData.vitas.oxygen_saturation}
                        onChange={(e) => handleInputChange('vitas', 'oxygen_saturation', e.target.value)}
                        borderColor={formData.vitas.oxygen_saturation && isAbnormalOxygenSaturation(parseInt(formData.vitas.oxygen_saturation)) ? 'red.500' : ''}
                        _focus={{borderColor: formData.vitas.oxygen_saturation && isAbnormalOxygenSaturation(parseInt(formData.vitas.oxygen_saturation)) ? 'red.500' : ''}}
                      />
                      <Text fontSize="xs" color="gray.500" mt={1}>Normal: ≥95%</Text>
                    </FormControl>
                  </GridItem>
                  <GridItem>
                    <FormControl>
                      <Flex justify="space-between" align="center" mb={1}>
                        <FormLabel mb={0}>Blood Glucose (mg/dL)</FormLabel>
                        {formData.vitas.blood_glucose && isAbnormalBloodGlucose(parseInt(formData.vitas.blood_glucose)) && (
                          <Badge colorScheme="red">Abnormal</Badge>
                        )}
                      </Flex>
                      <Input
                        type="number"
                        value={formData.vitas.blood_glucose}
                        onChange={(e) => handleInputChange('vitas', 'blood_glucose', e.target.value)}
                        borderColor={formData.vitas.blood_glucose && isAbnormalBloodGlucose(parseInt(formData.vitas.blood_glucose)) ? 'red.500' : ''}
                        _focus={{borderColor: formData.vitas.blood_glucose && isAbnormalBloodGlucose(parseInt(formData.vitas.blood_glucose)) ? 'red.500' : ''}}
                      />
                      <Text fontSize="xs" color="gray.500" mt={1}>Normal: 70-180 mg/dL</Text>
                    </FormControl>
                  </GridItem>
                </Grid>

                <Heading size="sm" alignSelf="start" mt={2}>Observations</Heading>
                <Grid templateColumns="repeat(1, 1fr)" gap={4} w="full">
                  <GridItem>
                    <FormLabel>Observation</FormLabel>
                    <Textarea
                      value={formData.additional_observations.physical_examination}
                      onChange={(e) => handleInputChange('additional_observations', 'physical_examination', e.target.value)}
                      placeholder="Enter observation..."
                    />
                  </GridItem>
                  <GridItem>
                    <FormLabel>Notes</FormLabel>
                    <Textarea
                      value={formData.additional_observations.notes}
                      onChange={(e) => handleInputChange('additional_observations', 'notes', e.target.value)}
                      placeholder="Enter notes..."
                    />
                  </GridItem>
                </Grid>

                <Heading size="sm" alignSelf="start" mt={4}>OT Status</Heading>
                <Grid templateColumns="repeat(1, 1fr)" gap={4} w="full">
                  <GridItem>
                    <FormControl display="flex" alignItems="center">
                      <Checkbox
                        isChecked={formData.is_ot_reshedule_required}
                        onChange={(e) => handleInputChange('reschedule', 'is_ot_reshedule_required', e.target.checked)}
                      />
                      <FormLabel htmlFor="reschedule-check" ml={2} mb={0}>
                        Mark for OT Reschedule
                      </FormLabel>
                    </FormControl>
                  </GridItem>
                  {formData.is_ot_reshedule_required && (
                    <GridItem>
                      <FormLabel>Reason for Reschedule</FormLabel>
                      <Textarea
                        value={formData.reason_for_reschedule}
                        onChange={(e) => handleInputChange('reschedule', 'reason_for_reschedule', e.target.value)}
                        placeholder="Enter reason for reschedule..."
                        borderColor="orange.300"
                        _focus={{borderColor: 'orange.500'}}
                      />
                    </GridItem>
                  )}
                </Grid>
              </VStack>
            </ModalBody>

            <ModalFooter>
              <Button variant="ghost" mr={3} onClick={onClose}>
                Cancel
              </Button>
              <Button colorScheme="blue" onClick={handleSubmit}>
                {selectedVitals ? 'Update' : 'Save Vitals'}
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
          <AlertDialogOverlay>
            <AlertDialogContent>
              <AlertDialogHeader fontSize="lg" fontWeight="bold">
                Delete Vitals Record
              </AlertDialogHeader>

              <AlertDialogBody>
                Are you sure you want to delete this vitals record? This action cannot be undone.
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
      </VStack>
    </Box>
  );
};

export default PreSurgeryVitals;