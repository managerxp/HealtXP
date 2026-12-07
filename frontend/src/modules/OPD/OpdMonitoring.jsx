import React, { useState, useEffect, useMemo } from 'react';
import {
  Box, Container, Heading, Text, Button, VStack, HStack, Flex,
  SimpleGrid, Avatar, Spinner, useToast, 
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, Center, Table, Thead, Tbody,
  Tr, Th, Td, IconButton,
  Input, InputGroup, InputLeftElement, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalFooter, ModalBody, ModalCloseButton, useDisclosure,
  Tooltip 
} from '@chakra-ui/react';
import { FaChevronRight , FaSearch, FaEye } from 'react-icons/fa';
import { Activity, Heart, Thermometer, Droplets, Wind, Scale, Ruler, Stethoscope } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { IoArrowBack } from "react-icons/io5";


const BaseUrl = import.meta.env.VITE_API_URL;

// --- FLAT CLINICAL CHART COMPONENT ---
const ClinicalChartCard = ({ title, data, dataKey, color, unit, range }) => {
  const validData = data.filter(item => 
    item[dataKey] !== undefined && item[dataKey] !== null && !isNaN(item[dataKey]) && item[dataKey] > 0
  );

  return (
    <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
      <Flex justify="space-between" align="center" px="14px" py="10px" borderBottom="1px solid #e8ecf1">
        <HStack spacing="8px">
          <Box w="6px" h="6px" borderRadius="50%" bg={color}></Box>
          <Text fontSize="11.5px" fontWeight="600" color="#2c3e50">{title}</Text>
        </HStack>
        {range && (
          <HStack spacing="4px" fontSize="10px" color="#7f8c9b">
            <Text>Ref:</Text>
            <Text fontWeight="600" color="#5f6b7a">{range.min} - {range.max}</Text>
            <Text>{unit}</Text>
          </HStack>
        )}
      </Flex>
      <Box p="8px">
        {validData.length === 0 ? (
          <Center py="32px" bg="#fafbfc" borderRadius="6px" m="4px">
            <Text fontSize="11px" color="#b0b8c4">No data available</Text>
          </Center>
        ) : (
          <ResponsiveContainer width="100%" height={160}>
            <AreaChart data={validData} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
              <defs>
                <linearGradient id={`grad${dataKey}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.2}/>
                  <stop offset="95%" stopColor={color} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f2f5" vertical={false} />
              <XAxis dataKey="dateLabel" tick={{ fontSize: 10, fill: '#b0b8c4' }} interval="preserveStartEnd" tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#b0b8c4' }} domain={['auto', 'auto']} tickLine={false} axisLine={false} />
              <RechartsTooltip contentStyle={{ borderRadius: '6px', border: '1px solid #e8ecf1', fontSize: '11px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }} />
              {range && <ReferenceLine y={range.max} stroke="#cbd5e1" strokeDasharray="4 4" />}
              {range && <ReferenceLine y={range.min} stroke="#cbd5e1" strokeDasharray="4 4" />}
              <Area type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} fillOpacity={1} fill={`url(#grad${dataKey})`} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </Box>
    </Box>
  );
};

const ClinicalBPChartCard = ({ data }) => {
  const validData = data.filter(item => 
    item.systolic && !isNaN(item.systolic) && item.systolic > 0 &&
    item.diastolic && !isNaN(item.diastolic) && item.diastolic > 0
  );

  return (
    <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
      <Flex justify="space-between" align="center" px="14px" py="10px" borderBottom="1px solid #e8ecf1">
        <HStack spacing="8px">
          <Box w="6px" h="6px" borderRadius="50%" bg="#1a73e8"></Box>
          <Text fontSize="11.5px" fontWeight="600" color="#2c3e50">Blood Pressure</Text>
        </HStack>
        <HStack spacing="12px" fontSize="10px" color="#7f8c9b">
          <HStack spacing="4px"><Box w="8px" h="2px" bg="#1a73e8"></Box><Text>Systolic</Text></HStack>
          <HStack spacing="4px"><Box w="8px" h="2px" bg="#63B3ED"></Box><Text>Diastolic</Text></HStack>
        </HStack>
      </Flex>
      <Box p="8px">
        {validData.length === 0 ? (
          <Center py="32px" bg="#fafbfc" borderRadius="6px" m="4px">
            <Text fontSize="11px" color="#b0b8c4">No data available</Text>
          </Center>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={validData} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
              <defs>
                <linearGradient id="gradSys" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1a73e8" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="#1a73e8" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="gradDia" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#63B3ED" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="#63B3ED" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f2f5" vertical={false} />
              <XAxis dataKey="dateLabel" tick={{ fontSize: 10, fill: '#b0b8c4' }} interval="preserveStartEnd" tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#b0b8c4' }} domain={['auto', 'auto']} tickLine={false} axisLine={false} />
              <RechartsTooltip contentStyle={{ borderRadius: '6px', border: '1px solid #e8ecf1', fontSize: '11px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }} />
              <ReferenceLine y={120} stroke="#cbd5e1" strokeDasharray="4 4" />
              <ReferenceLine y={80} stroke="#cbd5e1" strokeDasharray="4 4" />
              <Area type="monotone" dataKey="systolic" name="Systolic" stroke="#1a73e8" strokeWidth={2} fillOpacity={1} fill="url(#gradSys)" />
              <Area type="monotone" dataKey="diastolic" name="Diastolic" stroke="#63B3ED" strokeWidth={2} fillOpacity={1} fill="url(#gradDia)" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </Box>
    </Box>
  );
};

// --- MAIN COMPONENT ---
const OpdVitalsDashboard = () => {
  const toast = useToast();
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;

  const [patients, setPatients] = useState([]);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [vitals, setVitals] = useState([]);
  const [loadingVitals, setLoadingVitals] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selectedVital, setSelectedVital] = useState(null);

  useEffect(() => {
    if (hospitalId) fetchPatients();
  }, [hospitalId]);

  const fetchPatients = async () => {
    setLoadingPatients(true);
    try {
      const response = await axios.get(`${BaseUrl}/OPD-visits/today?hospital_id=${hospitalId}`);
      if (response.data.success) setPatients(response.data.data || []);
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to fetch patients', status: 'error', duration: 3000 });
    } finally {
      setLoadingPatients(false);
    }
  };

  useEffect(() => {
    if (selectedPatient?.patient_id) fetchVitals(selectedPatient.patient_id);
  }, [selectedPatient]);

  const fetchVitals = async (patientId) => {
    setLoadingVitals(true);
    try {
      const response = await axios.get(`${BaseUrl}/opd-vitals/casesheet?patient_id=${patientId}&hospital_id=${hospitalId}`);
      if (response.data.success) {
        const formattedData = response.data.data.map(v => {
          const dateObj = v.created_at ? new Date(v.created_at) : new Date();
          return {
            ...v,
            date: dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }),
            time: dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
            dateLabel: dateObj.toLocaleString('en-IN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: true }),
            spo2: v.spo2 ? parseFloat(v.spo2) : null,
            temperature: v.temperature ? parseFloat(v.temperature) : null,
            weight: v.weight ? parseFloat(v.weight) : null,
            height: v.height ? parseFloat(v.height) : null,
            blood_pressure_systolic: v.blood_pressure_systolic ? parseFloat(v.blood_pressure_systolic) : null,
            blood_pressure_diastolic: v.blood_pressure_diastolic ? parseFloat(v.blood_pressure_diastolic) : null,
            heart_rate: v.heart_rate ? parseFloat(v.heart_rate) : null,
            respiratory_rate: v.respiratory_rate ? parseFloat(v.respiratory_rate) : null,
          };
        }).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        setVitals(formattedData);
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to load vitals data', status: 'error', duration: 3000 });
    } finally {
      setLoadingVitals(false);
    }
  };

  const filteredPatients = useMemo(() => {
    if (!searchTerm) return patients;
    const searchLower = searchTerm.toLowerCase();
    return patients.filter(p => 
      p.first_name?.toLowerCase().includes(searchLower) ||
      p.last_name?.toLowerCase().includes(searchLower) ||
      p.patient_id?.toString().includes(searchLower) ||
      p.umr_no?.toLowerCase().includes(searchLower) ||
      p.cheif_complaint?.toLowerCase().includes(searchLower)
    );
  }, [patients, searchTerm]);

  const chartData = useMemo(() => {
    return vitals.map(v => ({
      dateLabel: v.dateLabel || `${v.date} ${v.time}`,
      temperature: v.temperature || null, heart_rate: v.heart_rate || null,
      systolic: v.blood_pressure_systolic || null, diastolic: v.blood_pressure_diastolic || null,
      spo2: v.spo2 || null, respiratory_rate: v.respiratory_rate || null,
      weight: v.weight || null, height: v.height || null,
    })).filter(item => 
      item.temperature || item.heart_rate || item.systolic || 
      item.diastolic || item.spo2 || item.respiratory_rate || item.weight || item.height
    );
  }, [vitals]);

  const latestVitals = vitals.length > 0 ? vitals[vitals.length - 1] : null;

  const getNormalRange = (type) => {
    const ranges = {
      temperature: { min: 36.1, max: 37.2 }, heart_rate: { min: 60, max: 100 },
      systolic: { min: 90, max: 120 }, diastolic: { min: 60, max: 80 },
      spo2: { min: 95, max: 100 }, respiratory_rate: { min: 12, max: 20 },
    };
    return ranges[type] || null;
  };

  const isVitalNormal = (type, value) => {
    const range = getNormalRange(type);
    if (!range || !value) return true;
    return value >= range.min && value <= range.max;
  };

  const getStatusColor = (type, value) => {
    if (!value) return '#b0b8c4';
    return isVitalNormal(type, value) ? '#2c3e50' : '#dc2626'; 
  };

  // ================= VIEW 1: PATIENT LIST =================
  const renderPatientList = () => (
    <Box bg="#F8FAFC" minH="100vh">
      <Box px="24px" py="20px">
        {/* Header */}
        <Flex justify="space-between" align="center" mb="20px" pb="16px" borderBottom="1px solid #e8ecf1">
          <Box>
            <Flex align="center" gap="10px" mb="4px">
              <Heading fontSize="18px" fontWeight="600" color="#2c3e50">OPD Vitals Monitoring</Heading>
              <Flex bg="#e8f0fe" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
                <Text fontSize="11px" fontWeight="600" color="#1a73e8">{patients.length}</Text>
              </Flex>
            </Flex>
            <Text fontSize="12px" color="#7f8c9b">Manage and view all today's clinical vitals</Text>
          </Box>
          <Button 
            onClick={fetchPatients} 
            variant="outline" 
            size="sm" h="32px" px="14px" borderRadius="6px" 
            fontSize="12px" fontWeight="500" borderColor="#1a73e8" color="#1a73e8"
            _hover={{ bg: "#f5f7fa" }}
          >
            Refresh Queue
          </Button>
        </Flex>

        {/* Search Bar */}
        <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #e8ecf1" borderRadius="8px" px="14px" py="10px">
          <Text fontSize="12px" color="#b0b8c4">⌕</Text>
          <Input
            placeholder="Search by name, UMR, ID, or complaint..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            variant="unstyled" fontSize="12.5px" color="#2c3e50"
            _placeholder={{ color: "#b0b8c4" }} flex="1"
          />
          {searchTerm && (
            <Box as="button" w="16px" h="16px" borderRadius="4px" bg="#e8ecf1" color="#7f8c9b" fontSize="10px" fontWeight="700" display="flex" alignItems="center" justifyContent="center" cursor="pointer" border="none" onClick={() => setSearchTerm("")} _hover={{ bg: "#d0d5dd" }}>
              ×
            </Box>
          )}
          <Box w="1px" h="20px" bg="#e8ecf1" />
          <Text fontSize="11px" color="#7f8c9b" whiteSpace="nowrap">{filteredPatients.length} of {patients.length}</Text>
        </Flex>

        {/* Table */}
        {loadingPatients ? (
          <Flex justify="center" align="center" h="400px">
            <VStack spacing={3}>
              <Box w="24px" h="24px" border="2.5px solid #e8ecf1" borderTopColor="#1a73e8" borderRadius="50%" animation="spin 0.6s linear infinite" sx={{ "@keyframes spin": { to: { transform: "rotate(360deg)" } } }} />
              <Text fontSize="12px" color="#7f8c9b">Loading patient records…</Text>
            </VStack>
          </Flex>
        ) : filteredPatients.length === 0 ? (
          <Flex justify="center" align="center" py="80px" bg="white" border="1px solid #e8ecf1" borderRadius="8px">
            <VStack spacing="12px">
              <Box w="48px" h="48px" borderRadius="12px" bg="#f5f7fa" border="1px solid #e8ecf1" display="flex" alignItems="center" justifyContent="center">
                <Activity size={20} color="#b0b8c4" />
              </Box>
              <Text fontSize="13px" fontWeight="500" color="#5f6b7a">{searchTerm ? "No patients match your search" : "No patients in queue"}</Text>
              <Text fontSize="11px" color="#b0b8c4">{searchTerm ? "Try adjusting your search terms" : "Waiting for today's OPD visits"}</Text>
            </VStack>
          </Flex>
        ) : (
          <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
            <Table variant="simple" size="sm">
              <Thead>
                <Tr bg="#fafbfc">
                  <Th py="10px" pl="16px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Patient</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Demographics</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Chief Complaint</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Department</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" w="100px" textAlign="center">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {filteredPatients.map((patient) => (
                  <Tr key={patient.visit_id} _hover={{ bg: "#f8f9fb" }} transition="background 0.1s" borderBottom="1px solid #f0f2f5" cursor="pointer" onClick={() => setSelectedPatient(patient)}>
                    <Td py="10px" pl="16px" borderLeft="none">
                      <HStack spacing="10px">
                        <Avatar size="sm" name={patient.patient_name} bg="#e8f0fe" color="#1a73e8" />
                        <Box>
                          <Text fontSize="12.5px" fontWeight="500" color="#2c3e50">{patient.patient_name}</Text>
                          <Text fontSize="11px" color="#7f8c9b">UMR {patient.umr_no || patient.patient_id}</Text>
                        </Box>
                      </HStack>
                    </Td>
                    <Td py="10px">
                      <Text fontSize="12px" color="#2c3e50">{patient.age || '—'} yrs / {patient.gender ? patient.gender.charAt(0).toUpperCase() : '—'}</Text>
                    </Td>
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" noOfLines={1}>{patient.cheif_complaint || 'Not recorded'}</Text>
                    </Td>
                    <Td py="10px">
                      {patient.preferred_department ? (
                        <Flex bg="#e8f0fe" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center">
                          <Text fontSize="11px" fontWeight="500" color="#1a73e8">{patient.preferred_department.department_name}</Text>
                        </Flex>
                      ) : <Text fontSize="11px" color="#b0b8c4">—</Text>}
                    </Td>
                    <Td py="10px" onClick={(e) => e.stopPropagation()}>
                      <HStack spacing="2px" justify="center">
                        <Tooltip label="View Vitals" hasArrow placement="top">
                          <IconButton icon={<FaEye fontSize="11px" />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#7f8c9b" borderRadius="6px" _hover={{ bg: "#e8f0fe", color: "#1a73e8" }} onClick={() => setSelectedPatient(patient)} aria-label="View" />
                        </Tooltip>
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
  );

  // ================= VIEW 2: PATIENT VITALS DETAIL =================
  const renderPatientDetail = () => (
    <Box bg="#F8FAFC" minH="100vh">
      <Box px="24px" py="20px">
        {/* Header */}
        <Flex justify="space-between" align="center" mb="20px" pb="16px" borderBottom="1px solid #e8ecf1">
          <HStack spacing="12px">
            <IconButton icon={<IoArrowBack />} onClick={() => { setSelectedPatient(null); setVitals([]); }} variant="ghost" aria-label="Back" size="sm" />
            <Breadcrumb spacing="6px" separator={<FaChevronRight  color="#b0b8c4" />}>
              <BreadcrumbItem>
                <BreadcrumbLink onClick={() => { setSelectedPatient(null); setVitals([]); }} cursor="pointer" fontSize="13px" color="#7f8c9b" _hover={{ color: "#1a73e8" }}>Patient Queue</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbItem isCurrentPage>
                <BreadcrumbLink fontSize="13px" fontWeight="600" color="#2c3e50">Clinical Vitals</BreadcrumbLink>
              </BreadcrumbItem>
            </Breadcrumb>
          </HStack>
          <Button onClick={() => fetchVitals(selectedPatient.patient_id)} variant="outline" size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" borderColor="#1a73e8" color="#1a73e8" _hover={{ bg: "#f5f7fa" }}>
            Refresh Data
          </Button>
        </Flex>

        {loadingVitals ? (
          <Flex justify="center" align="center" h="400px">
            <VStack spacing={3}>
              <Box w="24px" h="24px" border="2.5px solid #e8ecf1" borderTopColor="#1a73e8" borderRadius="50%" animation="spin 0.6s linear infinite" sx={{ "@keyframes spin": { to: { transform: "rotate(360deg)" } } }} />
              <Text fontSize="12px" color="#7f8c9b">Loading vitals records…</Text>
            </VStack>
          </Flex>
        ) : (
          <VStack spacing="20px" align="stretch">
            
            {/* Patient Demographics Banner */}
            <Flex bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="20px" align="center" justify="space-between" wrap="wrap" gap="16px">
              <HStack spacing="16px" align="start">
                <Avatar size="lg" name={selectedPatient?.patient_name} bg="#1a73e8" color="white" />
                <Box>
                  <Heading fontSize="16px" fontWeight="600" color="#2c3e50">{selectedPatient?.patient_name}</Heading>
                  <Text fontSize="12px" color="#7f8c9b" mt="2px">{selectedPatient?.gender || 'N/A'} • {selectedPatient?.age || 'N/A'} yrs</Text>
                  <HStack spacing="16px" mt="12px">
                    <Box>
                      <Text fontSize="10px" color="#b0b8c4" textTransform="uppercase" fontWeight="600">Patient ID</Text>
                      <Text fontSize="12px" color="#2c3e50" fontWeight="500">{selectedPatient?.patient_id}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="#b0b8c4" textTransform="uppercase" fontWeight="600">UMR No</Text>
                      <Text fontSize="12px" color="#2c3e50" fontWeight="500">{selectedPatient?.umr_no}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="#b0b8c4" textTransform="uppercase" fontWeight="600">Visit ID</Text>
                      <Text fontSize="12px" color="#2c3e50" fontWeight="500">{selectedPatient?.visit_id}</Text>
                    </Box>
                  </HStack>
                </Box>
              </HStack>
              
              <Box bg="#fff5f5" border="1px solid #fed7d7" borderRadius="6px" p="12px" maxW="400px">
                <Text fontSize="10px" color="#dc2626" textTransform="uppercase" fontWeight="600">Chief Complaint</Text>
                <Text fontSize="12px" color="#2c3e50" mt="4px">{selectedPatient?.cheif_complaint || 'Not recorded'}</Text>
                {selectedPatient?.preferred_department && (
                  <Text fontSize="11px" color="#7f8c9b" mt="8px">{selectedPatient.preferred_department.department_name}</Text>
                )}
              </Box>
            </Flex>

            {/* Latest Vitals Quick Stats */}
            {latestVitals && (
              <Box>
                <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" mb="10px" fontWeight="600">Latest Reading</Text>
                <SimpleGrid columns={{ base: 2, md: 4, lg: 8 }} spacing="12px">
                  {[
                    { label: 'Temp', val: latestVitals.temperature, unit: '°C', type: 'temperature', icon: Thermometer, color: '#ea580c' },
                    { label: 'Heart Rate', val: latestVitals.heart_rate, unit: 'bpm', type: 'heart_rate', icon: Heart, color: '#dc2626' },
                    { label: 'BP Sys', val: latestVitals.blood_pressure_systolic, unit: 'mmHg', type: 'systolic', icon: Wind, color: '#1a73e8' },
                    { label: 'BP Dia', val: latestVitals.blood_pressure_diastolic, unit: 'mmHg', type: 'diastolic', icon: Wind, color: '#63B3ED' },
                    { label: 'SpO2', val: latestVitals.spo2, unit: '%', type: 'spo2', icon: Droplets, color: '#7c3aed' },
                    { label: 'Resp Rate', val: latestVitals.respiratory_rate, unit: '/min', type: 'respiratory_rate', icon: Activity, color: '#0d9488' },
                    { label: 'Weight', val: latestVitals.weight, unit: 'kg', type: 'weight', icon: Scale, color: '#d97706' },
                    { label: 'Height', val: latestVitals.height, unit: 'cm', type: 'height', icon: Ruler, color: '#4a5568' },
                  ].map((stat, i) => (
                    <Box key={i} bg="white" border="1px solid #e8ecf1" borderTop="3px solid" borderColor={stat.color} borderRadius="6px" p="12px">
                      <HStack justify="space-between" mb="6px">
                        <Text fontSize="10px" color="#7f8c9b" fontWeight="600" textTransform="uppercase">{stat.label}</Text>
                        <Box as={stat.icon} size={12} color={stat.color} />
                      </HStack>
                      <Text fontSize="16px" fontWeight="600" color={getStatusColor(stat.type, stat.val)}>
                        {stat.val || '—'} <Text as="span" fontSize="11px" color="#b0b8c4">{stat.unit}</Text>
                      </Text>
                    </Box>
                  ))}
                </SimpleGrid>
              </Box>
            )}

            {/* Trends Section */}
            <Box>
              <Text fontSize="11px" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" mb="10px" fontWeight="600">Vital Signs Trends</Text>
              <SimpleGrid columns={{ base: 1, lg: 2 }} spacing="16px">
                <ClinicalChartCard title="Temperature (°C)" data={chartData} dataKey="temperature" color="#ea580c" unit="°C" range={getNormalRange('temperature')} />
                <ClinicalChartCard title="Heart Rate (bpm)" data={chartData} dataKey="heart_rate" color="#dc2626" unit="bpm" range={getNormalRange('heart_rate')} />
                <ClinicalChartCard title="SpO2 (%)" data={chartData} dataKey="spo2" color="#7c3aed" unit="%" range={getNormalRange('spo2')} />
                <ClinicalChartCard title="Respiratory Rate (/min)" data={chartData} dataKey="respiratory_rate" color="#0d9488" unit="/min" range={getNormalRange('respiratory_rate')} />
                <ClinicalChartCard title="Weight (kg)" data={chartData} dataKey="weight" color="#d97706" unit="kg" />
                <ClinicalChartCard title="Height (cm)" data={chartData} dataKey="height" color="#4a5568" unit="cm" />
              </SimpleGrid>
              <Box mt="16px">
                <ClinicalBPChartCard data={chartData} />
              </Box>
            </Box>

            {/* Vitals History Table */}
            <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
              <Flex justify="space-between" align="center" px="16px" py="12px" borderBottom="1px solid #e8ecf1">
                <Text fontSize="13px" fontWeight="600" color="#2c3e50">Vitals History Log</Text>
                <Flex bg="#e8f0fe" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
                  <Text fontSize="11px" fontWeight="600" color="#1a73e8">{vitals.length} Records</Text>
                </Flex>
              </Flex>
              <Box overflowX="auto">
                <Table variant="simple" size="sm">
                  <Thead bg="#fafbfc">
                    <Tr>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Date & Time</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Temp</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">HR</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">BP Sys</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">BP Dia</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">SpO2</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Resp</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Weight</Th>
                      <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" borderBottom="1px solid #e8ecf1">Height</Th>
                      <Th borderBottom="1px solid #e8ecf1"></Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {vitals.length === 0 ? (
                      <Tr><Td colSpan={10} textAlign="center" py="16px"><Text fontSize="12px" color="#7f8c9b">No vitals records found</Text></Td></Tr>
                    ) : (
                      vitals.map((vital, index) => (
                        <Tr key={index} _hover={{ bg: "#f8f9fb" }} borderBottom="1px solid #f0f2f5">
                          <Td py="10px" fontSize="12px">
                            <Text fontWeight="500" color="#2c3e50">{vital.date}</Text>
                            <Text fontSize="11px" color="#7f8c9b">{vital.time}</Text>
                          </Td>
                          <Td py="10px" fontSize="12px" color={getStatusColor('temperature', vital.temperature)} fontWeight="500">{vital.temperature || '—'}</Td>
                          <Td py="10px" fontSize="12px" color={getStatusColor('heart_rate', vital.heart_rate)} fontWeight="500">{vital.heart_rate || '—'}</Td>
                          <Td py="10px" fontSize="12px" color={getStatusColor('systolic', vital.blood_pressure_systolic)} fontWeight="500">{vital.blood_pressure_systolic || '—'}</Td>
                          <Td py="10px" fontSize="12px" color={getStatusColor('diastolic', vital.blood_pressure_diastolic)} fontWeight="500">{vital.blood_pressure_diastolic || '—'}</Td>
                          <Td py="10px" fontSize="12px" color={getStatusColor('spo2', vital.spo2)} fontWeight="500">{vital.spo2 || '—'}</Td>
                          <Td py="10px" fontSize="12px" color={getStatusColor('respiratory_rate', vital.respiratory_rate)} fontWeight="500">{vital.respiratory_rate || '—'}</Td>
                          <Td py="10px" fontSize="12px" color="#2c3e50">{vital.weight || '—'}</Td>
                          <Td py="10px" fontSize="12px" color="#2c3e50">{vital.height || '—'}</Td>
                          <Td py="10px">
                            <Tooltip label="View Details" hasArrow placement="top">
                              <IconButton icon={<FaEye fontSize="11px" />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#7f8c9b" borderRadius="6px" _hover={{ bg: "#e8f0fe", color: "#1a73e8" }} onClick={() => { setSelectedVital(vital); onOpen(); }} aria-label="View details" />
                            </Tooltip>
                          </Td>
                        </Tr>
                      ))
                    )}
                  </Tbody>
                </Table>
              </Box>
            </Box>
          </VStack>
        )}
      </Box>

      {/* Details Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="2xl">
        <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
        <ModalContent borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
          <ModalHeader bg="white" borderBottom="1px solid #e8ecf1" py="16px" px="20px">
            <HStack spacing="8px">
              <Activity size={18} color="#1a73e8" />
              <Text fontSize="14px" fontWeight="600" color="#2c3e50">Detailed Vitals Record</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody p="24px" bg="#F8FAFC">
            {selectedVital && (
              <Box mb="24px" pb="16px" borderBottom="1px solid #e8ecf1">
                <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">Recorded On</Text>
                <Text fontSize="13px" fontWeight="600" color="#2c3e50" mt="4px">{selectedVital.date} at {selectedVital.time}</Text>
              </Box>
            )}
            {selectedVital && (
              <SimpleGrid columns={{ base: 2, md: 4 }} spacing="16px">
                {[
                  { label: 'Temperature', val: selectedVital.temperature, unit: '°C', type: 'temperature' },
                  { label: 'Heart Rate', val: selectedVital.heart_rate, unit: 'bpm', type: 'heart_rate' },
                  { label: 'BP Systolic', val: selectedVital.blood_pressure_systolic, unit: 'mmHg', type: 'systolic' },
                  { label: 'BP Diastolic', val: selectedVital.blood_pressure_diastolic, unit: 'mmHg', type: 'diastolic' },
                  { label: 'SpO2', val: selectedVital.spo2, unit: '%', type: 'spo2' },
                  { label: 'Resp Rate', val: selectedVital.respiratory_rate, unit: '/min', type: 'respiratory_rate' },
                  { label: 'Weight', val: selectedVital.weight, unit: 'kg', type: 'weight' },
                  { label: 'Height', val: selectedVital.height, unit: 'cm', type: 'height' },
                ].map((stat, i) => (
                  <Box key={i} p="14px" bg="white" border="1px solid #e8ecf1" borderRadius="6px">
                    <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase" fontWeight="600">{stat.label}</Text>
                    <Text fontSize="18px" fontWeight="600" color={getStatusColor(stat.type, stat.val)} mt="4px">
                      {stat.val || '—'} <Text as="span" fontSize="12px" color="#b0b8c4">{stat.unit}</Text>
                    </Text>
                  </Box>
                ))}
              </SimpleGrid>
            )}
          </ModalBody>
          <ModalFooter bg="white" borderTop="1px solid #e8ecf1">
            <Button onClick={onClose} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" variant="outline" borderColor="#1a73e8" color="#1a73e8" _hover={{ bg: "#f5f7fa" }}>Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );

  return selectedPatient ? renderPatientDetail() : renderPatientList();
};

export default OpdVitalsDashboard;