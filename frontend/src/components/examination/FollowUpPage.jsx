import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Box,
  Container,
  VStack,
  HStack,
  Text,
  Heading,
  Card,
  CardHeader,
  CardBody,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Button,
  Select,
  Avatar,
  Badge,
  useToast,
  Flex,
  Grid,
  GridItem,
  IconButton,
  useColorModeValue,
  SimpleGrid,
  Divider,
  Progress,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Tag,
  TagLabel,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Collapse,
  Icon,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure
} from '@chakra-ui/react';
import { 
  ChevronLeftIcon, 
  CalendarIcon, 
  ChevronDownIcon,
  ChevronUpIcon,
  TimeIcon,
  CheckCircleIcon,
  WarningIcon,
  InfoIcon,
  EditIcon
} from '@chakra-ui/icons';
import { FaUserInjured, FaNotesMedical, FaHistory, FaStethoscope } from 'react-icons/fa';
const BaseUrl = import .meta.env.VITE_API_URL;
const CreateFollowUpPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [loading, setLoading] = useState(false);
  const [patientData, setPatientData] = useState(null);
  const [followUpHistory, setFollowUpHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [editingFollowUp, setEditingFollowUp] = useState(null);
  const [rescheduleLoading, setRescheduleLoading] = useState(false);
  
  const [formData, setFormData] = useState({
    patient_id: '',
    casesheet_id: '',
    follow_up_date: '',
    notes: '',
    status: 'pending'
  });

  useEffect(() => {
    const initializeData = async () => {
      const stateData = location.state?.followUpData;
      const sessionData = sessionStorage.getItem('followUpData');
      
      let data;
      if (stateData) {
        data = stateData;
      } else if (sessionData) {
        data = JSON.parse(sessionData);
        sessionStorage.removeItem('followUpData');
      } else {
        toast({
          title: 'Error',
          description: 'No patient data found. Please go back and try again.',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
        navigate(-1);
        return;
      }

      setPatientData(data);
      setFormData(prev => ({
        ...prev,
        patient_id: data.patient_id,
        casesheet_id: data.casesheet_id
      }));

      await fetchFollowUpHistory(data.casesheet_id);
    };

    initializeData();
  }, [location, navigate, toast]);

  const fetchFollowUpHistory = async (casesheetId) => {
    setLoadingHistory(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/follow-ups/casesheet/${casesheetId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();
      if (data.success) {
        setFollowUpHistory(data.data || []);
      }
    } catch (error) {
      console.error('Error fetching follow-up history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.follow_up_date) {
      toast({
        title: 'Error',
        description: 'Please select a follow-up date',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const currentDate = new Date().toISOString().split('T')[0];
    if (new Date(formData.follow_up_date) < new Date(currentDate)) {
      toast({
        title: 'Error',
        description: 'Follow-up date cannot be in the past',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/follow-ups`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: 'Success',
          description: 'Follow-up scheduled successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });

        await fetchFollowUpHistory(formData.casesheet_id);
        
        setFormData(prev => ({
          ...prev,
          follow_up_date: '',
          notes: '',
          status: 'pending'
        }));

        if (location.state?.fromExamination) {
          navigate(-1);
        }
      } else {
        throw new Error(data.error || 'Failed to create follow-up');
      }
    } catch (error) {
      console.error('Error creating follow-up:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to schedule follow-up',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleReschedule = (followUp) => {
    setEditingFollowUp(followUp);
    setFormData(prev => ({
      ...prev,
      follow_up_date: followUp.follow_up_date.split('T')[0],
      notes: followUp.notes || '',
      status: followUp.status
    }));
    onOpen();
  };

  const handleRescheduleSubmit = async () => {
    if (!formData.follow_up_date) {
      toast({
        title: 'Error',
        description: 'Please select a follow-up date',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const currentDate = new Date().toISOString().split('T')[0];
    if (new Date(formData.follow_up_date) < new Date(currentDate)) {
      toast({
        title: 'Error',
        description: 'Follow-up date cannot be in the past',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setRescheduleLoading(true);

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/follow-ups/${editingFollowUp.follow_up_id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          follow_up_date: formData.follow_up_date,
          notes: formData.notes,
          status: formData.status
        })
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: 'Success',
          description: 'Follow-up rescheduled successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });

        await fetchFollowUpHistory(formData.casesheet_id);
        onClose();
        setEditingFollowUp(null);
        
        // Reset form for new follow-up
        setFormData(prev => ({
          ...prev,
          follow_up_date: '',
          notes: '',
          status: 'pending'
        }));
      } else {
        throw new Error(data.error || 'Failed to reschedule follow-up');
      }
    } catch (error) {
      console.error('Error rescheduling follow-up:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to reschedule follow-up',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setRescheduleLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return 'green';
      case 'confirmed': return 'blue';
      case 'cancelled': return 'red';
      default: return 'orange';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed': return CheckCircleIcon;
      case 'confirmed': return CheckCircleIcon;
      case 'cancelled': return WarningIcon;
      default: return TimeIcon;
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const headerBg = useColorModeValue('purple.50', 'purple.900');
  const accentColor = 'purple.500';

  if (!patientData) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <Progress size="xs" isIndeterminate width="200px" colorScheme="purple" />
          <Text color="gray.600">Loading patient data...</Text>
        </VStack>
      </Box>
    );
  }

  const pendingFollowUps = followUpHistory.filter(fu => fu.status === 'pending');
  const hasPendingFollowUps = pendingFollowUps.length > 0;

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Professional Header */}
      <Box bg="white" borderBottom="1px" borderColor={borderColor} shadow="sm" position="sticky" top={0} zIndex={10}>
        <Container maxW="container.xl">
          <Flex justify="space-between" align="center" py={4}>
            <HStack spacing={4}>
              <IconButton
                icon={<ChevronLeftIcon />}
                onClick={() => navigate(-1)}
                variant="ghost"
                aria-label="Go back"
                size="md"
                colorScheme="purple"
              />
              <VStack align="start" spacing={1}>
                <Heading size="lg" color="gray.800" fontWeight="700">
                  Schedule Follow-up
                </Heading>
                <HStack spacing={4} color="gray.600" fontSize="sm">
                  <Text>Patient: <Text as="span" fontWeight="600">{patientData.patient_name}</Text></Text>
                  <Text>•</Text>
                  <Text>Case #{patientData.casesheet_id}</Text>
                </HStack>
              </VStack>
            </HStack>
            
            <HStack spacing={3}>
              <Button variant="outline" onClick={() => navigate(-1)} size="md">
                Cancel
              </Button>
              <Button
                colorScheme="purple"
                onClick={handleSubmit}
                isLoading={loading}
                loadingText="Scheduling..."
                size="md"
                leftIcon={<CalendarIcon />}
              >
                Schedule Follow-up
              </Button>
            </HStack>
          </Flex>
        </Container>
      </Box>

      <Container maxW="container.xl" py={8}>
        <Grid templateColumns={{ base: "1fr", lg: "400px 1fr" }} gap={8}>
          {/* Patient Information Sidebar */}
          <GridItem>
            <VStack spacing={6} align="stretch">
              {/* Patient Profile Card */}
              <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="md">
                <CardHeader pb={4} bg={headerBg} borderBottom="1px" borderColor={borderColor}>
                  <VStack align="center" spacing={4}>
                    <Avatar size="xl" name={patientData.patient_name} bg="purple.500" color="white" />
                    <VStack spacing={1} textAlign="center">
                      <Heading size="md">{patientData.patient_name}</Heading>
                      <Text color="gray.600" fontSize="sm">
                        {patientData.patient_age} years • {patientData.patient_gender}
                      </Text>
                      <Badge colorScheme="purple" variant="subtle" fontSize="xs">
                        Case #{patientData.casesheet_id}
                      </Badge>
                    </VStack>
                  </VStack>
                </CardHeader>
                
                <CardBody>
                  <VStack align="stretch" spacing={4}>
                    <Box>
                      <HStack spacing={2} mb={2}>
                        <Icon as={FaUserInjured} color="purple.500" boxSize={4} />
                        <Text fontWeight="600" color="gray.700">Chief Complaint</Text>
                      </HStack>
                      <Text color="gray.600" fontSize="sm" bg="gray.50" p={3} borderRadius="md">
                        {patientData.chief_complaint || 'Not specified'}
                      </Text>
                    </Box>
                    
                    <Divider />
                    
                    <Box>
                      <HStack spacing={2} mb={3}>
                        <Icon as={FaNotesMedical} color="purple.500" boxSize={4} />
                        <Text fontWeight="600" color="gray.700">Medical Information</Text>
                      </HStack>
                      <VStack align="start" spacing={2}>
                        <Box>
                          <Text fontWeight="500" fontSize="sm" color="gray.700">Allergies</Text>
                          <Text fontSize="sm" color="gray.600">
                            {patientData.allergies || 'None documented'}
                          </Text>
                        </Box>
                        <Box>
                          <Text fontWeight="500" fontSize="sm" color="gray.700">Current Medications</Text>
                          <Text fontSize="sm" color="gray.600">
                            {patientData.current_medications || 'None documented'}
                          </Text>
                        </Box>
                      </VStack>
                    </Box>
                  </VStack>
                </CardBody>
              </Card>

              {/* Follow-up Statistics */}
              <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="md">
                <CardHeader pb={3}>
                  <HStack spacing={2}>
                    <Icon as={FaHistory} color="purple.500" />
                    <Heading size="sm" color="gray.800">Follow-up History</Heading>
                  </HStack>
                </CardHeader>
                <CardBody pt={0}>
                  <VStack spacing={4}>
                    <SimpleGrid columns={2} spacing={4} width="full">
                      <Stat>
                        <StatLabel fontSize="xs">Total Follow-ups</StatLabel>
                        <StatNumber fontSize="lg" color="purple.500">
                          {followUpHistory.length}
                        </StatNumber>
                      </Stat>
                      <Stat>
                        <StatLabel fontSize="xs">Pending</StatLabel>
                        <StatNumber fontSize="lg" color="orange.500">
                          {pendingFollowUps.length}
                        </StatNumber>
                      </Stat>
                    </SimpleGrid>
                    
                    <Button
                      variant="outline"
                      colorScheme="purple"
                      size="sm"
                      width="full"
                      onClick={() => setShowHistory(!showHistory)}
                      rightIcon={showHistory ? <ChevronUpIcon /> : <ChevronDownIcon />}
                    >
                      {showHistory ? 'Hide History' : 'View History'}
                    </Button>
                  </VStack>
                </CardBody>
              </Card>
            </VStack>
          </GridItem>

          {/* Main Content Area */}
          <GridItem>
            <VStack spacing={6} align="stretch">
              {/* Alert for pending follow-ups */}
              {hasPendingFollowUps && (
                <Alert status="info" borderRadius="md" variant="left-accent">
                  <AlertIcon />
                  <Box>
                    <AlertTitle>Pending Follow-ups</AlertTitle>
                    <AlertDescription>
                      This patient has {pendingFollowUps.length} pending follow-up(s). 
                      You can reschedule them below.
                    </AlertDescription>
                  </Box>
                </Alert>
              )}

              {/* Follow-up Form */}
              <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="md">
                <CardHeader pb={4} bg={headerBg} borderBottom="1px" borderColor={borderColor}>
                  <HStack spacing={3}>
                    <Icon as={FaStethoscope} color="purple.500" boxSize={5} />
                    <Heading size="md" color="gray.800">
                      New Follow-up Appointment
                    </Heading>
                  </HStack>
                </CardHeader>
                
                <CardBody>
                  <form onSubmit={handleSubmit}>
                    <VStack spacing={6} align="stretch">
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                        <FormControl isRequired>
                          <FormLabel fontWeight="600" color="gray.700">
                            Follow-up Date
                          </FormLabel>
                          <Input
                            type="date"
                            value={formData.follow_up_date}
                            onChange={(e) => handleInputChange('follow_up_date', e.target.value)}
                            min={new Date().toISOString().split('T')[0]}
                            size="lg"
                            bg="white"
                            borderColor="gray.300"
                            _hover={{ borderColor: 'gray.400' }}
                            _focus={{ borderColor: 'purple.500', boxShadow: '0 0 0 1px purple.500' }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontWeight="600" color="gray.700">
                            Status
                          </FormLabel>
                          <Select
                            value={formData.status}
                            onChange={(e) => handleInputChange('status', e.target.value)}
                            size="lg"
                            bg="white"
                            borderColor="gray.300"
                            _hover={{ borderColor: 'gray.400' }}
                            _focus={{ borderColor: 'purple.500', boxShadow: '0 0 0 1px purple.500' }}
                          >
                            <option value="pending"> Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                          </Select>
                        </FormControl>
                      </SimpleGrid>

                      <FormControl>
                        <FormLabel fontWeight="600" color="gray.700">
                          Clinical Notes & Instructions
                        </FormLabel>
                        <Textarea
                          value={formData.notes}
                          onChange={(e) => handleInputChange('notes', e.target.value)}
                          placeholder="Enter detailed follow-up notes, specific instructions for the patient, medication adjustments, or any special considerations..."
                          rows={6}
                          size="lg"
                          bg="white"
                          borderColor="gray.300"
                          _hover={{ borderColor: 'gray.400' }}
                          _focus={{ borderColor: 'purple.500', boxShadow: '0 0 0 1px purple.500' }}
                          resize="vertical"
                        />
                      </FormControl>

                      <Flex justify="flex-end" gap={4} pt={4} borderTop="1px" borderColor="gray.200">
                        <Button variant="outline" onClick={() => navigate(-1)} size="lg">
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          colorScheme="purple"
                          size="lg"
                          leftIcon={<CalendarIcon />}
                          isLoading={loading}
                          loadingText="Scheduling..."
                          px={8}
                        >
                          Schedule Follow-up
                        </Button>
                      </Flex>
                    </VStack>
                  </form>
                </CardBody>
              </Card>

              {/* Follow-up History Section */}
              <Collapse in={showHistory} animateOpacity>
                <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="md">
                  <CardHeader pb={3}>
                    <HStack spacing={3}>
                      <Icon as={FaHistory} color="purple.500" />
                      <Heading size="md" color="gray.800">
                        Follow-up History
                      </Heading>
                      <Badge colorScheme="purple" variant="subtle">
                        {followUpHistory.length} total
                      </Badge>
                    </HStack>
                  </CardHeader>
                  
                  <CardBody pt={0}>
                    {loadingHistory ? (
                      <VStack spacing={4} py={8}>
                        <Progress size="xs" isIndeterminate width="100%" colorScheme="purple" />
                        <Text color="gray.600">Loading follow-up history...</Text>
                      </VStack>
                    ) : followUpHistory.length > 0 ? (
                      <Table variant="simple" size="sm">
                        <Thead>
                          <Tr>
                            <Th>Date</Th>
                            <Th>Status</Th>
                            <Th>Notes</Th>
                            <Th>Actions</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {followUpHistory.map((followUp) => (
                            <Tr key={followUp.follow_up_id} _hover={{ bg: 'gray.50' }}>
                              <Td fontWeight="600">{formatDate(followUp.follow_up_date)}</Td>
                              <Td>
                                <Tag colorScheme={getStatusColor(followUp.status)} size="sm">
                                  <Icon as={getStatusIcon(followUp.status)} mr={1} />
                                  <TagLabel>{followUp.status}</TagLabel>
                                </Tag>
                              </Td>
                              <Td maxW="200px" isTruncated title={followUp.notes}>
                                {followUp.notes || 'No notes'}
                              </Td>
                              <Td>
                                <IconButton
                                  icon={<EditIcon />}
                                  size="sm"
                                  colorScheme="purple"
                                  variant="ghost"
                                  aria-label="Reschedule follow-up"
                                  onClick={() => handleReschedule(followUp)}
                                  isDisabled={followUp.status === 'completed'}
                                />
                              </Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    ) : (
                      <VStack spacing={3} py={8}>
                        <InfoIcon boxSize={8} color="gray.400" />
                        <Text color="gray.600" textAlign="center">
                          No follow-up history found for this patient.
                        </Text>
                      </VStack>
                    )}
                  </CardBody>
                </Card>
              </Collapse>
            </VStack>
          </GridItem>
        </Grid>
      </Container>

      {/* Reschedule Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            <HStack spacing={2}>
              <EditIcon color="purple.500" />
              <Text>Reschedule Follow-up</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <Alert status="info" size="sm" borderRadius="md">
                <AlertIcon />
                <Text fontSize="sm">You are rescheduling follow-up for {patientData.patient_name}</Text>
              </Alert>
              
              <FormControl isRequired>
                <FormLabel fontWeight="600">New Follow-up Date</FormLabel>
                <Input
                  type="date"
                  value={formData.follow_up_date}
                  onChange={(e) => handleInputChange('follow_up_date', e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                  size="lg"
                />
              </FormControl>

              <FormControl>
                <FormLabel fontWeight="600">Status</FormLabel>
                <Select
                  value={formData.status}
                  onChange={(e) => handleInputChange('status', e.target.value)}
                  size="lg"
                >
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel fontWeight="600">Notes</FormLabel>
                <Textarea
                  value={formData.notes}
                  onChange={(e) => handleInputChange('notes', e.target.value)}
                  placeholder="Update follow-up notes if needed..."
                  rows={3}
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <HStack spacing={3}>
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button
                colorScheme="purple"
                onClick={handleRescheduleSubmit}
                isLoading={rescheduleLoading}
                loadingText="Rescheduling..."
                leftIcon={<EditIcon />}
              >
                Reschedule
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default CreateFollowUpPage;