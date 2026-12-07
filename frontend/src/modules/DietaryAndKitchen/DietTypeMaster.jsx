import {
  Box,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  Text,
  Flex,
  VStack,
  HStack,
  Icon,
  Button,
  Badge,
  Divider,
  Heading,
  SimpleGrid,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Switch,
  useToast,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  useDisclosure,
  Stack,
} from "@chakra-ui/react";
import React, { useEffect, useState } from "react";
import {
  FaUtensils,
  FaCheckCircle,
  FaTimesCircle,
  FaEdit,
  FaTrash,
} from "react-icons/fa";
import { dietTypeMasterAPI } from "../../utils/api";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import DeleteConfirmDailog from "../../components/ui/DeleteConfirmDailog/DeleteConfirmDailog";
import { useAuth } from "../../context/AuthContext";

const DietTypeMaster = () => {
  const toast = useToast();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [dietTypeId, setDietTypeId] = useState(null);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const cancelRef = React.useRef();
  const [formData, setFormData] = useState({
    diet_name: "",
    description: "",
    allowed_foods: "",
    restricted_foods: "",
    calorie_range: "",
    status: "Active",
    hospital_id: user?.hospital_id || null,
  });
  // Add this state for diet types
  const [dietTypes, setDietTypes] = useState([]);

  const [foodTags, setFoodTags] = useState({
    allowed: [],
    restricted: [],
  });

  useEffect(() => {
    const fetchDietTypes = async () => {
      setLoading(true);
      try {
        const response = await dietTypeMasterAPI.getAllDietTypes(user?.hospital_id);
        // console.log(response.data.dietTypes);

        setDietTypes(response.data.dietTypes);
      } catch (err) {
        console.error("Fetch failed:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDietTypes();
  }, []);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));

    // Update food tags in real-time
    if (field === "allowed_foods") {
      const tags = value
        .split(",")
        .filter((item) => item.trim())
        .map((item) => item.trim());
      setFoodTags((prev) => ({ ...prev, allowed: tags }));
    }

    if (field === "restricted_foods") {
      const tags = value
        .split(",")
        .filter((item) => item.trim())
        .map((item) => item.trim());
      setFoodTags((prev) => ({ ...prev, restricted: tags }));
    }
  };

  const handleStatusChange = (isActive) => {
    setFormData((prev) => ({
      ...prev,
      status: isActive ? "Active" : "Inactive",
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    // Prepare final data with parsed food arrays
    const submitData = {
      ...formData,
      allowed_foods: foodTags.allowed,
      restricted_foods: foodTags.restricted,
    };

    try {
      var response;

      if (isEditing) {
        response = await dietTypeMasterAPI.updateDietType(
          dietTypeId,
          submitData,
        );

        setDietTypes((prev) =>
          prev.map((type) =>
            type.diet_type_id === response.data.dietType.diet_type_id
              ? response.data.dietType
              : type,
          ),
        );

        setDietTypeId(null);
        setIsEditing(false);
      } else {
        response = await dietTypeMasterAPI.addDietType(submitData);
        setDietTypes((prev) => [...prev, response.data.dietType]);
      }

      toast({
        title: "Success",
        description: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      resetForm();
    } catch (error) {
      console.error(error);
      toast({
        title: "Failed",
        description: `${error.response.data.error}`,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      diet_name: "",
      description: "",
      allowed_foods: "",
      restricted_foods: "",
      calorie_range: "",
      status: "Active",
      hospital_id: user?.hospital_id || null,
    });
    setFoodTags({
      allowed: [],
      restricted: [],
    });
  };

  const handleEditDiet = (diet) => {
    setIsEditing(true);
    setDietTypeId(diet.diet_type_id);
    setFormData({
      diet_name: diet.diet_name,
      description: diet.description,
      allowed_foods: diet.allowed_foods.join(", "),
      restricted_foods: diet.restricted_foods.join(", "),
      calorie_range: diet.calorie_range,
      status: diet.status,
    });
    setFoodTags({
      allowed: diet.allowed_foods,
      restricted: diet.restricted_foods,
    });

    document.getElementById("diet-type-form").scrollIntoView({
      behavior: "smooth",
    });
  };

  const handleDeleteDiet = async () => {
    setLoading(true);
    try {
      const response = await dietTypeMasterAPI.deleteDietType(dietTypeId);
      // console.log(response.data);

      setDietTypes((prev) =>
        prev.filter(
          (type) => type.diet_type_id !== Number(response.data.deletedId),
        ),
      );

      toast({
        title: "Diet Type deleted",
        description: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setDietTypeId(null);
      onClose();
    }
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Box p={{ base: 0, md: 6 }} bg="gray.50" minH="100vh">
      {/* Header */}
      <VStack spacing={4} align="stretch" mb={8}>
        <Box>
          <Heading
            size={{ base: "md", md: "lg" }}
            color="gray.800"
            mb={2}
            id="diet-type-form"
          >
            Diet Type Master
          </Heading>
          <Text fontSize={{ base: "sm", md: "lg" }} color="gray.600">
            Manage different diet types, their specifications, and food
            restrictions
          </Text>
        </Box>
        <Divider />
      </VStack>

      {/* Diet Type Form */}
      <Card bg="white" shadow="lg" borderRadius="xl">
        <CardHeader
          bg="gray.50"
          borderBottom="1px solid"
          borderColor="gray.200"
        >
          <Flex align="center">
            <Icon as={FaUtensils} color="blue.500" mr={3} />
            <Heading size={{ base: "sm", md: "md" }}>
              {isEditing ? "Edit Diet Type" : "Add New Diet Type"}
            </Heading>
          </Flex>
        </CardHeader>

        <CardBody>
          <form onSubmit={handleSubmit}>
            <VStack spacing={6} align="stretch">
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                {/* Diet Name */}
                <FormControl isRequired>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Diet Name
                  </FormLabel>
                  <Input
                    value={formData.diet_name}
                    onChange={(e) =>
                      handleInputChange("diet_name", e.target.value)
                    }
                    placeholder="Enter diet name"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  />
                </FormControl>

                {/* Calorie Range */}
                <FormControl>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Calorie Range
                  </FormLabel>
                  <Input
                    value={formData.calorie_range}
                    onChange={(e) =>
                      handleInputChange("calorie_range", e.target.value)
                    }
                    placeholder="e.g., 1200-1500 kcal"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  />
                </FormControl>
              </SimpleGrid>

              {/* Description */}
              <FormControl>
                <FormLabel fontWeight="semibold" color="gray.700">
                  Description
                </FormLabel>
                <Textarea
                  value={formData.description}
                  onChange={(e) =>
                    handleInputChange("description", e.target.value)
                  }
                  placeholder="Enter diet description..."
                  bg="white"
                  borderColor="gray.300"
                  focusBorderColor="blue.500"
                  rows={3}
                />
              </FormControl>

              <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
                {/* Allowed Foods */}
                <FormControl>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    <HStack>
                      <Icon as={FaCheckCircle} color="green.500" />
                      <Text>Allowed Foods</Text>
                    </HStack>
                  </FormLabel>
                  <Input
                    value={formData.allowed_foods}
                    onChange={(e) =>
                      handleInputChange("allowed_foods", e.target.value)
                    }
                    placeholder="Enter allowed foods separated by commas"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="green.500"
                  />
                  {foodTags.allowed.length > 0 && (
                    <HStack mt={2} flexWrap="wrap" gap={2}>
                      {foodTags.allowed.map((food, index) => (
                        <Badge
                          key={index}
                          colorScheme="green"
                          variant="subtle"
                          px={3}
                          py={1}
                          borderRadius="full"
                        >
                          {food}
                        </Badge>
                      ))}
                    </HStack>
                  )}
                </FormControl>

                {/* Restricted Foods */}
                <FormControl>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    <HStack>
                      <Icon as={FaTimesCircle} color="red.500" />
                      <Text>Restricted Foods</Text>
                    </HStack>
                  </FormLabel>
                  <Input
                    value={formData.restricted_foods}
                    onChange={(e) =>
                      handleInputChange("restricted_foods", e.target.value)
                    }
                    placeholder="Enter restricted foods separated by commas"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="red.500"
                  />
                  {foodTags.restricted.length > 0 && (
                    <HStack mt={2} flexWrap="wrap" gap={2}>
                      {foodTags.restricted.map((food, index) => (
                        <Badge
                          key={index}
                          colorScheme="red"
                          variant="subtle"
                          px={3}
                          py={1}
                          borderRadius="full"
                        >
                          {food}
                        </Badge>
                      ))}
                    </HStack>
                  )}
                </FormControl>
              </SimpleGrid>

              {/* Status */}
              <FormControl>
                <Flex align="center" justify="space-between">
                  <Box>
                    <FormLabel fontWeight="semibold" color="gray.700" mb={1}>
                      Status
                    </FormLabel>
                    <Text fontSize="sm" color="gray.600">
                      {formData.status === "Active"
                        ? "Diet type is active"
                        : "Diet type is inactive"}
                    </Text>
                  </Box>
                  <Switch
                    isChecked={formData.status === "Active"}
                    onChange={(e) => handleStatusChange(e.target.checked)}
                    colorScheme="blue"
                    size={{ base: "md", md: "lg" }}
                  />
                </Flex>
              </FormControl>
            </VStack>

            {/* Action Buttons */}
            <CardFooter px={0} pb={0} pt={6}>
              <Stack direction={{ base: "column", sm: "row" }} width="100%" justify={{md: "end"}}>
                <Button type="submit" colorScheme="blue" size={{ base: "sm", md: "sm" }} px={8}>
                  {isEditing ? "Update" : "Save Diet Type"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size={{ base: "sm", md: "sm" }}
                  onClick={() => {
                    if (isEditing) {
                      setDietTypeId(null);
                      setIsEditing(false);
                    }
                    resetForm();
                  }}
                >
                  {isEditing ? "Cancel" : "Clear Form"}
                </Button>
              </Stack>
            </CardFooter>
          </form>
        </CardBody>
      </Card>

      <Card bg="white" shadow="lg" borderRadius="xl" mt={6}>
        <CardHeader
          bg="gray.50"
          borderBottom="1px solid"
          borderColor="gray.200"
        >
          <Flex align="center" justify="space-between">
            <Flex align="center">
              <Icon as={FaUtensils} color="blue.500" mr={3} />
              <Heading size="md">Diet Types</Heading>
            </Flex>
            <Badge colorScheme="blue" fontSize="sm" px={3} py={1}>
              {dietTypes.length} diets
            </Badge>
          </Flex>
        </CardHeader>
        <CardBody>
          {dietTypes.length === 0 ? (
            <Box textAlign="center" py={12}>
              <Icon as={FaUtensils} boxSize={12} color="gray.300" mb={4} />
              <Text fontSize="lg" color="gray.500" fontWeight="medium">
                No diet types created yet
              </Text>
              <Text fontSize="sm" color="gray.400" mt={2}>
                Start by adding your first diet type above
              </Text>
            </Box>
          ) : (
            <Box overflowX="auto">
              <Table variant="simple">
                <Thead bg="gray.50">
                  <Tr>
                    <Th>Diet Name</Th>
                    <Th>Description</Th>
                    <Th>Calorie Range</Th>
                    <Th>Allowed Foods</Th>
                    <Th>Restricted Foods</Th>
                    <Th>Status</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {dietTypes.map((diet) => (
                    <Tr key={diet.diet_type_id} _hover={{ bg: "gray.50" }}>
                      <Td>
                        <Text fontWeight="bold" color="gray.800">
                          {diet.diet_name}
                        </Text>
                      </Td>
                      <Td>
                        <Text fontSize="sm" color="gray.600" noOfLines={2}>
                          {diet.description}
                        </Text>
                      </Td>
                      <Td>
                        <Text fontSize="sm" color="gray.600">
                          {diet.calorie_range}
                        </Text>
                      </Td>
                      <Td>
                        <HStack spacing={1} flexWrap="wrap">
                          {diet.allowed_foods.slice(0, 2).map((food, index) => (
                            <Badge
                              key={index}
                              colorScheme="green"
                              variant="subtle"
                              fontSize="xs"
                              px={2}
                              py={1}
                            >
                              {food}
                            </Badge>
                          ))}
                          {diet.allowed_foods.length > 2 && (
                            <Badge
                              colorScheme="gray"
                              variant="subtle"
                              fontSize="xs"
                            >
                              +{diet.allowed_foods.length - 2} more
                            </Badge>
                          )}
                        </HStack>
                      </Td>
                      <Td>
                        <HStack spacing={1} flexWrap="wrap">
                          {diet.restricted_foods
                            .slice(0, 2)
                            .map((food, index) => (
                              <Badge
                                key={index}
                                colorScheme="red"
                                variant="subtle"
                                fontSize="xs"
                                px={2}
                                py={1}
                              >
                                {food}
                              </Badge>
                            ))}
                          {diet.restricted_foods.length > 2 && (
                            <Badge
                              colorScheme="gray"
                              variant="subtle"
                              fontSize="xs"
                            >
                              +{diet.restricted_foods.length - 2} more
                            </Badge>
                          )}
                        </HStack>
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={
                            diet.status === "Active" ? "green" : "red"
                          }
                          variant="subtle"
                        >
                          {diet.status}
                        </Badge>
                      </Td>
                      <Td>
                        <HStack spacing={2}>
                          <Button
                            size={{ base: "xs", md: "sm" }}
                            colorScheme="blue"
                            variant="outline"
                            leftIcon={<FaEdit />}
                            onClick={() => handleEditDiet(diet)}
                          >
                            Edit
                          </Button>
                          <Button
                            size={{ base: "xs", md: "sm" }}
                            colorScheme="red"
                            variant="outline"
                            leftIcon={<FaTrash />}
                            onClick={() => {
                              setDietTypeId(diet.diet_type_id);
                              onOpen();
                            }}
                          >
                            Delete
                          </Button>
                        </HStack>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </Box>
          )}
        </CardBody>
      </Card>

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmDailog
        isOpen={isOpen}
        cancelRef={cancelRef}
        onClose={onClose}
        handler={handleDeleteDiet}
        text="Are you sure want to delete Diet Type?"
        headerText="Delete Diet Type"
        resetState={setDietTypeId}
      />
    </Box>
  );
};

export default DietTypeMaster;
