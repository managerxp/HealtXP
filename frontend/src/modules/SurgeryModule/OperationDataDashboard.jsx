import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Container,
  VStack,
  HStack,
  Heading,
  Text,
  Button,
  Badge,
  Card,
  CardBody,
  CardHeader,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Flex,
  Spinner,
  useToast,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Divider,
  Icon,
  Wrap,
  WrapItem,
  Tag,
} from '@chakra-ui/react';
import {
  SearchIcon,
  RepeatIcon,
  ViewIcon,
  ExternalLinkIcon,
} from '@chakra-ui/icons';
import {
  FaHospitalAlt,
  FaClock,
  FaMapMarkerAlt,
  FaTools,
  FaCalendarAlt,
  FaProcedures,
} from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { roomMasterAPI } from '../../utils/api';
import {
  SurgeryPageHeader,
  SurgerySearchBar,
  SurgeryTableContainer,
  TH_STYLE,
  BTN_PRIMARY,
  BTN_OUTLINE,
  CARD_BOX,
} from './surgeryUiTheme';

const AVAILABILITY_COLORS = {
  Available: 'green',
  Busy: 'orange',
  Unavailable: 'red',
};

const OPERATIONAL_STATUS_COLORS = {
  Available: 'green',
  'In-Use': 'orange',
  Cleaning: 'blue',
  Maintenance: 'yellow',
  Blocked: 'red',
};

