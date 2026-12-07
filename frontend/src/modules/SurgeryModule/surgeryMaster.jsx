import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Box,
  Container,
  VStack,
  HStack,
  Heading,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  InputGroup,
  InputLeftElement,
  InputLeftAddon,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
  useToast,
  Spinner,
  Flex,
  Text,
  Card,
  CardBody,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  SimpleGrid,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Tooltip,
  Switch,
  FormHelperText,
  Divider,
  Icon,
  IconButton,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
} from '@chakra-ui/react';
import {
  AddIcon,
  EditIcon,
  DeleteIcon,
  SearchIcon,
  ChevronDownIcon,
  ViewIcon,
  RepeatIcon,
  CheckCircleIcon,
  WarningIcon,
  InfoIcon,
  LinkIcon,
} from '@chakra-ui/icons';
import {
  FaStethoscope,
  FaCalendarAlt,
  FaClock,
  FaLink,
  FaHospitalAlt,
  FaReceipt,
} from 'react-icons/fa';
import { api } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import {
  SURGERY_UI,
  TH_STYLE,
  CARD_BOX,
  BTN_PRIMARY,
  BTN_OUTLINE,
  SurgeryPageHeader,
  SurgeryTableContainer,
} from './surgeryUiTheme';

const OT_TYPE_OPTIONS = [
  'General',
  'Modular',
  'Cardiac',
  'Orthopedic',
  'Neuro',
  'Ophthalmic',
  'Gynec',
  'Septic',
  'Minor OT',
  'Emergency',
  'Hybrid',
];

const DEFAULT_FORM = {
  surgery_name: '',
  surgery_code: '',
  specialty_id: '',
  specialty: '',
  category_id: '',
  description: '',
  default_duration_minutes: 60,
  surgery_price: '',
  tax_id: '',
  required_ot_type: '',
  risk_level: 'Medium',
  surgery_type: 'Major',
  is_active: true,
};

