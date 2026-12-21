(()=>{
 const form=document.querySelector('#contact-form');if(!form)return;
 const status=document.querySelector('#contact-status'),submit=form.querySelector('button[type="submit"]');
 const challenge=document.querySelector('#contact-challenge');
 const strings={
 loading:['Preparando el formulario…','Preparing the form…'],
 ready:['Completá tus datos y enviá tu consulta.','Complete your details and send your inquiry.'],
 verify:['Completá la verificación de seguridad.','Complete the security verification.'],
 sending:['Enviando consulta…','Sending your inquiry…'],
 accepted:['¡Consulta enviada! Gracias por escribirme.','Inquiry sent! Thank you for contacting me.'],
 invalid:['Revisá los datos e intentá nuevamente.','Check your details and try again.'],
 challenge:['La verificación venció o no fue válida. Intentá nuevamente.','Verification expired or failed. Try again.'],
 limit:['El servicio alcanzó un límite temporal. Intentá más tarde o escribime por correo.','The service reached a temporary limit. Try later or email me.'],
 unavailable:['El envío no está disponible en este momento. Podés escribirme por correo abajo.','Sending is unavailable right now. You can email me below.'],
 provider:['No pude confirmar el envío. Conservé tu mensaje; podés intentar nuevamente o usar el correo.','The send could not be confirmed. Your message is preserved; retry or use email.']
 };
 let current='loading',token='',widget=null,busy=false,started=false;
 function say(code){current=strings[code]?code:'unavailable';status.textContent=strings[current][document.documentElement.lang==='en'?1:0]}
 function state(){submit.disabled=busy||!token}
 function reset(){token='';if(widget!==null)window.turnstile?.reset(widget);state()}
 const loadScript=()=>new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.onload=resolve;script.onerror=reject;document.head.append(script)});
 async function init(){if(started)return;started=true;say('loading');
  try{const r=await fetch('/api/contact-config',{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error();const cfg=await r.json();if(!cfg.siteKey)throw Error();await loadScript();
   widget=window.turnstile.render(challenge,{sitekey:cfg.siteKey,theme:'dark',size:challenge.clientWidth<300?'compact':'flexible',action:'contact',callback:v=>{token=v;state();if(['loading','verify','ready'].includes(current))say('ready')},'expired-callback':()=>{token='';state();if(!busy&&['loading','verify','ready'].includes(current))say('verify')},'error-callback':()=>{token='';state();if(!busy&&['loading','verify','ready'].includes(current))say('unavailable')}});say('verify');
  }catch{say('unavailable')}
 }
 if('IntersectionObserver'in window){const ob=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){ob.disconnect();init()}},{rootMargin:'200px'});ob.observe(form)}else init();
 form.addEventListener('focusin',init,{once:true});
 document.querySelector('#lang')?.addEventListener('click',()=>say(current));
 document.querySelectorAll('[data-service-choice]').forEach(a=>a.addEventListener('click',()=>{form.elements.service.value=a.dataset.serviceChoice;init()}));
 form.addEventListener('submit',async e=>{e.preventDefault();if(busy||!form.reportValidity())return;if(!token){say('verify');return}
  busy=true;state();say('sending');
  try{const body=Object.fromEntries(new FormData(form));body.token=token;const r=await fetch('/api/contact',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(22000)});const result=await r.json();if(r.ok&&result.code==='accepted'){form.reset();say('accepted')}else say(result.code||'provider')}catch{say('provider')}finally{busy=false;reset()}
 });
})();
