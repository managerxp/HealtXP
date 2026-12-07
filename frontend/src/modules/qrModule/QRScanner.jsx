import { Html5Qrcode } from "html5-qrcode";
import { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  VStack,
  HStack,
  Text,
  Heading,
  Badge,
  useColorModeValue,
  Icon,
  Flex,
  Radio,
  RadioGroup,
  Stack,
  Divider,
  useToast,
} from "@chakra-ui/react";
import {
  FaQrcode,
  FaLightbulb,
  FaStop,
  FaPlay,
  FaCheckCircle,
} from "react-icons/fa";
import "./QRScanner.css";
import { useAuth } from "../../context/AuthContext";
import axios from "axios";

function QRScanner() {
  const scannerRef = useRef(null);
  const audioRef = useRef(null);
  const { user } = useAuth();
  const toast = useToast();

  const [isScanning, setIsScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [location, setLocation] = useState(null);

  const [selectedTask, setSelectedTask] = useState(null);
  const [uploadedImages, setUploadedImages] = useState({});
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!scannerRef.current) {
      scannerRef.current = new Html5Qrcode("reader", { verbose: false });
    }

    // preload beep sound
    audioRef.current = new Audio("/beep.mp3"); // place beep.mp3 inside public folder

    return () => {
      try {
        if (scannerRef.current) {
          const state = scannerRef.current.getState();
          if (state === 2 || state === 3) {
            scannerRef.current.stop().catch(() => {});
          }
        }
      } catch {}
    };
  }, []);

  // 🔊 Feedback when QR detected
  const feedback = () => {
    if (navigator.vibrate) navigator.vibrate(200);
    if (audioRef.current) audioRef.current.play().catch(() => {});
  };

  const handleQrResult = async (qrValue) => {
    try {
      const res = await axios.post(
        `${import.meta.env.VITE_API_URL}/qr-scan/tasks/by-qr`,
        {
          qr_code_value: qrValue,
          role: user.role.toLowerCase(),
          employee_id: user.id,
        },
      );
      // console.log(res.data);
      setLocation(res.data.location);
      setTasks(res.data.tasks || []);
    } catch (err) {
      console.error(err);
    }
  };

  const getManual = async () => {
    try {
      const res = await axios.post(
        `${import.meta.env.VITE_API_URL}/qr-scan/tasks/by-qr`,
        {
          qr_code_value: "HMS-25229ff5-1420-478f-9987-f9e22faf2504",
          role: "Housekeeping",
          employee_id: 6,
        },
      );
      // console.log(res.data);
      setLocation(res.data.location);
      setTasks(res.data.tasks || []);
    } catch (err) {
      console.error(err);
    }
  };

  const startScanner = async () => {
    if (!scannerRef.current || isScanning) return;

    setLoading(true);

    try {
      await scannerRef.current.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 300 },
        },
        (decodedText) => {
          // console.log("QR RESULT:", decodedText);
          feedback();
          stopScanner(); // auto stop after success
          if (user?.id) handleQrResult(decodedText);
        },
        () => {},
      );

      setIsScanning(true);
    } catch (err) {
      console.error(err);
    }

    setLoading(false);
  };

  const stopScanner = async () => {
    try {
      if (!scannerRef.current) return;

      const state = scannerRef.current.getState();

      if (state === 2 || state === 3) {
        // 2 = SCANNING, 3 = PAUSED
        await scannerRef.current.stop();
      }
    } catch (err) {
      console.log("Safe stop ignore:", err);
    }

    setIsScanning(false);
    setTorchOn(false);
  };

  // 🔦 Torch toggle
  const toggleTorch = async () => {
    try {
      const track = scannerRef.current.getRunningTrackCapabilities();
      if (!track.torch) return;

      const newState = !torchOn;
      await scannerRef.current.applyVideoConstraints({
        advanced: [{ torch: newState }],
      });
      setTorchOn(newState);
    } catch (err) {
      console.log("Torch not supported");
    }
  };

  const handleStartTask = async (task) => {
    setLoading(true);
    try {
      setSelectedTask(task);

      // API call to move task to in-progress
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/qr-scan/tasks/start`,
        {
          task_id: task.task_id,
          location_id: location?.location_id,
          qr_code_value: location.qr_code_value,
          employee_id: user.id,
        },
      );
      // console.log(response);
      setTasks((prev) =>
        prev.map((t) =>
          t.task_id === task.task_id ? { ...t, ...response.data.activity } : t,
        ),
      );

      toast({
        title: "Task started",
        description: `${task.task_name} is now in progress`,
        status: "info",
        duration: 3000,
      });
    } catch (err) {
      console.error("Error starting task:", err);
      toast({
        title: "Error",
        description: "Failed to start task",
        status: "error",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (taskId, event) => {
    try {
      const selectedFile = event.target.files[0];
      if (selectedFile.size > 5 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Image size must be less than 5MB",
          status: "error",
          duration: 3000,
          isClosable: true,
        });

        event.target.value = null;
        return;
      }

      if (!selectedFile) {
        toast({
          title: "No file selected",
          description: "Please select an image to upload",
          status: "warning",
          duration: 3000,
        });
        return;
      }

      //preview
      setUploadedImages((prev) => ({
        ...prev,
        [taskId]: URL.createObjectURL(selectedFile),
      }));

      const formData = new FormData();
      formData.append("image", selectedFile);
      formData.append("activity_id", selectedTask.activity_id);

      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/qr-scan/task/complete`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        },
      );
      // console.log(response.data);
      setTasks((prev) =>
        prev.map((t) =>
          t.task_id === taskId ? { ...t, ...response.data.task } : t,
        ),
      );

      toast({
        title: "Task completed",
        description: "Task has been marked as complete",
        status: "success",
        duration: 3000,
      });
      setSelectedTask(null);
      setUploadedImages({});
    } catch (error) {
      console.error(error);
    }
  };

  const handleCompleteTask = (task) => {
    setSelectedTask(task);
    fileInputRef.current?.click();
  };

  const getTaskStatusBadge = (status) => {
    if (status === "Completed") {
      return <Badge colorScheme="green">Completed ✓</Badge>;
    } else if (status === "In Progress") {
      return <Badge colorScheme="yellow">In Progress</Badge>;
    }
    return <Badge colorScheme="gray">Pending</Badge>;
  };

  const bgColor = useColorModeValue("gray.50", "gray.900");
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const textColor = useColorModeValue("gray.600", "gray.300");
  const taskBg = useColorModeValue("gray.50", "gray.700");

  return (
    <>
      <Box minH="100vh" bg={bgColor} py={2} px={1}>
        <VStack spacing={6} maxW="600px" mx="auto">
          {/* Header */}
          <Box textAlign="center" mb={1}>
            <Heading size="lg" mb={2}>
              <Icon as={FaQrcode} mr={2} color="blue.500" />
              Location QR Scanner
            </Heading>
            <Text color={textColor}>
              Scan QR code at your current location to record completed tasks
            </Text>
            <Badge colorScheme="blue" mt={2} p={2} borderRadius="md">
              👤 Electrician • Nurse • Sweeper
            </Badge>
          </Box>

           {/* <Button
                  size="sm"
                  variant="ghost"
                  colorScheme="red"
                  onClick={getManual}
                  mt={4}
                >
                  get
                </Button> */}

          {/* Scanner Card */}
          {!location && (
            <Box
              w="100%"
              bg={cardBg}
              borderRadius="2xl"
              boxShadow="xl"
              overflow="hidden"
              borderWidth="1px"
              borderColor={borderColor}
            >
              <Box p={6}>
                {/* Scanner Container */}
                <Box className="qr-wrapper" position="relative" w="100%">
                  <Box
                    className="reader-container"
                    position="relative"
                    bg="gray.900"
                    overflow="hidden"
                    h="280px"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                  >
                    {loading && (
                      <Box
                        className="qr-skeleton"
                        position="absolute"
                        top={0}
                        left={0}
                        right={0}
                        bottom={0}
                        bg="gray.800"
                        animation="pulse 2s infinite"
                      />
                    )}

                    <Box
                      id="reader"
                      w="100%"
                      h="100%"
                      bg="gray.800"
                      position="relative"
                      style={{ borderWidth: "0px" }}
                    />

                    {/* Overlay UI — NOT inside reader */}
                    {!isScanning && (
                      <VStack
                        position="absolute"
                        color="gray.500"
                        pointerEvents="none"
                      >
                        <Icon as={FaQrcode} boxSize={12} />
                        <Text>Scanner ready</Text>
                      </VStack>
                    )}
                  </Box>

                  {/* Controls */}
                  <Box className="qr-controls" mt={4}>
                    <HStack spacing={3} justify="center">
                      {!isScanning ? (
                        <Button
                          leftIcon={<Icon as={FaPlay} />}
                          colorScheme="blue"
                          size="lg"
                          w="100%"
                          onClick={startScanner}
                          borderRadius="full"
                        >
                          Start Scanning
                        </Button>
                      ) : (
                        <>
                          <Button
                            leftIcon={<Icon as={FaStop} />}
                            colorScheme="red"
                            variant="outline"
                            onClick={stopScanner}
                            flex={1}
                            borderRadius="full"
                          >
                            Stop
                          </Button>
                          <Button
                            leftIcon={<Icon as={FaLightbulb} />}
                            colorScheme={torchOn ? "yellow" : "gray"}
                            onClick={toggleTorch}
                            flex={1}
                            borderRadius="full"
                          >
                            {torchOn ? "Torch OFF" : "Torch ON"}
                          </Button>
                        </>
                      )}
                    </HStack>
                  </Box>
                </Box>
              </Box>
            </Box>
          )}

          {/* Location Details */}
          {location && (
            <Box
              w="100%"
              bg={cardBg}
              borderRadius="2xl"
              boxShadow="md"
              borderWidth="1px"
              borderColor={borderColor}
              p={6}
            >
              <VStack align="stretch" spacing={4}>
                <Flex justify="space-between" align="center">
                  <Heading size="md">📍 Location Details</Heading>
                  <Badge colorScheme={location.is_active ? "green" : "red"}>
                    {location.is_active ? "Active" : "Inactive"}
                  </Badge>
                </Flex>

                <Box>
                  <Text fontWeight="bold" fontSize="sm" color="gray.500">
                    Location
                  </Text>
                  <Text>{location.location_text}</Text>
                </Box>

                <HStack spacing={4} wrap="wrap">
                  <Box>
                    <Text fontWeight="bold" fontSize="sm" color="gray.500">
                      Type
                    </Text>
                    <Badge colorScheme="purple">{location.location_type}</Badge>
                  </Box>
                  {location.floor_code && (
                    <Box>
                      <Text fontWeight="bold" fontSize="sm" color="gray.500">
                        Floor
                      </Text>
                      <Text>{location.floor_code}</Text>
                    </Box>
                  )}
                  {location.room_code && (
                    <Box>
                      <Text fontWeight="bold" fontSize="sm" color="gray.500">
                        Room
                      </Text>
                      <Text>{location.room_code}</Text>
                    </Box>
                  )}
                </HStack>

                <Divider />

                {/* Tasks Section */}
                <Box>
                  {tasks.length === 0 && (
                    <Text color="gray.500" textAlign="center" py={10}>
                      No pending tasks for this location and role.
                    </Text>
                  )}
                  <Heading size="sm" mb={3}>
                    Available Tasks ({tasks.length})
                  </Heading>
                  <VStack spacing={3} align="stretch">
                    {tasks.map((task) => (
                      <Box
                        key={task.task_id}
                        p={4}
                        borderWidth="1px"
                        borderRadius="lg"
                        borderColor={borderColor}
                        bg={taskBg}
                      >
                        <Flex justify="space-between" align="center" mb={2}>
                          <Text fontWeight="bold">{task.task_name}</Text>
                          {getTaskStatusBadge(task.status)}
                        </Flex>

                        <HStack spacing={2} mb={2}>
                          <Badge colorScheme="blue">{task.role}</Badge>
                          {task.status === "Completed" && (
                            <Text fontSize="sm" color="green.500">
                              ✓ Image uploaded
                            </Text>
                          )}
                        </HStack>

                        {/* Action buttons based on status */}
                        {!task.status && (
                          <Button
                            isLoading={
                              loading && selectedTask?.task_id === task.task_id
                            }
                            size="sm"
                            colorScheme="green"
                            leftIcon={<FaPlay />}
                            onClick={() => handleStartTask(task)}
                            w="100%"
                            mt={2}
                          >
                            Start Task
                          </Button>
                        )}

                        {task.status === "In Progress" && (
                          <Button
                            size="sm"
                            colorScheme="blue"
                            leftIcon={<FaCheckCircle />}
                            onClick={() => handleCompleteTask(task)}
                            w="100%"
                            mt={2}
                          >
                            Complete & Upload Image
                          </Button>
                        )}

                        {/* uploaded image preview */}
                        {/* {uploadedImages[task.task_id] && (
                          <Box mt={2}>
                            <Text fontSize="sm" color="green.500" mb={1}>
                              Uploaded Image:
                            </Text>
                            <img
                              src={uploadedImages[task.task_id]}
                              alt="Task completed"
                              style={{
                                maxWidth: "100%",
                                maxHeight: "100px",
                                borderRadius: "8px",
                              }}
                            />
                          </Box>
                        )} */}
                      </Box>
                    ))}
                  </VStack>
                </Box>

                {location && (
                  <Button
                    size="sm"
                    variant="ghost"
                    colorScheme="red"
                    onClick={() => {
                      setLocation(null);
                      setTasks([]);
                      setUploadedImages({});
                      setSelectedTask(null);
                    }}
                    mt={4}
                  >
                    Clear & Scan New Location
                  </Button>
                )}
              </VStack>
            </Box>
          )}

          {/* Hidden file input */}
          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            style={{ display: "none" }}
            onChange={(e) => handleImageUpload(selectedTask?.task_id, e)}
          />

          {/* Info Footer */}
          <Text fontSize="sm" color={"blue"} textAlign="center">
            Scan the QR code at your designated location to mark tasks as
            completed
          </Text>
        </VStack>

        {/* Global Styles for animations */}
        <style>{`
        @keyframes scan {
          0% {
            top: 0;
          }
          50% {
            top: calc(100% - 2px);
          }
          100% {
            top: 0;
          }
        }

        @keyframes pulse {
          0%,
          100% {
            opacity: 1;
          }
          50% {
            opacity: 0.5;
          }
        }
      `}</style>
      </Box>
    </>
  );
}

export default QRScanner;
