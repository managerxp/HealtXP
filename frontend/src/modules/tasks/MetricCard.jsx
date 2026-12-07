import React from 'react';
import {
  Card,
  CardBody,
  Flex,
  VStack,
  Text,
  Heading,
  HStack,
  Icon,
  Box,
} from '@chakra-ui/react';
import { FiTrendingUp } from 'react-icons/fi';

const MetricCard = ({ label, value, icon, trend, color = 'blue' }) => (
  <Card
    bg="white"
    borderLeftWidth="4px"
    borderLeftColor={`${color}.400`}
    _hover={{ shadow: 'md', transform: 'translateY(-2px)' }}
    transition="all 0.2s"
  >
    <CardBody>
      <Flex justify="space-between" align="center">
        <VStack align="start" spacing={0}>
          <Text fontSize="sm" color="gray.500">{label}</Text>
          <Heading size="lg">{value}</Heading>
          {trend && (
            <HStack spacing={1} mt={2}>
              <Icon as={FiTrendingUp} color="green.500" boxSize={3} />
              <Text fontSize="xs" color="green.500">{trend}</Text>
            </HStack>
          )}
        </VStack>
        <Box
          p={3}
          bg={`${color}.50`}
          borderRadius="lg"
        >
          <Icon as={icon} boxSize={6} color={`${color}.500`} />
        </Box>
      </Flex>
    </CardBody>
  </Card>
);

export default MetricCard;