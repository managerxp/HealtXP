import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Container,
  Text,
  useToast,
  SimpleGrid,
  Card,
  CardBody,
  CardHeader,
  Flex,
  Spinner,
  IconButton,
  Badge,
  Heading,
  Tooltip,
  useBreakpointValue,
  Select,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  FormControl,
  FormLabel,
  Stack,
  Input,
} from '@chakra-ui/react';
import { ChevronLeftIcon, ChevronRightIcon, EditIcon, AddIcon, DeleteIcon } from '@chakra-ui/icons';

const BaseUrl = import.meta.env.VITE_API_URL;

const TYPE_CONFIG = {
  declared: { label: 'Declared Holiday', color: 'red',    bg: 'red.100',    badge: 'DH' },
  optional: { label: 'Optional Holiday', color: 'purple', bg: 'purple.100', badge: 'OH' },
};

const HolidaysCalendar = () => {
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedHoliday, setSelectedHoliday] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [newHoliday, setNewHoliday] = useState({ name: '', holiday_date: '', holiday_type: 'declared' });
  const toast = useToast();

  const { isOpen: isEditOpen, onOpen: onEditOpen, onClose: onEditClose } = useDisclosure();
  const { isOpen: isCreateOpen, onOpen: onCreateOpen, onClose: onCreateClose } = useDisclosure();

  const dayHeight = useBreakpointValue({ base: '80px', md: '100px' });
  const dayPadding = useBreakpointValue({ base: 1, md: 2 });

  const normalizeDate = (d) => new Date(d).toISOString().split('T')[0];

  const fetchHolidays = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${BaseUrl}/holidays`);
      const data = await res.json();
      if (res.ok) {
        setHolidays(data.holidays.map(h => ({ ...h, holiday_date: normalizeDate(h.holiday_date) })));
      } else {
        throw new Error(data.error || 'Failed to fetch holidays');
      }
    } catch (error) {
      toast({ title: 'Error fetching holidays', description: error.message, status: 'error', duration: 3000, isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  const createHoliday = async () => {
    if (!newHoliday.name.trim() || !newHoliday.holiday_date) {
      toast({ title: 'Holiday name and date are required', status: 'warning', duration: 2500, isClosable: true });
      return;
    }
    try {
      setSaving(true);
      const res = await fetch(`${BaseUrl}/holidays`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newHoliday),
      });
      const data = await res.json();
      if (res.ok) {
        toast({ title: 'Holiday added', status: 'success', duration: 2500, isClosable: true });
        setNewHoliday({ name: '', holiday_date: '', holiday_type: 'declared' });
        onCreateClose();
        fetchHolidays();
      } else {
        throw new Error(data.error || 'Failed to add holiday');
      }
    } catch (error) {
      toast({ title: 'Error adding holiday', description: error.message, status: 'error', duration: 3000, isClosable: true });
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async () => {
    if (!selectedHoliday) return;
    try {
      setSaving(true);
      const res = await fetch(`${BaseUrl}/holidays/${selectedHoliday.holiday_id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: selectedHoliday.name,
          holiday_date: selectedHoliday.holiday_date,
          holiday_type: selectedHoliday.holiday_type,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast({ title: 'Holiday updated', status: 'success', duration: 2500, isClosable: true });
        onEditClose();
        fetchHolidays();
      } else {
        throw new Error(data.error || 'Failed to update holiday');
      }
    } catch (error) {
      toast({ title: 'Error updating holiday', description: error.message, status: 'error', duration: 3000, isClosable: true });
    } finally {
      setSaving(false);
    }
  };

  const deleteHoliday = async (holidayId) => {
    if (!window.confirm('Delete this holiday?')) return;
    try {
      setDeleting(true);
      const res = await fetch(`${BaseUrl}/holidays/${holidayId}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        toast({ title: 'Holiday deleted', status: 'info', duration: 2000, isClosable: true });
        fetchHolidays();
      } else {
        throw new Error(data.error || 'Failed to delete holiday');
      }
    } catch (error) {
      toast({ title: 'Error deleting holiday', description: error.message, status: 'error', duration: 3000, isClosable: true });
    } finally {
      setDeleting(false);
    }
  };

  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

  const isToday = (dateStr) => {
    const t = new Date();
    const d = new Date(dateStr);
    return d.getDate() === t.getDate() && d.getMonth() === t.getMonth() && d.getFullYear() === t.getFullYear();
  };

  const formatDate = (dateStr) =>
    new Date(dateStr).toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });

  const getHolidaysForMonth = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;
    return holidays.filter(h => {
      const [y, m] = h.holiday_date.split('-');
      return parseInt(y) === year && parseInt(m) === month;
    });
  };

  const generateCalendarDays = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    for (let i = 0; i < firstDay.getDay(); i++) days.push({ date: null });
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayHolidays = holidays.filter(h => h.holiday_date === dateStr);
      days.push({ date: dateStr, day: d, holidays: dayHolidays, isHoliday: dayHolidays.length > 0, isToday: isToday(dateStr) });
    }
    return days;
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchHolidays(); }, []);

  const monthName = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const calendarDays = generateCalendarDays();
  const monthHolidays = getHolidaysForMonth();

  return (
    <Container maxW="container.xl" py={4} bg="white" color="gray.800">
      <Box mb={6}>
        <Flex justify="space-between" align="center" mb={2}>
          <Heading as="h1" size="xl">Holidays Calendar</Heading>
          <Button colorScheme="green" leftIcon={<AddIcon />} onClick={onCreateOpen} size="sm">
            Add Holiday
          </Button>
        </Flex>
        <Flex gap={4} mt={2}>
          <Flex align="center" gap={1}>
            <Box w={3} h={3} bg="red.400" borderRadius="sm" />
            <Text fontSize="xs" color="gray.600">Declared Holiday</Text>
          </Flex>
          <Flex align="center" gap={1}>
            <Box w={3} h={3} bg="purple.400" borderRadius="sm" />
            <Text fontSize="xs" color="gray.600">Optional Holiday</Text>
          </Flex>
        </Flex>
      </Box>

      {/* Month Navigation */}
      <Flex align="center" justify="center" mb={4}>
        <IconButton icon={<ChevronLeftIcon />} aria-label="Previous month" onClick={prevMonth} mr={2} size="sm" />
        <Heading as="h2" size="md">{monthName}</Heading>
        <IconButton icon={<ChevronRightIcon />} aria-label="Next month" onClick={nextMonth} ml={2} size="sm" />
      </Flex>

      {loading ? (
        <Flex justify="center" py={8}><Spinner size="lg" color="blue.500" /></Flex>
      ) : (
        <>
          {/* Calendar Grid */}
          <SimpleGrid columns={7} spacing={1} mb={8}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <Box key={day} textAlign="center" py={2} fontWeight="bold" bg="gray.100" fontSize="xs">{day}</Box>
            ))}

            {calendarDays.map((day, index) => {
              const bgColor = day.isToday ? 'blue.100' : day.isHoliday ? 'gray.50' : 'white';
              return (
                <Box
                  key={index}
                  minH={dayHeight}
                  p={dayPadding}
                  borderWidth="1px"
                  borderColor="gray.200"
                  bg={bgColor}
                  opacity={day.date ? 1 : 0.4}
                  borderRadius="md"
                  overflow="hidden"
                >
                  {day.date && (
                    <>
                      <Flex justify="space-between" align="flex-start">
                        <Text fontWeight="bold" fontSize="xs" color={day.isToday ? 'blue.800' : 'inherit'}>
                          {day.day}
                        </Text>
                        {day.isToday && (
                          <Badge colorScheme="blue" fontSize="2xs" borderRadius="full" px={1}>Today</Badge>
                        )}
                      </Flex>
                      {day.holidays.map(h => {
                        const cfg = TYPE_CONFIG[h.holiday_type] || TYPE_CONFIG.declared;
                        return (
                          <Tooltip
                            key={h.holiday_id}
                            label={<Box><Text>{h.name}</Text><Text fontSize="xs">{cfg.label}</Text><Text fontSize="xs">Click to edit</Text></Box>}
                            placement="top"
                          >
                            <Box
                              fontSize="2xs"
                              fontWeight="semibold"
                              color={`${cfg.color}.700`}
                              mt={1}
                              bg={cfg.bg}
                              p={0.5}
                              borderRadius="sm"
                              textAlign="center"
                              cursor="pointer"
                              noOfLines={1}
                              onClick={(e) => { e.stopPropagation(); setSelectedHoliday(h); onEditOpen(); }}
                              _hover={{ bg: `${cfg.color}.200` }}
                            >
                              {h.name.length > 12 ? `${h.name.substring(0, 10)}…` : h.name}
                              <Badge ml={1} colorScheme={cfg.color} fontSize="xx-small" variant="solid">{cfg.badge}</Badge>
                            </Box>
                          </Tooltip>
                        );
                      })}
                    </>
                  )}
                </Box>
              );
            })}
          </SimpleGrid>

          {/* Holidays List for the Month */}
          <Card shadow="sm" size="sm">
            <CardHeader bg="blue.50" borderTopRadius="md" py={2}>
              <Heading size="sm" color="blue.700">Holidays in {monthName}</Heading>
            </CardHeader>
            <CardBody py={3}>
              {monthHolidays.length > 0 ? (
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2}>
                  {monthHolidays.map(h => {
                    const cfg = TYPE_CONFIG[h.holiday_type] || TYPE_CONFIG.declared;
                    return (
                      <Box
                        key={h.holiday_id}
                        p={2}
                        borderWidth="1px"
                        borderRadius="md"
                        borderColor={`${cfg.color}.200`}
                        bg={`${cfg.color}.50`}
                        boxShadow="xs"
                      >
                        <Flex justify="space-between" align="flex-start">
                          <Box flex="1">
                            <Text fontSize="xs" fontWeight="bold" color={`${cfg.color}.700`}>
                              {formatDate(h.holiday_date)}
                            </Text>
                            <Text fontSize="sm" fontWeight="medium" noOfLines={1}>{h.name}</Text>
                            <Badge colorScheme={cfg.color} fontSize="xx-small" mt={1}>{cfg.label}</Badge>
                          </Box>
                          <Flex gap={1} ml={2}>
                            <IconButton icon={<EditIcon />} aria-label="Edit" size="xs"
                              onClick={() => { setSelectedHoliday(h); onEditOpen(); }} />
                            <IconButton icon={<DeleteIcon />} aria-label="Delete" size="xs" colorScheme="red" variant="ghost"
                              isLoading={deleting} onClick={() => deleteHoliday(h.holiday_id)} />
                          </Flex>
                        </Flex>
                      </Box>
                    );
                  })}
                </SimpleGrid>
              ) : (
                <Text fontSize="sm" color="gray.500">No holidays in {monthName}</Text>
              )}
            </CardBody>
          </Card>

          {/* Edit Modal */}
          <Modal isOpen={isEditOpen} onClose={onEditClose}>
            <ModalOverlay />
            <ModalContent>
              <ModalHeader>Edit Holiday</ModalHeader>
              <ModalCloseButton />
              {selectedHoliday && (
                <ModalBody>
                  <Stack spacing={4}>
                    <FormControl isRequired>
                      <FormLabel>Holiday Name</FormLabel>
                      <Input
                        value={selectedHoliday.name}
                        onChange={(e) => setSelectedHoliday({ ...selectedHoliday, name: e.target.value })}
                      />
                    </FormControl>
                    <FormControl isRequired>
                      <FormLabel>Date</FormLabel>
                      <Input
                        type="date"
                        value={selectedHoliday.holiday_date}
                        onChange={(e) => setSelectedHoliday({ ...selectedHoliday, holiday_date: e.target.value })}
                      />
                    </FormControl>
                    <FormControl>
                      <FormLabel>Holiday Type</FormLabel>
                      <Select
                        value={selectedHoliday.holiday_type || 'declared'}
                        onChange={(e) => setSelectedHoliday({ ...selectedHoliday, holiday_type: e.target.value })}
                      >
                        <option value="declared">Declared Holiday</option>
                        <option value="optional">Optional Holiday</option>
                      </Select>
                    </FormControl>
                  </Stack>
                </ModalBody>
              )}
              <ModalFooter>
                <Button variant="ghost" mr={3} onClick={onEditClose}>Cancel</Button>
                <Button colorScheme="blue" isLoading={saving} onClick={saveEdit}>Save Changes</Button>
              </ModalFooter>
            </ModalContent>
          </Modal>

          {/* Add Holiday Modal */}
          <Modal isOpen={isCreateOpen} onClose={() => { setNewHoliday({ name: '', holiday_date: '', holiday_type: 'declared' }); onCreateClose(); }}>
            <ModalOverlay />
            <ModalContent>
              <ModalHeader>Add Holiday</ModalHeader>
              <ModalCloseButton />
              <ModalBody>
                <Stack spacing={4}>
                  <FormControl isRequired>
                    <FormLabel>Holiday Name</FormLabel>
                    <Input
                      placeholder="e.g. Republic Day"
                      value={newHoliday.name}
                      onChange={(e) => setNewHoliday({ ...newHoliday, name: e.target.value })}
                    />
                  </FormControl>
                  <FormControl isRequired>
                    <FormLabel>Date</FormLabel>
                    <Input
                      type="date"
                      value={newHoliday.holiday_date}
                      onChange={(e) => setNewHoliday({ ...newHoliday, holiday_date: e.target.value })}
                    />
                  </FormControl>
                  <FormControl>
                    <FormLabel>Holiday Type</FormLabel>
                    <Select
                      value={newHoliday.holiday_type}
                      onChange={(e) => setNewHoliday({ ...newHoliday, holiday_type: e.target.value })}
                    >
                      <option value="declared">Declared Holiday</option>
                      <option value="optional">Optional Holiday</option>
                    </Select>
                  </FormControl>
                </Stack>
              </ModalBody>
              <ModalFooter>
                <Button variant="ghost" mr={3} onClick={() => { setNewHoliday({ name: '', holiday_date: '', holiday_type: 'declared' }); onCreateClose(); }}>
                  Cancel
                </Button>
                <Button colorScheme="green" isLoading={saving} onClick={createHoliday}>Add Holiday</Button>
              </ModalFooter>
            </ModalContent>
          </Modal>
        </>
      )}
    </Container>
  );
};

export default HolidaysCalendar;
