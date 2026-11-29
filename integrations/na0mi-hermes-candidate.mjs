/** NA0MI candidate adapter around EXISTING WOLF modules. No side effects. */
import { createHash } from 'node:crypto';
import { buildPlans } from '../src/braincore.mjs';
import { comparePlans } from '../src/evaluator.mjs';
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,99}$/;
const VERDICTS = new Set(['PROMOTE','HOLD','REJECT']);
const sha = v => createHash('sha256').update(v).digest('hex');
const hash = obj => sha(JSON.stringify(obj));
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const bounds = v => Number.isInteger(v) && v >= 0 && v <= 100;
export function verifyCandidateReceipt(receipt) {
  if (!plain(receipt)) return false;
  const { receipt_sha256, ...d } = receipt;
  const keys=['schema','task_id','trace_id','engine_id','input_scope','status','timestamp','result','evidence','errors','cost_usd','authorization_to_execute','business_outcome_verified','request_sha256'];
  if(Object.keys(d).length!==keys.length || keys.some(k=>!Object.hasOwn(d,k))) return false;
  if(typeof receipt_sha256!=='string'||!/^[a-f0-9]{64}$/.test(receipt_sha256))return false;
  if(d.schema!=='na0mi.wolf-hermes.candidate/2'||d.engine_id!=='wolf_braincore')return false;
  if(![d.task_id,d.trace_id].every(v=>typeof v==='string'&&ID.test(v)))return false;
  if(d.input_scope!=='synthetic-public-demo'||d.status!=='PASS_EVALUATION_ONLY')return false;
  if(typeof d.timestamp!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(d.timestamp)||Number.isNaN(Date.parse(d.timestamp)))return false;
  if(d.authorization_to_execute!==false||d.business_outcome_verified!==false||d.cost_usd!==null)return false;
  if(typeof d.request_sha256!=='string'||!/^[a-f0-9]{64}$/.test(d.request_sha256))return false;
  if(!plain(d.result)||Object.keys(d.result).length!==7)return false;
  const r=d.result;
  if(r.evaluation_completed!==true||r.execution_verified!==false||r.approval_granted!==false||!VERDICTS.has(r.evaluation_verdict))return false;
  if(!bounds(r.baseline_score)||!bounds(r.candidate_score)||!Number.isInteger(r.delta)||r.delta!==r.candidate_score-r.baseline_score)return false;
  if(!Array.isArray(d.evidence)||d.evidence.length!==1||d.evidence[0]!=='wolf-braincore-deterministic-evaluation')return false;
  if(!Array.isArray(d.errors)||d.errors.length!==0)return false;
  return hash(d)===receipt_sha256;
}
export function evaluateWolfForHermes(input, now=()=>new Date()) {
  if(!plain(input)||Object.keys(input).sort().join(',')!=='input_scope,request,task_id,trace_id')throw Error('INVALID_INPUT_SCHEMA');
  const {task_id,trace_id,input_scope,request}=input;
  if(typeof task_id!=='string'||typeof trace_id!=='string'||!ID.test(task_id)||!ID.test(trace_id)||input_scope!=='synthetic-public-demo')throw Error('INPUT_SCOPE_OR_ID_DENIED');
  if(typeof request!=='string'||request.length<10||request.length>4000)throw Error('INVALID_REQUEST');
  // Best-effort secret filter, not full DLP. Only explicitly labeled synthetic public demo requests.
  if(/(?:sk-[a-z0-9_-]{10,}|bearer\s+[a-z0-9._~+/-]{8,}|(?:password|client_secret|api[_-]?key)\s*[=:]\s*[^\s;,]+)/i.test(request))throw Error('SENSITIVE_REQUEST_DENIED');
  const plans=buildPlans(request);
  const comparison=comparePlans(plans.baseline,plans.candidate,request);
  if(!VERDICTS.has(comparison.finality)||!bounds(comparison.baseline?.total)||!bounds(comparison.candidate?.total)||!Number.isInteger(comparison.delta)||comparison.delta!==comparison.candidate.total-comparison.baseline.total)throw Error('INVALID_WOLF_OUTPUT');
  const timestamp=now().toISOString();
  const data={
    schema:'na0mi.wolf-hermes.candidate/2',task_id,trace_id,engine_id:'wolf_braincore',
    input_scope,status:'PASS_EVALUATION_ONLY',timestamp,
    result:{
      evaluation_completed:true,evaluation_verdict:comparison.finality,
      baseline_score:comparison.baseline.total,candidate_score:comparison.candidate.total,
      delta:comparison.delta,execution_verified:false,approval_granted:false
    },
    evidence:['wolf-braincore-deterministic-evaluation'],errors:[],
    cost_usd:null,authorization_to_execute:false,business_outcome_verified:false,
    request_sha256:sha(request)
  };
  const receipt={...data,receipt_sha256:hash(data)};
  if(!verifyCandidateReceipt(receipt))throw Error('RECEIPT_REJECTED');
  return receipt;
}
