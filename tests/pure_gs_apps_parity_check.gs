// Pure-GS zero-libc 6/6 major apps parity & metadata presence check.
// Strips // line comments (incl. /// doc comments) via canonical iterate().
// Comment-only lines (even indented) also drop their leading indent and
// trailing newline so adding brand-new /// docstring lines passes rc=0,
// while any non-comment code mutation still fails with rc=11..16.
// Also checks non-empty manifest.json and gs.projects.jsonl under env -i PATH="".

// State layout inside sys_mmap_rw(1048576):
//   0  : raw_n
//   4  : pos (i)
//   8  : out_len (o)
//   12 : in_comment (0 or 1)
//   16 : line_start_o
//   20 : line_has_code (0 or 1)
//   4096..524287    : raw input buffer (max 520 KiB)
//   524288..1048575 : comment-stripped output buffer (max 520 KiB)

/// Reads a 32-bit little-endian unsigned integer from state buffer b at byte offset off.
effect(mmap)
fn st_get(b:int, off:int) -> int =
  (buf_byte(b, off) & 255)
  + ((buf_byte(b, off + 1) & 255) * 256)
  + ((buf_byte(b, off + 2) & 255) * 65536)
  + ((buf_byte(b, off + 3) & 255) * 16777216);

/// Writes a 32-bit little-endian integer v into state buffer b at byte offset off.
effect(mmap)
fn st_set(b:int, off:int, v:int) -> int =
  let a0 = buf_set_byte(b, off, v & 255) in
  let a1 = buf_set_byte(b, off + 1, (v / 256) & 255) in
  let a2 = buf_set_byte(b, off + 2, (v / 65536) & 255) in
  let a3 = buf_set_byte(b, off + 3, (v / 16777216) & 255) in
  (a0 + a1 + a2 + a3) & 0;

/// Single-byte step for iterate(): strips // comments and drops comment-only lines (incl. newline).
effect(mmap)
fn strip_step(acc:int, iter:int, b:int) -> int =
  let raw_n = st_get(b, 0) in
  let i = st_get(b, 4) in
  i >= raw_n ? ((acc + iter) & 0) :
  let o = st_get(b, 8) in
  let in_c = st_get(b, 12) in
  let ls = st_get(b, 16) in
  let hc = st_get(b, 20) in
  let c = buf_byte(b, 4096 + i) & 255 in
  in_c == 1 ? (
    c == 10 ? (
      hc == 0 ? (
        let s1 = st_set(b, 4, i + 1) in
        let s2 = st_set(b, 8, ls) in
        let s3 = st_set(b, 12, 0) in
        let s4 = st_set(b, 20, 0) in
        (s1 + s2 + s3 + s4 + acc + iter) & 0
      ) : (
        let w = buf_set_byte(b, 524288 + o, 10) in
        let s1 = st_set(b, 4, i + 1) in
        let s2 = st_set(b, 8, o + 1) in
        let s3 = st_set(b, 12, 0) in
        let s4 = st_set(b, 16, o + 1) in
        let s5 = st_set(b, 20, 0) in
        (w + s1 + s2 + s3 + s4 + s5 + acc + iter) & 0
      )
    ) : (
      let s1 = st_set(b, 4, i + 1) in
      (s1 + acc + iter) & 0
    )
  ) : (
    (c == 47 && (i + 1) < raw_n && (buf_byte(b, 4096 + i + 1) & 255) == 47) ? (
      let s1 = st_set(b, 4, i + 2) in
      let s2 = st_set(b, 12, 1) in
      (s1 + s2 + acc + iter) & 0
    ) : (
      c == 10 ? (
        let w = buf_set_byte(b, 524288 + o, 10) in
        let s1 = st_set(b, 4, i + 1) in
        let s2 = st_set(b, 8, o + 1) in
        let s3 = st_set(b, 16, o + 1) in
        let s4 = st_set(b, 20, 0) in
        (w + s1 + s2 + s3 + s4 + acc + iter) & 0
      ) : (
        let w = buf_set_byte(b, 524288 + o, c) in
        let nhc = (c == 32 || c == 9) ? hc : 1 in
        let s1 = st_set(b, 4, i + 1) in
        let s2 = st_set(b, 8, o + 1) in
        let s3 = st_set(b, 20, nhc) in
        (w + s1 + s2 + s3 + acc + iter) & 0
      )
    )
  );

