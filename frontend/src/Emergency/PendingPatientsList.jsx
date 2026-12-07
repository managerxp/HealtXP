// PendingPatientsList.jsx
import React, { useState } from 'react';
import {
    Box,
    Container,
    Heading,
    Text,
    Button,
    VStack,
    HStack,
    Flex,
    SimpleGrid,
    FormControl,
    FormLabel,
    Input,
    Select,
    Card,
    CardBody,
    InputGroup,
    InputLeftElement,
    Badge,
    Avatar,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalCloseButton,
    useDisclosure,
    Icon,
    useBreakpointValue,
    Tooltip,
    Divider,
} from '@chakra-ui/react';
import { 
    SearchIcon, 
    ChevronDownIcon 
} from '@chakra-ui/icons';
import { 
    User, 
    Ambulance, 
    Heart, 
    Thermometer, 
    Activity,
    Gauge,
    Wind,
    Eye,
    Clock,
    AlertCircle,
    Stethoscope,
    Calendar,
    MapPin,
    AlertTriangle,
    ChevronRight,
    TrendingUp,
    TrendingDown,
    Minus
} from 'lucide-react';

const PendingPatientsList = ({ patients, onSelectPatient }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [filters, setFilters] = useState({
        triage_level: 'all',
        arrival_mode: 'all'
    });
    const [selectedPatient, setSelectedPatient] = useState(null);
    const { isOpen, onOpen, onClose } = useDisclosure();

    // Professional color palette
    const colors = {
        primary: {
            50: '#E6F6FF',
            100: '#BAE3FF',
            500: '#3182CE',
            600: '#2B6CB0',
            700: '#2C5282',
        },
        red: {
            50: '#FEF2F2',
            500: '#EF4444',
            600: '#DC2626',
        },
        yellow: {
            50: '#FFFBEB',
            500: '#F59E0B',
            600: '#D97706',
        },
        green: {
            50: '#F0FDF4',
            500: '#10B981',
            600: '#059669',
        },
        gray: {
            50: '#F9FAFB',
            100: '#F3F4F6',
            200: '#E5E7EB',
            300: '#D1D5DB',
            400: '#9CA3AF',
            500: '#6B7280',
            600: '#4B5563',
            700: '#374151',
            800: '#1F2937',
        }
    };

    // Professional gradient backgrounds
    const gradients = {
        card: 'linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)',
        header: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        red: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
        yellow: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
        green: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
        blue: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)',
    };

    const getTriageConfig = (level) => {
        const configs = {
            'Red': {
                gradient: gradients.red,
                color: colors.red[500],
                bg: colors.red[50],
                icon: AlertTriangle,
                priority: 'Critical'
            },
            'Yellow': {
                gradient: gradients.yellow,
                color: colors.yellow[500],
                bg: colors.yellow[50],
                icon: Clock,
                priority: 'Urgent'
            },
            'Green': {
                gradient: gradients.green,
                color: colors.green[500],
                bg: colors.green[50],
                icon: User,
                priority: 'Stable'
            },
            'Blue': {
                gradient: gradients.blue,
                color: colors.primary[500],
                bg: colors.primary[50],
                icon: User,
                priority: 'Minor'
            },
            'Black': {
                gradient: 'linear-gradient(135deg, #374151 0%, #1F2937 100%)',
                color: colors.gray[800],
                bg: colors.gray[50],
                icon: AlertTriangle,
                priority: 'Deceased'
            }
        };
        return configs[level] || configs.Green;
    };

    const getVitalStatus = (type, value) => {
        const configs = {
            heart_rate: {
                normal: [60, 100],
                caution: [50, 110],
                unit: 'bpm',
                icon: Heart,
                label: 'HR'
            },
            temperature: {
                normal: [36.5, 37.5],
                caution: [36, 38],
                unit: '°C',
                icon: Thermometer,
                label: 'Temp'
            },
            blood_pressure: {
                normal: [90, 120],
                caution: [80, 140],
                unit: 'mmHg',
                icon: Gauge,
                label: 'BP'
            },
            oxygen_saturation: {
                normal: [95, 100],
                caution: [90, 95],
                unit: '%',
                icon: Activity,
                label: 'SpO₂'
            },
            respiratory_rate: {
                normal: [12, 20],
                caution: [10, 24],
                unit: 'bpm',
                icon: Wind,
                label: 'RR'
            }
        };

        const config = configs[type];
        if (!config) return { status: 'normal', color: colors.green[500] };

        let status = 'normal';
        let color = colors.green[500];
        let trendIcon = Minus;

        if (type === 'blood_pressure') {
            const [systolic] = value.toString().split('/').map(Number);
            if (systolic < config.normal[0]) {
                status = 'low';
                color = colors.red[500];
                trendIcon = TrendingDown;
            } else if (systolic > config.normal[1]) {
                status = 'high';
                color = colors.red[500];
                trendIcon = TrendingUp;
            } else if (systolic < config.caution[0] || systolic > config.caution[1]) {
                status = 'caution';
                color = colors.yellow[500];
                trendIcon = TrendingUp;
            }
        } else {
            if (value < config.normal[0]) {
                status = 'low';
                color = colors.red[500];
                trendIcon = TrendingDown;
            } else if (value > config.normal[1]) {
                status = 'high';
                color = colors.red[500];
                trendIcon = TrendingUp;
            } else if (value < config.caution[0] || value > config.caution[1]) {
                status = 'caution';
                color = colors.yellow[500];
                trendIcon = TrendingUp;
            }
        }

        return { status, color, trendIcon, ...config };
    };

    const formatVitalValue = (type, value) => {
        if (type === 'blood_pressure') return value;
        const config = getVitalStatus(type, value);
        return `${value}${config.unit}`;
    };

    const formatTime = (timestamp) => {
        if (!timestamp) return '--:--';
        const date = new Date(timestamp);
        return date.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        });
    };

    const getArrivalIcon = (mode) => {
        switch (mode) {
            case 'Ambulance': return Ambulance;
            case 'Walk-in': return User;
            case 'Referral': return ChevronRight;
            default: return User;
        }
    };

    // Filter patients
    const filteredPatients = patients.filter(patient => {
        const matchesSearch = 
            patient.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            patient.emergency_id?.toLowerCase().includes(searchTerm.toLowerCase());

        const matchesTriage = filters.triage_level === 'all' || patient.triage_level === filters.triage_level;
        const matchesArrival = filters.arrival_mode === 'all' || patient.arrival_mode === filters.arrival_mode;

        return matchesSearch && matchesTriage && matchesArrival;
    });

    // Button handlers
    const handleSearch = (value) => {
        setSearchTerm(value);
    };

    const handleFilterChange = (filterType, value) => {
        setFilters(prev => ({
            ...prev,
            [filterType]: value
        }));
    };

    const handleViewDetails = (patient, e) => {
        e.stopPropagation();
        setSelectedPatient(patient);
        onOpen();
    };

    const handleMakeDecision = (patient, e) => {
        e.stopPropagation();
        onSelectPatient(patient);
    };

    // Professional Patient Card Component
    const PatientCard = ({ patient }) => {
        const triageConfig = getTriageConfig(patient.triage_level);
        const ArrivalIcon = getArrivalIcon(patient.arrival_mode);

        // Get vital signs in correct order
        const getOrderedVitals = () => {
            if (!patient.vital_sign) return [];
            
            const order = ['heart_rate', 'blood_pressure', 'oxygen_saturation', 'temperature', 'respiratory_rate'];
            return order
                .filter(key => patient.vital_sign[key] !== undefined)
                .map(key => ({
                    key,
                    value: patient.vital_sign[key],
                    ...getVitalStatus(key, patient.vital_sign[key])
                }));
        };

        const vitals = getOrderedVitals();

        return (
            <Card
                bg="white"
                border="1px solid"
                borderColor={colors.gray[200]}
                borderRadius="lg"
                shadow="sm"
                transition="all 0.2s ease"
                _hover={{
                    shadow: 'md',
                    borderColor: colors.primary[300],
                }}
                overflow="hidden"
            >
                <CardBody p={5}>
                    <Flex 
                        direction={{ base: 'column', lg: 'row' }}
                        gap={5}
                        align={{ base: 'stretch', lg: 'center' }}
                    >
                        {/* Patient Avatar & Basic Info */}
                        <Flex 
                            direction="column"
                            gap={4}
                            flex={{ base: '1', lg: '0 0 240px' }}
                            minW={0}
                        >
                            <Flex gap={3} align="center">
                                <Box position="relative">
                                    <Avatar
                                        size="md"
                                        name={patient.patient_name}
                                        bg={colors.primary[500]}
                                        color="white"
                                        fontWeight="bold"
                                    />
                                    <Box
                                        position="absolute"
                                        bottom={-2}
                                        right={-2}
                                        width="20px"
                                        height="20px"
                                        borderRadius="full"
                                        bg={triageConfig.gradient}
                                        display="flex"
                                        alignItems="center"
                                        justifyContent="center"
                                        border="2px solid white"
                                    >
                                        <Icon 
                                            as={triageConfig.icon} 
                                            color="white" 
                                            boxSize={2.5}
                                        />
                                    </Box>
                                </Box>

                                <VStack align="start" spacing={1} flex="1" minW={0}>
                                    <Flex align="center" gap={2} width="100%">
                                        <Heading 
                                            size="sm" 
                                            color={colors.gray[800]}
                                            fontWeight="semibold"
                                            noOfLines={1}
                                            flex="1"
                                        >
                                            {patient.patient_name}
                                        </Heading>
                                        <Badge
                                            bg={triageConfig.bg}
                                            color={triageConfig.color}
                                            px={2}
                                            py={1}
                                            borderRadius="full"
                                            fontSize="2xs"
                                            fontWeight="bold"
                                            textTransform="uppercase"
                                        >
                                            {patient.triage_level}
                                        </Badge>
                                    </Flex>
                                    
                                    <Text color={colors.gray[600]} fontSize="sm">
                                        {patient.age}y • {patient.gender}
                                    </Text>

                                    <Flex gap={2} align="center" flexWrap="wrap">
                                        <Badge
                                            bg={colors.primary[50]}
                                            color={colors.primary[600]}
                                            px={2}
                                            py={0.5}
                                            borderRadius="md"
                                            fontSize="2xs"
                                            fontWeight="semibold"
                                        >
                                            {patient.emergency_id}
                                        </Badge>
                                        
                                        <Flex align="center" gap={1} color={colors.gray[500]}>
                                            <Clock size={12} />
                                            <Text fontSize="xs" fontWeight="medium">
                                                {formatTime(patient.arrival_time)}
                                            </Text>
                                        </Flex>
                                    </Flex>
                                </VStack>
                            </Flex>

                            {/* Arrival Mode */}
                            <Flex 
                                align="center" 
                                gap={3} 
                                bg={colors.gray[50]}
                                p={2}
                                borderRadius="md"
                            >
                                <Icon as={ArrivalIcon} color={colors.primary[500]} boxSize={4} />
                                <VStack align="start" spacing={0} flex="1">
                                    <Text fontSize="2xs" color={colors.gray[500]}>
                                        Arrival Mode
                                    </Text>
                                    <Text fontSize="sm" color={colors.gray[700]} fontWeight="semibold">
                                        {patient.arrival_mode}
                                    </Text>
                                </VStack>
                            </Flex>
                        </Flex>

                        {/* Vital Signs - Smaller Grid with smaller fonts */}
                        <Flex 
                            direction="column"
                            flex="1"
                            minW={0}
                            gap={2}
                        >
                            <Text 
                                fontSize="2xs" 
                                color={colors.gray[500]} 
                                fontWeight="semibold"
                                letterSpacing="wide"
                                mb={1}
                            >
                                VITAL SIGNS
                            </Text>
                            
                            {/* Smaller Grid Layout - 3 top, 2 bottom */}
                            <Box width="100%">
                                {/* Top Row - 3 vitals */}
                                <Flex gap={2} mb={2}>
                                    {vitals.slice(0, 3).map((vital, index) => (
                                        <Tooltip
                                            key={vital.key}
                                            label={`${vital.label}: ${formatVitalValue(vital.key, vital.value)}`}
                                            placement="top"
                                            hasArrow
                                        >
                                            <Box
                                                flex="1"
                                                minW="80px"
                                                maxW="100px"
                                                textAlign="center"
                                            >
                                                <VStack spacing={0.5} align="center">
                                                    <Flex align="center" gap={0.5}>
                                                        <Icon 
                                                            as={vital.icon} 
                                                            color={vital.color}
                                                            boxSize={3}
                                                        />
                                                        <Icon 
                                                            as={vital.trendIcon} 
                                                            color={vital.color}
                                                            boxSize={2.5}
                                                        />
                                                    </Flex>
                                                    
                                                    <Text 
                                                        fontSize="sm" 
                                                        fontWeight="bold" 
                                                        color={vital.color}
                                                        textAlign="center"
                                                        lineHeight="short"
                                                        noOfLines={1}
                                                    >
                                                        {formatVitalValue(vital.key, vital.value)}
                                                    </Text>
                                                    
                                                    <Text 
                                                        fontSize="2xs" 
                                                        color={colors.gray[500]} 
                                                        fontWeight="medium"
                                                    >
                                                        {vital.label}
                                                    </Text>
                                                </VStack>
                                            </Box>
                                        </Tooltip>
                                    ))}
                                </Flex>
                                
                                {/* Bottom Row - 2 vitals */}
                                {vitals.length > 3 && (
                                    <Flex gap={2}>
                                        {vitals.slice(3, 5).map((vital, index) => (
                                            <Tooltip
                                                key={vital.key}
                                                label={`${vital.label}: ${formatVitalValue(vital.key, vital.value)}`}
                                                placement="top"
                                                hasArrow
                                            >
                                                <Box
                                                    flex="1"
                                                    minW="80px"
                                                    maxW="100px"
                                                    textAlign="center"
                                                >
                                                    <VStack spacing={0.5} align="center">
                                                        <Flex align="center" gap={0.5}>
                                                            <Icon 
                                                                as={vital.icon} 
                                                                color={vital.color}
                                                                boxSize={3}
                                                            />
                                                            <Icon 
                                                                as={vital.trendIcon} 
                                                                color={vital.color}
                                                                boxSize={2.5}
                                                            />
                                                        </Flex>
                                                        
                                                        <Text 
                                                            fontSize="sm" 
                                                            fontWeight="bold" 
                                                            color={vital.color}
                                                            textAlign="center"
                                                            lineHeight="short"
                                                            noOfLines={1}
                                                        >
                                                            {formatVitalValue(vital.key, vital.value)}
                                                        </Text>
                                                        
                                                        <Text 
                                                            fontSize="2xs" 
                                                            color={colors.gray[500]} 
                                                            fontWeight="medium"
                                                        >
                                                            {vital.label}
                                                        </Text>
                                                    </VStack>
                                                </Box>
                                            </Tooltip>
                                        ))}
                                    </Flex>
                                )}
                            </Box>
                        </Flex>

                        {/* Action Buttons */}
                        <Flex 
                            direction="column"
                            gap={2}
                            flex={{ base: '1', lg: '0 0 160px' }}
                            minW={0}
                        >
                            <VStack spacing={2} align="stretch">
                                <Button
                                    variant="outline"
                                    leftIcon={<Eye size={14} />}
                                    onClick={(e) => handleViewDetails(patient, e)}
                                    size="sm"
                                    height="36px"
                                    borderRadius="md"
                                    borderColor={colors.gray[300]}
                                    color={colors.gray[700]}
                                    fontWeight="semibold"
                                    fontSize="xs"
                                    _hover={{
                                        bg: colors.gray[50],
                                        borderColor: colors.primary[500],
                                        color: colors.primary[600],
                                    }}
                                >
                                    View Details
                                </Button>
                                
                                <Button
                                    bg={colors.primary[500]}
                                    color="white"
                                    leftIcon={<Stethoscope size={14} />}
                                    onClick={(e) => handleMakeDecision(patient, e)}
                                    size="sm"
                                    height="36px"
                                    borderRadius="md"
                                    fontWeight="semibold"
                                    fontSize="xs"
                                    _hover={{
                                        bg: colors.primary[600],
                                        shadow: 'md',
                                    }}
                                >
                                    Assess Patient
                                </Button>
                            </VStack>
                        </Flex>
                    </Flex>
                </CardBody>
            </Card>
        );
    };

    // Patient Details Modal
    const PatientDetailsModal = ({ patient, isOpen, onClose }) => {
        if (!patient) return null;
        const triageConfig = getTriageConfig(patient.triage_level);

        return (
            <Modal isOpen={isOpen} onClose={onClose} size="4xl">
                <ModalOverlay />
                <ModalContent borderRadius="xl">
                    <ModalHeader pb={4} borderBottom="1px solid" borderColor={colors.gray[200]}>
                        <Flex justify="space-between" align="center">
                            <VStack align="start" spacing={1}>
                                <Heading size="lg" color={colors.gray[800]}>
                                    Patient Details
                                </Heading>
                                <Text color={colors.gray[600]} fontSize="sm">
                                    Complete medical assessment
                                </Text>
                            </VStack>
                            <Badge
                                bg={triageConfig.bg}
                                color={triageConfig.color}
                                px={4}
                                py={2}
                                borderRadius="full"
                                fontSize="sm"
                                fontWeight="bold"
                                textTransform="uppercase"
                            >
                                {patient.triage_level} Priority
                            </Badge>
                        </Flex>
                    </ModalHeader>
                    
                    <ModalCloseButton />
                    
                    <ModalBody py={6}>
                        <VStack spacing={6} align="stretch">
                            {/* Patient Information */}
                            <Card bg={colors.gray[50]} border="1px solid" borderColor={colors.gray[200]} borderRadius="lg">
                                <CardBody>
                                    <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={4}>
                                        <VStack align="start" spacing={1}>
                                            <Text fontSize="xs" color={colors.gray[500]} fontWeight="semibold">Patient Name</Text>
                                            <Text fontSize="lg" fontWeight="semibold" color={colors.gray[800]}>{patient.patient_name}</Text>
                                        </VStack>
                                        <VStack align="start" spacing={1}>
                                            <Text fontSize="xs" color={colors.gray[500]} fontWeight="semibold">Age & Gender</Text>
                                            <Text fontSize="lg" fontWeight="semibold" color={colors.gray[800]}>{patient.age} years • {patient.gender}</Text>
                                        </VStack>
                                        <VStack align="start" spacing={1}>
                                            <Text fontSize="xs" color={colors.gray[500]} fontWeight="semibold">Emergency ID</Text>
                                            <Text fontSize="lg" fontWeight="semibold" color={colors.gray[800]}>{patient.emergency_id}</Text>
                                        </VStack>
                                    </SimpleGrid>
                                </CardBody>
                            </Card>

                            {/* Vital Signs in Modal */}
                            <Card border="1px solid" borderColor={colors.gray[200]} borderRadius="lg">
                                <CardBody>
                                    <Heading size="sm" color={colors.gray[700]} mb={4}>Vital Signs</Heading>
                                    <SimpleGrid columns={{ base: 2, md: 3, lg: 5 }} gap={4}>
                                        {patient.vital_sign && Object.entries(patient.vital_sign).map(([key, value]) => {
                                            if (key === 'pain_level') return null;
                                            
                                            const vitalConfig = getVitalStatus(key, value);
                                            const formattedValue = formatVitalValue(key, value);
                                            
                                            return (
                                                <Box
                                                    key={key}
                                                    p={4}
                                                    bg={colors.gray[50]}
                                                    borderRadius="lg"
                                                    textAlign="center"
                                                >
                                                    <VStack spacing={2} align="center">
                                                        <Flex align="center" gap={1}>
                                                            <Icon 
                                                                as={vitalConfig.icon} 
                                                                color={vitalConfig.color}
                                                                boxSize={5}
                                                            />
                                                            <Icon 
                                                                as={vitalConfig.trendIcon} 
                                                                color={vitalConfig.color}
                                                                boxSize={4}
                                                            />
                                                        </Flex>
                                                        
                                                        <Text 
                                                            fontSize="xl" 
                                                            fontWeight="bold" 
                                                            color={vitalConfig.color}
                                                        >
                                                            {formattedValue}
                                                        </Text>
                                                        
                                                        <Text 
                                                            fontSize="xs" 
                                                            color={colors.gray[500]} 
                                                            fontWeight="medium"
                                                            textTransform="uppercase"
                                                        >
                                                            {vitalConfig.label}
                                                        </Text>
                                                    </VStack>
                                                </Box>
                                            );
                                        })}
                                    </SimpleGrid>
                                </CardBody>
                            </Card>

                            {/* Action Buttons */}
                            <Flex justify="flex-end" gap={4} pt={4}>
                                <Button
                                    variant="outline"
                                    onClick={onClose}
                                    size="md"
                                    px={6}
                                    borderRadius="md"
                                    borderColor={colors.gray[300]}
                                    color={colors.gray[700]}
                                    fontWeight="semibold"
                                >
                                    Close
                                </Button>
                                <Button
                                    bg={colors.primary[500]}
                                    color="white"
                                    onClick={() => {
                                        onClose();
                                        onSelectPatient(patient);
                                    }}
                                    size="md"
                                    px={8}
                                    borderRadius="md"
                                    fontWeight="semibold"
                                    leftIcon={<Stethoscope size={18} />}
                                    _hover={{ bg: colors.primary[600] }}
                                >
                                    Begin Assessment
                                </Button>
                            </Flex>
                        </VStack>
                    </ModalBody>
                </ModalContent>
            </Modal>
        );
    };

    if (patients.length === 0) {
        return (
            <Card bg="white" border="1px solid" borderColor={colors.gray[200]} borderRadius="lg" shadow="sm">
                <CardBody>
                    <Flex direction="column" align="center" justify="center" py={12}>
                        <User size={64} color="#CBD5E0" />
                        <Heading size="md" color="gray.600" mb={2} mt={4}>
                            No Pending Patients
                        </Heading>
                        <Text color="gray.500">
                            All patients have been processed
                        </Text>
                    </Flex>
                </CardBody>
            </Card>
        );
    }

    return (
        <Box minH="100vh" bg={colors.gray[50]}>
            <Container maxW="full" px={{ base: 4, md: 6, lg: 8 }} py={6}>
                {/* Search and Filters */}
                <Card 
                    bg="white" 
                    border="1px solid" 
                    borderColor={colors.gray[200]}
                    borderRadius="lg"
                    shadow="sm"
                    mb={6}
                >
                    <CardBody p={5}>
                        <SimpleGrid columns={{ base: 1, md: 4 }} gap={4} alignItems="end">
                            <FormControl>
                                <FormLabel color={colors.gray[700]} fontWeight="semibold" fontSize="sm">Search Patients</FormLabel>
                                <InputGroup>
                                    <InputLeftElement>
                                        <SearchIcon color={colors.gray[400]} />
                                    </InputLeftElement>
                                    <Input
                                        placeholder="Search by name, ID..."
                                        value={searchTerm}
                                        onChange={(e) => handleSearch(e.target.value)}
                                        bg="white"
                                        border="1px solid"
                                        borderColor={colors.gray[300]}
                                        fontSize="sm"
                                        borderRadius="md"
                                        height="40px"
                                    />
                                </InputGroup>
                            </FormControl>

                            <FormControl>
                                <FormLabel color={colors.gray[700]} fontWeight="semibold" fontSize="sm">Triage Level</FormLabel>
                                <Select
                                    value={filters.triage_level}
                                    onChange={(e) => handleFilterChange('triage_level', e.target.value)}
                                    bg="white"
                                    border="1px solid"
                                    borderColor={colors.gray[300]}
                                    fontSize="sm"
                                    borderRadius="md"
                                    height="40px"
                                >
                                    <option value="all">All Triage Levels</option>
                                    <option value="Red">Critical (Red)</option>
                                    <option value="Yellow">Urgent (Yellow)</option>
                                    <option value="Green">Stable (Green)</option>
                                    <option value="Blue">Minor (Blue)</option>
                                </Select>
                            </FormControl>

                            <FormControl>
                                <FormLabel color={colors.gray[700]} fontWeight="semibold" fontSize="sm">Arrival Mode</FormLabel>
                                <Select
                                    value={filters.arrival_mode}
                                    onChange={(e) => handleFilterChange('arrival_mode', e.target.value)}
                                    bg="white"
                                    border="1px solid"
                                    borderColor={colors.gray[300]}
                                    fontSize="sm"
                                    borderRadius="md"
                                    height="40px"
                                >
                                    <option value="all">All Arrival Modes</option>
                                    <option value="Ambulance">Ambulance</option>
                                    <option value="Walk-in">Walk-in</option>
                                    <option value="Referral">Referral</option>
                                </Select>
                            </FormControl>

                            <Button
                                bg={colors.gray[100]}
                                color={colors.gray[700]}
                                _hover={{ bg: colors.gray[200] }}
                                size="md"
                                height="40px"
                                borderRadius="md"
                                fontWeight="semibold"
                                onClick={() => {
                                    setSearchTerm('');
                                    setFilters({ triage_level: 'all', arrival_mode: 'all' });
                                }}
                            >
                                Clear Filters
                            </Button>
                        </SimpleGrid>
                    </CardBody>
                </Card>

                {/* Patients List */}
                {filteredPatients.length === 0 ? (
                    <Card bg="white" border="1px solid" borderColor={colors.gray[200]} borderRadius="lg" shadow="sm">
                        <CardBody py={16}>
                            <VStack spacing={4}>
                                <AlertCircle size={64} color="#CBD5E0" />
                                <Text color="gray.500" fontSize="lg" fontWeight="medium">No patients found</Text>
                                <Text color="gray.400" fontSize="sm" textAlign="center">
                                    {searchTerm || filters.triage_level !== 'all' || filters.arrival_mode !== 'all'
                                        ? 'Try adjusting your search criteria or filters' 
                                        : 'No pending patients in queue'
                                    }
                                </Text>
                            </VStack>
                        </CardBody>
                    </Card>
                ) : (
                    <VStack spacing={3} align="stretch">
                        {filteredPatients.map((patient) => (
                            <PatientCard 
                                key={patient.emergency_id} 
                                patient={patient} 
                            />
                        ))}
                    </VStack>
                )}
            </Container>

            {/* Patient Details Modal */}
            <PatientDetailsModal 
                patient={selectedPatient}
                isOpen={isOpen}
                onClose={onClose}
            />
        </Box>
    );
};

export default PendingPatientsList;