import { Button, HStack, Flex, Text } from "@chakra-ui/react";

const Pagination = ({
  totalItems,
  currentPage,
  pageSize = 10,
  onPageChange,
}) => {
  const totalPages = Math.ceil(totalItems / pageSize);

  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  const handlePrevious = () => {
    if (currentPage > 1) {
      onPageChange(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (currentPage < totalPages) {
      onPageChange(currentPage + 1);
    }
  };

  return (
    <Flex justify="space-between" align="center" mt={4}>
      <Text fontSize="sm" color="gray.600">
        Page {currentPage} of {totalPages}
      </Text>

      <HStack spacing={2}>
        <Button
          size="sm"
          variant="outline"
          onClick={handlePrevious}
          isDisabled={currentPage === 1}
        >
          Previous
        </Button>

        {pages.map((page) => (
          <Button
            key={page}
            size="sm"
            variant={page === currentPage ? "solid" : "outline"}
            colorScheme="blue"
            onClick={() => onPageChange(page)}
          >
            {page}
          </Button>
        ))}

        <Button
          size="sm"
          variant="outline"
          onClick={handleNext}
          isDisabled={currentPage === totalPages}
        >
          Next
        </Button>
      </HStack>
    </Flex>
  );
};

export default Pagination;
