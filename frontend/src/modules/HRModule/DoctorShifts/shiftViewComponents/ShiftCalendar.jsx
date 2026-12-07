// components/ShiftCalendar.jsx
import React from "react";
import {
  Box,
  VStack,
  HStack,
  Text,
  Badge,
  SimpleGrid,
  Card,
  CardBody,
  Flex,
} from "@chakra-ui/react";
import {
  format,
  parseISO,
  eachDayOfInterval,
  startOfMonth,
  endOfMonth,
} from "date-fns";

const ShiftCalendar = ({ shifts, onShiftSelect }) => {
  // Group shifts by date
  const shiftsByDate = shifts.reduce((acc, shift) => {
    const dateKey = format(new Date(shift.shift_date), "yyyy-MM-dd");

    if (!acc[dateKey]) {
      acc[dateKey] = [];
    }
    acc[dateKey].push(shift);
    return acc;
  }, {});

  // Get current month (you can make this dynamic with state)
  const today = new Date();

  const monthStart = startOfMonth(today);
  const monthEnd = endOfMonth(today);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

  return (
    <VStack align="stretch" spacing={4}>
      <Text fontWeight="medium" fontSize="lg">
        {format(today, "MMMM yyyy")}
      </Text>

      {/* Weekday headers */}
      <SimpleGrid columns={7} spacing={1}>
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <Box key={day} p={2} bg="gray.50" textAlign="center">
            <Text fontWeight="bold" fontSize="sm">
              {day}
            </Text>
          </Box>
        ))}
      </SimpleGrid>

      {/* Calendar days */}
      <SimpleGrid columns={7} spacing={1}>
        {daysInMonth.map((day) => {
          const dateStr = format(day, "yyyy-MM-dd");
          const dayShifts = shiftsByDate[dateStr] || [];

          const isToday =
            format(day, "yyyy-MM-dd") === format(today, "yyyy-MM-dd");

          return (
            <Card
              key={dateStr}
              variant="outline"
              bg={isToday ? "blue.50" : "white"}
              borderColor={isToday ? "blue.500" : "gray.200"}
              minH="120px"
              cursor={dayShifts.length > 0 ? "pointer" : "default"}
              onClick={() =>
                dayShifts.length > 0 && onShiftSelect(dayShifts[0])
              }
              _hover={dayShifts.length > 0 ? { borderColor: "blue.500" } : {}}
            >
              <CardBody p={2}>
                <VStack align="stretch" spacing={1}>
                  <Text
                    fontWeight={isToday ? "bold" : "normal"}
                    color={isToday ? "blue.600" : "gray.700"}
                  >
                    {format(day, "d")}
                  </Text>

                  {dayShifts.length > 0 ? (
                    <>
                      <Badge colorScheme="blue" alignSelf="flex-start">
                        {dayShifts.length} shift
                        {dayShifts.length > 1 ? "s" : ""}
                      </Badge>

                      <VStack spacing={0.5} mt={1}>
                        {dayShifts.slice(0, 2).map((shift) => (
                          <Box
                            key={shift.shift_id}
                            fontSize="xs"
                            bg="blue.100"
                            color="blue.800"
                            px={1}
                            py={0.5}
                            borderRadius="sm"
                            width="full"
                            noOfLines={1}
                          >
                            Dr. {shift.last_name} • {shift.from_time}
                          </Box>
                        ))}
                        {dayShifts.length > 2 && (
                          <Text fontSize="xs" color="gray.500">
                            +{dayShifts.length - 2} more
                          </Text>
                        )}
                      </VStack>
                    </>
                  ) : (
                    <Text fontSize="xs" color="gray.400" mt={1}>
                      No shifts
                    </Text>
                  )}
                </VStack>
              </CardBody>
            </Card>
          );
        })}
      </SimpleGrid>
    </VStack>
  );
};

export default ShiftCalendar;
