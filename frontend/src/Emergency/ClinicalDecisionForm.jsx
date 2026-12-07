// ClinicalDecisionForm.jsx
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Select,
  Button,
  VStack,
  HStack,
  Card,
  CardHeader,
  CardBody,
  SimpleGrid,
  Divider,
  Badge,
  Icon,
  useToast,
  Flex,
  Grid,
  GridItem,
  useColorModeValue,
  Tag,
  IconButton,
  Wrap,
  WrapItem
} from '@chakra-ui/react';
import {
  FaUserInjured,
  FaArrowLeft,
  FaSave,
  FaTimes,
  FaFileMedical,
  FaStethoscope,
  FaPills,
  FaProcedures,
  FaHeartbeat,
  FaThermometerHalf,
  FaTint,
  FaLungs,
  FaIdCard,
  FaCalendar,
  FaVenusMars,
  FaAmbulance,
  FaClock,
  FaExclamationTriangle,
  FaNotesMedical
} from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';

const ClinicalDecisionForm = ({ patient, onSubmit, onCancel }) => {

  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const empid = user?.emp_id;
  const [formData, setFormData] = useState({
    hospital_id: hospitalId ,
    emergency_id: patient?.emergency_id || '',
    presenting_complaint: '',
    clinical_findings: '',
    decision_type: '',
    decision_reason: '',
    remarks: '',
    decided_by: empid 
  });

  // These are the new fields that need to be combined into investigations
  const [patientCondition, setPatientCondition] = useState({
    condition_status: '',
    stability: '',
    consciousness: '',
    special_notes: ''
  });

  const [prescriptions, setPrescriptions] = useState('');
  const [treatments, setTreatments] = useState('');

  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');
  const headerBg = useColorModeValue('blue.50', 'blue.900');

  useEffect(() => {
    if (patient) {
      setFormData(prev => ({
        ...prev,
        emergency_id: patient.emergency_id
      }));
    }
  }, [patient]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    // Combine patientCondition, prescriptions, and treatments into investigations object
    const investigations = {
      patient_condition: patientCondition,
      prescriptions: prescriptions,
      treatments: treatments
    };

    const decisionData = {
      ...formData,
      investigations: investigations
    };

    try {
      await onSubmit(decisionData);
    } catch (error) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to submit decision',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  if (!patient) {
    return (
      <Box minH="100vh" bg="gray.50" py={8}>
        <Container maxW="container.md">
          <Card>
            <CardBody>
              <Text>No patient selected</Text>
            </CardBody>
          </Card>
        </Container>
      </Box>
    );
  }

  return (
    <Box minH="100vh" bg="gray.50" py={8}>
      <Container maxW="container.xl">
        {/* Header */}
        <Flex justify="space-between" align="center" mb={6}>
          <HStack spacing={4}>
            <IconButton
              icon={<FaArrowLeft />}
              aria-label="Back"
              variant="outline"
              onClick={onCancel}
              size="lg"
              borderRadius="md"
            />
            <Box>
              <Heading size="xl" color="gray.800" fontWeight="bold">
                Clinical Decision Form
              </Heading>
              <Text color="gray.600" fontSize="sm" mt={1}>
                Emergency #{patient.emergency_id} • {patient.patient_name}
              </Text>
            </Box>
          </HStack>
          <Badge 
            colorScheme="blue" 
            fontSize="md" 
            px={4} 
            py={2} 
            borderRadius="full"
            display="flex"
            alignItems="center"
          >
            <Icon as={FaFileMedical} mr={2} />
            Decision Entry
          </Badge>
        </Flex>

        {/* Patient Summary Card */}
        <Card 
          bg="white" 
          border="1px" 
          borderColor="gray.200" 
          boxShadow="sm" 
          mb={8}
          borderRadius="lg"
        >
          <CardBody>
            <Grid templateColumns={{ base: '1fr', md: '2fr 1fr' }} gap={6}>
              {/* Patient Info */}
              <Box>
                <Flex align="center" mb={3}>
                  <Icon as={FaUserInjured} color="blue.500" boxSize={5} mr={3} />
                  <Heading size="md" color="gray.800">
                    {patient.patient_name}
                  </Heading>
                  <Badge colorScheme="blue" ml={3} fontSize="sm">
                    ER #{patient.emergency_id}
                  </Badge>
                </Flex>
                
                <Wrap spacing={3} mb={4}>
                  <WrapItem>
                    <Tag colorScheme="purple" size="md">
                      <Icon as={FaCalendar} mr={2} />
                      {patient.age} years
                    </Tag>
                  </WrapItem>
                  <WrapItem>
                    <Tag colorScheme="pink" size="md">
                      <Icon as={FaVenusMars} mr={2} />
                      {patient.gender}
                    </Tag>
                  </WrapItem>
                  <WrapItem>
                    <Tag colorScheme="teal" size="md">
                      <Icon as={FaAmbulance} mr={2} />
                      {patient.arrival_mode}
                    </Tag>
                  </WrapItem>
                  <WrapItem>
                    <Tag colorScheme="gray" size="md">
                      <Icon as={FaClock} mr={2} />
                      {new Date(patient.arrival_datetime).toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </Tag>
                  </WrapItem>
                </Wrap>

                {patient.remarks && (
                  <Box 
                    p={3} 
                    bg="orange.50" 
                    borderRadius="md" 
                    borderLeft="4px" 
                    borderColor="orange.400"
                  >
                    <Flex align="center" mb={1}>
                      <Icon as={FaExclamationTriangle} color="orange.500" mr={2} />
                      <Text fontSize="sm" fontWeight="medium" color="gray.700">
                        Triage Notes
                      </Text>
                    </Flex>
                    <Text fontSize="sm" color="gray.700">
                      "{patient.remarks}"
                    </Text>
                  </Box>
                )}
              </Box>

              {/* Vital Signs */}
              <Box>
                <Heading size="sm" color="gray.700" mb={3} display="flex" alignItems="center">
                  <Icon as={FaHeartbeat} mr={2} color="red.500" />
                  Vital Signs
                </Heading>
                {patient.vital_sign && (
                  <SimpleGrid columns={3} spacing={3}>
                    <Box textAlign="center">
                      <Text fontSize="xs" color="gray.600">HR</Text>
                      <Text fontSize="lg" fontWeight="bold" color="gray.800">
                        {patient.vital_sign?.heart_rate || '--'}
                      </Text>
                      <Text fontSize="xs" color="gray.500">bpm</Text>
                    </Box>
                    <Box textAlign="center">
                      <Text fontSize="xs" color="gray.600">BP</Text>
                      <Text fontSize="lg" fontWeight="bold" color="gray.800">
                        {patient.vital_sign?.blood_pressure || '--'}
                      </Text>
                      <Text fontSize="xs" color="gray.500">mmHg</Text>
                    </Box>
                    <Box textAlign="center">
                      <Text fontSize="xs" color="gray.600">RR</Text>
                      <Text fontSize="lg" fontWeight="bold" color="gray.800">
                        {patient.vital_sign?.respiratory_rate || '--'}
                      </Text>
                      <Text fontSize="xs" color="gray.500">/min</Text>
                    </Box>
                    <Box textAlign="center">
                      <Text fontSize="xs" color="gray.600">Temp</Text>
                      <Text fontSize="lg" fontWeight="bold" color={
                        patient.vital_sign?.temperature > 38 ? 'red.600' : 'gray.800'
                      }>
                        {patient.vital_sign?.temperature || '--'}
                      </Text>
                      <Text fontSize="xs" color="gray.500">°C</Text>
                    </Box>
                    <Box textAlign="center">
                      <Text fontSize="xs" color="gray.600">SpO₂</Text>
                      <Text fontSize="lg" fontWeight="bold" color={
                        patient.vital_sign?.oxygen_saturation < 95 ? 'red.600' : 'gray.800'
                      }>
                        {patient.vital_sign?.oxygen_saturation || '--'}
                      </Text>
                      <Text fontSize="xs" color="gray.500">%</Text>
                    </Box>
                  </SimpleGrid>
                )}
              </Box>
            </Grid>
          </CardBody>
        </Card>

        {/* Main Form */}
        <form onSubmit={handleSubmit}>
          <Grid templateColumns={{ base: '1fr', lg: 'repeat(2, 1fr)' }} gap={6}>
            {/* Column 1: Assessment */}
            <GridItem colSpan={{ base: 1, lg: 2 }}>
              <Card bg={cardBg} border="1px" borderColor={borderColor} borderRadius="lg">
                <CardHeader bg={headerBg} borderBottom="1px" borderColor={borderColor} py={4}>
                  <Heading size="md" color="gray.800">
                    Clinical Assessment
                  </Heading>
                </CardHeader>
                <CardBody>
                  <Grid templateColumns={{ base: '1fr', md: 'repeat(2, 1fr)' }} gap={6}>
                    {/* Presenting Complaint */}
                    <GridItem>
                      <FormControl isRequired>
                        <FormLabel color="gray.700" fontWeight="medium" fontSize="sm">
                          Presenting Complaint
                        </FormLabel>
                        <Textarea
                          placeholder="Primary complaint, duration, severity, associated symptoms..."
                          value={formData.presenting_complaint}
                          onChange={(e) => setFormData({...formData, presenting_complaint: e.target.value})}
                          minH="140px"
                          bg="white"
                          resize="vertical"
                          fontSize="sm"
                          focusBorderColor="blue.500"
                        />
                      </FormControl>
                    </GridItem>

                    {/* Clinical Findings */}
                    <GridItem>
                      <FormControl>
                        <FormLabel color="gray.700" fontWeight="medium" fontSize="sm">
                          Clinical Findings
                        </FormLabel>
                        <Textarea
                          placeholder="Examination findings, systems review, observations..."
                          value={formData.clinical_findings}
                          onChange={(e) => setFormData({...formData, clinical_findings: e.target.value})}
                          minH="140px"
                          bg="white"
                          resize="vertical"
                          fontSize="sm"
                          focusBorderColor="blue.500"
                        />
                      </FormControl>
                    </GridItem>
                  </Grid>
                </CardBody>
              </Card>
            </GridItem>

            {/* Patient Condition & Prescriptions/Treatments - FLEX LAYOUT */}
            <Box as={GridItem} colSpan={2}>
              <Flex direction={{ base: 'column', lg: 'row' }} gap={6}>
                {/* Patient Condition Card */}
                <Card bg={cardBg} border="1px" borderColor={borderColor} borderRadius="lg" flex="1">
                  <CardHeader bg={headerBg} borderBottom="1px" borderColor={borderColor} py={4}>
                    <Heading size="md" color="gray.800" display="flex" alignItems="center">
                      <Icon as={FaNotesMedical} mr={2} />
                      Patient Condition
                    </Heading>
                  </CardHeader>
                  <CardBody>
                    <VStack spacing={4} align="stretch" h="100%">
                      {/* Reduced spacing between form fields */}
                      <FormControl>
                        <FormLabel color="gray.700" fontWeight="medium" fontSize="sm">
                          Condition Status
                        </FormLabel>
                        <Select
                          placeholder="Select condition status"
                          value={patientCondition.condition_status}
                          onChange={(e) => setPatientCondition({...patientCondition, condition_status: e.target.value})}
                          bg="white"
                          size="md"
                          focusBorderColor="blue.500"
                        >
                          <option value="critical">Critical</option>
                          <option value="serious">Serious</option>
                          <option value="stable">Stable</option>
                          <option value="improving">Improving</option>
                          <option value="deteriorating">Deteriorating</option>
                        </Select>
                      </FormControl>

                      <FormControl>
                        <FormLabel color="gray.700" fontWeight="medium" fontSize="sm">
                          Stability
                        </FormLabel>
                        <Select
                          placeholder="Select stability"
                          value={patientCondition.stability}
                          onChange={(e) => setPatientCondition({...patientCondition, stability: e.target.value})}
                          bg="white"
                          size="md"
                          focusBorderColor="blue.500"
                        >
                          <option value="unstable">Unstable</option>
                          <option value="potentially-unstable">Potentially Unstable</option>
                          <option value="stable">Stable</option>
                          <option value="very-stable">Very Stable</option>
                        </Select>
                      </FormControl>

                      <FormControl>
                        <FormLabel color="gray.700" fontWeight="medium" fontSize="sm">
                          Consciousness Level
                        </FormLabel>
                        <Select
                          placeholder="Select consciousness"
                          value={patientCondition.consciousness}
                          onChange={(e) => setPatientCondition({...patientCondition, consciousness: e.target.value})}
                          bg="white"
                          size="md"
                          focusBorderColor="blue.500"
                        >
                          <option value="alert">Alert</option>
                          <option value="verbal">Responsive to Verbal</option>
                          <option value="pain">Responsive to Pain</option>
                          <option value="unresponsive">Unresponsive</option>
                        </Select>
                      </FormControl>

                      {/* Special Notes takes up remaining space */}
                      <Box flex="1" display="flex" flexDirection="column">
                        <FormControl flex="1" display="flex" flexDirection="column">
                          <FormLabel color="gray.700" fontWeight="medium" fontSize="sm">
                            Special Notes
                          </FormLabel>
                          <Textarea
                            placeholder="Additional observations, allergies, contraindications..."
                            value={patientCondition.special_notes}
                            onChange={(e) => setPatientCondition({...patientCondition, special_notes: e.target.value})}
                            bg="white"
                            resize="vertical"
                            fontSize="sm"
                            focusBorderColor="blue.500"
                            flex="1"
                            minH="120px"
                          />
                        </FormControl>
                      </Box>
                    </VStack>
                  </CardBody>
                </Card>

                {/* Prescriptions & Treatments Card */}
                <Card bg={cardBg} border="1px" borderColor={borderColor} borderRadius="lg" flex="1">
                  <CardHeader bg={headerBg} borderBottom="1px" borderColor={borderColor} py={4}>
                    <Heading size="md" color="gray.800">
                      Prescriptions & Treatments
                    </Heading>
                  </CardHeader>
                  <CardBody>
                    <VStack spacing={4} align="stretch" h="100%">
                      {/* Rx - Simple Text Box */}
                      <Box flex="1" display="flex" flexDirection="column">
                        <Flex align="center" mb={2}>
                          <Icon as={FaPills} color="green.500" mr={2} />
                          <Text fontWeight="bold" color="gray.700" fontSize="sm">
                            Rx (Prescriptions)
                          </Text>
                        </Flex>
                        <Textarea
                          placeholder="Enter medications, dosage, frequency, duration..."
                          value={prescriptions}
                          onChange={(e) => setPrescriptions(e.target.value)}
                          bg="white"
                          resize="vertical"
                          fontSize="sm"
                          focusBorderColor="green.500"
                          flex="1"
                          minH="120px"
                        />
                        <Text fontSize="xs" color="gray.500" mt={1}>
                          List all medications with dosage and instructions
                        </Text>
                      </Box>

                      <Divider />

                      {/* Tx - Simple Text Box */}
                      <Box flex="1" display="flex" flexDirection="column">
                        <Flex align="center" mb={2}>
                          <Icon as={FaProcedures} color="purple.500" mr={2} />
                          <Text fontWeight="bold" color="gray.700" fontSize="sm">
                            Tx (Treatments)
                          </Text>
                        </Flex>
                        <Textarea
                          placeholder="Enter treatments, procedures, therapies..."
                          value={treatments}
                          onChange={(e) => setTreatments(e.target.value)}
                          bg="white"
                          resize="vertical"
                          fontSize="sm"
                          focusBorderColor="purple.500"
                          flex="1"
                          minH="120px"
                        />
                        <Text fontSize="xs" color="gray.500" mt={1}>
                          List all treatments, procedures, and therapies
                        </Text>
                      </Box>
                    </VStack>
                  </CardBody>
                </Card>
              </Flex>
            </Box>

            {/* Column 4: Clinical Decision */}
            <GridItem colSpan={{ base: 1, lg: 2 }}>
              <Card bg={cardBg} border="1px" borderColor={borderColor} borderRadius="lg">
                <CardHeader bg={headerBg} borderBottom="1px" borderColor={borderColor} py={4}>
                  <Heading size="md" color="gray.800" display="flex" alignItems="center">
                    <Icon as={FaStethoscope} mr={2} />
                    Clinical Decision
                  </Heading>
                </CardHeader>
                <CardBody>
                  <Grid templateColumns={{ base: '1fr', md: 'repeat(2, 1fr)' }} gap={6}>
                    {/* Decision Type */}
                    <GridItem>
                      <FormControl isRequired>
                        <FormLabel color="gray.700" fontWeight="medium" fontSize="sm">
                          Decision Type
                        </FormLabel>
                        <Select
                          placeholder="Select clinical decision"
                          value={formData.decision_type}
                          onChange={(e) => setFormData({...formData, decision_type: e.target.value})}
                          bg="white"
                          size="md"
                          focusBorderColor="blue.500"
                        >
                          <option value="Admitted">Admitted</option>
                          <option value="Discharged">Discharged</option>
                          <option value="Referred">Referred</option>
                        </Select>
                      </FormControl>
                    </GridItem>

                    {/* Decision Rationale */}
                    <GridItem>
                      <FormControl isRequired>
                        <FormLabel color="gray.700" fontWeight="medium" fontSize="sm">
                          Decision Rationale
                        </FormLabel>
                        <Textarea
                          placeholder="Clinical reasoning, risk assessment, justification..."
                          value={formData.decision_reason}
                          onChange={(e) => setFormData({...formData, decision_reason: e.target.value})}
                          minH="120px"
                          bg="white"
                          resize="vertical"
                          fontSize="sm"
                          focusBorderColor="blue.500"
                        />
                      </FormControl>
                    </GridItem>

                    {/* Additional Notes */}
                    <GridItem colSpan={{ base: 1, md: 2 }}>
                      <FormControl>
                        <FormLabel color="gray.700" fontWeight="medium" fontSize="sm">
                          Additional Notes & Instructions
                        </FormLabel>
                        <Textarea
                          placeholder="Special instructions, follow-up, patient education..."
                          value={formData.remarks}
                          onChange={(e) => setFormData({...formData, remarks: e.target.value})}
                          minH="100px"
                          bg="white"
                          resize="vertical"
                          fontSize="sm"
                          focusBorderColor="blue.500"
                        />
                      </FormControl>
                    </GridItem>
                  </Grid>
                </CardBody>
              </Card>
            </GridItem>
          </Grid>

          {/* Action Buttons */}
          <Card 
            bg={cardBg} 
            border="1px" 
            borderColor={borderColor} 
            borderRadius="lg" 
            mt={6}
            boxShadow="sm"
          >
            <CardBody>
              <Flex justify="space-between" align="center">
                <Box>
                  <Text fontSize="sm" color="gray.600">
                    Finalizing clinical decision for:
                  </Text>
                  <Text fontWeight="medium" color="gray.800">
                    {patient.patient_name} • ER #{patient.emergency_id}
                  </Text>
                </Box>
                
                <HStack spacing={4}>
                  <Button
                    leftIcon={<FaTimes />}
                    variant="outline"
                    size="lg"
                    onClick={onCancel}
                    isLoading={loading}
                    width="140px"
                    colorScheme="gray"
                  >
                    Cancel
                  </Button>
                  <Button
                    leftIcon={<FaSave />}
                    colorScheme="blue"
                    size="lg"
                    type="submit"
                    isLoading={loading}
                    loadingText="Saving..."
                    width="200px"
                    boxShadow="md"
                    _hover={{
                      transform: 'translateY(-1px)',
                      boxShadow: 'lg'
                    }}
                    transition="all 0.2s"
                  >
                    Save Decision
                  </Button>
                </HStack>
              </Flex>
              
              <Divider my={4} />
              
              <Text fontSize="xs" color="gray.500" textAlign="center">
                This clinical decision will be permanently recorded in the patient's electronic medical record.
                Ensure all information is accurate before submission.
              </Text>
            </CardBody>
          </Card>
        </form>
      </Container>
    </Box>
  );
};

export default ClinicalDecisionForm;