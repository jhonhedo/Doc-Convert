const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE_URL = 'http://127.0.0.1:18080';
const SCREENSHOT_DIR = path.join(__dirname, '..', 'target', 'screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    this.ws.close();
  }
}

async function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const userDataDir = path.join(__dirname, '..', 'target', 'chrome-verify-' + Date.now());
  const chrome = spawn(CHROME, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--remote-debugging-port=9229',
    `--user-data-dir=${userDataDir}`,
    'about:blank'
  ], { stdio: 'ignore' });

  let cdp;
  try {
    let wsUrl = null;
    for (let i = 0; i < 30; i++) {
      try {
        const res = await fetch('http://127.0.0.1:9229/json/list');
        const list = await res.json();
        const pageTarget = list.find((t) => t.type === 'page');
        if (pageTarget) {
          wsUrl = pageTarget.webSocketDebuggerUrl;
          break;
        }
      } catch (_) {}
      await wait(300);
    }
    if (!wsUrl) throw new Error('Chrome CDP did not start');

    cdp = new CDPClient(wsUrl);
    await cdp.send('Page.enable');
    await cdp.send('DOM.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setScriptExecutionDisabled', { value: false });

    // 1. Test viewports for horizontal overflow & capture screenshots
    const viewports = [
      { w: 1440, h: 900, name: '1440px' },
      { w: 1024, h: 768, name: '1024px' },
      { w: 768, h: 1024, name: '768px' },
      { w: 390, h: 844, name: '390px' }
    ];
    const routes = ['/', '/dxf-to-pdf', '/resize-pdf', '/stamp-pdf', '/tools'];

    console.log('=== VIEWPORT & OVERFLOW CHECKS ===');
    for (const route of routes) {
      await cdp.send('Page.navigate', { url: BASE_URL + route });
      await wait(1200);
      for (const vp of viewports) {
        await cdp.send('Emulation.setDeviceMetricsOverride', {
          width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.w <= 768
        });
        await wait(250);
        const evalRes = await cdp.send('Runtime.evaluate', {
          expression: `({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth, h1: document.querySelector('h1')?.textContent })`,
          returnByValue: true
        });
        const { scrollW, clientW, h1 } = evalRes.result.value;
        const ok = scrollW <= clientW;
        console.log(`${route} @ ${vp.name}: scrollWidth=${scrollW}, clientWidth=${clientW} -> ${ok ? 'PASS' : 'FAIL (OVERFLOW)'} | H1="${h1}"`);
        if (route === '/dxf-to-pdf' || route === '/') {
          const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
          const safeRoute = route === '/' ? 'index' : route.slice(1);
          fs.writeFileSync(path.join(SCREENSHOT_DIR, `redesign_${safeRoute}_${vp.name}.png`), Buffer.from(shot.data, 'base64'));
        }
      }
    }

    // 2. Reduced motion check
    console.log('\n=== REDUCED MOTION CHECK ===');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: BASE_URL + '/dxf-to-pdf' });
    await wait(800);
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
    });
    await wait(200);
    const rmRes = await cdp.send('Runtime.evaluate', {
      expression: `({ beamAnim: getComputedStyle(document.querySelector('.beam')).animationName, btnTrans: getComputedStyle(document.querySelector('#btn-sample')).transitionDuration })`,
      returnByValue: true
    });
    console.log('Reduced motion styles:', JSON.stringify(rmRes.result.value));
    await cdp.send('Emulation.setEmulatedMedia', { features: [] });

    // 3. Keyboard Tab navigation check
    console.log('\n=== KEYBOARD FOCUS CHECK ===');
    const focusTrail = [];
    for (let i = 0; i < 10; i++) {
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      const active = await cdp.send('Runtime.evaluate', {
        expression: `(() => { const el = document.activeElement; return el ? el.tagName + (el.id ? '#' + el.id : '') : 'NONE'; })()`,
        returnByValue: true
      });
      focusTrail.push(active.result.value);
    }
    console.log('Tab focus trail (first 10):', focusTrail.join(' -> '));

    // 4. Real 5-file DXF conversion through the UI
    console.log('\n=== REAL 5-FILE DXF UI CONVERSION TEST ===');
    const dxfFiles = [
      path.join(__dirname, '..', 'src', 'main', 'resources', 'static', 'sample.dxf'),
      path.join(__dirname, '..', 'src', 'test', 'resources', 'test_hatch.dxf'),
      path.join(__dirname, '..', 'src', 'test', 'resources', 'test_linestyles.dxf'),
      path.join(__dirname, '..', 'src', 'test', 'resources', 'test_solid_dim_image.dxf'),
      path.join(__dirname, '..', 'src', 'test', 'resources', 'test_spline_ellipse.dxf')
    ];
    const doc = await cdp.send('DOM.getDocument');
    const inputNode = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#file-input' });
    await cdp.send('DOM.setFileInputFiles', { nodeId: inputNode.nodeId, files: dxfFiles });
    await wait(400);

    // Click Convert all to PDF
    await cdp.send('Runtime.evaluate', { expression: `document.getElementById('btn-run-tool').click()` });

    // Wait up to 15s for 5 of 5 done
    let doneSummary = null;
    for (let i = 0; i < 30; i++) {
      await wait(500);
      const check = await cdp.send('Runtime.evaluate', {
        expression: `({
          counter: document.getElementById('queue-counter')?.textContent,
          ticks: document.querySelectorAll('.tick-btn').length,
          errors: Array.from(document.querySelectorAll('.row-error-msg')).map(e => e.textContent),
          zipVisible: !document.getElementById('btn-download-all')?.hidden
        })`,
        returnByValue: true
      });
      doneSummary = check.result.value;
      if (doneSummary.ticks === 5 || doneSummary.errors.length > 0) break;
    }
    console.log('5-File UI Conversion Result:', JSON.stringify(doneSummary));
  } finally {
    if (cdp) cdp.close();
    chrome.kill();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_) {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
