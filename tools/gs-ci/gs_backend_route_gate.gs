// Module: tools/gs-ci/gs_backend_route_gate.gs
// Role: Pure-GS zero-libc backend classifier routing O32-primary modules to gs_o32_backend.elf.
// Returns: Exit 0 on --help/--selftest/classify; exit 1 on unreadable file; exit 2 on usage error.
// Effects: Single 2 MiB anon sys_mmap_rw arena; read-only file openat/read/close; stdout/stderr writes.
// Safety: Zero heap/brk, bounded 1 MiB source scan, fail-closed on open/read error.
// Invariants: Dual-backend (gs-seed + O32), DET=2/2 strict W^X zero-libc, fn<=6, iterate<=6, doc=100%.

/// Read unsigned byte at offset in arena buffer.
effect(mmap) fn brg_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Write unsigned byte at offset in arena buffer.
effect(mmap) fn brg_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Store 64-bit integer at offset in arena buffer.
effect(mmap) fn brg_s64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

/// Load 64-bit integer at offset in arena buffer.
effect(mmap) fn brg_u64(b:int, o:int) -> int = buf_u64(b, o);

/// Return 1 if byte is ASCII identifier character.
fn brg_is_id(c:int) -> int =
  (c >= 97 && c <= 122) ? 1 :
  (c >= 65 && c <= 90) ? 1 :
  (c >= 48 && c <= 57) ? 1 :
  c == 95 ? 1 : 0;

/// Match literal prefix "--help" (6 B) at C-string pointer p.
effect(mmap) fn brg_is_help(p:int) -> int =
  (brg_ub(p, 0) == 45 && brg_ub(p, 1) == 45 && brg_ub(p, 2) == 104 &&
   brg_ub(p, 3) == 101 && brg_ub(p, 4) == 108 && brg_ub(p, 5) == 112 &&
   brg_ub(p, 6) == 0) ? 1 : 0;

/// Match literal prefix "--selftest" (10 B) at C-string pointer p.
effect(mmap) fn brg_is_selftest(p:int) -> int =
  (brg_ub(p, 0) == 45 && brg_ub(p, 1) == 45 && brg_ub(p, 2) == 115 &&
   brg_ub(p, 3) == 101 && brg_ub(p, 4) == 108 && brg_ub(p, 5) == 102 &&
   brg_ub(p, 6) == 116 && brg_ub(p, 7) == 101 && brg_ub(p, 8) == 115 &&
   brg_ub(p, 9) == 116 && brg_ub(p, 10) == 0) ? 1 : 0;

/// Match literal "classify" (8 B) at C-string pointer p.
effect(mmap) fn brg_is_classify(p:int) -> int =
  (brg_ub(p, 0) == 99 && brg_ub(p, 1) == 108 && brg_ub(p, 2) == 97 &&
   brg_ub(p, 3) == 115 && brg_ub(p, 4) == 115 && brg_ub(p, 5) == 105 &&
   brg_ub(p, 6) == 102 && brg_ub(p, 7) == 121 && brg_ub(p, 8) == 0) ? 1 : 0;

/// Check bounded identifier prefix at b[p] == "sys_accept4" (11 B).
effect(mmap) fn brg_m_accept4(b:int, p:int, n:int) -> int =
  (p + 11 > n) ? 0 :
  (p > 0 && brg_is_id(brg_ub(b, p - 1)) != 0) ? 0 :
  (p + 11 < n && brg_is_id(brg_ub(b, p + 11)) != 0) ? 0 :
  (brg_ub(b, p + 0) == 115 && brg_ub(b, p + 1) == 121 && brg_ub(b, p + 2) == 115 &&
   brg_ub(b, p + 3) == 95 && brg_ub(b, p + 4) == 97 && brg_ub(b, p + 5) == 99 &&
   brg_ub(b, p + 6) == 99 && brg_ub(b, p + 7) == 101 && brg_ub(b, p + 8) == 112 &&
   brg_ub(b, p + 9) == 116 && brg_ub(b, p + 10) == 52) ? 1 : 0;

