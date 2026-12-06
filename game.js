'use strict';

const el = id => document.getElementById(id);
const labels = {
  subtitle:['INFINITE DEPTHS / 無限採掘','INFINITE DEPTHS'],depth:['深度','Depth'],record:['最深記録','Record'],credits:['所持金','Credits'],
  fuel:['燃料','Fuel'],cargo:['積載','Cargo'],heat:['熱','Heat'],dig:['▼ 採掘','▼ Drill'],home:['帰還','Return'],
  base:['拠点','Base'],book:['図鑑','Codex'],data:['記録・設定','Stats & settings'],
  drill:['ドリル','Drill'],tank:['燃料タンク','Fuel tank'],bay:['貨物室','Cargo hold'],sink:['冷却装置','Cooling'],
  drone:['採掘ドローン','Mining drone'],lab:['研究所','Lab'],forge:['精錬所','Refinery'],
  surface:['地上基地','Surface base'],soil:['赤土層','Red clay'],slate:['粘板岩層','Slate'],crystal:['結晶帯','Crystal belt'],
  cave:['隠し洞窟','Hidden cavern'],ruin:['地下遺跡','Buried ruin'],
  common:['普通','Common'],rare:['希少','Rare'],ancient:['伝説','Legendary']
};
const items = [
  ['coal','石炭','Coal',4,'#a7adc0','common'],
  ['copper','銅鉱石','Copper',10,'#ef9464','common'],
  ['iron','鉄鉱石','Iron',17,'#d4dfea','common'],
  ['gold','金鉱石','Gold',36,'#ffd668','rare'],
  ['quartz','発光水晶','Luminous quartz',62,'#76ffe4','rare'],
  ['fossil','渦巻き化石','Spiral fossil',45,'#f8ddb3','rare'],
  ['chest','埋蔵宝箱','Buried cache',80,'#ffa95b','rare'],
  ['relic','永久炉の欠片','Eternal core shard',130,'#e4a8ff','ancient'],
  ['lens','探鉱レンズ','Survey lens',115,'#87caff','ancient']
];
const slots = ['drill','tank','bay','sink','drone','lab','forge'];
const costs = [32,27,37,43,55,72,86];
const benefits = [
  ['進むたびに掘る距離が伸びる','Travel farther per cut'],
  ['1回の出撃で遠くへ行ける','Carry more fuel'],
  ['売却前に発見物を多く積める','Hold more finds'],
  ['深い層の高熱に耐える','Withstand deeper heat'],
  ['離席中に資金を回収する','Collect credits while away'],
  ['深層でレア鉱石が見つかりやすくなる','Find more rare minerals at depth'],
  ['採掘物の売却額が上がる','Increase the sale value of finds']
];
const key = 'kazuchi-digger.alpha.save.v1';
const LIMIT = Number.MAX_SAFE_INTEGER;
const initial = () => ({
  version:1, lang:'ja', seed:Math.floor(Math.random()*4294967296), x:0, row:0, depth:0, best:0,
  shaft:0, valuable:false, boost:0, blasted:[], event:'', money:0, fuel:24, heat:0, stamp:Date.now(), starts:1, seconds:0, sold:0, stop:'',
  levels:[1,1,1,1,0,0,0], trail:[], bag:[], found:items.map(()=>0), relic:true, lens:true
});
function integer(value, min, max, fallback) {
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : fallback;
}
function parse(raw) {
  const value = JSON.parse(raw);
  if (!value || value.version !== 1 || !Array.isArray(value.levels) || !Array.isArray(value.bag) || !Array.isArray(value.found)) throw Error('save');
  const safe = initial();
  for (const name of ['row','depth','best','shaft','money','stamp','starts','seconds','sold']) safe[name] = integer(value[name],0,LIMIT,safe[name]);
  safe.seed = integer(value.seed,0,4294967295,safe.seed);
  safe.x = integer(value.x,-7,7,0);
  const trail = safe.row && Array.isArray(value.trail) ? value.trail.slice(-Math.min(8,safe.row)) : [];
  if (safe.row) {
    safe.trail = trail.length && trail.every((x,i)=>Number.isInteger(x) && Math.abs(x)<=7 && (!i || Math.abs(x-trail[i-1])<=1)) &&
      trail[trail.length-1]===safe.x ? trail : [safe.x];
  }
  safe.levels = slots.map((_,i)=>integer(value.levels[i],i<4?1:0,30,safe.levels[i]));
  safe.bag = value.bag.slice(0,148).filter(i=>integer(i,0,items.length-1,-1)>=0).slice(0,8+4*safe.levels[2]);
  safe.found = items.map((_,i)=>integer(value.found[i],0,LIMIT,0));
  safe.best = Math.max(safe.depth,safe.best);
  safe.fuel = integer(value.fuel,0,16+8*safe.levels[1],16+8*safe.levels[1]);
  safe.heat = integer(value.heat,0,40+12*safe.levels[3],0);
  safe.lang = value.lang === 'en' ? 'en' : 'ja';
  safe.stop = ['fuel','cargo','heat'].includes(value.stop) ? value.stop : '';
  safe.valuable = value.valuable===true;
  safe.boost = integer(value.boost,0,6,0);
  safe.blasted = safe.row && Array.isArray(value.blasted) ?
    [...new Set(value.blasted.filter(x=>Number.isInteger(x) && Math.abs(x)<=7 && Math.abs(x-safe.x)===1))].slice(0,2) : [];
  safe.event = ['coolant','supply','boost','blast'].includes(value.event) ? value.event : '';
  safe.relic = value.relic !== false;
  safe.lens = value.lens !== false;
  return safe;
}
let s = initial(), storageOK = true, oldSaveUnreadable = false;
try {
  const raw = localStorage.getItem(key);
  if (raw) {
    try {s = parse(raw); s.starts++;}
    catch (_) {oldSaveUnreadable = true;}
  }
} catch (_) {storageOK = false;}
const en = () => s.lang === 'en';
const tx = (ja,english) => en() ? english : ja;
const t = k => labels[k][en()?1:0];
const name = i => items[i][en()?2:1];
const clamp = (v,max) => Math.max(0,Math.min(v,max));
const fuelMax = () => 16+8*s.levels[1];
const capacity = () => 8+4*s.levels[2];
const heatMax = () => 40+12*s.levels[3];
const published = location.hostname.endsWith('.github.io') && location.pathname.split('/').filter(Boolean).length>0;
const feedbackRepo = published ? location.hostname.split('.')[0]+'/'+location.pathname.split('/')[1] : '';
let auto = false, tab = 'base', frame = 0, audio, lastTick = performance.now();
let status = () => tx('光る鉱脈を狙って斜めに掘ろう。','Steer toward glowing seams.');
function tell(ja,english) {status = () => tx(ja,english);}
function save() {
  s.stamp = Date.now();
  if (oldSaveUnreadable) return;
  try {localStorage.setItem(key,JSON.stringify(s)); storageOK = true;}
  catch (_) {storageOK = false;}
}
function reward() {
  const minutes = Math.min(480,Math.max(0,Math.floor((Date.now()-s.stamp)/60000)));
  const gain = minutes*s.levels[4];
  if (gain>0) {
    s.money = Math.min(LIMIT,s.money+gain);
    tell('ドローンの放置報酬 '+gain+' G','Drone recovered '+gain+' G while away.');
  }
}
reward();
if (oldSaveUnreadable) tell('セーブを読み込めません。記録・設定から復元できます。','Save unreadable. Restore a backup in Stats & settings.');
save();

