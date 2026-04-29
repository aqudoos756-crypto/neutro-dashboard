// ── Utility Functions ──

function fmtPKR(val) {
  return 'PKR ' + Math.round(val).toLocaleString('en-PK');
}

function fmtNum(val) {
  return Math.round(val).toLocaleString('en-PK');
}

function fmtShort(val) {
  return 'PKR ' + Math.round(val).toLocaleString('en-PK');
}

const ZONE_COLORS = ['#1a56db','#10b981','#f59e0b','#ef4444','#8b5cf6','#0ea5e9','#ec4899'];
const BRAND_COLORS = ['#1a56db','#10b981','#f59e0b','#8b5cf6','#0ea5e9','#ef4444','#ec4899','#14b8a6','#f97316','#64748b'];
const MONTH_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// ── Active nav link ──
document.addEventListener('DOMContentLoaded', () => {
  const page = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-item').forEach(link => {
    const href = link.getAttribute('href');
    if (href === page || (page === 'index.html' && href === 'index.html') || (page === '' && href === 'index.html')) {
      link.classList.add('active');
    }
  });
});

// ── Chart defaults ──
if (typeof Chart !== 'undefined') {
  Chart.defaults.font.family = "'Inter', -apple-system, sans-serif";
  Chart.defaults.font.size = 12;
  Chart.defaults.color = '#64748b';
  Chart.defaults.plugins.legend.display = false;
  Chart.defaults.plugins.tooltip.backgroundColor = '#0f172a';
  Chart.defaults.plugins.tooltip.titleColor = '#e2e8f0';
  Chart.defaults.plugins.tooltip.bodyColor = '#cbd5e1';
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 8;
  Chart.defaults.plugins.tooltip.displayColors = true;
}
