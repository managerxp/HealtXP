import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useState, useEffect } from 'react';
import {
    Box,
    Container,
    Heading,
    Text,
    Card,
    CardHeader,
    CardBody,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Avatar,
    Badge,
    Button,
    VStack,
    HStack,
    Flex,
    Icon,
    useDisclosure,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalFooter,
    ModalBody,
    ModalCloseButton,
    FormControl,
    FormLabel,
    Input,
    Textarea,
    Radio,
    RadioGroup,
    Stack,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    Spinner,
    useToast,
    Divider,
    Tag,
    Select,
    SimpleGrid,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    Wrap,
    WrapItem,
    CloseButton,
    InputGroup,
    InputLeftElement,
} from '@chakra-ui/react';
import {
    Search,
    User,
    Stethoscope,
    Calendar,
    Clock,
    CheckCircle,
    XCircle,
    Plus,
    ArrowRight,
    FileText,
    Users,
    List,
    Shield,
    Hospital,
} from 'lucide-react';
import {useAuth } from '../context/AuthContext.jsx';

const BaseUrl = import.meta.env.VITE_API_URL;

const InPatientCheckInPage = () => {
    const [patients, setPatients] = useState([]);
    const { user } = useAuth();
    const hospital_id = user?.hospital_id;
    const [filteredPatients, setFilteredPatients] = useState([]);
    const [checkedInPatients, setCheckedInPatients] = useState([]);
    const [opdCheckIns, setOpdCheckIns] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [checkInLoading, setCheckInLoading] = useState(true);
    const [departmentsLoading, setDepartmentsLoading] = useState(false);
    const [doctorsLoading, setDoctorsLoading] = useState(false);
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [referralRequired, setReferralRequired] = useState('no');
    const [referralType, setReferralType] = useState('external');
    const [insuranceRequired, setInsuranceRequired] = useState('no');
    const [referralData, setReferralData] = useState({
        referring_hospital_name: '',
        referring_physician_name: '',
        physician_phone_number: '',
        physician_email: '',
        reason_for_referral: '',
        preferred_department: '',
        additional_notes: '',
        priority: 'routine',
        is_same_hospital: false,
        emp_id: ''
    });
    const [insuranceData, setInsuranceData] = useState({
        provider_name: '',
        policy_number: '',
        coverage_details: '',
        valid_from: '',
        valid_to: '',
    });
    const [internalReferrals, setInternalReferrals] = useState([]);
    const [currentInternalReferral, setCurrentInternalReferral] = useState({
        department: '',
        emp_id: '',
        doctor_name: '',
        notes: ''
    });
    const [admissionNotes, setAdmissionNotes] = useState('');
    const [admitting, setAdmitting] = useState(false);

    const { isOpen, onOpen, onClose } = useDisclosure();
    const toast = useToast();

    useEffect(() => {
        fetchPatients();
        fetchCheckedInPatients();
        fetchOpdCheckIns();
        fetchDepartments();
    }, []);

    useEffect(() => {
        if (searchTerm.trim() === '') {
            setFilteredPatients(patients);
        } else {
            const filtered = patients.filter(patient =>
                patient.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                patient.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                patient.patient_id?.toString().includes(searchTerm) ||
                `${patient.first_name} ${patient.last_name}`.toLowerCase().includes(searchTerm.toLowerCase())
            );
            setFilteredPatients(filtered);
        }
    }, [searchTerm, patients]);

    const fetchPatients = async () => {
        try {
            setLoading(true);
            const response = await fetch(`${BaseUrl}/patients/?hospital_id=${hospital_id}`);

            if (!response.ok) {
                throw new Error('Failed to fetch patients');
            }

            const data = await response.json();

            if (data.patients) {
                setPatients(data.patients);
                setFilteredPatients(data.patients);
            }
        } catch (error) {
            console.error('Error fetching patients:', error);
            toast({
                title: 'Error',
                description: 'Failed to load patients',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

 const fetchCheckedInPatients = async () => {
    try {
        setCheckInLoading(true);
        // Fetch ALL check-ins, not just inpatient
        const response = await fetch(`${BaseUrl}/check-in/inpatient?hospital_id=${hospital_id}`);

        if (!response.ok) {
            throw new Error('Failed to fetch checked-in patients');
        }

        const data = await response.json();

        if (data.check_ins) {
            setCheckedInPatients(data.check_ins || []);
        }
    } catch (error) {
        console.error('Error fetching checked-in patients:', error);
        toast({
            title: 'Error',
            description: 'Failed to load checked-in patients',
            status: 'error',
            duration: 3000,
            isClosable: true,
        });
    } finally {
        setCheckInLoading(false);
    }
};

const fetchOpdCheckIns = async () => {
    try {
        const response = await fetch(`${BaseUrl}/check-in/opd?hospital_id=${hospital_id}`);
        if (response.ok) {
            const data = await response.json();
            setOpdCheckIns(data.check_ins || []);
        }
    } catch (error) {
        console.error('Error fetching OPD check-ins:', error);
    }
};

    const fetchDepartments = async () => {
        try {
            setDepartmentsLoading(true);
            const response = await fetch(`${BaseUrl}/departments?hospital_id=${hospital_id}`);

            if (!response.ok) {
                throw new Error('Failed to fetch departments');
            }

            const data = await response.json();

            if (data.departments) {
                setDepartments(data.departments || []);
            }
        } catch (error) {
            console.error('Error fetching departments:', error);
            toast({
                title: 'Error',
                description: 'Failed to load departments',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setDepartmentsLoading(false);
        }
    };

    const fetchDoctorsByDepartment = async (department) => {
        try {
            setDoctorsLoading(true);
            const response = await fetch(`${BaseUrl}/employees/doctors/all`);

            if (!response.ok) {
                throw new Error('Failed to fetch doctors');
            }

            const data = await response.json();

            if (data.doctors) {
                const filteredDoctors = data.doctors.filter(doctor =>
                    doctor.department === department
                );
                setDoctors(filteredDoctors);
            }
        } catch (error) {
            console.error('Error fetching doctors:', error);
            toast({
                title: 'Error',
                description: 'Failed to load doctors',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setDoctorsLoading(false);
        }
    };

    const getCheckedInPatientIds = () => {
        return checkedInPatients.map(checkIn => checkIn.patient_id);
    };

    const isPatientCheckedIn = (patientId) => {
        // Check if patient is admitted as inpatient
        const isInpatientAdmitted = checkedInPatients.some(checkIn => checkIn.patient_id === patientId);
        
        // Check if patient is checked in for OPD 
        const isOpdCheckedIn = opdCheckIns.some(checkIn => checkIn.patient_id === patientId);
        
        return isInpatientAdmitted || isOpdCheckedIn;
    };

    const getAvatarUrl = (photoUrl, name) => {
        if (photoUrl && !photoUrl.includes('null')) {
            return `${API_ORIGIN}${photoUrl}`;
        }
        return null;
    };

    const handleAdmitPatient = (patient) => {
        // if (isPatientCheckedIn(patient.patient_id)) {
        //     toast({
        //         title: 'Already Admitted',
        //         description: 'This patient is already admitted as inpatient',
        //         status: 'warning',
        //         duration: 3000,
        //         isClosable: true,
        //     });
        //     return;
        // }

        setSelectedPatient(patient);
        setReferralRequired('no');
        setReferralType('external');
        setInsuranceRequired('no');
        setReferralData({
            referring_hospital_name: '',
            referring_physician_name: '',
            physician_phone_number: '',
            physician_email: '',
            reason_for_referral: '',
            preferred_department: '',
            additional_notes: '',
            priority: 'routine',
            is_same_hospital: false,
            emp_id: ''
        });
        setInsuranceData({
            provider_name: '',
            policy_number: '',
            coverage_details: '',
            valid_from: '',
            valid_to: '',
        });
        setInternalReferrals([]);
        setCurrentInternalReferral({
            department: '',
            emp_id: '',
            doctor_name: '',
            notes: ''
        });
        setAdmissionNotes('');
        onOpen();
    };

    const handleReferralTypeChange = (type) => {
        setReferralType(type);
        setReferralData(prev => ({
            ...prev,
            is_same_hospital: type === 'internal'
        }));
        setInternalReferrals([]);
    };

    const handleDepartmentChange = async (department) => {
        setReferralData(prev => ({
            ...prev,
            preferred_department: department,
            emp_id: ''
        }));

        if (department && referralType === 'internal') {
            await fetchDoctorsByDepartment(department);
        }
    };

    const handleInternalDepartmentChange = async (department) => {
        setCurrentInternalReferral(prev => ({
            ...prev,
            department: department,
            emp_id: '',
            doctor_name: ''
        }));

        if (department) {
            await fetchDoctorsByDepartment(department);
        }
    };

    const handleDoctorSelect = (empId, doctorName) => {
        if (referralType === 'external') {
            setReferralData(prev => ({
                ...prev,
                emp_id: empId,
                referring_physician_name: doctorName
            }));
        } else {
            setCurrentInternalReferral(prev => ({
                ...prev,
                emp_id: empId,
                doctor_name: doctorName
            }));
        }
    };

    const addInternalReferral = () => {
        if (!currentInternalReferral.department || !currentInternalReferral.emp_id) {
            toast({
                title: 'Incomplete Information',
                description: 'Please select both department and doctor',
                status: 'warning',
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        const newReferral = {
            id: Date.now(),
            department: currentInternalReferral.department,
            emp_id: currentInternalReferral.emp_id,
            doctor_name: currentInternalReferral.doctor_name,
            notes: currentInternalReferral.notes
        };

        setInternalReferrals(prev => [...prev, newReferral]);
        setCurrentInternalReferral({
            department: '',
            emp_id: '',
            doctor_name: '',
            notes: ''
        });
        setDoctors([]);
    };

    const removeInternalReferral = (id) => {
        setInternalReferrals(prev => prev.filter(ref => ref.id !== id));
    };

    const handleAdmissionSubmit = async () => {
        try {
            setAdmitting(true);

            // Step 1: Create check-in with check_in_type: 'INPATIENT' directly without appointment
            const checkInResponse = await fetch(`${BaseUrl}/check-in/create-inpatient`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    hospital_id: hospital_id,
                    patient_id: selectedPatient.patient_id,
                    notes: admissionNotes,
                    check_in_type: 'INPATIENT'
                }),
            });

            if (!checkInResponse.ok) {
                const errorData = await checkInResponse.json();
                throw new Error(errorData.error || 'Failed to create inpatient admission');
            }

            const checkInData = await checkInResponse.json();

            // Step 2: Create referral if required
            if (referralRequired === 'yes') {
                if (referralType === 'external') {
                    const referralPayload = {
                        patient_id: selectedPatient.patient_id,
                        is_same_hospital: false,
                        ...referralData
                    };

                    const referralResponse = await fetch(`${BaseUrl}/referrals/create`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify(referralPayload),
                    });

                    if (!referralResponse.ok) {
                        const errorData = await referralResponse.json();
                        throw new Error(errorData.error || 'Failed to create referral');
                    }
                } else {
                    for (const referral of internalReferrals) {
                        const referralPayload = {
                            hospital_id: hospital_id,
                            patient_id: selectedPatient.patient_id,
                            is_same_hospital: true,
                            referring_physician_name: referral.doctor_name,
                            preferred_department: referral.department,
                            reason_for_referral: referral.notes || 'Internal referral',
                            priority: 'routine',
                            emp_id: referral.emp_id
                        };

                        const referralResponse = await fetch(`${BaseUrl}/referrals/create`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify(referralPayload),
                        });

                        if (!referralResponse.ok) {
                            const errorData = await referralResponse.json();
                            throw new Error(errorData.error || `Failed to create referral to ${referral.department}`);
                        }
                    }
                }
            }

            // Step 3: Create insurance if required
            if (insuranceRequired === 'yes') {
                const insuranceResponse = await fetch(`${BaseUrl}/insurance/create`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        patient_id: selectedPatient.patient_id,
                        ...insuranceData
                    }),
                });

                if (!insuranceResponse.ok) {
                    const errorData = await insuranceResponse.json();
                    throw new Error(errorData.error || 'Failed to create insurance record');
                }
            }

            // Updated success message with admission info
            toast({
                title: 'Inpatient Admission Successful',
                description: `Patient has been admitted successfully${checkInData.admission_id ? ' and admission record created' : ''}`,
                status: 'success',
                duration: 5000,
                isClosable: true,
            });

            // Refresh data and close modal
            await fetchCheckedInPatients();
            await fetchOpdCheckIns();
            await fetchPatients();
            onClose();
            setSelectedPatient(null);
            setSearchTerm('');

        } catch (error) {
            console.error('Error during inpatient admission:', error);
            toast({
                title: 'Error',
                description: error.message || 'Failed to complete inpatient admission',
                status: 'error',
                duration: 5000,
                isClosable: true,
            });
        } finally {
            setAdmitting(false);
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'admitted': return 'green';
            case 'discharged': return 'blue';
            case 'transferred': return 'orange';
            default: return 'gray';
        }
    };

    const getAdmissionTime = (checkIn) => {
        if (!checkIn.check_in_time) return 'N/A';
        const date = new Date(checkIn.check_in_time);
        return date.toLocaleString();
    };

    const getPatientFullName = (checkIn) => {
        if (checkIn.patient_first_name && checkIn.patient_last_name) {
            return `${checkIn.patient_first_name} ${checkIn.patient_last_name}`;
        }
        return 'Unknown Patient';
    };

    const availablePatients = patients.filter(patient =>
        !isPatientCheckedIn(patient.patient_id)
    );

    const isFormValid = () => {
        if (referralRequired === 'yes') {
            if (referralType === 'external') {
                if (!referralData.referring_physician_name || !referralData.reason_for_referral) {
                    return false;
                }
            } else {
                if (internalReferrals.length === 0) {
                    return false;
                }
            }
        }

        if (insuranceRequired === 'yes') {
            if (!insuranceData.provider_name || !insuranceData.policy_number) {
                return false;
            }
        }

        return true;
    };

    if (loading) {
        return (
            <Box minH="100vh" bg="white" display="flex" alignItems="center" justifyContent="center">
                <VStack spacing={4}>
                    <Spinner size="xl" color="blue.500" thickness="4px" />
                    <Text color="gray.600" fontSize="lg">Loading patients...</Text>
                </VStack>
            </Box>
        );
    }

    return (
        <Box minH="100vh" bg="gray.50">
            {/* Header */}
            <Box bg="white" borderBottom="1px solid" borderColor="gray.200" py={6}>
                <Container maxW="7xl">
                    <VStack align="start" spacing={2}>
                        <Heading size="xl" color="gray.800">Inpatient Admission</Heading>
                        <Text color="gray.600">Manage inpatient admissions and referral information</Text>
                    </VStack>
                </Container>
            </Box>

            <Container maxW="7xl" py={8}>
                {/* Stats Card */}
                <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200" mb={6}>
                    <CardBody>
                        <Flex justify="space-between" align="center">
                            <SimpleGrid columns={3} spacing={6} width="100%">
                                <VStack align="start" spacing={1}>
                                    <Text fontSize="sm" color="gray.600">Available for Admission</Text>
                                    <Heading size="lg" color="gray.800">{availablePatients.length} Patients</Heading>
                                </VStack>
                                <VStack align="start" spacing={1}>
                                    <Text fontSize="sm" color="gray.600">Currently Admitted</Text>
                                    <Heading size="lg" color="green.600">{checkedInPatients.length} Patients</Heading>
                                </VStack>
                                <VStack align="start" spacing={1}>
                                    <Text fontSize="sm" color="gray.600">Admission Records</Text>
                                    <Heading size="lg" color="purple.600">{checkedInPatients.length} Records</Heading>
                                </VStack>
                            </SimpleGrid>
                        </Flex>
                    </CardBody>
                </Card>

                {/* Tabs for Available and Admitted Patients */}
                <Tabs variant="enclosed" colorScheme="blue">
                    <TabList>
                        <Tab>
                            <HStack spacing={2}>
                                <Icon as={List} size={16} />
                                <Text>Available Patients</Text>
                                {availablePatients.length > 0 && (
                                    <Badge colorScheme="blue" variant="solid" borderRadius="full" fontSize="sm">
                                        {availablePatients.length}
                                    </Badge>
                                )}
                            </HStack>
                        </Tab>
                        <Tab>
                            <HStack spacing={2}>
                                <Icon as={Users} size={16} />
                                <Text>Admitted Patients</Text>
                                {checkedInPatients.length > 0 && (
                                    <Badge colorScheme="green" variant="solid" borderRadius="full" fontSize="sm">
                                        {checkedInPatients.length}
                                    </Badge>
                                )}
                            </HStack>
                        </Tab>
                    </TabList>

                    <TabPanels>
                        {/* Available Patients Tab */}
                        <TabPanel p={0} pt={4}>
                            <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200" mb={6}>
                                <CardBody>
                                    <FormControl>
                                        <FormLabel fontWeight="600" color="gray.700">
                                            Search Patient
                                        </FormLabel>
                                        <InputGroup>
                                            <InputLeftElement pointerEvents="none">
                                                <Icon as={Search} color="gray.400" />
                                            </InputLeftElement>
                                            <Input
                                                placeholder="Search by patient name, ID..."
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                                size="lg"
                                            />
                                        </InputGroup>
                                    </FormControl>
                                </CardBody>
                            </Card>

                            <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200">
                                <CardHeader>
                                    <Heading size="md" color="gray.800">Available Patients</Heading>
                                </CardHeader>
                                <CardBody p={0}>
                                    <Box overflowX="auto">
                                        <Table variant="simple">
                                            <Thead bg="gray.50">
                                                <Tr>
                                                    <Th color="gray.600" fontWeight="600">Patient Info</Th>
                                                    <Th color="gray.600" fontWeight="600">Personal Details</Th>
                                                    <Th color="gray.600" fontWeight="600">Contact Info</Th>
                                                    <Th color="gray.600" fontWeight="600">Status</Th>
                                                    <Th color="gray.600" fontWeight="600">Action</Th>
                                                </Tr>
                                            </Thead>
                                            <Tbody>
                                                {filteredPatients
                                                    .filter(patient => !isPatientCheckedIn(patient.patient_id))
                                                    .map((patient) => (
                                                        <Tr key={patient.patient_id} _hover={{ bg: 'gray.50' }}>
                                                            <Td>
                                                                <HStack spacing={3}>
                                                                    <Avatar
                                                                        size="sm"
                                                                        name={`${patient.first_name} ${patient.last_name}`}
                                                                        src={getAvatarUrl(patient.photo_url, `${patient.first_name} ${patient.last_name}`)}
                                                                        bg="blue.500"
                                                                    />
                                                                    <Box>
                                                                        <Text fontWeight="500" color="gray.800">
                                                                            {patient.first_name} {patient.last_name}
                                                                        </Text>
                                                                        <Text fontSize="sm" color="gray.600">
                                                                            ID: {patient.patient_id}
                                                                        </Text>
                                                                    </Box>
                                                                </HStack>
                                                            </Td>
                                                            <Td>
                                                                <VStack align="start" spacing={1}>
                                                                    <Text fontSize="sm">
                                                                        <strong>DOB:</strong> {patient.date_of_birth ? new Date(patient.date_of_birth).toLocaleDateString() : 'N/A'}
                                                                    </Text>
                                                                    <Text fontSize="sm">
                                                                        <strong>Gender:</strong> {patient.gender || 'N/A'}
                                                                    </Text>
                                                                    <Text fontSize="sm">
                                                                        <strong>Blood Group:</strong> {patient.blood_group || 'N/A'}
                                                                    </Text>
                                                                </VStack>
                                                            </Td>
                                                            <Td>
                                                                <VStack align="start" spacing={1}>
                                                                    <Text fontSize="sm">
                                                                        <strong>Phone:</strong> {patient.phone_number || 'N/A'}
                                                                    </Text>
                                                                    <Text fontSize="sm">
                                                                        <strong>Email:</strong> {patient.email_id || 'N/A'}
                                                                    </Text>
                                                                </VStack>
                                                            </Td>
                                                            <Td>
                                                                <Badge
                                                                    colorScheme="green"
                                                                    variant="subtle"
                                                                    fontSize="sm"
                                                                    px={2}
                                                                    py={1}
                                                                >
                                                                    Available
                                                                </Badge>
                                                            </Td>
                                                            <Td>
                                                                <Button
                                                                    colorScheme="blue"
                                                                    leftIcon={<Plus size={16} />}
                                                                    onClick={() => handleAdmitPatient(patient)}
                                                                >
                                                                    Admit
                                                                </Button>
                                                            </Td>
                                                        </Tr>
                                                    ))}
                                            </Tbody>
                                        </Table>

                                        {availablePatients.length === 0 && (
                                            <Box py={12} textAlign="center">
                                                <Icon as={CheckCircle} size={48} color="gray.300" mb={4} />
                                                <Text color="gray.500" fontSize="lg">No patients available for admission</Text>
                                                <Text color="gray.400" fontSize="sm">All patients are currently admitted</Text>
                                            </Box>
                                        )}
                                    </Box>
                                </CardBody>
                            </Card>
                        </TabPanel>

                        {/* Admitted Patients Tab */}
                        <TabPanel p={0} pt={4}>
                            <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200">
                                <CardHeader>
                                    <Heading size="md" color="gray.800">Admitted Patients</Heading>
                                </CardHeader>
                                <CardBody p={0}>
                                    <Box overflowX="auto">
                                        {checkInLoading ? (
                                            <Box py={12} textAlign="center">
                                                <Spinner size="lg" color="blue.500" thickness="3px" mb={4} />
                                                <Text color="gray.600" fontSize="lg">Loading admitted patients...</Text>
                                            </Box>
                                        ) : (
                                            <>
                                                <Table variant="simple">
                                                    <Thead bg="gray.50">
                                                        <Tr>
                                                            <Th color="gray.600" fontWeight="600">Patient Info</Th>
                                                            <Th color="gray.600" fontWeight="600">Admission Details</Th>
                                                            <Th color="gray.600" fontWeight="600">Admission Time</Th>
                                                            <Th color="gray.600" fontWeight="600">Admission Notes</Th>
                                                            <Th color="gray.600" fontWeight="600">Case Sheet ID</Th>
                                                            <Th color="gray.600" fontWeight="600">Admission ID</Th>
                                                            <Th color="gray.600" fontWeight="600">Status</Th>
                                                        </Tr>
                                                    </Thead>
                                                    <Tbody>
                                                        {checkedInPatients.map((checkIn) => (
                                                            <Tr key={checkIn.check_in_id} _hover={{ bg: 'gray.50' }}>
                                                                <Td>
                                                                    <HStack spacing={3}>
                                                                        <Avatar
                                                                            size="sm"
                                                                            name={getPatientFullName(checkIn)}
                                                                            bg="blue.500"
                                                                        />
                                                                        <Box>
                                                                            <Text fontWeight="500" color="gray.800">
                                                                                {getPatientFullName(checkIn)}
                                                                            </Text>
                                                                            <Text fontSize="sm" color="gray.600">
                                                                                ID: {checkIn.patient_id}
                                                                            </Text>
                                                                        </Box>
                                                                    </HStack>
                                                                </Td>
                                                                <Td>
                                                                    <VStack align="start" spacing={1}>
                                                                        <Text fontSize="sm">
                                                                            <strong>Check-in ID:</strong> #{checkIn.check_in_id}
                                                                        </Text>
                                                                    </VStack>
                                                                </Td>
                                                                <Td>
                                                                    <VStack align="start" spacing={1}>
                                                                        <Text fontSize="sm" fontWeight="500">
                                                                            {getAdmissionTime(checkIn)}
                                                                        </Text>
                                                                    </VStack>
                                                                </Td>
                                                                <Td>
                                                                    <Text fontSize="sm" maxW="200px" noOfLines={2}>
                                                                        {checkIn.notes || 'No notes provided'}
                                                                    </Text>
                                                                </Td>
                                                                <Td>
                                                                    <Badge colorScheme="purple" variant="subtle">
                                                                        #{checkIn.case_sheet_id || checkIn.casesheet_id}
                                                                    </Badge>
                                                                </Td>
                                                                <Td>
                                                                    <Badge colorScheme="orange" variant="subtle">
                                                                        #{checkIn.admission_id || 'N/A'}
                                                                    </Badge>
                                                                </Td>
                                                                <Td>
                                                                    <Badge
                                                                        colorScheme="green"
                                                                        variant="subtle"
                                                                        fontSize="sm"
                                                                        px={2}
                                                                        py={1}
                                                                    >
                                                                        Admitted
                                                                    </Badge>
                                                                </Td>
                                                            </Tr>
                                                        ))}
                                                    </Tbody>
                                                </Table>

                                                {checkedInPatients.length === 0 && (
                                                    <Box py={12} textAlign="center">
                                                        <Icon as={Users} size={48} color="gray.300" mb={4} />
                                                        <Text color="gray.500" fontSize="lg">No admitted patients</Text>
                                                        <Text color="gray.400" fontSize="sm">Patients will appear here after admission</Text>
                                                    </Box>
                                                )}
                                            </>
                                        )}
                                    </Box>
                                </CardBody>
                            </Card>
                        </TabPanel>
                    </TabPanels>
                </Tabs>

                {/* Admission Modal */}
                <Modal isOpen={isOpen} onClose={onClose} size="4xl">
                    <ModalOverlay />
                    <ModalContent>
                        <ModalHeader borderBottom="1px solid" borderColor="gray.200">
                            <Heading size="md">Inpatient Admission</Heading>
                        </ModalHeader>
                        <ModalCloseButton />
                        <ModalBody py={6} maxH="70vh" overflowY="auto">
                            {selectedPatient && (
                                <VStack spacing={6} align="stretch">
                                    {/* Patient Information */}
                                    <Card bg="blue.50" border="1px solid" borderColor="blue.200">
                                        <CardBody>
                                            <HStack spacing={4}>
                                                <Avatar
                                                    size="xl"
                                                    name={`${selectedPatient.first_name} ${selectedPatient.last_name}`}
                                                    src={getAvatarUrl(selectedPatient.photo_url, `${selectedPatient.first_name} ${selectedPatient.last_name}`)}
                                                    bg="blue.500"
                                                />
                                                <Box flex={1}>
                                                    <Heading size="md" color="blue.800" mb={2}>
                                                        {selectedPatient.first_name} {selectedPatient.last_name}
                                                    </Heading>
                                                    <SimpleGrid columns={2} spacing={4}>
                                                        <Box>
                                                            <Text fontSize="sm" color="blue.600" fontWeight="medium">Patient ID</Text>
                                                            <Text color="blue.800">#{selectedPatient.patient_id}</Text>
                                                        </Box>
                                                        <Box>
                                                            <Text fontSize="sm" color="blue.600" fontWeight="medium">Date of Birth</Text>
                                                            <Text color="blue.800">
                                                                {selectedPatient.date_of_birth ? new Date(selectedPatient.date_of_birth).toLocaleDateString() : 'N/A'}
                                                            </Text>
                                                        </Box>
                                                        <Box>
                                                            <Text fontSize="sm" color="blue.600" fontWeight="medium">Gender</Text>
                                                            <Text color="blue.800">{selectedPatient.gender || 'N/A'}</Text>
                                                        </Box>
                                                        <Box>
                                                            <Text fontSize="sm" color="blue.600" fontWeight="medium">Blood Group</Text>
                                                            <Text color="blue.800">{selectedPatient.blood_group || 'N/A'}</Text>
                                                        </Box>
                                                    </SimpleGrid>
                                                </Box>
                                            </HStack>
                                        </CardBody>
                                    </Card>

                                    <Divider />

                                    {/* Referral Section */}
                                    <Box>
                                        <FormControl>
                                            <FormLabel fontWeight="600" color="gray.700">
                                                <HStack spacing={2}>
                                                    <Icon as={FileText} color="blue.500" />
                                                    <Text>Do you have any referrals?</Text>
                                                </HStack>
                                            </FormLabel>
                                            <RadioGroup value={referralRequired} onChange={setReferralRequired}>
                                                <Stack direction="row" spacing={4}>
                                                    <Radio value="no">No</Radio>
                                                    <Radio value="yes">Yes</Radio>
                                                </Stack>
                                            </RadioGroup>
                                        </FormControl>

                                        {referralRequired === 'yes' && (
                                            <Box
                                                mt={4}
                                                p={4}
                                                border="2px solid"
                                                borderColor="blue.200"
                                                borderRadius="md"
                                                bg="blue.50"
                                            >
                                                <HStack spacing={2} mb={4}>
                                                    <Icon as={FileText} color="blue.500" />
                                                    <Text fontWeight="600" color="blue.700">Referral Information</Text>
                                                </HStack>

                                                <FormControl mb={4}>
                                                    <FormLabel fontSize="sm" fontWeight="600">Referral Type</FormLabel>
                                                    <RadioGroup value={referralType} onChange={handleReferralTypeChange}>
                                                        <Stack direction="row" spacing={4}>
                                                            <Radio value="external">External Hospital</Radio>
                                                            <Radio value="internal">Same Hospital</Radio>
                                                        </Stack>
                                                    </RadioGroup>
                                                </FormControl>

                                                {referralType === 'external' && (
                                                    <SimpleGrid columns={2} spacing={4}>
                                                        <FormControl isRequired>
                                                            <FormLabel fontSize="sm">Referring Physician Name</FormLabel>
                                                            <Input
                                                                value={referralData.referring_physician_name}
                                                                onChange={(e) => setReferralData(prev => ({
                                                                    ...prev,
                                                                    referring_physician_name: e.target.value
                                                                }))}
                                                                placeholder="Doctor name"
                                                                bg="white"
                                                            />
                                                        </FormControl>

                                                        <FormControl>
                                                            <FormLabel fontSize="sm">Hospital/Clinic Name</FormLabel>
                                                            <Input
                                                                value={referralData.referring_hospital_name}
                                                                onChange={(e) => setReferralData(prev => ({
                                                                    ...prev,
                                                                    referring_hospital_name: e.target.value
                                                                }))}
                                                                placeholder="City General Hospital"
                                                                bg="white"
                                                            />
                                                        </FormControl>

                                                        <FormControl isRequired>
                                                            <FormLabel fontSize="sm">Physician Phone Number</FormLabel>
                                                            <Input
                                                                value={referralData.physician_phone_number}
                                                                onChange={(e) => setReferralData(prev => ({
                                                                    ...prev,
                                                                    physician_phone_number: e.target.value
                                                                }))}
                                                                placeholder="+1 (555) 123-4567"
                                                                bg="white"
                                                            />
                                                        </FormControl>

                                                        <FormControl>
                                                            <FormLabel fontSize="sm">Physician Email</FormLabel>
                                                            <Input
                                                                value={referralData.physician_email}
                                                                onChange={(e) => setReferralData(prev => ({
                                                                    ...prev,
                                                                    physician_email: e.target.value
                                                                }))}
                                                                placeholder="doctor@hospital.com"
                                                                bg="white"
                                                            />
                                                        </FormControl>

                                                        <FormControl isRequired>
                                                            <FormLabel fontSize="sm">Preferred Department</FormLabel>
                                                            <Select
                                                                value={referralData.preferred_department}
                                                                onChange={(e) => handleDepartmentChange(e.target.value)}
                                                                bg="white"
                                                                placeholder="Select department"
                                                            >
                                                                {departmentsLoading ? (
                                                                    <option>Loading departments...</option>
                                                                ) : (
                                                                    departments
                                                                        .filter(dept => dept.is_active)
                                                                        .map(dept => (
                                                                            <option key={dept.dept_id} value={dept.department}>
                                                                                {dept.department}
                                                                            </option>
                                                                        ))
                                                                )}
                                                            </Select>
                                                        </FormControl>

                                                        <FormControl>
                                                            <FormLabel fontSize="sm">Priority</FormLabel>
                                                            <Select
                                                                value={referralData.priority}
                                                                onChange={(e) => setReferralData(prev => ({
                                                                    ...prev,
                                                                    priority: e.target.value
                                                                }))}
                                                                bg="white"
                                                            >
                                                                <option value="routine">Routine</option>
                                                                <option value="urgent">Urgent</option>
                                                                <option value="emergency">Emergency</option>
                                                            </Select>
                                                        </FormControl>

                                                        <FormControl gridColumn="1 / -1" isRequired>
                                                            <FormLabel fontSize="sm">Reason for Referral</FormLabel>
                                                            <Textarea
                                                                value={referralData.reason_for_referral}
                                                                onChange={(e) => setReferralData(prev => ({
                                                                    ...prev,
                                                                    reason_for_referral: e.target.value
                                                                }))}
                                                                placeholder="Please describe the reason for referral..."
                                                                rows={3}
                                                                bg="white"
                                                            />
                                                        </FormControl>

                                                        <FormControl gridColumn="1 / -1">
                                                            <FormLabel fontSize="sm">Additional Notes</FormLabel>
                                                            <Textarea
                                                                value={referralData.additional_notes}
                                                                onChange={(e) => setReferralData(prev => ({
                                                                    ...prev,
                                                                    additional_notes: e.target.value
                                                                }))}
                                                                placeholder="Any additional information or notes..."
                                                                rows={2}
                                                                bg="white"
                                                            />
                                                        </FormControl>
                                                    </SimpleGrid>
                                                )}

                                                {referralType === 'internal' && (
                                                    <VStack spacing={4} align="stretch">
                                                        <Box p={4} bg="white" borderRadius="md" border="1px solid" borderColor="gray.200">
                                                            <Text fontWeight="600" mb={3} color="gray.700">Add Internal Referral</Text>
                                                            <SimpleGrid columns={2} spacing={4}>
                                                                <FormControl isRequired>
                                                                    <FormLabel fontSize="sm">Department</FormLabel>
                                                                    <Select
                                                                        value={currentInternalReferral.department}
                                                                        onChange={(e) => handleInternalDepartmentChange(e.target.value)}
                                                                        bg="white"
                                                                        placeholder="Select department"
                                                                    >
                                                                        {departmentsLoading ? (
                                                                            <option>Loading departments...</option>
                                                                        ) : (
                                                                            departments
                                                                                .filter(dept => dept.is_active)
                                                                                .map(dept => (
                                                                                    <option key={dept.dept_id} value={dept.department}>
                                                                                        {dept.department}
                                                                                    </option>
                                                                                ))
                                                                        )}
                                                                    </Select>
                                                                </FormControl>

                                                                <FormControl isRequired>
                                                                    <FormLabel fontSize="sm">Doctor</FormLabel>
                                                                    <Select
                                                                        value={currentInternalReferral.emp_id}
                                                                        onChange={(e) => {
                                                                            const selectedDoctor = doctors.find(doc => doc.employee_id.toString() === e.target.value);
                                                                            handleDoctorSelect(e.target.value, `Dr. ${selectedDoctor?.first_name} ${selectedDoctor?.last_name}`);
                                                                        }}
                                                                        bg="white"
                                                                        placeholder="Select doctor"
                                                                        isDisabled={!currentInternalReferral.department}
                                                                    >
                                                                        {doctorsLoading ? (
                                                                            <option>Loading doctors...</option>
                                                                        ) : (
                                                                            doctors.map(doctor => (
                                                                                <option key={doctor.employee_id} value={doctor.employee_id}>
                                                                                    Dr. {doctor.first_name} {doctor.last_name} - {doctor.specialization}
                                                                                </option>
                                                                            ))
                                                                        )}
                                                                    </Select>
                                                                </FormControl>

                                                                <FormControl gridColumn="1 / -1">
                                                                    <FormLabel fontSize="sm">Referral Notes</FormLabel>
                                                                    <Textarea
                                                                        value={currentInternalReferral.notes}
                                                                        onChange={(e) => setCurrentInternalReferral(prev => ({
                                                                            ...prev,
                                                                            notes: e.target.value
                                                                        }))}
                                                                        placeholder="Notes for this referral..."
                                                                        rows={2}
                                                                        bg="white"
                                                                    />
                                                                </FormControl>
                                                            </SimpleGrid>

                                                            <Button
                                                                mt={3}
                                                                colorScheme="blue"
                                                                size="sm"
                                                                onClick={addInternalReferral}
                                                                isDisabled={!currentInternalReferral.department || !currentInternalReferral.emp_id}
                                                            >
                                                                Add Referral
                                                            </Button>
                                                        </Box>

                                                        {internalReferrals.length > 0 && (
                                                            <Box>
                                                                <Text fontWeight="600" mb={2} color="gray.700">
                                                                    Added Referrals ({internalReferrals.length})
                                                                </Text>
                                                                <Wrap spacing={3}>
                                                                    {internalReferrals.map((referral) => (
                                                                        <WrapItem key={referral.id}>
                                                                            <Badge
                                                                                colorScheme="green"
                                                                                variant="subtle"
                                                                                fontSize="sm"
                                                                                px={3}
                                                                                py={2}
                                                                                borderRadius="md"
                                                                            >
                                                                                <HStack spacing={2}>
                                                                                    <Box>
                                                                                        <Text fontWeight="600">{referral.department}</Text>
                                                                                        <Text fontSize="sm">{referral.doctor_name}</Text>
                                                                                    </Box>
                                                                                    <CloseButton
                                                                                        size="sm"
                                                                                        onClick={() => removeInternalReferral(referral.id)}
                                                                                    />
                                                                                </HStack>
                                                                            </Badge>
                                                                        </WrapItem>
                                                                    ))}
                                                                </Wrap>
                                                            </Box>
                                                        )}
                                                    </VStack>
                                                )}

                                                {referralType === 'internal' && (
                                                    <Alert status="info" borderRadius="md" mt={4}>
                                                        <AlertIcon />
                                                        <Box>
                                                            <AlertTitle>Internal Referral</AlertTitle>
                                                            <AlertDescription>
                                                                You can add multiple internal referrals to different departments and doctors within the same hospital.
                                                            </AlertDescription>
                                                        </Box>
                                                    </Alert>
                                                )}
                                            </Box>
                                        )}
                                    </Box>

                                    <Divider />

                                    {/* Insurance Section */}
                                    <Box>
                                        <FormControl>
                                            <FormLabel fontWeight="600" color="gray.700">
                                                <HStack spacing={2}>
                                                    <Icon as={Shield} color="green.500" />
                                                    <Text>Do you have insurance?</Text>
                                                </HStack>
                                            </FormLabel>
                                            <RadioGroup value={insuranceRequired} onChange={setInsuranceRequired}>
                                                <Stack direction="row" spacing={4}>
                                                    <Radio value="no">No</Radio>
                                                    <Radio value="yes">Yes</Radio>
                                                </Stack>
                                            </RadioGroup>
                                        </FormControl>

                                        {insuranceRequired === 'yes' && (
                                            <Box
                                                mt={4}
                                                p={4}
                                                border="2px solid"
                                                borderColor="green.200"
                                                borderRadius="md"
                                                bg="green.50"
                                            >
                                                <Heading size="sm" color="green.800" mb={4}>
                                                    Insurance Information
                                                </Heading>
                                                <SimpleGrid columns={2} spacing={4}>
                                                    <FormControl isRequired>
                                                        <FormLabel fontSize="sm">Insurance Provider</FormLabel>
                                                        <Input
                                                            value={insuranceData.provider_name}
                                                            onChange={(e) => setInsuranceData(prev => ({
                                                                ...prev,
                                                                provider_name: e.target.value
                                                            }))}
                                                            placeholder="ABC Insurance Company"
                                                            bg="white"
                                                        />
                                                    </FormControl>

                                                    <FormControl isRequired>
                                                        <FormLabel fontSize="sm">Policy Number</FormLabel>
                                                        <Input
                                                            value={insuranceData.policy_number}
                                                            onChange={(e) => setInsuranceData(prev => ({
                                                                ...prev,
                                                                policy_number: e.target.value
                                                            }))}
                                                            placeholder="Policy number"
                                                            bg="white"
                                                        />
                                                    </FormControl>

                                                    <FormControl>
                                                        <FormLabel fontSize="sm">Coverage Details</FormLabel>
                                                        <Textarea
                                                            value={insuranceData.coverage_details}
                                                            onChange={(e) => setInsuranceData(prev => ({
                                                                ...prev,
                                                                coverage_details: e.target.value
                                                            }))}
                                                            placeholder="Describe coverage details..."
                                                            rows={2}
                                                            bg="white"
                                                        />
                                                    </FormControl>

                                                    <FormControl>
                                                        <FormLabel fontSize="sm">Valid From</FormLabel>
                                                        <Input
                                                            type="date"
                                                            value={insuranceData.valid_from}
                                                            onChange={(e) => setInsuranceData(prev => ({
                                                                ...prev,
                                                                valid_from: e.target.value
                                                            }))}
                                                            bg="white"
                                                        />
                                                    </FormControl>

                                                    <FormControl>
                                                        <FormLabel fontSize="sm">Valid To</FormLabel>
                                                        <Input
                                                            type="date"
                                                            value={insuranceData.valid_to}
                                                            onChange={(e) => setInsuranceData(prev => ({
                                                                ...prev,
                                                                valid_to: e.target.value
                                                            }))}
                                                            bg="white"
                                                        />
                                                    </FormControl>
                                                </SimpleGrid>
                                            </Box>
                                        )}
                                    </Box>

                                    <Divider />

                                    {/* Admission Notes */}
                                    <FormControl>
                                        <FormLabel fontWeight="600" color="gray.700">
                                            Admission Notes
                                        </FormLabel>
                                        <Textarea
                                            value={admissionNotes}
                                            onChange={(e) => setAdmissionNotes(e.target.value)}
                                            placeholder="Enter admission notes, reason for admission, initial observations..."
                                            rows={4}
                                            bg="white"
                                        />
                                    </FormControl>

                                    {/* Summary Alert */}
                                    <Alert status="info" borderRadius="md">
                                        <AlertIcon />
                                        <Box>
                                            <AlertTitle>Admission Summary</AlertTitle>
                                            <AlertDescription>
                                                Patient will be admitted as inpatient with {referralRequired === 'yes' ? 'referral' : 'no referral'} and {insuranceRequired === 'yes' ? 'insurance' : 'no insurance'} documentation. An admission record will be automatically created.
                                            </AlertDescription>
                                        </Box>
                                    </Alert>
                                </VStack>
                            )}
                        </ModalBody>
                        <ModalFooter borderTop="1px solid" borderColor="gray.200">
                            <Button variant="outline" mr={3} onClick={onClose}>
                                Cancel
                            </Button>
                            <Button
                                colorScheme="green"
                                onClick={handleAdmissionSubmit}
                                isLoading={admitting}
                                loadingText="Admitting Patient..."
                                leftIcon={<CheckCircle size={16} />}
                                isDisabled={!isFormValid()}
                                size="lg"
                            >
                                Complete Admission
                            </Button>
                        </ModalFooter>
                    </ModalContent>
                </Modal>
            </Container>
        </Box>
    );
};

export default InPatientCheckInPage;