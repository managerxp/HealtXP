import { Divider, Grid, GridItem, HStack, Skeleton, SkeletonCircle, SkeletonText, VStack } from "@chakra-ui/react";

const LoadingSkeleton = () => (
    <VStack spacing={6} align="stretch">
        <HStack spacing={4}>
            <SkeletonCircle size="16" />
            <VStack align="start" spacing={2}>
                <Skeleton height="8" width="200px" />
                <Skeleton height="4" width="100px" />
            </VStack>
        </HStack>
        <Divider />
        <Grid templateColumns="repeat(auto-fit, minmax(min(300px, 100%), 1fr))" gap={6}>
            {[1, 2, 3, 4, 5, 6].map((i) => (
                <GridItem key={i}>
                    <SkeletonText mt="4" noOfLines={2} spacing="2" skeletonHeight="2" />
                </GridItem>
            ))}
        </Grid>
    </VStack>
);

export default LoadingSkeleton;