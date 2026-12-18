import axios from 'axios'
export const sendApplication = (data) => axios.post('/api/applications', data, { timeout: 10000 })
