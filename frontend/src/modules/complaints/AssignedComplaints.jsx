import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Button, Table, Thead, Tbody, Tr, Th, Td, Badge,
  Heading, HStack, Select, Text, Spinner, TableContainer,
  Icon, Tooltip, useToast, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  FormControl, FormLabel, Textarea, useDisclosure,
  Flex, InputGroup, InputLeftElement, Input, Container, Card,
  useColorModeValue, IconButton, SimpleGrid, Stat, StatLabel,
  StatNumber, StatHelpText, Progress, Avatar, Tag, TagLabel,
  Alert, AlertIcon, AlertTitle, AlertDescription,VStack
} from "@chakra-ui/react";
import { 
  FaPaperclip, FaSearch, FaPlay, FaCheckCircle, 
  FaChevronLeft, FaChevronRight, FaClock, FaSpinner,
  FaUserCheck, FaCalendarAlt, FaExclamationTriangle,
  FaArrowRight
} from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";
import { complaintAPI } from "../../utils/api";
import {
  COMPLAINT_STATUSES,
  STATUS_COLORS   as STATUS_COLOR,
  PRIORITY_COLORS as PRIORITY_COLOR,
  getNextStatus,
} from "./complaintConstants";

const MotionBox = motion(Box);
const MotionTr = motion(Tr);
const MotionCard = motion(Card);

const ITEMS_PER_PAGE = 10;

