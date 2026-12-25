// Pure-GS Linux frontend mode flags, header sizing, selectors, affine math & exit code core
// Extracted from gs-code/src/native-machine-linux-frontend.mjs (15,211 B, 246 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Modes: 0=expression, 1=module, 2=compiler, 3=compiler-region,
//        4=compiler-observe, 5=compiler-unified, 6=compiler-command
//
// Ops:
//   0: mlf_mode_flags(mode)
//   1: mlf_isolate_allowed(mode, isolate)
//   2: mlf_header_bytes(mode)
//   3: mlf_obs_selector_default(mode)
//   4: mlf_obs_admitted(obs, maximum, unified)
//   5: mlf_encoding_is_inventory(enc)
//   6: mlf_body_count(body_start, body_end, token_count)
//   7: mlf_code_node_limit(node_count)
//   8: mlf_exit_code(kind)
//   9: mlf_stage_valid(stage_op)
//  10: mlf_affine(x, a, b)
//  11: mlf_node_count_check(mode, raw_count, token_count)

fn mlf_mode_flags(mode: int) -> int =
  (mode == 0) ? 0 :
  ((mode == 1) ? 32 :
  ((mode == 2) ? 48 :
  ((mode == 3) ? 56 :
  ((mode == 4) ? 52 :
  ((mode == 5) ? 54 :
  ((mode == 6) ? 55 : -1))))));

fn mlf_isolate_allowed(mode: int, isolate: int) -> int =
  (mode == 6 && isolate == 1) ? 0 : 1;

fn mlf_header_bytes(mode: int) -> int =
  (mode == 5 || mode == 6) ? 32 :
  ((mode == 4) ? 24 :
  ((mode == 2 || mode == 3) ? 16 : 8));

fn mlf_obs_selector_default(mode: int) -> int =
  (mode == 3) ? 4294967294 : 4294967295;

fn mlf_obs_admitted(obs: int, maximum: int, unified: int) -> int =
  (obs <= maximum) ? 1 :
  ((unified == 1 && obs >= 4294967293 && obs <= 4294967295) ? 1 : 0);

fn mlf_encoding_is_inventory(enc: int) -> int =
  (enc == 5) ? 1 : 0;

fn mlf_body_count(body_start: int, body_end: int, token_count: int) -> int =
  (body_start < token_count && body_end < token_count && body_end > body_start) ? (body_end - body_start) : -1;

fn mlf_code_node_limit(node_count: int) -> int =
  (node_count > 0 && node_count <= 65536) ? 1 : 0;

fn mlf_exit_code(kind: int) -> int =
  (kind == 0) ? 0 :
  ((kind == 1) ? 2 :
  ((kind == 2) ? 3 :
  ((kind == 3) ? 4 : -1)));

fn mlf_stage_valid(stage_op: int) -> int =
  (stage_op >= 0 && stage_op <= 10) ? 1 : 0;

fn mlf_affine(x: int, a: int, b: int) -> int =
  a * x + b;

fn mlf_node_count_check(mode: int, raw_count: int, token_count: int) -> int =
  (mode == 0) ? ((raw_count > 0 && raw_count <= 2 * token_count) ? 1 : 0) :
  ((raw_count <= 2 * token_count) ? 1 : 0);

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? mlf_mode_flags(s1) :
  ((op == 1) ? mlf_isolate_allowed(s1, s2) :
  ((op == 2) ? mlf_header_bytes(s1) :
  ((op == 3) ? mlf_obs_selector_default(s1) :
  ((op == 4) ? mlf_obs_admitted(s1, s2, s3) :
  ((op == 5) ? mlf_encoding_is_inventory(s1) :
  ((op == 6) ? mlf_body_count(s1, s2, s3) :
  ((op == 7) ? mlf_code_node_limit(s1) :
  ((op == 8) ? mlf_exit_code(s1) :
  ((op == 9) ? mlf_stage_valid(s1) :
  ((op == 10) ? mlf_affine(s1, s2, s3) :
  ((op == 11) ? mlf_node_count_check(s1, s2, s3) : -1)))))))))));
