// PatientEncounterDetails.jsx
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  VStack,
  HStack,
  Card,
  CardBody,
  Badge,
  Avatar,
  Skeleton,
  useToast,
  Icon,
  Flex,
  Tag,
  Stack,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Grid,
  GridItem,
  Collapse,
  useColorModeValue,
  Divider,
  SimpleGrid
} from '@chakra-ui/react';
import { 
  FiCalendar, 
  FiUser, 
  FiActivity, 
  FiClock,
  FiHome,
  FiDroplet,
  FiCheckCircle,
  FiPhone,
  FiChevronDown,
  FiChevronUp,
  FiMail,
  FiPackage,
  FiClipboard,
  FiMapPin,
  FiSettings,
  FiFileText,
  FiAlertCircle,
  FiCalendar as FiCalendarIcon
} from 'react-icons/fi';
import { 
  FaStethoscope, 
  FaBed, 
  FaFlask,
  FaPills, 
  FaPrescriptionBottleAlt,
  FaClipboardCheck,
  FaSyringe,
  FaUserMd,
  FaProcedures,
  FaNotesMedical,
  FaHospital
} from 'react-icons/fa';
import { MdLocalHospital, MdMedication, MdScience } from 'react-icons/md';
import { BsClipboardData, BsHospital } from 'react-icons/bs';
import { useParams } from 'react-router-dom';
import axios from 'axios';

const BaseUrl = import .meta.env.VITE_API_URL;

