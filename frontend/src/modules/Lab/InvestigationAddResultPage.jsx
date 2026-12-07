import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  VStack,
  HStack,
  Text,
  Heading,
  Card,
  CardBody,
  Button,
  Container,
  useToast,
  Spinner,
  useColorModeValue,
  IconButton,
  Badge,
  Flex,
  Collapse,
  InputGroup,
  Input,
  InputRightElement,
  Select,
  Grid,
  GridItem,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  SimpleGrid,
  Avatar,
  Stack,
  Divider,
  Tag,
  TagLabel,
  TagLeftIcon,
  Progress,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuGroup,
  MenuDivider
} from '@chakra-ui/react';
import { 
  ChevronLeftIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  SearchIcon,
  AddIcon,
  ChevronRightIcon,
  CalendarIcon,
  TimeIcon,
  ViewIcon,
  EditIcon,
  DownloadIcon,
  CopyIcon,
  AttachmentIcon,
  CheckCircleIcon,
  WarningIcon,
  InfoIcon,
  ChevronLeftIcon as LeftIcon,
  ChevronRightIcon as RightIcon
} from '@chakra-ui/icons';
import { TiTick } from "react-icons/ti";
import { FaUserMd, FaUserInjured, FaFlask, FaRegClock, FaCheckCircle, FaFilter } from 'react-icons/fa';
import { useState, useEffect } from 'react';
const BaseUrl = import .meta.env.VITE_API_URL;

