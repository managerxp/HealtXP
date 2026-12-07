import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Button, Table, Thead, Tbody, Tr, Th, Td, Badge, Heading,
  HStack, Select, Text, Spinner, TableContainer, Modal, ModalOverlay,
  ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  useDisclosure, useToast, VStack, FormControl, FormLabel, Stat,
  StatLabel, StatNumber, SimpleGrid, StatHelpText, Icon, Tooltip,
  Flex, InputGroup, InputLeftElement, Input, Container, Card,
  useColorModeValue, IconButton, Menu, MenuButton, MenuList, MenuItem,
  Alert, AlertIcon, AlertTitle, AlertDescription, Progress,
  Avatar, AvatarBadge, Tag, TagLabel, TagLeftIcon,
} from "@chakra-ui/react";
import { 
  FaPaperclip, FaSearch, FaFilter, FaUserCheck, FaEye, 
  FaChevronLeft, FaChevronRight, FaChartLine, FaClock,
  FaCheckCircle, FaSpinner, FaUserCircle, FaEnvelope,
  FaPhone, FaCalendarAlt, FaExclamationTriangle
} from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";
import { complaintAPI } from "../../utils/api";
import {
  COMPLAINT_STATUSES,
  COMPLAINT_CATEGORIES,
  STATUS_COLORS   as STATUS_COLOR,
  PRIORITY_COLORS as PRIORITY_COLOR,
} from "./complaintConstants";

const MotionBox = motion(Box);
const MotionTr = motion(Tr);
const MotionCard = motion(Card);

const ITEMS_PER_PAGE = 10;

