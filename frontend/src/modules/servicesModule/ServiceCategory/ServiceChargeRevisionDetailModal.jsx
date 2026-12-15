import React from "react";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Button,
  VStack,
  HStack,
  Text,
  Box,
  Divider,
  Badge,
  Icon,
  Flex,
  Grid,
  GridItem,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import {
  CalendarIcon,
  TimeIcon,
  ChevronRightIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  EditIcon,
} from "@chakra-ui/icons";
import { FaMoneyBillWave, FaUserEdit, FaHistory } from "react-icons/fa";

const ServiceChargeRevisionDetailModal = ({
  isOpen,
  onClose,
  revision = null,
}) => {
  if (!revision) return null;

  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };

  // Format time for display
  const formatTime = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  // Calculate percentage change
  const calculatePercentageChange = (oldRate, newRate) => {
    const old = parseFloat(oldRate);
    const newRateValue = parseFloat(newRate);
    const change = ((newRateValue - old) / old) * 100;
    return change.toFixed(1);
  };

  const isIncrease =
    parseFloat(revision.new_rate) > parseFloat(revision.old_rate);
  const percentageChange = calculatePercentageChange(
    revision.old_rate,
    revision.new_rate
  );
  const absoluteChange = (
    parseFloat(revision.new_rate) - parseFloat(revision.old_rate)
  ).toFixed(2);

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader bg="blue.50" borderBottomWidth="1px">
          <Flex align="center" gap={3}>
            <Icon as={FaHistory} color="blue.500" boxSize={5} />
            <Box>
              <Text fontSize="lg" fontWeight="bold">
                Price Revision Details
              </Text>
              <Text fontSize="sm" color="gray.600" mt={1}>
                Revision ID: {revision.revision_id}
              </Text>
            </Box>
          </Flex>
        </ModalHeader>
        <ModalCloseButton />

        <ModalBody py={6}>
          {/* Service Information Card */}
          <Box
            bg="blue.50"
            p={4}
            borderRadius="lg"
            mb={6}
            borderLeft="1px solid"
            borderLeftColor="blue.500"
          >
            <VStack align="stretch" spacing={2}>
              <HStack justify="space-between">
                <Box>
                  <Text fontSize="sm" color="gray.600">
                    Service
                  </Text>
                  <Text fontWeight="bold" fontSize="lg">
                    {revision.service_name}
                  </Text>
                </Box>
                <Badge
                  colorScheme="blue"
                  fontSize="md"
                  px={3}
                  py={1}
                  borderRadius="full"
                >
                  {revision.service_code}
                </Badge>
              </HStack>

              <HStack>
                <Text fontSize="sm" color="gray.600">
                  Patient Type:
                </Text>
                <Badge
                  colorScheme={
                    revision.patient_type === "OPD"
                      ? "green"
                      : revision.patient_type === "IPD"
                      ? "red"
                      : revision.patient_type === "Corporate"
                      ? "purple"
                      : revision.patient_type === "Insurance"
                      ? "orange"
                      : "teal"
                  }
                  variant="subtle"
                  px={3}
                  py={1}
                >
                  {revision.patient_type}
                </Badge>
              </HStack>

              <HStack>
                <Text fontSize="sm" color="gray.600">
                  Charge ID:
                </Text>
                <Text fontWeight="medium">{revision.charge_id}</Text>
              </HStack>
            </VStack>
          </Box>

          {/* Rate Change Visualization */}
          <Box bg="gray.50" p={6} borderRadius="lg" mb={6} textAlign="center">
            <Text fontSize="sm" color="gray.600" mb={4}>
              PRICE CHANGE SUMMARY
            </Text>

            <Flex justify="space-around" align="center" mb={6}>
              {/* Old Rate */}
              <VStack spacing={2}>
                <Text fontSize="sm" color="gray.600">
                  Previous Rate
                </Text>
                <Text
                  fontSize="2xl"
                  fontWeight="bold"
                  color="gray.500"
                  textDecoration="line-through"
                >
                  ₹{parseFloat(revision.old_rate).toFixed(2)}
                </Text>
              </VStack>

              {/* Change Icon */}
              <Box position="relative">
                <Box
                  w="60px"
                  h="60px"
                  borderRadius="full"
                  bg={isIncrease ? "green.100" : "red.100"}
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                  borderWidth="2px"
                  borderColor={isIncrease ? "green.300" : "red.300"}
                >
                  <Icon
                    as={isIncrease ? ArrowUpIcon : ArrowDownIcon}
                    boxSize={6}
                    color={isIncrease ? "green.600" : "red.600"}
                  />
                </Box>
                <Badge
                  position="absolute"
                  top="-10px"
                  right="-10px"
                  colorScheme={isIncrease ? "green" : "red"}
                  borderRadius="full"
                  px={2}
                >
                  {isIncrease ? "+" : ""}
                  {percentageChange}%
                </Badge>
              </Box>

              {/* New Rate */}
              <VStack spacing={2}>
                <Text fontSize="sm" color="gray.600">
                  New Rate
                </Text>
                <Text
                  fontSize="2xl"
                  fontWeight="bold"
                  color={isIncrease ? "green.600" : "red.600"}
                >
                  ₹{parseFloat(revision.new_rate).toFixed(2)}
                </Text>
              </VStack>
            </Flex>

            {/* Absolute Change */}
            <Box
              bg={isIncrease ? "green.50" : "red.50"}
              p={3}
              borderRadius="md"
              borderWidth="1px"
              borderColor={isIncrease ? "green.200" : "red.200"}
            >
              <Text fontSize="sm">
                <strong>Absolute Change:</strong>{" "}
                <span
                  style={{
                    color: isIncrease ? "#38A169" : "#E53E3E",
                    fontWeight: "bold",
                  }}
                >
                  {isIncrease ? "+" : "−"}₹{Math.abs(absoluteChange)}
                </span>
              </Text>
            </Box>
          </Box>

          <Divider my={6} />

          {/* Change Details */}
          <Grid templateColumns="repeat(2, 1fr)" gap={4} mb={6}>
            <GridItem>
              <Stat>
                <StatLabel fontSize="sm" color="gray.600">
                  Changed By
                </StatLabel>
                <StatNumber fontSize="lg">
                  User #{revision.changed_by}
                </StatNumber>
                <StatHelpText>
                  <HStack spacing={1}>
                    <Icon as={FaUserEdit} color="blue.500" boxSize={3} />
                    <Text fontSize="sm">Modified the rate</Text>
                  </HStack>
                </StatHelpText>
              </Stat>
            </GridItem>

            <GridItem>
              <Stat>
                <StatLabel fontSize="sm" color="gray.600">
                  Date & Time
                </StatLabel>
                <StatNumber fontSize="lg">
                  {formatDate(revision.changed_at)}
                </StatNumber>
                <StatHelpText>
                  <HStack spacing={1}>
                    <TimeIcon color="blue.500" boxSize={3} />
                    <Text fontSize="sm">{formatTime(revision.changed_at)}</Text>
                  </HStack>
                </StatHelpText>
              </Stat>
            </GridItem>
          </Grid>

          {/* Remarks Section */}
          {revision.remarks && (
            <Box
              bg="blue.50"
              p={4}
              borderRadius="lg"
              borderLeft="1px solid"
              borderLeftColor="blue.400"
            >
              <Text fontWeight="bold" mb={2} color="blue.700">
                Remarks
              </Text>
              <Text color="gray.700" fontSize="sm">
                {revision.remarks}
              </Text>
            </Box>
          )}

          {/* Additional Information */}
          <Box mt={6}>
            <Text fontSize="sm" color="gray.600" mb={3}>
              Additional Information
            </Text>
            <Box bg="gray.50" p={4} borderRadius="lg">
              <VStack align="stretch" spacing={3}>
                <HStack justify="space-between">
                  <Text fontSize="sm" color="gray.600">
                    Service ID:
                  </Text>
                  <Text fontWeight="medium">{revision.service_id}</Text>
                </HStack>
                <HStack justify="space-between">
                  <Text fontSize="sm" color="gray.600">
                    Revision ID:
                  </Text>
                  <Text fontWeight="medium">#{revision.revision_id}</Text>
                </HStack>
              </VStack>
            </Box>
          </Box>

          {/* Impact Alert */}
          <Alert status="info" borderRadius="lg" mt={6} variant="left-accent">
            <AlertIcon />
            <Box>
              <Text fontSize="sm" fontWeight="medium">
                Rate Change Impact
              </Text>
              <Text fontSize="sm">
                This {isIncrease ? "increase" : "decrease"} of ₹
                {Math.abs(absoluteChange)} will affect all future billing for
                this service.
              </Text>
            </Box>
          </Alert>
        </ModalBody>

        <ModalFooter borderTopWidth="1px">
          <Button variant="ghost" mr={3} onClick={onClose}>
            Close
          </Button>
          <Button
            colorScheme="blue"
            leftIcon={<EditIcon />}
            onClick={() => {
              // Handle edit action if needed
              console.log("Edit revision:", revision.revision_id);
            }}
          >
            View Full History
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

// Example usage with single revision:
const exampleRevision = {
  revision_id: 3,
  charge_id: 12,
  service_id: 5,
  service_code: "LAB-005",
  service_name: "Blood Test",
  patient_type: "OPD",
  old_rate: "450.00",
  new_rate: "500.00",
  changed_by: 3,
  changed_at: "2025-01-10T09:30:00.000Z",
  remarks: "Annual price update",
};

export default ServiceChargeRevisionDetailModal;
