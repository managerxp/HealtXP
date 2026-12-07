import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Tabs,
  Tab,
  TabPanels,
  TabList,
  TabPanel,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
} from '@chakra-ui/react';
import { FaUserPlus, FaArrowLeft, FaSave, FaCamera, FaUpload } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import { patientAPI } from '../utils/api';
import calculateAge from '../utils/helpers/calculateAge';

const AddPatient = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(null);

  const [formData, setFormData] = useState({
    // Basic Information (matching backend fields)
    FirstName: '',
    LastName: '',
    DateOfBirth: '',
    Age: '',
    Gender: '',
    BloodGroup: '',
    Occupation: '',
    MaritalStatus: '',
    SpouseName: '',
    AttenderName: '',
    AttenderPhNo: '',
    InsuranceID: '',
    GovernmentID: '',
    ABHAID: '',
    PreferredLanguage: '',
    Allergies: '',

    // Address fields
    AddressLine1: '',
    AddressLine2: '',
    Landmark: '',
    City: '',
    District: '',
    State: '',
    PostalCode: '',
    Country: '',
    AddressType: 'Home',

    // Contact fields
    PhoneNumber: '',
    EmailID: '',
    EmergencyContactName: '',
    EmergencyContactNo: '',
    GuardianName: '',
    GuardianContactNo: '',
    ContactType: 'Primary',

    // Photo
    photo: null,
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData(prev => ({
        ...prev,
        photo: file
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
    document.getElementById('photo-upload').click();
  };

  const handleDateChange = (e) => {
    const { value } = e.target;
    setFormData(prev => ({
      ...prev,
      DateOfBirth: value,
      Age: calculateAge(value)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.FirstName || !formData.LastName) {
      toast({
        title: 'Validation Error',
        description: 'First name and last name are required',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    setLoading(true);

    try {
      // Create FormData object to handle file upload
      const submitData = new FormData();

      // Append all form fields (excluding the file)
      Object.keys(formData).forEach(key => {
        if (key !== 'photo' && formData[key] !== null && formData[key] !== undefined && formData[key] !== '') {
          submitData.append(key, formData[key]);
        }
      });

      // Append the photo file separately
      if (formData.photo) {
        submitData.append('photo', formData.photo);
      }

      const response = await patientAPI.createPatient(submitData);

      toast({
        title: 'Success',
        description: 'Patient added successfully',
        status: 'success',
        duration: 3000,
        isClosable: true,
      });

      navigate('/patients');
    } catch (error) {
      console.error('Error creating patient:', error);
      toast({
        title: 'Error',
        description: 'Failed to add patient. Please try again.',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      FirstName: '',
      LastName: '',
      DateOfBirth: '',
      Age: '',
      Gender: '',
      BloodGroup: '',
      Occupation: '',
      MaritalStatus: '',
      SpouseName: '',
      AttenderName: '',
      AttenderPhNo: '',
      InsuranceID: '',
      GovernmentID: '',
      ABHAID: '',
      PreferredLanguage: '',
      Allergies: '',
      AddressLine1: '',
      AddressLine2: '',
      Landmark: '',
      City: '',
      District: '',
      State: '',
      PostalCode: '',
      Country: '',
      AddressType: 'Home',
      PhoneNumber: '',
      EmailID: '',
      EmergencyContactName: '',
      EmergencyContactNo: '',
      GuardianName: '',
      GuardianContactNo: '',
      ContactType: 'Primary',
      photo: null,
    });
    setPhotoPreview(null);
  };

  const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  const countries = ['India', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Germany', 'France', 'Other'];
  const maritalStatuses = ['Single', 'Married', 'Divorced', 'Widowed', 'Separated'];
  const addressTypes = ['Home', 'Work', 'Other'];
  const contactTypes = ['Primary', 'Secondary', 'Emergency'];

  return (
    <Box maxW="container.xl" mx="auto" p={4}>
      {/* Header */}
      <Flex justify="space-between" align="center" mb={6}>
        <Box>
          <HStack spacing={3} mb={2}>
            <Icon as={FaUserPlus} boxSize={6} color="medical.600" />
            <Heading size="lg" color="gray.800">
              Add New Patient
            </Heading>
          </HStack>
          <Text color="gray.600">
            Enter comprehensive patient information to create a new medical record
          </Text>
        </Box>
        <Button
          as={Link}
          to="/patients"
          leftIcon={<FaArrowLeft />}
          variant="outline"
        >
          Back to Patients
        </Button>
      </Flex>

      {/* Form */}
      <Card boxShadow="lg" borderRadius="xl">
        <CardBody p={8}>
          <form onSubmit={handleSubmit}>
            <VStack spacing={8} align="stretch">

              <Accordion
                defaultIndex={[0]}
                allowMultiple
              >

                {/* Basic */}
                <AccordionItem>
                  <h2>
                    <AccordionButton
                      _expanded={{ bg: 'medical.600', color: 'white' }}
                    >
                      <Box as='span' flex='1' textAlign='left'>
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
                      <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6}>
                        <FormControl isRequired>
                          <FormLabel color="gray.700" fontWeight="medium">
                            First Name
                          </FormLabel>
                          <Input
                            name="FirstName"
                            value={formData.FirstName}
                            onChange={handleInputChange}
                            placeholder="Enter first name"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl isRequired>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Last Name
                          </FormLabel>
                          <Input
                            name="LastName"
                            value={formData.LastName}
                            onChange={handleInputChange}
                            placeholder="Enter last name"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Date of Birth
                          </FormLabel>
                          <Input
                            type="date"
                            name="DateOfBirth"
                            value={formData.DateOfBirth}
                            onChange={handleDateChange}
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Age
                          </FormLabel>
                          <Input
                            type="number"
                            name="Age"
                            value={formData.Age}
                            isDisabled={formData.DateOfBirth}
                            onChange={handleInputChange}
                            placeholder="Enter Age"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Gender
                          </FormLabel>
                          <Select
                            name="Gender"
                            value={formData.Gender}
                            onChange={handleInputChange}
                            placeholder="Select gender"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          >
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                            <option value="other">Other</option>
                            <option value="prefer_not_to_say">Prefer not to say</option>
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Blood Group
                          </FormLabel>
                          <Select
                            name="BloodGroup"
                            value={formData.BloodGroup}
                            onChange={handleInputChange}
                            placeholder="Select blood group"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          >
                            {bloodGroups.map(group => (
                              <option key={group} value={group}>{group}</option>
                            ))}
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Marital Status
                          </FormLabel>
                          <Select
                            name="MaritalStatus"
                            value={formData.MaritalStatus}
                            onChange={handleInputChange}
                            placeholder="Select marital status"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          >
                            {maritalStatuses.map(status => (
                              <option key={status} value={status}>{status}</option>
                            ))}
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Occupation
                          </FormLabel>
                          <Input
                            name="Occupation"
                            value={formData.Occupation}
                            onChange={handleInputChange}
                            placeholder="Enter occupation"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Spouse/Parent Name
                          </FormLabel>
                          <Input
                            name="SpouseName"
                            value={formData.SpouseName}
                            onChange={handleInputChange}
                            placeholder="Enter spouse name"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Preferred Language
                          </FormLabel>
                          <Input
                            name="PreferredLanguage"
                            value={formData.PreferredLanguage}
                            onChange={handleInputChange}
                            placeholder="Enter preferred language"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Patient Photo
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

                {/* contact */}
                <AccordionItem>
                  <h2>
                    <AccordionButton
                      _expanded={{ bg: 'medical.600', color: 'white' }}
                    >
                      <Box as='span' flex='1' textAlign='left'>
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
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Email Address
                          </FormLabel>
                          <Input
                            type="email"
                            name="EmailID"
                            value={formData.EmailID}
                            onChange={handleInputChange}
                            placeholder="Enter email address"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Phone Number
                          </FormLabel>
                          <Input
                            type="tel"
                            name="PhoneNumber"
                            value={formData.PhoneNumber}
                            onChange={handleInputChange}
                            placeholder="Enter phone number"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Emergency Contact Name
                          </FormLabel>
                          <Input
                            name="EmergencyContactName"
                            value={formData.EmergencyContactName}
                            onChange={handleInputChange}
                            placeholder="Enter emergency contact name"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Emergency Contact Phone
                          </FormLabel>
                          <Input
                            type="tel"
                            name="EmergencyContactNo"
                            value={formData.EmergencyContactNo}
                            onChange={handleInputChange}
                            placeholder="Enter emergency contact phone"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Guardian/CareTaker Name
                          </FormLabel>
                          <Input
                            name="GuardianName"
                            value={formData.GuardianName}
                            onChange={handleInputChange}
                            placeholder="Enter guardian name"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Guardian/CareTaker Contact No
                          </FormLabel>
                          <Input
                            type="tel"
                            name="GuardianContactNo"
                            value={formData.GuardianContactNo}
                            onChange={handleInputChange}
                            placeholder="Enter guardian contact number"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Attender Name
                          </FormLabel>
                          <Input
                            name="AttenderName"
                            value={formData.AttenderName}
                            onChange={handleInputChange}
                            placeholder="Enter attender name"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Attender Phone No
                          </FormLabel>
                          <Input
                            type="tel"
                            name="AttenderPhNo"
                            value={formData.AttenderPhNo}
                            onChange={handleInputChange}
                            placeholder="Enter attender phone number"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Contact Type
                          </FormLabel>
                          <Select
                            name="ContactType"
                            value={formData.ContactType}
                            onChange={handleInputChange}
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          >
                            {contactTypes.map(type => (
                              <option key={type} value={type}>{type}</option>
                            ))}
                          </Select>
                        </FormControl>
                      </SimpleGrid>
                    </Box>
                  </AccordionPanel>
                </AccordionItem>

                {/* Address */}
                <AccordionItem>
                  <h2>
                    <AccordionButton
                      _expanded={{ bg: 'medical.600', color: 'white' }}
                    >
                      <Box as='span' flex='1' textAlign='left'>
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

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Country
                          </FormLabel>
                          <Select
                            name="Country"
                            value={formData.Country}
                            onChange={handleInputChange}
                            placeholder="Select country"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          >
                            {countries.map(country => (
                              <option key={country} value={country}>{country}</option>
                            ))}
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Postal Code
                          </FormLabel>
                          <Input
                            name="PostalCode"
                            value={formData.PostalCode}
                            onChange={handleInputChange}
                            placeholder="Enter postal code"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Address Line 1
                          </FormLabel>
                          <Input
                            name="AddressLine1"
                            value={formData.AddressLine1}
                            onChange={handleInputChange}
                            placeholder="Enter address line 1"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Address Line 2
                          </FormLabel>
                          <Input
                            name="AddressLine2"
                            value={formData.AddressLine2}
                            onChange={handleInputChange}
                            placeholder="Enter address line 2"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Landmark
                          </FormLabel>
                          <Input
                            name="Landmark"
                            value={formData.Landmark}
                            onChange={handleInputChange}
                            placeholder="Enter landmark"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            City
                          </FormLabel>
                          <Input
                            name="City"
                            value={formData.City}
                            onChange={handleInputChange}
                            placeholder="Enter city"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            District
                          </FormLabel>
                          <Input
                            name="District"
                            value={formData.District}
                            onChange={handleInputChange}
                            placeholder="Enter district"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            State
                          </FormLabel>
                          <Input
                            name="State"
                            value={formData.State}
                            onChange={handleInputChange}
                            placeholder="Enter state"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Address Type
                          </FormLabel>
                          <Select
                            name="AddressType"
                            value={formData.AddressType}
                            onChange={handleInputChange}
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          >
                            {addressTypes.map(type => (
                              <option key={type} value={type}>{type}</option>
                            ))}
                          </Select>
                        </FormControl>
                      </SimpleGrid>
                    </Box>
                  </AccordionPanel>
                </AccordionItem>

                {/* Identification */}
                <AccordionItem>
                  <h2>
                    <AccordionButton
                      _expanded={{ bg: 'medical.600', color: 'white' }}
                    >
                      <Box as='span' flex='1' textAlign='left'>
                        Identification Information
                      </Box>
                      <AccordionIcon />
                    </AccordionButton>
                  </h2>
                  <AccordionPanel pb={4}>
                    {/* Identification Details */}
                    <Box>
                      <Heading size="md" color="gray.800" mb={4}>
                        Identification Details
                      </Heading>
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Government ID
                          </FormLabel>
                          <Input
                            name="GovernmentID"
                            value={formData.GovernmentID}
                            onChange={handleInputChange}
                            placeholder="e.g., Aadhaar, Social Security Number"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            ABHA ID (Health ID)
                          </FormLabel>
                          <Input
                            name="ABHAID"
                            value={formData.ABHAID}
                            onChange={handleInputChange}
                            placeholder="Enter ABHA ID if available"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Insurance ID
                          </FormLabel>
                          <Input
                            name="InsuranceID"
                            value={formData.InsuranceID}
                            onChange={handleInputChange}
                            placeholder="Enter insurance policy number"
                            size="lg"
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
                        </FormControl>
                      </SimpleGrid>
                    </Box>
                  </AccordionPanel>
                </AccordionItem>

                {/* Medical and action */}
                <AccordionItem>
                  <h2>
                    <AccordionButton
                      _expanded={{ bg: 'medical.600', color: 'white' }}
                    >
                      <Box as='span' flex='1' textAlign='left'>
                        Medical Information
                      </Box>
                      <AccordionIcon />
                    </AccordionButton>
                  </h2>
                  <AccordionPanel pb={4}>
                    {/* Medical Information */}
                    <Box>
                      <Heading size="md" color="gray.800" mb={4}>
                        Medical Information
                      </Heading>
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                        <FormControl>
                          <FormLabel color="gray.700" fontWeight="medium">
                            Known Allergies
                          </FormLabel>
                          <Textarea
                            name="Allergies"
                            value={formData.Allergies}
                            onChange={handleInputChange}
                            placeholder="List any known allergies (medications, food, environmental, etc.)"
                            rows={3}
                            bg="white"
                            border="2px solid"
                            borderColor="gray.200"
                            _focus={{
                              borderColor: 'medical.500',
                              boxShadow: '0 0 0 1px var(--chakra-colors-medical-500)',
                            }}
                          />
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
                          loadingText="Adding Patient..."
                          _hover={{
                            transform: 'translateY(-2px)',
                            boxShadow: 'lg',
                          }}
                          transition="all 0.2s"
                        >
                          Add Patient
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
      
    </Box >
  );
};

export default AddPatient;