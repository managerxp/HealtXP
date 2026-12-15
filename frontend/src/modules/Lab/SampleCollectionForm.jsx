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
import QRCodeScanner from '../../components/QRCodeScanner';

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

  const [scanOpen, setScanOpen] = useState(false);
  // from the camera, a photo, or a USB scanner that types the code and presses Enter
  const useCode = (code) => {
    const match = availableLabels.find((label) => label.label_id.toLowerCase() === code.trim().toLowerCase());
    if (match) return handleLabelSelect(match.label_id);
    setLabelSearch(code.trim());
    toast({ title: 'Label not available', description: `${code.trim()} is unknown or already used.`, status: 'warning', duration: 4000, isClosable: true });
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
      case 'stat': return { bg: '#fef2f2', color: '#B91C1C' };
      case 'urgent': return { bg: '#fff7ed', color: '#C2410C' };
      case 'routine': return { bg: '#F0EEFE', color: '#111111' };
      default: return { bg: '#f5f7fa', color: '#5f6b7a' };
    }
  };

  const getStatusColors = (status) => {
    switch (status?.toLowerCase()) {
      case 'collected': return { bg: '#f0fdf4', color: '#166534' };
      case 'pending': return { bg: '#fffbeb', color: '#92400E' };
      case 'rejected': return { bg: '#fef2f2', color: '#B91C1C' };
      default: return { bg: '#f5f7fa', color: '#5f6b7a' };
    }
  };

  if (!selectedTest) {
    return (
      <Flex justify="center" align="center" minH="100vh" bg="#F1F1F1">
        <Spinner size="xl" color="#111111" thickness="4px" />
      </Flex>
    );
  }

  return (
    <Box bg="#F1F1F1" minH="100vh">
      <Box maxW="container.lg" mx="auto" px="24px" py="24px">
        {/* Header */}
        <Flex justify="space-between" align="center" mb="20px" pb="16px" borderBottom="1px solid #EFEFEF">
          <Box>
            <Flex align="center" gap="10px" mb="4px">
              <Box bg="#F0EEFE" p="8px" borderRadius="6px"><FaVial size={16} color="#111111" /></Box>
              <Heading fontSize="18px" fontWeight="600" color="#161616">Sample Collection Form</Heading>
            </Flex>
            <Text fontSize="13px" color="var(--hx-muted)">Create sample collection record for: {selectedTest.test_name}</Text>
          </Box>
          <Button leftIcon={<MdArrowBack size={12} />} variant="outline" size="sm" h="32px" px="14px" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-surface-2)" }} onClick={() => navigate('/sample-collection')}>Back</Button>
        </Flex>

        {/* Test Info */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px" mb="20px">
          <SimpleGrid columns={{ base: 2, md: 4 }} spacing="16px">
            <Box>
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">Test Name</Text>
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{selectedTest.test_name}</Text>
            </Box>
            <Box>
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">Order ID</Text>
              <Flex bg="var(--hx-accent-soft)" borderRadius="4px" px="6px" py="2px" display="inline-flex"><Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">#{formData.test_order_id}</Text></Flex>
            </Box>
            <Box>
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">Patient</Text>
              <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">{selectedTest.patient_name}</Text>
            </Box>
            <Box>
              <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600" mb="4px">UMR No</Text>
              <Text fontSize="13px" color="var(--hx-ink-2)">{formData.umr_no || '—'}</Text>
            </Box>
          </SimpleGrid>
        </Box>

        {/* Collection Details Form */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden" mb="20px">
          <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
            <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">Collection Details</Text>
          </Flex>
          <Box p="20px">
            <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap="16px">
              <GridItem colSpan={{ base: 1, md: 2 }}>
                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Sample Type</FormLabel>
                  <Select name="sample_type" value={formData.sample_type} onChange={handleInputChange} placeholder="Select sample type" size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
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
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Container Type</FormLabel>
                <Input name="container_type" value={formData.container_type} onChange={handleInputChange} placeholder="Auto-filled from label" size="sm" bg="var(--hx-surface-2)" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" isReadOnly />
                <Text fontSize="13px" color="var(--hx-placeholder)" mt="4px">Auto-filled when label is selected</Text>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Search Label ID</FormLabel>
                <HStack>
                <InputGroup size="sm">
                  <Input placeholder="Scan or type label ID..." aria-label="Label ID" onKeyDown={(e) => { if (e.key === 'Enter' && labelSearch.trim()) { e.preventDefault(); useCode(labelSearch); } }} value={labelSearch} onChange={(e) => setLabelSearch(e.target.value)} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                  <InputRightElement><Icon as={FaSearch} color="#b0b8c4" /></InputRightElement>
                </InputGroup>
                <Button size="sm" flexShrink={0} variant="outline" onClick={() => setScanOpen(true)}>Scan</Button>
                </HStack>
                <QRCodeScanner isOpen={scanOpen} onClose={() => setScanOpen(false)} onScanSuccess={useCode} />
              </FormControl>

              {labelSearch && (
                <GridItem colSpan={{ base: 1, md: 2 }}>
                  <Box border="1px solid #EFEFEF" borderRadius="6px" maxH="160px" overflowY="auto" bg="white">
                    {loadingLabels ? (
                      <Flex p="12px" justify="center" align="center"><Spinner size="sm" color="var(--hx-ink)" /> <Text fontSize="13px" color="var(--hx-muted)" ml="8px">Loading...</Text></Flex>
                    ) : labelNotFound ? (
                      <Text p="12px" fontSize="13px" color="var(--hx-muted)" textAlign="center">No matching labels found</Text>
                    ) : (
                      filteredLabels.map((label) => (
                        <Box key={label.label_id} p="10px" borderBottom="1px solid #f0f2f5" cursor="pointer" _hover={{ bg: "#F1F1F1" }} onClick={() => handleLabelSelect(label.label_id)}>
                          <HStack justify="space-between">
                            <Box>
                              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{label.label_id}</Text>
                              <Text fontSize="13px" color="var(--hx-muted)">{label.container_type}</Text>
                            </Box>
                            <Flex bg="var(--hx-success-soft)" borderRadius="4px" px="6px" py="2px"><Text fontSize="13px" fontWeight="500" color="var(--hxp-green-ink)">Available</Text></Flex>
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
                      <Text fontSize="13px" color="var(--hxp-green-ink)" fontWeight="600">Selected Label</Text>
                      <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)" mt="2px">{formData.label_id}</Text>
                      <Text fontSize="13px" color="var(--hx-ink-2)">Container: {formData.container_type}</Text>
                    </Box>
                    <Button size="xs" h="24px" variant="ghost" color="#B91C1C" _hover={{ bg: "#fef2f2" }} onClick={() => { setFormData(prev => ({ ...prev, label_id: '', container_type: '' })); toast({ title: 'Label Removed', status: 'info', duration: 2000 }); }}>Remove</Button>
                  </Flex>
                </GridItem>
              )}

              <FormControl isRequired>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">UMR No</FormLabel>
                <Input name="umr_no" value={formData.umr_no} onChange={handleInputChange} size="sm" bg="var(--hx-surface-2)" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" isReadOnly />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Visit ID (Optional)</FormLabel>
                <Input name="visit_id" value={formData.visit_id} onChange={handleInputChange} placeholder="Enter visit ID or leave empty" size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                <Text fontSize="13px" color="var(--hx-placeholder)" mt="4px">Optional - can be left empty</Text>
              </FormControl>

              <GridItem colSpan={{ base: 1, md: 2 }}>
                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="6px">Collection Priority</FormLabel>
                  <RadioGroup name="priority" value={formData.priority} onChange={(value) => setFormData((prev) => ({ ...prev, priority: value }))}>
                    <Stack direction="row" spacing="16px">
                      <Radio value="Routine" colorScheme="blue" fontSize="13px">Routine</Radio>
                      <Radio value="Urgent" colorScheme="orange" fontSize="13px">Urgent</Radio>
                      <Radio value="STAT" colorScheme="red" fontSize="13px">STAT</Radio>
                    </Stack>
                  </RadioGroup>
                </FormControl>
              </GridItem>

              <GridItem colSpan={{ base: 1, md: 2 }}>
                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Rejection Reason (Optional)</FormLabel>
                  <Textarea name="rejection_reason" value={formData.rejection_reason} onChange={handleInputChange} placeholder="If sample is rejected, provide reason..." size="sm" rows={2} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                </FormControl>
              </GridItem>

              <GridItem colSpan={{ base: 1, md: 2 }}>
                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Remarks</FormLabel>
                  <Textarea name="remarks" value={formData.remarks} onChange={handleInputChange} placeholder="Any special instructions or notes..." size="sm" rows={3} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                </FormControl>
              </GridItem>
            </Grid>
          </Box>
        </Box>

        {/* Test Parameters */}
        {testParameters.length > 0 && (
          <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden" mb="20px">
            <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">Test Parameters</Text>
            </Flex>
            <Box p="16px">
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px">
                {testParameters.map((param, index) => (
                  <Box key={index} p="12px" bg="#F1F1F1" border="1px solid #EFEFEF" borderRadius="6px">
                    <Flex justify="space-between" align="center">
                      <Box>
                        <Flex align="center" gap="6px">
                          <FaInfoCircle size={10} color="#111111" />
                          <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{param.name}</Text>
                        </Flex>
                        {param.unit && <Text fontSize="13px" color="var(--hx-muted)" mt="4px">Unit: {param.unit}</Text>}
                      </Box>
                      {param.min_range && param.max_range && (
                        <Flex bg="var(--hx-success-soft)" borderRadius="4px" px="6px" py="2px"><Text fontSize="13px" fontWeight="500" color="var(--hxp-green-ink)">{param.min_range} - {param.max_range}</Text></Flex>
                      )}
                    </Flex>
                  </Box>
                ))}
              </SimpleGrid>
            </Box>
          </Box>
        )}

        {/* Submission Summary */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden" mb="20px">
          <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
            <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">Submission Summary</Text>
          </Flex>
          <Box p="16px">
            <SimpleGrid columns={{ base: 2, md: 4 }} spacing="16px">
              <Box><Text fontSize="13px" color="var(--hx-muted)" mb="4px">Order ID</Text><Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">#{formData.test_order_id}</Text></Box>
              <Box><Text fontSize="13px" color="var(--hx-muted)" mb="4px">Sample Type</Text><Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{formData.sample_type || '—'}</Text></Box>
              <Box>
                <Text fontSize="13px" color="var(--hx-muted)" mb="4px">Priority</Text>
                <Flex bg={getPriorityColors(formData.priority).bg} borderRadius="4px" px="6px" py="2px" display="inline-flex"><Text fontSize="13px" fontWeight="500" color={getPriorityColors(formData.priority).color}>{formData.priority}</Text></Flex>
              </Box>
              <Box>
                <Text fontSize="13px" color="var(--hx-muted)" mb="4px">Status</Text>
                <Flex bg="var(--hx-success-soft)" borderRadius="4px" px="6px" py="2px" display="inline-flex"><Text fontSize="13px" fontWeight="500" color="var(--hxp-green-ink)">Collected</Text></Flex>
              </Box>
            </SimpleGrid>
          </Box>
        </Box>

        {/* Form Actions */}
        <Flex justify="flex-end" gap="8px" mt="24px">
          <Button variant="outline" onClick={() => navigate('/sample-collection')} isDisabled={submitting} size="sm" h="32px" px="14px" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-surface-2)" }}>Cancel</Button>
          <Button bg="var(--hx-accent)" color="white" onClick={handleSubmit} isLoading={submitting} loadingText="Creating..." size="sm" h="32px" px="16px" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }} isDisabled={!formData.sample_type || !formData.test_order_id}>Create Collection Record</Button>
        </Flex>
      </Box>
    </Box>
  );
};

export default SampleCollectionFormPage;