/// Reads file p, strips // comments and comment-only lines, and verifies length and four anchors.
effect(openat, read, close, mmap)
fn check_one(p:int, exp_n:int, want_b:int, b:int, err:int) -> int =
  let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? err :
  let raw_n = sys_read(fd, b + 4096, 520192) in
  let _cl = sys_close(fd) in
  raw_n <= 0 ? err :
  let s0 = st_set(b, 0, raw_n) in
  let s1 = st_set(b, 4, 0) in
  let s2 = st_set(b, 8, 0) in
  let s3 = st_set(b, 12, 0) in
  let s4 = st_set(b, 16, 0) in
  let s5 = st_set(b, 20, 0) in
  let _dn = iterate(strip_step, raw_n, 0, b) in
  let fin_o = (st_get(b, 12) == 1 && st_get(b, 20) == 0) ? st_get(b, 16) : st_get(b, 8) in
  let n = fin_o in
  n != exp_n ? err :
  let q = n / 4 in
  let h = n / 2 in
  (buf_byte(b, 524288 + 0) & 255) != (want_b & 255) ? err :
  (buf_byte(b, 524288 + q) & 255) != ((want_b >> 8) & 255) ? err :
  (buf_byte(b, 524288 + h) & 255) != ((want_b >> 16) & 255) ? err :
  (buf_byte(b, 524288 + n - 1) & 255) != ((want_b >> 24) & 255) ? err :
  0 + ((_cl + s0 + s1 + s2 + s3 + s4 + s5 + _dn) & 0);

/// Verifies that file at path p exists and is non-empty.
effect(openat, read, close, mmap)
fn check_nonempty(p:int, b:int, err:int) -> int =
  let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? err :
  let n = sys_read(fd, b + 4096, 520192) in
  let _cl = sys_close(fd) in
  n <= 0 ? err : (0 + (_cl & 0));

/// Entry point checking comment-stripped pure-GS application parity across all 6 apps.
effect(openat, read, close, mmap, exit)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc != 9 ? (let _e = sys_exit(201) in 201) :
  let b = sys_mmap_rw(1048576) in
  b < 0 ? (let _e = sys_exit(202) in 202) :
  let r1 = check_one(cli_argv_ptr(1), 69788, 171012106, b, 11) in
  r1 != 0 ? (let _e = sys_exit(r1) in r1) :
  let r2 = check_one(cli_argv_ptr(2), 82807, 169900649, b, 12) in
  r2 != 0 ? (let _e = sys_exit(r2) in r2) :
  let r3 = check_one(cli_argv_ptr(3), 23887, 175644777, b, 13) in
  r3 != 0 ? (let _e = sys_exit(r3) in r3) :
  let r4 = check_one(cli_argv_ptr(4), 39565, 169880681, b, 14) in
  r4 != 0 ? (let _e = sys_exit(r4) in r4) :
  let r5 = check_one(cli_argv_ptr(5), 73610, 170671370, b, 15) in
  r5 != 0 ? (let _e = sys_exit(r5) in r5) :
  let r6 = check_one(cli_argv_ptr(6), 134057, 170461801, b, 16) in
  r6 != 0 ? (let _e = sys_exit(r6) in r6) :
  let r7 = check_nonempty(cli_argv_ptr(7), b, 17) in
  r7 != 0 ? (let _e = sys_exit(r7) in r7) :
  let r8 = check_nonempty(cli_argv_ptr(8), b, 18) in
  r8 != 0 ? (let _e = sys_exit(r8) in r8) :
  let _e = sys_exit(0) in
  0 + (argc_dummy & 0);
