import React, { useState } from 'react';
import {
  ChakraProvider,
  Box,
  Container,
  Heading,
  Text,
  VStack,
  HStack,
  Card,
  CardBody,
  Button,
  Divider,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  ThemeProvider,
  extendTheme,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Select,
  Checkbox,
  Icon,
  Grid,
  GridItem,
  Badge,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  RadioGroup,
  Radio,
  Stack,
} from '@chakra-ui/react';
import {
  FaUserMd,
  FaHospital,
  FaPaperPlane,
  FaClock,
  FaCheckCircle,
  FaExclamationTriangle,
  FaPlus,
  FaSearch,
  FaUser,
} from 'react-icons/fa';

const BaseUrl = import .meta.env.VITE_API_URL;

// Extend the theme for a professional white look
const theme = extendTheme({
  colors: {
    brand: {
      50: '#f0f9ff',
      100: '#e0f2fe',
      500: '#0ea5e9',
      600: '#0284c7',
    },
  },
  components: {
    Button: {
      baseStyle: {
        borderRadius: 'md',
      },
      variants: {
        solid: {
          bg: 'brand.500',
          color: 'white',
          _hover: {
            bg: 'brand.600',
          },
        },
      },
    },
  },
});

const ReferralModule = () => {
  return (
    <ChakraProvider theme={theme}>
      <ThemeProvider theme={theme}>
        <Box minH="100vh" bg="gray.50" py={10}>
          <Container maxW="container.lg" bg="white" p={8} borderRadius="lg" boxShadow="md">
            <Heading as="h1" size="xl" textAlign="center" mb={2} color="gray.700">
              Patient Referral System
            </Heading>
            <Text textAlign="center" mb={10} color="gray.500">
              Manage patient referrals from healthcare providers
            </Text>

            <ReferralForm />
            
            <Divider my={8} />
            
            <ReferralHistory />
          </Container>
        </Box>
      </ThemeProvider>
    </ChakraProvider>
  );
};

