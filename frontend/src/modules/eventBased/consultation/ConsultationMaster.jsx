import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Heading,
  Text,
  Input,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  useToast,
  Tag,
  Grid,
  GridItem,
  FormControl,
  FormLabel,
  FormErrorMessage,
  Select,
  Spinner,
  Tooltip,
  Alert,
  AlertIcon,
  AlertDescription,
  CloseButton,
  Stack,
  Flex,
  InputGroup,
  InputLeftElement,
  Container,
  Card,
  CardBody,
  CardHeader,
  Badge,
  Divider,
  HStack,
  VStack,
} from "@chakra-ui/react";
import {
  AddIcon,
  EditIcon,
  DeleteIcon,
  SearchIcon,
  RepeatIcon,
  CloseIcon,
  CheckIcon,
  TimeIcon,
  ChevronRightIcon,
  CalendarIcon,
} from "@chakra-ui/icons";
import { format } from "date-fns";
import axios from "axios";
import { useAuth } from "../../../context/AuthContext";

// Validation functions
const validateConsultation = (data) => {
  const errors = {};

  if (!data.consultation_code || data.consultation_code.trim() === "") {
    errors.consultation_code = "Consultation code is required";
  } else if (data.consultation_code.length > 50) {
    errors.consultation_code = "Code must be 50 characters or less";
  }

  if (!data.consultation_name || data.consultation_name.trim() === "") {
    errors.consultation_name = "Consultation name is required";
  } else if (data.consultation_name.length > 150) {
    errors.consultation_name = "Name must be 150 characters or less";
  }

  return errors;
};

