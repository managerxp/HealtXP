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
    InputLeftElement
} from '@chakra-ui/react';
import { SearchIcon, ArrowForwardIcon, ArrowBackIcon } from '@chakra-ui/icons';



const PatientTransfer = () => {
    const [fromLocation, setFromLocation] = useState('');
    const [toLocation, setToLocation] = useState('');
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const toast = useToast();

    // Sample patient data
    const patients = [
        { id: 1, name: 'John Doe', age: 45, condition: 'Post-op', currentLocation: 'ICU', room: 'ICU-101' },
        { id: 2, name: 'Jane Smith', age: 62, condition: 'Stable', currentLocation: 'Ward', room: 'W-205' },
        { id: 3, name: 'Robert Johnson', age: 38, condition: 'Critical', currentLocation: 'ICU', room: 'ICU-102' },
        { id: 4, name: 'Sarah Williams', age: 29, condition: 'Recovering', currentLocation: 'Recovery', room: 'R-303' },
        { id: 5, name: 'Michael Brown', age: 51, condition: 'Surgery scheduled', currentLocation: 'Ward', room: 'W-210' },
    ];

    const locations = ['ICU', 'OT', 'Recovery', 'Ward', 'Assigned Room'];

    const handlePatientSelect = (patient) => {
        setSelectedPatient(patient);
        setFromLocation(patient.currentLocation);
    };

    const handleTransfer = () => {
        if (!selectedPatient) {
            toast({
                title: 'No patient selected',
                description: 'Please select a patient to transfer',
                status: 'warning',
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        if (!toLocation) {
            toast({
                title: 'Destination not selected',
                description: 'Please select a destination for transfer',
                status: 'warning',
                duration: 3000,
                isClosable: true,
            });
            return;
        }

        // In a real application, this would call an API to update the patient's location
        toast({
            title: 'Transfer initiated',
            description: `Transferring ${selectedPatient.name} from ${fromLocation} to ${toLocation}`,
            status: 'success',
            duration: 5000,
            isClosable: true,
        });

        // Reset form
        setSelectedPatient(null);
        setToLocation('');
    };

    const filteredPatients = patients.filter(patient =>
        patient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        patient.room.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const getLocationColor = (location) => {
        const colors = {
            ICU: 'red',
            OT: 'purple',
            Recovery: 'blue',
            Ward: 'green',
            'Assigned Room': 'teal'
        };
        return colors[location] || 'gray';
    };

    return (
        <Container maxW="container.xl" py={8}>
            <VStack spacing={8} align="stretch">
                <Box>
                    <Heading color="medical.700" mb={2}>Patient Transfer</Heading>
                    <Text color="gray.600">Move patients between ICU, OT, Recovery, Ward, and back to assigned room</Text>
                </Box>

                <Grid templateColumns={{ base: "1fr", lg: "3fr 2fr" }} gap={8}>
                    {/* Patient List Section */}
                    <GridItem>
                        <Card>
                            <CardHeader>
                                <VStack align="stretch" spacing={4}>
                                    <Heading size="md">Available Patients</Heading>
                                    <InputGroup>
                                        <InputLeftElement pointerEvents="none">
                                            <SearchIcon color="gray.300" />
                                        </InputLeftElement>
                                        <Input
                                            placeholder="Search patients by name or room"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                        />
                                    </InputGroup>
                                </VStack>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={4} align="stretch" divider={<Divider />}>
                                    {filteredPatients.map(patient => (
                                        <Box
                                            key={patient.id}
                                            p={4}
                                            borderRadius="md"
                                            border="1px"
                                            borderColor={selectedPatient?.id === patient.id ? 'medical.500' : 'gray.200'}
                                            bg={selectedPatient?.id === patient.id ? 'medical.50' : 'white'}
                                            cursor="pointer"
                                            onClick={() => handlePatientSelect(patient)}
                                            transition="all 0.2s"
                                            _hover={{
                                                transform: 'translateY(-2px)',
                                                shadow: 'md',
                                                borderColor: 'medical.300'
                                            }}
                                        >
                                            <HStack justify="space-between">
                                                <HStack spacing={4}>
                                                    <Avatar name={patient.name} size="md" />
                                                    <Box>
                                                        <Text fontWeight="bold">{patient.name}</Text>
                                                        <Text fontSize="sm" color="gray.600">{patient.age} years • {patient.condition}</Text>
                                                    </Box>
                                                </HStack>
                                                <Badge colorScheme={getLocationColor(patient.currentLocation)} fontSize="md" p={2}>
                                                    {patient.currentLocation}: {patient.room}
                                                </Badge>
                                            </HStack>
                                        </Box>
                                    ))}
                                </VStack>
                            </CardBody>
                        </Card>
                    </GridItem>

                    {/* Transfer Section */}
                    <GridItem>
                        <Card>
                            <CardHeader>
                                <Heading size="md">Transfer Details</Heading>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={6} align="stretch">
                                    {selectedPatient ? (
                                        <>
                                            <Box p={4} bg="medical.50" borderRadius="md">
                                                <Text fontWeight="bold" mb={2}>Selected Patient:</Text>
                                                <HStack>
                                                    <Avatar name={selectedPatient.name} size="sm" />
                                                    <Box>
                                                        <Text>{selectedPatient.name}</Text>
                                                        <Text fontSize="sm" color="gray.600">
                                                            Currently in {selectedPatient.currentLocation} ({selectedPatient.room})
                                                        </Text>
                                                    </Box>
                                                </HStack>
                                            </Box>

                                            <FormControl>
                                                <FormLabel>From Location</FormLabel>
                                                <Select value={fromLocation} isDisabled>
                                                    <option value={fromLocation}>{fromLocation}</option>
                                                </Select>
                                            </FormControl>

                                            <FormControl isRequired>
                                                <FormLabel>To Location</FormLabel>
                                                <Select
                                                    placeholder="Select destination"
                                                    value={toLocation}
                                                    onChange={(e) => setToLocation(e.target.value)}
                                                >
                                                    {locations
                                                        .filter(loc => loc !== fromLocation)
                                                        .map(location => (
                                                            <option key={location} value={location}>
                                                                {location}
                                                            </option>
                                                        ))
                                                    }
                                                </Select>
                                            </FormControl>

                                            {toLocation === 'Assigned Room' && (
                                                <FormControl isRequired>
                                                    <FormLabel>Room Number</FormLabel>
                                                    <Input placeholder="Enter room number" />
                                                </FormControl>
                                            )}

                                            <Button
                                                colorScheme="medical"
                                                size="lg"
                                                rightIcon={<ArrowForwardIcon />}
                                                onClick={handleTransfer}
                                                isFullWidth
                                            >
                                                Confirm Transfer
                                            </Button>
                                        </>
                                    ) : (
                                        <Box textAlign="center" py={8}>
                                            <Text color="gray.500">Select a patient to begin transfer</Text>
                                        </Box>
                                    )}
                                </VStack>
                            </CardBody>
                        </Card>

                        {/* Recent Transfers */}
                        <Card mt={8}>
                            <CardHeader>
                                <Heading size="md">Recent Transfers</Heading>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={3} align="stretch">
                                    <HStack justify="space-between" p={2} bg="gray.50" borderRadius="md">
                                        <Text fontWeight="medium">John Doe</Text>
                                        <HStack>
                                            <Badge colorScheme="red">ICU</Badge>
                                            <ArrowForwardIcon color="medical.500" />
                                            <Badge colorScheme="green">Ward</Badge>
                                        </HStack>
                                        <Text fontSize="sm" color="gray.500">2 hours ago</Text>
                                    </HStack>
                                    <HStack justify="space-between" p={2} borderRadius="md">
                                        <Text fontWeight="medium">Emily Chen</Text>
                                        <HStack>
                                            <Badge colorScheme="purple">OT</Badge>
                                            <ArrowForwardIcon color="medical.500" />
                                            <Badge colorScheme="blue">Recovery</Badge>
                                        </HStack>
                                        <Text fontSize="sm" color="gray.500">5 hours ago</Text>
                                    </HStack>
                                </VStack>
                            </CardBody>
                        </Card>
                    </GridItem>
                </Grid>
            </VStack>
        </Container>
    );
};

export default PatientTransfer;