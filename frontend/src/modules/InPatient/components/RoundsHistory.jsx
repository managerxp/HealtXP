import React, { useState } from 'react';
import {
    Box,
    VStack,
    HStack,
    Text,
    Button,
    Card,
    CardBody,
    CardHeader,
    Center,
    Icon,
    Badge,
    SimpleGrid,
    Collapse,
    IconButton,
    Heading,
    Flex,
} from '@chakra-ui/react';
import {
    ChevronDownIcon,
    ChevronUpIcon,
} from '@chakra-ui/icons';
import {
    FileText,
} from 'lucide-react';
import { Spinner } from '@chakra-ui/react';

const progressStatusOptions = [
    { value: 'Ongoing', label: 'Ongoing', color: 'yellow' },
    { value: 'Improved', label: 'Improved', color: 'green' },
    { value: 'Stable', label: 'Stable', color: 'blue' },
    { value: 'Worsened', label: 'Worsened', color: 'red' },
    { value: 'Discharged', label: 'Discharged', color: 'purple' },
    { value: 'Transferred', label: 'Transferred', color: 'orange' }
];

const RoundsHistory = ({ rounds, loading, onAddNewRound }) => {
    const [expandedRound, setExpandedRound] = useState(null);

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const formatDateTime = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const toggleRoundExpansion = (roundId) => {
        setExpandedRound(expandedRound === roundId ? null : roundId);
    };

    return (
        <Card>
            <CardBody>
                <VStack spacing={6} align="stretch">
                    <Flex justify="space-between" align="center">
                        <Heading size="lg">Doctors Rounds History</Heading>
                        <Button
                            leftIcon={<FileText size={16} />}
                            onClick={onAddNewRound}
                            colorScheme="blue"
                            variant="outline"
                        >
                            Add New Round
                        </Button>
                    </Flex>

                    {loading ? (
                        <Center py={8}>
                            <VStack spacing={4}>
                                <Spinner size="lg" color="blue.500" />
                                <Text color="gray.600">Loading doctors rounds...</Text>
                            </VStack>
                        </Center>
                    ) : rounds.length === 0 ? (
                        <Center py={12}>
                            <VStack spacing={3}>
                                <Icon as={FileText} size={48} color="gray.300" />
                                <Text color="gray.500" fontSize="lg">No doctors rounds found</Text>
                                <Text color="gray.400" fontSize="sm">
                                    Create the first doctors round entry for this patient
                                </Text>
                                <Button
                                    colorScheme="blue"
                                    onClick={onAddNewRound}
                                    mt={4}
                                >
                                    Create First Round
                                </Button>
                            </VStack>
                        </Center>
                    ) : (
                        <VStack spacing={4} align="stretch">
                            {rounds.map((round) => {
                                const statusOption = progressStatusOptions.find(opt => opt.value === round.patient_progress_status);
                                return (
                                    <Card key={round.progress_id} variant="outline">
                                        <CardBody>
                                            <VStack spacing={4} align="stretch">
                                                <Flex justify="space-between" align="start">
                                                    <VStack align="start" spacing={1}>
                                                        <HStack>
                                                            <Text fontWeight="bold" fontSize="lg">
                                                                {formatDate(round.progress_date)}
                                                            </Text>
                                                            {statusOption && (
                                                                <Badge colorScheme={statusOption.color}>
                                                                    {round.patient_progress_status}
                                                                </Badge>
                                                            )}
                                                            <Badge colorScheme="blue">
                                                                Doctors Round
                                                            </Badge>
                                                        </HStack>
                                                        <Text color="gray.600" fontSize="sm">
                                                            Created by: {round.created_by_first_name} {round.created_by_last_name}
                                                        </Text>
                                                        <Text color="gray.500" fontSize="sm">
                                                            {formatDateTime(round.created_at)}
                                                        </Text>
                                                    </VStack>
                                                    <IconButton
                                                        icon={expandedRound === round.progress_id ? <ChevronUpIcon /> : <ChevronDownIcon />}
                                                        variant="ghost"
                                                        onClick={() => toggleRoundExpansion(round.progress_id)}
                                                        aria-label="Toggle round details"
                                                    />
                                                </Flex>

                                                <Collapse in={expandedRound === round.progress_id}>
                                                    <VStack spacing={4} align="stretch" pt={4}>
                                                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                                                            <Card>
                                                                <CardHeader pb={3}>
                                                                    <Heading size="sm" color="blue.600">Subjective Findings</Heading>
                                                                </CardHeader>
                                                                <CardBody pt={0}>
                                                                    <Text whiteSpace="pre-wrap">
                                                                        {round.subjective || 'No subjective findings recorded.'}
                                                                    </Text>
                                                                </CardBody>
                                                            </Card>

                                                            <Card>
                                                                <CardHeader pb={3}>
                                                                    <Heading size="sm" color="green.600">Objective Findings</Heading>
                                                                </CardHeader>
                                                                <CardBody pt={0}>
                                                                    <Text whiteSpace="pre-wrap">
                                                                        {round.objective || 'No objective findings recorded.'}
                                                                    </Text>
                                                                </CardBody>
                                                            </Card>

                                                            <Card>
                                                                <CardHeader pb={3}>
                                                                    <Heading size="sm" color="orange.600">Assessment</Heading>
                                                                </CardHeader>
                                                                <CardBody pt={0}>
                                                                    <Text whiteSpace="pre-wrap">
                                                                        {round.assessment || 'No assessment recorded.'}
                                                                    </Text>
                                                                </CardBody>
                                                            </Card>

                                                            <Card>
                                                                <CardHeader pb={3}>
                                                                    <Heading size="sm" color="purple.600">Treatment Plan</Heading>
                                                                </CardHeader>
                                                                <CardBody pt={0}>
                                                                    <Text whiteSpace="pre-wrap">
                                                                        {round.plan || 'No treatment plan recorded.'}
                                                                    </Text>
                                                                </CardBody>
                                                            </Card>
                                                        </SimpleGrid>

                                                        {round.treatment_modifications && round.treatment_modifications.length > 0 && (
                                                            <Card>
                                                                <CardHeader pb={3}>
                                                                    <Heading size="sm">Treatment Modifications</Heading>
                                                                </CardHeader>
                                                                <CardBody pt={0}>
                                                                    <VStack align="stretch" spacing={2}>
                                                                        {round.treatment_modifications.map((mod, index) => (
                                                                            <HStack key={index} justify="space-between">
                                                                                <Text fontWeight="medium">{mod.medication}</Text>
                                                                                <Text color="gray.600">{mod.modification}</Text>
                                                                            </HStack>
                                                                        ))}
                                                                    </VStack>
                                                                </CardBody>
                                                            </Card>
                                                        )}

                                                        {round.progress_notes && (
                                                            <Card>
                                                                <CardHeader pb={3}>
                                                                    <Heading size="sm">Additional Notes</Heading>
                                                                </CardHeader>
                                                                <CardBody pt={0}>
                                                                    <Text whiteSpace="pre-wrap">{round.progress_notes}</Text>
                                                                </CardBody>
                                                            </Card>
                                                        )}
                                                    </VStack>
                                                </Collapse>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                );
                            })}
                        </VStack>
                    )}
                </VStack>
            </CardBody>
        </Card>
    );
};

export default RoundsHistory;