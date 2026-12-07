import { Center, VStack, Spinner, Text, Box, Portal } from "@chakra-ui/react";

function OverlaySpinner({ text }) {
    return (
        <Portal>
            <Box
                position="fixed"
                top="0"
                left="0"
                width="100vw"
                height="100vh"
                bg="rgba(255, 255, 255, 0.7)" // transparent background overlay
                zIndex="overlay" // ensures it’s above other UI
            >
                <Center h="100%">
                    <VStack spacing={4}>
                        <Spinner size="xl" color="medical.500" thickness="4px" />
                        <Text color="gray.600">{text}</Text>
                    </VStack>
                </Center>
            </Box>
        </Portal>
    );
}

export default OverlaySpinner;
