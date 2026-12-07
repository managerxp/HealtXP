// components/DateGroup.jsx
import React from "react";
import {
  Box,
  VStack,
  HStack,
  Heading,
  Badge,
  IconButton,
  Text,
  Divider,
  Button,
} from "@chakra-ui/react";
import { DeleteIcon, AddIcon } from "@chakra-ui/icons";
import DateSelection from "./DateSelection";
import TimeSlot from "./TimeSlotConfig";

const DateGroup = ({
  group,
  groupIndex,
  isOnlyGroup,
  onDatesChange,
  onAddTimeSlot,
  onRemoveTimeSlot,
  onUpdateTimeSlot,
  onRemoveGroup,
  //work location props
  isWorkLocationModalOpen,
  setIsWorkLocationModalOpen,
  handleLocationSelect,
  handlePrevLocationSelect,
  isAssigning,
  selectedPrevLocationId,
  setSelectedPrevLocationId,
  selectedLocation,
}) => {
  const calculateTotalSlots = () => {
    let total = 0;
    group.timeSlots.forEach((slot) => {
      const [fromHour, fromMinute] = slot.fromTime.split(":").map(Number);
      const [toHour, toMinute] = slot.toTime.split(":").map(Number);

      const fromTotalMinutes = fromHour * 60 + fromMinute;
      const toTotalMinutes = toHour * 60 + toMinute;

      if (toTotalMinutes > fromTotalMinutes) {
        const duration = toTotalMinutes - fromTotalMinutes;
        total += Math.floor(duration / slot.slotDuration) * group.dates.length;
      }
    });
    return total;
  };

  return (
    <Box
      p={6}
      borderWidth={1}
      borderRadius="lg"
      borderColor="gray.200"
      position="relative"
      bg="white"
      shadow="sm"
    >
      {!isOnlyGroup && (
        <IconButton
          aria-label="Delete date group"
          icon={<DeleteIcon />}
          size="sm"
          colorScheme="red"
          variant="ghost"
          position="absolute"
          top={2}
          right={2}
          onClick={onRemoveGroup}
        />
      )}

      <VStack spacing={6} align="stretch">
        <HStack justify="space-between">
          <Heading size="sm">
            {/* Date Group */}
            <Badge ml={2} colorScheme="blue">
              {group.dates.length} dates
            </Badge>
            <Badge ml={2} colorScheme="green">
              {group.timeSlots.length} time slots
            </Badge>
            <Badge ml={2} colorScheme="purple">
              {calculateTotalSlots()} total slots
            </Badge>
          </Heading>
        </HStack>

        {/* Date Selection */}
        <DateSelection
          selectedDates={group.dates}
          onDatesChange={onDatesChange}
        />

        <Divider />

        {/* Time Slots */}
        <VStack spacing={4} align="stretch">
          <HStack justify="space-between">
            <Text fontWeight="medium">Time Slots</Text>
            <Button
              size="sm"
              leftIcon={<AddIcon />}
              colorScheme="teal"
              variant="outline"
              onClick={onAddTimeSlot}
            >
              Add Time Slot
            </Button>
          </HStack>

          {group.timeSlots.map((slot, slotIndex) => (
            <TimeSlot
              key={slot.id}
              slot={slot}
              slotIndex={slotIndex}
              isOnlySlot={group.timeSlots.length === 1}
              onUpdate={(updates) => onUpdateTimeSlot(slot.id, updates)}
              onRemove={() => onRemoveTimeSlot(slot.id)}
              // work location props
              isWorkLocationModalOpen={isWorkLocationModalOpen}
              setIsWorkLocationModalOpen={setIsWorkLocationModalOpen}
              handleLocationSelect={handleLocationSelect}
              handlePrevLocationSelect={handlePrevLocationSelect}
              isAssigning={isAssigning}
              selectedPrevLocationId={selectedPrevLocationId}
              setSelectedPrevLocationId={setSelectedPrevLocationId}
              selectedLocation={selectedLocation}
            />
          ))}
        </VStack>
      </VStack>
    </Box>
  );
};

export default DateGroup;
