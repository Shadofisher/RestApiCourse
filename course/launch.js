'use strict';
/**
 * One command to run the whole course on a single PC:
 *   - Bookshelf Practice API  -> http://localhost:4000
 *   - Course app (GUI)        -> http://localhost:3000
 * and opens your browser. Stop everything with Ctrl+C.
 */
const { exec } = require('node:child_process');
const { createPracticeApi } = require('../practice-api/server');
const { createCourseApp } = require('./server');

const APP_PORT = Number(process.env.COURSE_PORT || 3000);
const API_PORT = Number(process.env.PRACTICE_API_PORT || 4000);

function listen(server, port, name) {
  return new Promise((resolve) => {
    server.once('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`  ! Port ${port} is busy - assuming the ${name} is already running there.`);
        resolve(false);
      } else throw err;
    });
    server.listen(port, () => resolve(true));
  });
}

function openBrowser(url) {
  if (process.env.NO_BROWSER) return;
  const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, () => {});
}

(async () => {
  console.log('\n  \x1b[1mREST API Development: From Beginner to Expert\x1b[0m\n');
  const api = createPracticeApi();
  const apiOk = await listen(api, API_PORT, 'practice API');
  const app = createCourseApp();
  const appOk = await listen(app, APP_PORT, 'course app');
  const url = `http://localhost:${APP_PORT}`;
  console.log(`  ${apiOk ? '✔' : '•'} Practice API   http://localhost:${API_PORT}/api/v1`);
  console.log(`  ${appOk ? '✔' : '•'} Course app     ${url}`);
  console.log('\n  Your browser should open automatically. If not, open the course app link above.');
  console.log('  Keep this window open while you study. Press Ctrl+C to stop.\n');
  console.log('  Requests you send to the practice API appear below:\n');
  openBrowser(url);
})();
