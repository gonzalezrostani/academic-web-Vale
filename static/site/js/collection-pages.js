(() => {
  function start() {
    const root = document.querySelector('.collection-teaching');
    if (!root) return;

    const controls = root.querySelector('.cl-course-filters');
    if (!controls) return;
    const entries = Array.from(root.querySelectorAll('.cl-course-card'));
    const count = controls.querySelector('[role="status"]');
    const empty = root.querySelector('.cl-empty-state');
    const buttons = Array.from(controls.querySelectorAll('button'));
    const selected = {level: 'all', topic: 'all'};

    function select(button) {
      const {kind, value} = button.dataset;
      selected[kind] = value;
      for (const option of buttons) {
        if (option.dataset.kind === kind) {
          option.setAttribute('aria-pressed', String(option === button));
        }
      }
      let visible = 0;
      for (const entry of entries) {
        const {level, topics} = entry.dataset;
        const show = (selected.level === 'all' || level === selected.level)
          && (selected.topic === 'all' || topics.split(' ').includes(selected.topic));
        entry.hidden = !show;
        if (show) visible++;
      }
      count.textContent = visible === entries.length
        ? 'Showing all ' + visible + ' courses'
        : 'Showing ' + visible + ' of ' + entries.length + ' courses';
      empty.hidden = visible > 0;
    }

    controls.hidden = false;
    buttons.forEach(button => button.addEventListener('click', () => select(button)));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
  else start();
})();
