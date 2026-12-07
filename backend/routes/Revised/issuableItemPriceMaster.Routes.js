import express from 'express';
import {
  createIssuableItemPrice,
  updateIssuableItemPrice,
  getIssuableItemPrices,
  getIssuableItemPriceById
} from '../../controllers/Revised/issuableItemsPriceMaster.Controller.js';

const IssueItemPriceRouter = express.Router();


IssueItemPriceRouter.post('/', createIssuableItemPrice);
IssueItemPriceRouter.put('/:id', updateIssuableItemPrice);
IssueItemPriceRouter.get('/', getIssuableItemPrices);
IssueItemPriceRouter.get('/:id', getIssuableItemPriceById);

export default IssueItemPriceRouter;