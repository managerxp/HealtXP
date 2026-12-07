import express from 'express';
import { createWard, deleteWard, getAllWards, getWardsByFloorId, updateWard } from '../controllers/wards.Controller.js';

const wardsRouter = express.Router();

// Route to create a new ward
wardsRouter.post('/', createWard);

// Route to get all wards associated with a specific floor
wardsRouter.get('/floors/:floorId/wards', getWardsByFloorId);

// Route to update a specific ward by its ID
wardsRouter.put('/:id', updateWard);

// Route to delete a specific ward by its ID
wardsRouter.delete('/:id', deleteWard);

// Route to get all wards
wardsRouter.get('/all', getAllWards);

export default wardsRouter;