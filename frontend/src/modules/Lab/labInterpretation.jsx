import React, { useState, useEffect } from 'react';
import {
  Box, Container, VStack, HStack, Heading, Text, Button, Badge,
  Alert, AlertIcon, Spinner, Icon, Flex, useToast, SimpleGrid,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, ModalCloseButton, useDisclosure, FormControl,
  FormLabel, Textarea, Table, Thead, Tbody, Tr, Th, Td,
  TableContainer, Input, InputGroup, InputLeftElement
} from '@chakra-ui/react';
import axios from 'axios';
import {
  FiSearch, FiArrowLeft, FiCheckCircle, FiAlertCircle, FiInfo,
  FiUser, FiCalendar, FiEdit, FiSave, FiX, FiFileText
} from 'react-icons/fi';
import { FaFlask, FaUserMd, FaQrcode, FaHospital } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

// Helper functions for flat badge colors
const getStatusColors = (status) => {
  switch (status) {
    case 'normal': return { bg: '#f0fdf4', color: '#166534' };
    case 'abnormal': return { bg: '#fef2f2', color: '#B91C1C' };
    default: return { bg: '#f5f7fa', color: '#5f6b7a' };
  }
};

const LabInterpretationPage = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const employeeId = user?.id;
  const [pendingResults, setPendingResults] = useState([]);
  const [filteredResults, setFilteredResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedResult, setSelectedResult] = useState(null);
  const [interpretationData, setInterpretationData] = useState({});
  const [remarks, setRemarks] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [totalPages, setTotalPages] = useState(1);
  
  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    fetchPendingResults();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [pendingResults, searchTerm]);

  const fetchPendingResults = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${BaseUrl}/lab-test-results/pending-interpretation?hospital_id=${hospitalId}`);
      if (response.data.success) {
        setPendingResults(response.data.data);
        setFilteredResults(response.data.data);
        setTotalPages(Math.ceil(response.data.data.length / itemsPerPage));
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to fetch pending interpretations', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...pendingResults];
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(item =>
        item.patient_first_name?.toLowerCase().includes(term) ||
        item.patient_last_name?.toLowerCase().includes(term) ||
        item.test_name?.toLowerCase().includes(term) ||
        item.umr_no?.toLowerCase().includes(term) ||
        item.visit_id?.toLowerCase().includes(term) ||
        item.result_id?.toString().includes(term)
      );
    }
    setFilteredResults(filtered);
    setTotalPages(Math.ceil(filtered.length / itemsPerPage));
    setCurrentPage(1);
  };

  const getPaginatedData = () => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredResults.slice(startIndex, endIndex);
  };

  const handleInterpret = (result) => {
    setSelectedResult(result);
    const initialData = {};
    if (result.result_data) {
      Object.keys(result.result_data).forEach(key => {
        initialData[key] = {
          value: result.result_data[key].value,
          result: result.result_data[key].result,
          interpretation: '',
          recommendation: ''
        };
      });
    }
    setInterpretationData(initialData);
    setRemarks('');
    onOpen();
  };

  const handleInterpretationChange = (paramName, field, value) => {
    setInterpretationData(prev => ({
      ...prev,
      [paramName]: { ...prev[paramName], [field]: value }
    }));
  };

  const handleSubmitInterpretation = async () => {
    if (!selectedResult) return;
    const allInterpreted = Object.values(interpretationData).every(data => data.interpretation && data.interpretation.trim() !== '');
    if (!allInterpreted) {
      toast({ title: 'Incomplete Interpretation', description: 'Please provide interpretation for all parameters', status: 'warning', duration: 3000, isClosable: true });
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        hospital_id: parseInt(hospitalId),
        result_id: selectedResult.result_id,
        test_id: selectedResult.test_id,
        patient_id: selectedResult.patient_id,
        visit_id: selectedResult.visit_id,
        umr_no: selectedResult.umr_no,
        interpretation_data: interpretationData,
        interpretation_entered_by: parseInt(employeeId),
        remarks: remarks || null
      };
      const response = await axios.post(`${BaseUrl}/lab-interpretation`, payload);
      if (response.data.success) {
        toast({ title: 'Success', description: 'Interpretation saved successfully', status: 'success', duration: 3000, isClosable: true });
        onClose();
        fetchPendingResults();
        setSelectedResult(null);
        setInterpretationData({});
        setRemarks('');
      }
    } catch (error) {
      toast({ title: 'Error', description: error.response?.data?.message || 'Failed to save interpretation', status: 'error', duration: 5000, isClosable: true });
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusIcon = (status) => {
    if (status === 'normal') return FiCheckCircle;
    if (status === 'abnormal') return FiAlertCircle;
    return FiInfo;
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

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F1F1F1">
        <VStack spacing={4}>
          <Spinner size="xl" color="#111111" thickness="4px" />
          <Text color="var(--hx-muted)" fontSize="13px">Loading pending interpretations...</Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box bg="#F1F1F1" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        <VStack spacing="16px" align="stretch">
          {/* Header */}
          <Flex justify="space-between" align="center" mb="4px" pb="16px" borderBottom="1px solid #EFEFEF">
            <Box>
              <Flex align="center" gap="10px" mb="4px">
                <Box bg="#F0EEFE" p="8px" borderRadius="6px"><FaFlask size={16} color="#111111" /></Box>
                <Heading fontSize="18px" fontWeight="600" color="#161616">Lab Result Interpretation</Heading>
              </Flex>
              <Text fontSize="13px" color="var(--hx-muted)">Review and interpret pending lab test results</Text>
            </Box>
            <Flex bg="#F0EEFE" borderRadius="6px" px="10px" py="6px" align="center">
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{filteredResults.length} Pending</Text>
            </Flex>
          </Flex>

          {/* Stats */}
          <SimpleGrid columns={{ base: 1, md: 4 }} spacing="12px" mb="8px">
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #111111" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Total Pending</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{pendingResults.length}</Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #B91C1C" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Urgent (Abnormal)</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">
                {pendingResults.filter(r => r.result_data && Object.values(r.result_data).some(p => p.result === 'abnormal')).length}
              </Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #166534" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Normal</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">
                {pendingResults.filter(r => r.result_data && Object.values(r.result_data).every(p => p.result === 'normal')).length}
              </Text>
            </Box>
            <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #4A3FD1" borderRadius="8px" p="14px">
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Patients</Text>
              <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">
                {new Set(pendingResults.map(r => r.patient_id)).size}
              </Text>
            </Box>
          </SimpleGrid>

          {/* Search */}
          <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #EFEFEF" borderRadius="8px" px="14px" py="10px">
            <FiSearch size={12} color="#b0b8c4" />
            <Input
              placeholder="Search patient, test, UMR, or Visit ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              variant="unstyled"
              fontSize="14px"
              color="#161616"
              _placeholder={{ color: "#b0b8c4" }}
              flex="1"
            />
          </Flex>

          {/* Results Table */}
          <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
            <Flex justify="space-between" align="center" px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
              <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">Pending Interpretations</Text>
            </Flex>
            
            {filteredResults.length === 0 ? (
              <Flex justify="center" align="center" h="250px" flexDirection="column">
                <FiCheckCircle size={24} color="#b0b8c4" />
                <Text fontSize="13px" color="#6B6B75" fontWeight="500" mt="8px">No pending interpretations</Text>
                <Text fontSize="13px" color="var(--hx-placeholder)">All lab results have been interpreted</Text>
              </Flex>
            ) : (
              <>
                <TableContainer>
                  <Table variant="simple" size="sm">
                    <Thead bg="#fafbfc">
                      <Tr>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Result ID</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Patient</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">UMR/Visit</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Test</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Parameters</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Status</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Date</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Action</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {getPaginatedData().map((result) => {
                        const hasAbnormal = result.result_data ? Object.values(result.result_data).some(p => p.result === 'abnormal') : false;
                        return (
                          <Tr key={result.result_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                            <Td fontSize="13px" fontWeight="600" color="var(--hx-ink)">#{result.result_id}</Td>
                            <Td>
                              <Text fontSize="13px" color="var(--hx-ink)">{result.patient_first_name} {result.patient_last_name}</Text>
                              <Text fontSize="13px" color="var(--hx-placeholder)">{calculateAge(result.date_of_birth)}y, {result.patient_gender || 'N/A'}</Text>
                            </Td>
                            <Td>
                              <VStack align="start" spacing="4px">
                                <Flex bg="var(--hx-accent-soft)" borderRadius="4px" px="6px" py="1px"><Text fontSize="13px" fontWeight="500" color="var(--hx-accent-ink)">UMR: {result.umr_no || 'N/A'}</Text></Flex>
                                <Flex bg="var(--hx-success-soft)" borderRadius="4px" px="6px" py="1px"><Text fontSize="13px" fontWeight="500" color="var(--hxp-green-ink)">Visit: {result.visit_id || 'N/A'}</Text></Flex>
                              </VStack>
                            </Td>
                            <Td>
                              <Text fontSize="13px" color="var(--hx-ink)">{result.test_name}</Text>
                              <Text fontSize="13px" color="var(--hx-placeholder)">Order #{result.test_order_id}</Text>
                            </Td>
                            <Td>
                              <Flex bg="#F0EEFE" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                                <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">{result.result_data ? Object.keys(result.result_data).length : 0} params</Text>
                              </Flex>
                            </Td>
                            <Td>
                              <Flex bg={hasAbnormal ? "#fef2f2" : "#f0fdf4"} borderRadius="4px" px="6px" py="2px" display="inline-flex">
                                <Text fontSize="13px" fontWeight="500" color={hasAbnormal ? "var(--hx-danger)" : "var(--hxp-green-ink)"}>{hasAbnormal ? 'Abnormal' : 'Normal'}</Text>
                              </Flex>
                            </Td>
                            <Td fontSize="13px" color="var(--hx-ink-2)">{formatDate(result.result_entry_date)}</Td>
                            <Td textAlign="right">
                              <Button leftIcon={<FiEdit size={10} />} size="sm" h="28px" px="10px" bg="var(--hx-accent)" color="white" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={() => handleInterpret(result)}>Interpret</Button>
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
                      <Button size="sm" h="30px" px="10px" variant="outline" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-surface-2)" }} isDisabled={currentPage === 1} onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}>Previous</Button>
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum = i + 1;
                        if (totalPages > 5 && currentPage > 3) {
                          pageNum = currentPage - 2 + i;
                          if (pageNum > totalPages) pageNum = totalPages - 4 + i;
                        }
                        return (
                          <Button key={pageNum} size="sm" h="30px" minW="30px" px="10px" variant={currentPage === pageNum ? "solid" : "outline"} bg={currentPage === pageNum ? "var(--hx-accent)" : "white"} color={currentPage === pageNum ? "white" : "var(--hx-ink-2)"} borderColor={currentPage === pageNum ? "var(--hx-accent)" : "var(--hx-line-soft)"} borderRadius="6px" fontSize="13px" _hover={currentPage === pageNum ? { bg: "var(--hx-accent-hover)" } : { bg: "var(--hx-surface-2)" }} onClick={() => setCurrentPage(pageNum)}>{pageNum}</Button>
                        );
                      })}
                      <Button size="sm" h="30px" px="10px" variant="outline" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-surface-2)" }} isDisabled={currentPage === totalPages} onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}>Next</Button>
                    </HStack>
                  </Flex>
                )}
              </>
            )}
          </Box>
        </VStack>
      </Container>

      {/* Interpretation Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="4xl" scrollBehavior="inside">
        <ModalOverlay bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #EFEFEF" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px">
            <Flex align="center" gap="8px">
              <FiEdit size={14} color="#111111" />
              <Box>
                <Text fontSize="14px" fontWeight="600" color="#161616">Lab Result Interpretation</Text>
                <Text fontSize="13px" color="var(--hx-muted)" mt="2px">Result #{selectedResult?.result_id}, {selectedResult?.test_name}</Text>
              </Box>
            </Flex>
          </ModalHeader>
          <ModalCloseButton />
          
          <ModalBody p="24px" bg="#F1F1F1">
            {selectedResult && (
              <VStack spacing="16px" align="stretch">
                {/* Patient Info */}
                <Box bg="white" border="1px solid #EFEFEF" borderRadius="6px" p="16px">
                  <SimpleGrid columns={{ base: 1, md: 4 }} spacing="12px">
                    <Box><Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">Patient</Text><Text fontSize="13px" color="var(--hx-ink)" fontWeight="500">{selectedResult.patient_first_name} {selectedResult.patient_last_name}</Text></Box>
                    <Box><Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">UMR No</Text><Text fontSize="13px" color="var(--hx-ink)">{selectedResult.umr_no || 'N/A'}</Text></Box>
                    <Box><Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">Visit ID</Text><Text fontSize="13px" color="var(--hx-ink)">{selectedResult.visit_id || 'N/A'}</Text></Box>
                    <Box><Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">Age/Gender</Text><Text fontSize="13px" color="var(--hx-ink)">{calculateAge(selectedResult.date_of_birth)}y, {selectedResult.patient_gender || 'N/A'}</Text></Box>
                  </SimpleGrid>
                </Box>

                <Text fontSize="14px" color="var(--hx-ink)" fontWeight="600">Interpret Results</Text>
                
                {Object.entries(interpretationData).map(([paramName, data]) => {
                  const sColors = getStatusColors(data.result);
                  const StatusIcon = getStatusIcon(data.result);
                  const rangeData = selectedResult.ranges_data?.[paramName];
                  
                  return (
                    <Box key={paramName} bg="white" border="1px solid #EFEFEF" borderRadius="6px" p="16px">
                      <VStack spacing="12px" align="stretch">
                        <Flex align="center" justify="space-between">
                          <HStack spacing="8px">
                            <Flex bg={sColors.bg} borderRadius="4px" px="6px" py="2px"><Text fontSize="13px" fontWeight="500" color={sColors.color}>{data.result?.toUpperCase()}</Text></Flex>
                            <Text fontSize="13px" fontWeight="600" color="#161616">{paramName}</Text>
                            <Text fontSize="13px" color="var(--hx-ink-2)">Value: {data.value}</Text>
                            {rangeData && <Text fontSize="13px" color="var(--hx-ink-2)">Range: {rangeData.min} - {rangeData.max} {rangeData.unit}</Text>}
                          </HStack>
                          <StatusIcon size={14} color={sColors.color} />
                        </Flex>
                        
                        <FormControl isRequired>
                          <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Interpretation</FormLabel>
                          <Textarea
                            value={data.interpretation}
                            onChange={(e) => handleInterpretationChange(paramName, 'interpretation', e.target.value)}
                            placeholder="Enter clinical interpretation for this parameter..."
                            rows={2}
                            bg="white"
                            borderColor="#EFEFEF"
                            borderRadius="6px"
                            fontSize="13px"
                            _hover={{ borderColor: "#d0d5dd" }}
                            _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
                          />
                        </FormControl>
                        
                        <FormControl>
                          <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Recommendation (Optional)</FormLabel>
                          <Textarea
                            value={data.recommendation}
                            onChange={(e) => handleInterpretationChange(paramName, 'recommendation', e.target.value)}
                            placeholder="Recommendations based on this result..."
                            rows={2}
                            bg="white"
                            borderColor="#EFEFEF"
                            borderRadius="6px"
                            fontSize="13px"
                            _hover={{ borderColor: "#d0d5dd" }}
                            _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
                          />
                        </FormControl>
                      </VStack>
                    </Box>
                  );
                })}

                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Overall Remarks (Optional)</FormLabel>
                  <Textarea
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Additional clinical remarks or summary..."
                    rows={3}
                    bg="white"
                    borderColor="#EFEFEF"
                    borderRadius="6px"
                    fontSize="13px"
                    _hover={{ borderColor: "#d0d5dd" }}
                    _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
                  />
                </FormControl>
              </VStack>
            )}
          </ModalBody>

          <ModalFooter bg="white" borderTop="1px solid #EFEFEF">
            <Button variant="ghost" mr="8px" onClick={onClose} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" fontWeight="500" color="var(--hx-ink-2)" _hover={{ bg: "var(--hx-surface-2)" }}>Cancel</Button>
            <Button leftIcon={<FiSave size={12} />} bg="var(--hx-accent)" color="white" onClick={handleSubmitInterpretation} isLoading={submitting} loadingText="Saving..." size="sm" h="32px" px="16px" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }}>Save Interpretation</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default LabInterpretationPage;