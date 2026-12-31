(() => {
  const feature = document.getElementById('feature');
  const poster = document.querySelector('.premiere');
  const problem = document.getElementById('cinema-error');
  const start = (from, jump = false) => {
    problem.hidden = true;
    poster.hidden = true;
    feature.controls = true;
    if (jump) feature.scrollIntoView({block:'center',behavior:'instant'});
    feature.currentTime = from;
    feature.focus({preventScroll:true});
    feature.play().catch(() => { if (feature.paused) problem.hidden = false; });
  };
  feature.controls = false;
  poster.addEventListener('click', () => start(0));
  document.querySelectorAll('button[data-seek]').forEach(btn => {
    btn.addEventListener('click', () => start(Number(btn.dataset.seek), true));
  });
  feature.addEventListener('ended', () => { poster.hidden = false; feature.controls = false; });
  document.addEventListener('play', event => {
    if (event.target.tagName !== 'VIDEO') return;
    document.querySelectorAll('video').forEach(v => { if (v !== event.target && !v.paused) v.pause(); });
  },true);
})();
