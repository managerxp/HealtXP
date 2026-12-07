import {
    Accordion,
    AccordionItem,
    AccordionButton,
    AccordionPanel,
    AccordionIcon,
    Box,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Button,
    Spinner,
    Stack,
    Text,
    useToast
} from '@chakra-ui/react'
import { floorMasterAPI } from '../../../utils/api';
import { useState } from 'react';
import OverlaySpinner from '../OverlaySpinner/OverlaySpinner';

function AccordionUI({ buildingOptions, handleEdit }) {

    const toast = useToast();
    const [floorsData, setFloorsData] = useState({});
    const [loadingBuildings, setLoadingBuildings] = useState({});
    const [expandedIndex, setExpandedIndex] = useState(-1);
    const [deletingFloors, setDeletingFloors] = useState({});

    const getFloorsByBuildingId = async (building_id) => {
        // If data already exists and we're opening the same accordion, don't fetch again
        if (floorsData[building_id]) {
            return;
        }

        setLoadingBuildings(prev => ({ ...prev, [building_id]: true }));

        try {
            const response = await floorMasterAPI.getFloorsByBuildingId(building_id);
            setFloorsData(prev => ({
                ...prev,
                [building_id]: response.data
            }));
        } catch (error) {
            console.error(error);
            setFloorsData(prev => ({
                ...prev,
                [building_id]: []
            }));
        } finally {
            setLoadingBuildings(prev => ({ ...prev, [building_id]: false }));
        }
    };

  

    //delete
    const handleDelete = async (floor) => {
        setDeletingFloors(prev => ({ ...prev, [floor.floor_id]: true }));
        try {
            const response = await floorMasterAPI.deleteFloor(floor.floor_id);

            //filtering buildings after delection
            setFloorsData(prev => ({
                ...prev,
                [floor.building_id]: prev[floor.building_id].filter(f => f.floor_id !== floor.floor_id)
            }));

            toast({
                title: 'Success',
                description: `${response.data.message}`,
                status: 'success',
                duration: 3000,
                isClosable: true,
            });

        } catch (error) {
            console.error(error);
            toast({
                title: 'Failed',
                description: `Deletion Failed`,
                status: 'error',
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setDeletingFloors(prev => ({ ...prev, [floor.floor_id]: false }));
        };
    };

    const handleAccordionChange = (index) => {
        setExpandedIndex(index);

        if (index !== -1) {
            const buildingId = buildingOptions[index]?.building_id;
            if (buildingId) {
                getFloorsByBuildingId(buildingId);
            }
        }
    };


    return (
        <Accordion
            allowToggle
            index={expandedIndex}
            onChange={handleAccordionChange}
        >
            {buildingOptions.map((building) => (
                <AccordionItem key={building.building_id}>
                    <h2>
                        <AccordionButton _expanded={{ bg: 'medical.600', color: 'white' }}>
                            <Box as="span" flex='1' textAlign='left'>
                                {building.building_name}
                            </Box>
                            <AccordionIcon />
                        </AccordionButton>
                    </h2>
                    <AccordionPanel pb={4}>
                        {loadingBuildings[building.building_id] ? (
                            <Stack direction="row" spacing={4} align="center" justify="center" py={8}>
                                <Spinner size="lg" />
                                <Text>Loading floors...</Text>
                            </Stack>
                        ) : floorsData[building.building_id] ? (
                            floorsData[building.building_id].length > 0 ? (
                                <Table variant="simple" size="sm">
                                    <Thead>
                                        <Tr>
                                            <Th>Floor Code</Th>
                                            <Th>Floor Name</Th>
                                            <Th>Description</Th>
                                            <Th>Total Wards</Th>
                                            <Th>Status</Th>
                                            <Th>Actions</Th>
                                        </Tr>
                                    </Thead>
                                    <Tbody>
                                        {floorsData[building.building_id].map((floor) => (
                                            <Tr key={floor.floor_id}>
                                                <Td>{floor.floor_code}</Td>
                                                <Td>{floor.floor_name}</Td>
                                                <Td>{floor.description}</Td>
                                                {floor.total_wards !== null ?
                                                    (
                                                        <Td>{floor.total_wards}</Td>
                                                    ) :
                                                    (<Td>N/A</Td>)
                                                }
                                                <Td>
                                                    <Box
                                                        color={floor.status === 'Active' ? 'green.500' : 'red.500'}
                                                        fontWeight="bold"
                                                    >
                                                        {floor.status}
                                                    </Box>
                                                </Td>
                                                <Td>
                                                    <Stack direction="row" spacing={2}>
                                                        <Button
                                                            size="sm"
                                                            colorScheme="blue"
                                                            onClick={() => handleEdit(floor)}
                                                        >
                                                            Edit
                                                        </Button>
                                                        <Button
                                                            size="sm"
                                                            colorScheme="red"
                                                            onClick={() => handleDelete(floor)}
                                                            isLoading={deletingFloors[floor.floor_id]}
                                                            loadingText="Deleting"
                                                        >
                                                            Delete
                                                        </Button>
                                                    </Stack>
                                                </Td>
                                            </Tr>
                                        ))}
                                    </Tbody>
                                </Table>
                            ) : (
                                <Text textAlign="center" py={4} color="gray.500">
                                    No floors found for this building.
                                </Text>
                            )
                        ) : (
                            <Text textAlign="center" py={4} color="gray.500">
                                Click to load floors data.
                            </Text>
                        )}
                    </AccordionPanel>
                </AccordionItem>
            ))}


        </Accordion>
    )
}

export default AccordionUI