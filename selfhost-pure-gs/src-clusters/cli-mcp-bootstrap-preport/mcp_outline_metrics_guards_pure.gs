// Pure-GS extraction: src/mcp-stdio.mjs:6186-6285 (partial diag offset remap & outline metrics guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn local_off(has_match: int, off_num: int, prefix_len: int, decl_len: int) -> int =
  has_match != 0 ? (off_num > prefix_len ? off_num - prefix_len : 0) : decl_len;

fn global_off(src_len: int, decl_start: int, loc_off: int) -> int =
  (decl_start + loc_off) < src_len ? (decl_start + loc_off) : src_len;

fn partial_has_diag(diag_len: int) -> int =
  diag_len > 0 ? 1 : 0;

fn saved_bytes(src_bytes: int, outline_bytes: int) -> int =
  src_bytes > outline_bytes ? src_bytes - outline_bytes : 0;

fn compression_tenths_pct(src_bytes: int, outline_bytes: int) -> int =
  src_bytes > 0 ? ((saved_bytes(src_bytes, outline_bytes) * 1000) / src_bytes) : 0;

fn decl_header_mode(eq_idx_nonneg: int) -> int =
  eq_idx_nonneg != 0 ? 1 : 2;

fn outline_ok_route(has_program: int, recovered_partial: int) -> int =
  has_program == 0 ? 0 : (recovered_partial != 0 ? 2 : 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? local_off(a, b, c, d) :
  op == 1 ? global_off(a, b, c) :
  op == 2 ? partial_has_diag(a) :
  op == 3 ? saved_bytes(a, b) :
  op == 4 ? compression_tenths_pct(a, b) :
  op == 5 ? decl_header_mode(a) :
  op == 6 ? outline_ok_route(a, b) :
  99;
