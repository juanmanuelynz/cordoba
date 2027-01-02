const $=id=>document.getElementById(id);
const h=(tag,props={},...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(v==null||v===false)continue;if(k==='on')for(const[n,f]of Object.entries(v))e.addEventListener(n,f);else if(k==='cls')e.className=v;else e.setAttribute(k,v===true?'':v)}for(const c of kids.flat())if(c!=null&&c!==false)e.append(c);return e};
const svg=(d,sw=2.2)=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');const p=document.createElementNS('http://www.w3.org/2000/svg','path');for(const[k,v]of Object.entries({d,fill:'none',stroke:'currentColor','stroke-width':sw,'stroke-linecap':'round','stroke-linejoin':'round'}))p.setAttribute(k,v);s.append(p);return s};
const PEN='M4 20l1-4L16 5l3 3L8 19z',CHECK='M5 12.5l4.5 4.5L19 7',SOS='M12 4l9.500 16h-19zM12 10v4.500M12 17.300v.1',DOWN='M7 10l5 5 5-5',FUEL='M4.500 20V6a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v14M3 20h12M7 8h4M13.500 12h1.500a1.500 1.500 0 0 1 1.500 1.500V16a1.600 1.600 0 0 0 3.200 0V9.500L17 6.800',CAR='M4 16v-3.500l2-5.500h12l2 5.500V16zM4 12.500h16M6.500 16v2M17.500 16v2M7.500 14.300h.1M16.400 14.300h.1';
const store={get(k,d){try{return localStorage.getItem(k)??d}catch{return d}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const DAYS=['dom','lun','mar','mié','jue','vie','sáb'],MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const day=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s||'');return m?new Date(+m[1],m[2]-1,+m[3]):null};
const today=()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate())};
const diff=(a,b)=>Math.round((a-b)/864e5);
const long=s=>{const d=day(s);return d?`${DAYS[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}`:''};
const range=(a,b)=>{const x=day(a),y=day(b);if(!x||!y)return'';return x.getMonth()===y.getMonth()?`${x.getDate()} al ${y.getDate()} de ${MES[y.getMonth()]}`:`${x.getDate()} de ${MES[x.getMonth()]} al ${y.getDate()} de ${MES[y.getMonth()]}`};
const num=v=>{const n=typeof v==='number'?v:+String(v??'').trim().replace(/[.,]\d{1,2}$/,'').replace(/[^\d]/g,'');return Number.isFinite(n)?n:0};
const cash=n=>'$'+Math.round(n).toLocaleString('es-AR');
const str=v=>v==null?'':String(v);
const CATS=['Bebé y chicos','Cocina','Agua y sol','Juegos y música','Salud','Otros'],PAP='Papeles y auto';
/* lugares: el tipo dice en qué parte de Cerca aparece */
const KINDS={salud:['Guardia o médico','Farmacia','Urgencias'],hacer:['Río y pileta','Paseo','Si llueve'],nafta:['Nafta']},HOW={'Guardia o médico':'Guardias y médicos',Farmacia:'Farmacias',Urgencias:'Otros teléfonos',Paseo:'Paseos',Nafta:'Dónde cargar'};
/* una pregunta abierta se contesta con un dato, no con tienen o no tienen */
const abierta=x=>/[¿?]/.test(x.q||''),ABI=[['','Sin preguntar'],['ask','Pregunté'],['yes','Contestaron']];
const STATES=[['','Sin preguntar'],['ask','Pregunté'],['yes','Tienen'],['no','No tienen']];

/* estado: una colección por tipo de cosa */
const NAMES=['meta','legs','stays','stops','items','asks','money','todos','notes','car','places','spend'];
const S=Object.fromEntries(NAMES.map(n=>[n,[]])),got=new Set();
let version='',syncedAt=0,tab='viaje',onlyLeft=store.get('viaje-falta','')==='1',opened=new Set(),draft=null;
const sorted=n=>[...S[n]].sort((a,b)=>num(a.o)-num(b.o)||(a.id<b.id?-1:1));
const find=(n,id)=>S[n].find(x=>x.id===id);

/* guardado: cada cambio va primero a una cola en este teléfono y de ahí al servidor, en orden.
   La app siempre muestra la última copia más la cola, así funciona igual sin señal. */
const RAW=Object.fromEntries(NAMES.map(n=>[n,[]]));
const json=(k,d)=>{try{return JSON.parse(store.get(k,''))??d}catch{return d}};
let box=json('viaje-cola',[]),busy=null,noNet=false;
const mix=n=>{const m=new Map(RAW[n].map(x=>[x.id,x]));for(const w of box){if(w.n!==n)continue;if(w.op==='delete')m.delete(w.id);else if(w.op==='set')m.set(w.id,{...w.data,id:w.id});else if(m.has(w.id))m.set(w.id,{...m.get(w.id),...w.data})}S[n]=[...m.values()]};
const keep=()=>store.set('viaje-cola',JSON.stringify(box));
const wire=()=>{const k=box.length,off=navigator.onLine===false||noNet;
 msg(!off?'':k?`Sin señal. ${k===1?'Hay 1 cambio guardado':`Hay ${k} cambios guardados`} en este teléfono y se ${k===1?'manda':'mandan'} cuando vuelva.`:'Sin señal. Podés seguir usando la app.')};
const api=(path,opt={})=>fetch(path,{...opt,signal:AbortSignal.timeout(20000),headers:opt.method?{'Content-Type':'application/json','X-Viaje':'1'}:{}});
const adopt=d=>{if(d.docs){for(const n of NAMES)RAW[n]=[];for(const[n,id,data]of d.docs)RAW[n]?.push({...data,id})}
 version=d.v;syncedAt=Date.now();NAMES.forEach(n=>{got.add(n);mix(n)});store.set('viaje-copia',JSON.stringify({v:version,at:syncedAt,raw:RAW}));soon()};
/* una sola vuelta por vez: manda la cola y trae lo nuevo */
const sync=()=>busy??=(async()=>{const was=noNet;let sent=0;
 try{do{const part=box.slice(0,100),r=part.length?await api('/api/sync',{method:'POST',body:JSON.stringify({ops:part})}):await api('/api/sync?v='+encodeURIComponent(version));
   if(r.status===401){askPin();return}
   if(r.status===400&&part.length){box.splice(0,part.length);keep();say('Algunos cambios no se pudieron guardar.');continue}
   if(!r.ok)throw 0;
   const d=await r.json();noNet=false;
   if(part.length){box.splice(0,part.length);keep();sent+=part.length;if(d.bad)say('Algunos cambios no se pudieron guardar.')}
   if(!d.same||part.length)adopt(d);else{syncedAt=Date.now();NAMES.forEach(n=>got.add(n));soon()}
  }while(box.length);
  if(was&&sent)say('Volvió la señal y se mandaron los cambios.')}
 catch{noNet=true}finally{busy=null;wire()}})();
setInterval(()=>{if(!document.hidden&&$('login').hidden)sync()},8000);

