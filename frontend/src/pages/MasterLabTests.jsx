import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Container, Heading, Button, Table, Thead, Tbody, Tr, Th, Td,
  useDisclosure, useToast, Flex, Text, Input, FormControl, FormLabel,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalFooter, ModalBody,
  ModalCloseButton, IconButton, Stack, Select, HStack, VStack, Divider,
  Spinner, Tabs, TabList, TabPanels, Tab, TabPanel, Grid, GridItem, Checkbox, SimpleGrid 
} from '@chakra-ui/react';
import { AddIcon, EditIcon, DeleteIcon, ViewIcon } from '@chakra-ui/icons';
import { FaFlask, FaSearch, FaTimes } from 'react-icons/fa';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

const MasterLabTests = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const navigate = useNavigate();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [categories, setCategories] = useState([]);
  const [lonicCodes, setLonicCodes] = useState([]);
  const { isOpen: isEditOpen, onOpen: onEditOpen, onClose: onEditClose } = useDisclosure();
  const { isOpen: isViewOpen, onOpen: onViewOpen, onClose: onViewClose } = useDisclosure();
  const toast = useToast();

  const [formData, setFormData] = useState({
    test_name: '',
    category_id: '',
    parameters: []
  });

  const [currentParameter, setCurrentParameter] = useState({
    name: '',
    type: 'quantitative',
    unit: '',
    loincCode: '',
    qualitativeOptions: [],
    categoricalOptions: [],
    semiQuantitativeOptions: [],
    ranges: {
      newborn: { min: '', max: '' },
      childMale: { min: '', max: '' },
      childFemale: { min: '', max: '' },
      adultMale: { min: '', max: '' },
      adultFemale: { min: '', max: '' },
      pregnantWomen: { min: '', max: '' },
      seniorCitizenMale: { min: '', max: '' },
      seniorCitizenFemale: { min: '', max: '' },
      useSameRange: false,
    },
  });

  const [editingParameterIndex, setEditingParameterIndex] = useState(null);
  const [editingTest, setEditingTest] = useState(null);

  const parameterTypes = [
    { value: 'quantitative', label: 'Quantitative' },
    { value: 'qualitative', label: 'Qualitative' },
    { value: 'semi-quantitative', label: 'Semi-Quantitative' },
    { value: 'categorical', label: 'Categorical' },
  ];

  const fetchCategories = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/lab-test-category/?hospital_id=${hospital_id}`);
      setCategories(response.data.data || []);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const fetchLonicCodes = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/lonic-codes`);
      setLonicCodes(response.data.data || []);
    } catch (error) {
      console.error('Error fetching lonic codes:', error);
    }
  };

  const fetchTests = async (page = 1) => {
    setLoading(true);
    try {
      const response = await axios.get(`${BaseUrl}/lab-test-master/?hospital_id=${hospital_id}`);
      setTests(response.data.data || []);
      setTotalPages(response.data.totalPages || 1);
      setCurrentPage(page);
    } catch (error) {
      console.error('Error fetching tests:', error);
      setTests([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchTests();
    fetchCategories();
    fetchLonicCodes();
  }, [searchTerm]);

  const addParameter = () => {
    if (!currentParameter.name) return;
    setFormData(prev => ({ ...prev, parameters: [...prev.parameters, { ...currentParameter }] }));
    setCurrentParameter({
      name: '', type: 'quantitative', unit: '', loincCode: '',
      qualitativeOptions: [], categoricalOptions: [], semiQuantitativeOptions: [],
      ranges: {
        newborn: { min: '', max: '' }, childMale: { min: '', max: '' }, childFemale: { min: '', max: '' },
        adultMale: { min: '', max: '' }, adultFemale: { min: '', max: '' }, pregnantWomen: { min: '', max: '' },
        seniorCitizenMale: { min: '', max: '' }, seniorCitizenFemale: { min: '', max: '' }, useSameRange: false,
      },
    });
  };

  const editParameter = (index) => {
    setCurrentParameter({ ...formData.parameters[index] });
    setEditingParameterIndex(index);
  };

  const updateParameter = () => {
    if (!currentParameter.name) return;
    setFormData(prev => ({
      ...prev,
      parameters: prev.parameters.map((param, index) => index === editingParameterIndex ? { ...currentParameter } : param)
    }));
    setCurrentParameter({
      name: '', type: 'quantitative', unit: '', loincCode: '',
      qualitativeOptions: [], categoricalOptions: [], semiQuantitativeOptions: [],
      ranges: {
        newborn: { min: '', max: '' }, childMale: { min: '', max: '' }, childFemale: { min: '', max: '' },
        adultMale: { min: '', max: '' }, adultFemale: { min: '', max: '' }, pregnantWomen: { min: '', max: '' },
        seniorCitizenMale: { min: '', max: '' }, seniorCitizenFemale: { min: '', max: '' }, useSameRange: false,
      },
    });
    setEditingParameterIndex(null);
  };

  const removeParameter = (index) => {
    setFormData(prev => ({ ...prev, parameters: prev.parameters.filter((_, i) => i !== index) }));
  };

  const cancelEditParameter = () => {
    setCurrentParameter({
      name: '', type: 'quantitative', unit: '', loincCode: '',
      qualitativeOptions: [], categoricalOptions: [], semiQuantitativeOptions: [],
      ranges: {
        newborn: { min: '', max: '' }, childMale: { min: '', max: '' }, childFemale: { min: '', max: '' },
        adultMale: { min: '', max: '' }, adultFemale: { min: '', max: '' }, pregnantWomen: { min: '', max: '' },
        seniorCitizenMale: { min: '', max: '' }, seniorCitizenFemale: { min: '', max: '' }, useSameRange: false,
      },
    });
    setEditingParameterIndex(null);
  };

  const cleanParameterRanges = (params) => {
    return params.map(param => {
      const cleanedParam = { ...param };
      if (cleanedParam.ranges) {
        const cleanedRanges = {};
        Object.keys(cleanedParam.ranges).forEach(rangeType => {
          if (rangeType === 'useSameRange') {
            cleanedRanges[rangeType] = cleanedParam.ranges[rangeType];
          } else {
            const range = cleanedParam.ranges[rangeType];
            if (range && (range.min !== '' || range.max !== '')) {
              cleanedRanges[rangeType] = range;
            }
          }
        });
        cleanedParam.ranges = cleanedRanges;
      }
      return cleanedParam;
    });
  };

  const updateTest = async () => {
    try {
      const cleanedParameters = cleanParameterRanges(formData.parameters);
      await axios.put(`${BaseUrl}/lab-test-master/${editingTest.test_id}`, { ...formData, parameters: cleanedParameters });
      toast({ title: 'Test updated successfully', status: 'success', duration: 3000, isClosable: true });
      onEditClose();
      resetForm();
      fetchTests();
    } catch (error) {
      toast({ title: 'Error updating test', status: 'error', duration: 3000, isClosable: true });
    }
  };

  const deleteTest = async (testId) => {
    if (!window.confirm('Are you sure you want to delete this test?')) return;
    try {
      await axios.delete(`${BaseUrl}/lab-test-master/${testId}`);
      toast({ title: 'Test deleted successfully', status: 'success', duration: 3000, isClosable: true });
      fetchTests();
    } catch (error) {
      toast({ title: 'Error deleting test', status: 'error', duration: 3000, isClosable: true });
    }
  };

  const resetForm = () => {
    setFormData({ test_name: '', category_id: '', parameters: [] });
    setCurrentParameter({
      name: '', type: 'quantitative', unit: '', loincCode: '',
      qualitativeOptions: [], categoricalOptions: [], semiQuantitativeOptions: [],
      ranges: { useSameRange: false },
    });
    setEditingParameterIndex(null);
    setEditingTest(null);
  };

  const openEditModal = (test) => {
    setEditingTest(test);
    setFormData({ test_name: test.test_name, category_id: test.category_id || '', parameters: test.parameters || [] });
    setEditingParameterIndex(null);
    onEditOpen();
  };

  const openViewModal = (test) => {
    setEditingTest(test);
    onViewOpen();
  };

  return (
    <Box bg="#F8FAFC" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        {/* Header */}
        <Flex justify="space-between" align="center" mb="20px" pb="16px" borderBottom="1px solid #e8ecf1">
          <Box>
            <Flex align="center" gap="10px" mb="4px">
              <Box bg="#e8f0fe" p="8px" borderRadius="6px"><FaFlask size={16} color="#1a73e8" /></Box>
              <Heading fontSize="18px" fontWeight="600" color="#2c3e50">Master Lab Tests</Heading>
            </Flex>
            <Text fontSize="12px" color="#7f8c9b">Manage laboratory tests and their parameters</Text>
          </Box>
          <Button
            leftIcon={<AddIcon size={12} />}
            bg="#1a73e8"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            _hover={{ bg: "#1557b0" }}
            onClick={() => navigate('/lab-data')}
          >
            Add New Test
          </Button>
        </Flex>

        {/* Search */}
        <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #e8ecf1" borderRadius="8px" px="14px" py="10px">
          <Text fontSize="12px" color="#b0b8c4">⌕</Text>
          <Input
            placeholder="Search tests by name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            variant="unstyled"
            fontSize="12.5px"
            color="#2c3e50"
            _placeholder={{ color: "#b0b8c4" }}
            flex="1"
          />
        </Flex>

        {/* Tests Table */}
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
          {loading ? (
            <Flex justify="center" align="center" h="300px">
              <VStack spacing={3}>
                <Box w="24px" h="24px" border="2.5px solid #e8ecf1" borderTopColor="#1a73e8" borderRadius="50%" animation="spin 0.6s linear infinite" sx={{ "@keyframes spin": { to: { transform: "rotate(360deg)" } } }} />
                <Text fontSize="12px" color="#7f8c9b">Loading tests…</Text>
              </VStack>
            </Flex>
          ) : tests.length === 0 ? (
            <Flex justify="center" align="center" h="300px" flexDirection="column">
               <FaFlask size={24} color="#b0b8c4" />
               <Text fontSize="13px" fontWeight="500" color="#5f6b7a" mt="8px">No tests found</Text>
            </Flex>
          ) : (
            <>
              <Box overflowX="auto">
                <Table variant="simple" size="sm">
                  <Thead bg="#fafbfc">
                    <Tr>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Test ID</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Test Name</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Category</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Parameters</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Created Date</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1" textAlign="right">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {tests.map((test) => (
                      <Tr key={test.test_id} _hover={{ bg: "#f8f9fb" }} borderBottom="1px solid #f0f2f5">
                        <Td fontSize="12px" color="#7f8c9b">#{test.test_id}</Td>
                        <Td fontSize="12px" fontWeight="600" color="#2c3e50">{test.test_name}</Td>
                        <Td>
                          {test.category_id ? (
                            <Flex bg="#f5f3ff" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="11px" fontWeight="500" color="#7c3aed">
                                {categories.find(c => c.category_id === test.category_id)?.category_name || 'N/A'}
                              </Text>
                            </Flex>
                          ) : <Text fontSize="12px" color="#b0b8c4">—</Text>}
                        </Td>
                        <Td>
                          <Flex bg="#e8f0fe" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                            <Text fontSize="11px" fontWeight="500" color="#1a73e8">
                              {(test.parameters && test.parameters.length) || 0} Params
                            </Text>
                          </Flex>
                        </Td>
                        <Td fontSize="12px" color="#5f6b7a">{test.created_at ? new Date(test.created_at).toLocaleDateString() : '—'}</Td>
                        <Td>
                          <HStack spacing="2px" justify="flex-end">
                            <IconButton icon={<ViewIcon size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#7f8c9b" borderRadius="6px" _hover={{ bg: "#e8f0fe", color: "#1a73e8" }} onClick={() => openViewModal(test)} aria-label="View" />
                            <IconButton icon={<EditIcon size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#7f8c9b" borderRadius="6px" _hover={{ bg: "#f0fdf4", color: "#0d9488" }} onClick={() => openEditModal(test)} aria-label="Edit" />
                            <IconButton icon={<DeleteIcon size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#7f8c9b" borderRadius="6px" _hover={{ bg: "#fef2f2", color: "#dc2626" }} onClick={() => deleteTest(test.test_id)} aria-label="Delete" />
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>

              {tests.length > 0 && (
                <Flex p="16px" justify="space-between" align="center" flexWrap="wrap" gap="8px" borderTop="1px solid #e8ecf1">
                  <Text fontSize="11px" color="#7f8c9b">Page {currentPage} of {totalPages}</Text>
                  <HStack spacing="8px">
                    <Button size="sm" h="30px" px="12px" variant="outline" borderColor="#e8ecf1" color="#5f6b7a" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#f8f9fb" }} isDisabled={currentPage === 1} onClick={() => fetchTests(currentPage - 1)}>Previous</Button>
                    <Button size="sm" h="30px" px="12px" variant="outline" borderColor="#e8ecf1" color="#5f6b7a" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#f8f9fb" }} isDisabled={currentPage === totalPages} onClick={() => fetchTests(currentPage + 1)}>Next</Button>
                  </HStack>
                </Flex>
              )}
            </>
          )}
        </Box>

        {/* Edit Test Modal */}
        <Modal isOpen={isEditOpen} onClose={onEditClose} size="4xl">
          <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
          <ModalContent borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
            <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="16px" px="20px">
              <Text fontSize="14px" fontWeight="600" color="#2c3e50">Edit Lab Test</Text>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody p="24px" bg="#F8FAFC" maxH="70vh" overflowY="auto">
              <VStack spacing="20px" align="stretch">
                <Grid templateColumns="repeat(2, 1fr)" gap="16px">
                  <GridItem colSpan={2}>
                    <FormControl isRequired>
                      <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Test Name</FormLabel>
                      <Input value={formData.test_name} onChange={(e) => setFormData(prev => ({ ...prev, test_name: e.target.value }))} bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                    </FormControl>
                  </GridItem>
                  <GridItem colSpan={2}>
                    <FormControl>
                      <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="4px">Test Category</FormLabel>
                      <Select value={formData.category_id} onChange={(e) => setFormData(prev => ({ ...prev, category_id: e.target.value }))} placeholder="Select a category" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}>
                        {categories.map((category) => <option key={category.category_id} value={category.category_id}>{category.category_name}</option>)}
                      </Select>
                    </FormControl>
                  </GridItem>
                </Grid>

                <Divider borderColor="#e8ecf1" />

                <Box>
                  <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="12px">Parameter Configuration</Text>
                  <Box bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="16px">
                    <VStack spacing="16px" align="stretch">
                      <Grid templateColumns="repeat(2, 1fr)" gap="12px">
                        <FormControl isRequired>
                          <FormLabel fontSize="10px" color="#7f8c9b" mb="4px">Parameter Name</FormLabel>
                          <Input value={currentParameter.name} onChange={(e) => setCurrentParameter(prev => ({ ...prev, name: e.target.value }))} placeholder="e.g., Hemoglobin" size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                        </FormControl>
                        <FormControl>
                          <FormLabel fontSize="10px" color="#7f8c9b" mb="4px">Unit</FormLabel>
                          <Input value={currentParameter.unit} onChange={(e) => setCurrentParameter(prev => ({ ...prev, unit: e.target.value }))} placeholder="e.g., g/dL" size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                        </FormControl>
                        <FormControl>
                          <FormLabel fontSize="10px" color="#7f8c9b" mb="4px">LOINC Code</FormLabel>
                          <Select value={currentParameter.loincCode} onChange={(e) => setCurrentParameter(prev => ({ ...prev, loincCode: e.target.value }))} placeholder="Select LOINC code" size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}>
                            {lonicCodes.map((code) => <option key={code.lonic_id} value={code.code}>{code.code} - {code.short_name || code.long_name}</option>)}
                          </Select>
                        </FormControl>
                        <FormControl isRequired>
                          <FormLabel fontSize="10px" color="#7f8c9b" mb="4px">Parameter Type</FormLabel>
                          <Select value={currentParameter.type} onChange={(e) => setCurrentParameter(prev => ({ ...prev, type: e.target.value, qualitativeOptions: [], categoricalOptions: [], semiQuantitativeOptions: [] }))} size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}>
                            {parameterTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                          </Select>
                        </FormControl>
                      </Grid>

                      {currentParameter.type === 'quantitative' && (
                        <Box>
                          <Text fontSize="11px" fontWeight="600" color="#5f6b7a" mb="8px">Reference Ranges</Text>
                          <Checkbox mb="12px" size="sm" isChecked={currentParameter.ranges?.useSameRange} onChange={(e) => setCurrentParameter(prev => ({ ...prev, ranges: { ...prev.ranges, useSameRange: e.target.checked } }))}>Use same range for all demographics</Checkbox>

                          {currentParameter.ranges?.useSameRange ? (
                            <Grid templateColumns="repeat(2, 1fr)" gap="12px">
                              <FormControl>
                                <FormLabel fontSize="10px" color="#7f8c9b" mb="4px">Min Value</FormLabel>
                                <Input size="sm" value={currentParameter.ranges?.adultMale?.min || ''} onChange={(e) => setCurrentParameter(prev => ({ ...prev, ranges: { ...prev.ranges, adultMale: { ...prev.ranges.adultMale, min: e.target.value } } }))} bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                              </FormControl>
                              <FormControl>
                                <FormLabel fontSize="10px" color="#7f8c9b" mb="4px">Max Value</FormLabel>
                                <Input size="sm" value={currentParameter.ranges?.adultMale?.max || ''} onChange={(e) => setCurrentParameter(prev => ({ ...prev, ranges: { ...prev.ranges, adultMale: { ...prev.ranges.adultMale, max: e.target.value } } }))} bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                              </FormControl>
                            </Grid>
                          ) : (
                            <Tabs variant="soft-rounded" colorScheme="blue" size="sm">
                              <TabList flexWrap="wrap" gap="4px" mb="8px">
                                <Tab fontSize="11px">Newborn</Tab><Tab fontSize="11px">Child M</Tab><Tab fontSize="11px">Child F</Tab>
                                <Tab fontSize="11px">Adult M</Tab><Tab fontSize="11px">Adult F</Tab><Tab fontSize="11px">Pregnant</Tab>
                                <Tab fontSize="11px">Senior M</Tab><Tab fontSize="11px">Senior F</Tab>
                              </TabList>
                              <TabPanels>
                                {['newborn', 'childMale', 'childFemale', 'adultMale', 'adultFemale', 'pregnantWomen', 'seniorCitizenMale', 'seniorCitizenFemale'].map((rangeKey) => (
                                  <TabPanel key={rangeKey} p="8px">
                                    <Grid templateColumns="repeat(2, 1fr)" gap="12px">
                                      <FormControl>
                                        <FormLabel fontSize="10px" color="#7f8c9b" mb="4px">Min</FormLabel>
                                        <Input size="sm" value={currentParameter.ranges?.[rangeKey]?.min || ''} onChange={(e) => setCurrentParameter(prev => ({ ...prev, ranges: { ...prev.ranges, [rangeKey]: { ...prev.ranges[rangeKey], min: e.target.value } } }))} bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                                      </FormControl>
                                      <FormControl>
                                        <FormLabel fontSize="10px" color="#7f8c9b" mb="4px">Max</FormLabel>
                                        <Input size="sm" value={currentParameter.ranges?.[rangeKey]?.max || ''} onChange={(e) => setCurrentParameter(prev => ({ ...prev, ranges: { ...prev.ranges, [rangeKey]: { ...prev.ranges[rangeKey], max: e.target.value } } }))} bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                                      </FormControl>
                                    </Grid>
                                  </TabPanel>
                                ))}
                              </TabPanels>
                            </Tabs>
                          )}
                        </Box>
                      )}

                      {(currentParameter.type === 'qualitative' || currentParameter.type === 'semi-quantitative' || currentParameter.type === 'categorical') && (
                        <Box>
                          <FormLabel fontSize="10px" color="#7f8c9b" mb="4px">{currentParameter.type === 'qualitative' ? 'Qualitative Options' : currentParameter.type === 'semi-quantitative' ? 'Semi-Quantitative Options' : 'Categorical Options'}</FormLabel>
                          <HStack>
                            <Input placeholder="Add option" value={currentParameter.newOption || ''} onChange={(e) => setCurrentParameter(prev => ({ ...prev, newOption: e.target.value }))} size="sm" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                            <Button size="sm" h="30px" px="12px" variant="outline" borderColor="#1a73e8" color="#1a73e8" borderRadius="6px" fontSize="12px" _hover={{ bg: "#eff6ff" }} onClick={() => {
                              if (currentParameter.newOption) {
                                const key = currentParameter.type === 'qualitative' ? 'qualitativeOptions' : currentParameter.type === 'semi-quantitative' ? 'semiQuantitativeOptions' : 'categoricalOptions';
                                setCurrentParameter(prev => ({ ...prev, [key]: [...(prev[key] || []), prev.newOption], newOption: '' }));
                              }
                            }}>Add</Button>
                          </HStack>
                          <HStack mt="8px" spacing="6px" flexWrap="wrap">
                            {(currentParameter.type === 'qualitative' ? currentParameter.qualitativeOptions : currentParameter.type === 'semi-quantitative' ? currentParameter.semiQuantitativeOptions : currentParameter.categoricalOptions)?.map((option, idx) => (
                              <Flex key={idx} align="center" bg="#f5f7fa" borderRadius="4px" pl="8px" pr="4px" py="2px">
                                <Text fontSize="11px" color="#2c3e50">{option}</Text>
                                <IconButton icon={<FaTimes size={9} />} size="xs" w="16px" h="16px" minW="16px" ml="4px" variant="ghost" color="#b0b8c4" _hover={{ color: "#dc2626" }} onClick={() => {
                                  const key = currentParameter.type === 'qualitative' ? 'qualitativeOptions' : currentParameter.type === 'semi-quantitative' ? 'semiQuantitativeOptions' : 'categoricalOptions';
                                  setCurrentParameter(prev => ({ ...prev, [key]: prev[key].filter((_, i) => i !== idx) }));
                                }} aria-label="Remove" />
                              </Flex>
                            ))}
                          </HStack>
                        </Box>
                      )}

                      <HStack pt="4px">
                        {editingParameterIndex === null ? (
                          <Button leftIcon={<AddIcon size={12} />} variant="outline" borderColor="#1a73e8" color="#1a73e8" _hover={{ bg: "#eff6ff" }} onClick={addParameter} size="sm" h="30px" px="12px" borderRadius="6px" fontSize="12px" fontWeight="500">Add Parameter</Button>
                        ) : (
                          <>
                            <Button bg="#0d9488" color="white" _hover={{ bg: "#0f766e" }} onClick={updateParameter} size="sm" h="30px" px="12px" borderRadius="6px" fontSize="12px" fontWeight="500">Update Parameter</Button>
                            <Button variant="outline" borderColor="#e8ecf1" color="#5f6b7a" _hover={{ bg: "#f8f9fb" }} onClick={cancelEditParameter} size="sm" h="30px" px="12px" borderRadius="6px" fontSize="12px" fontWeight="500">Cancel</Button>
                          </>
                        )}
                      </HStack>
                    </VStack>
                  </Box>

                  {formData.parameters.length > 0 && (
                    <Box mt="16px">
                      <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="8px">Current Parameters ({formData.parameters.length}):</Text>
                      <VStack spacing="6px" align="stretch">
                        {formData.parameters.map((param, index) => (
                          <Flex key={index} align="center" justify="space-between" p="8px" bg={editingParameterIndex === index ? "#f0fdf4" : "#f8f9fb"} border="1px solid" borderColor={editingParameterIndex === index ? "#bbf7d0" : "#e8ecf1"} borderRadius="6px">
                            <Text fontSize="12px" color="#2c3e50">
                              <strong>{param.name}</strong>{param.unit && ` (${param.unit})`}{param.type && ` - ${param.type}`}{param.loincCode && ` [${param.loincCode}]`}
                            </Text>
                            <HStack spacing="2px">
                              <IconButton icon={<EditIcon size={10} />} size="xs" w="20px" h="20px" minW="20px" variant="ghost" color="#7f8c9b" _hover={{ bg: "#e8f0fe", color: "#1a73e8" }} onClick={() => editParameter(index)} aria-label="Edit" />
                              <IconButton icon={<DeleteIcon size={10} />} size="xs" w="20px" h="20px" minW="20px" variant="ghost" color="#7f8c9b" _hover={{ bg: "#fef2f2", color: "#dc2626" }} onClick={() => removeParameter(index)} aria-label="Delete" />
                            </HStack>
                          </Flex>
                        ))}
                      </VStack>
                    </Box>
                  )}
                </Box>
              </VStack>
            </ModalBody>
            <ModalFooter bg="white" borderTop="1px solid #e8ecf1">
              <Button variant="ghost" mr="8px" onClick={onEditClose} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>Cancel</Button>
              <Button bg="#1a73e8" color="white" onClick={updateTest} size="sm" h="32px" px="16px" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#1557b0" }}>Update Test</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* View Test Modal */}
        <Modal isOpen={isViewOpen} onClose={onViewClose} size="2xl">
          <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
          <ModalContent borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
            <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="16px" px="20px">
              <Text fontSize="14px" fontWeight="600" color="#2c3e50">Test Details</Text>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody p="24px" bg="#F8FAFC">
              {editingTest && (
                <Stack spacing="16px">
                  <Box>
                    <Text fontSize="16px" fontWeight="700" color="#2c3e50" mb="4px">{editingTest.test_name}</Text>
                    <HStack spacing="12px" fontSize="12px" color="#7f8c9b">
                      <Text>Test ID: <strong>#{editingTest.test_id}</strong></Text>
                      {editingTest.category_id && <Text>Category: <strong>{categories.find(c => c.category_id === editingTest.category_id)?.category_name || 'N/A'}</strong></Text>}
                      <Text>Created: <strong>{editingTest.created_at ? new Date(editingTest.created_at).toLocaleDateString() : 'N/A'}</strong></Text>
                    </HStack>
                  </Box>
                  
                  <Divider borderColor="#e8ecf1" />
                  
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" mb="12px">Parameters</Text>
                    <VStack spacing="12px" align="stretch">
                      {editingTest.parameters && editingTest.parameters.length > 0 ? (
                        editingTest.parameters.map((param, index) => (
                          <Box key={index} bg="white" border="1px solid #e8ecf1" borderRadius="6px" p="12px">
                            <VStack align="stretch" spacing="8px">
                              <Flex justify="space-between" align="center">
                                <Box>
                                  <Text fontSize="13px" fontWeight="600" color="#2c3e50">{param.name}</Text>
                                  <HStack mt="4px" spacing="8px">
                                    {param.unit && <Flex bg="#e8f0fe" borderRadius="4px" px="6px" py="1px"><Text fontSize="10px" color="#1a73e8" fontWeight="500">Unit: {param.unit}</Text></Flex>}
                                    {param.type && <Flex bg="#f5f3ff" borderRadius="4px" px="6px" py="1px"><Text fontSize="10px" color="#7c3aed" fontWeight="500">Type: {param.type}</Text></Flex>}
                                    {param.loincCode && <Flex bg="#e6f6f4" borderRadius="4px" px="6px" py="1px"><Text fontSize="10px" color="#0d9488" fontWeight="500">LOINC: {param.loincCode}</Text></Flex>}
                                  </HStack>
                                </Box>
                                <Text fontSize="10px" color="#b0b8c4">#{index + 1}</Text>
                              </Flex>
                              
                              {param.type === 'quantitative' && param.ranges && (
                                <Box mt="4px">
                                  <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="4px">Reference Ranges</Text>
                                  <SimpleGrid columns={2} spacing="6px">
                                    {param.ranges.newborn && (param.ranges.newborn.min || param.ranges.newborn.max) && <Flex justify="space-between" bg="#F8FAFC" p="6px" borderRadius="4px" border="1px solid #e8ecf1"><Text fontSize="11px" color="#7f8c9b">Newborn</Text><Text fontSize="11px" color="#2c3e50" fontWeight="500">{param.ranges.newborn.min || '—'} - {param.ranges.newborn.max || '—'}</Text></Flex>}
                                    {param.ranges.childMale && (param.ranges.childMale.min || param.ranges.childMale.max) && <Flex justify="space-between" bg="#F8FAFC" p="6px" borderRadius="4px" border="1px solid #e8ecf1"><Text fontSize="11px" color="#7f8c9b">Child Male</Text><Text fontSize="11px" color="#2c3e50" fontWeight="500">{param.ranges.childMale.min || '—'} - {param.ranges.childMale.max || '—'}</Text></Flex>}
                                    {param.ranges.childFemale && (param.ranges.childFemale.min || param.ranges.childFemale.max) && <Flex justify="space-between" bg="#F8FAFC" p="6px" borderRadius="4px" border="1px solid #e8ecf1"><Text fontSize="11px" color="#7f8c9b">Child Female</Text><Text fontSize="11px" color="#2c3e50" fontWeight="500">{param.ranges.childFemale.min || '—'} - {param.ranges.childFemale.max || '—'}</Text></Flex>}
                                    {param.ranges.adultMale && (param.ranges.adultMale.min || param.ranges.adultMale.max) && <Flex justify="space-between" bg="#F8FAFC" p="6px" borderRadius="4px" border="1px solid #e8ecf1"><Text fontSize="11px" color="#7f8c9b">Adult Male</Text><Text fontSize="11px" color="#2c3e50" fontWeight="500">{param.ranges.adultMale.min || '—'} - {param.ranges.adultMale.max || '—'}</Text></Flex>}
                                    {param.ranges.adultFemale && (param.ranges.adultFemale.min || param.ranges.adultFemale.max) && <Flex justify="space-between" bg="#F8FAFC" p="6px" borderRadius="4px" border="1px solid #e8ecf1"><Text fontSize="11px" color="#7f8c9b">Adult Female</Text><Text fontSize="11px" color="#2c3e50" fontWeight="500">{param.ranges.adultFemale.min || '—'} - {param.ranges.adultFemale.max || '—'}</Text></Flex>}
                                    {param.ranges.pregnantWomen && (param.ranges.pregnantWomen.min || param.ranges.pregnantWomen.max) && <Flex justify="space-between" bg="#F8FAFC" p="6px" borderRadius="4px" border="1px solid #e8ecf1"><Text fontSize="11px" color="#7f8c9b">Pregnant</Text><Text fontSize="11px" color="#2c3e50" fontWeight="500">{param.ranges.pregnantWomen.min || '—'} - {param.ranges.pregnantWomen.max || '—'}</Text></Flex>}
                                    {param.ranges.seniorCitizenMale && (param.ranges.seniorCitizenMale.min || param.ranges.seniorCitizenMale.max) && <Flex justify="space-between" bg="#F8FAFC" p="6px" borderRadius="4px" border="1px solid #e8ecf1"><Text fontSize="11px" color="#7f8c9b">Senior Male</Text><Text fontSize="11px" color="#2c3e50" fontWeight="500">{param.ranges.seniorCitizenMale.min || '—'} - {param.ranges.seniorCitizenMale.max || '—'}</Text></Flex>}
                                    {param.ranges.seniorCitizenFemale && (param.ranges.seniorCitizenFemale.min || param.ranges.seniorCitizenFemale.max) && <Flex justify="space-between" bg="#F8FAFC" p="6px" borderRadius="4px" border="1px solid #e8ecf1"><Text fontSize="11px" color="#7f8c9b">Senior Female</Text><Text fontSize="11px" color="#2c3e50" fontWeight="500">{param.ranges.seniorCitizenFemale.min || '—'} - {param.ranges.seniorCitizenFemale.max || '—'}</Text></Flex>}
                                  </SimpleGrid>
                                  {param.ranges.useSameRange && <Text fontSize="10px" color="#b0b8c4" fontStyle="italic" mt="4px">* Same range used for all demographics</Text>}
                                </Box>
                              )}
                              
                              {param.type === 'qualitative' && param.qualitativeOptions && param.qualitativeOptions.length > 0 && (
                                <Box mt="4px">
                                  <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="4px">Options</Text>
                                  <HStack spacing="6px" flexWrap="wrap">
                                    {param.qualitativeOptions.map((option, idx) => <Flex key={idx} bg="#f0fdf4" borderRadius="4px" px="8px" py="2px"><Text fontSize="11px" color="#0d9488" fontWeight="500">{option}</Text></Flex>)}
                                  </HStack>
                                </Box>
                              )}
                              
                              {param.type === 'semi-quantitative' && param.semiQuantitativeOptions && param.semiQuantitativeOptions.length > 0 && (
                                <Box mt="4px">
                                  <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="4px">Options</Text>
                                  <HStack spacing="6px" flexWrap="wrap">
                                    {param.semiQuantitativeOptions.map((option, idx) => <Flex key={idx} bg="#fff7ed" borderRadius="4px" px="8px" py="2px"><Text fontSize="11px" color="#ea580c" fontWeight="500">{option}</Text></Flex>)}
                                  </HStack>
                                </Box>
                              )}
                              
                              {param.type === 'categorical' && param.categoricalOptions && param.categoricalOptions.length > 0 && (
                                <Box mt="4px">
                                  <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600" mb="4px">Options</Text>
                                  <HStack spacing="6px" flexWrap="wrap">
                                    {param.categoricalOptions.map((option, idx) => <Flex key={idx} bg="#f5f3ff" borderRadius="4px" px="8px" py="2px"><Text fontSize="11px" color="#7c3aed" fontWeight="500">{option}</Text></Flex>)}
                                  </HStack>
                                </Box>
                              )}
                            </VStack>
                          </Box>
                        ))
                      ) : (
                        <Text color="#7f8c9b" fontSize="12px" textAlign="center" py="16px">No parameters defined</Text>
                      )}
                    </VStack>
                  </Box>
                </Stack>
              )}
            </ModalBody>
            <ModalFooter bg="white" borderTop="1px solid #e8ecf1">
              <Button bg="#1a73e8" color="white" onClick={onViewClose} size="sm" h="32px" px="16px" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#1557b0" }}>Close</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

export default MasterLabTests;