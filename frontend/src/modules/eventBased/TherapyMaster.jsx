import React, { useState } from "react";
import {
  Box,
  Heading,
  VStack,
  HStack,
  FormControl,
  FormLabel,
  Input,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Checkbox,
  Button,
  Card,
  CardBody,
  SimpleGrid,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  IconButton,
  useToast,
  Text,
} from "@chakra-ui/react";
import { EditIcon, DeleteIcon } from "@chakra-ui/icons";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { useAuth } from "../../context/AuthContext";
import axios from "axios";
import { useEffect } from "react";

const TherapyMaster = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [formData, setFormData] = useState({
    therapy_code: "",
    therapy_name: "",
    duration_minutes: 30,
    is_active: true,
  });

  const [therapies, setTherapies] = useState([]);

  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);

  //get all therapies
  const getAllTherapies = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/therapies`
      );
      setTherapies(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getAllTherapies();
  }, []);

  const handleChange = (e) => {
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    // Validate required fields
    if (!formData.therapy_code.trim() || !formData.therapy_name.trim()) {
      toast({
        title: "Validation Error",
        description: "Therapy Code and Name are required",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      let response;
      if (editingId) {
        response = await axios.put(
          `${import.meta.env.VITE_API_URL}/therapies/${editingId}`,
          {
            ...formData,
            updated_by: user.id,
          }
        );

        setTherapies((prev) =>
          prev.map((item) =>
            item.therapy_id === editingId ? response.data.therapy : item
          )
        );
        setEditingId(null);

        // Reset form
        setFormData({
          therapy_code: "",
          therapy_name: "",
          duration_minutes: 30,
          is_active: true,
        });
      } else {
        response = await axios.post(
          `${import.meta.env.VITE_API_URL}/therapies`,
          {
            ...formData,
            created_by: user.id,
          }
        );

        setTherapies((prev) => [...prev, response.data.therapy]);

        // Reset form
        setFormData({
          therapy_code: "",
          therapy_name: "",
          duration_minutes: 30,
          is_active: true,
        });
      }
      //toast message
      toast({
        title: "Success",
        description: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: "Failed to submit therapy",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (therapy) => {
    setFormData({
      therapy_code: therapy.therapy_code,
      therapy_name: therapy.therapy_name,
      duration_minutes: therapy.duration_minutes,
      is_active: therapy.is_active,
    });
    setEditingId(therapy.therapy_id);
  };

  const handleDelete = async (therapyId) => {
    if (window.confirm("Are you sure you want to delete this therapy?")) {
      setTherapies((prev) =>
        prev.filter((item) => item.therapy_id !== therapyId)
      );
      setLoading(true);
      try {
        const response = await axios.delete(
          `${import.meta.env.VITE_API_URL}/therapies/${therapyId}`
        );

        toast({
          title: "Deleted",
          description: `${response.data.message}`,
          status: "info",
          duration: 3000,
          isClosable: true,
        });
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleCancelEdit = () => {
    setFormData({
      therapy_code: "",
      therapy_name: "",
      duration_minutes: 30,
      is_active: true,
    });
    setEditingId(null);
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      <Heading mb={8} color="gray.700">
        Therapy Master
      </Heading>

      <SimpleGrid columns={{ base: 1, lg: 1 }} spacing={8}>
        {/* Left Column - Form */}
        <Card>
          <CardBody>
            <Heading size="md" mb={6} color="gray.600">
              {editingId ? "Edit Therapy" : "Add New Therapy"}
            </Heading>

            <form onSubmit={handleSubmit}>
              <VStack spacing={6} align="stretch">
                {/* Therapy Code */}
                <FormControl isRequired>
                  <FormLabel>Therapy Code</FormLabel>
                  <Input
                    name="therapy_code"
                    value={formData.therapy_code}
                    onChange={handleChange}
                    placeholder="Enter therapy code (e.g., PT001)"
                    maxLength={50}
                  />
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    Unique code for the therapy
                  </Text>
                </FormControl>

                {/* Therapy Name */}
                <FormControl isRequired>
                  <FormLabel>Therapy Name</FormLabel>
                  <Input
                    name="therapy_name"
                    value={formData.therapy_name}
                    onChange={handleChange}
                    placeholder="Enter therapy name"
                    maxLength={150}
                  />
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    Full name of the therapy
                  </Text>
                </FormControl>

                {/* Duration */}
                <FormControl>
                  <FormLabel>Duration (minutes)</FormLabel>
                  <NumberInput
                    min={5}
                    max={300}
                    step={5}
                    value={formData.duration_minutes}
                    onChange={(valueString) =>
                      handleNumberChange(
                        "duration_minutes",
                        parseInt(valueString) || 30
                      )
                    }
                  >
                    <NumberInputField />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    Default session duration in minutes
                  </Text>
                </FormControl>

                {/* Active Status */}
                <FormControl>
                  <Checkbox
                    name="is_active"
                    isChecked={formData.is_active}
                    onChange={handleChange}
                    colorScheme="medical"
                  >
                    Active
                  </Checkbox>
                </FormControl>

                {/* Action Buttons */}
                <HStack spacing={4} mt={4}>
                  <Button
                    type="submit"
                    colorScheme="medical"
                    size="lg"
                    flex={1}
                  >
                    {editingId ? "Update Therapy" : "Add Therapy"}
                  </Button>

                  {editingId && (
                    <Button
                      onClick={handleCancelEdit}
                      variant="outline"
                      size="lg"
                    >
                      Cancel
                    </Button>
                  )}
                </HStack>
              </VStack>
            </form>
          </CardBody>
        </Card>

        {/* Right Column - Therapies List */}
        <Card>
          <CardBody>
            <Heading size="md" mb={6} color="medical.600">
              Therapies List ({therapies.length})
            </Heading>

            {therapies.length > 0 ? (
              <Box overflowX="auto">
                <Table variant="simple">
                  <Thead>
                    <Tr>
                      <Th>Code</Th>
                      <Th>Name</Th>
                      <Th>Duration</Th>
                      <Th>Status</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {therapies.map((therapy) => (
                      <Tr key={therapy.therapy_id}>
                        <Td>
                          <Text fontWeight="bold" color="medical.600">
                            {therapy.therapy_code}
                          </Text>
                        </Td>
                        <Td>{therapy.therapy_name}</Td>
                        <Td>{therapy.duration_minutes} min</Td>
                        <Td>
                          <Badge
                            colorScheme={therapy.is_active ? "green" : "red"}
                            cursor="pointer"
                          >
                            {therapy.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </Td>
                        <Td>
                          <HStack spacing={2}>
                            <IconButton
                              icon={<EditIcon />}
                              size="sm"
                              colorScheme="blue"
                              aria-label="Edit therapy"
                              onClick={() => handleEdit(therapy)}
                            />
                            <IconButton
                              icon={<DeleteIcon />}
                              size="sm"
                              colorScheme="red"
                              aria-label="Delete therapy"
                              onClick={() => handleDelete(therapy.therapy_id)}
                            />
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            ) : (
              <Box textAlign="center" py={10}>
                <Text color="gray.500">No therapies found</Text>
                <Text fontSize="sm" color="gray.400" mt={2}>
                  Add your first therapy using the form on the left
                </Text>
              </Box>
            )}
          </CardBody>
        </Card>
      </SimpleGrid>
    </Box>
  );
};

export default TherapyMaster;
