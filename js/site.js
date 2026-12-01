
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hdr = document.getElementById('hdr');
const SUB = document.body.classList.contains('sub');
// reveal
const io = new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('on');io.unobserve(e.target)}}),{threshold:.15,rootMargin:'0px 0px -8% 0px'});
document.querySelectorAll('.rv').forEach((el,i)=>{el.style.transitionDelay=(i%4*90)+'ms';io.observe(el)});
// statement word reveal
const st=document.getElementById('stmt');
let words=[];
if(st){st.innerHTML=st.textContent.split(' ').map(w=>`<span class="w">${w}</span>`).join(' ');words=[...st.querySelectorAll('.w')];}
// counters
const fmt=n=>n.toLocaleString('cs-CZ').replace(/ /g,' ');
const co=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;e.target.querySelectorAll('[data-n]').forEach(el=>{const N=+el.dataset.n,t0=performance.now();
 const s=t=>{const k=Math.min(1,(t-t0)/1800),v=1-Math.pow(1-k,4);el.textContent=fmt(Math.round(N*v/100)*100);if(k<1)requestAnimationFrame(s);else el.textContent=fmt(N)};requestAnimationFrame(s)});co.unobserve(e.target)}),{threshold:.4});
document.querySelectorAll('.nums').forEach(el=>co.observe(el));

const heroImg=document.getElementById('heroimg'),pars=[...document.querySelectorAll('[data-par]')];
function onScroll(){
  const y=scrollY,vh=innerHeight;
  hdr.classList.toggle('solid',y>40||SUB);
  if(!RM){if(heroImg)heroImg.style.transform=`scale(${1.15-Math.min(y/vh,1)*.1}) translateY(${y*.25}px)`;
    pars.forEach(el=>{const r=el.parentElement.getBoundingClientRect();const p=(r.top+r.height/2-vh/2)/vh;el.style.transform=`translateY(${-8+p*(+el.dataset.par)*-100}%)`});}
  // statement
  if(st){const sr=st.getBoundingClientRect();const sp=Math.min(1,Math.max(0,(vh*.85-sr.top)/(sr.height+vh*.35)));
  const lit=Math.round(sp*words.length);words.forEach((w,i)=>w.classList.toggle('on',i<lit));}
}
addEventListener('scroll',()=>requestAnimationFrame(onScroll),{passive:true});
addEventListener('resize',onScroll);onScroll();
