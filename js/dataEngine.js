// Utility helpers
function _groupBy(arr, keyFn) {
  const map = new Map();
  for (const item of arr) {
    const k = keyFn(item);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(item);
  }
  return map;
}

function _sum(arr, field) {
  return arr.reduce((s, r) => s + (parseFloat(r[field]) || 0), 0);
}

function _r2(v) { return Math.round(v * 100) / 100; }

function _uniq(arr, field) {
  return new Set(arr.map(r => r[field]).filter(Boolean)).size;
}

function _monthFromDateLike(rawDate) {
  if (rawDate === null || rawDate === undefined) return '';

  if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
    return rawDate.getFullYear() + '-' + String(rawDate.getMonth() + 1).padStart(2, '0');
  }

  if (typeof rawDate === 'number' && rawDate > 0) {
    const d = new Date((rawDate - 25569) * 86400 * 1000);
    if (!isNaN(d.getTime())) {
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    }
  }

  const s = String(rawDate).trim();
  if (!s) return '';

  if (/^\d{4}-\d{2}/.test(s)) return s.substring(0, 7);

  // dd/mm/yyyy or d/m/yyyy
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const day = parseInt(m[1], 10);
    const mon = parseInt(m[2], 10);
    const yr = parseInt(m[3], 10);
    if (day >= 1 && day <= 31 && mon >= 1 && mon <= 12 && yr >= 1900) {
      return yr + '-' + String(mon).padStart(2, '0');
    }
  }

  // dd-mm-yyyy or d-m-yyyy
  m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (m) {
    const day = parseInt(m[1], 10);
    const mon = parseInt(m[2], 10);
    const yr = parseInt(m[3], 10);
    if (day >= 1 && day <= 31 && mon >= 1 && mon <= 12 && yr >= 1900) {
      return yr + '-' + String(mon).padStart(2, '0');
    }
  }

  // Excel serial date stored as string
  if (/^\d+(\.\d+)?$/.test(s)) {
    const n = parseFloat(s);
    if (n > 0) {
      const d = new Date((n - 25569) * 86400 * 1000);
      if (!isNaN(d.getTime())) {
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      }
    }
  }

  // Fallback for parseable date strings like dd/mm/yyyy or mm/dd/yyyy
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  return '';
}

// Clean & normalise raw rows from SheetJS
function cleanRows(rows) {
  return rows.map(r => {
    // Handle both "TranscationDate" (typo in source) and "TransactionDate"
    const rawDate = r.TranscationDate || r.TransactionDate || r.Date || '';
    const month = _monthFromDateLike(rawDate);

    return {
      ZoneName:          (r.ZoneName         || '').toString().trim(),
      RegionName:        (r.RegionName       || '').toString().trim(),
      DistributorName:   (r.DistributorName  || '').toString().trim(),
      RepName:           (r.RepName          || '').toString().trim(),
      ChemistName:       (r.ChemistName      || '').toString().trim() || 'Unknown',
      ChemistType:       (r.ChemistType      || '').toString().trim() || 'Unknown',
      TeamId:            (r.TeamId           || '').toString().trim(),
      TeamName:          (r.TeamName         || '').toString().trim(),
      BrickReferenceName:(r.BrickReferenceName || '').toString().trim(),
      InvoiceNumber:     (r.InvoiceNumber    || '').toString(),
      ProductName:       (r.ProductName      || '').toString().trim(),
      BrandName:         (r.BrandName        || '').toString().trim(),
      ASMName:           (r.ASMName          || '').toString().trim(),
      ASMTCode:          (r.ASMTCode         || '').toString().trim(),
      HOSName:           (r.HOSName          || '').toString().trim(),
      HOSTCode:          (r.HOSTCode         || '').toString().trim(),
      SaleValue:         parseFloat(r.SaleValue) || 0,
      SaleUnits:         parseFloat(r.SaleUnits) || 0,
      SaleType:          (r.SaleType         || '').toString().trim(),
      Month: month,
    };
  });
}