function hash(x,y,salt=0) {
  const low = y>>>0, high = Math.floor(y/4294967296)>>>0;
  let v = (s.seed ^ Math.imul(x,374761393) ^ Math.imul(low,668265263) ^ Math.imul(high,2654435761) ^ Math.imul(salt,2246822519))>>>0;
  v = Math.imul(v^(v>>>13),1274126177);
  return ((v^(v>>>16))>>>0)/4294967296;
}
function room(x,y) {
  if (y<3) return '';
  const band = Math.floor(y/14);
  const middle = 4+Math.floor(hash(0,band,23)*7);
  const center = Math.floor(hash(1,band,23)*11)-5;
  if (Math.abs(y%14-middle)>1 || Math.abs(x-center)>2) return '';
  return band%3===2 ? 'ruin' : 'cave';
}
function deposit(x,y,depth) {
  const chamber = room(x,y), n = hash(x,y,5);
  const bonus = Math.min(.19,depth/1800+s.levels[5]*.007+(s.found[8]&&s.lens?.035:0));
  if (chamber==='ruin' && n<.2) return n<.11?7:8;
  if (chamber && n<.35) return 6;
  if (chamber && n<.51) return 5;
  if (depth>=20 && n<.024+bonus/4) return 4;
  if (n<.085+bonus) return 3;
  if (n<.16) return 5;
  if (n<.42) return 2;
  return n<.74?1:0;
}
function zone(x,y,depth) {
  if (y<=0) return 'surface';
  return room(x,y) || (depth<30?'soil':depth<120?'slate':'crystal');
}
function nextDepth() {return Math.min(LIMIT,s.depth+4+(s.levels[0]-1)*2);}
function cutCost(turn,depth) {return Math.min(5,1+Math.floor(depth/75)+(turn!==0?1:0));}
function autoDirection() {
  if(!s.valuable) return 0;
  const depth=nextDepth();
  let direction=0;
  let best=items[deposit(s.x,s.row+1,depth)][3];
  for(const turn of [-1,1]) {
    const x=s.x+turn;
    if(Math.abs(x)>7 || cutCost(turn,depth)>s.fuel) continue;
    const value=items[deposit(x,s.row+1,depth)][3];
    if(value>best) {best=value;direction=turn;}
  }
  return direction;
}
function collect(i) {
  s.bag.push(i);
  s.found[i]=Math.min(LIMIT,s.found[i]+1);
}
function pickup(x,row) {
  if(row<2) return '';
  const chance=hash(x,row,81);
  if(chance<.035) return 'boost';
  if(chance<.085) return 'coolant';
  if(chance<.12) return 'blast';
  if(row%5===0 && chance<.23) return 'supply';
  return '';
}
function blastNearby() {
  const targets=[s.x-1,s.x+1].filter(x=>Math.abs(x)<=7).map(x=>({x,i:deposit(x,s.row,s.depth)}));
  if(s.valuable) targets.sort((a,b)=>items[b.i][3]-items[a.i][3]);
  const loaded=targets.slice(0,capacity()-s.bag.length);
  s.blasted=loaded.map(target=>target.x);
  for(const target of loaded) collect(target.i);
  return loaded.length;
}
function drill(delta=0) {
  const x = Math.max(-7,Math.min(7,s.x+delta)), y = s.row+1;
  const turn = x-s.x;
  const depth = nextDepth();
  const normalHeat = Math.max(0,Math.min(16,2+Math.floor(depth/22))-Math.floor((s.levels[3]-1)/2)-(s.found[7]&&s.relic?2:0));
  const heat = s.boost ? Math.floor(normalHeat/2) : normalHeat;
  const cost = cutCost(turn,depth);
  const power=pickup(x,y);
  const nextHeat=Math.max(0,s.heat+heat-(power==='coolant'?10:0));
  const blocked = s.bag.length>=capacity() ? 'cargo' : s.fuel<cost?'fuel':nextHeat>heatMax()?'heat':'';
  if (blocked) {
    if (window.KazuchiMetrics?.started) window.KazuchiMetrics.action(blocked);
    auto = false;
    s.stop = blocked;
    status = () => t(blocked)+tx('の限界。帰還して補給・強化しよう。',' limit reached. Surface to resupply and upgrade.');
    refresh();
    return;
  }
  window.KazuchiMetrics?.action('mining');
  const i = deposit(x,y,depth);
  s.trail.push(x);
  if(s.trail.length>8) s.trail.shift();
  s.x = x; s.row = y; if (y%6===0) s.shaft = Math.max(s.shaft,y); s.depth = depth; s.best = Math.max(s.best,depth);
  s.fuel -= cost; s.heat = nextHeat; collect(i);
  s.blasted=[];
  if(s.boost) s.boost--;
  if(power) s.event=power;
  if(power==='boost') s.boost=6;
  if(power==='supply') s.fuel=Math.min(fuelMax(),s.fuel+4);
  const extra=power==='blast'?blastNearby():0;
  status = () => (items[i][5]==='common'?'':'◆ ')+tx('発見 ','Found ')+name(i)+' · '+t(items[i][5]);
  if(power==='blast') status=()=>tx('範囲爆発で追加回収 '+extra+'個','Area blast recovered '+extra+' extra finds.');
  animate(turn,power==='blast');
  refresh();
}
function cargoCounts() {
  const counts=items.map(()=>0);
  for(const i of s.bag) counts[i]++;
  return counts;
}
function cargoValue() {
  const base = s.bag.reduce((sum,i)=>sum+items[i][3],0);
  return {base,total:Math.round(base*(1+s.levels[6]*.18))};
}
function surface() {
  const gain = cargoValue().total;
  s.money = Math.min(LIMIT,s.money+gain);
  if (s.row) s.sold++;
  s.bag = []; s.trail = []; s.x = 0; s.row = 0; s.depth = 0; s.heat = 0; s.fuel = fuelMax(); auto = false;
  s.boost=0; s.blasted=[]; s.event='';
  tell('帰還完了。売却 '+gain+' G','Resupplied. Sold for '+gain+' G.');
  draw(); refresh();
}
function price(i) {return Math.round(costs[i]*1.55**(s.levels[i]-(i<4?1:0)));}
function upgrade(i) {
  if (s.row || s.levels[i]>=30 || s.money<price(i)) return;
  s.money -= price(i); s.levels[i]++; s.fuel = fuelMax();
  status = () => t(slots[i])+tx('を強化しました。',' upgraded.');
  draw(); refresh();
}

