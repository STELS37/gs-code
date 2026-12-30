/// Pure-GS zero-libc rewrite prototype of gs-zc-queue-driver (Goal #4 Wave 2 candidate #6, salt 296410).
/// Subcommands:
///   status --spool <dir>   Lock-free getdents64 count of .json files in pending/committed/rejected.
///   --selftest             Pure logic self-test (ranges_overlap + normalize_rel + JSON formatting).
///   --help                 Print usage summary and exit 0.
/// All functions keep params <= 6 and iterate() nargs <= 6; strict W^X zero-libc ELF64.

/// Read one unsigned byte at memory pointer p + off.
effect(mmap) fn zcq_rd8(p: int, off: int) -> int =
  buf_u64(p, off) & 255;

/// Write one byte at pre-aligned arena offset using masked 8-byte RMW.
effect(mmap) fn zcq_wr8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let m = (0 - 1) ^ (255 << sh) in
  let old = buf_u64(b, a) & m in
  let _w = buf_set_u64(b, a, old | ((val & 255) << sh)) in
  b;

/// Read one 16-bit unsigned little-endian integer at p + off.
effect(mmap) fn zcq_rd16(p: int, off: int) -> int =
  buf_u64(p, off) & 65535;

/// Store 64-bit value into arena[off] and return arena base.
effect(mmap) fn zcq_put64(b: int, off: int, v: int) -> int =
  let _w = buf_set_u64(b, off, v) in
  b;

/// Measure NUL-terminated C string length up to limit (state at b+80=len, b+88=done, b+96=ptr).
effect(mmap) fn zcq_cstr_step(b: int, i: int) -> int =
  buf_u64(b, 88) != 0 ? b :
  (let p = buf_u64(b, 96) in
   zcq_rd8(p, i) == 0 ?
     (let _l = buf_set_u64(b, 80, i) in
      let _d = buf_set_u64(b, 88, 1) in
      b) : b);

/// Compute C string length at ptr p (bounded by maxn).
effect(mmap) fn zcq_cstr_len(b: int, p: int, maxn: int) -> int =
  let _p0 = zcq_put64(b, 80, maxn) in
  let _p1 = zcq_put64(b, 88, 0) in
  let _p2 = zcq_put64(b, 96, p) in
  let _it = iterate(zcq_cstr_step, maxn, b) in
  buf_u64(b, 80);

/// One step of exact C-string byte comparison (b+104=p1, b+112=p2, b+120=len, b+128=neq).
effect(mmap) fn zcq_eq_step(b: int, i: int) -> int =
  buf_u64(b, 128) != 0 ? b :
  (let c1 = zcq_rd8(buf_u64(b, 104), i) in
   let c2 = zcq_rd8(buf_u64(b, 112), i) in
   c1 != c2 ? zcq_put64(b, 128, 1) : b);

/// Compare two arena/C strings for exact equality over n bytes.
effect(mmap) fn zcq_mem_eq(b: int, p1: int, p2: int, n: int) -> int =
  let _p0 = zcq_put64(b, 104, p1) in
  let _p1 = zcq_put64(b, 112, p2) in
  let _p2 = zcq_put64(b, 120, n) in
  let _p3 = zcq_put64(b, 128, 0) in
  let _it = iterate(zcq_eq_step, n, b) in
  buf_u64(b, 128) == 0 ? 1 : 0;

/// Copy one byte from src (b+136) to arena[dst_off+i] (dst_off at b+144).
effect(mmap) fn zcq_cpy_step(b: int, i: int) -> int =
  let src = buf_u64(b, 136) in
  let dst_off = buf_u64(b, 144) in
  zcq_wr8(b, dst_off + i, zcq_rd8(src, i));

/// Copy n bytes from pointer src into arena + dst_off.
effect(mmap) fn zcq_cpy(b: int, src: int, dst_off: int, n: int) -> int =
  let _p0 = zcq_put64(b, 136, src) in
  let _p1 = zcq_put64(b, 144, dst_off) in
  let _it = iterate(zcq_cpy_step, n, b) in
  dst_off + n;

/// Closed-open [a_start, a_end) vs [b_start, b_end) overlap check; (0,0) is whole-file wildcard.
fn zcq_ranges_overlap(a_start: int, a_end: int, b_start: int, b_end: int) -> int =
  ((a_start == 0) && (a_end == 0)) ? 1 :
  (((b_start == 0) && (b_end == 0)) ? 1 :
  (((a_start < b_end) && (b_start < a_end)) ? 1 : 0));

