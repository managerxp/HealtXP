import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  FormControl,
  FormLabel,
  Input,
  Select,
  Button,
  Grid,
  GridItem,
  useToast,
  Card,
  CardBody,
  CardHeader,
  Flex,
  Spinner,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Icon,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  HStack,
  VStack,
  Divider,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  SimpleGrid
} from '@chakra-ui/react';
import { 
  FaUserInjured, 
  FaAmbulance, 
  FaClock, 
  FaPlus, 
  FaEye, 
  FaCalendarAlt,
  FaVenusMars,
  FaBirthdayCake,
  FaUserTag,
  FaFileMedical
} from 'react-icons/fa';
import { format } from 'date-fns';
import {useAuth} from '../context/AuthContext';
const BaseUrl = import.meta.env.VITE_API_URL ;
const EmergencyRegistration = () => {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(false);
  const [registrations, setRegistrations] = useState([]);
  const [selectedRegistration, setSelectedRegistration] = useState(null);
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    today: 0
  });
  const { user } = useAuth(); 
  const hospital_id = user?.hospital_id; 
  const empid = user?.emp_id;

  const [formData, setFormData] = useState({
    hospital_id: hospital_id ,  
    temp_patent_name: '',
    gender: '',
    age: '',
    arrival_datetime: '',
    arrival_mode: '',
    emergency_type: '',
    brought_by: ''
  }); 

  // Fetch emergency registrations
  const fetchRegistrations = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${BaseUrl}/emergency-patient?hospital_id=${hospital_id}`);
      const data = await response.json();
      
      if (data.success) {
        setRegistrations(data.data);
        
        // Calculate stats
        const today = new Date().toISOString().split('T')[0];
        const todayRegistrations = data.data.filter(reg => 
          new Date(reg.created_at).toISOString().split('T')[0] === today
        );
        
        setStats({
          total: data.pagination?.total || data.data.length,
          active: data.data.length,
          today: todayRegistrations.length
        });
      }
    } catch (error) {
      console.error('Error fetching registrations:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch emergency registrations',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRegistrations();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Updated validation - arrival_mode, emergency_type, and arrival_datetime are now required
    if (!formData.arrival_mode || !formData.emergency_type || !formData.arrival_datetime) {
      toast({
        title: 'Validation Error',
        description: 'Arrival mode, emergency type, and arrival date/time are required',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setLoading(true);
    
    try {
      const registrationData = {
        ...formData,
        hospital_id: hospital_id,
        age: formData.age ? parseInt(formData.age) : null,
        created_by: empid
      };

      const response = await fetch(`${BaseUrl}/emergency-patient`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(registrationData),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: 'Success',
          description: 'Emergency registration created successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });

        // Reset form
        setFormData({
          hospital_id: hospital_id ,
          temp_patent_name: '',
          gender: '',
          age: '',
          arrival_datetime: '',
          arrival_mode: '',
          emergency_type: '',
          brought_by: ''
        });

        // Refresh registrations
        fetchRegistrations();
        
        // Switch to view tab
        setActiveTab(1);
      } else {
        throw new Error(data.message || 'Failed to create registration');
      }
    } catch (error) {
      console.error('Error creating registration:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to create emergency registration',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const viewRegistrationDetails = (registration) => {
    setSelectedRegistration(registration);
    onOpen();
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Active': return 'green';
      case 'Discharged': return 'blue';
      case 'Transferred': return 'orange';
      case 'Deceased': return 'red';
      default: return 'gray';
    }
  };

  const getEmergencyTypeColor = (type) => {
    switch (type) {
      case 'Trauma': return 'red';
      case 'Cardiac': return 'pink';
      case 'Respiratory': return 'teal';
      case 'Neurological': return 'purple';
      case 'Pediatric': return 'yellow';
      default: return 'blue';
    }
  };

  return (
    <Container maxW="container.xl" py={8}>
      {/* Header */}
      <Box mb={8}>
        <Flex align="center" mb={2}>
          <Icon as={FaUserInjured} w={8} h={8} color="blue.500" mr={3} />
          <Heading as="h1" size="xl" color="gray.800">
            Emergency Department
          </Heading>
        </Flex>
        <Text color="gray.600" fontSize="lg">
          Patient Registration & Management System
        </Text>
      </Box>

      {/* Stats Cards */}
      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6} mb={8}>
        <Card bg="white" boxShadow="sm" border="1px" borderColor="gray.100">
          <CardBody>
            <Stat>
              <Flex align="center">
                <Box mr={4} p={3} bg="blue.50" borderRadius="lg">
                  <Icon as={FaUserInjured} w={6} h={6} color="blue.500" />
                </Box>
                <Box>
                  <StatLabel color="gray.600">Active Cases</StatLabel>
                  <StatNumber color="gray.800">{stats.active}</StatNumber>
                  <StatHelpText color="gray.500">Currently registered</StatHelpText>
                </Box>
              </Flex>
            </Stat>
          </CardBody>
        </Card>

        <Card bg="white" boxShadow="sm" border="1px" borderColor="gray.100">
          <CardBody>
            <Stat>
              <Flex align="center">
                <Box mr={4} p={3} bg="green.50" borderRadius="lg">
                  <Icon as={FaCalendarAlt} w={6} h={6} color="green.500" />
                </Box>
                <Box>
                  <StatLabel color="gray.600">Today's Registrations</StatLabel>
                  <StatNumber color="gray.800">{stats.today}</StatNumber>
                  <StatHelpText color="gray.500">New cases today</StatHelpText>
                </Box>
              </Flex>
            </Stat>
          </CardBody>
        </Card>

        <Card bg="white" boxShadow="sm" border="1px" borderColor="gray.100">
          <CardBody>
            <Stat>
              <Flex align="center">
                <Box mr={4} p={3} bg="purple.50" borderRadius="lg">
                  <Icon as={FaFileMedical} w={6} h={6} color="purple.500" />
                </Box>
                <Box>
                  <StatLabel color="gray.600">Total Cases</StatLabel>
                  <StatNumber color="gray.800">{stats.total}</StatNumber>
                  <StatHelpText color="gray.500">All time registrations</StatHelpText>
                </Box>
              </Flex>
            </Stat>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Main Content */}
      <Tabs index={activeTab} onChange={setActiveTab} colorScheme="blue" isLazy>
        <TabList mb={6} bg="white" p={2} borderRadius="lg" boxShadow="sm">
          <Tab>
            <Flex align="center">
              <Icon as={FaPlus} mr={2} />
              New Registration
            </Flex>
          </Tab>
          <Tab>
            <Flex align="center">
              <Icon as={FaEye} mr={2} />
              View Registrations ({registrations.length})
            </Flex>
          </Tab>
        </TabList>

        <TabPanels>
          {/* Registration Form Tab */}
          <TabPanel p={0}>
            <Card bg="white" boxShadow="md" border="1px" borderColor="gray.200">
              <CardHeader bg="blue.50" borderBottom="1px" borderColor="gray.200">
                <Heading size="md" color="gray.800">
                  <Flex align="center">
                    <Icon as={FaUserInjured} mr={3} />
                    Emergency Patient Registration
                  </Flex>
                </Heading>
                <Text color="gray.600" fontSize="sm" mt={2}>
                  Please fill in all required details for the emergency patient
                </Text>
              </CardHeader>
              <CardBody>
                <form onSubmit={handleSubmit}>
                  <Grid templateColumns={{ base: '1fr', md: 'repeat(2, 1fr)' }} gap={6}>
                    {/* Patient Name - NOT REQUIRED */}
                    <GridItem>
                      <FormControl>
                        <FormLabel color="gray.700">
                          Patient Name
                        </FormLabel>
                        <Input
                          name="temp_patent_name"
                          value={formData.temp_patent_name}
                          onChange={handleInputChange}
                          placeholder="Enter patient name"
                          bg="white"
                          borderColor="gray.300"
                          _hover={{ borderColor: 'blue.400' }}
                          _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182CE' }}
                        />
                      </FormControl>
                    </GridItem>

                    {/* Gender - NOT REQUIRED */}
                    <GridItem>
                      <FormControl>
                        <FormLabel color="gray.700">
                          Gender
                        </FormLabel>
                        <Select
                          name="gender"
                          value={formData.gender}
                          onChange={handleInputChange}
                          placeholder="Select gender"
                          bg="white"
                          borderColor="gray.300"
                          _hover={{ borderColor: 'blue.400' }}
                          _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182CE' }}
                        >
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </Select>
                      </FormControl>
                    </GridItem>

                    {/* Age - NOT REQUIRED */}
                    <GridItem>
                      <FormControl>
                        <FormLabel color="gray.700">
                          Age
                        </FormLabel>
                        <Input
                          name="age"
                          type="number"
                          value={formData.age}
                          onChange={handleInputChange}
                          placeholder="Enter age"
                          min="0"
                          max="120"
                          bg="white"
                          borderColor="gray.300"
                          _hover={{ borderColor: 'blue.400' }}
                          _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182CE' }}
                        />
                      </FormControl>
                    </GridItem>

                    {/* Arrival Mode - REQUIRED */}
                    <GridItem>
                      <FormControl isRequired>
                        <FormLabel color="gray.700">
                          Arrival Mode *
                        </FormLabel>
                        <Select
                          name="arrival_mode"
                          value={formData.arrival_mode}
                          onChange={handleInputChange}
                          placeholder="Select arrival mode"
                          bg="white"
                          borderColor="gray.300"
                          _hover={{ borderColor: 'blue.400' }}
                          _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182CE' }}
                        >
                          <option value="Ambulance">Ambulance</option>
                          <option value="Walk-in">Walk-in</option>
                          <option value="Private Vehicle">Private Vehicle</option>
                          <option value="Police">Police</option>
                          <option value="Referral">Referral</option>
                        </Select>
                      </FormControl>
                    </GridItem>

                    {/* Emergency Type - REQUIRED */}
                    <GridItem>
                      <FormControl isRequired>
                        <FormLabel color="gray.700">Emergency Type *</FormLabel>
                        <Select
                          name="emergency_type"
                          value={formData.emergency_type}
                          onChange={handleInputChange}
                          placeholder="Select emergency type"
                          bg="white"
                          borderColor="gray.300"
                          _hover={{ borderColor: 'blue.400' }}
                          _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182CE' }}
                        >
                          <option value="Trauma">Trauma</option>
                          <option value="Cardiac">Cardiac</option>
                          <option value="Respiratory">Respiratory</option>
                          <option value="Neurological">Neurological</option>
                          <option value="Pediatric">Pediatric</option>
                          <option value="Surgical">Surgical</option>
                          <option value="OB/GYN">OB/GYN</option>
                          <option value="Other">Other</option>
                        </Select>
                      </FormControl>
                    </GridItem>

                    {/* Brought By - NOT REQUIRED */}
                    <GridItem>
                      <FormControl>
                        <FormLabel color="gray.700">Brought By</FormLabel>
                        <Input
                          name="brought_by"
                          value={formData.brought_by}
                          onChange={handleInputChange}
                          placeholder="e.g., Family member, Police, EMS"
                          bg="white"
                          borderColor="gray.300"
                          _hover={{ borderColor: 'blue.400' }}
                          _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182CE' }}
                        />
                      </FormControl>
                    </GridItem>

                    {/* Arrival Date & Time - REQUIRED */}
                    <GridItem>
                      <FormControl isRequired>
                        <FormLabel color="gray.700">
                          Arrival Date & Time *
                        </FormLabel>
                        <Input
                          name="arrival_datetime"
                          type="datetime-local"
                          value={formData.arrival_datetime}
                          onChange={handleInputChange}
                          bg="white"
                          borderColor="gray.300"
                          _hover={{ borderColor: 'blue.400' }}
                          _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px #3182CE' }}
                        />
                      </FormControl>
                    </GridItem>
                  </Grid>

                  {/* Submit Button */}
                  <Flex justify="flex-end" mt={8} pt={6} borderTop="1px" borderColor="gray.200">
                    <Button
                      type="submit"
                      colorScheme="blue"
                      size="lg"
                      isLoading={loading}
                      loadingText="Registering..."
                      leftIcon={<FaPlus />}
                      px={8}
                    >
                      Register Patient
                    </Button>
                  </Flex>
                </form>
              </CardBody>
            </Card>
          </TabPanel>

          {/* View Registrations Tab */}
          <TabPanel p={0}>
            <Card bg="white" boxShadow="md" border="1px" borderColor="gray.200">
              <CardHeader bg="gray.50" borderBottom="1px" borderColor="gray.200">
                <Flex justify="space-between" align="center">
                  <Box>
                    <Heading size="md" color="gray.800">
                      Active Emergency Registrations
                    </Heading>
                    <Text color="gray.600" fontSize="sm" mt={1}>
                      Showing {registrations.length} active cases
                    </Text>
                  </Box>
                  <Button
                    colorScheme="blue"
                    leftIcon={<FaPlus />}
                    onClick={() => setActiveTab(0)}
                  >
                    New Registration
                  </Button>
                </Flex>
              </CardHeader>
              <CardBody>
                {loading ? (
                  <Flex justify="center" align="center" h="200px">
                    <Spinner size="xl" color="blue.500" />
                  </Flex>
                ) : registrations.length === 0 ? (
                  <Alert
                    status="info"
                    variant="subtle"
                    flexDirection="column"
                    alignItems="center"
                    justifyContent="center"
                    textAlign="center"
                    h="200px"
                    borderRadius="lg"
                    bg="blue.50"
                  >
                    <AlertIcon boxSize="40px" mr={0} />
                    <AlertTitle mt={4} mb={1} fontSize="lg">
                      No Active Registrations
                    </AlertTitle>
                    <AlertDescription maxWidth="sm">
                      There are currently no active emergency registrations.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <Box overflowX="auto">
                    <Table variant="simple" size="md">
                      <Thead bg="gray.50">
                        <Tr>
                          <Th color="gray.700">ID</Th>
                          <Th color="gray.700">Patient Name</Th>
                          <Th color="gray.700">Age/Gender</Th>
                          <Th color="gray.700">Emergency Type</Th>
                          <Th color="gray.700">Arrival Mode</Th>
                          <Th color="gray.700">Arrival Time</Th>
                          <Th color="gray.700">Status</Th>
                          <Th color="gray.700">Actions</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {registrations.map((reg) => (
                          <Tr key={reg.emergency_id} _hover={{ bg: 'gray.50' }}>
                            <Td fontWeight="medium" color="gray.800">
                              {reg.emergency_id.toString().padStart(0, '0')}
                            </Td>
                            <Td fontWeight="semibold" color="gray.800">
                              {reg.temp_patent_name || 'Unknown'}
                            </Td>
                            <Td>
                              <HStack>
                                <Text color="gray.700">{reg.age ? `${reg.age} yrs` : 'Unknown'}</Text>
                                {reg.age && reg.gender && <Text color="gray.500">•</Text>}
                                <Text color="gray.600">{reg.gender || 'Unknown'}</Text>
                              </HStack>
                            </Td>
                            <Td>
                              <Badge
                                colorScheme={getEmergencyTypeColor(reg.emergency_type)}
                                variant="subtle"
                                px={3}
                                py={1}
                                borderRadius="full"
                              >
                                {reg.emergency_type || 'Not specified'}
                              </Badge>
                            </Td>
                            <Td color="gray.600">{reg.arrival_mode || '-'}</Td>
                            <Td color="gray.600">
                              {format(new Date(reg.arrival_datetime), 'dd/MM/yyyy HH:mm')}
                            </Td>
                            <Td>
                              <Badge
                                colorScheme={getStatusColor(reg.status)}
                                variant="subtle"
                                px={3}
                                py={1}
                                borderRadius="full"
                              >
                                {reg.status}
                              </Badge>
                            </Td>
                            <Td>
                              <Button
                                size="sm"
                                colorScheme="blue"
                                variant="outline"
                                leftIcon={<FaEye />}
                                onClick={() => viewRegistrationDetails(reg)}
                              >
                                View
                              </Button>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                )}
              </CardBody>
            </Card>
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* Registration Details Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader bg="blue.50" borderBottom="1px" borderColor="gray.200">
            <Heading size="md">Emergency Registration Details</Heading>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py={6}>
            {selectedRegistration && (
              <VStack spacing={6} align="stretch">
                <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                  <Box>
                    <Text color="gray.600" fontSize="sm" mb={1}>Patient Name</Text>
                    <Text fontWeight="semibold" color="gray.800">{selectedRegistration.temp_patent_name || 'Unknown'}</Text>
                  </Box>
                  <Box>
                    <Text color="gray.600" fontSize="sm" mb={1}>Registration ID</Text>
                    <Text fontWeight="semibold" color="gray.800">
                      ER-{selectedRegistration.emergency_id.toString().padStart(4, '0')}
                    </Text>
                  </Box>
                </Grid>

                <Divider />

                <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                  <Box>
                    <Text color="gray.600" fontSize="sm" mb={1}>Age & Gender</Text>
                    <Text fontWeight="medium" color="gray.800">
                      {selectedRegistration.age ? `${selectedRegistration.age} years` : 'Unknown'} • {selectedRegistration.gender || 'Unknown'}
                    </Text>
                  </Box>
                  <Box>
                    <Text color="gray.600" fontSize="sm" mb={1}>Emergency Type</Text>
                    <Badge
                      colorScheme={getEmergencyTypeColor(selectedRegistration.emergency_type)}
                      variant="subtle"
                      px={3}
                      py={1}
                      borderRadius="full"
                    >
                      {selectedRegistration.emergency_type || 'Not specified'}
                    </Badge>
                  </Box>
                </Grid>

                <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                  <Box>
                    <Text color="gray.600" fontSize="sm" mb={1}>Arrival Mode</Text>
                    <Text color="gray.800">{selectedRegistration.arrival_mode || '-'}</Text>
                  </Box>
                  <Box>
                    <Text color="gray.600" fontSize="sm" mb={1}>Brought By</Text>
                    <Text color="gray.800">{selectedRegistration.brought_by || '-'}</Text>
                  </Box>
                </Grid>

                <Divider />

                <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                  <Box>
                    <Text color="gray.600" fontSize="sm" mb={1}>Arrival Time</Text>
                    <Text color="gray.800">
                      {format(new Date(selectedRegistration.arrival_datetime), 'dd/MM/yyyy HH:mm')}
                    </Text>
                  </Box>
                  <Box>
                    <Text color="gray.600" fontSize="sm" mb={1}>Registration Time</Text>
                    <Text color="gray.800">
                      {format(new Date(selectedRegistration.created_at), 'dd/MM/yyyy HH:mm')}
                    </Text>
                  </Box>
                </Grid>

                <Box>
                  <Text color="gray.600" fontSize="sm" mb={1}>Status</Text>
                  <Badge
                    colorScheme={getStatusColor(selectedRegistration.status)}
                    variant="subtle"
                    px={3}
                    py={1}
                    borderRadius="full"
                    fontSize="md"
                  >
                    {selectedRegistration.status}
                  </Badge>
                </Box>
              </VStack>
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Container>
  );
};

export default EmergencyRegistration;