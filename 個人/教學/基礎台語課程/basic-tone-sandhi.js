(()=>{
'use strict';

const panel = document.getElementById('basic-tone-sandhi-practice');
const tab = document.getElementById('tab-basic-sandhi');
let root = panel.shadowRoot;
if (!root) {
  const template = panel.querySelector('template');
  root = panel.attachShadow({mode:'open'});
  root.append(template.content.cloneNode(true));
  template.remove();
}

const cfg=JSON.parse(root.getElementById('data').textContent);
const recordings=JSON.parse(root.getElementById('recordings').textContent);
const $=s=>root.querySelector(s);
const tones=[1,2,3,4,5,7,8];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function mix(items){
  const list=items.slice();
  for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
  return list;
}
function audioButton(id,caption){
  return recordings[id]?'<button class="audio" type="button" data-audio="'+id+'" aria-label="'+esc(caption)+'">'+esc(caption)+'</button>':'';
}
let player=null, playingButton=null;
function stopAudio(){
  if(player){player.pause(); player=null;}
  if(playingButton){playingButton.classList.remove('playing');playingButton.removeAttribute('aria-pressed');playingButton=null;}
}
root.addEventListener('click',e=>{
  const b=e.target.closest('[data-audio]');if(!b)return;
  const same=b===playingButton; stopAudio();if(same)return;
  playingButton=b;b.classList.add('playing');b.setAttribute('aria-pressed','true');
  const audio=new Audio(recordings[b.dataset.audio]);player=audio;
  const failed=()=>{if(audio===player){stopAudio();$('#audioerr').textContent='音檔這擺無播出來，請閣揤一擺。';}};
  audio.onended=()=>{if(audio===player)stopAudio();};audio.onerror=failed;
  $('#audioerr').textContent='';audio.play().catch(failed);
});
const groups=['全部','舒聲','入聲'];
let filter='全部';
const sessions=new Map();
let state;
function start(group,list,first){
  let ids=mix(list);
  if(first!==undefined && ids.includes(first))ids=[first,...ids.filter(id=>id!==first)];
  return {ids,index:0,correct:0,missed:[],item:null,review:false};
}
function groupIds(){return cfg.items.map((q,i)=>filter==='全部'||q.group===filter?i:-1).filter(i=>i>=0);}
function choiceList(q){
  if(q.kind==='checked')return ['較懸','較低'];
  const distractors=mix(tones.filter(t=>t!==q.out&&t!==q.base[0]&&!(q.base[0]===5&&t===3))).slice(0,2);
  return [q.out,q.base[0],...distractors].sort((a,b)=>a-b);
}
function item(){return cfg.items[state.ids[state.index]];}
function prepare(){
  if(state.item||state.index>=state.ids.length)return;
  const q=item();
  state.item={hadError:false,done:false,message:null,selected:null,options:choiceList(q)};
}
function changeFilter(name){
  stopAudio();filter=name;
  if(!sessions.has(name))sessions.set(name,start(name,groupIds(),name==='全部'?cfg.items.findIndex(q=>q.word==="風吹"):undefined));
  state=sessions.get(name);render();
}
function renderHeader(){
  $('#filters').innerHTML=groups.map(g=>'<button data-group="'+g+'" aria-pressed="'+(g===filter)+'">'+g+'</button>').join('');
  const total=state.ids.length;
  const finished=state.index===total;
  const solved=state.index+(!finished&&state.item.done?1:0);
  $('#position').textContent=(state.review?'閣練一擺・':'')+(finished?'做了 '+total+' 題':'第 '+(state.index+1)+' 題 ／ '+total+' 題');
  $('#score').textContent='頭一擺就著　'+state.correct+' 題';
  const meter=$('.meter');meter.setAttribute('aria-valuemax',total);meter.setAttribute('aria-valuenow',solved);meter.firstElementChild.style.width=100*solved/total+'%';
}
function next(resetFocus=true){
  stopAudio();state.index++;state.item=null;render(resetFocus);
}
function ref(q){
  const material=q.sourceUrl||cfg.slides+cfg.pages[q.page];
  const parts=['<a target="_blank" rel="noopener" href="'+esc(material)+'">教材第 '+q.page+' 張</a>'];
  const entry=q.dictId||(typeof q.clip==="number"?q.clip:null);
  if(entry)parts.push('<a target="_blank" rel="noopener" href="https://sutian.moe.edu.tw/und-hani/su/'+entry+'/">教育部辭典詞目</a>');
  return parts.join('　');
}
function explainBasic(q){
  const han=q.word[0], tone=q.base[0];
  if(q.kind==='checked'){
    return '「'+han+'」'+esc(q.r[0])+'，韻尾是 -'+q.coda+'，本調第 '+tone+' 聲。佇「'+q.word+'」ê頭前，照講義唸'+q.out+'。';
  }
  let note='「'+han+'」本調是第 '+tone+' 聲，佇「'+q.word+'」ê頭前變做第 '+q.out+' 聲。';
  if(tone===5)note+=' 這題照教材例讀 5 → 7，另外嘛有 5 → 3 ê腔口。';
  return note+'「'+q.word[1]+'」佇詞尾，留第 '+q.base[1]+' 聲。';
}
function feedback(q){
  const a=state.item;
  if(!a.message)return '<div role="status" class="sr" id="msg"></div>';
  return '<div class="notice '+a.message.type+'" id="msg" role="status" tabindex="-1"><b>'+a.message.title+'</b><span>'+a.message.text+'</span>'+
    (a.done?'<div class="source-line">'+ref(q)+'</div>':'')+'</div>';
}
function controls(){
  const a=state.item;
  if(a.done)return '<div class="actions"><button class="primary" data-do="next">'+(state.index===state.ids.length-1?'看結果':'後一題')+' →</button></div>';
  const ready=a.selected!==null;
  return '<div class="actions"><button class="primary" data-do="check" '+(ready?'':'disabled')+'>'+
    '對答案'+'</button><button class="linkbtn" data-do="reveal">看這題ê解說</button></div>';
}
function renderBasic(q){
  const a=state.item,checked=q.kind==='checked',han=q.word[0];
  const prompt=checked?'「'+han+'」佇「'+q.word+'」ê頭前，佮家己唸比起來，聲會按怎變？':'「'+han+'」佇這个詞內底愛唸第幾聲？';
  const tip=checked?'羅馬字寫本調。選頭音節連讀ê時是變懸抑是變低。':'先聽規个詞，閣選頭音節變調後ê調號。';
  const labels=[audioButton(q.single,'聽「'+han+'」'),audioButton(q.clip,'聽「'+q.word+'」')];
  return '<p class="category">'+q.group+'變調　／　頭音節</p><h3 class="question" tabindex="-1">'+prompt+'</h3><p class="prompt">'+tip+'</p>'+
    '<div class="specimen"><div><div class="word"><span class="target">'+han+'</span>'+q.word[1]+'</div><div class="roman" lang="nan-Latn-TW">'+q.r.join('-')+'</div></div><div class="checked-buttons">'+labels.join('')+'</div></div>'+
    '<div class="choices'+(checked?' binary':'')+'" role="group" aria-label="選答案">'+a.options.map(o=>'<button class="opt" data-opt="'+o+'" aria-pressed="'+(o===a.selected)+'" '+(a.done?'disabled':'')+'>'+o+(checked?'':'<small>聲</small>')+'</button>').join('')+'</div>'+
    feedback(q)+controls()+'<div class="source-line">'+(!a.done?ref(q):'')+'</div>';
}
function summary(){
  const count=state.ids.length,missed=state.missed;
  $('#body').innerHTML='<h3 class="question" tabindex="-1">這擺練習做了矣</h3><p>總共 '+count+' 題，頭一擺就答著 '+state.correct+' 題。</p>'+
    (missed.length?'<p class="panelnote">會使閣練這 '+missed.length+' 題。</p><ul class="sumlist">'+missed.map(i=>'<li>'+esc(cfg.items[i].word)+'</li>').join('')+'</ul>':'')+
    '<div class="actions">'+(missed.length?'<button class="primary" data-do="review">閣練這寡題</button>':'')+'<button class="sub" data-do="restart">重新排題</button></div>';
}
function render(focus=false){
  prepare();renderHeader();
  if(state.index>=state.ids.length)summary();else $('#body').innerHTML=renderBasic(item());
  if(focus){const el=$('#body .question');if(el)el.focus({preventScroll:true});}
}
function finish(revealed){
  const a=state.item,q=item();a.done=true;
  if(!revealed&&!a.hadError)state.correct++;else state.missed.push(state.ids[state.index]);
  a.message={type:'ok',title:revealed?'這題ê唸法':a.hadError?'這擺著矣。':'著矣！',text:explainBasic(q)};
}
function check(){
  const a=state.item,q=item();if(a.done)return;
    if(a.selected===null)return;
    if(a.selected===q.out)finish(false);
    else{a.hadError=true;a.message={type:'try',title:'閣試一擺。',text:'「'+q.word[0]+'」ê本調是第 '+q.base[0]+' 聲。會使看下跤ê變調規則。'};}
  render();$('#msg')?.focus({preventScroll:true});
}
$('#filters').addEventListener('click',e=>{const b=e.target.closest('[data-group]');if(b&&b.dataset.group!==filter)changeFilter(b.dataset.group);});
$('#body').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled||b.hasAttribute('data-audio'))return;
  const a=state.item;
  if(b.hasAttribute('data-opt')){
    const v=b.dataset.opt;a.selected=/^\d+$/.test(v)?Number(v):v;a.message=null;render();$('#body [data-opt="'+v+'"]').focus({preventScroll:true});return;
  }
  switch(b.dataset.do){
    case 'check':check();break;
    case 'reveal':if(a.done)break;finish(true);render();$('#msg')?.focus({preventScroll:true});break;
    case 'next':next();break;
    case 'review':
    case 'restart':{
      const review=b.dataset.do==='review';const list=review?state.missed.slice():groupIds();
      state=start(filter,list);state.review=review;sessions.set(filter,state);render(true);break;}
  }
});
changeFilter('全部');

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
root.querySelector('nav').addEventListener('click', event => {
  const anchor = event.target.closest('a');
  if (!anchor) return;
  event.preventDefault();
  const target = root.getElementById(anchor.hash.slice(1));
  target.scrollIntoView({block:'start'});
  target.setAttribute('tabindex','-1');
  target.focus({preventScroll:true});
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAudio(); });
window.addEventListener('pagehide', stopAudio);
window.addEventListener('hashchange', openFromHash);
openFromHash();
})();