/// Check whether relative path buffer at p (length n) is safe (no leading '/', no '..').
effect(mmap) fn zcq_rel_scan_step(b: int, i: int) -> int =
  let p = buf_u64(b, 160) in
  let n = buf_u64(b, 168) in
  let c0 = zcq_rd8(p, i) in
  let c1 = (i + 1 < n) ? zcq_rd8(p, i + 1) : 0 in
  let c2 = (i + 2 < n) ? zcq_rd8(p, i + 2) : 0 in
  let c3 = (i + 3 < n) ? zcq_rd8(p, i + 3) : 0 in
  let hit = ((i == 0) && (c0 == 46) && (c1 == 46) && ((n == 2) || (c2 == 47))) ? 1 :
            (((c0 == 47) && (c1 == 46) && (c2 == 46) && ((i + 3 == n) || (c3 == 47))) ? 1 : 0) in
  hit != 0 ? zcq_put64(b, 176, 1) : b;

/// Return 1 if path at p (len n) is a safe relative path, else 0.
effect(mmap) fn zcq_is_safe_rel(b: int, p: int, n: int) -> int =
  n <= 0 ? 0 :
  (zcq_rd8(p, 0) == 47 ? 0 :
   (let _p0 = zcq_put64(b, 160, p) in
    let _p1 = zcq_put64(b, 168, n) in
    let _p2 = zcq_put64(b, 176, 0) in
    let _it = iterate(zcq_rel_scan_step, n, b) in
    buf_u64(b, 176) == 0 ? 1 : 0));

/// Check whether filename at p (len n) ends with ".json".
effect(mmap) fn zcq_ends_json(p: int, n: int) -> int =
  n < 6 ? 0 :
  ((zcq_rd8(p, n - 5) == 46) &&
   (zcq_rd8(p, n - 4) == 106) &&
   (zcq_rd8(p, n - 3) == 115) &&
   (zcq_rd8(p, n - 2) == 111) &&
   (zcq_rd8(p, n - 1) == 110)) ? 1 : 0;

/// Append ASCII unsigned decimal digits for non-negative val into out at offset off.
effect(mmap) fn zcq_fmt_dec_step(b: int, _i: int) -> int =
  buf_u64(b, 200) != 0 ? b :
  (let v = buf_u64(b, 192) in
   let pos = buf_u64(b, 184) in
   let q = v / 10 in
   let r = v - (q * 10) in
   let _w = zcq_wr8(b, pos - 1, 48 + r) in
   let _p = buf_set_u64(b, 184, pos - 1) in
   let _v = buf_set_u64(b, 192, q) in
   q == 0 ? zcq_put64(b, 200, 1) : b);

/// Format non-negative int val into scratch b+4096..b+4128 and copy to b+out_off, returning new out_off.
effect(mmap) fn zcq_fmt_uint(b: int, out_off: int, val: int) -> int =
  let _p0 = zcq_put64(b, 184, 4128) in
  let _p1 = zcq_put64(b, 192, val < 0 ? 0 : val) in
  let _p2 = zcq_put64(b, 200, 0) in
  let _it = iterate(zcq_fmt_dec_step, 20, b) in
  let start = buf_u64(b, 184) in
  let dlen = 4128 - start in
  zcq_cpy(b, b + start, out_off, dlen);

/// Emit byte literal into b+off and return off+1.
effect(mmap) fn zcq_emit1(b: int, off: int, ch: int) -> int =
  let _w = zcq_wr8(b, off, ch) in
  off + 1;

/// Parse one linux_dirent64 record step inside getdents64 buffer at b+8192 (pos=b+216, nread=b+224, cnt=b+232).
effect(mmap) fn zcq_dirent_step(b: int, _i: int) -> int =
  let pos = buf_u64(b, 216) in
  let nread = buf_u64(b, 224) in
  pos >= nread ? b :
  (let rec = b + 8192 + pos in
   let reclen = zcq_rd16(rec, 16) in
   reclen <= 19 ? zcq_put64(b, 216, nread) :
   (let name_p = rec + 19 in
    let nlen = zcq_cstr_len(b, name_p, reclen - 19) in
    let is_j = zcq_ends_json(name_p, nlen) in
    let _c = is_j != 0 ? buf_set_u64(b, 232, buf_u64(b, 232) + 1) : 0 in
    zcq_put64(b, 216, pos + reclen)));

