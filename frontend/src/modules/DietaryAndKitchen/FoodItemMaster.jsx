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
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  useDisclosure,
  Stack,
} from "@chakra-ui/react";
import React, { useState } from "react";
import {
  FaAppleAlt,
  FaWeight,
  FaClipboardList,
  FaAllergies,
  FaEdit,
  FaTrash,
} from "react-icons/fa";
import { foodItemMasterAPI } from "../../utils/api";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { useEffect } from "react";
import DeleteConfirmDailog from "../../components/ui/DeleteConfirmDailog/DeleteConfirmDailog";
import { useAuth } from "../../context/AuthContext";

const FoodItemMaster = () => {
  const {user} = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [foodItems, setFoodItems] = useState([]);
  const [foodItemId, setFoodItemId] = useState(null);
  const cancelRef = React.useRef();
  const [formData, setFormData] = useState({
    item_name: "",
    category: "",
    calories_per_serving: "",
    unit_of_measure: "",
    default_portion_size: "",
    allergens: "",
    is_active: true,
    hospital_id: user?.hospital_id || null,
  });

  const { isOpen, onOpen, onClose } = useDisclosure();

  useEffect(() => {
    const fetchFoodItems = async () => {
      setLoading(true);
      try {
        const response = await foodItemMasterAPI.getAllFoodItems(user?.hospital_id);
        // console.log(response.data.foodItems);

        setFoodItems(response.data.foodItems);
      } catch (err) {
        console.error("Fetch failed:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchFoodItems();
  }, []);

  const [allergenTags, setAllergenTags] = useState([]);

  const foodCategories = [
    "Fruits",
    "Vegetables",
    "Grains",
    "Protein",
    "Dairy",
    "Beverages",
    "Snacks",
    "Condiments",
    "Oils & Fats",
    "Legumes",
    "Nuts & Seeds",
    "Herbs & Spices",
  ];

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

    // Update allergen tags in real-time
    if (field === "allergens") {
      const tags = value
        .split(",")
        .filter((item) => item.trim())
        .map((item) => item.trim());
      setAllergenTags(tags);
    }
  };

  const handleNumberChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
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
    // Prepare final data
    const submitData = {
      ...formData,
      calories_per_serving: parseFloat(formData.calories_per_serving) || 0,
      allergens: isEditing ? formData.allergens : allergenTags?.join(","),
    };

    try {
      if (isEditing) {
        const response = await foodItemMasterAPI.updateFoodItem(
          foodItemId,
          submitData
        );
        // console.log(response.data);
        setFoodItems((prev) =>
          prev.map((item) =>
            item.food_item_id === foodItemId ? response.data.foodItem : item
          )
        );

        setIsEditing(false);
        setFoodItemId(null);
      } else {
        const response = await foodItemMasterAPI.addFoodItem(submitData);
        // console.log(response.data);
        setFoodItems((prev) => [...prev, response.data.foodItem]);
      }

      toast({
        title: "Success",
        description: `Food Item ${isEditing ? "updated" : "Created"} `,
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

  const handleEditItem = (item) => {
    setFoodItemId(item.food_item_id);
    setIsEditing(true);
    setFormData({
      item_name: item.item_name,
      category: item.category,
      calories_per_serving: item.calories_per_serving,
      unit_of_measure: item.unit_of_measure,
      default_portion_size: item.default_portion_size,
      allergens: item.allergens,
      is_active: item.is_active,
    });
    setAllergenTags(item.allergens === "None" ? [] : [item.allergens]);

    document.getElementById("food-item-form").scrollIntoView({
      behavior: "smooth",
    });
  };

  const handleDeleteItem = async () => {
    setLoading(true);
    try {
      const response = await foodItemMasterAPI.deleteFoodItem(foodItemId);
      // console.log(response.data);

      setFoodItems((prev) =>
        prev.filter(
          (item) => item.food_item_id !== Number(response.data.deletedId)
        )
      );

      toast({
        title: "Food item deleted",
        description: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setFoodItemId(null);
      onClose();
    }
  };

  const resetForm = () => {
    setFormData({
      item_name: "",
      category: "",
      calories_per_serving: "",
      unit_of_measure: "",
      default_portion_size: "",
      allergens: "",
      is_active: true,
      hospital_id: user?.hospital_id || null,
    });
    setAllergenTags([]);
  };

  if (loading) {
    return <OverlaySpinner />;
  }

  return (
    <Box p={{ base: 0, md: 6 }} bg="gray.50" minH="100vh">
      {/* Header */}
      <VStack spacing={4} align="stretch" mb={8}>
        <Box>
          <Heading size={{ base: "md", md: "lg" }} color="gray.800" mb={2}>
            Food Item Master
          </Heading>
          <Text fontSize={{ base: "sm", md: "lg" }} color="gray.600" id="food-item-form">
            Manage food items, their nutritional information, and allergen
            details
          </Text>
        </Box>
        <Divider />
      </VStack>

      {/* Food Item Form */}
      <Card bg="white" shadow="lg" borderRadius="xl">
        <CardHeader
          bg="gray.50"
          borderBottom="1px solid"
          borderColor="gray.200"
        >
          <Flex align="center">
            {/* <Icon as={FaAppleAlt} color="green.500" mr={3} /> */}
            <Heading size={{ base: "sm", md: "md" }}>
              {isEditing ? "Edit Food Item" : "Add New Food Item"}
            </Heading>
          </Flex>
        </CardHeader>

        <CardBody>
          <form onSubmit={handleSubmit}>
            <VStack spacing={6} align="stretch">
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                {/* Item Name */}
                <FormControl isRequired>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Food Item Name
                  </FormLabel>
                  <Input
                    value={formData.item_name}
                    onChange={(e) =>
                      handleInputChange("item_name", e.target.value)
                    }
                    placeholder="e.g., Apple, Chicken Breast, Brown Rice"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  />
                </FormControl>

                {/* Category */}
                <FormControl isRequired>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Category
                  </FormLabel>
                  <Select
                    value={formData.category}
                    onChange={(e) =>
                      handleInputChange("category", e.target.value)
                    }
                    placeholder="Select Category"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  >
                    {foodCategories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </Select>
                </FormControl>
              </SimpleGrid>

              <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6}>
                {/* Calories per Serving */}
                <FormControl>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    <HStack>
                      {/* <Icon as={FaWeight} color="orange.500" /> */}
                      <Text>Calories per Serving</Text>
                    </HStack>
                  </FormLabel>
                  <NumberInput
                    value={formData.calories_per_serving || ""}
                    onChange={(value) =>
                      handleNumberChange("calories_per_serving", value)
                    }
                    min={0}
                    step={0.1}
                    precision={2}
                  >
                    <NumberInputField
                      placeholder="e.g., 52.5"
                      bg="white"
                      borderColor="gray.300"
                      focusBorderColor="orange.500"
                    />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                </FormControl>

                {/* Unit of Measure */}
                <FormControl>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Unit of Measure
                  </FormLabel>
                  <Select
                    value={formData.unit_of_measure}
                    onChange={(e) =>
                      handleInputChange("unit_of_measure", e.target.value)
                    }
                    placeholder="Select Unit"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  >
                    {unitOptions.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit.charAt(0).toUpperCase() + unit.slice(1)}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                {/* Default Portion Size */}
                <FormControl>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Default Portion Size
                  </FormLabel>
                  <Input
                    value={formData.default_portion_size}
                    onChange={(e) =>
                      handleInputChange("default_portion_size", e.target.value)
                    }
                    placeholder="e.g., 1 cup, 100g, 2 slices"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  />
                </FormControl>
              </SimpleGrid>

              {/* Allergens */}
              <FormControl>
                <FormLabel fontWeight="semibold" color="gray.700">
                  <HStack>
                    {/* <Icon as={FaAllergies} color="red.500" /> */}
                    <Text>Allergens</Text>
                  </HStack>
                </FormLabel>
                <Input
                  value={formData.allergens}
                  onChange={(e) =>
                    handleInputChange("allergens", e.target.value)
                  }
                  placeholder="Enter allergens separated by commas (e.g., Gluten, Dairy, Nuts)"
                  bg="white"
                  borderColor="gray.300"
                  focusBorderColor="red.500"
                />
                {allergenTags.length > 0 && (
                  <HStack mt={2} flexWrap="wrap" gap={2}>
                    {allergenTags.map((allergen, index) => (
                      <Badge
                        key={index}
                        colorScheme="red"
                        variant="subtle"
                        px={3}
                        py={1}
                        borderRadius="full"
                      >
                        {allergen}
                      </Badge>
                    ))}
                  </HStack>
                )}
              </FormControl>

              {/* Status */}
              <FormControl>
                <Flex align="center" justify="space-between">
                  <Box>
                    <FormLabel fontWeight="semibold" color="gray.700" mb={1}>
                      Status
                    </FormLabel>
                    <Text fontSize="sm" color="gray.600">
                      {formData.is_active
                        ? "Food item is active"
                        : "Food item is inactive"}
                    </Text>
                  </Box>
                  <Switch
                    isChecked={formData.is_active}
                    onChange={(e) => handleStatusChange(e.target.checked)}
                    colorScheme="green"
                    size={{ base: "md", md: "lg" }}
                  />
                </Flex>
              </FormControl>
            </VStack>

            {/* Action Buttons */}
            <CardFooter px={0} pb={0} pt={6}>
             <Stack direction={{ base: "column", sm: "row" }} width="100%" justify={{md: "end"}}>
                <Button type="submit" colorScheme="blue" size={{ base: "sm", md: "sm" }} px={8}>
                  {isEditing ? "Update" : "Save Food Item"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size={{ base: "sm", md: "sm" }}
                  onClick={() => {
                    if (isEditing) {
                      setFoodItemId(null);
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

      {/* Food Items List */}
      <Card bg="white" shadow="lg" borderRadius="xl" mt={6}>
        <CardHeader
          bg="gray.50"
          borderBottom="1px solid"
          borderColor="gray.200"
        >
          <Flex align="center" justify="space-between">
            <Flex align="center">
              <Icon as={FaClipboardList} color="blue.500" mr={3} />
              <Heading size="md">Food Items</Heading>
            </Flex>
            <Badge colorScheme="blue" fontSize="sm" px={3} py={1}>
              {foodItems.length} items
            </Badge>
          </Flex>
        </CardHeader>
        <CardBody>
          {foodItems.length === 0 ? (
            <Box textAlign="center" py={12}>
              <Icon as={FaAppleAlt} boxSize={12} color="gray.300" mb={4} />
              <Text fontSize="lg" color="gray.500" fontWeight="medium">
                No food items created yet
              </Text>
              <Text fontSize="sm" color="gray.400" mt={2}>
                Start by adding your first food item above
              </Text>
            </Box>
          ) : (
            <Box overflowX="auto">
              <Table variant="simple">
                <Thead bg="gray.50">
                  <Tr>
                    <Th>Food Item</Th>
                    <Th>Category</Th>
                    <Th isNumeric>Calories</Th>
                    <Th>Portion Size</Th>
                    <Th>Allergens</Th>
                    <Th>Status</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {foodItems.map((item) => (
                    <Tr key={item.food_item_id} _hover={{ bg: "gray.50" }}>
                      <Td>
                        <Box>
                          <Text fontWeight="bold" color="gray.800">
                            {item.item_name}
                          </Text>
                          <Text fontSize="sm" color="gray.500">
                            {item.unit_of_measure}
                          </Text>
                        </Box>
                      </Td>
                      <Td>
                        <Badge colorScheme="purple" variant="subtle">
                          {item.category}
                        </Badge>
                      </Td>
                      <Td isNumeric>
                        <Text fontWeight="semibold" color="gray.800">
                          {item.calories_per_serving} cal
                        </Text>
                      </Td>
                      <Td>
                        <Text fontSize="sm" color="gray.600">
                          {item.default_portion_size}
                        </Text>
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={
                            item.allergens === "None" || item.allergens === null
                              ? "green"
                              : "orange"
                          }
                          variant="subtle"
                        >
                          {item.allergens || "None"}
                        </Badge>
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={item.is_active ? "green" : "red"}
                          variant="subtle"
                        >
                          {item.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </Td>
                      <Td>
                        <HStack spacing={2}>
                          <Button
                            size={{ base: "xs", md: "sm" }}
                            colorScheme="blue"
                            variant="outline"
                            leftIcon={<FaEdit />}
                            onClick={() => handleEditItem(item)}
                          >
                            Edit
                          </Button>
                          <Button
                            size={{ base: "xs", md: "sm" }}
                            colorScheme="red"
                            variant="outline"
                            leftIcon={<FaTrash />}
                            onClick={() => {
                              setFoodItemId(item.food_item_id);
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
        handler={handleDeleteItem}
        text="Are you sure want to delete food Item?"
        headerText="Delete Food Item"
        resetState={setFoodItemId}
      />
    </Box>
  );
};

export default FoodItemMaster;
