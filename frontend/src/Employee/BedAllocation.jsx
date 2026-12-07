import React, { useState, useEffect } from 'react';
import {
    Box,
    Container,
    Heading,
    Text,
    Card,
    CardHeader,
    CardBody,
    Button,
    VStack,
    HStack,
    Flex,
    Icon,
    SimpleGrid,
    Badge,
    Avatar,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    Spinner,
    useToast,
} from '@chakra-ui/react';
import {
    MoveLeft,
    Bed,
    User,
    CheckCircle,
    DoorOpen,
    Users,
    Calendar,
    Clock,
    Building,
    RefreshCw,
    LogOut,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

const BedAllocationPage = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();
    const toast = useToast();

    const [patientInfo, setPatientInfo] = useState(null);
    const [activeAllocation, setActiveAllocation] = useState(null);
    const [checkingAllocation, setCheckingAllocation] = useState(true);

    useEffect(() => {
        console.log('Location state:', location.state);

        if (location.state && location.state.patientId) {
            const state = location.state;
            setPatientInfo({
                patientId: state.patientId,
                patientName: state.patientName,
                casesheetId: state.casesheetId
            });

            if (!state.casesheetId) {
                toast({
                    title: 'Error',
                    description: 'Casesheet ID is missing. Please go back and try again.',
                    status: 'error',
                    duration: 5000,
                    isClosable: true,
                });
                return;
            }

            fetchPatientDetails(state.patientId);
            checkActiveAllocation(state.patientId);
        } else {
            toast({
                title: 'Error',
                description: 'Patient information not found. Please go back and select a patient.',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
            navigate('/patient-examination');
        }
    }, [location, navigate, toast]);

    const checkActiveAllocation = async (patientId) => {
        try {
            setCheckingAllocation(true);
            const response = await fetch(`${BaseUrl}/bed-allocations/patients/active/${patientId}`);
            
            if (response.ok) {
                const result = await response.json();
                if (result.success && result.data) {
                    setActiveAllocation(result.data);
                    setCheckingAllocation(false);
                    return;
                }
            }
            setActiveAllocation(null);
            setCheckingAllocation(false);
        } catch (error) {
            console.error('Error checking active allocation:', error);
            setActiveAllocation(null);
            setCheckingAllocation(false);
        }
    };

    const fetchPatientDetails = async (patientId) => {
        try {
            const response = await fetch(`${BaseUrl}/patients/${patientId}`);
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    setPatientInfo(prev => ({ ...prev, ...data.patient }));
                }
            }
        } catch (error) {
            console.error('Error fetching patient details:', error);
        }
    };

    const handleNewAllocation = () => {
        navigate('/bed-allocation/new', { 
            state: { 
                patientId: patientInfo.patientId,
                patientName: patientInfo.patientName,
                casesheetId: patientInfo.casesheetId
            }
        });
    };

    const handleBedTransfer = () => {
        navigate('/bed-allocation/transfer', { 
            state: { 
                allocationId: activeAllocation.allocation_id,
                patientId: patientInfo.patientId,
                patientName: patientInfo.patientName,
                casesheetId: patientInfo.casesheetId,
                currentBedId: activeAllocation.bed_id
            }
        });
    };

    const handleBedRelease = () => {
        navigate('/bed-allocation/release', { 
            state: { 
                allocationId: activeAllocation.allocation_id,
                patientId: patientInfo.patientId,
                patientName: patientInfo.patientName,
                casesheetId: patientInfo.casesheetId,
                currentBedId: activeAllocation.bed_id
            }
        });
    };

    const getBedTypeColor = (bedType) => {
        const colors = {
            'Regular': 'blue',
            'ICU': 'red',
            'Emergency': 'purple',
            'Private': 'green',
            'Semi-Private': 'orange',
            'General': 'gray'
        };
        return colors[bedType] || 'gray';
    };

    if (!patientInfo || checkingAllocation) {
        return (
            <Box minH="100vh" bg="white" display="flex" alignItems="center" justifyContent="center">
                <VStack spacing={4}>
                    <Spinner size="xl" color="blue.500" thickness="4px" />
                    <Text color="gray.600" fontSize="lg">
                        {checkingAllocation ? 'Checking for existing allocations...' : 'Loading patient information...'}
                    </Text>
                </VStack>
            </Box>
        );
    }

    return (
        <Box minH="100vh" bg="gray.50">
            {/* Header */}
            <Box bg="white" borderBottom="1px solid" borderColor="gray.200" py={6}>
                <Container maxW="7xl">
                    <Flex justify="space-between" align="center">
                        <VStack align="start" spacing={2}>
                            <Button
                                variant="ghost"
                                leftIcon={<MoveLeft size={20} />}
                                onClick={() => navigate('/patient-examination')}
                                mb={2}
                            >
                                Back to Casesheets
                            </Button>
                            <Heading size="xl" color="gray.800">
                                Bed Management
                            </Heading>
                            <Text color="gray.600">
                                Manage bed allocations for patient
                            </Text>
                        </VStack>
                        {user && (
                            <Badge colorScheme="blue" variant="subtle" fontSize="sm" px={3} py={1}>
                                Logged in as: {user.first_name} {user.last_name}
                            </Badge>
                        )}
                    </Flex>
                </Container>
            </Box>

            <Container maxW="7xl" py={8}>
                {/* Patient Information Card */}
                <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200" mb={6}>
                    <CardHeader pb={3}>
                        <Heading size="md" color="gray.800">
                            <HStack spacing={2}>
                                <Icon as={User} />
                                <Text>Patient Information</Text>
                            </HStack>
                        </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6}>
                            <Box>
                                <HStack spacing={3}>
                                    <Avatar
                                        size="lg"
                                        name={patientInfo.patientName}
                                        bg="blue.500"
                                        color="white"
                                    />
                                    <Box>
                                        <Text fontWeight="600" fontSize="lg" color="gray.800">
                                            {patientInfo.patientName}
                                        </Text>
                                        <Text fontSize="sm" color="gray.600">
                                            Patient ID: {patientInfo.patientId}
                                        </Text>
                                        <Text fontSize="sm" color="gray.600">
                                            Casesheet ID: {patientInfo.casesheetId}
                                        </Text>
                                    </Box>
                                </HStack>
                            </Box>
                            <Box>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Date of Birth</Text>
                                <Text color="gray.800" fontSize="lg">
                                    {patientInfo.date_of_birth ? new Date(patientInfo.date_of_birth).toLocaleDateString() : 'N/A'}
                                </Text>
                            </Box>
                            <Box>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Contact Information</Text>
                                <Text color="gray.800" fontSize="lg">{patientInfo.phone_number || 'N/A'}</Text>
                                <Text fontSize="sm" color="gray.600">{patientInfo.email_id || 'N/A'}</Text>
                            </Box>
                        </SimpleGrid>
                    </CardBody>
                </Card>

                {/* Action Cards */}
                {activeAllocation ? (
                    // Show current allocation with transfer/release options
                    <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
                        {/* Current Allocation Card */}
                        <Card bg="white" shadow="lg" border="2px solid" borderColor="green.200">
                            <CardHeader bg="green.50" borderBottom="1px solid" borderColor="green.200">
                                <Flex justify="space-between" align="center">
                                    <HStack spacing={3}>
                                        <Icon as={CheckCircle} color="green.500" />
                                        <VStack align="start" spacing={1}>
                                            <Heading size="lg" color="green.800">
                                                Current Bed Allocation
                                            </Heading>
                                            <Text color="green.600" fontSize="sm">
                                                Active bed allocation found
                                            </Text>
                                        </VStack>
                                    </HStack>
                                    <Badge colorScheme="green" variant="solid" fontSize="md" px={3} py={1}>
                                        Allocated
                                    </Badge>
                                </Flex>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={4} align="start">
                                    <HStack spacing={4}>
                                        <Box
                                            border="2px solid"
                                            borderColor="green.500"
                                            borderRadius="lg"
                                            p={4}
                                            bg="green.50"
                                            textAlign="center"
                                            minW="120px"
                                        >
                                            <Text fontSize="2xl" fontWeight="bold" color="green.700">
                                                {activeAllocation.bed_number}
                                            </Text>
                                            <Badge colorScheme={getBedTypeColor(activeAllocation.bed_type)} mt={1}>
                                                {activeAllocation.bed_type}
                                            </Badge>
                                        </Box>
                                        <Box>
                                            <Text fontWeight="600" color="gray.800">Bed Status</Text>
                                            <Badge colorScheme="green" variant="solid">
                                                {activeAllocation.bed_status}
                                            </Badge>
                                        </Box>
                                    </HStack>

                                    <Box>
                                        <Text fontSize="sm" color="gray.600" fontWeight="medium">Location</Text>
                                        <VStack align="start" spacing={1} mt={1}>
                                            <HStack spacing={2}>
                                                <Icon as={Building} size={14} color="blue.500" />
                                                <Text color="gray.800">{activeAllocation.building_name}</Text>
                                            </HStack>
                                            <HStack spacing={2}>
                                                <Icon as={DoorOpen} size={14} color="green.500" />
                                                <Text color="gray.800">{activeAllocation.floor_name}</Text>
                                            </HStack>
                                            <HStack spacing={2}>
                                                <Icon as={Users} size={14} color="purple.500" />
                                                <Text color="gray.800">{activeAllocation.ward_name}</Text>
                                            </HStack>
                                            <HStack spacing={2}>
                                                <Icon as={Bed} size={14} color="orange.500" />
                                                <Text color="gray.800">{activeAllocation.room_name}</Text>
                                            </HStack>
                                        </VStack>
                                    </Box>

                                    <Box>
                                        <Text fontSize="sm" color="gray.600" fontWeight="medium">Allocation Start</Text>
                                        <HStack spacing={2} mt={1}>
                                            <Icon as={Calendar} size={14} color="blue.500" />
                                            <Text color="gray.800">
                                                {new Date(activeAllocation.allocation_start).toLocaleDateString()}
                                            </Text>
                                            <Icon as={Clock} size={14} color="green.500" />
                                            <Text color="gray.800">
                                                {new Date(activeAllocation.allocation_start).toLocaleTimeString()}
                                            </Text>
                                        </HStack>
                                    </Box>
                                </VStack>
                            </CardBody>
                        </Card>

                        {/* Action Buttons Card */}
                        <Card bg="white" shadow="md" border="1px solid" borderColor="gray.200">
                            <CardHeader>
                                <Heading size="md" color="gray.800">
                                    Manage Bed Allocation
                                </Heading>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={4}>
                                    <Button
                                        colorScheme="blue"
                                        leftIcon={<RefreshCw size={18} />}
                                        onClick={handleBedTransfer}
                                        size="lg"
                                        width="100%"
                                        height="80px"
                                        fontSize="lg"
                                    >
                                        Transfer to Another Bed
                                    </Button>

                                    <Button
                                        colorScheme="orange"
                                        leftIcon={<LogOut size={18} />}
                                        onClick={handleBedRelease}
                                        size="lg"
                                        width="100%"
                                        height="80px"
                                        fontSize="lg"
                                        variant="outline"
                                    >
                                        Release Current Bed
                                    </Button>

                                    <Alert status="info" borderRadius="md">
                                        <AlertIcon />
                                        <Box>
                                            <AlertTitle>Bed Management</AlertTitle>
                                            <AlertDescription>
                                                Transfer to move patient to a different bed, or Release to free up the current bed.
                                            </AlertDescription>
                                        </Box>
                                    </Alert>
                                </VStack>
                            </CardBody>
                        </Card>
                    </SimpleGrid>
                ) : (
                    // Show new allocation option
                    <Card bg="white" shadow="lg" border="2px solid" borderColor="blue.200">
                        <CardBody>
                            <VStack spacing={6} py={8} textAlign="center">
                                <Icon as={Bed} size={64} color="blue.500" />
                                <Box>
                                    <Heading size="lg" color="gray.800" mb={2}>
                                        No Active Bed Allocation
                                    </Heading>
                                    <Text color="gray.600" fontSize="lg">
                                        This patient doesn't have an allocated bed yet.
                                    </Text>
                                </Box>
                                <Button
                                    colorScheme="blue"
                                    size="lg"
                                    onClick={handleNewAllocation}
                                    leftIcon={<CheckCircle size={20} />}
                                    px={8}
                                    py={6}
                                    fontSize="xl"
                                >
                                    Allocate New Bed
                                </Button>
                            </VStack>
                        </CardBody>
                    </Card>
                )}
            </Container>
        </Box>
    );
};

export default BedAllocationPage;