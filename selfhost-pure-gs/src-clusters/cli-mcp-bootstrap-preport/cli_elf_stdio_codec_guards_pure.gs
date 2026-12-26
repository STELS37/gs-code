// cli_elf_stdio_codec_guards_pure.gs — pure-GS guards from src/cli.mjs:14408-14515 (W99)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn decode_elf_stdout_ok(type_id: int, stdout_len: int, count_or_units: int) -> int =
  type_id == 0 ? (stdout_len == 8 ? 1 : 0) :
  type_id == 1 ? (stdout_len == 8 ? 1 : 0) :
  type_id == 2 ? ((stdout_len >= 8 && stdout_len == 8 + count_or_units * 2) ? 1 : 0) :
  type_id == 3 ? ((stdout_len >= 8 && stdout_len == 8 + count_or_units * 8) ? 1 : 0) :
  0;

fn exec_elf_ok(status_zero: int, type_id: int, stdout_len: int, count_or_units: int) -> int =
  (status_zero == 1 && decode_elf_stdout_ok(type_id, stdout_len, count_or_units) == 1) ? 1 : 0;

fn build_domain_clause_status(has_bounds: int, type_is_int: int) -> int =
  has_bounds == 0 ? 0 : (type_is_int == 1 ? 1 : 2);

fn parse_input_arg_ok(type_id: int, kind_match: int) -> int =
  type_id == 0 ? 1 :
  type_id == 1 ? (kind_match == 1 ? 1 : 0) :
  type_id == 2 ? (kind_match == 1 ? 1 : 0) :
  type_id == 3 ? (kind_match == 1 ? 1 : 0) :
  0;

fn extract_flat_arg_ok(has_input_params: int, path_len: int, cur_is_object: int) -> int =
  has_input_params == 0 ? 1 :
  path_len == 0 ? 1 :
  (cur_is_object == 1 ? 1 : 0);

fn values_equal_ok(type_id: int, is_array_pair: int, len_eq: int, all_eq: int) -> int =
  type_id == 3 ? ((is_array_pair == 1 && len_eq == 1 && all_eq == 1) ? 1 : 0) :
  (all_eq == 1 ? 1 : 0);

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? decode_elf_stdout_ok(a, b, c) :
  mode == 1 ? exec_elf_ok(a, b, c, d) :
  mode == 2 ? build_domain_clause_status(a, b) :
  mode == 3 ? parse_input_arg_ok(a, b) :
  mode == 4 ? extract_flat_arg_ok(a, b, c) :
  mode == 5 ? values_equal_ok(a, b, c, d) :
  0;
