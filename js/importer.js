// importer.js — injects the "Import Excel" UI into the sidebar footer
// and wires up SheetJS file reading + full data processing.

// ── Inject upload UI into sidebar footer ─────────────────────────────────────
function setupImporter() {
  const footer = document.querySelector('.sidebar-footer');
  if (!footer) return;

  const hasData   = !!sessionStorage.getItem('pharmaData');
  const fileName  = sessionStorage.getItem('pharmaFileName') || '';
  const rowCount  = parseInt(sessionStorage.getItem('pharmaRowCount') || '0');
  const hasDistData   = !!sessionStorage.getItem('distData');
  const distFileName  = sessionStorage.getItem('distFileName') || '';

  footer.innerHTML = `
    <div style="margin-bottom:6px">
      <div style="font-size:9.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#475569;margin-bottom:6px">BRICK WISE REPORT</div>

      <label id="import-label" style="
        display:flex;align-items:center;gap:8px;
        padding:9px 11px;border-radius:9px;
        cursor:pointer;transition:background 0.15s;
        border:1.5px dashed rgba(255,255,255,0.15);
        color:#94a3b8;font-size:12px;font-weight:600;
        background:rgba(255,255,255,0.04);"
        onmouseover="this.style.background='rgba(255,255,255,0.09)'"
        onmouseout="this.style.background='rgba(255,255,255,0.04)'">
        <span style="font-size:16px">📤</span>
        <span>Brick wise sale</span>
        <input type="file" accept=".xlsx,.xls" style="display:none"
               onchange="handleFileImport(event)">
      </label>

      <div id="import-status" style="
        font-size:11px;padding:5px 4px;min-height:18px;
        color:${hasData ? '#10b981' : '#475569'};
        white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
        ${hasData ? '✅ ' + (fileName || 'Custom file loaded') : ''}
      </div>

    </div>

    <div style="border-top:1px solid rgba(255,255,255,0.07);padding-top:8px;margin-top:2px">
      <div id="record-count" style="font-size:10px;color:#334155">
        ${hasData
          ? `📁 ${rowCount.toLocaleString()} records · ${fileName}`
          : 'Default: 46,443 records · 2026'}
      </div>
    </div>

    <div style="border-top:1px solid rgba(255,255,255,0.07);padding-top:10px;margin-top:8px">
      <div style="font-size:9.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#475569;margin-bottom:6px">Distributor Report</div>

      <label id="dist-import-label" style="
        display:flex;align-items:center;gap:8px;
        padding:9px 11px;border-radius:9px;
        cursor:pointer;transition:background 0.15s;
        border:1.5px dashed rgba(255,255,255,0.15);
        color:#94a3b8;font-size:12px;font-weight:600;
        background:rgba(255,255,255,0.04);"
        onmouseover="this.style.background='rgba(255,255,255,0.09)'"
        onmouseout="this.style.background='rgba(255,255,255,0.04)'">
        <span style="font-size:16px">🚚</span>
        <span>Import Dist. File</span>
        <input type="file" accept=".xlsx,.xls" style="display:none"
               onchange="handleDistImport(event)">
      </label>

      <div id="dist-import-status" style="
        font-size:11px;padding:5px 4px;min-height:18px;
        color:${hasDistData ? '#10b981' : '#475569'};
        white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
        ${hasDistData ? '✅ ' + (distFileName || 'Dist. file loaded') : ''}
      </div>

      ${hasDistData ? `
      <button onclick="clearDistData()" style="
        width:100%;padding:5px;border-radius:7px;border:none;
        background:rgba(239,68,68,0.12);color:#f87171;
        font-size:11px;font-weight:600;cursor:pointer;
        transition:background 0.15s;"
        onmouseover="this.style.background='rgba(239,68,68,0.22)'"
        onmouseout="this.style.background='rgba(239,68,68,0.12)'">
        ✕ Clear Dist. Data
      </button>` : ''}
    </div>`;
}
// ── Progress overlay ──────────────────────────────────────────────────────────
function showProgress(msg) {
  let overlay = document.getElementById('import-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'import-overlay';
    overlay.style.cssText = `
      position:fixed;inset:0;background:rgba(15,23,42,0.75);
      backdrop-filter:blur(6px);z-index:9999;
      display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;`;
    overlay.innerHTML = `
      <div style="width:52px;height:52px;border:4px solid rgba(255,255,255,0.1);
                  border-top-color:#1a56db;border-radius:50%;animation:spin 0.8s linear infinite"></div>
      <div id="import-msg" style="color:#fff;font-size:15px;font-weight:700"></div>
      <div id="import-sub" style="color:#94a3b8;font-size:13px"></div>
      <style>@keyframes spin{to{transform:rotate(360deg)}}</style>`;
    document.body.appendChild(overlay);
  }
  document.getElementById('import-msg').textContent = msg;
}

