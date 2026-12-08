import React, { useState, useEffect } from 'react';
import {
    Box, Container, VStack, HStack, Heading, Text, Button, Flex,
    SimpleGrid, Avatar, Spinner, useToast, Breadcrumb, BreadcrumbItem,
    BreadcrumbLink, Center, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
    Tabs, TabList, TabPanels, Tab, TabPanel, Alert, AlertIcon, Modal, 
    ModalOverlay, ModalContent, ModalHeader, ModalFooter, ModalBody, 
    ModalCloseButton, useDisclosure, Badge
} from '@chakra-ui/react';
import { ChevronRightIcon, ArrowBackIcon, ViewIcon } from '@chakra-ui/icons';
import { Activity, Heart, Thermometer, Droplets, Wind, TrendingUp, Scale, Ruler } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { 
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, 
    ResponsiveContainer, ReferenceLine 
} from 'recharts';

const BaseUrl = import.meta.env.VITE_API_URL;

// Custom Tooltip for Recharts
const CustomChartTooltip = ({ active, payload, label, formatter }) => {
    if (active && payload && payload.length) {
        return (
            <Box bg="white" p="12px" border="1px solid #EFEFEF" borderRadius="6px" boxShadow="md">
                <Text fontSize="11px" color="#969696" fontWeight="600" mb="6px">{label}</Text>
                {payload.map((entry, index) => (
                    <Text key={index} fontSize="13px" color="#161616" fontWeight="500">
                        {entry.name}: {formatter ? formatter(entry.value) : entry.value}
                    </Text>
                ))}
            </Box>
        );
    }
    return null;
};

