import { API_ORIGIN } from '../../utils/apiOrigin';
// EmrDocument.jsx
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  VStack,
  HStack,
  Select,
  Button,
  FormControl,
  FormLabel,
  Input,
  useToast,
  Badge,
  IconButton,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Card,
  CardHeader,
  CardBody,
  Flex,
  Divider,
  Tooltip,
  Spinner,
  SimpleGrid,
  InputGroup,
  InputLeftElement,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Code,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Progress,
  Stack,
  Tag,
  TagLabel,
  TagCloseButton,
} from '@chakra-ui/react';
import {
  AddIcon,
  DeleteIcon,
  DownloadIcon,
  ViewIcon,
  AttachmentIcon,
  CloseIcon,
  CalendarIcon,
  RepeatIcon,
  EditIcon,
  SearchIcon,
  CopyIcon,
  CheckIcon,
  ArrowForwardIcon,
  WarningIcon,
} from '@chakra-ui/icons';
import { FaFilePdf, FaFileImage, FaFileAlt, FaRobot, FaCheckCircle, FaSpinner, FaUpload } from 'react-icons/fa';
import { useDropzone } from 'react-dropzone';
import axios from 'axios';
import { format } from 'date-fns';

const API_BASE_URL = `${API_ORIGIN}/api`;
// FastAPI OCR service
// set VITE_OCR_URL where the OCR service is not on the same machine
const FASTAPI_OCR_URL = import.meta.env.VITE_OCR_URL || 'http://localhost:8000';

