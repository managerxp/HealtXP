// components/DateSelection.jsx
import React, { useState } from "react";
import {
  Box,
  VStack,
  HStack,
  Text,
  Button,
  Badge,
  IconButton,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { CalendarIcon, DeleteIcon } from "@chakra-ui/icons";
import { DayPicker } from "react-day-picker";
import "react-day-picker/dist/style.css";
import { format } from "date-fns";
import "./daypicker.css";

const DateSelection = ({ selectedDates, onDatesChange }) => {
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  const handleDateSelect = (dates) => {
    if (dates) {
      // Remove duplicates
      const uniqueDates = Array.from(
        new Set(dates.map((date) => date.toDateString())),
      ).map((dateString) => new Date(dateString));

      onDatesChange(uniqueDates);
    }
  };

  const removeDate = (dateToRemove) => {
    const newDates = selectedDates.filter(
      (date) => date.toDateString() !== dateToRemove.toDateString(),
    );
    onDatesChange(newDates);
  };

  const clearAllDates = () => {
    onDatesChange([]);
  };

  const formatDate = (date) => {
    return format(date, "MMM dd, yyyy");
  };

  return (
    <Box>
      <VStack spacing={4} align="stretch">
        <HStack justify="space-between">
          <Text fontWeight="medium">Select Dates</Text>
          <Badge colorScheme="blue">
            {selectedDates.length} dates selected
          </Badge>
        </HStack>

        <HStack>
          <Button
            leftIcon={<CalendarIcon />}
            colorScheme="blue"
            variant="outline"
            size="sm"
            onClick={() => setIsCalendarOpen(!isCalendarOpen)}
          >
            {isCalendarOpen ? "Hide Calendar" : "Choose Dates"}
          </Button>
          {selectedDates.length > 0 && (
            <Button
              leftIcon={<DeleteIcon />}
              variant="ghost"
              colorScheme="red"
              size="sm"
              onClick={clearAllDates}
            >
              Clear All
            </Button>
          )}
        </HStack>

        {isCalendarOpen && (
          <Box
            borderWidth={1}
            borderRadius="lg"
            p={4}
            bg="white"
            zIndex={10}
            position="relative"
          >
            <DayPicker
              mode="multiple"
              selected={selectedDates}
              onSelect={handleDateSelect}
              disabled={{ before: new Date() }}
              showOutsideDays
              className="custom-daypicker"
            />
          </Box>
        )}

        {/* Selected Dates Preview */}
        {selectedDates.length > 0 && (
          <Box
            borderWidth={1}
            borderRadius="lg"
            p={4}
            maxH="150px"
            overflowY="auto"
          >
            <Text fontSize="sm" fontWeight="medium" mb={2}>
              Selected Dates:
            </Text>
            <Wrap spacing={2}>
              {selectedDates.map((date, index) => (
                <WrapItem key={index}>
                  <Badge
                    colorScheme="purple"
                    px={3}
                    py={1}
                    borderRadius="full"
                    display="flex"
                    alignItems="center"
                    gap={2}
                  >
                    {formatDate(date)}
                    <IconButton
                      aria-label="Remove date"
                      icon={<DeleteIcon boxSize={2} />}
                      size="xs"
                      variant="ghost"
                      colorScheme="purple"
                      onClick={() => removeDate(date)}
                    />
                  </Badge>
                </WrapItem>
              ))}
            </Wrap>
          </Box>
        )}
      </VStack>
    </Box>
  );
};

export default DateSelection;
