const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const trainRoutes = require('./routes/trainRoutes');
const alertRoutes = require('./routes/alertRoutes');
const userRoutes = require('./routes/userRoutes');
const { getRawPnr } = require('./controllers/trainController');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.send('PNR Status API Running');
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'smart-train-server' });
});

app.get('/api/raw/:pnr', getRawPnr);

app.use('/api/auth', authRoutes);
app.use('/api/trains', trainRoutes);
app.use('/api/train', trainRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/users', userRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
