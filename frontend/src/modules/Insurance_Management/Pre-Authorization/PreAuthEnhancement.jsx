import React, { useEffect, useState } from "react";
import {
  Box,
  Container,
  Heading,
  Text,
  FormControl,
  FormLabel,
  Input,
  Button,
  VStack,
  HStack,
  useToast,
  IconButton,
  Flex,
  Grid,
  GridItem,
  Alert,
  AlertIcon,
  Divider,
  Badge,
  useColorModeValue,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Card,
  CardBody,
  CardHeader,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  SimpleGrid,
  Tooltip,
  Textarea,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Tag,
  Progress,
  InputGroup,
  InputLeftElement,
} from "@chakra-ui/react";
import {
  CheckCircleIcon,
  TimeIcon,
  InfoIcon,
  WarningIcon,
  ViewIcon,
  RepeatIcon,
  ArrowBackIcon,
  AddIcon,
  CloseIcon,
  SearchIcon,
  CalendarIcon,
} from "@chakra-ui/icons";
import { useNavigate } from "react-router-dom";
import { PreAuthEnhancementAPI, PreAuthApprovalAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
import { format } from "date-fns";
import ReactSelect from "react-select";

const PreAuthEnhancement = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isOpen: isSubmitOpen, onOpen: onSubmitOpen, onClose: onSubmitClose } = useDisclosure();
  const { isOpen: isProcessOpen, onOpen: onProcessOpen, onClose: onProcessClose } = useDisclosure();

  const [loading, setLoading] = useState(false);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [loadingPending, setLoadingPending] = useState(false);
  const [loadingProcessed, setLoadingProcessed] = useState(false);
  const [pendingEnhancements, setPendingEnhancements] = useState([]);
  const [processedEnhancements, setProcessedEnhancements] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientOptions, setPatientOptions] = useState([]);
  const [selectedEnhancement, setSelectedEnhancement] = useState(null);
  const [approvedPreauthOptions, setApprovedPreauthOptions] = useState([]);
  const [menuPortalTarget, setMenuPortalTarget] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [stats, setStats] = useState({
    pending: 0,
    processed: 0,
    totalApprovedAmount: 0,
  });
  
  const [submitData, setSubmitData] = useState({
    preauth_id: "",
    requested_amount: "",
    reason: "",
  });

  const [processData, setProcessData] = useState({
    approved_amount: "",
    approval_reference_no: "",
    status: "APPROVED",
  });

  // Color mode values
  const bgColor = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const textColor = useColorModeValue("gray.800", "white");
  const mutedColor = useColorModeValue("gray.600", "gray.400");
  const enhancementBg = useColorModeValue("purple.50", "purple.900");

  useEffect(() => {
    setMenuPortalTarget(document.body);
    loadPatientOptions();
    loadApprovedPreauthOptions();
  }, []);

  // Update stats when data changes
  useEffect(() => {
    setStats({
      pending: pendingEnhancements.length,
      processed: processedEnhancements.length,
      totalApprovedAmount: processedEnhancements
        .filter(e => e.status === "APPROVED")
        .reduce((sum, e) => sum + Number(e.approved_amount || 0), 0)
    });
  }, [pendingEnhancements, processedEnhancements]);

  // Filter pending enhancements based on search term
  const filterPendingEnhancements = (enhancements) => {
    if (!searchTerm) return enhancements;
    
    return enhancements.filter(enh => 
      enh.preauth_id?.toString().includes(searchTerm) ||
      enh.admission_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      enh.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      enh.insurance_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      enh.reason?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  };

  // Filter processed enhancements based on search term
  const filterProcessedEnhancements = (enhancements) => {
    if (!searchTerm) return enhancements;
    
    return enhancements.filter(enh => 
      enh.preauth_id?.toString().includes(searchTerm) ||
      enh.admission_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      enh.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      enh.insurance_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      enh.approval_reference_no?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  };

  const filteredPendingEnhancements = filterPendingEnhancements(pendingEnhancements);
  const filteredProcessedEnhancements = filterProcessedEnhancements(processedEnhancements);

  const loadPatientOptions = async () => {
    setLoadingPatients(true);
    try {
      const response = await PreAuthApprovalAPI.getPatientsForPreauthApproval();
      console.log("Patient options response:", response.data);
      
      if (response.data.success && response.data.data) {
        const uniquePatients = response.data.data.reduce((acc, item) => {
          if (!acc[item.patient_id]) {
            acc[item.patient_id] = {
              value: item.patient_id,
              label: `${item.first_name} ${item.last_name}`,
              subtitle: `ID: ${item.patient_id}`,
              patientName: `${item.first_name} ${item.last_name}`,
            };
          }
          return acc;
        }, {});
        
        setPatientOptions(Object.values(uniquePatients));
      }
    } catch (error) {
      console.error("Error loading patient options:", error);
      toast({
        title: "Error",
        description: "Failed to load patient options",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingPatients(false);
    }
  };

  const loadApprovedPreauthOptions = async () => {
    setLoadingPatients(true);
    try {
      const response = await PreAuthApprovalAPI.getPatientsForPreauthApproval();
      console.log("Approved preauth options response:", response.data);
      
      if (response.data.success && response.data.data) {
        // Get all approved pre-auths for the dropdown
        const approvedPreauths = response.data.data.filter(item => item.status === 'APPROVED');
        console.log("Approved preauths:", approvedPreauths);
        
        const options = approvedPreauths.map(item => ({
          value: item.preauth_id,
          label: `${item.first_name} ${item.last_name}`,
          subtitle: `PreAuth #${item.preauth_id} | ${item.company_name} | ₹${Number(item.estimated_amount).toLocaleString()}`,
          patientName: `${item.first_name} ${item.last_name}`,
          patientId: item.patient_id,
          admissionId: item.admission_id,
          insuranceName: item.company_name,
          estimatedAmount: item.estimated_amount,
        }));
        
        setApprovedPreauthOptions(options);
      }
    } catch (error) {
      console.error("Error loading approved preauth options:", error);
      toast({
        title: "Error",
        description: "Failed to load approved pre-authorizations",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingPatients(false);
    }
  };

  const loadPatientEnhancements = async (patientId) => {
    if (!patientId) return;
    
    setLoadingPending(true);
    setLoadingProcessed(true);
    setSearchTerm("");
    
    try {
      console.log("Loading enhancements for patient:", patientId);
      
      // Load pending enhancements (status = 'SUBMITTED') for the selected patient
      const pendingResponse = await PreAuthEnhancementAPI.getpendingEnhancementsbyPatient(patientId);
      console.log("Pending enhancements response:", pendingResponse.data);
      
      if (pendingResponse.data.success) {
        setPendingEnhancements(pendingResponse.data.data || []);
      }

      // Load processed enhancements (status IN ('APPROVED', 'REJECTED')) for the selected patient
      const processedResponse = await PreAuthEnhancementAPI.getprocessedenhancementsbyPatient(patientId);
      console.log("Processed enhancements response:", processedResponse.data);
      
      if (processedResponse.data.success) {
        setProcessedEnhancements(processedResponse.data.data || []);
      }
      
    } catch (error) {
      console.error("Error loading patient enhancements:", error);
      toast({
        title: "Error",
        description: "Failed to load enhancement data",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingPending(false);
      setLoadingProcessed(false);
    }
  };

  const handlePatientSelect = (option) => {
    console.log("Selected patient:", option);
    setSelectedPatient(option);
    if (option?.value) {
      loadPatientEnhancements(option.value);
    } else {
      setPendingEnhancements([]);
      setProcessedEnhancements([]);
    }
  };

  const handleSubmitEnhancement = async () => {
    if (!submitData.preauth_id || !submitData.requested_amount || !submitData.reason) {
      toast({
        title: "Validation Error",
        description: "Please fill all required fields",
        status: "warning",
        duration: 3000,
      });
      return;
    }

    setLoading(true);
    try {
      console.log("Submitting enhancement:", submitData);
      
      const response = await PreAuthEnhancementAPI.submit({
        ...submitData,
        created_by: user.id,
      });
      
      console.log("Submit response:", response.data);

      toast({
        title: "Success",
        description: "Enhancement request submitted",
        status: "success",
        duration: 3000,
      });

      setSubmitData({ preauth_id: "", requested_amount: "", reason: "" });
      onSubmitClose();
      
      // Refresh data if a patient is selected
      if (selectedPatient?.value) {
        await loadPatientEnhancements(selectedPatient.value);
      }
    } catch (err) {
      console.error("Submit error:", err);
      toast({
        title: "Error",
        description: err.response?.data?.message || "Failed to submit enhancement",
        status: "error",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleProcessEnhancement = async () => {
    if (!selectedEnhancement) {
      toast({
        title: "Validation Error",
        description: "No enhancement selected",
        status: "warning",
        duration: 3000,
      });
      return;
    }

    if (processData.status === "APPROVED" && (!processData.approved_amount || !processData.approval_reference_no)) {
      toast({
        title: "Validation Error",
        description: "Please fill approved amount and reference number",
        status: "warning",
        duration: 3000,
      });
      return;
    }

    setLoading(true);
    try {
      console.log("Processing enhancement:", selectedEnhancement.enhancement_id, processData);
      
      const response = await PreAuthEnhancementAPI.update(selectedEnhancement.enhancement_id, processData);
      console.log("Process response:", response.data);

      toast({
        title: "Success",
        description: `Enhancement ${processData.status.toLowerCase()} successfully`,
        status: "success",
        duration: 3000,
      });

      setProcessData({ approved_amount: "", approval_reference_no: "", status: "APPROVED" });
      setSelectedEnhancement(null);
      onProcessClose();
      
      // Refresh data if a patient is selected
      if (selectedPatient?.value) {
        await loadPatientEnhancements(selectedPatient.value);
        
        // Also refresh approved preauth options in case amounts changed
        await loadApprovedPreauthOptions();
      }
    } catch (err) {
      console.error("Process error:", err);
      toast({
        title: "Error",
        description: err.response?.data?.message || "Failed to process enhancement",
        status: "error",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const openProcessModal = (enhancement) => {
    console.log("Opening process modal for:", enhancement);
    setSelectedEnhancement(enhancement);
    setProcessData({
      ...processData,
      approved_amount: enhancement.requested_amount,
    });
    onProcessOpen();
  };

  const selectStyles = {
    control: (provided, state) => ({
      ...provided,
      borderColor: state.isFocused ? "#3182CE" : borderColor,
      borderRadius: "8px",
      minHeight: "42px",
      boxShadow: state.isFocused ? "0 0 0 1px #3182CE" : "none",
      "&:hover": { borderColor: "#CBD5E0" },
      backgroundColor: cardBg,
    }),
    menu: (provided) => ({
      ...provided,
      borderRadius: "8px",
      zIndex: 9999,
      boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)",
    }),
    menuPortal: (provided) => ({
      ...provided,
      zIndex: 9999,
    }),
    option: (provided, state) => ({
      ...provided,
      backgroundColor: state.isSelected ? "#3182CE" : state.isFocused ? "#EBF8FF" : "white",
      color: state.isSelected ? "white" : textColor,
      cursor: "pointer",
      padding: "12px",
    }),
  };

  const EnhancementCard = ({ enhancement, isPending = true }) => {
    console.log("Rendering enhancement card:", enhancement);
    
    const patientName = enhancement.first_name || 'N/A';
    const insuranceName = enhancement.company_name || 'N/A';
    const requestedAmount = enhancement.requested_amount || 0;
    const approvedAmount = enhancement.approved_amount || 0;

    return (
      <Card
        bg={cardBg}
        borderWidth="1px"
        borderColor={borderColor}
        borderRadius="lg"
        overflow="hidden"
        _hover={{
          shadow: 'md',
          borderColor: isPending ? 'purple.400' : enhancement.status === "APPROVED" ? 'green.400' : 'red.400',
          transform: 'translateY(-2px)',
          transition: 'all 0.2s'
        }}
      >
        <Box
          bg={isPending ? "purple.50" : enhancement.status === "APPROVED" ? "green.50" : "red.50"}
          px={4}
          py={2}
          borderBottomWidth="1px"
          borderColor={borderColor}
        >
          <Flex justify="space-between" align="center">
            <HStack spacing={3}>
              <Badge
                colorScheme={isPending ? "purple" : enhancement.status === "APPROVED" ? "green" : "red"}
                px={3}
                py={1}
                borderRadius="full"
                fontSize="xs"
              >
                {isPending ? "PENDING" : enhancement.status}
              </Badge>
              <Badge colorScheme="blue" variant="outline" px={3} py={1} borderRadius="full" fontSize="xs">
                PreAuth #{enhancement.preauth_id}
              </Badge>
            </HStack>
            <Text fontSize="xs" color={mutedColor}>
              {format(new Date(enhancement.created_at), "dd MMM yyyy")}
            </Text>
          </Flex>
        </Box>

        <CardBody>
          <VStack align="stretch" spacing={4}>
            <SimpleGrid columns={2} spacing={4}>
              <Box>
                <Text fontSize="xs" color={mutedColor} mb={1}>Patient</Text>
                <Text fontWeight="medium" fontSize="sm">{patientName}</Text>
                <Text fontSize="xs" color={mutedColor}>Admission: {enhancement.admission_id}</Text>
              </Box>
              <Box>
                <Text fontSize="xs" color={mutedColor} mb={1}>Insurance</Text>
                <Text fontWeight="medium" fontSize="sm">{insuranceName}({enhancement.plan_name})</Text>
              </Box>
            </SimpleGrid>

            <Box bg={enhancementBg} p={3} borderRadius="md">
              <Text fontSize="xs" color={mutedColor} mb={1}>Requested Enhancement</Text>
              <Text fontSize="md" fontWeight="bold" color="purple.600">
                ₹{Number(requestedAmount).toLocaleString()}
              </Text>
              <Text fontSize="sm" mt={2}>{enhancement.reason}</Text>
            </Box>

            {!isPending && (
              <Box bg={enhancement.status === "APPROVED" ? "green.50" : "red.50"} p={4} borderRadius="md">
                <SimpleGrid columns={2} spacing={4}>
                  <Box>
                    <Text fontSize="xs" color="gray.600">Approved Amount</Text>
                    <Text fontSize="md" fontWeight="bold" color="green.600">
                      ₹{Number(approvedAmount).toLocaleString()}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="xs" color="gray.600">Reference No.</Text>
                    <Text fontSize="sm" fontWeight="medium">{enhancement.approval_reference_no}</Text>
                  </Box>
                </SimpleGrid>
                {enhancement.processed_at && (
                  <HStack mt={2} spacing={2} color={mutedColor} fontSize="xs">
                    <CalendarIcon boxSize={3} />
                    <Text>Processed: {format(new Date(enhancement.processed_at), "dd MMM yyyy")}</Text>
                  </HStack>
                )}
              </Box>
            )}

            {isPending && (
              <Button
                size="sm"
                colorScheme="purple"
                leftIcon={<CheckCircleIcon />}
                onClick={() => openProcessModal(enhancement)}
                width="full"
                mt={2}
              >
                Process Enhancement
              </Button>
            )}
          </VStack>
        </CardBody>
      </Card>
    );
  };

  return (
    <Box bg={bgColor} minH="100vh" py={6}>
      <Container maxW="1400px">
        {/* Header */}
        <Flex
          direction={{ base: "column", md: "row" }}
          justify="space-between"
          align={{ base: "start", md: "center" }}
          mb={6}
          gap={4}
        >
          <HStack spacing={4}>
            <IconButton
              icon={<ArrowBackIcon />}
              onClick={() => navigate(-1)}
              variant="ghost"
              size="sm"
            />
            <Box>
              <Heading size="lg" color={textColor} fontWeight="semibold">
                Enhancement Management
              </Heading>
              <Text fontSize="sm" color={mutedColor} mt={1}>
                Request and process additional coverage by patient
              </Text>
            </Box>
          </HStack>
          <Button
            leftIcon={<AddIcon />}
            colorScheme="purple"
            onClick={onSubmitOpen}
            size="md"
            boxShadow="sm"
            _hover={{ transform: 'translateY(-2px)', boxShadow: 'md' }}
            transition="all 0.2s"
          >
            Request Enhancement
          </Button>
        </Flex>

        {/* Patient Selection */}
        <Card bg={cardBg} mb={6} borderRadius="lg" boxShadow="sm">
          <CardBody>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} alignItems="flex-end">
              <FormControl>
                <FormLabel fontSize="sm" color={mutedColor} fontWeight="medium">
                  Select Patient to View Enhancements
                </FormLabel>
                <ReactSelect
                  options={patientOptions}
                  value={selectedPatient}
                  onChange={handlePatientSelect}
                  placeholder="Search and select patient..."
                  isClearable
                  isSearchable
                  styles={selectStyles}
                  isLoading={loadingPatients}
                  isDisabled={loadingPatients}
                  noOptionsMessage={() => loadingPatients ? "Loading..." : "No patients found"}
                  menuPortalTarget={menuPortalTarget}
                  menuPosition="fixed"
                  formatOptionLabel={(data) => (
                    <Flex justify="space-between" align="center">
                      <Text fontWeight="medium">{data.label}</Text>
                      <Text fontSize="sm" color={mutedColor}>{data.subtitle}</Text>
                    </Flex>
                  )}
                />
              </FormControl>

              {selectedPatient && (
                <HStack spacing={4} justify="flex-end">
                  <Stat size="sm">
                    <StatLabel fontSize="xs">Pending</StatLabel>
                    <StatNumber fontSize="lg" color="purple.500">{stats.pending}</StatNumber>
                  </Stat>
                  <Stat size="sm">
                    <StatLabel fontSize="xs">Processed</StatLabel>
                    <StatNumber fontSize="lg" color="green.500">{stats.processed}</StatNumber>
                  </Stat>
                  <Stat size="sm">
                    <StatLabel fontSize="xs">Approved Amount</StatLabel>
                    <StatNumber fontSize="sm" color="blue.500">
                      ₹{stats.totalApprovedAmount.toLocaleString()}
                    </StatNumber>
                  </Stat>
                </HStack>
              )}
            </SimpleGrid>
          </CardBody>
        </Card>

        {/* No Patient Selected Message */}
        {!selectedPatient && (
          <Alert status="info" borderRadius="lg" bg="blue.50" borderWidth="1px" borderColor="blue.200" mb={6}>
            <AlertIcon color="blue.500" />
            <Text color="blue.700">Select a patient to view their enhancement requests</Text>
          </Alert>
        )}

        {/* Search Bar - Only show if patient selected and has data */}
        {selectedPatient && (pendingEnhancements.length > 0 || processedEnhancements.length > 0) && (
          <Card bg={cardBg} mb={6} borderRadius="lg" boxShadow="sm">
            <CardBody>
              <InputGroup size="md">
                <InputLeftElement pointerEvents="none">
                  <SearchIcon color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search by PreAuth ID, Admission ID, patient name, insurance..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  bg={cardBg}
                  borderRadius="md"
                />
              </InputGroup>
            </CardBody>
          </Card>
        )}

        {/* Patient Data Display */}
        {selectedPatient && (
          <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
            {/* Pending Enhancements */}
            <Card bg={cardBg} borderRadius="lg" boxShadow="sm">
              <CardHeader borderBottomWidth="1px" py={4}>
                <HStack justify="space-between">
                  <HStack>
                    <TimeIcon color="purple.500" />
                    <Text fontSize="lg" fontWeight="semibold">Pending Enhancements</Text>
                  </HStack>
                  <Badge colorScheme="purple" borderRadius="full" px={3} py={1}>
                    {filteredPendingEnhancements.length}
                  </Badge>
                </HStack>
              </CardHeader>
              <CardBody maxH="600px" overflowY="auto">
                {loadingPending ? (
                  <Flex justify="center" py={8}>
                    <VStack spacing={4}>
                      <Progress size="xs" isIndeterminate w="200px" />
                      <Text color={mutedColor}>Loading pending enhancements...</Text>
                    </VStack>
                  </Flex>
                ) : filteredPendingEnhancements.length === 0 ? (
                  <Box textAlign="center" py={8}>
                    <InfoIcon boxSize={8} color="gray.400" mb={2} />
                    <Text color={mutedColor}>
                      {pendingEnhancements.length > 0 
                        ? "No results match your search"
                        : "No pending enhancements for this patient"}
                    </Text>
                  </Box>
                ) : (
                  <VStack spacing={4}>
                    {filteredPendingEnhancements.map((enh) => (
                      <EnhancementCard key={enh.enhancement_id} enhancement={enh} isPending={true} />
                    ))}
                  </VStack>
                )}
              </CardBody>
            </Card>

            {/* Processed Enhancements */}
            <Card bg={cardBg} borderRadius="lg" boxShadow="sm">
              <CardHeader borderBottomWidth="1px" py={4}>
                <HStack justify="space-between">
                  <HStack>
                    <CheckCircleIcon color="green.500" />
                    <Text fontSize="lg" fontWeight="semibold">Processed Enhancements</Text>
                  </HStack>
                  <Badge colorScheme="green" borderRadius="full" px={3} py={1}>
                    {filteredProcessedEnhancements.length}
                  </Badge>
                </HStack>
              </CardHeader>
              <CardBody maxH="600px" overflowY="auto">
                {loadingProcessed ? (
                  <Flex justify="center" py={8}>
                    <VStack spacing={4}>
                      <Progress size="xs" isIndeterminate w="200px" />
                      <Text color={mutedColor}>Loading processed enhancements...</Text>
                    </VStack>
                  </Flex>
                ) : filteredProcessedEnhancements.length === 0 ? (
                  <Box textAlign="center" py={8}>
                    <InfoIcon boxSize={8} color="gray.400" mb={2} />
                    <Text color={mutedColor}>
                      {processedEnhancements.length > 0
                        ? "No results match your search"
                        : "No processed enhancements for this patient"}
                    </Text>
                  </Box>
                ) : (
                  <VStack spacing={4}>
                    {filteredProcessedEnhancements.map((enh) => (
                      <EnhancementCard key={enh.enhancement_id} enhancement={enh} isPending={false} />
                    ))}
                  </VStack>
                )}
              </CardBody>
            </Card>
          </SimpleGrid>
        )}

        {/* Search Results Summary */}
        {selectedPatient && searchTerm && (filteredPendingEnhancements.length + filteredProcessedEnhancements.length) > 0 && (
          <Box mt={4} textAlign="right">
            <Text fontSize="sm" color={mutedColor}>
              Showing {filteredPendingEnhancements.length + filteredProcessedEnhancements.length} of {pendingEnhancements.length + processedEnhancements.length} requests
            </Text>
          </Box>
        )}

        {/* Submit Enhancement Modal */}
        <Modal isOpen={isSubmitOpen} onClose={onSubmitClose} size="xl" isCentered>
          <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
          <ModalContent borderRadius="xl">
            <ModalHeader bg="purple.50" borderTopRadius="xl" py={4}>
              <HStack spacing={3}>
                <Box bg="purple.500" p={2} borderRadius="md">
                  <AddIcon color="white" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="xl" fontWeight="bold">Request Enhancement</Text>
                  <Text fontSize="sm" color={mutedColor}>Submit additional coverage request</Text>
                </VStack>
              </HStack>
            </ModalHeader>
            <ModalBody py={6}>
              <VStack spacing={4}>
                <FormControl isRequired>
                  <FormLabel fontWeight="medium">Select Approved Pre-Authorization</FormLabel>
                  <ReactSelect
                    options={approvedPreauthOptions.filter(opt => !selectedPatient || opt.patientId === selectedPatient.value)}
                    onChange={(o) => setSubmitData({ ...submitData, preauth_id: o?.value })}
                    placeholder="Search by ID, patient name..."
                    styles={selectStyles}
                    isLoading={loadingPatients}
                    menuPortalTarget={menuPortalTarget}
                    menuPosition="fixed"
                    formatOptionLabel={(data) => (
                      <Flex direction="column">
                        <Text fontWeight="medium">{data.label}</Text>
                        <Text fontSize="xs" color={mutedColor}>{data.subtitle}</Text>
                      </Flex>
                    )}
                  />
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontWeight="medium">Additional Amount Required (₹)</FormLabel>
                  <NumberInput
                    value={submitData.requested_amount}
                    onChange={(val) => setSubmitData({ ...submitData, requested_amount: val })}
                    min={0}
                    precision={2}
                  >
                    <NumberInputField placeholder="Enter amount" />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontWeight="medium">Reason for Enhancement</FormLabel>
                  <Textarea
                    value={submitData.reason}
                    onChange={(e) => setSubmitData({ ...submitData, reason: e.target.value })}
                    placeholder="Explain why additional coverage is needed..."
                    rows={4}
                  />
                </FormControl>

                <Alert status="info" borderRadius="md" bg="blue.50">
                  <AlertIcon color="blue.500" />
                  <Text fontSize="sm" color="blue.700">
                    Enhancement request will be sent to insurance for approval
                  </Text>
                </Alert>
              </VStack>
            </ModalBody>
            <ModalFooter borderTopWidth="1px" gap={3}>
              <Button variant="ghost" onClick={onSubmitClose}>
                Cancel
              </Button>
              <Button
                colorScheme="purple"
                onClick={handleSubmitEnhancement}
                isLoading={loading}
                leftIcon={<AddIcon />}
                px={8}
              >
                Submit Request
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Process Enhancement Modal */}
        <Modal isOpen={isProcessOpen} onClose={onProcessClose} size="xl" isCentered>
          <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
          <ModalContent borderRadius="xl">
            <ModalHeader bg="purple.50" borderTopRadius="xl" py={4}>
              <HStack spacing={3}>
                <Box bg="purple.500" p={2} borderRadius="md">
                  <CheckCircleIcon color="white" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="xl" fontWeight="bold">Process Enhancement</Text>
                  <Text fontSize="sm" color={mutedColor}>Approve or reject enhancement request</Text>
                </VStack>
              </HStack>
            </ModalHeader>
            <ModalBody py={6}>
              {selectedEnhancement && (
                <VStack spacing={4}>
                  <Box bg={enhancementBg} p={4} borderRadius="md" w="full">
                    <Text fontSize="sm" fontWeight="bold" color={mutedColor} mb={2}>Request Details:</Text>
                    <Text fontSize="sm">Requested: ₹{Number(selectedEnhancement.requested_amount).toLocaleString()}</Text>
                    <Text fontSize="sm" mt={2}>{selectedEnhancement.reason}</Text>
                  </Box>

                  <FormControl isRequired>
                    <FormLabel fontWeight="medium">Decision</FormLabel>
                    <ReactSelect
                      options={[
                        { value: "APPROVED", label: "Approve" },
                        { value: "REJECTED", label: "Reject" },
                      ]}
                      value={processData.status ? { value: processData.status, label: processData.status === "APPROVED" ? "Approve" : "Reject" } : null}
                      onChange={(o) => setProcessData({ ...processData, status: o?.value })}
                      placeholder="Select decision..."
                      styles={selectStyles}
                      menuPortalTarget={menuPortalTarget}
                      menuPosition="fixed"
                    />
                  </FormControl>

                  {processData.status === "APPROVED" && (
                    <>
                      <FormControl isRequired>
                        <FormLabel fontWeight="medium">Approved Amount (₹)</FormLabel>
                        <NumberInput
                          value={processData.approved_amount}
                          onChange={(val) => setProcessData({ ...processData, approved_amount: val })}
                          min={0}
                          precision={2}
                        >
                          <NumberInputField />
                          <NumberInputStepper>
                            <NumberIncrementStepper />
                            <NumberDecrementStepper />
                          </NumberInputStepper>
                        </NumberInput>
                      </FormControl>

                      <FormControl isRequired>
                        <FormLabel fontWeight="medium">Approval Reference No.</FormLabel>
                        <Input
                          value={processData.approval_reference_no}
                          onChange={(e) => setProcessData({ ...processData, approval_reference_no: e.target.value })}
                          placeholder="e.g., ENH-2024-001"
                        />
                      </FormControl>
                    </>
                  )}

                  {processData.status === "REJECTED" && (
                    <Alert status="warning" borderRadius="md">
                      <AlertIcon />
                      <Text fontSize="sm">Enhancement request will be rejected</Text>
                    </Alert>
                  )}
                </VStack>
              )}
            </ModalBody>
            <ModalFooter borderTopWidth="1px" gap={3}>
              <Button variant="ghost" onClick={onProcessClose}>
                Cancel
              </Button>
              <Button
                colorScheme={processData.status === "APPROVED" ? "green" : "red"}
                onClick={handleProcessEnhancement}
                isLoading={loading}
                leftIcon={processData.status === "APPROVED" ? <CheckCircleIcon /> : <CloseIcon />}
                px={8}
              >
                {processData.status === "APPROVED" ? "Approve" : "Reject"}
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

export default PreAuthEnhancement;