// Pure-GS extraction: src/cli.mjs:15826-15925 (TypeScript migration compile + bridge emission + summary guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn compile_gate(compile_elfs: int, want_res: int, res_ok: int) -> int =
  compile_elfs == 0 ? 0 : (want_res == 1 ? (res_ok == 1 ? 2 : 3) : 1);

fn status_bucket(is_verified: int, is_cand: int, is_proof_fail: int, is_retained: int) -> int =
  is_verified == 1 ? 1 : (is_cand == 1 ? 2 : (is_proof_fail == 1 ? 3 : (is_retained == 1 ? 4 : 0)));

fn emit_bridge_kind(has_outdir: int, emit_bridges: int, has_res: int) -> int =
  has_outdir == 0 ? 0 : (emit_bridges == 0 ? 1 : (has_res == 1 ? 3 : 2));

fn bundle_idx_emit(has_outdir: int, emit_bridges: int, has_verified: int, has_res: int) -> int =
  (has_outdir == 1 && emit_bridges == 1 && has_verified == 1) ? (has_res == 1 ? 2 : 1) : 0;

fn verify_on_cpu(cases_len: int) -> int =
  cases_len > 0 ? 1 : 0;

fn blocker_cap(cur_count: int, limit: int) -> int =
  cur_count >= limit ? limit : (cur_count + 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? compile_gate(a, b, c) :
  op == 1 ? status_bucket(a, b, c, d) :
  op == 2 ? emit_bridge_kind(a, b, c) :
  op == 3 ? bundle_idx_emit(a, b, c, d) :
  op == 4 ? verify_on_cpu(a) :
  op == 5 ? blocker_cap(a, b) :
  99;
