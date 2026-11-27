(() => {
  'use strict';
  const panel = document.getElementById('five-tone-practice');
  const tab = document.getElementById('tab-five-tones');
  const find = selector => panel.querySelector(selector);
  const banks = JSON.parse(find('#five-tone-bank').textContent);
  const cards = new Map(Array.from(panel.querySelectorAll('[data-entry]'), card => [card.dataset.entry, card]));
  const stages = Array.from(panel.querySelectorAll('[data-stage]'));
  const workspace = find('.tlp-workspace');
  const form = find('form');
  const select = find('select');
  const feedback = find('[data-feedback]');
  const speak = find('[data-question-sound]');
  const submit = find('[type="submit"]');
  const next = find('[data-next]');
  const back = find('[data-back]');
  const key = 'marang.basic.five-tones.v1';
  let stored;
  try { stored = JSON.parse(localStorage.getItem(key)); } catch (_) {}
  // The seed restores both permutations after a reload without storing the word bank.
  function newSeed() {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  }
  let seed = Number.isInteger(stored?.seed) ? stored.seed : newSeed();
  function arrange(initial) {
    let n = initial >>> 0;
    function shuffle(items) {
      const values = items.slice();
      for (let i = values.length - 1; i > 0; i--) {
        n = (Math.imul(1664525, n) + 1013904223) >>> 0;
        const j = Math.floor(n / 4294967296 * (i + 1));
        [values[i], values[j]] = [values[j], values[i]];
      }
      return values;
    }
    return banks.map(bank => shuffle(bank.questions).map(q => ({...q, options:shuffle(q.options)})));
  }
  let groups = arrange(seed);
  const total = groups.reduce((n, questions) => n + questions.length, 0);
  let active = Number.isInteger(stored?.active) && groups[stored.active] ? stored.active : 0;
  const positions = groups.map((group, i) => {
    const value = stored?.positions?.[i];
    return Number.isInteger(value) && value >= 0 && value <= group.length ? value : 0;
  });
  const answers = groups.map((group, i) => group.map((q, j) => {
    const record = stored?.answers?.[i]?.[j];
    return record?.han === q.han && q.options.includes(record.pick) && q.options.includes(record.first) ? record : null;
  }));
  const persist = () => {
    try { localStorage.setItem(key, JSON.stringify({seed, active, positions, answers})); } catch (_) {}
  };
  const announcer = find('[data-audio-status]');
  const player = new Audio();
  player.preload = 'none';
  let playing = null;
  let request = 0;
  let endTime = null;
  function stop() {
    endTime = null;
    request++;
    player.pause();
    if (playing) playing.setAttribute('aria-pressed', 'false');
    playing = null;
    announcer.textContent = '';
  }
  function play(button) {
    const same = playing === button;
    stop();
    if (same) return;
    const card = cards.get(button.dataset.word);
    const src = button.dataset.src || card?.dataset.src;
    if (!src) return;
    const serial = request;
    playing = button;
    button.setAttribute('aria-pressed', 'true');
    announcer.textContent = '咧放「' + card.dataset.entry + '」ê錄音。';
    const start = Number(button.dataset.start || 0);
    endTime = Number(button.dataset.end) || null;
    // Let the browser seek on the original recording, including on remote servers.
    player.src = start || endTime ? src + '#t=' + start + (endTime ? ',' + endTime : '') : src;
    player.play().catch(() => {
      if (serial !== request) return;
      stop();
      announcer.textContent = '這段錄音這馬無法度放，請閣試一擺。';
    });
  }
  player.addEventListener('ended', stop);
  player.addEventListener('timeupdate', () => {
    if (endTime && player.currentTime >= endTime) stop();
  });
  player.addEventListener('pause', () => {
    if (playing && endTime && player.currentTime >= endTime - 0.04) stop();
  });
  panel.addEventListener('click', event => {
    const button = event.target.closest('button[data-word]');
    if (button) play(button);
  });
  function score(i) {
    return answers[i].filter((record, j) => record?.pick === groups[i][j].roman).length;
  }
  function progress() {
    const solved = groups.reduce((n, _, i) => n + score(i), 0);
    find('progress').value = solved;
    find('[data-score]').textContent = '答著 ' + solved + ' / ' + total + ' 題';
    stages.forEach((button, i) => {
      if (i === active) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      button.querySelector('.tlp-stage-status').textContent = '答著 ' + score(i) + ' / ' + groups[i].length + ' 題';
    });
  }
  function showFeedback(q, record) {
    feedback.hidden = !record;
    if (!record) return;
    const correct = record.pick === q.roman;
    feedback.classList.toggle('tlp-feedback-review', !correct);
    find('[data-verdict]').textContent = correct ? '著矣！' : '閣聽一擺，注意看正確ê拼法。';
    const last = q.roman.split('-').pop();
    const detail = active === 2 ? '韻母是 ' + q.rime : '本調是第 ' + q.tone + ' 調';
    find('[data-explain]').textContent = q.han + '　' + q.roman + '。' + '「' + last + '」ê' + detail + '。';
  }
  function render(focus = false) {
    stop();
    const position = positions[active];
    const group = groups[active];
    const done = position === group.length;
    const q = group[position];
    form.hidden = done;
    const result = find('[data-result]');
    result.hidden = !done;
    workspace.querySelector('[data-stage-title]').textContent = banks[active].title;
    find('[data-position]').textContent = done ? '這關練煞矣' : '第 ' + (position + 1) + ' / ' + group.length + ' 題';
    if (done) {
      const first = answers[active].filter((r, i) => r?.first === group[i].roman).length;
      find('[data-result-score]').textContent = '頭一擺答著 ' + first + ' 題，這馬答著 ' + score(active) + ' / ' + group.length + ' 題。';
      find('[data-missed]').hidden = score(active) === group.length;
      find('[data-next-stage]').hidden = active === banks.length - 1;
    } else {
      const record = answers[active][position];
      find('[data-han]').textContent = q.han;
      speak.dataset.word = q.han;
      speak.setAttribute('aria-label', '聽「' + q.han + '」ê唸法');
      find('[data-instruction]').textContent = active === 2 ? '聽字詞ê唸法，揀出韻母寫著ê台羅。' : '聽字詞ê唸法，揀出聲調符號寫著ê台羅。';
      select.replaceChildren(new Option('揀一个拼法', ''), ...q.options.map(value => new Option(value, value)));
      select.value = record?.pick || '';
      select.disabled = Boolean(record);
      submit.hidden = Boolean(record);
      submit.disabled = !select.value;
      next.hidden = !record;
      next.textContent = position === group.length - 1 ? '看這關ê成績' : '後一題';
      back.disabled = position === 0;
      find('[data-retry]').hidden = !record || record.pick === q.roman;
      showFeedback(q, record);
    }
    progress();
    if (focus) find('[data-stage-title]').focus();
  }
  function goStage(i) {
    active = i;
    persist();
    render(true);
  }
  function move(position) {
    positions[active] = position;
    persist();
    render(true);
  }
  stages.forEach((button, index) => button.addEventListener('click', () => goStage(index)));
  select.addEventListener('change', () => { submit.disabled = !select.value; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const position = positions[active];
    const q = groups[active][position];
    if (!q.options.includes(select.value) || select.disabled) return;
    const previous = answers[active][position];
    answers[active][position] = {han:q.han, first:previous?.first || select.value, pick:select.value};
    persist();
    render();
    feedback.focus();
  });
  function retry() {
    select.disabled = false;
    select.value = '';
    feedback.hidden = true;
    next.hidden = true;
    find('[data-retry]').hidden = true;
    submit.hidden = false;
    submit.disabled = true;
    select.focus();
  }
  find('[data-retry]').addEventListener('click', retry);
  back.addEventListener('click', () => move(positions[active] - 1));
  next.addEventListener('click', () => move(positions[active] + 1));
  find('[data-next-stage]').addEventListener('click', () => goStage(active + 1));
  find('[data-missed]').addEventListener('click', () => {
    move(groups[active].findIndex((q, i) => answers[active][i]?.pick !== q.roman));
    retry();
  });
  find('[data-review-stage]').addEventListener('click', () => move(0));
  find('[data-reset]').addEventListener('click', () => {
    if (!window.confirm('欲共這三个舒聲調練習ê紀錄清掉，對頭開始無？')) return;
    answers.forEach(group => group.fill(null));
    positions.fill(0);
    seed = newSeed();
    groups = arrange(seed);
    goStage(0);
  });
  const review = find('.ft-review');
  const chart = find('[data-tone-chart]');
  const motion = find('[data-motion]');
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let animate = !preference.matches;
  function updateChart() {
    const visible = review.open && tab.checked;
    const src = visible && animate ? 'five-tone-source.gif' : 'five-tone-source.png';
    if (chart.getAttribute('src') !== src) chart.setAttribute('src', src);
    motion.textContent = animate && visible ? '看靜圖' : '播放動圖';
  }
  motion.addEventListener('click', () => { animate = !animate; updateChart(); });
  preference.addEventListener('change', () => { animate = !preference.matches; updateChart(); });
  review.addEventListener('toggle', updateChart);
  const hash = '#' + panel.id;
  function openHash() {
    if (location.hash !== hash) return;
    tab.checked = true;
    requestAnimationFrame(() => panel.scrollIntoView({block:'start'}));
  }
  document.querySelectorAll('input[name="basic-tab"]').forEach(radio => {
    radio.addEventListener('change', () => {
      if (!tab.checked) stop();
      updateChart();
      try {
        if (tab.checked) history.replaceState(null, '', hash);
        else if (location.hash === hash) history.replaceState(null, '', location.pathname + location.search);
      } catch (_) {}
    });
  });
  window.addEventListener('hashchange', openHash);
  window.addEventListener('pagehide', stop);
  render();
  persist();
  openHash();
})();
