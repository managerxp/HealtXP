import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  SimpleGrid,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  Button,
  Flex,
  Spinner,
  Badge,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Icon,
  useToast,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  Input,
  Select,
  HStack,
  VStack,
  useColorModeValue,
  Divider,
  Tag,
  TagLabel,
  Wrap,
  WrapItem
} from '@chakra-ui/react';
import {
  FaUserInjured,
  FaStethoscope,
  FaCalendarAlt,
  FaChartBar,
  FaPlus,
  FaSearch,
  FaFilter,
  FaBed,
  FaHome,
  FaShareSquare,
  FaClock,
  FaNotesMedical,
  FaAmbulance,
  FaVenusMars,
  FaCalendar,
  FaUserMd
} from 'react-icons/fa';
import axios from 'axios';
import ClinicalDecisionForm from './ClinicalDecisionForm';
import PendingPatientsList from './PendingPatientsList';
import { useAuth } from '../context/AuthContext';
const BaseUrl = import.meta.env.VITE_API_URL;

const ClinicalDecisionsDashboard = () => {
  const [pendingPatients, setPendingPatients] = useState([]);
  const [clinicalDecisions, setClinicalDecisions] = useState([]);
  const [todaysDecisions, setTodaysDecisions] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState({
    history: true,
    today: false
  });
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [filters, setFilters] = useState({
    decision_type: '',
    start_date: '',
    end_date: '',
    search: ''
  });
  const toast = useToast();

  const bgColor = useColorModeValue('white', 'gray.50');
  const cardBg = useColorModeValue('white', 'white');
  const borderColor = useColorModeValue('gray.200', 'gray.200');
  const primaryColor = '#3182CE';
  const secondaryColor = '#38B2AC';

  useEffect(() => {
    fetchPendingPatients();
    fetchClinicalDecisions();
    //fetchStats();
    fetchTodaysDecisions();
  }, []);

  const fetchPendingPatients = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/emergency-vitals/pending?hospital_id=${hospitalId}`);
      setPendingPatients(response.data.data || []);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch pending patients',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const fetchClinicalDecisions = async () => {
    try {
      setLoading(prev => ({ ...prev, history: true }));
      const response = await axios.get(`${BaseUrl}/emergency-clinical-decisions?hospital_id=${hospitalId}`, {
        params: filters
      });
      setClinicalDecisions(response.data.data || []);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch clinical decisions',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(prev => ({ ...prev, history: false }));
    }
  };

  const fetchTodaysDecisions = async () => {
    try {
      setLoading(prev => ({ ...prev, today: true }));
      const response = await axios.get(`${BaseUrl}/emergency-clinical-decisions/today?hospital_id=${hospitalId}`);
      setTodaysDecisions(response.data.data || []);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch today\'s decisions',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(prev => ({ ...prev, today: false }));
    }
  };

  // const fetchStats = async () => {
  //   try {
  //     const response = await axios.get('http://localhost:6100/api/emergency-clinical-decisions/stats');
  //     setStats(response.data.data);
  //   } catch (error) {
  //     console.error('Failed to fetch stats:', error);
  //   }
  // };

  const handlePatientSelect = (patient) => {
    setSelectedPatient(patient);
    setShowForm(true);
  };

  const handleDecisionSubmit = async (decisionData) => {
    try {
      const response = await axios.post(`${BaseUrl}/emergency-clinical-decisions`, decisionData);
      toast({
        title: 'Success',
        description: 'Clinical decision recorded successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      setShowForm(false);
      setSelectedPatient(null);
      fetchClinicalDecisions();
      fetchPendingPatients();
      //fetchStats();
      fetchTodaysDecisions();
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to submit decision',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const getDecisionTypeBadge = (type) => {
    const colors = {
      'Admitted': 'blue',
      'Discharged': 'green',
      'Referred': 'orange',
      'Observation': 'yellow',
      'Surgery': 'red',
      'ICU': 'purple',
      'Stepdown': 'teal',
      'AMA': 'gray'
    };
    const icons = {
      'Admitted': FaBed,
      'Discharged': FaHome,
      'Referred': FaShareSquare,
      'Observation': FaClock,
      'Surgery': FaStethoscope,
      'ICU': FaNotesMedical,
      'Stepdown': FaBed,
      'AMA': FaHome
    };
    return (
      <Badge
        colorScheme={colors[type] || 'gray'}
        display="flex"
        alignItems="center"
        gap={1}
        px={3}
        py={1}
        borderRadius="full"
      >
        <Icon as={icons[type] || FaStethoscope} boxSize={3} />
        {type}
      </Badge>
    );
  };

  const getConditionStatusBadge = (status) => {
    const colors = {
      'critical': 'red',
      'serious': 'orange',
      'stable': 'green',
      'improving': 'teal',
      'deteriorating': 'purple'
    };
    return (
      <Badge colorScheme={colors[status] || 'gray'} fontSize="xs">
        {status?.charAt(0).toUpperCase() + status?.slice(1)}
      </Badge>
    );
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatTime = (dateString) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (showForm && selectedPatient) {
    return (
      <ClinicalDecisionForm
        patient={selectedPatient}
        onSubmit={handleDecisionSubmit}
        onCancel={() => {
          setShowForm(false);
          setSelectedPatient(null);
        }}
      />
    );
  }

  return (
    <Box minH="100vh" bg={bgColor} py={8}>
      <Container maxW="container.xl">
        {/* Header */}
        <Flex justify="space-between" align="center" mb={8}>
          <Box>
            <Heading size="xl" color="gray.800" mb={2}>
              Clinical Decisions
            </Heading>
            <Text color="gray.600" fontSize="lg">
              Emergency Department Decision Management
            </Text>
          </Box>
         
        </Flex>

        {/* Stats Cards */}
        {stats && (
          <SimpleGrid columns={{ base: 1, md: 4 }} spacing={6} mb={8}>
            <Card bg={cardBg} border="1px" borderColor={borderColor} boxShadow="sm">
              <CardBody>
                <Stat>
                  <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                    Total Decisions
                  </StatLabel>
                  <StatNumber color="gray.800" fontSize="3xl" fontWeight="bold">
                    {stats.total}
                  </StatNumber>
                  <StatHelpText color="gray.500">
                    <Icon as={FaChartBar} mr={1} />
                    All time
                  </StatHelpText>
                </Stat>
              </CardBody>
            </Card>

            {stats.summary?.map((stat, index) => (
              <Card key={index} bg={cardBg} border="1px" borderColor={borderColor} boxShadow="sm">
                <CardBody>
                  <Stat>
                    <StatLabel color="gray.600" fontSize="sm" fontWeight="medium">
                      {stat.decision_type}
                    </StatLabel>
                    <StatNumber color="gray.800" fontSize="3xl" fontWeight="bold">
                      {stat.count}
                    </StatNumber>
                    <StatHelpText color="gray.500">
                      {stat.percentage}% of total
                    </StatHelpText>
                  </Stat>
                </CardBody>
              </Card>
            ))}
          </SimpleGrid>
        )}

        <Tabs colorScheme="blue">
          <TabList borderBottom="1px" borderColor={borderColor} mb={6}>
            <Tab fontWeight="medium" _selected={{ color: primaryColor, borderBottomColor: primaryColor }}>
              <Icon as={FaUserInjured} mr={2} />
              Pending Decisions ({pendingPatients.length})
            </Tab>
            <Tab fontWeight="medium" _selected={{ color: primaryColor, borderBottomColor: primaryColor }}>
              <Icon as={FaStethoscope} mr={2} />
              Decision History
            </Tab>
            <Tab fontWeight="medium" _selected={{ color: primaryColor, borderBottomColor: primaryColor }}>
              <Icon as={FaCalendarAlt} mr={2} />
              Today's Decisions ({todaysDecisions.length})
            </Tab>
          </TabList>

          <TabPanels>
            {/* Pending Patients Tab */}
            <TabPanel px={0}>
              <PendingPatientsList
                patients={pendingPatients}
                onSelectPatient={handlePatientSelect}
              />
            </TabPanel>

            {/* Decision History Tab */}
            <TabPanel px={0}>
              {/* Filters */}
              <Card mb={6} bg={cardBg} border="1px" borderColor={borderColor} boxShadow="sm">
                <CardBody>
                  <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4}>
                    <Box>
                      <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">
                        Decision Type
                      </Text>
                      <Select
                        placeholder="All types"
                        value={filters.decision_type}
                        onChange={(e) => setFilters({ ...filters, decision_type: e.target.value })}
                        size="md"
                        bg="white"
                      >
                        <option value="Admitted">Admitted</option>
                        <option value="Discharged">Discharged</option>
                        <option value="Referred">Referred</option>
                        <option value="Observation">Observation</option>
                        <option value="Surgery">Emergency Surgery</option>
                        <option value="ICU">ICU Admission</option>
                        <option value="Stepdown">Step-down Unit</option>
                        <option value="AMA">Against Medical Advice</option>
                      </Select>
                    </Box>
                    <Box>
                      <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">
                        Start Date
                      </Text>
                      <Input
                        type="date"
                        value={filters.start_date}
                        onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
                        size="md"
                        bg="white"
                      />
                    </Box>
                    <Box>
                      <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">
                        End Date
                      </Text>
                      <Input
                        type="date"
                        value={filters.end_date}
                        onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
                        size="md"
                        bg="white"
                      />
                    </Box>
                    <Box>
                      <Text fontSize="sm" fontWeight="medium" mb={2} color="gray.700">
                        Search
                      </Text>
                      <HStack>
                        <Input
                          placeholder="Search patient or ID..."
                          value={filters.search}
                          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                          size="md"
                          bg="white"
                        />
                        <Button
                          leftIcon={<FaFilter />}
                          colorScheme="blue"
                          onClick={fetchClinicalDecisions}
                        >
                          Apply
                        </Button>
                      </HStack>
                    </Box>
                  </SimpleGrid>
                </CardBody>
              </Card>

              {/* Decisions Table */}
              {loading.history ? (
                <Flex justify="center" py={12}>
                  <Spinner size="xl" color="blue.500" />
                </Flex>
              ) : (
                <Card bg={cardBg} border="1px" borderColor={borderColor} boxShadow="sm">
                  <CardHeader borderBottom="1px" borderColor={borderColor}>
                    <Heading size="md" color="gray.800">
                      Recent Clinical Decisions
                    </Heading>
                  </CardHeader>
                  <CardBody px={0}>
                    <TableContainer>
                      <Table variant="simple">
                        <Thead bg="gray.50">
                          <Tr>
                            <Th color="gray.700">Decision ID</Th>
                            <Th color="gray.700">Patient</Th>
                            <Th color="gray.700">Complaint</Th>
                            <Th color="gray.700">Decision</Th>
                            <Th color="gray.700">Date</Th>
                            <Th color="gray.700">Decided By</Th>
                            <Th color="gray.700">Actions</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {clinicalDecisions.map((decision) => (
                            <Tr key={decision.decision_id} _hover={{ bg: 'gray.50' }}>
                              <Td fontWeight="medium" color="gray.800">
                                #{decision.decision_id}
                              </Td>
                              <Td>
                                <VStack align="start" spacing={0}>
                                  <Text fontWeight="medium" color="gray.800">
                                    {decision.patient_name}
                                  </Text>
                                  <Text fontSize="sm" color="gray.600">
                                    Emergency #{decision.emergency_id}
                                  </Text>
                                </VStack>
                              </Td>
                              <Td>
                                <Text color="gray.700" noOfLines={2} maxW="200px">
                                  {decision.presenting_complaint || 'N/A'}
                                </Text>
                              </Td>
                              <Td>
                                {getDecisionTypeBadge(decision.decision_type)}
                              </Td>
                              <Td color="gray.600">
                                {formatDate(decision.decision_date)}
                              </Td>
                              <Td color="gray.700">
                                {decision.decided_by_first_name ? 
                                  `${decision.decided_by_first_name} ${decision.decided_by_last_name}` : 
                                  'N/A'}
                              </Td>
                              <Td>
                                <Button
                                  size="sm"
                                  colorScheme="blue"
                                  variant="outline"
                                  onClick={() => {
                                    // View details logic
                                  }}
                                >
                                  View
                                </Button>
                              </Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    </TableContainer>
                  </CardBody>
                  <CardFooter borderTop="1px" borderColor={borderColor}>
                    <Text color="gray.600" fontSize="sm">
                      Showing {clinicalDecisions.length} decisions
                    </Text>
                  </CardFooter>
                </Card>
              )}
            </TabPanel>

            {/* Today's Decisions Tab */}
            <TabPanel px={0}>
              {loading.today ? (
                <Flex justify="center" py={12}>
                  <Spinner size="xl" color="blue.500" />
                </Flex>
              ) : todaysDecisions.length === 0 ? (
                <Card bg={cardBg} border="1px" borderColor={borderColor} boxShadow="sm">
                  <CardBody>
                    <Flex direction="column" align="center" justify="center" py={12}>
                      <Icon as={FaCalendarAlt} boxSize={12} color="gray.400" mb={4} />
                      <Text fontSize="lg" color="gray.600" mb={2}>
                        No decisions made today
                      </Text>
                      <Text color="gray.500" fontSize="sm">
                        Clinical decisions made today will appear here
                      </Text>
                    </Flex>
                  </CardBody>
                </Card>
              ) : (
                <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
                  {todaysDecisions.map((decision) => {
                    const investigations = decision.investigations || {};
                    const patientCondition = investigations.patient_condition || {};
                    
                    return (
                      <Card key={decision.decision_id} bg={cardBg} border="1px" borderColor={borderColor} boxShadow="sm">
                        <CardHeader borderBottom="1px" borderColor={borderColor}>
                          <Flex justify="space-between" align="start">
                            <Box>
                              <Heading size="md" color="gray.800">
                                {decision.temp_patent_name}
                              </Heading>
                              <Text color="gray.600" fontSize="sm" mt={1}>
                                Emergency #{decision.emergency_id} • Decision #{decision.decision_id}
                              </Text>
                            </Box>
                            {getDecisionTypeBadge(decision.decision_type)}
                          </Flex>
                        </CardHeader>
                        <CardBody>
                          <VStack spacing={4} align="stretch">
                            {/* Patient Info */}
                            <Flex justify="space-between">
                              <HStack>
                                <Icon as={FaVenusMars} color="gray.500" />
                                <Text fontSize="sm" color="gray.700">{decision.gender}</Text>
                              </HStack>
                              <HStack>
                                <Icon as={FaCalendar} color="gray.500" />
                                <Text fontSize="sm" color="gray.700">{decision.age} years</Text>
                              </HStack>
                              <HStack>
                                <Icon as={FaAmbulance} color="gray.500" />
                                <Text fontSize="sm" color="gray.700">{decision.arrival_mode}</Text>
                              </HStack>
                            </Flex>

                            <Divider />

                            {/* Presenting Complaint */}
                            <Box>
                              <Text fontWeight="medium" color="gray.700" fontSize="sm" mb={1}>
                                Presenting Complaint
                              </Text>
                              <Text color="gray.600" fontSize="sm">
                                {decision.presenting_complaint || 'Not specified'}
                              </Text>
                            </Box>

                            {/* Patient Condition */}
                            {patientCondition && (
                              <Box>
                                <Text fontWeight="medium" color="gray.700" fontSize="sm" mb={2}>
                                  Patient Condition
                                </Text>
                                <Wrap spacing={2} mb={2}>
                                  {patientCondition.condition_status && (
                                    <WrapItem>
                                      <Tag size="sm" colorScheme="blue">
                                        <TagLabel>
                                          Status: {getConditionStatusBadge(patientCondition.condition_status)}
                                        </TagLabel>
                                      </Tag>
                                    </WrapItem>
                                  )}
                                  {patientCondition.stability && (
                                    <WrapItem>
                                      <Tag size="sm" colorScheme={patientCondition.stability === 'stable' ? 'green' : 'orange'}>
                                        <TagLabel>Stability: {patientCondition.stability}</TagLabel>
                                      </Tag>
                                    </WrapItem>
                                  )}
                                  {patientCondition.consciousness && (
                                    <WrapItem>
                                      <Tag size="sm" colorScheme="purple">
                                        <TagLabel>Consciousness: {patientCondition.consciousness}</TagLabel>
                                      </Tag>
                                    </WrapItem>
                                  )}
                                </Wrap>
                                {patientCondition.special_notes && (
                                  <Text fontSize="sm" color="gray.600" fontStyle="italic">
                                    {patientCondition.special_notes}
                                  </Text>
                                )}
                              </Box>
                            )}

                            {/* Prescriptions & Treatments */}
                            <SimpleGrid columns={2} spacing={4}>
                              <Box>
                                <Text fontWeight="medium" color="gray.700" fontSize="sm" mb={1}>
                                  Prescriptions
                                </Text>
                                <Text color="gray.600" fontSize="sm" noOfLines={3}>
                                  {investigations.prescriptions || 'None'}
                                </Text>
                              </Box>
                              <Box>
                                <Text fontWeight="medium" color="gray.700" fontSize="sm" mb={1}>
                                  Treatments
                                </Text>
                                <Text color="gray.600" fontSize="sm" noOfLines={3}>
                                  {investigations.treatments || 'None'}
                                </Text>
                              </Box>
                            </SimpleGrid>

                            {/* Decision Reason */}
                            <Box>
                              <Text fontWeight="medium" color="gray.700" fontSize="sm" mb={1}>
                                Decision Rationale
                              </Text>
                              <Text color="gray.600" fontSize="sm">
                                {decision.decision_reason || 'Not specified'}
                              </Text>
                            </Box>

                            {/* Remarks */}
                            {decision.remarks && (
                              <Box>
                                <Text fontWeight="medium" color="gray.700" fontSize="sm" mb={1}>
                                  Additional Notes
                                </Text>
                                <Text color="gray.600" fontSize="sm">
                                  {decision.remarks}
                                </Text>
                              </Box>
                            )}
                          </VStack>
                        </CardBody>
                        <CardFooter borderTop="1px" borderColor={borderColor}>
                          <Flex justify="space-between" align="center" w="100%">
                            <HStack spacing={3}>
                              <Icon as={FaUserMd} color="gray.500" />
                              <Text fontSize="sm" color="gray.600">
                                Decided by: Employee #{decision.decided_by}
                              </Text>
                            </HStack>
                            <HStack spacing={3}>
                              <Icon as={FaClock} color="gray.500" />
                              <Text fontSize="sm" color="gray.600">
                                {formatTime(decision.decision_date)}
                              </Text>
                            </HStack>
                          </Flex>
                        </CardFooter>
                      </Card>
                    );
                  })}
                </SimpleGrid>
              )}
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Container>
    </Box>
  );
};

export default ClinicalDecisionsDashboard;