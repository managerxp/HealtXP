import React, { useState } from "react";
import {
  ChakraProvider,
  Box,
  Container,
  Heading,
  Stepper,
  Step,
  StepIndicator,
  StepStatus,
  StepIcon,
  StepNumber,
  StepTitle,
  StepDescription,
  StepSeparator,
  useSteps,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  FormControl,
  FormLabel,
  Input,
  Select,
  Button,
  VStack,
  HStack,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  IconButton,
  Text,
  Divider,
  Flex,
  Spacer,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  useToast,
  Grid,
  GridItem,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
} from "@chakra-ui/react";
import { AddIcon, DeleteIcon, CheckIcon } from "@chakra-ui/icons";
import { useEffect } from "react";
import axios from "axios";
import { useAuth } from "../../context/AuthContext";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";

function BloodBillingPage() {
  const toast = useToast();
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;

  // Stepper state
  const steps = [
    { title: "Register", description: "Outsider Customer" },
    { title: "Select", description: "Blood Inventory" },
    { title: "Payment", description: "Bill Creation" },
    { title: "Issue", description: "Release Blood" },
  ];

  const { activeStep, setActiveStep } = useSteps({
    index: 0,
    count: steps.length,
  });

  // Form states
  const [customer, setCustomer] = useState({
    name: "",
    phone: "",
    address: "",
    age: "",
    gender: "",
  });

  const [priceMaster, setPriceMaster] = useState({});
  const [selectedComponentType, setSelectedComponentType] = useState("");
  const [availableInventory, setAvailableInventory] = useState([]);
  const [cartItems, setCartItems] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [billGenerated, setBillGenerated] = useState(false);
  const [issued, setIssued] = useState(false);
  const [loading, setLoading] = useState(false);
  const [billingInfo, setBillingInfo] = useState({});

  const getAllInventoryAndComponentPrices = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/blood-billing/inventory-prices`, {
          params: {hospital_id}
        }
      );
      // console.log(response.data);

      setAvailableInventory(response.data.inventory);
      setPriceMaster(response.data.priceMaster);
    } catch (error) {
      console.error("Error fetching inventory and prices:", error);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    getAllInventoryAndComponentPrices();
  }, []);

  // Filter inventory based on selected component type
  const filteredInventory = selectedComponentType
    ? availableInventory.filter(
        (item) =>
          item.component_type === selectedComponentType &&
          item.status === "Available",
      )
    : [];

  const handleCustomerChange = (e) => {
    const { name, value } = e.target;
    setCustomer({ ...customer, [name]: value });
  };

  const handleRegisterCustomer = () => {
    // Basic validation
    if (
      !customer.name.trim().length ||
      customer.phone.length < 10 ||
      customer.phone.length > 10
    ) {
      toast({
        title: "Missing information",
        description: "Please fill in name and phone number (minimum 10 digits)",
        status: "error",
        duration: 3000,
      });
      return;
    }

    // console.log("Customer Registered:", customer);
    toast({
      title: "Customer registered",
      description: "Proceed to inventory selection",
      status: "success",
      duration: 3000,
    });
    setActiveStep(1);
  };

  const handleAddToCart = (inventoryItem) => {
    // Get price from mock price master
    const price = priceMaster[inventoryItem.component_type] || 0;

    const cartItem = {
      ...inventoryItem,
      cartId: Date.now() + Math.random(),
      selectedPrice: price,
    };

    setCartItems([...cartItems, cartItem]);

    // Remove from available inventory (simulate selection)
    setAvailableInventory(
      availableInventory.filter(
        (item) => item.inventory_id !== inventoryItem.inventory_id,
      ),
    );

    toast({
      title: "Added to cart",
      description: `${inventoryItem.component_type} - ${inventoryItem.blood_group}`,
      status: "success",
      duration: 2000,
    });
  };

  const handleRemoveFromCart = (cartId, inventoryItem) => {
    // Remove from cart
    setCartItems(cartItems.filter((item) => item.cartId !== cartId));

    // Add back to available inventory (simulate)
    setAvailableInventory([...availableInventory, inventoryItem]);
  };

  const calculateTotal = () => {
    return cartItems.reduce((sum, item) => sum + item.selectedPrice, 0);
  };

  const handleProceedToPayment = () => {
    if (cartItems.length === 0) {
      toast({
        title: "Cart empty",
        description: "Please select at least one blood component",
        status: "warning",
        duration: 3000,
      });
      return;
    }

    // console.log("Proceeding to payment with items:", cartItems);
    setActiveStep(2);
  };

  const handleGenerateBill = () => {
    if (!paymentMethod) {
      toast({
        title: "Select payment method",
        description: "Please choose a payment method",
        status: "warning",
        duration: 3000,
      });
      return;
    }

    const billData = {
      hospital_id: hospital_id,
      billNo: "BILL-" + Date.now(),
      customer: customer,
      items: cartItems,
      total: calculateTotal(),
      paymentMethod: paymentMethod,
      date: new Date().toLocaleString(),
      issued_by_staff_id: user?.id || 1,
    };

    // console.log("Bill Created:", billData);
    setBillingInfo(billData);
    setBillGenerated(true);

    toast({
      title: "Bill generated",
      description: `Bill No: ${billData.billNo}`,
      status: "success",
      duration: 3000,
    });
  };

  const handleIssueBlood = async () => {
    setLoading(true);

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/blood-billing/issue-blood`,
        billingInfo,
      );
      // console.log("Blood issued response:", response.data);
      setIssued(true);
      setActiveStep(3);
    } catch (error) {
      console.error("Error issuing blood:", error);
      toast({
        title: "Error issuing blood",
        description: "Failed to issue blood",
        status: "error",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleNewTransaction = () => {
    // Reset all states
    setCustomer({ name: "", phone: "", address: "", age: "", gender: "" });
    setSelectedComponentType("");
    setCartItems([]);
    setPaymentMethod("");
    setBillGenerated(false);
    setIssued(false);
    setActiveStep(0);
    getAllInventoryAndComponentPrices();
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Box p={2} bg="gray.50" minH="100vh">
      <Container maxW="container.xl">
        <VStack spacing={6} align="stretch">
          {/* Header */}
          <Flex align="center">
            <Heading size="xl" color="gray.600">
              Blood Billing
            </Heading>
            <Spacer />
            <Button
              onClick={handleNewTransaction}
              colorScheme="blue"
              variant="outline"
            >
              New Transaction
            </Button>
          </Flex>

          {/* Stepper */}
          <Stepper index={activeStep} colorScheme="blue" size="lg" mb={8}>
            {steps.map((step, index) => (
              <Step key={index}>
                <StepIndicator>
                  <StepStatus
                    complete={<StepIcon />}
                    incomplete={<StepNumber />}
                    active={<StepNumber />}
                  />
                </StepIndicator>
                <Box flexShrink={0}>
                  <StepTitle>{step.title}</StepTitle>
                  <StepDescription>{step.description}</StepDescription>
                </Box>
                <StepSeparator />
              </Step>
            ))}
          </Stepper>

          {/* Step 1: Register Customer */}
          {activeStep === 0 && (
            <Card>
              <CardHeader>
                <Heading size="md">Register Outsider Customer</Heading>
              </CardHeader>
              <CardBody>
                <VStack spacing={4}>
                  <Grid templateColumns="repeat(2, 1fr)" gap={4} width="100%">
                    <GridItem>
                      <FormControl isRequired>
                        <FormLabel>Full Name</FormLabel>
                        <Input
                          name="name"
                          value={customer.name}
                          onChange={handleCustomerChange}
                          placeholder="Enter full name"
                        />
                      </FormControl>
                    </GridItem>
                    <GridItem>
                      <FormControl isRequired>
                        <FormLabel>Phone Number</FormLabel>
                        <Input
                          name="phone"
                          value={customer.phone}
                          onChange={handleCustomerChange}
                          placeholder="Enter mobile number"
                        />
                      </FormControl>
                    </GridItem>
                    <GridItem>
                      <FormControl>
                        <FormLabel>Age</FormLabel>
                        <Input
                          name="age"
                          value={customer.age}
                          onChange={handleCustomerChange}
                          placeholder="Age"
                          type="number"
                        />
                      </FormControl>
                    </GridItem>
                    <GridItem>
                      <FormControl>
                        <FormLabel>Gender</FormLabel>
                        <Select
                          name="gender"
                          value={customer.gender}
                          onChange={handleCustomerChange}
                          placeholder="Select gender"
                        >
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                          <option value="other">Other</option>
                        </Select>
                      </FormControl>
                    </GridItem>
                  </Grid>
                  <FormControl>
                    <FormLabel>Address</FormLabel>
                    <Input
                      name="address"
                      value={customer.address}
                      onChange={handleCustomerChange}
                      placeholder="Enter address"
                    />
                  </FormControl>
                </VStack>
              </CardBody>
              <CardFooter>
                <Button
                  colorScheme="red"
                  onClick={handleRegisterCustomer}
                  width="full"
                >
                  Register & Continue
                </Button>
              </CardFooter>
            </Card>
          )}

          {/* Step 2: Select Inventory */}
          {activeStep === 1 && (
            <Grid templateColumns={{ base: "1fr", md: "2fr 1fr" }} gap={6}>
              {/* Left side - Inventory Selection */}
              <Card>
                <CardHeader>
                  <Heading size="md">Select Blood Inventory</Heading>
                </CardHeader>
                <CardBody>
                  <VStack spacing={4} align="stretch">
                    <FormControl>
                      <FormLabel>Filter by Component Type</FormLabel>
                      <Select
                        placeholder="Select component type"
                        value={selectedComponentType}
                        onChange={(e) =>
                          setSelectedComponentType(e.target.value)
                        }
                      >
                        <option value="PRBC">PRBC</option>
                        <option value="PLASMA">PLASMA</option>
                        <option value="PLATELETS">PLATELETS</option>
                        <option value="WHOLE">WHOLE</option>
                        <option value="CRYO">Cryoprecipitate</option>
                      </Select>
                    </FormControl>

                    {selectedComponentType && (
                      <Box>
                        <Text fontWeight="bold" mb={2}>
                          Available Units:
                        </Text>
                        {filteredInventory.length > 0 ? (
                          <VStack spacing={2} align="stretch">
                            {filteredInventory.map((item) => (
                              <HStack
                                key={item.inventory_id}
                                p={3}
                                borderWidth={1}
                                borderRadius="md"
                                justify="space-between"
                              >
                                <Box>
                                  <Text fontWeight="medium">
                                    {item.component_type} - {item.blood_group}
                                  </Text>
                                  <Text fontSize="sm" color="gray.600">
                                    Vol: {item.volume_ml}ml | Exp:{" "}
                                    {item.expiry_date}
                                  </Text>
                                </Box>
                                <Button
                                  size="sm"
                                  colorScheme="green"
                                  leftIcon={<AddIcon />}
                                  onClick={() => handleAddToCart(item)}
                                >
                                  Add
                                </Button>
                              </HStack>
                            ))}
                          </VStack>
                        ) : (
                          <Alert status="info">
                            <AlertIcon />
                            No available units for this component type
                          </Alert>
                        )}
                      </Box>
                    )}
                  </VStack>
                </CardBody>
              </Card>

              {/* Right side - Cart */}
              <Card>
                <CardHeader>
                  <Heading size="md">Selected Components</Heading>
                </CardHeader>
                <CardBody>
                  {cartItems.length > 0 ? (
                    <VStack spacing={3} align="stretch">
                      {cartItems.map((item) => (
                        <Box
                          key={item.cartId}
                          p={2}
                          borderWidth={1}
                          borderRadius="md"
                        >
                          <Flex justify="space-between" align="center">
                            <Box>
                              <Text fontWeight="bold">
                                {item.component_type}
                              </Text>
                              <Text fontSize="sm">
                                Blood Group: {item.blood_group}
                              </Text>
                              <Text fontSize="sm" color="blue.600">
                                Price: {item.selectedPrice.toFixed(2)}
                              </Text>
                            </Box>
                            <IconButton
                              icon={<DeleteIcon />}
                              size="sm"
                              colorScheme="red"
                              variant="ghost"
                              onClick={() =>
                                handleRemoveFromCart(item.cartId, item)
                              }
                            />
                          </Flex>
                        </Box>
                      ))}

                      <Divider />

                      <HStack justify="space-between">
                        <Text fontWeight="bold">Total:</Text>
                        <Text fontWeight="bold" fontSize="xl" color="red.600">
                          {calculateTotal().toFixed(2)}
                        </Text>
                      </HStack>
                    </VStack>
                  ) : (
                    <Alert status="warning">
                      <AlertIcon />
                      No components selected
                    </Alert>
                  )}
                </CardBody>
                <CardFooter>
                  <Button
                    colorScheme="red"
                    onClick={handleProceedToPayment}
                    width="full"
                    isDisabled={cartItems.length === 0}
                  >
                    Proceed to Payment
                  </Button>
                </CardFooter>
              </Card>
            </Grid>
          )}

          {/* Step 3: Payment + Bill Creation */}
          {activeStep === 2 && (
            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={6}>
              <Card>
                <CardHeader>
                  <Heading size="md">Payment Details</Heading>
                </CardHeader>
                <CardBody>
                  <VStack spacing={4}>
                    <FormControl isRequired>
                      <FormLabel>Payment Method</FormLabel>
                      <Select
                        placeholder="Select payment method"
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      >
                        <option value="cash">Cash</option>
                        <option value="card">Credit/Debit Card</option>
                        <option value="upi">UPI</option>
                        <option value="insurance">Insurance</option>
                      </Select>
                    </FormControl>

                    <Stat>
                      <StatLabel>Total Amount</StatLabel>
                      <StatNumber>{calculateTotal().toFixed(2)}</StatNumber>
                      <StatHelpText>Including all taxes</StatHelpText>
                    </Stat>

                    <Button
                      colorScheme="green"
                      onClick={handleGenerateBill}
                      width="full"
                      isDisabled={billGenerated}
                    >
                      {billGenerated ? "Bill Generated" : "Generate Bill"}
                    </Button>
                  </VStack>
                </CardBody>
              </Card>

              <Card>
                <CardHeader>
                  <Heading size="md">Bill Summary</Heading>
                </CardHeader>
                <CardBody>
                  {billGenerated ? (
                    <VStack align="stretch" spacing={3}>
                      <Alert status="success">
                        <AlertIcon />
                        <Box>
                          <AlertTitle>Bill Generated Successfully</AlertTitle>
                          <AlertDescription>
                            Bill No: BILL-{Date.now()}
                          </AlertDescription>
                        </Box>
                      </Alert>

                      <Text fontWeight="bold">Customer: {customer.name}</Text>
                      <Text>Phone: {customer.phone}</Text>

                      <Divider />

                      {cartItems.map((item, idx) => (
                        <HStack key={idx} justify="space-between">
                          <Text>
                            {item.component_type} ({item.blood_group})
                          </Text>
                          <Text>${item.selectedPrice.toFixed(2)}</Text>
                        </HStack>
                      ))}

                      <Divider />

                      <HStack justify="space-between" fontWeight="bold">
                        <Text>Total</Text>
                        <Text>${calculateTotal().toFixed(2)}</Text>
                      </HStack>

                      <Text fontSize="sm" color="gray.600">
                        Payment Method: {paymentMethod}
                      </Text>
                    </VStack>
                  ) : (
                    <Alert status="info">
                      <AlertIcon />
                      Generate bill to see summary
                    </Alert>
                  )}
                </CardBody>
                <CardFooter>
                  <Button
                    colorScheme="red"
                    onClick={handleIssueBlood}
                    width="full"
                    isDisabled={!billGenerated || issued}
                    leftIcon={<CheckIcon />}
                  >
                    {issued ? "Issued" : "Issue Blood"}
                  </Button>
                </CardFooter>
              </Card>
            </Grid>
          )}

          {/* Step 4: Issue Blood */}
          {activeStep === 3 && (
            <Card>
              <CardHeader>
                <Heading size="md">Blood Issued Successfully</Heading>
              </CardHeader>
              <CardBody>
                <VStack spacing={4}>
                  <Alert status="success" borderRadius="md">
                    <AlertIcon />
                    <Box>
                      <AlertTitle>Transaction Complete</AlertTitle>
                      <AlertDescription>
                        Blood has been issued to {customer.name}
                      </AlertDescription>
                    </Box>
                  </Alert>

                  <Box width="100%" p={4} borderWidth={1} borderRadius="md">
                    <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                      <GridItem>
                        <Text fontWeight="bold">Customer Name:</Text>
                        <Text>{customer.name}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontWeight="bold">Phone:</Text>
                        <Text>{customer.phone}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontWeight="bold">Total Units:</Text>
                        <Text>{cartItems.length}</Text>
                      </GridItem>
                      <GridItem>
                        <Text fontWeight="bold">Total Amount:</Text>
                        <Text>${calculateTotal().toFixed(2)}</Text>
                      </GridItem>
                    </Grid>

                    <Divider my={4} />

                    <Text fontWeight="bold" mb={2}>
                      Issued Components:
                    </Text>
                    {cartItems.map((item, idx) => (
                      <HStack key={idx} justify="space-between" fontSize="sm">
                        <Text>
                          {item.component_type} - {item.blood_group}
                        </Text>
                        <Badge colorScheme="green">Issued</Badge>
                      </HStack>
                    ))}
                  </Box>

                  <Button
                    onClick={handleNewTransaction}
                    colorScheme="blue"
                    width="full"
                  >
                    Start New Transaction
                  </Button>
                </VStack>
              </CardBody>
            </Card>
          )}
        </VStack>
      </Container>
    </Box>
  );
}

export default BloodBillingPage;