const say=(t,undo,label='Deshacer')=>{const T=$('toast');T.firstElementChild.textContent=t;const b=T.lastElementChild;b.hidden=!undo;b.textContent=label;b.onclick=()=>{T.hidden=true;undo?.()};T.hidden=false;clearTimeout(say.t);say.t=setTimeout(()=>T.hidden=true,undo?9000:3500)};
const save=(n,id,op,data)=>{box.push({n,id,op,data});keep();mix(n);soon();sync();return Promise.resolve(true)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const create=(n,data)=>save(n,uid(),'set',{o:Date.now(),...data});
const patch=(n,id,data)=>save(n,id,'update',data);
const remove=(n,x)=>{const{id,...body}=x;save(n,id,'delete').then(ok=>ok&&say('Borrado.',()=>save(n,id,'set',body)))};
const copy=async(t,ok)=>{try{await navigator.clipboard.writeText(t);say(ok)}catch{sheetText(t)}};

/* mapas */
const enc=encodeURIComponent;
const pt=p=>p.lat&&p.lng?`${p.lat},${p.lng}`:str(p.q||p.name);
const placeUrl=p=>`https://www.google.com/maps/search/?api=1&query=${enc(p.pid?str(p.name):pt(p))}${p.pid?'&query_place_id='+enc(p.pid):''}`;
/* con una opción elegida, la ruta pasa por ella además de las paradas ya sumadas */
const routeUrl=(l,op)=>{const a=l.a||{},b=l.b||{},w=stopsOf(l.id).filter(s=>s===op||s.on&&!s.elegir).slice(0,3);
 let u='https://www.google.com/maps/dir/?api=1&travelmode=driving';
 if(a.lat){u+='&origin='+enc(pt(a));if(a.pid)u+='&origin_place_id='+enc(a.pid)}
 u+='&destination='+enc(pt(b));if(b.pid)u+='&destination_place_id='+enc(b.pid);
 if(w.length){u+='&waypoints='+enc(w.map(pt).join('|'));if(w.every(s=>s.pid))u+='&waypoint_place_ids='+enc(w.map(s=>s.pid).join('|'))}
 return u};
/* desde el alojamiento hasta un lugar: Maps muestra los kilómetros y el tiempo por la ruta */
const desde=(x,p)=>{let u='https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+enc(pt(x));if(x.pid)u+='&origin_place_id='+enc(x.pid);u+='&destination='+enc(pt(p));if(p.pid)u+='&destination_place_id='+enc(p.pid);return u};
const stopsOf=at=>sorted('stops').filter(s=>s.at===at);
const link=(href,t,cls)=>h('a',{href,target:'_blank',rel:'noopener',cls},t);

/* formulario único para editar cualquier cosa */
const F={
 items:{t:'Cosa para llevar',f:[['text','Qué es'],['cat','Grupo',[...CATS,PAP]],['who','Quién se ocupa','who'],['note','Detalle','area']]},
 todos:{t:'Pendiente',f:[['text','Qué hay que hacer'],['who','Quién se ocupa','who']]},
 notes:{t:'Nota',f:[['title','Título'],['text','Texto','area']]},
 stops:{t:'Lugar para parar',f:[['name','Nombre'],['q','Dirección o ciudad, para encontrarlo en Maps'],['note','Detalle','area'],['on','Sumarlo a la ruta','check']]},
 elegir:{c:'stops',t:'Opción para parar',f:[['name','Nombre'],['q','Dirección o ciudad, para encontrarlo en Maps'],['time','Cuánto se tarda'],['note','Detalle','area']]},
 opts:{c:'stops',t:'Opción para dormir',f:[['name','Nombre'],['q','Dirección o ciudad, para encontrarlo en Maps'],['note','Detalle','area'],['on','Es la que más nos gusta','check']]},
 stays:{t:'Alojamiento',f:[['name','Nombre'],['town','Localidad'],['q','Dirección, para encontrarlo en Maps'],['dir','Dirección, como nos la pasaron'],['from','Llegada','date'],['to','Salida','date'],['inT','A qué hora entramos'],['outT','Hasta qué hora podemos salir'],['contacto','Con quién hablamos'],['tel','Teléfonos'],['wa','WhatsApp'],['llave','Cómo se entra','area'],['pago','Qué falta pagar y cómo','area'],['info','Detalle','area']]},
 legs:{t:'Tramo',f:[['date','Día','date'],['title','De dónde a dónde'],['km','Kilómetros','num'],['via','Por dónde','area']]},
 asks:{t:'Pregunta',f:[['q','Qué preguntamos (con signos de pregunta si es un dato, como un horario)'],['ans','Qué contestaron','area']]},
 money:{t:'Pago',f:[['name','Qué es'],['total','Monto total','num'],['paid','Ya pagado','num'],['when','Cuándo se paga'],['how','Cómo'],['note','Detalle','area'],['est','Es un monto estimado','check'],['open','Todavía sin reservar','check']]},
 rubro:{c:'money',t:'Rubro',f:[['name','Cómo se llama']]},
 places:{t:'Lugar',f:[['name','Nombre'],['k','Qué es',Object.values(KINDS).flat()],['q','Dirección o ciudad, para encontrarlo en Maps'],['tel','Teléfonos, separados por /'],['wa','WhatsApp'],['hs','Horario'],['note','Detalle','area'],['chk','Qué falta confirmar','area']]},
 spend:{t:'Gasto',f:[['amt','Cuánto','num'],['cat','En qué','cat'],['who','Quién pagó','who'],['date','Día','date'],['note','Detalle']]},
 meta:{t:'Efectivo para llevar',f:[['cash','Monto','num'],['cashNote','Detalle','area']]}};
const edit=(kind,x,base={},d)=>{const c=F[kind],n=c.c||kind,form=$('shform');
 draft={kind,id:x?.id||null,base,v:d||null};
 const field=([k,l,type])=>{const v=d?d[k]:x?x[k]:base[k],id='f-'+k;let e;
  if(type==='check'){e=h('input',{type:'checkbox',id,name:k});e.checked=!!v;return h('label',{cls:'ck'},e,l)}
  if(type==='who')type=['',...(find('meta','trip')?.people||[])];
  if(type==='cat')type=rubros();
  if(Array.isArray(type)){e=h('select',{id,name:k},type.map(o=>Array.isArray(o)?h('option',{value:o[0]},o[1]):h('option',{value:o},o||(n==='spend'?'Sin anotar':'Cualquiera'))));e.value=str(v)}
  else if(type==='area'){e=h('textarea',{id,name:k});e.value=str(v)}
  else{e=h('input',{id,name:k,type:type==='date'?'date':'text',inputmode:type==='num'?'numeric':null,autocomplete:'off'});e.value=type==='num'&&v!==undefined&&v!==''?num(v).toLocaleString('es-AR'):str(v)}
  return h('label',{},l,e)};
 form.replaceChildren(h('h2',{id:'sh-t'},x||kind==='meta'?`Editar: ${c.t.toLowerCase()}`:c.t),...c.f.map(field),
  h('div',{cls:'row'},h('button',{cls:'btn'},'Guardar'),h('button',{cls:'btn alt',type:'button',on:{click:shut}},'Cancelar'),
   x&&!['meta','legs'].includes(kind)&&h('button',{cls:'btn bad',type:'button',on:{click:()=>{shut();remove(n,x)}}},'Borrar')));
 const read=()=>Object.fromEntries(c.f.map(([k,,t])=>{const e=form.elements[k];return[k,t==='check'?e.checked:t==='num'?num(e.value):e.value.trim()]}));
 form.oninput=()=>{draft.v=read()};
 form.onsubmit=async ev=>{ev.preventDefault();const v=read(),k0=c.f[0][0];if(kind!=='meta'&&!v[k0]){form.elements[k0].focus();say('Falta completar el primer dato.');return}
  /* si cambia el nombre de un lugar, el punto viejo del mapa ya no sirve */
  if(x&&['stops','stays','places'].includes(n)&&(v.name!==str(x.name)||v.q!==str(x.q))){v.pid='';v.lat='';v.lng=''}
  if(x&&n==='items')v.doubt='';
  const ok=x?await patch(n,x.id,v):await create(n,{...base,...v});if(ok)shut()};
 if(!$('sheet').open)$('sheet').showModal()};
const shut=()=>{draft=null;$('sheet').close()};
$('sheet').addEventListener('close',()=>{draft=null});
$('sheet').addEventListener('click',e=>{if(e.target===$('sheet')&&!draft?.v)shut()});
const sheetText=t=>{const a=h('textarea',{readonly:true,style:'min-height:50vh','aria-label':'Texto para copiar'});a.value=t;$('shform').replaceChildren(h('h2',{id:'sh-t'},'Copiá este texto'),a,h('button',{cls:'btn',type:'button',on:{click:shut}},'Listo'));$('shform').onsubmit=e=>e.preventDefault();$('sheet').showModal();a.select()};

const tick=(x,n,label)=>h('button',{cls:'tick',id:'k-'+x.id,role:'checkbox','aria-checked':String(!!x.done),'aria-label':label,on:{click:()=>patch(n,x.id,{done:!x.done})}},h('i',{},svg(CHECK,3)));
const pen=(kind,x,label)=>h('button',{cls:'edit',id:'e-'+x.id,'aria-label':'Editar '+label,on:{click:()=>edit(kind,x)}},svg(PEN));
const wait=n=>h('p',{cls:'empty'},got.has(n)?'Todavía no hay nada acá.':'Cargando…');

/* fotos: la dirección viene con los datos; el teléfono las guarda para verlas sin señal */
const okImg=u=>/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(u||'');
const photo=(x,w)=>okImg(x.img)?h('img',{src:str(x.img).replace(/\/\d+px-/,`/${w}px-`),alt:'',loading:'lazy',style:x.pos?`object-position:${/^[\d% ]+$/.test(x.pos)?x.pos:'50% 50%'}`:null,on:{error:e=>e.target.remove()}}):null;
/* deja todas las fotos guardadas, también las que todavía no se vieron */
let fotos='';
const guardar=async()=>{const u=[document.querySelector('.hero img')?.src,...sorted('stays').filter(x=>okImg(x.img)).flatMap(x=>[330,960].map(w=>str(x.img).replace(/\/\d+px-/,`/${w}px-`)))].filter(Boolean),k=u.join();
 if(k===fotos||noNet||!window.caches)return;fotos=k;
 try{const c=await caches.open('viaje-fotos');
  for(const r of await c.keys())if(!u.includes(r.url))await c.delete(r);
  for(const x of u)if(!await c.match(x)){const r=await fetch(x,{mode:'cors',credentials:'omit'});if(r.ok)await c.put(x,r)}}catch{fotos=''}};
/* papeles del auto: el servidor los da solo con la sesión y quedan guardados en este teléfono */
const papel=f=>`/papel/${f.id}/${f.v}`,urls=new Map();let papeles='',carKey='';
const bajar=async f=>{const c=await caches.open('viaje-papeles'),hit=await c.match(papel(f));if(hit)return hit;
 const r=await api('/api/file?id='+enc(f.id));if(!r.ok)throw 0;await c.put(papel(f),r.clone());return r};
const verUrl=async f=>{const k=papel(f);if(!urls.has(k))urls.set(k,URL.createObjectURL(await(await bajar(f)).blob()));return urls.get(k)};
const guardarPapeles=async()=>{const l=[...S.car,...S.stays].flatMap(x=>x.files||[]).filter(f=>f.v),k=l.map(papel).join();if(!k||k===papeles||noNet||!window.caches)return;papeles=k;
 try{for(const f of l)await bajar(f);const c=await caches.open('viaje-papeles');for(const r of await c.keys())if(!l.some(f=>new URL(r.url).pathname===papel(f)))await c.delete(r);carKey='';soon()}catch{papeles=''}};
const subir=async(x,f,file)=>{try{let b=file;
  if(b.size>15e5||!/^image\/(jpeg|png|webp)$/.test(b.type)){const m=await createImageBitmap(b),z=Math.min(1,2600/Math.max(m.width,m.height)),c=h('canvas',{width:Math.round(m.width*z),height:Math.round(m.height*z)});c.getContext('2d').drawImage(m,0,0,c.width,c.height);b=await new Promise(r=>c.toBlob(r,'image/jpeg',.86))}
  const b64=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(b)});
  const r=await api('/api/file',{method:'POST',body:JSON.stringify({id:f.id,mime:b.type,b64})});if(!r.ok)throw 0;const{v}=await r.json();
  const now=find('car',x.id);await patch('car',x.id,{files:now.files.map(y=>y.id===f.id?{...y,v}:y)});say('Imagen guardada.')}catch{say('No se pudo subir. Hace falta internet y una imagen.')}};
