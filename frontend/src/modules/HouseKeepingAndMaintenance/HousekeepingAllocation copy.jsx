import React, { useState } from 'react';
import {
    Box,
    Container,
    Heading,
    Text,
    VStack,
    HStack,
    Card,
    CardHeader,
    CardBody,
    Button,
    Select,
    FormControl,
    FormLabel,
    Grid,
    GridItem,
    Badge,
    Avatar,
    Divider,
    useToast,
    Input,
    InputGroup,
    InputLeftElement,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalFooter,
    ModalBody,
    ModalCloseButton,
    useDisclosure,
    Tag,
    TagLabel,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    Checkbox,
    IconButton,
    Menu,
    MenuButton,
    MenuList,
    MenuItem,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription
} from '@chakra-ui/react';
import {
    SearchIcon,
    AddIcon,
    EditIcon,
    DeleteIcon,
    CheckCircleIcon,
    TimeIcon,
    ChevronDownIcon,
    CalendarIcon,
    ViewIcon,
    SettingsIcon
} from '@chakra-ui/icons';

const HouseKeepingAllocation = () => {

    const [selectedStaff, setSelectedStaff] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedBlock, setSelectedBlock] = useState('');
    const [selectedFloor, setSelectedFloor] = useState('');
    const [selectedWard, setSelectedWard] = useState('');
    const [assignments, setAssignments] = useState([]);
    const { isOpen, onOpen, onClose } = useDisclosure();
    const toast = useToast();

    // Sample data
    const staffMembers = [
        { id: 1, name: 'Maria Rodriguez', role: 'Housekeeper', status: 'available', avatar: 'MR' },
        { id: 2, name: 'James Wilson', role: 'Supervisor', status: 'available', avatar: 'JW' },
        { id: 3, name: 'Sarah Johnson', role: 'Housekeeper', status: 'assigned', avatar: 'SJ' },
        { id: 4, name: 'Robert Chen', role: 'Maintenance', status: 'available', avatar: 'RC' },
        { id: 5, name: 'Lisa Thompson', role: 'Housekeeper', status: 'on_break', avatar: 'LT' },
        { id: 6, name: 'David Kim', role: 'Maintenance', status: 'assigned', avatar: 'DK' },
    ];

    const blocks = [
        { id: 'A', name: 'Block A', floors: [1, 2, 3] },
        { id: 'B', name: 'Block B', floors: [1, 2] },
        { id: 'C', name: 'Block C', floors: [1, 2, 3, 4] },
    ];

    const wards = [
        { id: 'ICU', name: 'Intensive Care Unit', block: 'A', floor: 1 },
        { id: 'WARD1', name: 'General Ward 1', block: 'A', floor: 2 },
        { id: 'WARD2', name: 'General Ward 2', block: 'A', floor: 3 },
        { id: 'WARD3', name: 'Private Ward', block: 'B', floor: 1 },
        { id: 'WARD4', name: 'Post-Op Ward', block: 'B', floor: 2 },
        { id: 'EMERG', name: 'Emergency Department', block: 'C', floor: 1 },
        { id: 'PEDI', name: 'Pediatrics', block: 'C', floor: 2 },
        { id: 'MAT', name: 'Maternity', block: 'C', floor: 3 },
        { id: 'ORTHO', name: 'Orthopedics', block: 'C', floor: 4 },
    ];

    const currentAssignments = [
        { id: 1, staff: staffMembers[2], ward: wards[0], date: '2023-10-22', shift: 'Morning' },
        { id: 2, staff: staffMembers[5], ward: wards[3], date: '2023-10-22', shift: 'Evening' },
        { id: 3, staff: staffMembers[1], ward: wards[5], date: '2023-10-22', shift: 'Night' },
    ];

    const getStatusColor = (status) => {
        const colors = {
            available: 'green',
            assigned: 'blue',
            on_break: 'yellow',
            off_duty: 'gray'
        };
        return colors[status] || 'gray';
    };

    const getStatusText = (status) => {
        const texts = {
            available: 'Available',
            assigned: 'Assigned',
            on_break: 'On Break',
            off_duty: 'Off Duty'
        };
        return texts[status] || status;
    };

    const handleAssignment = () => {
        if (!selectedStaff) {
            toast({
                title: 'No staff selected',
                description: 'Please select a staff member to assign',
                status: 'warning',
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        if (!selectedWard) {
            toast({
                title: 'No ward selected',
                description: 'Please select a ward to assign',
                status: 'warning',
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        // In a real application, this would call an API to create the assignment
        const newAssignment = {
            id: assignments.length + 1,
            staff: selectedStaff,
            ward: wards.find(w => w.id === selectedWard),
            date: new Date().toLocaleDateString("en-CA"),
            shift: 'General'
        };

        setAssignments([...assignments, newAssignment]);

        toast({
            title: 'Assignment created',
            description: `${selectedStaff.name} assigned to ${wards.find(w => w.id === selectedWard).name}`,
            status: 'success',
            duration: 5000,
            isClosable: true,
        });

        // Reset form
        setSelectedStaff(null);
        setSelectedBlock('');
        setSelectedFloor('');
        setSelectedWard('');
        onClose();
    };

    const filteredStaff = staffMembers.filter(staff =>
        staff.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        staff.role.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const filteredWards = selectedBlock && selectedFloor
        ? wards.filter(ward => ward.block === selectedBlock && ward.floor === parseInt(selectedFloor))
        : [];

    return (
        <Container maxW="container.xl" py={8}>
            <VStack spacing={8} align="stretch">
                <Box>
                    <Heading color="medical.700" mb={2}>Housekeeping Master</Heading>
                    <Text color="gray.600">Assign staff to blocks, floors, and wards for cleaning and maintenance</Text>
                </Box>

                <Grid templateColumns={{ base: "1fr", lg: "2fr 1fr" }} gap={8}>
                    {/* Staff Assignment Section */}
                    <GridItem>
                        <Card>
                            <CardHeader>
                                <HStack justify="space-between">
                                    <Heading size="md">Staff Assignments</Heading>
                                    <Button colorScheme="medical" leftIcon={<AddIcon />} onClick={onOpen}>
                                        New Assignment
                                    </Button>
                                </HStack>
                            </CardHeader>
                            <CardBody>
                                <Table variant="simple">
                                    <Thead>
                                        <Tr>
                                            <Th>Staff Member</Th>
                                            <Th>Assigned To</Th>
                                            <Th>Date</Th>
                                            <Th>Shift</Th>
                                            <Th>Actions</Th>
                                        </Tr>
                                    </Thead>
                                    <Tbody>
                                        {currentAssignments.map(assignment => (
                                            <Tr key={assignment.id}>
                                                <Td>
                                                    <HStack>
                                                        <Avatar name={assignment.staff.name} size="sm" />
                                                        <Box>
                                                            <Text fontWeight="medium">{assignment.staff.name}</Text>
                                                            <Text fontSize="sm" color="gray.600">{assignment.staff.role}</Text>
                                                        </Box>
                                                    </HStack>
                                                </Td>
                                                <Td>
                                                    <VStack align="start" spacing={0}>
                                                        <Text fontWeight="medium">{assignment.ward.name}</Text>
                                                        <Text fontSize="sm" color="gray.600">
                                                            Block {assignment.ward.block}, Floor {assignment.ward.floor}
                                                        </Text>
                                                    </VStack>
                                                </Td>
                                                <Td>{assignment.date}</Td>
                                                <Td>
                                                    <Badge colorScheme="blue">{assignment.shift}</Badge>
                                                </Td>
                                                <Td>
                                                    <HStack>
                                                        <IconButton
                                                            icon={<EditIcon />}
                                                            size="sm"
                                                            aria-label="Edit assignment"
                                                        />
                                                        <IconButton
                                                            icon={<DeleteIcon />}
                                                            size="sm"
                                                            colorScheme="red"
                                                            aria-label="Delete assignment"
                                                        />
                                                    </HStack>
                                                </Td>
                                            </Tr>
                                        ))}
                                    </Tbody>
                                </Table>
                            </CardBody>
                        </Card>

                        {/* Staff Availability */}
                        <Card mt={8}>
                            <CardHeader>
                                <Heading size="md">Staff Availability</Heading>
                            </CardHeader>
                            <CardBody>
                                <InputGroup mb={4}>
                                    <InputLeftElement pointerEvents="none">
                                        <SearchIcon color="gray.300" />
                                    </InputLeftElement>
                                    <Input
                                        placeholder="Search staff by name or role"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                </InputGroup>

                                <VStack spacing={3} align="stretch" divider={<Divider />}>
                                    {filteredStaff.map(staff => (
                                        <Box
                                            key={staff.id}
                                            p={3}
                                            borderRadius="md"
                                            border="1px"
                                            borderColor="gray.200"
                                        >
                                            <HStack justify="space-between">
                                                <HStack spacing={3}>
                                                    <Avatar name={staff.name} size="md" />
                                                    <Box>
                                                        <Text fontWeight="medium">{staff.name}</Text>
                                                        <Text fontSize="sm" color="gray.600">{staff.role}</Text>
                                                    </Box>
                                                </HStack>
                                                <Badge colorScheme={getStatusColor(staff.status)}>
                                                    {getStatusText(staff.status)}
                                                </Badge>
                                            </HStack>
                                        </Box>
                                    ))}
                                </VStack>
                            </CardBody>
                        </Card>
                    </GridItem>

                    {/* Stats and Overview */}
                    <GridItem>
                        <Card>
                            <CardHeader>
                                <Heading size="md">Overview</Heading>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={4} align="stretch">
                                    <Box p={3} bg="green.50" borderRadius="md">
                                        <Text fontWeight="bold" color="green.800">12</Text>
                                        <Text fontSize="sm" color="green.600">Available Staff</Text>
                                    </Box>

                                    <Box p={3} bg="blue.50" borderRadius="md">
                                        <Text fontWeight="bold" color="blue.800">8</Text>
                                        <Text fontSize="sm" color="blue.600">Currently Assigned</Text>
                                    </Box>

                                    <Box p={3} bg="yellow.50" borderRadius="md">
                                        <Text fontWeight="bold" color="yellow.800">3</Text>
                                        <Text fontSize="sm" color="yellow.600">On Break</Text>
                                    </Box>

                                    <Box p={3} bg="red.50" borderRadius="md">
                                        <Text fontWeight="bold" color="red.800">2</Text>
                                        <Text fontSize="sm" color="red.600">Areas Need Attention</Text>
                                    </Box>
                                </VStack>
                            </CardBody>
                        </Card>

                        {/* Cleaning Schedule */}
                        <Card mt={8}>
                            <CardHeader>
                                <Heading size="md">Today's Schedule</Heading>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={3} align="stretch">
                                    <HStack justify="space-between" p={2} bg="gray.50" borderRadius="md">
                                        <Text fontWeight="medium">ICU Cleaning</Text>
                                        <Badge colorScheme="blue">9:00 AM</Badge>
                                    </HStack>

                                    <HStack justify="space-between" p={2} borderRadius="md">
                                        <Text fontWeight="medium">Ward B Inspection</Text>
                                        <Badge colorScheme="green">11:30 AM</Badge>
                                    </HStack>

                                    <HStack justify="space-between" p={2} bg="gray.50" borderRadius="md">
                                        <Text fontWeight="medium">Emergency Dept Maintenance</Text>
                                        <Badge colorScheme="purple">2:00 PM</Badge>
                                    </HStack>

                                    <HStack justify="space-between" p={2} borderRadius="md">
                                        <Text fontWeight="medium">Evening Shift Briefing</Text>
                                        <Badge colorScheme="orange">4:30 PM</Badge>
                                    </HStack>
                                </VStack>
                            </CardBody>
                        </Card>
                    </GridItem>
                </Grid>
            </VStack>

            {/* Assignment Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>Assign Staff</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        <VStack spacing={4} align="stretch">
                            <FormControl isRequired>
                                <FormLabel>Select Staff Member</FormLabel>
                                <Select
                                    placeholder="Choose staff member"
                                    value={selectedStaff ? selectedStaff.id : ''}
                                    onChange={(e) => setSelectedStaff(staffMembers.find(s => s.id === parseInt(e.target.value)))}
                                >
                                    {staffMembers.filter(s => s.status === 'available').map(staff => (
                                        <option key={staff.id} value={staff.id}>
                                            {staff.name} ({staff.role})
                                        </option>
                                    ))}
                                </Select>
                            </FormControl>

                            <FormControl isRequired>
                                <FormLabel>Select Block</FormLabel>
                                <Select
                                    placeholder="Choose block"
                                    value={selectedBlock}
                                    onChange={(e) => setSelectedBlock(e.target.value)}
                                >
                                    {blocks.map(block => (
                                        <option key={block.id} value={block.id}>
                                            {block.name}
                                        </option>
                                    ))}
                                </Select>
                            </FormControl>

                            <FormControl isRequired>
                                <FormLabel>Select Floor</FormLabel>
                                <Select
                                    placeholder="Choose floor"
                                    value={selectedFloor}
                                    onChange={(e) => setSelectedFloor(e.target.value)}
                                    isDisabled={!selectedBlock}
                                >
                                    {selectedBlock && blocks.find(b => b.id === selectedBlock).floors.map(floor => (
                                        <option key={floor} value={floor}>
                                            Floor {floor}
                                        </option>
                                    ))}
                                </Select>
                            </FormControl>

                            <FormControl isRequired>
                                <FormLabel>Select Ward/Area</FormLabel>
                                <Select
                                    placeholder="Choose ward or area"
                                    value={selectedWard}
                                    onChange={(e) => setSelectedWard(e.target.value)}
                                    isDisabled={!selectedFloor}
                                >
                                    {filteredWards.map(ward => (
                                        <option key={ward.id} value={ward.id}>
                                            {ward.name}
                                        </option>
                                    ))}
                                </Select>
                            </FormControl>

                            {/* <FormControl>
                                <FormLabel>Shift</FormLabel>
                                <Select placeholder="Select shift">
                                    <option value="morning">Morning (7AM - 3PM)</option>
                                    <option value="evening">Evening (3PM - 11PM)</option>
                                    <option value="night">Night (11PM - 7AM)</option>
                                </Select>
                            </FormControl> */}
                        </VStack>
                    </ModalBody>

                    <ModalFooter>
                        <Button variant="outline" mr={3} onClick={onClose}>
                            Cancel
                        </Button>
                        <Button
                            colorScheme="medical"
                            onClick={handleAssignment}
                            isDisabled={!selectedStaff || !selectedWard}
                        >
                            Assign Staff
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Container>
    );
};

export default HouseKeepingAllocation;