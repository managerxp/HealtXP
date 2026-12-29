import { API_ORIGIN } from '../../utils/apiOrigin';
import "../OPD/outpatient.css";
import React, { useState, useEffect, useRef } from 'react';
import {
  Box, Container, VStack, HStack, Heading, Text, Button, Badge,
  Spinner, Icon, Flex, useToast, SimpleGrid, Divider,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, ModalCloseButton, useDisclosure,
  Table, Thead, Tbody, Tr, Th, Td, TableContainer, Input, InputGroup,
  InputLeftElement, InputRightElement, Image, Grid, GridItem,
  IconButton, Tooltip
} from '@chakra-ui/react';
import axios from 'axios';
import {
  FiSearch, FiCheckCircle, FiFileText, FiEye, FiPrinter, FiDownload, FiX
} from 'react-icons/fi';
import { FaFlask } from 'react-icons/fa';
import { Scan } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useReactToPrint } from 'react-to-print';
import QRCodeScanner from '../../components/QRCodeScanner'
import DocumentPrintModal from '../Customization/DocumentPrintModal';

const BaseUrl = import.meta.env.VITE_API_URL;
const UploadBaseUrl = (BaseUrl || `${API_ORIGIN}/api`).replace(/\/api\/?$/, '');

// Helper functions for flat badge colors
const getStatusColors = (resultStatus) => {
  if (resultStatus === 'normal') return { bg: '#f0fdf4', color: '#166534' };
  if (resultStatus === 'abnormal') return { bg: '#fef2f2', color: '#B91C1C' };
  return { bg: '#f5f7fa', color: '#5f6b7a' };
};

