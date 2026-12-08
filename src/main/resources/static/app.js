/**
 * CADConvert / DocConvert - Shared Tool Controller (Vanilla JS)
 * Connects the shared UI template to existing in-memory REST endpoints.
 */
(function () {
  'use strict';

  const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

  // IndexedDB handoff for zero-reupload tool chaining
  const CADHandoff = {
    DB_NAME: 'cadconvert_handoff',
    STORE_NAME: 'files',
    openDB() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
        const req = indexedDB.open(CADHandoff.DB_NAME, 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(CADHandoff.STORE_NAME)) {
            db.createObjectStore(CADHandoff.STORE_NAME);
          }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => reject(e.target.error);
      });
    },
    async save(name, blob, meta = {}) {
      try {
        const db = await CADHandoff.openDB();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(CADHandoff.STORE_NAME, 'readwrite');
          tx.objectStore(CADHandoff.STORE_NAME).put({ name, blob, meta, timestamp: Date.now() }, 'active');
          tx.oncomplete = () => resolve();
          tx.onerror = (e) => reject(e.target.error);
        });
      } catch (err) {
        if (blob.size < 4 * 1024 * 1024) {
          const reader = new FileReader();
          await new Promise((resolve) => {
            reader.onload = () => {
              sessionStorage.setItem('cad_handoff', JSON.stringify({ name, dataUrl: reader.result, meta }));
              resolve();
            };
            reader.readAsDataURL(blob);
          });
        }
      }
    },
    async load() {
      try {
        const db = await CADHandoff.openDB();
        const record = await new Promise((resolve, reject) => {
          const tx = db.transaction(CADHandoff.STORE_NAME, 'readonly');
          const req = tx.objectStore(CADHandoff.STORE_NAME).get('active');
          req.onsuccess = () => {
            if (req.result) {
              const txDel = db.transaction(CADHandoff.STORE_NAME, 'readwrite');
              txDel.objectStore(CADHandoff.STORE_NAME).delete('active');
            }
            resolve(req.result);
          };
          req.onerror = (e) => reject(e.target.error);
        });
        if (record && record.blob) return record;
      } catch (_) {}

      const raw = sessionStorage.getItem('cad_handoff');
      if (raw) {
        sessionStorage.removeItem('cad_handoff');
        try {
          const data = JSON.parse(raw);
          const res = await fetch(data.dataUrl);
          const blob = await res.blob();
          return { name: data.name, blob, meta: data.meta || {} };
        } catch (_) {}
      }
      return null;
    }
  };

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  function base64ToBlob(b64, mimeType) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType || 'application/pdf' });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[m]);
  }

  function getBadgeInfo(filename, tool) {
    const lower = (filename || '').toLowerCase();
    if (lower.endsWith('.dwg')) return { label: 'DWG', cls: 'badge-dwg' };
    if (lower.endsWith('.dxf')) return { label: 'DXF', cls: 'badge-dxf' };
    if (lower.endsWith('.zip')) return { label: 'ZIP', cls: 'badge-svg' };
    if (tool === 'compress') return { label: 'PDF', cls: 'badge-compress' };
    if (tool === 'resize') return { label: 'PDF', cls: 'badge-resize' };
    return { label: 'PDF', cls: 'badge-pdf' };
  }

  document.addEventListener('DOMContentLoaded', () => {
    // Mobile nav toggle
    const header = document.querySelector('.site-header');
    const navToggle = document.getElementById('nav-toggle');
    if (header && navToggle) {
      const setOpen = (open) => {
        header.classList.toggle('nav-open', open);
        navToggle.setAttribute('aria-expanded', String(open));
      };
      navToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        setOpen(!header.classList.contains('nav-open'));
      });
      document.addEventListener('click', (e) => {
        if (!header.contains(e.target)) setOpen(false);
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') setOpen(false);
      });
    }

    // Segmented controls & switch buttons
    document.querySelectorAll('.segmented').forEach((group) => {
      const buttons = group.querySelectorAll('.seg-btn');
      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          buttons.forEach((b) => {
            b.setAttribute('aria-pressed', 'false');
            b.classList.remove('is-active');
          });
          btn.setAttribute('aria-pressed', 'true');
          btn.classList.add('is-active');
          group.dispatchEvent(new CustomEvent('seg-change', { detail: { value: btn.dataset.value } }));
        });
      });
    });

    document.querySelectorAll('.switch-btn').forEach((sw) => {
      sw.addEventListener('click', () => {
        const next = sw.getAttribute('aria-pressed') !== 'true';
        sw.setAttribute('aria-pressed', String(next));
        sw.dispatchEvent(new CustomEvent('switch-change', { detail: { checked: next } }));
      });
    });

    // Tool workspace controller
    const workspace = document.getElementById('tool-workspace');
    if (!workspace) return;

    const tool = workspace.dataset.tool || 'cad';
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const btnSample = document.getElementById('btn-sample');
    const btnChoose = document.getElementById('btn-choose');
    const queueBlock = document.getElementById('queue-block');
    const queueCounter = document.getElementById('queue-counter');
    const queueRows = document.getElementById('queue-rows');
    const btnClear = document.getElementById('btn-clear');
    const btnDownloadAll = document.getElementById('btn-download-all');
    const btnRun = document.getElementById('btn-run-tool');
    const chainBar = document.getElementById('chain-bar');

    // Preview modal
    const previewModal = document.getElementById('preview-modal');
    const previewImg = document.getElementById('preview-img');
    const previewTitle = document.getElementById('preview-title');
    const btnClosePreview = document.getElementById('btn-close-preview');
    const btnPreviewDl = document.getElementById('btn-preview-dl');
    let activePreviewItem = null;

    if (btnClosePreview && previewModal) {
      btnClosePreview.addEventListener('click', () => previewModal.classList.remove('is-open'));
      previewModal.addEventListener('click', (e) => {
        if (e.target === previewModal) previewModal.classList.remove('is-open');
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') previewModal.classList.remove('is-open');
      });
    }
    if (btnPreviewDl) {
      btnPreviewDl.addEventListener('click', () => {
        if (activePreviewItem && activePreviewItem.outBlob) {
          downloadBlob(activePreviewItem.outBlob, activePreviewItem.outName);
        }
      });
    }

    const state = {
      items: [], // { id, file, name, size, status: ready|processing|done|error, progress, outBlob, outName, outSize, outMeta, previewB64, error, timer }
      lastOutput: null // { name, blob }
    };

    // Tool-specific dynamic UI bindings
    const hatchSwitch = document.getElementById('opt-render-hatches');
    const layersGroup = document.getElementById('opt-layers-group');
    const btnChooseLayers = document.getElementById('btn-choose-layers');
    const layersInput = document.getElementById('opt-layers-input');
    if (hatchSwitch && layersGroup) {
      hatchSwitch.addEventListener('switch-change', (e) => {
        layersGroup.hidden = !e.detail.checked;
      });
    }
    if (btnChooseLayers && layersInput) {
      btnChooseLayers.addEventListener('click', () => {
        if (hatchSwitch && hatchSwitch.getAttribute('aria-pressed') !== 'true') {
          hatchSwitch.setAttribute('aria-pressed', 'true');
        }
        if (layersGroup) layersGroup.hidden = false;
        layersInput.focus();
      });
    }

    const resizeSizeSeg = document.getElementById('opt-resize-size');
    const customDimsRow = document.getElementById('opt-custom-dims');
    if (resizeSizeSeg && customDimsRow) {
      resizeSizeSeg.addEventListener('seg-change', (e) => {
        customDimsRow.hidden = e.detail.value !== 'custom';
      });
    }

    const stampOpacity = document.getElementById('opt-stamp-opacity');
    const stampOpacityVal = document.getElementById('opt-stamp-opacity-val');
    if (stampOpacity && stampOpacityVal) {
      stampOpacity.addEventListener('input', () => {
        stampOpacityVal.textContent = Math.round(parseFloat(stampOpacity.value) * 100) + '%';
      });
    }

    const stampSize = document.getElementById('opt-stamp-size');
    const stampSizeVal = document.getElementById('opt-stamp-size-val');
    if (stampSize && stampSizeVal) {
      stampSize.addEventListener('input', () => {
        stampSizeVal.textContent = stampSize.value + ' pt';
      });
    }

    function getSegValue(id, fallback) {
      const el = document.getElementById(id);
      if (!el) return fallback;
      const active = el.querySelector('.seg-btn[aria-pressed="true"]');
      return active ? active.dataset.value : fallback;
    }

    function addFiles(fileList) {
      const files = Array.from(fileList || []);
      if (files.length === 0) return;

      for (const file of files) {
        const lower = file.name.toLowerCase();
        const validExt = tool === 'cad'
          ? (lower.endsWith('.dxf') || lower.endsWith('.dwg'))
          : lower.endsWith('.pdf');

        const item = {
          id: 'item_' + Math.random().toString(36).slice(2, 10),
          file,
          name: file.name,
          size: file.size,
          status: 'ready',
          progress: 0,
          outBlob: null,
          outName: null,
          outSize: 0,
          outMeta: '',
          previewB64: null,
          error: null,
          timer: null
        };

        if (!validExt) {
          item.status = 'error';
          item.error = tool === 'cad' ? 'Unsupported file type. Upload .dxf or .dwg.' : 'Unsupported file type. Upload .pdf.';
        } else if (file.size === 0) {
          item.status = 'error';
          item.error = 'File is empty (0 bytes).';
        } else if (file.size > MAX_UPLOAD_BYTES) {
          item.status = 'error';
          item.error = 'Exceeds 25 MB limit.';
        }

        if (tool !== 'cad' && tool !== 'merge') {
          state.items = [item];
        } else {
          state.items.push(item);
        }
      }
      renderQueue();
    }

    function startSmoothProgress(item) {
      stopSmoothProgress(item);
      item.progress = 12;
      item.timer = setInterval(() => {
        if (item.status !== 'processing') {
          stopSmoothProgress(item);
          return;
        }
        if (item.progress < 90) {
          const step = item.progress < 50 ? 9 : item.progress < 75 ? 4 : 1.5;
          item.progress = Math.min(90, item.progress + step);
          updateRowProgressDOM(item);
        }
      }, 140);
    }

    function stopSmoothProgress(item) {
      if (item.timer) {
        clearInterval(item.timer);
        item.timer = null;
      }
    }

    function updateRowProgressDOM(item) {
      const row = queueRows && queueRows.querySelector(`[data-id="${item.id}"]`);
      if (!row) return;
      const bar = row.querySelector('.bar');
      const pct = row.querySelector('.row-pct');
      if (bar) bar.style.width = Math.round(item.progress) + '%';
      if (pct) pct.textContent = Math.round(item.progress) + '%';
    }

    function renderQueue() {
      if (!queueBlock || !queueRows) return;
      const hasItems = state.items.length > 0;
      queueBlock.hidden = !hasItems;
      if (btnClear) btnClear.hidden = !hasItems;

      if (!hasItems) {
        if (btnDownloadAll) btnDownloadAll.hidden = true;
        if (chainBar) chainBar.hidden = true;
        queueRows.innerHTML = '';
        return;
      }

      const doneCount = state.items.filter((it) => it.status === 'done').length;
      if (queueCounter) {
        queueCounter.textContent = `${doneCount} of ${state.items.length} done`;
      }

      if (btnDownloadAll) {
        const finished = state.items.filter((it) => it.status === 'done' && it.outBlob);
        btnDownloadAll.hidden = finished.length === 0 || (tool !== 'cad' && finished.length <= 1);
      }

      queueRows.innerHTML = state.items.map((item, idx) => {
        const badge = getBadgeInfo(item.name, tool);
        const sizeMeta = item.status === 'done' && item.outSize
          ? `${formatBytes(item.size)} → ${formatBytes(item.outSize)}${item.outMeta ? ' · ' + escapeHtml(item.outMeta) : ''}`
          : formatBytes(item.size);

        let rightHtml = '';
        if (item.status === 'ready') {
          rightHtml = `<span class="row-pct">Ready</span>
            <button type="button" class="icon-btn btn-remove-row" data-id="${item.id}" aria-label="Remove ${escapeHtml(item.name)}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>`;
        } else if (item.status === 'processing') {
          rightHtml = `<span class="row-pct">${Math.round(item.progress)}%</span>`;
        } else if (item.status === 'done') {
          const previewBtn = item.previewB64
            ? `<button type="button" class="icon-btn btn-preview-row" data-id="${item.id}" aria-label="Preview ${escapeHtml(item.name)}" title="Preview">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
               </button>`
            : '';
          rightHtml = `${previewBtn}
            <button type="button" class="tick-btn tick btn-dl-row" data-id="${item.id}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
              <span>Download</span>
            </button>`;
        } else if (item.status === 'error') {
          rightHtml = `<button type="button" class="icon-btn btn-remove-row" data-id="${item.id}" aria-label="Remove ${escapeHtml(item.name)}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>`;
        }

        const trackClass = item.status === 'done' || item.status === 'error' ? 'progress-track is-done' : 'progress-track';
        const errorLine = item.status === 'error' ? `<div class="row-error-msg">${escapeHtml(item.error)}</div>` : '';

        return `<div class="row ${item.status === 'error' ? 'is-error' : ''}" data-id="${item.id}" style="animation-delay:${idx * 60}ms">
          <span class="badge ${badge.cls}">${badge.label}</span>
          <div class="row-main">
            <div class="row-top">
              <span class="row-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>
              <span class="row-meta">${sizeMeta}</span>
            </div>
            ${errorLine}
            <div class="${trackClass}">
              <div class="bar" style="width:${Math.round(item.progress)}%"></div>
            </div>
          </div>
          <div class="row-actions">${rightHtml}</div>
        </div>`;
      }).join('');

      queueRows.querySelectorAll('.btn-remove-row').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.id;
          state.items = state.items.filter((it) => it.id !== id);
          renderQueue();
        });
      });

      queueRows.querySelectorAll('.btn-dl-row').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = state.items.find((it) => it.id === btn.dataset.id);
          if (item && item.outBlob) downloadBlob(item.outBlob, item.outName);
        });
      });

      queueRows.querySelectorAll('.btn-preview-row').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = state.items.find((it) => it.id === btn.dataset.id);
          if (!item || !item.previewB64 || !previewModal || !previewImg) return;
          activePreviewItem = item;
          previewImg.src = (item.outMime && item.outMime.startsWith('image/') ? `data:${item.outMime};base64,` : 'data:image/png;base64,') + item.previewB64;
          if (previewTitle) previewTitle.textContent = item.outName || item.name;
          previewModal.classList.add('is-open');
        });
      });

      if (chainBar) {
        chainBar.hidden = !state.lastOutput;
      }
    }

    async function parseApiError(res) {
      let msg = `Request failed (HTTP ${res.status})`;
      try {
        const j = await res.json();
        if (j && (j.error || j.message)) msg = j.error || j.message;
      } catch (_) {
        try {
          const t = await res.text();
          if (t) msg = t.slice(0, 140);
        } catch (__) {}
      }
      return msg;
    }

    async function runCadItem(item) {
      item.status = 'processing';
      item.error = null;
      renderQueue();
      startSmoothProgress(item);

      try {
        const endpoint = workspace.dataset.endpoint || '/api/convert';
        const outExt = workspace.dataset.ext || 'pdf';
        const outMime = workspace.dataset.mime || 'application/pdf';
        const hatchEnabled = hatchSwitch ? hatchSwitch.getAttribute('aria-pressed') === 'true' : false;
        const layersVal = layersInput ? layersInput.value.trim() : '';
        const hatchMode = !hatchEnabled ? 'none' : (layersVal ? 'layers' : 'all');

        const includeLayers = document.getElementById('opt-include-layers')?.value?.trim() || '';
        const excludeLayers = document.getElementById('opt-exclude-layers')?.value?.trim() || '';
        const monochrome = document.getElementById('opt-monochrome')?.getAttribute('aria-pressed') === 'true';
        const dpi = getSegValue('opt-dpi', '300');
        const background = getSegValue('opt-bg', 'white');
        const dxfVersion = getSegValue('opt-dxf-version', '2013');

        const formData = new FormData();
        formData.append('file', item.file, item.name);
        formData.append('filename', item.name);
        formData.append('hatchMode', hatchMode);
        if (hatchMode === 'layers') formData.append('layers', layersVal);
        if (includeLayers) formData.append('includeLayers', includeLayers);
        if (excludeLayers) formData.append('excludeLayers', excludeLayers);
        if (monochrome) formData.append('monochrome', 'true');
        if (outExt === 'png' || outExt === 'jpg') {
          formData.append('dpi', dpi);
          formData.append('background', background);
        } else {
          formData.append('dpi', '150');
        }
        if (outExt === 'dxf') formData.append('dxfVersion', dxfVersion);
        formData.append('format', 'json');

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'X-Output-Format': 'json',
            'X-Filename': item.name,
            'X-Hatch-Mode': hatchMode,
            'X-Target-Layers': hatchMode === 'layers' ? layersVal : ''
          },
          body: formData
        });

        if (!res.ok) throw new Error(await parseApiError(res));
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Conversion failed');

        stopSmoothProgress(item);
        item.progress = 100;
        item.status = 'done';
        const b64 = data.dataBase64 || data.pdfBase64;
        item.outMime = outMime;
        item.outBlob = base64ToBlob(b64, outMime);
        item.outName = data.filename || item.name.replace(/\.(dxf|dwg)$/i, '.' + outExt);
        item.outSize = item.outBlob.size;
        item.outMeta = outExt === 'pdf' ? 'Vector PDF' : outExt.toUpperCase();
        item.previewB64 = data.previewBase64 || (outExt === 'svg' ? b64 : null);
        if (outExt === 'pdf') {
          state.lastOutput = { name: item.outName, blob: item.outBlob };
        }
      } catch (err) {
        stopSmoothProgress(item);
        item.status = 'error';
        item.error = err.message || 'Conversion failed';
      }
      renderQueue();
    }

    async function runSinglePdfTool(endpoint, queryStr, extractResult) {
      const item = state.items[0];
      if (!item || item.status === 'error') return;

      item.status = 'processing';
      item.error = null;
      renderQueue();
      startSmoothProgress(item);

      try {
        const fd = new FormData();
        fd.append('file', item.file, item.name);
        const res = await fetch(endpoint + queryStr, { method: 'POST', body: fd });
        if (!res.ok) throw new Error(await parseApiError(res));
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Operation failed');

        stopSmoothProgress(item);
        item.progress = 100;
        item.status = 'done';
        const out = extractResult(data, item);
        item.outBlob = out.blob;
        item.outName = out.name;
        item.outSize = out.blob.size;
        item.outMeta = out.meta || '';
        if (out.blob.type === 'application/pdf') {
          state.lastOutput = { name: out.name, blob: out.blob };
        }
      } catch (err) {
        stopSmoothProgress(item);
        item.status = 'error';
        item.error = err.message || 'Operation failed';
      }
      renderQueue();
    }

    async function runMergeTool() {
      const valid = state.items.filter((it) => it.status !== 'error');
      if (valid.length < 2) {
        if (valid[0]) {
          valid[0].status = 'error';
          valid[0].error = 'Add at least 2 PDF files to merge.';
          renderQueue();
        }
        return;
      }

      valid.forEach((it) => {
        it.status = 'processing';
        it.error = null;
        startSmoothProgress(it);
      });
      renderQueue();

      try {
        const fd = new FormData();
        valid.forEach((it) => fd.append('files', it.file, it.name));
        const res = await fetch('/api/pdf/merge', { method: 'POST', body: fd });
        if (!res.ok) throw new Error(await parseApiError(res));
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Merge failed');

        const mergedBlob = base64ToBlob(data.pdfBase64, 'application/pdf');
        const mergedName = data.filename || 'merged_drawing_set.pdf';
        state.lastOutput = { name: mergedName, blob: mergedBlob };

        valid.forEach((it) => stopSmoothProgress(it));
        state.items = [{
          id: 'merged_' + Date.now(),
          file: mergedBlob,
          name: mergedName,
          size: valid.reduce((a, b) => a + b.size, 0),
          status: 'done',
          progress: 100,
          outBlob: mergedBlob,
          outName: mergedName,
          outSize: mergedBlob.size,
          outMeta: `${data.totalPages || valid.length} sheets merged`,
          previewB64: null,
          error: null
        }];
      } catch (err) {
        valid.forEach((it) => {
          stopSmoothProgress(it);
          it.status = 'error';
          it.error = err.message || 'Merge failed';
        });
      }
      renderQueue();
    }

    async function executeActiveTool() {
      if (state.items.length === 0) return;
      if (btnRun) btnRun.disabled = true;

      try {
        if (tool === 'cad') {
          const targets = state.items.filter((it) => it.status === 'ready' || it.status === 'error');
          for (const item of targets) {
            await runCadItem(item);
          }
        } else if (tool === 'merge') {
          await runMergeTool();
        } else if (tool === 'compress') {
          const level = getSegValue('opt-compress-level', 'medium');
          await runSinglePdfTool(`/api/pdf/compress?level=${encodeURIComponent(level)}`, '', (data, item) => ({
            blob: base64ToBlob(data.pdfBase64, 'application/pdf'),
            name: data.filename || item.name.replace(/\.pdf$/i, '_compressed.pdf'),
            meta: data.reductionPercent ? `${data.reductionPercent}% smaller` : '0% (pure vector)'
          }));
        } else if (tool === 'split') {
          const mode = getSegValue('opt-split-mode', 'extract');
          const pages = (document.getElementById('opt-split-pages')?.value || '').trim();
          await runSinglePdfTool(`/api/pdf/split?pages=${encodeURIComponent(pages)}&mode=${encodeURIComponent(mode)}`, '', (data, item) => {
            const isZip = data.isZip || mode === 'split_zip';
            const mime = isZip ? 'application/zip' : 'application/pdf';
            const b64 = data.zipBase64 || data.pdfBase64;
            return {
              blob: base64ToBlob(b64, mime),
              name: data.filename || (isZip ? 'split_sheets.zip' : item.name.replace(/\.pdf$/i, '_extracted.pdf')),
              meta: `${data.outputPageCount || ''} ${isZip ? 'ZIP' : 'pages'}`.trim()
            };
          });
        } else if (tool === 'resize') {
          const size = getSegValue('opt-resize-size', 'a1');
          const scaleMode = document.getElementById('opt-resize-scale')?.value || 'fit';
          const orient = document.getElementById('opt-resize-orient')?.value || 'auto';
          let qs = `?size=${encodeURIComponent(size)}&scaleMode=${encodeURIComponent(scaleMode)}&orientation=${encodeURIComponent(orient)}`;
          if (size === 'custom') {
            const w = document.getElementById('opt-custom-w')?.value || '594';
            const h = document.getElementById('opt-custom-h')?.value || '841';
            qs += `&customWidth=${encodeURIComponent(w)}&customHeight=${encodeURIComponent(h)}`;
          }
          await runSinglePdfTool('/api/pdf/resize', qs, (data, item) => ({
            blob: base64ToBlob(data.pdfBase64, 'application/pdf'),
            name: data.filename || item.name.replace(/\.pdf$/i, `_${size}.pdf`),
            meta: size.toUpperCase()
          }));
        } else if (tool === 'rotate') {
          const angle = getSegValue('opt-rotate-angle', '90');
          const pages = (document.getElementById('opt-rotate-pages')?.value || 'all').trim();
          await runSinglePdfTool(`/api/pdf/rotate?angle=${encodeURIComponent(angle)}&pages=${encodeURIComponent(pages)}`, '', (data, item) => ({
            blob: base64ToBlob(data.pdfBase64, 'application/pdf'),
            name: data.filename || item.name.replace(/\.pdf$/i, `_${angle}deg.pdf`),
            meta: `${angle}°`
          }));
        } else if (tool === 'stamp') {
          const text = (document.getElementById('opt-stamp-text')?.value || 'FOR APPROVAL').trim();
          const pos = document.getElementById('opt-stamp-pos')?.value || 'DIAGONAL';
          const color = document.getElementById('opt-stamp-color')?.value || '#DC2626';
          const opacity = document.getElementById('opt-stamp-opacity')?.value || '0.45';
          const size = document.getElementById('opt-stamp-size')?.value || '48';
          const border = document.getElementById('opt-stamp-border')?.getAttribute('aria-pressed') === 'true';
          const pages = (document.getElementById('opt-stamp-pages')?.value || 'all').trim();
          const qs = `?text=${encodeURIComponent(text)}&position=${encodeURIComponent(pos)}&color=${encodeURIComponent(color)}&opacity=${opacity}&size=${size}&border=${border}&pages=${encodeURIComponent(pages)}`;
          await runSinglePdfTool('/api/pdf/stamp', qs, (data, item) => ({
            blob: base64ToBlob(data.pdfBase64, 'application/pdf'),
            name: data.filename || item.name.replace(/\.pdf$/i, '_stamped.pdf'),
            meta: 'Stamped'
          }));
        }
      } finally {
        if (btnRun) btnRun.disabled = false;
      }
    }

    // Event bindings: Dropzone
    if (dropZone && fileInput) {
      ['dragenter', 'dragover'].forEach((ev) => {
        dropZone.addEventListener(ev, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropZone.classList.add('is-dragover');
        });
      });
      ['dragleave', 'drop'].forEach((ev) => {
        dropZone.addEventListener(ev, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropZone.classList.remove('is-dragover');
        });
      });
      dropZone.addEventListener('drop', (e) => {
        if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
      });
      dropZone.addEventListener('click', (e) => {
        if (e.target.closest('button, a, label')) return;
        fileInput.click();
      });
      fileInput.addEventListener('change', (e) => {
        if (e.target.files) addFiles(e.target.files);
        fileInput.value = '';
      });
    }

    if (btnChoose && fileInput) {
      btnChoose.addEventListener('click', () => fileInput.click());
    }

    if (btnSample) {
      btnSample.addEventListener('click', async () => {
        const orig = btnSample.innerHTML;
        btnSample.disabled = true;
        btnSample.textContent = 'Loading sample...';
        try {
          let res = await fetch('/samples/architectural_floorplan_sample.dxf');
          if (!res.ok) res = await fetch('/api/sample');
          if (!res.ok) throw new Error('Could not load sample drawing');
          const blob = await res.blob();
          const sampleFile = new File([blob], 'architectural_floorplan_sample.dxf', { type: 'application/dxf' });
          addFiles([sampleFile]);
          const added = state.items[state.items.length - 1];
          if (added && added.status === 'ready') {
            await runCadItem(added);
          }
        } catch (err) {
          state.items.push({
            id: 'err_' + Date.now(),
            file: null,
            name: 'architectural_floorplan_sample.dxf',
            size: 0,
            status: 'error',
            progress: 0,
            error: err.message || 'Sample failed'
          });
          renderQueue();
        } finally {
          btnSample.disabled = false;
          btnSample.innerHTML = orig;
        }
      });
    }

    if (btnClear) {
      btnClear.addEventListener('click', () => {
        state.items.forEach(stopSmoothProgress);
        state.items = [];
        state.lastOutput = null;
        renderQueue();
      });
    }

    if (btnDownloadAll) {
      btnDownloadAll.addEventListener('click', async () => {
        const finished = state.items.filter((it) => it.status === 'done' && it.outBlob);
        if (finished.length === 0) return;
        if (finished.length === 1) {
          downloadBlob(finished[0].outBlob, finished[0].outName);
          return;
        }
        if (typeof JSZip === 'undefined') {
          finished.forEach((f) => downloadBlob(f.outBlob, f.outName));
          return;
        }
        const orig = btnDownloadAll.textContent;
        btnDownloadAll.disabled = true;
        btnDownloadAll.textContent = 'Creating ZIP...';
        try {
          const zip = new JSZip();
          finished.forEach((f) => zip.file(f.outName, f.outBlob));
          const blob = await zip.generateAsync({ type: 'blob' });
          downloadBlob(blob, 'CADConvert_Drawing_Set.zip');
        } finally {
          btnDownloadAll.disabled = false;
          btnDownloadAll.textContent = orig;
        }
      });
    }

    if (btnRun) {
      btnRun.addEventListener('click', executeActiveTool);
    }

    // Chained tool handoff buttons
    document.querySelectorAll('[data-chain-to]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!state.lastOutput) return;
        const meta = btn.dataset.chainSize ? { targetSize: btn.dataset.chainSize } : {};
        await CADHandoff.save(state.lastOutput.name, state.lastOutput.blob, meta);
        window.location.href = btn.dataset.chainTo;
      });
    });

    // Load handed-off PDF on PDF tool pages
    if (tool !== 'cad') {
      CADHandoff.load().then((handoff) => {
        if (handoff && handoff.blob) {
          const file = new File([handoff.blob], handoff.name || 'drawing.pdf', { type: 'application/pdf' });
          addFiles([file]);
          if (tool === 'resize' && handoff.meta && handoff.meta.targetSize && resizeSizeSeg) {
            const targetBtn = resizeSizeSeg.querySelector(`[data-value="${handoff.meta.targetSize}"]`);
            if (targetBtn) targetBtn.click();
          }
        }
      });
    }
  });
})();
