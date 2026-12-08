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
} from 'react-icons/fi';
import { FaFlask, FaPills, FaReceipt, FaStamp, FaFileMedical } from 'react-icons/fa';
import { useReactToPrint } from 'react-to-print';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import DocumentPrintRenderer from './DocumentPrintRenderer';

const BaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:6100/api';

const PRESET_BADGES = [
  { type: 'badge', badgeType: 'nabh', title: 'NABH Accredited Hospital', badge_text: 'NABH', color: '#166534', width: 140, height: 42 },
  { type: 'badge', badgeType: 'nabl', title: 'NABL Accredited Laboratory', badge_text: 'NABL', color: '#2563eb', width: 140, height: 42 },
  { type: 'badge', badgeType: 'iso', title: 'ISO 15189:2022 Certified', badge_text: 'ISO 15189', color: '#4A3FD1', width: 140, height: 42 },
];

const DocumentTemplateStudio = ({ initialDocType = 'lab_report' }) => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const toast = useToast();

  const [activeDocType, setActiveDocType] = useState(initialDocType);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Template config object (from dedicated table)
  const [template, setTemplate] = useState({});
  // Sample dynamic preview data
  const [previewData, setPreviewData] = useState({});

  // Canva-style Draggable Elements List (Logos, Badges, Stamps, Signatures)
  const [customElements, setCustomElements] = useState([]);
  const [selectedElementId, setSelectedElementId] = useState(null);

  // Left panel active tab: 'settings' | 'watermark' | 'header_footer'
  const [activeTab, setActiveTab] = useState('settings');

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
    documentTitle: `${activeDocType.toUpperCase()}-Document-Print`,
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

  // Fetch template data for activeDocType
  useEffect(() => {
    fetchTemplateAndData();
  }, [activeDocType, hospitalId]);

  const fetchTemplateAndData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const [templateRes, previewRes] = await Promise.all([
        axios.get(`${BaseUrl}/customization/print-templates/${activeDocType}?hospital_id=${hospitalId}`, { headers }),
        axios.get(`${BaseUrl}/customization/print-templates/preview-data/${activeDocType}`, { headers }),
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
      url: url || '',
    };
    setCustomElements((prev) => [...prev, newEl]);
    setSelectedElementId(newEl.id);
    toast({ title: 'Logo Added', description: 'Drag and place anywhere on the letterhead', status: 'info', duration: 2000 });
  };

  const addBadgeElement = (preset) => {
    const newEl = {
      id: `badge-${Date.now()}`,
      type: 'badge',
      x: 580,
      y: 18,
      badgeType: preset.badgeType || 'nabh',
      title: preset.title || 'NABH Accredited',
      badge_text: preset.badge_text || 'NABH',
      color: preset.color || '#166534',
      width: 140,
      height: 42,
    };
    setCustomElements((prev) => [...prev, newEl]);
    setSelectedElementId(newEl.id);
    toast({ title: `${preset.badge_text} Badge Added`, description: 'Drag and place anywhere on the document', status: 'info', duration: 2000 });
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
    toast({ title: 'Text Note Added', description: 'Edit text in the left panel or drag to position', status: 'info', duration: 2000 });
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
      y: 780,
      content: 'Dr. Rajesh K. Varma',
      subtext: 'Consultant Pathologist',
      url: '',
      width: 160,
    };
    setCustomElements((prev) => [...prev, newEl]);
    setSelectedElementId(newEl.id);
    toast({ title: 'Signature Block Added', description: 'Drag to signature area', status: 'info', duration: 2000 });
  };

  // Update selected element property
  const updateSelectedElement = (key, value) => {
    if (!selectedElementId) return;
    setCustomElements((prev) =>
      prev.map((el) => (el.id === selectedElementId ? { ...el, [key]: value } : el))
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

  // Upload image asset (for logos, watermarks, signatures)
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
        toast({ title: 'Asset Uploaded', description: 'Image applied successfully', status: 'success', duration: 2000 });
      }
    } catch (error) {
      console.error('Upload failed:', error);
      toast({ title: 'Upload Failed', description: 'Failed to upload image', status: 'error', duration: 3000 });
    } finally {
      setUploading(false);
    }
  };

  // Save template & custom_elements to dedicated table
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

      const res = await axios.post(`${BaseUrl}/customization/print-templates/${activeDocType}`, payload, { headers });
      if (res.data.success) {
        setTemplate(res.data.data);
        toast({
          title: 'Template Saved',
          description: `${activeDocType.replace('_', ' ').toUpperCase()} layout saved to database.`,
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

  // Reset
  const handleReset = async () => {
    if (!window.confirm('Reset template to clean factory default?')) return;
    try {
      setResetting(true);
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const res = await axios.post(
        `${BaseUrl}/customization/print-templates/${activeDocType}/reset`,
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

  return (
    <Box bg="#f1f5f9" minH="calc(100vh - 70px)" pb="40px">
      {/* Top Bar with 3 Document Tabs */}
      <Box bg="white" borderBottom="1px solid" borderColor="gray.200" px={{ base: 4, md: 6 }} py={3} sticky="top" zIndex={15}>
        <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
          {/* Doc Switcher Tabs */}
          <HStack spacing={2} bg="gray.100" p={1} borderRadius="lg">
            <Button
              size="sm"
              leftIcon={<FaFlask />}
              variant={activeDocType === 'lab_report' ? 'solid' : 'ghost'}
              colorScheme={activeDocType === 'lab_report' ? 'teal' : 'gray'}
              onClick={() => {
                setActiveDocType('lab_report');
                setSelectedElementId(null);
              }}
            >
              Lab Report
            </Button>
            <Button
              size="sm"
              leftIcon={<FaPills />}
              variant={activeDocType === 'prescription' ? 'solid' : 'ghost'}
              colorScheme={activeDocType === 'prescription' ? 'blue' : 'gray'}
              onClick={() => {
                setActiveDocType('prescription');
                setSelectedElementId(null);
              }}
            >
              Prescription Slip
            </Button>
            <Button
              size="sm"
              leftIcon={<FaReceipt />}
              variant={activeDocType === 'bill_receipt' ? 'solid' : 'ghost'}
              colorScheme={activeDocType === 'bill_receipt' ? 'purple' : 'gray'}
              onClick={() => {
                setActiveDocType('bill_receipt');
                setSelectedElementId(null);
              }}
            >
              Bill & Tax Invoice
            </Button>
            <Button
              size="sm"
              leftIcon={<FaFileMedical />}
              variant={activeDocType === 'discharge_summary' ? 'solid' : 'ghost'}
              colorScheme={activeDocType === 'discharge_summary' ? 'teal' : 'gray'}
              onClick={() => {
                setActiveDocType('discharge_summary');
                setSelectedElementId(null);
              }}
            >
              Discharge Summary
            </Button>
          </HStack>

          {/* Action Buttons */}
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
              Print Document
            </Button>
            <Button
              leftIcon={<FiSave />}
              size="sm"
              colorScheme="blue"
              onClick={handleSave}
              isLoading={saving}
            >
              Save Template
            </Button>
          </HStack>
        </Flex>

        {/* Canva Component Adder Toolbar */}
        <Flex mt={3} pt={2} borderTop="1px solid" borderColor="gray.100" align="center" wrap="wrap" gap={2}>
          <Text fontSize="12px" fontWeight="700" color="gray.600" mr={2}>
            ➕ Add Multiple Logos & Badges:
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
            + Text Note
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

      {/* Main Studio View */}
      {loading ? (
        <Flex justify="center" align="center" minH="50vh">
          <VStack spacing={3}>
            <Spinner size="xl" color="blue.500" />
            <Text fontSize="13px" color="gray.500">Loading document layout...</Text>
          </VStack>
        </Flex>
      ) : (
        <Flex direction={{ base: 'column', lg: 'row' }} gap={5} px={{ base: 3, md: 6 }} mt={4}>
          {/* Left Inspector / Settings Panel (Width: 330px) */}
          <Box w={{ base: '100%', lg: '330px' }} flexShrink={0}>
            <Card variant="outline" bg="white" borderRadius="xl" boxShadow="sm">
              <CardBody p={4}>
                {selectedElement ? (
                  /* 1. Element Property Inspector (When a Logo, Badge, Text, Stamp, or Signature is clicked) */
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

                    {/* Image URL / Upload for Logo & Signature */}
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

                    {/* Width / Size Slider */}
                    <FormControl>
                      <FormLabel fontSize="11px" color="gray.600" mb={0.5}>
                        Size / Width: {selectedElement.width || 80}px
                      </FormLabel>
                      <Slider
                        min={30}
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
                      💡 Click & drag this item anywhere on the preview canvas to place it freely.
                    </Box>
                  </VStack>
                ) : (
                  /* 2. Global Document Configuration (Header, Footer, Watermark, Page Size) */
                  <VStack spacing={3.5} align="stretch">
                    {/* Navigation Tabs */}
                    <HStack spacing={1} bg="gray.100" p={1} borderRadius="md">
                      <Button
                        size="xs"
                        flex="1"
                        variant={activeTab === 'settings' ? 'solid' : 'ghost'}
                        colorScheme={activeTab === 'settings' ? 'blue' : 'gray'}
                        onClick={() => setActiveTab('settings')}
                      >
                        Page Size
                      </Button>
                      <Button
                        size="xs"
                        flex="1"
                        variant={activeTab === 'watermark' ? 'solid' : 'ghost'}
                        colorScheme={activeTab === 'watermark' ? 'teal' : 'gray'}
                        onClick={() => setActiveTab('watermark')}
                      >
                        Watermark
                      </Button>
                      <Button
                        size="xs"
                        flex="1"
                        variant={activeTab === 'header_footer' ? 'solid' : 'ghost'}
                        colorScheme={activeTab === 'header_footer' ? 'purple' : 'gray'}
                        onClick={() => setActiveTab('header_footer')}
                      >
                        Header/Footer
                      </Button>
                    </HStack>

                    {/* Tab 1: Page Size & Margins */}
                    {activeTab === 'settings' && (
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
                            <option value="'Helvetica Neue', Arial, sans-serif">Helvetica / Arial (Modern Clean)</option>
                            <option value="'Inter', sans-serif">Inter (Executive Sans)</option>
                            <option value="'Courier New', monospace">Courier (Monospace)</option>
                          </Select>
                        </FormControl>

                        <SimpleGrid columns={2} spacing={2}>
                          <FormControl>
                            <FormLabel fontSize="10px" color="gray.600" mb={0.5}>Margin Top (mm)</FormLabel>
                            <Input
                              type="number"
                              size="xs"
                              value={template.margin_top !== undefined ? template.margin_top : 12}
                              onChange={(e) => updateField('margin_top', Number(e.target.value))}
                            />
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="10px" color="gray.600" mb={0.5}>Margin Bottom (mm)</FormLabel>
                            <Input
                              type="number"
                              size="xs"
                              value={template.margin_bottom !== undefined ? template.margin_bottom : 12}
                              onChange={(e) => updateField('margin_bottom', Number(e.target.value))}
                            />
                          </FormControl>
                        </SimpleGrid>
                      </VStack>
                    )}

                    {/* Tab 2: Watermark (Image or Text) */}
                    {activeTab === 'watermark' && (
                      <VStack spacing={3} align="stretch">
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
                                  <Radio size="sm" value="text">Text Watermark</Radio>
                                  <Radio size="sm" value="image">Image Watermark</Radio>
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
                              <FormControl>
                                <FormLabel fontSize="11px" color="gray.600" mb={1}>Watermark Text</FormLabel>
                                <Input
                                  size="sm"
                                  value={template.watermark_text || ''}
                                  onChange={(e) => updateField('watermark_text', e.target.value)}
                                  placeholder="HOSPITAL RECORD"
                                />
                              </FormControl>
                            )}

                            <FormControl>
                              <FormLabel fontSize="11px" color="gray.600" mb={0.5}>
                                Opacity: {Math.round((template.watermark_opacity !== undefined ? template.watermark_opacity : 0.08) * 100)}%
                              </FormLabel>
                              <Slider
                                min={0.02}
                                max={0.30}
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

                    {/* Tab 3: Header & Footer Details */}
                    {activeTab === 'header_footer' && (
                      <VStack spacing={2.5} align="stretch" maxH="380px" overflowY="auto" pr={1}>
                        <FormControl display="flex" justifyContent="space-between" alignItems="center">
                          <FormLabel fontSize="11.5px" mb={0} fontWeight="600">Show Header Letterhead</FormLabel>
                          <Switch
                            size="sm"
                            isChecked={template.header_enabled !== false}
                            onChange={(e) => updateField('header_enabled', e.target.checked)}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="10.5px" color="gray.600" mb={0.5}>Hospital Name</FormLabel>
                          <Input
                            size="xs"
                            value={template.hospital_name || ''}
                            onChange={(e) => updateField('hospital_name', e.target.value)}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="10.5px" color="gray.600" mb={0.5}>Tagline</FormLabel>
                          <Input
                            size="xs"
                            value={template.hospital_tagline || ''}
                            onChange={(e) => updateField('hospital_tagline', e.target.value)}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="10.5px" color="gray.600" mb={0.5}>Address</FormLabel>
                          <Textarea
                            size="xs"
                            rows={2}
                            value={template.hospital_address || ''}
                            onChange={(e) => updateField('hospital_address', e.target.value)}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="10.5px" color="gray.600" mb={0.5}>Contact / Email</FormLabel>
                          <Input
                            size="xs"
                            value={template.hospital_contact || ''}
                            onChange={(e) => updateField('hospital_contact', e.target.value)}
                          />
                        </FormControl>

                        <Divider />

                        <FormControl>
                          <FormLabel fontSize="10.5px" color="gray.600" mb={0.5}>Footer Note</FormLabel>
                          <Input
                            size="xs"
                            value={template.footer_text || ''}
                            onChange={(e) => updateField('footer_text', e.target.value)}
                          />
                        </FormControl>

                        <FormControl>
                          <FormLabel fontSize="10.5px" color="gray.600" mb={0.5}>Terms & Conditions</FormLabel>
                          <Textarea
                            size="xs"
                            rows={2}
                            value={template.terms_and_conditions || ''}
                            onChange={(e) => updateField('terms_and_conditions', e.target.value)}
                          />
                        </FormControl>
                      </VStack>
                    )}

                    <Box p={2.5} bg="blue.50" borderRadius="md" fontSize="11px" color="blue.800">
                      ℹ️ <strong>Note:</strong> Inside clinical data (test results, medicines, vitals, invoice lines) is 100% dynamic from patient records. Use this studio to customize your Letterhead Header, Multiple Logos, Watermarks, Page Sizes, and Footer.
                    </Box>
                  </VStack>
                )}
              </CardBody>
            </Card>
          </Box>

          {/* Right Canvas: Canva-Style Visual Drag-and-Drop Editor & Live Preview */}
          <Box flex="1" minW="0">
            <Card variant="outline" bg="white" borderRadius="xl" boxShadow="sm" overflow="hidden">
              {/* Canvas Header bar */}
              <Flex justify="space-between" align="center" px={4} py={2.5} bg="gray.50" borderBottom="1px solid" borderColor="gray.200">
                <Flex align="center" gap={2}>
                  <Badge colorScheme="blue" fontSize="10px">
                    CANVA PRINT STUDIO
                  </Badge>
                  <Text fontSize="11px" color="gray.500">
                    Drag and place logos, accreditation badges, watermark, and stamps freely
                  </Text>
                </Flex>
                {selectedElementId && (
                  <Badge colorScheme="purple" fontSize="10px">
                    Selected: {selectedElement?.type} (Drag with mouse to reposition)
                  </Badge>
                )}
              </Flex>

              {/* Scrollable Zoom Area */}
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
                    documentType={activeDocType}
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

export default DocumentTemplateStudio;
