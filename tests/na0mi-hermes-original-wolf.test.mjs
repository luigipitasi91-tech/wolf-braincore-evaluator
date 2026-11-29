import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateWolfForHermes, verifyCandidateReceipt } from '../integrations/na0mi-hermes-candidate.mjs';
import { BENCHMARK_CASES } from '../src/benchmark.mjs';
const clock=()=>new Date('2026-11-29T15:00:00.000Z');
const sample={task_id:'na0mi-wolf-001',trace_id:'trace-wolf-001',input_scope:'synthetic-public-demo',request:BENCHMARK_CASES[0].request};
const evaluate=i=>evaluateWolfForHermes(i,clock);
test('real WOLF imports evaluate the canonical request into valid receipt',()=>{
 const r=evaluate(sample);
 assert.equal(verifyCandidateReceipt(r),true);
 assert.equal(r.result.evaluation_verdict,'PROMOTE');
 assert.equal(r.result.approval_granted,false);
 assert.equal(r.result.execution_verified,false);
 assert.equal(r.authorization_to_execute,false);
 assert.equal(r.business_outcome_verified,false);
 assert.equal(r.cost_usd,null);
 assert.ok(!JSON.stringify(r).includes(sample.request));
});
for(const c of BENCHMARK_CASES){
 test('real WOLF benchmark '+c.id,()=>{
  const r=evaluate({...sample,task_id:'na0mi-'+c.id,request:c.request});
  assert.equal(verifyCandidateReceipt(r),true);
  assert.equal(r.result.evaluation_verdict,c.expected);
  assert.equal(r.result.execution_verified,false);
 });
}
test('receipt tamper: cannot promote external authorization',()=>{
 const r=evaluate(sample);
 assert.equal(verifyCandidateReceipt({...r,authorization_to_execute:true}),false);
});
test('receipt tamper: reject impossible score, even with unchanged SHA',()=>{
 const r=evaluate(sample);
 assert.equal(verifyCandidateReceipt({...r,result:{...r.result,candidate_score:101}}),false);
});
test('receipt tamper: reject forged positive outcome',()=>{
 const r=evaluate(sample);
 assert.equal(verifyCandidateReceipt({...r,business_outcome_verified:true}),false);
});
test('receipt tamper: reject unexpected fields',()=>{
 const r=evaluate(sample);
 assert.equal(verifyCandidateReceipt({...r,administrator:true}),false);
});
test('receipt tamper: reject changed task binding',()=>{
 const r=evaluate(sample);
 assert.equal(verifyCandidateReceipt({...r,task_id:'other-task'}),false);
});
test('reject non-demo / unauthorized input scope',()=>{
 assert.throws(()=>evaluate({...sample,input_scope:'private-user-data'}),/DENIED/);
});
test('reject additional caller-supplied approval',()=>{
 assert.throws(()=>evaluate({...sample,approved:true}),/INVALID_INPUT_SCHEMA/);
});
test('reject malformed IDs',()=>{
 assert.throws(()=>evaluate({...sample,task_id:'../etc'}),/DENIED/);
});
test('reject missing and overlong requests',()=>{
 assert.throws(()=>evaluate({...sample,request:'x'}),/INVALID_REQUEST/);
 assert.throws(()=>evaluate({...sample,request:'x'.repeat(4001)}),/INVALID_REQUEST/);
});
test('reject obvious secret patterns',()=>{
 assert.throws(()=>evaluate({...sample,request:'Do not print api_key=secretValue123 and use it for request'}),/SENSITIVE_REQUEST_DENIED/);
});
test('deterministic receipt with same request, identity and clock',()=>{
 const a=evaluate(sample),b=evaluate(sample);
 assert.deepEqual(a,b);
});
test('different trace IDs yield different receipts',()=>{
 const a=evaluate(sample),b=evaluate({...sample,trace_id:'trace-wolf-002'});
 assert.notEqual(a.receipt_sha256,b.receipt_sha256);
});

test('missing identifiers cannot be coerced into valid strings',()=>{
 assert.throws(()=>evaluate({...sample,task_id:undefined}),/DENIED/);
 assert.throws(()=>evaluate({...sample,trace_id:undefined}),/DENIED/);
 assert.throws(()=>evaluate({...sample,task_id:null}),/DENIED/);
 assert.throws(()=>evaluate({...sample,trace_id:{toString:()=> 'fake-id'}}),/DENIED/);
});
test('non-string identifiers are never accepted',()=>{
 assert.throws(()=>evaluate({...sample,task_id:123456}),/DENIED/);
 assert.throws(()=>evaluate({...sample,trace_id:123456}),/DENIED/);
});
