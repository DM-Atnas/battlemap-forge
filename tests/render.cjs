// Optional real raster test (requires @napi-rs/canvas in local development).
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{createCanvas,loadImage}=require('@napi-rs/canvas'),G=require('../geometry');
const ids=Array.from(fs.readFileSync('editor.html','utf8').matchAll(/id="([^"]+)"/g),m=>m[1]);
const no=()=>{},outputs=[],nodes=Object.fromEntries(ids.map(id=>[id,{value:'',checked:false,style:{},addEventListener:no}]));
function canvas(){const el=createCanvas(800,800);el.style={};el.addEventListener=no;el.toBlob=cb=>cb(new Blob([el.toBuffer('image/png')],{type:'image/png'}));return el}
nodes.map=canvas();nodes.layout.value='dungeon';nodes.theme.value='crypt';nodes.count.value='12';nodes.grid.checked=true;nodes.shapeMix.value='classic';
const window={ForgeGeometry:G,ForgeMarkers:require('../markers')};const env={window,document:{getElementById:id=>nodes[id],addEventListener:no,createElement(tag){if(tag==='canvas')return canvas();return {click(){outputs.push({url:this.href,name:this.download})}}}},URL:{createObjectURL:b=>b,revokeObjectURL:no},Blob,setTimeout:no,alert:m=>{throw Error(m)},confirm:()=>true,prompt:()=> 'yes'};
vm.runInNewContext(fs.readFileSync('editor.js','utf8'),env);const e=window.forgeEditor;
const room=(id,x,y,w,h,shape,group=null)=>({id,x,y,w,h,shape,rotation:0,group,name:'Room '+id,purpose:'Ordinary',notes:'',trap:null,lockLayout:false,lockAll:false});
const fixture={...e.capture(),mapWidth:60,mapHeight:45,theme:'crypt',corridorMode:'auto',rooms:[room(1,6,8,23,23,'ring',1),room(2,6,8,23,23,'cross',1),room(3,38,6,12,12,'circle'),room(4,38,28,14,10,'l'),room(5,5,35,8,6,'octagon')],stairsDown:3,stairsUp:5,grid:false};
fixture.rooms[3].trap={name:'Test',description:'',trigger:'',effect:'',clue:'',disarm:''};e.restore(fixture);
nodes.playerExport.onclick();nodes.dmExport.onclick();
(async()=>{assert.equal(outputs.length,2);for(const b of outputs){const bytes=Buffer.from(await b.url.arrayBuffer());assert.equal(bytes.readUInt32BE(16),4200);assert.equal(bytes.readUInt32BE(20),3150);const img=await loadImage(bytes);assert.equal(img.width,4200);assert.equal(img.height,3150);if(process.env.RENDER_DIR){const c=createCanvas(1200,900);c.getContext('2d').drawImage(img,0,0,1200,900);fs.writeFileSync(process.env.RENDER_DIR+'/'+b.name,c.toBuffer('image/png'))}}
 const player=await loadImage(Buffer.from(await outputs[0].url.arrayBuffer())),dm=await loadImage(Buffer.from(await outputs[1].url.arrayBuffer()));const c=createCanvas(4200,3150),ctx=c.getContext('2d');ctx.drawImage(player,0,0);const pixel=(x,y)=>[...ctx.getImageData(x*70+35,y*70+35,1,1).data];const center=pixel(17,19),hole=pixel(12,14);assert(center[0]>hole[0]+30,'Cross is floor but ring hole is background');const trap=G.anchor(fixture.rooms[3]);const playerColor=pixel(...trap);ctx.drawImage(dm,0,0);assert.notDeepEqual(pixel(...trap),playerColor,'DM image has private annotation absent from player render');
 console.log('PASS: real Canvas rendering and PNG raster exports, correct 4200 × 3150 alignment, retained ring hole, distinct DM overlay annotations.');
})().catch(e=>{console.error(e);process.exitCode=1});
