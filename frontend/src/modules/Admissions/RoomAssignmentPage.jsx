import {
    Box,
    Heading,
    FormControl,
    FormLabel,
    Input,
    Button,
    VStack,
    HStack,
    Select,
    Card,
    CardBody,
    CardHeader,
    Text,
    Badge,
    Divider,
    Grid,
    GridItem,
    IconButton,
    Tooltip,
    SimpleGrid,
    Flex,
    Avatar,
    AvatarBadge,
} from "@chakra-ui/react";
import {
    MdHotel,
    MdBed,
    MdPerson,
    MdLocationOn,
    MdSearch,
    MdRefresh,
    MdInfo
} from "react-icons/md";

export default function RoomAssignmentPage() {
    return (
        <Box p={6} bg="gray.50" minH="100vh">
            {/* Page Header */}
            <Box mb={8}>
                <HStack spacing={3} mb={2}>
                    <Box
                        p={2}
                        bg="medical.50"
                        borderRadius="lg"
                        border="1px solid"
                        borderColor="medical.200"
                    >
                        <MdHotel size="28" color="#0ea5e9" />
                    </Box>
                    <Box>
                        <Heading size="lg" color="medical.700" fontFamily="heading">
                            Room & Bed Assignment
                        </Heading>
                        <Text color="gray.600" fontSize="sm">
                            Assign patients to available rooms and beds
                        </Text>
                    </Box>
                </HStack>
            </Box>

            <Grid templateColumns="1fr 400px" gap={6} maxW="1400px" mx="auto">
                {/* Main Assignment Form */}
                <GridItem>
                    <Card
                        bg="white"
                        boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                        borderRadius="xl"
                    >
                        <CardHeader pb={2}>
                            <HStack justify="space-between">
                                <Heading size="md" color="gray.800">
                                    Patient Assignment
                                </Heading>
                                <HStack>
                                    <Tooltip label="Search Patient">
                                        <IconButton
                                            icon={<MdSearch />}
                                            size="sm"
                                            variant="ghost"
                                            colorScheme="medical"
                                        />
                                    </Tooltip>
                                    <Tooltip label="Refresh">
                                        <IconButton
                                            icon={<MdRefresh />}
                                            size="sm"
                                            variant="ghost"
                                            colorScheme="medical"
                                        />
                                    </Tooltip>
                                </HStack>
                            </HStack>
                        </CardHeader>

                        <CardBody pt={2}>
                            <VStack spacing={6} align="stretch">
                                {/* Patient Information Section */}
                                <Box
                                    p={4}
                                    bg="medical.50"
                                    borderRadius="lg"
                                    border="1px solid"
                                    borderColor="medical.100"
                                >
                                    <HStack mb={3}>
                                        <MdPerson color="#0ea5e9" />
                                        <Text fontWeight="600" color="medical.700">
                                            Patient Information
                                        </Text>
                                    </HStack>
                                    <SimpleGrid columns={2} spacing={4}>
                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">
                                                Patient ID *
                                            </FormLabel>
                                            <Input
                                                placeholder="Enter patient ID"
                                                bg="white"
                                                borderColor="gray.300"
                                                _focus={{
                                                    borderColor: "medical.500",
                                                    boxShadow: "0 0 0 1px #0ea5e9"
                                                }}
                                            />
                                        </FormControl>
                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">
                                                Patient Name
                                            </FormLabel>
                                            <Input
                                                placeholder="Auto-filled from ID"
                                                bg="gray.100"
                                                isReadOnly
                                            />
                                        </FormControl>
                                    </SimpleGrid>
                                </Box>

                                {/* Room Assignment Section */}
                                <Box>
                                    <HStack mb={4}>
                                        <MdLocationOn color="#0ea5e9" />
                                        <Text fontWeight="600" color="medical.700">
                                            Room Assignment Details
                                        </Text>
                                    </HStack>

                                    <VStack spacing={4} align="stretch">
                                        <HStack spacing={4}>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color="gray.700">
                                                    Ward Type *
                                                </FormLabel>
                                                <Select
                                                    placeholder="Select ward type"
                                                    borderColor="gray.300"
                                                    _focus={{
                                                        borderColor: "medical.500",
                                                        boxShadow: "0 0 0 1px #0ea5e9"
                                                    }}
                                                >
                                                    <option value="general">General Ward</option>
                                                    <option value="semi-private">Semi-Private</option>
                                                    <option value="private">Private Ward</option>
                                                    <option value="icu">ICU</option>
                                                    <option value="emergency">Emergency</option>
                                                    <option value="pediatric">Pediatric</option>
                                                </Select>
                                            </FormControl>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color="gray.700">
                                                    Floor
                                                </FormLabel>
                                                <Select
                                                    placeholder="Select floor"
                                                    borderColor="gray.300"
                                                    _focus={{
                                                        borderColor: "medical.500",
                                                        boxShadow: "0 0 0 1px #0ea5e9"
                                                    }}
                                                >
                                                    <option value="1">1st Floor</option>
                                                    <option value="2">2nd Floor</option>
                                                    <option value="3">3rd Floor</option>
                                                    <option value="4">4th Floor</option>
                                                </Select>
                                            </FormControl>
                                        </HStack>

                                        <HStack spacing={4}>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color="gray.700">
                                                    Room Number *
                                                </FormLabel>
                                                <Input
                                                    placeholder="e.g., R-301"
                                                    borderColor="gray.300"
                                                    _focus={{
                                                        borderColor: "medical.500",
                                                        boxShadow: "0 0 0 1px #0ea5e9"
                                                    }}
                                                />
                                            </FormControl>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color="gray.700">
                                                    Bed Number *
                                                </FormLabel>
                                                <Input
                                                    placeholder="e.g., B-01"
                                                    borderColor="gray.300"
                                                    _focus={{
                                                        borderColor: "medical.500",
                                                        boxShadow: "0 0 0 1px #0ea5e9"
                                                    }}
                                                />
                                            </FormControl>
                                        </HStack>

                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">
                                                Assigned Nurse/Attendant
                                            </FormLabel>
                                            <Select
                                                placeholder="Select nurse (optional)"
                                                borderColor="gray.300"
                                                _focus={{
                                                    borderColor: "medical.500",
                                                    boxShadow: "0 0 0 1px #0ea5e9"
                                                }}
                                            >
                                                <option value="nurse1">Sarah Johnson - RN</option>
                                                <option value="nurse2">Michael Chen - RN</option>
                                                <option value="nurse3">Emma Davis - LPN</option>
                                                <option value="nurse4">James Wilson - RN</option>
                                            </Select>
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">
                                                Assignment Notes
                                            </FormLabel>
                                            <Input
                                                placeholder="Special requirements or notes (optional)"
                                                borderColor="gray.300"
                                                _focus={{
                                                    borderColor: "medical.500",
                                                    boxShadow: "0 0 0 1px #0ea5e9"
                                                }}
                                            />
                                        </FormControl>
                                    </VStack>
                                </Box>

                                <Divider />

                                {/* Action Buttons */}
                                <HStack justify="space-between" pt={2}>
                                    <HStack>
                                        <Tooltip label="View room availability">
                                            <IconButton
                                                icon={<MdInfo />}
                                                size="sm"
                                                variant="ghost"
                                                colorScheme="medical"
                                            />
                                        </Tooltip>
                                        <Text fontSize="xs" color="gray.500">
                                            * Required fields
                                        </Text>
                                    </HStack>
                                    <HStack spacing={3}>
                                        <Button
                                            variant="ghost"
                                            colorScheme="gray"
                                            fontWeight="600"
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            bg="medical.500"
                                            color="white"
                                            fontWeight="600"
                                            borderRadius="lg"
                                            _hover={{
                                                bg: "medical.600",
                                                transform: "translateY(-2px)",
                                                boxShadow: "lg"
                                            }}
                                            _active={{
                                                bg: "medical.700",
                                                transform: "translateY(0)"
                                            }}
                                        >
                                            Assign Bed
                                        </Button>
                                    </HStack>
                                </HStack>
                            </VStack>
                        </CardBody>
                    </Card>
                </GridItem>

                {/* Sidebar - Room Status */}
                <GridItem>
                    <VStack spacing={4} align="stretch">
                        {/* Room Availability Card */}
                        <Card
                            bg="white"
                            boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                            borderRadius="xl"
                        >
                            <CardHeader pb={2}>
                                <HStack>
                                    <MdBed color="#0ea5e9" />
                                    <Heading size="sm" color="gray.800">
                                        Room Availability
                                    </Heading>
                                </HStack>
                            </CardHeader>
                            <CardBody pt={2}>
                                <VStack spacing={3} align="stretch">
                                    <HStack justify="space-between">
                                        <Text fontSize="sm" color="gray.600">General Ward</Text>
                                        <Badge colorScheme="green" variant="subtle">
                                            12 Available
                                        </Badge>
                                    </HStack>
                                    <HStack justify="space-between">
                                        <Text fontSize="sm" color="gray.600">Semi-Private</Text>
                                        <Badge colorScheme="yellow" variant="subtle">
                                            3 Available
                                        </Badge>
                                    </HStack>
                                    <HStack justify="space-between">
                                        <Text fontSize="sm" color="gray.600">Private Ward</Text>
                                        <Badge colorScheme="blue" variant="subtle">
                                            8 Available
                                        </Badge>
                                    </HStack>
                                    <HStack justify="space-between">
                                        <Text fontSize="sm" color="gray.600">ICU</Text>
                                        <Badge colorScheme="red" variant="subtle">
                                            1 Available
                                        </Badge>
                                    </HStack>
                                </VStack>
                            </CardBody>
                        </Card>

                        {/* Recently Assigned */}
                        <Card
                            bg="white"
                            boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                            borderRadius="xl"
                        >
                            <CardHeader pb={2}>
                                <Heading size="sm" color="gray.800">
                                    Recent Assignments
                                </Heading>
                            </CardHeader>
                            <CardBody pt={2}>
                                <VStack spacing={3} align="stretch">
                                    <Box p={3} bg="gray.50" borderRadius="md">
                                        <HStack justify="space-between" mb={1}>
                                            <Text fontSize="sm" fontWeight="600">P-12345</Text>
                                            <Badge size="sm" colorScheme="green">Assigned</Badge>
                                        </HStack>
                                        <Text fontSize="xs" color="gray.600">Room R-301, Bed B-01</Text>
                                        <Text fontSize="xs" color="gray.500">2 mins ago</Text>
                                    </Box>

                                    <Box p={3} bg="gray.50" borderRadius="md">
                                        <HStack justify="space-between" mb={1}>
                                            <Text fontSize="sm" fontWeight="600">P-12344</Text>
                                            <Badge size="sm" colorScheme="green">Assigned</Badge>
                                        </HStack>
                                        <Text fontSize="xs" color="gray.600">Room R-205, Bed B-02</Text>
                                        <Text fontSize="xs" color="gray.500">15 mins ago</Text>
                                    </Box>

                                    <Box p={3} bg="gray.50" borderRadius="md">
                                        <HStack justify="space-between" mb={1}>
                                            <Text fontSize="sm" fontWeight="600">P-12343</Text>
                                            <Badge size="sm" colorScheme="blue">Transferred</Badge>
                                        </HStack>
                                        <Text fontSize="xs" color="gray.600">ICU-01, Bed B-01</Text>
                                        <Text fontSize="xs" color="gray.500">1 hour ago</Text>
                                    </Box>
                                </VStack>
                            </CardBody>
                        </Card>

                        {/* Quick Stats */}
                        <Card
                            bg="medical.50"
                            boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                            borderRadius="xl"
                            border="1px solid"
                            borderColor="medical.100"
                        >
                            <CardBody>
                                <VStack spacing={3}>
                                    <Text fontSize="sm" fontWeight="600" color="medical.700">
                                        Today's Statistics
                                    </Text>
                                    <SimpleGrid columns={2} spacing={4} w="full">
                                        <Box textAlign="center">
                                            <Text fontSize="2xl" fontWeight="bold" color="medical.600">
                                                24
                                            </Text>
                                            <Text fontSize="xs" color="gray.600">
                                                Assignments
                                            </Text>
                                        </Box>
                                        <Box textAlign="center">
                                            <Text fontSize="2xl" fontWeight="bold" color="medical.600">
                                                92%
                                            </Text>
                                            <Text fontSize="xs" color="gray.600">
                                                Occupancy
                                            </Text>
                                        </Box>
                                    </SimpleGrid>
                                </VStack>
                            </CardBody>
                        </Card>
                    </VStack>
                </GridItem>
            </Grid>
        </Box>
    );
}