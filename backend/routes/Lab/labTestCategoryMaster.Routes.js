import express from 'express';
import {
    createTestCategory,
    getAllTestCategories,
    getTestCategoryById,
    updateTestCategory,
    deleteTestCategory
} from '../../controllers/Lab/LabTestCategoryMaster.Controller.js';

const labTestCategoryRouter = express.Router();

labTestCategoryRouter.post('/', createTestCategory);
labTestCategoryRouter.get('/', getAllTestCategories);
labTestCategoryRouter.get('/:id', getTestCategoryById);
labTestCategoryRouter.put('/:id', updateTestCategory);
labTestCategoryRouter.delete('/:id', deleteTestCategory);

export default labTestCategoryRouter;