const ConsultationMaster = () => {
  const { user } = useAuth();
  // State management
  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Modals
  const addModal = useDisclosure();
  const editModal = useDisclosure();
  const deleteModal = useDisclosure();

  const [selectedConsultation, setSelectedConsultation] = useState(null);
  const [formData, setFormData] = useState({
    consultation_code: "",
    consultation_name: "",
    created_by: user?.id,
    updated_by: user?.id,
  });
  const [formErrors, setFormErrors] = useState({});

  // Toast for notifications
  const toast = useToast();

  // Dialog mode
  const [dialogMode, setDialogMode] = useState("create");

  const fetchConsultations = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/consultations`,
      );

      setConsultations(response.data?.data ?? response.data);
    } catch (error) {
      showToast("Error fetching consultations", "error");
    } finally {
      setLoading(false);
    }
  };

  //   Fetch consultations on component mount
  useEffect(() => {
    fetchConsultations();
  }, []);

  const showToast = (message, status = "success") => {
    toast({
      title: message,
      status,
      duration: 4000,
      isClosable: true,
      position: "bottom-right",
    });
  };

  // Dialog handlers
  const handleOpenCreateDialog = () => {
    setFormData({
      consultation_code: "",
      consultation_name: "",
      created_by: user?.id,
      updated_by: user?.id,
    });
    setFormErrors({});
    setDialogMode("create");
    addModal.onOpen();
  };

  const handleOpenEditDialog = (consultation) => {
    setSelectedConsultation(consultation);
    setFormData({
      consultation_code: consultation.consultation_code,
      consultation_name: consultation.consultation_name,
      created_by: consultation.created_by,
      updated_by: user?.id,
    });
    setFormErrors({});
    setDialogMode("edit");
    editModal.onOpen();
  };

  const handleCloseDialog = () => {
    addModal.onClose();
    editModal.onClose();
    setSelectedConsultation(null);
    setFormErrors({});
  };

  // Form input handlers
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Clear error for this field when user starts typing
    if (formErrors[name]) {
      setFormErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  // Form submission
  const handleSubmit = async () => {
    // Validate form
    const errors = validateConsultation(formData);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    try {
      if (dialogMode === "create") {
        const exists = consultations.some(
          (c) => c.consultation_code === formData.consultation_code,
        );
        if (exists) {
          setFormErrors((prev) => ({
            ...prev,
            consultation_code: "Consultation code already exists",
          }));
          return;
        }

        await axios.post(
          `${import.meta.env.VITE_API_URL}/consultations`,
          formData,
        );
        showToast("Consultation created successfully");
      } else {
        await axios.put(
          `${import.meta.env.VITE_API_URL}/consultations/${selectedConsultation.consultation_id}`,
          formData,
        );
        showToast("Consultation updated successfully");
      }

      await fetchConsultations();
      handleCloseDialog();
    } catch (error) {
      showToast(
        `Error ${dialogMode === "create" ? "creating" : "updating"} consultation`,
        "error",
      );
    }
  };

  // Delete consultation
  const handleDeleteClick = (consultation) => {
    setSelectedConsultation(consultation);
    deleteModal.onOpen();
  };

  const handleConfirmDelete = async () => {
    try {
      await axios.delete(
        `${import.meta.env.VITE_API_URL}/consultations/${selectedConsultation.consultation_id}`,
      );
      showToast("Consultation deleted successfully");
      await fetchConsultations();
    } catch (error) {
      showToast("Error deleting consultation", "error");
    } finally {
      deleteModal.onClose();
      setSelectedConsultation(null);
    }
  };

  // Format date for display
  const formatDate = (dateString) => {
    try {
      return format(new Date(dateString), "dd/MM/yyyy");
    } catch {
      return dateString;
    }
  };

  // Render loading state
  if (loading && consultations.length === 0) {
    return (
      <Flex justify="center" align="center" minH="400px">
        <Spinner size="xl" color="blue.500" />
      </Flex>
    );
  }

  return (
    <Container maxW="container.xl" py={6}>
      {/* Header */}
      <Card mb={6} shadow="sm">
        <CardBody>
          <Flex justify="space-between" align="center" mb={4}>
            <VStack align="start" spacing={1}>
              <Heading size="lg" color="gray.700">
                Consultation Master
              </Heading>
              <Text color="gray.500" fontSize="sm">
                Manage consultation types and their details
              </Text>
            </VStack>
            <Button
              leftIcon={<AddIcon />}
              colorScheme="blue"
              onClick={handleOpenCreateDialog}
              size="md"
            >
              Add Consultation
            </Button>
          </Flex>
        </CardBody>
      </Card>

      {/* Consultations Table */}
      <Card shadow="sm">
        <CardBody p={0}>
          <Box overflowX="auto">
            <Table variant="simple" size="md">
              <Thead bg="blue.50">
                <Tr>
                  <Th color="gray.700" fontWeight="bold" py={4}>
                    Code
                  </Th>
                  <Th color="gray.700" fontWeight="bold">
                    Name
                  </Th>
                  <Th color="gray.700" fontWeight="bold">
                    Created At
                  </Th>
                  <Th color="gray.700" fontWeight="bold">
                    Updated At
                  </Th>
                  <Th color="gray.700" fontWeight="bold" textAlign="center">
                    Actions
                  </Th>
                </Tr>
              </Thead>
              <Tbody>
                {consultations.length === 0 ? (
                  <Tr>
                    <Td colSpan={5} py={8} textAlign="center">
                      <VStack spacing={2}>
                        <Text color="gray.500">
                          {searchTerm
                            ? "No consultations found matching your search"
                            : "No consultations found"}
                        </Text>
                        {searchTerm && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSearchTerm("")}
                          >
                            Clear search
                          </Button>
                        )}
                      </VStack>
                    </Td>
                  </Tr>
                ) : (
                  consultations.map((consultation) => (
                    <Tr
                      key={consultation.consultation_code}
                      _hover={{ bg: "gray.50" }}
                    >
                      <Td>
                        <Badge
                          colorScheme="blue"
                          fontSize="sm"
                          px={3}
                          py={1}
                          borderRadius="full"
                        >
                          {consultation.consultation_code}
                        </Badge>
                      </Td>
                      <Td fontWeight="medium">
                        {consultation.consultation_name}
                      </Td>
                      <Td>
                        <HStack spacing={1}>
                          <CalendarIcon color="gray.400" boxSize={3} />
                          <Text fontSize="sm" color="gray.600">
                            {formatDate(consultation.created_at)}
                          </Text>
                        </HStack>
                      </Td>
                      <Td>
                        <HStack spacing={1}>
                          <CalendarIcon color="gray.400" boxSize={3} />
                          <Text fontSize="sm" color="gray.600">
                            {consultation.updated_at
                              ? formatDate(consultation?.updated_at)
                              : "—"}
                          </Text>
                        </HStack>
                      </Td>
                      <Td textAlign="center">
                        <HStack spacing={2} justify="center">
                          <Tooltip label="Edit consultation" hasArrow>
                            <IconButton
                              icon={<EditIcon />}
                              colorScheme="blue"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenEditDialog(consultation)}
                              aria-label="Edit consultation"
                            />
                          </Tooltip>
                          <Tooltip label="Delete consultation" hasArrow>
                            <IconButton
                              icon={<DeleteIcon />}
                              colorScheme="red"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteClick(consultation)}
                              aria-label="Delete consultation"
                            />
                          </Tooltip>
                        </HStack>
                      </Td>
                    </Tr>
                  ))
                )}
              </Tbody>
            </Table>
          </Box>
        </CardBody>
      </Card>

      {/* Add Consultation Modal */}
      <Modal isOpen={addModal.isOpen} onClose={addModal.onClose} size="md">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader borderBottomWidth="1px">
            <Heading size="md">Add New Consultation</Heading>
          </ModalHeader>
          <ModalBody py={6}>
            <Stack spacing={4}>
              <FormControl
                isInvalid={!!formErrors.consultation_code}
                isRequired
              >
                <FormLabel>Consultation Code</FormLabel>
                <Input
                  name="consultation_code"
                  value={formData.consultation_code}
                  onChange={handleInputChange}
                  placeholder="Enter unique code (max 50 chars)"
                  maxLength={50}
                />
                <FormErrorMessage>
                  {formErrors.consultation_code}
                </FormErrorMessage>
              </FormControl>

              <FormControl
                isInvalid={!!formErrors.consultation_name}
                isRequired
              >
                <FormLabel>Consultation Name</FormLabel>
                <Input
                  name="consultation_name"
                  value={formData.consultation_name}
                  onChange={handleInputChange}
                  placeholder="Enter consultation name (max 150 chars)"
                  maxLength={150}
                />
                <FormErrorMessage>
                  {formErrors.consultation_name}
                </FormErrorMessage>
              </FormControl>
            </Stack>
          </ModalBody>
          <ModalFooter borderTopWidth="1px">
            <Button variant="ghost" mr={3} onClick={addModal.onClose}>
              Cancel
            </Button>
            <Button colorScheme="blue" onClick={handleSubmit}>
              Create Consultation
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Edit Consultation Modal */}
      <Modal isOpen={editModal.isOpen} onClose={editModal.onClose} size="md">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader borderBottomWidth="1px">
            <Heading size="md">Edit Consultation</Heading>
          </ModalHeader>
          <ModalBody py={6}>
            <Stack spacing={4}>
              <FormControl
                isInvalid={!!formErrors.consultation_code}
                isRequired
              >
                <FormLabel>Consultation Code</FormLabel>
                <Input
                  name="consultation_code"
                  value={formData.consultation_code}
                  onChange={handleInputChange}
                  placeholder="Enter unique code"
                  maxLength={50}
                  isDisabled
                  bg="gray.50"
                />
                <FormErrorMessage>
                  {formErrors.consultation_code}
                </FormErrorMessage>
              </FormControl>

              <FormControl
                isInvalid={!!formErrors.consultation_name}
                isRequired
              >
                <FormLabel>Consultation Name</FormLabel>
                <Input
                  name="consultation_name"
                  value={formData.consultation_name}
                  onChange={handleInputChange}
                  placeholder="Enter consultation name"
                  maxLength={150}
                />
                <FormErrorMessage>
                  {formErrors.consultation_name}
                </FormErrorMessage>
              </FormControl>
            </Stack>
          </ModalBody>
          <ModalFooter borderTopWidth="1px">
            <Button variant="ghost" mr={3} onClick={editModal.onClose}>
              Cancel
            </Button>
            <Button colorScheme="blue" onClick={handleSubmit}>
              Update Consultation
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteModal.isOpen}
        onClose={deleteModal.onClose}
        size="sm"
      >
        <ModalOverlay />
        <ModalContent>
          <ModalHeader borderBottomWidth="1px">
            <Heading size="md" color="red.600">
              Confirm Delete
            </Heading>
          </ModalHeader>
          <ModalBody py={6}>
            <VStack spacing={4} align="start">
              <Alert status="warning" borderRadius="md">
                <AlertIcon />
                <AlertDescription>
                  This action cannot be undone.
                </AlertDescription>
              </Alert>
              <Text>
                Are you sure you want to delete consultation{" "}
                <Badge colorScheme="red" fontSize="sm" mx={1}>
                  {selectedConsultation?.consultation_code}
                </Badge>{" "}
                - {selectedConsultation?.consultation_name}?
              </Text>
            </VStack>
          </ModalBody>
          <ModalFooter borderTopWidth="1px">
            <Button variant="ghost" mr={3} onClick={deleteModal.onClose}>
              Cancel
            </Button>
            <Button colorScheme="red" onClick={handleConfirmDelete}>
              Delete
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Container>
  );
};

export default ConsultationMaster;
