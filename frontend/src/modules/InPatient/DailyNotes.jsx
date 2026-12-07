import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Container,
    Heading,
    Text,
    Button,
    VStack,
    HStack,
    Flex,
    Icon,
    useToast,
    Card,
    CardBody,
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    Avatar,
    Badge,
    Wrap,
    Spinner,
    Center,
    Alert,
    AlertIcon,
} from '@chakra-ui/react';
import {
    ChevronRightIcon,
    ArrowBackIcon,
    CalendarIcon,
} from '@chakra-ui/icons';
import {
    FileText,
    Stethoscope,
    Bed,
    History,
} from 'lucide-react';
import { FaFlask } from "react-icons/fa";
import DoctorsRoundForm from './components/DoctorsRoundForm';
import RoundsHistory from './components/RoundsHistory';

const BaseUrl = import.meta.env.VITE_API_URL;

const DailyDoctorsRoundsPage = () => {
    const toast = useToast();
    const navigate = useNavigate();
    const [patient, setPatient] = useState(null);
    const [existingRounds, setExistingRounds] = useState([]);
    const [roundsLoading, setRoundsLoading] = useState(false);
    const [activeTab, setActiveTab] = useState(0);
    const [refreshTrigger, setRefreshTrigger] = useState(0);

    // Get patient data from URL parameters
    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        
        // Parse age properly - handle both string and number
        let age = urlParams.get('age');
        if (age) {
            // If age is a string like "25 yrs" or just "25", parse it
            const ageMatch = age.match(/\d+/);
            if (ageMatch) {
                age = parseInt(ageMatch[0]);
            } else {
                age = parseInt(age) || 0;
            }
        } else {
            age = 0;
        }
        
        const patientData = {
            patient_id: urlParams.get('patient_id'),
            case_sheet_id: urlParams.get('case_sheet_id'),
            patient_name: urlParams.get('patient_name') || '',
            gender: urlParams.get('gender') || '',
            age: age,
            age_display: urlParams.get('age') || '', // Keep original display format
            blood_group: urlParams.get('blood_group') || '',
            complete_location: urlParams.get('complete_location') || '',
            admission_time: urlParams.get('admission_time') || '',
            chief_complaint: urlParams.get('chief_complaint') || '',
            esi_level: urlParams.get('esi_level') || ''
        };

        // Validate required fields
        if (!patientData.patient_id || !patientData.case_sheet_id) {
            toast({
                title: 'Error',
                description: 'Patient ID or Case Sheet ID missing',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
            navigate('/daily-rounds-notes');
            return;
        }

        console.log('Patient data loaded:', patientData);
        setPatient(patientData);

        // Fetch existing doctors rounds
        fetchExistingRounds(patientData.patient_id, patientData.case_sheet_id);

    }, [toast, refreshTrigger, navigate]);

    // Fetch existing doctors rounds
    const fetchExistingRounds = async (patientId, caseSheetId) => {
        try {
            setRoundsLoading(true);
            const response = await fetch(`${BaseUrl}/daily-notes/patient/${patientId}?casesheet_id=${caseSheetId}`);
            const result = await response.json();

            if (result.success) {
                setExistingRounds(result.data || []);
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('Error fetching doctors rounds:', error);
            toast({
                title: 'Error',
                description: 'Failed to load existing doctors rounds',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setRoundsLoading(false);
        }
    };

    const handleRoundCreated = () => {
        // Refresh the rounds list and switch to history tab
        setRefreshTrigger(prev => prev + 1);
        setActiveTab(1);
    };

    const handleBack = () => {
        navigate('/daily-rounds-notes');
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        try {
            return new Date(dateString).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
        } catch (error) {
            console.error('Error formatting date:', error);
            return 'Invalid Date';
        }
    };

    // Format age display
    const formatAge = (age, ageDisplay) => {
        if (ageDisplay && ageDisplay !== '0' && ageDisplay !== 'null') {
            return ageDisplay;
        }
        if (age && age > 0) {
            return `${age} yrs`;
        }
        return 'N/A';
    };

    // Get patient data for prescriptions
    const getPatientData = () => ({
        casesheet_id: patient?.case_sheet_id,
        patient_id: patient?.patient_id,
        patient_name: patient?.patient_name || '',
        patient_age: patient?.age || 0,
        patient_age_display: patient?.age_display || `${patient?.age || 0} yrs`,
        patient_gender: patient?.gender || '',
        chief_complaint: patient?.chief_complaint || '',
        current_medications: '',
        allergies: ''
    });

    // Clinical Actions
    const quickActions = {
        prescription: () => navigate('/prescriptions/create', { 
            state: { 
                prescriptionData: getPatientData(),
                fromDoctorsRounds: true 
            } 
        }),
        labTests: () => {
            if (patient?.case_sheet_id) {
                window.open(`/Add-tests/${patient.case_sheet_id}`, '_blank');
            } else {
                toast({
                    title: 'Error',
                    description: 'Case sheet ID not available',
                    status: 'error',
                    duration: 3000,
                    isClosable: true,
                });
            }
        }
    };

    if (!patient) {
        return (
            <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
                <VStack spacing={4}>
                    <Spinner size="xl" color="blue.500" thickness="4px" />
                    <Text color="gray.600">Loading patient data...</Text>
                </VStack>
            </Box>
        );
    }

    return (
        <Box minH="100vh" bg="gray.50">
            {/* Header */}
            <Box bg="white" borderBottom="1px solid" borderColor="gray.200" py={6}>
                <Container maxW="7xl">
                    <VStack align="start" spacing={4}>
                        <Breadcrumb spacing={2} separator={<ChevronRightIcon color="gray.500" />}>
                            <BreadcrumbItem>
                                <BreadcrumbLink href="/">Home</BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbItem>
                                <BreadcrumbLink href="/daily-rounds-notes">In-Patient Rounds</BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbItem isCurrentPage>
                                <BreadcrumbLink>Doctors Rounds</BreadcrumbLink>
                            </BreadcrumbItem>
                        </Breadcrumb>

                        <Flex justify="space-between" align="center" w="100%">
                            <VStack align="start" spacing={2}>
                                <Heading size="xl" color="gray.800">
                                    Daily Doctors Rounds
                                </Heading>
                                <Text color="gray.600">
                                    Document patient progress and treatment modifications
                                </Text>
                            </VStack>
                            
                            <Button
                                variant="outline"
                                leftIcon={<ArrowBackIcon />}
                                onClick={handleBack}
                            >
                                Back to Rounds
                            </Button>
                        </Flex>
                    </VStack>
                </Container>
            </Box>

            <Container maxW="7xl" py={8}>
                {/* Patient Information Card - Visible on both tabs */}
                <Card mb={6}>
                    <CardBody>
                        <VStack spacing={6} align="stretch">
                            {/* Patient Header */}
                            <HStack spacing={4}>
                                <Avatar
                                    size="xl"
                                    name={patient.patient_name}
                                    bg="blue.500"
                                    color="white"
                                />
                                <Box flex={1}>
                                    <Heading size="lg">{patient.patient_name}</Heading>
                                    <Text color="gray.600">
                                        ID: {patient.patient_id}
                                    </Text>
                                    <Wrap spacing={2} mt={2}>
                                        <Badge colorScheme="purple">
                                            {patient.gender}, {formatAge(patient.age, patient.age_display)}
                                        </Badge>
                                        {patient.blood_group && patient.blood_group !== 'null' && (
                                            <Badge colorScheme="red">
                                                {patient.blood_group}
                                            </Badge>
                                        )}
                                    </Wrap>
                                </Box>
                            </HStack>

                            {/* Patient Details Grid */}
                            <Flex wrap="wrap" gap={6}>
                                {/* Case Sheet Details */}
                                <Box minW="200px">
                                    <Heading size="sm" mb={2} color="gray.700">
                                        Case Details
                                    </Heading>
                                    <VStack spacing={1} align="start">
                                        <HStack>
                                            <Icon as={FileText} color="blue.500" size={16} />
                                            <Text fontSize="sm">
                                                <Text as="span" fontWeight="medium">Case Sheet:</Text> {patient.case_sheet_id}
                                            </Text>
                                        </HStack>
                                        <HStack>
                                            <Icon as={CalendarIcon} color="green.500" />
                                            <Text fontSize="sm">
                                                <Text as="span" fontWeight="medium">Admitted:</Text> {formatDate(patient.admission_time)}
                                            </Text>
                                        </HStack>
                                    </VStack>
                                </Box>

                                {/* Chief Complaint */}
                                {patient.chief_complaint && patient.chief_complaint !== 'null' && (
                                    <Box minW="250px">
                                        <Heading size="sm" mb={2} color="gray.700">
                                            Chief Complaint
                                        </Heading>
                                        <HStack align="start">
                                            <Icon as={Stethoscope} color="orange.500" size={16} mt={0.5} />
                                            <Text fontSize="sm" color="gray.700">
                                                {patient.chief_complaint}
                                            </Text>
                                        </HStack>
                                    </Box>
                                )}

                                {/* Location */}
                                <Box minW="200px">
                                    <Heading size="sm" mb={2} color="gray.700">
                                        Current Location
                                    </Heading>
                                    <HStack>
                                        <Icon as={Bed} color="purple.500" size={16} />
                                        <Text fontSize="sm">
                                            {patient.complete_location && patient.complete_location !== 'null' 
                                                ? patient.complete_location 
                                                : 'Location not specified'}
                                        </Text>
                                    </HStack>
                                </Box>

                                {/* ESI Level */}
                                {patient.esi_level && patient.esi_level !== 'null' && (
                                    <Box>
                                        <Heading size="sm" mb={2} color="gray.700">
                                            Emergency Severity
                                        </Heading>
                                        <Badge colorScheme="orange" fontSize="md" px={2} py={1}>
                                            ESI Level {patient.esi_level}
                                        </Badge>
                                    </Box>
                                )}
                            </Flex>

                            <Alert status="info" borderRadius="md" size="sm">
                                <AlertIcon />
                                <Text fontSize="sm">
                                    Creating doctors round entry for <strong>{patient.patient_name}</strong>
                                </Text>
                            </Alert>
                        </VStack>
                    </CardBody>
                </Card>

                <Tabs variant="enclosed" index={activeTab} onChange={setActiveTab}>
                    <TabList>
                        <Tab>
                            <HStack spacing={2}>
                                <Icon as={FileText} size={16} />
                                <Text>New Round Entry</Text>
                            </HStack>
                        </Tab>
                        <Tab>
                            <HStack spacing={2}>
                                <Icon as={History} size={16} />
                                <Text>Rounds History</Text>
                                {existingRounds.length > 0 && (
                                    <Badge colorScheme="blue" borderRadius="full">
                                        {existingRounds.length}
                                    </Badge>
                                )}
                            </HStack>
                        </Tab>
                    </TabList>

                    <TabPanels>
                        <TabPanel px={0}>
                            <DoctorsRoundForm 
                                patient={patient}
                                onRoundCreated={handleRoundCreated}
                                quickActions={quickActions}
                            />
                        </TabPanel>
                        <TabPanel px={0}>
                            <RoundsHistory 
                                rounds={existingRounds}
                                loading={roundsLoading}
                                onAddNewRound={() => setActiveTab(0)}
                            />
                        </TabPanel>
                    </TabPanels>
                </Tabs>
            </Container>
        </Box>
    );
};

export default DailyDoctorsRoundsPage;