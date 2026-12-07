import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Button,
  Box,
  Text,
  Flex,
  HStack,
  VStack,
  Icon,
  Badge,
  useToast,
  Spinner,
} from "@chakra-ui/react";
import {
  FaCamera,
  FaCheck,
  FaExclamationTriangle,
} from "react-icons/fa";

// Helper to load external CDN script
const loadScript = (src) => {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve();
    script.onerror = (err) => reject(err);
    document.head.appendChild(script);
  });
};

// Shutter sound generator using Web Audio API
const playShutterSound = () => {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(850, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(350, audioCtx.currentTime + 0.09);

    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.09);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.09);
  } catch (e) {
    // Ignore audio restriction
  }
};

const FaceBlinkCameraModal = ({
  isOpen,
  onClose,
  onCapture,
  title = "Capture Photo",
}) => {
  const toast = useToast();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const animFrameIdRef = useRef(null);
  const faceMeshRef = useRef(null);

  // Component states
  const [cameraLoading, setCameraLoading] = useState(true);
  const [cameraError, setCameraError] = useState(null);
  const [faceDetected, setFaceDetected] = useState(false);
  const [blinkDetected, setBlinkDetected] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);
  const [isFlashing, setIsFlashing] = useState(false);

  // State machine tracking for blinks
  const eyeStateRef = useRef({
    wasOpen: false,
    closedFrames: 0,
    isCapturing: false,
  });

  // Calculate Euclidean distance between 2 landmark points
  const dist = (p1, p2) => {
    return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
  };

  // Calculate Eye Aspect Ratio (EAR) from landmarks
  const calculateEAR = (landmarks, indices) => {
    const [i1, i2, i3, i4, i5, i6] = indices;
    const p1 = landmarks[i1];
    const p2 = landmarks[i2];
    const p3 = landmarks[i3];
    const p4 = landmarks[i4];
    const p5 = landmarks[i5];
    const p6 = landmarks[i6];

    if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6) return 0.3;

    const vert1 = dist(p2, p6);
    const vert2 = dist(p3, p5);
    const horiz = dist(p1, p4);

    if (horiz === 0) return 0;
    return (vert1 + vert2) / (2.0 * horiz);
  };

  // Store image and update profile form
  const saveAndClose = useCallback(
    (dataUrl) => {
      // Convert DataURL -> Blob -> File
      const arr = dataUrl.split(",");
      const mime = arr[0].match(/:(.*?);/)[1];
      const bstr = atob(arr[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      const blob = new Blob([u8arr], { type: mime });
      const file = new File([blob], `profile_photo_${Date.now()}.jpg`, {
        type: "image/jpeg",
      });

      // Pass file & preview directly to parent form state
      onCapture(file, dataUrl);

      toast({
        title: "Photo Stored Successfully",
        description: "Profile photo has been captured and attached.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      onClose();
    },
    [onCapture, onClose, toast]
  );

  // Capture frame from video to canvas and automatically store it
  const triggerCapture = useCallback(() => {
    if (!videoRef.current) return;

    // Flash & Shutter
    setIsFlashing(true);
    playShutterSound();
    setTimeout(() => setIsFlashing(false), 200);

    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    const ctx = canvas.getContext("2d");
    // Mirror the canvas image to match video selfie view
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    setCapturedImage(dataUrl);
    setBlinkDetected(true);

    // Auto-store and close modal after a brief 500ms preview
    setTimeout(() => {
      saveAndClose(dataUrl);
    }, 500);
  }, [saveAndClose]);

  // Handle FaceMesh Results
  const onFaceMeshResults = useCallback(
    (results) => {
      if (eyeStateRef.current.isCapturing || capturedImage) return;

      if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
        setFaceDetected(true);
        const landmarks = results.multiFaceLandmarks[0];

        // Left Eye Indices in MediaPipe FaceMesh: [33, 159, 158, 133, 153, 145]
        const leftEAR = calculateEAR(landmarks, [33, 159, 158, 133, 153, 145]);
        // Right Eye Indices: [362, 386, 385, 263, 380, 374]
        const rightEAR = calculateEAR(landmarks, [362, 386, 385, 263, 380, 374]);

        const avgEAR = (leftEAR + rightEAR) / 2.0;

        // Blink Detection Thresholds
        const EYE_OPEN_THRESH = 0.22;
        const EYE_CLOSED_THRESH = 0.16;

        if (avgEAR > EYE_OPEN_THRESH) {
          eyeStateRef.current.wasOpen = true;

          // If was closed previously and now open -> BLINK COMPLETED!
          if (
            eyeStateRef.current.closedFrames >= 1 &&
            eyeStateRef.current.closedFrames <= 10 &&
            !eyeStateRef.current.isCapturing
          ) {
            eyeStateRef.current.isCapturing = true;
            setBlinkDetected(true);

            // Brief 120ms delay so eyes are fully open & alert in the photo
            setTimeout(() => {
              triggerCapture();
            }, 120);
          }
          eyeStateRef.current.closedFrames = 0;
        } else if (avgEAR < EYE_CLOSED_THRESH && eyeStateRef.current.wasOpen) {
          // Eye currently closed
          eyeStateRef.current.closedFrames += 1;
        }
      } else {
        setFaceDetected(false);
        eyeStateRef.current.closedFrames = 0;
      }
    },
    [capturedImage, triggerCapture]
  );

  // Initialize Camera immediately when modal is open
  useEffect(() => {
    let isActive = true;

    if (!isOpen) {
      // Clean up when modal is closed
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      return;
    }

    setCameraLoading(true);
    setCameraError(null);
    setCapturedImage(null);
    setFaceDetected(false);
    setBlinkDetected(false);
    eyeStateRef.current = { wasOpen: false, closedFrames: 0, isCapturing: false };

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: "user",
          },
          audio: false,
        });

        if (!isActive) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            if (videoRef.current && isActive) {
              videoRef.current
                .play()
                .catch((err) => console.log("Play err:", err));
              setCameraLoading(false);
            }
          };
        }
      } catch (err) {
        console.error("Camera error:", err);
        if (isActive) {
          setCameraError(
            err.name === "NotAllowedError"
              ? "Camera permission denied. Please allow camera access in your browser."
              : "Could not access webcam. Please check if your camera is connected."
          );
          setCameraLoading(false);
        }
      }
    };

    // Initialize MediaPipe FaceMesh in background
    const initFaceMeshAI = async () => {
      try {
        await loadScript(
          "https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js"
        );

        if (!isActive || !window.FaceMesh) return;

        const faceMesh = new window.FaceMesh({
          locateFile: (file) =>
            `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
        });

        faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        faceMesh.onResults(onFaceMeshResults);
        faceMeshRef.current = faceMesh;

        // Continuous processing loop using requestAnimationFrame
        let isProcessing = false;
        const processFrame = async () => {
          if (!isActive) return;

          if (
            videoRef.current &&
            videoRef.current.readyState >= 2 &&
            faceMeshRef.current &&
            !eyeStateRef.current.isCapturing &&
            !isProcessing
          ) {
            isProcessing = true;
            try {
              await faceMeshRef.current.send({ image: videoRef.current });
            } catch (e) {
              // Frame send error
            } finally {
              isProcessing = false;
            }
          }

          animFrameIdRef.current = requestAnimationFrame(processFrame);
        };

        animFrameIdRef.current = requestAnimationFrame(processFrame);
      } catch (err) {
        console.warn("FaceMesh AI loading failed, manual capture still available:", err);
      }
    };

    startCamera();
    initFaceMeshAI();

    return () => {
      isActive = false;
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [isOpen, onFaceMeshResults]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
      <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(3px)" />
      <ModalContent
        borderRadius="12px"
        overflow="hidden"
        boxShadow="0 16px 40px rgba(0,0,0,0.18)"
        border="1px solid #e8ecf1"
      >
        <ModalHeader
          fontSize="14px"
          fontWeight="600"
          color="#2c3e50"
          pb="10px"
          borderBottom="1px solid #e8ecf1"
        >
          <Flex align="center" justify="space-between" pr="24px">
            <HStack spacing="8px">
              <Icon as={FaCamera} color="#1a73e8" />
              <Text>{title}</Text>
            </HStack>

            <Badge
              colorScheme={
                cameraLoading
                  ? "gray"
                  : blinkDetected
                  ? "purple"
                  : faceDetected
                  ? "green"
                  : "orange"
              }
              fontSize="11px"
              px="8px"
              py="2px"
              borderRadius="full"
            >
              {cameraLoading
                ? "Starting Camera..."
                : blinkDetected
                ? "✓ Blink Detected • Storing Photo..."
                : faceDetected
                ? "✓ Face Detected • Blink to Snap"
                : "Position Face in Frame"}
            </Badge>
          </Flex>
        </ModalHeader>
        <ModalCloseButton size="sm" />

        <ModalBody p={0} position="relative" bg="#0f172a">
          {/* Shutter Flash Animation */}
          {isFlashing && (
            <Box
              position="absolute"
              inset={0}
              bg="white"
              zIndex={50}
              animation="flash 0.2s ease-out"
              sx={{
                "@keyframes flash": {
                  "0%": { opacity: 0.95 },
                  "100%": { opacity: 0 },
                },
              }}
            />
          )}

          {/* Camera / Video Container */}
          <Box
            position="relative"
            w="100%"
            h={{ base: "320px", sm: "380px" }}
            display="flex"
            alignItems="center"
            justifyContent="center"
            overflow="hidden"
            bg="black"
          >
            {/* Live WebRTC Video element */}
            <video
              ref={videoRef}
              playsInline
              autoPlay
              muted
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: "scaleX(-1)", // Mirror selfie preview
                display: capturedImage ? "none" : "block",
              }}
            />

            {/* Error Message */}
            {cameraError && (
              <VStack
                position="absolute"
                inset={0}
                bg="#0f172a"
                p={6}
                spacing={3}
                color="white"
                justify="center"
                textAlign="center"
                zIndex={10}
              >
                <Icon as={FaExclamationTriangle} fontSize="32px" color="#f59e0b" />
                <Text fontSize="13px" fontWeight="600">
                  Camera Access Issue
                </Text>
                <Text fontSize="12px" color="#94a3b8" maxW="360px">
                  {cameraError}
                </Text>
              </VStack>
            )}

            {/* Camera Loading Spinner Overlay */}
            {cameraLoading && !cameraError && (
              <VStack
                position="absolute"
                inset={0}
                bg="#0f172a"
                spacing={3}
                color="white"
                justify="center"
                zIndex={10}
              >
                <Spinner size="lg" color="#1a73e8" thickness="3px" />
                <Text fontSize="12px" color="#94a3b8">
                  Accessing camera…
                </Text>
              </VStack>
            )}

            {/* Captured Snapshot Preview */}
            {capturedImage && (
              <Box position="absolute" inset={0} zIndex={20} bg="black">
                <img
                  src={capturedImage}
                  alt="Captured profile"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
                <Box
                  position="absolute"
                  top="12px"
                  left="12px"
                  bg="rgba(15, 23, 42, 0.85)"
                  px="10px"
                  py="4px"
                  borderRadius="6px"
                >
                  <Text fontSize="11px" fontWeight="600" color="#22c55e">
                    ✓ Photo Captured & Storing...
                  </Text>
                </Box>
              </Box>
            )}

            {/* Face Alignment Oval Overlay */}
            {!capturedImage && !cameraLoading && !cameraError && (
              <>
                <Box
                  position="absolute"
                  w={{ base: "190px", sm: "230px" }}
                  h={{ base: "250px", sm: "290px" }}
                  borderRadius="50%"
                  border="2.5px dashed"
                  borderColor={
                    faceDetected
                      ? blinkDetected
                        ? "#3b82f6"
                        : "#22c55e"
                      : "rgba(255,255,255,0.4)"
                  }
                  boxShadow={
                    faceDetected
                      ? "0 0 20px rgba(34, 197, 94, 0.35)"
                      : "none"
                  }
                  pointerEvents="none"
                  transition="all 0.2s ease"
                />

                {/* Status Bar Floating Header */}
                <Box
                  position="absolute"
                  bottom="16px"
                  left="50%"
                  transform="translateX(-50%)"
                  bg="rgba(15, 23, 42, 0.85)"
                  backdropFilter="blur(8px)"
                  px="14px"
                  py="6px"
                  borderRadius="full"
                  border="1px solid rgba(255,255,255,0.12)"
                  zIndex={5}
                >
                  <HStack spacing="8px">
                    <Box
                      w="8px"
                      h="8px"
                      borderRadius="50%"
                      bg={faceDetected ? "#22c55e" : "#eab308"}
                    />
                    <Text fontSize="11.5px" fontWeight="500" color="white">
                      {faceDetected
                        ? "Blink your eyes to snap & store 📸"
                        : "Align your face in the oval"}
                    </Text>
                  </HStack>
                </Box>
              </>
            )}
          </Box>
        </ModalBody>

        <ModalFooter
          bg="white"
          py="12px"
          px="16px"
          borderTop="1px solid #e8ecf1"
          justifyContent="space-between"
        >
          <Button
            size="sm"
            h="32px"
            variant="outline"
            borderColor="#d0d5dd"
            color="#5f6b7a"
            onClick={onClose}
          >
            Cancel
          </Button>

          <Button
            size="sm"
            h="32px"
            bg="#1a73e8"
            color="white"
            _hover={{ bg: "#1557b0" }}
            leftIcon={<FaCamera fontSize="11px" />}
            onClick={triggerCapture}
            isDisabled={cameraLoading || !!cameraError || !!capturedImage}
          >
            Take Photo (📸)
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default FaceBlinkCameraModal;
