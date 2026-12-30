const assert=require('node:assert/strict'),G=require('../geometry.js');
const r=(shape,w=17,h=17,x=0,y=0,id=1)=>({id,x,y,w,h,shape,rotation:0,group:null});
assert.equal(Object.keys(G.shapes).length,16);
for(const shape of Object.keys(G.shapes)){for(const rot of [0,90,180,270]){const room={...r(shape),rotation:rot};const mask=G.cells(room);assert(mask.size>10,shape);assert(G.connected(mask),shape+' '+rot);const a=G.anchor(room);assert(mask.has(G.key(...a)));for(const k of mask){const [x,y]=G.read(k);assert(x>=0&&y>=0&&x<17&&y<17)}}}
const ring=G.cells(r('ring'));assert(!ring.has('8,8'));const cross=G.cells(r('cross'));assert(cross.has('8,8'));const merged=G.union([ring,cross]);assert(G.connected(merged));assert(!merged.has('5,5'));assert(merged.size<289);assert(merged.size>ring.size);
const rooms=[r('ring',17,17,1,1,1),r('circle',9,9,27,5,2),r('cross',13,13,9,26,3)];
const auto=G.plan(rooms,[],'auto',2,40,40);assert.equal(auto.links.length,2);assert(G.connected(auto.floor));assert(!auto.floor.has('9,9'),'ring center stays hollow');
const manual=G.plan(rooms,[{from:1,to:2,width:2}],'manual',2,40,40);assert.equal(manual.links.length,1);assert(!G.connected(manual.floor));assert(G.connected(G.plan(rooms,[{from:1,to:2,width:2},{from:2,to:3,width:2}],'manual',2,40,40).floor));
console.log('PASS: all 16 shape masks at four rotations, valid anchors, ring and cross true union with holes, automatic and manual corridor connectivity.');
