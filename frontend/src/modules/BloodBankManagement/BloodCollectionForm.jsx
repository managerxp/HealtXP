import { useState, useEffect } from "react";
import {
  Box,
  Container,
  Heading,
  VStack,
  HStack,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Button,
  Grid,
  GridItem,
  useToast,
  Alert,
  AlertIcon,
  Checkbox,
  Card,
  CardHeader,
  CardBody,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Tooltip,
  IconButton,
  InputGroup,
  InputLeftElement,
  Text,
  Flex,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  SimpleGrid,
} from "@chakra-ui/react";
import { useAuth } from "../../context/AuthContext";
import { bloodManagementMasterAPI } from "../../utils/api";
import {
  SearchIcon,
  EditIcon,
  DeleteIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ViewIcon,
} from "@chakra-ui/icons";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";

const BloodCollectionForm = () => {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState(0);
  const [collections, setCollections] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const [formData, setFormData] = useState({
    hospital_id: user?.hospital_id || null,
    donor_id: "",
    screening_id: "",
    donation_type: "",
    bag_type: "",
    bag_number: "",
    volume_ml: "",
    collection_method: "",
    phlebotomist_id: user?.id,
    collection_site: "",
    adverse_reaction: false,
    reaction_details: "",
    remarks: "",
  });

  const [donors, setDonors] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const {
    isOpen: isViewDetailsOpen,
    onOpen: onViewDetailsOpen,
    onClose: onViewDetailsClose,
  } = useDisclosure();
  const [selectedCollection, setSelectedCollection] = useState(null);

  const toast = useToast();

  useEffect(() => {
    // Simulate fetching donors
    const fetchDonors = async () => {
      setIsLoading(true);
      try {
        const response = await bloodManagementMasterAPI.getEligibleDonors(user?.hospital_id);
        // console.log(response.data);

        const formattedDonors = response.data.data.map((d) => ({
          donor_id: d.donor_id,
          blood_group: d.blood_group,
          screening_id: d.screening_id,
          full_name: d.full_name,
          screening_date: d.screening_date,
          donation_type: d.donation_type,
        }));

        setDonors(formattedDonors);
      } catch (error) {
        console.error("Error fetching donors:", error);
        toast({
          title: "Error",
          description: "Failed to load donors",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchDonors();
  }, [toast]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleNumberChange = (name, value) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleDonorChange = (e) => {
    const donorId = e.target.value;
    setFormData((prev) => ({
      ...prev,
      donor_id: donorId,
      screening_id: "", // Reset screening when donor changes
      donation_type: "", // Reset donation type when donor changes
    }));

    // Fetch screening data for selected donor
    if (donorId) {
      const selectedDonor = donors.find(
        (d) => d.donor_id === parseInt(donorId),
      );
      if (selectedDonor) {
        setFormData((prev) => ({
          ...prev,
          screening_id: selectedDonor.screening_id,
          donation_type: selectedDonor.donation_type,
        }));
      }
    }
  };

  const generateBagNumber = () => {
    const timestamp = new Date().getTime();
    const random = Math.floor(Math.random() * 1000);
    const bagNumber = `BAG-${timestamp}-${random}`;
    setFormData((prev) => ({
      ...prev,
      bag_number: bagNumber,
    }));
  };

  const getDonorsWithBloodCollectionDetails = async () => {
    setIsLoading(true);
    try {
      const response =
        await bloodManagementMasterAPI.getDonorsWithBloodCollectionDetails(user?.hospital_id);
      // console.log(response.data);
      setCollections(response.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };
  useEffect(() => {
    getDonorsWithBloodCollectionDetails();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validation
    if (!formData.donor_id || !formData.screening_id || !formData.bag_number) {
      toast({
        title: "Missing required fields",
        description: "Please fill in all required fields",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (formData.adverse_reaction && !formData.reaction_details) {
      toast({
        title: "Reaction details required",
        description: "Please provide details about the adverse reaction",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setIsLoading(true);
    try {
      // console.log("Form submitted:", formData);
      let response;
      if (isEditing) {
        response = await bloodManagementMasterAPI.updateBloodCollection(
          selectedCollection,
          formData,
        );

        setCollections((prevCol) =>
          prevCol.map((col) =>
            col.collection_id === selectedCollection ? response.data.data : col,
          ),
        );

        toast({
          title: "Updated Collection",
          description: `${
            response.data.message
              ? response.data.message
              : "Blood collection Updated successfully."
          }`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
        setSelectedCollection(null);
      } else {
        response =
          await bloodManagementMasterAPI.addBloodCollectionFormDetails(
            formData,
          );

        getDonorsWithBloodCollectionDetails();

        toast({
          title: "Collection Recorded",
          description: `${
            response.data.message
              ? response.data.message
              : "Blood collection recorded successfully."
          }`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }
      // console.log(response.data);

      // Reset form
      resetForm();
      setActiveTab(1);
    } catch (error) {
      console.error("Error submitting form:", error);
      toast({
        title: "Submission failed",
        description: `${
          error?.response?.data?.message
            ? error.response.data.message
            : "Failed to record blood collection"
        }`,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const selectedDonor = donors.find(
    (d) => d.donor_id === parseInt(formData.donor_id),
  );

  const resetForm = () => {
    setIsEditing(false);
    setFormData({
      hospital_id: user?.hospital_id || null,
      donor_id: "",
      screening_id: "",
      donation_type: "",
      bag_type: "",
      bag_number: "",
      volume_ml: "",
      collection_method: "",
      phlebotomist_id: user.id,
      collection_site: "",
      adverse_reaction: false,
      reaction_details: "",
      remarks: "",
    });
  };

  // Filter collections based on search term and date
  const filteredCollections = collections.filter((collection) => {
    const matchesSearch =
      collection.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      collection.bag_number?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDate =
      !dateFilter ||
      (collection.collection_date &&
        collection.collection_date.includes(dateFilter));

    return matchesSearch && matchesDate;
  });

  // Pagination
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentCollections = filteredCollections.slice(
    indexOfFirstItem,
    indexOfLastItem,
  );
  const totalPages = Math.ceil(filteredCollections.length / itemsPerPage);

  const handleEdit = (collection) => {
    setSelectedCollection(collection.collection_id);
    setIsEditing(true);
    setFormData({
      hospital_id: user?.hospital_id || null,
      donor_id: collection.donor_id,
      screening_id: collection.screening_id,
      donation_type: collection.donation_type,
      bag_type: collection.bag_type,
      bag_number: collection.bag_number,
      volume_ml: collection.volume_ml,
      collection_method: collection.collection_method,
      phlebotomist_id: collection.phlebotomist_id,
      collection_site: collection.collection_site,
      adverse_reaction: collection.adverse_reaction,
      reaction_details: collection.reaction_details,
      remarks: collection.remarks,
    });
    setActiveTab(0);
  };

  // Add these handler functions
  const handleViewDetails = (collection) => {
    setSelectedCollection(collection);
    onViewDetailsOpen();
  };

  const handleDeleteCollection = (collectionId) => {
    // Implement delete functionality with confirmation
    console.log("Delete collection:", collectionId);
  };

  if (isLoading) return <OverlaySpinner />;

  return (
    <Container maxW="full" py={3}>
      <Box>
        <Tabs variant="line" index={activeTab} onChange={setActiveTab}>
          <TabList>
            <Tab>Collection Form</Tab>
            <Tab>View Collections ({filteredCollections.length})</Tab>
          </TabList>

          <TabPanels>
            {/* Existing Form Tab */}
            <TabPanel>
              <Card>
                <CardHeader>
                  <VStack spacing={2} align="start">
                    <Heading as="h1" size="xl">
                      Blood Collection Form
                    </Heading>
                  </VStack>
                </CardHeader>
                <CardBody>
                  <form onSubmit={handleSubmit}>
                    <VStack spacing={6} align="stretch">
                      {/* Donor Information Section */}
                      <Box>
                        <Heading as="h2" size="md" mb={4} color="gray.700">
                          Donor Information
                        </Heading>
                        <Grid
                          templateColumns={{ base: "1fr", md: "1fr 1fr" }}
                          gap={4}
                        >
                          <FormControl isRequired>
                            <FormLabel>Select Donor</FormLabel>
                            <Select
                              name="donor_id"
                              value={formData.donor_id}
                              onChange={handleDonorChange}
                              placeholder="Select donor"
                              isDisabled={isLoading || isEditing}
                            >
                              {donors.map((donor) => (
                                <option
                                  key={donor.donor_id}
                                  value={donor.donor_id}
                                >
                                  {donor.full_name}
                                  {/* ( ID: {donor.donor_id},{" "}
                                  {donor.blood_group})  */}
                                  ({donor.blood_group}, {" Screened On - "}{" "}
                                  {new Date(
                                    donor.screening_date,
                                  ).toLocaleDateString("en-IN")}
                                  )
                                  {donor.donation_type
                                    ? `, ${donor.donation_type.replace("_", " ")}`
                                    : ""}
                                </option>
                              ))}
                            </Select>
                          </FormControl>

                          <FormControl isRequired>
                            <FormLabel>Screening ID</FormLabel>
                            <Input
                              name="screening_id"
                              value={formData.screening_id}
                              onChange={handleInputChange}
                              placeholder="Auto-filled from donor selection"
                              readOnly
                              bg="gray.50"
                              border="2px solid"
                              borderColor="gray.200"
                              _focus={{
                                borderColor: "medical.500",
                                boxShadow:
                                  "0 0 0 1px var(--chakra-colors-medical-500)",
                              }}
                            />
                          </FormControl>
                        </Grid>

                        {selectedDonor && (
                          <Alert status="success" mt={3} borderRadius="md">
                            <AlertIcon />
                            Selected: {selectedDonor.full_name} -{" "}
                            {selectedDonor.blood_group}
                          </Alert>
                        )}
                      </Box>

                      {/* Collection Details Section */}
                      <Box>
                        <Heading as="h2" size="md" mb={4} color="gray.700">
                          Collection Details
                        </Heading>
                        <Grid
                          templateColumns={{ base: "1fr", md: "1fr 1fr" }}
                          gap={4}
                        >
                          <FormControl>
                            <FormLabel>Donation Type</FormLabel>
                            <Select
                              isDisabled={true}
                              name="donation_type"
                              value={formData.donation_type}
                              onChange={handleInputChange}
                              placeholder="Select donation type"
                            >
                              <option value="whole_blood">Whole Blood</option>
                              <option value="plasma">Plasma</option>
                              <option value="platelets">Platelets</option>
                              <option value="double_red_cells">
                                Double Red Cells
                              </option>
                              <option value="power_red">Power Red</option>
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel>Bag Type</FormLabel>
                            <Select
                              name="bag_type"
                              value={formData.bag_type}
                              onChange={handleInputChange}
                              placeholder="Select bag type"
                            >
                              <option value="single">Single Bag</option>
                              <option value="double">Double Bag</option>
                              <option value="triple">Triple Bag</option>
                              <option value="quadruple">Quadruple Bag</option>
                            </Select>
                          </FormControl>

                          <FormControl isRequired>
                            <FormLabel>Bag Number</FormLabel>
                            <HStack>
                              <Input
                                name="bag_number"
                                value={formData.bag_number}
                                onChange={handleInputChange}
                                placeholder="Enter unique bag number"
                                border="2px solid"
                                borderColor="gray.200"
                                _focus={{
                                  borderColor: "medical.500",
                                  boxShadow:
                                    "0 0 0 1px var(--chakra-colors-medical-500)",
                                }}
                                isDisabled={isEditing}
                              />
                              <Button
                                type="button"
                                onClick={generateBagNumber}
                                colorScheme="blue"
                                variant="outline"
                                isDisabled={isEditing}
                              >
                                Generate
                              </Button>
                            </HStack>
                          </FormControl>

                          <FormControl>
                            <FormLabel>Volume (ml)</FormLabel>
                            <NumberInput
                              min={0}
                              max={500}
                              value={formData.volume_ml}
                              onChange={(value) =>
                                handleNumberChange("volume_ml", value)
                              }
                              borderColor="gray.200"
                              _focus={{
                                borderColor: "medical.500",
                                boxShadow:
                                  "0 0 0 1px var(--chakra-colors-medical-500)",
                              }}
                            >
                              <NumberInputField />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                          </FormControl>

                          <FormControl>
                            <FormLabel>Collection Method</FormLabel>
                            <Select
                              name="collection_method"
                              value={formData.collection_method}
                              onChange={handleInputChange}
                              placeholder="Select collection method"
                            >
                              <option value="manual">Manual Collection</option>
                              <option value="apheresis">Apheresis</option>
                              <option value="automated">
                                Automated Collection
                              </option>
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel>Phlebotomist ID</FormLabel>
                            <Input
                              name="phlebotomist_id"
                              type="number"
                              value={formData.phlebotomist_id}
                              onChange={handleInputChange}
                              placeholder="Enter staff ID"
                              border="2px solid"
                              borderColor="gray.200"
                              _focus={{
                                borderColor: "medical.500",
                                boxShadow:
                                  "0 0 0 1px var(--chakra-colors-medical-500)",
                              }}
                              readOnly
                            />
                          </FormControl>

                          <GridItem colSpan={{ base: 1, md: 2 }}>
                            <FormControl>
                              <FormLabel>Collection Site</FormLabel>
                              <Select
                                name="collection_site"
                                value={formData.collection_site}
                                onChange={handleInputChange}
                                placeholder="Select collection site"
                              >
                                <option value="hospital_blood_bank">
                                  Hospital Blood Bank
                                </option>
                                <option value="blood_donation_camp">
                                  Blood Donation Camp
                                </option>
                                <option value="mobile_unit">Mobile Unit</option>
                                <option value="donor_center">
                                  Donor Center
                                </option>
                                <option value="corporate_camp">
                                  Corporate Camp
                                </option>
                                <option value="college_camp">
                                  College Camp
                                </option>
                              </Select>
                            </FormControl>
                          </GridItem>
                        </Grid>
                      </Box>

                      {/* Adverse Reaction Section */}
                      <Box>
                        <Heading as="h2" size="md" mb={4} color="gray.700">
                          Adverse Reaction Monitoring
                        </Heading>
                        <Grid templateColumns="1fr" gap={4}>
                          <FormControl>
                            <Checkbox
                              name="adverse_reaction"
                              isChecked={formData.adverse_reaction}
                              onChange={handleInputChange}
                              colorScheme="red"
                              size="lg"
                            >
                              Adverse Reaction Occurred
                            </Checkbox>
                          </FormControl>

                          {formData.adverse_reaction && (
                            <FormControl isRequired>
                              <FormLabel>Reaction Details</FormLabel>
                              <Textarea
                                name="reaction_details"
                                value={formData.reaction_details}
                                onChange={handleInputChange}
                                placeholder="Please describe the adverse reaction in detail..."
                                rows={3}
                              />
                            </FormControl>
                          )}
                        </Grid>
                      </Box>

                      {/* Additional Information */}
                      <Box>
                        <Heading as="h2" size="md" mb={4} color="gray.700">
                          Additional Information
                        </Heading>
                        <FormControl>
                          <FormLabel>Remarks</FormLabel>
                          <Textarea
                            name="remarks"
                            value={formData.remarks}
                            onChange={handleInputChange}
                            placeholder="Any additional remarks or notes about the collection process..."
                            rows={3}
                          />
                        </FormControl>
                      </Box>

                      {/* Submit Buttons */}
                      <HStack justify="end" spacing={4} pt={4}>
                        <Button
                          type="submit"
                          colorScheme="red"
                          size="md"
                          px={8}
                          isLoading={isLoading}
                          loadingText="Submitting"
                        >
                          {isEditing ? "Edit Collection" : "Record Collection"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="md"
                          px={8}
                          onClick={resetForm}
                          isDisabled={isLoading}
                        >
                          {isEditing ? "Cancel" : "Clear Form"}
                        </Button>
                      </HStack>
                    </VStack>
                  </form>
                </CardBody>
              </Card>
            </TabPanel>

            {/* View Collections Tab */}
            <TabPanel>
              <Card>
                <CardHeader>
                  <VStack spacing={4} align="stretch">
                    <Heading size="md">Blood Collection Records</Heading>

                    {/* Filters */}
                    <Grid
                      templateColumns={{ base: "1fr", md: "1fr 1fr auto" }}
                      gap={4}
                    >
                      <FormControl>
                        <FormLabel>
                          Search by Donor Name or Bag Number
                        </FormLabel>
                        <InputGroup>
                          <InputLeftElement pointerEvents="none">
                            <SearchIcon color="gray.300" />
                          </InputLeftElement>
                          <Input
                            placeholder="Search donors or bag numbers..."
                            value={searchTerm}
                            onChange={(e) => {
                              setSearchTerm(e.target.value);
                              setCurrentPage(1);
                            }}
                          />
                        </InputGroup>
                      </FormControl>

                      <FormControl>
                        <FormLabel>Filter by Collection Date</FormLabel>
                        <Input
                          type="date"
                          value={dateFilter}
                          onChange={(e) => {
                            setDateFilter(e.target.value);
                            setCurrentPage(1);
                          }}
                        />
                      </FormControl>

                      <FormControl>
                        <FormLabel>Items per page</FormLabel>
                        <Select
                          value={itemsPerPage}
                          onChange={(e) => {
                            setItemsPerPage(Number(e.target.value));
                            setCurrentPage(1);
                          }}
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={20}>20</option>
                          <option value={50}>50</option>
                        </Select>
                      </FormControl>
                    </Grid>
                  </VStack>
                </CardHeader>

                <CardBody>
                  <Box overflowX="auto">
                    <Table variant="simple">
                      <Thead>
                        <Tr>
                          <Th>Collection ID</Th>
                          <Th>Donor Name</Th>
                          <Th>Bag Number</Th>
                          <Th>Donation Type</Th>
                          <Th>Volume (ml)</Th>
                          <Th>Collection Date</Th>
                          <Th>Collection Site</Th>
                          <Th>Adverse Reaction</Th>
                          <Th>Actions</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {currentCollections.map((collection) => (
                          <Tr
                            key={collection.collection_id}
                            _hover={{ bg: "gray.50" }}
                          >
                            <Td fontWeight="medium">
                              {collection.collection_id}
                            </Td>
                            <Td>
                              <VStack align="start" spacing={1}>
                                <Text fontWeight="medium">
                                  {collection.full_name}
                                </Text>
                                <Text fontSize="sm" color="gray.600">
                                  Donor ID: {collection.donor_id}
                                </Text>
                              </VStack>
                            </Td>
                            <Td>
                              <Badge colorScheme="blue" variant="subtle">
                                {collection.bag_number}
                              </Badge>
                            </Td>
                            <Td>
                              <Badge colorScheme="purple">
                                {collection.donation_type?.replace("_", " ")}
                              </Badge>
                            </Td>
                            <Td>{collection.volume_ml} ml</Td>
                            <Td>
                              {new Date(
                                collection.collection_date,
                              ).toLocaleDateString()}
                              <Text fontSize="sm" color="gray.600">
                                {new Date(
                                  collection.collection_date,
                                ).toLocaleTimeString()}
                              </Text>
                            </Td>
                            <Td>
                              <Text fontSize="sm">
                                {collection.collection_site?.replace(/_/g, " ")}
                              </Text>
                            </Td>
                            <Td>
                              <Badge
                                colorScheme={
                                  collection.adverse_reaction ? "red" : "green"
                                }
                              >
                                {collection.adverse_reaction ? "Yes" : "No"}
                              </Badge>
                            </Td>
                            <Td>
                              <HStack spacing={2}>
                                <Tooltip label="Edit Collection">
                                  <IconButton
                                    icon={<EditIcon />}
                                    size="sm"
                                    colorScheme="blue"
                                    onClick={() => handleEdit(collection)}
                                  />
                                </Tooltip>
                                <Tooltip label="View Details">
                                  <IconButton
                                    icon={<ViewIcon />}
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      handleViewDetails(collection)
                                    }
                                  />
                                </Tooltip>
                                {/* <Tooltip label="Delete">
                                  <IconButton
                                    icon={<DeleteIcon />}
                                    size="sm"
                                    colorScheme="red"
                                    onClick={() =>
                                      handleDeleteCollection(
                                        collection.collection_id
                                      )
                                    }
                                  />
                                </Tooltip> */}
                              </HStack>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </Box>

                  {/* No results message */}
                  {filteredCollections.length === 0 && (
                    <Box textAlign="center" py={8}>
                      <Text color="gray.500">No collection records found</Text>
                    </Box>
                  )}

                  {/* Pagination */}
                  {filteredCollections.length > 0 && (
                    <Flex justify="space-between" align="center" mt={4}>
                      <Text fontSize="sm" color="gray.600">
                        Showing {indexOfFirstItem + 1} to{" "}
                        {Math.min(indexOfLastItem, filteredCollections.length)}{" "}
                        of {filteredCollections.length} entries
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
                            setCurrentPage((prev) =>
                              Math.min(prev + 1, totalPages),
                            )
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
            </TabPanel>
          </TabPanels>
        </Tabs>

        {/* View Details Modal */}
        <Modal
          isOpen={isViewDetailsOpen}
          onClose={onViewDetailsClose}
          size="4xl"
        >
          <ModalOverlay />
          <ModalContent>
            <ModalHeader>
              <VStack align="start" spacing={1}>
                <Text>Blood Collection Details</Text>
                <Text fontSize="sm" color="gray.600" fontWeight="normal">
                  Bag Number: {selectedCollection?.bag_number}
                </Text>
              </VStack>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody>
              {selectedCollection && (
                <VStack spacing={6} align="stretch">
                  {/* Collection Overview Card */}
                  <Card>
                    <CardHeader pb={3}>
                      <Heading size="md" color="blue.600">
                        Collection Overview
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <SimpleGrid
                        columns={{ base: 1, md: 2, lg: 3 }}
                        spacing={4}
                      >
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Collection ID
                          </FormLabel>
                          <Text fontSize="lg" fontWeight="medium">
                            {selectedCollection.collection_id}
                          </Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Bag Number
                          </FormLabel>
                          <Badge colorScheme="blue" fontSize="md" px={2} py={1}>
                            {selectedCollection.bag_number}
                          </Badge>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Collection Date
                          </FormLabel>
                          <Box>
                            {new Date(
                              selectedCollection.collection_date,
                            ).toLocaleDateString()}
                            <Text fontSize="sm" color="gray.600">
                              {new Date(
                                selectedCollection.collection_date,
                              ).toLocaleTimeString()}
                            </Text>
                          </Box>
                        </FormControl>
                      </SimpleGrid>
                    </CardBody>
                  </Card>

                  {/* Donor Information Card */}
                  <Card>
                    <CardHeader pb={3}>
                      <Heading size="md" color="blue.600">
                        Donor Information
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Donor Name
                          </FormLabel>
                          <Text fontSize="lg">
                            {selectedCollection.full_name}
                          </Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Donor ID
                          </FormLabel>
                          <Text>{selectedCollection.donor_id}</Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Screening ID
                          </FormLabel>
                          <Text>{selectedCollection.screening_id}</Text>
                        </FormControl>
                      </SimpleGrid>
                    </CardBody>
                  </Card>

                  {/* Collection Details Card */}
                  <Card>
                    <CardHeader pb={3}>
                      <Heading size="md" color="blue.600">
                        Collection Details
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <SimpleGrid
                        columns={{ base: 1, md: 2, lg: 3 }}
                        spacing={4}
                      >
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Donation Type
                          </FormLabel>
                          <Badge
                            colorScheme="purple"
                            fontSize="md"
                            px={2}
                            py={1}
                            textTransform="capitalize"
                          >
                            {selectedCollection.donation_type?.replace(
                              "_",
                              " ",
                            )}
                          </Badge>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Bag Type
                          </FormLabel>
                          <Badge
                            colorScheme="teal"
                            fontSize="md"
                            px={2}
                            py={1}
                            textTransform="capitalize"
                          >
                            {selectedCollection.bag_type}
                          </Badge>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Volume Collected
                          </FormLabel>
                          <HStack>
                            <Text
                              fontSize="lg"
                              fontWeight="bold"
                              color="red.600"
                            >
                              {selectedCollection.volume_ml} ml
                            </Text>
                          </HStack>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Collection Method
                          </FormLabel>
                          <Badge
                            colorScheme="orange"
                            fontSize="md"
                            px={2}
                            py={1}
                            textTransform="capitalize"
                          >
                            {selectedCollection.collection_method}
                          </Badge>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Phlebotomist ID
                          </FormLabel>
                          <Text>{selectedCollection.phlebotomist_id}</Text>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Collection Site
                          </FormLabel>
                          <Badge
                            colorScheme="green"
                            fontSize="md"
                            px={2}
                            py={1}
                            textTransform="capitalize"
                          >
                            {selectedCollection.collection_site?.replace(
                              "_",
                              " ",
                            )}
                          </Badge>
                        </FormControl>
                      </SimpleGrid>
                    </CardBody>
                  </Card>

                  {/* Adverse Reaction Card */}
                  <Card>
                    <CardHeader pb={3}>
                      <Heading size="md" color="blue.600">
                        Adverse Reaction Monitoring
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Adverse Reaction
                          </FormLabel>
                          <Box>
                            <Badge
                              colorScheme={
                                selectedCollection.adverse_reaction
                                  ? "red"
                                  : "green"
                              }
                              fontSize="md"
                              px={3}
                              py={1}
                            >
                              {selectedCollection.adverse_reaction
                                ? "Yes"
                                : "No"}
                            </Badge>
                            {selectedCollection.adverse_reaction && (
                              <Text fontSize="sm" color="red.600" mt={2}>
                                Reaction details are available
                              </Text>
                            )}
                          </Box>
                        </FormControl>

                        {selectedCollection.adverse_reaction &&
                          selectedCollection.reaction_details && (
                            <FormControl>
                              <FormLabel fontWeight="bold" color="gray.700">
                                Reaction Details
                              </FormLabel>
                              <Box
                                p={3}
                                bg="red.50"
                                borderRadius="md"
                                border="1px"
                                borderColor="red.200"
                              >
                                <Text color="red.800">
                                  {selectedCollection.reaction_details}
                                </Text>
                              </Box>
                            </FormControl>
                          )}
                      </SimpleGrid>
                    </CardBody>
                  </Card>

                  {/* Remarks Card */}
                  {selectedCollection.remarks && (
                    <Card>
                      <CardHeader pb={3}>
                        <Heading size="md" color="blue.600">
                          Remarks & Notes
                        </Heading>
                      </CardHeader>
                      <CardBody pt={0}>
                        <Box
                          p={4}
                          bg="blue.50"
                          borderRadius="md"
                          border="1px"
                          borderColor="blue.200"
                        >
                          <Text color="blue.800" fontStyle="italic">
                            "{selectedCollection.remarks}"
                          </Text>
                        </Box>
                      </CardBody>
                    </Card>
                  )}

                  {/* Timestamps Card */}
                  <Card>
                    <CardHeader pb={3}>
                      <Heading size="md" color="blue.600">
                        System Information
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Created At
                          </FormLabel>
                          <Box>
                            {new Date(
                              selectedCollection.created_at,
                            ).toLocaleDateString()}
                            <Text fontSize="sm" color="gray.600">
                              {new Date(
                                selectedCollection.created_at,
                              ).toLocaleTimeString()}
                            </Text>
                          </Box>
                        </FormControl>
                        <FormControl>
                          <FormLabel fontWeight="bold" color="gray.700">
                            Last Updated
                          </FormLabel>
                          <Box>
                            {new Date(
                              selectedCollection.updated_at,
                            ).toLocaleDateString()}
                            <Text fontSize="sm" color="gray.600">
                              {new Date(
                                selectedCollection.updated_at,
                              ).toLocaleTimeString()}
                            </Text>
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
                <Button
                  colorScheme="blue"
                  onClick={() => {
                    handleEdit(selectedCollection);
                    onViewDetailsClose();
                    setActiveTab(0);
                  }}
                  leftIcon={<EditIcon />}
                >
                  Edit Collection
                </Button>
                <Button variant="outline" onClick={onViewDetailsClose}>
                  Close
                </Button>
              </HStack>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Box>
    </Container>
  );
};

export default BloodCollectionForm;
