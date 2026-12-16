'use strict';
const $ = id => document.getElementById(id);

const categories = ['Integrated espresso','Commercial espresso','Bean-to-cup','Capsule and pod','Manual lever','Drip coffee'];
const tasks = {preparation:'Preparation',drink:'Brewing',settings:'Settings',cleaning:'Cleaning',maintenance:'Maintenance',troubleshooting:'Troubleshooting'};
const flags = {normal:'✓ Normal',observation_only:'◉ Observation only',conditional:'⚠ Conditional',error_demo:'✕ Error example',uncertain:'? Uncertain'};
const relations = {
  direct_match:['✓','Direct manual match'],implicit_substep:['≈','Implicit action'],
  observation_or_check:['◉','Observation or check'],error_or_recovery:['!','Error or recovery'],
  unmapped_peripheral:['–','External equipment']
};
const support = {matched_procedure:'Manual procedure',partial_reference:'Partial reference',no_manual_procedure:'No verified procedure'};
const short = t => Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const sourceFor = e => ({title:index.videos[e.video_id]});
const manualURL=(m,p)=>index.manuals[m].split('#')[0]+'#page='+p;
const videoURL=(e,t)=>'https://www.youtube.com/watch?v='+e.video_id+'&t='+Math.floor(t)+'s';
function cover(id,vid){
  const im=$(id);
  im.onerror=()=>{im.hidden=true;};
  im.onload=()=>{im.hidden=false;};
  im.hidden=true;
  im.src='https://i.ytimg.com/vi/'+vid+'/hqdefault.jpg';
}
const rows = new Map(), steps = new Map();
let index, all, results, current, choice, last, selectedPart='', stationFront=false, replayFront=false;
let checked = {};
try { checked=JSON.parse(localStorage.getItem('coffee-manual-review-v1'))||{}; } catch {}
function el(tag,text,cls){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
function button(label,handler,cls='link'){
  const b=el('button',label,cls);
  b.addEventListener('click',handler);
  return b;
}
function link(label,url){
  const n=el('a',label);n.href=url;n.target='_blank';n.rel='noopener';return n;
}
function actionStatus(a){
  const codes=a.guidance_status==='normal'&&a.outcome==='uncertain'?[]:[a.guidance_status];
  if(a.outcome==='uncertain')codes.push('uncertain');
  return codes;
}
function badge(a,compact=false){
  const n=el('span');
  for(const k of actionStatus(a)){
    const b=el('span',compact?flags[k].split(' ')[0]:flags[k],k);
    b.title=flags[k];b.setAttribute('aria-label',flags[k]);n.append(b,' ');
  }
  return n;
}
function movement(s){
  const label=(s.atomic_label_en?.trim() || s.action_primitive.replaceAll('_',' ')).replace(/single short$/,'single short shot key').replace(/double short$/,'double short shot key');
  return label.charAt(0).toUpperCase()+label.slice(1);
}
function selectView(front,asReplay){
  const ids=asReplay?['wide','close']:['normalCam','frontCam'];
  $(ids[0]).setAttribute('aria-pressed',String(!front));
  $(ids[1]).setAttribute('aria-pressed',String(front));
  if(asReplay){replayFront=front;drawReplay();}
  else {stationFront=front;stationDrawing($('model'),current.machine_id,front,selectedPart);}
}

function exploreControl(id){
  const mid=current.machine_id, part=index.machines[mid].controls[id];
  selectedPart=id;
  stationDrawing($('model'),mid,stationFront,id);
  const located=stationDrawing($('plate'),mid,true,id);
  for(const b of $('partList').children)b.setAttribute('aria-pressed',String(b.dataset.id===id));
  const matches=[...steps.values()].filter(({a})=>a.target_control_id===id);
  const output=$('partResult');
  output.replaceChildren(el('strong',part.name+' · '+part.kind.replaceAll('_',' ')));
  if(part.manual&&part.page&&index.manuals[part.manual]){
    output.append(' · ',link('Manual p. '+part.page,manualURL(part.manual,part.page)));
  }
  const note=located?'Highlighted in the station schematic':'Check the recording for the exact position';
  output.append(el('p',note+' · '+matches.length+' recorded actions','small'));
  if(!matches.length)return;
  const select=el('select');select.setAttribute('aria-label','Examples of '+part.name);
  for(const {a,e} of matches)select.add(new Option(short(a.media_seek_start_s)+' · '+movement(a)+' · '+sourceFor(e).title,a.step_id));
  const sample=el('div',null,'example');
  function refresh(){
    const {a,e}=steps.get(Number(select.value));
    sample.replaceChildren(button('View this action in the recording',()=>openAction(e,a)));
  }
  select.onchange=refresh;refresh();output.append(select,sample);
}
function station(e){
  const m=index.machines[e.machine_id];
  $('stationMachine').value=e.machine_id;
  $('machineNote').textContent=m.note;
  const {a, e:ref}=steps.get(m.example);
  cover('example',ref.video_id);$('heroCaption').textContent=e.machine_model;
  $('exampleLink').onclick=ev=>{ev.preventDefault();openAction(ref,a);};
  $('realCaption').replaceChildren(el('span',e.machine_model+' · '),button('Recording at '+short(a.media_seek_start_s),()=>openAction(ref,a)));
  stationDrawing($('plate'),e.machine_id,true);
  $('pages').replaceChildren('Control locator · Select a part to highlight it.');
  $('partList').replaceChildren();
  const ids=Object.keys(m.controls);
  const totals=new Map();
  for(const {a} of steps.values())totals.set(a.target_control_id,(totals.get(a.target_control_id)||0)+1);
  ids.sort((a,b)=>(totals.get(b)||0)-(totals.get(a)||0));
  for(const id of ids){
    const b=button(m.controls[id].name,()=>exploreControl(id),'part');b.dataset.id=id;
    b.append(el('small',(totals.get(id)||0)+' actions'));$('partList').append(b);
  }
  $('partHeading').textContent=ids.length+' controls and accessories';
  selectedPart='';stationDrawing($('model'),e.machine_id,stationFront);
  $('partList').scrollTop=0;
  $('partResult').replaceChildren(el('p','Select a control to inspect its source page and recorded examples.','small'));
}
function pipeline(e){
  const a=e.atomic_steps.find(s=>s.linked_coarse_step_indices.length)||e.atomic_steps[0];
  const c=e.manual_coarse_steps.find(c=>c.atomic_step_ids.includes(a.step_id));
  const part=index.machines[e.machine_id].controls[a.target_control_id];
  const stages=[
    ['From the manual and the recording to an annotated task',
     [c?'Manual p. '+c.pdf_page:'No matching procedure',e.task_title_en,e.atomic_steps.length+' atomic actions'],
     'Reviewers segment each recording into usable intervals. Related actions form a procedure. The manual provides a separate description of the task.'],
    ['Building the station and its control index',
     [e.machine_model,part.name,part.kind.replaceAll('_',' ')],
     'The component register connects manual pages to machine-specific controls and observed accessories. The schematic groups controls by function. Check the manufacturer’s plate for exact geometry.'],
    ['Linking an instruction to recorded actions',
     [c?'Manual step M'+c.coarse_step_index:'No manual link',relations[a.alignment_relation][1],movement(a)],
     c?'This clause links to '+c.atomic_step_ids.length+' recorded actions in this procedure. Matching the text alone cannot confirm safe completion.':'This procedure retains actions without assigning a manual instruction.'],
    ['Following one action through the review',
     [a.action_primitive.replaceAll('_',' '),a.target_control_id,flags[a.guidance_status],a.outcome],
     'The action, its target and its observed outcome are recorded separately. A recovery link takes you to the next documented attempt when one exists.'],
    ['Synchronizing the recording and the replay',
     ['Recording at '+a.start_s+' s','Action length '+(a.end_s-a.start_s).toFixed(2)+' s','Schematic replay'],
     'Time links point to the original video. The independent replay shows each action in sequence and skips unannotated gaps.']
  ];
  $('figures').replaceChildren();
  stages.forEach(([title,labels,text],i)=>{
    const d=el('details'),flow=el('div',null,'flow');
    labels.forEach((label,j)=>{if(j)flow.append(el('b','→'));flow.append(el('span',label));});
    d.append(el('summary','Figure '+(i+1)+'. '+title),flow,el('p',text));$('figures').append(d);
  });
}
function matches(e){
  return (!$('category').value||String(e.category_id)===$('category').value)&&
    (!$('machine').value||e.machine_id===$('machine').value)&&

    (!$('task').value||e.task_category===$('task').value)&&
    (!$('status').value||e.atomic_steps.some(a=>actionStatus(a).includes($('status').value)));
}
function filter(preferred=current){
  stopAll();results=all.filter(matches);
  const picker=$('episode');picker.replaceChildren();
  for(const e of results)picker.add(new Option(e.machine_id+' · '+sourceFor(e).title+' — '+e.task_title_en,e.episode_id));
  const empty=!results.length;
  $('workspace').hidden=$('comparison').hidden=picker.disabled=empty;
  $('empty').hidden=!empty;
  $('resultCount').textContent=new Set(results.map(e=>e.video_id)).size+' videos · '+results.length+' procedures';
  if(empty){$('prev').disabled=$('next').disabled=true;$('filters').open=true;return;}
  show(results.includes(preferred)?preferred:results[0]);
}
function resetFilters(){
  for(const id of ['category','machine','task','status'])$(id).value='';
}
function openAction(e,a){
  resetFilters();$('machine').value=e.machine_id;filter(e);jump(a);
  $('manualPlayer').scrollIntoView({block:'center'});
}
function highlight(i){
  choice=i===choice?null:i;
  $('clearCoarse').hidden=choice===null;
  for(const b of document.querySelectorAll('.clause'))b.setAttribute('aria-pressed',String(Number(b.dataset.i)===choice));
  for(const a of current.atomic_steps)rows.get(a.step_id).classList.toggle('linked',a.linked_coarse_step_indices.includes(choice));
}
function manual(e){
  $('coarseSteps').replaceChildren();$('noManual').hidden=!!e.manual_coarse_steps.length;
  for(const c of e.manual_coarse_steps){
    const li=el('li'),i=c.coarse_step_index;
    const b=button(c.topic,()=>highlight(i),'clause');
    b.dataset.i=i;b.setAttribute('aria-pressed','false');
    const page=link('Manual p. '+c.pdf_page,manualURL(c.manual_id,c.pdf_page));
    const ref=el('small','M'+i+' · '+c.atomic_step_ids.length+(c.atomic_step_ids.length===1?' action · ':' actions · '));
    ref.append(page);
    
    if(c.manual_support_status!=='matched_procedure')ref.append(' · Partial reference');
    if(c.publisher_status!=='official')ref.append(' · Third-party host');
    li.append(b,ref);$('coarseSteps').append(li);
  }
}
function seekButton(a,t,fn,clock){
  const b=button(short(t)+(clock==='Replay'?'.'+Math.floor((t%1)*10+1e-6):''),fn,'seek');
  b.title=clock+' · '+t.toFixed(3)+' s';
  b.setAttribute('aria-label','Play '+movement(a)+' at '+short(t)+' · '+clock);return b;
}
function timeline(e){
  rows.clear();$('atomicRows').replaceChildren();
  for(const a of e.atomic_steps){
    const row=el('div',null,'row'),name=el('div',movement(a)),tags=el('div');
    const check=el('input');check.type='checkbox';check.checked=!!checked[a.step_id];
    check.setAttribute('aria-label','Reviewed · '+movement(a));
    check.onchange=()=>{
      checked[a.step_id]=check.checked;
      try{localStorage.setItem('coffee-manual-review-v1',JSON.stringify(checked));}
      catch{$('playerMessage').textContent='Review saved for this visit only.';}
    };
    const extra=el('small',a.target_control_id+' · '+relations[a.alignment_relation][1]);
    if(!a.linked_coarse_step_indices.length)extra.append(' · No manual link');
    name.append(extra);
    for(const i of a.linked_coarse_step_indices)tags.append(button('M'+i,()=>highlight(i),'tag'));
    for(const sid of a.recovery_step_ids){
      const dest=steps.get(sid);
      if(dest)name.append(' ',button('See recovery at '+short(dest.a.media_seek_start_s),()=>openAction(dest.e,dest.a)));
    }
    row.append(badge(a,true),seekButton(a,a.media_seek_start_s,()=>{jump(a);$('manualPlayer').scrollIntoView({block:'center'});},'Recording'),name,tags,check);
    rows.set(a.step_id,row);$('atomicRows').append(row);
  }
  $('timelineSummary').textContent='Click a time to play the recording. Select a manual step to highlight its actions.';
}

let player, api, request=0, poll, selected, raf, playhead=0, started=0, sequence=[], duration=0, focusAction;
function loadAPI(){
  if(window.YT?.Player)return Promise.resolve();
  if(api)return api;
  api=new Promise((resolve,reject)=>{
    const script=el('script');
    const timer=setTimeout(reject,8500);
    window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve();};
    script.src='https://www.youtube.com/iframe_api';script.onerror=reject;
    document.head.append(script);
  }).catch(e=>{api=null;throw e;});
  return api;
}
function pauseReplay(){
  cancelAnimationFrame(raf);raf=0;$('playBoth').textContent='Play sequence';
}
function stopAll(){
  request++;clearInterval(poll);pauseReplay();
  player?.destroy?.();player=null;
  $('mount').replaceChildren();$('loadVideo').hidden=false;
}
function inspect(a){
  if(selected===a)return;
  selected=a;
  for(const [id,r] of rows)r.classList.toggle('current',id===a?.step_id);
  $('currentBadges').replaceChildren();
  $('feedback').textContent=$('guidance').textContent='';
  $('currentLabel').textContent=a?movement(a):'Outside the annotated intervals';
  if(!a)return;
  $('currentBadges').append(badge(a),' · '+relations[a.alignment_relation][1]);
  $('feedback').textContent=(a.captions.length?a.captions.join(' → ')+' · ':'')+'Observed outcome · '+a.outcome.replaceAll('_',' ');
  $('guidance').textContent=({conditional:'Conditions apply. Check the manufacturer’s instructions.',
    observation_only:'Observation only. This is not an instruction.',error_demo:'Error example. Check the recovery link in the timeline.'})[a.guidance_status]||
    (a.outcome==='uncertain'?'The outcome could not be established from the recording.':'');
  $('source').href=videoURL(current,a.start_s);
  if($('follow').checked&&!raf){
    playhead=sequence.find(x=>x.a===a).offset;drawReplay();
  }
}
function show(e){
  stopAll();
  const changed=current?.machine_id!==e.machine_id;
  current=e;selected=undefined;choice=null;$('clearCoarse').hidden=true;
  $('episode').value=e.episode_id;
  const i=results.indexOf(e);
  $('prev').disabled=i===0;$('next').disabled=i===results.length-1;
  $('taskTitle').textContent=e.task_title_en+' · '+sourceFor(e).title;
  const pages=[...new Set(e.manual_coarse_steps.map(c=>c.pdf_page))];
  $('episodeInfo').textContent=[tasks[e.task_category],e.machine_model,pages.length?'Manual pages '+pages.join(', '):'No verified procedure',e.atomic_steps.length+' steps'].join(' · ');
  $('videoTitle').textContent='Original recording';
  $('source').textContent='Watch on YouTube ↗';$('playerMessage').textContent='';
  if(changed)station(e);
  manual(e);timeline(e);pipeline(e);
  cover('poster',e.video_id);
  const first=e.atomic_steps[0];
  $('loadVideo').querySelector('span').textContent='▶  Play recording from '+short(first.start_s);
  $('loadVideo').onclick=()=>jump(first);
  $('replayTitle').textContent=e.task_title_en+' · '+e.machine_model;
  playhead=duration=0;
  sequence=e.atomic_steps.map(a=>{
    const offset=duration;
    duration+=a.end_s-a.start_s;
    return {a,offset};
  });
  $('scrub').max=duration;
  inspect(first);drawReplay();
  history.replaceState(null,'','#'+e.episode_id);
}
async function jump(a){
  pauseReplay();inspect(a);
  const token=++request;
  const vid=current.video_id,t=a.start_s;
  const fail=()=>{
    if(token!==request)return;
    stopAll();
    $('playerMessage').replaceChildren('Embedded playback is unavailable here. ',link('Open the source at '+short(t)+' ↗',videoURL(current,t)));
  };
  if(player?.seekTo){
    player.seekTo(t,true);player.playVideo();return;
  }
  $('playerMessage').textContent='Connecting to YouTube…';
  try {
    await loadAPI();if(token!==request)return;
    $('loadVideo').hidden=true;
    const child=el('div');$('mount').replaceChildren(child);
    const session= new YT.Player(child,{
      host:'https://www.youtube-nocookie.com',videoId:vid,width:'100%',height:'100%',
      playerVars:{playsinline:1,autoplay:1,start:Math.floor(t),origin:location.origin,rel:0},
      events:{
        onReady:ev=>{
          if(token!==request){ev.target.destroy();return;}
          player=ev.target;player.seekTo(t,true);player.playVideo();
          $('playerMessage').textContent='';
          poll=setInterval(()=>{
            if(!player||player.getPlayerState()!==1||!$('follow').checked)return;
            const now=player.getCurrentTime();
            const active=current.atomic_steps.findLast(x=>x.start_s<=now&&now<x.end_s);
            inspect(active);
          },180);
        },
        onError:()=>{
          if(player===session||token===request){
            const when=selected?.start_s??t;stopAll();
            $('playerMessage').replaceChildren('YouTube restricted embedded playback. ',link('Open the original video ↗',videoURL(current,when)));
          }
        },
        onAutoplayBlocked:()=>{if(player===session)$('playerMessage').textContent='Press play in the YouTube player to continue.';}
      }});
    setTimeout(()=>{if(token===request&&!player)fail();},10500);
  }catch{fail();}
}
function drawReplay(){
  const {a,offset}=sequence.findLast(x=>x.offset<=playhead)||sequence[0];
  const p=Math.min(1,(playhead-offset)/(a.end_s-a.start_s));
  const located=stationDrawing($('animation'),current.machine_id,replayFront,a.target_control_id,p,a.action_primitive,a.side);
  if(focusAction!==a){
    focusAction=a;
    $('running').replaceChildren(el('strong',movement(a)),el('br'),badge(a),' · '+(located?'Control highlighted':'No schematic target'));
    $('watch').textContent='Watch at '+short(a.start_s)+' in the recording';
    $('watch').onclick=()=>openAction(current,a);
  }
  $('animationTime').textContent=short(playhead)+' / '+short(duration)+' · Action '+(sequence.findIndex(x=>x.a===a)+1)+' of '+sequence.length;
  $('scrub').value=playhead;
}
function tick(time){
  playhead=Math.min(duration,Math.max(0,(time-started)/1000));drawReplay();
  if(playhead>=duration)pauseReplay();else raf=requestAnimationFrame(tick);
}
$('playBoth').onclick=()=>{
  if(raf){pauseReplay();return;}
  player?.pauseVideo?.();
  if(playhead>=duration)playhead=0;
  started=performance.now()-playhead*1000;$('playBoth').textContent='Pause sequence';raf=requestAnimationFrame(tick);
};
$('scrub').oninput=()=>{pauseReplay();playhead=Number($('scrub').value);drawReplay();};

