// components/TimeSlot.jsx
import { useState } from "react";
import {
  Box,
  VStack,
  HStack,
  Text,
  Input,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  FormControl,
  FormLabel,
  Grid,
  IconButton,
  Badge,
  Button,
  Flex,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import { DeleteIcon } from "@chakra-ui/icons";
import WorkLocationModal from "../../../components/WorkLocationModal/WorkLocationModal";

const TimeSlot = ({
  slot,
  slotIndex,
  isOnlySlot,
  onUpdate,
  onRemove,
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
  const calculateSlotsCount = () => {
    const [fromHour, fromMinute] = slot.fromTime.split(":").map(Number);
    const [toHour, toMinute] = slot.toTime.split(":").map(Number);

    const fromTotalMinutes = fromHour * 60 + fromMinute;
    const toTotalMinutes = toHour * 60 + toMinute;

    if (toTotalMinutes <= fromTotalMinutes) return 0;

    const totalDuration = toTotalMinutes - fromTotalMinutes;
    return Math.floor(totalDuration / slot.slotDuration);
  };

  const getSlotTimes = () => {
    const slots = [];
    const [fromHour, fromMinute] = slot.fromTime.split(":").map(Number);

    let currentHour = fromHour;
    let currentMinute = fromMinute;
    const slotCount = calculateSlotsCount();

    for (let i = 0; i < Math.min(slotCount, 5); i++) {
      const slotStart = `${currentHour.toString().padStart(2, "0")}:${currentMinute.toString().padStart(2, "0")}`;

      currentMinute += slot.slotDuration;
      currentHour += Math.floor(currentMinute / 60);
      currentMinute %= 60;

      slots.push(slotStart);
    }

    return slots;
  };

  const slotCount = calculateSlotsCount();
  const sampleSlots = getSlotTimes();

  return (
    <Box
      p={4}
      borderWidth={1}
      borderRadius="md"
      borderColor="gray.100"
      bg="gray.50"
      position="relative"
    >
      {!isOnlySlot && (
        <IconButton
          aria-label="Remove time slot"
          icon={<DeleteIcon />}
          size="sm"
          colorScheme="red"
          variant="ghost"
          position="absolute"
          top={2.5}
          right={1}
          onClick={onRemove}
        />
      )}

      <VStack spacing={4} align="stretch">
        <HStack justify="space-between">
          <Text fontSize="sm" fontWeight="medium" color="gray.600">
            Time Slot {slotIndex + 1}
          </Text>
          <Badge colorScheme={slotCount > 0 ? "green" : "red"} mr={4}>
            {slotCount} slots per day
          </Badge>
        </HStack>

        <Grid templateColumns="repeat(3, 1fr)" gap={4}>
          <FormControl>
            <FormLabel fontSize="sm">From Time</FormLabel>
            <Input
              type="time"
              value={slot.fromTime}
              onChange={(e) => onUpdate({ fromTime: e.target.value })}
              size="sm"
              bg="white"
            />
          </FormControl>

          <FormControl>
            <FormLabel fontSize="sm">To Time</FormLabel>
            <Input
              type="time"
              value={slot.toTime}
              onChange={(e) => onUpdate({ toTime: e.target.value })}
              size="sm"
              bg="white"
            />
          </FormControl>

          <FormControl>
            <FormLabel fontSize="sm">Slot Duration (min)</FormLabel>
            <NumberInput
              value={slot.slotDuration}
              onChange={(_, value) => onUpdate({ slotDuration: value })}
              min={5}
              max={120}
              step={1}
              size="sm"
              bg="white"
            >
              <NumberInputField />
              <NumberInputStepper>
                <NumberIncrementStepper />
                <NumberDecrementStepper />
              </NumberInputStepper>
            </NumberInput>
          </FormControl>
        </Grid>

        {/* Quick duration buttons */}
        <HStack spacing={2}>
          {[15, 30, 45, 60].map((duration) => (
            <Button
              key={duration}
              size="xs"
              variant={slot.slotDuration === duration ? "solid" : "outline"}
              colorScheme="blue"
              onClick={() => onUpdate({ slotDuration: duration })}
            >
              {duration} min
            </Button>
          ))}
        </HStack>

        {/* Sample slots preview */}
        {slotCount > 0 && sampleSlots.length > 0 && (
          <Box>
            <Text fontSize="sm" color="gray.500" mb={1}>
              Sample slots:
            </Text>
            <HStack spacing={2}>
              {sampleSlots.map((time, idx) => (
                <Badge
                  key={idx}
                  colorScheme="teal"
                  variant="subtle"
                  px={2}
                  py={1}
                >
                  {time}
                </Badge>
              ))}
              {slotCount > 5 && (
                <Badge colorScheme="gray">+{slotCount - 5} more</Badge>
              )}
            </HStack>
          </Box>
        )}

        {/* modal for work location */}
        <WorkLocationModal
          isOpen={isWorkLocationModalOpen}
          onClose={() => setIsWorkLocationModalOpen(false)}
          onLocationSelect={handleLocationSelect}
          onPrevLocationSelect={handlePrevLocationSelect}
          isLoading={isAssigning}
          selectedLocationId={selectedPrevLocationId}
          setSelectedPrevLocationId={setSelectedPrevLocationId}
        />

        {/* work location preview */}
        <Flex direction="column" gap={4} mb={4} flexWrap="wrap">
          <Button
            onClick={() => setIsWorkLocationModalOpen(true)}
            colorScheme="blue"
          >
            Add Work Location
          </Button>

          {/* Selected work Location Preview */}
          {selectedLocation || selectedPrevLocationId ? (
            <Alert status="info" borderRadius="md">
              <AlertIcon />
              <Box>
                <Text fontWeight="medium">Selected Location:</Text>
                <Text fontSize="sm" mt={1}>
                  {selectedLocation?.selectedLocationText ||
                    selectedPrevLocationId?.location_text}
                </Text>
                <Badge colorScheme="blue" mt={1}>
                  {/* todo */}
                  {selectedLocation?.location_type ||
                  selectedPrevLocationId.location_type === "ward"
                    ? "Ward Level"
                    : "Room Level"}
                </Badge>
              </Box>
            </Alert>
          ) : (
            <Alert status="warning" borderRadius="md">
              <AlertIcon />
              <Box>
                <Text color="orange.600" fontSize="sm" mt={1}>
                  Select Work Location
                </Text>
              </Box>
            </Alert>
          )}
        </Flex>

        {slotCount === 0 && (
          <Text fontSize="sm" color="red.500">
            Please ensure "To Time" is after "From Time"
          </Text>
        )}
      </VStack>
    </Box>
  );
};

export default TimeSlot;
