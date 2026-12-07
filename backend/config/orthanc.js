import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const orthanc = axios.create({
    baseURL: process.env.ORTHANC_URL,
    timeout: 30000 
});


orthanc.interceptors.request.use(request => {
    console.log('Starting Request:', request.baseURL + request.url);
    return request;
});

export default orthanc;