/* CartoLab (versão de teste) — ferramentas de sensoriamento remoto pedidas pelo plano da disciplina 2027/01.
   Este arquivo é a cópia legível do bloco <script id="srFerramentas"> de index.html; tools/montar.py o insere lá.
   1. Nível de processamento das cenas e subtração do pixel escuro (DOS)   — semana 3
   2. Perfil espectral do pixel                                          — semanas 4, 12 e 13
   3. Serviços brasileiros a mais na lista de Serviços web                — semanas 2, 10 e 14 */
{
const srLast=()=>[...document.querySelectorAll('.modal-bg')].at(-1);
const srNum=(v,d)=>v===v&&v!=null?fmt(v,d):'—';
function srMenu(afterKey,key,label,qgis,fn){
 const ref=document.querySelector(`#mRaster [data-ras="${afterKey}"]`);if(!ref)return;
 const b=document.createElement('button');b.dataset.ras=key;if(qgis)b.dataset.qgis=qgis;b.textContent=label;ref.after(b);
 b.onclick=()=>{setTab('map');document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open'));fn()}}
const SRF=window.SRF=window.SRF||{};

/* ================= 1. nível de processamento ================= */
// Classifica pelo nome da coleção STAC (ou do arquivo) e pelas propriedades da cena. Na dúvida, diz que não sabe.
function srLevel(txt){const s=String(txt||'');
 if(/cop-dem|\bdem\b|srtm|nasadem|alos-dem|elevation/i.test(s))return null;
 if(/sentinel-1|\bs1[ab]?_|\bgrd\b|-rtc\b/i.test(s))return{k:'sar',sr:false,t:'Radar (Sentinel-1): retroespalhamento de micro-ondas, não é reflectância'};
 if(/l1c|msil1c|msi1c|l1tp|l1gt|l1gs|c2-l1|\btoa\b/i.test(s))return{k:'L1',sr:false,t:'Nível 1: reflectância no topo da atmosfera (TOA), sem correção atmosférica'};
 if(/16d|8d\b/i.test(s)&&/s2|sentinel|landsat/i.test(s))return{k:'L2',sr:true,t:'Cubo de dados: composição de várias datas feita com reflectância de superfície (já corrigida)'};
 if(/l2a|msil2a|msi2a|l2sp|l2sr|c2-l2|surface.?reflect|_sr\b|s2_l2a/i.test(s))return{k:'L2',sr:true,t:'Nível 2: reflectância de superfície, já com correção atmosférica'};
 return{k:'?',sr:null,t:'Nível de processamento não informado: confira na descrição do produto'}}
function srLevelOfLayer(L){if(!L||L.gtype!=='raster')return null;
 if(L.dos)return{k:'dos',sr:true,t:`Correção atmosférica aproximada: subtração do pixel escuro (DOS${L.dos.dos1?'1':''}) aplicada a “${L.dos.from}”`};
 if(L.stac)return srLevel([L.stac.collection,L.stac.level].filter(Boolean).join(' '));
 const lv=srLevel(L.name+' '+(L.file||''));return lv&&lv.k!=='?'?lv:null}
SRF.levelOf=srLevelOfLayer;
const SR_LVC={L2:['#dafbe1','#1a7f37','✓'],L1:['#fff8c5','#9a6700','!'],dos:['#ddf4ff','#0969da','≈'],sar:['#ddf4ff','#0969da','◉'],'?':['#f6f8fa','#57606a','?']};
function srBadge(lv,curto){const[bg,fg,ic]=SR_LVC[lv.k]||SR_LVC['?'];
 const dica=lv.k==='L2'?' Não é preciso aplicar a subtração do pixel escuro.':lv.k==='L1'?' Para índices e comparações entre datas, prefira a coleção de nível 2 ou use Raster › Correção atmosférica simples (DOS).':'';
 return `<div class="srLvl" style="background:${bg};color:${fg};border:1px solid ${fg}44;border-radius:6px;padding:4px 8px;margin:4px 0;font-size:12px"><b>${ic}</b> ${esc(lv.t)}.${curto?'':esc(dica)}</div>`}
// carregar uma cena: guarda o nível na camada e o mostra no rodapé da busca
{const o=stacLoad;stacLoad=async function(cat,it){const r=await o.apply(this,arguments);
 try{const p=it.properties||{},lv=srLevel([it.collection,p['processing:level'],p['s2:product_type'],p['landsat:correction']].filter(Boolean).join(' '));
  if(r&&r.L&&lv){r.L.stac.level=lv.k;setTimeout(()=>{const s=document.querySelector('#stS');if(s)s.insertAdjacentHTML('beforeend',srBadge(lv))},0)}}catch(e){console.warn(e)}
 return r}}
// na janela de busca STAC: o nível da coleção escolhida, logo abaixo da lista de coleções
function srStacHook(m){const sel=m.querySelector('#stCol');if(!sel||sel._sr)return;sel._sr=1;const d=document.createElement('div');d.id='stLvl';sel.closest('.row').after(d);
 const up=()=>{const o=sel.selectedOptions[0],lv=o?srLevel(sel.value+' '+o.textContent):null;d.innerHTML=lv?srBadge(lv,lv.k==='L2'):''};
 sel.addEventListener('change',up);new MutationObserver(up).observe(sel,{childList:true});up()}
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1&&n.classList&&n.classList.contains('modal-bg'))srStacHook(n)}).observe(document.body,{childList:true});

