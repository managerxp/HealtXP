import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Box,
  Heading,
  Card,
  CardBody,
  VStack,
  HStack,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Button,
  Text,
  Divider,
  useToast,
  Flex,
  SimpleGrid,
  Avatar,
  AvatarBadge,
  IconButton,
  Icon,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
} from "@chakra-ui/react";
import {
  FaUserPlus,
  FaArrowLeft,
  FaSave,
  FaCamera,
  FaUpload,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import {
  employeeAPI,
  masterDataAPI,
  specializationAPI,
} from "../../utils/api.js";
import { useEffect } from "react";
import { extractData } from "../../utils/extractData.js";
import { MultiSelect } from "chakra-multiselect";
import SpinnerComponent from "../../components/ui/Spinner/Spinner.jsx";

const AddEmployee = () => {
  const navigate = useNavigate();
  const { role } = useParams();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [roles, setRoles] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [specializations, setSpecializations] = useState([]);

  const [loadingRoles, setLoadingRoles] = useState(false);

  useEffect(() => {
    const getRoles = async () => {
      setLoadingRoles(true);
      try {
        const [rolesRes, designationRes, departmentsRes, specializationsRes] =
          await Promise.all([
            masterDataAPI.getAllRoles(),
            masterDataAPI.getAllDesignations(),
            masterDataAPI.getAllDepartments(),
            specializationAPI.getSpecializations(),
          ]);

        setRoles(extractData(rolesRes.data.roles, "role"));
        setDesignations(
          extractData(designationRes.data.designations, "designation")
        );
        setDepartments(
          extractData(departmentsRes.data.departments, "department")
        );
        setSpecializations(extractData(specializationsRes.data.data, "name"));
      } catch (error) {
        console.error(error);
      } finally {
        setLoadingRoles(false);
      }
    };
    getRoles();
  }, []);

  const [formData, setFormData] = useState({
    // Basic Information (matching backend fields)
    firstName: "",
    lastName: "",
    gender: "",
    dob: "",
    designation: "",
    specialization: "",
    experienceYears: "",
    qualification: "",
    department: "",
    role: [],

    // Address fields
    addressLine1: "",
    addressLine2: "",
    landmark: "",
    city: "",
    district: "",
    state: "",
    postalCode: "",
    country: "",
    addressType: "",

    // Contact fields
    phoneNumber: "",
    emergencyContactName: "",
    emergencyContactNo: "",
    emailId: "",
    guardianName: "",
    guardianContactNo: "",
    contactType: "",
    isActive: true,

    // Photo
    photoUrl: null,
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData((prev) => ({
        ...prev,
        photoUrl: file,
      }));

      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const triggerFileInput = () => {
    document.getElementById("photo-upload").click();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.firstName || !formData.lastName || !formData.role) {
      toast({
        title: "Validation Error",
        description: "First name, last name and role are required",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setLoading(true);

    try {
      // Create FormData object to handle file upload
      const submitData = new FormData();

      //adding multiple roles as comma seprated string
      const payload = {
        ...formData,
        role: formData.role.map((r) => r.value).join(","),
      };
      // console.log(payload);

      // Append all form fields (excluding the file)
      Object.keys(payload).forEach((key) => {
        if (
          key !== "photoUrl" &&
          payload[key] !== null &&
          payload[key] !== undefined &&
          payload[key] !== ""
        ) {
          submitData.append(key, payload[key]);
        }
      });

      // Append the photo file separately
      if (payload.photoUrl) {
        submitData.append("photo", payload.photoUrl);
      }

      // for (let [key, value] of submitData.entries()) {
      //     console.log(key, value);
      // }

      let response = await employeeAPI.createEmployee(submitData);
      // console.log(response);

      toast({
        title: "Success",
        description: `Employee added successfully`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      navigate("/employees");
    } catch (error) {
      console.error("Error creating Employee:", error);
      toast({
        title: "Error",
        description: "Failed to add employee. Please try again.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (e) => {
    const { value } = e.target;
    setFormData((prev) => ({
      ...prev,
      dob: value,
    }));
  };

  const resetForm = () => {
    setFormData({
      // Basic Information (matching backend fields)
      firstName: "",
      lastName: "",
      gender: "",
      dob: "",
      designation: "",
      specialization: "",
      experienceYears: "",
      qualification: "",
      department: "",
      role: [],

      // Address fields
      addressLine1: "",
      addressLine2: "",
      landmark: "",
      city: "",
      district: "",
      state: "",
      postalCode: "",
      country: "",
      addressType: "",

      // Contact fields
      phoneNumber: "",
      emergencyContactName: "",
      emergencyContactNo: "",
      emailId: "",
      guardianName: "",
      guardianContactNo: "",
      contactType: "",
      isActive: true,

      // Photo
      photoUrl: null,
    });
    setPhotoPreview(null);
  };

  const countries = [
    "India",
    "United States",
    "United Kingdom",
    "Canada",
    "Australia",
    "Germany",
    "France",
    "Other",
  ];

  const Qualifications = [
    "MBBS",
    "MD (Doctor of Medicine)",
    "MS (Master of Surgery)",
    "DM (Doctorate of Medicine)",
    "MCh (Master of Chirurgiae)",
    "BDS (Bachelor of Dental Surgery)",
    "MDS (Master of Dental Surgery)",
    "BHMS (Bachelor of Homeopathic Medicine & Surgery)",
    "BAMS (Bachelor of Ayurvedic Medicine & Surgery)",
    "BUMS (Bachelor of Unani Medicine & Surgery)",
    "BNYS (Bachelor of Naturopathy & Yogic Sciences)",
    "DNB (Diplomate of National Board)",
    "PhD (Medical Sciences)",
    "Fellowship in Cardiology",
    "Fellowship in Oncology",
    "Fellowship in Orthopedics",
  ];

  // const maritalStatuses = ['Single', 'Married', 'Divorced', 'Widowed', 'Separated'];
  const addressTypes = ["Home", "Work", "Other"];
  const contactTypes = ["Primary", "Secondary", "Emergency"];

  if (loadingRoles) {
    return <SpinnerComponent text="Loading..." />;
  }

  return (
    <Box maxW="container.xl" mx="auto" p={4}>
      {/* Header */}
      <Flex justify="space-between" align="center" mb={6}>
        <Box>
          <HStack spacing={3} mb={2}>
            <Icon as={FaUserPlus} boxSize={6} color="medical.600" />
            <Heading size="lg" color="gray.800">
              Add New {role === "doctor" ? "Doctor" : "Employee"}
            </Heading>
          </HStack>
          <Text color="gray.600">
            Enter comprehensive {role === "doctor" ? "doctor" : "staff"}{" "}
            information to create a new record
          </Text>
        </Box>
        <Button
          as={Link}
          to={`${role === "doctor" ? "/doctors" : "/employees"}`}
          leftIcon={<FaArrowLeft />}
          variant="outline"
        >
          Back to {`${role === "doctor" ? "Doctors" : "Employees"}`}
        </Button>
      </Flex>

      {/* Form */}
      <Card boxShadow="lg" borderRadius="xl">
        <CardBody p={8}>
          <form onSubmit={handleSubmit}>
            <VStack spacing={8} align="stretch">
              <Accordion defaultIndex={[0]} allowMultiple>
                {/* Basic */}
                <AccordionItem>
                  <h2>
                    <AccordionButton
                      _expanded={{ bg: "medical.600", color: "white" }}
                    >
                      <Box as="span" flex="1" textAlign="left">
                        Basic Information
                      </Box>
                      <AccordionIcon />
                    </AccordionButton>
                  </h2>
                  <AccordionPanel pb={4}>
                    {/* Basic Information */}
                    <Box>
                      <Heading size="md" color="gray.800" mb={4}>
                        Basic Information
                      </Heading>
                      <SimpleGrid
                        columns={{ base: 1, md: 2, lg: 3 }}
                        spacing={6}
                      >
                        {/* First Name */}
                        <FormControl isRequired>
                          <FormLabel color="gray.700" fontWeight="medium">
                            First Name
                          </FormLabel>
                          <Input
                            name="firstName"
                            value={formData.firstName}
                            onChange={handleInputChange}
                            placeholder="Enter first name"
                            size="lg"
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

                        {/* Last Name */}
                        <FormControl isRequired>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Last Name
                          </FormLabel>
                          <Input
                            name="lastName"
                            value={formData.lastName}
                            onChange={handleInputChange}
                            placeholder="Enter last name"
                            size="lg"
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

                        {/* multi select role */}
                        <FormControl isRequired>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Role
                          </FormLabel>
                          <Box
                            border="2px solid"
                            borderColor="gray.200"
                            borderRadius="md"
                            bg="white"
                            _focusWithin={{
                              borderColor: "medical.500",
                              boxShadow:
                                "0 0 0 1px var(--chakra-colors-medical-500)",
                            }}
                          >
                            <MultiSelect
                              name="role"
                              options={roles}
                              value={formData.role}
                              onChange={(selected) =>
                                setFormData({ ...formData, role: selected })
                              }
                              placeholder="Select Role"
                              size="lg"
                              sx={{
                                // Override the control styles
                                border: "none !important",
                                borderWidth: "0 !important",
                                // Target nested control element
                                "& > div:first-of-type": {
                                  border: "none !important",
                                  borderWidth: "0 !important",
                                },
                                // Focus states
                                "&:focus, &:focus-within": {
                                  border: "none !important",
                                  boxShadow: "none !important",
                                },
                              }}
                            />
                          </Box>
                        </FormControl>

                        {/* Gender */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Gender
                          </FormLabel>
                          <Select
                            name="gender"
                            value={formData.gender}
                            onChange={handleInputChange}
                            placeholder="Select gender"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: "medical.500",
                              boxShadow:
                                "0 0 0 1px var(--chakra-colors-medical-500)",
                            }}
                          >
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                            <option value="other">Other</option>
                            <option value="prefer_not_to_say">
                              Prefer not to say
                            </option>
                          </Select>
                        </FormControl>

                        {/* Date of Birth */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Date of Birth
                          </FormLabel>
                          <Input
                            type="date"
                            name="DateOfBirth"
                            value={formData.dob}
                            onChange={handleDateChange}
                            size="lg"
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

                        {/* Designation */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Designation
                          </FormLabel>
                          <Select
                            name="designation"
                            value={formData.designation}
                            onChange={handleInputChange}
                            placeholder="Select Designation"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: "medical.500",
                              boxShadow:
                                "0 0 0 1px var(--chakra-colors-medical-500)",
                            }}
                          >
                            {designations.map((group) => (
                              <option key={group} value={group}>
                                {group}
                              </option>
                            ))}
                          </Select>
                        </FormControl>

                        {/* Specialization */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Specialization
                          </FormLabel>
                          <Select
                            name="specialization"
                            value={formData.specialization}
                            onChange={handleInputChange}
                            placeholder="Select Specialization"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: "medical.500",
                              boxShadow:
                                "0 0 0 1px var(--chakra-colors-medical-500)",
                            }}
                          >
                            {specializations.map((group) => (
                              <option key={group} value={group}>
                                {group}
                              </option>
                            ))}
                          </Select>
                        </FormControl>

                        {/* Experience in Years */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Experience
                          </FormLabel>
                          <Select
                            name="experienceYears"
                            value={formData.experienceYears}
                            onChange={handleInputChange}
                            placeholder="Select Experience"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: "medical.500",
                              boxShadow:
                                "0 0 0 1px var(--chakra-colors-medical-500)",
                            }}
                          >
                            {[...Array(31)].map((_, i) => (
                              <option key={i} value={i}>
                                {i === 0
                                  ? "Fresher"
                                  : `${i} ${i === 1 ? "Year" : "Years"}`}
                              </option>
                            ))}
                          </Select>
                        </FormControl>

                        {/* Qualification */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Qualification
                          </FormLabel>
                          <Select
                            name="qualification"
                            value={formData.qualification}
                            onChange={handleInputChange}
                            placeholder="Select Qualification  "
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: "medical.500",
                              boxShadow:
                                "0 0 0 1px var(--chakra-colors-medical-500)",
                            }}
                          >
                            {Qualifications.map((group) => (
                              <option key={group} value={group}>
                                {group}
                              </option>
                            ))}
                          </Select>
                        </FormControl>

                        {/* Department */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Department
                          </FormLabel>
                          <Select
                            name="department"
                            value={formData.department}
                            onChange={handleInputChange}
                            placeholder="Select Department"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: "medical.500",
                              boxShadow:
                                "0 0 0 1px var(--chakra-colors-medical-500)",
                            }}
                          >
                            {departments.map((group) => (
                              <option key={group} value={group}>
                                {group}
                              </option>
                            ))}
                          </Select>
                        </FormControl>

                        {/* Profile Photo */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Photo
                          </FormLabel>
                          <Flex align="center">
                            <Avatar
                              size="xl"
                              src={photoPreview}
                              mr={4}
                              cursor="pointer"
                              onClick={triggerFileInput}
                            >
                              <AvatarBadge
                                as={IconButton}
                                size="sm"
                                rounded="full"
                                bottom="0"
                                right="0"
                                aria-label="Upload Photo"
                                icon={<FaCamera />}
                                onClick={triggerFileInput}
                              />
                            </Avatar>
                            <Box>
                              <Input
                                type="file"
                                accept="image/*"
                                onChange={handleFileChange}
                                display="none"
                                id="photo-upload"
                              />
                              <Button
                                as="label"
                                htmlFor="photo-upload"
                                leftIcon={<FaUpload />}
                                variant="outline"
                                cursor="pointer"
                              >
                                Upload Photo
                              </Button>
                              <Text fontSize="sm" color="gray.500" mt={2}>
                                JPG, PNG or GIF - Max 5MB
                              </Text>
                            </Box>
                          </Flex>
                        </FormControl>
                      </SimpleGrid>
                    </Box>
                  </AccordionPanel>
                </AccordionItem>

                <Divider />

                {/* contact */}
                <AccordionItem>
                  <h2>
                    <AccordionButton
                      _expanded={{ bg: "medical.600", color: "white" }}
                    >
                      <Box as="span" flex="1" textAlign="left">
                        Contact Information
                      </Box>
                      <AccordionIcon />
                    </AccordionButton>
                  </h2>
                  <AccordionPanel pb={4}>
                    {/* Contact Information */}
                    <Box>
                      <Heading size="md" color="gray.800" mb={4}>
                        Contact Information
                      </Heading>
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                        {/* Phone Number */}
                        <FormControl isRequired>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Phone Number
                          </FormLabel>
                          <Input
                            type="tel"
                            name="phoneNumber"
                            value={formData.phoneNumber}
                            onChange={handleInputChange}
                            placeholder="Enter phone number"
                            size="lg"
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

                        {/* email */}
                        <FormControl isRequired>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Email Address
                          </FormLabel>
                          <Input
                            type="email"
                            name="emailId"
                            value={formData.emailId}
                            onChange={handleInputChange}
                            placeholder="Enter email address"
                            size="lg"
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

                        {/* Emergency Contact Name */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Emergency Contact Name
                          </FormLabel>
                          <Input
                            name="emergencyContactName"
                            value={formData.emergencyContactName}
                            onChange={handleInputChange}
                            placeholder="Enter emergency contact name"
                            size="lg"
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

                        {/* Emergency Contact Phone */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Emergency Contact Phone
                          </FormLabel>
                          <Input
                            type="tel"
                            name="emergencyContactNo"
                            value={formData.emergencyContactNo}
                            onChange={handleInputChange}
                            placeholder="Enter emergency contact phone"
                            size="lg"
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

                        {/* guardianName */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Guardian Name
                          </FormLabel>
                          <Input
                            name="guardianName"
                            value={formData.guardianName}
                            onChange={handleInputChange}
                            placeholder="Enter guardian name"
                            size="lg"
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

                        {/* Guardian Contact No */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Guardian Contact No
                          </FormLabel>
                          <Input
                            type="tel"
                            name="guardianContactNo"
                            value={formData.guardianContactNo}
                            onChange={handleInputChange}
                            placeholder="Enter guardian contact number"
                            size="lg"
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

                        {/* Contact Type */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Contact Type
                          </FormLabel>
                          <Select
                            name="contactType"
                            value={formData.contactType}
                            onChange={handleInputChange}
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: "medical.500",
                              boxShadow:
                                "0 0 0 1px var(--chakra-colors-medical-500)",
                            }}
                          >
                            {contactTypes.map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </Select>
                        </FormControl>
                      </SimpleGrid>
                    </Box>
                  </AccordionPanel>
                </AccordionItem>

                <Divider />

                {/* Address and actions */}
                <AccordionItem>
                  <h2>
                    <AccordionButton
                      _expanded={{ bg: "medical.600", color: "white" }}
                    >
                      <Box as="span" flex="1" textAlign="left">
                        Address Information
                      </Box>
                      <AccordionIcon />
                    </AccordionButton>
                  </h2>
                  <AccordionPanel pb={4}>
                    {/* Address Information */}
                    <Box>
                      <Heading size="md" color="gray.800" mb={4}>
                        Address Information
                      </Heading>
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                        {/* addressLine1 */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Address Line 1
                          </FormLabel>
                          <Input
                            name="addressLine1"
                            value={formData.addressLine1}
                            onChange={handleInputChange}
                            placeholder="Enter address line 1"
                            size="lg"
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

                        {/* addressLine2 */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Address Line 2
                          </FormLabel>
                          <Input
                            name="addressLine2"
                            value={formData.addressLine2}
                            onChange={handleInputChange}
                            placeholder="Enter address line 2"
                            size="lg"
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

                        {/* landmark */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Landmark
                          </FormLabel>
                          <Input
                            name="landmark"
                            value={formData.landmark}
                            onChange={handleInputChange}
                            placeholder="Enter landmark"
                            size="lg"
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

                        {/* city */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            City
                          </FormLabel>
                          <Input
                            name="city"
                            value={formData.city}
                            onChange={handleInputChange}
                            placeholder="Enter city"
                            size="lg"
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

                        {/* District */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            District
                          </FormLabel>
                          <Input
                            name="district"
                            value={formData.district}
                            onChange={handleInputChange}
                            placeholder="Enter district"
                            size="lg"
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

                        {/* state */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            State
                          </FormLabel>
                          <Input
                            name="state"
                            value={formData.state}
                            onChange={handleInputChange}
                            placeholder="Enter state"
                            size="lg"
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

                        {/* Postal Code */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Postal Code
                          </FormLabel>
                          <Input
                            name="postalCode"
                            value={formData.postalCode}
                            onChange={handleInputChange}
                            placeholder="Enter postal code"
                            size="lg"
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

                        {/* Country */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Country
                          </FormLabel>
                          <Select
                            name="country"
                            value={formData.country}
                            onChange={handleInputChange}
                            placeholder="Select country"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: "medical.500",
                              boxShadow:
                                "0 0 0 1px var(--chakra-colors-medical-500)",
                            }}
                          >
                            {countries.map((country) => (
                              <option key={country} value={country}>
                                {country}
                              </option>
                            ))}
                          </Select>
                        </FormControl>

                        {/* Address Type */}
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Address Type
                          </FormLabel>
                          <Select
                            name="addressType"
                            value={formData.addressType}
                            onChange={handleInputChange}
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: "medical.500",
                              boxShadow:
                                "0 0 0 1px var(--chakra-colors-medical-500)",
                            }}
                          >
                            {addressTypes.map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </Select>
                        </FormControl>
                      </SimpleGrid>
                    </Box>

                    {/* Form Actions */}
                    <Flex justify="space-between" align="center" pt={4}>
                      <Text fontSize="sm" color="gray.600">
                        * Required fields must be filled out
                      </Text>
                      <HStack spacing={4}>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          onClick={resetForm}
                          isDisabled={loading}
                        >
                          Reset Form
                        </Button>
                        <Button
                          type="submit"
                          colorScheme="medical"
                          size="lg"
                          leftIcon={<FaSave />}
                          isLoading={loading}
                          loadingText="Adding Employee..."
                          _hover={{
                            transform: "translateY(-2px)",
                            boxShadow: "lg",
                          }}
                          transition="all 0.2s"
                        >
                          Add Employee
                        </Button>
                      </HStack>
                    </Flex>
                  </AccordionPanel>
                </AccordionItem>
              </Accordion>
            </VStack>
          </form>
        </CardBody>
      </Card>
    </Box>
  );
};

export default AddEmployee;
