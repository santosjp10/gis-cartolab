'use strict';
/* ============ Ponte para o QGIS (v3.1, versão de teste) ============
   1. Menu de contexto da camada (clique direito ou toque longo), com os nomes do QGIS.
   2. Edição explícita: "Alternar edição" e "Salvar edições", como no QGIS.
      Ao sair da edição com alterações, pergunta: Salvar edições, Descartar ou Cancelar. */

/* ---------- 2. sessão de edição ---------- */
const ED={l:null,sid:0,snap:null};
let edSeq=0;
function edClone(v){try{return structuredClone(v)}catch(e){return JSON.parse(JSON.stringify(v))}}
function edCloneFeat(f){const o={};for(const k in f){if(k[0]==='_')continue;const v=f[k];o[k]=v&&typeof v==='object'?edClone(v):v}return o}
function edSnapshot(L){return{feats:L.feats.map(edCloneFeat),fields:edClone(L.fields)}}
const edLayer=()=>ED.l?layerById(ED.l):null;
const edDirty=()=>!!ED.l&&H.stack.some(e=>e&&e._edS===ED.sid);
function edBegin(L){ED.l=L.id;ED.sid=++edSeq;ED.snap=edSnapshot(L);edRefresh()}
function edEnd(){ED.l=null;ED.snap=null;ED.sid=0;if(S.tool==='draw'||S.tool==='edit')setTool('pan');edRefresh()}

// toda alteração registrada no histórico da camada em edição marca a sessão
{const push0=H.push;H.push=function(e,fn){if(ED.l&&e&&e.l===ED.l)e._edS=ED.sid;const r=push0.call(H,e,fn);edRefresh();return r}}

function startEditing(L,quiet){
 if(!L)return false;
 if(L.gtype==='raster'){toast('Camadas raster não são editáveis. Selecione uma camada vetorial.',4000);return false}
 if(ED.l===L.id)return true;
 const P=edLayer();
 if(P){if(edDirty()){toast(`Salve ou descarte as edições de “${P.name}” antes de editar outra camada (clique em Alternar edição).`,6000);return false}edEnd()}
 edBegin(L);
 if(!quiet)toast(`Edição ligada em “${L.name}”. No QGIS, o mesmo botão é o lápis “Alternar edição”: sem ele ligado, nada pode ser desenhado nem alterado.`,6500);
 return true}

async function stopEditing(){
 const L=edLayer();if(!L){edEnd();return true}
 if(!edDirty()){edEnd();toast(`Edição desligada em “${L.name}”.`,2500);return true}
 const r=await modal('Parar edição',`<p>A camada <b>“${esc(L.name)}”</b> tem alterações ainda não salvas.</p><p>Deseja salvar as alterações?</p><p class="muted">No QGIS, ao desligar o lápis, aparece esta mesma pergunta. Quem escolhe <b>Descartar</b> perde tudo o que foi feito desde a última vez em que salvou.</p>`,
  [{t:'Cancelar',v:'c'},{t:'Descartar',v:'d'},{t:'Salvar edições',primary:true,v:'s'}]);
 if(r==='s'){edEnd();S.dirty=true;toast(`Edições salvas em “${L.name}”.`,3000);return true}
 if(r==='d'){edDiscard(L);return true}
 return false}

function saveEdits(){
 const L=edLayer();if(!L)return toast('Nenhuma camada em edição. Ligue antes “Alternar edição”.',4000);
 if(!edDirty())return toast('Não há edições para salvar.',2500);
 const keep=ED.l;edBegin(L);ED.l=keep;S.dirty=true;
 toast(`Edições salvas em “${L.name}”. A camada continua em edição.`,3500)}

function edDiscard(L){
 const sid=ED.sid,snap=ED.snap;
 L.feats=snap.feats.map(edCloneFeat);L.fields=edClone(snap.fields);
 H.stack=H.stack.filter(e=>!(e&&e._edS===sid));H.redo=H.redo.filter(e=>!(e&&e._edS===sid));
 if(S.sel&&S.sel.l===L.id)S.sel=null;
 edEnd();afterHistory();H.cur=H.snap();updUndoBtns();S.dirty=true;
 toast(`Edições descartadas: “${L.name}” voltou ao estado de antes.`,4000)}

