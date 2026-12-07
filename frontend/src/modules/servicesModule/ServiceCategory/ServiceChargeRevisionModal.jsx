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
  Badge,
  Box,
  Divider,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Icon,
  Flex,
} from "@chakra-ui/react";
import { CalendarIcon, TimeIcon } from "@chakra-ui/icons";
import { FaHistory, FaMoneyBillWave, FaUserEdit } from "react-icons/fa";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner";

const ServiceChargeRevisionModal = ({
  isOpen,
  onClose,
  revisions = [],
  currentCharge = null,
  loading,
}) => {
  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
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
    });
  };

  // Calculate percentage change
  const calculatePercentageChange = (oldRate, newRate) => {
    const old = parseFloat(oldRate);
    const newRateValue = parseFloat(newRate);
    const change = ((newRateValue - old) / old) * 100;
    return change.toFixed(1);
  };

  // Sort revisions by date (newest first)
  const sortedRevisions = [...revisions].sort(
    (a, b) => new Date(b.changed_at) - new Date(a.changed_at)
  );

  if (loading) return <OverlaySpinner />;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="2xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent maxH="90vh">
        <ModalHeader bg="blue.50" borderBottomWidth="1px">
          <Flex align="center" gap={3}>
            <Icon as={FaHistory} color="blue.500" boxSize={6} />
            <Box>
              <Text fontSize="lg" fontWeight="bold">
                Charge Revision History
              </Text>
              {currentCharge && (
                <Text fontSize="sm" color="gray.600" mt={1}>
                  {currentCharge.service_code} - {currentCharge.service_name} •{" "}
                  {currentCharge.patient_type}
                </Text>
              )}
            </Box>
          </Flex>
        </ModalHeader>
        <ModalCloseButton />

        <ModalBody py={6}>
          {revisions.length === 0 ? (
            <Box textAlign="center" py={10}>
              <Icon as={FaHistory} boxSize={12} color="gray.300" mb={4} />
              <Text color="gray.500" fontSize="lg">
                No revision history found
              </Text>
              <Text color="gray.400" fontSize="sm" mt={2}>
                This charge has not been modified yet.
              </Text>
            </Box>
          ) : (
            <>
              {/* Summary Stats */}
              <Box bg="gray.50" p={4} borderRadius="lg" mb={6}>
                <Flex justify="space-between" align="center">
                  <VStack align="flex-start" spacing={1}>
                    <Text fontSize="sm" color="gray.600">
                      Total Revisions
                    </Text>
                    <Text fontSize="2xl" fontWeight="bold">
                      {revisions.length}
                    </Text>
                  </VStack>

                  {sortedRevisions.length > 0 && (
                    <VStack align="flex-start" spacing={1}>
                      <Text fontSize="sm" color="gray.600">
                        Latest Change
                      </Text>
                      <Text fontSize="md" fontWeight="medium">
                        {formatDate(sortedRevisions[0].changed_at)}
                      </Text>
                    </VStack>
                  )}

                  {sortedRevisions.length > 0 && (
                    <VStack align="flex-start" spacing={1}>
                      <Text fontSize="sm" color="gray.600">
                        Rate Change
                      </Text>
                      <Badge
                        colorScheme={
                          parseFloat(sortedRevisions[0].new_rate) >
                          parseFloat(sortedRevisions[0].old_rate)
                            ? "green"
                            : "red"
                        }
                        fontSize="md"
                        px={3}
                        py={1}
                      >
                        {calculatePercentageChange(
                          sortedRevisions[0].old_rate,
                          sortedRevisions[0].new_rate
                        )}
                        %
                      </Badge>
                    </VStack>
                  )}
                </Flex>
              </Box>

              {/* Revisions Table */}
              <Box overflowX="auto">
                <Table variant="simple" size="sm">
                  <Thead bg="gray.100">
                    <Tr>
                      <Th>Revision</Th>
                      <Th>Rate Change</Th>
                      <Th>Changed By</Th>
                      <Th>Date & Time</Th>
                      <Th>Remarks</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {sortedRevisions.map((revision, index) => {
                      const isIncrease =
                        parseFloat(revision.new_rate) >
                        parseFloat(revision.old_rate);
                      const percentageChange = calculatePercentageChange(
                        revision.old_rate,
                        revision.new_rate
                      );

                      return (
                        <Tr
                          key={revision.revision_id}
                          borderBottomWidth={
                            index < sortedRevisions.length - 1 ? "1px" : "0"
                          }
                          _hover={{ bg: "gray.50" }}
                        >
                          <Td>
                            <VStack align="flex-start" spacing={0}>
                              <Text fontWeight="medium">
                                Rev #{revision.revision_id}
                              </Text>
                              <Text fontSize="xs" color="gray.500">
                                ID: {revision.charge_id}
                              </Text>
                            </VStack>
                          </Td>

                          <Td>
                            <VStack align="flex-start" spacing={1}>
                              <Flex align="center" gap={2}>
                                <Text
                                  fontSize="sm"
                                  color="gray.600"
                                  textDecoration="line-through"
                                >
                                  ₹{parseFloat(revision.old_rate).toFixed(2)}
                                </Text>
                                <Icon
                                  as={FaMoneyBillWave}
                                  color={isIncrease ? "green.500" : "red.500"}
                                  boxSize={3}
                                />
                                <Text
                                  fontSize="md"
                                  fontWeight="bold"
                                  color={isIncrease ? "green.600" : "red.600"}
                                >
                                  ₹{parseFloat(revision.new_rate).toFixed(2)}
                                </Text>
                              </Flex>
                              <Badge
                                colorScheme={isIncrease ? "green" : "red"}
                                size="sm"
                                variant="subtle"
                              >
                                {isIncrease ? "↑" : "↓"} {percentageChange}%
                              </Badge>
                            </VStack>
                          </Td>

                          <Td>
                            <HStack spacing={2}>
                              <Icon
                                as={FaUserEdit}
                                color="blue.500"
                                boxSize={4}
                              />
                              <VStack align="flex-start" spacing={0}>
                                <Text fontSize="sm">
                                  User #{revision.changed_by}
                                </Text>
                                <Text fontSize="xs" color="gray.500">
                                  Service: {revision.service_code}
                                </Text>
                              </VStack>
                            </HStack>
                          </Td>

                          <Td>
                            <VStack align="flex-start" spacing={0}>
                              <HStack spacing={1}>
                                <CalendarIcon color="gray.500" boxSize={3} />
                                <Text fontSize="sm">
                                  {formatDate(revision.changed_at)}
                                </Text>
                              </HStack>
                              <HStack spacing={1}>
                                <TimeIcon color="gray.500" boxSize={3} />
                                <Text fontSize="xs" color="gray.500">
                                  {formatTime(revision.changed_at)}
                                </Text>
                              </HStack>
                            </VStack>
                          </Td>

                          <Td>
                            <Box
                              bg={revision.remarks ? "blue.50" : "gray.50"}
                              p={2}
                              borderRadius="md"
                              maxW="200px"
                            >
                              <Text
                                fontSize="sm"
                                color={
                                  revision.remarks ? "blue.700" : "gray.500"
                                }
                                noOfLines={2}
                              >
                                {revision.remarks || "No remarks"}
                              </Text>
                            </Box>
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              </Box>

              {/* Rate Change Timeline */}
              {sortedRevisions.length > 1 && (
                <>
                  <Divider my={6} />

                  <Box>
                    <Text fontWeight="bold" mb={4} color="gray.700">
                      Rate Change Timeline
                    </Text>

                    <VStack spacing={4} align="stretch">
                      {sortedRevisions.map((revision, index) => (
                        <Box
                          key={revision.revision_id}
                          position="relative"
                          pl={8}
                        >
                          {/* Timeline line */}
                          {index < sortedRevisions.length - 1 && (
                            <Box
                              position="absolute"
                              left="24px"
                              top="28px"
                              bottom="-28px"
                              w="2px"
                              bg="gray.200"
                            />
                          )}

                          {/* Timeline dot */}
                          <Box
                            position="absolute"
                            left="20px"
                            top="24px"
                            w="12px"
                            h="12px"
                            borderRadius="full"
                            bg={index === 0 ? "blue.500" : "gray.400"}
                            borderWidth="2px"
                            borderColor="white"
                            boxShadow="sm"
                          />

                          <Box
                            bg="white"
                            p={4}
                            borderRadius="lg"
                            borderWidth="1px"
                            borderColor="gray.200"
                          >
                            <Flex justify="space-between" align="center" mb={2}>
                              <Text fontWeight="medium">
                                {formatDate(revision.changed_at)}
                              </Text>
                              <Badge
                                colorScheme={
                                  parseFloat(revision.new_rate) >
                                  parseFloat(revision.old_rate)
                                    ? "green"
                                    : "red"
                                }
                              >
                                {parseFloat(revision.new_rate) >
                                parseFloat(revision.old_rate)
                                  ? "Increase"
                                  : "Decrease"}
                              </Badge>
                            </Flex>

                            <HStack justify="space-between">
                              <VStack align="flex-start" spacing={0}>
                                <Text fontSize="sm" color="gray.600">
                                  Previous Rate
                                </Text>
                                <Text
                                  fontSize="lg"
                                  color="gray.500"
                                  textDecoration="line-through"
                                >
                                  ₹{parseFloat(revision.old_rate).toFixed(2)}
                                </Text>
                              </VStack>

                              <Icon
                                as={FaMoneyBillWave}
                                color={
                                  parseFloat(revision.new_rate) >
                                  parseFloat(revision.old_rate)
                                    ? "green.500"
                                    : "red.500"
                                }
                                boxSize={5}
                              />

                              <VStack align="flex-end" spacing={0}>
                                <Text fontSize="sm" color="gray.600">
                                  New Rate
                                </Text>
                                <Text
                                  fontSize="xl"
                                  fontWeight="bold"
                                  color={
                                    parseFloat(revision.new_rate) >
                                    parseFloat(revision.old_rate)
                                      ? "green.600"
                                      : "red.600"
                                  }
                                >
                                  ₹{parseFloat(revision.new_rate).toFixed(2)}
                                </Text>
                              </VStack>
                            </HStack>

                            {revision.remarks && (
                              <Text
                                fontSize="sm"
                                color="gray.600"
                                mt={2}
                                fontStyle="italic"
                              >
                                "{revision.remarks}"
                              </Text>
                            )}
                          </Box>
                        </Box>
                      ))}
                    </VStack>
                  </Box>
                </>
              )}
            </>
          )}
        </ModalBody>

        <ModalFooter borderTopWidth="1px">
          <Button variant="ghost" mr={3} onClick={onClose}>
            Close
          </Button>
          {/* <Button colorScheme="blue" onClick={() => window.print()}>
            Print History
          </Button> */}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default ServiceChargeRevisionModal;