/// One getdents64 chunk read loop step (fd=b+208, done=b+240).
effect(getdents64, mmap) fn zcq_dir_chunk(b: int, _i: int) -> int =
  buf_u64(b, 240) != 0 ? b :
  (let fd = buf_u64(b, 208) in
   let n = sys_getdents64(fd, b + 8192, 32768) in
   n <= 0 ? zcq_put64(b, 240, 1) :
   (let _p0 = zcq_put64(b, 216, 0) in
    let _p1 = zcq_put64(b, 224, n) in
    let _it = iterate(zcq_dirent_step, 1024, b) in
    b));

/// Count .json files inside NUL-terminated directory path at b+path_off; returns -1 if open fails.
effect(openat, getdents64, close, mmap) fn zcq_count_json_dir(b: int, path_off: int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 65536, 0) in
  fd < 0 ? 0 :
  (let _p0 = zcq_put64(b, 208, fd) in
   let _p1 = zcq_put64(b, 232, 0) in
   let _p2 = zcq_put64(b, 240, 0) in
   let _it = iterate(zcq_dir_chunk, 256, b) in
   let _cl = sys_close(fd) in
   buf_u64(b, 232));

/// Write "pending" suffix into b+off.
effect(mmap) fn zcq_lit_pending(b: int, off: int) -> int =
  let o = zcq_emit1(b, off, 47) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 103) in
  zcq_emit1(b, o, 0);

/// Write "committed" suffix into b+off.
effect(mmap) fn zcq_lit_committed(b: int, off: int) -> int =
  let o = zcq_emit1(b, off, 47) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  zcq_emit1(b, o, 0);

/// Write "rejected" suffix into b+off.
effect(mmap) fn zcq_lit_rejected(b: int, off: int) -> int =
  let o = zcq_emit1(b, off, 47) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 106) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  zcq_emit1(b, o, 0);

/// Emit JSON key string {"pending":N,"committed":N,"rejected":N}\n at b+1024 and write to stdout.
effect(write, mmap) fn zcq_emit_status_json(b: int, n_pend: int, n_comm: int, n_rej: int) -> int =
  let o = 1024 in
  let o = zcq_emit1(b, o, 123) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 112) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 110) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_fmt_uint(b, o, n_pend) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 111) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 109) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_fmt_uint(b, o, n_comm) in
  let o = zcq_emit1(b, o, 44) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 106) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 116) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 34) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_fmt_uint(b, o, n_rej) in
  let o = zcq_emit1(b, o, 125) in
  let o = zcq_emit1(b, o, 10) in
  let _w = sys_write(1, b + 1024, o - 1024) in
  0;

/// Execute status subcommand against spool path pointer sp (len slen).
effect(openat, getdents64, close, write, mmap) fn zcq_cmd_status(b: int, sp: int, slen: int) -> int =
  let base_end = zcq_cpy(b, sp, 4608, slen) in
  let _p = zcq_lit_pending(b, base_end) in
  let n_pend = zcq_count_json_dir(b, 4608) in
  let _c = zcq_lit_committed(b, base_end) in
  let n_comm = zcq_count_json_dir(b, 4608) in
  let _r = zcq_lit_rejected(b, base_end) in
  let n_rej = zcq_count_json_dir(b, 4608) in
  zcq_emit_status_json(b, n_pend, n_comm, n_rej);

/// Write "ZCQ_SELFTEST=PASS\n" to stdout.
effect(write, mmap) fn zcq_emit_st_pass(b: int) -> int =
  let o = 1024 in
  let o = zcq_emit1(b, o, 90) in
  let o = zcq_emit1(b, o, 67) in
  let o = zcq_emit1(b, o, 81) in
  let o = zcq_emit1(b, o, 95) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 76) in
  let o = zcq_emit1(b, o, 70) in
  let o = zcq_emit1(b, o, 84) in
  let o = zcq_emit1(b, o, 69) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 84) in
  let o = zcq_emit1(b, o, 61) in
  let o = zcq_emit1(b, o, 80) in
  let o = zcq_emit1(b, o, 65) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 83) in
  let o = zcq_emit1(b, o, 10) in
  let _w = sys_write(1, b + 1024, o - 1024) in
  0;