const canvas = el('mine');
const ctx = canvas.getContext('2d');
function rect(color,x,y,w,h) {ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h);}
function draw(offset=0,turn=0,sparks=0) {
  if (!ctx) return;
  const w=20,h=18, origin=9;
  rect('#0a1421',0,0,320,216);
  for (let r=-3;r<10;r++) {
    const y = s.row+r;
    const py=(r+3)*h+offset;
    for(let x=-8;x<8;x++) {
      const px=(x+8)*w;
      if(y<1) {
        rect(y<0?'#182a40':'#554333',px,py,w,h);
        if(y<0 && hash(x,y)>.65) rect('#a2bec8',px+5,py+5,1,1);
        if(y===0) rect('#739079',px,py,w,3);
        continue;
      }
      const n=hash(x,y), z=zone(x,y,s.depth+r*4);
      const tunnel = s.trail[s.trail.length-1+r]===x || (r===0 && s.blasted.includes(x));
      const colors = tunnel?['#101c28','#20303c','#334352']:
        z==='ruin'?['#302845','#4c3b60','#745483']:z==='cave'?['#132d37','#214554','#397080']:
        z==='crystal'?['#293047','#39445d','#4e5d77']:z==='slate'?['#293745','#3b4a55','#536678']:['#463530','#60463b','#806047'];
      rect(colors[0],px,py,w,h);
      rect(colors[1],px+1,py+1,w-2,h-2);
      rect(colors[2],px+2,py+2,6+Math.floor(n*9),1);
      rect(colors[0],px+3+n*7,py+9,6,2);
      rect(colors[2],px+13,py+12,3,2);
      const i=deposit(x,y,Math.max(0,s.depth+r*(4+(s.levels[0]-1)*2)));
      if((i>2 || hash(x,y,2)>.54) && !tunnel && x>=-7) {
        rect('#202335',px+6,py+4,9,9);
        rect(items[i][4],px+8,py+4,5,9);
        rect(items[i][4],px+6,py+6,9,5);
        rect('#fff1cd',px+8,py+6,2,2);
      }
      const power=pickup(x,y);
      if(power && y>s.row && Math.abs(x)<=7) {
        const marks={boost:['#ffd76b','⚡'],coolant:['#76e8ff','◆'],blast:['#ff936c','✸'],supply:['#a4ed90','+']};
        const [color,symbol]=marks[power];
        rect('#101827',px+3,py+2,14,14);
        rect(color,px+3,py+2,14,1);
        ctx.fillStyle=color;
        ctx.font='11px sans-serif';
        ctx.textAlign='center';
        ctx.fillText(symbol,px+10,py+13);
      }
      if(z==='ruin' && !tunnel) rect('#af83a6',px+2,py+13,16,1);
    }
  }
  // Open a diagonal passage between consecutive cut tiles.
  for(let r=-2;r<=0;r++) {
    const from=s.trail[s.trail.length-2+r], to=s.trail[s.trail.length-1+r];
    if(from===undefined || to===undefined || from===to) continue;
    const middle=(r+3)*h+offset;
    for(let dy=-7;dy<=7;dy++) {
      const x=(8+from+(to-from)*(dy+7)/14)*w+10;
      rect('#101c28',x-4,middle+dy,8,2);
    }
  }
  if(s.row===0) {
    rect('#182332',35,23,62,29);rect('#39546a',39,27,54,22);
    rect('#82bcbc',46,32,7,6);rect('#82bcbc',62,32,7,6);rect('#efa65a',80,34,8,18);
    if(s.levels[4]) rect('#89decb',102,32,9,7);
    if(s.levels[5]) rect('#bd8cff',54,15,19,9);
    if(s.levels[6]) rect('#ffaf70',30,42,10,12);
  }
  const px=(s.x+8)*w+10+turn, py=origin*6;
  rect('#060c15',px-12,py-14,24,18);
  rect('#546777',px-12,py-4,24,7);rect('#142334',px-10,py-2,20,2);
  rect(s.levels[0]>4?'#98ddff':s.levels[0]>1?'#82e3bd':'#eab253',px-9,py-13,18,10);
  rect('#31506c',px-5,py-17,10,7);rect('#a8ecf3',px-3,py-16,6,3);
  rect('#f9e1a0',px+7,py-10,4,3);
  if(s.levels[3]>1) rect('#7be9ed',px-11,py-13,3,6);
  if(s.levels[1]>1) rect('#f37e60',px-10,py-10,4,6);
  for(let i=0;i<4;i++) rect(i%2?'#edf1dc':'#8b9aab',px-8+i*2,py+3+i*2,16-i*4,2);
  if(sparks) for(let i=0;i<7;i++) rect(i%2?'#ffbd68':'#fff3bc',px+(hash(i,s.row)*2-1)*sparks,py+12+hash(i,s.row,1)*sparks,2,2);
}
function animate(delta,explosion=false) {
  cancelAnimationFrame(frame);
  const start=performance.now();
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) {draw();return;}
  const step=now=>{
    const p=Math.min(1,(now-start)/220);
    draw(18*(1-p),-20*delta*(1-p),p<1?(explosion?28:6)+21*p:0);
    if(p<1) frame=requestAnimationFrame(step);
  };
  frame=requestAnimationFrame(step);
}

