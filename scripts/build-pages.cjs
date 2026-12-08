const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, '..', 'src', 'main', 'resources', 'static');

const ALL_TOOLS_META = {
  dxf: { href: '/dxf-to-pdf', from: ['DXF', 'badge-dxf'], to: ['PDF', 'badge-pdf'], title: 'DXF to Vector PDF', desc: 'Convert AutoCAD DXF drawings into crisp, scale-accurate vector PDF sheets.' },
  dwg: { href: '/dwg-to-pdf', from: ['DWG', 'badge-dwg'], to: ['PDF', 'badge-pdf'], title: 'DWG to Vector PDF', desc: 'Decode native AutoCAD DWG binary files directly into clean vector PDFs.' },
  dxf2svg: { href: '/dxf-to-svg', from: ['DXF', 'badge-dxf'], to: ['SVG', 'badge-svg'], title: 'DXF to Layered SVG', desc: 'Export web-ready, laser-cutting vector SVG with <g> CAD layer groups.' },
  dwg2svg: { href: '/dwg-to-svg', from: ['DWG', 'badge-dwg'], to: ['SVG', 'badge-svg'], title: 'DWG to Layered SVG', desc: 'Translate AutoCAD DWG binaries directly into layered scalable SVG.' },
  dxf2png: { href: '/dxf-to-png', from: ['DXF', 'badge-dxf'], to: ['PNG', 'badge-compress'], title: 'DXF to High-DPI PNG', desc: 'Render sharp 150/300/600 DPI PNG images with white, black, or transparent background.' },
  dwg2png: { href: '/dwg-to-png', from: ['DWG', 'badge-dwg'], to: ['PNG', 'badge-compress'], title: 'DWG to High-DPI PNG', desc: 'Rasterize native DWG drawings at up to 600 DPI directly in memory.' },
  dxf2jpg: { href: '/dxf-to-jpg', from: ['DXF/DWG', 'badge-dxf'], to: ['JPG', 'badge-resize'], title: 'DXF / DWG to JPG', desc: 'Create compact, shareable 90-quality JPEG images from CAD drawings.' },
  dwg2dxf: { href: '/dwg-to-dxf', from: ['DWG', 'badge-dwg'], to: ['DXF', 'badge-dxf'], title: 'DWG to DXF Converter', desc: 'Convert native AutoCAD DWG files to R12, 2000, 2007, 2013, or 2018 DXF.' },
  merge: { href: '/merge-pdf', from: ['PDF', 'badge-pdf'], to: ['PDF', 'badge-pdf'], title: 'Merge Drawing Sets', desc: 'Combine architectural, structural, and MEP sheets into one submittal PDF.' },
  split: { href: '/split-pdf', from: ['PDF', 'badge-pdf'], to: ['ZIP', 'badge-svg'], title: 'Split & Extract Sheets', desc: 'Extract specific sheet ranges or burst multi-page sets into individual PDFs.' },
  resize: { href: '/resize-pdf', from: ['PDF', 'badge-pdf'], to: ['A1/A0', 'badge-resize'], title: 'Resize Plans to A1/A0', desc: 'Rescale drawing sheets to ISO A0–A4 or custom dimensions without rasterizing.' },
  rotate: { href: '/rotate-pdf', from: ['PDF', 'badge-pdf'], to: ['90°', 'badge-pdf'], title: 'Rotate Drawing Sheets', desc: 'Fix sideways title blocks and align landscape sheets in 90° increments.' },
  stamp: { href: '/stamp-pdf', from: ['PDF', 'badge-pdf'], to: ['STAMP', 'badge-svg'], title: 'Stamp for Approval', desc: 'Apply vector "FOR APPROVAL" stamps, dates, and sheet markers in memory.' },
  compress: { href: '/compress-pdf', from: ['PDF', 'badge-pdf'], to: ['SMALL', 'badge-compress'], title: 'Compress for Permit Portals', desc: 'Optimize embedded raster underlays to meet municipal portal upload limits.' }
};

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderHeader(activeNav) {
  const nav = [
    { key: 'converters', href: '/dxf-to-pdf', label: 'Converters' },
    { key: 'tools', href: '/tools', label: 'Drawing set tools' },
    { key: 'api', href: '/tools#api-section', label: 'REST API' },
    { key: 'privacy', href: '/privacy', label: 'Privacy' }
  ];
  return `<header class="site-header" role="banner">
  <div class="container header-inner">
    <a href="/" class="brand" aria-label="CADConvert Home">
      <span class="brand-mark" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 16L12 8L16 16"/><path d="M9.5 13.5h5"/></svg>
      </span>
      <span>CADConvert</span>
    </a>
    <nav class="nav-links" aria-label="Primary navigation">
      ${nav.map((n) => `<a href="${n.href}" class="nav-link${activeNav === n.key ? ' is-active' : ''}">${n.label}</a>`).join('\n      ')}
    </nav>
    <div class="trust-pill">
      <span class="trust-dot" aria-hidden="true"></span>
      <span>No sign-up · files never stored</span>
    </div>
    <button type="button" id="nav-toggle" class="nav-toggle" aria-label="Toggle navigation menu" aria-expanded="false">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
    </button>
  </div>
</header>`;
}

function renderFooter() {
  return `<footer class="site-footer" role="contentinfo">
  <div class="container footer-inner">
    <span>&copy; 2026 CADConvert · 100% in-memory CAD &amp; drawing set tools</span>
    <div class="footer-links">
      <a href="/tools">All tools</a>
      <a href="/tools#api-section">REST API</a>
      <a href="/privacy">Privacy</a>
      <a href="/terms">Terms</a>
    </div>
  </div>
</footer>`;
}

function renderPreviewModal() {
  return `<div id="preview-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="preview-title">
  <div class="modal-card">
    <div class="modal-head">
      <strong id="preview-title">Sheet Preview</strong>
      <div style="display:flex;gap:8px;align-items:center">
        <button type="button" id="btn-preview-dl" class="btn btn-primary btn-sm">Download PDF</button>
        <button type="button" id="btn-close-preview" class="icon-btn" aria-label="Close preview">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    </div>
    <div class="modal-body">
      <img id="preview-img" src="" alt="Converted PDF page preview">
    </div>
  </div>
</div>`;
}

function renderCadOptions(actionLabel) {
  return `<div class="options-card lift">
  <h2 class="options-title">Conversion options</h2>
  <div class="opt-group">
    <div class="switch-row">
      <span class="switch-label" id="lbl-hatches">Render hatches</span>
      <button type="button" id="opt-render-hatches" class="switch-btn" aria-pressed="false" aria-labelledby="lbl-hatches">
        <span class="knob"></span>
      </button>
    </div>
    <p class="opt-note">Keep off for clean crisp linework, or enable to fill architectural hatch boundaries.</p>
  </div>
  <div class="opt-group" id="opt-layers-group" hidden>
    <label class="opt-label" for="opt-layers-input">
      <span>Hatch target layers</span>
    </label>
    <input type="text" id="opt-layers-input" class="opt-input" value="PARKING, ROAD, ACCESS_WIDTH, COVERED_AREA" placeholder="Comma-separated layer names (blank = all)">
  </div>
  <div class="opt-group">
    <div class="opt-label">
      <span>Layers</span>
      <button type="button" id="btn-choose-layers" class="link-btn">choose layers</button>
    </div>
    <p class="opt-note">All CAD vector layers are preserved. Paper rescaling is available immediately after conversion via Resize.</p>
  </div>
  <button type="button" id="btn-run-tool" class="btn btn-primary btn-full">${esc(actionLabel)}</button>
</div>`;
}

function renderExtendedCadOptions({ actionLabel, showDpi = false, showBg = false, allowTransparent = false, showVersion = false, showVectorOpts = true }) {
  const dpiHtml = showDpi ? `<div class="opt-group">
    <span class="opt-label">Resolution (DPI)</span>
    <div id="opt-dpi" class="segmented" role="group" aria-label="Output DPI">
      <button type="button" class="seg-btn" data-value="150" aria-pressed="false">150</button>
      <button type="button" class="seg-btn is-active" data-value="300" aria-pressed="true">300</button>
      <button type="button" class="seg-btn" data-value="600" aria-pressed="false">600</button>
    </div>
  </div>` : '';

  const bgHtml = showBg ? `<div class="opt-group">
    <span class="opt-label">Background</span>
    <div id="opt-bg" class="segmented" role="group" aria-label="Background color">
      <button type="button" class="seg-btn is-active" data-value="white" aria-pressed="true">White</button>
      <button type="button" class="seg-btn" data-value="black" aria-pressed="false">Black</button>
      ${allowTransparent ? '<button type="button" class="seg-btn" data-value="transparent" aria-pressed="false">Transparent</button>' : ''}
    </div>
  </div>` : '';

  const versionHtml = showVersion ? `<div class="opt-group">
    <span class="opt-label">Output DXF version</span>
    <div id="opt-dxf-version" class="segmented" role="group" aria-label="DXF output version">
      <button type="button" class="seg-btn" data-value="R12" aria-pressed="false">R12</button>
      <button type="button" class="seg-btn" data-value="2000" aria-pressed="false">2000</button>
      <button type="button" class="seg-btn" data-value="2007" aria-pressed="false">2007</button>
      <button type="button" class="seg-btn is-active" data-value="2013" aria-pressed="true">2013</button>
      <button type="button" class="seg-btn" data-value="2018" aria-pressed="false">2018</button>
    </div>
    <p class="opt-note">AutoCAD 2013 is recommended for modern CAD tools; choose R12 or 2000 for legacy CNC/CAM software.</p>
  </div>` : '';

  const vectorHtml = showVectorOpts ? `<div class="opt-group">
    <div class="switch-row">
      <span class="switch-label" id="lbl-mono">Monochrome (black &amp; white)</span>
      <button type="button" id="opt-monochrome" class="switch-btn" aria-pressed="false" aria-labelledby="lbl-mono">
        <span class="knob"></span>
      </button>
    </div>
  </div>
  <div class="opt-group">
    <div class="switch-row">
      <span class="switch-label" id="lbl-hatches">Render hatches</span>
      <button type="button" id="opt-render-hatches" class="switch-btn" aria-pressed="false" aria-labelledby="lbl-hatches">
        <span class="knob"></span>
      </button>
    </div>
  </div>
  <div class="opt-group" id="opt-layers-group" hidden>
    <label class="opt-label" for="opt-layers-input">Hatch target layers</label>
    <input type="text" id="opt-layers-input" class="opt-input" value="PARKING, ROAD, ACCESS_WIDTH, COVERED_AREA" placeholder="Comma-separated (blank = all)">
  </div>
  <div class="opt-group">
    <label class="opt-label" for="opt-include-layers">Include layers (optional)</label>
    <input type="text" id="opt-include-layers" class="opt-input" placeholder="e.g. WALLS, DOORS (blank = all)">
  </div>
  <div class="opt-group">
    <label class="opt-label" for="opt-exclude-layers">Exclude layers (optional)</label>
    <input type="text" id="opt-exclude-layers" class="opt-input" placeholder="e.g. DEFPOINTS, GRID">
  </div>` : '';

  return `<div class="options-card lift">
  <h2 class="options-title">Conversion options</h2>
  ${dpiHtml}
  ${bgHtml}
  ${versionHtml}
  ${vectorHtml}
  <button type="button" id="btn-run-tool" class="btn btn-primary btn-full">${esc(actionLabel)}</button>
</div>`;
}

