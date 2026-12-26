import React, { useState } from "react";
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
  HStack,
  Icon,
  useDisclosure,
  Checkbox,
} from "@chakra-ui/react";
import { useEmployeeForm } from "../../../context/EmployeeFormContext";
import MultiSelect from "../../../components/ui/MultiSelect/MultiSelect";
import {
  FaArrowRight,
  FaCamera,
  FaUpload,
  FaPenFancy,
  FaUserCheck,
} from "react-icons/fa";
import { validateEmployeeBasicInfo } from "../../../utils/validation";
import { useNavigate } from "react-router-dom";
import FaceBlinkCameraModal from "../../../components/ui/Camera/FaceBlinkCameraModal";

export function EmpBasicInfo() {
  const {
    formData,
    setFormData,
    handleInputChange,
    roles,
    designations,
    specializations,
    qualifications,
    departments,
    photoPreview,
    setPhotoPreview,
    errors,
    setErrors,
    signaturePreview,
    setSignaturePreview,
  } = useEmployeeForm();

  const [showGeneralError, setShowGeneralError] = useState(false);
  const navigate = useNavigate();

  // Camera Modal Disclosure
  const {
    isOpen: isCameraOpen,
    onOpen: onCameraOpen,
    onClose: onCameraClose,
  } = useDisclosure();

  const handleCapturedPhoto = (file, previewUrl) => {
    setFormData((prev) => ({
      ...prev,
      photoUrl: file,
    }));
    setPhotoPreview(previewUrl);
  };

  const handleDateChange = (e) => {
    const { value } = e.target;
    setErrors((prev) => ({ ...prev, dob: "" }));
    setFormData((prev) => ({
      ...prev,
      dob: value,
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData((prev) => ({
        ...prev,
        photoUrl: file,
      }));

      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSignatureChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFormData((prev) => ({
      ...prev,
      signatureUrl: file,
    }));

    const reader = new FileReader();
    reader.onloadend = () => {
      setSignaturePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const triggerFileInput = () => {
    document.getElementById("photo-upload").click();
  };

  const triggerSignatureInput = () => {
    document.getElementById("signature-upload").click();
  };

  const handleNext = () => {
    const newErrors = validateEmployeeBasicInfo(formData);
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setShowGeneralError(true);
      return;
    }
    setShowGeneralError(false);
    navigate("/add-employee/contact");
  };

  const inputStyle = {
    h: "34px",
    fontSize: "14px",
    color: "#161616",
    borderColor: "#EFEFEF",
    borderRadius: "6px",
    bg: "white",
    _hover: { borderColor: "#d0d5dd" },
    _focus: { borderColor: "#111111", boxShadow: "none" },
  };

  const labelStyle = {
    fontSize: "13px",
    fontWeight: "500",
    color: "#5f6b7a",
    mb: "4px",
  };

  return (
    <Box>
      <Box mb="24px">
        <Text fontSize="13px" fontWeight="600" color="#161616" mb="16px">
          Personal & Professional Information
        </Text>

        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing="16px">
          {/* First Name */}
          <FormControl isInvalid={!!errors.firstName} isRequired>
            <FormLabel sx={labelStyle}>First Name</FormLabel>
            <Input
              name="firstName"
              value={formData.firstName}
              onChange={handleInputChange}
              placeholder="e.g. Robert"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.firstName}
            </FormErrorMessage>
          </FormControl>

          {/* Last Name */}
          <FormControl isInvalid={!!errors.lastName} isRequired>
            <FormLabel sx={labelStyle}>Last Name</FormLabel>
            <Input
              name="lastName"
              value={formData.lastName}
              onChange={handleInputChange}
              placeholder="e.g. Varghese"
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">
              {errors.lastName}
            </FormErrorMessage>
          </FormControl>

          {/* Multi-Select Role */}
          <FormControl isInvalid={!!errors.role} isRequired>
            <FormLabel sx={labelStyle}>Assigned Role(s)</FormLabel>
            <Box
              border="1px solid #EFEFEF"
              borderRadius="6px"
              bg="white"
              _hover={{ borderColor: "#d0d5dd" }}
              _focusWithin={{ borderColor: "#111111" }}
            >
              <MultiSelect
                name="role"
                options={roles}
                value={formData.role}
                onChange={(selected) => {
                  setFormData({ ...formData, role: selected });
                  setErrors((prev) => ({ ...prev, role: "" }));
                }}
                placeholder="Select roles..."
                sx={{
                  border: "none !important",
                  borderWidth: "0 !important",
                  "& > div:first-of-type": {
                    border: "none !important",
                    borderWidth: "0 !important",
                    minHeight: "34px",
                    fontSize: "14px",
                  },
                }}
              />
            </Box>
            <FormErrorMessage fontSize="13px">{errors.role}</FormErrorMessage>
          </FormControl>

          {/* Gender */}
          <FormControl isInvalid={!!errors.gender} isRequired>
            <FormLabel sx={labelStyle}>Gender</FormLabel>
            <Select
              name="gender"
              value={formData.gender}
              onChange={handleInputChange}
              placeholder="Select gender"
              {...inputStyle}
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </Select>
            <FormErrorMessage fontSize="13px">{errors.gender}</FormErrorMessage>
          </FormControl>

          {/* Date of Birth */}
          <FormControl isInvalid={!!errors.dob} isRequired>
            <FormLabel sx={labelStyle}>Date of Birth</FormLabel>
            <Input
              type="date"
              name="DateOfBirth"
              value={formData.dob}
              onChange={handleDateChange}
              {...inputStyle}
            />
            <FormErrorMessage fontSize="13px">{errors.dob}</FormErrorMessage>
          </FormControl>

          {/* Joining Date */}
          <FormControl>
            <FormLabel sx={labelStyle}>Joining Date</FormLabel>
            <Input
              type="date"
              name="joiningDate"
              value={formData.joiningDate}
              onChange={handleInputChange}
              {...inputStyle}
            />
          </FormControl>

          {/* Employment Type */}
          <FormControl>
            <FormLabel sx={labelStyle}>Employment Type</FormLabel>
            <Select
              name="employmentType"
              value={formData.employmentType}
              onChange={handleInputChange}
              {...inputStyle}
            >
              <option value="full-time">Full-time</option>
              <option value="part-time">Part-time</option>
              <option value="contract">Contract</option>
              <option value="intern">Intern</option>
            </Select>
          </FormControl>

          {/* Designation */}
          <FormControl>
            <FormLabel sx={labelStyle}>Designation</FormLabel>
            <Select
              name="designation"
              value={formData.designation}
              onChange={handleInputChange}
              placeholder="Select designation"
              {...inputStyle}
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
            <FormLabel sx={labelStyle}>Specialization</FormLabel>
            <Select
              name="specialization"
              value={formData.specialization}
              onChange={handleInputChange}
              placeholder="Select specialization"
              {...inputStyle}
            >
              {specializations.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </Select>
          </FormControl>

          {/* Other specializations (the consultation screen offers a panel for each) */}
          {specializations.length > 1 && (
            <FormControl>
              <FormLabel sx={labelStyle}>Also practises</FormLabel>
              <Flex wrap="wrap" gap={3}>
                {specializations.filter((n) => n !== formData.specialization).map((n) => {
                  const picked = String(formData.additional_specializations || "").split(",").filter(Boolean);
                  return (
                    <Checkbox key={n} size="sm" isChecked={picked.includes(n)}
                      onChange={(e) => setFormData((prev) => ({ ...prev, additional_specializations: (e.target.checked ? [...picked, n] : picked.filter((x) => x !== n)).join(",") }))}>
                      {n}
                    </Checkbox>
                  );
                })}
              </Flex>
            </FormControl>
          )}

          {/* Experience */}
          <FormControl isInvalid={!!errors.experienceYears} isRequired>
            <FormLabel sx={labelStyle}>Experience (Years)</FormLabel>
            <Select
              name="experienceYears"
              value={formData.experienceYears}
              onChange={handleInputChange}
              placeholder="Select experience"
              {...inputStyle}
            >
              {[...Array(31)].map((_, i) => (
                <option key={i} value={i}>
                  {i === 0 ? "Fresher (< 1 year)" : `${i} ${i === 1 ? "Year" : "Years"}`}
                </option>
              ))}
            </Select>
            <FormErrorMessage fontSize="13px">
              {errors.experienceYears}
            </FormErrorMessage>
          </FormControl>

          {/* Qualification */}
          <FormControl>
            <FormLabel sx={labelStyle}>Highest Qualification</FormLabel>
            <Select
              name="qualification"
              value={formData.qualification}
              onChange={handleInputChange}
              placeholder="Select qualification"
              {...inputStyle}
            >
              {qualifications.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </Select>
          </FormControl>

          {/* Department */}
          <FormControl>
            <FormLabel sx={labelStyle}>Department</FormLabel>
            <Select
              name="department"
              value={formData.department}
              onChange={handleInputChange}
              placeholder="Select department"
              {...inputStyle}
            >
              {departments.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </Select>
          </FormControl>

          {/* Photo Section: Upload & Live Camera Capture with Auto-Blink Detection */}
          <FormControl>
            <FormLabel sx={labelStyle}>Employee Photo</FormLabel>
            <Flex align="center" gap="14px">
              <Avatar
                size="md"
                src={photoPreview}
                cursor="pointer"
                onClick={triggerFileInput}
                bg="#111111"
                color="white"
                border="1px solid #EFEFEF"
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
                <HStack spacing="8px" mb="4px" wrap="wrap">
                  <Button
                    as="label"
                    htmlFor="photo-upload"
                    leftIcon={<FaUpload fontSize="13px" />}
                    variant="outline"
                    borderColor="#d0d5dd"
                    color="#5f6b7a"
                    cursor="pointer"
                    size="sm"
                    h="30px"
                    px="12px"
                    fontSize="13px"
                    borderRadius="6px"
                    _hover={{ bg: "#f5f7fa" }}
                  >
                    Upload Photo
                  </Button>

                  <Button
                    leftIcon={<FaCamera fontSize="13px" />}
                    bg="#F0EEFE"
                    color="#111111"
                    size="sm"
                    h="30px"
                    px="12px"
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
                  JPG, PNG, Upload or take photo with blink detection
                </Text>
              </Box>
            </Flex>
          </FormControl>

          {/* Signature Upload */}
          <FormControl>
            <FormLabel sx={labelStyle}>Digital Signature</FormLabel>
            <Flex align="center" gap="14px">
              <Avatar
                size="md"
                src={signaturePreview}
                cursor="pointer"
                onClick={triggerSignatureInput}
                bg="#f0f2f5"
                color="#6B6B75"
                border="1px solid #EFEFEF"
              >
                <AvatarBadge
                  as={IconButton}
                  size="xs"
                  rounded="full"
                  bg="#4A3FD1"
                  color="white"
                  aria-label="Upload Signature"
                  icon={<FaPenFancy fontSize="13px" />}
                  onClick={triggerSignatureInput}
                />
              </Avatar>

              <Box>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={handleSignatureChange}
                  display="none"
                  id="signature-upload"
                />
                <Button
                  as="label"
                  htmlFor="signature-upload"
                  leftIcon={<FaUpload fontSize="13px" />}
                  variant="outline"
                  borderColor="#d0d5dd"
                  color="#5f6b7a"
                  cursor="pointer"
                  size="sm"
                  h="30px"
                  px="12px"
                  fontSize="13px"
                  borderRadius="6px"
                  _hover={{ bg: "#f5f7fa" }}
                >
                  Upload Signature
                </Button>
                <Text fontSize="13px" color="var(--hx-muted)" mt="3px">
                  JPG, PNG, Max 2MB
                </Text>
              </Box>
            </Flex>
          </FormControl>
        </SimpleGrid>
      </Box>

      {/* ── Footer Navigation ── */}
      <Flex
        justify="space-between"
        align="center"
        pt="16px"
        borderTop="1px solid #EFEFEF"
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
          Continue to Contact
        </Button>
      </Flex>

      {/* ── Live Face & Blink Detection Camera Modal ── */}
      <FaceBlinkCameraModal
        isOpen={isCameraOpen}
        onClose={onCameraClose}
        onCapture={handleCapturedPhoto}
        title="Capture Employee Photo"
      />
    </Box>
  );
}
