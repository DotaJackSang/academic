(() => {
  'use strict';
  const el=(selector, scope=document)=>scope.querySelector(selector);
  const group=(selector,scope=document)=>[...scope.querySelectorAll(selector)];
  const english=()=>document.documentElement.lang==='en';
  const t=(zh,en)=>english()?en:zh;
  const nav=group('.main-nav a,.dock a');
  const sections=group('main>section[id]');
  let frame=0;
  function mark(){
    frame=0;
    let active=sections[0];
    const border=Math.min(window.innerHeight*.32,200);
    for(const section of sections)if(section.getBoundingClientRect().top<=border)active=section;
    if(window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-3)active=sections.at(-1);
    nav.forEach(a=>{
      if(a.hash==='#'+active.id) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  function schedule(){if(!frame) frame=requestAnimationFrame(mark)}
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  window.addEventListener('load',schedule);
  group('details').forEach(d=>d.addEventListener('toggle',schedule));
  const translations=group('[data-en]').map(elem=>[elem,elem.textContent]);
  const labels=group('[data-aria]').map(elem=>[elem,elem.getAttribute('aria-label')]);
  const language=el('.language');
  const originalTitle=document.title;
  const description=el('meta[name=description]');
  const originalDescription=description.content;
  function setLanguage(en){
    document.documentElement.lang=en?'en':'zh-CN';
    document.title=en?'Hang Shao | Academic Profile · Beihang University':originalTitle;
    description.content=en?'Hang Shao, PhD student at Beihang University. Thin-walled structural dynamics, vibration control and energy harvesting.':originalDescription;
    translations.forEach(([node,zh])=>node.textContent=en?node.dataset.en:zh);
    labels.forEach(([node,zh])=>node.setAttribute('aria-label',en?node.dataset.aria:zh));
    el('span',language).textContent=en?'中文':'EN';
    language.setAttribute('aria-label',en?'切换至中文':'Switch to English');
    group('.pat-heading a').forEach(a=>a.href=a.href.replace(/\/(zh|en)$/,en?'/en':'/zh'));
    group('.gallery figure').forEach(fig=>el('img',fig).alt=el('h3',fig).textContent);
    document.dispatchEvent(new Event('languagechange'));
    schedule();
  }
  language.addEventListener('click',()=>{
    const section=sections.find(item=>item.getBoundingClientRect().bottom>95);
    const offset=section?section.getBoundingClientRect().top:0;
    setLanguage(!english());
    const url=new URL(location.href);
    if(english())url.searchParams.set('lang','en');
    else url.searchParams.delete('lang');
    if(location.protocol!=='file:')history.replaceState(null,'',url);
    if(section&&window.scrollY>80)window.scrollBy({top:section.getBoundingClientRect().top-offset,behavior:'instant'});
  });
  // Research projects are independent of the publication filters.
  group('.open-topic').forEach(button=>button.addEventListener('click',()=>{
    const panel=document.getElementById(button.getAttribute('aria-controls'));
    panel.hidden=!panel.hidden;
    button.setAttribute('aria-expanded',String(!panel.hidden));
    schedule();
  }));
  const filters=group('[data-filter]');
  const papers=group('.paper-list li');
  const paperList=el('.paper-list');
  const paperTools=el('.paper-tools');
  const findToggle=el('.find-trigger');
  const search=el('#paper-search');
  const exportBtn=el('#bib-group');
  const topicBtn=el('#clear-topic');
  const filterInfo=el('.filter-info');
  const paperHeading=el('#papers h2');
  const topicIds=['plate','levitation'];
  const normalized=value=>value.toLowerCase().replace(/[–—-]/g,' ').replace(/\s+/g,' ').trim();
  const lookup=papers.map(node=>{
    const title=el('h3',node).textContent;
    const year=el('time',node)?.textContent||'';
    const field=node.dataset.area;
    const note=el('.research-note',node);
    const topic=el('#'+field+' .topic-title');
    const searchText=normalized([title,year,el('.authors',node).textContent,el('cite',node).textContent,node.dataset.doi||'',node.dataset.keywords,topic.textContent,topic.dataset.en,note?.textContent||'',note?.dataset.en||''].join(' '));
    return {node,year:Number(year),field,searchText,categories:node.dataset.category.split(' ')};
  });
  let filter='select',topic='';
  function readFilters(){
    const params=new URL(location.href).searchParams;
    const area=params.get('topic');
    topic=topicIds.includes(area)?area:'';
    const kind=params.get('list');
    filter=filters.some(b=>b.dataset.filter===kind)?kind:topic?'all':'select';
  }
  function rememberFilters(){
    if(location.protocol==='file:')return;
    const u=new URL(location.href);
    if(topic)u.searchParams.set('topic',topic);
    else u.searchParams.delete('topic');
    if(filter===(topic?'all':'select'))u.searchParams.delete('list');
    else u.searchParams.set('list',filter);
    u.hash='papers';
    history.replaceState(null,'',u);
  }
  function drawPapers(){
    const query=normalized(search.value);
    const tokens=query.split(' ');
    const matches=lookup.filter(r=>(!topic||topic===r.field)&&tokens.every(word=>r.searchText.includes(word)));
    for(const b of filters){
      b.setAttribute('aria-pressed',String(filter===b.dataset.filter));
      el('.count',b).textContent=matches.filter(r=>r.categories.includes(b.dataset.filter)).length;
    }
    const visible=matches.filter(r=>r.categories.includes(filter));
    if(filter==='all'||filter==='first')visible.sort((a,b)=>b.year-a.year);
    const n=visible.length;
    for(const r of lookup)r.node.hidden=!visible.includes(r);
    for(const r of visible)paperList.appendChild(r.node);
    el('.criteria').hidden=filter!=='select';
    el('.draft-note').hidden=filter!=='draft';
    el('.no-matches').hidden=n>0;
    topicBtn.hidden=!topic;
    if(topic){
      const title=el('#'+topic+' .topic-title').textContent;
      el('span',topicBtn).textContent=title;
      topicBtn.setAttribute('aria-label',t('取消筛选：','Clear topic: ')+title);
    }
    const total=t('共 '+n+' 篇',n+(n===1?' result':' results'));
    filterInfo.hidden=!query&&!topic;
    el('#match-total').textContent=total;
    el('#filter-result').textContent=total;
    exportBtn.hidden=filter==='draft';
    exportBtn.disabled=!n;
    el('span',exportBtn).textContent=t('导出 BibTeX','Export BibTeX')+' ('+n+')';
    search.placeholder=search.getAttribute('aria-label');
    schedule();
  }
  function toggleSearch(open){
    paperTools.hidden=!open;
    findToggle.setAttribute('aria-expanded',String(open));
    if(!open)search.value='';
    drawPapers();
    if(open)search.focus({preventScroll:true});
  }
  findToggle.addEventListener('click',()=>toggleSearch(paperTools.hidden));
  search.addEventListener('input',drawPapers);
  search.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      event.preventDefault();
      if(search.value){search.value='';drawPapers()}
      else{toggleSearch(false);findToggle.focus()}
    }
  });
  filters.forEach(b=>b.addEventListener('click',()=>{
    filter=b.dataset.filter;
    rememberFilters();
    drawPapers();
  }));
  topicBtn.addEventListener('click',()=>{
    topic='';rememberFilters();drawPapers();
    el('[data-filter="'+filter+'"]').focus({preventScroll:true});
  });
  el('.reset-search').addEventListener('click',()=>{
    search.value='';topic='';filter='all';rememberFilters();drawPapers();
    (paperTools.hidden?el('[data-filter="all"]'):search).focus({preventScroll:true});
  });
  function showPapers(e){
    if(e.button!==0||e.altKey||e.metaKey||e.shiftKey||e.ctrlKey||location.protocol==='file:')return;
    e.preventDefault();
    const u=new URL(e.currentTarget.href);
    if(english())u.searchParams.set('lang','en');
    if(!e.currentTarget.dataset.topic){u.searchParams.delete('topic');u.searchParams.delete('list')}
    if(u.href!==location.href)history.pushState(null,'',u);
    readFilters();toggleSearch(false);
    paperHeading.setAttribute('tabindex','-1');
    paperHeading.focus({preventScroll:true});
    el('#papers').scrollIntoView({block:'start'});
  }
  function topicLinks(){
    group('.topic-jump,.selected-entry').forEach(a=>{
      const u=new URL(location.href);
      u.searchParams.delete('list');u.searchParams.delete('topic');u.hash='papers';
      if(a.dataset.topic)u.searchParams.set('topic',a.dataset.topic);
      if(english())u.searchParams.set('lang','en');else u.searchParams.delete('lang');
      a.href=u.href;
    });
  }
  group('.topic-jump,.selected-entry').forEach(a=>a.addEventListener('click',showPapers));
  document.addEventListener('languagechange',()=>{topicLinks();drawPapers()});
  window.addEventListener('popstate',()=>{
    const en=new URL(location.href).searchParams.get('lang')==='en';
    if(en!==english())setLanguage(en);
    readFilters();drawPapers();
  });
  readFilters();
  setLanguage(new URL(location.href).searchParams.get('lang')==='en');
  exportBtn.addEventListener('click',()=>{
    const records=group('.paper-list li[data-doi]:not([hidden])');
    if(!records.length)return;
    const contents=records.map(li=>getCitation(li).bib).join('\n\n')+'\n';
    const url=URL.createObjectURL(new Blob([contents],{type:'application/x-bibtex;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url;a.download=['Hang-Shao',filter,topic].filter(Boolean).join('-')+'.bib';
    document.body.append(a);a.click();a.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),30000);
  });
  const citation=el('#citation');
  const viewer=el('#viewer');
  [citation,viewer,el('#plate-info')].forEach(dialog=>{
    el('.close',dialog).addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog)return;
      const box=dialog.getBoundingClientRect();
      if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();
    });
  });
  const input=el('#ref-text');
  const download=el('#save-bib');
  const copyStatus=el('#copy-status');
  const formats=group('[data-format]');
  let citationData={},bibURL='';
  function getCitation(item){
    const title=el('h3',item).textContent;
    const people=el('.authors',item).textContent;
    const journal=el('cite',item).textContent;
    const year=el('time',item).textContent;
    const issue=el('.issue',item).textContent;
    const doi=item.dataset.doi;
    const zh=el('h3',item).lang==='zh-CN';
    const text=zh
      ?people+'．'+title+'[J]．'+journal+'，'+year+'，'+issue+'．DOI: '+doi
      :people+'. '+title+'. '+journal+', '+year+', '+issue+'. https://doi.org/'+doi;
    const names=people.split(/, |、/);
    const author=names.map(name=>{
      if(zh)return '{'+name+'}';
      const parts=name.split(' ');
      const family=parts.pop();
      return family+', '+parts.join(' ');
    }).join(' and ');
    const key=(zh?'Shao':names[0].split(' ').at(-1))+year+(zh?'Harvester':title.split(' ')[0]);
    const [,volume,number,pages]=issue.match(/^(\d+)(?:\((\d+)\))?: (.*)$/);
    const fields={author,title:'{'+title+'}',journal,year,volume,number,pages:pages.replaceAll('–','--'),doi};
    const entries=Object.entries(fields).filter(([,v])=>v).map(([k,v])=>'  '+k+' = {'+v+'}');
    const bib='@article{'+key+',\n'+entries.join(',\n')+'\n}';
    return {text,bib,key};
  }
  function format(key){
    formats.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.format===key)));
    input.classList.toggle('bib',key==='bib');
    input.value=citationData[key];input.scrollTop=0;copyStatus.textContent='';
  }
  formats.forEach(b=>b.addEventListener('click',()=>format(b.dataset.format)));
  group('.ref-button').forEach(b=>b.addEventListener('click',()=>{
    citationData=getCitation(b.closest('li'));
    format('text');
    bibURL=URL.createObjectURL(new Blob([citationData.bib+'\n'],{type:'application/x-bibtex;charset=utf-8'}));
    download.href=bibURL;download.download=citationData.key+'.bib';
    citation.showModal();
  }));
  citation.addEventListener('close',()=>{
    if(bibURL)URL.revokeObjectURL(bibURL);
    bibURL='';download.removeAttribute('href');
  });
  el('#copy-ref').addEventListener('click',async()=>{
    let ok=false;
    try{await navigator.clipboard.writeText(input.value);ok=true}
    catch{
      input.focus();input.select();input.setSelectionRange(0,input.value.length);
      try{ok=document.execCommand('copy')}catch{}
    }
    copyStatus.textContent=ok?t('已复制。','Copied.'):t('已选中，请使用设备的复制功能。','Text selected. Use your device’s copy command.');
  });
  const movie=el('video',viewer);
  const picture=el('img',viewer);
  const direct=el('.video-link',viewer);
  group('.work-open').forEach(button=>button.addEventListener('click',()=>{
    const title=el('h3',button.closest('figure')).textContent;
    el('#work-name').textContent=title;
    const source=button.dataset.video;
    movie.hidden=direct.hidden=!source;
    picture.hidden=!!source;
    if(source){
      movie.setAttribute('aria-label',title);
      movie.poster=el('img',button).src;
      movie.src=direct.href=source;
    }else{
      picture.src=el('img',button).src;
      picture.alt=title;
    }
    viewer.showModal();
    if(source)movie.play().catch(()=>{});
  }));
  viewer.addEventListener('close',()=>{
    if(movie.hasAttribute('src')){
      movie.pause();
      movie.removeAttribute('src');
      movie.removeAttribute('poster');
      movie.load();
      direct.removeAttribute('href');
    }
  });
  mark();
})();
