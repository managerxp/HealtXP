import React, { useState } from "react";
import {
    Box,
    Heading,
    VStack,
    HStack,
    Card,
    CardBody,
    FormControl,
    FormLabel,
    Input,
    Select,
    Textarea,
    Button,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Badge,
    IconButton,
    Image,
    Text,
    useToast,
    Spacer,
    useDisclosure,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalCloseButton,
    ModalBody,
    ModalFooter,
} from "@chakra-ui/react";
import { AddIcon, SmallCloseIcon } from "@chakra-ui/icons";

export default function DiagnosisPage() {
    const toast = useToast();
    const { isOpen, onOpen, onClose } = useDisclosure();
    const [selectedTest, setSelectedTest] = useState(null);

    const [tests, setTests] = useState([
        {
            id: "LAB-001",
            type: "Blood Test",
            name: "Complete Blood Count (CBC)",
            date: "2025-09-10",
            status: "Completed",
            resultSummary: "Hb 13.4 g/dL, WBC 6.2 x10^3/µL",
            attachments: [],
        },
        {
            id: "IMG-021",
            type: "Imaging",
            name: "Chest X-Ray",
            date: "2025-09-11",
            status: "Reported",
            resultSummary:
                "No focal consolidation. Cardiomediastinal silhouette normal.",
            attachments: [
                {
                    id: "img1",
                    name: "cxr-1.jpg",
                    src: "https://via.placeholder.com/120x90",
                },
            ],
        },
    ]);

    const [filterType, setFilterType] = useState("all");
    const [newTest, setNewTest] = useState({
        type: "Blood Test",
        name: "",
        date: "",
        note: "",
    });

    function handleAddTest() {
        if (!newTest.name || !newTest.date) {
            toast({
                title: "Please provide test name & date",
                status: "warning",
                duration: 2000,
            });
            return;
        }

        const created = {
            id: `${newTest.type.slice(0, 3).toUpperCase()}-${Math.floor(
                Math.random() * 900 + 100
            )}`,
            type: newTest.type,
            name: newTest.name,
            date: newTest.date,
            status: "Pending",
            resultSummary: newTest.note || "",
            attachments: [],
        };

        setTests((s) => [created, ...s]);
        setNewTest({ type: "Blood Test", name: "", date: "", note: "" });
        toast({ title: "Test added (mock)", status: "success", duration: 1800 });
    }

    function handleRemoveTest(id) {
        setTests((s) => s.filter((t) => t.id !== id));
        toast({ title: "Removed", status: "info", duration: 1400 });
    }

    const filtered = tests.filter((t) =>
        filterType === "all" ? true : t.type === filterType
    );

    function handleViewTest(test) {
        setSelectedTest(test);
        onOpen();
    }

    return (
        <Box p={6}>
            <Heading size="lg" mb={6} color="medical.700">
                Diagnosis — Lab & Imaging
            </Heading>

            {/* Add New Test */}
            <Card mb={6}>
                <CardBody>
                    <VStack align="stretch" spacing={4}>
                        <HStack>
                            <Heading size="md" color="brand.600">
                                Add New Test
                            </Heading>
                            <Spacer />
                            <Badge colorScheme="purple">Demo Mode</Badge>
                        </HStack>

                        <FormControl>
                            <FormLabel>Type</FormLabel>
                            <Select
                                value={newTest.type}
                                onChange={(e) =>
                                    setNewTest({ ...newTest, type: e.target.value })
                                }
                            >
                                <option>Blood Test</option>
                                <option>Imaging</option>
                                <option>Microbiology</option>
                                <option>Pathology</option>
                            </Select>
                        </FormControl>

                        <FormControl>
                            <FormLabel>Test Name</FormLabel>
                            <Input
                                value={newTest.name}
                                onChange={(e) =>
                                    setNewTest({ ...newTest, name: e.target.value })
                                }
                                placeholder="e.g. CBC, Liver Profile, X-Ray Chest"
                            />
                        </FormControl>

                        <HStack>
                            <FormControl>
                                <FormLabel>Date</FormLabel>
                                <Input
                                    type="date"
                                    value={newTest.date}
                                    onChange={(e) =>
                                        setNewTest({ ...newTest, date: e.target.value })
                                    }
                                />
                            </FormControl>

                            <FormControl>
                                <FormLabel>Priority</FormLabel>
                                <Select>
                                    <option>Normal</option>
                                    <option>Urgent</option>
                                    <option>STAT</option>
                                </Select>
                            </FormControl>
                        </HStack>

                        <FormControl>
                            <FormLabel>Notes / Clinical Info</FormLabel>
                            <Textarea
                                value={newTest.note}
                                onChange={(e) =>
                                    setNewTest({ ...newTest, note: e.target.value })
                                }
                                placeholder="Clinical notes, ordering physician, sample type..."
                            />
                        </FormControl>

                        <HStack justify="flex-end">
                            <Button variant="ghost">Reset</Button>
                            <Button colorScheme="brand" onClick={handleAddTest}>
                                Add Test
                            </Button>
                        </HStack>

                    </VStack>
                </CardBody>
            </Card>

            {/* Recent Tests */}
            <Card>
                <CardBody>
                    <VStack align="stretch" spacing={4}>
                        <HStack>
                            <Heading size="md">Recent Tests</Heading>
                            <Spacer />
                            <Select
                                w="220px"
                                value={filterType}
                                onChange={(e) => setFilterType(e.target.value)}
                            >
                                <option value="all">All types</option>
                                <option value="Blood Test">Blood Test</option>
                                <option value="Imaging">Imaging</option>
                                <option value="Microbiology">Microbiology</option>
                            </Select>
                        </HStack>

                        <Table variant="simple" size="sm">
                            <Thead>
                                <Tr>
                                    <Th>Test ID</Th>
                                    <Th>Type / Name</Th>
                                    <Th>Date</Th>
                                    <Th>Status</Th>
                                    <Th>Attachment</Th>
                                    <Th></Th>
                                </Tr>
                            </Thead>
                            <Tbody>
                                {filtered.map((t) => (
                                    <Tr key={t.id} _hover={{ bg: "gray.50" }}>
                                        <Td>{t.id}</Td>
                                        <Td>
                                            <Text fontWeight="semibold">{t.name}</Text>
                                            <Text fontSize="sm" color="gray.500">
                                                {t.type}
                                            </Text>
                                        </Td>
                                        <Td>{t.date}</Td>
                                        <Td>
                                            <Badge
                                                colorScheme={
                                                    t.status === "Completed" || t.status === "Reported"
                                                        ? "green"
                                                        : "yellow"
                                                }
                                            >
                                                {t.status}
                                            </Badge>
                                        </Td>
                                        <Td>
                                            {t.attachments.length ? (
                                                <HStack>
                                                    {t.attachments.map((a) => (
                                                        <Image
                                                            key={a.id}
                                                            boxSize="60px"
                                                            objectFit="cover"
                                                            src={a.src}
                                                            alt={a.name}
                                                            borderRadius="md"
                                                        />
                                                    ))}
                                                </HStack>
                                            ) : (
                                                <Text color="gray.400" fontSize="sm">
                                                    —
                                                </Text>
                                            )}
                                        </Td>
                                        <Td>
                                            <HStack>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => handleViewTest(t)}
                                                >
                                                    View
                                                </Button>
                                                <IconButton
                                                    aria-label="remove"
                                                    size="sm"
                                                    icon={<SmallCloseIcon />}
                                                    onClick={() => handleRemoveTest(t.id)}
                                                />
                                            </HStack>
                                        </Td>
                                    </Tr>
                                ))}
                            </Tbody>
                        </Table>
                    </VStack>
                </CardBody>
            </Card>

            {/* Modal for viewing test details */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>{selectedTest?.name || "Test Details"}</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        {selectedTest ? (
                            <VStack align="stretch" spacing={3}>
                                <Text>
                                    <b>Test ID:</b> {selectedTest.id}
                                </Text>
                                <Text>
                                    <b>Type:</b> {selectedTest.type}
                                </Text>
                                <Text>
                                    <b>Date:</b> {selectedTest.date}
                                </Text>
                                <Text>
                                    <b>Status:</b> {selectedTest.status}
                                </Text>
                                <Text>
                                    <b>Result Summary:</b> {selectedTest.resultSummary}
                                </Text>

                                {selectedTest.attachments.length > 0 && (
                                    <VStack align="start" spacing={2}>
                                        <Text fontWeight="bold">Attachments:</Text>
                                        <HStack>
                                            {selectedTest.attachments.map((a) => (
                                                <Image
                                                    key={a.id}
                                                    boxSize="120px"
                                                    objectFit="cover"
                                                    src={a.src}
                                                    alt={a.name}
                                                    borderRadius="md"
                                                />
                                            ))}
                                        </HStack>
                                    </VStack>
                                )}
                            </VStack>
                        ) : (
                            <Text>No details available.</Text>
                        )}
                    </ModalBody>
                    <ModalFooter>
                        <Button onClick={onClose}>Close</Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    );
}