const AdminComplaints = () => {
  const navigate      = useNavigate();
  const toast         = useToast();
  const assignModal   = useDisclosure();
  const detailsModal  = useDisclosure();

  const [complaints, setComplaints]   = useState([]);
  const [employees, setEmployees]     = useState([]);
  const [loading, setLoading]         = useState(true);
  const [statusFilter, setStatus]     = useState("");
  const [categoryFilter, setCategory] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected]       = useState(null);
  const [assignTo, setAssignTo]       = useState("");
  const [actionLoading, setAct]       = useState(false);

  // Colors
  const cardBg = useColorModeValue("white", "gray.800");
  const hoverBg = useColorModeValue("gray.50", "gray.700");

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter)   params.status   = statusFilter;
      if (categoryFilter) params.category = categoryFilter;
      const [cRes, eRes] = await Promise.all([
        complaintAPI.getAll(params),
        complaintAPI.getEmployees(),
      ]);
      setComplaints(cRes.data.data);
      setEmployees(eRes.data.data);
      setCurrentPage(1);
    } catch {
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [statusFilter, categoryFilter]);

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

  // Summary counts
  const counts = complaints.reduce((acc, c) => {
    acc[c.status] = (acc[c.status] || 0) + 1;
    return acc;
  }, {});

  const openAssign = (complaint) => {
    setSelected(complaint);
    setAssignTo(complaint.assigned_to || "");
    assignModal.onOpen();
  };

  const openDetails = (complaint) => {
    setSelected(complaint);
    detailsModal.onOpen();
  };

  const handleAssign = async () => {
    if (!assignTo) return;
    setAct(true);
    try {
      await complaintAPI.assign({ complaint_id: selected.complaint_id, assigned_to: Number(assignTo) });
      toast({ 
        title: "Complaint assigned successfully", 
        description: `Assigned to employee ID: ${assignTo}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      assignModal.onClose();
      load();
    } catch (err) {
      toast({ 
        title: err.response?.data?.message || "Assignment failed", 
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setAct(false);
    }
  };

  const getStatusIcon = (status) => {
    switch(status) {
      case 'RESOLVED': return FaCheckCircle;
      case 'CLOSED': return FaCheckCircle;
      case 'IN_PROGRESS': return FaSpinner;
      default: return FaClock;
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
                Complaint Management
              </Heading>
              <Text color="gray.600">
                Monitor and manage all complaints across the organization
              </Text>
            </Box>
            
          </Flex>

          {/* Summary Cards */}
          <SimpleGrid columns={{ base: 1, sm: 2, md: 5 }} spacing={4} mb={6}>
            {[
              { label: "Open", status: "OPEN", color: "red", icon: FaClock },
              { label: "In Progress", status: "IN_PROGRESS", color: "orange", icon: FaSpinner },
              { label: "Resolved", status: "RESOLVED", color: "blue", icon: FaCheckCircle },
              { label: "Pending OTP", status: "RESOLVED_PENDING_CONFIRMATION", color: "purple", icon: FaEnvelope },
              { label: "Closed", status: "CLOSED", color: "green", icon: FaCheckCircle },
            ].map(({ label, status, color, icon }, idx) => (
              <MotionCard
                key={status}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                whileHover={{ scale: 1.02 }}
                bg="white"
                p={4}
                borderRadius="lg"
                boxShadow="sm"
                cursor="pointer"
                onClick={() => setStatus(status === statusFilter ? "" : status)}
                opacity={statusFilter && statusFilter !== status ? 0.6 : 1}
                borderLeft="4px solid"
                borderLeftColor={`${color}.400`}
                _hover={{ boxShadow: "md" }}
              >
                <Stat>
                  <Flex justify="space-between" align="center">
                    <StatLabel fontSize="sm" color="gray.600">{label}</StatLabel>
                    <Icon as={icon} color={`${color}.500`} boxSize={5} />
                  </Flex>
                  <StatNumber fontSize="2xl" color={`${color}.600`}>
                    {counts[status] || 0}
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
                  placeholder="Status"
                  value={statusFilter}
                  onChange={(e) => setStatus(e.target.value)}
                  w={{ base: "100%", md: "180px" }}
                  borderRadius="full"
                  _focus={{ borderColor: "blue.400" }}
                >
                  {COMPLAINT_STATUSES.map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g," ")}</option>
                  ))}
                </Select>

                <Select
                  placeholder="Category"
                  value={categoryFilter}
                  onChange={(e) => setCategory(e.target.value)}
                  w={{ base: "100%", md: "160px" }}
                  borderRadius="full"
                  _focus={{ borderColor: "blue.400" }}
                >
                  {COMPLAINT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </HStack>

              {(statusFilter || categoryFilter || searchQuery) && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => { 
                    setStatus(""); 
                    setCategory("");
                    setSearchQuery("");
                  }}
                  borderRadius="full"
                >
                  Clear All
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
                  <AlertTitle>No complaints found!</AlertTitle>
                  <AlertDescription>
                    {searchQuery || statusFilter || categoryFilter 
                      ? "Try adjusting your filters or search criteria."
                      : "No complaints have been raised yet."}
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
                      <Th display={{ base: "none", xl: "table-cell" }}>Assigned To</Th>
                      <Th display={{ base: "none", md: "table-cell" }}>Date</Th>
                      <Th textAlign="center">Attach</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    <AnimatePresence>
                      {currentComplaints.map((c, index) => (
                        <MotionTr
                          key={c.complaint_id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 20 }}
                          transition={{ delay: index * 0.05 }}
                          _hover={{ bg: hoverBg, cursor: "pointer" }}
                          onClick={() => navigate(`/complaints/${c.complaint_id}`)}
                        >
                          <Td>
                            <Text fontFamily="mono" fontSize="xs" color="blue.700" fontWeight="semibold">
                              {c.complaint_number || `#${c.complaint_id}`}
                            </Text>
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
                                       STATUS_COLOR[c.status] === "red" ? "red.500" : 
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
                          <Td display={{ base: "none", xl: "table-cell" }}>
                            {c.assigned_to_name ? (
                              <HStack spacing={2}>
                                <Avatar size="xs" name={c.assigned_to_name} />
                                <Text fontSize="sm">{c.assigned_to_name}</Text>
                              </HStack>
                            ) : (
                              <Badge colorScheme="gray" borderRadius="full">Unassigned</Badge>
                            )}
                          </Td>
                          <Td display={{ base: "none", md: "table-cell" }}>
                            <Text fontSize="sm">
                              {new Date(c.created_at).toLocaleDateString()}
                            </Text>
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
                              <Tooltip label="Quick View">
                                <IconButton
                                  size="xs"
                                  icon={<FaEye />}
                                  colorScheme="blue"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openDetails(c);
                                  }}
                                  aria-label="Quick view"
                                />
                              </Tooltip>
                              {c.status !== "CLOSED" && (
                                <Tooltip label="Assign">
                                  <IconButton
                                    size="xs"
                                    icon={<FaUserCheck />}
                                    colorScheme="green"
                                    variant="ghost"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openAssign(c);
                                    }}
                                    aria-label="Assign complaint"
                                  />
                                </Tooltip>
                              )}
                            </HStack>
                          </Td>
                        </MotionTr>
                      ))}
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

      {/* Assign Modal */}
      <Modal isOpen={assignModal.isOpen} onClose={assignModal.onClose} isCentered size="md">
        <ModalOverlay backdropFilter="blur(10px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader bgGradient="linear(to-r, green.600, blue.600)" color="white" borderTopRadius="2xl">
            <HStack>
              <Icon as={FaUserCheck} />
              <Text>Assign Complaint</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={6}>
            <VStack align="stretch" spacing={4}>
              <Box p={3} bg="gray.50" borderRadius="lg">
                <Text fontSize="sm" color="gray.600" mb={1}>Complaint #</Text>
                <Text fontWeight="bold" fontFamily="mono">
                  {selected?.complaint_number || `#${selected?.complaint_id}`}
                </Text>
                <Text fontSize="sm" color="gray.600" mt={2}>{selected?.title}</Text>
              </Box>
              
              <FormControl isRequired>
                <FormLabel fontWeight="semibold">Assign To</FormLabel>
                <Select
                  placeholder="Select employee"
                  value={assignTo}
                  onChange={(e) => setAssignTo(e.target.value)}
                  size="lg"
                  borderRadius="lg"
                  _focus={{ borderColor: "blue.400", boxShadow: "0 0 0 1px blue.400" }}
                >
                  {employees.map((e) => (
                    <option key={e.employee_id} value={e.employee_id}>
                      {e.name} ({e.role || "Staff"}) - {e.department || "N/A"}
                    </option>
                  ))}
                </Select>
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter gap={3}>
            <Button variant="ghost" onClick={assignModal.onClose} borderRadius="full">
              Cancel
            </Button>
            <Button
              colorScheme="blue"
              onClick={handleAssign}
              isLoading={actionLoading}
              isDisabled={!assignTo}
              borderRadius="full"
              leftIcon={<FaUserCheck />}
            >
              Assign Complaint
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Quick View Modal */}
      <Modal isOpen={detailsModal.isOpen} onClose={detailsModal.onClose} size="lg" isCentered>
        <ModalOverlay backdropFilter="blur(10px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader bgGradient="linear(to-r, blue.600, purple.600)" color="white" borderTopRadius="2xl">
            <HStack>
              <Icon as={FaEye} />
              <Text>Complaint Details</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={6}>
            {selected && (
              <VStack align="stretch" spacing={4}>
                <SimpleGrid columns={2} spacing={4}>
                  <Box>
                    <Text fontWeight="bold" color="gray.600" fontSize="sm">Complaint Number</Text>
                    <Text fontFamily="mono" fontWeight="semibold">
                      {selected.complaint_number || `#${selected.complaint_id}`}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontWeight="bold" color="gray.600" fontSize="sm">Category</Text>
                    <Badge colorScheme="blue" borderRadius="full">{selected.category}</Badge>
                  </Box>
                </SimpleGrid>

                <Box>
                  <Text fontWeight="bold" color="gray.600" fontSize="sm">Title</Text>
                  <Text fontWeight="medium">{selected.title}</Text>
                </Box>

                <Box>
                  <Text fontWeight="bold" color="gray.600" fontSize="sm">Description</Text>
                  <Text noOfLines={3}>{selected.description}</Text>
                </Box>

                <SimpleGrid columns={2} spacing={4}>
                  <Box>
                    <Text fontWeight="bold" color="gray.600" fontSize="sm">Priority</Text>
                    <Badge colorScheme={getPriorityColor(selected.priority)} borderRadius="full">
                      {selected.priority}
                    </Badge>
                  </Box>
                  <Box>
                    <Text fontWeight="bold" color="gray.600" fontSize="sm">Status</Text>
                    <Badge colorScheme={STATUS_COLOR[selected.status]} borderRadius="full">
                      {selected.status.replace(/_/g, " ")}
                    </Badge>
                  </Box>
                </SimpleGrid>

                <SimpleGrid columns={2} spacing={4}>
                  <Box>
                    <Text fontWeight="bold" color="gray.600" fontSize="sm">Raised By</Text>
                    <HStack spacing={2} mt={1}>
                      <Avatar size="xs" name={selected.raised_by_name} />
                      <Text>{selected.raised_by_name}</Text>
                    </HStack>
                  </Box>
                  <Box>
                    <Text fontWeight="bold" color="gray.600" fontSize="sm">Assigned To</Text>
                    {selected.assigned_to_name ? (
                      <HStack spacing={2} mt={1}>
                        <Avatar size="xs" name={selected.assigned_to_name} />
                        <Text>{selected.assigned_to_name}</Text>
                      </HStack>
                    ) : (
                      <Badge colorScheme="gray" borderRadius="full">Unassigned</Badge>
                    )}
                  </Box>
                </SimpleGrid>

                <Box>
                  <Text fontWeight="bold" color="gray.600" fontSize="sm">Created Date</Text>
                  <HStack spacing={2} mt={1}>
                    <Icon as={FaCalendarAlt} color="gray.500" />
                    <Text>{new Date(selected.created_at).toLocaleString()}</Text>
                  </HStack>
                </Box>

                <Progress 
                  value={
                    selected.status === 'RESOLVED' ? 100 :
                    selected.status === 'IN_PROGRESS' ? 60 :
                    selected.status === 'RESOLVED_PENDING_CONFIRMATION' ? 80 :
                    selected.status === 'OPEN' ? 20 : 0
                  } 
                  size="sm" 
                  colorScheme="green"
                  borderRadius="full"
                  mt={2}
                />
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <Button 
              colorScheme="blue" 
              onClick={() => {
                detailsModal.onClose();
                navigate(`/complaints/${selected?.complaint_id}`);
              }}
              borderRadius="full"
            >
              View Full Details
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default AdminComplaints;