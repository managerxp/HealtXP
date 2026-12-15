import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  VStack,
  HStack,
  Grid,
  Heading,
  Text,
  Button,
  useToast,
  Card,
  CardBody,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Spinner,
  Flex,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  SimpleGrid,
  Avatar,
  CardHeader, 
  Icon,
  RadioGroup,
  Radio,
  Stack
} from '@chakra-ui/react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CheckIcon, ArrowBackIcon, ViewIcon } from '@chakra-ui/icons';
import { Search, User, Stethoscope, Thermometer, Heart, Activity, X, Save } from 'lucide-react';

const EmergencyTriageForm = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [viewMode, setViewMode] = useState('create');
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [saving, setSaving] = useState(false);
  const [assignDoctor, setAssignDoctor] = useState('yes'); // 'yes' or 'no'
  
  const decision = location.state?.decision;
  const record = location.state?.record;
  const isViewMode = location.pathname.includes('/view');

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

  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    date_of_birth: '',
    age: null,
    gender: '',
    attender_name: '',
    attender_ph_no: '',
    chief_complaint: '',
    medications: '',
    nursing_notes: {
      vital_signs: {
        heart_rate: null,
        temperature: null,
        blood_pressure: '',
        respiratory_rate: null,
        oxygen_saturation: null
      },
      severity_level: 'ESI 3',
      additional_notes: '',
      attended_nurse_id: '123', // Default nurse ID
      attended_nurse_name: 'Emergency Nurse',
      preferred_department: '', // This will now store the array format
      preferred_doctors: []
    },
    medical_notes: '',
    reason_for_visit: '',
    mode_of_arrival: '',
    symptoms: '',
    assessment_notes: '',
    created_by: '123'
  });

  useEffect(() => {
    fetchDepartments();
    
    if (isViewMode) {
      setViewMode('view');
      if (record) {
        // Load data from record for view mode
        setFormData({
          first_name: record.first_name || '',
          last_name: record.last_name || '',
          date_of_birth: record.date_of_birth || '',
          age: record.age || null,
          gender: record.gender || '',
          attender_name: record.attender_name || '',
          attender_ph_no: record.attender_ph_no || '',
          chief_complaint: record.chief_complaint || '',
          medications: record.medications || '',
          nursing_notes: record.nursing_notes || {
            vital_signs: {
              heart_rate: null,
              temperature: null,
              blood_pressure: '',
              respiratory_rate: null,
              oxygen_saturation: null
            },
            severity_level: 'ESI 3',
            additional_notes: '',
            attended_nurse_id: '123',
            attended_nurse_name: 'Emergency Nurse',
            preferred_department: '',
            preferred_doctors: []
          },
          medical_notes: record.medical_notes || '',
          reason_for_visit: record.reason_for_visit || '',
          mode_of_arrival: record.mode_of_arrival || '',
          symptoms: record.symptoms || '',
          assessment_notes: record.assessment_notes || '',
          created_by: record.created_by || '123'
        });
        
        // Set assignDoctor based on existing data
        if (record.nursing_notes?.preferred_department) {
          setAssignDoctor('yes');
          // Extract department from array format
          const departmentArray = Array.isArray(record.nursing_notes.preferred_department) 
            ? record.nursing_notes.preferred_department 
            : [record.nursing_notes.preferred_department];
          
          if (departmentArray.length > 0) {
            const department = departmentArray[0].department || departmentArray[0];
            handleNursingNotesChange('preferred_department', department);
            fetchDoctorsByDepartment(department);
            
            // Extract doctors from array format
            const doctorsFromArray = departmentArray
              .filter(item => item.doctor_name)
              .map(item => ({
                doctor_id: item.emp_id,
                doctor_name: item.doctor_name,
                department: item.department,
                specialization: ''
              }));
            
            if (doctorsFromArray.length > 0) {
              handleNursingNotesChange('preferred_doctors', doctorsFromArray);
            }
          }
        } else {
          setAssignDoctor('no');
        }
      }
    } else if (decision) {
      // Pre-fill form data from admitted decision
      setViewMode('create');
      const fullName = decision.temp_patent_name || '';
      const nameParts = fullName.split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';
      
      let severityLevel = 'ESI 3';
      if (decision.investigations?.patient_condition?.condition_status === 'critical') {
        severityLevel = 'ESI 1';
      } else if (decision.investigations?.patient_condition?.stability === 'unstable') {
        severityLevel = 'ESI 2';
      }
      
      setFormData({
        first_name: firstName,
        last_name: lastName,
        date_of_birth: '',
        age: decision.age || null,
        gender: decision.gender || '',
        attender_name: '',
        attender_ph_no: '',
        chief_complaint: decision.presenting_complaint || '',
        medications: '',
        nursing_notes: {
          vital_signs: {
            heart_rate: null,
            temperature: null,
            blood_pressure: '',
            respiratory_rate: null,
            oxygen_saturation: null
          },
          severity_level: severityLevel,
          additional_notes: decision.investigations?.patient_condition?.special_notes || '',
          attended_nurse_id: '123',
          attended_nurse_name: 'Emergency Nurse',
          preferred_department: '',
          preferred_doctors: []
        },
        medical_notes: decision.clinical_findings || '',
        reason_for_visit: decision.presenting_complaint || '',
        mode_of_arrival: decision.arrival_mode || '',
        symptoms: decision.clinical_findings || '',
        assessment_notes: decision.remarks || '',
        created_by: '123'
      });
    }
  }, [decision, record, isViewMode]);

  const fetchDepartments = async () => {
    try {
      const response = await fetch(`${API_ORIGIN}/api/departments`);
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

  const fetchDoctorsByDepartment = async (department) => {
    try {
      const response = await fetch(`${API_ORIGIN}/api/employees/doctors/all`);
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

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleNursingNotesChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      nursing_notes: {
        ...prev.nursing_notes,
        [field]: value
      }
    }));
  };

  const handleVitalSignsChange = (field, value) => {
    let processedValue = value;
    if (['heart_rate', 'temperature', 'respiratory_rate', 'oxygen_saturation'].includes(field)) {
      processedValue = value === '' ? null : Number(value);
    }
    
    setFormData(prev => ({
      ...prev,
      nursing_notes: {
        ...prev.nursing_notes,
        vital_signs: {
          ...prev.nursing_notes.vital_signs,
          [field]: processedValue
        }
      }
    }));
  };

  const addPreferredDoctor = (doctor) => {
    if (!formData.nursing_notes.preferred_doctors.find(d => d.doctor_id === doctor.employee_id)) {
      const newDoctor = {
        doctor_id: doctor.employee_id,
        doctor_name: `Dr. ${doctor.first_name} ${doctor.last_name}`,
        department: doctor.department,
        specialization: doctor.specialization || '',
        notes: formData.nursing_notes?.additional_notes || '',
        priority: 'routine',
        emp_id: doctor.employee_id
      };
      
      setFormData(prev => ({
        ...prev,
        nursing_notes: {
          ...prev.nursing_notes,
          preferred_doctors: [
            ...prev.nursing_notes.preferred_doctors,
            newDoctor
          ]
        }
      }));
    }
  };

  const removePreferredDoctor = (doctorId) => {
    setFormData(prev => ({
      ...prev,
      nursing_notes: {
        ...prev.nursing_notes,
        preferred_doctors: prev.nursing_notes.preferred_doctors.filter(d => d.doctor_id !== doctorId)
      }
    }));
  };

  const handleDepartmentChange = async (department) => {
    handleNursingNotesChange('preferred_department', department);
    if (assignDoctor === 'yes') {
      await fetchDoctorsByDepartment(department);
    }
  };

  const handleAssignDoctorChange = (value) => {
    setAssignDoctor(value);
    if (value === 'no') {
      // Clear preferred doctors and department if user selects "No"
      handleNursingNotesChange('preferred_doctors', []);
      handleNursingNotesChange('preferred_department', '');
      setDoctors([]);
    }
  };

  const getSeverityDescription = (severityLevel) => {
    const esiLevel = esiLevels.find(level => level.level === severityLevel);
    return esiLevel ? esiLevel.description : 'Not specified';
  };

  const cleanFormData = (data) => {
  // Process preferred doctors into the required format
  let processedPreferredDoctors = [];
  
  if (assignDoctor === 'yes' && data.nursing_notes?.preferred_department) {
    // Add the department as the first entry ONLY if no doctors are selected
    if (data.nursing_notes?.preferred_doctors?.length === 0) {
      processedPreferredDoctors.push({
        notes: data.nursing_notes?.additional_notes || '',
        emp_id: null, // No employee ID for department
        priority: 'routine',
        department: data.nursing_notes.preferred_department,
        doctor_name: null // No doctor name for department entry
      });
    }
    
    // Add individual doctors - they already have department info
    if (data.nursing_notes?.preferred_doctors?.length > 0) {
      data.nursing_notes.preferred_doctors.forEach(doctor => {
        processedPreferredDoctors.push({
          notes: data.nursing_notes?.additional_notes || '',
          emp_id: doctor.doctor_id || doctor.emp_id,
          priority: 'routine',
          department: doctor.department || data.nursing_notes.preferred_department,
          doctor_name: doctor.doctor_name
        });
      });
    } else {
      // If no doctors selected but department is chosen, add just the department entry
      processedPreferredDoctors.push({
        notes: data.nursing_notes?.additional_notes || '',
        emp_id: null,
        priority: 'routine',
        department: data.nursing_notes.preferred_department,
        doctor_name: null
      });
    }
  }
  
  const cleaned = {
    first_name: data.first_name?.trim() || '',
    last_name: data.last_name?.trim() || '',
    gender: data.gender || '',
    reason_for_visit: data.reason_for_visit?.trim() || data.chief_complaint?.trim() || '',
    triage_level: data.nursing_notes?.severity_level || 'ESI 3',
    mode_of_arrival: data.mode_of_arrival || '',
    decision_id: data.decision_id || null,
    
    nursing_notes: {
      vital_signs: {
        heart_rate: data.nursing_notes?.vital_signs?.heart_rate === '' || 
                 data.nursing_notes?.vital_signs?.heart_rate === null || 
                 isNaN(Number(data.nursing_notes?.vital_signs?.heart_rate)) ? 
                 null : Number(data.nursing_notes.vital_signs.heart_rate),
        temperature: data.nursing_notes?.vital_signs?.temperature === '' || 
                  data.nursing_notes?.vital_signs?.temperature === null || 
                  isNaN(Number(data.nursing_notes?.vital_signs?.temperature)) ? 
                  null : Number(data.nursing_notes.vital_signs.temperature),
        blood_pressure: data.nursing_notes?.vital_signs?.blood_pressure?.replace(/[^\d/]/g, '').trim() || '',
        respiratory_rate: data.nursing_notes?.vital_signs?.respiratory_rate === '' || 
                       data.nursing_notes?.vital_signs?.respiratory_rate === null || 
                       isNaN(Number(data.nursing_notes?.vital_signs?.respiratory_rate)) ? 
                       null : Number(data.nursing_notes.vital_signs.respiratory_rate),
        oxygen_saturation: data.nursing_notes?.vital_signs?.oxygen_saturation === '' || 
                        data.nursing_notes?.vital_signs?.oxygen_saturation === null || 
                        isNaN(Number(data.nursing_notes?.vital_signs?.oxygen_saturation)) ? 
                        null : Number(data.nursing_notes.vital_signs.oxygen_saturation)
      },
      severity_level: data.nursing_notes?.severity_level || 'ESI 3',
      additional_notes: data.nursing_notes?.additional_notes?.trim() || '',
      attended_nurse_id: data.nursing_notes?.attended_nurse_id || '123',
      attended_nurse_name: data.nursing_notes?.attended_nurse_name || 'Emergency Nurse',
      // Store in the required array format
      preferred_department: processedPreferredDoctors.length > 0 ? processedPreferredDoctors : null
    }
  };

  // Add decision_id from location state if available
  if (decision && decision.decision_id) {
    cleaned.decision_id = decision.decision_id;
  }

  console.log('Cleaned form data with preferred_department format:', cleaned);
  return cleaned;
};

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    // Required field validation - adjust based on assignDoctor selection
    const requiredFields = {
      'First Name': formData.first_name,
      'Gender': formData.gender,
      'Chief Complaint': formData.chief_complaint,
      'Reason for Visit': formData.reason_for_visit,
      'ESI Severity Level': formData.nursing_notes.severity_level,
    };

    // Only require department if assigning doctor
    if (assignDoctor === 'yes') {
      requiredFields['Preferred Department'] = formData.nursing_notes.preferred_department;
    }

    const missingFields = Object.entries(requiredFields)
      .filter(([_, value]) => !value)
      .map(([field]) => field);

    if (missingFields.length > 0) {
      toast({
        title: 'Missing required fields',
        description: `Please fill in: ${missingFields.join(', ')}`,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
      setIsLoading(false);
      return;
    }

    const cleanedData = cleanFormData(formData);
    console.log('Submitting data:', cleanedData);
    
    try {
      const response = await fetch(`${API_ORIGIN}/api/emergency-triage/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cleanedData),
      });

      const data = await response.json();
      console.log('Response from API:', data);

      if (data.success) {
        console.log('✅ Triage created successfully, navigating to bed allocation...');
        
        toast({
          title: 'Emergency Triage Created',
          description: 'Patient has been registered successfully. Redirecting to bed allocation...',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        
        // Wait a moment for the toast to show, then navigate
        setTimeout(() => {
          // Get patient data from response
          const patientData = data.data || data;
          
          // Log what we received
          console.log('Patient data from API:', patientData);
          
          // Extract triage level
          let triageLevel = 'ESI 3';
          if (patientData.triage_level) {
            triageLevel = patientData.triage_level;
          } else if (patientData.nursing_notes?.severity_level) {
            triageLevel = patientData.nursing_notes.severity_level;
          } else if (formData.nursing_notes.severity_level) {
            triageLevel = formData.nursing_notes.severity_level;
          }
          
          // Ensure triage level is properly formatted
          const severityLevel = triageLevel.toUpperCase().startsWith('ESI') 
            ? triageLevel.toUpperCase() 
            : `ESI ${triageLevel}`;
          
          // Create the navigation state
          const navigationState = {
            // Use actual IDs from response
            patientId: patientData.patient_id || patientData.id || `temp_${Date.now()}`,
            patientName: `${formData.first_name} ${formData.last_name}`.trim(),
            casesheetId: patientData.case_sheet_id || `case_${Date.now()}`,
            checkInId: patientData.triage_id || patientData.id || `checkin_${Date.now()}`,
            isEmergency: true,
            severityLevel: severityLevel,
            
            // Basic patient info
            patientAge: formData.age,
            patientGender: formData.gender,
            chiefComplaint: formData.chief_complaint,
            reasonForVisit: formData.reason_for_visit,
            
            // Pass the full triage record
            triageRecord: {
              id: patientData.triage_id || patientData.id,
              first_name: formData.first_name,
              last_name: formData.last_name,
              age: formData.age,
              gender: formData.gender,
              triage_level: severityLevel,
              reason_for_visit: formData.reason_for_visit,
              nursing_notes: formData.nursing_notes
            }
          };
          
          console.log('🚀 Navigation state prepared:', navigationState);
          console.log('📋 Navigating to: /bed-allocation');
          
          // Navigate to bed allocation page
          navigate('/bed-allocation', { 
            state: navigationState
          });
        }, 500); // Reduced delay to 500ms
        
      } else {
        throw new Error(data.message || 'Failed to create emergency triage');
      }
    } catch (error) {
      console.error('❌ Error creating triage:', error);
      toast({
        title: 'Error creating triage',
        description: error.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const formatNumberValue = (value) => {
    return value === null || value === undefined ? '' : value;
  };

  const formatDisplayValue = (value) => {
    if (value === null || value === undefined || value === '') {
      return 'Not specified';
    }
    return value;
  };

  // Helper to extract preferred department array for display
  const getPreferredDepartmentArray = () => {
    const nursingNotes = formData.nursing_notes || {};
    
    if (!nursingNotes.preferred_department) {
      return [];
    }
    
    // If it's already an array, return it
    if (Array.isArray(nursingNotes.preferred_department)) {
      return nursingNotes.preferred_department;
    }
    
    // If it's a string (single department), convert to array format
    if (typeof nursingNotes.preferred_department === 'string') {
      return [{
        notes: nursingNotes.additional_notes || '',
        emp_id: null,
        priority: 'routine',
        department: nursingNotes.preferred_department,
        doctor_name: null
      }];
    }
    
    return [];
  };

  return (
    <Box bg="white" minH="100vh" py={6}>
      <Container maxW="container.xl">
        <VStack spacing={6} align="stretch" mb={8}>
          <Flex justify="space-between" align="center">
            <HStack spacing={4}>
              <Button
                leftIcon={<ArrowBackIcon />}
                variant="outline"
                onClick={() => navigate('/ipd-conversion')}
              >
                Back to List
              </Button>
              <VStack align="start" spacing={2}>
                <Heading size="xl" color="gray.800" fontWeight="bold">
                  {viewMode === 'create' ? 'New Emergency Triage' : 'Triage Details'}
                </Heading>
                <Text color="gray.600" fontSize="lg">
                  {viewMode === 'create' 
                    ? decision 
                      ? `Registering patient from admission decision: ${decision.temp_patent_name}`
                      : 'Register a new emergency patient'
                    : 'View triage details and patient information'}
                </Text>
              </VStack>
            </HStack>
            {viewMode === 'create' && (
              <Button
                leftIcon={<CheckIcon />}
                colorScheme="blue"
                size="lg"
                onClick={handleSubmit}
                isLoading={isLoading}
                loadingText="Creating..."
                bg="blue.600"
                _hover={{ bg: 'blue.700' }}
              >
                Create Emergency Case
              </Button>
            )}
          </Flex>

          {decision && viewMode === 'create' && (
            <Card bg="blue.50" border="1px" borderColor="blue.200" shadow="sm">
              <CardBody>
                <HStack justify="space-between">
                  <VStack align="start" spacing={1}>
                    <Badge colorScheme="green" fontSize="sm">Pre-filled from Admission Decision</Badge>
                    <Text fontWeight="bold" color="gray.800">Patient: {decision.temp_patent_name}</Text>
                    <Text color="gray.600" fontSize="sm">
                      Chief Complaint: {decision.presenting_complaint} | 
                      Condition: {decision.investigations?.patient_condition?.condition_status || 'N/A'}
                    </Text>
                  </VStack>
                </HStack>
              </CardBody>
            </Card>
          )}
        </VStack>

        <form onSubmit={handleSubmit}>
          <VStack spacing={6}>
            <Accordion defaultIndex={[0]} allowMultiple width="100%">
              {/* Patient Information Accordion */}
              <AccordionItem border="1px" borderColor="gray.200" borderRadius="md" mb={4}>
                <AccordionButton bg="gray.50" py={4}>
                  <Box flex="1" textAlign="left">
                    <Heading size="md" color="gray.800">
                      Patient Information
                    </Heading>
                  </Box>
                  <AccordionIcon />
                </AccordionButton>
                <AccordionPanel pb={4}>
                  {viewMode === 'view' ? (
                    <Grid templateColumns="repeat(2, 1fr)" gap={6}>
                      <Box>
                        <Text fontWeight="bold" color="gray.700">First Name</Text>
                        <Text color="gray.800">{formatDisplayValue(formData.first_name)}</Text>
                      </Box>
                      <Box>
                        <Text fontWeight="bold" color="gray.700">Last Name</Text>
                        <Text color="gray.800">{formatDisplayValue(formData.last_name)}</Text>
                      </Box>
                      <Box>
                        <Text fontWeight="bold" color="gray.700">Date of Birth</Text>
                        <Text color="gray.800">{formatDisplayValue(formData.date_of_birth)}</Text>
                      </Box>
                      <Box>
                        <Text fontWeight="bold" color="gray.700">Age</Text>
                        <Text color="gray.800">{formatDisplayValue(formData.age)}</Text>
                      </Box>
                      <Box>
                        <Text fontWeight="bold" color="gray.700">Gender</Text>
                        <Text color="gray.800">{formatDisplayValue(formData.gender)}</Text>
                      </Box>
                      <Box>
                        <Text fontWeight="bold" color="gray.700">Attender Name</Text>
                        <Text color="gray.800">{formatDisplayValue(formData.attender_name)}</Text>
                      </Box>
                      <Box>
                        <Text fontWeight="bold" color="gray.700">Attender Phone No</Text>
                        <Text color="gray.800">{formatDisplayValue(formData.attender_ph_no)}</Text>
                      </Box>
                    </Grid>
                  ) : (
                    <Grid templateColumns="repeat(2, 1fr)" gap={6}>
                      <FormControl isRequired>
                        <FormLabel color="gray.700">First Name</FormLabel>
                        <Input
                          value={formData.first_name}
                          onChange={(e) => handleInputChange('first_name', e.target.value)}
                          placeholder="Enter first name"
                          bg="white"
                          borderColor="gray.300"
                        />
                      </FormControl>
                      <FormControl>
                        <FormLabel color="gray.700">Last Name</FormLabel>
                        <Input
                          value={formData.last_name}
                          onChange={(e) => handleInputChange('last_name', e.target.value)}
                          placeholder="Enter last name"
                          bg="white"
                          borderColor="gray.300"
                        />
                      </FormControl>
                      <FormControl>
                        <FormLabel color="gray.700">Date of Birth</FormLabel>
                        <Input
                          type="date"
                          value={formData.date_of_birth}
                          onChange={(e) => handleInputChange('date_of_birth', e.target.value)}
                          bg="white"
                          borderColor="gray.300"
                        />
                      </FormControl>
                      <FormControl>
                        <FormLabel color="gray.700">Age</FormLabel>
                        <NumberInput
                          value={formatNumberValue(formData.age)}
                          onChange={(value) => handleInputChange('age', value)}
                          min={0}
                          max={150}
                        >
                          <NumberInputField placeholder="Enter age" bg="white" borderColor="gray.300" />
                          <NumberInputStepper>
                            <NumberIncrementStepper />
                            <NumberDecrementStepper />
                          </NumberInputStepper>
                        </NumberInput>
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel color="gray.700">Gender</FormLabel>
                        <Select
                          value={formData.gender}
                          onChange={(e) => handleInputChange('gender', e.target.value)}
                          bg="white"
                          borderColor="gray.300"
                        >
                          <option value="">Select Gender</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                          <option value="other">Other</option>
                        </Select>
                      </FormControl>
                      <FormControl>
                        <FormLabel color="gray.700">Attender Name</FormLabel>
                        <Input
                          value={formData.attender_name}
                          onChange={(e) => handleInputChange('attender_name', e.target.value)}
                          placeholder="Enter attender name"
                          bg="white"
                          borderColor="gray.300"
                        />
                      </FormControl>
                      <FormControl>
                        <FormLabel color="gray.700">Attender Phone No</FormLabel>
                        <Input
                          value={formData.attender_ph_no}
                          onChange={(e) => handleInputChange('attender_ph_no', e.target.value)}
                          placeholder="Enter attender phone number"
                          bg="white"
                          borderColor="gray.300"
                        />
                      </FormControl>
                    </Grid>
                  )}
                </AccordionPanel>
              </AccordionItem>

              {/* Casesheet Information Accordion */}
              <AccordionItem border="1px" borderColor="gray.200" borderRadius="md" mb={4}>
                <AccordionButton bg="gray.50" py={4}>
                  <Box flex="1" textAlign="left">
                    <Heading size="md" color="gray.800">
                      Casesheet Information
                    </Heading>
                  </Box>
                  <AccordionIcon />
                </AccordionButton>
                <AccordionPanel pb={4}>
                  <VStack spacing={6}>
                    {viewMode === 'view' ? (
                      <>
                        <Box width="100%">
                          <Text fontWeight="bold" color="gray.700">Chief Complaint</Text>
                          <Text color="gray.800" whiteSpace="pre-wrap">{formatDisplayValue(formData.chief_complaint)}</Text>
                        </Box>
                        <Box width="100%">
                          <Text fontWeight="bold" color="gray.700">Current Medications</Text>
                          <Text color="gray.800" whiteSpace="pre-wrap">{formatDisplayValue(formData.medications)}</Text>
                        </Box>
                        <Box width="100%">
                          <Text fontWeight="bold" color="gray.700">Medical Notes</Text>
                          <Text color="gray.800" whiteSpace="pre-wrap">{formatDisplayValue(formData.medical_notes)}</Text>
                        </Box>
                        <Box width="100%">
                          <Text fontWeight="bold" color="gray.700">Reason for Visit</Text>
                          <Text color="gray.800" whiteSpace="pre-wrap">{formatDisplayValue(formData.reason_for_visit)}</Text>
                        </Box>
                        <Box width="100%">
                          <Text fontWeight="bold" color="gray.700">Mode of Arrival</Text>
                          <Text color="gray.800">{formatDisplayValue(formData.mode_of_arrival)}</Text>
                        </Box>
                        <Box width="100%">
                          <Text fontWeight="bold" color="gray.700">Symptoms</Text>
                          <Text color="gray.800" whiteSpace="pre-wrap">{formatDisplayValue(formData.symptoms)}</Text>
                        </Box>
                        <Box width="100%">
                          <Text fontWeight="bold" color="gray.700">Assessment Notes</Text>
                          <Text color="gray.800" whiteSpace="pre-wrap">{formatDisplayValue(formData.assessment_notes)}</Text>
                        </Box>
                      </>
                    ) : (
                      <>
                        <FormControl isRequired>
                          <FormLabel color="gray.700">Chief Complaint</FormLabel>
                          <Textarea
                            value={formData.chief_complaint}
                            onChange={(e) => handleInputChange('chief_complaint', e.target.value)}
                            placeholder="Describe the main complaint"
                            bg="white"
                            borderColor="gray.300"
                            rows={3}
                          />
                        </FormControl>
                        <FormControl>
                          <FormLabel color="gray.700">Current Medications</FormLabel>
                          <Textarea
                            value={formData.medications}
                            onChange={(e) => handleInputChange('medications', e.target.value)}
                            placeholder="List current medications"
                            bg="white"
                            borderColor="gray.300"
                            rows={2}
                          />
                        </FormControl>
                        <FormControl>
                          <FormLabel color="gray.700">Medical Notes</FormLabel>
                          <Textarea
                            value={formData.medical_notes}
                            onChange={(e) => handleInputChange('medical_notes', e.target.value)}
                            placeholder="Additional medical notes"
                            bg="white"
                            borderColor="gray.300"
                            rows={3}
                          />
                        </FormControl>
                        <FormControl isRequired>
                          <FormLabel color="gray.700">Reason for Visit</FormLabel>
                          <Textarea
                            value={formData.reason_for_visit}
                            onChange={(e) => handleInputChange('reason_for_visit', e.target.value)}
                            placeholder="Detailed reason for emergency visit"
                            bg="white"
                            borderColor="gray.300"
                            rows={3}
                          />
                        </FormControl>
                        <FormControl>
                          <FormLabel color="gray.700">Mode of Arrival</FormLabel>
                          <Select
                            value={formData.mode_of_arrival}
                            onChange={(e) => handleInputChange('mode_of_arrival', e.target.value)}
                            bg="white"
                            borderColor="gray.300"
                          >
                            <option value="">Select mode</option>
                            <option value="ambulance">Ambulance</option>
                            <option value="walk-in">Walk-in</option>
                            <option value="private-vehicle">Private Vehicle</option>
                            <option value="police">Police</option>
                          </Select>
                        </FormControl>
                        <FormControl>
                          <FormLabel color="gray.700">Symptoms</FormLabel>
                          <Textarea
                            value={formData.symptoms}
                            onChange={(e) => handleInputChange('symptoms', e.target.value)}
                            placeholder="List all symptoms (comma separated)"
                            bg="white"
                            borderColor="gray.300"
                            rows={2}
                          />
                        </FormControl>
                        <FormControl>
                          <FormLabel color="gray.700">Assessment Notes</FormLabel>
                          <Textarea
                            value={formData.assessment_notes}
                            onChange={(e) => handleInputChange('assessment_notes', e.target.value)}
                            placeholder="Initial assessment and observations"
                            bg="white"
                            borderColor="gray.300"
                            rows={4}
                          />
                        </FormControl>
                      </>
                    )}
                  </VStack>
                </AccordionPanel>
              </AccordionItem>

              {/* Nursing Notes Accordion */}
              <AccordionItem border="1px" borderColor="gray.200" borderRadius="md" mb={4}>
                <AccordionButton bg="gray.50" py={4}>
                  <Box flex="1" textAlign="left">
                    <Heading size="md" color="gray.800">
                      Nursing Notes
                    </Heading>
                  </Box>
                  <AccordionIcon />
                </AccordionButton>
                <AccordionPanel pb={4}>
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
                              {formData.nursing_notes?.attended_nurse_name || 'Emergency Nurse'}
                            </Text>
                            <Text fontSize="sm" color="green.600">
                              Employee ID: {formData.nursing_notes?.attended_nurse_id || '123'}
                            </Text>
                          </Box>
                          <Box>
                            <Text fontSize="sm" color="green.600" fontWeight="medium">Designation</Text>
                            <Text color="green.800">Emergency Nurse</Text>
                          </Box>
                        </SimpleGrid>
                      </CardBody>
                    </Card>

                    <SimpleGrid columns={2} spacing={6}>
                      <FormControl isRequired>
                        <FormLabel fontWeight="600">ESI Severity Level</FormLabel>
                        <Select
                          value={formData.nursing_notes?.severity_level || 'ESI 3'}
                          onChange={(e) => handleNursingNotesChange('severity_level', e.target.value)}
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
                            {getSeverityDescription(formData.nursing_notes?.severity_level)}
                          </Text>
                          <Text fontSize="sm" color="gray.500" mt={1}>
                            Response Time: {esiLevels.find(l => l.level === formData.nursing_notes?.severity_level)?.time}
                          </Text>
                        </Box>
                      </FormControl>
                    </SimpleGrid>

                    {/* ESI Levels Reference - Moved here, just below ESI section */}
                    <Card variant="outline" mt={4}>
                      <CardHeader pb={2} bg="gray.50">
                        <Heading size="sm" color="gray.800">ESI Severity Levels Reference</Heading>
                      </CardHeader>
                      <CardBody pt={0}>
                        <SimpleGrid columns={5} spacing={2}>
                          {esiLevels.map(level => (
                            <Box key={level.level} textAlign="center" p={3} bg={`${level.color}.50`} borderRadius="md" border="1px solid" borderColor={`${level.color}.200`}>
                              <Badge colorScheme={level.color} mb={2} fontSize="sm" px={2} py={1}>
                                {level.level}
                              </Badge>
                              <Text fontSize="sm" fontWeight="600" color="gray.800" mb={1}>{level.name}</Text>
                              <Text fontSize="sm" color="gray.600" noOfLines={2}>{level.description}</Text>
                              <Text fontSize="sm" color="gray.700" fontWeight="500" mt={1}>{level.time}</Text>
                            </Box>
                          ))}
                        </SimpleGrid>
                      </CardBody>
                    </Card>

                    {/* Assign Doctor Question */}
                    {viewMode === 'create' && (
                      <Box mt={6}>
                        <FormControl>
                          <FormLabel fontWeight="600">Assign Preferred Doctor?</FormLabel>
                          <RadioGroup value={assignDoctor} onChange={handleAssignDoctorChange}>
                            <Stack direction="row" spacing={4}>
                              <Radio value="yes" colorScheme="green">
                                Yes
                              </Radio>
                              <Radio value="no" colorScheme="red">
                                No
                              </Radio>
                            </Stack>
                          </RadioGroup>
                        </FormControl>
                      </Box>
                    )}

                    {/* Department and Doctor Selection - Only shown when assignDoctor is 'yes' */}
                    {assignDoctor === 'yes' && (
                      <>
                        <SimpleGrid columns={2} spacing={6} mt={4}>
                          <FormControl isRequired={assignDoctor === 'yes'}>
                            <FormLabel fontWeight="600">Preferred Department</FormLabel>
                            <Select
                              value={formData.nursing_notes?.preferred_department || ''}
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
                          <Box>
                            {/* Empty box for alignment */}
                          </Box>
                        </SimpleGrid>

                        {/* Doctor selection section - only shown when department is selected */}
                        {viewMode === 'create' && formData.nursing_notes?.preferred_department && (
                          <Box mt={4}>
                            <FormLabel fontWeight="600">Add Preferred Doctor</FormLabel>
                            <Select
                              onChange={(e) => {
                                const selectedDoctor = doctors.find(d => d.employee_id.toString() === e.target.value);
                                if (selectedDoctor) addPreferredDoctor(selectedDoctor);
                              }}
                              bg="white"
                              placeholder="Select doctor"
                            >
                              {doctors.map(doctor => (
                                <option key={doctor.employee_id} value={doctor.employee_id}>
                                  Dr. {doctor.first_name} {doctor.last_name} - {doctor.specialization}
                                </option>
                              ))}
                            </Select>
                            {doctors.length === 0 && (
                              <Text fontSize="sm" color="gray.500" mt={2}>
                                No doctors found in the selected department.
                              </Text>
                            )}
                          </Box>
                        )}

                        {/* Preferred Doctors List */}
                        {formData.nursing_notes?.preferred_doctors?.length > 0 && (
                          <Box mt={4}>
                            <FormLabel fontWeight="600">Preferred Doctors</FormLabel>
                            <VStack align="stretch" spacing={2}>
                              {formData.nursing_notes.preferred_doctors.map((doctor, index) => (
                                <Card key={doctor.doctor_id} size="sm" variant="outline">
                                  <CardBody py={2}>
                                    <Flex justify="space-between" align="center">
                                      <Box>
                                        <Text fontWeight="500">{doctor.doctor_name}</Text>
                                        <Text fontSize="sm" color="gray.600">
                                          {doctor.department}, {doctor.specialization}
                                        </Text>
                                      </Box>
                                      {viewMode === 'create' && (
                                        <Button
                                          size="sm"
                                          colorScheme="red"
                                          variant="ghost"
                                          onClick={() => removePreferredDoctor(doctor.doctor_id)}
                                        >
                                          <Icon as={X} size={14} />
                                        </Button>
                                      )}
                                    </Flex>
                                  </CardBody>
                                </Card>
                              ))}
                            </VStack>
                          </Box>
                        )}
                      </>
                    )}

                    {/* Display preferred department in view mode */}
                    {viewMode === 'view' && (
                      <Box mt={4}>
                        <FormLabel fontWeight="600">Preferred Department & Doctors</FormLabel>
                        <VStack align="stretch" spacing={2}>
                          {getPreferredDepartmentArray().map((item, index) => (
                            <Card key={index} size="sm" variant="outline">
                              <CardBody py={2}>
                                <Box>
                                  {item.doctor_name ? (
                                    <>
                                      <Text fontWeight="500">{item.doctor_name}</Text>
                                      <Text fontSize="sm" color="gray.600">
                                        {item.department}, Employee ID: {item.emp_id || 'N/A'}
                                      </Text>
                                    </>
                                  ) : (
                                    <>
                                      <Text fontWeight="500">{item.department}</Text>
                                      <Text fontSize="sm" color="gray.600">
                                        Department (No specific doctor assigned)
                                      </Text>
                                    </>
                                  )}
                                  <Text fontSize="sm" color="gray.500" mt={1}>
                                    Priority: {item.priority}, Notes: {item.notes || 'None'}
                                  </Text>
                                </Box>
                              </CardBody>
                            </Card>
                          ))}
                          {getPreferredDepartmentArray().length === 0 && (
                            <Text fontSize="sm" color="gray.500">No department or doctors assigned</Text>
                          )}
                        </VStack>
                      </Box>
                    )}
                  </VStack>

                    <FormControl mt={6}>
                      <FormLabel fontWeight="600">Additional Nursing Notes</FormLabel>
                      <Textarea
                        value={formData.nursing_notes?.additional_notes || ''}
                        onChange={(e) => handleNursingNotesChange('additional_notes', e.target.value)}
                        placeholder="Enter additional nursing observations and notes..."
                        rows={4}
                        bg="white"
                        isReadOnly={viewMode === 'view'}
                      />
                    </FormControl>
                </AccordionPanel>
              </AccordionItem>

              {/* Vital Signs Accordion */}
              <AccordionItem border="1px" borderColor="gray.200" borderRadius="md">
                <AccordionButton bg="gray.50" py={4}>
                  <Box flex="1" textAlign="left">
                    <Heading size="md" color="gray.800">
                      Vital Signs
                    </Heading>
                  </Box>
                  <AccordionIcon />
                </AccordionButton>
                <AccordionPanel pb={4}>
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

                    {viewMode === 'view' ? (
                      <SimpleGrid columns={2} spacing={6}>
                        <Box>
                          <Text fontWeight="bold" color="gray.700">Temperature (°C)</Text>
                          <Text color="gray.800">{formatDisplayValue(formData.nursing_notes.vital_signs.temperature)}</Text>
                        </Box>
                        <Box>
                          <Text fontWeight="bold" color="gray.700">Blood Pressure</Text>
                          <Text color="gray.800">{formatDisplayValue(formData.nursing_notes.vital_signs.blood_pressure)}</Text>
                        </Box>
                        <Box>
                          <Text fontWeight="bold" color="gray.700">Heart Rate (BPM)</Text>
                          <Text color="gray.800">{formatDisplayValue(formData.nursing_notes.vital_signs.heart_rate)}</Text>
                        </Box>
                        <Box>
                          <Text fontWeight="bold" color="gray.700">Respiratory Rate</Text>
                          <Text color="gray.800">{formatDisplayValue(formData.nursing_notes.vital_signs.respiratory_rate)}</Text>
                        </Box>
                        <Box>
                          <Text fontWeight="bold" color="gray.700">Oxygen Saturation (%)</Text>
                          <Text color="gray.800">{formatDisplayValue(formData.nursing_notes.vital_signs.oxygen_saturation)}</Text>
                        </Box>
                      </SimpleGrid>
                    ) : (
                      <SimpleGrid columns={2} spacing={6}>
                        <FormControl>
                          <FormLabel fontWeight="600">
                            <HStack spacing={2}>
                              <Icon as={Thermometer} color="red.500" />
                              <Text>Temperature (°C)</Text>
                            </HStack>
                          </FormLabel>
                          <NumberInput
                            value={formatNumberValue(formData.nursing_notes.vital_signs.temperature)}
                            onChange={(value) => handleVitalSignsChange('temperature', value)}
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

                        <FormControl>
                          <FormLabel fontWeight="600">Blood Pressure</FormLabel>
                          <Input
                            value={formData.nursing_notes.vital_signs.blood_pressure}
                            onChange={(e) => handleVitalSignsChange('blood_pressure', e.target.value)}
                            placeholder="120/80"
                            bg="white"
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontWeight="600">
                            <HStack spacing={2}>
                              <Icon as={Heart} color="green.500" />
                              <Text>Heart Rate (BPM)</Text>
                            </HStack>
                          </FormLabel>
                          <NumberInput
                            value={formatNumberValue(formData.nursing_notes.vital_signs.heart_rate)}
                            onChange={(value) => handleVitalSignsChange('heart_rate', value)}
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

                        <FormControl>
                          <FormLabel fontWeight="600">Respiratory Rate</FormLabel>
                          <NumberInput
                            value={formatNumberValue(formData.nursing_notes.vital_signs.respiratory_rate)}
                            onChange={(value) => handleVitalSignsChange('respiratory_rate', value)}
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

                        <FormControl>
                          <FormLabel fontWeight="600">Oxygen Saturation (%)</FormLabel>
                          <NumberInput
                            value={formatNumberValue(formData.nursing_notes.vital_signs.oxygen_saturation)}
                            onChange={(value) => handleVitalSignsChange('oxygen_saturation', value)}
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
                    )}
                  </VStack>
                </AccordionPanel>
              </AccordionItem>
            </Accordion>
          </VStack>
        </form>
      </Container>
    </Box>
  );
};

export default EmergencyTriageForm;