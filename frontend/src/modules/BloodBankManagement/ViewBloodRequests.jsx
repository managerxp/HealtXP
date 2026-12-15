import React, { useState, useEffect } from "react";
import { AlertIcon } from "@chakra-ui/icons";
import {
  Box,
  Container,
  Heading,
  VStack,
  HStack,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Badge,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Text,
  Grid,
  GridItem,
  FormControl,
  FormLabel,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useToast,
  Flex,
  IconButton,
  Tooltip,
  Card,
  CardHeader,
  CardBody,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Textarea,
  RadioGroup,
  Radio,
  SimpleGrid,
  Alert,
} from "@chakra-ui/react";
import {
  SearchIcon,
  EditIcon,
  DeleteIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ViewIcon,
  CheckIcon,
  CloseIcon,
  TimeIcon,
  DownloadIcon,
} from "@chakra-ui/icons";
import { bloodManagementMasterAPI } from "../../utils/api";
import axios from "axios";
import { AddIcon } from "@chakra-ui/icons";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { useAuth } from "../../context/AuthContext";

const BloodRequestsManagement = () => {
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [formData, setFormData] = useState({
    inventory_id: "",
    request_id: "",
    // status: "",
  });
  const [allTestAdded, setAllTestAdded] = useState(false);

  const {
    isOpen: isDetailsOpen,
    onOpen: onDetailsOpen,
    onClose: onDetailsClose,
  } = useDisclosure();

  const {
    isOpen: isTestsModalOpen,
    onOpen: onTestsModalOpen,
    onClose: onTestsModalClose,
  } = useDisclosure();

  const {
    isOpen: isUpdateStatusOpen,
    onOpen: onUpdateStatusOpen,
    onClose: onUpdateStatusClose,
  } = useDisclosure();
  const [statusUpdateData, setStatusUpdateData] = useState({
    new_status: "",
    request_id: "",
    inventory_id: "",
    patient_id: "",
    issued_by_staff_id: "",
    remarks: "",
    casesheet_id: "",
  });
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || null;
  const [selectedTestId, setSelectedTestId] = useState("");
  const [testResults, setTestResults] = useState({});
  const [addedTests, setAddedTests] = useState([]);
  const [testsWithParams, setTestsWithParams] = useState([]);
  const [components, setComponents] = useState([]);

  const toast = useToast();

  // Function to open update status modal
  const handleOpenUpdateStatus = (request) => {
    setSelectedRequest(request);
    // Pre-fill data based on current status
    setStatusUpdateData({
      new_status: request.status,
      request_id: request.request_id,
      inventory_id: request.test_results?.inventory_id || "",
      patient_id: request.patient_id,
      casesheet_id: request.casesheet_id,
      issued_by_staff_id: user?.id,
      component_type: request.component_type,
      remarks: "",
    });
    onUpdateStatusOpen();
  };

  // Handle status update submission
  const handleStatusUpdateSubmit = async () => {
    if (!statusUpdateData.new_status) {
      toast({
        title: "Status required",
        description: "Please select a new status",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsLoading(true);

    try {
      // Prepare update data
      // const updateData = {
      //   status: statusUpdateData.new_status,
      //   remarks: statusUpdateData.remarks,
      //   ...(statusUpdateData.new_status === "Issued" && {
      //     issued_to: statusUpdateData.issued_to,
      //     issued_at: statusUpdateData.issued_at,
      //     issued_by: statusUpdateData.issued_by,
      //   }),
      //   updated_at: new Date().toISOString(),
      // };

      // console.log(selectedRequest.request_id, statusUpdateData);

      // console.log(statusUpdateData);
      const response = await bloodManagementMasterAPI.updateStatusAndIssue(
        statusUpdateData,
        hospital_id,
      );

      // console.log(response.data);

      setRequests((prev) =>
        prev.map((req) =>
          req.request_id === selectedRequest.request_id
            ? { ...req, status: statusUpdateData.new_status }
            : req,
        ),
      );

      // Update selected request in details view
      setSelectedRequest((prev) => ({
        ...prev,
        status: statusUpdateData.new_status,
      }));

      toast({
        title: "Status Updated",
        description: `Request #${selectedRequest.request_id} status changed to ${statusUpdateData.new_status}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      resetStatusUpdateData();
      onUpdateStatusClose();
    } catch (error) {
      console.error("Error updating status:", error);
      toast({
        title: "Update Failed",
        description: error.response.data.error
          ? error.response.data.error
          : "Failed to update request status. Please try again.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  //getInventoryComponents
  const getInventoryComponents = async (
    blood_group_required,
    component_type,
  ) => {
    setIsLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/blood/matching-components`,
        { params: { blood_group_required, component_type, hospital_id } },
      );
      // console.log(response.data);

      setComponents(response.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  //getBloodRequests
  const getBloodRequests = async () => {
    setIsLoading(true);
    try {
      const response =
        await bloodManagementMasterAPI.getAllBloodRequests(hospital_id);
      // console.log(response.data);
      setRequests(response.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    getBloodRequests();

    // const mockRequests = [
    //   {
    //     request_id: 1,
    //     patient_id: 1,
    //     patient_name: "Rahul Sharma",
    //     doctor_id: 101,
    //     doctor_name: "Dr. Rajesh Gupta",
    //     requested_by_staff_id: 201,
    //     requested_by: "Nurse Sunita",
    //     blood_group_required: "O+",
    //     component_type: "PRBC",
    //     units_required: 2,
    //     priority: "Emergency",
    //     clinical_reason: "Major surgery - CABG",
    //     status: "Pending",
    //     remarks: "Need by tomorrow",
    //     created_at: "2024-01-15T10:30:00.000Z",
    //     crossmatch_result: null,
    //     crossmatch_remarks: null,
    //     issued_at: null,
    //     issued_to: null,
    //   },
    //   {
    //     request_id: 2,
    //     patient_id: 2,
    //     patient_name: "Priya Patel",
    //     doctor_id: 102,
    //     doctor_name: "Dr. Anjali Singh",
    //     requested_by_staff_id: 202,
    //     requested_by: "Lab Technician Ravi",
    //     blood_group_required: "A+",
    //     component_type: "PLASMA",
    //     units_required: 1,
    //     priority: "Urgent",
    //     clinical_reason: "Liver cirrhosis with bleeding",
    //     status: "Crossmatch",
    //     remarks: "Monitor coagulation",
    //     created_at: "2024-01-16T14:20:00.000Z",
    //     crossmatch_result: "In Progress",
    //     crossmatch_remarks: "Sample collected, test in progress",
    //     issued_at: null,
    //     issued_to: null,
    //   },
    //   {
    //     request_id: 3,
    //     patient_id: 3,
    //     patient_name: "Amit Kumar",
    //     doctor_id: 103,
    //     doctor_name: "Dr. Mohan Sharma",
    //     requested_by_staff_id: 201,
    //     requested_by: "Nurse Sunita",
    //     blood_group_required: "B+",
    //     component_type: "PLATELETS",
    //     units_required: 3,
    //     priority: "Routine",
    //     clinical_reason: "Chemotherapy induced thrombocytopenia",
    //     status: "Approved",
    //     remarks: "Schedule for Friday",
    //     created_at: "2024-01-17T09:15:00.000Z",
    //     crossmatch_result: "Compatible",
    //     crossmatch_remarks:
    //       "Crossmatch test passed, no incompatibility detected",
    //     issued_at: null,
    //     issued_to: null,
    //   },
    //   {
    //     request_id: 4,
    //     patient_id: 4,
    //     patient_name: "Sneha Reddy",
    //     doctor_id: 104,
    //     doctor_name: "Dr. Preeti Verma",
    //     requested_by_staff_id: 203,
    //     requested_by: "Admin Raj",
    //     blood_group_required: "AB+",
    //     component_type: "WHOLE",
    //     units_required: 1,
    //     priority: "Emergency",
    //     clinical_reason: "Trauma - MVA",
    //     status: "Rejected",
    //     remarks: "No matching blood available",
    //     created_at: "2024-01-18T16:45:00.000Z",
    //     crossmatch_result: "Incompatible",
    //     crossmatch_remarks: "Major crossmatch incompatibility detected",
    //     issued_at: null,
    //     issued_to: null,
    //   },
    //   {
    //     request_id: 5,
    //     patient_id: 1,
    //     patient_name: "Rahul Sharma",
    //     doctor_id: 101,
    //     doctor_name: "Dr. Rajesh Gupta",
    //     requested_by_staff_id: 201,
    //     requested_by: "Nurse Sunita",
    //     blood_group_required: "O+",
    //     component_type: "PRBC",
    //     units_required: 1,
    //     priority: "Routine",
    //     clinical_reason: "Post-op anemia",
    //     status: "Issued",
    //     remarks: "Issued to ward 4A",
    //     created_at: "2024-01-19T11:30:00.000Z",
    //     crossmatch_result: "Compatible",
    //     crossmatch_remarks: "Crossmatch compatible",
    //     issued_at: "2024-01-19T14:30:00.000Z",
    //     issued_to: "Ward 4A - Nurse Priya",
    //   },
    // ];
  }, []);

  // Computed values
  const selectedTest = testsWithParams.find(
    (test) => test.test_id === parseInt(selectedTestId),
  );
  const isTestComplete =
    selectedTest &&
    selectedTest.parameters.every(
      (param) =>
        testResults[param.name]?.value && testResults[param.name].value !== "",
    );

  // Helper functions
  const isValueInRange = (value, min, max) => {
    return value >= min && value <= max;
  };

  const handleParameterChange = (paramName, value) => {
    setTestResults((prev) => {
      const param = selectedTest.parameters.find((p) => p.name === paramName);
      const status = isValueInRange(
        parseFloat(value),
        parseFloat(param.ranges?.adultMale?.min),
        parseFloat(param.ranges?.adultMale?.max),
      )
        ? "Normal"
        : "Abnormal";

      return {
        ...prev,
        [paramName]: {
          value,
          unit: param.unit,
          min_range: param.ranges?.adultMale?.min,
          max_range: param.ranges?.adultMale?.max,
          status,
        },
      };
    });
  };

  const handleAddTest = () => {
    if (!selectedTest || !isTestComplete) return;

    const testData = {
      test_id: selectedTest.test_id,
      test_name: selectedTest.test_name,
      results: selectedTest.parameters.map((param) => ({
        parameter: param.name,
        value: testResults[param.name].value,
        unit: param.unit,
        min_range: param.min_range,
        max_range: param.max_range,
        status: testResults[param.name].status,
      })),
    };

    setAddedTests((prev) => [...prev, testData]);

    // Show success alert
    toast({
      title: "Test Added",
      description: `${selectedTest.test_name} has been added successfully`,
      status: "success",
      duration: 3000,
      isClosable: true,
    });

    // Reset current test
    setSelectedTestId("");
    setTestResults({});
  };

  const handleRemoveTest = (index) => {
    setAddedTests((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveAllTests = () => {
    // Add all tests to formData
    // console.log(addedTests);

    setFormData((prev) => ({
      ...prev,
      tests: JSON.stringify({
        inventory_id: formData.inventory_id,
        addedTests: addedTests,
      }),
    }));

    toast({
      title: "Tests Saved",
      description: `${addedTests.length} test(s) have been saved to the form`,
      status: "success",
      duration: 3000,
      isClosable: true,
    });

    setAllTestAdded(true);
  };

  const handleCloseTestsModal = () => {
    setSelectedTestId("");
    setTestResults({});
    setAddedTests([]);
    onTestsModalClose();
    resetForm();
  };

  const getAllTestsAndParameters = async () => {
    setIsLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/lab-test-master`,
        {
          params: { hospital_id },
        },
      );
      // console.log(response.data);
      setTestsWithParams(response.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestsModalOpen = (req) => {
    // console.log(req);
    setFormData((prev) => ({
      ...prev,
      status: req.status,
      request_id: req.request_id,
    }));
    getAllTestsAndParameters();
    onTestsModalOpen();
    // get matching components for the request from inventory if available
    getInventoryComponents(req.blood_group_required, req.component_type);
  };

  // Filter requests
  const filteredRequests = requests.filter((request) => {
    const matchesSearch =
      request.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.request_id?.toString().includes(searchTerm);
    const matchesStatus =
      statusFilter === "all" || request.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Pagination
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentRequests = filteredRequests.slice(
    indexOfFirstItem,
    indexOfLastItem,
  );
  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);

  const getStatusBadge = (status) => {
    const colorSchemes = {
      Pending: "yellow",
      Crossmatch: "blue",
      Approved: "green",
      Rejected: "red",
      Issued: "purple",
      Cancelled: "gray",
    };

    return (
      <Badge
        colorScheme={colorSchemes[status] || "gray"}
        fontSize="sm"
        px={2}
        py={1}
      >
        {status}
      </Badge>
    );
  };

  const getPriorityBadge = (priority) => {
    const colorSchemes = {
      Emergency: "red",
      Urgent: "orange",
      Routine: "green",
    };

    return (
      <Badge
        colorScheme={colorSchemes[priority] || "gray"}
        fontSize="sm"
        px={2}
        py={0.5}
      >
        {priority}
      </Badge>
    );
  };

  const handleViewDetails = (request) => {
    // console.log(request);

    setSelectedRequest(request);
    onDetailsOpen();
  };

  const handleCancelRequest = (requestId) => {
    const updatedRequests = requests.map((req) =>
      req.request_id === requestId ? { ...req, status: "Cancelled" } : req,
    );

    setRequests(updatedRequests);

    toast({
      title: "Request Cancelled",
      description: "Blood request has been cancelled",
      status: "warning",
      duration: 3000,
      isClosable: true,
    });
  };

  if (isLoading) {
    return <OverlaySpinner />;
  }

  const handleSaveCrossmatch = async () => {
    setIsLoading(true);
    try {
      // console.log(formData);

      if (!formData.inventory_id || addedTests.length === 0) {
        toast({
          title: "Incomplete Data",
          description: "Please select a component and add at least one test",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
        return;
      }

      const response = await bloodManagementMasterAPI.addCrossmatchTestResults(
        formData.request_id,
        formData,
        hospital_id,
      );
      // console.log(response.data);

      toast({
        title: "Crossmatch Results Added",
        description: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      handleCloseTestsModal();
      getBloodRequests();
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleComponentSelect = (inventory_id) => {
    // console.log(inventory_id);
    setFormData((prev) => ({
      ...prev,
      inventory_id: inventory_id,
    }));
  };

  const selectedComp = components.find(
    (c) => c.inventory_id === parseInt(formData.inventory_id),
  );

  const selectedCompForView = components.find(
    (c) =>
      c.inventory_id === parseInt(selectedRequest?.test_results?.inventory_id),
  );
  // console.log(components);
  // console.log(selectedRequest);
  // console.log(selectedCompForView);

  const resetForm = () => {
    setFormData({
      inventory_id: "",
      request_id: "",
      status: "",
    });
  };

  const resetStatusUpdateData = () => {
    setStatusUpdateData({
      new_status: "",
      request_id: "",
      inventory_id: "",
      patient_id: "",
      issued_by_staff_id: "",
      remarks: "",
    });
  };

  return (
    <Container maxW="full" py={8}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Box>
          <Heading as="h1" size="xl" mb={2}>
            Blood Requests Management
          </Heading>
          <Text color="gray.600">
            Manage and process blood requests, perform crossmatching
          </Text>
        </Box>

        {/* Filters */}
        <Card>
          <CardBody>
            <Grid
              templateColumns={{ base: "1fr", md: "1fr 1fr auto" }}
              gap={4}
              alignItems="end"
            >
              <FormControl>
                <FormLabel>Search Patient or Request ID</FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <SearchIcon color="gray.300" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search requests..."
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setCurrentPage(1);
                    }}
                  />
                </InputGroup>
              </FormControl>

              <FormControl>
                <FormLabel>Filter by Status</FormLabel>
                <Select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="all">All Status</option>
                  <option value="Pending">Pending</option>
                  <option value="Crossmatch">Crossmatch</option>
                  <option value="Issued">Issued</option>
                  <option value="Rejected">Rejected</option>
                  {/* <option value="Approved">Approved</option> */}
                  {/* <option value="Cancelled">Cancelled</option> */}
                </Select>
              </FormControl>
            </Grid>
          </CardBody>
        </Card>

        {/* Requests Table */}
        <Card>
          <CardHeader>
            <Heading size="md">
              Blood Requests ({filteredRequests.length})
              <Text fontSize="sm" color="gray.600" fontWeight="normal">
                Showing {Math.min(currentRequests.length, itemsPerPage)} of{" "}
                {filteredRequests.length} requests
              </Text>
            </Heading>
          </CardHeader>
          <CardBody>
            <Box overflowX="auto">
              <Table variant="simple">
                <Thead>
                  <Tr>
                    <Th>Req ID</Th>
                    <Th>Patient</Th>
                    <Th>Blood Group</Th>
                    <Th>Component</Th>
                    <Th>Units</Th>
                    <Th>Priority</Th>
                    <Th>Status</Th>
                    <Th>Created Date</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {currentRequests.map((request) => {
                    const isCrossmatched =
                      request.test_results?.addedTests?.length > 0;
                    return (
                      <Tr key={request.request_id} _hover={{ bg: "gray.50" }}>
                        <Td fontWeight="medium">#{request.request_id}</Td>
                        <Td>
                          <VStack align="start" spacing={1}>
                            <Text fontWeight="medium">
                              {request.patient_name}
                            </Text>
                            <Text fontSize="sm" color="gray.600">
                              Dr: {request.doctor_name}
                            </Text>
                          </VStack>
                        </Td>
                        <Td>
                          <Badge colorScheme="red" variant="solid">
                            {request.blood_group_required}
                          </Badge>
                        </Td>
                        <Td>{request.component_type}</Td>
                        <Td>{request.units_required} units</Td>
                        <Td>{getPriorityBadge(request.priority)}</Td>
                        <Td>{getStatusBadge(request.status)}</Td>
                        <Td>
                          <Text fontSize="sm">
                            {new Date(request.created_at).toLocaleDateString()}
                          </Text>
                        </Td>
                        <Td>
                          <HStack spacing={2}>
                            <Tooltip label="View Details">
                              <IconButton
                                icon={<ViewIcon />}
                                size="sm"
                                onClick={() => handleViewDetails(request)}
                              />
                            </Tooltip>

                            {/* Pending Requests */}
                            {(request.status === "Pending" ||
                              request.status === "Crossmatch") && (
                              <>
                                <Tooltip
                                  label={
                                    isCrossmatched
                                      ? "Crossmatched"
                                      : "Start Crossmatch"
                                  }
                                >
                                  <IconButton
                                    icon={<TimeIcon />}
                                    size="sm"
                                    colorScheme="blue"
                                    isDisabled={isCrossmatched}
                                    onClick={() =>
                                      handleTestsModalOpen(request)
                                    }
                                  />
                                </Tooltip>
                                {/* <Tooltip label="Cancel Request">
                                <IconButton
                                  icon={<CloseIcon />}
                                  size="sm"
                                  colorScheme="red"
                                  onClick={() =>
                                    handleCancelRequest(request.request_id)
                                  }
                                />
                              </Tooltip> */}
                              </>
                            )}
                          </HStack>
                        </Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </Box>

            {/* No results */}
            {filteredRequests.length === 0 && (
              <Box textAlign="center" py={8}>
                <Text color="gray.500">No blood requests found</Text>
              </Box>
            )}

            {/* Pagination */}
            {filteredRequests.length > 0 && (
              <Flex justify="space-between" align="center" mt={4}>
                <Text fontSize="sm" color="gray.600">
                  Showing {indexOfFirstItem + 1} to{" "}
                  {Math.min(indexOfLastItem, filteredRequests.length)} of{" "}
                  {filteredRequests.length} entries
                </Text>
                <HStack spacing={2}>
                  <Button
                    size="sm"
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(prev - 1, 1))
                    }
                    isDisabled={currentPage === 1}
                    leftIcon={<ChevronLeftIcon />}
                  >
                    Previous
                  </Button>
                  <Text fontSize="sm">
                    Page {currentPage} of {totalPages}
                  </Text>
                  <Button
                    size="sm"
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                    }
                    isDisabled={currentPage === totalPages}
                    rightIcon={<ChevronRightIcon />}
                  >
                    Next
                  </Button>
                </HStack>
              </Flex>
            )}
          </CardBody>
        </Card>
      </VStack>

      {/* Request Details Modal */}
      <Modal isOpen={isDetailsOpen} onClose={onDetailsClose} size="4xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            <VStack align="start" spacing={1}>
              <Text>Blood Request Details</Text>
              <Text fontSize="sm" color="gray.600" fontWeight="normal">
                Request ID: #{selectedRequest?.request_id}
              </Text>
            </VStack>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selectedRequest && (
              <VStack spacing={4} align="stretch">
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <Box>
                    <Text fontWeight="bold" mb={2}>
                      Patient Information
                    </Text>
                    <Text>Name: {selectedRequest.patient_name}</Text>
                    <Text>Patient ID: {selectedRequest.patient_id}</Text>
                    <Text>Doctor: {selectedRequest.doctor_name}</Text>
                    <Text>Requested By: {selectedRequest.requested_by}</Text>
                  </Box>
                  <Box>
                    <Text fontWeight="bold" mb={2}>
                      Blood Requirement
                    </Text>
                    <Text>
                      Blood Group: {selectedRequest.blood_group_required}
                    </Text>
                    <Text>Component: {selectedRequest.component_type}</Text>
                    <Text>Units: {selectedRequest.units_required}</Text>
                    <Text>
                      Priority: {getPriorityBadge(selectedRequest.priority)}
                    </Text>
                  </Box>
                </SimpleGrid>

                {selectedRequest.clinical_reason && (
                  <>
                    <Box>
                      <Text fontWeight="bold" mb={2}>
                        Clinical Information
                      </Text>
                      <Box p={3} bg="blue.50" borderRadius="md">
                        <Text>{selectedRequest.clinical_reason}</Text>
                      </Box>
                    </Box>
                  </>
                )}

                {/* test_results */}
                {selectedRequest &&
                  selectedRequest.test_results &&
                  selectedRequest.test_results.addedTests.length > 0 && (
                    <Card>
                      <CardHeader pb={3}>
                        <Heading size="md" color="blue.600">
                          Crossmatch Test Results
                        </Heading>
                      </CardHeader>
                      <CardBody pt={0}>
                        <VStack spacing={4} align="stretch">
                          {/* component tested against */}
                          {selectedCompForView && (
                            <FormControl mt={4}>
                              <FormLabel>Bag Information</FormLabel>
                              <Box p={3} bg="blue.50" borderRadius="md">
                                <SimpleGrid columns={2} spacing={1}>
                                  <Text fontSize="sm">
                                    <strong>Component Id:</strong>{" "}
                                    {selectedCompForView.component_id}
                                  </Text>
                                  <Text fontSize="sm">
                                    <strong>Component Type:</strong>{" "}
                                    {selectedCompForView.component_type}
                                  </Text>
                                  <Text fontSize="sm">
                                    <strong>Volume:</strong>{" "}
                                    {selectedCompForView.volume_ml} ml
                                  </Text>
                                  <Text fontSize="sm">
                                    <strong>Collection Date:</strong>{" "}
                                    {new Date(
                                      selectedCompForView.created_at,
                                    ).toLocaleDateString()}
                                  </Text>
                                </SimpleGrid>
                              </Box>
                            </FormControl>
                          )}

                          {selectedRequest.test_results.addedTests.map(
                            (test, testIndex) => (
                              <Box
                                key={test.test_id}
                                p={4}
                                border="1px"
                                borderColor="gray.200"
                                borderRadius="md"
                              >
                                <HStack justify="space-between" mb={3}>
                                  <VStack align="start" spacing={1}>
                                    <Text fontWeight="bold" color="gray.700">
                                      {test.test_name}
                                    </Text>
                                    <Text fontSize="sm" color="gray.600">
                                      Test ID: {test.test_id}
                                    </Text>
                                  </VStack>
                                  <Badge
                                    colorScheme={
                                      test?.results?.every(
                                        (r) =>
                                          r.status === "Normal" ||
                                          r.status === "Negative",
                                      )
                                        ? "green"
                                        : "red"
                                    }
                                    fontSize="sm"
                                    px={3}
                                    py={1}
                                  >
                                    {test.results.every(
                                      (r) =>
                                        r.status === "Normal" ||
                                        r.status === "Negative",
                                    )
                                      ? "Compatible"
                                      : "Incompatible"}
                                  </Badge>
                                </HStack>

                                <Table variant="simple" size="sm">
                                  <Thead>
                                    <Tr>
                                      <Th>Parameter</Th>
                                      <Th>Result</Th>
                                      <Th>Status</Th>
                                      <Th>Reference</Th>
                                    </Tr>
                                  </Thead>
                                  <Tbody>
                                    {test.results.map((result, resultIndex) => (
                                      <Tr
                                        key={resultIndex}
                                        bg={
                                          result.status === "Abnormal" ||
                                          result.status === "Positive"
                                            ? "red.50"
                                            : "transparent"
                                        }
                                      >
                                        <Td>
                                          {result.parameter || result.name}
                                        </Td>
                                        <Td>
                                          <HStack>
                                            <Text fontWeight="medium">
                                              {result.value}
                                            </Text>
                                            <Text
                                              fontSize="sm"
                                              color="gray.600"
                                            >
                                              {result.unit}
                                            </Text>
                                          </HStack>
                                        </Td>
                                        <Td>
                                          <Badge
                                            colorScheme={
                                              result.status === "Normal" ||
                                              result.status === "Negative"
                                                ? "green"
                                                : "red"
                                            }
                                            fontSize="sm"
                                            px={2}
                                            py={0.5}
                                          >
                                            {result.status}
                                          </Badge>
                                        </Td>
                                        <Td>
                                          <Text fontSize="sm">
                                            {result.min_range &&
                                            result.max_range
                                              ? `${result.min_range} - ${result.max_range}`
                                              : "N/A"}
                                          </Text>
                                        </Td>
                                      </Tr>
                                    ))}
                                  </Tbody>
                                </Table>

                                {/* Test Summary */}
                                <Box
                                  mt={3}
                                  p={2}
                                  bg="gray.50"
                                  borderRadius="md"
                                >
                                  <Text fontSize="sm">
                                    <strong>Interpretation:</strong>{" "}
                                    {test.results.every(
                                      (r) =>
                                        r.status === "Normal" ||
                                        r.status === "Negative",
                                    )
                                      ? "Compatible - No incompatibility detected"
                                      : "Incompatible - Further investigation required"}
                                  </Text>
                                </Box>
                              </Box>
                            ),
                          )}

                          {/* Overall Crossmatch Summary */}
                          <Box p={4} bg="blue.50" borderRadius="md">
                            <Text fontWeight="bold" mb={2} color="blue.700">
                              Crossmatch Summary
                            </Text>
                            <SimpleGrid
                              columns={{ base: 1, md: 2 }}
                              spacing={3}
                            >
                              <Text fontSize="sm">
                                <strong>Overall Status:</strong>{" "}
                                <Badge
                                  colorScheme={
                                    selectedRequest?.test_results?.addedTests.every(
                                      (test) =>
                                        test.results.every(
                                          (r) =>
                                            r.status === "Normal" ||
                                            r.status === "Negative",
                                        ),
                                    )
                                      ? "green"
                                      : "red"
                                  }
                                  ml={2}
                                >
                                  {selectedRequest.test_results.addedTests.every(
                                    (test) =>
                                      test.results.every(
                                        (r) =>
                                          r.status === "Normal" ||
                                          r.status === "Negative",
                                      ),
                                  )
                                    ? "COMPATIBLE"
                                    : "INCOMPATIBLE"}
                                </Badge>
                              </Text>
                              <Text fontSize="sm">
                                <strong>Total Tests Performed:</strong>{" "}
                                {selectedRequest.test_results.addedTests.length}
                              </Text>
                              <Text fontSize="sm">
                                <strong>Parameters Tested:</strong>{" "}
                                {selectedRequest.test_results.addedTests.reduce(
                                  (acc, test) => acc + test.results.length,
                                  0,
                                )}
                              </Text>
                            </SimpleGrid>
                          </Box>
                        </VStack>
                      </CardBody>
                    </Card>
                  )}

                {/* Timestamps Card */}
                <Card>
                  <CardHeader pb={3}>
                    <Heading size="md" color="gray.600">
                      Timestamps
                    </Heading>
                  </CardHeader>
                  <CardBody pt={0}>
                    <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                      <FormControl>
                        <FormLabel fontWeight="bold" color="gray.700">
                          Created At
                        </FormLabel>
                        <Box p={2} bg="gray.50" borderRadius="md">
                          <Box>
                            {new Date(
                              selectedRequest.created_at,
                            ).toLocaleDateString()}
                            <Text fontSize="sm" color="gray.600">
                              {new Date(
                                selectedRequest.created_at,
                              ).toLocaleTimeString()}
                            </Text>
                          </Box>
                        </Box>
                      </FormControl>

                      {selectedRequest.updated_at && (
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Last Updated
                          </FormLabel>
                          <Box p={2} bg="gray.50" borderRadius="md">
                            <Box>
                              {new Date(
                                selectedRequest.updated_at,
                              ).toLocaleDateString()}
                              <Text fontSize="sm" color="gray.600">
                                {new Date(
                                  selectedRequest.updated_at,
                                ).toLocaleTimeString()}
                              </Text>
                            </Box>
                          </Box>
                        </FormControl>
                      )}

                      <FormControl>
                        <FormLabel fontWeight="bold" color="gray.700">
                          Current Status
                        </FormLabel>
                        {/* Current Status */}
                        <Box>
                          {getStatusBadge(selectedRequest.status)}
                          {selectedRequest.remarks && (
                            <Text mt={2} fontSize="sm">
                              <strong>Remarks:</strong>{" "}
                              {selectedRequest.remarks}
                            </Text>
                          )}
                        </Box>
                      </FormControl>
                    </SimpleGrid>
                  </CardBody>
                </Card>
              </VStack>
            )}
          </ModalBody>
          <ModalFooter>
            <HStack spacing={3}>
              {/* Start Crossmatch button */}
              {(selectedRequest?.status === "Pending" ||
                selectedRequest?.status === "Crossmatch") &&
                selectedRequest?.test_results?.addedTests?.length == 0 && (
                  <Button
                    colorScheme="blue"
                    onClick={() => {
                      onDetailsClose();
                      handleTestsModalOpen(selectedRequest);
                    }}
                    leftIcon={<TimeIcon />}
                  >
                    Start Crossmatch
                  </Button>
                )}

              {/* Update Status button */}
              {(selectedRequest?.status === "Pending" ||
                selectedRequest?.status === "Crossmatch") && (
                <Button
                  colorScheme="orange"
                  onClick={() => {
                    onDetailsClose();
                    handleOpenUpdateStatus(selectedRequest);
                  }}
                >
                  Update Status
                </Button>
              )}
              <Button onClick={onDetailsClose}>Close</Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Tests Modal */}
      <Modal isOpen={isTestsModalOpen} onClose={onTestsModalClose} size="4xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            <VStack align="start" spacing={1}>
              <Text>Add Laboratory Tests</Text>
              <Text fontSize="sm" color="gray.600" fontWeight="normal">
                Select tests and enter results
              </Text>
            </VStack>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={6} align="stretch">
              {/* component to test with patient sample */}
              <Card>
                <CardHeader pb={3}>
                  <Heading size="md" color="blue.600">
                    Select Component From Inventory
                  </Heading>
                </CardHeader>
                <CardBody pt={0}>
                  <FormControl isRequired>
                    <FormLabel fontWeight="bold">Choose Component</FormLabel>
                    <Select
                      placeholder="Select a Component"
                      value={formData.inventory_id}
                      onChange={(e) => handleComponentSelect(e.target.value)}
                    >
                      {components.length === 0 && (
                        <option value="" disabled>
                          No Request components available in inventory
                        </option>
                      )}
                      {components.map((c) => (
                        <option key={c.component_id} value={c.inventory_id}>
                          {c.component_type} ({c.component_id}) , (
                          {c.blood_group})
                        </option>
                      ))}
                    </Select>
                  </FormControl>

                  {selectedComp && (
                    <FormControl mt={4}>
                      <FormLabel>Component Information</FormLabel>
                      <Box p={3} bg="blue.50" borderRadius="md">
                        <SimpleGrid columns={2} spacing={1}>
                          <Text fontSize="sm">
                            <strong>Component Id:</strong>{" "}
                            {selectedComp.component_id}
                          </Text>
                          <Text fontSize="sm">
                            <strong>Component Type:</strong>{" "}
                            {selectedComp.component_type}
                          </Text>
                          <Text fontSize="sm">
                            <strong>Volume_ml:</strong> {selectedComp.volume_ml}
                          </Text>
                          <Text fontSize="sm">
                            <strong>Volume:</strong> {selectedComp.volume_ml} ml
                          </Text>
                          <Text fontSize="sm">
                            <strong>Collection Date:</strong>{" "}
                            {new Date(
                              selectedComp.created_at,
                            ).toLocaleDateString()}
                          </Text>
                        </SimpleGrid>
                      </Box>
                    </FormControl>
                  )}
                </CardBody>
              </Card>

              {/* Test Selection */}
              <Card>
                <CardHeader pb={3}>
                  <Heading size="md" color="blue.600">
                    Select Test
                  </Heading>
                </CardHeader>
                <CardBody pt={0}>
                  <FormControl>
                    <FormLabel fontWeight="bold">Choose Test</FormLabel>
                    <Select
                      placeholder="Select a test"
                      value={selectedTestId}
                      onChange={(e) => setSelectedTestId(e.target.value)}
                    >
                      {testsWithParams.map((test) => (
                        <option key={test.test_id} value={test.test_id}>
                          {test.test_name}
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                </CardBody>
              </Card>

              {/* Parameters Input */}
              {selectedTest && (
                <Card>
                  <CardHeader pb={3}>
                    <Heading size="md" color="green.600">
                      Enter Results for: {selectedTest.test_name}
                    </Heading>
                  </CardHeader>
                  <CardBody pt={0}>
                    <VStack spacing={4} align="stretch">
                      {selectedTest.parameters.map((param, index) => (
                        <Box
                          key={index}
                          p={4}
                          border="1px"
                          borderColor="gray.200"
                          borderRadius="md"
                        >
                          <Grid
                            templateColumns={{
                              base: "1fr",
                              md: "1fr 1fr 1fr",
                            }}
                            gap={4}
                            alignItems="end"
                          >
                            <FormControl>
                              <FormLabel fontWeight="bold" color="gray.700">
                                {param.name}
                              </FormLabel>
                              <Text fontSize="sm" color="gray.600">
                                Range: {param.ranges?.adultMale?.min} -{" "}
                                {param.ranges?.adultMale?.max} {param.unit}
                              </Text>
                            </FormControl>

                            <FormControl>
                              <FormLabel>Result Value</FormLabel>
                              <Input
                                type="number"
                                step="0.01"
                                placeholder={`Enter ${param.unit}`}
                                value={testResults[param.name]?.value || ""}
                                onChange={(e) =>
                                  handleParameterChange(
                                    param.name,
                                    e.target.value,
                                  )
                                }
                              />
                            </FormControl>

                            <FormControl>
                              <FormLabel>Status</FormLabel>
                              <Box>
                                {testResults[param.name]?.value && (
                                  <Badge
                                    colorScheme={
                                      isValueInRange(
                                        parseFloat(
                                          testResults[param.name].value,
                                        ),
                                        parseFloat(
                                          param.ranges?.adultMale?.min,
                                        ),
                                        parseFloat(
                                          param.ranges?.adultMale?.max,
                                        ),
                                      )
                                        ? "green"
                                        : "red"
                                    }
                                    fontSize="md"
                                    px={3}
                                    py={1}
                                  >
                                    {isValueInRange(
                                      parseFloat(testResults[param.name].value),
                                      parseFloat(param.ranges?.adultMale.min),
                                      parseFloat(param.ranges?.adultMale.max),
                                    )
                                      ? "Normal"
                                      : "Abnormal"}
                                  </Badge>
                                )}
                              </Box>
                            </FormControl>
                          </Grid>
                        </Box>
                      ))}
                    </VStack>
                  </CardBody>
                </Card>
              )}

              {/* Added Tests Preview */}
              {addedTests.length > 0 && (
                <Card>
                  <CardHeader pb={3}>
                    <Heading size="md" color="purple.600">
                      Added Tests ({addedTests.length})
                    </Heading>
                  </CardHeader>
                  <CardBody pt={0}>
                    <VStack spacing={3} align="stretch">
                      {addedTests.map((test, index) => (
                        <Box
                          key={index}
                          p={3}
                          border="1px"
                          borderColor="purple.200"
                          borderRadius="md"
                          bg="purple.50"
                        >
                          <HStack justify="space-between">
                            <VStack align="start" spacing={1}>
                              <Text fontWeight="bold" color="purple.700">
                                {test.test_name}
                              </Text>
                              <Text fontSize="sm" color="purple.600">
                                Parameters: {test.results.length}
                              </Text>
                            </VStack>
                            <IconButton
                              icon={<DeleteIcon />}
                              size="sm"
                              colorScheme="red"
                              variant="ghost"
                              onClick={() => handleRemoveTest(index)}
                              aria-label="Remove test"
                            />
                          </HStack>

                          {/* Test Results Summary */}
                          <SimpleGrid
                            columns={{ base: 1, md: 2 }}
                            spacing={2}
                            mt={2}
                          >
                            {test.results.map((result, resultIndex) => (
                              <Box key={resultIndex} fontSize="sm">
                                <Text>
                                  <strong>{result.parameter}:</strong>{" "}
                                  {result.value} {result.unit}
                                  <Badge
                                    ml={2}
                                    colorScheme={
                                      result.status === "Normal"
                                        ? "green"
                                        : "red"
                                    }
                                    size="sm"
                                  >
                                    {result.status}
                                  </Badge>
                                </Text>
                              </Box>
                            ))}
                          </SimpleGrid>
                        </Box>
                      ))}
                    </VStack>
                  </CardBody>
                </Card>
              )}
            </VStack>
            {/* Blood Request Status */}
            {/* {allTestAdded && (
              <Card mt={"4"}>
                <CardHeader pb={3}>
                  <Heading size="md" color="purple.600">
                    Request Status
                  </Heading>
                </CardHeader>
                <CardBody>
                  <FormControl>
                    <FormLabel>Blood Request Status</FormLabel>
                    <Select
                      value={formData?.status}
                      onChange={(e) => {
                        setFormData((prev) => ({
                          ...prev,
                          status: e.target.value,
                        }));
                      }}
                    >
                      {bloodRequestStatus.map((s) => (
                        <option value={s} key={s}>
                          {s}
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                </CardBody>
              </Card>
            )} */}
          </ModalBody>
          <ModalFooter>
            <HStack spacing={3}>
              {selectedTest && !allTestAdded && (
                <Button
                  colorScheme="blue"
                  onClick={handleAddTest}
                  isDisabled={!isTestComplete}
                  leftIcon={<AddIcon />}
                >
                  Add Test to Form
                </Button>
              )}
              {!allTestAdded && (
                <Button
                  colorScheme="green"
                  onClick={handleSaveAllTests}
                  isDisabled={addedTests.length === 0}
                >
                  Save All Tests ({addedTests.length})
                </Button>
              )}
              {allTestAdded && (
                <Button colorScheme="green" onClick={handleSaveCrossmatch}>
                  Complete Crossmatch
                </Button>
              )}
              <Button variant="outline" onClick={handleCloseTestsModal}>
                Cancel
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/*  Update Status Modal Component */}
      <Modal
        isOpen={isUpdateStatusOpen}
        onClose={onUpdateStatusClose}
        size="xl"
      >
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            <VStack align="start" spacing={1}>
              <Text>Update Request Status</Text>
              <Text fontSize="sm" color="gray.600" fontWeight="normal">
                Request ID: #{selectedRequest?.request_id} | Patient:{" "}
                {selectedRequest?.patient_name}
              </Text>
            </VStack>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4} align="stretch">
              <Alert status="info" borderRadius="md">
                <AlertIcon />
                Current Status:{" "}
                <Badge
                  ml={2}
                  colorScheme={
                    selectedRequest?.status === "Approved"
                      ? "green"
                      : selectedRequest?.status === "Pending"
                        ? "yellow"
                        : selectedRequest?.status === "Rejected"
                          ? "red"
                          : selectedRequest?.status === "Issued"
                            ? "purple"
                            : "gray"
                  }
                >
                  {selectedRequest?.status}
                </Badge>
              </Alert>

              {/* Status Selection */}
              <FormControl isRequired>
                <FormLabel>Update Status To</FormLabel>
                <Select
                  value={statusUpdateData.new_status}
                  onChange={(e) =>
                    setStatusUpdateData((prev) => ({
                      ...prev,
                      new_status: e.target.value,
                    }))
                  }
                  placeholder="Select new status"
                >
                  <option value="Pending">Pending</option>
                  <option value="Crossmatch">Crossmatch</option>
                  <option value="Issued">Issued</option>
                  <option value="Rejected">Rejected</option>
                  {/* <option value="Approved">Approved</option> */}
                  {/* <option value="Cancelled">Cancelled</option> */}
                </Select>
              </FormControl>

              {/* Show different forms based on selected status */}

              {/* ui for issue request */}
              {statusUpdateData.new_status === "Issued" && (
                <>
                  {/* Remarks for issued updates */}
                  <FormControl>
                    <FormLabel>Additional Remarks</FormLabel>
                    <Textarea
                      placeholder="Any additional notes or comments..."
                      value={statusUpdateData.remarks}
                      onChange={(e) =>
                        setStatusUpdateData((prev) => ({
                          ...prev,
                          remarks: e.target.value,
                        }))
                      }
                      rows={3}
                    />
                  </FormControl>
                </>
              )}

              {/* ui for rejectes request */}
              {/* {statusUpdateData.new_status === "Rejected" && (
                <FormControl>
                  <FormLabel>Rejection Reason</FormLabel>
                  <Select
                    value={statusUpdateData.remarks}
                    onChange={(e) =>
                      setStatusUpdateData((prev) => ({
                        ...prev,
                        remarks: e.target.value,
                      }))
                    }
                    placeholder="Select rejection reason"
                  >
                    <option value="No compatible blood available">
                      No compatible blood available
                    </option>
                    <option value="Crossmatch incompatible">
                      Crossmatch incompatible
                    </option>
                    <option value="Patient condition changed">
                      Patient condition changed
                    </option>
                    <option value="Request cancelled by doctor">
                      Request cancelled by doctor
                    </option>
                    <option value="Other">Other</option>
                  </Select>
                </FormControl>
              )} */}

              {/* ui for cancelled request */}
              {/* {statusUpdateData.new_status === "Cancelled" && (
                <FormControl>
                  <FormLabel>Cancellation Reason</FormLabel>
                  <Select
                    value={statusUpdateData.remarks}
                    onChange={(e) =>
                      setStatusUpdateData((prev) => ({
                        ...prev,
                        remarks: e.target.value,
                      }))
                    }
                    placeholder="Select cancellation reason"
                  >
                    <option value="Patient discharged">
                      Patient discharged
                    </option>
                    <option value="Treatment plan changed">
                      Treatment plan changed
                    </option>
                    <option value="Duplicate request">Duplicate request</option>
                    <option value="Patient expired">Patient expired</option>
                    <option value="Other">Other</option>
                  </Select>
                </FormControl>
              )} */}

              {/* Status Transition Information */}
              <Box p={3} bg="gray.50" borderRadius="md">
                <Text fontSize="sm" fontWeight="bold" mb={2}>
                  Status Transition Rules:
                </Text>
                <Text fontSize="sm">
                  • Pending → Can move to Crossmatch, Approved, Rejected, or
                  Cancelled
                  <br />
                  • Crossmatch → Can move to Approved or Rejected
                  <br />
                  • Approved → Can move to Issued or Cancelled
                  <br />• Once Issued, Rejected, or Cancelled → Status is final
                </Text>
              </Box>

              {/* Current Request Summary */}
              <Box p={3} border="1px" borderColor="gray.200" borderRadius="md">
                <Text fontSize="sm" fontWeight="bold" mb={1}>
                  Request Summary:
                </Text>
                <SimpleGrid columns={2} spacing={1}>
                  <Text fontSize="sm">
                    <strong>Blood Group:</strong>{" "}
                    {selectedRequest?.blood_group_required}
                  </Text>
                  <Text fontSize="sm">
                    <strong>Component:</strong>{" "}
                    {selectedRequest?.component_type}
                  </Text>
                  <Text fontSize="sm">
                    <strong>Units:</strong> {selectedRequest?.units_required}
                  </Text>
                  <Text fontSize="sm">
                    <strong>Priority:</strong> {selectedRequest?.priority}
                  </Text>
                </SimpleGrid>
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <HStack spacing={3}>
              <Button
                colorScheme="blue"
                onClick={handleStatusUpdateSubmit}
                isLoading={isLoading}
                loadingText="Updating..."
                leftIcon={<CheckIcon />}
              >
                Update Status
              </Button>
              <Button
                variant="outline"
                onClick={onUpdateStatusClose}
                isDisabled={isLoading}
              >
                Cancel
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Container>
  );
};

export default BloodRequestsManagement;
