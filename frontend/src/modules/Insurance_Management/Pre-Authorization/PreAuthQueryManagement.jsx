import React, { useEffect, useState } from "react";
import {
  Box,
  Container,
  Heading,
  Text,
  FormControl,
  FormLabel,
  Textarea,
  Button,
  VStack,
  HStack,
  useToast,
  IconButton,
  Flex,
  Progress,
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
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Card,
  CardBody,
  CardHeader,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  SimpleGrid,
  Tooltip,
  Avatar,
  Tag,
  Portal,
  Wrap,
  WrapItem,
  Icon,
  InputGroup,
  InputLeftElement,
  Input,
  Spinner,
} from "@chakra-ui/react";
import {
  ChatIcon,
  CheckCircleIcon,
  TimeIcon,
  InfoIcon,
  WarningIcon,
  ViewIcon,
  AttachmentIcon,
  RepeatIcon,
  SearchIcon,
  ArrowBackIcon,
  CalendarIcon,
  QuestionIcon,
} from "@chakra-ui/icons";
import { useNavigate } from "react-router-dom";
import { PreAuthQueryAPI, PreAuthAPI } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
import { format } from "date-fns";
import ReactSelect from "react-select";

const PreAuthQueryManagement = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isOpen: isRaiseModalOpen, onOpen: onRaiseModalOpen, onClose: onRaiseModalClose } = useDisclosure();
  const { isOpen: isRespondModalOpen, onOpen: onRespondModalOpen, onClose: onRespondModalClose } = useDisclosure();

  const [loading, setLoading] = useState(false);
  const [loadingQueries, setLoadingQueries] = useState(false);
  const [openQueries, setOpenQueries] = useState([]);
  const [closedQueries, setClosedQueries] = useState([]);
  const [selectedQuery, setSelectedQuery] = useState(null);
  const [preauthOptions, setPreauthOptions] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientOptions, setPatientOptions] = useState([]);
  const [menuPortalTarget, setMenuPortalTarget] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  
  const [formData, setFormData] = useState({
    preauth_id: "",
    query_text: "",
    response_text: "",
  });

  // Color mode values
  const bgColor = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const textColor = useColorModeValue("gray.800", "white");
  const mutedColor = useColorModeValue("gray.600", "gray.400");
  const queryBg = useColorModeValue("yellow.50", "yellow.900");
  const responseBg = useColorModeValue("blue.50", "blue.900");
  const gradientBg = useColorModeValue(
    "linear(to-r, blue.50, purple.50)",
    "linear(to-r, gray.800, gray.700)"
  );

  useEffect(() => {
    setMenuPortalTarget(document.body);
    loadPreauthOptions();
    loadPatientOptions();
  }, []);

  // Filter queries based on search term
  const filterQueries = (queries) => {
    if (!searchTerm) return queries;
    
    return queries.filter(query => 
      query.preauth_id?.toString().includes(searchTerm) ||
      query.admission_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      query.query_text?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      query.insurance_id?.toString().includes(searchTerm)
    );
  };

  const filteredOpenQueries = filterQueries(openQueries);
  const filteredClosedQueries = filterQueries(closedQueries);

  const loadPatientOptions = async () => {
    setLoadingOptions(true);
    try {
      const response = await PreAuthQueryAPI.getpatientsforpreauthquery();
      
      if (response.data.success && response.data.data) {
        const uniquePatients = response.data.data.reduce((acc, item) => {
          if (!acc[item.patient_id]) {
            acc[item.patient_id] = {
              value: item.patient_id,
              label: `${item.first_name} ${item.last_name}`,
              patientName: `${item.first_name} ${item.last_name}`,
              patientId: item.patient_id,
              subtitle: `ID: ${item.patient_id}`,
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
      setLoadingOptions(false);
    }
  };

  const loadPreauthOptions = async () => {
    setLoadingOptions(true);
    try {
      const response = await PreAuthQueryAPI.getpatientsforpreauthquery();
      
      if (response.data.success && response.data.data) {
        const options = response.data.data.map(item => ({
          value: item.preauth_id,
          label: `PreAuth ID: ${item.preauth_id} - ${item.first_name} ${item.last_name}`,
          subtitle: `Admission: ${item.admission_id}`,
          patientName: `${item.first_name} ${item.last_name}`,
          patientId: item.patient_id,
          admissionId: item.admission_id,
          status: item.preauth_status,
          createdAt: item.created_at,
        }));
        
        const filteredOptions = options.filter(opt => 
          ['SUBMITTED', 'APPROVED'].includes(opt.status)
        );
        
        setPreauthOptions(filteredOptions);
      }
    } catch (error) {
      console.error("Error loading preauth options:", error);
      toast({
        title: "Error",
        description: "Failed to load pre-authorization options",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoadingOptions(false);
    }
  };

  const loadQueriesByPatient = async (patientId) => {
    if (!patientId) return;
    
    setLoadingQueries(true);
    try {
      const response = await PreAuthQueryAPI.getpreauthqueriesbypatient(patientId);
      
      if (response.data.success && response.data.data) {
        const queries = response.data.data;
        
        const open = queries.filter(q => q.status === 'OPEN');
        const closed = queries.filter(q => q.status === 'CLOSED');
        
        setOpenQueries(open);
        setClosedQueries(closed);
      }
    } catch (error) {
      console.error("Error loading queries by patient:", error);
      toast({
        title: "Error",
        description: "Failed to load queries for selected patient",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      
      setOpenQueries([]);
      setClosedQueries([]);
    } finally {
      setLoadingQueries(false);
    }
  };

  const handlePatientSelect = (option) => {
    setSelectedPatient(option);
    setSearchTerm("");
    if (option?.value) {
      loadQueriesByPatient(option.value);
    } else {
      setOpenQueries([]);
      setClosedQueries([]);
    }
  };

  const handleRaiseQuery = async () => {
    if (!formData.preauth_id || !formData.query_text) {
      toast({
        title: "Validation Error",
        description: "Please select pre-authorization and enter query",
        status: "warning",
        duration: 3000,
      });
      return;
    }

    setLoading(true);
    try {
      await PreAuthQueryAPI.raise({
        preauth_id: formData.preauth_id,
        query_text: formData.query_text,
      });

      toast({
        title: "Success",
        description: "Query raised successfully",
        status: "success",
        duration: 3000,
      });

      setFormData({ preauth_id: "", query_text: "", response_text: "" });
      onRaiseModalClose();
      
      if (selectedPatient?.value) {
        loadQueriesByPatient(selectedPatient.value);
      }
    } catch (err) {
      toast({
        title: "Error",
        description: err.response?.data?.message || "Failed to raise query",
        status: "error",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRespondQuery = async () => {
    if (!selectedQuery || !formData.response_text) {
      toast({
        title: "Validation Error",
        description: "Please enter your response",
        status: "warning",
        duration: 3000,
      });
      return;
    }

    setLoading(true);
    try {
      await PreAuthQueryAPI.respond(selectedQuery.query_id, {
        response_text: formData.response_text,
      });

      toast({
        title: "Success",
        description: "Response submitted successfully",
        status: "success",
        duration: 3000,
      });

      setFormData({ ...formData, response_text: "" });
      setSelectedQuery(null);
      onRespondModalClose();
      
      if (selectedPatient?.value) {
        loadQueriesByPatient(selectedPatient.value);
      }
    } catch (err) {
      toast({
        title: "Error",
        description: err.response?.data?.message || "Failed to submit response",
        status: "error",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const openRespondModal = (query) => {
    setSelectedQuery(query);
    setFormData({ ...formData, response_text: "" });
    onRespondModalOpen();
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

  const QueryCard = ({ query, isOpen = true }) => (
    <Card 
      bg={cardBg} 
      borderWidth="1px" 
      borderColor={borderColor} 
      borderRadius="lg"
      overflow="hidden"
      _hover={{
        shadow: 'md',
        borderColor: isOpen ? 'blue.400' : 'green.400',
        transform: 'translateY(-2px)',
        transition: 'all 0.2s'
      }}
    >
      <Box 
        bg={isOpen ? "orange.50" : "green.50"} 
        px={4} 
        py={2}
        borderBottomWidth="1px"
        borderColor={borderColor}
      >
        <Flex justify="space-between" align="center">
          <HStack spacing={3}>
            <Badge 
              colorScheme={isOpen ? "orange" : "green"} 
              px={3} 
              py={1} 
              borderRadius="full"
              fontSize="xs"
            >
              {isOpen ? "OPEN" : "RESOLVED"}
            </Badge>
            <Badge colorScheme="purple" variant="outline" px={3} py={1} borderRadius="full" fontSize="xs">
              PreAuth #{query.preauth_id}
            </Badge>
          </HStack>
          <HStack spacing={2} color={mutedColor} fontSize="xs">
            <CalendarIcon boxSize={3} />
            <Text>{format(new Date(query.created_at), "dd MMM yyyy")}</Text>
          </HStack>
        </Flex>
      </Box>

      <CardBody>
        <VStack align="stretch" spacing={4}>
          {/* Quick Info */}
          <SimpleGrid columns={2} spacing={3}>
            <Box>
              <Text fontSize="xs" color={mutedColor} mb={1}>Admission ID</Text>
              <Text fontSize="sm" fontWeight="medium">{query.admission_id}</Text>
            </Box>
            <Box>
              <Text fontSize="xs" color={mutedColor} mb={1}>Insurance ID</Text>
              <Text fontSize="sm" fontWeight="medium">{query.insurance_id}</Text>
            </Box>
          </SimpleGrid>

          {/* Query Content */}
          <Box>
            <Text fontSize="xs" color={mutedColor} mb={1}>Query</Text>
            <Box 
              bg={queryBg} 
              p={3} 
              borderRadius="md"
              fontSize="sm"
              borderLeft="4px solid"
              borderLeftColor="orange.400"
            >
              <Text>{query.query_text}</Text>
            </Box>
          </Box>

          {/* Response (if closed) */}
          {!isOpen && query.response_text && (
            <Box>
              <Text fontSize="xs" color={mutedColor} mb={1}>Response</Text>
              <Box 
                bg={responseBg} 
                p={3} 
                borderRadius="md"
                fontSize="sm"
                borderLeft="4px solid"
                borderLeftColor="green.400"
              >
                <Text>{query.response_text}</Text>
                {query.responded_at && (
                  <HStack mt={2} spacing={2} color={mutedColor} fontSize="xs">
                    <TimeIcon boxSize={3} />
                    <Text>Responded: {format(new Date(query.responded_at), "dd MMM yyyy, hh:mm a")}</Text>
                  </HStack>
                )}
              </Box>
            </Box>
          )}

          {/* Action Button */}
          {isOpen && (
            <Flex justify="flex-end" mt={2}>
              <Button
                size="sm"
                colorScheme="blue"
                leftIcon={<ChatIcon />}
                onClick={() => openRespondModal(query)}
                px={6}
              >
                Respond to Query
              </Button>
            </Flex>
          )}
        </VStack>
      </CardBody>
    </Card>
  );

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
              aria-label="Go back"
            />
            <Box>
              <Heading size="lg" color={textColor} fontWeight="semibold">
                Query Management
              </Heading>
              <Text fontSize="sm" color={mutedColor} mt={1}>
                Handle insurance queries and responses efficiently
              </Text>
            </Box>
          </HStack>
          <Button
            leftIcon={<ChatIcon />}
            colorScheme="orange"
            onClick={onRaiseModalOpen}
            size="md"
            boxShadow="sm"
            _hover={{ transform: 'translateY(-2px)', boxShadow: 'md' }}
            transition="all 0.2s"
          >
            Raise New Query
          </Button>
        </Flex>

        {/* Patient Selection Card */}
        <Card bg={cardBg} mb={6} borderRadius="lg" boxShadow="sm">
          <CardBody>
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} alignItems="flex-end">
              <FormControl>
                <FormLabel fontSize="sm" color={mutedColor} fontWeight="medium">
                  Select Patient to View Queries
                </FormLabel>
                <ReactSelect
                  options={patientOptions}
                  value={selectedPatient}
                  onChange={handlePatientSelect}
                  placeholder="Search and select patient..."
                  isClearable
                  isSearchable
                  styles={selectStyles}
                  isLoading={loadingOptions}
                  isDisabled={loadingOptions}
                  noOptionsMessage={() => loadingOptions ? "Loading..." : "No patients found"}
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
                <HStack spacing={3} justify="flex-end">
                  <Stat size="sm">
                    <StatLabel fontSize="xs">Total Queries</StatLabel>
                    <StatNumber fontSize="lg">{openQueries.length + closedQueries.length}</StatNumber>
                  </Stat>
                  <Stat size="sm">
                    <StatLabel fontSize="xs">Open</StatLabel>
                    <StatNumber fontSize="lg" color="orange.500">{openQueries.length}</StatNumber>
                  </Stat>
                  <Stat size="sm">
                    <StatLabel fontSize="xs">Closed</StatLabel>
                    <StatNumber fontSize="lg" color="green.500">{closedQueries.length}</StatNumber>
                  </Stat>
                </HStack>
              )}
            </SimpleGrid>
          </CardBody>
        </Card>

        {/* Stats Cards - Compact version */}
        {selectedPatient && (
          <SimpleGrid columns={{ base: 1, sm: 3 }} spacing={4} mb={6}>
            <Card bg={cardBg} boxShadow="sm">
              <CardBody>
                <Flex align="center" gap={4}>
                  <Box bg="orange.100" p={3} borderRadius="lg">
                    <TimeIcon color="orange.500" boxSize={5} />
                  </Box>
                  <Box>
                    <Text fontSize="xs" color={mutedColor}>OPEN QUERIES</Text>
                    <Text fontSize="2xl" fontWeight="bold" color="orange.500">{openQueries.length}</Text>
                  </Box>
                </Flex>
              </CardBody>
            </Card>

            <Card bg={cardBg} boxShadow="sm">
              <CardBody>
                <Flex align="center" gap={4}>
                  <Box bg="green.100" p={3} borderRadius="lg">
                    <CheckCircleIcon color="green.500" boxSize={5} />
                  </Box>
                  <Box>
                    <Text fontSize="xs" color={mutedColor}>RESOLVED QUERIES</Text>
                    <Text fontSize="2xl" fontWeight="bold" color="green.500">{closedQueries.length}</Text>
                  </Box>
                </Flex>
              </CardBody>
            </Card>

            <Card bg={cardBg} boxShadow="sm">
              <CardBody>
                <Flex align="center" gap={4}>
                  <Box bg="blue.100" p={3} borderRadius="lg">
                    <QuestionIcon color="blue.500" boxSize={5} />
                  </Box>
                  <Box>
                    <Text fontSize="xs" color={mutedColor}>RESPONSE RATE</Text>
                    <Text fontSize="2xl" fontWeight="bold" color="blue.500">
                      {openQueries.length + closedQueries.length > 0
                        ? Math.round((closedQueries.length / (openQueries.length + closedQueries.length)) * 100)
                        : 0}%
                    </Text>
                  </Box>
                </Flex>
              </CardBody>
            </Card>
          </SimpleGrid>
        )}

        {/* No Patient Selected Message */}
        {!selectedPatient && (
          <Alert status="info" borderRadius="lg" bg="blue.50" borderWidth="1px" borderColor="blue.200">
            <AlertIcon color="blue.500" />
            <Text color="blue.700">Select a patient to view their queries</Text>
          </Alert>
        )}

        {/* Queries Display */}
        {selectedPatient && (
          <Card bg={cardBg} borderRadius="lg" boxShadow="sm">
            <Tabs colorScheme="blue" variant="enclosed">
              <TabList px={4} pt={2}>
                <Tab gap={2}>
                  Open Queries
                  <Badge colorScheme="orange" borderRadius="full" px={2}>
                    {filteredOpenQueries.length}
                  </Badge>
                </Tab>
                <Tab gap={2}>
                  Resolved Queries
                  <Badge colorScheme="green" borderRadius="full" px={2}>
                    {filteredClosedQueries.length}
                  </Badge>
                </Tab>
              </TabList>

              <Box px={4} py={3} borderBottomWidth="1px">
                <InputGroup size="sm">
                  <InputLeftElement pointerEvents="none">
                    <SearchIcon color="gray.400" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search by PreAuth ID, Admission ID, or query text..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    bg={cardBg}
                    borderRadius="md"
                  />
                </InputGroup>
              </Box>

              <TabPanels>
                <TabPanel>
                  {loadingQueries ? (
                    <Flex justify="center" py={12}>
                      <VStack spacing={4}>
                        <Spinner size="xl" color="blue.500" thickness="4px" />
                        <Text color={mutedColor}>Loading queries...</Text>
                      </VStack>
                    </Flex>
                  ) : filteredOpenQueries.length === 0 ? (
                    <Box py={12} textAlign="center">
                      <Icon as={InfoIcon} boxSize={12} color="gray.400" mb={4} />
                      <Heading size="md" color={mutedColor} mb={2}>
                        No Open Queries Found
                      </Heading>
                      <Text color={mutedColor}>
                        {openQueries.length > 0 
                          ? "No results match your search criteria"
                          : "This patient has no open queries"}
                      </Text>
                    </Box>
                  ) : (
                    <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
                      {filteredOpenQueries.map((query) => (
                        <QueryCard key={query.query_id} query={query} isOpen={true} />
                      ))}
                    </SimpleGrid>
                  )}
                </TabPanel>

                <TabPanel>
                  {loadingQueries ? (
                    <Flex justify="center" py={12}>
                      <VStack spacing={4}>
                        <Spinner size="xl" color="blue.500" thickness="4px" />
                        <Text color={mutedColor}>Loading queries...</Text>
                      </VStack>
                    </Flex>
                  ) : filteredClosedQueries.length === 0 ? (
                    <Box py={12} textAlign="center">
                      <Icon as={InfoIcon} boxSize={12} color="gray.400" mb={4} />
                      <Heading size="md" color={mutedColor} mb={2}>
                        No Resolved Queries Found
                      </Heading>
                      <Text color={mutedColor}>
                        {closedQueries.length > 0
                          ? "No results match your search criteria"
                          : "This patient has no resolved queries"}
                      </Text>
                    </Box>
                  ) : (
                    <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
                      {filteredClosedQueries.map((query) => (
                        <QueryCard key={query.query_id} query={query} isOpen={false} />
                      ))}
                    </SimpleGrid>
                  )}
                </TabPanel>
              </TabPanels>
            </Tabs>

            {/* Results Summary */}
            {selectedPatient && (filteredOpenQueries.length > 0 || filteredClosedQueries.length > 0) && (
              <Box bg="gray.50" px={4} py={3} borderTopWidth="1px">
                <Flex justify="space-between" align="center">
                  <Text fontSize="sm" color={mutedColor}>
                    Showing {filteredOpenQueries.length + filteredClosedQueries.length} of {openQueries.length + closedQueries.length} queries
                  </Text>
                  {(filteredOpenQueries.length !== openQueries.length || filteredClosedQueries.length !== closedQueries.length) && (
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => setSearchTerm("")}
                      leftIcon={<RepeatIcon />}
                    >
                      Clear Search
                    </Button>
                  )}
                </Flex>
              </Box>
            )}
          </Card>
        )}

        {/* Raise Query Modal */}
        <Modal isOpen={isRaiseModalOpen} onClose={onRaiseModalClose} size="xl" isCentered>
          <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
          <ModalContent borderRadius="xl">
            <ModalHeader bg="orange.50" borderTopRadius="xl" py={4}>
              <HStack spacing={3}>
                <Box bg="orange.500" p={2} borderRadius="md">
                  <WarningIcon color="white" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="xl" fontWeight="bold">Raise New Query</Text>
                  <Text fontSize="sm" color={mutedColor}>Send a query to the hospital</Text>
                </VStack>
              </HStack>
            </ModalHeader>
            <ModalBody py={6}>
              <VStack spacing={4}>
                <FormControl isRequired>
                  <FormLabel fontWeight="medium">Select Pre-Authorization</FormLabel>
                  <ReactSelect
                    options={preauthOptions}
                    onChange={(o) => setFormData({ ...formData, preauth_id: o?.value })}
                    placeholder="Search by ID, patient name, or admission ID..."
                    styles={selectStyles}
                    isLoading={loadingOptions}
                    isDisabled={loadingOptions}
                    noOptionsMessage={() => loadingOptions ? "Loading..." : "No options available"}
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

                <FormControl isRequired>
                  <FormLabel fontWeight="medium">Query Details</FormLabel>
                  <Textarea
                    value={formData.query_text}
                    onChange={(e) => setFormData({ ...formData, query_text: e.target.value })}
                    placeholder="Enter your query or clarification needed..."
                    rows={5}
                    resize="vertical"
                  />
                </FormControl>

                <Alert status="info" borderRadius="md" bg="blue.50">
                  <AlertIcon color="blue.500" />
                  <Text fontSize="sm" color="blue.700">
                    Raising a query will change the pre-authorization status to QUERY
                  </Text>
                </Alert>
              </VStack>
            </ModalBody>
            <ModalFooter borderTopWidth="1px" gap={3}>
              <Button variant="ghost" onClick={onRaiseModalClose}>
                Cancel
              </Button>
              <Button
                colorScheme="orange"
                onClick={handleRaiseQuery}
                isLoading={loading}
                leftIcon={<ChatIcon />}
                px={8}
              >
                Raise Query
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Respond Modal */}
        <Modal isOpen={isRespondModalOpen} onClose={onRespondModalClose} size="xl" isCentered>
          <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
          <ModalContent borderRadius="xl">
            <ModalHeader bg="blue.50" borderTopRadius="xl" py={4}>
              <HStack spacing={3}>
                <Box bg="blue.500" p={2} borderRadius="md">
                  <ChatIcon color="white" boxSize={5} />
                </Box>
                <VStack align="start" spacing={0}>
                  <Text fontSize="xl" fontWeight="bold">Respond to Query</Text>
                  <Text fontSize="sm" color={mutedColor}>Provide your response to the insurance</Text>
                </VStack>
              </HStack>
            </ModalHeader>
            <ModalBody py={6}>
              {selectedQuery && (
                <VStack spacing={4}>
                  <Box bg={queryBg} p={4} borderRadius="md" w="full">
                    <Text fontSize="sm" fontWeight="bold" color={mutedColor} mb={2}>Original Query:</Text>
                    <Text fontSize="sm">{selectedQuery.query_text}</Text>
                  </Box>

                  <FormControl isRequired>
                    <FormLabel fontWeight="medium">Your Response</FormLabel>
                    <Textarea
                      value={formData.response_text}
                      onChange={(e) => setFormData({ ...formData, response_text: e.target.value })}
                      placeholder="Enter your response to the query..."
                      rows={5}
                      resize="vertical"
                    />
                  </FormControl>

                  <Alert status="info" borderRadius="md" bg="blue.50">
                    <AlertIcon color="blue.500" />
                    <Text fontSize="sm" color="blue.700">
                      After responding, the pre-authorization status will return to SUBMITTED
                    </Text>
                  </Alert>
                </VStack>
              )}
            </ModalBody>
            <ModalFooter borderTopWidth="1px" gap={3}>
              <Button variant="ghost" onClick={onRespondModalClose}>
                Cancel
              </Button>
              <Button
                colorScheme="blue"
                onClick={handleRespondQuery}
                isLoading={loading}
                leftIcon={<CheckCircleIcon />}
                px={8}
              >
                Submit Response
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </Container>
    </Box>
  );
};

export default PreAuthQueryManagement;