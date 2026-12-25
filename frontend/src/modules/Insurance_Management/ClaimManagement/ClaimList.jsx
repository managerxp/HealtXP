import React, { useState, useEffect } from "react";
import {
  Box,
  Container,
  Heading,
  Text,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  HStack,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  IconButton,
  Tooltip,
  useToast,
  Flex,
  Card,
  CardBody,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  FormControl,
  FormLabel,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Textarea,
  VStack,
  SimpleGrid,
  Select,
  Badge,
  Avatar,
  Divider,
  Tab,
  Tabs,
  TabList,
  TabPanels,
  TabPanel,
} from "@chakra-ui/react";
import {
  SearchIcon,
  EditIcon,
  AddIcon,
  DeleteIcon,
  RepeatIcon,
  DownloadIcon,
  CheckCircleIcon,
  TimeIcon,
} from "@chakra-ui/icons";
import { ClaimAPI, InsuranceMasterAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
import { format } from "date-fns";
import { NewClaimFromBill, ClaimSteps } from "./ClaimFlow";

const ClaimList = () => {
  const toast = useToast();
  const { user } = useAuth();
  const { isOpen, onOpen, onClose } = useDisclosure();
  
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [patients, setPatients] = useState([]);
  const [preauths, setPreauths] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [activeTab, setActiveTab] = useState(0);
  const [fromBill, setFromBill] = useState(false);
  const [stepsFor, setStepsFor] = useState(null);
  
  const [formData, setFormData] = useState({
    patient_id: "",
    patient_name: "",
    admission_id: "",
    preauth_id: "",
    insurance_id: "",
    insurance_name: "",
    tpa_name: "",
    claim_reference_no: "",
    total_bill_amount: "",
    claimed_amount: "",
    approved_amount: "",
    deduction_amount: "",
    payment_received_amount: "",
    payment_reference_no: "",
    payment_date: "",
    tds_amount: "",
    status: "SUBMITTED",
    remarks: "",
    created_by: user?.id || null,
    updated_by: null,
  });

  const [errors, setErrors] = useState({});

  // Status options
  const statusOptions = [
    { value: "SUBMITTED", label: "Submitted", color: "blue" },
    { value: "UNDER_REVIEW", label: "Under Review", color: "orange" },
    { value: "APPROVED", label: "Approved", color: "green" },
    { value: "PARTIALLY_APPROVED", label: "Partially Approved", color: "yellow" },
    { value: "REJECTED", label: "Rejected", color: "red" },
    { value: "PAID", label: "Paid", color: "purple" },
    { value: "SETTLED", label: "Settled", color: "teal" },
  ];

  // Load data
  useEffect(() => {
    loadClaims();
    loadDropdownData();
  }, []);

  const loadClaims = async () => {
    setLoading(true);
    try {
      const res = await ClaimAPI.getAllClaims();
      setClaims(res.data.data || []);
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to load claims",
        status: "error",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const loadDropdownData = async () => {
    try {
      const [patientsRes, companiesRes] = await Promise.all([
        ClaimAPI.getPatientsforClaims(),
        InsuranceMasterAPI.getAllInsurances()
      ]);
      
      setPatients(patientsRes.data.data || []);
      setCompanies(companiesRes.data.data || []);
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to load dropdown data",
        status: "error",
        duration: 3000,
      });
    }
  };

  const loadPreauths = async (patientId) => {
    if (!patientId) return;
    try {
      const res = await ClaimAPI.getPreAuthsByPatient(patientId);
      setPreauths(res.data.data || []);
    } catch (err) {
      console.error("Failed to load preauths:", err);
    }
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear error for this field
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: "" }));
    }

    // Auto-calculate net payable or validate approved amount
    if (field === 'approved_amount' || field === 'claimed_amount') {
      if (parseFloat(value) > parseFloat(formData.claimed_amount) && field === 'approved_amount') {
        setErrors(prev => ({ 
          ...prev, 
          approved_amount: "Approved amount cannot exceed claimed amount" 
        }));
      }
    }
  };

  const handlePatientSelect = (e) => {
    const patientId = e.target.value;
    const patient = patients.find(p => p.patient_id === Number(patientId));
    handleChange("patient_id", patientId);
    handleChange("patient_name", patient ? `${patient.first_name} ${patient.last_name}` : "");
    
    if (patientId) {
      loadPreauths(patientId);
    } else {
      setPreauths([]);
    }
  };

  const handlePreauthSelect = (e) => {
    const preauthId = e.target.value;
    handleChange("preauth_id", preauthId);
    
    const selectedPreauth = preauths.find(p => p.preauth_id === Number(preauthId));
    if (selectedPreauth) {
      // Auto-fill insurance from pre-auth
      handleChange("insurance_id", selectedPreauth.insurance_id);
      handleChange("insurance_name", selectedPreauth.company_name);
    }
  };

  const resetForm = () => {
    setFormData({
      patient_id: "",
      patient_name: "",
      admission_id: "",
      preauth_id: "",
      insurance_id: "",
      insurance_name: "",
      tpa_name: "",
      claim_reference_no: "",
      total_bill_amount: "",
      claimed_amount: "",
      approved_amount: "",
      deduction_amount: "",
      payment_received_amount: "",
      payment_reference_no: "",
      payment_date: "",
      tds_amount: "",
      status: "SUBMITTED",
      remarks: "",
      created_by: user?.id || null,
      updated_by: null,
    });
    setSelectedClaim(null);
    setPreauths([]);
    setErrors({});
    setActiveTab(0);
  };

  const openCreateModal = () => {
    resetForm();
    onOpen();
  };

  const openEditModal = (claim) => {
    setSelectedClaim(claim);
    setFormData({
      patient_id: claim.patient_id || "",
      patient_name: claim.patient_name || "",
      admission_id: claim.admission_id || "",
      preauth_id: claim.preauth_id || "",
      insurance_id: claim.insurance_id || "",
      insurance_name: claim.insurance_company || "",
      tpa_name: claim.tpa_name || "",
      claim_reference_no: claim.claim_reference_no || "",
      total_bill_amount: claim.total_bill_amount || "",
      claimed_amount: claim.claimed_amount || "",
      approved_amount: claim.approved_amount || "",
      deduction_amount: claim.deduction_amount || "",
      payment_received_amount: claim.payment_received_amount || "",
      payment_reference_no: claim.payment_reference_no || "",
      payment_date: claim.payment_date ? format(new Date(claim.payment_date), 'yyyy-MM-dd') : "",
      tds_amount: claim.tds_amount || "",
      status: claim.status || "SUBMITTED",
      remarks: claim.remarks || "",
      created_by: claim.created_by || user?.id || null,
      updated_by: user?.id || null,
    });
    
    if (claim.patient_id) {
      loadPreauths(claim.patient_id);
    }
    
    onOpen();
  };

  const validate = () => {
    const e = {};
    if (!formData.patient_id) e.patient_id = "Patient is required";
    if (!formData.admission_id) e.admission_id = "Admission ID is required";
    if (!formData.insurance_id) e.insurance_id = "Insurance company is required";
    if (!formData.claim_reference_no) e.claim_reference_no = "Claim reference no is required";
    if (!formData.total_bill_amount) e.total_bill_amount = "Total bill amount is required";
    if (!formData.claimed_amount) e.claimed_amount = "Claimed amount is required";
    
    // Validate approved amount doesn't exceed claimed amount
    if (parseFloat(formData.approved_amount || 0) > parseFloat(formData.claimed_amount || 0)) {
      e.approved_amount = "Approved amount cannot exceed claimed amount";
    }
    
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      // Prepare data for API
      const submitData = {
        ...formData,
        total_bill_amount: parseFloat(formData.total_bill_amount) || 0,
        claimed_amount: parseFloat(formData.claimed_amount) || 0,
        approved_amount: parseFloat(formData.approved_amount) || 0,
        deduction_amount: parseFloat(formData.deduction_amount) || 0,
        payment_received_amount: parseFloat(formData.payment_received_amount) || 0,
        tds_amount: parseFloat(formData.tds_amount) || 0,
        patient_id: parseInt(formData.patient_id),
        insurance_id: parseInt(formData.insurance_id),
        preauth_id: formData.preauth_id ? parseInt(formData.preauth_id) : null,
        payment_date: formData.payment_date || null,
      };

      // Remove unnecessary fields
      delete submitData.insurance_name;
      delete submitData.patient_name;

      if (selectedClaim) {
        console.log("Updating claim with data:", submitData);
        await ClaimAPI.updateClaim(selectedClaim.claim_id, submitData);
        
        toast({
          title: "Success",
          description: "Claim updated successfully",
          status: "success",
          duration: 3000,
        });
      } else {
        console.log("Creating new claim with data:", submitData);
        await ClaimAPI.createClaim(submitData);
        
        toast({
          title: "Success",
          description: "Claim created successfully",
          status: "success",
          duration: 3000,
        });
      }
      
      onClose();
      loadClaims();
      resetForm();
    } catch (err) {
      console.error("Submit error:", err);
      toast({
        title: "Error",
        description: err.response?.data?.message || "Failed to save claim",
        status: "error",
        duration: 4000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (claim) => {
    if (!window.confirm(`Delete claim #${claim.claim_id}?`)) return;
    
    try {
      await ClaimAPI.deleteClaim(claim.claim_id);
      toast({
        title: "Success",
        description: "Claim deleted successfully",
        status: "success",
        duration: 3000,
      });
      loadClaims();
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to delete claim",
        status: "error",
        duration: 3000,
      });
    }
  };

  const getStatusBadge = (status) => {
    const statusObj = statusOptions.find(s => s.value === status) || { label: status, color: "gray" };
    return (
      <Badge colorScheme={statusObj.color} px={2} py={1} borderRadius="full">
        {statusObj.label}
      </Badge>
    );
  };

  const exportToCSV = () => {
    const headers = [
      'Claim ID', 'Patient', 'Admission ID', 'PreAuth ID', 'Reference No', 
      'Insurance', 'TPA', 'Total Bill', 'Claimed', 'Approved', 'Deduction',
      'Payment Received', 'Payment Ref', 'Payment Date', 'TDS', 'Status'
    ];
    
    const csvData = filteredClaims.map(c => [
      c.claim_id,
      c.patient_name || '',
      c.admission_id,
      c.preauth_id || '',
      c.claim_reference_no || '',
      c.insurance_company || '',
      c.tpa_name || '',
      c.total_bill_amount || 0,
      c.claimed_amount || 0,
      c.approved_amount || 0,
      c.deduction_amount || 0,
      c.payment_received_amount || 0,
      c.payment_reference_no || '',
      c.payment_date ? format(new Date(c.payment_date), 'dd/MM/yyyy') : '',
      c.tds_amount || 0,
      c.status || '',
    ]);

    const csv = [headers, ...csvData].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `claims_${format(new Date(), 'yyyyMMdd')}.csv`;
    a.click();
    
    toast({
      title: "Exported",
      description: "Claims exported successfully",
      status: "success",
      duration: 2000,
    });
  };

  const filteredClaims = claims.filter(claim => {
    return claim.claim_reference_no?.toLowerCase().includes(searchTerm.toLowerCase()) ||
           claim.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
           claim.insurance_company?.toLowerCase().includes(searchTerm.toLowerCase()) ||
           claim.claim_id?.toString().includes(searchTerm) ||
           claim.status?.toLowerCase().includes(searchTerm.toLowerCase());
  });

  // Calculate summary totals
  const totalClaimed = filteredClaims.reduce((sum, c) => sum + (Number(c.claimed_amount) || 0), 0);
  const totalApproved = filteredClaims.reduce((sum, c) => sum + (Number(c.approved_amount) || 0), 0);
  const totalDeduction = filteredClaims.reduce((sum, c) => sum + (Number(c.deduction_amount) || 0), 0);
  const totalPaymentReceived = filteredClaims.reduce((sum, c) => sum + (Number(c.payment_received_amount) || 0), 0);
  const totalTDS = filteredClaims.reduce((sum, c) => sum + (Number(c.tds_amount) || 0), 0);

  return (
    <>
    <Box minH="100vh" bg="gray.50" py={8}>
      <Container maxW="container.xl">
        {/* Header */}
        <Flex justify="space-between" align="center" mb={8}>
          <Box>
            <Heading size="xl" color="gray.800" mb={2}>Claim Management</Heading>
            <Text color="gray.600">Track and manage insurance claims</Text>
          </Box>
          <HStack spacing={4}>
            <Tooltip label="Export to CSV">
              <IconButton
                icon={<DownloadIcon />}
                onClick={exportToCSV}
                variant="outline"
                size="lg"
              />
            </Tooltip>
            <Button colorScheme="blue" onClick={() => setFromBill(true)} size="lg" px={8}>
              New claim from bill
            </Button>
            <Button
              leftIcon={<AddIcon />}
              variant="outline"
              colorScheme="blue"
              onClick={openCreateModal}
              size="lg"
              px={8}
            >
              New Claim
            </Button>
          </HStack>
        </Flex>

        {/* Search Bar */}
        <Card mb={8} borderRadius="lg" boxShadow="sm">
          <CardBody>
            <HStack spacing={4}>
              <InputGroup size="lg">
                <InputLeftElement>
                  <SearchIcon color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search by claim ID, patient, insurance, reference, status..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  borderRadius="lg"
                  bg="white"
                />
                {searchTerm && (
                  <InputRightElement>
                    <IconButton
                      icon={<DeleteIcon />}
                      size="sm"
                      variant="ghost"
                      onClick={() => setSearchTerm("")}
                      aria-label="Clear search"
                    />
                  </InputRightElement>
                )}
              </InputGroup>
              <Tooltip label="Refresh">
                <IconButton
                  icon={<RepeatIcon />}
                  onClick={loadClaims}
                  variant="outline"
                  size="lg"
                  isLoading={loading}
                />
              </Tooltip>
            </HStack>
          </CardBody>
        </Card>

        {/* Summary Cards */}
        <SimpleGrid columns={{ base: 1, md: 5 }} spacing={4} mb={6}>
          <Card bg="blue.50" borderLeft="1px" borderLeftColor="blue.500">
            <CardBody>
              <Text fontSize="sm" color="blue.700">Total Claimed</Text>
              <Text fontSize="xl" fontWeight="bold" color="blue.700">
                ₹{totalClaimed.toLocaleString()}
              </Text>
            </CardBody>
          </Card>
          <Card bg="green.50" borderLeft="1px" borderLeftColor="green.500">
            <CardBody>
              <Text fontSize="sm" color="green.700">Total Approved</Text>
              <Text fontSize="xl" fontWeight="bold" color="green.700">
                ₹{totalApproved.toLocaleString()}
              </Text>
            </CardBody>
          </Card>
          <Card bg="red.50" borderLeft="1px" borderLeftColor="red.500">
            <CardBody>
              <Text fontSize="sm" color="red.700">Total Deduction</Text>
              <Text fontSize="xl" fontWeight="bold" color="red.700">
                ₹{totalDeduction.toLocaleString()}
              </Text>
            </CardBody>
          </Card>
          <Card bg="purple.50" borderLeft="1px" borderLeftColor="purple.500">
            <CardBody>
              <Text fontSize="sm" color="purple.700">Payment Received</Text>
              <Text fontSize="xl" fontWeight="bold" color="purple.700">
                ₹{totalPaymentReceived.toLocaleString()}
              </Text>
            </CardBody>
          </Card>
          <Card bg="orange.50" borderLeft="1px" borderLeftColor="orange.500">
            <CardBody>
              <Text fontSize="sm" color="orange.700">TDS</Text>
              <Text fontSize="xl" fontWeight="bold" color="orange.700">
                ₹{totalTDS.toLocaleString()}
              </Text>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* Claims Table */}
        <Card borderRadius="lg" boxShadow="sm" overflow="hidden">
          <Box overflowX="auto">
            <Table variant="simple">
              <Thead bg="gray.100">
                <Tr>
                  <Th>ID</Th>
                  <Th>Patient</Th>
                  <Th>Admission</Th>
                  <Th>Reference No</Th>
                  <Th>Insurance</Th>
                  <Th>Status</Th>
                  <Th isNumeric>Claimed</Th>
                  <Th isNumeric>Approved</Th>
                  <Th isNumeric>Payment</Th>
                  <Th>Payment Date</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {filteredClaims.length === 0 ? (
                  <Tr>
                    <Td colSpan={11} textAlign="center" py={12}>
                      <VStack spacing={3}>
                        <Text color="gray.500">No claims found</Text>
                        <Button
                          leftIcon={<AddIcon />}
                          colorScheme="blue"
                          size="sm"
                          onClick={openCreateModal}
                        >
                          Create your first claim
                        </Button>
                      </VStack>
                    </Td>
                  </Tr>
                ) : (
                  filteredClaims.map((claim) => (
                    <Tr 
                      key={claim.claim_id}
                      _hover={{ bg: 'gray.50', cursor: 'pointer' }}
                      onClick={() => openEditModal(claim)}
                    >
                      <Td fontWeight="medium">#{claim.claim_id}</Td>
                      <Td>
                        <HStack spacing={2}>
                          <Avatar size="xs" name={claim.patient_name} bg="blue.500" />
                          <Text>{claim.patient_name || '-'}</Text>
                        </HStack>
                      </Td>
                      <Td>{claim.admission_id}</Td>
                      <Td>
                        <Text fontFamily="mono" fontSize="sm">
                          {claim.claim_reference_no || '-'}
                        </Text>
                      </Td>
                      <Td>{claim.insurance_company || '-'}</Td>
                      <Td>{getStatusBadge(claim.status)}</Td>
                      <Td isNumeric fontWeight="bold" color="blue.600">
                        ₹{claim.claimed_amount?.toLocaleString() || 0}
                      </Td>
                      <Td isNumeric fontWeight="bold" color="green.600">
                        ₹{claim.approved_amount?.toLocaleString() || 0}
                      </Td>
                      <Td isNumeric fontWeight="bold" color="purple.600">
                        ₹{claim.payment_received_amount?.toLocaleString() || 0}
                      </Td>
                      <Td>
                        {claim.payment_date ? format(new Date(claim.payment_date), 'dd/MM/yyyy') : '-'}
                      </Td>
                      <Td onClick={(e) => e.stopPropagation()}>
                        <HStack spacing={2}>
                          <Button size="sm" colorScheme="blue" variant="outline" onClick={() => setStepsFor(claim)}>Steps</Button>
                          <Tooltip label="Edit">
                            <IconButton
                              icon={<EditIcon />}
                              size="sm"
                              variant="ghost"
                              colorScheme="blue"
                              onClick={() => openEditModal(claim)}
                            />
                          </Tooltip>
                          <Tooltip label="Delete">
                            <IconButton
                              icon={<DeleteIcon />}
                              size="sm"
                              variant="ghost"
                              colorScheme="red"
                              onClick={() => handleDelete(claim)}
                            />
                          </Tooltip>
                        </HStack>
                      </Td>
                    </Tr>
                  ))
                )}
              </Tbody>
            </Table>
          </Box>

          {/* Table Footer */}
          {filteredClaims.length > 0 && (
            <Flex
              justify="space-between"
              align="center"
              p={4}
              bg="gray.50"
              borderTop="1px"
              borderColor="gray.200"
            >
              <Text color="gray.600" fontSize="sm">
                Showing {filteredClaims.length} of {claims.length} claims
              </Text>
              <Text fontSize="sm" fontWeight="medium">
                Net Receivable: ₹{(totalApproved - totalPaymentReceived).toLocaleString()}
              </Text>
            </Flex>
          )}
        </Card>

        {/* Create/Edit Modal */}
        <Modal isOpen={isOpen} onClose={onClose} size="4xl" isCentered>
          <ModalOverlay bg="blackAlpha.300" />
          <ModalContent borderRadius="xl" maxH="90vh" overflowY="auto">
            <ModalHeader bg="blue.500" color="white" borderTopRadius="xl" py={5}>
              <HStack spacing={3}>
                {selectedClaim ? <EditIcon /> : <AddIcon />}
                <Text>{selectedClaim ? "Edit Claim" : "Create New Claim"}</Text>
              </HStack>
            </ModalHeader>
            
            <ModalBody py={6}>
              <Tabs isFitted variant="enclosed" index={activeTab} onChange={setActiveTab}>
                <TabList mb={4}>
                  <Tab>Claim Details</Tab>
                  <Tab>Insurance Decision</Tab>
                  <Tab>Payment & Settlement</Tab>
                </TabList>

                <TabPanels>
                  {/* Tab 1: Claim Details */}
                  <TabPanel>
                    <VStack spacing={5}>
                      <SimpleGrid columns={2} spacing={4} w="full">
                        <FormControl isRequired isInvalid={errors.patient_id}>
                          <FormLabel fontWeight="medium">Patient</FormLabel>
                          <Select
                            value={formData.patient_id}
                            onChange={handlePatientSelect}
                            placeholder="Select patient"
                            size="md"
                          >
                            {patients.map(p => (
                              <option key={p.patient_id} value={p.patient_id}>
                                {p.first_name} {p.last_name} {p.patient_id && `(ID: ${p.patient_id})`}
                              </option>
                            ))}
                          </Select>
                          {errors.patient_id && (
                            <Text fontSize="sm" color="red.500" mt={1}>{errors.patient_id}</Text>
                          )}
                        </FormControl>

                        <FormControl isRequired isInvalid={errors.admission_id}>
                          <FormLabel fontWeight="medium">Admission ID</FormLabel>
                          <Input
                            value={formData.admission_id}
                            onChange={(e) => handleChange("admission_id", e.target.value)}
                            placeholder="Enter admission ID"
                            size="md"
                          />
                          {errors.admission_id && (
                            <Text fontSize="sm" color="red.500" mt={1}>{errors.admission_id}</Text>
                          )}
                        </FormControl>

                        <FormControl>
                          <FormLabel fontWeight="medium">Pre-Authorization</FormLabel>
                          <Select
                            value={formData.preauth_id}
                            onChange={handlePreauthSelect}
                            placeholder="Select pre-auth (optional)"
                            isDisabled={!formData.patient_id}
                          >
                            {preauths.map(p => (
                              <option key={p.preauth_id} value={p.preauth_id}>
                                #{p.preauth_id} - {p.diagnosis?.substring(0, 30)}...
                              </option>
                            ))}
                          </Select>
                        </FormControl>

                        <FormControl isRequired isInvalid={errors.insurance_id}>
                          <FormLabel fontWeight="medium">Insurance Company</FormLabel>
                          <Select
                            value={formData.insurance_id}
                            onChange={(e) => handleChange("insurance_id", e.target.value)}
                            placeholder="Select insurance"
                          >
                            {companies.map(c => (
                              <option key={c.insurance_id} value={c.insurance_id}>
                                {c.company_name}
                              </option>
                            ))}
                          </Select>
                          {errors.insurance_id && (
                            <Text fontSize="sm" color="red.500" mt={1}>{errors.insurance_id}</Text>
                          )}
                        </FormControl>

                        <FormControl>
                          <FormLabel fontWeight="medium">TPA Name</FormLabel>
                          <Input
                            value={formData.tpa_name}
                            onChange={(e) => handleChange("tpa_name", e.target.value)}
                            placeholder="Enter TPA name"
                          />
                        </FormControl>

                        <FormControl isRequired isInvalid={errors.claim_reference_no}>
                          <FormLabel fontWeight="medium">Claim Reference No</FormLabel>
                          <Input
                            value={formData.claim_reference_no}
                            onChange={(e) => handleChange("claim_reference_no", e.target.value)}
                            placeholder="Enter reference number"
                          />
                          {errors.claim_reference_no && (
                            <Text fontSize="sm" color="red.500" mt={1}>{errors.claim_reference_no}</Text>
                          )}
                        </FormControl>
                      </SimpleGrid>

                      <Divider />

                      <Box w="full">
                        <Text fontWeight="bold" mb={3} color="gray.700">Billing Details</Text>
                        <SimpleGrid columns={2} spacing={4}>
                          <FormControl isRequired isInvalid={errors.total_bill_amount}>
                            <FormLabel>Total Bill (₹)</FormLabel>
                            <NumberInput
                              value={formData.total_bill_amount}
                              onChange={(value) => handleChange("total_bill_amount", value)}
                              min={0}
                              precision={2}
                            >
                              <NumberInputField placeholder="Total bill" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                            {errors.total_bill_amount && (
                              <Text fontSize="sm" color="red.500" mt={1}>{errors.total_bill_amount}</Text>
                            )}
                          </FormControl>

                          <FormControl isRequired isInvalid={errors.claimed_amount}>
                            <FormLabel>Claimed Amount (₹)</FormLabel>
                            <NumberInput
                              value={formData.claimed_amount}
                              onChange={(value) => handleChange("claimed_amount", value)}
                              min={0}
                              precision={2}
                            >
                              <NumberInputField placeholder="Claimed amount" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                            {errors.claimed_amount && (
                              <Text fontSize="sm" color="red.500" mt={1}>{errors.claimed_amount}</Text>
                            )}
                          </FormControl>
                        </SimpleGrid>
                      </Box>
                    </VStack>
                  </TabPanel>

                  {/* Tab 2: Insurance Decision */}
                  <TabPanel>
                    <VStack spacing={5}>
                      <Box w="full">
                        <Text fontWeight="bold" mb={3} color="gray.700">Insurance Decision</Text>
                        <SimpleGrid columns={2} spacing={4}>
                          <FormControl isInvalid={errors.approved_amount}>
                            <FormLabel>Approved Amount (₹)</FormLabel>
                            <NumberInput
                              value={formData.approved_amount}
                              onChange={(value) => handleChange("approved_amount", value)}
                              min={0}
                              precision={2}
                            >
                              <NumberInputField placeholder="Approved amount" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                            {errors.approved_amount && (
                              <Text fontSize="sm" color="red.500" mt={1}>{errors.approved_amount}</Text>
                            )}
                          </FormControl>

                          <FormControl>
                            <FormLabel>Deduction Amount (₹)</FormLabel>
                            <NumberInput
                              value={formData.deduction_amount}
                              onChange={(value) => handleChange("deduction_amount", value)}
                              min={0}
                              precision={2}
                            >
                              <NumberInputField placeholder="Deduction amount" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontWeight="medium">Status</FormLabel>
                            <Select
                              value={formData.status}
                              onChange={(e) => handleChange("status", e.target.value)}
                            >
                              {statusOptions.map(option => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </Select>
                          </FormControl>
                        </SimpleGrid>
                      </Box>

                      {/* Decision Summary */}
                      {(formData.claimed_amount || formData.approved_amount || formData.deduction_amount) && (
                        <Box
                          w="full"
                          p={4}
                          bg="blue.50"
                          borderRadius="lg"
                          border="1px"
                          borderColor="blue.200"
                        >
                          <Text fontWeight="bold" color="blue.700" mb={2}>Decision Summary</Text>
                          <SimpleGrid columns={2} spacing={2}>
                            <Text fontSize="sm">Claimed Amount:</Text>
                            <Text fontSize="sm" fontWeight="bold" textAlign="right">
                              ₹{Number(formData.claimed_amount || 0).toLocaleString()}
                            </Text>
                            <Text fontSize="sm">Approved:</Text>
                            <Text fontSize="sm" fontWeight="bold" color="green.600" textAlign="right">
                              ₹{Number(formData.approved_amount || 0).toLocaleString()}
                            </Text>
                            <Text fontSize="sm">Deduction:</Text>
                            <Text fontSize="sm" fontWeight="bold" color="red.600" textAlign="right">
                              ₹{Number(formData.deduction_amount || 0).toLocaleString()}
                            </Text>
                            <Box gridColumn="span 2">
                              <Divider my={2} />
                            </Box>
                            <Text fontWeight="bold">Net Approved:</Text>
                            <Text fontWeight="bold" color="purple.600" textAlign="right">
                              ₹{((Number(formData.approved_amount || 0)) - (Number(formData.deduction_amount || 0))).toLocaleString()}
                            </Text>
                          </SimpleGrid>
                        </Box>
                      )}
                    </VStack>
                  </TabPanel>

                  {/* Tab 3: Payment & Settlement */}
                  <TabPanel>
                    <VStack spacing={5}>
                      <Box w="full">
                        <Text fontWeight="bold" mb={3} color="gray.700">Payment Details</Text>
                        <SimpleGrid columns={2} spacing={4}>
                          <FormControl>
                            <FormLabel>Payment Received (₹)</FormLabel>
                            <NumberInput
                              value={formData.payment_received_amount}
                              onChange={(value) => handleChange("payment_received_amount", value)}
                              min={0}
                              precision={2}
                            >
                              <NumberInputField placeholder="Payment received" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                          </FormControl>

                          <FormControl>
                            <FormLabel>TDS Amount (₹)</FormLabel>
                            <NumberInput
                              value={formData.tds_amount}
                              onChange={(value) => handleChange("tds_amount", value)}
                              min={0}
                              precision={2}
                            >
                              <NumberInputField placeholder="TDS amount" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                          </FormControl>

                          <FormControl>
                            <FormLabel>Payment Reference No</FormLabel>
                            <Input
                              value={formData.payment_reference_no}
                              onChange={(e) => handleChange("payment_reference_no", e.target.value)}
                              placeholder="Enter payment reference"
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel>Payment Date</FormLabel>
                            <Input
                              type="date"
                              value={formData.payment_date}
                              onChange={(e) => handleChange("payment_date", e.target.value)}
                            />
                          </FormControl>
                        </SimpleGrid>
                      </Box>

                      {/* Payment Summary */}
                      {(formData.approved_amount || formData.payment_received_amount || formData.tds_amount) && (
                        <Box
                          w="full"
                          p={4}
                          bg="purple.50"
                          borderRadius="lg"
                          border="1px"
                          borderColor="purple.200"
                        >
                          <Text fontWeight="bold" color="purple.700" mb={2}>Settlement Summary</Text>
                          <SimpleGrid columns={2} spacing={2}>
                            <Text fontSize="sm">Approved Amount:</Text>
                            <Text fontSize="sm" fontWeight="bold" textAlign="right">
                              ₹{Number(formData.approved_amount || 0).toLocaleString()}
                            </Text>
                            <Text fontSize="sm">Payment Received:</Text>
                            <Text fontSize="sm" fontWeight="bold" color="green.600" textAlign="right">
                              ₹{Number(formData.payment_received_amount || 0).toLocaleString()}
                            </Text>
                            <Text fontSize="sm">TDS:</Text>
                            <Text fontSize="sm" fontWeight="bold" color="orange.600" textAlign="right">
                              ₹{Number(formData.tds_amount || 0).toLocaleString()}
                            </Text>
                            <Box gridColumn="span 2">
                              <Divider my={2} />
                            </Box>
                            <Text fontWeight="bold">Net Settlement:</Text>
                            <Text fontWeight="bold" color="purple.600" textAlign="right">
                              ₹{((Number(formData.payment_received_amount || 0)) - (Number(formData.tds_amount || 0))).toLocaleString()}
                            </Text>
                            <Text fontSize="sm">Balance Due:</Text>
                            <Text fontSize="sm" fontWeight="bold" color={((Number(formData.approved_amount || 0)) - (Number(formData.payment_received_amount || 0))) > 0 ? "red.600" : "green.600"} textAlign="right">
                              ₹{((Number(formData.approved_amount || 0)) - (Number(formData.payment_received_amount || 0))).toLocaleString()}
                            </Text>
                          </SimpleGrid>
                        </Box>
                      )}
                    </VStack>
                  </TabPanel>
                </TabPanels>
              </Tabs>

              {/* Remarks - Common for all tabs */}
              <Box mt={5}>
                <FormControl>
                  <FormLabel fontWeight="medium">Remarks</FormLabel>
                  <Textarea
                    value={formData.remarks}
                    onChange={(e) => handleChange("remarks", e.target.value)}
                    placeholder="Add any remarks or notes"
                    rows={2}
                  />
                </FormControl>
              </Box>

              {/* Created/Updated Info */}
              {selectedClaim && (
                <Box w="full" mt={4} p={3} bg="gray.50" borderRadius="md" fontSize="sm">
                  <Flex justify="space-between">
                    <Text color="gray.600">
                      Created: {format(new Date(selectedClaim.created_at), 'dd/MM/yyyy HH:mm')} by User ID {selectedClaim.created_by}
                    </Text>
                    {selectedClaim.updated_at && (
                      <Text color="gray.600">
                        Updated: {format(new Date(selectedClaim.updated_at), 'dd/MM/yyyy HH:mm')} by User ID {selectedClaim.updated_by}
                      </Text>
                    )}
                  </Flex>
                </Box>
              )}
            </ModalBody>

            <ModalFooter borderTop="1px" borderColor="gray.200" py={4}>
              <Button variant="ghost" mr={3} onClick={onClose}>
                Cancel
              </Button>
              <Button
                colorScheme="blue"
                onClick={handleSubmit}
                isLoading={loading}
                px={8}
              >
                {selectedClaim ? "Update Claim" : "Create Claim"}
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
    <NewClaimFromBill isOpen={fromBill} onClose={() => setFromBill(false)} onDone={loadClaims} />
    {stepsFor && <ClaimSteps claim={stepsFor} onClose={() => setStepsFor(null)} onChanged={loadClaims} />}
    </>
  );
};

export default ClaimList;