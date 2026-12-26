// cli_migration_entry_guards_pure.gs — pure-GS guards from src/cli.mjs:14516-14620 (W101)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn migration_inputs_ok(src_is_str: int, name_ok: int, is_py: int, is_ts: int) -> int =
  (src_is_str == 1 && name_ok == 1 && (is_py == 1 || is_ts == 1)) ? 1 : 0;

fn effective_ts_frontend(req_zero: int, req_auto: int, tsc_unavailable: int) -> int =
  (req_zero == 1 || (req_auto == 1 && tsc_unavailable == 1)) ? 1 : 0;

fn py_lowered_status(is_candidate: int) -> int =
  is_candidate == 1 ? 1 : 0;

fn ts_match_count_ok(match_count: int) -> int =
  match_count == 1 ? 1 : 0;

fn coerce_value_kind(is_int_num: int, is_array: int, is_obj: int) -> int =
  is_int_num == 1 ? 1 : (is_array == 1 ? 2 : (is_obj == 1 ? 3 : 0));

fn serialize_value_kind(is_num_or_big: int, is_array: int, is_obj: int) -> int =
  is_num_or_big == 1 ? 1 : (is_array == 1 ? 2 : (is_obj == 1 ? 3 : 0));

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? migration_inputs_ok(a, b, c, d) :
  mode == 1 ? effective_ts_frontend(a, b, c) :
  mode == 2 ? py_lowered_status(a) :
  mode == 3 ? ts_match_count_ok(a) :
  mode == 4 ? coerce_value_kind(a, b, c) :
  mode == 5 ? serialize_value_kind(a, b, c) :
  0;
