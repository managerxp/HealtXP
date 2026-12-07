import {
    Box,
    Button,
    FormControl,
    FormLabel,
    Input,
    Select,
    Textarea,
    VStack,
    HStack,
    useToast,
    Card,
    CardHeader,
    CardBody,
    Heading,
    Text,
    Grid,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Badge,
    IconButton,
    Stack,
    Spinner,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    AlertDialog,
    AlertDialogBody,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogContent,
    AlertDialogOverlay,
    useDisclosure,
    NumberInput,
    NumberInputField,
    NumberInputStepper,
    NumberIncrementStepper,
    NumberDecrementStepper,
    Radio,
    RadioGroup,
    Accordion,
    AccordionItem,
    AccordionIcon,
    AccordionPanel,
    AccordionButton
} from '@chakra-ui/react';
import { useState, useEffect, useRef } from 'react';
import { EditIcon, DeleteIcon } from '@chakra-ui/icons';
import { bedMasterAPI, buildingMasterAPI, floorMasterAPI, wardMasterAPI, roomMasterAPI } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import OverlaySpinner from '../../components/ui/OverlaySpinner/OverlaySpinner';

const BedsMaster = () => {
    const { user } = useAuth();
    const toast = useToast();
    const { isOpen, onOpen, onClose } = useDisclosure();
    const cancelRef = useRef();

    const [loading, setLoading] = useState(false);
    const [bedsLoading, setBedsLoading] = useState(false);
    const [buildings, setBuildings] = useState([]);
    const [floors, setFloors] = useState([]);
    const [wards, setWards] = useState([]);
    const [allWards, setAllWards] = useState([]);
    const [rooms, setRooms] = useState([]);
    const [allRooms, setAllRooms] = useState([])
    const [beds, setBeds] = useState([]);
    const [bedsHirearchy, setBedsHirearchy] = useState([]);
    const [editingBed, setEditingBed] = useState(null);
    const [deleteBedId, setDeleteBedId] = useState(null);

    const [selectedBuilding, setSelectedBuilding] = useState('');
    const [selectedFloor, setSelectedFloor] = useState('');
    const [selectedWard, setSelectedWard] = useState('');
    const [bedLocation, setBedLocation] = useState('ward'); // 'ward' or 'room'
    const [selectedRoom, setSelectedRoom] = useState('');

    //loaders
    const [floorsLoader, setFloorsLoader] = useState(false);
    const [wardsLoader, setWardsLoader] = useState(false);
    const [roomsLoader, setRoomsLoader] = useState(false)
    const [bedsHierarchyLoader, setBedsHierarchyLoader] = useState(false);

    // Form states
    const [singleBedForm, setSingleBedForm] = useState({
        bed_number: '',
        bed_type: '',
        status: 'Available',
        description: ''
    });

    const [bulkBedsForm, setBulkBedsForm] = useState({
        bed_type: '',
        start_number: 1,
        count: 1,
        status: 'Available',
        description: ''
    });

    // Bed type options
    const bedTypes = [
        'Regular',
        'ICU',
        'Pediatric',
        'Maternity',
        'Orthopedic',
        'Cardiac',
        'Neuro',
        'Emergency',
        'Isolation',
        'VIP'
    ];

    // Status options
    const statusOptions = ['Available', 'Occupied', 'Maintenance', 'Cleaning', 'Reserved'];

    // Fetch data on component mount
    useEffect(() => {
        fetchBuildings();
        fetchBeds();
        fetchAllWards();
        fetchAllRooms();
        fetchBedsHierarchy();
    }, []);

    // Fetch floors when building is selected
    useEffect(() => {
        if (selectedBuilding) {
            fetchFloorsByBuilding(selectedBuilding);
        } else {
            setFloors([]);
            setSelectedFloor('');
        }
    }, [selectedBuilding]);

    // Fetch wards when floor is selected
    useEffect(() => {
        if (selectedFloor) {
            fetchWardsByFloor(selectedFloor);
        } else {
            setWards([]);
            setSelectedWard('');
        }
    }, [selectedFloor]);

    // Fetch rooms when ward is selected
    useEffect(() => {
        if (selectedWard) {
            fetchRoomsByWard(selectedWard);
        } else {
            setRooms([]);
            setSelectedRoom('');
        }
    }, [selectedWard]);

    //fetching all buildings
    const fetchBuildings = async () => {
        try {
            setLoading(true);
            const response = await buildingMasterAPI.getAllBuildings();
            setBuildings(response.data.buildings || []);
        } catch (error) {
            console.error('Error fetching buildings:', error);
            toast({
                title: 'Error loading data',
                description: 'Failed to load buildings',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    //fetch all wards
    const fetchAllWards = async () => {
        try {
            const resposne = await wardMasterAPI.getAllWards();
            setAllWards(resposne.data);
        } catch (error) {
            console.error(error);
        }
    }

    //fetch all rooms
    const fetchAllRooms = async () => {
        try {
            const resposne = await roomMasterAPI.getAllRooms();
            setAllRooms(resposne.data);
        } catch (error) {
            console.error(error);
        }
    }

    //fetchFloorsByBuilding
    const fetchFloorsByBuilding = async (buildingId) => {
        setFloorsLoader(true);
        try {
            const response = await floorMasterAPI.getFloorsByBuildingId(buildingId);
            setFloors(response.data || []);
        } catch (error) {
            console.error('Error fetching floors:', error);
            setFloors([]);
        } finally {
            setFloorsLoader(false);
        }
    };

    // fetchWardsByFloor
    const fetchWardsByFloor = async (floorId) => {
        setWardsLoader(true);
        try {
            const response = await wardMasterAPI.getWardsByFloorId(floorId);
            setWards(response.data || []);
        } catch (error) {
            console.error('Error fetching wards:', error);
            setWards([]);
        } finally {
            setWardsLoader(false);
        }
    };

    //fetchRoomsByWard
    const fetchRoomsByWard = async (wardCode) => {
        setRoomsLoader(true);
        try {
            const response = await roomMasterAPI.getRoomsByWardCode(wardCode);
            setRooms(response.data || []);
        } catch (error) {
            console.error('Error fetching rooms:', error);
            setRooms([]);
        } finally {
            setRoomsLoader(false);
        }
    };

    //fetchBeds
    const fetchBeds = async () => {
        try {
            setBedsLoading(true);
            const response = await bedMasterAPI.getAllBeds();
            setBeds(response.data || []);
        } catch (error) {
            console.error('Error fetching beds:', error);
            toast({
                title: 'Error loading beds',
                description: 'Failed to load beds data',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setBedsLoading(false);
        }
    };

    //fetch beds hierarchy
    const fetchBedsHierarchy = async () => {
        setBedsHierarchyLoader(true);
        try {
            const response = await bedMasterAPI.getBedsHierarchy();
            setBedsHirearchy(response.data)
        } catch (error) {
            console.error(error);
        } finally {
            setBedsHierarchyLoader(false);
        }
    };

    const resetForms = () => {
        setSelectedBuilding('');
        setSelectedFloor('');
        setSelectedWard('');
        setBedLocation('ward');
        setSelectedRoom('');
        setSingleBedForm({
            bed_number: '',
            bed_type: '',
            status: 'Available',
            description: ''
        });
        setBulkBedsForm({
            bed_type: '',
            start_number: 1,
            count: 1,
            status: 'Available',
            description: ''
        });
        setEditingBed(null);
    };

    const handleEdit = (bed) => {
        setEditingBed(bed);

        // For editing, we need to set the hierarchy based on the bed's ward
        // This would require additional API calls to get building and floor info
        // For now, we'll set just the ward and location
        setSelectedWard(bed.ward_id);
        setBedLocation(bed.room_id ? 'room' : 'ward');
        setSelectedRoom(bed.room_id || '');

        setSingleBedForm({
            bed_number: bed.bed_number,
            bed_type: bed.bed_type,
            status: bed.status,
            description: bed.description || ''
        });

        // Fetch rooms for the ward
        if (bed.ward_id) {
            fetchRoomsByWard(bed.ward_id);
        }

        // Note: In a real application, you might want to fetch the building and floor
        // hierarchy based on the ward_id to pre-populate those dropdowns
    };

    const handleDeleteClick = (bedId) => {
        setDeleteBedId(bedId);
        onOpen();
    };

    const handleDeleteConfirm = async () => {
        try {
            setLoading(true);
            const response = await bedMasterAPI.deleteBed(deleteBedId);

            toast({
                title: `${response.data.message}`,
                status: 'success',
                duration: 3000,
                isClosable: true,
            });

            fetchBeds();
            onClose();
        } catch (error) {
            console.error('Error deleting bed:', error);
            toast({
                title: 'Error deleting bed',
                description: error.response?.data?.message || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
            setDeleteBedId(null);
        }
    };

    //handleSingleBedSubmit
    const handleSingleBedSubmit = async (e) => {
        e.preventDefault();

        if (!selectedWard || !singleBedForm.bed_number || !singleBedForm.bed_type) {
            toast({
                title: 'Validation Error',
                description: 'Please fill all required fields',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        try {
            setLoading(true);

            const bedData = {
                bed_number: singleBedForm.bed_number,
                ward_code: selectedWard,
                room_code: bedLocation === 'room' ? selectedRoom : null,
                bed_type: singleBedForm.bed_type,
                status: singleBedForm.status,
                description: singleBedForm.description,
                updated_by: user.id
            };

            console.log(bedData);

            if (editingBed) {
                await bedMasterAPI.updateBed(editingBed.bed_id, bedData);
                toast({
                    title: 'Bed updated successfully',
                    status: 'success',
                    duration: 3000,
                    isClosable: true,
                });
            } else {
                await bedMasterAPI.createAndAttachBed(bedData);
                toast({
                    title: 'Bed created successfully',
                    status: 'success',
                    duration: 3000,
                    isClosable: true,
                });
            }

            resetForms();
            fetchBeds();

        } catch (error) {
            console.error('Error saving bed:', error);
            toast({
                title: `Error ${editingBed ? 'updating' : 'creating'} bed`,
                description: error.response?.data?.message || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    //handleBulkBedsSubmit
    const handleBulkBedsSubmit = async (e) => {
        e.preventDefault();

        if (!selectedWard || !bulkBedsForm.bed_type || !bulkBedsForm.start_number || !bulkBedsForm.count) {
            toast({
                title: 'Validation Error',
                description: 'Please fill all required fields',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        if (bulkBedsForm.count < 1 || bulkBedsForm.count > 50) {
            toast({
                title: 'Validation Error',
                description: 'Count must be between 1 and 50',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        try {
            setLoading(true);


            const bedsData = {
                ward_code: selectedWard,
                room_code: bedLocation === 'room' ? selectedRoom : null,
                count: bulkBedsForm.count,
                bed_type: bulkBedsForm.bed_type,
                status: bulkBedsForm.status,
                description: bulkBedsForm.description,
                updated_by: user.id
            };

            // console.log(bedsData);

            const response = await bedMasterAPI.createMultipleBeds(bedsData);

            // console.log(response.data);

            toast({
                title: `${response.data.message}`,
                status: 'success',
                duration: 3000,
                isClosable: true,
            });

            resetForms();
            fetchBeds();

        } catch (error) {
            console.error('Error creating bulk beds:', error);
            toast({
                title: 'Error creating beds',
                description: error.response?.data?.message || 'Something went wrong',
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setLoading(false);
        }
    };

    const getWardName = (ward_code) => {
        const ward = allWards.find(w => w.ward_code === ward_code);
        return ward ? `${ward.ward_name} (${ward.ward_code})` : 'N/A';
    };

    const getRoomName = (roomCode) => {
        const room = allRooms.find(r => r.room_code === roomCode);
        return room ? `${room.room_name} (${room.room_code})` : 'N/A';
    };

    const getStatusColor = (status) => {
        const colors = {
            'Available': 'green',
            'Occupied': 'red',
            'Maintenance': 'orange',
            'Cleaning': 'blue',
            'Reserved': 'purple'
        };
        return colors[status] || 'gray';
    };

    //loading
    if (loading) {
        return (
            <OverlaySpinner text={'Loading...'} />
        )
    }

    return (
        <Box p={6} maxW="1400px" mx="auto">
            <Tabs variant="enclosed" colorScheme="blue">
                <TabList>
                    <Tab fontWeight="semibold">All Beds</Tab>
                    <Tab fontWeight="semibold">Add Single/Multiple Beds</Tab>
                    {/* <Tab fontWeight="semibold">Add Single Bed</Tab> */}
                </TabList>

                <TabPanels>
                    {/* All Beds Tab by ward level and room level */}
                    <TabPanel px={0}>
                        <Card variant="outlined" boxShadow="md">
                            <CardHeader bg="blue.50" borderBottom="1px" borderColor="gray.200">
                                <Heading size="md" color="blue.700">
                                    All Beds & Rooms
                                </Heading>
                                <Text color="gray.600" fontSize="sm" mt={1}>
                                    Manage hospital beds and rooms by ward
                                </Text>
                            </CardHeader>

                            <CardBody p={0}>
                                {bedsHierarchyLoader ? (
                                    <Stack direction="row" spacing={4} align="center" justify="center" py={12}>
                                        <Spinner size="lg" color="blue.500" />
                                        <Text color="gray.600">Loading beds and rooms...</Text>
                                    </Stack>
                                ) : beds.length === 0 ? (
                                    <Text textAlign="center" py={8} color="gray.500">
                                        No beds or rooms found.
                                    </Text>
                                ) : (
                                    <Box>
                                        {bedsHirearchy.map((ward, wardIndex) => (
                                            <Accordion key={ward.ward_code} allowMultiple defaultIndex={[]}>
                                                <AccordionItem border="none" mb={4}>
                                                    <AccordionButton
                                                        bg="gray.50"
                                                        py={4}
                                                        _hover={{ bg: 'gray.100' }}
                                                        borderTop={wardIndex === 0 ? 'none' : '1px solid'}
                                                        borderColor="gray.200"
                                                    >
                                                        <Box flex="1" textAlign="left">
                                                            <Heading size="sm" color="blue.700">
                                                                {ward.ward_name}
                                                            </Heading>
                                                            <Text fontSize="sm" color="gray.600">
                                                                {ward.ward_code} •
                                                                {ward.beds.length} ward-level bed{ward.beds.length !== 1 ? 's' : ''} •
                                                                {ward.rooms.length} room{ward.rooms.length !== 1 ? 's' : ''}
                                                            </Text>
                                                        </Box>
                                                        <AccordionIcon />
                                                    </AccordionButton>
                                                    <AccordionPanel pb={4} px={0}>
                                                        {/* Ward Level Beds Section */}
                                                        {ward.beds.length > 0 && (
                                                            <Box mb={6}>
                                                                <Heading size="xs" color="orange.600" mb={3} px={4}>
                                                                    Ward Level Beds
                                                                </Heading>
                                                                <Box overflowX="auto">
                                                                    <Table variant="simple" size="md">
                                                                        <Thead bg="orange.50">
                                                                            <Tr>
                                                                                <Th>Bed Number</Th>
                                                                                <Th>Bed Type</Th>
                                                                                <Th>Status</Th>
                                                                                <Th>Description</Th>
                                                                                <Th textAlign="center">Actions</Th>
                                                                            </Tr>
                                                                        </Thead>
                                                                        <Tbody>
                                                                            {ward.beds.map((bed) => (
                                                                                <Tr key={`ward-${bed.bed_id}`} _hover={{ bg: 'gray.50' }}>
                                                                                    <Td fontWeight="medium">{bed.bed_number}</Td>
                                                                                    <Td>
                                                                                        <Badge colorScheme="blue" variant="subtle">
                                                                                            {bed.bed_type}
                                                                                        </Badge>
                                                                                    </Td>
                                                                                    <Td>
                                                                                        <Badge colorScheme={getStatusColor(bed.status)} variant="subtle">
                                                                                            {bed.status}
                                                                                        </Badge>
                                                                                    </Td>
                                                                                    <Td maxW="200px">
                                                                                        <Text noOfLines={2} color="gray.600">
                                                                                            {bed.description || 'N/A'}
                                                                                        </Text>
                                                                                    </Td>
                                                                                    <Td>
                                                                                        <HStack spacing={2} justify="center">
                                                                                            <IconButton
                                                                                                icon={<EditIcon />}
                                                                                                colorScheme="blue"
                                                                                                size="sm"
                                                                                                onClick={() => handleEdit(bed)}
                                                                                                aria-label="Edit bed"
                                                                                            />
                                                                                            <IconButton
                                                                                                icon={<DeleteIcon />}
                                                                                                colorScheme="red"
                                                                                                size="sm"
                                                                                                onClick={() => handleDeleteClick(bed.bed_id)}
                                                                                                aria-label="Delete bed"
                                                                                            />
                                                                                        </HStack>
                                                                                    </Td>
                                                                                </Tr>
                                                                            ))}
                                                                        </Tbody>
                                                                    </Table>
                                                                </Box>
                                                            </Box>
                                                        )}

                                                        {/* Rooms Section */}
                                                        {ward.rooms.length > 0 && (
                                                            <Box>
                                                                <Heading size="xs" color="green.600" mb={3} px={4}>
                                                                    Rooms
                                                                </Heading>
                                                                {ward.rooms.map((room, roomIndex) => (
                                                                    <Accordion key={room.room_code} allowMultiple defaultIndex={[]} mb={4}>
                                                                        <AccordionItem border="1px" borderColor="gray.200" borderRadius="md">
                                                                            <AccordionButton
                                                                                bg="green.50"
                                                                                py={3}
                                                                                _hover={{ bg: 'green.100' }}
                                                                            >
                                                                                <Box flex="1" textAlign="left">
                                                                                    <Heading size="xs" color="green.700">
                                                                                        {room.room_name}
                                                                                    </Heading>
                                                                                    <Text fontSize="sm" color="gray.600">
                                                                                        {room.room_code} •
                                                                                        {room.beds.length} bed{room.beds.length !== 1 ? 's' : ''}
                                                                                    </Text>
                                                                                </Box>
                                                                                <AccordionIcon />
                                                                            </AccordionButton>
                                                                            <AccordionPanel pb={2} px={0}>
                                                                                {room.beds.length > 0 ? (
                                                                                    <Box overflowX="auto">
                                                                                        <Table variant="simple" size="md">
                                                                                            <Thead bg="gray.50">
                                                                                                <Tr>
                                                                                                    <Th>Bed Number</Th>
                                                                                                    <Th>Bed Type</Th>
                                                                                                    <Th>Status</Th>
                                                                                                    <Th>Description</Th>
                                                                                                    <Th textAlign="center">Actions</Th>
                                                                                                </Tr>
                                                                                            </Thead>
                                                                                            <Tbody>
                                                                                                {room.beds.map((bed) => (
                                                                                                    <Tr key={`room-${bed.bed_id}`} _hover={{ bg: 'gray.50' }}>
                                                                                                        <Td fontWeight="medium">{bed.bed_number}</Td>
                                                                                                        <Td>
                                                                                                            <Badge colorScheme="blue" variant="subtle">
                                                                                                                {bed.bed_type}
                                                                                                            </Badge>
                                                                                                        </Td>
                                                                                                        <Td>
                                                                                                            <Badge colorScheme={getStatusColor(bed.status)} variant="subtle">
                                                                                                                {bed.status}
                                                                                                            </Badge>
                                                                                                        </Td>
                                                                                                        <Td maxW="200px">
                                                                                                            <Text noOfLines={2} color="gray.600">
                                                                                                                {bed.description || 'N/A'}
                                                                                                            </Text>
                                                                                                        </Td>
                                                                                                        <Td>
                                                                                                            <HStack spacing={2} justify="center">
                                                                                                                <IconButton
                                                                                                                    icon={<EditIcon />}
                                                                                                                    colorScheme="blue"
                                                                                                                    size="sm"
                                                                                                                    onClick={() => handleEdit(bed)}
                                                                                                                    aria-label="Edit bed"
                                                                                                                />
                                                                                                                <IconButton
                                                                                                                    icon={<DeleteIcon />}
                                                                                                                    colorScheme="red"
                                                                                                                    size="sm"
                                                                                                                    onClick={() => handleDeleteClick(bed.bed_id)}
                                                                                                                    aria-label="Delete bed"
                                                                                                                />
                                                                                                            </HStack>
                                                                                                        </Td>
                                                                                                    </Tr>
                                                                                                ))}
                                                                                            </Tbody>
                                                                                        </Table>
                                                                                    </Box>
                                                                                ) : (
                                                                                    <Text textAlign="center" py={4} color="gray.500">
                                                                                        No beds in this room
                                                                                    </Text>
                                                                                )}
                                                                            </AccordionPanel>
                                                                        </AccordionItem>
                                                                    </Accordion>
                                                                ))}
                                                            </Box>
                                                        )}

                                                        {/* Empty state if no beds or rooms */}
                                                        {ward.beds.length === 0 && ward.rooms.length === 0 && (
                                                            <Text textAlign="center" py={8} color="gray.500">
                                                                No beds or rooms in this ward
                                                            </Text>
                                                        )}
                                                    </AccordionPanel>
                                                </AccordionItem>
                                            </Accordion>
                                        ))}
                                    </Box>
                                )}
                            </CardBody>
                        </Card>
                    </TabPanel>

                    {/* Add Multiple Beds Tab */}
                    <TabPanel px={0}>
                        <Card variant="outlined" boxShadow="md">
                            <CardHeader bg="blue.50" borderBottom="1px" borderColor="gray.200">
                                <Heading size="md" color="blue.700">
                                    Add Single / Multiple Beds
                                </Heading>
                                <Text color="gray.600" fontSize="sm" mt={1}>
                                    Create multiple beds at once with sequential numbering
                                </Text>
                            </CardHeader>

                            <CardBody p={6}>
                                <form onSubmit={handleBulkBedsSubmit}>
                                    <VStack spacing={6} align="stretch">
                                        {/* Building Selection */}
                                        <FormControl isRequired>
                                            <FormLabel fontWeight="medium" color="gray.700">
                                                Select Building
                                            </FormLabel>
                                            {loading === true ? (
                                                <Spinner size="sm" />
                                            ) : (
                                                <Select
                                                    value={selectedBuilding}
                                                    onChange={(e) => {
                                                        setSelectedBuilding(e.target.value);
                                                        setSelectedFloor('');
                                                        setSelectedWard('');
                                                        setSelectedRoom('');
                                                    }}
                                                    placeholder="Select building"
                                                    size="md"
                                                    bg="white"
                                                >
                                                    {buildings.map((building) => (
                                                        <option key={building.building_id} value={building.building_id}>
                                                            {building.building_name}
                                                        </option>
                                                    ))}
                                                </Select>
                                            )}
                                        </FormControl>

                                        {/* Floor Selection - Only show if building is selected */}
                                        {selectedBuilding && (
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Select Floor
                                                </FormLabel>
                                                {floorsLoader === true ? (
                                                    <Spinner size="sm" />
                                                ) : (
                                                    <>
                                                        <Select
                                                            value={selectedFloor}
                                                            onChange={(e) => {
                                                                setSelectedFloor(e.target.value);
                                                                setSelectedWard('');
                                                                setSelectedRoom('');
                                                            }}
                                                            placeholder="Select floor"
                                                            size="md"
                                                            bg="white"
                                                        >
                                                            {floors.map((floor) => (
                                                                <option key={floor.floor_id} value={floor.floor_id}>
                                                                    {floor.floor_name} ({floor.floor_code})
                                                                </option>
                                                            ))}
                                                        </Select>
                                                        {floors.length === 0 && (
                                                            <Text color="orange.600" fontSize="sm" mt={1}>
                                                                No floors available in this building
                                                            </Text>
                                                        )}
                                                    </>
                                                )}
                                            </FormControl>
                                        )}

                                        {/* Ward Selection - Only show if floor is selected */}
                                        {selectedFloor && (
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Select Ward
                                                </FormLabel>
                                                {wardsLoader === true ?
                                                    (
                                                        <Spinner size="md" />
                                                    ) :
                                                    (
                                                        <>
                                                            <Select
                                                                value={selectedWard}
                                                                onChange={(e) => setSelectedWard(e.target.value)}
                                                                placeholder="Select ward"
                                                                size="md"
                                                                bg="white"
                                                            >
                                                                {wards.map((ward) => (
                                                                    <option key={ward.ward_id} value={ward.ward_code}>
                                                                        {ward.ward_name} ({ward.ward_code})
                                                                    </option>
                                                                ))}
                                                            </Select>
                                                            {wards.length === 0 && (
                                                                <Text color="orange.600" fontSize="sm" mt={1}>
                                                                    No wards available on this floor
                                                                </Text>
                                                            )}
                                                        </>
                                                    )}
                                            </FormControl>
                                        )}

                                        {/* Bed Location - Only show if ward is selected */}
                                        {selectedWard && (
                                            <FormControl>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Bed Location
                                                </FormLabel>
                                                <RadioGroup value={bedLocation} onChange={setBedLocation}>
                                                    <HStack spacing={6}>
                                                        <Radio value="ward">Ward Level (No specific room)</Radio>
                                                        <Radio value="room">Specific Room</Radio>
                                                    </HStack>
                                                </RadioGroup>
                                            </FormControl>
                                        )}

                                        {/* Room Selection - Only show if room location is selected */}
                                        {selectedWard && bedLocation === 'room' && (
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Select Room
                                                </FormLabel>
                                                <Select
                                                    value={selectedRoom}
                                                    onChange={(e) => setSelectedRoom(e.target.value)}
                                                    placeholder="Select room"
                                                    size="md"
                                                    bg="white"
                                                >
                                                    {rooms.map((room) => (
                                                        <option key={room.room_id} value={room.room_code}>
                                                            {room.room_name} ({room.room_code})
                                                        </option>
                                                    ))}
                                                </Select>
                                                {rooms.length === 0 && (
                                                    <Text color="orange.600" fontSize="sm" mt={1}>
                                                        No rooms available in this ward
                                                    </Text>
                                                )}
                                            </FormControl>
                                        )}

                                        {/* Bulk Bed Details - Only show if ward is selected */}
                                        {selectedWard && (
                                            <>
                                                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={6}>
                                                    {/* Start Number */}
                                                    {/* <FormControl isRequired>
                                                        <FormLabel fontWeight="medium" color="gray.700">
                                                            Start Bed Number
                                                        </FormLabel>
                                                        <NumberInput
                                                            min={1}
                                                            value={bulkBedsForm.start_number}
                                                            onChange={(value) => setBulkBedsForm(prev => ({
                                                                ...prev,
                                                                start_number: value
                                                            }))}
                                                        >
                                                            <NumberInputField bg="white" />
                                                            <NumberInputStepper>
                                                                <NumberIncrementStepper />
                                                                <NumberDecrementStepper />
                                                            </NumberInputStepper>
                                                        </NumberInput>
                                                    </FormControl> */}

                                                    {/* Number of Beds */}
                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="medium" color="gray.700">
                                                            Number of Beds
                                                        </FormLabel>
                                                        <NumberInput
                                                            min={1}
                                                            max={50}
                                                            value={bulkBedsForm.count}
                                                            onChange={(value) => setBulkBedsForm(prev => ({
                                                                ...prev,
                                                                count: value
                                                            }))}
                                                        >
                                                            <NumberInputField bg="white" />
                                                            <NumberInputStepper>
                                                                <NumberIncrementStepper />
                                                                <NumberDecrementStepper />
                                                            </NumberInputStepper>
                                                        </NumberInput>
                                                        <Text fontSize="sm" color="gray.600" mt={1}>
                                                            Maximum 50 beds at once
                                                        </Text>
                                                    </FormControl>

                                                    {/* Bed Type */}
                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="medium" color="gray.700">
                                                            Bed Type
                                                        </FormLabel>
                                                        <Select
                                                            value={bulkBedsForm.bed_type}
                                                            onChange={(e) => setBulkBedsForm(prev => ({
                                                                ...prev,
                                                                bed_type: e.target.value
                                                            }))}
                                                            placeholder="Select bed type"
                                                            size="md"
                                                            bg="white"
                                                        >
                                                            {bedTypes.map((type) => (
                                                                <option key={type} value={type}>
                                                                    {type}
                                                                </option>
                                                            ))}
                                                        </Select>
                                                    </FormControl>

                                                    {/* Status */}
                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="medium" color="gray.700">
                                                            Status
                                                        </FormLabel>
                                                        <Select
                                                            value={bulkBedsForm.status}
                                                            onChange={(e) => setBulkBedsForm(prev => ({
                                                                ...prev,
                                                                status: e.target.value
                                                            }))}
                                                            size="md"
                                                            bg="white"
                                                        >
                                                            {statusOptions.map((status) => (
                                                                <option key={status} value={status}>
                                                                    {status}
                                                                </option>
                                                            ))}
                                                        </Select>
                                                    </FormControl>
                                                </Grid>

                                                {/* Description */}
                                                <FormControl>
                                                    <FormLabel fontWeight="medium" color="gray.700">
                                                        Description
                                                    </FormLabel>
                                                    <Textarea
                                                        value={bulkBedsForm.description}
                                                        onChange={(e) => setBulkBedsForm(prev => ({
                                                            ...prev,
                                                            description: e.target.value
                                                        }))}
                                                        placeholder="Enter bed description"
                                                        size="md"
                                                        bg="white"
                                                        rows={3}
                                                    />
                                                </FormControl>

                                                {/* Action Buttons */}
                                                <HStack spacing={4} justify="flex-end" pt={4}>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        colorScheme="gray"
                                                        onClick={resetForms}
                                                        size="md"
                                                    >
                                                        Reset
                                                    </Button>
                                                    <Button
                                                        type="submit"
                                                        colorScheme="blue"
                                                        isLoading={loading}
                                                        loadingText="Creating..."
                                                        size="md"
                                                    >
                                                        Create {bulkBedsForm.count} Beds
                                                    </Button>
                                                </HStack>
                                            </>
                                        )}
                                    </VStack>
                                </form>
                            </CardBody>
                        </Card>
                    </TabPanel>

                    {/* Add Single Bed Tab - (Hiding=> because we can add sigle bed through multiple beds using Number of Beds) */}
                    <TabPanel px={0}>
                        <Card variant="outlined" boxShadow="md">
                            <CardHeader bg="blue.50" borderBottom="1px" borderColor="gray.200">
                                <Heading size="md" color="blue.700">
                                    {editingBed ? 'Edit Bed' : 'Add Single Bed'}
                                </Heading>
                                <Text color="gray.600" fontSize="sm" mt={1}>
                                    {editingBed ? 'Update bed details' : 'Create a new bed'}
                                </Text>
                            </CardHeader>

                            <CardBody p={6}>
                                <form onSubmit={handleSingleBedSubmit}>
                                    <VStack spacing={6} align="stretch">
                                        {/* Building Selection */}
                                        <FormControl isRequired>
                                            <FormLabel fontWeight="medium" color="gray.700">
                                                Select Building
                                            </FormLabel>
                                            {loading === true ? (
                                                <Spinner size="sm" />
                                            ) : (
                                                <Select
                                                    value={selectedBuilding}
                                                    onChange={(e) => {
                                                        setSelectedBuilding(e.target.value);
                                                        setSelectedFloor('');
                                                        setSelectedWard('');
                                                        setSelectedRoom('');
                                                    }}
                                                    placeholder="Select building"
                                                    size="md"
                                                    bg="white"
                                                >
                                                    {buildings.map((building) => (
                                                        <option key={building.building_id} value={building.building_id}>
                                                            {building.building_name}
                                                        </option>
                                                    ))}
                                                </Select>
                                            )}
                                        </FormControl>

                                        {/* Floor Selection - Only show if building is selected */}
                                        {selectedBuilding && (
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Select Floor
                                                </FormLabel>
                                                {floorsLoader === true ? (
                                                    <Spinner size="sm" />
                                                ) : (
                                                    <>
                                                        <Select
                                                            value={selectedFloor}
                                                            onChange={(e) => {
                                                                setSelectedFloor(e.target.value);
                                                                setSelectedWard('');
                                                                setSelectedRoom('');
                                                            }}
                                                            placeholder="Select floor"
                                                            size="md"
                                                            bg="white"
                                                        >
                                                            {floors.map((floor) => (
                                                                <option key={floor.floor_id} value={floor.floor_id}>
                                                                    {floor.floor_name} ({floor.floor_code})
                                                                </option>
                                                            ))}
                                                        </Select>
                                                        {floors.length === 0 && (
                                                            <Text color="orange.600" fontSize="sm" mt={1}>
                                                                No floors available in this building
                                                            </Text>
                                                        )}
                                                    </>
                                                )}
                                            </FormControl>
                                        )}

                                        {/* Ward Selection - Only show if floor is selected */}
                                        {selectedFloor && (
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Select Ward
                                                </FormLabel>
                                                {wardsLoader === true ?
                                                    (
                                                        <Spinner size="md" />
                                                    ) :
                                                    (
                                                        <>
                                                            <Select
                                                                value={selectedWard}
                                                                onChange={(e) => setSelectedWard(e.target.value)}
                                                                placeholder="Select ward"
                                                                size="md"
                                                                bg="white"
                                                            >
                                                                {wards.map((ward) => (
                                                                    <option key={ward.ward_id} value={ward.ward_code}>
                                                                        {ward.ward_name} ({ward.ward_code})
                                                                    </option>
                                                                ))}
                                                            </Select>
                                                            {wards.length === 0 && (
                                                                <Text color="orange.600" fontSize="sm" mt={1}>
                                                                    No wards available on this floor
                                                                </Text>
                                                            )}
                                                        </>
                                                    )}
                                            </FormControl>
                                        )}

                                        {/* Bed Location - Only show if ward is selected */}
                                        {selectedWard && (
                                            <FormControl>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Bed Location
                                                </FormLabel>
                                                <RadioGroup value={bedLocation} onChange={setBedLocation}>
                                                    <HStack spacing={6}>
                                                        <Radio value="ward">Ward Level (No specific room)</Radio>
                                                        <Radio value="room">Specific Room</Radio>
                                                    </HStack>
                                                </RadioGroup>
                                            </FormControl>
                                        )}

                                        {/* Room Selection - Only show if room location is selected */}
                                        {selectedWard && bedLocation === 'room' && (
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="medium" color="gray.700">
                                                    Select Room
                                                </FormLabel>
                                                {roomsLoader === true ?
                                                    (
                                                        <Spinner size="md" />
                                                    ) : (
                                                        <>
                                                            <Select
                                                                value={selectedRoom}
                                                                onChange={(e) => setSelectedRoom(e.target.value)}
                                                                placeholder="Select room"
                                                                size="md"
                                                                bg="white"
                                                            >
                                                                {rooms.map((room) => (
                                                                    <option key={room.room_id} value={room.room_code}>
                                                                        {room.room_name} ({room.room_code})
                                                                    </option>
                                                                ))}
                                                            </Select>
                                                            {rooms.length === 0 && (
                                                                <Text color="orange.600" fontSize="sm" mt={1}>
                                                                    No rooms available in this ward
                                                                </Text>
                                                            )}
                                                        </>
                                                    )}

                                            </FormControl>
                                        )}

                                        {/* Bed Details - Only show if ward is selected */}
                                        {selectedWard && (
                                            <>
                                                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={6}>
                                                    {/* Bed Number */}
                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="medium" color="gray.700">
                                                            Bed Number
                                                        </FormLabel>
                                                        <Input
                                                            value={singleBedForm.bed_number}
                                                            onChange={(e) => setSingleBedForm(prev => ({
                                                                ...prev,
                                                                bed_number: e.target.value
                                                            }))}
                                                            placeholder="Enter bed number"
                                                            size="md"
                                                            bg="white"
                                                        />
                                                    </FormControl>

                                                    {/* Bed Type */}
                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="medium" color="gray.700">
                                                            Bed Type
                                                        </FormLabel>
                                                        <Select
                                                            value={singleBedForm.bed_type}
                                                            onChange={(e) => setSingleBedForm(prev => ({
                                                                ...prev,
                                                                bed_type: e.target.value
                                                            }))}
                                                            placeholder="Select bed type"
                                                            size="md"
                                                            bg="white"
                                                        >
                                                            {bedTypes.map((type) => (
                                                                <option key={type} value={type}>
                                                                    {type}
                                                                </option>
                                                            ))}
                                                        </Select>
                                                    </FormControl>

                                                    {/* Status */}
                                                    <FormControl isRequired>
                                                        <FormLabel fontWeight="medium" color="gray.700">
                                                            Status
                                                        </FormLabel>
                                                        <Select
                                                            value={singleBedForm.status}
                                                            onChange={(e) => setSingleBedForm(prev => ({
                                                                ...prev,
                                                                status: e.target.value
                                                            }))}
                                                            size="md"
                                                            bg="white"
                                                        >
                                                            {statusOptions.map((status) => (
                                                                <option key={status} value={status}>
                                                                    {status}
                                                                </option>
                                                            ))}
                                                        </Select>
                                                    </FormControl>
                                                </Grid>

                                                {/* Description */}
                                                <FormControl>
                                                    <FormLabel fontWeight="medium" color="gray.700">
                                                        Description
                                                    </FormLabel>
                                                    <Textarea
                                                        value={singleBedForm.description}
                                                        onChange={(e) => setSingleBedForm(prev => ({
                                                            ...prev,
                                                            description: e.target.value
                                                        }))}
                                                        placeholder="Enter bed description"
                                                        size="md"
                                                        bg="white"
                                                        rows={3}
                                                    />
                                                </FormControl>

                                                {/* Action Buttons */}
                                                <HStack spacing={4} justify="flex-end" pt={4}>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        colorScheme="gray"
                                                        onClick={resetForms}
                                                        size="md"
                                                    >
                                                        {editingBed ? 'Cancel Edit' : 'Reset'}
                                                    </Button>
                                                    <Button
                                                        type="submit"
                                                        colorScheme="blue"
                                                        isLoading={loading}
                                                        loadingText={editingBed ? "Updating..." : "Creating..."}
                                                        size="md"
                                                    >
                                                        {editingBed ? 'Update Bed' : 'Create Bed'}
                                                    </Button>
                                                </HStack>
                                            </>
                                        )}
                                    </VStack>
                                </form>
                            </CardBody>
                        </Card>
                    </TabPanel>

                </TabPanels>
            </Tabs >

            {/* Delete Confirmation Dialog */}
            < AlertDialog
                isOpen={isOpen}
                leastDestructiveRef={cancelRef}
                onClose={onClose}
            >
                <AlertDialogOverlay>
                    <AlertDialogContent>
                        <AlertDialogHeader fontSize="lg" fontWeight="bold">
                            Delete Bed
                        </AlertDialogHeader>
                        <AlertDialogBody>
                            Are you sure you want to delete this bed? This action cannot be undone.
                        </AlertDialogBody>
                        <AlertDialogFooter>
                            <Button ref={cancelRef} onClick={onClose}>
                                Cancel
                            </Button>
                            <Button colorScheme="red" onClick={handleDeleteConfirm} ml={3} isLoading={loading}>
                                Delete
                            </Button>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialogOverlay>
            </AlertDialog >
        </Box >
    );
};

export default BedsMaster;