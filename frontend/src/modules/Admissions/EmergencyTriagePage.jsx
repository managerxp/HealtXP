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
    Textarea,
    Card,
    CardBody,
} from "@chakra-ui/react";

export default function EmergencyTriagePage() {
    return (
        <Box p={6}>
            <Heading size="lg" mb={6} color="medical.700">
                Emergency Triage
            </Heading>

            <Card maxW="800px" mx="auto">
                <CardBody>
                    <VStack spacing={4} align="stretch">
                        {/* Patient ID */}
                        <FormControl>
                            <FormLabel>Patient ID</FormLabel>
                            <Input placeholder="Enter patient ID" />
                        </FormControl>

                        {/* Arrival Mode & Time */}
                        <HStack spacing={4}>
                            <FormControl>
                                <FormLabel>Arrival Mode</FormLabel>
                                <Select placeholder="Select mode">
                                    <option>Ambulance</option>
                                    <option>Walk-in</option>
                                    <option>Referred</option>
                                </Select>
                            </FormControl>
                            <FormControl>
                                <FormLabel>Arrival Time</FormLabel>
                                <Input type="datetime-local" />
                            </FormControl>
                        </HStack>

                        {/* Severity */}
                        <FormControl>
                            <FormLabel>Severity Level</FormLabel>
                            <Select placeholder="Select severity">
                                <option value="critical">Critical</option>
                                <option value="high">High</option>
                                <option value="moderate">Moderate</option>
                                <option value="low">Low</option>
                            </Select>
                        </FormControl>

                        {/* Vital Signs */}
                        <HStack spacing={4}>
                            <FormControl>
                                <FormLabel>Heart Rate (bpm)</FormLabel>
                                <Input placeholder="e.g. 85" />
                            </FormControl>
                            <FormControl>
                                <FormLabel>Blood Pressure (mmHg)</FormLabel>
                                <Input placeholder="120/80" />
                            </FormControl>
                        </HStack>
                        <HStack spacing={4}>
                            <FormControl>
                                <FormLabel>Respiratory Rate (/min)</FormLabel>
                                <Input placeholder="e.g. 18" />
                            </FormControl>
                            <FormControl>
                                <FormLabel>Temperature (°C)</FormLabel>
                                <Input placeholder="e.g. 37.0" />
                            </FormControl>
                        </HStack>
                        <HStack spacing={4}>
                            <FormControl>
                                <FormLabel>Oxygen Saturation (%)</FormLabel>
                                <Input placeholder="e.g. 98" />
                            </FormControl>
                        </HStack>

                        {/* Symptoms */}
                        <FormControl>
                            <FormLabel>Symptoms / Chief Complaint</FormLabel>
                            <Textarea placeholder="Enter symptoms or complaint" />
                        </FormControl>

                        {/* Notes */}
                        <FormControl>
                            <FormLabel>Notes</FormLabel>
                            <Textarea placeholder="Additional observations..." />
                        </FormControl>

                        {/* Buttons */}
                        <HStack justify="flex-end" pt={4}>
                            <Button variant="ghost">Cancel</Button>
                            <Button variant="solid">Save Triage</Button>
                        </HStack>
                    </VStack>
                </CardBody>
            </Card>
        </Box>
    );
}
