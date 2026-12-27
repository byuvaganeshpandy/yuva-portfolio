'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const { createApp } = require('../server');

const ROOT = path.join(__dirname, '..');
const STITCH = path.join(ROOT, 'stitch_yuva_ganesh_pandy_portfolio');

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer(createApp());
    server.listen(0, '127.0.0.1', () => {
      resolve({
        baseUrl: `http://127.0.0.1:${server.address().port}`,
        close: () =>
          new Promise((r) => {
            server.closeAllConnections?.();
            server.close(r);
          }),
      });
    });
  });
}

test('All portfolio routes and static assets return 200', async () => {
  const srv = await startServer();
  try {
    const routes = [
      '/',
      '/public/css/animations.css',
      '/public/js/animations.js',
      '/public/js/contact-panel.js',
      '/resume/Yuva_Ganesh_Resume.pdf',
      '/images/about-portrait.webp',
      '/images/about-portrait.png',
      '/images/image_1.png',
      '/images/image_2.png',
      '/images/image_3.png',
      '/jobaresure-detail/JobAreSureDetail.html',
      '/propready-detail/PropReadyDetail.html',
      '/liver-detection-detail/LiverDetectionDetail.html',
    ];
    for (const r of routes) {
      const res = await fetch(`${srv.baseUrl}${r}`);
      assert.equal(res.status, 200, `Expected 200 for ${r}, got ${res.status}`);
    }
  } finally {
    await srv.close();
  }
});

test('Home page has no unfinished placeholders, old contact form, or outdated LinkedIn URL', () => {
  const html = fs.readFileSync(
    path.join(STITCH, 'b._yuva_ganesh_pandy_portfolio_home', 'code.html'),
    'utf8'
  );

  // Zero editable placeholders
  assert.ok(!html.includes('[Editable Slot]'));
  assert.ok(!html.includes('[Editable slot:'));
  assert.ok(!html.includes('[Editable entry:'));
  assert.ok(!html.includes('[Certification Title'));
  assert.ok(!html.includes('[Verified Resume Issuer]'));
  assert.ok(!html.includes('CodeAlpha'));

  // Zero removed contact form references
  assert.ok(!html.includes('id="contact"'));
  assert.ok(!html.includes('id="contact-form"'));
  assert.ok(!html.includes('/public/js/contact.js'));

  // Canonical LinkedIn URL only
  assert.ok(!html.includes('b-yuva-ganesh-pandy-664822305'));
  assert.ok(html.includes('https://www.linkedin.com/in/yuvaganesh-pandy/'));

  // Expandable Get in Touch panel & verified links
  assert.ok(html.includes('id="get-in-touch-panel"'));
  assert.ok(html.includes('mailto:b.yuva5001@gmail.com'));
  assert.ok(html.includes('https://jobaresure.com'));
  assert.ok(html.includes('https://github.com/jobaresure/JobAreSure_Complete_Project-1'));
  assert.ok(html.includes('https://github.com/byuvaganeshpandy/PropReady'));
  assert.ok(html.includes('PaddleOCR'));

  // Optimized transparent WebP portrait with PNG fallback, no base64 bloat
  assert.ok(html.includes('/images/about-portrait.webp'));
  assert.ok(html.includes('/images/about-portrait.png'));
  assert.ok(!html.includes('data:image/'));

  // Direct resume PDF download link
  assert.ok(html.includes('href="/resume/Yuva_Ganesh_Resume.pdf"'));
  assert.ok(html.includes('download="Yuva_Ganesh_Resume.pdf"'));
});

test('PropReady detail page has verified PaddleOCR + PyMuPDF and no placeholders', () => {
  const html = fs.readFileSync(
    path.join(STITCH, 'propready_project_detail', 'code.html'),
    'utf8'
  );
  assert.ok(!html.includes('Editable Placeholder'));
  assert.ok(!html.includes('[Verified OCR Engine 01]'));
  assert.ok(html.includes('PaddleOCR'));
  assert.ok(html.includes('PyMuPDF'));
  assert.ok(html.includes('FAISS'));
});
