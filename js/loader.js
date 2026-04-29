// loader.js — runs after static data files, before inline page scripts.
// Priority:
// 1) Latest completed Brick Wise upload from MySQL
// 2) sessionStorage data
// 3) Bundled default JS data files
(function () {
  function loadSession(key, globalName) {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) window[globalName] = JSON.parse(raw);
      return !!raw;
    } catch (e) {
      console.warn('[loader] Could not parse', key, e);
      return false;
    }
  }

  function loadFromDatabaseSync() {
    try {
      if (typeof processAll !== 'function') return false;

      const xhr = new XMLHttpRequest();
      xhr.open('GET', 'api/get_brickwise_data.php', false); // blocking by design (early boot)
      xhr.send(null);
      if (xhr.status < 200 || xhr.status >= 300 || !xhr.responseText) return false;

      const payload = JSON.parse(xhr.responseText);
      if (!payload || !payload.ok || !Array.isArray(payload.rows) || payload.rows.length === 0) return false;

      const processed = processAll(payload.rows);
      window.PHARMA_DATA = processed.mainData;
      window.HOS_HIERARCHY = processed.hierarchy;
      window.REP_CUSTOMERS = processed.repCustomers;

      // Optional: mirror DB-backed data in session for faster soft reloads
      try {
        sessionStorage.setItem('pharmaData', JSON.stringify(processed.mainData));
        sessionStorage.setItem('pharmaHierarchy', JSON.stringify(processed.hierarchy));
        sessionStorage.setItem('pharmaRepCustomers', JSON.stringify(processed.repCustomers));
        if (payload.upload && payload.upload.file_name) {
          sessionStorage.setItem('pharmaFileName', payload.upload.file_name);
        }
        if (payload.upload && payload.upload.total_rows != null) {
          sessionStorage.setItem('pharmaRowCount', String(payload.upload.total_rows));
        }
      } catch (storageErr) {
        console.warn('[loader] Could not mirror DB data to sessionStorage', storageErr);
      }

      return true;
    } catch (e) {
      console.warn('[loader] DB bootstrap failed', e);
      return false;
    }
  }

  const dbLoaded = loadFromDatabaseSync();
  if (!dbLoaded) {
    loadSession('pharmaData', 'PHARMA_DATA');
    loadSession('pharmaHierarchy', 'HOS_HIERARCHY');
    loadSession('pharmaRepCustomers', 'REP_CUSTOMERS');
  }

  // Distributor side remains as-is (session override + bundled defaults)
  loadSession('distData', 'DIST_DATA');
  loadSession('distHierarchy', 'DIST_HIERARCHY');
})();
