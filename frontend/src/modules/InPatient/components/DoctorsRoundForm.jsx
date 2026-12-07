import React, { useState, useEffect } from 'react';
import {
    Box,
    VStack,
    HStack,
    FormControl,
    FormLabel,
    Textarea,
    Input,
    Button,
    Select,
    Divider,
    Heading,
    Text,
    IconButton,
    Card,
    CardBody,
    Center,
    Icon,
    Switch,
    SimpleGrid,
    Flex,
    Badge,
    useToast,
    Alert,
    AlertIcon,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalFooter,
    ModalBody,
    ModalCloseButton,
    useDisclosure,
    NumberInput,
    NumberInputField,
    NumberInputStepper,
    NumberIncrementStepper,
    NumberDecrementStepper,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    TableContainer,
    Wrap,
    WrapItem,
    Accordion,
    AccordionItem,
    AccordionButton,
    AccordionPanel,
    AccordionIcon,
} from '@chakra-ui/react';
import {
    AddIcon,
    DeleteIcon,
    TimeIcon,
    EditIcon,
} from '@chakra-ui/icons';
import {
    Save,
    X,
    Pill,
    ClipboardList,
    Calendar,
} from 'lucide-react';

const BaseUrl = import.meta.env.VITE_API_URL;

const progressStatusOptions = [
    { value: 'Ongoing', label: 'Ongoing', color: 'yellow' },
    { value: 'Improved', label: 'Improved', color: 'green' },
    { value: 'Stable', label: 'Stable', color: 'blue' },
    { value: 'Worsened', label: 'Worsened', color: 'red' },
    { value: 'Discharged', label: 'Discharged', color: 'purple' },
    { value: 'Transferred', label: 'Transferred', color: 'orange' }
];

// Helper function to generate administration times based on interval
const generateAdministrationTimes = (startDate, interval, numberOfDoses, customTimes = null) => {
    if (!startDate) return [];
    
    const defaultTimes = [];
    const startTime = new Date(startDate);
    
    let intervalHours = 0;
    switch(interval) {
        case 'Once Daily (OD)': intervalHours = 24; break;
        case 'Twice Daily (BD)': intervalHours = 12; break;
        case 'Three Times Daily (TDS)': intervalHours = 8; break;
        case 'Four Times Daily (QID)': intervalHours = 6; break;
        case 'Every 4 Hours': intervalHours = 4; break;
        case 'Every 6 Hours': intervalHours = 6; break;
        case 'Every 8 Hours': intervalHours = 8; break;
        case 'Every 12 Hours': intervalHours = 12; break;
        default: intervalHours = 24;
    }
    
    for (let i = 0; i < numberOfDoses; i++) {
        const adminTime = new Date(startTime.getTime() + (i * intervalHours * 60 * 60 * 1000));
        defaultTimes.push(adminTime.toISOString().slice(0, 16));
    }

    if (customTimes && customTimes.length > 0 && customTimes.some(time => time)) {
        return defaultTimes.map((time, index) => customTimes[index] || time);
    }
    
    return defaultTimes;
};

// Function to create medication pickup ticket with dynamic stages
const getRoleNameById = (roles, roleId) => {
    const role = roles.find(r => String(r.rid) === String(roleId));
    return role?.role || null;
};

const getPrimaryAssignedRoleId = (stages) => {
    const stageWithRole = stages.find(stage => stage.assigned_role);
    return stageWithRole?.assigned_role || null;
};

const createPickupTicket = (medications, patient, startDate, roles, pickupStages, pickupPriority) => {
    const medicationList = medications.map(med => `${med.name} (${med.dosage}) - ${med.quantity}`).join(', ');
    const primaryRoleId = getPrimaryAssignedRoleId(pickupStages);
    const primaryRoleName = getRoleNameById(roles, primaryRoleId);
    
    const stages = pickupStages.map((stage, index) => ({
        stage_name: stage.stage_name,
        status: index === 0 ? 'COMPLETED' : 'PENDING',
        remarks: stage.remarks || '',
        order: stage.order,
        estimated_duration: stage.estimated_duration || 0,
        assigned_role: getRoleNameById(roles, stage.assigned_role),
        assigned_role_id: stage.assigned_role || null,
        role_name: getRoleNameById(roles, stage.assigned_role)
    }));
    
    return {
        title: `Medication Pickup - ${patient.patient_name} (${patient.patient_id})`,
        description: `Pickup medications: ${medicationList}`,
        ticket_type: 'MEDICATION_PICKUP',
        priority: pickupPriority || 'S2',
        assigned_role: primaryRoleName,
        assigned_role_id: primaryRoleId,
        is_role: true,
        stages: stages,
        logs: {
            medications: medications,
            patient_id: patient.patient_id,
            patient_name: patient.patient_name,
            start_date: startDate,
            assigned_role: primaryRoleName,
            assigned_role_id: primaryRoleId
        }
    };
};

// Function to create MAR administration ticket with dynamic stages and times
const createMARAdministrationTicket = (medications, patient, startDate, endDate, roles, administrationStages, marPriority) => {
    const primaryRoleId = getPrimaryAssignedRoleId(administrationStages);
    const primaryRoleName = getRoleNameById(roles, primaryRoleId);

    const stages = administrationStages.map((stage, index) => ({
        stage_name: stage.stage_name,
        status: 'PENDING',
        remarks: stage.remarks || '',
        order: stage.order,
        estimated_duration: stage.estimated_duration || 0,
        assigned_role: getRoleNameById(roles, stage.assigned_role),
        assigned_role_id: stage.assigned_role || null,
        role_name: getRoleNameById(roles, stage.assigned_role),
        stage_time: stage.stage_time || stage.scheduled_time || null,
        medication_details: stage.medication_details
    }));
    
    return {
        title: `MAR Administration - ${patient.patient_name} (${patient.patient_id})`,
        description: `Medication Administration Record for ${medications.length} medication(s)`,
        ticket_type: 'MAR_ADMINISTRATION',
        priority: marPriority || 'S1',
        assigned_role: primaryRoleName,
        assigned_role_id: primaryRoleId,
        is_role: true,
        stages: stages,
        logs: {
            medications: medications,
            patient_id: patient.patient_id,
            patient_name: patient.patient_name,
            start_date: startDate,
            end_date: endDate,
            assigned_role: primaryRoleName,
            assigned_role_id: primaryRoleId
        }
    };
};

