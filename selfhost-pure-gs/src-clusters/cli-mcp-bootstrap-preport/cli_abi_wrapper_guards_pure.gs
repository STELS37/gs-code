// cli_abi_wrapper_guards_pure.gs — pure-GS guards from src/cli.mjs:14621-14725 (W103)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn abi_types_ok(all_params_ok: int, result_ok: int) -> int =
  all_params_ok == 0 ? 2 : (result_ok == 0 ? 3 : 1);

fn orig_runner_mode(verify_on_cpu: int, cases_len: int, has_sf_fn: int, has_closure_src: int) -> int =
  (verify_on_cpu == 1 && cases_len > 0) ? (has_sf_fn == 1 ? 1 : (has_closure_src == 1 ? 2 : 0)) : 0;

fn needs_bool_abi(result_is_bool: int, any_param_bool: int) -> int =
  (result_is_bool == 1 || any_param_bool == 1) ? 1 : 0;

fn inline_region_entry_ok(base_reqs_len: int, has_entry_fn: int) -> int =
  (base_reqs_len > 0 && has_entry_fn == 1) ? 1 : 0;

fn has_region_abi(any_param_region: int, result_is_region: int) -> int =
  (any_param_region == 1 || result_is_region == 1) ? 1 : 0;

fn abi_req_clause_needed(bool_bounds_len: int, all_reqs_len: int) -> int =
  (bool_bounds_len > 0 || all_reqs_len > 0) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? abi_types_ok(a, b) :
  mode == 1 ? orig_runner_mode(a, b, c, d) :
  mode == 2 ? needs_bool_abi(a, b) :
  mode == 3 ? inline_region_entry_ok(a, b) :
  mode == 4 ? has_region_abi(a, b) :
  mode == 5 ? abi_req_clause_needed(a, b) :
  0;
