const langButton=document.querySelector('#lang');
const translated=[...document.querySelectorAll('[data-en]')];
translated.forEach(el=>el.dataset.es=el.textContent);
let lang='es';try{lang=localStorage.getItem('nero-lang')==='en'?'en':'es'}catch{}
function setLanguage(next){lang=next;document.documentElement.lang=lang;translated.forEach(el=>{const value=el.dataset[lang];if(el.hasAttribute('data-editorial')){const words=value.trim().split(/\s+/);if(words.length>1){const last=words.pop();el.textContent=words.join(' ')+' ';const accent=document.createElement('span');accent.className='editorial-accent';accent.textContent=last;el.append(accent);}else{el.textContent=value;}}else{el.textContent=value;}});langButton.textContent=lang==='es'?'EN':'ES';langButton.setAttribute('aria-label',lang==='es'?'English':'Español');document.querySelector('#menu').setAttribute('aria-label',lang==='es'?'Menú':'Menu');document.querySelectorAll('[data-cv]').forEach(a=>a.href='cv/Julio_Braganza_Executive_'+a.dataset.cv+'_'+lang.toUpperCase()+'.pdf');document.title='Julio Augusto Braganza | '+(lang==='es'?'Desarrollador de Software Junior':'Junior Software Developer');document.querySelector('meta[name=description]').content=lang==='es'?'Portfolio profesional de Julio Augusto Braganza. Disponible para trabajo remoto.':'Professional portfolio of Julio Augusto Braganza. Available for remote work.';try{localStorage.setItem('nero-lang',lang)}catch{}}
setLanguage(lang);langButton.addEventListener('click',()=>setLanguage(lang==='es'?'en':'es'));
const menu=document.querySelector('#menu'),nav=document.querySelector('#nav');menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open))});nav.addEventListener('click',()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false')});
const motion=matchMedia('(prefers-reduced-motion: reduce)');
if(!motion.matches && 'IntersectionObserver' in window){
 const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.08});
 document.querySelectorAll('.section h2,.section .lead,.tile,.tags,.email-address,#detalle img').forEach((el,i)=>{el.classList.add('reveal');el.style.setProperty('--delay',`${i%3*70}ms`);observer.observe(el)});
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.focus()}});

document.querySelectorAll('.tech-icons img').forEach(img=>{const hide=()=>img.hidden=true;img.addEventListener('error',hide);if(img.complete&&!img.naturalWidth)hide()});
