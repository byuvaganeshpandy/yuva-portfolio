'use strict';

const path = require('path');
const express = require('express');
const helmet = require('helmet');

const STITCH_ROOT = path.join(__dirname, 'stitch_yuva_ganesh_pandy_portfolio');
const HOME_DIR = path.join(STITCH_ROOT, 'b._yuva_ganesh_pandy_portfolio_home');
const PUBLIC_DIR = path.join(__dirname, 'public');

function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.tailwindcss.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'https:'],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use('/public', express.static(PUBLIC_DIR));
  app.use('/resume', express.static(path.join(PUBLIC_DIR, 'resume')));
  app.use('/images', express.static(path.join(HOME_DIR, 'images')));

  app.get('/jobaresure-detail/JobAreSureDetail.html', (req, res) => {
    res.sendFile(path.join(STITCH_ROOT, 'jobaresure_project_detail', 'code.html'));
  });
  app.get('/propready-detail/PropReadyDetail.html', (req, res) => {
    res.sendFile(path.join(STITCH_ROOT, 'propready_project_detail', 'code.html'));
  });
  app.get('/liver-detection-detail/LiverDetectionDetail.html', (req, res) => {
    res.sendFile(
      path.join(
        STITCH_ROOT,
        'ultrasound_liver_disease_detection_project_detail',
        'code.html'
      )
    );
  });

  app.get('/', (req, res) => {
    res.sendFile(path.join(HOME_DIR, 'code.html'));
  });

  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => {
    console.log(`Portfolio server running at http://localhost:${port}`);
  });
}

module.exports = { createApp };
