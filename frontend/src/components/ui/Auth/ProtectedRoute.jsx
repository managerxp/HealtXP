import { useAuth } from '../../../context/AuthContext';
import { Navigate, useLocation } from 'react-router-dom';
import { Spinner, Flex, Text } from '@chakra-ui/react';

const ProtectedRoute = ({ children, allowWithoutSubscription = false, superAdminOnly = false }) => {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <Flex
        height="100vh"
        alignItems="center"
        justifyContent="center"
        flexDirection="column"
        bg="#F1F1F1"
      >
        <Spinner
          thickness="4px"
          speed="0.65s"
          emptyColor="gray.200"
          color="#111111"
          size="xl"
          mb={4}
        />
        <Text color="#161616" fontSize="lg">
          Loading HealthXP Workspace...
        </Text>
      </Flex>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const isSuperAdmin = user?.role?.toLowerCase() === 'super admin';
  if (
    !allowWithoutSubscription &&
    !isSuperAdmin &&
    user &&
    user.has_active_subscription === false &&
    location.pathname !== '/select-plan'
  ) {
    return <Navigate to="/select-plan" replace />;
  }

  if (superAdminOnly && !isSuperAdmin) return <Navigate to="/dashboard" replace />;

  return children;
};

export default ProtectedRoute;
