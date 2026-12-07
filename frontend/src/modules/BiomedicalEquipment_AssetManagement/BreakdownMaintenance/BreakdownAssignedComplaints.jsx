import React, { useEffect, useState, useRef } from "react";
import {
  Card,
  CardBody,
  CardHeader,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Button,
  Text,
  Box,
  Stack,
  HStack,
  VStack,
  Divider,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  useToast,
  Flex,
  Tag,
  Progress,
  SimpleGrid,
  useColorModeValue,
} from "@chakra-ui/react";
import {
  FiAlertCircle,
  FiTool,
  FiMapPin,
  FiClock,
  FiUser,
  FiHardDrive,
  FiMessageSquare,
  FiCheckCircle,
  FiPlay,
  FiList,
} from "react-icons/fi";
import { ViewIcon, CalendarIcon } from "@chakra-ui/icons";
import { breakdownAPI } from "../../../utils/api";
import BreakdownRepairClosure from "./BreakdownRepairClosure";

const BreakdownAssignedComplaints = () => {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [showCloseForm, setShowCloseForm] = useState(false);
  const [startingWorkId, setStartingWorkId] = useState(null);

  const isMounted = useRef(true);

  // Colors
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.100", "gray.700");
  const hoverBg = useColorModeValue("gray.50", "gray.700");

  /* ================= LOAD ASSIGNED COMPLAINTS ================= */
  const loadComplaints = async () => {
    if (!isMounted.current) return;
    setLoading(true);
    try {
      const res = await breakdownAPI.getEngineerBreakdowns();
      if (!isMounted.current) return;
      setComplaints(res.data || []);
    } catch (err) {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load assigned complaints",
        description: err?.response?.data?.error || "Please try again",
        status: "error",
        duration: 3000,
        position: "top-right",
      });
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    isMounted.current = true;
    loadComplaints();
    return () => { isMounted.current = false; };
  }, []);

  /* ================= OPEN DETAILS ================= */
  const openDetails = (row) => {
    setSelectedComplaint(row);
    onOpen();
  };

  /* ================= START WORK ================= */
  const startWork = async (breakdown_id) => {
    if (startingWorkId) return;
    setStartingWorkId(breakdown_id);
    try {
      await breakdownAPI.startBreakdownWork(breakdown_id, {});
      if (!isMounted.current) return;

      toast({
        title: "Work Started",
        description: "You've begun working on this complaint",
        status: "success",
        duration: 3000,
        position: "top-right",
      });

      loadComplaints();
    } catch (err) {
      if (!isMounted.current) return;
      toast({
        title: "Unable to start work",
        description: err?.response?.data?.error || "Please try again",
        status: "error",
        duration: 3000,
        position: "top-right",
      });
    } finally {
      if (isMounted.current) setStartingWorkId(null);
    }
  };

  // Calculate wait time
  const getWaitTime = (reportedDate) => {
    if (!reportedDate) return "N/A";
    const diffHours = Math.floor(
      (new Date() - new Date(reportedDate)) / (1000 * 60 * 60)
    );
    if (diffHours < 1) return "<1h";
    if (diffHours < 24) return `${diffHours}h`;
    return `${Math.floor(diffHours / 24)}d`;
  };

  // Calculate stats
  const totalAssigned = complaints.length;
  const pendingStart = complaints.filter(c => c.status === "Assigned").length;
  const inProgress = complaints.filter(c => c.status === "In Progress").length;
  const criticalCount = complaints.filter(c => c.priority === "Critical").length;

  return (
    <>
      {/* Stats Cards */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={6}>
        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
          <CardBody>
            <VStack spacing={2} align="center">
              <Box p={2} bg="blue.50" borderRadius="md">
                <FiList color="#3182CE" />
              </Box>
              <Text fontSize="lg" fontWeight="bold">
                {totalAssigned}
              </Text>
              <Text fontSize="sm" color="gray.600">Total Assigned</Text>
            </VStack>
          </CardBody>
        </Card>

        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
          <CardBody>
            <VStack spacing={2} align="center">
              <Box p={2} bg="orange.50" borderRadius="md">
                <FiClock color="#DD6B20" />
              </Box>
              <Text fontSize="lg" fontWeight="bold" color="orange.600">
                {pendingStart}
              </Text>
              <Text fontSize="sm" color="gray.600">Pending Start</Text>
            </VStack>
          </CardBody>
        </Card>

        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
          <CardBody>
            <VStack spacing={2} align="center">
              <Box p={2} bg="purple.50" borderRadius="md">
                <FiTool color="#805AD5" />
              </Box>
              <Text fontSize="lg" fontWeight="bold" color="purple.600">
                {inProgress}
              </Text>
              <Text fontSize="sm" color="gray.600">In Progress</Text>
            </VStack>
          </CardBody>
        </Card>

        <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
          <CardBody>
            <VStack spacing={2} align="center">
              <Box p={2} bg="red.50" borderRadius="md">
                <FiAlertCircle color="#E53E3E" />
              </Box>
              <Text fontSize="lg" fontWeight="bold" color="red.600">
                {criticalCount}
              </Text>
              <Text fontSize="sm" color="gray.600">Critical Priority</Text>
            </VStack>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Main Table Card */}
      <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
        <CardHeader pb={4}>
          <Flex justify="space-between" align="center">
            <Box>
              <Heading size="lg" mb={1} color="gray.700">
                My Assigned Complaints
              </Heading>
              <Text color="gray.500">
                Manage and track your assigned breakdowns
              </Text>
            </Box>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<FiTool />}
              onClick={loadComplaints}
              isLoading={loading}
            >
              Refresh
            </Button>
          </Flex>
        </CardHeader>

        <CardBody pt={0}>
          {loading ? (
            <Box py={10} textAlign="center">
              <Progress size="xs" isIndeterminate mb={3} width="40%" mx="auto" />
              <Text color="gray.500">Loading your assigned complaints...</Text>
            </Box>
          ) : complaints.length === 0 ? (
            <Box py={10} textAlign="center">
              <Box
                p={4}
                display="inline-block"
                bg="blue.50"
                borderRadius="full"
                mb={4}
              >
                <FiAlertCircle size={24} color="#3182CE" />
              </Box>
              <Text color="gray.500" fontSize="lg" mb={2}>
                No complaints assigned yet
              </Text>
              <Text color="gray.400" fontSize="sm">
                New assignments will appear here
              </Text>
            </Box>
          ) : (
            <Box overflowX="auto" borderRadius="md">
              <Table size="md">
                <Thead bg="gray.50">
                  <Tr>
                    <Th>Complaint Details</Th>
                    <Th>Asset</Th>
                    <Th>Priority</Th>
                    <Th>Wait Time</Th>
                    <Th>Status</Th>
                    <Th textAlign="right">Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {complaints.map((c) => (
                    <Tr
                      key={c.breakdown_id}
                      _hover={{ bg: hoverBg }}
                      transition="background 0.2s"
                    >
                      <Td>
                        <VStack align="start" spacing={1}>
                          <Text fontWeight="600">{c.complaint_no}</Text>
                          <HStack spacing={2}>
                            <Tag size="sm" colorScheme="gray" variant="subtle">
                              {c.breakdown_type}
                            </Tag>
                            <HStack spacing={1}>
                              <FiClock size={12} />
                              <Text fontSize="xs" color="gray.500">
                                {new Date(c.reported_date).toLocaleDateString()}
                              </Text>
                            </HStack>
                          </HStack>
                        </VStack>
                      </Td>

                      <Td>
                        <VStack align="start" spacing={1}>
                          <Text fontWeight="500">{c.asset_name}</Text>
                          <Text fontSize="xs" color="gray.500">
                            {c.asset_code}
                          </Text>
                        </VStack>
                      </Td>

                      <Td>
                        <Badge
                          colorScheme={
                            c.priority === "Critical"
                              ? "red"
                              : c.priority === "High"
                              ? "orange"
                              : c.priority === "Medium"
                              ? "yellow"
                              : "green"
                          }
                          fontSize="xs"
                          px={3}
                          py={1}
                          borderRadius="full"
                          variant="subtle"
                        >
                          {c.priority}
                        </Badge>
                      </Td>

                      <Td>
                        <VStack align="start" spacing={1}>
                          <Text fontSize="sm" fontWeight="500">
                            {getWaitTime(c.reported_date)}
                          </Text>
                          <Text fontSize="xs" color="gray.500">
                            Since report
                          </Text>
                        </VStack>
                      </Td>

                      <Td>
                        <Badge
                          colorScheme={
                            c.status === "Assigned"
                              ? "blue"
                              : c.status === "In Progress"
                              ? "purple"
                              : c.status === "Resolved"
                              ? "green"
                              : "gray"
                          }
                          fontSize="xs"
                          px={3}
                          py={1}
                          borderRadius="full"
                        >
                          {c.status}
                        </Badge>
                      </Td>

                      <Td textAlign="right">
                        <HStack spacing={2} justify="flex-end">
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<ViewIcon />}
                            onClick={() => openDetails(c)}
                          >
                            Details
                          </Button>
                          {c.status === "Assigned" && (
                            <Button
                              size="sm"
                              colorScheme="green"
                              leftIcon={<FiPlay />}
                              onClick={() => startWork(c.breakdown_id)}
                              isLoading={startingWorkId === c.breakdown_id}
                              isDisabled={startingWorkId !== null}
                            >
                              Start Work
                            </Button>
                          )}
                          {c.status === "In Progress" && (
                            <Button
                              size="sm"
                              colorScheme="red"
                              leftIcon={<FiCheckCircle />}
                              onClick={() => {
                                setSelectedComplaint(c);
                                setShowCloseForm(true);
                              }}
                            >
                              Close
                            </Button>
                          )}
                        </HStack>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </Box>
          )}
        </CardBody>
      </Card>

      {/* ================= DETAILS MODAL ================= */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader pb={4} borderBottom="1px" borderColor={borderColor}>
            <HStack spacing={3}>
              <Box p={2} bg="blue.50" borderRadius="md">
                <FiHardDrive color="#3182CE" />
              </Box>
              <Box>
                <Text fontSize="lg" fontWeight="600">Complaint Details</Text>
                <Text fontSize="sm" color="gray.500">
                  {selectedComplaint?.complaint_no}
                </Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody py={6}>
            {selectedComplaint && (
              <Stack spacing={6}>
                {/* Header Info */}
                <SimpleGrid columns={2} spacing={4}>
                  <Box>
                    <Text fontSize="xs" color="gray.500">Priority</Text>
                    <Badge
                      colorScheme={
                        selectedComplaint.priority === "Critical"
                          ? "red"
                          : selectedComplaint.priority === "High"
                          ? "orange"
                          : selectedComplaint.priority === "Medium"
                          ? "yellow"
                          : "green"
                      }
                      fontSize="sm"
                      variant="subtle"
                    >
                      {selectedComplaint.priority}
                    </Badge>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.500">Status</Text>
                    <Badge
                      colorScheme={
                        selectedComplaint.status === "Assigned"
                          ? "blue"
                          : "purple"
                      }
                      fontSize="sm"
                    >
                      {selectedComplaint.status}
                    </Badge>
                  </Box>
                </SimpleGrid>

                <Divider />

                {/* Asset Info */}
                <Box>
                  <Text fontWeight="600" mb={2} fontSize="sm" color="gray.700">
                    Asset Information
                  </Text>
                  <Box p={3} bg="gray.50" borderRadius="md">
                    <HStack spacing={3}>
                      <Box p={2} bg="white" borderRadius="md">
                        <FiTool color="#4A5568" />
                      </Box>
                      <Box>
                        <Text fontWeight="500">{selectedComplaint.asset_name}</Text>
                        <Text fontSize="sm" color="gray.500">
                          {selectedComplaint.asset_code}
                        </Text>
                      </Box>
                    </HStack>
                  </Box>
                </Box>

                {/* Location */}
                <Box>
                  <Text fontWeight="600" mb={2} fontSize="sm" color="gray.700">
                    Location
                  </Text>
                  <Box p={3} bg="gray.50" borderRadius="md">
                    <HStack spacing={3}>
                      <Box p={2} bg="white" borderRadius="md">
                        <FiMapPin color="#4A5568" />
                      </Box>
                      <VStack align="start" spacing={1}>
                        <Text fontSize="sm">
                          {selectedComplaint.building_name}
                        </Text>
                        <Text fontSize="xs" color="gray.500">
                          {selectedComplaint.floor_name} • {selectedComplaint.ward_name}
                          <br />
                          Room: {selectedComplaint.room_name || "N/A"}
                        </Text>
                      </VStack>
                    </HStack>
                  </Box>
                </Box>

                {/* Complaint Description */}
                <Box>
                  <Text fontWeight="600" mb={2} fontSize="sm" color="gray.700">
                    Reported Issue
                  </Text>
                  <Box p={4} bg="gray.50" borderRadius="md">
                    <Text fontSize="sm">
                      {selectedComplaint.complaint_description ||
                        "No description provided"}
                    </Text>
                  </Box>
                </Box>

                {/* Assignment Remarks */}
                {selectedComplaint.assignment_remarks && (
                  <>
                    <Divider />
                    <Box>
                      <Text fontWeight="600" mb={2} fontSize="sm" color="gray.700">
                        Assignment Remarks
                      </Text>
                      <Box p={4} bg="blue.50" borderRadius="md">
                        <HStack spacing={3} align="start">
                          <Box p={2} bg="blue.100" borderRadius="md">
                            <FiMessageSquare color="#3182CE" />
                          </Box>
                          <Text fontSize="sm">
                            {selectedComplaint.assignment_remarks}
                          </Text>
                        </HStack>
                      </Box>
                    </Box>
                  </>
                )}

                {/* Timeline */}
                <Divider />
                <Box>
                  <Text fontWeight="600" mb={3} fontSize="sm" color="gray.700">
                    Timeline
                  </Text>
                  <VStack align="start" spacing={3}>
                    <HStack spacing={3}>
                      <Box p={2} bg="green.50" borderRadius="md">
                        <CalendarIcon color="green.500" boxSize={4} />
                      </Box>
                      <Box>
                        <Text fontSize="sm">Reported</Text>
                        <Text fontSize="xs" color="gray.500">
                          {new Date(selectedComplaint.reported_date).toLocaleString()}
                        </Text>
                      </Box>
                    </HStack>
                    {selectedComplaint.assigned_date && (
                      <HStack spacing={3}>
                        <Box p={2} bg="blue.50" borderRadius="md">
                          <FiUser color="#3182CE" />
                        </Box>
                        <Box>
                          <Text fontSize="sm">Assigned</Text>
                          <Text fontSize="xs" color="gray.500">
                            {new Date(selectedComplaint.assigned_date).toLocaleString()}
                          </Text>
                        </Box>
                      </HStack>
                    )}
                  </VStack>
                </Box>
              </Stack>
            )}
          </ModalBody>

          <ModalFooter pt={4} borderTop="1px" borderColor={borderColor}>
            <HStack spacing={3} width="100%">
              <Button
                variant="outline"
                flex={1}
                onClick={onClose}
                size="md"
              >
                Close
              </Button>
              {selectedComplaint?.status === "Assigned" && (
                <Button
                  colorScheme="green"
                  flex={1}
                  leftIcon={<FiPlay />}
                  onClick={() => {
                    onClose();
                    startWork(selectedComplaint.breakdown_id);
                  }}
                  isLoading={startingWorkId === selectedComplaint?.breakdown_id}
                  isDisabled={startingWorkId !== null}
                  size="md"
                >
                  Start Work Now
                </Button>
              )}
              {selectedComplaint?.status === "In Progress" && (
                <Button
                  colorScheme="red"
                  flex={1}
                  leftIcon={<FiCheckCircle />}
                  onClick={() => {
                    onClose();
                    setShowCloseForm(true);
                  }}
                  size="md"
                >
                  Close Breakdown
                </Button>
              )}
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ================= CLOSE BREAKDOWN MODAL ================= */}
      <Modal 
        isOpen={showCloseForm} 
        onClose={() => setShowCloseForm(false)} 
        size="lg"
      >
        <ModalOverlay />
        <ModalContent>
          <ModalHeader borderBottom="1px" borderColor={borderColor}>
            <HStack spacing={3}>
              <Box p={2} bg="red.50" borderRadius="md">
                <FiCheckCircle color="#E53E3E" />
              </Box>
              <Box>
                <Text fontSize="lg" fontWeight="600">Close Breakdown</Text>
                <Text fontSize="sm" color="gray.500" fontWeight="normal">
                  {selectedComplaint?.complaint_no} • {selectedComplaint?.asset_name}
                </Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          
          <ModalBody py={6}>
            {selectedComplaint && (
              <BreakdownRepairClosure 
                breakdown={selectedComplaint}
                onSuccess={() => {
                  setShowCloseForm(false);
                  loadComplaints();
                }}
              />
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </>
  );
};

export default BreakdownAssignedComplaints;