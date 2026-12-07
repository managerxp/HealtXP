import React, { useState, useEffect } from 'react';
import {
  Box, Heading, Text, VStack, HStack, Input, Icon, Badge,
  Accordion, AccordionItem, AccordionButton, AccordionPanel, AccordionIcon,
  Button, useToast, SimpleGrid, Divider, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalFooter, ModalBody, ModalCloseButton, FormControl, FormLabel,
  Textarea, NumberInput, NumberInputField, NumberInputStepper, NumberIncrementStepper,
  NumberDecrementStepper, Grid, Flex
} from '@chakra-ui/react';
import {
  Search, User, Activity, Heart, FileText, Clock
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';

const API_BASE = import.meta.env.VITE_API_URL;

const OPDVisits = () => {
  const { user } = useAuth();
  const toast = useToast();
  
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [isVitalsModalOpen, setIsVitalsModalOpen] = useState(false);
  const [isNotesModalOpen, setIsNotesModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  const [vitalsForm, setVitalsForm] = useState({
    blood_pressure_systolic: '', blood_pressure_diastolic: '', heart_rate: '',
    respiratory_rate: '', spO2: '', temperature: '', weight: '', height: '', vitals_notes: ''
  });
  
  const [notesForm, setNotesForm] = useState({ nursing_notes: '' });

  const hospital_id = user?.hospital_id;
  const employee_id = user?.employee_id;

  const fetchVisits = async () => {
    if (!hospital_id) return;
    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE}/OPD-visits/today?hospital_id=${hospital_id}`);
      if (response.data.success) setVisits(response.data.data);
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to load visits', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVisits();
  }, [hospital_id]);

  const filteredVisits = visits.filter(visit => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      visit.visit_id?.toLowerCase().includes(query) ||
      visit.umr_no?.toLowerCase().includes(query) ||
      visit.patient_name?.toLowerCase().includes(query)
    );
  });

  const handleVitalsSubmit = async () => {
    if (!selectedVisit) return;
    setSubmitting(true);
    try {
      const payload = {
        hospital_id: hospital_id,
        patient_id: selectedVisit.patient_id,
        blood_pressure_systolic: vitalsForm.blood_pressure_systolic || null,
        blood_pressure_diastolic: vitalsForm.blood_pressure_diastolic || null,
        heart_rate: vitalsForm.heart_rate || null,
        respiratory_rate: vitalsForm.respiratory_rate || null,
        spO2: vitalsForm.spO2 || null,
        temperature: vitalsForm.temperature || null,
        weight: vitalsForm.weight || null,
        height: vitalsForm.height || null,
        vitals_notes: vitalsForm.vitals_notes || null,
        created_by: employee_id || null
      };
      const response = await axios.put(`${API_BASE}/OPD-visits/vitals-notes/${selectedVisit.visit_id}`, payload);
      if (response.data.success) {
        toast({ title: 'Success', description: 'Vitals recorded successfully', status: 'success', duration: 3000, isClosable: true });
        setIsVitalsModalOpen(false);
        setVitalsForm({ blood_pressure_systolic: '', blood_pressure_diastolic: '', heart_rate: '', respiratory_rate: '', spO2: '', temperature: '', weight: '', height: '', vitals_notes: '' });
        fetchVisits();
      }
    } catch (error) {
      toast({ title: 'Error', description: error.response?.data?.message || 'Failed to save vitals', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleNotesSubmit = async () => {
    if (!selectedVisit) return;
    if (!notesForm.nursing_notes || !notesForm.nursing_notes.trim()) {
      toast({ title: 'Error', description: 'Please enter some notes', status: 'error', duration: 3000, isClosable: true });
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        hospital_id: hospital_id,
        patient_id: selectedVisit.patient_id,
        nursing_notes: notesForm.nursing_notes,
        created_by: employee_id || null
      };
      const response = await axios.put(`${API_BASE}/OPD-visits/vitals-notes/${selectedVisit.visit_id}`, payload);
      if (response.data.success) {
        toast({ title: 'Success', description: 'Nursing notes added successfully', status: 'success', duration: 3000, isClosable: true });
        setIsNotesModalOpen(false);
        setNotesForm({ nursing_notes: '' });
        fetchVisits();
      }
    } catch (error) {
      toast({ title: 'Error', description: error.response?.data?.message || 'Failed to save notes', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box bg="#F8FAFC" minH="100vh">
      <Box px="24px" py="20px">
        {/* Page Header */}
        <Flex justify="space-between" align="center" mb="20px" pb="16px" borderBottom="1px solid #e8ecf1">
          <Box>
            <Flex align="center" gap="10px" mb="4px">
              <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
                OPD Visits & Triage
              </Heading>
              <Flex bg="#e8f0fe" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
                <Text fontSize="11px" fontWeight="600" color="#1a73e8">{visits.length}</Text>
              </Flex>
            </Flex>
            <Text fontSize="12px" color="#7f8c9b">Manage patient visits, vitals, and nursing notes</Text>
          </Box>
        </Flex>

        {/* Search Bar */}
        <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #e8ecf1" borderRadius="8px" px="14px" py="10px">
          <Text fontSize="12px" color="#b0b8c4">⌕</Text>
          <Input
            placeholder="Search by Visit ID, UMR No, or Patient Name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            variant="unstyled"
            fontSize="12.5px"
            color="#2c3e50"
            _placeholder={{ color: "#b0b8c4" }}
            flex="1"
          />
          {searchQuery && (
            <Box as="button" w="16px" h="16px" borderRadius="4px" bg="#e8ecf1" color="#7f8c9b" fontSize="10px" fontWeight="700" display="flex" alignItems="center" justifyContent="center" cursor="pointer" border="none" onClick={() => setSearchQuery("")} _hover={{ bg: "#d0d5dd" }}>
              ×
            </Box>
          )}
          <Box w="1px" h="20px" bg="#e8ecf1" />
          <Text fontSize="11px" color="#7f8c9b" whiteSpace="nowrap">{filteredVisits.length} of {visits.length}</Text>
        </Flex>

        {/* Stats Grid */}
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing="12px" mb="16px">
          <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
            <HStack spacing="12px">
              <Box bg="#f5f7fa" border="1px solid #e8ecf1" p="8px" borderRadius="6px">
                <Icon as={User} size={16} color="#1a73e8" />
              </Box>
              <Box>
                <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Total Patients</Text>
                <Text fontSize="18px" fontWeight="700" color="#2c3e50">{visits.length}</Text>
              </Box>
            </HStack>
          </Box>
          <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
            <HStack spacing="12px">
              <Box bg="#f5f7fa" border="1px solid #e8ecf1" p="8px" borderRadius="6px">
                <Icon as={Heart} size={16} color="#dc2626" />
              </Box>
              <Box>
                <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">With Vitals</Text>
                <Text fontSize="18px" fontWeight="700" color="#2c3e50">{visits.filter(v => v.vital_id).length}</Text>
              </Box>
            </HStack>
          </Box>
          <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
            <HStack spacing="12px">
              <Box bg="#f5f7fa" border="1px solid #e8ecf1" p="8px" borderRadius="6px">
                <Icon as={FileText} size={16} color="#7c3aed" />
              </Box>
              <Box>
                <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">With Notes</Text>
                <Text fontSize="18px" fontWeight="700" color="#2c3e50">{visits.filter(v => v.nurse_notes && v.nurse_notes.length > 0).length}</Text>
              </Box>
            </HStack>
          </Box>
        </SimpleGrid>

        {/* Visits List */}
        {loading ? (
          <Flex justify="center" align="center" h="300px">
            <VStack spacing={3}>
              <Box w="24px" h="24px" border="2.5px solid #e8ecf1" borderTopColor="#1a73e8" borderRadius="50%" animation="spin 0.6s linear infinite" sx={{ "@keyframes spin": { to: { transform: "rotate(360deg)" } } }} />
              <Text fontSize="12px" color="#7f8c9b">Loading patient records…</Text>
            </VStack>
          </Flex>
        ) : filteredVisits.length === 0 ? (
          <Flex justify="center" align="center" py="80px" bg="white" border="1px solid #e8ecf1" borderRadius="8px">
            <VStack spacing="12px">
              <Box w="48px" h="48px" borderRadius="12px" bg="#f5f7fa" border="1px solid #e8ecf1" display="flex" alignItems="center" justifyContent="center">
                <Icon as={User} boxSize={5} color="#b0b8c4" />
              </Box>
              <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
                {searchQuery ? "No visits match your search" : "No visits for today"}
              </Text>
              <Text fontSize="11px" color="#b0b8c4">
                {searchQuery ? "Try adjusting your search terms" : "Waiting for today's OPD visits"}
              </Text>
            </VStack>
          </Flex>
        ) : (
          <Accordion allowMultiple>
            {filteredVisits.map((visit) => (
              <AccordionItem
                key={visit.visit_id}
                border="1px solid #e8ecf1"
                borderRadius="8px"
                mb="12px"
                bg="white"
                overflow="hidden"
              >
                <AccordionButton py="12px" px="16px" _hover={{ bg: "#f8f9fb" }}>
                  <Box flex="1" textAlign="left">
                    <HStack spacing="12px" wrap="wrap">
                      <VStack align="start" spacing="2px">
                        <Text fontSize="12.5px" fontWeight="600" color="#2c3e50">{visit.patient_name}</Text>
                        <Text fontSize="11px" color="#7f8c9b">Visit ID: {visit.visit_id}</Text>
                      </VStack>
                      
                      <Flex bg="#f5f7fa" borderRadius="4px" px="6px" py="2px" align="center" gap="4px">
                        <Box w="3px" h="3px" borderRadius="50%" bg={visit.visit_type === 'new' ? "#27ae60" : "#7c3aed"} />
                        <Text fontSize="11px" fontWeight="500" color="#5f6b7a">{visit.visit_type?.toUpperCase()}</Text>
                      </Flex>

                      <Flex bg="#e8f0fe" borderRadius="4px" px="6px" py="2px" align="center">
                        <Text fontSize="11px" fontWeight="500" color="#1a73e8">UMR: {visit.umr_no}</Text>
                      </Flex>

                      {visit.preferred_department && (
                        <Flex bg="#e6f6f4" borderRadius="4px" px="6px" py="2px" align="center">
                          <Text fontSize="11px" fontWeight="500" color="#0d9488">{visit.preferred_department.department_name}</Text>
                        </Flex>
                      )}

                      <HStack spacing="4px">
                        <Icon as={Clock} size={12} color="#b0b8c4" />
                        <Text fontSize="11px" color="#7f8c9b">{new Date(visit.visit_date).toLocaleTimeString()}</Text>
                      </HStack>
                    </HStack>
                  </Box>
                  
                  <HStack spacing="4px" onClick={(e) => e.stopPropagation()}>
                    <Button
                      size="sm"
                      h="28px"
                      variant="ghost"
                      color="#5f6b7a"
                      borderRadius="6px"
                      fontSize="11px"
                      fontWeight="500"
                      _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                      leftIcon={<Icon as={Heart} size={12} />}
                      onClick={() => { setSelectedVisit(visit); setIsVitalsModalOpen(true); }}
                    >
                      Vitals
                    </Button>
                    <Button
                      size="sm"
                      h="28px"
                      variant="ghost"
                      color="#5f6b7a"
                      borderRadius="6px"
                      fontSize="11px"
                      fontWeight="500"
                      _hover={{ bg: "#f5f3ff", color: "#7c3aed" }}
                      leftIcon={<Icon as={FileText} size={12} />}
                      onClick={() => { setSelectedVisit(visit); setIsNotesModalOpen(true); }}
                    >
                      Notes
                    </Button>
                    <AccordionIcon color="#b0b8c4" />
                  </HStack>
                </AccordionButton>

                <AccordionPanel py="16px" px="16px" bg="#fafbfc" borderTop="1px solid #e8ecf1">
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing="24px">
                    <Box>
                      <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" mb="8px" fontWeight="600">Patient Details</Text>
                      <VStack align="start" spacing="6px">
                        <HStack fontSize="12px"><Text color="#7f8c9b" w="80px">Name:</Text><Text color="#2c3e50" fontWeight="500">{visit.patient_name}</Text></HStack>
                        <HStack fontSize="12px"><Text color="#7f8c9b" w="80px">Age:</Text><Text color="#2c3e50" fontWeight="500">{visit.age}</Text></HStack>
                        <HStack fontSize="12px"><Text color="#7f8c9b" w="80px">Gender:</Text><Text color="#2c3e50" fontWeight="500">{visit.gender}</Text></HStack>
                        <HStack fontSize="12px" align="start"><Text color="#7f8c9b" w="80px" flexShrink="0">Complaint:</Text><Text color="#2c3e50" fontWeight="500">{visit.cheif_complaint || 'N/A'}</Text></HStack>
                      </VStack>
                    </Box>

                    {visit.preferred_department && (
                      <Box>
                        <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" mb="8px" fontWeight="600">Preferred Department</Text>
                        <VStack align="start" spacing="6px">
                          <HStack fontSize="12px"><Text color="#7f8c9b" w="80px">Dept:</Text><Text color="#2c3e50" fontWeight="500">{visit.preferred_department.department_name}</Text></HStack>
                          {visit.preferred_department.doctor && (
                            <HStack fontSize="12px"><Text color="#7f8c9b" w="80px">Doctor:</Text><Text color="#2c3e50" fontWeight="500">{visit.preferred_department.doctor.name}</Text></HStack>
                          )}
                        </VStack>
                      </Box>
                    )}

                    {visit.nurse_notes && Array.isArray(visit.nurse_notes) && visit.nurse_notes.length > 0 && (
                      <Box gridColumn="1 / -1">
                        <Divider mb="12px" borderColor="#e8ecf1" />
                        <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" mb="8px" fontWeight="600">
                          Nursing Notes ({visit.nurse_notes.length})
                        </Text>
                        <VStack align="start" spacing="8px" maxH="120px" overflowY="auto" pr="8px">
                          {visit.nurse_notes.slice(-3).map((note, idx) => (
                            <Box key={idx} p="8px" bg="white" borderRadius="6px" w="100%" border="1px solid #e8ecf1">
                              <Text fontSize="12px" color="#2c3e50">{note.text}</Text>
                              <Text fontSize="10px" color="#b0b8c4" mt="4px">{new Date(note.timestamp).toLocaleString()}</Text>
                            </Box>
                          ))}
                        </VStack>
                      </Box>
                    )}
                  </SimpleGrid>
                </AccordionPanel>
              </AccordionItem>
            ))}
          </Accordion>
        )}
      </Box>

      {/* Vitals Modal */}
      <Modal isOpen={isVitalsModalOpen} onClose={() => setIsVitalsModalOpen(false)} size="2xl">
        <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="16px" px="20px">
            <HStack spacing="8px">
              <Icon as={Heart} size={18} color="#dc2626" />
              <Text fontSize="14px" fontWeight="600" color="#2c3e50">Record Vitals</Text>
            </HStack>
            <Text fontSize="12px" fontWeight="500" color="#7f8c9b" mt="4px">
              {selectedVisit?.patient_name} • Visit: {selectedVisit?.visit_id}
            </Text>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody p="24px" bg="#F8FAFC">
            <Grid templateColumns="repeat(3, 1fr)" gap="16px">
              <FormControl>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Systolic</FormLabel>
                <NumberInput value={vitalsForm.blood_pressure_systolic} onChange={(value) => setVitalsForm({ ...vitalsForm, blood_pressure_systolic: value })} min={0} max={300}>
                  <NumberInputField placeholder="120" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                  <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                </NumberInput>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Diastolic</FormLabel>
                <NumberInput value={vitalsForm.blood_pressure_diastolic} onChange={(value) => setVitalsForm({ ...vitalsForm, blood_pressure_diastolic: value })} min={0} max={300}>
                  <NumberInputField placeholder="80" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                  <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                </NumberInput>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Heart Rate</FormLabel>
                <NumberInput value={vitalsForm.heart_rate} onChange={(value) => setVitalsForm({ ...vitalsForm, heart_rate: value })} min={0} max={300}>
                  <NumberInputField placeholder="72" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                  <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                </NumberInput>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Resp Rate</FormLabel>
                <NumberInput value={vitalsForm.respiratory_rate} onChange={(value) => setVitalsForm({ ...vitalsForm, respiratory_rate: value })} min={0} max={60}>
                  <NumberInputField placeholder="16" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                  <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                </NumberInput>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">SpO2 (%)</FormLabel>
                <NumberInput value={vitalsForm.spO2} onChange={(value) => setVitalsForm({ ...vitalsForm, spO2: value })} min={0} max={100} precision={1} step={0.5}>
                  <NumberInputField placeholder="98.5" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                  <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                </NumberInput>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Temp (°F)</FormLabel>
                <NumberInput value={vitalsForm.temperature} onChange={(value) => setVitalsForm({ ...vitalsForm, temperature: value })} min={90} max={110} precision={1} step={0.1}>
                  <NumberInputField placeholder="98.6" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                  <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                </NumberInput>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Weight (kg)</FormLabel>
                <NumberInput value={vitalsForm.weight} onChange={(value) => setVitalsForm({ ...vitalsForm, weight: value })} min={0} max={500} precision={1} step={0.5}>
                  <NumberInputField placeholder="72.5" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                  <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                </NumberInput>
              </FormControl>

              <FormControl>
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Height (cm)</FormLabel>
                <NumberInput value={vitalsForm.height} onChange={(value) => setVitalsForm({ ...vitalsForm, height: value })} min={0} max={300}>
                  <NumberInputField placeholder="175" bg="white" borderColor="#e8ecf1" borderRadius="6px" fontSize="12px" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }} />
                  <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                </NumberInput>
              </FormControl>

              <FormControl gridColumn="span 3">
                <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">Vitals Notes</FormLabel>
                <Textarea
                  value={vitalsForm.vitals_notes}
                  onChange={(e) => setVitalsForm({ ...vitalsForm, vitals_notes: e.target.value })}
                  placeholder="Any observations or notes about vitals..."
                  rows={2}
                  bg="white"
                  borderColor="#e8ecf1"
                  borderRadius="6px"
                  fontSize="12px"
                  color="#2c3e50"
                  _hover={{ borderColor: "#d0d5dd" }}
                  _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
                />
              </FormControl>
            </Grid>
          </ModalBody>

          <ModalFooter bg="white" borderTop="1px solid #e8ecf1">
            <Button variant="ghost" mr="8px" onClick={() => setIsVitalsModalOpen(false)} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" borderColor="#e8ecf1" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>
              Cancel
            </Button>
            <Button
              bg="#1a73e8"
              color="white"
              onClick={handleVitalsSubmit}
              isLoading={submitting}
              loadingText="Saving..."
              size="sm"
              h="32px"
              px="14px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#1557b0" }}
            >
              <Icon as={Heart} mr="8px" size={12} />
              Save Vitals
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Nursing Notes Modal */}
      <Modal isOpen={isNotesModalOpen} onClose={() => setIsNotesModalOpen(false)} size="lg">
        <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="16px" px="20px">
            <HStack spacing="8px">
              <Icon as={FileText} size={18} color="#7c3aed" />
              <Text fontSize="14px" fontWeight="600" color="#2c3e50">Add Nursing Notes</Text>
            </HStack>
            <Text fontSize="12px" fontWeight="500" color="#7f8c9b" mt="4px">
              {selectedVisit?.patient_name} • Visit: {selectedVisit?.visit_id}
            </Text>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody p="24px" bg="#F8FAFC">
            {selectedVisit?.nurse_notes && Array.isArray(selectedVisit.nurse_notes) && selectedVisit.nurse_notes.length > 0 && (
              <Box mb="16px">
                <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" mb="8px" fontWeight="600">
                  Previous Notes ({selectedVisit.nurse_notes.length})
                </Text>
                <Box maxH="200px" overflowY="auto" p="8px" bg="white" borderRadius="6px" border="1px solid #e8ecf1">
                  {selectedVisit.nurse_notes.map((note, idx) => (
                    <Box key={idx} mb="8px" p="10px" bg="#F8FAFC" borderRadius="6px" border="1px solid #e8ecf1">
                      <Text fontSize="12px" color="#2c3e50">{note.text}</Text>
                      <Text fontSize="10px" color="#b0b8c4" mt="4px">{new Date(note.timestamp).toLocaleString()}</Text>
                    </Box>
                  ))}
                </Box>
              </Box>
            )}

            <Divider mb="16px" borderColor="#e8ecf1" />

            <FormControl>
              <FormLabel fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em">New Note</FormLabel>
              <Textarea
                value={notesForm.nursing_notes}
                onChange={(e) => setNotesForm({ nursing_notes: e.target.value })}
                placeholder="Enter nursing notes..."
                rows={4}
                size="lg"
                bg="white"
                borderColor="#e8ecf1"
                borderRadius="6px"
                fontSize="12px"
                color="#2c3e50"
                _hover={{ borderColor: "#d0d5dd" }}
                _focus={{ borderColor: "#1a73e8", boxShadow: "0 0 0 1px #1a73e8" }}
              />
            </FormControl>
          </ModalBody>

          <ModalFooter bg="white" borderTop="1px solid #e8ecf1">
            <Button variant="ghost" mr="8px" onClick={() => setIsNotesModalOpen(false)} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" borderColor="#e8ecf1" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>
              Cancel
            </Button>
            <Button
              bg="#7c3aed"
              color="white"
              onClick={handleNotesSubmit}
              isLoading={submitting}
              loadingText="Saving..."
              isDisabled={!notesForm.nursing_notes.trim()}
              size="sm"
              h="32px"
              px="14px"
              borderRadius="6px"
              fontSize="12px"
              fontWeight="500"
              _hover={{ bg: "#5b21b6" }}
            >
              <Icon as={FileText} mr="8px" size={12} />
              Add Note
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default OPDVisits;