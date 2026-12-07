import React, { useEffect, useState } from "react";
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
  Textarea,
} from "@chakra-ui/react";
import { EditIcon, DeleteIcon, TimeIcon } from "@chakra-ui/icons";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { useAuth } from "../../context/AuthContext";
import axios from "axios";

const ProcedureMaster = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [formData, setFormData] = useState({
    procedure_code: "",
    procedure_name: "",
    duration_minutes: 60,
    is_active: true,
  });
  const [loading, setLoading] = useState(false);

  const [procedures, setProcedures] = useState([]);

  const [editingId, setEditingId] = useState(null);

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

  //get all procedures
  const getAllProcedures = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/procedures`,
      );
      setProcedures(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getAllProcedures();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    // Validate required fields
    if (!formData.procedure_code.trim() || !formData.procedure_name.trim()) {
      toast({
        title: "Validation Error",
        description: "Procedure Code and Name are required",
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
          `${import.meta.env.VITE_API_URL}/procedures/${editingId}`,
          { ...formData, updated_by: user.id },
        );

        setProcedures((prev) =>
          prev.map((proc) =>
            proc.procedure_id === editingId ? response.data : proc,
          ),
        );

        toast({
          title: "Success",
          description: "Procedure updated successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });

        setEditingId(null);
      } else {
        response = await axios.post(
          `${import.meta.env.VITE_API_URL}/procedures`,
          { ...formData, created_by: user.id },
        );
        setProcedures((prev) => [response.data, ...prev]);

        toast({
          title: "Success",
          description: "Procedure added successfully",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      // Reset form
      setFormData({
        procedure_code: "",
        procedure_name: "",
        duration_minutes: 60,
        is_active: true,
      });
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (procedure) => {
    setFormData({
      procedure_code: procedure.procedure_code,
      procedure_name: procedure.procedure_name,
      duration_minutes: procedure.duration_minutes,
      is_active: procedure.is_active,
    });
    setEditingId(procedure.procedure_id);
  };

  const handleDelete = async (procedureId) => {
    const procedureToDelete = procedures.find(
      (p) => p.procedure_id === procedureId,
    );

    if (
      window.confirm(
        `Are you sure you want to delete procedure: ${procedureToDelete?.procedure_name}?`,
      )
    ) {
      try {
        const response = await axios.delete(
          `${import.meta.env.VITE_API_URL}/procedures/${procedureId}`,
        );

        setProcedures((prev) =>
          prev.filter((p) => p.procedure_id !== procedureId),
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
      procedure_code: "",
      procedure_name: "",
      duration_minutes: 60,
      is_active: true,
    });
    setEditingId(null);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      <Heading mb={8} color="gray.700">
        Procedure Master
      </Heading>

      <SimpleGrid columns={{ base: 1, lg: 1 }} spacing={8}>
        {/* Left Column - Form */}
        <Card>
          <CardBody>
            <Heading size="md" mb={6} color="gray.600">
              {editingId ? "Edit Procedure" : "Add New Procedure"}
            </Heading>

            <form onSubmit={handleSubmit}>
              <VStack spacing={6} align="stretch">
                {/* Procedure Code */}
                <FormControl isRequired>
                  <FormLabel>
                    Procedure Code
                  </FormLabel>
                  <Input
                    name="procedure_code"
                    value={formData.procedure_code}
                    onChange={handleChange}
                    placeholder="Enter procedure code (e.g., SUR001)"
                    maxLength={50}
                    isDisabled={editingId}
                    bg={editingId ? "gray.100" : "white"}
                  />
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    Unique identifier for the procedure{" "}
                    {editingId && "(Cannot be changed)"}
                  </Text>
                </FormControl>

                {/* Procedure Name */}
                <FormControl isRequired>
                  <FormLabel>
                    Procedure Name
                  </FormLabel>
                  <Textarea
                    name="procedure_name"
                    value={formData.procedure_name}
                    onChange={handleChange}
                    placeholder="Enter full procedure name"
                    maxLength={150}
                    rows={2}
                  />
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    {150 - formData.procedure_name.length} characters remaining
                  </Text>
                </FormControl>

                {/* Duration */}
                <FormControl>
                  <FormLabel>
                    Estimated Duration
                    <Text as="span" fontSize="sm" color="gray.500" ml={2}>
                      (optional)
                    </Text>
                  </FormLabel>
                  <HStack spacing={4}>
                    <NumberInput
                      min={5}
                      max={480}
                      step={5}
                      value={formData.duration_minutes}
                      onChange={(valueString) =>
                        handleNumberChange(
                          "duration_minutes",
                          parseInt(valueString) || 60,
                        )
                      }
                      flex={1}
                    >
                      <NumberInputField />
                      <NumberInputStepper>
                        <NumberIncrementStepper />
                        <NumberDecrementStepper />
                      </NumberInputStepper>
                    </NumberInput>
                    <Text fontWeight="medium" color="medical.600" minW="60px">
                      {formData.duration_minutes >= 60
                        ? `${Math.floor(formData.duration_minutes / 60)}h ${formData.duration_minutes % 60}m`
                        : `${formData.duration_minutes}m`}
                    </Text>
                  </HStack>
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    Estimated procedure duration in minutes (5-480)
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
                    Mark as Active
                  </Checkbox>
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    Active procedures will be available for selection
                  </Text>
                </FormControl>

                {/* Action Buttons */}
                <HStack spacing={4} mt={4}>
                  <Button
                    type="submit"
                    colorScheme="medical"
                    size="lg"
                    flex={1}
                    leftIcon={editingId ? <EditIcon /> : undefined}
                  >
                    {editingId ? "Update Procedure" : "Add Procedure"}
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

        {/* Right Column - Procedures List */}
        <Card>
          <CardBody>
            <HStack justify="space-between" mb={6}>
              <Heading size="md" color="medical.600">
                Procedures List ({procedures.length})
              </Heading>
              <Badge colorScheme="medical" variant="subtle" px={3} py={1}>
                {procedures.filter((p) => p.is_active).length} Active
              </Badge>
            </HStack>

            {procedures.length > 0 ? (
              <Box overflowX="auto">
                <Table variant="simple" size="md">
                  <Thead bg="medical.50">
                    <Tr>
                      <Th>Code</Th>
                      <Th>Procedure Name</Th>
                      <Th>Duration</Th>
                      <Th>Status</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {procedures.map((procedure) => (
                      <Tr
                        key={procedure.procedure_id}
                        bg={!procedure.is_active ? "gray.50" : "white"}
                        _hover={{ bg: "medical.50" }}
                      >
                        <Td>
                          <Text
                            fontWeight="bold"
                            color={
                              procedure.is_active ? "medical.600" : "gray.500"
                            }
                            fontFamily="mono"
                          >
                            {procedure.procedure_code}
                          </Text>
                        </Td>
                        <Td>
                          <VStack align="start" spacing={0}>
                            <Text>{procedure.procedure_name}</Text>
                            <Text fontSize="xs" color="gray.500">
                              Created: {formatDate(procedure.created_at)}
                            </Text>
                          </VStack>
                        </Td>
                        <Td>
                          <HStack>
                            <TimeIcon color="medical.500" boxSize={3} />
                            <Text>
                              {procedure.duration_minutes >= 60
                                ? `${Math.floor(procedure.duration_minutes / 60)}h ${procedure.duration_minutes % 60}m`
                                : `${procedure.duration_minutes}m`}
                            </Text>
                          </HStack>
                        </Td>
                        <Td>
                          <Badge
                            colorScheme={procedure.is_active ? "green" : "red"}
                            cursor="pointer"
                            variant={procedure.is_active ? "solid" : "subtle"}
                            px={3}
                            py={1}
                            borderRadius="full"
                          >
                            {procedure.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </Td>
                        <Td>
                          <HStack spacing={2}>
                            <IconButton
                              icon={<EditIcon />}
                              size="sm"
                              colorScheme="blue"
                              aria-label="Edit procedure"
                              onClick={() => handleEdit(procedure)}
                              variant="outline"
                            />
                            <IconButton
                              icon={<DeleteIcon />}
                              size="sm"
                              colorScheme="red"
                              aria-label="Delete procedure"
                              onClick={() =>
                                handleDelete(procedure.procedure_id)
                              }
                              variant="outline"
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
                <Text color="gray.500" fontSize="lg" mb={2}>
                  No procedures found
                </Text>
                <Text fontSize="sm" color="gray.400">
                  Add your first procedure using the form on the left
                </Text>
              </Box>
            )}
          </CardBody>
        </Card>
      </SimpleGrid>
    </Box>
  );
};

export default ProcedureMaster;