const LabVerifiedInterpretationsPage = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const [interpretations, setInterpretations] = useState([]);
  const [filteredInterpretations, setFilteredInterpretations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedInterpretation, setSelectedInterpretation] = useState(null);
  const [savedFiles, setSavedFiles] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [totalPages, setTotalPages] = useState(1);
  const [imageLoaded, setImageLoaded] = useState(false);
  
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isQrOpen, onOpen: onQrOpen, onClose: onQrClose } = useDisclosure();
  const toast = useToast();
  const navigate = useNavigate();
  const printRef = useRef();

  useEffect(() => {
    if (hospitalId) {
      fetchVerifiedInterpretations();
      axios.get(`${BaseUrl}/lab-reports/all`).then((r) => setSavedFiles(r.data.data || []))
        .catch(() => toast({ title: 'Error', description: 'Could not load the saved reports', status: 'error', duration: 3000, isClosable: true }));
    }
  }, [hospitalId]);

  useEffect(() => {
    applyFilters();
  }, [interpretations, searchTerm]);

  const fetchVerifiedInterpretations = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${BaseUrl}/lab-interpretation/verified-interpretations?hospital_id=${hospitalId}`);
      if (response.data.success) {
        setInterpretations(response.data.data);
        setFilteredInterpretations(response.data.data);
        setTotalPages(Math.ceil(response.data.data.length / itemsPerPage));
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to fetch verified interpretations', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  // Handle QR scan success
  const handleQRScanSuccess = (scannedData) => {
    console.log('QR Code scanned:', scannedData);
    const searchValue = scannedData.trim();
    setSearchTerm(searchValue);
    
    toast({
      title: 'QR Code Scanned',
      description: `Searching for: ${searchValue}`,
      status: 'success',
      duration: 3000,
      isClosable: true,
    });
  };

  const handleQRScanError = (error) => {
    console.error('QR Scan Error:', error);
    toast({
      title: 'Scan Error',
      description: 'Failed to scan QR code. Please try again.',
      status: 'error',
      duration: 3000,
      isClosable: true,
    });
  };

  const applyFilters = () => {
    let filtered = [...interpretations];
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(item =>
        item.patient_first_name?.toLowerCase().includes(term) ||
        item.patient_last_name?.toLowerCase().includes(term) ||
        item.test_name?.toLowerCase().includes(term) ||
        item.umr_no?.toLowerCase().includes(term) ||
        item.visit_id?.toLowerCase().includes(term) ||
        item.interpretation_id?.toString().includes(term) ||
        item.patient_id?.toString().includes(term)
      );
    }
    setFilteredInterpretations(filtered);
    setTotalPages(Math.ceil(filtered.length / itemsPerPage));
    setCurrentPage(1);
  };

  const getPaginatedData = () => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredInterpretations.slice(startIndex, endIndex);
  };

  const handleViewReport = (interpretation) => {
    setSelectedInterpretation(interpretation);
    setImageLoaded(false);
    onOpen();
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

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const getSignatureUrl = (signaturePath) => {
    if (!signaturePath) return null;
    if (signaturePath.startsWith('http://') || signaturePath.startsWith('https://')) return signaturePath;
    const cleanPath = signaturePath.replace(/^\/+/, '');
    return `${UploadBaseUrl}/${cleanPath}`;
  };

  const handleImageLoad = () => setImageLoaded(true);
  const handleImageError = () => setImageLoaded(false);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Lab-Report-${selectedInterpretation?.interpretation_id || 'print'}`,
    pageStyle: `
      @page { margin: 0.5cm; size: A4; }
      @media print {
        body { background: white; }
        .no-print { display: none !important; }
        .page-break { page-break-after: always; }
        #report-content { padding: 20px !important; padding-top: 80px !important; }
        #report-content:before { content: ""; display: block; height: 80px; }
        img { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      }
    `,
  });

  const handleDownloadPDF = () => handlePrint();

  const handleCloseModal = () => {
    onClose();
    setSelectedInterpretation(null);
    setImageLoaded(false);
  };

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F1F1F1">
        <VStack spacing={4}>
          <Spinner size="xl" color="#111111" thickness="4px" />
          <Text color="#6B6B75" fontSize="12px">Loading verified interpretations...</Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box className="opd-page">
      <Container maxW="none" p={0}>
        {/* QR Scanner Component */}
        <QRCodeScanner
          isOpen={isQrOpen}
          onClose={onQrClose}
          onScanSuccess={handleQRScanSuccess}
          onScanError={handleQRScanError}
        />

        <VStack spacing="16px" align="stretch">
          {/* Header */}
          <Flex className="opd-header" justify="space-between" align="center" mb="4px" pb="16px" borderBottom="1px solid #EFEFEF">
            <Box>
              <Flex align="center" gap="10px" mb="4px">
                <Box bg="#F0EEFE" p="8px" borderRadius="6px"><FaFlask size={16} color="#111111" /></Box>
                <Heading as="h1" fontSize="18px" fontWeight="600" color="#161616">Verified Lab Reports</Heading>
              </Flex>
              <Text fontSize="12px" color="#6B6B75">View and print verified laboratory test reports</Text>
            </Box>
            <HStack spacing="8px">
              <Flex bg="#f0fdf4" borderRadius="6px" px="10px" py="6px" align="center">
                <Text fontSize="12px" fontWeight="600" color="#166534">{filteredInterpretations.length} Reports</Text>
              </Flex>
              <Button size="sm" bg="#111111" color="white" _hover={{ bg: "#2b2b2b" }} onClick={() => navigate("/lab-report-generation")}>Make a report</Button>
            </HStack>
          </Flex>

          {/* Stats */}
          <SimpleGrid columns={{ base: 1, md: 4 }} spacing="12px" mb="8px">
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #111111" borderRadius="8px" p="14px">
              <Text fontSize="12px" color="#6B6B75" fontWeight="600">Total Reports</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{interpretations.length}</Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #166534" borderRadius="8px" p="14px">
              <Text fontSize="12px" color="#6B6B75" fontWeight="600">Normal Results</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">
                {interpretations.filter(r => r.interpretation_data && Object.values(r.interpretation_data).every(p => p.result === 'normal')).length}
              </Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #B91C1C" borderRadius="8px" p="14px">
              <Text fontSize="12px" color="#6B6B75" fontWeight="600">With Abnormal</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">
                {interpretations.filter(r => r.interpretation_data && Object.values(r.interpretation_data).some(p => p.result === 'abnormal')).length}
              </Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #4A3FD1" borderRadius="8px" p="14px">
              <Text fontSize="12px" color="#6B6B75" fontWeight="600">Patients</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{new Set(interpretations.map(r => r.patient_id)).size}</Text>
            </Box>
          </SimpleGrid>

          {/* Search with QR Scanner */}
          <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #EFEFEF" borderRadius="8px" px="14px" py="10px">
            <FiSearch size={12} color="#b0b8c4" />
            <Input
              placeholder="Search patient, test, UMR, Visit ID, or Patient ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              variant="unstyled"
              fontSize="12.5px"
              color="#161616"
              _placeholder={{ color: "#b0b8c4" }}
              flex="1"
            />
            <HStack spacing="8px">
              {searchTerm && (
                <Flex 
                  bg="#EFEFEF" 
                  borderRadius="4px" 
                  px="8px" 
                  py="4px" 
                  cursor="pointer" 
                  onClick={() => setSearchTerm('')}
                  _hover={{ bg: "#d0d5dd" }}
                >
                  <Text fontSize="12px" color="#5f6b7a" fontWeight="500">Clear</Text>
                </Flex>
              )}
              <Tooltip label="Scan QR Code to search" placement="top">
                <IconButton
                  icon={<Scan size={16} />}
                  size="sm"
                  variant="ghost"
                  color="#111111"
                  _hover={{ bg: "#F0EEFE" }}
                  onClick={onQrOpen}
                  aria-label="Scan QR Code"
                />
              </Tooltip>
            </HStack>
          </Flex>

          {/* Report files saved by the lab. The list below is only the pathologist-approved ones. */}
          {savedFiles.length > 0 && (
            <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
              <Box px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
                <Text fontSize="12.5px" fontWeight="600" color="#161616">Saved report files ({savedFiles.length})</Text>
              </Box>
              <Box maxH="260px" overflowY="auto">
                {savedFiles.filter((f) => `${f.patient_name} ${f.test_name} ${f.umr_no}`.toLowerCase().includes(searchTerm.trim().toLowerCase())).map((f) => (
                  <Flex key={f.report_id} px="16px" py="8px" justify="space-between" align="center" gap="12px" borderBottom="1px solid #F5F5F5">
                    <Text fontSize="13px" color="#161616">{f.patient_name} ({f.umr_no}) · {f.test_name}</Text>
                    <HStack spacing="12px">
                      <Text fontSize="12px" color="#6B6B75">{new Date(f.reported_at).toLocaleDateString('en-IN')}</Text>
                      <Button size="xs" variant="outline" onClick={() => window.open(`${API_ORIGIN}${f.report_file_url}`, '_blank')}>Open</Button>
                    </HStack>
                  </Flex>
                ))}
              </Box>
            </Box>
          )}

          {/* Results Table */}
          <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
            <Flex justify="space-between" align="center" px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
              <Text fontSize="12.5px" fontWeight="600" color="#161616">Verified Reports</Text>
            </Flex>
            
            {filteredInterpretations.length === 0 ? (
              <Flex justify="center" align="center" h="250px" flexDirection="column">
                <FiFileText size={24} color="#b0b8c4" />
                <Text fontSize="13px" color="#6B6B75" fontWeight="500" mt="8px">No verified reports found</Text>
                <Text fontSize="12px" color="#b0b8c4">All verified interpretations will appear here</Text>
              </Flex>
            ) : (
              <>
                <TableContainer>
                  <Table variant="simple" size="sm">
                    <Thead bg="#fafbfc">
                      <Tr>
                        <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Report ID</Th>
                        <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Patient</Th>
                        <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">UMR/Visit</Th>
                        <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Test</Th>
                        <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Status</Th>
                        <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Verified Date</Th>
                        <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF" textAlign="right">Action</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {getPaginatedData().map((item) => {
                        const hasAbnormal = item.interpretation_data ? Object.values(item.interpretation_data).some(p => p.result === 'abnormal') : false;
                        return (
                          <Tr key={item.interpretation_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                            <Td fontSize="12px" fontWeight="600" color="#161616">#{item.interpretation_id}</Td>
                            <Td>
                              <Text fontSize="12px" color="#161616">{item.patient_first_name} {item.patient_last_name}</Text>
                              <Text fontSize="12px" color="#b0b8c4">ID: {item.patient_id} • {calculateAge(item.date_of_birth)}y</Text>
                            </Td>
                            <Td>
                              <VStack align="start" spacing="4px">
                                <Flex bg="#f5f3ff" borderRadius="4px" px="6px" py="1px"><Text fontSize="12px" fontWeight="500" color="#4A3FD1">UMR: {item.umr_no || 'N/A'}</Text></Flex>
                                <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="1px"><Text fontSize="12px" fontWeight="500" color="#166534">Visit: {item.visit_id || 'N/A'}</Text></Flex>
                              </VStack>
                            </Td>
                            <Td>
                              <Text fontSize="12px" color="#161616">{item.test_name}</Text>
                              <Text fontSize="12px" color="#b0b8c4">Result #{item.result_id}</Text>
                            </Td>
                            <Td>
                              <Flex bg={hasAbnormal ? "#fef2f2" : "#f0fdf4"} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                                <Text fontSize="12px" fontWeight="500" color={hasAbnormal ? "#B91C1C" : "#166534"}>{hasAbnormal ? 'Abnormal' : 'Normal'}</Text>
                              </Flex>
                            </Td>
                            <Td fontSize="12px" color="#5f6b7a">{formatDate(item.verification_date)}</Td>
                            <Td textAlign="right">
                              <Button leftIcon={<FiEye size={10} />} size="sm" h="28px" px="10px" bg="#111111" color="white" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#262629" }} onClick={() => handleViewReport(item)}>View Report</Button>
                            </Td>
                          </Tr>
                        );
                      })}
                    </Tbody>
                  </Table>
                </TableContainer>

                {totalPages > 1 && (
                  <Flex justify="center" align="center" p="12px" borderTop="1px solid #EFEFEF">
                    <HStack spacing="4px">
                      <Button size="sm" h="30px" px="10px" variant="outline" borderColor="#EFEFEF" color="#5f6b7a" borderRadius="6px" fontSize="12px" _hover={{ bg: "#F1F1F1" }} isDisabled={currentPage === 1} onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}>Previous</Button>
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum = i + 1;
                        if (totalPages > 5 && currentPage > 3) {
                          pageNum = currentPage - 2 + i;
                          if (pageNum > totalPages) pageNum = totalPages - 4 + i;
                        }
                        return (
                          <Button key={pageNum} size="sm" h="30px" minW="30px" px="10px" variant={currentPage === pageNum ? "solid" : "outline"} bg={currentPage === pageNum ? "#111111" : "white"} color={currentPage === pageNum ? "white" : "#5f6b7a"} borderColor={currentPage === pageNum ? "#111111" : "#EFEFEF"} borderRadius="6px" fontSize="12px" _hover={currentPage === pageNum ? { bg: "#262629" } : { bg: "#F1F1F1" }} onClick={() => setCurrentPage(pageNum)}>{pageNum}</Button>
                        );
                      })}
                      <Button size="sm" h="30px" px="10px" variant="outline" borderColor="#EFEFEF" color="#5f6b7a" borderRadius="6px" fontSize="12px" _hover={{ bg: "#F1F1F1" }} isDisabled={currentPage === totalPages} onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}>Next</Button>
                    </HStack>
                  </Flex>
                )}
              </>
            )}
          </Box>        </VStack>
      </Container>

      {/* Hospital Custom Print Template Modal */}
      {selectedInterpretation && (
        <DocumentPrintModal
          isOpen={isOpen}
          onClose={handleCloseModal}
          documentType="lab_report"
          title={`Lab Report #${selectedInterpretation.interpretation_id} - ${selectedInterpretation.test_name}`}
          data={{
            report_id: String(selectedInterpretation.interpretation_id),
            order_id: `ORD-${selectedInterpretation.test_order_id}`,
            sample_id: selectedInterpretation.sample_label || '',
            report_url: `${window.location.origin}/patient-login?h=${user?.hospital_id}`,
            reported_time: formatDate(selectedInterpretation.verification_date),
            test_name: selectedInterpretation.test_name,
            patient: {
              patient_name: `${selectedInterpretation.patient_first_name || ''} ${selectedInterpretation.patient_last_name || ''}`.trim(),
              umr_no: selectedInterpretation.umr_no || 'N/A',
              visit_id: selectedInterpretation.visit_id || 'N/A',
              age: calculateAge(selectedInterpretation.date_of_birth),
              gender: selectedInterpretation.patient_gender || 'N/A',
              ref_by: selectedInterpretation.doctor_name || '',
            },
            parameters: Object.entries(selectedInterpretation.interpretation_data || {}).map(([paramName, d]) => {
              const rangeData = selectedInterpretation.ranges_data?.[paramName];
              return {
                name: paramName,
                result: d.value || '-',
                unit: rangeData?.unit || '-',
                ref_range: rangeData ? `${rangeData.min} - ${rangeData.max}` : '-',
                status: d.result || '',
                interpretation: d.interpretation || '',
                recommendation: d.recommendation || '',
              };
            }),
            clinical_interpretation: selectedInterpretation.interpretation_remarks || (
              Object.entries(selectedInterpretation.interpretation_data || {})
                .filter(([_, d]) => d.interpretation)
                .map(([k, d]) => `${k}: ${d.interpretation}`)
                .join('; ')
            ) || '',
            verified_by: selectedInterpretation.verified_by_first_name 
              ? `${selectedInterpretation.verified_by_first_name.startsWith('Dr.') ? '' : 'Dr. '}${selectedInterpretation.verified_by_first_name} ${selectedInterpretation.verified_by_last_name || ''}`.trim()
              : (selectedInterpretation.verified_by_name || ''),
            verified_by_designation: selectedInterpretation.verified_by_designation || selectedInterpretation.designation || '',
            signature_url: selectedInterpretation.verfication_authority_signature || selectedInterpretation.verified_by_signature || selectedInterpretation.signature_url || '',
          }}
        />
      )}
    </Box>
  );
};

export default LabVerifiedInterpretationsPage;