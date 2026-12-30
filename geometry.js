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
/* Find an automatic connection that does not expose a hidden hallway.
   Try the two usual L bends first, then a grid search with the same width. */
function routeAvoiding(p,q,width,W,H,avoid){
 const clear=mask=>[...mask].every(k=>!avoid.has(k));
 for(const horizontal of [true,false]){const mask=corridor(p,q,width,W,H,horizontal);if(clear(mask))return {mask,horizontal}}
 const lo=-Math.floor((width-1)/2),hi=lo+width-1,legal=new Map();
 function fits(x,y){if(x<0||y<0||x>=W||y>=H)return false;const k=key(x,y);if(legal.has(k))return legal.get(k);let ok=true;for(let dx=lo;dx<=hi&&ok;dx++)for(let dy=lo;dy<=hi;dy++)if(avoid.has(key(x+dx,y+dy))){ok=false;break}legal.set(k,ok);return ok}
 if(!fits(...p)||!fits(...q))return null;
 const a=key(...p),b=key(...q),queue=[a],prev=new Map([[a,null]]);
 for(let i=0;i<queue.length;i++){const k=queue[i];if(k===b)break;for(const [x,y] of neighbors(...read(k))){const n=key(x,y);if(!prev.has(n)&&fits(x,y)){prev.set(n,k);queue.push(n)}}}
 if(!prev.has(b))return null;
 const mask=new Set();for(let k=b;k!==null;k=prev.get(k)){const [x,y]=read(k);for(let dx=lo;dx<=hi;dx++)for(let dy=lo;dy<=hi;dy++)if(x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H)mask.add(key(x+dx,y+dy))}
 return {mask,horizontal:true,detour:true}
}
// Only the first and last center-line crossings are doorways. A concealed
// hall beside a different room must not open that entire shared wall.
function entryEdges(route,publicFloor){
 const path=line(route.p,route.q,route.horizontal),transitions=[];
 const hidden=route.hidden;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],ak=key(...a),bk=key(...b);
  if(publicFloor.has(ak)&&hidden.has(bk))transitions.push({outside:a,inside:b,enter:true});
  else if(hidden.has(ak)&&publicFloor.has(bk))transitions.push({outside:b,inside:a,enter:false})
 }
 const first=transitions.find(t=>t.enter),last=[...transitions].reverse().find(t=>!t.enter),out=new Map();
 const lo=-Math.floor((route.width-1)/2),hi=lo+route.width-1;
 for(const t of [first,last].filter(Boolean)){
  const dx=t.outside[0]-t.inside[0],dy=t.outside[1]-t.inside[1];
  for(let d=lo;d<=hi;d++){const x=t.inside[0]+(dy?d:0),y=t.inside[1]+(dx?d:0),nx=x+dx,ny=y+dy;
   if(hidden.has(key(x,y))&&publicFloor.has(key(nx,ny)))out.set(key(x,y)+'|'+key(nx,ny),{x,y,nx,ny})}
 }
 return [...out.values()]
}
function plan(rooms,manual,mode,width,W,H){
 const masks=new Map(rooms.map(r=>[r.id,cells(r)]));
 const groups=groupRooms(rooms).map(rs=>({rooms:rs,mask:union(rs.map(r=>masks.get(r.id)))}));
 const edges=groups.map(g=>boundary(g.mask)),roomMask=union(groups.map(g=>g.mask)),groupsByRoom=new Map();
 groups.forEach((g,i)=>g.rooms.forEach(r=>groupsByRoom.set(r.id,i)));
 const links=[],routes=[],publicCorridors=new Set(),secretCorridors=new Set(),warnings=[];
 const add=(route)=>{routes.push(route);const target=route.secret?secretCorridors:publicCorridors;for(const k of route.mask)target.add(k)};
 const custom=[];
 // Manual links are computed before automatic ones, so secret cells can be
 // reserved from public routing. Legacy manual links retain old behavior.
 for(const m of manual){if(!masks.has(m.from)||!masks.has(m.to))continue;const {p,q}=closest(boundary(masks.get(m.from)),boundary(masks.get(m.to)));const w=m.width||width,route={from:m.from,to:m.to,width:w,horizontal:m.horizontal!==false,secret:m.secret===true,manual:true,override:m.override===true||m.secret===true,p,q,mask:corridor(p,q,w,W,H,m.horizontal!==false)};custom.push(route);for(const k of route.mask)(route.secret?secretCorridors:publicCorridors).add(k)}
 const secretReserved=new Set([...secretCorridors].filter(k=>!roomMask.has(k)&&!publicCorridors.has(k)));
 // Treat explicitly customized links as pre-connected: never draw an extra
 // automatic public hallway over the same connection. Old custom links were
 // additive and stay so until edited.
 const parent=groups.map((_,i)=>i);
 const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
 for(const m of custom)if(m.override){const a=groupsByRoom.get(m.from),b=groupsByRoom.get(m.to);parent[find(a)]=find(b)}
 if(mode==='auto'&&groups.length>1){
  const visited=new Set(),best=Array(groups.length).fill(null);
  const update=i=>{for(let j=0;j<groups.length;j++)if(!visited.has(j)){const c=closest(edges[i],edges[j]);if(!best[j]||c.d<best[j].d)best[j]={...c,i,j}}};
  function visitComponent(i){const root=find(i),added=[];for(let j=0;j<groups.length;j++)if(!visited.has(j)&&find(j)===root){visited.add(j);added.push(j)}for(const x of added)update(x)}
  visitComponent(0);
  while(visited.size<groups.length){let c=null;for(let j=0;j<groups.length;j++)if(!visited.has(j)&&best[j]&&(!c||best[j].d<c.d))c=best[j];if(!c)break;
   const from=groups[c.i].rooms[0].id,to=groups[c.j].rooms[0].id,route=secretReserved.size?routeAvoiding(c.p,c.q,width,W,H,secretReserved):{mask:corridor(c.p,c.q,width,W,H),horizontal:true};
   if(route){add({from,to,width,secret:false,manual:false,p:c.p,q:c.q,...route});links.push({from,to})}
   else warnings.push('Automatic corridor '+from+'–'+to+' could not avoid a secret passage. Adjust the rooms or use custom links.');
   visitComponent(c.j)
  }
 }
 for(const route of custom){routes.push(route);links.push(manual.find(m=>m.from===route.from&&m.to===route.to)||route)}
 const publicFloor=union([roomMask,publicCorridors]),secretOnly=new Set([...secretCorridors].filter(k=>!publicFloor.has(k)));
 for(const route of custom.filter(r=>r.secret)){
  route.hidden=new Set([...route.mask].filter(k=>!publicFloor.has(k)));route.entries=entryEdges(route,publicFloor);
  const shared=[...route.mask].some(k=>!roomMask.has(k)&&publicFloor.has(k));
  if(!route.hidden.size)route.warning='No concealed floor tiles. Separate the rooms or change the route.';
  else if(!route.entries.length)route.warning='No distinct concealed doorway on this route. Choose another bend or reposition the rooms.';
  else if(shared)route.warning='Part of this passage overlaps a visible corridor. Only concealed tiles will be hidden.';
  else if(groups.some((g,i)=>i!==groupsByRoom.get(route.from)&&i!==groupsByRoom.get(route.to)&&[...route.mask].some(k=>g.mask.has(k))))route.warning='This passage crosses another room. Only tiles outside visible rooms will be hidden.';
 }
 const corridors=union([publicCorridors,secretCorridors]),floor=union([publicFloor,secretCorridors]);
 return {masks,groups,corridors,publicCorridors,secretCorridors,secretOnly,publicFloor,links,routes,floor,warnings};
}
const api={shapes,key,read,cells,union,bounds,groupRooms,neighbors,connected,touching,anchor,boundary,closest,corridor,plan};
if(typeof module!=='undefined')module.exports=api;else root.ForgeGeometry=api;
})(typeof window!=='undefined'?window:globalThis);
