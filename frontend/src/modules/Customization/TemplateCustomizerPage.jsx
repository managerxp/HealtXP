import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Flex,
  Heading,
  Text,
  Button,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Select,
  Switch,
  Slider,
  SliderTrack,
  SliderFilledTrack,
  SliderThumb,
  HStack,
  VStack,
  SimpleGrid,
  IconButton,
  Badge,
  useToast,
  Spinner,
  Divider,
  Card,
  CardBody,
  RadioGroup,
  Radio,
  Stack,
} from '@chakra-ui/react';
import {
  FiSave,
  FiPrinter,
  FiRotateCcw,
  FiPlus,
  FiTrash2,
  FiUploadCloud,
  FiZoomIn,
  FiZoomOut,
  FiImage,
  FiShield,
  FiType,
  FiEdit2,
  FiMove,
  FiCopy,
  FiFileText,
  FiLayers,
  FiGrid,
  FiUser,
  FiLock,
  FiUnlock,
} from 'react-icons/fi';
import { FaStamp, FaTable } from 'react-icons/fa';
import { useReactToPrint } from 'react-to-print';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import DocumentPrintRenderer from './DocumentPrintRenderer';

const BaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:6100/api';

const PRESET_BADGES = [
  { id: 'badge-nabh', type: 'nabh', title: 'NABH Accredited Hospital', badge_text: 'NABH', color: '#166534', width: 140, height: 42 },
  { id: 'badge-nabl', type: 'nabl', title: 'NABL Accredited Laboratory', badge_text: 'NABL', color: '#2563eb', width: 140, height: 42 },
  { id: 'badge-iso', type: 'iso', title: 'ISO 15189:2022 Certified', badge_text: 'ISO 15189', color: '#4A3FD1', width: 140, height: 42 },
];

