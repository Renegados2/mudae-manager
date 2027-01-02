/** Columna de colecciones: solo en las páginas que la rellenan (collectionRail). El hueco va en el HTML para que nada salte al cargar. */
export const railHtml = `<nav class="collection-rail" aria-label="{{collections}}"></nav>`;

/**
 * Botón que abre el menú lateral en pantallas estrechas (layout.css lo oculta en las anchas). Es un popover del navegador:
 * se abre y se cierra sin JavaScript, así que también vale en las guías.
 */
export const menuButtonHtml = `<button type="button" class="menu-btn" popovertarget="side-menu" aria-label="{{openMenu}}">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"></path></svg>
</button>`;

/** Barra superior de las páginas sin cabecera (portada y guías). Solo se ve en pantallas estrechas. */
export const topbarHtml = `<div class="topbar">
    ${menuButtonHtml}
    <a class="brand-name" href="/">Mudae Manager</a>
</div>`;

/** Barra lateral de todas las páginas. Se inserta al compilar (vite.config.ts): así está en el HTML desde el principio. */
export const sidebarHtml = `<aside class="sidebar">
    <div class="sidebar-brand">
        <img class="brand-icon" src="/assets/logo.svg" alt="" width="40" height="40">
        <div class="brand-text">
            <p class="brand-name">Mudae Manager</p>
            <p class="brand-sub">{{collection}}</p>
        </div>
    </div>
    <nav class="sidebar-nav" aria-label="{{primaryNav}}">
        <p class="nav-section">{{navigation}}</p>
        <a class="nav-item" href="/">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="3" y="14" width="7" height="7" rx="1"></rect><rect x="14" y="14" width="7" height="7" rx="1"></rect></svg>
            <span>{{collection}}</span>
        </a>
        <a class="nav-item" href="/import">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            <span>{{import}}</span>
        </a>
        <a class="nav-item" href="/custom-character">
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="7" r="4"></circle><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2"></path><path d="M19 8v6M16 11h6"></path></svg>
            <span>{{customNav}}</span>
        </a>
    </nav>
    <div class="sidebar-footer">
        <a class="sidebar-guide" href="/guides/export-mudae-list">{{guideExportLink}}</a>
        <a class="sidebar-guide" href="/guides/sort-mudae-harem">{{guideSortLink}}</a>
        <p class="sidebar-hint">{{storage}}</p>
        <p class="sidebar-hint">{{disclaimer}}</p>
        <p class="sidebar-hint">{{rights}}</p>
    </div>
</aside>`;
