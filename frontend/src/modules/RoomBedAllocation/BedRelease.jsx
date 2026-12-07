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
    IconButton
} from '@chakra-ui/react';
import {
    SearchIcon,
    DeleteIcon,
    CheckCircleIcon,
    TimeIcon,
    ArrowForwardIcon
} from '@chakra-ui/icons';

const BedRelease = () => {
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [releaseReason, setReleaseReason] = useState('');
    const [selectedBeds, setSelectedBeds] = useState([]);
    const { isOpen, onOpen, onClose } = useDisclosure();
    const toast = useToast();

    // Sample data
    const occupiedBeds = [
        {
            id: 1,
            patient: { name: 'John Doe', id: 'P-1234' },
            bed: { id: 'ICU-101', type: 'ICU', ward: 'Intensive Care Unit' },
            admissionDate: '2023-10-15',
            status: 'occupied'
        },
        {
            id: 2,
            patient: { name: 'Jane Smith', id: 'P-5678' },
            bed: { id: 'W-205', type: 'Ward', ward: 'General Ward B' },
            admissionDate: '2023-10-18',
            status: 'occupied'
        },
        {
            id: 3,
            patient: { name: 'Robert Johnson', id: 'P-9012' },
            bed: { id: 'ICU-102', type: 'ICU', ward: 'Intensive Care Unit' },
            admissionDate: '2023-10-20',
            status: 'occupied'
        },
        {
            id: 4,
            patient: { name: 'Sarah Williams', id: 'P-3456' },
            bed: { id: 'R-303', type: 'Recovery', ward: 'Post-Op Recovery' },
            admissionDate: '2023-10-21',
            status: 'occupied'
        },
    ];

    const recentlyReleased = [
        {
            id: 5,
            patient: { name: 'Michael Brown', id: 'P-7890' },
            bed: { id: 'W-210', type: 'Ward', ward: 'General Ward A' },
            admissionDate: '2023-10-10',
            releaseDate: '2023-10-22',
            releasedBy: 'Dr. Smith',
            status: 'released'
        },
    ];

    const reasons = [
        'Patient Discharged',
        'Patient Transferred',
        'Bed Maintenance',
        'Other'
    ];

    const handleBedSelection = (bedId) => {
        if (selectedBeds.includes(bedId)) {
            setSelectedBeds(selectedBeds.filter(id => id !== bedId));
        } else {
            setSelectedBeds([...selectedBeds, bedId]);
        }
    };

    const handleRelease = () => {
        if (selectedBeds.length === 0) {
            toast({
                title: 'No beds selected',
                description: 'Please select at least one bed to release',
                status: 'warning',
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        if (!releaseReason) {
            toast({
                title: 'Reason not specified',
                description: 'Please select a reason for bed release',
                status: 'warning',
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        // In a real application, this would call an API to update the bed status
        toast({
            title: 'Beds Released',
            description: `${selectedBeds.length} bed(s) have been released successfully`,
            status: 'success',
            duration: 5000,
            isClosable: true,
        });

        // Reset form
        setSelectedBeds([]);
        setReleaseReason('');
        onClose();
    };

    const getStatusColor = (status) => {
        return status === 'occupied' ? 'red' : 'green';
    };

    const getBedTypeColor = (type) => {
        const colors = {
            ICU: 'red',
            Ward: 'blue',
            Recovery: 'purple',
            OT: 'teal'
        };
        return colors[type] || 'gray';
    };

    return (
        <Container maxW="container.xl" py={8}>
            <VStack spacing={8} align="stretch">
                <Box>
                    <Heading color="medical.700" mb={2}>Bed Release</Heading>
                    <Text color="gray.600">Free up beds after patient discharge or transfer</Text>
                </Box>

                <Tabs variant="enclosed" colorScheme="medical">
                    <TabList>
                        <Tab>Occupied Beds</Tab>
                        <Tab>Recently Released</Tab>
                    </TabList>

                    <TabPanels>
                        <TabPanel>
                            <Card>
                                <CardHeader>
                                    <HStack justify="space-between">
                                        <Heading size="md">Currently Occupied Beds</Heading>
                                        <InputGroup maxW="300px">
                                            <InputLeftElement pointerEvents="none">
                                                <SearchIcon color="gray.300" />
                                            </InputLeftElement>
                                            <Input
                                                placeholder="Search by patient or bed ID"
                                                value={searchQuery}
                                                onChange={(e) => setSearchQuery(e.target.value)}
                                            />
                                        </InputGroup>
                                    </HStack>
                                </CardHeader>
                                <CardBody>
                                    <Table variant="simple">
                                        <Thead>
                                            <Tr>
                                                <Th></Th>
                                                <Th>Patient</Th>
                                                <Th>Bed Details</Th>
                                                <Th>Admission Date</Th>
                                                <Th>Status</Th>
                                                <Th>Actions</Th>
                                            </Tr>
                                        </Thead>
                                        <Tbody>
                                            {occupiedBeds.map(bed => (
                                                <Tr key={bed.id}>
                                                    <Td>
                                                        <Checkbox
                                                            isChecked={selectedBeds.includes(bed.id)}
                                                            onChange={() => handleBedSelection(bed.id)}
                                                        />
                                                    </Td>
                                                    <Td>
                                                        <HStack>
                                                            <Avatar name={bed.patient.name} size="sm" />
                                                            <Box>
                                                                <Text fontWeight="medium">{bed.patient.name}</Text>
                                                                <Text fontSize="sm" color="gray.600">ID: {bed.patient.id}</Text>
                                                            </Box>
                                                        </HStack>
                                                    </Td>
                                                    <Td>
                                                        <VStack align="start" spacing={0}>
                                                            <Text fontWeight="medium">{bed.bed.id}</Text>
                                                            <HStack>
                                                                <Tag size="sm" colorScheme={getBedTypeColor(bed.bed.type)}>
                                                                    <TagLabel>{bed.bed.type}</TagLabel>
                                                                </Tag>
                                                                <Text fontSize="sm" color="gray.600">{bed.bed.ward}</Text>
                                                            </HStack>
                                                        </VStack>
                                                    </Td>
                                                    <Td>{bed.admissionDate}</Td>
                                                    <Td>
                                                        <Badge colorScheme={getStatusColor(bed.status)}>
                                                            {bed.status.toUpperCase()}
                                                        </Badge>
                                                    </Td>
                                                    <Td>
                                                        <IconButton
                                                            icon={<DeleteIcon />}
                                                            colorScheme="medical"
                                                            size="sm"
                                                            onClick={onOpen}
                                                            aria-label="Release bed"
                                                        />
                                                    </Td>
                                                </Tr>
                                            ))}
                                        </Tbody>
                                    </Table>
                                </CardBody>
                            </Card>

                            <HStack justify="flex-end" mt={6}>
                                <Button
                                    colorScheme="medical"
                                    leftIcon={<CheckCircleIcon />}
                                    isDisabled={selectedBeds.length === 0}
                                    onClick={onOpen}
                                >
                                    Release Selected Beds ({selectedBeds.length})
                                </Button>
                            </HStack>
                        </TabPanel>

                        <TabPanel>
                            <Card>
                                <CardHeader>
                                    <Heading size="md">Recently Released Beds</Heading>
                                </CardHeader>
                                <CardBody>
                                    <Table variant="simple">
                                        <Thead>
                                            <Tr>
                                                <Th>Patient</Th>
                                                <Th>Bed Details</Th>
                                                <Th>Admission Date</Th>
                                                <Th>Release Date</Th>
                                                <Th>Released By</Th>
                                                <Th>Status</Th>
                                            </Tr>
                                        </Thead>
                                        <Tbody>
                                            {recentlyReleased.map(bed => (
                                                <Tr key={bed.id}>
                                                    <Td>
                                                        <HStack>
                                                            <Avatar name={bed.patient.name} size="sm" />
                                                            <Box>
                                                                <Text fontWeight="medium">{bed.patient.name}</Text>
                                                                <Text fontSize="sm" color="gray.600">ID: {bed.patient.id}</Text>
                                                            </Box>
                                                        </HStack>
                                                    </Td>
                                                    <Td>
                                                        <VStack align="start" spacing={0}>
                                                            <Text fontWeight="medium">{bed.bed.id}</Text>
                                                            <HStack>
                                                                <Tag size="sm" colorScheme={getBedTypeColor(bed.bed.type)}>
                                                                    <TagLabel>{bed.bed.type}</TagLabel>
                                                                </Tag>
                                                                <Text fontSize="sm" color="gray.600">{bed.bed.ward}</Text>
                                                            </HStack>
                                                        </VStack>
                                                    </Td>
                                                    <Td>{bed.admissionDate}</Td>
                                                    <Td>{bed.releaseDate}</Td>
                                                    <Td>{bed.releasedBy}</Td>
                                                    <Td>
                                                        <Badge colorScheme={getStatusColor(bed.status)}>
                                                            {bed.status.toUpperCase()}
                                                        </Badge>
                                                    </Td>
                                                </Tr>
                                            ))}
                                        </Tbody>
                                    </Table>
                                </CardBody>
                            </Card>
                        </TabPanel>
                    </TabPanels>
                </Tabs>
            </VStack>

            {/* Release Confirmation Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>Confirm Bed Release</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        <VStack spacing={4} align="stretch">
                            <Text>
                                You are about to release {selectedBeds.length} bed(s).
                                This action will mark these beds as available for new patients.
                            </Text>

                            <FormControl isRequired>
                                <FormLabel>Reason for Release</FormLabel>
                                <Select
                                    placeholder="Select reason"
                                    value={releaseReason}
                                    onChange={(e) => setReleaseReason(e.target.value)}
                                >
                                    {reasons.map(reason => (
                                        <option key={reason} value={reason}>{reason}</option>
                                    ))}
                                </Select>
                            </FormControl>

                            {releaseReason === 'Other' && (
                                <FormControl isRequired>
                                    <FormLabel>Please specify</FormLabel>
                                    <Input placeholder="Enter reason" />
                                </FormControl>
                            )}

                            <Box bg="gray.50" p={3} borderRadius="md">
                                <Text fontWeight="medium">Selected Beds:</Text>
                                <VStack align="start" mt={2}>
                                    {selectedBeds.map(bedId => {
                                        const bed = occupiedBeds.find(b => b.id === bedId);
                                        return (
                                            <HStack key={bedId}>
                                                <Badge colorScheme={getBedTypeColor(bed.bed.type)}>
                                                    {bed.bed.id}
                                                </Badge>
                                                <Text>{bed.patient.name}</Text>
                                            </HStack>
                                        );
                                    })}
                                </VStack>
                            </Box>
                        </VStack>
                    </ModalBody>

                    <ModalFooter>
                        <Button variant="outline" mr={3} onClick={onClose}>
                            Cancel
                        </Button>
                        <Button colorScheme="medical" onClick={handleRelease}>
                            Confirm Release
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Container>
    );
};

export default BedRelease;