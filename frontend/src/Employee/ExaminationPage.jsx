import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useState, useEffect } from 'react';
import {
  Box,
  VStack,
  HStack,
  Text,
  Heading,
  Badge,
  Card,
  CardHeader,
  CardBody,
  SimpleGrid,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Divider,
  Spinner,
  Alert,
  AlertIcon,
  Container,
  Flex,
  Icon,
  Input,
  InputGroup,
  InputLeftElement,
  Button,
  Grid,
  GridItem,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  useColorModeValue,
  Avatar,
  Wrap,
  WrapItem,
  Tooltip,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  TabIndicator
} from '@chakra-ui/react';
import {
  FiUser,
  FiCalendar,
  FiDroplet,
  FiHeart,
  FiThermometer,
  FiSearch,
  FiClock,
  FiAlertTriangle,
  FiArrowUp,
  FiList,
  FiLogOut,
  FiFileText,
  FiHome,
  FiUsers
} from 'react-icons/fi';
import { FaStethoscope, FaBed, FaUserInjured } from "react-icons/fa";
import { useAuth } from '../context/AuthContext';

const BaseUrl =  import.meta.env.VITE_API_URL;

const ExaminationPage = () => {
  const [inpatientCasesheets, setInpatientCasesheets] = useState([]);
  const [opdCasesheets, setOpdCasesheets] = useState([]);
  const [filteredInpatientCasesheets, setFilteredInpatientCasesheets] = useState([]);
  const [filteredOpdCasesheets, setFilteredOpdCasesheets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [opdLoading, setOpdLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState(0);
  const { user, employeeId, isAuthenticated, logout, loading: authLoading } = useAuth();

  useEffect(() => {
    if (isAuthenticated && employeeId) {
      fetchInpatientCasesheetsByDoctor(employeeId);
      fetchOpdCasesheetsByDoctor(employeeId);
    }
  }, [isAuthenticated, employeeId]);

  useEffect(() => {
    filterCasesheets();
  }, [searchTerm, inpatientCasesheets, opdCasesheets, activeTab]);

  const fetchInpatientCasesheetsByDoctor = async (empId) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      const response = await fetch(`${BaseUrl}/casesheets/inpatients/employee/${empId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      if (data.success) {
        setInpatientCasesheets(data.data);
      } else {
        setError(data.message || 'Failed to fetch inpatient casesheets');
      }
    } catch (err) {
      console.error('Error fetching inpatient casesheets:', err);
      setError(err.message || 'Error connecting to server');
    } finally {
      setLoading(false);
    }
  };

  const fetchOpdCasesheetsByDoctor = async (empId) => {
    try {
      setOpdLoading(true);
      const token = localStorage.getItem('token');

      const response = await fetch(`${BaseUrl}/casesheets/opd/employee/${empId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      if (data.success) {
        console.log('OPD Data received:', data.data);
        setOpdCasesheets(data.data);
      } else {
        console.error('Failed to fetch OPD casesheets:', data.message);
      }
    } catch (err) {
      console.error('Error fetching OPD casesheets:', err);
    } finally {
      setOpdLoading(false);
    }
  };

  const filterCasesheets = () => {
    if (!searchTerm.trim()) {
      setFilteredInpatientCasesheets(inpatientCasesheets);
      setFilteredOpdCasesheets(opdCasesheets);
      return;
    }

    const filterCasesheet = (casesheet) => {
      return casesheet.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        casesheet.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        casesheet.casesheet_id?.toString().includes(searchTerm) ||
        casesheet.patient_id?.toString().includes(searchTerm) ||
        casesheet.chief_complaint?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        casesheet.assigned_department?.toLowerCase().includes(searchTerm.toLowerCase());
    };

    setFilteredInpatientCasesheets(inpatientCasesheets.filter(filterCasesheet));
    setFilteredOpdCasesheets(opdCasesheets.filter(filterCasesheet));
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'ESI 1': return 'red';
      case 'ESI 2': return 'orange';
      case 'ESI 3': return 'yellow';
      case 'ESI 4': return 'blue';
      case 'ESI 5': return 'green';
      default: return 'gray';
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'emergency': return 'red';
      case 'urgent': return 'orange';
      case 'routine': return 'green';
      default: return 'gray';
    }
  };

  const getPriorityCounts = () => {
    const counts = {
      high: 0,
      medium: 0,
      low: 0
    };

    inpatientCasesheets.forEach(casesheet => {
      const severity = casesheet.nursing_notes?.severity_level;
      if (severity === 'ESI 1' || severity === 'ESI 2') {
        counts.high++;
      } else if (severity === 'ESI 3') {
        counts.medium++;
      } else {
        counts.low++;
      }
    });

    return counts;
  };

  const getOpdPriorityCounts = () => {
    const counts = {
      emergency: 0,
      urgent: 0,
      routine: 0
    };

    opdCasesheets.forEach(casesheet => {
      const priority = casesheet.priority?.toLowerCase();
      if (priority === 'emergency') counts.emergency++;
      else if (priority === 'urgent') counts.urgent++;
      else counts.routine++; // Default to routine if not specified
    });

    return counts;
  };

  const refreshAllData = () => {
    if (employeeId) {
      fetchInpatientCasesheetsByDoctor(employeeId);
      fetchOpdCasesheetsByDoctor(employeeId);
    }
  };

  // Show loading while checking authentication
  if (authLoading) {
    return (
      <Flex justify="center" align="center" minH="100vh">
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text color="gray.600">Checking authentication...</Text>
        </VStack>
      </Flex>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return (
      <Flex justify="center" align="center" minH="100vh">
        <VStack spacing={4}>
          <Alert status="warning" borderRadius="lg">
            <AlertIcon />
            Please log in to access the examination page
          </Alert>
          <Button colorScheme="blue" as="a" href="/login">
            Go to Login
          </Button>
        </VStack>
      </Flex>
    );
  }

  const priorityCounts = getPriorityCounts();
  const opdPriorityCounts = getOpdPriorityCounts();
  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');

  // Get doctor information from user data
  const currentDoctor = {
    emp_id: employeeId,
    name: user?.name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || 'Doctor',
    specialization: user?.specialization || user?.role || 'Physician',
    department: user?.department || 'Medical'
  };

  const getTotalCases = () => {
    return activeTab === 0 ? inpatientCasesheets.length : opdCasesheets.length;
  };

  const getWaitingCases = () => {
    return activeTab === 0 ? filteredInpatientCasesheets.length : filteredOpdCasesheets.length;
  };

  const getHighPriorityCount = () => {
    return activeTab === 0 ? priorityCounts.high : opdPriorityCounts.emergency + opdPriorityCounts.urgent;
  };

  return (
    <Box bg="gray.50" minH="100vh" py={8}>
      <Container maxW="container.xl">
        <VStack spacing={8} align="stretch">
          {/* Header Section */}
          <Box>
            <Grid templateColumns={{ base: "1fr", lg: "2fr 1fr auto" }} gap={6} alignItems="start">
              <Box>
                <HStack spacing={3} mb={3}>
                  <Avatar size="md" name={currentDoctor.name} bg="blue.500" />
                  <Box>
                    <Heading size="lg" color="gray.700">
                      {currentDoctor.name}
                    </Heading>
                    <Text color="gray.600" fontSize="md">
                      {currentDoctor.specialization}, {currentDoctor.department}
                    </Text>
                    <Text fontSize="sm" color="gray.500">
                      Employee ID: {employeeId}
                    </Text>
                  </Box>
                </HStack>
                <Text color="gray.600" fontSize="lg">
                  Examination Queue - Your Assigned Patients
                </Text>
              </Box>

              {/* Stats Overview */}
              <SimpleGrid columns={3} spacing={4}>
                <Stat bg="white" p={3} borderRadius="lg" border="1px" borderColor={borderColor}>
                  <StatLabel color="gray.600">Total Cases</StatLabel>
                  <StatNumber color="blue.600">{getTotalCases()}</StatNumber>
                  <StatHelpText fontSize="sm">
                    {activeTab === 0 ? 'Inpatients' : 'OPD'}
                  </StatHelpText>
                </Stat>
                <Stat bg="white" p={3} borderRadius="lg" border="1px" borderColor={borderColor}>
                  <StatLabel color="gray.600">High Priority</StatLabel>
                  <StatNumber color="red.600">{getHighPriorityCount()}</StatNumber>
                  <StatHelpText fontSize="sm">
                    {activeTab === 0 ? 'ESI 1 & 2' : 'Emergency & Urgent'}
                  </StatHelpText>
                </Stat>
                <Stat bg="white" p={3} borderRadius="lg" border="1px" borderColor={borderColor}>
                  <StatLabel color="gray.600">Waiting</StatLabel>
                  <StatNumber color="orange.600">{getWaitingCases()}</StatNumber>
                  <StatHelpText fontSize="sm">
                    {searchTerm ? 'Filtered' : 'All'}
                  </StatHelpText>
                </Stat>
              </SimpleGrid>
            </Grid>
          </Box>

          {error && (
            <Alert status="error" borderRadius="lg">
              <AlertIcon />
              {error}
            </Alert>
          )}

          {/* Tabs Section */}
          <Box bg="white" borderRadius="xl" border="1px" borderColor={borderColor} overflow="hidden">
            <Tabs variant="enclosed" onChange={setActiveTab}>
              <TabList bg="gray.50" px={6} pt={4}>
                <Tab 
                  _selected={{ color: 'blue.600', bg: 'white', borderColor: borderColor, borderBottomColor: 'white' }}
                  fontWeight="medium"
                >
                  <HStack spacing={2}>
                    <Icon as={FaBed} />
                    <Text>Inpatient Cases</Text>
                    <Badge colorScheme="blue" variant="subtle" fontSize="sm">
                      {inpatientCasesheets.length}
                    </Badge>
                  </HStack>
                </Tab>
                <Tab 
                  _selected={{ color: 'green.600', bg: 'white', borderColor: borderColor, borderBottomColor: 'white' }}
                  fontWeight="medium"
                >
                  <HStack spacing={2}>
                    <Icon as={FaUserInjured} />
                    <Text>OPD Cases</Text>
                    <Badge colorScheme="green" variant="subtle" fontSize="sm">
                      {opdCasesheets.length}
                    </Badge>
                  </HStack>
                </Tab>
              </TabList>

              <TabPanels>
                {/* Inpatient Tab Panel */}
                <TabPanel p={6}>
                  <VStack spacing={6} align="stretch">
                    {/* Search and Controls */}
                    <Box>
                      <Grid templateColumns={{ base: "1fr", md: "1fr auto" }} gap={4} alignItems="end">
                        <Box>
                          <Text fontWeight="medium" color="gray.700" mb={2}>
                            Search Inpatient Cases
                          </Text>
                          <InputGroup size="lg">
                            <InputLeftElement pointerEvents="none">
                              <FiSearch color="gray.400" />
                            </InputLeftElement>
                            <Input
                              placeholder="Search by patient name, case ID, or complaint..."
                              value={searchTerm}
                              onChange={(e) => setSearchTerm(e.target.value)}
                              bg="white"
                              borderColor="gray.300"
                              _hover={{ borderColor: 'gray.400' }}
                              _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue.500' }}
                            />
                          </InputGroup>
                        </Box>

                        <HStack spacing={3}>
                          <Button
                            leftIcon={<FiList />}
                            variant="outline"
                            borderColor="gray.300"
                            onClick={() => setSearchTerm('')}
                          >
                            Clear Search
                          </Button>
                          <Button
                            leftIcon={<FiArrowUp />}
                            colorScheme="blue"
                            onClick={refreshAllData}
                            isLoading={loading}
                          >
                            Refresh
                          </Button>
                        </HStack>
                      </Grid>
                    </Box>

                    {/* Results Count */}
                    <Box>
                      <HStack justify="space-between">
                        <HStack>
                          <FaStethoscope color="#4A5568" />
                          <Text fontSize="lg" fontWeight="medium" color="gray.700">
                            Your Inpatient Cases {filteredInpatientCasesheets.length > 0 && `(${filteredInpatientCasesheets.length})`}
                          </Text>
                        </HStack>
                        {searchTerm && (
                          <Text color="gray.600" fontSize="sm">
                            Found {filteredInpatientCasesheets.length} case(s) matching "{searchTerm}"
                          </Text>
                        )}
                      </HStack>
                    </Box>

                    {/* Casesheet Grid */}
                    {loading ? (
                      <Flex justify="center" align="center" py={12}>
                        <VStack spacing={4}>
                          <Spinner size="xl" color="blue.500" thickness="4px" />
                          <Text color="gray.600">Loading inpatient cases...</Text>
                        </VStack>
                      </Flex>
                    ) : filteredInpatientCasesheets.length > 0 ? (
                      <SimpleGrid columns={{ base: 1, lg: 2, xl: 3 }} spacing={6}>
                        {filteredInpatientCasesheets.map((casesheet) => (
                          <CasesheetCard
                            key={casesheet.casesheet_id}
                            casesheet={casesheet}
                            bg={cardBg}
                            borderColor={borderColor}
                            currentDoctorId={employeeId}
                            type="inpatient"
                          />
                        ))}
                      </SimpleGrid>
                    ) : (
                      <Box bg="white" p={12} borderRadius="xl" textAlign="center" border="1px" borderColor={borderColor}>
                        <VStack spacing={4}>
                          <FaBed size={48} color="#A0AEC0" />
                          <Box>
                            <Text fontSize="xl" color="gray.600" mb={2}>
                              {inpatientCasesheets.length === 0 ? 'No inpatient cases assigned to you' : 'No inpatient cases match your search'}
                            </Text>
                            <Text color="gray.500">
                              {inpatientCasesheets.length === 0
                                ? 'New inpatient cases will appear here when assigned to you by nursing staff.'
                                : 'Try adjusting your search terms to find matching cases.'
                              }
                            </Text>
                          </Box>
                        </VStack>
                      </Box>
                    )}
                  </VStack>
                </TabPanel>

                {/* OPD Tab Panel */}
                <TabPanel p={6}>
                  <VStack spacing={6} align="stretch">
                    {/* Search and Controls */}
                    <Box>
                      <Grid templateColumns={{ base: "1fr", md: "1fr auto" }} gap={4} alignItems="end">
                        <Box>
                          <Text fontWeight="medium" color="gray.700" mb={2}>
                            Search OPD Cases
                          </Text>
                          <InputGroup size="lg">
                            <InputLeftElement pointerEvents="none">
                              <FiSearch color="gray.400" />
                            </InputLeftElement>
                            <Input
                              placeholder="Search by patient name, case ID, or department..."
                              value={searchTerm}
                              onChange={(e) => setSearchTerm(e.target.value)}
                              bg="white"
                              borderColor="gray.300"
                              _hover={{ borderColor: 'gray.400' }}
                              _focus={{ borderColor: 'green.500', boxShadow: '0 0 0 1px green.500' }}
                            />
                          </InputGroup>
                        </Box>

                        <HStack spacing={3}>
                          <Button
                            leftIcon={<FiList />}
                            variant="outline"
                            borderColor="gray.300"
                            onClick={() => setSearchTerm('')}
                          >
                            Clear Search
                          </Button>
                          <Button
                            leftIcon={<FiArrowUp />}
                            colorScheme="green"
                            onClick={refreshAllData}
                            isLoading={opdLoading}
                          >
                            Refresh
                          </Button>
                        </HStack>
                      </Grid>
                    </Box>

                    {/* OPD Stats */}
                    {opdCasesheets.length > 0 && (
                      <SimpleGrid columns={3} spacing={4}>
                        <Stat bg="green.50" p={3} borderRadius="lg" border="1px" borderColor="green.200">
                          <StatLabel color="green.700">Routine</StatLabel>
                          <StatNumber color="green.700">{opdPriorityCounts.routine}</StatNumber>
                          <StatHelpText fontSize="sm">
                            {Math.round((opdPriorityCounts.routine / opdCasesheets.length) * 100)}%
                          </StatHelpText>
                        </Stat>
                        <Stat bg="orange.50" p={3} borderRadius="lg" border="1px" borderColor="orange.200">
                          <StatLabel color="orange.700">Urgent</StatLabel>
                          <StatNumber color="orange.700">{opdPriorityCounts.urgent}</StatNumber>
                          <StatHelpText fontSize="sm">
                            {Math.round((opdPriorityCounts.urgent / opdCasesheets.length) * 100)}%
                          </StatHelpText>
                        </Stat>
                        <Stat bg="red.50" p={3} borderRadius="lg" border="1px" borderColor="red.200">
                          <StatLabel color="red.700">Emergency</StatLabel>
                          <StatNumber color="red.700">{opdPriorityCounts.emergency}</StatNumber>
                          <StatHelpText fontSize="sm">
                            {Math.round((opdPriorityCounts.emergency / opdCasesheets.length) * 100)}%
                          </StatHelpText>
                        </Stat>
                      </SimpleGrid>
                    )}

                    {/* Results Count */}
                    <Box>
                      <HStack justify="space-between">
                        <HStack>
                          <FaUserInjured color="#4A5568" />
                          <Text fontSize="lg" fontWeight="medium" color="gray.700">
                            Your OPD Cases {filteredOpdCasesheets.length > 0 && `(${filteredOpdCasesheets.length})`}
                          </Text>
                        </HStack>
                        {searchTerm && (
                          <Text color="gray.600" fontSize="sm">
                            Found {filteredOpdCasesheets.length} case(s) matching "{searchTerm}"
                          </Text>
                        )}
                      </HStack>
                    </Box>

                    {/* Debug Info - Remove in production */}
                    {opdCasesheets.length > 0 && (
                      <Alert status="info" fontSize="sm">
                        <AlertIcon />
                        Showing {filteredOpdCasesheets.length} OPD cases. Total in system: {opdCasesheets.length}
                      </Alert>
                    )}

                    {/* Casesheet Grid */}
                    {opdLoading ? (
                      <Flex justify="center" align="center" py={12}>
                        <VStack spacing={4}>
                          <Spinner size="xl" color="green.500" thickness="4px" />
                          <Text color="gray.600">Loading OPD cases...</Text>
                        </VStack>
                      </Flex>
                    ) : filteredOpdCasesheets.length > 0 ? (
                      <SimpleGrid columns={{ base: 1, lg: 2, xl: 3 }} spacing={6}>
                        {filteredOpdCasesheets.map((casesheet) => (
                          <CasesheetCard
                            key={casesheet.casesheet_id}
                            casesheet={casesheet}
                            bg={cardBg}
                            borderColor={borderColor}
                            currentDoctorId={employeeId}
                            type="opd"
                          />
                        ))}
                      </SimpleGrid>
                    ) : (
                      <Box bg="white" p={12} borderRadius="xl" textAlign="center" border="1px" borderColor={borderColor}>
                        <VStack spacing={4}>
                          <FaUserInjured size={48} color="#A0AEC0" />
                          <Box>
                            <Text fontSize="xl" color="gray.600" mb={2}>
                              {opdCasesheets.length === 0 ? 'No OPD cases assigned to you' : 'No OPD cases match your search'}
                            </Text>
                            <Text color="gray.500">
                              {opdCasesheets.length === 0
                                ? 'New OPD cases will appear here when assigned to you by nursing staff.'
                                : 'Try adjusting your search terms to find matching cases.'
                              }
                            </Text>
                          </Box>
                        </VStack>
                      </Box>
                    )}
                  </VStack>
                </TabPanel>
              </TabPanels>
            </Tabs>
          </Box>
        </VStack>
      </Container>
    </Box>
  );
};

const CasesheetCard = ({ casesheet, bg, borderColor, currentDoctorId, type }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const calculateAge = (dob) => {
    if (!dob) return 'N/A';
    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    return age;
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'ESI 1': return 'red';
      case 'ESI 2': return 'orange';
      case 'ESI 3': return 'yellow';
      case 'ESI 4': return 'blue';
      case 'ESI 5': return 'green';
      default: return 'gray';
    }
  };

  const getPriorityColor = (priority) => {
    if (!priority) return 'gray';
    
    const priorityLower = priority.toLowerCase();
    switch (priorityLower) {
      case 'emergency': return 'red';
      case 'urgent': return 'orange';
      case 'routine': return 'green';
      default: return 'gray';
    }
  };

  const getTimeSinceCheckIn = (checkInTime) => {
    if (!checkInTime) return 'N/A';
    const checkIn = new Date(checkInTime);
    const now = new Date();
    const diffHours = Math.floor((now - checkIn) / (1000 * 60 * 60));

    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${Math.floor(diffHours / 24)}d ago`;
  };

  const getAvatarUrl = (photoUrl) => {
    if (photoUrl && !photoUrl.includes('null')) {
      return `${API_ORIGIN}${photoUrl}`;
    }
    return null;
  };

  return (
    <Card
      bg={bg}
      border="1px"
      borderColor={borderColor}
      boxShadow="sm"
      _hover={{ boxShadow: 'lg' }}
      transition="all 0.3s ease"
      borderRadius="xl"
      overflow="hidden"
    >
      {/* Priority Indicator */}
      <Box
        h="4px"
        bg={`${type === 'inpatient' 
          ? getSeverityColor(casesheet.nursing_notes?.severity_level)
          : getPriorityColor(casesheet.priority)
        }.500`}
      />

      <CardHeader pb={3}>
        <VStack align="stretch" spacing={3}>
          {/* Patient Header */}
          <HStack justify="space-between" align="flex-start">
            <HStack spacing={3} align="flex-start">
              <Avatar
                size="sm"
                name={`${casesheet.first_name} ${casesheet.last_name}`}
                src={getAvatarUrl(casesheet.photo_url)}
                bg="blue.500"
              />
              <VStack align="flex-start" spacing={1}>
                <Heading size="md" color="gray.700">
                  {casesheet.first_name} {casesheet.last_name}
                </Heading>
                <HStack spacing={4} color="gray.600" fontSize="sm">
                  <HStack>
                    <Icon as={FiUser} />
                    <Text>{calculateAge(casesheet.date_of_birth)} years, {casesheet.gender || 'N/A'}</Text>
                  </HStack>
                  {casesheet.blood_group && (
                    <HStack>
                      <Icon as={FiDroplet} />
                      <Text>{casesheet.blood_group}</Text>
                    </HStack>
                  )}
                </HStack>
              </VStack>
            </HStack>
            <Badge
              colorScheme={type === 'inpatient' 
                ? getSeverityColor(casesheet.nursing_notes?.severity_level)
                : getPriorityColor(casesheet.priority)
              }
              fontSize="sm"
              px={2}
              py={1}
              borderRadius="full"
            >
              {type === 'inpatient' 
                ? (casesheet.nursing_notes?.severity_level || 'Not Specified')
                : (casesheet.priority ? casesheet.priority.toUpperCase() : 'OPD')
              }
            </Badge>
          </HStack>

          {/* Case Info */}
          <HStack justify="space-between" fontSize="sm" color="gray.600">
            <Text fontWeight="medium">Case #{casesheet.casesheet_id}</Text>
            <HStack>
              <Icon as={FiClock} />
              <Text>{getTimeSinceCheckIn(casesheet.check_in_time)}</Text>
            </HStack>
          </HStack>

          {/* Assignment Status */}
          {type === 'opd' && casesheet.assigned_department && (
            <VStack align="flex-start" spacing={1}>
              <Badge colorScheme="green" variant="subtle">
                Assigned to You - {casesheet.assigned_department}
              </Badge>
              {casesheet.notes && (
                <Text fontSize="sm" color="gray.600" noOfLines={1}>
                  {casesheet.notes}
                </Text>
              )}
            </VStack>
          )}
        </VStack>
      </CardHeader>

      <CardBody pt={0}>
        <VStack align="stretch" spacing={4}>
          {/* Chief Complaint */}
          <Box>
            <Text fontSize="sm" fontWeight="medium" color="gray.700" mb={1}>
              Chief Complaint
            </Text>
            <Text fontSize="sm" color="gray.600" bg="gray.50" p={3} borderRadius="lg">
              {casesheet.chief_complaint || 'No chief complaint recorded'}
            </Text>
          </Box>

          {/* OPD Specific Information */}
          {type === 'opd' && (
            <SimpleGrid columns={2} spacing={3} fontSize="sm">
              <HStack bg="blue.50" p={2} borderRadius="md">
                <Text color="gray.600">Department:</Text>
                <Text fontWeight="bold" color="blue.600">{casesheet.assigned_department}</Text>
              </HStack>
              <HStack bg="purple.50" p={2} borderRadius="md">
                <Text color="gray.600">Priority:</Text>
                <Text fontWeight="bold" color="purple.600" textTransform="capitalize">
                  {casesheet.priority || 'routine'}
                </Text>
              </HStack>
            </SimpleGrid>
          )}

          {/* Vital Signs - Only for inpatients */}
          {type === 'inpatient' && casesheet.nursing_notes?.vital_signs && (
            <Box>
              <Text fontSize="sm" fontWeight="medium" color="gray.700" mb={2}>
                Vital Signs
              </Text>
              <SimpleGrid columns={2} spacing={3} fontSize="sm">
                <HStack bg="red.50" p={2} borderRadius="md">
                  <Icon as={FiHeart} color="red.500" />
                  <Text color="gray.600">Heart Rate:</Text>
                  <Text fontWeight="bold" color="red.600">{casesheet.nursing_notes.vital_signs.heart_rate} bpm</Text>
                </HStack>
                <HStack bg="orange.50" p={2} borderRadius="md">
                  <Icon as={FiThermometer} color="orange.500" />
                  <Text color="gray.600">Temperature:</Text>
                  <Text fontWeight="bold" color="orange.600">{casesheet.nursing_notes.vital_signs.temperature}°C</Text>
                </HStack>
                <HStack bg="blue.50" p={2} borderRadius="md">
                  <Text color="gray.600">Blood Pressure:</Text>
                  <Text fontWeight="bold" color="blue.600">{casesheet.nursing_notes.vital_signs.blood_pressure}</Text>
                </HStack>
                <HStack bg="green.50" p={2} borderRadius="md">
                  <Text color="gray.600">O2 Saturation:</Text>
                  <Text fontWeight="bold" color="green.600">{casesheet.nursing_notes.vital_signs.oxygen_saturation}%</Text>
                </HStack>
              </SimpleGrid>
            </Box>
          )}

          {/* Action Buttons */}
          <HStack spacing={2} pt={2}>
            <Button
              size="sm"
              colorScheme={type === 'inpatient' ? 'blue' : 'green'}
              flex={1}
              onClick={() => {
                window.open(`/start-examination/${casesheet.casesheet_id}`, '_blank');
              }}
            >
              {type === 'inpatient' ? 'Examine' : 'Consult'}
            </Button>
            <Button
              size="sm"
              colorScheme="purple"
              leftIcon={<FiFileText />}
              onClick={() => {
                window.open(`/investigation-reports/${casesheet.casesheet_id}`, '_blank');
              }}
            >
              Reports
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsExpanded(!isExpanded)}
            >
              {isExpanded ? 'Less' : 'More'}
            </Button>
          </HStack>

          {/* Expandable Medical Details */}
          {isExpanded && (
            <Box pt={4}>
              <Divider mb={4} />
              <VStack align="stretch" spacing={4}>
                {/* Medical History */}
                <Box>
                  <Text fontSize="sm" fontWeight="medium" color="gray.700" mb={2}>
                    Medical History
                  </Text>
                  <Table variant="simple" size="sm">
                    <Tbody>
                      <Tr>
                        <Th width="40%" color="gray.600">Past Medical History</Th>
                        <Td>{casesheet.past_medical_history || 'Not recorded'}</Td>
                      </Tr>
                      <Tr>
                        <Th color="gray.600">Medications</Th>
                        <Td>{casesheet.medications || 'Not recorded'}</Td>
                      </Tr>
                      <Tr>
                        <Th color="gray.600">Allergies</Th>
                        <Td>{casesheet.allergies || 'Not recorded'}</Td>
                      </Tr>
                    </Tbody>
                  </Table>
                </Box>

                {/* Additional Notes */}
                {casesheet.nursing_notes?.additional_notes && (
                  <Box>
                    <Text fontSize="sm" fontWeight="medium" color="gray.700" mb={1}>
                      Nursing Notes
                    </Text>
                    <Text fontSize="sm" color="gray.600" bg="gray.50" p={3} borderRadius="lg">
                      {casesheet.nursing_notes.additional_notes}
                    </Text>
                  </Box>
                )}

                {/* OPD Specific Information */}
                {type === 'opd' && casesheet.notes && (
                  <Box>
                    <Text fontSize="sm" fontWeight="medium" color="gray.700" mb={1}>
                      OPD Notes
                    </Text>
                    <Text fontSize="sm" color="gray.600" bg="gray.50" p={3} borderRadius="lg">
                      {casesheet.notes}
                    </Text>
                  </Box>
                )}

                {/* Timeline */}
                <Box>
                  <Text fontSize="sm" fontWeight="medium" color="gray.700" mb={2}>
                    Case Timeline
                  </Text>
                  <VStack align="stretch" spacing={2} fontSize="sm">
                    <HStack justify="space-between">
                      <Text color="gray.600">{type === 'inpatient' ? 'Admitted' : 'Checked In'}:</Text>
                      <Text color="gray.700">{formatDate(casesheet.check_in_time)}</Text>
                    </HStack>
                    <HStack justify="space-between">
                      <Text color="gray.600">Last Updated:</Text>
                      <Text color="gray.700">{formatDate(casesheet.updated_at || casesheet.created_at)}</Text>
                    </HStack>
                  </VStack>
                </Box>
              </VStack>
            </Box>
          )}
        </VStack>
      </CardBody>
    </Card>
  );
};

export default ExaminationPage;