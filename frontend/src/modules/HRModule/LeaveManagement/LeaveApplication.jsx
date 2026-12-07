import React, { useState, useEffect } from "react";
import {
  Box,
  VStack,
  HStack,
  Text,
  Card,
  CardBody,
  Container,
  Heading,
  Flex,
  Button,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  useToast,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Spinner,
  Alert,
  AlertIcon,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Grid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  AlertTitle,
  AlertDescription,
} from "@chakra-ui/react";
import { CalendarIcon, AddIcon } from "@chakra-ui/icons";
import { useAuth } from "../../../context/AuthContext";

const BaseUrl = import.meta.env.VITE_API_URL;

const LeaveApplication = () => {
  const { employeeId, user, isAuthenticated } = useAuth();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [stats, setStats] = useState(null);
  const [balance, setBalance] = useState(null);

  const [formData, setFormData] = useState({
    leave_type: "",
    start_date: "",
    end_date: "",
    notes: "",
  });

  const [partialShiftError, setPartialShiftError] = useState(null);

  useEffect(() => {
    if (isAuthenticated && employeeId) {
      fetchLeaves();
      fetchLeaveStats();
      fetchLeaveBalance();
    }
  }, [employeeId, isAuthenticated]);

  const fetchLeaves = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const response = await fetch(
        `${BaseUrl}/leaves/employee/${employeeId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (data.success) {
        setLeaves(data.data);
      } else {
        throw new Error(data.message);
      }
    } catch (error) {
      console.error("Error fetching leaves:", error);
      toast({
        title: "Error",
        description: "Failed to fetch leaves",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchLeaveStats = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `${BaseUrl}/leaves/employee/${employeeId}/stats`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (data.success) setStats(data.data);
    } catch (error) {
      console.error("Error fetching leave stats:", error);
    }
  };

  const fetchLeaveBalance = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${BaseUrl}/leaves/my-balance`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.success) setBalance(data.data);
    } catch (error) {
      console.error("Error fetching leave balance:", error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const calculateLeaveDays = () => {
    if (formData.start_date && formData.end_date) {
      const start = new Date(formData.start_date);
      const end = new Date(formData.end_date);
      const dayDiff = (end.getTime() - start.getTime()) / (1000 * 3600 * 24) + 1;
      return dayDiff > 0 ? dayDiff : 0;
    }
    return 0;
  };

  const handleApplyLeave = async (e) => {
    e.preventDefault();

    if (!formData.leave_type || !formData.start_date || !formData.end_date) {
      toast({
        title: "Error",
        description: "Please fill all required fields",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (calculateLeaveDays() <= 0) {
      toast({
        title: "Invalid Dates",
        description: "End date must be on or after start date",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // Check balance locally before hitting the API (skip for LOP — no balance needed)
    if (formData.leave_type !== "lop" && balance) {
      const typeToKey = { sick: "sick_leave", earned: "earned_leave", optional: "optional_holiday" };
      const balKey = typeToKey[formData.leave_type];
      const available = balKey ? Number(balance[balKey] ?? 0) : 0;
      const requested = calculateLeaveDays();
      if (available < requested) {
        const typeLabel = { sick: "Sick Leave", earned: "Earned Leave", optional: "Optional Holiday" };
        toast({
          title: "Insufficient Leave Balance",
          description: `You have ${available} day(s) of ${typeLabel[formData.leave_type] || formData.leave_type} remaining, but requested ${requested} day(s). You can apply for Loss of Pay (LOP) instead.`,
          status: "error",
          duration: 6000,
          isClosable: true,
        });
        return;
      }
    }

    setApplying(true);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${BaseUrl}/leaves`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          leave_type: formData.leave_type,
          start_date: formData.start_date,
          end_date: formData.end_date,
          notes: formData.notes,
        }),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Success",
          description: "Leave application submitted successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        setFormData({ leave_type: "", start_date: "", end_date: "", notes: "" });
        onClose();
        fetchLeaves();
        fetchLeaveStats();
        fetchLeaveBalance();
        setPartialShiftError(null);
      } else {
        setPartialShiftError(data.message);
        throw new Error(data.message);
      }
    } catch (error) {
      console.error("Error applying for leave:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to apply for leave",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setApplying(false);
    }
  };

  const handleCancelLeave = async (leaveId) => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${BaseUrl}/leaves/${leaveId}/cancel`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Success",
          description: "Leave application cancelled successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        fetchLeaves();
        fetchLeaveStats();
        fetchLeaveBalance();
      } else {
        throw new Error(data.message);
      }
    } catch (error) {
      console.error("Error cancelling leave:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to cancel leave",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  if (!isAuthenticated) {
    return (
      <Container maxW="6xl" py={8}>
        <Alert status="error" borderRadius="lg">
          <AlertIcon />
          Please log in to view your leaves
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxW="6xl" py={8}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Flex justify="space-between" align="center">
          <VStack align="start" spacing={2}>
            <Heading size="lg" color="gray.700">
              Leave Application
            </Heading>
            <Text color="gray.600">Welcome, {user?.name}</Text>
          </VStack>
          <Button leftIcon={<AddIcon />} colorScheme="blue" onClick={onOpen} size="lg">
            Apply for Leave
          </Button>
        </Flex>

        {/* Leave Balance */}
        <Card>
          <CardBody>
            <Heading size="md" mb={4}>
              Leave Balance — {new Date().getFullYear()}
            </Heading>
            <Grid templateColumns="repeat(4, 1fr)" gap={6}>
              {[
                { label: "Sick Leave (SL)",      key: "sick_leave",       usedKey: "sl_used",  color: "orange" },
                { label: "Earned Leave (EL)",     key: "earned_leave",     usedKey: "el_used",  color: "green"  },
                { label: "Optional Holiday (OH)", key: "optional_holiday", usedKey: "oh_used",  color: "purple" },
              ].map((lt) => {
                const remaining = balance ? Number(balance[lt.key]) : "—";
                const used      = balance ? Number(balance[lt.usedKey]) : 0;
                const total     = balance ? remaining + used : "—";
                return (
                  <Stat key={lt.key}>
                    <StatLabel fontWeight="semibold">{lt.label}</StatLabel>
                    <StatNumber color={`${lt.color}.500`}>
                      {remaining}
                      <Text as="span" fontSize="sm" color="gray.400" fontWeight="normal">
                        {" "}/ {total} days
                      </Text>
                    </StatNumber>
                    <StatHelpText>{used} day(s) used</StatHelpText>
                  </Stat>
                );
              })}
              <Stat>
                <StatLabel fontWeight="semibold">Loss of Pay (LOP)</StatLabel>
                <StatNumber color="red.500">—</StatNumber>
                <StatHelpText>No balance limit · salary deducted</StatHelpText>
              </Stat>
            </Grid>
          </CardBody>
        </Card>

        {/* Leave Statistics */}
        {stats && (
          <Card>
            <CardBody>
              <Heading size="md" mb={4}>
                Leave Statistics — {stats.currentYear}
              </Heading>
              <Grid templateColumns="repeat(4, 1fr)" gap={6}>
                <Stat>
                  <StatLabel>Total Applications</StatLabel>
                  <StatNumber>{stats.summary.totalApplications}</StatNumber>
                  <StatHelpText>This year</StatHelpText>
                </Stat>
                <Stat>
                  <StatLabel>Approved</StatLabel>
                  <StatNumber color="green.500">{stats.summary.totalApproved}</StatNumber>
                  <StatHelpText>{stats.summary.totalDays} days</StatHelpText>
                </Stat>
                <Stat>
                  <StatLabel>Pending</StatLabel>
                  <StatNumber color="yellow.500">{stats.summary.totalPending}</StatNumber>
                  <StatHelpText>Awaiting approval</StatHelpText>
                </Stat>
                <Stat>
                  <StatLabel>Rejected</StatLabel>
                  <StatNumber color="red.500">{stats.summary.totalRejected}</StatNumber>
                  <StatHelpText>Not approved</StatHelpText>
                </Stat>
              </Grid>
            </CardBody>
          </Card>
        )}

        {/* Leave History */}
        <Card>
          <CardBody>
            <Tabs variant="enclosed">
              <TabList>
                <Tab>All Leaves</Tab>
                <Tab>Pending</Tab>
                <Tab>Approved</Tab>
                <Tab>History</Tab>
              </TabList>
              <TabPanels>
                <TabPanel>
                  <LeaveTable leaves={leaves} onCancel={handleCancelLeave} loading={loading} />
                </TabPanel>
                <TabPanel>
                  <LeaveTable leaves={leaves.filter((l) => l.status === "pending")} onCancel={handleCancelLeave} loading={loading} />
                </TabPanel>
                <TabPanel>
                  <LeaveTable leaves={leaves.filter((l) => l.status === "approved")} onCancel={handleCancelLeave} loading={loading} />
                </TabPanel>
                <TabPanel>
                  <LeaveTable leaves={leaves.filter((l) => ["rejected", "cancelled"].includes(l.status))} onCancel={handleCancelLeave} loading={loading} />
                </TabPanel>
              </TabPanels>
            </Tabs>
          </CardBody>
        </Card>

        {/* Apply Leave Modal */}
        <Modal isOpen={isOpen} onClose={onClose} size="lg">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>Apply for Leave</ModalHeader>
            <ModalCloseButton />
            <form onSubmit={handleApplyLeave}>
              <ModalBody>
                <VStack spacing={4}>
                  <FormControl isRequired>
                    <FormLabel>Leave Type</FormLabel>
                    <Select
                      name="leave_type"
                      value={formData.leave_type}
                      onChange={handleInputChange}
                      placeholder="Select leave type"
                    >
                      <option value="sick">Sick Leave (SL)</option>
                      <option value="earned">Earned Leave (EL)</option>
                      <option value="optional">Optional Holiday (OH)</option>
                      <option value="lop">Loss of Pay (LOP)</option>
                    </Select>
                  </FormControl>

                  <Grid templateColumns="repeat(2, 1fr)" gap={4} width="100%">
                    <FormControl isRequired>
                      <FormLabel>Start Date</FormLabel>
                      <Input
                        type="date"
                        name="start_date"
                        value={formData.start_date}
                        onChange={handleInputChange}
                        min={new Date().toISOString().split("T")[0]}
                      />
                    </FormControl>
                    <FormControl isRequired>
                      <FormLabel>End Date</FormLabel>
                      <Input
                        type="date"
                        name="end_date"
                        value={formData.end_date}
                        onChange={handleInputChange}
                        min={formData.start_date || new Date().toISOString().split("T")[0]}
                      />
                    </FormControl>
                  </Grid>

                  {formData.start_date && formData.end_date && (
                    <Box width="100%" p={3} bg="blue.50" borderRadius="md">
                      <Text fontSize="sm" color="blue.700">
                        Leave Duration: {calculateLeaveDays()} day(s)
                      </Text>
                    </Box>
                  )}

                  <FormControl>
                    <FormLabel>Notes (Optional)</FormLabel>
                    <Textarea
                      name="notes"
                      value={formData.notes}
                      onChange={handleInputChange}
                      placeholder="Additional information about your leave..."
                      rows={3}
                    />
                  </FormControl>

                  {partialShiftError !== null && (
                    <Alert status="error" alignItems="start" borderRadius={10}>
                      <HStack>
                        <AlertIcon />
                        <Box>
                          <AlertTitle>Error While Applying Leave</AlertTitle>
                          <AlertDescription>{partialShiftError}</AlertDescription>
                        </Box>
                      </HStack>
                    </Alert>
                  )}
                </VStack>
              </ModalBody>
              <ModalFooter>
                <Button variant="outline" mr={3} onClick={onClose}>Cancel</Button>
                <Button colorScheme="blue" type="submit" isLoading={applying} loadingText="Applying...">
                  Apply for Leave
                </Button>
              </ModalFooter>
            </form>
          </ModalContent>
        </Modal>
      </VStack>
    </Container>
  );
};

const LeaveTable = ({ leaves, onCancel, loading }) => {
  if (loading) {
    return (
      <Flex justify="center" align="center" py={8}>
        <Spinner size="xl" color="blue.500" />
      </Flex>
    );
  }

  if (leaves.length === 0) {
    return (
      <Box textAlign="center" py={8}>
        <CalendarIcon boxSize={8} color="gray.400" mb={3} />
        <Text color="gray.500">No leaves found</Text>
      </Box>
    );
  }

  return (
    <Box overflowX="auto">
      <Table variant="simple">
        <Thead>
          <Tr>
            <Th>Leave Type</Th>
            <Th>Start Date</Th>
            <Th>End Date</Th>
            <Th>Duration</Th>
            <Th>Status</Th>
            <Th>Applied On</Th>
            <Th>Actions</Th>
          </Tr>
        </Thead>
        <Tbody>
          {leaves.map((leave) => (
            <Tr key={leave.leave_id}>
              <Td>
                <Text fontWeight="medium" textTransform="capitalize">
                  {leaveLabel(leave.leave_type)}
                </Text>
              </Td>
              <Td>{formatDate(leave.start_date)}</Td>
              <Td>{formatDate(leave.end_date)}</Td>
              <Td>{calcDuration(leave.start_date, leave.end_date)} days</Td>
              <Td>
                <Badge colorScheme={statusColor(leave.status)} textTransform="capitalize">
                  {leave.status}
                </Badge>
              </Td>
              <Td>{formatDate(leave.created_at)}</Td>
              <Td>
                {leave.status === "pending" && (
                  <Button size="sm" colorScheme="red" variant="outline" onClick={() => onCancel(leave.leave_id)}>
                    Cancel
                  </Button>
                )}
              </Td>
            </Tr>
          ))}
        </Tbody>
      </Table>
    </Box>
  );
};

const LEAVE_LABELS = {
  sick: "Sick Leave (SL)",
  earned: "Earned Leave (EL)",
  optional: "Optional Holiday (OH)",
  lop: "Loss of Pay (LOP)",
};
const leaveLabel = (type) => LEAVE_LABELS[type] || type.replace(/_/g, " ");

const statusColor = (status) =>
  ({ pending: "yellow", approved: "green", rejected: "red", cancelled: "gray" }[status] || "gray");

const formatDate = (dateString) =>
  new Date(dateString).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

const calcDuration = (start, end) =>
  (new Date(end).getTime() - new Date(start).getTime()) / (1000 * 3600 * 24) + 1;

export default LeaveApplication;
