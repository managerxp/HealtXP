import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  Button,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
  Badge,
  Input,
  Stack,
  HStack,
  VStack,
  FormControl,
  FormLabel,
  useToast,
  IconButton,
  Flex,
  Spacer,
  Card,
  CardBody,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Textarea,
  Avatar,
  Center,
  Grid,
  useColorMode,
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
  Skeleton,
  SkeletonText,
} from '@chakra-ui/react';
import {
  SearchIcon,
  RepeatIcon,
  HeartPulseIcon,
  ThermometerIcon,
  ActivityIcon,
  DropletIcon,
  CheckCircleIcon,
  StethoscopeIcon,
  FileTextIcon,
  MoonIcon,
  SunIcon,
  PlusCircleIcon,
} from 'lucide-react';
import { IoMdWarning } from "react-icons/io";
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';

const API_BASE_URL = import.meta.env.VITE_API_URL;

// Memoized Patient Accordion Item Component
const PatientAccordionItem = React.memo(({ 
  patient, 
  index, 
  isExpanded, 
  onToggle,
  vitalForm,
  onInputChange,
  onNumberInputChange,
  onSubmitVitals,
  patientVitals,
  isLoading 
}) => {
  const weightNum = parseFloat(vitalForm?.weight);
  const heightNum = parseFloat(vitalForm?.height);
  const bmi = (weightNum > 0 && heightNum > 0) ? (weightNum / Math.pow(heightNum / 100, 2)).toFixed(1) : null;

  return (
    <AccordionItem 
      border="1px" 
      borderColor="gray.200" 
      borderRadius="lg" 
      mb={4}
      bg="white"
      boxShadow={isExpanded ? 'lg' : 'sm'}
      _hover={{ boxShadow: 'md' }}
      overflow="hidden"
    >
      <AccordionButton
        onClick={() => onToggle(index)}
        px={6}
        py={4}
        _hover={{ bg: 'gray.50' }}
      >
        <Grid templateColumns="auto 1fr auto" gap={4} w="full" alignItems="center">
          {/* Avatar and Name */}
          <HStack spacing={3}>
            <Avatar 
              size="md" 
              name={`${patient.first_name} ${patient.last_name}`}
              bg="blue.500"
              color="white"
            />
            <Box textAlign="left">
              <Text fontWeight="bold" fontSize="md">
                {patient.first_name} {patient.last_name}
              </Text>
              <HStack spacing={2}>
                <Badge colorScheme="blue">OPD</Badge>
                <Badge colorScheme="purple">#{patient.patient_id}</Badge>
                {patient.gender && (
                  <Badge colorScheme="gray" variant="subtle">
                    {patient.gender}
                  </Badge>
                )}
              </HStack>
            </Box>
          </HStack>

          {/* Patient Info - Only show basic details */}
          <Grid templateColumns="repeat(3, 1fr)" gap={4}>
            <Box>
              <Text fontSize="xs" color="gray.500">Age</Text>
              <Text fontSize="sm" fontWeight="medium">
                {patient.date_of_birth ? 
                  `${new Date().getFullYear() - new Date(patient.date_of_birth).getFullYear()} yrs` : 
                  'N/A'}
              </Text>
            </Box>
            <Box>
              <Text fontSize="xs" color="gray.500">Gender</Text>
              <Text fontSize="sm" fontWeight="medium" textTransform="capitalize">
                {patient.gender || 'N/A'}
              </Text>
            </Box>
            <Box>
              <Text fontSize="xs" color="gray.500">Check-in</Text>
              <Text fontSize="sm" fontWeight="medium">
                {formatDate(patient.check_in_time)}
              </Text>
            </Box>
          </Grid>

          <AccordionIcon />
        </Grid>
      </AccordionButton>

      <AccordionPanel p={6} bg="gray.50">
        <VStack spacing={6} align="stretch">
          {/* Vitals Form */}
          <Card bg="white">
            <CardBody>
              <Heading size="sm" mb={4}>
                <HStack spacing={2}>
                  <HeartPulseIcon size={20} color="#2B6CB0" />
                  <Text>Record New Vitals</Text>
                </HStack>
              </Heading>
              
              <VStack spacing={4}>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} w="full">
                  <FormControl>
                    <FormLabel fontSize="sm">Systolic BP (mmHg)</FormLabel>
                    <Input
                      type="number"
                      name="blood_pressure_systolic"
                      placeholder="SYS"
                      value={vitalForm?.blood_pressure_systolic || ''}
                      onChange={(e) => onInputChange(patient.patient_id, e)}
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm">Diastolic BP (mmHg)</FormLabel>
                    <Input
                      type="number"
                      name="blood_pressure_diastolic"
                      placeholder="DIA"
                      value={vitalForm?.blood_pressure_diastolic || ''}
                      onChange={(e) => onInputChange(patient.patient_id, e)}
                    />
                  </FormControl>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} w="full">
                  <FormControl>
                    <FormLabel fontSize="sm">Heart Rate (bpm)</FormLabel>
                    <Input
                      type="number"
                      name="heart_rate"
                      placeholder="bpm"
                      value={vitalForm?.heart_rate || ''}
                      onChange={(e) => onInputChange(patient.patient_id, e)}
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm">Respiratory Rate</FormLabel>
                    <Input
                      type="number"
                      name="respiratory_rate"
                      placeholder="/min"
                      value={vitalForm?.respiratory_rate || ''}
                      onChange={(e) => onInputChange(patient.patient_id, e)}
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm">SpO2 (%)</FormLabel>
                    <Input
                      type="number"
                      step="0.1"
                      name="spO2"
                      placeholder="%"
                      value={vitalForm?.spO2 || ''}
                      onChange={(e) => onInputChange(patient.patient_id, e)}
                    />
                  </FormControl>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} w="full">
                  <FormControl>
                    <FormLabel fontSize="sm">Temperature (°C)</FormLabel>
                    <Input
                      type="number"
                      step="0.1"
                      name="temperature"
                      placeholder="°C"
                      value={vitalForm?.temperature || ''}
                      onChange={(e) => onInputChange(patient.patient_id, e)}
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm">Weight (kg)</FormLabel>
                    <Input
                      type="number"
                      step="0.1"
                      name="weight"
                      placeholder="kg"
                      value={vitalForm?.weight || ''}
                      onChange={(e) => onInputChange(patient.patient_id, e)}
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm">Height (cm)</FormLabel>
                    <Input
                      type="number"
                      step="0.1"
                      name="height"
                      placeholder="cm"
                      value={vitalForm?.height || ''}
                      onChange={(e) => onInputChange(patient.patient_id, e)}
                    />
                  </FormControl>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} w="full">
                  <FormControl>
                    <FormLabel fontSize="sm">Blood Glucose (mg/dL)</FormLabel>
                    <Input
                      type="number"
                      step="0.1"
                      name="blood_glucose"
                      placeholder="e.g. 110"
                      value={vitalForm?.blood_glucose || ''}
                      onChange={(e) => onInputChange(patient.patient_id, e)}
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm">Pain Score (0 - 10)</FormLabel>
                    <Input
                      type="number"
                      min="0"
                      max="10"
                      name="pain_score"
                      placeholder="0 (None) to 10 (Worst)"
                      value={vitalForm?.pain_score !== undefined ? vitalForm?.pain_score : ''}
                      onChange={(e) => onInputChange(patient.patient_id, e)}
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="sm">Calculated BMI</FormLabel>
                    <Flex align="center" h="40px" px={3} bg="gray.50" borderRadius="md" border="1px" borderColor="gray.200">
                      {bmi ? (
                        <HStack spacing={2}>
                          <Text fontWeight="bold" color="blue.600">{bmi} kg/m²</Text>
                          <Badge colorScheme={bmi < 18.5 ? "blue" : bmi < 25 ? "green" : bmi < 30 ? "orange" : "red"} fontSize="xs">
                            {bmi < 18.5 ? "Underweight" : bmi < 25 ? "Normal" : bmi < 30 ? "Overweight" : "Obese"}
                          </Badge>
                        </HStack>
                      ) : (
                        <Text fontSize="xs" color="gray.400">Enter Height & Weight</Text>
                      )}
                    </Flex>
                  </FormControl>
                </SimpleGrid>

                <FormControl w="full">
                  <FormLabel fontSize="sm">Notes</FormLabel>
                  <Textarea
                    name="notes"
                    placeholder="Additional notes (optional)"
                    value={vitalForm?.notes || ''}
                    onChange={(e) => onInputChange(patient.patient_id, e)}
                    rows={2}
                  />
                </FormControl>

                <Button
                  colorScheme="blue"
                  leftIcon={<PlusCircleIcon size={16} />}
                  onClick={() => onSubmitVitals(patient.patient_id)}
                  w="full"
                  mt={2}
                  isLoading={isLoading}
                >
                  Add Vitals
                </Button>
              </VStack>
            </CardBody>
          </Card>

          {/* Vitals History */}
          {patientVitals && patientVitals.length > 0 && (
            <Card bg="white">
              <CardBody>
                <Heading size="sm" mb={4}>
                  <HStack spacing={2}>
                    <ActivityIcon size={20} color="#2B6CB0" />
                    <Text>Vitals History</Text>
                    <Badge colorScheme="blue">{patientVitals.length} records</Badge>
                  </HStack>
                </Heading>
                
                <Box overflowX="auto">
                  <Table variant="simple" size="sm">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th>Date</Th>
                        <Th>Source</Th>
                        <Th>BP (SYS/DIA)</Th>
                        <Th>HR</Th>
                        <Th>SpO2</Th>
                        <Th>Temp</Th>
                        <Th>Glucose</Th>
                        <Th>Pain</Th>
                        <Th>Weight</Th>
                        <Th>Height</Th>
                        <Th>BMI</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {patientVitals.map((vital, idx) => {
                        const vWeight = parseFloat(vital.weight || vital.weight_kg);
                        const vHeight = parseFloat(vital.height || vital.height_cm);
                        const vBmi = (vWeight > 0 && vHeight > 0) ? (vWeight / Math.pow(vHeight / 100, 2)).toFixed(1) : '-';
                        return (
                          <Tr key={idx}>
                            <Td fontSize="sm">{formatDate(vital.created_at || vital.recorded_at)}</Td>
                            <Td>
                              <Badge colorScheme={vital.source === 'IPD' || vital.admission_id ? 'purple' : 'blue'} fontSize="10px">
                                {vital.source || (vital.admission_id ? 'IPD' : 'OPD')}
                              </Badge>
                            </Td>
                            <Td>
                              {vital.blood_pressure_systolic && vital.blood_pressure_diastolic ? 
                                `${vital.blood_pressure_systolic}/${vital.blood_pressure_diastolic}` : 
                                '-'
                              }
                            </Td>
                            <Td>{vital.heart_rate || vital.pulse_rate || '-'}</Td>
                            <Td>{vital.spo2 || vital.spO2 ? `${vital.spo2 || vital.spO2}%` : '-'}</Td>
                            <Td>{vital.temperature ? `${vital.temperature}°` : '-'}</Td>
                            <Td fontWeight="semibold" color="purple.600">{vital.blood_glucose ? `${vital.blood_glucose} mg/dL` : '-'}</Td>
                            <Td>
                              {vital.pain_score !== null && vital.pain_score !== undefined ? (
                                <Badge colorScheme={vital.pain_score > 6 ? "red" : vital.pain_score > 3 ? "orange" : "green"} fontSize="10px">
                                  {vital.pain_score}/10
                                </Badge>
                              ) : '-'}
                            </Td>
                            <Td>{vital.weight || vital.weight_kg ? `${vital.weight || vital.weight_kg} kg` : '-'}</Td>
                            <Td>{vital.height || vital.height_cm ? `${vital.height || vital.height_cm} cm` : '-'}</Td>
                            <Td fontSize="xs" fontWeight="semibold">{vBmi !== '-' ? `${vBmi}` : '-'}</Td>
                          </Tr>
                        );
                      })}
                    </Tbody>
                  </Table>
                </Box>
              </CardBody>
            </Card>
          )}
        </VStack>
      </AccordionPanel>
    </AccordionItem>
  );
});