function renderToolPage(cfg) {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: cfg.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a }
    }))
  };

  const chainHtml = cfg.chainLinks && cfg.chainLinks.length
    ? `<div id="chain-bar" class="chain-bar" hidden>
        <span class="chain-label">Next step:</span>
        ${cfg.chainLinks.map((c) => `<button type="button" class="btn btn-outline btn-sm" data-chain-to="${c.to}"${c.size ? ` data-chain-size="${c.size}"` : ''}>${esc(c.label)}</button>`).join('\n        ')}
      </div>`
    : '';

  const sampleBtnHtml = cfg.hasSample
    ? `<button type="button" id="btn-sample" class="btn btn-primary">Try a sample drawing</button>`
    : '';

  const downloadAllHtml = cfg.tool === 'cad'
    ? `<button type="button" id="btn-download-all" class="btn btn-black btn-sm" hidden>Download all (ZIP)</button>`
    : '';

  const appSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: cfg.h1,
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Web',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    url: cfg.canonical,
    description: cfg.metaDesc
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(cfg.title)}</title>
  <meta name="description" content="${esc(cfg.metaDesc)}">
  <link rel="canonical" href="${esc(cfg.canonical)}">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@500;600&family=Geist:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/tokens.css">
  <link rel="stylesheet" href="/css/motion.css">
  <link rel="stylesheet" href="/css/layout.css">
  ${cfg.tool === 'cad' ? '<script defer src="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"></script>' : ''}
  <script type="application/ld+json">${JSON.stringify(faqSchema)}</script>
  <script type="application/ld+json">${JSON.stringify(appSchema)}</script>
</head>
<body>
${renderHeader(cfg.activeNav)}

<main>
  <!-- 2. Hero -->
  <section class="hero-wrap">
    <div class="hero-grid-layer grid-bg" aria-hidden="true"></div>
    <div class="container hero-content fade">
      <div class="news-pill">
        <span class="news-badge">New</span>
        <span>${esc(cfg.newsLine)}</span>
      </div>
      <h1 class="hero-title">${esc(cfg.h1)}</h1>
      <p class="hero-desc">${esc(cfg.intro)}</p>
    </div>
  </section>

  <!-- 3. Tool Row -->
  <section class="tool-section" id="tool-workspace" data-tool="${esc(cfg.tool)}"${cfg.endpoint ? ` data-endpoint="${esc(cfg.endpoint)}"` : ''}${cfg.ext ? ` data-ext="${esc(cfg.ext)}"` : ''}${cfg.mime ? ` data-mime="${esc(cfg.mime)}"` : ''} aria-label="${esc(cfg.h1)} Workspace">
    <div class="container">
      <div class="tool-row">
        <div class="upload-col">
          <div class="beam">
            <div class="beam-inner upload-card-inner">
              <div id="drop-zone" class="drop">
                <input type="file" id="file-input" class="sr-only" aria-label="Upload files" accept="${esc(cfg.accept)}"${cfg.multiple ? ' multiple' : ''}>
                <div class="cloud" aria-hidden="true">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                </div>
                <div class="drop-title">${esc(cfg.dropTitle)}</div>
                <div class="drop-limits">${esc(cfg.dropLimits)}</div>
                <div class="drop-actions">
                  ${sampleBtnHtml}
                  <button type="button" id="btn-choose" class="btn btn-outline">${esc(cfg.chooseLabel || 'Choose files')}</button>
                </div>
              </div>

              <div id="queue-block" class="queue-block" hidden>
                <div class="queue-head">
                  <span class="queue-label">Queue</span>
                  <span id="queue-counter" class="queue-counter">0 of 0 done</span>
                </div>
                <div id="queue-rows" class="queue-rows"></div>
              </div>

              ${chainHtml}

              <div class="upload-footer">
                <span class="memory-note">Processed in memory &middot; deleted after download</span>
                <div class="footer-btns">
                  <button type="button" id="btn-clear" class="btn btn-outline btn-sm" hidden>Clear</button>
                  ${downloadAllHtml}
                </div>
              </div>
            </div>
          </div>
        </div>

        <aside class="options-col" aria-label="Tool Options">
          ${cfg.optionsHtml}
        </aside>
      </div>
    </div>
  </section>

  <!-- 4. Feature Line -->
  <section class="container" aria-label="Key capabilities">
    <div class="feature-line">
      ${cfg.features.map((f) => `<div class="feature-chip">
        <span class="feature-check" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
        </span>
        <span>${esc(f)}</span>
      </div>`).join('\n      ')}
    </div>
  </section>

  <!-- 5. Related Tools -->
  <section class="section-block" aria-labelledby="related-heading">
    <div class="container">
      <h2 id="related-heading" class="section-heading">Related drawing set tools</h2>
      <p class="section-sub">Chain your converted CAD sheets directly into layout, stamping, and portal optimization.</p>
      <div class="related-grid">
        ${cfg.related.map((key) => {
          const t = ALL_TOOLS_META[key];
          return `<a href="${t.href}" class="tool-card lift">
          <div class="badge-pair">
            <span class="badge ${t.from[1]}">${t.from[0]}</span>
            <svg class="arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            <span class="badge ${t.to[1]}">${t.to[0]}</span>
          </div>
          <div class="tool-card-title">${esc(t.title)}</div>
          <p class="tool-card-desc">${esc(t.desc)}</p>
        </a>`;
        }).join('\n        ')}
      </div>
    </div>
  </section>

  <!-- 6. Use Cases & Before/After -->
  <section class="section-block" aria-labelledby="usecases-heading">
    <div class="container">
      <h2 id="usecases-heading" class="section-heading">${esc(cfg.whenHeading)}</h2>
      <p class="section-sub">${esc(cfg.whenSub)}</p>
      <div class="usecases-grid">
        ${cfg.useCases.map((u, idx) => `<div class="usecase-card lift">
          <span class="usecase-num">0${idx + 1}</span>
          <h3 class="usecase-title">${esc(u.title)}</h3>
          <p class="usecase-desc">${esc(u.desc)}</p>
        </div>`).join('\n        ')}
      </div>
      <div class="compare-card">
        <div class="compare-grid">
          <div class="compare-frame">
            <span class="compare-tag">${esc(cfg.compare.beforeLabel)}</span>
            <img src="${cfg.compare.beforeImg}" alt="${esc(cfg.compare.beforeAlt)}" width="520" height="220" loading="lazy">
          </div>
          <div class="compare-frame">
            <span class="compare-tag">${esc(cfg.compare.afterLabel)}</span>
            <img src="${cfg.compare.afterImg}" alt="${esc(cfg.compare.afterAlt)}" width="520" height="220" loading="lazy">
          </div>
        </div>
        <p class="compare-caption">${esc(cfg.compare.caption)}</p>
      </div>
    </div>
  </section>

  <!-- 7. FAQ -->
  <section class="section-block" aria-labelledby="faq-heading">
    <div class="container faq-wrap">
      <h2 id="faq-heading" class="section-heading" style="text-align:center;margin-bottom:24px;">Frequently asked questions</h2>
      <div class="faq-list">
        ${cfg.faqs.map((f) => `<details class="faq-item">
          <summary class="faq-summary">
            <span>${esc(f.q)}</span>
            <svg class="plus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </summary>
          <p class="faq-answer">${esc(f.a)}</p>
        </details>`).join('\n        ')}
      </div>
    </div>
  </section>
</main>

