// tools/gs-auto-seccomp/gs_devnull_nofollow_gate.gs
// Pure-GS Zero-Libc Anti-Regression Gate: every openat("/dev/null") MUST carry O_NOFOLLOW (0x20000).
// Reads line-delimited scan stream from stdin:
//   Line 1: SCAN_OK
//   Lines 2..N: <path>:<line>:<text> (from rg matching openat + /dev/null)
// Fails closed:
//   rc=19: empty stdin or missing "SCAN_OK\n" header
//   rc=42: any line lacks O_NOFOLLOW / 0x20000 / 0x20001 / 131072 / 131073 / 131649
// Prints "DEVNULL_NOFOLLOW_OK\n" and exits 0 on PASS.

effect(mmap) fn ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap) fn p32(b:int, o:int, v:int) -> int =
  let t0 = sb(b, o, v & 255) in
  let t1 = sb(b, o + 1, (v >> 8) & 255) in
  let t2 = sb(b, o + 2, (v >> 16) & 255) in
  let t3 = sb(b, o + 3, (v >> 24) & 255) in
  (t0 + t1 + t2 + t3) & 0;

effect(mmap) fn g32(b:int, o:int) -> int =
  ub(b, o) | (ub(b, o + 1) << 8) | (ub(b, o + 2) << 16) | (ub(b, o + 3) << 24);

effect(fs_ro, mmap) fn rd_s(off:int, i:int, b:int) -> int =
  let rem = 65536 - off in
  rem <= 0 ? off : (
    let n = sys_read(0, b + off, rem) in
    n <= 0 ? off : off + n + (i & 0)
  );

effect(mmap) fn hdr_ok(b:int) -> int =
  (ub(b, 0) == 83 && ub(b, 1) == 67 && ub(b, 2) == 65 && ub(b, 3) == 78 &&
   ub(b, 4) == 95 && ub(b, 5) == 79 && ub(b, 6) == 75 && ub(b, 7) == 10) ? 1 : 0;

effect(mmap) fn has_tok_at(b:int, p:int, nl:int) -> int =
  (p + 6 <= nl && ub(b, p) == 48 && ub(b, p + 1) == 120 && ub(b, p + 2) == 50 &&
   ub(b, p + 3) == 48 && ub(b, p + 4) == 48 && ub(b, p + 5) == 48) ? 1 :
  (p + 10 <= nl && ub(b, p) == 79 && ub(b, p + 1) == 95 && ub(b, p + 2) == 78 &&
   ub(b, p + 3) == 79 && ub(b, p + 4) == 70 && ub(b, p + 5) == 79 &&
   ub(b, p + 6) == 76 && ub(b, p + 7) == 76 && ub(b, p + 8) == 79 && ub(b, p + 9) == 87) ? 1 :
  (p + 5 <= nl && ub(b, p) == 49 && ub(b, p + 1) == 51 && ub(b, p + 2) == 49 &&
   ub(b, p + 3) == 48 && ub(b, p + 4) == 55) ? 1 :
  (p + 6 <= nl && ub(b, p) == 49 && ub(b, p + 1) == 51 && ub(b, p + 2) == 49 &&
   ub(b, p + 3) == 54 && ub(b, p + 4) == 52 && ub(b, p + 5) == 57) ? 1 :
  0;

effect(mmap) fn find_nl_s(pos:int, i:int, ctx:int) -> int =
  let tot = g32(ctx, 0) in
  pos >= tot ? tot : (ub(ctx + 64, pos) == 10 ? pos : pos + 1 + (i & 0));

effect(mmap) fn chk_line_s(found:int, i:int, ctx:int) -> int =
  found == 1 ? 1 : (
    let pos = g32(ctx, 4) in
    let nl = g32(ctx, 8) in
    has_tok_at(ctx + 64, pos + i, nl)
  );

effect(mmap) fn scan_s(st:int, i:int, ctx:int) -> int =
  let pos = st >> 1 in
  let bad = st & 1 in
  let tot = g32(ctx, 0) in
  pos >= tot ? st : (
    let nl = iterate(find_nl_s, tot - pos, pos, ctx) in
    let len = nl - pos in
    let t0 = p32(ctx, 4, pos) + p32(ctx, 8, nl) in
    let ok = len > 0 ? iterate(chk_line_s, len, 0 + (t0 & 0), ctx) : 1 in
    let nbad = ok == 1 ? bad : 1 in
    let npos = nl < tot ? nl + 1 : tot in
    (npos << 1) | nbad | (i & 0)
  );

effect(read, fs_ro, write, mmap, exit_group) fn main() -> int =
  let ctx = sys_mmap_rw(65600) in
  let b = ctx + 64 in
  let tot = iterate(rd_s, 64, 0, b) in
  let t0 = p32(ctx, 0, tot) in
  tot < 8 ? 19 + (t0 & 0) : (
    hdr_ok(b) == 0 ? 19 : (
      let res = iterate(scan_s, 1024, 8 << 1, ctx) in
      let bad = res & 1 in
      bad == 1 ? (
        let w = sys_write(1, "DEVNULL_NOFOLLOW_FAIL\n", 22) in
        42 + (w & 0)
      ) : (
        let w = sys_write(1, "DEVNULL_NOFOLLOW_OK\n", 20) in
        0 + (w & 0)
      )
    )
  );
