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
    Select,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    Spinner,
    useToast,
    Divider,
    SimpleGrid,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    NumberInput,
    NumberInputField,
    NumberInputStepper,
    NumberIncrementStepper,
    NumberDecrementStepper,
    InputGroup,
    InputLeftElement,
} from '@chakra-ui/react';
import {
    Search,
    User,
    Stethoscope,
    Calendar,
    Clock,
    Edit,
    Save,
    X,
    FileText,
    Users,
    Heart,
    Thermometer,
    Activity,
    Eye,
    AlertTriangle,
    Bed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const BaseUrl = import.meta.env.VITE_API_URL;

const InpatientCasesheetsPage = () => {
    const { user, employeeId } = useAuth();
    const hospitalId = user?.hospital_id;
    const navigate = useNavigate();
    const [casesheets, setCasesheets] = useState([]);
    const [filteredCasesheets, setFilteredCasesheets] = useState([]);
    const [selectedCasesheet, setSelectedCasesheet] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [departments, setDepartments] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');

    const { isOpen, onOpen, onClose } = useDisclosure();
    const toast = useToast();

    // ESI Severity Levels with descriptions
    const esiLevels = [
        {
            level: 'ESI 1',
            name: 'Critical',
            description: 'Resuscitation required immediately',
            time: 'Immediate',
            color: 'red'
        },
        {
            level: 'ESI 2',
            name: 'Emergent',
            description: 'Needs to be seen within 15 minutes',
            time: 'Within 15 minutes',
            color: 'orange'
        },
        {
            level: 'ESI 3',
            name: 'Urgent',
            description: 'Can wait up to 30-60 minutes',
            time: '30-60 minutes',
            color: 'yellow'
        },
        {
            level: 'ESI 4',
            name: 'Less Urgent',
            description: 'Can wait longer, may be sent to fast-track',
            time: '1-2 hours',
            color: 'blue'
        },
        {
            level: 'ESI 5',
            name: 'Non-urgent',
            description: 'Can wait for extended period',
            time: '2+ hours',
            color: 'green'
        }
    ];

    useEffect(() => {
        fetchInpatientCasesheets();
        fetchDepartments();
        fetchEmployees();
    }, []);

    useEffect(() => {
        if (searchTerm.trim() === '') {
            setFilteredCasesheets(casesheets);
        } else {
            const filtered = casesheets.filter(casesheet =>
                casesheet.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                casesheet.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                casesheet.patient_id?.toString().includes(searchTerm) ||
                casesheet.chief_complaint?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                `${casesheet.first_name} ${casesheet.last_name}`.toLowerCase().includes(searchTerm.toLowerCase())
            );
            setFilteredCasesheets(filtered);
        }
    }, [searchTerm, casesheets]);

    const fetchInpatientCasesheets = async () => {
        try {
            setLoading(true);
            const response = await fetch(`${BaseUrl}/casesheets/inpatients?hospital_id=${hospitalId}`);

            if (!response.ok) {
                throw new Error('Failed to fetch inpatient casesheets');
            }

            const data = await response.json();

            if (data.success && data.data) {
                setCasesheets(data.data);
                setFilteredCasesheets(data.data);
            }
        } catch (error) {
            console.error('Error fetching inpatient casesheets:', error);
            toast({
                title: 'Error',
                description: 'Failed to load inpatient casesheets',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    const fetchDepartments = async () => {
        try {
            const response = await fetch(`${BaseUrl}/departments?hospital_id=${hospitalId}`);
            if (response.ok) {
                const data = await response.json();
                if (data.departments) {
                    setDepartments(data.departments.filter(dept => dept.is_active));
                }
            }
        } catch (error) {
            console.error('Error fetching departments:', error);
        }
    };

    const fetchEmployees = async () => {
        try {
            const response = await fetch(`${BaseUrl}/employees`);
            if (response.ok) {
                const data = await response.json();
                if (data.employees) {
                    setEmployees(data.employees);
                }
            }
        } catch (error) {
            console.error('Error fetching employees:', error);
        }
    };

    const fetchDoctorsByDepartment = async (department) => {
        try {
            const response = await fetch(`${BaseUrl}/employees/doctors/all?hospital_id=${hospitalId}`);
            if (response.ok) {
                const data = await response.json();
                if (data.doctors) {
                    const filteredDoctors = data.doctors.filter(doctor =>
                        doctor.department === department
                    );
                    setDoctors(filteredDoctors);
                }
            }
        } catch (error) {
            console.error('Error fetching doctors:', error);
        }
    };

    const handleEditCasesheet = (casesheet) => {
        const casesheetCopy = JSON.parse(JSON.stringify(casesheet));
        
        if (!casesheetCopy.nursing_notes) {
            casesheetCopy.nursing_notes = {
                attended_nurse_id: employeeId || '',
                attended_nurse_name: user ? `${user.first_name} ${user.last_name}` : '',
                severity_level: 'ESI 3',
                preferred_department: '',
                preferred_doctors: [],
                vital_signs: {
                    temperature: 0,
                    blood_pressure: '',
                    heart_rate: 0,
                    respiratory_rate: 0,
                    oxygen_saturation: 0
                },
                additional_notes: ''
            };
        } else {
            if ((!casesheetCopy.nursing_notes.attended_nurse_id || !casesheetCopy.nursing_notes.attended_nurse_name) && user) {
                casesheetCopy.nursing_notes.attended_nurse_id = employeeId;
                casesheetCopy.nursing_notes.attended_nurse_name = `${user.first_name} ${user.last_name}`;
            }
        }
        
        setSelectedCasesheet(casesheetCopy);
        onOpen();
    };

    const handleAllocateBed = (casesheet) => {
        navigate('/bed-allocation', { 
            state: { 
                patientId: casesheet.patient_id,
                patientName: `${casesheet.first_name} ${casesheet.last_name}`,
                casesheetId: casesheet.casesheet_id,
                checkInId: casesheet.check_in_id
            }
        });
    };

    const handleSaveCasesheet = async () => {
        try {
            // Validate required Medical Information fields
            const missingFields = [];
            
            if (!selectedCasesheet.chief_complaint?.trim()) {
                missingFields.push('Chief Complaint');
            }
            if (!selectedCasesheet.history_of_present_illness?.trim()) {
                missingFields.push('History of Present Illness');
            }
            if (!selectedCasesheet.past_medical_history?.trim()) {
                missingFields.push('Past Medical History');
            }
            if (!selectedCasesheet.medications?.trim()) {
                missingFields.push('Medications');
            }
            if (!selectedCasesheet.allergies?.trim()) {
                missingFields.push('Allergies');
            }

            // Validate required Vital Signs fields
            const vitalSigns = selectedCasesheet.nursing_notes?.vital_signs;
            if (!vitalSigns?.temperature || vitalSigns.temperature === 0) {
                missingFields.push('Temperature');
            }
            if (!vitalSigns?.blood_pressure?.trim()) {
                missingFields.push('Blood Pressure');
            }
            if (!vitalSigns?.heart_rate || vitalSigns.heart_rate === 0) {
                missingFields.push('Heart Rate');
            }
            if (!vitalSigns?.respiratory_rate || vitalSigns.respiratory_rate === 0) {
                missingFields.push('Respiratory Rate');
            }
            if (!vitalSigns?.oxygen_saturation || vitalSigns.oxygen_saturation === 0) {
                missingFields.push('Oxygen Saturation');
            }

            // If there are missing fields, show warning and return
            if (missingFields.length > 0) {
                toast({
                    title: 'Required Fields Missing',
                    description: `Please fill in the following required fields: ${missingFields.join(', ')}`,
                    status: 'warning',
                    duration: 5000,
                    isClosable: true,
                });
                return;
            }

            setSaving(true);

            const updateData = {
                chief_complaint: selectedCasesheet.chief_complaint,
                history_of_present_illness: selectedCasesheet.history_of_present_illness,
                past_medical_history: selectedCasesheet.past_medical_history,
                medications: selectedCasesheet.medications,
                allergies: selectedCasesheet.allergies,
                nursing_notes: selectedCasesheet.nursing_notes
            };

            const response = await fetch(`${BaseUrl}/casesheets/${selectedCasesheet.casesheet_id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(updateData),
            });

            if (!response.ok) {
                throw new Error('Failed to update casesheet');
            }

            const data = await response.json();

            toast({
                title: 'Success',
                description: 'Casesheet updated successfully',
                status: 'success',
                duration: 3000,
                isClosable: true,
            });

            await fetchInpatientCasesheets();
            onClose();
            setSelectedCasesheet(null);

        } catch (error) {
            console.error('Error updating casesheet:', error);
            toast({
                title: 'Error',
                description: 'Failed to update casesheet',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setSaving(false);
        }
    };

    const updateNursingNotesField = (field, value) => {
        setSelectedCasesheet(prev => ({
            ...prev,
            nursing_notes: {
                ...prev.nursing_notes,
                [field]: value
            }
        }));
    };

    const updateVitalSigns = (field, value) => {
        setSelectedCasesheet(prev => ({
            ...prev,
            nursing_notes: {
                ...prev.nursing_notes,
                vital_signs: {
                    ...prev.nursing_notes.vital_signs,
                    [field]: value
                }
            }
        }));
    };

    const addPreferredDoctor = (doctor) => {
        if (!selectedCasesheet.nursing_notes.preferred_doctors.find(d => d.doctor_id === doctor.employee_id)) {
            setSelectedCasesheet(prev => ({
                ...prev,
                nursing_notes: {
                    ...prev.nursing_notes,
                    preferred_doctors: [
                        ...prev.nursing_notes.preferred_doctors,
                        {
                            doctor_id: doctor.employee_id,
                            doctor_name: `Dr. ${doctor.first_name} ${doctor.last_name}`,
                            department: doctor.department,
                            specialization: doctor.specialization
                        }
                    ]
                }
            }));
        }
    };

    const removePreferredDoctor = (doctorId) => {
        setSelectedCasesheet(prev => ({
            ...prev,
            nursing_notes: {
                ...prev.nursing_notes,
                preferred_doctors: prev.nursing_notes.preferred_doctors.filter(d => d.doctor_id !== doctorId)
            }
        }));
    };

    const handleDepartmentChange = async (department) => {
        updateNursingNotesField('preferred_department', department);
        await fetchDoctorsByDepartment(department);
    };

    const getSeverityColor = (severityLevel) => {
        const esiLevel = esiLevels.find(level => level.level === severityLevel);
        return esiLevel ? esiLevel.color : 'gray';
    };

    const getSeverityDescription = (severityLevel) => {
        const esiLevel = esiLevels.find(level => level.level === severityLevel);
        return esiLevel ? esiLevel.description : 'Not specified';
    };

    const getAvatarUrl = (photoUrl, name) => {
        if (photoUrl && !photoUrl.includes('null')) {
            return `${API_ORIGIN}${photoUrl}`;
        }
        return null;
    };

    if (loading) {
        return (
            <Box minH="100vh" bg="white" display="flex" alignItems="center" justifyContent="center">
                <VStack spacing={4}>
                    <Spinner size="xl" color="blue.500" thickness="4px" />
                    <Text color="gray.600" fontSize="lg">Loading inpatient casesheets...</Text>
                </VStack>
            </Box>
        );
    }

    return (
        <Box minH="100vh" bg="gray.50">
            <Box bg="white" borderBottom="1px solid" borderColor="gray.200" py={6}>
                <Container maxW="7xl">
                    <VStack align="start" spacing={2}>
                        <Heading size="xl" color="gray.800">Inpatient Casesheets</Heading>
                        <Text color="gray.600">Manage and update inpatient medical records</Text>
                        {user && (
                            <Badge colorScheme="blue" variant="subtle">
                                Logged in as: {user.first_name} {user.last_name} ({user.designation})
                                {employeeId && ` - ID: ${employeeId}`}
                            </Badge>
                        )}
                    </VStack>
                </Container>
            </Box>

            <Container maxW="7xl" py={8}>
                <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200" mb={6}>
                    <CardBody>
                        <Flex justify="space-between" align="center">
                            <VStack align="start" spacing={1} flex={1}>
                                <Text fontSize="sm" color="gray.600">Total Inpatient Casesheets</Text>
                                <Heading size="lg" color="gray.800">{casesheets.length} Records</Heading>
                            </VStack>
                            
                            <FormControl maxW="400px">
                                <InputGroup>
                                    <InputLeftElement pointerEvents="none">
                                        <Icon as={Search} color="gray.400" />
                                    </InputLeftElement>
                                    <Input
                                        placeholder="Search by patient name, chief complaint..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        size="lg"
                                    />
                                </InputGroup>
                            </FormControl>
                        </Flex>
                    </CardBody>
                </Card>

                <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200">
                    <CardHeader>
                        <Heading size="md" color="gray.800">Inpatient Casesheets</Heading>
                    </CardHeader>
                    <CardBody p={0}>
                        <Box overflowX="auto">
                            <Table variant="simple">
                                <Thead bg="gray.50">
                                    <Tr>
                                        <Th color="gray.600" fontWeight="600">Patient Info</Th>
                                        <Th color="gray.600" fontWeight="600">Chief Complaint</Th>
                                        <Th color="gray.600" fontWeight="600">Medical Details</Th>
                                        <Th color="gray.600" fontWeight="600">Nursing Notes</Th>
                                        <Th color="gray.600" fontWeight="600">Admission Date</Th>
                                        <Th color="gray.600" fontWeight="600">Actions</Th>
                                    </Tr>
                                </Thead>
                                <Tbody>
                                    {filteredCasesheets.map((casesheet) => (
                                        <Tr key={casesheet.casesheet_id} _hover={{ bg: 'gray.50' }}>
                                            <Td>
                                                <HStack spacing={3}>
                                                    <Avatar
                                                        size="sm"
                                                        name={`${casesheet.first_name} ${casesheet.last_name}`}
                                                        src={getAvatarUrl(casesheet.photo_url, `${casesheet.first_name} ${casesheet.last_name}`)}
                                                        bg="blue.500"
                                                    />
                                                    <Box>
                                                        <Text fontWeight="500" color="gray.800">
                                                            {casesheet.first_name} {casesheet.last_name}
                                                        </Text>
                                                        <Text fontSize="sm" color="gray.600">
                                                            ID: {casesheet.patient_id}
                                                        </Text>
                                                        <Text fontSize="sm" color="gray.500">
                                                            {casesheet.gender}, {casesheet.blood_group || 'N/A'}
                                                        </Text>
                                                    </Box>
                                                </HStack>
                                            </Td>
                                            <Td>
                                                <Text fontSize="sm" maxW="200px" noOfLines={2}>
                                                    {casesheet.chief_complaint || 'No chief complaint recorded'}
                                                </Text>
                                            </Td>
                                            <Td>
                                                <VStack align="start" spacing={1}>
                                                    <Text fontSize="sm">
                                                        <strong>Allergies:</strong> {casesheet.allergies || 'None'}
                                                    </Text>
                                                    <Text fontSize="sm">
                                                        <strong>Meds:</strong> {casesheet.medications || 'None'}
                                                    </Text>
                                                </VStack>
                                            </Td>
                                            <Td>
                                                {casesheet.nursing_notes ? (
                                                    <VStack align="start" spacing={1}>
                                                        <Badge 
                                                            colorScheme={getSeverityColor(casesheet.nursing_notes.severity_level)}
                                                            variant="subtle"
                                                        >
                                                            {casesheet.nursing_notes.severity_level}
                                                        </Badge>
                                                        <Text fontSize="sm" color="gray.600" maxW="150px" noOfLines={1}>
                                                            {getSeverityDescription(casesheet.nursing_notes.severity_level)}
                                                        </Text>
                                                        <Text fontSize="sm">
                                                            Dept: {casesheet.nursing_notes.preferred_department || 'Not assigned'}
                                                        </Text>
                                                    </VStack>
                                                ) : (
                                                    <Badge colorScheme="gray" variant="subtle">
                                                        No Notes
                                                    </Badge>
                                                )}
                                            </Td>
                                            <Td>
                                                <Text fontSize="sm">
                                                    {new Date(casesheet.created_at).toLocaleDateString()}
                                                </Text>
                                                <Text fontSize="sm" color="gray.500">
                                                    {new Date(casesheet.created_at).toLocaleTimeString()}
                                                </Text>
                                            </Td>
                                            <Td>
                                                <HStack spacing={2}>
                                                    <Button
                                                        colorScheme="blue"
                                                        size="sm"
                                                        leftIcon={<Edit size={14} />}
                                                        onClick={() => handleEditCasesheet(casesheet)}
                                                    >
                                                        Edit
                                                    </Button>
                                                    <Button
                                                        colorScheme="green"
                                                        size="sm"
                                                        leftIcon={<Bed size={14} />}
                                                        onClick={() => handleAllocateBed(casesheet)}
                                                    >
                                                        Allocate Bed
                                                    </Button>
                                                </HStack>
                                            </Td>
                                        </Tr>
                                    ))}
                                </Tbody>
                            </Table>

                            {filteredCasesheets.length === 0 && (
                                <Box py={12} textAlign="center">
                                    <Icon as={FileText} size={48} color="gray.300" mb={4} />
                                    <Text color="gray.500" fontSize="lg">No inpatient casesheets found</Text>
                                    <Text color="gray.400" fontSize="sm">
                                        {searchTerm ? 'Try adjusting your search terms' : 'Patients will appear here after admission'}
                                    </Text>
                                </Box>
                            )}
                        </Box>
                    </CardBody>
                </Card>

                {/* Edit Casesheet Modal */}
                <Modal isOpen={isOpen} onClose={onClose} size="6xl">
                    <ModalOverlay />
                    <ModalContent>
                        <ModalHeader borderBottom="1px solid" borderColor="gray.200">
                            <Heading size="md">Edit Casesheet</Heading>
                        </ModalHeader>
                        <ModalCloseButton />
                        <ModalBody py={6} maxH="80vh" overflowY="auto">
                            {selectedCasesheet && (
                                <Tabs variant="enclosed" colorScheme="blue">
                                    <TabList>
                                        <Tab>Medical Information</Tab>
                                        <Tab>Nursing Notes</Tab>
                                        <Tab>Vital Signs</Tab>
                                    </TabList>

                                    <TabPanels>
                                        {/* Medical Information Tab */}
                                        <TabPanel>
                                            <VStack spacing={6} align="stretch">
                                                {/* Patient Info Card */}
                                                <Card bg="blue.50" border="1px solid" borderColor="blue.200">
                                                    <CardBody>
                                                        <HStack spacing={4}>
                                                            <Avatar
                                                                size="xl"
                                                                name={`${selectedCasesheet.first_name} ${selectedCasesheet.last_name}`}
                                                                src={getAvatarUrl(selectedCasesheet.photo_url, `${selectedCasesheet.first_name} ${selectedCasesheet.last_name}`)}
                                                                bg="blue.500"
                                                            />
                                                            <Box flex={1}>
                                                                <Heading size="md" color="blue.800" mb={2}>
                                                                    {selectedCasesheet.first_name} {selectedCasesheet.last_name}
                                                                </Heading>
                                                                <SimpleGrid columns={3} spacing={4}>
                                                                    <Box>
                                                                        <Text fontSize="sm" color="blue.600" fontWeight="medium">Patient ID</Text>
                                                                        <Text color="blue.800">#{selectedCasesheet.patient_id}</Text>
                                                                    </Box>
                                                                    <Box>
                                                                        <Text fontSize="sm" color="blue.600" fontWeight="medium">Date of Birth</Text>
                                                                        <Text color="blue.800">
                                                                            {selectedCasesheet.date_of_birth ? new Date(selectedCasesheet.date_of_birth).toLocaleDateString() : 'N/A'}
                                                                        </Text>
                                                                    </Box>
                                                                    <Box>
                                                                        <Text fontSize="sm" color="blue.600" fontWeight="medium">Gender</Text>
                                                                        <Text color="blue.800">{selectedCasesheet.gender || 'N/A'}</Text>
                                                                    </Box>
                                                                </SimpleGrid>
                                                            </Box>
                                                        </HStack>
                                                    </CardBody>
                                                </Card>

                                                {/* Medical Details */}
                                                <SimpleGrid columns={1} spacing={6}>
                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="600">Chief Complaint</FormLabel>
                                                        <Textarea
                                                            value={selectedCasesheet.chief_complaint || ''}
                                                            onChange={(e) => setSelectedCasesheet(prev => ({
                                                                ...prev,
                                                                chief_complaint: e.target.value
                                                            }))}
                                                            placeholder="Enter chief complaint..."
                                                            rows={3}
                                                            bg="white"
                                                        />
                                                    </FormControl>

                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="600">History of Present Illness</FormLabel>
                                                        <Textarea
                                                            value={selectedCasesheet.history_of_present_illness || ''}
                                                            onChange={(e) => setSelectedCasesheet(prev => ({
                                                                ...prev,
                                                                history_of_present_illness: e.target.value
                                                            }))}
                                                            placeholder="Describe the history of present illness..."
                                                            rows={4}
                                                            bg="white"
                                                        />
                                                    </FormControl>

                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="600">Past Medical History</FormLabel>
                                                        <Textarea
                                                            value={selectedCasesheet.past_medical_history || ''}
                                                            onChange={(e) => setSelectedCasesheet(prev => ({
                                                                ...prev,
                                                                past_medical_history: e.target.value
                                                            }))}
                                                            placeholder="Enter past medical history..."
                                                            rows={3}
                                                            bg="white"
                                                        />
                                                    </FormControl>

                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="600">Medications</FormLabel>
                                                        <Textarea
                                                            value={selectedCasesheet.medications || ''}
                                                            onChange={(e) => setSelectedCasesheet(prev => ({
                                                                ...prev,
                                                                medications: e.target.value
                                                            }))}
                                                            placeholder="List current medications..."
                                                            rows={2}
                                                            bg="white"
                                                        />
                                                    </FormControl>

                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="600">Allergies</FormLabel>
                                                        <Textarea
                                                            value={selectedCasesheet.allergies || ''}
                                                            onChange={(e) => setSelectedCasesheet(prev => ({
                                                                ...prev,
                                                                allergies: e.target.value
                                                            }))}
                                                            placeholder="List any allergies..."
                                                            rows={2}
                                                            bg="white"
                                                        />
                                                    </FormControl>
                                                </SimpleGrid>
                                            </VStack>
                                        </TabPanel>

                                        {/* Nursing Notes Tab */}
                                        <TabPanel>
                                            <VStack spacing={6} align="stretch">
                                                <Alert status="info" borderRadius="md">
                                                    <AlertIcon />
                                                    <Box>
                                                        <AlertTitle>Nursing Assessment</AlertTitle>
                                                        <AlertDescription>
                                                            Complete the nursing assessment including ESI severity level, department assignment, and preferred doctors.
                                                        </AlertDescription>
                                                    </Box>
                                                </Alert>

                                                {/* Attended Nurse Info */}
                                                <Card bg="green.50" border="1px solid" borderColor="green.200">
                                                    <CardBody>
                                                        <SimpleGrid columns={2} spacing={4}>
                                                            <Box>
                                                                <Text fontSize="sm" color="green.600" fontWeight="medium">Attended Nurse</Text>
                                                                <Text color="green.800" fontWeight="500">
                                                                    {selectedCasesheet.nursing_notes?.attended_nurse_name || `${user?.first_name} ${user?.last_name}`}
                                                                </Text>
                                                                <Text fontSize="sm" color="green.600">
                                                                    Employee ID: {selectedCasesheet.nursing_notes?.attended_nurse_id || employeeId}
                                                                </Text>
                                                            </Box>
                                                            <Box>
                                                                <Text fontSize="sm" color="green.600" fontWeight="medium">Designation</Text>
                                                                <Text color="green.800">{user?.designation || 'Nurse'}</Text>
                                                            </Box>
                                                        </SimpleGrid>
                                                    </CardBody>
                                                </Card>

                                                <SimpleGrid columns={2} spacing={6}>
                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="600">ESI Severity Level</FormLabel>
                                                        <Select
                                                            value={selectedCasesheet.nursing_notes?.severity_level || 'ESI 3'}
                                                            onChange={(e) => updateNursingNotesField('severity_level', e.target.value)}
                                                            bg="white"
                                                        >
                                                            {esiLevels.map(level => (
                                                                <option key={level.level} value={level.level}>
                                                                    {level.level} - {level.name}
                                                                </option>
                                                            ))}
                                                        </Select>
                                                    </FormControl>

                                                    <FormControl>
                                                        <FormLabel fontWeight="600">Severity Description</FormLabel>
                                                        <Box bg="gray.50" p={3} borderRadius="md" border="1px solid" borderColor="gray.200">
                                                            <Text fontSize="sm" color="gray.700">
                                                                {getSeverityDescription(selectedCasesheet.nursing_notes?.severity_level)}
                                                            </Text>
                                                            <Text fontSize="sm" color="gray.500" mt={1}>
                                                                Response Time: {esiLevels.find(l => l.level === selectedCasesheet.nursing_notes?.severity_level)?.time}
                                                            </Text>
                                                        </Box>
                                                    </FormControl>

                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="600">Preferred Department</FormLabel>
                                                        <Select
                                                            value={selectedCasesheet.nursing_notes?.preferred_department || ''}
                                                            onChange={(e) => handleDepartmentChange(e.target.value)}
                                                            bg="white"
                                                            placeholder="Select department"
                                                        >
                                                            {departments.map(dept => (
                                                                <option key={dept.dept_id} value={dept.department}>
                                                                    {dept.department}
                                                                </option>
                                                            ))}
                                                        </Select>
                                                    </FormControl>

                                                    <FormControl>
                                                        <FormLabel fontWeight="600">Add Preferred Doctor</FormLabel>
                                                        <Select
                                                            onChange={(e) => {
                                                                const selectedDoctor = doctors.find(d => d.employee_id.toString() === e.target.value);
                                                                if (selectedDoctor) addPreferredDoctor(selectedDoctor);
                                                            }}
                                                            bg="white"
                                                            placeholder="Select doctor"
                                                            isDisabled={!selectedCasesheet.nursing_notes?.preferred_department}
                                                        >
                                                            {doctors.map(doctor => (
                                                                <option key={doctor.employee_id} value={doctor.employee_id}>
                                                                    Dr. {doctor.first_name} {doctor.last_name} - {doctor.specialization}
                                                                </option>
                                                            ))}
                                                        </Select>
                                                    </FormControl>
                                                </SimpleGrid>

                                                {/* ESI Levels Reference */}
                                                <Card variant="outline">
                                                    <CardHeader pb={2}>
                                                        <Heading size="sm">ESI Severity Levels Reference</Heading>
                                                    </CardHeader>
                                                    <CardBody pt={0}>
                                                        <SimpleGrid columns={5} spacing={2}>
                                                            {esiLevels.map(level => (
                                                                <Box key={level.level} textAlign="center" p={2} bg={`${level.color}.50`} borderRadius="md">
                                                                    <Badge colorScheme={level.color} mb={1}>
                                                                        {level.level}
                                                                    </Badge>
                                                                    <Text fontSize="sm" fontWeight="500">{level.name}</Text>
                                                                    <Text fontSize="sm" color="gray.600">{level.time}</Text>
                                                                </Box>
                                                            ))}
                                                        </SimpleGrid>
                                                    </CardBody>
                                                </Card>

                                                {/* Preferred Doctors List */}
                                                {selectedCasesheet.nursing_notes?.preferred_doctors?.length > 0 && (
                                                    <Box>
                                                        <FormLabel fontWeight="600">Preferred Doctors</FormLabel>
                                                        <VStack align="stretch" spacing={2}>
                                                            {selectedCasesheet.nursing_notes.preferred_doctors.map((doctor, index) => (
                                                                <Card key={doctor.doctor_id} size="sm" variant="outline">
                                                                    <CardBody py={2}>
                                                                        <Flex justify="space-between" align="center">
                                                                            <Box>
                                                                                <Text fontWeight="500">{doctor.doctor_name}</Text>
                                                                                <Text fontSize="sm" color="gray.600">
                                                                                    {doctor.department}, {doctor.specialization}
                                                                                </Text>
                                                                            </Box>
                                                                            <Button
                                                                                size="sm"
                                                                                colorScheme="red"
                                                                                variant="ghost"
                                                                                onClick={() => removePreferredDoctor(doctor.doctor_id)}
                                                                            >
                                                                                <X size={14} />
                                                                            </Button>
                                                                        </Flex>
                                                                    </CardBody>
                                                                </Card>
                                                            ))}
                                                        </VStack>
                                                    </Box>
                                                )}

                                                <FormControl>
                                                    <FormLabel fontWeight="600">Additional Nursing Notes</FormLabel>
                                                    <Textarea
                                                        value={selectedCasesheet.nursing_notes?.additional_notes || ''}
                                                        onChange={(e) => updateNursingNotesField('additional_notes', e.target.value)}
                                                        placeholder="Enter additional nursing observations and notes..."
                                                        rows={4}
                                                        bg="white"
                                                    />
                                                </FormControl>
                                            </VStack>
                                        </TabPanel>

                                        {/* Vital Signs Tab */}
                                        <TabPanel>
                                            <VStack spacing={6} align="stretch">
                                                <Alert status="warning" borderRadius="md">
                                                    <AlertIcon />
                                                    <Box>
                                                        <AlertTitle>Vital Signs Monitoring</AlertTitle>
                                                        <AlertDescription>
                                                            Record the patient's current vital signs. Normal ranges: Temp 36.5-37.5°C, BP 120/80, HR 60-100, RR 12-20, SpO2 95-100%
                                                        </AlertDescription>
                                                    </Box>
                                                </Alert>

                                                <SimpleGrid columns={2} spacing={6}>
                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="600">
                                                            <HStack spacing={2}>
                                                                <Icon as={Thermometer} color="red.500" />
                                                                <Text>Temperature (°C)</Text>
                                                            </HStack>
                                                        </FormLabel>
                                                        <NumberInput
                                                            value={selectedCasesheet.nursing_notes?.vital_signs?.temperature || 0}
                                                            onChange={(value) => updateVitalSigns('temperature', parseFloat(value) || 0)}
                                                            min={30}
                                                            max={45}
                                                            step={0.1}
                                                            bg="white"
                                                        >
                                                            <NumberInputField />
                                                            <NumberInputStepper>
                                                                <NumberIncrementStepper />
                                                                <NumberDecrementStepper />
                                                            </NumberInputStepper>
                                                        </NumberInput>
                                                    </FormControl>

                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="600">Blood Pressure</FormLabel>
                                                        <Input
                                                            value={selectedCasesheet.nursing_notes?.vital_signs?.blood_pressure || ''}
                                                            onChange={(e) => updateVitalSigns('blood_pressure', e.target.value)}
                                                            placeholder="120/80"
                                                            bg="white"
                                                        />
                                                    </FormControl>

                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="600">
                                                            <HStack spacing={2}>
                                                                <Icon as={Heart} color="green.500" />
                                                                <Text>Heart Rate (BPM)</Text>
                                                            </HStack>
                                                        </FormLabel>
                                                        <NumberInput
                                                            value={selectedCasesheet.nursing_notes?.vital_signs?.heart_rate || 0}
                                                            onChange={(value) => updateVitalSigns('heart_rate', parseInt(value) || 0)}
                                                            min={0}
                                                            max={200}
                                                            bg="white"
                                                        >
                                                            <NumberInputField />
                                                            <NumberInputStepper>
                                                                <NumberIncrementStepper />
                                                                <NumberDecrementStepper />
                                                            </NumberInputStepper>
                                                        </NumberInput>
                                                    </FormControl>

                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="600">Respiratory Rate</FormLabel>
                                                        <NumberInput
                                                            value={selectedCasesheet.nursing_notes?.vital_signs?.respiratory_rate || 0}
                                                            onChange={(value) => updateVitalSigns('respiratory_rate', parseInt(value) || 0)}
                                                            min={0}
                                                            max={60}
                                                            bg="white"
                                                        >
                                                            <NumberInputField />
                                                            <NumberInputStepper>
                                                                <NumberIncrementStepper />
                                                                <NumberDecrementStepper />
                                                            </NumberInputStepper>
                                                        </NumberInput>
                                                    </FormControl>

                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="600">Oxygen Saturation (%)</FormLabel>
                                                        <NumberInput
                                                            value={selectedCasesheet.nursing_notes?.vital_signs?.oxygen_saturation || 0}
                                                            onChange={(value) => updateVitalSigns('oxygen_saturation', parseInt(value) || 0)}
                                                            min={0}
                                                            max={100}
                                                            bg="white"
                                                        >
                                                            <NumberInputField />
                                                            <NumberInputStepper>
                                                                <NumberIncrementStepper />
                                                                <NumberDecrementStepper />
                                                            </NumberInputStepper>
                                                        </NumberInput>
                                                    </FormControl>
                                                </SimpleGrid>
                                            </VStack>
                                        </TabPanel>
                                    </TabPanels>
                                </Tabs>
                            )}
                        </ModalBody>
                        <ModalFooter borderTop="1px solid" borderColor="gray.200">
                            <Button variant="outline" mr={3} onClick={onClose}>
                                Cancel
                            </Button>
                            <Button
                                colorScheme="blue"
                                onClick={handleSaveCasesheet}
                                isLoading={saving}
                                loadingText="Saving..."
                                leftIcon={<Save size={16} />}
                                size="lg"
                            >
                                Save Changes
                            </Button>
                        </ModalFooter>
                    </ModalContent>
                </Modal>
            </Container>
        </Box>
    );
};

export default InpatientCasesheetsPage;