async function toggleEditing(L){
 L=L||activeLayer();if(!L)return toast('Selecione uma camada no painel Camadas.',3500);
 if(ED.l===L.id)return stopEditing();
 if(ED.l){const ok=await stopEditing();if(!ok)return}
 startEditing(L)}

// desenhar e editar geometria ligam a edição da camada ativa, como lembrete do passo do QGIS
{const setTool0=setTool;setTool=function(t){
 if(t==='draw'||t==='edit'){const L=activeLayer();if(L&&L.gtype!=='raster'&&ED.l!==L.id&&!startEditing(L))t='pan'}
 return setTool0(t)}}

// editar célula da tabela também pede a camada em edição
$('#attrWrap').addEventListener('dblclick',e=>{if(!e.target.closest('td[data-f]'))return;const L=activeLayer();
 if(L&&ED.l!==L.id&&!startEditing(L)){e.stopImmediatePropagation();e.preventDefault()}},true);

// trocar a camada ativa com Desenhar ou Editar ligados: a edição acompanha (ou o desenho para)
function edActiveChanged(){if((S.tool==='draw'||S.tool==='edit')&&S.active!==ED.l)setTool(S.tool)}

// desfazer, refazer e remoção de camada atualizam o estado
{const ah0=afterHistory;afterHistory=function(){const r=ah0.apply(this,arguments);if(ED.l&&!layerById(ED.l))edEnd();edRefresh();return r}}
{const rl0=renderLayers;renderLayers=function(){const r=rl0.apply(this,arguments);if(ED.l&&!layerById(ED.l)){ED.l=null;ED.snap=null}edDecorate();return r}}

function edDecorate(){document.querySelectorAll('#layers .lyr').forEach(row=>{const on=row.dataset.id===ED.l;row.classList.toggle('editing',on);let b=row.querySelector('.edb');
 if(on&&!b){b=document.createElement('span');b.className='edb';b.title='Camada em edição (no QGIS: ícone de lápis ao lado do nome)';b.setAttribute('aria-label','em edição');b.textContent='✎';row.querySelector('.nm')?.after(b)}
 else if(!on&&b)b.remove()})}

function edRefresh(){
 const L=edLayer(),d=edDirty(),A=activeLayer();
 const tb=$('#bToggleEdit');if(tb){tb.classList.toggle('on',!!L);tb.title=L?`Parar a edição de “${L.name}” (no QGIS: Alternar edição, ícone de lápis)`:'Ligar a edição da camada ativa (no QGIS: Alternar edição, ícone de lápis)';tb.disabled=!L&&(!A||A.gtype==='raster')}
 const sb=$('#bSaveEdits');if(sb){sb.disabled=!d;sb.classList.toggle('pend',d)}
 const mt=$('#mToggleEdit');if(mt)mt.disabled=!L&&(!A||A.gtype==='raster');
 const ms=$('#mSaveEdits');if(ms)ms.disabled=!d;
 edDecorate()}

