import { code128Svg } from '../../utils/code128';
import React, { useState, useEffect, useRef } from 'react';
import {
  Box, Container, Heading, Text, Card, CardBody, CardFooter, Button, Flex,
  Spinner, Alert, AlertIcon, AlertTitle, AlertDescription, Table, Thead, Tbody,
  Tr, Th, Td, Divider, useToast, Modal, ModalOverlay, ModalContent, ModalHeader,
  ModalFooter, ModalBody, ModalCloseButton, useDisclosure, Grid, GridItem,
  Icon, Stack, HStack, VStack, SimpleGrid, Input, InputGroup, InputLeftElement,
  Select, NumberInput, NumberInputField, NumberInputStepper, NumberIncrementStepper,
  NumberDecrementStepper, FormControl, FormLabel, Image, Tooltip, IconButton,
  Checkbox, AlertDialog, AlertDialogBody, AlertDialogFooter, AlertDialogHeader,
  AlertDialogContent, AlertDialogOverlay
} from '@chakra-ui/react';
import {
  FaPlus, FaSearch, FaEye, FaCheck, FaTimes, FaPrint, FaDownload,
  FaQrcode, FaTag, FaBoxes, FaTrash
} from 'react-icons/fa';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

const BaseUrl = import.meta.env.VITE_API_URL;

