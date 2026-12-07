import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Flex,
  Card,
  CardHeader,
  CardBody,
  Text,
  Badge,
  Button,
  SimpleGrid,
  useToast,
  Spinner,
  Alert,
  AlertIcon,
  Avatar,
  VStack,
  HStack,
  Tag,
  TagLabel,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Icon,
  Divider,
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
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  IconButton,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Progress,
  useColorModeValue,
  Grid,
  GridItem
} from '@chakra-ui/react';
import { 
  FiUser, 
  FiClock, 
  FiAlertTriangle, 
  FiHeart, 
  FiActivity,
  FiArrowRight,
  FiCalendar,
  FiNavigation,
  FiSearch,
  FiFilter,
  FiPlus,
  FiEye,
  FiTrendingUp,
  FiTrendingDown,
  FiThermometer,
  FiWind,
  FiChevronLeft,
  FiChevronRight,
  FiChevronsLeft,
  FiChevronsRight,
  FiMoreVertical
} from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import {useAuth} from '../context/AuthContext';
const BaseUrl = import.meta.env.VITE_API_URL ;

const EmergencyPatientList = () => {
  const [patients, setPatients] = useState([]);
  const [recordedVitals, setRecordedVitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingVitals, setLoadingVitals] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  
  // Pagination states for patients
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const patientsPerPage = 5;
  
  // Pagination states for vitals
  const [vitalsCurrentPage, setVitalsCurrentPage] = useState(1);
  const [vitalsTotalPages, setVitalsTotalPages] = useState(1);
  const vitalsPerPage = 5;
  
  const toast = useToast();
  const navigate = useNavigate();
  
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');
  const hoverBg = useColorModeValue('gray.50', 'gray.700');

  useEffect(() => {
    fetchPatients();
    if (activeTab === 1) {
      fetchRecordedVitals();
    }
  }, [activeTab, currentPage]);

  const fetchPatients = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${BaseUrl}/emergency-patient/active?hospital_id=${hospitalId}`);
      const data = await response.json();
      
      if (data.success) {
        setPatients(data.data);
        setTotalPages(Math.ceil(data.data.length / patientsPerPage));
      }
    } catch (error) {
      console.error('Error fetching patients:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch patients',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchRecordedVitals = async () => {
    try {
      setLoadingVitals(true);
      const response = await fetch(`${BaseUrl}/emergency-vitals?hospital_id=${hospitalId}`);
      const data = await response.json();
      
      if (data.success) {
        setRecordedVitals(data.data);
        setVitalsTotalPages(Math.ceil(data.data.length / vitalsPerPage));
      }
    } catch (error) {
      console.error('Error fetching vital signs:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch vital signs',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingVitals(false);
    }
  };

  const getEmergencyColor = (type) => {
    const colors = {
      'Trauma': 'red',
      'Cardiac': 'red',
      'Respiratory': 'orange',
      'Neurological': 'purple',
      'Gastrointestinal': 'blue',
      'Other': 'gray'
    };
    return colors[type] || 'gray';
  };

  const getPriorityBadge = (patient) => {
    const priorityMap = {
      'Trauma': { label: 'High', color: 'red' },
      'Cardiac': { label: 'High', color: 'red' },
      'Respiratory': { label: 'Medium', color: 'orange' },
      'Neurological': { label: 'High', color: 'red' }
    };
    
    return priorityMap[patient.emergency_type] || { label: 'Medium', color: 'orange' };
  };

  const calculateDuration = (arrivalTime) => {
    const now = new Date();
    const arrival = new Date(arrivalTime);
    const diffMinutes = Math.round((now - arrival) / 60000);
    
    if (diffMinutes < 60) {
      return `${diffMinutes} min`;
    } else {
      const hours = Math.floor(diffMinutes / 60);
      const minutes = diffMinutes % 60;
      return `${hours}h ${minutes}m`;
    }
  };

  const handlePatientClick = (patient) => {
    navigate('/emergency/patient/vitals', { 
      state: { 
        patientData: patient,
        from: 'patient-list'
      } 
    });
  };

  const handleViewVitals = (vital) => {
    // Navigate to vitals view or show modal
    console.log('View vitals:', vital);
  };

  // Filter and paginate patients
  const filteredPatients = patients.filter(patient => {
    const matchesSearch = searchTerm === '' || 
      patient.temp_patent_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      patient.emergency_id.toString().includes(searchTerm);
    
    const matchesStatus = statusFilter === 'all' || patient.status === statusFilter;
    const matchesType = typeFilter === 'all' || patient.emergency_type === typeFilter;
    
    return matchesSearch && matchesStatus && matchesType;
  });

  const paginatedPatients = filteredPatients.slice(
    (currentPage - 1) * patientsPerPage,
    currentPage * patientsPerPage
  );

  const paginatedVitals = recordedVitals.slice(
    (vitalsCurrentPage - 1) * vitalsPerPage,
    vitalsCurrentPage * vitalsPerPage
  );

  const getStatusColor = (status) => {
    switch(status?.toLowerCase()) {
      case 'active': return 'green';
      case 'pending': return 'orange';
      case 'critical': return 'red';
      case 'discharged': return 'blue';
      default: return 'gray';
    }
  };

  const getVitalStatus = (vital) => {
    const bp = vital.vital_sign?.blood_pressure?.split('/');
    const systolic = parseInt(bp?.[0]) || 0;
    const diastolic = parseInt(bp?.[1]) || 0;
    const heartRate = vital.vital_sign?.heart_rate || 0;
    const oxygen = vital.vital_sign?.oxygen_saturation || 0;
    
    if (systolic > 180 || diastolic > 120 || heartRate > 120 || oxygen < 90) {
      return { label: 'Critical', color: 'red' };
    }
    if (systolic > 140 || diastolic > 90 || heartRate > 100 || oxygen < 95) {
      return { label: 'Warning', color: 'orange' };
    }
    return { label: 'Normal', color: 'green' };
  };

  const PaginationControls = ({ currentPage, totalPages, onPageChange, isVitals = false }) => (
    <Flex justify="space-between" align="center" mt={4}>
      <Text fontSize="sm" color="gray.600">
        Showing {isVitals ? vitalsPerPage : patientsPerPage} records per page
      </Text>
      <HStack spacing={2}>
        <IconButton
          size="sm"
          icon={<FiChevronsLeft />}
          onClick={() => onPageChange(1)}
          isDisabled={currentPage === 1}
          aria-label="First page"
        />
        <IconButton
          size="sm"
          icon={<FiChevronLeft />}
          onClick={() => onPageChange(currentPage - 1)}
          isDisabled={currentPage === 1}
          aria-label="Previous page"
        />
        <Text fontSize="sm" fontWeight="medium" minW="80px" textAlign="center">
          Page {currentPage} of {totalPages}
        </Text>
        <IconButton
          size="sm"
          icon={<FiChevronRight />}
          onClick={() => onPageChange(currentPage + 1)}
          isDisabled={currentPage === totalPages}
          aria-label="Next page"
        />
        <IconButton
          size="sm"
          icon={<FiChevronsRight />}
          onClick={() => onPageChange(totalPages)}
          isDisabled={currentPage === totalPages}
          aria-label="Last page"
        />
      </HStack>
    </Flex>
  );

  return (
    <Box minH="100vh" bg="gray.50" py={8}>
      <Container maxW="8xl">
        {/* Header */}
        <Box mb={8}>
          <Flex justify="space-between" align="center" mb={6}>
            <Box>
              <Heading as="h1" size="xl" color="gray.800" mb={2}>
                Emergency Department Management
              </Heading>
              <Text color="gray.600" fontSize="md">
                Monitor active patients and recorded vital signs
              </Text>
            </Box>
            <HStack spacing={4}>
              <Badge colorScheme="blue" fontSize="md" px={4} py={2} borderRadius="full">
                Active Patients: {patients.length}
              </Badge>
              <Badge colorScheme="green" fontSize="md" px={4} py={2} borderRadius="full">
                Recorded Vitals: {recordedVitals.length}
              </Badge>
            </HStack>
          </Flex>

          {/* Tabs */}
          <Tabs variant="enclosed" colorScheme="blue" index={activeTab} onChange={setActiveTab}>
            <TabList>
              <Tab fontWeight="semibold">
                <HStack spacing={2}>
                  <FiUser />
                  <Text>Active Patients</Text>
                  <Badge colorScheme="blue" borderRadius="full" fontSize="xs">
                    {patients.length}
                  </Badge>
                </HStack>
              </Tab>
              <Tab fontWeight="semibold">
                <HStack spacing={2}>
                  <FiActivity />
                  <Text>Recorded Vital Signs</Text>
                  <Badge colorScheme="green" borderRadius="full" fontSize="xs">
                    {recordedVitals.length}
                  </Badge>
                </HStack>
              </Tab>
            </TabList>

            <TabPanels mt={6}>
              {/* Active Patients Tab */}
              <TabPanel p={0}>
                {/* Filters and Search */}
                <Card shadow="sm" bg={bgColor} border="1px solid" borderColor={borderColor} mb={6}>
                  <CardBody>
                    <Grid templateColumns={{ base: '1fr', md: 'repeat(4, 1fr)' }} gap={4}>
                      <GridItem>
                        <InputGroup>
                          <InputLeftElement>
                            <Icon as={FiSearch} color="gray.400" />
                          </InputLeftElement>
                          <Input
                            placeholder="Search by name or ID..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                          />
                        </InputGroup>
                      </GridItem>
                      
                      <GridItem>
                        <Select
                          placeholder="Filter by status"
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                        >
                          <option value="all">All Status</option>
                          <option value="Active">Active</option>
                          <option value="Pending">Pending</option>
                          <option value="Critical">Critical</option>
                          <option value="Discharged">Discharged</option>
                        </Select>
                      </GridItem>
                      
                      <GridItem>
                        <Select
                          placeholder="Filter by emergency type"
                          value={typeFilter}
                          onChange={(e) => setTypeFilter(e.target.value)}
                        >
                          <option value="all">All Types</option>
                          <option value="Trauma">Trauma</option>
                          <option value="Cardiac">Cardiac</option>
                          <option value="Respiratory">Respiratory</option>
                          <option value="Neurological">Neurological</option>
                          <option value="Gastrointestinal">Gastrointestinal</option>
                          <option value="Other">Other</option>
                        </Select>
                      </GridItem>
                      
                      <GridItem>
                        <Button
                          leftIcon={<FiFilter />}
                          colorScheme="blue"
                          variant="outline"
                          w="full"
                          onClick={() => {
                            setSearchTerm('');
                            setStatusFilter('all');
                            setTypeFilter('all');
                          }}
                        >
                          Clear Filters
                        </Button>
                      </GridItem>
                    </Grid>
                  </CardBody>
                </Card>

                {/* Patients Table */}
                <Card shadow="sm" bg={bgColor} border="1px solid" borderColor={borderColor}>
                  <CardHeader borderBottom="1px solid" borderColor={borderColor}>
                    <Heading as="h3" size="md" color="gray.800">
                      Active Emergency Patients
                    </Heading>
                  </CardHeader>
                  
                  <CardBody p={0}>
                    {loading ? (
                      <Box py={20} textAlign="center">
                        <Spinner size="xl" color="blue.500" thickness="3px" />
                        <Text color="gray.600" mt={4}>Loading patients...</Text>
                      </Box>
                    ) : paginatedPatients.length === 0 ? (
                      <Box py={16} textAlign="center">
                        <Icon as={FiUser} w={16} h={16} color="gray.300" />
                        <Heading as="h3" size="md" color="gray.500" mt={4}>
                          No Patients Found
                        </Heading>
                        <Text color="gray.400">
                          {filteredPatients.length === 0 && patients.length > 0 
                            ? 'No patients match your filters' 
                            : 'There are no active patients in the emergency department'}
                        </Text>
                      </Box>
                    ) : (
                      <>
                        <Table variant="simple">
                          <Thead bg={hoverBg}>
                            <Tr>
                              <Th>Patient Information</Th>
                              <Th>Emergency Details</Th>
                              <Th>Arrival & Duration</Th>
                              <Th>Status</Th>
                              <Th>Actions</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {paginatedPatients.map((patient) => {
                              const priority = getPriorityBadge(patient);
                              
                              return (
                                <Tr 
                                  key={patient.emergency_id}
                                  _hover={{ bg: hoverBg }}
                                  cursor="pointer"
                                  onClick={() => handlePatientClick(patient)}
                                >
                                  <Td>
                                    <HStack spacing={3}>
                                      <Avatar
                                        size="md"
                                        name={patient.temp_patent_name}
                                        bg={`${getEmergencyColor(patient.emergency_type)}.100`}
                                        color={`${getEmergencyColor(patient.emergency_type)}.700`}
                                      />
                                      <Box>
                                        <Text fontWeight="semibold" color="gray.800">
                                          {patient.temp_patent_name}
                                        </Text>
                                        <Text fontSize="sm" color="gray.600">
                                          ID: EMG-{patient.emergency_id.toString().padStart(4, '0')}
                                        </Text>
                                        <Text fontSize="sm" color="gray.600">
                                          {patient.age}y • {patient.gender}
                                        </Text>
                                      </Box>
                                    </HStack>
                                  </Td>
                                  
                                  <Td>
                                    <VStack align="start" spacing={1}>
                                      <Badge
                                        colorScheme={getEmergencyColor(patient.emergency_type)}
                                        fontSize="xs"
                                        px={2}
                                        py={1}
                                      >
                                        {patient.emergency_type}
                                      </Badge>
                                      <Text fontSize="sm" color="gray.600">
                                        {patient.arrival_mode}
                                      </Text>
                                      <Text fontSize="sm" color="gray.600">
                                        Brought by: {patient.brought_by}
                                      </Text>
                                      <Badge
                                        colorScheme={priority.color}
                                        fontSize="xs"
                                        px={2}
                                        py={1}
                                      >
                                        {priority.label} Priority
                                      </Badge>
                                    </VStack>
                                  </Td>
                                  
                                  <Td>
                                    <VStack align="start" spacing={1}>
                                      <HStack spacing={1}>
                                        <Icon as={FiClock} color="gray.500" w={4} h={4} />
                                        <Text fontSize="sm" color="gray.800">
                                          {new Date(patient.arrival_datetime).toLocaleTimeString([], {
                                            hour: '2-digit',
                                            minute: '2-digit'
                                          })}
                                        </Text>
                                      </HStack>
                                      <Text fontSize="sm" color="gray.600">
                                        {new Date(patient.arrival_datetime).toLocaleDateString()}
                                      </Text>
                                      <HStack spacing={1}>
                                        <Icon as={FiCalendar} color="gray.500" w={4} h={4} />
                                        <Text fontSize="sm" color="gray.800" fontWeight="medium">
                                          {calculateDuration(patient.arrival_datetime)}
                                        </Text>
                                      </HStack>
                                    </VStack>
                                  </Td>
                                  
                                  <Td>
                                    <Badge
                                      colorScheme={getStatusColor(patient.status)}
                                      fontSize="sm"
                                      px={3}
                                      py={1}
                                      borderRadius="full"
                                    >
                                      {patient.status || 'Active'}
                                    </Badge>
                                    <Text fontSize="xs" color="gray.500" mt={1}>
                                      Vitals: {patient.vitals_status ? '✓ Recorded' : '⨯ Pending'}
                                    </Text>
                                  </Td>
                                  
                                  <Td>
                                    <Button
                                      rightIcon={<FiArrowRight />}
                                      colorScheme="blue"
                                      size="sm"
                                      variant="outline"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handlePatientClick(patient);
                                      }}
                                    >
                                      Record Vitals
                                    </Button>
                                  </Td>
                                </Tr>
                              );
                            })}
                          </Tbody>
                        </Table>
                        
                        <PaginationControls
                          currentPage={currentPage}
                          totalPages={Math.ceil(filteredPatients.length / patientsPerPage)}
                          onPageChange={setCurrentPage}
                        />
                      </>
                    )}
                  </CardBody>
                </Card>
              </TabPanel>

              {/* Recorded Vital Signs Tab */}
              <TabPanel p={0}>
                <Card shadow="sm" bg={bgColor} border="1px solid" borderColor={borderColor}>
                  <CardHeader borderBottom="1px solid" borderColor={borderColor}>
                    <Heading as="h3" size="md" color="gray.800">
                      Recorded Vital Signs History
                    </Heading>
                  </CardHeader>
                  
                  <CardBody p={0}>
                    {loadingVitals ? (
                      <Box py={20} textAlign="center">
                        <Spinner size="xl" color="blue.500" thickness="3px" />
                        <Text color="gray.600" mt={4}>Loading vital signs...</Text>
                      </Box>
                    ) : paginatedVitals.length === 0 ? (
                      <Box py={16} textAlign="center">
                        <Icon as={FiActivity} w={16} h={16} color="gray.300" />
                        <Heading as="h3" size="md" color="gray.500" mt={4}>
                          No Vital Signs Recorded
                        </Heading>
                        <Text color="gray.400">
                          No vital signs have been recorded yet
                        </Text>
                      </Box>
                    ) : (
                      <>
                        <Table variant="simple">
                          <Thead bg={hoverBg}>
                            <Tr>
                              <Th>Patient Information</Th>
                              <Th>Vital Signs</Th>
                              <Th>Vitals Status</Th>
                              <Th>Recorded Info</Th>
                              <Th>Remarks</Th>
                              <Th>Actions</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {paginatedVitals.map((vital) => {
                              const vitalStatus = getVitalStatus(vital);
                              
                              return (
                                <Tr key={vital.vital_id} _hover={{ bg: hoverBg }}>
                                  <Td>
                                    <VStack align="start" spacing={1}>
                                      <Text fontWeight="semibold" color="gray.800">
                                        {vital.patient_name}
                                      </Text>
                                      <Text fontSize="sm" color="gray.600">
                                        ID: EMG-{vital.emergency_id.toString().padStart(4, '0')}
                                      </Text>
                                      <Text fontSize="sm" color="gray.600">
                                        {vital.age}y • {vital.gender}
                                      </Text>
                                      <Badge
                                        colorScheme="gray"
                                        variant="subtle"
                                        fontSize="xs"
                                        px={2}
                                        py={1}
                                      >
                                        {vital.arrival_mode}
                                      </Badge>
                                    </VStack>
                                  </Td>
                                  
                                  <Td>
                                    <SimpleGrid columns={2} spacing={2} fontSize="sm">
                                      <Box>
                                        <Text color="gray.500">BP</Text>
                                        <Text fontWeight="medium">
                                          {vital.vital_sign?.blood_pressure || 'N/A'}
                                        </Text>
                                      </Box>
                                      <Box>
                                        <Text color="gray.500">HR</Text>
                                        <Text fontWeight="medium">
                                          {vital.vital_sign?.heart_rate || 'N/A'} bpm
                                        </Text>
                                      </Box>
                                      <Box>
                                        <Text color="gray.500">Temp</Text>
                                        <Text fontWeight="medium">
                                          {vital.vital_sign?.temperature || 'N/A'}°C
                                        </Text>
                                      </Box>
                                      <Box>
                                        <Text color="gray.500">SpO₂</Text>
                                        <Text fontWeight="medium">
                                          {vital.vital_sign?.oxygen_saturation || 'N/A'}%
                                        </Text>
                                      </Box>
                                      <Box>
                                        <Text color="gray.500">RR</Text>
                                        <Text fontWeight="medium">
                                          {vital.vital_sign?.respiratory_rate || 'N/A'}
                                        </Text>
                                      </Box>
                                      <Box>
                                        <Text color="gray.500">Pain</Text>
                                        <Text fontWeight="medium">
                                          {vital.vital_sign?.pain_level || '0'}/10
                                        </Text>
                                      </Box>
                                    </SimpleGrid>
                                  </Td>
                                  
                                  <Td>
                                    <Badge
                                      colorScheme={vitalStatus.color}
                                      fontSize="sm"
                                      px={3}
                                      py={1}
                                      borderRadius="full"
                                    >
                                      {vitalStatus.label}
                                    </Badge>
                                  </Td>
                                  
                                  <Td>
                                    <VStack align="start" spacing={1} fontSize="sm">
                                      <Text color="gray.800" fontWeight="medium">
                                        {new Date(vital.recorded_at).toLocaleTimeString([], {
                                          hour: '2-digit',
                                          minute: '2-digit'
                                        })}
                                      </Text>
                                      <Text color="gray.600">
                                        {new Date(vital.recorded_at).toLocaleDateString()}
                                      </Text>
                                      <Text color="gray.500" fontSize="xs">
                                        Recorded by: Staff #{vital.recorded_by}
                                      </Text>
                                    </VStack>
                                  </Td>
                                  
                                  <Td>
                                    <Text 
                                      fontSize="sm" 
                                      color="gray.600"
                                      noOfLines={2}
                                    >
                                      {vital.remarks || 'No remarks'}
                                    </Text>
                                  </Td>
                                  
                                  <Td>
                                    <Menu>
                                      <MenuButton
                                        as={IconButton}
                                        icon={<FiMoreVertical />}
                                        variant="ghost"
                                        size="sm"
                                      />
                                      <MenuList>
                                        <MenuItem icon={<FiEye />} onClick={() => handleViewVitals(vital)}>
                                          View Details
                                        </MenuItem>
                                        <MenuItem icon={<FiUser />}>
                                          View Patient
                                        </MenuItem>
                                      </MenuList>
                                    </Menu>
                                  </Td>
                                </Tr>
                              );
                            })}
                          </Tbody>
                        </Table>
                        
                        <PaginationControls
                          currentPage={vitalsCurrentPage}
                          totalPages={vitalsTotalPages}
                          onPageChange={setVitalsCurrentPage}
                          isVitals={true}
                        />
                      </>
                    )}
                  </CardBody>
                </Card>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Box>
      </Container>
    </Box>
  );
};

export default EmergencyPatientList;