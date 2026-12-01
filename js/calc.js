
// KALKULAČKA VÝKUPU. Číslo pro WhatsApp (mezinárodní formát bez plus a mezer):
const WA_NUMBER='420777501656'; // Ondřej Vít
const GROUPS=[
 {t:'EUR paleta',d:'1200 × 800 mm, se značkou EUR nebo EPAL',r:[
  ['eur-a','EUR A, světlá','Světlé dřevo, celá a čistá',180,'eur-a'],
  ['eur-b','EUR B, tmavá','Tmavší dřevo, použitá, ale celá',120,'eur-b'],
  ['eur-x','EUR poškozená','Prasklé prkno nebo ulomený špalík',50,'eur-x']]},
 {t:'Standardní paleta',d:'1200 × 800 mm, bez značky EUR',r:[
  ['std-s','Silná','Nosnost 1 000 kg a víc',50,'std-s'],
  ['std-w','Slabá','Nosnost pod 1 000 kg',40,'std-w'],
  ['std-x','Poškozená','',20,'p1210-x']]},
 {t:'Paleta 1200 × 1000',d:'větší, takzvaná anglická',r:[
  ['p1210','Celá','',50,'p1210'],
  ['p1210-x','Poškozená','',20,'p1210-x']]},
 {t:'CP3',d:'1140 × 1140 mm',r:[
  ['cp3','Celá','',50,'cp3'],
  ['cp3-x','Poškozená','',20,'p1210-x']]},
 {t:'Čtvercové palety',d:'1100 × 1100, 1150 × 1150, 1000 × 1000 mm',r:[
  ['ctv','Celá','',50,'ctv'],
  ['ctv-x','Poškozená','',20,'p1210-x']]}
];
const kc=n=>n.toLocaleString('cs-CZ').replace(/\u00a0| /g,'\u00a0')+'\u00a0Kč';
const qty={};
const G=document.getElementById('groups');
G.innerHTML=GROUPS.map(g=>`<div class="grp rv"><h3>${g.t}<small>${g.d}</small></h3>`+g.r.map(([id,n,h,p,img])=>
 `<div class="crow" data-id="${id}"><img src="img/typ/${img}.webp" alt="${g.t}: ${n}" loading="lazy"><div class="nm"><b>${n}</b>${h?`<span>${h}</span>`:''}</div><div class="stp"><button type="button" data-d="-1" aria-label="Ubrat">−</button><input type="number" min="0" max="9999" value="0" inputmode="numeric" aria-label="Počet kusů: ${g.t}, ${n}"><button type="button" class="plus" data-d="1" aria-label="Přidat">+</button></div></div>`).join('')+'</div>').join('');
const FLAT=GROUPS.flatMap(g=>g.r.map(r=>({id:r[0],name:g.t==='EUR paleta'?r[1]:g.t+', '+r[1].toLowerCase(),price:r[3]})));
let shown=0;
function calc(){
  let tot=0,cnt=0;const L=[];
  FLAT.forEach(f=>{const q=qty[f.id]||0;if(q){tot+=q*f.price;cnt+=q;L.push([q,f.name,q*f.price])}});
  document.getElementById('lines').innerHTML=L.map(l=>`<li><span>${l[1]}</span><b>${l[0]}×</b></li>`).join('');
  const ks=cnt===1?'kus':cnt<5&&cnt>0?'kusy':'kusů';
  document.getElementById('cnt').textContent=cnt?`${cnt} ${ks}`:'Zatím nic nenaklikáno';
  window.__calc={qty:Object.assign({},qty),total:tot,count:cnt};dispatchEvent(new Event('calcchange'));
  document.getElementById('sum').classList.toggle('on',cnt>0);
  document.getElementById('cbar').classList.toggle('on',cnt>0);
  document.body.classList.toggle('hascalc',cnt>0);
  document.getElementById('cbtot').textContent=kc(tot);
  document.getElementById('cbcnt').textContent=`${cnt} ${ks}`;
  const el=document.getElementById('tot'),from=shown,t0=performance.now();shown=tot;
  const step=t=>{const k=Math.min(1,(t-t0)/350);el.textContent=kc(Math.round(from+(tot-from)*(1-Math.pow(1-k,3))));if(k<1)requestAnimationFrame(step)};
  if(typeof RM!=='undefined'&&RM)el.textContent=kc(tot);else requestAnimationFrame(step);
  if(cnt){
    const msg='Dobrý den, chci prodat palety:\n'+L.map(l=>`- ${l[0]}× ${l[1]}`).join('\n')+`\nCelkem ${cnt} ${ks}, podle kalkulačky ${tot.toLocaleString('cs-CZ')} Kč.`;
    const url='https://wa.me/'+WA_NUMBER+'?text='+encodeURIComponent(msg);
    document.getElementById('walink').href=url;document.getElementById('cbwa').href=url;
    const q=qrcode(0,'L');q.addData(url);q.make();
    document.getElementById('qr').innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true});
  }
  else{const u='https://wa.me/'+WA_NUMBER;document.getElementById('walink').href=u;document.getElementById('cbwa').href=u;}
}
G.addEventListener('click',e=>{const b=e.target.closest('button[data-d]');if(!b)return;const row=b.closest('.crow'),inp=row.querySelector('input');
  inp.value=Math.max(0,Math.min(9999,(+inp.value||0)+(+b.dataset.d)));inp.dispatchEvent(new Event('input',{bubbles:true}))});
G.addEventListener('input',e=>{if(e.target.tagName!=='INPUT')return;const row=e.target.closest('.crow');const v=Math.max(0,Math.min(9999,Math.floor(+e.target.value||0)));
  qty[row.dataset.id]=v;row.classList.toggle('has',v>0);calc()});
G.addEventListener('focusin',e=>{if(e.target.tagName==='INPUT')e.target.select()});
G.addEventListener('focusout',e=>{if(e.target.tagName==='INPUT')e.target.value=qty[e.target.closest('.crow').dataset.id]||0});
