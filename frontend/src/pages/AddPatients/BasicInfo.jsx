import React, { useState, useEffect } from "react";
import { usePatientForm } from "../../context/PatientFormContext";
import { useNavigate } from "react-router-dom";
import calculateAge from "../../utils/helpers/calculateAge";
import {
  Box,
  Heading,
  FormControl,
  FormLabel,
  Input,
  Select,
  Button,
  Text,
  Flex,
  SimpleGrid,
  Avatar,
  AvatarBadge,
  IconButton,
  FormErrorMessage,
  RadioGroup,
  Radio,
  Stack,
  Badge,
  HStack,
  Icon,
  useDisclosure,
} from "@chakra-ui/react";
import {
  FaArrowRight,
  FaCamera,
  FaUpload,
  FaUsers,
  FaUserCheck,
} from "react-icons/fa";
import { validateBasicInfo } from "../../utils/validation";
import { patientAPI } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import FaceBlinkCameraModal from "./FaceBlinkCameraModal";

function BasicInfo() {
  const {
    formData,
    setFormData,
    handleInputChange,
    photoPreview,
    setPhotoPreview,
    errors,
    setErrors,
  } = usePatientForm();
  const navigate = useNavigate();
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const [showGeneralError, setShowGeneralError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mainPatients, setMainPatients] = useState([]);
  const [selectedParentPatient, setSelectedParentPatient] = useState(null);

  // Camera Modal Disclosure
  const {
    isOpen: isCameraOpen,
    onOpen: onCameraOpen,
    onClose: onCameraClose,
  } = useDisclosure();

  const handleCapturedPhoto = (file, previewUrl) => {
    setFormData((prev) => ({
      ...prev,
      photo: file,
    }));
    setPhotoPreview(previewUrl);
  };

  useEffect(() => {
    const fetchMainPatients = async () => {
      try {
        const response = await patientAPI.getAllPatients(hospital_id);
        if (response.data && response.data.patients) {
          const filtered = response.data.patients.filter(
            (p) => p.is_main_profile !== false
          );
          setMainPatients(filtered.length > 0 ? filtered : response.data.patients);
        }
      } catch (err) {
        console.error("Error fetching main patients:", err);
      }
    };

    fetchMainPatients();
  }, [hospital_id]);

  const handleProfileTypeChange = (value) => {
    const isMain = value === "main";
    setFormData((prev) => ({
      ...prev,
      is_main_profile: isMain,
      relationship: isMain
        ? "self"
        : prev.relationship === "self"
        ? "Child"
        : prev.relationship,
      parent_patient_id: isMain ? "" : prev.parent_patient_id,
    }));
    if (isMain) {
      setSelectedParentPatient(null);
    }
  };

  const handleParentPatientSelect = (e) => {
    const parentId = e.target.value;
    const parent = mainPatients.find(
      (p) => String(p.patient_id) === String(parentId)
    );
    setSelectedParentPatient(parent || null);

    setFormData((prev) => ({
      ...prev,
      parent_patient_id: parentId,
      ...(parent && {
        AddressLine1: parent.address_line1 || prev.AddressLine1,
        AddressLine2: parent.address_line2 || prev.AddressLine2,
        Landmark: parent.landmark || prev.Landmark,
        City: parent.city || prev.City,
        District: parent.district || prev.District,
        State: parent.state || prev.State,
        PostalCode: parent.postal_code || prev.PostalCode,
        Country: parent.country || prev.Country,
        PhoneNumber: parent.phone_number || prev.PhoneNumber,
        EmailID: parent.email_id || prev.EmailID,
        EmergencyContactName:
          parent.emergency_contact_name || prev.EmergencyContactName,
        EmergencyContactNo:
          parent.emergency_contact_no || prev.EmergencyContactNo,
      }),
    }));
  };

  const handleDateChange = (e) => {
    const { value } = e.target;
    setErrors((prev) => ({ ...prev, DateOfBirth: "" }));
    setFormData((prev) => ({
      ...prev,
      DateOfBirth: value,
      Age: calculateAge(value),
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData((prev) => ({
        ...prev,
        photo: file,
      }));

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

  const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  const maritalStatuses = [
    "Single",
    "Married",
    "Divorced",
    "Widowed",
    "Separated",
  ];
  const relationshipTypes = [
    "Spouse",
    "Child",
    "Son",
    "Daughter",
    "Father",
    "Mother",
    "Brother",
    "Sister",
    "Grandfather",
    "Grandmother",
    "Other",
  ];

  const handleNext = () => {
    const newErrors = validateBasicInfo(formData);
    if (!formData.is_main_profile && !formData.parent_patient_id) {
      newErrors.parent_patient_id =
        "Please select the Primary Account (Head of Family) to link details";
    }
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setShowGeneralError(true);
      return;
    }
    setShowGeneralError(false);
    if (!formData.is_main_profile) {
      navigate("/add-patient/identification");
    } else {
      navigate("/add-patient/contact");
    }
  };

  const inputStyle = {
    h: "36px",
    fontSize: "14px",
    color: "#161616",
    borderColor: "#E5E5E5",
    borderRadius: "6px",
    bg: "white",
    _hover: { borderColor: "#d0d5dd" },
    _focus: { borderColor: "#A39AF5", boxShadow: "0 0 0 1px #A39AF5" },
  };

  const labelStyle = {
    fontSize: "13px",
    fontWeight: "500",
    color: "#5f6b7a",
    mb: "4px",
  };

  return (
    <Box>
      {/* ── Profile Type Selection ── */}
      <Box
        mb="18px"
        p="16px"
        bg="#F7F7F9"
        border="1px solid #F0EEFE"
        borderRadius="8px"
      >
        <Flex
          justify="space-between"
          align="center"
          mb="12px"
          wrap="wrap"
          gap="8px"
        >
          <HStack spacing="10px">
            <Flex
              w="28px"
              h="28px"
              borderRadius="6px"
              bg="#F0EEFE"
              color="#111111"
              align="center"
              justify="center"
            >
              <Icon as={FaUsers} fontSize="13px" />
            </Flex>
            <Box>
              <Text fontSize="13px" fontWeight="600" color="#161616">
                Patient Account & Profile Type
              </Text>
              <Text fontSize="13px" color="var(--hx-muted)">
                Register as a primary account holder or add a family member under an existing account
              </Text>
            </Box>
          </HStack>

          <Flex
            bg={formData.is_main_profile ? "#F0EEFE" : "#f3e8ff"}
            borderRadius="6px"
            px="8px"
            py="2px"
            align="center"
          >
            <Text
              fontSize="13px"
              fontWeight="600"
              color={formData.is_main_profile ? "#111111" : "#7c3aed"}
            >
              {formData.is_main_profile
                ? "Primary Profile (Head)"
                : `Family Member (${formData.relationship || "Sub-Profile"})`}
            </Text>
          </Flex>
        </Flex>

        <RadioGroup
          value={formData.is_main_profile ? "main" : "sub"}
          onChange={handleProfileTypeChange}
        >
          <Stack direction={{ base: "column", sm: "row" }} spacing={6}>
            <Radio value="main" colorScheme="blue" size="sm">
              <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                Primary Profile (Main Account)
              </Text>
            </Radio>
            <Radio value="sub" colorScheme="purple" size="sm">
              <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                Family Member / Sub-Profile
              </Text>
            </Radio>
          </Stack>
        </RadioGroup>

        {/* Sub-profile linking fields */}
        {!formData.is_main_profile && (
          <Box mt="14px" pt="14px" borderTop="1px dashed #d0d7de">
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing="14px">
              <FormControl isRequired>
                <FormLabel sx={labelStyle}>
                  Relationship to Account Holder
                </FormLabel>
                <Select
                  name="relationship"
                  value={formData.relationship || "Child"}
                  onChange={handleInputChange}
                  {...inputStyle}
                >
                  {relationshipTypes.map((rel) => (
                    <option key={rel} value={rel}>
                      {rel}
                    </option>
                  ))}
                </Select>
              </FormControl>

              <FormControl isInvalid={!!errors.parent_patient_id} isRequired>
                <FormLabel sx={labelStyle}>
                  Link to Primary Account (Head of Family)
                </FormLabel>
                <Select
                  name="parent_patient_id"
                  value={formData.parent_patient_id || ""}
                  onChange={handleParentPatientSelect}
                  placeholder="Select primary patient account"
                  {...inputStyle}
                >
                  {mainPatients.map((p) => (
                    <option key={p.patient_id} value={p.patient_id}>
                      {p.first_name} {p.last_name} ({p.umr_no || `ID: ${p.patient_id}`}) - {p.phone_number || "No Phone"}
                    </option>
                  ))}
                </Select>
                <FormErrorMessage fontSize="13px">
                  {errors.parent_patient_id}
                </FormErrorMessage>
              </FormControl>
            </SimpleGrid>

            {selectedParentPatient && (
              <Box
                mt="12px"
                p="12px"
                bg="white"
                border="1px solid #e8ecf1"
                borderRadius="6px"
              >
                <Flex align="center" gap="6px" mb="8px">
                  <Flex
                    bg="#F0EEFE"
                    borderRadius="4px"
                    px="6px"
                    py="1px"
                    align="center"
                  >
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                      Auto-Linked
                    </Text>
                  </Flex>
                  <Text fontSize="13px" fontWeight="500" color="var(--hx-ink-2)">
                    Shared Communication & Address from Primary Account
                  </Text>
                </Flex>
                <SimpleGrid
                  columns={{ base: 1, sm: 2, md: 3 }}
                  spacing="10px"
                  fontSize="13px"
                  color="#5f6b7a"
                >
                  <Box>
                    <Text fontSize="13px" color="var(--hx-muted)">Phone Number</Text>
                    <Text fontWeight="500" color="#161616">
                      {selectedParentPatient.phone_number || "—"}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="13px" color="var(--hx-muted)">Email Address</Text>
                    <Text fontWeight="500" color="#161616">
                      {selectedParentPatient.email_id || "—"}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="13px" color="var(--hx-muted)">Address</Text>
                    <Text fontWeight="500" color="#161616">
                      {[
                        selectedParentPatient.address_line1,
                        selectedParentPatient.city,
                        selectedParentPatient.state,
                        selectedParentPatient.postal_code,
                      ]
                        .filter(Boolean)
                        .join(", ") || "Shared with Primary Profile"}
                    </Text>
                  </Box>
                </SimpleGrid>
              </Box>
            )}
          </Box>
        )}
      </Box>

      {/* ── Basic Information Form ── */}
      <Box mb="18px">
        <Text fontSize="15px" fontWeight="650" color="#161616" mb="12px">
          Demographic Information
        </Text>

        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing="16px">
          <FormControl isInvalid={!!errors.FirstName} isRequired>
            <FormLabel sx={labelStyle}>First Name</FormLabel>
            <Input
              name="FirstName"
              isReadOnly={!!formData.abhaLocked}
              value={formData.FirstName}
              onChange={handleInputChange}
              placeholder="e.g. Rohan"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">{errors.FirstName}</FormErrorMessage>
          </FormControl>

          <FormControl isInvalid={!!errors.LastName} isRequired>
            <FormLabel sx={labelStyle}>Last Name</FormLabel>
            <Input
              name="LastName"
              isReadOnly={!!formData.abhaLocked}
              value={formData.LastName}
              onChange={handleInputChange}
              placeholder="e.g. Pillai"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">{errors.LastName}</FormErrorMessage>
          </FormControl>

          <FormControl isInvalid={!!errors.DateOfBirth}>
            <FormLabel sx={labelStyle}>Date of Birth</FormLabel>
            <Input
              type="date"
              name="DateOfBirth"
              isReadOnly={!!formData.abhaLocked}
              value={formData.DateOfBirth}
              onChange={handleDateChange}
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">{errors.DateOfBirth}</FormErrorMessage>
          </FormControl>

          <FormControl>
            <FormLabel sx={labelStyle}>Age (if date of birth is not known)</FormLabel>
            <Input
              type="number"
              name="Age"
              value={formData.Age}
              isDisabled={Boolean(formData.DateOfBirth)}
              onChange={handleInputChange}
              placeholder="Age in years"
              {...inputStyle}
            />
          </FormControl>

          <FormControl isInvalid={!!errors.Gender} isRequired>
            <FormLabel sx={labelStyle}>Gender</FormLabel>
            <Select
              name="Gender"
              isDisabled={!!formData.abhaLocked}
              value={formData.Gender}
              onChange={handleInputChange}
              placeholder="Select gender"
              {...inputStyle}
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </Select>
            <FormErrorMessage fontSize="13px">{errors.Gender}</FormErrorMessage>
          </FormControl>

          <FormControl>
            <FormLabel sx={labelStyle}>Blood Group</FormLabel>
            <Select
              name="BloodGroup"
              value={formData.BloodGroup}
              onChange={handleInputChange}
              placeholder="Select blood group"
              {...inputStyle}
            >
              {bloodGroups.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </Select>
          </FormControl>

          <FormControl>
            <FormLabel sx={labelStyle}>Marital Status</FormLabel>
            <Select
              name="MaritalStatus"
              value={formData.MaritalStatus}
              onChange={handleInputChange}
              placeholder="Select marital status"
              {...inputStyle}
            >
              {maritalStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </Select>
          </FormControl>

          <FormControl>
            <FormLabel sx={labelStyle}>Occupation</FormLabel>
            <Input
              name="Occupation"
              value={formData.Occupation}
              onChange={handleInputChange}
              placeholder="e.g. Engineer, Teacher"
              {...inputStyle}
            />
          </FormControl>

          <FormControl>
            <FormLabel sx={labelStyle}>Spouse / Guardian Name</FormLabel>
            <Input
              name="SpouseName"
              value={formData.SpouseName}
              onChange={handleInputChange}
              placeholder="Enter name"
              {...inputStyle}
            />
          </FormControl>

          <FormControl>
            <FormLabel sx={labelStyle}>Preferred Language</FormLabel>
            <Input
              name="PreferredLanguage"
              value={formData.PreferredLanguage}
              onChange={handleInputChange}
              placeholder="e.g. English, Hindi"
              {...inputStyle}
            />
          </FormControl>

          {/* Photo Section: Upload & Live Camera Capture with Auto-Blink Detection */}
          <FormControl gridColumn={{ base: "1", md: "span 2" }}>
            <FormLabel sx={labelStyle}>Patient Photo</FormLabel>
            <Flex align="center" gap="16px" wrap="wrap">
              <Avatar
                size="lg"
                src={photoPreview}
                cursor="pointer"
                onClick={triggerFileInput}
                bg="#111111"
                color="white"
                border="2px solid #e8ecf1"
              >
                <AvatarBadge
                  as={IconButton}
                  size="xs"
                  rounded="full"
                  bg="#111111"
                  color="white"
                  aria-label="Upload Photo"
                  icon={<FaCamera fontSize="13px" />}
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

                <HStack spacing="10px" mb="6px" wrap="wrap">
                  {/* Option 1: File Upload */}
                  <Button
                    as="label"
                    htmlFor="photo-upload"
                    leftIcon={<FaUpload fontSize="13px" />}
                    variant="outline"
                    borderColor="#d0d5dd"
                    color="#5f6b7a"
                    cursor="pointer"
                    size="sm"
                    h="32px"
                    px="12px"
                    fontSize="13px"
                    borderRadius="6px"
                    _hover={{ bg: "#f5f7fa" }}
                  >
                    Upload Photo
                  </Button>

                  {/* Option 2: Live AI Camera Capture with Eye-Blink Detection */}
                  <Button
                    leftIcon={<FaCamera fontSize="13px" />}
                    bg="#F0EEFE"
                    color="#111111"
                    size="sm"
                    h="32px"
                    px="14px"
                    fontSize="13px"
                    borderRadius="6px"
                    fontWeight="500"
                    _hover={{ bg: "#d2e3fc" }}
                    onClick={onCameraOpen}
                  >
                    Capture (Auto-Blink)
                  </Button>
                </HStack>

                <Text fontSize="13px" color="var(--hx-muted)">
                  Upload an image file (JPG, PNG) or use camera with automatic eye-blink capture
                </Text>
              </Box>
            </Flex>
          </FormControl>
        </SimpleGrid>
      </Box>

      {/* ── Live Face & Blink Detection Camera Modal ── */}
      <FaceBlinkCameraModal
        isOpen={isCameraOpen}
        onClose={onCameraClose}
        onCapture={handleCapturedPhoto}
      />

      {/* ── Footer Navigation ── */}
      <Flex
        justify="space-between"
        align="center"
        pt="16px"
        borderTop="1px solid #e8ecf1"
      >
        <Box />

        {showGeneralError && (
          <Text fontSize="13px" color="var(--hx-danger)" fontWeight="500">
            ⚠️ Please fill in all required fields marked with *
          </Text>
        )}

        <Button
          bg="#111111"
          color="white"
          size="sm"
          h="32px"
          px="16px"
          borderRadius="6px"
          fontSize="13px"
          fontWeight="500"
          rightIcon={<FaArrowRight fontSize="13px" />}
          _hover={{ bg: "#262629" }}
          _active={{ bg: "#111111" }}
          transition="background 0.1s"
          onClick={handleNext}
        >
          Continue to {formData.is_main_profile ? "Contact" : "Identification"}
        </Button>
      </Flex>
    </Box>
  );
}

export default BasicInfo;