${renderPreviewModal()}
${renderFooter()}
<script src="/app.js"></script>
</body>
</html>`;
}

const PAGES = [
  {
    file: 'index.html',
    activeNav: 'converters',
    tool: 'cad',
    title: 'CADConvert — CAD to PDF Converter & Drawing Set Tools',
    metaDesc: 'Convert AutoCAD DXF and DWG drawings into crisp vector PDFs, then merge, split, resize, rotate, stamp, and compress drawing sets in memory.',
    canonical: 'https://docconvert.net/',
    newsLine: 'In-memory CAD vector pipeline + 6 drawing set tools',
    h1: 'CAD to PDF Converter & Drawing Set Tools',
    intro: 'Compile DXF and DWG drawings into scale-accurate vector PDFs, then assemble, resize, stamp, and compress permit submittals without uploading to disk.',
    dropTitle: 'Drop DXF or DWG files here',
    dropLimits: 'Up to 25 MB per file · Batch ZIP download · 100% in-memory',
    accept: '.dxf,.dwg',
    multiple: true,
    hasSample: true,
    chooseLabel: 'Choose files',
    optionsHtml: renderCadOptions('Convert all to PDF'),
    chainLinks: [
      { to: '/merge-pdf', label: 'Merge sheets' },
      { to: '/resize-pdf', label: 'Resize to A1', size: 'a1' },
      { to: '/stamp-pdf', label: 'Add stamp' },
      { to: '/compress-pdf', label: 'Compress for portal' }
    ],
    features: ['Pure vector PDF geometry', 'Zero disk retention', 'Batch ZIP export', 'Direct drawing-set chaining'],
    related: ['dxf', 'dwg', 'dxf2svg', 'dwg2svg', 'dxf2png', 'dwg2png', 'dxf2jpg', 'dwg2dxf'],
    whenHeading: 'When to convert CAD drawings to PDF',
    whenSub: 'Standardize engineering deliverables before sharing with clients, contractors, or permit reviewers.',
    useCases: [
      { title: 'Client & site review', desc: 'Share architectural floor plans with stakeholders who do not have AutoCAD installed.' },
      { title: 'Permit portal submittals', desc: 'Convert CAD sheets, resize to A1/A0, stamp for approval, and compress within portal limits.' },
      { title: 'Archival vector plots', desc: 'Preserve exact lines, arcs, splines, and text annotations with infinite zoom clarity.' }
    ],
    compare: {
      beforeLabel: 'INPUT · CAD VECTOR ENTITIES',
      beforeImg: '/assets/cad_vector_preview.png',
      beforeAlt: 'Sample CAD vector drawing input',
      afterLabel: 'OUTPUT · STAMPED A1 PDF SHEET',
      afterImg: '/assets/after_stamp.png',
      afterAlt: 'Converted and stamped vector PDF output',
      caption: 'Real output rendered through the CADConvert vector PDF pipeline.'
    },
    faqs: [
      { q: 'Are my CAD drawings stored on your servers?', a: 'No. Every DXF, DWG, and PDF file is processed strictly in volatile RAM and discarded immediately after your response finishes.' },
      { q: 'Does CADConvert rasterize linework?', a: 'No. Lines, polylines, arcs, circles, ellipses, splines, and text are emitted as native PDF vector paths.' },
      { q: 'Can I chain converted drawings into PDF tools without re-uploading?', a: 'Yes. After conversion finishes, click Merge, Resize to A1, Add stamp, or Compress to hand off the PDF in browser memory.' }
    ]
  },
  {
    file: 'dxf-to-pdf.html',
    activeNav: 'converters',
    tool: 'cad',
    title: 'DXF to Vector PDF Converter — Free Online CAD Plotter | CADConvert',
    metaDesc: 'Convert AutoCAD DXF drawings to clean-room vector PDF online. Preserves layers, curves, splines, and hatches in memory with zero disk storage.',
    canonical: 'https://docconvert.net/dxf-to-pdf',
    newsLine: 'Clean-room Java DXF parser · NURBS splines & bulges',
    h1: 'DXF to Vector PDF Converter',
    intro: 'Transform ASCII and binary DXF drawings into sharp, print-ready vector PDF documents directly in memory.',
    dropTitle: 'Drop DXF files here',
    dropLimits: 'Supports .dxf up to 25 MB · Batch queue & ZIP export',
    accept: '.dxf',
    multiple: true,
    hasSample: true,
    chooseLabel: 'Choose DXF files',
    optionsHtml: renderCadOptions('Convert all to PDF'),
    chainLinks: [
      { to: '/resize-pdf', label: 'Resize to A1', size: 'a1' },
      { to: '/stamp-pdf', label: 'Add approval stamp' },
      { to: '/merge-pdf', label: 'Merge sheets' },
      { to: '/compress-pdf', label: 'Compress PDF' }
    ],
    features: ['True NURBS & arc geometry', 'Selective hatch engine', 'Instant PNG sheet preview', 'Zero sign-up required'],
    related: ['dwg', 'resize', 'stamp', 'merge'],
    whenHeading: 'When to convert DXF to PDF',
    whenSub: 'Ideal for CAD exchange files exported from AutoCAD, BricsCAD, LibreCAD, or Civil 3D.',
    useCases: [
      { title: 'Shop drawing distribution', desc: 'Send fabrication and millwork DXF drawings as locked vector PDFs.' },
      { title: 'Multi-layer hatch control', desc: 'Toggle solid hatch fills for parking or road layers without altering the source DXF.' },
      { title: 'Batch sheet plotting', desc: 'Drop multiple DXF sheets at once and download a single organized ZIP archive.' }
    ],
    compare: {
      beforeLabel: 'BEFORE · RAW A4 PLOT',
      beforeImg: '/assets/before_a4.png',
      beforeAlt: 'Converted DXF vector sheet on A4',
      afterLabel: 'AFTER · A1 LANDSCAPE SHEET',
      afterImg: '/assets/after_a1.png',
      afterAlt: 'Rescaled A1 landscape vector sheet',
      caption: 'Vector linework remains sharp across every sheet size.'
    },
    faqs: [
      { q: 'Which DXF entities are supported?', a: 'Lines, LWPOLYLINE, POLYLINE (with bulges), CIRCLE, ARC, ELLIPSE, SPLINE, TEXT, MTEXT, DIMENSION, SOLID, INSERT blocks, and HATCH.' },
      { q: 'Why are hatches off by default?', a: 'Dense architectural hatch patterns can obscure fine linework; you can enable Render hatches in the options panel whenever needed.' },
      { q: 'What is the maximum DXF file size?', a: 'Each uploaded file can be up to 25 MB and is processed completely in volatile memory.' }
    ]
  },
  {
    file: 'dwg-to-pdf.html',
    activeNav: 'converters',
    tool: 'cad',
    title: 'DWG to Vector PDF Converter — Native AutoCAD Binary | CADConvert',
    metaDesc: 'Convert native AutoCAD DWG files to vector PDF online. Decoded via headless LibreDWG bridge into crisp PDF blueprints.',
    canonical: 'https://docconvert.net/dwg-to-pdf',
    newsLine: 'LibreDWG binary decoder · Vector PDF output',
    h1: 'DWG to Vector PDF Converter',
    intro: 'Decode native AutoCAD DWG binary files into crisp vector PDF blueprints without opening desktop CAD software.',
    dropTitle: 'Drop DWG files here',
    dropLimits: 'Supports .dwg up to 25 MB · Requires LibreDWG runtime',
    accept: '.dwg',
    multiple: true,
    hasSample: true,
    chooseLabel: 'Choose DWG files',
    optionsHtml: renderCadOptions('Convert DWG to PDF'),
    chainLinks: [
      { to: '/resize-pdf', label: 'Resize to A1', size: 'a1' },
      { to: '/merge-pdf', label: 'Merge sheets' },
      { to: '/stamp-pdf', label: 'Add stamp' },
      { to: '/compress-pdf', label: 'Compress PDF' }
    ],
    features: ['Native DWG binary support', 'Vector PDF preservation', 'In-memory execution', 'Chain directly to PDF tools'],
    related: ['dxf', 'merge', 'resize', 'compress'],
    whenHeading: 'When to convert DWG to PDF',
    whenSub: 'Turn proprietary AutoCAD binaries into universal engineering documents.',
    useCases: [
      { title: 'Contractor bid packages', desc: 'Convert received DWG sets into inspectable PDFs for estimation teams.' },
      { title: 'Field tablet viewing', desc: 'Open heavy DWG floor plans smoothly on iPads and mobile PDF readers.' },
      { title: 'Cross-discipline coordination', desc: 'Merge DWG-derived PDFs with structural and MEP submittal sheets.' }
    ],
    compare: {
      beforeLabel: 'INPUT · CAD VECTOR DRAWING',
      beforeImg: '/assets/cad_vector_preview.png',
      beforeAlt: 'CAD drawing vector geometry',
      afterLabel: 'OUTPUT · VECTOR PDF SHEET',
      afterImg: '/assets/before_rotate.png',
      afterAlt: 'Vector PDF blueprint output',
      caption: 'Converted DWG geometry keeps sharp lineweights and readable labels.'
    },
    faqs: [
      { q: 'How are DWG files converted?', a: 'When running in the Docker/Linux container runtime, the LibreDWG bridge decodes DWG binary records in memory and pipes them to our vector PDF engine.' },
      { q: 'Are XREFs or external files retained on disk?', a: 'No files are stored on disk after the HTTP request finishes.' },
      { q: 'Can I test with a sample drawing?', a: 'Yes, click Try a sample drawing to run our bundled architectural plan through the converter.' }
    ]
  },
  {
    file: 'merge-pdf.html',
    activeNav: 'tools',
    tool: 'merge',
    title: 'Merge Drawing Sheets into One PDF Set | CADConvert',
    metaDesc: 'Combine multiple CAD-exported PDF sheets into a single unified drawing set. Preserves mixed page sizes, rotations, and 100% vector fidelity.',
    canonical: 'https://docconvert.net/merge-pdf',
    newsLine: 'Preserves mixed A4–A0 sheet sizes & rotations',
    h1: 'Merge Drawing Sheets into One Set',
    intro: 'Combine architectural, structural, and MEP PDF sheets into a single master submittal package with zero rasterization.',
    dropTitle: 'Drop 2 or more PDF sheets here',
    dropLimits: 'Supports .pdf up to 25 MB total · Keeps mixed sheet dimensions',
    accept: '.pdf',
    multiple: true,
    hasSample: false,
    chooseLabel: 'Choose PDF sheets',
    optionsHtml: `<div class="options-card lift">
      <h2 class="options-title">Drawing set options</h2>
      <p class="opt-note">Sheets are concatenated in queue order. Mixed page sizes (A4 through A0), orientations, and embedded fonts are preserved losslessly.</p>
      <button type="button" id="btn-run-tool" class="btn btn-primary btn-full">Merge drawing set</button>
    </div>`,
    chainLinks: [
      { to: '/stamp-pdf', label: 'Stamp merged set' },
      { to: '/resize-pdf', label: 'Resize set to A1', size: 'a1' },
      { to: '/compress-pdf', label: 'Compress for portal' }
    ],
    features: ['Mixed A4–A0 page support', 'Lossless vector streams', 'Zero font substitution', '100% in-memory'],
    related: ['split', 'resize', 'stamp', 'compress'],
    whenHeading: 'When to merge drawing sheets',
    whenSub: 'Assemble multi-discipline sheets into a single reviewable PDF package.',
    useCases: [
      { title: 'Permit submittal packages', desc: 'Bind cover sheets, site plans, and elevations into one municipal upload.' },
      { title: 'Mixed-format sets', desc: 'Combine A4 specifications with A1/A0 engineering drawings without cropping.' },
      { title: 'Addendum compilation', desc: 'Append revised sheets directly onto an existing drawing set.' }
    ],
    compare: {
      beforeLabel: 'SHEET 01 · INDIVIDUAL PLOT',
      beforeImg: '/assets/before_a4.png',
      beforeAlt: 'Individual drawing sheet before merge',
      afterLabel: 'MASTER · COMBINED VECTOR SET',
      afterImg: '/assets/merged_preview.png',
      afterAlt: 'Combined drawing set PDF preview',
      caption: 'Combined sheets retain exact vector paths and original sheet boxes.'
    },
    faqs: [
      { q: 'Does merging change the page size of mixed A4 and A1 sheets?', a: 'No. Every page keeps its original CropBox, MediaBox, and rotation metadata.' },
      { q: 'How many PDFs can I merge at once?', a: 'You can merge 2 or more PDFs up to the 25 MB combined upload limit.' },
      { q: 'Are vector lines flattened into images?', a: 'Never. PDFBox copies content streams losslessly.' }
    ]
  },
  {
    file: 'split-pdf.html',
    activeNav: 'tools',
    tool: 'split',
    title: 'Split & Extract PDF Drawing Sheets | CADConvert',
    metaDesc: 'Extract specific sheet ranges (e.g. 1-3, 5) from a multi-page CAD drawing set or split every sheet into an organized ZIP archive.',
    canonical: 'https://docconvert.net/split-pdf',
    newsLine: 'Extract custom ranges or burst all sheets to ZIP',
    h1: 'Split & Extract Drawing Sheets',
    intro: 'Pull specific sheets from a multi-page drawing set by page range, or split every sheet into individual vector PDFs inside a ZIP archive.',
    dropTitle: 'Drop a multi-page PDF set here',
    dropLimits: 'Supports .pdf up to 25 MB · Outputs PDF or ZIP',
    accept: '.pdf',
    multiple: false,
    hasSample: false,
    chooseLabel: 'Choose PDF file',
    optionsHtml: `<div class="options-card lift">
      <h2 class="options-title">Extraction options</h2>
      <div class="opt-group">
        <span class="opt-label">Output mode</span>
        <div id="opt-split-mode" class="segmented" role="group" aria-label="Split mode">
          <button type="button" class="seg-btn is-active" data-value="extract" aria-pressed="true">Extract PDF</button>
          <button type="button" class="seg-btn" data-value="split_zip" aria-pressed="false">Split to ZIP</button>
        </div>
      </div>
      <div class="opt-group">
        <label class="opt-label" for="opt-split-pages">Sheet range</label>
        <input type="text" id="opt-split-pages" class="opt-input" value="1-3, 5" placeholder="e.g. 1-3, 5 (blank = all)">
      </div>
      <button type="button" id="btn-run-tool" class="btn btn-primary btn-full">Split drawing set</button>
    </div>`,
    chainLinks: [
      { to: '/resize-pdf', label: 'Resize extracted', size: 'a1' },
      { to: '/stamp-pdf', label: 'Add stamp' }
    ],
    features: ['Range syntax (1-3, 5)', 'Single-sheet ZIP export', 'Keeps vector precision', 'Instant in-memory split'],
    related: ['merge', 'rotate', 'resize', 'stamp'],
    whenHeading: 'When to split drawing sets',
    whenSub: 'Distribute only the relevant sheets to trades or subcontractors.',
    useCases: [
      { title: 'Trade-specific packages', desc: 'Extract only structural or electrical sheets from a full architectural set.' },
      { title: 'Submittal revisions', desc: 'Pull a single updated sheet to stamp and re-issue without sending the whole binder.' },
      { title: 'Sheet-by-sheet archiving', desc: 'Burst a 50-page drawing binder into numbered individual PDFs in one ZIP.' }
    ],
    compare: {
      beforeLabel: 'SOURCE · MULTI-SHEET BINDER',
      beforeImg: '/assets/merged_preview.png',
      beforeAlt: 'Multi-sheet PDF binder',
      afterLabel: 'EXTRACTED · INDIVIDUAL SHEET',
      afterImg: '/assets/before_a4.png',
      afterAlt: 'Extracted single vector sheet',
      caption: 'Extracted sheets preserve original fonts, dimensions, and vector strokes.'
    },
    faqs: [
      { q: 'What page range formats are supported?', a: 'Use comma-separated pages and ranges like "1-3, 5, 8-10", or leave blank when splitting all sheets to ZIP.' },
      { q: 'What happens if I enter an out-of-bounds page number?', a: 'The server validates ranges against the PDF page count and returns a clear error message.' }
    ]
  },
  {
    file: 'resize-pdf.html',
    activeNav: 'tools',
    tool: 'resize',
    title: 'Resize PDF Plans to A1, A0, A2, A3, A4 | CADConvert',
    metaDesc: 'Rescale CAD drawing PDFs to ISO A0, A1, A2, A3, A4 or custom dimensions using pure vector Form XObject scaling.',
    canonical: 'https://docconvert.net/resize-pdf',
    newsLine: 'Pure vector Form XObject scaling · A0 through A4',
    h1: 'Resize Plans to A1, A0 & Standard Sheets',
    intro: 'Normalize mixed drawing sheets to ISO A0, A1, A2, A3, A4 or custom plot bounds while keeping 100% mathematical vector geometry.',
    dropTitle: 'Drop a PDF drawing set here',
    dropLimits: 'Supports .pdf up to 25 MB · Pure vector rescaling',
    accept: '.pdf',
    multiple: false,
    hasSample: false,
    chooseLabel: 'Choose PDF file',
    optionsHtml: `<div class="options-card lift">
      <h2 class="options-title">Sheet size options</h2>
      <div class="opt-group">
        <span class="opt-label">Paper size</span>
        <div id="opt-resize-size" class="segmented" role="group" aria-label="Target paper size">
          <button type="button" class="seg-btn" data-value="a0" aria-pressed="false">A0</button>
          <button type="button" class="seg-btn is-active" data-value="a1" aria-pressed="true">A1</button>
          <button type="button" class="seg-btn" data-value="a2" aria-pressed="false">A2</button>
          <button type="button" class="seg-btn" data-value="a3" aria-pressed="false">A3</button>
          <button type="button" class="seg-btn" data-value="a4" aria-pressed="false">A4</button>
          <button type="button" class="seg-btn" data-value="custom" aria-pressed="false">Custom</button>
        </div>
      </div>
      <div id="opt-custom-dims" class="opt-group" hidden>
        <label class="opt-label">Custom width &times; height (mm)</label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <input type="number" id="opt-custom-w" class="opt-input" value="594" min="10" max="5000" aria-label="Custom width in mm">
          <input type="number" id="opt-custom-h" class="opt-input" value="841" min="10" max="5000" aria-label="Custom height in mm">
        </div>
      </div>
      <div class="opt-group">
        <label class="opt-label" for="opt-resize-scale">Scale mode</label>
        <select id="opt-resize-scale" class="opt-select">
          <option value="fit" selected>Fit (preserve aspect ratio)</option>
          <option value="fill">Fill (cover target sheet)</option>
          <option value="keep">Keep original scale (center)</option>
        </select>
      </div>
      <div class="opt-group">
        <label class="opt-label" for="opt-resize-orient">Orientation</label>
        <select id="opt-resize-orient" class="opt-select">
          <option value="auto" selected>Auto (match source)</option>
          <option value="landscape">Landscape</option>
          <option value="portrait">Portrait</option>
        </select>
      </div>
      <button type="button" id="btn-run-tool" class="btn btn-primary btn-full">Resize sheets</button>
    </div>`,
    chainLinks: [
      { to: '/stamp-pdf', label: 'Add approval stamp' },
      { to: '/merge-pdf', label: 'Merge sheets' },
      { to: '/compress-pdf', label: 'Compress for portal' }
    ],
    features: ['ISO A0–A4 & custom mm', 'Fit, Fill, or Keep scale', 'Vector Form XObject math', 'Auto orientation matching'],
    related: ['dxf', 'stamp', 'merge', 'compress'],
    whenHeading: 'When to resize PDF drawing sheets',
    whenSub: 'Prepare drawings for wide-format plotters or standardized municipal portals.',
    useCases: [
      { title: 'Half-size check sets', desc: 'Scale A1 construction sets down to A3 for field coordination binders.' },
      { title: 'Standardizing mixed exports', desc: 'Normalize disparate CAD exports onto uniform A1 landscape sheets.' },
      { title: 'Plotter paper matching', desc: 'Fit oversized custom plots neatly onto standard ISO roll widths.' }
    ],
    compare: {
      beforeLabel: 'BEFORE · A4 SHEET',
      beforeImg: '/assets/before_a4.png',
      beforeAlt: 'Before resizing A4 sheet',
      afterLabel: 'AFTER · A1 LANDSCAPE',
      afterImg: '/assets/after_a1.png',
      afterAlt: 'After rescaling to A1 landscape',
      caption: 'Rescaled using PDFBox Form XObject matrix transforms with zero rasterization.'
    },
    faqs: [
      { q: 'Does resizing blur thin CAD lines?', a: 'No. Scaling is performed via PDF vector transformation matrices (CTM) on Form XObjects.' },
      { q: 'What is the difference between Fit and Keep scale?', a: 'Fit scales the drawing proportionally to fit inside the new bounds; Keep scale centers the original geometry at 1:1 on the new sheet.' }
    ]
  },
  {
    file: 'rotate-pdf.html',
    activeNav: 'tools',
    tool: 'rotate',
    title: 'Rotate PDF Drawing Sheets (90°, 180°, 270°) | CADConvert',
    metaDesc: 'Permanently rotate sideways or upside-down CAD drawing sheets by 90°, 180°, or 270° for all or selected pages.',
    canonical: 'https://docconvert.net/rotate-pdf',
    newsLine: 'Lossless page rotation metadata · Selective pages',
    h1: 'Rotate Drawing Sheets',
    intro: 'Align sideways title blocks and upside-down plots by 90°, 180°, or 270° across all sheets or specific page ranges.',
    dropTitle: 'Drop a PDF drawing set here',
    dropLimits: 'Supports .pdf up to 25 MB · Zero stream re-encoding',
    accept: '.pdf',
    multiple: false,
    hasSample: false,
    chooseLabel: 'Choose PDF file',
    optionsHtml: `<div class="options-card lift">
      <h2 class="options-title">Rotation options</h2>
      <div class="opt-group">
        <span class="opt-label">Rotation angle</span>
        <div id="opt-rotate-angle" class="segmented" role="group" aria-label="Rotation angle">
          <button type="button" class="seg-btn is-active" data-value="90" aria-pressed="true">+90° CW</button>
          <button type="button" class="seg-btn" data-value="180" aria-pressed="false">180°</button>
          <button type="button" class="seg-btn" data-value="270" aria-pressed="false">270° CCW</button>
        </div>
      </div>
      <div class="opt-group">
        <label class="opt-label" for="opt-rotate-pages">Target pages</label>
        <input type="text" id="opt-rotate-pages" class="opt-input" value="all" placeholder="all, odd, even, or 1-3,5">
      </div>
      <button type="button" id="btn-run-tool" class="btn btn-primary btn-full">Rotate sheets</button>
    </div>`,
    chainLinks: [
      { to: '/stamp-pdf', label: 'Add stamp' },
      { to: '/merge-pdf', label: 'Merge sheets' }
    ],
    features: ['90° / 180° / 270° angles', 'Supports all, odd, even, or ranges', 'Lossless vector content', 'Processed in memory'],
    related: ['split', 'resize', 'merge', 'stamp'],
    whenHeading: 'When to rotate PDF sheets',
    whenSub: 'Fix orientation mismatches before merging or submitting a drawing package.',
    useCases: [
      { title: 'Portrait-to-landscape plots', desc: 'Rotate CAD exports plotted sideways so title blocks read upright.' },
      { title: 'Selective sheet fixes', desc: 'Rotate only "even" or specific detail sheets without touching cover pages.' },
      { title: 'Pre-merge cleanup', desc: 'Standardize sheet orientation prior to combining a multi-discipline binder.' }
    ],
    compare: {
      beforeLabel: 'BEFORE · 0° ORIENTATION',
      beforeImg: '/assets/before_rotate.png',
      beforeAlt: 'Sheet before rotation',
      afterLabel: 'AFTER · +90° ROTATION',
      afterImg: '/assets/after_rotate.png',
      afterAlt: 'Sheet after 90 degree rotation',
      caption: 'Updates page rotation cleanly without re-compressing vector geometry.'
    },
    faqs: [
      { q: 'Can I rotate only specific pages?', a: 'Yes. Enter "all", "odd", "even", or a range such as "1-3, 5".' },
      { q: 'Does rotating affect print scale?', a: 'No. Page dimensions and vector coordinates remain untouched.' }
    ]
  },
  {
    file: 'stamp-pdf.html',
    activeNav: 'tools',
    tool: 'stamp',
    title: 'Stamp PDF Drawings for Approval & Issue | CADConvert',
    metaDesc: 'Imprint vector text stamps ("FOR APPROVAL", "ISSUED FOR CONSTRUCTION", dates, sheet numbers) onto CAD PDFs with position and opacity controls.',
    canonical: 'https://docconvert.net/stamp-pdf',
    newsLine: 'Vector typography stamps · {DATE} & {SHEET} macros',
    h1: 'Stamp Drawings for Approval & Issue',
    intro: 'Imprint crisp vector stamps such as "FOR APPROVAL", dates, and sheet numbers onto PDF drawings with full opacity and placement control.',
    dropTitle: 'Drop a PDF drawing set here',
    dropLimits: 'Supports .pdf up to 25 MB · Pure vector text overlay',
    accept: '.pdf',
    multiple: false,
    hasSample: false,
    chooseLabel: 'Choose PDF file',
    optionsHtml: `<div class="options-card lift">
      <h2 class="options-title">Vector stamp options</h2>
      <div class="opt-group">
        <label class="opt-label" for="opt-stamp-text">Stamp text</label>
        <input type="text" id="opt-stamp-text" class="opt-input" value="FOR APPROVAL" placeholder="e.g. FOR APPROVAL · {DATE}">
      </div>
      <div class="opt-group">
        <label class="opt-label" for="opt-stamp-pos">Position</label>
        <select id="opt-stamp-pos" class="opt-select">
          <option value="DIAGONAL" selected>Diagonal Center</option>
          <option value="TOP_RIGHT">Top Right</option>
          <option value="BOTTOM_RIGHT">Bottom Right (Title Block)</option>
          <option value="BOTTOM_LEFT">Bottom Left</option>
          <option value="TOP_LEFT">Top Left</option>
          <option value="CENTER">Center Horizontal</option>
        </select>
      </div>
      <div class="opt-group">
        <label class="opt-label" for="opt-stamp-color">Ink color</label>
        <select id="opt-stamp-color" class="opt-select">
          <option value="#DC2626" selected>Engineering Red</option>
          <option value="#2563EB">Blueprint Blue</option>
          <option value="#15803D">Approval Green</option>
          <option value="#09090B">Black</option>
        </select>
      </div>
      <div class="opt-group">
        <label class="opt-label" for="opt-stamp-opacity"><span>Opacity</span><span id="opt-stamp-opacity-val" class="queue-counter">45%</span></label>
        <input type="range" id="opt-stamp-opacity" class="opt-range" min="0.1" max="1" step="0.05" value="0.45">
      </div>
      <div class="opt-group">
        <label class="opt-label" for="opt-stamp-size"><span>Font size</span><span id="opt-stamp-size-val" class="queue-counter">48 pt</span></label>
        <input type="range" id="opt-stamp-size" class="opt-range" min="12" max="120" step="2" value="48">
      </div>
      <div class="opt-group">
        <div class="switch-row">
          <span class="switch-label" id="lbl-stamp-border">Draw stamp frame</span>
          <button type="button" id="opt-stamp-border" class="switch-btn" aria-pressed="true" aria-labelledby="lbl-stamp-border">
            <span class="knob"></span>
          </button>
        </div>
      </div>
      <div class="opt-group">
        <label class="opt-label" for="opt-stamp-pages">Target pages</label>
        <input type="text" id="opt-stamp-pages" class="opt-input" value="all" placeholder="all or 1-3,5">
      </div>
      <button type="button" id="btn-run-tool" class="btn btn-primary btn-full">Apply vector stamp</button>
    </div>`,
    chainLinks: [
      { to: '/compress-pdf', label: 'Compress for portal' },
      { to: '/merge-pdf', label: 'Merge with set' }
    ],
    features: ['Pure vector Helvetica text', '6 placement presets', 'Dynamic {DATE} & {SHEET}', 'Adjustable opacity & frame'],
    related: ['resize', 'merge', 'compress', 'rotate'],
    whenHeading: 'When to stamp drawing sheets',
    whenSub: 'Mark submittal status clearly without flattening CAD linework into images.',
    useCases: [
      { title: 'Preliminary & approval sets', desc: 'Add translucent diagonal "FOR APPROVAL" watermarks across every sheet.' },
      { title: 'Title block issue stamps', desc: 'Place crisp framed "ISSUED FOR CONSTRUCTION" stamps in the bottom-right corner.' },
      { title: 'Batch sheet numbering', desc: 'Use {DATE} and {SHEET} macros to automatically label multi-page sets.' }
    ],
    compare: {
      beforeLabel: 'BEFORE · UNMARKED DRAWING',
      beforeImg: '/assets/before_stamp.png',
      beforeAlt: 'Unmarked PDF drawing sheet',
      afterLabel: 'AFTER · VECTOR APPROVAL STAMP',
      afterImg: '/assets/after_stamp.png',
      afterAlt: 'Stamped PDF drawing sheet',
      caption: 'Vector typography overlays cleanly over underlying CAD geometry.'
    },
    faqs: [
      { q: 'Are stamps searchable vector text?', a: 'Yes. Stamps are written as native PDF vector text with ExtGState transparency.' },
      { q: 'What dynamic macros are supported?', a: 'Include {DATE} for the current ISO date or {SHEET} for the 1-based sheet number.' }
    ]
  },
  {
    file: 'compress-pdf.html',
    activeNav: 'tools',
    tool: 'compress',
    title: 'Compress PDF Plans for Permit Portals | CADConvert',
    metaDesc: 'Optimize CAD and scanned PDFs for municipal permit upload limits. Downsamples embedded raster images while keeping vector linework crisp.',
    canonical: 'https://docconvert.net/compress-pdf',
    newsLine: 'Preserves 100% vector linework · Downsamples raster underlays',
    h1: 'Compress Plans for Permit Portals',
    intro: 'Reduce oversized architectural PDFs to meet strict municipal portal upload caps while keeping CAD vector paths razor-sharp.',
    dropTitle: 'Drop a PDF drawing set here',
    dropLimits: 'Supports .pdf up to 25 MB · Safe vector-first compression',
    accept: '.pdf',
    multiple: false,
    hasSample: false,
    chooseLabel: 'Choose PDF file',
    optionsHtml: `<div class="options-card lift">
      <h2 class="options-title">Compression preset</h2>
      <div class="opt-group">
        <span class="opt-label">Quality level</span>
        <div id="opt-compress-level" class="segmented" role="group" aria-label="Compression level">
          <button type="button" class="seg-btn" data-value="low" aria-pressed="false">Low</button>
          <button type="button" class="seg-btn is-active" data-value="medium" aria-pressed="true">Medium</button>
          <button type="button" class="seg-btn" data-value="high" aria-pressed="false">High</button>
        </div>
      </div>
      <p class="opt-note">Pure vector CAD drawings are already compact (0% lossy reduction). PDFs with embedded site photos or raster scans typically shrink by 11%–36%.</p>
      <button type="button" id="btn-run-tool" class="btn btn-primary btn-full">Compress drawing set</button>
    </div>`,
    chainLinks: [
      { to: '/stamp-pdf', label: 'Add stamp' },
      { to: '/merge-pdf', label: 'Merge sheets' }
    ],
    features: ['Zero vector rasterization', 'Selective XObject downsampling', 'Real byte-size reporting', 'Permit-portal ready'],
    related: ['merge', 'resize', 'stamp', 'split'],
    whenHeading: 'When to compress drawing PDFs',
    whenSub: 'Shrink heavy raster-backed submittals without blurring CAD vector geometry.',
    useCases: [
      { title: 'Municipal e-Plan portals', desc: 'Meet strict 10 MB or 25 MB upload limits on city permitting portals.' },
      { title: 'Aerial & photo underlays', desc: 'Downsample heavy embedded site aerials while keeping property lines crisp.' },
      { title: 'Email submittals', desc: 'Trim redundant PDF object streams for faster review distribution.' }
    ],
    compare: {
      beforeLabel: 'BEFORE · HEAVY MIXED SUBMITTAL',
      beforeImg: '/assets/before_a4.png',
      beforeAlt: 'PDF before compression',
      afterLabel: 'AFTER · VECTOR-SAFE OPTIMIZED',
      afterImg: '/assets/compressed_preview.png',
      afterAlt: 'PDF after vector-safe compression',
      caption: 'Embedded raster images are optimized while vector lines and text stay lossless.'
    },
    faqs: [
      { q: 'Why did a pure DXF-generated PDF show 0% reduction?', a: 'Pure vector PDFs already use compact Flate-compressed path streams and contain no raster images to downsample.' },
      { q: 'Does High compression turn vector lines into JPEGs?', a: 'No. Only embedded raster XObject images are downsampled; vector geometry is never rasterized.' }
    ]
  },
  {
    file: 'dxf-to-svg.html',
    activeNav: 'converters',
    tool: 'cad',
    endpoint: '/api/convert/dxf-to-svg',
    ext: 'svg',
    mime: 'image/svg+xml',
    title: 'DXF to SVG Converter – Layered Vector SVG from CAD | CADConvert',
    metaDesc: 'Convert AutoCAD DXF drawings into layered, viewBox-bounded vector SVG files. Preserves CAD layer groups, ACI colors, and mm lineweights in memory.',
    canonical: 'https://docconvert.net/dxf-to-svg',
    newsLine: 'Layered <g id="layer-..."> SVG output · Exact mm stroke widths',
    h1: 'DXF to SVG Converter – Layered Vector SVG from CAD',
    intro: 'Export AutoCAD DXF files into clean, layered Scalable Vector Graphics (SVG) for laser cutting, web embeds, and vector illustration tools.',
    dropTitle: 'Drop DXF files here',
    dropLimits: 'Supports .dxf up to 25 MB · Layered SVG & batch ZIP',
    accept: '.dxf',
    multiple: true,
    hasSample: true,
    chooseLabel: 'Choose DXF files',
    optionsHtml: renderExtendedCadOptions({ actionLabel: 'Convert all to SVG', showVectorOpts: true }),
    features: ['Per-layer <g> groups', 'Accurate mm stroke-width', 'Extents-fitted viewBox', 'Monochrome & layer filtering'],
    related: ['dwg2svg', 'dxf', 'dxf2png', 'dxf2jpg'],
    whenHeading: 'When to convert DXF to SVG',
    whenSub: 'Bring CAD geometry into web apps, laser cutters, and vector editors without losing layer structure.',
    useCases: [
      { title: 'Laser cutting & CNC routing', desc: 'Group cut and score paths by CAD layer (<g data-layer="...">) for Glowforge, LightBurn, and Inkscape.' },
      { title: 'Interactive web floor plans', desc: 'Embed lightweight vector SVG plans in dashboards and bind click events to individual layers.' },
      { title: 'Illustrator & Figma import', desc: 'Open clean cubic-Bezier paths, arcs, splines, and text directly in design software.' }
    ],
    compare: {
      beforeLabel: 'INPUT · DXF ENTITIES',
      beforeImg: '/assets/cad_vector_preview.png',
      beforeAlt: 'DXF vector drawing input',
      afterLabel: 'OUTPUT · LAYERED VECTOR SVG',
      afterImg: '/assets/before_a4.png',
      afterAlt: 'Layered SVG output preview',
      caption: 'Each CAD layer is grouped into <g id="layer-NAME" data-layer="NAME"> with true ACI colors.'
    },
    faqs: [
      { q: 'Are CAD layers preserved in the SVG?', a: 'Yes. Every visible CAD layer is placed inside its own <g id="layer-NAME" data-layer="NAME"> group.' },
      { q: 'How are DXF lineweights represented in SVG?', a: 'Group 370 lineweights in millimeters are converted to SVG user units relative to the sheet viewBox.' },
      { q: 'Can I filter specific layers or export monochrome black lines?', a: 'Yes. Use Include layers, Exclude layers, or toggle Monochrome in the options panel.' },
      { q: 'Which DXF entities are supported in SVG?', a: 'LINE, LWPOLYLINE/POLYLINE with bulges, CIRCLE, ARC, ELLIPSE, SPLINE, TEXT/MTEXT, INSERT blocks, DIMENSION, SOLID, and HATCH.' }
    ]
  },
  {
    file: 'dwg-to-svg.html',
    activeNav: 'converters',
    tool: 'cad',
    endpoint: '/api/convert/dwg-to-svg',
    ext: 'svg',
    mime: 'image/svg+xml',
    title: 'DWG to SVG Converter – Layered Vector SVG from AutoCAD | CADConvert',
    metaDesc: 'Convert native AutoCAD DWG binary drawings directly into layered vector SVG files with layer groups, colors, and lineweights preserved.',
    canonical: 'https://docconvert.net/dwg-to-svg',
    newsLine: 'Native DWG binary -> Layered SVG via LibreDWG + Vector Engine',
    h1: 'DWG to SVG Converter',
    intro: 'Translate native AutoCAD DWG binary drawings directly into web-ready, layered SVG vector graphics without desktop CAD.',
    dropTitle: 'Drop DWG files here',
    dropLimits: 'Supports .dwg up to 25 MB · Layered SVG output',
    accept: '.dwg',
    multiple: true,
    hasSample: true,
    chooseLabel: 'Choose DWG files',
    optionsHtml: renderExtendedCadOptions({ actionLabel: 'Convert DWG to SVG', showVectorOpts: true }),
    features: ['Direct DWG to SVG', 'Preserves CAD layer groups', 'Layer include/exclude', 'Zero disk retention'],
    related: ['dxf2svg', 'dwg', 'dwg2dxf', 'dwg2png'],
    whenHeading: 'When to convert DWG to SVG',
    whenSub: 'Turn proprietary AutoCAD binaries into open, inspectable web and fabrication vectors.',
    useCases: [
      { title: 'Browser-based plan viewers', desc: 'Serve crisp vector floor plans from DWG archives without requiring CAD plugins.' },
      { title: 'Fabrication & signage', desc: 'Extract clean vector outlines from client DWG files for vinyl or laser cutting.' },
      { title: 'Technical documentation', desc: 'Embed scalable engineering diagrams in HTML docs and wikis.' }
    ],
    compare: {
      beforeLabel: 'INPUT · DWG BINARY',
      beforeImg: '/assets/cad_vector_preview.png',
      beforeAlt: 'AutoCAD DWG drawing input',
      afterLabel: 'OUTPUT · LAYERED VECTOR SVG',
      afterImg: '/assets/before_rotate.png',
      afterAlt: 'Layered SVG output from DWG',
      caption: 'DWG files are decoded in memory via LibreDWG and rendered through our shared vector SVG engine.'
    },
    faqs: [
      { q: 'How does DWG to SVG work without AutoCAD?', a: 'In the container runtime, LibreDWG translates the DWG binary into DXF in memory, and our vector engine emits layered SVG.' },
      { q: 'Are my DWG drawings stored on disk?', a: 'No. Ephemeral temp files in volatile RAM are deleted immediately once conversion completes.' },
      { q: 'Can I convert multiple DWG files to SVG at once?', a: 'Yes, drop multiple files to batch convert and download all SVGs in a single ZIP.' },
      { q: 'Can I hide helper layers like DEFPOINTS?', a: 'Yes. Enter DEFPOINTS in Exclude layers before converting.' }
    ]
  },
  {
    file: 'dxf-to-png.html',
    activeNav: 'converters',
    tool: 'cad',
    endpoint: '/api/convert/dxf-to-png',
    ext: 'png',
    mime: 'image/png',
    title: 'DXF to PNG – High-DPI CAD Drawing Images | CADConvert',
    metaDesc: 'Render AutoCAD DXF drawings to high-DPI PNG images (150, 300, or 600 DPI) with white, black, or transparent background in memory.',
    canonical: 'https://docconvert.net/dxf-to-png',
    newsLine: '150 / 300 / 600 DPI · White, Black & Transparent PNG',
    h1: 'DXF to PNG – High-DPI CAD Drawing Images',
    intro: 'Rasterize AutoCAD DXF drawings into crisp, anti-aliased PNG images at 150, 300, or 600 DPI with white, black, or transparent backgrounds.',
    dropTitle: 'Drop DXF files here',
    dropLimits: 'Supports .dxf up to 25 MB · Max 16,000 px per side',
    accept: '.dxf',
    multiple: true,
    hasSample: true,
    chooseLabel: 'Choose DXF files',
    optionsHtml: renderExtendedCadOptions({ actionLabel: 'Convert all to PNG', showDpi: true, showBg: true, allowTransparent: true, showVectorOpts: true }),
    features: ['150 / 300 / 600 DPI', 'Transparent background option', '16,000 px memory safety cap', 'Layer filter & monochrome'],
    related: ['dwg2png', 'dxf2jpg', 'dxf2svg', 'dxf'],
    whenHeading: 'When to convert DXF to PNG',
    whenSub: 'Generate lossless, sharp bitmap images for reports, slide decks, and overlays.',
    useCases: [
      { title: 'Engineering & inspection reports', desc: 'Drop crisp 300 DPI floor plans into Word, Google Docs, or PDF inspection reports.' },
      { title: 'Transparent CAD overlays', desc: 'Export transparent-background PNGs to composite CAD linework over aerial imagery.' },
      { title: 'Dark-mode presentations', desc: 'Use Black background mode to mimic classic AutoCAD model-space contrast.' }
    ],
    compare: {
      beforeLabel: 'INPUT · DXF DRAWING',
      beforeImg: '/assets/cad_vector_preview.png',
      beforeAlt: 'DXF drawing input',
      afterLabel: 'OUTPUT · 300 DPI PNG',
      afterImg: '/assets/before_a4.png',
      afterAlt: 'High-DPI PNG render',
      caption: 'Anti-aliased Java2D rasterization rendered directly from our shared CAD entity pipeline.'
    },
    faqs: [
      { q: 'Which DPI setting should I choose?', a: 'Use 150 DPI for quick web previews, 300 DPI for reports and Word documents, and 600 DPI for large detail crops.' },
      { q: 'Does PNG support transparent backgrounds?', a: 'Yes. Select Transparent under Background to export an RGBA PNG with no background fill.' },
      { q: 'What happens to black lines when Black background is selected?', a: 'Dark/black CAD strokes automatically invert to white so linework stays clearly visible.' },
      { q: 'Why is there a 16,000 px cap?', a: 'Capping each side at 16,000 pixels protects server RAM against out-of-memory crashes on extreme aspect ratios.' }
    ]
  },
  {
    file: 'dwg-to-png.html',
    activeNav: 'converters',
    tool: 'cad',
    endpoint: '/api/convert/dwg-to-png',
    ext: 'png',
    mime: 'image/png',
    title: 'DWG to PNG – High-DPI AutoCAD Drawing Images | CADConvert',
    metaDesc: 'Convert native AutoCAD DWG binary drawings into high-DPI PNG images (150–600 DPI) with white, black, or transparent backgrounds.',
    canonical: 'https://docconvert.net/dwg-to-png',
    newsLine: 'Native DWG -> High-DPI PNG · Transparent background support',
    h1: 'DWG to PNG Converter',
    intro: 'Turn native AutoCAD DWG drawings into crisp, lossless PNG images at up to 600 DPI with configurable backgrounds and layer filters.',
    dropTitle: 'Drop DWG files here',
    dropLimits: 'Supports .dwg up to 25 MB · 150 / 300 / 600 DPI',
    accept: '.dwg',
    multiple: true,
    hasSample: true,
    chooseLabel: 'Choose DWG files',
    optionsHtml: renderExtendedCadOptions({ actionLabel: 'Convert DWG to PNG', showDpi: true, showBg: true, allowTransparent: true, showVectorOpts: true }),
    features: ['Native DWG input', 'Up to 600 DPI output', 'White, black, or transparent', 'Batch ZIP download'],
    related: ['dxf2png', 'dwg2svg', 'dwg2dxf', 'dwg'],
    whenHeading: 'When to convert DWG to PNG',
    whenSub: 'Share clear bitmap snapshots of AutoCAD files with anyone, on any device.',
    useCases: [
      { title: 'Client emails & chat', desc: 'Send instant PNG previews of DWG files over Slack, Teams, or email.' },
      { title: 'Proposal & bid decks', desc: 'Insert 300 DPI architectural snapshots cleanly into Keynote or PowerPoint.' },
      { title: 'Layer-filtered views', desc: 'Isolate structural or electrical layers into separate PNG exports.' }
    ],
    compare: {
      beforeLabel: 'INPUT · DWG BINARY',
      beforeImg: '/assets/cad_vector_preview.png',
      beforeAlt: 'DWG binary input',
      afterLabel: 'OUTPUT · 300 DPI PNG',
      afterImg: '/assets/before_rotate.png',
      afterAlt: 'Rendered PNG from DWG',
      caption: 'Decoded in memory and rasterized with anti-aliased strokes and readable text.'
    },
    faqs: [
      { q: 'Can I convert DWG to transparent PNG?', a: 'Yes, select Transparent in Background to export an alpha-channel PNG.' },
      { q: 'What DPI options are available?', a: 'Choose 150, 300 (default), or 600 DPI.' },
      { q: 'Are all CAD layers rendered?', a: 'All visible, non-frozen plotting layers are rendered unless filtered via Include/Exclude layers.' },
      { q: 'Is there a file retention policy?', a: 'Zero retention. Files are processed in volatile memory and discarded immediately.' }
    ]
  },
  {
    file: 'dxf-to-jpg.html',
    activeNav: 'converters',
    tool: 'cad',
    endpoint: '/api/convert/dxf-to-jpg',
    ext: 'jpg',
    mime: 'image/jpeg',
    title: 'DXF & DWG to JPG – Compressed CAD Drawing Images | CADConvert',
    metaDesc: 'Convert DXF and DWG CAD drawings to compact 90-quality JPEG images at 150, 300, or 600 DPI with white or black background.',
    canonical: 'https://docconvert.net/dxf-to-jpg',
    newsLine: 'Supports both .dxf & .dwg · Quality 90 JPEG output',
    h1: 'DXF & DWG to JPG Converter',
    intro: 'Export AutoCAD DXF and DWG drawings as compact, universally viewable quality-90 JPEG images for portals, mobile viewing, and web galleries.',
    dropTitle: 'Drop DXF or DWG files here',
    dropLimits: 'Supports .dxf and .dwg up to 25 MB · Quality 90 JPEG',
    accept: '.dxf,.dwg',
    multiple: true,
    hasSample: true,
    chooseLabel: 'Choose CAD files',
    optionsHtml: renderExtendedCadOptions({ actionLabel: 'Convert all to JPG', showDpi: true, showBg: true, allowTransparent: false, showVectorOpts: true }),
    features: ['Accepts both DXF & DWG', 'Quality-90 JPEG encoding', 'White or black canvas', '150 / 300 / 600 DPI'],
    related: ['dxf2png', 'dwg2png', 'dxf2svg', 'dxf'],
    whenHeading: 'When to convert CAD drawings to JPG',
    whenSub: 'Choose JPEG when smaller file sizes matter for web thumbnails, CMS uploads, or mobile messaging.',
    useCases: [
      { title: 'Web project galleries', desc: 'Publish lightweight architectural previews that load fast on mobile connections.' },
      { title: 'Field photo logs', desc: 'Attach compact plan images inside construction management apps with strict image limits.' },
      { title: 'Quick client proofs', desc: 'Send easy-to-open JPGs from either DXF or DWG sources.' }
    ],
    compare: {
      beforeLabel: 'INPUT · DXF/DWG DRAWING',
      beforeImg: '/assets/cad_vector_preview.png',
      beforeAlt: 'CAD drawing input',
      afterLabel: 'OUTPUT · QUALITY-90 JPG',
      afterImg: '/assets/compressed_preview.png',
      afterAlt: 'JPEG drawing output',
      caption: 'Encoded at 90% JPEG quality for crisp readability and small file size.'
    },
    faqs: [
      { q: 'Can I upload both DXF and DWG files here?', a: 'Yes. Both .dxf and .dwg files are accepted and routed through the same pipeline.' },
      { q: 'Why is Transparent background not available for JPG?', a: 'The JPEG format does not support alpha transparency; choose White or Black, or use DXF to PNG for transparency.' },
      { q: 'What JPEG quality setting is used?', a: 'Images are encoded at 90% quality (0.90) to avoid compression artifacts around thin CAD text.' },
      { q: 'Are monochrome black-and-white JPGs supported?', a: 'Yes, toggle Monochrome in the options panel.' }
    ]
  },
  {
    file: 'dwg-to-dxf.html',
    activeNav: 'converters',
    tool: 'cad',
    endpoint: '/api/convert/dwg-to-dxf',
    ext: 'dxf',
    mime: 'application/dxf',
    title: 'DWG to DXF Converter – Choose DXF Version (R12–2018) | CADConvert',
    metaDesc: 'Convert native AutoCAD DWG binary files to open ASCII DXF format. Choose target DXF version (R12, 2000, 2007, 2013, 2018) in memory.',
    canonical: 'https://docconvert.net/dwg-to-dxf',
    newsLine: 'LibreDWG translator · Target R12, 2000, 2007, 2013, or 2018 DXF',
    h1: 'DWG to DXF Converter – Choose DXF Version (R12–2018)',
    intro: 'Translate proprietary AutoCAD DWG binary files into open ASCII DXF drawings compatible with CNC routers, CAM tools, and legacy CAD.',
    dropTitle: 'Drop DWG files here',
    dropLimits: 'Supports .dwg up to 25 MB · Requires LibreDWG runtime',
    accept: '.dwg',
    multiple: true,
    hasSample: false,
    chooseLabel: 'Choose DWG files',
    optionsHtml: renderExtendedCadOptions({ actionLabel: 'Convert DWG to DXF', showVersion: true, showVectorOpts: false }),
    features: ['Selectable DXF version', 'R12 for legacy CNC/CAM', '2013 default compatibility', 'Zero disk retention'],
    related: ['dwg', 'dwg2svg', 'dxf', 'dxf2svg'],
    whenHeading: 'When to convert DWG to DXF',
    whenSub: 'Bridge modern AutoCAD binaries to open-source CAD, CNC plasma tables, and older software.',
    useCases: [
      { title: 'Legacy CNC & CAM controllers', desc: 'Downgrade modern DWG files to R12 or 2000 DXF required by older machine controllers.' },
      { title: 'Open-source CAD editing', desc: 'Open proprietary DWG files cleanly in LibreCAD, QCAD, or FreeCAD.' },
      { title: 'Automated geometry parsing', desc: 'Convert binary DWG into human-readable ASCII DXF group codes for downstream scripts.' }
    ],
    compare: {
      beforeLabel: 'INPUT · BINARY DWG',
      beforeImg: '/assets/cad_vector_preview.png',
      beforeAlt: 'AutoCAD DWG binary',
      afterLabel: 'OUTPUT · ASCII DXF (R12–2018)',
      afterImg: '/assets/before_a4.png',
      afterAlt: 'Converted ASCII DXF verified by parser',
      caption: 'Translated via LibreDWG dwg2dxf in ephemeral memory with immediate temp cleanup.'
    },
    faqs: [
      { q: 'Which DXF versions are selectable?', a: 'You can select R12, 2000, 2007, 2013 (default), or 2018.' },
      { q: 'Which version is best for CNC routers or laser cutters?', a: 'R12 or 2000 DXF offers the widest compatibility with older CAM and CNC post-processors.' },
      { q: 'Can I batch convert multiple DWG files to DXF?', a: 'Yes, drop multiple .dwg files and download all converted .dxf files in a ZIP archive.' },
      { q: 'Is the converted DXF readable by AutoCAD and LibreCAD?', a: 'Yes, standard ASCII DXF output opens in AutoCAD, LibreCAD, QCAD, and CADConvert.' }
    ]
  }
];

function renderToolsDirectoryPage() {
  const cadCards = ['dxf', 'dwg', 'dxf2svg', 'dwg2svg', 'dxf2png', 'dwg2png', 'dxf2jpg', 'dwg2dxf'].map((k) => ALL_TOOLS_META[k]);
  const pdfCards = ['merge', 'split', 'resize', 'rotate', 'stamp', 'compress'].map((k) => ALL_TOOLS_META[k]);
  const renderGrid = (list) => list.map((t) => `<a href="${t.href}" class="tool-card lift">
    <div class="badge-pair">
      <span class="badge ${t.from[1]}">${t.from[0]}</span>
      <svg class="arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
      <span class="badge ${t.to[1]}">${t.to[0]}</span>
    </div>
    <div class="tool-card-title">${esc(t.title)}</div>
    <p class="tool-card-desc">${esc(t.desc)}</p>
  </a>`).join('\n  ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>All CAD Converters &amp; Drawing Set Tools | CADConvert</title>
  <meta name="description" content="Explore CADConvert tools: DXF and DWG to vector PDF conversion plus Merge, Split, Resize, Rotate, Stamp, and Compress for engineering drawing sets.">
  <link rel="canonical" href="https://docconvert.net/tools">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@500;600&family=Geist:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/tokens.css">
  <link rel="stylesheet" href="/css/motion.css">
  <link rel="stylesheet" href="/css/layout.css">
</head>
<body>
${renderHeader('tools')}
<main>
  <section class="hero-wrap">
    <div class="hero-grid-layer grid-bg" aria-hidden="true"></div>
    <div class="container hero-content fade">
      <div class="news-pill">
        <span class="news-badge">Suite</span>
        <span>CAD converters &amp; drawing set utilities</span>
      </div>
      <h1 class="hero-title">All CAD &amp; Drawing Set Tools</h1>
      <p class="hero-desc">Every utility runs 100% in volatile memory with zero disk retention and preserves native vector geometry.</p>
    </div>
  </section>

  <section class="section-block">
    <div class="container">
      <h2 class="section-heading">CAD Converters</h2>
      <p class="section-sub">Compile native CAD files into crisp vector PDF sheets.</p>
      <div class="related-grid">${renderGrid(cadCards)}</div>
    </div>
  </section>

  <section class="section-block" style="padding-top:8px">
    <div class="container">
      <h2 class="section-heading">Drawing Set Tools</h2>
      <p class="section-sub">Assemble, rescale, rotate, stamp, and optimize permit-ready PDF sets.</p>
      <div class="related-grid">${renderGrid(pdfCards)}</div>
    </div>
  </section>

  <section id="api-section" class="section-block">
    <div class="container">
      <h2 class="section-heading">REST API Endpoints</h2>
      <p class="section-sub">Automate CAD conversion and drawing set assembly directly from your backend or CI pipeline.</p>
      <div class="compare-card" style="font-family:var(--mono);font-size:13px;line-height:1.8;overflow-x:auto">
        <div><strong>POST /api/convert</strong> &mdash; Convert DXF or DWG to Vector PDF (multipart <code>file</code>, <code>hatchMode</code>, <code>layers</code>, <code>format=json</code>)</div>
        <div><strong>POST /api/convert/dxf-to-svg</strong> &mdash; Convert DXF to layered vector SVG (<code>includeLayers</code>, <code>excludeLayers</code>, <code>monochrome</code>)</div>
        <div><strong>POST /api/convert/dwg-to-svg</strong> &mdash; Convert DWG binary to layered vector SVG</div>
        <div><strong>POST /api/convert/dxf-to-png</strong> &mdash; Render DXF to PNG (<code>dpi=150|300|600</code>, <code>background=white|black|transparent</code>)</div>
        <div><strong>POST /api/convert/dwg-to-png</strong> &mdash; Render DWG binary to PNG</div>
        <div><strong>POST /api/convert/dxf-to-jpg</strong> &mdash; Render DXF or DWG to quality-90 JPG (<code>dpi=150|300|600</code>, <code>background=white|black</code>)</div>
        <div><strong>POST /api/convert/dwg-to-dxf</strong> &mdash; Translate DWG to ASCII DXF (<code>dxfVersion=R12|2000|2007|2013|2018</code>)</div>
        <div><strong>POST /api/pdf/merge</strong> &mdash; Concatenate 2+ PDF files into one set</div>
        <div><strong>POST /api/pdf/split</strong> &mdash; Extract <code>pages</code> or burst with <code>mode=split_zip</code></div>
        <div><strong>POST /api/pdf/resize</strong> &mdash; Rescale to <code>size=a0..a4|custom</code>, <code>scaleMode=fit|fill|keep</code>, <code>orientation=auto|portrait|landscape</code></div>
        <div><strong>POST /api/pdf/rotate</strong> &mdash; Rotate <code>angle=90|180|270</code> on <code>pages</code></div>
        <div><strong>POST /api/pdf/stamp</strong> &mdash; Apply vector stamp with <code>text</code>, <code>position</code>, <code>color</code>, <code>opacity</code>, <code>size</code>, <code>border</code></div>
        <div><strong>POST /api/pdf/compress</strong> &mdash; Optimize raster underlays with <code>level=low|medium|high</code></div>
      </div>
    </div>
  </section>
</main>
${renderFooter()}
<script src="/app.js"></script>
</body>
</html>`;
}

