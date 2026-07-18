(function () {
  const PRODUCTS = window.PRODUCTS || [];
  const META = window.META || { categorias: [], marcas: [] };
  const PAGE_SIZE = 60;

  const state = {
    query: '',
    categoria: null,
    marcas: new Set(),
    sort: 'relevancia',
    page: 1,
  };

  const els = {
    search: document.getElementById('search'),
    catFilter: document.getElementById('cat-filter'),
    catList: document.getElementById('cat-list'),
    brandChips: document.getElementById('brand-chips'),
    grid: document.getElementById('grid'),
    resultsCount: document.getElementById('results-count'),
    activeFilters: document.getElementById('active-filters'),
    sortSelect: document.getElementById('sort-select'),
    pagination: document.getElementById('pagination'),
    sidebarToggle: document.getElementById('sidebar-toggle'),
    sidebar: document.getElementById('sidebar'),
    clearCat: document.getElementById('clear-cat'),
  };

  function renderCategoryList(filterText) {
    const ft = (filterText || '').toLowerCase();
    const cats = META.categorias.filter(c => c.nombre.toLowerCase().includes(ft));
    els.catList.innerHTML = cats.map(c => `
      <li data-cat="${escapeAttr(c.nombre)}" class="${state.categoria === c.nombre ? 'active' : ''}">
        <span>${escapeHtml(c.nombre)}</span>
        <span class="n">${c.cantidad}</span>
      </li>`).join('');
  }

  function renderBrandChips() {
    els.brandChips.innerHTML = META.marcas.map(b => `
      <span class="chip ${state.marcas.has(b.nombre) ? 'active' : ''}" data-brand="${escapeAttr(b.nombre)}">
        ${escapeHtml(b.nombre)} <span style="opacity:.6">${b.cantidad}</span>
      </span>`).join('');
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }
  function escapeAttr(s) { return escapeHtml(s); }

  function fmtPrice(p) {
    if (p === null || p === undefined) return 'Consultar';
    return 'S/ ' + p.toFixed(2);
  }

  function getFiltered() {
    let list = PRODUCTS;
    if (state.categoria) list = list.filter(p => p.categoria === state.categoria);
    if (state.marcas.size) list = list.filter(p => state.marcas.has(p.marca));
    if (state.query.trim()) {
      const q = state.query.trim().toLowerCase();
      const terms = q.split(/\s+/).filter(Boolean);
      list = list.filter(p => {
        const hay = (p.codigo + ' ' + p.descripcion + ' ' + p.marca + ' ' + p.categoria).toLowerCase();
        return terms.every(t => hay.includes(t));
      });
    }
    list = list.slice();
    if (state.sort === 'precio_asc') list.sort((a, b) => (a.precio ?? 1e12) - (b.precio ?? 1e12));
    else if (state.sort === 'precio_desc') list.sort((a, b) => (b.precio ?? -1) - (a.precio ?? -1));
    else if (state.sort === 'nombre') list.sort((a, b) => a.descripcion.localeCompare(b.descripcion, 'es'));
    return list;
  }

  function renderActiveFilters() {
    const tags = [];
    if (state.categoria) tags.push({ label: state.categoria, type: 'cat' });
    state.marcas.forEach(m => tags.push({ label: m, type: 'marca' }));
    if (state.query.trim()) tags.push({ label: '"' + state.query.trim() + '"', type: 'query' });
    els.activeFilters.innerHTML = tags.map(t => `
      <span class="filter-tag" data-type="${t.type}" data-label="${escapeAttr(t.label)}">
        ${escapeHtml(t.label)} <button aria-label="Quitar filtro">&times;</button>
      </span>`).join('');
  }

  function renderGrid() {
    const filtered = getFiltered();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    state.page = Math.min(state.page, totalPages);
    const start = (state.page - 1) * PAGE_SIZE;
    const pageItems = filtered.slice(start, start + PAGE_SIZE);

    els.resultsCount.innerHTML = `<b>${total.toLocaleString('es-PE')}</b> producto${total === 1 ? '' : 's'} encontrado${total === 1 ? '' : 's'}`;
    renderActiveFilters();

    if (!pageItems.length) {
      els.grid.innerHTML = '';
      els.pagination.innerHTML = '';
      els.grid.insertAdjacentHTML('afterend', '');
      document.getElementById('empty-state')?.remove();
      const empty = document.createElement('div');
      empty.id = 'empty-state';
      empty.className = 'empty-state';
      empty.innerHTML = `<div class="big">Sin resultados</div>Prueba con otra búsqueda o quita algún filtro.`;
      els.grid.after(empty);
      return;
    }
    document.getElementById('empty-state')?.remove();

    els.grid.innerHTML = pageItems.map(p => `
      <div class="card">
        <div class="thumb">
          ${p.imagen ? `<img loading="lazy" src="images/${p.imagen}" alt="${escapeAttr(p.descripcion)}">` : `<span class="noimg">Sin foto</span>`}
        </div>
        <div class="body">
          <div class="code">#${escapeHtml(p.codigo)}</div>
          <div class="desc" title="${escapeAttr(p.descripcion)}">${escapeHtml(p.descripcion)}</div>
          <div class="foot">
            <span class="brand-badge">${escapeHtml(p.marca || '—')}</span>
            <span class="price">${fmtPrice(p.precio)}</span>
          </div>
        </div>
      </div>`).join('');

    renderPagination(totalPages);
  }

  function renderPagination(totalPages) {
    if (totalPages <= 1) { els.pagination.innerHTML = ''; return; }
    const cur = state.page;
    let pages = [];
    const add = (n) => pages.push(n);
    add(1);
    for (let i = cur - 2; i <= cur + 2; i++) if (i > 1 && i < totalPages) add(i);
    add(totalPages);
    pages = [...new Set(pages)].sort((a, b) => a - b);

    let html = `<button data-page="${cur - 1}" ${cur === 1 ? 'disabled' : ''}>&larr; Anterior</button>`;
    let prev = 0;
    for (const p of pages) {
      if (p - prev > 1) html += `<span style="color:var(--text-faint);padding:0 4px;">&hellip;</span>`;
      html += `<button data-page="${p}" class="${p === cur ? 'active' : ''}">${p}</button>`;
      prev = p;
    }
    html += `<button data-page="${cur + 1}" ${cur === totalPages ? 'disabled' : ''}>Siguiente &rarr;</button>`;
    els.pagination.innerHTML = html;
  }

  function fullRender() {
    renderCategoryList(els.catFilter.value);
    renderBrandChips();
    renderGrid();
  }

  // events
  let searchTimer;
  els.search.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.query = e.target.value;
      state.page = 1;
      fullRender();
    }, 150);
  });

  els.catFilter.addEventListener('input', (e) => renderCategoryList(e.target.value));

  els.catList.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-cat]');
    if (!li) return;
    const cat = li.getAttribute('data-cat');
    state.categoria = state.categoria === cat ? null : cat;
    state.page = 1;
    fullRender();
  });

  els.clearCat.addEventListener('click', () => {
    state.categoria = null;
    state.marcas.clear();
    state.query = '';
    els.search.value = '';
    state.page = 1;
    fullRender();
  });

  els.brandChips.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip[data-brand]');
    if (!chip) return;
    const b = chip.getAttribute('data-brand');
    if (state.marcas.has(b)) state.marcas.delete(b); else state.marcas.add(b);
    state.page = 1;
    fullRender();
  });

  els.activeFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const tag = btn.closest('.filter-tag');
    const type = tag.getAttribute('data-type');
    const label = tag.getAttribute('data-label');
    if (type === 'cat') state.categoria = null;
    else if (type === 'marca') state.marcas.delete(label);
    else if (type === 'query') { state.query = ''; els.search.value = ''; }
    state.page = 1;
    fullRender();
  });

  els.sortSelect.addEventListener('change', (e) => {
    state.sort = e.target.value;
    state.page = 1;
    renderGrid();
  });

  els.pagination.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-page]');
    if (!btn || btn.disabled) return;
    state.page = parseInt(btn.getAttribute('data-page'), 10);
    renderGrid();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  els.sidebarToggle?.addEventListener('click', () => {
    els.sidebar.classList.toggle('open');
  });

  fullRender();
})();
