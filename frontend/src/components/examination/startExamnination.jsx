import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  VStack,
  HStack,
  Text,
  Heading,
  Card,
  CardHeader,
  CardBody,
  Textarea,
  Input,
  Button,
  Select,
  FormControl,
  FormLabel,
  IconButton,
  Avatar,
  Container,
  useToast,
  Flex,
  useColorModeValue,
  Collapse,
  Divider,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuGroup,
  Badge,
  SimpleGrid,
  Tag,
  Icon
} from '@chakra-ui/react';
import { 
  ChevronLeftIcon, 
  ChevronDownIcon, 
  ChevronUpIcon,
  CalendarIcon,
  CheckCircleIcon,
  DeleteIcon,
  TimeIcon,
  InfoIcon,
  EditIcon
} from '@chakra-ui/icons';
import { 
  FaStethoscope, 
  FaPills, 
  FaFlask, 
  FaFileMedical, 
  FaNotesMedical, 
  FaClinicMedical,
  FaPlus,
  FaUserMd,
  FaHistory,
  FaAllergies,
  FaHeartbeat,
  FaFilePrescription,
  FaClipboardList
} from 'react-icons/fa';
import { GiScalpel } from "react-icons/gi";

const BaseUrl = import.meta.env.VITE_API_URL; 

