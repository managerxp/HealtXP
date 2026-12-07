import { Center, VStack, Spinner, Text } from '@chakra-ui/react';
import React from 'react'

function SpinnerComponent({ text }) {
    return (
        <Center h="400px">
            <VStack spacing={4}>
                <Spinner size="xl" color="medical.500" thickness="4px" />
                <Text color="gray.500">{text}</Text>
            </VStack>
        </Center>
    );
}

export default SpinnerComponent