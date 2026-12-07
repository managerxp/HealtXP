import React, { useState, useEffect, useMemo } from 'react';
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
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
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
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  IconButton,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  useColorModeValue,
  Tag,
  TagLabel,
  TagRightIcon,
  Collapse,
  Progress,
  Input,
  Textarea,
  FormControl,
  FormLabel,
  Switch,
  Grid,
  GridItem,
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
  EditIcon,
  SearchIcon,
  ArrowLeftIcon,
  ArrowRightIcon
} from '@chakra-ui/icons';
import { BiQr } from "react-icons/bi";
import { AiFillPrinter, AiFillDashboard, AiFillSave, AiFillEye } from "react-icons/ai";
import { FaUser, FaFlask, FaFileMedical, FaChartLine, FaFilePdf, FaRegEye, FaStethoscope } from "react-icons/fa";
import { MdHealthAndSafety, MdDescription, MdPictureAsPdf, MdPreview, MdLocalHospital, MdAssignment } from "react-icons/md";
import { IoIosDocument } from "react-icons/io";
import { format } from 'date-fns';
import jsPDF from 'jspdf';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import .meta.env.VITE_API_URL;

const RadioReportGenerationPage = () => {
  const [labResults, setLabResults] = useState([]);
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
    includeHeader: true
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
      
      // Fetch ALL radiology results
      const resultsResponse = await fetch(`${BaseUrl}/investigations/radio/completed`);
      const resultsData = await resultsResponse.json();
      
      // Fetch all existing reports
      const reportsResponse = await fetch(`${BaseUrl}/lab-reports/all`);
      const reportsData = await reportsResponse.json();
      
      if (resultsData.success) {
        const results = resultsData.data;
        setLabResults(results);
        
        // Create a map of order_id to report for quick lookup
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
        
        // Check individual result PDFs and attachments
        results.forEach(result => {
          checkPDFExists(result.order_id);
          fetchAttachments(result.order_id);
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

  const checkPDFExists = async (orderId) => {
    try {
      const response = await fetch(`${BaseUrl}/lab-reports/display-pdf/${orderId}`);
      if (response.ok) {
        setPdfExists(prev => ({ ...prev, [orderId]: true }));
        setPdfUrls(prev => ({ ...prev, [orderId]: `${BaseUrl}/lab-reports/display-pdf/${orderId}` }));
      } else {
        setPdfExists(prev => ({ ...prev, [orderId]: false }));
      }
    } catch (err) {
      setPdfExists(prev => ({ ...prev, [orderId]: false }));
    }
  };

  const fetchAttachments = async (orderId) => {
    try {
      const response = await fetch(`${BaseUrl}/investigations/attachments/${orderId}`);
      if (response.ok) {
        const data = await response.json();
        setAttachments(prev => ({ ...prev, [orderId]: data.data || [] }));
      }
    } catch (err) {
      console.error('Error fetching attachments:', err);
    }
  };

  const handleGenerateReportPopup = (result) => {
    setSelectedResult(result);
    setReportData({
      reportTitle: `${result.test_name} Report`,
      additionalNotes: result.result_text?.notes || '',
      includeHeader: true
    });
    setShowGenerateReportPopup(true);
  };

  const handleShowExistingReport = (orderId) => {
    const report = existingReports[orderId];
    if (report && report.report_file_url) {
      window.open(`http://localhost:6100${report.report_file_url}`, '_blank');
    }
  };

  // Check if report exists for an order
  const hasExistingReport = (orderId) => {
    if (!orderId) return false;
    return (existingReports[orderId] !== undefined && existingReports[orderId] !== null) ||
           (existingReports[String(orderId)] !== undefined && existingReports[String(orderId)] !== null) ||
           (existingReports[Number(orderId)] !== undefined && existingReports[Number(orderId)] !== null);
  };

  // Get the existing report data
  const getExistingReport = (orderId) => {
    if (!orderId) return null;
    return existingReports[orderId] || existingReports[String(orderId)] || existingReports[Number(orderId)] || null;
  };

  // Search and Filter Functions
  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1);
  };

  const clearSearch = () => {
    setSearchTerm('');
    setCurrentPage(1);
  };

  // Filter results based on search term
  const filteredResults = useMemo(() => {
    if (!searchTerm.trim()) return labResults;

    const term = searchTerm.toLowerCase();
    return labResults.filter(result => {
      return (
        (result.test_name?.toLowerCase().includes(term)) ||
        (result.patient_name?.toLowerCase().includes(term)) ||
        (result.order_id?.toString().includes(term)) ||
        (result.patient_id?.toString().includes(term))
      );
    });
  }, [labResults, searchTerm]);

  // Pagination logic - 5 cards per page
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

  const getImageBase64 = async (imageUrl) => {
    try {
      console.log('Fetching image from:', imageUrl);
      const response = await fetch(imageUrl, {
        mode: 'cors',
        credentials: 'include'
      });
      
      if (!response.ok) {
        console.error('Failed to fetch image:', response.status, response.statusText);
        return null;
      }
      
      const blob = await response.blob();
      console.log('Image blob loaded:', blob.size, 'bytes, type:', blob.type);
      
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          console.log('Image converted to base64');
          resolve(reader.result);
        };
        reader.onerror = () => {
          console.error('FileReader error');
          reject(null);
        };
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      console.error('Error loading image:', error);
      return null;
    }
  };

  const addImageToPDF = async (pdf, imageUrl, x, y, maxWidth, maxHeight) => {
    try {
      console.log('Adding image to PDF:', imageUrl);
      const imageBase64 = await getImageBase64(imageUrl);
      if (!imageBase64) {
        console.error('Failed to get image base64');
        return { success: false, height: 0 };
      }

      // Determine image format from base64 string
      let format = 'JPEG';
      if (imageBase64.includes('data:image/png')) {
        format = 'PNG';
      } else if (imageBase64.includes('data:image/jpeg') || imageBase64.includes('data:image/jpg')) {
        format = 'JPEG';
      } else if (imageBase64.includes('data:image/gif')) {
        format = 'GIF';
      }
      
      console.log('Image format detected:', format);

      const img = document.createElement('img');
      img.crossOrigin = 'anonymous';
      img.src = imageBase64;
      
      await new Promise((resolve, reject) => {
        img.onload = () => {
          console.log('Image loaded successfully, dimensions:', img.width, 'x', img.height);
          resolve();
        };
        img.onerror = (error) => {
          console.error('Image failed to load:', error);
          reject(error);
        };
      });

      let width = img.width;
      let height = img.height;

      // Convert pixels to mm (rough estimation: 96 DPI)
      const pixelsToMm = 0.264583;
      width = width * pixelsToMm;
      height = height * pixelsToMm;

      console.log('Original dimensions in mm:', width, 'x', height);

      // Scale to fit within maxWidth and maxHeight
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

      console.log('Scaled dimensions in mm:', width, 'x', height);
      console.log('Adding image at position:', x, y);

      pdf.addImage(imageBase64, format, x, y, width, height);
      console.log('Image added successfully to PDF');
      return { success: true, height: height + 10 };
    } catch (error) {
      console.error('Error adding image to PDF:', error);
      return { success: false, height: 0 };
    }
  };

  const generateProfessionalPDF = async (result, options) => {
    return new Promise(async (resolve, reject) => {
      try {
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = pdf.internal.pageSize.width;
        const pageHeight = pdf.internal.pageSize.height;
        const margin = 20;
        let yPosition = margin;
        let currentPage = 1;
        let totalPages = 1;

        const currentDate = new Date().toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });

        const currentTime = new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit'
        });

        const checkPageBreak = (spaceNeeded = 20) => {
          if (yPosition > pageHeight - spaceNeeded) {
            addFooter();
            pdf.addPage();
            currentPage++;
            totalPages++;
            addHeader();
            yPosition = 40;
            return true;
          }
          return false;
        };

        const addHeader = () => {
          if (!options.includeHeader) return;
          
          pdf.setFillColor(41, 128, 185);
          pdf.rect(0, 0, pageWidth, 25, 'F');
          
          pdf.setTextColor(255, 255, 255);
          pdf.setFontSize(16);
          pdf.setFont('helvetica', 'bold');
          pdf.text('VOICEGATE DIAGNOSTIC CENTER', pageWidth / 2, 12, { align: 'center' });
          
          pdf.setFontSize(10);
          pdf.setFont('helvetica', 'normal');
          pdf.text('Department of Radiology', pageWidth / 2, 18, { align: 'center' });
          pdf.text('Accredited by NABL & ISO 15189:2012', pageWidth / 2, 22, { align: 'center' });
          
          pdf.setTextColor(0, 0, 0);
        };

        const addFooter = () => {
          const footerY = pageHeight - 15;
          
          pdf.setDrawColor(200, 200, 200);
          pdf.line(margin, footerY - 5, pageWidth - margin, footerY - 5);
          
          pdf.setFontSize(8);
          pdf.setTextColor(100, 100, 100);
          pdf.text(`Page ${currentPage} of ${totalPages}`, pageWidth / 2, footerY, { align: 'center' });
          pdf.text(`Report ID: ${result.order_id} | Generated on ${currentDate} at ${currentTime}`, pageWidth / 2, footerY + 4, { align: 'center' });
          pdf.text('Confidential Medical Document - For Authorized Use Only', pageWidth / 2, footerY + 8, { align: 'center' });
          pdf.setTextColor(0, 0, 0);
        };

        const addSectionTitle = (title, fontSize = 14) => {
          checkPageBreak(30);
          
          pdf.setFontSize(fontSize);
          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(41, 128, 185);
          pdf.text(title, margin, yPosition);
          
          pdf.setDrawColor(41, 128, 185);
          pdf.line(margin, yPosition + 2, margin + pdf.getTextWidth(title), yPosition + 2);
          
          pdf.setTextColor(0, 0, 0);
          yPosition += 20;
        };

        // Start PDF Generation
        addHeader();
        yPosition = 35;

        // Report Title
        pdf.setFontSize(18);
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(41, 128, 185);
        pdf.text(result.test_name + ' Report', pageWidth / 2, yPosition, { align: 'center' });
        pdf.setTextColor(0, 0, 0);
        yPosition += 20;

        // PATIENT INFORMATION SECTION
        addSectionTitle('PATIENT INFORMATION');
        
        const columnWidth = (pageWidth - (2 * margin) - 20) / 2;
        let leftColumnY = yPosition;
        let rightColumnY = yPosition;
        
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'bold');
        pdf.text('Patient Name:', margin, leftColumnY);
        pdf.setFont('helvetica', 'normal');
        pdf.text(result.patient_name || 'N/A', margin + 35, leftColumnY);
        leftColumnY += 7;

        pdf.setFont('helvetica', 'bold');
        pdf.text('Patient ID:', margin, leftColumnY);
        pdf.setFont('helvetica', 'normal');
        pdf.text(`#${result.patient_id || 'N/A'}`, margin + 35, leftColumnY);
        leftColumnY += 7;

        pdf.setFont('helvetica', 'bold');
        pdf.text('Case Sheet:', margin, leftColumnY);
        pdf.setFont('helvetica', 'normal');
        pdf.text(`#${result.casesheet_id || 'N/A'}`, margin + 35, leftColumnY);
        leftColumnY += 7;

        pdf.setFont('helvetica', 'bold');
        pdf.text('Test Date:', margin, leftColumnY);
        pdf.setFont('helvetica', 'normal');
        pdf.text(formatDate(result.completed_at), margin + 35, leftColumnY);
        leftColumnY += 7;

        const rightColumnX = margin + columnWidth + 20;
        rightColumnY += 15;
        
        pdf.setFont('helvetica', 'bold');
        pdf.text('Test Name:', rightColumnX, rightColumnY);
        pdf.setFont('helvetica', 'normal');
        pdf.text(result.test_name || 'N/A', rightColumnX + 35, rightColumnY);
        rightColumnY += 7;

        pdf.setFont('helvetica', 'bold');
        pdf.text('Test Type:', rightColumnX, rightColumnY);
        pdf.setFont('helvetica', 'normal');
        pdf.text(result.test_type || 'N/A', rightColumnX + 35, rightColumnY);
        rightColumnY += 7;

        pdf.setFont('helvetica', 'bold');
        pdf.text('Order ID:', rightColumnX, rightColumnY);
        pdf.setFont('helvetica', 'normal');
        pdf.text(`#${result.order_id || 'N/A'}`, rightColumnX + 35, rightColumnY);
        rightColumnY += 7;

        pdf.setFont('helvetica', 'bold');
        pdf.text('Ordered By:', rightColumnX, rightColumnY);
        pdf.setFont('helvetica', 'normal');
        pdf.text(`Dr. ${result.doctor_name || 'N/A'}`, rightColumnX + 35, rightColumnY);
        rightColumnY += 7;

        yPosition = Math.max(leftColumnY, rightColumnY) + 15;

        // TEST RESULT SECTION
        checkPageBreak(50);
        addSectionTitle('TEST RESULTS');

        // Result Text
        if (result.result_text && result.result_text.result) {
          checkPageBreak(30);
          pdf.setFontSize(11);
          pdf.setFont('helvetica', 'normal');
          
          const resultText = `Findings: ${result.result_text.result}`;
          const resultLines = pdf.splitTextToSize(resultText, pageWidth - (2 * margin));
          
          pdf.setFillColor(245, 245, 245);
          const resultHeight = Math.max(25, resultLines.length * 5 + 10);
          pdf.rect(margin, yPosition, pageWidth - (2 * margin), resultHeight, 'F');
          
          let resultY = yPosition + 10;
          resultLines.forEach(line => {
            pdf.text(line, margin + 5, resultY);
            resultY += 5;
          });
          
          yPosition += resultHeight + 15;
        }

        // ADD IMAGES FROM ATTACHMENTS
        const resultAttachments = attachments[result.order_id] || [];
        const imageAttachments = resultAttachments.filter(attachment => {
          const fileUrl = attachment.file_path || attachment.file_url;
          if (!fileUrl) return false;
          const extension = fileUrl.split('.').pop().toLowerCase();
          const imageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'];
          return imageExtensions.includes(extension);
        });

        if (imageAttachments.length > 0) {
          checkPageBreak(50);
          addSectionTitle('RADIOLOGY IMAGES');
          
          for (const attachment of imageAttachments) {
            checkPageBreak(30);
            
            const fileUrl = attachment.file_path || attachment.file_url;
            const fullFileUrl = fileUrl?.startsWith('http') 
              ? fileUrl 
              : `http://localhost:6100${fileUrl}`;
            
            const fileName = attachment.file_name || fileUrl?.split('/').pop() || 'Unknown';
            
            // Add image caption
            pdf.setFontSize(9);
            pdf.setFont('helvetica', 'bold');
            pdf.text(`Image: ${fileName}`, margin, yPosition);
            yPosition += 5;
            
            // Add the image
            try {
              checkPageBreak(200);
              
              const imageAdded = await addImageToPDF(pdf, fullFileUrl, margin, yPosition, 150, 150);
              if (imageAdded.success) {
                yPosition += imageAdded.height;
              } else {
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
            
            yPosition += 15;
          }
        }

        // Add result file URL image if it exists
        if (result.result_file_url) {
          checkPageBreak(50);
          addSectionTitle('RESULT IMAGE');
          
          const fullResultFileUrl = result.result_file_url.startsWith('http') 
            ? result.result_file_url 
            : `http://localhost:6100${result.result_file_url}`;
          
          // Add image
          try {
            checkPageBreak(200);
            
            const imageAdded = await addImageToPDF(pdf, fullResultFileUrl, margin, yPosition, 150, 150);
            if (imageAdded.success) {
              yPosition += imageAdded.height;
            }
          } catch (error) {
            console.error('Error embedding result image:', error);
            pdf.setFontSize(8);
            pdf.setTextColor(150, 150, 150);
            pdf.text('Result image could not be loaded', margin, yPosition);
            pdf.setTextColor(0, 0, 0);
            yPosition += 10;
          }
          
          yPosition += 15;
        }

        // Add final disclaimer
        pdf.setDrawColor(200, 200, 200);
        pdf.line(margin, yPosition, pageWidth - margin, yPosition);
        yPosition += 10;

        pdf.setFontSize(8);
        pdf.setTextColor(100, 100, 100);
        
        const disclaimerLines = [
          'IMPORTANT NOTICE:',
          '1. This radiology report is intended for use by qualified medical professionals only.',
          '2. Results should be interpreted in conjunction with clinical findings.',
          '3. VoiceGate Diagnostic Center is accredited by NABL (ISO 15189:2012).',
          '4. For any queries regarding this report, contact: (+91) 9531907093',
          '5. Report generated electronically on ' + currentDate + ' at ' + currentTime,
          '6. This document is valid only with the laboratory seal and signature.',
          '',
          'VoiceGate Diagnostic Center • Mehdipatnam, Hyderabad • Phone: (+91) 9531907093',
          'License: MDC-2025 • www.voicegatediagnostic.com'
        ];

        disclaimerLines.forEach(line => {
          checkPageBreak(7);
          pdf.text(line, margin, yPosition);
          yPosition += 4;
        });

        addFooter();

        const pdfBlob = pdf.output('blob');
        resolve(pdfBlob);
      } catch (error) {
        console.error('Error generating PDF:', error);
        reject(error);
      }
    });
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
      
      const success = await sendPDFToBackend(generatedPDFBlob, selectedResult.order_id, selectedResult.casesheet_id);
      
      if (success) {
        toast({
          title: "Report Saved Successfully",
          description: "Radiology report has been saved to database",
          status: "success",
          duration: 4000,
          isClosable: true,
          position: 'top-right',
        });
        
        setShowPreviewPopup(false);
        checkPDFExists(selectedResult.order_id);
        // Refresh the existing reports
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

  const sendPDFToBackend = async (pdfBlob, orderId, casesheetId) => {
    try {
      const token = localStorage.getItem('token');
      
      if (!token) {
        throw new Error('No authentication token found');
      }

      const formData = new FormData();
      
      formData.append('pdfFile', pdfBlob, `radiology-report-${orderId}-${Date.now()}.pdf`);
      formData.append('generated_by', user?.employeeId || employeeId || 'system');
      formData.append('order_id', orderId);
      formData.append('casesheet_id', casesheetId);

      const response = await fetch(`http://localhost:6100/api/lab-reports/store-pdf/${orderId}`, {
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
      link.download = `radiology-report-preview-${selectedResult.order_id}.pdf`;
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

  const toggleExpand = (orderId) => {
    setExpandedResultId(expandedResultId === orderId ? null : orderId);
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
          <Text color="gray.600">Loading radiology reports...</Text>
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
      <Container maxW="container.xl" py={8}>
        <VStack spacing={4} align="stretch" mb={8}>
          <Flex align="center" gap={4}>
            <AiFillDashboard size={32} color="#3182CE" />
            <Box>
              <Heading color="gray.800" size="xl">Radiology Reports Dashboard</Heading>
              <Text color="gray.600" mt={2}>
                Generate professional radiology reports with embedded images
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
                    placeholder="Search by patient name, test name, or order ID..."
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
                  Search across patient names, test names, and order IDs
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
                    <MdLocalHospital /> Radiology Reports
                  </Flex>
                </Heading>
                <Flex align="center" gap={3}>
                  <Tag colorScheme="blue" size="lg">
                    <TagLabel>Page {currentPage} of {totalPages}</TagLabel>
                  </Tag>
                  <Badge colorScheme="green" fontSize="md" px={3} py={1} cursor="pointer">
                    {Object.keys(existingReports).filter(k => !isNaN(k)).length} Reports Generated
                  </Badge>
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
                      {searchTerm ? `No results matching "${searchTerm}"` : "No radiology results available"}
                    </Text>
                  </Box>
                </Alert>
              ) : (
                <>
                  <VStack spacing={4} align="stretch">
                    {currentResults.map((result) => {
                      const isExpanded = expandedResultId === result.order_id;
                      const hasPDF = pdfExists[result.order_id];
                      const resultAttachments = attachments[result.order_id] || [];
                      const hasAttachments = resultAttachments.length > 0;
                      const hasReport = hasExistingReport(result.order_id);
                      const reportData = getExistingReport(result.order_id);
                      
                      return (
                        <Card 
                          key={result.order_id}
                          borderWidth="2px"
                          borderColor={isExpanded ? hoverBorderColor : borderColor}
                          bg={cardBg}
                          shadow={isExpanded ? "md" : "sm"}
                          _hover={{ 
                            shadow: 'md', 
                            borderColor: hoverBorderColor,
                            transform: 'translateY(-2px)'
                          }}
                          transition="all 0.3s"
                        >
                          <CardBody p={4}>
                            <VStack align="stretch" spacing={4}>
                              <Flex justify="space-between" align="center">
                                <Flex align="center" gap={3}>
                                  <Icon as={MdLocalHospital} color="blue.500" boxSize={5} />
                                  <Box>
                                    <Heading size="md" color="gray.800">
                                      {result.test_name}
                                    </Heading>
                                    <Text color="gray.600" fontSize="sm" mt={1}>
                                      <Flex align="center" gap={2}>
                                        <FaUser size={12} />
                                        {result.patient_name}
                                        <Text as="span" mx={2}>•</Text>
                                        <CalendarIcon />
                                        {formatDate(result.completed_at)}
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
                                  
                                  {result.result_file_url && (
                                    <Badge colorScheme="blue" fontSize="xs">
                                      <Flex align="center" gap={1}>
                                        <AttachmentIcon />
                                        Result Image
                                      </Flex>
                                    </Badge>
                                  )}
                                  
                                  <Badge 
                                    colorScheme={result.priority === 'urgent' ? 'red' : 'blue'}
                                    fontSize="sm"
                                    px={3}
                                    py={1}
                                    borderRadius="full"
                                  >
                                    {result.priority}
                                  </Badge>
                                  
                                  <IconButton
                                    size="sm"
                                    variant="ghost"
                                    icon={isExpanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
                                    onClick={() => toggleExpand(result.order_id)}
                                    aria-label={isExpanded ? "Collapse" : "Expand"}
                                  />
                                </Flex>
                              </Flex>

                              <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
                                <Stat p={3} bg="gray.50" borderRadius="md">
                                  <StatLabel fontSize="xs" color="gray.600">Test Type</StatLabel>
                                  <StatNumber fontSize="lg">
                                    {result.test_type}
                                  </StatNumber>
                                </Stat>
                                
                                <Stat p={3} bg="gray.50" borderRadius="md">
                                  <StatLabel fontSize="xs" color="gray.600">Doctor</StatLabel>
                                  <StatNumber fontSize="lg">
                                    {result.doctor_name}
                                  </StatNumber>
                                </Stat>
                                
                                <Stat p={3} bg="gray.50" borderRadius="md">
                                  <StatLabel fontSize="xs" color="gray.600">Priority</StatLabel>
                                  <StatNumber fontSize="lg" color={result.priority === 'urgent' ? 'red.500' : 'blue.500'}>
                                    {result.priority}
                                  </StatNumber>
                                </Stat>
                                
                                <Stat p={3} bg="gray.50" borderRadius="md">
                                  <StatLabel fontSize="xs" color="gray.600">Order ID</StatLabel>
                                  <StatNumber fontSize="lg">#{result.order_id}</StatNumber>
                                </Stat>
                              </SimpleGrid>

                              {hasReport && reportData && (
                                <Alert status="success" borderRadius="md">
                                  <AlertIcon />
                                  <Box flex="1">
                                    <Text fontWeight="bold">Report Already Generated</Text>
                                    <Text fontSize="sm">
                                      Report ID: #{reportData.report_id} • Generated on {formatDate(reportData.reported_at)} by Technician #{reportData.generated_by}
                                    </Text>
                                  </Box>
                                  <Button
                                    size="sm"
                                    colorScheme="green"
                                    onClick={() => handleShowExistingReport(result.order_id)}
                                    leftIcon={<ExternalLinkIcon />}
                                  >
                                    View Report
                                  </Button>
                                </Alert>
                              )}

                              {isExpanded && (
                                <>
                                  {/* Test Result Details */}
                                  <Box mt={2}>
                                    <Text fontSize="sm" fontWeight="semibold" mb={2} color="gray.700">
                                      Test Details:
                                    </Text>
                                    <Card variant="outline" p={3}>
                                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2}>
                                        <Box>
                                          <Text fontSize="xs" color="gray.600">Test Type:</Text>
                                          <Text fontSize="sm">{result.test_type}</Text>
                                        </Box>
                                        <Box>
                                          <Text fontSize="xs" color="gray.600">Priority:</Text>
                                          <Text fontSize="sm">{result.priority}</Text>
                                        </Box>
                                        <Box>
                                          <Text fontSize="xs" color="gray.600">Status:</Text>
                                          <Badge colorScheme="green">{result.status}</Badge>
                                        </Box>
                                        <Box>
                                          <Text fontSize="xs" color="gray.600">Completed At:</Text>
                                          <Text fontSize="sm">{formatDate(result.completed_at)}</Text>
                                        </Box>
                                      </SimpleGrid>
                                    </Card>
                                  </Box>

                                  {/* Result Text */}
                                  {result.result_text && (
                                    <Box mt={2}>
                                      <Text fontSize="sm" fontWeight="semibold" mb={2} color="gray.700">
                                        Results:
                                      </Text>
                                      <Card variant="outline" p={3} bg="blue.50">
                                        {result.result_text.result && (
                                          <Box mb={3}>
                                            <Text fontSize="xs" color="gray.600">Findings:</Text>
                                            <Text fontSize="sm">{result.result_text.result}</Text>
                                          </Box>
                                        )}
                                        {result.result_text.interpretation && (
                                          <Box>
                                            <Text fontSize="xs" color="gray.600">Interpretation:</Text>
                                            <Text fontSize="sm" fontStyle="italic">{result.result_text.interpretation}</Text>
                                          </Box>
                                        )}
                                      </Card>
                                    </Box>
                                  )}

                                  {/* Result Image */}
                                  {result.result_file_url && (
                                    <Box mt={2}>
                                      <Text fontSize="sm" fontWeight="semibold" mb={2} color="gray.700">
                                        Result Image:
                                      </Text>
                                      <Card variant="outline" p={3}>
                                        <Image 
                                          src={`http://localhost:6100${result.result_file_url}`}
                                          alt="Result"
                                          maxH="200px"
                                          objectFit="contain"
                                          borderRadius="md"
                                        />
                                        <Button
                                          size="xs"
                                          mt={2}
                                          leftIcon={<ExternalLinkIcon />}
                                          onClick={() => window.open(`http://localhost:6100${result.result_file_url}`, '_blank')}
                                        >
                                          View Full Image
                                        </Button>
                                      </Card>
                                    </Box>
                                  )}

                                  {/* Attachments */}
                                  {hasAttachments && (
                                    <Box mt={2}>
                                      <Text fontSize="sm" fontWeight="semibold" mb={2} color="gray.700">
                                        Attached Files:
                                      </Text>
                                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2}>
                                        {resultAttachments.map((attachment, index) => {
                                          const fileUrl = attachment.file_path || attachment.file_url;
                                          const fullFileUrl = fileUrl?.startsWith('http') 
                                            ? fileUrl 
                                            : `http://localhost:6100${fileUrl}`;
                                          const fileName = attachment.file_name || fileUrl?.split('/').pop() || 'File';
                                          const fileType = getFileType(fileUrl);
                                          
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
                                                    onClick={() => window.open(fullFileUrl, '_blank')}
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
                                    onClick={() => handleShowExistingReport(result.order_id)}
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
                                      onClick={() => window.open(pdfUrls[result.order_id], '_blank')}
                                    >
                                      Preview PDF
                                    </Button>
                                    <Button
                                      size="sm"
                                      colorScheme="purple"
                                      leftIcon={<DownloadIcon />}
                                      variant="outline"
                                      onClick={() => {
                                        const url = pdfUrls[result.order_id];
                                        const link = document.createElement('a');
                                        link.href = url;
                                        link.download = `radiology-report-${result.order_id}.pdf`;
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

                  {/* Pagination Controls */}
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
                <Heading size="md" color="green.700">Generate Radiology Report</Heading>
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

              <FormControl>
                <FormLabel>Additional Notes</FormLabel>
                <Textarea
                  value={reportData.additionalNotes}
                  onChange={(e) => setReportData({...reportData, additionalNotes: e.target.value})}
                  placeholder="Enter any additional notes or remarks for the report"
                  rows={3}
                />
              </FormControl>

              <FormControl display="flex" alignItems="center">
                <Switch
                  id="include-header"
                  isChecked={reportData.includeHeader}
                  onChange={(e) => setReportData({...reportData, includeHeader: e.target.checked})}
                  colorScheme="blue"
                />
                <FormLabel htmlFor="include-header" mb="0" ml={3}>
                  Include Professional Header
                </FormLabel>
              </FormControl>

              {selectedResult && attachments[selectedResult.order_id] && attachments[selectedResult.order_id].length > 0 && (
                <Card bg="purple.50" borderColor="purple.200">
                  <CardBody>
                    <Text fontSize="sm" fontWeight="semibold" color="purple.700" mb={2}>
                      📎 Images to be embedded in PDF:
                    </Text>
                    <VStack align="start" spacing={1}>
                      {attachments[selectedResult.order_id]
                        .filter(attachment => {
                          const fileUrl = attachment.file_path || attachment.file_url;
                          const extension = fileUrl?.split('.').pop().toLowerCase();
                          const imageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'];
                          return imageExtensions.includes(extension);
                        })
                        .map((attachment, idx) => {
                          const fileName = attachment.file_name || attachment.file_path?.split('/').pop() || 'Image';
                          return (
                            <Text key={idx} fontSize="xs" color="purple.600">
                              • {fileName} (Image)
                            </Text>
                          );
                        })}
                    </VStack>
                  </CardBody>
                </Card>
              )}

              {selectedResult && selectedResult.result_file_url && (
                <Card bg="blue.50" borderColor="blue.200">
                  <CardBody>
                    <Text fontSize="sm" fontWeight="semibold" color="blue.700" mb={2}>
                      📸 Result Image:
                    </Text>
                    <Flex align="center" gap={3}>
                      <Image 
                        src={`http://localhost:6100${selectedResult.result_file_url}`}
                        alt="Result"
                        boxSize="60px"
                        objectFit="cover"
                        borderRadius="md"
                        border="1px"
                        borderColor="gray.300"
                      />
                      <Box>
                        <Text fontSize="sm">
                          Result image will be embedded in the report
                        </Text>
                        <Text fontSize="xs" color="gray.600">
                          From: {selectedResult.result_file_url.split('/').pop()}
                        </Text>
                      </Box>
                    </Flex>
                  </CardBody>
                </Card>
              )}

              <Card bg="gray.50" borderColor="gray.200">
                <CardBody>
                  <Text fontSize="sm" color="gray.700">
                    <strong>Report Preview:</strong> This will generate a professional radiology report with:
                  </Text>
                  <VStack align="start" spacing={1} mt={2}>
                    <Text fontSize="sm">✓ Patient information section</Text>
                    <Text fontSize="sm">✓ Test results and interpretation</Text>
                    <Text fontSize="sm">✓ Embedded result image</Text>
                    {selectedResult && attachments[selectedResult.order_id] && 
                     attachments[selectedResult.order_id].filter(a => {
                       const ext = (a.file_path || a.file_url)?.split('.').pop().toLowerCase();
                       return ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext);
                     }).length > 0 && <Text fontSize="sm">✓ Additional attached images</Text>}

                    <Text fontSize="sm">✓ Professional header and footer</Text>
                    <Text fontSize="sm">✓ Important disclaimers and notes</Text>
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
                  Review the generated radiology report before saving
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

export default RadioReportGenerationPage;