function node(tag, value, parent, css) {
  const element = document.createElement(tag);
  element.textContent = value;
  if(css) element.className=css;
  parent.appendChild(element);
  return element;
}
function action(parent,label,fn,disabled=false) {
  const button=node('button',label,parent);
  button.type='button';
  button.disabled=disabled;
  button.addEventListener('click',fn);
  return button;
}
function enterShaft() {
  if(s.row || !s.shaft) return;
  s.row=s.shaft;
  s.trail=[s.x];
  s.depth=Math.min(LIMIT,s.shaft*4);
  s.best=Math.max(s.best,s.depth);
  tell('昇降機で到着。未踏の層を掘り進もう。','Lift arrived. Drill into unexplored layers.');
  draw();refresh();
}
function renderPanel() {
  const panel=el('panel');
  panel.replaceChildren();
  if(tab==='base') {
    node('h2',tx('格納庫','Hangar'),panel);
    node('p',s.row?tx('設備を使うには地上へ帰還。','Surface to use hangar equipment.'):
      tx('6区画ごとに昇降機の行き先が増えます。','The lift unlocks every six rows.'),panel);
    if(s.shaft) action(panel,tx('昇降機で再出撃','Deploy by lift')+' · '+s.shaft*4+' m',enterShaft,!!s.row);
    slots.forEach((k,i)=>{
      const line=node('div','',panel,'upgrade');
      const detail=node('div',t(k)+' · Lv '+s.levels[i],line);
      node('small',benefits[i][en()?1:0],detail);
      action(line,s.levels[i]===30?'MAX':price(i)+' G',()=>upgrade(i),!!s.row||s.money<price(i)||s.levels[i]===30);
    });
    if(s.found[7] || s.found[8]) {
      const tools=node('div','',panel,'actions');
      if(s.found[7]) action(tools,name(7)+' · '+(s.relic?'ON':'OFF'),()=>{s.relic=!s.relic;refresh();});
      if(s.found[8]) action(tools,name(8)+' · '+(s.lens?'ON':'OFF'),()=>{s.lens=!s.lens;refresh();});
      node('p',tx('永久炉の欠片は発熱を抑え、探鉱レンズはレア鉱脈の発見率を上げます。','The core shard reduces heat and the survey lens improves rare mineral odds.'),panel);
    }
  } else if(tab==='book') {
    node('h2',t('book')+' · '+s.found.filter(Boolean).length+'/'+items.length,panel);
    items.forEach((item,i)=>{
      const entry=node('div',s.found[i]?name(i)+' × '+s.found[i]+' · '+t(item[5]):'???',panel,'entry');
      if(s.found[i]) entry.style.setProperty('--item',item[4]);
    });
  } else {
    node('h2',t('data'),panel);
    const stats=node('p','',panel);
    stats.id='statsText';
    node('p',tx('セーブと記録はブラウザ内に保存されます。コードで別端末に移せます。','Saves and play stats stay in this browser. Transfer progress using a save code.'),panel);
    const field=node('textarea','',panel);
    field.id='backup';
    field.setAttribute('aria-label',tx('セーブコード','Save code'));
    const buttons=node('div','',panel,'actions');
    action(buttons,tx('コードを表示','Show save code'),()=>{field.value=JSON.stringify(s);field.select();});
    action(buttons,tx('コードで上書き','Replace from code'),()=>{
      try {
        const candidate=parse(field.value);
        if(!window.confirm(tx('現在の進行を上書きしますか？','Replace your current progress?'))) return;
        auto=false;s=candidate;oldSaveUnreadable=false;lastTick=performance.now();
        tell('ロードしました。','Save loaded.');
        draw();refresh();
      } catch (_) {tell('セーブコードが無効です。','Invalid save code.');updateHUD();}
    });
    node('p',tx('プレイ記録の自動送信はありません。','Play statistics are not sent automatically.'),panel);
    if(feedbackRepo) {
      const feedback=node('a',tx('改善要望を投稿（公開）','Post public feedback'),panel);
      feedback.href='https://github.com/'+feedbackRepo+'/issues/new';
      feedback.target='_blank';feedback.rel='noopener noreferrer';
    }
    node('p',tx('BGMファイルを選ぶと、この端末で再生できます。','Choose a BGM file to play it on this device.'),panel);
    const pick=node('input','',panel);
    pick.type='file';pick.accept='audio/*';pick.setAttribute('aria-label','BGM');
    pick.addEventListener('change',()=>{
      if(!pick.files.length) return;
      if(audio) {audio.pause();URL.revokeObjectURL(audio.src);}
      audio=new Audio(URL.createObjectURL(pick.files[0]));
      audio.loop=true;
      audio.play().catch(()=>{tell('曲を再生できませんでした。','Could not play this audio.');updateHUD();});
    });
    action(panel,tx('BGM 停止・再生','Pause / resume BGM'),()=>{
      if(!audio) return;
      if(!audio.paused) audio.pause();
      else audio.play().catch(()=>{tell('曲を再生できませんでした。','Could not play this audio.');updateHUD();});
    });
    updateStats();
  }
}
function updateStats() {
  const line=el('statsText');
  if(line) line.textContent=tx('起動','Starts')+' '+s.starts+' · '+tx('操作中','Active')+' '+s.seconds+'s · '+tx('帰還','Runs')+' '+s.sold+
    (s.stop?' · '+tx('最後の停止要因 ','Last stop ')+t(s.stop):'');
}
function meter(id,value,max) {
  el(id).max=max;
  el(id).value=clamp(value,max);
  el(id+'Text').textContent=value+'/'+max;
}
const returnReview = document.createElement('dialog');
returnReview.id='return-review';
returnReview.setAttribute('aria-labelledby','return-title');
document.body.appendChild(returnReview);

