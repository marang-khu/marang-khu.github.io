(() => {
  'use strict';
  const panel = document.getElementById('connected-tone-sandhi-practice');
  const tab = document.getElementById('tab-connected-sandhi');
  const lesson = panel.shadowRoot || panel.attachShadow({mode:'open'});
  const template = panel.querySelector('template');
  if (template) {
    lesson.append(template.content.cloneNode(true));
    template.remove();
  }
  const bank = JSON.parse(lesson.getElementById('bank').textContent);
  const recordings = JSON.parse(lesson.getElementById('recordings').textContent);
  const tones = [1, 2, 3, 4, 5, 7, 8];
  const esc = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const digits = values => values.join(' ');
  const shuffled = values => {
    const copy = [...values];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[j], copy[i]] = [copy[i], copy[j]];
    }
    return copy;
  };
  function choices(q) {
    const answer = digits(q.o);
    const changed = new Set(), other = new Set();
    q.o.forEach((value, index) => {
      if (q.fix.includes(index + 1)) return;
      for (const tone of tones) {
        if (tone === value || (q.b[index] === 5 && value === 7 && tone === 3)) continue;
        const variant = [...q.o];
        variant[index] = tone;
        (value !== q.b[index] ? changed : other).add(digits(variant));
      }
    });
    const main = shuffled(changed), alternatives = shuffled(other);
    const wrong = [...main.slice(0, 2), ...shuffled([...main.slice(2), ...alternatives])].slice(0, 3);
    return shuffled([answer, ...wrong]);
  }
  let player, activeButton;
  function stopAudio() {
    if (player) player.pause();
    if (activeButton) {
      activeButton.classList.remove('playing');
      activeButton.setAttribute('aria-pressed','false');
    }
    player = activeButton = null;
  }
  function play(button) {
    const same = button === activeButton;
    stopAudio();
    if (same) return;
    const clip = recordings[button.dataset.audio];
    if (!clip) return;
    const current = new Audio(clip);
    player = current; activeButton = button;
    button.classList.add('playing'); button.setAttribute('aria-pressed','true');
    const status = lesson.getElementById('audio-status');
    status.textContent = '';
    current.onended = () => { if (player === current) stopAudio(); };
    const failed = () => {
      if (player === current) {
        stopAudio(); status.textContent = '這段錄音播放無成功，請閣揤一擺。';
      }
    };
    current.onerror = failed;
    current.play().catch(failed);
  }
  lesson.addEventListener('click', event => {
    const button = event.target.closest('button[data-audio]');
    if (button) play(button);
  });
  window.addEventListener('pagehide', stopAudio);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAudio(); });
  function grouped(q) {
    return q.h.map((label,i) => label + (q.e.includes(i+1) && i < q.h.length-1 ? ' ｜ ' : '')).join('');
  }
  function questionHeading(q) {
    const label = '聽「' + q.w + '」' + (q.v ? '，' + q.v : '');
    return '<div class="qhead"><h3 tabindex="-1"><button type="button" class="prompt-play" data-audio="'+esc(q.a)+'" aria-label="'+esc(label)+'" aria-pressed="false"><span class="qword">'+esc(q.w)+'</span><span class="audio" aria-hidden="true">聽發音</span></button></h3></div>';
  }
  function setup(root, isTone, opening) {
    let order, position, correct, missed, tried, answered, options, selected, attempt, notice;
    const box = root.querySelector('.sheet-body'), pos = root.querySelector('.position'), score = root.querySelector('.score');
    const meter = root.querySelector('progress');
    function round(ids, preferred = []) {
      const random = shuffled(ids);
      order = [...preferred, ...random.filter(id => !preferred.includes(id))];
      position = 0; correct = 0; missed = [];
      prepare();
    }
    function prepare() {
      tried = false; answered = false; selected = new Set(); attempt = null; notice = null;
      options = position < order.length && isTone ? choices(bank[order[position]]) : [];
      paint();
    }
    function markMiss() {
      const id = order[position];
      if (!missed.includes(id)) missed.push(id);
    }
    function judge(q, ok, revealed = false) {
      if (ok || revealed) {
        answered = true;
        if (!tried && !revealed) correct++;
        else markMiss();
        const solution = isTone ? digits(q.o) : q.singleEnd ? '單位尾佇「'+q.h[q.e[0]-1]+'」' : grouped(q);
        const extra = !isTone && q.o.includes(0) ? '。「伊」是輕聲，接佇「見」後壁。' : '';
        notice = {type:'ok',text: (revealed ? '這題ê答案　' : '著矣！　') + solution + extra};
      } else {
        tried = true; markMiss();
        notice = {type:'try',text:isTone ? '閣試一擺。想看覓，佗一个音節愛留本調？' : q.singleEnd ? '閣聽一擺，揀一个尾音節。' : '閣看一擺。會使加選，嘛會使取消。'};
      }
    }
    function controls() {
      return '<div class="actions">'+
        (!isTone && !answered ? '<button type="button" class="primary" data-action="check" '+(!selected.size?'disabled':'')+'>對答案</button>':'')+
        (answered ? '<button type="button" class="primary" data-action="next">'+(position+1 === order.length?'看結果':'後一題 →')+'</button>' :
          '<button type="button" class="linkbtn" data-action="reveal">看解答</button><button type="button" class="linkbtn" data-action="next">跳過這題</button>')+'</div>';
    }
    function paint() {
      const finished = position === order.length;
      pos.textContent = finished ? '練習完成' : '第 '+(position+1)+' 題 ／ '+order.length+' 題';
      score.textContent = '頭一擺就答著　'+correct+' 題';
      meter.max = order.length; meter.value = position + Number(answered && !finished);
      if (finished) {
        box.innerHTML = '<h3 tabindex="-1">這擺練習做了矣</h3><p>總共 '+order.length+' 題，頭一擺就答著 '+correct+' 題。</p><div class="actions">'+
          (missed.length?'<button type="button" class="primary" data-action="review">閣練這 '+missed.length+' 題</button>':'')+
          '<button type="button" class="sub" data-action="restart">重新練習</button></div>';
        return;
      }
      const q=bank[order[position]], answer=digits(q.o);
      let task;
      if (isTone) {
        task='<div class="base"><span>本調</span><strong class="numbers">'+digits(q.b)+'</strong></div><div class="grid-opts'+(q.h.length>6?' long':'')+'" role="group" aria-label="四組變調調號">'+options.map((v,i)=>{
          const flag=answered && v===answer?' correct':attempt===i && notice?.type==='try'?' retry':'';
          return '<button class="seq'+flag+'" type="button" data-opt="'+i+'" '+(answered?'disabled':'')+'><span class="letter">'+('ABCD'[i])+'</span><span class="numbers">'+v+'</span></button>';
        }).join('')+'</div>';
      } else {
        task=(q.singleEnd?'<p class="cue">揀一个尾音節。揤別个音節就會改選。</p>':'')+'<div class="ends" role="group" aria-label="點選變調單位ê尾音節">'+q.h.map((label,i)=>{
          const n=i+1, on=selected.has(n), tag=on?'✓':'';
          return '<button type="button" class="end" data-end="'+n+'" aria-pressed="'+on+'" aria-label="第 '+n+' 个音節　'+esc(label)+'" '+(answered?'disabled':'')+'><span>'+esc(label)+'</span><small aria-hidden="true">'+tag+'</small></button>';
        }).join('')+'</div>';
      }
      const restorePlayback = activeButton && box.contains(activeButton);
      box.innerHTML=(q.v?'<div class="qmeta"><span>'+esc(q.v)+'</span></div>':'')+questionHeading(q)+
        (q.cue?'<p class="cue">'+esc(q.cue)+'</p>':'')+task+
        '<div class="'+(notice?'notice '+notice.type:'status-empty')+'" role="status">'+(notice?esc(notice.text):'')+'</div>'+controls();
      if (restorePlayback) {
        activeButton = box.querySelector('.prompt-play');
        activeButton.classList.add('playing');
        activeButton.setAttribute('aria-pressed','true');
      }
    }
    box.addEventListener('click', event => {
      const b=event.target.closest('button');
      if (!b || b.disabled || b.hasAttribute('data-audio')) return;
      const q = bank[order[position]];
      if (b.hasAttribute('data-end') && !answered) {
        const n=Number(b.dataset.end);
        if (q.singleEnd) selected = new Set([n]);
        else if (selected.has(n)) selected.delete(n);
        else selected.add(n);
        notice=null; paint();
        box.querySelector('[data-end="'+n+'"]').focus({preventScroll:true});
        return;
      }
      if (b.hasAttribute('data-opt') && !answered) {
        attempt=Number(b.dataset.opt);
        judge(q, options[attempt] === digits(q.o)); paint();
        (answered ? box.querySelector('[data-action="next"]') : box.querySelector('[data-opt="'+attempt+'"]')).focus({preventScroll:true});
        return;
      }
      switch (b.dataset.action) {
        case 'check':
          judge(q, selected.size===q.e.length && q.e.every(n=>selected.has(n)));
          paint();break;
        case 'reveal':
          selected=new Set(q.e);judge(q,false,true);paint();break;
        case 'next':
          stopAudio();if(!answered)markMiss();
          position++;prepare();break;
        case 'review':stopAudio();round([...missed]);break;
        case 'restart':stopAudio();round(bank.map((_,i)=>i));break;
        default:return;
      }
      (box.querySelector('.notice') || box.querySelector('h3'))?.setAttribute('tabindex','-1');
      (box.querySelector('.notice') || box.querySelector('h3'))?.focus({preventScroll:true});
    });
    round(bank.map((_,i)=>i),opening);
  }
  setup(lesson.getElementById('tone-exercise'),true,[bank.findIndex(q=>q.w==='欺騙大眾')]);
  const pair = ['強調「伊」','強調「見」（伊唸輕聲）'].map(v=>bank.findIndex(q=>q.singleEnd && q.v===v));
  setup(lesson.getElementById('end-exercise'),false,pair);
const hash = '#' + panel.id;
function openFromHash() {
  if (location.hash !== hash) {
    stopAudio();
    return;
  }
  if (!tab.checked) {
    tab.checked = true;
    tab.dispatchEvent(new Event('change', {bubbles:true}));
  }
  requestAnimationFrame(() => panel.scrollIntoView({block:'start'}));
}
document.addEventListener('change', event => {
  if (!event.target.matches('input[name="basic-tab"]')) return;
  if (!tab.checked) stopAudio();
  if (tab.checked) history.replaceState(null, '', hash);
  else if (location.hash === hash) history.replaceState(null, '', location.pathname + location.search);
});
lesson.querySelector('nav').addEventListener('click', event => {
  const anchor = event.target.closest('a');
  if (!anchor) return;
  event.preventDefault();
  const target = lesson.getElementById(anchor.hash.slice(1));
  target.scrollIntoView({block:'start'});
  target.setAttribute('tabindex','-1');
  target.focus({preventScroll:true});
});
window.addEventListener('hashchange', openFromHash);
openFromHash();
})();

