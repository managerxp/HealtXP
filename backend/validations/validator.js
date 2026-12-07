import { body } from "express-validator";

export const doctorValidations = [
    body('FirstName')
        .notEmpty()
        .withMessage('First name is required'),
    body('LastName')
        .notEmpty()
        .withMessage('Last name is required'),
    body('Specialization')
        .notEmpty()
        .withMessage('Specialization is required'),
    body('ExperienceYears')
        .toInt()
        .isInt({ min: 0 })
        .withMessage('Experience must be a non-negative integer'),
    body('Qualification')
        .notEmpty()
        .withMessage('Qualification is required'),
];

export const patientValidations = [
    body('first_name')
        .notEmpty()
        .withMessage('First name is required'),

    body('last_name')
        .optional({ checkFalsy: true }),

    body('attender_name')
        .optional({ checkFalsy: true }),

    body('attender_ph_no')
        .optional({ checkFalsy: true }),

    body('phone_number')
        .optional({ checkFalsy: true }),

    body('email_id')
        .optional({ checkFalsy: true })
        .isEmail()
        .withMessage('Email ID must be valid'),

    body('emergency_contact_name')
        .optional({ checkFalsy: true }),
];


export const addDoctorAvailabilityValidations = [
    body('doctor_id')
        .notEmpty()
        .withMessage('Select Doctor to add Availability'),

    body('day_of_week')
        .notEmpty()
        .withMessage('Select days in a week'),

    body('start_time')
        .notEmpty()
        .withMessage('Select Start Time'),

    body('end_time')
        .notEmpty()
        .withMessage('Select End Time'),

    body('recurrence')
        .notEmpty()
        .withMessage('Select Recurrence')
];

export const editDoctorAvailabilityValidations = [
    body('day_of_week')
        .notEmpty()
        .withMessage('Select days in a week'),

    body('start_time')
        .notEmpty()
        .withMessage('Select Start Time'),

    body('end_time')
        .notEmpty()
        .withMessage('Select End Time'),

    body('recurrence')
        .notEmpty()

        .withMessage('Select Recurrence')
];


export const shift_templatesValidations = [
    body('role')
        .notEmpty()
        .withMessage('Role is required'),
    body('name')
        .notEmpty()
        .withMessage('Name is required'),
    body('start_time')
        .notEmpty()
        .withMessage('Start time is required')
        .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
        .withMessage('Start time must be in HH:mm format'),
    body('end_time')
        .notEmpty()
        .withMessage('End time is required')
        .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
        .withMessage('End time must be in HH:mm format'),
    body('duration_hours')
        .notEmpty()
        .withMessage('Duration hours is required')
        .toInt()
        .isInt({ min: 1 })
        .withMessage('Duration Is Invalid'),
];