// distEngine.js — processes raw rows from a Distributor Sale Report Excel
// Columns: DistributorName, Team, Code, SKUID, SKUName, TradePrice,
//          SaleQuantity, ReturnQuantity, InstitutionUnits, InstitutionSaleValue,
//          ReturnUnitsInstitution, ReturnUnitsValueInstitution, NetUnits,
//          BonusQuantity, ReturnBonusValue, BonusValue, Discount,
//          GrossValue, ReturnUnitsValue, NetValue, TextDataNetValue

function _distGroupBy(arr, keyFn) {
  const map = new Map();
  for (const item of arr) {
    const k = keyFn(item);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(item);
  }
  return map;
}

function _distSum(arr, field) {
  return arr.reduce((s, r) => s + (parseFloat(r[field]) || 0), 0);
}

function _distR2(v) { return Math.round(v * 100) / 100; }

function cleanDistRows(rows) {
  // rows are objects like { "Distributor Name": "...", "Team": "...", ... }
  // Try to find the right key for each column (case-insensitive, trimmed)
  function findKey(obj, candidates) {
    const keys = Object.keys(obj);
    for (const c of candidates) {
      const found = keys.find(k => k.trim().toLowerCase() === c.toLowerCase());
      if (found !== undefined) return found;
    }
    // fallback: partial match
    for (const c of candidates) {
      const found = keys.find(k => k.trim().toLowerCase().includes(c.toLowerCase()));
      if (found !== undefined) return found;
    }
    return null;
  }

  // Detect column keys from the first row
  const sample = rows[0] || {};
  const K = {
    dist:    findKey(sample, ['Distributor Name', 'Distributor', 'DistributorName']),
    team:    findKey(sample, ['Team']),
    code:    findKey(sample, ['Code']),
    skuId:   findKey(sample, ['SKU ID', 'SKUID', 'SKU_ID']),
    skuName: findKey(sample, ['SKU Name', 'SKUName', 'Product Name', 'ProductName']),
    trade:   findKey(sample, ['TradePrice', 'Trade Price']),
    saleQty: findKey(sample, ['Sale Quantity', 'SaleQuantity', 'Sale Qty']),
    retQty:  findKey(sample, ['Return Quantity', 'ReturnQuantity', 'Return Qty']),
    netUnits:findKey(sample, ['Net Units', 'NetUnits']),
    bonusQty:findKey(sample, ['Bonus Quantity', 'BonusQuantity']),
    bonusVal:findKey(sample, ['Bonus Value', 'BonusValue']),
    discount:findKey(sample, ['Discount']),
    gross:   findKey(sample, ['Gross Value', 'GrossValue']),
    retVal:  findKey(sample, ['Return Units Value', 'ReturnUnitsValue']),
    netVal:  findKey(sample, ['Net Value', 'NetValue']),
  };

  const g = (row, key) => key ? row[key] : '';
  const n = (v) => { const f = parseFloat(v); return isNaN(f) ? 0 : f; };

  return rows.map(r => ({
    DistName:   (g(r, K.dist)    || '').toString().trim() || 'Unknown',
    Team:       (g(r, K.team)    || '').toString().trim() || 'Unknown',
    Code:       (g(r, K.code)    || '').toString().trim(),
    SKUId:      (g(r, K.skuId)   || '').toString().trim(),
    SKUName:    (g(r, K.skuName) || '').toString().trim() || 'Unknown',
    TradePrice:  n(g(r, K.trade)),
    SaleQty:     n(g(r, K.saleQty)),
    ReturnQty:   n(g(r, K.retQty)),
    NetUnits:    n(g(r, K.netUnits)),
    BonusQty:    n(g(r, K.bonusQty)),
    BonusValue:  n(g(r, K.bonusVal)),
    Discount:    n(g(r, K.discount)),
    GrossValue:  n(g(r, K.gross)),
    ReturnVal:   n(g(r, K.retVal)),
    NetValue:    n(g(r, K.netVal)),
  }));
}

