import test from 'node:test';
import assert from 'node:assert/strict';
import {createPolicy, observe, markSpoken, breakSequence} from '../src/announcementPolicy.js';
const p = (label='tree', score=.95) => ({label, score});
function samples(state, label, times) {
  let result;
  for (const time of times) { result=observe(state,p(label),time); state=result.state; }
  return result;
}
test('requires three consecutive confident samples', () => {
  let r=observe(createPolicy(),p(),0); assert.equal(r.ready,false);
  r=observe(r.state,p(),1500); assert.equal(r.ready,false);
  r=observe(r.state,p(),3000); assert.equal(r.ready,true);
});
test('90 percent exactly and invalid scores reset the sequence', () => {
  for (const score of [.9,.89,NaN,Infinity,1.1]) {
    const r=observe(samples(createPolicy(),'tree',[0,1500]).state,p('tree',score),3000);
    assert.equal(r.ready,false); assert.equal(r.state.count,0);
  }
});
test('changing label requires a new sequence', () => {
  const r=observe(samples(createPolicy(),'tree',[0,1500]).state,p('plank'),3000);
  assert.equal(r.ready,false); assert.equal(r.state.count,1);
});
test('tracking loss and long gaps reset consecutive samples', () => {
  const state=samples(createPolicy(),'tree',[0,1500]).state;
  assert.equal(observe(breakSequence(state),p(),3000).state.count,1);
  assert.equal(observe(state,p(),7000).state.count,1);
  assert.equal(observe(state,null,3000).state.count,0);
});
test('same pose stays silent even after cooldown and tracking loss', () => {
  const state=markSpoken(createPolicy(),'tree',0);
  assert.equal(samples(breakSequence(state),'tree',[31000,32500,34000]).ready,false);
});
test('different pose waits at least 2.5 seconds', () => {
  const state=markSpoken(createPolicy(),'tree',0);
  const r=samples(state,'plank',[0,1000,2000]);
  assert.equal(r.ready,false);
  assert.equal(observe(r.state,p('plank'),2500).ready,true);
});
test('a new session allows the same pose again', () => {
  assert.equal(samples(createPolicy(),'tree',[0,1500,3000]).ready,true);
});
