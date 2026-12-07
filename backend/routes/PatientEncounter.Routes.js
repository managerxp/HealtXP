import express from 'express'
import { 
    getAllEncounters, 
    getEncountersByPatientId 
} from '../controllers/PatientEncounter.Controller.js'

const PatientEncounterRouter = express.Router()

PatientEncounterRouter.get('/', getAllEncounters)
PatientEncounterRouter.get('/patients/:patientId', getEncountersByPatientId)

export default PatientEncounterRouter