// Build PHARMA_DATA structure
function buildMainData(rows) {
  const totalSaleValue      = _r2(_sum(rows, 'SaleValue'));
  const totalUnits          = _r2(_sum(rows, 'SaleUnits'));
  const totalTransactions   = rows.length;
  const totalProducts       = _uniq(rows, 'ProductName');
  const totalRegions        = _uniq(rows, 'RegionName');
  const totalReps           = _uniq(rows, 'RepName');
  const totalBrands         = _uniq(rows, 'BrandName');
  const totalDistributors   = _uniq(rows, 'DistributorName');

  // Monthly
  const monthMap = _groupBy(rows.filter(r => r.Month), r => r.Month);
  const months   = [...monthMap.keys()].sort();
  const monthly  = months.map(m => {
    const g = monthMap.get(m);
    return { Month: m, SaleValue: _r2(_sum(g,'SaleValue')), Units: _r2(_sum(g,'SaleUnits')), Transactions: g.length };
  });

  // Zones
  const zones = [..._groupBy(rows.filter(r=>r.ZoneName), r=>r.ZoneName).entries()]
    .map(([k,v]) => ({ ZoneName: k, SaleValue: _r2(_sum(v,'SaleValue')) }))
    .sort((a,b) => b.SaleValue - a.SaleValue);

  // Brands top 10
  const brands = [..._groupBy(rows.filter(r=>r.BrandName), r=>r.BrandName).entries()]
    .map(([k,v]) => ({ BrandName: k, SaleValue: _r2(_sum(v,'SaleValue')), Units: _r2(_sum(v,'SaleUnits')) }))
    .sort((a,b) => b.SaleValue - a.SaleValue).slice(0, 10);

  // Products top 15
  const products = [..._groupBy(rows.filter(r=>r.ProductName), r=>r.ProductName).entries()]
    .map(([k,v]) => ({ ProductName: k, SaleValue: _r2(_sum(v,'SaleValue')), Units: _r2(_sum(v,'SaleUnits')) }))
    .sort((a,b) => b.SaleValue - a.SaleValue).slice(0, 15);

  // Regions top 12
  const regions = [..._groupBy(rows.filter(r=>r.RegionName), r=>r.RegionName).entries()]
    .map(([k,v]) => ({ RegionName: k, SaleValue: _r2(_sum(v,'SaleValue')), Transactions: v.length }))
    .sort((a,b) => b.SaleValue - a.SaleValue).slice(0, 12);

  // Reps top 15
  const reps = [..._groupBy(rows.filter(r=>r.RepName), r=>r.RepName).entries()]
    .map(([k,v]) => ({ RepName: k, SaleValue: _r2(_sum(v,'SaleValue')), Transactions: v.length }))
    .sort((a,b) => b.SaleValue - a.SaleValue).slice(0, 15);

  // ASMs top 10
  const asms = [..._groupBy(rows.filter(r=>r.ASMName), r=>r.ASMName).entries()]
    .map(([k,v]) => ({ ASMName: k, SaleValue: _r2(_sum(v,'SaleValue')) }))
    .sort((a,b) => b.SaleValue - a.SaleValue).slice(0, 10);

  // Sale types
  const saleTypes = [..._groupBy(rows.filter(r=>r.SaleType), r=>r.SaleType).entries()]
    .map(([k,v]) => ({ SaleType: k, SaleValue: _r2(_sum(v,'SaleValue')), Count: v.length }));

  // Monthly top-3 brands
  const top3Brands = brands.slice(0, 3).map(b => b.BrandName);
  const monthlyTopBrands = {};
  top3Brands.forEach(brand => {
    monthlyTopBrands[brand] = {};
    months.forEach(m => {
      const g = (monthMap.get(m)||[]).filter(r => r.BrandName === brand);
      monthlyTopBrands[brand][m] = _r2(_sum(g, 'SaleValue'));
    });
  });

  return {
    summary: { totalSaleValue, totalUnits, totalTransactions, totalProducts,
               totalRegions, totalReps, totalBrands, totalDistributors },
    monthly, zones, brands, products, regions, reps, asms, saleTypes, monthlyTopBrands,
  };
}

