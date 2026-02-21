const axios = require('axios');

const mapboxClient = axios.create({
  baseURL: 'https://api.mapbox.com',
  timeout: 8000
});

module.exports = mapboxClient;
