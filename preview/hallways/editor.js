(()=>{
'use strict';
const $=id=>document.getElementById(id),G=window.ForgeGeometry,M=window.ForgeMarkers,cv=$('map');
let ctx=cv.getContext('2d'),rooms=[],selected=null,multi=new Set(),seed=1,drag=null,stairsDown=1,stairsUp=12,layout='dungeon',theme='crypt',W=40,H=40;
let shapeMix='classic',corridorMode='auto',corridorWidth=2,manual=[],linkEditorPair='',zoom=0,history=[],future=[],editStamp='',editAt=0,cache=null,exporting=false;
let markers=[],markerSequence=0,selectedMarker=null,mode='rooms',placementAction=null,customPresets=[],libraryLoading=false,librarySaving=false;
const pxValue=()=>20,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),copy=x=>JSON.parse(JSON.stringify(x));
function hash(s){let h=2166136261;for(let c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function rng(s){let a=s>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
const rnd=(r,a,b)=>a+Math.floor(r()*(b-a+1));
function overlap(a,b,margin=1){return a.x<b.x+b.w+margin&&a.x+a.w+margin>b.x&&a.y<b.y+b.h+margin&&a.y+a.h+margin>b.y}
function confirmed(message){return ['yes','correct'].includes((prompt(message+' Type yes or correct to confirm.')||'').trim().toLowerCase())}
function createRoom(id,x,y,w,h,shape='rectangle'){return{id,x,y,w,h,shape,rotation:0,detail:45,group:null,name:'Room '+id,purpose:'Ordinary',notes:'',trap:null,lockLayout:false,lockAll:false}}
const locked=r=>r.lockLayout||r.lockAll;
const groupOf=r=>r?.group?rooms.filter(o=>o.group===r.group):r?[r]:[];
function selectedRooms(){return [...new Set(rooms.filter(r=>multi.has(r.id)).flatMap(groupOf))]}
function nextId(){return Math.max(0,...rooms.map(o=>o.id))+1}
function geometry(){const id=JSON.stringify([W,H,corridorMode,corridorWidth,manual,rooms.map(r=>[r.id,r.x,r.y,r.w,r.h,r.shape,r.rotation,r.detail,r.group])]);if(cache?.id!==id)cache={id,data:G.plan(rooms,manual,corridorMode,corridorWidth,W,H)};return cache.data}
const themeNotes={
crypt:['Dusty burial chamber with chipped stonework.','An empty preparation room with old tables.','A quiet alcove with sealed niches.'],
prison:['Empty holding cell with rusted bars.','Guard supply room with bare shelves.','Abandoned barracks with damaged bunks.'],
temple:['Quiet side chapel with worn carvings.','Preparation room with old furnishings.','Antechamber covered in plaster dust.'],
sewer:['Dry maintenance chamber with corroded pipes.','Abandoned pump access room.','Water-stained supply alcove.'],
library:['Silent reading room with collapsed shelves.','Cataloging office with scattered papers.','Book storage with dust-covered cases.'],
castle:['Guardroom with worn benches.','Unused kitchen and cold hearth.','Small chamber with a faded banner.'],
cavern:['Wide stone shelf overlooking a crevice.','Still chamber with mineral deposits.','Small grotto with dripping water.'],
mine:['Timber-braced work chamber.','Empty ore sorting room.','Abandoned tool storage alcove.'],
forest:['Quiet clearing among thick roots.','Mossy ruin overtaken by vines.','Shaded grove with fallen logs.'],
frost:['Ice-coated storage room.','Silent hall with frost on its pillars.','Collapsed chamber beneath drifting snow.'],
volcano:['Basalt chamber warm underfoot.','Cooling lava channel beside a ledge.','Ash-coated workshop.'],
arcane:['Unused reagent storage chamber.','Dusty lecture hall with etched symbols.','Empty study lined with apparatus.'],
clockwork:['Silent gear maintenance bay.','Unused workshop with spare components.','Narrow service room with brass pipes.'],
flooded:['Partially submerged chamber.','Silt-filled storeroom.','Mossy passage with shallow pools.'],
arena:['Empty training chamber with practice weapons.','Spectator access corridor.','Equipment store beside the fighting pit.'],
city:['Vacant shop with overturned shelves.','Quiet courtyard between buildings.','Abandoned living quarters.']};
function notes(r,i){const ordinary=themeNotes[theme]||themeNotes.crypt;const special=['A few recent footprints cross the dust. No immediate threat.','A jammed mechanism appears to serve nearby infrastructure.','A modest supply cache was overlooked behind debris.'];r.purpose=i%10===0?'Encounter':i%5===0?'Discovery':'Ordinary';r.notes=r.purpose==='Ordinary'?ordinary[i%ordinary.length]:r.purpose==='Discovery'?special[i%special.length]:'Signs of recent activity suggest a possible encounter. Decide what is here.'}
const trapBank=[
['Loose Flagstone','A slightly uneven floor tile sits near the room entrance.','Weight on the flagstone','A concealed bell rings, alerting nearby creatures.','A narrow seam and scuff marks around the tile.','Step around the tile or wedge it in place.'],
['Needle Latch','A small mechanism is concealed in a cabinet handle.','Opening the cabinet without checking the latch','A needle pricks the hand; choose a modest poison or irritation effect.','Tiny pinhole beside the handle.','Jam the needle or open the cabinet with a tool.'],
['Falling Net','A folded net is hidden in overhead rafters.','Crossing a thin tripwire','The net drops, restraining creatures beneath it until they escape.','Fine cord at ankle height and a shadow overhead.','Cut the cord safely or avoid its path.'],
['Sliding Gate','A heavy metal gate rests inside a wall recess.','Stepping on a broad pressure plate','The gate drops, splitting the party without dealing damage.','Scraped grooves in the stone and a different-colored floor slab.','Brace the gate or disable the plate.'],
['Smoke Vent','Small vents are worked into the masonry.','Opening an old door','Thick smoke obscures sight for a short time.','Soot around the vents and a faint burnt smell.','Block the vents or open the door from a distance.'],
['False Step','One stair is hollow beneath a cracked tread.','Putting weight on the weak step','The step gives way, causing a short fall or noisy stumble.','Cracks and a hollow sound when tapped.','Jump over it or reinforce the tread.'],
['Rotating Wall','A section of wall rests on an old pivot.','Pulling a decorative lever','The wall rotates, temporarily changing access to adjacent areas.','Circular scratches on the floor near the wall.','Secure the pivot or operate the lever deliberately.'],
['Chiming Tiles','A pattern of ceramic tiles conceals resonant plates.','Stepping on the marked tiles','A loud chime echoes through nearby chambers.','Tiles have slightly different glaze and pitch.','Follow the safe pattern or cushion the plates.'],
['Oil Spill','A narrow reservoir is hidden above a doorway.','Opening the door fully','Oil spills across the floor, making the area slippery.','Dark stains below the door frame.','Open slowly, catch the oil, or avoid the slick.'],
['Cold Rune','A fading magical rune is etched on the floor.','Crossing the rune without suppressing it','A burst of cold slows movement briefly.','Frost forms in a circle around the inscription.','Disrupt the rune or cross around its edge.'],
['Magnetic Lock','An old brass device hums beside a doorway.','Carrying metal equipment past the device','Nearby loose metal objects tug toward the wall, causing noise or inconvenience.','Iron filings collect near the device.','Switch it off or cover the device.'],
['Water Release','A cracked sluice wheel controls an overhead channel.','Turning the wheel the wrong way','A rush of water pushes creatures toward the room exit.','Water stains and a directional arrow worn into the wheel.','Secure the wheel or open the drainage channel.'],
['Loose Chandelier','A rusted chain supports a heavy fixture.','Disturbing a taut cord by the doorway','The fixture falls into a small marked area.','Frayed chain links and a cord leading upward.','Cut the trigger cord safely or avoid the drop zone.'],
['Hidden Pit','A thin stone cover hides a shallow service shaft.','Stepping onto the center of the cover','The cover collapses, causing a fall into the shaft.','Dust gathers around a rectangular seam.','Probe the floor and cross around the cover.'],
['Arcane Flash','A crystal sensor is set in the wall.','Passing directly in front of the crystal','A flash of light briefly dazzles nearby creatures.','The crystal flickers when approached.','Cover the sensor or move outside its line of sight.'],
['Counterweight Door','A doorway is connected to a concealed counterweight.','Removing an object from a nearby pedestal','The door slowly closes, creating a time-sensitive obstacle.','A taut chain disappears into the ceiling.','Replace the weight or jam the door open.']];
let trapCounter=0;function randomTrap(){const r=rng((seed^Math.imul(++trapCounter,0x9e3779b9)^Math.floor(Math.random()*4294967295))>>>0);const t=trapBank[Math.floor(r()*trapBank.length)];return{name:t[0],description:t[1],trigger:t[2],effect:t[3],clue:t[4],disarm:t[5]}}
function syncTrap(){const t=selected?.trap||null;$('trapEditor').hidden=!t;$('removeTrap').disabled=!t||!!selected?.lockAll;$('addTrap').textContent=t?'🎲 Replace trap':'🎲 Random trap';if(t){for(const [id,key] of [['trapName','name'],['trapDescription','description'],['trapTrigger','trigger'],['trapEffect','effect'],['trapClue','clue'],['trapDisarm','disarm']])$(id).value=t[key]||''}}

function checkpoint(stamp='') {
 const now=Date.now();
 if(stamp&&stamp===editStamp&&now-editAt<1000){editAt=now;return}
 history.push(capture());if(history.length>60)history.shift();future=[];editStamp=stamp;editAt=now;syncHistory();
}
function syncHistory(){$('undo').disabled=!history.length;$('redo').disabled=!future.length}
function undo(){if(!history.length||drag)return;future.push(capture());applyProject(history.pop(),false);editStamp='';syncHistory()}
function redo(){if(!future.length||drag)return;history.push(capture());applyProject(future.pop(),false);editStamp='';syncHistory()}
function setSelection(id,extend=false){
 mode='rooms';placementAction=null;const r=rooms.find(o=>o.id===id);
 if(!extend)multi.clear();
 if(r){if(extend&&multi.has(id)){for(const o of groupOf(r))multi.delete(o.id);selected=rooms.find(o=>multi.has(o.id))||null}else{for(const o of groupOf(r))multi.add(o.id);selected=r}}else if(!extend)selected=null;
 sync();
}
function stairRepair(){const ids=new Set(rooms.map(r=>r.id));if(!ids.has(stairsDown))stairsDown=rooms[0]?.id||null;if(!ids.has(stairsUp))stairsUp=rooms.at(-1)?.id||null}
function generate(keep){
 layout=$('layout').value;theme=$('theme').value;shapeMix=$('shapeMix').value;
 const n=clamp(Math.floor(+$('count').value||12),1,100);
 seed=hash($('seed').value||String(Date.now()));const r=rng(seed);
 // If any component is locked, preserve the entire merged layout, including notes and stairs.
 const preserveIds=new Set(keep?rooms.filter(locked).flatMap(groupOf).map(o=>o.id):[]);
 detachMarkers(preserveIds);const next=rooms.filter(o=>preserveIds.has(o.id)).map(copy),used=new Set(next.map(o=>o.id));
 const randomShapes=['rectangle','rectangle','rectangle','square','circle','ellipse','hexagon','octagon','l','t','cross','cavern','diamond'];
 for(let i=1;i<=n;i++){
  if(used.has(i))continue;
  let w=rnd(r,4,8),h=rnd(r,4,8),shape=shapeMix==='varied'?randomShapes[rnd(r,0,randomShapes.length-1)]:'rectangle';
  if(i===1&&layout==='open'){w=Math.max(8,Math.floor(W*.68));h=Math.max(8,Math.floor(H*.68));shape=shapeMix==='varied'?'cavern':'rectangle'}
  if(i===1&&layout==='arena'){w=Math.max(10,Math.floor(W*.60));h=Math.max(10,Math.floor(H*.55));shape='ellipse'}
  if(i===1&&layout==='hybrid'){w=Math.max(8,Math.floor(W*.42));h=Math.max(8,Math.floor(H*.40))}
  if(shape==='circle'||shape==='square')w=h=Math.min(w,h);
  w=Math.min(w,W-2);h=Math.min(h,H-2);
  let placed=false;
  for(let k=0;k<1500;k++){const x=rnd(r,1,Math.max(1,W-w-1)),y=rnd(r,1,Math.max(1,H-h-1)),c=createRoom(i,x,y,w,h,shape);if(!G.connected(G.cells(c)))c.shape='rectangle';if(next.every(a=>!overlap(a,c,1))){notes(c,i);next.push(c);placed=true;break}}
  if(!placed)for(let k=0;k<500;k++){const c=createRoom(i,rnd(r,0,W-3),rnd(r,0,H-3),3,3);if(next.every(a=>!overlap(a,c,0))){notes(c,i);next.push(c);break}}
 }
 rooms=next.sort((a,b)=>a.id-b.id);manual=keep?manual.filter(m=>preserveIds.has(m.from)&&preserveIds.has(m.to)):[];
 stairRepair();selected=rooms.find(r=>r.id===selected?.id)||rooms[0]||null;multi=new Set(groupOf(selected).map(r=>r.id));sync()
}
const backColors={sewer:'#343e3c',temple:'#48453c',library:'#40352d',castle:'#333d49',cavern:'#283d4c',mine:'#40372f',forest:'#243d30',frost:'#455e6a',volcano:'#4b2d29',arcane:'#302f50',clockwork:'#49412e',flooded:'#244653',arena:'#5a4631',city:'#3c3d40'};
const floorColors={sewer:'#52605b',temple:'#858073',library:'#8a745c',castle:'#747f8c',cavern:'#63829a',mine:'#806e59',forest:'#668b68',frost:'#a0c5d0',volcano:'#8b5d4e',arcane:'#8074ad',clockwork:'#a18a60',flooded:'#618c98',arena:'#b49a70',city:'#85817b'};
const accents={forest:'#355c35',cavern:'#7aa0bd',frost:'#d0e8ee',volcano:'#c66c37',flooded:'#337f9a',mine:'#a08c69',clockwork:'#c3a35a',library:'#5b3b26',arcane:'#a58ae5',city:'#6d6a5b',arena:'#d3ae6b'};
function trace(mask){
 const p=pxValue();ctx.beginPath();
 for(const k of mask){const [x,y]=G.read(k),a=x*p,b=y*p;
  if(!mask.has(G.key(x,y-1))){ctx.moveTo(a,b);ctx.lineTo(a+p,b)}
  if(!mask.has(G.key(x+1,y))){ctx.moveTo(a+p,b);ctx.lineTo(a+p,b+p)}
  if(!mask.has(G.key(x,y+1))){ctx.moveTo(a+p,b+p);ctx.lineTo(a,b+p)}
  if(!mask.has(G.key(x-1,y))){ctx.moveTo(a,b+p);ctx.lineTo(a,b)}
 }
}
function outline(mask,color,width){trace(mask);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='square';ctx.stroke();ctx.lineCap='butt'}
function stairs(a,symbol,color){
 const p=pxValue(),x=a[0]*p,y=a[1]*p;
 ctx.fillStyle=color;ctx.fillRect(x+1,y+1,p-2,p-2);ctx.strokeStyle='#f4e6c8';ctx.lineWidth=1;
 for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(x+3,y+4+i*3);ctx.lineTo(x+p-3,y+4+i*3);ctx.stroke()}
 ctx.fillStyle='#fff';ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillText(symbol,x+p/2,y+p-3);ctx.textAlign='left';
}
function draw(dm=true,grid=true,editing=true){
 const p=pxValue(),geo=geometry(),r=rng(seed+41);
 ctx.fillStyle=backColors[theme]||'#373b40';ctx.fillRect(0,0,W*p,H*p);
 for(let i=0;i<Math.min(7000,W*H*5);i++){ctx.fillStyle=r()>.5?'#ffffff0b':'#00000016';ctx.fillRect(r()*W*p,r()*H*p,rnd(r,1,4),rnd(r,1,4))}
 // Unified floor mask removes interior walls at joins, keeps non-walkable holes, and opens corridor mouths.
 const roomMask=G.union([...geo.masks.values()]);
 for(const k of geo.publicFloor){const [x,y]=G.read(k),a=x*p,b=y*p;const t=rng(hash(seed+':'+k));ctx.fillStyle=roomMask.has(k)?floorColors[theme]||'#777771':'#65645e';ctx.fillRect(a,b,p,p);ctx.fillStyle=t()>.5?'#ffffff0c':'#00000012';ctx.fillRect(a+1,b+1,p-2,p-2);ctx.strokeStyle='#20252a36';ctx.lineWidth=.45;ctx.strokeRect(a,b,p,p);
  if(roomMask.has(k)&&accents[theme]&&t()>.91){ctx.fillStyle=accents[theme];ctx.globalAlpha=.42;ctx.beginPath();ctx.arc(a+p*.5,b+p*.5,p*(.12+t()*.18),0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}}
 outline(geo.publicFloor,'#161b1e',6);outline(geo.publicFloor,'#a4a197',1);
 if(grid){ctx.strokeStyle='#f1f0db25';ctx.lineWidth=.5;ctx.beginPath();for(let x=0;x<=W;x++){ctx.moveTo(x*p,0);ctx.lineTo(x*p,H*p)}for(let y=0;y<=H;y++){ctx.moveTo(0,y*p);ctx.lineTo(W*p,y*p)}ctx.stroke()}
 drawPublicStairs();
 drawPublicMarkers(geo);
 if(dm){drawSecretHallways(geo);drawRoomAnnotations(geo);drawPrivateMarkers(geo,editing)}
 if(editing&&mode==='rooms'){for(const g of geo.groups){if(g.rooms.some(locked))outline(g.mask,'#e3b962',2);if(g.rooms.some(o=>multi.has(o.id)))outline(g.mask,'#8ce3e4',2.5)}
  if(selected&&!selected.group&&!locked(selected)){const x=(selected.x+selected.w)*p,y=(selected.y+selected.h)*p;ctx.fillStyle='#8ce3e4';ctx.fillRect(x-8,y-8,10,10)}
 }
}
function stairAnchors(){
 const used=new Set(),result=[];
 for(const [id,symbol,color] of [[stairsDown,'↓','#386c88'],[stairsUp,'↑','#80643b']]){
  const o=rooms.find(r=>r.id===id);if(o){const a=G.anchor(o,used);used.add(G.key(...a));result.push({a,symbol,color})}}
 return {used,result}
}
function drawPublicStairs(){for(const {a,symbol,color} of stairAnchors().result)stairs(a,symbol,color)}
function drawRoomAnnotations(geo){
 const p=pxValue(),{used}=stairAnchors();
 for(const m of markers){const at=markerPosition(m,geo);if(at&&m.visibility!=='notes')used.add(G.key(at.cellX,at.cellY))}
 for(const o of rooms){const a=G.anchor(o,used);used.add(G.key(...a));const x=(a[0]+.5)*p,y=(a[1]+.5)*p;ctx.fillStyle='#10151dbb';ctx.fillRect(x-9,y-8,18,16);ctx.font='bold 11px system-ui';ctx.fillStyle='#f9f3df';ctx.textAlign='center';ctx.fillText(String(o.id),x,y+4);ctx.textAlign='left';
   if(o.trap){const t=G.anchor(o,used);used.add(G.key(...t));ctx.fillStyle='#a44747';ctx.fillRect(t[0]*p+2,t[1]*p+2,p-4,p-4);ctx.fillStyle='#fff';ctx.font='bold 12px system-ui';ctx.fillText('T',t[0]*p+6,t[1]*p+14)}
  }
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
// Marker editing is deliberately a separate tool mode, so placing a secret
// never accidentally drags or resizes the room below it.
function markerById(id){return markers.find(m=>m.id===id)||null}
function markerLocked(m){return !!rooms.find(r=>r.id===m?.roomId)?.lockAll}
function markerPosition(m,geo=geometry()){return M.locate(m,rooms,geo)}
function detachMarkers(keepIds){
 const geo=geometry();
 for(const m of markers){if(m.unplaced||keepIds.has(m.roomId))continue;const at=markerPosition(m,geo);if(at){m.x=at.x;m.y=at.y}m.roomId=null;m.u=m.v=0;m.side=null;m.unplaced=true}
}
function detachedRoomMarkers(id){const geo=geometry();for(const m of markers.filter(m=>m.roomId===id)){const at=markerPosition(m,geo);if(at){m.x=at.x;m.y=at.y}m.roomId=null;m.u=m.v=0;m.side=null;m.unplaced=true}}
function nextMarkerId(){return ++markerSequence}
function markerTemplate(){const key=$('markerPreset').value;return key.startsWith('custom:')?customPresets.find(row=>'custom:'+row.id===key)?.template:M.defaults(Object.hasOwn(M.presets,key)?key:'maintenance')}
function refreshPresetOptions(){
 const old=$('markerPreset').value;
 $('markerPreset').innerHTML='<optgroup label="Built-in markers">'+Object.entries(M.presets).map(([key,data])=>'<option value="'+key+'">'+escapeHtml('['+data.code+'] '+data.label)+'</option>').join('')+'</optgroup>'+(customPresets.length?'<optgroup label="Your saved presets">'+customPresets.map(r=>'<option value="custom:'+escapeHtml(String(r.id))+'">'+escapeHtml('['+M.presets[r.template.type].code+'] '+r.name)+'</option>').join('')+'</optgroup>':'');
 $('markerPreset').value=old&&(Object.hasOwn(M.presets,old)||customPresets.some(r=>'custom:'+r.id===old))?old:'maintenance';
 updatePresetHint();
}
function updatePresetHint(){const t=markerTemplate();if(!t)return;const p=M.presets[t.type];$('presetHint').textContent=(p.wall?'Click near a wall or doorway to snap into place.':'Click a floor square to place this marker.')+' Default: '+M.visibility[t.visibility]+'.'}
function libraryBridge(){try{return window.parent!==window?window.parent?.forgeMarkerLibrary:null}catch{return null}}
async function loadMarkerLibrary(){
 const api=libraryBridge();if(!api){$('libraryStatus').textContent='Demo presets are available for this session; cloud presets are saved from your DM workspace.';return}
 if(libraryLoading)return;libraryLoading=true;$('saveMarkerPreset').disabled=true;
 $('libraryStatus').textContent='Loading your reusable presets…';
 try{const result=await api.list();customPresets=result.map(row=>{try{return {id:String(row.id),name:String(row.name),template:M.template(row.template)}}catch{return null}}).filter(Boolean);refreshPresetOptions();$('libraryStatus').textContent=customPresets.length?customPresets.length+' reusable preset'+(customPresets.length===1?'':'s')+' saved to your library.':''}
 catch(err){$('libraryStatus').textContent='Could not load saved presets: '+err.message}
 finally{libraryLoading=false;$('saveMarkerPreset').disabled=librarySaving}
}
function switchMode(next){mode=next;placementAction=null;if(next==='markers')loadMarkerLibrary();sync()}
function selectMarker(id){selectedMarker=markerById(id);mode='markers';placementAction=null;sync()}
function syncMarkerControls(geo){
 const isMarkers=mode==='markers',isPlayer=mode==='player';
 for(const [id,active] of [['roomMode',mode==='rooms'],['markerMode',isMarkers],['playerMode',isPlayer]]){$(id).className='mode'+(active?' active':'');$(id).setAttribute?.('aria-pressed',String(active))}
 $('markerPanel').hidden=!isMarkers;$('roomPanel').hidden=mode!=='rooms';$('directoryPanel').hidden=mode!=='rooms';
 document.body?.classList.toggle('marker-mode',isMarkers);document.body?.classList.toggle('player-mode',isPlayer);
 const unplaced=markers.filter(m=>!markerPosition(m,geo)).length;$('markerCount').textContent=markers.length+' marker'+(markers.length===1?'':'s')+(unplaced?' · '+unplaced+' need placement':'');
 $('placementBar').hidden=!placementAction;
 if(placementAction){const t=placementAction.kind==='move'?selectedMarker:placementAction.template;$('placementHint').textContent=(placementAction.kind==='move'?'Move '+M.label(selectedMarker.id)+': ':'Place '+t.label+': ')+(M.presets[t.type].wall?'click a wall edge.':'click a walkable square.')}
 $('placeMarker').disabled=markers.length>=1000||!geo.floor.size;
 $('markerSummary').textContent=markers.length+' total';
 $('markerDirectory').innerHTML=markers.length?markers.map(m=>{const p=M.presets[m.type],at=markerPosition(m,geo);return '<button class="roomitem marker-item '+(selectedMarker?.id===m.id?'selected':'')+'" data-marker="'+m.id+'"><span class="marker-code" style="color:'+p.color+'">'+p.code+'</span><span class="marker-desc">'+M.label(m.id)+' · '+escapeHtml(m.label)+'<small>'+escapeHtml(M.visibility[m.visibility])+' · '+(!at?'Needs placement':m.roomId!==null?'Room '+m.roomId:'Corridor')+'</small></span></button>'}).join(''):'<p class="hint">No markers yet. Choose a preset, then click Place on map.</p>';
 const m=selectedMarker;$('markerEditor').hidden=!m;
 if(m){
  const at=markerPosition(m,geo),locked=markerLocked(m);
  $('markerId').textContent=M.label(m.id);
  $('markerLocation').textContent=at?(m.roomId!==null?'Room '+m.roomId+' · ':'Corridor · ')+at.x+', '+at.y:'Needs placement';
  for(const [id,k] of [['markerLabel','label'],['markerVisibility','visibility'],['markerStatus','status'],['markerDestination','destination'],['markerDiscovery','discovery'],['markerNotes','notes']]){$(id).value=m[k];$(id).disabled=locked}
  $('moveMarker').disabled=locked||!geo.floor.size;$('duplicateMarker').disabled=markers.length>=1000||!geo.floor.size;$('deleteMarker').disabled=locked;$('saveMarkerPreset').disabled=librarySaving||libraryLoading;
  $('revealExport').disabled=!at||m.visibility==='notes';
  $('stampInfo').textContent=at?(()=>{const b=M.stampBounds(at,W,H);return 'Stamp: '+b.size+' × '+b.size+' squares; top-left at X '+b.x+', Y '+b.y+' (zero-based). No DM label or notes.'})():'Place this marker on the map before exporting a reveal stamp.';
 }
 if(isPlayer){for(const id of ['addRoom','duplicateRoom','merge','unmerge'])$(id).disabled=true}
 $('addRoomDirectory').disabled=rooms.length>=500;
}
$('roomMode').onclick=()=>switchMode('rooms');
$('markerMode').onclick=()=>switchMode('markers');
$('playerMode').onclick=()=>switchMode('player');
$('markerPreset').onchange=()=>{placementAction=null;updatePresetHint();sync()};
$('markerStatus').innerHTML=M.states.map(s=>'<option>'+s+'</option>').join('');
$('placeMarker').onclick=()=>{if(markers.length>=1000||!geometry().floor.size)return;mode='markers';selectedMarker=null;const t=markerTemplate();if(!t)return;placementAction={kind:'new',template:copy(t)};sync()};
$('cancelPlacement').onclick=()=>{placementAction=null;sync()};
$('markerDirectory').onclick=e=>{const item=e.target.closest('[data-marker]');if(item)selectMarker(+item.dataset.marker)};
$('moveMarker').onclick=()=>{if(!selectedMarker||markerLocked(selectedMarker))return;placementAction={kind:'move'};sync()};
$('duplicateMarker').onclick=()=>{if(!selectedMarker||markers.length>=1000)return;placementAction={kind:'new',template:M.template(selectedMarker)};sync()};
$('deleteMarker').onclick=()=>{if(!selectedMarker||markerLocked(selectedMarker)||!confirmed('Delete marker '+M.label(selectedMarker.id)+' — '+selectedMarker.label+' and its notes? Saved presets are not affected.'))return;checkpoint();markers=markers.filter(m=>m!==selectedMarker);selectedMarker=null;placementAction=null;sync()};
for(const [id,k] of [['markerLabel','label'],['markerDestination','destination'],['markerDiscovery','discovery'],['markerNotes','notes']])$(id).oninput=e=>{
 if(!selectedMarker||markerLocked(selectedMarker))return;
 const v=e.target.value.slice(0,k==='label'?120:k==='destination'?240:k==='discovery'?2000:5000);if(v===selectedMarker[k])return;
 checkpoint('marker:'+selectedMarker.id+':'+k);selectedMarker[k]=v;
 if(k==='label'){const old=selectedMarker.label;const row=$('markerDirectory').querySelector?.('[data-marker="'+selectedMarker.id+'"] .marker-desc');if(row?.firstChild)row.firstChild.textContent=M.label(selectedMarker.id)+' · '+old}
};
for(const [id,k] of [['markerVisibility','visibility'],['markerStatus','status']])$(id).onchange=e=>{
 if(!selectedMarker||markerLocked(selectedMarker)||selectedMarker[k]===e.target.value)return;
 checkpoint();selectedMarker[k]=e.target.value;sync()
};
$('saveMarkerPreset').onclick=async()=>{
 if(!selectedMarker||librarySaving||libraryLoading)return;const t=M.template(selectedMarker),name=(prompt('Name this reusable preset. It keeps the marker defaults, notes, discovery and destination, but not its location.',t.label)||'').trim().slice(0,120);if(!name)return;
 librarySaving=true;$('saveMarkerPreset').disabled=true;
 try{const api=libraryBridge();const row=api?await api.create(name,t):{id:'local-'+Date.now()+'-'+customPresets.length,name,template:t};customPresets.push({id:String(row.id),name:row.name,template:M.template(row.template)});refreshPresetOptions();$('markerPreset').value='custom:'+row.id;updatePresetHint();$('libraryStatus').textContent=api?'Preset saved to your private library. Use on any floor.':'Preset saved for this demo session only.'}
 catch(err){$('libraryStatus').textContent='Preset could not be saved: '+err.message}
 finally{librarySaving=false;$('saveMarkerPreset').disabled=false}
};
function handleMarkerClick(p){
 const geo=geometry();
 if(placementAction){
  const moving=placementAction.kind==='move',t=moving?selectedMarker:placementAction.template;if(!t||moving&&markerLocked(t))return;
  const at=M.findPlacement(t.type,p,rooms,geo,W,H);
  if(!at){$('placementHint').textContent=M.presets[t.type].wall?'No valid wall here. Click closer to a solid wall or doorway.':'Choose a walkable floor square.';return}
  if(markerLocked(at)){$('placementHint').textContent='That room is fully locked. Unlock it before adding or moving a marker there.';return}
  checkpoint();if(moving)Object.assign(t,at);else{selectedMarker={id:nextMarkerId(),...M.template(t),...at};markers.push(selectedMarker)}
  placementAction=null;sync();return;
 }
 let found=null,d=.95;
 for(const m of [...markers].reverse()){const at=markerPosition(m,geo);if(!at)continue;const distance=Math.min(Math.hypot(at.x-p.x,at.y-p.y),Math.hypot(at.cellX+.5-p.x,at.cellY+.5-p.y));if(distance<=d){d=distance;found=m}}
 selectMarker(found?.id)
}
function publicGlyph(m,at){
 const p=pxValue(),x=at.x*p,y=at.y*p,kind=M.presets[m.type];ctx.save();ctx.translate(x,y);
 if(kind.wall){
  if(at.axis==='v')ctx.rotate(Math.PI/2);
  ctx.fillStyle='#bc9b6f';ctx.strokeStyle='#282029';ctx.lineWidth=1.2;ctx.fillRect(-p*.46,-p*.13,p*.92,p*.26);ctx.strokeRect(-p*.46,-p*.13,p*.92,p*.26);
  ctx.fillStyle='#e9d9b0';ctx.fillRect(p*.18,-p*.045,p*.09,p*.09);
 }else{
  ctx.fillStyle='#d3bd91';ctx.strokeStyle='#292c30';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(0,0,p*.34,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle='#212328';ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(kind.code,0,0)
 }
 ctx.restore();
}
function markedGlyph(m,at,editing=false){
 const p=pxValue(),kind=M.presets[m.type],cx=(at.cellX+.5)*p,cy=(at.cellY+.5)*p;
 ctx.save();
 if(m.visibility==='notes')ctx.globalAlpha=.42;
 if(kind.wall&&m.visibility!=='public'){
  ctx.strokeStyle=kind.color;ctx.lineWidth=3;ctx.beginPath();const x=at.x*p,y=at.y*p;
  ctx.moveTo(x-(at.axis==='h'?p*.45:0),y-(at.axis==='v'?p*.45:0));ctx.lineTo(x+(at.axis==='h'?p*.45:0),y+(at.axis==='v'?p*.45:0));ctx.stroke();
 }
 if(m.visibility!=='public'||editing){
  ctx.fillStyle='#151c25';ctx.strokeStyle=kind.color;ctx.lineWidth=1;ctx.beginPath();ctx.arc(cx,cy,p*.34,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle=kind.color;ctx.font='bold 10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(kind.code,cx,cy)
 }
 const tag=M.label(m.id),tx=clamp(cx+13,14,W*p-14),ty=clamp(cy-9,6,H*p-6);
 ctx.fillStyle='#161d26ef';ctx.fillRect(tx-12,ty-5,24,10);ctx.fillStyle=kind.color;ctx.font='bold 8px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(tag,tx,ty);
 if(editing&&selectedMarker?.id===m.id&&mode==='markers'){ctx.strokeStyle='#93f4ea';ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(cx,cy,p*.47,0,Math.PI*2);ctx.stroke()}
 ctx.restore()
}
function drawPublicMarkers(geo){for(const m of markers){if(m.visibility!=='public')continue;const at=markerPosition(m,geo);if(at&&geo.publicFloor.has(G.key(at.cellX,at.cellY)))publicGlyph(m,at)}}
function drawPrivateMarkers(geo,editing=false){for(const m of markers){if(m.visibility==='notes'&&(!editing||mode!=='markers'))continue;const at=markerPosition(m,geo);if(at)markedGlyph(m,at,editing)}}

function options(id,old,none=false){$(id).innerHTML=(none?'<option value="">None</option>':'')+rooms.map(o=>'<option value="'+o.id+'">Room '+o.id+'</option>').join('');$(id).value=old??''}
function matchesLink(m,a,b){return m.from===a&&m.to===b||m.from===b&&m.to===a}
function chosenRoute(geo=geometry()){const a=+$('linkFrom').value,b=+$('linkTo').value;return geo.routes.find(m=>m.manual&&matchesLink(m,a,b))||geo.routes.find(m=>matchesLink(m,a,b))||null}
function syncCorridorEditor(geo=geometry(),force=false){
 const a=+$('linkFrom').value,b=+$('linkTo').value,key=a+':'+b,route=chosenRoute(geo),custom=manual.find(m=>matchesLink(m,a,b));
 if(force||key!==linkEditorPair){linkEditorPair=key;$('linkWidth').value=custom?.width??route?.width??corridorWidth;$('linkType').value=custom?.secret?'secret':'public';$('linkBend').value=custom?.horizontal===false?'vertical':'horizontal'}
 const secrets=geo.routes.filter(r=>r.secret).length;
 $('linkInfo').textContent=geo.routes.length+' hallways · '+manual.length+' custom · '+secrets+' secret'+(route?.detour?' · automatic detour':'');
 $('linkWarning').textContent=[route?.warning,...geo.warnings].filter(Boolean).join(' ');
 $('addLink').disabled=!a||!b||a===b||manual.length>=1000&&!custom;
 $('addLink').textContent=custom?'Update hallway':route?'Customize hallway':'Add hallway';
 $('clearLink').disabled=!custom;$('revealHallway').disabled=!route?.secret||!route.hidden?.size;
 $('corridorDirectory').innerHTML=geo.routes.map(r=>'<button type="button" class="roomitem '+(r.secret?'secret ':'')+(matchesLink(r,a,b)?'selected ':'')+'" data-corridor-from="'+r.from+'" data-corridor-to="'+r.to+'"><span>'+(r.secret?'[S] ':'')+'Room '+r.from+' ↔ '+r.to+'</span><span class="corridor-meta">'+r.width+' sq · '+(r.secret?'Secret':r.manual?'Custom':'Auto')+'</span></button>').join('')||'<div class="hint">No hallways yet.</div>';
}
$('linkFrom').onchange=()=>syncCorridorEditor(geometry(),true);$('linkTo').onchange=()=>syncCorridorEditor(geometry(),true);
$('corridorDirectory').onclick=e=>{const row=e.target.closest('[data-corridor-from]');if(!row)return;$('linkFrom').value=row.dataset.corridorFrom;$('linkTo').value=row.dataset.corridorTo;syncCorridorEditor(geometry(),true)};
function drawSecretHallways(geo){
 if(!geo.secretOnly.size)return;
 const p=pxValue();ctx.save();
 for(const k of geo.secretOnly){const [x,y]=G.read(k);ctx.fillStyle='#765297e0';ctx.fillRect(x*p,y*p,p,p);ctx.strokeStyle='#ceb6e27a';ctx.lineWidth=.6;ctx.strokeRect(x*p,y*p,p,p)}
 outline(geo.secretOnly,'#c293e6',1.5);
 // The original public wall stays visible. These bright edges mark the
 // thresholds on the GM layer, not physical openings on the player layer.
 ctx.strokeStyle='#eac6ff';ctx.lineWidth=3.2;
 for(const {x,y,nx,ny} of geo.routes.filter(r=>r.secret).flatMap(r=>r.entries||[])){ctx.beginPath();if(nx!==x){const ax=Math.max(x,nx)*p;ctx.moveTo(ax,y*p+2);ctx.lineTo(ax,(y+1)*p-2)}else{const ay=Math.max(y,ny)*p;ctx.moveTo(x*p+2,ay);ctx.lineTo((x+1)*p-2,ay)}ctx.stroke()}
 ctx.restore()
}
function drawHallwayReveal(route,geo){
 const p=pxValue(),hidden=route.hidden,entryKeys=new Set((route.entries||[]).map(e=>G.key(e.x,e.y)+'|'+G.key(e.nx,e.ny)));
 // Only the newly revealed corridor tiles and their immediate doorway joins.
 for(const k of hidden){const [x,y]=G.read(k),a=x*p,b=y*p,t=rng(hash(seed+':'+k));ctx.fillStyle='#65645e';ctx.fillRect(a,b,p,p);ctx.fillStyle=t()>.5?'#ffffff0c':'#00000012';ctx.fillRect(a+1,b+1,p-2,p-2);ctx.strokeStyle='#20252a36';ctx.lineWidth=.45;ctx.strokeRect(a,b,p,p)}
 // Cover the public wall at each newly opened threshold.
 for(const {x,y,nx,ny} of route.entries||[]){ctx.fillStyle='#65645e';if(nx!==x){const ax=Math.max(x,nx)*p;ctx.fillRect(ax-4,y*p+3,8,p-6)}else{const ay=Math.max(y,ny)*p;ctx.fillRect(x*p+3,ay-4,p-6,8)}}
 function edges(){ctx.beginPath();for(const k of hidden){const [x,y]=G.read(k),a=x*p,b=y*p;for(const [nx,ny] of G.neighbors(x,y)){if(hidden.has(G.key(nx,ny))||entryKeys.has(k+'|'+G.key(nx,ny)))continue;if(nx!==x){const ax=Math.max(x,nx)*p;ctx.moveTo(ax,b);ctx.lineTo(ax,b+p)}else{const ay=Math.max(y,ny)*p;ctx.moveTo(a,ay);ctx.lineTo(a+p,ay)}}}}
 edges();ctx.strokeStyle='#161b1e';ctx.lineWidth=6;ctx.lineCap='square';ctx.stroke();edges();ctx.strokeStyle='#a4a197';ctx.lineWidth=1;ctx.stroke();ctx.lineCap='butt';
}

function sync(){
 const has=!!selected,grp=groupOf(selected),frozen=grp.some(locked),merged=grp.length>1,chosen=selectedRooms();
 options('down',stairsDown,true);options('up',stairsUp,true);
 const from=$('linkFrom').value,to=$('linkTo').value;
 options('linkFrom',rooms.some(r=>r.id===+from)?from:rooms[0]?.id);options('linkTo',rooms.some(r=>r.id===+to)?to:rooms[1]?.id??rooms[0]?.id);
 
 $('corridorMode').value=corridorMode;$('corridorWidth').value=corridorWidth;$('shapeMix').value=shapeMix;
 $('stats').textContent=rooms.length+' rooms · '+W+' × '+H+' squares';
 $('status').textContent=layout.charAt(0).toUpperCase()+layout.slice(1);
 if(cv.width!==W*20||cv.height!==H*20){cv.width=W*20;cv.height=H*20}
 $('exportInfo').textContent='Canvas: '+W+' × '+H+' squares. Export: '+W*70+' × '+H*70+' pixels at 70 px/square. Set Roll20 page to '+W+' × '+H+'.';
 $('directory').innerHTML=rooms.map(o=>'<button type="button" class="roomitem '+(o.id===selected?.id?'selected ':'')+(multi.has(o.id)?'multi':'')+'" data-id="'+o.id+'">'+(o.lockAll?'🔒 ':o.lockLayout?'◈ ':'')+'Room '+o.id+' · '+escapeHtml(o.name)+' '+(o.group?'⧉ ':'')+(o.id===stairsDown?'↓':'')+(o.id===stairsUp?'↑':'')+(o.trap?' ⚠':'')+'</button>').join('');
 $('none').hidden=has;$('editor').hidden=!has;
 $('addRoom').disabled=rooms.length>=500;$('duplicateRoom').disabled=!has||rooms.length+grp.length>500;
 $('merge').disabled=chosen.length<2||chosen.some(locked)||chosen.every(o=>o.group&&o.group===chosen[0].group);
 $('unmerge').disabled=!merged||frozen;
 $('removeRoom').disabled=!has||frozen;
 if(has){
  for(const id of ['roomName','purpose','roomNotes','addTrap','rerollTrap','trapName','trapDescription','trapTrigger','trapEffect','trapClue','trapDisarm'])$(id).disabled=!!selected.lockAll;
  for(const id of ['roomShape','roomW','roomH','applySize','rotateRoom','shapeDetail'])$(id).disabled=frozen||merged;
  $('roomNumber').textContent='Room '+selected.id;$('roomDimensions').textContent=selected.w+' × '+selected.h+' squares';
  $('roomShape').value=selected.shape;$('roomW').value=selected.w;$('roomH').value=selected.h;
  $('detailControls').hidden=!['ring','cross','l','t','u','crescent','hourglass'].includes(selected.shape);$('shapeDetail').value=selected.detail;$('detailValue').textContent=selected.detail;const posGroup=G.bounds(grp);$('roomX').value=posGroup.x;$('roomY').value=posGroup.y;for(const id of ['roomX','roomY','applyPosition'])$(id).disabled=frozen;
  $('groupInfo').textContent=merged?'Merged with '+grp.filter(r=>r!==selected).map(r=>'Room '+r.id).join(', ')+'. Unmerge to change individual shapes.':chosen.length>1?chosen.length+' rooms selected.':'';
  $('roomName').value=selected.name;$('purpose').value=selected.purpose;$('roomNotes').value=selected.notes;
  $('lockLayout').checked=selected.lockLayout;$('lockAll').checked=selected.lockAll;
 }
 syncTrap();syncHistory();const geo=geometry();$('mapHealth').textContent=!geo.floor.size?'Blank canvas':G.connected(geo.floor)?'✓ Connected floor':'⚠ Disconnected areas';syncCorridorEditor(geo);syncMarkerControls(geo);draw(mode!=='player',$('grid').checked,mode!=='player');applyZoom()
}
function applyZoom(){cv.style.width=zoom?Math.round(W*20*zoom)+'px':'100%';$('zoomFit').textContent=zoom?Math.round(zoom*100)+'%':'Fit'}
function changeZoom(factor){let z=zoom||((cv.getBoundingClientRect?.().width||W*20)/(W*20));zoom=clamp(z*factor,.12,3);applyZoom()}
$('zoomIn').onclick=()=>changeZoom(1.25);$('zoomOut').onclick=()=>changeZoom(.8);$('zoomFit').onclick=()=>{zoom=0;applyZoom()};
function pos(e){const r=cv.getBoundingClientRect();return {x:(e.clientX-r.left)*cv.width/r.width/20,y:(e.clientY-r.top)*cv.height/r.height/20}}
function setGeometry(q,w,h,shape,rotation,detail=q.detail,rotateAnchors=false){
 if(groupOf(q).some(locked)||q.group)return false;
 w=clamp(Math.round(w)||q.w,3,W-q.x);h=clamp(Math.round(h)||q.h,3,H-q.y);
 if(shape==='circle'||shape==='square')w=h=Math.min(w,h);
 const changed={...q,w,h,shape,rotation,detail},mask=G.cells(changed);
 if(!G.connected(mask)){alert('This shape needs more space to keep its floor connected. Increase its width and height first.');sync();return false}
 if(JSON.stringify(changed)===JSON.stringify(q))return false;
 checkpoint();if(rotateAnchors)for(const m of markers.filter(m=>m.roomId===q.id))M.rotate(m);Object.assign(q,changed);sync();return true;
}
$('roomShape').innerHTML=Object.entries(G.shapes).map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('');
$('roomShape').onchange=e=>{if(selected)setGeometry(selected,selected.w,selected.h,e.target.value,0)};
$('applySize').onclick=()=>{if(selected)setGeometry(selected,+$('roomW').value,+$('roomH').value,selected.shape,selected.rotation)};
$('shapeDetail').oninput=e=>{$('detailValue').textContent=e.target.value};
$('shapeDetail').onchange=e=>{if(selected)setGeometry(selected,selected.w,selected.h,selected.shape,selected.rotation,clamp(+e.target.value,20,75))};
$('applyPosition').onclick=()=>{if(!selected)return;const group=groupOf(selected);if(group.some(locked))return;const b=G.bounds(group),x=clamp(Math.round(+$('roomX').value),0,W-b.w),y=clamp(Math.round(+$('roomY').value),0,H-b.h);if(x===b.x&&y===b.y)return;checkpoint();for(const r of group){r.x+=x-b.x;r.y+=y-b.y}sync()};
$('rotateRoom').onclick=()=>{if(!selected||selected.group||groupOf(selected).some(locked))return;
 if(selected.x+selected.h>W||selected.y+selected.w>H){alert('Move the room away from the map edge before rotating.');return}
 setGeometry(selected,selected.h,selected.w,selected.shape,(selected.rotation+90)%360,selected.detail,true)};
cv.addEventListener('pointerdown',e=>{
 if(e.button!==0||exporting)return;const p=pos(e);if(mode==='player')return;if(mode==='markers'){handleMarkerClick(p);return}
 const canResize=selected&&!selected.group&&!locked(selected)&&Math.abs(p.x-selected.x-selected.w)<.6&&Math.abs(p.y-selected.y-selected.h)<.6;
 let o=canResize&&!e.shiftKey?selected:[...rooms].reverse().find(o=>geometry().masks.get(o.id).has(G.key(Math.floor(p.x),Math.floor(p.y))));
 if(e.shiftKey||e.ctrlKey||e.metaKey){setSelection(o?.id,true);return}
 if(!o){setSelection(null);return}
 if(!multi.has(o.id))setSelection(o.id);else{selected=o;sync()}
 const moving=canResize?[o]:selectedRooms();
 if(moving.some(locked))return;
 drag={id:o.id,mode:canResize?'resize':'move',sx:p.x,sy:p.y,rooms:moving.map(copy),bounds:G.bounds(moving),before:capture(),pointer:e.pointerId,changed:false};
 cv.setPointerCapture(e.pointerId)
});
cv.addEventListener('pointermove',e=>{
 if(!drag||drag.pointer!==e.pointerId)return;const p=pos(e),dx=Math.round(p.x-drag.sx),dy=Math.round(p.y-drag.sy),b=drag.bounds;
 if(drag.mode==='move'){
  const x=clamp(dx,-b.x,W-b.x-b.w),y=clamp(dy,-b.y,H-b.y-b.h);
  for(const old of drag.rooms){const o=rooms.find(r=>r.id===old.id);o.x=old.x+x;o.y=old.y+y}
 }else{
  const old=drag.rooms[0],o=rooms.find(r=>r.id===old.id);let w=clamp(old.w+dx,3,W-o.x),h=clamp(old.h+dy,3,H-o.y);
  if(o.shape==='circle'||o.shape==='square'){const d=Math.abs(dx)>=Math.abs(dy)?dx:dy;w=h=clamp(old.w+d,3,Math.min(W-o.x,H-o.y))}
  if(G.connected(G.cells({...o,w,h}))){o.w=w;o.h=h}
 }
 drag.changed=drag.rooms.some(old=>{const o=rooms.find(r=>r.id===old.id);return ['x','y','w','h'].some(k=>old[k]!==o[k])});
 $('roomDimensions').textContent=selected.w+' × '+selected.h+' squares';draw(true,$('grid').checked)
});
function finishDrag(cancel=false){if(!drag)return;const d=drag;drag=null;if(cancel){for(const old of d.rooms)Object.assign(rooms.find(r=>r.id===old.id),old)}
 else if(d.changed){history.push(d.before);if(history.length>60)history.shift();future=[];editStamp=''}sync()}
cv.addEventListener('pointerup',()=>finishDrag());cv.addEventListener('pointercancel',()=>finishDrag(true));cv.addEventListener('lostpointercapture',()=>finishDrag());
function placement(w,h,existing=rooms){for(let y=1;y<=H-h;y+=1)for(let x=1;x<=W-w;x+=1)if(existing.every(o=>!overlap(o,{x,y,w,h},0)))return {x,y};return null}
$('addRoom').onclick=()=>{if(rooms.length>=500)return;const p=placement(5,5)||placement(3,3);if(!p){alert('No free rectangular space. Increase the map dimensions first.');return}
 const size=rooms.every(o=>!overlap(o,{...p,w:5,h:5},0))&&p.x+5<=W&&p.y+5<=H?5:3;checkpoint();const r=createRoom(nextId(),p.x,p.y,size,size);rooms.push(r);stairRepair();setSelection(r.id)};
$('addRoomDirectory').onclick=$('addRoom').onclick;
$('duplicateRoom').onclick=()=>{if(!selected)return;const group=groupOf(selected);if(rooms.length+group.length>500)return;const b=G.bounds(group),p=placement(b.w,b.h);if(!p){alert('Not enough open space to duplicate this room or group.');return}checkpoint();const id=nextId(),groupId=Math.max(id,...rooms.map(r=>r.group||0))+1;const added=group.map((r,i)=>({...copy(r),id:id+i,x:p.x+r.x-b.x,y:p.y+r.y-b.y,group:group.length>1?groupId:null,name:r.name+' (copy)',lockLayout:false,lockAll:false}));rooms.push(...added);setSelection(id)};
$('merge').onclick=()=>{const chosen=selectedRooms();if(chosen.length<2||chosen.some(locked))return;const mask=G.union(chosen.map(G.cells));if(!G.connected(mask)){alert('Move the selected rooms so their floor squares touch or overlap before merging.');return}checkpoint();const id=Math.max(0,...rooms.map(r=>r.group||0),...rooms.map(r=>r.id))+1;for(const r of chosen)r.group=id;setSelection(selected.id)};
$('unmerge').onclick=()=>{if(!selected?.group)return;const chosen=groupOf(selected);if(chosen.some(locked))return;checkpoint();for(const r of chosen)r.group=null;setSelection(selected.id)};
$('removeRoom').onclick=()=>{if(!selected||groupOf(selected).some(locked)||!confirmed('Delete Room '+selected.id+' and its notes and trap, and remove any custom corridor links to it? Its markers will be retained as unplaced. This may also detach the remaining merged components if the group would become disconnected.'))return;checkpoint();const id=selected.id,g=groupOf(selected);detachedRoomMarkers(id);rooms=rooms.filter(r=>r.id!==id);if(g.length===2||g.length>2&&!G.connected(G.union(g.filter(r=>r.id!==id).map(G.cells))))for(const r of g)r.group=null;manual=manual.filter(m=>m.from!==id&&m.to!==id);stairRepair();setSelection(rooms[0]?.id)};
$('addLink').onclick=()=>{
 const a=+$('linkFrom').value,b=+$('linkTo').value,existing=manual.find(m=>matchesLink(m,a,b));
 if(!a||!b||a===b||manual.length>=1000&&!existing)return;
 const optionWidth=+$('linkWidth').value,w=[1,2,3,4].includes(optionWidth)?optionWidth:corridorWidth,secret=$('linkType').value==='secret';
 const updated={from:a,to:b,width:w,horizontal:$('linkBend').value!=='vertical',secret,override:true};
 const next=existing?manual.map(m=>m===existing?updated:m):[...manual,updated];
 if(secret){const candidate=G.plan(rooms,next,corridorMode,corridorWidth,W,H).routes.find(r=>r.manual&&matchesLink(r,a,b));if(!candidate?.hidden?.size){$('linkWarning').textContent='No hidden floor space on this route. Separate the rooms or choose another bend.';return}}
 if(existing&&JSON.stringify(existing)===JSON.stringify(updated))return;
 checkpoint();manual=next;sync();syncCorridorEditor(geometry(),true)
};
$('clearLink').onclick=()=>{const a=+$('linkFrom').value,b=+$('linkTo').value;if(!manual.some(m=>m.from===a&&m.to===b||m.from===b&&m.to===a))return;if(!confirmed('Remove the custom hallway between Room '+a+' and Room '+b+'? Automatic routing may reconnect these rooms if enabled.'))return;checkpoint();manual=manual.filter(m=>!matchesLink(m,a,b));linkEditorPair='';sync()};
$('shapeMix').onchange=e=>{const mode=e.target.value;if(mode!==shapeMix){checkpoint();shapeMix=mode;sync()}};
$('corridorMode').onchange=e=>{if(e.target.value!==corridorMode){checkpoint();corridorMode=e.target.value;sync()}};
$('corridorWidth').onchange=e=>{const width=+e.target.value;if(width!==corridorWidth){checkpoint();corridorWidth=width;sync()}};
$('addTrap').onclick=()=>{if(selected&&!selected.lockAll&&(!selected.trap||confirmed('Replace the existing trap in Room '+selected.id+'? The old trap will be replaced.'))){checkpoint();selected.trap=randomTrap();sync()}};
$('rerollTrap').onclick=$('addTrap').onclick;
$('removeTrap').onclick=()=>{if(selected&&!selected.lockAll&&selected.trap&&confirmed('Remove the trap in Room '+selected.id+'?')){checkpoint();selected.trap=null;sync()}};
for(const [id,key] of [['trapName','name'],['trapDescription','description'],['trapTrigger','trigger'],['trapEffect','effect'],['trapClue','clue'],['trapDisarm','disarm']])$(id).oninput=e=>{if(selected?.trap&&!selected.lockAll&&selected.trap[key]!==e.target.value){checkpoint(selected.id+':'+id);selected.trap[key]=e.target.value}};
$('directory').onclick=e=>{const item=e.target.closest('[data-id]');if(item)setSelection(+item.dataset.id,e.shiftKey||e.ctrlKey||e.metaKey)};
for(const id of ['roomName','purpose','roomNotes'])$(id).oninput=e=>{const key=id==='roomName'?'name':id;if(selected&&!selected.lockAll&&selected[key]!==e.target.value){checkpoint(selected.id+':'+id);selected[key]=e.target.value;if(id==='roomName')sync()}};
for(const id of ['lockLayout','lockAll'])$(id).onchange=e=>{if(selected){checkpoint();selected[id]=e.target.checked;if(id==='lockAll'&&e.target.checked)selected.lockLayout=true;sync()}};
$('down').onchange=e=>{checkpoint();stairsDown=+e.target.value||null;sync()};$('up').onchange=e=>{checkpoint();stairsUp=+e.target.value||null;sync()};
$('grid').onchange=e=>{const next=e.target.checked;e.target.checked=!next;checkpoint();e.target.checked=next;sync()};
$('resizeMap').onclick=()=>{const w=clamp(Math.floor(Number($('mapWidth').value)||40),20,120),h=clamp(Math.floor(Number($('mapHeight').value)||40),20,120);if(rooms.some(o=>o.x+o.w>w||o.y+o.h>h)||markers.some(m=>!m.unplaced&&m.roomId===null&&(m.x>w||m.y>h))){alert('Some rooms or markers would be clipped. Move them before shrinking the map.');$('mapWidth').value=W;$('mapHeight').value=H;return}if(w!==W||h!==H)checkpoint();W=w;H=h;$('mapWidth').value=W;$('mapHeight').value=H;sync()};
$('generate').onclick=()=>{if((rooms.length||markers.length)&&!confirmed('Replace the entire current map, its room descriptions and traps? Markers will be retained as unplaced. Export a backup first.'))return;checkpoint();detachMarkers(new Set());rooms=[];selected=null;generate(false)};
$('regenerate').onclick=()=>{if(!rooms.length||confirmed('Replace all unlocked rooms and their contents? Locked rooms and their merged groups stay. Custom hallways connected to replaced rooms are removed. Markers on removed rooms and corridors will be retained as unplaced.')){checkpoint();generate(true)}};
$('blankMap').onclick=()=>{if((rooms.length||markers.length)&&!confirmed('Clear the current map, including every room, its notes, traps, stairs and links? Markers will be retained as unplaced. Export a backup first.'))return;checkpoint();detachMarkers(new Set());rooms=[];manual=[];stairsDown=stairsUp=null;selected=null;multi.clear();sync()};
$('undo').onclick=undo;$('redo').onclick=redo;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&placementAction){placementAction=null;sync();return}if((e.ctrlKey||e.metaKey)&&!['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)){if(e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}else if(e.key.toLowerCase()==='y'){e.preventDefault();redo()}}});
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)}
function exportPNG(kind){
 if(exporting)return;const ew=W*70,eh=H*70;
 if(ew*eh>40000000&&!confirm('This map is very large ('+ew+' × '+eh+' pixels). Export may be slow or fail on some devices. Continue?'))return;
 // Export to a separate canvas so pointer coordinates and cloud saving aren't disrupted.
 const out=document.createElement('canvas');out.width=ew;out.height=eh;
 const original=ctx;exporting=true;
 try{ctx=out.getContext('2d');ctx.setTransform(3.5,0,0,3.5,0,0);if(kind==='overlay'){const geo=geometry();drawSecretHallways(geo);drawRoomAnnotations(geo);drawPrivateMarkers(geo,false)}else draw(kind==='dm',$('grid').checked,false);const filename='forge-'+(kind==='overlay'?'gm-overlay':kind==='dm'?'dm-map':'player-map')+'-'+W+'x'+H+'.png';out.toBlob(blob=>{exporting=false;if(blob)download(blob,filename);else alert('PNG export failed. Try a smaller map.')},'image/png')}catch(err){exporting=false;alert('PNG export failed: '+err.message)}finally{ctx=original}
}
$('playerExport').onclick=()=>exportPNG('player');$('dmExport').onclick=()=>exportPNG('dm');$('overlayExport').onclick=()=>exportPNG('overlay');
$('revealHallway').onclick=()=>{
 const geo=geometry(),route=chosenRoute(geo);if(!route?.secret||!route.hidden?.size||exporting)return;
 const ew=W*70,eh=H*70;if(ew*eh>40000000&&!confirm('This large aligned PNG may take time. Continue?'))return;
 const out=document.createElement('canvas');out.width=ew;out.height=eh;const original=ctx;exporting=true;
 try{ctx=out.getContext('2d');ctx.setTransform(3.5,0,0,3.5,0,0);drawHallwayReveal(route,geo);const name='forge-reveal-hallway-r'+route.from+'-r'+route.to+'-'+W+'x'+H+'.png';out.toBlob(blob=>{exporting=false;if(blob)download(blob,name);else alert('Hallway reveal export failed.')},'image/png')}catch(err){exporting=false;alert('Hallway reveal export failed: '+err.message)}finally{ctx=original}
};
$('revealExport').onclick=()=>{
 const m=selectedMarker,at=m&&markerPosition(m);if(!at||m.visibility==='notes'||exporting)return;
 const b=M.stampBounds(at,W,H),out=document.createElement('canvas');out.width=out.height=b.size*70;
 const original=ctx;
 try{ctx=out.getContext('2d');ctx.setTransform(3.5,0,0,3.5,-b.x*70,-b.y*70);publicGlyph(m,at);const name='forge-reveal-'+M.label(m.id)+'-x'+b.x+'-y'+b.y+'-'+b.size+'x'+b.size+'.png';out.toBlob(blob=>{if(blob)download(blob,name);else alert('Reveal export failed.')},'image/png')}catch(err){alert('Reveal export failed: '+err.message)}finally{ctx=original}
};
$('notesExport').onclick=()=>{const lines=rooms.map(o=>'ROOM '+o.id+' — '+o.name+'\n'+o.purpose+(o.id===stairsDown?' | Stairs down':'')+(o.id===stairsUp?' | Stairs up':'')+' | '+G.shapes[o.shape]+(o.group?' | Merged with '+groupOf(o).filter(r=>r.id!==o.id).map(r=>r.id).join(', '):'')+'\n'+(o.notes||'No special features.')+(o.trap?'\nTRAP: '+o.trap.name+'\nDescription: '+o.trap.description+'\nTrigger: '+o.trap.trigger+'\nEffect: '+o.trap.effect+'\nClue: '+o.trap.clue+'\nDisarm: '+o.trap.disarm:'')+'\n').join('\n');const markerLines=markers.map(m=>{const at=markerPosition(m),b=at&&M.stampBounds(at,W,H);return M.label(m.id)+' — '+m.label+' ('+M.presets[m.type].label+')\nVisibility: '+M.visibility[m.visibility]+' | Status: '+m.status+'\nLocation: '+(at?(m.roomId!==null?'Room '+m.roomId:'Corridor')+' · X '+at.x+', Y '+at.y:'Needs placement')+(b?' | Reveal stamp top-left X '+b.x+', Y '+b.y+' · '+b.size+'×'+b.size+' squares (zero-based)':'')+'\nDestination / objective: '+(m.destination||'—')+'\nDiscovery / opening: '+(m.discovery||'—')+'\nDM notes: '+(m.notes||'—')}).join('\n\n');download(new Blob([lines+'\n\nDM MARKERS\n'+(markerLines||'No markers.')+'\n\nCUSTOM HALLWAYS\n'+(manual.map(m=>'Room '+m.from+' ↔ Room '+m.to+' | '+m.width+' square'+(m.width===1?'':'s')+' | '+(m.secret?'SECRET — hidden from player PNG':'Normal')+' | '+(m.horizontal===false?'Vertical first':'Horizontal first')).join('\n')||'No custom hallways.')],{type:'text/plain'}),'forge-dm-notes.txt')};
function capture(){return copy({version:5,rooms,markers,markerSequence,seed,stairsDown,stairsUp,layout,theme,mapWidth:W,mapHeight:H,grid:$('grid').checked,shapeMix,corridorMode,corridorWidth,manual})}
function validate(o){
 if(!o||![2,3,4,5].includes(o.version)||!Array.isArray(o.rooms)||o.rooms.length>500)throw Error('Unsupported or oversized project');
 const w=o.mapWidth??40,h=o.mapHeight??40;if(!Number.isInteger(w)||!Number.isInteger(h)||w<20||w>120||h<20||h>120)throw Error('Invalid map dimensions');
 const ids=new Set(),normalized=[];
 for(const q of o.rooms){
  if(!q||!Number.isSafeInteger(q.id)||q.id<1||q.id>1000000||ids.has(q.id)||![q.x,q.y,q.w,q.h].every(Number.isInteger)||q.x<0||q.y<0||q.w<3||q.h<3||q.x+q.w>w||q.y+q.h>h||typeof q.name!=='string'||typeof q.notes!=='string')throw Error('Invalid room geometry or data');
  ids.add(q.id);
  const r={...createRoom(q.id,q.x,q.y,q.w,q.h),name:q.name,purpose:typeof q.purpose==='string'?q.purpose:'Ordinary',notes:q.notes,trap:q.trap?copy(q.trap):null,lockLayout:!!q.lockLayout,lockAll:!!q.lockAll};
  if(o.version>=3){if(!Object.hasOwn(G.shapes,q.shape)||![0,90,180,270].includes(q.rotation)||q.group!==null&&(!Number.isSafeInteger(q.group)||q.group<1))throw Error('Invalid shape or merge group');r.shape=q.shape;r.rotation=q.rotation;r.group=q.group;r.detail=Number.isInteger(q.detail)?clamp(q.detail,20,75):45}
  if(!G.connected(G.cells(r)))throw Error('Room '+r.id+' has disconnected shape geometry');
  normalized.push(r);
 }
 const links=o.version>=3?o.manual||[]:[];
 if(!Array.isArray(links)||links.length>1000||links.some(m=>!m||!ids.has(m.from)||!ids.has(m.to)||m.from===m.to||![1,2,3,4].includes(m.width)))throw Error('Invalid custom corridors');
 for(const g of G.groupRooms(normalized))if(g.length===1)g[0].group=null;else if(!G.connected(G.union(g.map(G.cells))))throw Error('Invalid disconnected merge group');
 const marks=o.version>=4?M.normalize(o.markers||[],ids,w,h):[];const safeLinks=links.map(m=>({from:m.from,to:m.to,width:m.width,horizontal:m.horizontal!==false,secret:o.version>=5&&m.secret===true,override:o.version>=5&&(m.override===true||m.secret===true)}));return {rooms:normalized,w,h,ids,links:safeLinks,marks}
}
function applyProject(o,reset){
 const {rooms:rs,w,h,ids,links,marks}=validate(o);
 W=w;H=h;rooms=rs;seed=Number(o.seed)||1;stairsDown=o.stairsDown===null?null:ids.has(o.stairsDown)?o.stairsDown:rooms[0]?.id??null;stairsUp=o.stairsUp===null?null:ids.has(o.stairsUp)?o.stairsUp:rooms.at(-1)?.id??null;
 theme=Object.hasOwn(themeNotes,o.theme)?o.theme:'crypt';layout=['dungeon','hybrid','open','arena'].includes(o.layout)?o.layout:'dungeon';shapeMix=o.shapeMix==='varied'?'varied':'classic';corridorMode=o.corridorMode==='manual'?'manual':'auto';corridorWidth=[1,2,3,4].includes(o.corridorWidth)?o.corridorWidth:2;manual=links;linkEditorPair='';markers=marks;markerSequence=Math.max(reset?0:markerSequence,Number.isSafeInteger(o.markerSequence)&&o.markerSequence<10000000?o.markerSequence:0,...markers.map(m=>m.id),0);selectedMarker=markers.find(m=>m.id===selectedMarker?.id)||null;placementAction=null;
 $('mapWidth').value=W;$('mapHeight').value=H;$('layout').value=layout;$('theme').value=theme;$('count').value=rooms.length||12;$('grid').checked=o.grid!==false;
 if(reset){history=[];future=[];editStamp=''}selected=rooms.find(r=>r.id===selected?.id)||rooms[0]||null;multi=new Set(groupOf(selected).map(r=>r.id));cache=null;sync();
}
function restore(o){applyProject(o,true)}
// Never autosave an intermediate drag; commit at pointer release.
window.forgeEditor={capture:()=>drag?copy(drag.before):capture(),restore};
$('save').onclick=()=>download(new Blob([JSON.stringify(capture(),null,2)],{type:'application/json'}),'forge-floor-backup.json');
$('load').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{let o=JSON.parse(await f.text());if(o.kind==='forge-floor')o=o.floor?.project;validate(o);if((rooms.length||markers.length)&&!confirmed('Load this backup in place of the currently open map? Export your current map first.'))return;checkpoint();applyProject(o,false)}catch(err){alert('Could not load project: '+err.message)}finally{e.target.value=''}};
refreshPresetOptions();
if(document.body?.dataset?.preview==='hallways'){
 W=40;H=30;layout='dungeon';theme='crypt';shapeMix='classic';seed=528;corridorWidth=3;corridorMode='auto';
 const a=createRoom(1,3,4,8,7),b=createRoom(2,25,4,8,7),c=createRoom(3,25,20,8,7);
 a.name='Entry chamber';b.name='Far chamber';c.name='Exit chamber';
 rooms=[a,b,c];stairsDown=1;stairsUp=3;selected=a;multi=new Set([1]);
 manual=[{from:1,to:2,width:1,horizontal:true,secret:true,override:true},{from:2,to:3,width:3,horizontal:true,secret:false,override:true}];
 $('mapWidth').value=W;$('mapHeight').value=H;$('count').value=3;sync();
}else if(document.body?.dataset?.preview==='workshop'||document.body?.dataset?.preview==='markers'){
 W=48;H=40;layout='dungeon';theme='crypt';shapeMix='varied';seed=427;
 const a=createRoom(1,4,4,21,21,'ring'),b=createRoom(2,4,4,21,21,'cross'),c=createRoom(3,32,4,9,9,'circle'),d=createRoom(4,31,21,12,11,'l'),e=createRoom(5,5,31,10,6,'octagon');
 a.group=b.group=1;a.name='Outer ring';b.name='Central cross';c.name='Arrival chamber';d.name='Side chamber';e.name='Exit chamber';
 rooms=[a,b,c,d,e];stairsDown=3;stairsUp=5;selected=c;multi=new Set([3]);
 if(document.body?.dataset?.preview==='markers'){
  const geo=geometry();for(const [type,point,label,destination] of [['maintenance',{x:4,y:14.5},'Maintenance chamber entrance','Service area A'],['secret',{x:38.5,y:32},'Hidden passage','Service corridor'],['repair',{x:14.5,y:14.5},'Damaged mechanism','Repair objective A'],['treasure',{x:35.5,y:8.5},'Supply cache',''],['door',{x:34.5,y:21},'Entrance door','']]){
   const at=M.findPlacement(type,point,rooms,geo,W,H);if(at)markers.push({id:nextMarkerId(),...M.defaults(type),...at,label,destination});
  }mode='markers';selectedMarker=markers[0]||null;
 }
 $('mapWidth').value=W;$('mapHeight').value=H;$('count').value=5;sync();
}else generate(false);
syncHistory();if(window.parent===window)document.body?.classList.add('standalone');
})();
