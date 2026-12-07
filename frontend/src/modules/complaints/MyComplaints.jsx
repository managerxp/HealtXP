import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Button, Table, Thead, Tbody, Tr, Th, Td, Badge,
  Heading, HStack, Select, Text, Spinner, TableContainer, Icon, Tooltip,
  Flex, InputGroup, InputLeftElement, Input, Container, Card,
  useColorModeValue, Menu, MenuButton, MenuList, MenuItem,
  IconButton, Alert, AlertIcon, AlertTitle, AlertDescription,
  SimpleGrid, Stat, StatLabel, StatNumber, StatHelpText,
  Progress, useDisclosure, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalBody, ModalCloseButton,VStack
} from "@chakra-ui/react";
import { 
  FaPaperclip, FaSearch, FaFilter, FaDownload, 
  FaEye, FaChevronLeft, FaChevronRight, FaChartLine,
  FaClock, FaCheckCircle, FaTimesCircle, FaSpinner
} from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";
import { complaintAPI } from "../../utils/api";
import {
  COMPLAINT_STATUSES,
  STATUS_COLORS as STATUS_COLOR,
  PRIORITY_COLORS as PRIORITY_COLOR,
} from "./complaintConstants";

const MotionBox = motion(Box);
const MotionTr = motion(Tr);

const ITEMS_PER_PAGE = 10;

