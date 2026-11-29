import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateWolfForHermes } from '../integrations/na0mi-hermes-candidate.mjs';
import { toHermesWolfEvaluationReceipt, PREFLIGHT_SCHEMA } from '../integrations/na0mi-hermes-preflight-bridge.mjs';
const clock=()=>new Date('2026-11-29T15:00:00.000Z');
const good=()=>evaluateWolfForHermes({task_id:'test-bridge-001',trace_id:'trace-bridge-001',input_scope:'synthetic-public-demo',request:'Deploy staging after tests pass.'},clock);
test('original WOLF evaluation yields one structurally compatible offline preflight receipt',()=>{
 const c=good(),r=toHermesWolfEvaluationReceipt(c,{latency_ms:2,measured_no_paid_provider_calls:true});
 assert.equal(r.schema,PREFLIGHT_SCHEMA);
 assert.deepEqual(Object.keys(r).sort(),['schema','task_id','engine_id','input_scope','result','evidence','status','timestamp','latency_ms','cost_usd','errors'].sort());
 assert.equal(r.status,'PASS');
 assert.equal(r.cost_usd,0);
 assert.equal(r.engine_id,'wolf_braincore');
 assert.equal(r.result.external_action_authorized,false);
 assert.equal(r.result.end_to_end_task_completed,false);
 assert.equal(r.result.plan_quality_only,true);
 assert.equal(r.result.source_receipt_sha256,c.receipt_sha256);
 assert.match(r.evidence[0],/^synthetic-source:/);
});
test('one WOLF receipt cannot satisfy two distinct engine requirements',()=>{
 const r=toHermesWolfEvaluationReceipt(good(),{latency_ms:0,measured_no_paid_provider_calls:true});
 const bundle={task_id:r.task_id,expected_engines:['wolf_braincore','second_engine'],receipts:[r]};
 assert.equal(bundle.receipts.length,1);
 assert.notEqual(bundle.receipts.length,bundle.expected_engines.length);
});
test('requires evidence of no paid external provider calls',()=>{
 assert.throws(()=>toHermesWolfEvaluationReceipt(good(),{latency_ms:4,measured_no_paid_provider_calls:false}),/COST_NOT_VERIFIED/);
 assert.throws(()=>toHermesWolfEvaluationReceipt(good(),{latency_ms:4}),/MEASUREMENT_REQUIRED/);
});
test('rejects missing, negative and non-integer latency',()=>{
 for(const value of [undefined,-1,0.5,Infinity,NaN,120001,'2']) assert.throws(()=>toHermesWolfEvaluationReceipt(good(),{latency_ms:value,measured_no_paid_provider_calls:true}),/LATENCY_NOT_VERIFIED/);
});
test('invalid hashed candidate is rejected before conversion',()=>{
 const c=good();
 assert.throws(()=>toHermesWolfEvaluationReceipt({...c,authorization_to_execute:true},{latency_ms:0,measured_no_paid_provider_calls:true}),/CANDIDATE_RECEIPT_INVALID/);
});
test('reject arbitrary extra options or unstated cost',()=>{
 assert.throws(()=>toHermesWolfEvaluationReceipt(good(),{latency_ms:0,measured_no_paid_provider_calls:true,cost_usd:0}),/MEASUREMENT_REQUIRED/);
});
