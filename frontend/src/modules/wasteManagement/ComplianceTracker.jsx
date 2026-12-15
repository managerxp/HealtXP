import React, { useState } from 'react';
import {
    ChakraProvider,
    Box,
    Container,
    Heading,
    Text,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Select,
    Input,
    Button,
    Card,
    CardHeader,
    CardBody,
    CardFooter,
    SimpleGrid,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    Flex,
    Badge,
    useToast,
    Icon,
    Textarea,
    Divider,
    HStack,
    VStack,
    Progress,
    Grid,
    GridItem,
} from '@chakra-ui/react';
import { CheckCircleIcon, WarningIcon, TimeIcon, AddIcon, DownloadIcon } from '@chakra-ui/icons';
import theme from '../../theme/theme.js';

// Requirement data structure
const requirementData = [
    { id: 1, requirement: "Color-coded bins available at all points of waste generation" },
    { id: 2, requirement: "Bags/containers labeled with waste category" },
    { id: 3, requirement: "Barcoding/RFID system in use for traceability" },
    { id: 4, requirement: "Segregation at source is practiced" },
    { id: 5, requirement: "Sharps containers puncture-proof and leak-proof" },
    { id: 6, requirement: "Incineration temperature maintained at >800°C" },
    { id: 7, requirement: "Autoclave validated with biological indicators" },
    { id: 8, requirement: "Waste treatment records maintained for 5 years" },
    { id: 9, requirement: "Personal protective equipment provided to handlers" },
    { id: 10, requirement: "Training conducted for waste handling staff (quarterly)" },
    { id: 11, requirement: "Daily weight/volume log of waste generated" },
    { id: 12, requirement: "Transporter has valid authorization" },
    { id: 13, requirement: "Manifest system followed for off-site transport" },
    { id: 14, requirement: "Emergency spill kit available at waste storage area" },
    { id: 15, requirement: "HIV/HBV vaccinated staff handling waste" },
];

const statusOptions = ["Yes", "No", "In Progress"];
const statusColors = {
    Yes: "green",
    No: "red",
    "In Progress": "orange",
};
const statusIcons = {
    Yes: CheckCircleIcon,
    No: WarningIcon,
    "In Progress": TimeIcon,
};