function updateProgress(msg, sub) {
  const m = document.getElementById('import-msg');
  const s = document.getElementById('import-sub');
  if (m) m.textContent = msg;
  if (s && sub !== undefined) s.textContent = sub;
}

function hideProgress() {
  const el = document.getElementById('import-overlay');
  if (el) el.remove();
}

// ── Save Brick Wise rows to MySQL (chunked) ───────────────────────────────────
async function persistBrickWiseRowsToDb(fileName, rows) {
  const initRes = await fetch('api/save_brickwise.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'init', fileName })
  });
  const initJson = await initRes.json();
  if (!initRes.ok || !initJson.ok || !initJson.uploadId) {
    throw new Error(initJson.error || 'DB init failed');
  }

  const uploadId = initJson.uploadId;
  const chunkSize = 500;
  const totalChunks = Math.ceil(rows.length / chunkSize);

  for (let i = 0; i < totalChunks; i++) {
    const chunk = rows.slice(i * chunkSize, (i + 1) * chunkSize);
    const chunkRes = await fetch('api/save_brickwise.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'chunk', uploadId, rows: chunk })
    });
    const chunkJson = await chunkRes.json();
    if (!chunkRes.ok || !chunkJson.ok) {
      throw new Error(chunkJson.error || ('DB chunk failed at chunk ' + (i + 1)));
    }
    updateProgress('Saving to MySQL…', 'Chunk ' + (i + 1) + ' / ' + totalChunks + ' saved');
  }

  const finRes = await fetch('api/save_brickwise.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'finalize', uploadId })
  });
  const finJson = await finRes.json();
  if (!finRes.ok || !finJson.ok) {
    throw new Error(finJson.error || 'DB finalize failed');
  }
}

// ── Main file handler ─────────────────────────────────────────────────────────
async function handleFileImport(event) {
  const file = event.target.files[0];
  if (!file) return;

  // Reset input so same file can be re-selected
  event.target.value = '';

  showProgress('Reading ' + file.name + '…');

  try {
    // ① Read file bytes
    const buffer = await file.arrayBuffer();
    updateProgress('Parsing Excel…', 'Converting rows to data objects');

    // Give the UI a tick to repaint
    await new Promise(r => setTimeout(r, 30));

    // ② SheetJS parse
    if (typeof XLSX === 'undefined') throw new Error('SheetJS library not loaded. Check your internet connection.');
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    if (rawRows.length === 0) throw new Error('No data rows found in the first sheet.');

    updateProgress('Processing data…', `${rawRows.length.toLocaleString()} rows found`);
    await new Promise(r => setTimeout(r, 30));

    // ③ Run data engine
    updateProgress('Building dashboard…', 'Aggregating sales, hierarchy & customers');
    await new Promise(r => setTimeout(r, 30));
    const { mainData, hierarchy, repCustomers, rowCount } = processAll(rawRows);

    // ④ Persist uploaded Brick Wise rows to MySQL
    updateProgress('Saving to MySQL…', 'Preparing upload');
    await persistBrickWiseRowsToDb(file.name, rawRows);

    // ⑤ Save to sessionStorage
    updateProgress('Saving…', 'Storing browser session results');
    try {
      sessionStorage.setItem('pharmaData',         JSON.stringify(mainData));
      sessionStorage.setItem('pharmaHierarchy',    JSON.stringify(hierarchy));
      sessionStorage.setItem('pharmaRepCustomers', JSON.stringify(repCustomers));
      sessionStorage.setItem('pharmaFileName',     file.name);
      sessionStorage.setItem('pharmaRowCount',     String(rowCount));
    } catch (storageErr) {
      // If sessionStorage quota exceeded, try without repCustomers
      sessionStorage.setItem('pharmaData',         JSON.stringify(mainData));
      sessionStorage.setItem('pharmaHierarchy',    JSON.stringify(hierarchy));
      sessionStorage.setItem('pharmaFileName',     file.name);
      sessionStorage.setItem('pharmaRowCount',     String(rowCount));
      console.warn('[importer] repCustomers too large for sessionStorage, skipped.');
    }

    updateProgress('✅ Done! Reloading…', rowCount.toLocaleString() + ' records processed');
    await new Promise(r => setTimeout(r, 700));

    location.reload();

  } catch (err) {
    hideProgress();
    console.error('[importer]', err);
    const statusEl = document.getElementById('import-status');
    if (statusEl) {
      statusEl.textContent = '❌ ' + err.message;
      statusEl.style.color = '#f87171';
    }
    alert('Import failed: ' + err.message);
  }
}