// Format date helper
const formatDate = (date) => {
  if (!date) return 'N/A';
  return new Date(date).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// Main Component
const VitalsManagementWithPatients = () => {
  // State management
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedPatient, setExpandedPatient] = useState(null);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  
  // Vitals form state for each patient
  const [vitalForms, setVitalForms] = useState({});
  
  // Vitals history for each patient
  const [vitalsHistory, setVitalsHistory] = useState({});

  const toast = useToast();
  const { colorMode, toggleColorMode } = useColorMode();
  
  // Debounce search
  const debounceTimeout = useRef(null);

  // Fetch patients on component mount
  useEffect(() => {
    if (hospitalId) {
      fetchPatients();
    }
  }, [hospitalId]);

  // Fetch patients with casesheets
  const fetchPatients = useCallback(async () => {
    if (!hospitalId) {
      showToast('Error', 'Hospital ID not found', 'error');
      return;
    }
    
    setLoading(true);
    try {
      const response = await axios.get(
        `${API_BASE_URL}/casesheets/opd/${hospitalId}`
      );
      
      if (response.data.success) {
        setPatients(response.data.data || []);
        // Initialize vitals history for each patient
        const history = {};
        response.data.data.forEach(patient => {
          history[patient.patient_id] = patient.vitals || [];
        });
        setVitalsHistory(history);
      }
    } catch (error) {
      console.error('Error fetching patients:', error);
      showToast('Error', 'Failed to fetch patients', 'error');
    } finally {
      setLoading(false);
    }
  }, [hospitalId]);

  // Handle accordion expand with memoization
  const handleAccordionChange = useCallback((index) => {
    if (expandedPatient === index) {
      setExpandedPatient(null);
      setSelectedPatient(null);
    } else {
      setExpandedPatient(index);
      const patient = patients[index];
      setSelectedPatient(patient);
      // Initialize form for this patient if not exists
      if (!vitalForms[patient.patient_id]) {
        setVitalForms(prev => ({
          ...prev,
          [patient.patient_id]: {
            hospital_id: hospitalId,
            patient_id: patient.patient_id,
            visit_id: patient.appointment_id || '',
            casesheet_id: patient.casesheet_id,
            blood_pressure_systolic: '',
            blood_pressure_diastolic: '',
            heart_rate: '',
            respiratory_rate: '',
            spO2: '',
            temperature: '',
            weight: '',
            height: '',
            blood_glucose: '',
            pain_score: '',
            notes: '',
            created_by: user?.emp_id,
          }
        }));
      }
      // Fetch vitals history for this patient
      fetchPatientVitals(patient.patient_id);
    }
  }, [expandedPatient, patients, vitalForms, hospitalId, user]);

  // Fetch vitals history for a specific patient
  const fetchPatientVitals = useCallback(async (patientId) => {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/opd-vitals?patient_id=${patientId}&hospital_id=${hospitalId}`
      );
      if (response.data.success) {
        setVitalsHistory(prev => ({
          ...prev,
          [patientId]: response.data.data || []
        }));
      }
    } catch (error) {
      console.error('Error fetching vitals history:', error);
    }
  }, [hospitalId]);

  // Handle form input changes for specific patient
  const handleInputChange = useCallback((patientId, e) => {
    const { name, value } = e.target;
    setVitalForms(prev => ({
      ...prev,
      [patientId]: {
        ...prev[patientId],
        [name]: value
      }
    }));
  }, []);

  const handleNumberInputChange = useCallback((patientId, name, value) => {
    setVitalForms(prev => ({
      ...prev,
      [patientId]: {
        ...prev[patientId],
        [name]: value
      }
    }));
  }, []);

  // Submit vitals for a specific patient
  const handleSubmitVitals = useCallback(async (patientId) => {
    const vitalForm = vitalForms[patientId];
    
    if (!vitalForm?.patient_id || !vitalForm?.hospital_id) {
      showToast('Error', 'Patient ID and Hospital ID are required', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const response = await axios.post(`${API_BASE_URL}/opd-vitals`, vitalForm);
      
      if (response.data.success) {
        showToast('Success', 'Vitals recorded successfully', 'success');
        // Refresh vitals history for this patient
        await fetchPatientVitals(patientId);
        // Reset form for this patient
        resetForm(patientId);
      }
    } catch (error) {
      console.error('Error saving vitals:', error);
      showToast('Error', 'Failed to save vitals', 'error');
    } finally {
      setSubmitting(false);
    }
  }, [vitalForms, fetchPatientVitals]);

  // Reset form for a specific patient
  const resetForm = useCallback((patientId) => {
    setVitalForms(prev => ({
      ...prev,
      [patientId]: {
        ...prev[patientId],
        blood_pressure_systolic: '',
        blood_pressure_diastolic: '',
        heart_rate: '',
        respiratory_rate: '',
        spO2: '',
        temperature: '',
        weight: '',
        height: '',
        blood_glucose: '',
        pain_score: '',
        notes: '',
      }
    }));
  }, []);

  // Handle search with debounce
  const handleSearchChange = useCallback((e) => {
    const value = e.target.value;
    setSearchTerm(value);
    
    // Clear previous timeout
    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }
    
    // Set new timeout
    debounceTimeout.current = setTimeout(() => {
      // Search is already handled by filter, just update the term
    }, 300);
  }, []);

  // Show toast notification
  const showToast = useCallback((title, description, status) => {
    toast({
      title,
      description,
      status,
      duration: 4000,
      isClosable: true,
      position: 'top-right',
    });
  }, [toast]);

  // Memoize filtered patients
  const filteredPatients = useMemo(() => {
    if (!searchTerm) return patients;
    const searchLower = searchTerm.toLowerCase();
    return patients.filter(patient => {
      return (
        patient.first_name?.toLowerCase().includes(searchLower) ||
        patient.last_name?.toLowerCase().includes(searchLower) ||
        patient.patient_id?.toString().includes(searchLower) ||
        patient.chief_complaint?.toLowerCase().includes(searchLower)
      );
    });
  }, [patients, searchTerm]);

  // Memoize stats
  const stats = useMemo(() => ({
    total: patients.length,
    withVitals: patients.filter(p => vitalsHistory[p.patient_id]?.length > 0).length,
    emergency: patients.filter(p => p.is_emergency).length,
    open: patients.filter(p => p.status === 'open').length,
  }), [patients, vitalsHistory]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (debounceTimeout.current) {
        clearTimeout(debounceTimeout.current);
      }
    };
  }, []);

  // Show loading or no hospital ID
  if (!hospitalId) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <Card p={8} textAlign="center">
          <Text fontSize="lg" color="gray.600">Loading hospital information...</Text>
        </Card>
      </Box>
    );
  }

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header */}
      <Box bg="white" boxShadow="sm" position="sticky" top={0} zIndex={10}>
        <Container maxW="container.xl">
          <Flex py={4} align="center">
            <HStack spacing={3}>
              <StethoscopeIcon size={28} color="#2B6CB0" />
              <Box>
                <Heading size="lg" color="gray.700">OPD Vitals Management</Heading>
                <Text fontSize="sm" color="gray.500">
                  Record and monitor patient vitals
                </Text>
              </Box>
            </HStack>
            <Spacer />
            <HStack spacing={3}>
              <IconButton
                icon={<RepeatIcon size={18} />}
                onClick={fetchPatients}
                isLoading={loading}
                variant="ghost"
              />
              <IconButton
                icon={colorMode === 'light' ? <MoonIcon size={18} /> : <SunIcon size={18} />}
                onClick={toggleColorMode}
                variant="ghost"
              />
            </HStack>
          </Flex>
        </Container>
      </Box>

      <Container maxW="container.xl" py={6}>
        {/* Stats */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={6} mb={6}>
          <Card bg="white" boxShadow="sm">
            <CardBody>
              <Stat>
                <StatLabel color="gray.500">Total Patients</StatLabel>
                <StatNumber color="gray.700">{stats.total}</StatNumber>
                <StatHelpText>Active OPD patients</StatHelpText>
              </Stat>
            </CardBody>
          </Card>
          <Card bg="white" boxShadow="sm">
            <CardBody>
              <Stat>
                <StatLabel color="gray.500">With Vitals</StatLabel>
                <StatNumber color="green.500">{stats.withVitals}</StatNumber>
                <StatHelpText>
                  <CheckCircleIcon size={14} />
                  Vital signs recorded
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>
          <Card bg="white" boxShadow="sm">
            <CardBody>
              <Stat>
                <StatLabel color="gray.500">Emergency Cases</StatLabel>
                <StatNumber color="red.500">{stats.emergency}</StatNumber>
                <StatHelpText>
                  <IoMdWarning size={14} />
                  Requires immediate attention
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>
          <Card bg="white" boxShadow="sm">
            <CardBody>
              <Stat>
                <StatLabel color="gray.500">Open Cases</StatLabel>
                <StatNumber color="blue.500">{stats.open}</StatNumber>
                <StatHelpText>
                  <FileTextIcon size={14} />
                  Active cases
                </StatHelpText>
              </Stat>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* Search */}
        <Card bg="white" boxShadow="sm" mb={6}>
          <CardBody>
            <Flex gap={4} align="center">
              <Input
                placeholder="Search patients by name, ID, or complaint..."
                value={searchTerm}
                onChange={handleSearchChange}
                size="lg"
                flex={1}
              />
              <Button
                colorScheme="blue"
                leftIcon={<SearchIcon size={16} />}
                onClick={() => fetchPatients()}
                size="lg"
              >
                Search
              </Button>
            </Flex>
          </CardBody>
        </Card>

        {/* Patient List */}
        {loading ? (
          <Stack spacing={4}>
            {[1, 2, 3].map((i) => (
              <Card key={i} p={6}>
                <SkeletonText noOfLines={4} spacing="4" />
              </Card>
            ))}
          </Stack>
        ) : filteredPatients.length === 0 ? (
          <Card bg="white" p={8} textAlign="center">
            <Text color="gray.500" fontSize="lg">
              No patients found
            </Text>
            <Text color="gray.400" fontSize="sm" mt={2}>
              Try adjusting your search or filters
            </Text>
          </Card>
        ) : (
          <Accordion allowToggle>
            {filteredPatients.map((patient, index) => (
              <PatientAccordionItem
                key={patient.casesheet_id || index}
                patient={patient}
                index={index}
                isExpanded={expandedPatient === index}
                onToggle={handleAccordionChange}
                vitalForm={vitalForms[patient.patient_id]}
                onInputChange={handleInputChange}
                onNumberInputChange={handleNumberInputChange}
                onSubmitVitals={handleSubmitVitals}
                patientVitals={vitalsHistory[patient.patient_id]}
                isLoading={submitting}
              />
            ))}
          </Accordion>
        )}
      </Container>
    </Box>
  );
};

export default VitalsManagementWithPatients;