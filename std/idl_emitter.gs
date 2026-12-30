import "std/service_core.gs"
import "std/bindgen.gs"
// std/idl_emitter.gs — Deterministic Multi-Target Wire/IDL Emitter Contract (Pure-GS, Zero-Libc)
// Composes `std/service_descriptor` and all 4 binding targets (HTTP/JSON, AF_UNIX, C-FFI, Wasm)
// to emit canonical deterministic descriptor records with zero heap allocation.

/// [idl emitter] idl magic. Params: (none). Returns: int (negative/non-zero signals contract error).
fn idl_magic() -> int = 1229212721; // "IDL1"

// Validate target bitmask covers at least one valid binding target (1..15)
/// [idl emitter] idl target mask ok. Params: (mask). Returns: int (negative/non-zero signals contract error).
fn idl_target_mask_ok(mask: int) -> int =
  mask >= 1 && (mask & 15) == mask ? 1 : 0;

// Emit deterministic 8-word IDL summary header into caller-provided `out` region
// Returns updated `ints` handle (`out[0]=-err` on validation failure):
// [0]=magic, [1]=version, [2]=service_id, [3]=ops_count,
// [4]=target_mask, [5]=cap_mask, [6]=wire_budget_bytes, [7]=fingerprint
/// [idl emitter] idl emit header. Params: (out, ctx [0=service_id,1=ops_count,2=cap_mask,3=max_req,4=max_resp,5=timeout_ms,6=err_mask], target_mask). Returns: ints (fail-closed on invalid input).
fn idl_emit_header(out: ints, ctx: ints, target_mask: int) -> ints =
  let rc = sdesc_validate(ctx) in
  rc != 0 ? ints_set(out, 0, -rc) :
  (idl_target_mask_ok(target_mask) == 0 ? ints_set(out, 0, -8) :
  let service_id = ints_get(ctx, 0, 0) in
  let ops_count = ints_get(ctx, 1, 0) in
  let cap_mask = ints_get(ctx, 2, 0) in
  let max_req = ints_get(ctx, 3, 0) in
  let wb = fschema_wire_bytes(max_req, 5) in
  let fp = sdesc_fingerprint(ctx) ^ (target_mask * 53) in
  let r0 = ints_set(out, 0, idl_magic()) in
  let r1 = ints_set(r0, 1, 1) in
  let r2 = ints_set(r1, 2, service_id) in
  let r3 = ints_set(r2, 3, ops_count) in
  let r4 = ints_set(r3, 4, target_mask) in
  let r5 = ints_set(r4, 5, cap_mask) in
  let r6 = ints_set(r5, 6, wb) in
  ints_set(r6, 7, fp));

// Compute maximum wire byte budget across all enabled targets in `target_mask`
/// [idl emitter] idl max budget bytes. Params: (target_mask, max_req). Returns: int (negative/non-zero signals contract error).
fn idl_max_budget_bytes(target_mask: int, max_req: int) -> int =
  let auth_min = 5 in
  let h = (target_mask & 1) != 0 ? bhttp_json_budget_bytes(max_req, auth_min) : 0 in
  let u = (target_mask & 2) != 0 ? busock_frame_bytes(max_req, auth_min) : 0 in
  let c = (target_mask & 4) != 0 ? fschema_wire_bytes(max_req, auth_min) : 0 in
  let w = (target_mask & 8) != 0 ? bwasm_total_bytes() : 0 in
  let m1 = h > u ? h : u in
  let m2 = c > w ? c : w in
  m1 > m2 ? m1 : m2;

/// Restore public zero-arg constant getter removed during Phase 0.4j dedup (for tasks-v2-corpus.gsbundle).
fn idl_target_mask_all() -> int = 15;
