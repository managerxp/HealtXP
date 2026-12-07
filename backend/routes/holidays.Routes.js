import express from 'express';
import {
  getHolidays,
  getHolidaysByMonth,
  createHoliday,
  updateHoliday,
  deleteHoliday,
} from '../controllers/holidays.Controller.js';

const router = express.Router();

router.get('/', getHolidays);
router.get('/:year/:month', getHolidaysByMonth);
router.post('/', createHoliday);
router.patch('/:holiday_id', updateHoliday);
router.delete('/:holiday_id', deleteHoliday);

export { router as holidaysRouter };