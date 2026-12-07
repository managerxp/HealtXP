// SurgeryScheduling.jsx
import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Button,
  useDisclosure,
  Grid,
  GridItem,
  Card,
  CardHeader,
  CardBody,
  Text,
  Badge,
  HStack,
  VStack,
  Select,
  Input,
  InputGroup,
  InputLeftElement,
  Spinner,
  Alert,
  AlertIcon,
  useToast,
  Flex,
  IconButton,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Textarea,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Divider,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Switch,
  Stack
} from '@chakra-ui/react';
import { 
  SearchIcon, 
  AddIcon, 
  CalendarIcon, 
  TimeIcon, 
  ViewIcon, 
  EditIcon,
  DeleteIcon 
} from '@chakra-ui/icons';
import { surgeryService } from '../components/examination/surgeryService';

const BaseUrl = import .meta.env.VITE_API_URL;

const SurgeryScheduling = () => {
  // State management
  const [surgeries, setSurgeries] = useState([]);
  const [filteredSurgeries, setFilteredSurgeries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedSurgery, setSelectedSurgery] = useState(null);
  const [activeView, setActiveView] = useState('list'); // 'list', 'create', 'details', 'edit'
  const [filters, setFilters] = useState({
    status: '',
    surgeon_id: '',
    patient_id: '',
    start_date: '',
    end_date: ''
  });

  // New state for dropdown data
  const [doctors, setDoctors] = useState([]);
  const [caseSheets, setCaseSheets] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [rooms, setRooms] = useState([]);

  // Form states
  const [surgeryForm, setSurgeryForm] = useState({
    patient_id: '',
    casesheet_id: '',
    procedure_type: '',
    procedure_name: '',
    procedure_details: '',
    priority: 'normal',
    scheduled_date: '',
    scheduled_time: '',
    duration_minutes: '',
    surgeon_id: '',
    anesthetist_id: '',
    building_id: '',
    floor_id: '',
    room_id: '',
    complications: '',
    notes: '',
    created_by: ''
  });

  const [updateForm, setUpdateForm] = useState({});

  const toast = useToast();

  // Fetch initial data on component mount
  useEffect(() => {
    fetchInitialData();
  }, []);

  // Filter surgeries when filters or surgeries change
  useEffect(() => {
    filterSurgeries();
  }, [surgeries, filters]);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      await Promise.all([
        fetchSurgeries(),
        fetchDoctors(),
        fetchCaseSheets(),
        fetchBuildings()
      ]);
    } catch (err) {
      setError('Failed to fetch initial data');
      console.error('Error fetching initial data:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSurgeries = async () => {
    try {
      const response = await surgeryService.getAllSurgeries();
      if (response.success) {
        setSurgeries(response.data);
      } else {
        throw new Error(response.message);
      }
    } catch (err) {
      setError('Failed to fetch surgeries');
      console.error('Error fetching surgeries:', err);
    }
  };

  const fetchDoctors = async () => {
    try {
      const response = await fetch(`${BaseUrl}/employees/doctors/all`);
      const data = await response.json();
      
      // Check if response is successful based on status code
      if (!response.ok) {
        throw new Error(data.message || 'Failed to fetch doctors');
      }
      
      // Use the correct property name from the API response
      if (data && data.doctors) {
        setDoctors(data.doctors);
      } else if (Array.isArray(data)) {
        // If the API directly returns an array
        setDoctors(data);
      } else {
        console.warn('Unexpected doctors API response structure:', data);
        setDoctors([]);
      }
    } catch (err) {
      console.error('Error fetching doctors:', err);
      toast({
        title: 'Failed to fetch doctors',
        description: err.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setDoctors([]); // Set empty array on error
    }
  };

  const fetchCaseSheets = async () => {
    try {
      const response = await fetch(`${BaseUrl}/casesheets`);
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || 'Failed to fetch case sheets');
      }
      
      // Case sheets API uses 'data' property
      if (data && data.data) {
        setCaseSheets(data.data);
      } else if (Array.isArray(data)) {
        setCaseSheets(data);
      } else {
        console.warn('Unexpected case sheets API response structure:', data);
        setCaseSheets([]);
      }
    } catch (err) {
      console.error('Error fetching case sheets:', err);
      toast({
        title: 'Failed to fetch case sheets',
        description: err.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setCaseSheets([]);
    }
  };

  const fetchBuildings = async () => {
    try {
      const response = await fetch(`${BaseUrl}/building-master`);
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || 'Failed to fetch buildings');
      }
      
      // Use the correct property name from the API response
      if (data && data.buildings) {
        setBuildings(data.buildings);
      } else if (Array.isArray(data)) {
        setBuildings(data);
      } else {
        console.warn('Unexpected buildings API response structure:', data);
        setBuildings([]);
      }
    } catch (err) {
      console.error('Error fetching buildings:', err);
      toast({
        title: 'Failed to fetch buildings',
        description: err.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setBuildings([]);
    }
  };

  const fetchFloors = async (buildingId) => {
    try {
      if (!buildingId) {
        setFloors([]);
        setRooms([]);
        return;
      }
      
      const response = await fetch(`${BaseUrl}/floor-master/floors/${buildingId}`);
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || 'Failed to fetch floors');
      }
      
      // Check for different possible response structures
      if (data && data.floors) {
        setFloors(data.floors);
      } else if (data && data.data) {
        setFloors(data.data);
      } else if (Array.isArray(data)) {
        setFloors(data);
      } else {
        console.warn('Unexpected floors API response structure:', data);
        setFloors([]);
      }
    } catch (err) {
      console.error('Error fetching floors:', err);
      toast({
        title: 'Failed to fetch floors',
        description: err.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setFloors([]);
    }
  };

  const fetchRooms = async (floorCode) => {
    try {
      if (!floorCode) {
        setRooms([]);
        return;
      }
      
      const response = await fetch(`${BaseUrl}/rooms-master/floor/${floorCode}`);
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || 'Failed to fetch rooms');
      }
      
      // The rooms API returns an array directly
      if (Array.isArray(data)) {
        setRooms(data);
      } else if (data && data.rooms) {
        setRooms(data.rooms);
      } else if (data && data.data) {
        setRooms(data.data);
      } else {
        console.warn('Unexpected rooms API response structure:', data);
        setRooms([]);
      }
    } catch (err) {
      console.error('Error fetching rooms:', err);
      toast({
        title: 'Failed to fetch rooms',
        description: err.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      setRooms([]);
    }
  };

  const filterSurgeries = () => {
    let filtered = surgeries;

    if (filters.status) {
      filtered = filtered.filter(surgery => surgery.status === filters.status);
    }

    if (filters.surgeon_id) {
      filtered = filtered.filter(surgery => surgery.surgeon_id === filters.surgeon_id);
    }

    if (filters.patient_id) {
      filtered = filtered.filter(surgery => 
        surgery.patient_id.toString().includes(filters.patient_id) ||
        `${surgery.patient_first_name} ${surgery.patient_last_name}`.toLowerCase().includes(filters.patient_id.toLowerCase())
      );
    }

    if (filters.start_date) {
      filtered = filtered.filter(surgery => surgery.scheduled_date >= filters.start_date);
    }

    if (filters.end_date) {
      filtered = filtered.filter(surgery => surgery.scheduled_date <= filters.end_date);
    }

    setFilteredSurgeries(filtered);
  };

  // Handle case sheet selection - automatically set patient_id
  const handleCaseSheetChange = (casesheetId) => {
    const selectedCaseSheet = caseSheets.find(cs => cs.casesheet_id == casesheetId);
    if (selectedCaseSheet) {
      setSurgeryForm({
        ...surgeryForm,
        casesheet_id: casesheetId,
        patient_id: selectedCaseSheet.patient_id
      });
    }
  };

  const handleCreateSurgery = async (e) => {
    e.preventDefault();
    
    if (!surgeryForm.patient_id || !surgeryForm.procedure_name || 
        !surgeryForm.scheduled_date || !surgeryForm.scheduled_time || !surgeryForm.surgeon_id) {
      toast({
        title: 'Missing required fields',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setLoading(true);
      const response = await surgeryService.createSurgery(surgeryForm);
      if (response.success) {
        toast({
          title: 'Surgery scheduled successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        setSurgeryForm({
          patient_id: '',
          casesheet_id: '',
          procedure_type: '',
          procedure_name: '',
          procedure_details: '',
          priority: 'normal',
          scheduled_date: '',
          scheduled_time: '',
          duration_minutes: '',
          surgeon_id: '',
          anesthetist_id: '',
          building_id: '',
          floor_id: '',
          room_id: '',
          complications: '',
          notes: '',
          created_by: ''
        });
        setActiveView('list');
        fetchSurgeries();
      } else {
        throw new Error(response.message);
      }
    } catch (err) {
      toast({
        title: 'Failed to schedule surgery',
        description: err.message,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateSurgery = async () => {
    try {
      setLoading(true);
      const response = await surgeryService.updateSurgery(selectedSurgery.surgery_id, updateForm);
      if (response.success) {
        toast({
          title: 'Surgery updated successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        setUpdateForm({});
        setActiveView('details');
        fetchSurgeries();
      } else {
        throw new Error(response.message);
      }
    } catch (err) {
      toast({
        title: 'Failed to update surgery',
        description: err.message,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSurgery = async (surgeryId) => {
    if (!window.confirm('Are you sure you want to delete this surgery?')) {
      return;
    }

    try {
      setLoading(true);
      const response = await surgeryService.deleteSurgery(surgeryId);
      if (response.success) {
        toast({
          title: 'Surgery deleted successfully',
          status: 'success',
          duration: 3000,
          isClosable: true,
        });
        fetchSurgeries();
      } else {
        throw new Error(response.message);
      }
    } catch (err) {
      toast({
        title: 'Failed to delete surgery',
        description: err.message,
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      scheduled: 'blue',
      'in-progress': 'yellow',
      completed: 'green',
      cancelled: 'red',
      postponed: 'orange'
    };
    return colors[status] || 'gray';
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString();
  };

  // Handle building selection
  const handleBuildingChange = (buildingId) => {
    setSurgeryForm({
      ...surgeryForm,
      building_id: buildingId,
      floor_id: '',
      room_id: ''
    });
    fetchFloors(buildingId);
  };

  // Handle floor selection
  const handleFloorChange = (floorId) => {
    const selectedFloor = floors.find(floor => floor.floor_id == floorId);
    setSurgeryForm({
      ...surgeryForm,
      floor_id: floorId,
      room_id: ''
    });
    if (selectedFloor) {
      fetchRooms(selectedFloor.floor_code);
    }
  };

  // Render different views based on activeView state
  const renderView = () => {
    switch (activeView) {
      case 'create':
        return renderCreateView();
      case 'details':
        return renderDetailsView();
      case 'edit':
        return renderEditView();
      default:
        return renderListView();
    }
  };

  const renderListView = () => (
    <VStack spacing={6} align="stretch">
      {/* Filters */}
      <Card>
        <CardBody>
          <Grid templateColumns="repeat(auto-fit, minmax(200px, 1fr))" gap={4}>
            <GridItem>
              <Select
                placeholder="Filter by Status"
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              >
                <option value="scheduled">Scheduled</option>
                <option value="in-progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
                <option value="postponed">Postponed</option>
              </Select>
            </GridItem>
            <GridItem>
              <Input
                placeholder="Search Patient"
                value={filters.patient_id}
                onChange={(e) => setFilters({ ...filters, patient_id: e.target.value })}
              />
            </GridItem>
            <GridItem>
              <Input
                type="date"
                placeholder="Start Date"
                value={filters.start_date}
                onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
              />
            </GridItem>
            <GridItem>
              <Input
                type="date"
                placeholder="End Date"
                value={filters.end_date}
                onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
              />
            </GridItem>
          </Grid>
        </CardBody>
      </Card>

      {/* Surgery List */}
      <Card>
        <CardHeader>
          <Flex justify="space-between" align="center">
            <Heading size="md">Scheduled Surgeries ({filteredSurgeries.length})</Heading>
            <HStack>
              <Text fontSize="sm" color="gray.600">
                Showing {filteredSurgeries.length} of {surgeries.length} surgeries
              </Text>
            </HStack>
          </Flex>
        </CardHeader>
        <CardBody>
          {loading ? (
            <Flex justify="center" py={8}>
              <Spinner size="xl" color="blue.500" />
            </Flex>
          ) : filteredSurgeries.length === 0 ? (
            <Text textAlign="center" color="gray.500" py={8}>
              No surgeries found
            </Text>
          ) : (
            <Table variant="simple">
              <Thead>
                <Tr>
                  <Th>Procedure</Th>
                  <Th>Patient</Th>
                  <Th>Date & Time</Th>
                  <Th>Surgeon</Th>
                  <Th>Status</Th>
                  <Th>Priority</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {filteredSurgeries.map((surgery) => (
                  <Tr key={surgery.surgery_id} _hover={{ bg: 'gray.50' }}>
                    <Td>
                      <VStack align="start" spacing={1}>
                        <Text fontWeight="medium">{surgery.procedure_name}</Text>
                        <Text fontSize="sm" color="gray.600">
                          {surgery.procedure_type}
                        </Text>
                      </VStack>
                    </Td>
                    <Td>
                      <Text>{surgery.patient_first_name} {surgery.patient_last_name}</Text>
                      <Text fontSize="sm" color="gray.600">
                        ID: {surgery.patient_id}
                      </Text>
                    </Td>
                    <Td>
                      <VStack align="start" spacing={1}>
                        <HStack>
                          <CalendarIcon color="blue.500" size="sm" />
                          <Text fontSize="sm">{formatDate(surgery.scheduled_date)}</Text>
                        </HStack>
                        <HStack>
                          <TimeIcon color="blue.500" size="sm" />
                          <Text fontSize="sm">{surgery.scheduled_time}</Text>
                        </HStack>
                      </VStack>
                    </Td>
                    <Td>
                      <Text fontSize="sm">
                        Dr. {surgery.surgeon_first_name} {surgery.surgeon_last_name}
                      </Text>
                    </Td>
                    <Td>
                      <Badge colorScheme={getStatusColor(surgery.status)}>
                        {surgery.status?.toUpperCase()}
                      </Badge>
                    </Td>
                    <Td>
                      <Badge colorScheme={surgery.priority === 'high' ? 'red' : 'blue'}>
                        {surgery.priority?.toUpperCase()}
                      </Badge>
                    </Td>
                    <Td>
                      <HStack spacing={2}>
                        <IconButton
                          icon={<ViewIcon />}
                          size="sm"
                          colorScheme="blue"
                          variant="outline"
                          onClick={() => {
                            setSelectedSurgery(surgery);
                            setActiveView('details');
                          }}
                          aria-label="View details"
                        />
                        <IconButton
                          icon={<EditIcon />}
                          size="sm"
                          colorScheme="green"
                          variant="outline"
                          onClick={() => {
                            setSelectedSurgery(surgery);
                            setActiveView('edit');
                          }}
                          aria-label="Edit surgery"
                        />
                        <IconButton
                          icon={<DeleteIcon />}
                          size="sm"
                          colorScheme="red"
                          variant="outline"
                          onClick={() => handleDeleteSurgery(surgery.surgery_id)}
                          aria-label="Delete surgery"
                        />
                      </HStack>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </VStack>
  );

  const renderCreateView = () => (
    <Card>
      <CardHeader>
        <Flex justify="space-between" align="center">
          <Heading size="md">Schedule New Surgery</Heading>
          <Button variant="outline" onClick={() => setActiveView('list')}>
            Back to List
          </Button>
        </Flex>
      </CardHeader>
      <CardBody>
        <form onSubmit={handleCreateSurgery}>
          <Grid templateColumns="repeat(2, 1fr)" gap={6}>
            {/* Case Sheet Selection - Automatically sets patient_id */}
            <GridItem colSpan={2}>
              <FormControl isRequired>
                <FormLabel>Select Case Sheet</FormLabel>
                <Select
                  value={surgeryForm.casesheet_id}
                  onChange={(e) => handleCaseSheetChange(e.target.value)}
                  placeholder="Select case sheet"
                >
                  {caseSheets.map((caseSheet) => (
                    <option key={caseSheet.casesheet_id} value={caseSheet.casesheet_id}>
                      Case #{caseSheet.casesheet_id} - {caseSheet.first_name} {caseSheet.last_name} 
                      {caseSheet.chief_complaint && ` - ${caseSheet.chief_complaint}`}
                    </option>
                  ))}
                </Select>
              </FormControl>
            </GridItem>

            {/* Automatically display selected patient info */}
            {surgeryForm.patient_id && (
              <GridItem colSpan={2}>
                <Card variant="outline" bg="blue.50">
                  <CardBody>
                    <Text fontWeight="bold">Selected Patient:</Text>
                    <Text>
                      {caseSheets.find(cs => cs.patient_id == surgeryForm.patient_id)?.first_name} 
                      {' '}
                      {caseSheets.find(cs => cs.patient_id == surgeryForm.patient_id)?.last_name}
                      {' '}
                      (Patient ID: {surgeryForm.patient_id})
                    </Text>
                  </CardBody>
                </Card>
              </GridItem>
            )}

            <GridItem>
              <FormControl>
                <FormLabel>Procedure Type</FormLabel>
                <Input
                  value={surgeryForm.procedure_type}
                  onChange={(e) => setSurgeryForm({...surgeryForm, procedure_type: e.target.value})}
                  placeholder="Procedure type"
                />
              </FormControl>
            </GridItem>

            <GridItem colSpan={2}>
              <FormControl isRequired>
                <FormLabel>Procedure Name</FormLabel>
                <Input
                  value={surgeryForm.procedure_name}
                  onChange={(e) => setSurgeryForm({...surgeryForm, procedure_name: e.target.value})}
                  placeholder="Enter procedure name"
                />
              </FormControl>
            </GridItem>

            <GridItem colSpan={2}>
              <FormControl>
                <FormLabel>Procedure Details</FormLabel>
                <Textarea
                  value={surgeryForm.procedure_details}
                  onChange={(e) => setSurgeryForm({...surgeryForm, procedure_details: e.target.value})}
                  placeholder="Detailed description of the procedure"
                />
              </FormControl>
            </GridItem>

            {/* Schedule Section */}
            <GridItem>
              <FormControl>
                <FormLabel>Priority</FormLabel>
                <Select
                  value={surgeryForm.priority}
                  onChange={(e) => setSurgeryForm({...surgeryForm, priority: e.target.value})}
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="emergency">Emergency</option>
                </Select>
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl isRequired>
                <FormLabel>Scheduled Date</FormLabel>
                <Input
                  type="date"
                  value={surgeryForm.scheduled_date}
                  onChange={(e) => setSurgeryForm({...surgeryForm, scheduled_date: e.target.value})}
                />
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl isRequired>
                <FormLabel>Scheduled Time</FormLabel>
                <Input
                  type="time"
                  value={surgeryForm.scheduled_time}
                  onChange={(e) => setSurgeryForm({...surgeryForm, scheduled_time: e.target.value})}
                />
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel>Duration (minutes)</FormLabel>
                <Input
                  type="number"
                  value={surgeryForm.duration_minutes}
                  onChange={(e) => setSurgeryForm({...surgeryForm, duration_minutes: e.target.value})}
                  placeholder="Estimated duration"
                />
              </FormControl>
            </GridItem>

            {/* Medical Team - Both use same doctors API */}
            <GridItem>
              <FormControl isRequired>
                <FormLabel>Surgeon</FormLabel>
                <Select
                  value={surgeryForm.surgeon_id}
                  onChange={(e) => setSurgeryForm({...surgeryForm, surgeon_id: e.target.value})}
                  placeholder="Select surgeon"
                >
                  {doctors.map((doctor) => (
                    <option key={doctor.employee_id} value={doctor.employee_id}>
                      Dr. {doctor.first_name} {doctor.last_name} - {doctor.specialization}
                    </option>
                  ))}
                </Select>
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel>Anesthetist</FormLabel>
                <Select
                  value={surgeryForm.anesthetist_id}
                  onChange={(e) => setSurgeryForm({...surgeryForm, anesthetist_id: e.target.value})}
                  placeholder="Select anesthetist"
                >
                  <option value="">Select anesthetist (Optional)</option>
                  {doctors.map((doctor) => (
                    <option key={doctor.employee_id} value={doctor.employee_id}>
                      Dr. {doctor.first_name} {doctor.last_name} - {doctor.specialization}
                    </option>
                  ))}
                </Select>
              </FormControl>
            </GridItem>

            {/* Location Selection */}
            <GridItem>
              <FormControl>
                <FormLabel>Building</FormLabel>
                <Select
                  value={surgeryForm.building_id}
                  onChange={(e) => handleBuildingChange(e.target.value)}
                  placeholder="Select building"
                >
                  {buildings.map((building) => (
                    <option key={building.building_id} value={building.building_id}>
                      {building.building_name}
                    </option>
                  ))}
                </Select>
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel>Floor</FormLabel>
                <Select
                  value={surgeryForm.floor_id}
                  onChange={(e) => handleFloorChange(e.target.value)}
                  placeholder="Select floor"
                  disabled={!surgeryForm.building_id}
                >
                  {floors.map((floor) => (
                    <option key={floor.floor_id} value={floor.floor_id}>
                      {floor.floor_name} ({floor.floor_code})
                    </option>
                  ))}
                </Select>
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel>Room</FormLabel>
                <Select
                  value={surgeryForm.room_id}
                  onChange={(e) => setSurgeryForm({...surgeryForm, room_id: e.target.value})}
                  placeholder="Select room"
                  disabled={!surgeryForm.floor_id}
                >
                  {rooms.map((room) => (
                    <option key={room.room_id} value={room.room_id}>
                      {room.room_name} ({room.room_code})
                    </option>
                  ))}
                </Select>
              </FormControl>
            </GridItem>

            {/* Notes */}
            <GridItem colSpan={2}>
              <FormControl>
                <FormLabel>Complications</FormLabel>
                <Textarea
                  value={surgeryForm.complications}
                  onChange={(e) => setSurgeryForm({...surgeryForm, complications: e.target.value})}
                  placeholder="Complications and notes"
                />
              </FormControl>
            </GridItem>

            <GridItem colSpan={2}>
              <FormControl>
                <FormLabel>Additional Notes</FormLabel>
                <Textarea
                  value={surgeryForm.notes}
                  onChange={(e) => setSurgeryForm({...surgeryForm, notes: e.target.value})}
                  placeholder="Any additional notes"
                />
              </FormControl>
            </GridItem>
          </Grid>

          <Flex justify="flex-end" gap={4} mt={6}>
            <Button variant="outline" onClick={() => setActiveView('list')}>
              Cancel
            </Button>
            <Button
              colorScheme="blue"
              type="submit"
              isLoading={loading}
              loadingText="Scheduling..."
            >
              Schedule Surgery
            </Button>
          </Flex>
        </form>
      </CardBody>
    </Card>
  );

  const renderDetailsView = () => {
    if (!selectedSurgery) return null;

    return (
      <Card>
        <CardHeader>
          <Flex justify="space-between" align="center">
            <HStack>
              <Heading size="md">Surgery Details</Heading>
              <Badge colorScheme={getStatusColor(selectedSurgery.status)}>
                {selectedSurgery.status?.toUpperCase()}
              </Badge>
            </HStack>
            <HStack>
              <Button
                leftIcon={<EditIcon />}
                colorScheme="blue"
                variant="outline"
                onClick={() => setActiveView('edit')}
              >
                Edit
              </Button>
              <Button variant="outline" onClick={() => setActiveView('list')}>
                Back to List
              </Button>
            </HStack>
          </Flex>
        </CardHeader>
        <CardBody>
          <Grid templateColumns="repeat(2, 1fr)" gap={6}>
            {/* Procedure Information */}
            <GridItem>
              <VStack align="start" spacing={4}>
                <Text fontWeight="bold" fontSize="lg">Procedure Information</Text>
                <VStack align="start" spacing={2}>
                  <Text><strong>Name:</strong> {selectedSurgery.procedure_name}</Text>
                  <Text><strong>Type:</strong> {selectedSurgery.procedure_type || 'N/A'}</Text>
                  <Text><strong>Priority:</strong> 
                    <Badge ml={2} colorScheme={selectedSurgery.priority === 'high' ? 'red' : 'blue'}>
                      {selectedSurgery.priority?.toUpperCase()}
                    </Badge>
                  </Text>
                  {selectedSurgery.procedure_details && (
                    <Text><strong>Details:</strong> {selectedSurgery.procedure_details}</Text>
                  )}
                </VStack>
              </VStack>
            </GridItem>

            {/* Schedule Information */}
            <GridItem>
              <VStack align="start" spacing={4}>
                <Text fontWeight="bold" fontSize="lg">Schedule</Text>
                <VStack align="start" spacing={2}>
                  <Text><strong>Date:</strong> {formatDate(selectedSurgery.scheduled_date)}</Text>
                  <Text><strong>Time:</strong> {selectedSurgery.scheduled_time}</Text>
                  <Text><strong>Duration:</strong> {selectedSurgery.duration_minutes || 'N/A'} minutes</Text>
                </VStack>
              </VStack>
            </GridItem>

            {/* Patient Information */}
            <GridItem>
              <VStack align="start" spacing={4}>
                <Text fontWeight="bold" fontSize="lg">Patient Information</Text>
                <VStack align="start" spacing={2}>
                  <Text><strong>Name:</strong> {selectedSurgery.patient_first_name} {selectedSurgery.patient_last_name}</Text>
                  <Text><strong>Patient ID:</strong> {selectedSurgery.patient_id}</Text>
                  <Text><strong>Case Sheet ID:</strong> {selectedSurgery.casesheet_id || 'N/A'}</Text>
                  <Text><strong>DOB:</strong> {selectedSurgery.patient_dob ? formatDate(selectedSurgery.patient_dob) : 'N/A'}</Text>
                  <Text><strong>Gender:</strong> {selectedSurgery.patient_gender || 'N/A'}</Text>
                </VStack>
              </VStack>
            </GridItem>

            {/* Medical Team */}
            <GridItem>
              <VStack align="start" spacing={4}>
                <Text fontWeight="bold" fontSize="lg">Medical Team</Text>
                <VStack align="start" spacing={2}>
                  <Text><strong>Surgeon:</strong> Dr. {selectedSurgery.surgeon_first_name} {selectedSurgery.surgeon_last_name}</Text>
                  <Text><strong>Designation:</strong> {selectedSurgery.surgeon_designation || 'N/A'}</Text>
                  {selectedSurgery.anesthetist_first_name && (
                    <>
                      <Text><strong>Anesthetist:</strong> Dr. {selectedSurgery.anesthetist_first_name} {selectedSurgery.anesthetist_last_name}</Text>
                      <Text><strong>Designation:</strong> {selectedSurgery.anesthetist_designation || 'N/A'}</Text>
                    </>
                  )}
                </VStack>
              </VStack>
            </GridItem>

            {/* Location */}
            <GridItem>
              <VStack align="start" spacing={4}>
                <Text fontWeight="bold" fontSize="lg">Location</Text>
                <VStack align="start" spacing={2}>
                  <Text><strong>Room:</strong> {selectedSurgery.room_name || 'N/A'} ({selectedSurgery.room_code || 'N/A'})</Text>
                  {selectedSurgery.ward_name && (
                    <Text><strong>Ward:</strong> {selectedSurgery.ward_name}</Text>
                  )}
                  {selectedSurgery.building_name && (
                    <Text><strong>Building:</strong> {selectedSurgery.building_name}</Text>
                  )}
                </VStack>
              </VStack>
            </GridItem>

            {/* Notes Section */}
            <GridItem colSpan={2}>
              <VStack align="start" spacing={4}>
                <Text fontWeight="bold" fontSize="lg">Notes</Text>
                <Grid templateColumns="repeat(2, 1fr)" gap={6} w="100%">
                  {selectedSurgery.complications && (
                    <GridItem>
                      <Text fontWeight="medium">Pre-operative Notes:</Text>
                      <Text mt={2}>{selectedSurgery.complications}</Text>
                    </GridItem>
                  )}
                  {selectedSurgery.notes && (
                    <GridItem>
                      <Text fontWeight="medium">Additional Notes:</Text>
                      <Text mt={2}>{selectedSurgery.notes}</Text>
                    </GridItem>
                  )}
                </Grid>
              </VStack>
            </GridItem>
          </Grid>
        </CardBody>
      </Card>
    );
  };

  const renderEditView = () => {
    if (!selectedSurgery) return null;

    return (
      <Card>
        <CardHeader>
          <Flex justify="space-between" align="center">
            <Heading size="md">Edit Surgery</Heading>
            <Button variant="outline" onClick={() => setActiveView('details')}>
              Back to Details
            </Button>
          </Flex>
        </CardHeader>
        <CardBody>
          <Grid templateColumns="repeat(2, 1fr)" gap={6}>
            <GridItem>
              <FormControl>
                <FormLabel>Status</FormLabel>
                <Select
                  value={updateForm.status || selectedSurgery.status}
                  onChange={(e) => setUpdateForm({...updateForm, status: e.target.value})}
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="in-progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="postponed">Postponed</option>
                </Select>
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel>Priority</FormLabel>
                <Select
                  value={updateForm.priority || selectedSurgery.priority}
                  onChange={(e) => setUpdateForm({...updateForm, priority: e.target.value})}
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="emergency">Emergency</option>
                </Select>
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel>Scheduled Date</FormLabel>
                <Input
                  type="date"
                  value={updateForm.scheduled_date || selectedSurgery.scheduled_date}
                  onChange={(e) => setUpdateForm({...updateForm, scheduled_date: e.target.value})}
                />
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel>Scheduled Time</FormLabel>
                <Input
                  type="time"
                  value={updateForm.scheduled_time || selectedSurgery.scheduled_time}
                  onChange={(e) => setUpdateForm({...updateForm, scheduled_time: e.target.value})}
                />
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel>Duration (minutes)</FormLabel>
                <Input
                  type="number"
                  value={updateForm.duration_minutes || selectedSurgery.duration_minutes || ''}
                  onChange={(e) => setUpdateForm({...updateForm, duration_minutes: e.target.value})}
                />
              </FormControl>
            </GridItem>

            <GridItem>
              <FormControl>
                <FormLabel>Room ID</FormLabel>
                <Input
                  value={updateForm.room_id || selectedSurgery.room_id || ''}
                  onChange={(e) => setUpdateForm({...updateForm, room_id: e.target.value})}
                />
              </FormControl>
            </GridItem>

            <GridItem colSpan={2}>
              <FormControl>
                <FormLabel>Additional Notes</FormLabel>
                <Textarea
                  value={updateForm.notes || selectedSurgery.notes || ''}
                  onChange={(e) => setUpdateForm({...updateForm, notes: e.target.value})}
                  placeholder="Additional notes"
                />
              </FormControl>
            </GridItem>
          </Grid>

          <Flex justify="flex-end" gap={4} mt={6}>
            <Button variant="outline" onClick={() => setActiveView('details')}>
              Cancel
            </Button>
            <Button
              colorScheme="blue"
              onClick={handleUpdateSurgery}
              isLoading={loading}
            >
              Update Surgery
            </Button>
          </Flex>
        </CardBody>
      </Card>
    );
  };

  return (
    <Container maxW="container.xl" py={8}>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Flex justify="space-between" align="center">
          <VStack align="start">
            <Heading size="xl" color="blue.700">
              Surgery Scheduling
            </Heading>
            <Text color="gray.600">
              Manage and schedule surgical procedures
            </Text>
          </VStack>
          
          {activeView === 'list' && (
            <Button
              leftIcon={<AddIcon />}
              colorScheme="blue"
              size="lg"
              onClick={() => setActiveView('create')}
            >
              Schedule New Surgery
            </Button>
          )}
        </Flex>

        {/* Error Alert */}
        {error && (
          <Alert status="error">
            <AlertIcon />
            {error}
          </Alert>
        )}

        {/* Main Content */}
        {renderView()}
      </VStack>
    </Container>
  );
};

export default SurgeryScheduling;