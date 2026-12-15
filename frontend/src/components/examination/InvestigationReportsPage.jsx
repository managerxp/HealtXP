import { API_ORIGIN } from '../../utils/apiOrigin';
// InvestigationReportsPage.js - WITH BOTH PDF AND ATTACHMENT LINKS
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Box,
  VStack,
  HStack,
  Text,
  Heading,
  Badge,
  Card,
  CardBody,
  Container,
  Spinner,
  Alert,
  AlertIcon,
  Icon,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  useColorModeValue,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  useToast
} from '@chakra-ui/react';
import {
  FiUser,
  FiCalendar,
  FiArrowLeft,
  FiDownload,
  FiFileText,
  FiBarChart2,
  FiActivity,
  FiClock,
  FiPrinter,
  FiPaperclip,
  FiEye,
  FiExternalLink
} from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';

// Import PDF library
import jsPDF from 'jspdf';
const BaseUrl = import .meta.env.VITE_API_URL;

const InvestigationReportsPage = () => {
  const { casesheetId } = useParams();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [error, setError] = useState(null);
  const [patientInfo, setPatientInfo] = useState(null);
  const [pdfExists, setPdfExists] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  const { user, employeeId, isAuthenticated } = useAuth();
  const toast = useToast();

  useEffect(() => {
    if (isAuthenticated && casesheetId) {
      fetchInvestigationReports();
      checkPDFExists();
    }
  }, [isAuthenticated, casesheetId]);

  const fetchInvestigationReports = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      const response = await fetch(`${BaseUrl}/investigations/casesheet/${casesheetId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      if (data.success && data.data.length > 0) {
        setReports(data.data);
        setPatientInfo({
          name: data.data[0].patient_name,
          caseId: data.data[0].casesheet_id,
          doctor: data.data[0].doctor_name,
          patientId: data.data[0].patient_id
        });
      } else {
        setError('No investigation reports found for this case');
      }
    } catch (err) {
      console.error('Error fetching investigation reports:', err);
      setError(err.message || 'Error connecting to server');
    } finally {
      setLoading(false);
    }
  };

  // Check if PDF report exists for this casesheet
  const checkPDFExists = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/lab-reports/display-pdf/${casesheetId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        }
      });

      if (response.ok) {
        setPdfExists(true);
        setPdfUrl(`${BaseUrl}/lab-reports/display-pdf/${casesheetId}`);
      } else {
        setPdfExists(false);
        setPdfUrl(null);
      }
    } catch (err) {
      console.log('No PDF found for this casesheet');
      setPdfExists(false);
      setPdfUrl(null);
    }
  };

  // Function to send PDF to backend
  const sendPDFToBackend = async (pdfBlob) => {
    try {
      const token = localStorage.getItem('token');
      
      if (!token) {
        throw new Error('No authentication token found');
      }

      const formData = new FormData();
      
      formData.append('pdfFile', pdfBlob, `medical-report-${casesheetId}-${Date.now()}.pdf`);
      formData.append('generated_by', user?.employeeId || employeeId);

      const response = await fetch(`${BaseUrl}/lab-reports/store-pdf/${casesheetId}`, {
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
        toast({
          title: "PDF stored successfully",
          description: `Professional report saved - File size: ${(pdfBlob.size / 1024 / 1024).toFixed(2)}MB`,
          status: "success",
          duration: 4000,
          isClosable: true,
        });
        
        // Update PDF existence status after successful save
        setPdfExists(true);
        setPdfUrl(`${BaseUrl}/lab-reports/display-pdf/${casesheetId}`);
        
        return true;
      } else {
        throw new Error(result.message || 'Unknown error from server');
      }

    } catch (err) {
      console.error('❌ Error sending PDF to backend:', err);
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

  // Preview PDF in new tab
  const previewPDF = () => {
    if (pdfUrl) {
      window.open(pdfUrl, '_blank');
    }
  };

  // Download PDF
  const downloadPDF = async () => {
    try {
      setPdfLoading(true);
      const token = localStorage.getItem('token');
      
      const response = await fetch(`${BaseUrl}/lab-reports/display-pdf/${casesheetId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        }
      });

      if (!response.ok) {
        throw new Error('Failed to download PDF');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `medical-report-${patientInfo?.name}-${casesheetId}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast({
        title: "PDF downloaded",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (err) {
      console.error('Error downloading PDF:', err);
      toast({
        title: "Error downloading PDF",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setPdfLoading(false);
    }
  };

  // View individual attachment
  const viewAttachment = (fileUrl) => {
    if (fileUrl) {
      const fullUrl = fileUrl.startsWith('http') ? fileUrl : `${BaseUrl}${fileUrl}`;
      window.open(fullUrl, '_blank');
    }
  };

  // Professional PDF generation
  // Professional PDF generation - FIXED TO EMBED ACTUAL FILES
const generateProfessionalPDF = async (completedReports, patientInfo) => {
  const pdf = new jsPDF();
  const pageWidth = pdf.internal.pageSize.width;
  const pageHeight = pdf.internal.pageSize.height;
  const margin = 15;
  let yPosition = margin;

  const currentDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const currentTime = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  });

  // Track pages for footer
  let currentPage = 1;
  const totalPages = completedReports.length;

  // Add header function for each page
  const addHeader = () => {
    pdf.setFillColor(41, 128, 185);
    pdf.rect(0, 0, pageWidth, 25, 'F');
    
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(16);
    pdf.setFont(undefined, 'bold');
    pdf.text('VOICEGATE DIAGNOSTIC CENTER', pageWidth / 2, 12, { align: 'center' });
    
    pdf.setFontSize(10);
    pdf.setFont(undefined, 'normal');
    pdf.text('Investigation Reports', pageWidth / 2, 18, { align: 'center' });
    
    pdf.setTextColor(0, 0, 0);
  };

  // Add footer function for each page
  const addFooter = () => {
    const footerY = pageHeight - 10;
    pdf.setFontSize(8);
    pdf.setTextColor(100, 100, 100);
    pdf.text(`Page ${currentPage} of ${totalPages}`, pageWidth / 2, footerY, { align: 'center' });
    pdf.text(`Generated on ${currentDate} at ${currentTime}`, pageWidth / 2, footerY + 5, { align: 'center' });
    pdf.setTextColor(0, 0, 0);
  };

  // Helper function to check page break
  const checkPageBreak = (spaceNeeded = 20) => {
    if (yPosition > pageHeight - spaceNeeded) {
      addFooter();
      pdf.addPage();
      currentPage++;
      addHeader();
      yPosition = 35;
      return true;
    }
    return false;
  };

  // Helper function to add section titles
  const addSectionTitle = (title, fontSize = 14) => {
    checkPageBreak(30);
    
    pdf.setFontSize(fontSize);
    pdf.setFont(undefined, 'bold');
    pdf.setTextColor(41, 128, 185);
    pdf.text(title, margin, yPosition);
    
    pdf.setDrawColor(41, 128, 185);
    pdf.line(margin, yPosition + 2, margin + pdf.getTextWidth(title), yPosition + 2);
    
    pdf.setTextColor(0, 0, 0);
    yPosition += 15;
  };

  // Helper function to add key-value pairs
  const addKeyValue = (key, value, x = margin, valueWidth = 45) => {
    checkPageBreak();
    
    pdf.setFontSize(10);
    pdf.setFont(undefined, 'bold');
    pdf.text(key, x, yPosition);
    
    pdf.setFont(undefined, 'normal');
    const valueX = x + valueWidth;
    pdf.text(value.toString(), valueX, yPosition);
    
    yPosition += 6;
  };

  // Helper function to add wrapped text
  const addWrappedText = (text, fontSize = 10, lineHeight = 6) => {
    const maxWidth = pageWidth - (2 * margin);
    const lines = pdf.splitTextToSize(text, maxWidth);
    
    lines.forEach(line => {
      checkPageBreak();
      pdf.setFontSize(fontSize);
      pdf.text(line, margin, yPosition);
      yPosition += lineHeight;
    });
    yPosition += 4;
  };

  // Format date helper
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  // Function to convert image to base64 for embedding in PDF
  const getImageBase64 = async (imageUrl) => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      console.error('Error loading image:', error);
      return null;
    }
  };

  // Function to add image to PDF
  const addImageToPDF = async (imageUrl, maxWidth = 150, maxHeight = 150) => {
    try {
      const imageBase64 = await getImageBase64(imageUrl);
      if (!imageBase64) return false;

      // Create temporary image to get dimensions
      const img = new Image();
      img.src = imageBase64;
      
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      let width = img.width;
      let height = img.height;

      // Scale image to fit within max dimensions while maintaining aspect ratio
      if (width > maxWidth) {
        const ratio = maxWidth / width;
        width = maxWidth;
        height = height * ratio;
      }

      if (height > maxHeight) {
        const ratio = maxHeight / height;
        height = maxHeight;
        width = width * ratio;
      }

      checkPageBreak(height + 20);
      
      // Add image to PDF
      pdf.addImage(imageBase64, 'JPEG', margin, yPosition, width, height);
      yPosition += height + 10;
      
      return true;
    } catch (error) {
      console.error('Error adding image to PDF:', error);
      return false;
    }
  };

  // Start with header on first page
  addHeader();
  yPosition = 35;

  // PATIENT INFORMATION SECTION
  addSectionTitle('PATIENT INFORMATION');
  
  const leftColumnX = margin;
  const rightColumnX = pageWidth / 2;
  
  addKeyValue('Patient Name:', patientInfo?.name || 'N/A', leftColumnX, 40);
  addKeyValue('Patient ID:', patientInfo?.patientId || 'N/A', leftColumnX, 40);
  addKeyValue('Case Number:', `#${patientInfo?.caseId || 'N/A'}`, leftColumnX, 40);
  
  yPosition = 35;
  
  addKeyValue('Referring Physician:', `Dr. ${patientInfo?.doctor || 'N/A'}`, rightColumnX, 50);
  addKeyValue('Report Date:', currentDate, rightColumnX, 50);
  addKeyValue('Total Tests:', completedReports.length.toString(), rightColumnX, 50);
  
  yPosition = Math.max(yPosition, 35 + (3 * 6));
  yPosition += 10;

  // Process each test
  for (const report of completedReports) {
    const reportIndex = completedReports.indexOf(report);
    
    // Add footer and new page for each test (except first one)
    if (reportIndex > 0) {
      addFooter();
      pdf.addPage();
      currentPage++;
      addHeader();
      yPosition = 35;
    }

    // TEST HEADER with background
    pdf.setFillColor(240, 240, 240);
    pdf.rect(margin, yPosition, pageWidth - (2 * margin), 15, 'F');
    pdf.setDrawColor(200, 200, 200);
    pdf.rect(margin, yPosition, pageWidth - (2 * margin), 15);
    
    // Test name
    pdf.setFontSize(12);
    pdf.setFont(undefined, 'bold');
    pdf.setTextColor(41, 128, 185);
    pdf.text(report.test_name.toUpperCase(), margin + 5, yPosition + 10);
    
    // Test info
    pdf.setFontSize(9);
    pdf.setTextColor(100, 100, 100);
    const testInfo = `Type: ${report.test_type.toUpperCase()} | Ordered: ${formatDate(report.created_at)} | Completed: ${formatDate(report.completed_at)}`;
    pdf.text(testInfo, pageWidth - margin - 5, yPosition + 10, { align: 'right' });
    
    pdf.setTextColor(0, 0, 0);
    yPosition += 25;

    // LAB PARAMETERS TABLE
    if (report.test_type === 'lab' && report.result_text?.parameters) {
      addSectionTitle('LABORATORY RESULTS', 11);
      
      // Table Header
      pdf.setFillColor(41, 128, 185);
      pdf.rect(margin, yPosition, pageWidth - (2 * margin), 8, 'F');
      
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(9);
      pdf.setFont(undefined, 'bold');
      pdf.text('PARAMETER', margin + 5, yPosition + 5);
      pdf.text('RESULT', 90, yPosition + 5);
      pdf.text('REFERENCE RANGE', 130, yPosition + 5);
      pdf.text('STATUS', 180, yPosition + 5);
      
      pdf.setTextColor(0, 0, 0);
      yPosition += 10;

      const parameters = Array.isArray(report.result_text.parameters) 
        ? report.result_text.parameters 
        : Object.entries(report.result_text.parameters).map(([name, data]) => ({ name, ...data }));

      parameters.forEach((param, paramIndex) => {
        checkPageBreak(15);
        
        // Alternate row background
        if (paramIndex % 2 === 0) {
          pdf.setFillColor(250, 250, 250);
          pdf.rect(margin, yPosition - 3, pageWidth - (2 * margin), 8, 'F');
        }

        pdf.setFontSize(9);
        pdf.setFont(undefined, 'normal');
        
        // Parameter name
        pdf.text(param.name, margin + 5, yPosition + 3);
        
        // Value with cleaned unit
        const cleanUnit = (param.unit || '').replace(/[�¼]/g, '');
        const valueText = `${param.value} ${cleanUnit}`.trim();
        pdf.text(valueText, 90, yPosition + 3);
        
        // Reference range with cleaned unit
        const rangeMin = param.reference_range?.min || '';
        const rangeMax = param.reference_range?.max || '';
        const rangeText = `${rangeMin} - ${rangeMax} ${cleanUnit}`.trim();
        pdf.text(rangeText, 130, yPosition + 3);
        
        // Status with color coding
        const status = param.status?.toUpperCase() || 'UNKNOWN';
        if (param.status === 'normal') {
          pdf.setTextColor(0, 128, 0);
        } else {
          pdf.setTextColor(220, 0, 0);
        }
        pdf.text(status, 180, yPosition + 3);
        pdf.setTextColor(0, 0, 0);
        
        yPosition += 8;
      });

      yPosition += 10;
    }

    // FINDINGS FOR NON-LAB TESTS
    if (report.test_type !== 'lab' && report.result_text?.result) {
      checkPageBreak(30);
      addSectionTitle('FINDINGS', 11);
      addWrappedText(report.result_text.result, 10, 5);
    }

    // INTERPRETATION SECTION
    if (report.result_text?.interpretation) {
      checkPageBreak(40);
      addSectionTitle('INTERPRETATION', 11);
      
      pdf.setFillColor(240, 245, 255);
      const interpretationLines = pdf.splitTextToSize(report.result_text.interpretation, pageWidth - (2 * margin) - 10);
      const interpretationHeight = Math.max(30, interpretationLines.length * 5 + 10);
      
      pdf.rect(margin, yPosition, pageWidth - (2 * margin), interpretationHeight, 'F');
      pdf.setDrawColor(200, 200, 255);
      pdf.rect(margin, yPosition, pageWidth - (2 * margin), interpretationHeight);
      
      pdf.setFontSize(10);
      interpretationLines.forEach((line, i) => {
        pdf.text(line, margin + 5, yPosition + 10 + (i * 5));
      });
      
      yPosition += interpretationHeight + 10;
    }

    // EMBED ACTUAL ATTACHED FILES IN PDF
    if (report.result_file_url) {
      checkPageBreak(50);
      addSectionTitle('ATTACHED FILES', 11);
      
      const fileName = report.result_file_url.split('/').pop();
      const fileExtension = fileName.split('.').pop().toLowerCase();
      const fullFileUrl = report.result_file_url.startsWith('http') 
        ? report.result_file_url 
        : `${API_ORIGIN}${report.result_file_url}`;
      
      // File info box
      pdf.setFillColor(255, 255, 240);
      pdf.rect(margin, yPosition, pageWidth - (2 * margin), 20, 'F');
      pdf.setDrawColor(255, 204, 0);
      pdf.rect(margin, yPosition, pageWidth - (2 * margin), 20);
      
      pdf.setFontSize(9);
      pdf.text('📎', margin + 5, yPosition + 8);
      pdf.text(`File: ${fileName}`, margin + 20, yPosition + 6);
      pdf.text(`Type: ${fileExtension.toUpperCase()}`, margin + 20, yPosition + 12);
      
      yPosition += 25;

      // Embed image files directly in PDF
      const imageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'];
      if (imageExtensions.includes(fileExtension)) {
        try {
          checkPageBreak(200);
          pdf.setFontSize(9);
          pdf.setTextColor(100, 100, 100);
          pdf.text('Image Preview:', margin, yPosition);
          pdf.setTextColor(0, 0, 0);
          yPosition += 5;
          
          const imageAdded = await addImageToPDF(fullFileUrl, 150, 150);
          if (!imageAdded) {
            pdf.setFontSize(8);
            pdf.setTextColor(150, 150, 150);
            pdf.text('Image could not be loaded for preview', margin, yPosition);
            pdf.setTextColor(0, 0, 0);
            yPosition += 10;
          }
        } catch (error) {
          console.error('Error embedding image:', error);
          pdf.setFontSize(8);
          pdf.setTextColor(150, 150, 150);
          pdf.text('Error loading image for preview', margin, yPosition);
          pdf.setTextColor(0, 0, 0);
          yPosition += 10;
        }
      } else {
        // For non-image files, show file info
        pdf.setFontSize(8);
        pdf.setTextColor(100, 100, 100);
        pdf.text(`Full file available at: ${fullFileUrl}`, margin, yPosition);
        pdf.setTextColor(0, 0, 0);
        yPosition += 10;
      }
    }

    // Add separator if not last test
    if (reportIndex < completedReports.length - 1) {
      checkPageBreak(20);
      pdf.setDrawColor(200, 200, 200);
      pdf.line(margin, yPosition, pageWidth - margin, yPosition);
      yPosition += 15;
    }
  }

  // FINAL AUTHORIZATION SECTION
  checkPageBreak(80);
  addSectionTitle('AUTHORIZATION & SIGNATURES');
  
  yPosition += 10;
  
  pdf.setFontSize(10);
  pdf.setFont(undefined, 'bold');
  pdf.text('LABORATORY TECHNOLOGIST:', margin + 10, yPosition);
  pdf.text('LABORATORY DIRECTOR:', pageWidth / 2 + 10, yPosition);
  
  yPosition += 20;
  
  pdf.setDrawColor(0, 0, 0);
  pdf.line(margin + 10, yPosition, margin + 80, yPosition);
  pdf.line(pageWidth / 2 + 10, yPosition, pageWidth / 2 + 80, yPosition);
  
  yPosition += 8;
  
  pdf.setFont(undefined, 'normal');
  pdf.setFontSize(8);
  pdf.text('Certified Laboratory Technologist', margin + 10, yPosition);
  pdf.text('MD, Pathology', pageWidth / 2 + 10, yPosition);
  
  yPosition += 5;
  pdf.text('VoiceGate Diagnostic Center', margin + 10, yPosition);
  pdf.text('VoiceGate Diagnostic Center', pageWidth / 2 + 10, yPosition);
  
  yPosition += 15;
  
  // Final disclaimer
  pdf.setFontSize(8);
  pdf.setTextColor(100, 100, 100);
  pdf.text('This is an electronically generated report. No physical signature is required.', pageWidth / 2, yPosition, { align: 'center' });
  pdf.text('Confidential Medical Document - For Authorized Use Only', pageWidth / 2, yPosition + 4, { align: 'center' });
  pdf.text('VoiceGate Diagnostic Center • Mehdipatnam, Hyderabad • Phone: (+91) 9531907093', pageWidth / 2, yPosition + 8, { align: 'center' });
  pdf.text('License: MDC-2025 • www.voicegatediagnostic.com', pageWidth / 2, yPosition + 12, { align: 'center' });

  // Add final footer
  addFooter();

  return pdf.output('blob');
};

  // Helper function to get file type
  const getFileType = (fileUrl) => {
    if (!fileUrl) return 'Unknown';
    const extension = fileUrl.split('.').pop().toLowerCase();
    const imageTypes = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'];
    const documentTypes = ['pdf', 'doc', 'docx', 'txt'];
    
    if (imageTypes.includes(extension)) return 'Image';
    if (documentTypes.includes(extension)) return 'Document';
    return 'File';
  };

  const handleGeneratePDF = async () => {
  const completedReports = reports.filter(r => r.status === 'completed');
  
  if (completedReports.length === 0) {
    toast({
      title: "No completed reports",
      description: "There are no completed reports available for printing",
      status: "warning",
      duration: 3000,
      isClosable: true,
    });
    return;
  }

  try {
    setPdfLoading(true);
    
    // Generate professional PDF WITH EMBEDDED FILES
    const pdfBlob = await generateProfessionalPDF(completedReports, patientInfo);
    
    console.log('📊 Professional PDF size:', (pdfBlob.size / 1024 / 1024).toFixed(2), 'MB');
    
    // Send PDF to backend
    const success = await sendPDFToBackend(pdfBlob);
    
    if (!success) {
      throw new Error('Failed to store PDF');
    }

  } catch (err) {
    console.error('❌ Error in handleGeneratePDF:', err);
    toast({
      title: "Error generating PDF report",
      description: err.message,
      status: "error",
      duration: 5000,
      isClosable: true,
    });
  } finally {
    setPdfLoading(false);
  }
};

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return 'green';
      case 'in-progress': return 'orange';
      case 'ordered': return 'blue';
      case 'cancelled': return 'red';
      default: return 'gray';
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'stat': return 'red';
      case 'urgent': return 'orange';
      case 'routine': return 'green';
      default: return 'gray';
    }
  };

  const getTestTypeColor = (testType) => {
    switch (testType) {
      case 'lab': return 'blue';
      case 'x-ray': return 'orange';
      case 'mri': return 'purple';
      case 'ultrasound': return 'teal';
      case 'ct-scan': return 'cyan';
      default: return 'gray';
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Calculate statistics
  const stats = {
    total: reports.length,
    completed: reports.filter(r => r.status === 'completed').length,
    pending: reports.filter(r => r.status === 'ordered' || r.status === 'in-progress').length,
    labTests: reports.filter(r => r.test_type === 'lab').length,
    imagingTests: reports.filter(r => ['x-ray', 'mri', 'ultrasound', 'ct-scan'].includes(r.test_type)).length
  };

  if (loading) {
    return (
      <Box bg="gray.50" minH="100vh">
        <Container maxW="container.xl" py={8}>
          <VStack spacing={8} align="center" justify="center" minH="50vh">
            <Spinner size="xl" color="blue.500" thickness="4px" />
            <Text fontSize="lg" color="gray.600">Loading investigation reports...</Text>
          </VStack>
        </Container>
      </Box>
    );
  }

  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');

  return (
    <Box bg="gray.50" minH="100vh">
      <Container maxW="container.xl" py={8}>
        <VStack spacing={8} align="stretch">
          {/* Header */}
          <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="md">
            <CardBody>
              <HStack justify="space-between" align="start">
                <VStack align="start" spacing={3}>
                  <HStack spacing={3}>
                    <Button
                      leftIcon={<FiArrowLeft />}
                      variant="outline"
                      size="sm"
                      onClick={() => window.close()}
                    >
                      Back
                    </Button>
                    <Box>
                      <Heading size="lg" color="gray.800">
                        Investigation Reports
                      </Heading>
                      <Text color="gray.600">
                        Complete diagnostic test results and findings
                      </Text>
                    </Box>
                  </HStack>

                  {patientInfo && (
                    <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6} mt={2}>
                      <HStack spacing={3}>
                        <Icon as={FiUser} color="blue.500" />
                        <Box>
                          <Text fontSize="sm" color="gray.600">Patient</Text>
                          <Text fontWeight="semibold" color="gray.800">{patientInfo.name}</Text>
                        </Box>
                      </HStack>
                      <HStack spacing={3}>
                        <Icon as={FiFileText} color="green.500" />
                        <Box>
                          <Text fontSize="sm" color="gray.600">Case ID</Text>
                          <Text fontWeight="semibold" color="gray.800">#{patientInfo.caseId}</Text>
                        </Box>
                      </HStack>
                      <HStack spacing={3}>
                        <Icon as={FiActivity} color="purple.500" />
                        <Box>
                          <Text fontSize="sm" color="gray.600">Referring Doctor</Text>
                          <Text fontWeight="semibold" color="gray.800">Dr. {patientInfo.doctor}</Text>
                        </Box>
                      </HStack>
                    </SimpleGrid>
                  )}
                </VStack>

                {/* PDF ACTION BUTTONS */}
                <VStack spacing={3} align="end">
                  {pdfExists ? (
                    <>
                      <HStack>
                        <Button
                          colorScheme="blue"
                          leftIcon={<FiEye />}
                          onClick={previewPDF}
                        >
                          Preview Report
                        </Button>
                        <Button
                          colorScheme="green"
                          leftIcon={<FiDownload />}
                          onClick={downloadPDF}
                          isLoading={pdfLoading}
                        >
                          Download PDF
                        </Button>
                      </HStack>
                      <Text fontSize="sm" color="green.600">
                        ✓ Professional report available
                      </Text>
                    </>
                  ) : (
                    <>
                      <Button
                        colorScheme="blue"
                        leftIcon={<FiPrinter />}
                        onClick={handleGeneratePDF}
                        isDisabled={stats.completed === 0}
                        isLoading={pdfLoading}
                      >
                        Generate & Save PDF
                      </Button>
                      <Text fontSize="sm" color="orange.600">
                        {stats.completed === 0 
                          ? 'No completed tests available' 
                          : 'Generate professional report'
                        }
                      </Text>
                    </>
                  )}
                </VStack>
              </HStack>
            </CardBody>
          </Card>

          {error && (
            <Alert status="error" borderRadius="lg">
              <AlertIcon />
              {error}
            </Alert>
          )}

          {/* Statistics */}
          <SimpleGrid columns={{ base: 2, md: 5 }} spacing={4}>
            <Stat bg={cardBg} p={4} borderRadius="lg" border="1px" borderColor={borderColor}>
              <StatLabel color="gray.600">Total Tests</StatLabel>
              <StatNumber color="blue.600">{stats.total}</StatNumber>
            </Stat>
            <Stat bg={cardBg} p={4} borderRadius="lg" border="1px" borderColor={borderColor}>
              <StatLabel color="gray.600">Completed</StatLabel>
              <StatNumber color="green.600">{stats.completed}</StatNumber>
              <StatHelpText>{stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0}%</StatHelpText>
            </Stat>
            <Stat bg={cardBg} p={4} borderRadius="lg" border="1px" borderColor={borderColor}>
              <StatLabel color="gray.600">Pending</StatLabel>
              <StatNumber color="orange.600">{stats.pending}</StatNumber>
              <StatHelpText>{stats.total > 0 ? Math.round((stats.pending / stats.total) * 100) : 0}%</StatHelpText>
            </Stat>
            <Stat bg={cardBg} p={4} borderRadius="lg" border="1px" borderColor={borderColor}>
              <StatLabel color="gray.600">Lab Tests</StatLabel>
              <StatNumber color="blue.600">{stats.labTests}</StatNumber>
            </Stat>
            <Stat bg={cardBg} p={4} borderRadius="lg" border="1px" borderColor={borderColor}>
              <StatLabel color="gray.600">Imaging</StatLabel>
              <StatNumber color="purple.600">{stats.imagingTests}</StatNumber>
            </Stat>
          </SimpleGrid>

          {/* Reports Tabs */}
          <Tabs variant="enclosed" colorScheme="blue">
            <TabList>
              <Tab>
                <HStack>
                  <FiBarChart2 />
                  <Text>All Reports ({reports.length})</Text>
                </HStack>
              </Tab>
              <Tab>
                <HStack>
                  <FiActivity />
                  <Text>Completed ({stats.completed})</Text>
                </HStack>
              </Tab>
              <Tab>
                <HStack>
                  <FiClock />
                  <Text>Pending ({stats.pending})</Text>
                </HStack>
              </Tab>
            </TabList>

            <TabPanels>
              {/* All Reports Tab */}
              <TabPanel px={0}>
                <VStack spacing={6} align="stretch">
                  {reports.map((report, index) => (
                    <ReportCard 
                      key={report.order_id} 
                      report={report} 
                      index={index}
                      bg={cardBg}
                      borderColor={borderColor}
                      onViewAttachment={viewAttachment}
                    />
                  ))}
                </VStack>
              </TabPanel>

              {/* Completed Reports Tab */}
              <TabPanel px={0}>
                <VStack spacing={6} align="stretch">
                  {reports.filter(r => r.status === 'completed').map((report, index) => (
                    <ReportCard 
                      key={report.order_id} 
                      report={report} 
                      index={index}
                      bg={cardBg}
                      borderColor={borderColor}
                      onViewAttachment={viewAttachment}
                    />
                  ))}
                </VStack>
              </TabPanel>

              {/* Pending Reports Tab */}
              <TabPanel px={0}>
                <VStack spacing={6} align="stretch">
                  {reports.filter(r => r.status !== 'completed').map((report, index) => (
                    <ReportCard 
                      key={report.order_id} 
                      report={report} 
                      index={index}
                      bg={cardBg}
                      borderColor={borderColor}
                      onViewAttachment={viewAttachment}
                    />
                  ))}
                </VStack>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </VStack>
      </Container>
    </Box>
  );
};

