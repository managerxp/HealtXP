import { API_ORIGIN } from '../../utils/apiOrigin';
import {
  Box,
  Button,
  Card,
  CardBody,
  CardHeader,
  Container,
  Divider,
  Flex,
  Grid,
  GridItem,
  Heading,
  HStack,
  Icon,
  Input,
  Select,
  Spinner,
  Stack,
  Tag,
  TagLabel,
  Text,
  VStack,
  useToast,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  Image,
} from '@chakra-ui/react';
import { useState, useEffect } from 'react';
import { FiDownload, FiEye, FiFile, FiSearch, FiCalendar, FiUser, FiFileText } from 'react-icons/fi';

const DocumentSearch = () => {
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState('');
  const [documents, setDocuments] = useState([]);
  const [filteredDocuments, setFilteredDocuments] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [patientsLoading, setPatientsLoading] = useState(true);
  const [docTypeFilter, setDocTypeFilter] = useState('all');
  const [selectedDocument, setSelectedDocument] = useState(null);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();

  // Fetch all patients on component mount
  useEffect(() => {
    const fetchPatients = async () => {
      try {
        setPatientsLoading(true);
        const response = await fetch(`${API_ORIGIN}/api/patients`);
        const data = await response.json();
        setPatients(data.patients || []);
      } catch (error) {
        console.error('Error fetching patients:', error);
        toast({
          title: 'Error',
          description: 'Failed to load patients',
          status: 'error',
          duration: 3,
          isClosable: true,
        });
      } finally {
        setPatientsLoading(false);
      }
    };

    fetchPatients();
  }, [toast]);

  // Fetch documents when patient is selected
  useEffect(() => {
    if (selectedPatient) {
      fetchDocuments();
    } else {
      setDocuments([]);
      setFilteredDocuments([]);
    }
  }, [selectedPatient]);

  // Filter documents based on search and doc type
  useEffect(() => {
    let filtered = documents;

    if (docTypeFilter !== 'all') {
      filtered = filtered.filter((doc) => doc.doc_type === docTypeFilter);
    }

    if (searchQuery) {
      filtered = filtered.filter(
        (doc) =>
          doc.doc_type.toLowerCase().includes(searchQuery.toLowerCase()) ||
          doc.patient_first_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          doc.patient_last_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    setFilteredDocuments(filtered);
  }, [searchQuery, documents, docTypeFilter]);

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_ORIGIN}/api/emr-documents/patient/${selectedPatient}`
      );
      const data = await response.json();

      if (data.success) {
        setDocuments(data.data || []);
        toast({
          title: 'Success',
          description: `Loaded ${data.count} documents`,
          status: 'success',
          duration: 2,
          isClosable: true,
        });
      } else {
        setDocuments([]);
        toast({
          title: 'No Documents',
          description: 'No documents found for this patient',
          status: 'info',
          duration: 2,
          isClosable: true,
        });
      }
    } catch (error) {
      console.error('Error fetching documents:', error);
      setDocuments([]);
      toast({
        title: 'Error',
        description: 'Failed to load documents',
        status: 'error',
        duration: 3,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleViewDocument = (document) => {
    setSelectedDocument(document);
    onOpen();
  };

  const handleDownloadFile = (file) => {
    const filePath = `${API_ORIGIN}${file.path}`;
    const link = document.createElement('a');
    link.href = filePath;
    link.download = file.originalname;
    link.click();
  };

  const getDocTypeColor = (docType) => {
    const colors = {
      prescription: 'blue',
      lab_report: 'green',
      medical_report: 'orange',
      discharge_summary: 'red',
      imaging: 'purple',
      vaccination: 'teal',
    };
    return colors[docType] || 'gray';
  };

  const getDocTypeLabel = (docType) => {
    const labels = {
      prescription: 'Prescription',
      lab_report: 'Lab Report',
      medical_report: 'Medical Report',
      discharge_summary: 'Discharge Summary',
      imaging: 'Imaging',
      vaccination: 'Vaccination',
    };
    return labels[docType] || docType;
  };



  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const selectedPatientData = patients.find((p) => p.patient_id === parseInt(selectedPatient));

  return (
    <Box bg="gray.50" minH="100vh" py={8}>
      <Container maxW="7xl">
        {/* Header */}
        <VStack spacing={8} align="stretch">
          {/* Title Section */}
          <Box bg="white" p={8} borderRadius="lg" boxShadow="sm">
            <Heading as="h1" size="2xl" color="gray.800" mb={2}>
              EMR Document Search
            </Heading>
            <Text color="gray.600" fontSize="lg">
              Search and access patient medical documents
            </Text>
          </Box>

          {/* Patient Selection Card */}
          <Card bg="white" boxShadow="sm">
            <CardHeader bg="gray.50" borderBottomWidth="1px" borderColor="gray.200">
              <Heading size="md" color="gray.800">
                <Flex align="center" gap={2}>
                  <Icon as={FiUser} />
                  Select Patient
                </Flex>
              </Heading>
            </CardHeader>
            <CardBody>
              <Select
                placeholder="Choose a patient..."
                value={selectedPatient}
                onChange={(e) => {
                  setSelectedPatient(e.target.value);
                  setSearchQuery('');
                  setDocTypeFilter('all');
                }}
                isDisabled={patientsLoading}
                bg="white"
                borderColor="gray.300"
                _hover={{ borderColor: 'gray.400' }}
                _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue' }}
                fontSize="md"
                size="lg"
              >
                {patients.map((patient) => (
                  <option key={patient.patient_id} value={patient.patient_id}>
                    {patient.first_name} {patient.last_name} (ID: {patient.patient_id}) - {patient.age}
                    y/o
                  </option>
                ))}
              </Select>
            </CardBody>
          </Card>

          {/* Patient Info Card */}
          {selectedPatientData && (
            <Card bg="white" boxShadow="sm" borderLeft="1px" borderLeftColor="blue.500">
              <CardBody>
                <Grid templateColumns="repeat(auto-fit, minmax(min(200px, 100%), 1fr))" gap={4}>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="600">
                      FULL NAME
                    </Text>
                    <Text fontSize="lg" color="gray.800" fontWeight="600" mt={1}>
                      {selectedPatientData.first_name} {selectedPatientData.last_name}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="600">
                      DATE OF BIRTH
                    </Text>
                    <Text fontSize="lg" color="gray.800" fontWeight="600" mt={1}>
                      {new Date(selectedPatientData.date_of_birth).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="600">
                      GENDER
                    </Text>
                    <Text fontSize="lg" color="gray.800" fontWeight="600" mt={1}>
                      {selectedPatientData.gender.charAt(0).toUpperCase() +
                        selectedPatientData.gender.slice(1)}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.500" fontWeight="600">
                      BLOOD GROUP
                    </Text>
                    <Text fontSize="lg" color="gray.800" fontWeight="600" mt={1}>
                      {selectedPatientData.blood_group}
                    </Text>
                  </Box>
                </Grid>
              </CardBody>
            </Card>
          )}

          {/* Search and Filter Section */}
          {selectedPatient && (
            <Card bg="white" boxShadow="sm">
              <CardHeader bg="gray.50" borderBottomWidth="1px" borderColor="gray.200">
                <Heading size="md" color="gray.800">
                  <Flex align="center" gap={2}>
                    <Icon as={FiSearch} />
                    Search & Filter Documents
                  </Flex>
                </Heading>
              </CardHeader>
              <CardBody>
                <VStack spacing={4} align="stretch">
                  <Input
                    placeholder="Search by document type or name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    bg="white"
                    borderColor="gray.300"
                    _hover={{ borderColor: 'gray.400' }}
                    _focus={{ borderColor: 'blue.500', boxShadow: '0 0 0 1px blue' }}
                    size="lg"
                    leftIcon={<Icon as={FiSearch} />}
                  />

                  <Box>
                    <Text fontSize="sm" fontWeight="600" color="gray.600" mb={2}>
                      Filter by Document Type:
                    </Text>
                    <Flex gap={2} flexWrap="wrap">
                      {[
                        'prescription',
                        'lab_report',
                        'medical_report',
                        'discharge_summary',
                        'imaging',
                        'vaccination',
                      ].map((type) => (
                        <Button
                          key={type}
                          size="sm"
                          variant={docTypeFilter === type ? 'solid' : 'outline'}
                          colorScheme={docTypeFilter === type ? 'blue' : 'gray'}
                          onClick={() => setDocTypeFilter(type)}
                        >
                          {getDocTypeLabel(type)}
                        </Button>
                      ))}
                    </Flex>
                  </Box>
                </VStack>
              </CardBody>
            </Card>
          )}

          {/* Documents Grid */}
          {selectedPatient && (
            <Box>
              {loading ? (
                <Flex justify="center" align="center" minH="400px">
                  <VStack spacing={4}>
                    <Text color="gray.600">Loading documents...</Text>
                  </VStack>
                </Flex>
              ) : filteredDocuments.length > 0 ? (
                <VStack spacing={6} align="stretch">
                  {/* Recent Documents Section */}
                  {filteredDocuments.length > 0 && (
                    <Box>
                      <Heading size="md" color="gray.800" mb={4}>
                        Recent Documents
                      </Heading>
                      <Grid templateColumns="repeat(auto-fit, minmax(min(300px, 100%), 1fr))" gap={6}>
                        {filteredDocuments.map((doc) => (
                          <Card
                            key={doc.doc_id}
                            bg="white"
                            boxShadow="lg"
                            cursor="pointer"
                            onClick={() => handleViewDocument(doc)}
                            _hover={{ boxShadow: 'xl' }}
                            transition="all 0.3s"
                            borderLeft="1px"
                            borderLeftColor="blue.500"
                          >
                            <CardBody>
                              <VStack spacing={4} align="stretch">
                                <Box>
                                  <Badge colorScheme="blue" fontSize="md" px={3} py={2}>
                                    {getDocTypeLabel(doc.doc_type)}
                                  </Badge>
                                  <Heading size="lg" mt={3} color="gray.800">
                                    {doc.patient_first_name} {doc.patient_last_name}
                                  </Heading>
                                </Box>

                                <Divider />

                                <VStack spacing={3} align="stretch">
                                  <Box>
                                    <Text fontSize="sm" color="gray.600" fontWeight="600">
                                      DOCUMENT TYPE
                                    </Text>
                                    <Text fontSize="lg" fontWeight="600" mt={1} color="gray.800">
                                      {getDocTypeLabel(doc.doc_type)}
                                    </Text>
                                  </Box>

                                  <Box>
                                    <Text fontSize="sm" color="gray.600" fontWeight="600">
                                      UPLOADED
                                    </Text>
                                    <Text fontSize="sm" mt={1} color="gray.700">
                                      {formatDate(doc.uploaded_at)}
                                    </Text>
                                  </Box>

                                  {doc.docs_content && (
                                    <Box>
                                      <Text fontSize="sm" color="gray.600" fontWeight="600">
                                        FILES
                                      </Text>
                                      <Text fontSize="lg" fontWeight="600" mt={1} color="gray.800">
                                        {(() => {
                                          const filesList = typeof doc.docs_content === 'string' ? JSON.parse(doc.docs_content) : doc.docs_content;
                                          return Array.isArray(filesList) ? `${filesList.length} file${filesList.length > 1 ? 's' : ''}` : 'Unknown';
                                        })()}
                                      </Text>
                                    </Box>
                                  )}
                                </VStack>

                                <Divider />

                                <Button
                                  bg="blue.500"
                                  color="white"
                                  fontWeight="600"
                                  _hover={{ bg: 'blue.600' }}
                                  onClick={() => handleViewDocument(doc)}
                                >
                                  View Full Document
                                </Button>
                              </VStack>
                            </CardBody>
                          </Card>
                        ))}
                      </Grid>
                    </Box>
                  )}
                </VStack>
              ) : (
                <Card bg="white" boxShadow="sm">
                  <CardBody>
                    <Flex justify="center" align="center" minH="200px" direction="column" gap={4}>
                      <Icon as={FiFileText} boxSize={16} color="gray.300" />
                      <VStack spacing={2} align="center">
                        <Text fontSize="lg" fontWeight="600" color="gray.700">
                          No documents found
                        </Text>
                        <Text fontSize="sm" color="gray.500">
                          {documents.length === 0
                            ? 'No documents available for this patient'
                            : 'Try adjusting your search filters'}
                        </Text>
                      </VStack>
                    </Flex>
                  </CardBody>
                </Card>
              )}
            </Box>
          )}

          {!selectedPatient && !patientsLoading && (
            <Card bg="white" boxShadow="sm">
              <CardBody>
                <Flex justify="center" align="center" minH="300px" direction="column" gap={4}>

                  <VStack spacing={2} align="center">
                    <Text fontSize="lg" fontWeight="600" color="gray.700">
                      Select a patient to begin
                    </Text>
                    <Text fontSize="sm" color="gray.500">
                      Choose a patient from the dropdown above to view their documents
                    </Text>
                  </VStack>
                </Flex>
              </CardBody>
            </Card>
          )}
        </VStack>
      </Container>

      {/* Document Preview Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="2xl">
        <ModalOverlay />
        <ModalContent bg="white">
          <ModalHeader color="gray.800">
            <HStack>
              <Icon as={FiFileText} />
              <Box>
                <Text>{getDocTypeLabel(selectedDocument?.doc_type)}</Text>
                <Text fontSize="sm" color="gray.500" fontWeight="400">
                  {selectedDocument?.patient_first_name} {selectedDocument?.patient_last_name}
                </Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            {selectedDocument?.docs_content && (() => {
              const filesList = typeof selectedDocument.docs_content === 'string' ? JSON.parse(selectedDocument.docs_content) : selectedDocument.docs_content;
              return Array.isArray(filesList) && filesList.length > 0 ? (
                <VStack spacing={4} align="stretch">
                  {filesList.map((file, idx) => (
                  <Box key={idx}>
                    <Text fontWeight="600" color="gray.800" mb={2}>
                      File {idx + 1}: {file.originalname}
                    </Text>
                    <HStack spacing={2} mb={4}>
                      <Button
                        leftIcon={<Icon as={FiDownload} />}
                        colorScheme="green"
                        size="sm"
                        onClick={() => handleDownloadFile(file)}
                      >
                        Download
                      </Button>
                      <Text fontSize="sm" color="gray.600">
                        Size: {(file.size / 1024 / 1024).toFixed(2)} MB
                      </Text>
                    </HStack>

                    {/* Image Preview */}
                    {file.mimetype && file.mimetype.includes('image') && (
                      <Box borderRadius="md" overflow="hidden" border="1px" borderColor="gray.200">
                        <Image
                          src={`${API_ORIGIN}${file.path}`}
                          alt={file.originalname}
                          maxH="400px"
                          w="100%"
                          objectFit="contain"
                        />
                      </Box>
                    )}

                    {/* PDF Download Link */}
                    {file.mimetype && file.mimetype.includes('pdf') && (
                      <Box bg="gray.50" p={4} borderRadius="md" textAlign="center">
                        <Icon as={FiFile} boxSize={8} color="red.500" mb={2} />
                        <Text color="gray.600">PDF Preview</Text>
                        <Button
                          mt={2}
                          colorScheme="red"
                          size="sm"
                          leftIcon={<Icon as={FiDownload} />}
                          onClick={() => handleDownloadFile(file)}
                        >
                          Download PDF
                        </Button>
                      </Box>
                    )}

                    {/* OCR Extracted Text */}
                    {file.plainText && (
                      <Box bg="blue.50" p={4} borderRadius="md" border="1px" borderColor="blue.200">
                        <Text fontSize="sm" fontWeight="600" color="blue.800" mb={2}>
                          OCR Extracted Text
                        </Text>
                        <Box bg="white" p={3} borderRadius="md" maxH="200px" overflowY="auto" fontSize="sm" color="gray.700" whiteSpace="pre-wrap">
                          {(() => {
                            try {
                              const parsed = JSON.parse(file.plainText);
                              return parsed.plain_text || file.plainText;
                            } catch {
                              return file.plainText;
                            }
                          })()}
                        </Box>
                      </Box>
                    )}
                  </Box>
                ))}
                </VStack>
              ) : (
                <Text color="gray.600">No files available</Text>
              );
            })()}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default DocumentSearch;
