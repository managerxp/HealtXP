import { API_ORIGIN } from '../../utils/apiOrigin';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import ExplainDraft from './ExplainDraft';
import {
  Box,
  Container,
  Heading,
  Text,
  VStack,
  HStack,
  Flex,
  Card,
  CardBody,
  CardHeader,
  Badge,
  Button,
  Spinner,
  Alert,
  AlertIcon,
  Icon,
  useToast,
  Divider,
  Tooltip,
  Image,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  ModalFooter,
  useDisclosure,
  IconButton,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  useColorModeValue,
  Tag,
  TagLabel,
  Input,
  Textarea,
  FormControl,
  FormLabel,
  Switch,
  Grid,
  InputGroup,
  InputLeftElement,
  Select,
  InputRightElement,
  CloseButton
} from '@chakra-ui/react';
import {
  DownloadIcon,
  ViewIcon,
  CheckIcon,
  WarningIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ExternalLinkIcon,
  CopyIcon,
  StarIcon,
  AttachmentIcon,
  SearchIcon,
  ArrowLeftIcon,
  ArrowRightIcon
} from '@chakra-ui/icons';
import { AiFillPrinter, AiFillDashboard, AiFillSave, AiFillEye } from "react-icons/ai";
import { FaUser, FaFlask, FaFileMedical, FaFilePdf } from "react-icons/fa";
import { MdPictureAsPdf, MdPreview } from "react-icons/md";
import { format } from 'date-fns';
import ReportPdf, { asData } from '../Customization/ReportPdf';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