const DoctorsRoundForm = ({ patient, onRoundCreated, quickActions }) => {
    const toast = useToast();
    const [submitting, setSubmitting] = useState(false);
    const [isMarRequired, setIsMarRequired] = useState(false);
    const [roles, setRoles] = useState([]);
    const { isOpen, onOpen, onClose } = useDisclosure();
    const [editingMedicationIndex, setEditingMedicationIndex] = useState(null);
    const [editingDoseTimes, setEditingDoseTimes] = useState([]);
    
    // Form state
    const [formData, setFormData] = useState({
        patient_id: patient.patient_id,
        casesheet_id: patient.case_sheet_id,
        progress_date: new Date().toISOString().split('T')[0],
        subjective: '',
        objective: '',
        assessment: '',
        plan: '',
        treatment_modifications: [],
        progress_notes: '',
        patient_progress_status: 'Ongoing',
        created_by: '1',
        mar_start_date: new Date().toISOString().slice(0, 16),
        mar_end_date: '',
        mar_remarks: '',
        pickup_role_id: '',
        mar_role_id: '',
        pickup_priority: 'S2',
        mar_priority: 'S1',
        medications: []
    });

    // Pickup ticket stages configuration
    const [pickupStages, setPickupStages] = useState([
        {
            stage_name: 'Pickup Request Created',
            order: 1,
            estimated_duration: 0,
            assigned_role: '',
            remarks: 'Medication pickup request created',
            auto_complete: true
        },
        {
            stage_name: 'Assigned for Pickup',
            order: 2,
            estimated_duration: 15,
            assigned_role: '',
            remarks: 'Awaiting assignment for medication pickup'
        },
        {
            stage_name: 'Medication Pickup in Progress',
            order: 3,
            estimated_duration: 30,
            assigned_role: '',
            remarks: 'Pickup medications from pharmacy'
        },
        {
            stage_name: 'Medication Handover to Nurse',
            order: 4,
            estimated_duration: 10,
            assigned_role: '',
            remarks: 'Handover medications to nurse for administration'
        },
        {
            stage_name: 'Pickup Completed',
            order: 5,
            estimated_duration: 0,
            assigned_role: '',
            remarks: 'Medication pickup and handover completed'
        }
    ]);

    // Administration ticket stages configuration
    const [administrationStages, setAdministrationStages] = useState([]);
    const [isEditingStages, setIsEditingStages] = useState(false);

    const applyPickupRoleToStages = (roleId) => {
        setPickupStages(prev => prev.map(stage => ({
            ...stage,
            assigned_role: roleId || ''
        })));
    };

    const applyAdministrationRoleToStages = (roleId) => {
        setAdministrationStages(prev => prev.map(stage => ({
            ...stage,
            assigned_role: roleId || ''
        })));
    };

    // Fetch roles on component mount
    useEffect(() => {
        const fetchRoles = async () => {
            try {
                const response = await fetch(`${BaseUrl}/roles`);
                const result = await response.json();
                if (result.roles) {
                    setRoles(result.roles);

                    const nurseRole = result.roles.find(r => r.role === 'Nurse');
                    const wardBoyRole = result.roles.find(r => r.role === 'Ward Boy');

                    const defaultPickupRoleId = wardBoyRole?.rid?.toString() || '';
                    const defaultMarRoleId = nurseRole?.rid?.toString() || '';

                    setFormData(prev => ({
                        ...prev,
                        pickup_role_id: prev.pickup_role_id || defaultPickupRoleId,
                        mar_role_id: prev.mar_role_id || defaultMarRoleId,
                    }));

                    applyPickupRoleToStages(defaultPickupRoleId);
                }
            } catch (error) {
                console.error('Error fetching roles:', error);
            }
        };
        fetchRoles();
    }, []);

    // Update administration stages when medications change
    useEffect(() => {
        if (formData.medications.length > 0 && formData.mar_start_date) {
            generateAdministrationStages();
        }
    }, [formData.medications, formData.mar_start_date, formData.mar_end_date]);

    const generateAdministrationStages = () => {
        const stages = [];
        let stageOrder = 1;
        
        // Find nurse role
        const nurseRole = roles.find(r => r.role === 'Nurse');
        const selectedMarRoleId = formData.mar_role_id || nurseRole?.rid?.toString() || '';
        const selectedMarRoleName = roles.find(r => String(r.rid) === String(selectedMarRoleId))?.role || 'Nurse';
        
        // Stage 1: Receive medications
        stages.push({
            stage_name: 'Receive Medications',
            order: stageOrder++,
            estimated_duration: 10,
            assigned_role: selectedMarRoleId,
            role_name: selectedMarRoleName,
            remarks: 'Awaiting medication receipt from ward boy',
            type: 'fixed'
        });
        
        // Stage 2: Verify medications
        stages.push({
            stage_name: 'Verify Medications Against Prescription',
            order: stageOrder++,
            estimated_duration: 15,
            assigned_role: selectedMarRoleId,
            role_name: selectedMarRoleName,
            remarks: 'Verify all medications match prescription',
            type: 'fixed'
        });
        
        // Create administration stages for each medication
        formData.medications.forEach((medication, medIndex) => {
            const numberOfDoses = medication.number_of_doses || 1;
            const administrationTimes = generateAdministrationTimes(
                formData.mar_start_date, 
                medication.interval, 
                numberOfDoses,
                medication.custom_times
            );
            
            administrationTimes.forEach((adminTime, doseIndex) => {
                const doseNumber = doseIndex + 1;
                stages.push({
                    stage_name: `Administer ${medication.name} - Dose ${doseNumber} of ${numberOfDoses}`,
                    order: stageOrder++,
                    estimated_duration: 30,
                    assigned_role: selectedMarRoleId,
                    role_name: selectedMarRoleName,
                    remarks: `Administer ${medication.name} ${medication.dosage}`,
                    scheduled_time: adminTime,
                    medication_index: medIndex,
                    dose_number: doseNumber,
                    type: 'dynamic',
                    medication_details: {
                        name: medication.name,
                        dosage: medication.dosage,
                        type: medication.type,
                        quantity: medication.quantity
                    }
                });
            });
        });
        
        // Stage: Documentation
        stages.push({
            stage_name: 'Complete MAR Documentation',
            order: stageOrder++,
            estimated_duration: 15,
            assigned_role: selectedMarRoleId,
            role_name: selectedMarRoleName,
            remarks: 'Update medical records and MAR chart',
            type: 'fixed'
        });
        
        setAdministrationStages(stages);
    };

    // Handle stage updates
    const updatePickupStage = (index, field, value) => {
        const updatedStages = [...pickupStages];
        updatedStages[index][field] = value;
        setPickupStages(updatedStages);
    };

    const updateAdministrationStage = (index, field, value) => {
        const updatedStages = [...administrationStages];
        updatedStages[index][field] = value;
        setAdministrationStages(updatedStages);
    };

    // Open batch time editor for a medication
    const openBatchTimeEditor = (medicationIndex) => {
        const medication = formData.medications[medicationIndex];
        const currentTimes = generateAdministrationTimes(
            formData.mar_start_date,
            medication.interval,
            medication.number_of_doses,
            medication.custom_times
        );
        setEditingMedicationIndex(medicationIndex);
        setEditingDoseTimes([...currentTimes]);
        onOpen();
    };

    // Update all times at once
    const updateAllTimes = (newTimes) => {
        setEditingDoseTimes(newTimes);
    };

    // Update single time in the batch
    const updateSingleTime = (index, newTime) => {
        const updatedTimes = [...editingDoseTimes];
        updatedTimes[index] = newTime;
        setEditingDoseTimes(updatedTimes);
    };

    // Save all edited times
    const saveAllTimes = () => {
        if (editingMedicationIndex !== null) {
            const updatedMedications = [...formData.medications];
            updatedMedications[editingMedicationIndex].custom_times = editingDoseTimes;
            handleInputChange('medications', updatedMedications);
            
            // Regenerate administration stages
            generateAdministrationStages();
            
            toast({
                title: 'Success',
                description: 'All administration times updated successfully',
                status: 'success',
                duration: 3000,
                isClosable: true,
            });
        }
        onClose();
    };

    // Reset times to default based on interval
    const resetToDefaultTimes = () => {
        const medication = formData.medications[editingMedicationIndex];
        const defaultTimes = generateAdministrationTimes(
            formData.mar_start_date,
            medication.interval,
            medication.number_of_doses,
            null
        );
        setEditingDoseTimes(defaultTimes);
        
        toast({
            title: 'Reset',
            description: 'Times reset to default schedule',
            status: 'info',
            duration: 2000,
            isClosable: true,
        });
    };

    // Handle form input changes
    const handleInputChange = (field, value) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));
    };

    // Handle treatment modifications
    const handleTreatmentModification = (index, field, value) => {
        const updatedModifications = [...formData.treatment_modifications];
        if (!updatedModifications[index]) {
            updatedModifications[index] = { medication: '', modification: '' };
        }
        updatedModifications[index][field] = value;
        handleInputChange('treatment_modifications', updatedModifications);
    };

    const addTreatmentModification = () => {
        handleInputChange('treatment_modifications', [
            ...formData.treatment_modifications,
            { medication: '', modification: '' }
        ]);
    };

    const removeTreatmentModification = (index) => {
        const updatedModifications = formData.treatment_modifications.filter((_, i) => i !== index);
        handleInputChange('treatment_modifications', updatedModifications);
    };

    // Handle medication entry
    const handleMedicationChange = (index, field, value) => {
        const updatedMedications = [...formData.medications];
        if (!updatedMedications[index]) {
            updatedMedications[index] = {
                type: 'Medicine',
                name: '',
                dosage: '',
                interval: '',
                quantity: '',
                number_of_doses: 1,
                custom_times: [],
                remarks: ''
            };
        }
        updatedMedications[index][field] = value;
        
        // Auto-calculate number of doses based on interval if start date is set
        if (field === 'interval' && formData.mar_start_date && value) {
            const startDate = new Date(formData.mar_start_date);
            const endDate = formData.mar_end_date ? new Date(formData.mar_end_date) : new Date(startDate.getTime() + (24 * 60 * 60 * 1000));
            const durationHours = (endDate - startDate) / (1000 * 60 * 60);
            
            let intervalHours = 0;
            switch(value) {
                case 'Once Daily (OD)': intervalHours = 24; break;
                case 'Twice Daily (BD)': intervalHours = 12; break;
                case 'Three Times Daily (TDS)': intervalHours = 8; break;
                case 'Four Times Daily (QID)': intervalHours = 6; break;
                case 'Every 4 Hours': intervalHours = 4; break;
                case 'Every 6 Hours': intervalHours = 6; break;
                case 'Every 8 Hours': intervalHours = 8; break;
                case 'Every 12 Hours': intervalHours = 12; break;
                default: intervalHours = 24;
            }
            
            const doses = Math.ceil(durationHours / intervalHours);
            updatedMedications[index].number_of_doses = Math.max(1, doses);
            updatedMedications[index].custom_times = [];
        }
        
        handleInputChange('medications', updatedMedications);
    };

    const addMedication = () => {
        handleInputChange('medications', [
            ...formData.medications,
            {
                type: 'Medicine',
                name: '',
                dosage: '',
                interval: '',
                quantity: '',
                number_of_doses: 1,
                custom_times: [],
                remarks: ''
            }
        ]);
    };

    const removeMedication = (index) => {
        const updatedMedications = formData.medications.filter((_, i) => i !== index);
        handleInputChange('medications', updatedMedications);
    };

    // Handle form submission
    const handleSubmit = async () => {
        try {
            setSubmitting(true);

            // Basic validation for rounds
            if (!formData.progress_date) {
                toast({
                    title: 'Validation Error',
                    description: 'Round date is required',
                    status: 'error',
                    duration: 3000,
                    isClosable: true,
                });
                return;
            }

            // Prepare rounds data
            const roundData = {
                patient_id: formData.patient_id,
                casesheet_id: formData.casesheet_id,
                progress_date: formData.progress_date,
                subjective: formData.subjective || null,
                objective: formData.objective || null,
                assessment: formData.assessment || null,
                plan: formData.plan || null,
                treatment_modifications: formData.treatment_modifications,
                progress_notes: formData.progress_notes || null,
                patient_progress_status: formData.patient_progress_status,
                created_by: 1
            };

            console.log('Submitting round data:', roundData);

            // Submit rounds data
            const roundResponse = await fetch(`${BaseUrl}/daily-notes`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(roundData),
            });

            const roundResult = await roundResponse.json();

            if (!roundResponse.ok) {
                throw new Error(roundResult.message || 'Failed to create doctors round entry');
            }

            // Submit MAR data and create tickets if MAR is required
            if (isMarRequired && formData.medications.length > 0) {
                // Create pickup ticket with custom stages
                const pickupTicket = createPickupTicket(
                    formData.medications,
                    patient,
                    formData.mar_start_date,
                    roles,
                    pickupStages,
                    formData.pickup_priority
                );
                
                // Create MAR administration ticket with custom stages
                const marTicket = createMARAdministrationTicket(
                    formData.medications,
                    patient,
                    formData.mar_start_date,
                    formData.mar_end_date,
                    roles,
                    administrationStages,
                    formData.mar_priority
                );
                
                const marData = {
                    patient_id: formData.patient_id,
                    casesheet_id: formData.casesheet_id,
                    medication_details: formData.medications,
                    start_date: formData.mar_start_date || null,
                    end_date: formData.mar_end_date || null,
                    administered_by: 1,
                    remarks: formData.mar_remarks || null,
                    is_fullfilled: false,
                    tickets: {
                        pickup_ticket: pickupTicket,
                        administration_ticket: marTicket
                    }
                };

                console.log('Submitting MAR data with tickets:', marData);

                const marResponse = await fetch(`${BaseUrl}/mar`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(marData),
                });

                const marResult = await marResponse.json();

                if (!marResponse.ok) {
                    console.warn('MAR submission failed:', marResult.message);
                    toast({
                        title: 'Partial Success',
                        description: 'Doctors round saved, but MAR entry failed. Check console for details.',
                        status: 'warning',
                        duration: 5000,
                        isClosable: true,
                    });
                } else {
                    const ticketCount = marResult.data?.tickets_created || 0;
                    toast({
                        title: 'Success',
                        description: `Doctors round and MAR entry created successfully. ${ticketCount} ticket(s) created with custom stages.`,
                        status: 'success',
                        duration: 5000,
                        isClosable: true,
                    });
                }
            } else if (isMarRequired && formData.medications.length === 0) {
                toast({
                    title: 'Warning',
                    description: 'MAR is enabled but no medications added.',
                    status: 'warning',
                    duration: 3000,
                    isClosable: true,
                });
                return;
            } else {
                toast({
                    title: 'Success',
                    description: 'Doctors round entry created successfully',
                    status: 'success',
                    duration: 3000,
                    isClosable: true,
                });
            }

            // Reset form
            setFormData({
                ...formData,
                progress_date: new Date().toISOString().split('T')[0],
                subjective: '',
                objective: '',
                assessment: '',
                plan: '',
                treatment_modifications: [],
                progress_notes: '',
                patient_progress_status: 'Ongoing',
                mar_start_date: new Date().toISOString().slice(0, 16),
                mar_end_date: '',
                mar_remarks: '',
                pickup_priority: 'S2',
                mar_priority: 'S1',
                medications: []
            });
            
            setIsMarRequired(false);
            onRoundCreated();

        } catch (error) {
            console.error('Error creating doctors round:', error);
            toast({
                title: 'Error',
                description: error.message,
                status: 'error',
                duration: 5000,
                isClosable: true,
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleCancel = () => {
        setFormData({
            ...formData,
            subjective: '',
            objective: '',
            assessment: '',
            plan: '',
            treatment_modifications: [],
            progress_notes: '',
            patient_progress_status: 'Ongoing',
            pickup_priority: 'S2',
            mar_priority: 'S1',
            medications: []
        });
        setIsMarRequired(false);
    };

    const calculateTotalDoses = () => {
        return formData.medications.reduce((total, med) => {
            return total + (med.number_of_doses || 1);
        }, 0);
    };

    return (
        <Card>
            <CardBody>
                <VStack spacing={6} align="stretch">
                    <Flex justify="space-between" align="center">
                        <Heading size="lg">Doctors Round Entry</Heading>
                        {isMarRequired && formData.medications.length > 0 && (
                            <Button
                                size="sm"
                                leftIcon={<EditIcon />}
                                onClick={() => setIsEditingStages(!isEditingStages)}
                                variant="outline"
                            >
                                {isEditingStages ? 'Hide Stage Editor' : 'Edit Stages & Roles'}
                            </Button>
                        )}
                    </Flex>

                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        <FormControl isRequired>
                            <FormLabel>Round Date</FormLabel>
                            <Input
                                type="date"
                                value={formData.progress_date}
                                onChange={(e) => handleInputChange('progress_date', e.target.value)}
                            />
                        </FormControl>

                        <FormControl isRequired>
                            <FormLabel>Patient Progress Status</FormLabel>
                            <Select
                                value={formData.patient_progress_status}
                                onChange={(e) => handleInputChange('patient_progress_status', e.target.value)}
                            >
                                {progressStatusOptions.map(option => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </Select>
                        </FormControl>
                    </SimpleGrid>

                    <FormControl>
                        <FormLabel>Subjective Findings</FormLabel>
                        <Textarea
                            value={formData.subjective}
                            onChange={(e) => handleInputChange('subjective', e.target.value)}
                            placeholder="Patient's complaints, symptoms, subjective feelings..."
                            rows={3}
                        />
                    </FormControl>

                    <FormControl>
                        <FormLabel>Objective Findings</FormLabel>
                        <Textarea
                            value={formData.objective}
                            onChange={(e) => handleInputChange('objective', e.target.value)}
                            placeholder="Vital signs, physical exam findings, test results..."
                            rows={3}
                        />
                    </FormControl>

                    <FormControl>
                        <FormLabel>Assessment</FormLabel>
                        <Textarea
                            value={formData.assessment}
                            onChange={(e) => handleInputChange('assessment', e.target.value)}
                            placeholder="Clinical assessment, diagnosis, condition analysis..."
                            rows={3}
                        />
                    </FormControl>

                    <FormControl>
                        <FormLabel>Treatment Plan</FormLabel>
                        <Textarea
                            value={formData.plan}
                            onChange={(e) => handleInputChange('plan', e.target.value)}
                            placeholder="Current treatment plan, medications, procedures..."
                            rows={3}
                        />
                    </FormControl>

                    {/* Treatment Modifications */}
                    <Box>
                        <FormLabel>Treatment Modifications</FormLabel>
                        <VStack spacing={3} align="stretch">
                            {formData.treatment_modifications.map((modification, index) => (
                                <HStack key={index}>
                                    <Input
                                        placeholder="Medication name"
                                        value={modification.medication}
                                        onChange={(e) => handleTreatmentModification(index, 'medication', e.target.value)}
                                    />
                                    <Input
                                        placeholder="Modification details"
                                        value={modification.modification}
                                        onChange={(e) => handleTreatmentModification(index, 'modification', e.target.value)}
                                    />
                                    <IconButton
                                        icon={<DeleteIcon />}
                                        colorScheme="red"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => removeTreatmentModification(index)}
                                        aria-label="Remove modification"
                                    />
                                </HStack>
                            ))}
                            <Button
                                size="sm"
                                variant="outline"
                                leftIcon={<AddIcon />}
                                onClick={addTreatmentModification}
                            >
                                Add Treatment Modification
                            </Button>
                        </VStack>
                    </Box>

                    <FormControl>
                        <FormLabel>Additional Notes</FormLabel>
                        <Textarea
                            value={formData.progress_notes}
                            onChange={(e) => handleInputChange('progress_notes', e.target.value)}
                            placeholder="Additional observations, patient response, follow-up instructions..."
                            rows={3}
                        />
                    </FormControl>

                    <Divider />

                    {/* MAR Section */}
                    <Box>
                        <HStack justify="space-between" align="center" mb={4}>
                            <Box flex={1}>
                                <Heading size="md">Medication Administration Record (MAR)</Heading>
                                <Text fontSize="sm" color="gray.600" mt={1}>
                                    Add medicines, injections, IVs, and other treatments for this round
                                </Text>
                            </Box>
                            <FormControl display="flex" alignItems="center" width="auto">
                                <FormLabel htmlFor="mar-toggle" mb="0" mr={2}>
                                    MAR Required?
                                </FormLabel>
                                <Switch 
                                    id="mar-toggle" 
                                    colorScheme="purple"
                                    size="lg"
                                    isChecked={isMarRequired}
                                    onChange={(e) => setIsMarRequired(e.target.checked)}
                                />
                            </FormControl>
                        </HStack>

                        {isMarRequired && (
                            <VStack spacing={4} align="stretch">
                                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                                    <FormControl isRequired>
                                        <FormLabel>Start Date & Time</FormLabel>
                                        <Input
                                            type="datetime-local"
                                            value={formData.mar_start_date}
                                            onChange={(e) => {
                                                handleInputChange('mar_start_date', e.target.value);
                                                generateAdministrationStages();
                                            }}
                                        />
                                    </FormControl>

                                    <FormControl>
                                        <FormLabel>End Date & Time</FormLabel>
                                        <Input
                                            type="datetime-local"
                                            value={formData.mar_end_date}
                                            onChange={(e) => {
                                                handleInputChange('mar_end_date', e.target.value);
                                                generateAdministrationStages();
                                            }}
                                        />
                                    </FormControl>

                                    <FormControl>
                                        <FormLabel>General Remarks</FormLabel>
                                        <Input
                                            placeholder="Overall notes about administration..."
                                            value={formData.mar_remarks}
                                            onChange={(e) => handleInputChange('mar_remarks', e.target.value)}
                                        />
                                    </FormControl>
                                </SimpleGrid>

                                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                    <FormControl>
                                        <FormLabel>Pickup Role</FormLabel>
                                        <Select
                                            value={formData.pickup_role_id}
                                            onChange={(e) => {
                                                const roleId = e.target.value;
                                                handleInputChange('pickup_role_id', roleId);
                                                applyPickupRoleToStages(roleId);
                                            }}
                                        >
                                            <option value="">Select Role</option>
                                            {roles.map(role => (
                                                <option key={role.rid} value={role.rid}>
                                                    {role.role}
                                                </option>
                                            ))}
                                        </Select>
                                    </FormControl>

                                    <FormControl>
                                        <FormLabel>MAR Role</FormLabel>
                                        <Select
                                            value={formData.mar_role_id}
                                            onChange={(e) => {
                                                const roleId = e.target.value;
                                                handleInputChange('mar_role_id', roleId);
                                                if (administrationStages.length > 0) {
                                                    applyAdministrationRoleToStages(roleId);
                                                }
                                            }}
                                        >
                                            <option value="">Select Role</option>
                                            {roles.map(role => (
                                                <option key={role.rid} value={role.rid}>
                                                    {role.role}
                                                </option>
                                            ))}
                                        </Select>
                                    </FormControl>

                                    <FormControl>
                                        <FormLabel>Pickup Priority</FormLabel>
                                        <Select
                                            value={formData.pickup_priority}
                                            onChange={(e) => handleInputChange('pickup_priority', e.target.value)}
                                        >
                                            <option value="S1">S1 - Urgent</option>
                                            <option value="S2">S2 - High</option>
                                            <option value="S3">S3 - Medium</option>
                                            <option value="S4">S4 - Low</option>
                                            <option value="S5">S5 - Very Low</option>
                                        </Select>
                                    </FormControl>

                                    <FormControl>
                                        <FormLabel>MAR Priority</FormLabel>
                                        <Select
                                            value={formData.mar_priority}
                                            onChange={(e) => handleInputChange('mar_priority', e.target.value)}
                                        >
                                            <option value="S1">S1 - Urgent</option>
                                            <option value="S2">S2 - High</option>
                                            <option value="S3">S3 - Medium</option>
                                            <option value="S4">S4 - Low</option>
                                            <option value="S5">S5 - Very Low</option>
                                        </Select>
                                    </FormControl>
                                </SimpleGrid>

                                {/* Medications List */}
                                <Flex justify="space-between" align="center">
                                    <Text fontWeight="medium">
                                        Medications & Treatments 
                                        {formData.medications.length > 0 && (
                                            <Badge ml={2} colorScheme="purple">
                                                Total Doses: {calculateTotalDoses()}
                                            </Badge>
                                        )}
                                    </Text>
                                    <Button
                                        size="sm"
                                        colorScheme="purple"
                                        variant="outline"
                                        leftIcon={<AddIcon />}
                                        onClick={addMedication}
                                    >
                                        Add Medication
                                    </Button>
                                </Flex>

                                {formData.medications.length === 0 ? (
                                    <Center py={6} bg="gray.50" borderRadius="md" border="2px dashed" borderColor="gray.300">
                                        <VStack spacing={2}>
                                            <Icon as={Pill} boxSize={6} color="gray.400" />
                                            <Text color="gray.500" fontSize="sm">No medications added</Text>
                                        </VStack>
                                    </Center>
                                ) : (
                                    <Accordion allowMultiple>
                                        {formData.medications.map((medication, medIndex) => (
                                            <AccordionItem key={medIndex} border="none" mb={3}>
                                                <Card variant="outline" bg="purple.50">
                                                    <AccordionButton _expanded={{ bg: 'purple.100' }} borderRadius="md">
                                                        <Box flex="1" textAlign="left">
                                                            <HStack>
                                                                <Badge colorScheme="purple" fontSize="sm">
                                                                    Medication #{medIndex + 1}
                                                                </Badge>
                                                                <Text fontWeight="bold">{medication.name || 'New Medication'}</Text>
                                                                {medication.dosage && <Text fontSize="sm">({medication.dosage})</Text>}
                                                            </HStack>
                                                        </Box>
                                                        <IconButton
                                                            icon={<DeleteIcon />}
                                                            colorScheme="red"
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                removeMedication(medIndex);
                                                            }}
                                                            aria-label="Remove medication"
                                                        />
                                                        <AccordionIcon />
                                                    </AccordionButton>
                                                    
                                                    <AccordionPanel pb={4}>
                                                        <VStack spacing={3} align="stretch">
                                                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                                                                <FormControl>
                                                                    <FormLabel fontSize="sm">Type</FormLabel>
                                                                    <Select
                                                                        size="sm"
                                                                        value={medication.type}
                                                                        onChange={(e) => handleMedicationChange(medIndex, 'type', e.target.value)}
                                                                    >
                                                                        <option value="Medicine">Medicine (Oral)</option>
                                                                        <option value="Injection">Injection</option>
                                                                        <option value="IV">IV (Intravenous)</option>
                                                                        <option value="IM">IM (Intramuscular)</option>
                                                                        <option value="SC">SC (Subcutaneous)</option>
                                                                        <option value="Topical">Topical</option>
                                                                        <option value="Inhaler">Inhaler</option>
                                                                        <option value="Eye/Ear Drops">Eye/Ear Drops</option>
                                                                        <option value="Suppository">Suppository</option>
                                                                        <option value="Other">Other</option>
                                                                    </Select>
                                                                </FormControl>

                                                                <FormControl isRequired>
                                                                    <FormLabel fontSize="sm">Medicine Name</FormLabel>
                                                                    <Input
                                                                        size="sm"
                                                                        placeholder="e.g., Paracetamol"
                                                                        value={medication.name}
                                                                        onChange={(e) => handleMedicationChange(medIndex, 'name', e.target.value)}
                                                                    />
                                                                </FormControl>

                                                                <FormControl isRequired>
                                                                    <FormLabel fontSize="sm">Dosage</FormLabel>
                                                                    <Input
                                                                        size="sm"
                                                                        placeholder="e.g., 500mg"
                                                                        value={medication.dosage}
                                                                        onChange={(e) => handleMedicationChange(medIndex, 'dosage', e.target.value)}
                                                                    />
                                                                </FormControl>

                                                                <FormControl isRequired>
                                                                    <FormLabel fontSize="sm">Interval</FormLabel>
                                                                    <Select
                                                                        size="sm"
                                                                        value={medication.interval}
                                                                        onChange={(e) => handleMedicationChange(medIndex, 'interval', e.target.value)}
                                                                    >
                                                                        <option value="">Select...</option>
                                                                        <option value="Once Daily (OD)">Once Daily (OD) - 1 dose per day</option>
                                                                        <option value="Twice Daily (BD)">Twice Daily (BD) - 2 doses per day</option>
                                                                        <option value="Three Times Daily (TDS)">Three Times Daily (TDS) - 3 doses per day</option>
                                                                        <option value="Four Times Daily (QID)">Four Times Daily (QID) - 4 doses per day</option>
                                                                        <option value="Every 4 Hours">Every 4 Hours - 6 doses per day</option>
                                                                        <option value="Every 6 Hours">Every 6 Hours - 4 doses per day</option>
                                                                        <option value="Every 8 Hours">Every 8 Hours - 3 doses per day</option>
                                                                        <option value="Every 12 Hours">Every 12 Hours - 2 doses per day</option>
                                                                        <option value="PRN (As Needed)">PRN (As Needed)</option>
                                                                        <option value="STAT (Immediately)">STAT (Immediately)</option>
                                                                        <option value="Other">Other</option>
                                                                    </Select>
                                                                </FormControl>

                                                                <FormControl>
                                                                    <FormLabel fontSize="sm">Quantity</FormLabel>
                                                                    <Input
                                                                        size="sm"
                                                                        placeholder="e.g., 10 tablets"
                                                                        value={medication.quantity}
                                                                        onChange={(e) => handleMedicationChange(medIndex, 'quantity', e.target.value)}
                                                                    />
                                                                </FormControl>

                                                                <FormControl>
                                                                    <FormLabel fontSize="sm">Number of Doses</FormLabel>
                                                                    <NumberInput
                                                                        size="sm"
                                                                        min={1}
                                                                        value={medication.number_of_doses || 1}
                                                                        onChange={(value) => handleMedicationChange(medIndex, 'number_of_doses', parseInt(value) || 1)}
                                                                    >
                                                                        <NumberInputField />
                                                                        <NumberInputStepper>
                                                                            <NumberIncrementStepper />
                                                                            <NumberDecrementStepper />
                                                                        </NumberInputStepper>
                                                                    </NumberInput>
                                                                </FormControl>

                                                                <FormControl>
                                                                    <FormLabel fontSize="sm">Remarks</FormLabel>
                                                                    <Input
                                                                        size="sm"
                                                                        placeholder="Special instructions..."
                                                                        value={medication.remarks}
                                                                        onChange={(e) => handleMedicationChange(medIndex, 'remarks', e.target.value)}
                                                                    />
                                                                </FormControl>
                                                            </SimpleGrid>
                                                            
                                                            {/* Dosage Times Editor - Batch Edit Button */}
                                                            {(medication.number_of_doses || 0) >= 1 && formData.mar_start_date && (
                                                                <Box mt={2}>
                                                                    <Flex justify="space-between" align="center" mb={2}>
                                                                        <Text fontSize="xs" fontWeight="bold">
                                                                            <TimeIcon mr={1} />
                                                                            Administration Times:
                                                                        </Text>
                                                                        <Button
                                                                            size="xs"
                                                                            leftIcon={<EditIcon />}
                                                                            colorScheme="blue"
                                                                            onClick={() => openBatchTimeEditor(medIndex)}
                                                                        >
                                                                            Edit All Times
                                                                        </Button>
                                                                    </Flex>
                                                                    <Wrap spacing={2}>
                                                                        {generateAdministrationTimes(
                                                                            formData.mar_start_date,
                                                                            medication.interval,
                                                                            medication.number_of_doses,
                                                                            medication.custom_times
                                                                        ).map((time, doseIndex) => (
                                                                            <WrapItem key={doseIndex}>
                                                                                <Badge colorScheme="blue" p={2}>
                                                                                    Dose {doseIndex + 1}: {time ? new Date(time).toLocaleString() : 'Not set'}
                                                                                </Badge>
                                                                            </WrapItem>
                                                                        ))}
                                                                    </Wrap>
                                                                </Box>
                                                            )}
                                                        </VStack>
                                                    </AccordionPanel>
                                                </Card>
                                            </AccordionItem>
                                        ))}
                                    </Accordion>
                                )}

                                {/* Stage Editor */}
                                {isEditingStages && (
                                    <Box mt={4}>
                                        <Heading size="sm" mb={3}>Pickup Ticket Stages</Heading>
                                        <TableContainer mb={6}>
                                            <Table size="sm" variant="simple">
                                                <Thead>
                                                    <Tr>
                                                        <Th>Stage Name</Th>
                                                        <Th>Order</Th>
                                                        <Th>Duration (min)</Th>
                                                        <Th>Assign Role</Th>
                                                        <Th>Remarks</Th>
                                                    </Tr>
                                                </Thead>
                                                <Tbody>
                                                    {pickupStages.map((stage, index) => (
                                                        <Tr key={index}>
                                                            <Td>{stage.stage_name}</Td>
                                                            <Td>{stage.order}</Td>
                                                            <Td>
                                                                <NumberInput
                                                                    size="xs"
                                                                    min={0}
                                                                    value={stage.estimated_duration}
                                                                    onChange={(value) => updatePickupStage(index, 'estimated_duration', parseInt(value) || 0)}
                                                                >
                                                                    <NumberInputField />
                                                                </NumberInput>
                                                            </Td>
                                                            <Td>
                                                                <Select
                                                                    size="xs"
                                                                    value={stage.assigned_role}
                                                                    onChange={(e) => updatePickupStage(index, 'assigned_role', e.target.value)}
                                                                >
                                                                    <option value="">Select Role</option>
                                                                    {roles.map(role => (
                                                                        <option key={role.rid} value={role.rid}>
                                                                            {role.role}
                                                                        </option>
                                                                    ))}
                                                                </Select>
                                                            </Td>
                                                            <Td>
                                                                <Input
                                                                    size="xs"
                                                                    value={stage.remarks}
                                                                    onChange={(e) => updatePickupStage(index, 'remarks', e.target.value)}
                                                                />
                                                            </Td>
                                                        </Tr>
                                                    ))}
                                                </Tbody>
                                            </Table>
                                        </TableContainer>

                                        <Heading size="sm" mb={3}>Administration Ticket Stages</Heading>
                                        <TableContainer>
                                            <Table size="sm" variant="simple">
                                                <Thead>
                                                    <Tr>
                                                        <Th>Stage Name</Th>
                                                        <Th>Order</Th>
                                                        <Th>Duration (min)</Th>
                                                        <Th>Assign Role</Th>
                                                        <Th>Scheduled Time</Th>
                                                    </Tr>
                                                </Thead>
                                                <Tbody>
                                                    {administrationStages.map((stage, index) => (
                                                        <Tr key={index}>
                                                            <Td>{stage.stage_name}</Td>
                                                            <Td>{stage.order}</Td>
                                                            <Td>
                                                                <NumberInput
                                                                    size="xs"
                                                                    min={0}
                                                                    value={stage.estimated_duration}
                                                                    onChange={(value) => updateAdministrationStage(index, 'estimated_duration', parseInt(value) || 0)}
                                                                >
                                                                    <NumberInputField />
                                                                </NumberInput>
                                                            </Td>
                                                            <Td>
                                                                <Select
                                                                    size="xs"
                                                                    value={stage.assigned_role}
                                                                    onChange={(e) => updateAdministrationStage(index, 'assigned_role', e.target.value)}
                                                                >
                                                                    <option value="">Select Role</option>
                                                                    {roles.map(role => (
                                                                        <option key={role.rid} value={role.rid}>
                                                                            {role.role}
                                                                        </option>
                                                                    ))}
                                                                </Select>
                                                            </Td>
                                                            <Td>
                                                                {stage.scheduled_time ? (
                                                                    <Input
                                                                        size="xs"
                                                                        type="datetime-local"
                                                                        value={stage.scheduled_time}
                                                                        onChange={(e) => updateAdministrationStage(index, 'scheduled_time', e.target.value)}
                                                                    />
                                                                ) : (
                                                                    <Text fontSize="xs">N/A</Text>
                                                                )}
                                                            </Td>
                                                        </Tr>
                                                    ))}
                                                </Tbody>
                                            </Table>
                                        </TableContainer>
                                    </Box>
                                )}
                                
                                {formData.medications.length > 0 && (
                                    <Alert status="info" borderRadius="md">
                                        <AlertIcon />
                                        <Icon as={ClipboardList} mr={2} />
                                        <Box>
                                            <Text fontWeight="bold">Ticket Creation Preview</Text>
                                            <Text fontSize="sm">
                                                The following tickets will be created with custom stages and roles:
                                                <br />• Medication Pickup Ticket - {pickupStages.length} stage(s)
                                                <br />• MAR Administration Ticket - {administrationStages.length} stage(s)
                                                <br />• Total Administration Stages: {calculateTotalDoses()}
                                            </Text>
                                        </Box>
                                    </Alert>
                                )}
                            </VStack>
                        )}
                    </Box>

                    <Flex justify="flex-end" gap={4} pt={4}>
                        <Button
                            variant="outline"
                            leftIcon={<X size={16} />}
                            onClick={handleCancel}
                        >
                            Cancel
                        </Button>
                        <Button
                            colorScheme="blue"
                            leftIcon={<Save size={16} />}
                            onClick={handleSubmit}
                            isLoading={submitting}
                            loadingText="Saving..."
                            size="lg"
                        >
                            Save Round Entry
                        </Button>
                    </Flex>
                </VStack>
            </CardBody>

            {/* Batch Time Editor Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="xl">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>
                        <HStack>
                            <Icon as={Calendar} />
                            <Text>Edit All Administration Times</Text>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        {editingMedicationIndex !== null && formData.medications[editingMedicationIndex] && (
                            <Box>
                                <Alert status="info" mb={4} size="sm">
                                    <AlertIcon />
                                    <Text fontSize="sm">
                                        Editing times for: {formData.medications[editingMedicationIndex].name} - {formData.medications[editingMedicationIndex].dosage}
                                    </Text>
                                </Alert>
                                
                                <VStack spacing={3} align="stretch">
                                    {editingDoseTimes.map((time, index) => (
                                        <FormControl key={index}>
                                            <FormLabel fontSize="sm">Dose {index + 1}</FormLabel>
                                            <Input
                                                type="datetime-local"
                                                value={time}
                                                onChange={(e) => updateSingleTime(index, e.target.value)}
                                            />
                                        </FormControl>
                                    ))}
                                </VStack>
                                
                                <Button
                                    size="sm"
                                    colorScheme="yellow"
                                    variant="outline"
                                    mt={4}
                                    onClick={resetToDefaultTimes}
                                >
                                    Reset to Default Times
                                </Button>
                            </Box>
                        )}
                    </ModalBody>

                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={onClose}>
                            Cancel
                        </Button>
                        <Button colorScheme="blue" onClick={saveAllTimes}>
                            Save All Times
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Card>
    );
};

export default DoctorsRoundForm;