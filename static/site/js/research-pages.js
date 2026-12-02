(() => {
  const page = document.querySelector('.rp-publications');
  if (!page) return;

  const controls = page.querySelector('.rp-topic-filter');
  const buttons = Array.from(controls.querySelectorAll('button[data-rp-topic]'));
  const tally = controls.querySelector('.rp-topic-count');
  const groups = Array.from(page.querySelectorAll('.rp-group'), section => ({
    section,
    count: section.querySelector('[data-rp-group-total]'),
    papers: Array.from(section.querySelectorAll('.rp-paper'))
  }));

  function showArea(selected) {
    const area = selected.dataset.rpTopic;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button === selected)));
    let total = 0;
    for (const {section, count, papers} of groups) {
      let visible = 0;
      for (const paper of papers) {
        const match = area === 'all' || paper.dataset.topics.split(/\s+/).includes(area);
        paper.hidden = !match;
        if (match) visible++;
      }
      section.hidden = visible === 0;
      count.textContent = String(visible);
      total += visible;
    }
    tally.textContent = area === 'all' ? '' : total + (total === 1 ? ' entry' : ' entries');
  }

  buttons.forEach(button => button.addEventListener('click', () => showArea(button)));
  controls.hidden = false;
})();
