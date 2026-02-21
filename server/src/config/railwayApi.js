const axios = require('axios');

const railwayClient = axios.create({
  baseURL: process.env.RAILWAY_API_BASE_URL || 'https://irctc-api2.p.rapidapi.com',
  timeout: 8000,
  headers: {
    'x-rapidapi-host': process.env.RAPIDAPI_HOST || 'irctc-api2.p.rapidapi.com',
    'x-rapidapi-key': process.env.RAPIDAPI_KEY || ''
  }
});

module.exports = railwayClient;