const ComplianceTracker = () => {
    const toast = useToast();
    const [entries, setEntries] = useState(
        requirementData.map((req) => ({
            id: req.id,
            requirement: req.requirement,
            status: "",
            responsiblePerson: "",
            remarks: "",
        }))
    );
    const [globalRemarks, setGlobalRemarks] = useState("");

    const updateEntry = (id, field, value) => {
        setEntries((prev) =>
            prev.map((entry) => (entry.id === id ? { ...entry, [field]: value } : entry))
        );
    };

    const calculateCompliance = () => {
        const total = entries.length;
        const completed = entries.filter((e) => e.status === "Yes").length;
        const inProgress = entries.filter((e) => e.status === "In Progress").length;
        const notStarted = entries.filter((e) => e.status === "No").length;
        const pending = entries.filter((e) => !e.status).length;
        const percent = total > 0 ? (completed / total) * 100 : 0;
        return { total, completed, inProgress, notStarted, pending, percent };
    };

    const stats = calculateCompliance();

    const handleSubmit = (e) => {
        e.preventDefault();
        // Validate required fields
        const incompleteEntries = entries.filter((e) => !e.status);
        if (incompleteEntries.length > 0) {
            toast({
                title: "Incomplete Data",
                description: `Please select status for ${incompleteEntries.length} requirement(s).`,
                status: "warning",
                duration: 5000,
                isClosable: true,
                position: "top-right",
            });
            return;
        }
        // Prepare report data
        const report = {
            date: new Date().toISOString(),
            complianceRate: stats.percent,
            entries: entries,
            globalRemarks: globalRemarks,
            summary: stats,
        };
        console.log("Compliance Report:", report);
        toast({
            title: "Report Saved",
            description: `Compliance rate: ${stats.percent.toFixed(1)}%`,
            status: "success",
            duration: 5000,
            isClosable: true,
            position: "top-right",
        });
        // You can also save to localStorage or send to API here
        localStorage.setItem("complianceReport", JSON.stringify(report));
    };

    const handleExport = () => {
        const report = {
            date: new Date().toLocaleString(),
            complianceRate: `${stats.percent.toFixed(1)}%`,
            entries: entries,
            globalRemarks: globalRemarks,
        };
        const dataStr = JSON.stringify(report, null, 2);
        const dataUri = "data:application/json;charset=utf-8," + encodeURIComponent(dataStr);
        const exportFileDefaultName = `compliance_report_${new Date().toISOString().slice(0, 19)}.json`;
        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
        toast({
            title: "Report Exported",
            description: "JSON file downloaded successfully.",
            status: "info",
            duration: 3000,
            isClosable: true,
        });
    };

    return (
        <Box bg="gray.50" minH="100vh" py={8}>
            <Container maxW="container.xl">
                {/* Header Card */}
                <Card mb={6} variant="elevated">
                    <CardHeader bg="medical.600" borderTopRadius="lg" py={4}>
                        <Heading size="lg" color="white">Hospital Waste Disposal Compliance Tracker</Heading>
                        <Text color="medical.100" mt={2}>Monitor and manage biomedical waste compliance as per BMW Rules</Text>
                    </CardHeader>
                    <CardBody>
                        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
                            <Stat bg="white" p={4} borderRadius="lg" shadow="sm">
                                <StatLabel>Total Requirements</StatLabel>
                                <StatNumber color="medical.700">{stats.total}</StatNumber>
                                <StatHelpText>Compliance items</StatHelpText>
                            </Stat>
                            <Stat bg="white" p={4} borderRadius="lg" shadow="sm">
                                <StatLabel>Compliant (Yes)</StatLabel>
                                <StatNumber color="green.600">{stats.completed}</StatNumber>
                                <StatHelpText>
                                    <Badge colorScheme="green">{((stats.completed / stats.total) * 100).toFixed(0)}%</Badge>
                                </StatHelpText>
                            </Stat>
                            <Stat bg="white" p={4} borderRadius="lg" shadow="sm">
                                <StatLabel>In Progress</StatLabel>
                                <StatNumber color="orange.500">{stats.inProgress}</StatNumber>
                                <StatHelpText>Partially compliant</StatHelpText>
                            </Stat>
                            <Stat bg="white" p={4} borderRadius="lg" shadow="sm">
                                <StatLabel>Not Compliant</StatLabel>
                                <StatNumber color="red.500">{stats.notStarted}</StatNumber>
                                <StatHelpText>Action required</StatHelpText>
                            </Stat>
                        </SimpleGrid>

                        {/* Compliance Progress */}
                        <Box mt={6}>
                            <Flex justify="space-between" mb={2}>
                                <Text fontWeight="bold">Overall Compliance Rate</Text>
                                <Text fontWeight="bold" color={stats.percent >= 80 ? "green.600" : stats.percent >= 50 ? "orange.500" : "red.500"}>
                                    {stats.percent.toFixed(1)}%
                                </Text>
                            </Flex>
                            <Progress value={stats.percent} size="lg" colorScheme={stats.percent >= 80 ? "green" : stats.percent >= 50 ? "orange" : "red"} borderRadius="full" />
                        </Box>
                    </CardBody>
                </Card>

                {/* Form Card */}
                <Card mb={6}>
                    <CardHeader bg="medical.50" borderTopRadius="lg">
                        <Heading size="md" color="medical.800">Compliance Checklist</Heading>
                        <Text fontSize="sm" color="gray.600">Fill in the status for each requirement</Text>
                    </CardHeader>
                    <CardBody overflowX="auto">
                        <form onSubmit={handleSubmit}>
                            <Table variant="striped" size="md">
                                <Thead bg="medical.100">
                                    <Tr>
                                        <Th width="40%">Requirement</Th>
                                        <Th width="15%">Status</Th>
                                        <Th width="20%">Responsible Person</Th>
                                        <Th width="25%">Remarks/Notes</Th>
                                    </Tr>
                                </Thead>
                                <Tbody>
                                    {entries.map((entry) => (
                                        <Tr key={entry.id} _hover={{ bg: "gray.50" }}>
                                            <Td fontWeight="medium">{entry.requirement}</Td>
                                            <Td>
                                                <Select
                                                    value={entry.status}
                                                    onChange={(e) => updateEntry(entry.id, "status", e.target.value)}
                                                    placeholder="Select status"
                                                    size="sm"
                                                    variant="filled"
                                                    borderColor={entry.status ? statusColors[entry.status] : "gray.200"}
                                                    focusBorderColor="medical.500"
                                                >
                                                    {statusOptions.map((opt) => (
                                                        <option key={opt} value={opt}>{opt}</option>
                                                    ))}
                                                </Select>
                                                {entry.status && (
                                                    <Flex mt={1} align="center" gap={1}>
                                                        <Icon as={statusIcons[entry.status]} boxSize={3} color={`${statusColors[entry.status]}.500`} />
                                                        <Text fontSize="sm" color={`${statusColors[entry.status]}.600`}>{entry.status}</Text>
                                                    </Flex>
                                                )}
                                            </Td>
                                            <Td>
                                                <Input
                                                    value={entry.responsiblePerson}
                                                    onChange={(e) => updateEntry(entry.id, "responsiblePerson", e.target.value)}
                                                    placeholder="Name / Designation"
                                                    size="sm"
                                                    variant="filled"
                                                />
                                            </Td>
                                            <Td>
                                                <Input
                                                    value={entry.remarks}
                                                    onChange={(e) => updateEntry(entry.id, "remarks", e.target.value)}
                                                    placeholder="Remarks"
                                                    size="sm"
                                                    variant="filled"
                                                />
                                            </Td>
                                        </Tr>
                                    ))}
                                </Tbody>
                            </Table>

                            <Divider my={6} />

                            <Box mb={6}>
                                <Heading size="sm" mb={2}>Global Remarks / Action Plan</Heading>
                                <Textarea
                                    value={globalRemarks}
                                    onChange={(e) => setGlobalRemarks(e.target.value)}
                                    placeholder="Enter any additional comments, action items, or observations..."
                                    variant="filled"
                                    rows={3}
                                />
                            </Box>

                            <Flex gap={4} justify="flex-end">
                                <Button type="button" onClick={handleExport} variant="outline" leftIcon={<DownloadIcon />}>
                                    Export Report
                                </Button>
                                <Button type="submit" colorScheme="medical" leftIcon={<AddIcon />}>
                                    Save Compliance Report
                                </Button>
                            </Flex>
                        </form>
                    </CardBody>
                </Card>

                {/* Summary Cards - Additional Features */}
                <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6}>
                    <Card variant="outline" _hover={{ shadow: "md" }}>
                        <CardHeader pb={2}>
                            <Heading size="sm" color="medical.700">Priority Actions</Heading>
                        </CardHeader>
                        <CardBody pt={0}>
                            {entries.filter(e => e.status === "No").slice(0, 3).map((item) => (
                                <HStack key={item.id} mb={2} spacing={2}>
                                    <WarningIcon color="red.500" boxSize={3} />
                                    <Text fontSize="sm" noOfLines={1}>{item.requirement}</Text>
                                </HStack>
                            ))}
                            {entries.filter(e => e.status === "No").length === 0 && (
                                <Text fontSize="sm" color="green.600">✓ No pending critical actions</Text>
                            )}
                            {entries.filter(e => e.status === "No").length > 3 && (
                                <Text fontSize="sm" color="gray.500">+{entries.filter(e => e.status === "No").length - 3} more</Text>
                            )}
                        </CardBody>
                    </Card>

                    <Card variant="outline">
                        <CardHeader pb={2}>
                            <Heading size="sm" color="medical.700">In Progress Items</Heading>
                        </CardHeader>
                        <CardBody pt={0}>
                            {entries.filter(e => e.status === "In Progress").slice(0, 3).map((item) => (
                                <HStack key={item.id} mb={2} spacing={2}>
                                    <TimeIcon color="orange.500" boxSize={3} />
                                    <Text fontSize="sm" noOfLines={1}>{item.requirement}</Text>
                                </HStack>
                            ))}
                            {entries.filter(e => e.status === "In Progress").length === 0 && (
                                <Text fontSize="sm" color="gray.500">No ongoing tasks</Text>
                            )}
                        </CardBody>
                    </Card>

                    <Card variant="outline">
                        <CardHeader pb={2}>
                            <Heading size="sm" color="medical.700">Responsible Persons</Heading>
                        </CardHeader>
                        <CardBody pt={0}>
                            {entries.filter(e => e.responsiblePerson).slice(0, 4).map((item, idx) => (
                                <HStack key={idx} mb={1} spacing={2}>
                                    <Badge colorScheme="medical" fontSize="sm">{item.responsiblePerson.split(' ')[0]}</Badge>
                                    <Text fontSize="sm" noOfLines={1}>{item.requirement.substring(0, 40)}...</Text>
                                </HStack>
                            ))}
                            {entries.filter(e => e.responsiblePerson).length === 0 && (
                                <Text fontSize="sm" color="gray.500">No assignments yet</Text>
                            )}
                        </CardBody>
                    </Card>
                </SimpleGrid>

                {/* Compliance Trend Note */}
                <Card mt={6} bg="medical.50">
                    <CardBody>
                        <Flex align="center" gap={3}>
                            <CheckCircleIcon color="medical.600" boxSize={6} />
                            <Box>
                                <Text fontWeight="bold" color="medical.800">Compliance Status Summary</Text>
                                <Text fontSize="sm" color="medical.700">
                                    {stats.completed} of {stats.total} requirements met.
                                    {stats.percent >= 80 ? " Excellent progress! Keep maintaining the standards." :
                                        stats.percent >= 50 ? " Good progress, but focus on pending items." :
                                            " Immediate attention required on non-compliant items."}
                                </Text>
                            </Box>
                        </Flex>
                    </CardBody>
                </Card>
            </Container>
        </Box>
    );
};

export default ComplianceTracker;