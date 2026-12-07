import { useAuth } from '../../../context/AuthContext';
import { Navigate } from 'react-router-dom';
import { Box, Spinner, Flex, Text } from '@chakra-ui/react';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <Flex
        height="100vh"
        alignItems="center"
        justifyContent="center"
        flexDirection="column"
        bg="medical.50"
      >
        <Spinner
          thickness="4px"
          speed="0.65s"
          emptyColor="gray.200"
          color="medical.500"
          size="xl"
          mb={4}
        />
        <Text color="medical.600" fontSize="lg">
          Loading EMR System...
        </Text>
      </Flex>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

export default ProtectedRoute;