function reviewReturn() {
  if(returnReview.open) return;
  if (window.KazuchiMetrics?.started) window.KazuchiMetrics.action('surface');
  auto=false;
  updateHUD();
  returnReview.replaceChildren();
  const title=node('h2',tx('採掘成果','Mining results'),returnReview);
  title.id='return-title';
  const {base,total} = cargoValue();
  if(s.bag.length) {
    const table=node('table','',returnReview);
    const heading=node('tr','',node('thead','',table));
    for(const label of [tx('発見物','Find'),tx('個数','Qty'),tx('単価','Unit price'),tx('小計','Subtotal')]) {
      node('th',label,heading).scope='col';
    }
    const body=node('tbody','',table);
    cargoCounts().forEach((count,i)=>{
      if(!count) return;
      const row=node('tr','',body);
      const unit=items[i][3];
      node('th',name(i),row).scope='row';
      for(const value of [String(count),unit+' G',unit*count+' G']) node('td',value,row);
    });
  } else {
    node('p',tx('売却できる積荷はありません。','There is no cargo to sell.'),returnReview);
  }
  if(total>base) node('p',tx('精錬ボーナス','Refinery bonus')+' +'+(total-base)+' G',returnReview);
  node('p',tx('売却合計','Total sale')+' · '+total+' G',returnReview);
  const buttons=node('div','',returnReview,'return-actions');
  action(buttons,tx('採掘に戻る','Keep mining'),()=>returnReview.close());
  const confirmButton=action(buttons,tx('売却して帰還','Sell & return'),()=>{
    if(!returnReview.open) return;
    returnReview.close();
    surface();
  });
  confirmButton.classList.add('primary');
  returnReview.showModal();
}

