# NA0MI V12 — verifiche di compatibilità WOLF → HERMES (preflight)

Scope: experimental **draft PR** only; no deployment, merge, Keycloak, Xi0, Mission Router, live HERMES, or NA0MI Windows integration.

## Sources inspected
- Original WOLF `src/braincore.mjs` exports `buildPlans`.
- Original WOLF `src/evaluator.mjs` exports `comparePlans`.
- Local NA0MI offline proposal `receipt_gate_v2.py` from `NA0MI_2026-11-29_HISTORY_HERMES_Preflight.zip`: `na0mi.engine-receipt/1.0` with 11 fields; the **bundle** requires two distinct explicitly permitted engines, not duplicate WOLF results.
- No claim that the offline gate is identical to production HERMES code.

## Compatibility boundary
1. `na0mi-hermes-candidate.mjs` imports real WOLF code; its hashed receipt proves serialization consistency, **not cryptographic sender identity**.
2. `na0mi-hermes-preflight-bridge.mjs` converts a *valid candidate* into ONE preflight-shaped receipt for `wolf_braincore` (status `PASS` means only evaluation executed).
3. `PROMOTE` is a plan-quality verdict. The receipt explicitly sets `external_action_authorized: false` and `end_to_end_task_completed: false`.
4. `cost_usd: 0` is conditional on a caller-asserted `measured_no_paid_provider_calls: true`, **not independently verified inside the bridge**. Production code must derive this from an authenticated execution meter or reject the claim.
5. `latency_ms` must come from a measured execution. The bridge validates bounds, **not measurement provenance**.
6. Evidence is labeled `synthetic-source:wolf-original-evaluator-ci`, **not** independent real-world proof.
7. An entire HERMES bundle **must fail** if only WOLF responds or the second engine is a synthetic duplicate.
8. A direct local call to the original offline Python `verify_bundle` using a WOLF-shaped **single** receipt produced `FAIL: INCOMPLETE_RECEIPTS`. This test validated the fail-closed requirement; it did not execute a live original-WOLF-to-Python payload exchange.

## GitHub Actions evidence
- PR #28, `audit/na0mi-hermes-wolf-real-module-gate-20261129`
- Run 46275442046 at commit `2d97b41ab1fbf8c1ae4b46cac17016b67927f701`: **104/104 tests passed**, including original WOLF imports, candidate integrity, and preflight conversion unit tests.

## Not solved
Actual production HERMES contract, proof-backed timing and zero-paid-call measurements, authenticated issuer identity, two independent production engines, Keycloak/Xi0 and end-to-end KRONOS readback.

## Next action on Windows
Audit the current HERMES contract BEFORE copying this adapter. Align schema, authenticate the issuer, measure cost/latency in the trusted runtime, then pass a real two-engine task through Mission Router → HERMES → KRONOS and read it back. Do not mark whole NA0MI green based on a WOLF-only test.