$('#bToggleEdit').onclick=()=>toggleEditing();
$('#bSaveEdits').onclick=saveEdits;
$('#mToggleEdit').onclick=()=>{document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open'));setTab('map');toggleEditing()};
$('#mSaveEdits').onclick=()=>{document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open'));saveEdits()};

// aviso ao fechar a página com edições não salvas (o projeto em si continua com salvamento automático)
addEventListener('beforeunload',e=>{if(edDirty()){e.preventDefault();e.returnValue=''}});

/* ---------- 1. menu de contexto da camada ---------- */
const lyrCtx=document.createElement('div');lyrCtx.id='lyrCtx';lyrCtx.setAttribute('role','menu');document.body.append(lyrCtx);
function ctxClose(){lyrCtx.style.display='none';lyrCtx.innerHTML=''}
function ctxSetActive(L){if(S.active!==L.id){S.active=L.id;renderLayers();renderStyle();renderTable();redraw();edActiveChanged()}}
function ctxOpen(L,x,y){
 ctxSetActive(L);
 const vec=L.gtype!=='raster',ed=ED.l===L.id,d=ed&&edDirty();
 const it=[
  ['zoom','Zoom para a camada'],
  ['table','Abrir tabela de atributos','F6',!vec],
  '-',
  vec&&['edit',(ed?'✓ ':'')+'Alternar edição'],
  vec&&['save','Salvar edições','',!d],
  vec&&'-',
  ['export',vec?'Exportar › Salvar feições como…':'Exportar › Salvar como…'],
  ['props','Propriedades…'],
  '-',
  ['rename','Renomear camada…'],
  ['remove','Remover camada']].filter(Boolean);
 lyrCtx.innerHTML=`<div class="ctxT">${esc(L.name)}</div>`+it.map(o=>o==='-'?'<hr>':`<button role="menuitem" data-c="${o[0]}" ${o[3]?'disabled':''}><span>${o[1]}</span>${o[2]?`<kbd>${o[2]}</kbd>`:''}</button>`).join('');
 lyrCtx.dataset.id=L.id;lyrCtx.style.display='block';
 const w=lyrCtx.offsetWidth,h=lyrCtx.offsetHeight;
 lyrCtx.style.left=Math.max(4,Math.min(x,innerWidth-w-4))+'px';lyrCtx.style.top=Math.max(4,Math.min(y,innerHeight-h-4))+'px';
 lyrCtx.querySelector('button:not(:disabled)')?.focus()}

/* ---------- 3. janela Propriedades da camada (abas do QGIS) ---------- */
// O painel "Estilo da camada" é levado para dentro da janela enquanto ela está aberta e volta ao fechar:
// é o mesmo painel, com os mesmos controles, dividido nas abas Simbologia e Rótulos.
const PD={el:null,L:null,tab:'sym',home:null,ph:null};
const GT_NOME={polygon:'Polígono',line:'Linha',point:'Ponto',raster:'Raster (imagem)'};
function pdTabs(L){const r=L.gtype==='raster';return[['info','Informações'],['src','Fonte'],['sym','Simbologia']].concat(r?[]:[['lbl','Rótulos'],['fld','Campos']])}
function pdInfoHTML(L){
 const bb=dataExtentOf(L),f2=v=>fmt(v,2),r=L.gtype==='raster',R=L.ras;
 const rows=[['Nome',esc(L.name)],['Tipo',GT_NOME[L.gtype]||L.gtype]];
 if(r)rows.push(['Tamanho',`${R.W} × ${R.H} pixels`],['Bandas',`${R.bands.length}${R.names&&R.names.length?' ('+R.names.map(esc).join(', ')+')':''}`]);
 else rows.push(['Feições',String(L.feats.length)],['Campos',String(L.fields.length)]);
 rows.push(['SRC de origem',esc(L.srcCrs||'—')],['SRC do projeto',esc(crsName(S.crs))+(crsEPSG(S.crs)?` (EPSG:${crsEPSG(S.crs)})`:'')]);
 if(bb&&bb.every(Number.isFinite))rows.push(['Extensão (projeto)',`x: ${f2(bb[0])} a ${f2(bb[2])}<br>y: ${f2(bb[1])} a ${f2(bb[3])}`]);
 if(!r)rows.push(['Em edição',ED.l===L.id?'sim':'não']);
 return `<table class="pdT"><tbody>${rows.map(([a,b])=>`<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</tbody></table><p class="muted">No QGIS: Propriedades da camada › Informações.</p>`}
function pdSrcHTML(L){
 return `<div class="row"><label>Nome da camada</label><input type="text" id="pdName" value="${esc(L.name)}" style="flex:1"></div>
 <div class="row"><label>SRC de origem</label><span>${esc(L.srcCrs||'—')}</span></div>
 <div class="row"><label>SRC do projeto</label><span style="flex:1">${esc(crsName(S.crs))}${crsEPSG(S.crs)?` (EPSG:${crsEPSG(S.crs)})`:''}</span><button class="sm" id="pdSrcBtn">Conferir o SRC…</button></div>
 <p class="muted">O CartoLab converte cada camada para o SRC do projeto ao abri-la. No QGIS, essa conversão acontece na hora de desenhar; o SRC da camada fica na aba Fonte e o do projeto, no canto inferior direito da janela.</p>`}
function pdFldHTML(L){
 const tp={N:'Número',C:'Texto'};
 return `<div class="row" style="gap:6px"><button class="sm" data-pf="addf">+ Novo campo…</button><button class="sm" data-pf="delf" ${L.fields.length?'':'disabled'}>Remover campo…</button><button class="sm" data-pf="calc">Calculadora de campo…</button>${L.gtype==='polygon'?'<button class="sm" data-pf="area">Calcular área (ha)</button>':''}</div>
 ${L.fields.length?`<table class="pdT"><thead><tr><th>#</th><th>Nome</th><th>Tipo</th></tr></thead><tbody>${L.fields.map((f,i)=>`<tr><td>${i+1}</td><td>${esc(f.name)}</td><td>${tp[f.t]||esc(f.t)}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">Esta camada ainda não tem campos.</p>'}
 <p class="muted">Como no QGIS, criar ou remover campos liga a edição da camada.</p>`}
function pdSplitStyle(){const st=$('#style');if(!st||!PD.el)return;let lbl=false;
 for(const c of st.children){const hasL=!!c.querySelector?.('[data-lk]');if(c.tagName==='H4'&&c.nextElementSibling&&c.nextElementSibling.querySelector('[data-lk]'))lbl=true;else if(!hasL)lbl=false;c.classList.toggle('pdLbl',lbl||hasL);c.classList.toggle('pdSym',!(lbl||hasL))}}
function pdRender(){if(!PD.el)return;const L=layerById(PD.L);if(!L)return closeProps();
 const tabs=pdTabs(L);if(!tabs.some(t=>t[0]===PD.tab))PD.tab='sym';
 PD.el.querySelector('h3 span').textContent=`Propriedades da camada — ${L.name}`;
 PD.el.querySelector('.pdTabs').innerHTML=tabs.map(([k,t])=>`<button role="tab" data-pt="${k}" aria-selected="${k===PD.tab}" class="${k===PD.tab?'on':''}">${t}</button>`).join('');
 PD.el.querySelector('.pdBody').dataset.tab=PD.tab;
 PD.el.querySelector('#pdInfo').innerHTML=PD.tab==='info'?pdInfoHTML(L):'';
 PD.el.querySelector('#pdSrc').innerHTML=PD.tab==='src'?pdSrcHTML(L):'';
 PD.el.querySelector('#pdFld').innerHTML=PD.tab==='fld'?pdFldHTML(L):'';
 pdSplitStyle()}
function openProps(L,tab){
 if(!L)return;ctxSetActive(L);if(S.tab!=='map')setTab('map');document.body.classList.remove('sideOpen');
 if(tab)PD.tab=tab;
 if(!PD.el){
  const st=$('#style');PD.home=st.parentElement;PD.ph=document.createElement('p');PD.ph.className='muted';PD.ph.textContent='O estilo está aberto na janela Propriedades da camada.';
  const bg=document.createElement('div');bg.className='modal-bg';bg.id='propDlg';
  bg.innerHTML=`<div class="modal pdM" role="dialog" aria-modal="true"><h3><span></span></h3><div class="pdTabs" role="tablist"></div><div class="mb pdBody"><div id="pdInfo"></div><div id="pdSrc"></div><div id="pdStyleSlot"></div><div id="pdFld"></div></div><div class="mf"><span class="muted" style="margin-right:auto;font-size:12px">As alterações valem na hora (no QGIS: Aplicar ou OK).</span><button class="pri" data-pclose="1">Fechar</button></div></div>`;
  document.body.append(bg);PD.el=bg;
  st.before(PD.ph);bg.querySelector('#pdStyleSlot').append(st);
  bg.addEventListener('click',pdClick);bg.addEventListener('change',pdChange)}
 PD.L=L.id;renderStyle();pdRender();
 PD.el.querySelector('.pdTabs button.on')?.focus()}
function closeProps(){if(!PD.el)return;const st=$('#style');
 if(PD.ph&&PD.ph.parentElement){PD.ph.replaceWith(st)}else if(PD.home)PD.home.append(st);
 st.querySelectorAll('.pdSym,.pdLbl').forEach(c=>c.classList.remove('pdSym','pdLbl'));
 PD.el.remove();PD.el=null;PD.L=null;renderStyle()}
async function pdClick(e){
 if(e.target.closest('[data-pclose]'))return closeProps();
 const tb=e.target.closest('[data-pt]');if(tb){PD.tab=tb.dataset.pt;pdRender();PD.el.querySelector(`[data-pt="${PD.tab}"]`)?.focus();return}
 if(e.target.id==='pdSrcBtn'){srcAssistant();return}
 const f=e.target.closest('[data-pf]');if(f&&!f.disabled){const L=layerById(PD.L);if(!L)return;
  if(f.dataset.pf==='calc'){if(!startEditing(L))return;fieldCalc();return}
  // mesmas ações da barra da tabela de atributos
  const b=document.createElement('button');b.dataset.t=f.dataset.pf;b.hidden=true;$('#attrBar').append(b);b.click();b.remove()}}
function pdChange(e){if(e.target.id!=='pdName')return;const L=layerById(PD.L),n=e.target.value.trim();if(!L||!n||n===L.name)return;
 if(L.style.legendName===L.name)L.style.legendName=n;L.name=n;S.dirty=true;renderLayers();renderStyle();renderTable();invalidateLayout();pdRender()}
{const rs0=renderStyle;renderStyle=function(){const r=rs0.apply(this,arguments);if(PD.el){if(S.active!==PD.L&&layerById(S.active))PD.L=S.active;pdRender()}return r}}
document.addEventListener('keydown',e=>{if(!PD.el)return;const bgs=document.querySelectorAll('.modal-bg');if(bgs[bgs.length-1]!==PD.el)return;
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeProps()}
 else if((e.key==='ArrowRight'||e.key==='ArrowLeft')&&e.target.closest('.pdTabs')){const bs=[...PD.el.querySelectorAll('.pdTabs button')],i=bs.indexOf(e.target),n=bs[(i+(e.key==='ArrowRight'?1:-1)+bs.length)%bs.length];n.click()}},true);

// ações da tabela que mudam a estrutura ou os dados também ligam a edição, como no QGIS
$('#attrBar').addEventListener('click',e=>{const t=e.target.dataset.t;if(!['addf','delf','delr','area','calc'].includes(t))return;const L=activeLayer();
 if(L&&L.gtype!=='raster'&&ED.l!==L.id&&!startEditing(L)){e.stopImmediatePropagation();e.preventDefault()}},true);

async function exportAs(L){
 if(L.gtype==='raster'){if(typeof rasExportDialog==='function')return rasExportDialog(L);return}
 const f=await modal(`Salvar feições como… “${esc(L.name)}”`,`<p>Formato do arquivo:</p>
  <div class="row"><label style="min-width:0"><input type="radio" name="ctxF" value="gpkg" checked> <b>GeoPackage (.gpkg)</b>: o formato padrão do QGIS</label></div>
  <div class="row"><label style="min-width:0"><input type="radio" name="ctxF" value="shp"> Shapefile (.zip)</label></div>
  <div class="row"><label style="min-width:0"><input type="radio" name="ctxF" value="geo"> GeoJSON</label></div>
  <div class="row"><label style="min-width:0"><input type="radio" name="ctxF" value="kml"> KML/KMZ (Google Earth)</label></div>
  <p class="muted">No QGIS: clique direito na camada › Exportar › Salvar feições como…</p>`,
  [{t:'Cancelar',v:null},{t:'Continuar',primary:true,v:m=>m.querySelector('input[name=ctxF]:checked').value}]);
 if(!f)return;
 ({gpkg:()=>exportGpkgDialog(L),shp:()=>exportShpDialog(L),geo:()=>exportGeoJSON(),kml:()=>gpsExportDialog('kml')})[f]()}

lyrCtx.addEventListener('click',async e=>{const b=e.target.closest('button[data-c]');if(!b||b.disabled)return;const L=layerById(lyrCtx.dataset.id),c=b.dataset.c;ctxClose();if(!L)return;
 const row=document.querySelector(`#layers .lyr[data-id="${CSS.escape(L.id)}"]`);
 if(c==='zoom'){if(S.tab!=='map')setTab('map');zoomBB(dataExtentOf(L))}
 else if(c==='table')toggleAttr(true);
 else if(c==='edit')toggleEditing(L);
 else if(c==='save')saveEdits();
 else if(c==='export')exportAs(L);
 else if(c==='props')openProps(L,'sym');
 else if(c==='rename')row?.querySelector('[data-a="rn"]')?.click();
 else if(c==='remove')row?.querySelector('[data-a="rm"]')?.click()});
lyrCtx.addEventListener('keydown',e=>{const bs=[...lyrCtx.querySelectorAll('button:not(:disabled)')],i=bs.indexOf(document.activeElement);
 if(e.key==='Escape'){e.preventDefault();ctxClose()}
 else if(e.key==='ArrowDown'){e.preventDefault();bs[(i+1)%bs.length]?.focus()}
 else if(e.key==='ArrowUp'){e.preventDefault();bs[(i-1+bs.length)%bs.length]?.focus()}});
document.addEventListener('pointerdown',e=>{if(lyrCtx.style.display==='block'&&!e.target.closest('#lyrCtx'))ctxClose()},true);
addEventListener('resize',ctxClose);addEventListener('blur',ctxClose);
$('#layers').addEventListener('scroll',ctxClose,true);

const layers=$('#layers');
layers.addEventListener('contextmenu',e=>{const row=e.target.closest('.lyr');if(!row)return;e.preventDefault();const L=layerById(row.dataset.id);if(L)ctxOpen(L,e.clientX,e.clientY)});
// toque longo (celulares que não disparam o menu de contexto)
{let t=null,p0=null;
 layers.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;const row=e.target.closest('.lyr');if(!row||e.target.closest('button,input'))return;p0=[e.clientX,e.clientY];clearTimeout(t);t=setTimeout(()=>{t=null;const L=layerById(row.dataset.id);if(L)ctxOpen(L,p0[0],p0[1])},550)});
 const cancel=e=>{if(t&&(!e||e.type!=='pointermove'||Math.hypot(e.clientX-p0[0],e.clientY-p0[1])>8)){clearTimeout(t);t=null}};
 layers.addEventListener('pointermove',cancel);layers.addEventListener('pointerup',cancel);layers.addEventListener('pointercancel',cancel)}
// clique duplo na camada: Propriedades (gesto do QGIS). O painel é redesenhado a cada clique,
// por isso o clique duplo é reconhecido pelo intervalo entre dois cliques na mesma camada.
{let last={id:null,t:0};
 layers.addEventListener('click',e=>{const row=e.target.closest('.lyr');setTimeout(edActiveChanged,0);
  if(!row||e.target.closest('button,input')){last={id:null,t:0};return}
  const id=row.dataset.id,now=performance.now();
  if(last.id===id&&now-last.t<450){last={id:null,t:0};const L=layerById(id);if(L)openProps(L,'sym')}else last={id,t:now}})}

// F6: tabela de atributos da camada ativa (atalho do QGIS)
document.addEventListener('keydown',e=>{const tag=document.activeElement.tagName;if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||document.querySelector('.modal-bg'))return;
 if(e.key==='F6'){e.preventDefault();if(!activeLayer())return toast('Selecione uma camada.');if(S.tab!=='map')setTab('map');toggleAttr(true)}});

edRefresh();renderLayers();
