const assert=require('node:assert/strict'),G=require('../geometry.js');
const r=(shape,w=17,h=17,x=0,y=0,id=1)=>({id,x,y,w,h,shape,rotation:0,group:null});
assert.equal(Object.keys(G.shapes).length,16);
for(const shape of Object.keys(G.shapes)){for(const rot of [0,90,180,270]){const room={...r(shape),rotation:rot};const mask=G.cells(room);assert(mask.size>10,shape);assert(G.connected(mask),shape+' '+rot);const a=G.anchor(room);assert(mask.has(G.key(...a)));for(const k of mask){const [x,y]=G.read(k);assert(x>=0&&y>=0&&x<17&&y<17)}}}
const ring=G.cells(r('ring'));assert(!ring.has('8,8'));const cross=G.cells(r('cross'));assert(cross.has('8,8'));const merged=G.union([ring,cross]);assert(G.connected(merged));assert(!merged.has('5,5'));assert(merged.size<289);assert(merged.size>ring.size);
const rooms=[r('ring',17,17,1,1,1),r('circle',9,9,27,5,2),r('cross',13,13,9,26,3)];
const auto=G.plan(rooms,[],'auto',2,40,40);assert.equal(auto.links.length,2);assert(G.connected(auto.floor));assert(!auto.floor.has('9,9'),'ring center stays hollow');
const manual=G.plan(rooms,[{from:1,to:2,width:2}],'manual',2,40,40);assert.equal(manual.links.length,1);assert(!G.connected(manual.floor));assert(G.connected(G.plan(rooms,[{from:1,to:2,width:2},{from:2,to:3,width:2}],'manual',2,40,40).floor));
console.log('PASS: all 16 shape masks at four rotations, valid anchors, ring and cross true union with holes, automatic and manual corridor connectivity.');
// Explicit secrets reserve their own corridor tiles from automatic routing.
// The public room masks remain intact even where the secret route touches them.
const sample=[r('rectangle',5,5,3,3,1),r('rectangle',5,5,18,3,2),r('rectangle',5,5,18,18,3)];
const hiddenLink={from:1,to:2,width:1,horizontal:true,secret:true,override:true};
const planned=G.plan(sample,[hiddenLink],'auto',3,40,40);
const secret=planned.routes.find(r=>r.secret),normal=planned.routes.filter(r=>!r.secret);
assert(secret.hidden.size>0);assert.equal(secret.width,1);assert.equal(secret.entries.length,2);assert.equal(normal.length,1);assert.equal(normal[0].width,3);
assert(!planned.publicFloor.has('10,3'));assert(planned.floor.has('10,3'));assert(!planned.floor.has('10,4'),'secret passage is exactly one tile wide');
assert(G.connected(planned.floor));assert(!G.connected(planned.publicFloor),'public rooms separated by the hidden wall remain disconnected in the visible map');
for(const k of secret.hidden)assert(!planned.publicCorridors.has(k),'automatic corridor may not expose concealed tiles');
const override=G.plan(sample,[{...hiddenLink,secret:false}],'auto',3,40,40);
assert.equal(override.routes.filter(r=>r.manual).length,1);assert.equal(override.routes.filter(r=>!r.manual).length,1);assert(override.publicFloor.has('10,3'));assert(!override.publicFloor.has('10,4'));
console.log('PASS: one-tile secret hallway, independent three-tile automatic corridor, no auto duplicate, two concealed thresholds, normal custom width override.');
