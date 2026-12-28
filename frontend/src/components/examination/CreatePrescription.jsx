import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Box,
  VStack,
  HStack,
  Flex,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Button,
  Heading,
  useToast,
  Text,
  Alert,
  AlertIcon,
  CloseButton,
  Badge,
  Container,
  IconButton,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Stack,
  Card,
  Divider,
  Collapse,
  Switch,
  Icon,
  Checkbox
} from '@chakra-ui/react';
import { ChevronLeftIcon, AddIcon, DeleteIcon, ChevronDownIcon } from '@chakra-ui/icons';
import { useAuth } from '../../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

const CreatePrescription = ({ onSuccess }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { id } = useParams();
  const [loading, setLoading] = useState(false);
  const [showAlert, setShowAlert] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);
  const [existingPrescriptions, setExistingPrescriptions] = useState([]);
  const [fetchingPrescriptions, setFetchingPrescriptions] = useState(false);
  const [showLifestyle, setShowLifestyle] = useState(false); // Collapsible state for Diet/Exercise
  
  const toast = useToast();
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const empId = user?.id;

  const emptyMedicine = { 
    drug_id: '', 
    drug_name: '', 
    generic_name: '', 
    dosage: '', 
    frequency: '', 
    quantity: '', 
    no_of_days: '', 
    food_timing: '', 
    instructions: '', 
    medicine_type: 'tablet' 
  };

  const [formData, setFormData] = useState({
    hospital_id: hospitalId,
    casesheet_id: '',
    prescribed_by: empId || '',
    medicines: [{ ...emptyMedicine }],
    diet_items: [{ food_item: '', description: '' }],
    exercise_items: [{ exercise_name: '', frequency: '', duration: '', intensity: 'moderate', instructions: '' }],
    medicine_issued: false,
    diagnosis: '',
    rx: '',
    tx: '',
    instructions: ''
  });

  const prescriptionData = location.state?.prescriptionData || JSON.parse(sessionStorage.getItem('prescriptionData') || 'null');

  useEffect(() => {
    if (id) {
      setIsEditMode(true);
      fetchPrescriptionForEdit(id);
    }
    if (prescriptionData) {
      setFormData(prev => ({
        ...prev,
        hospital_id: hospitalId,
        casesheet_id: prescriptionData.casesheet_id,
        prescribed_by: empId || '',
        diagnosis: prescriptionData.daiagnosis || prescriptionData.pre_daignosis || ''
      }));
      sessionStorage.removeItem('prescriptionData');
      fetchExistingPrescriptions(prescriptionData.casesheet_id);
    }
  }, [id, prescriptionData, hospitalId, empId]);

  const fetchExistingPrescriptions = async (casesheetId) => {
    try {
      setFetchingPrescriptions(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/prescriptions/casesheet/${casesheetId}?hospital_id=${hospitalId}`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      if (response.ok) {
        const data = await response.json();
        if (data.success) setExistingPrescriptions(data.data || []);
      }
    } catch (error) {
      console.error('Error fetching:', error);
    } finally {
      setFetchingPrescriptions(false);
    }
  };

  const fetchPrescriptionForEdit = async (prescriptionId) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/prescriptions/${prescriptionId}?hospital_id=${hospitalId}`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          const p = data.data;
          setFormData({
            hospital_id: hospitalId,
            casesheet_id: p.casesheet_id,
            prescribed_by: p.prescribed_by || empId || '',
            medicines: p.medicine || [{ ...emptyMedicine }],
            diet_items: p.preferred_diet || [{ food_item: '', description: '' }],
            exercise_items: p.preferred_excersise || [{ exercise_name: '', frequency: '', duration: '', intensity: 'moderate', instructions: '' }],
            medicine_issued: p.medicine_issued || false,
            diagnosis: p.medications?.diagnosis || '',
            rx: p.medications?.rx || '',
            tx: p.medications?.tx || '',
            instructions: p.instructions || ''
          });
        }
      }
    } catch (error) {
      toast({ title: 'Error fetching prescription', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  // Form Handlers
  const addMedicine = () => setFormData(prev => ({ ...prev, medicines: [...prev.medicines, { ...emptyMedicine }] }));
  const removeMedicine = (index) => formData.medicines.length > 1 && setFormData(prev => ({ ...prev, medicines: prev.medicines.filter((_, i) => i !== index) }));
  
  const updateMedicine = (index, field, value) => {
    setFormData(prev => ({
      ...prev,
      medicines: prev.medicines.map((med, i) => i === index ? { ...med, [field]: value } : med)
    }));
  };

  const handleMedicineDetailChange = (index, field, value) => {
    updateMedicine(index, field, value);
    if (['generic_name', 'dosage', 'medicine_type'].includes(field)) {
      const med = formData.medicines[index];
      const updated = { ...med, [field]: value };
      const gName = updated.generic_name || '';
      const dosage = updated.dosage || '';
      const mType = updated.medicine_type || '';
      let dName = gName;
      if (dosage) dName += ` - ${dosage}`;
      if (mType) dName += ` - ${mType}`;
      updateMedicine(index, 'drug_name', dName);
    }
  };

  const addDietItem = () => setFormData(prev => ({ ...prev, diet_items: [...prev.diet_items, { food_item: '', description: '' }] }));
  const removeDietItem = (index) => formData.diet_items.length > 1 && setFormData(prev => ({ ...prev, diet_items: prev.diet_items.filter((_, i) => i !== index) }));
  const updateDietItem = (index, field, value) => setFormData(prev => ({ ...prev, diet_items: prev.diet_items.map((it, i) => i === index ? { ...it, [field]: value } : it) }));

  const addExerciseItem = () => setFormData(prev => ({ ...prev, exercise_items: [...prev.exercise_items, { exercise_name: '', frequency: '', duration: '', intensity: 'moderate', instructions: '' }] }));
  const removeExerciseItem = (index) => formData.exercise_items.length > 1 && setFormData(prev => ({ ...prev, exercise_items: prev.exercise_items.filter((_, i) => i !== index) }));
  const updateExerciseItem = (index, field, value) => setFormData(prev => ({ ...prev, exercise_items: prev.exercise_items.map((it, i) => i === index ? { ...it, [field]: value } : it) }));

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setLoading(true);
    try {
      const filteredMedicines = formData.medicines.filter(med => med.generic_name);
      if (filteredMedicines.length === 0) {
        toast({ title: 'Error', description: 'Please add at least one medicine', status: 'error', duration: 3000, isClosable: true });
        setLoading(false); return;
      }

      const submitData = {
        hospital_id: parseInt(formData.hospital_id),
        casesheet_id: parseInt(formData.casesheet_id),
        prescribed_by: parseInt(formData.prescribed_by || empId),
        medicine: filteredMedicines,
        preferred_diet: formData.diet_items.filter(item => item.food_item),
        preferred_excersise: formData.exercise_items.filter(item => item.exercise_name),
        medicine_issued: formData.medicine_issued,
        medications: { diagnosis: formData.diagnosis || '', rx: formData.rx || '', tx: formData.tx || '' },
        instructions: formData.instructions || ''
      };

      const token = localStorage.getItem('token');
      const url = isEditMode ? `${BaseUrl}/prescriptions/${id}` : `${BaseUrl}/prescriptions/create`;
      const method = isEditMode ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(submitData)
      });

      const data = await response.json();
      if (response.ok && data.success) {
        toast({ title: 'Success', description: `Prescription ${isEditMode ? 'updated' : 'created'}`, status: 'success', duration: 3000, isClosable: true });
        if (formData.casesheet_id) await fetchExistingPrescriptions(formData.casesheet_id);
        if (!isEditMode) {
          setFormData(prev => ({ ...prev, medicines: [{ ...emptyMedicine }], diagnosis: '', rx: '', tx: '', instructions: '' }));
        }
        onSuccess?.();
      } else {
        throw new Error(data.message || 'Failed to save');
      }
    } catch (error) {
      toast({ title: 'Error', description: error.message, status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => dateString ? new Date(dateString).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A';
  // drug warnings: re-checked a moment after the medicine list changes; a major one must be acknowledged before saving
  const [warnings, setWarnings] = useState([]);
  const [seenWarnings, setSeenWarnings] = useState(false);
  const medKey = formData.medicines.map(m => m.generic_name || m.drug_name).filter(Boolean).join('|');
  useEffect(() => {
    setSeenWarnings(false);
    if (!medKey) { setWarnings([]); return; }
    const t = setTimeout(() => {
      fetch(`${BaseUrl}/drug-check`, { method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ medicines: medKey.split('|'), allergies: prescriptionData?.allergies || '', current: prescriptionData?.current_medications || '' }) })
        .then(r => r.json()).then(d => setWarnings(d.warnings || [])).catch(() => setWarnings([]));
    }, 500);
    return () => clearTimeout(t);
  }, [medKey]);
  const hasMajor = warnings.some(w => w.severity === 'major');
  const isFormValid = formData.casesheet_id && formData.medicines.some(med => med.generic_name) && (formData.prescribed_by || empId) && (!hasMajor || seenWarnings);

  // Quick add common meds
  const commonMeds = ["Paracetamol 500mg", "Amoxicillin 500mg", "Pantoprazole 40mg", "Ibuprofen 400mg", "Cetirizine 10mg"];
  const handleQuickAdd = (medName) => {
    const parts = medName.split(' ');
    const dosage = parts.find(p => p.includes('mg')) || '';
    const generic = parts.filter(p => !p.includes('mg')).join(' ');
    
    setFormData(prev => ({
      ...prev,
      medicines: [...prev.medicines, { ...emptyMedicine, generic_name: generic, dosage: dosage, drug_name: medName, medicine_type: 'tablet' }]
    }));
  };

  return (
    <Box bg="#F7F8FC" minH="100vh" pb="100px">
      {/* Sticky Header */}
      <Box position="sticky" top={0} zIndex={20} bg="white" borderBottom="1px solid" borderColor="gray.100" boxShadow="sm">
        <Container maxW="900px">
          <Flex justify="space-between" align="center" py={4}>
            <HStack spacing={4}>
              <IconButton icon={<ChevronLeftIcon />} onClick={() => navigate(-1)} variant="ghost" aria-label="Back" size="md" />
              <VStack align="start" spacing={0}>
                <Heading size="md" color="gray.800">{isEditMode ? 'Edit Prescription' : 'New Prescription'}</Heading>
                <Text fontSize="sm" color="gray.500">Case ID: {formData.casesheet_id || 'N/A'}</Text>
              </VStack>
            </HStack>
            {prescriptionData?.allergies && (
              <Badge colorScheme="red" p={2} borderRadius="md" textTransform="capitalize">
                ⚠ Allergies: {prescriptionData.allergies}
              </Badge>
            )}
          </Flex>
        </Container>
      </Box>

      <Container maxW="900px" py={6}>
        {prescriptionData && showAlert && (
          <Alert status="info" mb={6} borderRadius="xl" bg="blue.50" borderColor="blue.100">
            <AlertIcon />
            <Text fontSize="sm">
              Prescribing for <strong>{prescriptionData.patient_name}</strong> ({prescriptionData.patient_age}y, {prescriptionData.patient_gender}). Complaint: {prescriptionData.chief_complaint}
            </Text>
            <CloseButton position="absolute" right="8px" top="8px" onClick={() => setShowAlert(false)} size="sm" />
          </Alert>
        )}

        <Tabs colorScheme="blue" variant="soft-rounded" isLazy>
          <HStack justify="space-between" mb={6}>
            <TabList bg="white" p={1} borderRadius="xl" boxShadow="sm" border="1px solid" borderColor="gray.100">
              <Tab fontWeight="600" fontSize="sm" borderRadius="lg">{isEditMode ? 'Edit Rx' : 'New Rx'}</Tab>
              <Tab fontWeight="600" fontSize="sm" borderRadius="lg">History ({existingPrescriptions.length})</Tab>
            </TabList>
          </HStack>

          <TabPanels>
            {/* --- PRESCRIPTION FORM TAB --- */}
            <TabPanel px={0}>
              <VStack spacing={6} align="stretch">
                
                {/* Card 1: Medications */}
                <Card bg="white" borderRadius="xl" boxShadow="sm" border="1px solid" borderColor="gray.100">
                  <Box p={6}>
                    <Flex justify="space-between" align="center" mb={4}>
                      <Heading size="sm" color="gray.700" fontWeight="700">Medications</Heading>
                      <Button size="sm" leftIcon={<AddIcon />} colorScheme="blue" variant="solid" onClick={addMedicine}>Add Med</Button>
                    </Flex>
                    
                    <HStack spacing={2} mb={4} flexWrap="wrap">
                      <Text fontSize="sm" color="gray.500">Quick Add:</Text>
                      {commonMeds.map(med => (
                        <Badge key={med} colorScheme="gray" py={1} px={2} borderRadius="md" cursor="pointer" _hover={{ bg: "blue.50", color: "blue.600" }} onClick={() => handleQuickAdd(med)}>{med}</Badge>
                      ))}
                    </HStack>

                    {warnings.length > 0 && (
                      <VStack align="stretch" spacing={2} mb={4}>
                        {warnings.map((w, i) => (
                          <Alert key={i} status={w.severity === 'major' ? 'error' : 'warning'} borderRadius="md" alignItems="flex-start">
                            <AlertIcon />
                            <Box>
                              <Text fontWeight="600" fontSize="sm">{w.type === 'allergy' ? 'Allergy' : w.type === 'duplicate' ? 'Same medicine twice' : 'Do not mix'}: {w.drugs.join(' + ')}</Text>
                              <Text fontSize="sm">{w.risk}. {w.advice}</Text>
                            </Box>
                          </Alert>
                        ))}
                        {hasMajor && <Checkbox isChecked={seenWarnings} onChange={(e) => setSeenWarnings(e.target.checked)}>I have read the serious warnings and still want to prescribe</Checkbox>}
                      </VStack>
                    )}

                    <VStack spacing={4} align="stretch">
                      {formData.medicines.map((med, index) => (
                        <Box key={index} p={4} bg="gray.50" borderRadius="lg" borderLeft="1px solid" borderLeftColor="blue.400">
                          <Flex justify="space-between" align="center" mb={3}>
                            <Badge colorScheme="blue" variant="subtle">Rx #{index + 1}</Badge>
                            {formData.medicines.length > 1 && <IconButton icon={<DeleteIcon />} size="xs" colorScheme="red" variant="ghost" onClick={() => removeMedicine(index)} />}
                          </Flex>
                          
                          {/* Row 1: Name & Type */}
                          <HStack spacing={3} mb={3}>
                            <FormControl flex={2} isRequired>
                              <FormLabel fontSize="sm" color="gray.500">Drug Name</FormLabel>
                              <Input size="sm" bg="white" value={med.generic_name} onChange={(e) => handleMedicineDetailChange(index, 'generic_name', e.target.value)} placeholder="e.g., Paracetamol" />
                            </FormControl>
                            <FormControl flex={1}>
                              <FormLabel fontSize="sm" color="gray.500">Type</FormLabel>
                              <Select size="sm" bg="white" value={med.medicine_type} onChange={(e) => handleMedicineDetailChange(index, 'medicine_type', e.target.value)}>
                                <option value="tablet">Tablet</option><option value="capsule">Capsule</option><option value="syrup">Syrup</option><option value="injection">Injection</option><option value="drops">Drops</option>
                              </Select>
                            </FormControl>
                          </HStack>

                          {/* Row 2: Dosage, Qty, Days */}
                          <HStack spacing={3} mb={3}>
                            <FormControl>
                              <FormLabel fontSize="sm" color="gray.500">Dosage</FormLabel>
                              <Input size="sm" bg="white" value={med.dosage} onChange={(e) => handleMedicineDetailChange(index, 'dosage', e.target.value)} placeholder="500mg" />
                            </FormControl>
                            <FormControl>
                              <FormLabel fontSize="sm" color="gray.500">Total Qty</FormLabel>
                              <Input size="sm" bg="white" type="number" value={med.quantity} onChange={(e) => updateMedicine(index, 'quantity', e.target.value)} placeholder="10" />
                            </FormControl>
                            <FormControl>
                              <FormLabel fontSize="sm" color="gray.500">Days</FormLabel>
                              <Input size="sm" bg="white" type="number" value={med.no_of_days} onChange={(e) => updateMedicine(index, 'no_of_days', e.target.value)} placeholder="5" />
                            </FormControl>
                          </HStack>

                          {/* Row 3: Frequency & Timing */}
                          <HStack spacing={3} mb={3}>
                            <FormControl>
                              <FormLabel fontSize="sm" color="gray.500">Frequency</FormLabel>
                              <Select size="sm" bg="white" value={med.frequency} onChange={(e) => updateMedicine(index, 'frequency', e.target.value)} placeholder="Select">
                                <option value="Once daily">1-0-0 (OD)</option><option value="Twice daily">1-0-1 (BD)</option><option value="Thrice daily">1-1-1 (TDS)</option><option value="As needed">SOS (PRN)</option>
                              </Select>
                            </FormControl>
                            <FormControl>
                              <FormLabel fontSize="sm" color="gray.500">Food Timing</FormLabel>
                              <Select size="sm" bg="white" value={med.food_timing} onChange={(e) => updateMedicine(index, 'food_timing', e.target.value)} placeholder="Select">
                                <option value="Before food">Before food</option><option value="After food">After food</option><option value="With food">With food</option>
                              </Select>
                            </FormControl>
                          </HStack>

                          {/* Row 4: Instructions */}
                          <FormControl>
                            <FormLabel fontSize="sm" color="gray.500">Special Instructions</FormLabel>
                            <Input size="sm" bg="white" value={med.instructions} onChange={(e) => updateMedicine(index, 'instructions', e.target.value)} placeholder="e.g., Take at night" />
                          </FormControl>
                        </Box>
                      ))}
                    </VStack>
                  </Box>
                </Card>

                {/* Card 2: Clinical Notes */}
                <Card bg="white" borderRadius="xl" boxShadow="sm" border="1px solid" borderColor="gray.100">
                  <Box p={6}>
                    <Heading size="sm" color="gray.700" fontWeight="700" mb={4}>Clinical Notes</Heading>
                    <VStack spacing={4} align="stretch">
                      <FormControl>
                        <FormLabel fontSize="sm" color="gray.500">Diagnosis</FormLabel>
                        <Textarea size="sm" value={formData.diagnosis} onChange={(e) => setFormData(prev => ({ ...prev, diagnosis: e.target.value }))} placeholder="Primary diagnosis..." rows={2} />
                      </FormControl>
                      <HStack spacing={4}>
                        <FormControl>
                          <FormLabel fontSize="sm" color="gray.500">RX (Advice)</FormLabel>
                          <Textarea size="sm" value={formData.rx} onChange={(e) => setFormData(prev => ({ ...prev, rx: e.target.value }))} placeholder="Prescription advice..." rows={2} />
                        </FormControl>
                        <FormControl>
                          <FormLabel fontSize="sm" color="gray.500">TX (Treatment)</FormLabel>
                          <Textarea size="sm" value={formData.tx} onChange={(e) => setFormData(prev => ({ ...prev, tx: e.target.value }))} placeholder="Treatment plan..." rows={2} />
                        </FormControl>
                      </HStack>
                      <FormControl>
                        <FormLabel fontSize="sm" color="gray.500">General Instructions</FormLabel>
                        <Textarea size="sm" value={formData.instructions} onChange={(e) => setFormData(prev => ({ ...prev, instructions: e.target.value }))} placeholder="General advice for patient..." rows={2} />
                      </FormControl>
                      <FormControl display="flex" alignItems="center" bg="blue.50" p={3} borderRadius="lg">
                        <Switch id="med-issued" isChecked={formData.medicine_issued} onChange={(e) => setFormData(prev => ({ ...prev, medicine_issued: e.target.checked }))} colorScheme="blue" mr={3} />
                        <FormLabel htmlFor="med-issued" mb={0} fontSize="sm" color="blue.800" fontWeight="600">Medicine Issued to Patient</FormLabel>
                      </FormControl>
                    </VStack>
                  </Box>
                </Card>

                {/* Card 3: Lifestyle (Collapsible) */}
                <Card bg="white" borderRadius="xl" boxShadow="sm" border="1px solid" borderColor="gray.100">
                  <Flex p={6} justify="space-between" align="center" cursor="pointer" onClick={() => setShowLifestyle(!showLifestyle)}>
                    <Heading size="sm" color="gray.700" fontWeight="700">Diet & Exercise</Heading>
                    <Icon as={ChevronDownIcon} transform={showLifestyle ? "rotate(180deg)" : "none"} transition="0.2s" color="gray.500" />
                  </Flex>
                  <Collapse in={showLifestyle}>
                    <Box p={6} pt={0}>
                      <Divider mb={4} />
                      <VStack spacing={4} align="stretch">
                        <HStack justify="space-between">
                          <Text fontWeight="600" fontSize="sm" color="green.600">Diet Plan</Text>
                          <Button size="xs" leftIcon={<AddIcon />} colorScheme="green" variant="ghost" onClick={addDietItem}>Add</Button>
                        </HStack>
                        {formData.diet_items.map((diet, i) => (
                          <HStack key={i} spacing={2} bg="green.50" p={2} borderRadius="lg">
                            <Input size="sm" bg="white" placeholder="Food item" value={diet.food_item} onChange={(e) => updateDietItem(i, 'food_item', e.target.value)} />
                            <Input size="sm" bg="white" placeholder="Description" value={diet.description} onChange={(e) => updateDietItem(i, 'description', e.target.value)} />
                            {formData.diet_items.length > 1 && <IconButton size="sm" icon={<DeleteIcon />} colorScheme="red" variant="ghost" onClick={() => removeDietItem(i)} />}
                          </HStack>
                        ))}

                        <HStack justify="space-between" pt={2}>
                          <Text fontWeight="600" fontSize="sm" color="orange.600">Exercise Plan</Text>
                          <Button size="xs" leftIcon={<AddIcon />} colorScheme="orange" variant="ghost" onClick={addExerciseItem}>Add</Button>
                        </HStack>
                        {formData.exercise_items.map((ex, i) => (
                          <HStack key={i} spacing={2} bg="orange.50" p={2} borderRadius="lg">
                            <Input size="sm" bg="white" placeholder="Exercise" value={ex.exercise_name} onChange={(e) => updateExerciseItem(i, 'exercise_name', e.target.value)} />
                            <Select size="sm" bg="white" value={ex.frequency} onChange={(e) => updateExerciseItem(i, 'frequency', e.target.value)}>
                              <option value="Daily">Daily</option><option value="3 times a week">3/wk</option><option value="5 times a week">5/wk</option>
                            </Select>
                            <Input size="sm" bg="white" placeholder="30 mins" value={ex.duration} onChange={(e) => updateExerciseItem(i, 'duration', e.target.value)} />
                            {formData.exercise_items.length > 1 && <IconButton size="sm" icon={<DeleteIcon />} colorScheme="red" variant="ghost" onClick={() => removeExerciseItem(i)} />}
                          </HStack>
                        ))}
                      </VStack>
                    </Box>
                  </Collapse>
                </Card>
              </VStack>
            </TabPanel>

            {/* --- HISTORY TAB --- */}
            <TabPanel px={0}>
              <VStack spacing={4} align="stretch">
                {fetchingPrescriptions ? <Text>Loading...</Text> : 
                 existingPrescriptions.length === 0 ? <Text color="gray.500" textAlign="center" py={10}>No history found.</Text> :
                 existingPrescriptions.map((p) => (
                  <Card key={p.prescription_id} bg="white" borderRadius="xl" boxShadow="sm" border="1px solid" borderColor="gray.100">
                    <Box p={5}>
                      <Flex justify="space-between" mb={3}>
                        <VStack align="start" spacing={0}>
                          <Heading size="sm">Rx #{p.prescription_id}</Heading>
                          <Text fontSize="sm" color="gray.500">{formatDate(p.prescription_date)}, By {p.prescribed_by_first_name}</Text>
                        </VStack>
                        <Button size="xs" colorScheme="blue" variant="outline" onClick={() => navigate(`/prescriptions/edit/${p.prescription_id}`)}>Edit</Button>
                      </Flex>
                      <Box overflowX="auto">
                        <Table size="sm" variant="simple">
                          <Thead><Tr><Th>Medicine</Th><Th>Dosage</Th><Th>Qty</Th><Th>Days</Th><Th>Freq</Th><Th>Timing</Th></Tr></Thead>
                          <Tbody>
                            {p.medicine?.map((m, i) => (
                              <Tr key={i}>
                                <Td>{m.drug_name}</Td><Td>{m.dosage}</Td><Td>{m.quantity}</Td><Td>{m.no_of_days}</Td><Td>{m.frequency}</Td><Td>{m.food_timing}</Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </Box>
                    </Box>
                  </Card>
                 ))}
              </VStack>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Container>

      {/* Sticky Save Footer */}
      <Box position="fixed" bottom={0} left={0} right={0} bg="white" borderTop="1px solid" borderColor="gray.100" py={3} boxShadow="0 -4px 12px rgba(0,0,0,0.05)">
        <Container maxW="900px">
          <Flex justify="flex-end">
            <Button onClick={handleSubmit} colorScheme="blue" isLoading={loading} isDisabled={!isFormValid} size="md" px={10} borderRadius="lg">
              {isEditMode ? 'Update Rx' : 'Save Prescription'}
            </Button>
          </Flex>
        </Container>
      </Box>
    </Box>
  );
};

export default CreatePrescription;