import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MODES, composerState } from '../public/ui-state.js';

const base={config:{ready:true,legalReviewPending:false,privacyVersion:'2027-01-01',sharedAvailable:true,personalAvailable:true},privacyAcknowledged:true,privacyVersion:'2027-01-01',funding:'shared',personalKey:''};
test('four modes offer distinct descriptions, titles, prompts and four relevant example cards',()=>{
  assert.deepEqual(Object.keys(MODES),['general','learn','debug','review']);
  for(const field of ['title','intro','placeholder','description'])assert.equal(new Set(Object.values(MODES).map(m=>m[field])).size,4);
  for(const [name,m] of Object.entries(MODES)){assert.equal(m.suggestions.length,4);for(const s of m.suggestions){assert.equal(s.length,5);assert.ok(MODES[s[4]]);if(name!=='general')assert.equal(s[4],name);}}
});
test('QA is visibly blocked regardless of funding, even if a personal key is present',()=>{
  for(const funding of ['shared','personal']){
    const s=composerState({...base,funding,personalKey:'fake',config:{...base.config,legalReviewPending:true}});
    assert.equal(s.ready,false);assert.match(s.text,/Nenhuma pergunta será enviada/);assert.match(s.placeholder,/indisponível/);
  }
});
test('composer blocks loading, network failure, outdated notice and missing acknowledgement',()=>{
  for(const change of [{config:null},{failed:true},{privacyAcknowledged:false},{config:{...base.config,privacyVersion:'old'}},{config:{...base.config,ready:false}}])assert.equal(composerState({...base,...change}).ready,false);
});
test('personal and shared funding remain isolated',()=>{
  assert.equal(composerState(base).ready,true);
  assert.equal(composerState({...base,config:{...base.config,sharedAvailable:false}}).ready,false);
  assert.equal(composerState({...base,funding:'personal'}).ready,false);
  assert.equal(composerState({...base,funding:'personal',personalKey:'fake',config:{...base.config,sharedAvailable:false}}).ready,true);
  assert.equal(composerState({...base,funding:'personal',personalKey:'fake',config:{...base.config,personalAvailable:false}}).ready,false);
});
test('mobile navigation uses compact labels, a dedicated drawer and disabled initial composer',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
  assert.match(html,/id="open-drawer"[^>]*aria-expanded="false"[^>]*aria-controls="sidebar"/);
  assert.match(html,/id="close-drawer"[^>]*aria-label="Fechar configurações"/);
  assert.match(html,/id="message"[^>]*disabled/);assert.match(html,/id="send"[^>]*disabled/);
  assert.ok(html.indexOf('id="access-banner"')<html.indexOf('id="composer"'));
  for(const mode of Object.keys(MODES))assert.equal([...html.matchAll(new RegExp('data-mode="'+mode+'"','g'))].length,2);
  assert.equal([...html.matchAll(/data-suggestion disabled/g)].length,4);
});
test('mobile styles use four equal mode cells, a scrollable thread and a separate settings drawer',()=>{
  const css=readFileSync(new URL('../public/style.css',import.meta.url),'utf8');
  assert.match(css,/\.mobile-modes\s*\{[^}]*grid-template-columns:\s*repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(css,/\.thread\s*\{[^}]*overflow-y:\s*auto/);
  assert.match(css,/\.sidebar\[data-open=true\]\s*\{\s*display:\s*flex/);
  assert.match(css,/color-scheme:\s*dark/); assert.match(css,/color-scheme:\s*light/);
});
