import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Box, Button, Badge, Heading, Text, VStack, HStack, Divider,
  Textarea, useToast, Spinner, Grid, GridItem, Input, Alert,
  AlertIcon, AlertTitle, AlertDescription, SimpleGrid, Image,
  Modal, ModalOverlay, ModalContent, ModalCloseButton, useDisclosure,
  Container, Card, CardBody, Flex, Icon, Tooltip, Avatar,
  useColorModeValue, Progress, Tag, TagLabel, TagLeftIcon,
  IconButton, Collapse, Accordion, AccordionItem, AccordionButton,
  AccordionPanel, AccordionIcon, Stat, StatLabel, StatNumber,
  StatHelpText, List, ListItem, ListIcon,
} from "@chakra-ui/react";
import { 
  FaArrowLeft, FaComment, FaPaperclip, FaCheckCircle, 
  FaClock, FaUser, FaBuilding, FaExclamationTriangle,
  FaInfoCircle, FaHistory, FaDownload, FaEye,
  FaEnvelope, FaPhone, FaCalendarAlt, FaTag, FaFlag,
  FaThumbsUp, FaShare, FaPrint, FaLock, FaUnlockAlt
} from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../../context/AuthContext";
import { complaintAPI } from "../../utils/api";
import {
  STATUS_COLORS   as STATUS_COLOR,
  PRIORITY_COLORS as PRIORITY_COLOR,
  getNextStatus,
} from "./complaintConstants";

const MotionBox = motion(Box);
const MotionCard = motion(Card);

const IMG_BASE = (import.meta.env.VITE_API_URL || "http://localhost:6100/api").replace("/api", "");

