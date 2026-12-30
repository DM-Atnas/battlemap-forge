import {PROJECT_URL,PUBLISHABLE_KEY} from './config.js';
const $=id=>document.getElementById(id);
const tasks=['Map layout completed','Entrances and exits assigned','Room descriptions completed','Encounters placed','Traps assigned','Loot assigned','Secrets and special features placed','DM notes reviewed','Roll20 maps exported'];
let session=null, owner=null, refreshPromise=null, campaigns=[], floors=[], activeCampaign=null, activeFloor=null, editor=null, savedProject='', lastProject='', savedReady='', currentReady={}, dirtyAt=0, saving=false, switching=false, conflict=false, formBusy=false, editingFloor=false;
const clone=x=>JSON.parse(JSON.stringify(x));
function status(msg,state=''){ $('save-status').textContent=msg;$('save-status').dataset.state=state; }
function error(msg){$('workspace-error').textContent=msg||'';}
async function request(path,{method='GET',body,authenticated=true,headers={}}={}){
 if(authenticated) await ensureSession();
 const res=await fetch(PROJECT_URL+path,{method,headers:{apikey:PUBLISHABLE_KEY,...(authenticated?{Authorization:'Bearer '+session.access_token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store'});
 const raw=await res.text();let parsed=null;try{parsed=raw?JSON.parse(raw):null}catch{parsed=raw}
 if(!res.ok)throw Error(parsed?.message||parsed?.msg||parsed?.error_description||('Request failed ('+res.status+')'));
 return parsed;
}
async function ensureSession(){
 if(!session)throw Error('Sign in again to save your work.');
 if(Date.now()<session.expiresAt-60000)return;
 if(!refreshPromise)refreshPromise=(async()=>{const result=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token},authenticated:false});session={...result,expiresAt:Date.now()+result.expires_in*1000};})().finally(()=>refreshPromise=null);
 await refreshPromise;
}
const api=(table,query='',options={})=>request('/rest/v1/'+table+(query?'?'+query:''),options);
const write=(table,body,query='',method='POST')=>api(table,query,{method,body,headers:{Prefer:'return=representation'}});
// Same-origin editor bridge. Only the signed-in, allowlisted DM can access
// private marker presets; all other library kinds remain untouched.
window.forgeMarkerLibrary={
 async list(){if(!session||!owner)throw Error('Sign in to use your preset library.');return await api('forge_library','select=id,name,template&kind=eq.marker&archived=eq.false&order=name.asc')},
 async create(name,template){
  if(!session||!owner)throw Error('Sign in to save your preset.');
  const clean=String(name).trim().slice(0,120);if(!clean||!template||typeof template.type!=='string')throw Error('Invalid preset.');
  const safe=Object.fromEntries(['type','label','visibility','status','notes','discovery','destination'].map(k=>[k,typeof template[k]==='string'?template[k].slice(0,k==='notes'?5000:k==='discovery'?2000:k==='destination'?240:120):'']));
  const rows=await write('forge_library',{owner_id:owner,kind:'marker',name:clean,template:safe});
  if(!rows?.length)throw Error('Preset was not saved.');const {id,template:stored,name:storedName}=rows[0];return {id,name:storedName,template:stored}
 }
};

function selectOptions(el,items,label,current,placeholder){el.replaceChildren();let opt=new Option(placeholder,'');el.add(opt);for(const row of items)el.add(new Option(label(row),row.id));el.value=current||'';}
function download(data,name){const b=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function cleanName(x){return x.trim().slice(0,120)}
function safeFilename(x){return x.replace(/[^a-z0-9_-]+/gi,'-').slice(0,80)||'forge'}
function setWorkspace(active){$('login').hidden=active;$('workspace').hidden=!active;$('logout').hidden=!active;$('account').textContent=active?'Private DM workspace':'DM workspace';}
async function openWorkspace(){
 const m=await api('forge_members','select=user_id&enabled=eq.true');
 if(!Array.isArray(m)||m.length!==1||m[0].user_id!==owner)throw Error('Your account is not yet approved by the Forge administrator.');
 // Load cloud data before enabling the editor; no sample data is pushed to the database.
 await listCampaigns();setWorkspace(true);
}
$('login-form').addEventListener('submit',async e=>{
 e.preventDefault();if(formBusy)return;formBusy=true;$('signin').disabled=true;$('login-error').textContent='';
 const email=$('email').value.trim(),password=$('password').value;
 try{const result=await request('/auth/v1/token?grant_type=password',{method:'POST',authenticated:false,body:{email,password}});$('password').value='';session={...result,expiresAt:Date.now()+result.expires_in*1000};owner=result.user.id;await openWorkspace()}
 catch(err){session=null;owner=null;$('password').value='';$('login-error').textContent=err.message}
 finally{formBusy=false;$('signin').disabled=false}
});
async function listCampaigns(){
 campaigns=await api('forge_campaigns','select=id,name,settings&archived=eq.false&order=name.asc');
 if(activeCampaign&&!campaigns.some(c=>c.id===activeCampaign.id))activeCampaign=null;
 selectOptions($('campaigns'),campaigns,c=>c.name,activeCampaign?.id,'Choose campaign');
 $('new-floor').disabled=!activeCampaign;
 if(activeCampaign)await listFloors();else{floors=[];renderFloors()}
}
async function listFloors(){if(!activeCampaign)return;floors=await api('forge_floors','select=id,floor_number,name,floor_type,revision,readiness&archived=eq.false&campaign_id=eq.'+activeCampaign.id+'&order=floor_number.asc');renderFloors()}
function renderFloors(){selectOptions($('floors'),floors,f=>f.floor_number+' · '+f.name,activeFloor?.id,'Choose floor');$('new-floor').disabled=!activeCampaign;$('rename-floor').disabled=!activeFloor;$('heading').textContent=activeCampaign?.name||'Your campaigns';$('subtitle').textContent=activeCampaign?floors.length+' saved floors':'Open a saved floor or create a new one.'}
const frame=$('editor-frame');
function renderReady(){const holder=$('readiness');holder.replaceChildren();for(const [i,task] of tasks.entries()){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=!!currentReady[i];input.addEventListener('change',()=>{currentReady[i]=input.checked;dirtyAt=Date.now();updateReadyCount();status('Unsaved changes')});label.append(input,document.createTextNode(task));holder.append(label)}updateReadyCount()}
function updateReadyCount(){$('readiness-count').textContent=tasks.filter((_,i)=>currentReady[i]).length+'/'+tasks.length+' complete'}
function captureProject(){return editor?JSON.stringify(editor.capture()):lastProject}
function isDirty(){return activeFloor&&(captureProject()!==savedProject||JSON.stringify(currentReady)!==savedReady)}
function markNoFloor(){activeFloor=null;editor=null;savedProject=lastProject=savedReady='';currentReady={};conflict=false;frame.hidden=true;frame.removeAttribute('src');$('floor-workspace').hidden=true;$('empty-floor').hidden=false;renderFloors()}
async function openFloor(id){
 const data=await api('forge_floors','select=*&id=eq.'+id);if(!data?.length)throw Error('Floor unavailable.');
 const f=data[0];activeFloor=f;editor=null;conflict=false;currentReady=clone(f.readiness||{});savedReady=JSON.stringify(currentReady);savedProject=JSON.stringify(f.project||{});lastProject=savedProject;dirtyAt=Date.now();
 $('floor-title').textContent='Floor '+f.floor_number+' — '+f.name;renderReady();$('empty-floor').hidden=true;$('floor-workspace').hidden=false;status('Loading map…');
 frame.hidden=false;
 await new Promise((resolve,reject)=>{frame.onload=()=>{try{const e=frame.contentWindow.forgeEditor;if(!e)throw Error('Map editor failed to start.');if(f.project?.version)e.restore(f.project);editor=e;lastProject=JSON.stringify(editor.capture());if(f.project?.version){savedProject=lastProject;status('Cloud save up to date','saved')}else{status('New map — saving initial layout');dirtyAt=Date.now()}resolve()}catch(err){reject(err)}};frame.src='editor.html?v=4.1';});
 renderFloors();
}
async function saveFloor(force=false){
 if(!activeFloor||!editor||saving||conflict)return !isDirty();
 const project=captureProject(),ready=JSON.stringify(currentReady);if(project===savedProject&&ready===savedReady)return true;
 saving=true;const id=activeFloor.id,revision=activeFloor.revision;status('Saving to cloud…');
 try{
   const result=await write('forge_floors',{project:JSON.parse(project),readiness:JSON.parse(ready),revision:revision+1,updated_at:new Date().toISOString()},'id=eq.'+id+'&revision=eq.'+revision,'PATCH');
   if(!result?.length){conflict=true;throw Error('This floor changed elsewhere. Export a floor backup before reloading; your current edits have not been overwritten.')}
   activeFloor={...activeFloor,...result[0]};savedProject=project;savedReady=ready;status(captureProject()===project&&JSON.stringify(currentReady)===ready?'Saved to cloud':'More changes pending','saved');return !isDirty();
 }catch(err){status(err.message+' — use Floor backup to preserve your work.','error');if(force)error(err.message);return false}
 finally{saving=false;}
}
async function flush(){if(!activeFloor||!editor)return true;if(saving){for(let i=0;i<100&&saving;i++)await new Promise(r=>setTimeout(r,100));if(saving)return false}return await saveFloor(true)}
setInterval(()=>{if(!editor||!activeFloor||switching||conflict)return;const p=captureProject();if(p!==lastProject){lastProject=p;dirtyAt=Date.now();status('Changes pending…')}if(isDirty()&&Date.now()-dirtyAt>1800&&!saving)saveFloor()},750);
window.addEventListener('beforeunload',e=>{if(isDirty()||saving){e.preventDefault();e.returnValue=''}});
async function guarded(action,rollback=()=>{}){if(switching)return;switching=true;error('');try{if(!await flush()){rollback();error('Unsaved changes remain. Save or export a backup before switching floors.');return}await action()}catch(err){rollback();error(err.message)}finally{switching=false}}
$('campaigns').onchange=()=>{const next=$('campaigns').value;guarded(async()=>{activeCampaign=campaigns.find(c=>c.id===next)||null;markNoFloor();if(activeCampaign)await listFloors();else{floors=[];renderFloors()}},()=>{$('campaigns').value=activeCampaign?.id||''})};
$('floors').onchange=()=>{const next=$('floors').value;guarded(async()=>{if(next)await openFloor(next);else markNoFloor()},()=>{$('floors').value=activeFloor?.id||''})};
$('refresh').onclick=()=>guarded(async()=>{await listCampaigns();if(activeFloor)await openFloor(activeFloor.id)});
$('save-now').onclick=()=>saveFloor(true);
$('floor-backup').onclick=()=>{if(activeFloor&&editor)download({kind:'forge-floor',version:1,floor:{...activeFloor,project:editor.capture(),readiness:currentReady}},'floor-'+activeFloor.floor_number+'-'+safeFilename(activeFloor.name)+'.json')};
$('backup').onclick=()=>guarded(async()=>{if(!activeCampaign)throw Error('Select a campaign first.');const c=activeCampaign.id;const [fs,lib,ledger]=await Promise.all([api('forge_floors','select=*&campaign_id=eq.'+c),api('forge_library','select=*'),api('forge_treasure','select=*&campaign_id=eq.'+c)]);download({kind:'forge-campaign',version:1,campaign:activeCampaign,floors:fs,library:lib,treasure:ledger,exportedAt:new Date().toISOString()},safeFilename(activeCampaign.name)+'-campaign-backup.json')});
$('logout').onclick=()=>guarded(async()=>{try{await request('/auth/v1/logout',{method:'POST'})}catch{}session=null;owner=null;activeCampaign=null;campaigns=[];floors=[];markNoFloor();setWorkspace(false)});
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>$(b.dataset.close).close();
$('new-campaign').onclick=()=>{$('campaign-name').value='';$('campaign-dialog').showModal()};
$('campaign-form').onsubmit=e=>{e.preventDefault();$('campaign-dialog').close();const name=cleanName($('campaign-name').value);guarded(async()=>{if(!name)throw Error('Enter a campaign name.');const rows=await write('forge_campaigns',{owner_id:owner,name});if(!rows?.length)throw Error('Campaign was not created.');activeCampaign=rows[0];markNoFloor();await listCampaigns()})};
function showFloorDialog(edit=false){editingFloor=edit;$('floor-dialog-title').textContent=edit?'Floor details':'New floor';$('floor-number').value=edit?activeFloor.floor_number:Math.max(0,...floors.map(f=>f.floor_number))+1;$('floor-name').value=edit?activeFloor.name:'Floor '+$('floor-number').value;$('floor-type').value=edit?activeFloor.floor_type:'Dungeon';$('floor-dialog').showModal()}
$('new-floor').onclick=()=>showFloorDialog();$('rename-floor').onclick=()=>showFloorDialog(true);
$('floor-form').onsubmit=e=>{e.preventDefault();const edit=editingFloor,num=Number($('floor-number').value),name=cleanName($('floor-name').value),type=$('floor-type').value;$('floor-dialog').close();guarded(async()=>{if(!activeCampaign||!name||!Number.isInteger(num))throw Error('Enter a valid floor number and name.');const vals={floor_number:num,name,floor_type:type,updated_at:new Date().toISOString()};const rows=edit?await write('forge_floors',{...vals,revision:activeFloor.revision+1},'id=eq.'+activeFloor.id+'&revision=eq.'+activeFloor.revision,'PATCH'):await write('forge_floors',{owner_id:owner,campaign_id:activeCampaign.id,...vals});if(!rows?.length)throw Error('Floor was not saved; refresh and try again.');await listFloors();await openFloor(rows[0].id)})};
setWorkspace(false);