// Build HOS_HIERARCHY structure
function buildHierarchy(rows) {
  const hierarchy = {};
  const hosMap = _groupBy(rows.filter(r => r.HOSName), r => r.HOSName);

  hosMap.forEach((hosRows, hosName) => {
    const asmMap = _groupBy(hosRows.filter(r => r.ASMName), r => r.ASMName);
    const asms = [];

    asmMap.forEach((asmRows, asmName) => {
      const repMap = _groupBy(asmRows.filter(r => r.RepName), r => r.RepName);
      const repList = [];

      repMap.forEach((repRows, repName) => {
        repList.push({
          name:      repName,
          saleValue: _r2(_sum(repRows, 'SaleValue')),
          units:     _r2(_sum(repRows, 'SaleUnits')),
          txns:      repRows.length,
          brands:    _uniq(repRows, 'BrandName'),
          customers: _uniq(repRows, 'ChemistName'),
        });
      });
      repList.sort((a, b) => b.saleValue - a.saleValue);

      asms.push({
        name:      asmName,
        asmCode:   (asmRows[0]?.ASMTCode || ''),
        saleValue: _r2(_sum(asmRows, 'SaleValue')),
        units:     _r2(_sum(asmRows, 'SaleUnits')),
        txns:      asmRows.length,
        reps:      repList,
      });
    });
    asms.sort((a, b) => b.saleValue - a.saleValue);

    // Monthly breakdown for this HOS
    const monthlyMap = _groupBy(hosRows.filter(r => r.Month), r => r.Month);
    const monthly = {};
    monthlyMap.forEach((g, m) => { monthly[m] = _r2(_sum(g, 'SaleValue')); });

    hierarchy[hosName] = {
      name:      hosName,
      hosCode:   (hosRows[0]?.HOSTCode || ''),
      teamId:    [...new Set(hosRows.map(x => (x.TeamId || '').toString().trim()).filter(Boolean))][0] || '',
      teamName:  [...new Set(hosRows.map(x => (x.TeamName || '').toString().trim()).filter(Boolean))][0] || '',
      saleValue: _r2(_sum(hosRows, 'SaleValue')),
      units:     _r2(_sum(hosRows, 'SaleUnits')),
      txns:      hosRows.length,
      brands:    _uniq(hosRows, 'BrandName'),
      customers: _uniq(hosRows, 'ChemistName'),
      monthly,
      asms,
    };
  });

  return hierarchy;
}

// Build REP_CUSTOMERS structure
function buildRepCustomers(rows) {
  const result = {};
  const repMap = _groupBy(rows.filter(r => r.RepName), r => r.RepName);

  repMap.forEach((repRows, repName) => {
    const custMap = _groupBy(repRows.filter(r => r.ChemistName), r => r.ChemistName);
    const customers = [];

    custMap.forEach((custRows, custName) => {
      const sv = _r2(_sum(custRows, 'SaleValue'));

      const prodMap = _groupBy(custRows.filter(r => r.ProductName), r => r.ProductName);
      const products = [];
      prodMap.forEach((pRows, pName) => {
        const pv = _r2(_sum(pRows, 'SaleValue'));
        products.push({ n: pName, v: pv, u: _r2(_sum(pRows,'SaleUnits')), b: pRows[0]?.BrandName || '' });
      });
      products.sort((a, b) => b.v - a.v);

      customers.push({
        n:  custName,
        t:  (custRows[0]?.ChemistType || '').substring(0, 20),
        bk: (custRows[0]?.BrickReferenceName || '').substring(0, 30),
        v:  sv,
        u:  _r2(_sum(custRows, 'SaleUnits')),
        tx: custRows.length,
        p:  products,
      });
    });

    customers.sort((a, b) => b.v - a.v);
    result[repName] = customers; // all customers per rep
  });

  return result;
}

// Master entry point
function processAll(rawRows) {
  const rows = cleanRows(rawRows);
  return {
    mainData:     buildMainData(rows),
    hierarchy:    buildHierarchy(rows),
    repCustomers: buildRepCustomers(rows),
    rowCount:     rows.length,
  };
}
