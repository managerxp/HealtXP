import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Box, Heading, Text, FormControl, FormLabel, Input, Select, Textarea,
  RadioGroup, Radio, Stack, Button, SimpleGrid, Grid, GridItem, useToast,
  Flex, Spinner, HStack, VStack, Icon, InputGroup, InputRightElement, Divider
} from '@chakra-ui/react';
import { FaSearch, FaTimes, FaInfoCircle, FaVial } from 'react-icons/fa';
import { MdArrowBack } from "react-icons/md";
import { useAuth } from '../../context/AuthContext';
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL;

const SampleCollectionFormPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { selectedTest, umr_no, visit_id } = location.state || {};
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const employeeId = user?.employee_id || user?.id;
  
  const [formData, setFormData] = useState({
    test_order_id: '',
    hospital_id: hospitalId,
    test_id: '',
    patient_id: '',
    visit_id: '',
    label_id: '',
    umr_no: '',
    sample_type: '',
    container_type: '',
    priority: 'Routine',
    rejection_reason: '',
    remarks: '',
    collected_by: employeeId
  });
  
  const [testParameters, setTestParameters] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [availableLabels, setAvailableLabels] = useState([]);
  const [loadingLabels, setLoadingLabels] = useState(false);
  const [labelSearch, setLabelSearch] = useState('');
  const [filteredLabels, setFilteredLabels] = useState([]);
  const [labelNotFound, setLabelNotFound] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (selectedTest) {
      const matchedTestId = selectedTest.matched_test_id || selectedTest.test_id;
      setFormData({
        test_order_id: selectedTest.order_id,
        hospital_id: hospitalId,
        test_id: matchedTestId,
        patient_id: selectedTest.patient_id,
        visit_id: visit_id || selectedTest.visit_id || '',
        label_id: '',
        umr_no: umr_no || selectedTest.umr_no || selectedTest.patient_umr || '',
        sample_type: '',
        container_type: '',
        priority: selectedTest.priority ? selectedTest.priority.charAt(0).toUpperCase() + selectedTest.priority.slice(1).toLowerCase() : 'Routine',
        rejection_reason: '',
        remarks: '',
        collected_by: employeeId
      });
      
      if (selectedTest.parameters) setTestParameters(selectedTest.parameters);
      fetchAvailableLabels();
    } else {
      navigate('/sample-collection');
    }
  }, [selectedTest, navigate, hospitalId, employeeId]);

  const fetchAvailableLabels = async () => {
    try {
      setLoadingLabels(true);
      const response = await axios.get(`${API_BASE_URL}/lab-labels/available?hospital_id=${hospitalId}`);
      if (response.data.success) {
        setAvailableLabels(response.data.data || []);
        setFilteredLabels(response.data.data || []);
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to fetch available labels', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoadingLabels(false);
    }
  };

  useEffect(() => {
    if (labelSearch.trim()) {
      const search = labelSearch.toLowerCase();
      const filtered = availableLabels.filter(label => 
        label.label_id.toLowerCase().includes(search) ||
        label.container_type.toLowerCase().includes(search)
      );
      setFilteredLabels(filtered);
      setLabelNotFound(filtered.length === 0);
    } else {
      setFilteredLabels(availableLabels);
      setLabelNotFound(false);
    }
  }, [labelSearch, availableLabels]);

  const handleLabelSelect = (labelId) => {
    const selected = availableLabels.find(label => label.label_id === labelId);
    if (selected) {
      setFormData(prev => ({ ...prev, label_id: labelId, container_type: selected.container_type }));
      setLabelSearch('');
      setFilteredLabels(availableLabels);
      toast({ title: 'Label Selected', description: `Container type: ${selected.container_type}`, status: 'success', duration: 2000, isClosable: true });
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async () => {
    // Remove visit_id validation
    if (!formData.test_order_id || !formData.test_id || !formData.sample_type) {
      toast({ title: 'Validation Error', description: 'Please fill all required fields.', status: 'error', duration: 3000, isClosable: true });
      return;
    }

    try {
      setSubmitting(true);
      const submitData = {
        test_order_id: parseInt(formData.test_order_id),
        test_id: parseInt(formData.test_id),
        patient_id: parseInt(formData.patient_id),
        hospital_id: parseInt(hospitalId),
        visit_id: formData.visit_id || null, // Send null if empty
        label_id: formData.label_id || null,
        umr_no: formData.umr_no,
        sample_type: formData.sample_type,
        container_type: formData.container_type || null,
        priority: formData.priority.toLowerCase(),
        status: 'Collected', // Always set to Collected
        rejection_reason: formData.rejection_reason || null,
        remarks: formData.remarks || null,
        collected_by: employeeId ? parseInt(employeeId) : null
      };
      
      const response = await axios.post(`${API_BASE_URL}/lab-test-sample-collections`, submitData);

      if (response.data.success) {
        toast({ title: 'Success', description: response.data.message || 'Sample collection record created successfully', status: 'success', duration: 3000, isClosable: true });
        setTimeout(() => navigate('/sample-collection'), 1500);
      } else {
        throw new Error(response.data.message || 'Failed to create sample collection');
      }
    } catch (error) {
      const errorMsg = error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to create record';
      toast({ title: 'Error', description: errorMsg, status: 'error', duration: 5000, isClosable: true });
    } finally {
      setSubmitting(false);
    }
  };

  const getPriorityColors = (priority) => {
    switch (priority?.toLowerCase()) {
      case 'stat': return { bg: '#fef2f2', color: '#dc2626' };
      case 'urgent': return { bg: '#fff7ed', color: '#ea580c' };
      case 'routine': return { bg: '#e8f0fe', color: '#1a73e8' };
      default: return { bg: '#f5f7fa', color: '#5f6b7a' };
    }
  };

  const getStatusColors = (status) => {
    switch (status?.toLowerCase()) {
      case 'collected': return { bg: '#f0fdf4', color: '#0d9488' };
      case 'pending': return { bg: '#fffbeb', color: '#d97706' };
      case 'rejected': return { bg: '#fef2f2', color: '#dc2626' };
      default: return { bg: '#f5f7fa', color: '#5f6b7a' };
    }
  };

  if (!selectedTest) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F8FAFC">
        <Spinner size="xl" color="#1a73e8" thickness="4px" />
      </Flex>
    );
  }

  return (
    <Box bg="#F8FAFC" minH="100vh">
      <Box maxW="container.lg" mx="auto" px="24px" py="24px">
        {/* Header */}
        <Flex justify="space-between" align="center" mb="20px" pb="16px" borderBottom="1px solid #e8ecf1">
          <Box>
            <Flex align="center" gap="10px" mb="4px">
              <Box bg="#e8f0fe" p="8px" borderRadius="6px"><FaVial size={16} color="#1a73e8" /></Box>
              <Heading fontSize="18px" fontWeight="600" color="#2c3e50">Sample Collection Form</Heading>
            </Flex>
            <Text fontSize="12px" color="#7f8c9b">Create sample collection record for: {selectedTest.test_name}</Text>
          </Box>
          <Button leftIcon={<MdArrowBack size={12} />} variant="outline" size="sm" h="32px" px="14px" borderColor="#e8ecf1" color="#5f6b7a" borderRadius="6px" fontSize="12px" _hover={{ bg: "#f5f7fa" }} onClick={() => navigate('/sample-collection')}>Back</Button>
        </Flex>

        {/* Test Info */}
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="16px" mb="20px">
          <SimpleGrid columns={{ base: 2, md: 4 }} spacing="16px">
            <Box>
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="4px">Test Name</Text>
              <Text fontSize="12px" fontWeight="600" color="#2c3e50">{selectedTest.test_name}</Text>
            </Box>
            <Box>
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="4px">Order ID</Text>
              <Flex bg="#e8f0fe" borderRadius="4px" px="6px" py="2px" display="inline-flex"><Text fontSize="11px" fontWeight="500" color="#1a73e8">#{formData.test_order_id}</Text></Flex>
            </Box>
            <Box>
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="4px">Patient</Text>
              <Text fontSize="12px" fontWeight="500" color="#2c3e50">{selectedTest.patient_name}</Text>
            </Box>
            <Box>
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="4px">UMR No</Text>
              <Text fontSize="12px" color="#5f6b7a">{formData.umr_no || '—'}</Text>
            </Box>
          </SimpleGrid>
        </Box>

        {/* Collection Details Form */}
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden" mb="20px">
          <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #e8ecf1">
            <Text fontSize="11px" fontWeight="600" color="#5f6b7a" textTransform="uppercase">Collection Details</Text>
          </Flex>
          <Box p="20px">
            <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap="16px">
              <GridItem colSpan={{ base: 1, md: 2 }}>
                <FormControl isRequired>
                  <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Sample Type</FormLabel>
                  <Select name="sample_type" value={formData.sample_type} onChange={handleInputChange} placeholder="Select sample type" size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}>
                    <option value="Blood">Blood</option>
                    <option value="Urine">Urine</option>
                    <option value="Stool">Stool</option>
                    <option value="Sputum">Sputum</option>
                    <option value="CSF">Cerebrospinal Fluid (CSF)</option>
                    <option value="Tissue">Tissue</option>
                    <option value="Swab">Swab</option>
                    <option value="Other">Other</option>
                  </Select>
                </FormControl>
              </GridItem>

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Container Type</FormLabel>
                <Input name="container_type" value={formData.container_type} onChange={handleInputChange} placeholder="Auto-filled from label" size="sm" bg="#f5f7fa" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" isReadOnly />
                <Text fontSize="10px" color="#b0b8c4" mt="4px">Auto-filled when label is selected</Text>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Search Label ID</FormLabel>
                <InputGroup size="sm">
                  <Input placeholder="Type label ID..." value={labelSearch} onChange={(e) => setLabelSearch(e.target.value)} bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                  <InputRightElement><Icon as={FaSearch} color="#b0b8c4" /></InputRightElement>
                </InputGroup>
              </FormControl>

              {labelSearch && (
                <GridItem colSpan={{ base: 1, md: 2 }}>
                  <Box border="1px solid #e8ecf1" borderRadius="6px" maxH="160px" overflowY="auto" bg="white">
                    {loadingLabels ? (
                      <Flex p="12px" justify="center" align="center"><Spinner size="sm" color="#1a73e8" /> <Text fontSize="11px" color="#7f8c9b" ml="8px">Loading...</Text></Flex>
                    ) : labelNotFound ? (
                      <Text p="12px" fontSize="11px" color="#7f8c9b" textAlign="center">No matching labels found</Text>
                    ) : (
                      filteredLabels.map((label) => (
                        <Box key={label.label_id} p="10px" borderBottom="1px solid #f0f2f5" cursor="pointer" _hover={{ bg: "#f8f9fb" }} onClick={() => handleLabelSelect(label.label_id)}>
                          <HStack justify="space-between">
                            <Box>
                              <Text fontSize="12px" fontWeight="600" color="#2c3e50">{label.label_id}</Text>
                              <Text fontSize="11px" color="#7f8c9b">{label.container_type}</Text>
                            </Box>
                            <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="2px"><Text fontSize="10px" fontWeight="500" color="#0d9488">Available</Text></Flex>
                          </HStack>
                        </Box>
                      ))
                    )}
                  </Box>
                </GridItem>
              )}

              {formData.label_id && (
                <GridItem colSpan={{ base: 1, md: 2 }}>
                  <Flex p="12px" bg="#f0fdf4" borderRadius="6px" border="1px solid #bbf7d0" justify="space-between" align="center">
                    <Box>
                      <Text fontSize="10px" color="#0d9488" textTransform="uppercase" fontWeight="600">Selected Label</Text>
                      <Text fontSize="12px" fontWeight="600" color="#2c3e50" mt="2px">{formData.label_id}</Text>
                      <Text fontSize="11px" color="#5f6b7a">Container: {formData.container_type}</Text>
                    </Box>
                    <Button size="xs" h="24px" variant="ghost" color="#dc2626" _hover={{ bg: "#fef2f2" }} onClick={() => { setFormData(prev => ({ ...prev, label_id: '', container_type: '' })); toast({ title: 'Label Removed', status: 'info', duration: 2000 }); }}>Remove</Button>
                  </Flex>
                </GridItem>
              )}

              <FormControl isRequired>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">UMR No</FormLabel>
                <Input name="umr_no" value={formData.umr_no} onChange={handleInputChange} size="sm" bg="#f5f7fa" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" isReadOnly />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Visit ID (Optional)</FormLabel>
                <Input name="visit_id" value={formData.visit_id} onChange={handleInputChange} placeholder="Enter visit ID or leave empty" size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                <Text fontSize="10px" color="#b0b8c4" mt="4px">Optional - can be left empty</Text>
              </FormControl>

              <GridItem colSpan={{ base: 1, md: 2 }}>
                <FormControl>
                  <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="6px">Collection Priority</FormLabel>
                  <RadioGroup name="priority" value={formData.priority} onChange={(value) => setFormData((prev) => ({ ...prev, priority: value }))}>
                    <Stack direction="row" spacing="16px">
                      <Radio value="Routine" colorScheme="blue" fontSize="12px">Routine</Radio>
                      <Radio value="Urgent" colorScheme="orange" fontSize="12px">Urgent</Radio>
                      <Radio value="STAT" colorScheme="red" fontSize="12px">STAT</Radio>
                    </Stack>
                  </RadioGroup>
                </FormControl>
              </GridItem>

              <GridItem colSpan={{ base: 1, md: 2 }}>
                <FormControl>
                  <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Rejection Reason (Optional)</FormLabel>
                  <Textarea name="rejection_reason" value={formData.rejection_reason} onChange={handleInputChange} placeholder="If sample is rejected, provide reason..." size="sm" rows={2} bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                </FormControl>
              </GridItem>

              <GridItem colSpan={{ base: 1, md: 2 }}>
                <FormControl>
                  <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Remarks</FormLabel>
                  <Textarea name="remarks" value={formData.remarks} onChange={handleInputChange} placeholder="Any special instructions or notes..." size="sm" rows={3} bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                </FormControl>
              </GridItem>
            </Grid>
          </Box>
        </Box>

        {/* Test Parameters */}
        {testParameters.length > 0 && (
          <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden" mb="20px">
            <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #e8ecf1">
              <Text fontSize="11px" fontWeight="600" color="#5f6b7a" textTransform="uppercase">Test Parameters</Text>
            </Flex>
            <Box p="16px">
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px">
                {testParameters.map((param, index) => (
                  <Box key={index} p="12px" bg="#F8FAFC" border="1px solid #e8ecf1" borderRadius="6px">
                    <Flex justify="space-between" align="center">
                      <Box>
                        <Flex align="center" gap="6px">
                          <FaInfoCircle size={10} color="#1a73e8" />
                          <Text fontSize="12px" fontWeight="600" color="#2c3e50">{param.name}</Text>
                        </Flex>
                        {param.unit && <Text fontSize="11px" color="#7f8c9b" mt="4px">Unit: {param.unit}</Text>}
                      </Box>
                      {param.min_range && param.max_range && (
                        <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="2px"><Text fontSize="11px" fontWeight="500" color="#0d9488">{param.min_range} - {param.max_range}</Text></Flex>
                      )}
                    </Flex>
                  </Box>
                ))}
              </SimpleGrid>
            </Box>
          </Box>
        )}

        {/* Submission Summary */}
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden" mb="20px">
          <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #e8ecf1">
            <Text fontSize="11px" fontWeight="600" color="#5f6b7a" textTransform="uppercase">Submission Summary</Text>
          </Flex>
          <Box p="16px">
            <SimpleGrid columns={{ base: 2, md: 4 }} spacing="16px">
              <Box><Text fontSize="10px" color="#7f8c9b" mb="4px">Order ID</Text><Text fontSize="12px" fontWeight="600" color="#2c3e50">#{formData.test_order_id}</Text></Box>
              <Box><Text fontSize="10px" color="#7f8c9b" mb="4px">Sample Type</Text><Text fontSize="12px" fontWeight="600" color="#2c3e50">{formData.sample_type || '—'}</Text></Box>
              <Box>
                <Text fontSize="10px" color="#7f8c9b" mb="4px">Priority</Text>
                <Flex bg={getPriorityColors(formData.priority).bg} borderRadius="4px" px="6px" py="2px" display="inline-flex"><Text fontSize="11px" fontWeight="500" color={getPriorityColors(formData.priority).color}>{formData.priority}</Text></Flex>
              </Box>
              <Box>
                <Text fontSize="10px" color="#7f8c9b" mb="4px">Status</Text>
                <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="2px" display="inline-flex"><Text fontSize="11px" fontWeight="500" color="#0d9488">Collected</Text></Flex>
              </Box>
            </SimpleGrid>
          </Box>
        </Box>

        {/* Form Actions */}
        <Flex justify="flex-end" gap="8px" mt="24px">
          <Button variant="outline" onClick={() => navigate('/sample-collection')} isDisabled={submitting} size="sm" h="32px" px="14px" borderColor="#e8ecf1" color="#5f6b7a" borderRadius="6px" fontSize="12px" _hover={{ bg: "#f5f7fa" }}>Cancel</Button>
          <Button bg="#1a73e8" color="white" onClick={handleSubmit} isLoading={submitting} loadingText="Creating..." size="sm" h="32px" px="16px" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#1557b0" }} isDisabled={!formData.sample_type || !formData.test_order_id}>Create Collection Record</Button>
        </Flex>
      </Box>
    </Box>
  );
};

export default SampleCollectionFormPage;