import React, { useState } from "react";
import {
  ChakraProvider,
  Box,
  Container,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  FormControl,
  FormLabel,
  Input,
  Select,
  Switch,
  VStack,
  HStack,
  IconButton,
  useToast,
  Card,
  CardHeader,
  CardBody,
  Flex,
  Spacer,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
} from "@chakra-ui/react";
import axios from "axios";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { useEffect } from "react";
import { useAuth } from "../../context/AuthContext";

function BloodComponentPriceMaster() {
  const {user} = useAuth();
  const hospital_id = user?.hospital_id;
  const toast = useToast();
  const [componentTypes, setComponentTypes] = useState([]);
  const [formData, setFormData] = useState({
    component_type: "",
    price_per_unit: "",
    is_active: true,
    hospital_id: hospital_id,
  });
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const getAllComponentPrices = async () => {
      try {
        setLoading(true);
        const response = await axios.get(
          `${import.meta.env.VITE_API_URL}/blood-billing/component-prices`,
          {params: { hospital_id }}
        );
        // console.log(response.data);

        setComponentTypes(response.data);
      } catch (error) {
        console.error("Error fetching component prices:", error);
        toast({
          title: "Error",
          description: "Failed to fetch component prices.",
          status: "error",
          duration: 3000,
        });
      } finally {
        setLoading(false);
      }
    };
    getAllComponentPrices();
  }, []);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const handleNumberChange = (valueString) => {
    setFormData({
      ...formData,
      price_per_unit: valueString,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    // Log form data to console (as requested)
    // console.log("Form submitted:", formData);

    try {
      // Simulate UI update by adding to local state
      if (editingId) {
        // Update existing
        setComponentTypes(
          componentTypes.map((item) =>
            item.price_id === editingId
              ? {
                  ...formData,
                  price_id: editingId,
                  price_per_unit: parseFloat(formData.price_per_unit),
                }
              : item,
          ),
        );
        const response = await axios.put(
          `${import.meta.env.VITE_API_URL}/blood-billing/component-price/${editingId}`,
          formData,
        );
        // console.log(response.data);

        toast({
          title: "Component updated",
          description: `${formData.component_type} has been updated.`,
          status: "success",
          duration: 3000,
        });
      } else {
        // Add new
        const newItem = {
          ...formData,
          price_per_unit: parseFloat(formData.price_per_unit),
        };

        const response = await axios.post(
          `${import.meta.env.VITE_API_URL}/blood-billing/component-price`,
          newItem,
        );
        // console.log(response.data);

        setComponentTypes([...componentTypes, response.data]);
        toast({
          title: "Component added",
          description: `${formData.component_type} has been added.`,
          status: "success",
          duration: 3000,
        });
      }

      // Reset form
      setFormData({
        component_type: "",
        price_per_unit: "",
        is_active: true,
        hospital_id: hospital_id,
      });
      setEditingId(null);
    } catch (error) {
      console.error(error);
      toast({
        title: "Component added",
        description: error.response?.data?.error || "An error occurred.",
        status: "error",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (item) => {
    setFormData({
      component_type: item.component_type,
      price_per_unit: item.price_per_unit.toString(),
      is_active: item.is_active,
      hospital_id: hospital_id
    });
    setEditingId(item.price_id);
  };

  const handleDelete = async (id, componentType) => {
    setLoading(true);
    try {
      await axios.delete(
        `${import.meta.env.VITE_API_URL}/blood-billing/component-price/${id}`,
      );
    } catch (error) {
      console.error("Error deleting component:", error);
      toast({
        title: "Error",
        description: "Failed to delete component.",
        status: "error",
        duration: 3000,
      });
      return;
    } finally {
      setLoading(false);
    }
    // Simulate delete by filtering out
    setComponentTypes(componentTypes.filter((item) => item.price_id !== id));
    toast({
      title: "Component deleted",
      description: `${componentType} has been removed.`,
      status: "info",
      duration: 3000,
    });
  };

  const handleCancel = () => {
    setFormData({
      component_type: "",
      price_per_unit: "",
      is_active: true,
      hospital_id: hospital_id
    });
    setEditingId(null);
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Box p={2}>
      <Container maxW="container.xl">
        <VStack spacing={8} align="stretch">
          {/* Header */}
          <Heading as="h1" size="xl" color="grey.600">
            Blood Component Pricing
          </Heading>

          {/* Form Card */}
          <Card>
            <CardHeader>
              <Heading size="md">
                {editingId ? "Edit Component" : "Add New Component"}
              </Heading>
            </CardHeader>
            <CardBody>
              <form onSubmit={handleSubmit}>
                <VStack spacing={4}>
                  <FormControl isRequired isDisabled={editingId}>
                    <FormLabel>Component Type</FormLabel>
                    <Select
                      name="component_type"
                      value={formData.component_type}
                      onChange={handleInputChange}
                      placeholder="Select component type"
                    >
                      <option value="PRBC">PRBC</option>
                      <option value="PLASMA">PLASMA</option>
                      <option value="PLATELETS">PLATELETS</option>
                      <option value="WHOLE">WHOLE</option>
                      <option value="CRYO">Cryoprecipitate</option>
                    </Select>
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel>Price Per Unit</FormLabel>
                    <NumberInput
                      name="price_per_unit"
                      value={formData.price_per_unit}
                      onChange={handleNumberChange}
                      precision={2}
                      step={0.01}
                      min={0}
                    >
                      <NumberInputField />
                      <NumberInputStepper>
                        <NumberIncrementStepper />
                        <NumberDecrementStepper />
                      </NumberInputStepper>
                    </NumberInput>
                  </FormControl>

                  <FormControl display="flex" alignItems="center">
                    <FormLabel htmlFor="is-active" mb="0">
                      Active Status
                    </FormLabel>
                    <Switch
                      id="is-active"
                      name="is_active"
                      isChecked={formData.is_active}
                      onChange={handleInputChange}
                      colorScheme="green"
                    />
                  </FormControl>

                  <HStack spacing={4} pt={4} width="100%">
                    <Button type="submit" colorScheme="blue" flex={1}>
                      {editingId ? "Update" : "Submit"}
                    </Button>
                    {editingId && (
                      <Button onClick={handleCancel} variant="outline" flex={1}>
                        Cancel
                      </Button>
                    )}
                  </HStack>
                </VStack>
              </form>
            </CardBody>
          </Card>

          {/* Table Card */}
          <Flex justify={"center"}>
            <Card w={"70%"}>
              <CardHeader>
                <Heading size="md">Component List</Heading>
              </CardHeader>
              <CardBody>
                <Table variant="simple" colorScheme="gray">
                  <Thead>
                    <Tr>
                      <Th>Component Type</Th>
                      <Th isNumeric>Price Per Unit</Th>
                      <Th>Status</Th>
                      {/* <Th>Actions</Th> */}
                    </Tr>
                  </Thead>
                  <Tbody>
                    {componentTypes.map((item) => (
                      <Tr key={item.price_id}>
                        <Td fontWeight="medium">{item.component_type}</Td>
                        <Td isNumeric>
                          {Number(item.price_per_unit).toFixed(2)}
                        </Td>
                        <Td>
                          <Box
                            as="span"
                            px={2}
                            py={1}
                            rounded="md"
                            bg={item.is_active ? "green.100" : "gray.100"}
                            color={item.is_active ? "green.700" : "gray.600"}
                            fontSize="sm"
                          >
                            {item.is_active ? "Active" : "Inactive"}
                          </Box>
                        </Td>
                        {/* Comment Actions because when updating a component price the price in service-item-maping is not updating(no clarity on this) */}
                        {/* <Td>
                        <HStack spacing={2}>
                          <Button
                            size="sm"
                            colorScheme="blue"
                            variant="outline"
                            onClick={() => handleEdit(item)}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            colorScheme="red"
                            variant="outline"
                            onClick={() =>
                              handleDelete(item.price_id, item.component_type)
                            }
                          >
                            Delete
                          </Button>
                        </HStack>
                      </Td> */}
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </CardBody>
            </Card>
          </Flex>
        </VStack>
      </Container>
    </Box>
  );
}

export default BloodComponentPriceMaster;