const TemplateCustomizerPage = ({ docType = 'lab_report', pageTitle = 'Lab Report Layout Customizer', icon = null }) => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Template config object (from dedicated table)
  const [template, setTemplate] = useState({});
  // Sample dynamic preview data
  const [previewData, setPreviewData] = useState({});

  // Canva Draggable Elements in Header/Footer
  const [customElements, setCustomElements] = useState([]);
  const [selectedElementId, setSelectedElementId] = useState(null);
  const [lockAspectRatio, setLockAspectRatio] = useState(true);

  // Left sidebar active tab: 'patient_card' | 'table_format' | 'watermark' | 'header' | 'footer' | 'page_setup'
  const [activeTab, setActiveTab] = useState(docType === 'lab_report' ? 'table_format' : 'patient_card');

  // Zoom control
  const [zoomLevel, setZoomLevel] = useState(85);

  // Dragging state references
  const isDraggingRef = useRef(false);
  const activeElementIdRef = useRef(null);
  const dragStartPosRef = useRef({ x: 0, y: 0 });
  const elementStartPosRef = useRef({ x: 0, y: 0 });
  const printRef = useRef(null);

  // Print hook
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `${docType.toUpperCase()}-Print`,
    pageStyle: `
      @page {
        size: ${template.page_size || 'A4'} ${template.page_orientation || 'portrait'};
        margin: 0;
      }
      @media print {
        body {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .canva-draggable-item {
          border: none !important;
          box-shadow: none !important;
        }
      }
    `,
  });

  // Fetch template data for this docType
  useEffect(() => {
    fetchTemplateAndData();
  }, [docType, hospitalId]);

  const fetchTemplateAndData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const [templateRes, previewRes] = await Promise.all([
        axios.get(`${BaseUrl}/customization/print-templates/${docType}?hospital_id=${hospitalId}`, { headers }),
        axios.get(`${BaseUrl}/customization/print-templates/preview-data/${docType}`, { headers }),
      ]);

      if (templateRes.data.success) {
        const tpl = templateRes.data.data;
        setTemplate(tpl);
        const elements = Array.isArray(tpl.custom_elements) ? tpl.custom_elements : [];
        setCustomElements(elements);
      }

      if (previewRes.data.success) {
        setPreviewData(previewRes.data.data);
      }
    } catch (error) {
      console.error('Error loading template:', error);
      toast({
        title: 'Error',
        description: 'Failed to load template data',
        status: 'error',
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const updateField = (field, value) => {
    setTemplate((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const updateTableConfig = (key, value) => {
    setTemplate((prev) => ({
      ...prev,
      table_format_config: {
        ...(prev.table_format_config || {}),
        [key]: value,
      },
    }));
  };

  const updatePatientCardConfig = (key, value) => {
    setTemplate((prev) => ({
      ...prev,
      patient_card_format_config: {
        ...(prev.patient_card_format_config || {}),
        [key]: value,
      },
    }));
  };

  const updateFooterConfig = (key, value) => {
    setTemplate((prev) => ({
      ...prev,
      footer_format_config: {
        ...(prev.footer_format_config || {}),
        [key]: value,
      },
    }));
  };

  // Dragging event handlers
  const handleElementPointerDown = (e, elementId) => {
    e.preventDefault();
    e.stopPropagation();

    const targetEl = customElements.find((el) => el.id === elementId);
    if (!targetEl) return;

    setSelectedElementId(elementId);
    isDraggingRef.current = true;
    activeElementIdRef.current = elementId;
    dragStartPosRef.current = { x: e.clientX, y: e.clientY };
    elementStartPosRef.current = { x: targetEl.x || 0, y: targetEl.y || 0 };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  const handlePointerMove = (e) => {
    if (!isDraggingRef.current || !activeElementIdRef.current) return;

    const scale = zoomLevel / 100;
    const deltaX = (e.clientX - dragStartPosRef.current.x) / scale;
    const deltaY = (e.clientY - dragStartPosRef.current.y) / scale;

    const newX = Math.round(elementStartPosRef.current.x + deltaX);
    const newY = Math.round(elementStartPosRef.current.y + deltaY);

    setCustomElements((prev) =>
      prev.map((el) => (el.id === activeElementIdRef.current ? { ...el, x: Math.max(0, newX), y: Math.max(0, newY) } : el))
    );
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
    activeElementIdRef.current = null;
    window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('pointerup', handlePointerUp);
  };

  // Add Component Handlers
  const addLogoElement = (url = '') => {
    const newEl = {
      id: `logo-${Date.now()}`,
      type: 'logo',
      x: 30,
      y: 18,
      width: 80,
      height: 80,
      objectFit: 'contain',
      url: url || '',
    };
    setCustomElements((prev) => [...prev, newEl]);
    setSelectedElementId(newEl.id);
    toast({ title: 'Logo Added', description: 'Drag and place anywhere on the header', status: 'info', duration: 2000 });
  };

  const addBadgeElement = (preset) => {
    const newEl = {
      id: `badge-${Date.now()}`,
      type: 'badge',
      x: 580,
      y: 18,
      badgeType: preset.type || 'nabh',
      title: preset.title || 'NABH Accredited',
      badge_text: preset.badge_text || 'NABH',
      color: preset.color || '#166534',
      width: 140,
      height: 42,
    };
    setCustomElements((prev) => [...prev, newEl]);
    setSelectedElementId(newEl.id);
    toast({ title: `${preset.badge_text} Badge Added`, description: 'Drag to position in header', status: 'info', duration: 2000 });
  };

  const addTextElement = () => {
    const newEl = {
      id: `text-${Date.now()}`,
      type: 'text',
      x: 220,
      y: 85,
      content: '24x7 Emergency Helpline: 108',
      fontSize: 11,
      fontWeight: 'bold',
      color: '#111111',
      textAlign: 'center',
      width: 280,
    };
    setCustomElements((prev) => [...prev, newEl]);
    setSelectedElementId(newEl.id);
    toast({ title: 'Header Note Added', description: 'Edit text in left panel or drag to position', status: 'info', duration: 2000 });
  };

  const addStampElement = () => {
    const newEl = {
      id: `stamp-${Date.now()}`,
      type: 'stamp',
      x: 560,
      y: 350,
      content: 'OFFICIALLY VERIFIED & APPROVED',
      color: '#2563eb',
      shape: 'rounded',
      rotation: -6,
      opacity: 0.85,
      width: 175,
      height: 65,
    };
    setCustomElements((prev) => [...prev, newEl]);
    setSelectedElementId(newEl.id);
    toast({ title: 'Hospital Seal Added', description: 'Drag and place near signature area', status: 'info', duration: 2000 });
  };

  const addSignatureElement = () => {
    const newEl = {
      id: `sig-${Date.now()}`,
      type: 'signature',
      x: 580,
      y: 650,
      content: 'Dr. Rajesh K. Varma',
      subtext: 'Consultant Pathologist',
      url: '',
      width: 160,
      height: 45,
    };
    setCustomElements((prev) => [...prev, newEl]);
    setSelectedElementId(newEl.id);
    toast({ title: 'Signature Block Added', description: 'Drag to footer signature area', status: 'info', duration: 2000 });
  };

  // Update selected element property
  const updateSelectedElement = (key, value) => {
    if (!selectedElementId) return;
    setCustomElements((prev) =>
      prev.map((el) => {
        if (el.id !== selectedElementId) return el;

        // If aspect ratio is locked and width is changing, proportionally adjust height
        if (lockAspectRatio && key === 'width' && el.width) {
          const ratio = (el.height || 80) / el.width;
          return { ...el, width: value, height: Math.round(value * ratio) };
        }
        if (lockAspectRatio && key === 'height' && el.height) {
          const ratio = (el.width || 80) / el.height;
          return { ...el, height: value, width: Math.round(value * ratio) };
        }

        return { ...el, [key]: value };
      })
    );
  };

  // Set preset dimensions for logo
  const setLogoPresetSize = (w, h) => {
    if (!selectedElementId) return;
    setCustomElements((prev) =>
      prev.map((el) => (el.id === selectedElementId ? { ...el, width: w, height: h } : el))
    );
  };

  // Delete selected element
  const deleteSelectedElement = () => {
    if (!selectedElementId) return;
    setCustomElements((prev) => prev.filter((el) => el.id !== selectedElementId));
    setSelectedElementId(null);
  };

  // Duplicate selected element
  const duplicateSelectedElement = () => {
    const target = customElements.find((el) => el.id === selectedElementId);
    if (!target) return;
    const duplicated = {
      ...target,
      id: `${target.type}-${Date.now()}`,
      x: target.x + 20,
      y: target.y + 20,
    };
    setCustomElements((prev) => [...prev, duplicated]);
    setSelectedElementId(duplicated.id);
  };

  // Upload image asset
  const handleAssetUpload = async (e, callback) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      setUploading(true);
      const token = localStorage.getItem('token');
      const headers = {
        'Content-Type': 'multipart/form-data',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      const res = await axios.post(`${BaseUrl}/customization/print-templates/upload-asset`, formData, { headers });
      if (res.data.success) {
        callback(res.data.url);
        toast({ title: 'Upload Successful', description: 'Image applied', status: 'success', duration: 2000 });
      }
    } catch (error) {
      console.error('Upload failed:', error);
      toast({ title: 'Upload Failed', description: 'Failed to upload image', status: 'error', duration: 3000 });
    } finally {
      setUploading(false);
    }
  };

  // Save template & custom_elements
  const handleSave = async () => {
    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const payload = {
        ...template,
        hospital_id: hospitalId,
        custom_elements: customElements,
      };

      const res = await axios.post(`${BaseUrl}/customization/print-templates/${docType}`, payload, { headers });
      if (res.data.success) {
        setTemplate(res.data.data);
        toast({
          title: 'Template Saved',
          description: `${pageTitle} dimensions & settings saved successfully.`,
          status: 'success',
          duration: 3000,
        });
      }
    } catch (error) {
      console.error('Save failed:', error);
      toast({ title: 'Save Failed', description: error.message || 'Failed to save layout', status: 'error', duration: 3000 });
    } finally {
      setSaving(false);
    }
  };

  // Reset to default
  const handleReset = async () => {
    if (!window.confirm('Reset this template to factory default?')) return;
    try {
      setResetting(true);
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const res = await axios.post(
        `${BaseUrl}/customization/print-templates/${docType}/reset`,
        { hospital_id: hospitalId },
        { headers }
      );
      if (res.data.success) {
        setTemplate(res.data.data);
        setCustomElements([]);
        toast({ title: 'Reset Completed', description: 'Default layout restored', status: 'info', duration: 3000 });
      }
    } catch (error) {
      console.error('Reset failed:', error);
    } finally {
      setResetting(false);
    }
  };

  const selectedElement = customElements.find((el) => el.id === selectedElementId);
  const tableConfig = template.table_format_config || {};
  const patientCardConfig = template.patient_card_format_config || {};
  const footerConfig = template.footer_format_config || {};

  return (
    <Box bg="#F1F1F1" minH="calc(100vh - 70px)" pb="40px">
      {/* Top Action Bar */}
      <Box bg="white" borderBottom="1px solid" borderColor="gray.200" px={{ base: 4, md: 6 }} py={3} sticky="top" zIndex={15}>
        <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
          <HStack spacing={2.5}>
            {icon && <Box fontSize="20px" color="blue.600">{icon}</Box>}
            <Heading size="md" color="gray.800">
              {pageTitle}
            </Heading>
          </HStack>

          <HStack spacing={3}>
            <Button
              leftIcon={<FiRotateCcw />}
              variant="outline"
              size="sm"
              onClick={handleReset}
              isLoading={resetting}
            >
              Reset
            </Button>
            <Button
              leftIcon={<FiPrinter />}
              variant="solid"
              colorScheme="teal"
              size="sm"
              onClick={handlePrint}
            >
              Print Preview
            </Button>
            <Button
              leftIcon={<FiSave />}
              size="sm"
              colorScheme="blue"
              onClick={handleSave}
              isLoading={saving}
            >
              Save Settings
            </Button>
          </HStack>
        </Flex>

        {/* Canva Component Adder Toolbar */}
        <Flex mt={3} pt={2} borderTop="1px solid" borderColor="gray.100" align="center" wrap="wrap" gap={2}>
          <Text fontSize="12px" fontWeight="700" color="gray.600" mr={2}>
            ➕ Add Components:
          </Text>

          <Button
            as="label"
            size="xs"
            leftIcon={<FiImage />}
            colorScheme="blue"
            variant="outline"
            cursor="pointer"
            isLoading={uploading}
          >
            + Upload Logo
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => handleAssetUpload(e, (url) => addLogoElement(url))}
            />
          </Button>

          {PRESET_BADGES.map((b, i) => (
            <Button
              key={i}
              size="xs"
              leftIcon={<FiShield />}
              colorScheme="teal"
              variant="outline"
              onClick={() => addBadgeElement(b)}
            >
              + {b.badge_text} Badge
            </Button>
          ))}

          <Button size="xs" leftIcon={<FiType />} colorScheme="purple" variant="outline" onClick={addTextElement}>
            + Header Note
          </Button>

          <Button size="xs" leftIcon={<FaStamp />} colorScheme="orange" variant="outline" onClick={addStampElement}>
            + Stamp / Seal
          </Button>

          <Button size="xs" leftIcon={<FiEdit2 />} colorScheme="gray" variant="outline" onClick={addSignatureElement}>
            + Signature
          </Button>

          {/* Zoom controls */}
          <HStack ml="auto" spacing={2}>
            <IconButton size="xs" icon={<FiZoomOut />} aria-label="Zoom out" onClick={() => setZoomLevel((z) => Math.max(50, z - 10))} />
            <Text fontSize="11px" fontWeight="700" color="gray.600" minW="36px" textAlign="center">
              {zoomLevel}%
            </Text>
            <IconButton size="xs" icon={<FiZoomIn />} aria-label="Zoom in" onClick={() => setZoomLevel((z) => Math.min(120, z + 10))} />
            <Button size="xs" variant="ghost" onClick={() => setZoomLevel(85)}>
              Fit
            </Button>
          </HStack>
        </Flex>
      </Box>

      {/* Main Customizer Content */}
      {loading ? (
        <Flex justify="center" align="center" minH="50vh">
          <VStack spacing={3}>
            <Spinner size="xl" color="blue.500" />
            <Text fontSize="13px" color="gray.500">Loading layout settings...</Text>
          </VStack>
        </Flex>
      ) : (
        <Flex direction={{ base: 'column', lg: 'row' }} gap={5} px={{ base: 3, md: 6 }} mt={4}>
          {/* Left Settings Sidebar (Width: 350px) */}
          <Box w={{ base: '100%', lg: '350px' }} flexShrink={0}>
            <Card variant="outline" bg="white" borderRadius="xl" boxShadow="sm">
              <CardBody p={4}>
                {selectedElement ? (
                  /* 1. Canva Element Property Inspector (Comprehensive Size: Width & Height) */
                  <VStack spacing={3} align="stretch">
                    <Flex justify="space-between" align="center" pb={2} borderBottom="1px solid" borderColor="gray.100">
                      <Flex align="center" gap={1.5}>
                        <FiMove color="#2563eb" />
                        <Heading size="xs" textTransform="uppercase" color="blue.700">
                          Edit {selectedElement.type.toUpperCase()}
                        </Heading>
                      </Flex>
                      <HStack spacing={1}>
                        <IconButton
                          size="xs"
                          icon={<FiCopy />}
                          aria-label="Duplicate"
                          onClick={duplicateSelectedElement}
                        />
                        <IconButton
                          size="xs"
                          icon={<FiTrash2 />}
                          colorScheme="red"
                          variant="ghost"
                          aria-label="Delete"
                          onClick={deleteSelectedElement}
                        />
                      </HStack>
                    </Flex>

                    {/* Content / Text field */}
                    {(selectedElement.type === 'text' || selectedElement.type === 'stamp' || selectedElement.type === 'signature') && (
                      <FormControl>
                        <FormLabel fontSize="11px" color="gray.600" mb={1}>Text Content</FormLabel>
                        <Input
                          size="sm"
                          value={selectedElement.content || ''}
                          onChange={(e) => updateSelectedElement('content', e.target.value)}
                        />
                      </FormControl>
                    )}

                    {/* Badge text & title */}
                    {selectedElement.type === 'badge' && (
                      <>
                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={1}>Badge Text</FormLabel>
                          <Input
                            size="sm"
                            value={selectedElement.badge_text || ''}
                            onChange={(e) => updateSelectedElement('badge_text', e.target.value)}
                          />
                        </FormControl>
                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={1}>Full Title</FormLabel>
                          <Input
                            size="sm"
                            value={selectedElement.title || ''}
                            onChange={(e) => updateSelectedElement('title', e.target.value)}
                          />
                        </FormControl>
                      </>
                    )}

                    {/* Image URL / Upload */}
                    {(selectedElement.type === 'logo' || selectedElement.type === 'badge' || selectedElement.type === 'signature') && (
                      <FormControl>
                        <FormLabel fontSize="11px" color="gray.600" mb={1}>Image File</FormLabel>
                        <Flex gap={2}>
                          <Input
                            size="xs"
                            placeholder="Image URL or Upload"
                            value={selectedElement.url || ''}
                            onChange={(e) => updateSelectedElement('url', e.target.value)}
                          />
                          <Button
                            as="label"
                            size="xs"
                            leftIcon={<FiUploadCloud />}
                            cursor="pointer"
                            colorScheme="blue"
                            variant="outline"
                            isLoading={uploading}
                          >
                            Upload
                            <input
                              type="file"
                              accept="image/*"
                              hidden
                              onChange={(e) => handleAssetUpload(e, (url) => updateSelectedElement('url', url))}
                            />
                          </Button>
                        </Flex>
                      </FormControl>
                    )}

                    {/* Logo & Element Dimensions: Width & Height Controls */}
                    <Box p={2.5} bg="gray.50" borderRadius="md" border="1px solid" borderColor="gray.200">
                      <Flex justify="space-between" align="center" mb={2}>
                        <Text fontSize="11px" fontWeight="bold" color="gray.700">
                          Dimensions (Width × Height)
                        </Text>
                        <Button
                          size="2xs"
                          variant="ghost"
                          leftIcon={lockAspectRatio ? <FiLock /> : <FiUnlock />}
                          colorScheme={lockAspectRatio ? 'blue' : 'gray'}
                          onClick={() => setLockAspectRatio(!lockAspectRatio)}
                        >
                          {lockAspectRatio ? 'Lock Ratio' : 'Free Resize'}
                        </Button>
                      </Flex>

                      {/* Width Slider & Input */}
                      <FormControl mb={2}>
                        <Flex justify="space-between" align="center" mb={0.5}>
                          <FormLabel fontSize="10px" color="gray.600" mb={0}>Width</FormLabel>
                          <HStack spacing={1}>
                            <Input
                              type="number"
                              size="2xs"
                              w="50px"
                              value={selectedElement.width || 80}
                              onChange={(e) => updateSelectedElement('width', Number(e.target.value))}
                            />
                            <Text fontSize="10px" color="gray.500">px</Text>
                          </HStack>
                        </Flex>
                        <Slider
                          min={20}
                          max={400}
                          value={selectedElement.width || 80}
                          onChange={(v) => updateSelectedElement('width', v)}
                        >
                          <SliderTrack bg="gray.200">
                            <SliderFilledTrack bg="blue.500" />
                          </SliderTrack>
                          <SliderThumb />
                        </Slider>
                      </FormControl>

                      {/* Height Slider & Input */}
                      <FormControl mb={2}>
                        <Flex justify="space-between" align="center" mb={0.5}>
                          <FormLabel fontSize="10px" color="gray.600" mb={0}>Height</FormLabel>
                          <HStack spacing={1}>
                            <Input
                              type="number"
                              size="2xs"
                              w="50px"
                              value={selectedElement.height || 80}
                              onChange={(e) => updateSelectedElement('height', Number(e.target.value))}
                            />
                            <Text fontSize="10px" color="gray.500">px</Text>
                          </HStack>
                        </Flex>
                        <Slider
                          min={20}
                          max={400}
                          value={selectedElement.height || 80}
                          onChange={(v) => updateSelectedElement('height', v)}
                        >
                          <SliderTrack bg="gray.200">
                            <SliderFilledTrack bg="teal.500" />
                          </SliderTrack>
                          <SliderThumb />
                        </Slider>
                      </FormControl>

                      {/* Quick Preset Dimensions */}
                      <Text fontSize="10px" color="gray.500" mb={1}>Quick Presets:</Text>
                      <SimpleGrid columns={4} spacing={1}>
                        <Button size="2xs" variant="outline" onClick={() => setLogoPresetSize(50, 50)}>50×50</Button>
                        <Button size="2xs" variant="outline" onClick={() => setLogoPresetSize(80, 80)}>80×80</Button>
                        <Button size="2xs" variant="outline" onClick={() => setLogoPresetSize(120, 120)}>120×120</Button>
                        <Button size="2xs" variant="outline" onClick={() => setLogoPresetSize(200, 70)}>Banner</Button>
                      </SimpleGrid>

                      {selectedElement.type === 'logo' && (
                        <FormControl mt={2}>
                          <FormLabel fontSize="10px" color="gray.600" mb={0.5}>Image Fit</FormLabel>
                          <Select
                            size="2xs"
                            value={selectedElement.objectFit || 'contain'}
                            onChange={(e) => updateSelectedElement('objectFit', e.target.value)}
                          >
                            <option value="contain">Contain (Keep Proportions)</option>
                            <option value="cover">Cover (Fill Frame)</option>
                            <option value="fill">Fill (Stretch to Exact Box)</option>
                          </Select>
                        </FormControl>
                      )}
                    </Box>

                    {/* Color Accent */}
                    {(selectedElement.type === 'text' || selectedElement.type === 'badge' || selectedElement.type === 'stamp') && (
                      <FormControl>
                        <FormLabel fontSize="11px" color="gray.600" mb={1}>Color Accent</FormLabel>
                        <Flex gap={2} align="center">
                          <Input
                            type="color"
                            size="xs"
                            w="36px"
                            h="28px"
                            p={0.5}
                            value={selectedElement.color || '#2563eb'}
                            onChange={(e) => updateSelectedElement('color', e.target.value)}
                          />
                          <Input
                            size="xs"
                            value={selectedElement.color || '#2563eb'}
                            onChange={(e) => updateSelectedElement('color', e.target.value)}
                          />
                        </Flex>
                      </FormControl>
                    )}

                    <Box p={2} bg="blue.50" borderRadius="md" fontSize="10.5px" color="blue.700">
                      💡 Click & drag this item anywhere on the preview canvas to position it freely.
                    </Box>
                  </VStack>
                ) : (
                  /* 2. Global Document Format Settings */
                  <VStack spacing={3.5} align="stretch">
                    {/* Navigation Tabs */}
                    <SimpleGrid columns={3} spacing={1} bg="gray.100" p={1} borderRadius="md">
                      <Button
                        size="xs"
                        variant={activeTab === 'patient_card' ? 'solid' : 'ghost'}
                        colorScheme={activeTab === 'patient_card' ? 'blue' : 'gray'}
                        onClick={() => setActiveTab('patient_card')}
                      >
                        Patient Card
                      </Button>
                      <Button
                        size="xs"
                        variant={activeTab === 'table_format' ? 'solid' : 'ghost'}
                        colorScheme={activeTab === 'table_format' ? 'teal' : 'gray'}
                        onClick={() => setActiveTab('table_format')}
                      >
                        Results Table
                      </Button>
                      <Button
                        size="xs"
                        variant={activeTab === 'watermark' ? 'solid' : 'ghost'}
                        colorScheme={activeTab === 'watermark' ? 'teal' : 'gray'}
                        onClick={() => setActiveTab('watermark')}
                      >
                        Watermark
                      </Button>
                      <Button
                        size="xs"
                        variant={activeTab === 'header' ? 'solid' : 'ghost'}
                        colorScheme={activeTab === 'header' ? 'blue' : 'gray'}
                        onClick={() => setActiveTab('header')}
                      >
                        Header Info
                      </Button>
                      <Button
                        size="xs"
                        variant={activeTab === 'footer' ? 'solid' : 'ghost'}
                        colorScheme={activeTab === 'footer' ? 'purple' : 'gray'}
                        onClick={() => setActiveTab('footer')}
                      >
                        Footer
                      </Button>
                      <Button
                        size="xs"
                        variant={activeTab === 'page_setup' ? 'solid' : 'ghost'}
                        colorScheme={activeTab === 'page_setup' ? 'purple' : 'gray'}
                        onClick={() => setActiveTab('page_setup')}
                      >
                        Page Setup
                      </Button>
                    </SimpleGrid>

                    {/* Tab 1: Above Patient Demographics Card Format */}
                    {activeTab === 'patient_card' && (
                      <VStack spacing={3} align="stretch" maxH="440px" overflowY="auto" pr={1}>
                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.700" fontWeight="bold" mb={1}>
                            Patient Card Layout Style
                          </FormLabel>
                          <Select
                            size="sm"
                            value={patientCardConfig.layout_style || 'bordered_grid'}
                            onChange={(e) => updatePatientCardConfig('layout_style', e.target.value)}
                          >
                            <option value="bordered_grid">Bordered Grid Box (Standard)</option>
                            <option value="card_modern">Modern Shaded Card</option>
                            <option value="clean_underline">Clean Underline (Minimalist)</option>
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.700" fontWeight="bold" mb={1}>
                            Card Background Color
                          </FormLabel>
                          <Flex gap={2} align="center">
                            <Input
                              type="color"
                              size="xs"
                              w="36px"
                              h="28px"
                              p={0.5}
                              value={patientCardConfig.bg_color || '#fafafa'}
                              onChange={(e) => updatePatientCardConfig('bg_color', e.target.value)}
                            />
                            <Input
                              size="xs"
                              value={patientCardConfig.bg_color || '#fafafa'}
                              onChange={(e) => updatePatientCardConfig('bg_color', e.target.value)}
                            />
                          </Flex>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.700" fontWeight="bold" mb={1}>
                            Card Border Color
                          </FormLabel>
                          <Flex gap={2} align="center">
                            <Input
                              type="color"
                              size="xs"
                              w="36px"
                              h="28px"
                              p={0.5}
                              value={patientCardConfig.border_color || '#cbd5e1'}
                              onChange={(e) => updatePatientCardConfig('border_color', e.target.value)}
                            />
                            <Input
                              size="xs"
                              value={patientCardConfig.border_color || '#cbd5e1'}
                              onChange={(e) => updatePatientCardConfig('border_color', e.target.value)}
                            />
                          </Flex>
                        </FormControl>

                        <Divider />

                        <Text fontSize="11px" fontWeight="bold" color="gray.700">Show / Hide Fields</Text>

                        <FormControl display="flex" justifyContent="space-between" alignItems="center">
                          <FormLabel fontSize="11px" mb={0}>Show Patient Name</FormLabel>
                          <Switch
                            size="sm"
                            isChecked={patientCardConfig.show_patient_name !== false}
                            onChange={(e) => updatePatientCardConfig('show_patient_name', e.target.checked)}
                          />
                        </FormControl>

                        <FormControl display="flex" justifyContent="space-between" alignItems="center">
                          <FormLabel fontSize="11px" mb={0}>Show UMR / Visit ID</FormLabel>
                          <Switch
                            size="sm"
                            isChecked={patientCardConfig.show_umr !== false}
                            onChange={(e) => updatePatientCardConfig('show_umr', e.target.checked)}
                          />
                        </FormControl>

                        <FormControl display="flex" justifyContent="space-between" alignItems="center">
                          <FormLabel fontSize="11px" mb={0}>Show Age & Gender</FormLabel>
                          <Switch
                            size="sm"
                            isChecked={patientCardConfig.show_age_gender !== false}
                            onChange={(e) => updatePatientCardConfig('show_age_gender', e.target.checked)}
                          />
                        </FormControl>

                        <FormControl display="flex" justifyContent="space-between" alignItems="center">
                          <FormLabel fontSize="11px" mb={0}>Show Reported Date</FormLabel>
                          <Switch
                            size="sm"
                            isChecked={patientCardConfig.show_sample_date !== false}
                            onChange={(e) => updatePatientCardConfig('show_sample_date', e.target.checked)}
                          />
                        </FormControl>
                      </VStack>
                    )}

                    {/* Tab 2: Middle Main Test Results Table Format */}
                    {activeTab === 'table_format' && (
                      <VStack spacing={3} align="stretch" maxH="440px" overflowY="auto" pr={1}>
                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.700" fontWeight="bold" mb={1}>
                            Table Border Style
                          </FormLabel>
                          <Select
                            size="sm"
                            value={tableConfig.border_style || 'full_grid'}
                            onChange={(e) => updateTableConfig('border_style', e.target.value)}
                          >
                            <option value="full_grid">Grid Borders (Full Cell Borders)</option>
                            <option value="horizontal_lines">Horizontal Lines (Clean Rows)</option>
                            <option value="subtle_box">Subtle Outer Box + Row Dividers</option>
                            <option value="striped">Zebra Striped Rows</option>
                            <option value="minimal">Minimalist (Underline only)</option>
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.700" fontWeight="bold" mb={1}>
                            Table Border Color
                          </FormLabel>
                          <Flex gap={2} align="center">
                            <Input
                              type="color"
                              size="xs"
                              w="36px"
                              h="28px"
                              p={0.5}
                              value={tableConfig.border_color || '#cbd5e1'}
                              onChange={(e) => updateTableConfig('border_color', e.target.value)}
                            />
                            <Input
                              size="xs"
                              value={tableConfig.border_color || '#cbd5e1'}
                              onChange={(e) => updateTableConfig('border_color', e.target.value)}
                            />
                          </Flex>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.700" fontWeight="bold" mb={1}>
                            Table Header Background
                          </FormLabel>
                          <Flex gap={2} align="center">
                            <Input
                              type="color"
                              size="xs"
                              w="36px"
                              h="28px"
                              p={0.5}
                              value={tableConfig.header_bg || '#f1f5f9'}
                              onChange={(e) => updateTableConfig('header_bg', e.target.value)}
                            />
                            <Input
                              size="xs"
                              value={tableConfig.header_bg || '#f1f5f9'}
                              onChange={(e) => updateTableConfig('header_bg', e.target.value)}
                            />
                          </Flex>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.700" fontWeight="bold" mb={1}>
                            Row Padding / Density
                          </FormLabel>
                          <Select
                            size="sm"
                            value={tableConfig.density || 'compact'}
                            onChange={(e) => updateTableConfig('density', e.target.value)}
                          >
                            <option value="compact">Compact (Fits more tests on 1 page)</option>
                            <option value="regular">Regular</option>
                            <option value="comfortable">Comfortable</option>
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.700" fontWeight="bold" mb={1}>
                            Abnormal Result Highlight Style
                          </FormLabel>
                          <Select
                            size="sm"
                            value={tableConfig.abnormal_style || 'badge_pill'}
                            onChange={(e) => updateTableConfig('abnormal_style', e.target.value)}
                          >
                            <option value="badge_pill">Pill Badge (Green Normal / Red Abnormal)</option>
                            <option value="bold_red">Bold Red Text</option>
                            <option value="highlight_row">Soft Red Row Highlight</option>
                          </Select>
                        </FormControl>

                        <Divider />

                        <Text fontSize="11px" fontWeight="bold" color="gray.700">Column & Block Switches</Text>

                        <FormControl display="flex" justifyContent="space-between" alignItems="center">
                          <FormLabel fontSize="11px" mb={0}>Show Biological Reference Range</FormLabel>
                          <Switch
                            size="sm"
                            isChecked={tableConfig.show_ref_range !== false}
                            onChange={(e) => updateTableConfig('show_ref_range', e.target.checked)}
                          />
                        </FormControl>

                        <FormControl display="flex" justifyContent="space-between" alignItems="center">
                          <FormLabel fontSize="11px" mb={0}>Show Unit Column</FormLabel>
                          <Switch
                            size="sm"
                            isChecked={tableConfig.show_unit !== false}
                            onChange={(e) => updateTableConfig('show_unit', e.target.checked)}
                          />
                        </FormControl>

                        <FormControl display="flex" justifyContent="space-between" alignItems="center">
                          <FormLabel fontSize="11px" mb={0}>Show Status Column</FormLabel>
                          <Switch
                            size="sm"
                            isChecked={tableConfig.show_status !== false}
                            onChange={(e) => updateTableConfig('show_status', e.target.checked)}
                          />
                        </FormControl>

                        <FormControl display="flex" justifyContent="space-between" alignItems="center">
                          <FormLabel fontSize="11px" mb={0}>Show Clinical Interpretation Box</FormLabel>
                          <Switch
                            size="sm"
                            isChecked={tableConfig.show_interpretation !== false}
                            onChange={(e) => updateTableConfig('show_interpretation', e.target.checked)}
                          />
                        </FormControl>
                      </VStack>
                    )}

                    {/* Tab 3: Watermark Customization */}
                    {activeTab === 'watermark' && (
                      <VStack spacing={3} align="stretch" maxH="440px" overflowY="auto" pr={1}>
                        <FormControl display="flex" justifyContent="space-between" alignItems="center">
                          <FormLabel fontSize="12px" mb={0} fontWeight="600">Enable Watermark</FormLabel>
                          <Switch
                            size="sm"
                            isChecked={Boolean(template.watermark_enabled)}
                            onChange={(e) => updateField('watermark_enabled', e.target.checked)}
                          />
                        </FormControl>

                        {template.watermark_enabled && (
                          <>
                            <FormControl>
                              <FormLabel fontSize="11px" color="gray.600" mb={1}>Watermark Type</FormLabel>
                              <RadioGroup
                                value={template.watermark_type || 'text'}
                                onChange={(val) => updateField('watermark_type', val)}
                              >
                                <Stack direction="row" spacing={4}>
                                  <Radio size="sm" value="text">Text</Radio>
                                  <Radio size="sm" value="image">Image File</Radio>
                                </Stack>
                              </RadioGroup>
                            </FormControl>

                            {template.watermark_type === 'image' ? (
                              <FormControl>
                                <FormLabel fontSize="11px" color="gray.600" mb={1}>Watermark Image</FormLabel>
                                <Flex gap={2}>
                                  <Input
                                    size="xs"
                                    placeholder="Image URL or Upload"
                                    value={template.watermark_image_url || ''}
                                    onChange={(e) => updateField('watermark_image_url', e.target.value)}
                                  />
                                  <Button
                                    as="label"
                                    size="xs"
                                    leftIcon={<FiUploadCloud />}
                                    cursor="pointer"
                                    colorScheme="teal"
                                    variant="outline"
                                    isLoading={uploading}
                                  >
                                    Upload
                                    <input
                                      type="file"
                                      accept="image/*"
                                      hidden
                                      onChange={(e) => handleAssetUpload(e, (url) => updateField('watermark_image_url', url))}
                                    />
                                  </Button>
                                </Flex>
                              </FormControl>
                            ) : (
                              <>
                                <FormControl>
                                  <FormLabel fontSize="11px" color="gray.600" mb={1}>Watermark Text</FormLabel>
                                  <Input
                                    size="sm"
                                    value={template.watermark_text || ''}
                                    onChange={(e) => updateField('watermark_text', e.target.value)}
                                    placeholder="HOSPITAL RECORD"
                                  />
                                </FormControl>
                                <FormControl>
                                  <FormLabel fontSize="11px" color="gray.600" mb={1}>Watermark Color</FormLabel>
                                  <Flex gap={2} align="center">
                                    <Input
                                      type="color"
                                      size="xs"
                                      w="36px"
                                      h="28px"
                                      p={0.5}
                                      value={template.watermark_color || '#111111'}
                                      onChange={(e) => updateField('watermark_color', e.target.value)}
                                    />
                                    <Input
                                      size="xs"
                                      value={template.watermark_color || '#111111'}
                                      onChange={(e) => updateField('watermark_color', e.target.value)}
                                    />
                                  </Flex>
                                </FormControl>
                              </>
                            )}

                            {/* Watermark Size Slider */}
                            <FormControl>
                              <FormLabel fontSize="11px" color="gray.600" mb={0.5}>
                                Watermark Size: {template.watermark_size || 56}px
                              </FormLabel>
                              <Slider
                                min={20}
                                max={110}
                                value={template.watermark_size || 56}
                                onChange={(v) => updateField('watermark_size', v)}
                              >
                                <SliderTrack bg="gray.200">
                                  <SliderFilledTrack bg="teal.500" />
                                </SliderTrack>
                                <SliderThumb />
                              </Slider>
                            </FormControl>

                            {/* Watermark Alignment */}
                            <FormControl>
                              <FormLabel fontSize="11px" color="gray.600" mb={1}>Position / Alignment</FormLabel>
                              <Select
                                size="xs"
                                value={template.watermark_alignment || 'center'}
                                onChange={(e) => updateField('watermark_alignment', e.target.value)}
                              >
                                <option value="center">Center</option>
                                <option value="top">Top Half</option>
                                <option value="bottom">Bottom Half</option>
                              </Select>
                            </FormControl>

                            {/* Watermark Rotation Angle Slider */}
                            <FormControl>
                              <FormLabel fontSize="11px" color="gray.600" mb={0.5}>
                                Rotation Angle: {template.watermark_rotation !== undefined ? template.watermark_rotation : -35}°
                              </FormLabel>
                              <Slider
                                min={-90}
                                max={90}
                                step={5}
                                value={template.watermark_rotation !== undefined ? template.watermark_rotation : -35}
                                onChange={(v) => updateField('watermark_rotation', v)}
                              >
                                <SliderTrack bg="gray.200">
                                  <SliderFilledTrack bg="teal.500" />
                                </SliderTrack>
                                <SliderThumb />
                              </Slider>
                              <HStack spacing={1} mt={1}>
                                <Button size="2xs" variant="outline" onClick={() => updateField('watermark_rotation', -35)}>Diagonal (-35°)</Button>
                                <Button size="2xs" variant="outline" onClick={() => updateField('watermark_rotation', 0)}>Horizontal (0°)</Button>
                                <Button size="2xs" variant="outline" onClick={() => updateField('watermark_rotation', -90)}>Vertical (-90°)</Button>
                              </HStack>
                            </FormControl>

                            {/* Opacity Slider */}
                            <FormControl>
                              <FormLabel fontSize="11px" color="gray.600" mb={0.5}>
                                Opacity: {Math.round((template.watermark_opacity !== undefined ? template.watermark_opacity : 0.08) * 100)}%
                              </FormLabel>
                              <Slider
                                min={0.02}
                                max={0.40}
                                step={0.01}
                                value={template.watermark_opacity !== undefined ? template.watermark_opacity : 0.08}
                                onChange={(v) => updateField('watermark_opacity', v)}
                              >
                                <SliderTrack bg="gray.200">
                                  <SliderFilledTrack bg="teal.500" />
                                </SliderTrack>
                                <SliderThumb />
                              </Slider>
                            </FormControl>
                          </>
                        )}
                      </VStack>
                    )}

                    {/* Tab 4: Header Info */}
                    {activeTab === 'header' && (
                      <VStack spacing={2.5} align="stretch" maxH="440px" overflowY="auto" pr={1}>
                        <FormControl display="flex" justifyContent="space-between" alignItems="center">
                          <FormLabel fontSize="12px" mb={0} fontWeight="600">Show Header Letterhead</FormLabel>
                          <Switch
                            size="sm"
                            isChecked={template.header_enabled !== false}
                            onChange={(e) => updateField('header_enabled', e.target.checked)}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={0.5}>Hospital Name</FormLabel>
                          <Input
                            size="xs"
                            value={template.hospital_name || ''}
                            onChange={(e) => updateField('hospital_name', e.target.value)}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={0.5}>Tagline / Subheading</FormLabel>
                          <Input
                            size="xs"
                            value={template.hospital_tagline || ''}
                            onChange={(e) => updateField('hospital_tagline', e.target.value)}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={0.5}>Address</FormLabel>
                          <Textarea
                            size="xs"
                            rows={2}
                            value={template.hospital_address || ''}
                            onChange={(e) => updateField('hospital_address', e.target.value)}
                          />
                        </FormControl>

                        <SimpleGrid columns={2} spacing={2}>
                          <FormControl>
                            <FormLabel fontSize="10.5px" color="gray.600" mb={0.5}>Contact Phone</FormLabel>
                            <Input
                              size="xs"
                              value={template.hospital_contact || ''}
                              onChange={(e) => updateField('hospital_contact', e.target.value)}
                            />
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="10.5px" color="gray.600" mb={0.5}>Email</FormLabel>
                            <Input
                              size="xs"
                              value={template.hospital_email || ''}
                              onChange={(e) => updateField('hospital_email', e.target.value)}
                            />
                          </FormControl>
                        </SimpleGrid>

                        <SimpleGrid columns={2} spacing={2}>
                          <FormControl>
                            <FormLabel fontSize="10.5px" color="gray.600" mb={0.5}>Website</FormLabel>
                            <Input
                              size="xs"
                              value={template.hospital_website || ''}
                              onChange={(e) => updateField('hospital_website', e.target.value)}
                            />
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="10.5px" color="gray.600" mb={0.5}>Reg / GSTIN No</FormLabel>
                            <Input
                              size="xs"
                              value={template.hospital_gstin || template.hospital_reg_no || ''}
                              onChange={(e) => updateField('hospital_gstin', e.target.value)}
                            />
                          </FormControl>
                        </SimpleGrid>
                      </VStack>
                    )}

                    {/* Tab 5: Footer & Signatures */}
                    {activeTab === 'footer' && (
                      <VStack spacing={2.5} align="stretch" maxH="440px" overflowY="auto" pr={1}>
                        <FormControl display="flex" justifyContent="space-between" alignItems="center">
                          <FormLabel fontSize="12px" mb={0} fontWeight="600">Show Footer</FormLabel>
                          <Switch
                            size="sm"
                            isChecked={template.footer_enabled !== false}
                            onChange={(e) => updateField('footer_enabled', e.target.checked)}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={1}>Footer Layout</FormLabel>
                          <Select
                            size="xs"
                            value={footerConfig.layout || 'standard_split'}
                            onChange={(e) => updateFooterConfig('layout', e.target.value)}
                          >
                            <option value="standard_split">Split (Validated By Left, Authority Right)</option>
                            <option value="centered">Centered Single Signatory</option>
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={0.5}>
                            Signature Image Height: {footerConfig.signature_height || 34}px
                          </FormLabel>
                          <Slider
                            min={20}
                            max={65}
                            value={footerConfig.signature_height || 34}
                            onChange={(v) => updateFooterConfig('signature_height', v)}
                          >
                            <SliderTrack bg="gray.200">
                              <SliderFilledTrack bg="purple.500" />
                            </SliderTrack>
                            <SliderThumb />
                          </Slider>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={0.5}>Footer Note / Disclaimer</FormLabel>
                          <Input
                            size="xs"
                            value={template.footer_text || ''}
                            onChange={(e) => updateField('footer_text', e.target.value)}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={1}>Disclaimer Alignment</FormLabel>
                          <Select
                            size="xs"
                            value={footerConfig.disclaimer_align || 'center'}
                            onChange={(e) => updateFooterConfig('disclaimer_align', e.target.value)}
                          >
                            <option value="center">Center</option>
                            <option value="left">Left</option>
                            <option value="right">Right</option>
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={0.5}>Terms & Conditions</FormLabel>
                          <Textarea
                            size="xs"
                            rows={2}
                            value={template.terms_and_conditions || ''}
                            onChange={(e) => updateField('terms_and_conditions', e.target.value)}
                          />
                        </FormControl>
                      </VStack>
                    )}

                    {/* Tab 6: Page Setup */}
                    {activeTab === 'page_setup' && (
                      <VStack spacing={3} align="stretch">
                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={1}>Page Size</FormLabel>
                          <Select
                            size="sm"
                            value={template.page_size || 'A4'}
                            onChange={(e) => updateField('page_size', e.target.value)}
                          >
                            <option value="A4">A4 (Standard 210 x 297 mm)</option>
                            <option value="A5">A5 (Compact 148 x 210 mm)</option>
                            <option value="Letter">Letter (216 x 279 mm)</option>
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={1}>Orientation</FormLabel>
                          <Select
                            size="sm"
                            value={template.page_orientation || 'portrait'}
                            onChange={(e) => updateField('page_orientation', e.target.value)}
                          >
                            <option value="portrait">Portrait</option>
                            <option value="landscape">Landscape</option>
                          </Select>
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="11px" color="gray.600" mb={1}>Font Family</FormLabel>
                          <Select
                            size="sm"
                            value={template.font_family || "'Times New Roman', serif"}
                            onChange={(e) => updateField('font_family', e.target.value)}
                          >
                            <option value="'Times New Roman', serif">Times New Roman (Classic Medical)</option>
                            <option value="'Helvetica Neue', Arial, sans-serif">Helvetica / Arial (Clean)</option>
                            <option value="'Inter', sans-serif">Inter (Modern Sans)</option>
                          </Select>
                        </FormControl>

                        <SimpleGrid columns={2} spacing={2}>
                          <FormControl>
                            <FormLabel fontSize="10.5px" color="gray.600" mb={0.5}>Margin Top (mm)</FormLabel>
                            <Input
                              type="number"
                              size="xs"
                              value={template.margin_top !== undefined ? template.margin_top : 10}
                              onChange={(e) => updateField('margin_top', Number(e.target.value))}
                            />
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="10.5px" color="gray.600" mb={0.5}>Margin Bottom (mm)</FormLabel>
                            <Input
                              type="number"
                              size="xs"
                              value={template.margin_bottom !== undefined ? template.margin_bottom : 10}
                              onChange={(e) => updateField('margin_bottom', Number(e.target.value))}
                            />
                          </FormControl>
                        </SimpleGrid>
                      </VStack>
                    )}

                    <Box p={2.5} bg="blue.50" borderRadius="md" fontSize="11px" color="blue.800">
                      ℹ️ <strong>Customization Tabs:</strong> Customize your Patient Demographics Card, Results Table Borders, Watermark (Size, Rotation, Color), Header Info, and Footer.
                    </Box>
                  </VStack>
                )}
              </CardBody>
            </Card>
          </Box>

          {/* Right Live Single-Page Printable Preview Canvas */}
          <Box flex="1" minW="0">
            <Card variant="outline" bg="white" borderRadius="xl" boxShadow="sm" overflow="hidden">
              {/* Preview Bar */}
              <Flex justify="space-between" align="center" px={4} py={2.5} bg="gray.50" borderBottom="1px solid" borderColor="gray.200">
                <Flex align="center" gap={2}>
                  <Badge colorScheme="teal" fontSize="10px">
                    SINGLE PAGE PRINT PREVIEW
                  </Badge>
                  <Text fontSize="11px" color="gray.500">
                    Live layout with customizable Patient Card, Table Borders & Watermark
                  </Text>
                </Flex>

                {selectedElementId && (
                  <Badge colorScheme="purple" fontSize="10px">
                    Selected: {selectedElement?.type} (Drag with mouse to reposition)
                  </Badge>
                )}
              </Flex>

              {/* Scrollable Preview Area */}
              <Box
                p={{ base: 2, md: 5 }}
                bg="#cbd5e1"
                minH="650px"
                maxH="calc(100vh - 200px)"
                overflow="auto"
                display="flex"
                justifyContent="center"
                alignItems="flex-start"
              >
                <Box
                  transform={`scale(${zoomLevel / 100})`}
                  transformOrigin="top center"
                  transition="transform 0.1s ease-out"
                >
                  <DocumentPrintRenderer
                    ref={printRef}
                    documentType={docType}
                    template={template}
                    data={previewData}
                    isPrintView={false}
                    customElements={customElements}
                    selectedElementId={selectedElementId}
                    onSelectElement={(id) => setSelectedElementId(id)}
                    onElementPointerDown={handleElementPointerDown}
                  />
                </Box>
              </Box>
            </Card>
          </Box>
        </Flex>
      )}
    </Box>
  );
};

export default TemplateCustomizerPage;