/* ================= comprimentos de onda das bandas ================= */
const WL_CN={COASTAL:443,BLUE:490,GREEN:560,RED:665,REDEDGE1:705,REDEDGE2:740,REDEDGE3:783,NIR:842,'NIR (8A)':865,NIR08:865,NIR09:945,CIRRUS:1375,SWIR16:1610,SWIR22:2190,SWIR1:1610,SWIR2:2190};
const WL_S2={B01:443,B02:490,B03:560,B04:665,B05:705,B06:740,B07:783,B08:842,B8A:865,B09:945,B10:1375,B11:1610,B12:2190};
const WL_OLI={B1:443,B2:482,B3:561,B4:655,B5:865,B6:1609,B7:2201,B8:590,B9:1373};
const OLI_CN={BLUE:482,GREEN:561,RED:655,NIR:865,NIR08:865,SWIR16:1609,SWIR22:2201,SWIR1:1609,SWIR2:2201};
const WL_TM={B1:485,B2:560,B3:660,B4:830,B5:1650,B7:2215};
const SR_NAOREFL=/^(scl|qa|qa_pixel|cena|lwir|lwir11|tir|st_b\d+|thermal)$/i;
function srSensor(L){const s=norm(L.name+' '+((L.stac&&L.stac.collection)||'')).replace(/[_\-.]/g,' ');
 if(/landsat ?[89]\b|\blc0?[89]\b|\boli\b/.test(s))return'oli';if(/landsat ?[457]\b|\blt0?[45]\b|\ble0?7\b|\betm\b|\btm\b/.test(s))return'tm';if(/landsat/.test(s))return'oli';return's2'}
// devolve as bandas de reflectância da camada, com o comprimento de onda central (nm) quando dá para saber
function srCols(L){const R=L.ras,sen=srSensor(L),out=[];
 R.names.forEach((nm,b)=>{const n=String(nm||'').trim(),u=n.toUpperCase();if(SR_NAOREFL.test(n)||/\b(lwir|thermal|térmica|termal)\b/i.test(n))return;
  let wl=(sen==='oli'&&OLI_CN[u])||WL_CN[u]||null;
  if(!wl){const m=u.match(/^(?:SR_|ST_)?B(?:AND)?[ _]?0*(\d{1,2}A?)$/);if(m){const k=m[1];
   if(sen==='oli'){if(k==='10'||k==='11')return;wl=WL_OLI['B'+k]||null}else if(sen==='tm'){if(k==='6')return;wl=WL_TM['B'+k]||null}else wl=WL_S2['B'+(k.endsWith('A')?k:k.padStart(2,'0'))]||null}}
  out.push({b,name:n||('Banda '+(b+1)),wl})});
 if(out.length&&out.every(c=>c.wl))out.sort((a,b)=>a.wl-b.wl);else out.forEach(c=>c.wl=null);
 return out}
SRF.cols=srCols;

