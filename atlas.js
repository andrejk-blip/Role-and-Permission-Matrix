'use strict';

const app = document.getElementById('app');
const registry = 'https://cmpon-atlas.layero.dev/registry/';
const zones = {
  all: ['Вся схема ЦМПОН', [0, 0, 1727.04, 1219.92]],
  protected: ['Защищённая часть СДР и шлюз', [355, 458, 430, 620]],
  open: ['Открытая часть СДР и общие компоненты', [710, 455, 684, 740]],
  channels: ['Личные кабинеты и каналы доступа', [295, 88, 940, 510]]
};
const compare = [
  ['Методолог_ФУ','r357','Совпадает профиль'],['Администратор_ФУ','r358','Сверить функции администратора процесса'],
  ['Технический_специалист_ФУ',null,'Уточнить операции и профиль'],['Администратор_ГИС_ЦАП','r360','Сверить технические назначения'],
  ['Методолог_РУ','r361','Совпадает профиль'],['Администратор_РУ','r362','Сверить функции администратора процесса'],
  ['Технический_специалист_РУ',null,'Уточнить операции и профиль'],['Контроллер_районного_уровня','r364','Сверить с функциями координатора сбора'],
  ['Контроллер_полевого_уровня','r365','Совпадает профиль'],['Регистратор','r367','Совпадает профиль'],
  ['Переписчик_интервьюер','r366','Совпадает профиль'],['Сотрудник_ФОИВ','r369','Совпадает профиль'],
  ['Администратор_ИБ','r370','Сверить организационную область назначения'],['Разработчик_ГИС_ЦАП',null,'Разграничить разработку и сопровождение']
];
let data, zoom = 100;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pairs = Object.entries;
const chip = (href,label) => '<a class="chip" href="'+esc(href)+'">'+esc(label)+'</a>';
const empty = text => '<div class="empty">'+esc(text)+'</div>';
const options = (values, active) => values.map(([key,label]) => '<option value="'+esc(key)+'"'+(key===active?' selected':'')+'>'+esc(label)+'</option>').join('');
const named = obj => pairs(obj).map(([k,v])=>[k,v.name]);

