// cli_proof_resident_guards_pure.gs — pure-GS guards from src/cli.mjs:14726-14830 (W105)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn proof_gate_ok(any_bad: int, has_ensures: int, wrapper_proven: int, wrapper_ok_status: int) -> int =
  (any_bad == 0 && ((has_ensures == 1 && wrapper_proven == 1) || (has_ensures == 0 && wrapper_ok_status == 1))) ? 1 : 0;

fn resident_config_ok(has_region_param: int, res_type_supported: int, has_text_param: int, has_ints_param: int) -> int =
  (has_region_param == 1 && res_type_supported == 1 && (has_text_param == 0 || has_ints_param == 0)) ? 1 : 0;

fn resident_abi_kind(resident: int, has_region_abi: int, has_text_param: int) -> int =
  resident == 1 ? (has_text_param == 1 ? 2 : 3) :
  (has_region_abi == 1 ? 1 : 0);

fn pure_gs_backend_eligible(pure_gs_flag: int, has_region_abi: int, has_resident: int, ood_len: int, reqs_len: int, safe_int_only: int, is_linux_x64: int) -> int =
  (pure_gs_flag == 1 && has_region_abi == 0 && has_resident == 0 && ood_len == 0 && (reqs_len == 0 || safe_int_only == 1) && is_linux_x64 == 1) ? 1 : 0;

fn inline_helper_eligible(is_callee_diff: int, not_visiting: int, arity_eq: int, depth: int) -> int =
  (is_callee_diff == 1 && not_visiting == 1 && arity_eq == 1 && depth <= 8) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? proof_gate_ok(a, b, c, d) :
  mode == 1 ? resident_config_ok(a, b, c, d) :
  mode == 2 ? resident_abi_kind(a, b, c) :
  mode == 3 ? pure_gs_backend_eligible(a, b, c, d, e, f, g) :
  mode == 4 ? inline_helper_eligible(a, b, c, d) :
  0;