const InvestigationListPage = () => {
  const navigate = useNavigate();
  const toast = useToast();
  
  const [investigations, setInvestigations] = useState([]);
  const [completedInvestigations, setCompletedInvestigations] = useState([]);
  const [filteredInvestigations, setFilteredInvestigations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [completedLoading, setCompletedLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeTab, setActiveTab] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [currentCompletedPage, setCurrentCompletedPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [expandedOrder, setExpandedOrder] = useState(null);

  const statusColors = {
    ordered: 'blue',
    'in-progress': 'orange',
    completed: 'green',
    cancelled: 'red'
  };

  const priorityColors = {
    routine: {
      bg: 'green.50',
      color: 'green.700',
      border: 'green.200',
      icon: CheckCircleIcon
    },
    urgent: {
      bg: 'orange.50',
      color: 'orange.700',
      border: 'orange.200',
      icon: WarningIcon
    },
    stat: {
      bg: 'red.50',
      color: 'red.700',
      border: 'red.200',
      icon: WarningIcon
    }
  };

  const testTypeIcons = {
    lab: FaFlask,
    'x-ray': FaRegClock,
    mri: FaRegClock,
    ultrasound: FaRegClock,
    ct: FaRegClock
  };

  const testTypeColors = {
    lab: 'blue',
    'x-ray': 'purple',
    mri: 'cyan',
    ultrasound: 'teal',
    ct: 'orange'
  };

  useEffect(() => {
    fetchInvestigations();
    fetchCompletedInvestigations();
  }, []);

  useEffect(() => {
    filterInvestigations();
  }, [investigations, searchTerm, statusFilter, activeTab]);

  const fetchInvestigations = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/investigations/radio/ordered`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch investigations');
      
      const data = await response.json();

      if (data.success) {
        setInvestigations(data.data);
      }
    } catch (error) {
      console.error('Error fetching investigations:', error);
      toast({
        title: 'Error',
        description: 'Failed to load investigations',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchCompletedInvestigations = async () => {
    try {
      setCompletedLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${BaseUrl}/investigations/radio/completed`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch completed investigations');
      
      const data = await response.json();

      if (data.success) {
        setCompletedInvestigations(data.data);
      }
    } catch (error) {
      console.error('Error fetching completed investigations:', error);
      toast({
        title: 'Error',
        description: 'Failed to load completed investigations',
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setCompletedLoading(false);
    }
  };

  const filterInvestigations = () => {
    let filtered = investigations;

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(order => 
        order.patient_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.test_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.doctor_name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Apply status filter for new orders tab
    if (activeTab === 0 && statusFilter !== 'all') {
      filtered = filtered.filter(order => order.status === statusFilter);
    }

    setFilteredInvestigations(filtered);
    setCurrentPage(1);
  };

  const hasResults = (order) => {
    if (!order || order.result_text == null) return false;

    try {
      let result;
      if (typeof order.result_text === 'string') {
        result = JSON.parse(order.result_text);
      } else {
        result = order.result_text;
      }
      
      if (result.parameters) {
        return Object.values(result.parameters).some(param => 
          param.value && param.value !== '' && param.value !== 'Not Tested'
        );
      }
      return !!(result.interpretation || result.result);
    } catch (error) {
      return false;
    }
  };

  const toggleExpand = (orderId) => {
    setExpandedOrder(expandedOrder === orderId ? null : orderId);
  };

  const handleCardClick = (order, e) => {
    const interactiveSelectors = [
      'input', 'textarea', 'select', 'button', 'a', 'label',
      '.chakra-input', '.chakra-textarea', '.chakra-select'
    ];
    
    let isInteractive = false;
    
    let currentElement = e.target;
    while (currentElement && currentElement !== e.currentTarget) {
      const tagName = currentElement.tagName?.toLowerCase();
      const className = currentElement.className?.toString() || '';
      
      if (['input', 'textarea', 'select', 'button', 'a', 'label'].includes(tagName) ||
          interactiveSelectors.some(selector => className.includes(selector.replace('.', '')))) {
        isInteractive = true;
        break;
      }
      currentElement = currentElement.parentElement;
    }
    
    if (!isInteractive) {
      toggleExpand(order.order_id);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
      return 'Today, ' + date.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    } else if (diffDays === 1) {
      return 'Yesterday, ' + date.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    } else if (diffDays < 7) {
      return date.toLocaleDateString('en-US', { 
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    } else {
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
  };

  const formatShortDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  };

  const navigateToAddResult = (order) => {
    navigate('/investigations/results', { state: { order } });
  };

  // Pagination calculations for new orders
  const newOrdersIndexLast = currentPage * itemsPerPage;
  const newOrdersIndexFirst = newOrdersIndexLast - itemsPerPage;
  const newOrdersCurrentItems = filteredInvestigations.slice(newOrdersIndexFirst, newOrdersIndexLast);
  const newOrdersTotalPages = Math.ceil(filteredInvestigations.length / itemsPerPage);

  // Pagination calculations for completed orders
  const completedIndexLast = currentCompletedPage * itemsPerPage;
  const completedIndexFirst = completedIndexLast - itemsPerPage;
  const completedCurrentItems = completedInvestigations.slice(completedIndexFirst, completedIndexLast);
  const completedTotalPages = Math.ceil(completedInvestigations.length / itemsPerPage);

  const paginateNew = (pageNumber) => setCurrentPage(pageNumber);
  const paginateCompleted = (pageNumber) => setCurrentCompletedPage(pageNumber);

  if (loading) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text fontSize="lg" color="gray.600">Loading investigations...</Text>
        </VStack>
      </Box>
    );
  }

  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');
  const headerBg = useColorModeValue('white', 'gray.800');

  // Count orders for tabs
  const newOrdersCount = investigations.filter(order => order.status !== 'completed').length;

  // New Order Card Component
  const NewOrderCard = ({ order }) => {
    const priority = priorityColors[order.priority] || priorityColors.routine;
    const PriorityIcon = priority.icon;
    const TestTypeIcon = testTypeIcons[order.test_type] || FaFlask;
    const testTypeColor = testTypeColors[order.test_type] || 'gray';

    return (
      <Card 
        key={order.order_id} 
        bg={cardBg}
        border="1px solid"
        borderColor={borderColor}
        shadow="sm"
        borderRadius="lg"
        width="100%"
        _hover={{ 
          shadow: 'md', 
          borderColor: priority.border,
          transform: 'translateY(-2px)' 
        }}
        transition="all 0.2s ease-in-out"
        onClick={(e) => handleCardClick(order, e)}
      >
        <CardBody p={5}>
          <Flex justify="space-between" align="start" mb={4}>
            <HStack spacing={3} align="start">
              <Avatar 
                size="md" 
                name={order.patient_name} 
                bg={`${testTypeColor}.100`}
                color={`${testTypeColor}.700`}
                icon={<TestTypeIcon />}
              />
              <Box>
                <HStack spacing={2} mb={1}>
                  <Text fontWeight="bold" fontSize="lg" color="gray.800">
                    {order.patient_name}
                  </Text>
                  <Badge 
                    colorScheme="blue" 
                    fontSize="xs" 
                    px={2} 
                    py={0.5}
                    borderRadius="full"
                  >
                    Case #{order.casesheet_id}
                  </Badge>
                </HStack>
                <Text fontSize="sm" color="gray.600" mb={2}>
                  {order.test_name} • {order.test_type.toUpperCase()}
                </Text>
                <HStack spacing={3}>
                  <HStack spacing={1}>
                    <FaUserMd size="12px" color="#718096" />
                    <Text fontSize="xs" color="gray.500">
                      Dr. {order.doctor_name}
                    </Text>
                  </HStack>
                  <HStack spacing={1}>
                    <CalendarIcon boxSize="12px" color="#718096" />
                    <Text fontSize="xs" color="gray.500">
                      {formatShortDate(order.created_at)}
                    </Text>
                  </HStack>
                </HStack>
              </Box>
            </HStack>
            
            <VStack align="end" spacing={2}>
              <Badge 
                bg={priority.bg}
                color={priority.color}
                border="1px solid"
                borderColor={priority.border}
                px={3}
                py={1}
                borderRadius="full"
                fontSize="xs"
                fontWeight="semibold"
              >
                <HStack spacing={1}>
                  <PriorityIcon boxSize="10px" />
                  <Text>{order.priority.toUpperCase()}</Text>
                </HStack>
              </Badge>
              
              <Badge 
                colorScheme={statusColors[order.status]}
                fontSize="xs"
                px={2}
                py={1}
                borderRadius="full"
              >
                {order.status.replace('-', ' ').toUpperCase()}
              </Badge>
              
              <IconButton
                icon={expandedOrder === order.order_id ? <ChevronUpIcon /> : <ChevronDownIcon />}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpand(order.order_id);
                }}
                variant="ghost"
                size="sm"
                aria-label={expandedOrder === order.order_id ? "Collapse" : "Expand"}
              />
            </VStack>
          </Flex>

          {/* Expandable Content */}
          <Collapse in={expandedOrder === order.order_id}>
            <Box pt={4} borderTop="1px solid" borderColor="gray.100">
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={4}>
                <Box>
                  <Text fontWeight="semibold" color="gray.600" fontSize="xs" mb={1}>
                    PATIENT DETAILS
                  </Text>
                  <Text fontSize="sm" color="gray.800">
                    {order.age || 'N/A'} years • {order.gender || 'N/A'}
                  </Text>
                </Box>
                <Box>
                  <Text fontWeight="semibold" color="gray.600" fontSize="xs" mb={1}>
                    ORDER ID
                  </Text>
                  <Text fontSize="sm" color="gray.800" fontFamily="mono">
                    #{order.order_id}
                  </Text>
                </Box>
                <Box>
                  <Text fontWeight="semibold" color="gray.600" fontSize="xs" mb={1}>
                    CLINICAL NOTES
                  </Text>
                  <Text fontSize="sm" color="gray.800">
                    {order.clinical_notes || 'No notes provided'}
                  </Text>
                </Box>
                <Box>
                  <Text fontWeight="semibold" color="gray.600" fontSize="xs" mb={1}>
                    ORDERED TIME
                  </Text>
                  <Text fontSize="sm" color="gray.800">
                    {formatDate(order.created_at)}
                  </Text>
                </Box>
              </SimpleGrid>
              
              <HStack justify="space-between" pt={2}>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpand(order.order_id);
                  }}
                  leftIcon={<ChevronUpIcon />}
                >
                  Show Less
                </Button>
                
                <Button
                  colorScheme="blue"
                  size="sm"
                  rightIcon={<ChevronRightIcon />}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateToAddResult(order);
                  }}
                >
                  Add Results
                </Button>
              </HStack>
            </Box>
          </Collapse>

          {/* Action Button (if not expanded) */}
          {expandedOrder !== order.order_id && (
            <HStack justify="space-between" mt={3}>
              <HStack spacing={2}>
                <Tag size="sm" variant="subtle" colorScheme={hasResults(order) ? "green" : "orange"}>
                  <TagLeftIcon as={hasResults(order) ? CheckCircleIcon : WarningIcon} />
                  <TagLabel>
                    {hasResults(order) ? 'Results Entered' : 'Results Pending'}
                  </TagLabel>
                </Tag>
              </HStack>
              
              <Button
                colorScheme="green"
                size="sm"
                leftIcon={<AddIcon />}
                onClick={(e) => {
                  e.stopPropagation();
                  navigateToAddResult(order);
                }}
                variant="solid"
              >
                Add Results
              </Button>
            </HStack>
          )}
        </CardBody>
      </Card>
    );
  };

  // Completed Order Card Component
  const CompletedOrderCard = ({ order }) => {
    const priority = priorityColors[order.priority] || priorityColors.routine;
    const PriorityIcon = priority.icon;
    const TestTypeIcon = testTypeIcons[order.test_type] || FaFlask;
    const testTypeColor = testTypeColors[order.test_type] || 'gray';
    const hasFile = order.result_file_url;

    return (
      <Card 
        key={order.order_id} 
        bg={cardBg}
        border="1px solid"
        borderColor={borderColor}
        shadow="sm"
        borderRadius="lg"
        width="100%"
        _hover={{ 
          shadow: 'md', 
          borderColor: 'green.200',
          transform: 'translateY(-2px)' 
        }}
        transition="all 0.2s ease-in-out"
        onClick={(e) => handleCardClick(order, e)}
      >
        <CardBody p={5}>
          <Flex justify="space-between" align="start" mb={4}>
            <HStack spacing={3} align="start">
              <Avatar 
                size="md" 
                name={order.patient_name} 
                bg="green.100"
                color="green.700"
                icon={<FaCheckCircle />}
              />
              <Box>
                <HStack spacing={2} mb={1}>
                  <Text fontWeight="bold" fontSize="lg" color="gray.800">
                    {order.patient_name}
                  </Text>
                  <Badge 
                    colorScheme="green" 
                    fontSize="xs" 
                    px={2} 
                    py={0.5}
                    borderRadius="full"
                  >
                    Completed
                  </Badge>
                </HStack>
                <Text fontSize="sm" color="gray.600" mb={2}>
                  {order.test_name} • {order.test_type.toUpperCase()}
                </Text>
                <HStack spacing={3}>
                  <HStack spacing={1}>
                    <FaUserMd size="12px" color="#718096" />
                    <Text fontSize="xs" color="gray.500">
                      Dr. {order.doctor_name}
                    </Text>
                  </HStack>
                  <HStack spacing={1}>
                    <CalendarIcon boxSize="12px" color="#718096" />
                    <Text fontSize="xs" color="gray.500">
                      {formatShortDate(order.completed_at || order.created_at)}
                    </Text>
                  </HStack>
                </HStack>
              </Box>
            </HStack>
            
            <VStack align="end" spacing={2}>
              <Badge 
                bg={priority.bg}
                color={priority.color}
                border="1px solid"
                borderColor={priority.border}
                px={3}
                py={1}
                borderRadius="full"
                fontSize="xs"
                fontWeight="semibold"
              >
                <HStack spacing={1}>
                  <PriorityIcon boxSize="10px" />
                  <Text>{order.priority.toUpperCase()}</Text>
                </HStack>
              </Badge>
              
              <HStack spacing={2}>
                {hasFile && (
                  <Badge 
                    colorScheme="blue"
                    fontSize="xs"
                    px={2}
                    py={1}
                    borderRadius="full"
                  >
                    <HStack spacing={1}>
                      <AttachmentIcon boxSize="10px" />
                      <Text>File Attached</Text>
                    </HStack>
                  </Badge>
                )}
                <IconButton
                  icon={expandedOrder === order.order_id ? <ChevronUpIcon /> : <ChevronDownIcon />}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpand(order.order_id);
                  }}
                  variant="ghost"
                  size="sm"
                  aria-label={expandedOrder === order.order_id ? "Collapse" : "Expand"}
                />
              </HStack>
            </VStack>
          </Flex>

          {/* Expandable Content */}
          <Collapse in={expandedOrder === order.order_id}>
            <Box pt={4} borderTop="1px solid" borderColor="gray.100">
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={4}>
                <Box>
                  <Text fontWeight="semibold" color="gray.600" fontSize="xs" mb={1}>
                    PATIENT DETAILS
                  </Text>
                  <Text fontSize="sm" color="gray.800">
                    {order.age || 'N/A'} years • {order.gender || 'N/A'}
                  </Text>
                </Box>
                <Box>
                  <Text fontWeight="semibold" color="gray.600" fontSize="xs" mb={1}>
                    ORDER ID
                  </Text>
                  <Text fontSize="sm" color="gray.800" fontFamily="mono">
                    #{order.order_id}
                  </Text>
                </Box>
                <Box>
                  <Text fontWeight="semibold" color="gray.600" fontSize="xs" mb={1}>
                    COMPLETED ON
                  </Text>
                  <Text fontSize="sm" color="gray.800">
                    {formatDate(order.completed_at || order.created_at)}
                  </Text>
                </Box>
                <Box>
                  <Text fontWeight="semibold" color="gray.600" fontSize="xs" mb={1}>
                    RESULT STATUS
                  </Text>
                  <Text fontSize="sm" color="green.600" fontWeight="medium">
                    Results Available
                  </Text>
                </Box>
              </SimpleGrid>
              
              {order.result_text && (
                <Box mb={4} p={3} bg="gray.50" borderRadius="md">
                  <Text fontWeight="semibold" color="gray.600" fontSize="xs" mb={1}>
                    INTERPRETATION
                  </Text>
                  <Text fontSize="sm" color="gray.800">
                    {typeof order.result_text === 'string' 
                      ? JSON.parse(order.result_text).interpretation || JSON.parse(order.result_text).result
                      : order.result_text.interpretation || order.result_text.result}
                  </Text>
                </Box>
              )}
              
              <HStack justify="space-between" pt={2}>
                <HStack>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleExpand(order.order_id);
                    }}
                    leftIcon={<ChevronUpIcon />}
                  >
                    Show Less
                  </Button>
                </HStack>
                
                <HStack spacing={2}>
                  <Menu>
                    <MenuButton
                      as={Button}
                      size="sm"
                      variant="outline"
                      rightIcon={<TiTick />}
                    >
                      Actions
                    </MenuButton>
                    <MenuList>
                      <MenuItem icon={<ViewIcon />} onClick={() => navigateToAddResult(order)}>
                        View/Edit Results
                      </MenuItem>
                      {hasFile && (
                        <MenuItem icon={<DownloadIcon />}>
                          Download File
                        </MenuItem>
                      )}
                      <MenuItem icon={<CopyIcon />}>
                        Copy Order ID
                      </MenuItem>
                    </MenuList>
                  </Menu>
                  <Button
                    colorScheme="blue"
                    size="sm"
                    rightIcon={<ChevronRightIcon />}
                    onClick={(e) => {
                      e.stopPropagation();
                      navigateToAddResult(order);
                    }}
                  >
                    View Details
                  </Button>
                </HStack>
              </HStack>
            </Box>
          </Collapse>

          {/* Action Buttons (if not expanded) */}
          {expandedOrder !== order.order_id && (
            <HStack justify="space-between" mt={3}>
              <HStack spacing={2}>
                <Tag size="sm" variant="subtle" colorScheme="green">
                  <TagLeftIcon as={CheckCircleIcon} />
                  <TagLabel>
                    Results Completed
                  </TagLabel>
                </Tag>
                {hasFile && (
                  <Tag size="sm" variant="subtle" colorScheme="blue">
                    <TagLeftIcon as={AttachmentIcon} />
                    <TagLabel>
                      File Attached
                    </TagLabel>
                  </Tag>
                )}
              </HStack>
              
              <HStack spacing={2}>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<ViewIcon />}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateToAddResult(order);
                  }}
                >
                  View
                </Button>
                <Button
                  colorScheme="blue"
                  size="sm"
                  rightIcon={<EditIcon />}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateToAddResult(order);
                  }}
                >
                  Edit
                </Button>
              </HStack>
            </HStack>
          )}
        </CardBody>
      </Card>
    );
  };

  // Custom Pagination Component
  const Pagination = ({ currentPage, totalPages, onPageChange, isCompleted = false }) => {
    const pages = [];
    const maxVisiblePages = 5;
    
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }
    
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }

    if (totalPages <= 1) return null;

    return (
      <HStack spacing={2} justify="center" mt={8}>
        <Button
          onClick={() => onPageChange(currentPage - 1)}
          isDisabled={currentPage === 1}
          variant="outline"
          size="sm"
          leftIcon={<LeftIcon />}
          borderRadius="md"
        >
          Previous
        </Button>
        
        {startPage > 1 && (
          <>
            <Button
              onClick={() => onPageChange(1)}
              variant="outline"
              size="sm"
              borderRadius="md"
            >
              1
            </Button>
            {startPage > 2 && <Text color="gray.500">...</Text>}
          </>
        )}
        
        {pages.map(page => (
          <Button
            key={page}
            onClick={() => onPageChange(page)}
            colorScheme={currentPage === page ? 'blue' : 'gray'}
            variant={currentPage === page ? 'solid' : 'outline'}
            size="sm"
            borderRadius="md"
          >
            {page}
          </Button>
        ))}
        
        {endPage < totalPages && (
          <>
            {endPage < totalPages - 1 && <Text color="gray.500">...</Text>}
            <Button
              onClick={() => onPageChange(totalPages)}
              variant="outline"
              size="sm"
              borderRadius="md"
            >
              {totalPages}
            </Button>
          </>
        )}
        
        <Button
          onClick={() => onPageChange(currentPage + 1)}
          isDisabled={currentPage === totalPages}
          variant="outline"
          size="sm"
          rightIcon={<RightIcon />}
          borderRadius="md"
        >
          Next
        </Button>
        
        <Text fontSize="sm" color="gray.600" ml={4}>
          Page {currentPage} of {totalPages}
        </Text>
      </HStack>
    );
  };

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Fixed Header */}
      <Box 
        position="sticky" 
        top="0" 
        zIndex="1000" 
        bg={headerBg} 
        borderBottom="1px solid" 
        borderColor={borderColor} 
        py={6} 
        shadow="sm"
      >
        <Container maxW="7xl">
          <VStack spacing={6} align="stretch">
            <Flex justify="space-between" align="center">
              <HStack spacing={4}>
                <IconButton
                  icon={<ChevronLeftIcon />}
                  onClick={() => navigate(-1)}
                  variant="ghost"
                  aria-label="Go back"
                  size="lg"
                  borderRadius="full"
                />
                <VStack align="start" spacing={1}>
                  <Heading size="xl" color="gray.800" fontWeight="bold">
                    Investigation Orders
                  </Heading>
                  <Text color="gray.600" fontSize="md">
                    Manage laboratory and radiology test results
                  </Text>
                </VStack>
              </HStack>
              
              <HStack spacing={4}>
                <Badge 
                  colorScheme="blue" 
                  fontSize="lg" 
                  px={4} 
                  py={2}
                  borderRadius="full"
                  shadow="sm"
                >
                  <HStack spacing={2}>
                    <Text>Total:</Text>
                    <Text fontWeight="bold">{investigations.length}</Text>
                  </HStack>
                </Badge>
              </HStack>
            </Flex>

            {/* Filters */}
            <Card shadow="sm" borderRadius="lg">
              <CardBody p={4}>
                <Grid templateColumns={{ base: "1fr", md: "2fr 1fr auto" }} gap={4} alignItems="center">
                  <GridItem>
                    <InputGroup size="lg">
                      <Input
                        placeholder="Search by patient name, test type, or doctor..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        bg="white"
                        borderRadius="lg"
                        focusBorderColor="blue.500"
                      />
                      <InputRightElement>
                        <SearchIcon color="gray.400" />
                      </InputRightElement>
                    </InputGroup>
                  </GridItem>
                  <GridItem>
                    <Select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      bg="white"
                      size="lg"
                      borderRadius="lg"
                      focusBorderColor="blue.500"
                    >
                      <option value="all">All Status</option>
                      <option value="ordered">Ordered</option>
                      <option value="in-progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </Select>
                  </GridItem>
                  <GridItem>
                    <Button
                      colorScheme="blue"
                      size="lg"
                      leftIcon={<FaFilter />}
                      borderRadius="lg"
                      px={6}
                    >
                      Filter
                    </Button>
                  </GridItem>
                </Grid>
              </CardBody>
            </Card>
          </VStack>
        </Container>
      </Box>

      <Container maxW="7xl" py={8}>
        <Tabs 
          variant="soft-rounded" 
          colorScheme="blue" 
          index={activeTab} 
          onChange={setActiveTab}
          isLazy
        >
          <TabList mb={6} bg="white" p={1} borderRadius="lg" shadow="sm">
            <Tab 
              _selected={{ 
                bg: 'blue.500', 
                color: 'white',
                shadow: 'sm'
              }}
              fontWeight="medium"
              py={3}
              px={6}
            >
              <HStack spacing={2}>
                <Text>New Orders</Text>
                <Badge 
                  colorScheme="blue" 
                  borderRadius="full" 
                  px={2}
                  py={1}
                  fontSize="xs"
                >
                  {newOrdersCount}
                </Badge>
              </HStack>
            </Tab>
            <Tab 
              _selected={{ 
                bg: 'green.500', 
                color: 'white',
                shadow: 'sm'
              }}
              fontWeight="medium"
              py={3}
              px={6}
            >
              <HStack spacing={2}>
                <Text>Completed Orders</Text>
                <Badge 
                  colorScheme="green" 
                  borderRadius="full" 
                  px={2}
                  py={1}
                  fontSize="xs"
                >
                  {completedInvestigations.length}
                </Badge>
              </HStack>
            </Tab>
          </TabList>

          <TabPanels>
            {/* New Orders Tab */}
            <TabPanel px={0}>
              {filteredInvestigations.length === 0 ? (
                <Card 
                  bg={cardBg} 
                  shadow="md" 
                  borderRadius="xl" 
                  maxW="4xl" 
                  mx="auto"
                  border="2px dashed"
                  borderColor="gray.300"
                >
                  <CardBody py={16} textAlign="center">
                    <VStack spacing={4}>
                      <Box p={4} bg="blue.50" borderRadius="full">
                        <SearchIcon boxSize={8} color="blue.500" />
                      </Box>
                      <Heading size="md" color="gray.600">
                        No new investigation orders found
                      </Heading>
                      <Text color="gray.500">
                        Try adjusting your search or filter to find what you're looking for
                      </Text>
                    </VStack>
                  </CardBody>
                </Card>
              ) : (
                <VStack spacing={4}>
                  {newOrdersCurrentItems.map((order) => (
                    <NewOrderCard key={order.order_id} order={order} />
                  ))}

                  {/* Pagination */}
                  <Pagination 
                    currentPage={currentPage}
                    totalPages={newOrdersTotalPages}
                    onPageChange={paginateNew}
                  />
                </VStack>
              )}
            </TabPanel>

            {/* Completed Orders Tab */}
            <TabPanel px={0}>
              {completedLoading ? (
                <Box py={12} textAlign="center">
                  <Spinner size="lg" color="blue.500" thickness="3px" />
                  <Text mt={4} color="gray.600">Loading completed orders...</Text>
                </Box>
              ) : completedInvestigations.length === 0 ? (
                <Card 
                  bg={cardBg} 
                  shadow="md" 
                  borderRadius="xl" 
                  maxW="4xl" 
                  mx="auto"
                  border="2px dashed"
                  borderColor="gray.300"
                >
                  <CardBody py={16} textAlign="center">
                    <VStack spacing={4}>
                      <Box p={4} bg="green.50" borderRadius="full">
                        <CheckCircleIcon boxSize={8} color="green.500" />
                      </Box>
                      <Heading size="md" color="gray.600">
                        No completed investigations yet
                      </Heading>
                      <Text color="gray.500">
                        Completed test results will appear here
                      </Text>
                    </VStack>
                  </CardBody>
                </Card>
              ) : (
                <VStack spacing={4}>
                  {completedCurrentItems.map((order) => (
                    <CompletedOrderCard key={order.order_id} order={order} />
                  ))}

                  {/* Pagination */}
                  <Pagination 
                    currentPage={currentCompletedPage}
                    totalPages={completedTotalPages}
                    onPageChange={paginateCompleted}
                    isCompleted={true}
                  />
                </VStack>
              )}
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Container>
    </Box>
  );
};

export default InvestigationListPage;