const PatientEncounterDetails = () => {
  const { patientId } = useParams();
  const [encounters, setEncounters] = useState([]);
  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedEncounter, setExpandedEncounter] = useState(null);
  const toast = useToast();
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');
  const subtleBg = useColorModeValue('gray.50', 'gray.900');

  useEffect(() => {
    fetchPatientEncounters();
    fetchPatientDetails();
  }, [patientId]);

  const fetchPatientEncounters = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${BaseUrl}/patient-encounters/patients/${patientId}`);
      setEncounters(response.data);
    } catch (error) {
      toast({
        title: 'Error fetching encounters',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchPatientDetails = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/patients`);
      const foundPatient = response.data.patients.find(p => p.patient_id === parseInt(patientId));
      setPatient(foundPatient);
    } catch (error) {
      console.error('Error fetching patient details:', error);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const formatDateTime = (dateString) => {
    return `${formatDate(dateString)} • ${formatTime(dateString)}`;
  };

  const getEncounterIcon = (encounterType) => {
    switch (encounterType) {
      case 'Patient Registered':
        return FiUser;
      case 'CaseSheet Created':
        return FaNotesMedical;
      case 'Inpatient Check-In':
      case 'ADMISSION':
        return FaHospital;
      case 'prescription':
        return MdMedication;
      case 'BED_ALLOCATION':
        return FaBed;
      case 'investigation':
      case 'investigation order':
        return MdScience;
      case 'lab_sample_collection':
        return FaSyringe;
      case 'diet_prescription':
        return FaPills;
      case 'drug_fulfillment':
      case 'drug_issued':
        return FaPrescriptionBottleAlt;
      case 'discharge_summary':
        return BsClipboardData;
      case 'Patient Discharged':
        return FiCheckCircle;
      default:
        return FiActivity;
    }
  };

  const getEncounterColor = (encounterType) => {
    switch (encounterType) {
      case 'Patient Registered':
        return 'blue';
      case 'CaseSheet Created':
        return 'purple';
      case 'ADMISSION':
      case 'Inpatient Check-In':
        return 'orange';
      case 'prescription':
        return 'green';
      case 'BED_ALLOCATION':
        return 'teal';
      case 'investigation':
      case 'investigation order':
        return 'cyan';
      case 'lab_sample_collection':
        return 'pink';
      case 'discharge_summary':
      case 'Patient Discharged':
        return 'red';
      default:
        return 'gray';
    }
  };

  const getEncounterTitle = (encounterType) => {
    switch (encounterType) {
      case 'Patient Registered':
        return 'Patient Registration';
      case 'CaseSheet Created':
        return 'Medical Case Created';
      case 'Inpatient Check-In':
        return 'Hospital Check-In';
      case 'ADMISSION':
        return 'Hospital Admission';
      case 'prescription':
        return 'Medication Prescribed';
      case 'BED_ALLOCATION':
        return 'Bed Allocation';
      case 'investigation':
      case 'investigation order':
        return 'Lab Test Ordered';
      case 'lab_sample_collection':
        return 'Sample Collected';
      case 'diet_prescription':
        return 'Diet Plan Created';
      case 'drug_fulfillment':
        return 'Medication Dispensed';
      case 'drug_issued':
        return 'Medication Issued';
      case 'discharge_summary':
        return 'Discharge Summary';
      case 'Patient Discharged':
        return 'Patient Discharge';
      default:
        return encounterType.replace(/_/g, ' ');
    }
  };

  const toggleEncounter = (encounterId) => {
    setExpandedEncounter(expandedEncounter === encounterId ? null : encounterId);
  };

  const renderEncounterCard = (encounter) => {
    const details = encounter.encounter_details;
    const isExpanded = expandedEncounter === encounter.encounter_id;
    const colorScheme = getEncounterColor(encounter.encounter_type);
    const IconComponent = getEncounterIcon(encounter.encounter_type);
    const title = getEncounterTitle(encounter.encounter_type);

    return (
      <Card 
        key={encounter.encounter_id}
        border="1px solid"
        borderColor={borderColor}
        boxShadow="sm"
        bg={bgColor}
        transition="all 0.2s"
        _hover={{ 
          boxShadow: 'md',
          borderColor: `${colorScheme}.300`
        }}
        mb={4}
      >
        <CardBody p={4}>
          {/* Header Section */}
          <Flex 
            justify="space-between" 
            align="center" 
            cursor="pointer"
            onClick={() => toggleEncounter(encounter.encounter_id)}
          >
            <Flex align="center" gap={4}>
              <Box
                p={3}
                borderRadius="lg"
                bg={`${colorScheme}.50`}
                color={`${colorScheme}.700`}
                border="1px solid"
                borderColor={`${colorScheme}.200`}
                minW="56px"
                minH="56px"
                display="flex"
                alignItems="center"
                justifyContent="center"
              >
                <Icon as={IconComponent} boxSize={6} />
              </Box>
              <Box>
                <Flex align="center" gap={3} mb={2}>
                  <Heading size="md" color="gray.800" fontWeight="600">
                    {title}
                  </Heading>
                  <Badge
                    colorScheme={colorScheme}
                    fontSize="xs"
                    fontWeight="600"
                    px={2}
                    py={1}
                    borderRadius="md"
                  >
                    ENC-{encounter.encounter_id}
                  </Badge>
                </Flex>
                <Flex align="center" gap={3}>
                  <Flex align="center" gap={1}>
                    <Icon as={FiCalendarIcon} color="gray.500" size="14px" />
                    <Text fontSize="sm" color="gray.600" fontWeight="500">
                      {formatDate(encounter.created_at)}
                    </Text>
                  </Flex>
                  <Text color="gray.400">•</Text>
                  <Flex align="center" gap={1}>
                    <Icon as={FiClock} color="gray.500" size="14px" />
                    <Text fontSize="sm" color="gray.600" fontWeight="500">
                      {formatTime(encounter.created_at)}
                    </Text>
                  </Flex>
                </Flex>
              </Box>
            </Flex>
            <Icon
              as={isExpanded ? FiChevronUp : FiChevronDown}
              color="gray.500"
              boxSize={5}
              transition="transform 0.2s"
              transform={isExpanded ? 'rotate(180deg)' : 'none'}
            />
          </Flex>

          {/* Summary line */}
          <Box mt={4}>
            <Text fontSize="sm" color="gray.700" fontWeight="500" lineHeight="1.6">
              {renderEncounterSummary(encounter)}
            </Text>
          </Box>

          {/* Collapsible Details */}
          <Collapse in={isExpanded} animateOpacity>
            <Divider my={4} />
            <Box pt={2}>
              {renderEncounterDetails(encounter)}
            </Box>
          </Collapse>
        </CardBody>
      </Card>
    );
  };

  const renderEncounterSummary = (encounter) => {
    const details = encounter.encounter_details;

    switch (encounter.encounter_type) {
      case 'Patient Registered':
        return `Patient registered with contact number ${details.registration_details?.contact_info?.phone}`;
      
      case 'prescription':
        return `Prescribed ${details.medicine_count} medication(s) with specific instructions for administration`;
      
      case 'ADMISSION':
        return `Admitted to the hospital for inpatient care in bed ${details.bed_id}`;
      
      case 'BED_ALLOCATION':
        return `Bed ${details.bed_id} allocated with status changed to ${details.new_bed_status}`;
      
      case 'investigation':
      case 'investigation order':
        return `${details.test_name} ordered with ${details.priority} priority for lab testing`;
      
      case 'lab_sample_collection':
        return `Biological sample collected for ${details.investigation?.test_name} analysis`;
      
      case 'discharge_summary':
        return `Discharge summary completed after ${details.discharge_info?.length_of_stay_days} days of hospital stay`;
      
      case 'Patient Discharged':
        return `Patient discharged from hospital care with discharge ID ${details.discharge_id}`;
      
      default:
        return 'Medical procedure or treatment recorded in patient history';
    }
  };

  const renderEncounterDetails = (encounter) => {
    const details = encounter.encounter_details;

    return (
      <Box>
        <Heading size="sm" mb={4} color="gray.700" fontWeight="600">
          Detailed Information
        </Heading>
        
        {renderSpecificDetails(encounter)}
        
        {/* Metadata */}
        <SimpleGrid columns={2} spacing={4} mt={6} pt={4} borderTop="1px solid" borderColor={borderColor}>
          <Box>
            <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>RECORDED ON</Text>
            <Text fontSize="sm" color="gray.700" fontWeight="500">
              {formatDateTime(encounter.created_at)}
            </Text>
          </Box>
          {encounter.created_by && (
            <Box>
              <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>PROCESSED BY</Text>
              <Text fontSize="sm" color="gray.700" fontWeight="500">
                Medical Staff #{encounter.created_by}
              </Text>
            </Box>
          )}
        </SimpleGrid>
      </Box>
    );
  };

  const renderSpecificDetails = (encounter) => {
    const details = encounter.encounter_details;

    switch (encounter.encounter_type) {
      case 'Patient Registered':
        return (
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <Box p={4} bg="blue.50" borderRadius="lg" border="1px solid" borderColor="blue.100">
              <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>PATIENT INFORMATION</Text>
              <Text fontSize="md" fontWeight="600" color="gray.800">
                {details.registration_details?.patient_name}
              </Text>
            </Box>
            <Box p={4} bg="blue.50" borderRadius="lg" border="1px solid" borderColor="blue.100">
              <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>CONTACT DETAILS</Text>
              <VStack align="start" spacing={1}>
                <Text fontSize="sm" color="gray.700">
                  <strong>Phone:</strong> {details.registration_details?.contact_info?.phone}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Email:</strong> {details.registration_details?.contact_info?.email}
                </Text>
              </VStack>
            </Box>
          </SimpleGrid>
        );

      case 'prescription':
        return (
          <VStack spacing={4} align="stretch">
            <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4}>
              <Box p={3} bg="green.50" borderRadius="md" border="1px solid" borderColor="green.100">
                <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>PRESCRIPTION ID</Text>
                <Text fontSize="md" fontWeight="600" color="gray.800">
                  RX-{details.prescription_id}
                </Text>
              </Box>
              <Box p={3} bg="green.50" borderRadius="md" border="1px solid" borderColor="green.100">
                <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>MEDICATIONS COUNT</Text>
                <Text fontSize="md" fontWeight="600" color="gray.800">
                  {details.medicine_count}
                </Text>
              </Box>
              <Box p={3} bg="green.50" borderRadius="md" border="1px solid" borderColor="green.100">
                <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>PRESCRIBED BY</Text>
                <Text fontSize="md" fontWeight="600" color="gray.800">
                  Dr. #{details.prescribed_by}
                </Text>
              </Box>
            </SimpleGrid>
            {details.instructions && (
              <Box p={4} bg="blue.50" borderRadius="lg" border="1px solid" borderColor="blue.100">
                <Text fontSize="xs" color="gray.500" fontWeight="600" mb={2}>SPECIAL INSTRUCTIONS</Text>
                <Text fontSize="sm" color="gray.700">
                  {details.instructions}
                </Text>
              </Box>
            )}
          </VStack>
        );

      case 'ADMISSION':
        return (
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <Box p={4} bg="orange.50" borderRadius="lg" border="1px solid" borderColor="orange.100">
              <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>ADMISSION DETAILS</Text>
              <VStack align="start" spacing={2}>
                <Text fontSize="sm" color="gray.700">
                  <strong>Admission ID:</strong> ADM-{details.admission_id}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Type:</strong> {details.admission_type}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Bed:</strong> #{details.bed_id}
                </Text>
              </VStack>
            </Box>
            <Box p={4} bg="orange.50" borderRadius="lg" border="1px solid" borderColor="orange.100">
              <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>ADMISSION TIMING</Text>
              <VStack align="start" spacing={2}>
                <Text fontSize="sm" color="gray.700">
                  <strong>Status:</strong> {details.status}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Time:</strong> {new Date(details.admission_time).toLocaleString()}
                </Text>
              </VStack>
            </Box>
          </SimpleGrid>
        );

      case 'investigation':
      case 'investigation order':
        return (
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <Box p={4} bg="cyan.50" borderRadius="lg" border="1px solid" borderColor="cyan.100">
              <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>TEST INFORMATION</Text>
              <VStack align="start" spacing={2}>
                <Text fontSize="sm" color="gray.700">
                  <strong>Test Name:</strong> {details.test_name}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Order ID:</strong> INV-{details.investigation_order_id}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Test Type:</strong> {details.test_type}
                </Text>
              </VStack>
            </Box>
            <Box p={4} bg="cyan.50" borderRadius="lg" border="1px solid" borderColor="cyan.100">
              <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>ORDER DETAILS</Text>
              <VStack align="start" spacing={2}>
                <Text fontSize="sm" color="gray.700">
                  <strong>Priority:</strong> {details.priority.toUpperCase()}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Status:</strong> {details.status}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Ordered By:</strong> Dr. #{details.ordered_by}
                </Text>
              </VStack>
            </Box>
          </SimpleGrid>
        );

      case 'lab_sample_collection':
        return (
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <Box p={4} bg="pink.50" borderRadius="lg" border="1px solid" borderColor="pink.100">
              <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>SAMPLE DETAILS</Text>
              <VStack align="start" spacing={2}>
                <Text fontSize="sm" color="gray.700">
                  <strong>Collection ID:</strong> SMP-{details.sample_collection_id}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Test:</strong> {details.investigation?.test_name}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Sample Type:</strong> {details.sample_details?.sample_type}
                </Text>
              </VStack>
            </Box>
            <Box p={4} bg="pink.50" borderRadius="lg" border="1px solid" borderColor="pink.100">
              <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>COLLECTION DETAILS</Text>
              <VStack align="start" spacing={2}>
                <Text fontSize="sm" color="gray.700">
                  <strong>Collected By:</strong> Staff #{details.collection_info?.collected_by}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Container:</strong> {details.sample_details?.container_type}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Time:</strong> {new Date(details.collection_info?.collection_timestamp).toLocaleString()}
                </Text>
              </VStack>
            </Box>
          </SimpleGrid>
        );

      case 'discharge_summary':
        return (
          <VStack spacing={4} align="stretch">
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
              <Box p={3} bg="red.50" borderRadius="md" border="1px solid" borderColor="red.100">
                <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>SUMMARY ID</Text>
                <Text fontSize="md" fontWeight="600" color="gray.800">
                  SUM-{details.summary_id}
                </Text>
              </Box>
              <Box p={3} bg="red.50" borderRadius="md" border="1px solid" borderColor="red.100">
                <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>LENGTH OF STAY</Text>
                <Text fontSize="md" fontWeight="600" color="gray.800">
                  {details.discharge_info?.length_of_stay_days} days
                </Text>
              </Box>
              <Box p={3} bg="red.50" borderRadius="md" border="1px solid" borderColor="red.100">
                <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>CONDITION</Text>
                <Text fontSize="md" fontWeight="600" color="gray.800">
                  {details.clinical_info?.condition_at_discharge}
                </Text>
              </Box>
            </SimpleGrid>
            <Box p={4} bg="gray.50" borderRadius="lg" border="1px solid" borderColor="gray.200">
              <Text fontSize="xs" color="gray.500" fontWeight="600" mb={2}>DISCHARGE INFORMATION</Text>
              <SimpleGrid columns={2} spacing={3}>
                <Text fontSize="sm" color="gray.700">
                  <strong>Discharge Date:</strong> {details.discharge_info?.date}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Discharge Time:</strong> {details.discharge_info?.time}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Discharge Type:</strong> {details.discharge_info?.type}
                </Text>
                <Text fontSize="sm" color="gray.700">
                  <strong>Admission ID:</strong> ADM-{details.admission_id}
                </Text>
              </SimpleGrid>
            </Box>
          </VStack>
        );

      default:
        return (
          <Box p={4} bg={subtleBg} borderRadius="lg" border="1px solid" borderColor={borderColor}>
            <Text fontSize="sm" color="gray.700" textAlign="center" fontWeight="500">
              Medical procedure details available in patient's complete medical record
            </Text>
          </Box>
        );
    }
  };

  if (loading) {
    return (
      <Container maxW="container.xl" py={8}>
        <VStack spacing={4} align="stretch">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} height="120px" borderRadius="lg" />
          ))}
        </VStack>
      </Container>
    );
  }

  return (
    <Container maxW="container.xl" py={8}>
      {/* Professional Patient Header */}
      {patient && (
        <Card 
          mb={8} 
          border="1px solid" 
          borderColor={borderColor} 
          boxShadow="sm"
          bg={bgColor}
        >
          <CardBody p={6}>
            <Flex direction={{ base: "column", md: "row" }} gap={6} align={{ base: "start", md: "center" }}>
              <Box position="relative">
                <Avatar
                  size="2xl"
                  src={patient.photo_url ? `http://localhost:6100${patient.photo_url}` : undefined}
                  name={`${patient.first_name} ${patient.last_name}`}
                  bg="blue.600"
                  color="white"
                  border="4px solid white"
                  boxShadow="0 4px 12px rgba(0, 0, 0, 0.08)"
                />
              </Box>
              
              <Box flex="1">
                <Flex justify="space-between" align="start" mb={4}>
                  <Box>
                    <Heading size="xl" mb={3} color="gray.800" fontWeight="700">
                      {patient.first_name} {patient.last_name}
                    </Heading>
                    <Flex align="center" gap={4} mb={4} flexWrap="wrap">
                      <Badge 
                        colorScheme={patient.gender === 'male' ? 'blue' : 'pink'}
                        fontSize="sm"
                        px={3}
                        py={1}
                        borderRadius="md"
                        fontWeight="600"
                      >
                        {patient.gender}
                      </Badge>
                      <Flex align="center" gap={2}>
                        <Icon as={FiCalendar} color="blue.500" />
                        <Text color="gray.700" fontWeight="500">
                          {new Date(patient.date_of_birth).toLocaleDateString()} • {patient.age} years
                        </Text>
                      </Flex>
                      <Flex align="center" gap={2}>
                        <Icon as={FiDroplet} color="red.500" />
                        <Text color="gray.700" fontWeight="500">
                          {patient.blood_group || 'Blood group not specified'}
                        </Text>
                      </Flex>
                    </Flex>
                  </Box>
                  
                  <Box textAlign="right">
                    <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1} textTransform="uppercase">
                      Patient ID
                    </Text>
                    <Text fontSize="lg" fontWeight="700" color="blue.600">
                      #{patient.patient_id}
                    </Text>
                  </Box>
                </Flex>

                <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
                  <Box p={3} bg="blue.50" borderRadius="md" border="1px solid" borderColor="blue.100">
                    <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>PRIMARY CONTACT</Text>
                    <Text fontSize="md" fontWeight="600" color="gray.800">{patient.phone_number}</Text>
                  </Box>
                  <Box p={3} bg="green.50" borderRadius="md" border="1px solid" borderColor="green.100">
                    <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>EMAIL ADDRESS</Text>
                    <Text fontSize="md" fontWeight="600" color="gray.800">{patient.email_id}</Text>
                  </Box>
                  <Box p={3} bg="purple.50" borderRadius="md" border="1px solid" borderColor="purple.100">
                    <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>LOCATION</Text>
                    <Text fontSize="md" fontWeight="600" color="gray.800">{patient.city}, {patient.state}</Text>
                  </Box>
                  <Box p={3} bg="orange.50" borderRadius="md" border="1px solid" borderColor="orange.100">
                    <Text fontSize="xs" color="gray.500" fontWeight="600" mb={1}>EMERGENCY CONTACT</Text>
                    <Text fontSize="md" fontWeight="600" color="gray.800">{patient.emergency_contact_name}</Text>
                  </Box>
                </SimpleGrid>
              </Box>
            </Flex>
          </CardBody>
        </Card>
      )}

      {/* Medical Timeline Section */}
      <Box mb={8}>
        <Flex justify="space-between" align="center" mb={6}>
          <Box>
            <Heading size="xl" mb={2} color="gray.800" fontWeight="700">
              Medical History Timeline
            </Heading>
            <Text fontSize="lg" color="gray.600" fontWeight="500">
              Complete record of medical encounters and procedures
            </Text>
          </Box>
          <Box>
            <Text fontSize="sm" color="gray.500" fontWeight="600" mb={1} textAlign="right">
              TOTAL ENCOUNTERS
            </Text>
            <Badge 
              colorScheme="blue" 
              fontSize="lg" 
              px={4} 
              py={2}
              borderRadius="lg"
              fontWeight="700"
            >
              {encounters.length}
            </Badge>
          </Box>
        </Flex>

        {encounters.length === 0 ? (
          <Alert 
            status="info" 
            borderRadius="lg" 
            variant="subtle"
            flexDirection="column"
            alignItems="center"
            justifyContent="center"
            textAlign="center"
            py={8}
          >
            <AlertIcon boxSize={8} mr={0} mb={3} />
            <AlertTitle fontSize="lg" mb={2}>
              No Medical Encounters Recorded
            </AlertTitle>
            <AlertDescription maxW="sm">
              This patient has no recorded medical encounters in the healthcare system yet.
            </AlertDescription>
          </Alert>
        ) : (
          <VStack spacing={4} align="stretch">
            {encounters.map((encounter) => renderEncounterCard(encounter))}
          </VStack>
        )}
      </Box>

      {/* Encounter Statistics */}
      {encounters.length > 0 && (
        <Card border="1px solid" borderColor={borderColor} boxShadow="sm" bg={bgColor}>
          <CardBody p={6}>
            <Heading size="lg" mb={6} color="gray.800" fontWeight="700">Encounter Overview</Heading>
            <SimpleGrid columns={{ base: 2, md: 4 }} spacing={6}>
              <Box textAlign="center" p={4} bg="blue.50" borderRadius="xl" border="1px solid" borderColor="blue.100">
                <Icon as={FaHospital} boxSize={6} color="blue.600" mb={3} />
                <Text fontSize="xs" color="gray.600" fontWeight="600" mb={1} textTransform="uppercase">
                  Admissions
                </Text>
                <Text fontSize="2xl" fontWeight="700" color="blue.700">
                  {encounters.filter(e => e.encounter_type.includes('ADMISSION')).length}
                </Text>
              </Box>
              <Box textAlign="center" p={4} bg="green.50" borderRadius="xl" border="1px solid" borderColor="green.100">
                <Icon as={MdMedication} boxSize={6} color="green.600" mb={3} />
                <Text fontSize="xs" color="gray.600" fontWeight="600" mb={1} textTransform="uppercase">
                  Prescriptions
                </Text>
                <Text fontSize="2xl" fontWeight="700" color="green.700">
                  {encounters.filter(e => e.encounter_type === 'prescription').length}
                </Text>
              </Box>
              <Box textAlign="center" p={4} bg="cyan.50" borderRadius="xl" border="1px solid" borderColor="cyan.100">
                <Icon as={MdScience} boxSize={6} color="cyan.600" mb={3} />
                <Text fontSize="xs" color="gray.600" fontWeight="600" mb={1} textTransform="uppercase">
                  Lab Tests
                </Text>
                <Text fontSize="2xl" fontWeight="700" color="cyan.700">
                  {encounters.filter(e => 
                    e.encounter_type.includes('investigation') || 
                    e.encounter_type === 'lab_sample_collection'
                  ).length}
                </Text>
              </Box>
              <Box textAlign="center" p={4} bg="red.50" borderRadius="xl" border="1px solid" borderColor="red.100">
                <Icon as={FiCheckCircle} boxSize={6} color="red.600" mb={3} />
                <Text fontSize="xs" color="gray.600" fontWeight="600" mb={1} textTransform="uppercase">
                  Discharges
                </Text>
                <Text fontSize="2xl" fontWeight="700" color="red.700">
                  {encounters.filter(e => 
                    e.encounter_type.includes('Discharge') || 
                    e.encounter_type.includes('discharge')
                  ).length}
                </Text>
              </Box>
            </SimpleGrid>
          </CardBody>
        </Card>
      )}
    </Container>
  );
};

export default PatientEncounterDetails;