const PatientMonitoringPage = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const paramPatientId = searchParams.get('patient_id');
    const toast = useToast();
    const { user } = useAuth();
    const hospitalId = user?.hospital_id;
    const { isOpen, onOpen, onClose } = useDisclosure();

    const [patientInfo, setPatientInfo] = useState(location.state?.patient || null);

    const [vitalSigns, setVitalSigns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [latestVitals, setLatestVitals] = useState(null);
    const [selectedVital, setSelectedVital] = useState(null);

    // If navigated directly via ?patient_id=X without state, resolve patient info
    useEffect(() => {
        if (!patientInfo && paramPatientId) {
            fetch(`${BaseUrl}/patients/${paramPatientId}`)
                .then(r => r.json())
                .then(d => {
                    const p = d.data || d.patient;
                    if (p) setPatientInfo(p);
                    else setPatientInfo({ patient_id: parseInt(paramPatientId, 10), first_name: 'Patient', last_name: '#' + paramPatientId });
                })
                .catch(() => {
                    setPatientInfo({ patient_id: parseInt(paramPatientId, 10), first_name: 'Patient', last_name: '#' + paramPatientId });
                });
        }
    }, [paramPatientId, patientInfo]);

    const effectivePatientId = patientInfo?.patient_id || paramPatientId || location.state?.patient?.patient_id;
    const patientData = patientInfo || location.state?.patient || {};

    const fetchVitalSigns = async () => {
        if (!effectivePatientId) {
            toast({ title: 'Error', description: 'No patient selected', status: 'error', duration: 3000 });
            navigate('/monitoring-dashboard');
            return;
        }

        try {
            setLoading(true);
            const response = await fetch(`${BaseUrl}/opd-vitals/patient?patient_id=${effectivePatientId}&hospital_id=${hospitalId}`);
            const result = await response.json();

            if (result.success && result.data) {
                const formattedData = result.data.map(record => {
                    const dateObj = new Date(record.created_at);
                    return {
                        id: record.vital_id,
                        date: dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
                        time: dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
                        datetime: dateObj,
                        timestamp: dateObj,
                        temperature: parseFloat(record.temperature) || null,
                        heart_rate: parseFloat(record.heart_rate) || null,
                        systolic: parseFloat(record.blood_pressure_systolic) || null,
                        diastolic: parseFloat(record.blood_pressure_diastolic) || null,
                        oxygen_saturation: parseFloat(record.spo2) || null,
                        respiratory_rate: parseFloat(record.respiratory_rate) || null,
                        weight: parseFloat(record.weight) || null,
                        height: parseFloat(record.height) || null,
                        blood_glucose: parseFloat(record.blood_glucose) || null,
                        pain_score: record.pain_score !== null && record.pain_score !== undefined ? parseInt(record.pain_score, 10) : null,
                        source: record.source || 'OPD',
                        admission_id: record.admission_id || null,
                        notes: record.notes || '',
                    };
                }).sort((a, b) => b.timestamp - a.timestamp);

                setVitalSigns(formattedData);
                setLatestVitals(formattedData.length > 0 ? formattedData[0] : null);
            } else {
                setVitalSigns([]);
                setLatestVitals(null);
            }
        } catch (error) {
            console.error('Error fetching vital signs:', error);
            toast({ title: 'Error', description: 'Failed to load vital signs data', status: 'error', duration: 3000 });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (effectivePatientId) {
            fetchVitalSigns();
        }
    }, [effectivePatientId, hospitalId]);

    const prepareChartData = () => {
        return vitalSigns.slice().reverse().map(vital => ({
            dateTimeLabel: `${vital.date} ${vital.time}`,
            temperature: vital.temperature || null,
            heart_rate: vital.heart_rate || null,
            oxygen_saturation: vital.oxygen_saturation || null,
            systolic: vital.systolic || null,
            diastolic: vital.diastolic || null,
            respiratory_rate: vital.respiratory_rate || null,
            weight: vital.weight || null,
            height: vital.height || null,
        }));
    };

    const chartData = prepareChartData();

    const getStatusColor = (type, value) => {
        if (!value) return '#5f6b7a';
        const ranges = {
            temperature: { min: 36.1, max: 37.2 },
            heart_rate: { min: 60, max: 100 },
            systolic: { min: 90, max: 120 },
            diastolic: { min: 60, max: 80 },
            oxygen_saturation: { min: 95, max: 100 },
            respiratory_rate: { min: 12, max: 20 },
        };
        const range = ranges[type];
        if (!range) return '#161616';
        return value >= range.min && value <= range.max ? '#161616' : '#dc2626';
    };

    const handleViewVitalDetails = (vital) => {
        setSelectedVital(vital);
        onOpen();
    };

    if (!patientData.patient_id) {
        return (
            <Center minH="100vh" bg="#F1F1F1">
                <VStack spacing={4}>
                    <Alert status="warning" borderRadius="8px" bg="#fffbeb" border="1px solid #fef3c7">
                        <AlertIcon color="#d97706" />
                        <Text fontSize="13px" color="#5f6b7a">No patient selected. Please select a patient from the list.</Text>
                    </Alert>
                    <Button bg="#111111" color="white" size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" onClick={() => navigate('/monitoring-dashboard')}>
                        Back to Patient List
                    </Button>
                </VStack>
            </Center>
        );
    }

    return (
        <Box bg="#F1F1F1" minH="100vh">
            <Container maxW="container.xl" py="24px">
                <VStack spacing="20px" align="stretch">
                    
                    {/* Header */}
                    <Flex justify="space-between" align="center" pb="16px" borderBottom="1px solid #EFEFEF">
                        <Box>
                            <Breadcrumb spacing="6px" separator={<ChevronRightIcon color="#b0b8c4" size="12px" />} fontSize="11px" mb="8px">
                                <BreadcrumbItem><BreadcrumbLink color="#969696" href="/">Dashboard</BreadcrumbLink></BreadcrumbItem>
                                <BreadcrumbItem><BreadcrumbLink color="#969696" onClick={() => navigate('/monitoring-dashboard')} cursor="pointer">Patient Registry</BreadcrumbLink></BreadcrumbItem>
                                <BreadcrumbItem isCurrentPage><BreadcrumbLink color="#5f6b7a" fontWeight="500">Monitoring</BreadcrumbLink></BreadcrumbItem>
                            </Breadcrumb>
                            <Flex align="center" gap="12px">
                                <Box bg="#F0EEFE" p="10px" borderRadius="8px"><Activity size={18} color="#111111" /></Box>
                                <Heading fontSize="20px" fontWeight="700" color="#161616">Patient Monitoring</Heading>
                            </Flex>
                        </Box>
                        <Button leftIcon={<ArrowBackIcon size={12} />} variant="outline" borderColor="#EFEFEF" color="#5f6b7a" onClick={() => navigate('/monitoring-dashboard')} size="sm" h="34px" px="14px" borderRadius="6px" fontSize="12px" _hover={{ bg: "#f5f7fa" }}>
                            Back to List
                        </Button>
                    </Flex>

                    {/* Patient Info Banner */}
                    <Box bg="white" border="1px solid #EFEFEF" borderLeft="4px solid #111111" borderRadius="10px" p="20px">
                        <Flex justify="space-between" align="center" wrap="wrap" gap="20px">
                            <HStack spacing="20px">
                                <Avatar size="lg" name={patientData.patient_name} bg="#111111" color="white" />
                                <Box>
                                    <Heading fontSize="18px" fontWeight="700" color="#161616">{patientData.patient_name}</Heading>
                                    <HStack spacing="8px" mt="6px">
                                        <Flex bg="#F0EEFE" borderRadius="6px" px="8px" py="3px"><Text fontSize="11px" color="#111111" fontWeight="600">ID: {patientData.patient_id}</Text></Flex>
                                        <Flex bg="#f5f3ff" borderRadius="6px" px="8px" py="3px"><Text fontSize="11px" color="#4A3FD1" fontWeight="600">UMR: {patientData.umr_no || 'N/A'}</Text></Flex>
                                        <Flex bg="#f0fdf4" borderRadius="6px" px="8px" py="3px"><Text fontSize="11px" color="#166534" fontWeight="600">{patientData.age}y, {patientData.gender}</Text></Flex>
                                        {patientData.blood_group && <Flex bg="#fef2f2" borderRadius="6px" px="8px" py="3px"><Text fontSize="11px" color="#dc2626" fontWeight="600">{patientData.blood_group}</Text></Flex>}
                                    </HStack>
                                </Box>
                            </HStack>
                            <HStack spacing="32px">
                                <Box textAlign="right">
                                    <Text fontSize="11px" color="#969696" textTransform="uppercase" fontWeight="600">Contact</Text>
                                    <Text fontSize="14px" color="#161616" fontWeight="500" mt="4px">{patientData.phone_number || 'N/A'}</Text>
                                </Box>
                                <Box textAlign="right">
                                    <Text fontSize="11px" color="#969696" textTransform="uppercase" fontWeight="600">Registered On</Text>
                                    <Text fontSize="14px" color="#161616" fontWeight="500" mt="4px">{new Date(patientData.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</Text>
                                </Box>
                            </HStack>
                        </Flex>
                    </Box>

                    {/* Tabs Navigation */}
                    <Tabs variant="unstyled">
                        <TabList borderBottom="1px solid #EFEFEF" mb="20px">
                            <Tab _selected={{ color: "#111111", borderBottom: "2px solid #111111" }} color="#969696" fontWeight="600" fontSize="13px" py="12px" px="20px" borderBottom="2px solid transparent" mb="-1px">
                                <HStack spacing="8px"><Activity size={16} /><Text>Vital Signs</Text></HStack>
                            </Tab>
                            <Tab _selected={{ color: "#111111", borderBottom: "2px solid #111111" }} color="#969696" fontWeight="600" fontSize="13px" py="12px" px="20px" borderBottom="2px solid transparent" mb="-1px">
                                <HStack spacing="8px"><TrendingUp size={16} /><Text>History & Charts</Text></HStack>
                            </Tab>
                        </TabList>

                        <TabPanels>
                            {/* Vital Signs Tab */}
                            <TabPanel p={0}>
                                {loading ? (
                                    <Flex justify="center" align="center" h="300px"><Spinner size="xl" color="#111111" thickness="4px" /></Flex>
                                ) : !latestVitals ? (
                                    <Flex justify="center" align="center" h="300px" flexDirection="column">
                                        <Activity size={32} color="#b0b8c4" />
                                        <Text fontSize="14px" color="#969696" fontWeight="500" mt="12px">No vital signs recorded yet</Text>
                                    </Flex>
                                ) : (
                                    <VStack spacing="20px" align="stretch">
                                        <SimpleGrid columns={{ base: 2, md: 4, lg: 7 }} spacing="12px">
                                            {/* Temp */}
                                            <Box bg="white" border="1px solid #EFEFEF" borderTop="4px solid #ea580c" borderRadius="8px" p="16px">
                                                <Flex justify="space-between" mb="8px"><Text fontSize="10px" color="#969696" textTransform="uppercase" fontWeight="600">Temp</Text><Thermometer size={14} color="#ea580c" /></Flex>
                                                <Text fontSize="20px" fontWeight="700" color={getStatusColor('temperature', latestVitals.temperature)}>{latestVitals.temperature || '--'} <Text as="span" fontSize="12px" color="#b0b8c4">°C</Text></Text>
                                            </Box>
                                            {/* HR */}
                                            <Box bg="white" border="1px solid #EFEFEF" borderTop="4px solid #dc2626" borderRadius="8px" p="16px">
                                                <Flex justify="space-between" mb="8px"><Text fontSize="10px" color="#969696" textTransform="uppercase" fontWeight="600">Heart Rate</Text><Heart size={14} color="#dc2626" /></Flex>
                                                <Text fontSize="20px" fontWeight="700" color={getStatusColor('heart_rate', latestVitals.heart_rate)}>{latestVitals.heart_rate || '--'} <Text as="span" fontSize="12px" color="#b0b8c4">bpm</Text></Text>
                                            </Box>
                                            {/* BP */}
                                            <Box bg="white" border="1px solid #EFEFEF" borderTop="4px solid #111111" borderRadius="8px" p="16px">
                                                <Flex justify="space-between" mb="8px"><Text fontSize="10px" color="#969696" textTransform="uppercase" fontWeight="600">Blood Press</Text><Wind size={14} color="#111111" /></Flex>
                                                <Text fontSize="20px" fontWeight="700" color={getStatusColor('systolic', latestVitals.systolic)}>{latestVitals.systolic || '--'}/{latestVitals.diastolic || '--'} <Text as="span" fontSize="12px" color="#b0b8c4">mmHg</Text></Text>
                                            </Box>
                                            {/* SpO2 */}
                                            <Box bg="white" border="1px solid #EFEFEF" borderTop="4px solid #4A3FD1" borderRadius="8px" p="16px">
                                                <Flex justify="space-between" mb="8px"><Text fontSize="10px" color="#969696" textTransform="uppercase" fontWeight="600">SpO2</Text><Droplets size={14} color="#4A3FD1" /></Flex>
                                                <Text fontSize="20px" fontWeight="700" color={getStatusColor('oxygen_saturation', latestVitals.oxygen_saturation)}>{latestVitals.oxygen_saturation || '--'} <Text as="span" fontSize="12px" color="#b0b8c4">%</Text></Text>
                                            </Box>
                                            {/* Resp */}
                                            <Box bg="white" border="1px solid #EFEFEF" borderTop="4px solid #166534" borderRadius="8px" p="16px">
                                                <Flex justify="space-between" mb="8px"><Text fontSize="10px" color="#969696" textTransform="uppercase" fontWeight="600">Resp Rate</Text><Activity size={14} color="#166534" /></Flex>
                                                <Text fontSize="20px" fontWeight="700" color={getStatusColor('respiratory_rate', latestVitals.respiratory_rate)}>{latestVitals.respiratory_rate || '--'} <Text as="span" fontSize="12px" color="#b0b8c4">/min</Text></Text>
                                            </Box>
                                            {/* Weight */}
                                            <Box bg="white" border="1px solid #EFEFEF" borderTop="4px solid #d97706" borderRadius="8px" p="16px">
                                                <Flex justify="space-between" mb="8px"><Text fontSize="10px" color="#969696" textTransform="uppercase" fontWeight="600">Weight</Text><Scale size={14} color="#d97706" /></Flex>
                                                <Text fontSize="20px" fontWeight="700" color="#161616">{latestVitals.weight || '--'} <Text as="span" fontSize="12px" color="#b0b8c4">kg</Text></Text>
                                            </Box>
                                            {/* Height */}
                                            <Box bg="white" border="1px solid #EFEFEF" borderTop="4px solid #0891b2" borderRadius="8px" p="16px">
                                                <Flex justify="space-between" mb="8px"><Text fontSize="10px" color="#969696" textTransform="uppercase" fontWeight="600">Height</Text><Ruler size={14} color="#0891b2" /></Flex>
                                                <Text fontSize="20px" fontWeight="700" color="#161616">{latestVitals.height || '--'} <Text as="span" fontSize="12px" color="#b0b8c4">cm</Text></Text>
                                            </Box>
                                        </SimpleGrid>

                                        {/* Recent Vitals Table */}
                                        <Box bg="white" border="1px solid #EFEFEF" borderRadius="10px" overflow="hidden">
                                            <Flex justify="space-between" align="center" px="20px" py="12px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
                                                <Text fontSize="14px" fontWeight="600" color="#161616">Recent Vitals History</Text>
                                                <Flex bg="#F0EEFE" borderRadius="6px" px="8px" py="4px"><Text fontSize="11px" color="#111111" fontWeight="600">{vitalSigns.length} Records</Text></Flex>
                                            </Flex>
                                            <TableContainer>
                                                <Table variant="simple" size="sm">
                                                    <Thead bg="#fafbfc">
                                                        <Tr>
                                                            <Th fontSize="11px" color="#969696" textTransform="uppercase" borderBottom="1px solid #EFEFEF">Date & Time</Th>
                                                            <Th fontSize="11px" color="#969696" textTransform="uppercase" borderBottom="1px solid #EFEFEF">Source</Th>
                                                            <Th fontSize="11px" color="#969696" textTransform="uppercase" borderBottom="1px solid #EFEFEF">Temp</Th>
                                                            <Th fontSize="11px" color="#969696" textTransform="uppercase" borderBottom="1px solid #EFEFEF">HR (bpm)</Th>
                                                            <Th fontSize="11px" color="#969696" textTransform="uppercase" borderBottom="1px solid #EFEFEF">BP (mmHg)</Th>
                                                            <Th fontSize="11px" color="#969696" textTransform="uppercase" borderBottom="1px solid #EFEFEF">SpO2 (%)</Th>
                                                            <Th fontSize="11px" color="#969696" textTransform="uppercase" borderBottom="1px solid #EFEFEF">Glucose</Th>
                                                            <Th fontSize="11px" color="#969696" textTransform="uppercase" borderBottom="1px solid #EFEFEF" textAlign="right">Action</Th>
                                                        </Tr>
                                                    </Thead>
                                                    <Tbody>
                                                        {vitalSigns.slice(0, 15).map((vital) => (
                                                            <Tr key={vital.id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                                                                <Td py="10px">
                                                                    <Text fontSize="13px" fontWeight="500" color="#161616">{vital.date}</Text>
                                                                    <Text fontSize="12px" color="#b0b8c4">{vital.time}</Text>
                                                                </Td>
                                                                <Td>
                                                                    <Badge 
                                                                        fontSize="10px" 
                                                                        colorScheme={vital.source === 'IPD' ? 'purple' : vital.source?.includes('Round') ? 'teal' : 'blue'}
                                                                    >
                                                                        {vital.source || 'OPD'}
                                                                    </Badge>
                                                                </Td>
                                                                <Td fontSize="13px" color={getStatusColor('temperature', vital.temperature)} fontWeight="500">{vital.temperature ? `${vital.temperature}°` : '--'}</Td>
                                                                <Td fontSize="13px" color={getStatusColor('heart_rate', vital.heart_rate)} fontWeight="500">{vital.heart_rate || '--'}</Td>
                                                                <Td fontSize="13px" color={getStatusColor('systolic', vital.systolic)} fontWeight="500">{vital.systolic || '--'}/{vital.diastolic || '--'}</Td>
                                                                <Td fontSize="13px" color={getStatusColor('oxygen_saturation', vital.oxygen_saturation)} fontWeight="500">{vital.oxygen_saturation ? `${vital.oxygen_saturation}%` : '--'}</Td>
                                                                <Td fontSize="13px" color="#4A3FD1" fontWeight="500">{vital.blood_glucose ? `${vital.blood_glucose}` : '--'}</Td>
                                                                <Td textAlign="right">
                                                                    <Button leftIcon={<ViewIcon size={12} />} size="xs" h="26px" px="10px" variant="ghost" color="#5f6b7a" _hover={{ bg: "#F0EEFE", color: "#111111" }} onClick={() => handleViewVitalDetails(vital)}>View</Button>
                                                                </Td>
                                                            </Tr>
                                                        ))}
                                                    </Tbody>
                                                </Table>
                                            </TableContainer>
                                        </Box>
                                    </VStack>
                                )}
                            </TabPanel>

                            {/* History & Charts Tab (Single Column View) */}
                            <TabPanel p={0}>
                                {loading ? (
                                    <Flex justify="center" align="center" h="300px"><Spinner size="xl" color="#111111" thickness="4px" /></Flex>
                                ) : vitalSigns.length === 0 ? (
                                    <Flex justify="center" align="center" h="300px" flexDirection="column">
                                        <TrendingUp size={32} color="#b0b8c4" />
                                        <Text fontSize="14px" color="#969696" fontWeight="500" mt="12px">No history data available</Text>
                                    </Flex>
                                ) : (
                                    <VStack spacing="16px" align="stretch">
                                        {/* BP Chart */}
                                        <Box bg="white" border="1px solid #EFEFEF" borderRadius="10px" p="24px">
                                            <Flex justify="space-between" align="center" mb="20px">
                                                <HStack spacing="8px"><Box w="8px" h="8px" bg="#111111" borderRadius="2px"></Box><Text fontSize="15px" fontWeight="600" color="#161616">Blood Pressure Trend (mmHg)</Text></HStack>
                                                <HStack spacing="16px">
                                                    <HStack spacing="4px"><Box w="10px" h="10px" bg="#111111" borderRadius="2px"></Box><Text fontSize="12px" color="#969696">Systolic</Text></HStack>
                                                    <HStack spacing="4px"><Box w="10px" h="10px" bg="#166534" borderRadius="2px"></Box><Text fontSize="12px" color="#969696">Diastolic</Text></HStack>
                                                </HStack>
                                            </Flex>
                                            <Box h="280px" w="100%">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                                        <defs>
                                                            <linearGradient id="colorSys" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#111111" stopOpacity={0.3}/><stop offset="95%" stopColor="#111111" stopOpacity={0}/></linearGradient>
                                                            <linearGradient id="colorDia" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#166534" stopOpacity={0.3}/><stop offset="95%" stopColor="#166534" stopOpacity={0}/></linearGradient>
                                                        </defs>
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                                                        <XAxis dataKey="dateTimeLabel" tick={{ fontSize: 11, fill: '#969696' }} axisLine={false} tickLine={false} />
                                                        <YAxis tick={{ fontSize: 11, fill: '#969696' }} axisLine={false} tickLine={false} />
                                                        <RechartsTooltip content={<CustomChartTooltip />} />
                                                        <ReferenceLine y={120} stroke="#cbd5e1" strokeDasharray="4 4" label={{ value: 'Sys Max (120)', fill: '#94a3b8', fontSize: 10, position: 'insideTopRight' }} />
                                                        <ReferenceLine y={80} stroke="#cbd5e1" strokeDasharray="4 4" label={{ value: 'Dia Max (80)', fill: '#94a3b8', fontSize: 10, position: 'insideBottomRight' }} />
                                                        <Area type="monotone" dataKey="systolic" name="Systolic" stroke="#111111" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSys)" />
                                                        <Area type="monotone" dataKey="diastolic" name="Diastolic" stroke="#166534" strokeWidth={2.5} fillOpacity={1} fill="url(#colorDia)" />
                                                    </AreaChart>
                                                </ResponsiveContainer>
                                            </Box>
                                        </Box>

                                        {/* HR Chart */}
                                        <Box bg="white" border="1px solid #EFEFEF" borderRadius="10px" p="24px">
                                            <Flex justify="space-between" align="center" mb="20px">
                                                <HStack spacing="8px"><Box w="8px" h="8px" bg="#dc2626" borderRadius="2px"></Box><Text fontSize="15px" fontWeight="600" color="#161616">Heart Rate Trend (bpm)</Text></HStack>
                                            </Flex>
                                            <Box h="280px" w="100%">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                                        <defs><linearGradient id="colorHR" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#dc2626" stopOpacity={0.3}/><stop offset="95%" stopColor="#dc2626" stopOpacity={0}/></linearGradient></defs>
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                                                        <XAxis dataKey="dateTimeLabel" tick={{ fontSize: 11, fill: '#969696' }} axisLine={false} tickLine={false} />
                                                        <YAxis tick={{ fontSize: 11, fill: '#969696' }} axisLine={false} tickLine={false} />
                                                        <RechartsTooltip content={<CustomChartTooltip />} />
                                                        <ReferenceLine y={100} stroke="#cbd5e1" strokeDasharray="4 4" label={{ value: 'Max (100)', fill: '#94a3b8', fontSize: 10, position: 'insideTopRight' }} />
                                                        <ReferenceLine y={60} stroke="#cbd5e1" strokeDasharray="4 4" label={{ value: 'Min (60)', fill: '#94a3b8', fontSize: 10, position: 'insideBottomRight' }} />
                                                        <Area type="monotone" dataKey="heart_rate" name="Heart Rate" stroke="#dc2626" strokeWidth={2.5} fillOpacity={1} fill="url(#colorHR)" />
                                                    </AreaChart>
                                                </ResponsiveContainer>
                                            </Box>
                                        </Box>

                                        {/* Temp Chart */}
                                        <Box bg="white" border="1px solid #EFEFEF" borderRadius="10px" p="24px">
                                            <Flex justify="space-between" align="center" mb="20px">
                                                <HStack spacing="8px"><Box w="8px" h="8px" bg="#ea580c" borderRadius="2px"></Box><Text fontSize="15px" fontWeight="600" color="#161616">Temperature Trend (°C)</Text></HStack>
                                            </Flex>
                                            <Box h="280px" w="100%">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                                        <defs><linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ea580c" stopOpacity={0.3}/><stop offset="95%" stopColor="#ea580c" stopOpacity={0}/></linearGradient></defs>
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                                                        <XAxis dataKey="dateTimeLabel" tick={{ fontSize: 11, fill: '#969696' }} axisLine={false} tickLine={false} />
                                                        <YAxis tick={{ fontSize: 11, fill: '#969696' }} domain={[34, 42]} axisLine={false} tickLine={false} />
                                                        <RechartsTooltip content={<CustomChartTooltip />} />
                                                        <ReferenceLine y={37.2} stroke="#cbd5e1" strokeDasharray="4 4" label={{ value: 'Fever Threshold (37.2)', fill: '#94a3b8', fontSize: 10, position: 'insideTopRight' }} />
                                                        <Area type="monotone" dataKey="temperature" name="Temperature" stroke="#ea580c" strokeWidth={2.5} fillOpacity={1} fill="url(#colorTemp)" />
                                                    </AreaChart>
                                                </ResponsiveContainer>
                                            </Box>
                                        </Box>

                                        {/* SpO2 Chart */}
                                        <Box bg="white" border="1px solid #EFEFEF" borderRadius="10px" p="24px">
                                            <Flex justify="space-between" align="center" mb="20px">
                                                <HStack spacing="8px"><Box w="8px" h="8px" bg="#4A3FD1" borderRadius="2px"></Box><Text fontSize="15px" fontWeight="600" color="#161616">SpO2 Trend (%)</Text></HStack>
                                            </Flex>
                                            <Box h="280px" w="100%">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                                        <defs><linearGradient id="colorSpo2" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#4A3FD1" stopOpacity={0.3}/><stop offset="95%" stopColor="#4A3FD1" stopOpacity={0}/></linearGradient></defs>
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                                                        <XAxis dataKey="dateTimeLabel" tick={{ fontSize: 11, fill: '#969696' }} axisLine={false} tickLine={false} />
                                                        <YAxis tick={{ fontSize: 11, fill: '#969696' }} domain={[80, 100]} axisLine={false} tickLine={false} />
                                                        <RechartsTooltip content={<CustomChartTooltip />} />
                                                        <ReferenceLine y={95} stroke="#cbd5e1" strokeDasharray="4 4" label={{ value: 'Min Normal (95)', fill: '#94a3b8', fontSize: 10, position: 'insideBottomRight' }} />
                                                        <Area type="monotone" dataKey="oxygen_saturation" name="SpO2" stroke="#4A3FD1" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSpo2)" />
                                                    </AreaChart>
                                                </ResponsiveContainer>
                                            </Box>
                                        </Box>

                                        {/* Resp Rate Chart */}
                                        <Box bg="white" border="1px solid #EFEFEF" borderRadius="10px" p="24px">
                                            <Flex justify="space-between" align="center" mb="20px">
                                                <HStack spacing="8px"><Box w="8px" h="8px" bg="#166534" borderRadius="2px"></Box><Text fontSize="15px" fontWeight="600" color="#161616">Respiratory Rate Trend (/min)</Text></HStack>
                                            </Flex>
                                            <Box h="280px" w="100%">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                                        <defs><linearGradient id="colorResp" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#166534" stopOpacity={0.3}/><stop offset="95%" stopColor="#166534" stopOpacity={0}/></linearGradient></defs>
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                                                        <XAxis dataKey="dateTimeLabel" tick={{ fontSize: 11, fill: '#969696' }} axisLine={false} tickLine={false} />
                                                        <YAxis tick={{ fontSize: 11, fill: '#969696' }} axisLine={false} tickLine={false} />
                                                        <RechartsTooltip content={<CustomChartTooltip />} />
                                                        <ReferenceLine y={20} stroke="#cbd5e1" strokeDasharray="4 4" label={{ value: 'Max (20)', fill: '#94a3b8', fontSize: 10, position: 'insideTopRight' }} />
                                                        <ReferenceLine y={12} stroke="#cbd5e1" strokeDasharray="4 4" label={{ value: 'Min (12)', fill: '#94a3b8', fontSize: 10, position: 'insideBottomRight' }} />
                                                        <Area type="monotone" dataKey="respiratory_rate" name="Resp Rate" stroke="#166534" strokeWidth={2.5} fillOpacity={1} fill="url(#colorResp)" />
                                                    </AreaChart>
                                                </ResponsiveContainer>
                                            </Box>
                                        </Box>

                                        {/* Weight Chart */}
                                        <Box bg="white" border="1px solid #EFEFEF" borderRadius="10px" p="24px">
                                            <Flex justify="space-between" align="center" mb="20px">
                                                <HStack spacing="8px"><Box w="8px" h="8px" bg="#d97706" borderRadius="2px"></Box><Text fontSize="15px" fontWeight="600" color="#161616">Weight Trend (kg)</Text></HStack>
                                            </Flex>
                                            <Box h="280px" w="100%">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                                        <defs><linearGradient id="colorWt" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#d97706" stopOpacity={0.3}/><stop offset="95%" stopColor="#d97706" stopOpacity={0}/></linearGradient></defs>
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                                                        <XAxis dataKey="dateTimeLabel" tick={{ fontSize: 11, fill: '#969696' }} axisLine={false} tickLine={false} />
                                                        <YAxis tick={{ fontSize: 11, fill: '#969696' }} axisLine={false} tickLine={false} />
                                                        <RechartsTooltip content={<CustomChartTooltip />} />
                                                        <Area type="monotone" dataKey="weight" name="Weight" stroke="#d97706" strokeWidth={2.5} fillOpacity={1} fill="url(#colorWt)" />
                                                    </AreaChart>
                                                </ResponsiveContainer>
                                            </Box>
                                        </Box>

                                        {/* Height Chart */}
                                        <Box bg="white" border="1px solid #EFEFEF" borderRadius="10px" p="24px">
                                            <Flex justify="space-between" align="center" mb="20px">
                                                <HStack spacing="8px"><Box w="8px" h="8px" bg="#0891b2" borderRadius="2px"></Box><Text fontSize="15px" fontWeight="600" color="#161616">Height Trend (cm)</Text></HStack>
                                            </Flex>
                                            <Box h="280px" w="100%">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                                        <defs><linearGradient id="colorHt" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#0891b2" stopOpacity={0.3}/><stop offset="95%" stopColor="#0891b2" stopOpacity={0}/></linearGradient></defs>
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                                                        <XAxis dataKey="dateTimeLabel" tick={{ fontSize: 11, fill: '#969696' }} axisLine={false} tickLine={false} />
                                                        <YAxis tick={{ fontSize: 11, fill: '#969696' }} axisLine={false} tickLine={false} />
                                                        <RechartsTooltip content={<CustomChartTooltip />} />
                                                        <Area type="monotone" dataKey="height" name="Height" stroke="#0891b2" strokeWidth={2.5} fillOpacity={1} fill="url(#colorHt)" />
                                                    </AreaChart>
                                                </ResponsiveContainer>
                                            </Box>
                                        </Box>

                                    </VStack>
                                )}
                            </TabPanel>
                        </TabPanels>
                    </Tabs>
                </VStack>
            </Container>

            {/* Modal for Vital Details */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg">
                <ModalOverlay backdropFilter="blur(4px)" bg="rgba(0,0,0,0.1)" />
                <ModalContent borderRadius="10px" border="1px solid #EFEFEF" overflow="hidden">
                    <ModalHeader bg="white" borderBottom="1px solid #EFEFEF" py="18px" px="24px"><Text fontSize="16px" fontWeight="600" color="#161616">Vital Signs Details</Text></ModalHeader>
                    <ModalCloseButton />
                    <ModalBody p="24px" bg="#F1F1F1">
                        {selectedVital && (
                            <SimpleGrid columns={2} spacing="16px">
                                <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF"><Text fontSize="11px" color="#969696">Date</Text><Text fontSize="14px" color="#161616" fontWeight="500" mt="6px">{selectedVital.date}</Text></Box>
                                <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF"><Text fontSize="11px" color="#969696">Time</Text><Text fontSize="14px" color="#161616" fontWeight="500" mt="6px">{selectedVital.time}</Text></Box>
                                <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF"><Text fontSize="11px" color="#969696">Temperature</Text><Text fontSize="14px" color={getStatusColor('temperature', selectedVital.temperature)} fontWeight="500" mt="6px">{selectedVital.temperature || '--'} °C</Text></Box>
                                <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF"><Text fontSize="11px" color="#969696">Heart Rate</Text><Text fontSize="14px" color={getStatusColor('heart_rate', selectedVital.heart_rate)} fontWeight="500" mt="6px">{selectedVital.heart_rate || '--'} bpm</Text></Box>
                                <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF"><Text fontSize="11px" color="#969696">Blood Pressure</Text><Text fontSize="14px" color={getStatusColor('systolic', selectedVital.systolic)} fontWeight="500" mt="6px">{selectedVital.systolic || '--'}/{selectedVital.diastolic || '--'} mmHg</Text></Box>
                                <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF"><Text fontSize="11px" color="#969696">SpO2</Text><Text fontSize="14px" color={getStatusColor('oxygen_saturation', selectedVital.oxygen_saturation)} fontWeight="500" mt="6px">{selectedVital.oxygen_saturation || '--'}%</Text></Box>
                                <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF"><Text fontSize="11px" color="#969696">Resp Rate</Text><Text fontSize="14px" color={getStatusColor('respiratory_rate', selectedVital.respiratory_rate)} fontWeight="500" mt="6px">{selectedVital.respiratory_rate || '--'}</Text></Box>
                                <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF"><Text fontSize="11px" color="#969696">Weight</Text><Text fontSize="14px" color="#161616" fontWeight="500" mt="6px">{selectedVital.weight || '--'} kg</Text></Box>
                                <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF"><Text fontSize="11px" color="#969696">Height</Text><Text fontSize="14px" color="#161616" fontWeight="500" mt="6px">{selectedVital.height || '--'} cm</Text></Box>
                                {selectedVital.notes && (
                                    <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF" gridColumn="span 2">
                                        <Text fontSize="11px" color="#969696">Clinical Notes</Text>
                                        <Text fontSize="14px" color="#5f6b7a" fontWeight="500" mt="6px">{selectedVital.notes}</Text>
                                    </Box>
                                )}
                            </SimpleGrid>
                        )}
                    </ModalBody>
                    <ModalFooter bg="white" borderTop="1px solid #EFEFEF">
                        <Button bg="#111111" color="white" onClick={onClose} size="sm" h="34px" px="18px" borderRadius="6px" fontSize="13px" _hover={{ bg: "#262629" }}>Close</Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    );
};

export default PatientMonitoringPage;