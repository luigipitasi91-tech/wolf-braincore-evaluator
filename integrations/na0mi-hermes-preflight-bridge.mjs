/**
 * Experimental compatibility bridge to the offline NA0MI receipt_gate_v2.py contract.
 * Not production HERMES, not evidence of a multi-engine task, not authorization.
 * The returned PASS means ONLY that a deterministic WOLF evaluation ran.
 */
import { verifyCandidateReceipt } from './na0mi-hermes-candidate.mjs';

export const PREFLIGHT_SCHEMA='na0mi.engine-receipt/1.0';
const FIELDS=['schema','task_id','engine_id','input_scope','result','evidence','status','timestamp','latency_ms','cost_usd','errors'];
export function toHermesWolfEvaluationReceipt(candidate, options={}) {
 if(!verifyCandidateReceipt(candidate))throw Error('CANDIDATE_RECEIPT_INVALID');
 if(!options || Object.keys(options).sort().join(',')!=='latency_ms,measured_no_paid_provider_calls')throw Error('MEASUREMENT_REQUIRED');
 if(options.measured_no_paid_provider_calls!==true)throw Error('COST_NOT_VERIFIED');
 const latency=options.latency_ms;
 if(!Number.isInteger(latency)||latency<0||latency>120000)throw Error('LATENCY_NOT_VERIFIED');
 const receipt={
   schema:PREFLIGHT_SCHEMA,
   task_id:candidate.task_id,
   engine_id:'wolf_braincore',
   input_scope:'synthetic-public-demo',
   result:{
     kind:'deterministic_plan_evaluation',
     evaluation_verdict:candidate.result.evaluation_verdict,
     baseline_score:candidate.result.baseline_score,
     candidate_score:candidate.result.candidate_score,
     delta:candidate.result.delta,
     source_receipt_sha256:candidate.receipt_sha256,
     plan_quality_only:true,
     external_action_authorized:false,
     end_to_end_task_completed:false
   },
   evidence:['synthetic-source:wolf-original-evaluator-ci'],
   status:'PASS',
   timestamp:candidate.timestamp.replace(/\.\d{3}Z$/,'Z'),
   latency_ms:latency,
   cost_usd:0,
   errors:[]
 };
 if(Object.keys(receipt).sort().join(',')!==[...FIELDS].sort().join(','))throw Error('INTERNAL_SCHEMA_ERROR');
 return receipt;
}
