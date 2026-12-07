import React, { useState } from 'react';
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
    FormControl,
    FormLabel,
    Textarea,
    Badge,
    Avatar,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    useToast,
    useDisclosure,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalFooter,
    ModalBody,
    ModalCloseButton,
} from '@chakra-ui/react';
import {
    MoveLeft,
    Bed,
    User,
    Building,
    DoorOpen,
    Users,
    Calendar,
    Clock,
    LogOut,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
const BaseUrl = import .meta.env.VITE_API_URL;

const BedReleasePage = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();
    const toast = useToast();

    const [patientInfo, setPatientInfo] = useState(null);
    const [currentAllocation, setCurrentAllocation] = useState(null);
    const [releasing, setReleasing] = useState(false);
    const [releaseNotes, setReleaseNotes] = useState('');

    const { isOpen, onOpen, onClose } = useDisclosure();

    React.useEffect(() => {
        if (location.state) {
            const state = location.state;
            setPatientInfo({
                patientId: state.patientId,
                patientName: state.patientName,
                casesheetId: state.casesheetId
            });
            setCurrentAllocation({
                allocationId: state.allocationId,
                currentBedId: state.currentBedId
            });
        } else {
            toast({
                title: 'Error',
                description: 'Release information not found.',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
            navigate('/patient-examination');
        }
    }, [location, navigate, toast]);

    const handleReleaseBed = async () => {
        try {
            setReleasing(true);

            const releaseData = {
                release_notes: releaseNotes || `Bed released by ${user?.name || 'Staff'}`,
                release_time: new Date().toISOString()
            };

            const response = await fetch(`${BaseUrl}/bed-allocations/allocations/${currentAllocation.allocationId}/release`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(releaseData),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Failed to release bed');
            }

            toast({
                title: 'Success',
                description: 'Bed released successfully',
                status: 'success',
                duration: 3000,
                isClosable: true,
            });

            navigate('/patient-examination');

        } catch (error) {
            console.error('Release error:', error);
            toast({
                title: 'Error',
                description: error.message,
                status: 'error',
                duration: 5000,
                isClosable: true,
            });
        } finally {
            setReleasing(false);
            onClose();
        }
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
                                onClick={() => navigate(-1)}
                                mb={2}
                            >
                                Back
                            </Button>
                            <Heading size="xl" color="gray.800">
                                Release Bed
                            </Heading>
                            <Text color="gray.600">
                                Free up the current bed allocation
                            </Text>
                        </VStack>
                    </Flex>
                </Container>
            </Box>

            <Container maxW="4xl" py={8}>
                {/* Patient Information */}
                <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200" mb={6}>
                    <CardBody>
                        <HStack spacing={4}>
                            <Avatar
                                size="lg"
                                name={patientInfo?.patientName}
                                bg="blue.500"
                                color="white"
                            />
                            <Box>
                                <Text fontWeight="600" fontSize="lg" color="gray.800">
                                    {patientInfo?.patientName}
                                </Text>
                                <Text fontSize="sm" color="gray.600">
                                    Patient ID: {patientInfo?.patientId} • Casesheet ID: {patientInfo?.casesheetId}
                                </Text>
                            </Box>
                        </HStack>
                    </CardBody>
                </Card>

                {/* Current Allocation Details */}
                <Card bg="white" shadow="md" border="2px solid" borderColor="orange.200" mb={6}>
                    <CardHeader bg="orange.50" borderBottom="1px solid" borderColor="orange.200">
                        <Heading size="lg" color="orange.800">
                            <HStack spacing={3}>
                                <Icon as={Bed} />
                                <Text>Current Bed Allocation</Text>
                            </HStack>
                        </Heading>
                    </CardHeader>
                    <CardBody>
                        <VStack spacing={6} align="start">
                            <Alert status="warning" borderRadius="md">
                                <AlertIcon />
                                <Box>
                                    <AlertTitle>Release Bed Allocation</AlertTitle>
                                    <AlertDescription>
                                        This action will free up the current bed and mark the allocation as ended.
                                        The bed will become available for other patients.
                                    </AlertDescription>
                                </Box>
                            </Alert>

                            <Box
                                border="2px solid"
                                borderColor="orange.300"
                                borderRadius="lg"
                                p={6}
                                bg="orange.50"
                                width="100%"
                                textAlign="center"
                            >
                                <Text fontSize="2xl" fontWeight="bold" color="orange.700" mb={2}>
                                    Bed to be Released
                                </Text>
                                <Text fontSize="4xl" fontWeight="bold" color="orange.800" mb={3}>
                                    {/* You might want to fetch current bed details here */}
                                    Bed #{currentAllocation?.currentBedId}
                                </Text>
                                <Badge colorScheme="orange" variant="solid" fontSize="md" px={3} py={1}>
                                    Currently Allocated
                                </Badge>
                            </Box>

                            <FormControl>
                                <FormLabel fontSize="sm" fontWeight="medium">Release Notes (Optional)</FormLabel>
                                <Textarea
                                    placeholder="Add reason for release or any additional notes..."
                                    size="md"
                                    rows={4}
                                    value={releaseNotes}
                                    onChange={(e) => setReleaseNotes(e.target.value)}
                                    bg="white"
                                />
                            </FormControl>

                            <Button
                                colorScheme="orange"
                                leftIcon={<LogOut size={20} />}
                                onClick={onOpen}
                                size="lg"
                                width="100%"
                                height="60px"
                                fontSize="xl"
                            >
                                Release Bed
                            </Button>
                        </VStack>
                    </CardBody>
                </Card>
            </Container>

            {/* Confirmation Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="md">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader borderBottom="1px solid" borderColor="gray.200">
                        <HStack spacing={2}>
                            <Icon as={LogOut} color="orange.500" />
                            <Text>Confirm Bed Release</Text>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody py={6}>
                        <VStack spacing={4} align="stretch">
                            <Alert status="error" borderRadius="md">
                                <AlertIcon />
                                <Box>
                                    <AlertTitle>Final Confirmation</AlertTitle>
                                    <AlertDescription>
                                        Are you sure you want to release this bed? This action cannot be undone.
                                    </AlertDescription>
                                </Box>
                            </Alert>

                            <Box p={4} bg="gray.50" borderRadius="md">
                                <Text fontWeight="600" color="gray.800" mb={2}>Patient:</Text>
                                <Text color="gray.700">{patientInfo?.patientName}</Text>
                                
                                <Text fontWeight="600" color="gray.800" mt={4} mb={2}>Bed to Release:</Text>
                                <Text color="gray.700">Bed #{currentAllocation?.currentBedId}</Text>

                                {releaseNotes && (
                                    <>
                                        <Text fontWeight="600" color="gray.800" mt={4} mb={2}>Release Notes:</Text>
                                        <Text color="gray.700" fontStyle="italic">{releaseNotes}</Text>
                                    </>
                                )}
                            </Box>
                        </VStack>
                    </ModalBody>
                    <ModalFooter borderTop="1px solid" borderColor="gray.200">
                        <Button variant="outline" mr={3} onClick={onClose}>
                            Cancel
                        </Button>
                        <Button
                            colorScheme="orange"
                            onClick={handleReleaseBed}
                            isLoading={releasing}
                            loadingText="Releasing..."
                            leftIcon={<LogOut size={16} />}
                        >
                            Confirm Release
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    );
};

export default BedReleasePage;