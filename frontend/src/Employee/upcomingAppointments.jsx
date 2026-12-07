import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  VStack,
  HStack,
  Text,
  Avatar,
  Badge,
  Card,
  CardBody,
  Container,
  Heading,
  Flex,
  Spinner,
  Alert,
  AlertIcon,
  Divider,
  useColorModeValue,
  Button,
  useToast
} from '@chakra-ui/react';
import { CalendarIcon, TimeIcon, RepeatIcon } from '@chakra-ui/icons';
import { useAuth } from '../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

const EmployeeAppointments = () => {
  const { employeeId, isAuthenticated, user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [checkedInAppointments, setCheckedInAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const toast = useToast();

  // Memoize fetch functions to prevent unnecessary re-renders
  const fetchAppointments = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('Fetching appointments for employee ID:', employeeId);
      
      const response = await fetch(`${BaseUrl}/appointments/employee/${employeeId}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        setAppointments(data.data);
        console.log(`Found ${data.data.length} appointments`);
      } else {
        throw new Error(data.message || 'Failed to fetch appointments');
      }
    } catch (err) {
      console.error('Error fetching appointments:', err);
      setError(err.message || 'Error fetching appointments');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [employeeId]);

  const fetchCheckedInAppointments = useCallback(async () => {
    try {
      const response = await fetch(`${BaseUrl}/check-in`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.check_ins) {
        setCheckedInAppointments(data.check_ins);
        console.log(`Found ${data.check_ins.length} checked-in appointments`);
      }
    } catch (err) {
      console.error('Error fetching checked-in appointments:', err);
    }
  }, []);

  // Fetch all data in one function to reduce API calls
  const fetchAllData = useCallback(async () => {
    if (!isAuthenticated || !employeeId) return;
    
    try {
      setLoading(true);
      await Promise.all([
        fetchAppointments(),
        fetchCheckedInAppointments()
      ]);
    } catch (err) {
      console.error('Error fetching all data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthenticated, employeeId, fetchAppointments, fetchCheckedInAppointments]);

  // Fixed useEffect - removed loading from dependencies
  useEffect(() => {
    if (isAuthenticated && employeeId) {
      fetchAllData();
    } else if (!isAuthenticated) {
      setLoading(false);
      setError('Please log in to view appointments');
    }
  }, [isAuthenticated, employeeId, fetchAllData]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchAllData();
  };

  const isAppointmentCheckedIn = (appointmentId) => {
    return checkedInAppointments.some(checkIn => checkIn.appointment_id === appointmentId);
  };

  const handleConsulted = async (appointmentId) => {
    try {
      toast({
        title: 'Consultation Started',
        description: 'Consultation has been marked as started',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });

      console.log('Starting consultation for appointment:', appointmentId);
    } catch (error) {
      console.error('Error starting consultation:', error);
      toast({
        title: 'Error',
        description: 'Failed to start consultation',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      scheduled: 'blue',
      confirmed: 'green',
      cancelled: 'red',
      completed: 'gray',
      pending: 'orange'
    };
    return colors[status] || 'gray';
  };

  const extractAppointmentDateTime = (notes) => {
    if (!notes) return { date: 'Date not specified', time: 'Time not specified' };
    
    try {
      const match = notes.match(/on (.+?) at (.+)$/);
      if (match) {
        return {
          date: match[1].trim(),
          time: match[2].trim()
        };
      }
      
      const dateMatch = notes.match(/(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}/);
      const timeMatch = notes.match(/\d{1,2}:\d{2} (AM|PM)/);
      
      return {
        date: dateMatch ? dateMatch[0] : 'Date not specified',
        time: timeMatch ? timeMatch[0] : 'Time not specified'
      };
    } catch (error) {
      return {
        date: 'Date not specified',
        time: 'Time not specified'
      };
    }
  };

  const formatAppointmentDate = (dateString) => {
    return dateString;
  };

  const getPatientAvatarUrl = (photoUrl) => {
    if (!photoUrl) return null;
    if (photoUrl.startsWith('http')) return photoUrl;
    if (photoUrl.startsWith('/')) return `http://localhost:6100${photoUrl}`;
    return photoUrl;
  };

  const cardBg = useColorModeValue('white', 'white');
  const borderColor = useColorModeValue('gray.200', 'gray.200');
  const headerBg = useColorModeValue('blue.50', 'blue.50');

  const notCheckedInAppointments = appointments.filter(appointment => 
    !isAppointmentCheckedIn(appointment.appointment_id)
  );

  const checkedInAppointmentsList = appointments.filter(appointment => 
    isAppointmentCheckedIn(appointment.appointment_id)
  );

  // Memoize appointment card rendering
  const renderAppointmentCard = React.useCallback((appointment, isCheckedIn = false) => {
    const { date, time } = extractAppointmentDateTime(appointment.notes);
    const patientAvatarUrl = getPatientAvatarUrl(appointment.patient.photo_url);
    
    return (
      <Card 
        key={appointment.appointment_id}
        bg={cardBg}
        border="1px"
        borderColor={borderColor}
        boxShadow="sm"
        _hover={{ boxShadow: 'md', transform: 'translateY(-2px)' }}
        transition="all 0.2s"
      >
        <CardBody py={6}>
          <VStack spacing={4} align="stretch">
            <Flex justify="space-between" align="start">
              <VStack align="start" spacing={1}>
                <HStack spacing={2}>
                  <Badge 
                    colorScheme={getStatusColor(appointment.status)}
                    fontSize="sm"
                    px={3}
                    py={1}
                    borderRadius="full"
                  >
                    {appointment.status.toUpperCase()}
                  </Badge>
                  {isCheckedIn && (
                    <Badge 
                      colorScheme="green"
                      fontSize="sm"
                      px={3}
                      py={1}
                      borderRadius="full"
                    >
                      CHECKED IN
                    </Badge>
                  )}
                </HStack>
                <Text fontSize="sm" color="blue.600" fontWeight="700" letterSpacing="wide">
                  {appointment.booking_number || `#${appointment.appointment_id}`}
                </Text>
              </VStack>
              
              <VStack align="end" spacing={1}>
                <HStack spacing={1}>
                  <CalendarIcon color="gray.500" boxSize={4} />
                  <Text fontSize="sm" color="gray.600" fontWeight="medium">
                    {formatAppointmentDate(date)}
                  </Text>
                </HStack>
                <HStack spacing={1}>
                  <TimeIcon color="gray.500" boxSize={4} />
                  <Text fontSize="sm" color="gray.600">
                    {time}
                  </Text>
                </HStack>
              </VStack>
            </Flex>

            <Divider />

            <Box>
              <Text fontWeight="bold" color="gray.700" fontSize="md" mb={4}>
                Patient Information
              </Text>
              <Flex gap={4} align="center">
                <Avatar
                  size="xl"
                  src={patientAvatarUrl}
                  name={appointment.patient.full_name}
                  bg="blue.100"
                  showBorder={true}
                  border="3px solid"
                  borderColor="blue.200"
                />
                <Box flex={1}>
                  <Text fontWeight="bold" color="gray.700" fontSize="xl">
                    {appointment.patient.full_name}
                  </Text>
                  <Text color="gray.600" fontSize="md" mt={1}>
                    Patient ID: {appointment.patient.id}
                  </Text>
                  <VStack align="start" spacing={2} mt={3}>
                    <HStack spacing={3}>
                      <Box>
                        <Text fontSize="sm" color="gray.500" fontWeight="medium">
                          Phone
                        </Text>
                        <Text fontSize="sm" color="gray.700">
                          {appointment.patient.phone}
                        </Text>
                      </Box>
                      <Box>
                        <Text fontSize="sm" color="gray.500" fontWeight="medium">
                          Email
                        </Text>
                        <Text fontSize="sm" color="gray.700">
                          {appointment.patient.email}
                        </Text>
                      </Box>
                    </HStack>
                  </VStack>
                </Box>
              </Flex>
            </Box>

            <Box bg="gray.50" p={4} borderRadius="lg">
              <VStack align="start" spacing={3}>
                <Text fontWeight="medium" color="gray.700">
                  Appointment Details
                </Text>
                <Flex direction={{ base: 'column', md: 'row' }} gap={6} align="start">
                  <VStack align="start" spacing={1}>
                    <Text fontSize="sm" color="gray.600" fontWeight="medium">
                      Slot Information
                    </Text>
                    <Badge colorScheme="purple" fontSize="md" px={3} py={1}>
                      Slot {appointment.slot_no}
                    </Badge>
                  </VStack>
                  <VStack align="start" spacing={1}>
                    <Text fontSize="sm" color="gray.600" fontWeight="medium">
                      Scheduled Time
                    </Text>
                    <Text fontSize="sm" color="gray.700">
                      {formatAppointmentDate(date)} at {time}
                    </Text>
                  </VStack>
                  <VStack align="start" spacing={1} flex={1}>
                    <Text fontSize="sm" color="gray.600" fontWeight="medium">
                      Appointment Notes
                    </Text>
                    <Text fontSize="sm" color="gray.700">
                      {appointment.notes}
                    </Text>
                  </VStack>
                </Flex>
              </VStack>
            </Box>

            <Flex justify="flex-end" gap={3} pt={2}>
              {isCheckedIn ? (
                <Button 
                  size="sm" 
                  colorScheme="blue"
                  onClick={() => handleConsulted(appointment.appointment_id)}
                >
                  Consult
                </Button>
              ) : (
                <Text color="gray.500" fontSize="sm" fontStyle="italic">
                  Waiting for patient check-in
                </Text>
              )}
              <Button size="sm" colorScheme="blue" variant="outline">
                Reschedule
              </Button>
            </Flex>
          </VStack>
        </CardBody>
      </Card>
    );
  }, [cardBg, borderColor]);

  // Early return for loading state
  if (loading && !appointments.length && isAuthenticated && employeeId) {
    return (
      <Container maxW="6xl" py={8}>
        <Flex justify="center" align="center" minH="400px">
          <VStack spacing={4}>
            <Spinner size="xl" color="blue.500" thickness="3px" />
            <Text color="gray.600">Loading appointments...</Text>
          </VStack>
        </Flex>
      </Container>
    );
  }

  if (!isAuthenticated) {
    return (
      <Container maxW="6xl" py={8}>
        <Alert status="error" borderRadius="lg">
          <AlertIcon />
          Please log in to view your appointments
        </Alert>
      </Container>
    );
  }

  if (!employeeId) {
    return (
      <Container maxW="6xl" py={8}>
        <Alert status="warning" borderRadius="lg">
          <AlertIcon />
          Unable to determine employee information. Please contact support.
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxW="6xl" py={8}>
      <VStack spacing={6} align="stretch">
        <Card bg={headerBg} border="1px" borderColor="blue.100">
          <CardBody>
            <Flex justify="space-between" align="center">
              <VStack align="start" spacing={1}>
                <Heading size="lg" color="gray.700">
                  My Upcoming Appointments
                </Heading>
                <Text color="gray.600" fontSize="md">
                  Welcome, Dr. {user?.first_name} {user?.last_name}
                </Text>
                <Text color="gray.500" fontSize="sm">
                  {user?.designation} - {user?.department}
                </Text>
              </VStack>
              
              <Button
                leftIcon={<RepeatIcon />}
                colorScheme="blue"
                variant="outline"
                onClick={handleRefresh}
                isLoading={refreshing}
                loadingText="Refreshing"
              >
                Refresh
              </Button>
            </Flex>
          </CardBody>
        </Card>

        <Box>
          <Text color="gray.600" fontSize="lg" fontWeight="medium">
            Total: {appointments.length} appointment{appointments.length !== 1 ? 's' : ''}
          </Text>
          <HStack spacing={4} mt={2}>
            <Badge colorScheme="blue" fontSize="sm" px={3} py={1}>
              Waiting for Check-in: {notCheckedInAppointments.length}
            </Badge>
            <Badge colorScheme="green" fontSize="sm" px={3} py={1}>
              Ready for Consultation: {checkedInAppointmentsList.length}
            </Badge>
          </HStack>
        </Box>

        {error && (
          <Alert status="error" borderRadius="lg">
            <AlertIcon />
            {error}
            <Button
              size="sm"
              colorScheme="red"
              variant="ghost"
              ml="auto"
              onClick={fetchAllData}
            >
              Retry
            </Button>
          </Alert>
        )}

        {appointments.length === 0 && !loading ? (
          <Card bg={cardBg} border="1px" borderColor={borderColor} boxShadow="sm">
            <CardBody py={10}>
              <VStack spacing={4}>
                <CalendarIcon boxSize={8} color="gray.400" />
                <Text color="gray.500" fontSize="lg">
                  No upcoming appointments
                </Text>
                <Button
                  colorScheme="blue"
                  variant="ghost"
                  onClick={handleRefresh}
                >
                  Check for new appointments
                </Button>
              </VStack>
            </CardBody>
          </Card>
        ) : (
          <>
            {notCheckedInAppointments.length > 0 && (
              <Box>
                <Heading size="md" color="gray.700" mb={4}>
                  Appointments Waiting for Patient Check-in ({notCheckedInAppointments.length})
                </Heading>
                <VStack spacing={4} align="stretch">
                  {notCheckedInAppointments.map(appointment => 
                    renderAppointmentCard(appointment, false)
                  )}
                </VStack>
              </Box>
            )}

            {checkedInAppointmentsList.length > 0 && (
              <Box>
                <Heading size="md" color="gray.700" mb={4}>
                  Ready for Consultation ({checkedInAppointmentsList.length})
                </Heading>
                <VStack spacing={4} align="stretch">
                  {checkedInAppointmentsList.map(appointment => 
                    renderAppointmentCard(appointment, true)
                  )}
                </VStack>
              </Box>
            )}
          </>
        )}
      </VStack>
    </Container>
  );
};

export default EmployeeAppointments;