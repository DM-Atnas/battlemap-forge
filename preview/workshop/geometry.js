/* Grid geometry shared by generation, drawing, hit-testing and export. */
(function(root){
'use strict';
const shapes={
 rectangle:'Rectangle', square:'Square', circle:'Circle', ellipse:'Ellipse',
 hexagon:'Hexagon', octagon:'Octagon', diamond:'Diamond', cross:'Cross',
 l:'L-shape', t:'T-shape', u:'U-shape', semicircle:'Semicircle',
 crescent:'Crescent', ring:'Ring', cavern:'Cavern', hourglass:'Hourglass'
};
const key=(x,y)=>x+','+y;
const read=k=>k.split(',').map(Number);
function containsShape(shape,u,v,w,h,detail){
 const x=Math.abs(u),y=Math.abs(v),rad=u*u+v*v,t=detail/100;
 switch(shape){
  case 'circle': case 'ellipse': return rad<=1;
  case 'hexagon': return y<=.88 && x+y*.58<=1;
  case 'octagon': return x+y<=1.43;
  case 'diamond': return x+y<=1.05;
  case 'cross': return x<=t*.62||y<=t*.62;
  case 'l': return u<=-1+t*1.7||v>=1-t*1.7;
  case 't': return v<=-1+t*1.7||x<=t*.76;
  case 'u': return x>=1-t*1.47||v>=1-t*1.65;
  case 'semicircle': return u*u+(v*.5+.5)**2<=1;
  case 'crescent': return rad<=1 && ((u-.43)**2+v*v>(.92-t*.71));
  case 'ring': return rad<=1 && rad>=(1-t*.82)**2;
  case 'cavern': {const a=Math.atan2(v,u);return Math.sqrt(rad)<=.88+.085*Math.cos(a*3)+.055*Math.sin(a*5)}
  case 'hourglass': return x<=t*.67+(1-t*.67)*y;
  default: return true;
 }
}
function cells(room){
 const result=new Set(),s=Object.hasOwn(shapes,room.shape)?room.shape:'rectangle';
 const rot=((room.rotation||0)%360+360)%360;
 for(let y=0;y<room.h;y++)for(let x=0;x<room.w;x++){
  let u=(x+.5)*2/room.w-1,v=(y+.5)*2/room.h-1;
  if(rot===90)[u,v]=[v,-u];else if(rot===180)[u,v]=[-u,-v];else if(rot===270)[u,v]=[-v,u];
  if(containsShape(s,u,v,room.w,room.h,room.detail??45))result.add(key(room.x+x,room.y+y));
 }
 return result;
}
function union(sets){const out=new Set();for(const s of sets)for(const k of s)out.add(k);return out}
function bounds(rooms){return {x:Math.min(...rooms.map(r=>r.x)),y:Math.min(...rooms.map(r=>r.y)),w:Math.max(...rooms.map(r=>r.x+r.w))-Math.min(...rooms.map(r=>r.x)),h:Math.max(...rooms.map(r=>r.y+r.h))-Math.min(...rooms.map(r=>r.y))}}
function groupRooms(rooms){const out=new Map();for(const r of rooms){const id=r.group?'g'+r.group:'r'+r.id;if(!out.has(id))out.set(id,[]);out.get(id).push(r)}return [...out.values()]}
const neighbors=(x,y)=>[[x-1,y],[x+1,y],[x,y-1],[x,y+1]];
function connected(mask){
 if(!mask.size)return false;
 const todo=[mask.values().next().value],seen=new Set(todo);
 for(let i=0;i<todo.length;i++)for(const [nx,ny] of neighbors(...read(todo[i]))){const k=key(nx,ny);if(mask.has(k)&&!seen.has(k)){seen.add(k);todo.push(k)}}
 return seen.size===mask.size;
}
function touching(a,b){for(const k of a){if(b.has(k)||neighbors(...read(k)).some(p=>b.has(key(...p))))return true}return false}
function anchor(room,avoid=new Set()){
 const m=cells(room),cx=room.x+room.w/2,cy=room.y+room.h/2;
 let best=null,score=Infinity;
 for(const k of m){if(avoid.has(k))continue;const [x,y]=read(k),edge=neighbors(x,y).filter(p=>!m.has(key(...p))).length;
  const d=Math.abs(x+.5-cx)+Math.abs(y+.5-cy)+edge*2.5;
  if(d<score){score=d;best=[x,y]}
 }
 return best||read(m.values().next().value||key(room.x,room.y));
}
function boundary(mask){return [...mask].map(read).filter(p=>neighbors(...p).some(q=>!mask.has(key(...q))))}
/* Build the shortest grid-aligned route between the edges of two walkable masks.
   Existing rooms and corridors are allowed; masks remain actual floor, never bounding boxes. */
function closest(a,b){
 let best=null,d=Infinity;
 for(const p of a)for(const q of b){const dist=Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1]);if(dist<d){d=dist;best=[p,q];if(!d)return {p,q,d}}}
 return {p:best[0],q:best[1],d};
}
function line(p,q,horizontal=true){
 const out=[];let [x,y]=p;
 const add=()=>out.push([x,y]);add();
 const X=()=>{while(x!==q[0]){x+=Math.sign(q[0]-x);add()}};
 const Y=()=>{while(y!==q[1]){y+=Math.sign(q[1]-y);add()}};
 if(horizontal){X();Y()}else{Y();X()}return out;
}
function corridor(p,q,width,W,H,horizontal=true){
 const out=new Set();const lo=-Math.floor((width-1)/2),hi=lo+width-1;
 for(const [x,y] of line(p,q,horizontal))for(let dx=lo;dx<=hi;dx++)for(let dy=lo;dy<=hi;dy++)if(x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H)out.add(key(x+dx,y+dy));
 return out;
}
function plan(rooms,manual,mode,width,W,H){
 const masks=new Map(rooms.map(r=>[r.id,cells(r)]));
 const groups=groupRooms(rooms).map(rs=>({rooms:rs,mask:union(rs.map(r=>masks.get(r.id)))}));
 const edges=groups.map(g=>boundary(g.mask));
 const links=[],corridors=new Set();const merge=s=>{for(const k of s)corridors.add(k)};
 if(mode==='auto'&&groups.length>1){
  // Prim's spanning tree, caching distance pairs to keep large maps responsive.
  const connected=new Set([0]),best=Array(groups.length).fill(null);
  const update=i=>{for(let j=0;j<groups.length;j++)if(!connected.has(j)){const c=closest(edges[i],edges[j]);if(!best[j]||c.d<best[j].d)best[j]={...c,i,j}}};
  update(0);
  while(connected.size<groups.length){let c=null;for(let j=0;j<groups.length;j++)if(!connected.has(j)&&best[j]&&(!c||best[j].d<c.d))c=best[j];if(!c)break;connected.add(c.j);merge(corridor(c.p,c.q,width,W,H));links.push({from:groups[c.i].rooms[0].id,to:groups[c.j].rooms[0].id});update(c.j)}
 }
 for(const m of manual){if(!masks.has(m.from)||!masks.has(m.to))continue;const {p,q}=closest(boundary(masks.get(m.from)),boundary(masks.get(m.to)));merge(corridor(p,q,m.width||width,W,H,m.horizontal!==false));links.push(m)}
 return {masks,groups,corridors,links,floor:union([corridors,...groups.map(g=>g.mask)])};
}
const api={shapes,key,read,cells,union,bounds,groupRooms,neighbors,connected,touching,anchor,boundary,closest,corridor,plan};
if(typeof module!=='undefined')module.exports=api;else root.ForgeGeometry=api;
})(typeof window!=='undefined'?window:globalThis);