function renderLegalPage({ file, title, metaDesc, canonical, h1, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(metaDesc)}">
  <link rel="canonical" href="${esc(canonical)}">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@500;600&family=Geist:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/tokens.css">
  <link rel="stylesheet" href="/css/motion.css">
  <link rel="stylesheet" href="/css/layout.css">
</head>
<body>
${renderHeader('privacy')}
<main>
  <section class="hero-wrap">
    <div class="hero-grid-layer grid-bg" aria-hidden="true"></div>
    <div class="container hero-content fade">
      <h1 class="hero-title">${esc(h1)}</h1>
      <p class="hero-desc">${esc(metaDesc)}</p>
    </div>
  </section>
  <section class="container">
    <div class="prose-card">${bodyHtml}</div>
  </section>
</main>
${renderFooter()}
<script src="/app.js"></script>
</body>
</html>`;
}

for (const cfg of PAGES) {
  fs.writeFileSync(path.join(OUT_DIR, cfg.file), renderToolPage(cfg), 'utf8');
  console.log('Generated', cfg.file);
}

fs.writeFileSync(path.join(OUT_DIR, 'tools.html'), renderToolsDirectoryPage(), 'utf8');
console.log('Generated tools.html');

fs.writeFileSync(path.join(OUT_DIR, 'privacy.html'), renderLegalPage({
  file: 'privacy.html',
  title: 'Privacy Policy — Zero Disk Retention | CADConvert',
  metaDesc: 'CADConvert processes all DXF, DWG, and PDF files strictly in volatile memory with zero disk retention and no user accounts.',
  canonical: 'https://docconvert.net/privacy',
  h1: 'Privacy Policy',
  bodyHtml: `
    <h2>1. Zero Disk Retention</h2>
    <p>All uploaded CAD drawings (.dxf, .dwg) and PDF drawing sets are read into volatile JVM memory, processed, streamed back to your browser, and immediately garbage-collected. No uploaded files are written to persistent storage.</p>
    <h2>2. No Accounts or File History</h2>
    <p>CADConvert requires no login, no account creation, and maintains no server-side file history. Tool chaining uses your browser's local IndexedDB strictly on your own device.</p>
    <h2>3. Operational Telemetry</h2>
    <p>Server logs record only anonymized operation metrics (HTTP status, processing duration, and byte counts) to monitor service health.</p>`
}), 'utf8');
console.log('Generated privacy.html');

fs.writeFileSync(path.join(OUT_DIR, 'terms.html'), renderLegalPage({
  file: 'terms.html',
  title: 'Terms of Service | CADConvert',
  metaDesc: 'Terms of service for using CADConvert online CAD and drawing set PDF utilities.',
  canonical: 'https://docconvert.net/terms',
  h1: 'Terms of Service',
  bodyHtml: `
    <h2>1. Permitted Use</h2>
    <p>CADConvert provides online engineering conversion and PDF drawing-set tools for lawful architectural, engineering, and construction workflows. Uploads are bounded to 25 MB per request.</p>
    <h2>2. Verification Responsibility</h2>
    <p>Always verify converted vector sheets, dimensions, and scales before issuing drawings for construction or municipal permit submission.</p>
    <h2>3. Availability</h2>
    <p>The service is provided as-is without warranty. You retain 100% ownership and copyright of all drawings you process.</p>`
}), 'utf8');
console.log('Generated terms.html');

// Update sitemap.xml with all URLs and today's lastmod date
const today = '2026-12-08';
const sitemapUrls = [
  { loc: 'https://docconvert.net/', changefreq: 'daily', priority: '1.0' },
  { loc: 'https://docconvert.net/dxf-to-pdf', changefreq: 'weekly', priority: '0.9' },
  { loc: 'https://docconvert.net/dwg-to-pdf', changefreq: 'weekly', priority: '0.9' },
  { loc: 'https://docconvert.net/dxf-to-svg', changefreq: 'weekly', priority: '0.9' },
  { loc: 'https://docconvert.net/dwg-to-svg', changefreq: 'weekly', priority: '0.9' },
  { loc: 'https://docconvert.net/dxf-to-png', changefreq: 'weekly', priority: '0.9' },
  { loc: 'https://docconvert.net/dwg-to-png', changefreq: 'weekly', priority: '0.9' },
  { loc: 'https://docconvert.net/dxf-to-jpg', changefreq: 'weekly', priority: '0.9' },
  { loc: 'https://docconvert.net/dwg-to-dxf', changefreq: 'weekly', priority: '0.9' },
  { loc: 'https://docconvert.net/merge-pdf', changefreq: 'weekly', priority: '0.8' },
  { loc: 'https://docconvert.net/compress-pdf', changefreq: 'weekly', priority: '0.8' },
  { loc: 'https://docconvert.net/split-pdf', changefreq: 'weekly', priority: '0.8' },
  { loc: 'https://docconvert.net/resize-pdf', changefreq: 'weekly', priority: '0.8' },
  { loc: 'https://docconvert.net/rotate-pdf', changefreq: 'weekly', priority: '0.8' },
  { loc: 'https://docconvert.net/stamp-pdf', changefreq: 'weekly', priority: '0.8' },
  { loc: 'https://docconvert.net/tools', changefreq: 'weekly', priority: '0.8' },
  { loc: 'https://docconvert.net/privacy', changefreq: 'yearly', priority: '0.3' },
  { loc: 'https://docconvert.net/terms', changefreq: 'yearly', priority: '0.3' }
];
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.map((u) => `    <url>\n        <loc>${u.loc}</loc>\n        <lastmod>${today}</lastmod>\n        <changefreq>${u.changefreq}</changefreq>\n        <priority>${u.priority}</priority>\n    </url>`).join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.join(OUT_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
console.log('Updated sitemap.xml with all', sitemapUrls.length, 'URLs, lastmod:', today);