const ComplaintDetail = () => {
  const { id }       = useParams();
  const navigate     = useNavigate();
  const toast        = useToast();
  const { user }     = useAuth();
  const lightbox     = useDisclosure();

  const [complaint, setComplaint]     = useState(null);
  const [loading, setLoading]         = useState(true);
  const [comment, setComment]         = useState("");
  const [otp, setOtp]                 = useState("");
  const [actionLoading, setAct]       = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState("");
  const [showAuditLog, setShowAuditLog] = useState(false);

  // Colors
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.100", "gray.700");
  const hoverBg = useColorModeValue("gray.50", "gray.700");

  const isAdmin = user?.role === "admin";
  const isAssigned = complaint?.assigned_to === user?.id;
  const canUpdateStatus = (isAdmin || isAssigned) && complaint?.status !== "CLOSED";

  const load = async () => {
    setLoading(true);
    try {
      const res = await complaintAPI.getById(id);
      setComplaint(res.data.data);
    } catch {
      toast({ title: "Failed to load complaint", status: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const handleStatusUpdate = async (nextStatus) => {
    setAct(true);
    try {
      await complaintAPI.updateStatus({ complaint_id: Number(id), status: nextStatus });
      toast({ 
        title: "Status updated successfully!", 
        description: `Marked as ${nextStatus.replace(/_/g, " ")}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      load();
    } catch (err) {
      toast({ 
        title: err.response?.data?.message || "Failed to update status", 
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setAct(false);
    }
  };

  const handleComment = async () => {
    if (!comment.trim()) return;
    setAct(true);
    try {
      await complaintAPI.addComment({ complaint_id: Number(id), comment });
      setComment("");
      toast({ title: "Comment added successfully", status: "success", duration: 2000 });
      load();
    } catch {
      toast({ title: "Failed to add comment", status: "error" });
    } finally {
      setAct(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp.trim()) return;
    setAct(true);
    try {
      await complaintAPI.verifyOtp({ complaint_id: Number(id), otp });
      toast({ 
        title: "Complaint closed successfully!", 
        description: "Thank you for confirming resolution.",
        status: "success",
        duration: 5000,
      });
      setOtp("");
      load();
    } catch (err) {
      toast({ title: err.response?.data?.message || "Invalid OTP", status: "error" });
    } finally {
      setAct(false);
    }
  };

  const handleResendOtp = async () => {
    setAct(true);
    try {
      await complaintAPI.resendOtp({ complaint_id: Number(id) });
      toast({ title: "OTP resent successfully", description: "Check your email", status: "info" });
    } catch {
      toast({ title: "Failed to resend OTP", status: "error" });
    } finally {
      setAct(false);
    }
  };

  const getPriorityIcon = (priority) => {
    switch(priority) {
      case 'CRITICAL': return FaExclamationTriangle;
      case 'HIGH': return FaFlag;
      default: return FaTag;
    }
  };

  const getStatusProgress = (status) => {
    switch(status) {
      case 'OPEN': return 20;
      case 'IN_PROGRESS': return 40;
      case 'RESOLVED_PENDING_CONFIRMATION': return 80;
      case 'RESOLVED': return 100;
      case 'CLOSED': return 100;
      default: return 0;
    }
  };

  if (loading) return (
    <Flex justify="center" align="center" h="100vh">
      <Spinner size="xl" thickness="4px" speed="0.65s" color="blue.500" />
    </Flex>
  );
  
  if (!complaint) return (
    <Container maxW="container.md" py={20}>
      <Alert status="error" borderRadius="lg">
        <AlertIcon />
        <AlertTitle>Complaint not found!</AlertTitle>
        <AlertDescription>The requested complaint does not exist or you don't have access.</AlertDescription>
      </Alert>
      <Button mt={4} leftIcon={<FaArrowLeft />} onClick={() => navigate(-1)}>
        Go Back
      </Button>
    </Container>
  );

  const nextStatus = getNextStatus(complaint.status);
  const progressValue = getStatusProgress(complaint.status);

  return (
    <Box minH="100vh" bg="gray.50" py={8}>
      <Container maxW="1200px">
        {/* Header */}
        <MotionBox
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Flex 
            direction={{ base: "column", md: "row" }} 
            justify="space-between" 
            align={{ base: "stretch", md: "center" }}
            mb={6}
            gap={4}
          >
            <HStack>
              <IconButton
                icon={<FaArrowLeft />}
                variant="ghost"
                onClick={() => navigate(-1)}
                aria-label="Go back"
                borderRadius="full"
              />
              <Box>
                <HStack spacing={2} mb={1}>
                  <Text fontFamily="mono" fontSize="sm" color="gray.500">
                    {complaint.complaint_number || `#${complaint.complaint_id}`}
                  </Text>
                  <Badge colorScheme={PRIORITY_COLOR[complaint.priority]} borderRadius="full" px={2}>
                    {complaint.priority}
                  </Badge>
                  <Badge colorScheme={STATUS_COLOR[complaint.status]} borderRadius="full" px={2}>
                    {complaint.status.replace(/_/g, " ")}
                  </Badge>
                </HStack>
                <Heading size="lg" color="gray.800">
                  {complaint.title}
                </Heading>
              </Box>
            </HStack>
            
           
          </Flex>

          {/* Progress Bar */}
          <Card bg={cardBg} p={4} mb={6} borderRadius="lg" boxShadow="sm">
            <Flex direction={{ base: "column", sm: "row" }} justify="space-between" align="center" mb={2}>
              <Text fontSize="sm" fontWeight="semibold" color="gray.600">Complaint Progress</Text>
              <Text fontSize="sm" color="blue.600">{progressValue}% Complete</Text>
            </Flex>
            <Progress value={progressValue} size="lg" colorScheme="blue" borderRadius="full" />
            <SimpleGrid columns={{ base: 2, md: 5 }} spacing={2} mt={3}>
              {['Open', 'In Progress', 'Review', 'Resolved', 'Closed'].map((stage, idx) => (
                <Flex key={stage} align="center" gap={1}>
                  <Box 
                    w="8px" 
                    h="8px" 
                    borderRadius="full" 
                    bg={idx * 20 <= progressValue ? "blue.500" : "gray.200"} 
                  />
                  <Text fontSize="xs" color={idx * 20 <= progressValue ? "blue.600" : "gray.400"}>
                    {stage}
                  </Text>
                </Flex>
              ))}
            </SimpleGrid>
          </Card>

          {/* Main Content Grid */}
          <Grid templateColumns={{ base: "1fr", lg: "2fr 1fr" }} gap={6} mb={6}>
            {/* Left Column */}
            <GridItem>
              <VStack spacing={6} align="stretch">
                {/* Description */}
                <MotionCard
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 }}
                  bg={cardBg}
                  p={6}
                  borderRadius="lg"
                  boxShadow="sm"
                >
                  <Flex align="center" gap={2} mb={4}>
                    <Icon as={FaInfoCircle} color="blue.500" />
                    <Heading size="sm">Description</Heading>
                  </Flex>
                  <Text whiteSpace="pre-wrap" lineHeight="tall">
                    {complaint.description}
                  </Text>
                </MotionCard>

                {/* Housekeeping Details */}
                {complaint.area_type && (
                  <MotionCard
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 }}
                    bg="orange.50"
                    p={6}
                    borderRadius="lg"
                    border="1px solid"
                    borderColor="orange.200"
                  >
                    <Flex align="center" gap={2} mb={4}>
                      <Icon as={FaBuilding} color="orange.600" />
                      <Heading size="sm" color="orange.800">Housekeeping Details</Heading>
                    </Flex>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                      <Box>
                        <Text fontSize="xs" color="orange.600" fontWeight="semibold">Area Type</Text>
                        <Text fontSize="sm">{complaint.area_type}</Text>
                      </Box>
                      <Box>
                        <Text fontSize="xs" color="orange.600" fontWeight="semibold">Issue Type</Text>
                        <Text fontSize="sm">{complaint.issue_type}</Text>
                      </Box>
                      <Box>
                        <Text fontSize="xs" color="orange.600" fontWeight="semibold">Severity</Text>
                        <Badge colorScheme={complaint.severity === "Infection Risk" ? "red" : "orange"}>
                          {complaint.severity}
                        </Badge>
                      </Box>
                      {complaint.location_description && (
                        <Box>
                          <Text fontSize="xs" color="orange.600" fontWeight="semibold">Location</Text>
                          <Text fontSize="sm">{complaint.location_description}</Text>
                        </Box>
                      )}
                    </SimpleGrid>
                  </MotionCard>
                )}

                {/* Attachments */}
                {complaint.attachments?.length > 0 && (
                  <MotionCard
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 }}
                    bg={cardBg}
                    p={6}
                    borderRadius="lg"
                    boxShadow="sm"
                  >
                    <Flex align="center" gap={2} mb={4}>
                      <Icon as={FaPaperclip} color="blue.500" />
                      <Heading size="sm">Attachments ({complaint.attachments.length})</Heading>
                    </Flex>
                    <SimpleGrid columns={{ base: 2, sm: 3, md: 4 }} spacing={3}>
                      {complaint.attachments.map((att, idx) => (
                        <MotionBox
                          key={att.attachment_id}
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ delay: idx * 0.05 }}
                          cursor="pointer"
                          onClick={() => { 
                            setLightboxSrc(`${IMG_BASE}${att.file_path}`); 
                            lightbox.onOpen(); 
                          }}
                        >
                          <Box
                            borderRadius="lg"
                            overflow="hidden"
                            border="1px solid"
                            borderColor={borderColor}
                            _hover={{ transform: "translateY(-4px)", boxShadow: "md" }}
                            transition="all 0.2s"
                          >
                            <Image
                              src={`${IMG_BASE}${att.file_path}`}
                              alt={att.file_name}
                              h="120px"
                              w="100%"
                              objectFit="cover"
                            />
                            <Box p={2}>
                              <Text fontSize="xs" noOfLines={1}>{att.file_name}</Text>
                              <Text fontSize="xs" color="gray.500">
                                {Math.round(att.file_size / 1024)} KB
                              </Text>
                            </Box>
                          </Box>
                        </MotionBox>
                      ))}
                    </SimpleGrid>
                  </MotionCard>
                )}

                {/* Comments Section */}
                <MotionCard
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 }}
                  bg={cardBg}
                  p={6}
                  borderRadius="lg"
                  boxShadow="sm"
                >
                  <Flex align="center" gap={2} mb={4}>
                    <Icon as={FaComment} color="blue.500" />
                    <Heading size="sm">Comments ({complaint.comments?.length || 0})</Heading>
                  </Flex>

                  <VStack align="stretch" spacing={3} mb={4}>
                    <AnimatePresence>
                      {complaint.comments?.map((c, idx) => (
                        <MotionBox
                          key={c.comment_id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.05 }}
                          bg={hoverBg}
                          p={3}
                          borderRadius="lg"
                        >
                          <Flex justify="space-between" mb={2}>
                            <HStack spacing={2}>
                              <Avatar size="xs" name={c.commenter_name} />
                              <Text fontWeight="medium" fontSize="sm">{c.commenter_name}</Text>
                            </HStack>
                            <Text fontSize="xs" color="gray.500">
                              {new Date(c.created_at).toLocaleString()}
                            </Text>
                          </Flex>
                          <Text fontSize="sm">{c.comment}</Text>
                        </MotionBox>
                      ))}
                    </AnimatePresence>
                  </VStack>

                  {complaint.status !== "CLOSED" && (
                    <Flex gap={2}>
                      <Textarea
                        placeholder="Add a comment..."
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        size="sm"
                        rows={2}
                        borderRadius="lg"
                        _focus={{ borderColor: "blue.400", boxShadow: "0 0 0 1px blue.400" }}
                      />
                      <Button
                        colorScheme="blue"
                        size="sm"
                        onClick={handleComment}
                        isLoading={actionLoading}
                        leftIcon={<FaComment />}
                        borderRadius="full"
                        alignSelf="flex-end"
                      >
                        Post
                      </Button>
                    </Flex>
                  )}
                </MotionCard>
              </VStack>
            </GridItem>

            {/* Right Column */}
            <GridItem>
              <VStack spacing={6} align="stretch" position="sticky" top="20px">
                {/* Info Card */}
                <MotionCard
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 }}
                  bg={cardBg}
                  p={6}
                  borderRadius="lg"
                  boxShadow="sm"
                >
                  <Heading size="sm" mb={4}>Complaint Information</Heading>
                  <VStack align="stretch" spacing={3}>
                    <Box>
                      <Text fontSize="xs" color="gray.500" mb={1}>Category</Text>
                      <Tag colorScheme="blue" borderRadius="full">
                        <TagLeftIcon as={FaTag} />
                        <TagLabel>{complaint.category}</TagLabel>
                      </Tag>
                    </Box>

                    <Box>
                      <Text fontSize="xs" color="gray.500" mb={1}>Raised By</Text>
                      <HStack spacing={2}>
                        <Avatar size="xs" name={complaint.raised_by_name} />
                        <Text fontSize="sm">{complaint.raised_by_name}</Text>
                      </HStack>
                    </Box>

                    <Box>
                      <Text fontSize="xs" color="gray.500" mb={1}>Assigned To</Text>
                      {complaint.assigned_to_name ? (
                        <HStack spacing={2}>
                          <Avatar size="xs" name={complaint.assigned_to_name} />
                          <Text fontSize="sm">{complaint.assigned_to_name}</Text>
                        </HStack>
                      ) : (
                        <Badge colorScheme="gray" borderRadius="full">Unassigned</Badge>
                      )}
                    </Box>

                    <Box>
                      <Text fontSize="xs" color="gray.500" mb={1}>Created Date</Text>
                      <HStack spacing={2}>
                        <Icon as={FaCalendarAlt} color="gray.500" boxSize={3} />
                        <Text fontSize="sm">{new Date(complaint.created_at).toLocaleString()}</Text>
                      </HStack>
                    </Box>

                    {complaint.resolved_at && (
                      <Box>
                        <Text fontSize="xs" color="gray.500" mb={1}>Resolved Date</Text>
                        <HStack spacing={2}>
                          <Icon as={FaCheckCircle} color="green.500" boxSize={3} />
                          <Text fontSize="sm">{new Date(complaint.resolved_at).toLocaleString()}</Text>
                        </HStack>
                      </Box>
                    )}

                    {complaint.closed_at && (
                      <Box>
                        <Text fontSize="xs" color="gray.500" mb={1}>Closed Date</Text>
                        <HStack spacing={2}>
                          <Icon as={FaLock} color="gray.500" boxSize={3} />
                          <Text fontSize="sm">{new Date(complaint.closed_at).toLocaleString()}</Text>
                        </HStack>
                      </Box>
                    )}
                  </VStack>

                  {/* Status Update Button */}
                  {nextStatus && canUpdateStatus && (
                    <Button
                      mt={6}
                      colorScheme={nextStatus === "CLOSED" ? "red" : "blue"}
                      size="md"
                      w="full"
                      isLoading={actionLoading}
                      onClick={() => handleStatusUpdate(nextStatus)}
                      leftIcon={nextStatus === "IN_PROGRESS" ? <FaClock /> : <FaCheckCircle />}
                      borderRadius="full"
                      _hover={{ transform: "translateY(-2px)", boxShadow: "lg" }}
                      transition="all 0.2s"
                    >
                      Mark as {nextStatus.replace(/_/g, " ")}
                    </Button>
                  )}
                </MotionCard>

                {/* OTP Section */}
                {complaint.status === "RESOLVED_PENDING_CONFIRMATION" && (
                  <MotionCard
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 }}
                    bg="blue.50"
                    p={6}
                    borderRadius="lg"
                    border="1px solid"
                    borderColor="blue.200"
                  >
                    <Flex align="center" gap={2} mb={4}>
                      <Icon as={FaEnvelope} color="blue.600" />
                      <Heading size="sm" color="blue.800">OTP Verification Required</Heading>
                    </Flex>
                    <Text fontSize="sm" mb={3}>
                      Your complaint has been resolved. Enter the OTP sent to your email to confirm closure.
                    </Text>
                    <VStack spacing={3}>
                      <Input
                        placeholder="Enter 6-digit OTP"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        maxW="200px"
                        size="lg"
                        textAlign="center"
                        fontSize="lg"
                        letterSpacing="wider"
                        borderRadius="full"
                      />
                      <HStack spacing={2}>
                        <Button
                          size="sm"
                          colorScheme="green"
                          onClick={handleVerifyOtp}
                          isLoading={actionLoading}
                          leftIcon={<FaCheckCircle />}
                          borderRadius="full"
                        >
                          Verify & Close
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleResendOtp}
                          isLoading={actionLoading}
                          leftIcon={<FaEnvelope />}
                          borderRadius="full"
                        >
                          Resend OTP
                        </Button>
                      </HStack>
                    </VStack>
                  </MotionCard>
                )}

                {/* Audit Log Accordion */}
                {complaint.logs?.length > 0 && (
                  <MotionCard
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 }}
                    bg={cardBg}
                    borderRadius="lg"
                    boxShadow="sm"
                    overflow="hidden"
                  >
                    <Accordion allowToggle>
                      <AccordionItem border="none">
                        <AccordionButton py={4} px={6} _hover={{ bg: hoverBg }}>
                          <Flex align="center" gap={2} flex="1">
                            <Icon as={FaHistory} color="blue.500" />
                            <Heading size="sm">Audit Log ({complaint.logs.length})</Heading>
                          </Flex>
                          <AccordionIcon />
                        </AccordionButton>
                        <AccordionPanel pb={4} px={6}>
                          <VStack align="stretch" spacing={2}>
                            {complaint.logs.map((l) => (
                              <Box key={l.log_id} p={2} bg={hoverBg} borderRadius="md">
                                <Flex justify="space-between" mb={1}>
                                  <Badge colorScheme="blue">{l.action}</Badge>
                                  <Text fontSize="xs" color="gray.500">
                                    {new Date(l.created_at).toLocaleString()}
                                  </Text>
                                </Flex>
                                {l.old_status && (
                                  <Text fontSize="xs">
                                    Status: {l.old_status} → {l.new_status}
                                  </Text>
                                )}
                                <Text fontSize="xs" color="gray.600">
                                  By: {l.performed_by_name}
                                </Text>
                                {l.notes && (
                                  <Text fontSize="xs" color="gray.500" mt={1}>
                                    Note: {l.notes}
                                  </Text>
                                )}
                              </Box>
                            ))}
                          </VStack>
                        </AccordionPanel>
                      </AccordionItem>
                    </Accordion>
                  </MotionCard>
                )}
              </VStack>
            </GridItem>
          </Grid>
        </MotionBox>
      </Container>

      {/* Lightbox Modal */}
      <Modal isOpen={lightbox.isOpen} onClose={lightbox.onClose} size="xl" isCentered>
        <ModalOverlay backdropFilter="blur(10px)" />
        <ModalContent bg="transparent" boxShadow="none" maxW="90vw">
          <ModalCloseButton color="white" zIndex={10} bg="blackAlpha.500" borderRadius="full" />
          <Image 
            src={lightboxSrc} 
            alt="Attachment preview" 
            borderRadius="lg" 
            maxH="80vh" 
            objectFit="contain"
            mx="auto"
          />
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default ComplaintDetail;