const ReportGenerationPage = () => {
  const [labResults, setLabResults] = useState([]);
  const [testMasters, setTestMasters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [selectedResult, setSelectedResult] = useState(null);
  const [expandedResultId, setExpandedResultId] = useState(null);
  const [showGenerateReportPopup, setShowGenerateReportPopup] = useState(false);
  const [showPreviewPopup, setShowPreviewPopup] = useState(false);
  const [reportData, setReportData] = useState({
    reportTitle: '',
    additionalNotes: '',
    includeQRCode: true,
    includeRanges: true,
    includeHeader: true,
    includeInterpretation: true
  });
  const [generatedPDFBlob, setGeneratedPDFBlob] = useState(null);
  const [pdfExists, setPdfExists] = useState({});
  const [pdfUrls, setPdfUrls] = useState({});
  const [previewUrl, setPreviewUrl] = useState(null);
  const [attachments, setAttachments] = useState({});
  const [existingReports, setExistingReports] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { user, employeeId, isAuthenticated } = useAuth();
  const hospitalId = user?.hospital_id;
  const pdfMaker = useRef();
  
  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');
  const hoverBorderColor = useColorModeValue('blue.300', 'blue.500');
  const headerBg = useColorModeValue('gray.50', 'gray.900');

  useEffect(() => {
    if (isAuthenticated) {
      fetchData();
    }
  }, [isAuthenticated]);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      const resultsResponse = await fetch(`${BaseUrl}/lab-test-results?&hospital_id=${hospitalId}`);
      const resultsData = await resultsResponse.json();
      
      const mastersResponse = await fetch(`${BaseUrl}/lab-test-master?hospital_id=${hospitalId}`);
      const mastersData = await mastersResponse.json();
      
      const reportsResponse = await fetch(`${BaseUrl}/lab-reports/all`);
      const reportsData = await reportsResponse.json();
      
      if (resultsData.success && mastersData.success) {
        const results = resultsData.data;
        setLabResults(results);
        setTestMasters(mastersData.data);
        
        const reportsMap = {};
        if (reportsData.success && reportsData.data) {
          reportsData.data.forEach(report => {
            if (report.order_id) {
              const orderId = report.order_id;
              reportsMap[orderId] = report;
              reportsMap[String(orderId)] = report;
              reportsMap[Number(orderId)] = report;
            }
          });
        }
        
        setExistingReports(reportsMap);
        
        results.forEach(result => {
          checkPDFExists(result.result_id);
          fetchAttachments(result.result_id);
        });
      } else {
        setError('Failed to fetch data');
      }
    } catch (err) {
      setError('Failed to fetch data');
      toast({
        title: 'Error',
        description: 'Failed to fetch data',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const checkPDFExists = async (resultId) => {
    try {
      const response = await fetch(`${BaseUrl}/lab-reports/display-pdf/${resultId}`);
      if (response.ok) {
        setPdfExists(prev => ({ ...prev, [resultId]: true }));
        setPdfUrls(prev => ({ ...prev, [resultId]: `${BaseUrl}/lab-reports/display-pdf/${resultId}` }));
      } else {
        setPdfExists(prev => ({ ...prev, [resultId]: false }));
      }
    } catch (err) {
      setPdfExists(prev => ({ ...prev, [resultId]: false }));
    }
  };

  const fetchAttachments = async (resultId) => {
    try {
      const response = await fetch(`${BaseUrl}/lab-results/attachments/${resultId}`);
      if (response.ok) {
        const data = await response.json();
        setAttachments(prev => ({ ...prev, [resultId]: data.data || [] }));
      }
    } catch (err) {
      console.error('Error fetching attachments:', err);
    }
  };

  const getTestMaster = (testId) => {
    return testMasters.find(test => test.test_id === testId);
  };

  const getParameterRange = (testId, parameterName) => {
    const testMaster = getTestMaster(testId);
    if (!testMaster || !testMaster.parameters) return null;
    
    // exact name only: a part-match gave "MCHC" the unit and range of "MCH"
    const wanted = parameterName.trim().toLowerCase();
    const parameter = testMaster.parameters.find(p => p.name.trim().toLowerCase() === wanted);
    
    return parameter;
  };

  const calculateAge = (dateOfBirth) => {
    if (!dateOfBirth) return null;
    const dob = new Date(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age;
  };

  const getAgeGroupCategory = (age, gender) => {
    if (age === null || age === undefined) return 'adultMale';
    if (age < 1) return 'newborn';
    if (age < 18) {
      return gender?.toLowerCase() === 'male' ? 'childMale' : 'childFemale';
    }
    if (age >= 60) {
      return gender?.toLowerCase() === 'male' ? 'seniorCitizenMale' : 'seniorCitizenFemale';
    }
    return gender?.toLowerCase() === 'male' ? 'adultMale' : 'adultFemale';
  };

  const getApplicableRange = (param, result) => {
    if (!param || !param.ranges) return null;
    
    const age = calculateAge(result.date_of_birth);
    const gender = result.gender;
    
    if (param.ranges.useSameRange === true) {
      if (param.ranges.adultMale) {
        return { 
          rangeKey: 'Standard Range', 
          range: param.ranges.adultMale,
          useSameRange: true 
        };
      }
    }
    
    const ageGroupKey = getAgeGroupCategory(age, gender);
    
    if (param.ranges[ageGroupKey]) {
      return { 
        rangeKey: ageGroupKey.replace(/([A-Z])/g, ' $1').trim(), 
        range: param.ranges[ageGroupKey],
        useSameRange: false
      };
    }
    
    if (param.ranges.adultMale) {
      return { 
        rangeKey: 'Default Range', 
        range: param.ranges.adultMale,
        useSameRange: false
      };
    }
    
    return null;
  };

  const cleanParameterName = (param) => {
    if (!param) return '';
    
    let cleaned = param.replace(/[{}()\[\]{}()]/g, '');
    
    cleaned = cleaned.replace(/Na\s*z/g, 'Na+');
    cleaned = cleaned.replace(/Cl\s*\{/g, 'Cl-');
    cleaned = cleaned.replace(/K\s*z/g, 'K+');
    cleaned = cleaned.replace(/HCO\s*ƒ\s*\{/g, 'HCO3-');
    
    cleaned = cleaned.replace(/[^a-zA-Z0-9\s+\-]/g, '');
    
    cleaned = cleaned.trim();
    
    return cleaned || param;
  };

  const handleGenerateReportPopup = (result) => {
    setSelectedResult(result);
    setReportData({
      reportTitle: `${result.test_name} Report`,
      additionalNotes: result.remarks || '',
      includeQRCode: true,
      includeRanges: true,
      includeHeader: true,
      includeInterpretation: true
    });
    setShowGenerateReportPopup(true);
  };

  const handleShowExistingReport = (orderId) => {
    const report = existingReports[orderId];
    if (report && report.report_file_url) {
      window.open(`${API_ORIGIN}${report.report_file_url}`, '_blank');
    }
  };

  const hasExistingReport = (orderId) => {
    if (!orderId) return false;
    return (existingReports[orderId] !== undefined && existingReports[orderId] !== null) ||
           (existingReports[String(orderId)] !== undefined && existingReports[String(orderId)] !== null) ||
           (existingReports[Number(orderId)] !== undefined && existingReports[Number(orderId)] !== null);
  };

  const getExistingReport = (orderId) => {
    if (!orderId) return null;
    return existingReports[orderId] || existingReports[String(orderId)] || existingReports[Number(orderId)] || null;
  };

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1);
  };

  const clearSearch = () => {
    setSearchTerm('');
    setCurrentPage(1);
  };

  const filteredResults = useMemo(() => {
    if (!searchTerm.trim()) return labResults;

    const term = searchTerm.toLowerCase();
    return labResults.filter(result => {
      return (
        (result.test_name?.toLowerCase().includes(term)) ||
        (result.patient_first_name?.toLowerCase().includes(term)) ||
        (result.patient_last_name?.toLowerCase().includes(term)) ||
        (result.result_id?.toString().includes(term)) ||
        (result.test_order_id?.toString().includes(term)) ||
        (result.patient_id?.toString().includes(term))
      );
    });
  }, [labResults, searchTerm]);

  const totalPages = Math.ceil(filteredResults.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentResults = filteredResults.slice(startIndex, endIndex);

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const handlePageChange = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  // what the report design needs, from one saved result
  const reportData_ = (result) => ({
    report_url: `${window.location.origin}/patient-login?h=${hospitalId}`,
    sample_id: result.sample_label || '',
    collected_time: result.collected_at ? formatDate(result.collected_at) : '',
    reported_time: formatDate(result.result_entry_date),
    test_name: result.test_name,
    patient: {
      patient_name: `${result.patient_first_name || ''} ${result.patient_last_name || ''}`.trim(),
      umr_no: result.patient_umr_no || result.umr_no || '',
      visit_id: result.visit_id || '',
      age: result.patient_age ?? calculateAge(result.date_of_birth) ?? '',
      gender: result.gender || '',
    },
    parameters: Object.entries(result.result_data || {}).map(([name, d]) => {
      const master = getParameterRange(result.test_id, name);
      const range = result.ranges_data?.[name] || getApplicableRange(master, result)?.range;
      return {
        name: cleanParameterName(name),
        method: master?.method || '',
        result: d.value ?? d.result ?? '',
        unit: range?.unit || master?.unit || '',
        ref_range: range && (range.min ?? '') !== '' ? `${range.min} - ${range.max}` : '',
        status: ['normal', 'abnormal'].includes(String(d.result).toLowerCase()) ? String(d.result).toLowerCase() : '',
      };
    }),
    clinical_interpretation: result.remarks || '',
    verified_by: [result.entered_by_first_name, result.entered_by_last_name].filter(Boolean).join(' '),
    verified_by_designation: '',
  });

  const generateProfessionalPDF = async (result, options) => {
    const pdf = await pdfMaker.current.make(reportData_(result), hospitalId, options);
    // attached pictures (films, machine printouts) follow as their own pages
    for (const attachment of attachments[result.result_id] || []) {
      const path = attachment.file_path || '';
      const picture = await asData(path.startsWith('http') ? path : `${API_ORIGIN}${path}`);
      if (!picture) continue; // not a picture: it stays on the result screen
      const { width, height } = pdf.getImageProperties(picture);
      const scale = Math.min(190 / width, 270 / height);
      pdf.addPage();
      pdf.setFontSize(10);
      pdf.text(attachment.file_name || 'Attachment', 10, 10);
      pdf.addImage(picture, 10, 14, width * scale, height * scale);
    }
    return pdf.output('blob');
  };

  const handlePreviewReport = async () => {
    if (!selectedResult) return;

    try {
      setPdfLoading(true);
      
      const pdfBlob = await generateProfessionalPDF(selectedResult, reportData);
      setGeneratedPDFBlob(pdfBlob);
      
      const url = URL.createObjectURL(pdfBlob);
      setPreviewUrl(url);
      setShowGenerateReportPopup(false);
      setShowPreviewPopup(true);
      
    } catch (err) {
      console.error('Error generating preview:', err);
      toast({
        title: "Error generating preview",
        description: err.message,
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setPdfLoading(false);
    }
  };

  const handleSaveReport = async () => {
    if (!selectedResult || !generatedPDFBlob) return;

    try {
      setPdfLoading(true);
      
      const success = await sendPDFToBackend(generatedPDFBlob, selectedResult.result_id, selectedResult.test_order_id, selectedResult.casesheet_id);
      
      if (success) {
        toast({
          title: "Report Saved Successfully",
          description: "Professional PDF report has been saved to database",
          status: "success",
          duration: 4000,
          isClosable: true,
          position: 'top-right',
        });
        
        setShowPreviewPopup(false);
        checkPDFExists(selectedResult.result_id);
        fetchData();
        setGeneratedPDFBlob(null);
        setPreviewUrl(null);
      }
    } catch (err) {
      console.error('Error saving report:', err);
      toast({
        title: "Error saving report",
        description: err.message,
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setPdfLoading(false);
    }
  };

  const sendPDFToBackend = async (pdfBlob, resultId, orderId, casesheetId) => {
    try {
      const token = localStorage.getItem('token');
      
      if (!token) {
        throw new Error('No authentication token found');
      }

      const formData = new FormData();
      formData.append('hospital_id', user?.hospital_id  );
      formData.append('pdfFile', pdfBlob, `lab-report-${resultId}-${Date.now()}.pdf`);
      formData.append('generated_by', user?.employeeId || employeeId || 'system');
      formData.append('order_id', orderId);
      formData.append('test_result_id', resultId);

      const response = await fetch(`${API_ORIGIN}/api/lab-reports/store-pdf/${orderId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      
      if (result.success) {
        return true;
      } else {
        throw new Error(result.message || 'Unknown error from server');
      }

    } catch (err) {
      console.error('Error sending PDF to backend:', err);
      toast({
        title: "Error storing PDF",
        description: err.message,
        status: "error",
        duration: 6000,
        isClosable: true,
      });
      return false;
    }
  };

  const handleDownloadPreview = () => {
    if (generatedPDFBlob) {
      const url = URL.createObjectURL(generatedPDFBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `lab-report-preview-${selectedResult.result_id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      toast({
        title: "Preview Downloaded",
        description: "Report preview downloaded successfully",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handlePrintPreview = () => {
    if (previewUrl) {
      const printWindow = window.open(previewUrl);
      printWindow.onload = () => {
        printWindow.print();
      };
    }
  };

  const getStatusColor = (status) => {
    return status === 'normal' ? 'green' : 'red';
  };

  const formatDate = (dateString) => {
    try {
      if (!dateString) return 'N/A';
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Invalid date';
      return format(date, 'dd/MM/yyyy hh:mm a');
    } catch (error) {
      return 'Invalid date';
    }
  };

  const toggleExpand = (resultId) => {
    setExpandedResultId(expandedResultId === resultId ? null : resultId);
  };

  const getOverallStatus = (result) => {
    if (!result.result_data) return { status: 'Unknown', color: 'gray.500', icon: WarningIcon };
    
    const results = Object.values(result.result_data);
    const abnormalCount = results.filter(r => r.result === 'abnormal').length;
    const totalCount = results.length;
    
    if (abnormalCount === 0) return { status: 'Excellent', color: 'green.500', icon: StarIcon };
    if (abnormalCount / totalCount < 0.3) return { status: 'Good', color: 'blue.500', icon: CheckIcon };
    return { status: 'Needs Attention', color: 'orange.500', icon: WarningIcon };
  };

  const getFileType = (fileUrl) => {
    if (!fileUrl) return 'Unknown';
    const extension = fileUrl.split('.').pop().toLowerCase();
    const imageTypes = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'];
    const documentTypes = ['pdf', 'doc', 'docx', 'txt'];
    
    if (imageTypes.includes(extension)) return 'Image';
    if (documentTypes.includes(extension)) return 'Document';
    return 'File';
  };

  const handleViewReport = (result) => {
    setSelectedReport(result);
    onOpen();
  };

  if (loading) {
    return (
      <Flex minH="100vh" align="center" justify="center" bg="gray.50">
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text color="gray.600">Loading lab reports...</Text>
        </VStack>
      </Flex>
    );
  }

  if (error) {
    return (
      <Container maxW="container.xl" py={10}>
        <Alert status="error" borderRadius="lg">
          <AlertIcon />
          {error}
        </Alert>
      </Container>
    );
  }

  return (
    <Box minH="100vh" bg="gray.50">
      <ReportPdf ref={pdfMaker} />
      <Container maxW="container.xl" py={8}>
        <VStack spacing={4} align="stretch" mb={8}>
          <Flex align="center" gap={4}>
            <AiFillDashboard size={32} color="#3182CE" />
            <Box>
              <Heading color="gray.800" size="xl">Laboratory Reports Dashboard</Heading>
              <Text color="gray.600" mt={2}>
                Generate professional PDF reports with embedded files and QR codes
              </Text>
            </Box>
          </Flex>
        </VStack>

        {/* Search and Filter Section */}
        <Card shadow="md" mb={6} bg={cardBg}>
          <CardBody>
            <VStack spacing={4} align="stretch">
              <Box>
                <Text fontWeight="semibold" mb={2} color="gray.700">
                  Search Reports
                </Text>
                <InputGroup size="lg">
                  <InputLeftElement pointerEvents="none">
                    <SearchIcon color="gray.300" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search by patient name, test name, ID, or order ID..."
                    value={searchTerm}
                    onChange={handleSearchChange}
                    bg="white"
                  />
                  {searchTerm && (
                    <InputRightElement>
                      <CloseButton size="sm" onClick={clearSearch} />
                    </InputRightElement>
                  )}
                </InputGroup>
                <Text fontSize="sm" color="gray.500" mt={2}>
                  Search across patient names, test names, result IDs, order IDs, and patient IDs
                </Text>
              </Box>
              
              <Divider />
              
              <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
                <Box>
                  <Text fontWeight="medium" color="gray.700">
                    Showing {startIndex + 1} to {Math.min(endIndex, filteredResults.length)} of {filteredResults.length} results
                  </Text>
                  <Text fontSize="sm" color="gray.500">
                    {searchTerm && `Filtered by: "${searchTerm}"`}
                  </Text>
                </Box>
                
                <Flex align="center" gap={3}>
                  <Text fontSize="sm" color="gray.600">Results per page:</Text>
                  <Select
                    value={itemsPerPage}
                    onChange={(e) => {
                      setItemsPerPage(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    size="sm"
                    width="auto"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={15}>15</option>
                    <option value={20}>20</option>
                  </Select>
                </Flex>
              </Flex>
            </VStack>
          </CardBody>
        </Card>

        <Grid templateColumns={{ base: "1fr", lg: "1fr" }} gap={6}>
          <Card shadow="lg" borderWidth="1px" borderColor={borderColor} bg={cardBg}>
            <CardHeader bg={headerBg} borderBottom="1px" borderColor={borderColor}>
              <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
                <Heading size="md" color="gray.800">
                  <Flex align="center" gap={2}>
                    <FaFileMedical /> Test Results
                  </Flex>
                </Heading>
                <Flex align="center" gap={3}>
                  <Tag colorScheme="blue" size="lg">
                    <TagLabel>Page {currentPage} of {totalPages}</TagLabel>
                  </Tag>
                  <Tooltip 
                    label={`Reports exist for Order IDs: ${Object.keys(existingReports).filter(k => !isNaN(k)).join(', ')}`}
                    placement="bottom"
                  >
                    {/* <Badge colorScheme="green" fontSize="md" px={3} py={1} cursor="pointer">
                      {Object.keys(existingReports).filter(k => !isNaN(k)).length} Reports Generated
                    </Badge> */}
                  </Tooltip>
                </Flex>
              </Flex>
            </CardHeader>
            
            <CardBody>
              {filteredResults.length === 0 ? (
                <Alert status="info" borderRadius="lg">
                  <AlertIcon />
                  <Box>
                    <Text fontWeight="bold">No results found</Text>
                    <Text fontSize="sm">
                      {searchTerm ? `No results matching "${searchTerm}"` : "No lab results available"}
                    </Text>
                  </Box>
                </Alert>
              ) : (
                <>
                  <VStack spacing={4} align="stretch">
                    {currentResults.map((result) => {
                      const overallStatus = getOverallStatus(result);
                      const isExpanded = expandedResultId === result.result_id;
                      const hasPDF = pdfExists[result.result_id];
                      const resultAttachments = attachments[result.result_id] || [];
                      const hasAttachments = resultAttachments.length > 0;
                      const hasReport = hasExistingReport(result.test_order_id);
                      const reportData = getExistingReport(result.test_order_id);
                      
                      return (
                        <Card 
                          key={result.result_id}
                          borderWidth="2px"
                          borderColor={isExpanded ? hoverBorderColor : borderColor}
                          bg={cardBg}
                          shadow={isExpanded ? "md" : "sm"}
                          _hover={{ 
                            shadow: 'md', 
                            borderColor: hoverBorderColor,
                           
                          }}
                          transition="all 0.3s"
                        >
                          <CardBody p={4}>
                            <VStack align="stretch" spacing={4}>
                              <Flex justify="space-between" align="center">
                                <Flex align="center" gap={3}>
                                  <Icon as={FaFlask} color="blue.500" boxSize={5} />
                                  <Box>
                                    <Heading size="md" color="gray.800">
                                      {result.test_name}
                                    </Heading>
                                    <Text color="gray.600" fontSize="sm" mt={1}>
                                      <Flex align="center" gap={2}>
                                        <FaUser size={12} />
                                        {result.patient_first_name} {result.patient_last_name}
                                        <Text as="span" mx={2}>•</Text>
                                        <CalendarIcon />
                                        {formatDate(result.result_entry_date)}
                                      </Flex>
                                    </Text>
                                  </Box>
                                </Flex>
                                
                                <Flex align="center" gap={2}>
                                  {hasReport && (
                                    <Badge colorScheme="green" fontSize="sm" px={3} py={1}>
                                      <Flex align="center" gap={1}>
                                        <CheckIcon />
                                        Report Generated ✓
                                      </Flex>
                                    </Badge>
                                  )}
                                  
                                  {hasAttachments && (
                                    <Badge colorScheme="purple" fontSize="xs">
                                      <Flex align="center" gap={1}>
                                        <AttachmentIcon />
                                        {resultAttachments.length}
                                      </Flex>
                                    </Badge>
                                  )}
                                  
                                  <Badge 
                                    colorScheme={overallStatus.status === 'Excellent' ? 'green' : 
                                               overallStatus.status === 'Good' ? 'blue' : 'orange'}
                                    fontSize="sm"
                                    px={3}
                                    py={1}
                                    borderRadius="full"
                                  >
                                    <Flex align="center" gap={1}>
                                      <Icon as={overallStatus.icon} boxSize={3} />
                                      {overallStatus.status}
                                    </Flex>
                                  </Badge>
                                  
                                  <IconButton
                                    size="sm"
                                    variant="ghost"
                                    icon={isExpanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
                                    onClick={() => toggleExpand(result.result_id)}
                                    aria-label={isExpanded ? "Collapse" : "Expand"}
                                  />
                                </Flex>
                              </Flex>

                              <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
                                <Stat p={3} bg="gray.50" borderRadius="md">
                                  <StatLabel fontSize="xs" color="gray.600">Parameters</StatLabel>
                                  <StatNumber fontSize="lg">
                                    {Object.keys(result.result_data || {}).length}
                                  </StatNumber>
                                </Stat>
                                
                                <Stat p={3} bg="gray.50" borderRadius="md">
                                  <StatLabel fontSize="xs" color="gray.600">Abnormal</StatLabel>
                                  <StatNumber fontSize="lg" color="red.500">
                                    {Object.values(result.result_data || {}).filter(d => d.result === 'abnormal').length}
                                  </StatNumber>
                                </Stat>
                                
                                <Stat p={3} bg="gray.50" borderRadius="md">
                                  <StatLabel fontSize="xs" color="gray.600">Normal</StatLabel>
                                  <StatNumber fontSize="lg" color="green.500">
                                    {Object.values(result.result_data || {}).filter(d => d.result === 'normal').length}
                                  </StatNumber>
                                </Stat>
                                
                                <Stat p={3} bg="gray.50" borderRadius="md">
                                  <StatLabel fontSize="xs" color="gray.600">Order ID</StatLabel>
                                  <StatNumber fontSize="lg">#{result.test_order_id}</StatNumber>
                                </Stat>
                              </SimpleGrid>

                              {hasReport && reportData && (
                                <Alert status="success" borderRadius="md">
                                  <AlertIcon />
                                  <Box flex="1">
                                    <Text fontWeight="bold">Report Already Generated</Text>
                                    <Text fontSize="sm">
                                      Report ID: #{reportData.report_id} • Generated on {formatDate(reportData.reported_at)}.
                                    </Text>
                                  </Box>
                                  <Button
                                    size="sm"
                                    colorScheme="green"
                                    onClick={() => handleShowExistingReport(result.test_order_id)}
                                    leftIcon={<ExternalLinkIcon />}
                                  >
                                    View Report
                                  </Button>
                                </Alert>
                              )}

                              {isExpanded && (
                                <>
                                  <ExplainDraft resultId={result.result_id} />
                                  {result.qr_code_url && (
                                    <Box mt={2}>
                                      <Text fontSize="sm" fontWeight="semibold" mb={2} color="gray.700">
                                        QR Code for Verification:
                                      </Text>
                                      <Card variant="outline" p={3}>
                                        <Flex align="center" gap={3}>
                                          <Box 
                                            border="1px" 
                                            borderColor="gray.200" 
                                            p={1} 
                                            borderRadius="md"
                                            bg="white"
                                          >
                                            <Image 
                                              src={result.qr_code_url} 
                                              alt="QR Code" 
                                              boxSize="80px"
                                              objectFit="contain"
                                            />
                                          </Box>
                                          <Box>
                                            <Text fontSize="sm" fontWeight="medium">
                                              Scan to verify this test result
                                            </Text>
                                            <Text fontSize="xs" color="gray.500">
                                              Order ID: #{result.test_order_id} | Result ID: #{result.result_id}
                                            </Text>
                                            <Button
                                              size="xs"
                                              mt={2}
                                              leftIcon={<CopyIcon />}
                                              onClick={() => {
                                                navigator.clipboard.writeText(result.qr_code_url);
                                                toast({
                                                  title: "QR Code URL copied",
                                                  status: "success",
                                                  duration: 2000,
                                                });
                                              }}
                                            >
                                              Copy QR URL
                                            </Button>
                                          </Box>
                                        </Flex>
                                      </Card>
                                    </Box>
                                  )}

                                  <Box mt={2}>
                                    <Text fontSize="sm" fontWeight="semibold" mb={2} color="gray.700">
                                      Test Parameters:
                                    </Text>
                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2}>
                                      {Object.entries(result.result_data || {}).map(([param, data], index) => {
                                        const cleanParam = cleanParameterName(param);
                                        const paramData = getParameterRange(result.test_id, param);
                                        const unit = paramData?.unit || '';
                                        const isQuantitative = paramData?.type === 'quantitative';
                                        
                                        let rangeDisplay = null;
                                        if (isQuantitative) {
                                          const applicableRange = getApplicableRange(paramData, result);
                                          if (applicableRange && applicableRange.range) {
                                            rangeDisplay = `${applicableRange.range.min} - ${applicableRange.range.max}`;
                                          }
                                        }
                                        
                                        let badgeColorScheme = 'gray';
                                        let badgeText = 'N/A';
                                        
                                        if (isQuantitative) {
                                          badgeColorScheme = data.result === 'normal' ? 'green' : data.result === 'abnormal' ? 'red' : 'gray';
                                          badgeText = data.result ? data.result.toUpperCase() : 'N/A';
                                        } else {
                                          badgeColorScheme = 'purple';
                                          badgeText = data.value || 'N/A';
                                        }
                                        
                                        return (
                                          <Card key={index} size="sm" variant="outline">
                                            <CardBody p={3}>
                                              <VStack align="start" spacing={1}>
                                                <Flex justify="space-between" w="full" align="center">
                                                  <Text fontSize="sm" fontWeight="medium">
                                                    {cleanParam}
                                                  </Text>
                                                  <Badge 
                                                    colorScheme={badgeColorScheme}
                                                    fontSize="xs"
                                                  >
                                                    {badgeText}
                                                  </Badge>
                                                </Flex>
                                                <Text fontSize="xs" color="gray.600">
                                                  Value: {data.value || 'N/A'} {unit}
                                                </Text>
                                                {isQuantitative && rangeDisplay && (
                                                  <Text fontSize="xs" color="blue.600">
                                                    Range: {rangeDisplay} {unit}
                                                  </Text>
                                                )}
                                                {!isQuantitative && paramData && (
                                                  <Text fontSize="xs" color="purple.600">
                                                    Type: {paramData.type}
                                                  </Text>
                                                )}
                                              </VStack>
                                            </CardBody>
                                          </Card>
                                        );
                                      })}
                                    </SimpleGrid>
                                  </Box>

                                  {result.remarks && result.remarks.trim() !== '' && (
                                    <Box mt={2}>
                                      <Text fontSize="sm" fontWeight="semibold" mb={2} color="gray.700">
                                        Remarks:
                                      </Text>
                                      <Card variant="outline" p={3} bg="yellow.50">
                                        <Text fontSize="sm" color="gray.700">
                                          {result.remarks}
                                        </Text>
                                      </Card>
                                    </Box>
                                  )}

                                  {hasAttachments && (
                                    <Box mt={2}>
                                      <Text fontSize="sm" fontWeight="semibold" mb={2} color="gray.700">
                                        Attached Files:
                                      </Text>
                                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2}>
                                        {resultAttachments.map((attachment, index) => {
                                          const fileUrl = attachment.file_path?.startsWith('http') 
                                            ? attachment.file_path 
                                            : `${API_ORIGIN}${attachment.file_path}`;
                                          const fileName = attachment.file_name || attachment.file_path?.split('/').pop() || 'File';
                                          const fileType = getFileType(attachment.file_path);
                                          
                                          return (
                                            <Card key={index} size="sm" variant="outline">
                                              <CardBody p={3}>
                                                <Flex justify="space-between" align="center">
                                                  <HStack>
                                                    <Icon as={AttachmentIcon} color="blue.500" />
                                                    <Box>
                                                      <Text fontSize="sm" fontWeight="medium">
                                                        {fileName}
                                                      </Text>
                                                      <Text fontSize="xs" color="gray.500">
                                                        {fileType}
                                                      </Text>
                                                    </Box>
                                                  </HStack>
                                                  <Button
                                                    size="xs"
                                                    colorScheme="blue"
                                                    variant="ghost"
                                                    onClick={() => window.open(fileUrl, '_blank')}
                                                  >
                                                    <ExternalLinkIcon />
                                                  </Button>
                                                </Flex>
                                              </CardBody>
                                            </Card>
                                          );
                                        })}
                                      </SimpleGrid>
                                    </Box>
                                  )}
                                </>
                              )}

                              <Flex gap={3} justify="flex-end">
                                <Button
                                  size="sm"
                                  colorScheme="blue"
                                  variant="outline"
                                  leftIcon={<ViewIcon />}
                                  onClick={() => handleViewReport(result)}
                                >
                                  View Details
                                </Button>
                                
                                {hasReport ? (
                                  <Button
                                    size="sm"
                                    colorScheme="teal"
                                    leftIcon={<ExternalLinkIcon />}
                                    onClick={() => handleShowExistingReport(result.test_order_id)}
                                  >
                                    Show Report
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    colorScheme="green"
                                    leftIcon={<FaFilePdf />}
                                    onClick={() => handleGenerateReportPopup(result)}
                                  >
                                    Generate Report
                                  </Button>
                                )}
                                
                                {hasPDF && (
                                  <>
                                    <Button
                                      size="sm"
                                      colorScheme="teal"
                                      leftIcon={<MdPictureAsPdf />}
                                      variant="outline"
                                      onClick={() => window.open(pdfUrls[result.result_id], '_blank')}
                                    >
                                      Preview PDF
                                    </Button>
                                    <Button
                                      size="sm"
                                      colorScheme="purple"
                                      leftIcon={<DownloadIcon />}
                                      variant="outline"
                                      onClick={() => {
                                        const url = pdfUrls[result.result_id];
                                        const link = document.createElement('a');
                                        link.href = url;
                                        link.download = `lab-report-${result.result_id}.pdf`;
                                        document.body.appendChild(link);
                                        link.click();
                                        document.body.removeChild(link);
                                      }}
                                    >
                                      Download
                                    </Button>
                                  </>
                                )}
                              </Flex>
                            </VStack>
                          </CardBody>
                        </Card>
                      );
                    })}
                  </VStack>

                  {totalPages > 1 && (
                    <Card shadow="sm" mt={8} bg="gray.50">
                      <CardBody>
                        <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
                          <Text fontSize="sm" color="gray.600">
                            Page {currentPage} of {totalPages} • {filteredResults.length} results total
                          </Text>
                          
                          <Flex align="center" gap={3}>
                            <Button
                              size="sm"
                              leftIcon={<ArrowLeftIcon />}
                              onClick={handlePreviousPage}
                              isDisabled={currentPage === 1}
                              variant="outline"
                            >
                              Previous
                            </Button>
                            
                            <HStack spacing={2}>
                              {[...Array(totalPages)].map((_, index) => {
                                const pageNumber = index + 1;
                                if (
                                  pageNumber === 1 ||
                                  pageNumber === totalPages ||
                                  (pageNumber >= currentPage - 1 && pageNumber <= currentPage + 1)
                                ) {
                                  return (
                                    <Button
                                      key={pageNumber}
                                      size="sm"
                                      minW="40px"
                                      colorScheme={currentPage === pageNumber ? "blue" : "gray"}
                                      variant={currentPage === pageNumber ? "solid" : "outline"}
                                      onClick={() => handlePageChange(pageNumber)}
                                    >
                                      {pageNumber}
                                    </Button>
                                  );
                                } else if (
                                  pageNumber === currentPage - 2 ||
                                  pageNumber === currentPage + 2
                                ) {
                                  return (
                                    <Text key={pageNumber} color="gray.500">
                                      ...
                                    </Text>
                                  );
                                }
                                return null;
                              })}
                            </HStack>
                            
                            <Button
                              size="sm"
                              rightIcon={<ArrowRightIcon />}
                              onClick={handleNextPage}
                              isDisabled={currentPage === totalPages}
                              variant="outline"
                            >
                              Next
                            </Button>
                          </Flex>
                        </Flex>
                      </CardBody>
                    </Card>
                  )}
                </>
              )}
            </CardBody>
          </Card>
        </Grid>
      </Container>

      {/* Generate Report Popup */}
      <Modal 
        isOpen={showGenerateReportPopup} 
        onClose={() => setShowGenerateReportPopup(false)}
        size="lg"
      >
        <ModalOverlay />
        <ModalContent>
          <ModalHeader bg="green.50" borderBottom="1px" borderColor="green.200">
            <Flex align="center" gap={3}>
              <FaFilePdf color="#38A169" />
              <Box>
                <Heading size="md" color="green.700">Generate Professional Report</Heading>
                <Text color="green.600" fontSize="sm">
                  {selectedResult?.test_name}
                </Text>
              </Box>
            </Flex>
          </ModalHeader>
          
          <ModalBody py={6}>
            <VStack spacing={6} align="stretch">
              <FormControl>
                <FormLabel>Report Title</FormLabel>
                <Input
                  value={reportData.reportTitle}
                  onChange={(e) => setReportData({...reportData, reportTitle: e.target.value})}
                  placeholder="Enter report title"
                />
              </FormControl>

              <SimpleGrid columns={2} spacing={4}>
                <FormControl display="flex" alignItems="center">
                  <Switch
                    id="include-qr"
                    isChecked={reportData.includeQRCode}
                    onChange={(e) => setReportData({...reportData, includeQRCode: e.target.checked})}
                    colorScheme="blue"
                  />
                  <FormLabel htmlFor="include-qr" mb="0" ml={3}>
                    Include QR Code
                  </FormLabel>
                </FormControl>

                <FormControl display="flex" alignItems="center">
                  <Switch
                    id="include-ranges"
                    isChecked={reportData.includeRanges}
                    onChange={(e) => setReportData({...reportData, includeRanges: e.target.checked})}
                    colorScheme="blue"
                  />
                  <FormLabel htmlFor="include-ranges" mb="0" ml={3}>
                    Include Reference Ranges
                  </FormLabel>
                </FormControl>

                <FormControl display="flex" alignItems="center">
                  <Switch
                    id="include-header"
                    isChecked={reportData.includeHeader}
                    onChange={(e) => setReportData({...reportData, includeHeader: e.target.checked})}
                    colorScheme="blue"
                  />
                  <FormLabel htmlFor="include-header" mb="0" ml={3}>
                    Include Header
                  </FormLabel>
                </FormControl>

                <FormControl display="flex" alignItems="center">
                  <Switch
                    id="include-interpretation"
                    isChecked={reportData.includeInterpretation}
                    onChange={(e) => setReportData({...reportData, includeInterpretation: e.target.checked})}
                    colorScheme="blue"
                  />
                  <FormLabel htmlFor="include-interpretation" mb="0" ml={3}>
                    Include Interpretation
                  </FormLabel>
                </FormControl>
              </SimpleGrid>

              {selectedResult && (
                <Card bg="blue.50" borderColor="blue.200">
                  <CardBody>
                    <Text fontSize="sm" color="gray.700" fontWeight="semibold" mb={2}>
                      QR Code Information:
                    </Text>
                    {selectedResult.qr_code_url ? (
                      <Flex align="center" gap={3}>
                        <Image 
                          src={selectedResult.qr_code_url} 
                          alt="QR Code" 
                          boxSize="60px"
                          objectFit="contain"
                          border="1px"
                          borderColor="gray.300"
                          borderRadius="md"
                          p={1}
                          bg="white"
                        />
                        <Box>
                          <Text fontSize="sm">
                            Using existing QR code from database
                          </Text>
                          <Text fontSize="xs" color="gray.600">
                            Scan to verify test result
                          </Text>
                          <Text fontSize="xs" color="gray.500" mt={1}>
                            Note: Small QR code (30mm) placed at top right corner above patient info.
                          </Text>
                        </Box>
                      </Flex>
                    ) : (
                      <Text fontSize="sm" color="gray.600">
                        A new QR code will be generated for this report
                      </Text>
                    )}
                  </CardBody>
                </Card>
              )}

              {selectedResult && attachments[selectedResult.result_id] && attachments[selectedResult.result_id].length > 0 && (
                <Card bg="purple.50" borderColor="purple.200">
                  <CardBody>
                    <Text fontSize="sm" fontWeight="semibold" color="purple.700" mb={2}>
                      Files to be embedded in PDF:
                    </Text>
                    <VStack align="start" spacing={1}>
                      {attachments[selectedResult.result_id].map((attachment, idx) => {
                        const fileName = attachment.file_name || attachment.file_path?.split('/').pop() || 'File';
                        return (
                          <Text key={idx} fontSize="xs" color="purple.600">
                            • {fileName} ({getFileType(attachment.file_path)})
                          </Text>
                        );
                      })}
                    </VStack>
                  </CardBody>
                </Card>
              )}

              <Card bg="gray.50" borderColor="gray.200">
                <CardBody>
                  <Text fontSize="sm" color="gray.700">
                    <strong>Report Preview:</strong> This will generate a professional PDF report with:
                  </Text>
                  <VStack align="start" spacing={1} mt={2}>
                    <Text fontSize="sm">✓ Hospital header with logo, name, address, and contact details</Text>
                    <Text fontSize="sm">✓ Patient information section</Text>
                    <Text fontSize="sm">✓ Small QR code at top right corner (30mm)</Text>
                    <Text fontSize="sm">✓ Professional laboratory results table with cleaned parameter names</Text>
                    {reportData.includeRanges && <Text fontSize="sm">✓ Reference ranges for all parameters</Text>}
                    <Text fontSize="sm">✓ Remarks section (from database)</Text>
                    <Text fontSize="sm">✓ Professional header and footer</Text>
                    {reportData.includeInterpretation && <Text fontSize="sm">✓ Clinical interpretation (if abnormalities found)</Text>}
                    <Text fontSize="sm">✓ Important disclaimers and notes</Text>
                    {selectedResult && attachments[selectedResult.result_id] && attachments[selectedResult.result_id].length > 0 && (
                      <Text fontSize="sm">✓ Embedded attached files</Text>
                    )}
                  </VStack>
                </CardBody>
              </Card>
            </VStack>
          </ModalBody>

          <ModalFooter gap={3}>
            <Button 
              variant="outline" 
              onClick={() => setShowGenerateReportPopup(false)}
            >
              Cancel
            </Button>
            <Button
              colorScheme="blue"
              leftIcon={<AiFillEye />}
              onClick={handlePreviewReport}
              isLoading={pdfLoading}
            >
              Preview Report
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Preview Popup */}
      <Modal 
        isOpen={showPreviewPopup} 
        onClose={() => setShowPreviewPopup(false)}
        size="full"
      >
        <ModalOverlay />
        <ModalContent maxH="90vh" h="90vh">
          <ModalHeader bg="blue.50" borderBottom="1px" borderColor="blue.200">
            <Flex align="center" gap={3}>
              <MdPreview color="#3182CE" />
              <Box>
                <Heading size="md" color="blue.700">Report Preview</Heading>
                <Text color="blue.600" fontSize="sm">
                  Review the generated report before saving
                </Text>
              </Box>
            </Flex>
          </ModalHeader>
          
          <ModalBody p={0}>
            {previewUrl ? (
              <iframe 
                src={previewUrl} 
                width="100%" 
                height="100%" 
                style={{ border: 'none' }}
                title="Report Preview"
              />
            ) : (
              <Flex align="center" justify="center" h="400px">
                <Spinner size="xl" />
              </Flex>
            )}
          </ModalBody>

          <ModalFooter borderTop="1px" borderColor={borderColor} bg={headerBg} gap={3}>
            <Button
              colorScheme="blue"
              leftIcon={<AiFillPrinter />}
              onClick={handlePrintPreview}
              isDisabled={!previewUrl}
            >
              Print
            </Button>
            
            <Button
              colorScheme="green"
              leftIcon={<DownloadIcon />}
              onClick={handleDownloadPreview}
              isDisabled={!generatedPDFBlob}
            >
              Download
            </Button>
            
            <Button
              colorScheme="purple"
              leftIcon={<AiFillSave />}
              onClick={handleSaveReport}
              isLoading={pdfLoading}
              isDisabled={!generatedPDFBlob}
            >
              Save to Database
            </Button>
            
            <Button variant="ghost" onClick={() => setShowPreviewPopup(false)}>
              Close
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default ReportGenerationPage;