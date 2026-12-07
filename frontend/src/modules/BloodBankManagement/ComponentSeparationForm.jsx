import React, { useState } from "react";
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
  Card,
  CardHeader,
  CardBody,
  SimpleGrid,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Text,
} from "@chakra-ui/react";
import { AddIcon } from "@chakra-ui/icons";
import { useEffect } from "react";
import { bloodManagementMasterAPI } from "../../utils/api";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { useAuth } from "../../context/AuthContext";

const BloodComponentSeparationForm = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || null;
  const [formData, setFormData] = useState({
    // Component Separation Data
    collection_id: "",
    separated_by: user?.id,
    separation_method: "",
    separation_date: new Date().toISOString().split("T")[0],
    remarks: "",

    // Blood Inventory Data (for components)
    components: [
      {
        component_type: "",
        component_id: "",
        volume_ml: "",
        expiry_date: "",
        storage_location: "",
        storage_temperature: "",
        status: "Available",
      },
    ],
  });

  const toast = useToast();

  //details od donor with blood collection details
  const [bloodBagsDetails, setBloodBagsDetails] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const getDonorWithCollections = async () => {
      setLoading(true);
      try {
        const response =
          await bloodManagementMasterAPI.getCollectedBloodDetails(hospital_id);
        setBloodBagsDetails(response.data.results);
        // console.log(response.data.results);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    getDonorWithCollections();
  }, []);

  const selectedBag = bloodBagsDetails.find(
    (bag) => bag.collection_id === parseInt(formData.collection_id),
  );

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleComponentChange = (index, field, value) => {
    setFormData((prev) => ({
      ...prev,
      components: prev.components.map((comp, i) =>
        i === index ? { ...comp, [field]: value } : comp,
      ),
    }));
  };

  const addComponent = () => {
    setFormData((prev) => ({
      ...prev,
      components: [
        ...prev.components,
        {
          component_type: "",
          component_id: "",
          volume_ml: "",
          expiry_date: "",
          storage_location: "",
          storage_temperature: "",
          status: "Available",
        },
      ],
    }));
  };

  const removeComponent = (index) => {
    if (formData.components.length > 1) {
      setFormData((prev) => ({
        ...prev,
        components: prev.components.filter((_, i) => i !== index),
      }));
    }
  };

  const generateComponentId = (componentType) => {
    const timestamp = new Date().getTime();
    const random = Math.floor(Math.random() * 1000);
    const prefix = componentType
      ? componentType.substring(0, 3).toUpperCase()
      : "CMP";
    return `${prefix}-${timestamp}-${random}`;
  };

  const calculateExpiryDate = (componentType) => {
    const today = new Date();
    let expiryDays = 0;

    switch (componentType) {
      case "PRBC":
        expiryDays = 42; // 42 days for PRBC
        break;
      case "PLASMA":
        expiryDays = 365; // 1 year for frozen plasma
        break;
      case "PLATELETS":
        expiryDays = 5; // 5 days for platelets
        break;
      case "CRYO":
        expiryDays = 365; // 1 year for cryoprecipitate
        break;
      default:
        expiryDays = 42;
    }

    const expiryDate = new Date(today);
    expiryDate.setDate(today.getDate() + expiryDays);
    return expiryDate.toISOString().split("T")[0];
  };

  const getStorageTemperature = (componentType) => {
    switch (componentType) {
      case "PRBC":
        return "1-6°C";
      case "PLASMA":
        return "-18°C or below";
      case "PLATELETS":
        return "20-24°C";
      case "CRYO":
        return "-18°C or below";
      default:
        return "1-6°C";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    // Validation
    if (!formData.collection_id || !formData.separated_by) {
      toast({
        title: "Missing required fields",
        description: "Please fill in all required fields",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // Validate components
    const invalidComponents = formData.components.some(
      (comp) => !comp.component_type || !comp.volume_ml || !comp.expiry_date,
    );

    if (invalidComponents) {
      toast({
        title: "Incomplete component data",
        description: "Please fill all required fields for each component",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      // Prepare data for API submission
      const separationData = {
        collection_id: formData.collection_id,
        separated_by: formData.separated_by,
        separation_method: formData.separation_method,
        separation_date: formData.separation_date,
        remarks: formData.remarks,
      };

      const inventoryData = formData.components.map((comp) => ({
        donor_id: selectedBag.donor_id,
        collection_id: formData.collection_id,
        component_type: comp.component_type,
        component_id: comp.component_id,
        bag_number: selectedBag.bag_number,
        volume_ml: comp.volume_ml,
        expiry_date: comp.expiry_date,
        storage_location: comp.storage_location,
        storage_temperature: comp.storage_temperature,
        status: comp.status,
      }));

      // console.log("Separation Data:", separationData);
      // console.log("Inventory Data:", inventoryData);

      await bloodManagementMasterAPI.storeComponents({
        separationData,
        inventoryData,
        hospital_id
      });

      //   console.log(response.data);

      toast({
        title: "Separation Completed",
        description:
          "Blood components have been successfully separated and stored",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      clearForm();
    } catch (error) {
      console.error("Error submitting form:", error);
      toast({
        title: "Submission failed",
        description: "Failed to save separation data",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <OverlaySpinner />;

  const clearForm = () => {
    setFormData({
      collection_id: "",
      separated_by: user?.id,
      separation_method: "",
      separation_date: new Date().toISOString().split("T")[0],
      remarks: "",
      components: [
        {
          component_type: "",
          component_id: "",
          volume_ml: "",
          expiry_date: "",
          storage_location: "",
          storage_temperature: "",
          status: "Available",
        },
      ],
    });
  };

  return (
    <Container maxW="auto" py={4}>
      <Card>
        <CardHeader>
          <VStack spacing={2} align="start">
            <Heading as="h1" size="xl">
              Blood Component Separation
            </Heading>
          </VStack>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleSubmit}>
            <VStack spacing={6} align="stretch">
              {/* Blood Bag Selection */}
              <Card variant="outline">
                <CardHeader pb={3}>
                  <Heading size="md" color="gray.700">
                    Select Blood Bag
                  </Heading>
                </CardHeader>
                <CardBody pt={0}>
                  <Grid
                    templateColumns={{ base: "1fr", md: "1fr 1fr" }}
                    gap={4}
                  >
                    <FormControl isRequired>
                      <FormLabel>Blood Bag</FormLabel>
                      <Select
                        name="collection_id"
                        value={formData.collection_id}
                        onChange={handleInputChange}
                        placeholder="Select blood bag"
                      >
                        {bloodBagsDetails.map((bag) => (
                          <option
                            key={bag.collection_id}
                            value={bag.collection_id}
                          >
                            {bag.donor_name} - {bag.bag_number} (
                            {bag.blood_group})
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    {selectedBag && (
                      <FormControl>
                        <FormLabel>Bag Information</FormLabel>
                        <Box p={3} bg="blue.50" borderRadius="md">
                          <SimpleGrid columns={2} spacing={1}>
                            <Text fontSize="sm">
                              <strong>Donor:</strong> {selectedBag.donor_name}
                            </Text>
                            <Text fontSize="sm">
                              <strong>Blood Group:</strong>{" "}
                              {selectedBag.blood_group}
                            </Text>
                            <Text fontSize="sm">
                              <strong>Volume:</strong> {selectedBag.volume_ml}{" "}
                              ml
                            </Text>
                            <Text fontSize="sm">
                              <strong>Collection Date:</strong>{" "}
                              {selectedBag.collection_date}
                            </Text>
                          </SimpleGrid>
                        </Box>
                      </FormControl>
                    )}
                  </Grid>
                </CardBody>
              </Card>

              {/* Separation Details */}
              <Card variant="outline">
                <CardHeader pb={3}>
                  <Heading size="md" color="gray.700">
                    Separation Details
                  </Heading>
                </CardHeader>
                <CardBody pt={0}>
                  <Grid
                    templateColumns={{ base: "1fr", md: "1fr 1fr" }}
                    gap={4}
                  >
                    <FormControl isRequired isDisabled={true}>
                      <FormLabel>Separated By (Staff ID)</FormLabel>
                      <Input
                        name="separated_by"
                        type="number"
                        value={formData.separated_by}
                        onChange={handleInputChange}
                        placeholder="Enter staff ID"
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel>Separation Date</FormLabel>
                      <Input
                        name="separation_date"
                        type="date"
                        value={formData.separation_date}
                        onChange={handleInputChange}
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel>Separation Method</FormLabel>
                      <Select
                        name="separation_method"
                        value={formData.separation_method}
                        onChange={handleInputChange}
                        placeholder="Select method"
                      >
                        <option value="manual_centrifugation">
                          Manual Centrifugation
                        </option>
                        <option value="automated_apheresis">
                          Automated Apheresis
                        </option>
                        <option value="gravity_separation">
                          Gravity Separation
                        </option>
                        <option value="closed_system">Closed System</option>
                      </Select>
                    </FormControl>
                  </Grid>

                  <FormControl mt={4}>
                    <FormLabel>Remarks</FormLabel>
                    <Textarea
                      name="remarks"
                      value={formData.remarks}
                      onChange={handleInputChange}
                      placeholder="Any remarks about the separation process..."
                      rows={3}
                    />
                  </FormControl>
                </CardBody>
              </Card>

              {/* Components Section */}
              <Card variant="outline">
                <CardHeader pb={3}>
                  <HStack justify="space-between">
                    <Heading size="md" color="gray.700">
                      Blood Components
                    </Heading>
                    <Button
                      onClick={addComponent}
                      colorScheme="blue"
                      size="sm"
                      leftIcon={<AddIcon />}
                    >
                      Add Component
                    </Button>
                  </HStack>
                </CardHeader>
                <CardBody pt={0}>
                  <VStack spacing={4} align="stretch">
                    {formData.components.map((component, index) => (
                      <Box
                        key={index}
                        p={4}
                        border="1px"
                        borderColor="gray.200"
                        borderRadius="md"
                      >
                        <HStack justify="space-between" mb={3}>
                          <Heading size="sm" color="gray.600">
                            Component {index + 1}
                          </Heading>
                          {formData.components.length > 1 && (
                            <Button
                              size="sm"
                              colorScheme="red"
                              variant="ghost"
                              onClick={() => removeComponent(index)}
                            >
                              Remove
                            </Button>
                          )}
                        </HStack>

                        <Grid
                          templateColumns={{
                            base: "1fr",
                            md: "1fr 1fr",
                            lg: "repeat(3, 1fr)",
                          }}
                          gap={4}
                        >
                          <FormControl isRequired>
                            <FormLabel>Component Type</FormLabel>
                            <Select
                              value={component.component_type}
                              onChange={(e) => {
                                const type = e.target.value;
                                handleComponentChange(
                                  index,
                                  "component_type",
                                  type,
                                );

                                // Auto-generate ID and set expiry date and temperature
                                if (type) {
                                  handleComponentChange(
                                    index,
                                    "component_id",
                                    generateComponentId(type),
                                  );
                                  handleComponentChange(
                                    index,
                                    "expiry_date",
                                    calculateExpiryDate(type),
                                  );
                                  handleComponentChange(
                                    index,
                                    "storage_temperature",
                                    getStorageTemperature(type),
                                  );
                                }
                              }}
                              placeholder="Select component type"
                            >
                              <option value="PRBC">
                                Packed Red Blood Cells (PRBC)
                              </option>
                              <option value="PLASMA">
                                Fresh Frozen Plasma (FFP)
                              </option>
                              <option value="PLATELETS">
                                Platelet Concentrate
                              </option>
                              <option value="CRYO">Cryoprecipitate</option>
                              <option value="WHOLE">Whole Blood</option>
                            </Select>
                          </FormControl>

                          <FormControl isRequired>
                            <FormLabel>Component ID</FormLabel>
                            <Input
                              value={component.component_id}
                              onChange={(e) =>
                                handleComponentChange(
                                  index,
                                  "component_id",
                                  e.target.value,
                                )
                              }
                              placeholder="Auto-generated"
                              bg="gray.50"
                            />
                          </FormControl>

                          <FormControl isRequired>
                            <FormLabel>Volume (ml)</FormLabel>
                            <Input
                              type="number"
                              value={component.volume_ml}
                              onChange={(e) =>
                                handleComponentChange(
                                  index,
                                  "volume_ml",
                                  e.target.value,
                                )
                              }
                              placeholder="Enter volume"
                            />
                          </FormControl>

                          <FormControl isRequired>
                            <FormLabel>Expiry Date</FormLabel>
                            <Input
                              type="date"
                              value={component.expiry_date}
                              onChange={(e) =>
                                handleComponentChange(
                                  index,
                                  "expiry_date",
                                  e.target.value,
                                )
                              }
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel>Storage Location</FormLabel>
                            <Select
                              value={component.storage_location}
                              onChange={(e) =>
                                handleComponentChange(
                                  index,
                                  "storage_location",
                                  e.target.value,
                                )
                              }
                              placeholder="Select location"
                            >
                              <option value="blood_bank_refrigerator">
                                Blood Bank Refrigerator
                              </option>
                              <option value="freezer_1">Freezer -18°C</option>
                              <option value="freezer_2">Freezer -30°C</option>
                              <option value="platelet_incubator">
                                Platelet Incubator
                              </option>
                              <option value="quarantine_area">
                                Quarantine Area
                              </option>
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel>Storage Temperature</FormLabel>
                            <Input
                              value={component.storage_temperature}
                              onChange={(e) =>
                                handleComponentChange(
                                  index,
                                  "storage_temperature",
                                  e.target.value,
                                )
                              }
                              placeholder="Auto-filled"
                              bg="gray.50"
                            />
                          </FormControl>
                        </Grid>
                      </Box>
                    ))}
                  </VStack>
                </CardBody>
              </Card>

              {/* Summary Preview */}
              {selectedBag &&
                formData.components.some((comp) => comp.component_type) && (
                  <Card variant="outline">
                    <CardHeader pb={3}>
                      <Heading size="md" color="gray.700">
                        Separation Summary
                      </Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                      <Table variant="simple">
                        <Thead>
                          <Tr>
                            <Th>Component Type</Th>
                            <Th>Component ID</Th>
                            <Th>Volume (ml)</Th>
                            <Th>Expiry Date</Th>
                            <Th>Storage</Th>
                            <Th>Status</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {formData.components.map(
                            (component, index) =>
                              component.component_type && (
                                <Tr key={index}>
                                  <Td>
                                    <Badge
                                      colorScheme={
                                        component.component_type === "PRBC"
                                          ? "red"
                                          : component.component_type ===
                                              "PLASMA"
                                            ? "blue"
                                            : component.component_type ===
                                                "PLATELETS"
                                              ? "orange"
                                              : "green"
                                      }
                                    >
                                      {component.component_type}
                                    </Badge>
                                  </Td>
                                  <Td>{component.component_id}</Td>
                                  <Td>{component.volume_ml} ml</Td>
                                  <Td>{component.expiry_date}</Td>
                                  <Td>{component.storage_temperature}</Td>
                                  <Td>
                                    <Badge colorScheme="green">
                                      {component.status}
                                    </Badge>
                                  </Td>
                                </Tr>
                              ),
                          )}
                        </Tbody>
                      </Table>
                    </CardBody>
                  </Card>
                )}

              {/* Submit Buttons */}
              <HStack justify="end" spacing={4} pt={4}>
                <Button type="submit" colorScheme="blue" size="md" px={8}>
                  Complete Separation
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  px={8}
                  onClick={clearForm}
                >
                  Clear Form
                </Button>
              </HStack>
            </VStack>
          </form>
        </CardBody>
      </Card>
    </Container>
  );
};

export default BloodComponentSeparationForm;
