import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Box,
  VStack,
  HStack,
  Text,
  Heading,
  Card,
  CardBody,
  Button,
  Container,
  useToast,
  Spinner,
  useColorModeValue,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  SimpleGrid,
  Alert,
  AlertIcon,
  IconButton,
  Image,
  Progress,
  Tooltip,
  Badge,
  Divider,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  Grid,
  GridItem,
  Flex,
  Avatar,
  Stack,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  Icon
} from '@chakra-ui/react';
import { 
  ArrowBackIcon,
  AttachmentIcon,
  DeleteIcon,
  EditIcon,
  CheckIcon,
  CloseIcon,
  CalendarIcon,
  TimeIcon,
  ChevronRightIcon,
  DownloadIcon,
  ViewIcon,
  InfoIcon,
  ChevronDownIcon,
  ChevronUpIcon
} from '@chakra-ui/icons';
import { FaUserMd, FaUserInjured, FaFlask, FaFileMedical, FaClipboardCheck, FaStethoscope } from 'react-icons/fa';
import { useState, useEffect } from 'react';
const BaseUrl = import .meta.env.VITE_API_URL;

const InvestigationResultEntry = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  
  const { order: selectedOrder } = location.state || {};
  
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [labTests, setLabTests] = useState([]);
  const [resultData, setResultData] = useState({
    result_text: '',
    result_file_url: '',
    parameters: {},
    file: null
  });
  const [editingField, setEditingField] = useState(null);
  const [tempEditValues, setTempEditValues] = useState({});
  const [activeTab, setActiveTab] = useState('parameters');
  const [expandedSections, setExpandedSections] = useState({
    parameters: true,
    upload: true,
    interpretation: true
  });

  const statusColors = {
    ordered: 'blue',
    'in-progress': 'orange',
    completed: 'green',
    cancelled: 'red'
  };

  const priorityColors = {
    routine: 'green',
    urgent: 'orange',
    stat: 'red'
  };

  const testTypeColors = {
    lab: 'blue',
    'x-ray': 'orange',
    mri: 'purple',
    ultrasound: 'teal',
    ct: 'cyan'
  };

  useEffect(() => {
    if (!selectedOrder) {
      toast({
        title: 'Error',
        description: 'No order selected. Please select an order first.',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      navigate('/add-test-result');
      return;
    }
    
    fetchLabTests();
    initializeResultData();
  }, [selectedOrder]);

  const fetchLabTests = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/lab-test-master/`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch lab tests');
      
      const data = await response.json();
      if (data.success) {
        setLabTests(data.data);
      }
    } catch (error) {
      console.error('Error fetching lab tests:', error);
    } finally {
      setLoading(false);
    }
  };

  const initializeResultData = () => {
    if (!selectedOrder) return;

    const labTest = labTests.find(test => test.test_name === selectedOrder.test_name);
    
    let initialParameters = {};
    let resultText = '';
    let fileUrl = selectedOrder.result_file_url || '';

    if (hasResults(selectedOrder) && selectedOrder.result_text) {
      try {
        let existingResult;
        if (typeof selectedOrder.result_text === 'string') {
          existingResult = JSON.parse(selectedOrder.result_text);
        } else {
          existingResult = selectedOrder.result_text;
        }
        
        if (existingResult.test_type === "lab" && existingResult.parameters) {
          Object.keys(existingResult.parameters).forEach(paramName => {
            const paramData = existingResult.parameters[paramName];
            initialParameters[paramName] = paramData.value || '';
          });
          resultText = existingResult.interpretation || '';
        } else {
          resultText = existingResult.result || existingResult.interpretation || '';
        }
      } catch (error) {
        resultText = '';
      }
    } else {
      if (labTest && labTest.parameters) {
        labTest.parameters.forEach(param => {
          initialParameters[param.name] = '';
        });
      }
      resultText = '';
    }

    setResultData({
      result_text: resultText,
      result_file_url: fileUrl,
      parameters: initialParameters,
      file: null
    });

    setTempEditValues({});
    setEditingField(null);
  };

  const hasResults = (order) => {
    if (!order || order.result_text == null) return false;

    try {
      let result;
      if (typeof order.result_text === 'string') {
        result = JSON.parse(order.result_text);
      } else {
        result = order.result_text;
      }
      
      if (result.parameters) {
        return Object.values(result.parameters).some(param => 
          param.value && param.value !== '' && param.value !== 'Not Tested'
        );
      }
      return !!(result.interpretation || result.result);
    } catch (error) {
      return false;
    }
  };

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const handleParameterChange = (paramName, value) => {
    setResultData(prev => ({
      ...prev,
      parameters: {
        ...prev.parameters,
        [paramName]: value
      }
    }));
  };

  const handleInterpretationChange = (value) => {
    setResultData(prev => ({
      ...prev,
      result_text: value
    }));
  };

  const startEditing = (fieldName, paramName = null) => {
    if (paramName) {
      const fieldId = `parameter_${paramName}`;
      setEditingField(fieldId);
      const currentValue = resultData.parameters[paramName] || '';
      setTempEditValues(prev => ({
        ...prev,
        [fieldId]: currentValue
      }));
    } else {
      setEditingField(fieldName);
      setTempEditValues(prev => ({
        ...prev,
        [fieldName]: resultData.result_text || ''
      }));
    }
  };

  const cancelEditing = () => {
    setEditingField(null);
    setTempEditValues({});
  };

  const saveParameterValue = async (paramName, value) => {
    try {
      const token = localStorage.getItem('token');
      
      let currentResult;
      if (typeof selectedOrder.result_text === 'string') {
        currentResult = JSON.parse(selectedOrder.result_text);
      } else {
        currentResult = selectedOrder.result_text;
      }
      
      if (!currentResult.parameters) {
        currentResult.parameters = {};
      }
      
      if (!currentResult.parameters[paramName]) {
        const labTest = labTests.find(test => test.test_name === selectedOrder.test_name);
        const paramConfig = labTest?.parameters?.find(p => p.name === paramName);
        
        currentResult.parameters[paramName] = {
          value: value,
          unit: paramConfig?.unit || '',
          reference_range: {
            min: parseFloat(paramConfig?.min_range) || 0,
            max: parseFloat(paramConfig?.max_range) || 0
          },
          status: getParameterStatus(paramConfig, value)
        };
      } else {
        currentResult.parameters[paramName].value = value;
        
        const labTest = labTests.find(test => test.test_name === selectedOrder.test_name);
        if (labTest && labTest.parameters) {
          const paramConfig = labTest.parameters.find(p => p.name === paramName);
          if (paramConfig) {
            currentResult.parameters[paramName].status = getParameterStatus(paramConfig, value);
          }
        }
      }

      const updateData = {
        result_text: JSON.stringify(currentResult),
        result_file_url: selectedOrder.result_file_url
      };

      const response = await fetch(`${BaseUrl}/investigations/result/${selectedOrder.order_id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updateData)
      });

      if (!response.ok) throw new Error('Failed to update parameter');
      
      const data = await response.json();
      if (data.success) {
        toast({
          title: 'Success',
          description: 'Parameter updated successfully',
          status: 'success',
          duration: 2000,
          isClosable: true,
        });
        
        setResultData(prev => ({
          ...prev,
          parameters: {
            ...prev.parameters,
            [paramName]: value
          }
        }));
        
        setEditingField(null);
        setTempEditValues({});
        
        const updatedOrder = { ...selectedOrder, result_text: JSON.stringify(currentResult) };
        window.history.replaceState({ ...window.history.state, order: updatedOrder }, '');
      }
    } catch (error) {
      console.error('Error updating parameter:', error);
      toast({
        title: 'Error',
        description: 'Failed to update parameter',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const saveInterpretation = async (value) => {
    try {
      const token = localStorage.getItem('token');
      
      let currentResult;
      if (typeof selectedOrder.result_text === 'string') {
        currentResult = JSON.parse(selectedOrder.result_text);
      } else {
        currentResult = selectedOrder.result_text || {};
      }
      
      currentResult.interpretation = value;

      const updateData = {
        result_text: JSON.stringify(currentResult),
        result_file_url: selectedOrder.result_file_url
      };

      const response = await fetch(`${BaseUrl}/investigations/result/${selectedOrder.order_id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updateData)
      });

      if (!response.ok) throw new Error('Failed to update interpretation');
      
      const data = await response.json();
      if (data.success) {
        toast({
          title: 'Success',
          description: 'Interpretation updated successfully',
          status: 'success',
          duration: 2000,
          isClosable: true,
        });
        
        setResultData(prev => ({
          ...prev,
          result_text: value
        }));
        
        setEditingField(null);
        setTempEditValues({});
        
        const updatedOrder = { ...selectedOrder, result_text: JSON.stringify(currentResult) };
        window.history.replaceState({ ...window.history.state, order: updatedOrder }, '');
      }
    } catch (error) {
      console.error('Error updating interpretation:', error);
      toast({
        title: 'Error',
        description: 'Failed to update interpretation',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'application/pdf'];
      if (!allowedTypes.includes(file.type)) {
        toast({
          title: 'Invalid file type',
          description: 'Please upload only images (JPEG, PNG, GIF) or PDF files',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
        return;
      }

      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: 'File too large',
          description: 'Please upload files smaller than 10MB',
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
        return;
      }

      setResultData(prev => ({
        ...prev,
        file: file,
        result_file_url: URL.createObjectURL(file)
      }));
    }
  };

  const removeFile = () => {
    setResultData(prev => ({
      ...prev,
      file: null,
      result_file_url: ''
    }));
  };

  const getFilePreview = () => {
    if (!resultData.result_file_url) return null;

    if (resultData.result_file_url.startsWith('blob:')) {
      if (isImageFile(resultData.result_file_url)) {
        return (
          <Box mt={3} position="relative">
            <Image
              src={resultData.result_file_url}
              alt="Result preview"
              maxH="200px"
              borderRadius="md"
              border="1px solid"
              borderColor="gray.200"
              objectFit="contain"
            />
          </Box>
        );
      } else {
        return (
          <Box mt={3} p={4} bg="gray.50" borderRadius="md" border="1px solid" borderColor="gray.200">
            <HStack>
              <AttachmentIcon color="red.500" />
              <Text fontWeight="medium">PDF Document</Text>
            </HStack>
            <Button
              size="sm"
              mt={2}
              colorScheme="blue"
              variant="outline"
              onClick={() => window.open(resultData.result_file_url, '_blank')}
            >
              View PDF
            </Button>
          </Box>
        );
      }
    } else {
      const fileExtension = resultData.result_file_url.split('.').pop()?.toLowerCase();
      const isImage = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(fileExtension);
      
      if (isImage) {
        return (
          <Box mt={3} position="relative">
            <Image
              src={`http://localhost:6100${resultData.result_file_url}`}
              alt="Result preview"
              maxH="200px"
              borderRadius="md"
              border="1px solid"
              borderColor="gray.200"
              objectFit="contain"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
            <Button
              size="sm"
              mt={2}
              colorScheme="blue"
              variant="outline"
              onClick={() => window.open(`http://localhost:6100${resultData.result_file_url}`, '_blank')}
            >
              Open Image in New Tab
            </Button>
          </Box>
        );
      } else {
        return (
          <Box mt={3} p={4} bg="gray.50" borderRadius="md" border="1px solid" borderColor="gray.200">
            <HStack>
              <AttachmentIcon color="red.500" />
              <Text fontWeight="medium">Document: {resultData.result_file_url.split('/').pop()}</Text>
            </HStack>
            <Button
              size="sm"
              mt={2}
              colorScheme="blue"
              variant="outline"
              onClick={() => window.open(`http://localhost:6100${resultData.result_file_url}`, '_blank')}
            >
              View Document
            </Button>
          </Box>
        );
      }
    }
  };

  const handleSaveResult = async () => {
    if (!resultData.result_text.trim()) {
      toast({
        title: 'Warning',
        description: 'Please enter result text',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      
      let finalFileUrl = selectedOrder.result_file_url || null;

      if (resultData.file) {
        setUploading(true);
        try {
          const formData = new FormData();
          formData.append('result_file', resultData.file);
          
          const uploadResponse = await fetch(`${BaseUrl}/investigations/upload`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
            },
            body: formData
          });

          if (!uploadResponse.ok) throw new Error('File upload failed');
          
          const uploadData = await uploadResponse.json();
          if (uploadData.fileUrl) {
            finalFileUrl = uploadData.fileUrl;
          } else {
            throw new Error('No file URL returned from upload');
          }
        } catch (error) {
          console.error('Upload error:', error);
          toast({
            title: 'Upload failed',
            description: 'Failed to upload file. Please try again.',
            status: 'error',
            duration: 3000,
            isClosable: true,
          });
          return;
        } finally {
          setUploading(false);
        }
      }

      let resultText = '';
      const labTest = labTests.find(test => test.test_name === selectedOrder.test_name);
      
      if (labTest && labTest.parameters && Object.keys(resultData.parameters).length > 0) {
        const parameterResults = {
          test_type: "lab",
          test_name: selectedOrder.test_name,
          parameters: {},
          interpretation: resultData.result_text,
          tested_at: new Date().toISOString(),
          lab_test_id: labTest.test_id || null
        };

        labTest.parameters.forEach(param => {
          const paramValue = resultData.parameters[param.name] || 'Not Tested';
          parameterResults.parameters[param.name] = {
            value: paramValue,
            unit: param.unit || '',
            reference_range: {
              min: parseFloat(param.min_range) || 0,
              max: parseFloat(param.max_range) || 0
            },
            status: getParameterStatus(param, paramValue)
          };
        });

        resultText = JSON.stringify(parameterResults);
      } else {
        resultText = JSON.stringify({
          test_type: selectedOrder.test_type,
          test_name: selectedOrder.test_name,
          result: resultData.result_text,
          interpretation: resultData.result_text,
          tested_at: new Date().toISOString(),
          notes: "Test results completed"
        });
      }

      const updateData = {
        result_text: resultText,
        result_file_url: finalFileUrl,
        status: 'completed',
        completed_at: new Date().toISOString()
      };

      const response = await fetch(`${BaseUrl}/investigations/result/${selectedOrder.order_id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updateData)
      });

      if (!response.ok) throw new Error('Failed to save result');
      
      const data = await response.json();
      if (data.success) {
        toast({
          title: 'Success',
          description: 'Test result saved successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        navigate('/add-test-result');
      }
    } catch (error) {
      console.error('Error saving result:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to save test result',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const getParameterStatus = (param, value) => {
    if (!value || value === 'Not Tested' || isNaN(value)) return 'not_tested';
    const numValue = parseFloat(value);
    const minRange = parseFloat(param.min_range);
    const maxRange = parseFloat(param.max_range);
    return (numValue >= minRange && numValue <= maxRange) ? 'normal' : 'abnormal';
  };

  const getLabTestParameters = (testName) => {
    return labTests.find(test => test.test_name === testName)?.parameters || [];
  };

  const isLabTest = (order) => {
    return order.test_type === 'lab';
  };

  const isImageFile = (url) => {
    if (!url) return false;
    if (url.startsWith('blob:')) return true;
    const fileExtension = url.split('.').pop()?.toLowerCase();
    return ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(fileExtension);
  };

  const getParameterData = (paramName) => {
    if (!selectedOrder?.result_text) return null;
    try {
      let existingResult;
      if (typeof selectedOrder.result_text === 'string') {
        existingResult = JSON.parse(selectedOrder.result_text);
      } else {
        existingResult = selectedOrder.result_text;
      }
      return existingResult.parameters?.[paramName] || null;
    } catch (error) {
      return null;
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

  if (loading) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text fontSize="lg" color="gray.600">Loading order details...</Text>
        </VStack>
      </Box>
    );
  }

  if (!selectedOrder) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <Text fontSize="lg" color="gray.600">No order selected</Text>
          <Button colorScheme="blue" onClick={() => navigate('/add-test-result')}>
            Go back to investigations
          </Button>
        </VStack>
      </Box>
    );
  }

  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const headerBg = useColorModeValue('white', 'gray.800');
  const sectionHeaderBg = useColorModeValue('gray.50', 'gray.700');

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Fixed Header */}
      <Box 
        position="sticky" 
        top="0" 
        zIndex="1000" 
        bg={headerBg} 
        borderBottom="1px" 
        borderColor={borderColor} 
        py={4} 
        shadow="sm"
      >
        <Container maxW="7xl">
          <VStack spacing={4} align="stretch">
            <HStack justify="space-between" align="center">
              <HStack spacing={4}>
                <IconButton
                  icon={<ArrowBackIcon />}
                  onClick={() => navigate('/add-test-result')}
                  variant="ghost"
                  aria-label="Go back"
                  size="lg"
                  borderRadius="full"
                />
                <VStack align="start" spacing={1}>
                  <Heading size="xl" color="gray.800" fontWeight="bold">
                    Add Test Result
                  </Heading>
                  <HStack spacing={3}>
                    <Badge 
                      colorScheme={priorityColors[selectedOrder?.priority] || 'gray'} 
                      fontSize="sm" 
                      px={3} 
                      py={1}
                      borderRadius="full"
                    >
                      {selectedOrder?.priority?.toUpperCase()} PRIORITY
                    </Badge>
                    <Badge 
                      colorScheme={testTypeColors[selectedOrder?.test_type] || 'gray'} 
                      fontSize="sm" 
                      px={3} 
                      py={1}
                      borderRadius="full"
                    >
                      {selectedOrder?.test_type?.toUpperCase()}
                    </Badge>
                  </HStack>
                </VStack>
              </HStack>
              
              <Button 
                colorScheme="blue" 
                size="lg"
                leftIcon={<CheckIcon />}
                onClick={handleSaveResult}
                isLoading={saving || uploading}
                loadingText={uploading ? "Uploading..." : "Saving..."}
                isDisabled={uploading}
                px={8}
                borderRadius="md"
                shadow="md"
              >
                {hasResults(selectedOrder) ? 'Update Result' : 'Save Result'}
              </Button>
            </HStack>
          </VStack>
        </Container>
      </Box>

      <Container maxW="7xl" py={8}>
        {/* Order Summary Banner */}
        <Card 
          shadow="lg" 
          borderRadius="xl" 
          mb={8} 
          border="1px solid" 
          borderColor="blue.100"
          bg="linear-gradient(135deg, #f0f9ff 0%, #e6f7ff 100%)"
        >
          <CardBody p={6}>
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6}>
              {/* Patient Info */}
              <VStack align="start" spacing={3}>
                <HStack>
                  <Avatar size="md" name={selectedOrder?.patient_name} bg="blue.500" />
                  <Box>
                    <Text fontWeight="bold" fontSize="lg" color="gray.800">
                      {selectedOrder?.patient_name}
                    </Text>
                    <Text fontSize="sm" color="gray.600">
                      Case #{selectedOrder?.casesheet_id}
                    </Text>
                  </Box>
                </HStack>
                <HStack spacing={4}>
                  <Badge colorScheme="blue" px={2} py={1} borderRadius="md">
                    {selectedOrder?.age || 'N/A'} Years
                  </Badge>
                  <Badge colorScheme="pink" px={2} py={1} borderRadius="md">
                    {selectedOrder?.gender || 'N/A'}
                  </Badge>
                </HStack>
              </VStack>

              {/* Test Info */}
              <VStack align="start" spacing={3}>
                <HStack>
                  <Box p={2} bg="blue.100" borderRadius="md">
                    <FaFlask color="#3182CE" size="20px" />
                  </Box>
                  <Box>
                    <Text fontWeight="bold" fontSize="lg" color="gray.800">
                      {selectedOrder?.test_name}
                    </Text>
                    <Text fontSize="sm" color="gray.600">
                      {selectedOrder?.test_type?.toUpperCase()} Test
                    </Text>
                  </Box>
                </HStack>
                <HStack spacing={4}>
                  <HStack>
                    <CalendarIcon color="gray.500" />
                    <Text fontSize="sm" color="gray.600">
                      {formatDate(selectedOrder?.created_at)}
                    </Text>
                  </HStack>
                </HStack>
              </VStack>

              {/* Doctor & Status */}
              <VStack align="start" spacing={3}>
                <HStack>
                  <Box p={2} bg="green.100" borderRadius="md">
                    <FaUserMd color="#38A169" size="20px" />
                  </Box>
                  <Box>
                    <Text fontWeight="bold" fontSize="lg" color="gray.800">
                      Dr. {selectedOrder?.doctor_name}
                    </Text>
                    <Text fontSize="sm" color="gray.600">
                      Referring Physician
                    </Text>
                  </Box>
                </HStack>
                <Badge 
                  colorScheme={statusColors[selectedOrder?.status]}
                  fontSize="sm"
                  px={3}
                  py={1}
                  borderRadius="full"
                >
                  {selectedOrder?.status?.replace('-', ' ').toUpperCase()}
                </Badge>
              </VStack>
            </SimpleGrid>

            {/* Clinical Notes */}
            {selectedOrder?.clinical_notes && (
              <Box mt={4} pt={4} borderTop="1px dashed" borderColor="gray.200">
                <Text fontWeight="semibold" color="gray.600" mb={2}>
                  Clinical Notes:
                </Text>
                <Card bg="white" shadow="sm">
                  <CardBody p={3}>
                    <Text fontSize="sm" color="gray.700">
                      {selectedOrder?.clinical_notes}
                    </Text>
                  </CardBody>
                </Card>
              </Box>
            )}
          </CardBody>
        </Card>

        {/* Main Content Area */}
        <Grid templateColumns={{ base: "1fr", lg: "2fr 1fr" }} gap={8}>
          {/* Left Column - Result Entry Form */}
          <GridItem>
            <VStack spacing={6} align="stretch">
              {/* Test Parameters Section */}
              {isLabTest(selectedOrder) && (
                <Card shadow="md" borderRadius="xl" overflow="hidden">
                  <Box 
                    bg={sectionHeaderBg} 
                    p={4} 
                    borderBottom="1px solid" 
                    borderColor={borderColor}
                    cursor="pointer"
                    onClick={() => toggleSection('parameters')}
                  >
                    <HStack justify="space-between">
                      <HStack spacing={3}>
                        <Box p={2} bg="blue.100" borderRadius="md">
                          <FaClipboardCheck color="#3182CE" size="18px" />
                        </Box>
                        <Heading size="md" color="gray.800">
                          Test Parameters
                        </Heading>
                      </HStack>
                      <IconButton
                        icon={expandedSections.parameters ? <ChevronUpIcon /> : <ChevronDownIcon />}
                        variant="ghost"
                        size="sm"
                        aria-label="Toggle section"
                      />
                    </HStack>
                  </Box>
                  {expandedSections.parameters && (
                    <CardBody p={6}>
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        {getLabTestParameters(selectedOrder.test_name).map((param, index) => {
                          const paramData = getParameterData(param.name);
                          const currentValue = paramData?.value || resultData.parameters[param.name] || '';
                          const paramStatus = paramData?.status || 'not_tested';

                          return (
                            <FormControl key={index}>
                              <Box 
                                p={3} 
                                bg={hasResults(selectedOrder) ? "gray.50" : "white"} 
                                borderRadius="lg"
                                border="1px solid"
                                borderColor={paramStatus === 'normal' ? 'green.200' : 
                                           paramStatus === 'abnormal' ? 'red.200' : 'gray.200'}
                                _hover={{ borderColor: 'blue.300', shadow: 'sm' }}
                                transition="all 0.2s"
                              >
                                <HStack justify="space-between" mb={2}>
                                  <FormLabel fontWeight="semibold" mb={0} fontSize="sm" color="gray.700">
                                    {param.name}
                                  </FormLabel>
                                  <Badge 
                                    colorScheme={
                                      paramStatus === 'normal' ? 'green' : 
                                      paramStatus === 'abnormal' ? 'red' : 'gray'
                                    } 
                                    size="sm"
                                    borderRadius="full"
                                  >
                                    {paramStatus.toUpperCase()}
                                  </Badge>
                                </HStack>
                                
                                {hasResults(selectedOrder) && editingField === `parameter_${param.name}` ? (
                                  <HStack>
                                    <Input
                                      value={tempEditValues[`parameter_${param.name}`] || ''}
                                      onChange={(e) => setTempEditValues(prev => ({
                                        ...prev,
                                        [`parameter_${param.name}`]: e.target.value
                                      }))}
                                      placeholder={`Enter value...`}
                                      size="sm"
                                      autoFocus
                                      variant="filled"
                                    />
                                    <IconButton
                                      icon={<CheckIcon />}
                                      colorScheme="green"
                                      size="sm"
                                      onClick={() => {
                                        const newValue = tempEditValues[`parameter_${param.name}`] || '';
                                        saveParameterValue(param.name, newValue);
                                      }}
                                      aria-label="Save parameter"
                                    />
                                    <IconButton
                                      icon={<CloseIcon />}
                                      colorScheme="red"
                                      size="sm"
                                      variant="ghost"
                                      onClick={cancelEditing}
                                      aria-label="Cancel edit"
                                    />
                                  </HStack>
                                ) : (
                                  <HStack>
                                    {hasResults(selectedOrder) ? (
                                      <Text 
                                        flex={1} 
                                        p={2} 
                                        bg="white" 
                                        borderRadius="md"
                                        border="1px solid"
                                        borderColor="gray.200"
                                        minH="32px"
                                        display="flex"
                                        alignItems="center"
                                        fontSize="sm"
                                        color="gray.700"
                                      >
                                        {currentValue || 'Not entered'}
                                      </Text>
                                    ) : (
                                      <Input
                                        value={resultData.parameters[param.name] || ''}
                                        onChange={(e) => handleParameterChange(param.name, e.target.value)}
                                        placeholder={`Enter value...`}
                                        size="sm"
                                        flex={1}
                                        variant="filled"
                                      />
                                    )}
                                    
                                    {hasResults(selectedOrder) && (
                                      <Tooltip label="Edit parameter">
                                        <IconButton
                                          icon={<EditIcon />}
                                          size="sm"
                                          variant="ghost"
                                          colorScheme="blue"
                                          onClick={() => startEditing('parameter', param.name)}
                                          aria-label="Edit parameter"
                                        />
                                      </Tooltip>
                                    )}
                                  </HStack>
                                )}
                                
                                <HStack justify="space-between" mt={2}>
                                  <Text fontSize="xs" color="gray.500">
                                    Unit: {param.unit}
                                  </Text>
                                  <Text fontSize="xs" color="gray.500">
                                    Ref: {param.min_range} - {param.max_range}
                                  </Text>
                                </HStack>
                              </Box>
                            </FormControl>
                          );
                        })}
                      </SimpleGrid>
                    </CardBody>
                  )}
                </Card>
              )}

              {/* File Upload Section */}
              <Card shadow="md" borderRadius="xl" overflow="hidden">
                <Box 
                  bg={sectionHeaderBg} 
                  p={4} 
                  borderBottom="1px solid" 
                  borderColor={borderColor}
                  cursor="pointer"
                  onClick={() => toggleSection('upload')}
                >
                  <HStack justify="space-between">
                    <HStack spacing={3}>
                      <Box p={2} bg="purple.100" borderRadius="md">
                        <FaFileMedical color="#805AD5" size="18px" />
                      </Box>
                      <Heading size="md" color="gray.800">
                        Upload Result Files
                      </Heading>
                    </HStack>
                    <IconButton
                      icon={expandedSections.upload ? <ChevronUpIcon /> : <ChevronDownIcon />}
                      variant="ghost"
                      size="sm"
                      aria-label="Toggle section"
                    />
                  </HStack>
                </Box>
                {expandedSections.upload && (
                  <CardBody p={6}>
                    <FormControl>
                      {uploading && (
                        <Progress size="xs" isIndeterminate colorScheme="blue" mb={4} borderRadius="full" />
                      )}

                      {!resultData.file && !resultData.result_file_url && (
                        <Box
                          border="2px dashed"
                          borderColor="gray.300"
                          borderRadius="lg"
                          p={8}
                          textAlign="center"
                          cursor={hasResults(selectedOrder) ? 'not-allowed' : 'pointer'}
                          opacity={hasResults(selectedOrder) ? 0.6 : 1}
                          bg="gray.50"
                          _hover={{ borderColor: 'blue.400', bg: 'blue.50' }}
                          transition="all 0.2s"
                        >
                          <Input
                            type="file"
                            onChange={handleFileChange}
                            accept=".jpg,.jpeg,.png,.gif,.pdf,image/*"
                            display="none"
                            id="file-upload"
                            isDisabled={hasResults(selectedOrder)}
                          />
                          <label htmlFor="file-upload">
                            <VStack spacing={3} cursor="pointer">
                              <Box p={3} bg="white" borderRadius="full" shadow="sm">
                                <AttachmentIcon boxSize={8} color="blue.500" />
                              </Box>
                              <VStack spacing={1}>
                                <Text color="gray.700" fontSize="lg" fontWeight="medium">
                                  Drop files here or click to upload
                                </Text>
                                <Text fontSize="sm" color="gray.500">
                                  Supports images and PDF files (Max 10MB)
                                </Text>
                              </VStack>
                            </VStack>
                          </label>
                        </Box>
                      )}

                      {(resultData.file || resultData.result_file_url) && (
                        <Box>
                          <HStack justify="space-between" align="center" mb={3}>
                            <Text fontWeight="medium" fontSize="md" color="gray.700">
                              {hasResults(selectedOrder) ? 'Attached File:' : 'Selected File:'}
                            </Text>
                            {!hasResults(selectedOrder) && (
                              <IconButton
                                icon={<DeleteIcon />}
                                size="sm"
                                colorScheme="red"
                                variant="ghost"
                                onClick={removeFile}
                                aria-label="Remove file"
                              />
                            )}
                          </HStack>
                          
                          {resultData.file && (
                            <Text fontSize="sm" color="gray.600" mb={3}>
                              {resultData.file.name} • {(resultData.file.size / 1024 / 1024).toFixed(2)} MB
                            </Text>
                          )}

                          {getFilePreview()}
                        </Box>
                      )}
                    </FormControl>
                  </CardBody>
                )}
              </Card>

              {/* Interpretation Section */}
              <Card shadow="md" borderRadius="xl" overflow="hidden">
                <Box 
                  bg={sectionHeaderBg} 
                  p={4} 
                  borderBottom="1px solid" 
                  borderColor={borderColor}
                  cursor="pointer"
                  onClick={() => toggleSection('interpretation')}
                >
                  <HStack justify="space-between">
                    <HStack spacing={3}>
                      <Box p={2} bg="green.100" borderRadius="md">
                        <FaStethoscope color="#38A169" size="18px" />
                      </Box>
                      <Heading size="md" color="gray.800">
                        {isLabTest(selectedOrder) ? 'Interpretation & Comments' : 'Result Details'}
                      </Heading>
                    </HStack>
                    <IconButton
                      icon={expandedSections.interpretation ? <ChevronUpIcon /> : <ChevronDownIcon />}
                      variant="ghost"
                      size="sm"
                      aria-label="Toggle section"
                    />
                  </HStack>
                </Box>
                {expandedSections.interpretation && (
                  <CardBody p={6}>
                    <FormControl>
                      {hasResults(selectedOrder) && editingField === 'interpretation' ? (
                        <VStack spacing={4}>
                          <Textarea
                            value={tempEditValues.interpretation || ''}
                            onChange={(e) => setTempEditValues(prev => ({
                              ...prev,
                              interpretation: e.target.value
                            }))}
                            rows={6}
                            size="sm"
                            autoFocus
                            variant="filled"
                            placeholder="Enter your interpretation and comments here..."
                          />
                          <HStack>
                            <Button
                              leftIcon={<CheckIcon />}
                              colorScheme="green"
                              onClick={() => {
                                const newValue = tempEditValues.interpretation || '';
                                saveInterpretation(newValue);
                              }}
                            >
                              Save Interpretation
                            </Button>
                            <Button
                              leftIcon={<CloseIcon />}
                              variant="outline"
                              onClick={cancelEditing}
                            >
                              Cancel
                            </Button>
                          </HStack>
                        </VStack>
                      ) : (
                        <Box position="relative">
                          <Textarea
                            value={resultData.result_text}
                            onChange={(e) => setResultData(prev => ({ ...prev, result_text: e.target.value }))}
                            placeholder={
                              isLabTest(selectedOrder) 
                                ? "Enter interpretation and comments about the test results..."
                                : "Enter detailed test results and findings..."
                            }
                            rows={6}
                            size="sm"
                            variant="filled"
                            isDisabled={hasResults(selectedOrder) && editingField !== 'interpretation'}
                          />
                          {hasResults(selectedOrder) && editingField !== 'interpretation' && (
                            <Box position="absolute" top={2} right={2}>
                              <Tooltip label="Edit interpretation">
                                <IconButton
                                  icon={<EditIcon />}
                                  size="sm"
                                  variant="ghost"
                                  colorScheme="blue"
                                  onClick={() => startEditing('interpretation')}
                                  aria-label="Edit interpretation"
                                />
                              </Tooltip>
                            </Box>
                          )}
                        </Box>
                      )}
                    </FormControl>
                    
                    {hasResults(selectedOrder) && !editingField && (
                      <Alert status="info" borderRadius="md" size="sm" mt={4}>
                        <AlertIcon />
                        This test has results. Click the edit button to modify the interpretation.
                      </Alert>
                    )}
                  </CardBody>
                )}
              </Card>
            </VStack>
          </GridItem>

          {/* Right Column - Quick Actions & Status */}
          <GridItem>
            <VStack spacing={6} align="stretch">
              {/* Quick Actions Card */}
              <Card shadow="md" borderRadius="xl">
                <CardBody>
                  <Heading size="md" mb={4} color="gray.800">
                    Quick Actions
                  </Heading>
                  <VStack spacing={3} align="stretch">
                    <Button 
                      variant="outline" 
                      leftIcon={<ArrowBackIcon />}
                      onClick={() => navigate('/add-test-result')}
                      size="lg"
                      justifyContent="flex-start"
                    >
                      Back to Orders List
                    </Button>
                    <Button 
                      colorScheme="blue" 
                      leftIcon={<DownloadIcon />}
                      variant="outline"
                      size="lg"
                      justifyContent="flex-start"
                    >
                      Download Template
                    </Button>
                    <Button 
                      colorScheme="green" 
                      leftIcon={<ViewIcon />}
                      variant="outline"
                      size="lg"
                      justifyContent="flex-start"
                    >
                      Preview Report
                    </Button>
                  </VStack>
                </CardBody>
              </Card>

              {/* Order Details Card */}
              <Card shadow="md" borderRadius="xl">
                <CardBody>
                  <Heading size="md" mb={4} color="gray.800">
                    Order Details
                  </Heading>
                  <VStack spacing={4} align="stretch">
                    <Box>
                      <Text fontWeight="semibold" color="gray.600" fontSize="sm">Order ID</Text>
                      <Text fontSize="md" fontWeight="medium" color="gray.800">
                        {selectedOrder?.order_id}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontWeight="semibold" color="gray.600" fontSize="sm">Test Type</Text>
                      <Badge 
                        colorScheme={testTypeColors[selectedOrder?.test_type] || 'gray'} 
                        fontSize="sm" 
                        px={2} 
                        py={1}
                        borderRadius="md"
                      >
                        {selectedOrder?.test_type?.toUpperCase()}
                      </Badge>
                    </Box>
                    <Box>
                      <Text fontWeight="semibold" color="gray.600" fontSize="sm">Priority</Text>
                      <Badge 
                        colorScheme={priorityColors[selectedOrder?.priority] || 'gray'} 
                        fontSize="sm" 
                        px={2} 
                        py={1}
                        borderRadius="md"
                      >
                        {selectedOrder?.priority?.toUpperCase()}
                      </Badge>
                    </Box>
                    <Box>
                      <Text fontWeight="semibold" color="gray.600" fontSize="sm">Status</Text>
                      <Badge 
                        colorScheme={statusColors[selectedOrder?.status]}
                        fontSize="sm"
                        px={2}
                        py={1}
                        borderRadius="md"
                      >
                        {selectedOrder?.status?.replace('-', ' ').toUpperCase()}
                      </Badge>
                    </Box>
                    <Box>
                      <Text fontWeight="semibold" color="gray.600" fontSize="sm">Ordered Date</Text>
                      <Text fontSize="sm" color="gray.700">
                        {formatDate(selectedOrder?.created_at)}
                      </Text>
                    </Box>
                  </VStack>
                </CardBody>
              </Card>

              {/* Save Status Card */}
              <Card 
                shadow="md" 
                borderRadius="xl" 
                border="2px solid"
                borderColor={hasResults(selectedOrder) ? "green.200" : "blue.200"}
                bg={hasResults(selectedOrder) ? "green.50" : "blue.50"}
              >
                <CardBody>
                  <VStack spacing={3} align="center" textAlign="center">
                    {hasResults(selectedOrder) ? (
                      <>
                        <Box p={3} bg="green.100" borderRadius="full">
                          <CheckIcon color="green.500" boxSize={6} />
                        </Box>
                        <Text fontWeight="bold" color="green.800">
                          Results Already Entered
                        </Text>
                        <Text fontSize="sm" color="green.600">
                          You can edit the existing results
                        </Text>
                      </>
                    ) : (
                      <>
                        <Box p={3} bg="blue.100" borderRadius="full">
                          <InfoIcon color="blue.500" boxSize={6} />
                        </Box>
                        <Text fontWeight="bold" color="blue.800">
                          New Results Pending
                        </Text>
                        <Text fontSize="sm" color="blue.600">
                          Please enter all required information
                        </Text>
                      </>
                    )}
                  </VStack>
                </CardBody>
              </Card>
            </VStack>
          </GridItem>
        </Grid>
      </Container>
    </Box>
  );
};

export default InvestigationResultEntry;