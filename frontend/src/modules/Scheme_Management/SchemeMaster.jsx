import React, { useState, useEffect } from "react";
import {
  Box,
  VStack,
  HStack,
  Grid,
  Card,
  CardHeader,
  CardBody,
  Text,
  Heading,
  Button,
  Input,
  Select,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  FormControl,
  FormLabel,
  Textarea,
  Switch,
  Badge,
  useToast,
  Alert,
  AlertIcon,
  InputGroup,
  InputLeftElement,
  Flex,
  Tag,
  TagLabel,
  Tooltip,
  Container,
  Divider,
} from "@chakra-ui/react";
import { AddIcon, EditIcon, DeleteIcon, SearchIcon, ViewIcon } from "@chakra-ui/icons";
import { schemeMasterAPI } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";

const SchemeMaster = () => {
  const { user } = useAuth();
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [editingScheme, setEditingScheme] = useState(null);
  const [formLoading, setFormLoading] = useState(false);

  const [formData, setFormData] = useState({
    scheme_name: "",
    schemme_code: "",
    scheme_type: "",
    description: "",
    is_medicine_included: false,
    is_active: true,
    created_by: user.id,
    updated_by: user.id,
  });

  const [errors, setErrors] = useState({});

  const fetchSchemes = async () => {
    setLoading(true);
    try {
      const res = await schemeMasterAPI.getAllSchemes();
      if (res.data.success) setSchemes(res.data.data);
    } catch (error) {
      toast({
        title: "Error fetching schemes",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchemes();
  }, []);

  const handleCreateNew = () => {
    setEditingScheme(null);
    setFormData({
      scheme_name: "",
      schemme_code: "",
      scheme_type: "",
      description: "",
      is_medicine_included: false,
      is_active: true,
      created_by: user.id,
      updated_by: user.id,
    });
    setErrors({});
    onOpen();
  };

  const handleEdit = (scheme) => {
    setEditingScheme(scheme);
    setFormData({ ...scheme, updated_by: user.id });
    setErrors({});
    onOpen();
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const validate = () => {
    const e = {};
    if (!formData.scheme_name.trim()) e.scheme_name = "Scheme name is required";
    if (!formData.schemme_code.trim()) e.schemme_code = "Scheme code is required";
    if (!formData.scheme_type) e.scheme_type = "Please select a scheme type";
    
    // Validate scheme code format (alphanumeric, 3-10 chars)
    if (formData.schemme_code.trim() && !/^[A-Za-z0-9]{3,10}$/.test(formData.schemme_code.trim())) {
      e.schemme_code = "Code must be 3-10 alphanumeric characters";
    }
    
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setFormLoading(true);

    try {
      let res;
      if (editingScheme) {
        res = await schemeMasterAPI.updateScheme(
          editingScheme.scheme_id,
          formData
        );
      } else {
        res = await schemeMasterAPI.addScheme(formData);
      }

      toast({
        title: res.data.message,
        status: "success",
        duration: 2000,
        isClosable: true,
        position: "top-right",
      });

      onClose();
      fetchSchemes();
    } catch (err) {
      toast({
        title: "Error saving scheme",
        description: err.response?.data?.message || "Please try again",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this scheme?")) {
      setLoading(true);
      try {
        const res = await schemeMasterAPI.deleteScheme(id);
        toast({ 
          title: res.data.message, 
          status: "success", 
          duration: 2000,
          position: "top-right",
        });
        fetchSchemes();
      } catch (err) {
        toast({
          title: "Error deleting scheme",
          status: "error",
          duration: 3000,
          position: "top-right",
        });
      } finally {
        setLoading(false);
      }
    }
  };

  const filteredSchemes = schemes.filter((s) =>
    s.scheme_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.schemme_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.scheme_type.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getSchemeTypeColor = (type) => {
    switch (type) {
      case "Tariff": return "blue";
      case "Percentage": return "purple";
      case "Category": return "orange";
      default: return "gray";
    }
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Container maxW="container.xl" py={8}>
      <VStack spacing={8} align="stretch">
        {/* Header Section */}
        <Box>
          <Flex justify="space-between" align="center" mb={4}>
            <Box>
              <Heading size="xl" color="gray.800" mb={2}>
                Schemes Management
              </Heading>
              <Text color="gray.600" fontSize="lg">
                Manage healthcare & insurance schemes
              </Text>
            </Box>
            <Box>
              <Text fontSize="sm" color="gray.500">
                Total Schemes: <strong>{schemes.length}</strong>
              </Text>
              <Text fontSize="sm" color="gray.500">
                Showing: <strong>{filteredSchemes.length}</strong>
              </Text>
            </Box>
          </Flex>
          <Divider />
        </Box>

        {/* Search and Actions Card */}
        <Card 
          variant="outline" 
          borderColor="gray.200"
          boxShadow="sm"
          borderRadius="lg"
        >
          <CardBody py={6}>
            <Grid templateColumns={{ base: "1fr", md: "1fr auto" }} gap={6}>
              <FormControl>
                <FormLabel fontWeight="medium" color="gray.700">
                  Search Schemes
                </FormLabel>
                <InputGroup size="lg">
                  <InputLeftElement pointerEvents="none">
                    <SearchIcon color="medical.500" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search by name, code, or type..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    borderRadius="md"
                    borderColor="gray.300"
                    _focus={{ borderColor: "medical.500", boxShadow: "0 0 0 1px medical.500" }}
                    _hover={{ borderColor: "gray.400" }}
                  />
                </InputGroup>
              </FormControl>

              <Flex align="flex-end">
                <Button
                  leftIcon={<AddIcon />}
                  colorScheme="medical"
                  size="lg"
                  onClick={handleCreateNew}
                  borderRadius="md"
                  boxShadow="md"
                  _hover={{ transform: "translateY(-2px)", boxShadow: "lg" }}
                  transition="all 0.2s"
                >
                  Add New Scheme
                </Button>
              </Flex>
            </Grid>
          </CardBody>
        </Card>

        {/* Table Section */}
        <Card 
          variant="outline" 
          borderColor="gray.200"
          boxShadow="sm"
          borderRadius="lg"
          overflow="hidden"
        >
          <CardHeader 
            bg="gray.50" 
            borderBottom="1px" 
            borderColor="gray.200"
            py={4}
          >
            <Flex justify="space-between" align="center">
              <Heading size="md" color="gray.800">
                All Schemes
              </Heading>
              <Tag size="lg" colorScheme="medical" borderRadius="full">
                <TagLabel>{filteredSchemes.length} schemes</TagLabel>
              </Tag>
            </Flex>
          </CardHeader>
          <CardBody p={0}>
            <Box overflowX="auto">
              <Table variant="simple" size="md">
                <Thead bg="medical.50">
                  <Tr>
                    <Th color="gray.700" py={4} px={6}>Name</Th>
                    <Th color="gray.700" py={4}>Code</Th>
                    <Th color="gray.700" py={4}>Type</Th>
                    <Th color="gray.700" py={4}>Medicine</Th>
                    <Th color="gray.700" py={4}>Status</Th>
                    <Th color="gray.700" py={4} textAlign="center">Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {filteredSchemes.map((scheme) => (
                    <Tr 
                      key={scheme.scheme_id} 
                      _hover={{ bg: "gray.50" }}
                      transition="background 0.2s"
                      borderBottom="1px"
                      borderColor="gray.100"
                    >
                      <Td px={6} py={4}>
                        <VStack align="start" spacing={1}>
                          <Text fontWeight="semibold" color="gray.800">
                            {scheme.scheme_name}
                          </Text>
                          {scheme.description && (
                            <Text fontSize="sm" color="gray.500" noOfLines={1}>
                              {scheme.description}
                            </Text>
                          )}
                        </VStack>
                      </Td>
                      <Td py={4}>
                        <Tag 
                          size="md" 
                          colorScheme="blue" 
                          borderRadius="full"
                          px={3}
                          py={1}
                        >
                          <TagLabel>{scheme.schemme_code}</TagLabel>
                        </Tag>
                      </Td>
                      <Td py={4}>
                        <Badge 
                          colorScheme={getSchemeTypeColor(scheme.scheme_type)}
                          px={3}
                          py={1}
                          borderRadius="full"
                          fontSize="sm"
                        >
                          {scheme.scheme_type}
                        </Badge>
                      </Td>
                      <Td py={4}>
                        <Badge 
                          colorScheme={scheme.is_medicine_included ? "green" : "gray"}
                          px={3}
                          py={1}
                          borderRadius="full"
                          fontSize="sm"
                        >
                          {scheme.is_medicine_included ? "Included ✓" : "Excluded"}
                        </Badge>
                      </Td>
                      <Td py={4}>
                        <Flex align="center" gap={2}>
                          <Box
                            w="8px"
                            h="8px"
                            borderRadius="full"
                            bg={scheme.is_active ? "green.500" : "red.500"}
                          />
                          <Badge 
                            colorScheme={scheme.is_active ? "green" : "red"}
                            variant="subtle"
                            px={3}
                            py={1}
                            borderRadius="md"
                          >
                            {scheme.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </Flex>
                      </Td>
                      <Td py={4}>
                        <HStack justify="center" spacing={2}>
                          <Tooltip label="Edit scheme" hasArrow>
                            <IconButton
                              icon={<EditIcon />}
                              size="sm"
                              colorScheme="blue"
                              variant="outline"
                              onClick={() => handleEdit(scheme)}
                              borderRadius="md"
                            />
                          </Tooltip>
                          <Tooltip label="Delete scheme" hasArrow>
                            <IconButton
                              icon={<DeleteIcon />}
                              size="sm"
                              colorScheme="red"
                              variant="outline"
                              onClick={() => handleDelete(scheme.scheme_id)}
                              borderRadius="md"
                            />
                          </Tooltip>
                        </HStack>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </Box>

            {filteredSchemes.length === 0 && (
              <Box py={10} textAlign="center">
                <Alert 
                  status="info" 
                  variant="subtle" 
                  borderRadius="md"
                  maxW="md"
                  mx="auto"
                >
                  <AlertIcon />
                  {searchTerm ? (
                    <Text>No schemes found matching "{searchTerm}"</Text>
                  ) : (
                    <Text>No schemes available. Click "Add New Scheme" to create one.</Text>
                  )}
                </Alert>
              </Box>
            )}
          </CardBody>
        </Card>
      </VStack>

      {/* Modal Form */}
      <Modal 
        isOpen={isOpen} 
        onClose={onClose} 
        size="lg" 
        isCentered
        closeOnOverlayClick={false}
      >
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(4px)" />
        <ModalContent borderRadius="xl" boxShadow="xl">
          <ModalHeader 
            bg={editingScheme ? "blue.50" : "medical.50"} 
            borderBottom="1px"
            borderColor="gray.200"
            py={6}
          >
            <VStack align="start" spacing={1}>
              <Heading size="lg">
                {editingScheme ? "Edit Scheme" : "Create New Scheme"}
              </Heading>
              <Text fontSize="sm" color="gray.600">
                {editingScheme ? "Update the scheme details" : "Fill in the details to add a new scheme"}
              </Text>
            </VStack>
          </ModalHeader>
          <ModalBody py={8}>
            <VStack spacing={6}>
              <Grid templateColumns="repeat(2, 1fr)" gap={6} w="100%">
                <FormControl isRequired isInvalid={errors.scheme_name}>
                  <FormLabel fontWeight="medium" color="gray.700">
                    Scheme Name
                  </FormLabel>
                  <Input
                    value={formData.scheme_name}
                    onChange={(e) => handleChange("scheme_name", e.target.value)}
                    placeholder="Enter scheme name"
                    size="lg"
                    borderRadius="md"
                    borderColor={errors.scheme_name ? "red.300" : "gray.300"}
                    _focus={{ 
                      borderColor: errors.scheme_name ? "red.500" : "medical.500", 
                      boxShadow: `0 0 0 1px ${errors.scheme_name ? "red.500" : "medical.500"}` 
                    }}
                  />
                  {errors.scheme_name && (
                    <Text color="red.500" fontSize="sm" mt={2}>
                      {errors.scheme_name}
                    </Text>
                  )}
                </FormControl>

                <FormControl isRequired isInvalid={errors.schemme_code}>
                  <FormLabel fontWeight="medium" color="gray.700">
                    Scheme Code
                  </FormLabel>
                  <Input
                    value={formData.schemme_code}
                    onChange={(e) => handleChange("schemme_code", e.target.value)}
                    placeholder="e.g., TAR001"
                    size="lg"
                    borderRadius="md"
                    borderColor={errors.schemme_code ? "red.300" : "gray.300"}
                    _focus={{ 
                      borderColor: errors.schemme_code ? "red.500" : "medical.500", 
                      boxShadow: `0 0 0 1px ${errors.schemme_code ? "red.500" : "medical.500"}` 
                    }}
                  />
                  {errors.schemme_code && (
                    <Text color="red.500" fontSize="sm" mt={2}>
                      {errors.schemme_code}
                    </Text>
                  )}
                </FormControl>
              </Grid>

              <FormControl isRequired isInvalid={errors.scheme_type} w="100%">
                <FormLabel fontWeight="medium" color="gray.700">
                  Scheme Type
                </FormLabel>
                <Select
                  value={formData.scheme_type}
                  onChange={(e) => handleChange("scheme_type", e.target.value)}
                  placeholder="Select scheme type"
                  size="lg"
                  borderRadius="md"
                  borderColor={errors.scheme_type ? "red.300" : "gray.300"}
                  _focus={{ 
                    borderColor: errors.scheme_type ? "red.500" : "medical.500", 
                    boxShadow: `0 0 0 1px ${errors.scheme_type ? "red.500" : "medical.500"}` 
                  }}
                >
                  <option value="Tariff">Tariff</option>
                  <option value="Percentage">Percentage</option>
                  <option value="Category">Category</option>
                </Select>
                {errors.scheme_type && (
                  <Text color="red.500" fontSize="sm" mt={2}>
                    {errors.scheme_type}
                  </Text>
                )}
              </FormControl>

              <FormControl w="100%">
                <FormLabel fontWeight="medium" color="gray.700">
                  Description
                  <Text as="span" color="gray.400" fontSize="sm" ml={2}>
                    (Optional)
                  </Text>
                </FormLabel>
                <Textarea
                  value={formData.description}
                  onChange={(e) => handleChange("description", e.target.value)}
                  placeholder="Enter scheme description"
                  size="lg"
                  borderRadius="md"
                  rows={3}
                  borderColor="gray.300"
                  _focus={{ borderColor: "medical.500", boxShadow: "0 0 0 1px medical.500" }}
                />
              </FormControl>

              <Grid templateColumns="repeat(2, 1fr)" gap={6} w="100%">
                <FormControl>
                  <Card variant="outline" p={4} borderRadius="md">
                    <Flex align="center" justify="space-between">
                      <Box>
                        <FormLabel mb={1} fontWeight="medium" color="gray.700">
                          Medicine Included
                        </FormLabel>
                        <Text fontSize="sm" color="gray.500">
                          Includes medicines in scheme
                        </Text>
                      </Box>
                      <Switch
                        isChecked={formData.is_medicine_included}
                        onChange={(e) =>
                          handleChange("is_medicine_included", e.target.checked)
                        }
                        colorScheme="green"
                        size="lg"
                      />
                    </Flex>
                  </Card>
                </FormControl>

                <FormControl>
                  <Card variant="outline" p={4} borderRadius="md">
                    <Flex align="center" justify="space-between">
                      <Box>
                        <FormLabel mb={1} fontWeight="medium" color="gray.700">
                          Active Status
                        </FormLabel>
                        <Text fontSize="sm" color="gray.500">
                          Scheme is active
                        </Text>
                      </Box>
                      <Switch
                        isChecked={formData.is_active}
                        onChange={(e) => handleChange("is_active", e.target.checked)}
                        colorScheme="green"
                        size="lg"
                      />
                    </Flex>
                  </Card>
                </FormControl>
              </Grid>
            </VStack>
          </ModalBody>
          <ModalFooter 
            borderTop="1px"
            borderColor="gray.200"
            py={6}
          >
            <HStack spacing={4} w="100%" justify="flex-end">
              <Button
                variant="outline"
                size="lg"
                onClick={onClose}
                borderRadius="md"
                px={8}
                disabled={formLoading}
              >
                Cancel
              </Button>
              <Button
                colorScheme="medical"
                size="lg"
                onClick={handleSubmit}
                borderRadius="md"
                px={8}
                isLoading={formLoading}
                loadingText={editingScheme ? "Updating..." : "Creating..."}
                boxShadow="md"
                _hover={{ transform: "translateY(-1px)", boxShadow: "lg" }}
                transition="all 0.2s"
              >
                {editingScheme ? "Update Scheme" : "Create Scheme"}
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Container>
  );
};

export default SchemeMaster;