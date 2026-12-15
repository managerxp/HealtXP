import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
  Grid,
  GridItem,
  FormControl,
  FormLabel,
  Input,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Textarea,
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
  Icon,
  Divider,
  Progress,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  SimpleGrid,
  StatHelpText 
} from '@chakra-ui/react';
import {
  FiArrowLeft,
  FiHeart,
  FiThermometer,
  FiWind,
  FiActivity,
  FiAlertCircle,
  FiSave,
  FiClock,
  FiUser,
  FiNavigation,
  FiPlus,
  FiTrendingUp,
  FiTrendingDown
} from 'react-icons/fi';

const EmergencyPatientVitalsForm = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  
  // Get patient data from navigation state
  const { patientData } = location.state || {};
  const [patient, setPatient] = useState(patientData || null);
  const [vitalSigns, setVitalSigns] = useState([]);
  const [loading, setLoading] = useState(!patientData);
  const [submitting, setSubmitting] = useState(false);
  const [vitalForm, setVitalForm] = useState({
    blood_pressure_systolic: '',
    blood_pressure_diastolic: '',
    heart_rate: '',
    respiratory_rate: '',
    temperature: '',
    oxygen_saturation: '',
    pain_level: 0,
    remarks: ''
  });

  useEffect(() => {
    if (!patient && patientData) {
      setPatient(patientData);
    }
    
    if (patient) {
      // fetchVitalSigns();
    }
  }, [patient, patientData]);

  // Fallback to fetch patient if no state passed
  const fetchPatient = async () => {
    try {
      setLoading(true);
      // You might want to get patient ID from somewhere else if state is lost
      // For now, redirect back if no patient data
      if (!patientData) {
        navigate('/emergency-vitals');
        return;
      }
    } catch (error) {
      console.error('Error fetching patient:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch patient details',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      navigate('/emergency-vitals');
    } finally {
      setLoading(false);
    }
  };

//   const fetchVitalSigns = async () => {
//     if (!patient) return;
    
//     try {
//       const response = await fetch(`http://localhost:6100/api/emergency/${patient.emergency_id}/vital-signs`);
//       const data = await response.json();
      
//       if (data.success) {
//         setVitalSigns(data.data);
//       }
//     } catch (error) {
//       console.error('Error fetching vital signs:', error);
//     }
//   };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setVitalForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleNumberChange = (name, value) => {
    setVitalForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

 const handleSubmitVitalSigns = async () => {
  if (!patient) {
    toast({
      title: 'Error',
      description: 'Patient data not found',
      status: 'error',
      duration: 3000,
      isClosable: true,
    });
    return;
  }

  // Validation
  if (!vitalForm.blood_pressure_systolic || !vitalForm.blood_pressure_diastolic ||
      !vitalForm.heart_rate || !vitalForm.respiratory_rate ||
      !vitalForm.temperature || !vitalForm.oxygen_saturation) {
    toast({
      title: 'Error',
      description: 'Please fill all required vital signs',
      status: 'error',
      duration: 3000,
      isClosable: true,
    });
    return;
  }

  setSubmitting(true);
  
  const vitalData = {
    emergency_id: patient.emergency_id,
    vital_sign: {
      blood_pressure: `${vitalForm.blood_pressure_systolic}/${vitalForm.blood_pressure_diastolic}`,
      heart_rate: parseInt(vitalForm.heart_rate),
      respiratory_rate: parseInt(vitalForm.respiratory_rate),
      temperature: parseFloat(vitalForm.temperature),
      oxygen_saturation: parseInt(vitalForm.oxygen_saturation),
      pain_level: parseInt(vitalForm.pain_level)
    },
    remarks: vitalForm.remarks,
    recorded_by: 1
  };

  try {
    const response = await fetch(`${API_ORIGIN}/api/emergency-vitals`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(vitalData)
    });

    const result = await response.json();

    if (result.success) {
      toast({
        title: 'Success',
        description: 'Vital signs recorded successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      
      // Navigate to emergency-vitals page after successful submission
      setTimeout(() => {
        navigate('/emergency-vitals');
      }, 1500); // Small delay to show success message
    } else {
      throw new Error(result.message);
    }
  } catch (error) {
    toast({
      title: 'Error',
      description: error.message || 'Failed to record vital signs',
      status: 'error',
      duration: 3000,
      isClosable: true,
    });
    setSubmitting(false);
  }
};

  const resetVitalForm = () => {
    setVitalForm({
      blood_pressure_systolic: '',
      blood_pressure_diastolic: '',
      heart_rate: '',
      respiratory_rate: '',
      temperature: '',
      oxygen_saturation: '',
      pain_level: 0,
      remarks: ''
    });
  };

  const getPainLevelColor = (level) => {
    if (level >= 8) return 'red';
    if (level >= 5) return 'orange';
    if (level >= 3) return 'yellow';
    return 'green';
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

  if (loading) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="3px" />
          <Text color="gray.600">Loading patient details...</Text>
        </VStack>
      </Box>
    );
  }

  if (!patient) {
    return (
      <Box minH="100vh" bg="gray.50" py={8}>
        <Container maxW="container.xl">
          <Alert status="error">
            <AlertIcon />
            Patient data not found. Please select a patient from the list.
          </Alert>
          <Button mt={4} leftIcon={<FiArrowLeft />} onClick={() => navigate('/emergency-vitals')}>
            Back to Patient List
          </Button>
        </Container>
      </Box>
    );
  }

  return (
    <Box minH="100vh" bg="gray.50" py={8}>
      <Container maxW="7xl">
        {/* Header with Back Button */}
        <Flex justify="space-between" align="center" mb={8}>
          <HStack spacing={4}>
            <IconButton
              icon={<FiArrowLeft />}
              aria-label="Back"
              onClick={() => navigate('/emergency-vitals')}
              variant="outline"
              borderRadius="full"
            />
            <Box>
              <Heading as="h1" size="xl" color="gray.800">
                Patient Management
              </Heading>
              <Text color="gray.600" fontSize="md">
                Record vital signs and monitor patient status
              </Text>
            </Box>
          </HStack>
          <Badge colorScheme="blue" fontSize="md" px={4} py={2} borderRadius="full">
            ID: EMG-{patient.emergency_id.toString().padStart(4, '0')}
          </Badge>
        </Flex>

        {/* <Grid templateColumns={{ base: '1fr', lg: '2fr 1fr' }} gap={8}> */}
          {/* Left Column - Main Content */}
          <Box>
            {/* Patient Info Card */}
            <Card shadow="sm" bg="white" border="1px solid" borderColor="gray.100" mb={8}>
              <CardBody p={6}>
                <Flex justify="space-between" align="start" mb={6}>
                  <HStack spacing={4}>
                    <Avatar
                      size="xl"
                      name={patient.temp_patent_name}
                      bg={`${getEmergencyColor(patient.emergency_type)}.100`}
                      color={`${getEmergencyColor(patient.emergency_type)}.700`}
                    />
                    <Box>
                      <Heading as="h2" size="lg" color="gray.800" mb={1}>
                        {patient.temp_patent_name}
                      </Heading>
                      <Text color="gray.600" fontSize="lg" mb={2}>
                        {patient.age} years, {patient.gender}
                      </Text>
                      <HStack spacing={2}>
                        <Badge
                          colorScheme={getEmergencyColor(patient.emergency_type)}
                          fontSize="sm"
                          px={3}
                          py={1}
                          borderRadius="full"
                        >
                          {patient.emergency_type}
                        </Badge>
                        <Badge colorScheme="gray" variant="subtle" fontSize="sm" px={3} py={1}>
                          {patient.arrival_mode}
                        </Badge>
                      </HStack>
                    </Box>
                  </HStack>
                  
                  <Box textAlign="right">
                    <Text color="gray.500" fontSize="sm" mb={1}>Arrival Time</Text>
                    <Text fontSize="lg" fontWeight="semibold" color="gray.700">
                      {new Date(patient.arrival_datetime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </Text>
                    <Text fontSize="sm" color="gray.500">
                      {new Date(patient.arrival_datetime).toLocaleDateString()}
                    </Text>
                  </Box>
                </Flex>

                <Divider my={4} />

                <SimpleGrid columns={{ base: 2, md: 4 }} spacing={6}>
                  <Stat>
                    <StatLabel color="gray.600" fontSize="sm">Brought By</StatLabel>
                    <StatNumber color="gray.800" fontSize="lg">
                      {patient.brought_by}
                    </StatNumber>
                  </Stat>
                  <Stat>
                    <StatLabel color="gray.600" fontSize="sm">Duration in ED</StatLabel>
                    <StatNumber color="gray.800" fontSize="lg">
                      {Math.round((new Date() - new Date(patient.arrival_datetime)) / 60000)} min
                    </StatNumber>
                  </Stat>
                  <Stat>
                    <StatLabel color="gray.600" fontSize="sm">Status</StatLabel>
                    <StatNumber color="gray.800" fontSize="lg">
                      {patient.status}
                    </StatNumber>
                  </Stat>
                  <Stat>
                    <StatLabel color="gray.600" fontSize="sm">Assigned To</StatLabel>
                    <StatNumber color="gray.800" fontSize="lg">
                      Dr. Smith
                    </StatNumber>
                  </Stat>
                </SimpleGrid>
              </CardBody>
            </Card>

            {/* Vital Signs Entry Form */}
            <Card shadow="sm" bg="white" border="1px solid" borderColor="gray.100" mb={8}>
              <CardHeader bg="white" borderBottom="1px solid" borderColor="gray.100">
                <Heading as="h3" size="md" color="gray.800">
                  <HStack>
                    <Icon as={FiPlus} color="blue.500" />
                    <Text>Record New Vital Signs</Text>
                  </HStack>
                </Heading>
              </CardHeader>
              <CardBody>
                <Grid templateColumns={{ base: '1fr', md: 'repeat(2, 1fr)' }} gap={6}>
                  {/* Blood Pressure */}
                  <FormControl isRequired>
                    <FormLabel color="gray.700" fontWeight="medium">
                      Blood Pressure (mmHg)
                    </FormLabel>
                    <HStack spacing={3}>
                      <NumberInput
                        min={50}
                        max={250}
                        value={vitalForm.blood_pressure_systolic}
                        onChange={(value) => handleNumberChange('blood_pressure_systolic', value)}
                        flex={1}
                      >
                        <NumberInputField placeholder="Systolic" />
                      </NumberInput>
                      <Text color="gray.500" fontWeight="bold">/</Text>
                      <NumberInput
                        min={30}
                        max={150}
                        value={vitalForm.blood_pressure_diastolic}
                        onChange={(value) => handleNumberChange('blood_pressure_diastolic', value)}
                        flex={1}
                      >
                        <NumberInputField placeholder="Diastolic" />
                      </NumberInput>
                    </HStack>
                  </FormControl>

                  {/* Heart Rate */}
                  <FormControl isRequired>
                    <FormLabel color="gray.700" fontWeight="medium">
                      <HStack>
                        <Icon as={FiHeart} color="red.500" />
                        <Text>Heart Rate (BPM)</Text>
                      </HStack>
                    </FormLabel>
                    <NumberInput
                      min={30}
                      max={200}
                      value={vitalForm.heart_rate}
                      onChange={(value) => handleNumberChange('heart_rate', value)}
                    >
                      <NumberInputField placeholder="Enter heart rate" />
                      <NumberInputStepper>
                        <NumberIncrementStepper />
                        <NumberDecrementStepper />
                      </NumberInputStepper>
                    </NumberInput>
                  </FormControl>

                  {/* Respiratory Rate */}
                  <FormControl isRequired>
                    <FormLabel color="gray.700" fontWeight="medium">
                      <HStack>
                        <Icon as={FiWind} color="blue.500" />
                        <Text>Respiratory Rate</Text>
                      </HStack>
                    </FormLabel>
                    <NumberInput
                      min={8}
                      max={40}
                      value={vitalForm.respiratory_rate}
                      onChange={(value) => handleNumberChange('respiratory_rate', value)}
                    >
                      <NumberInputField placeholder="Breaths per minute" />
                      <NumberInputStepper>
                        <NumberIncrementStepper />
                        <NumberDecrementStepper />
                      </NumberInputStepper>
                    </NumberInput>
                  </FormControl>

                  {/* Temperature */}
                  <FormControl isRequired>
                    <FormLabel color="gray.700" fontWeight="medium">
                      <HStack>
                        <Icon as={FiThermometer} color="orange.500" />
                        <Text>Temperature (°C)</Text>
                      </HStack>
                    </FormLabel>
                    <NumberInput
                      min={32}
                      max={43}
                      step={0.1}
                      value={vitalForm.temperature}
                      onChange={(value) => handleNumberChange('temperature', value)}
                    >
                      <NumberInputField placeholder="Enter temperature" />
                      <NumberInputStepper>
                        <NumberIncrementStepper />
                        <NumberDecrementStepper />
                      </NumberInputStepper>
                    </NumberInput>
                  </FormControl>

                  {/* Oxygen Saturation */}
                  <FormControl isRequired>
                    <FormLabel color="gray.700" fontWeight="medium">
                      <HStack>
                        <Icon as={FiActivity} color="green.500" />
                        <Text>O₂ Saturation (%)</Text>
                      </HStack>
                    </FormLabel>
                    <NumberInput
                      min={70}
                      max={100}
                      value={vitalForm.oxygen_saturation}
                      onChange={(value) => handleNumberChange('oxygen_saturation', value)}
                    >
                      <NumberInputField placeholder="Enter SpO₂" />
                      <NumberInputStepper>
                        <NumberIncrementStepper />
                        <NumberDecrementStepper />
                      </NumberInputStepper>
                    </NumberInput>
                  </FormControl>

                  {/* Pain Level */}
                  <FormControl>
                    <FormLabel color="gray.700" fontWeight="medium">
                      Pain Level (0-10)
                    </FormLabel>
                    <VStack align="stretch" spacing={2}>
                      <NumberInput
                        min={0}
                        max={10}
                        value={vitalForm.pain_level}
                        onChange={(value) => handleNumberChange('pain_level', value)}
                      >
                        <NumberInputField />
                        <NumberInputStepper>
                          <NumberIncrementStepper />
                          <NumberDecrementStepper />
                        </NumberInputStepper>
                      </NumberInput>
                      <Box>
                        <Progress
                          value={vitalForm.pain_level * 10}
                          size="sm"
                          colorScheme={getPainLevelColor(vitalForm.pain_level)}
                          borderRadius="full"
                        />
                        <Flex justify="space-between" mt={1}>
                          <Text fontSize="sm" color="gray.500">No Pain</Text>
                          <Text fontSize="sm" color="gray.500">Severe Pain</Text>
                        </Flex>
                      </Box>
                    </VStack>
                  </FormControl>
                </Grid>

                {/* Remarks */}
                <FormControl mt={6}>
                  <FormLabel color="gray.700" fontWeight="medium">
                    Clinical Remarks
                  </FormLabel>
                  <Textarea
                    name="remarks"
                    value={vitalForm.remarks}
                    onChange={handleInputChange}
                    placeholder="Enter clinical observations, notes, or remarks..."
                    rows={3}
                    focusBorderColor="blue.500"
                  />
                </FormControl>

                {/* Submit Button */}
                <Flex justify="flex-end" mt={8}>
                  <Button
                    leftIcon={<FiSave />}
                    colorScheme="blue"
                    size="lg"
                    onClick={handleSubmitVitalSigns}
                    isLoading={submitting}
                    loadingText="Recording..."
                    px={8}
                    bg="blue.600"
                    _hover={{ bg: 'blue.700' }}
                  >
                    Record Vital Signs
                  </Button>
                </Flex>
              </CardBody>
            </Card>
          </Box>
      </Container>
    </Box>
  );
};

export default EmergencyPatientVitalsForm;