// components/PreviousWorkLocations.jsx
import {
  Box,
  VStack,
  Text,
  Badge,
  HStack,
  Icon,
  Flex,
  Radio,
  RadioGroup,
  Stack,
  Alert,
  AlertIcon,
  Spinner,
  Card,
  CardBody,
  SimpleGrid,
} from "@chakra-ui/react";
import {
  FaMapMarkerAlt,
  FaBuilding,
  FaDoorOpen,
  FaBed,
  FaHistory,
} from "react-icons/fa";

const PreviousWorkLocations = ({
  workLocations = [],
  selectedLocationId,
  onPrevLocationSelect,
  isLoading = false,
}) => {
  // Group locations by type for better organization
  const wardLocations = workLocations.filter(
    (loc) => loc.location_type === "ward"
  );

  const roomLocationsInWards = workLocations.filter(
    (loc) => loc.location_type === "ward_room"
  );

  const roomLocationsInFloors = workLocations.filter(
    (loc) => loc.location_type === "floor_room"
  );

  const formatLocationText = (location) => {
    return (
      location.location_text ||
      `${location.building?.building_name || ""} → ${
        location.floor?.floor_name || ""
      } → ${location.ward?.ward_name || ""}${
        location.room ? ` → ${location.room.room_name}` : ""
      }`
    );
  };

  const getLocationIcon = (locationType) => {
    return locationType === "ward" ? FaDoorOpen : FaBed;
  };

  const getLocationColor = (locationType) => {
    return locationType === "ward" ? "blue" : "green";
  };

  if (isLoading) {
    return (
      <Box textAlign="center" py={8}>
        <Spinner size="lg" color="blue.500" mb={4} />
        <Text color="gray.600">Loading work locations...</Text>
      </Box>
    );
  }

  if (workLocations.length === 0) {
    return (
      <Alert status="info" borderRadius="md">
        <AlertIcon />
        <Box>
          <Text fontWeight="medium">No work locations</Text>
          <Text fontSize="sm">
            This employee hasn't been assigned to any locations yet.
          </Text>
        </Box>
      </Alert>
    );
  }

  return (
    <Box>
      <VStack spacing={6} align="stretch">
        {/* Header */}
        <Flex
          align="center"
          gap={3}
          pb={4}
          borderBottom="1px solid"
          borderColor="gray.200"
        >
          <Icon as={FaHistory} color="blue.500" boxSize={5} />
          <Box>
            <Text fontWeight="bold" fontSize="lg">
              Work Locations
            </Text>
            <Text color="gray.600" fontSize="sm">
              Select from previously assigned locations
            </Text>
          </Box>
          <Badge colorScheme="blue" ml="auto">
            {workLocations.length} locations
          </Badge>
        </Flex>

        <RadioGroup
          value={selectedLocationId?.location_id}
          onChange={onPrevLocationSelect}
        >
          <Stack spacing={4}>
            {/* Ward Locations */}
            {wardLocations.length > 0 && (
              <Box>
                <Text
                  fontWeight="semibold"
                  color="gray.700"
                  mb={3}
                  fontSize="sm"
                >
                  WARD LOCATIONS ({wardLocations.length})
                </Text>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  {wardLocations.map((location) => (
                    <LocationCard
                      key={location.location_id}
                      location={location}
                      isSelected={
                        selectedLocationId?.location_id === location.location_id
                      }
                      onSelect={() => onPrevLocationSelect(location)}
                    />
                  ))}
                </SimpleGrid>
              </Box>
            )}

            {/* Room Locations in wards */}
            {roomLocationsInWards.length > 0 && (
              <Box>
                <Text
                  fontWeight="semibold"
                  color="gray.700"
                  mb={3}
                  fontSize="sm"
                >
                  ROOM LOCATIONS - WARDS ({roomLocationsInWards.length})
                </Text>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  {roomLocationsInWards.map((location) => (
                    <LocationCard
                      key={location.location_id}
                      location={location}
                      isSelected={
                        selectedLocationId?.location_id === location.location_id
                      }
                      onSelect={() => onPrevLocationSelect(location)}
                    />
                  ))}
                </SimpleGrid>
              </Box>
            )}

            {/* Room Locations in floors */}
            {roomLocationsInFloors.length > 0 && (
              <Box>
                <Text
                  fontWeight="semibold"
                  color="gray.700"
                  mb={3}
                  fontSize="sm"
                >
                  ROOM LOCATIONS - FLOORS ({roomLocationsInFloors.length})
                </Text>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  {roomLocationsInFloors.map((location) => (
                    <LocationCard
                      key={location.location_id}
                      location={location}
                      isSelected={
                        selectedLocationId?.location_id === location.location_id
                      }
                      onSelect={() => onPrevLocationSelect(location)}
                    />
                  ))}
                </SimpleGrid>
              </Box>
            )}
          </Stack>
        </RadioGroup>

        {/* Selected Location Preview */}
        {selectedLocationId && (
          <Alert status="success" borderRadius="md" mt={4}>
            <AlertIcon />
            <Box>
              <Text fontWeight="medium">Selected Location</Text>
              <Text fontSize="sm">
                {formatLocationText(
                  workLocations.find(
                    (loc) => loc.location_id === selectedLocationId?.location_id
                  )
                )}
              </Text>
            </Box>
          </Alert>
        )}
      </VStack>
    </Box>
  );
};

