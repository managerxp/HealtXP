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
  Select,
  Switch,
  useToast,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Stack,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import {
  FaUtensils,
  FaClipboardList,
  FaPlus,
  FaTrash,
  FaEdit,
} from "react-icons/fa";
import {
  dietTypeMasterAPI,
  foodItemMasterAPI,
  mealTemplateMasterAPI,
} from "../../utils/api";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { useAuth } from "../../context/AuthContext";

const MealTemplateMaster = () => {
  const { user } = useAuth();
  
  const toast = useToast();
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [formData, setFormData] = useState({
    diet_type_id: "",
    meal_type: "",
    meal_name: "",
    remarks: "",
    is_active: true,
    hospital_id: user?.hospital_id || null,
  });

  const [mealItems, setMealItems] = useState([]);
  const [currentFoodItem, setCurrentFoodItem] = useState({
    food_item_id: "",
    quantity: "",
    unit: "grams",
    remarks: "",
  });

  const [mealTemplates, setMealTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [foodItems, setFoodItems] = useState([]);
  const [dietTypes, setDietTypes] = useState([]);

  const fetchDietTypes = async () => {
    setLoading(true);
    try {
      const response = await dietTypeMasterAPI.getAllDietTypes(user?.hospital_id);
      //   console.log(response.data.dietTypes);
      const allDietTypes = response.data.dietTypes.map((dietType) => ({
        diet_type_id: dietType.diet_type_id,
        diet_name: dietType.diet_name,
      }));
      setDietTypes(allDietTypes);
    } catch (err) {
      console.error("Fetch failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFoodItems = async () => {
    setLoading(true);
    try {
      const response = await foodItemMasterAPI.getAllFoodItems(user?.hospital_id);
      //   console.log(response.data.foodItems);

      const foodItems = response.data.foodItems.map((item) => ({
        food_item_id: item.food_item_id,
        item_name: item.item_name,
        unit_of_measure: item.unit_of_measure,
      }));

      setFoodItems(foodItems);
    } catch (err) {
      console.error("Fetch failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAllMealTemplates = async () => {
    setLoading(true);
    try {
      const response = await mealTemplateMasterAPI.getAllMealTemplates(user?.hospital_id);
      // console.log(response.data.data);

      setMealTemplates(response.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDietTypes();
    fetchFoodItems();
    fetchAllMealTemplates();
  }, []);

  const mealTypes = ["Breakfast", "Lunch", "Dinner", "Snacks"];

  const unitOptions = [
    "grams",
    "milliliters",
    "pieces",
    "cups",
    "tablespoons",
    "teaspoons",
    "ounces",
    "slices",
    "whole",
  ];

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleFoodItemChange = (field, value) => {
    setCurrentFoodItem((prev) => ({
      ...prev,
      [field]: value,
    }));

    // Auto-set unit when food item is selected
    if (field === "food_item_id" && value) {
      const selectedFood = foodItems.find(
        (item) => item.food_item_id === parseInt(value),
      );
      if (selectedFood) {
        setCurrentFoodItem((prev) => ({
          ...prev,
          unit: selectedFood.unit_of_measure,
        }));
      }
    }
  };

  const handleAddFoodItem = () => {
    if (!currentFoodItem.food_item_id || !currentFoodItem.quantity) {
      toast({
        title: "Missing information",
        description: "Please select a food item and enter quantity",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const selectedFood = foodItems.find(
      (item) => item.food_item_id === parseInt(currentFoodItem.food_item_id),
    );
    const newItem = {
      id: Date.now(),
      food_item_id: currentFoodItem.food_item_id,
      food_item_name: selectedFood.item_name,
      quantity: parseFloat(currentFoodItem.quantity),
      unit: currentFoodItem.unit,
      remarks: currentFoodItem.remarks,
    };

    setMealItems((prev) => [...prev, newItem]);
    setCurrentFoodItem({
      food_item_id: "",
      quantity: "",
      unit: "grams",
      remarks: "",
    });
  };

  const handleRemoveFoodItem = (id) => {
    setMealItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleStatusChange = (isActive) => {
    setFormData((prev) => ({
      ...prev,
      is_active: isActive,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (mealItems.length === 0) {
        toast({
          title: "No food items",
          description: "Please add at least one food item to the meal template",
          status: "warning",
          duration: 3000,
          isClosable: true,
        });
        return;
      }

      const submitData = {
        ...formData,
        meal_template_items: mealItems,
      };

      console.log("Meal Template Form Data:", submitData);

      let response;

      if (editingTemplateId) {
        // Update existing template
        response = await mealTemplateMasterAPI.updateMealTemplate(
          editingTemplateId,
          submitData,
        );

        setMealTemplates((prev) =>
          prev.map((template) =>
            template.meal_template_id !== editingTemplateId
              ? template
              : response.data.data,
          ),
        );
      } else {
        response = await mealTemplateMasterAPI.createMealTemplate(submitData);
        setMealTemplates((prev) => [...prev, response.data.data]);
      }

      // console.log(response);

      // Reset form after submission
      resetForm();

      toast({
        title: "Created",
        description: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: `${error.response.data.message}`,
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
      diet_type_id: "",
      meal_type: "",
      meal_name: "",
      remarks: "",
      is_active: true,
      hospital_id: user?.hospital_id || null,
    });
    setMealItems([]);
    setCurrentFoodItem({
      food_item_id: "",
      quantity: "",
      unit: "grams",
      remarks: "",
    });
    setEditingTemplateId(null);
  };

  const handleEditTemplate = async (template) => {
    try {
      // console.log(template);

      const templateData = template;

      // Format the data for the form
      setFormData({
        diet_type_id: templateData.diet_type_id.toString(),
        meal_type: templateData.meal_type,
        meal_name: templateData.meal_name,
        remarks: templateData.remarks || "",
        is_active: templateData.is_active,
        hospital_id: user?.hospital_id || null,
      });

      // Format meal items for the form
      const formattedMealItems = templateData.meal_items.map((item) => ({
        id: item.id, // Keep the existing ID for reference
        food_item_id: item.food_item_id.toString(),
        food_item_name: item.food_item_name,
        quantity: item.quantity.toString(),
        unit: item.unit,
        remarks: item.remarks || "",
      }));

      setMealItems(formattedMealItems);

      // Set editing state
      setEditingTemplateId(template.meal_template_id);

      // Scroll to the form
      document.getElementById("meal-template-form").scrollIntoView({
        behavior: "smooth",
      });

      // Show success message
      toast({
        title: "Template loaded for editing",
        description: `Now editing: ${templateData.meal_name}`,
        status: "info",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error("Error loading template for editing:", error);
      toast({
        title: "Error loading template",
        description: "Failed to load template data for editing",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    }
  };

  const handleDeleteTemplate = async (id, hospital_id) => {
    try {
      const response = await mealTemplateMasterAPI.deleteMealTemplate(id, hospital_id);
      // console.log(response.data);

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
        description: `${error.response.data.message}`,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Box p={{ base: 0, md: 6 }} bg="gray.50" minH="100vh">
      {/* Header */}
      <VStack spacing={4} align="stretch" mb={8}>
        <Box id="meal-template-form">
          <Heading size={{ base: "md", md: "lg" }} color="gray.800" mb={2}>
            Meal Template Master
          </Heading>
          <Text fontSize={{ base: "sm", md: "lg" }} color="gray.600">
            Create and manage meal templates for different diet types
          </Text>
        </Box>
        <Divider />
      </VStack>

      {/* Meal Template Form */}
      <Card bg="white" shadow="lg" borderRadius="xl">
        <CardHeader
          bg="gray.50"
          borderBottom="1px solid"
          borderColor="gray.200"
          p={{ base: 4, md: 6 }}
        >
          <Flex
            align="center"
            direction={{ base: "column", md: "row" }}
            justify="space-between"
          >
            <Flex align="center">
              <Icon as={FaUtensils} color="blue.500" mr={3} />
              <Heading size={{ base: "sm", md: "md" }}>
                {editingTemplateId
                  ? "Edit Meal Template"
                  : "Create Meal Template"}
              </Heading>
            </Flex>
            {editingTemplateId && (
              <Badge
                colorScheme="blue"
                fontSize={{ base: "xs", md: "sm" }}
                px={3}
                py={1}
                mt={{ base: 2, md: 0 }}
              >
                Editing: {formData.meal_name || "Template"}
              </Badge>
            )}
          </Flex>
        </CardHeader>

        <CardBody p={{ base: 4, md: 6 }}>
          <form onSubmit={handleSubmit}>
            <VStack spacing={6} align="stretch">
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                {/* Diet Type */}
                <FormControl isRequired>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Diet Type
                  </FormLabel>
                  <Select
                    value={formData.diet_type_id}
                    onChange={(e) =>
                      handleInputChange("diet_type_id", e.target.value)
                    }
                    placeholder="Select Diet Type"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  >
                    {dietTypes.map((diet) => (
                      <option key={diet.diet_type_id} value={diet.diet_type_id}>
                        {diet.diet_name}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                {/* Meal Type */}
                <FormControl isRequired>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Meal Type
                  </FormLabel>
                  <Select
                    value={formData.meal_type}
                    onChange={(e) =>
                      handleInputChange("meal_type", e.target.value)
                    }
                    placeholder="Select Meal Type"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  >
                    {mealTypes.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </Select>
                </FormControl>
              </SimpleGrid>

              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                {/* Meal Name */}
                <FormControl isRequired>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Meal Template Name
                  </FormLabel>
                  <Input
                    value={formData.meal_name}
                    onChange={(e) =>
                      handleInputChange("meal_name", e.target.value)
                    }
                    placeholder="e.g., Diabetic Breakfast A, Cardiac Lunch Special"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  />
                </FormControl>

                {/* Status */}
                <FormControl>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Status
                  </FormLabel>
                  <Flex align="center" justify="space-between">
                    <Text fontSize="sm" color="gray.600">
                      {formData.is_active
                        ? "Template is active"
                        : "Template is inactive"}
                    </Text>
                    <Switch
                      isChecked={formData.is_active}
                      onChange={(e) => handleStatusChange(e.target.checked)}
                      colorScheme="green"
                      size={{ base: "md", md: "lg" }}
                    />
                  </Flex>
                </FormControl>
              </SimpleGrid>

              {/* Remarks */}
              <FormControl>
                <FormLabel fontWeight="semibold" color="gray.700">
                  Remarks
                </FormLabel>
                <Textarea
                  value={formData.remarks}
                  onChange={(e) => handleInputChange("remarks", e.target.value)}
                  placeholder="Additional notes about this meal template (e.g., Low sugar, no oil, high protein)"
                  bg="white"
                  borderColor="gray.300"
                  focusBorderColor="blue.500"
                  rows={3}
                />
              </FormControl>

              {/* Food Items Section */}
              <FormControl>
                <FormLabel fontWeight="semibold" color="gray.700">
                  Food Items
                </FormLabel>

                {/* Add Food Item Form */}
                <Card variant="outline" mb={4}>
                  <CardBody>
                    <SimpleGrid
                      columns={{ base: 1, md: 2, lg: 4 }}
                      spacing={4}
                      alignItems="end"
                    >
                      <FormControl>
                        <FormLabel fontSize="sm">Food Item</FormLabel>
                        <Select
                          value={currentFoodItem.food_item_id}
                          onChange={(e) =>
                            handleFoodItemChange("food_item_id", e.target.value)
                          }
                          placeholder="Select Food Item"
                          size="sm"
                        >
                          {foodItems.map((item) => (
                            <option
                              key={item.food_item_id}
                              value={item.food_item_id}
                            >
                              {item.item_name}
                            </option>
                          ))}
                        </Select>
                      </FormControl>

                      <FormControl>
                        <FormLabel fontSize="sm">Quantity</FormLabel>
                        <NumberInput
                          value={currentFoodItem.quantity}
                          onChange={(value) =>
                            handleFoodItemChange("quantity", value)
                          }
                          min={0}
                          step={0.1}
                          precision={2}
                          size="sm"
                        >
                          <NumberInputField placeholder="0.00" />
                          <NumberInputStepper>
                            <NumberIncrementStepper />
                            <NumberDecrementStepper />
                          </NumberInputStepper>
                        </NumberInput>
                      </FormControl>

                      <FormControl>
                        <FormLabel fontSize="sm">Unit</FormLabel>
                        <Select
                          value={currentFoodItem.unit}
                          onChange={(e) =>
                            handleFoodItemChange("unit", e.target.value)
                          }
                          size="sm"
                        >
                          {unitOptions.map((unit) => (
                            <option key={unit} value={unit}>
                              {unit}
                            </option>
                          ))}
                        </Select>
                      </FormControl>

                      <Button
                        leftIcon={<FaPlus />}
                        colorScheme="blue"
                        onClick={handleAddFoodItem}
                        size="sm"
                      >
                        Add Item
                      </Button>
                    </SimpleGrid>

                    <FormControl mt={3}>
                      <FormLabel fontSize="sm">Preparation Notes</FormLabel>
                      <Input
                        value={currentFoodItem.remarks}
                        onChange={(e) =>
                          handleFoodItemChange("remarks", e.target.value)
                        }
                        placeholder="e.g., Boiled, Steamed, Raw"
                        size="sm"
                      />
                    </FormControl>
                  </CardBody>
                </Card>

                {/* Meal Items List */}
                {mealItems.length > 0 ? (
                  <Box
                    border="1px solid"
                    borderColor="gray.200"
                    borderRadius="md"
                    p={4}
                  >
                    <Text fontWeight="semibold" mb={3}>
                      Meal Items
                    </Text>
                    <VStack spacing={2} align="stretch">
                      {mealItems.map((item) => (
                        <Flex
                          key={item.id}
                          justify="space-between"
                          align="center"
                          p={3}
                          bg="gray.50"
                          borderRadius="md"
                        >
                          <Box>
                            <Text fontWeight="medium">
                              {item.food_item_name}
                            </Text>
                            <Text fontSize="sm" color="gray.600">
                              {item.quantity} {item.unit}{" "}
                              {item.remarks && `• ${item.remarks}`}
                            </Text>
                          </Box>
                          <Button
                            size="sm"
                            colorScheme="red"
                            variant="ghost"
                            onClick={() => handleRemoveFoodItem(item.id)}
                          >
                            <FaTrash />
                          </Button>
                        </Flex>
                      ))}
                    </VStack>
                  </Box>
                ) : (
                  <Box textAlign="center" py={6} bg="gray.50" borderRadius="md">
                    <Text color="gray.500">No food items added yet</Text>
                  </Box>
                )}
              </FormControl>
            </VStack>

            {/* Action Buttons */}
            <CardFooter px={0} pb={0} pt={6}>
              <Stack
                direction={{ base: "column", sm: "row" }}
                width="100%"
                justify={{ md: "end" }}
              >
                <Button
                  type="submit"
                  colorScheme="blue"
                  size={{ base: "sm", md: "sm" }}
                  px={8}
                >
                  {editingTemplateId
                    ? "Update Meal Template"
                    : "Save Meal Template"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size={{ base: "sm", md: "sm" }}
                  onClick={resetForm}
                >
                  {editingTemplateId ? "Cancel Edit" : "Clear Form"}
                </Button>
              </Stack>
            </CardFooter>
          </form>
        </CardBody>
      </Card>

      {/* Meal Templates List */}
      <Card bg="white" shadow="lg" borderRadius="xl" mt={6}>
        <CardHeader
          bg="gray.50"
          borderBottom="1px solid"
          borderColor="gray.200"
        >
          <Flex align="center" justify="space-between">
            <Flex align="center">
              <Icon as={FaClipboardList} color="blue.500" mr={3} />
              <Heading size={{ base: "sm", md: "md" }}>Meal Templates</Heading>
            </Flex>
            <Badge
              colorScheme="blue"
              fontSize={{ base: "xs", md: "sm" }}
              px={3}
              py={1}
            >
              {mealTemplates.length} templates
            </Badge>
          </Flex>
        </CardHeader>
        <CardBody>
          {mealTemplates.length === 0 ? (
            <Box textAlign="center" py={12}>
              <Icon as={FaUtensils} boxSize={12} color="gray.300" mb={4} />
              <Text fontSize="lg" color="gray.500" fontWeight="medium">
                No meal templates created yet
              </Text>
              <Text fontSize="sm" color="gray.400" mt={2}>
                Start by creating your first meal template above
              </Text>
            </Box>
          ) : (
            <Box overflowX="auto">
              <Table variant="simple">
                <Thead bg="gray.50">
                  <Tr>
                    <Th>Template Name</Th>
                    <Th>Diet Type</Th>
                    <Th>Meal Type</Th>
                    <Th>Food Items</Th>
                    <Th>Remarks</Th>
                    <Th>Status</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {mealTemplates.map((template) => (
                    <Tr
                      key={template.meal_template_id}
                      _hover={{ bg: "gray.50" }}
                    >
                      <Td>
                        <Text
                          fontWeight="bold"
                          color="gray.800"
                          fontSize={{ base: "sm", md: "md" }}
                        >
                          {template.meal_name}
                        </Text>
                      </Td>
                      <Td>
                        <Badge colorScheme="purple" variant="subtle">
                          {template.diet_name}
                        </Badge>
                      </Td>
                      <Td>
                        <Badge colorScheme="blue" variant="subtle">
                          {template.meal_type}
                        </Badge>
                      </Td>
                      <Td>
                        <Text fontSize="sm" color="gray.600" noOfLines={2}>
                          {template.food_items_summary}
                        </Text>
                      </Td>
                      <Td>
                        <Text fontSize="sm" color="gray.600" noOfLines={2}>
                          {template.remarks}
                        </Text>
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={template.is_active ? "green" : "red"}
                          variant="subtle"
                        >
                          {template.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </Td>
                      <Td>
                        <HStack spacing={2}>
                          <Button
                            size={{ base: "xs", md: "sm" }}
                            colorScheme="blue"
                            variant="outline"
                            leftIcon={<FaEdit />}
                            onClick={() => handleEditTemplate(template)}
                          >
                            Edit
                          </Button>
                          <Button
                            size={{ base: "xs", md: "sm" }}
                            colorScheme="red"
                            variant="outline"
                            leftIcon={<FaTrash />}
                            onClick={() =>
                              handleDeleteTemplate(template.meal_template_id)
                            }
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
    </Box>
  );
};

export default MealTemplateMaster;