/// Check bounded identifier prefix at b[p] == "sys_getsockname" (15 B).
effect(mmap) fn brg_m_getsockname(b:int, p:int, n:int) -> int =
  (p + 15 > n) ? 0 :
  (p > 0 && brg_is_id(brg_ub(b, p - 1)) != 0) ? 0 :
  (p + 15 < n && brg_is_id(brg_ub(b, p + 15)) != 0) ? 0 :
  (brg_ub(b, p + 0) == 115 && brg_ub(b, p + 1) == 121 && brg_ub(b, p + 2) == 115 &&
   brg_ub(b, p + 3) == 95 && brg_ub(b, p + 4) == 103 && brg_ub(b, p + 5) == 101 &&
   brg_ub(b, p + 6) == 116 && brg_ub(b, p + 7) == 115 && brg_ub(b, p + 8) == 111 &&
   brg_ub(b, p + 9) == 99 && brg_ub(b, p + 10) == 107 && brg_ub(b, p + 11) == 110 &&
   brg_ub(b, p + 12) == 97 && brg_ub(b, p + 13) == 109 && brg_ub(b, p + 14) == 101) ? 1 : 0;

/// Check bounded identifier prefix at b[p] == "sys_setsockopt" (14 B).
effect(mmap) fn brg_m_setsockopt(b:int, p:int, n:int) -> int =
  (p + 14 > n) ? 0 :
  (p > 0 && brg_is_id(brg_ub(b, p - 1)) != 0) ? 0 :
  (p + 14 < n && brg_is_id(brg_ub(b, p + 14)) != 0) ? 0 :
  (brg_ub(b, p + 0) == 115 && brg_ub(b, p + 1) == 121 && brg_ub(b, p + 2) == 115 &&
   brg_ub(b, p + 3) == 95 && brg_ub(b, p + 4) == 115 && brg_ub(b, p + 5) == 101 &&
   brg_ub(b, p + 6) == 116 && brg_ub(b, p + 7) == 115 && brg_ub(b, p + 8) == 111 &&
   brg_ub(b, p + 9) == 99 && brg_ub(b, p + 10) == 107 && brg_ub(b, p + 11) == 111 &&
   brg_ub(b, p + 12) == 112 && brg_ub(b, p + 13) == 116) ? 1 : 0;

/// Check substring at b[p] == "sys_write(" (10 B).
effect(mmap) fn brg_m_syswrite(b:int, p:int, n:int) -> int =
  (p + 10 > n) ? 0 :
  (brg_ub(b, p + 0) == 115 && brg_ub(b, p + 1) == 121 && brg_ub(b, p + 2) == 115 &&
   brg_ub(b, p + 3) == 95 && brg_ub(b, p + 4) == 119 && brg_ub(b, p + 5) == 114 &&
   brg_ub(b, p + 6) == 105 && brg_ub(b, p + 7) == 116 && brg_ub(b, p + 8) == 101 &&
   brg_ub(b, p + 9) == 40) ? 1 : 0;

/// Check substring at b[p] == "import " (7 B).
effect(mmap) fn brg_m_import(b:int, p:int, n:int) -> int =
  (p + 7 > n) ? 0 :
  (brg_ub(b, p + 0) == 105 && brg_ub(b, p + 1) == 109 && brg_ub(b, p + 2) == 112 &&
   brg_ub(b, p + 3) == 111 && brg_ub(b, p + 4) == 114 && brg_ub(b, p + 5) == 116 &&
   brg_ub(b, p + 6) == 32) ? 1 : 0;

