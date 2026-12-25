import std/service_descriptor
import std/bindgen_http_json
// std/bindgen_emit_http.gs — Deterministic HTTP/JSON Client Stub Descriptor Emitter (Pure-GS)
// Emits canonical route/method/budget/status-map descriptor words for a GSE4 service op.

fn bemit_http_magic() -> int = 1213486160; // "HTTP"

// Emit 6-word HTTP binding descriptor for one operation into `out`:
// [0]=magic, [1]=service_id, [2]=op_id, [3]=method(1=POST,2=GET), [4]=body_budget, [5]=timeout_ms
fn bemit_http_op(out: ints, service_id: int, op_id: int, method_code: int,
                 op_req: int, auth_len: int, timeout_ms: int) -> ints =
  service_id <= 0 || op_id <= 0 ? ints_set(out, 0, -1) :
  (bhttp_method_ok(method_code) == 0 ? ints_set(out, 0, -2) :
  let budget = bhttp_json_budget_bytes(op_req, auth_len) in
  budget < 0 || budget > bhttp_max_body_bytes() ? ints_set(out, 0, -3) :
  (timeout_ms < 1 || timeout_ms > sdesc_max_timeout_ms() ? ints_set(out, 0, -4) :
  let r0 = ints_set(out, 0, bemit_http_magic()) in
  let r1 = ints_set(r0, 1, service_id) in
  let r2 = ints_set(r1, 2, op_id) in
  let r3 = ints_set(r2, 3, method_code) in
  let r4 = ints_set(r3, 4, budget) in
  ints_set(r4, 5, timeout_ms)));

// Emit full 8-entry HTTP status mapping table for GSE4 codes 0..7
fn bemit_http_status_table(out: ints) -> ints =
  let r0 = ints_set(out, 0, bhttp_status_code(0)) in
  let r1 = ints_set(r0, 1, bhttp_status_code(1)) in
  let r2 = ints_set(r1, 2, bhttp_status_code(2)) in
  let r3 = ints_set(r2, 3, bhttp_status_code(3)) in
  let r4 = ints_set(r3, 4, bhttp_status_code(4)) in
  let r5 = ints_set(r4, 5, bhttp_status_code(5)) in
  let r6 = ints_set(r5, 6, bhttp_status_code(6)) in
  ints_set(r6, 7, bhttp_status_code(7));
