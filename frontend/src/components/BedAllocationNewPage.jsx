import React, { useState, useEffect } from 'react';
import {
    Box,
    Container,
    Heading,
    Text,
    Card,
    CardHeader,
    CardBody,
    Button,
    VStack,
    HStack,
    Flex,
    Icon,
    SimpleGrid,
    FormControl,
    FormLabel,
    Select,
    Textarea,
    Badge,
    Avatar,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    Spinner,
    useToast,
    useDisclosure,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalFooter,
    ModalBody,
    ModalCloseButton,
    Center,
    Tooltip,
    Wrap,
    WrapItem,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
} from '@chakra-ui/react';
import {
    MoveLeft,
    Bed,
    User,
    Building,
    MapPin,
    CheckCircle,
    DoorOpen,
    Building2,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const BaseUrl = import.meta.env.VITE_API_URL;

const BedAllocationNewPage = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();
    const hospital_id = user?.hospital_id; 
    const toast = useToast();

    const [patientInfo, setPatientInfo] = useState(null);
    const [availableBeds, setAvailableBeds] = useState([]);
    const [loading, setLoading] = useState(true);
    const [allocating, setAllocating] = useState(false);
    const [selectedBed, setSelectedBed] = useState(null);
    const [allocationNotes, setAllocationNotes] = useState('');
    const [activeTab, setActiveTab] = useState(0);

    const [filters, setFilters] = useState({
        building: '',
        floor: '',
        ward: '',
        room: ''
    });

    const [buildings, setBuildings] = useState([]);
    const [floors, setFloors] = useState([]);
    const [wards, setWards] = useState([]);
    const [rooms, setRooms] = useState([]);

    // Separate state for room beds and ward beds counts
    const [roomBedsCount, setRoomBedsCount] = useState(0);
    const [wardBedsCount, setWardBedsCount] = useState(0);
    const [roomBedsData, setRoomBedsData] = useState([]);
    const [wardBedsData, setWardBedsData] = useState([]);

    const { isOpen, onOpen, onClose } = useDisclosure();

    useEffect(() => {
        console.log('Location state:', location.state);

        if (location.state && location.state.patientId) {
            const state = location.state;
            setPatientInfo({
                hospitalId: hospital_id,
                patientId: state.patientId,
                patientName: state.patientName,
                casesheetId: state.casesheetId
            });

            // Validate required data
            if (!state.casesheetId) {
                toast({
                    title: 'Error',
                    description: 'Casesheet ID is missing. Please go back and try again.',
                    status: 'error',
                    duration: 5000,
                    isClosable: true,
                });
                return;
            }

            if (!hospital_id) {
                toast({
                    title: 'Error',
                    description: 'Hospital ID not found. Please login again.',
                    status: 'error',
                    duration: 5000,
                    isClosable: true,
                });
                return;
            }

            fetchPatientDetails(state.patientId);
            fetchMasterData();
        } else {
            toast({
                title: 'Error',
                description: 'Patient information not found. Please go back and select a patient.',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
            navigate('/patient-examination');
        }
    }, [location, navigate, toast, hospital_id]);

    const fetchPatientDetails = async (patientId) => {
        try {
            const response = await fetch(`${BaseUrl}/patients/${patientId}?hospital_id=${hospital_id}`);
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    setPatientInfo(prev => ({ ...prev, ...data.patient }));
                }
            }
        } catch (error) {
            console.error('Error fetching patient details:', error);
        }
    };

    const fetchMasterData = async () => {
        try {
            // Fetch buildings
            const buildingsResponse = await fetch(`${BaseUrl}/building-master?hospital_id=${hospital_id}`);
            if (buildingsResponse.ok) {
                const data = await buildingsResponse.json();
                if (data.buildings) {
                    setBuildings(data.buildings);
                }
            }
        } catch (error) {
            console.error('Error fetching master data:', error);
        }
    };

    const fetchFloorsByBuilding = async (buildingId) => {
        try {
            const response = await fetch(`${BaseUrl}/floor-master/floors/${buildingId}?hospital_id=${hospital_id}`);
            if (response.ok) {
                const floorsData = await response.json();
                setFloors(floorsData || []);
            } else {
                setFloors([]);
            }
        } catch (error) {
            console.error('Error fetching floors:', error);
            setFloors([]);
        }
    };

    const fetchWardsByFloor = async (floorId) => {
        try {
            const response = await fetch(`${BaseUrl}/wards-master/floors/${floorId}/wards?hospital_id=${hospital_id}`);
            if (response.ok) {
                const wardsData = await response.json();
                setWards(wardsData || []);
            } else {
                setWards([]);
            }
        } catch (error) {
            console.error('Error fetching wards:', error);
            setWards([]);
        }
    };

    const fetchRoomsByWard = async (wardCode) => {
        try {
            const response = await fetch(`${BaseUrl}/rooms-master/ward/${wardCode}?hospital_id=${hospital_id}`);
            if (response.ok) {
                const roomsData = await response.json();
                setRooms(roomsData || []);
            } else {
                setRooms([]);
            }
        } catch (error) {
            console.error('Error fetching rooms:', error);
            setRooms([]);
        }
    };

    const fetchBedsByRoom = async (roomCode) => {
        try {
            setLoading(true);
            const response = await fetch(`${BaseUrl}/beds-master/room/${roomCode}?hospital_id=${hospital_id}`);
            if (response.ok) {
                const bedsData = await response.json();
                // Filter only available beds
                const availableBeds = bedsData.filter(bed => bed.status === 'Available');
                setRoomBedsData(availableBeds);
                setRoomBedsCount(availableBeds.length);
                
                // Set available beds for current tab
                if (activeTab === 0) {
                    setAvailableBeds(availableBeds);
                }
            } else {
                setRoomBedsData([]);
                setRoomBedsCount(0);
                if (activeTab === 0) {
                    setAvailableBeds([]);
                }
            }
        } catch (error) {
            console.error('Error fetching room beds:', error);
            setRoomBedsData([]);
            setRoomBedsCount(0);
            if (activeTab === 0) {
                setAvailableBeds([]);
            }
            toast({
                title: 'Error',
                description: 'Failed to load beds for this room',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    const fetchBedsByWard = async (wardCode) => {
        try {
            setLoading(true);
            const response = await fetch(`${BaseUrl}/beds-master/ward/${wardCode}?hospital_id=${hospital_id}`);
            if (response.ok) {
                const bedsData = await response.json();
                // Filter only available beds
                const availableBeds = bedsData.filter(bed => 
                    bed.status === 'Available' &&
                    bed.room_code === null // Only beds directly in ward (not in rooms)
                );
                setWardBedsData(availableBeds);
                setWardBedsCount(availableBeds.length);
                
                // Set available beds for current tab
                if (activeTab === 1) {
                    setAvailableBeds(availableBeds);
                }
            } else {
                setWardBedsData([]);
                setWardBedsCount(0);
                if (activeTab === 1) {
                    setAvailableBeds([]);
                }
            }
        } catch (error) {
            console.error('Error fetching ward beds:', error);
            setWardBedsData([]);
            setWardBedsCount(0);
            if (activeTab === 1) {
                setAvailableBeds([]);
            }
            toast({
                title: 'Error',
                description: 'Failed to load beds for this ward',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    const handleFilterChange = async (field, value) => {
        const newFilters = {
            ...filters,
            [field]: value
        };

        if (field === 'building') {
            newFilters.floor = '';
            newFilters.ward = '';
            newFilters.room = '';
            setFloors([]);
            setWards([]);
            setRooms([]);
            setAvailableBeds([]);
            setRoomBedsData([]);
            setWardBedsData([]);
            setRoomBedsCount(0);
            setWardBedsCount(0);
            setSelectedBed(null);

            if (value) {
                const selectedBuilding = buildings.find(b => b.building_name === value);
                if (selectedBuilding) {
                    await fetchFloorsByBuilding(selectedBuilding.building_id);
                }
            }
        } else if (field === 'floor') {
            newFilters.ward = '';
            newFilters.room = '';
            setWards([]);
            setRooms([]);
            setAvailableBeds([]);
            setRoomBedsData([]);
            setWardBedsData([]);
            setRoomBedsCount(0);
            setWardBedsCount(0);
            setSelectedBed(null);

            if (value) {
                const selectedFloor = floors.find(f => f.floor_name === value);
                if (selectedFloor) {
                    await fetchWardsByFloor(selectedFloor.floor_id);
                }
            }
        } else if (field === 'ward') {
            newFilters.room = '';
            setRooms([]);
            setAvailableBeds([]);
            setRoomBedsData([]);
            setWardBedsData([]);
            setRoomBedsCount(0);
            setWardBedsCount(0);
            setSelectedBed(null);

            if (value) {
                const selectedWard = wards.find(w => w.ward_name === value);
                if (selectedWard) {
                    await fetchRoomsByWard(selectedWard.ward_code);
                    // Fetch ward beds when ward is selected
                    await fetchBedsByWard(selectedWard.ward_code);
                }
            }
        } else if (field === 'room') {
            setAvailableBeds([]);
            setRoomBedsData([]);
            setRoomBedsCount(0);
            setSelectedBed(null);

            if (value) {
                const selectedRoom = rooms.find(r => r.room_name === value);
                if (selectedRoom) {
                    await fetchBedsByRoom(selectedRoom.room_code);
                }
            }
        }

        setFilters(newFilters);
    };

    const handleTabChange = async (index) => {
        setActiveTab(index);
        setSelectedBed(null);

        // Set available beds based on the selected tab
        if (index === 0) {
            // Room beds tab
            setAvailableBeds(roomBedsData);
            if (filters.room && roomBedsData.length === 0) {
                // Refetch if no data but room is selected
                const selectedRoom = rooms.find(r => r.room_name === filters.room);
                if (selectedRoom) {
                    await fetchBedsByRoom(selectedRoom.room_code);
                }
            }
        } else if (index === 1) {
            // Ward beds tab
            setAvailableBeds(wardBedsData);
            if (filters.ward && wardBedsData.length === 0) {
                // Refetch if no data but ward is selected
                const selectedWard = wards.find(w => w.ward_name === filters.ward);
                if (selectedWard) {
                    await fetchBedsByWard(selectedWard.ward_code);
                }
            }
        }
    };

    const handleAllocateBed = async () => {
        if (!selectedBed) {
            toast({
                title: 'Error',
                description: 'Please select a bed first',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        try {
            setAllocating(true);

            // Get employee ID from auth context
            const employeeId = user?.id;
            const employeeName = user?.name || user?.first_name + ' ' + user?.last_name;
            const employeeRole = user?.role;
            const employeeEmail = user?.email;

            console.log('User data from auth:', user);
            console.log('Extracted employee ID:', employeeId);

            if (!employeeId) {
                throw new Error('Unable to get employee information. Please login again.');
            }

            if (!hospital_id) {
                throw new Error('Hospital ID not found. Please login again.');
            }

            // Prepare employee information for addtional_details
            const employeeInfo = {
                allocated_by: {
                    employee_id: parseInt(employeeId),
                    employee_name: employeeName || 'Unknown User',
                    role: employeeRole || 'Staff',
                    email: employeeEmail || 'N/A',
                    allocation_timestamp: new Date().toISOString(),
                    allocation_date: new Date().toLocaleDateString(),
                    allocation_time: new Date().toLocaleTimeString()
                }
            };

            // Prepare allocation data with hospital_id
            const allocationData = {
                hospital_id: parseInt(hospital_id),
                bed_id: parseInt(selectedBed.bed_id),
                patient_id: parseInt(patientInfo.patientId),
                casesheet_id: parseInt(patientInfo.casesheetId),
                notes: allocationNotes || `Bed allocated by ${employeeName || 'Staff'}`,
                addtional_details: employeeInfo,
                admission_reason: `Admitted to ${activeTab === 0 ? 'Room' : 'Ward'}: ${activeTab === 0 ? filters.room : filters.ward}`,
                admission_type: 'INPATIENT',
                admitted_by: parseInt(employeeId)
            };

            console.log('Sending allocation data with hospital_id:', allocationData);

            const response = await fetch(`${BaseUrl}/bed-allocations/create`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(allocationData),
            });

            const result = await response.json();
            console.log('Server response:', result);

            if (!response.ok) {
                throw new Error(result.message || 'Failed to allocate bed');
            }

            toast({
                title: 'Success',
                description: 'Bed allocated successfully',
                status: 'success',
                duration: 3000,
                isClosable: true,
            });

            navigate('/patient-examination');

        } catch (error) {
            console.error('Full error:', error);
            toast({
                title: 'Error',
                description: error.message || 'Failed to allocate bed. Please try again.',
                status: 'error',
                duration: 5000,
                isClosable: true,
            });
        } finally {
            setAllocating(false);
            onClose();
        }
    };

    const getBedTypeColor = (bedType) => {
        const colors = {
            'Regular': 'blue',
            'ICU': 'red',
            'Emergency': 'purple',
            'Private': 'green',
            'Semi-Private': 'orange',
            'General': 'gray'
        };
        return colors[bedType] || 'gray';
    };

    const renderBedLayout = () => {
        if (availableBeds.length === 0) return null;

        const locationType = activeTab === 0 ? 'Room' : 'Ward';
        const locationName = activeTab === 0 ? filters.room : filters.ward;

        return (
            <Box position="relative" bg="white" p={6} borderRadius="xl" border="2px solid" borderColor="gray.100">
                <Box textAlign="center" mb={6}>
                    <Heading size="md" color="gray.800">
                        {locationType}: {locationName}
                    </Heading>
                    <Text color="gray.600" fontSize="sm">
                        {availableBeds.length} beds available for allocation
                    </Text>
                </Box>

                <Wrap spacing={3} justify="center" maxH="600px" overflowY="auto" p={2}>
                    {availableBeds.map((bed) => {
                        const isSelected = selectedBed?.bed_id === bed.bed_id;

                        return (
                            <WrapItem key={bed.bed_id}>
                                <Tooltip
                                    label={`Bed ${bed.bed_number} - ${bed.bed_type} - ${bed.status}`}
                                    hasArrow
                                >
                                    <Box
                                        onClick={() => setSelectedBed(bed)}
                                        cursor="pointer"
                                        border="2px solid"
                                        borderColor={isSelected ? 'green.500' : 'blue.300'}
                                        borderRadius="lg"
                                        p={3}
                                        bg={isSelected ? 'green.50' : 'blue.50'}
                                        transition="all 0.2s ease"
                                        _hover={{
                                            transform: 'translateY(-2px)',
                                            shadow: 'md',
                                            borderColor: isSelected ? 'green.600' : 'blue.400'
                                        }}
                                        position="relative"
                                        width="100px"
                                        height="80px"
                                        display="flex"
                                        flexDirection="column"
                                        justifyContent="center"
                                        alignItems="center"
                                    >
                                        <Text
                                            fontSize="lg"
                                            fontWeight="bold"
                                            color={isSelected ? 'green.700' : 'gray.700'}
                                            mb={1}
                                        >
                                            {bed.bed_number}
                                        </Text>

                                        <Badge
                                            colorScheme={getBedTypeColor(bed.bed_type)}
                                            variant="subtle"
                                            fontSize="2xs"
                                            px={1}
                                        >
                                            {bed.bed_type}
                                        </Badge>

                                        <Box
                                            position="absolute"
                                            top={1}
                                            right={1}
                                            w="8px"
                                            h="8px"
                                            borderRadius="full"
                                            bg="green.500"
                                        />

                                        {isSelected && (
                                            <Box position="absolute" top={1} left={1}>
                                                <CheckCircle size={12} color="green" />
                                            </Box>
                                        )}
                                    </Box>
                                </Tooltip>
                            </WrapItem>
                        );
                    })}
                </Wrap>
            </Box>
        );
    };

    if (!patientInfo) {
        return (
            <Box minH="100vh" bg="white" display="flex" alignItems="center" justifyContent="center">
                <VStack spacing={4}>
                    <Spinner size="xl" color="blue.500" thickness="4px" />
                    <Text color="gray.600" fontSize="lg">
                        Loading patient information...
                    </Text>
                </VStack>
            </Box>
        );
    }

    return (
        <Box minH="100vh" bg="gray.50">
            {/* Header */}
            <Box bg="white" borderBottom="1px solid" borderColor="gray.200" py={6}>
                <Container maxW="7xl">
                    <Flex justify="space-between" align="center">
                        <VStack align="start" spacing={2}>
                            <Button
                                variant="ghost"
                                leftIcon={<MoveLeft size={20} />}
                                onClick={() => navigate(-1)}
                                mb={2}
                            >
                                Back
                            </Button>
                            <Heading size="xl" color="gray.800">
                                New Bed Allocation
                            </Heading>
                            <Text color="gray.600">
                                Select a bed for the patient
                            </Text>
                        </VStack>
                        {user && (
                            <Badge colorScheme="blue" variant="subtle" fontSize="sm" px={3} py={1}>
                                Hospital ID: {hospital_id} | Logged in as: {user.first_name} {user.last_name}
                            </Badge>
                        )}
                    </Flex>
                </Container>
            </Box>

            <Container maxW="7xl" py={8}>
                {/* Patient Information Card */}
                <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200" mb={6}>
                    <CardBody>
                        <HStack spacing={4}>
                            <Avatar
                                size="lg"
                                name={patientInfo.patientName}
                                bg="blue.500"
                                color="white"
                            />
                            <Box>
                                <Text fontWeight="600" fontSize="lg" color="gray.800">
                                    {patientInfo.patientName}
                                </Text>
                                <Text fontSize="sm" color="gray.600">
                                    Patient ID: {patientInfo.patientId} • Casesheet ID: {patientInfo.casesheetId} • Hospital ID: {hospital_id}
                                </Text>
                                <Text fontSize="sm" color="gray.600">
                                    Gender: {patientInfo.gender || 'N/A'} • Blood Group: {patientInfo.blood_group || 'N/A'}
                                </Text>
                            </Box>
                        </HStack>
                    </CardBody>
                </Card>

                {/* Location Selection Card */}
                <Card bg="white" shadow="sm" border="1px solid" borderColor="gray.200" mb={6}>
                    <CardHeader pb={3}>
                        <Heading size="md" color="gray.800">
                            <HStack spacing={2}>
                                <Icon as={MapPin} />
                                <Text>Select New Location</Text>
                            </HStack>
                        </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                        <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4}>
                            <FormControl>
                                <FormLabel fontSize="sm" fontWeight="medium" color="gray.700">Building</FormLabel>
                                <Select
                                    value={filters.building}
                                    onChange={(e) => handleFilterChange('building', e.target.value)}
                                    placeholder="Select Building"
                                    size="md"
                                    bg="white"
                                >
                                    {buildings.map(building => (
                                        <option key={building.building_id} value={building.building_name}>
                                            {building.building_name}
                                        </option>
                                    ))}
                                </Select>
                            </FormControl>

                            <FormControl>
                                <FormLabel fontSize="sm" fontWeight="medium" color="gray.700">Floor</FormLabel>
                                <Select
                                    value={filters.floor}
                                    onChange={(e) => handleFilterChange('floor', e.target.value)}
                                    placeholder={filters.building ? "Select Floor" : "Select Building First"}
                                    size="md"
                                    isDisabled={!filters.building}
                                    bg="white"
                                >
                                    {floors.map(floor => (
                                        <option key={floor.floor_id} value={floor.floor_name}>
                                            {floor.floor_name}
                                        </option>
                                    ))}
                                </Select>
                            </FormControl>

                            <FormControl>
                                <FormLabel fontSize="sm" fontWeight="medium" color="gray.700">Ward</FormLabel>
                                <Select
                                    value={filters.ward}
                                    onChange={(e) => handleFilterChange('ward', e.target.value)}
                                    placeholder={filters.floor ? "Select Ward" : "Select Floor First"}
                                    size="md"
                                    isDisabled={!filters.floor}
                                    bg="white"
                                >
                                    {wards.map(ward => (
                                        <option key={ward.ward_id} value={ward.ward_name}>
                                            {ward.ward_name}
                                        </option>
                                    ))}
                                </Select>
                            </FormControl>

                            <FormControl>
                                <FormLabel fontSize="sm" fontWeight="medium" color="gray.700">Room</FormLabel>
                                <Select
                                    value={filters.room}
                                    onChange={(e) => handleFilterChange('room', e.target.value)}
                                    placeholder={filters.ward ? (rooms.length > 0 ? "Select Room" : "No rooms available") : "Select Ward First"}
                                    size="md"
                                    isDisabled={!filters.ward || rooms.length === 0}
                                    bg="white"
                                >
                                    {rooms.map(room => (
                                        <option key={room.room_id} value={room.room_name}>
                                            {room.room_name} ({room.room_type})
                                        </option>
                                    ))}
                                </Select>
                            </FormControl>
                        </SimpleGrid>
                    </CardBody>
                </Card>

                {/* Bed Selection */}
                {(filters.ward || filters.room) && (
                    <Card bg="white" shadow="md" border="1px solid" borderColor="gray.200">
                        <CardHeader pb={3}>
                            <Flex justify="space-between" align="center">
                                <VStack align="start" spacing={1}>
                                    <Heading size="md" color="gray.800">
                                        Available Beds
                                    </Heading>
                                    <Text fontSize="sm" color="gray.600">
                                        Select beds from rooms or directly from ward
                                    </Text>
                                </VStack>
                                {selectedBed && (
                                    <Button
                                        colorScheme="green"
                                        leftIcon={<CheckCircle size={18} />}
                                        onClick={onOpen}
                                        size="lg"
                                    >
                                        Allocate Bed {selectedBed.bed_number}
                                    </Button>
                                )}
                            </Flex>
                        </CardHeader>
                        <CardBody>
                            <Tabs variant="enclosed" colorScheme="blue" onChange={handleTabChange}>
                                <TabList>
                                    <Tab>
                                        <HStack spacing={2}>
                                            <Icon as={DoorOpen} size={16} />
                                            <Text>Room Beds</Text>
                                            {filters.room && (
                                                <Badge 
                                                    colorScheme={roomBedsCount > 0 ? "blue" : "gray"} 
                                                    variant="solid" 
                                                    borderRadius="full" 
                                                    fontSize="xs"
                                                >
                                                    {roomBedsCount}
                                                </Badge>
                                            )}
                                        </HStack>
                                    </Tab>
                                    <Tab isDisabled={!filters.ward}>
                                        <HStack spacing={2}>
                                            <Icon as={Building2} size={16} />
                                            <Text>Ward Beds</Text>
                                            {filters.ward && (
                                                <Badge 
                                                    colorScheme={wardBedsCount > 0 ? "green" : "gray"} 
                                                    variant="solid" 
                                                    borderRadius="full" 
                                                    fontSize="xs"
                                                >
                                                    {wardBedsCount}
                                                </Badge>
                                            )}
                                        </HStack>
                                    </Tab>
                                </TabList>

                                <TabPanels>
                                    {/* Room Beds Tab */}
                                    <TabPanel p={0} pt={4}>
                                        {!filters.room ? (
                                            <Center py={12}>
                                                <VStack spacing={3}>
                                                    <Icon as={DoorOpen} size={48} color="gray.300" />
                                                    <Text color="gray.500" fontSize="lg">Select a room to view beds</Text>
                                                    <Text color="gray.400" fontSize="sm">Choose a room from the dropdown above</Text>
                                                </VStack>
                                            </Center>
                                        ) : loading ? (
                                            <Center py={12}>
                                                <VStack spacing={4}>
                                                    <Spinner size="xl" color="blue.500" thickness="4px" />
                                                    <Text color="gray.600" fontSize="lg">Loading room beds...</Text>
                                                </VStack>
                                            </Center>
                                        ) : availableBeds.length === 0 ? (
                                            <Center py={12}>
                                                <VStack spacing={3}>
                                                    <Icon as={Bed} size={48} color="gray.300" />
                                                    <Text color="gray.500" fontSize="lg">No available beds in this room</Text>
                                                    <Text color="gray.400" fontSize="sm">Please select a different room or check ward beds</Text>
                                                </VStack>
                                            </Center>
                                        ) : (
                                            <Box>
                                                {renderBedLayout()}
                                            </Box>
                                        )}
                                    </TabPanel>

                                    {/* Ward Beds Tab */}
                                    <TabPanel p={0} pt={4}>
                                        {!filters.ward ? (
                                            <Center py={12}>
                                                <VStack spacing={3}>
                                                    <Icon as={Building2} size={48} color="gray.300" />
                                                    <Text color="gray.500" fontSize="lg">Select a ward to view beds</Text>
                                                    <Text color="gray.400" fontSize="sm">Choose a ward from the dropdown above</Text>
                                                </VStack>
                                            </Center>
                                        ) : loading ? (
                                            <Center py={12}>
                                                <VStack spacing={4}>
                                                    <Spinner size="xl" color="blue.500" thickness="4px" />
                                                    <Text color="gray.600" fontSize="lg">Loading ward beds...</Text>
                                                </VStack>
                                            </Center>
                                        ) : availableBeds.length === 0 ? (
                                            <Center py={12}>
                                                <VStack spacing={3}>
                                                    <Icon as={Bed} size={48} color="gray.300" />
                                                    <Text color="gray.500" fontSize="lg">No available beds in this ward</Text>
                                                    <Text color="gray.400" fontSize="sm">Please select a different ward or check room beds</Text>
                                                </VStack>
                                            </Center>
                                        ) : (
                                            <Box>
                                                {renderBedLayout()}
                                            </Box>
                                        )}
                                    </TabPanel>
                                </TabPanels>
                            </Tabs>

                            {selectedBed && (
                                <Alert status="info" borderRadius="md" mt={6}>
                                    <AlertIcon />
                                    <Box>
                                        <AlertTitle>Bed {selectedBed.bed_number} Selected</AlertTitle>
                                        <AlertDescription>
                                            Ready to allocate patient to Bed {selectedBed.bed_number} ({selectedBed.bed_type}) in {activeTab === 0 ? filters.room : filters.ward}
                                        </AlertDescription>
                                    </Box>
                                </Alert>
                            )}
                        </CardBody>
                    </Card>
                )}
            </Container>

            {/* Confirmation Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader borderBottom="1px solid" borderColor="gray.200">
                        <HStack spacing={2}>
                            <Icon as={CheckCircle} color="green.500" />
                            <Text>Confirm Bed Allocation</Text>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody py={6}>
                        <VStack spacing={4} align="stretch">
                            <Alert status="info" borderRadius="md">
                                <AlertIcon />
                                <Box>
                                    <AlertTitle>Allocation Confirmation</AlertTitle>
                                    <AlertDescription>
                                        Please review the bed allocation details before confirming.
                                    </AlertDescription>
                                </Box>
                            </Alert>

                            <SimpleGrid columns={2} spacing={4}>
                                <Box>
                                    <Text fontSize="sm" color="gray.600" fontWeight="medium">Patient</Text>
                                    <Text color="gray.800" fontWeight="500">{patientInfo.patientName}</Text>
                                    <Text fontSize="xs" color="gray.500">Hospital ID: {hospital_id}</Text>
                                </Box>
                                <Box>
                                    <Text fontSize="sm" color="gray.600" fontWeight="medium">New Bed</Text>
                                    <Text color="gray.800" fontWeight="600" fontSize="lg">{selectedBed?.bed_number}</Text>
                                </Box>
                                <Box>
                                    <Text fontSize="sm" color="gray.600" fontWeight="medium">Bed Type</Text>
                                    <Badge colorScheme={getBedTypeColor(selectedBed?.bed_type)} fontSize="sm">
                                        {selectedBed?.bed_type}
                                    </Badge>
                                </Box>
                                <Box>
                                    <Text fontSize="sm" color="gray.600" fontWeight="medium">Location</Text>
                                    <Text color="gray.800">
                                        {activeTab === 0 ? `Room: ${filters.room}` : `Ward: ${filters.ward}`}
                                    </Text>
                                </Box>
                            </SimpleGrid>

                            <FormControl>
                                <FormLabel fontSize="sm" fontWeight="medium">Allocation Notes (Optional)</FormLabel>
                                <Textarea
                                    placeholder="Add reason for allocation or any additional notes..."
                                    size="sm"
                                    rows={3}
                                    value={allocationNotes}
                                    onChange={(e) => setAllocationNotes(e.target.value)}
                                />
                            </FormControl>
                        </VStack>
                    </ModalBody>
                    <ModalFooter borderTop="1px solid" borderColor="gray.200">
                        <Button variant="outline" mr={3} onClick={onClose}>
                            Cancel
                        </Button>
                        <Button
                            colorScheme="green"
                            onClick={handleAllocateBed}
                            isLoading={allocating}
                            loadingText="Allocating..."
                            leftIcon={<CheckCircle size={16} />}
                            size="lg"
                        >
                            Confirm Allocation
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    );
};

export default BedAllocationNewPage;