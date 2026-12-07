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
  useBreakpointValue,
  SimpleGrid,
} from '@chakra-ui/react';
import {
  FaPills,
  FaCheckCircle,
  FaTimesCircle,
  FaExclamationTriangle,
  FaPlus,
  FaMinus,
  FaEdit,
  FaCheck,
  FaTimes,
  FaNotesMedical,
  FaUserMd,
  FaSearch,
  FaUser,
} from 'react-icons/fa';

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

const MedicationReconciliationModule = () => {
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Sample patient data
  const patients = [
    {
      id: '1',
      name: 'Sarah Johnson',
      dob: '1985-03-12',
      mrn: 'MRN-123456',
      admitDate: '2023-05-10',
      dischargeDate: '2023-05-15',
      physician: 'Dr. Michael Chen',
    },
    {
      id: '2',
      name: 'Robert Williams',
      dob: '1978-11-24',
      mrn: 'MRN-789012',
      admitDate: '2023-05-12',
      dischargeDate: '2023-05-17',
      physician: 'Dr. Emily Rodriguez',
    },
    {
      id: '3',
      name: 'Maria Garcia',
      dob: '1992-07-03',
      mrn: 'MRN-345678',
      admitDate: '2023-05-08',
      dischargeDate: '2023-05-13',
      physician: 'Dr. James Wilson',
    },
  ];

  const filteredPatients = patients.filter(patient =>
    patient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    patient.mrn.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handlePatientSelect = (patient) => {
    setSelectedPatient(patient);
  };

  const clearSelection = () => {
    setSelectedPatient(null);
    setSearchQuery('');
  };

  if (!selectedPatient) {
    return (
      <ChakraProvider theme={theme}>
        <ThemeProvider theme={theme}>
          <Box minH="100vh" bg="gray.50" py={10}>
            <Container maxW="container.lg" bg="white" p={8} borderRadius="lg" boxShadow="md">
              <Heading as="h1" size="xl" textAlign="center" mb={2} color="gray.700">
                Medication Reconciliation
              </Heading>
              <Text textAlign="center" mb={10} color="gray.500">
                Select a patient to review and finalize discharge medications
              </Text>

              <Card variant="outline">
                <CardBody>
                  <VStack spacing={6} align="stretch">
                    <Heading as="h2" size="lg" color="gray.700">Select Patient</Heading>
                    
                    <FormControl>
                      <FormLabel>Search for Patient</FormLabel>
                      <HStack>
                        <Input
                          placeholder="Search by name or MRN"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        <Button leftIcon={<Icon as={FaSearch} />}>
                          Search
                        </Button>
                      </HStack>
                    </FormControl>

                    {filteredPatients.length > 0 ? (
                      <Box overflowX="auto">
                        <Table variant="simple" minWidth="600px">
                          <Thead>
                            <Tr>
                              <Th>Select</Th>
                              <Th>Name</Th>
                              <Th>MRN</Th>
                              <Th>Date of Birth</Th>
                              <Th>Physician</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {filteredPatients.map((patient) => (
                              <Tr 
                                key={patient.id} 
                                bg={selectedPatient?.id === patient.id ? 'blue.50' : 'transparent'}
                                cursor="pointer"
                                onClick={() => handlePatientSelect(patient)}
                                _hover={{ bg: 'gray.50' }}
                              >
                                <Td>
                                  <Radio 
                                    isChecked={selectedPatient?.id === patient.id}
                                    onChange={() => handlePatientSelect(patient)}
                                  />
                                </Td>
                                <Td fontWeight="medium">
                                  <HStack>
                                    <Icon as={FaUser} color="blue.500" />
                                    <Text>{patient.name}</Text>
                                  </HStack>
                                </Td>
                                <Td>{patient.mrn}</Td>
                                <Td>{patient.dob}</Td>
                                <Td>{patient.physician}</Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </Box>
                    ) : (
                      <Alert status="info">
                        <AlertIcon />
                        No patients found. Try a different search.
                      </Alert>
                    )}

                    {selectedPatient && (
                      <Button 
                        colorScheme="blue" 
                        onClick={() => setSelectedPatient(selectedPatient)}
                        mt={4}
                      >
                        Continue with Selected Patient
                      </Button>
                    )}
                  </VStack>
                </CardBody>
              </Card>
            </Container>
          </Box>
        </ThemeProvider>
      </ChakraProvider>
    );
  }

  return (
    <ChakraProvider theme={theme}>
      <ThemeProvider theme={theme}>
        <Box minH="100vh" bg="gray.50" py={10}>
          <Container maxW="container.lg" bg="white" p={8} borderRadius="lg" boxShadow="md">
            <HStack justify="space-between" mb={6}>
              <Heading as="h1" size="xl" color="gray.700">
                Medication Reconciliation
              </Heading>
              <Button variant="outline" onClick={clearSelection}>
                Change Patient
              </Button>
            </HStack>
            <Text textAlign="center" mb={10} color="gray.500">
              Review and finalize discharge medications for {selectedPatient.name}
            </Text>

            <PatientInformation patient={selectedPatient} />
            
            <Divider my={8} />
            
            <MedicationComparison />
            
            <Divider my={8} />
            
            <FinalDischargeMedications />
          </Container>
        </Box>
      </ThemeProvider>
    </ChakraProvider>
  );
};

// Patient Information Component
function PatientInformation({ patient }) {
  const isMobile = useBreakpointValue({ base: true, md: false });
  
  return (
    <VStack spacing={4} align="stretch" mb={8}>
      <Heading as="h2" size="lg" color="gray.700">Patient Information</Heading>
      
      <Card variant="outline">
        <CardBody>
          {isMobile ? (
            <VStack spacing={4} align="stretch">
              <Box>
                <Text fontSize="sm" color="gray.500">Patient Name</Text>
                <Text fontWeight="bold">{patient.name}</Text>
              </Box>
              <Box>
                <Text fontSize="sm" color="gray.500">Date of Birth</Text>
                <Text fontWeight="bold">{patient.dob}</Text>
              </Box>
              <Box>
                <Text fontSize="sm" color="gray.500">MRN</Text>
                <Text fontWeight="bold">{patient.mrn}</Text>
              </Box>
              <Box>
                <Text fontSize="sm" color="gray.500">Admission Date</Text>
                <Text fontWeight="bold">{patient.admitDate}</Text>
              </Box>
              <Box>
                <Text fontSize="sm" color="gray.500">Discharge Date</Text>
                <Text fontWeight="bold">{patient.dischargeDate}</Text>
              </Box>
              <Box>
                <Text fontSize="sm" color="gray.500">Attending Physician</Text>
                <Text fontWeight="bold">{patient.physician}</Text>
              </Box>
            </VStack>
          ) : (
            <Grid templateColumns="repeat(3, 1fr)" gap={4}>
              <Box>
                <Text fontSize="sm" color="gray.500">Patient Name</Text>
                <Text fontWeight="bold">{patient.name}</Text>
              </Box>
              <Box>
                <Text fontSize="sm" color="gray.500">Date of Birth</Text>
                <Text fontWeight="bold">{patient.dob}</Text>
              </Box>
              <Box>
                <Text fontSize="sm" color="gray.500">MRN</Text>
                <Text fontWeight="bold">{patient.mrn}</Text>
              </Box>
              <Box>
                <Text fontSize="sm" color="gray.500">Admission Date</Text>
                <Text fontWeight="bold">{patient.admitDate}</Text>
              </Box>
              <Box>
                <Text fontSize="sm" color="gray.500">Discharge Date</Text>
                <Text fontWeight="bold">{patient.dischargeDate}</Text>
              </Box>
              <Box>
                <Text fontSize="sm" color="gray.500">Attending Physician</Text>
                <Text fontWeight="bold">{patient.physician}</Text>
              </Box>
            </Grid>
          )}
        </CardBody>
      </Card>
    </VStack>
  );
}

// Medication Comparison Component
function MedicationComparison() {
  const [homeMeds, setHomeMeds] = useState([
    { id: 1, name: 'Lisinopril', dosage: '10mg', frequency: 'Once daily', status: 'continue', notes: '' },
    { id: 2, name: 'Metformin', dosage: '500mg', frequency: 'Twice daily', status: 'continue', notes: '' },
    { id: 3, name: 'Atorvastatin', dosage: '20mg', frequency: 'Once daily', status: 'continue', notes: '' },
    { id: 4, name: 'Aspirin', dosage: '81mg', frequency: 'Once daily', status: 'discontinue', notes: 'Replaced with Clopidogrel' },
  ]);

  const [hospitalMeds, setHospitalMeds] = useState([
    { id: 1, name: 'Lisinopril', dosage: '10mg', frequency: 'Once daily', status: 'continue', notes: '' },
    { id: 2, name: 'Metformin', dosage: '500mg', frequency: 'Twice daily', status: 'continue', notes: '' },
    { id: 3, name: 'Atorvastatin', dosage: '20mg', frequency: 'Once daily', status: 'continue', notes: '' },
    { id: 4, name: 'Clopidogrel', dosage: '75mg', frequency: 'Once daily', status: 'new', notes: 'Started during hospital stay' },
    { id: 5, name: 'Pantoprazole', dosage: '40mg', frequency: 'Once daily', status: 'new', notes: 'GI prophylaxis' },
  ]);

  const isMobile = useBreakpointValue({ base: true, md: false });

  const updateMedStatus = (id, listType, status) => {
    if (listType === 'home') {
      setHomeMeds(prev => prev.map(med => 
        med.id === id ? { ...med, status } : med
      ));
    } else {
      setHospitalMeds(prev => prev.map(med => 
        med.id === id ? { ...med, status } : med
      ));
    }
  };

  const updateMedNotes = (id, listType, notes) => {
    if (listType === 'home') {
      setHomeMeds(prev => prev.map(med => 
        med.id === id ? { ...med, notes } : med
      ));
    } else {
      setHospitalMeds(prev => prev.map(med => 
        med.id === id ? { ...med, notes } : med
      ));
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'continue': return 'green';
      case 'discontinue': return 'red';
      case 'new': return 'blue';
      case 'modified': return 'orange';
      default: return 'gray';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'continue': return FaCheckCircle;
      case 'discontinue': return FaTimesCircle;
      case 'new': return FaPlus;
      case 'modified': return FaEdit;
      default: return FaNotesMedical;
    }
  };

  return (
    <VStack spacing={6} align="stretch" mb={8}>
      <Heading as="h2" size="lg" color="gray.700">Medication Reconciliation</Heading>
      <Text color="gray.600">
        Compare home medications with hospital medications and make appropriate changes for discharge.
      </Text>

      <Alert status="info" borderRadius="md">
        <AlertIcon />
        <Box>
          <AlertTitle>Reconciliation Required</AlertTitle>
          <AlertDescription>
            Please review all medications and resolve any discrepancies before finalizing the discharge medications.
          </AlertDescription>
        </Box>
      </Alert>

      {isMobile ? (
        <SimpleGrid columns={1} spacing={6}>
          {/* Home Medications */}
          <Card variant="outline">
            <CardBody>
              <Heading as="h3" size="md" color="gray.700" mb={4}>
                Home Medications
              </Heading>
              
              <VStack spacing={4} align="stretch">
                {homeMeds.map((med) => (
                  <Box key={med.id} p={3} borderWidth="1px" borderRadius="md">
                    <Text fontWeight="bold">{med.name}</Text>
                    <Text>{med.dosage} - {med.frequency}</Text>
                    <RadioGroup 
                      value={med.status} 
                      onChange={(value) => updateMedStatus(med.id, 'home', value)}
                      size="sm"
                      mt={2}
                    >
                      <Stack direction="row">
                        <Radio value="continue" colorScheme="green">Continue</Radio>
                        <Radio value="discontinue" colorScheme="red">D/C</Radio>
                      </Stack>
                    </RadioGroup>
                  </Box>
                ))}
              </VStack>
            </CardBody>
          </Card>

          {/* Hospital Medications */}
          <Card variant="outline">
            <CardBody>
              <Heading as="h3" size="md" color="gray.700" mb={4}>
                Hospital Medications
              </Heading>
              
              <VStack spacing={4} align="stretch">
                {hospitalMeds.map((med) => (
                  <Box key={med.id} p={3} borderWidth="1px" borderRadius="md">
                    <Text fontWeight="bold">{med.name}</Text>
                    <Text>{med.dosage} - {med.frequency}</Text>
                    <Badge colorScheme={getStatusColor(med.status)} variant="subtle" mt={2}>
                      <Icon as={getStatusIcon(med.status)} mr={1} />
                      {med.status}
                    </Badge>
                  </Box>
                ))}
              </VStack>
            </CardBody>
          </Card>
        </SimpleGrid>
      ) : (
        <Grid templateColumns="repeat(2, 1fr)" gap={6}>
          {/* Home Medications */}
          <Card variant="outline">
            <CardBody>
              <Heading as="h3" size="md" color="gray.700" mb={4}>
                Home Medications
              </Heading>
              
              <Box overflowX="auto">
                <Table variant="simple" minWidth="500px">
                  <Thead>
                    <Tr>
                      <Th>Medication</Th>
                      <Th>Dosage</Th>
                      <Th>Frequency</Th>
                      <Th>Action</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {homeMeds.map((med) => (
                      <Tr key={med.id}>
                        <Td fontWeight="medium">{med.name}</Td>
                        <Td>{med.dosage}</Td>
                        <Td>{med.frequency}</Td>
                        <Td>
                          <RadioGroup 
                            value={med.status} 
                            onChange={(value) => updateMedStatus(med.id, 'home', value)}
                            size="sm"
                          >
                            <Stack direction="row">
                              <Radio value="continue" colorScheme="green">Continue</Radio>
                              <Radio value="discontinue" colorScheme="red">D/C</Radio>
                            </Stack>
                          </RadioGroup>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            </CardBody>
          </Card>

          {/* Hospital Medications */}
          <Card variant="outline">
            <CardBody>
              <Heading as="h3" size="md" color="gray.700" mb={4}>
                Hospital Medications
              </Heading>
              
              <Box overflowX="auto">
                <Table variant="simple" minWidth="500px">
                  <Thead>
                    <Tr>
                      <Th>Medication</Th>
                      <Th>Dosage</Th>
                      <Th>Frequency</Th>
                      <Th>Status</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {hospitalMeds.map((med) => (
                      <Tr key={med.id}>
                        <Td fontWeight="medium">{med.name}</Td>
                        <Td>{med.dosage}</Td>
                        <Td>{med.frequency}</Td>
                        <Td>
                          <Badge colorScheme={getStatusColor(med.status)} variant="subtle">
                            <Icon as={getStatusIcon(med.status)} mr={1} />
                            {med.status}
                          </Badge>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            </CardBody>
          </Card>
        </Grid>
      )}

      <Card variant="outline">
        <CardBody>
          <Heading as="h3" size="md" color="gray.700" mb={4}>
            Medication Notes & Instructions
          </Heading>
          
          <Box overflowX="auto">
            <Table variant="simple" minWidth="600px">
              <Thead>
                <Tr>
                  <Th>Medication</Th>
                  <Th>Notes & Instructions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {homeMeds.map((med) => (
                  <Tr key={med.id}>
                    <Td fontWeight="medium">{med.name}</Td>
                    <Td>
                      <Input
                        value={med.notes}
                        onChange={(e) => updateMedNotes(med.id, 'home', e.target.value)}
                        placeholder="Add notes or instructions..."
                        size="sm"
                      />
                    </Td>
                  </Tr>
                ))}
                {hospitalMeds.filter(med => med.status === 'new').map((med) => (
                  <Tr key={med.id}>
                    <Td fontWeight="medium">{med.name} <Badge colorScheme="blue" ml={2}>New</Badge></Td>
                    <Td>
                      <Input
                        value={med.notes}
                        onChange={(e) => updateMedNotes(med.id, 'hospital', e.target.value)}
                        placeholder="Add notes or instructions..."
                        size="sm"
                      />
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        </CardBody>
      </Card>
    </VStack>
  );
}

// Final Discharge Medications Component
function FinalDischargeMedications() {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [dischargeMeds, setDischargeMeds] = useState([
    { id: 1, name: 'Lisinopril', dosage: '10mg', frequency: 'Once daily', duration: 'Ongoing', notes: 'Take in the morning' },
    { id: 2, name: 'Metformin', dosage: '500mg', frequency: 'Twice daily', duration: 'Ongoing', notes: 'With meals' },
    { id: 3, name: 'Atorvastatin', dosage: '20mg', frequency: 'Once daily', duration: 'Ongoing', notes: 'Take at bedtime' },
    { id: 4, name: 'Clopidogrel', dosage: '75mg', frequency: 'Once daily', duration: '30 days', notes: 'Take with aspirin' },
    { id: 5, name: 'Pantoprazole', dosage: '40mg', frequency: 'Once daily', duration: '14 days', notes: 'Before breakfast' },
  ]);

  const isMobile = useBreakpointValue({ base: true, md: false });

  const updateMedication = (id, field, value) => {
    setDischargeMeds(prev => prev.map(med => 
      med.id === id ? { ...med, [field]: value } : med
    ));
  };

  const addNewMedication = () => {
    setDischargeMeds(prev => [
      ...prev,
      { 
        id: prev.length + 1, 
        name: '', 
        dosage: '', 
        frequency: '', 
        duration: '', 
        notes: '' 
      }
    ]);
  };

  const removeMedication = (id) => {
    setDischargeMeds(prev => prev.filter(med => med.id !== id));
  };

  const handleFinalize = () => {
    onOpen();
  };

  return (
    <VStack spacing={6} align="stretch">
      <Heading as="h2" size="lg" color="gray.700">Final Discharge Medications</Heading>
      <Text color="gray.600">
        Review and confirm the final medication list for discharge.
      </Text>

      <Card variant="outline">
        <CardBody>
          <Box overflowX="auto">
            <Table variant="simple" minWidth="800px">
              <Thead>
                <Tr>
                  <Th>Medication</Th>
                  <Th>Dosage</Th>
                  <Th>Frequency</Th>
                  <Th>Duration</Th>
                  <Th>Instructions</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {dischargeMeds.map((med) => (
                  <Tr key={med.id}>
                    <Td>
                      <Input
                        value={med.name}
                        onChange={(e) => updateMedication(med.id, 'name', e.target.value)}
                        placeholder="Medication name"
                        fontWeight="medium"
                        size="sm"
                      />
                    </Td>
                    <Td>
                      <Input
                        value={med.dosage}
                        onChange={(e) => updateMedication(med.id, 'dosage', e.target.value)}
                        placeholder="Dosage"
                        size="sm"
                      />
                    </Td>
                    <Td>
                      <Select
                        value={med.frequency}
                        onChange={(e) => updateMedication(med.id, 'frequency', e.target.value)}
                        size="sm"
                      >
                        <option value="">Select frequency</option>
                        <option value="Once daily">Once daily</option>
                        <option value="Twice daily">Twice daily</option>
                        <option value="Three times daily">Three times daily</option>
                        <option value="Four times daily">Four times daily</option>
                        <option value="As needed">As needed</option>
                      </Select>
                    </Td>
                    <Td>
                      <Input
                        value={med.duration}
                        onChange={(e) => updateMedication(med.id, 'duration', e.target.value)}
                        placeholder="Duration"
                        size="sm"
                      />
                    </Td>
                    <Td>
                      <Input
                        value={med.notes}
                        onChange={(e) => updateMedication(med.id, 'notes', e.target.value)}
                        placeholder="Instructions"
                        size="sm"
                      />
                    </Td>
                    <Td>
                      <Button
                        size="sm"
                        colorScheme="red"
                        variant="ghost"
                        onClick={() => removeMedication(med.id)}
                      >
                        <Icon as={FaMinus} />
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>

          <Button
            leftIcon={<Icon as={FaPlus} />}
            variant="outline"
            mt={4}
            onClick={addNewMedication}
          >
            Add Medication
          </Button>
        </CardBody>
      </Card>

      <HStack spacing={4} mt={6} justifyContent="center" flexWrap="wrap">
        <Button colorScheme="blue" size="lg" onClick={handleFinalize}>
          Finalize Medication List
        </Button>
        <Button variant="outline" size="lg">
          Save as Draft
        </Button>
      </HStack>

      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Medication Reconciliation Complete</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Alert status="success" variant="subtle" flexDirection="column" alignItems="center" justifyContent="center" textAlign="center" height="200px" borderRadius="md">
              <AlertIcon boxSize="40px" mr={0} />
              <AlertTitle mt={4} mb={1} fontSize="lg">
                Medications Finalized
              </AlertTitle>
              <AlertDescription maxWidth="sm">
                The discharge medication list has been finalized and sent to the pharmacy. Patient education materials have been prepared.
              </AlertDescription>
            </Alert>
          </ModalBody>
          <ModalFooter>
            <Button colorScheme="blue" mr={3} onClick={onClose}>
              Print Medication List
            </Button>
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}

export default MedicationReconciliationModule;