const EMRDocuments = () => {
  // State variables
  const [allDocuments, setAllDocuments] = useState([]);
  const [filteredDocuments, setFilteredDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [docType, setDocType] = useState('');
  const [patientId, setPatientId] = useState('');
  const [patients, setPatients] = useState([]);
  const [pagination, setPagination] = useState({
    current_page: 1,
    total_pages: 1,
    total_items: 0,
    items_per_page: 10
  });
  const [ocrProcessing, setOcrProcessing] = useState(false);
  const [currentProcessingFile, setCurrentProcessingFile] = useState(null);
  const [extractedData, setExtractedData] = useState({});
  const [extractionComplete, setExtractionComplete] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [gradioConnected, setGradioConnected] = useState(false);
  const [testingGradio, setTestingGradio] = useState(false);
  
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [filterDocType, setFilterDocType] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingDocument, setEditingDocument] = useState(null);
  const { isOpen: isEditOpen, onOpen: onEditOpen, onClose: onEditClose } = useDisclosure();
  const [editFiles, setEditFiles] = useState([]);
  const [editDocType, setEditDocType] = useState('');
  const [editPatientId, setEditPatientId] = useState('');
  const [copiedText, setCopiedText] = useState(false);
  const [selectedDocumentOCR, setSelectedDocumentOCR] = useState(null);
  const { isOpen: isOCROpen, onOpen: onOCROpen, onClose: onOCRClose } = useDisclosure();
  const [currentStep, setCurrentStep] = useState(1);

  // Document type options
  const documentTypes = [
    { value: 'prescription', label: 'Prescription', color: 'purple' },
    { value: 'lab_report', label: 'Lab Report', color: 'blue' },
    { value: 'discharge_summary', label: 'Discharge Summary', color: 'green' },
    { value: 'medical_report', label: 'Medical Report', color: 'orange' },
    { value: 'imaging', label: 'Imaging (X-Ray, MRI, etc.)', color: 'cyan' },
    { value: 'vaccination', label: 'Vaccination Record', color: 'pink' },
    { value: 'consultation', label: 'Consultation Notes', color: 'yellow' },
    { value: 'insurance', label: 'Insurance Document', color: 'red' },
    { value: 'consent', label: 'Consent Form', color: 'teal' },
    { value: 'other', label: 'Other', color: 'gray' },
  ];

  // Initialize
  useEffect(() => {
    fetchPatients();
    fetchAllDocuments();
    testGradioConnection();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [allDocuments, filterDocType, searchTerm]);

  // Fetch patients from backend
  const fetchPatients = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/patients`);
      setPatients(response.data.patients);
    } catch (error) {
      console.error('Error fetching patients:', error);
      toast({
        title: 'Backend Connection Error',
        description: 'Could not connect to backend server. Please ensure it is running.',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    }
  };

  // Fetch all documents
  const fetchAllDocuments = async (page = 1, filters = {}) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.append('page', page);
      params.append('limit', pagination.items_per_page || 10);
      
      if (filters.patient_id) {
        params.append('patient_id', filters.patient_id);
      }
      if (filters.doc_type) {
        params.append('doc_type', filters.doc_type);
      }
      
      const response = await axios.get(`${API_BASE_URL}/emr-documents?${params.toString()}`);
      setAllDocuments(response.data.data);
      setPagination(response.data.pagination);
    } catch (error) {
      console.error('Error fetching documents:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch documents',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...allDocuments];
    
    if (filterDocType) {
      filtered = filtered.filter(doc => doc.doc_type === filterDocType);
    }
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(doc => {
        const patientName = `${doc.patient_first_name} ${doc.patient_last_name}`.toLowerCase();
        const docTypeLabel = documentTypes.find(t => t.value === doc.doc_type)?.label.toLowerCase() || '';
        return patientName.includes(term) || docTypeLabel.includes(term);
      });
    }
    
    setFilteredDocuments(filtered);
  };

  // Test FastAPI connection
  const testGradioConnection = async () => {
    setTestingGradio(true);
    try {
      const response = await fetch(`${FASTAPI_OCR_URL}/health`, { 
        method: 'GET',
        mode: 'cors'
      });
      
      if (response.ok || response.status === 200) {
        setGradioConnected(true);
        console.log('Gradio service is reachable');
        toast({
          title: 'OCR Service Ready',
          description: 'Connected to AI OCR service',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
      } else {
        setGradioConnected(false);
        console.log('Gradio returned status:', response.status);
      }
    } catch (error) {
      setGradioConnected(false);
      console.error('Gradio connection test failed:', error);
      toast({
        title: 'OCR Service Unavailable',
        description: 'Gradio OCR service is not reachable. Please check the URL.',
        status: 'warning',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setTestingGradio(false);
    }
  };

  // Extract text using Gradio API
  const extractTextWithOCR = async (file) => {
    try {
      setCurrentProcessingFile(file.name);
      setProcessingProgress(20);
      
      console.log('Processing file:', file.name, 'Size:', file.size);
      
      // Create form data for FastAPI
      const formData = new FormData();
      formData.append('file', file);
      
      // Use FastAPI's upload endpoint
      const apiUrl = `${FASTAPI_OCR_URL}/upload`;
      
      console.log('Calling Gradio API:', apiUrl);
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        body: formData,
        mode: 'cors'
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      setProcessingProgress(70);
      
      const result = await response.json();
      console.log('OCR API Response:', result);
      
      setProcessingProgress(100);
      
      // Parse the response - Gradio returns { data: [plain_text, json_output] }
      let plainText = '';
      let jsonOutput = {};
      
      if (result && result.data) {
        plainText = result.data[0] || '';
        const jsonString = result.data[1] || '{}';
        try {
          jsonOutput = typeof jsonString === 'string' ? JSON.parse(jsonString) : jsonString;
        } catch (e) {
          console.error('Error parsing JSON:', e);
          jsonOutput = { text: plainText };
        }
      } else if (result && result.output) {
        plainText = result.output;
        jsonOutput = { text: plainText };
      } else {
        plainText = JSON.stringify(result);
        jsonOutput = result;
      }
      
      return {
        success: true,
        plainText: plainText,
        jsonOutput: jsonOutput,
        timestamp: new Date().toISOString()
      };
      
    } catch (error) {
      console.error('OCR Extraction Error:', error);
      let errorMessage = error.message;
      
      if (errorMessage.includes('Failed to fetch')) {
        errorMessage = 'Cannot connect to Gradio service. Please check if the Kaggle notebook is running.';
      } else if (errorMessage.includes('404')) {
        errorMessage = 'Gradio API endpoint not found. The service may still be loading.';
      }
      
      return {
        success: false,
        error: errorMessage,
        timestamp: new Date().toISOString()
      };
    } finally {
      setCurrentProcessingFile(null);
      setProcessingProgress(0);
    }
  };

  // Handle extract text button click
  const handleExtractText = async () => {
    if (selectedFiles.length === 0) {
      toast({
        title: 'No Files',
        description: 'Please upload at least one file first',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!patientId) {
      toast({
        title: 'Missing Information',
        description: 'Please select a patient before extracting text',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!docType) {
      toast({
        title: 'Missing Information',
        description: 'Please select document type before extracting text',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!gradioConnected) {
      toast({
        title: 'OCR Service Not Connected',
        description: 'Please check if the Gradio service is running',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
      return;
    }

    setOcrProcessing(true);
    setCurrentStep(2);
    const results = {};
    
    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      toast({
        title: `Processing file ${i + 1} of ${selectedFiles.length}`,
        description: file.name,
        status: 'info',
        duration: 2000,
      });
      
      const result = await extractTextWithOCR(file);
      results[file.name] = result;
      
      if (result.success) {
        toast({
          title: 'Text Extracted',
          description: `Successfully extracted text from ${file.name}`,
          status: 'success',
          duration: 2000,
        });
      } else {
        toast({
          title: 'Extraction Failed',
          description: `Failed to extract text from ${file.name}: ${result.error}`,
          status: 'error',
          duration: 5000,
        });
      }
    }
    
    setExtractedData(results);
    const hasSuccess = Object.values(results).some(r => r.success);
    
    if (hasSuccess) {
      setExtractionComplete(true);
      setCurrentStep(3);
      toast({
        title: 'Extraction Complete',
        description: 'Please review the extracted text before submitting',
        status: 'info',
        duration: 4000,
      });
    } else {
      setCurrentStep(1);
      toast({
        title: 'Extraction Failed',
        description: 'Could not extract text. Please try again.',
        status: 'error',
        duration: 5000,
      });
    }
    
    setOcrProcessing(false);
  };

  // Submit to backend
  const handleSubmitToBackend = async () => {
    if (!patientId || !docType || selectedFiles.length === 0) {
      toast({
        title: 'Missing Information',
        description: 'Please ensure all fields are filled',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (!extractionComplete) {
      toast({
        title: 'Extraction Required',
        description: 'Please extract text from documents before submitting',
        status: 'warning',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const formData = new FormData();
    formData.append('patient_id', patientId);
    formData.append('doc_type', docType);
    formData.append('uploaded_by', localStorage.getItem('employee_id') || ''); // Get logged-in employee ID
    selectedFiles.forEach((file) => {
      formData.append('files', file);
    });
    
    // Store extracted OCR data in docs_content field
    const docsContent = selectedFiles.map((file) => {
      const extraction = extractedData[file.name];
      if (extraction && extraction.success) {
        return {
          filename: file.name,
          originalname: file.name,
          mimetype: file.type,
          size: file.size,
          plainText: extraction.plainText,
          jsonOutput: extraction.jsonOutput,
          extractedAt: extraction.timestamp
        };
      }
      return {
        filename: file.name,
        originalname: file.name,
        mimetype: file.type,
        size: file.size,
        extractedAt: new Date().toISOString()
      };
    });
    
    formData.append('docs_content', JSON.stringify(docsContent));

    try {
      setUploading(true);
      setCurrentStep(4);
      
      const response = await axios.post(`${API_BASE_URL}/emr-documents`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      toast({
        title: 'Success',
        description: `${selectedFiles.length} file(s) uploaded successfully with OCR data`,
        status: 'success',
        duration: 5000,
        isClosable: true,
      });

      resetUploadForm();
      fetchAllDocuments();
      setCurrentStep(1);
    } catch (error) {
      console.error('Error uploading documents:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to upload documents',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setCurrentStep(3);
    } finally {
      setUploading(false);
    }
  };

  const resetUploadForm = () => {
    setSelectedFiles([]);
    setDocType('');
    setPatientId('');
    setExtractedData({});
    setExtractionComplete(false);
    setCurrentStep(1);
  };

  const handleFileDrop = (acceptedFiles) => {
    setExtractionComplete(false);
    setExtractedData({});
    setCurrentStep(1);
    setSelectedFiles([...selectedFiles, ...acceptedFiles]);
  };

  const removeFile = (index) => {
    const newFiles = [...selectedFiles];
    const removedFile = newFiles[index];
    newFiles.splice(index, 1);
    setSelectedFiles(newFiles);
    
    if (extractedData[removedFile.name]) {
      const newExtractedData = { ...extractedData };
      delete newExtractedData[removedFile.name];
      setExtractedData(newExtractedData);
      const hasExtractedData = Object.keys(newExtractedData).length > 0;
      setExtractionComplete(hasExtractedData);
      if (!hasExtractedData) {
        setCurrentStep(1);
      }
    }
  };

  const handleEditFileDrop = (acceptedFiles) => {
    setEditFiles([...editFiles, ...acceptedFiles]);
  };

  const removeEditFile = (index) => {
    const newFiles = [...editFiles];
    newFiles.splice(index, 1);
    setEditFiles(newFiles);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleFileDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/gif': ['.gif'],
    },
    maxSize: 10 * 1024 * 1024,
  });

  const { getRootProps: getEditRootProps, getInputProps: getEditInputProps, isDragActive: isEditDragActive } = useDropzone({
    onDrop: handleEditFileDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/gif': ['.gif'],
    },
    maxSize: 10 * 1024 * 1024,
  });

  const handleUpdateDocument = async () => {
    if (!editingDocument) return;

    const formData = new FormData();
    if (editDocType) {
      formData.append('doc_type', editDocType);
    }
    if (editPatientId) {
      formData.append('patient_id', editPatientId);
    }
    editFiles.forEach((file) => {
      formData.append('files', file);
    });
    
    // If new files are being added, include their OCR extracted content
    if (editFiles.length > 0) {
      const docsContent = editFiles.map((file) => ({
        filename: file.name,
        originalname: file.name,
        mimetype: file.type,
        size: file.size,
        plainText: '',
        jsonOutput: {},
        extractedAt: new Date().toISOString()
      }));
      formData.append('docs_content', JSON.stringify(docsContent));
    }

    try {
      setUploading(true);
      await axios.put(`${API_BASE_URL}/emr-documents/${editingDocument.doc_id}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      toast({
        title: 'Success',
        description: 'Document updated successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });

      setEditFiles([]);
      setEditDocType('');
      setEditPatientId('');
      setEditingDocument(null);
      onEditClose();
      fetchAllDocuments();
    } catch (error) {
      console.error('Error updating document:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to update document',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDocument = async (docId) => {
    if (!window.confirm('Are you sure you want to delete this document and all its files?')) return;

    try {
      await axios.delete(`${API_BASE_URL}/emr-documents/${docId}`);
      toast({
        title: 'Success',
        description: 'Document deleted successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      fetchAllDocuments();
    } catch (error) {
      console.error('Error deleting document:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete document',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleDeleteFile = async (docId, fileIndex) => {
    if (!window.confirm('Are you sure you want to delete this file?')) return;

    try {
      await axios.delete(`${API_BASE_URL}/emr-documents/${docId}/file`, {
        data: { file_index: fileIndex }
      });
      toast({
        title: 'Success',
        description: 'File deleted successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });
      fetchAllDocuments();
    } catch (error) {
      console.error('Error deleting file:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete file',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const viewDocument = (document) => {
    setSelectedDocument(document);
    onOpen();
  };

  const viewOCRResults = (document) => {
    setSelectedDocumentOCR(document);
    onOCROpen();
  };

  const editDocument = (document) => {
    setEditingDocument(document);
    setEditDocType(document.doc_type);
    setEditPatientId(document.patient_id);
    setEditFiles([]);
    onEditOpen();
  };

  const getDocumentTypeColor = (type) => {
    const doc = documentTypes.find(t => t.value === type);
    return doc?.color || 'gray';
  };

  const getDocumentTypeLabel = (type) => {
    const doc = documentTypes.find(t => t.value === type);
    return doc?.label || type;
  };

  const getFileIcon = (mimetype) => {
    if (mimetype === 'application/pdf') return FaFilePdf;
    if (mimetype.startsWith('image/')) return FaFileImage;
    return FaFileAlt;
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
    toast({
      title: 'Copied!',
      status: 'success',
      duration: 1500,
    });
  };

  const groupDocumentsByPatient = (docs) => {
    const grouped = {};
    docs.forEach((doc) => {
      const patientKey = `${doc.patient_id}_${doc.patient_first_name}_${doc.patient_last_name}`;
      if (!grouped[patientKey]) {
        grouped[patientKey] = {
          patient_id: doc.patient_id,
          patient_first_name: doc.patient_first_name,
          patient_last_name: doc.patient_last_name,
          patient_email: doc.patient_email,
          patient_phone: doc.patient_phone,
          date_of_birth: doc.date_of_birth,
          gender: doc.gender,
          documents: []
        };
      }
      grouped[patientKey].documents.push(doc);
    });
    return grouped;
  };

  const getGroupedDocuments = () => {
    const grouped = groupDocumentsByPatient(filteredDocuments);
    return Object.keys(grouped)
      .sort()
      .map((patientKey) => {
        const patient = grouped[patientKey];
        return {
          patient_id: patient.patient_id,
          label: `${patient.patient_first_name} ${patient.patient_last_name}`,
          email: patient.patient_email,
          phone: patient.patient_phone,
          dob: patient.date_of_birth,
          gender: patient.gender,
          count: patient.documents.length,
          documents: patient.documents,
        };
      });
  };

  const handlePageChange = (newPage) => {
    const filters = {};
    if (patientId) filters.patient_id = patientId;
    if (filterDocType) filters.doc_type = filterDocType;
    fetchAllDocuments(newPage, filters);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearFilters = () => {
    setFilterDocType('');
    setSearchTerm('');
  };

  const StepIndicator = () => (
    <Stack direction="row" spacing={4} mb={6} justify="center">
      {[
        { step: 1, label: 'Upload Files', icon: FaUpload },
        { step: 2, label: 'Extract Text', icon: FaRobot },
        { step: 3, label: 'Review Data', icon: ViewIcon },
        { step: 4, label: 'Submit', icon: AddIcon },
      ].map((step) => (
        <Box key={step.step} flex={1} textAlign="center" position="relative">
          <Box
            display="inline-flex"
            alignItems="center"
            justifyContent="center"
            w="50px"
            h="50px"
            borderRadius="full"
            bg={currentStep >= step.step ? 'blue.500' : 'gray.200'}
            color={currentStep >= step.step ? 'white' : 'gray.500'}
            mb={2}
            transition="all 0.3s"
          >
            {currentStep > step.step ? <FaCheckCircle size={24} /> : <step.icon size={24} />}
          </Box>
          <Text fontSize="sm" fontWeight={currentStep === step.step ? 'bold' : 'normal'}>
            {step.label}
          </Text>
          {step.step < 4 && (
            <Box
              position="absolute"
              top="25px"
              left="calc(50% + 25px)"
              w="calc(100% - 50px)"
              h="2px"
              bg={currentStep > step.step ? 'blue.500' : 'gray.200'}
            />
          )}
        </Box>
      ))}
    </Stack>
  );

  return (
    <Box bg="gray.50" minH="100vh" py={8}>
      <Container maxW="container.xl">
        {/* Header */}
        <Box mb={8}>
          <HStack justify="space-between" align="center" flexWrap="wrap" spacing={4}>
            <Box>
              <Heading size="lg" color="gray.700" mb={2}>
                EMR Documents Management
              </Heading>
              <Text color="gray.500">
                Upload, extract text using AI OCR, review, and submit medical documents
              </Text>
            </Box>
            <HStack spacing={3}>
              {testingGradio && (
                <Badge colorScheme="yellow" p={2} borderRadius="md">
                  <HStack>
                    <FaSpinner className="spin" />
                    <Text fontSize="sm">Testing OCR Connection...</Text>
                  </HStack>
                </Badge>
              )}
              <Badge 
                colorScheme={gradioConnected ? "green" : "red"} 
                p={2} 
                borderRadius="md"
                cursor="pointer"
                onClick={testGradioConnection}
              >
                <HStack>
                  <Box w="8px" h="8px" borderRadius="full" bg={gradioConnected ? "green.400" : "red.400"} />
                  <Text fontSize="sm">{gradioConnected ? "OCR Ready" : "OCR Offline"}</Text>
                  <RepeatIcon boxSize={3} />
                </HStack>
              </Badge>
            </HStack>
          </HStack>
        </Box>

        <StepIndicator />

        {/* Upload Section */}
        <Card mb={6} shadow="sm">
          <CardHeader bg="white" borderBottom="1px solid" borderColor="gray.200">
            <Heading size="md">
              {currentStep === 1 && ' Step 1: Upload Document'}
              {currentStep === 2 && ' Step 2: Extracting Text with AI OCR'}
              {currentStep === 3 && ' Step 3: Review Extracted Data'}
              {currentStep === 4 && ' Step 4: Submitting to EMR'}
            </Heading>
          </CardHeader>
          <CardBody>
            <VStack spacing={4} align="stretch">
              {/* Patient and Document Type Selection */}
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                <FormControl isRequired>
                  <FormLabel fontWeight="semibold">Select Patient</FormLabel>
                  <Select
                    placeholder="Choose a patient..."
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                    isDisabled={currentStep >= 2 && currentStep <= 3}
                  >
                    {patients.map((patient) => (
                      <option key={patient.patient_id} value={patient.patient_id}>
                        {patient.first_name} {patient.last_name} - ID: {patient.patient_id}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontWeight="semibold">Document Type</FormLabel>
                  <Select
                    placeholder="Select document type"
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    isDisabled={currentStep >= 2 && currentStep <= 3}
                  >
                    {documentTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </Select>
                </FormControl>
              </SimpleGrid>

              {/* Step 1: Upload Area */}
              {currentStep === 1 && (
                <>
                  <Alert status="info" borderRadius="md">
                    <AlertIcon />
                    <Box>
                      <AlertTitle>Workflow Instructions</AlertTitle>
                      <AlertDescription fontSize="sm">
                        1. Upload your document(s) (PDF or Images)<br />
                        2. Click "Extract Text" to process with AI OCR<br />
                        3. Review the extracted text and JSON<br />
                        4. Submit to save to EMR system
                      </AlertDescription>
                    </Box>
                  </Alert>

                  <FormControl>
                    <FormLabel fontWeight="semibold">Upload Files</FormLabel>
                    <Box
                      {...getRootProps()}
                      border="2px dashed"
                      borderColor={isDragActive ? 'blue.400' : 'gray.300'}
                      borderRadius="lg"
                      bg={isDragActive ? 'blue.50' : 'gray.50'}
                      p={8}
                      textAlign="center"
                      cursor="pointer"
                      transition="all 0.2s"
                      _hover={{ borderColor: 'blue.400', bg: 'blue.50' }}
                    >
                      <input {...getInputProps()} />
                      <VStack spacing={2}>
                        <AttachmentIcon boxSize={10} color="gray.400" />
                        <Text fontSize="lg">
                          {isDragActive
                            ? 'Drop the files here...'
                            : 'Drag & drop files here, or click to select'}
                        </Text>
                        <Text fontSize="sm" color="gray.500">
                          Supported formats: PDF, PNG, JPG, JPEG, GIF (Max 10MB each)
                        </Text>
                        <Badge colorScheme="blue" mt={2}>
                          AI OCR will extract text automatically
                        </Badge>
                      </VStack>
                    </Box>
                  </FormControl>

                  {selectedFiles.length > 0 && (
                    <Box>
                      <Text fontWeight="semibold" mb={2}>
                        Selected Files ({selectedFiles.length})
                      </Text>
                      <VStack spacing={2} align="stretch" maxH="200px" overflowY="auto">
                        {selectedFiles.map((file, index) => (
                          <HStack
                            key={index}
                            justify="space-between"
                            bg="gray.50"
                            p={2}
                            borderRadius="md"
                          >
                            <HStack>
                              {file.type === 'application/pdf' ? (
                                <FaFilePdf color="red" />
                              ) : (
                                <FaFileImage color="blue" />
                              )}
                              <Box>
                                <Text fontSize="sm" fontWeight="medium">
                                  {file.name}
                                </Text>
                                <Text fontSize="sm" color="gray.500">
                                  {formatFileSize(file.size)}
                                </Text>
                              </Box>
                            </HStack>
                            <IconButton
                              size="xs"
                              icon={<CloseIcon />}
                              onClick={() => removeFile(index)}
                              variant="ghost"
                              colorScheme="red"
                            />
                          </HStack>
                        ))}
                      </VStack>
                    </Box>
                  )}
                </>
              )}

              {/* Step 2: Processing */}
              {currentStep === 2 && ocrProcessing && (
                <Box>
                  <Alert status="info" borderRadius="md" mb={4}>
                    <AlertIcon />
                    <Box flex="1">
                      <AlertTitle>Processing with AI OCR</AlertTitle>
                      <AlertDescription>
                        Extracting text from {currentProcessingFile || 'your document'}...
                      </AlertDescription>
                    </Box>
                    <Spinner size="sm" />
                  </Alert>
                  <Progress size="lg" value={processingProgress} colorScheme="blue" />
                  <Text fontSize="sm" color="gray.500" textAlign="center" mt={2}>
                    {processingProgress < 30 && ' Connecting to OCR service...'}
                    {processingProgress >= 30 && processingProgress < 70 && ' Extracting text with AI...'}
                    {processingProgress >= 70 && processingProgress < 100 && ' Processing results...'}
                    {processingProgress === 100 && ' Complete!'}
                  </Text>
                </Box>
              )}

              {/* Step 3: Review Extracted Data */}
              {currentStep === 3 && extractionComplete && (
                <Box>
                  <Alert status="success" borderRadius="md" mb={4}>
                    <AlertIcon />
                    <AlertTitle>Text Extraction Complete!</AlertTitle>
                    <AlertDescription>
                      Please review the extracted data below before submitting
                    </AlertDescription>
                  </Alert>

                  <Tabs variant="soft-rounded" colorScheme="blue">
                    <TabList>
                      <Tab> Extracted Text</Tab>
                      <Tab> JSON Output</Tab>
                      <Tab> File Summary</Tab>
                    </TabList>

                    <TabPanels>
                      {Object.keys(extractedData).map((filename) => (
                        <React.Fragment key={filename}>
                          {extractedData[filename].success && (
                            <>
                              <TabPanel>
                                <Box>
                                  <HStack justify="space-between" mb={2}>
                                    <Text fontWeight="bold" color="blue.600">
                                      {filename}
                                    </Text>
                                    <IconButton
                                      size="sm"
                                      icon={copiedText ? <CheckIcon /> : <CopyIcon />}
                                      onClick={() => copyToClipboard(extractedData[filename].plainText)}
                                      aria-label="Copy text"
                                    />
                                  </HStack>
                                  <Box
                                    bg="gray.50"
                                    p={4}
                                    borderRadius="md"
                                    maxH="400px"
                                    overflowY="auto"
                                    whiteSpace="pre-wrap"
                                    fontFamily="monospace"
                                    fontSize="sm"
                                  >
                                    {extractedData[filename].plainText || 'No text extracted'}
                                  </Box>
                                </Box>
                              </TabPanel>

                              <TabPanel>
                                <Box>
                                  <HStack justify="space-between" mb={2}>
                                    <Text fontWeight="bold" color="blue.600">
                                      {filename}
                                    </Text>
                                    <IconButton
                                      size="sm"
                                      icon={copiedText ? <CheckIcon /> : <CopyIcon />}
                                      onClick={() => copyToClipboard(JSON.stringify(extractedData[filename].jsonOutput, null, 2))}
                                      aria-label="Copy JSON"
                                    />
                                  </HStack>
                                  <Box
                                    bg="gray.900"
                                    color="gray.100"
                                    p={4}
                                    borderRadius="md"
                                    maxH="400px"
                                    overflowY="auto"
                                  >
                                    <Code colorScheme="dark" w="100%">
                                      <pre style={{ fontSize: '13px', color: 'white', margin: 0 }}>
                                        {JSON.stringify(extractedData[filename].jsonOutput, null, 2)}
                                      </pre>
                                    </Code>
                                  </Box>
                                </Box>
                              </TabPanel>
                            </>
                          )}
                        </React.Fragment>
                      ))}
                      
                      <TabPanel>
                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                          {Object.keys(extractedData).map((filename) => (
                            <Box key={filename} p={3} bg="gray.50" borderRadius="md">
                              <HStack>
                                {extractedData[filename].success ? (
                                  <FaCheckCircle color="green" size={20} />
                                ) : (
                                  <WarningIcon color="red" />
                                )}
                                <Text fontWeight="medium" fontSize="sm">{filename}</Text>
                              </HStack>
                              {extractedData[filename].success && (
                                <Text fontSize="sm" color="gray.600" mt={1}>
                                  Extracted: {extractedData[filename].plainText?.length || 0} characters
                                </Text>
                              )}
                              {extractedData[filename].error && (
                                <Text fontSize="sm" color="red.500" mt={1}>
                                  ❌ Error: {extractedData[filename].error}
                                </Text>
                              )}
                            </Box>
                          ))}
                        </SimpleGrid>
                      </TabPanel>
                    </TabPanels>
                  </Tabs>
                </Box>
              )}

              {/* Action Buttons */}
              <HStack spacing={4} justify="flex-end">
                {currentStep === 1 && selectedFiles.length > 0 && (
                  <Button
                    leftIcon={<FaRobot />}
                    colorScheme="blue"
                    onClick={handleExtractText}
                    size="lg"
                    isDisabled={!patientId || !docType || !gradioConnected}
                  >
                    Extract Text with AI OCR
                  </Button>
                )}

                {currentStep === 3 && extractionComplete && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => setCurrentStep(1)}
                      isDisabled={uploading}
                    >
                      Back to Upload
                    </Button>
                    <Button
                      leftIcon={<AddIcon />}
                      colorScheme="green"
                      onClick={handleSubmitToBackend}
                      isLoading={uploading}
                      loadingText="Submitting..."
                      size="lg"
                      rightIcon={<ArrowForwardIcon />}
                    >
                      Submit to EMR System
                    </Button>
                  </>
                )}
              </HStack>
            </VStack>
          </CardBody>
        </Card>

        {/* Existing Documents Section */}
        <Card shadow="sm">
          <CardHeader bg="white" borderBottom="1px solid" borderColor="gray.200">
            <HStack justify="space-between">
              <Heading size="md"> Existing Documents in EMR</Heading>
              <Badge colorScheme="blue" fontSize="sm" p={2}>
                Total: {filteredDocuments.length} documents
              </Badge>
            </HStack>
          </CardHeader>
          <CardBody>
            {/* Filters */}
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={4}>
              <FormControl>
                <FormLabel fontWeight="semibold">Filter by Document Type</FormLabel>
                <Select
                  value={filterDocType}
                  onChange={(e) => setFilterDocType(e.target.value)}
                  placeholder="All Types"
                >
                  {documentTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </Select>
              </FormControl>
              
              <FormControl>
                <FormLabel fontWeight="semibold">Search</FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <SearchIcon color="gray.300" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search by patient name or document type..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </InputGroup>
              </FormControl>
              
              <Button
                leftIcon={<RepeatIcon />}
                onClick={clearFilters}
                variant="outline"
                alignSelf="flex-end"
              >
                Clear Filters
              </Button>
            </SimpleGrid>

            {/* Documents List */}
            {loading ? (
              <Flex justify="center" py={8}>
                <Spinner size="xl" />
              </Flex>
            ) : filteredDocuments.length === 0 ? (
              <Box textAlign="center" py={8}>
                <AttachmentIcon boxSize={12} color="gray.300" />
                <Text color="gray.500" mt={2}>
                  No documents found
                </Text>
              </Box>
            ) : (
              <Accordion allowMultiple>
                {getGroupedDocuments().map((group, groupIdx) => (
                  <AccordionItem key={groupIdx} border="1px solid" borderColor="gray.200" mb={2} borderRadius="md">
                    <AccordionButton
                      bg="green.50"
                      _expanded={{ bg: "green.100" }}
                      _hover={{ bg: "green.100" }}
                      borderRadius="md"
                    >
                      <HStack flex="1" spacing={3} justify="flex-start">
                        <Badge colorScheme="green" size="lg" p={2} fontSize="md">
                           {group.label}
                        </Badge>
                        <Badge colorScheme="gray" variant="subtle" p={2}>
                           {group.count} {group.count === 1 ? 'document' : 'documents'}
                        </Badge>
                      </HStack>
                      <AccordionIcon />
                    </AccordionButton>

                    <AccordionPanel pb={4} pt={4}>
                      <VStack spacing={4} align="stretch">
                        {group.documents.map((doc) => (
                          <Box
                            key={doc.doc_id}
                            border="1px solid"
                            borderColor="gray.300"
                            borderRadius="lg"
                            p={4}
                            bg="white"
                            _hover={{ shadow: 'md', borderColor: 'gray.400' }}
                            transition="all 0.2s"
                          >
                            <HStack justify="space-between" mb={3} flexWrap="wrap">
                              <VStack align="flex-start" spacing={1}>
                                <HStack spacing={2}>
                                  <Badge colorScheme="purple" variant="subtle" p={2}>
                                    ID: {doc.doc_id}
                                  </Badge>
                                  <Badge 
                                    colorScheme={getDocumentTypeColor(doc.doc_type)} 
                                    variant="solid"
                                    p={2}
                                  >
                                    {getDocumentTypeLabel(doc.doc_type)}
                                  </Badge>
                                </HStack>
                                <HStack fontSize="sm" color="gray.500">
                                  <CalendarIcon />
                                  <Text>
                                    {format(new Date(doc.uploaded_at), 'MMM dd, yyyy HH:mm')}
                                  </Text>
                                </HStack>
                              </VStack>

                              <HStack spacing={2}>
                                <Tooltip label="View OCR Text">
                                  <IconButton
                                    icon={<FaRobot />}
                                    onClick={() => viewOCRResults(doc)}
                                    variant="ghost"
                                    colorScheme="green"
                                    size="sm"
                                  />
                                </Tooltip>
                                <Tooltip label="View Details">
                                  <IconButton
                                    icon={<ViewIcon />}
                                    onClick={() => viewDocument(doc)}
                                    variant="ghost"
                                    colorScheme="blue"
                                    size="sm"
                                  />
                                </Tooltip>
                                <Tooltip label="Edit Document">
                                  <IconButton
                                    icon={<EditIcon />}
                                    onClick={() => editDocument(doc)}
                                    variant="ghost"
                                    colorScheme="blue"
                                    size="sm"
                                  />
                                </Tooltip>
                                <Tooltip label="Delete Document">
                                  <IconButton
                                    icon={<DeleteIcon />}
                                    onClick={() => handleDeleteDocument(doc.doc_id)}
                                    variant="ghost"
                                    colorScheme="red"
                                    size="sm"
                                  />
                                </Tooltip>
                              </HStack>
                            </HStack>

                            <Divider mb={3} />

                            <Box>
                              <Text fontSize="sm" fontWeight="semibold" mb={2} color="gray.600">
                                 Files: {doc.docs_content ? (typeof doc.docs_content === 'string' ? JSON.parse(doc.docs_content).length : doc.docs_content.length) : 0}
                              </Text>
                              <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3}>
                                {doc.docs_content && (() => {
                                  const filesList = typeof doc.docs_content === 'string' ? JSON.parse(doc.docs_content) : doc.docs_content;
                                  return filesList.map((file, fileIdx) => {
                                    const FileIcon = file.mimetype ? getFileIcon(file.mimetype) : FaFileAlt;
                                    return (
                                      <Box
                                        key={fileIdx}
                                        bg="gray.50"
                                        p={3}
                                        borderRadius="md"
                                        border="1px solid"
                                        borderColor="gray.200"
                                        _hover={{ bg: 'gray.100', borderColor: 'gray.300' }}
                                        transition="all 0.2s"
                                      >
                                        <VStack align="flex-start" spacing={2}>
                                          <HStack spacing={2} w="100%">
                                            <FileIcon size={20} color="#4299E1" />
                                            <VStack align="flex-start" spacing={0} flex={1} minW={0}>
                                              <Text
                                                fontSize="sm"
                                                fontWeight="medium"
                                                noOfLines={2}
                                                title={file.originalname || file.filename}
                                                color="gray.800"
                                              >
                                                {file.originalname || file.filename}
                                              </Text>
                                              <Text fontSize="sm" color="gray.500">
                                                {file.size ? formatFileSize(file.size) : 'N/A'}, {file.mimetype ? file.mimetype.split('/').pop() : 'unknown'}
                                              </Text>
                                            </VStack>
                                          </HStack>

                                          <HStack w="100%" spacing={1} justify="flex-start">
                                            <Tooltip label="View/Download">
                                              <IconButton
                                                icon={<ViewIcon />}
                                                size="xs"
                                                variant="solid"
                                                colorScheme="blue"
                                                onClick={() => window.open(`${API_ORIGIN}${file.path || doc.doc_url || ''}`, '_blank')}
                                              />
                                            </Tooltip>
                                            <Tooltip label="Delete File">
                                              <IconButton
                                                icon={<DeleteIcon />}
                                                size="xs"
                                                variant="outline"
                                                colorScheme="red"
                                                onClick={() => handleDeleteFile(doc.doc_id, fileIdx)}
                                              />
                                            </Tooltip>
                                          </HStack>
                                        </VStack>
                                      </Box>
                                    );
                                  });
                                })()}
                              </SimpleGrid>
                            </Box>
                          </Box>
                        ))}
                      </VStack>
                    </AccordionPanel>
                  </AccordionItem>
                ))}
              </Accordion>
            )}

            {/* Pagination */}
            {!loading && filteredDocuments.length > 0 && pagination.total_pages > 1 && (
              <HStack justify="center" spacing={2} mt={6}>
                <Button
                  onClick={() => handlePageChange(pagination.current_page - 1)}
                  isDisabled={pagination.current_page === 1}
                  size="sm"
                >
                  Previous
                </Button>
                <Text fontSize="sm" color="gray.600">
                  Page {pagination.current_page} of {pagination.total_pages}
                </Text>
                <Button
                  onClick={() => handlePageChange(pagination.current_page + 1)}
                  isDisabled={pagination.current_page === pagination.total_pages}
                  size="sm"
                >
                  Next
                </Button>
              </HStack>
            )}
          </CardBody>
        </Card>
      </Container>

      {/* Document Preview Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Document Details</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selectedDocument && (
              <VStack align="stretch" spacing={4}>
                <Box bg="blue.50" p={4} borderRadius="md">
                  <Text fontWeight="bold" mb={3}>Patient Information</Text>
                  <SimpleGrid columns={2} spacing={2} fontSize="sm">
                    <Text fontWeight="semibold">Name:</Text>
                    <Badge colorScheme="green">
                      {selectedDocument.patient_first_name} {selectedDocument.patient_last_name}
                    </Badge>
                    {selectedDocument.patient_email && (
                      <>
                        <Text fontWeight="semibold">Email:</Text>
                        <Text>{selectedDocument.patient_email}</Text>
                      </>
                    )}
                    {selectedDocument.patient_phone && (
                      <>
                        <Text fontWeight="semibold">Phone:</Text>
                        <Text>{selectedDocument.patient_phone}</Text>
                      </>
                    )}
                  </SimpleGrid>
                </Box>
                <Box>
                  <Text fontWeight="bold">Document Type:</Text>
                  <Badge colorScheme={getDocumentTypeColor(selectedDocument.doc_type)} size="lg" mt={1}>
                    {getDocumentTypeLabel(selectedDocument.doc_type)}
                  </Badge>
                </Box>
                <Box>
                  <Text fontWeight="bold">Uploaded:</Text>
                  <Text>{format(new Date(selectedDocument.uploaded_at), 'PPPpp')}</Text>
                </Box>
                <Box>
                  <Text fontWeight="bold" mb={2}>Files ({(() => {
                    const filesList = typeof selectedDocument.docs_content === 'string' ? JSON.parse(selectedDocument.docs_content) : (selectedDocument.docs_content || []);
                    return Array.isArray(filesList) ? filesList.length : 0;
                  })()}):</Text>
                  <VStack spacing={2}>
                    {(() => {
                      const filesList = typeof selectedDocument.docs_content === 'string' ? JSON.parse(selectedDocument.docs_content) : (selectedDocument.docs_content || []);
                      if (!Array.isArray(filesList) || filesList.length === 0) {
                        return <Text color="gray.500">No files in this document</Text>;
                      }
                      return filesList.map((file, idx) => {
                        const FileIcon = file.mimetype ? getFileIcon(file.mimetype) : FaFileAlt;
                        return (
                          <HStack key={idx} justify="space-between" w="100%" p={2} bg="gray.50" borderRadius="md">
                            <HStack>
                              <FileIcon size={20} color="#4299E1" />
                              <Box>
                                <Text fontWeight="medium">{file.originalname || file.filename}</Text>
                                <Text fontSize="sm" color="gray.500">{file.size ? formatFileSize(file.size) : 'N/A'}</Text>
                              </Box>
                            </HStack>
                            <Button
                              size="xs"
                              leftIcon={<DownloadIcon />}
                              onClick={() => window.open(`${API_ORIGIN}${file.path || selectedDocument.doc_url || ''}`, '_blank')}
                            >
                              View
                            </Button>
                          </HStack>
                        );
                      });
                    })()}
                  </VStack>
                </Box>
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <Button onClick={onClose}>Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* OCR Results Modal */}
      <Modal isOpen={isOCROpen} onClose={onOCRClose} size="xl">
        <ModalOverlay />
        <ModalContent maxW="900px">
          <ModalHeader>
            <HStack>
              <FaRobot />
              <Text>OCR Extracted Text</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selectedDocumentOCR && (
              <Tabs variant="soft-rounded" colorScheme="green">
                <TabList>
                  <Tab>Plain Text</Tab>
                  <Tab>JSON Output</Tab>
                  <Tab>Document Info</Tab>
                </TabList>

                <TabPanels>
                  <TabPanel>
                    <Box>
                      <HStack justify="flex-end" mb={2}>
                        <IconButton
                          size="sm"
                          icon={copiedText ? <CheckIcon /> : <CopyIcon />}
                          onClick={() => {
                            const filesList = typeof selectedDocumentOCR.docs_content === 'string' ? JSON.parse(selectedDocumentOCR.docs_content) : (selectedDocumentOCR.docs_content || []);
                            const file = Array.isArray(filesList) && filesList[0];
                            let plainText = 'No OCR text available';
                            if (file) {
                              if (typeof file.plainText === 'string') {
                                try {
                                  const parsed = JSON.parse(file.plainText);
                                  plainText = parsed.plain_text || file.plainText;
                                } catch {
                                  plainText = file.plainText;
                                }
                              }
                            }
                            copyToClipboard(plainText);
                          }}
                          aria-label="Copy text"
                        />
                      </HStack>
                      <Box
                        bg="gray.50"
                        p={4}
                        borderRadius="md"
                        maxH="500px"
                        overflowY="auto"
                        whiteSpace="pre-wrap"
                        fontFamily="monospace"
                      >
                        {(() => {
                          const filesList = typeof selectedDocumentOCR.docs_content === 'string' ? JSON.parse(selectedDocumentOCR.docs_content) : (selectedDocumentOCR.docs_content || []);
                          const file = Array.isArray(filesList) && filesList[0];
                          if (!file) return 'No OCR text extracted from this document.';
                          if (typeof file.plainText === 'string') {
                            try {
                              const parsed = JSON.parse(file.plainText);
                              return parsed.plain_text || file.plainText;
                            } catch {
                              return file.plainText;
                            }
                          }
                          return 'No OCR text extracted from this document.';
                        })()}
                      </Box>
                    </Box>
                  </TabPanel>

                  <TabPanel>
                    <Box>
                      <HStack justify="flex-end" mb={2}>
                        <IconButton
                          size="sm"
                          icon={copiedText ? <CheckIcon /> : <CopyIcon />}
                          onClick={() => {
                            const filesList = typeof selectedDocumentOCR.docs_content === 'string' ? JSON.parse(selectedDocumentOCR.docs_content) : (selectedDocumentOCR.docs_content || []);
                            const file = Array.isArray(filesList) && filesList[0];
                            let jsonOutput = {};
                            if (file) {
                              if (typeof file.jsonOutput === 'object') {
                                jsonOutput = file.jsonOutput;
                              } else if (typeof file.jsonOutput === 'string') {
                                try {
                                  jsonOutput = JSON.parse(file.jsonOutput);
                                } catch {
                                  jsonOutput = {};
                                }
                              }
                            }
                            copyToClipboard(JSON.stringify(jsonOutput, null, 2));
                          }}
                          aria-label="Copy JSON"
                        />
                      </HStack>
                      <Box
                        bg="gray.900"
                        color="gray.100"
                        p={4}
                        borderRadius="md"
                        maxH="500px"
                        overflowY="auto"
                      >
                        <Code colorScheme="dark" w="100%">
                          <pre style={{ fontSize: '13px', color: 'white', margin: 0 }}>
                            {(() => {
                              const filesList = typeof selectedDocumentOCR.docs_content === 'string' ? JSON.parse(selectedDocumentOCR.docs_content) : (selectedDocumentOCR.docs_content || []);
                              const file = Array.isArray(filesList) && filesList[0];
                              if (!file) return JSON.stringify({}, null, 2);
                              let jsonOutput = {};
                              if (typeof file.jsonOutput === 'object') {
                                jsonOutput = file.jsonOutput;
                              } else if (typeof file.jsonOutput === 'string') {
                                try {
                                  jsonOutput = JSON.parse(file.jsonOutput);
                                } catch {
                                  jsonOutput = {};
                                }
                              }
                              return JSON.stringify(jsonOutput, null, 2);
                            })()}
                          </pre>
                        </Code>
                      </Box>
                    </Box>
                  </TabPanel>

                  <TabPanel>
                    <VStack align="stretch" spacing={3}>
                      <Box>
                        <Text fontWeight="bold">Document ID:</Text>
                        <Text>{selectedDocumentOCR.doc_id}</Text>
                      </Box>
                      <Box>
                        <Text fontWeight="bold">Document Type:</Text>
                        <Badge colorScheme={getDocumentTypeColor(selectedDocumentOCR.doc_type)}>
                          {getDocumentTypeLabel(selectedDocumentOCR.doc_type)}
                        </Badge>
                      </Box>
                      <Box>
                        <Text fontWeight="bold">Upload Date:</Text>
                        <Text>{format(new Date(selectedDocumentOCR.uploaded_at), 'PPPpp')}</Text>
                      </Box>
                      <Box>
                        <Text fontWeight="bold">Total Files:</Text>
                        <Text>{(() => {
                          const filesList = typeof selectedDocumentOCR.docs_content === 'string' ? JSON.parse(selectedDocumentOCR.docs_content) : (selectedDocumentOCR.docs_content || []);
                          return Array.isArray(filesList) ? filesList.length : 0;
                        })()}</Text>
                      </Box>
                      <Box>
                        <Text fontWeight="bold" mb={2}>Files Extracted:</Text>
                        <VStack align="stretch" spacing={2}>
                          {(() => {
                            const filesList = typeof selectedDocumentOCR.docs_content === 'string' ? JSON.parse(selectedDocumentOCR.docs_content) : (selectedDocumentOCR.docs_content || []);
                            return Array.isArray(filesList) && filesList.length > 0 ? filesList.map((file, idx) => (
                              <Box key={idx} bg="gray.50" p={2} borderRadius="md">
                                <HStack justify="space-between" mb={1}>
                                  <Text fontSize="sm" fontWeight="medium" noOfLines={1}>{file.originalname || file.filename}</Text>
                                  <Badge colorScheme={file.plainText ? 'green' : 'gray'} size="sm">
                                    {file.plainText ? '✓ Extracted' : 'Pending'}
                                  </Badge>
                                </HStack>
                                {file.plainText && (
                                  <Text fontSize="sm" color="gray.600">
                                    {typeof file.plainText === 'string' ? 
                                      (() => {
                                        try {
                                          const parsed = JSON.parse(file.plainText);
                                          return `${(parsed.plain_text || file.plainText).substring(0, 80)}...`;
                                        } catch {
                                          return `${file.plainText.substring(0, 80)}...`;
                                        }
                                      })()
                                      : 'Text extracted'
                                    }
                                  </Text>
                                )}
                                {file.extractedAt && (
                                  <Text fontSize="sm" color="gray.500" mt={1}>
                                    Extracted: {format(new Date(file.extractedAt), 'MMM dd, yyyy HH:mm')}
                                  </Text>
                                )}
                              </Box>
                            )) : <Text fontSize="sm" color="gray.500">No files with OCR data</Text>;
                          })()}
                        </VStack>
                      </Box>
                      <Alert status="info" borderRadius="md">
                        <AlertIcon />
                        <Text fontSize="sm">
                          OCR text can be used for searching, analysis, and automated data extraction.
                        </Text>
                      </Alert>
                    </VStack>
                  </TabPanel>
                </TabPanels>
              </Tabs>
            )}
          </ModalBody>
          <ModalFooter>
            <Button colorScheme="blue" onClick={onOCRClose}>
              Close
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Edit Document Modal */}
      <Modal isOpen={isEditOpen} onClose={onEditClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Edit Document</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {editingDocument && (
              <VStack spacing={4}>
                <FormControl>
                  <FormLabel>Patient</FormLabel>
                  <Select
                    value={editPatientId}
                    onChange={(e) => setEditPatientId(e.target.value)}
                  >
                    {patients.map((patient) => (
                      <option key={patient.patient_id} value={patient.patient_id}>
                        {patient.first_name} {patient.last_name} - ID: {patient.patient_id}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Document Type</FormLabel>
                  <Select
                    value={editDocType}
                    onChange={(e) => setEditDocType(e.target.value)}
                  >
                    {documentTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Add More Files</FormLabel>
                  <Box
                    {...getEditRootProps()}
                    border="2px dashed"
                    borderColor={isEditDragActive ? 'blue.400' : 'gray.300'}
                    borderRadius="lg"
                    bg={isEditDragActive ? 'blue.50' : 'gray.50'}
                    p={6}
                    textAlign="center"
                    cursor="pointer"
                  >
                    <input {...getEditInputProps()} />
                    <VStack>
                      <AttachmentIcon boxSize={6} color="gray.400" />
                      <Text fontSize="sm">Drag & drop files here, or click to select</Text>
                      <Text fontSize="sm" color="gray.500">Files will be processed with OCR</Text>
                    </VStack>
                  </Box>
                </FormControl>

                {editFiles.length > 0 && (
                  <Box w="100%">
                    <Text fontWeight="semibold" mb={2}>New Files to Add ({editFiles.length})</Text>
                    <VStack spacing={2}>
                      {editFiles.map((file, index) => (
                        <HStack key={index} justify="space-between" w="100%" p={2} bg="gray.50" borderRadius="md">
                          <Text fontSize="sm">{file.name}</Text>
                          <IconButton
                            size="xs"
                            icon={<CloseIcon />}
                            onClick={() => removeEditFile(index)}
                            variant="ghost"
                            colorScheme="red"
                          />
                        </HStack>
                      ))}
                    </VStack>
                  </Box>
                )}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" onClick={onEditClose} mr={3}>
              Cancel
            </Button>
            <Button colorScheme="blue" onClick={handleUpdateDocument} isLoading={uploading}>
              Update Document
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default EMRDocuments;