const SurgeryMaster = () => {
  const { user, employeeId } = useAuth();
  const hospitalId = user?.hospital_id;
  const userCurrency = user?.currency || user?.currency_code || 'INR';

  const [surgeries, setSurgeries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedSurgery, setSelectedSurgery] = useState(null);
  const [linkedServiceDetail, setLinkedServiceDetail] = useState(null);

  const [filters, setFilters] = useState({
    is_active: '',
    specialty: '',
    category_id: '',
    risk_level: '',
    surgery_type: '',
    page: 1,
    limit: 10,
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [pagination, setPagination] = useState({
    current_page: 1,
    total_pages: 1,
    total_records: 0,
    limit: 10,
  });
  const [summary, setSummary] = useState({
    total_records: 0,
    active_records: 0,
    linked_services: 0,
  });

  const [categories, setCategories] = useState([]);
  const [specialtiesList, setSpecialtiesList] = useState([]);
  const [specializationsMaster, setSpecializationsMaster] = useState([]);
  const [taxes, setTaxes] = useState([]);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isOpen: isViewOpen, onOpen: onViewOpen, onClose: onViewClose } = useDisclosure();
  const { isOpen: isServiceOpen, onOpen: onServiceOpen, onClose: onServiceClose } = useDisclosure();

  const [isEditMode, setIsEditMode] = useState(false);
  const [formData, setFormData] = useState(DEFAULT_FORM);

  const [deleteDialog, setDeleteDialog] = useState({
    isOpen: false,
    surgeryId: null,
    surgeryName: '',
    permanent: false,
  });
  const cancelRef = useRef();
  const toast = useToast();

  // Debounce search input cleanly
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setFilters((prev) => ({ ...prev, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const fetchLookups = useCallback(async () => {
    try {
      const [catRes, specMasterRes, surgerySpecRes, taxRes] = await Promise.allSettled([
        api.get('/surgery-category', { params: { limit: 1000 } }),
        hospitalId ? api.get('/specializations', { params: { hospital_id: hospitalId } }) : Promise.resolve({ data: { data: [] } }),
        api.get('/surgery-master/specialties', { params: hospitalId ? { hospital_id: hospitalId } : {} }),
        hospitalId ? api.get('/tax', { params: { hospital_id: hospitalId } }) : Promise.resolve({ data: { data: [] } }),
      ]);

      if (catRes.status === 'fulfilled' && catRes.value.data?.success) {
        setCategories(catRes.value.data.data || []);
      }
      if (specMasterRes.status === 'fulfilled') {
        setSpecializationsMaster(specMasterRes.value.data?.data || []);
      }
      if (surgerySpecRes.status === 'fulfilled' && surgerySpecRes.value.data?.success) {
        setSpecialtiesList(surgerySpecRes.value.data.data || []);
      }
      if (taxRes.status === 'fulfilled') {
        const taxRows = taxRes.value.data?.data || taxRes.value.data?.taxes || [];
        setTaxes(Array.isArray(taxRows) ? taxRows : []);
      }
    } catch (error) {
      console.error('Error fetching lookups:', error);
    }
  }, [hospitalId]);

  const fetchSurgeries = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: filters.page,
        limit: filters.limit,
      };
      if (hospitalId) params.hospital_id = hospitalId;
      if (filters.is_active !== '') params.is_active = filters.is_active;
      if (filters.specialty) params.specialty = filters.specialty;
      if (filters.category_id) params.category_id = filters.category_id;
      if (filters.risk_level) params.risk_level = filters.risk_level;
      if (filters.surgery_type) params.surgery_type = filters.surgery_type;
      if (debouncedSearch) params.search = debouncedSearch;

      const response = await api.get('/surgery-master', { params });
      if (response.data?.success) {
        setSurgeries(response.data.data || []);
        setPagination(
          response.data.pagination || {
            current_page: 1,
            total_pages: 1,
            total_records: 0,
            limit: filters.limit,
          }
        );
        setSummary(
          response.data.summary || {
            total_records: response.data.data?.length || 0,
            active_records: 0,
            linked_services: 0,
          }
        );
      }
    } catch (error) {
      console.error('Error fetching surgeries:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to fetch surgeries',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [filters, debouncedSearch, hospitalId, toast]);

  useEffect(() => {
    fetchLookups();
  }, [fetchLookups]);

  useEffect(() => {
    fetchSurgeries();
  }, [fetchSurgeries]);

  const handleSubmit = async () => {
    if (!formData.surgery_name?.trim()) {
      toast({ title: 'Validation Error', description: 'Surgery Name is required', status: 'warning', duration: 3000, isClosable: true });
      return;
    }
    const numericPrice = parseFloat(formData.surgery_price);
    if (formData.surgery_price === '' || Number.isNaN(numericPrice) || numericPrice < 0) {
      toast({ title: 'Validation Error', description: 'Please enter a valid non-negative Surgery Price', status: 'warning', duration: 3000, isClosable: true });
      return;
    }
    const numericDuration = parseInt(formData.default_duration_minutes, 10);
    if (Number.isNaN(numericDuration) || numericDuration <= 0) {
      toast({ title: 'Validation Error', description: 'Default Duration must be a positive number of minutes', status: 'warning', duration: 3000, isClosable: true });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        hospital_id: hospitalId,
        surgery_name: formData.surgery_name.trim(),
        surgery_code: formData.surgery_code?.trim() || null,
        specialty_id: formData.specialty_id ? parseInt(formData.specialty_id, 10) : null,
        specialty: formData.specialty?.trim() || null,
        category_id: formData.category_id ? parseInt(formData.category_id, 10) : null,
        description: formData.description?.trim() || null,
        default_duration_minutes: numericDuration,
        surgery_price: numericPrice,
        tax_id: formData.tax_id ? parseInt(formData.tax_id, 10) : null,
        required_ot_type: formData.required_ot_type || null,
        risk_level: formData.risk_level,
        surgery_type: formData.surgery_type,
        is_active: Boolean(formData.is_active),
        created_by: employeeId || undefined,
        updated_by: employeeId || undefined,
      };

      if (isEditMode && selectedSurgery) {
        const response = await api.put(`/surgery-master/${selectedSurgery.surgery_id}`, payload);
        if (response.data?.success) {
          toast({
            title: 'Surgery & Service Updated',
            description: 'Surgery Master and linked Operation Surgery service synchronized successfully.',
            status: 'success',
            duration: 3500,
            isClosable: true,
          });
        }
      } else {
        const response = await api.post('/surgery-master', payload);
        if (response.data?.success) {
          toast({
            title: 'Surgery Created & Service Linked',
            description: `Created "${payload.surgery_name}" and automatically registered in Service Master as Operation Surgery.`,
            status: 'success',
            duration: 4000,
            isClosable: true,
          });
        }
      }

      await Promise.all([fetchSurgeries(), fetchLookups()]);
      onClose();
    } catch (error) {
      toast({
        title: 'Save Failed',
        description: error.response?.data?.message || 'Operation failed',
        status: 'error',
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (surgery) => {
    try {
      const response = await api.patch(`/surgery-master/${surgery.surgery_id}/status`, {
        is_active: !surgery.is_active,
        hospital_id: hospitalId,
      });
      if (response.data?.success) {
        toast({
          title: 'Status Updated',
          description: response.data.message,
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        fetchSurgeries();
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to update status',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleDelete = async () => {
    try {
      const url = deleteDialog.permanent
        ? `/surgery-master/${deleteDialog.surgeryId}/permanent`
        : `/surgery-master/${deleteDialog.surgeryId}`;

      const response = await api.delete(url);
      if (response.data?.success) {
        toast({
          title: 'Success',
          description: deleteDialog.permanent
            ? 'Surgery and unreferenced service permanently deleted'
            : 'Surgery and linked service deactivated',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        fetchSurgeries();
        setDeleteDialog({ isOpen: false, surgeryId: null, surgeryName: '', permanent: false });
      }
    } catch (error) {
      toast({
        title: 'Action Blocked',
        description: error.response?.data?.message || 'Delete operation failed',
        status: 'error',
        duration: 4500,
        isClosable: true,
      });
    }
  };

  const openViewModal = (surgery) => {
    setSelectedSurgery(surgery);
    onViewOpen();
  };

  const openLinkedServiceModal = async (surgery) => {
    setSelectedSurgery(surgery);
    if (surgery.linked_service?.service_id) {
      try {
        const res = await api.get(`/revised-service-map/${surgery.linked_service.service_id}`);
        setLinkedServiceDetail({
          ...(res.data?.data || surgery.linked_service),
          billing_usage_count: surgery.billing_usage_count || 0,
        });
      } catch {
        setLinkedServiceDetail({
          ...surgery.linked_service,
          billing_usage_count: surgery.billing_usage_count || 0,
        });
      }
    } else {
      setLinkedServiceDetail(null);
    }
    onServiceOpen();
  };

  const openEditModal = (surgery) => {
    setSelectedSurgery(surgery);
    setFormData({
      surgery_name: surgery.surgery_name || '',
      surgery_code: surgery.surgery_code || '',
      specialty_id: surgery.specialty_id ? String(surgery.specialty_id) : '',
      specialty: surgery.specialty || '',
      category_id: surgery.category_id ? String(surgery.category_id) : '',
      description: surgery.description || '',
      default_duration_minutes: surgery.default_duration_minutes || 60,
      surgery_price: surgery.surgery_price !== undefined && surgery.surgery_price !== null
        ? String(surgery.surgery_price)
        : '',
      tax_id: surgery.tax_id ? String(surgery.tax_id) : '',
      required_ot_type: surgery.required_ot_type || '',
      risk_level: surgery.risk_level || 'Medium',
      surgery_type: surgery.surgery_type || 'Major',
      is_active: surgery.is_active !== undefined ? surgery.is_active : true,
    });
    setIsEditMode(true);
    onOpen();
  };

  const openCreateModal = () => {
    setSelectedSurgery(null);
    setFormData(DEFAULT_FORM);
    setIsEditMode(false);
    onOpen();
  };

  const formatMoney = (value, currency = userCurrency) => {
    const num = parseFloat(value);
    if (Number.isNaN(num)) return `${currency} 0.00`;
    return `${currency} ${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const getRiskBadgeColor = (riskLevel) => {
    const colors = { Low: 'green', Medium: 'yellow', High: 'red' };
    return colors[riskLevel] || 'gray';
  };

  const getTypeBadgeColor = (type) => (type === 'Major' ? 'orange' : 'blue');

  const getRiskIcon = (riskLevel) => {
    switch (riskLevel) {
      case 'High':
        return <WarningIcon color="red.500" />;
      case 'Medium':
        return <InfoIcon color="yellow.500" />;
      default:
        return <CheckCircleIcon color="green.500" />;
    }
  };

  // Combine distinct specialties for filter dropdown
  const specialtyFilterOptions = Array.from(
    new Set([
      ...specialtiesList,
      ...specializationsMaster.map((s) => s.name),
    ].filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        {/* Header */}
        <SurgeryPageHeader
          title="Surgery Master Management"
          count={summary.total_records}
          subtitle="Configure surgical procedures with automatic billing synchronization to Service Master (Operation Surgery)"
          rightContent={
            <Button
              leftIcon={<AddIcon boxSize={2.5} />}
              {...BTN_PRIMARY}
              onClick={openCreateModal}
            >
              Add New Surgery
            </Button>
          }
        />

        {/* Statistics Cards */}
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing="12px">
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em">
              Total Surgeries
            </Text>
            <Text fontSize="22px" fontWeight="700" color="#2c3e50" mt={1}>
              {summary.total_records}
            </Text>
            <Text fontSize="11px" color="#7f8c9b" mt={0.5}>Registered in Surgery Master</Text>
          </Box>
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em">
              Active Surgeries
            </Text>
            <Text fontSize="22px" fontWeight="700" color="#0d9488" mt={1}>
              {summary.active_records}
            </Text>
            <Text fontSize="11px" color="#7f8c9b" mt={0.5}>Available for OT &amp; Billing</Text>
          </Box>
          <Box {...CARD_BOX} p="14px">
            <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.04em">
              Linked Services
            </Text>
            <Text fontSize="22px" fontWeight="700" color="#1a73e8" mt={1}>
              {summary.linked_services}
            </Text>
            <Text fontSize="11px" color="#7f8c9b" mt={0.5}>Synced as Operation Surgery</Text>
          </Box>
        </SimpleGrid>

        {/* Search & Filters Section */}
        <Box {...CARD_BOX} px="14px" py="10px">
          <Flex gap={3} w="100%" flexWrap="wrap" align="center">
            <InputGroup flex="2" minW="220px" size="sm">
              <InputLeftElement pointerEvents="none">
                <SearchIcon color="#b0b8c4" />
              </InputLeftElement>
              <Input
                placeholder="Search by surgery name, code, specialty, or category..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                bg="white"
                borderColor="#e8ecf1"
                borderRadius="6px"
                fontSize="13px"
              />
            </InputGroup>

            <Select
              flex="1"
              minW="160px"
              size="sm"
              value={filters.specialty}
              onChange={(e) => setFilters({ ...filters, specialty: e.target.value, page: 1 })}
              placeholder="All Specialties"
              bg="white"
              borderColor="#e8ecf1"
              borderRadius="6px"
              fontSize="12px"
            >
              {specialtyFilterOptions.map((sp) => (
                <option key={sp} value={sp}>{sp}</option>
              ))}
            </Select>

            <Select
              flex="1"
              minW="150px"
              size="sm"
              value={filters.category_id}
              onChange={(e) => setFilters({ ...filters, category_id: e.target.value, page: 1 })}
              placeholder="All Categories"
              bg="white"
              borderColor="#e8ecf1"
              borderRadius="6px"
              fontSize="12px"
            >
              {categories.map((cat) => (
                <option key={cat.category_id} value={cat.category_id}>
                  {cat.category_name}
                </option>
              ))}
            </Select>

            <Select
              flex="1"
              minW="135px"
              size="sm"
              value={filters.is_active}
              onChange={(e) => setFilters({ ...filters, is_active: e.target.value, page: 1 })}
              placeholder="All Statuses"
              bg="white"
              borderColor="#e8ecf1"
              borderRadius="6px"
              fontSize="12px"
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>

            <Button
              leftIcon={<RepeatIcon boxSize={3} />}
              onClick={() => {
                setFilters({
                  is_active: '',
                  specialty: '',
                  category_id: '',
                  risk_level: '',
                  surgery_type: '',
                  page: 1,
                  limit: 10,
                });
                setSearchTerm('');
              }}
              {...BTN_OUTLINE}
            >
              Reset
            </Button>
          </Flex>
        </Box>

        {/* Surgeries Table */}
        <SurgeryTableContainer>
          <Table variant="simple" size="sm">
            <Thead bg="#fafbfc">
              <Tr>
                <Th {...TH_STYLE}>Code &amp; Surgery</Th>
                <Th {...TH_STYLE}>Specialty &amp; Category</Th>
                <Th {...TH_STYLE}>OT Type &amp; Duration</Th>
                <Th {...TH_STYLE} isNumeric>Surgery Price</Th>
                <Th {...TH_STYLE}>Service Linkage</Th>
                <Th {...TH_STYLE}>Status</Th>
                <Th {...TH_STYLE} textAlign="center">Actions</Th>
              </Tr>
            </Thead>
                  <Tbody>
                    {loading ? (
                      <Tr>
                        <Td colSpan={7} textAlign="center" py={12}>
                          <Spinner size="md" color="#1a73e8" />
                        </Td>
                      </Tr>
                    ) : surgeries.length === 0 ? (
                      <Tr>
                        <Td colSpan={7} textAlign="center" py={12}>
                          <Text color="#7f8c9b" fontSize="13px">
                            No surgeries configured yet. Click &ldquo;Add New Surgery&rdquo; to create one.
                          </Text>
                        </Td>
                      </Tr>
                    ) : (
                      surgeries.map((surgery) => {
                        const linked = surgery.linked_service;
                        const currency = linked?.currency || userCurrency;
                        return (
                          <Tr key={surgery.surgery_id} _hover={{ bg: '#f8f9fb' }} borderBottom="1px solid #f0f2f5">
                            <Td py={3}>
                              <VStack align="start" spacing={0.5}>
                                <HStack spacing={2}>
                                  {surgery.surgery_code && (
                                    <Badge colorScheme="blue" variant="subtle" fontSize="2xs">
                                      {surgery.surgery_code}
                                    </Badge>
                                  )}
                                  <Text fontWeight="semibold" fontSize="sm" color="gray.800">
                                    {surgery.surgery_name}
                                  </Text>
                                </HStack>
                                <HStack spacing={2} fontSize="xs" color="gray.500">
                                  <Badge colorScheme={getTypeBadgeColor(surgery.surgery_type)} fontSize="2xs">
                                    {surgery.surgery_type}
                                  </Badge>
                                  <HStack spacing={1}>
                                    {getRiskIcon(surgery.risk_level)}
                                    <Text>{surgery.risk_level} Risk</Text>
                                  </HStack>
                                </HStack>
                              </VStack>
                            </Td>

                            <Td py={3}>
                              <VStack align="start" spacing={0.5}>
                                <Text fontSize="sm" fontWeight="medium" color="gray.700">
                                  {surgery.specialty || '—'}
                                </Text>
                                <Text fontSize="xs" color="gray.500">
                                  {surgery.category_name || 'Uncategorized'}
                                </Text>
                              </VStack>
                            </Td>

                            <Td py={3}>
                              <VStack align="start" spacing={0.5}>
                                <HStack spacing={1} fontSize="xs" color="gray.700">
                                  <Icon as={FaHospitalAlt} color="teal.500" />
                                  <Text>{surgery.required_ot_type || 'Any OT'}</Text>
                                </HStack>
                                <HStack spacing={1} fontSize="xs" color="gray.500">
                                  <Icon as={FaClock} />
                                  <Text>{surgery.default_duration_minutes || 60} mins</Text>
                                </HStack>
                              </VStack>
                            </Td>

                            <Td py={3} isNumeric>
                              <VStack align="end" spacing={0.5}>
                                <Text fontWeight="bold" fontSize="sm" color="gray.800">
                                  {formatMoney(surgery.surgery_price, currency)}
                                </Text>
                                {surgery.tax_name && (
                                  <Text fontSize="xs" color="gray.500">
                                    + {surgery.tax_name} ({surgery.tax_percent}%)
                                  </Text>
                                )}
                              </VStack>
                            </Td>

                            <Td py={3}>
                              {linked ? (
                                <Button
                                  size="xs"
                                  variant="outline"
                                  colorScheme={linked.is_active ? 'purple' : 'gray'}
                                  leftIcon={<LinkIcon />}
                                  onClick={() => openLinkedServiceModal(surgery)}
                                >
                                  Svc #{linked.service_id} · {linked.service_type}
                                </Button>
                              ) : (
                                <Badge colorScheme="red" variant="subtle">
                                  Not Linked
                                </Badge>
                              )}
                            </Td>

                            <Td py={3}>
                              <Badge colorScheme={surgery.is_active ? 'green' : 'gray'} px={2} py={0.5} borderRadius="full">
                                {surgery.is_active ? 'Active' : 'Inactive'}
                              </Badge>
                            </Td>

                            <Td py={3} textAlign="center">
                              <Menu>
                                <MenuButton
                                  as={IconButton}
                                  icon={<ChevronDownIcon />}
                                  variant="ghost"
                                  size="sm"
                                  aria-label="Actions"
                                />
                                <MenuList>
                                  <MenuItem icon={<ViewIcon />} onClick={() => openViewModal(surgery)}>
                                    View Surgery Details
                                  </MenuItem>
                                  {linked && (
                                    <MenuItem icon={<FaLink />} color="purple.600" onClick={() => openLinkedServiceModal(surgery)}>
                                      View Linked Service Details
                                    </MenuItem>
                                  )}
                                  <MenuItem icon={<EditIcon />} onClick={() => openEditModal(surgery)}>
                                    Edit Surgery
                                  </MenuItem>
                                  <MenuItem
                                    icon={<RepeatIcon />}
                                    color={surgery.is_active ? 'orange.600' : 'green.600'}
                                    onClick={() => handleToggleStatus(surgery)}
                                  >
                                    {surgery.is_active ? 'Deactivate Surgery & Service' : 'Reactivate Surgery & Service'}
                                  </MenuItem>
                                  <MenuItem
                                    icon={<DeleteIcon />}
                                    color="red.500"
                                    onClick={() => setDeleteDialog({
                                      isOpen: true,
                                      surgeryId: surgery.surgery_id,
                                      surgeryName: surgery.surgery_name,
                                      permanent: true,
                                    })}
                                  >
                                    Permanent Delete
                                  </MenuItem>
                                </MenuList>
                              </Menu>
                            </Td>
                          </Tr>
                        );
                      })
                    )}
                  </Tbody>
                </Table>

              {/* Pagination */}
              {!loading && surgeries.length > 0 && (
                <Flex justify="space-between" align="center" px={4} py={3} borderTop="1px solid #f0f2f5" bg="#fafbfc" flexWrap="wrap" gap={4}>
                  <Text fontSize="12px" color="#5f6b7a">
                    Showing {((pagination.current_page - 1) * pagination.limit) + 1} to{' '}
                    {Math.min(pagination.current_page * pagination.limit, pagination.total_records)} of{' '}
                    {pagination.total_records} entries
                  </Text>
                  <HStack spacing={2}>
                    <Button
                      size="xs"
                      variant="outline"
                      borderColor="#e8ecf1"
                      onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
                      isDisabled={pagination.current_page <= 1}
                    >
                      Previous
                    </Button>
                    <Text fontSize="12px" color="#5f6b7a">
                      Page {pagination.current_page} of {pagination.total_pages}
                    </Text>
                    <Button
                      size="xs"
                      variant="outline"
                      borderColor="#e8ecf1"
                      onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
                      isDisabled={pagination.current_page >= pagination.total_pages}
                    >
                      Next
                    </Button>
                  </HStack>
                </Flex>
              )}
        </SurgeryTableContainer>
      </VStack>

        {/* Create/Edit Modal */}
        <Modal isOpen={isOpen} onClose={onClose} size="2xl" scrollBehavior="inside">
          <ModalOverlay backdropFilter="blur(4px)" />
          <ModalContent>
            <ModalHeader bg="blue.600" color="white" borderTopRadius="md">
              <Flex align="center" gap={2}>
                <Icon as={FaStethoscope} />
                <Text>{isEditMode ? 'Edit Surgery Master' : 'Create Surgery Master'}</Text>
              </Flex>
            </ModalHeader>
            <ModalCloseButton color="white" />
            <ModalBody py={5}>
              <VStack spacing={4} align="stretch">
                <Box p={3} bg="purple.50" borderRadius="md" border="1px solid" borderColor="purple.200">
                  <HStack spacing={2} fontSize="xs" color="purple.800">
                    <Icon as={FaLink} />
                    <Text fontWeight="medium">
                      {isEditMode
                        ? 'Changes to Surgery Name, Price, Tax, or Status automatically synchronize with the linked Service Master record (Type: Operation Surgery) for future billing without altering past invoices.'
                        : 'Creating this surgery will automatically register one linked service in Service Master with Service Type = "Operation Surgery".'}
                    </Text>
                  </HStack>
                </Box>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl isRequired>
                    <FormLabel fontSize="sm" fontWeight="semibold">Surgery Name</FormLabel>
                    <Input
                      placeholder="e.g., Laparoscopic Appendectomy"
                      value={formData.surgery_name}
                      onChange={(e) => setFormData({ ...formData, surgery_name: e.target.value })}
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="sm" fontWeight="semibold">Surgery Code</FormLabel>
                    <Input
                      placeholder="e.g., SURG-GEN-001"
                      value={formData.surgery_code}
                      onChange={(e) => setFormData({ ...formData, surgery_code: e.target.value })}
                    />
                    <FormHelperText fontSize="xs">Unique hospital procedure code</FormHelperText>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="sm" fontWeight="semibold">Specialty</FormLabel>
                    <Input
                      list="surgery-specialty-options"
                      placeholder="Select or enter specialty (e.g., Orthopedics)"
                      value={formData.specialty}
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = specializationsMaster.find(
                          (sp) => sp.name.toLowerCase() === val.trim().toLowerCase()
                        );
                        setFormData({
                          ...formData,
                          specialty: val,
                          specialty_id: matched ? String(matched.sp_id) : '',
                        });
                      }}
                    />
                    <datalist id="surgery-specialty-options">
                      {specialtyFilterOptions.map((sp) => (
                        <option key={sp} value={sp} />
                      ))}
                    </datalist>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="sm" fontWeight="semibold">Surgery Category</FormLabel>
                    <Select
                      placeholder={categories.length ? 'Select category' : 'No categories configured'}
                      value={formData.category_id}
                      onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                    >
                      {categories.map((cat) => (
                        <option key={cat.category_id} value={cat.category_id}>
                          {cat.category_name}
                        </option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel fontSize="sm" fontWeight="semibold">Surgery Price ({userCurrency})</FormLabel>
                    <InputGroup>
                      <InputLeftAddon>{userCurrency}</InputLeftAddon>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={formData.surgery_price}
                        onChange={(e) => setFormData({ ...formData, surgery_price: e.target.value })}
                      />
                    </InputGroup>
                    <FormHelperText fontSize="xs">Synced directly to Service Master price</FormHelperText>
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel fontSize="sm" fontWeight="semibold">Default Duration (Minutes)</FormLabel>
                    <NumberInput
                      min={5}
                      step={15}
                      value={formData.default_duration_minutes}
                      onChange={(_, valNum) =>
                        setFormData({ ...formData, default_duration_minutes: Number.isNaN(valNum) ? 60 : valNum })
                      }
                    >
                      <NumberInputField />
                      <NumberInputStepper>
                        <NumberIncrementStepper />
                        <NumberDecrementStepper />
                      </NumberInputStepper>
                    </NumberInput>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="sm" fontWeight="semibold">Required OT Type</FormLabel>
                    <Select
                      placeholder="Select required OT type (optional)"
                      value={formData.required_ot_type}
                      onChange={(e) => setFormData({ ...formData, required_ot_type: e.target.value })}
                    >
                      {OT_TYPE_OPTIONS.map((ot) => (
                        <option key={ot} value={ot}>{ot}</option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="sm" fontWeight="semibold">Tax Mapping (Optional)</FormLabel>
                    <Select
                      placeholder="No Tax / Exempt"
                      value={formData.tax_id}
                      onChange={(e) => setFormData({ ...formData, tax_id: e.target.value })}
                    >
                      {taxes.map((t) => (
                        <option key={t.tax_id} value={t.tax_id}>
                          {t.tax_name} ({t.tax_percent}%)
                        </option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel fontSize="sm" fontWeight="semibold">Surgery Type</FormLabel>
                    <Select
                      value={formData.surgery_type}
                      onChange={(e) => setFormData({ ...formData, surgery_type: e.target.value })}
                    >
                      <option value="Minor">Minor</option>
                      <option value="Major">Major</option>
                    </Select>
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel fontSize="sm" fontWeight="semibold">Risk Level</FormLabel>
                    <Select
                      value={formData.risk_level}
                      onChange={(e) => setFormData({ ...formData, risk_level: e.target.value })}
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                    </Select>
                  </FormControl>
                </SimpleGrid>

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="semibold">Description</FormLabel>
                  <Textarea
                    placeholder="Clinical description, indications, or notes..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="semibold">Status</FormLabel>
                  <HStack spacing={4} p={3} bg="gray.50" borderRadius="md" border="1px solid" borderColor="gray.200">
                    <Switch
                      size="md"
                      isChecked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      colorScheme="green"
                    />
                    <Text fontWeight="medium" fontSize="sm">
                      {formData.is_active ? 'Active (Available in OT & Billing)' : 'Inactive (Hidden from new bookings & future billing)'}
                    </Text>
                  </HStack>
                </FormControl>
              </VStack>
            </ModalBody>

            <ModalFooter borderTop="1px solid" borderColor="gray.100">
              <Button variant="ghost" mr={3} onClick={onClose} isDisabled={saving}>
                Cancel
              </Button>
              <Button colorScheme="blue" onClick={handleSubmit} isLoading={saving}>
                {isEditMode ? 'Update & Sync Service' : 'Create & Register Service'}
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* View Surgery Details Modal */}
        <Modal isOpen={isViewOpen} onClose={onViewClose} size="xl">
          <ModalOverlay backdropFilter="blur(4px)" />
          <ModalContent>
            <ModalHeader bg="teal.600" color="white" borderTopRadius="md">
              Surgery Master Details
            </ModalHeader>
            <ModalCloseButton color="white" />
            <ModalBody py={6}>
              {selectedSurgery && (
                <VStack spacing={5} align="stretch">
                  <Flex justify="space-between" align="center" p={4} bg="gray.50" borderRadius="lg">
                    <Box>
                      <HStack spacing={2}>
                        {selectedSurgery.surgery_code && (
                          <Badge colorScheme="blue">{selectedSurgery.surgery_code}</Badge>
                        )}
                        <Text fontSize="lg" fontWeight="bold" color="gray.800">
                          {selectedSurgery.surgery_name}
                        </Text>
                      </HStack>
                      <Text fontSize="xs" color="gray.500" mt={1}>
                        Surgery ID #{selectedSurgery.surgery_id}
                      </Text>
                    </Box>
                    <Badge colorScheme={selectedSurgery.is_active ? 'green' : 'gray'} fontSize="sm" px={3} py={1}>
                      {selectedSurgery.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </Flex>

                  <SimpleGrid columns={2} spacing={4}>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Specialty</Text>
                      <Text fontWeight="semibold">{selectedSurgery.specialty || '—'}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Surgery Category</Text>
                      <Text fontWeight="semibold">{selectedSurgery.category_name || '—'}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Default Duration</Text>
                      <Text fontWeight="semibold">{selectedSurgery.default_duration_minutes || 60} minutes</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Surgery Price</Text>
                      <Text fontWeight="bold" color="blue.700">
                        {formatMoney(selectedSurgery.surgery_price, selectedSurgery.linked_service?.currency || userCurrency)}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Required OT Type</Text>
                      <Text fontWeight="semibold">{selectedSurgery.required_ot_type || 'Any OT'}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Classification & Risk</Text>
                      <HStack spacing={2} mt={0.5}>
                        <Badge colorScheme={getTypeBadgeColor(selectedSurgery.surgery_type)}>
                          {selectedSurgery.surgery_type}
                        </Badge>
                        <Badge colorScheme={getRiskBadgeColor(selectedSurgery.risk_level)}>
                          {selectedSurgery.risk_level} Risk
                        </Badge>
                      </HStack>
                    </Box>
                  </SimpleGrid>

                  {selectedSurgery.description && (
                    <Box>
                      <Text fontSize="xs" color="gray.500" mb={1}>Description</Text>
                      <Text p={3} bg="gray.50" borderRadius="md" fontSize="sm">
                        {selectedSurgery.description}
                      </Text>
                    </Box>
                  )}

                  <Divider />

                  {/* Linked Service Summary */}
                  <Box p={4} bg="purple.50" borderRadius="md" border="1px solid" borderColor="purple.200">
                    <Flex justify="space-between" align="center" mb={2}>
                      <HStack spacing={2}>
                        <Icon as={FaLink} color="purple.600" />
                        <Text fontWeight="bold" fontSize="sm" color="purple.900">
                          Linked Billing Service (Service Master)
                        </Text>
                      </HStack>
                      {selectedSurgery.linked_service && (
                        <Button
                          size="xs"
                          colorScheme="purple"
                          onClick={() => {
                            onViewClose();
                            openLinkedServiceModal(selectedSurgery);
                          }}
                        >
                          Inspect Service
                        </Button>
                      )}
                    </Flex>
                    {selectedSurgery.linked_service ? (
                      <SimpleGrid columns={2} spacing={2} fontSize="xs">
                        <Text><strong>Service ID:</strong> #{selectedSurgery.linked_service.service_id}</Text>
                        <Text><strong>Service Type:</strong> {selectedSurgery.linked_service.service_type}</Text>
                        <Text><strong>Service Name:</strong> {selectedSurgery.linked_service.service_name}</Text>
                        <Text>
                          <strong>Billable Price:</strong>{' '}
                          {formatMoney(selectedSurgery.linked_service.price, selectedSurgery.linked_service.currency)}
                        </Text>
                      </SimpleGrid>
                    ) : (
                      <Text fontSize="xs" color="red.600">No linked Service Master record found.</Text>
                    )}
                  </Box>

                  <SimpleGrid columns={2} spacing={4} fontSize="xs" color="gray.600">
                    <Box>
                      <Text color="gray.500">Created By</Text>
                      <Text>{selectedSurgery.created_by_name?.trim() || `User #${selectedSurgery.created_by || 'N/A'}`}</Text>
                    </Box>
                    <Box>
                      <Text color="gray.500">Last Updated</Text>
                      <HStack spacing={1}>
                        <Icon as={FaCalendarAlt} />
                        <Text>{selectedSurgery.updated_at ? new Date(selectedSurgery.updated_at).toLocaleString() : 'N/A'}</Text>
                      </HStack>
                    </Box>
                  </SimpleGrid>
                </VStack>
              )}
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" mr={3} onClick={onViewClose}>Close</Button>
              {selectedSurgery && (
                <Button
                  colorScheme="blue"
                  onClick={() => {
                    onViewClose();
                    openEditModal(selectedSurgery);
                  }}
                >
                  Edit Surgery
                </Button>
              )}
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Linked Service Master Details Modal */}
        <Modal isOpen={isServiceOpen} onClose={onServiceClose} size="lg">
          <ModalOverlay backdropFilter="blur(4px)" />
          <ModalContent>
            <ModalHeader bg="purple.600" color="white" borderTopRadius="md">
              <Flex align="center" gap={2}>
                <Icon as={FaReceipt} />
                <Text>Linked Service Master Details</Text>
              </Flex>
            </ModalHeader>
            <ModalCloseButton color="white" />
            <ModalBody py={6}>
              {linkedServiceDetail ? (
                <VStack spacing={4} align="stretch">
                  <Box p={4} bg="purple.50" borderRadius="md" border="1px solid" borderColor="purple.200">
                    <Flex justify="space-between" align="center">
                      <Box>
                        <Text fontSize="xs" color="purple.700" fontWeight="semibold">SERVICE ITEM MAPPING</Text>
                        <Text fontSize="lg" fontWeight="bold" color="purple.900">
                          {linkedServiceDetail.service_name}
                        </Text>
                      </Box>
                      <Badge colorScheme={linkedServiceDetail.is_active ? 'green' : 'gray'} fontSize="sm">
                        {linkedServiceDetail.is_active ? 'Active in Billing' : 'Inactive'}
                      </Badge>
                    </Flex>
                  </Box>

                  <SimpleGrid columns={2} spacing={4} fontSize="sm">
                    <Box>
                      <Text fontSize="xs" color="gray.500">Service ID</Text>
                      <Text fontWeight="semibold">#{linkedServiceDetail.service_id}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Service Type</Text>
                      <Badge colorScheme="purple">{linkedServiceDetail.service_type}</Badge>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Reference Surgery ID</Text>
                      <Text fontWeight="semibold">#{linkedServiceDetail.service_ref_id}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Compatible Surgery Code</Text>
                      <Text fontWeight="semibold">{linkedServiceDetail.service_code || '—'}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Surgery Category</Text>
                      <Text fontWeight="semibold">{linkedServiceDetail.service_category || '—'}</Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Billable Price</Text>
                      <Text fontWeight="bold" color="green.700">
                        {formatMoney(linkedServiceDetail.price, linkedServiceDetail.currency || userCurrency)}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Tax Rule</Text>
                      <Text fontWeight="medium">
                        {linkedServiceDetail.tax_name
                          ? `${linkedServiceDetail.tax_name} (${linkedServiceDetail.tax_percent}%)`
                          : 'No Tax Mapped'}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Effective From</Text>
                      <Text fontWeight="medium">
                        {linkedServiceDetail.valid_from
                          ? new Date(linkedServiceDetail.valid_from).toLocaleDateString()
                          : '—'}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="xs" color="gray.500">Historical Invoice References</Text>
                      <Text fontWeight="semibold">
                        {linkedServiceDetail.billing_usage_count || 0} invoice item(s)
                      </Text>
                    </Box>
                  </SimpleGrid>

                  <Divider />
                  <Text fontSize="xs" color="gray.600">
                    This service is automatically synchronized from Surgery Master and is directly selectable under the{' '}
                    <strong>Operation Surgery</strong> type inside Patient Billing and Quotations.
                  </Text>
                </VStack>
              ) : (
                <Text color="gray.500">No linked Service Master details available.</Text>
              )}
            </ModalBody>
            <ModalFooter>
              <Button onClick={onServiceClose}>Close</Button>
            </ModalFooter>
          </ModalContent>
        </Modal>

        {/* Delete Confirmation Dialog */}
        <AlertDialog
          isOpen={deleteDialog.isOpen}
          leastDestructiveRef={cancelRef}
          onClose={() => setDeleteDialog({ ...deleteDialog, isOpen: false })}
        >
          <AlertDialogOverlay>
            <AlertDialogContent>
              <AlertDialogHeader fontSize="lg" fontWeight="bold">
                Permanently Delete Surgery
              </AlertDialogHeader>
              <AlertDialogBody>
                <Text>
                  Are you sure you want to permanently delete <strong>{deleteDialog.surgeryName}</strong>?
                  If this surgery has historical orders or billing invoices, deletion will be blocked to preserve financial history—use Deactivate instead.
                </Text>
              </AlertDialogBody>
              <AlertDialogFooter>
                <Button ref={cancelRef} onClick={() => setDeleteDialog({ ...deleteDialog, isOpen: false })}>
                  Cancel
                </Button>
                <Button colorScheme="red" onClick={handleDelete} ml={3}>
                  Permanently Delete
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialogOverlay>
        </AlertDialog>
    </Box>
  );
};

export default SurgeryMaster;