// Referral Form Component
function ReferralForm() {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selectedPatient, setSelectedPatient] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState({
    patientOption: 'existing', // 'existing' or 'new'
    patientName: '',
    patientDob: '',
    patientPhone: '',
    patientEmail: '',
    patientAddress: '',
    referringHospital: '',
    referringPhysician: '',
    physicianPhone: '',
    physicianEmail: '',
    reasonForReferral: '',
    urgency: 'routine',
    preferredSpecialist: '',
    additionalNotes: '',
    recordsAttached: false,
  });

  // Sample patient data
  const patients = [
    {
      id: '1',
      name: 'Sarah Johnson',
      dob: '1985-03-12',
      phone: '(555) 123-4567',
      email: 'sarah.j@example.com',
      address: '123 Main St, Anytown, ST 12345'
    },
    {
      id: '2',
      name: 'Robert Williams',
      dob: '1978-11-24',
      phone: '(555) 987-6543',
      email: 'robert.w@example.com',
      address: '456 Oak Ave, Somewhere, ST 67890'
    },
    {
      id: '3',
      name: 'Maria Garcia',
      dob: '1992-07-03',
      phone: '(555) 456-7890',
      email: 'maria.g@example.com',
      address: '789 Pine Rd, Anytown, ST 12345'
    },
  ];

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handlePatientSelect = (patientId) => {
    setSelectedPatient(patientId);
    const patient = patients.find(p => p.id === patientId);
    if (patient) {
      setFormData(prev => ({
        ...prev,
        patientName: patient.name,
        patientDob: patient.dob,
        patientPhone: patient.phone,
        patientEmail: patient.email,
      }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onOpen();
    // Here you would typically send the data to your backend
    console.log('Referral submitted:', formData);
  };

  const filteredPatients = patients.filter(patient =>
    patient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    patient.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <VStack spacing={6} align="stretch" mb={10}>
      <Heading as="h2" size="lg" color="gray.700">New Referral</Heading>
      <Text color="gray.600">
        Submit a patient referral to our hospital specialists.
      </Text>

      <Card variant="outline">
        <CardBody>
          <form onSubmit={handleSubmit}>
            <VStack spacing={6} align="stretch">
              <Heading as="h3" size="md" color="gray.700">Patient Selection</Heading>
              
              <FormControl>
                <FormLabel>Select Patient Option</FormLabel>
                <RadioGroup 
                  name="patientOption"
                  value={formData.patientOption} 
                  onChange={(value) => setFormData(prev => ({ ...prev, patientOption: value }))}
                >
                  <Stack direction="row">
                    <Radio value="existing">Existing Patient</Radio>
                    <Radio value="new">New Patient</Radio>
                  </Stack>
                </RadioGroup>
              </FormControl>

              {formData.patientOption === 'existing' ? (
                <>
                  <FormControl>
                    <FormLabel>Search for Patient</FormLabel>
                    <HStack>
                      <Input
                        placeholder="Search by name or email"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                      <Button leftIcon={<Icon as={FaSearch} />}>
                        Search
                      </Button>
                    </HStack>
                  </FormControl>

                  {filteredPatients.length > 0 ? (
                    <Table variant="simple">
                      <Thead>
                        <Tr>
                          <Th>Select</Th>
                          <Th>Name</Th>
                          <Th>Date of Birth</Th>
                          <Th>Contact</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {filteredPatients.map((patient) => (
                          <Tr key={patient.id} 
                              bg={selectedPatient === patient.id ? 'blue.50' : 'transparent'}
                              cursor="pointer"
                              onClick={() => handlePatientSelect(patient.id)}>
                            <Td>
                              <Radio 
                                isChecked={selectedPatient === patient.id}
                                onChange={() => handlePatientSelect(patient.id)}
                              />
                            </Td>
                            <Td fontWeight="medium">{patient.name}</Td>
                            <Td>{patient.dob}</Td>
                            <Td>{patient.phone}<br/>{patient.email}</Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  ) : (
                    <Alert status="info">
                      <AlertIcon />
                      No patients found. Try a different search or add a new patient.
                    </Alert>
                  )}
                </>
              ) : (
                <>
                  <Heading as="h3" size="md" color="gray.700">New Patient Information</Heading>
                  
                  <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                    <FormControl isRequired>
                      <FormLabel>Patient Full Name</FormLabel>
                      <Input
                        name="patientName"
                        value={formData.patientName}
                        onChange={handleChange}
                        placeholder="Enter patient's full name"
                      />
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel>Date of Birth</FormLabel>
                      <Input
                        name="patientDob"
                        type="date"
                        value={formData.patientDob}
                        onChange={handleChange}
                      />
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel>Phone Number</FormLabel>
                      <Input
                        name="patientPhone"
                        type="tel"
                        value={formData.patientPhone}
                        onChange={handleChange}
                        placeholder="Enter phone number"
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel>Email Address</FormLabel>
                      <Input
                        name="patientEmail"
                        type="email"
                        value={formData.patientEmail}
                        onChange={handleChange}
                        placeholder="Enter email address"
                      />
                    </FormControl>
                  </Grid>

                  <FormControl>
                    <FormLabel>Address</FormLabel>
                    <Input
                      name="patientAddress"
                      value={formData.patientAddress}
                      onChange={handleChange}
                      placeholder="Enter patient's address"
                    />
                  </FormControl>
                </>
              )}

              <Divider />

              <Heading as="h3" size="md" color="gray.700">Referring Information</Heading>
              
              <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                <FormControl isRequired>
                  <FormLabel>Referring Hospital/Clinic Name</FormLabel>
                  <Input
                    name="referringHospital"
                    value={formData.referringHospital}
                    onChange={handleChange}
                    placeholder="Enter hospital or clinic name"
                  />
                </FormControl>

                <FormControl isRequired>
                  <FormLabel>Referring Physician Name</FormLabel>
                  <Input
                    name="referringPhysician"
                    value={formData.referringPhysician}
                    onChange={handleChange}
                    placeholder="Enter physician's name"
                  />
                </FormControl>

                <FormControl isRequired>
                  <FormLabel>Physician Phone Number</FormLabel>
                  <Input
                    name="physicianPhone"
                    type="tel"
                    value={formData.physicianPhone}
                    onChange={handleChange}
                    placeholder="Enter physician's phone"
                  />
                </FormControl>

                <FormControl isRequired>
                  <FormLabel>Physician Email Address</FormLabel>
                  <Input
                    name="physicianEmail"
                    type="email"
                    value={formData.physicianEmail}
                    onChange={handleChange}
                    placeholder="Enter physician's email"
                  />
                </FormControl>
              </Grid>

              <Divider />

              <Heading as="h3" size="md" color="gray.700">Referral Details</Heading>
              
              <FormControl isRequired>
                <FormLabel>Reason for Referral</FormLabel>
                <Textarea
                  name="reasonForReferral"
                  value={formData.reasonForReferral}
                  onChange={handleChange}
                  placeholder="Please describe the reason for referral, including symptoms, duration, and any previous treatments"
                  rows={4}
                />
              </FormControl>

              <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                <FormControl isRequired>
                  <FormLabel>Urgency</FormLabel>
                  <Select
                    name="urgency"
                    value={formData.urgency}
                    onChange={handleChange}
                  >
                    <option value="routine">Routine (within 2-4 weeks)</option>
                    <option value="urgent">Urgent (within 1-2 weeks)</option>
                    <option value="emergent">Emergent (within 24-48 hours)</option>
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Preferred Specialist/Department</FormLabel>
                  <Select
                    name="preferredSpecialist"
                    value={formData.preferredSpecialist}
                    onChange={handleChange}
                  >
                    <option value="">Select a department</option>
                    <option value="cardiology">Cardiology</option>
                    <option value="neurology">Neurology</option>
                    <option value="orthopedics">Orthopedics</option>
                    <option value="oncology">Oncology</option>
                    <option value="gastroenterology">Gastroenterology</option>
                    <option value="dermatology">Dermatology</option>
                    <option value="endocrinology">Endocrinology</option>
                    <option value="pulmonology">Pulmonology</option>
                  </Select>
                </FormControl>
              </Grid>

              <FormControl>
                <FormLabel>Additional Notes</FormLabel>
                <Textarea
                  name="additionalNotes"
                  value={formData.additionalNotes}
                  onChange={handleChange}
                  placeholder="Any additional information that might be helpful for the specialist"
                  rows={3}
                />
              </FormControl>

              <FormControl>
                <Checkbox
                  name="recordsAttached"
                  isChecked={formData.recordsAttached}
                  onChange={handleChange}
                  colorScheme="blue"
                >
                  I have attached relevant medical records for this referral
                </Checkbox>
              </FormControl>

              <Button type="submit" colorScheme="blue" size="lg" leftIcon={<Icon as={FaPaperPlane} />}>
                Submit Referral
              </Button>
            </VStack>
          </form>
        </CardBody>
      </Card>

      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Referral Submitted Successfully</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Alert status="success" variant="subtle" flexDirection="column" alignItems="center" justifyContent="center" textAlign="center" height="200px" borderRadius="md">
              <AlertIcon boxSize="40px" mr={0} />
              <AlertTitle mt={4} mb={1} fontSize="lg">
                Referral Received
              </AlertTitle>
              <AlertDescription maxWidth="sm">
                Thank you for your referral. Our team will review it and contact the patient within 2 business days to schedule an appointment.
              </AlertDescription>
            </Alert>
          </ModalBody>
          <ModalFooter>
            <Button colorScheme="blue" mr={3} onClick={onClose}>
              Close
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}

// Referral History Component
function ReferralHistory() {
  const referrals = [
    {
      id: 'REF-001',
      patient: 'Sarah Johnson',
      physician: 'Dr. Michael Chen',
      hospital: 'City Medical Center',
      date: '2023-05-15',
      department: 'Cardiology',
      status: 'Scheduled',
      appointment: '2023-06-10 at 10:00 AM',
    },
    {
      id: 'REF-002',
      patient: 'Robert Williams',
      physician: 'Dr. Emily Rodriguez',
      hospital: 'Community Health Clinic',
      date: '2023-05-10',
      department: 'Neurology',
      status: 'Completed',
      appointment: '2023-05-25 at 2:30 PM',
    },
    {
      id: 'REF-003',
      patient: 'Maria Garcia',
      physician: 'Dr. James Wilson',
      hospital: 'Regional Hospital',
      date: '2023-05-05',
      department: 'Orthopedics',
      status: 'In Review',
      appointment: 'Pending',
    },
  ];

  const getStatusColor = (status) => {
    switch (status) {
      case 'Scheduled': return 'green';
      case 'Completed': return 'blue';
      case 'In Review': return 'orange';
      case 'Cancelled': return 'red';
      default: return 'gray';
    }
  };

  return (
    <VStack spacing={6} align="stretch">
      <Heading as="h2" size="lg" color="gray.700">Recent Referrals</Heading>
      <Text color="gray.600">
        View the status of your recent patient referrals.
      </Text>

      <Card variant="outline">
        <CardBody>
          <Table variant="simple">
            <Thead>
              <Tr>
                <Th>Referral ID</Th>
                <Th>Patient</Th>
                <Th>Physician</Th>
                <Th>Hospital</Th>
                <Th>Department</Th>
                <Th>Status</Th>
                <Th>Appointment</Th>
              </Tr>
            </Thead>
            <Tbody>
              {referrals.map((referral) => (
                <Tr key={referral.id}>
                  <Td fontWeight="medium">{referral.id}</Td>
                  <Td>{referral.patient}</Td>
                  <Td>{referral.physician}</Td>
                  <Td>{referral.hospital}</Td>
                  <Td>{referral.department}</Td>
                  <Td>
                    <Badge colorScheme={getStatusColor(referral.status)} variant="subtle">
                      {referral.status}
                    </Badge>
                  </Td>
                  <Td>{referral.appointment}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardBody>
      </Card>

      <Button leftIcon={<Icon as={FaSearch} />} variant="outline" alignSelf="flex-start">
        View All Referrals
      </Button>
    </VStack>
  );
}

export default ReferralModule;