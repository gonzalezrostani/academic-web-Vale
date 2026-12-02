(() => {
  const html = document.documentElement;
  html.classList.add('js');

  const params = new URLSearchParams(location.search);
  const schemes = ['system', 'light', 'dark'];
  const themeKey = 'vgr-site-theme';
  const localFile = location.protocol === 'file:';
  let stored = '';
  try { stored = localStorage.getItem(themeKey) || ''; } catch {}
  const fromLink = localFile ? params.get('theme') : '';
  let preference = schemes.includes(fromLink) ? fromLink : schemes.includes(stored) ? stored : '';
  html.dataset.theme = preference || 'system';

  function start() {
    const theme = document.querySelector('#site-theme');
    if (theme) {
      theme.value = html.dataset.theme;
      theme.addEventListener('change', () => {
        preference = schemes.includes(theme.value) ? theme.value : 'system';
        html.dataset.theme = preference;
        try { localStorage.setItem(themeKey, preference); } catch {}
        if (localFile && params.has('theme')) {
          const here = new URL(location.href);
          here.searchParams.set('theme', preference);
          try { history.replaceState(history.state, '', here); } catch {}
        }
      });
    }

    const nav = document.querySelector('#site-navigation');
    const toggle = document.querySelector('[data-menu-toggle]');
    function setMenu(open) {
      if (!nav || !toggle) return;
      nav.dataset.open = String(open);
      toggle.setAttribute('aria-expanded', String(open));
    }
    if (nav && toggle) {
      setMenu(false);
      toggle.addEventListener('click', () => setMenu(nav.dataset.open !== 'true'));
      nav.addEventListener('click', event => {
        if (event.target.closest('a')) setMenu(false);
      });
      document.addEventListener('click', event => {
        if (!nav.contains(event.target) && !toggle.contains(event.target)) setMenu(false);
      });
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && nav.dataset.open === 'true') {
          setMenu(false);
          toggle.focus();
        }
      });
    }

    const jumpLinks = Array.from(document.querySelectorAll('a.content-choice[href^="#"]'));
    function markCurrentSection() {
      const target = document.getElementById(location.hash.slice(1));
      for (const link of jumpLinks) {
        const section = document.getElementById(link.hash.slice(1));
        if (target && section?.contains(target)) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }
    if (jumpLinks.length) {
      markCurrentSection();
      window.addEventListener('hashchange', markCurrentSection);
    }

    function revealHash(focus) {
      let id;
      try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
      const target = id && document.getElementById(id);
      if (!target) return;
      if (target.closest('[hidden]')) {
        const publications = target.closest('.rp-publications');
        if (publications) {
          publications.querySelector('button[data-rp-topic="all"]')?.click();
        }
        const collection = target.closest('.collection-page');
        if (collection) {
          for (const all of collection.querySelectorAll('button[data-value="all"]')) {
            if (all.getAttribute('aria-pressed') !== 'true') all.click();
          }
        }
      }
      for (let node = target; node; node = node.parentElement) {
        if (node.tagName === 'DETAILS' && !node.querySelector(':scope > summary')?.contains(target)) {
          node.open = true;
        }
      }
      let scrollTarget = target;
      const card = target.closest('article[data-expand-on-link]');
      if (card && (target === card || card.getAttribute('aria-labelledby') === target.id)) {
        const details = card.querySelector('details.vgr-disclosure');
        if (details) details.open = true;
        scrollTarget = card;
      }
      if (focus) {
        const focusTarget = target.closest('.vgr-title-disclosure > summary') || target;
        if (!focusTarget.hasAttribute('tabindex') && !focusTarget.matches('a,button,input,summary,select,textarea')) {
          focusTarget.setAttribute('tabindex', '-1');
        }
        focusTarget.focus({preventScroll:true});
      }
      scrollTarget.scrollIntoView({block:'start'});
    }
    window.addEventListener('hashchange', () => revealHash(true));
    if (location.hash) requestAnimationFrame(() => revealHash(false));

    // Selecting a citation or title can also generate a click on its native summary.
    document.addEventListener('click', event => {
      if (!event.detail || event.target.closest('.vgr-disclosure-mark')) return;
      const summary = event.target.closest('.vgr-title-disclosure > summary');
      if (!summary) return;
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && summary.contains(selection.anchorNode) && summary.contains(selection.focusNode)) {
        event.preventDefault();
      }
    });

    const dialog = document.querySelector('#site-search-dialog');
    const input = document.querySelector('#site-search-input');
    const results = document.querySelector('#site-search-results');
    const status = document.querySelector('#site-search-status');
    let opener;
    let restoreFocus = true;
    let limit = 12;
    let matches = [];
    let more;
    const fold = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const records = (window.VGR_SEARCH_INDEX || []).map(data => ({
      data,
      title: fold(data.title),
      meta: fold([data.page,data.kind,data.meta,data.headingOnly].filter(Boolean).join(' ')),
      body: fold(data.text)
    }));
    function matchScore(record, query, words) {
      const {title, meta, body, data} = record;
      const haystack = ' ' + [title,meta,body].join(' ');
      if (!words.every(w => haystack.includes(' ' + w))) return -1;
      let score = title === query ? 1000 : title.startsWith(query) ? 650 : title.includes(query) ? 490 : 0;
      for (const word of words) {
        if ((' '+title).includes(' '+word)) score += 55;
        else if ((' '+meta).includes(' '+word)) score += 16;
      }
      if (data.kind === 'Grant' && fold(data.meta).startsWith(query)) score += 660;
      if (meta.includes(query)) score += 8;
      if (body.includes(query)) score += 5;
      if (['Paper','Award','Grant','Course','Resource','Essay'].includes(data.kind)) score += 5;
      if (data.isPage && (title === query || title.startsWith(query))) score += 110;
      return score;
    }

    function render() {
      const query = fold(input.value);
      const words = query ? query.split(' ') : [];
      if (query) {
        matches = records.map(record => ({record, score:matchScore(record,query,words)}))
          .filter(hit => hit.score >= 0).sort((a,b) => b.score-a.score).map(hit => hit.record);
      } else {
        const order = ['/publications/','/research/','/award/','/','/news/','/courses/','/resources/','/#contact'];
        matches = records.filter(({data}) => data.isPage)
          .sort((a,b) => order.indexOf(a.data.url) - order.indexOf(b.data.url));
      }
      results.replaceChildren();
      for (const {data,title,meta} of matches.slice(0,limit)) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        const visibleText = data.collapsedText === undefined
          ? ' ' + title + ' ' + meta
          : ' ' + fold([data.page, data.kind, data.collapsedText].join(' '));
        const detailMatch = query && data.detail && !words.every(word => visibleText.includes(' ' + word));
        link.href = detailMatch ? data.detail : data.url;
        const label = document.createElement('span');
        label.className = 'search-hit-title';
        label.textContent = data.title;
        link.append(label);
        if (!data.isPage) {
          const info = document.createElement('small');
          info.className = 'search-hit-meta';
          const context = data.meta ? ' · ' + data.meta : '';
          const detailLabel = data.kind === 'Paper' ? ' · Abstract' : ' · Details';
          info.textContent = data.kind + (detailMatch ? detailLabel : '') + context;
          link.append(info);
        }
        item.append(link);
        results.append(item);
      }
      more.hidden = matches.length <= limit;
      if (!query) status.textContent = 'Browse pages, or enter a search term.';
      else if (!matches.length) status.textContent = 'No results. Try a paper title, author, topic, or award.';
      else status.textContent = 'Showing ' + Math.min(matches.length,limit) + ' of ' + matches.length
        + (matches.length === 1 ? ' result.' : ' results.');
    }

    function openSearch(trigger) {
      if (!dialog || !input || !results || !status) return;
      opener = trigger || document.activeElement;
      restoreFocus = true;
      setMenu(false);
      limit = 12;
      input.value = '';
      render();
      if (!dialog.open) dialog.showModal();
      input.focus();
    }
    if (dialog && input && results && status) {
      more = document.createElement('button');
      more.type = 'button';
      more.className = 'site-search-more';
      more.textContent = 'Show more results';
      more.hidden = true;
      results.after(more);
      more.addEventListener('click', () => {
        const previous = limit;
        limit += 12;
        render();
        results.querySelectorAll('a')[previous]?.focus();
      });
      document.querySelectorAll('[data-search-open]').forEach(button => {
        button.addEventListener('click', () => openSearch(button));
      });
      dialog.querySelectorAll('[data-search-close]').forEach(button => {
        button.addEventListener('click', () => dialog.close());
      });
      dialog.addEventListener('click', event => {
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
      });
      dialog.addEventListener('close', () => {
        if (restoreFocus && opener?.isConnected) opener.focus();
      });
      input.addEventListener('input', () => { limit=12; render(); });
      dialog.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          dialog.close();
          return;
        }
        if (event.key === 'Enter' && event.target === input) {
          event.preventDefault();
          results.querySelector('a')?.click();
          return;
        }
        if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
        const links = Array.from(results.querySelectorAll('a'));
        if (!links.length || (event.target !== input && !links.includes(event.target))) return;
        event.preventDefault();
        const current = links.indexOf(event.target);
        if (event.key === 'ArrowDown') links[Math.min(current + 1, links.length - 1)].focus();
        else (current <= 0 ? input : links[current - 1]).focus();
      });
      document.addEventListener('keydown', event => {
        if (event.defaultPrevented || event.isComposing || dialog.open) return;
        const inEditor = event.target instanceof Element && (event.target.isContentEditable ||
          event.target.closest('input,textarea,select'));
        if (((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') ||
            (event.key === '/' && !inEditor && !event.metaKey && !event.ctrlKey && !event.altKey)) {
          event.preventDefault();
          openSearch();
        }
      });
    }

    // Local file origins can isolate browser storage per document. Carry an
    // explicitly chosen theme on internal HTML navigation in the offline copy.
    document.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (!link || event.defaultPrevented) return;
      const dest = new URL(link.href,location.href);
      const here = new URL(location.href);
      const fromResults = !!results?.contains(link);
      if (localFile && preference && dest.protocol === 'file:' && dest.pathname.endsWith('.html') &&
          dest.pathname.slice(0,dest.pathname.lastIndexOf('/')) === here.pathname.slice(0,here.pathname.lastIndexOf('/')) &&
          dest.pathname !== here.pathname) {
        dest.searchParams.set('theme',preference);
        link.href = dest.href;
      }
      const plainClick = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
      if (fromResults && plainClick && link.target !== '_blank') {
        restoreFocus = false;
        dialog.close();
        if (dest.origin === here.origin && dest.pathname === here.pathname && dest.hash) {
          event.preventDefault();
          if (dest.hash !== here.hash) location.hash = dest.hash;
          requestAnimationFrame(() => revealHash(true));
        }
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
