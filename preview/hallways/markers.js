/* Marker presets and grid-based anchor geometry. No network or campaign data. */
(function(root){
'use strict';
const G=typeof module!=='undefined'?require('./geometry'):root.ForgeGeometry;
const presets={
 maintenance:{label:'Maintenance chamber entrance',code:'M',color:'#e6bb62',wall:true,hiddenWall:true,visibility:'gm',status:'Hidden',notes:'Concealed access to a maintenance area. Specify the opening mechanism, destination, and any repair objective.'},
 secret:{label:'Secret door',code:'S',color:'#d6a2ff',wall:true,hiddenWall:true,visibility:'gm',status:'Hidden',notes:'A concealed passage. Describe how it can be discovered and opened.'},
 door:{label:'Standard door',code:'D',color:'#d1b28a',wall:true,visibility:'public',status:'Closed',notes:''},
 locked:{label:'Locked door',code:'L',color:'#e4a568',wall:true,visibility:'public',status:'Locked',notes:'Specify the key, lock, or other opening requirement.'},
 repair:{label:'Repair point',code:'R',color:'#69d6c2',visibility:'gm',status:'Planned',notes:'Identify the damaged component, necessary repair part, and effect of repairing it.'},
 socket:{label:'Relic socket',code:'O',color:'#c3a4ec',visibility:'gm',status:'Planned',notes:'Specify which object fits here and what happens when it is used.'},
 key:{label:'Key or quest item',code:'K',color:'#f0d17a',visibility:'gm',status:'Hidden',notes:''},
 treasure:{label:'Treasure cache',code:'$',color:'#e3c469',visibility:'gm',status:'Hidden',notes:''},
 trap:{label:'Trap location',code:'T',color:'#e98282',visibility:'gm',status:'Hidden',notes:'Mark the exact location; add mechanics in the room trap or marker notes.'},
 spawn:{label:'Creature spawn',code:'E',color:'#e99a8c',visibility:'gm',status:'Planned',notes:'Specify the creature and quantity when preparing encounters.'},
 teleporter:{label:'Teleporter',code:'↔',color:'#78d4ee',visibility:'public',status:'Active',notes:'Specify the destination and any activation requirement.'},
 stairs:{label:'Staircase / shortcut',code:'↑',color:'#91c6ff',visibility:'public',status:'Open',notes:'Use for extra stairways or shortcuts; the separate up/down room assignments remain unchanged.'},
 clue:{label:'Clue / discovery',code:'?',color:'#a4d5c4',visibility:'gm',status:'Hidden',notes:''},
 custom:{label:'Custom marker',code:'•',color:'#c3c8cb',visibility:'gm',status:'Planned',notes:''}
};
const visibility={gm:'GM only',public:'Player visible',notes:'Notes only'};
const states=['Planned','Hidden','Discovered','Closed','Open','Locked','Active','Disabled','Resolved'];
const label=id=>'M'+String(id).padStart(2,'0');
const txt=(v,n)=>typeof v==='string'?v.slice(0,n):'';
function template(source){
 if(!source||!Object.hasOwn(presets,source.type))throw Error('Unknown marker type');
 const p=presets[source.type];
 return {type:source.type,label:txt(source.label,120)||p.label,visibility:Object.hasOwn(visibility,source.visibility)?source.visibility:p.visibility,status:states.includes(source.status)?source.status:p.status,notes:txt(source.notes,5000),discovery:txt(source.discovery,2000),destination:txt(source.destination,240)};
}
function defaults(type){const p=presets[type];if(!p)throw Error('Unknown marker type');return template({...p,type})}
const edgeDirs=[['N',0,-1,.5,0,'h'],['E',1,0,1,.5,'v'],['S',0,1,.5,1,'h'],['W',-1,0,0,.5,'v']];
const cache=new WeakMap();
function getPoints(geo,room,kind){
 let c=cache.get(geo);if(!c){c=new Map();cache.set(geo,c)}
 const id=(room?.id??'floor')+':'+kind;if(c.has(id))return c.get(id);
 const mask=room?geo.masks.get(room.id):kind==='solid'?(geo.publicFloor||geo.floor):geo.floor,group=room?geo.groups.find(g=>g.rooms.some(r=>r.id===room.id))?.mask:geo.floor,out=[];
 if(mask)for(const k of mask){
  const [x,y]=G.read(k);
  if(kind==='tile'){out.push({x:x+.5,y:y+.5,cellX:x,cellY:y,side:null,axis:null});continue}
  for(const [side,dx,dy,ox,oy,axis] of edgeDirs){
   const next=G.key(x+dx,y+dy);
   // Secret entrances require a genuine solid boundary. Public doors can also
   // sit at a room-to-corridor threshold, never on a merged internal wall.
   if(kind==='solid'?!(geo.publicFloor||geo.floor).has(next):!group?.has(next))out.push({x:x+ox,y:y+oy,cellX:x,cellY:y,side,axis});
  }
 }
 c.set(id,out);return out;
}
const kindFor=type=>presets[type].wall?(presets[type].hiddenWall?'solid':'edge'):'tile';
function nearest(points,x,y,side=null){
 let best=null,d=Infinity;
 for(const p of points){const score=(p.x-x)**2+(p.y-y)**2+(side&&p.side!==side?0.35:0);if(score<d){d=score;best=p}}
 return best;
}
function findPlacement(type,p,rooms,geo,W,H){
 if(!presets[type]||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>W||p.y>H)return null;
 const kind=kindFor(type),inside=[...rooms].reverse().filter(r=>geo.masks.get(r.id)?.has(G.key(Math.floor(p.x),Math.floor(p.y))));
 if(kind==='tile'){
  const x=Math.floor(p.x),y=Math.floor(p.y);if(!geo.floor.has(G.key(x,y)))return null;
  return anchor(inside[0],{x:x+.5,y:y+.5,side:null,axis:null,cellX:x,cellY:y});
 }
 let best=null,d=Infinity;
 // Near a wall, choose the closest valid boundary; ties prefer the clicked room.
 for(const r of [...inside,...rooms.filter(r=>!inside.includes(r))]){
  if(p.x<r.x-2||p.y<r.y-2||p.x>r.x+r.w+2||p.y>r.y+r.h+2)continue;
  const q=nearest(getPoints(geo,r,kind),p.x,p.y);if(!q)continue;const dist=Math.hypot(q.x-p.x,q.y-p.y);
  if(dist<d){d=dist;best={r,q}}
 }
 if(best&&d<=1.65)return anchor(best.r,best.q);
 // Allow a door on the side wall of a corridor as well.
 const q=nearest(getPoints(geo,null,kind==='edge'?'solid':kind),p.x,p.y);
 if(q&&Math.hypot(q.x-p.x,q.y-p.y)<=1.65)return anchor(null,q);
 return null;
}
function anchor(room,p){return {roomId:room?.id??null,u:room?(p.x-room.x)/room.w:0,v:room?(p.y-room.y)/room.h:0,x:p.x,y:p.y,side:p.side??null,unplaced:false}}
function locate(m,rooms,geo){
 if(m.unplaced)return null;
 const room=m.roomId===null?null:rooms.find(r=>r.id===m.roomId);if(m.roomId!==null&&!room)return null;
 const x=room?room.x+m.u*room.w:m.x,y=room?room.y+m.v*room.h:m.y;
 const kind=kindFor(m.type),q=nearest(getPoints(geo,room,kind),x,y,m.side);
 // Do not silently relocate markers to far-away walls or another corridor.
 if(!q||Math.hypot(q.x-x,q.y-y)>(room?Math.max(1.5,Math.min(3,Math.max(room.w,room.h)*.15)):.76))return null;
 return {...q,roomId:room?.id??null};
}
function rotate(m){const sides={N:'E',E:'S',S:'W',W:'N'};[m.u,m.v]=[1-m.v,m.u];m.side=sides[m.side]||null}
function normalize(list,roomIds,W,H){
 if(!Array.isArray(list)||list.length>1000)throw Error('Invalid marker list');
 const ids=new Set();
 return list.map(m=>{
  if(!m||!Number.isSafeInteger(m.id)||m.id<1||m.id>10000000||ids.has(m.id))throw Error('Invalid marker ID');ids.add(m.id);
  if(!Object.hasOwn(visibility,m.visibility))throw Error('Invalid marker visibility');
  const fields=template(m),unplaced=!!m.unplaced;
  if(m.roomId!==null&&!roomIds.has(m.roomId))throw Error('Marker references an unavailable room');
  if(![m.x,m.y,m.u,m.v].every(Number.isFinite)||m.u<0||m.u>1||m.v<0||m.v>1||!unplaced&&m.roomId===null&&(m.x<0||m.y<0||m.x>W||m.y>H)||!['N','E','S','W',null].includes(m.side))throw Error('Invalid marker coordinates');
  return {id:m.id,...fields,roomId:m.roomId,u:m.u,v:m.v,x:m.x,y:m.y,side:m.side,unplaced};
 })
}
function stampBounds(p,W,H){const size=p.axis?2:1;return {x:Math.max(0,Math.min(W-size,Math.floor(p.x-(p.axis ? .5 : 0)))),y:Math.max(0,Math.min(H-size,Math.floor(p.y-(p.axis ? .5 : 0)))),size}}
const api={presets,visibility,states,label,template,defaults,findPlacement,locate,rotate,normalize,stampBounds};
if(typeof module!=='undefined')module.exports=api;else root.ForgeMarkers=api;
})(typeof window!=='undefined'?window:globalThis);
