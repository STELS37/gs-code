// Pure-GS extraction: src/mcp-stdio.mjs:4886-4985 (composedPackedCrypto.run + TYPE_ALIASES)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn max2(a: int, b: int) -> int = a >= b ? a : b;
fn max3(a: int, b: int, c: int) -> int = max2(max2(a, b), c);

fn frame_hdr_ok(open: int, flen: int, arity: int) -> int =
  (open == 1 && arity <= 1000 && flen >= 8 * (1 + arity)) ? 1 : 0;

fn frame_extent_ok(cnt: int, cap_b: int, flen: int, arity: int) -> int =
  (arity <= 1000 && cnt <= 1073741823 && cnt * 4 <= cap_b && flen >= 8 * (1 + arity) && cnt * 4 == flen - 8 * (1 + arity)) ? 1 : 0;

fn word_bounds_ok(exp_ok: int, sw: int, stw: int, lw: int, sz: int, sval: int) -> int =
  (exp_ok == 1 && max3(sw, stw, lw) < 1073741823 && 4 * (max3(sw, stw, lw) + 1) <= sz && sval == 1) ? 1 : 0;

fn out_span_ok(st: int, ln: int, sz: int) -> int =
  (st <= sz && ln <= sz - st) ? 1 : 0;

fn alias_group(code: int) -> int =
  code <= 2 ? 1 :
  (code <= 11 ? 2 :
  (code <= 13 ? 3 :
  (code <= 17 ? 4 : 0)));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? frame_hdr_ok(a, b, c) :
  op == 1 ? frame_extent_ok(a, b, c, d) :
  op == 2 ? word_bounds_ok(a, b, c, d, e, f) :
  op == 3 ? out_span_ok(a, b, c) :
  op == 4 ? 65536 :
  op == 5 ? 1048576 :
  op == 6 ? alias_group(a) :
  99;
