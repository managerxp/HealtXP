import React, { useState, useEffect } from 'react';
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
    SimpleGrid,
    FormControl,
    FormLabel,
    Input,
    Select,
    Badge,
    Avatar,
    Alert,
    AlertIcon,
    Spinner,
    useToast,
    Card,
    CardBody,
    InputGroup,
    InputLeftElement,
    Wrap,
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    useColorModeValue,
    Center,
} from '@chakra-ui/react';
import {
    SearchIcon,
    ChevronRightIcon,
    CalendarIcon,
} from '@chakra-ui/icons';
import {
    User,
    Stethoscope,
    Bed,
    MapPin,
    AlertTriangle,
    ArrowRight,
    FileText,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import .meta.env.VITE_API_URL;

const ActiveAdmissionsList = () => {
    const toast = useToast();
    const navigate = useNavigate();
    const [patients, setPatients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filters, setFilters] = useState({
        esi_level: 'all',
        department: 'all'
    });
    const { user } = useAuth();
    const hospital_id = user?.hospital_id;

    // Fetch patients from your existing endpoint
    const fetchPatients = async () => {
        try {
            setLoading(true);
            const response = await fetch(`${BaseUrl}/admissions/active-admissions/details?hospital_id=${hospital_id}`);
            const result = await response.json();
            console.log(result);

            if (result.success) {
                setPatients(result.activeAdmissionsDetails || []);
            } else {
                throw new Error(result.message);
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
   

    useEffect(() => {
        fetchPatients();
    }, []);

    // Extract ESI level from nursing_notes
    const getESILevel = (patient) => {
        if (!patient.nursing_notes || !patient.nursing_notes.severity_level) {
            return null;
        }
        
        const severityLevel = patient.nursing_notes.severity_level;
        // Extract number from "ESI 3" format
        const esiMatch = severityLevel.match(/ESI\s*(\d)/i);
        return esiMatch ? esiMatch[1] : null;
    };

    // Filter patients based on search and filters
    const filteredPatients = patients.filter(patient => {
        const matchesSearch = 
            patient.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            patient.patient_id?.toString().includes(searchTerm) ||
            patient.complete_location?.toLowerCase().includes(searchTerm.toLowerCase());

        const patientESILevel = getESILevel(patient);
        const matchesESI = filters.esi_level === 'all' || patientESILevel === filters.esi_level;
        
        const matchesDept = filters.department === 'all' || 
                           patient.preferred_dept?.toLowerCase().includes(filters.department.toLowerCase());

        return matchesSearch && matchesESI && matchesDept;
    });

    // Handle search
    const handleSearch = (value) => {
        setSearchTerm(value);
    };

    // Handle filter change
    const handleFilterChange = (filterType, value) => {
        setFilters(prev => ({
            ...prev,
            [filterType]: value
        }));
    };

    // Handle patient selection - navigate to discharge summary form
    const handleSelectPatient = (patient) => {
        // Navigate to discharge form with admission data
        navigate('/discharge-summary', { state: { admissionData: patient } });
    };

    // Format date
    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    // Get ESI level color
    const getESILevelColor = (level) => {
        const colors = {
            '1': 'red',
            '2': 'orange',
            '3': 'yellow',
            '4': 'blue',
            '5': 'green'
        };
        return colors[level] || 'gray';
    };

    // Get ESI level description
    const getESIDescription = (level) => {
        const descriptions = {
            '1': 'Resuscitation',
            '2': 'Emergency',
            '3': 'Urgent',
            '4': 'Less Urgent',
            '5': 'Non-Urgent'
        };
        return descriptions[level] || 'Not Assessed';
    };

    // Calculate length of stay
    const calculateLengthOfStay = (admissionDate) => {
        if (!admissionDate) return 'N/A';
        const admission = new Date(admissionDate);
        const today = new Date();
        const diffTime = Math.abs(today - admission);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return `${diffDays} day${diffDays !== 1 ? 's' : ''}`;
    };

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
                            <BreadcrumbItem isCurrentPage>
                                <BreadcrumbLink>Discharge Management</BreadcrumbLink>
                            </BreadcrumbItem>
                        </Breadcrumb>

                        <Flex justify="space-between" align="center" w="100%">
                            <VStack align="start" spacing={2}>
                                <Heading size="xl" color="gray.800">
                                    Active Inpatients - Discharge
                                </Heading>
                                <Text color="gray.600">
                                    Select patients to create discharge summaries
                                </Text>
                            </VStack>
                            <Badge colorScheme="blue" fontSize="lg" px={3} py={1}>
                                Total: {filteredPatients.length}
                            </Badge>
                        </Flex>
                    </VStack>
                </Container>
            </Box>

            <Container maxW="7xl" py={8}>
                {/* Search and Filters */}
                <Card mb={6}>
                    <CardBody>
                        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} gap={4} alignItems="end">
                            {/* Search */}
                            <FormControl>
                                <FormLabel>Search Patients</FormLabel>
                                <InputGroup>
                                    <InputLeftElement>
                                        <SearchIcon color="gray.400" />
                                    </InputLeftElement>
                                    <Input
                                        placeholder="Search by name, ID, or location..."
                                        value={searchTerm}
                                        onChange={(e) => handleSearch(e.target.value)}
                                    />
                                </InputGroup>
                            </FormControl>

                            {/* ESI Level Filter */}
                            <FormControl>
                                <FormLabel>ESI Level</FormLabel>
                                <Select
                                    value={filters.esi_level}
                                    onChange={(e) => handleFilterChange('esi_level', e.target.value)}
                                >
                                    <option value="all">All Levels</option>
                                    <option value="1">Level 1 - Resuscitation</option>
                                    <option value="2">Level 2 - Emergency</option>
                                    <option value="3">Level 3 - Urgent</option>
                                    <option value="4">Level 4 - Less Urgent</option>
                                    <option value="5">Level 5 - Non-Urgent</option>
                                    <option value="none">Not Assessed</option>
                                </Select>
                            </FormControl>

                            {/* Department Filter */}
                            <FormControl>
                                <FormLabel>Department</FormLabel>
                                <Select
                                    value={filters.department}
                                    onChange={(e) => handleFilterChange('department', e.target.value)}
                                >
                                    <option value="all">All Departments</option>
                                    <option value="emergency">Emergency</option>
                                    <option value="icu">ICU</option>
                                    <option value="surgery">Surgery</option>
                                    <option value="medicine">Medicine</option>
                                </Select>
                            </FormControl>

                            {/* Refresh Button */}
                            <Button
                                onClick={fetchPatients}
                                isLoading={loading}
                                variant="outline"
                            >
                                Refresh
                            </Button>
                        </SimpleGrid>
                    </CardBody>
                </Card>

                {/* Patients List */}
                {loading ? (
                    <Center py={12}>
                        <VStack spacing={4}>
                            <Spinner size="xl" color="blue.500" thickness="4px" />
                            <Text color="gray.600">Loading patients...</Text>
                        </VStack>
                    </Center>
                ) : filteredPatients.length === 0 ? (
                    <Center py={12}>
                        <VStack spacing={3}>
                            <Icon as={User} size={48} color="gray.300" />
                            <Text color="gray.500" fontSize="lg">No patients found</Text>
                            <Text color="gray.400" fontSize="sm">
                                {searchTerm || filters.esi_level !== 'all' || filters.department !== 'all' 
                                    ? 'Try adjusting your search or filters' 
                                    : 'No active patients found'
                                }
                            </Text>
                        </VStack>
                    </Center>
                ) : (
                    <VStack spacing={6} align="stretch">
                        {filteredPatients.map((patient) => {
                            const esiLevel = getESILevel(patient);
                            
                            return (
                                <Card 
                                    key={`${patient.patient_id}-${patient.admission_id}`}
                                    _hover={{ shadow: 'lg', transform: 'translateY(-2px)' }}
                                    transition="all 0.2s"
                                    cursor="pointer"
                                    onClick={() => handleSelectPatient(patient)}
                                >
                                    <CardBody>
                                        <SimpleGrid columns={{ base: 1, lg: 3 }} gap={6} alignItems="center">
                                            {/* Patient Basic Info */}
                                            <HStack spacing={4}>
                                                <Avatar
                                                    size="lg"
                                                    name={patient.patient_name}
                                                    bg="blue.500"
                                                    color="white"
                                                />
                                                <Box>
                                                    <Heading size="md" mb={1}>
                                                        {patient.patient_name}
                                                    </Heading>
                                                    <Wrap spacing={2} mb={2}>
                                                        <Badge colorScheme="blue">
                                                            ID: {patient.patient_id}
                                                        </Badge>
                                                        <Badge colorScheme="purple">
                                                            {patient.gender}, {patient.age} yrs
                                                        </Badge>
                                                        {patient.blood_group && (
                                                            <Badge colorScheme="red">
                                                                {patient.blood_group}
                                                            </Badge>
                                                        )}
                                                    </Wrap>
                                                    <Text fontSize="sm" color="gray.600">
                                                        Admission ID: {patient.admission_id}
                                                    </Text>
                                                </Box>
                                            </HStack>

                                            {/* Medical Details */}
                                            <Box>
                                                <VStack spacing={3} align="start">
                                                    {/* ESI Level */}
                                                    <HStack>
                                                        <Icon as={AlertTriangle} color="orange.500" size={20} />
                                                        <Box>
                                                            <Text fontSize="sm" color="gray.600" fontWeight="medium">
                                                                ESI Level
                                                            </Text>
                                                            {esiLevel ? (
                                                                <VStack align="start" spacing={0}>
                                                                    <Badge 
                                                                        colorScheme={getESILevelColor(esiLevel)} 
                                                                        fontSize="md"
                                                                        px={2}
                                                                        py={1}
                                                                    >
                                                                        Level {esiLevel}
                                                                    </Badge>
                                                                    <Text fontSize="xs" color="gray.500">
                                                                        {getESIDescription(esiLevel)}
                                                                    </Text>
                                                                </VStack>
                                                            ) : (
                                                                <Badge colorScheme="gray" fontSize="md" px={2} py={1}>
                                                                    Not Assessed
                                                                </Badge>
                                                            )}
                                                        </Box>
                                                    </HStack>

                                                    {/* Length of Stay */}
                                                    <HStack>
                                                        <Icon as={CalendarIcon} color="green.500" />
                                                        <Box>
                                                            <Text fontSize="sm" color="gray.600" fontWeight="medium">
                                                                Length of Stay
                                                            </Text>
                                                            <Text fontSize="md">
                                                                {calculateLengthOfStay(patient.admission_time)}
                                                            </Text>
                                                        </Box>
                                                    </HStack>

                                                    {/* Chief Complaint */}
                                                    {patient.chief_complaint && (
                                                        <HStack>
                                                            <Icon as={Stethoscope} color="green.500" size={20} />
                                                            <Box>
                                                                <Text fontSize="sm" color="gray.600" fontWeight="medium">
                                                                    Chief Complaint
                                                                </Text>
                                                                <Text fontSize="md" noOfLines={1}>
                                                                    {patient.chief_complaint}
                                                                </Text>
                                                            </Box>
                                                        </HStack>
                                                    )}
                                                </VStack>
                                            </Box>

                                            {/* Location and Action */}
                                            <Box>
                                                <VStack spacing={3} align="start">
                                                    {/* Location */}
                                                    <HStack>
                                                        <Icon as={MapPin} color="blue.500" size={20} />
                                                        <Box>
                                                            <Text fontSize="sm" color="gray.600" fontWeight="medium">
                                                                Location
                                                            </Text>
                                                            <Text fontSize="md">
                                                                {patient.complete_location || 'Not specified'}
                                                            </Text>
                                                        </Box>
                                                    </HStack>

                                                    {/* Admission Date */}
                                                    <HStack>
                                                        <Icon as={CalendarIcon} color="purple.500" />
                                                        <Box>
                                                            <Text fontSize="sm" color="gray.600" fontWeight="medium">
                                                                Admitted
                                                            </Text>
                                                            <Text fontSize="md">
                                                                {formatDate(patient.admission_time)}
                                                            </Text>
                                                        </Box>
                                                    </HStack>

                                                    {/* Bed Information */}
                                                    {patient.bed_number && (
                                                        <HStack>
                                                            <Icon as={Bed} color="orange.500" size={20} />
                                                            <Box>
                                                                <Text fontSize="sm" color="gray.600" fontWeight="medium">
                                                                    Bed
                                                                </Text>
                                                                <Text fontSize="md">
                                                                    {patient.bed_number} ({patient.bed_type})
                                                                </Text>
                                                            </Box>
                                                        </HStack>
                                                    )}
                                                </VStack>
                                            </Box>
                                        </SimpleGrid>

                                        {/* Action Button */}
                                        <Flex justify="flex-end" mt={4}>
                                            <Button
                                                colorScheme="green"
                                                rightIcon={<FileText size={16} />}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleSelectPatient(patient);
                                                }}
                                            >
                                                Create Discharge Summary
                                            </Button>
                                        </Flex>
                                    </CardBody>
                                </Card>
                            );
                        })}
                    </VStack>
                )}
            </Container>
        </Box>
    );
};

export default ActiveAdmissionsList;