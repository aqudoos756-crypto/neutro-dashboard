function getSidebar(activePage) {
  return `
  <aside class="sidebar">
    <div class="sidebar-logo">
      <div class="logo-mark">💊</div>
      <h1>PharmaDash</h1>
      <p>Sales Analytics 2026</p>
    </div>
    <nav class="sidebar-nav">
      <div class="nav-section-label">Overview</div>
      <a href="index.html" class="nav-item ${activePage==='dashboard'?'active':''}">
        <span class="nav-icon">📊</span> Dashboard
      </a>
      <div class="nav-section-label">Analytics</div>
      <a href="hos.html" class="nav-item ${activePage==='hos'?'active':''}">
        <span class="nav-icon">🎯</span> HOS View
      </a>
      <a href="sales.html" class="nav-item ${activePage==='sales'?'active':''}">
        <span class="nav-icon">📈</span> Sales Trends
      </a>
      <a href="products.html" class="nav-item ${activePage==='products'?'active':''}">
        <span class="nav-icon">💊</span> Products & Brands
      </a>
      <a href="regions.html" class="nav-item ${activePage==='regions'?'active':''}">
        <span class="nav-icon">🗺️</span> Regions & Zones
      </a>
      <a href="reps.html" class="nav-item ${activePage==='reps'?'active':''}">
        <span class="nav-icon">👤</span> Sales Reps
      </a>
      <div class="nav-section-label">Distribution</div>
      <a href="distributor.html" class="nav-item ${activePage==='distributor'?'active':''}">
        <span class="nav-icon">🚚</span> Distributor Report
      </a>
    </nav>
    <div class="sidebar-footer">
      Data: 46,443 records · 2026
    </div>
  </aside>`;
}