// ── Clear uploaded data ───────────────────────────────────────────────────────
function clearImportedData() {
  if (!confirm('Clear imported data and restore built-in defaults?')) return;
  ['pharmaData','pharmaHierarchy','pharmaRepCustomers','pharmaFileName','pharmaRowCount']
    .forEach(k => sessionStorage.removeItem(k));
  location.reload();
}

// ── Distributor file handler ──────────────────────────────────────────────────
async function handleDistImport(event) {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';

  showProgress('Reading ' + file.name + '…');

  try {
    const buffer = await file.arrayBuffer();
    updateProgress('Parsing Excel…', 'Converting rows');
    await new Promise(r => setTimeout(r, 30));

    if (typeof XLSX === 'undefined') throw new Error('SheetJS library not loaded.');
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];

    // Some Excel files have a corrupt <dimension ref="A1:C1"> tag that makes
    // SheetJS stop reading after row 1. Override it to scan the full sheet.
    const allKeys = Object.keys(sheet).filter(k => !k.startsWith('!'));
    if (allKeys.length > 0) {
      const cells = allKeys.map(k => XLSX.utils.decode_cell(k));
      const maxR  = Math.max(...cells.map(c => c.r));
      const maxC  = Math.max(...cells.map(c => c.c));
      sheet['!ref'] = XLSX.utils.encode_range({ s:{r:0,c:0}, e:{r:maxR,c:maxC} });
    }

    const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    if (rawRows.length === 0) throw new Error('No data rows found in the first sheet.');

    updateProgress('Processing distributor data…', `${(rawRows.length-1).toLocaleString()} rows found`);
    await new Promise(r => setTimeout(r, 30));

    const { distData, distHierarchy, rowCount } = processDistFile(rawRows);

    updateProgress('Saving…', 'Storing results');
    sessionStorage.setItem('distData',      JSON.stringify(distData));
    sessionStorage.setItem('distHierarchy', JSON.stringify(distHierarchy));
    sessionStorage.setItem('distFileName',  file.name);
    sessionStorage.setItem('distRowCount', String(rowCount));

    updateProgress('✅ Done! Reloading…', rowCount.toLocaleString() + ' records processed');
    await new Promise(r => setTimeout(r, 700));
    location.reload();

  } catch (err) {
    hideProgress();
    console.error('[dist-importer]', err);
    const statusEl = document.getElementById('dist-import-status');
    if (statusEl) { statusEl.textContent = '❌ ' + err.message; statusEl.style.color = '#f87171'; }
    alert('Distributor import failed: ' + err.message);
  }
}

// ── Clear distributor data ────────────────────────────────────────────────────
function clearDistData() {
  if (!confirm('Clear distributor data and restore built-in defaults?')) return;
  ['distData','distHierarchy','distFileName','distRowCount'].forEach(k => sessionStorage.removeItem(k));
  location.reload();
}

// ── Kick off on DOM ready ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', setupImporter);