const MyComplaints = () => {
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatus] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const { isOpen, onOpen, onClose } = useDisclosure();

  // Colors
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.100", "gray.700");
  const hoverBg = useColorModeValue("gray.50", "gray.700");

  const load = async () => {
    setLoading(true);
    try {
      const res = await complaintAPI.getAll({ 
        view: "my", 
        ...(statusFilter ? { status: statusFilter } : {}) 
      });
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
    complaint.category?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Pagination calculations
  const totalPages = Math.ceil(filteredComplaints.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const currentComplaints = filteredComplaints.slice(startIndex, endIndex);

  // Statistics
  const stats = {
    total: complaints.length,
    pending: complaints.filter(c => c.status === 'PENDING' || c.status === 'IN_PROGRESS').length,
    resolved: complaints.filter(c => c.status === 'RESOLVED').length,
    closed: complaints.filter(c => c.status === 'CLOSED').length,
  };

  const handleViewDetails = (complaint) => {
    setSelectedComplaint(complaint);
    onOpen();
  };

  const getStatusIcon = (status) => {
    switch(status) {
      case 'RESOLVED': return FaCheckCircle;
      case 'CLOSED': return FaTimesCircle;
      case 'PENDING': return FaClock;
      default: return FaSpinner;
    }
  };

  const MotionTableContainer = motion(TableContainer);

  return (
    <Box minH="100vh" bg="gray.50" py={8}>
      <Container maxW="1400px">
        <MotionBox
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Header Section */}
          <Flex 
            direction={{ base: "column", md: "row" }} 
            justify="space-between" 
            align={{ base: "stretch", md: "center" }}
            mb={6}
            gap={4}
          >
            <Box>
              <Heading size="lg" color="blue.700" mb={2}>
                My Complaints
              </Heading>
              <Text color="gray.600">
                Track and manage all your complaints in one place
              </Text>
            </Box>
            <Button
              colorScheme="blue"
              size="lg"
              onClick={() => navigate("/complaints/create")}
              leftIcon={<Icon as={FaPaperclip} />}
              borderRadius="full"
              _hover={{ transform: "translateY(-2px)", boxShadow: "lg" }}
              transition="all 0.2s"
            >
              Raise New Complaint
            </Button>
          </Flex>

          {/* Statistics Cards */}
          <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={6}>
            <MotionBox
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card bg="white" p={4} borderRadius="lg" boxShadow="sm">
                <Stat>
                  <StatLabel color="gray.600">Total Complaints</StatLabel>
                  <StatNumber fontSize="2xl">{stats.total}</StatNumber>
                  <StatHelpText>
                    <Icon as={FaChartLine} mr={1} /> All time
                  </StatHelpText>
                </Stat>
              </Card>
            </MotionBox>

            <MotionBox
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card bg="white" p={4} borderRadius="lg" boxShadow="sm">
                <Stat>
                  <StatLabel color="orange.600">Pending / In Progress</StatLabel>
                  <StatNumber color="orange.600" fontSize="2xl">{stats.pending}</StatNumber>
                  <StatHelpText>
                    Awaiting resolution
                  </StatHelpText>
                </Stat>
              </Card>
            </MotionBox>

            <MotionBox
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Card bg="white" p={4} borderRadius="lg" boxShadow="sm">
                <Stat>
                  <StatLabel color="green.600">Resolved</StatLabel>
                  <StatNumber color="green.600" fontSize="2xl">{stats.resolved}</StatNumber>
                  <StatHelpText>
                    Completed successfully
                  </StatHelpText>
                </Stat>
              </Card>
            </MotionBox>

            <MotionBox
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <Card bg="white" p={4} borderRadius="lg" boxShadow="sm">
                <Stat>
                  <StatLabel color="gray.600">Closed</StatLabel>
                  <StatNumber fontSize="2xl">{stats.closed}</StatNumber>
                  <StatHelpText>
                    Archived
                  </StatHelpText>
                </Stat>
              </Card>
            </MotionBox>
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
                  placeholder="Search by title, complaint number, or category..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  borderRadius="full"
                />
              </InputGroup>

              <HStack spacing={2} flex={1}>
                <Select
                  placeholder="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatus(e.target.value)}
                  w={{ base: "100%", md: "200px" }}
                  borderRadius="full"
                >
                  {COMPLAINT_STATUSES.map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
                  ))}
                </Select>
                {statusFilter && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setStatus("")}
                    borderRadius="full"
                  >
                    Clear
                  </Button>
                )}
              </HStack>

              <Button
                variant="outline"
                leftIcon={<FaDownload />}
                borderRadius="full"
                isDisabled={complaints.length === 0}
              >
                Export
              </Button>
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
                    {searchQuery || statusFilter 
                      ? "Try adjusting your filters or search criteria."
                      : "Click the 'Raise New Complaint' button to get started."}
                  </AlertDescription>
                </Box>
              </Alert>
            </MotionBox>
          ) : (
            <>
              <MotionTableContainer
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 }}
                borderRadius="lg"
                overflowX="auto"
              >
                <Table variant="simple" size={{ base: "sm", md: "md" }}>
                  <Thead bg="gray.50">
                    <Tr>
                      <Th>Complaint No.</Th>
                      <Th>Title</Th>
                      <Th display={{ base: "none", md: "table-cell" }}>Category</Th>
                      <Th>Priority</Th>
                      <Th>Status</Th>
                      <Th display={{ base: "none", lg: "table-cell" }}>Assigned To</Th>
                      <Th display={{ base: "none", md: "table-cell" }}>Date</Th>
                      <Th textAlign="center">Attachments</Th>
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
                          <Td fontFamily="mono" fontSize="xs" color="blue.700" fontWeight="semibold">
                            {c.complaint_number || `#${c.complaint_id}`}
                          </Td>
                          <Td>
                            <Text fontWeight="medium" noOfLines={1}>
                              {c.title}
                            </Text>
                          </Td>
                          <Td display={{ base: "none", md: "table-cell" }}>
                            <Badge variant="outline" colorScheme="blue">
                              {c.category}
                            </Badge>
                          </Td>
                          <Td>
                            <Badge 
                              colorScheme={PRIORITY_COLOR[c.priority]}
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
                                       STATUS_COLOR[c.status] === "red" ? "red.500" : "orange.500"}
                                boxSize={3}
                              />
                              <Badge colorScheme={STATUS_COLOR[c.status]}>
                                {c.status.replace(/_/g, " ")}
                              </Badge>
                            </HStack>
                          </Td>
                          <Td display={{ base: "none", lg: "table-cell" }}>
                            <Text fontSize="sm" color="gray.600">
                              {c.assigned_to_name || "—"}
                            </Text>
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
                            <Button
                              size="xs"
                              colorScheme="blue"
                              variant="ghost"
                              leftIcon={<FaEye />}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleViewDetails(c);
                              }}
                              _hover={{ transform: "scale(1.05)" }}
                              transition="all 0.2s"
                            >
                              Quick View
                            </Button>
                          </Td>
                        </MotionTr>
                      ))}
                    </AnimatePresence>
                  </Tbody>
                </Table>
              </MotionTableContainer>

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

      {/* Quick View Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
        <ModalOverlay backdropFilter="blur(10px)" />
        <ModalContent>
          <ModalHeader bg="blue.600" color="white" borderTopRadius="lg">
            Complaint Details
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={6}>
            {selectedComplaint && (
              <VStack align="stretch" spacing={4}>
                <Box>
                  <Text fontWeight="bold" color="gray.600" fontSize="sm">Complaint Number</Text>
                  <Text fontSize="lg" fontWeight="semibold" fontFamily="mono">
                    {selectedComplaint.complaint_number || `#${selectedComplaint.complaint_id}`}
                  </Text>
                </Box>
                <Box>
                  <Text fontWeight="bold" color="gray.600" fontSize="sm">Title</Text>
                  <Text>{selectedComplaint.title}</Text>
                </Box>
                <Box>
                  <Text fontWeight="bold" color="gray.600" fontSize="sm">Description</Text>
                  <Text noOfLines={3}>{selectedComplaint.description}</Text>
                </Box>
                <SimpleGrid columns={2} spacing={4}>
                  <Box>
                    <Text fontWeight="bold" color="gray.600" fontSize="sm">Category</Text>
                    <Badge colorScheme="blue">{selectedComplaint.category}</Badge>
                  </Box>
                  <Box>
                    <Text fontWeight="bold" color="gray.600" fontSize="sm">Priority</Text>
                    <Badge colorScheme={PRIORITY_COLOR[selectedComplaint.priority]}>
                      {selectedComplaint.priority}
                    </Badge>
                  </Box>
                </SimpleGrid>
                <Box>
                  <Text fontWeight="bold" color="gray.600" fontSize="sm">Status</Text>
                  <Badge colorScheme={STATUS_COLOR[selectedComplaint.status]} size="lg">
                    {selectedComplaint.status.replace(/_/g, " ")}
                  </Badge>
                </Box>
                {selectedComplaint.assigned_to_name && (
                  <Box>
                    <Text fontWeight="bold" color="gray.600" fontSize="sm">Assigned To</Text>
                    <Text>{selectedComplaint.assigned_to_name}</Text>
                  </Box>
                )}
                <Progress 
                  value={
                    selectedComplaint.status === 'RESOLVED' ? 100 :
                    selectedComplaint.status === 'IN_PROGRESS' ? 60 :
                    selectedComplaint.status === 'PENDING' ? 20 : 0
                  } 
                  size="sm" 
                  colorScheme="green"
                  borderRadius="full"
                />
              </VStack>
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default MyComplaints;