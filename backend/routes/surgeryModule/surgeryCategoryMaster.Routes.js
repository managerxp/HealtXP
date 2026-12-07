import express from 'express';
import {
    createSurgeryCategory,
    updateSurgeryCategory,
    getAllSurgeryCategories,
    getSurgeryCategoryById,
    deleteSurgeryCategory,
    hardDeleteSurgeryCategory,
    reactivateSurgeryCategory
} from '../../controllers/SurgeryModule/surgeryCategoryMaster.Controller.js';

const surgeryCategoryRouter = express.Router();


surgeryCategoryRouter.post('/', createSurgeryCategory);
surgeryCategoryRouter.get('/', getAllSurgeryCategories);
surgeryCategoryRouter.get('/:id', getSurgeryCategoryById);
surgeryCategoryRouter.put('/:id', updateSurgeryCategory);
surgeryCategoryRouter.delete('/:id', deleteSurgeryCategory);
surgeryCategoryRouter.delete('/:id/permanent', hardDeleteSurgeryCategory);
surgeryCategoryRouter.patch('/:id/reactivate', reactivateSurgeryCategory);

export default surgeryCategoryRouter;