$('normalCam').onclick=()=>selectView(false,false);$('frontCam').onclick=()=>selectView(true,false);
$('wide').onclick=()=>selectView(false,true);$('close').onclick=()=>selectView(true,true);
$('clearCoarse').onclick=()=>highlight(choice);
$('prev').onclick=()=>show(results[results.indexOf(current)-1]);
$('next').onclick=()=>show(results[results.indexOf(current)+1]);
$('episode').onchange=()=>show(results.find(e=>e.episode_id===$('episode').value));
for(const id of ['category','machine','task','status'])$(id).onchange=()=>filter();
$('stationMachine').onchange=()=>{
  resetFilters();$('machine').value=$('stationMachine').value;filter();
};
$('reset').onclick=$('resetEmpty').onclick=()=>{resetFilters();filter();};
function navigateHash(){
  const id=location.hash.slice(1);
  const e=all.find(r=>r.episode_id===id);
  if(e){resetFilters();filter(e);$('tasks').scrollIntoView();}
  else if(['parts','pipeline','tasks','replay','station'].includes(id))$(id).scrollIntoView();
}
async function load(path){
  const response=await fetch(path);
  if(!response.ok)throw Error(path+' · HTTP '+response.status);
  return response.text();
}
async function start(){
  const hash=location.hash;
  index=JSON.parse(await load('study.json?v=2'));
  for(const m of Object.values(index.machines)){
    for(const [id,[name,kind,manual,page]] of Object.entries(m.controls))m.controls[id]={name,kind,manual,page};
  }
  all=index.procedures.map(([mid,vid,title,category,clauses,acts],n)=>{
    const atomic_steps=acts.map(([id,start,end,label,control,primitive,links,relation,safety,outcome,side,recovery,captions])=>({
      step_id:id,start_s:start,end_s:end,media_seek_start_s:start,atomic_label_en:label,target_control_id:control,
      action_primitive:primitive,linked_coarse_step_indices:links,alignment_relation:relation,
      guidance_status:safety,outcome,side,recovery_step_ids:recovery,captions
    }));
    const manual_coarse_steps=clauses.map(([topic,manual_id,pdf_page,manual_support_status,publisher_status],i)=>({
      topic,manual_id,pdf_page,manual_support_status,publisher_status,coarse_step_index:i+1,
      atomic_step_ids:atomic_steps.filter(a=>a.linked_coarse_step_indices.includes(i+1)).map(a=>a.step_id)
    }));
    return {machine_id:mid,category_id:Math.ceil(Number(mid)/3),video_id:vid,task_title_en:title,
      machine_model:index.machines[mid].name,task_category:category,atomic_steps,manual_coarse_steps,
      episode_id:'study-'+vid+'-'+atomic_steps[0].step_id,source_start_s:atomic_steps[0].start_s};
  });
  all.sort((a,b)=>a.machine_id.localeCompare(b.machine_id)||a.video_id.localeCompare(b.video_id)||a.source_start_s-b.source_start_s);
  const names=new Map();
  for(const e of all){
    names.set(e.machine_id,e.machine_model);
    for(const a of e.atomic_steps)steps.set(a.step_id,{a,e});
  }
  $('stationMachine').replaceChildren();
  for(const [id,name] of names){
    for(const select of [$('stationMachine'),$('machine')])select.add(new Option(id+' · '+name,id));
  }
  categories.forEach((c,i)=>$('category').add(new Option(c,i+1)));
  for(const [id,name] of Object.entries(tasks))$('task').add(new Option(name,id));
  $('totals').textContent=Object.keys(index.videos).length+' recordings · '+all.length+' procedures · '+steps.size.toLocaleString('en-US')+' actions · Phase 1 v1.0';
  const deep=all.find(e=>e.episode_id===hash.slice(1));
  const starting=deep||steps.get(index.machines['04'].example).e;
  filter(starting);
  if(deep){$('tasks').scrollIntoView();}
  else if(hash){history.replaceState(null,'',hash);navigateHash();}
  else history.replaceState(null,'',location.pathname);
  window.addEventListener('hashchange',navigateHash);
}
start().catch(err=>{$('error').hidden=false;$('error').textContent='Could not load the study. '+err.message;});