const LabLabelManagement = () => {
  const [labels, setLabels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterUsed, setFilterUsed] = useState('');
  const [selectedLabel, setSelectedLabel] = useState(null);
  const [containerTypes, setContainerTypes] = useState([]);
  const [generatedLabels, setGeneratedLabels] = useState([]);
  const [labelWidth, setLabelWidth] = useState(280);
  const [labelHeight, setLabelHeight] = useState(160);
  const [showFullId, setShowFullId] = useState(true);
  const [showHospitalName, setShowHospitalName] = useState(true);
  const [showDateTime, setShowDateTime] = useState(true);
  const [printLabels, setPrintLabels] = useState([]);
  const [printDialogOpen, setPrintDialogOpen] = useState(false);
  const [printWidth, setPrintWidth] = useState(280);
  const [printHeight, setPrintHeight] = useState(160);
  const [printShowFullId, setPrintShowFullId] = useState(true);
  const [printShowHospitalName, setPrintShowHospitalName] = useState(true);
  const [printShowDateTime, setPrintShowDateTime] = useState(true);
  const [deleteLabelId, setDeleteLabelId] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const cancelRef = useRef();
  
  const { isOpen: isDetailsOpen, onOpen: onDetailsOpen, onClose: onDetailsClose } = useDisclosure();
  const { isOpen: isGenerateOpen, onOpen: onGenerateOpen, onClose: onGenerateClose } = useDisclosure();
  const { isOpen: isBulkViewOpen, onOpen: onBulkViewOpen, onClose: onBulkViewClose } = useDisclosure();
  
  const toast = useToast();
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const [hospitalInfo, setHospitalInfo] = useState(null);
  
  const [generateForm, setGenerateForm] = useState({
    container_type: '',
    quantity: 1
  });

  const commonContainerTypes = [
    'Blood Collection Tube - EDTA', 'Blood Collection Tube - Serum', 'Blood Collection Tube - Heparin',
    'Urine Container', 'Stool Container', 'Sputum Container', 'Culture Swab', 'CSF Container',
    'Pleural Fluid Container', 'Peritoneal Fluid Container', 'Synovial Fluid Container',
    'Tissue Container - Formalin', 'Tissue Container - Saline', 'Microbiology Transport Medium',
    'PCR Tube', 'Centrifuge Tube - 15ml', 'Centrifuge Tube - 50ml', 'Cryovial - 2ml', 'Cryovial - 5ml',
    'Microscope Slide Box', 'Coverslip Box'
  ];

  useEffect(() => {
    if (hospitalId) {
      fetchLabels();
      fetchHospitalInfo();
    }
  }, [hospitalId]);

  useEffect(() => {
    fetchLabels();
  }, [searchQuery, filterType, filterUsed]);

  const fetchHospitalInfo = async () => {
    try {
      const response = await axios.get(`${BaseUrl}/hospital-info/${hospitalId}`);
      if (response.data.success) {
        setHospitalInfo(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching hospital info:', error);
    }
  };

  const fetchLabels = async () => {
    try {
      setLoading(true);
      let url = `${BaseUrl}/lab-labels?hospital_id=${hospitalId}`;
      if (filterType) url += `&container_type=${encodeURIComponent(filterType)}`;
      if (filterUsed !== '') url += `&is_used=${filterUsed}`;
      if (searchQuery) url += `&container_type=${encodeURIComponent(searchQuery)}`;
      
      const response = await axios.get(url);
      if (response.data.success) {
        setLabels(response.data.data || []);
        const types = [...new Set(response.data.data.map(label => label.container_type))];
        setContainerTypes(types);
      }
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to fetch labels', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateLabels = async () => {
    if (!generateForm.container_type) {
      toast({ title: 'Error', description: 'Please select a container type', status: 'error', duration: 3000, isClosable: true });
      return;
    }
    if (generateForm.quantity < 1 || generateForm.quantity > 100) {
      toast({ title: 'Error', description: 'Quantity must be between 1 and 100', status: 'error', duration: 3000, isClosable: true });
      return;
    }

    setLoading(true);
    const generated = [];
    try {
      for (let i = 0; i < generateForm.quantity; i++) {
        const response = await axios.post(`${BaseUrl}/lab-labels`, {
          hospital_id: hospitalId,
          container_type: generateForm.container_type,
          created_by: user?.employee_id || user?.id
        });
        if (response.data.success) generated.push(response.data.data);
      }
      setGeneratedLabels(generated);
      setLabels(prev => [...generated, ...prev]);
      toast({ title: 'Success', description: `${generated.length} label(s) generated successfully`, status: 'success', duration: 3000, isClosable: true });
      onGenerateClose();
      setGenerateForm({ container_type: '', quantity: 1 });
      if (generated.length > 0) {
        setSelectedLabel(generated[0]);
        onBulkViewOpen();
      }
      fetchLabels();
    } catch (err) {
      toast({ title: 'Error', description: err.response?.data?.message || 'Failed to generate labels', status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  const handleViewLabel = (label) => {
    setSelectedLabel(label);
    onDetailsOpen();
  };

  const handleMarkUsed = async (labelId) => {
    try {
      const response = await axios.put(`${BaseUrl}/lab-labels/${labelId}/mark-used`, { hospital_id: hospitalId });
      if (response.data.success) {
        toast({ title: 'Success', description: 'Label marked as used', status: 'success', duration: 3000, isClosable: true });
        fetchLabels();
        if (selectedLabel?.label_id === labelId) setSelectedLabel(response.data.data);
      }
    } catch (err) {
      toast({ title: 'Error', description: err.response?.data?.message || 'Failed to mark label as used', status: 'error', duration: 3000, isClosable: true });
    }
  };

  const handleDeleteLabel = async () => {
    if (!deleteLabelId) return;
    try {
      const response = await axios.delete(`${BaseUrl}/lab-labels/${deleteLabelId}?hospital_id=${hospitalId}`);
      if (response.data.success) {
        toast({ title: 'Success', description: 'Label deleted successfully', status: 'success', duration: 3000, isClosable: true });
        fetchLabels();
        setDeleteDialogOpen(false);
        setDeleteLabelId(null);
        if (selectedLabel?.label_id === deleteLabelId) onDetailsClose();
      }
    } catch (err) {
      toast({ title: 'Error', description: err.response?.data?.message || 'Failed to delete label', status: 'error', duration: 3000, isClosable: true });
    }
  };

  const openPrintDialog = (labelsToPrint) => {
    setPrintWidth(labelWidth);
    setPrintHeight(labelHeight);
    setPrintShowFullId(showFullId);
    setPrintShowHospitalName(showHospitalName);
    setPrintShowDateTime(showDateTime);
    setPrintLabels(labelsToPrint);
    setPrintDialogOpen(true);
  };

  const performPrint = () => {
    if (printLabels.length === 0) {
      toast({ title: 'No Labels', description: 'No labels to print', status: 'warning', duration: 3000, isClosable: true });
      return;
    }
    setPrintDialogOpen(false);
    setTimeout(() => {
      const printWindow = window.open('', '_blank');
      const qrSize = Math.min(printWidth * 0.35, 120);
      const padding = Math.min(printWidth * 0.06, 20);
      const fontSize = Math.min(printWidth * 0.055, 16);
      const titleSize = Math.min(printWidth * 0.065, 18);

      let htmlContent = `
        <html>
          <head>
            <title>Lab Labels</title>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; background: white; margin: 0; }
              .labels-grid { display: flex; flex-wrap: wrap; gap: 20px; max-width: 1200px; margin: 0 auto; justify-content: flex-start; }
              .label-container { width: ${printWidth}px; height: ${printHeight}px; padding: ${padding}px; border: 2px solid #2d3748; border-radius: 12px; background: white; display: flex; flex-direction: row; flex-wrap: wrap; align-content: center; align-items: center; justify-content: center; gap: 4px 15px; overflow: hidden; page-break-inside: avoid; box-sizing: border-box; }
              .barcode { flex: 0 0 100%; } .barcode svg { width: 100%; height: ${Math.max(22, printHeight * 0.22)}px; display: block; }
              .qr-code { flex: 0 0 auto; text-align: center; }
              .qr-code img { width: ${qrSize}px; height: ${qrSize}px; display: block; }
              .content { flex: 1; text-align: left; min-width: 0; overflow: hidden; display: flex; flex-direction: column; justify-content: center; gap: 2px; }
              .hospital-name { font-size: ${titleSize}px; font-weight: bold; color: #2b6cb0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
              .container-type { font-size: ${fontSize}px; font-weight: 600; color: #2d3748; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.2; }
              .label-id { font-size: ${fontSize * 0.75}px; color: #4a5568; font-family: monospace; word-break: break-all; line-height: 1.2; }
              .date-time { font-size: ${fontSize * 0.6}px; color: #a0aec0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
              .print-header { text-align: center; margin-bottom: 20px; }
              .print-header h2 { color: #2b6cb0; margin-bottom: 5px; }
              .print-header p { color: #556072; }
              @media print { body { padding: 10px; } .no-print { display: none; } }
            </style>
          </head>
          <body>
            <div class="print-header">
              <h2>${hospitalInfo?.hospital_name || 'Hospital'} - Lab Labels</h2>
              <p>Total: ${printLabels.length} labels | ${new Date().toLocaleString()}</p>
            </div>
            <div class="labels-grid">
      `;

      printLabels.forEach(label => {
        const displayId = label.label_id; // staff match this against the tube, so never shorten it
        htmlContent += `
          <div class="label-container">
            <div class="qr-code"><img src="${label.qr_code_url}" alt="QR Code"/></div>
            <div class="content">
              ${printShowHospitalName && hospitalInfo?.hospital_name ? `<div class="hospital-name">${hospitalInfo.hospital_name}</div>` : ''}
              <div class="container-type">${label.container_type}</div>
              <div class="label-id">ID: ${displayId}</div>
              ${printShowDateTime ? `<div class="date-time">${new Date(label.created_at).toLocaleString()}</div>` : ''}
            </div>
            <div class="barcode">${code128Svg(label.label_id)}</div>
          </div>
        `;
      });

      htmlContent += `</div><script>window.onload = function() { window.print(); window.close(); }<\/script></body></html>`;
      printWindow.document.write(htmlContent);
      printWindow.document.close();
    }, 300);
  };

  const handlePrintLabel = (label) => openPrintDialog([label]);

  const handlePrintAllLabels = () => {
    const labelsToPrint = generatedLabels.length > 0 ? generatedLabels : labels.filter(l => !l.is_used);
    if (labelsToPrint.length === 0) {
      toast({ title: 'No Labels', description: 'No labels to print', status: 'warning', duration: 3000, isClosable: true });
      return;
    }
    openPrintDialog(labelsToPrint);
  };

  const handleDownloadLabel = (label) => {
    const element = document.getElementById(`label-${label.label_id}`);
    if (element) {
      html2canvas(element, { scale: 2, backgroundColor: '#ffffff', logging: false }).then(canvas => {
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'a4');
        const imgWidth = 210;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
        pdf.save(`label-${label.label_id.substring(0, 8)}.pdf`);
      }).catch(err => {
        toast({ title: 'Error', description: 'Failed to download label', status: 'error', duration: 3000, isClosable: true });
      });
    }
  };

  const renderLabelContent = (label) => {
    const qrSize = Math.min(labelWidth * 0.35, 120);
    const padding = Math.min(labelWidth * 0.06, 20);
    const fontSize = Math.min(labelWidth * 0.055, 16);
    const titleSize = Math.min(labelWidth * 0.065, 18);
    const displayId = showFullId ? label.label_id : label.label_id.substring(0, 8);

    return (
      <Box
        id={`label-${label.label_id}`}
        p={`${padding}px`}
        bg="white"
        borderRadius="8px"
        border="1px solid #EFEFEF"
        width={`${labelWidth}px`}
        height={`${labelHeight}px`}
        display="flex"
        flexDirection="row"
        alignItems="center"
        justifyContent="center"
        gap="15px"
        position="relative"
        overflow="hidden"
      >
        <Box flex="0 0 auto" textAlign="center">
          <Image src={label.qr_code_url} alt="QR Code" width={`${qrSize}px`} height={`${qrSize}px`} objectFit="contain" />
        </Box>
        <Box flex="1" textAlign="left" minW="0" overflow="hidden" display="flex" flexDirection="column" justifyContent="center" gap="2px">
          {showHospitalName && hospitalInfo?.hospital_name && (
            <Text fontSize={`${titleSize}px`} fontWeight="700" color="#111111" noOfLines={1}>{hospitalInfo.hospital_name}</Text>
          )}
          <Text fontSize={`${fontSize}px`} fontWeight="600" color="#161616" noOfLines={2} lineHeight="1.2">{label.container_type}</Text>
          <Text fontSize={`${fontSize * 0.75}px`} color="#5f6b7a" fontFamily="monospace" wordBreak="break-all" lineHeight="1.2">ID: {displayId}</Text>
          {showDateTime && <Text fontSize={`${fontSize * 0.6}px`} color="#b0b8c4" noOfLines={1}>{new Date(label.created_at).toLocaleString()}</Text>}
        </Box>
      </Box>
    );
  };

  const formatDate = (dateString) => new Date(dateString).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  const getUniqueContainerTypes = () => Array.from(new Set(labels.map(label => label.container_type)));

  const stats = {
    total: labels.length,
    used: labels.filter(l => l.is_used).length,
    unused: labels.filter(l => !l.is_used).length,
    types: getUniqueContainerTypes().length
  };

  const handleWidthChange = (value) => { const n = parseInt(value); if (!isNaN(n) && n > 0) setLabelWidth(n); };
  const handleHeightChange = (value) => { const n = parseInt(value); if (!isNaN(n) && n > 0) setLabelHeight(n); };
  const handlePrintWidthChange = (value) => { const n = parseInt(value); if (!isNaN(n) && n > 0) setPrintWidth(n); };
  const handlePrintHeightChange = (value) => { const n = parseInt(value); if (!isNaN(n) && n > 0) setPrintHeight(n); };

  if (!hospitalId) {
    return (
      <Container maxW="container.xl" py="24px">
        <Alert status="warning" borderRadius="8px" bg="#fffbeb" border="1px solid #fef3c7">
          <AlertIcon color="#92400E" />
          <Box>
            <AlertTitle fontSize="13px" color="#5f6b7a">No Hospital Selected</AlertTitle>
            <AlertDescription fontSize="12px" color="#6B6B75">Please select a hospital to manage lab labels.</AlertDescription>
          </Box>
        </Alert>
      </Container>
    );
  }

  return (
    <Box bg="#F1F1F1" minH="100vh">
      <Container maxW="container.xl" px="24px" py="24px">
        {/* Header Section */}
        <Flex justify="space-between" align="center" mb="20px" pb="16px" borderBottom="1px solid #EFEFEF">
          <Box>
            <Flex align="center" gap="10px" mb="4px">
              <Box bg="#F0EEFE" p="8px" borderRadius="6px"><FaQrcode size={16} color="#111111" /></Box>
              <Heading fontSize="18px" fontWeight="600" color="#161616">Lab Label Management</Heading>
            </Flex>
            <Text fontSize="12px" color="#6B6B75">Generate and manage laboratory specimen labels</Text>
          </Box>
          <HStack spacing="8px">
            {labels.length > 0 && (
              <Button
                variant="outline"
                size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500"
                borderColor="#166534" color="#166534" _hover={{ bg: "#EAF9E7" }}
                leftIcon={<FaPrint size={12} />}
                onClick={handlePrintAllLabels}
              >
                Print All Unused
              </Button>
            )}
            <Button
              bg="#111111" color="white" size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500"
              _hover={{ bg: "#262629" }}
              leftIcon={<FaPlus size={12} />}
              onClick={onGenerateOpen}
            >
              Generate Labels
            </Button>
          </HStack>
        </Flex>

        {/* Statistics Cards */}
        <SimpleGrid columns={{ base: 1, md: 4 }} spacing="12px" mb="16px">
          <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #111111" borderRadius="8px" p="14px">
            <Text fontSize="10px" color="#6B6B75" textTransform="uppercase" fontWeight="600">Total Labels</Text>
            <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{stats.total}</Text>
            <Text fontSize="11px" color="#b0b8c4" mt="2px">All generated labels</Text>
          </Box>
          <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #166534" borderRadius="8px" p="14px">
            <Text fontSize="10px" color="#6B6B75" textTransform="uppercase" fontWeight="600">Available</Text>
            <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{stats.unused}</Text>
            <Text fontSize="11px" color="#b0b8c4" mt="2px">Unused labels</Text>
          </Box>
          <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #C2410C" borderRadius="8px" p="14px">
            <Text fontSize="10px" color="#6B6B75" textTransform="uppercase" fontWeight="600">Used</Text>
            <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{stats.used}</Text>
            <Text fontSize="11px" color="#b0b8c4" mt="2px">Labels in use</Text>
          </Box>
          <Box bg="white" border="1px solid #EFEFEF" borderTop="3px solid #4A3FD1" borderRadius="8px" p="14px">
            <Text fontSize="10px" color="#6B6B75" textTransform="uppercase" fontWeight="600">Container Types</Text>
            <Text fontSize="18px" fontWeight="700" color="#161616" mt="4px">{stats.types}</Text>
            <Text fontSize="11px" color="#b0b8c4" mt="2px">Unique types</Text>
          </Box>
        </SimpleGrid>

        {/* Search and Filter */}
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="16px" mb="16px">
          <Grid templateColumns={{ base: '1fr', md: '1fr 1fr 1fr auto' }} gap="12px">
            <GridItem>
              <InputGroup size="sm">
                <InputLeftElement pointerEvents="none"><FaSearch color="#b0b8c4" /></InputLeftElement>
                <Input
                  placeholder="Search by container type..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  borderRadius="6px"
                  borderColor="#EFEFEF"
                  fontSize="12px"
                  color="#161616"
                  _placeholder={{ color: "#b0b8c4" }}
                  _hover={{ borderColor: "#d0d5dd" }}
                  _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
                />
              </InputGroup>
            </GridItem>
            <GridItem>
              <Select
                placeholder="Filter by type"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                size="sm"
                borderRadius="6px"
                borderColor="#EFEFEF"
                fontSize="12px"
                color="#161616"
                _hover={{ borderColor: "#d0d5dd" }}
                _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
              >
                {containerTypes.map(type => <option key={type} value={type}>{type}</option>)}
              </Select>
            </GridItem>
            <GridItem>
              <Select
                placeholder="Filter by status"
                value={filterUsed}
                onChange={(e) => setFilterUsed(e.target.value)}
                size="sm"
                borderRadius="6px"
                borderColor="#EFEFEF"
                fontSize="12px"
                color="#161616"
                _hover={{ borderColor: "#d0d5dd" }}
                _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
              >
                <option value="false">Unused</option>
                <option value="true">Used</option>
              </Select>
            </GridItem>
            <GridItem>
              <Button
                size="sm" h="32px" px="12px" variant="outline" borderColor="#EFEFEF" color="#5f6b7a"
                borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#F1F1F1" }}
                onClick={() => { setSearchQuery(''); setFilterType(''); setFilterUsed(''); }} w="full"
              >
                Clear Filters
              </Button>
            </GridItem>
          </Grid>
        </Box>

        {/* Labels Table */}
        {loading ? (
          <Flex justify="center" align="center" py="80px">
            <VStack spacing={3}>
              <Box w="24px" h="24px" border="2.5px solid #EFEFEF" borderTopColor="#111111" borderRadius="50%" animation="spin 0.6s linear infinite" sx={{ "@keyframes spin": { to: { transform: "rotate(360deg)" } } }} />
              <Text fontSize="12px" color="#6B6B75">Loading labels…</Text>
            </VStack>
          </Flex>
        ) : (
          <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
            <Box overflowX="auto">
              <Table variant="simple" size="sm">
                <Thead bg="#fafbfc">
                  <Tr>
                    <Th fontSize="10px" fontWeight="600" color="#6B6B75" textTransform="uppercase" borderBottom="1px solid #EFEFEF">#</Th>
                    <Th fontSize="10px" fontWeight="600" color="#6B6B75" textTransform="uppercase" borderBottom="1px solid #EFEFEF">Label ID</Th>
                    <Th fontSize="10px" fontWeight="600" color="#6B6B75" textTransform="uppercase" borderBottom="1px solid #EFEFEF">Container Type</Th>
                    <Th fontSize="10px" fontWeight="600" color="#6B6B75" textTransform="uppercase" borderBottom="1px solid #EFEFEF">Status</Th>
                    <Th fontSize="10px" fontWeight="600" color="#6B6B75" textTransform="uppercase" borderBottom="1px solid #EFEFEF">Created By</Th>
                    <Th fontSize="10px" fontWeight="600" color="#6B6B75" textTransform="uppercase" borderBottom="1px solid #EFEFEF">Created At</Th>
                    <Th fontSize="10px" fontWeight="600" color="#6B6B75" textTransform="uppercase" borderBottom="1px solid #EFEFEF" textAlign="center">Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {labels.length === 0 ? (
                    <Tr>
                      <Td colSpan={7} textAlign="center" py="40px">
                        <VStack spacing="8px">
                          <FaQrcode size={24} color="#b0b8c4" />
                          <Text fontSize="13px" fontWeight="500" color="#5f6b7a">No labels found</Text>
                          <Button size="sm" variant="link" color="#111111" fontSize="12px" onClick={onGenerateOpen}>Generate your first label</Button>
                        </VStack>
                      </Td>
                    </Tr>
                  ) : (
                    labels.map((label, index) => (
                      <Tr key={label.label_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                        <Td fontSize="12px" color="#6B6B75">{index + 1}</Td>
                        <Td fontSize="12px" color="#161616" fontFamily="monospace" wordBreak="break-all">
                          {showFullId ? label.label_id : label.label_id.substring(0, 8) + '...'}
                        </Td>
                        <Td>
                          <Flex align="center" gap="8px">
                            <FaTag size={10} color="#111111" />
                            <Text fontSize="12px" color="#161616" fontWeight="500">{label.container_type}</Text>
                          </Flex>
                        </Td>
                        <Td>
                          <Flex bg={label.is_used ? "#f0fdf4" : "#F0EEFE"} borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center">
                            <Text fontSize="11px" fontWeight="500" color={label.is_used ? "#166534" : "#111111"}>
                              {label.is_used ? 'Used' : 'Available'}
                            </Text>
                          </Flex>
                        </Td>
                        <Td fontSize="12px" color="#5f6b7a">{label.created_by_name || 'N/A'}</Td>
                        <Td fontSize="12px" color="#5f6b7a">{formatDate(label.created_at)}</Td>
                        <Td>
                          <HStack spacing="2px" justify="center">
                            <Tooltip label="View Details" placement="top">
                              <IconButton icon={<FaEye size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#6B6B75" borderRadius="6px" _hover={{ bg: "#F0EEFE", color: "#111111" }} onClick={() => handleViewLabel(label)} aria-label="View" />
                            </Tooltip>
                            <Tooltip label="Print Label" placement="top">
                              <IconButton icon={<FaPrint size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#6B6B75" borderRadius="6px" _hover={{ bg: "#EAF9E7", color: "#166534" }} onClick={() => handlePrintLabel(label)} aria-label="Print" />
                            </Tooltip>
                            {!label.is_used && (
                              <Tooltip label="Mark as Used" placement="top">
                                <IconButton icon={<FaCheck size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#6B6B75" borderRadius="6px" _hover={{ bg: "#fff7ed", color: "#C2410C" }} onClick={() => handleMarkUsed(label.label_id)} aria-label="Mark Used" />
                              </Tooltip>
                            )}
                            <Tooltip label="Delete Label" placement="top">
                              <IconButton icon={<FaTrash size={11} />} size="sm" w="28px" h="28px" minW="28px" variant="ghost" color="#6B6B75" borderRadius="6px" _hover={{ bg: "#fef2f2", color: "#B91C1C" }} onClick={() => { setDeleteLabelId(label.label_id); setDeleteDialogOpen(true); }} aria-label="Delete" />
                            </Tooltip>
                          </HStack>
                        </Td>
                      </Tr>
                    ))
                  )}
                </Tbody>
              </Table>
            </Box>
            <Box bg="#fafbfc" borderTop="1px solid #EFEFEF" px="16px" py="10px">
              <Text fontSize="11px" color="#6B6B75" fontWeight="500">Total {labels.length} label(s)</Text>
            </Box>
          </Box>
        )}

        {/* Generate Labels Modal */}
        <Modal isOpen={isGenerateOpen} onClose={onGenerateClose} size="lg">
          <ModalOverlay bg="rgba(0,0,0,0.1)" />
          <ModalContent borderRadius="8px" border="1px solid #EFEFEF" overflow="hidden">
            <ModalHeader bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px">
              <Flex align="center" gap="8px">
                <FaPlus size={16} color="#111111" />
                <Text fontSize="14px" fontWeight="600" color="#161616">Generate Lab Labels</Text>
              </Flex>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody p="24px" bg="#F1F1F1">
              <VStack spacing="20px">
                <Alert status="info" borderRadius="6px" bg="#F0EEFE" border="1px solid #bfdbfe">
                  <AlertIcon color="#111111" />
                  <Box>
                    <AlertTitle fontSize="12px" color="#161616">Generate Multiple Labels</AlertTitle>
                    <AlertDescription fontSize="11.5px" color="#5f6b7a">
                      Labels will be generated with format: <strong>{'{Container Prefix}{6-digit sequence}'}</strong>
                    </AlertDescription>
                  </Box>
                </Alert>

                <FormControl isRequired>
                  <FormLabel fontSize="11px" fontWeight="600" color="#6B6B75" textTransform="uppercase" mb="8px">Container Type</FormLabel>
                  <Select
                    placeholder="Select container type"
                    value={generateForm.container_type}
                    onChange={(e) => setGenerateForm({ ...generateForm, container_type: e.target.value })}
                    size="sm"
                    bg="white"
                    borderColor="#EFEFEF"
                    borderRadius="6px"
                    fontSize="12px"
                    color="#161616"
                    _hover={{ borderColor: "#d0d5dd" }}
                    _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }}
                  >
                    {commonContainerTypes.map(type => <option key={type} value={type}>{type}</option>)}
                  </Select>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontSize="11px" fontWeight="600" color="#6B6B75" textTransform="uppercase" mb="8px">Number of Labels</FormLabel>
                  <NumberInput
                    min={1} max={100}
                    value={generateForm.quantity}
                    onChange={(value) => setGenerateForm({ ...generateForm, quantity: parseInt(value) || 1 })}
                    size="sm"
                  >
                    <NumberInputField bg="white" borderColor="#EFEFEF" borderRadius="6px" fontSize="12px" color="#161616" _hover={{ borderColor: "#d0d5dd" }} _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }} />
                    <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                  </NumberInput>
                  <Text fontSize="11px" color="#b0b8c4" mt="6px">Maximum 100 labels per batch</Text>
                </FormControl>

                <Box w="full" p="14px" bg="white" borderRadius="6px" border="1px solid #EFEFEF">
                  <Text fontSize="11px" color="#6B6B75" textTransform="uppercase" fontWeight="600" mb="8px">Summary</Text>
                  <SimpleGrid columns={2} spacing="12px">
                    <Box><Text fontSize="11px" color="#b0b8c4">Container Type</Text><Text fontSize="12px" color="#161616" fontWeight="500">{generateForm.container_type || 'Not selected'}</Text></Box>
                    <Box><Text fontSize="11px" color="#b0b8c4">Quantity</Text><Text fontSize="12px" color="#161616" fontWeight="500">{generateForm.quantity || 0}</Text></Box>
                  </SimpleGrid>
                </Box>
              </VStack>
            </ModalBody>
            <ModalFooter bg="white" borderTop="1px solid #EFEFEF">
              <Button variant="ghost" mr="8px" onClick={onGenerateClose} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>Cancel</Button>
              <Button bg="#111111" color="white" onClick={handleGenerateLabels} isLoading={loading} loadingText="Generating..." size="sm" h="32px" px="16px" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#262629" }} leftIcon={<FaPlus size={12} />}>Generate Labels</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* View Label Details Modal */}
        <Modal isOpen={isDetailsOpen} onClose={onDetailsClose} size="lg">
          <ModalOverlay bg="rgba(0,0,0,0.1)" />
          <ModalContent borderRadius="8px" border="1px solid #EFEFEF" overflow="hidden">
            <ModalHeader bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px">
              <Flex align="center" gap="8px">
                <FaQrcode size={16} color="#111111" />
                <Text fontSize="14px" fontWeight="600" color="#161616">Label Details</Text>
              </Flex>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody p="24px" bg="#F1F1F1">
              {selectedLabel && (
                <VStack spacing="20px">
                  {renderLabelContent(selectedLabel)}

                  <SimpleGrid columns={2} spacing="16px" w="full">
                    <Box><Text fontSize="10px" color="#6B6B75" textTransform="uppercase" fontWeight="600" mb="4px">Label ID</Text><Text fontSize="12px" color="#161616" fontFamily="monospace" wordBreak="break-all">{selectedLabel.label_id}</Text></Box>
                    <Box><Text fontSize="10px" color="#6B6B75" textTransform="uppercase" fontWeight="600" mb="4px">Container Type</Text><Text fontSize="12px" color="#161616">{selectedLabel.container_type}</Text></Box>
                    <Box><Text fontSize="10px" color="#6B6B75" textTransform="uppercase" fontWeight="600" mb="4px">Status</Text><Flex bg={selectedLabel.is_used ? "#f0fdf4" : "#F0EEFE"} borderRadius="4px" px="6px" py="2px" display="inline-flex"><Text fontSize="11px" fontWeight="500" color={selectedLabel.is_used ? "#166534" : "#111111"}>{selectedLabel.is_used ? 'Used' : 'Available'}</Text></Flex></Box>
                    <Box><Text fontSize="10px" color="#6B6B75" textTransform="uppercase" fontWeight="600" mb="4px">Created By</Text><Text fontSize="12px" color="#161616">{selectedLabel.created_by_name || 'N/A'}</Text></Box>
                    <Box gridColumn="span 2"><Text fontSize="10px" color="#6B6B75" textTransform="uppercase" fontWeight="600" mb="4px">Created At</Text><Text fontSize="12px" color="#161616">{new Date(selectedLabel.created_at).toLocaleString()}</Text></Box>
                  </SimpleGrid>

                  <HStack spacing="8px" w="full">
                    <Button leftIcon={<FaPrint size={12} />} variant="outline" borderColor="#166534" color="#166534" _hover={{ bg: "#EAF9E7" }} onClick={() => handlePrintLabel(selectedLabel)} flex={1} size="sm" h="32px" borderRadius="6px" fontSize="12px" fontWeight="500">Print</Button>
                    <Button leftIcon={<FaDownload size={12} />} variant="outline" borderColor="#111111" color="#111111" _hover={{ bg: "#F0EEFE" }} onClick={() => handleDownloadLabel(selectedLabel)} flex={1} size="sm" h="32px" borderRadius="6px" fontSize="12px" fontWeight="500">Download PDF</Button>
                  </HStack>

                  {!selectedLabel.is_used && (
                    <HStack spacing="8px" w="full">
                      <Button leftIcon={<FaCheck size={12} />} variant="outline" borderColor="#C2410C" color="#C2410C" _hover={{ bg: "#fff7ed" }} onClick={() => { handleMarkUsed(selectedLabel.label_id); onDetailsClose(); }} flex={1} size="sm" h="32px" borderRadius="6px" fontSize="12px" fontWeight="500">Mark as Used</Button>
                      <Button leftIcon={<FaTrash size={12} />} variant="outline" borderColor="#B91C1C" color="#B91C1C" _hover={{ bg: "#fef2f2" }} onClick={() => { setDeleteLabelId(selectedLabel.label_id); setDeleteDialogOpen(true); onDetailsClose(); }} flex={1} size="sm" h="32px" borderRadius="6px" fontSize="12px" fontWeight="500">Delete Label</Button>
                    </HStack>
                  )}
                </VStack>
              )}
            </ModalBody>
            <ModalFooter bg="white" borderTop="1px solid #EFEFEF">
              <Button variant="ghost" onClick={onDetailsClose} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>Close</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Bulk Generated Labels View */}
        <Modal isOpen={isBulkViewOpen} onClose={onBulkViewClose} size="6xl">
          <ModalOverlay bg="rgba(0,0,0,0.1)" />
          <ModalContent borderRadius="8px" border="1px solid #EFEFEF" overflow="hidden">
            <ModalHeader bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px">
              <Flex align="center" justify="space-between">
                <Flex align="center" gap="8px">
                  <FaCheck size={16} color="#166534" />
                  <Box>
                    <Text fontSize="14px" fontWeight="600" color="#161616">Labels Generated Successfully</Text>
                    <Text fontSize="12px" color="#6B6B75">{generatedLabels.length} labels created</Text>
                  </Box>
                </Flex>
                <Button leftIcon={<FaPrint size={12} />} variant="outline" borderColor="#166534" color="#166534" _hover={{ bg: "#EAF9E7" }} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" onClick={() => { onBulkViewClose(); setTimeout(handlePrintAllLabels, 500); }}>Print All</Button>
              </Flex>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody p="24px" bg="#F1F1F1">
              <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing="16px">
                {generatedLabels.map(label => <Box key={label.label_id}>{renderLabelContent(label)}</Box>)}
              </SimpleGrid>
            </ModalBody>
            <ModalFooter bg="white" borderTop="1px solid #EFEFEF">
              <Button bg="#111111" color="white" onClick={onBulkViewClose} size="sm" h="32px" px="16px" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#262629" }}>Done</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Delete Confirmation Dialog */}
        <AlertDialog isOpen={deleteDialogOpen} leastDestructiveRef={cancelRef} onClose={() => setDeleteDialogOpen(false)}>
          <AlertDialogOverlay bg="rgba(0,0,0,0.1)" />
          <AlertDialogContent borderRadius="8px" border="1px solid #EFEFEF">
            <AlertDialogHeader fontSize="14px" fontWeight="600" color="#161616" bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px">
              <Flex align="center" gap="8px"><FaTrash size={14} color="#B91C1C" /><Text>Delete Label</Text></Flex>
            </AlertDialogHeader>
            <AlertDialogBody fontSize="12px" color="#5f6b7a" py="20px" bg="#F1F1F1">
              Are you sure you want to delete this label? This action cannot be undone.
            </AlertDialogBody>
            <AlertDialogFooter bg="white" borderTop="1px solid #EFEFEF">
              <Button ref={cancelRef} onClick={() => setDeleteDialogOpen(false)} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" variant="outline" borderColor="#EFEFEF" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>Cancel</Button>
              <Button bg="#B91C1C" color="white" onClick={handleDeleteLabel} ml="8px" size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#b91c1c" }}>Delete</Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Print Customization Dialog */}
        <AlertDialog isOpen={printDialogOpen} leastDestructiveRef={cancelRef} onClose={() => setPrintDialogOpen(false)}>
          <AlertDialogOverlay bg="rgba(0,0,0,0.1)" />
          <AlertDialogContent borderRadius="8px" border="1px solid #EFEFEF" maxWidth="600px">
            <AlertDialogHeader fontSize="14px" fontWeight="600" color="#161616" bg="white" borderBottom="1px solid #EFEFEF" py="16px" px="20px">
              <Flex align="center" gap="8px"><FaPrint size={14} color="#111111" /><Text>Print Labels</Text></Flex>
            </AlertDialogHeader>
            <AlertDialogBody py="24px" bg="#F1F1F1">
              <VStack align="start" spacing="20px">
                <Text fontSize="12px" color="#5f6b7a">
                  You are about to print <strong>{printLabels.length}</strong> label(s). Customize your print settings below:
                </Text>

                <Box w="full">
                  <FormLabel fontSize="11px" fontWeight="600" color="#6B6B75" textTransform="uppercase" mb="8px">Label Size (px)</FormLabel>
                  <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap="12px">
                    <GridItem>
                      <FormControl>
                        <FormLabel fontSize="11px" color="#6B6B75">Width</FormLabel>
                        <NumberInput value={printWidth} onChange={handlePrintWidthChange} size="sm">
                          <NumberInputField bg="white" borderColor="#EFEFEF" borderRadius="6px" fontSize="12px" _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }} />
                          <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                        </NumberInput>
                      </FormControl>
                    </GridItem>
                    <GridItem>
                      <FormControl>
                        <FormLabel fontSize="11px" color="#6B6B75">Height</FormLabel>
                        <NumberInput value={printHeight} onChange={handlePrintHeightChange} size="sm">
                          <NumberInputField bg="white" borderColor="#EFEFEF" borderRadius="6px" fontSize="12px" _focus={{ borderColor: "#111111", boxShadow: "0 0 0 1px #111111" }} />
                          <NumberInputStepper><NumberIncrementStepper /><NumberDecrementStepper /></NumberInputStepper>
                        </NumberInput>
                      </FormControl>
                    </GridItem>
                  </Grid>
                  <Text fontSize="11px" color="#b0b8c4" mt="4px">Width: {printWidth}px | Height: {printHeight}px</Text>
                </Box>

                <Box w="full">
                  <FormLabel fontSize="11px" fontWeight="600" color="#6B6B75" textTransform="uppercase" mb="8px">Display Options</FormLabel>
                  <Stack spacing="8px">
                    <Checkbox isChecked={printShowFullId} onChange={(e) => setPrintShowFullId(e.target.checked)} fontSize="12px" color="#161616">Show Full Label ID</Checkbox>
                    <Checkbox isChecked={printShowHospitalName} onChange={(e) => setPrintShowHospitalName(e.target.checked)} fontSize="12px" color="#161616">Show Hospital Name</Checkbox>
                    <Checkbox isChecked={printShowDateTime} onChange={(e) => setPrintShowDateTime(e.target.checked)} fontSize="12px" color="#161616">Show Date & Time</Checkbox>
                  </Stack>
                </Box>

                <Box w="full">
                  <FormLabel fontSize="11px" fontWeight="600" color="#6B6B75" textTransform="uppercase" mb="8px">Preview</FormLabel>
                  <Flex justify="center" align="center" p="16px" bg="white" borderRadius="6px" border="1px solid #EFEFEF" minH="180px" overflow="auto">
                    {printLabels.length > 0 ? (
                      (() => {
                        const previewLabel = printLabels[0];
                        const qrSize = Math.min(printWidth * 0.35, 120);
                        const padding = Math.min(printWidth * 0.06, 20);
                        const fontSize = Math.min(printWidth * 0.055, 16);
                        const titleSize = Math.min(printWidth * 0.065, 18);
                        const displayId = printShowFullId ? previewLabel.label_id : previewLabel.label_id.substring(0, 8);

                        return (
                          <Box p={`${padding}px`} bg="white" borderRadius="8px" border="1px solid #EFEFEF" width={`${printWidth}px`} height={`${printHeight}px`} display="flex" flexDirection="row" alignItems="center" justifyContent="center" gap="15px" overflow="hidden" flexShrink={0}>
                            <Box flex="0 0 auto" textAlign="center"><Image src={previewLabel.qr_code_url} alt="QR Code" width={`${qrSize}px`} height={`${qrSize}px`} objectFit="contain" /></Box>
                            <Box flex="1" textAlign="left" minW="0" overflow="hidden" display="flex" flexDirection="column" justifyContent="center" gap="2px">
                              {printShowHospitalName && hospitalInfo?.hospital_name && <Text fontSize={`${titleSize}px`} fontWeight="700" color="#111111" noOfLines={1}>{hospitalInfo.hospital_name}</Text>}
                              <Text fontSize={`${fontSize}px`} fontWeight="600" color="#161616" noOfLines={2} lineHeight="1.2">{previewLabel.container_type}</Text>
                              <Text fontSize={`${fontSize * 0.75}px`} color="#5f6b7a" fontFamily="monospace" wordBreak="break-all" lineHeight="1.2">ID: {displayId}</Text>
                              {printShowDateTime && <Text fontSize={`${fontSize * 0.6}px`} color="#b0b8c4" noOfLines={1}>{new Date(previewLabel.created_at).toLocaleString()}</Text>}
                            </Box>
                          </Box>
                        );
                      })()
                    ) : <Text fontSize="12px" color="#6B6B75">No label to preview</Text>}
                  </Flex>
                </Box>
              </VStack>
            </AlertDialogBody>
            <AlertDialogFooter bg="white" borderTop="1px solid #EFEFEF">
              <Button ref={cancelRef} onClick={() => setPrintDialogOpen(false)} size="sm" h="32px" px="14px" borderRadius="6px" fontSize="12px" fontWeight="500" variant="outline" borderColor="#EFEFEF" color="#5f6b7a" _hover={{ bg: "#f5f7fa" }}>Cancel</Button>
              <Button bg="#111111" color="white" onClick={performPrint} ml="8px" leftIcon={<FaPrint size={12} />} size="sm" h="32px" px="16px" borderRadius="6px" fontSize="12px" fontWeight="500" _hover={{ bg: "#262629" }}>Print Now</Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Container>
    </Box>
  );
};

export default LabLabelManagement;