const StartExaminationPage = () => {
  const { casesheetId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  
  const [casesheet, setCasesheet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [expandedSections, setExpandedSections] = useState({
    patientInfo: true,
    currentMedications: true,
    treatment: true,
    prescribedMedications: true,
    diagnosis: true,
    icdCodes: true,
    precautions: true,
    clinicalNotes: true
  });

  const [editMode, setEditMode] = useState({
    currentMedications: false,
    treatment: false,
    diagnosis: false,
    precautions: false,
    clinicalNotes: false
  });

  const formDataRef = useRef({
    medications: '',
    treatment: '',
    diagnosis: '',
    precautions: '',
    clinicalNotes: '',
    prescribedMeds: [],
    icdCodes: []
  });

  const [icdCategories, setIcdCategories] = useState([]);
  const [icdCodes, setIcdCodes] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [_, setForceUpdate] = useState(0);
  const forceRender = () => setForceUpdate(prev => prev + 1);

  useEffect(() => {
    fetchCasesheetDetails();
    fetchIcdCategories();
  }, [casesheetId]);

  const fetchIcdCategories = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/icd-master/categories`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setIcdCategories(data.data);
        }
      }
    } catch (error) {
      console.error('Error fetching ICD categories:', error);
    }
  };

  const searchIcdCodes = async (searchTerm) => {
    try {
      const token = localStorage.getItem('token');
      const url = searchTerm 
        ? `${BaseUrl}/icd-master/search?search=${encodeURIComponent(searchTerm)}`
        : `${BaseUrl}/icd-master`;
        
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setIcdCodes(data.data);
        }
      }
    } catch (error) {
      console.error('Error searching ICD codes:', error);
    }
  };

  const fetchIcdByCategory = async (category) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/icd-master/category/${encodeURIComponent(category)}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setIcdCodes(data.data);
        }
      }
    } catch (error) {
      console.error('Error fetching ICD codes by category:', error);
    }
  };

  const fetchCasesheetDetails = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/casesheets/${casesheetId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch casesheet');
      
      const data = await response.json();
      if (data.success) {
        setCasesheet(data.data);
        const existingData = data.data || {};
        
        formDataRef.current.medications = existingData.medications || '';
        
        if (existingData.medical_notes) {
          formDataRef.current.treatment = existingData.medical_notes.treatment || '';
          formDataRef.current.diagnosis = existingData.medical_notes.diagnosis || '';
          formDataRef.current.precautions = existingData.medical_notes.precautions || '';
          formDataRef.current.clinicalNotes = existingData.medical_notes.clinical_notes || '';
          formDataRef.current.prescribedMeds = Array.isArray(existingData.medical_notes.medications) 
            ? existingData.medical_notes.medications 
            : [];
          formDataRef.current.icdCodes = Array.isArray(existingData.medical_notes.icd_codes) 
            ? existingData.medical_notes.icd_codes 
            : [];
        }
        forceRender();
      }
    } catch (error) {
      console.error('Error fetching casesheet:', error);
      toast({
        title: 'Error',
        description: 'Failed to load casesheet details',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      
      const medical_notes = {
        treatment: formDataRef.current.treatment,
        medications: formDataRef.current.prescribedMeds,
        diagnosis: formDataRef.current.diagnosis,
        icd_codes: formDataRef.current.icdCodes,
        precautions: formDataRef.current.precautions,
        clinical_notes: formDataRef.current.clinicalNotes
      };
      
      const response = await fetch(`${BaseUrl}/casesheets/examination/${casesheetId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          medications: formDataRef.current.medications,
          medical_notes
        })
      });

      if (!response.ok) throw new Error('Failed to update casesheet');
      
      const data = await response.json();
      
      if (data.success) {
        // Reset edit modes after successful save
        setEditMode({
          currentMedications: false,
          treatment: false,
          diagnosis: false,
          precautions: false,
          clinicalNotes: false
        });
        
        toast({
          title: 'Examination Saved',
          description: 'Patient examination has been documented successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        setTimeout(() => navigate(-1), 1500);
      }
    } catch (error) {
      console.error('Error saving examination:', error);
      toast({
        title: 'Save Failed',
        description: 'Failed to save examination notes',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (field, value) => {
    formDataRef.current[field] = value;
  };

  const handleMedicalNotesChange = (field, value) => {
    formDataRef.current[field] = value;
  };

  const addMedication = () => {
    const newMedication = {
      id: Date.now(),
      name: '',
      dosage: '',
      frequency: '',
      route: 'oral',
      duration: '',
      instructions: ''
    };
    formDataRef.current.prescribedMeds.push(newMedication);
    forceRender();
  };

  const updateMedication = (index, field, value) => {
    if (formDataRef.current.prescribedMeds[index]) {
      formDataRef.current.prescribedMeds[index][field] = value;
    }
  };

  const removeMedication = (index) => {
    formDataRef.current.prescribedMeds = formDataRef.current.prescribedMeds.filter((_, i) => i !== index);
    forceRender();
  };

  const addIcdCode = (icd) => {
    const isAlreadyAdded = formDataRef.current.icdCodes.some(existing => existing.icd_id === icd.icd_id);
    if (!isAlreadyAdded) {
      formDataRef.current.icdCodes.push(icd);
      forceRender();
      toast({
        title: 'ICD Code Added',
        description: `${icd.icd_code}: ${icd.condition_name}`,
        status: 'success',
        duration: 2000,
        isClosable: true,
      });
    }
  };

  const removeIcdCode = (index) => {
    formDataRef.current.icdCodes = formDataRef.current.icdCodes.filter((_, i) => i !== index);
    forceRender();
  };

  const handleCategoryChange = (category) => {
    setSelectedCategory(category);
    if (category) {
      fetchIcdByCategory(category);
    } else {
      setIcdCodes([]);
    }
  };

  const handleSearchChange = (term) => {
    setSearchTerm(term);
    if (term.length > 2) {
      searchIcdCodes(term);
    } else if (term === '') {
      setIcdCodes([]);
    }
  };

  const toggleSection = (section) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const toggleEditMode = (section) => {
    setEditMode(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const hasData = (field) => {
    return formDataRef.current[field] && formDataRef.current[field].trim() !== '';
  };

  if (loading) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <Text color="gray.600">Loading patient examination...</Text>
        </VStack>
      </Box>
    );
  }

  if (!casesheet) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <Text>Casesheet not found</Text>
      </Box>
    );
  }

  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const headerBg = useColorModeValue('blue.50', 'blue.900');
  const accentColor = 'blue.600';
  const highlightBg = useColorModeValue('blue.50', 'blue.900');

  const SectionCard = ({ title, icon, children, isExpanded, onToggle, badge }) => (
    <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" borderRadius="lg" mb={4}>
      <CardHeader 
        py={3} 
        cursor="pointer" 
        onClick={onToggle}
        bg={isExpanded ? headerBg : 'transparent'}
        borderBottom={isExpanded ? '1px' : '0'}
        borderColor={borderColor}
        borderTopRadius="lg"
      >
        <Flex justify="space-between" align="center">
          <HStack spacing={3}>
            <Flex align="center" justify="center" w="8" h="8" bg={accentColor} borderRadius="md">
              <Icon as={icon} color="white" boxSize={4} />
            </Flex>
            <VStack align="start" spacing={0}>
              <Heading size="md" color="gray.800" fontSize="lg" fontWeight="600">
                {title}
              </Heading>
              <Text fontSize="xs" color="gray.500">
                {getSectionDescription(title)}
              </Text>
            </VStack>
          </HStack>
          <HStack spacing={2}>
            {badge && (
              <Badge colorScheme={badge.color} variant="subtle" fontSize="xs">
                {badge.text}
              </Badge>
            )}
            <IconButton
              icon={isExpanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
              variant="ghost"
              aria-label="Toggle section"
              size="sm"
              color="gray.500"
            />
          </HStack>
        </Flex>
      </CardHeader>
      
      <Collapse in={isExpanded}>
        <CardBody pt={4}>
          {children}
        </CardBody>
      </Collapse>
    </Card>
  );

  const getSectionDescription = (title) => {
    switch(title) {
      case 'Patient Information': return 'Patient demographics and medical history';
      case 'Current Medications': return 'Document existing medication regimen';
      case 'Treatment Plan': return 'Outline management strategy and procedures';
      case 'Prescribed Medications': return 'Prescribe new medications for this visit';
      case 'Diagnosis': return 'Document examination findings and diagnosis';
      case 'ICD Codes': return 'Select appropriate ICD-11 diagnostic codes';
      case 'Precautions': return 'Patient instructions and safety precautions';
      case 'Clinical Notes': return 'Additional clinical observations and notes';
      default: return '';
    }
  };

  const QuickActionItem = ({ icon, label, onClick, colorScheme = 'gray' }) => (
    <MenuItem icon={<Icon as={icon} />} onClick={onClick} py={2}>
      <Text fontWeight="500">{label}</Text>
    </MenuItem>
  );

  const quickActions = {
    followUp: () => navigate('/follow-ups/create', { 
      state: { 
        followUpData: getPatientData(),
        fromExamination: true 
      } 
    }),
    prescription: () => navigate('/prescriptions/create', { 
      state: { 
        prescriptionData: getPatientData(),
        fromExamination: true 
      } 
    }),
    labTests: () => window.open(`/Add-tests/${casesheetId}`, '_blank'),
    procedure: () => navigate("/order/procedure",{ 
      state: { 
        patientData: getPatientData(),
      } 
    })};

  const getPatientData = () => ({
    casesheet_id: casesheet?.casesheet_id,
    patient_id: casesheet?.patient_id,
    patient_name: `${casesheet?.first_name || ''} ${casesheet?.last_name || ''}`,
    patient_age: casesheet?.date_of_birth 
      ? new Date().getFullYear() - new Date(casesheet.date_of_birth).getFullYear()
      : 0,
    patient_gender: casesheet?.gender || '',
    chief_complaint: casesheet?.chief_complaint || '',
    current_medications: formDataRef.current.medications || '',
    allergies: casesheet?.allergies || ''
  });

  const PatientInfoSection = () => (
    <SectionCard
      title="Patient Information"
      icon={FaUserMd}
      isExpanded={expandedSections.patientInfo}
      onToggle={() => toggleSection('patientInfo')}
      badge={{ text: 'Case #' + casesheet.casesheet_id, color: 'blue' }}
    >
      <VStack spacing={4} align="stretch">
        {/* Patient Header */}
        <Flex align="center" gap={4}>
          <Avatar 
            size="lg" 
            name={`${casesheet.first_name} ${casesheet.last_name}`} 
            bg={accentColor} 
            color="white"
            fontSize="xl"
            fontWeight="bold"
          />
          <VStack align="start" spacing={1} flex="1">
            <Heading size="md" color="gray.800">
              {casesheet.first_name} {casesheet.last_name}
            </Heading>
            <Text color="gray.600" fontSize="sm">
              Patient ID: {casesheet.patient_id} • Registered since {new Date(casesheet.created_at).getFullYear()}
            </Text>
          </VStack>
        </Flex>

        <Divider />

        {/* Vital Information */}
        <Box>
          <Text fontWeight="600" color="gray.700" fontSize="sm" mb={3}>VITAL INFORMATION</Text>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <Box>
              <HStack spacing={2} mb={1}>
                <Icon as={FaUserMd} color="gray.500" boxSize={3} />
                <Text fontSize="sm" color="gray.600">Age & Gender</Text>
              </HStack>
              <Text fontWeight="500" fontSize="md">
                {new Date().getFullYear() - new Date(casesheet.date_of_birth).getFullYear()} yrs • {casesheet.gender}
              </Text>
            </Box>
            
            <Box>
              <HStack spacing={2} mb={1}>
                <Icon as={FaHeartbeat} color="gray.500" boxSize={3} />
                <Text fontSize="sm" color="gray.600">Blood Group</Text>
              </HStack>
              <Badge colorScheme="red" variant="subtle" fontSize="sm" px={3} py={1}>
                {casesheet.blood_group || 'Not Recorded'}
              </Badge>
            </Box>
            
            <Box>
              <HStack spacing={2} mb={1}>
                <TimeIcon color="gray.500" boxSize={3} />
                <Text fontSize="sm" color="gray.600">Last Visit</Text>
              </HStack>
              <Text fontSize="md" color="gray.600">Today</Text>
            </Box>
          </SimpleGrid>
        </Box>

        <Divider />

        {/* Chief Complaint */}
        <Box>
          <Flex align="center" gap={2} mb={2}>
            <Icon as={FaClipboardList} color="red.500" boxSize={4} />
            <Text fontWeight="600" color="gray.700" fontSize="sm">CHIEF COMPLAINT</Text>
          </Flex>
          <Box 
            bg="red.50" 
            p={3} 
            borderRadius="md" 
            borderLeft="3px solid"
            borderColor="red.500"
          >
            <Text fontSize="sm" fontWeight="500" color="gray.800">
              {casesheet.chief_complaint || 'No chief complaint recorded'}
            </Text>
          </Box>
        </Box>

        <Divider />

        {/* Medical Alerts */}
        <Box>
          <Flex align="center" gap={2} mb={3}>
            <Icon as={InfoIcon} color="orange.500" boxSize={4} />
            <Text fontWeight="600" color="gray.700" fontSize="sm">MEDICAL ALERTS</Text>
          </Flex>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <Box>
              <HStack spacing={2} mb={1}>
                <Flex align="center" justify="center" w="6" h="6" bg="red.100" borderRadius="md">
                  <Icon as={FaAllergies} color="red.500" boxSize={3} />
                </Flex>
                <Text fontSize="sm" color="gray.600" fontWeight="medium">Allergies</Text>
              </HStack>
              <Text fontSize="sm" fontWeight="500">
                {casesheet.allergies || 'No known allergies'}
              </Text>
            </Box>
            
            <Box>
              <HStack spacing={2} mb={1}>
                <Flex align="center" justify="center" w="6" h="6" bg="blue.100" borderRadius="md">
                  <Icon as={FaHistory} color="blue.500" boxSize={3} />
                </Flex>
                <Text fontSize="sm" color="gray.600" fontWeight="medium">Current Medications</Text>
              </HStack>
              <Text fontSize="sm" fontWeight="500">
                {casesheet.medications || 'No current medications'}
              </Text>
            </Box>
          </SimpleGrid>
        </Box>

        {/* Previous ICD Codes */}
        {formDataRef.current.icdCodes.length > 0 && (
          <>
            <Divider />
            <Box>
              <Flex align="center" gap={2} mb={3}>
                <Icon as={FaFileMedical} color="purple.500" boxSize={4} />
                <Text fontWeight="600" color="gray.700" fontSize="sm">CURRENT ICD CODES</Text>
              </Flex>
              <VStack spacing={2} align="stretch">
                {formDataRef.current.icdCodes.map((icd, index) => (
                  <Box
                    key={index}
                    p={3}
                    bg="purple.50"
                    borderRadius="md"
                    borderLeft="3px solid"
                    borderColor="purple.500"
                  >
                    <HStack spacing={3} align="start">
                      <Badge colorScheme="purple" fontSize="xs" px={2} py={1}>
                        {icd.icd_code}
                      </Badge>
                      <VStack align="start" spacing={1} flex="1">
                        <Text fontSize="sm" fontWeight="500" color="gray.800">
                          {icd.condition_name}
                        </Text>
                        {icd.icd_category && (
                          <Text fontSize="xs" color="gray.600">
                            Category: {icd.icd_category}
                          </Text>
                        )}
                      </VStack>
                    </HStack>
                  </Box>
                ))}
              </VStack>
            </Box>
          </>
        )}
      </VStack>
    </SectionCard>
  );

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header */}
      <Box bg="white" borderBottom="1px" borderColor={borderColor} shadow="sm">
        <Container maxW="container.xl">
          <Flex justify="space-between" align="center" py={4}>
            <HStack spacing={4}>
              <IconButton
                icon={<ChevronLeftIcon />}
                onClick={() => navigate(-1)}
                variant="ghost"
                aria-label="Go back"
                size="md"
              />
              <VStack align="start" spacing={1}>
                <Heading size="lg" color="gray.800" fontWeight="700">
                  Clinical Examination
                </Heading>
                <HStack spacing={4} color="gray.600" fontSize="sm">
                  <Text fontWeight="600">{casesheet.first_name} {casesheet.last_name}</Text>
                  <Text>•</Text>
                  <Text>{new Date().getFullYear() - new Date(casesheet.date_of_birth).getFullYear()} yrs, {casesheet.gender}</Text>
                  <Text>•</Text>
                  <Badge colorScheme="blue" variant="subtle">
                    Case #{casesheet.casesheet_id}
                  </Badge>
                </HStack>
              </VStack>
            </HStack>
            
            <HStack spacing={3}>
              {/* Quick Actions Menu */}
              <Menu>
                <MenuButton as={Button} colorScheme="blue" variant="outline" size="md">
                  <HStack spacing={2}>
                    <FaPlus />
                    <Text>Clinical Actions</Text>
                    <ChevronDownIcon />
                  </HStack>
                </MenuButton>
                <MenuList>
                  <MenuGroup title="Patient Management">
                    {/* <QuickActionItem
                      icon={CalendarIcon}
                      label="Schedule Follow-up"
                      onClick={quickActions.followUp}
                    /> */}
                    <QuickActionItem
                      icon={FaPills}
                      label="Create Prescription"
                      onClick={quickActions.prescription}
                    />
                    <QuickActionItem
                      icon={FaFlask}
                      label="Order Lab Tests"
                      onClick={quickActions.labTests}
                    />
                    <QuickActionItem
                      icon={GiScalpel}
                      label="Order Procedure"
                      onClick={quickActions.procedure}
                    />
                  </MenuGroup>
                </MenuList>
              </Menu>

              <Button variant="outline" onClick={() => navigate(-1)} size="md">
                Cancel
              </Button>
              <Button 
                colorScheme="blue" 
                onClick={handleSave}
                isLoading={saving}
                loadingText="Saving..."
                size="md"
                leftIcon={<CheckCircleIcon />}
              >
                Save Examination
              </Button>
            </HStack>
          </Flex>
        </Container>
      </Box>

      <Container maxW="container.xl" py={6}>
        {/* Single Column Layout */}
        <VStack spacing={6} align="stretch">
          {/* Patient Information Section */}
          <PatientInfoSection />

          {/* Examination Status */}
          <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" borderRadius="lg">
            <CardBody>
              <Flex justify="space-between" align="center">
                <VStack align="start" spacing={1}>
                  <Text fontWeight="600" fontSize="lg" color="gray.800">
                    Examination Progress
                  </Text>
                  <Text fontSize="sm" color="gray.600">
                    Documenting clinical examination notes
                  </Text>
                </VStack>
                <Box w="200px">
                  <Flex justify="space-between" mb={1}>
                    <Text fontSize="xs" color="gray.600">Progress</Text>
                    <Text fontSize="xs" color="gray.600" fontWeight="600">60%</Text>
                  </Flex>
                  <Box w="100%" h="2" bg="gray.200" borderRadius="full" overflow="hidden">
                    <Box w="60%" h="100%" bg={accentColor} borderRadius="full" />
                  </Box>
                </Box>
              </Flex>
            </CardBody>
          </Card>

          {/* Clinical Examination Sections */}
          <SectionCard
            title="Current Medications"
            icon={FaHistory}
            isExpanded={expandedSections.currentMedications}
            onToggle={() => toggleSection('currentMedications')}
            badge={{ text: 'Required', color: 'red' }}
          >
            {hasData('medications') && !editMode.currentMedications ? (
              <Box>
                <Flex justify="space-between" align="center" mb={3}>
                  <Text fontWeight="500" fontSize="sm">Document Current Medications</Text>
                  <Button
                    size="sm"
                    leftIcon={<EditIcon />}
                    onClick={() => toggleEditMode('currentMedications')}
                    colorScheme="blue"
                    variant="outline"
                  >
                    Edit
                  </Button>
                </Flex>
                <Box
                  p={4}
                  bg="gray.50"
                  borderRadius="md"
                  border="1px solid"
                  borderColor="gray.200"
                >
                  <Text fontSize="sm" whiteSpace="pre-wrap">
                    {formDataRef.current.medications}
                  </Text>
                </Box>
              </Box>
            ) : (
              <FormControl>
                <Flex justify="space-between" align="center" mb={2}>
                  <FormLabel fontWeight="500" fontSize="sm" mb={0}>Document Current Medications</FormLabel>
                  {hasData('medications') && (
                    <Button
                      size="xs"
                      onClick={() => toggleEditMode('currentMedications')}
                      variant="ghost"
                    >
                      Cancel
                    </Button>
                  )}
                </Flex>
                <Textarea
                  defaultValue={formDataRef.current.medications}
                  onChange={(e) => handleInputChange('medications', e.target.value)}
                  placeholder="List all current medications with dosages, frequencies, and durations..."
                  rows={4}
                  fontSize="sm"
                  focusBorderColor={accentColor}
                />
                <Text fontSize="xs" color="gray.500" mt={2}>
                  Include prescription medications, OTC drugs, supplements, and traditional remedies
                </Text>
              </FormControl>
            )}
          </SectionCard>

          <SectionCard
            title="Treatment Plan"
            icon={FaClinicMedical}
            isExpanded={expandedSections.treatment}
            onToggle={() => toggleSection('treatment')}
          >
            {hasData('treatment') && !editMode.treatment ? (
              <Box>
                <Flex justify="space-between" align="center" mb={3}>
                  <Text fontWeight="500" fontSize="sm">Treatment Protocol</Text>
                  <Button
                    size="sm"
                    leftIcon={<EditIcon />}
                    onClick={() => toggleEditMode('treatment')}
                    colorScheme="blue"
                    variant="outline"
                  >
                    Edit
                  </Button>
                </Flex>
                <Box
                  p={4}
                  bg="gray.50"
                  borderRadius="md"
                  border="1px solid"
                  borderColor="gray.200"
                >
                  <Text fontSize="sm" whiteSpace="pre-wrap">
                    {formDataRef.current.treatment}
                  </Text>
                </Box>
              </Box>
            ) : (
              <FormControl>
                <Flex justify="space-between" align="center" mb={2}>
                  <FormLabel fontWeight="500" fontSize="sm" mb={0}>Treatment Protocol</FormLabel>
                  {hasData('treatment') && (
                    <Button
                      size="xs"
                      onClick={() => toggleEditMode('treatment')}
                      variant="ghost"
                    >
                      Cancel
                    </Button>
                  )}
                </Flex>
                <Textarea
                  defaultValue={formDataRef.current.treatment}
                  onChange={(e) => handleMedicalNotesChange('treatment', e.target.value)}
                  placeholder="Outline the treatment plan, procedures, therapeutic interventions, and management strategy..."
                  rows={5}
                  fontSize="sm"
                  focusBorderColor={accentColor}
                />
              </FormControl>
            )}
          </SectionCard>

          <SectionCard
            title="Prescribed Medications"
            icon={FaFilePrescription}
            isExpanded={expandedSections.prescribedMedications}
            onToggle={() => toggleSection('prescribedMedications')}
            badge={{ text: `${formDataRef.current.prescribedMeds.length} meds`, color: 'blue' }}
          >
            <VStack align="stretch" spacing={4}>
              {formDataRef.current.prescribedMeds.map((med, index) => (
                <Box 
                  key={med.id} 
                  p={4} 
                  border="1px" 
                  borderColor={borderColor} 
                  borderRadius="md" 
                  bg={highlightBg}
                  position="relative"
                >
                  <Flex justify="space-between" align="center" mb={3}>
                    <HStack spacing={2}>
                      <Tag colorScheme="blue" size="sm">#{index + 1}</Tag>
                      <Text fontWeight="500" fontSize="sm">Medication Details</Text>
                    </HStack>
                    <IconButton
                      icon={<DeleteIcon />}
                      size="sm"
                      variant="ghost"
                      colorScheme="red"
                      onClick={() => removeMedication(index)}
                      aria-label="Remove medication"
                    />
                  </Flex>
                  
                  <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3}>
                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="medium">Drug Name</FormLabel>
                      <Input
                        defaultValue={med.name || ''}
                        onChange={(e) => updateMedication(index, 'name', e.target.value)}
                        placeholder="Enter drug name"
                        size="sm"
                        fontSize="sm"
                        focusBorderColor={accentColor}
                      />
                    </FormControl>
                    
                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="medium">Dosage</FormLabel>
                      <Input
                        defaultValue={med.dosage || ''}
                        onChange={(e) => updateMedication(index, 'dosage', e.target.value)}
                        placeholder="e.g., 500mg"
                        size="sm"
                        fontSize="sm"
                        focusBorderColor={accentColor}
                      />
                    </FormControl>
                    
                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="medium">Frequency</FormLabel>
                      <Select
                        defaultValue={med.frequency || ''}
                        onChange={(e) => updateMedication(index, 'frequency', e.target.value)}
                        size="sm"
                        fontSize="sm"
                        focusBorderColor={accentColor}
                      >
                        <option value="">Select frequency</option>
                        <option value="OD">Once Daily (OD)</option>
                        <option value="BD">Twice Daily (BD)</option>
                        <option value="TDS">Thrice Daily (TDS)</option>
                        <option value="QID">Four Times (QID)</option>
                        <option value="PRN">As Needed (PRN)</option>
                      </Select>
                    </FormControl>
                    
                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="medium">Route</FormLabel>
                      <Select
                        defaultValue={med.route || 'oral'}
                        onChange={(e) => updateMedication(index, 'route', e.target.value)}
                        size="sm"
                        fontSize="sm"
                        focusBorderColor={accentColor}
                      >
                        <option value="oral">Oral</option>
                        <option value="iv">IV</option>
                        <option value="im">IM</option>
                        <option value="topical">Topical</option>
                        <option value="inhalation">Inhalation</option>
                      </Select>
                    </FormControl>
                    
                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="medium">Duration</FormLabel>
                      <Input
                        defaultValue={med.duration || ''}
                        onChange={(e) => updateMedication(index, 'duration', e.target.value)}
                        placeholder="e.g., 7 days"
                        size="sm"
                        fontSize="sm"
                        focusBorderColor={accentColor}
                      />
                    </FormControl>
                    
                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="medium">Instructions</FormLabel>
                      <Input
                        defaultValue={med.instructions || ''}
                        onChange={(e) => updateMedication(index, 'instructions', e.target.value)}
                        placeholder="Special instructions"
                        size="sm"
                        fontSize="sm"
                        focusBorderColor={accentColor}
                      />
                    </FormControl>
                  </SimpleGrid>
                </Box>
              ))}
              
              <Button 
                onClick={addMedication} 
                variant="outline" 
                colorScheme="blue" 
                size="sm"
                leftIcon={<FaPlus />}
                width="fit-content"
              >
                Add Medication
              </Button>
            </VStack>
          </SectionCard>

          <SectionCard
            title="Diagnosis"
            icon={FaStethoscope}
            isExpanded={expandedSections.diagnosis}
            onToggle={() => toggleSection('diagnosis')}
          >
            {hasData('diagnosis') && !editMode.diagnosis ? (
              <Box>
                <Flex justify="space-between" align="center" mb={3}>
                  <Text fontWeight="500" fontSize="sm">Clinical Diagnosis</Text>
                  <Button
                    size="sm"
                    leftIcon={<EditIcon />}
                    onClick={() => toggleEditMode('diagnosis')}
                    colorScheme="blue"
                    variant="outline"
                  >
                    Edit
                  </Button>
                </Flex>
                <Box
                  p={4}
                  bg="gray.50"
                  borderRadius="md"
                  border="1px solid"
                  borderColor="gray.200"
                >
                  <Text fontSize="sm" whiteSpace="pre-wrap">
                    {formDataRef.current.diagnosis}
                  </Text>
                </Box>
              </Box>
            ) : (
              <FormControl>
                <Flex justify="space-between" align="center" mb={2}>
                  <FormLabel fontWeight="500" fontSize="sm" mb={0}>Clinical Diagnosis</FormLabel>
                  {hasData('diagnosis') && (
                    <Button
                      size="xs"
                      onClick={() => toggleEditMode('diagnosis')}
                      variant="ghost"
                    >
                      Cancel
                    </Button>
                  )}
                </Flex>
                <Textarea
                  defaultValue={formDataRef.current.diagnosis}
                  onChange={(e) => handleMedicalNotesChange('diagnosis', e.target.value)}
                  placeholder="Document the clinical diagnosis, examination findings, and differential diagnosis..."
                  rows={4}
                  fontSize="sm"
                  focusBorderColor={accentColor}
                />
              </FormControl>
            )}
          </SectionCard>

          <SectionCard
            title="ICD Codes"
            icon={FaFileMedical}
            isExpanded={expandedSections.icdCodes}
            onToggle={() => toggleSection('icdCodes')}
          >
            <VStack spacing={4} align="stretch">
              {/* Selected ICD Codes */}
              {formDataRef.current.icdCodes.length > 0 && (
                <Box>
                  <Text fontWeight="500" fontSize="sm" mb={2}>Selected ICD Codes</Text>
                  <VStack spacing={2} align="stretch">
                    {formDataRef.current.icdCodes.map((icd, index) => (
                      <Box
                        key={index}
                        p={3}
                        bg="blue.50"
                        borderRadius="md"
                        border="1px solid"
                        borderColor="blue.200"
                      >
                        <HStack justify="space-between">
                          <VStack align="start" spacing={1}>
                            <Text fontWeight="600" fontSize="sm" color="blue.800">
                              {icd.icd_code}
                            </Text>
                            <Text fontSize="sm" color="gray.700">
                              {icd.condition_name}
                            </Text>
                            {icd.icd_category && (
                              <Badge size="sm" colorScheme="blue">
                                {icd.icd_category}
                              </Badge>
                            )}
                          </VStack>
                          <IconButton
                            icon={<DeleteIcon />}
                            size="sm"
                            colorScheme="red"
                            variant="ghost"
                            onClick={() => removeIcdCode(index)}
                            aria-label="Remove ICD code"
                          />
                        </HStack>
                      </Box>
                    ))}
                  </VStack>
                </Box>
              )}

              {/* Search and Category Selection */}
              <Box>
                <Text fontWeight="500" fontSize="sm" mb={2}>Add ICD Codes</Text>
                <VStack spacing={3}>
                  <HStack spacing={3} w="full">
                    <FormControl flex={1}>
                      <FormLabel fontSize="xs" fontWeight="medium">Search by code or condition</FormLabel>
                      <Input
                        value={searchTerm}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        placeholder="Search ICD codes..."
                        size="sm"
                        fontSize="sm"
                        focusBorderColor={accentColor}
                      />
                    </FormControl>
                    <Text fontSize="sm" color="gray.500" alignSelf="end" pb={1}>OR</Text>
                    <FormControl flex={1}>
                      <FormLabel fontSize="xs" fontWeight="medium">Filter by category</FormLabel>
                      <Select
                        value={selectedCategory}
                        onChange={(e) => handleCategoryChange(e.target.value)}
                        size="sm"
                        fontSize="sm"
                        focusBorderColor={accentColor}
                        placeholder="Select category"
                      >
                        {icdCategories.map((category, index) => (
                          <option key={index} value={category}>
                            {category}
                          </option>
                        ))}
                      </Select>
                    </FormControl>
                  </HStack>

                  {/* ICD Code Results */}
                  {icdCodes.length > 0 && (
                    <Box maxH="200px" overflowY="auto" w="full" border="1px solid" borderColor="gray.200" borderRadius="md">
                      <VStack spacing={0} align="stretch">
                        {icdCodes.slice(0, 10).map((icd, index) => (
                          <Box
                            key={icd.icd_id}
                            p={2}
                            borderBottom={index < Math.min(icdCodes.length, 10) - 1 ? "1px solid" : "none"}
                            borderColor="gray.100"
                            cursor="pointer"
                            onClick={() => addIcdCode(icd)}
                            _hover={{ bg: "gray.50" }}
                          >
                            <HStack justify="space-between">
                              <VStack align="start" spacing={0} flex={1}>
                                <Text fontWeight="600" fontSize="sm" color="blue.600">
                                  {icd.icd_code}
                                </Text>
                                <Text fontSize="xs" color="gray.600" noOfLines={2}>
                                  {icd.condition_name}
                                </Text>
                                {icd.icd_category && (
                                  <Badge size="xs" colorScheme="gray">
                                    {icd.icd_category}
                                  </Badge>
                                )}
                              </VStack>
                              <IconButton
                                icon={<FaPlus />}
                                size="sm"
                                colorScheme="blue"
                                variant="ghost"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  addIcdCode(icd);
                                }}
                                aria-label="Add ICD code"
                              />
                            </HStack>
                          </Box>
                        ))}
                      </VStack>
                    </Box>
                  )}
                  
                  {searchTerm.length > 0 && searchTerm.length <= 2 && (
                    <Text fontSize="xs" color="gray.500">
                      Type at least 3 characters to search
                    </Text>
                  )}
                </VStack>
              </Box>
            </VStack>
          </SectionCard>

          <SectionCard
            title="Precautions"
            icon={FaNotesMedical}
            isExpanded={expandedSections.precautions}
            onToggle={() => toggleSection('precautions')}
          >
            {hasData('precautions') && !editMode.precautions ? (
              <Box>
                <Flex justify="space-between" align="center" mb={3}>
                  <Text fontWeight="500" fontSize="sm">Patient Instructions & Precautions</Text>
                  <Button
                    size="sm"
                    leftIcon={<EditIcon />}
                    onClick={() => toggleEditMode('precautions')}
                    colorScheme="blue"
                    variant="outline"
                  >
                    Edit
                  </Button>
                </Flex>
                <Box
                  p={4}
                  bg="gray.50"
                  borderRadius="md"
                  border="1px solid"
                  borderColor="gray.200"
                >
                  <Text fontSize="sm" whiteSpace="pre-wrap">
                    {formDataRef.current.precautions}
                  </Text>
                </Box>
              </Box>
            ) : (
              <FormControl>
                <Flex justify="space-between" align="center" mb={2}>
                  <FormLabel fontWeight="500" fontSize="sm" mb={0}>Patient Instructions & Precautions</FormLabel>
                  {hasData('precautions') && (
                    <Button
                      size="xs"
                      onClick={() => toggleEditMode('precautions')}
                      variant="ghost"
                    >
                      Cancel
                    </Button>
                  )}
                </Flex>
                <Textarea
                  defaultValue={formDataRef.current.precautions}
                  onChange={(e) => handleMedicalNotesChange('precautions', e.target.value)}
                  placeholder="Specify precautions, activity restrictions, dietary advice, and patient instructions..."
                  rows={4}
                  fontSize="sm"
                  focusBorderColor={accentColor}
                />
              </FormControl>
            )}
          </SectionCard>

          <SectionCard
            title="Clinical Notes"
            icon={FaFileMedical}
            isExpanded={expandedSections.clinicalNotes}
            onToggle={() => toggleSection('clinicalNotes')}
          >
            {hasData('clinicalNotes') && !editMode.clinicalNotes ? (
              <Box>
                <Flex justify="space-between" align="center" mb={3}>
                  <Text fontWeight="500" fontSize="sm">Additional Clinical Notes</Text>
                  <Button
                    size="sm"
                    leftIcon={<EditIcon />}
                    onClick={() => toggleEditMode('clinicalNotes')}
                    colorScheme="blue"
                    variant="outline"
                  >
                    Edit
                  </Button>
                </Flex>
                <Box
                  p={4}
                  bg="gray.50"
                  borderRadius="md"
                  border="1px solid"
                  borderColor="gray.200"
                >
                  <Text fontSize="sm" whiteSpace="pre-wrap">
                    {formDataRef.current.clinicalNotes}
                  </Text>
                </Box>
              </Box>
            ) : (
              <FormControl>
                <Flex justify="space-between" align="center" mb={2}>
                  <FormLabel fontWeight="500" fontSize="sm" mb={0}>Additional Clinical Notes</FormLabel>
                  {hasData('clinicalNotes') && (
                    <Button
                      size="xs"
                      onClick={() => toggleEditMode('clinicalNotes')}
                      variant="ghost"
                    >
                      Cancel
                    </Button>
                  )}
                </Flex>
                <Textarea
                  defaultValue={formDataRef.current.clinicalNotes}
                  onChange={(e) => handleMedicalNotesChange('clinicalNotes', e.target.value)}
                  placeholder="Document any additional clinical observations, follow-up recommendations, or notes..."
                  rows={4}
                  fontSize="sm"
                  focusBorderColor={accentColor}
                />
              </FormControl>
            )}
          </SectionCard>

          {/* Final Action Card */}
          <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" borderRadius="lg">
            <CardBody>
              <Flex justify="space-between" align="center">
                <VStack align="start" spacing={1}>
                  <Text fontWeight="600" color="gray.800">
                    Examination Documentation Complete
                  </Text>
                  <Text fontSize="sm" color="gray.600">
                    Review and finalize the examination notes
                  </Text>
                </VStack>
                <HStack spacing={3}>
                  <Button 
                    variant="outline" 
                    onClick={() => navigate(-1)}
                    size="md"
                  >
                    Cancel
                  </Button>
                  <Button 
                    colorScheme="blue" 
                    onClick={handleSave}
                    isLoading={saving}
                    loadingText="Finalizing..."
                    size="md"
                    leftIcon={<CheckCircleIcon />}
                  >
                    Finalize Examination
                  </Button>
                </HStack>
              </Flex>
            </CardBody>
          </Card>
        </VStack>
      </Container>
    </Box>
  );
};

export default StartExaminationPage;