const OperationDataDashboard = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id;
  const toast = useToast();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [summary, setSummary] = useState({
    total_ot_rooms: 0,
    available_count: 0,
    busy_count: 0,
    unavailable_count: 0,
    total_associated_assets: 0,
    upcoming_bookings_total: 0,
  });
  const [filterOptions, setFilterOptions] = useState({
    locations: [],
    ot_types: [],
    operational_statuses: ['Available', 'In-Use', 'Cleaning', 'Maintenance', 'Blocked'],
    availability_statuses: ['Available', 'Busy', 'Unavailable'],
  });
  const [filters, setFilters] = useState({
    search: '',
    location: '',
    ot_type: '',
    availability: '',
    operational_status: '',
  });
  const [loading, setLoading] = useState(false);

  // Detail modal state
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedRoomDetail, setSelectedRoomDetail] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    if (!hospitalId) return;
    setLoading(true);
    try {
      const params = { hospital_id: hospitalId };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.location) params.location = filters.location;
      if (filters.ot_type) params.ot_type = filters.ot_type;
      if (filters.availability) params.availability = filters.availability;
      if (filters.operational_status) params.operational_status = filters.operational_status;

      const res = await roomMasterAPI.getOperationDashboardRooms(params);
      if (res.data?.success) {
        setRooms(res.data.data || []);
        if (res.data.summary) setSummary(res.data.summary);
        if (res.data.filter_options) setFilterOptions(res.data.filter_options);
      }
    } catch (error) {
      console.error('Error loading Operation Data Dashboard:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to load operation rooms',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [hospitalId, filters, toast]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleOpenRoomDetails = async (room) => {
    setSelectedRoomDetail(null);
    onOpen();
    setDetailLoading(true);
    try {
      const res = await roomMasterAPI.getOperationRoomDetails(room.room_id, hospitalId);
      if (res.data?.success) {
        setSelectedRoomDetail(res.data.data);
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to load room details',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      onClose();
    } finally {
      setDetailLoading(false);
    }
  };

  const handleChangeOperationalStatus = async (roomId, nextStatus) => {
    setUpdatingStatus(true);
    try {
      const res = await roomMasterAPI.updateOtOperationalStatus(roomId, nextStatus, hospitalId);
      if (res.data?.success) {
        toast({
          title: 'Operational Status Updated',
          description: `Room operational status set to ${nextStatus}`,
          status: 'success',
          duration: 2500,
          isClosable: true,
        });
        await Promise.all([
          fetchDashboardData(),
          selectedRoomDetail?.room_id === roomId
            ? roomMasterAPI.getOperationRoomDetails(roomId, hospitalId).then((r) => {
                if (r.data?.success) setSelectedRoomDetail(r.data.data);
              })
            : Promise.resolve(),
        ]);
      }
    } catch (error) {
      toast({
        title: 'Update Failed',
        description: error.response?.data?.message || 'Could not update OT status',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const resetFilters = () => {
    setFilters({
      search: '',
      location: '',
      ot_type: '',
      availability: '',
      operational_status: '',
    });
  };

  return (
    <Box>
      <VStack spacing="16px" align="stretch">
        <SurgeryPageHeader
          title="Operation Data Dashboard"
          count={summary.total_ot_rooms}
          subtitle="Live operational view of active rooms classified as Operation Theater in Room Master"
          rightContent={
            <HStack spacing="8px" flexWrap="wrap">
              <Button {...BTN_OUTLINE} leftIcon={<RepeatIcon fontSize="10px" />} onClick={fetchDashboardData} isLoading={loading}>
                Refresh
              </Button>
              <Button {...BTN_OUTLINE} onClick={() => navigate('/ot-equipment')}>
                Equipment &amp; Availability
              </Button>
              <Button {...BTN_PRIMARY} rightIcon={<ExternalLinkIcon fontSize="10px" />} onClick={() => navigate('/rooms-master')}>
                Configure in Room Master
              </Button>
            </HStack>
          }
        />

        {/* KPI Summary Cards */}
        <SimpleGrid columns={{ base: 2, md: 5 }} spacing="12px">
          {[
            { label: 'Active OT Rooms', val: summary.total_ot_rooms, sub: 'Configured in Room Master', color: '#2c3e50' },
            { label: 'Available', val: summary.available_count, sub: 'Ready for allocation', color: '#0d9488' },
            { label: 'Busy / In-Use', val: summary.busy_count, sub: 'Currently occupied', color: '#d97706' },
            { label: 'Unavailable', val: summary.unavailable_count, sub: 'Cleaning / Maint / Blocked', color: '#dc2626' },
            { label: 'Assigned Assets', val: summary.total_associated_assets, sub: `${summary.upcoming_bookings_total} upcoming`, color: '#1a73e8' },
          ].map((k, i) => (
            <Box key={i} {...CARD_BOX} px="16px" py="12px">
              <Text fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em">
                {k.label}
              </Text>
              <Text fontSize="20px" fontWeight="600" color={k.color} mt="2px">{k.val}</Text>
              <Text fontSize="11px" color="#7f8c9b">{k.sub}</Text>
            </Box>
          ))}
        </SimpleGrid>

        {/* Filters */}
        <SurgerySearchBar
          searchTerm={filters.search}
          onSearchChange={(val) => setFilters({ ...filters, search: val })}
          placeholder="Search by OT room name, code, type, location, or asset…"
          shownCount={rooms.length}
          totalCount={summary.total_ot_rooms}
          filters={
            <HStack spacing={2} flexWrap="wrap">
              <Box w="1px" h="20px" bg="#e8ecf1" />
              <Select
                variant="unstyled"
                fontSize="12px"
                color="#5f6b7a"
                w="130px"
                placeholder="All Locations"
                value={filters.location}
                onChange={(e) => setFilters({ ...filters, location: e.target.value })}
              >
                {filterOptions.locations.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </Select>
              <Box w="1px" h="20px" bg="#e8ecf1" />
              <Select
                variant="unstyled"
                fontSize="12px"
                color="#5f6b7a"
                w="120px"
                placeholder="All OT Types"
                value={filters.ot_type}
                onChange={(e) => setFilters({ ...filters, ot_type: e.target.value })}
              >
                {filterOptions.ot_types.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
              <Box w="1px" h="20px" bg="#e8ecf1" />
              <Select
                variant="unstyled"
                fontSize="12px"
                color="#5f6b7a"
                w="120px"
                placeholder="All Availability"
                value={filters.availability}
                onChange={(e) => setFilters({ ...filters, availability: e.target.value })}
              >
                {filterOptions.availability_statuses.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </Select>
              <Box w="1px" h="20px" bg="#e8ecf1" />
              <Select
                variant="unstyled"
                fontSize="12px"
                color="#5f6b7a"
                w="135px"
                placeholder="All Op. Status"
                value={filters.operational_status}
                onChange={(e) => setFilters({ ...filters, operational_status: e.target.value })}
              >
                {filterOptions.operational_statuses.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
              <Button {...BTN_OUTLINE} h="26px" px="10px" leftIcon={<RepeatIcon fontSize="10px" />} onClick={resetFilters}>
                Reset
              </Button>
            </HStack>
          }
        />

        {/* OT Rooms List Table */}
        <SurgeryTableContainer>
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th {...TH_STYLE} pl="16px">OT Room Name &amp; Code</Th>
                <Th {...TH_STYLE}>OT Type</Th>
                <Th {...TH_STYLE}>Location</Th>
                <Th {...TH_STYLE}>Configured Timings</Th>
                <Th {...TH_STYLE}>Availability</Th>
                <Th {...TH_STYLE}>Operational Status</Th>
                <Th {...TH_STYLE}>Associated Assets</Th>
                <Th {...TH_STYLE} textAlign="center">Details</Th>
              </Tr>
            </Thead>
                  <Tbody>
                    {loading ? (
                      <Tr>
                        <Td colSpan={8} textAlign="center" py={12}>
                          <Spinner size="lg" color="teal.500" />
                        </Td>
                      </Tr>
                    ) : rooms.length === 0 ? (
                      <Tr>
                        <Td colSpan={8} textAlign="center" py={12}>
                          <VStack spacing={2}>
                            <Text color="gray.500" fontWeight="medium">
                              No active rooms classified as &ldquo;Operation Theater&rdquo; found.
                            </Text>
                            <Text fontSize="xs" color="gray.400">
                              Classify an active room as &ldquo;Operation Theater&rdquo; in Room Master and it will appear here automatically.
                            </Text>
                          </VStack>
                        </Td>
                      </Tr>
                    ) : (
                      rooms.map((room) => (
                        <Tr
                          key={room.room_id}
                          _hover={{ bg: 'teal.50', cursor: 'pointer' }}
                          onClick={() => handleOpenRoomDetails(room)}
                        >
                          <Td py={3}>
                            <VStack align="start" spacing={0.5}>
                              <HStack spacing={2}>
                                <Badge colorScheme="blue" variant="subtle" fontSize="2xs">
                                  {room.room_code}
                                </Badge>
                                <Text fontWeight="semibold" color="gray.800" fontSize="sm">
                                  {room.room_name}
                                </Text>
                              </HStack>
                              <Text fontSize="xs" color="gray.500">
                                Room ID #{room.room_id} · Cap: {room.capacity ?? 0}
                              </Text>
                            </VStack>
                          </Td>

                          <Td py={3}>
                            <Badge colorScheme="teal" variant="subtle" px={2} py={0.5} borderRadius="md">
                              {room.ot_type}
                            </Badge>
                          </Td>

                          <Td py={3}>
                            <HStack spacing={1.5} fontSize="xs" color="gray.700">
                              <Icon as={FaMapMarkerAlt} color="gray.400" />
                              <Text>{room.location_display}</Text>
                            </HStack>
                          </Td>

                          <Td py={3}>
                            <VStack align="start" spacing={0.5}>
                              <HStack spacing={1.5} fontSize="xs" color="gray.800" fontWeight="medium">
                                <Icon as={FaClock} color="teal.500" />
                                <Text>{room.configured_timings}</Text>
                              </HStack>
                              <Text fontSize="2xs" color="gray.500">
                                Turnaround: {room.turnaround_minutes ?? 30} mins
                              </Text>
                            </VStack>
                          </Td>

                          <Td py={3}>
                            <Badge
                              colorScheme={AVAILABILITY_COLORS[room.availability_status] || 'gray'}
                              px={2.5}
                              py={0.5}
                              borderRadius="full"
                            >
                              {room.availability_status}
                            </Badge>
                          </Td>

                          <Td py={3}>
                            <Badge
                              colorScheme={OPERATIONAL_STATUS_COLORS[room.operational_status] || 'gray'}
                              variant="outline"
                              px={2}
                              py={0.5}
                            >
                              {room.operational_status}
                            </Badge>
                          </Td>

                          <Td py={3}>
                            {room.associated_assets_count > 0 ? (
                              <VStack align="start" spacing={1}>
                                <Wrap spacing={1}>
                                  {room.associated_assets.slice(0, 2).map((a, idx) => (
                                    <WrapItem key={`${a.source}-${a.asset_id}-${idx}`}>
                                      <Tag
                                        size="sm"
                                        colorScheme={a.is_under_maintenance ? 'red' : 'purple'}
                                        variant="subtle"
                                      >
                                        {a.asset_name} ({a.asset_code})
                                      </Tag>
                                    </WrapItem>
                                  ))}
                                  {room.associated_assets_count > 2 && (
                                    <WrapItem>
                                      <Tag size="sm" colorScheme="gray">
                                        +{room.associated_assets_count - 2} more
                                      </Tag>
                                    </WrapItem>
                                  )}
                                </Wrap>
                                {room.maintenance_alert_count > 0 && (
                                  <Badge colorScheme="red" fontSize="2xs">
                                    {room.maintenance_alert_count} under maintenance
                                  </Badge>
                                )}
                              </VStack>
                            ) : (
                              <Text fontSize="xs" color="gray.400">No assets assigned</Text>
                            )}
                          </Td>

                          <Td py={3} textAlign="center" onClick={(e) => e.stopPropagation()}>
                            <Button
                              size="xs"
                              leftIcon={<ViewIcon />}
                              colorScheme="teal"
                              variant="ghost"
                              onClick={() => handleOpenRoomDetails(room)}
                            >
                              Open
                            </Button>
                          </Td>
                        </Tr>
                      ))
                    )}
                  </Tbody>
                </Table>
              </SurgeryTableContainer>
        </VStack>

        {/* OT Room Details Modal */}
        <Modal isOpen={isOpen} onClose={onClose} size="4xl" scrollBehavior="inside">
          <ModalOverlay backdropFilter="blur(4px)" />
          <ModalContent>
            <ModalHeader bg="teal.600" color="white" borderTopRadius="md">
              <Flex justify="space-between" align="center" pr={6}>
                <HStack spacing={2}>
                  <Icon as={FaHospitalAlt} />
                  <Text>
                    {selectedRoomDetail
                      ? `${selectedRoomDetail.room_name} (${selectedRoomDetail.room_code})`
                      : 'Operation Theater Details'}
                  </Text>
                </HStack>
                {selectedRoomDetail && (
                  <Badge colorScheme={AVAILABILITY_COLORS[selectedRoomDetail.availability_status] || 'gray'}>
                    {selectedRoomDetail.availability_status}
                  </Badge>
                )}
              </Flex>
            </ModalHeader>
            <ModalCloseButton color="white" />

            <ModalBody py={6}>
              {detailLoading || !selectedRoomDetail ? (
                <Flex justify="center" align="center" py={12}>
                  <Spinner size="lg" color="teal.500" />
                </Flex>
              ) : (
                <VStack spacing={6} align="stretch">
                  {/* Existing Room Information & Location */}
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                    <Card variant="outline">
                      <CardHeader py={2.5} px={4} bg="gray.50" borderBottom="1px solid" borderColor="gray.100">
                        <Text fontWeight="bold" fontSize="xs" color="gray.600" textTransform="uppercase">
                          Room Information & Classification
                        </Text>
                      </CardHeader>
                      <CardBody px={4} py={3}>
                        <SimpleGrid columns={2} spacing={3} fontSize="sm">
                          <Box>
                            <Text fontSize="xs" color="gray.500">Room Name</Text>
                            <Text fontWeight="semibold">{selectedRoomDetail.room_name}</Text>
                          </Box>
                          <Box>
                            <Text fontSize="xs" color="gray.500">Room Code</Text>
                            <Text fontWeight="semibold">{selectedRoomDetail.room_code}</Text>
                          </Box>
                          <Box>
                            <Text fontSize="xs" color="gray.500">Classification</Text>
                            <Badge colorScheme="teal">{selectedRoomDetail.room_type}</Badge>
                          </Box>
                          <Box>
                            <Text fontSize="xs" color="gray.500">OT Sub-Type</Text>
                            <Badge colorScheme="purple">{selectedRoomDetail.ot_type}</Badge>
                          </Box>
                          <Box>
                            <Text fontSize="xs" color="gray.500">Capacity</Text>
                            <Text fontWeight="medium">{selectedRoomDetail.capacity ?? 0}</Text>
                          </Box>
                          <Box>
                            <Text fontSize="xs" color="gray.500">Room Status</Text>
                            <Badge colorScheme={selectedRoomDetail.status === 'Active' ? 'green' : 'red'}>
                              {selectedRoomDetail.status}
                            </Badge>
                          </Box>
                        </SimpleGrid>
                        {selectedRoomDetail.description && (
                          <Box mt={3} pt={2} borderTop="1px solid" borderColor="gray.100">
                            <Text fontSize="xs" color="gray.500">Description</Text>
                            <Text fontSize="xs" color="gray.700">{selectedRoomDetail.description}</Text>
                          </Box>
                        )}
                      </CardBody>
                    </Card>

                    <Card variant="outline">
                      <CardHeader py={2.5} px={4} bg="gray.50" borderBottom="1px solid" borderColor="gray.100">
                        <Text fontWeight="bold" fontSize="xs" color="gray.600" textTransform="uppercase">
                          Location, Timings & Operational Control
                        </Text>
                      </CardHeader>
                      <CardBody px={4} py={3}>
                        <VStack align="stretch" spacing={3} fontSize="sm">
                          <SimpleGrid columns={2} spacing={3}>
                            <Box>
                              <Text fontSize="xs" color="gray.500">Building</Text>
                              <Text fontWeight="semibold">{selectedRoomDetail.building_name || '—'}</Text>
                            </Box>
                            <Box>
                              <Text fontSize="xs" color="gray.500">Floor</Text>
                              <Text fontWeight="semibold">{selectedRoomDetail.floor_name || selectedRoomDetail.floor_code}</Text>
                            </Box>
                            <Box>
                              <Text fontSize="xs" color="gray.500">Ward / Placement</Text>
                              <Text fontWeight="medium">
                                {selectedRoomDetail.ward_name
                                  ? `${selectedRoomDetail.ward_name} (Ward)`
                                  : 'Floor Level'}
                              </Text>
                            </Box>
                            <Box>
                              <Text fontSize="xs" color="gray.500">Configured Timings</Text>
                              <Text fontWeight="semibold" color="teal.700">
                                {selectedRoomDetail.configured_timings}
                              </Text>
                              <Text fontSize="2xs" color="gray.500">
                                Buffer: {selectedRoomDetail.turnaround_minutes ?? 30} mins
                              </Text>
                            </Box>
                          </SimpleGrid>

                          <Divider />

                          <Flex justify="space-between" align="center" gap={3}>
                            <Box>
                              <Text fontSize="xs" color="gray.500">Operational Status</Text>
                              <Text fontSize="xs" color="gray.600">
                                Reflects immediately on Operation Dashboard
                              </Text>
                            </Box>
                            <Select
                              size="sm"
                              w="170px"
                              value={selectedRoomDetail.operational_status}
                              isDisabled={updatingStatus}
                              onChange={(e) =>
                                handleChangeOperationalStatus(selectedRoomDetail.room_id, e.target.value)
                              }
                            >
                              {filterOptions.operational_statuses.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </Select>
                          </Flex>
                        </VStack>
                      </CardBody>
                    </Card>
                  </SimpleGrid>

                  {/* Assigned Assets Section */}
                  <Box border="1px solid" borderColor="gray.200" borderRadius="md" overflow="hidden">
                    <Flex bg="gray.50" px={4} py={2.5} align="center" justify="space-between" borderBottom="1px solid" borderColor="gray.200" flexWrap="wrap" gap={2}>
                      <HStack spacing={2}>
                        <Icon as={FaTools} color="purple.600" />
                        <Text fontWeight="bold" fontSize="sm" color="gray.700">
                          Assigned Assets &amp; Equipment ({selectedRoomDetail.assigned_assets?.length || 0})
                        </Text>
                      </HStack>
                      <HStack spacing={2}>
                        <Button
                          size="xs"
                          variant="outline"
                          colorScheme="blue"
                          onClick={() => { onClose(); navigate('/inventory/assets'); }}
                        >
                          Allocate Asset
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          colorScheme="purple"
                          onClick={() => { onClose(); navigate('/inventory/assets/movement'); }}
                        >
                          Asset Transfers
                        </Button>
                      </HStack>
                    </Flex>
                    {selectedRoomDetail.assigned_assets?.length > 0 ? (
                      <Box overflowX="auto">
                        <Table size="sm" variant="simple">
                          <Thead>
                            <Tr>
                              <Th>Asset Name</Th>
                              <Th>Asset Code</Th>
                              <Th>Category</Th>
                              <Th>Current Location</Th>
                              <Th>Allocation Status</Th>
                              <Th>Operational Status</Th>
                              <Th>Maintenance Status</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {selectedRoomDetail.assigned_assets.map((asset, i) => (
                              <Tr key={`${asset.source}-${asset.asset_id}-${i}`}>
                                <Td fontSize="xs" fontWeight="semibold">
                                  <VStack align="start" spacing={0}>
                                    <Text>{asset.asset_name}</Text>
                                    {(asset.brand || asset.model || asset.serial_number) && (
                                      <Text fontSize="2xs" color="gray.500">
                                        {[asset.brand, asset.model, asset.serial_number].filter(Boolean).join(' · ')}
                                      </Text>
                                    )}
                                  </VStack>
                                </Td>
                                <Td fontSize="xs" fontWeight="medium">{asset.asset_code}</Td>
                                <Td fontSize="xs">{asset.category_name || 'Uncategorized'}</Td>
                                <Td fontSize="xs" color="gray.600">{asset.current_location_display}</Td>
                                <Td>
                                  <Badge colorScheme="purple" fontSize="2xs">
                                    {asset.allocation_status}
                                  </Badge>
                                </Td>
                                <Td>
                                  <Badge
                                    colorScheme={asset.is_disposed ? 'red' : asset.is_under_maintenance ? 'orange' : 'green'}
                                    fontSize="2xs"
                                  >
                                    {asset.operational_status}
                                  </Badge>
                                </Td>
                                <Td>
                                  <Badge
                                    colorScheme={asset.is_under_maintenance ? 'red' : 'green'}
                                    variant="subtle"
                                    fontSize="2xs"
                                  >
                                    {asset.maintenance_status}
                                  </Badge>
                                </Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </Box>
                    ) : (
                      <Box p={5} textAlign="center">
                        <Text fontSize="xs" color="gray.500">
                          No equipment or assets currently allocated to this room. Use Asset Management to assign equipment here.
                        </Text>
                      </Box>
                    )}
                  </Box>

                  {/* Required Equipment Configuration for this OT Room */}
                  {selectedRoomDetail.equipment_requirements?.length > 0 && (
                    <Box border="1px solid" borderColor="gray.200" borderRadius="md" overflow="hidden">
                      <Flex bg="gray.50" px={4} py={2.5} align="center" justify="space-between" borderBottom="1px solid" borderColor="gray.200">
                        <Text fontWeight="bold" fontSize="sm" color="gray.700">
                          Defined OT Equipment Requirements ({selectedRoomDetail.equipment_requirements.length})
                        </Text>
                        <Button size="xs" colorScheme="purple" variant="link" onClick={() => { onClose(); navigate('/ot-equipment'); }}>
                          Manage &amp; Check Availability
                        </Button>
                      </Flex>
                      <Table size="sm" variant="simple">
                        <Thead>
                          <Tr>
                            <Th>Requirement</Th>
                            <Th>Category / Item</Th>
                            <Th>Qty</Th>
                            <Th>Priority</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {selectedRoomDetail.equipment_requirements.map((reqRow) => (
                            <Tr key={reqRow.requirement_id}>
                              <Td fontSize="xs" fontWeight="medium">
                                {reqRow.equipment_label || reqRow.specific_asset_label || reqRow.item_name || reqRow.category_name}
                              </Td>
                              <Td fontSize="xs">{reqRow.category_name || reqRow.item_name || '—'}</Td>
                              <Td fontSize="xs">{reqRow.required_qty}</Td>
                              <Td>
                                <Badge colorScheme={reqRow.is_mandatory ? 'red' : 'blue'} fontSize="2xs">
                                  {reqRow.is_mandatory ? 'Mandatory' : 'Optional'}
                                </Badge>
                              </Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    </Box>
                  )}

                  {/* Recent Asset Transfer History involving this OT Room */}
                  <Box border="1px solid" borderColor="gray.200" borderRadius="md" overflow="hidden">
                    <Flex bg="gray.50" px={4} py={2.5} align="center" justify="space-between" borderBottom="1px solid" borderColor="gray.200">
                      <Text fontWeight="bold" fontSize="sm" color="gray.700">
                        Asset Transfer History Involving This OT ({selectedRoomDetail.transfer_history?.length || 0})
                      </Text>
                    </Flex>
                    {selectedRoomDetail.transfer_history?.length > 0 ? (
                      <Table size="sm" variant="simple">
                        <Thead>
                          <Tr>
                            <Th>Asset</Th>
                            <Th>Type</Th>
                            <Th>From Room</Th>
                            <Th>To Room</Th>
                            <Th>Date &amp; Reason</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {selectedRoomDetail.transfer_history.map((mv) => (
                            <Tr key={mv.movement_id}>
                              <Td fontSize="xs" fontWeight="medium">
                                {mv.asset_name} ({mv.asset_code})
                              </Td>
                              <Td>
                                <Badge colorScheme="blue" fontSize="2xs">{mv.movement_type}</Badge>
                              </Td>
                              <Td fontSize="xs">{mv.from_room_name || 'Store / Floor'}</Td>
                              <Td fontSize="xs">{mv.to_room_name || 'Store / Unassigned'}</Td>
                              <Td fontSize="xs" color="gray.600">
                                {mv.moved_on ? new Date(mv.moved_on).toLocaleString() : '—'}
                                {mv.reason ? ` · ${mv.reason}` : ''}
                              </Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    ) : (
                      <Box p={4} textAlign="center">
                        <Text fontSize="xs" color="gray.500">
                          No asset transfers recorded into or out of this OT room.
                        </Text>
                      </Box>
                    )}
                  </Box>

                  {/* Upcoming Surgery Bookings Section */}
                  <Box border="1px solid" borderColor="gray.200" borderRadius="md" overflow="hidden">
                    <Flex bg="gray.50" px={4} py={2.5} align="center" justify="space-between" borderBottom="1px solid" borderColor="gray.200">
                      <HStack spacing={2}>
                        <Icon as={FaCalendarAlt} color="teal.600" />
                        <Text fontWeight="bold" fontSize="sm" color="gray.700">
                          Upcoming Surgery Bookings ({selectedRoomDetail.upcoming_bookings?.length || 0})
                        </Text>
                      </HStack>
                    </Flex>
                    {selectedRoomDetail.upcoming_bookings?.length > 0 ? (
                      <Table size="sm" variant="simple">
                        <Thead>
                          <Tr>
                            <Th>Schedule Window</Th>
                            <Th>Surgery</Th>
                            <Th>Patient</Th>
                            <Th>Priority</Th>
                            <Th>Status</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {selectedRoomDetail.upcoming_bookings.map((bk) => (
                            <Tr key={bk.schedule_id}>
                              <Td fontSize="xs">
                                {new Date(bk.scheduled_start_time).toLocaleString()} –{' '}
                                {new Date(bk.scheduled_end_time).toLocaleTimeString()}
                              </Td>
                              <Td fontSize="xs" fontWeight="semibold">
                                <HStack spacing={1.5}>
                                  <Icon as={FaProcedures} color="teal.500" />
                                  <Text>{bk.surgery_name || `Order #${bk.order_id}`}</Text>
                                </HStack>
                              </Td>
                              <Td fontSize="xs">
                                {bk.patient_name || `Patient #${bk.patient_id}`}
                                {bk.umr_no ? ` (${bk.umr_no})` : ''}
                              </Td>
                              <Td>
                                <Badge colorScheme={bk.priority === 'Emergency' ? 'red' : 'blue'} fontSize="2xs">
                                  {bk.priority || 'Routine'}
                                </Badge>
                              </Td>
                              <Td>
                                <Badge colorScheme="teal" fontSize="2xs">{bk.schedule_status}</Badge>
                              </Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    ) : (
                      <Box p={5} textAlign="center">
                        <Text fontSize="xs" color="gray.500">
                          No upcoming surgery bookings scheduled for this Operation Theater.
                        </Text>
                      </Box>
                    )}
                  </Box>
                </VStack>
              )}
            </ModalBody>

            <ModalFooter borderTop="1px solid" borderColor="#e8ecf1">
              <Button variant="outline" borderColor="#e8ecf1" color="#5f6b7a" mr={3} size="sm" borderRadius="6px" onClick={() => { onClose(); navigate('/rooms-master'); }}>
                Edit in Room Master
              </Button>
              <Button bg="#1a73e8" color="white" _hover={{ bg: '#1557b0' }} size="sm" borderRadius="6px" onClick={onClose}>
                Close
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
    </Box>
  );
};

export default OperationDataDashboard;
