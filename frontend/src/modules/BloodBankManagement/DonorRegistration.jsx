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
  RadioGroup,
  Radio,
  Textarea,
  Button,
  Grid,
  GridItem,
  useToast,
  Alert,
  AlertIcon,
  Tabs,
  Tab,
  TabList,
  TabPanels,
  TabPanel,
} from "@chakra-ui/react";
import calculateAge from "../../utils/helpers/calculateAge";
import { bloodManagementMasterAPI } from "../../utils/api";
import OverlaySpinner from "../../components/ui/OverlaySpinner/OverlaySpinner";
import { useAuth } from "../../context/AuthContext";

const DonorRegistration = () => {
  const {user} = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    hospital_id: user?.hospital_id || null,
    full_name: "",
    gender: "",
    date_of_birth: "",
    age: "",
    blood_group: "",

    mobile_number: "",
    email: "",
    address: "",
    city: "",
    state: "",
    pincode: "",

    id_proof_type: "",
    id_proof_number: "",

    donor_type: "",
    last_donation_date: "",
    notes: "",
  });

  const toast = useToast();

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    // Validate required fields
    if (
      !formData.full_name ||
      !formData.mobile_number ||
      !formData.donor_type
    ) {
      toast({
        title: "Missing required fields",
        description: "Please fill in all required fields",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    // Handle form submission here
    // console.log("Form submitted:", formData);

    try {
      const response = await bloodManagementMasterAPI.createDonor(formData);
    //   console.log(response.data);

      toast({
        title: "Registration Successful",
        description: `${
          response.data.message
            ? `${response.data.message}`
            : "Donor registration completed successfully"
        }`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      resetForm();
    } catch (error) {
      console.error(error);
      toast({
        title: "Registration Successful",
        description: `${error.response.data.message}`,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDateOfBirthChange = (e) => {
    const dob = e.target.value;
    setFormData((prev) => ({
      ...prev,
      date_of_birth: dob,
      age: calculateAge(dob),
    }));
  };

  const resetForm = () => {
    setFormData({
      hospital_id: user?.hospital_id || null,
      full_name: "",
      gender: "",
      date_of_birth: "",
      age: "",
      blood_group: "",
      mobile_number: "",
      email: "",
      address: "",
      city: "",
      state: "",
      pincode: "",
      id_proof_type: "",
      id_proof_number: "",
      donor_type: "",
      last_donation_date: "",
      notes: "",
    });
  };

  if (loading) return <OverlaySpinner />;

  return (
    <Container maxW="8xl" py={8}>
      <Box bg="white" p={8} borderRadius="lg" boxShadow="md">
        <Heading as="h1" size="xl" mb={6} textAlign="left">
          Donor Registration
        </Heading>

        <form onSubmit={handleSubmit}>
          <Tabs isFitted>
            <TabList>
              <Tab>Personal Information</Tab>
              <Tab>Contact Information</Tab>
              <Tab>Identification</Tab>
              <Tab>Donation Information</Tab>
              <Tab>Additional Information</Tab>
            </TabList>

            <TabPanels>
              {/* Personal Information Section */}
              <TabPanel>
                <Box>
                  <Heading as="h2" size="md" mb={4} color="gray.700">
                    Personal Information
                  </Heading>
                  <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                    <GridItem colSpan={2}>
                      <FormControl isRequired>
                        <FormLabel>Full Name</FormLabel>
                        <Input
                          name="full_name"
                          value={formData.full_name}
                          onChange={handleInputChange}
                          placeholder="Enter full name"
                          bg="white"
                          border="2px solid"
                          borderColor="gray.200"
                          _focus={{
                            borderColor: "medical.500",
                            boxShadow:
                              "0 0 0 1px var(--chakra-colors-medical-500)",
                          }}
                        />
                      </FormControl>
                    </GridItem>

                    <FormControl>
                      <FormLabel>Gender</FormLabel>
                      <Select
                        name="gender"
                        value={formData.gender}
                        onChange={handleInputChange}
                        placeholder="Select gender"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </Select>
                    </FormControl>

                    <FormControl>
                      <FormLabel>Date of Birth</FormLabel>
                      <Input
                        name="date_of_birth"
                        type="date"
                        value={formData.date_of_birth}
                        onChange={handleDateOfBirthChange}
                        bg="white"
                        border="2px solid"
                        borderColor="gray.200"
                        _focus={{
                          borderColor: "medical.500",
                          boxShadow:
                            "0 0 0 1px var(--chakra-colors-medical-500)",
                        }}
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel>Age</FormLabel>
                      <Input
                        name="age"
                        type="number"
                        value={formData.age}
                        placeholder="Age"
                        bg="white"
                        border="2px solid"
                        borderColor="gray.200"
                        readOnly
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel>Blood Group</FormLabel>
                      <Select
                        name="blood_group"
                        value={formData.blood_group}
                        onChange={handleInputChange}
                        placeholder="Select blood group"
                      >
                        <option value="A+">A+</option>
                        <option value="A-">A-</option>
                        <option value="B+">B+</option>
                        <option value="B-">B-</option>
                        <option value="AB+">AB+</option>
                        <option value="AB-">AB-</option>
                        <option value="O+">O+</option>
                        <option value="O-">O-</option>
                      </Select>
                    </FormControl>
                  </Grid>
                </Box>
              </TabPanel>

              {/* Contact Information Section */}
              <TabPanel>
                <Box>
                  <Heading as="h2" size="md" mb={4} color="gray.700">
                    Contact Information
                  </Heading>
                  <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                    <GridItem colSpan={1}>
                      <FormControl isRequired>
                        <FormLabel>Mobile Number</FormLabel>
                        <Input
                          name="mobile_number"
                          value={formData.mobile_number}
                          onChange={handleInputChange}
                          placeholder="Enter mobile number"
                          bg="white"
                          border="2px solid"
                          borderColor="gray.200"
                          _focus={{
                            borderColor: "medical.500",
                            boxShadow:
                              "0 0 0 1px var(--chakra-colors-medical-500)",
                          }}
                        />
                      </FormControl>
                    </GridItem>

                    <GridItem colSpan={1}>
                      <FormControl>
                        <FormLabel>Email</FormLabel>
                        <Input
                          name="email"
                          type="email"
                          value={formData.email}
                          onChange={handleInputChange}
                          placeholder="Enter email address"
                          bg="white"
                          border="2px solid"
                          borderColor="gray.200"
                          _focus={{
                            borderColor: "medical.500",
                            boxShadow:
                              "0 0 0 1px var(--chakra-colors-medical-500)",
                          }}
                        />
                      </FormControl>
                    </GridItem>

                    <GridItem colSpan={2}>
                      <FormControl>
                        <FormLabel>Address</FormLabel>
                        <Textarea
                          name="address"
                          value={formData.address}
                          onChange={handleInputChange}
                          placeholder="Enter complete address"
                          bg="white"
                          border="2px solid"
                          borderColor="gray.200"
                          _focus={{
                            borderColor: "medical.500",
                            boxShadow:
                              "0 0 0 1px var(--chakra-colors-medical-500)",
                          }}
                        />
                      </FormControl>
                    </GridItem>

                    <FormControl>
                      <FormLabel>City</FormLabel>
                      <Input
                        name="city"
                        value={formData.city}
                        onChange={handleInputChange}
                        placeholder="Enter city"
                        bg="white"
                        border="2px solid"
                        borderColor="gray.200"
                        _focus={{
                          borderColor: "medical.500",
                          boxShadow:
                            "0 0 0 1px var(--chakra-colors-medical-500)",
                        }}
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel>State</FormLabel>
                      <Input
                        name="state"
                        value={formData.state}
                        onChange={handleInputChange}
                        placeholder="Enter state"
                        bg="white"
                        border="2px solid"
                        borderColor="gray.200"
                        _focus={{
                          borderColor: "medical.500",
                          boxShadow:
                            "0 0 0 1px var(--chakra-colors-medical-500)",
                        }}
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel>Pincode</FormLabel>
                      <Input
                        name="pincode"
                        value={formData.pincode}
                        onChange={handleInputChange}
                        placeholder="Enter pincode"
                        bg="white"
                        border="2px solid"
                        borderColor="gray.200"
                        _focus={{
                          borderColor: "medical.500",
                          boxShadow:
                            "0 0 0 1px var(--chakra-colors-medical-500)",
                        }}
                      />
                    </FormControl>
                  </Grid>
                </Box>
              </TabPanel>

              {/* Identification Section */}
              <TabPanel>
                <Box>
                  <Heading as="h2" size="md" mb={4} color="gray.700">
                    Identification
                  </Heading>
                  <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                    <FormControl>
                      <FormLabel>ID Proof Type</FormLabel>
                      <Select
                        name="id_proof_type"
                        value={formData.id_proof_type}
                        onChange={handleInputChange}
                        placeholder="Select ID proof type"
                      >
                        <option value="Aadhar">Aadhar Card</option>
                        <option value="Passport">Passport</option>
                        <option value="Driving License">Driving License</option>
                        <option value="Voter ID">Voter ID</option>
                        <option value="PAN">PAN Card</option>
                      </Select>
                    </FormControl>

                    <FormControl>
                      <FormLabel>ID Proof Number</FormLabel>
                      <Input
                        name="id_proof_number"
                        value={formData.id_proof_number}
                        onChange={handleInputChange}
                        placeholder="Enter ID proof number"
                        bg="white"
                        border="2px solid"
                        borderColor="gray.200"
                        _focus={{
                          borderColor: "medical.500",
                          boxShadow:
                            "0 0 0 1px var(--chakra-colors-medical-500)",
                        }}
                      />
                    </FormControl>
                  </Grid>
                </Box>
              </TabPanel>

              {/* Donation Information Section */}
              <TabPanel>
                <Box>
                  <Heading as="h2" size="md" mb={4} color="gray.700">
                    Donation Information
                  </Heading>
                  <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                    <GridItem colSpan={2}>
                      <FormControl isRequired>
                        <FormLabel>Donor Type *</FormLabel>
                        <RadioGroup
                          name="donor_type"
                          value={formData.donor_type}
                          onChange={(value) =>
                            setFormData((prev) => ({
                              ...prev,
                              donor_type: value,
                            }))
                          }
                        >
                          <HStack spacing={4}>
                            <Radio value="Voluntary">Voluntary</Radio>
                            <Radio value="Replacement">Replacement</Radio>
                            <Radio value="Relative">Relative</Radio>
                          </HStack>
                        </RadioGroup>
                      </FormControl>
                    </GridItem>

                    <FormControl>
                      <FormLabel>Last Donation Date</FormLabel>
                      <Input
                        name="last_donation_date"
                        type="date"
                        value={formData.last_donation_date}
                        onChange={handleInputChange}
                        bg="white"
                        border="2px solid"
                        borderColor="gray.200"
                        _focus={{
                          borderColor: "medical.500",
                          boxShadow:
                            "0 0 0 1px var(--chakra-colors-medical-500)",
                        }}
                      />
                    </FormControl>
                  </Grid>
                </Box>
              </TabPanel>

              {/* Additional Information */}
              <TabPanel>
                <Box>
                  <FormControl>
                    <FormLabel>Notes</FormLabel>
                    <Textarea
                      name="notes"
                      value={formData.notes}
                      onChange={handleInputChange}
                      placeholder="Any additional notes or information..."
                      rows={4}
                    />
                  </FormControl>
                </Box>

                {/* Submit Button */}
                <HStack justify="end" pt={4}>
                  <Button type="submit" colorScheme="red" size="md" px={8}>
                    Register Donor
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    px={8}
                    onClick={resetForm}
                  >
                    Clear Form
                  </Button>
                </HStack>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </form>
      </Box>
    </Container>
  );
};

export default DonorRegistration;
