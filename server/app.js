const express = require('express');
const errorHandler = require('./middlewares/errorHandler');
const webhookRoutes = require('./routes/webhook');

const app = express();

// strict: false supaya body JSON `null` sampai ke route dan bisa ditolak 400,
// bukan gagal parse lalu jatuh ke 500.
app.use(express.json({ strict: false }));

app.get('/health', (req, res) => {
  res.status(200).json({ message: 'OK' });
});

app.use('/webhook', webhookRoutes);

// Rute REST dashboard (`/api`) ditambahkan oleh issue REST API di FASE 3.
app.use(errorHandler);

module.exports = app;
