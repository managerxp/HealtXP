import React from 'react';
import {
  Box,
  Flex,
  Heading,
  Text,
  Input,
  VStack,
  Icon,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
} from '@chakra-ui/react';

/**
 * Shared UI/UX design tokens & layout primitives matching `src/pages/Patients.jsx`
 * across all OT & Surgery Management screens.
 */
export const SURGERY_UI = {
  border: '#e8ecf1',
  rowBorder: '#f0f2f5',
  headerBg: '#fafbfc',
  hoverBg: '#f8f9fb',
  subtleBg: '#f5f7fa',
  pageBg: 'transparent',
  primary: '#1a73e8',
  primaryHover: '#1557b0',
  primarySoft: '#e8f0fe',
  textPrimary: '#2c3e50',
  textSecondary: '#5f6b7a',
  textMuted: '#7f8c9b',
  textPlaceholder: '#b0b8c4',
  dotGreen: '#27ae60',
  dotRed: '#ef4444',
  teal: '#0d9488',
  tealSoft: '#f0fdf4',
  purple: '#7c3aed',
  purpleSoft: '#f5f3ff',
  amber: '#d97706',
  amberSoft: '#fef3c7',
  danger: '#dc2626',
  dangerSoft: '#fef2f2',
};

export const TH_STYLE = {
  py: '10px',
  fontSize: '10px',
  fontWeight: '600',
  color: '#7f8c9b',
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  borderBottom: '1px solid #e8ecf1',
};

export const INPUT_STYLE = {
  size: 'sm',
  bg: 'white',
  borderColor: '#e8ecf1',
  borderRadius: '6px',
  fontSize: '12px',
  color: '#2c3e50',
  _hover: { borderColor: '#d0d5dd' },
  _focus: { borderColor: '#1a73e8', boxShadow: '0 0 0 1px #1a73e8' },
};

export const BTN_PRIMARY = {
  bg: '#1a73e8',
  color: 'white',
  size: 'sm',
  h: '32px',
  px: '14px',
  borderRadius: '6px',
  fontSize: '12px',
  fontWeight: '500',
  _hover: { bg: '#1557b0' },
  _active: { bg: '#0d47a1' },
};

export const BTN_OUTLINE = {
  size: 'sm',
  h: '32px',
  px: '12px',
  borderRadius: '6px',
  fontSize: '12px',
  fontWeight: '500',
  variant: 'outline',
  borderColor: '#d0d5dd',
  color: '#5f6b7a',
  bg: 'white',
  _hover: { bg: '#f5f7fa' },
};

export const CARD_BOX = {
  bg: 'white',
  border: '1px solid #e8ecf1',
  borderRadius: '8px',
  boxShadow: 'none',
};

export const SurgeryPageHeader = ({ title, count, subtitle, rightContent }) => (
  <Flex
    justify="space-between"
    align="center"
    mb="20px"
    pb="16px"
    borderBottom="1px solid #e8ecf1"
    wrap="wrap"
    gap="12px"
  >
    <Box>
      <Flex align="center" gap="10px" mb="4px">
        <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
          {title}
        </Heading>
        {count !== undefined && count !== null && (
          <Flex bg="#e8f0fe" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
            <Text fontSize="11px" fontWeight="600" color="#1a73e8">
              {count}
            </Text>
          </Flex>
        )}
      </Flex>
      {subtitle && (
        <Text fontSize="12px" color="#7f8c9b">
          {subtitle}
        </Text>
      )}
    </Box>
    {rightContent && <Box>{rightContent}</Box>}
  </Flex>
);

export const SurgerySearchBar = ({
  searchTerm,
  onSearchChange,
  placeholder = 'Search…',
  shownCount,
  totalCount,
  filters,
}) => (
  <Flex
    mb="16px"
    gap="12px"
    align="center"
    bg="white"
    border="1px solid #e8ecf1"
    borderRadius="8px"
    px="14px"
    py="10px"
    wrap="wrap"
  >
    <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>
      ⌕
    </Text>
    <Input
      placeholder={placeholder}
      value={searchTerm}
      onChange={(e) => onSearchChange(e.target.value)}
      variant="unstyled"
      fontSize="12.5px"
      color="#2c3e50"
      _placeholder={{ color: '#b0b8c4' }}
      flex="1"
      minW="180px"
    />
    {searchTerm && (
      <Box
        as="button"
        type="button"
        w="16px"
        h="16px"
        borderRadius="4px"
        bg="#e8ecf1"
        color="#7f8c9b"
        fontSize="10px"
        fontWeight="700"
        display="flex"
        alignItems="center"
        justifyContent="center"
        cursor="pointer"
        border="none"
        onClick={() => onSearchChange('')}
        _hover={{ bg: '#d0d5dd' }}
        lineHeight="1"
        flexShrink={0}
      >
        ×
      </Box>
    )}
    {filters}
    {(shownCount !== undefined || totalCount !== undefined) && (
      <>
        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />
        <Text fontSize="11px" color="#7f8c9b" flexShrink={0} whiteSpace="nowrap">
          {shownCount ?? 0} of {totalCount ?? shownCount ?? 0}
        </Text>
      </>
    )}
  </Flex>
);

export const SurgeryLoadingState = ({ message = 'Loading records…' }) => (
  <Flex justify="center" align="center" h="360px">
    <VStack spacing={3}>
      <Box
        w="24px"
        h="24px"
        border="2.5px solid #e8ecf1"
        borderTopColor="#1a73e8"
        borderRadius="50%"
        animation="spin 0.6s linear infinite"
        sx={{ '@keyframes spin': { to: { transform: 'rotate(360deg)' } } }}
      />
      <Text fontSize="12px" color="#7f8c9b">
        {message}
      </Text>
    </VStack>
  </Flex>
);

export const SurgeryEmptyState = ({ icon, title, subtitle, action }) => (
  <Flex
    justify="center"
    align="center"
    py="64px"
    bg="white"
    border="1px solid #e8ecf1"
    borderRadius="8px"
  >
    <VStack spacing="10px" textAlign="center" px={4}>
      <Box
        w="48px"
        h="48px"
        borderRadius="12px"
        bg="#f5f7fa"
        border="1px solid #e8ecf1"
        display="flex"
        alignItems="center"
        justifyContent="center"
      >
        {icon && <Icon as={icon} boxSize={5} color="#b0b8c4" />}
      </Box>
      <Text fontSize="13px" fontWeight="500" color="#5f6b7a">
        {title}
      </Text>
      {subtitle && (
        <Text fontSize="11px" color="#b0b8c4">
          {subtitle}
        </Text>
      )}
      {action}
    </VStack>
  </Flex>
);

export const SurgeryTableContainer = ({ children }) => (
  <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflowX="auto">
    {children}
  </Box>
);
