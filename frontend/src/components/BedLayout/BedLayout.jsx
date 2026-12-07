import { SimpleGrid, Box, Text, VStack } from "@chakra-ui/react";
import BedCard from "../ui/BedCard/BedCard";

const BedLayout = ({
  beds,
  onBedClick,
  selectedBed,
  columns = 4,
  size = "md",
}) => {
    
  if (!beds || beds.length === 0) {
    return (
      <Box textAlign="center" py={8}>
        <Text color="gray.500">No beds available</Text>
      </Box>
    );
  }

  return (
    <VStack spacing={4} w="100%">
      <SimpleGrid columns={columns} spacing={3} w="100%" justifyItems="center">
        {beds.map((bed) => (
          <BedCard
            key={bed.bed_id}
            bed={bed}
            onClick={onBedClick}
            isSelected={selectedBed?.bed_id === bed.bed_id}
            size={size}
          />
        ))}
      </SimpleGrid>
    </VStack>
  );
};

export default BedLayout;