// ReportCard Component - WITH ATTACHMENT LINKS RESTORED
const ReportCard = ({ report, bg, borderColor, onViewAttachment }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return 'green';
      case 'in-progress': return 'orange';
      case 'ordered': return 'blue';
      case 'cancelled': return 'red';
      default: return 'gray';
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'stat': return 'red';
      case 'urgent': return 'orange';
      case 'routine': return 'green';
      default: return 'gray';
    }
  };

  const getTestTypeColor = (testType) => {
    switch (testType) {
      case 'lab': return 'blue';
      case 'x-ray': return 'orange';
      case 'mri': return 'purple';
      case 'ultrasound': return 'teal';
      case 'ct-scan': return 'cyan';
      default: return 'gray';
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const isLabTest = report.test_type === 'lab';
  const hasResults = report.status === 'completed' && report.result_text;
  const hasFile = report.result_file_url;

  return (
    <Card bg={bg} border="1px" borderColor={borderColor} shadow="sm">
      <CardBody>
        <VStack align="stretch" spacing={4}>
          {/* Report Header */}
          <HStack justify="space-between" align="start">
            <VStack align="start" spacing={2} flex={1}>
              <HStack spacing={3}>
                <Badge colorScheme={getTestTypeColor(report.test_type)} fontSize="md" px={3} py={1}>
                  {report.test_type.toUpperCase()}
                </Badge>
                <Heading size="md" color="gray.800">
                  {report.test_name}
                </Heading>
                {hasFile && (
                  <Icon as={FiPaperclip} color="green.500" />
                )}
              </HStack>
              
              <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} fontSize="sm" color="gray.600">
                <HStack>
                  <Icon as={FiCalendar} />
                  <Text>Ordered: {formatDate(report.created_at)}</Text>
                </HStack>
                {report.completed_at && (
                  <HStack>
                    <Icon as={FiClock} />
                    <Text>Completed: {formatDate(report.completed_at)}</Text>
                  </HStack>
                )}
                <HStack>
                  <Text>By: Dr. {report.doctor_name}</Text>
                </HStack>
              </SimpleGrid>
            </VStack>

            <VStack align="end" spacing={2}>
              <Badge colorScheme={getPriorityColor(report.priority)} fontSize="sm">
                {report.priority.toUpperCase()}
              </Badge>
              <Badge colorScheme={getStatusColor(report.status)} fontSize="sm">
                {report.status.replace('-', ' ').toUpperCase()}
              </Badge>
            </VStack>
          </HStack>

          {/* Action Buttons - ATTACHMENT LINKS RESTORED */}
          <HStack spacing={2}>
            <Button
              size="sm"
              colorScheme="blue"
              variant={isExpanded ? "solid" : "outline"}
              onClick={() => setIsExpanded(!isExpanded)}
            >
              {isExpanded ? 'Hide Details' : 'View Details'}
            </Button>
            
            {hasFile && (
              <>
                <Button
                  size="sm"
                  leftIcon={<FiExternalLink />}
                  colorScheme="green"
                  variant="outline"
                  onClick={() => onViewAttachment(report.result_file_url)}
                >
                  View Attachment
                </Button>
                <Button
                  size="sm"
                  leftIcon={<FiDownload />}
                  colorScheme="purple"
                  variant="outline"
                  onClick={() => {
                    const fullUrl = report.result_file_url.startsWith('http') 
                      ? report.result_file_url 
                      : `${API_ORIGIN}${report.result_file_url}`;
                    window.open(fullUrl, '_blank');
                  }}
                >
                  Download
                </Button>
              </>
            )}
          </HStack>

          {/* Expanded Details */}
          {isExpanded && hasResults && (
            <Box pt={4} borderTop="1px" borderColor={borderColor}>
              <VStack spacing={4} align="stretch">
                {/* Lab Parameters Table */}
                {isLabTest && report.result_text?.parameters && (
                  <Box>
                    <Heading size="sm" color="gray.800" mb={3}>Test Parameters</Heading>
                    <Table variant="simple" size="sm">
                      <Thead bg="gray.50">
                        <Tr>
                          <Th>Parameter</Th>
                          <Th>Value</Th>
                          <Th>Reference Range</Th>
                          <Th>Status</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {Object.entries(report.result_text.parameters).map(([paramName, paramData]) => (
                          <Tr key={paramName}>
                            <Td fontWeight="medium">{paramName}</Td>
                            <Td>
                              <HStack>
                                <Text fontSize="md" fontWeight="bold">{paramData.value}</Text>
                                <Text color="gray.500" fontSize="sm">{paramData.unit}</Text>
                              </HStack>
                            </Td>
                            <Td color="gray.600" fontSize="sm">
                              {paramData.reference_range?.min} - {paramData.reference_range?.max} {paramData.unit}
                            </Td>
                            <Td>
                              <Badge 
                                colorScheme={paramData.status === 'normal' ? 'green' : 'red'}
                                variant="subtle"
                              >
                                {paramData.status?.toUpperCase()}
                              </Badge>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>
                )}

                {/* Interpretation */}
                {report.result_text?.interpretation && (
                  <Box>
                    <Heading size="sm" color="gray.800" mb={2}>Interpretation & Comments</Heading>
                    <Card bg="blue.50" border="1px" borderColor="blue.200">
                      <CardBody>
                        <Text color="gray.800" whiteSpace="pre-wrap">
                          {report.result_text.interpretation}
                        </Text>
                      </CardBody>
                    </Card>
                  </Box>
                )}

                {/* Non-lab test results */}
                {!isLabTest && report.result_text?.result && (
                  <Box>
                    <Heading size="sm" color="gray.800" mb={2}>Findings</Heading>
                    <Card bg="green.50" border="1px" borderColor="green.200">
                      <CardBody>
                        <Text color="gray.800" whiteSpace="pre-wrap">
                          {report.result_text.result}
                        </Text>
                      </CardBody>
                    </Card>
                  </Box>
                )}

                {/* Attached Files */}
                {hasFile && (
                  <Box>
                    <Heading size="sm" color="gray.800" mb={2}>Attached Files</Heading>
                    <Card bg="purple.50" border="1px" borderColor="purple.200">
                      <CardBody>
                        <HStack spacing={3}>
                          <Icon as={FiPaperclip} color="purple.500" />
                          <VStack align="start" spacing={1}>
                            <Text fontWeight="medium">File: {report.result_file_url.split('/').pop()}</Text>
                            <HStack spacing={2}>
                              <Button
                                size="xs"
                                colorScheme="purple"
                                variant="outline"
                                leftIcon={<FiExternalLink />}
                                onClick={() => onViewAttachment(report.result_file_url)}
                              >
                                View Attachment
                              </Button>
                              <Button
                                size="xs"
                                colorScheme="green"
                                variant="outline"
                                leftIcon={<FiDownload />}
                                onClick={() => {
                                  const fullUrl = report.result_file_url.startsWith('http') 
                                    ? report.result_file_url 
                                    : `${API_ORIGIN}${report.result_file_url}`;
                                  window.open(fullUrl, '_blank');
                                }}
                              >
                                Download
                              </Button>
                            </HStack>
                          </VStack>
                        </HStack>
                      </CardBody>
                    </Card>
                  </Box>
                )}
              </VStack>
            </Box>
          )}

          {/* No Results Message */}
          {isExpanded && !hasResults && (
            <Box pt={4} borderTop="1px" borderColor={borderColor}>
              <VStack spacing={3} py={4}>
                <FiFileText size={32} color="#A0AEC0" />
                <Text color="gray.600" fontSize="lg">
                  {report.status === 'ordered' ? 'Test is pending completion' : 'No results available'}
                </Text>
                <Text color="gray.500" textAlign="center">
                  {report.status === 'ordered' 
                    ? 'This test has been ordered and is awaiting completion by the laboratory.'
                    : 'Results will be available once the test is completed.'
                  }
                </Text>
              </VStack>
            </Box>
          )}
        </VStack>
      </CardBody>
    </Card>
  );
};

export default InvestigationReportsPage;