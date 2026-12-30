const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{createCanvas,loadImage}=require('@napi-rs/canvas'),G=require('../geometry'),M=require('../markers');
const ids=Array.from(fs.readFileSync('editor.html','utf8').matchAll(/id="([^"]+)"/g),m=>m[1]),no=()=>{},outputs=[];
const nodes=Object.fromEntries(ids.map(id=>[id,{value:'',checked:false,style:{},addEventListener:no}]));
function canvas(){const el=createCanvas(800,800);el.style={};el.addEventListener=no;el.toBlob=cb=>cb(new Blob([el.toBuffer('image/png')],{type:'image/png'}));return el}
nodes.map=canvas();nodes.layout.value='dungeon';nodes.theme.value='crypt';nodes.count.value='12';nodes.grid.checked=false;nodes.shapeMix.value='classic';
const window={ForgeGeometry:G,ForgeMarkers:M};const env={window,document:{getElementById:id=>nodes[id],addEventListener:no,createElement(tag){if(tag==='canvas')return canvas();return {click(){outputs.push({url:this.href,name:this.download})}}}},URL:{createObjectURL:b=>b,revokeObjectURL:no},Blob,setTimeout:no,alert:m=>{throw Error(m)},confirm:()=>true,prompt:()=> 'yes'};
vm.runInNewContext(fs.readFileSync('editor.js','utf8'),env);const editor=window.forgeEditor;
const room={id:1,x:4,y:4,w:10,h:8,shape:'rectangle',rotation:0,group:null,detail:45,name:'Ordinary chamber',purpose:'Ordinary',notes:'',trap:null,lockLayout:false,lockAll:false};
const geo=G.plan([room],[],'manual',2,20,20);
const secret={id:1,...M.defaults('maintenance'),...M.findPlacement('maintenance',{x:4.1,y:7.5},[room],geo,20,20),notes:'PRIVATE MAINTENANCE NOTES',destination:'Secret objective'};
const note={id:2,...M.defaults('clue'),...M.findPlacement('clue',{x:10.5,y:8.5},[room],geo,20,20),visibility:'notes'};
const pub={id:3,...M.defaults('door'),...M.findPlacement('door',{x:14,y:9.3},[room],geo,20,20)};
const fixture={...editor.capture(),mapWidth:20,mapHeight:20,rooms:[room],stairsDown:null,stairsUp:null,manual:[],corridorMode:'manual',grid:false,markers:[]};
editor.restore(fixture);nodes.playerExport.onclick();nodes.overlayExport.onclick();
editor.restore({...fixture,markers:[secret]});nodes.playerExport.onclick();nodes.overlayExport.onclick();nodes.dmExport.onclick();
editor.restore({...fixture,markers:[secret,note]});nodes.overlayExport.onclick();nodes.playerExport.onclick();
editor.restore({...fixture,markers:[secret,note,pub]});nodes.playerExport.onclick();nodes.overlayExport.onclick();
nodes.markerMode.onclick();nodes.markerDirectory.onclick({target:{closest:()=>({dataset:{marker:'1'}})}});nodes.revealExport.onclick();nodes.notesExport.onclick();
(async()=>{
 const b=await Promise.all(outputs.map(o=>o.url.arrayBuffer().then(a=>Buffer.from(a))));
 assert.equal(b.length,11);
 assert(b[0].equals(b[2]),'Hidden maintenance marker must not change even one pixel of the player PNG');
 assert(b[2].equals(b[6]),'Notes-only marker must not change the player PNG');
 assert(b[3].equals(b[5]),'Notes-only marker must not change GM overlay');
 assert(!b[1].equals(b[3]),'Hidden marker must appear on overlay');
 assert(!b[6].equals(b[7]),'Public door must appear in player export');
 for(let i=0;i<9;i++){assert.equal(b[i].readUInt32BE(16),1400);assert.equal(b[i].readUInt32BE(20),1400)}
 assert.equal(b[9].readUInt32BE(16),140);assert.equal(b[9].readUInt32BE(20),140);assert(outputs[9].name.includes('x3-y7-2x2'));
 const c=createCanvas(1400,1400),ctx=c.getContext('2d');ctx.drawImage(await loadImage(b[3]),0,0);
 assert.equal(ctx.getImageData(50,50,1,1).data[3],0,'unmarked part of overlay is transparent');
 const edge=ctx.getImageData(4*70,7.5*70,1,1).data;assert(edge[3]>0,'secret wall segment present in overlay');
 const notes=b[10].toString();assert(notes.includes('PRIVATE MAINTENANCE NOTES'));assert(notes.includes('Secret objective'));assert(notes.includes('M01'));assert(notes.includes('Needs')===false);
 if(process.env.RENDER_DIR){for(const i of [2,3,4,7,8,9])fs.writeFileSync(process.env.RENDER_DIR+'/marker-'+i+'.png',b[i])}
 console.log('PASS: exact identical player pixels for hidden markers, notes-only exclusion, public doors visible, transparent GM overlay, aligned 140px reveal stamp, DM notes include private details.');
})().catch(e=>{console.error(e);process.exitCode=1});
