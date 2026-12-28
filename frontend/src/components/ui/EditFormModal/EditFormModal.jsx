import { API_ORIGIN } from '../../../utils/apiOrigin';
import { SHOW_ABDM } from "../../../utils/api";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalBody,
  ModalCloseButton,
  Button,
  Box,
  Text,
  Avatar,
  Grid,
  GridItem,
  HStack,
  VStack,
  Flex,
  Checkbox,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  useToast,
  Spinner,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
} from "@chakra-ui/react";
import { useState, useEffect } from "react";
import { MultiSelect } from "chakra-multiselect";
import { masterDataAPI, specializationAPI } from "../../../utils/api";
import { extractData } from "../../../utils/extractData";
import calculateAge from "../../../utils/helpers/calculateAge";
import axios from "axios";
import { useAuth } from "../../../context/AuthContext";
import { FaSignature } from "react-icons/fa";

function EditFormModal({
  isOpen,
  onClose,
  data,
  entityType = "patient",
  onSave,
  isLoading = false,
}) {
  const { user } = useAuth();
  const hospital_id = user ? user.hospital_id : "";
  const [formData, setFormData] = useState({});
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [selectedSignature, setSelectedSignature] = useState(null);
  const [signaturePreviewUrl, setSignaturePreviewUrl] = useState(null);
  const toast = useToast();

  const [roles, setRoles] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [specializations, setSpecializations] = useState([]);
  const [qualifications, setQualifications] = useState([]);

  const FIELD_CONFIGS = {
    patient: {
      title: "Edit Patient",
      sections: [
        {
          title: "Personal Information",
          fields: [
            { key: "first_name", label: "First Name", type: "text", colSpan: 1 },
            { key: "last_name", label: "Last Name", type: "text", colSpan: 1 },
            { key: "date_of_birth", label: "Date of Birth", type: "date", colSpan: 1 },
            { key: "age", label: "Age", type: "text", colSpan: 1 },
            {
              key: "gender",
              label: "Gender",
              type: "select",
              options: ["Male", "Female", "Other"],
              colSpan: 1,
            },
            {
              key: "blood_group",
              label: "Blood Group",
              type: "select",
              options: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
              colSpan: 1,
            },
            {
              key: "marital_status",
              label: "Marital Status",
              type: "select",
              options: ["Single", "Married", "Divorced", "Widowed"],
              colSpan: 1,
            },
            { key: "spouse_name", label: "Spouse/Parent Name", type: "text", colSpan: 1 },
            { key: "occupation", label: "Occupation", type: "text", colSpan: 1 },
            {
              key: "preferred_language",
              label: "Preferred Language",
              type: "select",
              options: ["English", "Hindi", "Telugu", "Tamil", "Bengali"],
              colSpan: 2,
            },
          ],
        },
        {
          title: "Medical Information",
          fields: [
            {
              key: "allergies",
              label: "Allergies",
              type: "textarea",
              placeholder: "List any known allergies...",
              colSpan: 2,
            },
            { key: "insurance_id", label: "Insurance ID", type: "text", colSpan: 1 },
            { key: "government_id", label: "Government ID", type: "text", colSpan: 1 },
            ...(SHOW_ABDM ? [{ key: "abha_id", label: "ABHA ID", type: "text", colSpan: 2 }] : []),
          ],
        },
        {
          title: "Contact Information",
          fields: [
            { key: "phone_number", label: "Phone Number", type: "tel", required: true, colSpan: 1 },
            { key: "email_id", label: "Email ID", type: "email", disable: true, colSpan: 1 },
            {
              key: "contact_type",
              label: "Contact Type",
              type: "select",
              options: ["Primary", "Secondary", "Work", "Home", "Emergency"],
              colSpan: 2,
            },
          ],
        },
        {
          title: "Emergency Contacts",
          fields: [
            { key: "attender_name", label: "Attender Name", type: "text", colSpan: 1 },
            { key: "attender_ph_no", label: "Attender Phone", type: "tel", colSpan: 1 },
            { key: "emergency_contact_name", label: "Emergency Contact Name", type: "text", colSpan: 1 },
            { key: "emergency_contact_no", label: "Emergency Contact Number", type: "tel", colSpan: 1 },
            { key: "guardian_name", label: "Guardian/CareTaker Name", type: "text", colSpan: 1 },
            { key: "guardian_contact_no", label: "Guardian/CareTaker Contact", type: "tel", colSpan: 1 },
          ],
        },
        {
          title: "Address Details",
          fields: [
            { key: "country", label: "Country", type: "text", defaultValue: "India", colSpan: 1 },
            { key: "postal_code", label: "Postal Code", type: "text", colSpan: 1 },
            { key: "address_line1", label: "Address Line 1", type: "text", colSpan: 2 },
            { key: "address_line2", label: "Address Line 2", type: "text", colSpan: 2 },
            { key: "landmark", label: "Landmark", type: "text", colSpan: 1 },
            { key: "city", label: "City", type: "text", colSpan: 1 },
            { key: "district", label: "District", type: "text", colSpan: 1 },
            { key: "state", label: "State", type: "text", colSpan: 1 },
            {
              key: "address_type",
              label: "Address Type",
              type: "select",
              options: ["Home", "Work", "Temporary", "Permanent"],
              colSpan: 2,
            },
          ],
        },
      ],
    },
    employee: {
      title: "Edit Employee",
      sections: [
        {
          title: "Personal Information",
          fields: [
            { key: "first_name", label: "First Name", type: "text", required: true, colSpan: 1 },
            { key: "last_name", label: "Last Name", type: "text", required: true, colSpan: 1 },
            { key: "dob", label: "Date of Birth", type: "date", required: true, colSpan: 1 },
            { key: "signature", label: "Signature", type: "UI", colSpan: 1 },
          ],
        },
        {
          title: "Professional Information",
          fields: [
            { key: "role", label: "Role", type: "multiselect", required: true, colSpan: 1 },
            { key: "designation", label: "Designation", type: "select", options: designations, colSpan: 1 },
            { key: "specialization", label: "Specialization", type: "select", options: specializations, colSpan: 1 },
            { key: "additional_specializations", label: "Also practises", type: "checks", options: specializations, colSpan: 2 },
            { key: "qualification", label: "Qualification", type: "select", options: qualifications, colSpan: 1 },
            { key: "department", label: "Department", type: "select", options: departments, colSpan: 1 },
            {
              key: "experience_years",
              label: "Experience",
              type: "select",
              options: Array.from({ length: 31 }, function (_, i) {
                return { value: i, label: i + " " + (i === 1 ? "year" : "years") };
              }),
              required: true,
              colSpan: 1,
            },
            { key: "joining_date", label: "Joining Date", type: "date", colSpan: 1 },
            {
              key: "employment_type",
              label: "Employment Type",
              type: "select",
              options: ["full-time", "part-time", "contract", "intern"],
              colSpan: 1,
            },
          ],
        },
        {
          title: "Contact Information",
          fields: [
            { key: "phone_number", label: "Phone Number", type: "tel", required: true, colSpan: 1 },
            { key: "email_id", label: "Email ID", type: "email", required: true, colSpan: 1 },
            { key: "emergency_contact_no", label: "Emergency Phone", type: "tel", colSpan: 2 },
          ],
        },
        {
          title: "Address Details",
          fields: [
            { key: "address_line1", label: "Address Line 1", type: "text", required: true, colSpan: 2 },
            { key: "address_line2", label: "Address Line 2", type: "text", colSpan: 2 },
            { key: "city", label: "City", type: "text", required: true, colSpan: 1 },
            { key: "state", label: "State", type: "text", required: true, colSpan: 1 },
            { key: "postal_code", label: "Postal Code", type: "text", required: true, colSpan: 1 },
            { key: "country", label: "Country", type: "text", defaultValue: "India", colSpan: 1 },
          ],
        },
        {
          title: "Bank Details",
          fields: [
            { key: "account_holder_name", label: "Account Holder Name", type: "text", required: true, colSpan: 1 },
            { key: "bank_name", label: "Bank Name", type: "text", required: true, colSpan: 1 },
            { key: "account_number", label: "Account Number", type: "text", required: true, colSpan: 1 },
            { key: "ifsc_code", label: "IFSC Code", type: "text", required: true, colSpan: 1 },
            { key: "branch_name", label: "Branch Name", type: "text", required: true, colSpan: 1 },
          ],
        },
      ],
    },
  };

  const config = FIELD_CONFIGS[entityType] || FIELD_CONFIGS.patient;

  useEffect(
    function () {
      if (data) {
        setFormData(
          Object.assign({}, data, {
            role: typeof data.role === "string"
              ? data.role.split(",").map(function (r) {
                  return { label: r.trim(), value: r.trim() };
                })
              : (Array.isArray(data.role) ? data.role : []),
          })
        );
      }
      return function () {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
      };
    },
    [data, previewUrl]
  );

  useEffect(function () {
    var getRoles = async function () {
      try {
        var results = await Promise.all([
          masterDataAPI.getAllRoles(hospital_id),
          masterDataAPI.getAllDesignations(hospital_id),
          masterDataAPI.getAllDepartments(hospital_id),
          specializationAPI.getSpecializations(hospital_id),
          axios.get(
            import.meta.env.VITE_API_URL +
              "/qualifications?hospital_id=" +
              hospital_id
          ),
        ]);
        setRoles(extractData(results[0].data.roles, "role"));
        setDesignations(extractData(results[1].data.designations, "designation"));
        setDepartments(extractData(results[2].data.departments, "department"));
        setSpecializations(extractData(results[3].data.data, "name"));
        setQualifications(
          extractData(results[4].data.qualifications, "qualification_name")
        );
      } catch (error) {
        console.error(error);
      }
    };
    getRoles();
  }, []);

  var handleInputChange = function (key, value) {
    setFormData(function (prev) {
      var updated = Object.assign({}, prev);
      updated[key] = value;
      return updated;
    });
    if (key === "date_of_birth") {
      setFormData(function (prev) {
        var updated = Object.assign({}, prev);
        updated.age = calculateAge(value);
        return updated;
      });
    }
    if (errors[key]) {
      setErrors(function (prev) {
        var updated = Object.assign({}, prev);
        updated[key] = null;
        return updated;
      });
    }
  };

  var validateForm = function () {
    var newErrors = {};
    config.sections.forEach(function (section) {
      section.fields.forEach(function (field) {
        if (field.required) {
          var value = formData[field.key];
          if (
            value === undefined ||
            value === null ||
            (typeof value === "string" && value.trim() === "")
          ) {
            newErrors[field.key] = field.label + " is required";
          }
        }
        if (field.type === "email" && formData[field.key]) {
          var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(formData[field.key])) {
            newErrors[field.key] = "Please enter a valid email";
          }
        }
      });
    });
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  var handleFileChange = function (event) {
    var file = event.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  var handleSignatureChange = function (event) {
    var file = event.target.files[0];
    if (file) {
      setSelectedSignature(file);
      setSignaturePreviewUrl(URL.createObjectURL(file));
    }
  };

  var handleSave = async function () {
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields correctly.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      return;
    }
    setIsSaving(true);
    try {
      var idToSend =
        entityType === "patient" ? formData.patient_id : formData.employee_id;
      var payload = Object.assign({}, formData);
      if (Array.isArray(formData.role)) {
        payload.role = formData.role
          .map(function (r) {
            return typeof r === 'object' && r ? r.value : r;
          })
          .join(",");
      }

      if (selectedFile || selectedSignature) {
        var dataToSave = Object.assign({}, payload);
        if (selectedFile) dataToSave.photo = selectedFile;
        if (selectedSignature) dataToSave.signature = selectedSignature;
        var submitData = new FormData();
        Object.keys(dataToSave).forEach(function (key) {
          if (
            dataToSave[key] !== null &&
            dataToSave[key] !== undefined &&
            dataToSave[key] !== ""
          ) {
            submitData.append(key, dataToSave[key]);
          }
        });
        await onSave(idToSend, submitData);
      } else {
        await onSave(idToSend, payload);
      }
      onClose();
    } catch (error) {
      toast({
        title: "Error",
        description: error.response && error.response.data && error.response.data.message
          ? error.response.data.message
          : "Failed to save changes",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setIsSaving(false);
    }
  };

  var renderField = function (field) {
    var value = formData[field.key] || field.defaultValue || "";
    var error = errors[field.key];

    var inputStyles = {
      bg: "#fafbfc",
      border: "1px solid #e8ecf1",
      borderRadius: "6px",
      fontSize: "13px",
      color: "#2c3e50",
      h: "34px",
      _hover: { borderColor: "#d0d5dd" },
      _focus: {
        borderColor: "#1a73e8",
        boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
        bg: "white",
      },
    };

    var selectStyles = {
      bg: "#fafbfc",
      border: "1px solid #e8ecf1",
      borderRadius: "6px",
      fontSize: "13px",
      color: "#2c3e50",
      h: "34px",
      _hover: { borderColor: "#d0d5dd" },
      _focus: {
        borderColor: "#1a73e8",
        boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
      },
    };

    return (
      <GridItem key={field.key} colSpan={field.colSpan || 1}>
        <FormControl isRequired={field.required} isInvalid={!!error}>
          <FormLabel
            fontSize="13px"
            fontWeight="500"
            color="#7f8c9b"
            mb="6px"
          >
            {field.label}
          </FormLabel>

          {field.type === "checks" ? (
            <Flex wrap="wrap" gap={3}>
              {(field.options || []).filter(function (n) { return typeof n === "string" && n !== formData.specialization; }).map(function (n) {
                var picked = String(formData[field.key] || "").split(",").filter(Boolean);
                return (
                  <Checkbox key={n} size="sm" isChecked={picked.includes(n)}
                    onChange={function (e) { handleInputChange(field.key, (e.target.checked ? picked.concat(n) : picked.filter(function (x) { return x !== n; })).join(",")); }}>
                    {n}
                  </Checkbox>
                );
              })}
            </Flex>
          ) : field.type === "select" ? (
            <Select
              value={value}
              onChange={function (e) {
                handleInputChange(field.key, e.target.value);
              }}
              placeholder={"Select " + field.label}
              sx={selectStyles}
            >
              {field.options &&
                field.options.map(function (option, idx) {
                  if (typeof option === "string") {
                    return (
                      <option key={idx} value={option}>
                        {option}
                      </option>
                    );
                  }
                  return (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  );
                })}
            </Select>
          ) : field.type === "multiselect" ? (
            <Box
              borderRadius="6px"
              bg="white"
              _focusWithin={{
                borderColor: "#1a73e8",
                boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
              }}
            >
              <MultiSelect
                options={roles}
                value={value}
                onChange={function (selected) {
                  handleInputChange(field.key, selected);
                }}
                placeholder={"Select " + field.label}
                size="lg"
              />
            </Box>
          ) : field.type === "textarea" ? (
            <Textarea
              value={value}
              onChange={function (e) {
                handleInputChange(field.key, e.target.value);
              }}
              placeholder={field.placeholder}
              bg="#fafbfc"
              border="1px solid #e8ecf1"
              borderRadius="6px"
              fontSize="13px"
              color="#2c3e50"
              _hover={{ borderColor: "#d0d5dd" }}
              _focus={{
                borderColor: "#1a73e8",
                boxShadow: "0 0 0 2px rgba(26,115,232,0.12)",
                bg: "white",
              }}
              rows={3}
            />
          ) : field.type === "UI" ? (
            <HStack spacing={4}>
              <input
                type="file"
                id="signature-upload"
                accept="image/*"
                onChange={handleSignatureChange}
                style={{ display: "none" }}
              />
              <Box position="relative" cursor="pointer">
                <Avatar
                  size="md"
                  src={
                    signaturePreviewUrl ||
                    (formData.signature_url
                      ? `${API_ORIGIN}/` + formData.signature_url
                      : undefined)
                  }
                  icon={<FaSignature />}
                  bg="#1a73e8"
                  color="white"
                  onClick={function () {
                    document.getElementById("signature-upload").click();
                  }}
                />
              </Box>
            </HStack>
          ) : (
            <Input
              type={field.type}
              value={
                field.type === "date" && value
                  ? new Date(value).toLocaleDateString("en-CA")
                  : value
              }
              isDisabled={
                field.disable ||
                (field.key === "age" &&
                  formData &&
                  formData.date_of_birth &&
                  formData.date_of_birth.trim() !== "")
              }
              onChange={function (e) {
                handleInputChange(field.key, e.target.value);
              }}
              placeholder={field.placeholder || "Enter " + field.label}
              sx={inputStyles}
            />
          )}

          {error && (
            <Text color="var(--hx-danger)" fontSize="13px" mt="4px">
              {error}
            </Text>
          )}
        </FormControl>
      </GridItem>
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size="xl">
      <ModalOverlay bg="rgba(0,0,0,0.3)" />

      <ModalContent
        className={entityType === "patient" ? "pt-editor" : undefined}
        bg="white"
        borderRadius="12px"
        boxShadow="0 16px 48px rgba(0,0,0,0.18)"
        border="1px solid #e8ecf1"
        maxW="960px"
        w="calc(100% - 48px)"
        maxH="calc(100vh - 80px)"
        my="auto"
        overflow="hidden"
      >
        {/* Header */}
        <Flex
          px="24px"
          py="16px"
          borderBottom="1px solid #e8ecf1"
          align="center"
          gap="14px"
          flexShrink={0}
        >
          {formData.first_name && (
            <Avatar
              size="sm"
              src={
                previewUrl ||
                (formData.photo_url
                  ? `${API_ORIGIN}/` + formData.photo_url
                  : undefined)
              }
              name={formData.first_name + " " + formData.last_name}
              bg="#1a73e8"
              color="white"
              flexShrink={0}
            />
          )}

          <Box flex="1" minW="0">
            <Text
              fontSize="15px"
              fontWeight="600"
              color="#2c3e50"
              lineHeight="1.3"
              noOfLines={1}
            >
              {config.title}
            </Text>
            {formData.first_name && (
              <Text fontSize="13px" color="var(--hx-muted)" lineHeight="1.3" mt="2px">
                {formData.first_name + " " + formData.last_name}
              </Text>
            )}
          </Box>

          {formData.first_name && (
            <Text
              fontSize="13px"
              fontWeight="500"
              color="#7f8c9b"
              bg="#f0f2f5"
              borderRadius="4px"
              px="8px"
              py="3px"
              flexShrink={0}
            >
              Editing
            </Text>
          )}

          <ModalCloseButton
            position="static"
            size="sm"
            w="28px"
            h="28px"
            ml="8px"
            color="#7f8c9b"
            borderRadius="6px"
            _hover={{ bg: "#f5f7fa", color: "#2c3e50" }}
          />
        </Flex>

        {/* Body */}
        <Box
          px="24px"
          py="20px"
          overflowY="auto"
          flex="1"
          sx={{
            "&::-webkit-scrollbar": { width: "5px" },
            "&::-webkit-scrollbar-track": { background: "transparent" },
            "&::-webkit-scrollbar-thumb": {
              background: "#d0d5dd",
              borderRadius: "3px",
            },
            "&::-webkit-scrollbar-thumb:hover": { background: "#b0b8c4" },
          }}
        >
          {isLoading ? (
            <Flex justify="center" align="center" h="300px">
              <VStack spacing={3}>
                <Box
                  w="24px"
                  h="24px"
                  border="2.5px solid #e8ecf1"
                  borderTopColor="#1a73e8"
                  borderRadius="50%"
                  animation="espin 0.6s linear infinite"
                  sx={{
                    "@keyframes espin": {
                      to: { transform: "rotate(360deg)" },
                    },
                  }}
                />
                <Text fontSize="13px" color="var(--hx-muted)">
                  Loading data…
                </Text>
              </VStack>
            </Flex>
          ) : (
            <VStack spacing="12px" align="stretch">
              {/* Photo upload row */}
              {formData.first_name && (
                <Flex
                  px="14px"
                  py="10px"
                  bg="#f8f9fb"
                  borderRadius="8px"
                  border="1px solid #e8ecf1"
                  align="center"
                  gap="12px"
                >
                  <input
                    type="file"
                    id="photo-upload"
                    accept="image/*"
                    onChange={handleFileChange}
                    style={{ display: "none" }}
                  />
                  <Avatar
                    size="md"
                    src={
                      previewUrl ||
                      (formData.photo_url
                        ? `${API_ORIGIN}/` + formData.photo_url
                        : undefined)
                    }
                    name={formData.first_name + " " + formData.last_name}
                    bg="#1a73e8"
                    color="white"
                    cursor="pointer"
                    onClick={function () {
                      document.getElementById("photo-upload").click();
                    }}
                  />
                  <Box>
                    <Text fontSize="13px" fontWeight="500" color="var(--hx-ink-2)">
                      {formData.first_name + " " + formData.last_name}
                    </Text>
                    <Text
                      fontSize="13px"
                      color="#1a73e8"
                      cursor="pointer"
                      onClick={function () {
                        document.getElementById("photo-upload").click();
                      }}
                      _hover={{ textDecoration: "underline" }}
                    >
                      Change photo
                    </Text>
                  </Box>
                </Flex>
              )}

              {/* Form sections */}
              <Accordion allowMultiple defaultIndex={[0]}>
                {config.sections.map(function (section, sectionIndex) {
                  return (
                    <AccordionItem
                      key={section.title}
                      border="1px solid #e8ecf1"
                      borderRadius="8px"
                      mb="8px"
                      _hover={{ borderColor: "#d0d5dd" }}
                    >
                      <AccordionButton
                        _hover={{ bg: "#f8f9fb" }}
                        borderRadius="8px"
                        py="10px"
                        px="16px"
                      >
                        <Text
                          fontSize="13px"
                          fontWeight="600"
                          color="#5f6b7a"


                          flex="1"
                          textAlign="left"
                        >
                          {section.title}
                        </Text>
                        <AccordionIcon color="#b0b8c4" />
                      </AccordionButton>

                      <AccordionPanel pb="16px" px="16px">
                        <Grid templateColumns="repeat(2, 1fr)" gap="12px">
                          {section.fields.map(renderField)}
                        </Grid>
                      </AccordionPanel>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </VStack>
          )}
        </Box>

        {/* Footer */}
        <Flex
          px="24px"
          py="14px"
          borderTop="1px solid #e8ecf1"
          justify="flex-end"
          gap="10px"
          flexShrink={0}
        >
          <Button
            variant="outline"
            onClick={onClose}
            size="sm"
            h="32px"
            px="16px"
            borderRadius="6px"
            fontSize="13px"
            fontWeight="500"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            isDisabled={isSaving}
            _hover={{ bg: "#f5f7fa" }}
          >
            Cancel
          </Button>
          <Button
            bg="#1a73e8"
            color="white"
            size="sm"
            h="32px"
            px="16px"
            borderRadius="6px"
            fontSize="13px"
            fontWeight="500"
            _hover={{ bg: "#1557b0" }}
            _active={{ bg: "#0d47a1" }}
            onClick={handleSave}
            isDisabled={isSaving}
          >
            {isSaving ? "Saving…" : "Save Changes"}
          </Button>
        </Flex>
      </ModalContent>
    </Modal>
  );
}

export default EditFormModal;