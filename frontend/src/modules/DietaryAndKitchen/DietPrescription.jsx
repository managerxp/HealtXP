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
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
  Tooltip,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import {
  FaUserInjured,
  FaUtensils,
  FaPlus,
  FaTrash,
  FaEdit,
  FaAllergies,
  FaClipboardList,
} from "react-icons/fa";
import {
  admissionsAPI,
  dietPrescriptionAPI,
  dietTypeMasterAPI,
  employeeAPI,
  foodItemMasterAPI,
  mealTemplateMasterAPI,
} from "../../utils/api";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { useAuth } from "../../context/AuthContext";

const DietPrescription = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const toast = useToast();
  const {
    isOpen: isOverrideOpen,
    onOpen: onOverrideOpen,
    onClose: onOverrideClose,
  } = useDisclosure();

  const [loading, setLoading] = useState(true);
  const [activeAdmissions, setActiveAdmissions] = useState([]);
  const [dietTypes, setDietTypes] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [foodItems, setFoodItems] = useState([]);
  const [mealTemplateFoods, setMealTemplateFoods] = useState([]);

  const [selectedDietTemplates, setSelectedDietTemplates] = useState(null);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  const [formData, setFormData] = useState({
    patient_id: "",
    admission_id: "",
    diet_type_id: "",
    meal_template_id: "",
    start_date: "",
    prescribed_by: "",
    meal_frequency: "",
    allergies: "",
    special_instructions: "",
    status: "Active",
  });

  const [mealOverrides, setMealOverrides] = useState([]);
  const [currentOverride, setCurrentOverride] = useState({
    meal_type: "",
    meal_template_id: "",
    action_type: "",
    new_food_item_id: "",
    original_food_item_id: "",
    replacement_food_item_id: "",
    removed_food_item_id: "",
    quantity: "",
    unit: "grams",
    remarks: "",
  });

  const [allergyTags, setAllergyTags] = useState([]);

  //fetch Active Admissions
  const fetchActiveAdmissions = async () => {
    try {
      const response = await admissionsAPI.getActiveAdmissions(hospital_id);
      // console.log(response.data);

      setActiveAdmissions(response.data.activeAdmissions);
    } catch (err) {
      console.error(
        err.response?.data?.message || "Failed to fetch active admissions",
      );
    } finally {
      setLoading(false);
    }
  };

  //fetch All Diet Types
  const fetchAllDietTypes = async () => {
    try {
      const response = await dietTypeMasterAPI.getAllDietTypes(hospital_id);
      //   console.log(response.data.dietTypes);
      const allDietTypes = response.data.dietTypes;

      const formattedDietTypes = allDietTypes.map((type) => ({
        diet_type_id: type.diet_type_id,
        diet_name: type.diet_name,
      }));

      setDietTypes(formattedDietTypes);
    } catch (error) {
      console.error(error);
    }
  };

  //fetch doctors for prescribed_by
  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const response = await employeeAPI.getDoctorsFromEmployees(hospital_id);
      const allDoctors = response.data.doctors;
      setDoctors(() =>
        allDoctors.map((doctor) => ({
          employee_id: doctor.employee_id,
          name: doctor.first_name + " " + doctor.last_name,
          department: doctor.department,
        })),
      );
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  //fetch food items
  const fetchFoodItems = async () => {
    setLoading(true);
    try {
      const response = await foodItemMasterAPI.getAllFoodItems(hospital_id);
      const allFoodItems = response.data.foodItems;
      setFoodItems(() =>
        allFoodItems.map((item) => ({
          food_item_id: item.food_item_id,
          item_name: item.item_name,
          unit_of_measure: item.unit_of_measure,
        })),
      );
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActiveAdmissions();
    fetchAllDietTypes();
    fetchDoctors();
    fetchFoodItems();
  }, []);

  //  function to fetch templates when diet type is selected
  const fetchMealTemplatesByDiet = async (dietTypeId) => {
    if (!dietTypeId) {
      setSelectedDietTemplates(null);
      return;
    }

    setLoadingTemplates(true);
    try {
      const response =
        await mealTemplateMasterAPI.getMealTemplatesByDietType(dietTypeId);
      setSelectedDietTemplates(response.data.data);
      console.log(response.data);
    } catch (error) {
      console.error("Error fetching meal templates:", error);
      toast({
        title: "Error",
        description: "Failed to load meal templates for this diet type",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoadingTemplates(false);
    }
  };

  const availableMealTypes = selectedDietTemplates
    ? Object.keys(selectedDietTemplates.templates_by_meal_type).filter(
        (mealType) =>
          selectedDietTemplates.templates_by_meal_type[mealType].length > 0,
      )
    : [];

  //checking atleast one meal_template is present for the selected diet_type
  const hasMealTemplates =
    selectedDietTemplates && selectedDietTemplates.count > 0;

  const actionTypes = ["Add", "Remove", "Replace"];
  const unitOptions = [
    "grams",
    "milliliters",
    "pieces",
    "cups",
    "tablespoons",
    "teaspoons",
  ];

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));

    // Auto-fill admission_id when patient is selected
    if (field === "patient_id" && value) {
      const selectedPatient = activeAdmissions.find(
        (ad) => ad.patient_id === parseInt(value),
      );
      if (selectedPatient) {
        setFormData((prev) => ({
          ...prev,
          admission_id: selectedPatient.admission_id,
        }));
      }
    }

    // Fetch meal templates when diet type is selected
    if (field === "diet_type_id" && value) {
      fetchMealTemplatesByDiet(value);
    }

    if (field === "allergies") {
      const tags = value
        .split(",")
        .filter((item) => item.trim())
        .map((item) => item.trim());
      setAllergyTags(tags);
    }
  };

  const handleOverrideChange = (field, value) => {
    setCurrentOverride((prev) => ({
      ...prev,
      [field]: value,
    }));

    //This works perfectly as long as there is only one template per meal type.
    if (field === "meal_type") {
      const selectedTemplate =
        selectedDietTemplates?.templates_by_meal_type?.[value]?.[0];

      setCurrentOverride((prev) => ({
        ...prev,
        meal_type: value,
        meal_template_id: selectedTemplate?.meal_template_id || "",
      }));

      setMealTemplateFoods(selectedTemplate?.meal_items || []);
    }

    // Reset related fields when action type changes
    if (field === "action_type") {
      setCurrentOverride((prev) => ({
        ...prev,
        new_food_item_id: "",
        original_food_item_id: "",
        replacement_food_item_id: "",
        removed_food_item_id: "",
        quantity: "",
        unit: "grams",
      }));
    }

    // Auto-set unit when food item is selected
    if (
      (field === "original_food_item_id" ||
        field === "replacement_food_item_id" ||
        field === "new_food_item_id" ||
        field === "removed_food_item_id") &&
      value
    ) {
      const selectedFood = foodItems.find(
        (item) => item.food_item_id === parseInt(value),
      );
      if (
        selectedFood &&
        (field === "replacement_food_item_id" || field === "new_food_item_id")
      ) {
        setCurrentOverride((prev) => ({
          ...prev,
          unit: selectedFood.unit_of_measure,
        }));
      }
    }
  };

  const handleAddOverride = () => {
    if (!currentOverride.meal_type || !currentOverride.action_type) {
      toast({
        title: "Missing information",
        description: "Please select meal type and action type",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // Validate based on action type
    if (
      currentOverride.action_type === "Remove" &&
      !currentOverride.removed_food_item_id
    ) {
      toast({
        title: "Missing information",
        description: "Please select food item to remove",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (
      currentOverride.action_type === "Add" &&
      (!currentOverride.new_food_item_id || !currentOverride.quantity)
    ) {
      toast({
        title: "Missing information",
        description: "Please select food item and quantity to add",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (
      currentOverride.action_type === "Replace" &&
      (!currentOverride.original_food_item_id ||
        !currentOverride.replacement_food_item_id ||
        !currentOverride.quantity)
    ) {
      toast({
        title: "Missing information",
        description:
          "Please select both original and replacement food items with quantity",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    const newOverride = {
      id: Date.now(),
      ...currentOverride,
      original_food_item_name: currentOverride.original_food_item_id
        ? foodItems.find(
            (f) =>
              f.food_item_id ===
              parseInt(currentOverride.original_food_item_id),
          )?.item_name
        : null,
      new_food_item_name: currentOverride.new_food_item_id
        ? foodItems.find(
            (f) =>
              f.food_item_id === parseInt(currentOverride.new_food_item_id),
          )?.item_name
        : null,
      replacement_food_item_name: currentOverride.replacement_food_item_id
        ? foodItems.find(
            (f) =>
              f.food_item_id ===
              parseInt(currentOverride.replacement_food_item_id),
          )?.item_name
        : null,
      removed_food_item_name: currentOverride.removed_food_item_id
        ? foodItems.find(
            (f) =>
              f.food_item_id === parseInt(currentOverride.removed_food_item_id),
          )?.item_name
        : null,
    };

    setMealOverrides((prev) => [...prev, newOverride]);
    setCurrentOverride({
      meal_type: "",
      meal_template_id: "",
      action_type: "",
      new_food_item_id: "",
      original_food_item_id: "",
      replacement_food_item_id: "",
      removed_food_item_id: "",
      quantity: "",
      unit: "grams",
      remarks: "",
    });
    onOverrideClose();
  };

  const handleRemoveOverride = (id) => {
    setMealOverrides((prev) => prev.filter((override) => override.id !== id));
  };

  const handleSubmit = async (e) => {
    setLoading(true);
    e.preventDefault();

    try {
      const submitData = {
        ...formData,
        allergies: allergyTags,
        meal_overrides: mealOverrides,
        hospital_id: hospital_id,
      };

      console.log("Diet Prescription Form Data:", submitData);

      const response =
        await dietPrescriptionAPI.createDietPrescription(submitData);
      console.log(response.data.data);

      toast({
        title: "Success",
        description: `${response.data.message}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      resetForm();
    } catch (error) {
      console.error(error.response.data.message);
      toast({
        title: "Failed",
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
    setSelectedDietTemplates(null);
    setFormData({
      patient_id: "",
      admission_id: "",
      diet_type_id: "",
      start_date: "",
      prescribed_by: "",
      meal_frequency: "",
      allergies: "",
      special_instructions: "",
      status: "Active",
    });
    setMealOverrides([]);
    setAllergyTags([]);
  };

  const getActionDescription = (override) => {
    switch (override.action_type) {
      case "Remove":
        return `Remove ${override.removed_food_item_name}`;
      case "Add":
        return `Add ${override.quantity} ${override.unit} of ${override.new_food_item_name}`;
      case "Replace":
        return `Replace ${override.original_food_item_name} with ${override.quantity} ${override.unit} of ${override.replacement_food_item_name}`;
      default:
        return "";
    }
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Box p={6} bg="gray.50" minH="100vh">
      {/* Header */}
      <VStack spacing={4} align="stretch" mb={8}>
        <Box>
          <Heading size="xl" color="gray.800" mb={2}>
            Diet Prescription
          </Heading>
          <Text fontSize="lg" color="gray.600">
            Prescribe appropriate diet plans for patients with custom meal
            overrides
          </Text>
        </Box>
        <Divider />
      </VStack>

      {/* Diet Prescription Form */}
      <Card bg="white" shadow="lg" borderRadius="xl">
        <CardHeader
          bg="gray.50"
          borderBottom="1px solid"
          borderColor="gray.200"
        >
          <Flex align="center">
            <Icon as={FaUserInjured} color="blue.500" mr={3} />
            <Heading size="md">Patient Diet Prescription</Heading>
          </Flex>
        </CardHeader>

        <CardBody>
          <form onSubmit={handleSubmit}>
            <VStack spacing={6} align="stretch">
              {/* Patient Information */}
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                <FormControl isRequired>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Patient
                  </FormLabel>
                  <Select
                    value={formData.patient_id}
                    onChange={(e) =>
                      handleInputChange("patient_id", e.target.value)
                    }
                    placeholder="Select Patient"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  >
                    {activeAdmissions.map((ad) => (
                      <option key={ad.patient_id} value={ad.patient_id}>
                        {ad.name} ({ad.admission_id})
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Admission ID
                  </FormLabel>
                  <Input
                    value={formData.admission_id}
                    onChange={(e) =>
                      handleInputChange("admission_id", e.target.value)
                    }
                    placeholder="Auto-filled from patient selection"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                    isReadOnly
                    disabled
                  />
                </FormControl>
              </SimpleGrid>

              {/* Diet Prescription Details */}
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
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

                <FormControl isRequired>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Prescribed By
                  </FormLabel>
                  <Select
                    value={formData.prescribed_by}
                    onChange={(e) =>
                      handleInputChange("prescribed_by", e.target.value)
                    }
                    placeholder="Select Doctor"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  >
                    {doctors.map((doctor) => (
                      <option
                        key={doctor.employee_id}
                        value={doctor.employee_id}
                      >
                        {doctor.name} ({doctor.department})
                      </option>
                    ))}
                  </Select>
                </FormControl>
              </SimpleGrid>

              {/* meal templates under selected diet type */}
              {loadingTemplates && (
                <Box textAlign="center" py={4}>
                  <Text color="gray.600">Loading meal templates...</Text>
                </Box>
              )}

              {loadingTemplates === false && selectedDietTemplates && (
                <Card variant="outline" mt={4}>
                  <CardHeader bg="blue.50" py={3}>
                    <Flex align="center" justify="space-between">
                      <Heading size="sm" color="blue.700">
                        Available Meal Templates -{" "}
                        {selectedDietTemplates.diet_name}
                      </Heading>
                      <Badge colorScheme="blue">
                        {selectedDietTemplates.count} templates
                      </Badge>
                    </Flex>
                  </CardHeader>
                  <CardBody>
                    <VStack spacing={6} align="stretch">
                      {["Breakfast", "Lunch", "Dinner", "Snacks"].map(
                        (mealType) =>
                          selectedDietTemplates.templates_by_meal_type[mealType]
                            ?.length > 0 && (
                            <Box key={mealType}>
                              <Flex align="center" mb={3}>
                                <Badge
                                  colorScheme={
                                    mealType === "Breakfast"
                                      ? "orange"
                                      : mealType === "Lunch"
                                        ? "green"
                                        : mealType === "Dinner"
                                          ? "blue"
                                          : "purple"
                                  }
                                  fontSize="md"
                                  px={3}
                                  py={1}
                                >
                                  {mealType}
                                </Badge>
                                <Text ml={2} fontSize="sm" color="gray.600">
                                  (
                                  {
                                    selectedDietTemplates
                                      .templates_by_meal_type[mealType].length
                                  }{" "}
                                  templates)
                                </Text>
                              </Flex>

                              <SimpleGrid
                                columns={{ base: 1, md: 2 }}
                                spacing={4}
                              >
                                {selectedDietTemplates.templates_by_meal_type[
                                  mealType
                                ].map((template) => (
                                  <Card
                                    key={template.meal_template_id}
                                    variant="outline"
                                  >
                                    <CardBody>
                                      <VStack align="stretch" spacing={3}>
                                        <Box>
                                          <Text
                                            fontWeight="bold"
                                            color="gray.800"
                                            mb={1}
                                          >
                                            {template.meal_name}
                                          </Text>
                                          {template.remarks && (
                                            <Text
                                              fontSize="sm"
                                              color="gray.600"
                                            >
                                              {template.remarks}
                                            </Text>
                                          )}
                                        </Box>

                                        <VStack align="stretch" spacing={2}>
                                          <Text
                                            fontSize="sm"
                                            fontWeight="medium"
                                            color="gray.700"
                                          >
                                            Food Items:
                                          </Text>
                                          {template.meal_items.map(
                                            (item, index) => (
                                              <Flex
                                                key={index}
                                                justify="space-between"
                                                align="center"
                                              >
                                                <Text
                                                  fontSize="sm"
                                                  color="gray.600"
                                                >
                                                  {item.food_item_name}
                                                </Text>
                                                <Badge
                                                  colorScheme="gray"
                                                  variant="subtle"
                                                  fontSize="sm"
                                                >
                                                  {item.quantity} {item.unit}
                                                </Badge>
                                              </Flex>
                                            ),
                                          )}
                                        </VStack>

                                        {template.meal_items.length > 0 && (
                                          <Box>
                                            <Text
                                              fontSize="sm"
                                              color="gray.500"
                                              fontWeight="medium"
                                            >
                                              Total Calories:{" "}
                                              {template.meal_items
                                                .reduce((total, item) => {
                                                  const calories =
                                                    parseFloat(
                                                      item.calories_per_serving,
                                                    ) || 0;
                                                  const quantity =
                                                    parseFloat(item.quantity) ||
                                                    0;
                                                  return (
                                                    total +
                                                    (calories * quantity) / 100
                                                  ); // Assuming calories are per 100g/ml
                                                }, 0)
                                                .toFixed(0)}{" "}
                                              cal
                                            </Text>
                                          </Box>
                                        )}
                                      </VStack>
                                    </CardBody>
                                  </Card>
                                ))}
                              </SimpleGrid>
                            </Box>
                          ),
                      )}

                      {selectedDietTemplates.count === 0 && (
                        <Box textAlign="center" py={8}>
                          <Icon
                            as={FaUtensils}
                            boxSize={8}
                            color="gray.300"
                            mb={3}
                          />
                          <Text color="gray.500" fontWeight="medium">
                            No meal templates available for this diet type
                          </Text>
                          <Text fontSize="sm" color="gray.400">
                            Create meal templates in the Meal Template Master
                          </Text>
                        </Box>
                      )}
                    </VStack>
                  </CardBody>
                </Card>
              )}

              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                <FormControl isRequired>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Start Date
                  </FormLabel>
                  <Input
                    type="date"
                    value={formData.start_date}
                    onChange={(e) =>
                      handleInputChange("start_date", e.target.value)
                    }
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel fontWeight="semibold" color="gray.700">
                    Meal Frequency
                  </FormLabel>
                  <Select
                    value={formData.meal_frequency}
                    onChange={(e) =>
                      handleInputChange("meal_frequency", e.target.value)
                    }
                    placeholder="Select Meal Frequency"
                    bg="white"
                    borderColor="gray.300"
                    focusBorderColor="blue.500"
                  >
                    <option value="3 main meals">3 Main Meals</option>
                    <option value="3 main meals + 2 snacks">
                      3 Main Meals + 2 Snacks
                    </option>
                    <option value="6 small meals">6 Small Meals</option>
                    <option value="Custom">Custom</option>
                  </Select>
                </FormControl>
              </SimpleGrid>

              {/* Allergies */}
              <FormControl>
                <FormLabel fontWeight="semibold" color="gray.700">
                  <HStack>
                    <Icon as={FaAllergies} color="red.500" />
                    <Text>Allergies</Text>
                  </HStack>
                </FormLabel>
                <Input
                  value={formData.allergies}
                  onChange={(e) =>
                    handleInputChange("allergies", e.target.value)
                  }
                  placeholder="Enter allergies separated by commas (e.g., Peanuts, Dairy, Shellfish)"
                  bg="white"
                  borderColor="gray.300"
                  focusBorderColor="red.500"
                />
                {allergyTags.length > 0 && (
                  <HStack mt={2} flexWrap="wrap" gap={2}>
                    {allergyTags.map((allergy, index) => (
                      <Badge
                        key={index}
                        colorScheme="red"
                        variant="subtle"
                        px={3}
                        py={1}
                        borderRadius="full"
                      >
                        {allergy}
                      </Badge>
                    ))}
                  </HStack>
                )}
              </FormControl>

              {/* Special Instructions */}
              <FormControl>
                <FormLabel fontWeight="semibold" color="gray.700">
                  Special Instructions
                </FormLabel>
                <Textarea
                  value={formData.special_instructions}
                  onChange={(e) =>
                    handleInputChange("special_instructions", e.target.value)
                  }
                  placeholder="Enter specific dietary instructions, restrictions, or preparation notes"
                  bg="white"
                  borderColor="gray.300"
                  focusBorderColor="blue.500"
                  rows={3}
                />
              </FormControl>

              {/* Meal Overrides Section */}
              <FormControl>
                <Flex justify="space-between" align="center" mb={4}>
                  <FormLabel fontWeight="semibold" color="gray.700" mb={0}>
                    Meal Overrides
                  </FormLabel>
                  <Button
                    leftIcon={<FaPlus />}
                    colorScheme="blue"
                    variant="outline"
                    size="sm"
                    onClick={onOverrideOpen}
                  >
                    Add Override
                  </Button>
                </Flex>

                {mealOverrides.length > 0 ? (
                  <Card variant="outline">
                    <CardBody>
                      <VStack spacing={3} align="stretch">
                        {mealOverrides.map((override) => (
                          <Flex
                            key={override.id}
                            justify="space-between"
                            align="center"
                            p={3}
                            bg="gray.50"
                            borderRadius="md"
                          >
                            <Box>
                              <Badge colorScheme="purple" mb={1}>
                                {override.meal_type}
                              </Badge>
                              <Text fontWeight="medium">
                                {getActionDescription(override)}
                              </Text>
                              {override.remarks && (
                                <Text fontSize="sm" color="gray.600" mt={1}>
                                  {override.remarks}
                                </Text>
                              )}
                            </Box>
                            <Button
                              size="sm"
                              colorScheme="red"
                              variant="ghost"
                              onClick={() => handleRemoveOverride(override.id)}
                            >
                              <FaTrash />
                            </Button>
                          </Flex>
                        ))}
                      </VStack>
                    </CardBody>
                  </Card>
                ) : (
                  <Box textAlign="center" py={6} bg="gray.50" borderRadius="md">
                    <Icon as={FaUtensils} boxSize={6} color="gray.400" mb={2} />
                    <Text color="gray.500">No meal overrides added</Text>
                    <Text fontSize="sm" color="gray.400">
                      Add custom meal modifications if needed
                    </Text>
                  </Box>
                )}
              </FormControl>
            </VStack>

            {/* Action Buttons */}
            <CardFooter px={0} pb={0} pt={6}>
              <HStack spacing={4}>
                <Tooltip
                  label="Please create meal templates for the selected diet type before prescribing."
                  isDisabled={hasMealTemplates}
                  hasArrow
                >
                  <Box display="inline-block">
                    <Button
                      type="submit"
                      colorScheme="blue"
                      size="md"
                      px={8}
                      isDisabled={!hasMealTemplates}
                    >
                      Save Prescription
                    </Button>
                  </Box>
                </Tooltip>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={resetForm}
                >
                  Clear Form
                </Button>
              </HStack>
            </CardFooter>
          </form>
        </CardBody>
      </Card>

      {/* Meal Override Modal */}
      <Modal isOpen={isOverrideOpen} onClose={onOverrideClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Add Meal Override</ModalHeader>
          <ModalBody>
            <VStack spacing={4} align="stretch">
              <SimpleGrid columns={2} spacing={4}>
                <FormControl isRequired>
                  <FormLabel>Meal Type</FormLabel>
                  <Select
                    value={currentOverride.meal_type}
                    onChange={(e) =>
                      handleOverrideChange("meal_type", e.target.value)
                    }
                    placeholder="Select Meal Type"
                  >
                    {availableMealTypes.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel>Action Type</FormLabel>
                  <Select
                    value={currentOverride.action_type}
                    onChange={(e) =>
                      handleOverrideChange("action_type", e.target.value)
                    }
                    placeholder="Select Action"
                  >
                    {actionTypes.map((action) => (
                      <option key={action} value={action}>
                        {action}
                      </option>
                    ))}
                  </Select>
                </FormControl>
              </SimpleGrid>

              {/* Conditional Fields Based on Action Type */}
              {currentOverride.action_type === "Remove" && (  
                <FormControl isRequired>
                  <FormLabel>Food Item to Remove</FormLabel>
                  <Select
                    value={currentOverride.removed_food_item_id}
                    onChange={(e) =>
                      handleOverrideChange(
                        "removed_food_item_id",
                        e.target.value,
                      )
                    }
                    placeholder="Select food item to remove"
                  >
                    {mealTemplateFoods.map((item) => (
                      <option key={item.food_item_id} value={item.food_item_id}>
                        {item.food_item_name}
                      </option>
                    ))}
                  </Select>
                </FormControl>
              )}

              {currentOverride.action_type === "Add" && (
                <>
                  <FormControl isRequired>
                    <FormLabel>Food Item to Add</FormLabel>
                    <Select
                      value={currentOverride.new_food_item_id}
                      onChange={(e) =>
                        handleOverrideChange("new_food_item_id", e.target.value)
                      }
                      placeholder="Select food item to add"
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
                  <SimpleGrid columns={2} spacing={4}>
                    <FormControl isRequired>
                      <FormLabel>Quantity</FormLabel>
                      <Input
                        type="number"
                        value={currentOverride.quantity}
                        onChange={(e) =>
                          handleOverrideChange("quantity", e.target.value)
                        }
                        placeholder="0.00"
                        step="0.1"
                      />
                    </FormControl>
                    <FormControl isRequired>
                      <FormLabel>Unit</FormLabel>
                      <Select
                        value={currentOverride.unit}
                        onChange={(e) =>
                          handleOverrideChange("unit", e.target.value)
                        }
                      >
                        {unitOptions.map((unit) => (
                          <option key={unit} value={unit}>
                            {unit}
                          </option>
                        ))}
                      </Select>
                    </FormControl>
                  </SimpleGrid>
                </>
              )}

              {currentOverride.action_type === "Replace" && (
                <>
                  <FormControl isRequired>
                    <FormLabel>Food Item to Replace</FormLabel>
                    <Select
                      value={currentOverride.original_food_item_id}
                      onChange={(e) =>
                        handleOverrideChange(
                          "original_food_item_id",
                          e.target.value,
                        )
                      }
                      placeholder="Select food item to replace"
                    >
                      {mealTemplateFoods.map((item) => (
                        <option
                          key={item.food_item_id}
                          value={item.food_item_id}
                        >
                          {item.food_item_name}
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                  <FormControl isRequired>
                    <FormLabel>Replacement Food Item</FormLabel>
                    <Select
                      value={currentOverride.replacement_food_item_id}
                      onChange={(e) =>
                        handleOverrideChange(
                          "replacement_food_item_id",
                          e.target.value,
                        )
                      }
                      placeholder="Select replacement food item"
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
                  <SimpleGrid columns={2} spacing={4}>
                    <FormControl isRequired>
                      <FormLabel>Quantity</FormLabel>
                      <Input
                        type="number"
                        value={currentOverride.quantity}
                        onChange={(e) =>
                          handleOverrideChange("quantity", e.target.value)
                        }
                        placeholder="0.00"
                        step="0.1"
                      />
                    </FormControl>
                    <FormControl isRequired>
                      <FormLabel>Unit</FormLabel>
                      <Select
                        value={currentOverride.unit}
                        onChange={(e) =>
                          handleOverrideChange("unit", e.target.value)
                        }
                      >
                        {unitOptions.map((unit) => (
                          <option key={unit} value={unit}>
                            {unit}
                          </option>
                        ))}
                      </Select>
                    </FormControl>
                  </SimpleGrid>
                </>
              )}

              <FormControl>
                <FormLabel>Remarks</FormLabel>
                <Input
                  value={currentOverride.remarks}
                  onChange={(e) =>
                    handleOverrideChange("remarks", e.target.value)
                  }
                  placeholder="Reason for this override (e.g., Patient allergy, preference)"
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" mr={3} onClick={onOverrideClose}>
              Cancel
            </Button>
            <Button colorScheme="blue" onClick={handleAddOverride}>
              Add Override
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default DietPrescription;
