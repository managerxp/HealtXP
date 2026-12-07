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
import { MdAssignmentTurnedIn } from "react-icons/md";

export default function AdmissionOrderPage() {
    return (
        <Box p={6}>
            <HStack spacing={3} mb={6}>
                <MdAssignmentTurnedIn size="28" color="#0ea5e9" />
                <Heading size="lg" color="medical.700">
                    Admission Order
                </Heading>
            </HStack>

            <Card maxW="800px" mx="auto">
                <CardBody>
                    <VStack spacing={4} align="stretch">
                        {/* Patient ID */}
                        <FormControl>
                            <FormLabel>Patient ID</FormLabel>
                            <Input placeholder="Enter patient ID" />
                        </FormControl>

                        {/* Admission Date & Unit */}
                        <HStack spacing={4}>
                            <FormControl>
                                <FormLabel>Admission Date</FormLabel>
                                <Input type="date" />
                            </FormControl>
                            <FormControl>
                                <FormLabel>Unit / Ward</FormLabel>
                                <Select placeholder="Select unit">
                                    <option>General Medicine</option>
                                    <option>Surgery</option>
                                    <option>Pediatrics</option>
                                    <option>ICU</option>
                                </Select>
                            </FormControl>
                        </HStack>

                        {/* Reason for Admission */}
                        <FormControl>
                            <FormLabel>Reason for Admission</FormLabel>
                            <Textarea placeholder="Enter reason" />
                        </FormControl>

                        {/* Attending Doctor */}
                        <FormControl>
                            <FormLabel>Attending Doctor</FormLabel>
                            <Input placeholder="Dr. Name" />
                        </FormControl>

                        {/* Notes */}
                        <FormControl>
                            <FormLabel>Notes</FormLabel>
                            <Textarea placeholder="Any additional instructions..." />
                        </FormControl>

                        {/* Buttons */}
                        <HStack justify="flex-end" pt={4}>
                            <Button variant="ghost">Cancel</Button>
                            <Button variant="solid">Submit Admission</Button>
                        </HStack>
                    </VStack>
                </CardBody>
            </Card>
        </Box>
    );
}