/* ================= gráfico espectral (SVG) ================= */
function srTicks(a,b,n=5){const r=b-a||1,st0=Math.pow(10,Math.floor(Math.log10(r/n))),st=[1,2,5,10].map(k=>k*st0).find(s=>r/s<=n)||st0*10,out=[];for(let v=Math.ceil(a/st)*st;v<=b+st*1e-9;v+=st)out.push(+v.toFixed(10));return out}
function srChart(cols,series,opt={}){const W=opt.w||640,H=opt.h||300,ml=58,mr=14,mt=opt.regions===false?12:26,mb=44,pw=W-ml-mr,ph=H-mt-mb,useWL=cols.length>1&&cols.every(c=>c.wl);
 const x0=400,x1=2300,X=useWL?(wl=>ml+(wl-x0)/(x1-x0)*pw):null,xs=cols.map((c,i)=>useWL?X(c.wl):ml+(cols.length===1?pw/2:(i+0.5)/cols.length*pw));
 const all=series.flatMap(s=>s.vals).filter(v=>v===v&&isFinite(v));let y0=Math.min(0,...all),y1=all.length?Math.max(...all):1;if(!(y1>y0))y1=y0+1;y1+=(y1-y0)*0.06;
 const Y=v=>mt+ph-(v-y0)/(y1-y0)*ph,yt=srTicks(y0,y1),dd=Math.max(0,-Math.floor(Math.log10((yt[1]-yt[0])||1)));let g='';
 if(useWL&&opt.regions!==false){
  g+=`<defs><linearGradient id="srVis" x1="0" x2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset=".2" stop-color="#3b82f6"/><stop offset=".45" stop-color="#22c55e"/><stop offset=".65" stop-color="#eab308"/><stop offset=".8" stop-color="#f97316"/><stop offset="1" stop-color="#ef4444"/></linearGradient></defs>`;
  g+=`<rect x="${X(400)}" y="${mt}" width="${X(700)-X(400)}" height="${ph}" fill="url(#srVis)" opacity=".10"/><rect x="${X(400)}" y="${mt-12}" width="${X(700)-X(400)}" height="5" fill="url(#srVis)"/>`;
  g+=`<rect x="${X(700)}" y="${mt}" width="${X(1300)-X(700)}" height="${ph}" fill="#b91c1c" opacity=".045"/><rect x="${X(1300)}" y="${mt}" width="${X(2300)-X(1300)}" height="${ph}" fill="#7c2d12" opacity=".07"/>`;
  for(const[a,b]of[[1340,1460],[1790,1960]])g+=`<rect x="${X(a)}" y="${mt}" width="${X(b)-X(a)}" height="${ph}" fill="#8c959f" opacity=".22"><title>Absorção pelo vapor d’água: nenhum sensor óptico tem banda aqui</title></rect>`;
  g+=`<g font-size="10.5" fill="#57606a" text-anchor="middle"><text x="${(X(400)+X(700))/2}" y="${mt-16}">visível</text><text x="${(X(700)+X(1300))/2}" y="${mt-6}">infravermelho próximo (NIR)</text><text x="${(X(1300)+X(2300))/2}" y="${mt-6}">infravermelho de ondas curtas (SWIR)</text></g>`}
 g+=`<g font-size="11" fill="#57606a">`;for(const t of yt){const y=Y(t);g+=`<line x1="${ml}" x2="${W-mr}" y1="${y}" y2="${y}" stroke="#d0d7de" stroke-width=".6"/><text x="${ml-6}" y="${y+3.5}" text-anchor="end">${fmt(t,dd)}</text>`}
 if(useWL)for(const t of[400,700,1000,1300,1600,1900,2200])g+=`<line x1="${X(t)}" x2="${X(t)}" y1="${mt+ph}" y2="${mt+ph+4}" stroke="#57606a"/><text x="${X(t)}" y="${mt+ph+16}" text-anchor="middle">${t}</text>`;
 else cols.forEach((c,i)=>{g+=`<text x="${xs[i]}" y="${mt+ph+16}" text-anchor="middle">${esc(c.name.length>9?c.name.slice(0,8)+'…':c.name)}</text>`});
 g+=`<text x="${ml+pw/2}" y="${H-6}" text-anchor="middle">${useWL?'comprimento de onda (nm)':'banda'}</text><text transform="translate(13 ${mt+ph/2}) rotate(-90)" text-anchor="middle">${esc(opt.ylab||'valor')}</text></g>`;
 g+=`<line x1="${ml}" x2="${W-mr}" y1="${mt+ph}" y2="${mt+ph}" stroke="#57606a"/><line x1="${ml}" x2="${ml}" y1="${mt}" y2="${mt+ph}" stroke="#57606a"/>`;
 for(const s of series){let d='',pen=false;s.vals.forEach((v,i)=>{if(!(v===v&&isFinite(v))){pen=false;return}d+=(pen?'L':'M')+xs[i].toFixed(1)+' '+Y(v).toFixed(1);pen=true});
  if(s.bar){s.vals.forEach((v,i)=>{if(v===v)g+=`<rect x="${xs[i]-5}" y="${Math.min(Y(v),Y(0))}" width="10" height="${Math.abs(Y(0)-Y(v))}" fill="${s.color}" opacity=".85"><title>${esc(cols[i].name)}: ${fmt(v,4)}</title></rect>`});continue}
  g+=`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round"${s.dash?' stroke-dasharray="5 4"':''}/>`;
  s.vals.forEach((v,i)=>{if(v===v&&isFinite(v))g+=`<circle cx="${xs[i].toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3.4" fill="#fff" stroke="${s.color}" stroke-width="2"><title>${esc(s.name)} · ${esc(cols[i].name)}${cols[i].wl?' ('+cols[i].wl+' nm)':''}: ${fmt(v,4)}</title></circle>`})}
 if(useWL&&opt.bandMarks!==false)cols.forEach((c,i)=>{g+=`<line x1="${xs[i]}" x2="${xs[i]}" y1="${mt+ph-5}" y2="${mt+ph}" stroke="#24292f" stroke-width="1.4"><title>${esc(c.name)}: ${c.wl} nm</title></line>`});
 return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;display:block;font-family:system-ui,sans-serif" role="img" aria-label="${esc(opt.aria||'Gráfico espectral')}">${g}</svg>`}
SRF.chart=srChart;
const srYlab=vals=>{const v=vals.filter(x=>x===x);return v.length&&Math.max(...v)<=1.6&&Math.min(...v)>=-0.3?'reflectância':'valor do pixel (ND)'};

/* ================= 1b. subtração do pixel escuro (DOS) ================= */
function srQuantile(A,p,zeroNA){const n=A.length,step=Math.max(1,Math.floor(n/2e6)),tmp=[];for(let i=0;i<n;i+=step){const v=A[i];if(v===v&&isFinite(v)&&!(zeroNA&&v===0))tmp.push(v)}
 if(!tmp.length)return NaN;const f=Float64Array.from(tmp).sort();return p<=0?f[0]:f[Math.min(f.length-1,Math.floor(p*(f.length-1)))]}
async function srDosDialog(){if(!needRaster())return;
 const Ls=rasters().filter(L=>!L.ras.emb&&!L.ras.ts&&srCols(L).length>=2);if(!Ls.length)return toast('A subtração do pixel escuro precisa de uma imagem com várias bandas (ex.: Sentinel-2 ou Landsat).',6000);
 let L=Ls.find(x=>x.id===S.active)||Ls[0];
 const body=`<p style="margin-top:0">A <b>subtração do pixel escuro</b> (DOS, Chavez, 1988) supõe que os pixels mais escuros da cena (água limpa e profunda, sombra de relevo) deveriam refletir quase nada. O valor que eles registram é luz espalhada pela atmosfera, e esse valor é descontado de todos os pixels da banda.</p>
 <div class="row"><label>Imagem</label><select id="dsL" style="flex:1">${Ls.map(x=>`<option value="${x.id}" ${x===L?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div><div id="dsLv"></div>
 <div class="row"><label>Pixel escuro</label><select id="dsP" style="flex:1"><option value="0.0001">0,01 % mais escuros</option><option value="0.001" selected>0,1 % mais escuros (recomendado)</option><option value="0.01">1 % mais escuros</option><option value="0">valor mínimo da banda</option></select></div>
 <label style="display:flex;gap:6px;align-items:flex-start;margin:6px 0"><input type="checkbox" id="ds1" style="margin-top:3px"> <span>DOS1: supor que o objeto escuro reflete 1 % (só para imagem já em reflectância, de 0 a 1)</span></label>
 <div class="row"><label>Nome</label><input id="dsN" type="text" style="flex:1"></div>
 <p class="muted">Usar o percentil, e não o mínimo, evita que um pixel com defeito defina o desconto. Na correção de verdade (Sen2Cor, LaSRC) entram ainda o vapor d’água, os aerossóis e a geometria do Sol: por isso a DOS é uma aproximação.</p>`;
 const v=await modal('Correção atmosférica simples (subtração do pixel escuro)',body,[{t:'Cancelar',v:null},{t:'Aplicar',primary:true,v:m=>({L:layerById(m.querySelector('#dsL').value),p:+m.querySelector('#dsP').value,dos1:m.querySelector('#ds1').checked,name:m.querySelector('#dsN').value.trim()})}],m=>{
  m.querySelector('.modal').style.maxWidth='620px';const up=()=>{const X=layerById(m.querySelector('#dsL').value),lv=srLevelOfLayer(X);m.querySelector('#dsLv').innerHTML=lv?srBadge(lv,true):'';m.querySelector('#dsN').value=X.name+' (DOS)';
   const mx=Math.max(...srCols(X).map(c=>rasStats(X,c.b).max)),c1=m.querySelector('#ds1');c1.disabled=!(mx<=1.6);if(c1.disabled)c1.checked=false};m.querySelector('#dsL').onchange=up;up()});
 if(!v||!v.L)return;L=v.L;const lv=srLevelOfLayer(L);
 if(lv&&(lv.k==='L2'||lv.k==='dos')){const ok=await modal('Esta imagem já tem correção',`<p>${esc(lv.t)}.</p><p>Aplicar a subtração de novo desconta uma segunda vez a luz espalhada que a correção já retirou. Só continue se for para comparar os resultados em aula.</p>`,[{t:'Cancelar',v:false},{t:'Aplicar assim mesmo',primary:true,v:true}]);if(!ok)return}
 const R=L.ras,cols=srCols(L),zna=!!L.style.zeroNA,rho=v.dos1?0.01:0,G=gridOf(L);
 const res=await rasBusy('Subtraindo o pixel escuro…',async prog=>{const bands=[],dark=new Array(R.bands.length).fill(null);let k=0;
  for(let b=0;b<R.bands.length;b++){const A=R.bands[b];if(!cols.some(c=>c.b===b)){bands.push(A.slice());continue}
   const d=srQuantile(A,v.p,zna);dark[b]=d;const out=new Float32Array(A.length);for(let i=0;i<A.length;i++){const x=A[i];out[i]=x!==x||(zna&&x===0)?NaN:Math.max(0,x-d+rho)}bands.push(out);prog(++k/cols.length);await new Promise(r=>setTimeout(r,0))}
  return{bands,dark}});
 const N=addRasterLayer(v.name||L.name+' (DOS)',{...G,bands:res.bands},R.names.slice(),L.srcCrs,{});
 for(const k of['mode','rgb','band','stretch','ramp','srcRes'])if(L.style[k]!==undefined)N.style[k]=JSON.parse(JSON.stringify(L.style[k]));
 N.dos={from:L.name,p:v.p,dos1:v.dos1,dark:res.dark};hist('dos',{L:L.name,out:N.name,p:v.p,dos1:v.dos1,dark:res.dark});S.styleVer++;renderLayers();renderStyle();redraw();invalidateLayout();
 // relatório: quanto foi descontado em cada banda
 const rows=cols.map(c=>{const st=rasStats(L,c.b),d=res.dark[c.b];return{...c,d,mean:st.mean,pct:st.mean?d/st.mean*100:NaN}}),dd=srYlab(rows.map(r=>r.mean))==='reflectância'?4:0;
 const ray=rows.length>=3&&rows.every(r=>r.wl)&&rows.every((r,i)=>i===0||r.d<=rows[0].d)&&rows.every((r,i)=>i===rows.length-1||r.d>=rows.at(-1).d);
 await modal('Subtração do pixel escuro: resultado',`<p style="margin-top:0">Camada criada: <b>${esc(N.name)}</b>. O valor descontado de cada banda:</p>
  ${srChart(rows,[{name:'valor descontado',color:'#0969da',vals:rows.map(r=>r.d),bar:true}],{ylab:'valor descontado',h:230,bandMarks:false,aria:'Valor do pixel escuro por banda'})}
  <table class="clt" style="width:100%;margin-top:6px"><thead><tr><th>Banda</th><th>λ (nm)</th><th>Pixel escuro</th><th>Média da banda</th><th>% da média</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.name)}</td><td style="text-align:right">${r.wl||'—'}</td><td style="text-align:right">${srNum(r.d,dd)}</td><td style="text-align:right">${srNum(r.mean,dd)}</td><td style="text-align:right">${srNum(r.pct,1)} %</td></tr>`).join('')}</tbody></table>
  <p class="muted">${ray?'Repare que o desconto é maior no azul e diminui em direção ao infravermelho: é o espalhamento de Rayleigh (proporcional a 1/λ⁴) visto na aula 2.':'Em geral o desconto é maior no azul e menor no infravermelho, por causa do espalhamento de Rayleigh (1/λ⁴). Se aqui não for assim, a cena pode ter pouca água ou sombra, ou bruma e fumaça (espalhamento de Mie).'} Compare as duas camadas com o Identificar ou com o perfil espectral.</p>`,[{t:'Fechar',v:true,primary:true}],m=>{m.querySelector('.modal').style.minWidth='min(620px,94vw)'});
 return N}
