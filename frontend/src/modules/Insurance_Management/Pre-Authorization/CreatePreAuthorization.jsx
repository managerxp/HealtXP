import React, { useState, useEffect } from "react";
import {
  Box,
  Container,
  Heading,
  Text,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Button,
  VStack,
  HStack,
  useToast,
  IconButton,
  Progress,
  Flex,
  Alert,
  AlertIcon,
  Badge,
  Grid,
  GridItem,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Select,
  useColorModeValue,
} from "@chakra-ui/react";
import {
  AttachmentIcon,
  TimeIcon,
  DeleteIcon,
  ArrowBackIcon,
  CheckCircleIcon,
} from "@chakra-ui/icons";
import { useNavigate } from "react-router-dom";
import ReactSelect from "react-select";
import { PreAuthAPI, PreAuthDocumentAPI, InsuranceMasterAPI, InsurancePlanAPI } from "../../../utils/api";
import { patientAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";

const CreatePreAuthorization = () => {
  // All hooks must be called at the top level, unconditionally
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Color mode values - all called at the top level
  const bgColor = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const textColor = useColorModeValue("gray.800", "white");
  const mutedColor = useColorModeValue("gray.600", "gray.400");
  const dropzoneBg = useColorModeValue("gray.50", "gray.700");
  const dropzoneHoverBg = useColorModeValue("blue.50", "gray.600");
  const fileItemBg = useColorModeValue("gray.50", "gray.700");

  const [patients, setPatients] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [plans, setPlans] = useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({});
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [selectedPatient, setSelectedPatient] = useState(null);

  const [formData, setFormData] = useState({
    patient_id: "",
    admission_id: "",
    insurance_id: "",
    plan_id: "",
    handled_by_type: "",
    handler_name: "",
    diagnosis: "",
    proposed_treatment: "",
    estimated_amount: ""
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadPatients();
    loadCompanies();
  }, []);

  const loadPatients = async () => {
    try {
      const res = await patientAPI.getAllPatients();
      setPatients(res.data.patients || []);
    } catch (error) {
      toast({ title: "Failed to load patients", status: "error", duration: 3000 });
    }
  };

  const loadCompanies = async () => {
    try {
      const res = await InsuranceMasterAPI.getAllInsurances();
      setCompanies(res.data.data || []);
    } catch (error) {
      toast({ title: "Failed to load insurance companies", status: "error", duration: 3000 });
    }
  };

  const loadPlans = async (insuranceId) => {
    if (!insuranceId) return;
    try {
      const res = await InsurancePlanAPI.getPlansByInsuranceId(insuranceId);
      setPlans(res.data.data || []);
    } catch (error) {
      toast({ title: "Failed to load plans", status: "error", duration: 3000 });
    }
  };

  const resetForm = () => {
    setFormData({
      patient_id: "",
      admission_id: "",
      insurance_id: "",
      plan_id: "",
      handled_by_type: "",
      handler_name: "",
      diagnosis: "",
      proposed_treatment: "",
      estimated_amount: ""
    });
    setSelectedPatient(null);
    setSelectedCompany(null);
    setSelectedPlan(null);
    setFiles([]);
    setErrors({});
    setSuccess(false);
    setUploadProgress({});
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.patient_id) newErrors.patient_id = "Patient is required";
    if (!formData.admission_id) newErrors.admission_id = "Admission ID is required";
    if (!formData.insurance_id) newErrors.insurance_id = "Insurance company is required";
    if (!formData.plan_id) newErrors.plan_id = "Plan is required";
    if (!formData.diagnosis) newErrors.diagnosis = "Diagnosis is required";
    if (!formData.proposed_treatment) newErrors.proposed_treatment = "Treatment is required";
    if (!formData.estimated_amount) newErrors.estimated_amount = "Amount is required";
    else if (Number(formData.estimated_amount) <= 0) {
      newErrors.estimated_amount = "Amount must be greater than 0";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleFileChange = (e) => {
    const newFiles = Array.from(e.target.files);
    setFiles(prev => [...prev, ...newFiles]);
    e.target.value = '';
  };

  const removeFile = (index) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSaveDraft = async () => {
    if (!validate()) {
      toast({ 
        title: "Validation Error", 
        description: "Please fill all required fields", 
        status: "warning", 
        duration: 3000 
      });
      return;
    }

    setLoading(true);
    setSuccess(false);
    
    try {
      if (files.length > 0) {
        files.forEach(file => {
          setUploadProgress(prev => ({ ...prev, [file.name]: 0 }));
        });

        const interval = setInterval(() => {
          setUploadProgress(prev => {
            const newProgress = {};
            files.forEach(file => {
              newProgress[file.name] = Math.min((prev[file.name] || 0) + 10, 90);
            });
            return newProgress;
          });
        }, 200);
      }

      const res = await PreAuthAPI.createDraft({
        ...formData,
        created_by: user.id,
        status: "DRAFT"
      });

      const preauthId = res.data.data.preauth_id;

      if (files.length > 0) {
        const fd = new FormData();
        fd.append("preauth_id", preauthId);
        fd.append("uploaded_by", user.id);
        files.forEach(f => fd.append("documents", f));
        
        await PreAuthDocumentAPI.upload(fd);
        
        files.forEach(file => {
          setUploadProgress(prev => ({ ...prev, [file.name]: 100 }));
        });
        
        setTimeout(() => {
          setUploadProgress({});
        }, 1000);
      }

      setSuccess(true);
      
      toast({ 
        title: "Success!", 
        description: "Draft created successfully", 
        status: "success", 
        duration: 3000 
      });
      
      // Reset form after 2 seconds to show success state
      setTimeout(() => {
        resetForm();
      }, 2000);

    } catch (err) {
      toast({ 
        title: "Failed to create draft", 
        description: err.response?.data?.message || "Something went wrong",
        status: "error", 
        duration: 4000 
      });
      setSuccess(false);
    } finally {
      setLoading(false);
    }
  };

  // React Select custom styles
  const selectStyles = {
    control: (provided, state) => ({
      ...provided,
      borderColor: state.isFocused ? "#3182CE" : "#E5E5E5",
      borderRadius: "8px",
      minHeight: "42px",
      boxShadow: state.isFocused ? "0 0 0 1px #3182CE" : "none",
      "&:hover": {
        borderColor: "#CBD5E0"
      },
      width: "100%"
    }),
    menu: (provided) => ({
      ...provided,
      borderRadius: "8px",
      boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)",
      zIndex: 9999
    }),
    option: (provided, state) => ({
      ...provided,
      backgroundColor: state.isSelected ? "#3182CE" : state.isFocused ? "#EBF8FF" : "white",
      color: state.isSelected ? "white" : "#1A202C",
      fontSize: "14px",
      padding: "10px 12px",
      cursor: "pointer"
    }),
    placeholder: (provided) => ({
      ...provided,
      color: "#A0AEC0",
      fontSize: "14px"
    }),
    singleValue: (provided) => ({
      ...provided,
      fontSize: "14px"
    })
  };

  return (
    <Box bg={bgColor} minH="100vh">
      <Container maxW="1200px" py={{ base: 4, md: 8 }} px={{ base: 4, md: 6 }}>
        {/* Header */}
        <Flex 
          direction={{ base: "column", sm: "row" }} 
          justify="space-between" 
          align={{ base: "start", sm: "center" }} 
          mb={6}
          gap={4}
        >
          <HStack spacing={4} w={{ base: "100%", sm: "auto" }}>
            <IconButton
              icon={<ArrowBackIcon />}
              onClick={() => navigate(-1)}
              variant="ghost"
              size="sm"
              aria-label="Go back"
            />
            <Box>
              <Heading size="lg" color={textColor} fontWeight="semibold">
                Create Pre-Authorization
              </Heading>
              <Text fontSize="sm" color={mutedColor} mt={1}>
                Fill in the details to create a new pre-authorization request
              </Text>
            </Box>
          </HStack>
          <Badge colorScheme="blue" px={3} py={1} borderRadius="full" fontSize="sm">
            New Request
          </Badge>
        </Flex>

        {/* Success Message */}
        {success && (
          <Alert status="success" mb={6} borderRadius="lg">
            <AlertIcon />
            <HStack justify="space-between" w="100%">
              <Text>Draft created successfully! Form will reset in 2 seconds...</Text>
              <Button size="sm" onClick={resetForm} leftIcon={<CheckCircleIcon />}>
                Reset Now
              </Button>
            </HStack>
          </Alert>
        )}

        {/* Main Form */}
        <VStack spacing={6} align="stretch">
          {/* Patient Information Card */}
          <Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="xl" borderWidth="1px" borderColor={borderColor}>
            <HStack spacing={2} mb={5}>
              <Box w="4px" h="20px" bg="blue.500" borderRadius="full" />
              <Text fontSize="lg" fontWeight="semibold" color={textColor}>
                Patient Information
              </Text>
            </HStack>
            
            <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={4}>
              <GridItem>
                <FormControl isRequired isInvalid={!!errors.patient_id}>
                  <FormLabel fontSize="sm" color={mutedColor}>Select Patient</FormLabel>
                  <ReactSelect
                    options={patients.map(p => ({
                      value: p.patient_id,
                      label: `${p.first_name} ${p.last_name}`,
                      patient: p
                    }))}
                    value={selectedPatient}
                    onChange={(o) => {
                      setSelectedPatient(o);
                      setFormData({ ...formData, patient_id: o?.value || "" });
                      if (errors.patient_id) setErrors({ ...errors, patient_id: null });
                    }}
                    placeholder="Search patient by name or ID..."
                    isClearable
                    isSearchable
                    styles={selectStyles}
                    noOptionsMessage={() => "No patients found"}
                  />
                  {errors.patient_id && (
                    <Text fontSize="sm" color="red.500" mt={1}>{errors.patient_id}</Text>
                  )}
                </FormControl>
              </GridItem>

              <GridItem>
                <FormControl isRequired isInvalid={!!errors.admission_id}>
                  <FormLabel fontSize="sm" color={mutedColor}>Admission ID</FormLabel>
                  <Input
                    value={formData.admission_id}
                    onChange={(e) => {
                      setFormData({ ...formData, admission_id: e.target.value });
                      if (errors.admission_id) setErrors({ ...errors, admission_id: null });
                    }}
                    placeholder="e.g., IP-2024-001"
                    size="md"
                    bg={cardBg}
                    borderColor={borderColor}
                    _hover={{ borderColor: "gray.400" }}
                    _focus={{ borderColor: "blue.500", boxShadow: "0 0 0 1px blue.500" }}
                    width="100%"
                  />
                  {errors.admission_id && (
                    <Text fontSize="sm" color="red.500" mt={1}>{errors.admission_id}</Text>
                  )}
                </FormControl>
              </GridItem>
            </Grid>
          </Box>

          {/* Insurance Details Card */}
          <Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="xl" borderWidth="1px" borderColor={borderColor}>
            <HStack spacing={2} mb={5}>
              <Box w="4px" h="20px" bg="purple.500" borderRadius="full" />
              <Text fontSize="lg" fontWeight="semibold" color={textColor}>
                Insurance Details
              </Text>
            </HStack>

            <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4}>
              <GridItem>
                <FormControl isRequired isInvalid={!!errors.insurance_id}>
                  <FormLabel fontSize="sm" color={mutedColor}>Insurance Company</FormLabel>
                  <ReactSelect
                    options={companies.map(c => ({ 
                      value: c.insurance_id, 
                      label: c.company_name 
                    }))}
                    value={selectedCompany}
                    onChange={(o) => {
                      setSelectedCompany(o);
                      setFormData({ 
                        ...formData, 
                        insurance_id: o?.value || "",
                        plan_id: ""
                      });
                      setSelectedPlan(null);
                      if (o?.value) loadPlans(o.value);
                      if (errors.insurance_id) setErrors({ ...errors, insurance_id: null });
                    }}
                    placeholder="Search company..."
                    isClearable
                    isSearchable
                    styles={selectStyles}
                  />
                  {errors.insurance_id && (
                    <Text fontSize="sm" color="red.500" mt={1}>{errors.insurance_id}</Text>
                  )}
                </FormControl>
              </GridItem>

              <GridItem>
                <FormControl isRequired isInvalid={!!errors.plan_id}>
                  <FormLabel fontSize="sm" color={mutedColor}>Insurance Plan</FormLabel>
                  <ReactSelect
                    options={plans.map(p => ({ 
                      value: p.plan_id, 
                      label: p.plan_name 
                    }))}
                    value={selectedPlan}
                    onChange={(o) => {
                      setSelectedPlan(o);
                      setFormData({ ...formData, plan_id: o?.value || "" });
                      if (errors.plan_id) setErrors({ ...errors, plan_id: null });
                    }}
                    placeholder={selectedCompany ? "Select plan..." : "Select company first"}
                    isClearable
                    isSearchable
                    isDisabled={!selectedCompany}
                    styles={{
                      ...selectStyles,
                      control: (provided, state) => ({
                        ...selectStyles.control(provided, state),
                        backgroundColor: !selectedCompany ? "#F7FAFC" : "white",
                        cursor: !selectedCompany ? "not-allowed" : "default"
                      })
                    }}
                  />
                  {errors.plan_id && (
                    <Text fontSize="sm" color="red.500" mt={1}>{errors.plan_id}</Text>
                  )}
                </FormControl>
              </GridItem>

              <GridItem>
                <FormControl>
                  <FormLabel fontSize="sm" color={mutedColor}>Handler Type</FormLabel>
                  <Select
                    placeholder="Select type"
                    value={formData.handled_by_type}
                    onChange={(e) => setFormData({ ...formData, handled_by_type: e.target.value })}
                    bg={cardBg}
                    borderColor={borderColor}
                    _hover={{ borderColor: "gray.400" }}
                    width="100%"
                  >
                    <option value="TPA">TPA</option>
                    <option value="INSURANCE">Insurance Company</option>
                    <option value="EMAIL">Email</option>
                  </Select>
                </FormControl>
              </GridItem>

              <GridItem>
                <FormControl>
                  <FormLabel fontSize="sm" color={mutedColor}>Handler Name</FormLabel>
                  <Input
                    value={formData.handler_name}
                    onChange={(e) => setFormData({ ...formData, handler_name: e.target.value })}
                    placeholder="Optional"
                    bg={cardBg}
                    borderColor={borderColor}
                    _hover={{ borderColor: "gray.400" }}
                    width="100%"
                  />
                </FormControl>
              </GridItem>
            </Grid>
          </Box>

          {/* Medical Details Card */}
          <Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="xl" borderWidth="1px" borderColor={borderColor}>
            <HStack spacing={2} mb={5}>
              <Box w="4px" h="20px" bg="green.500" borderRadius="full" />
              <Text fontSize="lg" fontWeight="semibold" color={textColor}>
                Medical Information
              </Text>
            </HStack>

            <VStack spacing={4} align="stretch">
              <FormControl isRequired isInvalid={!!errors.diagnosis}>
                <FormLabel fontSize="sm" color={mutedColor}>Diagnosis</FormLabel>
                <Textarea
                  value={formData.diagnosis}
                  onChange={(e) => {
                    setFormData({ ...formData, diagnosis: e.target.value });
                    if (errors.diagnosis) setErrors({ ...errors, diagnosis: null });
                  }}
                  placeholder="Enter primary diagnosis and any relevant details..."
                  rows={3}
                  bg={cardBg}
                  borderColor={borderColor}
                  _hover={{ borderColor: "gray.400" }}
                  _focus={{ borderColor: "green.500", boxShadow: "0 0 0 1px green.500" }}
                  resize="vertical"
                  width="100%"
                />
                {errors.diagnosis && (
                  <Text fontSize="sm" color="red.500" mt={1}>{errors.diagnosis}</Text>
                )}
              </FormControl>

              <FormControl isRequired isInvalid={!!errors.proposed_treatment}>
                <FormLabel fontSize="sm" color={mutedColor}>Proposed Treatment</FormLabel>
                <Textarea
                  value={formData.proposed_treatment}
                  onChange={(e) => {
                    setFormData({ ...formData, proposed_treatment: e.target.value });
                    if (errors.proposed_treatment) setErrors({ ...errors, proposed_treatment: null });
                  }}
                  placeholder="Describe the proposed treatment plan..."
                  rows={3}
                  bg={cardBg}
                  borderColor={borderColor}
                  _hover={{ borderColor: "gray.400" }}
                  _focus={{ borderColor: "green.500", boxShadow: "0 0 0 1px green.500" }}
                  resize="vertical"
                  width="100%"
                />
                {errors.proposed_treatment && (
                  <Text fontSize="sm" color="red.500" mt={1}>{errors.proposed_treatment}</Text>
                )}
              </FormControl>

              <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={4}>
                <GridItem>
                  <FormControl isRequired isInvalid={!!errors.estimated_amount}>
                    <FormLabel fontSize="sm" color={mutedColor}>Estimated Amount (₹)</FormLabel>
                    <NumberInput
                      value={formData.estimated_amount}
                      onChange={(value) => {
                        setFormData({ ...formData, estimated_amount: value });
                        if (errors.estimated_amount) setErrors({ ...errors, estimated_amount: null });
                      }}
                      min={0}
                      precision={2}
                      size="md"
                      width="100%"
                    >
                      <NumberInputField 
                        placeholder="Enter amount"
                        bg={cardBg}
                        borderColor={borderColor}
                        _hover={{ borderColor: "gray.400" }}
                        _focus={{ borderColor: "green.500", boxShadow: "0 0 0 1px green.500" }}
                      />
                      <NumberInputStepper>
                        <NumberIncrementStepper borderColor={borderColor} />
                        <NumberDecrementStepper borderColor={borderColor} />
                      </NumberInputStepper>
                    </NumberInput>
                    {errors.estimated_amount && (
                      <Text fontSize="sm" color="red.500" mt={1}>{errors.estimated_amount}</Text>
                    )}
                  </FormControl>
                </GridItem>
              </Grid>
            </VStack>
          </Box>

          {/* Documents Card */}
          <Box bg={cardBg} p={{ base: 4, md: 6 }} borderRadius="xl" borderWidth="1px" borderColor={borderColor}>
            <HStack spacing={2} mb={5}>
              <Box w="4px" h="20px" bg="orange.500" borderRadius="full" />
              <Text fontSize="lg" fontWeight="semibold" color={textColor}>
                Supporting Documents
              </Text>
              {files.length > 0 && (
                <Badge colorScheme="orange" ml={2} borderRadius="full">
                  {files.length} selected
                </Badge>
              )}
            </HStack>

            <VStack spacing={4} align="stretch">
              {/* Upload Area */}
              <Box
                border="2px dashed"
                borderColor={borderColor}
                borderRadius="lg"
                p={6}
                textAlign="center"
                bg={dropzoneBg}
                cursor="pointer"
                onClick={() => document.getElementById('file-upload').click()}
                _hover={{ borderColor: "blue.500", bg: dropzoneHoverBg }}
                transition="all 0.2s"
                width="100%"
              >
                <input
                  type="file"
                  id="file-upload"
                  multiple
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                />
                <AttachmentIcon color={mutedColor} boxSize={6} mb={3} />
                <Text fontSize="sm" fontWeight="medium" color={textColor}>
                  Click to upload documents
                </Text>
                <Text fontSize="sm" color={mutedColor} mt={1}>
                  PDF, Images, DOC (Max 10MB each)
                </Text>
              </Box>

              {/* File List */}
              {files.length > 0 && (
                <Box borderWidth="1px" borderColor={borderColor} borderRadius="lg" p={4} width="100%">
                  <Flex justify="space-between" align="center" mb={3} direction={{ base: "column", sm: "row" }} gap={2}>
                    <Text fontSize="sm" fontWeight="medium" color={textColor}>
                      Selected Files
                    </Text>
                    <Button
                      size="xs"
                      variant="ghost"
                      colorScheme="red"
                      onClick={() => setFiles([])}
                    >
                      Clear all
                    </Button>
                  </Flex>
                  <VStack spacing={2} align="stretch" maxH="200px" overflowY="auto">
                    {files.map((file, index) => (
                      <Flex 
                        key={index} 
                        justify="space-between" 
                        align="center" 
                        p={2} 
                        bg={fileItemBg} 
                        borderRadius="md"
                        direction={{ base: "column", sm: "row" }}
                        gap={2}
                      >
                        <HStack spacing={3} flex={1} minW={0} width="100%">
                          <AttachmentIcon color="blue.500" boxSize={3} flexShrink={0} />
                          <Text fontSize="sm" isTruncated maxW={{ base: "150px", md: "250px" }} color={textColor}>
                            {file.name}
                          </Text>
                          <Text fontSize="sm" color={mutedColor} flexShrink={0}>
                            ({(file.size / 1024 / 1024).toFixed(2)} MB)
                          </Text>
                        </HStack>
                        {uploadProgress[file.name] ? (
                          <Progress 
                            value={uploadProgress[file.name]} 
                            size="xs" 
                            width={{ base: "100%", sm: "60px" }} 
                            colorScheme="blue" 
                            borderRadius="full"
                          />
                        ) : (
                          <IconButton
                            icon={<DeleteIcon />}
                            size="xs"
                            variant="ghost"
                            colorScheme="red"
                            onClick={() => removeFile(index)}
                            flexShrink={0}
                          />
                        )}
                      </Flex>
                    ))}
                  </VStack>
                </Box>
              )}
            </VStack>
          </Box>

          {/* Action Buttons */}
          <Flex 
            direction={{ base: "column", sm: "row" }} 
            justify="space-between" 
            align={{ base: "stretch", sm: "center" }} 
            pt={4}
            gap={4}
          >
            <HStack spacing={3} direction={{ base: "column", sm: "row" }} width={{ base: "100%", sm: "auto" }}>
              <Button
                leftIcon={<TimeIcon />}
                colorScheme="blue"
                size="lg"
                onClick={handleSaveDraft}
                isLoading={loading}
                loadingText="Saving..."
                px={8}
                width={{ base: "100%", sm: "auto" }}
                isDisabled={success}
              >
                Save Draft
              </Button>
              <Button
                variant="ghost"
                size="lg"
                onClick={resetForm}
                width={{ base: "100%", sm: "auto" }}
              >
                Reset
              </Button>
            </HStack>
            
            {Object.keys(errors).length > 0 && (
              <Text fontSize="sm" color="red.500" textAlign={{ base: "center", sm: "right" }}>
                Please fill all required fields
              </Text>
            )}
          </Flex>
        </VStack>
      </Container>
    </Box>
  );
};

export default CreatePreAuthorization;