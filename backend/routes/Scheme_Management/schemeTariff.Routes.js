import express from 'express';
import {
    createSchemeTariff,
    getAllSchemeTariffs,
    getSchemeTariffById,
    updateSchemeTariff,
    deleteSchemeTariff,
    getTariffsBySchemeId
} from '../../controllers/Scheme_Management/schemeTariff.Controller.js';

const schemeTariffRouter = express.Router();

schemeTariffRouter.post('/', createSchemeTariff);
schemeTariffRouter.get('/', getAllSchemeTariffs);
schemeTariffRouter.get('/:id', getSchemeTariffById);
schemeTariffRouter.put('/:id', updateSchemeTariff);
schemeTariffRouter.delete('/:id', deleteSchemeTariff);
schemeTariffRouter.get('/scheme/:schemeId', getTariffsBySchemeId);

export default schemeTariffRouter;