SRF.dos=srDosDialog;

/* ================= 2. perfil espectral do pixel ================= */
async function srSpecOpen(L,first){
 const ok=x=>x&&x.gtype==='raster'&&!x.ras.emb&&srCols(x).length>=2;
 if(!ok(L)){const Ls=rasters().filter(ok);if(!Ls.length)return toast('O perfil espectral precisa de uma imagem com várias bandas (ex.: uma cena Sentinel-2 ou Landsat).',6000);
  L=Ls.find(x=>x.id===S.active)||Ls[0];
  if(Ls.length>1){const id=await modal('Perfil espectral',`<div class="row"><label>Imagem</label><select id="spL" style="flex:1">${Ls.map(x=>`<option value="${x.id}" ${x===L?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div>`,[{t:'Cancelar',v:null},{t:'Continuar',primary:true,v:m=>m.querySelector('#spL').value}]);if(!id)return;L=layerById(id)}}
 const cols=srCols(L),pts=[],MAX=8,ss=[];
 const add=(x,y)=>{const v=rasValueAt(L,x,y);if(!v||cols.every(c=>!(v[c.b]===v[c.b]))){toast('Ponto fora da imagem ou sem dado.',2500);return false}pts.push({x,y,vals:cols.map(c=>v[c.b]),name:'Ponto '+(pts.length+1)});return true};
 if(first)add(first[0],first[1]);let pick=!pts.length;
 for(;;){
  if(pick&&pts.length<MAX){const p=await pickPoint(`Perfil espectral: clique um pixel de “${L.name}” (${pts.length?'Esc volta ao gráfico':'Esc cancela'}).`);if(p)add(p[0],p[1]);else if(!pts.length)return}
  pick=false;if(!pts.length)return;
  const col=k=>DISTINCT[k%DISTINCT.length],useWL=cols.every(c=>c.wl),all=pts.flatMap(p=>p.vals),ylab=srYlab(all);
  const legend=pts.map((p,k)=>`<div style="display:flex;align-items:center;gap:6px;margin:2px 0"><span style="display:inline-block;width:18px;border-top:3px solid ${col(k)}"></span><input data-pn="${k}" type="text" value="${esc(p.name)}" style="width:150px" aria-label="Nome do ponto ${k+1}"><span class="muted" style="font-size:11px">E ${fmt(p.x,0)} · N ${fmt(p.y,0)}</span><button class="sm" data-pdel="${k}" title="Remover este ponto" aria-label="Remover ${esc(p.name)}">✕</button></div>`).join('');
  const nota=useWL?'':`<p class="muted">Os nomes das bandas não dizem o comprimento de onda; o gráfico segue a ordem das bandas. Com cenas do STAC ou bandas nomeadas como B02…B12 (Sentinel-2) e B1…B7 (Landsat), o eixo passa a ser o comprimento de onda.</p>`;
  const save=m=>m.querySelectorAll('[data-pn]').forEach(i=>{const k=+i.dataset.pn;if(pts[k])pts[k].name=i.value.trim()||('Ponto '+(k+1))});
  let del=null;
  const a=await modal(`Perfil espectral — ${esc(L.name)}`,`${srChart(cols,pts.map((p,k)=>({name:p.name,color:col(k),vals:p.vals})),{ylab,aria:'Perfil espectral dos pontos escolhidos'})}
   <div style="display:flex;flex-wrap:wrap;gap:4px 18px;align-items:flex-start;margin-top:6px"><div>${legend}</div><p class="muted" style="flex:1;min-width:220px;margin:2px 0;font-size:12px">Dê nome a cada ponto (soja, solo exposto, água…). Compare: a vegetação sadia reflete pouco no vermelho e muito no infravermelho próximo; o solo sobe devagar; a água reflete pouco e cai a quase zero no infravermelho.</p></div>${nota}`,
   [{t:'Fechar',v:m=>{save(m);return null}},{t:'Tabela (CSV)',v:m=>{save(m);return'csv'}},{t:'Limpar',v:'clr'},{t:'+ Outro ponto',primary:true,v:m=>{save(m);return'add'}}],
   m=>{m.querySelector('.modal').style.minWidth='min(700px,96vw)';m.querySelectorAll('[data-pdel]').forEach(b=>b.onclick=()=>{save(m);del=+b.dataset.pdel;m.querySelector('.mf button[data-i="0"]').click()})});
  if(del!=null){pts.splice(del,1);if(!pts.length)pick=true;continue}
  if(a==='csv'){const n=v=>v===v?String(Math.round(v*1e5)/1e5).replace('.',','):'';
   download(`perfil_espectral_${safeName(L.name)}.csv`,new Blob(['﻿banda;comprimento_onda_nm;'+pts.map(p=>`${p.name} (E ${Math.round(p.x)} N ${Math.round(p.y)})`).join(';')+'\r\n'+cols.map((c,i)=>[c.name,c.wl||'',...pts.map(p=>n(p.vals[i]))].join(';')).join('\r\n')+'\r\n'],{type:'text/csv'}));continue}
  if(a==='clr'){pts.length=0;pick=true;continue}
  if(a!=='add')return;if(pts.length>=MAX){toast(`Até ${MAX} pontos por gráfico.`,2500);continue}pick=true}}
SRF.spec=srSpecOpen;
// botão no Identificar: abre o perfil do pixel clicado
{const o=rasIdentify;rasIdentify=function(X,Y){let h=o.apply(this,arguments);
 for(const L of S.layers){if(L.gtype!=='raster'||!L.visible||L.ras.emb)continue;if(srCols(L).length<3||!rasValueAt(L,X,Y))continue;
  h+=`<p style="margin:4px 0"><button class="sm" data-spx="${L.id}" data-x="${X}" data-y="${Y}">📈 Perfil espectral${S.layers.filter(l=>l.gtype==='raster'&&l.visible).length>1?' — '+esc(L.name):''}</button></p>`}
 return h}}
$('#idPop').addEventListener('click',e=>{const b=e.target.closest('[data-spx]');if(!b)return;$('#idPop').style.display='none';srSpecOpen(layerById(b.dataset.spx),[+b.dataset.x,+b.dataset.y])});

/* ================= serviços brasileiros (Arquivo › Serviços web) ================= */
// Endereços tirados dos catálogos de metadados oficiais. O acesso direto do navegador depende de o servidor liberar o CORS.
for(const p of[['https://cnuc-mapserv.mma.gov.br/cgi-bin/mapserv','MMA — Cadastro Nacional de Unidades de Conservação (CNUC)'],
 ['https://www.snirh.gov.br/arcgis/services/SPR/Massa_dagua/MapServer/WMSServer','ANA — Massas d’água (SNIRH)']])if(!OGC_PRESETS.some(q=>q[0]===p[0]))OGC_PRESETS.push(p);

/* ================= menus ================= */
srMenu('mosaic','dos','Correção atmosférica simples (DOS)…','DOS1 (complemento Semi-Automatic Classification)',srDosDialog);
srMenu('index','spec','Perfil espectral de pixels…','Perfil espectral (complementos Value Tool, Profile Tool)',()=>srSpecOpen(null));
}