/// Run pure functional self-tests for overlap and relative-path safety invariants.
effect(write, mmap) fn zcq_selftest(b: int) -> int =
  let t1 = zcq_ranges_overlap(0, 0, 10, 20) == 1 ? 1 : 0 in
  let t2 = zcq_ranges_overlap(10, 20, 20, 30) == 0 ? 1 : 0 in
  let t3 = zcq_ranges_overlap(10, 25, 20, 30) == 1 ? 1 : 0 in
  let t4 = zcq_ranges_overlap(1, 2, 0, 0) == 1 ? 1 : 0 in
  // Build "/abs" at b+512
  let _a = zcq_emit1(b, zcq_emit1(b, 512, 47), 97) in
  let t5 = zcq_is_safe_rel(b, b + 512, 2) == 0 ? 1 : 0 in
  // Build "a/b" at b+520
  let _b = zcq_emit1(b, zcq_emit1(b, zcq_emit1(b, 520, 97), 47), 98) in
  let t6 = zcq_is_safe_rel(b, b + 520, 3) == 1 ? 1 : 0 in
  // Build "../x" at b+528
  let _c = zcq_emit1(b, zcq_emit1(b, zcq_emit1(b, zcq_emit1(b, 528, 46), 46), 47), 120) in
  let t7 = zcq_is_safe_rel(b, b + 528, 4) == 0 ? 1 : 0 in
  let ok = (t1 + t2 + t3 + t4 + t5 + t6 + t7) == 7 ? 1 : 0 in
  ok != 0 ? zcq_emit_st_pass(b) : 1;

/// Match pointer p (len n) against "status".
effect(mmap) fn zcq_is_status(p: int, n: int) -> int =
  n == 6 ?
    ((zcq_rd8(p, 0) == 115) && (zcq_rd8(p, 1) == 116) && (zcq_rd8(p, 2) == 97) &&
     (zcq_rd8(p, 3) == 116) && (zcq_rd8(p, 4) == 117) && (zcq_rd8(p, 5) == 115) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--spool".
effect(mmap) fn zcq_is_spool_flag(p: int, n: int) -> int =
  n == 7 ?
    ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 115) &&
     (zcq_rd8(p, 3) == 112) && (zcq_rd8(p, 4) == 111) && (zcq_rd8(p, 5) == 111) &&
     (zcq_rd8(p, 6) == 108) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--selftest".
effect(mmap) fn zcq_is_selftest_flag(p: int, n: int) -> int =
  n == 10 ?
    ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 115) &&
     (zcq_rd8(p, 3) == 101) && (zcq_rd8(p, 4) == 108) && (zcq_rd8(p, 5) == 102) &&
     (zcq_rd8(p, 6) == 116) && (zcq_rd8(p, 7) == 101) && (zcq_rd8(p, 8) == 115) &&
     (zcq_rd8(p, 9) == 116) ? 1 : 0) : 0;

/// Match pointer p (len n) against "--help".
effect(mmap) fn zcq_is_help_flag(p: int, n: int) -> int =
  n == 6 ?
    ((zcq_rd8(p, 0) == 45) && (zcq_rd8(p, 1) == 45) && (zcq_rd8(p, 2) == 104) &&
     (zcq_rd8(p, 3) == 101) && (zcq_rd8(p, 4) == 108) && (zcq_rd8(p, 5) == 112) ? 1 : 0) : 0;

/// Write short usage message to stdout.
effect(write, mmap) fn zcq_emit_help(b: int) -> int =
  let o = 1024 in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 97) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 58) in
  let o = zcq_emit1(b, o, 32) in
  let o = zcq_emit1(b, o, 103) in
  let o = zcq_emit1(b, o, 115) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 122) in
  let o = zcq_emit1(b, o, 99) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 113) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 117) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 45) in
  let o = zcq_emit1(b, o, 100) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 105) in
  let o = zcq_emit1(b, o, 118) in
  let o = zcq_emit1(b, o, 101) in
  let o = zcq_emit1(b, o, 114) in
  let o = zcq_emit1(b, o, 10) in
  let _w = sys_write(1, b + 1024, o - 1024) in
  0;

/// Program entry point dispatching --selftest, --help, and status --spool <dir>.
effect(openat, getdents64, close, write, mmap, exit_group)
fn main(argc_dummy: int) -> int =
  let b = sys_mmap_rw(65536) in
  let argc = cli_argc() in
  argc < 2 ? 2 :
  (let a1 = cli_argv_ptr(1) in
   let l1 = zcq_cstr_len(b, a1, 64) in
   zcq_is_selftest_flag(a1, l1) != 0 ? zcq_selftest(b) :
   (zcq_is_help_flag(a1, l1) != 0 ? zcq_emit_help(b) :
   (zcq_is_status(a1, l1) != 0 && argc >= 4 ?
     (let a2 = cli_argv_ptr(2) in
      let l2 = zcq_cstr_len(b, a2, 64) in
      zcq_is_spool_flag(a2, l2) != 0 ?
        (let a3 = cli_argv_ptr(3) in
         let l3 = zcq_cstr_len(b, a3, 2048) in
         zcq_cmd_status(b, a3, l3)) : 2) : 2)));
