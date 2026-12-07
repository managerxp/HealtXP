// components/SlotsGrid.jsx
import React from "react";
import {
  Box,
  SimpleGrid,
  VStack,
  Text,
  Badge,
  Button,
  HStack,
  Icon,
  Tooltip,
  useToast,
} from "@chakra-ui/react";
import { FaClock, FaUser, FaCheckCircle, FaTimesCircle } from "react-icons/fa";

const SlotsGrid = ({
  slots,
  emptyMessage = "No slots available for this shift",
}) => {
  const toast = useToast();

  const handleBookSlot = (slot) => {
    // Implement booking logic here
    toast({
      title: "Slot Selected",
      description: `Slot at ${slot.slot_start_time} selected for booking`,
      status: "info",
      duration: 3000,
    });
  };

  if (!slots || slots.length === 0) {
    return (
      <Box
        p={8}
        textAlign="center"
        bg="gray.50"
        borderRadius="lg"
        borderWidth={1}
        borderStyle="dashed"
      >
        <Icon as={FaClock} boxSize={8} color="gray.400" mb={2} />
        <Text color="gray.500">{emptyMessage}</Text>
      </Box>
    );
  }

  return (
    <VStack align="stretch" spacing={4}>
      <HStack justify="space-between">
        <Text fontSize="sm" color="gray.600">
          {slots.length} slots available
        </Text>
        <Badge colorScheme="blue">{slots.length} total</Badge>
      </HStack>

      <SimpleGrid columns={{ base: 2, md: 3, lg: 4, xl: 5 }} spacing={3}>
        {slots.map((slot) => (
          <SlotCard
            key={slot.slot_id}
            slot={slot}
            onBook={() => handleBookSlot(slot)}
          />
        ))}
      </SimpleGrid>
    </VStack>
  );
};

const SlotCard = ({ slot, onBook }) => {
  const isAvailable = slot.status === "Available";

  return (
    // <Tooltip
    //   label={
    //     isAvailable ? "Click to book this slot" : "This slot is already booked"
    //   }
    //   placement="top"
    // >
      <Box
        p={3}
        borderWidth={1}
        borderRadius="lg"
        bg={isAvailable ? "white" : "gray.50"}
        borderColor={isAvailable ? "green.200" : "orange.200"}
        _hover={isAvailable ? { borderColor: "green.500", shadow: "sm" } : {}}
        cursor={isAvailable ? "pointer" : "not-allowed"}
        // onClick={isAvailable ? onBook : undefined}
        position="relative"
        transition="all 0.2s"
      >
        <VStack spacing={2} align="stretch">
          <HStack justify="space-between">
            <Text fontWeight="bold" fontSize="md">
              {slot.slot_start_time}
            </Text>
            <Badge
              colorScheme={isAvailable ? "green" : "orange"}
              variant="subtle"
              fontSize="xs"
            >
              {slot.slot_end_time}
            </Badge>
          </HStack>

          <HStack justify="space-between" align="center">
            <HStack spacing={1}>
              <Icon
                as={isAvailable ? FaCheckCircle : FaTimesCircle}
                color={isAvailable ? "green.500" : "orange.500"}
                boxSize={3}
              />
              <Text
                fontSize="xs"
                color={isAvailable ? "green.600" : "orange.600"}
              >
                {slot.status}
              </Text>
            </HStack>

            {/* {isAvailable && (
              <Button
                size="xs"
                colorScheme="green"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onBook();
                }}
              >
                Book
              </Button>
            )} */}
          </HStack>
        </VStack>
      </Box>
    // </Tooltip>
  );
};

export default SlotsGrid;
