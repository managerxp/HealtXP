import { API_ORIGIN } from '../../utils/apiOrigin';
import MasterDataBox from '../../components/MasterDataBox';
import { sameSpeciality, specialitiesFor, viewFor } from '../../utils/specialities';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
    Box,
    Button,
    Container,
    Flex,
    Heading,
    HStack,
    IconButton,
    Image,
    Input,
    InputGroup,
    InputLeftElement,
    Select,
    Stack,
    Table,
    Tbody,
    Td,
    Th,
    Thead,
    Tr,
    Text,
    Badge,
    FormControl,
    FormLabel,
    FormHelperText,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalCloseButton,
    ModalBody,
    ModalFooter,
    useDisclosure,
    useToast,
    Spinner,
    Alert,
    AlertIcon,
    SimpleGrid,
    Divider,
    Code,
    Avatar,
    Card,
    CardBody,
    Tooltip,
    useColorModeValue,
    Center,
    Wrap,
    WrapItem,
    VStack,
    Icon,
} from '@chakra-ui/react';
import { 
    SearchIcon, 
    AddIcon, 
    RepeatIcon, 
    ViewIcon, 
    CheckCircleIcon,
    WarningIcon,
    EmailIcon,
    PhoneIcon,
    LockIcon,
    EditIcon,
} from '@chakra-ui/icons';
import { FaGlobeAmericas, FaHospitalAlt } from "react-icons/fa";
import { RiMapPin5Fill } from "react-icons/ri";
import { FaBuildingColumns } from "react-icons/fa6";

const API_BASE = import.meta.env.VITE_API_URL || ((import.meta.env.VITE_API_BASE_URL || API_ORIGIN) + '/api');

const initialForm = {
    doctors: '',
    overnight_stays: '',
    masters: { template: '', initialize: true, exclude: {} },
    country_id: '',
    hospital_name: '',
    hospital_code: '',
    address: '',
    contact_number: '',
    email: '',
    password: '',
    confirm_password: '',
    logo: null,
};

const initialEditForm = {
    facility_type: 'hospital',
    doctors: '',
    overnight_stays: '',
    hospital_id: '',
    country_id: '',
    hospital_name: '',
    hospital_code: '',
    address: '',
    contact_number: '',
    email: '',
    logo: null,
};

