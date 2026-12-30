// Mock the authenticated parent bridge without touching a real Supabase database.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const no=()=>{},handlers={},calls=[],rows=[],nodes=new Proxy({}, {get(o,k){if(!o[k])o[k]={value:'',dataset:{},replaceChildren:no,add:no,addEventListener:(n,fn)=>handlers[k+':'+n]=fn};return o[k]}});
const owner='test-dm',window={addEventListener:no},document={getElementById:id=>nodes[id],querySelectorAll:()=>[]};
const fetch=async (url,options)=>{
 const path=new URL(url).pathname,query=new URL(url).search,body=options.body?JSON.parse(options.body):null;calls.push({path,query,body,headers:options.headers});
 let answer=[];
 if(path.includes('/auth/v1/token'))answer={access_token:'mock-session',refresh_token:'mock-refresh',expires_in:3600,user:{id:owner}};
 else if(path.endsWith('forge_members'))answer=[{user_id:owner}];
 else if(path.endsWith('forge_campaigns'))answer=[];
 else if(path.endsWith('forge_library')){if(options.method==='POST'){rows.push({id:'test-preset',...body});answer=[rows.at(-1)]}else answer=rows}
 return {ok:true,text:async()=>JSON.stringify(answer)}
};
const code=fs.readFileSync('app.js','utf8').replace(/import \{PROJECT_URL,PUBLISHABLE_KEY\} from .*;/,"const PROJECT_URL='https://mock.example', PUBLISHABLE_KEY='public-key';");
vm.runInNewContext(code,{window,document,fetch,Option:function(t,v){this.text=t;this.value=v},setInterval:no,setTimeout:no,URL,Blob,Date,Promise,console});
(async()=>{
 const lib=window.forgeMarkerLibrary;await assert.rejects(lib.list(),/Sign in/);await assert.rejects(lib.create('Test',{}),/Sign in/);
 nodes.email.value='dm@example.test';nodes.password.value='mock';await handlers['login-form:submit']({preventDefault:no});
 const t={type:'maintenance',label:'Maintenance chamber entrance',visibility:'gm',status:'Hidden',notes:'private objective',discovery:'key',destination:'Service area',roomId:12,x:4,y:6,id:99};
 const result=await lib.create('Reusable entrance',t);assert.equal(result.id,'test-preset');assert.equal(result.template.notes,'private objective');assert.equal(result.template.roomId,undefined);assert.equal(result.template.x,undefined);
 assert.equal((await lib.list()).length,1);const writes=calls.filter(c=>c.path.endsWith('forge_library')&&c.body);assert.equal(writes.length,1);assert.equal(writes[0].body.owner_id,owner);assert.equal(writes[0].body.kind,'marker');assert.equal(writes[0].headers.Authorization,'Bearer mock-session');assert(calls.some(c=>c.query.includes('kind=eq.marker')&&c.query.includes('archived=eq.false')));
 console.log('PASS: sign-in required, marker-only library query, owner-private creation with authenticated token, preset snapshot excludes room and map coordinates.');
})().catch(e=>{console.error(e);process.exitCode=1});
