const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs=require('node:fs');
const OWNER='11111111-1111-1111-1111-111111111111';
const CAMPAIGN='22222222-2222-2222-2222-222222222222';
const FLOOR='33333333-3333-3333-3333-333333333333';
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1600,height:1050},acceptDownloads:true}); const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let campaigns=[],floors=[],library=[];
 await page.route('https://*.supabase.co/**',async route=>{
   let req=route.request(),url=new URL(req.url()),path=url.pathname,body=req.postDataJSON?.()||{},result=[];
   if(path.includes('/auth/v1/token'))result={access_token:'mock-token',refresh_token:'mock-refresh',expires_in:3600,user:{id:OWNER}};
   else if(path.endsWith('forge_members'))result=[{user_id:OWNER,enabled:true}];
   else if(path.endsWith('forge_campaigns')){if(req.method()==='POST'){campaigns.push({id:CAMPAIGN,...body});result=[campaigns.at(-1)]}else result=campaigns}
   else if(path.endsWith('forge_library')){if(req.method()==='POST'){library.push({id:'marker-test-id',...body});result=[library.at(-1)]}else result=library}
   else if(path.endsWith('forge_floors')){if(req.method()==='POST'){floors.push({id:FLOOR,revision:0,project:{},readiness:{},...body});result=[floors.at(-1)]}else if(req.method()==='PATCH'){const f=floors.find(f=>f.id===url.searchParams.get('id').slice(3)&&f.revision===Number(url.searchParams.get('revision').slice(3)));if(f){Object.assign(f,body);result=[f]}}else result=floors}
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result)});
 });
 await page.goto('http://127.0.0.1:8766/');
 await page.locator('#email').fill('example@example.test');await page.locator('#password').fill('mock-password');await page.locator('#signin').click();
 await page.locator('#new-campaign').click();await page.locator('#campaign-name').fill('Test campaign');await page.locator('#campaign-form button[type=submit]').click();await page.locator('#campaigns').waitFor();
 await page.waitForFunction(()=>document.querySelector('#campaigns').value!=='');
 await page.locator('#new-floor').click();await page.locator('#floor-name').fill('Test dungeon');await page.locator('#floor-form button[type=submit]').click();
 const fr=page.frameLocator('#editor-frame');await fr.locator('#map').waitFor({timeout:10000});await page.waitForFunction(()=>document.querySelector('#editor-frame').contentWindow.forgeEditor);
 let initial=await page.evaluate(()=>document.querySelector('#editor-frame').contentWindow.forgeEditor.capture());
 assert(initial.rooms.length>=3);
 await fr.locator('#addTrap').click();assert(await fr.locator('#trapName').inputValue());
 await fr.locator('#roomName').fill('Edited room');
 await page.locator('#readiness-panel summary').click();await page.locator('#readiness input').first().check();
 await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved to cloud',{},{timeout:10000});
 assert(floors[0].project.rooms[0].trap);assert.equal(floors[0].project.rooms[0].name,'Edited room');assert.equal(floors[0].readiness[0],true);
 const captured=await page.evaluate(()=>document.querySelector('#editor-frame').contentWindow.forgeEditor.capture());
 let o=captured.rooms[0];const canvas=fr.locator('#map');let rect=await canvas.boundingBox();let p=await fr.locator('#map').evaluate(el=>({width:el.width,height:el.height}));
 const scale=rect.width/p.width;await page.mouse.move(rect.x+(o.x+1)*20*scale,rect.y+(o.y+1)*20*scale);await page.mouse.down();await page.mouse.move(rect.x+(o.x+2)*20*scale,rect.y+(o.y+2)*20*scale);await page.mouse.up();
 let after=await page.evaluate(()=>document.querySelector('#editor-frame').contentWindow.forgeEditor.capture());assert.notEqual(after.rooms[0].x+','+after.rooms[0].y,o.x+','+o.y,'drag should move room');
 await fr.locator('#mapWidth').fill('60');await fr.locator('#mapHeight').fill('50');await fr.locator('#resizeMap').click();
 assert.equal(await fr.locator('#map').evaluate(el=>el.width),1200);
 const [png]=await Promise.all([page.waitForEvent('download'),fr.locator('#playerExport').click()]);assert(png.suggestedFilename().includes('60x50'));const bytes=fs.readFileSync(await png.path());assert.equal(bytes.readUInt32BE(16),4200);assert.equal(bytes.readUInt32BE(20),3500);
 const [notes]=await Promise.all([page.waitForEvent('download'),fr.locator('#notesExport').click()]);assert(fs.readFileSync(await notes.path(),'utf8').includes('TRAP:'));
 await page.locator('#save-now').click();await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved to cloud');
 assert.equal(floors[0].project.mapWidth,60);
 await fr.locator('#markerMode').click();await fr.locator('#markerPreset').selectOption('maintenance');
 // Use the first room's upper-left wall (nearest valid boundary).
 const project=await page.evaluate(()=>document.querySelector('#editor-frame').contentWindow.forgeEditor.capture());
 let room=project.rooms[0];await fr.locator('#placeMarker').click();const box=await fr.locator('#map').boundingBox();const scale2=box.width/(project.mapWidth*20);
 await page.mouse.click(box.x+(room.x+.1)*20*scale2,box.y+(room.y+1.5)*20*scale2);
 await fr.locator('#markerEditor').waitFor();await fr.locator('#markerNotes').fill('Mock private maintenance text');
 page.once('dialog',dialog=>dialog.accept('Mock reusable maintenance entrance'));await fr.locator('#saveMarkerPreset').click();
 await page.waitForFunction(()=>document.querySelector('#editor-frame').contentDocument.getElementById('libraryStatus').textContent.includes('Preset saved'));
 assert.equal(library.length,1);assert.equal(library[0].kind,'marker');
 await page.locator('#save-now').click();await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved to cloud');assert.equal(floors[0].project.markers.length,1);
 await page.locator('#refresh').click();await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Cloud save up to date');assert.equal(await fr.locator('#mapWidth').inputValue(),'60');
 // Public visitor cannot use a non-allowlisted login; the mock simulates the zero-row member response.
 await page.screenshot({path:'/tmp/forge-app-smoke.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('PASS: mock auth, campaign/floor creation, trap, edit, readiness, autosave, drag, non-square PNG dimensions, DM notes and reload. No page errors.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
