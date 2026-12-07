import React, { useState } from 'react';
import {
    ChakraProvider,
    Box,
    Heading,
    Text,
    Card,
    CardHeader,
    CardBody,
    VStack,
    HStack,
    Grid,
    GridItem,
    Button,
    Select,
    Input,
    InputGroup,
    InputLeftElement,
    Badge,
    Flex,
    Spacer,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    Icon,
    SimpleGrid,
    Stat,
    StatLabel,
    StatNumber,
    useColorModeValue,
    Container,
} from '@chakra-ui/react';
import { SearchIcon, CalendarIcon, TimeIcon } from '@chakra-ui/icons';
import theme from '../../theme/theme';

const BedAllocationSystem = () => {
    const [selectedPatient, setSelectedPatient] = useState('');
    const [selectedRoom, setSelectedRoom] = useState('');
    const [roomType, setRoomType] = useState('');
    const [bedType, setBedType] = useState('');
    const [priority, setPriority] = useState('');
    const [duration, setDuration] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState('all');

    const cardBg = useColorModeValue('white', 'gray.700');
    const borderColor = useColorModeValue('gray.200', 'gray.600');

    const patients = [
        { id: 1, name: 'John Smith', mrn: 'MRN001', condition: 'Post-surgery', priority: 'high', age: 45 },
        { id: 2, name: 'Sarah Johnson', mrn: 'MRN002', condition: 'Cardiac monitoring', priority: 'medium', age: 62 },
        { id: 3, name: 'Mike Wilson', mrn: 'MRN003', condition: 'Recovery', priority: 'low', age: 38 },
        { id: 4, name: 'Emma Davis', mrn: 'MRN004', condition: 'ICU transfer', priority: 'critical', age: 29 }
    ];

    const rooms = [
        { id: '101', type: 'private', bedType: 'standard', status: 'available', ward: 'Ward A', floor: '1st Floor', lastCleaned: '2 hrs ago' },
        { id: '102', type: 'private', bedType: 'icu', status: 'available', ward: 'ICU', floor: '2nd Floor', lastCleaned: '1 hr ago' },
        { id: '103', type: 'semi-private', bedType: 'standard', status: 'occupied', ward: 'Ward B', floor: '1st Floor', lastCleaned: '4 hrs ago' },
        { id: '104', type: 'private', bedType: 'bariatric', status: 'available', ward: 'Ward A', floor: '1st Floor', lastCleaned: '30 min ago' },
        { id: '201', type: 'ward', bedType: 'standard', status: 'cleaning', ward: 'Ward C', floor: '2nd Floor', lastCleaned: 'In progress' },
        { id: '202', type: 'private', bedType: 'icu', status: 'maintenance', ward: 'ICU', floor: '2nd Floor', lastCleaned: '6 hrs ago' }
    ];

    const getPriorityColorScheme = (priority) => {
        const schemes = {
            critical: 'red',
            high: 'orange',
            medium: 'yellow',
            low: 'green'
        };
        return schemes[priority] || 'gray';
    };

    const getStatusColorScheme = (status) => {
        const schemes = {
            available: 'green',
            occupied: 'red',
            reserved: 'blue',
            cleaning: 'yellow',
            maintenance: 'gray'
        };
        return schemes[status] || 'gray';
    };

    const filteredRooms = rooms.filter(room => {
        const matchesSearch = room.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
            room.ward.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesFilter = filterStatus === 'all' || room.status === filterStatus;
        return matchesSearch && matchesFilter;
    });

    const availableRooms = filteredRooms.filter(room => room.status === 'available');

    const handleAssign = () => {
        if (selectedPatient && selectedRoom) {
            alert(`Patient ${selectedPatient} assigned to Room ${selectedRoom}`);
            // Reset form
            setSelectedPatient('');
            setSelectedRoom('');
            setRoomType('');
            setBedType('');
            setPriority('');
            setDuration('');
        } else {
            alert('Please select both patient and room');
        }
    };

    const roomStats = {
        available: rooms.filter(r => r.status === 'available').length,
        occupied: rooms.filter(r => r.status === 'occupied').length,
        maintenance: rooms.filter(r => r.status === 'maintenance').length,
        cleaning: rooms.filter(r => r.status === 'cleaning').length
    };

    const highPriorityCount = patients.filter(p => p.priority === 'critical' || p.priority === 'high').length;

    return (
        <ChakraProvider theme={theme}>
            <Box minH="100vh" bg="gradient-to-br" bgGradient="linear(to-br, blue.50, purple.100)" p={6}>
                <Container maxW="7xl">
                    {/* Header */}
                    <Box mb={8}>
                        <Heading size="md   " color="gray.800" mb={2}>
                            Room & Bed Allocation
                        </Heading>
                        <Text color="gray.600" fontSize="lg">
                            Efficiently manage patient room assignments and bed availability
                        </Text>
                    </Box>

                    <Grid templateColumns={{ base: '1fr', lg: '2fr 1fr' }} gap={6}>
                        {/* Patient Selection & Assignment Form */}
                        <GridItem>
                            <Card bg={cardBg} shadow="xl" borderRadius="2xl" overflow="hidden">
                                <CardHeader bg="gradient-to-r" bgGradient="linear(to-r, medical.600, medical.700)" color="white" p={6}>
                                    <Heading size="md" display="flex" alignItems="center" gap={2}>
                                        <Icon viewBox="0 0 24 24" boxSize={5}>
                                            <path fill="currentColor" d="M12 2C13.1 2 14 2.9 14 4C14 5.1 13.1 6 12 6C10.9 6 10 5.1 10 4C10 2.9 10.9 2 12 2ZM21 9V7L15 5.5V2H9V5.5L3 7V9H21ZM21 10H3V15H21V10Z" />
                                        </Icon>
                                        Patient Assignment
                                    </Heading>
                                </CardHeader>

                                <CardBody p={6}>
                                    {/* Patient Selection */}
                                    <Box mb={6}>
                                        <Text fontWeight="medium" color="gray.700" mb={3}>Select Patient</Text>
                                        <VStack spacing={3} align="stretch">
                                            {patients.map((patient) => (
                                                <Card
                                                    key={patient.id}
                                                    variant={selectedPatient === patient.name ? 'filled' : 'outline'}
                                                    bg={selectedPatient === patient.name ? 'blue.50' : 'white'}
                                                    borderColor={selectedPatient === patient.name ? 'blue.300' : borderColor}
                                                    borderWidth={2}
                                                    cursor="pointer"
                                                    _hover={{ shadow: 'md', borderColor: 'gray.300' }}
                                                    transition="all 0.2s"
                                                    onClick={() => setSelectedPatient(patient.name)}
                                                >
                                                    <CardBody p={4}>
                                                        <Flex justify="space-between" align="flex-start">
                                                            <Box>
                                                                <Heading size="sm" color="gray.800">{patient.name}</Heading>
                                                                <Text fontSize="sm" color="gray.600">{patient.mrn} • Age: {patient.age}</Text>
                                                                <Text fontSize="sm" color="gray.700" mt={1}>{patient.condition}</Text>
                                                            </Box>
                                                            <Badge
                                                                colorScheme={getPriorityColorScheme(patient.priority)}
                                                                variant="subtle"
                                                                fontSize="xs"
                                                                px={3}
                                                                py={1}
                                                                borderRadius="full"
                                                            >
                                                                {patient.priority.toUpperCase()}
                                                            </Badge>
                                                        </Flex>
                                                    </CardBody>
                                                </Card>
                                            ))}
                                        </VStack>
                                    </Box>

                                    {/* Assignment Details */}
                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={6}>
                                        <Box>
                                            <Text fontWeight="medium" color="gray.700" mb={2}>Priority Level</Text>
                                            <Select
                                                value={priority}
                                                onChange={(e) => setPriority(e.target.value)}
                                                placeholder="Select Priority"
                                                focusBorderColor="blue.500"
                                            >
                                                <option value="critical">Critical</option>
                                                <option value="high">High</option>
                                                <option value="medium">Medium</option>
                                                <option value="low">Low</option>
                                            </Select>
                                        </Box>

                                        <Box>
                                            <Text fontWeight="medium" color="gray.700" mb={2}>Expected Duration</Text>
                                            <Select
                                                value={duration}
                                                onChange={(e) => setDuration(e.target.value)}
                                                placeholder="Select Duration"
                                                focusBorderColor="blue.500"
                                            >
                                                <option value="1-3 days">1-3 days</option>
                                                <option value="4-7 days">4-7 days</option>
                                                <option value="1-2 weeks">1-2 weeks</option>
                                                <option value="2+ weeks">2+ weeks</option>
                                            </Select>
                                        </Box>

                                        <Box>
                                            <Text fontWeight="medium" color="gray.700" mb={2}>Preferred Room Type</Text>
                                            <Select
                                                value={roomType}
                                                onChange={(e) => setRoomType(e.target.value)}
                                                placeholder="Any Room Type"
                                                focusBorderColor="blue.500"
                                            >
                                                <option value="private">Private</option>
                                                <option value="semi-private">Semi-private</option>
                                                <option value="ward">Ward</option>
                                            </Select>
                                        </Box>

                                        <Box>
                                            <Text fontWeight="medium" color="gray.700" mb={2}>Required Bed Type</Text>
                                            <Select
                                                value={bedType}
                                                onChange={(e) => setBedType(e.target.value)}
                                                placeholder="Any Bed Type"
                                                focusBorderColor="blue.500"
                                            >
                                                <option value="standard">Standard</option>
                                                <option value="icu">ICU</option>
                                                <option value="bariatric">Bariatric</option>
                                            </Select>
                                        </Box>
                                    </SimpleGrid>

                                    {/* Room Selection */}
                                    <Box mb={6}>
                                        <Text fontWeight="medium" color="gray.700" mb={3}>Available Rooms</Text>
                                        <Box maxH="64" overflowY="auto">
                                            <VStack spacing={3} align="stretch">
                                                {availableRooms.map((room) => (
                                                    <Card
                                                        key={room.id}
                                                        variant={selectedRoom === room.id ? 'filled' : 'outline'}
                                                        bg={selectedRoom === room.id ? 'green.50' : 'white'}
                                                        borderColor={selectedRoom === room.id ? 'green.300' : borderColor}
                                                        borderWidth={2}
                                                        cursor="pointer"
                                                        _hover={{ shadow: 'md', borderColor: 'gray.300' }}
                                                        transition="all 0.2s"
                                                        onClick={() => setSelectedRoom(room.id)}
                                                    >
                                                        <CardBody p={4}>
                                                            <Flex justify="space-between" align="flex-start">
                                                                <Box>
                                                                    <Heading size="sm" color="gray.800" display="flex" alignItems="center" gap={2}>
                                                                        <Icon viewBox="0 0 24 24" boxSize={4}>
                                                                            <path fill="currentColor" d="M7,14H5V10H7V14M12,14H10V10H12V14M19,14H17V10H19V14M3,21H21V19H20V4H19V2H17V4H7V2H5V4H4V19H3V21M6,6H18V17H6V6Z" />
                                                                        </Icon>
                                                                        Room {room.id}
                                                                    </Heading>
                                                                    <Text fontSize="sm" color="gray.600" display="flex" alignItems="center" gap={1} mt={1}>
                                                                        <Icon viewBox="0 0 24 24" boxSize={3}>
                                                                            <path fill="currentColor" d="M12,11.5A2.5,2.5 0 0,1 9.5,9A2.5,2.5 0 0,1 12,6.5A2.5,2.5 0 0,1 14.5,9A2.5,2.5 0 0,1 12,11.5M12,2A7,7 0 0,0 5,9C5,14.25 12,22 12,22S19,14.25 19,9A7,7 0 0,0 12,2Z" />
                                                                        </Icon>
                                                                        {room.ward} • {room.floor}
                                                                    </Text>
                                                                    <Text fontSize="xs" color="gray.500" display="flex" alignItems="center" gap={1} mt={1}>
                                                                        <TimeIcon boxSize={3} />
                                                                        Cleaned: {room.lastCleaned}
                                                                    </Text>
                                                                </Box>
                                                                <Box textAlign="right">
                                                                    <Badge
                                                                        colorScheme={getStatusColorScheme(room.status)}
                                                                        variant="subtle"
                                                                        fontSize="xs"
                                                                        mb={1}
                                                                    >
                                                                        {room.status}
                                                                    </Badge>
                                                                    <Text fontSize="xs" color="gray.500">
                                                                        {room.type} • {room.bedType}
                                                                    </Text>
                                                                </Box>
                                                            </Flex>
                                                        </CardBody>
                                                    </Card>
                                                ))}
                                            </VStack>
                                        </Box>
                                    </Box>

                                    {/* Action Button */}
                                    <Button
                                        onClick={handleAssign}
                                        isDisabled={!selectedPatient || !selectedRoom}
                                        size="lg"
                                        width="full"
                                        bg="gradient-to-r"
                                        bgGradient="linear(to-r, medical.600, medical.700)"
                                        color="white"
                                        _hover={{
                                            bgGradient: "linear(to-r, medical.700, medical.800)"
                                        }}
                                        _disabled={{
                                            opacity: 0.5,
                                            cursor: 'not-allowed'
                                        }}
                                        leftIcon={
                                            <Icon viewBox="0 0 24 24" boxSize={5}>
                                                <path fill="currentColor" d="M9,20.42L2.79,14.21L5.62,11.38L9,14.77L18.88,4.88L21.71,7.71L9,20.42Z" />
                                            </Icon>
                                        }
                                    >
                                        Assign Patient to Room
                                    </Button>
                                </CardBody>
                            </Card>
                        </GridItem>

                        {/* Room Status Overview */}
                        <GridItem>
                            <VStack spacing={6} align="stretch">
                                {/* Search and Filter */}
                                <Card bg={cardBg} shadow="xl" borderRadius="2xl">
                                    <CardBody p={6}>
                                        <Heading size="lg" color="gray.800" mb={4} display="flex" alignItems="center" gap={2}>
                                            <Icon viewBox="0 0 24 24" boxSize={5}>
                                                <path fill="currentColor" d="M14,12V19.88C14.04,20.18 13.94,20.5 13.71,20.71C13.32,21.1 12.69,21.1 12.3,20.71L10.29,18.7L10.24,18.65C10.04,18.45 9.96,18.16 10.01,17.87L10.96,11.99L9.25,10.28L13.31,6.22L14.72,7.63L10.66,11.69L14,12M20.31,3.69C20.7,4.08 20.7,4.71 20.31,5.1L18.42,7L17,5.59L18.9,3.69C19.29,3.3 19.92,3.3 20.31,3.69M17,6.41L18.42,7.83L7.24,19L5.83,17.59L17,6.41Z" />
                                            </Icon>
                                            Room Overview
                                        </Heading>

                                        <VStack spacing={4}>
                                            <InputGroup>
                                                <InputLeftElement pointerEvents="none">
                                                    <SearchIcon color="gray.400" />
                                                </InputLeftElement>
                                                <Input
                                                    placeholder="Search rooms or ward..."
                                                    value={searchQuery}
                                                    onChange={(e) => setSearchQuery(e.target.value)}
                                                    focusBorderColor="blue.500"
                                                />
                                            </InputGroup>

                                            <Select
                                                value={filterStatus}
                                                onChange={(e) => setFilterStatus(e.target.value)}
                                                focusBorderColor="blue.500"
                                            >
                                                <option value="all">All Status</option>
                                                <option value="available">Available</option>
                                                <option value="occupied">Occupied</option>
                                                <option value="reserved">Reserved</option>
                                                <option value="cleaning">Cleaning</option>
                                                <option value="maintenance">Maintenance</option>
                                            </Select>
                                        </VStack>
                                    </CardBody>
                                </Card>

                                {/* Room Stats */}
                                <Card bg={cardBg} shadow="xl" borderRadius="2xl">
                                    <CardBody p={6}>
                                        <Heading size="lg" color="gray.800" mb={4}>Quick Stats</Heading>
                                        <VStack spacing={4}>
                                            <SimpleGrid columns={2} spacing={4} w="full">
                                                <Stat textAlign="center">
                                                    <StatLabel color="gray.600">Available</StatLabel>
                                                    <StatNumber color="green.600" fontSize="2xl">{roomStats.available}</StatNumber>
                                                </Stat>
                                                <Stat textAlign="center">
                                                    <StatLabel color="gray.600">Occupied</StatLabel>
                                                    <StatNumber color="red.600" fontSize="2xl">{roomStats.occupied}</StatNumber>
                                                </Stat>
                                                <Stat textAlign="center">
                                                    <StatLabel color="gray.600">Maintenance</StatLabel>
                                                    <StatNumber color="gray.600" fontSize="2xl">{roomStats.maintenance}</StatNumber>
                                                </Stat>
                                                <Stat textAlign="center">
                                                    <StatLabel color="gray.600">Cleaning</StatLabel>
                                                    <StatNumber color="yellow.600" fontSize="2xl">{roomStats.cleaning}</StatNumber>
                                                </Stat>
                                            </SimpleGrid>
                                        </VStack>
                                    </CardBody>
                                </Card>

                                {/* High Priority Alert */}
                                <Alert status="warning" borderRadius="2xl" p={6}>
                                    <AlertIcon />
                                    <Box>
                                        <AlertTitle>High Priority Patients</AlertTitle>
                                        <AlertDescription>
                                            {highPriorityCount} patients require immediate attention
                                        </AlertDescription>
                                    </Box>
                                </Alert>
                            </VStack>
                        </GridItem>
                    </Grid>
                </Container>
            </Box>
        </ChakraProvider>
    );
};

export default BedAllocationSystem;