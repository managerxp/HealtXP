import "../OPD/outpatient.css";
import React, { useState, useEffect } from 'react';
import {
    Box, Container, Heading, Text, Button, VStack, HStack, Flex,
    SimpleGrid, Input, InputGroup, InputLeftElement, InputRightElement,
    Badge, Avatar, Spinner, useToast, Breadcrumb, BreadcrumbItem, BreadcrumbLink,
    Center, Table, Thead, Tbody, Tr, Th, Td, TableContainer, Icon,
    IconButton, Tooltip, useDisclosure
} from '@chakra-ui/react';
import { SearchIcon, ChevronRightIcon, RepeatIcon } from '@chakra-ui/icons';
import { Users, UserCircle, Activity, MapPin, ArrowRight, QrCode, Scan } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import QRCodeScanner from '../../components/QRCodeScanner'

const BaseUrl = import.meta.env.VITE_API_URL;

const ActivePatientListPage = () => {
    const navigate = useNavigate();
    const toast = useToast();
    const [patients, setPatients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const { user } = useAuth();
    const hospital_id = user?.hospital_id;
    const { isOpen: isQrOpen, onOpen: onQrOpen, onClose: onQrClose } = useDisclosure();

    // Fetch patients
    const fetchPatients = async () => {
        try {
            setLoading(true);
            const response = await fetch(`${BaseUrl}/patients?hospital_id=${hospital_id}`);
            const result = await response.json();

            if (result.patients) {
                setPatients(result.patients);
            } else {
                setPatients([]);
            }
        } catch (error) {
            console.error('Error fetching patients:', error);
            toast({
                title: 'Error',
                description: 'Failed to load patients',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPatients();
    }, [hospital_id]);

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

    // Filter patients based on search term
    const filteredPatients = patients.filter(patient => {
        const term = searchTerm.toLowerCase();
        const matchesSearch = 
            patient.umr_no?.toLowerCase().includes(term) ||
            patient.patient_id?.toString().includes(term) ||
            patient.first_name?.toLowerCase().includes(term) ||
            patient.last_name?.toLowerCase().includes(term) ||
            patient.phone_number?.includes(term);

        return matchesSearch;
    });

    // Format date
    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    };

    // Handle patient selection - navigate to monitoring page
    const handleSelectPatient = (patient) => {
        const patientData = {
            patient_id: patient.patient_id,
            patient_name: `${patient.first_name} ${patient.last_name}`,
            first_name: patient.first_name,
            last_name: patient.last_name,
            gender: patient.gender,
            age: patient.age,
            blood_group: patient.blood_group,
            umr_no: patient.umr_no,
            phone_number: patient.phone_number,
            email_id: patient.email_id,
            address: `${patient.address_line1}, ${patient.city}, ${patient.state}`,
            created_at: patient.created_at,
            allergies: patient.allergies
        };

        navigate('/patient-monitoring', { state: { patient: patientData } });
    };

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
                            <Breadcrumb spacing="4px" separator={<ChevronRightIcon color="var(--hx-placeholder)" size="12px" />} fontSize="13px" mb="8px">
                                <BreadcrumbItem><BreadcrumbLink color="#6B6B75" href="/">Dashboard</BreadcrumbLink></BreadcrumbItem>
                                <BreadcrumbItem isCurrentPage><BreadcrumbLink color="#5f6b7a" fontWeight="500">Patient Registry</BreadcrumbLink></BreadcrumbItem>
                            </Breadcrumb>
                            <Flex align="center" gap="10px" mb="4px">
                                <Box bg="#F0EEFE" p="8px" borderRadius="6px"><Users size={16} color="#111111" /></Box>
                                <Heading as="h1" fontSize="18px" fontWeight="600" color="#161616">Patient Registry</Heading>
                            </Flex>
                            <Text fontSize="13px" color="var(--hx-muted)">Select a patient to view monitoring dashboard</Text>
                        </Box>
                        <Button 
                            leftIcon={<RepeatIcon size={12} />} 
                            variant="outline" 
                            borderColor="#EFEFEF" 
                            color="#5f6b7a" 
                            onClick={fetchPatients} 
                            isLoading={loading} 
                            size="sm" 
                            h="32px" 
                            px="14px" 
                            borderRadius="6px" 
                            fontSize="13px" 
                            _hover={{ bg: "#f5f7fa" }}
                        >
                            Refresh
                        </Button>
                    </Flex>

                    {/* Stats Cards */}
                    <SimpleGrid columns={{ base: 2, md: 4 }} spacing="12px" mb="8px">
                        <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #111111" borderRadius="8px" p="14px">
                            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Total Patients</Text>
                            <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{patients.length}</Text>
                        </Box>
                        <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #166534" borderRadius="8px" p="14px">
                            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Male Patients</Text>
                            <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{patients.filter(p => p.gender === 'male').length}</Text>
                        </Box>
                        <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #4A3FD1" borderRadius="8px" p="14px">
                            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Female Patients</Text>
                            <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{patients.filter(p => p.gender === 'female').length}</Text>
                        </Box>
                        <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #C2410C" borderRadius="8px" p="14px">
                            <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">Registered Today</Text>
                            <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">
                                {patients.filter(p => new Date(p.created_at).toDateString() === new Date().toDateString()).length}
                            </Text>
                        </Box>
                    </SimpleGrid>

                    {/* Search Bar with QR Scanner */}
                    <Flex mb="16px" gap="12px" align="center" bg="white" border="1px solid #EFEFEF" borderRadius="8px" px="14px" py="10px">
                        <SearchIcon size={12} color="#b0b8c4" />
                        <Input
                            placeholder="Search by UMR No, Patient ID, Name, or Phone..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            variant="unstyled"
                            fontSize="14px"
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
                                    <Text fontSize="13px" color="var(--hx-ink-2)" fontWeight="500">Clear</Text>
                                </Flex>
                            )}
                            <Tooltip label="Scan QR Code" placement="top">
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

                    {/* Patients Table */}
                    <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
                        <Flex justify="space-between" align="center" px="16px" py="10px" bg="#fafbfc" borderBottom="1px solid #EFEFEF">
                            <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">Patient List</Text>
                            <Flex bg="#F0EEFE" borderRadius="4px" px="8px" py="4px" align="center">
                                <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{filteredPatients.length} Records</Text>
                            </Flex>
                        </Flex>

                        {loading ? (
                            <Flex justify="center" align="center" h="300px">
                                <VStack spacing={3}>
                                    <Spinner size="lg" color="#111111" thickness="4px" />
                                    <Text fontSize="13px" color="var(--hx-muted)">Loading patients...</Text>
                                </VStack>
                            </Flex>
                        ) : filteredPatients.length === 0 ? (
                            <Flex justify="center" align="center" h="300px" flexDirection="column">
                                <Users size={24} color="#b0b8c4" />
                                <Text fontSize="13px" color="#6B6B75" fontWeight="500" mt="8px">No patients found</Text>
                                <Text fontSize="13px" color="var(--hx-placeholder)">
                                    {searchTerm ? 'Try adjusting your search terms' : 'No patients are currently registered'}
                                </Text>
                            </Flex>
                        ) : (
                            <TableContainer>
                                <Table variant="simple" size="sm">
                                    <Thead bg="#fafbfc">
                                        <Tr>
                                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Patient Information</Th>
                                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">UMR & Contact</Th>
                                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Address</Th>
                                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Registered Date</Th>
                                            <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="right">Action</Th>
                                        </Tr>
                                    </Thead>
                                    <Tbody>
                                        {filteredPatients.map((patient) => (
                                            <Tr key={patient.patient_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                                                <Td py="10px">
                                                    <HStack spacing="12px">
                                                        <Avatar
                                                            size="sm"
                                                            name={`${patient.first_name} ${patient.last_name}`}
                                                            bg="#F0EEFE"
                                                            color="#111111"
                                                        />
                                                        <Box>
                                                            <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                                                                {patient.first_name} {patient.last_name}
                                                            </Text>
                                                            <HStack spacing="6px" mt="2px">
                                                                <Text fontSize="13px" color="var(--hx-placeholder)">ID: {patient.patient_id}</Text>
                                                                <Text fontSize="13px" color="var(--hx-placeholder)">•</Text>
                                                                <Text fontSize="13px" color="var(--hx-placeholder)">{patient.age}y, {patient.gender}</Text>
                                                                {patient.blood_group && (
                                                                    <Flex bg="#fef2f2" borderRadius="4px" px="4px" py="1px" ml="4px">
                                                                        <Text fontSize="13px" fontWeight="600" color="var(--hx-danger)">{patient.blood_group}</Text>
                                                                    </Flex>
                                                                )}
                                                            </HStack>
                                                        </Box>
                                                    </HStack>
                                                </Td>
                                                
                                                <Td py="10px">
                                                    <VStack align="start" spacing="2px">
                                                        <Flex bg="#f5f3ff" borderRadius="4px" px="6px" py="2px" display="inline-flex">
                                                            <Text fontSize="13px" fontWeight="500" color="var(--hx-accent-ink)">UMR: {patient.umr_no}</Text>
                                                        </Flex>
                                                        <Text fontSize="13px" color="var(--hx-ink-2)">{patient.phone_number}</Text>
                                                    </VStack>
                                                </Td>
                                                
                                                <Td py="10px">
                                                    <HStack spacing="4px" align="start">
                                                        <MapPin size={10} color="#b0b8c4" className="mt-1" />
                                                        <VStack align="start" spacing="0">
                                                            <Text fontSize="13px" color="var(--hx-ink-2)" noOfLines={1}>{patient.address_line1}</Text>
                                                            <Text fontSize="13px" color="var(--hx-placeholder)">{patient.city}, {patient.state}</Text>
                                                        </VStack>
                                                    </HStack>
                                                </Td>
                                                
                                                <Td py="10px">
                                                    <Text fontSize="13px" color="var(--hx-ink-2)">{formatDate(patient.created_at)}</Text>
                                                </Td>
                                                
                                                <Td py="10px" textAlign="right">
                                                    <Button
                                                        size="sm"
                                                        h="28px"
                                                        px="12px"
                                                        bg="#111111"
                                                        color="white"
                                                        borderRadius="6px"
                                                        fontSize="13px"
                                                        fontWeight="500"
                                                        rightIcon={<ArrowRight size={12} />}
                                                        _hover={{ bg: "#262629" }}
                                                        onClick={() => handleSelectPatient(patient)}
                                                    >
                                                        Monitor
                                                    </Button>
                                                </Td>
                                            </Tr>
                                        ))}
                                    </Tbody>
                                </Table>
                            </TableContainer>
                        )}
                    </Box>
                </VStack>
            </Container>
        </Box>
    );
};

export default ActivePatientListPage;