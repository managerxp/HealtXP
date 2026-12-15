import React, { useState, useEffect } from 'react';
import {
  Box, Container, Heading, VStack, HStack, FormControl, FormLabel,
  Input, Select, Button, Table, Thead, Tbody, Tr, Th, Td, IconButton,
  useToast, Grid, GridItem, Divider, Text, Modal, ModalOverlay,
  ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  useDisclosure, NumberInput, NumberInputField, Checkbox, Tabs, TabList,
  TabPanels, Tab, TabPanel, Flex
} from '@chakra-ui/react';
import { AddIcon, DeleteIcon, EditIcon, CopyIcon, ArrowBackIcon } from '@chakra-ui/icons';
import { FaFlask, FaTimes } from 'react-icons/fa';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

const LabTestManager = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [lonicCodes, setLonicCodes] = useState([]);
  const [lonicClasses, setLonicClasses] = useState([]);
  const [selectedLonicClass, setSelectedLonicClass] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [testName, setTestName] = useState('');
  const [parameters, setParameters] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingLonicCodes, setLoadingLonicCodes] = useState(false);
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [currentParameter, setCurrentParameter] = useState(null);
  const [editingIndex, setEditingIndex] = useState(-1);

  const hospital_id = user?.hospital_id;

  const parameterTypes = [
    { value: 'quantitative', label: 'Quantitative' },
    { value: 'qualitative', label: 'Qualitative' },
    { value: 'semi-quantitative', label: 'Semi-Quantitative' },
    { value: 'categorical', label: 'Categorical' },
  ];

  const rangesConfig = [
    { key: 'newborn', label: 'Newborn' },
    { key: 'childMale', label: 'Child Male' },
    { key: 'childFemale', label: 'Child Female' },
    { key: 'adultMale', label: 'Adult Male' },
    { key: 'adultFemale', label: 'Adult Female' },
    { key: 'pregnantWomen', label: 'Pregnant Women' },
    { key: 'seniorCitizenMale', label: 'Senior Male' },
    { key: 'seniorCitizenFemale', label: 'Senior Female' },
  ];

  useEffect(() => {
    fetchCategories();
    fetchLonicClassesList();
  }, []);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${BaseUrl}/lab-test-category/?hospital_id=${hospital_id}`);
      setCategories(response.data.data || []);
    } catch (error) {
      toast({ title: 'Error fetching categories', description: error.response?.data?.error || error.message, status: 'error', duration: 3000 });
    } finally {
      setLoading(false);
    }
  };

  const fetchLonicClassesList = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/lonic-codes`, { params: { limit: 1000 } });
      const codes = response.data.data || [];
      const uniqueClasses = [...new Set(codes.map(code => code.class).filter(Boolean))];
      setLonicClasses(uniqueClasses.sort());
    } catch (error) {
      console.error('Error fetching LOINC classes:', error);
    }
  };

  const fetchLonicCodesByClass = async (className) => {
    if (!className) { setLonicCodes([]); return; }
    setLoadingLonicCodes(true);
    try {
      const response = await axios.get(`${BaseUrl}/lonic-codes/by-class`, { params: { class: className, limit: 500 } });
      setLonicCodes(response.data.data || []);
    } catch (error) {
      toast({ title: 'Error fetching LOINC codes', status: 'error', duration: 3000 });
    } finally {
      setLoadingLonicCodes(false);
    }
  };

  const handleLonicClassChange = (className) => {
    setSelectedLonicClass(className);
    fetchLonicCodesByClass(className);
    if (currentParameter) setCurrentParameter({ ...currentParameter, loincCode: '' });
  };

  const handleAddParameter = () => {
    setCurrentParameter({
      name: '', type: 'quantitative', unit: '', loincCode: '',
      qualitativeOptions: [], categoricalOptions: [], semiQuantitativeOptions: [],
      ranges: {
        newborn: { min: '', max: '' }, childMale: { min: '', max: '' }, childFemale: { min: '', max: '' },
        adultMale: { min: '', max: '' }, adultFemale: { min: '', max: '' }, pregnantWomen: { min: '', max: '' },
        seniorCitizenMale: { min: '', max: '' }, seniorCitizenFemale: { min: '', max: '' }, useSameRange: false,
      },
    });
    setEditingIndex(-1);
    onOpen();
  };

  const handleEditParameter = (index) => {
    setCurrentParameter({ ...parameters[index] });
    setEditingIndex(index);
    onOpen();
  };

  const handleDeleteParameter = (index) => {
    setParameters(parameters.filter((_, i) => i !== index));
    toast({ title: 'Parameter deleted', status: 'info', duration: 2000 });
  };

  const handleCopyParameter = (index) => {
    setParameters([...parameters, { ...parameters[index], name: `${parameters[index].name} (Copy)` }]);
    toast({ title: 'Parameter copied', status: 'success', duration: 2000 });
  };

  const handleSaveParameter = () => {
    if (!currentParameter.name) {
      toast({ title: 'Parameter name is required', status: 'error', duration: 2000 });
      return;
    }
    if (editingIndex === -1) setParameters([...parameters, currentParameter]);
    else {
      const updated = [...parameters];
      updated[editingIndex] = currentParameter;
      setParameters(updated);
    }
    setSelectedLonicClass('');
    setLonicCodes([]);
    onClose();
  };

  const handleModalClose = () => {
    setSelectedLonicClass('');
    setLonicCodes([]);
    onClose();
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
            if (range && (range.min !== '' || range.max !== '')) cleanedRanges[rangeType] = range;
          }
        });
        cleanedParam.ranges = cleanedRanges;
      }
      return cleanedParam;
    });
  };

  const handleSubmitTest = async () => {
    if (!testName || !selectedCategory || parameters.length === 0) {
      toast({ title: 'Please fill all fields and add at least one parameter', status: 'error', duration: 3000 });
      return;
    }
    setLoading(true);
    try {
      const cleanedParameters = cleanParameterRanges(parameters);
      await axios.post(`${BaseUrl}/lab-test-master/create`, {
        hospital_id, test_name: testName, category_id: parseInt(selectedCategory), parameters: cleanedParameters,
      });
      toast({ title: 'Test created successfully', status: 'success', duration: 3000 });
      setTestName(''); setSelectedCategory(''); setParameters([]);
      setTimeout(() => navigate('/master-lab-tests'), 1000);
    } catch (error) {
      toast({ title: 'Error creating test', description: error.response?.data?.error || error.message, status: 'error', duration: 3000 });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box bg="#F1F1F1" minH="100vh">
      <Container maxW="1400px" px="24px" py="24px">
        <VStack spacing="16px" align="stretch">
          {/* Header */}
          <Flex justify="space-between" align="center" mb="4px" pb="16px" borderBottom="1px solid #EFEFEF">
            <Box>
              <Flex align="center" gap="10px" mb="4px">
                <Box bg="#F0EEFE" p="8px" borderRadius="6px"><FaFlask size={16} color="#111111" /></Box>
                <Heading fontSize="18px" fontWeight="600" color="#161616">Lab Test Manager</Heading>
              </Flex>
              <Text fontSize="13px" color="var(--hx-muted)">Create and manage laboratory tests with parameters</Text>
            </Box>
            <Button leftIcon={<ArrowBackIcon size={12} />} variant="outline" size="sm" h="32px" px="14px" borderColor="var(--hx-line-soft)" color="var(--hx-ink-2)" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-surface-2)" }} onClick={() => navigate('/master-lab-tests')}>Back to List</Button>
          </Flex>

          {/* Main Form */}
          <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
            <Flex px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">Test Information</Text>
            </Flex>
            <Box p="16px">
              <Grid templateColumns="repeat(2, 1fr)" gap="16px">
                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Test Name</FormLabel>
                  <Input value={testName} onChange={(e) => setTestName(e.target.value)} placeholder="Enter test name" size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                </FormControl>
                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Test Category</FormLabel>
                  <Select placeholder="Select category" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                    {categories.map((category) => <option key={category.category_id} value={category.category_id}>{category.category_name}</option>)}
                  </Select>
                </FormControl>
              </Grid>
            </Box>
          </Box>

          {/* Parameters Section */}
          <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
            <Flex justify="space-between" align="center" px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)">Test Parameters</Text>
              <Button leftIcon={<AddIcon size={12} />} bg="var(--hx-accent)" color="white" size="sm" h="28px" px="12px" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={handleAddParameter}>Add Parameter</Button>
            </Flex>
            <Box p={parameters.length === 0 ? 6 : 0}>
              {parameters.length === 0 ? (
                <Flex justify="center" align="center" h="150px" flexDirection="column">
                  <Text fontSize="13px" color="var(--hx-muted)">No parameters added. Click "Add Parameter" to create test parameters.</Text>
                </Flex>
              ) : (
                <Box overflowX="auto">
                  <Table variant="simple" size="sm">
                    <Thead bg="#fafbfc">
                      <Tr>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Parameter Name</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Type</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Unit</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">LOINC</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Ranges/Options</Th>
                        <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Actions</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {parameters.map((param, index) => (
                        <Tr key={index} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                          <Td fontSize="13px" fontWeight="600" color="var(--hx-ink)">{param.name}</Td>
                          <Td>
                            <Flex bg="#f5f3ff" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                              <Text fontSize="13px" fontWeight="500" color="var(--hx-accent-ink)">{param.type}</Text>
                            </Flex>
                          </Td>
                          <Td fontSize="13px" color="var(--hx-ink-2)">{param.unit || '—'}</Td>
                          <Td fontSize="13px" color="var(--hx-ink-2)">{param.loincCode || '—'}</Td>
                          <Td fontSize="13px" color="var(--hx-ink-2)" maxW="250px" isTruncated>
                            {param.type === 'quantitative' ? 'Multiple ranges configured' : 
                             param.type === 'qualitative' ? param.qualitativeOptions?.join(', ') : 
                             param.type === 'semi-quantitative' ? param.semiQuantitativeOptions?.join(', ') : 
                             param.categoricalOptions?.join(', ')}
                          </Td>
                          <Td>
                            <HStack spacing="2px" justify="flex-end">
                              <IconButton icon={<EditIcon size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#6B6B75" borderRadius="6px" _hover={{ bg: "#F0EEFE", color: "#111111" }} onClick={() => handleEditParameter(index)} aria-label="Edit" />
                              <IconButton icon={<CopyIcon size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#6B6B75" borderRadius="6px" _hover={{ bg: "#f0fdf4", color: "#166534" }} onClick={() => handleCopyParameter(index)} aria-label="Copy" />
                              <IconButton icon={<DeleteIcon size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#6B6B75" borderRadius="6px" _hover={{ bg: "#fef2f2", color: "#B91C1C" }} onClick={() => handleDeleteParameter(index)} aria-label="Delete" />
                            </HStack>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              )}
            </Box>
          </Box>

          {/* Submit Button */}
          <Flex justify="flex-end" gap="8px" mt="4px">
            <Button variant="ghost" onClick={() => { setTestName(''); setSelectedCategory(''); setParameters([]); }} isDisabled={loading} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" fontWeight="500" color="var(--hx-ink-2)" _hover={{ bg: "var(--hx-surface-2)" }}>Reset</Button>
            <Button bg="var(--hx-accent)" color="white" onClick={handleSubmitTest} isLoading={loading} loadingText="Creating..." size="sm" h="32px" px="16px" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }}>Create Test</Button>
          </Flex>
        </VStack>

        {/* Parameter Modal */}
        <Modal isOpen={isOpen} onClose={handleModalClose} size="4xl">
          <ModalOverlay bg="rgba(0,0,0,0.1)" />
          <ModalContent borderRadius="8px" border="1px solid #EFEFEF" overflow="hidden">
            <ModalHeader bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px">
              <Text fontSize="14px" fontWeight="600" color="#161616">{editingIndex === -1 ? 'Add Parameter' : 'Edit Parameter'}</Text>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody p="24px" bg="#F1F1F1">
              <VStack spacing="20px" align="stretch">
                <Grid templateColumns="repeat(2, 1fr)" gap="16px">
                  <FormControl isRequired>
                    <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Parameter Name</FormLabel>
                    <Input value={currentParameter?.name || ''} onChange={(e) => setCurrentParameter({ ...currentParameter, name: e.target.value })} placeholder="e.g., Hemoglobin" size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Unit</FormLabel>
                    <Input value={currentParameter?.unit || ''} onChange={(e) => setCurrentParameter({ ...currentParameter, unit: e.target.value })} placeholder="e.g., g/dL" size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">LOINC Class</FormLabel>
                    <Select value={selectedLonicClass} onChange={(e) => handleLonicClassChange(e.target.value)} placeholder="Select LOINC class" size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                      {lonicClasses.map((cls) => <option key={cls} value={cls}>{cls}</option>)}
                    </Select>
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">LOINC Code</FormLabel>
                    <Select value={currentParameter?.loincCode || ''} onChange={(e) => setCurrentParameter({ ...currentParameter, loincCode: e.target.value })} placeholder={selectedLonicClass ? "Select LOINC code" : "Select class first"} isDisabled={!selectedLonicClass || loadingLonicCodes} size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                      {loadingLonicCodes ? <option>Loading...</option> : lonicCodes.map((code) => <option key={code.lonic_id} value={code.code}>{code.code} - {code.short_name || code.long_name}</option>)}
                    </Select>
                  </FormControl>
                  <FormControl isRequired>
                    <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Parameter Type</FormLabel>
                    <Select value={currentParameter?.type || 'quantitative'} onChange={(e) => setCurrentParameter({ ...currentParameter, type: e.target.value, qualitativeOptions: [], categoricalOptions: [], semiQuantitativeOptions: [] })} size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }}>
                      {parameterTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                    </Select>
                  </FormControl>
                </Grid>

                {currentParameter?.type === 'quantitative' && (
                  <Box>
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-ink-2)" mb="12px">Reference Ranges</Text>
                    <Checkbox mb="12px" size="sm" isChecked={currentParameter?.ranges?.useSameRange} onChange={(e) => setCurrentParameter({ ...currentParameter, ranges: { ...currentParameter.ranges, useSameRange: e.target.checked } })}>Use same range for all demographics</Checkbox>

                    {currentParameter?.ranges?.useSameRange ? (
                      <Grid templateColumns="repeat(2, 1fr)" gap="12px">
                        <FormControl>
                          <FormLabel fontSize="13px" color="var(--hx-muted)" mb="4px">Min Value</FormLabel>
                          <Input size="sm" value={currentParameter?.ranges?.adultMale?.min || ''} onChange={(e) => setCurrentParameter({ ...currentParameter, ranges: { ...currentParameter.ranges, adultMale: { ...currentParameter.ranges.adultMale, min: e.target.value } } })} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                        </FormControl>
                        <FormControl>
                          <FormLabel fontSize="13px" color="var(--hx-muted)" mb="4px">Max Value</FormLabel>
                          <Input size="sm" value={currentParameter?.ranges?.adultMale?.max || ''} onChange={(e) => setCurrentParameter({ ...currentParameter, ranges: { ...currentParameter.ranges, adultMale: { ...currentParameter.ranges.adultMale, max: e.target.value } } })} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                        </FormControl>
                      </Grid>
                    ) : (
                      <Tabs variant="soft-rounded" colorScheme="blue" size="sm">
                        <TabList flexWrap="wrap" gap="4px" mb="12px">
                          {rangesConfig.map(r => <Tab key={r.key} fontSize="13px">{r.label}</Tab>)}
                        </TabList>
                        <TabPanels>
                          {rangesConfig.map(r => (
                            <TabPanel key={r.key} p="8px">
                              <Grid templateColumns="repeat(2, 1fr)" gap="12px">
                                <FormControl>
                                  <FormLabel fontSize="13px" color="var(--hx-muted)" mb="4px">Min Value</FormLabel>
                                  <Input size="sm" value={currentParameter?.ranges?.[r.key]?.min || ''} onChange={(e) => setCurrentParameter({ ...currentParameter, ranges: { ...currentParameter.ranges, [r.key]: { ...currentParameter.ranges[r.key], min: e.target.value } } })} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                                </FormControl>
                                <FormControl>
                                  <FormLabel fontSize="13px" color="var(--hx-muted)" mb="4px">Max Value</FormLabel>
                                  <Input size="sm" value={currentParameter?.ranges?.[r.key]?.max || ''} onChange={(e) => setCurrentParameter({ ...currentParameter, ranges: { ...currentParameter.ranges, [r.key]: { ...currentParameter.ranges[r.key], max: e.target.value } } })} bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                                </FormControl>
                              </Grid>
                            </TabPanel>
                          ))}
                        </TabPanels>
                      </Tabs>
                    )}
                  </Box>
                )}

                {(currentParameter?.type === 'qualitative' || currentParameter?.type === 'semi-quantitative' || currentParameter?.type === 'categorical') && (
                  <Box>
                    <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">{currentParameter.type === 'qualitative' ? 'Qualitative Options' : currentParameter.type === 'semi-quantitative' ? 'Semi-Quantitative Options' : 'Categorical Options'}</FormLabel>
                    <HStack>
                      <Input placeholder="Add option" value={currentParameter?.newOption || ''} onChange={(e) => setCurrentParameter({ ...currentParameter, newOption: e.target.value })} size="sm" bg="white" borderColor="var(--hx-line-soft)" borderRadius="6px" fontSize="13px" _hover={{ borderColor: "var(--hx-line)" }} _focus={{ borderColor: "var(--hx-accent)", boxShadow: "0 0 0 1px var(--hx-ink)" }} />
                      <Button size="sm" h="30px" px="12px" variant="outline" borderColor="var(--hx-accent)" color="var(--hx-ink)" borderRadius="6px" fontSize="13px" _hover={{ bg: "var(--hx-accent-soft)" }} onClick={() => {
                        if (currentParameter.newOption) {
                          const key = currentParameter.type === 'qualitative' ? 'qualitativeOptions' : currentParameter.type === 'semi-quantitative' ? 'semiQuantitativeOptions' : 'categoricalOptions';
                          setCurrentParameter({ ...currentParameter, [key]: [...(currentParameter[key] || []), currentParameter.newOption], newOption: '' });
                        }
                      }}>Add</Button>
                    </HStack>
                    <HStack mt="8px" spacing="6px" flexWrap="wrap">
                      {(currentParameter.type === 'qualitative' ? currentParameter.qualitativeOptions : currentParameter.type === 'semi-quantitative' ? currentParameter.semiQuantitativeOptions : currentParameter.categoricalOptions)?.map((option, idx) => (
                        <Flex key={idx} align="center" bg="#f5f7fa" borderRadius="4px" pl="8px" pr="4px" py="2px">
                          <Text fontSize="13px" color="var(--hx-ink)">{option}</Text>
                          <IconButton icon={<FaTimes size={9} />} size="xs" w="16px" h="16px" minW="16px" ml="4px" variant="ghost" color="#b0b8c4" _hover={{ color: "#B91C1C" }} onClick={() => {
                            const key = currentParameter.type === 'qualitative' ? 'qualitativeOptions' : currentParameter.type === 'semi-quantitative' ? 'semiQuantitativeOptions' : 'categoricalOptions';
                            setCurrentParameter({ ...currentParameter, [key]: currentParameter[key].filter((_, i) => i !== idx) });
                          }} aria-label="Remove" />
                        </Flex>
                      ))}
                    </HStack>
                  </Box>
                )}
              </VStack>
            </ModalBody>
            <ModalFooter bg="white" borderTop="1px solid #EFEFEF">
              <Button variant="ghost" mr="8px" onClick={handleModalClose} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" fontWeight="500" color="var(--hx-ink-2)" _hover={{ bg: "var(--hx-surface-2)" }}>Cancel</Button>
              <Button bg="var(--hx-accent)" color="white" onClick={handleSaveParameter} size="sm" h="32px" px="16px" borderRadius="6px" fontSize="13px" fontWeight="500" _hover={{ bg: "var(--hx-accent-hover)" }}>{editingIndex === -1 ? 'Add Parameter' : 'Update Parameter'}</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

export default LabTestManager;