import React, { useState, useEffect } from "react";
import {
  Box,
  VStack,
  HStack,
  Grid,
  GridItem,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  Text,
  Heading,
  Button,
  Badge,
  Progress,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  useToast,
  Spinner,
  Center,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Alert,
  AlertIcon,
  Wrap,
  WrapItem,
  Input,
  FormControl,
  FormLabel,
} from "@chakra-ui/react";
import { CheckIcon, TimeIcon, CalendarIcon } from "@chakra-ui/icons";
import { kitchenAPI } from "../../utils/api";
import { ChevronDownIcon, ChevronUpIcon } from "@chakra-ui/icons";
import { FaUtensils, FaListAlt } from "react-icons/fa";
import { Tabs, TabList, Tab, TabPanels, TabPanel } from "@chakra-ui/react";
import { useAuth } from "../../context/AuthContext";

const KitchenDashboard = () => {
  const {user} = useAuth();
  const hospital_id = user?.hospital_id;
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [updating, setUpdating] = useState(false);
  const [activeTab, setActiveTab] = useState("ingredients");
  const [expandedMeals, setExpandedMeals] = useState({});
  const toast = useToast();

  const fetchDashboardData = async (date) => {
    setLoading(true);
    try {
      const response = await kitchenAPI.getKitchendashboard(
        date || selectedDate, hospital_id
      );
      // console.log(response.data);

      if (response.data.success) {
        setDashboardData(response.data.data);
        // Reset expanded state when data changes
        setExpandedMeals({});
      } else {
        throw new Error(response.data.message);
      }
    } catch (error) {
      toast({
        title: "Error fetching dashboard data",
        description: error.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData(selectedDate);
  }, []);

  const markMealAsDeliverd = async (meal) => {
    // console.log(meal);

    setUpdating(true);
    try {
      const payload = {
        patient_id: meal.patient_id,
        casesheet_id: meal.casesheet_id,
        meal_items: meal.meal_items.map((item) => ({
          food_item_id: item.food_item_id,
        })),
        hospital_id: hospital_id
      };

      const response = await kitchenAPI.markMealAsDelivered(
        meal.meal_schedule_id,
        payload,
      );
      // console.log(response.data);

      if (response.data.success) {
        toast({
          title: response.data.message
            ? response.data.message
            : "Meal marked as Delivered",
          status: "success",
          duration: 2000,
          isClosable: true,
        });
        fetchDashboardData(selectedDate);
      }
    } catch (error) {
      toast({
        title: "Error updating meal status",
        description: error.response.data.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setUpdating(false);
    }
  };

  const markItemAsPrepared = async (food_item_id, selectedDate) => {
    try {
      const response = await kitchenAPI.markItemAsPrepared({
        food_item_id: food_item_id,
        date: selectedDate,
        
      }, hospital_id);
      // console.log(response.data);

      if (response.data.success) {
        toast({
          title: "Item marked as prepared",
          status: "success",
          duration: 2000,
          isClosable: true,
        });
        fetchDashboardData(selectedDate);
      } else {
        throw new Error(response.data.message);
      }
    } catch (error) {
      toast({
        title: "Error updating item status",
        description: error.response.data.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const toggleMealExpansion = (mealScheduleId) => {
    setExpandedMeals((prev) => ({
      ...prev,
      [mealScheduleId]: !prev[mealScheduleId],
    }));
  };

  const getStatusColor = (status) => {
    if (status === "Delivered") return "purple";
    return status === "Prepared" ? "green" : "orange";
  };

  const getProgressPercentage = (prepared, total) => {
    return total > 0 ? (prepared / total) * 100 : 0;
  };

  if (loading) {
    return (
      <Center minH="400px">
        <VStack spacing={4}>
          <Spinner size="xl" color="medical.500" />
          <Text>Loading kitchen dashboard...</Text>
        </VStack>
      </Center>
    );
  }

  return (
    <Box p={6}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Box>
          <Heading size="xl" color="medical.700" mb={2}>
            Kitchen Dashboard
          </Heading>
          <Text color="gray.600" fontSize="lg">
            Manage daily meal preparation and track progress
          </Text>
        </Box>

        {/* Date Selector */}
        <Card>
          <CardBody>
            <HStack justify="space-between">
              <FormControl maxW="300px">
                <FormLabel>Select Date</FormLabel>
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                />
              </FormControl>
              <Button
                leftIcon={<CalendarIcon />}
                onClick={() => fetchDashboardData(selectedDate)}
              >
                Refresh
              </Button>
            </HStack>
          </CardBody>
        </Card>

        {dashboardData && (
          <>
            {/* Meals Summary */}
            {/* <Card>
              <CardHeader>
                <Heading size="md">
                  Meals Summary - {new Date(selectedDate).toLocaleDateString()}
                </Heading>
              </CardHeader>
              <CardBody>
                <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
                  {dashboardData.mealsSummary.map((meal) => (
                    <Card key={meal.meal_type} variant="outline">
                      <CardBody>
                        <VStack spacing={3}>
                          <Text
                            fontWeight="bold"
                            fontSize="lg"
                            color="medical.700"
                          >
                            {meal.meal_type}
                          </Text>
                          <Stat textAlign="center">
                            <StatNumber fontSize="2xl">
                              {meal.prepared_meals}/{meal.total_meals}
                            </StatNumber>
                            <StatLabel>Meals Prepared</StatLabel>
                            <StatHelpText>
                              {meal.total_meals - meal.prepared_meals} remaining
                            </StatHelpText>
                          </Stat>
                          <Progress
                            value={getProgressPercentage(
                              meal.prepared_meals,
                              meal.total_meals
                            )}
                            colorScheme="green"
                            size="sm"
                            w="full"
                            borderRadius="full"
                          />
                        </VStack>
                      </CardBody>
                    </Card>
                  ))}
                </SimpleGrid>
              </CardBody>
            </Card> */}

            {/* Tabs for Ingredients and Meal Schedule */}
            <Card>
              <CardHeader pb={0}>
                <Tabs
                  variant="enclosed"
                  onChange={(index) =>
                    setActiveTab(index === 0 ? "ingredients" : "meals")
                  }
                >
                  <TabList>
                    <Tab>
                      <HStack>
                        <Box as={FaUtensils} />
                        <Text>Ingredients Management</Text>
                      </HStack>
                    </Tab>
                    <Tab>
                      <HStack>
                        <Box as={FaListAlt} />
                        <Text>Meal Schedule & Delivery</Text>
                      </HStack>
                    </Tab>
                  </TabList>

                  <TabPanels>
                    {/* Ingredients Tab - Show aggregated view */}
                    <TabPanel p={0} pt={4}>
                      <Box overflowX="auto">
                        <Table variant="simple">
                          <Thead bg="medical.50">
                            <Tr>
                              <Th>Ingredient</Th>
                              <Th>Category</Th>
                              <Th>Total Quantity</Th>
                              <Th>Unit</Th>
                              <Th>Used in Meals</Th>
                              <Th>Status</Th>
                              <Th>Progress</Th>
                              <Th>Action</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {dashboardData.aggregatedIngredients.map(
                              (ingredient) => {
                                // // Find individual items for this aggregated ingredient
                                // const individualItems =
                                //   dashboardData.ingredients.filter(
                                //     (item) =>
                                //       item.food_item_id ===
                                //         ingredient.food_item_id &&
                                //       item.unit === ingredient.unit
                                //   );
                                // console.log(individualItems);

                                return (
                                  <Tr
                                    key={`${ingredient.food_item_id}-${ingredient.unit}`}
                                  >
                                    <Td fontWeight="medium">
                                      {ingredient.item_name}
                                    </Td>
                                    <Td>
                                      <Badge
                                        variant="subtle"
                                        colorScheme="blue"
                                      >
                                        {ingredient.category}
                                      </Badge>
                                    </Td>
                                    <Td>{ingredient.total_quantity}</Td>
                                    <Td>{ingredient.unit}</Td>
                                    <Td>
                                      {ingredient.total_meals_using} meals
                                    </Td>
                                    <Td>
                                      <Badge
                                        colorScheme={getStatusColor(
                                          ingredient.overall_status,
                                        )}
                                        variant="subtle"
                                      >
                                        {ingredient.overall_status}
                                      </Badge>
                                    </Td>
                                    <Td>
                                      <Text fontSize="sm">
                                        {ingredient.prepared_instances}/
                                        {ingredient.total_instances}
                                      </Text>
                                      <Progress
                                        value={getProgressPercentage(
                                          ingredient.prepared_instances,
                                          ingredient.total_instances,
                                        )}
                                        size="sm"
                                        colorScheme="green"
                                      />
                                    </Td>
                                    <Td>
                                      <Button
                                        size="sm"
                                        colorScheme="green"
                                        variant="outline"
                                        leftIcon={<CheckIcon />}
                                        isDisabled={
                                          ingredient.overall_status ===
                                          "Prepared"
                                        }
                                        onClick={() => {
                                          markItemAsPrepared(
                                            ingredient.food_item_id,
                                            selectedDate,
                                          );
                                        }}
                                      >
                                        {ingredient.overall_status ===
                                        "Prepared"
                                          ? "Prepared"
                                          : "Mark All"}
                                      </Button>
                                    </Td>
                                  </Tr>
                                );
                              },
                            )}
                          </Tbody>
                        </Table>
                      </Box>
                    </TabPanel>

                    {/* Meal Schedule Tab */}
                    <TabPanel p={0} pt={4}>
                      <VStack spacing={4} align="stretch">
                        {dashboardData.mealSchedule.map((meal) => (
                          <Card
                            key={meal.meal_schedule_id}
                            variant="outline"
                            borderLeft="4px"
                            borderLeftColor={
                              meal.status === "Prepared"
                                ? "green.500"
                                : "orange.500"
                            }
                          >
                            <CardBody>
                              <VStack align="stretch" spacing={4}>
                                {/* Meal Header */}
                                <Grid
                                  templateColumns={{
                                    base: "1fr",
                                    md: "1fr auto",
                                  }}
                                  gap={4}
                                  alignItems="center"
                                >
                                  <Box>
                                    <HStack spacing={4} mb={3} flexWrap="wrap">
                                      <Badge
                                        colorScheme={getStatusColor(
                                          meal.status,
                                        )}
                                        variant="subtle"
                                        px={3}
                                        py={1}
                                        borderRadius="full"
                                        fontSize="sm"
                                      >
                                        {meal.status}
                                      </Badge>
                                      <Text
                                        fontWeight="bold"
                                        color="medical.700"
                                        fontSize="lg"
                                      >
                                        {meal.meal_type}
                                      </Text>
                                      <Text color="gray.600" fontSize="sm">
                                        {meal.scheduled_time}
                                      </Text>
                                      <Badge
                                        colorScheme="blue"
                                        variant="outline"
                                      >
                                        {meal.diet_name}
                                      </Badge>
                                    </HStack>

                                    <VStack align="start" spacing={2} mb={3}>
                                      <HStack>
                                        <Text fontWeight="medium">
                                          Patient:
                                        </Text>
                                        <Text>{meal.patient_name}</Text>
                                      </HStack>

                                      <HStack spacing={6} flexWrap="wrap">
                                        <VStack align="start" spacing={0}>
                                          <Text
                                            fontSize="sm"
                                            color="gray.600"
                                            fontWeight="medium"
                                          >
                                            Location:
                                          </Text>
                                          <Text fontSize="sm">
                                            {meal.location}
                                          </Text>
                                        </VStack>

                                        <VStack align="start" spacing={0}>
                                          <Text
                                            fontSize="sm"
                                            color="gray.600"
                                            fontWeight="medium"
                                          >
                                            Bed:
                                          </Text>
                                          <Text fontSize="sm">
                                            {meal.bed_number}
                                          </Text>
                                        </VStack>

                                        <VStack align="start" spacing={0}>
                                          {meal.room_name && (
                                            <>
                                              <Text
                                                fontSize="sm"
                                                color="gray.600"
                                                fontWeight="medium"
                                              >
                                                Room:
                                              </Text>
                                              <Text fontSize="sm">
                                                {meal.room_name}
                                              </Text>{" "}
                                            </>
                                          )}
                                        </VStack>
                                      </HStack>
                                    </VStack>

                                    {meal.status !== "Delivered" && (
                                      <VStack align="start" spacing={1}>
                                        <HStack>
                                          <Text fontSize="sm" color="gray.600">
                                            Items prepared:
                                          </Text>
                                          <Text
                                            fontSize="sm"
                                            fontWeight="medium"
                                          >
                                            {meal.prepared_items}/
                                            {meal.total_items}
                                          </Text>
                                        </HStack>
                                        <Progress
                                          value={getProgressPercentage(
                                            meal.prepared_items,
                                            meal.total_items,
                                          )}
                                          colorScheme="green"
                                          size="sm"
                                          w="full"
                                          borderRadius="full"
                                        />
                                      </VStack>
                                    )}
                                  </Box>

                                  {meal.status === "Prepared" && (
                                    <Button
                                      colorScheme="green"
                                      leftIcon={<CheckIcon />}
                                      isDisabled={
                                        meal.status !== "Prepared" || updating
                                      }
                                      onClick={() => markMealAsDeliverd(meal)}
                                      size="sm"
                                      minW="140px"
                                    >
                                      Mark Deliverd
                                    </Button>
                                  )}
                                  {/* <Badge
                                    colorScheme={
                                      meal.status === "Prepared"
                                        ? "green"
                                        : "orange"
                                    }
                                    variant="subtle"
                                    fontSize="xs"
                                  >
                                    {meal.status === "Prepared"
                                      ? "Prepared"
                                      : "Pending"}
                                  </Badge> */}
                                </Grid>

                                {/* Expandable Meal Items */}
                                {meal.status !== "Delivered" && (
                                  <Box>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() =>
                                        toggleMealExpansion(
                                          meal.meal_schedule_id,
                                        )
                                      }
                                      rightIcon={
                                        expandedMeals[meal.meal_schedule_id] ? (
                                          <ChevronUpIcon />
                                        ) : (
                                          <ChevronDownIcon />
                                        )
                                      }
                                    >
                                      {expandedMeals[meal.meal_schedule_id]
                                        ? "Hide Items"
                                        : `Show Meal Items (${meal.meal_items.length})`}
                                    </Button>

                                    {expandedMeals[meal.meal_schedule_id] && (
                                      <Box
                                        mt={3}
                                        p={3}
                                        bg="gray.50"
                                        borderRadius="md"
                                      >
                                        <Text fontWeight="medium" mb={3}>
                                          Meal Items for Delivery:
                                        </Text>
                                        <SimpleGrid
                                          columns={{ base: 1, md: 2, lg: 3 }}
                                          spacing={3}
                                        >
                                          {meal.meal_items.map((item) => (
                                            <HStack
                                              key={item.id}
                                              bg="white"
                                              p={2}
                                              borderRadius="md"
                                              border="1px"
                                              borderColor="gray.200"
                                              justify="space-between"
                                            >
                                              <VStack align="start" spacing={0}>
                                                <Text
                                                  fontSize="sm"
                                                  fontWeight="medium"
                                                >
                                                  {item.item_name}
                                                </Text>
                                                <Text
                                                  fontSize="xs"
                                                  color="gray.600"
                                                >
                                                  {item.quantity} {item.unit}
                                                </Text>
                                              </VStack>
                                              <Badge
                                                colorScheme={
                                                  item.status === "Prepared"
                                                    ? "green"
                                                    : "orange"
                                                }
                                                variant="subtle"
                                                fontSize="xs"
                                              >
                                                {item.status}
                                              </Badge>
                                            </HStack>
                                          ))}
                                        </SimpleGrid>

                                        {/* Optional: Add mark all items as prepared button */}
                                        {/* {meal.meal_items.some(
                                        (item) => item.status === "Pending"
                                      ) && (
                                        <Button
                                          size="sm"
                                          colorScheme="blue"
                                          variant="outline"
                                          mt={3}
                                          leftIcon={<CheckIcon />}
                                          onClick={() =>
                                            markMealAsPrepared(
                                              meal.meal_schedule_id
                                            )
                                          }
                                        >
                                          Mark All Items as Prepared
                                        </Button>
                                      )} */}
                                      </Box>
                                    )}
                                  </Box>
                                )}
                              </VStack>
                            </CardBody>
                          </Card>
                        ))}

                        {dashboardData.mealSchedule.length === 0 && (
                          <Alert status="info" borderRadius="md">
                            <AlertIcon />
                            No meals scheduled for{" "}
                            {new Date(selectedDate).toLocaleDateString()}
                          </Alert>
                        )}
                      </VStack>
                    </TabPanel>
                  </TabPanels>
                </Tabs>
              </CardHeader>
            </Card>
          </>
        )}
      </VStack>
    </Box>
  );
};

export default KitchenDashboard;
