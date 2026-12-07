import { Box, Flex, Text, Badge, Tooltip } from "@chakra-ui/react";
import { FaBed } from "react-icons/fa";

const BedCard = ({ bed, onClick, isSelected = false, size = "md" }) => {

  const sizeStyles = {
    sm: {
      padding: 2,
      iconSize: 12,
      fontSize: "xs",
      badgeSize: "xs",
    },
    md: {
      padding: 3,
      iconSize: 16,
      fontSize: "sm",
      badgeSize: "sm",
    },
    lg: {
      padding: 4,
      iconSize: 20,
      fontSize: "md",
      badgeSize: "md",
    },
  };

  const styles = sizeStyles[size];
  const statusColor = getStatusColor(bed.status);

  return (
    <Tooltip
      label={`${bed.bed_number} - ${bed.bed_type} (${bed.status})`}
      placement="top"
      hasArrow
    >
      <Box
        p={styles.padding}
        bg={isSelected ? "blue.50" : "white"}
        border="2px solid"
        borderColor={isSelected ? "blue.300" : getBorderColor(bed.status)}
        borderRadius="lg"
        cursor="pointer"
        transition="all 0.2s"
        _hover={{
          transform: "translateY(-2px)",
          boxShadow: "md",
          borderColor: isSelected
            ? "blue.400"
            : getHoverBorderColor(bed.status),
        }}
        onClick={() => onClick(bed)}
        position="relative"
        minW={size === "sm" ? "80px" : "100px"}
        textAlign="center"
      >
        {/* Bed Icon */}
        <Flex justify="center" mb={2}>
          <FaBed size={styles.iconSize} color={getIconColor(bed.status)} />
        </Flex>

        {/* Bed Number */}
        <Text
          fontWeight="bold"
          color="gray.800"
          fontSize={styles.fontSize}
          mb={1}
        >
          {bed.bed_number}
        </Text>

        {/* Status Badge */}
        <Badge
          colorScheme={statusColor}
          variant="subtle"
          size={styles.badgeSize}
          borderRadius="full"
          px={2}
        >
          {bed.status}
        </Badge>

        {/* Type indicator */}
        <Text
          fontSize={size === "sm" ? "2xs" : "xs"}
          color="gray.500"
          mt={1}
          noOfLines={1}
        >
          {bed.bed_type}
        </Text>

        {/* Occupied indicator */}
        {bed.status === "Occupied" && (
          <Box
            position="absolute"
            top={1}
            right={1}
            w={2}
            h={2}
            bg="red.500"
            borderRadius="full"
          />
        )}
      </Box>
    </Tooltip>
  );
};

// Helper functions for colors
const getStatusColor = (status) => {
  const colors = {
    Available: "green",
    Occupied: "red",
    Maintenance: "orange",
    Reserved: "blue",
  };
  return colors[status] || "gray";
};

const getBorderColor = (status) => {
  const colors = {
    Available: "green.200",
    Occupied: "red.200",
    Maintenance: "orange.200",
    Reserved: "blue.200",
  };
  return colors[status] || "gray.200";
};

const getHoverBorderColor = (status) => {
  const colors = {
    Available: "green.300",
    Occupied: "red.300",
    Maintenance: "orange.300",
    Reserved: "blue.300",
  };
  return colors[status] || "gray.300";
};

const getIconColor = (status) => {
  const colors = {
    Available: "#38A169",
    Occupied: "#E53E3E",
    Maintenance: "#DD6B20",
    Reserved: "#3182CE",
  };
  return colors[status] || "#718096";
};

export default BedCard;
