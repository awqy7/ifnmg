import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bootAction,connect,matches} from "../src/lib/push.ts";

for (const [permission,missing,present] of [
  ["default","invite","invite"],["denied","blocked","blocked"],["granted","subscribe","sync"]
]) {
  assert.equal(bootAction(permission,false,null),missing);
  assert.equal(bootAction(permission,true,null),present);
}
assert.equal(bootAction("default",false,"off"),"off");
assert.equal(bootAction("granted",false,"off"),"off");
const key = new Uint8Array([4,5]);
const sub = {options:{applicationServerKey:key.buffer},toJSON:()=>({endpoint:"mock"})};
assert(matches(sub,key));
assert(!matches(sub,new Uint8Array([4,6])));
const events=[];
const manager={async subscribe(options){
  assert.deepEqual(options,{userVisibleOnly:true,applicationServerKey:key});
  events.push("subscribe");
  return sub;
}};
const post = async data=>events.push(data.endpoint);
const pending=connect(manager,key,null,post);
assert.deepEqual(events,["subscribe"]);
assert.equal(await pending,sub);
await connect(manager,key,sub,post);
assert.deepEqual(events,["subscribe","mock","mock"]);
const manifest=JSON.parse(readFileSync("public/manifest.json"));
for(const [size,purpose] of [[192,"any"],[512,"any"],[512,"maskable"],[180,"apple"]]){
  const icon=purpose==="apple"?{src:"/apple-touch-icon.png"}:manifest.icons.find(i=>i.purpose===purpose && i.sizes===size+"x"+size && i.type==="image/png");
  const png=readFileSync("public"+icon.src);
  assert.equal(png.toString("ascii",1,4),"PNG");
  assert.equal(png.readUInt32BE(16),size);
  assert.equal(png.readUInt32BE(20),size);
}
console.log("OK push, sincronização e ícones");
let rolledBack = false;
sub.unsubscribe = async ()=>{ rolledBack=true; return true; };
await assert.rejects(connect(manager,key,null,async ()=>{ throw Error("offline"); }),/offline/);
assert(rolledBack);
