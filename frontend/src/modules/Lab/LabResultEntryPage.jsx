import React, { useState, useEffect } from 'react';
import {
  Box, Container, VStack, HStack, Heading, Text, Button, FormControl,
  FormLabel, Input, Textarea, Grid, GridItem, Badge, Alert, AlertIcon,
  Spinner, Icon, Flex, useToast, NumberInput, NumberInputField,
  NumberInputStepper, NumberIncrementStepper, NumberDecrementStepper,
  SimpleGrid, Divider, Progress, Breadcrumb, BreadcrumbItem, BreadcrumbLink,
  IconButton, Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, useDisclosure, Select
} from '@chakra-ui/react';
import { useForm } from 'react-hook-form';
import axios from 'axios';
import { 
  FiCheckCircle, FiAlertCircle, FiFileText, FiUser, FiCalendar, 
  FiDroplet, FiArrowLeft, FiSave, FiX, FiInfo, FiClock, 
  FiAlertTriangle, FiActivity, FiThermometer, FiTarget
} from 'react-icons/fi';
import { FaFlask, FaUserMd, FaVial, FaQrcode, FaHospital } from 'react-icons/fa';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

const LabResultEntryPage = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const employeeId = user?.employee_id || user?.id;
  const [testData, setTestData] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [resultData, setResultData] = useState({});
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [previewImage, setPreviewImage] = useState(null);
  const [hasAttachment, setHasAttachment] = useState(false);
  const [selectedRanges, setSelectedRanges] = useState({});
  const { isOpen, onOpen, onClose } = useDisclosure();
  
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { register, handleSubmit, formState: { errors }, reset } = useForm();

  useEffect(() => {
    if (location.state?.testData) {
      setTestData(location.state.testData);
      initializeResultData(location.state.testData);
      setLoading(false);
    } else {
      setLoading(false); // the page shows its own "No test selected" panel
    }
  }, [location]);

  const initializeResultData = (test) => {
    const initialResultData = {};
    if (test.test_parameters && Array.isArray(test.test_parameters)) {
      test.test_parameters.forEach(param => {
        initialResultData[param.name] = { value: '', result: 'not_entered' };
      });
    }
    setResultData(initialResultData);
  };

  const calculateAge = (dateOfBirth) => {
    if (!dateOfBirth) return 'N/A';
    const dob = new Date(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) age--;
    return age;
  };

  const getAgeGroupCategory = (age, gender) => {
    if (age < 1) return 'newborn';
    if (age < 18) return gender?.toLowerCase() === 'male' ? 'childMale' : 'childFemale';
    if (age >= 60) return gender?.toLowerCase() === 'male' ? 'seniorCitizenMale' : 'seniorCitizenFemale';
    return gender?.toLowerCase() === 'male' ? 'adultMale' : 'adultFemale';
  };

  const getApplicableRange = (param, paramName) => {
    if (!param || !param.ranges) return null;
    const age = calculateAge(testData.date_of_birth);
    const gender = testData.gender;
    if (selectedRanges[paramName] && param.ranges[selectedRanges[paramName]]) {
      return { rangeKey: selectedRanges[paramName], range: param.ranges[selectedRanges[paramName]], isManuallySelected: true };
    }
    if (param.ranges.useSameRange === true) {
      if (param.ranges.adultMale) return { rangeKey: 'adultMale', range: param.ranges.adultMale, useSameRange: true };
    }
    const ageGroupKey = getAgeGroupCategory(age, gender);
    if (param.ranges[ageGroupKey]) return { rangeKey: ageGroupKey, range: param.ranges[ageGroupKey] };
    return null;
  };

  const getAvailableRangeOptions = (param) => {
    if (!param.ranges) return [];
    const options = [];
    const rangeLabels = {
      'newborn': 'Newborn (< 1 year)', 'childMale': 'Child - Male (1-17 years)', 'childFemale': 'Child - Female (1-17 years)',
      'adultMale': 'Adult - Male (18-59 years)', 'adultFemale': 'Adult - Female (18-59 years)',
      'seniorCitizenMale': 'Senior Citizen - Male (60+ years)', 'seniorCitizenFemale': 'Senior Citizen - Female (60+ years)',
      'pregnantWomen': 'Pregnant Women'
    };
    Object.keys(param.ranges).forEach(key => {
      if (key !== 'useSameRange' && param.ranges[key] && typeof param.ranges[key] === 'object') {
        options.push({ value: key, label: rangeLabels[key] || key });
      }
    });
    return options;
  };

  const handleRangeSelection = (paramName, rangeKey) => {
    setSelectedRanges(prev => ({ ...prev, [paramName]: rangeKey }));
    const currentValue = resultData[paramName]?.value;
    if (currentValue) handleResultChange(paramName, currentValue);
  };

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
      if (!validTypes.includes(file.type)) {
        toast({ title: 'Invalid file type', description: 'Please upload only images or PDF files', status: 'error', duration: 3000 });
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: 'File too large', description: 'File size should not exceed 5MB', status: 'error', duration: 3000 });
        return;
      }
      setUploadedFile(file);
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => setPreviewImage(reader.result);
        reader.readAsDataURL(file);
      } else {
        setPreviewImage(null);
      }
      toast({ title: 'File uploaded', description: `${file.name} has been uploaded successfully`, status: 'success', duration: 2000 });
    }
  };

  const handleResultChange = (paramName, value) => {
    setResultData(prev => ({
      ...prev,
      [paramName]: { value: value, result: checkNormalRangeValue(paramName, value) }
    }));
  };

  const checkNormalRangeValue = (paramName, value) => {
    if (!value || value === '') return 'not_entered';
    const param = testData.test_parameters.find(p => p.name === paramName);
    if (!param) return 'not_entered';
    if (param.type === 'quantitative') {
      const numValue = parseFloat(value);
      if (isNaN(numValue)) return 'warning';
      const applicableRange = getApplicableRange(param, paramName);
      const minVal = parseFloat(applicableRange?.range?.min);
      const maxVal = parseFloat(applicableRange?.range?.max);
      // no range for this patient: say nothing rather than "Normal"
      if (isNaN(minVal) && isNaN(maxVal)) return 'entered';
      return numValue < minVal || numValue > maxVal ? 'abnormal' : 'normal';
    }
    return 'entered';
  };

  const getRangeDisplayStatus = (paramName, value) => {
    const param = testData?.test_parameters?.find(p => p.name === paramName);
    const status = resultData[paramName]?.result || 'not_entered';
    const currentValue = resultData[paramName]?.value;
    if (param && param.type !== 'quantitative' && currentValue) return currentValue;
    switch(status) {
      case 'abnormal': return 'Abnormal';
      case 'normal': return 'Normal';
      case 'entered': return currentValue || 'Entered';
      default: return 'Not entered';
    }
  };

  const getRangeColorScheme = (paramName) => {
    const param = testData?.test_parameters?.find(p => p.name === paramName);
    const status = resultData[paramName]?.result || 'not_entered';
    if (param && param.type !== 'quantitative' && status === 'entered') return 'purple';
    switch(status) {
      case 'abnormal': return 'red';
      case 'normal': return 'green';
      case 'entered': return 'purple';
      default: return 'blue';
    }
  };

  const getStatusIcon = (paramName) => {
    const param = testData?.test_parameters?.find(p => p.name === paramName);
    const status = resultData[paramName]?.result || 'not_entered';
    if (param && param.type !== 'quantitative' && status === 'entered') return FiCheckCircle;
    switch(status) {
      case 'abnormal': return FiAlertTriangle;
      case 'normal': return FiCheckCircle;
      case 'entered': return FiCheckCircle;
      default: return FiInfo;
    }
  };

  const onSubmit = async (formData) => {
    if (!testData) {
      toast({ title: 'No test data', description: 'Test data is missing', status: 'error', duration: 3000 });
      return;
    }
    setSubmitting(true);
    try {
      let allFilled = true;
      testData.test_parameters?.forEach(param => {
        const paramData = resultData[param.name];
        if (!paramData || !paramData.value || paramData.value.trim() === '') allFilled = false;
      });

      if (!allFilled) {
        toast({ title: 'Incomplete data', description: 'Please fill all test parameters', status: 'warning', duration: 3000 });
        setSubmitting(false);
        return;
      }

      const formattedResultData = {};
      const rangesData = {};
      
      Object.keys(resultData).forEach(paramName => {
        formattedResultData[paramName] = {
          value: resultData[paramName].value,
          result: resultData[paramName].result
        };
        const param = testData.test_parameters.find(p => p.name === paramName);
        if (param) {
          if (param.type === 'quantitative') {
            const applicableRange = getApplicableRange(param, paramName);
            if (applicableRange && applicableRange.range) {
              rangesData[paramName] = {
                rangeKey: applicableRange.rangeKey, min: applicableRange.range.min, max: applicableRange.range.max,
                unit: param.unit || '', useSameRange: applicableRange.useSameRange || false,
                isManuallySelected: applicableRange.isManuallySelected || false
              };
            } else { rangesData[paramName] = null; }
          } else { rangesData[paramName] = null; }
        } else { rangesData[paramName] = null; }
      });

      const payload = {
        hospital_id: parseInt(hospitalId),
        test_order_id: parseInt(testData.order_id),
        test_id: parseInt(testData.test_id),
        patient_id: parseInt(testData.patient_id),
        casesheet_id: testData.casesheet_id ? parseInt(testData.casesheet_id) : null,
        visit_id: testData.visit_id || null,
        umr_no: testData.umr_no || null,
        result_data: formattedResultData,
        ranges_data: rangesData,
        remarks: remarks || null,
        result_entered_by: parseInt(employeeId) || null
      };

      const response = await axios.post(`${BaseUrl}/lab-test-results`, payload, { headers: { 'Content-Type': 'application/json' } });

      if (response.data.success) {
        toast({ title: 'Success', description: 'Lab test result has been saved successfully', status: 'success', duration: 5000 });
        reset();
        setTimeout(() => navigate('/add-test-result-entry'), 1500);
      }
    } catch (error) {
      toast({ title: 'Error', description: error.response?.data?.message || 'Failed to save lab test result', status: 'error', duration: 5000 });
    } finally {
      setSubmitting(false);
    }
  };

  const getParameterIcon = (paramName) => {
    const name = paramName.toLowerCase();
    if (name.includes('t3') || name.includes('t4') || name.includes('tsh')) return FiActivity;
    if (name.includes('hemoglobin') || name.includes('hgb')) return FiDroplet;
    if (name.includes('glucose') || name.includes('sugar')) return FiTarget;
    if (name.includes('temperature')) return FiThermometer;
    if (name.includes('pressure') || name.includes('bp')) return FiActivity;
    return FaFlask;
  };

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F1F1F1">
        <VStack spacing={4}>
          <Spinner size="xl" color="#111111" thickness="4px" />
          <Text color="var(--hx-muted)" fontSize="13px">Loading test data...</Text>
        </VStack>
      </Flex>
    );
  }

  if (!testData) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F1F1F1">
        <Alert status="warning" borderRadius="8px" bg="#fffbeb" border="1px solid #fef3c7" maxW="md">
          <AlertIcon color="#92400E" />
          <Box>
            <Heading fontSize="13px" mb="4px" color="#5f6b7a">No test selected</Heading>
            <Text fontSize="13px" color="var(--hx-muted)">Please go back and select a test from the list</Text>
          </Box>
          <Button ml="auto" h="30px" px="12px" variant="outline" borderColor="var(--hx-warning-ink)" color="var(--hx-warning-ink)" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-warning-soft)" }} onClick={() => navigate('/add-test-result-entry')}>Go Back</Button>
        </Alert>
      </Flex>
    );
  }

  // Color mapping for flat badges
  const colorMap = {
    green: { bg: '#f0fdf4', color: '#166534' },
    red: { bg: '#fef2f2', color: '#B91C1C' },
    purple: { bg: '#f5f3ff', color: '#4A3FD1' },
    blue: { bg: '#F0EEFE', color: '#111111' },
    orange: { bg: '#fff7ed', color: '#C2410C' }
  };

  return (
    <Box bg="#F1F1F1" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        <VStack spacing="16px" align="stretch">
          {/* Header */}
          <Flex justify="space-between" align="center" mb="4px" pb="16px" borderBottom="1px solid #EFEFEF">
            <Box>
              <Breadcrumb fontSize="13px" mb="8px">
                <BreadcrumbItem><BreadcrumbLink color="#111111" onClick={() => navigate('/add-test-result-entry')} cursor="pointer">Lab Tests</BreadcrumbLink></BreadcrumbItem>
                <BreadcrumbItem><BreadcrumbLink color="#6B6B75">Result Entry</BreadcrumbLink></BreadcrumbItem>
                <BreadcrumbItem isCurrentPage><BreadcrumbLink color="#6B6B75">{testData.test_name}</BreadcrumbLink></BreadcrumbItem>
              </Breadcrumb>
              <Flex align="center" gap="12px">
                <IconButton icon={<FiArrowLeft size={14} />} variant="ghost" onClick={() => navigate('/add-test-result-entry')} aria-label="Go back" size="sm" color="#6B6B75" _hover={{ bg: "#f5f7fa" }} />
                <Heading fontSize="18px" fontWeight="600" color="#161616">Enter Lab Results</Heading>
              </Flex>
              <Text fontSize="13px" color="var(--hx-muted)" ml="44px" mt="2px">Record laboratory test findings for patient evaluation</Text>
            </Box>
            <Flex bg="#F0EEFE" borderRadius="6px" px="10px" py="6px" align="center">
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">ORDER #{testData.order_id}</Text>
            </Flex>
          </Flex>

          {/* Patient & Test Info */}
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing="16px">
            <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
              <Flex align="center" gap="8px" mb="12px">
                <FaUserMd size={12} color="#111111" />
                <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">Patient Information</Text>
              </Flex>
              <SimpleGrid columns={2} spacing="12px">
                <Box><Text fontSize="13px" color="var(--hx-placeholder)" mb="2px">PATIENT NAME</Text><Text fontSize="13px" color="var(--hx-ink)" fontWeight="500">{testData.patient_first_name} {testData.patient_last_name}</Text></Box>
                <Box><Text fontSize="13px" color="var(--hx-placeholder)" mb="2px">UMR NO</Text><Text fontSize="13px" color="var(--hx-ink)">{testData.umr_no || '—'}</Text></Box>
                <Box><Text fontSize="13px" color="var(--hx-placeholder)" mb="2px">VISIT ID</Text><Text fontSize="13px" color="var(--hx-ink)">{testData.visit_id || '—'}</Text></Box>
                <Box><Text fontSize="13px" color="var(--hx-placeholder)" mb="2px">AGE / GENDER</Text><Text fontSize="13px" color="var(--hx-ink)">{calculateAge(testData.date_of_birth)}y, {testData.gender || '—'}</Text></Box>
              </SimpleGrid>
            </Box>

            <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px">
              <Flex align="center" gap="8px" mb="12px">
                <FaFlask size={12} color="#111111" />
                <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">Test Information</Text>
              </Flex>
              <SimpleGrid columns={2} spacing="12px">
                <Box><Text fontSize="13px" color="var(--hx-placeholder)" mb="2px">TEST NAME</Text><Text fontSize="13px" color="var(--hx-ink)" fontWeight="500">{testData.test_name}</Text></Box>
                <Box><Text fontSize="13px" color="var(--hx-placeholder)" mb="2px">PRIORITY</Text><Flex bg={testData.priority === 'urgent' ? colorMap.red.bg : colorMap.blue.bg} borderRadius="4px" px="6px" py="2px" display="inline-flex"><Text fontSize="13px" fontWeight="500" color={testData.priority === 'urgent' ? colorMap.red.color : colorMap.blue.color}>{testData.priority || 'Routine'}</Text></Flex></Box>
                <Box><Text fontSize="13px" color="var(--hx-placeholder)" mb="2px">SAMPLE TYPE</Text><Text fontSize="13px" color="var(--hx-ink)">{testData.sample_type || '—'}</Text></Box>
                <Box><Text fontSize="13px" color="var(--hx-placeholder)" mb="2px">CONTAINER</Text><Text fontSize="13px" color="var(--hx-ink)">{testData.container_type || '—'}</Text></Box>
              </SimpleGrid>
            </Box>
          </SimpleGrid>

          {/* Results Entry Form */}
          <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
            <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">Test Results Entry</Text>
            </Flex>
            
            <form onSubmit={handleSubmit(onSubmit)}>
              <Box p="20px">
                <VStack spacing="12px" align="stretch">
                  {testData.test_parameters && testData.test_parameters.length > 0 && (
                    <Box>
                      <Text fontSize="14px" color="var(--hx-ink)" fontWeight="600" mb="12px">Enter Test Values</Text>
                      <VStack spacing="12px" align="stretch">
                        {testData.test_parameters.map((param, index) => {
                          const rangeColor = getRangeColorScheme(param.name);
                          const flatColors = colorMap[rangeColor] || colorMap.blue;
                          const StatusIcon = getStatusIcon(param.name);
                          const ParameterIcon = getParameterIcon(param.name);
                          const currentValue = resultData[param.name]?.value || '';
                          const applicableRange = getApplicableRange(param, param.name);
                          const availableRangeOptions = getAvailableRangeOptions(param);
                          const isQuantitative = param.type === 'quantitative';
                          const isQualitative = param.type === 'qualitative';
                          const isSemiQuantitative = param.type === 'semi-quantitative';
                          const isCategorical = param.type === 'categorical';
                          
                          return (
                            <Box key={index} bg="white" border="1px solid var(--hx-line-soft)" borderLeft="1px solid" borderLeftColor={flatColors.color} borderRadius="6px" p="12px">
                              <VStack spacing="12px" align="stretch">
                                <Flex align="center" justify="space-between">
                                  <Flex align="center" gap="8px">
                                    <ParameterIcon size={12} color="#111111" />
                                    <Box>
                                      <Text fontSize="14px" color="var(--hx-ink)" fontWeight="600">{param.name}</Text>
                                      <Text fontSize="13px" color="var(--hx-placeholder)">Type: {param.type} {param.unit && `• Unit: ${param.unit}`} {param.loincCode && `• LOINC: ${param.loincCode}`}</Text>
                                    </Box>
                                  </Flex>
                                  <Flex bg={flatColors.bg} borderRadius="4px" px="8px" py="4px" align="center" gap="4px">
                                    <StatusIcon size={10} color={flatColors.color} />
                                    <Text fontSize="13px" fontWeight="500" color={flatColors.color}>{getRangeDisplayStatus(param.name, currentValue)}</Text>
                                  </Flex>
                                </Flex>
                                
                                <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap="12px">
                                  <Box>
                                    {isQuantitative && (
                                      <>
                                        <Text fontSize="13px" color="var(--hx-muted)" mb="4px" fontWeight="600">Reference Range</Text>
                                        {applicableRange && applicableRange.range ? (
                                          <Box bg="#F1F1F1" p="10px" borderRadius="6px" border="1px solid #EFEFEF">
                                            <Flex justify="space-between" align="center" mb="4px">
                                              <Text fontSize="13px" fontWeight="500" color="var(--hx-ink-2)">
                                                {applicableRange.useSameRange ? 'Standard Range (All)' : applicableRange.rangeKey.replace(/([A-Z])/g, ' $1').trim()}
                                              </Text>
                                              {applicableRange.isManuallySelected && <Flex bg={colorMap.orange.bg} px="4px" py="1px" borderRadius="2px"><Text fontSize="13px" color={colorMap.orange.color}>Manual</Text></Flex>}
                                              {applicableRange.useSameRange && <Flex bg={colorMap.green.bg} px="4px" py="1px" borderRadius="2px"><Text fontSize="13px" color={colorMap.green.color}>Universal</Text></Flex>}
                                            </Flex>
                                            <Text fontSize="14px" fontWeight="700" color="var(--hx-ink)">{!applicableRange.range.max ? `≥ ${applicableRange.range.min}` : !applicableRange.range.min ? `≤ ${applicableRange.range.max}` : `${applicableRange.range.min} - ${applicableRange.range.max}`} {param.unit}</Text>
                                          </Box>
                                        ) : (
                                          <Alert status="warning" bg="#fffbeb" border="1px solid #fef3c7" borderRadius="6px" py="8px">
                                            <AlertIcon color="#92400E" boxSize={3} />
                                            <Text fontSize="13px" color="var(--hx-ink-2)">Range not defined for this age/gender</Text>
                                          </Alert>
                                        )}
                                        
                                        {!applicableRange && availableRangeOptions.length > 0 && param.ranges?.useSameRange !== true && (
                                          <FormControl mt="8px">
                                            <Select size="xs" value={selectedRanges[param.name] || ''} onChange={(e) => handleRangeSelection(param.name, e.target.value)} placeholder="Choose applicable range" bg="white" borderColor="var(--hx-line-soft)" borderRadius="4px" fontSize="13px">
                                              {availableRangeOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                                            </Select>
                                          </FormControl>
                                        )}
                                      </>
                                    )}
                                    
                                    {!isQuantitative && (
                                      <Box>
                                        <Text fontSize="13px" color="var(--hx-muted)" mb="4px" fontWeight="600">Test Type</Text>
                                        <Flex bg={colorMap.purple.bg} borderRadius="4px" px="6px" py="2px" display="inline-flex"><Text fontSize="13px" fontWeight="500" color={colorMap.purple.color}>{param.type}</Text></Flex>
                                      </Box>
                                    )}
                                  </Box>
                                  
                                  <Box>
                                    <FormControl isRequired>
                                      <FormLabel fontSize="13px" color="var(--hx-muted)" mb="4px" fontWeight="600">Enter Result</FormLabel>
                                      
                                      {isQuantitative && (
                                        <>
                                          <NumberInput min={0} value={currentValue} onChange={(value) => handleResultChange(param.name, value)} precision={2} size="sm">
                                            <NumberInputField placeholder={`Value in ${param.unit}`} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                                            <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                                          </NumberInput>
                                          
                                          {currentValue && applicableRange?.range?.min && applicableRange?.range?.max && (
                                            <Box mt="8px">
                                              <Flex justify="space-between" mb="2px">
                                                <Text fontSize="13px" color="var(--hx-placeholder)">{applicableRange.range.min}</Text>
                                                <Text fontSize="13px" color="var(--hx-placeholder)">{applicableRange.range.max}</Text>
                                              </Flex>
                                              <Progress value={(parseFloat(currentValue) / parseFloat(applicableRange.range.max)) * 100} colorScheme={rangeColor} size="xs" borderRadius="full" bg="#EFEFEF" />
                                              <Text fontSize="13px" color={flatColors.color} mt="4px">
                                                {resultData[param.name]?.result === 'abnormal' ? (parseFloat(currentValue) > parseFloat(applicableRange.range.max) ? '⚠️ High: above normal range' : '⚠️ Low: below normal range') : resultData[param.name]?.result === 'normal' ? '✓ Within normal range' : ''}
                                              </Text>
                                            </Box>
                                          )}
                                        </>
                                      )}
                                      
                                      {isQualitative && param.qualitativeOptions && (
                                        <Select size="sm" value={currentValue} onChange={(e) => handleResultChange(param.name, e.target.value)} placeholder="Select result" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                                          {param.qualitativeOptions.map((option, idx) => <option key={idx} value={option}>{option}</option>)}
                                        </Select>
                                      )}
                                      
                                      {isSemiQuantitative && param.semiQuantitativeOptions && (
                                        <Select size="sm" value={currentValue} onChange={(e) => handleResultChange(param.name, e.target.value)} placeholder="Select result" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                                          {param.semiQuantitativeOptions.map((option, idx) => <option key={idx} value={option}>{option}</option>)}
                                        </Select>
                                      )}
                                      
                                      {isCategorical && param.categoricalOptions && (
                                        <Select size="sm" value={currentValue} onChange={(e) => handleResultChange(param.name, e.target.value)} placeholder="Select category" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                                          {param.categoricalOptions.map((option, idx) => <option key={idx} value={option}>{option}</option>)}
                                        </Select>
                                      )}
                                    </FormControl>
                                  </Box>
                                </Grid>
                              </VStack>
                            </Box>
                          );
                        })}
                      </VStack>
                    </Box>
                  )}
                </VStack>
              </Box>

              <Flex justify="space-between" align="center" p="16px" bg="#fafbfc" borderTop="1px solid #EFEFEF">
                <Button variant="outline" leftIcon={<FiX size={12} />} onClick={() => navigate('/add-test-result-entry')} size="sm" h="32px" px="14px" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-surface-2)" }}>Cancel</Button>
                <HStack spacing="8px">
                  <Button variant="outline" borderColor="var(--hx-line-soft)" color="var(--hx-placeholder)" isDisabled={true} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px">Save Draft</Button>
                  <Button bg="var(--hx-accent)" color="white" type="submit" isLoading={submitting} loadingText="Submitting..." leftIcon={<FiSave size={12} />} size="sm" h="32px" px="16px" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }}>Submit Results</Button>
                </HStack>
              </Flex>
            </form>
          </Box>
        </VStack>
      </Container>

      {/* Image Preview Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="2xl">
        <ModalOverlay bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #EFEFEF" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px"><Text fontSize="14px" fontWeight="600" color="#161616">Document Preview</Text></ModalHeader>
          <ModalBody p={0}>
            {previewImage && <img src={previewImage} alt="Uploaded preview" style={{ width: '100%', height: 'auto', display: 'block' }} />}
          </ModalBody>
          <ModalFooter bg="white" borderTop="1px solid #EFEFEF">
            <Button bg="var(--hx-accent)" color="white" onClick={onClose} size="sm" h="32px" px="16px" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-accent-hover)" }}>Close Preview</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default LabResultEntryPage;