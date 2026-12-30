const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{createCanvas,loadImage}=require('@napi-rs/canvas'),G=require('../geometry'),M=require('../markers');
const ids=Array.from(fs.readFileSync('editor.html','utf8').matchAll(/id="([^"]+)"/g),m=>m[1]),no=()=>{},outputs=[];
const nodes=Object.fromEntries(ids.map(id=>[id,{value:'',checked:false,style:{},addEventListener:no}]));
function canvas(){const el=createCanvas(800,800);el.style={};el.addEventListener=no;el.toBlob=cb=>cb(new Blob([el.toBuffer('image/png')],{type:'image/png'}));return el}
nodes.map=canvas();nodes.layout.value='dungeon';nodes.theme.value='crypt';nodes.count.value='12';nodes.grid.checked=false;nodes.shapeMix.value='classic';
const window={ForgeGeometry:G,ForgeMarkers:M};const env={window,document:{getElementById:id=>nodes[id],addEventListener:no,createElement(tag){if(tag==='canvas')return canvas();return {click(){outputs.push({url:this.href,name:this.download})}}}},URL:{createObjectURL:b=>b,revokeObjectURL:no},Blob,setTimeout:no,alert:m=>{throw Error(m)},confirm:()=>true,prompt:()=> 'yes'};
vm.runInNewContext(fs.readFileSync('editor.js','utf8'),env);const editor=window.forgeEditor;
const r=(id,x,y)=>({id,x,y,w:5,h:5,shape:'rectangle',rotation:0,group:null,detail:45,name:'Room '+id,purpose:'Ordinary',notes:'',trap:null,lockLayout:false,lockAll:false});
const rooms=[r(1,2,4),r(2,13,4),r(3,13,13)],baseLink={from:2,to:3,width:3,horizontal:true,secret:false,override:true},secret={from:1,to:2,width:1,horizontal:true,secret:true,override:true};
const fixture={...editor.capture(),mapWidth:20,mapHeight:20,rooms,stairsDown:null,stairsUp:null,manual:[baseLink],corridorMode:'manual',corridorWidth:3,grid:false,markers:[]};
editor.restore(fixture);nodes.playerExport.onclick();nodes.overlayExport.onclick();
editor.restore({...fixture,manual:[baseLink,secret]});nodes.playerExport.onclick();nodes.overlayExport.onclick();nodes.dmExport.onclick();
nodes.linkFrom.value='1';nodes.linkTo.value='2';nodes.revealHallway.onclick();nodes.notesExport.onclick();
const geo=G.plan(rooms,[baseLink,secret],'manual',3,20,20),route=geo.routes.find(r=>r.secret);
assert.equal(route.entries.length,2);
const marker=M.findPlacement('secret',{x:7,y:4.5},rooms,geo,20,20);assert(marker&&marker.roomId===1&&marker.side==='E','Secret door can snap to player-visible wall at secret passage entrance');
(async()=>{
 const b=await Promise.all(outputs.map(o=>o.url.arrayBuffer().then(a=>Buffer.from(a))));assert.equal(b.length,7);
 assert(b[0].equals(b[2]),'Secret hallway must not affect player pixels, including both solid entrance walls');
 assert(!b[1].equals(b[3]));
 for(let i=0;i<6;i++){assert.equal(b[i].readUInt32BE(16),1400);assert.equal(b[i].readUInt32BE(20),1400)}
 const ctx=createCanvas(1400,1400).getContext('2d');const pix=(x,y)=>[...ctx.getImageData(Math.round(x*70),Math.round(y*70),1,1).data];
 ctx.drawImage(await loadImage(b[3]),0,0);assert(pix(9.5,4.5)[3]>0);assert.equal(pix(9.5,5.5)[3],0);assert.equal(pix(.5,.5)[3],0);
 ctx.clearRect(0,0,1400,1400);ctx.drawImage(await loadImage(b[5]),0,0);assert(pix(9.5,4.5)[3]>0);assert(pix(7,4.5)[3]>0,'Reveal stamp opens first wall visually');assert(pix(13,4.5)[3]>0,'Reveal stamp opens second wall visually');assert.equal(pix(9.5,5.5)[3],0);assert.equal(pix(.5,.5)[3],0);assert(outputs[5].name.includes('r1-r2-20x20'));
 assert(b[6].toString().includes('1 square | SECRET'));
 if(process.env.RENDER_DIR){for(const i of [2,3,4,5])fs.writeFileSync(process.env.RENDER_DIR+'/hallway-'+i+'.png',b[i])}
 console.log('PASS: hidden hallway leaves exact same player PNG and solid walls; transparent GM hallway and standalone reveal PNG align at both entrances; per-link width and DM notes verified.');
})().catch(e=>{console.error(e);process.exitCode=1});