function url(tab, params={}) {
  const q = new URLSearchParams(Object.entries(params).filter(([,v])=>v !== '' && v != null));
  return '#'+tab+(q.size?'?'+q:'');
}
function route() {
  const [page, query] = location.hash.slice(1).split('?');
  return {page:page || 'map', p:Object.fromEntries(new URLSearchParams(query))};
}
function field(key,title,values,selected,all='Все') {
  return '<label>'+esc(title)+'<select data-param="'+key+'">'+options([['',all],...values],selected || '')+'</select></label>';
}
function searchBox(value,placeholder) {
  return '<label>Поиск<input type="search" data-search value="'+esc(value)+'" placeholder="'+esc(placeholder)+'"></label>';
}
function head(title,subtitle,actions='') {
  return '<div class="heading"><div><h2>'+esc(title)+'</h2><p>'+esc(subtitle)+'</p></div><div class="row">'+actions+'</div></div>';
}
function reqURL(code) { return registry+'#req/'+data.requirements[code].uid; }
function requirementChip(code) {return chip(url('requirement',{id:code}),'ФТТ-'+code);}
function roleChip(id){return chip(url('role',{id}),data.roles[id].name);}
function componentChip(id,role=''){return chip(url('map',{component:id,role}),data.components[id].name);}
function caseEntries(cases, role='') {
  if(!cases.length)return empty('В перечне сценариев для этого отбора записей нет.');
  return '<div class="list">'+cases.map(([id,c])=>'<a class="entry" href="'+url('case',{id})+'"><span class="id">'+id+' · '+esc(c.stage)+'</span><strong>'+esc(c.name)+'</strong><small>Основной актор · '+esc(data.roles[c.actor].name)+(role && role!==c.actor?' · Выбранная роль участвует':'')+'</small></a>').join('')+'</div>';
}
function casesFor(c,r) {
  return pairs(data.cases).filter(([,v])=>(!c||v.components.includes(c)) && (!r || v.participants.includes(r) || v.actor===r));
}
function operation(r,c){return data.roles[r]?.links.find(([id])=>id===c)?.[1];}
function mapView(p){
  const role = Object.hasOwn(data.roles,p.role)?p.role:'';
  const component = Object.hasOwn(data.components,p.component)?p.component:'';
  const zone = Object.hasOwn(zones,p.zone)?p.zone:'all';
  const area=zones[zone][1], title=zones[zone][0];
  const mouseBoxes = pairs(data.components).flatMap(([k,c])=>c.boxes.map(([x,y,w,h],i)=>{
    const state = k===component?'selected':role&&operation(role,k)?'op':role&&casesFor(k,role).length?'uc':'';
    return '<a href="'+esc(url('map',{component:k,role,zone}))+'" tabindex="'+(i===0?0:-1)+'" aria-label="'+esc(c.name)+'"><title>'+esc(c.name)+'</title><rect class="region '+state+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="2"/></a>';
  })).join('');
  const chosen=component && data.components[component];
  const inspector = chosen ? componentDetail(component,role) : role ? roleIntro(role) :
    '<p class="over">Навигация по схеме</p><h3>Выберите компонент</h3><p>Нажмите на блок схемы или выберите его из списка. В карточке появятся функции, профили ФТТ и сценарии.</p><div class="chipset">'+['collection','open','secure','design','quality'].map(k=>componentChip(k)).join('')+'</div>';
  return head('Компонентная схема ЦМПОН','Редакция от 11 ноября 2026 года · приложение Б к ФТТ 5.9',chip('sources/cmpon-2026-11-11.pdf','Открыть PDF ↗'))+
    '<div class="tools">'+field('role','Наложить роль',named(data.roles),role,'Без выделения роли')+field('component','Компонент или объект',named(data.components),component,'Выбрать на схеме')+(role||component?chip('#map','Сбросить выбор'):'')+'</div>'+
    '<div class="layout"><div class="panel mapbox"><div class="mapbar"><label>Вид <select data-param="zone">'+options(pairs(zones).map(([k,v])=>[k,v[0]]),zone)+'</select></label><div class="row"><button data-zoom="minus" aria-label="Уменьшить">−</button><span id="zoomLevel">'+zoom+'%</span><button data-zoom="plus" aria-label="Увеличить">+</button><button data-zoom="fit">Вписать</button></div></div>'+
    '<div class="map-scroll" tabindex="0" aria-label="Схема, область прокрутки"><svg class="map-svg" style="width:'+zoom+'%" viewBox="'+area.join(' ')+'" aria-label="'+esc(title)+'" role="group"><image width="'+data.bounds[2]+'" height="'+data.bounds[3]+'" href="sources/cmpon-map.webp"/>'+mouseBoxes+'</svg></div>'+
    '<div class="legend"><span><i class="key"></i>Операция профиля ФТТ</span><span><i class="key uc"></i>Участие в сценарии</span><span><i class="key sel"></i>Выбранный блок</span></div></div><aside class="detail" aria-live="polite">'+inspector+'</aside></div>';
}
function roleIntro(id) {
  const r=data.roles[id]; return '<p class="over">'+esc(r.kind)+'</p><h3>'+esc(r.name)+'</h3><p>'+esc(r.description)+'</p>'+
    '<div class="chipset">'+chip(url('role',{id}),'Карточка роли →')+chip(url('cases',{role:id}),'Сценарии роли')+'</div>'+
    '<h3>Операции на карте</h3><div class="chipset">'+(r.links.length?r.links.map(([k])=>componentChip(k,id)).join(''):'Место выполнения уточняется.')+'</div>';
}
function architectureChip(k,r) {
  if(k==='support')return '';
  const params=new URLSearchParams({view:'plan',module:k,tab:'roles'});
  if(r)params.set('role',r);
  return chip(registry+'architecture.html#'+params,'Открыть на компонентной схеме');
}
function componentDetail(k,r){
  const c=data.components[k], relevant=casesFor(k,r), ops=pairs(data.roles).filter(([id])=>(!r||r===id)&&operation(id,k));
  return '<p class="over">'+esc(c.group)+'</p><h2>'+esc(c.name)+'</h2><p>'+esc(c.description)+'</p>'+architectureChip(k,r)+
    (r?'<p class="tag">'+esc(data.roles[r].name)+'</p>':'')+
    (c.dt?'<details><summary>Основание в ДТ 2.7</summary><p>Приложение Б, строка '+c.dt+'. '+esc(data.appendix[c.dt][0])+'</p><small>'+esc(data.appendix[c.dt][1])+'</small></details>':'')+
    (c.figures.length?'<div class="chipset">'+c.figures.map(n=>chip(url('figure',{id:n}),'ФТТ · рис. Б.'+n)).join('')+'</div>':'')+
    '<h3>Операции по профилям ФТТ</h3>'+(ops.length?ops.map(([id,v])=>'<p class="small">'+roleChip(id)+' '+esc(operation(id,k))+' '+requirementChip(v.source)+'</p>').join(''):empty('Отдельная операция для этого отбора в профилях не выделена.'))+
    '<h3>Сценарии · '+relevant.length+'</h3>'+caseEntries(relevant.slice(0,4),r)+(relevant.length>4?'<p>'+chip(url('cases',{component:k,role:r}),'Все сценарии ('+relevant.length+')')+'</p>':'');
}
const norm = v=>String(v||'').toLocaleLowerCase('ru').replace(/ё/g,'е');
function roleList(p){
  const kinds=[...new Set(Object.values(data.roles).map(r=>r.kind))];
  const rs=pairs(data.roles).filter(([,r])=>(!p.kind||r.kind===p.kind)&&norm(r.name+' '+r.description).includes(norm(p.q)));
  return head('Роли и участники','Профили из ФТТ, рабочие роли и участники сценариев имеют отдельные карточки.')+'<div class="tools">'+searchBox(p.q,'Название или функция')+field('kind','Тип записи',kinds.map(k=>[k,k]),p.kind)+'</div><p class="note">'+rs.length+' записей</p><div class="grid">'+rs.map(([id,r])=>'<a class="entry" href="'+url('role',{id})+'"><small>'+esc(r.kind)+'</small><strong>'+esc(r.name)+'</strong><small>Сценариев · '+casesFor('',id).length+'</small></a>').join('')+'</div>'+(!rs.length?empty('Роли по запросу не найдены.'):'');
}
function processView(){
  const stages=[...new Set(Object.values(data.cases).map(c=>c.stage))];
  return head('Процесс обследования','Направления рабочего перечня. В каждом можно перейти к актору, результату операции и пункту ФТТ.')+
    '<div class="grid">'+stages.map(stage=>{
      const cases=filteredCases({stage}), ids=[...new Set(cases.map(([,c])=>c.actor))];
      const comps=[...new Set(cases.flatMap(([,c])=>c.components))];
      return '<section class="panel"><p class="over">'+cases[0][0]+' – '+cases[cases.length-1][0]+'</p><h3>'+esc(stage)+'</h3><p class="small">'+esc(ids.map(k=>data.roles[k].name).join(', '))+'</p><div class="chipset">'+comps.map(k=>componentChip(k)).join('')+'</div>'+chip(url('cases',{stage}),'Открыть сценарии · '+cases.length)+'</section>';
    }).join('')+'</div>';
}
function roleView(id){
  const r=data.roles[id], cs=casesFor('',id);
  return head(r.name,r.kind,chip(url('map',{role:id}),'Подсветить на схеме →')+chip('#roles','Все роли'))+
    '<div class="twocol"><section class="panel"><h3>Назначение профиля</h3><p>'+esc(r.description)+'</p>'+
    (r.source?'<p>'+(id.startsWith('s')?'Таблица специальных ролей при п. 7.15.430. ':'')+requirementChip(r.source)+'</p>':'')+
    '<h3>Операции и компоненты</h3>'+(r.links.length?r.links.map(([k,a])=>'<p>'+componentChip(k,id)+' '+esc(a)+'</p>').join(''):empty('Отдельная привязка операции к блоку схемы требует уточнения.'))+
    '</section><section class="panel"><h3>Сценарии · '+cs.length+'</h3>'+caseEntries(cs,id)+'</section></div>';
}
function filteredCases(p){
  const q=norm(p.q).trim(),qCode=q.replace(/^фтт[-\s]*/,'');
  return casesFor(p.component,p.role).filter(([id,c])=>(!p.stage||p.stage===c.stage)&&(!q||norm([id,c.name,c.goal,c.result].join(' ')).includes(q)||Object.values(c.refs).includes(qCode)||Object.hasOwn(c.refs,qCode)));
}
function caseList(p){
  const cs=filteredCases(p),stages=[...new Set(Object.values(data.cases).map(c=>c.stage))];
  return head('Сценарии использования','От действия пользователя к компонентам, участникам и требованиям.', '<button data-export="cases">Скачать CSV</button>')+
    '<div class="tools">'+searchBox(p.q,'Код, название или пункт ФТТ')+field('stage','Направление',stages.map(s=>[s,s]),p.stage)+field('role','Участник',named(data.roles),p.role)+field('component','Компонент',named(data.components),p.component)+chip('#cases','Сбросить')+'</div><p class="note">Сценариев в выборке · '+cs.length+'</p>'+caseEntries(cs,p.role);
}
function caseView(id){
  const c=data.cases[id];return head(c.name,id+' · '+c.stage,chip('#cases','Все сценарии'))+
    '<div class="twocol"><div class="panel"><h3>Основной актор</h3>'+roleChip(c.actor)+'<h3>Цель</h3><p>'+esc(c.goal)+'</p><h3>Результат</h3><p>'+esc(c.result)+'</p><h3>Охватываемые роли</h3><div class="chipset">'+c.participants.map(roleChip).join('')+'</div><h3>Компоненты по содержанию сценария</h3><div class="chipset">'+c.components.map(k=>componentChip(k,c.actor)).join('')+'</div>'+(c.outcome?'<h3>Образ результата</h3><p>'+esc(c.outcome)+'</p>':'')+'</div>'+
    '<section class="panel"><h3>Трассировка требований</h3><p class="note">Исходная нумерация сохранена из перечня сценариев. Соответствие редакции 5.9 взято из истории требований СУТ.</p><table><thead><tr><th>ФТТ 5.8</th><th>ФТТ 5.9</th></tr></thead><tbody>'+pairs(c.refs).map(([old,v])=>'<tr><td>'+old+'</td><td>'+(typeof v==='string'?requirementChip(v):v?.context?'<details><summary>Поясняющий абзац</summary>'+esc(v.context)+'</details>':'Требуется сверка')+'</td></tr>').join('')+'</tbody></table></section></div>';
}
function reqView(id){
  const r=data.requirements[id],cs=pairs(data.cases).filter(([,c])=>Object.values(c.refs).includes(id));
  const rs=pairs(data.roles).filter(([,v])=>v.source===id);
  return head('ФТТ-'+id,'ФТТ ГИС ЦАП · редакция 5.9',chip(reqURL(id),'Карточка требования в СУТ ↗'))+'<div class="twocol"><section class="panel"><h3>Формулировка</h3><p>'+esc(r.text)+'</p>'+(rs.length?'<h3>Профили</h3><div class="chipset">'+rs.map(([k])=>roleChip(k)).join('')+'</div>':'')+'</section><section class="panel"><h3>Связанные сценарии · '+cs.length+'</h3>'+caseEntries(cs)+'</section></div>';
}
function matrixView(p){
  const rs=pairs(data.roles).filter(([id])=>!p.role||p.role===id), cols=pairs(data.components).filter(([id])=>!p.component||p.component===id);
  return head('Матрица ролей и компонентов','«ФТТ» открывает операцию профиля. «СЦ» указывает на участие в сценарии. Прочерк означает, что связь пока не установлена.', '<button data-export="matrix">Скачать CSV</button><button data-print>Печать</button>')+
    '<div class="tools">'+field('role','Роль или участник',named(data.roles),p.role)+field('component','Компонент',named(data.components),p.component)+chip('#matrix','Сбросить')+'</div>'+
    '<div class="scroll-table" tabindex="0" aria-label="Матрица с горизонтальной прокруткой"><table class="matrix"><thead><tr><th>Роль / компонент</th>'+cols.map(([k,c])=>'<th><a href="'+url('map',{component:k})+'">'+esc(c.name)+'</a></th>').join('')+'</tr></thead><tbody>'+rs.map(([id,r])=>'<tr><th><a href="'+url('role',{id})+'">'+esc(r.name)+'</a></th>'+cols.map(([k])=>{const op=operation(id,k),n=casesFor(k,id).length;return '<td>'+(op?'<a class="badge-op" title="'+esc(op)+'" href="'+esc(url('map',{role:id,component:k}))+'">ФТТ</a> ':'')+(n?'<a class="badge-uc" href="'+esc(url('cases',{role:id,component:k}))+'">СЦ '+n+'</a>':'')+(!n&&!op?'—':'')+'</td>';}).join('')+'</tr>').join('')+'</tbody></table></div><p class="note">Выдачу доступа определяет действующее назначение на конкретную операцию и объект. Ограничения '+requirementChip('7.15.377')+' '+requirementChip('7.15.383')+'</p>';
}
function sourcesView(){
  return head('Источники и редакции','Основания карты полномочий и соответствие предыдущей матрице.')+
    '<div class="twocol"><section class="panel"><h3>Компонентная схема · 11.11.2026</h3><p>PDF и лист «Компонентная схема ЦМПОН ОЕ» из draw.io. Общий вид и два увеличенных фрагмента на карте получены из одного PDF.</p><div class="download"><a download href="sources/cmpon-2026-11-11.pdf">Скачать PDF</a><a download href="sources/cmpon-2026-11-11.drawio">Скачать лист draw.io</a></div>'+
    '<h3>ФТТ ГИС ЦАП · 5.9 от 30.11.2026</h3><p>Раздел 7.15 задаёт границы компонентов, функции ролей и специальные назначения. В приложении Б приведены подписи к рисункам Б.13–Б.15. Графический оригинал ЦМПОН взят из файла от 11 ноября.</p><a href="'+registry+'sources/ftt-5.9.docx">Скачать ФТТ 5.9 · DOCX</a>'+
    '<h3>Дополнительные требования ЦМПОН · 2.7 от 27.11.2026</h3><p>В приложении Б указано, какие разделы и требования относятся к каждому элементу схемы.</p><div class="download"><a href="'+registry+'sources/cmpon-dt-2.7.docx">Скачать ДТ 2.7 · DOCX</a><a href="'+registry+'cmpon.html">Открыть перечень ДТ</a></div>'+
    '<h3>Перечень сценариев использования ЦМПОН</h3><p>73 записи. Коды, акторы, цели, результаты и ссылки на ФТТ 5.8 перенесены из рабочего перечня. Компоненты сопоставлены по содержанию операций. Ссылки на ФТТ 5.9 прослеживаются до каждого исходного номера.</p><button data-export="all-cases">Скачать перечень · CSV</button></section>'+
    '<section class="panel"><h3>Структурные диаграммы ФТТ</h3><div class="list">'+pairs(data.figures).map(([k,v])=>'<a href="'+url('figure',{id:k})+'"><b>Б.'+k+'</b> · '+esc(v)+'</a>').join('')+'</div></section></div>'+
    '<section class="panel section-title"><h3>Сверка с исходной матрицей</h3><p>Ранее в матрице было 14 ролей и 17 модулей. Для неоднозначных соответствий указано, что требуется проверить. Коды доступа исходной редакции доступны в архиве.</p><a href="legacy.html">Открыть исходную матрицу</a><div class="scroll-table"><table><thead><tr><th>Исходное название</th><th>Профиль ФТТ 5.9 для сверки</th><th>Результат</th></tr></thead><tbody>'+compare.map(([name,id,status])=>'<tr><td>'+esc(name)+'</td><td>'+(id?roleChip(id):'Открытый вопрос')+'</td><td>'+esc(status)+'</td></tr>').join('')+'</tbody></table></div></section>';
}
function figureView(id){
  return head('Рисунок Б.'+id,data.figures[id],chip('#sources','Все источники'))+'<section class="panel"><a href="sources/b'+id+'.webp"><img class="fig" alt="'+esc(data.figures[id])+'" src="sources/b'+id+'.webp"></a><div class="chipset">'+pairs(data.components).filter(([,c])=>c.figures.includes(Number(id))).map(([k])=>componentChip(k)).join('')+'</div></section>';
}
function csv(mode,p){
  let rows;
  if(mode==='matrix'){
    rows=[['Роль','Компонент','Операция профиля','Пункт ФТТ 5.9','Сценарии']];
    for(const [id,r] of pairs(data.roles))for(const [k,c] of pairs(data.components)){
      if((p.role&&p.role!==id)||(p.component&&p.component!==k))continue;
      const op=operation(id,k);rows.push([r.name,c.name,op,op?r.source:'',casesFor(k,id).map(([i])=>i).join(', ')]);
    }
  }else{
    rows=[['Код','Направление','Сценарий','Основной актор','Участники','Цель','Результат','Компоненты','ФТТ 5.8','Соответствие 5.8 → 5.9','Образ результата']];
    for(const [id,c] of filteredCases(mode==='all-cases'?{}:p))rows.push([id,c.stage,c.name,data.roles[c.actor].name,c.participants.map(r=>data.roles[r].name).join(', '),c.goal,c.result,c.components.map(k=>data.components[k].name).join(', '),c.original,pairs(c.refs).map(([old,v])=>old+' → '+(typeof v==='string'?v:v?.context?'поясняющий абзац':'требует сверки')).join('; '),c.outcome]);
  }
  const bytes='\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');
  const obj=URL.createObjectURL(new Blob([bytes],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=obj;a.download='cmpon-'+mode+'-ftt-5.9.csv';a.click();setTimeout(()=>URL.revokeObjectURL(obj),1000);
}
function render(){
  const {page,p}=route(), id=p.id, func={map:mapView,roles:roleList,process:processView,cases:caseList,matrix:matrixView,sources:sourcesView}[page];
  const detail={role:[data.roles,roleView],case:[data.cases,caseView],requirement:[data.requirements,reqView],figure:[data.figures,figureView]}[page];
  if(typeof func==='function'&&Object.hasOwn({map:1,roles:1,process:1,cases:1,matrix:1,sources:1},page)) app.innerHTML=func(p);
  else if(Array.isArray(detail)&&Object.hasOwn(detail[0],id)) app.innerHTML=detail[1](id);
  else app.innerHTML=head('Страница не найдена','Проверьте ссылку или выберите раздел в меню.',chip('#map','На карту'));
  const current={role:'roles',case:'cases',requirement:'cases',figure:'sources'}[page]||page;
  for(const a of document.querySelectorAll('nav a'))if(a.dataset.tab===current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
}
app.addEventListener('change',e=>{
  if(!e.target.dataset.param)return;
  const {page,p}=route(), key=e.target.dataset.param;
  if(key==='zone'){zoom=100;}
  location.hash=url(page,{...p,[key]:e.target.value});
});
app.addEventListener('input',e=>{
  if(!e.target.matches('[data-search]'))return;
  const {page,p}=route(), val=e.target.value, pos=e.target.selectionStart;
  history.replaceState(null,'',url(page,{...p,q:val}));render();
  const input=app.querySelector('[data-search]');input.focus();input.setSelectionRange(pos,pos);
});
app.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(button?.dataset.export)csv(button.dataset.export,route().p);
  if(button?.hasAttribute('data-print'))window.print();
  if(button?.dataset.zoom){const z=button.dataset.zoom;zoom=z==='fit'?100:Math.max(100,Math.min(350,zoom+(z==='plus'?50:-50)));app.querySelector('.map-svg').style.width=zoom+'%';document.getElementById('zoomLevel').textContent=zoom+'%';}
});
window.addEventListener('hashchange',(e)=>{
  if(!data)return;
  const oldType=new URL(e.oldURL).hash.split('?')[0],newType=location.hash.split('?')[0];
  const scroll=app.querySelector('.map-scroll');const pos=scroll?[scroll.scrollLeft,scroll.scrollTop]:null;
  render();
  if(oldType!==newType)window.scrollTo(0,0);
  else if(pos&&app.querySelector('.map-scroll')){
    const prior=new URLSearchParams(new URL(e.oldURL).hash.split('?')[1]||'');
    if(prior.get('zone')===new URLSearchParams(location.hash.split('?')[1]||'').get('zone'))app.querySelector('.map-scroll').scrollTo(...pos);
    if(innerWidth<851 && route().p.component && prior.get('component')!==route().p.component)app.querySelector('.detail')?.scrollIntoView({block:'start'});
  }
});
async function start(){
  try{
    const response=await fetch('atlas.json?v=1');if(!response.ok)throw Error('load');data=await response.json();
    const profiles=Object.values(data.roles).filter(r=>r.source).length;
    document.getElementById('stats').innerHTML=[[profiles,'профилей ФТТ'],[Object.keys(data.cases).length,'сценария'],[Object.keys(data.figures).length,'диаграмм Б.1–Б.12']].map(([n,s])=>'<div class="stat"><b>'+n+'</b>'+esc(s)+'</div>').join('');
    render();
  }catch{app.innerHTML=head('Карта не загрузилась','Можно повторить загрузку или открыть исходную схему.')+'<button id="retry">Повторить</button> '+chip('sources/cmpon-2026-11-11.pdf','Открыть PDF');document.getElementById('retry').onclick=start;}
}
start();
