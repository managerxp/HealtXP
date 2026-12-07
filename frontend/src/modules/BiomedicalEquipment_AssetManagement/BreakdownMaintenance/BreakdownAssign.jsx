import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  Box,
  Button,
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
  Text,
  Stack,
  HStack,
  VStack,
  Select,
  Textarea,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  useToast,
  Input,
  InputGroup,
  InputLeftElement,
  Flex,
  IconButton,
  Progress,
  SimpleGrid,
  useColorModeValue,
} from "@chakra-ui/react";
import {
  SearchIcon,
  ChevronRightIcon,
  ChevronLeftIcon,
} from "@chakra-ui/icons";
import {
  FiUser,
  FiHardDrive,
  FiAlertCircle,
  FiFilter,
  FiClock,
  FiMapPin,
  FiRefreshCw,
  FiTool,
} from "react-icons/fi";
import { breakdownAPI, employeeAPI, vendormasterAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
const BreakdownAssign = () => {
  const toast = useToast();
  const { user } = useAuth();
  const { isOpen, onOpen, onClose } = useDisclosure();
 const hospital_id = user?.hospital_id;
  // States
  const [breakdowns, setBreakdowns] = useState([]);
  const [filteredBreakdowns, setFilteredBreakdowns] = useState([]);
  const [engineers, setEngineers] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [selectedBreakdown, setSelectedBreakdown] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  // Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const [isAssigning, setIsAssigning] = useState(false);

  const isMounted = useRef(true);

  const [assignForm, setAssignForm] = useState({
    assignment_type: "",
    assigned_to: "",
    remarks: "",
  });

  // Calculate pagination
  const totalPages = Math.ceil(filteredBreakdowns.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentBreakdowns = filteredBreakdowns.slice(startIndex, endIndex);

  // Colors
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.100", "gray.700");
  const hoverBg = useColorModeValue("gray.50", "gray.700");
  const primaryColor = "blue.500";

  /* ================= LOAD DATA ================= */
  const loadData = async () => {
    if (!isMounted.current) return;
    setIsLoading(true);
    try {
      const [brRes, empRes, vendorRes] = await Promise.all([
        breakdownAPI.getOpenBreakdowns(),
        employeeAPI.getAllEmployees(hospital_id),
        vendormasterAPI.getActiveVendors(),
      ]);
      if (!isMounted.current) return;
      setBreakdowns(brRes.data || []);
      setFilteredBreakdowns(brRes.data || []);
      setEngineers(empRes.data?.employees || []);
      setVendors(vendorRes?.data || []);
    } catch {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load data",
        status: "error",
        duration: 3000,
      });
    } finally {
      if (isMounted.current) setIsLoading(false);
    }
  };

  useEffect(() => {
    isMounted.current = true;
    loadData();
    return () => { isMounted.current = false; };
  }, []);

  /* ================= FILTER BREAKDOWNS ================= */
  useEffect(() => {
    let filtered = [...breakdowns];

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (br) =>
          br.complaint_no?.toLowerCase().includes(term) ||
          br.asset_name?.toLowerCase().includes(term) ||
          br.asset_code?.toLowerCase().includes(term)
      );
    }

    // Priority filter
    if (priorityFilter !== "All") {
      filtered = filtered.filter((br) => br.priority === priorityFilter);
    }

    setFilteredBreakdowns(filtered);
    setCurrentPage(1);
  }, [searchTerm, priorityFilter, breakdowns]);

  /* ================= OPEN MODAL ================= */
  const openAssignModal = (breakdown) => {
    setSelectedBreakdown(breakdown);
    setAssignForm({
      assignment_type: "",
      assigned_to: "",
      remarks: "",
    });
    onOpen();
  };

  /* ================= ASSIGN ================= */
  const handleAssign = async () => {
    if (!assignForm.assignment_type || !assignForm.assigned_to) {
      toast({
        title: "Please select assignment type and assignee",
        status: "warning",
        duration: 3000,
      });
      return;
    }

    try {
      setIsAssigning(true);
      const payload = {
        assignment_type: assignForm.assignment_type,
        assigned_to: assignForm.assigned_to,
        remarks: assignForm.remarks,
      };

      await breakdownAPI.assignBreakdown(selectedBreakdown.breakdown_id, payload);
      if (!isMounted.current) return;

      toast({
        title: "Breakdown assigned successfully",
        status: "success",
        duration: 3000,
      });

      onClose();
      loadData();
    } catch (err) {
      if (!isMounted.current) return;
      toast({
        title: "Assignment failed",
        description: err?.response?.data?.error || "Please try again",
        status: "error",
        duration: 3000,
      });
    } finally {
      if (isMounted.current) setIsAssigning(false);
    }
  };

  // Priority count
  const priorityCount = useMemo(() => {
    const counts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    breakdowns.forEach((br) => {
      if (counts.hasOwnProperty(br.priority)) {
        counts[br.priority]++;
      }
    });
    return counts;
  }, [breakdowns]);

  return (
    <Box p={4}>
      {/* Header */}
      <Flex justify="space-between" align="center" mb={6}>
        <Box>
          <Heading size="lg" mb={1} color="gray.700">Breakdown Assignment</Heading>
          <Text color="gray.500">Assign pending breakdowns to engineers or vendors</Text>
        </Box>
        <Button
          leftIcon={<FiRefreshCw />}
          colorScheme="blue"
          variant="outline"
          size="sm"
          onClick={loadData}
          isLoading={isLoading}
        >
          Refresh
        </Button>
      </Flex>

      {/* Stats Cards */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={6}>
        {[
          { label: "Total", value: breakdowns.length, color: "blue" },
          { label: "Critical", value: priorityCount.Critical, color: "red" },
          { label: "High", value: priorityCount.High, color: "orange" },
          { label: "Medium/Low", value: priorityCount.Medium + priorityCount.Low, color: "green" },
        ].map((stat) => (
          <Card key={stat.label} bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
            <CardBody py={4}>
              <VStack spacing={1} align="center">
                <Text fontSize="lg" fontWeight="bold" color={`${stat.color}.600`}>
                  {stat.value}
                </Text>
                <Text fontSize="sm" color="gray.600">{stat.label}</Text>
              </VStack>
            </CardBody>
          </Card>
        ))}
      </SimpleGrid>

      {/* Main Card */}
      <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="md">
        <CardHeader pb={4}>
          <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
            <Box>
              <Text fontWeight="600" fontSize="lg">Pending Breakdowns</Text>
              <Text fontSize="sm" color="gray.500">
                {filteredBreakdowns.length} issues requiring attention
              </Text>
            </Box>
            
            <HStack spacing={3}>
              <InputGroup size="md" width={{ base: "100%", md: "250px" }}>
                <InputLeftElement pointerEvents="none">
                  <SearchIcon color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search complaints..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  borderRadius="md"
                />
              </InputGroup>
              
              <Select
                size="md"
                width={{ base: "100%", md: "150px" }}
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                borderRadius="md"
              >
                <option value="All">All Priority</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </Select>
            </HStack>
          </Flex>
        </CardHeader>

        <CardBody pt={0}>
          {/* Table */}
          {isLoading ? (
            <Box py={10} textAlign="center">
              <Progress size="xs" isIndeterminate mb={4} width="60%" mx="auto" />
              <Text color="gray.500">Loading breakdowns...</Text>
            </Box>
          ) : currentBreakdowns.length === 0 ? (
            <Box py={10} textAlign="center">
              <FiAlertCircle size={40} style={{ margin: '0 auto 12px', color: '#CBD5E0' }} />
              <Text color="gray.500" mb={3}>No breakdowns found</Text>
              {(searchTerm || priorityFilter !== "All") && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setSearchTerm("");
                    setPriorityFilter("All");
                  }}
                >
                  Clear filters
                </Button>
              )}
            </Box>
          ) : (
            <>
              <Box overflowX="auto" borderRadius="md" border="1px" borderColor={borderColor}>
                <Table size="md">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th>Complaint</Th>
                      <Th>Asset</Th>
                      <Th>Priority</Th>
                      <Th>Location</Th>
                      <Th>Reported</Th>
                      <Th textAlign="right">Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {currentBreakdowns.map((br) => (
                      <Tr key={br.breakdown_id} _hover={{ bg: hoverBg }} transition="background 0.2s">
                        <Td>
                          <VStack align="start" spacing={1}>
                            <Text fontWeight="600">{br.complaint_no}</Text>
                            <Text fontSize="xs" color="gray.500">{br.breakdown_type}</Text>
                          </VStack>
                        </Td>
                        <Td>
                          <VStack align="start" spacing={1}>
                            <Text fontWeight="500">{br.asset_name}</Text>
                            <Text fontSize="xs" color="gray.500">{br.asset_code}</Text>
                          </VStack>
                        </Td>
                        <Td>
                          <Badge
                            colorScheme={
                              br.priority === "Critical" ? "red" :
                              br.priority === "High" ? "orange" :
                              br.priority === "Medium" ? "yellow" : "green"
                            }
                            fontSize="xs"
                            px={3}
                            py={1}
                            borderRadius="full"
                            variant="subtle"
                          >
                            {br.priority}
                          </Badge>
                        </Td>
                        <Td>
                          <VStack align="start" spacing={1}>
                            <HStack spacing={1}>
                              <FiMapPin size={12} />
                              <Text fontSize="sm">{br.building_name}</Text>
                            </HStack>
                            <Text fontSize="xs" color="gray.500">
                              {br.floor_name} • {br.ward_name}
                            </Text>
                          </VStack>
                        </Td>
                        <Td>
                          <VStack align="start" spacing={1}>
                            <Text fontSize="sm">
                              {new Date(br.reported_date).toLocaleDateString()}
                            </Text>
                            <HStack spacing={1}>
                              <FiClock size={12} />
                              <Text fontSize="xs" color="gray.500">
                                {new Date(br.reported_date).toLocaleTimeString([], { 
                                  hour: '2-digit', 
                                  minute: '2-digit' 
                                })}
                              </Text>
                            </HStack>
                          </VStack>
                        </Td>
                        <Td textAlign="right">
                          <Button
                            size="sm"
                            colorScheme="blue"
                            leftIcon={<FiUser />}
                            onClick={() => openAssignModal(br)}
                          >
                            Assign
                          </Button>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>

              {/* Pagination */}
              {totalPages > 1 && (
                <Flex justify="space-between" align="center" mt={6} pt={4} borderTop="1px" borderColor={borderColor}>
                  <Text fontSize="sm" color="gray.600">
                    Showing {startIndex + 1}-{Math.min(endIndex, filteredBreakdowns.length)} of {filteredBreakdowns.length}
                  </Text>
                  <HStack spacing={2}>
                    <IconButton
                      size="sm"
                      icon={<ChevronLeftIcon />}
                      aria-label="Previous page"
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      isDisabled={currentPage === 1}
                      variant="outline"
                    />
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) pageNum = i + 1;
                      else if (currentPage <= 3) pageNum = i + 1;
                      else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                      else pageNum = currentPage - 2 + i;
                      
                      return (
                        <Button
                          key={pageNum}
                          size="sm"
                          variant={currentPage === pageNum ? "solid" : "outline"}
                          colorScheme={currentPage === pageNum ? "blue" : "gray"}
                          onClick={() => setCurrentPage(pageNum)}
                        >
                          {pageNum}
                        </Button>
                      );
                    })}
                    <IconButton
                      size="sm"
                      icon={<ChevronRightIcon />}
                      aria-label="Next page"
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                      isDisabled={currentPage === totalPages}
                      variant="outline"
                    />
                  </HStack>
                </Flex>
              )}
            </>
          )}
        </CardBody>
      </Card>

      {/* Assign Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader pb={4} borderBottom="1px" borderColor={borderColor}>
            <HStack spacing={3}>
              <Box p={2} bg="blue.50" borderRadius="md">
                <FiHardDrive color="#3182CE" />
              </Box>
              <Box>
                <Text fontSize="lg" fontWeight="600">Assign Breakdown</Text>
                <Text fontSize="sm" color="gray.500">
                  {selectedBreakdown?.complaint_no} • {selectedBreakdown?.asset_name}
                </Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody py={6}>
            {selectedBreakdown && (
              <Stack spacing={6}>
                {/* Breakdown Details */}
                <Box p={4} bg="gray.50" borderRadius="md">
                  <Text fontWeight="600" fontSize="sm" color="gray.700" mb={3}>BREAKDOWN DETAILS</Text>
                  
                  <SimpleGrid columns={2} spacing={4} mb={4}>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Asset</Text>
                      <Text fontWeight="500">{selectedBreakdown.asset_name}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Priority</Text>
                      <Badge
                        colorScheme={
                          selectedBreakdown.priority === "Critical" ? "red" :
                          selectedBreakdown.priority === "High" ? "orange" :
                          selectedBreakdown.priority === "Medium" ? "yellow" : "green"
                        }
                        variant="subtle"
                      >
                        {selectedBreakdown.priority}
                      </Badge>
                    </Box>
                  </SimpleGrid>
                  
                  <Box mb={4}>
                    <Text fontSize="xs" color="gray.500">Location</Text>
                    <HStack spacing={1}>
                      <FiMapPin size={14} />
                      <Text fontSize="sm">
                        {selectedBreakdown.building_name}, {selectedBreakdown.floor_name}
                      </Text>
                    </HStack>
                    <Text fontSize="xs" color="gray.500" ml={5}>
                      {selectedBreakdown.ward_name}, {selectedBreakdown.room_name}
                    </Text>
                  </Box>

                  <Box>
                    <Text fontSize="xs" color="gray.500">Reported Issue</Text>
                    <Text fontSize="sm" mt={1}>
                      {selectedBreakdown.complaint_description || "No description provided"}
                    </Text>
                  </Box>
                </Box>

                {/* Assignment Form */}
                <Box>
                  <Text fontWeight="600" fontSize="sm" color="gray.700" mb={4}>ASSIGNMENT DETAILS</Text>
                  
                  <Stack spacing={4}>
                    <Box>
                      <Text fontSize="sm" fontWeight="500" mb={2}>Assignment Type</Text>
                      <Select
                        value={assignForm.assignment_type}
                        onChange={(e) =>
                          setAssignForm({
                            ...assignForm,
                            assignment_type: e.target.value,
                            assigned_to: "",
                          })
                        }
                        placeholder="Select type"
                        size="md"
                      >
                        <option value="Internal">Internal Engineer</option>
                        <option value="Vendor">External Vendor</option>
                      </Select>
                    </Box>

                    <Box>
                      <Text fontSize="sm" fontWeight="500" mb={2}>
                        {assignForm.assignment_type === "Vendor" ? "Select Vendor" : "Select Engineer"}
                      </Text>
                      <Select
                        value={assignForm.assigned_to}
                        onChange={(e) =>
                          setAssignForm({
                            ...assignForm,
                            assigned_to: e.target.value,
                          })
                        }
                        placeholder={`Select ${assignForm.assignment_type === "Vendor" ? "vendor" : "engineer"}`}
                        isDisabled={!assignForm.assignment_type}
                        size="md"
                      >
                        {assignForm.assignment_type === "Vendor"
                          ? vendors.map((v) => (
                              <option key={v.vendor_id} value={v.vendor_id}>
                                {v.vendor_name}
                              </option>
                            ))
                          : engineers.map((e) => (
                              <option key={e.employee_id} value={e.employee_id}>
                                {e.first_name} {e.last_name}
                              </option>
                            ))}
                      </Select>
                    </Box>

                    <Box>
                      <Text fontSize="sm" fontWeight="500" mb={2}>Remarks (Optional)</Text>
                      <Textarea
                        placeholder="Add any instructions or remarks..."
                        value={assignForm.remarks}
                        onChange={(e) =>
                          setAssignForm({
                            ...assignForm,
                            remarks: e.target.value,
                          })
                        }
                        size="md"
                        rows={3}
                      />
                    </Box>
                  </Stack>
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
                Cancel
              </Button>
              <Button
                colorScheme="blue"
                flex={1}
                onClick={handleAssign}
                isDisabled={!assignForm.assignment_type || !assignForm.assigned_to || isAssigning}
                isLoading={isAssigning}
                leftIcon={<FiUser />}
                size="md"
              >
                Confirm Assignment
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default BreakdownAssign;