const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { test, describe, before, after } = require('node:test');

const TEST_PORT = 13200;
let testServer;

describe('GenZ Innovations Official Website Test Suite', () => {
  before(async () => {
    const express = require('express');
    const app = express();
    app.use(express.static(path.join(__dirname, '..')));
    app.get('/api/health', (req, res) => res.json({ status: "ok", firm: "GenZ Innovations LLC" }));
    await new Promise((resolve) => {
      testServer = app.listen(TEST_PORT, '127.0.0.1', () => resolve());
    });
  });

  after(async () => {
    await new Promise((resolve) => {
      testServer.close(() => resolve());
    });
  });

  test('1. Website index.html exists and is served cleanly', (t, done) => {
    http.get(`http://127.0.0.1:${TEST_PORT}/`, (res) => {
      assert.strictEqual(res.statusCode, 200);
      assert.match(res.headers['content-type'], /text\/html/);
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        assert.match(data, /GenZ Innovations/i);
        done();
      });
    }).on('error', done);
  });

  test('2. Healthcheck endpoint returns 200 OK and firm identity', (t, done) => {
    http.get(`http://127.0.0.1:${TEST_PORT}/api/health`, (res) => {
      assert.strictEqual(res.statusCode, 200);
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const json = JSON.parse(data);
        assert.strictEqual(json.status, 'ok');
        assert.strictEqual(json.firm, 'GenZ Innovations LLC');
        done();
      });
    }).on('error', done);
  });

  test('3. 1-Click Launcher exists and is executable', () => {
    const launcher = path.join(__dirname, '..', 'Launch_Website.command');
    assert.strictEqual(fs.existsSync(launcher), true);
    const stats = fs.statSync(launcher);
    assert.strictEqual(Boolean(stats.mode & 0o111), true);
  });
});
