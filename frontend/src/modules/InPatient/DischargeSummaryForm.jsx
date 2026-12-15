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
    Checkbox,
    Card,
    CardBody,
    CardHeader,
    Alert,
    AlertIcon,
    Spinner,
    useToast,
    Badge,
    Wrap,
    WrapItem,
    Tag,
    TagLabel,
    TagCloseButton,
    IconButton,
    Divider,
} from '@chakra-ui/react';
import { ArrowBackIcon, AddIcon, EditIcon } from '@chakra-ui/icons';
import { useLocation, useNavigate } from 'react-router-dom';

const BaseUrl = import .meta.env.VITE_API_URL;

const DischargeSummaryForm = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const toast = useToast();
    const { admissionData } = location.state || {};
    
    const [existingSummary, setExistingSummary] = useState(null);
    const [loading, setLoading] = useState(false);
    const [fetchLoading, setFetchLoading] = useState(true);
    const [error, setError] = useState('');

    const [formData, setFormData] = useState({
        patient_id: '',
        casesheet_id: '',
        admission_id: '',
        bed_id: '',
        admission_time: '',
        discharge_date: new Date().toLocaleDateString("en-CA"),
        discharge_time: new Date().toTimeString().slice(0, 5),
        discharge_type: '',
        length_of_stay_days: 0,
        length_of_stay_hours: 0,
        final_diagnosis_text: [],
        procedures_done: [],
        condition_at_discharge: '',
        treatment_summary: '',
        advice_on_discharge: '',
        follow_up_required: false,
        follow_up_date: '',
        procedures_performed: [],
        medications_prescribed: [],
        follow_up_instructions: '',
        created_by: 1
    });

    const [currentDiagnosis, setCurrentDiagnosis] = useState('');
    const [currentProcedure, setCurrentProcedure] = useState('');
    const [currentMedication, setCurrentMedication] = useState('');

    useEffect(() => {
        if (admissionData) {
            // Calculate length of stay
            const admissionDate = new Date(admissionData.admission_time);
            const today = new Date();
            const lengthOfStay = Math.max(1, Math.floor((today - admissionDate) / (1000 * 60 * 60 * 24)));
            
            // Calculate total hours of stay
            const diffMilliseconds = today - admissionDate;
            const totalHoursOfStay = Math.floor(diffMilliseconds / (1000 * 60 * 60));

            // Pre-fill form with admission data
            setFormData(prev => ({
                ...prev,
                patient_id: admissionData.patient_id,
                casesheet_id: admissionData.case_sheet_id,
                admission_id: admissionData.admission_id,
                bed_id: admissionData.bed_id || null,
                admission_time: admissionData.admission_time || new Date().toISOString(),
                length_of_stay_days: lengthOfStay,
                length_of_stay_hours: totalHoursOfStay
            }));

            // Fetch existing discharge summaries for this case sheet
            fetchExistingSummary(admissionData.case_sheet_id);
        } else {
            navigate('/active-admissions');
        }
    }, [admissionData, navigate]);

    const fetchExistingSummary = async (casesheetId) => {
        try {
            setFetchLoading(true);
            const response = await fetch(`${BaseUrl}/discharge-summaries/casesheets/${casesheetId}`);
            const result = await response.json();

            if (result.success && result.data.length > 0) {
                setExistingSummary(result.data[0]); // Take the first summary
            }
        } catch (error) {
            console.error('Error fetching discharge summary:', error);
        } finally {
            setFetchLoading(false);
        }
    };

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const addDiagnosis = () => {
        if (currentDiagnosis.trim()) {
            setFormData(prev => ({
                ...prev,
                final_diagnosis_text: [...prev.final_diagnosis_text, currentDiagnosis.trim()]
            }));
            setCurrentDiagnosis('');
        }
    };

    const removeDiagnosis = (index) => {
        setFormData(prev => ({
            ...prev,
            final_diagnosis_text: prev.final_diagnosis_text.filter((_, i) => i !== index)
        }));
    };

    const addProcedure = () => {
        if (currentProcedure.trim()) {
            setFormData(prev => ({
                ...prev,
                procedures_performed: [...prev.procedures_performed, currentProcedure.trim()]
            }));
            setCurrentProcedure('');
        }
    };

    const removeProcedure = (index) => {
        setFormData(prev => ({
            ...prev,
            procedures_performed: prev.procedures_performed.filter((_, i) => i !== index)
        }));
    };

    const addMedication = () => {
        if (currentMedication.trim()) {
            setFormData(prev => ({
                ...prev,
                medications_prescribed: [...prev.medications_prescribed, currentMedication.trim()]
            }));
            setCurrentMedication('');
        }
    };

    const removeMedication = (index) => {
        setFormData(prev => ({
            ...prev,
            medications_prescribed: prev.medications_prescribed.filter((_, i) => i !== index)
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // Check if discharge summary already exists
        if (existingSummary) {
            toast({
                title: 'Error',
                description: 'A discharge summary already exists for this case sheet',
                status: 'error',
                duration: 5000,
                isClosable: true,
            });
            return;
        }

        setLoading(true);
        setError('');

        try {
            const response = await fetch(`${BaseUrl}/discharge-summaries`, {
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
                    description: 'Discharge summary created successfully',
                    status: 'success',
                    duration: 5000,
                    isClosable: true,
                });
                // Refresh the existing summary
                await fetchExistingSummary(admissionData.case_sheet_id);
            } else {
                throw new Error(data.message || 'Failed to create discharge summary');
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
            day: 'numeric'
        });
    };

    const calculateHoursOfStay = () => {
        if (!admissionData || !admissionData.admission_time) return 0;
        const admissionDate = new Date(admissionData.admission_time);
        const now = new Date();
        const diffMilliseconds = now - admissionDate;
        const totalHours = Math.floor(diffMilliseconds / (1000 * 60 * 60));
        return totalHours; // Return total hours for display
    };

    if (!admissionData) {
        return (
            <Container maxW="container.xl" py={8}>
                <Alert status="error">
                    <AlertIcon />
                    No admission data found. Please select a patient first.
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
                        <Text>Loading discharge information...</Text>
                    </VStack>
                </Flex>
            </Container>
        );
    }

    return (
        <Box minH="100vh" bg="gray.50" py={8}>
            <Container maxW="6xl">
                {/* Header */}
                <Card mb={6} shadow="md">
                    <CardHeader bg="blue.600" color="white" borderTopRadius="md">
                        <Flex justify="space-between" align="center">
                            <VStack align="start" spacing={1}>
                                <Heading size="lg">Discharge Summary</Heading>
                                <Text fontSize="sm" opacity={0.9}>
                                    {admissionData.patient_name} - Case Sheet: {admissionData.case_sheet_id}
                                    {existingSummary && (
                                        <Badge ml={2} colorScheme="green">Completed</Badge>
                                    )}
                                </Text>
                            </VStack>
                            <Button
                                leftIcon={<ArrowBackIcon />}
                                variant="outline"
                                color="white"
                                _hover={{ bg: 'blue.700' }}
                                onClick={() => navigate('/active-admissions')}
                            >
                                Back to List
                            </Button>
                        </Flex>
                    </CardHeader>
                </Card>

                {/* Patient Information Card */}
                <Card mb={6} shadow="sm">
                    <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                        <Heading size="md" color="gray.700">
                            Patient Information
                        </Heading>
                    </CardHeader>
                    <CardBody>
                        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} gap={4}>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Patient Name</Text>
                                <Text fontWeight="semibold">{admissionData.patient_name}</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Age / Gender</Text>
                                <Text>{admissionData.age} years / {admissionData.gender}</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Blood Group</Text>
                                <Text>{admissionData.blood_group || 'Not specified'}</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Admission ID</Text>
                                <Text>{admissionData.admission_id}</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Admission Date</Text>
                                <Text>{new Date(admissionData.admission_time).toLocaleDateString()}</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Admission Time</Text>
                                <Text>{new Date(admissionData.admission_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Location</Text>
                                <Text fontSize="sm">{admissionData.complete_location}</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Bed ID</Text>
                                <Text>{admissionData.bed_id || 'Not assigned'}</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Bed Number</Text>
                                <Text>{admissionData.bed_number ? `${admissionData.bed_number} (${admissionData.bed_type})` : 'Not assigned'}</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Length of Stay</Text>
                                <Text>{formData.length_of_stay_days} days</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Hours of Stay</Text>
                                <Text>{calculateHoursOfStay()} hours</Text>
                            </VStack>
                            <VStack align="start" spacing={1}>
                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Case Sheet</Text>
                                <Text>{admissionData.case_sheet_id}</Text>
                            </VStack>
                        </SimpleGrid>
                    </CardBody>
                </Card>

                {existingSummary ? (
                    /* EXISTING DISCHARGE SUMMARY VIEW */
                    <Card shadow="md">
                        <CardHeader bg="green.50" borderBottom="1px" borderColor="gray.200">
                            <Flex justify="space-between" align="center">
                                <VStack align="start" spacing={1}>
                                    <Heading size="md" color="green.700">
                                        Discharge Summary #{existingSummary.summary_id}
                                    </Heading>
                                    <Text fontSize="sm" color="gray.600">
                                        Created by {existingSummary.created_by_first_name} {existingSummary.created_by_last_name} on {formatDate(existingSummary.created_at)}
                                    </Text>
                                </VStack>
                                <Badge colorScheme="green" fontSize="lg" px={3} py={1}>
                                    COMPLETED
                                </Badge>
                            </Flex>
                        </CardHeader>
                        <CardBody>
                            <VStack spacing={6} align="stretch">
                                {/* Discharge Details */}
                                <Card shadow="sm">
                                    <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                        <Heading size="md" color="gray.700">
                                            Discharge Details
                                        </Heading>
                                    </CardHeader>
                                    <CardBody>
                                        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={4}>
                                            <VStack align="start" spacing={1}>
                                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Discharge Date</Text>
                                                <Text fontWeight="semibold">{formatDate(existingSummary.discharge_date)}</Text>
                                            </VStack>
                                            <VStack align="start" spacing={1}>
                                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Discharge Time</Text>
                                                <Text fontWeight="semibold">{existingSummary.discharge_time}</Text>
                                            </VStack>
                                            <VStack align="start" spacing={1}>
                                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Discharge Type</Text>
                                                <Badge colorScheme="blue" fontSize="md">{existingSummary.discharge_type}</Badge>
                                            </VStack>
                                            <VStack align="start" spacing={1}>
                                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Length of Stay</Text>
                                                <Text fontWeight="semibold">{existingSummary.length_of_stay_days} days</Text>
                                            </VStack>
                                            <VStack align="start" spacing={1}>
                                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Condition at Discharge</Text>
                                                <Badge 
                                                    colorScheme={
                                                        existingSummary.condition_at_discharge === 'Stable' ? 'green' :
                                                        existingSummary.condition_at_discharge === 'Improved' ? 'blue' :
                                                        existingSummary.condition_at_discharge === 'Critical' ? 'red' : 'orange'
                                                    }
                                                    fontSize="md"
                                                >
                                                    {existingSummary.condition_at_discharge}
                                                </Badge>
                                            </VStack>
                                            <VStack align="start" spacing={1}>
                                                <Text fontSize="sm" color="gray.600" fontWeight="medium">Follow-up Required</Text>
                                                <Badge colorScheme={existingSummary.follow_up_required ? 'orange' : 'gray'} fontSize="md">
                                                    {existingSummary.follow_up_required ? 'Yes' : 'No'}
                                                </Badge>
                                            </VStack>
                                        </SimpleGrid>
                                    </CardBody>
                                </Card>

                                {/* Final Diagnosis */}
                                {existingSummary.final_diagnosis_text && existingSummary.final_diagnosis_text.length > 0 && (
                                    <Card shadow="sm">
                                        <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                            <Heading size="md" color="gray.700">
                                                Final Diagnosis
                                            </Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <Wrap spacing={3}>
                                                {existingSummary.final_diagnosis_text.map((diagnosis, index) => (
                                                    <Badge key={index} colorScheme="blue" fontSize="md" px={3} py={1}>
                                                        {diagnosis}
                                                    </Badge>
                                                ))}
                                            </Wrap>
                                        </CardBody>
                                    </Card>
                                )}

                                {/* Treatment Summary */}
                                {existingSummary.treatment_summary && (
                                    <Card shadow="sm">
                                        <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                            <Heading size="md" color="gray.700">
                                                Treatment Summary
                                            </Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <Text whiteSpace="pre-wrap">{existingSummary.treatment_summary}</Text>
                                        </CardBody>
                                    </Card>
                                )}

                                {/* Procedures Performed */}
                                {existingSummary.procedures_performed && existingSummary.procedures_performed.length > 0 && (
                                    <Card shadow="sm">
                                        <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                            <Heading size="md" color="gray.700">
                                                Procedures Performed
                                            </Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack align="start" spacing={2}>
                                                {existingSummary.procedures_performed.map((procedure, index) => (
                                                    <HStack key={index} spacing={3}>
                                                        <Text>•</Text>
                                                        <Text>{procedure}</Text>
                                                    </HStack>
                                                ))}
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                )}

                                {/* Medications */}
                                {existingSummary.medications_prescribed && existingSummary.medications_prescribed.length > 0 && (
                                    <Card shadow="sm">
                                        <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                            <Heading size="md" color="gray.700">
                                                Discharge Medications
                                            </Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <VStack align="start" spacing={2}>
                                                {existingSummary.medications_prescribed.map((medication, index) => (
                                                    <HStack key={index} spacing={3}>
                                                        <Text>•</Text>
                                                        <Text>{medication}</Text>
                                                    </HStack>
                                                ))}
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                )}

                                {/* Discharge Advice */}
                                {existingSummary.advice_on_discharge && (
                                    <Card shadow="sm">
                                        <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                            <Heading size="md" color="gray.700">
                                                Discharge Advice
                                            </Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <Text whiteSpace="pre-wrap">{existingSummary.advice_on_discharge}</Text>
                                        </CardBody>
                                    </Card>
                                )}

                                {/* Follow-up Information */}
                                {existingSummary.follow_up_required && (
                                    <Card shadow="sm">
                                        <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                            <Heading size="md" color="gray.700">
                                                Follow-up Information
                                            </Heading>
                                        </CardHeader>
                                        <CardBody>
                                            <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
                                                {existingSummary.follow_up_date && (
                                                    <VStack align="start" spacing={1}>
                                                        <Text fontSize="sm" color="gray.600" fontWeight="medium">Follow-up Date</Text>
                                                        <Text fontWeight="semibold">{formatDate(existingSummary.follow_up_date)}</Text>
                                                    </VStack>
                                                )}
                                                {existingSummary.follow_up_instructions && (
                                                    <VStack align="start" spacing={1}>
                                                        <Text fontSize="sm" color="gray.600" fontWeight="medium">Follow-up Instructions</Text>
                                                        <Text whiteSpace="pre-wrap">{existingSummary.follow_up_instructions}</Text>
                                                    </VStack>
                                                )}
                                            </SimpleGrid>
                                        </CardBody>
                                    </Card>
                                )}
                            </VStack>
                        </CardBody>
                    </Card>
                ) : (
                    /* DISCHARGE SUMMARY FORM */
                    <form onSubmit={handleSubmit}>
                        <VStack spacing={6} align="stretch">
                            {error && (
                                <Alert status="error">
                                    <AlertIcon />
                                    {error}
                                </Alert>
                            )}

                            {/* Discharge Details Section */}
                            <Card shadow="sm">
                                <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                    <Heading size="md" color="gray.700">
                                        Discharge Details
                                    </Heading>
                                </CardHeader>
                                <CardBody>
                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={6}>
                                        <FormControl isRequired>
                                            <FormLabel>Discharge Date</FormLabel>
                                            <Input
                                                type="date"
                                                name="discharge_date"
                                                value={formData.discharge_date}
                                                onChange={handleInputChange}
                                            />
                                        </FormControl>

                                        <FormControl isRequired>
                                            <FormLabel>Discharge Time</FormLabel>
                                            <Input
                                                type="time"
                                                name="discharge_time"
                                                value={formData.discharge_time}
                                                onChange={handleInputChange}
                                            />
                                        </FormControl>

                                        <FormControl isRequired>
                                            <FormLabel>Discharge Type</FormLabel>
                                            <Select
                                                name="discharge_type"
                                                value={formData.discharge_type}
                                                onChange={handleInputChange}
                                                placeholder="Select discharge type"
                                            >
                                                <option value="Routine">Routine Discharge</option>
                                                <option value="Against Medical Advice">Against Medical Advice (AMA)</option>
                                                <option value="Referred">Referred to Another Facility</option>
                                                <option value="Absconded">Absconded</option>
                                                <option value="LAMA">Left Against Medical Advice (LAMA)</option>
                                                <option value="Death">Death</option>
                                                <option value="Transfer">Transfer to Another Unit</option>
                                            </Select>
                                        </FormControl>

                                        <FormControl isRequired>
                                            <FormLabel>Condition at Discharge</FormLabel>
                                            <Select
                                                name="condition_at_discharge"
                                                value={formData.condition_at_discharge}
                                                onChange={handleInputChange}
                                                placeholder="Select condition"
                                            >
                                                <option value="Stable">Stable</option>
                                                <option value="Improved">Improved</option>
                                                <option value="Unchanged">Unchanged</option>
                                                <option value="Worsened">Worsened</option>
                                                <option value="Critical">Critical</option>
                                                <option value="Expired">Expired</option>
                                            </Select>
                                        </FormControl>

                                        <FormControl isRequired>
                                            <FormLabel>Length of Stay (Days)</FormLabel>
                                            <Input
                                                type="number"
                                                name="length_of_stay_days"
                                                value={formData.length_of_stay_days}
                                                onChange={handleInputChange}
                                                min="1"
                                            />
                                        </FormControl>
                                    </SimpleGrid>
                                </CardBody>
                            </Card>

                            {/* Final Diagnosis Section */}
                            <Card shadow="sm">
                                <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                    <Heading size="md" color="gray.700">
                                        Final Diagnosis
                                    </Heading>
                                </CardHeader>
                                <CardBody>
                                    <VStack spacing={4} align="stretch">
                                        <FormControl>
                                            <FormLabel>Add Diagnosis</FormLabel>
                                            <HStack>
                                                <Input
                                                    value={currentDiagnosis}
                                                    onChange={(e) => setCurrentDiagnosis(e.target.value)}
                                                    onKeyPress={(e) => handleKeyPress(e, addDiagnosis)}
                                                    placeholder="Enter diagnosis (e.g., Acute Myocardial Infarction)"
                                                />
                                                <IconButton
                                                    icon={<AddIcon />}
                                                    colorScheme="blue"
                                                    onClick={addDiagnosis}
                                                    aria-label="Add diagnosis"
                                                />
                                            </HStack>
                                        </FormControl>

                                        {formData.final_diagnosis_text.length > 0 && (
                                            <Box>
                                                <Text fontSize="sm" color="gray.600" mb={2}>
                                                    Final Diagnoses ({formData.final_diagnosis_text.length})
                                                </Text>
                                                <Wrap spacing={2}>
                                                    {formData.final_diagnosis_text.map((diagnosis, index) => (
                                                        <WrapItem key={index}>
                                                            <Tag size="md" colorScheme="blue" borderRadius="full">
                                                                <TagLabel>{diagnosis}</TagLabel>
                                                                <TagCloseButton onClick={() => removeDiagnosis(index)} />
                                                            </Tag>
                                                        </WrapItem>
                                                    ))}
                                                </Wrap>
                                            </Box>
                                        )}
                                    </VStack>
                                </CardBody>
                            </Card>

                            {/* Treatment Summary Section */}
                            <Card shadow="sm">
                                <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                    <Heading size="md" color="gray.700">
                                        Treatment Summary
                                    </Heading>
                                </CardHeader>
                                <CardBody>
                                    <FormControl isRequired>
                                        <FormLabel>Summary of Hospital Course</FormLabel>
                                        <Textarea
                                            name="treatment_summary"
                                            value={formData.treatment_summary}
                                            onChange={handleInputChange}
                                            placeholder="Describe the hospital course, treatments provided, response to treatment, procedures performed, and overall management..."
                                            rows={6}
                                        />
                                    </FormControl>
                                </CardBody>
                            </Card>

                            {/* Procedures Performed Section */}
                            <Card shadow="sm">
                                <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                    <Heading size="md" color="gray.700">
                                        Procedures Performed
                                    </Heading>
                                </CardHeader>
                                <CardBody>
                                    <VStack spacing={4} align="stretch">
                                        <FormControl>
                                            <FormLabel>Add Procedure</FormLabel>
                                            <HStack>
                                                <Input
                                                    value={currentProcedure}
                                                    onChange={(e) => setCurrentProcedure(e.target.value)}
                                                    onKeyPress={(e) => handleKeyPress(e, addProcedure)}
                                                    placeholder="Enter procedure (e.g., Coronary Angiography)"
                                                />
                                                <IconButton
                                                    icon={<AddIcon />}
                                                    colorScheme="green"
                                                    onClick={addProcedure}
                                                    aria-label="Add procedure"
                                                />
                                            </HStack>
                                        </FormControl>

                                        {formData.procedures_performed.length > 0 && (
                                            <Box>
                                                <Text fontSize="sm" color="gray.600" mb={2}>
                                                    Procedures ({formData.procedures_performed.length})
                                                </Text>
                                                <Wrap spacing={2}>
                                                    {formData.procedures_performed.map((procedure, index) => (
                                                        <WrapItem key={index}>
                                                            <Tag size="md" colorScheme="green" borderRadius="full">
                                                                <TagLabel>{procedure}</TagLabel>
                                                                <TagCloseButton onClick={() => removeProcedure(index)} />
                                                            </Tag>
                                                        </WrapItem>
                                                    ))}
                                                </Wrap>
                                            </Box>
                                        )}
                                    </VStack>
                                </CardBody>
                            </Card>

                            {/* Medications Section */}
                            <Card shadow="sm">
                                <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                    <Heading size="md" color="gray.700">
                                        Discharge Medications
                                    </Heading>
                                </CardHeader>
                                <CardBody>
                                    <VStack spacing={4} align="stretch">
                                        <FormControl>
                                            <FormLabel>Add Medication</FormLabel>
                                            <HStack>
                                                <Input
                                                    value={currentMedication}
                                                    onChange={(e) => setCurrentMedication(e.target.value)}
                                                    onKeyPress={(e) => handleKeyPress(e, addMedication)}
                                                    placeholder="Enter medication with dosage (e.g., Aspirin 75mg OD)"
                                                />
                                                <IconButton
                                                    icon={<AddIcon />}
                                                    colorScheme="orange"
                                                    onClick={addMedication}
                                                    aria-label="Add medication"
                                                />
                                            </HStack>
                                        </FormControl>

                                        {formData.medications_prescribed.length > 0 && (
                                            <Box>
                                                <Text fontSize="sm" color="gray.600" mb={2}>
                                                    Medications ({formData.medications_prescribed.length})
                                                </Text>
                                                <Wrap spacing={2}>
                                                    {formData.medications_prescribed.map((medication, index) => (
                                                        <WrapItem key={index}>
                                                            <Tag size="md" colorScheme="orange" borderRadius="full">
                                                                <TagLabel>{medication}</TagLabel>
                                                                <TagCloseButton onClick={() => removeMedication(index)} />
                                                            </Tag>
                                                        </WrapItem>
                                                    ))}
                                                </Wrap>
                                            </Box>
                                        )}
                                    </VStack>
                                </CardBody>
                            </Card>

                            {/* Discharge Advice Section */}
                            <Card shadow="sm">
                                <CardHeader bg="white" borderBottom="1px" borderColor="gray.200">
                                    <Heading size="md" color="gray.700">
                                        Discharge Advice & Follow-up
                                    </Heading>
                                </CardHeader>
                                <CardBody>
                                    <VStack spacing={6} align="stretch">
                                        <FormControl>
                                            <FormLabel>Advice on Discharge</FormLabel>
                                            <Textarea
                                                name="advice_on_discharge"
                                                value={formData.advice_on_discharge}
                                                onChange={handleInputChange}
                                                placeholder="Provide specific instructions regarding activity, diet, wound care, medication adherence, and any restrictions..."
                                                rows={4}
                                            />
                                        </FormControl>

                                        <FormControl>
                                            <Checkbox
                                                name="follow_up_required"
                                                isChecked={formData.follow_up_required}
                                                onChange={handleInputChange}
                                                colorScheme="blue"
                                                size="lg"
                                            >
                                                Follow-up Required
                                            </Checkbox>
                                        </FormControl>

                                        {formData.follow_up_required && (
                                            <SimpleGrid columns={{ base: 1, md: 2 }} gap={6}>
                                                <FormControl>
                                                    <FormLabel>Follow-up Date</FormLabel>
                                                    <Input
                                                        type="date"
                                                        name="follow_up_date"
                                                        value={formData.follow_up_date}
                                                        onChange={handleInputChange}
                                                        min={formData.discharge_date}
                                                    />
                                                </FormControl>

                                                <FormControl>
                                                    <FormLabel>Follow-up Instructions</FormLabel>
                                                    <Textarea
                                                        name="follow_up_instructions"
                                                        value={formData.follow_up_instructions}
                                                        onChange={handleInputChange}
                                                        placeholder="Specific instructions for follow-up care, specialist referrals, tests required..."
                                                        rows={3}
                                                    />
                                                </FormControl>
                                            </SimpleGrid>
                                        )}
                                    </VStack>
                                </CardBody>
                            </Card>

                            {/* Action Buttons */}
                            <Card shadow="sm">
                                <CardBody>
                                    <Flex justify="space-between" align="center">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => navigate('/active-admissions')}
                                            size="lg"
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            type="submit"
                                            colorScheme="blue"
                                            size="lg"
                                            isLoading={loading}
                                            loadingText="Creating Discharge Summary..."
                                        >
                                            Create Discharge Summary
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

export default DischargeSummaryForm;