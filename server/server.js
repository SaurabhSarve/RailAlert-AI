const path = require('path');

require('dotenv').config({
  path: path.join(__dirname, '.env'),
  override: true
});

const app = require('./src/app');
const connectDB = require('./src/config/db');
const { startScheduler } = require('./src/utils/cronScheduler');

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    startScheduler();
  });
});