/// Single-byte state-machine scan step; st[0]=reason, st[8]=in_cmt, st[16]=in_str, st[24]=line_sw, st[32]=esc.
effect(mmap) fn brg_scan_step(st:int, i:int, src:int, n:int) -> int =
  let cur = brg_u64(st, 0) in
  let c = brg_ub(src, i) in
  let cmt = brg_u64(st, 8) in
  let ins = brg_u64(st, 16) in
  let lsw = brg_u64(st, 24) in
  let esc = brg_u64(st, 32) in
  (c == 10) ? (
    let _u = brg_s64(st, 8, 0) + brg_s64(st, 16, 0) + brg_s64(st, 24, 0) + brg_s64(st, 32, 0) in
    st + (_u & 0)
  ) :
  (cmt != 0) ? st :
  (ins != 0) ? (
    (esc != 0) ? (let _u = brg_s64(st, 32, 0) in st + (_u & 0)) :
    (c == 92) ? (let _u = brg_s64(st, 32, 1) in st + (_u & 0)) :
    (c == 34) ? (let _u = brg_s64(st, 16, 0) in st + (_u & 0)) : st
  ) :
  (c == 47 && i + 1 < n && brg_ub(src, i + 1) == 47) ? (
    let _u = brg_s64(st, 8, 1) in st + (_u & 0)
  ) :
  (brg_m_syswrite(src, i, n) != 0 || brg_m_import(src, i, n) != 0) ? (
    let _u = brg_s64(st, 24, 1) in st + (_u & 0)
  ) :
  (c == 34) ? (
    let _r = (cur == 0 && lsw == 0) ? brg_s64(st, 0, 4) : 0 in
    let _s = brg_s64(st, 16, 1) in
    st + ((_r + _s) & 0)
  ) :
  (cur != 0) ? st :
  (brg_m_accept4(src, i, n) != 0) ? (let _u = brg_s64(st, 0, 1) in st + (_u & 0)) :
  (brg_m_getsockname(src, i, n) != 0) ? (let _u = brg_s64(st, 0, 2) in st + (_u & 0)) :
  (brg_m_setsockopt(src, i, n) != 0) ? (let _u = brg_s64(st, 0, 3) in st + (_u & 0)) : st;

/// Classify source buffer (0=SEED, 1=accept4, 2=getsockname, 3=setsockopt, 4=str_arg).
effect(mmap) fn brg_classify_buf(src:int, n:int, st:int) -> int =
  let _u = brg_s64(st, 0, 0) + brg_s64(st, 8, 0) + brg_s64(st, 16, 0) + brg_s64(st, 24, 0) + brg_s64(st, 32, 0) in
  let r = iterate(brg_scan_step, n, st + (_u & 0), src, n) in
  brg_u64(r, 0);

/// Read up to cap bytes from path into buf; returns byte count or -1 on error.
effect(openat, read, close, mmap) fn brg_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, buf, cap) in
  let _cl = sys_close(fd) in
  n < 0 ? (0 - 1) : (n + (_cl & 0));

/// Emit classification result line to stdout for reason code r.
effect(write) fn brg_emit_result(r:int) -> int =
  r == 0 ? (let _w = sys_write(1, "BACKEND=SEED reason=none\n", 25) in 0 + (_w & 0)) :
  r == 1 ? (let _w = sys_write(1, "BACKEND=O32 reason=accept4\n", 27) in 0 + (_w & 0)) :
  r == 2 ? (let _w = sys_write(1, "BACKEND=O32 reason=getsockname\n", 31) in 0 + (_w & 0)) :
  r == 3 ? (let _w = sys_write(1, "BACKEND=O32 reason=setsockopt\n", 30) in 0 + (_w & 0)) :
  (let _w = sys_write(1, "BACKEND=O32 reason=str_arg\n", 27) in 0 + (_w & 0));

/// Write synthetic "sys_accept4" into b and verify reason==1.
effect(mmap) fn brg_test_accept4(b:int, st:int) -> int =
  let _u = brg_sb(b, 0, 115) + brg_sb(b, 1, 121) + brg_sb(b, 2, 115) + brg_sb(b, 3, 95) +
           brg_sb(b, 4, 97) + brg_sb(b, 5, 99) + brg_sb(b, 6, 99) + brg_sb(b, 7, 101) +
           brg_sb(b, 8, 112) + brg_sb(b, 9, 116) + brg_sb(b, 10, 52) + brg_sb(b, 11, 40) in
  brg_classify_buf(b, 12 + (_u & 0), st) == 1 ? 1 : 0;

/// Write synthetic "sys_getsockname" into b and verify reason==2.
effect(mmap) fn brg_test_gsn(b:int, st:int) -> int =
  let _u = brg_sb(b, 0, 115) + brg_sb(b, 1, 121) + brg_sb(b, 2, 115) + brg_sb(b, 3, 95) +
           brg_sb(b, 4, 103) + brg_sb(b, 5, 101) + brg_sb(b, 6, 116) + brg_sb(b, 7, 115) +
           brg_sb(b, 8, 111) + brg_sb(b, 9, 99) + brg_sb(b, 10, 107) + brg_sb(b, 11, 110) +
           brg_sb(b, 12, 97) + brg_sb(b, 13, 109) + brg_sb(b, 14, 101) + brg_sb(b, 15, 40) in
  brg_classify_buf(b, 16 + (_u & 0), st) == 2 ? 1 : 0;

