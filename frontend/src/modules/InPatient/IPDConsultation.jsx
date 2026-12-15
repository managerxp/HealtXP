import { API_ORIGIN } from '../../utils/apiOrigin';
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
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  useColorModeValue,
  Avatar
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
  FiFileText
} from 'react-icons/fi';
import { FaStethoscope, FaBed, FaUserInjured } from "react-icons/fa";
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDConsultation = () => {
  const [inpatientCasesheets, setInpatientCasesheets] = useState([]);
  const [filteredInpatientCasesheets, setFilteredInpatientCasesheets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const { user, employeeId, isAuthenticated, loading: authLoading } = useAuth();

  useEffect(() => {
    if (isAuthenticated && employeeId) {
      fetchInpatientCasesheetsByDoctor(employeeId);
    }
  }, [isAuthenticated, employeeId]);

  useEffect(() => {
    filterCasesheets();
  }, [searchTerm, inpatientCasesheets]);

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
        setInpatientCasesheets(data.data || []);
        setFilteredInpatientCasesheets(data.data || []);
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

  const filterCasesheets = () => {
    if (!searchTerm.trim()) {
      setFilteredInpatientCasesheets(inpatientCasesheets);
      return;
    }

    const filterCasesheet = (casesheet) => {
      const searchLower = searchTerm.toLowerCase();
      return (
        (casesheet.first_name && casesheet.first_name.toLowerCase().includes(searchLower)) ||
        (casesheet.last_name && casesheet.last_name.toLowerCase().includes(searchLower)) ||
        (casesheet.casesheet_id && casesheet.casesheet_id.toString().includes(searchTerm)) ||
        (casesheet.patient_id && casesheet.patient_id.toString().includes(searchTerm)) ||
        (casesheet.chief_complaint && casesheet.chief_complaint.toLowerCase().includes(searchLower)) ||
        (casesheet.assigned_department && casesheet.assigned_department.toLowerCase().includes(searchLower))
      );
    };

    setFilteredInpatientCasesheets(inpatientCasesheets.filter(filterCasesheet));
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

  const refreshData = () => {
    if (employeeId) {
      fetchInpatientCasesheetsByDoctor(employeeId);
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
  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');

  // Get doctor information from user data
  const currentDoctor = {
    emp_id: employeeId,
    name: user?.name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || 'Doctor',
    specialization: user?.specialization || user?.role || 'Physician',
    department: user?.department || 'Medical'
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
                  IPD Consultation - Your Assigned Inpatients
                </Text>
              </Box>

              {/* Stats Overview */}
              <SimpleGrid columns={3} spacing={4}>
                <Stat bg="white" p={3} borderRadius="lg" border="1px" borderColor={borderColor}>
                  <StatLabel color="gray.600">Total Inpatients</StatLabel>
                  <StatNumber color="blue.600">{inpatientCasesheets.length}</StatNumber>
                  <StatHelpText fontSize="sm">
                    Assigned to you
                  </StatHelpText>
                </Stat>
                <Stat bg="white" p={3} borderRadius="lg" border="1px" borderColor={borderColor}>
                  <StatLabel color="gray.600">High Priority</StatLabel>
                  <StatNumber color="red.600">{priorityCounts.high}</StatNumber>
                  <StatHelpText fontSize="sm">
                    ESI 1 & 2
                  </StatHelpText>
                </Stat>
                <Stat bg="white" p={3} borderRadius="lg" border="1px" borderColor={borderColor}>
                  <StatLabel color="gray.600">Showing</StatLabel>
                  <StatNumber color="orange.600">{filteredInpatientCasesheets.length}</StatNumber>
                  <StatHelpText fontSize="sm">
                    {searchTerm ? 'Filtered' : 'All cases'}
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

          {/* IPD Priority Stats */}
          {inpatientCasesheets.length > 0 && (
            <SimpleGrid columns={3} spacing={4}>
              <Stat bg="green.50" p={4} borderRadius="lg" border="1px" borderColor="green.200">
                <StatLabel color="green.700">Low Priority</StatLabel>
                <StatNumber color="green.700">{priorityCounts.low}</StatNumber>
                <StatHelpText fontSize="sm">
                  {inpatientCasesheets.length > 0 ? Math.round((priorityCounts.low / inpatientCasesheets.length) * 100) : 0}%
                </StatHelpText>
              </Stat>
              <Stat bg="yellow.50" p={4} borderRadius="lg" border="1px" borderColor="yellow.200">
                <StatLabel color="yellow.700">Medium Priority</StatLabel>
                <StatNumber color="yellow.700">{priorityCounts.medium}</StatNumber>
                <StatHelpText fontSize="sm">
                  {inpatientCasesheets.length > 0 ? Math.round((priorityCounts.medium / inpatientCasesheets.length) * 100) : 0}%
                </StatHelpText>
              </Stat>
              <Stat bg="red.50" p={4} borderRadius="lg" border="1px" borderColor="red.200">
                <StatLabel color="red.700">High Priority</StatLabel>
                <StatNumber color="red.700">{priorityCounts.high}</StatNumber>
                <StatHelpText fontSize="sm">
                  {inpatientCasesheets.length > 0 ? Math.round((priorityCounts.high / inpatientCasesheets.length) * 100) : 0}%
                </StatHelpText>
              </Stat>
            </SimpleGrid>
          )}

          {/* Main IPD Content */}
          <Box bg="white" borderRadius="xl" border="1px" borderColor={borderColor} overflow="hidden">
            <Box p={6}>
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
                        isDisabled={!searchTerm}
                      >
                        Clear Search
                      </Button>
                      <Button
                        leftIcon={<FiArrowUp />}
                        colorScheme="blue"
                        onClick={refreshData}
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
                      <FaStethoscope color="#4A5568" size={20} />
                      <Text fontSize="lg" fontWeight="medium" color="gray.700">
                        Your Inpatient Cases {filteredInpatientCasesheets.length > 0 && `(${filteredInpatientCasesheets.length})`}
                      </Text>
                    </HStack>
                    {searchTerm && filteredInpatientCasesheets.length > 0 && (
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
                  <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6}>
                    {filteredInpatientCasesheets.map((casesheet) => (
                      <CasesheetCard
                        key={casesheet.casesheet_id}
                        casesheet={casesheet}
                        bg={cardBg}
                        borderColor={borderColor}
                        currentDoctorId={employeeId}
                      />
                    ))}
                  </SimpleGrid>
                ) : (
                  <Box textAlign="center" py={12}>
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
            </Box>
          </Box>
        </VStack>
      </Container>
    </Box>
  );
};

const CasesheetCard = ({ casesheet, bg, borderColor, currentDoctorId }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return 'Invalid date';
    }
  };

  const calculateAge = (dob) => {
    if (!dob) return 'N/A';
    try {
      const birthDate = new Date(dob);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();

      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }

      return age;
    } catch (error) {
      return 'N/A';
    }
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

  const getTimeSinceCheckIn = (checkInTime) => {
    if (!checkInTime) return 'N/A';
    try {
      const checkIn = new Date(checkInTime);
      const now = new Date();
      const diffMs = now - checkIn;
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

      if (diffHours < 1) return 'Just now';
      if (diffHours < 24) return `${diffHours}h ago`;
      return `${Math.floor(diffHours / 24)}d ago`;
    } catch (error) {
      return 'N/A';
    }
  };

  const getAvatarUrl = (photoUrl) => {
    if (photoUrl && !photoUrl.includes('null') && photoUrl !== 'null') {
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
        bg={`${getSeverityColor(casesheet.nursing_notes?.severity_level)}.500`}
      />

      <CardHeader pb={3}>
        <VStack align="stretch" spacing={3}>
          {/* Patient Header */}
          <HStack justify="space-between" align="flex-start">
            <HStack spacing={3} align="flex-start">
              <Avatar
                size="sm"
                name={`${casesheet.first_name || ''} ${casesheet.last_name || ''}`}
                src={getAvatarUrl(casesheet.photo_url)}
                bg="blue.500"
              />
              <VStack align="flex-start" spacing={1}>
                <Heading size="md" color="gray.700">
                  {casesheet.first_name || ''} {casesheet.last_name || ''}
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
              colorScheme={getSeverityColor(casesheet.nursing_notes?.severity_level)}
              fontSize="sm"
              px={2}
              py={1}
              borderRadius="full"
            >
              {casesheet.nursing_notes?.severity_level || 'Not Specified'}
            </Badge>
          </HStack>

          {/* Case Info */}
          <HStack justify="space-between" fontSize="sm" color="gray.600">
            <Text fontWeight="medium">Case #{casesheet.casesheet_id || 'N/A'}</Text>
            <HStack>
              <Icon as={FiClock} />
              <Text>{getTimeSinceCheckIn(casesheet.check_in_time)}</Text>
            </HStack>
          </HStack>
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

          {/* Vital Signs */}
          {casesheet.nursing_notes?.vital_signs && (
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
              colorScheme="blue"
              flex={1}
              onClick={() => {
                window.open(`/start-examination/${casesheet.casesheet_id}`, '_blank');
              }}
            >
              Examine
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
                  <Box overflowX="auto">
                    <Table variant="simple" size="sm" minW="100%">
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
                </Box>

                {/* Nursing Notes */}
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

                {/* Timeline */}
                <Box>
                  <Text fontSize="sm" fontWeight="medium" color="gray.700" mb={2}>
                    Case Timeline
                  </Text>
                  <VStack align="stretch" spacing={2} fontSize="sm">
                    <HStack justify="space-between">
                      <Text color="gray.600">Admitted:</Text>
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

export default IPDConsultation;