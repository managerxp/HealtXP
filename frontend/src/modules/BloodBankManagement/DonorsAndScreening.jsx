import React, { useState, useEffect } from "react";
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
  Divider,
  Card,
  CardHeader,
  CardBody,
  Stack,
  SimpleGrid,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import {
  SearchIcon,
  EditIcon,
  DeleteIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  WarningIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  DownloadIcon,
  AddIcon,
} from "@chakra-ui/icons";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { bloodManagementMasterAPI } from "../../utils/api";
import { FaEye } from "react-icons/fa";
import { TbReportMedical } from "react-icons/tb";
import { IoDocumentText } from "react-icons/io5";
import { useAuth } from "../../context/AuthContext";

const DonorsAndScreening = () => {
  const {user} = useAuth();
  const [donors, setDonors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [selectedDonor, setSelectedDonor] = useState(null);
  const [selectedDonorReports, setSelectedDonorReports] = useState([]);
  const [selectedScreening, setSelectedScreening] = useState(null);

  //disclosure for donor tests reports
  const {
    isOpen: isReportsModalOpen,
    onOpen: onReportsModalOpen,
    onClose: onReportsModalClose,
  } = useDisclosure();
  const {
    isOpen: isDeleteOpen,
    onOpen: onDeleteOpen,
    onClose: onDeleteClose,
  } = useDisclosure();
  const {
    isOpen: isEditOpen,
    onOpen: onEditOpen,
    onClose: onEditClose,
  } = useDisclosure();
  const {
    isOpen: isViewOpen,
    onOpen: onViewOpen,
    onClose: onViewClose,
  } = useDisclosure();
  const [deleteType, setDeleteType] = useState(""); // 'donor' or 'screening'
  const [deleteId, setDeleteId] = useState(null);
  const cancelRef = React.useRef();
  const toast = useToast();

  useEffect(() => {
    //loading donor and their screening result data
    const loadData = async () => {
      setIsLoading(true);
      try {
        const response =
          await bloodManagementMasterAPI.getDonorsWithLatestScreening(user?.hospital_id);
        // console.log(response.data.data);
        setDonors(response.data.data);
      } catch (err) {
        console.error("Fetch error:", err);
        toast({
          title: "Error loading data",
          description: "Failed to fetch donors and screening data",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [toast]);

  // Filter donors based on search term and date
  const filteredDonors = donors.filter((donor) => {
    const matchesSearch = donor.full_name
      ?.toLowerCase()
      .includes(searchTerm.toLowerCase());

    const matchesDate =
      !dateFilter ||
      // (donor.screening_date && donor.screening_date.includes(dateFilter)) ||
      (donor.created_at && donor.created_at.includes(dateFilter));

    return matchesSearch && matchesDate;
  });

  // Pagination
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentDonors = filteredDonors.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredDonors.length / itemsPerPage);

  const handleDeleteClick = (type, id) => {
    setDeleteType(type);
    setDeleteId(id);
    onDeleteOpen();
  };

  const handleDeleteConfirm = async () => {
    setIsLoading(true);
    try {
      if (deleteType === "donor") {
        let response = await bloodManagementMasterAPI.deleteDonorAndScreening(
          deleteId
        );
        // console.log(response.data);

        setDonors(donors.filter((donor) => donor.donor_id !== deleteId));
        toast({
          title: "Donor deleted",
          description: `${response.data.message}`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        // } else {
        //   await dummy.deleteScreening(deleteId);
        //   setDonors(
        //     donors.map((donor) =>
        //       donor.screening_id === deleteId
        //         ? {
        //             ...donor,
        //             screening_id: null,
        //             screening_date: null,
        //             eligibility_status: null,
        //           }
        //         : donor
        //     )
        //   );
        //   toast({
        //     title: "Screening deleted",
        //     description: "Screening record has been deleted successfully",
        //     status: "success",
        //     duration: 3000,
        //     isClosable: true,
        //   });
        // }
      }
    } catch (error) {
      console.error(error);

      toast({
        title: "Delete failed",
        description: "Failed to delete record",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setDeleteId(null);
      setIsLoading(false);
    }
    onDeleteClose();
  };

  const handleEditClick = (donor, screening = null) => {
    setSelectedDonor(donor);
    setSelectedScreening(screening);
    onEditOpen();
  };

  const handleViewDetails = (donor) => {
    setSelectedDonor(donor);
    onViewOpen();
  };

  const handleViewReports = (donor) => {
    setSelectedDonor(donor);
    setSelectedDonorReports(donor.tests || []);
    onReportsModalOpen();
  };

  const getEligibilityBadge = (status) => {
    const colorScheme =
      {
        eligible: "green",
        temporary_deferral: "yellow",
        permanent_deferral: "red",
      }[status] || "gray";

    return <Badge colorScheme={colorScheme}>{status}</Badge>;
  };

  const getBloodGroupBadge = (bloodGroup) => {
    return (
      <Badge colorScheme="red" variant="solid">
        {bloodGroup}
      </Badge>
    );
  };

  if (isLoading) return <OverlaySpinner />;

  return (
    <Container maxW="full" py={8}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Box>
          <Heading as="h1" size="xl" mb={2}>
            Donors & Screening Results
          </Heading>
          <Text color="gray.600">
            Manage donor information and screening results
          </Text>
        </Box>

        {/* Filters and Controls */}
        <Card>
          <CardBody>
            <Grid
              templateColumns={{ base: "1fr", md: "1fr 1fr auto" }}
              gap={4}
              alignItems="end"
            >
              <FormControl>
                <FormLabel>Search by Donor Name</FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <SearchIcon color="gray.300" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search donors..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </InputGroup>
              </FormControl>

              <FormControl>
                <FormLabel>Filter by Date</FormLabel>
                <Input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                />
              </FormControl>
            </Grid>
          </CardBody>
        </Card>

        {donors.length === 0 && (
          <Alert status="info">
            <AlertIcon />
            No donors found. Please add donors to see screening results.
          </Alert>
         ) }

        {/* Donors Table */}
        {donors.length > 0 && (
          <Card>
            <CardHeader>
              <Heading size="md">Donors List ({filteredDonors.length})</Heading>
            </CardHeader>
            <CardBody>
              <Box overflowX="auto">
                <Table variant="simple">
                  <Thead>
                    <Tr>
                      <Th>Donor ID</Th>
                      <Th>Full Name</Th>
                      <Th>Blood Group</Th>
                      <Th>Contact</Th>
                      <Th>City</Th>
                      <Th>Last Screening</Th>
                      <Th>Eligibility</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {currentDonors.map((donor) => (
                      <Tr key={donor.donor_id} _hover={{ bg: "gray.50" }}>
                        <Td fontWeight="medium">{donor.donor_id}</Td>
                        <Td>
                          <VStack align="start" spacing={1}>
                            <Text fontWeight="medium">{donor.full_name}</Text>
                            <Text fontSize="sm" color="gray.600">
                              {donor.gender}, {donor.age} yrs
                            </Text>
                          </VStack>
                        </Td>
                        <Td>{getBloodGroupBadge(donor.blood_group)}</Td>
                        <Td>
                          <VStack align="start" spacing={0}>
                            <Text fontSize="sm">{donor.mobile_number}</Text>
                            <Text fontSize="sm" color="gray.600">
                              {donor.email}
                            </Text>
                          </VStack>
                        </Td>
                        <Td>{donor.city}</Td>
                        <Td>
                          {donor.screening_date ? (
                            <Text fontSize="sm">
                              {new Date(
                                donor.screening_date
                              ).toLocaleDateString()}
                            </Text>
                          ) : (
                            <Badge colorScheme="gray">Not Screened</Badge>
                          )}
                        </Td>
                        <Td>
                          {donor.eligibility_status ? (
                            getEligibilityBadge(donor.eligibility_status)
                          ) : (
                            <Badge colorScheme="gray">Not Screened</Badge>
                          )}
                        </Td>
                        <Td>
                          <HStack spacing={2}>
                            <Tooltip label="View Details">
                              <IconButton
                                icon={<FaEye />}
                                size="sm"
                                onClick={() => handleViewDetails(donor)}
                              />
                            </Tooltip>
                            <Tooltip label="View Reports">
                              <IconButton
                                icon={<TbReportMedical />}
                                size="sm"
                                onClick={() => handleViewReports(donor)}
                              />
                            </Tooltip>
                            {/* <Tooltip label="Edit Donor">
                              <IconButton
                                icon={<EditIcon />}
                                size="sm"
                                colorScheme="blue"
                                onClick={() => handleEditClick(donor)}
                              />
                            </Tooltip> */}
                            <Tooltip label="Delete Donor">
                              <IconButton
                                icon={<DeleteIcon />}
                                size="sm"
                                colorScheme="red"
                                onClick={() =>
                                  handleDeleteClick("donor", donor.donor_id)
                                }
                              />
                            </Tooltip>
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>

              {/* Pagination */}
              {filteredDonors.length > 0 && (
                <Flex justify="space-between" align="center" mt={4}>
                  <Text fontSize="sm" color="gray.600">
                    Showing {indexOfFirstItem + 1} to{" "}
                    {Math.min(indexOfLastItem, filteredDonors.length)} of{" "}
                    {filteredDonors.length} entries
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
        )}

        {/* Delete Confirmation Dialog */}
        <AlertDialog
          isOpen={isDeleteOpen}
          leastDestructiveRef={cancelRef}
          onClose={onDeleteClose}
        >
          <AlertDialogOverlay>
            <AlertDialogContent>
              <AlertDialogHeader fontSize="lg" fontWeight="bold">
                Delete {deleteType === "donor" ? "Donor" : "Screening Record"}
              </AlertDialogHeader>

              <AlertDialogBody>
                Are you sure you want to delete this {deleteType}? This action
                cannot be undone.
              </AlertDialogBody>

              <AlertDialogFooter>
                <Button ref={cancelRef} onClick={onDeleteClose}>
                  Cancel
                </Button>
                <Button colorScheme="red" onClick={handleDeleteConfirm} ml={3}>
                  Delete
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialogOverlay>
        </AlertDialog>

        {/* View Details Modal */}
        <Modal isOpen={isViewOpen} onClose={onViewClose} size="4xl">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>
              <VStack align="start" spacing={1}>
                <Text>Donor Details - {selectedDonor?.full_name}</Text>
                <Text fontSize="sm" color="gray.600" fontWeight="normal">
                  Donor ID: {selectedDonor?.donor_id}
                </Text>
              </VStack>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              {selectedDonor && (
                <VStack spacing={6} align="stretch">
                  {/* Personal Information Card */}
                  <Card>
                    <CardHeader pb={3}>
                      <Heading size="lg" color="blue.600">
                        Personal Information
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Full Name
                          </FormLabel>
                          <Text>{selectedDonor.full_name}</Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Gender
                          </FormLabel>
                          <Text>{selectedDonor.gender}</Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Date of Birth
                          </FormLabel>
                          <Text>
                            {new Date(
                              selectedDonor.date_of_birth
                            ).toLocaleDateString()}
                          </Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Age
                          </FormLabel>
                          <Text>{selectedDonor.age} years</Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Blood Group
                          </FormLabel>
                          <Badge colorScheme="red" fontSize="md" px={2} py={1}>
                            {selectedDonor.blood_group}
                          </Badge>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Donor Type
                          </FormLabel>
                          <Text>{selectedDonor.donor_type}</Text>
                        </FormControl>
                      </SimpleGrid>
                    </CardBody>
                  </Card>

                  {/* Contact Information Card */}
                  <Card>
                    <CardHeader pb={3}>
                      <Heading size="lg" color="blue.600">
                        Contact Information
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Mobile Number
                          </FormLabel>
                          <Text>{selectedDonor.mobile_number}</Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Email
                          </FormLabel>
                          <Text>{selectedDonor.email || "Not provided"}</Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Address
                          </FormLabel>
                          <Text>{selectedDonor.address}</Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            City
                          </FormLabel>
                          <Text>{selectedDonor.city}</Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            State
                          </FormLabel>
                          <Text>{selectedDonor.state}</Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Pincode
                          </FormLabel>
                          <Text>{selectedDonor.pincode}</Text>
                        </FormControl>
                      </SimpleGrid>
                    </CardBody>
                  </Card>

                  {/* Identification Card */}
                  <Card>
                    <CardHeader pb={3}>
                      <Heading size="lg" color="blue.600">
                        Identification
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            ID Proof Type
                          </FormLabel>
                          <Text>{selectedDonor.id_proof_type}</Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            ID Proof Number
                          </FormLabel>
                          <Text>{selectedDonor.id_proof_number}</Text>
                        </FormControl>
                      </SimpleGrid>
                    </CardBody>
                  </Card>

                  {/* Screening Results Card - Only show if screening exists */}
                  {selectedDonor.screening_id && (
                    <Card>
                      <CardHeader pb={3}>
                        <HStack justify="space-between">
                          <Heading size="lg" color="blue.600">
                            Screening Results
                          </Heading>
                          <Badge
                            colorScheme={
                              selectedDonor.eligibility_status === "eligible"
                                ? "green"
                                : selectedDonor.eligibility_status ===
                                  "temporary_deferral"
                                ? "yellow"
                                : "red"
                            }
                            fontSize="md"
                            px={3}
                            py={1}
                          >
                            {selectedDonor.eligibility_status?.toUpperCase()}
                          </Badge>
                        </HStack>
                        <Text
                          fontSize="sm"
                          color="gray.600"
                          fontWeight="normal"
                        >
                          Screened on:{" "}
                          {new Date(
                            selectedDonor.screening_date
                          ).toLocaleDateString()}
                        </Text>
                      </CardHeader>
                      <CardBody pt={0}>
                        <VStack spacing={4} align="stretch">
                          {/* Vital Signs */}
                          <Box>
                            <Heading size="md" mb={3} color="gray.700">
                              Vital Signs
                            </Heading>
                            <SimpleGrid
                              columns={{ base: 1, md: 2, lg: 4 }}
                              spacing={4}
                            >
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  Blood Pressure
                                </FormLabel>
                                <Text>
                                  {selectedDonor.blood_pressure_systolic} /{" "}
                                  {selectedDonor.blood_pressure_diastolic} mmHg
                                </Text>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  Pulse Rate
                                </FormLabel>
                                <Text>{selectedDonor.pulse_rate} bpm</Text>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  Temperature
                                </FormLabel>
                                <Text>{selectedDonor.temperature} °C</Text>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  Weight
                                </FormLabel>
                                <Text>{selectedDonor.weight_kg} kg</Text>
                              </FormControl>
                            </SimpleGrid>
                          </Box>

                          <Divider />

                          {/* Health Metrics */}
                          <Box>
                            <Heading size="md" mb={3} color="gray.700">
                              Health Metrics
                            </Heading>
                            <SimpleGrid
                              columns={{ base: 1, md: 2 }}
                              spacing={4}
                            >
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  Hemoglobin Level
                                </FormLabel>
                                <Text>
                                  {selectedDonor.hemoglobin_level} g/dL
                                </Text>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  Donation Type
                                </FormLabel>
                                <Text>{selectedDonor.donation_type}</Text>
                              </FormControl>
                            </SimpleGrid>
                          </Box>

                          <Divider />

                          {/* Risk Assessment */}
                          <Box>
                            <Heading size="md" mb={3} color="gray.700">
                              Risk Assessment
                            </Heading>
                            <SimpleGrid
                              columns={{ base: 1, md: 2, lg: 3 }}
                              spacing={4}
                            >
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  Fasting
                                </FormLabel>
                                <Badge
                                  colorScheme={
                                    selectedDonor.is_fasting ? "red" : "green"
                                  }
                                >
                                  {selectedDonor.is_fasting ? "Yes" : "No"}
                                </Badge>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  Alcohol (24hrs)
                                </FormLabel>
                                <Badge
                                  colorScheme={
                                    selectedDonor.alcohol_last_24hrs
                                      ? "red"
                                      : "green"
                                  }
                                >
                                  {selectedDonor.alcohol_last_24hrs
                                    ? "Yes"
                                    : "No"}
                                </Badge>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  Recent Tattoo
                                </FormLabel>
                                <Badge
                                  colorScheme={
                                    selectedDonor.tattoo_recent
                                      ? "red"
                                      : "green"
                                  }
                                >
                                  {selectedDonor.tattoo_recent ? "Yes" : "No"}
                                </Badge>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  Recent Surgery
                                </FormLabel>
                                <Badge
                                  colorScheme={
                                    selectedDonor.surgery_recent
                                      ? "red"
                                      : "green"
                                  }
                                >
                                  {selectedDonor.surgery_recent ? "Yes" : "No"}
                                </Badge>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  Travel Risk
                                </FormLabel>
                                <Badge
                                  colorScheme={
                                    selectedDonor.travel_history_risk
                                      ? "red"
                                      : "green"
                                  }
                                >
                                  {selectedDonor.travel_history_risk
                                    ? "Yes"
                                    : "No"}
                                </Badge>
                              </FormControl>
                              <FormControl>
                                <FormLabel fontWeight="bold" color="gray.700">
                                  Pregnant/Lactating
                                </FormLabel>
                                <Badge
                                  colorScheme={
                                    selectedDonor.female_pregnant_or_lactating
                                      ? "red"
                                      : "green"
                                  }
                                >
                                  {selectedDonor.female_pregnant_or_lactating
                                    ? "Yes"
                                    : "No"}
                                </Badge>
                              </FormControl>
                            </SimpleGrid>
                          </Box>

                          <Divider />

                          {/* Medical History */}
                          {(selectedDonor.medical_history ||
                            selectedDonor.recent_medications ||
                            selectedDonor.recent_infections) && (
                            <Box>
                              <Heading size="md" mb={3} color="gray.700">
                                Medical Information
                              </Heading>
                              <SimpleGrid
                                columns={{ base: 1, md: 2 }}
                                spacing={4}
                              >
                                {selectedDonor.medical_history && (
                                  <FormControl>
                                    <FormLabel
                                      fontWeight="bold"
                                      color="gray.700"
                                    >
                                      Medical History
                                    </FormLabel>
                                    <Text>{selectedDonor.medical_history}</Text>
                                  </FormControl>
                                )}
                                {selectedDonor.recent_medications && (
                                  <FormControl>
                                    <FormLabel
                                      fontWeight="bold"
                                      color="gray.700"
                                    >
                                      Recent Medications
                                    </FormLabel>
                                    <Text>
                                      {selectedDonor.recent_medications}
                                    </Text>
                                  </FormControl>
                                )}
                                {selectedDonor.recent_infections && (
                                  <FormControl>
                                    <FormLabel
                                      fontWeight="bold"
                                      color="gray.700"
                                    >
                                      Recent Infections
                                    </FormLabel>
                                    <Text>
                                      {selectedDonor.recent_infections}
                                    </Text>
                                  </FormControl>
                                )}
                              </SimpleGrid>
                            </Box>
                          )}

                          <Divider />

                          {/* Additional Notes */}
                          {(selectedDonor.physical_examination_notes ||
                            selectedDonor.defer_reason ||
                            selectedDonor.notes) && (
                            <Box>
                              <Heading size="md" mb={3} color="gray.700">
                                Additional Notes
                              </Heading>
                              <SimpleGrid
                                columns={{ base: 1, md: 2 }}
                                spacing={4}
                              >
                                {selectedDonor.physical_examination_notes && (
                                  <FormControl>
                                    <FormLabel
                                      fontWeight="bold"
                                      color="gray.700"
                                    >
                                      Physical Exam Notes
                                    </FormLabel>
                                    <Text>
                                      {selectedDonor.physical_examination_notes}
                                    </Text>
                                  </FormControl>
                                )}
                                {selectedDonor.defer_reason && (
                                  <FormControl>
                                    <FormLabel
                                      fontWeight="bold"
                                      color="gray.700"
                                    >
                                      Deferral Reason
                                    </FormLabel>
                                    <Text color="red.600">
                                      {selectedDonor.defer_reason}
                                    </Text>
                                  </FormControl>
                                )}
                                {selectedDonor.notes && (
                                  <FormControl>
                                    <FormLabel
                                      fontWeight="bold"
                                      color="gray.700"
                                    >
                                      Donor Notes
                                    </FormLabel>
                                    <Text>{selectedDonor.notes}</Text>
                                  </FormControl>
                                )}
                              </SimpleGrid>
                            </Box>
                          )}
                        </VStack>
                      </CardBody>
                    </Card>
                  )}

                  {/* No Screening Message */}
                  {!selectedDonor.screening_id && (
                    <Card>
                      <CardBody>
                        <VStack spacing={3} py={4}>
                          <Box color="yellow.500">
                            <WarningIcon boxSize={8} />
                          </Box>
                          <Text fontWeight="bold" color="gray.700">
                            No Screening Record Found
                          </Text>
                          <Text textAlign="center" color="gray.600">
                            This donor has not been screened yet. Please
                            complete the screening process to view results.
                          </Text>
                        </VStack>
                      </CardBody>
                    </Card>
                  )}
                </VStack>
              )}
            </ModalBody>
            <ModalFooter>
              <Button colorScheme="blue" onClick={onViewClose}>
                Close
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Donor Reports Modal */}
        <Modal
          isOpen={isReportsModalOpen}
          onClose={onReportsModalClose}
          size="6xl"
          scrollBehavior="inside"
        >
          <ModalOverlay />
          <ModalContent maxH="90vh">
            <ModalHeader>
              <VStack align="start" spacing={1}>
                <Text>Donor Laboratory Reports</Text>
                <HStack spacing={2}>
                  <Text fontSize="sm" color="gray.600" fontWeight="normal">
                    Donor: {selectedDonor?.full_name}
                  </Text>
                  <Badge colorScheme="red">{selectedDonor?.blood_group}</Badge>
                  <Text fontSize="sm" color="gray.600">
                    ID: {selectedDonor?.donor_id}
                  </Text>
                </HStack>
              </VStack>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              {selectedDonorReports && selectedDonorReports.length > 0 ? (
                <VStack spacing={6} align="stretch">
                  {/* Summary Card */}
                  <Card>
                    <CardHeader pb={3}>
                      <Heading size="md" color="blue.600">
                        Test Summary
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
                        <Box
                          textAlign="center"
                          p={4}
                          bg="blue.50"
                          borderRadius="md"
                        >
                          <Text
                            fontSize="2xl"
                            fontWeight="bold"
                            color="blue.600"
                          >
                            {selectedDonorReports.length}
                          </Text>
                          <Text fontSize="sm" color="blue.700">
                            Total Tests
                          </Text>
                        </Box>
                        <Box
                          textAlign="center"
                          p={4}
                          bg="green.50"
                          borderRadius="md"
                        >
                          <Text
                            fontSize="2xl"
                            fontWeight="bold"
                            color="green.600"
                          >
                            {
                              selectedDonorReports
                                .flatMap((test) => test.results)
                                .filter((r) => r.status === "Normal").length
                            }
                          </Text>
                          <Text fontSize="sm" color="green.700">
                            Normal Results
                          </Text>
                        </Box>
                        <Box
                          textAlign="center"
                          p={4}
                          bg="orange.50"
                          borderRadius="md"
                        >
                          <Text
                            fontSize="2xl"
                            fontWeight="bold"
                            color="orange.600"
                          >
                            {
                              selectedDonorReports
                                .flatMap((test) => test.results)
                                .filter((r) => r.status !== "Normal").length
                            }
                          </Text>
                          <Text fontSize="sm" color="orange.700">
                            Abnormal Results
                          </Text>
                        </Box>
                        <Box
                          textAlign="center"
                          p={4}
                          bg="purple.50"
                          borderRadius="md"
                        >
                          <Text
                            fontSize="2xl"
                            fontWeight="bold"
                            color="purple.600"
                          >
                            {
                              selectedDonorReports.flatMap(
                                (test) => test.results
                              ).length
                            }
                          </Text>
                          <Text fontSize="sm" color="purple.700">
                            Total Parameters
                          </Text>
                        </Box>
                      </SimpleGrid>
                    </CardBody>
                  </Card>

                  {/* Test Reports */}
                  {selectedDonorReports.map((test, testIndex) => (
                    <Card key={test.test_id} variant="outline">
                      <CardHeader pb={3} bg="gray.50">
                        <HStack justify="space-between">
                          <VStack align="start" spacing={1}>
                            <Heading size="md" color="gray.700">
                              {test.test_name}
                            </Heading>
                            <Text fontSize="sm" color="gray.600">
                              Test ID: {test.test_id}
                            </Text>
                          </VStack>
                          <Badge
                            colorScheme={
                              test.results.every((r) => r.status === "Normal")
                                ? "green"
                                : "red"
                            }
                            fontSize="md"
                            px={3}
                            py={1}
                          >
                            {test.results.every((r) => r.status === "Normal")
                              ? "All Normal"
                              : "Abnormal Findings"}
                          </Badge>
                        </HStack>
                      </CardHeader>
                      <CardBody pt={0}>
                        <Table variant="simple">
                          <Thead>
                            <Tr>
                              <Th>Parameter</Th>
                              <Th>Result</Th>
                              <Th>Reference Range</Th>
                              <Th>Status</Th>
                              <Th>Unit</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {test.results.map((result, resultIndex) => (
                              <Tr
                                key={`${test.test_id}-${resultIndex}`}
                                bg={
                                  result.status === "Abnormal"
                                    ? "red.50"
                                    : "transparent"
                                }
                                _hover={{
                                  bg:
                                    result.status === "Abnormal"
                                      ? "red.100"
                                      : "gray.50",
                                }}
                              >
                                <Td fontWeight="medium">{result.parameter}</Td>
                                <Td>
                                  <HStack>
                                    <Text fontSize="lg" fontWeight="bold">
                                      {result.value}
                                    </Text>
                                    {result.status === "Abnormal" && (
                                      <Box
                                        color={
                                          parseFloat(result.value) <
                                          parseFloat(result.min_range)
                                            ? "blue.500"
                                            : "red.500"
                                        }
                                      >
                                        {parseFloat(result.value) <
                                        parseFloat(result.min_range) ? (
                                          <ArrowDownIcon />
                                        ) : (
                                          <ArrowUpIcon />
                                        )}
                                      </Box>
                                    )}
                                  </HStack>
                                </Td>
                                <Td>
                                  <VStack align="start" spacing={0}>
                                    <Text fontSize="sm">
                                      {result.min_range} - {result.max_range}
                                    </Text>
                                    <Text fontSize="xs" color="gray.500">
                                      Optimal range
                                    </Text>
                                  </VStack>
                                </Td>
                                <Td>
                                  <Badge
                                    colorScheme={
                                      result.status === "Normal"
                                        ? "green"
                                        : "red"
                                    }
                                    fontSize="sm"
                                    px={3}
                                    py={1}
                                    borderRadius="full"
                                  >
                                    {result.status}
                                  </Badge>
                                </Td>
                                <Td>{result.unit}</Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>

                        {/* Test Summary */}
                        <Box mt={4} p={3} bg="gray.50" borderRadius="md">
                          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2}>
                            <Text fontSize="sm">
                              <strong>Abnormal Parameters:</strong>{" "}
                              {test.results
                                .filter((r) => r.status !== "Normal")
                                .map((r) => r.parameter)
                                .join(", ") || "None"}
                            </Text>
                            <Text fontSize="sm">
                              <strong>Total Parameters:</strong>{" "}
                              {test.results.length}
                            </Text>
                          </SimpleGrid>
                        </Box>
                      </CardBody>
                    </Card>
                  ))}

                  {/* Report Notes */}
                  <Card>
                    <CardHeader pb={3}>
                      <Heading size="md" color="blue.600">
                        Report Interpretation
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <Alert status="info" borderRadius="md" mb={4}>
                        <AlertIcon />
                        <Box>
                          <Text fontWeight="bold">Important Notes:</Text>
                          <Text fontSize="sm">
                            • All results should be interpreted by a qualified
                            medical professional
                            <br />
                            • Contact the donor for abnormal findings requiring
                            medical attention
                            <br />• Keep reports confidential as per medical
                            ethics
                          </Text>
                        </Box>
                      </Alert>

                      {/* Abnormal Findings Summary */}
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        <Box p={4} bg="blue.50" borderRadius="md">
                          <Heading size="sm" mb={2} color="blue.700">
                            Abnormal Findings Summary
                          </Heading>
                          {selectedDonorReports
                            .flatMap((test) => test.results)
                            .filter((r) => r.status !== "Normal")
                            .map((abnormal, idx) => (
                              <Text key={idx} fontSize="sm" mb={1}>
                                • {abnormal.parameter}: {abnormal.value}{" "}
                                {abnormal.unit} (Range: {abnormal.min_range} -{" "}
                                {abnormal.max_range})
                              </Text>
                            ))}
                          {selectedDonorReports
                            .flatMap((test) => test.results)
                            .every((r) => r.status === "Normal") && (
                            <Text fontSize="sm" color="green.600">
                              No abnormal findings in any tests
                            </Text>
                          )}
                        </Box>

                        <Box p={4} bg="green.50" borderRadius="md">
                          <Heading size="sm" mb={2} color="green.700">
                            Normal Findings Summary
                          </Heading>
                          {selectedDonorReports
                            .flatMap((test) => test.results)
                            .filter((r) => r.status === "Normal")
                            .slice(0, 5) // Show first 5 normal findings
                            .map((normal, idx) => (
                              <Text key={idx} fontSize="sm" mb={1}>
                                • {normal.parameter}: Within normal range
                              </Text>
                            ))}
                          {selectedDonorReports
                            .flatMap((test) => test.results)
                            .filter((r) => r.status === "Normal").length >
                            5 && (
                            <Text fontSize="sm" color="gray.600">
                              ...and{" "}
                              {selectedDonorReports
                                .flatMap((test) => test.results)
                                .filter((r) => r.status === "Normal").length -
                                5}{" "}
                              more normal parameters
                            </Text>
                          )}
                          {selectedDonorReports
                            .flatMap((test) => test.results)
                            .every((r) => r.status === "Abnormal") && (
                            <Text fontSize="sm" color="green.600">
                              No normal findings in any tests
                            </Text>
                          )}
                        </Box>
                      </SimpleGrid>
                    </CardBody>
                  </Card>
                </VStack>
              ) : (
                // Fallback UI for no reports
                <Box textAlign="center" py={10}>
                  <Box
                    display="inline-flex"
                    p={6}
                    bg="yellow.100"
                    borderRadius="full"
                    mb={4}
                    color="yellow.600"
                  >
                    <IoDocumentText boxSize={12} />
                  </Box>
                  <Heading size="md" color="gray.600" mb={2}>
                    No Test Reports Available
                  </Heading>
                  <Text color="gray.500" mb={6}>
                    {selectedDonor?.full_name} has not undergone any laboratory
                    tests yet.
                  </Text>
                  <VStack spacing={3}>
                    <Alert status="info" borderRadius="md" maxW="md">
                      <AlertIcon />
                      <Text fontSize="sm">
                        Consider scheduling tests for this donor to monitor
                        their health status
                      </Text>
                    </Alert>
                    {/* <Button
                      colorScheme="blue"
                      onClick={() => {
                        onReportsModalClose();
                        // You can trigger test scheduling here
                        // onTestsModalOpen();
                      }}
                      leftIcon={<AddIcon />}
                    >
                      Schedule New Tests
                    </Button> */}
                  </VStack>
                </Box>
              )}
            </ModalBody>
            <ModalFooter>
              <HStack spacing={3}>
                {/* <Button
                  colorScheme="blue"
                  variant="outline"
                  onClick={() => {
                    // Generate PDF functionality
                    console.log("Generate PDF for reports");
                  }}
                  leftIcon={<DownloadIcon />}
                >
                  Download Report
                </Button> */}
                <Button onClick={onReportsModalClose}>Close</Button>
              </HStack>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Edit Modal - You can expand this with actual form components */}
        <Modal isOpen={isEditOpen} onClose={onEditClose} size="4xl">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>
              Edit {selectedScreening ? "Screening" : "Donor"}
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              <Text>
                Edit functionality would be implemented here with forms similar
                to your registration/screening forms.
              </Text>
              <Text mt={4}>Selected Donor ID: {selectedDonor?.donor_id}</Text>
              {selectedScreening && (
                <Text>
                  Selected Screening ID: {selectedScreening.screening_id}
                </Text>
              )}
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" mr={3} onClick={onEditClose}>
                Cancel
              </Button>
              <Button colorScheme="blue" onClick={onEditClose}>
                Save Changes
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </VStack>
    </Container>
  );
};

export default DonorsAndScreening;
