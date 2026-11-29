/**
 * Contract-only, fail-closed adapter between a WOLF plan evaluator and HERMES.
 * This module is pure except for the injected clock/evaluator and has no I/O.
 * A successful evaluation (receipt.status=PASS) is NOT task execution, approval,
 * deployment, revenue, or local NA0MI runtime verification.
 */
const RECEIPT_SCHEMA = 'na0mi.engine-receipt/1.0';
const ENGINE_ID = 'wolf_braincore';
const ALLOWED_INPUT_FIELDS = new Set(['task_id', 'input_scope', 'request']);
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,99}$/;
const SECRETS = /(?:sk-[a-z0-9_-]{10,}|bearer\s+[a-z0-9._~+/-]{8,}|(?:password|client_secret|api[_-]?key)\s*[=:]\s*[^\s;,]+|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/i;

function safeTaskId(value) {
  return typeof value === 'string' && ID_RE.test(value) ? value : 'invalid-task';
}

function receipt({taskId, inputScope, status, result, evidence, errors, startMs, now}) {
  const timestamp = now();
  const latency = Math.max(0, Math.round(now().getTime() - startMs));
  return {
    schema: RECEIPT_SCHEMA,
    task_id: taskId,
    engine_id: ENGINE_ID,
    input_scope: inputScope,
    result,
    evidence,
    status,
    timestamp: timestamp.toISOString(),
    latency_ms: latency,
    cost_usd: 0,
    errors
  };
}

export function createWolfHermesAdapter({buildPlans, comparePlans, now = () => new Date()}) {
  if (typeof buildPlans !== 'function' || typeof comparePlans !== 'function' || typeof now !== 'function') {
    throw new TypeError('ADAPTER_DEPENDENCY_INVALID');
  }
  return function evaluateWolfTask(input) {
    const start = now().getTime();
    const taskId = safeTaskId(input?.task_id);
    const scope = 'synthetic-public-demo';
    const failure = code => receipt({
      taskId, inputScope: scope, status: 'FAIL', result: { evaluation_completed: false, execution_verified: false },
      evidence: [], errors: [code], startMs: start, now
    });
    if (!input || typeof input !== 'object' || Array.isArray(input) ||
        Object.keys(input).some(key => !ALLOWED_INPUT_FIELDS.has(key))) return failure('INVALID_INPUT_SCHEMA');
    if (taskId === 'invalid-task') return failure('INVALID_TASK_ID');
    if (input.input_scope !== scope) return failure('SCOPE_NOT_ALLOWED');
    if (typeof input.request !== 'string' || input.request.trim().length < 10 || input.request.length > 4000)
      return failure('INVALID_REQUEST');
    if (SECRETS.test(input.request)) return failure('SENSITIVE_INPUT_REJECTED');
    try {
      const plans = buildPlans(input.request);
      const evaluation = comparePlans(plans.baseline, plans.candidate, input.request);
      if (!evaluation || !['PROMOTE', 'HOLD', 'REJECT'].includes(evaluation.finality) ||
          !Number.isFinite(evaluation.baseline?.total) || !Number.isFinite(evaluation.candidate?.total) ||
          !Number.isFinite(evaluation.delta)) return failure('INVALID_WOLF_RESULT');
      return receipt({
        taskId, inputScope: scope, status: 'PASS', startMs: start, now,
        result: {
          evaluation_completed: true,
          evaluation_verdict: evaluation.finality,
          baseline_score: evaluation.baseline.total,
          candidate_score: evaluation.candidate.total,
          delta: evaluation.delta,
          execution_verified: false,
          approval_granted: false,
          evidence_scope: 'DETERMINISTIC_LOCAL_EVALUATION_ONLY'
        },
        evidence: ['synthetic-source:wolf-braincore-deterministic-comparison'],
        errors: []
      });
    } catch {
      // No untrusted error details are emitted, since they might contain inputs/secrets.
      return failure('WOLF_EVALUATION_ERROR');
    }
  };
}
