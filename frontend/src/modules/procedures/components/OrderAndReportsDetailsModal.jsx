import { API_ORIGIN } from '../../../utils/apiOrigin';
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  VStack,
  HStack,
  Text,
  Badge,
  Box,
  Divider,
  Button,
  Icon,
  SimpleGrid,
  Grid,
  GridItem,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
  useColorModeValue,
  Link,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Tag,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import {
  FaFilePdf,
  FaStethoscope,
  FaUser,
  FaCalendar,
  FaClipboardList,
  FaChartLine,
} from "react-icons/fa";
import { format } from "date-fns";

const OrderAndReportsDetailsModal = ({ isOpen, onClose, orderData }) => {
  const bgColor = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const sessionBg = useColorModeValue("gray.50", "gray.700");

  if (!orderData) return null;

  const formatDateTime = (dateString) => {
    if (!dateString) return "—";
    return format(new Date(dateString), "MMM dd, yyyy hh:mm a");
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return format(new Date(dateString), "MMM dd, yyyy");
  };

  const hasSessions = orderData.sessions && orderData.sessions.length > 0;
  const hasResults =
    hasSessions &&
    orderData.sessions.some(
      (session) => session.result && Object.keys(session.result).length > 0,
    );

  // Function to render session results
  const renderSessionResults = (session) => {
    if (!session.result) {
      return (
        <Alert status="warning" borderRadius="md" mt={3}>
          <AlertIcon />
          <AlertTitle mr={2}>No Results Available!</AlertTitle>
          <AlertDescription>
            Results have not been recorded for this session yet.
          </AlertDescription>
        </Alert>
      );
    }

    const result = session.result;
    const hasResultData = Object.values(result).some(
      (value) => value !== null && value !== "",
    );

    if (!hasResultData) {
      return (
        <Alert status="info" borderRadius="md" mt={3}>
          <AlertIcon />
          <AlertTitle mr={2}>No Result Data</AlertTitle>
          <AlertDescription>
            This session has been completed but no result data has been entered.
          </AlertDescription>
        </Alert>
      );
    }

    return (
      <VStack align="stretch" spacing={3} mt={3}>
        <Text fontWeight="bold" fontSize="md">
          Clinical Measurements:
        </Text>
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
          {result.blood_pressure && (
            <Box p={2} bg={bgColor} borderRadius="md" borderWidth="1px">
              <Text fontSize="sm" color="gray.500">
                Blood Pressure
              </Text>
              <Text fontWeight="bold">{result.blood_pressure} mmHg</Text>
            </Box>
          )}
          {result.pulse_rate && (
            <Box p={2} bg={bgColor} borderRadius="md" borderWidth="1px">
              <Text fontSize="sm" color="gray.500">
                Pulse Rate
              </Text>
              <Text fontWeight="bold">{result.pulse_rate} bpm</Text>
            </Box>
          )}
          {result.spo2 && (
            <Box p={2} bg={bgColor} borderRadius="md" borderWidth="1px">
              <Text fontSize="sm" color="gray.500">
                SpO₂
              </Text>
              <Text fontWeight="bold">{result.spo2}%</Text>
            </Box>
          )}
          {result.temperature && (
            <Box p={2} bg={bgColor} borderRadius="md" borderWidth="1px">
              <Text fontSize="sm" color="gray.500">
                Temperature
              </Text>
              <Text fontWeight="bold">{result.temperature}°C</Text>
            </Box>
          )}
          {result.weight && (
            <Box p={2} bg={bgColor} borderRadius="md" borderWidth="1px">
              <Text fontSize="sm" color="gray.500">
                Weight
              </Text>
              <Text fontWeight="bold">{result.weight} kg</Text>
            </Box>
          )}
        </SimpleGrid>

        {result.observations && (
          <Box p={3} bg={sessionBg} borderRadius="md">
            <Text fontWeight="bold" fontSize="sm">
              Observations:
            </Text>
            <Text mt={1}>{result.observations}</Text>
          </Box>
        )}

        {result.complications && (
          <Box
            p={3}
            bg="red.50"
            borderRadius="md"
            borderWidth="1px"
            borderColor="red.200"
          >
            <Text fontWeight="bold" fontSize="sm" color="red.700">
              Complications:
            </Text>
            <Text mt={1} color="red.600">
              {result.complications}
            </Text>
          </Box>
        )}

        {result.follow_up_needed && (
          <Alert status="info" borderRadius="md">
            <AlertIcon />
            Follow-up required for this patient
          </Alert>
        )}

        {session.report_url && (
          <Button
            as="a"
            href={`${API_ORIGIN}/${session.report_url}`}
            target="_blank"
            leftIcon={<FaFilePdf />}
            colorScheme="red"
            size="sm"
            alignSelf="flex-start"
            mt={2}
          >
            View Full Report (PDF)
          </Button>
        )}
      </VStack>
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="6xl" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          <VStack align="stretch" spacing={2}>
            <HStack justify="space-between">
              <Text>Order Details</Text>
              <Badge
                colorScheme={
                  orderData.status === "Completed" ? "green" : "blue"
                }
                fontSize="md"
                p={2}
              >
                {orderData.status}
              </Badge>
            </HStack>
            <Text fontSize="sm" fontWeight="normal" color="gray.500">
              Order #{orderData.order_no}
            </Text>
          </VStack>
        </ModalHeader>
        <ModalCloseButton />

        <ModalBody pb={6}>
          <VStack spacing={6} align="stretch">
            {/* Order Summary */}
            <Box
              p={4}
              bg={bgColor}
              borderRadius="lg"
              borderWidth="1px"
              borderColor={borderColor}
              boxShadow="sm"
            >
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                <GridItem>
                  <HStack spacing={3}>
                    <Icon as={FaUser} color="blue.500" />
                    <Box>
                      <Text fontSize="sm" color="gray.500">
                        Patient Name
                      </Text>
                      <Text fontWeight="medium">
                        #{orderData.patient_id} ({orderData.patient_name})
                      </Text>
                    </Box>
                  </HStack>
                </GridItem>
                <GridItem>
                  <HStack spacing={3}>
                    <Icon as={FaStethoscope} color="green.500" />
                    <Box>
                      <Text fontSize="sm" color="gray.500">
                        Procedure
                      </Text>
                      <Text fontWeight="medium">
                        #{orderData.procedure_id} ({orderData.procedure_name})
                      </Text>
                    </Box>
                  </HStack>
                </GridItem>
                <GridItem>
                  <HStack spacing={3}>
                    <Icon as={FaCalendar} color="purple.500" />
                    <Box>
                      <Text fontSize="sm" color="gray.500">
                        Prescribed At
                      </Text>
                      <Text fontWeight="medium">
                        {formatDateTime(orderData.prescribed_at)}
                      </Text>
                    </Box>
                  </HStack>
                </GridItem>
                <GridItem>
                  <HStack spacing={3}>
                    <Icon as={FaClipboardList} color="orange.500" />
                    <Box>
                      <Text fontSize="sm" color="gray.500">
                        Progress
                      </Text>
                      <Text fontWeight="medium">
                        {orderData.completed_sessions} /{" "}
                        {orderData.total_sessions} Sessions Completed
                      </Text>
                    </Box>
                  </HStack>
                </GridItem>
              </SimpleGrid>
            </Box>

            {/* Sessions Section */}
            <Box>
              <HStack spacing={2} mb={4}>
                <Icon as={FaChartLine} color="teal.500" />
                <Text fontWeight="bold" fontSize="lg">
                  Treatment Sessions
                </Text>
                <Badge colorScheme="teal">
                  {orderData.total_sessions} Total Sessions
                </Badge>
              </HStack>

              {!hasSessions ? (
                <Alert status="info" borderRadius="lg">
                  <AlertIcon />
                  <AlertTitle>No Sessions Found!</AlertTitle>
                  <AlertDescription>
                    There are no scheduled sessions for this order yet.
                  </AlertDescription>
                </Alert>
              ) : (
                <Accordion allowMultiple defaultIndex={[0]}>
                  {orderData.sessions.map((session, index) => (
                    <AccordionItem
                      key={session.session_id}
                      mb={3}
                      borderWidth="1px"
                      borderRadius="lg"
                      overflow="hidden"
                    >
                      {({ isExpanded }) => (
                        <>
                          <AccordionButton
                            bg={sessionBg}
                            _hover={{
                              bg: useColorModeValue("gray.100", "gray.600"),
                            }}
                            p={4}
                          >
                            <Box flex="1" textAlign="left">
                              <HStack justify="space-between" wrap="wrap">
                                <VStack align="start" spacing={1}>
                                  <HStack>
                                    <Text fontWeight="bold">
                                      Session{" "}
                                      {session.session_number ||
                                        session.session_no}
                                    </Text>
                                    <Badge
                                      colorScheme={
                                        session.status === "Completed"
                                          ? "green"
                                          : session.status === "In Progress"
                                            ? "yellow"
                                            : "blue"
                                      }
                                    >
                                      {session.status}
                                    </Badge>
                                  </HStack>
                                  <Text fontSize="sm" color="gray.500">
                                    {formatDate(session.scheduled_time)}
                                  </Text>
                                </VStack>
                                <HStack spacing={2}>
                                  {session.start_time && (
                                    <Tag size="sm" colorScheme="blue">
                                      Started:{" "}
                                      {formatDateTime(session.start_time)}
                                    </Tag>
                                  )}
                                  {session.end_time && (
                                    <Tag size="sm" colorScheme="green">
                                      Ended: {formatDateTime(session.end_time)}
                                    </Tag>
                                  )}
                                </HStack>
                              </HStack>
                            </Box>
                            <AccordionIcon />
                          </AccordionButton>

                          <AccordionPanel pb={4} pt={4}>
                            <VStack align="stretch" spacing={4}>
                              {/* Session Details */}
                              <SimpleGrid
                                columns={{ base: 1, md: 2 }}
                                spacing={3}
                              >
                                <Box>
                                  <Text fontSize="sm" color="gray.500">
                                    Equipment
                                  </Text>
                                  <Text>#{session.equipment_id} ({session.equipment_name})</Text>
                                </Box>
                                <Box>
                                  <Text fontSize="sm" color="gray.500">
                                    Prescribyed By
                                  </Text>
                                  <Text>#{session.staff_id} ({session.staff_name})</Text>
                                </Box>
                                {session.notes && (
                                  <GridItem colSpan={2}>
                                    <Text fontSize="sm" color="gray.500">
                                      Notes
                                    </Text>
                                    <Text>{session.notes}</Text>
                                  </GridItem>
                                )}
                              </SimpleGrid>

                              <Divider />

                              {/* Results Section */}
                              <Box>
                                <Text fontWeight="bold" mb={2}>
                                  Results
                                </Text>
                                {renderSessionResults(session)}
                              </Box>
                            </VStack>
                          </AccordionPanel>
                        </>
                      )}
                    </AccordionItem>
                  ))}
                </Accordion>
              )}
            </Box>
          </VStack>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default OrderAndReportsDetailsModal;
