// mcp_keccak_mlkem_coeff_guards_pure.gs — pure-GS framing guards from src/mcp-stdio.mjs:4091-4195 (W106)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn keccak_update_ok(phase_is_absorb: int) -> int =
  phase_is_absorb == 1 ? 1 : 0;

fn keccak_squeeze_ok(phase_is_closed: int, is_safe_len: int, has_fixed_extent: int, len_eq_extent: int) -> int =
  (phase_is_closed == 0 && is_safe_len == 1 && (has_fixed_extent == 0 || len_eq_extent == 1)) ? 1 : 0;

fn keccak_squeeze_copy_len(rate: int, position: int, remaining: int) -> int =
  position >= rate ? 0 : ((rate - position) < remaining ? (rate - position) : remaining);

fn field_coeff_array_ok(is_supported_arr: int, length: int) -> int =
  (is_supported_arr == 1 && length == 256) ? 1 : 0;

fn field_coeff_value_ok(is_int: int, value: int, limit: int) -> int =
  (is_int == 1 && value < limit) ? 1 : 0;

fn keccak_block_step(capacity: int, blocks_avail: int) -> int =
  capacity < blocks_avail ? capacity : blocks_avail;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? keccak_update_ok(a) :
  mode == 1 ? keccak_squeeze_ok(a, b, c, d) :
  mode == 2 ? keccak_squeeze_copy_len(a, b, c) :
  mode == 3 ? field_coeff_array_ok(a, b) :
  mode == 4 ? field_coeff_value_ok(a, b, c) :
  mode == 5 ? keccak_block_step(a, b) :
  0;
