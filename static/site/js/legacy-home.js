// The previous site kept research, publications, and news in home-page widgets.
// Preserve links to those sections and to the individual items they contained.
(() => {
  const aliases = new Map([
    ['about', '/#name'],
    ['profile', '/#name'],
    ['top', '/#name'],
    ['experience', '/#education'],
    ['person-address', '/#contact'],
    ['person-email', '/#contact'],
    ['projects', '/research/'],
    ['projects2', '/research/'],
    ['vgr-research', '/research/'],
    ['research-areas', '/research/#research-areas'],
    ['research-areas-title', '/research/#research-areas-title'],
    ['research-public-writing', '/research/#research-public-writing'],
    ['research-public-writing-title', '/research/#research-public-writing-title'],
    ['research-publications', '/publications/#research-publications'],
    ['research-publications-title', '/publications/#research-publications-title'],
    ['publication', '/publications/'],
    ['publications', '/publications/'],
    ['featured', '/#selected-work'],
    ['publications_featured', '/#selected-work'],
    ['courses', '/courses/'],
    ['vgr-search', '/publications/'],
    ['vgr-status', '/publications/'],
    ['vgr-topic', '/publications/#rp-topic-label'],
    ['news', '/news/'],
    ['talks', '/news/'],
    ['news-archive', '/news/#news-archive'],
    ['grant', '/award/#grants-title'],
    ['grants', '/award/#grants-title'],
    ['grants-title', '/award/#grants-title'],
    ['awards', '/award/#awards-title'],
    ['awards-title', '/award/#awards-title'],
    ['vgr-award', '/award/'],
  ]);

  for (const group of ['published', 'chapters', 'review', 'working', 'progress']) {
    for (const prefix of ['research-', 'heading-']) {
      const id = prefix + group;
      aliases.set(id, '/publications/#' + id);
    }
  }

  // Use the canonical index as the list of real paper, award, and news IDs.
  for (const record of window.VGR_SEARCH_INDEX || []) {
    const [path, id] = record.url.split('#');
    if (!id || !['/publications/', '/research/', '/news/', '/award/'].includes(path)) continue;
    aliases.set(id, record.url);
    if (record.detail) aliases.set(record.detail.split('#')[1], record.detail);
    if (record.kind === 'Paper' && id.startsWith('paper-')) {
      const titleId = 'title-' + id.slice('paper-'.length);
      aliases.set(titleId, path + '#' + titleId);
    }
    const year = path === '/news/' && /^news-(\d{4})-/.exec(id);
    if (year) {
      const target = '/news/#news-year-' + year[1];
      for (const prefix of ['content-', 'icon-', 'news-year-']) {
        aliases.set(prefix + year[1], target);
      }
    }
  }

  function followLegacyLink() {
    let id;
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch {
      return;
    }
    if (!id || document.getElementById(id) || !aliases.has(id)) return;
    const destination = new URL(aliases.get(id), location.origin);
    destination.search = location.search;
    location.replace(destination.href);
  }

  followLegacyLink();
  window.addEventListener('hashchange', followLegacyLink);
})();