const abrir=async f=>{try{$('ver-i').src=await verUrl(f)}catch{return say('Esta imagen todavía no está en el teléfono. Abrila una vez con internet.')}$('ver-t').textContent=str(f.t);$('ver-i').alt=str(f.t);$('ver').classList.remove('big');$('ver').showModal()};
$('ver-x').onclick=()=>$('ver').close();
$('ver-i').onclick=e=>{const b=$('ver-i').parentElement,r=$('ver-i').getBoundingClientRect(),px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height,big=$('ver').classList.toggle('big');if(big){b.scrollLeft=px*b.scrollWidth-b.clientWidth/2;b.scrollTop=py*b.scrollHeight-b.clientHeight/2}};
const dig=s=>str(s).replace(/[^\d+]/g,'');
const contact=a=>a.k==='tel'?'tel:'+dig(a.n):a.k==='sms'?`sms:${dig(a.n)}?&body=${enc(str(a.txt))}`:`https://wa.me/${dig(a.n).replace('+','')}`;
/* "Farmacia 03544 123456 / 911" da un botón por teléfono */
const phones=(t,l='Llamar')=>str(t).split(/\s*[\/\n]\s*/).map(p=>/^(.*?)[\s:]*([+(\d][\d\s()-]*)$/.exec(p.trim())).filter(Boolean).map(m=>h('a',{cls:'btn alt',href:'tel:'+dig(m[2])},h('span',{},m[1]||l),h('small',{},m[2])));
const waBtn=w=>dig(w).length>7?h('a',{cls:'btn alt',href:`https://wa.me/${dig(w).replace('+','')}`,target:'_blank',rel:'noopener'},h('span',{},'WhatsApp'),h('small',{},str(w))):null;
const calls=(x,l)=>{const b=[...phones(x.tel,l),waBtn(x.wa)].filter(Boolean);return b.length?h('div',{cls:'calls'},b):null};
/* dónde estamos: el alojamiento de hoy, y si no el próximo */
const real=()=>sorted('stays').filter(x=>!x.open).sort((a,b)=>str(a.from)<str(b.from)?-1:1);
const aca=()=>{const t=today(),l=real();return l.find(x=>day(x.from)<=t&&t<day(x.to))||l.find(x=>day(x.to)>=t)||l.at(-1)};
const cerca=(at,k)=>sorted('places').filter(p=>p.at===at&&(!k||p.k===k));
let where='',what='salud';
const ver=(at,k)=>{where=at;what=k;pos.cerca=0;go('cerca');$('scroll').scrollTop=0};
const lugar=p=>h('li',{cls:'place'},h('div',{cls:'hd'},h('h3',{},str(p.name)),pen('places',p,str(p.name))),
 (p.dist||p.hs)&&h('small',{},cap([p.dist,p.hs].filter(Boolean).join('. '))),
 p.ok&&h('p',{cls:'ok'},str(p.ok)),p.chk&&h('p',{cls:'chk'},str(p.chk)),p.note&&h('p',{},str(p.note)),calls(p),
 (p.pid||p.q||p.lat)&&h('div',{cls:'acts'},link(placeUrl(p),'Ver en Maps'),find('stays',p.at)&&link(desde(find('stays',p.at),p),'Distancia por ruta')),p.src&&h('small',{cls:'src'},'Fuente: '+str(p.src)));
/* lo fijo es lo que hay que pagar sí o sí; lo demás son rubros, donde solo se suman los gastos */
const fijo=x=>x.g==='dormir'||x.g==='fijo';
const rubros=()=>[...sorted('money').filter(x=>!fijo(x)).map(x=>[x.id,str(x.name)]),['','Otra cosa']];
const gastado=id=>{const R=rubros().map(z=>z[0]);return S.spend.reduce((a,x)=>a+((R.includes(str(x.cat))?str(x.cat):'')===id?num(x.amt):0),0)};
const hoy=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
let selKey='';
const R={
cerca(){
 const l=real(),x=l.find(s=>s.id===where)||aca();if(!x){$('cerca').replaceChildren(wait('stays'));return}
 $('c-t').textContent='Cerca de '+str(x.town);$('c-sum').textContent=cap(range(x.from,x.to));
 const W=$('c-where'),left=W.scrollLeft;W.replaceChildren(...l.map(s=>h('button',{type:'button',id:'cw-'+s.id,'aria-pressed':String(s===x),on:{click:()=>{where=s.id;paint()}}},str(s.town))));W.scrollLeft=left;
 $('c-what').replaceChildren(...[['salud','Salud'],['hacer','Qué hacer'],['nafta','Nafta']].map(([k,t])=>h('button',{type:'button',id:'ck-'+k,'aria-pressed':String(k===what),on:{click:()=>{what=k;paint()}}},t)));
 const out=[];
 if(what==='salud')out.push(h('button',{cls:'go',id:'c-911',on:{click:()=>go('auto')}},'Números de emergencia y seguro del auto'));
 for(const k of KINDS[what]){const g=cerca(x.id,k);if(!g.length)continue;out.push(h('div',{cls:'cat'},h('h2',{},HOW[k]||k)),h('ul',{cls:'places'},g.map(lugar)));
  if(k==='Río y pileta')for(const a of sorted('places').filter(p=>p.k==='Aviso'))out.push(h('div',{cls:'aviso'},h('h3',{},str(a.name)),h('ul',{cls:'dots'},str(a.note).split('\n').filter(Boolean).map(t=>h('li',{},t))),a.src&&h('small',{},'Fuente: '+str(a.src))))}
 if(!out.some(e=>e.className==='places'))out.push(wait('places'));
 out.push(h('button',{cls:'btn alt',id:'c-add',style:'margin-top:16px',on:{click:()=>edit('places',null,{at:x.id,k:KINDS[what][0]})}},'Sumar un lugar'),h('p',{cls:'s',style:'margin-top:14px'},`Distancia por ruta abre Maps con los kilómetros y el tiempo desde ${x.pid?'el alojamiento':'el centro del pueblo'}. Donde ya hay una distancia escrita es en línea recta, dentro del pueblo.`));
 $('cerca').replaceChildren(...out)},
papeles(){
 const l=sorted('items').filter(x=>x.cat===PAP),n=l.filter(x=>x.done).length;
 $('papsum').textContent=l.length?n===l.length?'Está todo listo':`${n} de ${l.length} listos`:'';$('papbar').style.width=(l.length?n/l.length*100:0)+'%';
 const fila=x=>h('li',{cls:x.done?'done':''},tick(x,'items',str(x.text)),h('div',{cls:'txt'},h('span',{},str(x.text)),x.who&&h('b',{cls:'tag'},str(x.who)),x.note&&h('div',{},h('small',{},str(x.note)))),pen('items',x,str(x.text)));
 $('papeles').replaceChildren(h('div',{style:'margin-top:20px'},l.length?h('ul',{cls:'list'},l.map(fila)):wait('items')),h('div',{cls:'row',style:'margin-top:14px'},h('button',{cls:'btn alt',id:'p-add',on:{click:()=>edit('items',null,{cat:PAP,done:false})}},'Sumar algo')),...sorted('places').filter(p=>p.k==='Fuente papeles').map(p=>h('p',{cls:'s',style:'margin-top:14px'},str(p.note))))},
gastos(){
 const cats=rubros(),ppl=find('meta','trip')?.people||[],k=JSON.stringify([cats,ppl]);
 if(k!==selKey){selKey=k;const c=$('g-cat').value||store.get('viaje-rubro',''),b=$('g-by').value||store.get('viaje-quien','');
  $('g-cat').replaceChildren(...cats.map(([v,t])=>h('option',{value:v},t)));$('g-cat').value=cats.some(z=>z[0]===c)?c:cats[0][0];
  $('g-by').replaceChildren(...[...ppl,''].map(p=>h('option',{value:p},p||'Sin anotar')));$('g-by').value=ppl.includes(b)?b:''}
 const l=[...S.spend].sort((a,b)=>str(a.date)===str(b.date)?num(b.o)-num(a.o):str(a.date)<str(b.date)?1:-1),sum=q=>q.reduce((a,x)=>a+num(x.amt),0),t=hoy();
 $('g-tot').textContent=cash(sum(l));$('g-day').textContent=cash(sum(l.filter(x=>x.date===t)));
 $('g-who').textContent=ppl.map(p=>[p,sum(l.filter(x=>x.who===p))]).filter(x=>x[1]).map(([p,n])=>`${p} pagó ${cash(n)}`).join(', ');
 const out=[],G=cats.map(([id,t])=>[id,t,gastado(id)]).filter(x=>x[2]).sort((a,b)=>b[2]-a[2]);
 if(G.length)out.push(h('div',{cls:'cat'},h('h2',{},'Por rubro')),h('div',{cls:'mons'},G.map(([id,t,n])=>h(id?'button':'div',{cls:'mon',id:'r-'+id,'aria-label':id?`Editar rubro: ${t}, ${cash(n)}`:null,on:id?{click:()=>edit('rubro',find('money',id))}:{}},h('div',{cls:'hd'},h('span',{},t),h('span',{},cash(n))),h('div',{cls:'b full'},h('i',{style:`width:${n/G[0][2]*100}%`}))))));
 const name=id=>cats.find(z=>z[0]===str(id))?.[1]||'Otra cosa';let d0;
 out.push(h('div',{cls:'cat'},h('h2',{},'Lo que fuimos gastando')));
 if(!l.length)out.push(h('p',{cls:'empty',style:'padding-top:0'},'Todavía no anotaron ningún gasto.'));
 for(const x of l){if(x.date!==d0){d0=x.date;out.push(h('div',{cls:'dia'},h('h3',{},x.date===t?'Hoy':cap(long(x.date))||'Sin fecha'),h('small',{},cash(sum(l.filter(y=>y.date===x.date))))),h('ul',{cls:'list gl'}))}
  out.at(-1).append(h('li',{},h('div',{cls:'txt'},h('span',{},x.note?str(x.note):name(x.cat)),h('div',{},h('small',{},[x.note&&name(x.cat),x.who&&'pagó '+str(x.who)].filter(Boolean).join(', ')))),h('b',{},cash(num(x.amt))),pen('spend',x,`gasto de ${cash(num(x.amt))}`)))}
 out.push(h('button',{cls:'btn alt',id:'addrubro',style:'margin-top:16px',on:{click:()=>edit('rubro',null,{g:'otro',total:0,paid:0})}},'Sumar un rubro'));
 $('gastos').replaceChildren(...out)},
auto(){
 /* se vuelve a dibujar solo si cambió algo, para no cortar la elección de una imagen */
 const l=sorted('car'),a=aca(),g=a?cerca(a.id,'Guardia o médico'):[],k=JSON.stringify([l,a?.id,g]);if(k===carKey)return;carKey=k;$('carsum').textContent=str(l.find(x=>x.sub)?.sub);
 const salud=g.length?h('div',{cls:'block'},h('h2',{},'Médico cerca de '+str(a.town)),h('ul',{cls:'meds'},g.map(p=>h('li',{},h('h3',{},str(p.name)),(p.dist||p.hs)&&h('small',{},cap([p.dist,p.hs].filter(Boolean).join('. '))),p.ok&&h('p',{cls:'ok'},str(p.ok)),p.chk&&h('p',{cls:'chk'},str(p.chk)),calls(p),h('div',{cls:'acts'},link(placeUrl(p),'Ver en Maps'),link(desde(a,p),'Distancia por ruta'))))),h('button',{cls:'btn alt',id:'a-cerca',on:{click:()=>ver(a.id,'salud')}},'Ver farmacias y más')):null;
 $('car').replaceChildren(...l.flatMap((x,i)=>[...(x.blocks||[]).map(b=>h('div',{cls:'block'},h('h2',{},str(b.t)),b.p&&h('p',{},str(b.p)),
   (b.acts||[]).length?h('div',{cls:'calls'},b.acts.map((a,i)=>h('a',{cls:'btn'+(a.main?' main':' alt'),href:contact(a),target:a.k==='wa'?'_blank':null,rel:a.k==='wa'?'noopener':null},h('span',{},str(a.t)),a.s&&h('small',{},str(a.s))))):null,
   (b.list||[]).length?h('ul',{cls:'dots'},b.list.map(t=>h('li',{},str(t)))):null)),
  i===0&&salud,x.title&&h('div',{cls:'block'},h('h2',{},str(x.title)),(x.facts||[]).length?h('dl',{},x.facts.flatMap(([k,v])=>[h('dt',{},str(k)),h('dd',{},str(v))])):null,
   (x.files||[]).map(f=>{const i=f.v?h('img',{alt:str(f.t)}):null;if(i)verUrl(f).then(u=>i.src=u,()=>{});const inp=h('input',{type:'file',accept:'image/*',id:'pf-'+f.id,'aria-label':'Cambiar imagen: '+str(f.t)});inp.onchange=()=>inp.files[0]&&subir(x,f,inp.files[0]);
    return h('div',{cls:'paper'},h('div',{cls:'hd'},h('h3',{},str(f.t)),h('label',{},f.v?'Cambiar':'Elegir imagen',inp)),i&&h('button',{id:'pv-'+f.id,'aria-label':'Ampliar '+str(f.t),on:{click:()=>abrir(f)}},i))}))].filter(Boolean)))},
viaje(){
 const m=find('meta','trip')||{},t=today(),a=day(m.start),b=day(m.end);
 if(m.title){$('title').textContent=m.title;document.title=m.title}
 const kms=S.legs.reduce((n,l)=>n+num(l.km),0);$('dates').textContent=a&&b?`${range(m.start,m.end)}, ${diff(b,a)} noches${kms?` y ${kms.toLocaleString('es-AR')} km`:''}`:'';
 const c=$('count');c.hidden=!a;
 const go2=id=>$('st-'+id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});
 if(a){const n=diff(a,t);c.textContent=n>1?`Faltan ${n} días`:n===1?'Salimos mañana':n===0?'Salimos hoy':b&&t<=b?`Día ${1-n} de ${diff(b,a)+1}`:'¡Qué buen viaje!'}
 const legs=sorted('legs'),stays=sorted('stays');
 const D=$('dest'),left=D.scrollLeft;D.hidden=!stays.length;D.replaceChildren(...stays.map(x=>h('button',{cls:'dcard'+(x.img?'':' none'),id:'d-'+x.id,on:{click:()=>go2(x.id)}},photo(x,330),h('span',{cls:'cap'},h('b',{},str(x.town)),h('span',{},x.open?str(x.name):range(x.from,x.to))))));D.scrollLeft=left;
 const out=[];
 const all=[...legs.map(x=>({x,k:'l',d:x.date+'a'})),...stays.map(x=>({x,k:'s',d:x.from+'b'}))].sort((p,q)=>p.d<q.d?-1:1);
 for(const{x,k}of all){
  if(k==='l'){const d=day(x.date),ss=stopsOf(x.id),on=ss.filter(s=>s.on).length,el=ss.filter(s=>s.elegir);
   /* las paradas quedan siempre a la vista; el detalle de cada una se abre al tocarla */
   const stop=s=>{const d=h('details',{},h('summary',{id:'s-'+s.id},h('h3',{},str(s.name)),s.elegir&&h('b',{cls:'tag sun'},`Opción ${el.indexOf(s)+1}`),h('small',{},s.elegir?h('span',{},str(s.time)):s.last?h('b',{cls:'tag sun'},str(s.last)):[s.fuel&&'Nafta',s.on?'En la ruta':s.fuel?'':'Otra opción'].filter(Boolean).join('. '),svg(DOWN,2))),
     s.note&&h('p',{},str(s.note)),s.eat&&h('p',{},`Para comer: ${str(s.eat.name)}. ${str(s.eat.note)}`),
     h('div',{cls:'acts'},s.elegir?link(routeUrl(x,s),'Ruta por acá'):h('button',{id:'on-'+s.id,on:{click:()=>{if(!s.on&&on>=3)return say('En el celular Maps acepta hasta 3 paradas. Sacá una primero.');patch('stops',s.id,{on:!s.on})}}},s.on?'Sacar de la ruta':'Sumar a la ruta'),s.eat&&link(placeUrl(s.eat),'Dónde comer'),h('button',{id:'e-'+s.id,on:{click:()=>edit(s.elegir?'elegir':'stops',s)}},'Editar')));
    d.open=opened.has(s.id);d.addEventListener('toggle',()=>{d.open?opened.add(s.id):opened.delete(s.id)});
    const m=link(placeUrl(s),'Maps','map');m.setAttribute('aria-label',`Ver ${str(s.name)} en Maps`);
    return h('li',{cls:(s.on?'on':'')+(s.fuel?' fuel':'')},s.fuel&&svg(FUEL,1.9),d,m)};
   out.push(h('article',{cls:'leg'+(d&&+d===+t?' now':''),id:'lg-'+x.id},
    h('div',{cls:'hd'},h('span',{cls:'ic'},svg(CAR,1.7)),h('div',{},h('small',{},cap(long(x.date))||'Sin fecha'),h('h2',{},str(x.title))),h('span',{cls:'km'},x.km?num(x.km).toLocaleString('es-AR')+' km':'')),
    h('div',{cls:'legbody'},x.via&&h('p',{},str(x.via)),
     ss.length?h('ul',{cls:'stops'},ss.map(stop),h('li',{cls:'end'},h('h3',{},str(x.b?.name)||'Llegada'))):h('p',{cls:'nostop'},'Todavía no hay paradas guardadas para este tramo.'),
     h('div',{cls:'row foot'},...el.length?el.map(s=>link(routeUrl(x,s),`Ruta por ${str(s.short||s.name)}`,'btn')):[link(routeUrl(x),on?`Abrir la ruta con ${on} ${on===1?'parada':'paradas'}`:'Abrir la ruta en Maps','btn')],h('button',{cls:'btn alt',id:'as-'+x.id,on:{click:()=>edit('stops',null,{at:x.id})}},'Sumar parada'),h('button',{cls:'btn alt',id:'e-'+x.id,on:{click:()=>edit('legs',x)}},'Editar tramo')))));
  }else{const f=day(x.from),e=day(x.to),n=f&&e?diff(e,f):0,op=stopsOf(x.id),lleg=[['Entrada',x.inT],['Salida',x.outT],['Dirección',x.dir],['Contacto',x.contacto],['Llaves',x.llave],['Pago',x.pago]].filter(y=>y[1]),falta=S.asks.filter(y=>y.at===x.id&&y.st!=='yes'&&y.st!=='no'),near=cerca(x.id).length,isnow=f&&e&&t>=f&&t<e;
   out.push(h('article',{cls:'stay'+(isnow?' now':'')+(x.open?' open':''),id:'st-'+x.id},photo(x,960),
    h('div',{cls:'body'},h('div',{cls:'hd'},h('h2',{},str(x.town)),h('span',{cls:'n'},n?`${n} ${n===1?'noche':'noches'}`:'')),
     h('p',{cls:'nm'},str(x.name)),f&&h('small',{},`${cap(long(x.from))} a ${long(x.to)}`),
     lleg.length?h('dl',{cls:'lleg'},lleg.flatMap(([k,v])=>[h('dt',{},k),h('dd',{},str(v))])):null,
     ...(x.files||[]).filter(f=>f.v).map(f=>h('button',{cls:'btn alt',id:'vf-'+f.id,style:'margin-top:16px',on:{click:()=>abrir(f)}},str(f.t))),
     falta.length?h('button',{cls:'go',id:'fq-'+x.id,on:{click:()=>go('preguntar')}},falta.length===1?'Falta 1 respuesta de este hospedaje':`Faltan ${falta.length} respuestas de este hospedaje`):null,
     x.info&&h('ul',{cls:'info'},str(x.info).split('\n').filter(Boolean).map(l=>h('li',{},l))),
     op.length?h('ul',{cls:'stops'},op.map(s=>h('li',{cls:s.on?'on':''},h('h3',{},str(s.name)),s.note&&h('p',{},str(s.note)),h('div',{cls:'acts'},link(placeUrl(s),'Ver en Maps'),h('button',{id:'e-'+s.id,on:{click:()=>edit('opts',s)}},'Editar'))))):null,
     calls(x),
     h('div',{cls:'row foot'},(x.pid||x.q)&&link(placeUrl(x),'Ver en Maps','btn'),near?h('button',{cls:'btn alt',id:'cn-'+x.id,on:{click:()=>ver(x.id,'salud')}},'Salud y paseos cerca'):null,x.open&&h('button',{cls:'btn',id:'ao-'+x.id,on:{click:()=>edit('opts',null,{at:x.id})}},'Sumar opción'),h('button',{cls:'btn alt',id:'e-'+x.id,on:{click:()=>edit('stays',x)}},'Editar')))))
}
 }
 if(m.links?.length)out.push(h('div',{cls:'block last'},h('h2',{},'Antes de salir a la ruta'),h('p',{style:'margin-top:6px'},str(m.linksNote)),h('div',{cls:'acts'},m.links.filter(l=>/^https:\/\//.test(l.u)).map(l=>link(l.u,str(l.t))))));
 $('trip').replaceChildren(...(out.length?out:[got.has('legs')&&!NAMES.some(n=>S[n].length)?firstLoad():wait('legs')]))},
llevar(){
 const it=sorted('items').filter(x=>x.cat!==PAP),dn=it.filter(x=>x.done).length,db_=it.filter(x=>x.doubt).length;
 $('packsum').textContent=it.length?(dn===it.length?`Está todo: ${dn} cosas en el auto`:`${dn} de ${it.length} listas`)+(db_?`, y ${db_} por confirmar`:''):'';
 $('packbar').style.width=(it.length?dn/it.length*100:0)+'%';
 $('f-all').setAttribute('aria-pressed',!onlyLeft);$('f-left').setAttribute('aria-pressed',onlyLeft);
 const p=S.asks.filter(x=>x.st!=='yes'&&x.st!=='no').length;$('goask').hidden=!S.asks.length;
 $('goask').textContent=p?p===1?'Falta 1 respuesta de los hospedajes':`Faltan ${p} respuestas de los hospedajes`:'Los hospedajes ya contestaron todo';
 const out=[],cats=[...CATS,...new Set(it.map(x=>str(x.cat)).filter(c=>!CATS.includes(c)))];
 for(const c of cats){const g=it.filter(x=>str(x.cat)===c),v=onlyLeft?g.filter(x=>!x.done):g;if(!v.length)continue;
  out.push(h('div',{cls:'cat'},h('h2',{},c||'Sin grupo'),h('small',{},`${g.filter(x=>x.done).length} de ${g.length}`)),
   h('ul',{cls:'list'},v.map(x=>h('li',{cls:x.done?'done':''},tick(x,'items',str(x.text)),
    h('div',{cls:'txt'},h('span',{},str(x.text)),x.who&&h('b',{cls:'tag'},str(x.who)),x.note&&h('div',{},h('small',{},str(x.note))),
     x.doubt&&h('div',{cls:'doubt'},str(x.doubt),h('div',{cls:'row',style:'gap:4px 18px'},!str(x.text).startsWith('(')&&h('button',{id:'dy-'+x.id,on:{click:()=>patch('items',x.id,{doubt:''})}},'Está bien así'),h('button',{id:'dn-'+x.id,on:{click:()=>edit('items',x)}},'Corregir')))),
    pen('items',x,str(x.text))))))}
 $('pack').replaceChildren(...(out.length?out:[it.length?h('p',{cls:'empty'},'No falta nada.'):wait('items')]))},
preguntar(){
 const A=sorted('asks'),n=A.filter(x=>x.st==='yes'||x.st==='no').length;
 $('asksum').textContent=A.length?`${n} de ${A.length} respuestas`:'';
 const out=[];
 for(const s of sorted('stays').sort((a,b)=>str(a.from)<str(b.from)?-1:1)){const g=A.filter(x=>x.at===s.id);if(!g.length&&s.open)continue;
  const left=g.filter(x=>!x.st||x.st==='ask'),txt=askText(s,left);
  out.push(h('div',{cls:'block'},h('h2',{},str(s.name)),h('small',{},`${str(s.town)}, ${range(s.from,s.to)}`),
   h('div',{style:'margin-top:10px'},g.map(x=>h('div',{cls:'ask'},h('div',{cls:'hd'},h('h3',{},cap(x.q)),pen('asks',x,str(x.q))),
    h('div',{cls:'st'+(abierta(x)?' tres':''),role:'group','aria-label':'Respuesta'},(abierta(x)?ABI:STATES).map(([v,l])=>h('button',{id:`a-${x.id}-${v}`,'aria-pressed':String(str(x.st)===v),on:{click:async()=>{await patch('asks',x.id,{st:v});if(abierta(x)&&v==='yes'&&!x.ans)edit('asks',find('asks',x.id))}}},l))),
    x.ans&&h('p',{style:'margin-top:8px'},str(x.ans)),
    x.st==='no'&&!S.items.some(i=>i.from===x.id)&&h('div',{cls:'acts'},h('button',{id:'tl-'+x.id,on:{click:async()=>{if(await create('items',{text:cap(x.q),cat:/beb/i.test(x.q)?CATS[0]:CATS[1],note:`No hay en ${str(s.name)}`,from:x.id}))say('Sumado a la lista para llevar.')}}},'Sumar a la lista para llevar')))),),
   left.length?[h('div',{cls:'msgbox'},txt),h('div',{cls:'row'},dig(s.wa).length>7&&h('a',{cls:'btn',href:`https://wa.me/${dig(s.wa).replace('+','')}?text=${enc(txt)}`,target:'_blank',rel:'noopener'},'Abrir en WhatsApp'),h('button',{cls:'btn'+(dig(s.wa).length>7?' alt':''),id:'cp-'+s.id,on:{click:()=>copy(txt,'Mensaje copiado. Pegalo en el chat del hospedaje.')}},'Copiar mensaje'),h('button',{cls:'btn alt',id:'aa-'+s.id,on:{click:()=>edit('asks',null,{at:s.id,st:''})}},'Sumar pregunta'))]
    :h('button',{cls:'btn alt',id:'aa-'+s.id,on:{click:()=>edit('asks',null,{at:s.id,st:''})}},'Sumar pregunta')))}
 $('asks').replaceChildren(...(out.length?out:[wait('stays')]))},
plata(){
 /* solo lo reservado cuenta como falta pagar; lo que no se reservó va aparte, sin sumar */
 const A=sorted('money').filter(fijo),M=A.filter(x=>!x.open),no=A.filter(x=>x.open),ya=x=>Math.min(num(x.paid),num(x.total)),sum=f=>M.reduce((a,x)=>a+f(x),0),tot=sum(x=>num(x.total)),pd=sum(ya),m=find('meta','trip');
 $('m-left').textContent=cash(tot-pd);$('m-paid').textContent=cash(pd);$('m-bar').style.width=(tot?pd/tot*100:0)+'%';
 const mx=Math.max(1,...A.map(x=>num(x.total)));
 const row=x=>{const T=num(x.total),P=ya(x),l=T-P;return h('button',{cls:'mon',id:'m-'+x.id,'aria-label':'Editar '+str(x.name),on:{click:()=>edit('money',x)}},
  h('div',{cls:'hd'},h('span',{},str(x.name)),h('span',{},cash(T))),!x.open&&h('div',{cls:'b'},h('i',{style:`width:${P/mx*100}%`}),h('u',{style:`width:${l/mx*100}%`})),
  h('small',{},cap([x.open?'':l===0?'pagado':P?`faltan ${cash(l)}`:'',l&&x.when?str(x.when):'',l&&x.how?str(x.how):'',x.est?'monto estimado':''].filter(Boolean).join(', '))),x.note&&h('div',{},h('small',{},str(x.note))))};
 const otros=M.filter(x=>x.g==='fijo');
 $('money').replaceChildren(...(A.length?[
  h('div',{cls:'cat'},h('h2',{},'Alojamientos'),h('small',{cls:'key'},h('i',{style:'background:var(--fill)'}),'pagado ',h('i',{style:'background:var(--sun);margin-left:10px'}),'falta')),h('div',{cls:'mons'},M.filter(x=>x.g==='dormir').map(row)),
  ...(otros.length?[h('div',{cls:'cat'},h('h2',{},'Otros pagos')),h('div',{cls:'mons'},otros.map(row))]:[]),
  ...(no.length?[h('div',{cls:'cat'},h('h2',{},'Sin reservar')),h('div',{cls:'mons'},no.map(row)),h('p',{cls:'s',style:'margin:10px 4px 0'},'No está sumado en lo que falta pagar.')]:[]),
  h('button',{cls:'btn alt',id:'addmoney',style:'margin-top:16px',on:{click:()=>edit('money',null,{g:'fijo',paid:0})}},'Sumar algo para pagar'),
  m&&h('div',{cls:'block'},h('h2',{},`Efectivo para llevar: ${cash(num(m.cash))}`),h('p',{style:'margin-top:6px'},str(m.cashNote)),h('div',{cls:'acts'},h('button',{id:'e-cash',on:{click:()=>edit('meta',m)}},'Editar')))].filter(Boolean):[wait('money')]))},
notas(){
 const mins=Math.round((Date.now()-syncedAt)/6e4);$('synced').textContent=syncedAt?`Última actualización: ${mins<1?'recién':mins<60?`hace ${mins} min`:new Date(syncedAt).toLocaleString('es-AR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}${box.length?`. Cambios por mandar: ${box.length}`:''}.`:'';
 const T=sorted('todos'),l=T.filter(x=>!x.done).length;
 $('todosum').textContent=T.length?l?`${l} ${l===1?'pendiente':'pendientes'} por hacer`:'No queda ningún pendiente':'';
 $('todos').replaceChildren(T.length?h('ul',{cls:'list'},[...T.filter(x=>!x.done),...T.filter(x=>x.done)].map(x=>h('li',{cls:x.done?'done':''},tick(x,'todos',str(x.text)),h('div',{cls:'txt'},h('span',{},str(x.text)),x.who&&h('b',{cls:'tag'},str(x.who))),pen('todos',x,str(x.text))))):wait('todos'));
 const C=[{by:'Andy Abir Alan',lic:'CC BY-SA 3.0',src:'https://commons.wikimedia.org/wiki/File:Punilla_Department,_Cordoba,_Argentina_-_panoramio_(5).jpg',town:'Portada'},...sorted('stays').filter(x=>okImg(x.img)&&x.by)];
 $('credits').replaceChildren('De Wikimedia Commons. ',...C.flatMap((x,i)=>[i?', ':'',/^https:\/\/commons\.wikimedia\.org\//.test(x.src||'')?link(x.src,str(x.town)):str(x.town),` (${x.by}, ${x.lic})`]),'.');
 const N=sorted('notes');$('notes').replaceChildren(...(N.length?N.map(x=>h('div',{cls:'note'},h('div',{},h('h3',{},str(x.title)),h('p',{},str(x.text))),pen('notes',x,str(x.title)))):[wait('notes')]))}
};
const cap=s=>{s=str(s);return s.charAt(0).toUpperCase()+s.slice(1)};
const askText=(s,l)=>{const ab=l.filter(abierta),q=l.filter(x=>!abierta(x)).map(x=>str(x.q).charAt(0).toLowerCase()+str(x.q).slice(1)),j=q.length>1?q.slice(0,-1).join(', ')+' y '+q.at(-1):q[0]||'';const m=find('meta','trip')||{};
 return `Hola${s.contacto?` ${s.contacto}, ¿cómo estás`:', ¿cómo están'}? Tenemos la reserva del ${range(s.from,s.to)}${s.guest?` a nombre de ${s.guest}`:''}. ${str(m.who)}${q.length?` ¿Tienen ${j} que podamos usar? Así sabemos si los llevamos.`:''}${ab.length?` ${q.length?'También queríamos':'Queríamos'} saber: ${ab.map(x=>str(x.q)).join(' ')}`:''} ¡Gracias!`.replace(/ {2,}/g,' ')};
const fullText=()=>{const o=[],m=find('meta','trip')||{},p=(...a)=>o.push(...a);
 p(str(m.title).toUpperCase(),range(m.start,m.end),'','RUTAS');
 for(const l of sorted('legs')){p('',`${long(l.date)}: ${str(l.title)}${l.km?` (${num(l.km)} km)`:''}`);if(l.via)p(str(l.via));for(const s of stopsOf(l.id))p(`- ${s.on?'[en la ruta] ':''}${str(s.name)}${s.last||s.time?` (${str(s.last||s.time).toLowerCase()})`:''}${s.note?': '+str(s.note):''}`)}
 p('','ALOJAMIENTOS');for(const s of sorted('stays')){p('',`${str(s.town)}, ${range(s.from,s.to)}: ${str(s.name)}`);for(const[k,v]of[['Entrada',s.inT],['Salida',s.outT],['Dirección',s.dir],['Contacto',s.contacto],['Llaves',s.llave],['Pago',s.pago],['Teléfono',s.tel],['WhatsApp',s.wa]])if(v)p(`${k}: ${v}`);if(s.info)p(str(s.info));for(const x of stopsOf(s.id))p(`- ${str(x.name)}: ${str(x.note)}`);for(const x of S.asks.filter(x=>x.at===s.id))p(`- ${cap(x.q)}: ${(abierta(x)?ABI:STATES).find(z=>z[0]===str(x.st))?.[1]||''}${x.ans?', '+str(x.ans):''}`)}
 for(const x of sorted('car')){p('','AUTO Y EMERGENCIAS',str(x.sub));for(const b of x.blocks||[]){p('',str(b.t));if(b.p)p(str(b.p));for(const a of b.acts||[])p(`- ${str(a.t)}${a.s?` (${str(a.s)})`:''}`);for(const t of b.list||[])p('- '+str(t))}for(const[k,v]of x.facts||[])p(`${k}: ${v}`)}
 for(const s of real()){const c=Object.values(KINDS).flat().flatMap(k=>cerca(s.id,k));if(c.length)p('','CERCA DE '+str(s.town).toUpperCase());for(const x of c)p(`- ${str(x.k)}: ${[x.name,x.dist,x.hs,x.ok,x.chk,x.note,x.tel,x.wa&&'WhatsApp '+x.wa].filter(Boolean).map(t=>cap(t).replace(/\.$/,'')).join('. ')}`)}
 for(const x of sorted('places').filter(p=>p.k==='Aviso'))p('',str(x.name),str(x.note));
 p('','PARA LLEVAR');for(const x of sorted('items'))p(`${x.done?'[x]':'[ ]'} ${str(x.text)}${x.note?` (${str(x.note)})`:''}`);
 p('','PAGOS');for(const x of sorted('money').filter(fijo))p(`- ${str(x.name)}: ${cash(num(x.total))}, ${x.open?'sin reservar':`pagado ${cash(num(x.paid))}`}`);
 if(S.spend.length){p('','GASTOS');for(const x of [...S.spend].sort((a,b)=>str(a.date)<str(b.date)?-1:1))p(`- ${long(x.date)}: ${cash(num(x.amt))}, ${rubros().find(z=>z[0]===str(x.cat))?.[1]||''}${x.note?`, ${str(x.note)}`:''}${x.who?`, pagó ${str(x.who)}`:''}`)}
 p('','PENDIENTES');for(const x of sorted('todos'))p(`${x.done?'[x]':'[ ]'} ${str(x.text)}`);
 p('','NOTAS');for(const x of sorted('notes'))p('',str(x.title),str(x.text));
 return o.join('\n')};

const paint=()=>{const f=document.activeElement?.id;R[tab]();$('sos').hidden=tab==='auto'||!S.car.length;if(S.stays.length)guardar();guardarPapeles();if(f&&document.activeElement?.id!==f&&!$('sheet').open)$(f)?.focus({preventScroll:true})};
let queued=false;const soon=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;paint()})}};
const TABS=[['viaje','Viaje','M5 20L10 4M19 20L14 4M12 5v2M12 11v2M12 17v2'],['cerca','Cerca','M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11zM12 8a2.200 2.200 0 1 0 0 4.400a2.200 2.200 0 1 0 0-4.400'],['llevar','Preparar','M9 6h11M9 12h11M9 18h11M4 6l1 1 1.500-2M4 12l1 1 1.500-2M4 18l1 1 1.500-2'],['gastos','Plata','M3 7h18v11H3zM12 10.2a2.3 2.3 0 1 0 0 4.600a2.300 2.300 0 1 0 0-4.600M6 10v.1M18 15v.1'],['notas','Notas','M6 4h12v16H6zM9 8h6M9 12h6M9 16h3']];
/* Preparar y Plata tienen partes: el botón de abajo abre la última que se usó */
const SUBS={llevar:[['llevar','Para llevar'],['papeles','Papeles'],['preguntar','Preguntas']],gastos:[['gastos','Gastos'],['plata','Falta pagar']]},HEAD=Object.fromEntries(Object.entries(SUBS).flatMap(([k,l])=>l.map(([s])=>[s,k]))),last={};
for(const[g,l]of Object.entries(SUBS))for(const[k]of l)$('t-'+k).querySelector('.subs').append(...l.map(([s,t])=>h('button',{type:'button','aria-current':s===k?'true':null,on:{click:()=>go(s)}},t)));
$('nav').append(...TABS.map(([k,l,d])=>h('button',{id:'n-'+k,on:{click:()=>go(HEAD[tab]===k?tab:last[k]||k)}},svg(d,1.8),h('span',{},l))));
const pos={};
let prev='viaje';
const go=k=>{if(!R[k])k='viaje';pos[tab]=$('scroll').scrollTop;if(k==='auto'&&tab!=='auto')prev=tab;tab=k;if(k!=='auto')store.set('viaje-tab',k);else pos.auto=0;if(HEAD[k])last[HEAD[k]]=k;for(const e of document.querySelectorAll('section'))e.hidden=e.id!=='t-'+k;for(const[x]of TABS){x===(HEAD[k]||k)?$('n-'+x).setAttribute('aria-current','page'):$('n-'+x).removeAttribute('aria-current')}paint();$('scroll').scrollTop=pos[k]||0;chico()};
/* el botón de emergencias queda siempre a mano: con texto arriba de Viaje, solo el ícono en el resto */
const chico=()=>$('sos').classList.toggle('mini',tab!=='viaje'||$('scroll').scrollTop>90);
$('scroll').addEventListener('scroll',chico,{passive:true});$('sos').prepend(svg(SOS,2));$('sos').setAttribute('aria-label','Auto y emergencias');$('sos').onclick=()=>go('auto');$('back').onclick=()=>go(prev);
$('newcat').append(...CATS.map(c=>h('option',{value:c},'En '+c)));$('newcat').value=store.get('viaje-cat',CATS[5]);if(!$('newcat').value)$('newcat').value=CATS[5];
$('newcat').onchange=()=>store.set('viaje-cat',$('newcat').value);
$('additem').onsubmit=async e=>{e.preventDefault();const raw=$('newitem').value,l=raw.split(',').map(s=>s.trim()).filter(Boolean);if(!l.length)return;$('newitem').value='';let ok=true;const t=Date.now();for(const[i,x]of l.entries())ok=await save('items',uid(),'set',{o:t+i,text:cap(x),cat:$('newcat').value,done:false})&&ok;if(!ok)$('newitem').value=raw;else say(l.length>1?`Sumé ${l.length} cosas.`:'Sumado.')};
$('addtodo').onsubmit=async e=>{e.preventDefault();const v=$('newtodo').value.trim();if(!v)return;$('newtodo').value='';if(!await create('todos',{text:cap(v),done:false}))$('newtodo').value=v};
$('addspend').onsubmit=async e=>{e.preventDefault();const n=num($('g-amt').value);if(!n){$('g-amt').focus();return say('Falta el monto.')}const cat=$('g-cat').value,who=$('g-by').value;store.set('viaje-rubro',cat);store.set('viaje-quien',who);
 await create('spend',{amt:n,cat,who,date:hoy(),note:cap($('g-note').value.trim())});$('g-amt').value='';$('g-note').value='';say(`Anotado: ${cash(n)}.`)};
$('g-amt').oninput=()=>{const e=$('g-amt'),v=e.value;if(/^[\d.]+$/.test(v)){const n=+v.replace(/\./g,'');e.value=n?n.toLocaleString('es-AR'):''}};
$('f-all').onclick=()=>{onlyLeft=false;store.set('viaje-falta','');paint()};$('f-left').onclick=()=>{onlyLeft=true;store.set('viaje-falta','1');paint()};
$('goask').onclick=()=>go('preguntar');$('addnote').onclick=()=>edit('notes',null);
$('copyall').onclick=()=>copy(fullText(),'Copiado. Pegalo en Notas del teléfono.');
const askPin=(e='')=>{$('loginerr').textContent=e;const phone=/iPhone|iPad/.test(navigator.userAgent),app=navigator.standalone||matchMedia('(display-mode: standalone)').matches;$('logintip').hidden=!phone||app;$('login').hidden=false};
$('loginform').onsubmit=async ev=>{ev.preventDefault();$('loginerr').textContent='';
 try{const r=await api('/api/login',{method:'POST',body:JSON.stringify({pin:$('pin').value.trim()})});
  if(r.ok){$('pin').value='';$('login').hidden=true;navigator.storage?.persist?.().catch(()=>{});await sync();paint();return}
  const k=(await r.json().catch(()=>({}))).error;
  $('loginerr').textContent=k==='pin'?'Ese PIN no es. Probá de nuevo.':k==='muchos'?'Fueron muchos intentos. Esperá una hora.':k==='sin_pin'?'Falta cargar APP_PIN en Vercel y volver a desplegar.':k==='sin_base'?'Falta conectar la base de Neon en Vercel y volver a desplegar.':'El servidor no respondió bien. Probá en un momento.'}
 catch{$('loginerr').textContent='Para entrar por primera vez hace falta internet.'}};
$('logout').onclick=async()=>{if(box.length)return say('Hay cambios sin mandar. Salí cuando vuelva la señal.');try{const r=await api('/api/login',{method:'DELETE'});if(!r.ok)throw 0}catch{return say('Para salir hace falta internet.')}for(const k of['viaje-copia','viaje-cola'])try{localStorage.removeItem(k)}catch{}try{await caches.delete('viaje-papeles')}catch{}location.reload()};

/* copia en un archivo: sirve para respaldar y para cargar los datos la primera vez */
$('backup').onclick=()=>{const docs=NAMES.flatMap(n=>S[n].map(({id,...d})=>[n,id,d])),a=h('a',{href:URL.createObjectURL(new Blob([JSON.stringify({docs},null,1)],{type:'application/json'})),download:'viaje-datos.json'});document.body.append(a);a.click();a.remove()};
const load=async f=>{try{const{docs}=JSON.parse(await f.text());const ok=docs.filter(([n,id,d])=>NAMES.includes(n)&&/^[\w-]{1,60}$/.test(id)&&d&&typeof d==='object');if(!ok.length)throw 0;for(const[n,id,data]of ok)box.push({n,id,op:'set',data});keep();NAMES.forEach(mix);paint();await sync();say(box.length?'Cargado en este teléfono. Falta mandarlo.':`Listo: cargué ${ok.length} datos.`)}catch{say('Ese archivo no tiene datos del viaje.')}};
const firstLoad=()=>{const i=h('input',{type:'file',id:'datafile',accept:'.json,application/json','aria-label':'Archivo con los datos del viaje'});i.onchange=()=>i.files[0]&&load(i.files[0]);return h('div',{cls:'boot'},h('h2',{},'Cargá los datos del viaje'),h('p',{},'La app está vacía. Elegí el archivo viaje-datos.json una sola vez, desde cualquiera de los dos teléfonos.'),i)};

const msg=t=>{$('msg').hidden=!t;$('msg').firstElementChild.textContent=t||''};
addEventListener('offline',wire);addEventListener('online',()=>{noNet=false;sync()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){soon();sync()}});

const old=json('viaje-copia',null);
if(old?.raw){version=NAMES.every(n=>Array.isArray(old.raw[n]))?old.v:'';syncedAt=old.at;for(const n of NAMES)if(Array.isArray(old.raw[n])){RAW[n]=old.raw[n];got.add(n)}}
NAMES.forEach(mix);
$('howto').hidden=!!(navigator.standalone||matchMedia('(display-mode: standalone)').matches);
go(store.get('viaje-tab','viaje'));sync();

if('serviceWorker'in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{});
 navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='nueva')say('Hay una versión nueva de la app.',()=>location.reload(),'Actualizar')})}