function buildDistData(rows) {
  const totalNetValue    = _distR2(_distSum(rows, 'NetValue'));
  const totalGrossValue  = _distR2(_distSum(rows, 'GrossValue'));
  const totalNetUnits    = _distR2(_distSum(rows, 'NetUnits'));
  const totalSaleQty     = _distR2(_distSum(rows, 'SaleQty'));
  const totalReturnQty   = _distR2(_distSum(rows, 'ReturnQty'));
  const totalDiscount    = _distR2(_distSum(rows, 'Discount'));
  const totalBonusValue  = _distR2(_distSum(rows, 'BonusValue'));
  const totalDistributors= new Set(rows.map(r=>r.DistName).filter(Boolean)).size;
  const totalSKUs        = new Set(rows.map(r=>r.SKUName).filter(Boolean)).size;
  const totalTeams       = new Set(rows.map(r=>r.Team).filter(v=>v&&v!=='Unknown')).size;

  // By Distributor
  const distMap = _distGroupBy(rows.filter(r=>r.DistName&&r.DistName!=='Unknown'), r=>r.DistName);
  const distributors = [...distMap.entries()]
    .map(([k,v]) => ({
      DistName: k,
      NetValue:  _distR2(_distSum(v,'NetValue')),
      NetUnits:  _distR2(_distSum(v,'NetUnits')),
      SaleQty:   _distR2(_distSum(v,'SaleQty')),
      ReturnQty: _distR2(_distSum(v,'ReturnQty')),
      SKUCount:  new Set(v.map(r=>r.SKUName).filter(Boolean)).size,
    }))
    .sort((a,b)=>b.NetValue-a.NetValue).slice(0,15);

  // By SKU
  const skuMap = _distGroupBy(rows.filter(r=>r.SKUName&&r.SKUName!=='Unknown'), r=>r.SKUName);
  const skus = [...skuMap.entries()]
    .map(([k,v]) => ({
      SKUName:    k,
      NetValue:   _distR2(_distSum(v,'NetValue')),
      NetUnits:   _distR2(_distSum(v,'NetUnits')),
      SaleQty:    _distR2(_distSum(v,'SaleQty')),
      ReturnQty:  _distR2(_distSum(v,'ReturnQty')),
      GrossValue: _distR2(_distSum(v,'GrossValue')),
      Discount:   _distR2(_distSum(v,'Discount')),
    }))
    .sort((a,b)=>b.NetValue-a.NetValue).slice(0,15);

  // By Team
  const teamMap = _distGroupBy(rows.filter(r=>r.Team&&r.Team!=='Unknown'), r=>r.Team);
  const teams = [...teamMap.entries()]
    .map(([k,v]) => ({
      TeamName:   k,
      NetValue:   _distR2(_distSum(v,'NetValue')),
      NetUnits:   _distR2(_distSum(v,'NetUnits')),
      SaleQty:    _distR2(_distSum(v,'SaleQty')),
      ReturnQty:  _distR2(_distSum(v,'ReturnQty')),
      GrossValue: _distR2(_distSum(v,'GrossValue')),
      Discount:   _distR2(_distSum(v,'Discount')),
    }))
    .sort((a,b)=>b.NetValue-a.NetValue);

  return { summary:{ totalNetValue,totalGrossValue,totalNetUnits,totalSaleQty,
    totalReturnQty,totalDiscount,totalBonusValue,totalDistributors,totalSKUs,totalTeams },
    distributors, skus, teams };
}

// ── Build DIST_HIERARCHY from raw rows ────────────────────────────────────────
function buildDistHierarchy(rows) {
  const result = {};
  const teamMap = _distGroupBy(rows.filter(r=>r.Team&&r.Team!=='Unknown'), r=>r.Team);
  teamMap.forEach((teamRows, team) => {
    result[team] = {};
    const distMap = _distGroupBy(teamRows.filter(r=>r.DistName&&r.DistName!=='Unknown'), r=>r.DistName);
    distMap.forEach((distRows, dist) => {
      const skuMap = _distGroupBy(distRows.filter(r=>r.SKUName&&r.SKUName!=='Unknown'), r=>r.SKUName);
      const skus = [];
      skuMap.forEach((sr, sku) => {
        const v = _distR2(_distSum(sr,'NetValue'));
        const u = _distR2(_distSum(sr,'NetUnits'));
        if (v===0 && u===0) return;
        skus.push({n:sku, v, u, sq:_distR2(_distSum(sr,'SaleQty')),
          rq:_distR2(_distSum(sr,'ReturnQty')), gv:_distR2(_distSum(sr,'GrossValue')),
          d:_distR2(_distSum(sr,'Discount'))});
      });
      skus.sort((a,b)=>b.v-a.v);
      result[team][dist] = {
        tv:_distR2(_distSum(distRows,'NetValue')), tu:_distR2(_distSum(distRows,'NetUnits')),
        sq:_distR2(_distSum(distRows,'SaleQty')),  rq:_distR2(_distSum(distRows,'ReturnQty')),
        sc:skus.length, skus
      };
    });
  });
  return result;
}

function processDistFile(rawRows) {
  const rows    = cleanDistRows(rawRows);
  const distData     = buildDistData(rows);
  const distHierarchy = buildDistHierarchy(rows);
  return { distData, distHierarchy, rowCount: rows.length };
}
