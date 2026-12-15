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
    SimpleGrid,
    FormControl,
    FormLabel,
    Input,
    Textarea,
    Select,
    Card,
    CardBody,
    CardHeader,
    Alert,
    AlertIcon,
    Spinner,
    useToast,
    Badge,
    Divider,
    Wrap,
    WrapItem,
    Tag,
    TagLabel,
    TagCloseButton,
    IconButton,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
} from '@chakra-ui/react';
import { ArrowBackIcon, AddIcon, CheckIcon, EditIcon } from '@chakra-ui/icons';
import { useLocation, useNavigate } from 'react-router-dom';

const BaseUrl = import .meta.env.VITE_API_URL;

const IPDDischargeClearanceForm = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const toast = useToast();
    const { dischargeSummary } = location.state || {};
    
    const [existingClearance, setExistingClearance] = useState(null);
    const [loading, setLoading] = useState(false);
    const [fetchLoading, setFetchLoading] = useState(true);
    const [error, setError] = useState('');

    const [formData, setFormData] = useState({
        patient_id: '',
        admission_id: '',
        casesheet_id: '',
        disharge_id: '',
        discharge_date: new Date().toLocaleDateString("en-CA"),
        discharge_time: new Date().toTimeString().slice(0, 5),
        nursing_notes: [],
        remarks: '',
        cleared_by: 1
    });

    const [currentNursingNote, setCurrentNursingNote] = useState('');

    useEffect(() => {
        if (dischargeSummary) {
            // Pre-fill form with discharge summary data
            setFormData(prev => ({
                ...prev,
                patient_id: dischargeSummary.patient_id,
                admission_id: dischargeSummary.admission_id,
                casesheet_id: dischargeSummary.casesheet_id,
                disharge_id: dischargeSummary.summary_id,
                discharge_date: dischargeSummary.discharge_date.split('T')[0],
                discharge_time: dischargeSummary.discharge_time
            }));

            // Check if clearance already exists for this case sheet
            checkExistingClearance(dischargeSummary.casesheet_id);
        } else {
            navigate('/discharge-clearance');
        }
    }, [dischargeSummary, navigate]);

    const checkExistingClearance = async (casesheetId) => {
        try {
            setFetchLoading(true);
            const response = await fetch(`${BaseUrl}/ipd-discharge-clearances/casesheet/${casesheetId}`);
            const result = await response.json();

            if (result.success && result.data.length > 0) {
                // Take the first clearance (should be only one per case sheet)
                setExistingClearance(result.data[0]);
            }
        } catch (error) {
            console.error('Error checking clearance:', error);
            toast({
                title: 'Error',
                description: 'Failed to check existing clearance',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setFetchLoading(false);
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const addNursingNote = () => {
        if (currentNursingNote.trim()) {
            setFormData(prev => ({
                ...prev,
                nursing_notes: [...prev.nursing_notes, {
                    note: currentNursingNote.trim(),
                    timestamp: new Date().toISOString(),
                    type: 'general'
                }]
            }));
            setCurrentNursingNote('');
        }
    };

    const removeNursingNote = (index) => {
        setFormData(prev => ({
            ...prev,
            nursing_notes: prev.nursing_notes.filter((_, i) => i !== index)
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (existingClearance) {
            toast({
                title: 'Error',
                description: 'Clearance already exists for this case sheet',
                status: 'error',
                duration: 5000,
                isClosable: true,
            });
            return;
        }

        setLoading(true);
        setError('');

        try {
            const response = await fetch(`${BaseUrl}/ipd-discharge-clearances`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (data.success) {
                toast({
                    title: 'Success',
                    description: 'IPD discharge clearance created successfully',
                    status: 'success',
                    duration: 5000,
                    isClosable: true,
                });
                // Refresh the existing clearance
                await checkExistingClearance(dischargeSummary.casesheet_id);
            } else {
                throw new Error(data.message || 'Failed to create discharge clearance');
            }
        } catch (err) {
            setError(err.message);
            toast({
                title: 'Error',
                description: err.message,
                status: 'error',
                duration: 5000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    const handleKeyPress = (e, callback) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            callback();
        }
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const formatTime = (timeString) => {
        if (!timeString) return 'N/A';
        return new Date(`2000-01-01T${timeString}`).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
    };

    if (!dischargeSummary) {
        return (
            <Container maxW="container.xl" py={8}>
                <Alert status="error">
                    <AlertIcon />
                    No discharge summary data found. Please select a patient first.
                </Alert>
            </Container>
        );
    }

    if (fetchLoading) {
        return (
            <Container maxW="container.xl" py={8}>
                <Flex justify="center" align="center" minH="50vh">
                    <VStack spacing={4}>
                        <Spinner size="xl" color="blue.500" />
                        <Text color="gray.600">Checking clearance status...</Text>
                    </VStack>
                </Flex>
            </Container>
        );
    }

    return (
        <Box minH="100vh" bg="gray.50" py={8}>
            <Container maxW="6xl">
                {/* Header */}
                <Card mb={6} shadow="md" border="1px" borderColor="gray.200">
                    <CardHeader 
                        bg={existingClearance ? "green.50" : "blue.50"} 
                        borderBottom="1px" 
                        borderColor="gray.200"
                    >
                        <Flex justify="space-between" align="center">
                            <VStack align="start" spacing={1}>
                                <Heading size="lg" color="gray.800" fontWeight="semibold">
                                    IPD Discharge Clearance
                                </Heading>
                                <Text color="gray.600">
                                    {dischargeSummary.patient_first_name} {dischargeSummary.patient_last_name} - 
                                    Case Sheet: {dischargeSummary.casesheet_id}
                                    {existingClearance && (
                                        <Badge ml={2} colorScheme="green" fontSize="sm">Clearance Completed</Badge>
                                    )}
                                </Text>
                            </VStack>
                            <Button
                                leftIcon={<ArrowBackIcon />}
                                variant="outline"
                                onClick={() => navigate('/discharge-clearance')}
                                size="md"
                            >
                                Back to List
                            </Button>
                        </Flex>
                    </CardHeader>
                </Card>

                {/* Patient Information */}
                <Card mb={6} shadow="sm" border="1px" borderColor="gray.200">
                    <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                        <Heading size="md" color="gray.800">
                            Patient Information
                        </Heading>
                    </CardHeader>
                    <CardBody>
                        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} gap={4}>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Patient Name</Text>
                                <Text fontWeight="semibold">{dischargeSummary.patient_first_name} {dischargeSummary.patient_last_name}</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Age / Gender</Text>
                                <Text>{Math.floor((new Date() - new Date(dischargeSummary.date_of_birth)) / (365.25 * 24 * 60 * 60 * 1000))} years / {dischargeSummary.gender}</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Blood Group</Text>
                                <Text>{dischargeSummary.blood_group || 'Not specified'}</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Admission ID</Text>
                                <Text>#{dischargeSummary.admission_id}</Text>
                            </VStack>
                        </SimpleGrid>
                    </CardBody>
                </Card>

                {existingClearance ? (
                    /* EXISTING CLEARANCE VIEW */
                    <>
                        <Alert status="success" mb={6} borderRadius="md">
                            <AlertIcon />
                            Discharge clearance has already been completed for this patient.
                        </Alert>

                        <Card shadow="md" border="1px" borderColor="gray.200">
                            <CardHeader bg="green.50" borderBottom="1px" borderColor="gray.200">
                                <Flex justify="space-between" align="center">
                                    <VStack align="start" spacing={1}>
                                        <Heading size="md" color="green.700">
                                            Discharge Clearance #{existingClearance.clearance_id}
                                        </Heading>
                                        <Text fontSize="sm" color="gray.600">
                                            Cleared by {existingClearance.cleared_by_first_name} {existingClearance.cleared_by_last_name} 
                                            ({existingClearance.cleared_by_designation})
                                        </Text>
                                    </VStack>
                                    <Badge colorScheme="green" fontSize="lg" px={3} py={1} borderRadius="md">
                                        CLEARANCE COMPLETED
                                    </Badge>
                                </Flex>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={6} align="stretch">
                                    {/* Clearance Details */}
                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={6}>
                                        <Card shadow="sm" border="1px" borderColor="gray.200">
                                            <CardHeader bg="gray.50" py={3}>
                                                <Heading size="sm" color="gray.700">Clearance Information</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <VStack align="start" spacing={3}>
                                                    <HStack justify="space-between" w="100%">
                                                        <Text fontSize="sm" color="gray.600">Clearance ID:</Text>
                                                        <Text fontWeight="semibold">#{existingClearance.clearance_id}</Text>
                                                    </HStack>
                                                    <HStack justify="space-between" w="100%">
                                                        <Text fontSize="sm" color="gray.600">Discharge Date:</Text>
                                                        <Text fontWeight="semibold">{formatDate(existingClearance.discharge_date)}</Text>
                                                    </HStack>
                                                    <HStack justify="space-between" w="100%">
                                                        <Text fontSize="sm" color="gray.600">Discharge Time:</Text>
                                                        <Text fontWeight="semibold">{formatTime(existingClearance.discharge_time)}</Text>
                                                    </HStack>
                                                    <HStack justify="space-between" w="100%">
                                                        <Text fontSize="sm" color="gray.600">Created On:</Text>
                                                        <Text fontWeight="semibold">{formatDate(existingClearance.created_at)}</Text>
                                                    </HStack>
                                                </VStack>
                                            </CardBody>
                                        </Card>

                                        <Card shadow="sm" border="1px" borderColor="gray.200">
                                            <CardHeader bg="gray.50" py={3}>
                                                <Heading size="sm" color="gray.700">Discharge Summary</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <VStack align="start" spacing={3}>
                                                    <HStack justify="space-between" w="100%">
                                                        <Text fontSize="sm" color="gray.600">Discharge Type:</Text>
                                                        <Badge colorScheme="blue">{existingClearance.discharge_type}</Badge>
                                                    </HStack>
                                                    <HStack justify="space-between" w="100%">
                                                        <Text fontSize="sm" color="gray.600">Condition:</Text>
                                                        <Badge colorScheme="green">{existingClearance.condition_at_discharge}</Badge>
                                                    </HStack>
                                                    <HStack justify="space-between" w="100%">
                                                        <Text fontSize="sm" color="gray.600">Summary ID:</Text>
                                                        <Text fontWeight="semibold">#{existingClearance.disharge_id}</Text>
                                                    </HStack>
                                                </VStack>
                                            </CardBody>
                                        </Card>

                                        <Card shadow="sm" border="1px" borderColor="gray.200">
                                            <CardHeader bg="gray.50" py={3}>
                                                <Heading size="sm" color="gray.700">Cleared By</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <VStack align="start" spacing={3}>
                                                    <HStack justify="space-between" w="100%">
                                                        <Text fontSize="sm" color="gray.600">Name:</Text>
                                                        <Text fontWeight="semibold">{existingClearance.cleared_by_first_name} {existingClearance.cleared_by_last_name}</Text>
                                                    </HStack>
                                                    <HStack justify="space-between" w="100%">
                                                        <Text fontSize="sm" color="gray.600">Designation:</Text>
                                                        <Text fontWeight="semibold">{existingClearance.cleared_by_designation}</Text>
                                                    </HStack>
                                                </VStack>
                                            </CardBody>
                                        </Card>
                                    </SimpleGrid>

                                    {/* Remarks */}
                                    {existingClearance.remarks && (
                                        <Card shadow="sm" border="1px" borderColor="gray.200">
                                            <CardHeader bg="gray.50" borderBottom="1px" borderColor="gray.200">
                                                <Heading size="sm" color="gray.700">Remarks</Heading>
                                            </CardHeader>
                                            <CardBody>
                                                <Text color="gray.700" whiteSpace="pre-wrap">{existingClearance.remarks}</Text>
                                            </CardBody>
                                        </Card>
                                    )}

                                    {/* Nursing Notes */}
                                    <Card shadow="sm" border="1px" borderColor="gray.200">
                                        <CardHeader bg="gray.50" borderBottom="1px" borderColor="gray.200">
                                            <Heading size="sm" color="gray.700">
                                                Nursing Notes {existingClearance.nursing_notes && existingClearance.nursing_notes.length > 0 && 
                                                    `(${existingClearance.nursing_notes.length})`
                                                }
                                            </Heading>
                                        </CardHeader>
                                        <CardBody>
                                            {existingClearance.nursing_notes && existingClearance.nursing_notes.length > 0 ? (
                                                <VStack align="start" spacing={3}>
                                                    {existingClearance.nursing_notes.map((note, index) => (
                                                        <HStack key={index} spacing={3} bg="blue.50" p={3} borderRadius="md" w="100%">
                                                            <CheckIcon color="green.500" size={16} />
                                                            <Text fontSize="sm">{note.note || note}</Text>
                                                        </HStack>
                                                    ))}
                                                </VStack>
                                            ) : (
                                                <Text color="gray.500" fontStyle="italic">No nursing notes recorded</Text>
                                            )}
                                        </CardBody>
                                    </Card>
                                </VStack>
                            </CardBody>
                        </Card>
                    </>
                ) : (
                    /* CLEARANCE FORM */
                    <form onSubmit={handleSubmit}>
                        <VStack spacing={6} align="stretch">
                            {error && (
                                <Alert status="error">
                                    <AlertIcon />
                                    {error}
                                </Alert>
                            )}

                            {/* Discharge Details */}
                            <Card shadow="sm" border="1px" borderColor="gray.200">
                                <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                    <Heading size="md" color="gray.800">
                                        Clearance Details
                                    </Heading>
                                </CardHeader>
                                <CardBody>
                                    <SimpleGrid columns={{ base: 1, md: 2 }} gap={6}>
                                        <FormControl isRequired>
                                            <FormLabel color="gray.700" fontWeight="medium">Discharge Date</FormLabel>
                                            <Input
                                                type="date"
                                                name="discharge_date"
                                                value={formData.discharge_date}
                                                onChange={handleInputChange}
                                                borderColor="gray.300"
                                            />
                                        </FormControl>

                                        <FormControl isRequired>
                                            <FormLabel color="gray.700" fontWeight="medium">Discharge Time</FormLabel>
                                            <Input
                                                type="time"
                                                name="discharge_time"
                                                value={formData.discharge_time}
                                                onChange={handleInputChange}
                                                borderColor="gray.300"
                                            />
                                        </FormControl>
                                    </SimpleGrid>
                                </CardBody>
                            </Card>

                            {/* Nursing Notes */}
                            <Card shadow="sm" border="1px" borderColor="gray.200">
                                <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                    <Heading size="md" color="gray.800">
                                        Nursing Notes
                                    </Heading>
                                </CardHeader>
                                <CardBody>
                                    <VStack spacing={4} align="stretch">
                                        <FormControl>
                                            <FormLabel color="gray.700" fontWeight="medium">Add Nursing Note</FormLabel>
                                            <HStack>
                                                <Input
                                                    value={currentNursingNote}
                                                    onChange={(e) => setCurrentNursingNote(e.target.value)}
                                                    onKeyPress={(e) => handleKeyPress(e, addNursingNote)}
                                                    placeholder="Enter nursing note (e.g., Vital signs stable, patient ambulating well)"
                                                    borderColor="gray.300"
                                                />
                                                <IconButton
                                                    icon={<AddIcon />}
                                                    colorScheme="blue"
                                                    onClick={addNursingNote}
                                                    aria-label="Add nursing note"
                                                />
                                            </HStack>
                                        </FormControl>

                                        {formData.nursing_notes.length > 0 && (
                                            <Box>
                                                <Text fontSize="sm" color="gray.600" mb={2} fontWeight="medium">
                                                    Nursing Notes ({formData.nursing_notes.length})
                                                </Text>
                                                <Wrap spacing={2}>
                                                    {formData.nursing_notes.map((note, index) => (
                                                        <WrapItem key={index}>
                                                            <Tag size="md" colorScheme="blue" borderRadius="md">
                                                                <TagLabel>{note.note || note}</TagLabel>
                                                                <TagCloseButton onClick={() => removeNursingNote(index)} />
                                                            </Tag>
                                                        </WrapItem>
                                                    ))}
                                                </Wrap>
                                            </Box>
                                        )}
                                    </VStack>
                                </CardBody>
                            </Card>

                            {/* Remarks */}
                            <Card shadow="sm" border="1px" borderColor="gray.200">
                                <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                    <Heading size="md" color="gray.800">
                                        Final Remarks
                                    </Heading>
                                </CardHeader>
                                <CardBody>
                                    <FormControl>
                                        <FormLabel color="gray.700" fontWeight="medium">Remarks</FormLabel>
                                        <Textarea
                                            name="remarks"
                                            value={formData.remarks}
                                            onChange={handleInputChange}
                                            placeholder="Enter any final remarks or special instructions..."
                                            rows={4}
                                            borderColor="gray.300"
                                        />
                                    </FormControl>
                                </CardBody>
                            </Card>

                            {/* Action Buttons */}
                            <Card shadow="sm" border="1px" borderColor="gray.200">
                                <CardBody>
                                    <Flex justify="space-between" align="center">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => navigate('/discharge-clearance')}
                                            size="lg"
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            type="submit"
                                            colorScheme="blue"
                                            size="lg"
                                            isLoading={loading}
                                            loadingText="Creating Clearance..."
                                            rightIcon={<CheckIcon />}
                                        >
                                            Complete Clearance
                                        </Button>
                                    </Flex>
                                </CardBody>
                            </Card>
                        </VStack>
                    </form>
                )}
            </Container>
        </Box>
    );
};

export default IPDDischargeClearanceForm;