// Location Card Sub-component
const LocationCard = ({ location, isSelected, onSelect }) => {
  const getLocationIcon = (locationType) => {
    return locationType === "ward"
      ? FaDoorOpen
      : locationType === "ward_room"
      ? FaBed
      : FaBuilding;
  };

  const getLocationColor = (locationType) => {
    // console.log(locationType);

    return locationType === "ward"
      ? "blue"
      : locationType === "ward_room"
      ? "green"
      : "orange";
  };
  const locationIcon = getLocationIcon(location?.location_type);
  const locationColor = getLocationColor(location?.location_type);

  const formatLocationText = (loc) => {
    return (
      loc.location_text ||
      `${loc.building?.building_name || ""} → ${
        loc.floor?.floor_name || ""
      } → ${loc.ward?.ward_name || ""}${
        loc.room ? ` → ${loc.room.room_name}` : ""
      }`
    );
  };

  return (
    <Card
      border="2px solid"
      borderColor={isSelected ? `${locationColor}.300` : "gray.200"}
      bg={isSelected ? `${locationColor}.50` : "white"}
      cursor="pointer"
      transition="all 0.2s"
      _hover={{
        borderColor: `${locationColor}.200`,
        transform: "translateY(-2px)",
        shadow: "md",
      }}
      onClick={onSelect}
    >
      <CardBody p={4}>
        <Flex gap={3} align="start">
          <Radio
            value={location.location_id}
            isChecked={isSelected}
            colorScheme={locationColor}
            mt={1}
          />

          <Box flex="1">
            <HStack spacing={2} mb={2}>
              <Icon
                as={locationIcon}
                color={`${locationColor}.500`}
                boxSize={4}
              />
              <Badge colorScheme={locationColor} variant="subtle" size="sm">
                {location.location_type === "ward" ? "Ward" : "Room"}
              </Badge>
              {location.is_active && (
                <Badge colorScheme="green" variant="solid" size="sm">
                  Active
                </Badge>
              )}
            </HStack>

            <Text fontWeight="medium" fontSize="sm" color="gray.800" mb={2}>
              {formatLocationText(location)}
            </Text>

            <HStack spacing={4} fontSize="xs" color="gray.500">
              {location.ward_code && <Text>Ward: {location.ward_code}</Text>}
              {location.room_code && <Text>Room: {location.room_code}</Text>}
            </HStack>

            {location.created_at && (
              <Text fontSize="xs" color="gray.400" mt={2}>
                Used on: {new Date(location.created_at).toLocaleDateString()}
              </Text>
            )}
          </Box>
        </Flex>
      </CardBody>
    </Card>
  );
};

export default PreviousWorkLocations;