const AssignedComplaints = () => {
  const navigate    = useNavigate();
  const toast       = useToast();
  const statusModal = useDisclosure();

  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [statusFilter, setStatus]   = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected]     = useState(null);
  const [notes, setNotes]           = useState("");
  const [actionLoading, setAct]     = useState(false);

  // Colors
  const cardBg = useColorModeValue("white", "gray.800");
  const hoverBg = useColorModeValue("gray.50", "gray.700");

  const load = async () => {
    setLoading(true);
    try {
      const params = { view: "assigned" };
      if (statusFilter) params.status = statusFilter;
      const res = await complaintAPI.getAll(params);
      setComplaints(res.data.data);
      setCurrentPage(1);
    } catch {
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [statusFilter]);

  // Filter complaints based on search
  const filteredComplaints = complaints.filter(complaint =>
    complaint.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    complaint.complaint_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    complaint.raised_by_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Pagination calculations
  const totalPages = Math.ceil(filteredComplaints.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const currentComplaints = filteredComplaints.slice(startIndex, endIndex);

  // Statistics
  const stats = {
    total: complaints.length,
    pending: complaints.filter(c => c.status === 'OPEN' || c.status === 'PENDING').length,
    inProgress: complaints.filter(c => c.status === 'IN_PROGRESS').length,
    resolved: complaints.filter(c => c.status === 'RESOLVED' || c.status === 'RESOLVED_PENDING_CONFIRMATION').length,
    overdue: complaints.filter(c => {
      const createdDate = new Date(c.created_at);
      const daysSince = (new Date() - createdDate) / (1000 * 3600 * 24);
      return daysSince > 7 && c.status !== 'CLOSED' && c.status !== 'RESOLVED';
    }).length,
  };

  const openStatusUpdate = (complaint) => {
    setSelected(complaint);
    setNotes("");
    statusModal.onOpen();
  };

  const handleStatusUpdate = async () => {
    const next = getNextStatus(selected.status);
    if (!next) return;
    setAct(true);
    try {
      await complaintAPI.updateStatus({
        complaint_id: selected.complaint_id,
        status: next,
        notes: notes || undefined,
      });
      toast({ 
        title: `Status updated successfully!`, 
        description: `Marked as ${next.replace(/_/g, " ")}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      statusModal.onClose();
      load();
    } catch (err) {
      toast({ 
        title: err.response?.data?.message || "Failed to update status", 
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setAct(false);
    }
  };

  const getPriorityColor = (priority) => {
    const colors = {
      LOW: "green",
      MEDIUM: "yellow",
      HIGH: "orange",
      CRITICAL: "red"
    };
    return colors[priority] || "gray";
  };

  const getStatusIcon = (status) => {
    switch(status) {
      case 'IN_PROGRESS': return FaSpinner;
      case 'RESOLVED': return FaCheckCircle;
      case 'RESOLVED_PENDING_CONFIRMATION': return FaClock;
      default: return FaClock;
    }
  };

  return (
    <Box minH="100vh" bg="gray.50" py={8}>
      <Container maxW="1400px">
        <MotionBox
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Header */}
          <Flex 
            direction={{ base: "column", md: "row" }} 
            justify="space-between" 
            align={{ base: "stretch", md: "center" }}
            mb={6}
            gap={4}
          >
            <Box>
              <Heading size="lg" color="blue.700" mb={2}>
                Assigned to Me
              </Heading>
              <Text color="gray.600">
                Track and manage complaints assigned to you
              </Text>
            </Box>
           
          </Flex>

          {/* Statistics Cards */}
          <SimpleGrid columns={{ base: 2, md: 5 }} spacing={4} mb={6}>
            {[
              { label: "Total Assigned", value: stats.total, color: "blue", icon: FaUserCheck },
              { label: "Pending", value: stats.pending, color: "orange", icon: FaClock },
              { label: "In Progress", value: stats.inProgress, color: "purple", icon: FaSpinner },
              { label: "Resolved", value: stats.resolved, color: "green", icon: FaCheckCircle },
              { label: "Overdue", value: stats.overdue, color: "red", icon: FaExclamationTriangle },
            ].map(({ label, value, color, icon }, idx) => (
              <MotionCard
                key={label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                whileHover={{ scale: 1.02 }}
                bg="white"
                p={4}
                borderRadius="lg"
                boxShadow="sm"
                borderLeft="4px solid"
                borderLeftColor={`${color}.400`}
              >
                <Stat>
                  <Flex justify="space-between" align="center">
                    <StatLabel fontSize="sm" color="gray.600">{label}</StatLabel>
                    <Icon as={icon} color={`${color}.500`} boxSize={5} />
                  </Flex>
                  <StatNumber fontSize="2xl" color={`${color}.600`}>
                    {value}
                  </StatNumber>
                  <StatHelpText fontSize="xs" mb={0}>
                    complaints
                  </StatHelpText>
                </Stat>
              </MotionCard>
            ))}
          </SimpleGrid>

          {/* Filters Section */}
          <Card bg={cardBg} p={4} mb={6} borderRadius="lg" boxShadow="sm">
            <Flex 
              direction={{ base: "column", md: "row" }} 
              gap={4}
              align={{ base: "stretch", md: "center" }}
            >
              <InputGroup flex={2}>
                <InputLeftElement pointerEvents="none">
                  <Icon as={FaSearch} color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search by title, complaint number, or raised by..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  borderRadius="full"
                  _focus={{ borderColor: "blue.400", boxShadow: "0 0 0 1px blue.400" }}
                />
              </InputGroup>

              <HStack spacing={2} flex={1}>
                <Select
                  placeholder="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatus(e.target.value)}
                  w={{ base: "100%", md: "220px" }}
                  borderRadius="full"
                  _focus={{ borderColor: "blue.400" }}
                >
                  {COMPLAINT_STATUSES.map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
                  ))}
                </Select>
              </HStack>

              {(statusFilter || searchQuery) && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => { 
                    setStatus("");
                    setSearchQuery("");
                  }}
                  borderRadius="full"
                >
                  Clear Filters
                </Button>
              )}
            </Flex>
          </Card>

          {/* Table Section */}
          {loading ? (
            <Flex justify="center" align="center" h="400px">
              <Spinner size="xl" thickness="4px" speed="0.65s" color="blue.500" />
            </Flex>
          ) : filteredComplaints.length === 0 ? (
            <MotionBox
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              textAlign="center"
              py={12}
            >
              <Alert status="info" borderRadius="lg" maxW="500px" mx="auto">
                <AlertIcon />
                <Box>
                  <AlertTitle>No complaints assigned!</AlertTitle>
                  <AlertDescription>
                    {searchQuery || statusFilter 
                      ? "Try adjusting your filters or search criteria."
                      : "You don't have any assigned complaints at the moment."}
                  </AlertDescription>
                </Box>
              </Alert>
            </MotionBox>
          ) : (
            <>
              <TableContainer
                borderRadius="lg"
                overflowX="auto"
                bg={cardBg}
                boxShadow="sm"
              >
                <Table variant="simple" size={{ base: "sm", md: "md" }}>
                  <Thead bg="gray.50">
                    <Tr>
                      <Th>Complaint No.</Th>
                      <Th>Title</Th>
                      <Th display={{ base: "none", md: "table-cell" }}>Category</Th>
                      <Th>Priority</Th>
                      <Th>Status</Th>
                      <Th display={{ base: "none", lg: "table-cell" }}>Raised By</Th>
                      <Th display={{ base: "none", md: "table-cell" }}>Date</Th>
                      <Th textAlign="center">Attach</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    <AnimatePresence>
                      {currentComplaints.map((c, index) => {
                        const next = getNextStatus(c.status);
                        const daysSince = Math.floor((new Date() - new Date(c.created_at)) / (1000 * 3600 * 24));
                        const isOverdue = daysSince > 7 && c.status !== 'CLOSED' && c.status !== 'RESOLVED';
                        
                        return (
                          <MotionTr
                            key={c.complaint_id}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            transition={{ delay: index * 0.05 }}
                            _hover={{ bg: hoverBg, cursor: "pointer" }}
                            onClick={() => navigate(`/complaints/${c.complaint_id}`)}
                            bg={isOverdue ? "red.50" : "transparent"}
                          >
                            <Td>
                              <Text fontFamily="mono" fontSize="xs" color="blue.700" fontWeight="semibold">
                                {c.complaint_number || `#${c.complaint_id}`}
                              </Text>
                              {isOverdue && (
                                <Tooltip label={`Overdue by ${daysSince - 7} days`}>
                                  <Badge colorScheme="red" size="xs" ml={1}>Overdue</Badge>
                                </Tooltip>
                              )}
                            </Td>
                            <Td>
                              <Text fontWeight="medium" noOfLines={1}>
                                {c.title}
                              </Text>
                            </Td>
                            <Td display={{ base: "none", md: "table-cell" }}>
                              <Badge variant="outline" colorScheme="blue" borderRadius="full">
                                {c.category}
                              </Badge>
                            </Td>
                            <Td>
                              <Badge 
                                colorScheme={getPriorityColor(c.priority)}
                                px={2}
                                py={1}
                                borderRadius="full"
                              >
                                {c.priority}
                              </Badge>
                            </Td>
                            <Td>
                              <HStack spacing={1}>
                                <Icon 
                                  as={getStatusIcon(c.status)} 
                                  color={STATUS_COLOR[c.status] === "green" ? "green.500" : 
                                         STATUS_COLOR[c.status] === "purple" ? "purple.500" : "orange.500"}
                                  boxSize={3}
                                />
                                <Badge colorScheme={STATUS_COLOR[c.status]} borderRadius="full">
                                  {c.status.replace(/_/g, " ")}
                                </Badge>
                              </HStack>
                            </Td>
                            <Td display={{ base: "none", lg: "table-cell" }}>
                              <HStack spacing={2}>
                                <Avatar size="xs" name={c.raised_by_name} />
                                <Text fontSize="sm">{c.raised_by_name}</Text>
                              </HStack>
                            </Td>
                            <Td display={{ base: "none", md: "table-cell" }}>
                              <Tooltip label={`Created ${daysSince} days ago`}>
                                <HStack spacing={1}>
                                  <Icon as={FaCalendarAlt} boxSize={3} color="gray.500" />
                                  <Text fontSize="sm">{new Date(c.created_at).toLocaleDateString()}</Text>
                                </HStack>
                              </Tooltip>
                            </Td>
                            <Td textAlign="center">
                              {c.attachment_count > 0 && (
                                <Tooltip label={`${c.attachment_count} image(s)`}>
                                  <HStack spacing={1} color="blue.500" justify="center">
                                    <Icon as={FaPaperclip} boxSize={3} />
                                    <Text fontSize="xs">{c.attachment_count}</Text>
                                  </HStack>
                                </Tooltip>
                              )}
                            </Td>
                            <Td>
                              <HStack spacing={1}>
                                <Tooltip label="View Details">
                                  <IconButton
                                    size="xs"
                                    icon={<FaArrowRight />}
                                    colorScheme="blue"
                                    variant="ghost"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigate(`/complaints/${c.complaint_id}`);
                                    }}
                                    aria-label="View details"
                                  />
                                </Tooltip>
                                {next && next !== "CLOSED" && (
                                  <Tooltip label={next === "IN_PROGRESS" ? "Start Working" : "Mark as Resolved"}>
                                    <IconButton
                                      size="xs"
                                      icon={next === "IN_PROGRESS" ? <FaPlay /> : <FaCheckCircle />}
                                      colorScheme="green"
                                      variant="solid"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openStatusUpdate(c);
                                      }}
                                      aria-label="Update status"
                                      borderRadius="full"
                                    />
                                  </Tooltip>
                                )}
                              </HStack>
                            </Td>
                          </MotionTr>
                        );
                      })}
                    </AnimatePresence>
                  </Tbody>
                </Table>
              </TableContainer>

              {/* Pagination */}
              {totalPages > 1 && (
                <Flex 
                  justify="space-between" 
                  align="center" 
                  mt={6}
                  direction={{ base: "column", sm: "row" }}
                  gap={4}
                >
                  <Text fontSize="sm" color="gray.600">
                    Showing {startIndex + 1} to {Math.min(endIndex, filteredComplaints.length)} of {filteredComplaints.length} complaints
                  </Text>
                  <HStack spacing={2}>
                    <Button
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      isDisabled={currentPage === 1}
                      leftIcon={<FaChevronLeft />}
                      variant="outline"
                      borderRadius="full"
                    >
                      Previous
                    </Button>
                    <HStack spacing={1}>
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (currentPage <= 3) {
                          pageNum = i + 1;
                        } else if (currentPage >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = currentPage - 2 + i;
                        }
                        
                        return (
                          <Button
                            key={pageNum}
                            size="sm"
                            onClick={() => setCurrentPage(pageNum)}
                            colorScheme={currentPage === pageNum ? "blue" : "gray"}
                            variant={currentPage === pageNum ? "solid" : "outline"}
                            borderRadius="full"
                            minW="40px"
                          >
                            {pageNum}
                          </Button>
                        );
                      })}
                    </HStack>
                    <Button
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                      isDisabled={currentPage === totalPages}
                      rightIcon={<FaChevronRight />}
                      variant="outline"
                      borderRadius="full"
                    >
                      Next
                    </Button>
                  </HStack>
                </Flex>
              )}
            </>
          )}
        </MotionBox>
      </Container>

      {/* Status Update Modal */}
      <Modal isOpen={statusModal.isOpen} onClose={statusModal.onClose} isCentered size="md">
        <ModalOverlay backdropFilter="blur(10px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader bgGradient="linear(to-r, green.600, blue.600)" color="white" borderTopRadius="2xl">
            <HStack>
              <Icon as={FaCheckCircle} />
              <Text>Update Complaint Status</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={6}>
            {selected && (
              <VStack align="stretch" spacing={4}>
                <Box p={3} bg="gray.50" borderRadius="lg">
                  <Text fontSize="sm" color="gray.600" mb={1}>Complaint #{selected.complaint_number || `#${selected.complaint_id}`}</Text>
                  <Text fontWeight="bold">{selected.title}</Text>
                </Box>
                
                <Box>
                  <Text fontSize="sm" fontWeight="semibold" mb={2}>Status Update</Text>
                  <Flex align="center" justify="space-between" p={3} bg="blue.50" borderRadius="lg">
                    <Box textAlign="center">
                      <Text fontSize="xs" color="gray.600">Current</Text>
                      <Badge colorScheme={STATUS_COLOR[selected.status]} fontSize="sm" mt={1}>
                        {selected.status?.replace(/_/g, " ")}
                      </Badge>
                    </Box>
                    <Icon as={FaArrowRight} color="blue.500" />
                    <Box textAlign="center">
                      <Text fontSize="xs" color="gray.600">Next</Text>
                      <Badge colorScheme={STATUS_COLOR[getNextStatus(selected.status)]} fontSize="sm" mt={1}>
                        {getNextStatus(selected.status)?.replace(/_/g, " ")}
                      </Badge>
                    </Box>
                  </Flex>
                </Box>

                <FormControl>
                  <FormLabel fontSize="sm">Work Notes (Optional)</FormLabel>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add details about the work done, resolution steps, or any relevant notes..."
                    size="md"
                    rows={4}
                    borderRadius="lg"
                    _focus={{ borderColor: "blue.400", boxShadow: "0 0 0 1px blue.400" }}
                  />
                </FormControl>

                <Progress 
                  value={
                    selected.status === 'IN_PROGRESS' ? 60 :
                    selected.status === 'OPEN' ? 20 : 0
                  } 
                  size="sm" 
                  colorScheme="green"
                  borderRadius="full"
                />
              </VStack>
            )}
          </ModalBody>
          <ModalFooter gap={3}>
            <Button variant="ghost" onClick={statusModal.onClose} borderRadius="full">
              Cancel
            </Button>
            <Button
              colorScheme="green"
              onClick={handleStatusUpdate}
              isLoading={actionLoading}
              leftIcon={getNextStatus(selected?.status) === "IN_PROGRESS" ? <FaPlay /> : <FaCheckCircle />}
              borderRadius="full"
            >
              Confirm {getNextStatus(selected?.status)?.replace(/_/g, " ")}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default AssignedComplaints;