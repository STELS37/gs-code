// Pure-GS extraction: src/mcp-stdio.mjs:4986-5085 (offsetToLocation, levenshtein, parseRecordFields)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn min2(a: int, b: int) -> int = a <= b ? a : b;
fn min3(a: int, b: int, c: int) -> int = min2(min2(a, b), c);

fn clamp_off(off: int, slen: int) -> int = off > slen ? slen : off;
fn loc_col(clamped: int, lstart: int) -> int = clamped >= lstart ? (clamped - lstart + 1) : 1;

fn lev_cell(up: int, left: int, diag: int, eq: int) -> int =
  min3(up + 1, left + 1, diag + (eq == 1 ? 0 : 1));

fn lev_base(eq: int, alen: int, blen: int) -> int =
  eq == 1 ? 0 : (alen == 0 ? blen : (blen == 0 ? alen : 1000000000));

fn rec_depth(d: int, ch: int) -> int =
  ch == 1 ? (d + 1) : (ch == 2 ? (d > 0 ? d - 1 : 0) : d);

fn rec_split(d: int, ch: int) -> int =
  (ch == 3 && d == 0) ? 1 : 0;

fn lit_type(k: int) -> int = k <= 4 ? k : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? clamp_off(a, b) :
  op == 1 ? loc_col(a, b) :
  op == 2 ? lev_cell(a, b, c, d) :
  op == 3 ? lev_base(a, b, c) :
  op == 4 ? rec_depth(a, b) :
  op == 5 ? rec_split(a, b) :
  op == 6 ? lit_type(a) :
  99;
