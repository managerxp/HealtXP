import React, { useState, useEffect } from 'react';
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
    Spinner,
    useToast,
    Wrap,
    Grid,
    GridItem,
    Divider,
} from '@chakra-ui/react';
import { SearchIcon, CalendarIcon, ChevronRightIcon } from '@chakra-ui/icons';
import { User, Stethoscope, FileText, MapPin, Bed, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const BaseUrl = import .meta.env.VITE_API_URL;

const DischargeClearanceList = () => {
    const toast = useToast();
    const navigate = useNavigate();
    const [dischargeSummaries, setDischargeSummaries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filters, setFilters] = useState({
        discharge_type: 'all',
        condition: 'all'
    });

    // Fetch discharge summaries
    const fetchDischargeSummaries = async () => {
        try {
            setLoading(true);
            const response = await fetch(`${BaseUrl}/discharge-summaries/`);
            const result = await response.json();

            if (result.success) {
                setDischargeSummaries(result.data || []);
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('Error fetching discharge summaries:', error);
            toast({
                title: 'Error',
                description: 'Failed to load discharge summaries',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDischargeSummaries();
    }, []);

    // Filter discharge summaries
    const filteredSummaries = dischargeSummaries.filter(summary => {
        const matchesSearch = 
            `${summary.patient_first_name} ${summary.patient_last_name}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
            summary.patient_id?.toString().includes(searchTerm) ||
            summary.summary_id?.toString().includes(searchTerm) ||
            summary.admission_id?.toString().includes(searchTerm);

        const matchesType = filters.discharge_type === 'all' || summary.discharge_type === filters.discharge_type;
        const matchesCondition = filters.condition === 'all' || summary.condition_at_discharge === filters.condition;

        return matchesSearch && matchesType && matchesCondition;
    });

    const handleSearch = (value) => {
        setSearchTerm(value);
    };

    const handleFilterChange = (filterType, value) => {
        setFilters(prev => ({
            ...prev,
            [filterType]: value
        }));
    };

    const handleSelectPatient = (summary) => {
        navigate('/ipd-discharge-clearance', { state: { dischargeSummary: summary } });
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const getDischargeTypeColor = (type) => {
        const colors = {
            'Routine': 'green',
            'Against Medical Advice': 'red',
            'Referred': 'blue',
            'Absconded': 'orange',
            'LAMA': 'red',
            'Death': 'gray',
            'Transfer': 'purple'
        };
        return colors[type] || 'gray';
    };

    const getConditionColor = (condition) => {
        const colors = {
            'Stable': 'green',
            'Improved': 'blue',
            'Unchanged': 'yellow',
            'Worsened': 'orange',
            'Critical': 'red',
            'Expired': 'gray'
        };
        return colors[condition] || 'gray';
    };

    const calculateAge = (dateOfBirth) => {
        return Math.floor((new Date() - new Date(dateOfBirth)) / (365.25 * 24 * 60 * 60 * 1000));
    };

    return (
        <Box minH="100vh" bg="gray.50">
            <Container maxW="7xl" py={8}>
                {/* Header */}
                <VStack spacing={6} align="stretch" mb={8}>
                    <Flex justify="space-between" align="center">
                        <VStack align="start" spacing={2}>
                            <Heading size="xl" color="gray.800" fontWeight="semibold">
                                IPD Discharge Clearance
                            </Heading>
                            <Text color="gray.600" fontSize="lg">
                                Manage discharge clearance procedures
                            </Text>
                        </VStack>
                        <Badge colorScheme="blue" fontSize="lg" px={4} py={2} borderRadius="md">
                            {filteredSummaries.length} Patients
                        </Badge>
                    </Flex>
                </VStack>

                {/* Search and Filters */}
                <Card shadow="sm" border="1px" borderColor="gray.200" mb={6}>
                    <CardBody>
                        <SimpleGrid columns={{ base: 1, md: 4 }} gap={4} alignItems="end">
                            <FormControl>
                                <FormLabel color="gray.700" fontWeight="medium" fontSize="sm">Search Patients</FormLabel>
                                <InputGroup>
                                    <InputLeftElement>
                                        <SearchIcon color="gray.400" />
                                    </InputLeftElement>
                                    <Input
                                        placeholder="Name, ID, Admission..."
                                        value={searchTerm}
                                        onChange={(e) => handleSearch(e.target.value)}
                                        bg="white"
                                        borderColor="gray.300"
                                        fontSize="sm"
                                    />
                                </InputGroup>
                            </FormControl>

                            <FormControl>
                                <FormLabel color="gray.700" fontWeight="medium" fontSize="sm">Discharge Type</FormLabel>
                                <Select
                                    value={filters.discharge_type}
                                    onChange={(e) => handleFilterChange('discharge_type', e.target.value)}
                                    bg="white"
                                    borderColor="gray.300"
                                    fontSize="sm"
                                >
                                    <option value="all">All Types</option>
                                    <option value="Routine">Routine</option>
                                    <option value="Against Medical Advice">Against Medical Advice</option>
                                    <option value="Referred">Referred</option>
                                    <option value="Absconded">Absconded</option>
                                    <option value="LAMA">LAMA</option>
                                    <option value="Death">Death</option>
                                    <option value="Transfer">Transfer</option>
                                </Select>
                            </FormControl>

                            <FormControl>
                                <FormLabel color="gray.700" fontWeight="medium" fontSize="sm">Condition</FormLabel>
                                <Select
                                    value={filters.condition}
                                    onChange={(e) => handleFilterChange('condition', e.target.value)}
                                    bg="white"
                                    borderColor="gray.300"
                                    fontSize="sm"
                                >
                                    <option value="all">All Conditions</option>
                                    <option value="Stable">Stable</option>
                                    <option value="Improved">Improved</option>
                                    <option value="Unchanged">Unchanged</option>
                                    <option value="Worsened">Worsened</option>
                                    <option value="Critical">Critical</option>
                                    <option value="Expired">Expired</option>
                                </Select>
                            </FormControl>

                            <Button
                                onClick={fetchDischargeSummaries}
                                isLoading={loading}
                                colorScheme="blue"
                                size="md"
                                height="40px"
                            >
                                Refresh
                            </Button>
                        </SimpleGrid>
                    </CardBody>
                </Card>

                {/* Discharge Summaries List */}
                {loading ? (
                    <Flex justify="center" py={12}>
                        <VStack spacing={4}>
                            <Spinner size="xl" color="blue.500" thickness="3px" />
                            <Text color="gray.600">Loading discharge summaries...</Text>
                        </VStack>
                    </Flex>
                ) : filteredSummaries.length === 0 ? (
                    <Card shadow="sm" border="1px" borderColor="gray.200">
                        <CardBody py={16}>
                            <VStack spacing={4}>
                                <User size={64} color="#CBD5E0" />
                                <Text color="gray.500" fontSize="lg" fontWeight="medium">No discharge summaries found</Text>
                                <Text color="gray.400" fontSize="sm" textAlign="center">
                                    {searchTerm || filters.discharge_type !== 'all' || filters.condition !== 'all'
                                        ? 'Try adjusting your search criteria or filters' 
                                        : 'No patients available for discharge clearance'
                                    }
                                </Text>
                            </VStack>
                        </CardBody>
                    </Card>
                ) : (
                    <VStack spacing={4} align="stretch">
                        {filteredSummaries.map((summary) => (
                            <Card 
                                key={summary.summary_id}
                                shadow="sm"
                                border="1px"
                                borderColor="gray.200"
                                _hover={{ 
                                    shadow: 'md', 
                                    borderColor: 'blue.300',
                                    transform: 'translateY(-1px)'
                                }}
                                transition="all 0.2s ease-in-out"
                                cursor="pointer"
                                onClick={() => handleSelectPatient(summary)}
                            >
                                <CardBody py={4}>
                                    <Grid 
                                        templateColumns={{ 
                                            base: "1fr", 
                                            md: "auto 1fr 200px 160px",
                                            lg: "auto 1fr 250px 180px" 
                                        }} 
                                        gap={6}
                                        alignItems="center"
                                    >
                                        {/* Patient Information */}
                                        <GridItem>
                                            <HStack spacing={4}>
                                                <Avatar
                                                    size="lg"
                                                    name={`${summary.patient_first_name} ${summary.patient_last_name}`}
                                                    bg="blue.500"
                                                    color="white"
                                                    fontWeight="bold"
                                                />
                                                <VStack align="start" spacing={1}>
                                                    <Heading size="md" color="gray.800" fontWeight="600">
                                                        {summary.patient_first_name} {summary.patient_last_name}
                                                    </Heading>
                                                    <Wrap spacing={2}>
                                                        <Badge colorScheme="blue" fontSize="xs" borderRadius="md">
                                                            PID: {summary.patient_id}
                                                        </Badge>
                                                        <Badge colorScheme="purple" fontSize="xs" borderRadius="md">
                                                            {summary.gender}, {calculateAge(summary.date_of_birth)}y
                                                        </Badge>
                                                        {summary.blood_group && (
                                                            <Badge colorScheme="red" fontSize="xs" borderRadius="md">
                                                                {summary.blood_group}
                                                            </Badge>
                                                        )}
                                                    </Wrap>
                                                </VStack>
                                            </HStack>
                                        </GridItem>

                                        {/* Medical Details */}
                                        <GridItem>
                                            <VStack align="start" spacing={3}>
                                                <HStack spacing={6}>
                                                    <VStack align="start" spacing={0}>
                                                        <Text fontSize="xs" color="gray.500" fontWeight="medium">SUMMARY ID</Text>
                                                        <Text fontSize="sm" fontWeight="600" color="gray.700">#{summary.summary_id}</Text>
                                                    </VStack>
                                                    <VStack align="start" spacing={0}>
                                                        <Text fontSize="xs" color="gray.500" fontWeight="medium">ADMISSION ID</Text>
                                                        <Text fontSize="sm" fontWeight="600" color="gray.700">#{summary.admission_id}</Text>
                                                    </VStack>
                                                    <VStack align="start" spacing={0}>
                                                        <Text fontSize="xs" color="gray.500" fontWeight="medium">CASE SHEET</Text>
                                                        <Text fontSize="sm" fontWeight="600" color="gray.700">#{summary.casesheet_id}</Text>
                                                    </VStack>
                                                </HStack>
                                                
                                                {summary.chief_complaint && (
                                                    <HStack spacing={2}>
                                                        <Stethoscope size={14} color="#718096" />
                                                        <Text fontSize="sm" color="gray.600" noOfLines={1} fontStyle="italic">
                                                            {summary.chief_complaint}
                                                        </Text>
                                                    </HStack>
                                                )}
                                            </VStack>
                                        </GridItem>

                                        {/* Discharge Information */}
                                        <GridItem>
                                            <VStack align="start" spacing={3}>
                                                <HStack spacing={4}>
                                                    <VStack align="start" spacing={0}>
                                                        <Text fontSize="xs" color="gray.500" fontWeight="medium">DISCHARGE</Text>
                                                        <Text fontSize="sm" fontWeight="600" color="gray.700">
                                                            {formatDate(summary.discharge_date)}
                                                        </Text>
                                                    </VStack>
                                                    <VStack align="start" spacing={0}>
                                                        <Text fontSize="xs" color="gray.500" fontWeight="medium">STAY</Text>
                                                        <Text fontSize="sm" fontWeight="600" color="gray.700">
                                                            {summary.length_of_stay_days}d
                                                        </Text>
                                                    </VStack>
                                                </HStack>
                                                
                                                <HStack spacing={2}>
                                                    <Badge 
                                                        colorScheme={getDischargeTypeColor(summary.discharge_type)}
                                                        fontSize="xs"
                                                        px={2}
                                                        py={1}
                                                        borderRadius="md"
                                                    >
                                                        {summary.discharge_type}
                                                    </Badge>
                                                    <Badge 
                                                        colorScheme={getConditionColor(summary.condition_at_discharge)}
                                                        fontSize="xs"
                                                        px={2}
                                                        py={1}
                                                        borderRadius="md"
                                                    >
                                                        {summary.condition_at_discharge}
                                                    </Badge>
                                                </HStack>
                                            </VStack>
                                        </GridItem>

                                        {/* Action Button - Properly Aligned */}
                                        <GridItem>
                                            <Flex justify="flex-end">
                                                <Button
                                                    colorScheme="blue"
                                                    rightIcon={<FileText size={16} />}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleSelectPatient(summary);
                                                    }}
                                                    size="md"
                                                    width="140px"
                                                    height="40px"
                                                    fontSize="sm"
                                                    fontWeight="600"
                                                    borderRadius="md"
                                                    bg="blue.600"
                                                    _hover={{
                                                        bg: "blue.700",
                                                        transform: "translateY(-1px)",
                                                        shadow: "md"
                                                    }}
                                                    _active={{
                                                        bg: "blue.800",
                                                        transform: "translateY(0px)"
                                                    }}
                                                    transition="all 0.2s"
                                                >
                                                    Initiate Clearance
                                                </Button>
                                            </Flex>
                                        </GridItem>
                                    </Grid>
                                </CardBody>
                            </Card>
                        ))}
                    </VStack>
                )}
            </Container>
        </Box>
    );
};

export default DischargeClearanceList;