const HospitalInfo = () => {
    const toast = useToast();
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const isOpen = params.get('action') === 'register';
    const status = params.get('status') || 'all';
    const setStatus = value => setParams(value === 'all' ? {} : { status: value });
    const { isOpen: isViewOpen, onOpen: onViewOpen, onClose: onViewClose } = useDisclosure();
    const { isOpen: isEditOpen, onOpen: onEditOpen, onClose: onEditClose } = useDisclosure();

    const [hospitals, setHospitals] = useState([]);
    const [countries, setCountries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [form, setForm] = useState(initialForm);
    const [editForm, setEditForm] = useState(initialEditForm);
    const [submitting, setSubmitting] = useState(false);
    const [updatingStatusId, setUpdatingStatusId] = useState(null);
    const [selectedHospital, setSelectedHospital] = useState(null);
    const [showCredentials, setShowCredentials] = useState(false);
    const [lastCreatedCredentials, setLastCreatedCredentials] = useState(null);
    const [imageErrors, setImageErrors] = useState({});
    const [, setEditingHospital] = useState(null);

    // Color mode values
    const bgColor = useColorModeValue('gray.50', 'gray.900');
    const cardBg = useColorModeValue('white', 'gray.800');
    const borderColor = useColorModeValue('gray.100', 'gray.700');
    const textColor = useColorModeValue('gray.600', 'gray.300');
    const headingColor = useColorModeValue('gray.800', 'white');
    const subtleBg = useColorModeValue('gray.50', 'gray.700');

    // Fetch hospitals and countries
    const loadData = useCallback(async () => {
        try {
            setLoading(true);
            const [hospRes, countryRes] = await Promise.all([
                fetch(`${API_BASE}/hospital-info`),
                fetch(`${API_BASE}/country-currencies`),
            ]);

            if (!hospRes.ok) throw new Error('Failed to fetch hospitals');
            if (!countryRes.ok) throw new Error('Failed to fetch countries');

            const hospData = await hospRes.json();
            const countryData = await countryRes.json();

            setHospitals(hospData.data || []);
            setCountries(countryData || []);
            setError(null);
            setImageErrors({});
        } catch (err) {
            console.error(err);
            setError(err.message || 'Failed to load data');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const filteredHospitals = useMemo(() => {
        const term = searchTerm.toLowerCase();
        return hospitals.filter(h => status === 'all' || Boolean(h.is_active) === (status === 'active')).filter((h) =>
            h.hospital_name?.toLowerCase().includes(term) ||
            h.hospital_code?.toLowerCase().includes(term) ||
            (h.country_name || '').toLowerCase().includes(term) ||
            (h.email || '').toLowerCase().includes(term)
        );
    }, [hospitals, searchTerm, status]);

    // Form handlers for create
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    // Form handlers for edit
    const handleEditInputChange = (e) => {
        const { name, value } = e.target;
        setEditForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleEditFileChange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                toast({ status: 'error', title: 'File too large', description: 'Logo must be less than 5MB', duration: 3000, isClosable: true });
                return;
            }
            if (!file.type.startsWith('image/')) {
                toast({ status: 'error', title: 'Invalid file type', description: 'Please upload an image file', duration: 3000, isClosable: true });
                return;
            }
        }
        setEditForm((prev) => ({ ...prev, logo: file || null }));
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                toast({ status: 'error', title: 'File too large', description: 'Logo must be less than 5MB', duration: 3000, isClosable: true });
                return;
            }
            if (!file.type.startsWith('image/')) {
                toast({ status: 'error', title: 'Invalid file type', description: 'Please upload an image file', duration: 3000, isClosable: true });
                return;
            }
        }
        setForm((prev) => ({ ...prev, logo: file || null }));
    };

    useEffect(() => {
        if (!isOpen) {
            setForm(initialForm);
            setShowCredentials(false);
            setLastCreatedCredentials(null);
        }
    }, [isOpen]);

    const resetForm = () => {
        setForm(initialForm);
        setShowCredentials(false);
        setLastCreatedCredentials(null);
    };

    const resetEditForm = () => {
        setEditForm(initialEditForm);
        setEditingHospital(null);
    };

    const validateForm = () => {
        if (!(Number(form.doctors) >= 1) || !form.overnight_stays) {
            toast({ status: 'error', title: 'Missing fields', description: 'Enter the number of doctors and say whether patients stay overnight.', duration: 3000, isClosable: true });
            return false;
        }
        if (!form.hospital_name || !form.country_id || !form.email || !form.password) {
            toast({ status: 'error', title: 'Missing fields', description: 'Hospital name, country, email, and password are required.', duration: 3000, isClosable: true });
            return false;
        }
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(form.email)) {
            toast({ status: 'error', title: 'Invalid email', description: 'Please enter a valid email address.', duration: 3000, isClosable: true });
            return false;
        }
        if (form.password.length < 6) {
            toast({ status: 'error', title: 'Weak password', description: 'Password must be at least 6 characters long.', duration: 3000, isClosable: true });
            return false;
        }
        if (form.password !== form.confirm_password) {
            toast({ status: 'error', title: 'Password mismatch', description: 'Password and confirm password do not match.', duration: 3000, isClosable: true });
            return false;
        }
        return true;
    };

    const handleCreate = async () => {
        if (!validateForm()) return;
        try {
            setSubmitting(true);
            const formData = new FormData();
            
            // Hospital fields
            formData.append('country_id', form.country_id);
            formData.append('hospital_name', form.hospital_name);
            formData.append('doctors', form.doctors);
            formData.append('overnight_stays', form.overnight_stays);
            formData.append('initialize_masters', form.masters.initialize ? 'true' : 'false');
            if (form.masters.template) formData.append('master_template', form.masters.template);
            if (Object.keys(form.masters.exclude || {}).length) formData.append('master_exclude', JSON.stringify(form.masters.exclude));
            formData.append('hospital_code', form.hospital_code || '');
            formData.append('address', form.address);
            formData.append('contact_number', form.contact_number);
            formData.append('email', form.email);
            formData.append('password', form.password);
            
            // ⭐ IMPORTANT: Send admin fields - use hospital name as first name and "Admin" as last name
            formData.append('admin_first_name', form.hospital_name);
            formData.append('admin_last_name', 'Admin');
            formData.append('admin_phone_number', form.contact_number || '');
            
            if (form.logo) formData.append('logo', form.logo);

            const res = await fetch(`${API_BASE}/hospital-info`, { 
                method: 'POST', 
                body: formData 
            });
            const data = await res.json();

            if (!res.ok) throw new Error(data.message || 'Failed to create hospital');

            setHospitals((prev) => [data.data.hospital, ...prev]);
            setLastCreatedCredentials(data.credentials);
            setShowCredentials(true);
            
            toast({ 
                status: 'success', 
                title: 'Hospital Created Successfully', 
                description: `Admin "${form.hospital_name} Admin" created. Navigating to plan selection...`, 
                duration: 4500, 
                isClosable: true 
            });
            const createdHospitalId = data.data?.hospital?.id;
            setForm(initialForm);
            if (createdHospitalId) {
                navigate(`/select-plan?hospital_id=${createdHospitalId}&onboarding=1`);
            }
        } catch (err) {
            console.error(err);
            toast({ status: 'error', title: 'Create failed', description: err.message, duration: 4000, isClosable: true });
        } finally {
            setSubmitting(false);
        }
    };

    // Handle Edit
    const handleEdit = (hospital) => {
        setEditingHospital(hospital);
        setEditForm({
            hospital_id: hospital.hospital_id,
            facility_type: hospital.facility_type || 'hospital',
            doctors: hospital.planned_doctors ?? '',
            overnight_stays: hospital.overnight_stays == null ? '' : String(hospital.overnight_stays),
            speciality: hospital.speciality || '',
            country_id: hospital.country_id || '',
            hospital_name: hospital.hospital_name || '',
            hospital_code: hospital.hospital_code || '',
            address: hospital.address || '',
            contact_number: hospital.contact_number || '',
            email: hospital.email || '',
            registration_fee: hospital.registration_fee ?? '0',
            logo: null,
        });
        onEditOpen();
    };

    const handleUpdate = async () => {
        if (!editForm.hospital_name || !editForm.country_id || !editForm.email) {
            toast({ status: 'error', title: 'Missing fields', description: 'Hospital name, country, and email are required.', duration: 3000, isClosable: true });
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(editForm.email)) {
            toast({ status: 'error', title: 'Invalid email', description: 'Please enter a valid email address.', duration: 3000, isClosable: true });
            return;
        }

        try {
            setSubmitting(true);
            const formData = new FormData();
            formData.append('country_id', editForm.country_id);
            formData.append('hospital_name', editForm.hospital_name);
            if (editForm.doctors && editForm.overnight_stays) { formData.append('doctors', editForm.doctors); formData.append('overnight_stays', editForm.overnight_stays); }
            formData.append('speciality', editForm.speciality || '');
            formData.append('hospital_code', editForm.hospital_code || '');
            formData.append('address', editForm.address);
            formData.append('contact_number', editForm.contact_number);
            formData.append('email', editForm.email);
            formData.append('registration_fee', editForm.registration_fee ?? '');
            if (editForm.logo) formData.append('logo', editForm.logo);

            const res = await fetch(`${API_BASE}/hospital-info/${editForm.hospital_id}`, { 
                method: 'PUT', 
                body: formData 
            });
            const data = await res.json();

            if (!res.ok) throw new Error(data.message || 'Failed to update hospital');

            setHospitals((prev) => prev.map((h) => 
                h.hospital_id === editForm.hospital_id ? data.data : h
            ));
            
            toast({ status: 'success', title: 'Hospital Updated Successfully', duration: 4000, isClosable: true });
            onEditClose();
            resetEditForm();
        } catch (err) {
            console.error(err);
            toast({ status: 'error', title: 'Update failed', description: err.message, duration: 4000, isClosable: true });
        } finally {
            setSubmitting(false);
        }
    };

    const handleCloseModal = () => { resetForm(); setParams({}); };

    const handleViewDetails = (hospital) => { setSelectedHospital(hospital); onViewOpen(); };

    const toggleStatus = async (hospital) => {
        const nextStatus = !hospital.is_active;
        try {
            setUpdatingStatusId(hospital.hospital_id);
            const res = await fetch(`${API_BASE}/hospital-info/${hospital.hospital_id}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_active: nextStatus }),
            });
            if (!res.ok) throw new Error('Failed to update status');
            const body = await res.json();
            setHospitals((prev) => prev.map((h) => (h.hospital_id === hospital.hospital_id ? body.data : h)));
            toast({ status: 'success', title: 'Status updated', description: `${hospital.hospital_name} is now ${nextStatus ? 'active' : 'inactive'}`, duration: 3000, isClosable: true });
        } catch (err) {
            console.error(err);
            toast({ status: 'error', title: 'Update failed', description: err.message, duration: 3000, isClosable: true });
        } finally {
            setUpdatingStatusId(null);
        }
    };

    const handleImageError = (hospitalId) => { setImageErrors(prev => ({ ...prev, [hospitalId]: true })); };

    if (loading) {
        return (
            <Flex align="center" justify="center" minH="50vh" bg={bgColor}>
                <VStack spacing={4}>
                    <Spinner size="xl" color="blue.500" thickness="4px" />
                    <Text color={textColor} fontWeight="medium">Loading Directory...</Text>
                </VStack>
            </Flex>
        );
    }

    if (error) {
        return (
            <Flex align="center" justify="center" minH="50vh" bg={bgColor}>
                <Alert status="error" maxW="md" borderRadius="xl" boxShadow="xl" p={8}>
                    <AlertIcon boxSize={6} />
                    <Box>
                        <Text fontWeight="bold" fontSize="lg">Something went wrong</Text>
                        <Text mt={1}>{error}</Text><Button mt={3} onClick={loadData}>Retry</Button>
                    </Box>
                </Alert>
            </Flex>
        );
    }

    return (
        <Box className="ws-overview">
            <Container maxW="none" p={0}>
                {!isOpen && <>
                <div className="ws-title"><h1>Hospital directory</h1>
                    <Link className="ws-primary" to="?action=register"><AddIcon boxSize={3}/>Register hospital</Link>
                </div>
                <Card bg={cardBg} borderWidth="1px" borderColor={borderColor} shadow="sm" borderRadius="lg" overflow="hidden">
                    <Flex p={4} gap={3} wrap="wrap" align="center">
                        <InputGroup maxW="360px"><InputLeftElement><SearchIcon color="gray.500"/></InputLeftElement>
                        <Input aria-label="Search hospitals" placeholder="Search name, code, country or email" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}/></InputGroup>
                        <Select aria-label="Filter by activation status" w="auto" value={status} onChange={e => setStatus(e.target.value)}>
                            <option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
                        </Select>
                        <Text fontSize="sm" color={textColor}>{filteredHospitals.length} hospitals</Text>
                        <IconButton ml="auto" aria-label="Refresh hospitals" icon={<RepeatIcon/>} variant="outline" onClick={loadData}/>
                    </Flex>
                    <Box overflowX="auto">
                        <Table variant="simple">
                            <Thead bg={subtleBg}>
                                <Tr>
                                    <Th width="80px" borderBottom="2px solid" borderColor={borderColor}>Logo</Th>
                                    <Th minW="220px" borderBottom="2px solid" borderColor={borderColor}>Hospital Information</Th>
                                    <Th minW="200px" borderBottom="2px solid" borderColor={borderColor}>Contact</Th>
                                    <Th minW="120px" borderBottom="2px solid" borderColor={borderColor}>Admin</Th>
                                    <Th width="110px" borderBottom="2px solid" borderColor={borderColor}>Status</Th>
                                    <Th width="160px" textAlign="center" borderBottom="2px solid" borderColor={borderColor}>Actions</Th>
                                </Tr>
                            </Thead>
                            <Tbody>
                                {filteredHospitals.map((item) => (
                                    <Tr 
                                        key={item.hospital_id} 
                                        transition="all 0.2s"
                                        _hover={{ bg: subtleBg, shadow: 'sm' }}
                                        cursor="pointer"
                                        onClick={() => handleViewDetails(item)}
                                    >
                                        <Td borderWidth="0">
                                            <Center>
                                                {item.logo_url && !imageErrors[item.hospital_id] ? (
                                                    <Image
                                                        src={item.logo_url}
                                                        alt={item.hospital_name}
                                                        boxSize="48px"
                                                        objectFit="contain"
                                                        borderRadius="xl"
                                                        bg="white"
                                                        p={1}
                                                        shadow="sm"
                                                        borderWidth="1px"
                                                        borderColor={borderColor}
                                                        onError={() => handleImageError(item.hospital_id)}
                                                        fallback={
                                                            <Avatar size="md" borderRadius="xl" bg="blue.50" icon={<FaBuildingColumns size="18px" color="#3182ce" />} />
                                                        }
                                                    />
                                                ) : (
                                                    <Avatar size="md" borderRadius="xl" bg="blue.50" icon={<FaBuildingColumns size="18px" color="#3182ce" />} />
                                                )}
                                            </Center>
                                        </Td>
                                        <Td borderWidth="0">
                                            <Text fontWeight="bold" color={headingColor} fontSize="md" lineHeight="1.2">
                                                {item.hospital_name}
                                            </Text>
                                            {item.hospital_code && (
                                                <Badge colorScheme="gray" variant="subtle" borderRadius="md" px={2} py={0.5} fontSize="sm" mt={1}>
                                                    Code: {item.hospital_code}
                                                </Badge>
                                            )}
                                            <Wrap spacing={2} mt={2}>
                                                <WrapItem>
                                                    <Badge colorScheme="blue" variant="subtle" borderRadius="md" px={2} py={0.5} fontSize="sm">
                                                        <HStack spacing={1}><Icon as={FaGlobeAmericas} boxSize={3} /> <Text>{item.country_name || '—'}</Text></HStack>
                                                    </Badge>
                                                </WrapItem>
                                                {item.currency_code && (
                                                    <WrapItem>
                                                        <Badge colorScheme="purple" variant="subtle" borderRadius="md" px={2} py={0.5} fontSize="sm">
                                                            {item.currency_code}
                                                        </Badge>
                                                    </WrapItem>
                                                )}
                                            </Wrap>
                                            {item.address && (
                                                <HStack spacing={1} mt={1.5}>
                                                    <RiMapPin5Fill size="12px" color="gray.500" />
                                                    <Text fontSize="sm" color={textColor} noOfLines={1}>
                                                        {item.address}
                                                    </Text>
                                                </HStack>
                                            )}
                                        </Td>
                                        <Td borderWidth="0">
                                            <Stack spacing={1.5}>
                                                {item.email && (
                                                    <HStack spacing={2}>
                                                        <EmailIcon color="gray.400" boxSize="12px" />
                                                        <Text fontSize="sm" color={textColor}>{item.email}</Text>
                                                    </HStack>
                                                )}
                                                {item.contact_number && (
                                                    <HStack spacing={2}>
                                                        <PhoneIcon color="gray.400" boxSize="12px" />
                                                        <Text fontSize="sm" color={textColor}>{item.contact_number}</Text>
                                                    </HStack>
                                                )}
                                            </Stack>
                                        </Td>
                                        <Td borderWidth="0">
                                            {item.admin_first_name ? (
                                                <HStack spacing={2}>
                                                    <Avatar size="xs" name={item.admin_first_name} />
                                                    <Text fontSize="sm" fontWeight="medium" color={headingColor}>{item.admin_first_name}</Text>
                                                </HStack>
                                            ) : (
                                                <Text fontSize="sm" color="gray.400" fontStyle="italic">Not assigned</Text>
                                            )}
                                        </Td>
                                        <Td borderWidth="0">
                                            <Badge 
                                                colorScheme={item.is_active ? 'green' : 'red'} 
                                                variant="subtle" 
                                                borderRadius="full" 
                                                px={3} 
                                                py={1}
                                                fontSize="sm"
                                                fontWeight="bold"
                                            >
                                                {item.is_active ? 'Active' : 'Inactive'}
                                            </Badge>
                                        </Td>
                                        <Td borderWidth="0" onClick={(e) => e.stopPropagation()}>
                                            <HStack spacing={1} justify="center">
                                                <Tooltip label="View Details" hasArrow>
                                                    <IconButton
                                                        size="sm"
                                                        icon={<ViewIcon />}
                                                        onClick={() => handleViewDetails(item)}
                                                        variant="ghost"
                                                        colorScheme="blue"
                                                        borderRadius="lg"
                                                        aria-label="View details"
                                                    />
                                                </Tooltip>
                                                <Tooltip label="Edit Hospital" hasArrow>
                                                    <IconButton
                                                        size="sm"
                                                        icon={<EditIcon />}
                                                        onClick={() => handleEdit(item)}
                                                        variant="ghost"
                                                        colorScheme="purple"
                                                        borderRadius="lg"
                                                        aria-label="Edit hospital"
                                                    />
                                                </Tooltip>
                                                <Tooltip label={item.is_active ? 'Deactivate' : 'Activate'} hasArrow>
                                                    <IconButton
                                                        size="sm"
                                                        icon={item.is_active ? <WarningIcon /> : <CheckCircleIcon />}
                                                        onClick={() => toggleStatus(item)}
                                                        isLoading={updatingStatusId === item.hospital_id}
                                                        variant="ghost"
                                                        colorScheme={item.is_active ? 'red' : 'green'}
                                                        borderRadius="lg"
                                                        aria-label={item.is_active ? 'Deactivate' : 'Activate'}
                                                    />
                                                </Tooltip>
                                            </HStack>
                                        </Td>
                                    </Tr>
                                ))}
                            </Tbody>
                        </Table>
                    </Box>

                    {filteredHospitals.length === 0 && (
                        <Flex p={16} direction="column" align="center" justify="center">
                            <Icon as={FaHospitalAlt} boxSize={16} color="gray.300" mb={4} />
                            <Text color="gray.500" fontSize="lg" fontWeight="semibold">No hospitals found</Text>
                            <Text color="gray.400" fontSize="sm">Try adjusting your search or add a new hospital</Text>
                        </Flex>
                    )}
                </Card>

                </>}
                {isOpen && <section className="ws-registration">
                    <div className="ws-title"><h1>{showCredentials ? 'Hospital registered' : 'Register hospital'}</h1>
                    <Link to="/hospital-info">Back to directory</Link></div>
                    <form className="ws-panel" onSubmit={e => { e.preventDefault(); handleCreate(); }}>
                            {showCredentials && lastCreatedCredentials ? (
                                <VStack spacing={6} align="stretch">
                                    <Flex direction="column" align="center" py={4}>
                                        <Center w={20} h={20} borderRadius="full" bg="green.100" mb={4}>
                                            <CheckCircleIcon boxSize={10} color="green.500" />
                                        </Center>
                                        <Heading size="md" textAlign="center">Successfully Created!</Heading>
                                        <Text color={textColor} fontSize="sm" textAlign="center">Save these admin credentials securely</Text>
                                    </Flex>
                                    
                                    <Card bg="gray.50" p={6} borderRadius="md" borderWidth="2px" borderColor="blue.200" shadow="inner">
                                        <HStack mb={4} spacing={2}>
                                            <LockIcon color="blue.500" />
                                            <Text fontWeight="bold" fontSize="md" color="blue.700">Admin Login Credentials</Text>
                                        </HStack>
                                        <Stack spacing={4}>
                                            <Box bg="white" p={4} borderRadius="lg" borderWidth="1px">
                                                <Text fontSize="sm" fontWeight="bold" color="gray.500" mb={1}>Email Address</Text>
                                                <Code p={2} borderRadius="md" fontSize="md" display="block" bg="transparent" color="blue.900" fontWeight="bold">
                                                    {lastCreatedCredentials.email}
                                                </Code>
                                            </Box>
                                            <Box bg="white" p={4} borderRadius="lg" borderWidth="1px">
                                                <Text fontSize="sm" fontWeight="bold" color="gray.500" mb={1}>Password</Text>
                                                <Code p={2} borderRadius="md" fontSize="md" display="block" bg="transparent" color="blue.900" fontWeight="bold">
                                                    {lastCreatedCredentials.password}
                                                </Code>
                                            </Box>
                                        </Stack>
                                        <Alert status="warning" mt={5} borderRadius="lg" variant="subtle" borderWidth="1px" borderColor="orange.200">
                                            <AlertIcon />
                                            <Text fontSize="sm" fontWeight="medium">⚠️ Please save these credentials. The password will not be shown again.</Text>
                                        </Alert>
                                    </Card>
                                </VStack>
                            ) : (
                                <VStack spacing={8} align="stretch">
                                    {/* Section 1: Hospital Info */}
                                    <Box>
                                        <Heading size="sm" mb={4} color="gray.500" fontWeight="bold">Hospital details</Heading>
                                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="semibold" fontSize="sm">How many doctors?</FormLabel>
                                                <Input name="doctors" type="number" min={1} max={500} value={form.doctors} onChange={handleInputChange} placeholder="e.g., 3" size="md" borderRadius="md" />
                                            </FormControl>
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="semibold" fontSize="sm">Do patients stay overnight?</FormLabel>
                                                <Select name="overnight_stays" value={form.overnight_stays} onChange={handleInputChange} placeholder="Choose" size="md" borderRadius="md">
                                                    <option value="false">No, they go home the same day</option>
                                                    <option value="true">Yes, we admit patients</option>
                                                </Select>
                                            </FormControl>
                                            <MasterDataBox facility={viewFor(form.doctors, form.overnight_stays === 'true')} value={form.masters} onChange={(masters) => setForm((prev) => ({ ...prev, masters }))} />
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="semibold" fontSize="sm">Hospital Name</FormLabel>
                                                <Input name="hospital_name" value={form.hospital_name} onChange={handleInputChange} placeholder="e.g., City Care Hospital" size="md" borderRadius="md" />
                                                <FormHelperText fontSize="sm">This will also become the admin's first name</FormHelperText>
                                            </FormControl>
                                            <FormControl>
                                                <FormLabel fontWeight="semibold" fontSize="sm">Hospital Code</FormLabel>
                                                <Input name="hospital_code" value={form.hospital_code} onChange={handleInputChange} placeholder="e.g., CCH-001" size="md" borderRadius="md" />
                                                <FormHelperText fontSize="sm">Optional unique identifier for the hospital</FormHelperText>
                                            </FormControl>
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="semibold" fontSize="sm">Country</FormLabel>
                                                <Select name="country_id" value={form.country_id} onChange={handleInputChange} placeholder="Select country" size="md" borderRadius="md">
                                                    {countries.map((c) => (
                                                        <option key={c.country_id} value={c.country_id}>{c.country_name} ({c.currency_code})</option>
                                                    ))}
                                                </Select>
                                            </FormControl>
                                            <FormControl>
                                                <FormLabel fontWeight="semibold" fontSize="sm">Address</FormLabel>
                                                <Input name="address" value={form.address} onChange={handleInputChange} placeholder="Street, City, State, Postal Code" size="md" borderRadius="md" />
                                            </FormControl>
                                        </SimpleGrid>
                                    </Box>

                                    {/* Section 2: Contact & Logo */}
                                    <Box>
                                        <Heading size="sm" mb={4} color="gray.500" fontWeight="bold">Contact and logo</Heading>
                                        <VStack spacing={4} align="stretch">
                                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} w="full">
                                                <FormControl>
                                                    <FormLabel fontWeight="semibold" fontSize="sm">Contact Number</FormLabel>
                                                    <Input name="contact_number" value={form.contact_number} onChange={handleInputChange} placeholder="+1 234 567 890" size="md" borderRadius="md" />
                                                </FormControl>
                                                <FormControl>
                                                    <FormLabel fontWeight="semibold" fontSize="sm">Hospital Logo</FormLabel>
                                                    <Input type="file" accept="image/*" onChange={handleFileChange} size="md" borderRadius="md" p={1} />
                                                    <FormHelperText fontSize="sm">PNG, JPG up to 5MB</FormHelperText>
                                                </FormControl>
                                            </SimpleGrid>
                                        </VStack>
                                    </Box>

                                    {/* Section 3: Administrator access */}
                                    <Box>
                                        <Heading size="sm" mb={4} color="gray.500" fontWeight="bold">Administrator access</Heading>
                                        <VStack spacing={4} align="stretch">
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="semibold" fontSize="sm">Admin Email</FormLabel>
                                                <Input type="email" name="email" value={form.email} onChange={handleInputChange} placeholder="admin@hospital.com" size="md" borderRadius="md" />
                                                <FormHelperText fontSize="sm">This will be the admin login email</FormHelperText>
                                            </FormControl>
                                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} w="full">
                                                <FormControl isRequired>
                                                    <FormLabel fontWeight="semibold" fontSize="sm">Password</FormLabel>
                                                    <Input type="password" name="password" value={form.password} onChange={handleInputChange} placeholder="Min 6 characters" size="md" borderRadius="md" />
                                                </FormControl>
                                                <FormControl isRequired>
                                                    <FormLabel fontWeight="semibold" fontSize="sm">Confirm Password</FormLabel>
                                                    <Input type="password" name="confirm_password" value={form.confirm_password} onChange={handleInputChange} placeholder="Re-enter password" size="md" borderRadius="md" />
                                                </FormControl>
                                            </SimpleGrid>
                                            <Alert status="info" borderRadius="lg" fontSize="sm">
                                                <AlertIcon />
                                                <Text>Admin will be created as: <strong>"{form.hospital_name || 'Hospital Name'} Admin"</strong></Text>
                                            </Alert>
                                        </VStack>
                                    </Box>
                                </VStack>
                            )}
                    <Flex mt={6} pt={5} borderTopWidth="1px" justify="flex-end">
                            {showCredentials ? (
                                <Button colorScheme="blue" type="button" onClick={handleCloseModal} size="md" w="full" borderRadius="md" shadow="none">
                                    Done
                                </Button>
                            ) : (
                                <Flex justify="space-between" w="full">
                                    <Button variant="ghost" type="button" onClick={handleCloseModal} size="md" borderRadius="md">
                                        Cancel
                                    </Button>
                                    <Button 
                                        colorScheme="blue" 
                                        type="submit" 
                                        isLoading={submitting}
                                        size="md"
                                        shadow="none"
                                        borderRadius="md"
                                        isDisabled={!form.hospital_name || !form.country_id || !form.email || !form.password || !form.confirm_password}
                                    >
                                        Create Hospital & Admin
                                    </Button>
                                </Flex>
                            )}
                    </Flex>
                    </form>
                </section>}

                {/* Edit Hospital Modal */}
                <Modal isOpen={isEditOpen} onClose={() => { onEditClose(); resetEditForm(); }} size="2xl" isCentered>
                    <ModalOverlay bg="blackAlpha.600" />
                    <ModalContent borderRadius="2xl" overflow="hidden" shadow="2xl">
                        <ModalHeader bg="purple.50" py={6} borderBottomWidth="1px" borderColor={borderColor}>
                            <Heading size="lg" color="purple.700">Edit Hospital</Heading>
                            <Text fontSize="sm" color="purple.500" mt={1}>Update hospital information</Text>
                        </ModalHeader>
                        <ModalCloseButton mt={4} mr={4} borderRadius="full" />
                        <ModalBody py={8} maxH="70vh" overflowY="auto">
                            <VStack spacing={6} align="stretch">
                                <Box>
                                    <Heading size="sm" mb={4} color="gray.500">Hospital Details</Heading>
                                    <VStack spacing={4} bg={subtleBg} p={6} borderRadius="xl" borderWidth="1px" borderColor={borderColor}>
                                        <FormControl>
                                            <FormLabel fontWeight="semibold" fontSize="sm" htmlFor="edit-doctors">How many doctors?</FormLabel>
                                            <Input id="edit-doctors" name="doctors" type="number" min={1} max={500} value={editForm.doctors} onChange={handleEditInputChange} placeholder="Not asked yet" size="lg" borderRadius="xl" />
                                            <FormHelperText fontSize="sm">Once a plan is running, the plan's number of doctors counts instead.</FormHelperText>
                                            <FormLabel fontWeight="semibold" fontSize="sm" mt={3} htmlFor="edit-overnight">Do patients stay overnight?</FormLabel>
                                            <Select id="edit-overnight" name="overnight_stays" value={editForm.overnight_stays} onChange={handleEditInputChange} placeholder="Not asked yet">
                                                <option value="false">No, they go home the same day</option>
                                                <option value="true">Yes, we admit patients</option>
                                            </Select>
                                            <FormHelperText fontSize="sm">Up to 5 doctors with nobody overnight get the shorter menu. Ward, surgery and emergency pages show for everyone else.</FormHelperText>
                                            <FormLabel fontWeight="semibold" fontSize="sm" mt={3} htmlFor="edit-speciality">Speciality</FormLabel>
                                            <Select id="edit-speciality" name="speciality" value={sameSpeciality(editForm.speciality, editForm.facility_type)} onChange={handleEditInputChange}>
                                                <option value="">Not set (show all screens)</option>
                                                {specialitiesFor(editForm.facility_type).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                                            </Select>
                                        </FormControl>
                                        <FormControl isRequired>
                                            <FormLabel fontWeight="semibold" fontSize="sm">Hospital Name</FormLabel>
                                            <Input name="hospital_name" value={editForm.hospital_name} onChange={handleEditInputChange} size="lg" borderRadius="xl" />
                                        </FormControl>
                                        <FormControl>
                                            <FormLabel fontWeight="semibold" fontSize="sm">First-visit (registration) fee, ₹</FormLabel>
                                            <Input name="registration_fee" type="number" min="0" value={editForm.registration_fee} onChange={handleEditInputChange} size="lg" borderRadius="xl" />
                                            <FormHelperText fontSize="sm">Added to the bill only the first time a patient visits. Leave 0 for no fee.</FormHelperText>
                                        </FormControl>
                                        <FormControl>
                                            <FormLabel fontWeight="semibold" fontSize="sm">Hospital Code</FormLabel>
                                            <Input name="hospital_code" value={editForm.hospital_code} onChange={handleEditInputChange} placeholder="e.g., CCH-001" size="lg" borderRadius="xl" />
                                        </FormControl>
                                        <FormControl isRequired>
                                            <FormLabel fontWeight="semibold" fontSize="sm">Country</FormLabel>
                                            <Select name="country_id" value={editForm.country_id} onChange={handleEditInputChange} placeholder="Select country" size="lg" borderRadius="xl">
                                                {countries.map((c) => (
                                                    <option key={c.country_id} value={c.country_id}>{c.country_name} ({c.currency_code})</option>
                                                ))}
                                            </Select>
                                        </FormControl>
                                        <FormControl>
                                            <FormLabel fontWeight="semibold" fontSize="sm">Address</FormLabel>
                                            <Input name="address" value={editForm.address} onChange={handleEditInputChange} placeholder="Street, City, State, Postal Code" size="lg" borderRadius="xl" />
                                        </FormControl>
                                    </VStack>
                                </Box>

                                <Box>
                                    <Heading size="sm" mb={4} color="gray.500">Contact & Logo</Heading>
                                    <VStack spacing={4} bg={subtleBg} p={6} borderRadius="xl" borderWidth="1px" borderColor={borderColor}>
                                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} w="full">
                                            <FormControl>
                                                <FormLabel fontWeight="semibold" fontSize="sm">Contact Number</FormLabel>
                                                <Input name="contact_number" value={editForm.contact_number} onChange={handleEditInputChange} placeholder="+1 234 567 890" size="lg" borderRadius="xl" />
                                            </FormControl>
                                            <FormControl isRequired>
                                                <FormLabel fontWeight="semibold" fontSize="sm">Email</FormLabel>
                                                <Input type="email" name="email" value={editForm.email} onChange={handleEditInputChange} placeholder="admin@hospital.com" size="lg" borderRadius="xl" />
                                            </FormControl>
                                        </SimpleGrid>
                                        <FormControl>
                                            <FormLabel fontWeight="semibold" fontSize="sm">New Logo (Optional)</FormLabel>
                                            <Input type="file" accept="image/*" onChange={handleEditFileChange} size="lg" borderRadius="xl" p={1} />
                                            <FormHelperText fontSize="sm">Leave empty to keep current logo. PNG, JPG up to 5MB</FormHelperText>
                                        </FormControl>
                                    </VStack>
                                </Box>
                            </VStack>
                        </ModalBody>
                        <ModalFooter py={6} bg={subtleBg} borderTopWidth="1px" borderColor={borderColor}>
                            <Flex justify="space-between" w="full">
                                <Button variant="ghost" onClick={() => { onEditClose(); resetEditForm(); }} size="lg" borderRadius="xl">
                                    Cancel
                                </Button>
                                <Button 
                                    colorScheme="purple" 
                                    onClick={handleUpdate} 
                                    isLoading={submitting}
                                    size="lg"
                                    shadow="lg"
                                    borderRadius="xl"
                                    isDisabled={!editForm.hospital_name || !editForm.country_id || !editForm.email}
                                >
                                    Update Hospital
                                </Button>
                            </Flex>
                        </ModalFooter>
                    </ModalContent>
                </Modal>

                {/* View Hospital Details Modal */}
                <Modal isOpen={isViewOpen} onClose={onViewClose} size="lg" isCentered>
                    <ModalOverlay bg="blackAlpha.600" />
                    <ModalContent borderRadius="2xl" overflow="hidden" shadow="2xl">
                        {/* Header Banner */}
                        <Box bg="blue.500" p={6} position="relative">
                            <ModalCloseButton color="white" mt={2} mr={2} borderRadius="full" _hover={{ bg: 'whiteAlpha.200' }} />
                            <Flex direction="column" align="center" mt={4}>
                                {selectedHospital?.logo_url && !imageErrors[selectedHospital.hospital_id] ? (
                                    <Avatar 
                                        src={selectedHospital.logo_url} 
                                        name={selectedHospital.hospital_name}
                                        size="xl"
                                        borderRadius="2xl"
                                        borderWidth="4px"
                                        borderColor="white"
                                        shadow="xl"
                                        onError={() => handleImageError(selectedHospital.hospital_id)}
                                    />
                                ) : (
                                    <Avatar 
                                        size="xl"
                                        borderRadius="2xl"
                                        borderWidth="4px"
                                        borderColor="white"
                                        shadow="xl"
                                        bg="blue.100"
                                        icon={<FaBuildingColumns size="30px" color="#3182ce" />}
                                    />
                                )}
                                <Heading size="lg" mt={4} color="white" textAlign="center">{selectedHospital?.hospital_name}</Heading>
                                {selectedHospital?.hospital_code && (
                                    <Badge colorScheme="whiteAlpha" variant="subtle" mt={1} px={3} py={1} borderRadius="full" fontSize="sm">
                                        Code: {selectedHospital.hospital_code}
                                    </Badge>
                                )}
                                <Badge 
                                    mt={2} 
                                    colorScheme={selectedHospital?.is_active ? 'green' : 'red'} 
                                    borderRadius="full" 
                                    px={4} 
                                    py={1} 
                                    fontSize="sm" 
                                    fontWeight="bold"
                                    variant="solid"
                                >
                                    {selectedHospital?.is_active ? 'Active' : 'Inactive'}
                                </Badge>
                            </Flex>
                        </Box>

                        <ModalBody py={8}>
                            {selectedHospital && (
                                <VStack spacing={6} align="stretch">
                                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
                                        <Box bg={subtleBg} p={4} borderRadius="xl">
                                            <HStack mb={2} color="blue.500"><Icon as={FaGlobeAmericas} /><Text fontSize="sm" fontWeight="bold">Country</Text></HStack>
                                            <Text fontWeight="semibold">{selectedHospital.country_name} {selectedHospital.currency_code && `(${selectedHospital.currency_code})`}</Text>
                                        </Box>
                                        
                                        {selectedHospital.hospital_code && (
                                            <Box bg={subtleBg} p={4} borderRadius="xl">
                                                <HStack mb={2} color="blue.500"><Icon as={FaBuildingColumns} /><Text fontSize="sm" fontWeight="bold">Hospital Code</Text></HStack>
                                                <Text fontWeight="semibold">{selectedHospital.hospital_code}</Text>
                                            </Box>
                                        )}

                                        <Box bg={subtleBg} p={4} borderRadius="xl">
                                            <HStack mb={2} color="blue.500"><RiMapPin5Fill /><Text fontSize="sm" fontWeight="bold">Address</Text></HStack>
                                            <Text fontWeight="semibold">{selectedHospital.address || 'Not provided'}</Text>
                                        </Box>

                                        <Box bg={subtleBg} p={4} borderRadius="xl">
                                            <HStack mb={2} color="blue.500"><EmailIcon /><Text fontSize="sm" fontWeight="bold">Email</Text></HStack>
                                            <Text fontWeight="semibold">{selectedHospital.email || 'Not provided'}</Text>
                                        </Box>

                                        <Box bg={subtleBg} p={4} borderRadius="xl">
                                            <HStack mb={2} color="blue.500"><PhoneIcon /><Text fontSize="sm" fontWeight="bold">Phone</Text></HStack>
                                            <Text fontWeight="semibold">{selectedHospital.contact_number || 'Not provided'}</Text>
                                        </Box>
                                    </SimpleGrid>

                                    {selectedHospital.admin_first_name && (
                                        <Box bg="blue.50" p={5} borderRadius="xl" borderWidth="1px" borderColor="blue.100">
                                            <Text fontSize="sm" fontWeight="bold" color="blue.500" mb={3}>Administrator Details</Text>
                                            <Flex align="center" gap={4}>
                                                <Avatar name={selectedHospital.admin_first_name} size="md" />
                                                <Box>
                                                    <Text fontWeight="bold" fontSize="md">{selectedHospital.admin_first_name} {selectedHospital.admin_last_name}</Text>
                                                    <Text fontSize="sm" color={textColor}>{selectedHospital.admin_email}</Text>
                                                </Box>
                                            </Flex>
                                        </Box>
                                    )}

                                    <Flex justify="flex-end" pt={2}>
                                        <Text fontSize="sm" color="gray.400">
                                            Created on {new Date(selectedHospital.date_created).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                                        </Text>
                                    </Flex>
                                </VStack>
                            )}
                        </ModalBody>
                        <ModalFooter py={4} borderTopWidth="1px" borderColor={borderColor}>
                            <Button onClick={onViewClose} variant="outline" colorScheme="blue" size="lg" borderRadius="xl" w="full">
                                Close
                            </Button>
                        </ModalFooter>
                    </ModalContent>
                </Modal>
            </Container>
        </Box>
    );
};

export default HospitalInfo;