import React, { useEffect, useState, useRef } from "react";
import {
  Card,
  CardBody,
  CardHeader,
  Heading,
  Flex,
  Box,
  SimpleGrid,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Input,
  useDisclosure,
  useToast,
  Text,
  VStack,
  HStack,
  Icon,
  Tooltip,
  Alert,
  AlertIcon,
  AlertDescription,
  Tag,
  TagLabel,
  TagLeftIcon,
  Divider,
  IconButton,
  useColorModeValue,
  Image,
  Spinner,
  TableContainer,
  Avatar,
  Grid,
  GridItem,
  Center,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
} from "@chakra-ui/react";
import {
  FiUpload,
  FiFile,
  FiCalendar,
  FiCheckCircle,
  FiAlertCircle,
  FiDownload,
  FiEye,
  FiRefreshCw,
  FiTrash2,
  FiInfo,
  FiFileText,
  FiClock,
} from "react-icons/fi";
import { MdOutlinePrecisionManufacturing, MdDoneAll } from "react-icons/md";
import { HiOutlineDocumentDuplicate } from "react-icons/hi";
import { calibrationAPI } from "../../../utils/api";

const CalibrationCertificateUpload = () => {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isViewOpen,
    onOpen: onViewOpen,
    onClose: onViewClose,
  } = useDisclosure();
  const {
    isOpen: isDeleteModalOpen,
    onOpen: onDeleteModalOpen,
    onClose: onDeleteModalClose,
  } = useDisclosure();

  const [calibrations, setCalibrations] = useState([]);
  const [selectedCalibration, setSelectedCalibration] = useState(null);
  const [selectedCertificate, setSelectedCertificate] = useState(null);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [viewLoading, setViewLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [stats, setStats] = useState({
    total: 0,
    uploaded: 0,
    pending: 0,
  });

  const cardBg = useColorModeValue("white", "gray.800");
  const headerBg = useColorModeValue("blue.50", "blue.900");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const hoverBg = useColorModeValue("blue.50", "gray.700");
  const theadBg = useColorModeValue("gray.50", "gray.700");

  const isMounted = useRef(true);

  /* ================= LOAD DATA ================= */
  const loadCalibrations = async () => {
    if (!isMounted.current) return;
    setLoading(true);
    try {
      const res = await calibrationAPI.getCompletedCalibrations();
      if (!isMounted.current) return;
      const data = res.data || [];
      setCalibrations(data);
      const uploaded = data.filter(c => c.status === "Certificate Uploaded").length;
      setStats({ total: data.length, uploaded, pending: data.length - uploaded });
    } catch {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load calibrations",
        description: "Please try again later",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    isMounted.current = true;
    loadCalibrations();
    return () => { isMounted.current = false; };
  }, []);

  /* ================= UPLOAD ================= */
  const handleUpload = async () => {
    if (!file) {
      toast({
        title: "Please select a file",
        description: "Choose a certificate file to upload",
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum file size is 5MB",
        status: "warning",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
      return;
    }

    try {
      setUploading(true);

      const formData = new FormData();
      formData.append("file", file);

      await calibrationAPI.uploadCertificate(
        selectedCalibration.calibration_id,
        formData
      );
      if (!isMounted.current) return;

      toast({
        title: "Success!",
        description: "Certificate uploaded successfully",
        status: "success",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });

      onClose();
      setFile(null);
      setSelectedCalibration(null);
      loadCalibrations();

    } catch (err) {
      if (!isMounted.current) return;
      toast({
        title: "Upload failed",
        description: err?.response?.data?.message || "Please check file format and try again",
        status: "error",
        duration: 4000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      if (isMounted.current) setUploading(false);
    }
  };

  /* ================= VIEW CERTIFICATE ================= */
  const handleViewCertificate = async (calibration) => {
    setViewLoading(true);
    setSelectedCertificate(calibration);
    onViewOpen();
    try {
      const res = await calibrationAPI.getCertificate(calibration.calibration_id);
      if (!isMounted.current) return;
      if (res.data?.certificate_url) {
        setSelectedCertificate(prev => ({
          ...prev,
          certificateUrl: res.data.certificate_url,
          certificateType: res.data.certificate_type || "image",
          uploadedAt: res.data.data?.uploaded_at || null,
        }));
      }
    } catch (err) {
      if (!isMounted.current) return;
      toast({
        title: "Failed to load certificate",
        description: err?.response?.data?.message || "Certificate not available",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      if (isMounted.current) setViewLoading(false);
    }
  };

  /* ================= DOWNLOAD CERTIFICATE ================= */
  const handleDownloadCertificate = async (calibration) => {
    try {
      const res = await calibrationAPI.downloadCertificate(calibration.calibration_id);

      if (res.data?.certificate_url) {
        // Create a temporary link to trigger download
        const url = res.data.certificate_url;
        const ext = url.split('.').pop().split('?')[0] || 'pdf';
        const link = document.createElement('a');
        link.href = url;
        link.download = `certificate_${calibration.asset_code}_${calibration.calibration_date}.${ext}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        toast({
          title: "Download started",
          description: "Certificate download initiated",
          status: "success",
          duration: 2000,
          isClosable: true,
          position: "top-right",
        });
      }
    } catch (err) {
      toast({
        title: "Download failed",
        description: err?.response?.data?.message || "Unable to download certificate",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    }
  };

  /* ================= DELETE CERTIFICATE ================= */
  const handleDeleteClick = (calibration) => {
    setItemToDelete(calibration);
    onDeleteModalOpen();
  };

  const handleDeleteConfirm = async () => {
    if (!itemToDelete) return;

    try {
      setDeleteLoading(true);

      await calibrationAPI.deleteCertificate(
        itemToDelete.calibration_id
      );
      if (!isMounted.current) return;

      toast({
        title: "Certificate deleted",
        description: `Certificate for ${itemToDelete.asset_name} has been removed successfully`,
        status: "success",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });

      onDeleteModalClose();
      setItemToDelete(null);
      loadCalibrations();
    } catch (err) {
      if (!isMounted.current) return;
      toast({
        title: "Delete failed",
        description: err?.response?.data?.message || "Unable to delete certificate",
        status: "error",
        duration: 3000,
        isClosable: true,
        position: "top-right",
      });
    } finally {
      if (isMounted.current) setDeleteLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const str = String(dateString);
    // Append local midnight time to prevent UTC shift on date-only strings
    const d = /^\d{4}-\d{2}-\d{2}$/.test(str)
      ? new Date(str + "T00:00:00")
      : new Date(str);
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "Certificate Uploaded":
        return "green";
      case "Completed":
        return "blue";
      case "In Progress":
        return "orange";
      default:
        return "gray";
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "Certificate Uploaded":
        return FiCheckCircle;
      default:
        return FiAlertCircle;
    }
  };

  const isCertificateDueSoon = (nextDate) => {
    const next = new Date(nextDate);
    const today = new Date();
    const daysUntilDue = Math.ceil((next - today) / (1000 * 60 * 60 * 24));
    return daysUntilDue <= 30 && daysUntilDue > 0;
  };

  return (
    <VStack spacing={6} align="stretch" p={{ base: 4, lg: 6 }}>
      {/* Breadcrumb Navigation */}
      <Breadcrumb mb={2}>
        <BreadcrumbItem>
          <BreadcrumbLink href="/">Dashboard</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbLink href="/calibration">Calibration</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem isCurrentPage>
          <BreadcrumbLink>Certificates</BreadcrumbLink>
        </BreadcrumbItem>
      </Breadcrumb>

      {/* Header Section */}
      <Flex justify="space-between" align="center" mb={2}>
        <VStack align="start" spacing={1}>
          <Heading size="xl" color="blue.600">
            Calibration Certificates
          </Heading>
          <Text color="gray.600" fontSize="md">
            Upload, manage and track calibration certificates
          </Text>
        </VStack>
        <Button
          leftIcon={<FiRefreshCw />}
          variant="outline"
          colorScheme="blue"
          onClick={loadCalibrations}
          isLoading={loading}
          size="md"
        >
          Refresh
        </Button>
      </Flex>

      {/* Stats Overview */}
      <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap={6} mb={6}>
        <GridItem>
          <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" h="100%">
            <CardBody>
              <VStack align="start" spacing={3}>
                <HStack spacing={3}>
                  <Center bg="blue.100" p={2} borderRadius="lg">
                    <Icon as={MdOutlinePrecisionManufacturing} color="blue.600" boxSize={6} />
                  </Center>
                  <Box>
                    <Text color="gray.600" fontSize="sm">Total Calibrations</Text>
                    <Heading size="xl" color="blue.700">{stats.total}</Heading>
                  </Box>
                </HStack>
                <Text fontSize="sm" color="gray.500">
                  All completed calibrations requiring certificates
                </Text>
              </VStack>
            </CardBody>
          </Card>
        </GridItem>
        
        <GridItem>
          <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" h="100%">
            <CardBody>
              <VStack align="start" spacing={3}>
                <HStack spacing={3}>
                  <Center bg="green.100" p={2} borderRadius="lg">
                    <Icon as={MdDoneAll} color="green.600" boxSize={6} />
                  </Center>
                  <Box>
                    <Text color="gray.600" fontSize="sm">Certificates Uploaded</Text>
                    <Heading size="xl" color="green.700">{stats.uploaded}</Heading>
                  </Box>
                </HStack>
                <Text fontSize="sm" color="gray.500">
                  Certificates successfully uploaded
                </Text>
              </VStack>
            </CardBody>
          </Card>
        </GridItem>
        
        <GridItem>
          <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm" h="100%">
            <CardBody>
              <VStack align="start" spacing={3}>
                <HStack spacing={3}>
                  <Center bg="orange.100" p={2} borderRadius="lg">
                    <Icon as={FiClock} color="orange.600" boxSize={6} />
                  </Center>
                  <Box>
                    <Text color="gray.600" fontSize="sm">Pending Upload</Text>
                    <Heading size="xl" color="orange.700">{stats.pending}</Heading>
                  </Box>
                </HStack>
                <Text fontSize="sm" color="gray.500">
                  Awaiting certificate upload
                </Text>
              </VStack>
            </CardBody>
          </Card>
        </GridItem>
      </Grid>

      {/* Calibrations Table */}
      <Card bg={cardBg} border="1px" borderColor={borderColor} shadow="sm">
        <CardHeader bg={headerBg} borderBottom="1px" borderColor={borderColor} py={4}>
          <Flex justify="space-between" align="center">
            <HStack spacing={3}>
              <Icon as={HiOutlineDocumentDuplicate} color="blue.600" boxSize={6} />
              <VStack align="start" spacing={0}>
                <Heading size="md">Calibration Records</Heading>
                <Text fontSize="sm" color="gray.600">
                  {stats.total} records • {stats.pending} require attention
                </Text>
              </VStack>
            </HStack>
            <Badge colorScheme="blue" fontSize="0.8em" px={3} py={1} borderRadius="full">
              {new Date().toLocaleDateString()}
            </Badge>
          </Flex>
        </CardHeader>

        <CardBody p={0}>
          {loading ? (
            <Center py={12}>
              <VStack spacing={4}>
                <Spinner size="xl" color="blue.500" thickness="3px" />
                <Text color="gray.500">Loading calibration records...</Text>
              </VStack>
            </Center>
          ) : calibrations.length === 0 ? (
            <Alert status="info" borderRadius="md" m={4}>
              <AlertIcon />
              <AlertDescription>
                No calibration records found. All completed calibrations will appear here.
              </AlertDescription>
            </Alert>
          ) : (
            <TableContainer maxW="100%" overflowX="auto">
              <Table variant="simple" size="md">
                <Thead bg={theadBg}>
                  <Tr>
                    <Th pl={6} width="30%">Asset Details</Th>
                    <Th width="20%">Calibration Date</Th>
                    <Th width="20%">Next Due</Th>
                    <Th width="15%">Status</Th>
                    <Th width="15%" textAlign="right" pr={6}>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {calibrations.map((c) => (
                    <Tr
                      key={c.calibration_id}
                      _hover={{ bg: hoverBg }}
                      transition="background 0.2s"
                      borderBottom="1px"
                      borderColor={borderColor}
                    >
                      <Td pl={6}>
                        <VStack align="start" spacing={2}>
                          <HStack spacing={3}>
                            <Avatar size="sm" bg="blue.100" color="blue.600" icon={<FiFileText />} />
                            <Box>
                              <Text fontWeight="bold" fontSize="md">{c.asset_name}</Text>
                              <Text fontSize="sm" color="gray.600">
                                {c.asset_code} • {c.model}
                              </Text>
                              {c.serial_number && (
                                <Text fontSize="xs" color="gray.500">
                                  SN: {c.serial_number}
                                </Text>
                              )}
                            </Box>
                          </HStack>
                        </VStack>
                      </Td>
                      <Td>
                        <HStack spacing={2}>
                          <Icon as={FiCalendar} color="blue.500" size="14px" />
                          <Text fontSize="sm">{formatDate(c.calibration_date)}</Text>
                        </HStack>
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={
                            new Date(c.next_calibration_date) < new Date()
                              ? "red"
                              : isCertificateDueSoon(c.next_calibration_date)
                              ? "orange"
                              : "green"
                          }
                          variant="subtle"
                          px={3}
                          py={1}
                          borderRadius="md"
                          fontSize="sm"
                        >
                          {formatDate(c.next_calibration_date)}
                        </Badge>
                      </Td>
                      <Td>
                        <Tag
                          colorScheme={getStatusColor(c.status)}
                          size="md"
                          borderRadius="full"
                          px={3}
                          py={1}
                          variant={c.status === "Certificate Uploaded" ? "solid" : "subtle"}
                        >
                          <TagLeftIcon as={getStatusIcon(c.status)} />
                          <TagLabel fontSize="sm">{c.status}</TagLabel>
                        </Tag>
                      </Td>
                      <Td pr={6}>
                        <HStack justify="flex-end" spacing={2}>
                          {c.status === "Certificate Uploaded" ? (
                            <>
                              <Tooltip label="View Certificate" placement="top">
                                <IconButton
                                  icon={<FiEye />}
                                  size="sm"
                                  variant="outline"
                                  colorScheme="blue"
                                  onClick={() => handleViewCertificate(c)}
                                  aria-label="View certificate"
                                />
                              </Tooltip>
                              <Tooltip label="Download Certificate" placement="top">
                                <IconButton
                                  icon={<FiDownload />}
                                  size="sm"
                                  variant="outline"
                                  colorScheme="green"
                                  onClick={() => handleDownloadCertificate(c)}
                                  aria-label="Download certificate"
                                />
                              </Tooltip>
                              <Tooltip label="Delete Certificate" placement="top">
                                <IconButton
                                  icon={<FiTrash2 />}
                                  size="sm"
                                  variant="outline"
                                  colorScheme="red"
                                  onClick={() => handleDeleteClick(c)}
                                  aria-label="Delete certificate"
                                />
                              </Tooltip>
                            </>
                          ) : (
                            <Button
                              leftIcon={<FiUpload />}
                              colorScheme="blue"
                              size="sm"
                              onClick={() => {
                                setSelectedCalibration(c);
                                setFile(null);
                                onOpen();
                              }}
                              px={4}
                            >
                              Upload
                            </Button>
                          )}
                        </HStack>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </TableContainer>
          )}
        </CardBody>
      </Card>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={onDeleteModalClose}
        size="md"
        isCentered
      >
        <ModalOverlay backdropFilter="blur(4px)" bg="blackAlpha.300" />
        <ModalContent borderRadius="2xl" overflow="hidden">
          <ModalHeader bg="red.600" color="white" py={4}>
            <HStack spacing={3}>
              <Center bg="whiteAlpha.200" p={2} borderRadius="lg">
                <Icon as={FiTrash2} />
              </Center>
              <Text fontSize="lg" fontWeight="bold">Delete Certificate</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton color="white" top={4} right={4} />

          <ModalBody py={6}>
            <VStack spacing={4} align="stretch">
              <Alert status="warning" borderRadius="lg" variant="left-accent">
                <AlertIcon />
                <AlertDescription>
                  This action cannot be undone. The certificate will be permanently deleted.
                </AlertDescription>
              </Alert>
              
              <Box p={4} bg="red.50" borderRadius="lg" border="1px" borderColor="red.100">
                <VStack align="start" spacing={2}>
                  <Text fontWeight="bold" color="red.700">ASSET DETAILS</Text>
                  <Divider />
                  <Box>
                    <Text fontSize="sm" color="gray.600">Asset Name</Text>
                    <Text fontWeight="semibold">{itemToDelete?.asset_name}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.600">Asset Code</Text>
                    <Text fontWeight="semibold">{itemToDelete?.asset_code}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="sm" color="gray.600">Calibration Date</Text>
                    <Text fontWeight="semibold">{formatDate(itemToDelete?.calibration_date)}</Text>
                  </Box>
                </VStack>
              </Box>

              <Text color="gray.600" fontSize="sm">
                Are you sure you want to delete the calibration certificate for <strong>{itemToDelete?.asset_name}</strong>?
              </Text>
            </VStack>
          </ModalBody>

          <ModalFooter borderTop="1px" borderColor="gray.200" py={4}>
            <HStack spacing={3} width="100%" justify="space-between">
              <Button
                variant="ghost"
                onClick={onDeleteModalClose}
                isDisabled={deleteLoading}
              >
                Cancel
              </Button>
              <Button
                colorScheme="red"
                leftIcon={<FiTrash2 />}
                onClick={handleDeleteConfirm}
                isLoading={deleteLoading}
                loadingText="Deleting..."
              >
                Delete Certificate
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Upload Modal */}
      <Modal
        isOpen={isOpen}
        onClose={() => {
          onClose();
          setFile(null);
        }}
        size="xl"
        isCentered
      >
        <ModalOverlay backdropFilter="blur(4px)" bg="blackAlpha.300" />
        <ModalContent borderRadius="2xl" overflow="hidden" mx={4}>
          <ModalHeader bg="blue.600" color="white" py={4}>
            <HStack spacing={3}>
              <Center bg="whiteAlpha.200" p={2} borderRadius="lg">
                <Icon as={FiUpload} />
              </Center>
              <VStack align="start" spacing={0}>
                <Text fontSize="lg" fontWeight="bold">Upload Calibration Certificate</Text>
                <Text fontSize="sm" color="blue.100">Complete the calibration process</Text>
              </VStack>
            </HStack>
          </ModalHeader>
          <ModalCloseButton color="white" top={4} right={4} />

          <ModalBody py={6}>
            <VStack spacing={6} align="stretch">
              {/* Asset Information Card */}
              <Card variant="outline" borderColor="blue.100">
                <CardBody>
                  <VStack align="start" spacing={4}>
                    <HStack spacing={2}>
                      <Icon as={FiInfo} color="blue.500" />
                      <Text fontWeight="bold" color="blue.700">ASSET INFORMATION</Text>
                    </HStack>
                    <SimpleGrid columns={2} spacing={4} width="100%">
                      <Box>
                        <Text fontSize="xs" color="gray.600" fontWeight="medium">Asset Name</Text>
                        <Text fontWeight="semibold" fontSize="lg">{selectedCalibration?.asset_name}</Text>
                      </Box>
                      <Box>
                        <Text fontSize="xs" color="gray.600" fontWeight="medium">Calibration Date</Text>
                        <Text fontWeight="semibold" fontSize="lg">
                          {formatDate(selectedCalibration?.calibration_date)}
                        </Text>
                      </Box>
                      {selectedCalibration?.asset_code && (
                        <Box>
                          <Text fontSize="xs" color="gray.600" fontWeight="medium">Asset Code</Text>
                          <Text fontWeight="semibold">{selectedCalibration.asset_code}</Text>
                        </Box>
                      )}
                      <Box>
                        <Text fontSize="xs" color="gray.600" fontWeight="medium">Next Due Date</Text>
                        <Text fontWeight="semibold" color="blue.600">
                          {formatDate(selectedCalibration?.next_calibration_date)}
                        </Text>
                      </Box>
                    </SimpleGrid>
                  </VStack>
                </CardBody>
              </Card>

              {/* File Upload Area */}
              <Card variant="outline" borderColor={file ? "green.200" : "gray.200"}>
                <CardBody>
                  <VStack spacing={4}>
                    <HStack spacing={2} width="100%">
                      <Icon as={FiFile} color={file ? "green.500" : "gray.500"} />
                      <Text fontWeight="semibold" color="gray.700">
                        Upload Certificate File
                      </Text>
                    </HStack>
                    
                    <Box
                      border="2px dashed"
                      borderColor={file ? "green.300" : "gray.300"}
                      borderRadius="xl"
                      p={8}
                      textAlign="center"
                      transition="all 0.3s"
                      bg={file ? "green.50" : "gray.50"}
                      _hover={{ borderColor: "blue.300", bg: "blue.50" }}
                      width="100%"
                    >
                      <VStack spacing={4}>
                        <Center
                          w={20}
                          h={20}
                          borderRadius="full"
                          bg={file ? "green.100" : "blue.100"}
                          color={file ? "green.500" : "blue.500"}
                        >
                          <Icon as={FiUpload} boxSize={8} />
                        </Center>
                        <VStack spacing={2}>
                          <Text fontWeight="medium" color="gray.700">
                            {file ? file.name : "Drag & drop or click to browse"}
                          </Text>
                          <Text fontSize="sm" color="gray.500">
                            {file 
                              ? `${(file.size / 1024 / 1024).toFixed(2)} MB`
                              : "Supports PDF, JPG, PNG (Max 5MB)"
                            }
                          </Text>
                        </VStack>
                        <Input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => setFile(e.target.files[0])}
                          display="none"
                          id="file-upload"
                        />
                        <label htmlFor="file-upload">
                          <Button 
                            as="span" 
                            colorScheme={file ? "green" : "blue"}
                            variant={file ? "outline" : "solid"}
                            leftIcon={file ? <FiCheckCircle /> : undefined}
                          >
                            {file ? "Change File" : "Browse Files"}
                          </Button>
                        </label>
                      </VStack>
                    </Box>
                  </VStack>
                </CardBody>
              </Card>

              {file && (
                <Alert status="success" borderRadius="lg" variant="left-accent">
                  <AlertIcon />
                  <Box>
                    <Text fontWeight="medium">File ready for upload</Text>
                    <Text fontSize="sm">
                      {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                    </Text>
                  </Box>
                </Alert>
              )}
            </VStack>
          </ModalBody>

          <ModalFooter borderTop="1px" borderColor="gray.200" py={4}>
            <HStack spacing={3} width="100%" justify="space-between">
              <Button
                variant="ghost"
                onClick={() => {
                  onClose();
                  setFile(null);
                }}
                isDisabled={uploading}
              >
                Cancel
              </Button>
              <HStack spacing={3}>
                {file && (
                  <Button
                    variant="outline"
                    colorScheme="blue"
                    onClick={() => setFile(null)}
                    isDisabled={uploading}
                  >
                    Clear
                  </Button>
                )}
                <Button
                  colorScheme="blue"
                  leftIcon={<FiUpload />}
                  onClick={handleUpload}
                  isLoading={uploading}
                  loadingText="Uploading..."
                  isDisabled={!file}
                  px={8}
                  size="lg"
                >
                  Upload Certificate
                </Button>
              </HStack>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* View Certificate Modal */}
      <Modal
        isOpen={isViewOpen}
        onClose={onViewClose}
        size="6xl"
        isCentered
      >
        <ModalOverlay backdropFilter="blur(4px)" bg="blackAlpha.300" />
        <ModalContent borderRadius="2xl" maxW="90vw" maxH="90vh">
          <ModalHeader bg="blue.600" color="white" py={4}>
            <HStack spacing={3} justify="space-between" width="100%">
              <HStack spacing={3}>
                <Center bg="whiteAlpha.200" p={2} borderRadius="lg">
                  <Icon as={FiEye} />
                </Center>
                <VStack align="start" spacing={0}>
                  <Text fontSize="lg" fontWeight="bold">Certificate Preview</Text>
                  <Text fontSize="sm" color="blue.100">
                    {selectedCertificate?.asset_name} • {formatDate(selectedCertificate?.calibration_date)}
                  </Text>
                </VStack>
              </HStack>
              <HStack spacing={2}>
                <Tooltip label="Download Certificate" placement="top">
                  <IconButton
                    icon={<FiDownload />}
                    colorScheme="blue"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDownloadCertificate(selectedCertificate)}
                    aria-label="Download certificate"
                  />
                </Tooltip>
                <Tooltip label="Delete Certificate" placement="top">
                  <IconButton
                    icon={<FiTrash2 />}
                    colorScheme="red"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteClick(selectedCertificate)}
                    aria-label="Delete certificate"
                  />
                </Tooltip>
              </HStack>
            </HStack>
          </ModalHeader>
          <ModalCloseButton color="white" top={4} right={4} />

          <ModalBody py={6}>
            {viewLoading ? (
              <Center py={12}>
                <VStack spacing={4}>
                  <Spinner size="xl" color="blue.500" thickness="3px" />
                  <Text color="gray.500">Loading certificate...</Text>
                </VStack>
              </Center>
            ) : selectedCertificate?.certificateUrl ? (
              <VStack spacing={6} align="stretch" h="100%">
                {/* Certificate Display */}
                <Box
                  border="1px"
                  borderColor="gray.200"
                  borderRadius="xl"
                  overflow="hidden"
                  h="calc(90vh - 200px)"
                  bg="gray.50"
                  position="relative"
                >
                  {selectedCertificate.certificateUrl.match(/\.(pdf)$/i) ? (
                    <iframe
                      src={selectedCertificate.certificateUrl}
                      title="Certificate PDF"
                      width="100%"
                      height="100%"
                      style={{ border: 'none' }}
                    />
                  ) : (
                    <Image
                      src={selectedCertificate.certificateUrl}
                      alt="Calibration Certificate"
                      objectFit="contain"
                      w="100%"
                      h="100%"
                    />
                  )}
                </Box>

                {/* Footer Info */}
                <HStack spacing={6} px={4}>
                  <HStack spacing={2}>
                    <Avatar size="sm" bg="blue.100" color="blue.600">
                      <Icon as={FiFileText} />
                    </Avatar>
                    <Box>
                      <Text fontSize="sm" fontWeight="medium">{selectedCertificate.asset_name}</Text>
                      <Text fontSize="xs" color="gray.600">
                        Uploaded on {formatDate(selectedCertificate?.uploadedAt)}
                      </Text>
                    </Box>
                  </HStack>
                  <Divider orientation="vertical" h={8} />
                  <Text fontSize="sm" color="gray.600">
                    Valid until: {formatDate(selectedCertificate.next_calibration_date)}
                  </Text>
                </HStack>
              </VStack>
            ) : (
              <Alert status="info" borderRadius="lg" variant="left-accent">
                <AlertIcon />
                <AlertDescription>
                  Certificate not available or cannot be displayed.
                </AlertDescription>
              </Alert>
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </VStack>
  );
};

export default CalibrationCertificateUpload;