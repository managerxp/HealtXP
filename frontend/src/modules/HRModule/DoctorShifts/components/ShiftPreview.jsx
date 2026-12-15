// components/ShiftPreview.jsx
import React from "react";
import {
  Box,
  VStack,
  HStack,
  Heading,
  Text,
  Badge,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Card,
  CardBody,
  SimpleGrid,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
} from "@chakra-ui/react";
import { format } from "date-fns";

const ShiftPreview = ({ employees, dateGroups }) => {
  const calculateTotalShifts = () => {
    let total = 0;
    dateGroups.forEach((group) => {
      total += group.dates.length * group.timeSlots.length * employees.length;
    });
    return total;
  };

  const calculateSlotsPerTimeSlot = (timeSlot) => {
    const [fromHour, fromMinute] = timeSlot.fromTime.split(":").map(Number);
    const [toHour, toMinute] = timeSlot.toTime.split(":").map(Number);

    const fromTotalMinutes = fromHour * 60 + fromMinute;
    const toTotalMinutes = toHour * 60 + toMinute;

    if (toTotalMinutes <= fromTotalMinutes) return 0;

    const totalDuration = toTotalMinutes - fromTotalMinutes;
    return Math.floor(totalDuration / timeSlot.slotDuration);
  };

  const totalShifts = calculateTotalShifts();

  if (totalShifts === 0) {
    return null;
  }

  return (
    <Box mt={8}>
      <VStack spacing={6} align="stretch">
        <Heading size="md">Preview</Heading>

        {/* <Alert status="info" borderRadius="lg">
          <AlertIcon />
          <Box flex="1">
            <AlertTitle>Ready to Create Shifts</AlertTitle>
            <AlertDescription display="block">
              <Text>
                {totalShifts} shifts will be created for {employees.length}{" "}
                employees
              </Text>
              <Text fontSize="sm" mt={1}>
                {dateGroups.reduce((acc, group) => acc + group.dates.length, 0)}{" "}
                dates ×{" "}
                {dateGroups.reduce(
                  (acc, group) => acc + group.timeSlots.length,
                  0,
                )}{" "}
                time slots × {employees.length} employees
              </Text>
            </AlertDescription>
          </Box>
          <Badge colorScheme="green" fontSize="lg" px={3} py={1}>
            {totalShifts} total
          </Badge>
        </Alert> */}

        <Accordion allowMultiple defaultIndex={[0]}>
          {dateGroups.map(
            (group, groupIndex) =>
              group.dates.length > 0 && (
                <AccordionItem key={group.id}>
                  <h3>
                    <AccordionButton>
                      <Box flex="1" textAlign="left">
                        <HStack spacing={4}>
                          {/* <Text fontWeight="bold">
                            Date Group {groupIndex + 1}
                          </Text> */}
                          <Badge colorScheme="blue">
                            {group.dates.length} dates
                          </Badge>
                          <Badge colorScheme="teal">
                            {group.timeSlots.length} time slots
                          </Badge>
                        </HStack>
                      </Box>
                      <AccordionIcon />
                    </AccordionButton>
                  </h3>
                  <AccordionPanel pb={4}>
                    <VStack align="stretch" spacing={4}>
                      {/* Dates */}
                      <Box>
                        <Text fontWeight="medium" mb={2}>
                          Dates:
                        </Text>
                        <HStack spacing={2} flexWrap="wrap">
                          {group.dates.map((date, idx) => (
                            <Badge
                              key={idx}
                              colorScheme="purple"
                              variant="outline"
                              px={2}
                              py={1}
                            >
                              {format(date, "MMM dd, yyyy")}
                            </Badge>
                          ))}
                        </HStack>
                      </Box>

                      {/* Time Slots */}
                      <Box>
                        <Text fontWeight="medium" mb={2}>
                          Time Slots:
                        </Text>
                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                          {group.timeSlots.map((slot, slotIdx) => {
                            const slotsPerDay = calculateSlotsPerTimeSlot(slot);
                            return (
                              <Card key={slot.id} variant="outline" size="sm">
                                <CardBody>
                                  <VStack align="stretch" spacing={2}>
                                    <HStack justify="space-between">
                                      <Text fontWeight="medium">
                                        Slot {slotIdx + 1}
                                      </Text>
                                      <Badge colorScheme="green">
                                        {slotsPerDay} slots/day
                                      </Badge>
                                    </HStack>
                                    <Text fontSize="sm">
                                      {slot.fromTime} - {slot.toTime}
                                    </Text>
                                    <Text fontSize="sm" color="gray.600">
                                      Duration: {slot.slotDuration} min
                                    </Text>
                                    <Text
                                      fontSize="sm"
                                      fontWeight="medium"
                                      color="blue.600"
                                    >
                                      Total:{" "}
                                      {slotsPerDay *
                                        group.dates.length *
                                        employees.length}{" "}
                                      shifts
                                    </Text>
                                  </VStack>
                                </CardBody>
                              </Card>
                            );
                          })}
                        </SimpleGrid>
                      </Box>
                    </VStack>
                  </AccordionPanel>
                </AccordionItem>
              ),
          )}
        </Accordion>

        {/* Summary Table */}
        {/* <Box
          borderWidth={1}
          borderRadius="lg"
          overflow="hidden"
          maxH="400px"
          overflowY="auto"
        >
          <Table size="sm" variant="simple">
            <Thead bg="gray.50" position="sticky" top={0}>
              <Tr>
                <Th>Date Group</Th>
                <Th>Dates</Th>
                <Th>Time Slot</Th>
                <Th isNumeric>Slots/Day</Th>
                <Th isNumeric>Total Shifts</Th>
              </Tr>
            </Thead>
            <Tbody>
              {dateGroups.map(
                (group, groupIndex) =>
                  group.dates.length > 0 &&
                  group.timeSlots.map((slot, slotIndex) => {
                    const slotsPerDay = calculateSlotsPerTimeSlot(slot);
                    return (
                      <Tr key={`${group.id}-${slot.id}`}>
                        <Td>
                          <Badge>Group {groupIndex + 1}</Badge>
                        </Td>
                        <Td>{group.dates.length} dates</Td>
                        <Td>
                          {slot.fromTime} - {slot.toTime}
                          <Text fontSize="sm" color="gray.500">
                            {slot.slotDuration} min slots
                          </Text>
                        </Td>
                        <Td isNumeric>{slotsPerDay}</Td>
                        <Td isNumeric>
                          <Badge colorScheme="blue">
                            {slotsPerDay *
                              group.dates.length *
                              employees.length}
                          </Badge>
                        </Td>
                      </Tr>
                    );
                  }),
              )}
            </Tbody>
          </Table>
        </Box> */}
      </VStack>
    </Box>
  );
};

export default ShiftPreview;
