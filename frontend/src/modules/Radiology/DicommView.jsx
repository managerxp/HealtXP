import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Heading,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Avatar,
  Text,
  Flex,
  Input,
  HStack,
  useToast,
  useDisclosure,
  IconButton,
  Select,
  VStack,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  Textarea,
  FormControl,
  FormLabel,
  Badge,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  SimpleGrid,
  Divider,
  Alert,
  AlertIcon,
  Spinner,
} from "@chakra-ui/react";
import {
  RepeatIcon,
  ExternalLinkIcon,
  CopyIcon,
  CheckIcon,
} from "@chakra-ui/icons";
import {
  FaEye,
  FaDownload,
  FaCube,
  FaXRay,
  FaFileMedical,
  FaMicroscope,
  FaHeartbeat,
  FaFlask,
  FaCheckDouble,
  FaSignature,
  FaPrint,
  FaCheckCircle,
} from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";

const BaseUrl = import.meta.env.VITE_API_URL;

// Modalities that support volumetric 3D rendering
const volumetricModalities = ["CT", "MR", "PET", "NM"];

// 3D Volume Rendering Modal Component
const DICOM3DViewer = ({ file, onClose }) => {
  const { isOpen, onClose: onModalClose } = useDisclosure({ defaultIsOpen: true });
  const studyUid = file?.study_instance_uid;

  const ohif3DUrl = `http://localhost:8042/ohif/viewer?StudyInstanceUIDs=${studyUid}&show3D=true&initialLayout=volumeViewport&viewportType=volume`;

  const handleClose = () => {
    onModalClose();
    if (onClose) onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="full">
      <ModalOverlay bg="rgba(0,0,0,0.7)" />
      <ModalContent
        maxW="96vw"
        maxH="94vh"
        m="auto"
        borderRadius="12px"
        overflow="hidden"
        bg="#0f172a"
        color="white"
        boxShadow="0 20px 40px rgba(0,0,0,0.5)"
      >
        <ModalHeader
          bg="#1e293b"
          color="white"
          py="12px"
          px="20px"
          borderBottom="1px solid #334155"
        >
          <Flex justify="space-between" align="center" pr="28px">
            <HStack spacing="12px">
              <Box
                p="6px"
                borderRadius="6px"
                bg="#0284c7"
                color="white"
                display="flex"
                alignItems="center"
                justifyContent="center"
              >
                <FaCube fontSize="14px" />
              </Box>
              <Box>
                <HStack spacing="8px">
                  <Text fontSize="15px" fontWeight="600" color="white">
                    3D Volume Rendering
                  </Text>
                  <Badge bg="#0369a1" color="white" fontSize="10px" px="6px">
                    {file?.modality || "CT/MR"}
                  </Badge>
                  <Text fontSize="12px" color="#94a3b8">
                    File #{file?.file_id} — {file?.patient_name}
                  </Text>
                </HStack>
              </Box>
            </HStack>

            <HStack spacing="10px">
              <Button
                size="xs"
                h="28px"
                px="10px"
                fontSize="11.5px"
                bg="#0284c7"
                color="white"
                leftIcon={<ExternalLinkIcon />}
                _hover={{ bg: "#0369a1" }}
                onClick={() => window.open(ohif3DUrl, "_blank")}
              >
                Full Window
              </Button>
            </HStack>
          </Flex>
          <ModalCloseButton color="white" top="12px" right="16px" />
        </ModalHeader>

        <ModalBody p="0" bg="#000" position="relative">
          {studyUid ? (
            <iframe
              src={ohif3DUrl}
              style={{
                width: "100%",
                height: "calc(94vh - 110px)",
                border: "none",
                display: "block",
              }}
              title="OHIF 3D Volume Viewer"
            />
          ) : (
            <Flex
              h="60vh"
              direction="column"
              align="center"
              justify="center"
              color="#94a3b8"
            >
              <FaCube fontSize="32px" style={{ marginBottom: "12px" }} />
              <Text fontSize="14px" color="white">
                No Study UID available for 3D reconstruction
              </Text>
            </Flex>
          )}
        </ModalBody>

        <ModalFooter
          bg="#1e293b"
          borderTop="1px solid #334155"
          py="10px"
          px="20px"
          justifyContent="space-between"
        >
          <Text fontSize="11.5px" color="#94a3b8">
            💡 <b>Interactions:</b> Left-Click + Drag to rotate 3D volume • Right-Click to pan • Scroll to zoom • Use top toolbar to adjust window/level presets.
          </Text>
          <Button
            size="sm"
            h="30px"
            fontSize="12px"
            variant="outline"
            borderColor="#475569"
            color="white"
            _hover={{ bg: "#334155" }}
            onClick={handleClose}
          >
            Close Viewer
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

// Main DICOM Viewer Component
const DicomViewer = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, employeeId } = useAuth();
  const hospitalId = user?.hospital_id;

  const {
    isOpen: isStudyOpen,
    onOpen: onStudyOpen,
    onClose: onStudyClose,
  } = useDisclosure();

  const [files, setFiles] = useState([]);
  const [filteredFiles, setFilteredFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedModality, setSelectedModality] = useState("");
  const [threeDFilter, setThreeDFilter] = useState("all");
  const [selectedFile, setSelectedFile] = useState(null);
  const [activeModalTab, setActiveModalTab] = useState(0); // 0: 2D, 1: 3D, 2: Interpretation, 3: Technical
  const [selectedStudyFor3D, setSelectedStudyFor3D] = useState(null);
  const [activeInterpretation, setActiveInterpretation] = useState(null);
  const [loadingInterpretation, setLoadingInterpretation] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);

  const [stats, setStats] = useState({
    total: 0,
    withPacs: 0,
    threeDCapable: 0,
    modalities: {},
  });

  const modalities = [
    { value: "", label: "All Modalities" },
    { value: "CT", label: "CT Scan" },
    { value: "MR", label: "MRI" },
    { value: "X-Ray", label: "X-Ray" },
    { value: "CR", label: "Computed Radiography (CR)" },
    { value: "DX", label: "Digital Radiography (DX)" },
    { value: "US", label: "Ultrasound" },
    { value: "XA", label: "X-Ray Angiography" },
    { value: "MG", label: "Mammography" },
  ];

  useEffect(() => {
    fetchFiles();
  }, [hospitalId]);

  useEffect(() => {
    filterFiles();
  }, [searchTerm, selectedModality, threeDFilter, files]);

  const fetchFiles = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const response = await fetch(
        `${BaseUrl}/radiology-files/verified?hospital_id=${hospitalId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) throw new Error("Failed to fetch verified radiology files");

      const data = await response.json();
      if (data.success && Array.isArray(data.data)) {
        setFiles(data.data);
        calculateStats(data.data);
      } else {
        setFiles([]);
        calculateStats([]);
      }
    } catch (error) {
      console.error("Error fetching verified files:", error);
      toast({
        title: "Error",
        description: "Failed to load verified radiology studies",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (filesData) => {
    const modalityCount = {};
    let withPacs = 0;
    let threeDCapable = 0;

    filesData.forEach((file) => {
      if (file.orthnanc_instance_id) {
        withPacs++;
      }

      const mod = (file.modality || "").toUpperCase();
      if (volumetricModalities.includes(mod) && file.study_instance_uid) {
        threeDCapable++;
      }

      if (file.modality) {
        modalityCount[file.modality] = (modalityCount[file.modality] || 0) + 1;
      }
    });

    setStats({
      total: filesData.length,
      withPacs,
      threeDCapable,
      modalities: modalityCount,
    });
  };

  const filterFiles = () => {
    let filtered = [...files];

    // 3D Capability filter
    if (threeDFilter === "3d") {
      filtered = filtered.filter(
        (file) =>
          volumetricModalities.includes((file.modality || "").toUpperCase()) &&
          Boolean(file.study_instance_uid)
      );
    } else if (threeDFilter === "2d") {
      filtered = filtered.filter(
        (file) =>
          !volumetricModalities.includes((file.modality || "").toUpperCase())
      );
    }

    // Search query
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (file) =>
          (file.patient_name && file.patient_name.toLowerCase().includes(term)) ||
          (file.modality && file.modality.toLowerCase().includes(term)) ||
          (file.file_id && file.file_id.toString().includes(term)) ||
          (file.order_id && file.order_id.toString().includes(term)) ||
          (file.study_instance_uid &&
            file.study_instance_uid.toLowerCase().includes(term)) ||
          (file.created_by_name &&
            file.created_by_name.toLowerCase().includes(term))
      );
    }

    // Modality filter
    if (selectedModality) {
      filtered = filtered.filter(
        (file) =>
          file.modality &&
          file.modality.toLowerCase().includes(selectedModality.toLowerCase())
      );
    }

    setFilteredFiles(filtered);
  };

  const handleDownloadFile = async (file) => {
    if (!file?.orthnanc_instance_id) {
      toast({
        title: "No DICOM File",
        description: "No DICOM file archive available for download",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `${BaseUrl}/radiology-files/${file.file_id}/file`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) throw new Error("Failed to download file");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dicom_study_${file.file_id}.dcm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      toast({
        title: "Download Started",
        description: `DICOM study #${file.file_id} download initiated`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error("Error downloading file:", error);
      toast({
        title: "Download Failed",
        description: "Failed to download DICOM file from PACS",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const normalizeInterpretationEntries = (interpretationReport) => {
    if (!interpretationReport) return [];

    if (Array.isArray(interpretationReport)) {
      return interpretationReport.filter(Boolean);
    }

    if (typeof interpretationReport === "object") {
      if (Array.isArray(interpretationReport.notes)) {
        return interpretationReport.notes.filter(Boolean);
      }

      if (interpretationReport.note || interpretationReport.text) {
        return [interpretationReport];
      }

      return [interpretationReport];
    }

    if (typeof interpretationReport === "string") {
      return [{ note: interpretationReport }];
    }

    return [];
  };

  const getInterpretationText = (entry) => {
    if (!entry) return "";
    if (typeof entry === "string") return entry;
    return entry.note || entry.text || entry.value || JSON.stringify(entry);
  };

  const handleInterpretationDraftChange = (fileId, value) => {
    setInterpretationDrafts((prev) => ({
      ...prev,
      [fileId]: value,
    }));
  };

  const handleSaveInterpretationNote = async (file) => {
    const draft = (interpretationDrafts[file.file_id] || "").trim();

    if (!draft) {
      toast({
        title: "Note required",
        description: "Enter an interpretation note before saving",
        status: "warning",
        duration: 2500,
        isClosable: true,
      });
      return;
    }

    try {
      setSavingInterpretationFor(file.file_id);
      const token = localStorage.getItem("token");
      const existingNotes = normalizeInterpretationEntries(
        file.interpretation_report
      );
      const nextNotes = [
        ...existingNotes,
        {
          note: draft,
          noted_at: new Date().toISOString(),
          noted_by: employeeId || user?.employee_id || null,
          author_name:
            user?.name ||
            user?.full_name ||
            user?.username ||
            "Radiologist",
        },
      ];

      const response = await fetch(
        `${BaseUrl}/radiology-files/${file.file_id}/interpretation-note`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            interpretation_report: nextNotes,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to save interpretation note");
      }

      setFiles((prevFiles) =>
        prevFiles.map((item) =>
          item.file_id === file.file_id
            ? { ...item, interpretation_report: data.data.interpretation_report }
            : item
        )
      );

      if (selectedFile?.file_id === file.file_id) {
        setSelectedFile((prev) => ({
          ...prev,
          interpretation_report: data.data.interpretation_report,
        }));
      }

      setInterpretationDrafts((prev) => ({
        ...prev,
        [file.file_id]: "",
      }));

      toast({
        title: "Note Saved",
        description: "Interpretation note appended to diagnostic record",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      console.error("Error saving interpretation note:", error);
      toast({
        title: "Save failed",
        description: error.message || "Unable to save interpretation note",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSavingInterpretationFor(null);
    }
  };

  // Fetch full radiology_interpretation from backend for selected file
  const fetchInterpretationForFile = async (fileId) => {
    if (!fileId) return;
    try {
      setLoadingInterpretation(true);
      const token = localStorage.getItem("token");
      const res = await fetch(`${BaseUrl}/radiology-interpretation/file/${fileId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!res.ok) {
        setActiveInterpretation(null);
        return;
      }

      const data = await res.json();
      if (data.success && data.data) {
        setActiveInterpretation(data.data);
      } else {
        setActiveInterpretation(null);
      }
    } catch (err) {
      console.error("Error fetching interpretation:", err);
      setActiveInterpretation(null);
    } finally {
      setLoadingInterpretation(false);
    }
  };

  useEffect(() => {
    if (selectedFile?.file_id) {
      fetchInterpretationForFile(selectedFile.file_id);
    } else {
      setActiveInterpretation(null);
    }
  }, [selectedFile?.file_id]);

  // Print Formal Diagnostic Radiology Report
  const printRadiologyReport = (file, interp) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast({
        title: "Pop-up blocked",
        description: "Please allow pop-ups to print the diagnostic report",
        status: "warning",
      });
      return;
    }

    const interpData = interp?.interpretation || {};
    const findings = interpData.findings || interpData.notes || "No acute osseous or soft tissue abnormality demonstrated.";
    const impression = interpData.impression || "Study evaluated within normal limits.";
    const technique = interpData.technique || `Standard ${file?.modality || 'Radiology'} imaging protocol.`;
    const recommendations = interpData.recommendations || "Clinical correlation advised.";
    const doctorSign = interp?.emp_sign || "Consultant Radiologist";
    const statusText = interp?.status || "Verified";

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Radiology Diagnostic Report - ${file?.patient_name || 'Patient'}</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; margin: 30px; color: #1e293b; line-height: 1.5; font-size: 13px; }
          .header { border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-start; }
          .hospital-name { font-size: 20px; font-weight: 700; color: #0369a1; }
          .sub { font-size: 11px; color: #64748b; }
          .badge { display: inline-block; padding: 4px 10px; border-radius: 4px; font-weight: 700; font-size: 11px; text-transform: uppercase; background: #e0f2fe; color: #0369a1; }
          .badge-issued { background: #dcfce7; color: #15803d; }
          .patient-box { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; border-radius: 6px; margin-bottom: 18px; }
          .patient-box div strong { display: block; font-size: 10px; text-transform: uppercase; color: #64748b; }
          .section { margin-bottom: 18px; }
          .section-title { font-size: 13px; font-weight: 700; color: #0f172a; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 6px; }
          .content-box { white-space: pre-wrap; font-size: 12.5px; color: #334155; }
          .signature-section { margin-top: 35px; border-top: 1px dashed #cbd5e1; padding-top: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
          .sign-box { text-align: center; border-top: 1px solid #334155; width: 220px; padding-top: 6px; }
          @media print {
            body { margin: 15mm; }
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="hospital-name">DEPARTMENT OF RADIOLOGY & IMAGING</div>
            <div class="sub">PACS Diagnostic Interpretation & Clinical Imaging Report</div>
          </div>
          <div>
            <span class="badge ${statusText === 'Issued' ? 'badge-issued' : ''}">${statusText} REPORT</span>
          </div>
        </div>

        <div class="patient-box">
          <div><strong>Patient Name:</strong> ${file?.patient_name || 'N/A'}</div>
          <div><strong>Patient ID:</strong> #${file?.patient_id || 'N/A'}</div>
          <div><strong>Order ID:</strong> #${file?.order_id || 'N/A'}</div>
          <div><strong>Modality:</strong> ${file?.modality || 'Radiology'}</div>
          <div><strong>Study Date:</strong> ${file?.study_date ? new Date(file.study_date).toLocaleDateString() : 'N/A'}</div>
          <div><strong>Study UID:</strong> ${file?.study_instance_uid ? file.study_instance_uid.substring(0, 24) + '...' : 'N/A'}</div>
          <div><strong>Report Date:</strong> ${new Date().toLocaleDateString()}</div>
          <div><strong>Status:</strong> ${statusText}</div>
        </div>

        <div class="section">
          <div class="section-title">Clinical Technique / Examination Protocol</div>
          <div class="content-box">${technique}</div>
        </div>

        <div class="section">
          <div class="section-title">Radiological Findings</div>
          <div class="content-box">${findings}</div>
        </div>

        <div class="section">
          <div class="section-title">Diagnostic Impression</div>
          <div class="content-box" style="font-weight: 600; color: #0f172a;">${impression}</div>
        </div>

        <div class="section">
          <div class="section-title">Recommendations / Advisory</div>
          <div class="content-box">${recommendations}</div>
        </div>

        <div class="signature-section">
          <div style="font-size: 11px; color: #64748b;">
            Electronically authenticated via PACS Radiology System.<br/>
            Verified: ${interp?.verified_at ? new Date(interp.verified_at).toLocaleString() : new Date().toLocaleString()}
          </div>
          <div class="sign-box">
            <div style="font-weight: 700; color: #0f172a;">${doctorSign}</div>
            <div style="font-size: 11px; color: #64748b;">Consultant Radiologist</div>
          </div>
        </div>

        <script>
          window.onload = function() { window.print(); }
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  const copyToClipboard = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    toast({
      title: "Copied",
      description: `${key} copied to clipboard`,
      status: "success",
      duration: 1800,
      isClosable: true,
    });
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatTime = (dateString) => {
    if (!dateString) return "";
    return new Date(dateString).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getPatientAvatarColor = (id) => {
    const colors = ["#1a73e8", "#0d9488", "#7c3aed", "#ea580c", "#dc2626"];
    return colors[(id || 0) % colors.length];
  };

  const getModalityBadge = (modality) => {
    const m = (modality || "").toLowerCase();
    if (m.includes("x-ray") || m.includes("xray") || m.includes("cr") || m.includes("dx")) {
      return { bg: "#fff7ed", color: "#c2410c", dot: "#ea580c" };
    }
    if (m.includes("ct")) {
      return { bg: "#ecfeff", color: "#0e7490", dot: "#06b6d4" };
    }
    if (m.includes("mri") || m.includes("mr")) {
      return { bg: "#f5f3ff", color: "#6d28d9", dot: "#8b5cf6" };
    }
    if (m.includes("ultra") || m.includes("us")) {
      return { bg: "#f0fdf4", color: "#15803d", dot: "#22c55e" };
    }
    if (m.includes("mg") || m.includes("mammo")) {
      return { bg: "#fdf2f8", color: "#be185d", dot: "#ec4899" };
    }
    return { bg: "#f1f5f9", color: "#475569", dot: "#94a3b8" };
  };

  const is3DCapable = (file) => {
    const mod = (file?.modality || "").toUpperCase();
    return volumetricModalities.includes(mod) && Boolean(file?.study_instance_uid);
  };

  const FieldRow = ({ label, value }) => (
    <Flex
      justify="space-between"
      align="baseline"
      py="8px"
      borderBottom="1px solid #f0f2f5"
    >
      <Text fontSize="12px" fontWeight="500" color="#7f8c9b" flexShrink={0} mr="16px">
        {label}
      </Text>
      <Text
        fontSize="13px"
        fontWeight="400"
        color="#2c3e50"
        textAlign="right"
        wordBreak="break-word"
        lineHeight="1.4"
      >
        {value || "—"}
      </Text>
    </Flex>
  );

  const SectionBlock = ({ label, children }) => (
    <Box mb="12px">
      <Text
        fontSize="10px"
        fontWeight="600"
        color="#b0b8c4"
        textTransform="uppercase"
        letterSpacing="0.08em"
        mb="6px"
        pb="4px"
        borderBottom="1px solid #e8ecf1"
      >
        {label}
      </Text>
      {children}
    </Box>
  );

  if (loading) {
    return (
      <Flex justify="center" align="center" h="400px">
        <VStack spacing={3}>
          <Box
            w="24px"
            h="24px"
            border="2.5px solid #e8ecf1"
            borderTopColor="#1a73e8"
            borderRadius="50%"
            animation="spin 0.6s linear infinite"
            sx={{
              "@keyframes spin": { to: { transform: "rotate(360deg)" } },
            }}
          />
          <Text fontSize="12px" color="#7f8c9b">
            Loading verified DICOM studies…
          </Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box p="0">
      {/* 3D Volume Fullscreen Modal */}
      {selectedStudyFor3D && (
        <DICOM3DViewer
          file={selectedStudyFor3D}
          onClose={() => setSelectedStudyFor3D(null)}
        />
      )}

      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              DICOM Viewer & Reporting
            </Heading>
            <Flex
              bg="#e8f0fe"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#1a73e8">
                {filteredFiles.length}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Interactive 2D & 3D volume DICOM visualization, diagnostic interpretation, and PACS records
          </Text>
        </Box>

        <HStack spacing="8px">
          <Button
            onClick={fetchFiles}
            variant="outline"
            borderColor="#e8ecf1"
            color="#5f6b7a"
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<RepeatIcon fontSize="11px" />}
            _hover={{ bg: "#f8f9fb" }}
          >
            Refresh
          </Button>

          <Button
            onClick={() => navigate("/radiology-orders")}
            bg="#1a73e8"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaXRay fontSize="10px" />}
            _hover={{ bg: "#1557b0" }}
            _active={{ bg: "#0d47a1" }}
            transition="background 0.1s"
          >
            Back to Orders
          </Button>
        </HStack>
      </Flex>

      {/* ── Summary Stat Pills ── */}
      <Flex gap="12px" mb="16px" wrap="wrap">
        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          px="14px"
          py="10px"
          align="center"
          gap="10px"
          flex="1"
          minW="140px"
        >
          <Box w="6px" h="6px" borderRadius="50%" bg="#1a73e8" />
          <Box>
            <Text
              fontSize="10px"
              color="#7f8c9b"
              fontWeight="600"
              textTransform="uppercase"
              letterSpacing="0.04em"
            >
              Verified Studies
            </Text>
            <Text fontSize="16px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              {stats.total}
            </Text>
          </Box>
        </Flex>

        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          px="14px"
          py="10px"
          align="center"
          gap="10px"
          flex="1"
          minW="140px"
        >
          <Box w="6px" h="6px" borderRadius="50%" bg="#10b981" />
          <Box>
            <Text
              fontSize="10px"
              color="#7f8c9b"
              fontWeight="600"
              textTransform="uppercase"
              letterSpacing="0.04em"
            >
              In PACS
            </Text>
            <Text fontSize="16px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              {stats.withPacs}
            </Text>
          </Box>
        </Flex>

        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          px="14px"
          py="10px"
          align="center"
          gap="10px"
          flex="1"
          minW="140px"
        >
          <Box w="6px" h="6px" borderRadius="50%" bg="#0284c7" />
          <Box>
            <Text
              fontSize="10px"
              color="#7f8c9b"
              fontWeight="600"
              textTransform="uppercase"
              letterSpacing="0.04em"
            >
              3D Capable
            </Text>
            <Text fontSize="16px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              {stats.threeDCapable}
            </Text>
          </Box>
        </Flex>

        <Flex
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          px="14px"
          py="10px"
          align="center"
          gap="10px"
          flex="1"
          minW="140px"
        >
          <Box w="6px" h="6px" borderRadius="50%" bg="#8b5cf6" />
          <Box>
            <Text
              fontSize="10px"
              color="#7f8c9b"
              fontWeight="600"
              textTransform="uppercase"
              letterSpacing="0.04em"
            >
              Modalities
            </Text>
            <Text fontSize="16px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              {Object.keys(stats.modalities).length}
            </Text>
          </Box>
        </Flex>
      </Flex>

      {/* ── Search + Filter Toolbar ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="10px"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
          ⌕
        </Text>
        <Input
          placeholder="Search by patient name, modality, file ID, or order ID…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#2c3e50"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
        />
        {searchTerm && (
          <Box
            as="button"
            w="16px"
            h="16px"
            borderRadius="4px"
            bg="#e8ecf1"
            color="#7f8c9b"
            fontSize="10px"
            fontWeight="700"
            display="flex"
            alignItems="center"
            justifyContent="center"
            cursor="pointer"
            border="none"
            onClick={() => setSearchTerm("")}
            _hover={{ bg: "#d0d5dd" }}
            lineHeight="1"
            flexShrink={0}
          >
            ×
          </Box>
        )}
        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />

        {/* Modality Filter */}
        <Select
          value={selectedModality}
          onChange={(e) => setSelectedModality(e.target.value)}
          variant="outline"
          size="sm"
          w="180px"
          h="32px"
          fontSize="12px"
          borderColor="#e8ecf1"
          borderRadius="6px"
          color="#2c3e50"
          bg="white"
          _focus={{ borderColor: "#1a73e8" }}
        >
          {modalities.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </Select>

        {/* 3D Capabilities Filter */}
        <Select
          value={threeDFilter}
          onChange={(e) => setThreeDFilter(e.target.value)}
          variant="outline"
          size="sm"
          w="160px"
          h="32px"
          fontSize="12px"
          borderColor="#e8ecf1"
          borderRadius="6px"
          color="#2c3e50"
          bg="white"
          _focus={{ borderColor: "#1a73e8" }}
        >
          <option value="all">All Viewers</option>
          <option value="3d">3D Volume Capable</option>
          <option value="2d">Standard 2D</option>
        </Select>

        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />
        <Text fontSize="11px" color="#7f8c9b" flexShrink={0} whiteSpace="nowrap">
          {filteredFiles.length} of {files.length}
        </Text>
      </Flex>

      {/* ── Studies Table ── */}
      {filteredFiles.length > 0 ? (
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          overflow="hidden"
        >
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th
                  py="10px"
                  pl="16px"
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Study & Order
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Patient
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Modality
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  PACS Archive
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Verified Report
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                >
                  Verified Date
                </Th>
                <Th
                  fontSize="10px"
                  fontWeight="600"
                  color="#7f8c9b"
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  borderBottom="1px solid #e8ecf1"
                  w="140px"
                  textAlign="center"
                >
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredFiles.map((file) => {
                const modalityStyle = getModalityBadge(file.modality);
                const hasPacs = Boolean(file.orthnanc_instance_id);
                const can3D = is3DCapable(file);
                const notes = normalizeInterpretationEntries(file.interpretation_report);

                return (
                  <Tr
                    key={file.file_id}
                    _hover={{ bg: "#f8f9fb" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                  >
                    {/* Study & Order */}
                    <Td py="10px" pl="16px">
                      <HStack spacing="8px">
                        <Box
                          w="30px"
                          h="30px"
                          borderRadius="6px"
                          bg="#e8f0fe"
                          color="#1a73e8"
                          display="flex"
                          alignItems="center"
                          justifyContent="center"
                          fontSize="13px"
                          flexShrink={0}
                        >
                          <FaFileMedical />
                        </Box>
                        <Box>
                          <Text
                            fontSize="12.5px"
                            fontWeight="600"
                            color="#2c3e50"
                            lineHeight="1.3"
                          >
                            Study #{file.file_id}
                          </Text>
                          <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                            Order #{file.order_id}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Patient */}
                    <Td py="10px">
                      <HStack spacing="10px">
                        <Avatar
                          size="xs"
                          w="24px"
                          h="24px"
                          name={file.patient_name || "Patient"}
                          bg={getPatientAvatarColor(file.order_id)}
                          color="white"
                          fontSize="10px"
                        />
                        <Box>
                          <Text
                            fontSize="12.5px"
                            fontWeight="500"
                            color="#2c3e50"
                            lineHeight="1.3"
                          >
                            {file.patient_name || "Unknown Patient"}
                          </Text>
                          <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                            By {file.created_by_name || "Radiology Staff"}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Modality */}
                    <Td py="10px">
                      <HStack spacing="6px">
                        <Flex
                          bg={modalityStyle.bg}
                          borderRadius="4px"
                          px="6px"
                          py="2px"
                          display="inline-flex"
                          align="center"
                          gap="5px"
                        >
                          <Box
                            w="5px"
                            h="5px"
                            borderRadius="50%"
                            bg={modalityStyle.dot}
                          />
                          <Text
                            fontSize="11px"
                            fontWeight="500"
                            color={modalityStyle.color}
                          >
                            {file.modality || "DICOM"}
                          </Text>
                        </Flex>

                        {can3D && (
                          <Flex
                            bg="#e0f2fe"
                            borderRadius="4px"
                            px="5px"
                            py="1px"
                            align="center"
                            gap="3px"
                          >
                            <FaCube fontSize="9px" color="#0284c7" />
                            <Text fontSize="9.5px" fontWeight="600" color="#0369a1">
                              3D
                            </Text>
                          </Flex>
                        )}
                      </HStack>
                    </Td>

                    {/* PACS Status */}
                    <Td py="10px">
                      {hasPacs ? (
                        <Flex
                          bg="#ecfdf5"
                          borderRadius="4px"
                          px="6px"
                          py="2px"
                          display="inline-flex"
                          align="center"
                          gap="5px"
                        >
                          <Box w="5px" h="5px" borderRadius="50%" bg="#10b981" />
                          <Text fontSize="11px" fontWeight="500" color="#059669">
                            In PACS
                          </Text>
                        </Flex>
                      ) : (
                        <Flex
                          bg="#fff7ed"
                          borderRadius="4px"
                          px="6px"
                          py="2px"
                          display="inline-flex"
                          align="center"
                          gap="5px"
                        >
                          <Box w="5px" h="5px" borderRadius="50%" bg="#ea580c" />
                          <Text fontSize="11px" fontWeight="500" color="#c2410c">
                            Pending PACS
                          </Text>
                        </Flex>
                      )}
                    </Td>

                    {/* Verified Interpretation Report */}
                    <Td py="10px">
                      {file.interpretation_status === "Issued" ? (
                        <Flex
                          bg="#dcfce7"
                          borderRadius="4px"
                          px="7px"
                          py="3px"
                          display="inline-flex"
                          align="center"
                          gap="5px"
                          cursor="pointer"
                          onClick={() => {
                            setSelectedFile(file);
                            setActiveModalTab(2);
                            onStudyOpen();
                          }}
                        >
                          <Box w="5px" h="5px" borderRadius="50%" bg="#16a34a" />
                          <Text fontSize="11px" fontWeight="600" color="#15803d">
                            ✓ Issued
                          </Text>
                        </Flex>
                      ) : file.interpretation_status === "Verified" ? (
                        <Flex
                          bg="#e0f2fe"
                          borderRadius="4px"
                          px="7px"
                          py="3px"
                          display="inline-flex"
                          align="center"
                          gap="5px"
                          cursor="pointer"
                          onClick={() => {
                            setSelectedFile(file);
                            setActiveModalTab(2);
                            onStudyOpen();
                          }}
                        >
                          <Box w="5px" h="5px" borderRadius="50%" bg="#0284c7" />
                          <Text fontSize="11px" fontWeight="600" color="#0369a1">
                            ✓ Verified
                          </Text>
                        </Flex>
                      ) : file.interpretation_status === "Created" ? (
                        <Flex
                          bg="#fef3c7"
                          borderRadius="4px"
                          px="7px"
                          py="3px"
                          display="inline-flex"
                          align="center"
                          gap="5px"
                          cursor="pointer"
                          onClick={() => {
                            setSelectedFile(file);
                            setActiveModalTab(2);
                            onStudyOpen();
                          }}
                        >
                          <Box w="5px" h="5px" borderRadius="50%" bg="#d97706" />
                          <Text fontSize="11px" fontWeight="600" color="#b45309">
                            ● Under Review
                          </Text>
                        </Flex>
                      ) : notes.length > 0 ? (
                        <Flex
                          bg="#f5f3ff"
                          borderRadius="4px"
                          px="6px"
                          py="2px"
                          display="inline-flex"
                          align="center"
                          gap="5px"
                          cursor="pointer"
                          onClick={() => {
                            setSelectedFile(file);
                            setActiveModalTab(2);
                            onStudyOpen();
                          }}
                        >
                          <Box w="5px" h="5px" borderRadius="50%" bg="#8b5cf6" />
                          <Text fontSize="11px" fontWeight="500" color="#6d28d9">
                            {notes.length} {notes.length === 1 ? "Note" : "Notes"}
                          </Text>
                        </Flex>
                      ) : (
                        <Flex
                          bg="#f1f5f9"
                          borderRadius="4px"
                          px="7px"
                          py="3px"
                          display="inline-flex"
                          align="center"
                          gap="5px"
                          cursor="pointer"
                          onClick={() => {
                            setSelectedFile(file);
                            setActiveModalTab(2);
                            onStudyOpen();
                          }}
                        >
                          <Box w="5px" h="5px" borderRadius="50%" bg="#94a3b8" />
                          <Text fontSize="11px" fontWeight="500" color="#64748b">
                            Pending
                          </Text>
                        </Flex>
                      )}
                    </Td>

                    {/* Verified Date */}
                    <Td py="10px">
                      <Text fontSize="11.5px" color="#5f6b7a" lineHeight="1.3">
                        {formatDate(file.created_at)}
                      </Text>
                      <Text fontSize="10.5px" color="#7f8c9b" lineHeight="1.3">
                        {formatTime(file.created_at)}
                      </Text>
                    </Td>

                    {/* Actions */}
                    <Td py="10px" textAlign="center">
                      <HStack spacing="4px" justify="center">
                        <Tooltip label="View Study & Details" fontSize="11px">
                          <IconButton
                            icon={<FaEye fontSize="11px" />}
                            size="xs"
                            w="28px"
                            h="28px"
                            minW="28px"
                            borderRadius="6px"
                            variant="ghost"
                            color="#5f6b7a"
                            _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
                            onClick={() => {
                              setSelectedFile(file);
                              setActiveModalTab(0);
                              onStudyOpen();
                            }}
                            aria-label="View Details"
                          />
                        </Tooltip>

                        {can3D && (
                          <Tooltip label="Open 3D Volume Renderer" fontSize="11px">
                            <IconButton
                              icon={<FaCube fontSize="11px" />}
                              size="xs"
                              w="28px"
                              h="28px"
                              minW="28px"
                              borderRadius="6px"
                              variant="ghost"
                              color="#0284c7"
                              _hover={{ bg: "#e0f2fe", color: "#0369a1" }}
                              onClick={() => setSelectedStudyFor3D(file)}
                              aria-label="3D Volume Viewer"
                            />
                          </Tooltip>
                        )}

                        {file.study_instance_uid && (
                          <Tooltip label="Open in OHIF Viewer" fontSize="11px">
                            <IconButton
                              icon={<ExternalLinkIcon fontSize="12px" />}
                              size="xs"
                              w="28px"
                              h="28px"
                              minW="28px"
                              borderRadius="6px"
                              variant="ghost"
                              color="#5f6b7a"
                              _hover={{ bg: "#f5f3ff", color: "#6d28d9" }}
                              onClick={() => {
                                window.open(
                                  `http://localhost:8042/ohif/viewer?StudyInstanceUIDs=${file.study_instance_uid}`,
                                  "_blank"
                                );
                              }}
                              aria-label="Open OHIF Viewer"
                            />
                          </Tooltip>
                        )}

                        <Tooltip label="Download DICOM (.dcm)" fontSize="11px">
                          <IconButton
                            icon={<FaDownload fontSize="10px" />}
                            size="xs"
                            w="28px"
                            h="28px"
                            minW="28px"
                            borderRadius="6px"
                            variant="ghost"
                            color="#5f6b7a"
                            isDisabled={!hasPacs}
                            _hover={{ bg: "#ecfdf5", color: "#059669" }}
                            onClick={() => handleDownloadFile(file)}
                            aria-label="Download DICOM"
                          />
                        </Tooltip>
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>
      ) : (
        <Flex
          direction="column"
          align="center"
          justify="center"
          py="60px"
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
        >
          <Box
            w="42px"
            h="42px"
            borderRadius="50%"
            bg="#f0f4f8"
            display="flex"
            alignItems="center"
            justifyContent="center"
            mb="12px"
          >
            <FaFileMedical color="#7f8c9b" fontSize="18px" />
          </Box>
          <Text fontSize="14px" fontWeight="500" color="#2c3e50" mb="4px">
            No verified radiology studies found
          </Text>
          <Text fontSize="12px" color="#7f8c9b" maxW="380px" textAlign="center" mb="16px">
            {searchTerm || selectedModality || threeDFilter !== "all"
              ? "No studies matching your search or filters."
              : "No verified radiology files available in the archive."}
          </Text>
          <Button
            size="sm"
            variant="outline"
            borderColor="#e8ecf1"
            fontSize="12px"
            h="32px"
            onClick={() => {
              setSearchTerm("");
              setSelectedModality("");
              setThreeDFilter("all");
            }}
          >
            Reset Filters
          </Button>
        </Flex>
      )}

      {/* ── Comprehensive Study Details & Reporting Modal ── */}
      <Modal isOpen={isStudyOpen} onClose={onStudyClose} size="4xl">
        <ModalOverlay bg="rgba(0,0,0,0.35)" />
        <ModalContent
          borderRadius="10px"
          overflow="hidden"
          boxShadow="0 8px 30px rgba(0,0,0,0.12)"
        >
          <ModalHeader
            fontSize="15px"
            fontWeight="600"
            color="#2c3e50"
            borderBottom="1px solid #e8ecf1"
            py="14px"
            px="20px"
          >
            <Flex justify="space-between" align="center" pr="24px">
              <HStack spacing="10px">
                <Text>Study #{selectedFile?.file_id} — {selectedFile?.patient_name}</Text>
                {selectedFile?.modality && (
                  <Badge
                    bg={getModalityBadge(selectedFile.modality).bg}
                    color={getModalityBadge(selectedFile.modality).color}
                    px="8px"
                    py="2px"
                    borderRadius="4px"
                    fontSize="11px"
                    fontWeight="500"
                  >
                    {selectedFile.modality}
                  </Badge>
                )}
                {is3DCapable(selectedFile) && (
                  <Badge bg="#e0f2fe" color="#0369a1" px="6px" py="2px" borderRadius="4px" fontSize="10px">
                    3D Ready
                  </Badge>
                )}
              </HStack>
            </Flex>
            <ModalCloseButton top="12px" right="16px" />
          </ModalHeader>

          <ModalBody p="0">
            <Tabs
              index={activeModalTab}
              onChange={(index) => setActiveModalTab(index)}
              isFitted
              variant="line"
              colorScheme="blue"
            >
              <TabList borderBottom="1px solid #e8ecf1" px="20px">
                <Tab
                  fontSize="12.5px"
                  fontWeight="500"
                  color="#7f8c9b"
                  _selected={{ color: "#1a73e8", borderColor: "#1a73e8" }}
                  py="12px"
                >
                  2D DICOM Viewer
                </Tab>
                <Tab
                  fontSize="12.5px"
                  fontWeight="500"
                  color="#7f8c9b"
                  _selected={{ color: "#1a73e8", borderColor: "#1a73e8" }}
                  py="12px"
                >
                  3D Volume Rendering
                </Tab>
                <Tab
                  fontSize="12.5px"
                  fontWeight="500"
                  color="#7f8c9b"
                  _selected={{ color: "#1a73e8", borderColor: "#1a73e8" }}
                  py="12px"
                >
                  Verified Interpretation
                </Tab>
                <Tab
                  fontSize="12.5px"
                  fontWeight="500"
                  color="#7f8c9b"
                  _selected={{ color: "#1a73e8", borderColor: "#1a73e8" }}
                  py="12px"
                >
                  Study Identifiers & Technical
                </Tab>
              </TabList>

              <TabPanels>
                {/* 1. 2D DICOM Viewer */}
                <TabPanel p="0">
                  {selectedFile?.study_instance_uid ? (
                    <Box bg="#000" position="relative" minH="540px">
                      <Flex
                        justify="space-between"
                        align="center"
                        p="10px 16px"
                        bg="#1e293b"
                        color="white"
                      >
                        <Text fontSize="12px" color="#94a3b8">
                          Study UID: {selectedFile.study_instance_uid}
                        </Text>
                        <Button
                          size="xs"
                          h="26px"
                          fontSize="11px"
                          bg="#1a73e8"
                          color="white"
                          leftIcon={<ExternalLinkIcon />}
                          _hover={{ bg: "#1557b0" }}
                          onClick={() => {
                            window.open(
                              `http://localhost:8042/ohif/viewer?StudyInstanceUIDs=${selectedFile.study_instance_uid}`,
                              "_blank"
                            );
                          }}
                        >
                          Launch in Full Window
                        </Button>
                      </Flex>
                      <iframe
                        src={`http://localhost:8042/ohif/viewer?StudyInstanceUIDs=${selectedFile.study_instance_uid}`}
                        style={{
                          width: "100%",
                          height: "550px",
                          border: "none",
                        }}
                        title="2D DICOM Viewer"
                      />
                    </Box>
                  ) : (
                    <Flex
                      direction="column"
                      align="center"
                      justify="center"
                      py="60px"
                      px="20px"
                    >
                      <Box
                        w="42px"
                        h="42px"
                        borderRadius="50%"
                        bg="#f0f4f8"
                        display="flex"
                        alignItems="center"
                        justifyContent="center"
                        mb="12px"
                      >
                        <FaXRay color="#7f8c9b" fontSize="18px" />
                      </Box>
                      <Text fontSize="14px" fontWeight="500" color="#2c3e50" mb="4px">
                        No Study UID Available for Inline Preview
                      </Text>
                      <Text
                        fontSize="12px"
                        color="#7f8c9b"
                        maxW="360px"
                        textAlign="center"
                        mb="16px"
                      >
                        This file is archived in PACS without a registered StudyInstanceUID. You can still download the DICOM file.
                      </Text>
                      {selectedFile?.orthnanc_instance_id && (
                        <Button
                          size="sm"
                          h="32px"
                          fontSize="12px"
                          leftIcon={<FaDownload />}
                          onClick={() => handleDownloadFile(selectedFile)}
                        >
                          Download DICOM File
                        </Button>
                      )}
                    </Flex>
                  )}
                </TabPanel>

                {/* 2. 3D Volume Rendering */}
                <TabPanel p="0">
                  {is3DCapable(selectedFile) ? (
                    <Box bg="#000" position="relative" minH="540px">
                      <Flex
                        justify="space-between"
                        align="center"
                        p="10px 16px"
                        bg="#1e293b"
                        color="white"
                      >
                        <HStack spacing="8px">
                          <FaCube fontSize="12px" color="#0284c7" />
                          <Text fontSize="12px" color="#94a3b8">
                            3D Volume Reconstruction Active ({selectedFile.modality})
                          </Text>
                        </HStack>
                        <Button
                          size="xs"
                          h="26px"
                          fontSize="11px"
                          bg="#0284c7"
                          color="white"
                          leftIcon={<ExternalLinkIcon />}
                          _hover={{ bg: "#0369a1" }}
                          onClick={() => setSelectedStudyFor3D(selectedFile)}
                        >
                          Launch in 3D Modal
                        </Button>
                      </Flex>
                      <iframe
                        src={`http://localhost:8042/ohif/viewer?StudyInstanceUIDs=${selectedFile.study_instance_uid}&show3D=true&initialLayout=volumeViewport&viewportType=volume`}
                        style={{
                          width: "100%",
                          height: "550px",
                          border: "none",
                        }}
                        title="3D Volume Rendering"
                      />
                    </Box>
                  ) : (
                    <Flex
                      direction="column"
                      align="center"
                      justify="center"
                      py="60px"
                      px="20px"
                    >
                      <Box
                        w="42px"
                        h="42px"
                        borderRadius="50%"
                        bg="#f0f4f8"
                        display="flex"
                        alignItems="center"
                        justifyContent="center"
                        mb="12px"
                      >
                        <FaCube color="#7f8c9b" fontSize="18px" />
                      </Box>
                      <Text fontSize="14px" fontWeight="500" color="#2c3e50" mb="4px">
                        3D Volume Rendering Not Applicable
                      </Text>
                      <Text
                        fontSize="12px"
                        color="#7f8c9b"
                        maxW="400px"
                        textAlign="center"
                        mb="16px"
                      >
                        3D volumetric rendering requires cross-sectional multi-slice series (CT, MRI, PET, or NM). Modality for this study is <b>{selectedFile?.modality || "Planar"}</b>.
                      </Text>
                    </Flex>
                  )}
                </TabPanel>

                {/* 3. Verified Diagnostic Interpretation Report */}
                <TabPanel p="20px" maxH="580px" overflowY="auto">
                  {selectedFile && (
                    <Box>
                      {/* Interpretation Status & Actions Header */}
                      <Flex
                        justify="space-between"
                        align="center"
                        p="14px 18px"
                        bg="#f8fafc"
                        borderRadius="8px"
                        border="1px solid #e2e8f0"
                        mb="18px"
                        flexWrap="wrap"
                        gap="10px"
                      >
                        <HStack spacing="12px">
                          <Box
                            p="8px"
                            borderRadius="8px"
                            bg={
                              activeInterpretation?.status === "Issued"
                                ? "#dcfce7"
                                : activeInterpretation?.status === "Verified"
                                ? "#e0f2fe"
                                : activeInterpretation?.status === "Created"
                                ? "#fef3c7"
                                : "#f1f5f9"
                            }
                            color={
                              activeInterpretation?.status === "Issued"
                                ? "#15803d"
                                : activeInterpretation?.status === "Verified"
                                ? "#0284c7"
                                : activeInterpretation?.status === "Created"
                                ? "#b45309"
                                : "#64748b"
                            }
                          >
                            <FaFileMedical fontSize="18px" />
                          </Box>
                          <Box>
                            <HStack spacing="8px">
                              <Text fontSize="14px" fontWeight="700" color="#1e293b">
                                Verified Diagnostic Interpretation
                              </Text>
                              <Badge
                                px="8px"
                                py="2px"
                                borderRadius="4px"
                                fontSize="11px"
                                fontWeight="700"
                                bg={
                                  activeInterpretation?.status === "Issued"
                                    ? "#dcfce7"
                                    : activeInterpretation?.status === "Verified"
                                    ? "#e0f2fe"
                                    : activeInterpretation?.status === "Created"
                                    ? "#fef3c7"
                                    : "#f1f5f9"
                                }
                                color={
                                  activeInterpretation?.status === "Issued"
                                    ? "#15803d"
                                    : activeInterpretation?.status === "Verified"
                                    ? "#0369a1"
                                    : activeInterpretation?.status === "Created"
                                    ? "#b45309"
                                    : "#64748b"
                                }
                              >
                                {activeInterpretation?.status === "Issued"
                                  ? "✓ ISSUED & FINALIZED"
                                  : activeInterpretation?.status === "Verified"
                                  ? "✓ VERIFIED BY DOCTOR"
                                  : activeInterpretation?.status === "Created"
                                  ? "● PENDING VERIFICATION"
                                  : "NOT YET INTERPRETED"}
                              </Badge>
                            </HStack>
                            <Text fontSize="11.5px" color="#64748b" mt="2px">
                              Official radiological evaluation and consultant sign-off for Order #{selectedFile.order_id}
                            </Text>
                          </Box>
                        </HStack>

                        <HStack spacing="8px">
                          {activeInterpretation && (activeInterpretation.status === "Verified" || activeInterpretation.status === "Issued") && (
                            <Button
                              size="sm"
                              h="32px"
                              fontSize="12px"
                              colorScheme="blue"
                              bg="#0284c7"
                              _hover={{ bg: "#0369a1" }}
                              leftIcon={<FaPrint />}
                              onClick={() => printRadiologyReport(selectedFile, activeInterpretation)}
                            >
                              Print Verified Report
                            </Button>
                          )}
                        </HStack>
                      </Flex>

                      {loadingInterpretation ? (
                        <Flex justify="center" align="center" py="50px" direction="column" gap="10px">
                          <Spinner size="md" color="#0284c7" />
                          <Text fontSize="12px" color="#64748b">Loading verified interpretation...</Text>
                        </Flex>
                      ) : activeInterpretation && (activeInterpretation.status === "Verified" || activeInterpretation.status === "Issued") ? (
                        <Box>
                          {/* Authentication Seal Box */}
                          <Box
                            p="16px"
                            bg="#f0fdf4"
                            borderRadius="8px"
                            border="1px solid #bbf7d0"
                            mb="18px"
                          >
                            <Flex justify="space-between" align="center" flexWrap="wrap" gap="10px">
                              <HStack spacing="10px">
                                <Box p="6px" borderRadius="6px" bg="#16a34a" color="white">
                                  <FaCheckCircle fontSize="16px" />
                                </Box>
                                <Box>
                                  <Text fontSize="13px" fontWeight="700" color="#166534">
                                    Official Diagnostic Authenticated Report
                                  </Text>
                                  <Text fontSize="11px" color="#15803d">
                                    {activeInterpretation.status === "Issued"
                                      ? "Clinical report formally issued and archived in PACS."
                                      : "Clinical report verified and approved by consultant radiologist."}
                                  </Text>
                                </Box>
                              </HStack>

                              <HStack spacing="16px">
                                <Box textAlign="right">
                                  <Text fontSize="10px" textTransform="uppercase" color="#166534" fontWeight="600">
                                    Verified On
                                  </Text>
                                  <Text fontSize="12px" fontWeight="600" color="#14532d">
                                    {activeInterpretation.verified_at
                                      ? `${formatDate(activeInterpretation.verified_at)} ${formatTime(activeInterpretation.verified_at)}`
                                      : activeInterpretation.updated_at
                                      ? `${formatDate(activeInterpretation.updated_at)} ${formatTime(activeInterpretation.updated_at)}`
                                      : formatDate(new Date())}
                                  </Text>
                                </Box>
                              </HStack>
                            </Flex>

                            {/* Electronic Signature details */}
                            <Flex
                              mt="12px"
                              pt="12px"
                              borderTop="1px dashed #86efac"
                              justify="space-between"
                              align="center"
                              flexWrap="wrap"
                              gap="12px"
                            >
                              <Box>
                                <Text fontSize="10.5px" textTransform="uppercase" color="#166534" fontWeight="600">
                                  Consultant Signature / Sign-Off
                                </Text>
                                <Text
                                  fontSize="15px"
                                  fontWeight="700"
                                  color="#14532d"
                                  fontFamily="serif"
                                  fontStyle="italic"
                                >
                                  {activeInterpretation.emp_sign || activeInterpretation.verified_by_name || "Consultant Radiologist"}
                                </Text>
                              </Box>

                              {activeInterpretation.verified_by_name && (
                                <Box>
                                  <Text fontSize="10.5px" textTransform="uppercase" color="#166534" fontWeight="600">
                                    Verified By
                                  </Text>
                                  <Text fontSize="12px" fontWeight="600" color="#14532d">
                                    {activeInterpretation.verified_by_name}
                                  </Text>
                                </Box>
                              )}

                              {activeInterpretation.issued_by_name && (
                                <Box>
                                  <Text fontSize="10.5px" textTransform="uppercase" color="#166534" fontWeight="600">
                                    Issued By
                                  </Text>
                                  <Text fontSize="12px" fontWeight="600" color="#14532d">
                                    {activeInterpretation.issued_by_name}
                                  </Text>
                                </Box>
                              )}
                            </Flex>
                          </Box>

                          {/* Formal Report Paper */}
                          <Box
                            p="20px"
                            bg="white"
                            borderRadius="8px"
                            border="1px solid #e2e8f0"
                            boxShadow="0 1px 3px rgba(0,0,0,0.06)"
                          >
                            {/* Study summary mini header */}
                            <SimpleGrid columns={{ base: 2, md: 4 }} spacing="12px" p="12px" bg="#f8fafc" borderRadius="6px" mb="18px">
                              <Box>
                                <Text fontSize="10px" fontWeight="700" color="#64748b" textTransform="uppercase">
                                  Patient Name
                                </Text>
                                <Text fontSize="12px" fontWeight="600" color="#1e293b">
                                  {selectedFile.patient_name || "—"}
                                </Text>
                              </Box>
                              <Box>
                                <Text fontSize="10px" fontWeight="700" color="#64748b" textTransform="uppercase">
                                  Order & Study
                                </Text>
                                <Text fontSize="12px" fontWeight="600" color="#1e293b">
                                  Order #{selectedFile.order_id} / File #{selectedFile.file_id}
                                </Text>
                              </Box>
                              <Box>
                                <Text fontSize="10px" fontWeight="700" color="#64748b" textTransform="uppercase">
                                  Modality
                                </Text>
                                <Text fontSize="12px" fontWeight="600" color="#1e293b">
                                  {selectedFile.modality || "DICOM"}
                                </Text>
                              </Box>
                              <Box>
                                <Text fontSize="10px" fontWeight="700" color="#64748b" textTransform="uppercase">
                                  Study Date
                                </Text>
                                <Text fontSize="12px" fontWeight="600" color="#1e293b">
                                  {formatDate(selectedFile.created_at)}
                                </Text>
                              </Box>
                            </SimpleGrid>

                            <VStack spacing="16px" align="stretch">
                              {/* Technique */}
                              <Box>
                                <Text fontSize="11px" fontWeight="700" color="#475569" textTransform="uppercase" letterSpacing="0.05em" mb="4px">
                                  Examination Technique / Protocol
                                </Text>
                                <Box p="10px 14px" bg="#f8fafc" borderRadius="6px" border="1px solid #f1f5f9">
                                  <Text fontSize="12.5px" color="#334155" lineHeight="1.5">
                                    {activeInterpretation.interpretation?.technique || `Standard ${selectedFile.modality || 'imaging'} protocol.`}
                                  </Text>
                                </Box>
                              </Box>

                              {/* Findings */}
                              <Box>
                                <Text fontSize="11px" fontWeight="700" color="#475569" textTransform="uppercase" letterSpacing="0.05em" mb="4px">
                                  Radiological Findings
                                </Text>
                                <Box p="12px 14px" bg="white" borderRadius="6px" border="1px solid #e2e8f0">
                                  <Text fontSize="12.5px" color="#1e293b" whiteSpace="pre-wrap" lineHeight="1.6">
                                    {activeInterpretation.interpretation?.findings || activeInterpretation.interpretation?.notes || "No acute abnormality demonstrated."}
                                  </Text>
                                </Box>
                              </Box>

                              {/* Impression */}
                              <Box>
                                <Text fontSize="11px" fontWeight="700" color="#0369a1" textTransform="uppercase" letterSpacing="0.05em" mb="4px">
                                  Diagnostic Impression
                                </Text>
                                <Box p="12px 14px" bg="#f0f9ff" borderRadius="6px" border="1px solid #bae6fd" borderLeftWidth="4px" borderLeftColor="#0284c7">
                                  <Text fontSize="13px" fontWeight="600" color="#0c4a6e" whiteSpace="pre-wrap" lineHeight="1.6">
                                    {activeInterpretation.interpretation?.impression || "Study evaluated within normal limits."}
                                  </Text>
                                </Box>
                              </Box>

                              {/* Recommendations */}
                              {activeInterpretation.interpretation?.recommendations && (
                                <Box>
                                  <Text fontSize="11px" fontWeight="700" color="#475569" textTransform="uppercase" letterSpacing="0.05em" mb="4px">
                                    Recommendations / Advisory
                                  </Text>
                                  <Box p="10px 14px" bg="#f8fafc" borderRadius="6px" border="1px solid #f1f5f9">
                                    <Text fontSize="12.5px" color="#334155" lineHeight="1.5">
                                      {activeInterpretation.interpretation?.recommendations}
                                    </Text>
                                  </Box>
                                </Box>
                              )}

                              {/* Bottom sign-off */}
                              <Divider pt="6px" />
                              <Flex justify="space-between" align="center" pt="6px">
                                <Text fontSize="11px" color="#94a3b8">
                                  Report electronically generated & signed on {formatDate(activeInterpretation.verified_at || activeInterpretation.updated_at || new Date())}
                                </Text>
                                <Box textAlign="right">
                                  <Text fontSize="13px" fontWeight="700" color="#1e293b" fontStyle="italic">
                                    {activeInterpretation.emp_sign || activeInterpretation.verified_by_name || "Consultant Radiologist"}
                                  </Text>
                                  <Text fontSize="11px" color="#64748b">
                                    Department of Radiology & Imaging
                                  </Text>
                                </Box>
                              </Flex>
                            </VStack>
                          </Box>
                        </Box>
                      ) : activeInterpretation && activeInterpretation.status === "Created" ? (
                        /* When draft exists but not yet verified */
                        <Box
                          p="24px"
                          bg="#fffbeb"
                          borderRadius="8px"
                          border="1px solid #fde68a"
                          textAlign="center"
                        >
                          <Box
                            w="48px"
                            h="48px"
                            borderRadius="50%"
                            bg="#fef3c7"
                            color="#d97706"
                            display="inline-flex"
                            alignItems="center"
                            justifyContent="center"
                            mb="12px"
                          >
                            <FaFileMedical fontSize="22px" />
                          </Box>
                          <Text fontSize="14.5px" fontWeight="700" color="#92400e" mb="6px">
                            Interpretation Under Review (Pending Verification)
                          </Text>
                          <Text fontSize="12px" color="#b45309" maxW="480px" mx="auto" mb="16px">
                            A preliminary interpretation draft has been entered for Order #{selectedFile.order_id}. It is currently waiting for consultant radiologist review and verification before being finalized.
                          </Text>
                          <Button
                            size="sm"
                            bg="#d97706"
                            color="white"
                            _hover={{ bg: "#b45309" }}
                            leftIcon={<FaSignature />}
                            onClick={() => {
                              onStudyClose();
                              navigate('/radiology-verify-interpretation');
                            }}
                          >
                            Go to Verify Interpretation
                          </Button>

                          {/* Show draft preview */}
                          {activeInterpretation.interpretation && (
                            <Box mt="20px" p="14px" bg="white" borderRadius="6px" border="1px solid #fde68a" textAlign="left">
                              <Text fontSize="11px" fontWeight="700" color="#92400e" textTransform="uppercase" mb="6px">
                                Draft Findings Preview
                              </Text>
                              <Text fontSize="12px" color="#334155" whiteSpace="pre-wrap">
                                {activeInterpretation.interpretation.findings || activeInterpretation.interpretation.impression || "Draft created."}
                              </Text>
                            </Box>
                          )}
                        </Box>
                      ) : (
                        /* Empty State: No interpretation yet */
                        <Flex
                          direction="column"
                          align="center"
                          justify="center"
                          py="50px"
                          px="20px"
                          bg="#f8fafc"
                          borderRadius="8px"
                          border="1px dashed #cbd5e1"
                          textAlign="center"
                        >
                          <Box
                            w="48px"
                            h="48px"
                            borderRadius="50%"
                            bg="#e2e8f0"
                            display="flex"
                            alignItems="center"
                            justifyContent="center"
                            mb="14px"
                            color="#64748b"
                          >
                            <FaFileMedical fontSize="22px" />
                          </Box>
                          <Text fontSize="14.5px" fontWeight="600" color="#1e293b" mb="6px">
                            No Verified Interpretation Yet
                          </Text>
                          <Text fontSize="12px" color="#64748b" maxW="420px" mb="18px">
                            This radiology study has not yet been interpreted or verified. Radiologists can record clinical findings in the Radiology Interpretation worklist.
                          </Text>
                          <Button
                            size="sm"
                            colorScheme="blue"
                            bg="#1a73e8"
                            _hover={{ bg: "#1557b0" }}
                            leftIcon={<FaFileMedical />}
                            onClick={() => {
                              onStudyClose();
                              navigate('/radiology-interpretation');
                            }}
                          >
                            Go to Radiology Interpretation
                          </Button>
                        </Flex>
                      )}
                    </Box>
                  )}
                </TabPanel>

                {/* 4. Study Identifiers & Technical */}
                <TabPanel p="20px" maxH="540px" overflowY="auto">
                  {selectedFile && (
                    <VStack align="stretch" spacing={4}>
                      {/* Patient & Order Details */}
                      <SectionBlock label="Patient & Study Summary">
                        <FieldRow
                          label="Patient Name"
                          value={selectedFile.patient_name}
                        />
                        <FieldRow
                          label="Radiology Order ID"
                          value={`#${selectedFile.order_id}`}
                        />
                        <FieldRow
                          label="File Record ID"
                          value={`#${selectedFile.file_id}`}
                        />
                        <FieldRow
                          label="Modality"
                          value={selectedFile.modality || "DICOM"}
                        />
                        <FieldRow
                          label="Uploaded By"
                          value={selectedFile.created_by_name || "Staff"}
                        />
                        <FieldRow
                          label="Verified Date & Time"
                          value={`${formatDate(selectedFile.created_at)} ${formatTime(
                            selectedFile.created_at
                          )}`}
                        />
                      </SectionBlock>

                      {/* DICOM Identifiers */}
                      <SectionBlock label="PACS & DICOM Identifiers">
                        <Flex
                          justify="space-between"
                          align="center"
                          py="8px"
                          borderBottom="1px solid #f0f2f5"
                        >
                          <Text
                            fontSize="12px"
                            fontWeight="500"
                            color="#7f8c9b"
                            flexShrink={0}
                            mr="16px"
                          >
                            Study Instance UID
                          </Text>
                          <HStack spacing="6px" maxW="70%">
                            <Text
                              fontSize="12px"
                              fontFamily="mono"
                              color="#2c3e50"
                              wordBreak="break-all"
                              textAlign="right"
                            >
                              {selectedFile.study_instance_uid || "—"}
                            </Text>
                            {selectedFile.study_instance_uid && (
                              <IconButton
                                icon={
                                  copiedKey === "Study UID" ? (
                                    <CheckIcon color="#059669" />
                                  ) : (
                                    <CopyIcon />
                                  )
                                }
                                size="xs"
                                w="24px"
                                h="24px"
                                minW="24px"
                                variant="ghost"
                                onClick={() =>
                                  copyToClipboard(
                                    selectedFile.study_instance_uid,
                                    "Study UID"
                                  )
                                }
                                aria-label="Copy Study UID"
                              />
                            )}
                          </HStack>
                        </Flex>

                        <Flex
                          justify="space-between"
                          align="center"
                          py="8px"
                          borderBottom="1px solid #f0f2f5"
                        >
                          <Text
                            fontSize="12px"
                            fontWeight="500"
                            color="#7f8c9b"
                            flexShrink={0}
                            mr="16px"
                          >
                            Orthanc Study ID
                          </Text>
                          <HStack spacing="6px" maxW="70%">
                            <Text
                              fontSize="12px"
                              fontFamily="mono"
                              color="#2c3e50"
                              wordBreak="break-all"
                              textAlign="right"
                            >
                              {selectedFile.orthanc_study_id || "—"}
                            </Text>
                            {selectedFile.orthanc_study_id && (
                              <IconButton
                                icon={
                                  copiedKey === "Orthanc Study ID" ? (
                                    <CheckIcon color="#059669" />
                                  ) : (
                                    <CopyIcon />
                                  )
                                }
                                size="xs"
                                w="24px"
                                h="24px"
                                minW="24px"
                                variant="ghost"
                                onClick={() =>
                                  copyToClipboard(
                                    selectedFile.orthanc_study_id,
                                    "Orthanc Study ID"
                                  )
                                }
                                aria-label="Copy Orthanc Study ID"
                              />
                            )}
                          </HStack>
                        </Flex>

                        <Flex
                          justify="space-between"
                          align="center"
                          py="8px"
                          borderBottom="1px solid #f0f2f5"
                        >
                          <Text
                            fontSize="12px"
                            fontWeight="500"
                            color="#7f8c9b"
                            flexShrink={0}
                            mr="16px"
                          >
                            Orthanc Instance ID
                          </Text>
                          <HStack spacing="6px" maxW="70%">
                            <Text
                              fontSize="12px"
                              fontFamily="mono"
                              color="#2c3e50"
                              wordBreak="break-all"
                              textAlign="right"
                            >
                              {selectedFile.orthnanc_instance_id || "—"}
                            </Text>
                            {selectedFile.orthnanc_instance_id && (
                              <IconButton
                                icon={
                                  copiedKey === "Orthanc Instance ID" ? (
                                    <CheckIcon color="#059669" />
                                  ) : (
                                    <CopyIcon />
                                  )
                                }
                                size="xs"
                                w="24px"
                                h="24px"
                                minW="24px"
                                variant="ghost"
                                onClick={() =>
                                  copyToClipboard(
                                    selectedFile.orthnanc_instance_id,
                                    "Orthanc Instance ID"
                                  )
                                }
                                aria-label="Copy Instance ID"
                              />
                            )}
                          </HStack>
                        </Flex>
                      </SectionBlock>

                      {/* Direct PACS Links */}
                      <SectionBlock label="Direct PACS Launch Options">
                        <HStack spacing="8px" pt="4px">
                          {selectedFile.orthanc_study_id && (
                            <Button
                              size="xs"
                              h="28px"
                              fontSize="11.5px"
                              variant="outline"
                              borderColor="#e8ecf1"
                              leftIcon={<ExternalLinkIcon />}
                              onClick={() => {
                                window.open(
                                  `http://localhost:8042/app/explorer.html#study=${selectedFile.orthanc_study_id}`,
                                  "_blank"
                                );
                              }}
                            >
                              Orthanc Web Explorer
                            </Button>
                          )}
                          {selectedFile.orthnanc_instance_id && (
                            <Button
                              size="xs"
                              h="28px"
                              fontSize="11.5px"
                              variant="outline"
                              borderColor="#e8ecf1"
                              color="#059669"
                              leftIcon={<FaDownload />}
                              onClick={() => handleDownloadFile(selectedFile)}
                            >
                              Download DICOM
                            </Button>
                          )}
                        </HStack>
                      </SectionBlock>
                    </VStack>
                  )}
                </TabPanel>
              </TabPanels>
            </Tabs>
          </ModalBody>

          <ModalFooter
            borderTop="1px solid #e8ecf1"
            py="12px"
            px="20px"
            bg="#fafbfc"
          >
            <Button
              variant="outline"
              borderColor="#e8ecf1"
              color="#5f6b7a"
              size="sm"
              h="32px"
              fontSize="12px"
              mr="auto"
              onClick={onStudyClose}
            >
              Close
            </Button>

            <HStack spacing="8px">
              {is3DCapable(selectedFile) && (
                <Button
                  bg="#0284c7"
                  color="white"
                  size="sm"
                  h="32px"
                  fontSize="12px"
                  leftIcon={<FaCube fontSize="11px" />}
                  _hover={{ bg: "#0369a1" }}
                  onClick={() => {
                    onStudyClose();
                    setSelectedStudyFor3D(selectedFile);
                  }}
                >
                  3D Viewer
                </Button>
              )}

              {selectedFile?.orthnanc_instance_id && (
                <Button
                  variant="outline"
                  borderColor="#e8ecf1"
                  color="#059669"
                  size="sm"
                  h="32px"
                  fontSize="12px"
                  leftIcon={<FaDownload fontSize="10px" />}
                  _hover={{ bg: "#ecfdf5" }}
                  onClick={() => handleDownloadFile(selectedFile)}
                >
                  Download DICOM
                </Button>
              )}
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default DicomViewer;