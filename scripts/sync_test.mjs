import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../session.js', import.meta.url), 'utf8');
const url = 'https://example.invalid';
const user = {id:'owner',email:'owner@example.invalid'};
const cacheKey = 'sf4.cloud.'+url+'.'+user.id;
const record = (value, version=1, pending=false) => ({data:{value}, version, pending});

function deferred(){
  let resolve;
  const promise=new Promise(done=>{resolve=done});
  return {promise,resolve};
}

async function setup({initial, server=record('initial'), online=true, save}={}) {
  const values = new Map(initial ? [[cacheKey,JSON.stringify(initial)]] : []);
  const localStorage = { getItem:k=>values.get(k)??null, setItem:(k,v)=>values.set(k,v) };
  const dom = { addEventListener(){}, querySelectorAll:()=>[], querySelector:()=>dom, body:{} };
  const timers = new Map();
  const cloud = {resume:async()=>user, load:async()=>server, save};
  let active;
  const context = {
    window:{cloud,localStorage,CLOUD_CONFIG:{url},launchWorkspace:s=>active=s},
    document:dom, navigator:{onLine:online}, URL, TextEncoder, crypto:webcrypto,
    addEventListener(){}, structuredClone, clearTimeout:k=>timers.delete(k),
    setTimeout(fn,delay){timers.set(fn,delay);return fn}
  };
  await runInNewContext(source+'\nSF.start()',context);
  assert.ok(active);
  return {active, cloud, timers, localStorage, navigator:context.navigator,
    read:()=>JSON.parse(values.get(cacheKey))};
}

test('reconnect preserves pending writes until server acknowledgement',async()=>{
  const {active,navigator,read}=await setup({online:false, save:async(data,v)=>{
    assert.equal(data.value,'offline');
    return v+1;
  }});
  active.store.setItem('value','offline');
  await active.sync();
  assert.deepEqual(read(),record('offline',1,true));
  navigator.onLine=true;
  await active.requireSynced();
  assert.deepEqual(read(),record('offline',2));
});

test('same data after lost response reconciles without overwriting server',async()=>{
  const {active,cloud,read}=await setup({save:async()=>{throw Object.assign(Error(),{code:'CONFLICT'})}});
  active.store.setItem('value','written');
  cloud.load=async()=>record('written',2);
  await active.sync();
  assert.equal(active.conflict(),false);
  assert.deepEqual(read(),record('written',2));
});

test('a different server edit blocks billing and preserves local edits',async()=>{
  const initial=record('local',1,true);
  const {active,read}=await setup({initial,server:record('other',2)});
  assert.equal(active.conflict(),true);
  await assert.rejects(active.requireSynced(),/conflict/);
  assert.deepEqual(read(),initial);
});

test('late response cannot overwrite a newer tab',async()=>{
  const request=deferred();
  const {active,localStorage,read}=await setup({save:()=>request.promise});
  active.store.setItem('value','sending');
  const pending=active.sync();
  const latest=record('newer',2,true);
  localStorage.setItem(cacheKey,JSON.stringify(latest));
  request.resolve(2);
  await pending;
  assert.deepEqual(read(),latest);
  assert.match(active.status(),/Another tab/);
});

test('new edits during upload retain the next version and quick retry',async()=>{
  const request=deferred();
  const {active,timers,read}=await setup({save:()=>request.promise});
  active.store.setItem('value','sending');
  const pending=active.sync();
  active.store.setItem('value','latest');
  request.resolve(2);
  await pending;
  assert.deepEqual(read(),record('latest',2,true));
  assert.deepEqual([...timers.values()],[850]);
});

test('full cache warns and still attempts remote save',async()=>{
  let saved;
  const {active,timers,localStorage}=await setup({save:async data=>{saved=data.value;return 2}});
  localStorage.setItem=()=>{throw Error('quota')};
  assert.throws(()=>active.store.setItem('value','latest'),/quota/);
  await [...timers.keys()][0]();
  assert.equal(saved,'latest');
  assert.equal(active.failed(),true);
});