/// Write synthetic "sys_setsockopt" into b and verify reason==3.
effect(mmap) fn brg_test_sso(b:int, st:int) -> int =
  let _u = brg_sb(b, 0, 115) + brg_sb(b, 1, 121) + brg_sb(b, 2, 115) + brg_sb(b, 3, 95) +
           brg_sb(b, 4, 115) + brg_sb(b, 5, 101) + brg_sb(b, 6, 116) + brg_sb(b, 7, 115) +
           brg_sb(b, 8, 111) + brg_sb(b, 9, 99) + brg_sb(b, 10, 107) + brg_sb(b, 11, 111) +
           brg_sb(b, 12, 112) + brg_sb(b, 13, 116) + brg_sb(b, 14, 40) in
  brg_classify_buf(b, 15 + (_u & 0), st) == 3 ? 1 : 0;

/// Verify non-sys_write string literal returns 4 and sys_write line returns 0.
effect(mmap) fn brg_test_str_arg(b:int, st:int) -> int =
  let _u1 = brg_sb(b, 0, 102) + brg_sb(b, 1, 40) + brg_sb(b, 2, 34) + brg_sb(b, 3, 97) + brg_sb(b, 4, 34) + brg_sb(b, 5, 41) in
  let ok1 = brg_classify_buf(b, 6 + (_u1 & 0), st) == 4 ? 1 : 0 in
  let _u2 = brg_sb(b, 0, 115) + brg_sb(b, 1, 121) + brg_sb(b, 2, 115) + brg_sb(b, 3, 95) +
            brg_sb(b, 4, 119) + brg_sb(b, 5, 114) + brg_sb(b, 6, 105) + brg_sb(b, 7, 116) +
            brg_sb(b, 8, 101) + brg_sb(b, 9, 40) + brg_sb(b, 10, 49) + brg_sb(b, 11, 44) +
            brg_sb(b, 12, 34) + brg_sb(b, 13, 97) + brg_sb(b, 14, 34) + brg_sb(b, 15, 41) in
  let ok2 = brg_classify_buf(b, 16 + (_u2 & 0), st) == 0 ? 1 : 0 in
  (ok1 == 1 && ok2 == 1) ? 1 : 0;

/// Run embedded deterministic self-test suite across all 5 classification cases.
effect(mmap, write) fn brg_selftest(mem:int) -> int =
  let b = mem in
  let st = mem + 1048576 in
  let ok = brg_test_accept4(b, st) + brg_test_gsn(b, st) + brg_test_sso(b, st) + brg_test_str_arg(b, st) in
  ok == 4 ?
    (let _w = sys_write(1, "GS_BACKEND_ROUTE_SELFTEST=PASS cases=4/4\n", 41) in 0 + (_w & 0)) :
    (let _w = sys_write(2, "GS_BACKEND_ROUTE_SELFTEST=FAIL\n", 31) in 1 + (_w & 0));

/// Print CLI usage line and return requested exit code.
effect(write) fn brg_usage(rc:int) -> int =
  let _w = sys_write(rc == 0 ? 1 : 2, "Usage: gs_backend_route_gate [--help | --selftest | classify <file.gs>]\n", 72) in
  rc + (_w & 0);

/// Entrypoint dispatching --help, --selftest, and classify <file.gs>.
effect(mmap, openat, read, close, write, exit_group) fn main() -> int =
  let ac = cli_argc() in
  let mem = sys_mmap_rw(2097152) in
  let rc = (mem < 0) ? 1 :
    (ac < 2) ? brg_usage(2) :
    let a1 = cli_argv_ptr(1) in
    (brg_is_help(a1) != 0) ? brg_usage(0) :
    (brg_is_selftest(a1) != 0) ? brg_selftest(mem) :
    (brg_is_classify(a1) != 0 && ac >= 3) ? (
      let n = brg_read_file(cli_argv_ptr(2), mem, 1048576) in
      n < 0 ? (let _w = sys_write(2, "ERR|open_fail\n", 14) in 1 + (_w & 0)) :
      brg_emit_result(brg_classify_buf(mem, n, mem + 1048576))
    ) : brg_usage(2) in
  sys_exit(rc);
