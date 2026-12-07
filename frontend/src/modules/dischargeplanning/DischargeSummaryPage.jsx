import {
    Box,
    Heading,
    FormControl,
    FormLabel,
    Input,
    Textarea,
    Button,
    VStack,
    HStack,
    Card,
    CardBody,
    CardHeader,
    Divider,
    Grid,
    GridItem,
    Text,
    Badge,
    SimpleGrid,
    Select,
    IconButton,
    Tooltip,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    TableContainer,
    Flex,
    NumberInput,
    NumberInputField,
    Accordion,
    AccordionItem,
    AccordionButton,
    AccordionPanel,
    AccordionIcon,
    Switch,
} from "@chakra-ui/react";
import {
    MdDescription,
    MdPerson,
    MdMedicalServices,
    MdAssignment,
    MdSchedule,
    MdPrint,
    MdEmail,
    MdSave,
    MdPreview,
    MdAdd,
    MdDelete,
    MdEdit,
    MdFileDownload,
    MdHealthAndSafety,
    MdLocalPharmacy,
    MdEventNote,
    MdAssignmentTurnedIn,
    MdWarning
} from "react-icons/md";

export default function DischargeSummaryPage() {
    return (
        <>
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
                            <MdDescription size="28" color="#0ea5e9" />
                        </Box>
                        <Box>
                            <Heading size="lg" color="medical.700" fontFamily="heading">
                                Discharge Summary
                            </Heading>
                            <Text color="gray.600" fontSize="sm">
                                Generate comprehensive discharge documentation
                            </Text>
                        </Box>
                    </HStack>
                </Box>

                <Grid templateColumns="1fr 350px" gap={6} maxW="1600px" mx="auto">
                    {/* Main Discharge Form */}
                    <GridItem>
                        <VStack spacing={6} align="stretch">
                            {/* Patient Overview Card */}
                            {/* <Card
                                bg="white"
                                boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                                borderRadius="xl"
                            >
                                <CardHeader pb={2}>
                                    <Heading size="sm" color="gray.800">
                                        Discharge Checklist
                                    </Heading>
                                </CardHeader>
                                <CardBody pt={2}>
                                    <VStack spacing={3} align="stretch">
                                        <HStack justify="space-between">
                                            <Text fontSize="sm" color="gray.600">
                                                Medical Summary
                                            </Text>
                                            <Badge colorScheme="green" size="sm">Complete</Badge>
                                        </HStack>
                                        <HStack justify="space-between">
                                            <Text fontSize="sm" color="gray.600">
                                                Medications Reconciled
                                            </Text>
                                            <Badge colorScheme="green" size="sm">Complete</Badge>
                                        </HStack>
                                        <HStack justify="space-between">
                                            <Text fontSize="sm" color="gray.600">
                                                Follow-up Scheduled
                                            </Text>
                                            <Badge colorScheme="yellow" size="sm">Pending</Badge>
                                        </HStack>
                                        <HStack justify="space-between">
                                            <Text fontSize="sm" color="gray.600">
                                                Patient Education
                                            </Text>
                                            <Badge colorScheme="yellow" size="sm">Pending</Badge>
                                        </HStack>
                                        <HStack justify="space-between">
                                            <Text fontSize="sm" color="gray.600">
                                                Final Billing
                                            </Text>
                                            <Badge colorScheme="red" size="sm">Incomplete</Badge>
                                        </HStack>
                                    </VStack>
                                </CardBody>
                            </Card> */}

                            {/* Quick Actions */}
                            {/* <Card
                                bg="white"
                                boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                                borderRadius="xl"
                            >
                                <CardHeader pb={2}>
                                    <Heading size="sm" color="gray.800">
                                        Quick Actions
                                    </Heading>
                                </CardHeader>
                                <CardBody pt={2}>
                                    <VStack spacing={3} align="stretch">
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            colorScheme="medical"
                                            leftIcon={<MdPrint />}
                                            justifyContent="flex-start"
                                        >
                                            Print Summary
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            colorScheme="medical"
                                            leftIcon={<MdEmail />}
                                            justifyContent="flex-start"
                                        >
                                            Email to Patient
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            colorScheme="medical"
                                            leftIcon={<MdFileDownload />}
                                            justifyContent="flex-start"
                                        >
                                            Download PDF
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            colorScheme="medical"
                                            leftIcon={<MdHealthAndSafety />}
                                            justifyContent="flex-start"
                                        >
                                            View Previous
                                        </Button>
                                    </VStack>
                                </CardBody>
                            </Card> */}

                            {/* Recent Activity */}
                            <Card
                                bg="white"
                                boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                                borderRadius="xl"
                            >
                                <CardHeader pb={2}>
                                    <Heading size="sm" color="gray.800">
                                        Recent Summaries
                                    </Heading>
                                </CardHeader>                                                                                       
                                <CardBody pt={2}>
                                    <VStack spacing={3} align="stretch">
                                        <Box p={3} bg="gray.50" borderRadius="md">
                                            <HStack justify="space-between" mb={1}>
                                                <Text fontSize="sm" fontWeight="600">P-12345</Text>
                                                <Badge size="sm" colorScheme="green">Completed</Badge>
                                            </HStack>
                                            <Text fontSize="xs" color="gray.600">Cardiac Surgery Recovery</Text>
                                            <Text fontSize="xs" color="gray.500">2 hours ago</Text>
                                        </Box>

                                        <Box p={3} bg="gray.50" borderRadius="md">
                                            <HStack justify="space-between" mb={1}>
                                                <Text fontSize="sm" fontWeight="600">P-12344</Text>
                                                <Badge size="sm" colorScheme="blue">Draft</Badge>
                                            </HStack>
                                            <Text fontSize="xs" color="gray.600">Pneumonia Treatment</Text>
                                            <Text fontSize="xs" color="gray.500">4 hours ago</Text>
                                        </Box>

                                        <Box p={3} bg="gray.50" borderRadius="md">
                                            <HStack justify="space-between" mb={1}>
                                                <Text fontSize="sm" fontWeight="600">P-12343</Text>
                                                <Badge size="sm" colorScheme="green">Completed</Badge>
                                            </HStack>
                                            <Text fontSize="xs" color="gray.600">Diabetes Management</Text>
                                            <Text fontSize="xs" color="gray.500">Yesterday</Text>
                                        </Box>
                                    </VStack>
                                </CardBody>
                            </Card>

                            {/* Important Notes */}
                            <Card
                                bg="medical.50"
                                boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                                borderRadius="xl"
                                border="1px solid"
                                borderColor="medical.100"
                            >
                                <CardBody>
                                    <VStack spacing={3} align="stretch">
                                        <HStack>
                                            <MdWarning color="#0ea5e9" />
                                            <Text fontWeight="600" color="medical.700" fontSize="sm">
                                                Important Reminders
                                            </Text>
                                        </HStack>
                                        <VStack spacing={2} align="start">
                                            <Text fontSize="xs" color="gray.600">
                                                • Ensure all medications are reconciled
                                            </Text>
                                            <Text fontSize="xs" color="gray.600">
                                                • Schedule follow-up appointments
                                            </Text>
                                            <Text fontSize="xs" color="gray.600">
                                                • Complete patient education
                                            </Text>
                                            <Text fontSize="xs" color="gray.600">
                                                • Obtain physician signature
                                            </Text>
                                        </VStack>
                                    </VStack>
                                </CardBody>
                            </Card>

                            {/* Statistics */}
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
                                                    18
                                                </Text>
                                                <Text fontSize="xs" color="gray.600">
                                                    Discharges
                                                </Text>
                                            </Box>
                                            <Box textAlign="center">
                                                <Text fontSize="2xl" fontWeight="bold" color="medical.600">
                                                    12
                                                </Text>
                                                <Text fontSize="xs" color="gray.600">
                                                    Summaries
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

            <Box>
                <Card>
                    <CardHeader pb={2}>
                        <HStack justify="space-between">
                            <HStack>
                                <MdPerson color="#0ea5e9" />
                                <Heading size="md" color="gray.800">
                                    Patient Overview
                                </Heading>
                            </HStack>
                            <HStack>
                                <Badge colorScheme="green" variant="subtle">
                                    Ready for Discharge
                                </Badge>
                                <Tooltip label="Load Patient Data">
                                    <IconButton
                                        icon={<MdAssignment />}
                                        size="sm"
                                        variant="ghost"
                                        colorScheme="medical"
                                    />
                                </Tooltip>
                            </HStack>
                        </HStack>
                    </CardHeader>

                    <CardBody pt={2}>
                        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                            <FormControl>
                                <FormLabel fontSize="sm" color="gray.700">
                                    Patient ID *
                                </FormLabel>
                                <Input
                                    placeholder="Enter patient ID"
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
                            <FormControl>
                                <FormLabel fontSize="sm" color="gray.700">
                                    Age / Gender
                                </FormLabel>
                                <Input
                                    placeholder="45 / Male"
                                    bg="gray.100"
                                    isReadOnly
                                />
                            </FormControl>
                        </SimpleGrid>

                        <Divider my={4} />

                        <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4}>
                            <FormControl>
                                <FormLabel fontSize="sm" color="gray.700">
                                    Admission Date *
                                </FormLabel>
                                <Input
                                    type="date"
                                    borderColor="gray.300"
                                    _focus={{
                                        borderColor: "medical.500",
                                        boxShadow: "0 0 0 1px #0ea5e9"
                                    }}
                                />
                            </FormControl>
                            <FormControl>
                                <FormLabel fontSize="sm" color="gray.700">
                                    Discharge Date *
                                </FormLabel>
                                <Input
                                    type="date"
                                    borderColor="gray.300"
                                    _focus={{
                                        borderColor: "medical.500",
                                        boxShadow: "0 0 0 1px #0ea5e9"
                                    }}
                                />
                            </FormControl>
                            <FormControl>
                                <FormLabel fontSize="sm" color="gray.700">
                                    Length of Stay
                                </FormLabel>
                                <Input
                                    placeholder="5 days"
                                    bg="gray.100"
                                    isReadOnly
                                />
                            </FormControl>
                            <FormControl>
                                <FormLabel fontSize="sm" color="gray.700">
                                    Discharge Time
                                </FormLabel>
                                <Input
                                    type="time"
                                    borderColor="gray.300"
                                    _focus={{
                                        borderColor: "medical.500",
                                        boxShadow: "0 0 0 1px #0ea5e9"
                                    }}
                                />
                            </FormControl>
                        </SimpleGrid>
                    </CardBody>
                </Card >

                {/* Medical Information Accordion */}
                < Card
                    bg="white"
                    boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                    borderRadius="xl"
                >
                    <CardHeader pb={2}>
                        <HStack>
                            <MdMedicalServices color="#0ea5e9" />
                            <Heading size="md" color="gray.800">
                                Medical Information
                            </Heading>
                        </HStack>
                    </CardHeader>

                    <CardBody pt={2}>
                        <Accordion allowMultiple defaultIndex={[0, 1]}>
                            {/* Primary & Secondary Diagnoses */}
                            <AccordionItem border="none">
                                <AccordionButton px={0} py={3}>
                                    <Box flex="1" textAlign="left">
                                        <Text fontWeight="600" color="gray.700">
                                            Diagnoses & Conditions
                                        </Text>
                                    </Box>
                                    <AccordionIcon color="medical.500" />
                                </AccordionButton>
                                <AccordionPanel px={0} pb={4}>
                                    <VStack spacing={4} align="stretch">
                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">
                                                Primary Diagnosis *
                                            </FormLabel>
                                            <Textarea
                                                placeholder="Enter primary diagnosis with ICD codes..."
                                                rows={2}
                                                borderColor="gray.300"
                                                _focus={{
                                                    borderColor: "medical.500",
                                                    boxShadow: "0 0 0 1px #0ea5e9"
                                                }}
                                            />
                                        </FormControl>
                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">
                                                Secondary Diagnoses
                                            </FormLabel>
                                            <Textarea
                                                placeholder="Enter secondary diagnoses, co-morbidities..."
                                                rows={3}
                                                borderColor="gray.300"
                                                _focus={{
                                                    borderColor: "medical.500",
                                                    boxShadow: "0 0 0 1px #0ea5e9"
                                                }}
                                            />
                                        </FormControl>
                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">
                                                Admission Reason
                                            </FormLabel>
                                            <Textarea
                                                placeholder="Reason for hospital admission..."
                                                rows={2}
                                                borderColor="gray.300"
                                                _focus={{
                                                    borderColor: "medical.500",
                                                    boxShadow: "0 0 0 1px #0ea5e9"
                                                }}
                                            />
                                        </FormControl>
                                    </VStack>
                                </AccordionPanel>
                            </AccordionItem>

                            {/* Treatment & Procedures */}
                            <AccordionItem border="none">
                                <AccordionButton px={0} py={3}>
                                    <Box flex="1" textAlign="left">
                                        <Text fontWeight="600" color="gray.700">
                                            Treatment Summary & Procedures
                                        </Text>
                                    </Box>
                                    <AccordionIcon color="medical.500" />
                                </AccordionButton>
                                <AccordionPanel px={0} pb={4}>
                                    <VStack spacing={4} align="stretch">
                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">
                                                Treatment Summary *
                                            </FormLabel>
                                            <Textarea
                                                placeholder="Comprehensive treatment summary, medications administered, therapeutic interventions..."
                                                rows={4}
                                                borderColor="gray.300"
                                                _focus={{
                                                    borderColor: "medical.500",
                                                    boxShadow: "0 0 0 1px #0ea5e9"
                                                }}
                                            />
                                        </FormControl>
                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">
                                                Procedures Performed
                                            </FormLabel>
                                            <Textarea
                                                placeholder="List all procedures, surgeries, diagnostic tests with dates and outcomes..."
                                                rows={3}
                                                borderColor="gray.300"
                                                _focus={{
                                                    borderColor: "medical.500",
                                                    boxShadow: "0 0 0 1px #0ea5e9"
                                                }}
                                            />
                                        </FormControl>
                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">
                                                Significant Events
                                            </FormLabel>
                                            <Textarea
                                                placeholder="Notable events during hospitalization, complications, changes in condition..."
                                                rows={2}
                                                borderColor="gray.300"
                                                _focus={{
                                                    borderColor: "medical.500",
                                                    boxShadow: "0 0 0 1px #0ea5e9"
                                                }}
                                            />
                                        </FormControl>
                                    </VStack>
                                </AccordionPanel>
                            </AccordionItem>

                            {/* Discharge Condition & Outcome */}
                            <AccordionItem border="none">
                                <AccordionButton px={0} py={3}>
                                    <Box flex="1" textAlign="left">
                                        <Text fontWeight="600" color="gray.700">
                                            Discharge Condition & Outcome
                                        </Text>
                                    </Box>
                                    <AccordionIcon color="medical.500" />
                                </AccordionButton>
                                <AccordionPanel px={0} pb={4}>
                                    <VStack spacing={4} align="stretch">
                                        <HStack spacing={4}>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color="gray.700">
                                                    Discharge Condition *
                                                </FormLabel>
                                                <Select
                                                    placeholder="Select condition"
                                                    borderColor="gray.300"
                                                    _focus={{
                                                        borderColor: "medical.500",
                                                        boxShadow: "0 0 0 1px #0ea5e9"
                                                    }}
                                                >
                                                    <option value="improved">Improved</option>
                                                    <option value="stable">Stable</option>
                                                    <option value="unchanged">Unchanged</option>
                                                    <option value="worse">Worse</option>
                                                    <option value="expired">Expired</option>
                                                </Select>
                                            </FormControl>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color="gray.700">
                                                    Discharge Disposition
                                                </FormLabel>
                                                <Select
                                                    placeholder="Select disposition"
                                                    borderColor="gray.300"
                                                    _focus={{
                                                        borderColor: "medical.500",
                                                        boxShadow: "0 0 0 1px #0ea5e9"
                                                    }}
                                                >
                                                    <option value="home">Home</option>
                                                    <option value="home-care">Home with Home Care</option>
                                                    <option value="nursing-home">Nursing Home</option>
                                                    <option value="rehab">Rehabilitation Center</option>
                                                    <option value="transfer">Transfer to Another Hospital</option>
                                                    <option value="other">Other</option>
                                                </Select>
                                            </FormControl>
                                        </HStack>

                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">
                                                Clinical Outcome *
                                            </FormLabel>
                                            <Textarea
                                                placeholder="Describe patient's clinical outcome, functional status, and response to treatment at discharge..."
                                                rows={3}
                                                borderColor="gray.300"
                                                _focus={{
                                                    borderColor: "medical.500",
                                                    boxShadow: "0 0 0 1px #0ea5e9"
                                                }}
                                            />
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">
                                                Vital Signs at Discharge
                                            </FormLabel>
                                            <SimpleGrid columns={4} spacing={3}>
                                                <Input placeholder="BP: 120/80" size="sm" />
                                                <Input placeholder="HR: 72" size="sm" />
                                                <Input placeholder="Temp: 98.6°F" size="sm" />
                                                <Input placeholder="O2 Sat: 98%" size="sm" />
                                            </SimpleGrid>
                                        </FormControl>
                                    </VStack>
                                </AccordionPanel>
                            </AccordionItem>
                        </Accordion>
                    </CardBody>
                </Card >

                {/* Discharge Medications */}
                < Card
                    bg="white"
                    boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                    borderRadius="xl"
                >
                    <CardHeader pb={2}>
                        <HStack justify="space-between">
                            <HStack>
                                <MdLocalPharmacy color="#0ea5e9" />
                                <Heading size="md" color="gray.800">
                                    Discharge Medications
                                </Heading>
                            </HStack>
                            <Tooltip label="Add Medication">
                                <IconButton
                                    icon={<MdAdd />}
                                    size="sm"
                                    variant="ghost"
                                    colorScheme="medical"
                                />
                            </Tooltip>
                        </HStack>
                    </CardHeader>

                    <CardBody pt={2}>
                        <VStack spacing={4} align="stretch">
                            <FormControl>
                                <FormLabel fontSize="sm" color="gray.700">
                                    Discharge Medications & Instructions
                                </FormLabel>
                                <Textarea
                                    placeholder="List all discharge medications with dosage, frequency, duration, and special instructions..."
                                    rows={5}
                                    borderColor="gray.300"
                                    _focus={{
                                        borderColor: "medical.500",
                                        boxShadow: "0 0 0 1px #0ea5e9"
                                    }}
                                />
                            </FormControl>

                            <Alert status="info" borderRadius="md" bg="medical.50" borderColor="medical.200">
                                <AlertIcon color="medical.500" />
                                <Box>
                                    <AlertTitle fontSize="sm" color="medical.700">
                                        Medication Reconciliation
                                    </AlertTitle>
                                    <AlertDescription fontSize="sm" color="gray.600">
                                        Ensure all medications are reconciled with admission medications and documented changes.
                                    </AlertDescription>
                                </Box>
                            </Alert>
                        </VStack>
                    </CardBody>
                </Card >

                {/* Follow-up & Instructions */}
                < Card
                    bg="white"
                    boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                    borderRadius="xl"
                >
                    <CardHeader pb={2}>
                        <HStack>
                            <MdEventNote color="#0ea5e9" />
                            <Heading size="md" color="gray.800">
                                Follow-up Care & Instructions
                            </Heading>
                        </HStack>
                    </CardHeader>

                    <CardBody pt={2}>
                        <VStack spacing={4} align="stretch">
                            <FormControl>
                                <FormLabel fontSize="sm" color="gray.700">
                                    Follow-up Appointments *
                                </FormLabel>
                                <Textarea
                                    placeholder="Scheduled follow-up appointments, specialist referrals, recommended timeline..."
                                    rows={3}
                                    borderColor="gray.300"
                                    _focus={{
                                        borderColor: "medical.500",
                                        boxShadow: "0 0 0 1px #0ea5e9"
                                    }}
                                />
                            </FormControl>

                            <FormControl>
                                <FormLabel fontSize="sm" color="gray.700">
                                    Home Care Instructions
                                </FormLabel>
                                <Textarea
                                    placeholder="Detailed home care instructions, activity restrictions, wound care, diet modifications..."
                                    rows={4}
                                    borderColor="gray.300"
                                    _focus={{
                                        borderColor: "medical.500",
                                        boxShadow: "0 0 0 1px #0ea5e9"
                                    }}
                                />
                            </FormControl>

                            <FormControl>
                                <FormLabel fontSize="sm" color="gray.700">
                                    Warning Signs & When to Seek Care
                                </FormLabel>
                                <Textarea
                                    placeholder="List warning signs that require immediate medical attention..."
                                    rows={3}
                                    borderColor="gray.300"
                                    _focus={{
                                        borderColor: "medical.500",
                                        boxShadow: "0 0 0 1px #0ea5e9"
                                    }}
                                />
                            </FormControl>

                            <HStack spacing={4}>
                                <FormControl>
                                    <FormLabel fontSize="sm" color="gray.700">
                                        Diet Restrictions
                                    </FormLabel>
                                    <Select
                                        placeholder="Select diet type"
                                        borderColor="gray.300"
                                        _focus={{
                                            borderColor: "medical.500",
                                            boxShadow: "0 0 0 1px #0ea5e9"
                                        }}
                                    >
                                        <option value="regular">Regular Diet</option>
                                        <option value="diabetic">Diabetic Diet</option>
                                        <option value="cardiac">Cardiac Diet</option>
                                        <option value="renal">Renal Diet</option>
                                        <option value="soft">Soft Diet</option>
                                        <option value="other">Other</option>
                                    </Select>
                                </FormControl>
                                <FormControl>
                                    <FormLabel fontSize="sm" color="gray.700">
                                        Activity Level
                                    </FormLabel>
                                    <Select
                                        placeholder="Select activity level"
                                        borderColor="gray.300"
                                        _focus={{
                                            borderColor: "medical.500",
                                            boxShadow: "0 0 0 1px #0ea5e9"
                                        }}
                                    >
                                        <option value="no-restriction">No Restrictions</option>
                                        <option value="light-activity">Light Activity</option>
                                        <option value="limited">Limited Activity</option>
                                        <option value="bed-rest">Bed Rest</option>
                                        <option value="physical-therapy">Physical Therapy</option>
                                    </Select>
                                </FormControl>
                            </HStack>
                        </VStack>
                    </CardBody>
                </Card >

                {/* Provider Information */}
                <Card
                    bg="white"
                    boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                    borderRadius="xl"
                >
                    <CardBody>
                        <VStack spacing={4} align="stretch">
                            <HStack>
                                <MdAssignmentTurnedIn color="#0ea5e9" />
                                <Text fontWeight="600" color="medical.700">
                                    Attending Physician Information
                                </Text>
                            </HStack>

                            <HStack spacing={4}>
                                <FormControl>
                                    <FormLabel fontSize="sm" color="gray.700">
                                        Attending Physician *
                                    </FormLabel>
                                    <Input
                                        placeholder="Dr. Full Name"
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
                                        Medical License #
                                    </FormLabel>
                                    <Input
                                        placeholder="License number"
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
                                        Date & Time
                                    </FormLabel>
                                    <Input
                                        type="datetime-local"
                                        bg="white"
                                        borderColor="gray.300"
                                        _focus={{
                                            borderColor: "medical.500",
                                            boxShadow: "0 0 0 1px #0ea5e9"
                                        }}
                                    />
                                </FormControl>
                            </HStack>
                        </VStack>
                    </CardBody>
                </Card>

                {/* Action Buttons */}
                <Card
                    bg="white"
                    boxShadow="0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"
                    borderRadius="xl"
                >
                    <CardBody>
                        <HStack justify="space-between">
                            <HStack>
                                <Text fontSize="xs" color="gray.500">
                                    * Required fields
                                </Text>
                                <Tooltip label="Save as draft">
                                    <IconButton
                                        icon={<MdSave />}
                                        size="sm"
                                        variant="ghost"
                                        colorScheme="medical"
                                    />
                                </Tooltip>
                                <Tooltip label="Preview summary">
                                    <IconButton
                                        icon={<MdPreview />}
                                        size="sm"
                                        variant="ghost"
                                        colorScheme="medical"
                                    />
                                </Tooltip>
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
                                    leftIcon={<MdAssignmentTurnedIn />}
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
                                    Generate Summary
                                </Button>
                            </HStack>
                        </HStack>
                    </CardBody>
                </Card>

            </Box >
        </>
    );
}