function updateLiveCargo() {
  el('live-cargo').hidden=s.bag.length===0;
  el('live-cargo-title').textContent=tx('今回の採掘','Current haul')+' · '+s.bag.length+tx('個',' finds');
  const list=el('live-cargo-list');
  list.replaceChildren();
  cargoCounts().forEach((count,i)=>{
    if(!count) return;
    const item=node('li',name(i)+' ×'+count,list);
    item.style.setProperty('--ore',items[i][4]);
  });
}

function updateHUD() {
  document.documentElement.lang=s.lang;
  el('lang').textContent=en()?'日本語':'EN';
  document.querySelectorAll('[data-t]').forEach(e=>{e.textContent=t(e.dataset.t);});
  el('depth').textContent=s.depth+' m';el('record').textContent=s.best+' m';el('credits').textContent=s.money+' G';
  el('zone').textContent=t(zone(s.x,s.row,s.depth));
  el('auto').textContent='AUTO '+(auto?'ON':'OFF');
  el('auto').setAttribute('aria-pressed',String(auto));
  meter('fuel',s.fuel,fuelMax());meter('load',s.bag.length,capacity());meter('heat',s.heat,heatMax());
  el('status').textContent=status()+(storageOK?'':tx(' 端末内セーブが使えません。',' Local storage is unavailable.'));
  updateLiveCargo();
  el('valuable').textContent=tx('高額優先','High value')+' '+(s.valuable?'ON':'OFF');
  el('valuable').setAttribute('aria-pressed',String(s.valuable));
  el('pickup-guide').textContent=s.boost?tx('ブースト残り '+s.boost+'区画','Boost: '+s.boost+' cuts left'):
    tx('⚡ ブースト　◆ 冷却水　✸ 範囲爆弾','⚡ Boost · ◆ Coolant · ✸ Area blast');
  el('mining-event').hidden=!s.event;
  const messages={
    boost:tx('⚡ ブースト獲得。次の6区画は低発熱、オート採掘も加速。','⚡ Boost collected. Six cuts with less heat and faster auto mining.'),
    coolant:tx('◆ 冷却水を回収。熱を最大10冷却。','◆ Coolant collected. Up to 10 heat removed.'),
    blast:tx('✸ 範囲爆弾を回収。その場で左右に爆発。','✸ Area bomb collected. It exploded on both sides.'),
    supply:tx('＋ 補給箱を回収。燃料を最大4補給。','+ Supply cache collected. Up to 4 fuel restored.')
  };
  el('mining-event').textContent=messages[s.event]||'';
  if(s.bag.length) el('home').textContent=t('home')+' · '+cargoValue().total+' G';
  updateStats();
}
function refresh(force=false) {
  save();
  updateHUD();
  if(tab!=='data'||force) renderPanel();
}
el('lang').addEventListener('click',()=>{s.lang=en()?'ja':'en';refresh(true);});
el('left').addEventListener('click',()=>drill(-1));
el('dig').addEventListener('click',()=>drill());
el('right').addEventListener('click',()=>drill(1));
el('home').addEventListener('click',reviewReturn);
let lastAuto=performance.now();
el('valuable').addEventListener('click',()=>{s.valuable=!s.valuable;refresh();});
el('auto').addEventListener('click',()=>{
  auto=!auto;
  if(auto) {lastAuto=performance.now();drill(autoDirection());}
  else refresh();
});
document.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',()=>{
  tab=button.dataset.tab;
  document.querySelectorAll('[data-tab]').forEach(e=>e.setAttribute('aria-pressed',String(e===button)));
  renderPanel();
}));
document.addEventListener('keydown',event=>{
  if(returnReview.open||event.altKey||event.ctrlKey||event.metaKey||event.repeat||event.target.matches('input,textarea,[contenteditable]')) return;
  const moves={ArrowLeft:-1,ArrowDown:0,ArrowRight:1};
  if(Object.prototype.hasOwnProperty.call(moves,event.key)) {event.preventDefault();drill(moves[event.key]);}
});
let lastActive=performance.now();
document.addEventListener('click',()=>{lastActive=performance.now();});
document.addEventListener('keydown',()=>{lastActive=performance.now();});
setInterval(()=>{
  if(document.hidden) return;
  const now=performance.now();
  if(now-lastTick>950) {
    lastTick=now;
    if(auto || now-lastActive<30000) {s.seconds++;updateStats();save();}
  }
  if(auto && now-lastAuto>=(s.boost?500:1000)) {
    lastAuto=now;
    drill(autoDirection());
  }
},250);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) {auto=false;save();updateHUD();}
  else {reward();lastTick=performance.now();refresh();}
});
draw();refresh(true);
