// tools/gs-ci/gs_syswrite_len_gate.gs
// Pure-GS zero-libc static gate: verifies literal sys_write(fd, "...", N) byte lengths.
// Prevents truncated messages (N < actual) and over-reads (N > actual).
// Modes:
//   --help | -h
//   --selftest
//   <file1.gs> [file2.gs ...]

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn swl_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn swl_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Reads a 64-bit word from buffer b at offset o.
effect(mmap) fn swl_r64(b:int, o:int) -> int = buf_u64(b, o);
/// Writes a 64-bit word v into buffer b at offset o.
effect(mmap) fn swl_w64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

/// Returns 1 when byte c is an ASCII decimal digit.
fn swl_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
/// Returns 1 when byte c is ASCII whitespace (space, tab, CR, or LF).
fn swl_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

/// Checks whether buffer slice at pos starts with sys_write( literal.
effect(mmap) fn swl_match_sw(buf:int, pos:int, n:int) -> int =
  pos + 9 > n ? 0 :
  (swl_ub(buf, pos) == 115 && swl_ub(buf, pos+1) == 121 && swl_ub(buf, pos+2) == 115 &&
   swl_ub(buf, pos+3) == 95 && swl_ub(buf, pos+4) == 119 && swl_ub(buf, pos+5) == 114 &&
   swl_ub(buf, pos+6) == 105 && swl_ub(buf, pos+7) == 116 && swl_ub(buf, pos+8) == 101) ? 1 : 0;

/// Skips consecutive ASCII whitespace bytes from current scan position.
effect(mmap) fn swl_skip_ws(acc:int, _i:int, st:int) -> int =
  let buf = swl_r64(st, 0) in
  let n = swl_r64(st, 8) in
  let p = acc in
  (p < n && swl_is_ws(swl_ub(buf, p)) == 1) ? (p + 1) : p;

/// Skips the first fd argument of a sys_write call.
effect(mmap) fn swl_skip_fd(acc:int, _i:int, st:int) -> int =
  let buf = swl_r64(st, 0) in
  let n = swl_r64(st, 8) in
  let p = acc in
  (p < n && swl_ub(buf, p) != 44 && swl_ub(buf, p) != 10 && swl_ub(buf, p) != 41) ? (p + 1) : p;

// Parse quoted string starting at pos (pointing to '"').
// Writes actual unescaped byte count to st+16, returns end pos after closing '"' (or -1).
/// Scans one character inside a string literal argument.
effect(mmap) fn swl_str_step(acc:int, _i:int, st:int) -> int =
  acc < 0 ? acc : (
    let buf = swl_r64(st, 0) in
    let n = swl_r64(st, 8) in
    let done = swl_r64(st, 24) in
    done == 1 ? acc : (
      acc >= n ? (0 - 1) : (
        let c = swl_ub(buf, acc) in
        c == 34 ? (
          let zd = swl_w64(st, 24, 1) in
          (acc + 1) + (zd & 0)
        ) : c == 92 ? (
          acc + 1 >= n ? (0 - 1) : (
            let e = swl_ub(buf, acc + 1) in
            let len = swl_r64(st, 16) in
            let zl = swl_w64(st, 16, len + 1) in
            let adv = (e == 120 && acc + 3 < n) ? 4 : 2 in
            (acc + adv) + (zl & 0)
          )
        ) : (
          let len = swl_r64(st, 16) in
          let zl = swl_w64(st, 16, len + 1) in
          (acc + 1) + (zl & 0)
        )
      )
    )
  );

// Parse decimal integer starting at pos; writes value to st+32, digit count to st+40.
/// Scans one digit of a numeric length literal argument.
effect(mmap) fn swl_num_step(acc:int, _i:int, st:int) -> int =
  let buf = swl_r64(st, 0) in
  let n = swl_r64(st, 8) in
  let done = swl_r64(st, 24) in
  done == 1 ? acc : (
    (acc >= n || swl_is_digit(swl_ub(buf, acc)) == 0) ? (
      let zd = swl_w64(st, 24, 1) in
      acc + (zd & 0)
    ) : (
      let v = swl_r64(st, 32) in
      let dc = swl_r64(st, 40) in
      let zv = swl_w64(st, 32, v * 10 + (swl_ub(buf, acc) - 48)) in
      let zc = swl_w64(st, 40, dc + 1) in
      (acc + 1) + ((zv + zc) & 0)
    )
  );

// Check one candidate starting at pos where "sys_write" matched.
// Returns 1 if mismatch detected, 0 otherwise.
/// Validates literal string length parity for one sys_write occurrence.
effect(mmap) fn swl_check_one(st:int, pos:int) -> int =
  let buf = swl_r64(st, 0) in
  let n = swl_r64(st, 8) in
  let p0 = iterate(swl_skip_ws, 16, pos + 9, st) in
  (p0 >= n || swl_ub(buf, p0) != 40) ? 0 : (
    let p1 = iterate(swl_skip_fd, 32, p0 + 1, st) in
    (p1 >= n || swl_ub(buf, p1) != 44) ? 0 : (
      let p2 = iterate(swl_skip_ws, 16, p1 + 1, st) in
      (p2 >= n || swl_ub(buf, p2) != 34) ? 0 : (
        let z0 = swl_w64(st, 16, 0) + swl_w64(st, 24, 0) in
        let p3 = iterate(swl_str_step, 4096, p2 + 1 + (z0 & 0), st) in
        (p3 < 0 || swl_r64(st, 24) == 0) ? 0 : (
          let actual = swl_r64(st, 16) in
          let p4 = iterate(swl_skip_ws, 16, p3, st) in
          (p4 >= n || swl_ub(buf, p4) != 44) ? 0 : (
            let p5 = iterate(swl_skip_ws, 16, p4 + 1, st) in
            let z1 = swl_w64(st, 24, 0) + swl_w64(st, 32, 0) + swl_w64(st, 40, 0) in
            let p6 = iterate(swl_num_step, 16, p5 + (z1 & 0), st) in
            let dc = swl_r64(st, 40) in
            let claimed = swl_r64(st, 32) in
            let p7 = iterate(swl_skip_ws, 16, p6, st) in
            (dc == 0 || p7 >= n || swl_ub(buf, p7) != 41) ? 0 : (
              claimed == actual ? 0 : 1
            )
          )
        )
      )
    )
  );

// Scan buffer chunk of length n. Returns mismatch count.
/// Scans one position in source buffer for sys_write length mismatches.
effect(mmap) fn swl_scan_step(mism:int, i:int, st:int) -> int =
  let buf = swl_r64(st, 0) in
  let n = swl_r64(st, 8) in
  (i < n && swl_ub(buf, i) == 115 && swl_match_sw(buf, i, n) == 1) ?
    (mism + swl_check_one(st, i)) : mism;

/// Scans an entire source buffer of length n for sys_write mismatches.
effect(mmap) fn swl_scan_buf(st:int, buf:int, n:int) -> int =
  let z = swl_w64(st, 0, buf) + swl_w64(st, 8, n) in
  iterate(swl_scan_step, n, 0 + (z & 0), st);

/// Opens, reads, and scans a single source file for sys_write mismatches.
effect(mmap, fs_ro, openat, read, close) fn swl_scan_file(st:int, buf:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path,131072, 0) in
  fd < 0 ? (0 - 1) : (
    let nr = sys_read(fd, buf, 524288) in
    let zc = sys_close(fd) in
    nr < 0 ? (0 - 1) : (swl_scan_buf(st, buf, nr) + (zc & 0))
  );

/// Checks whether argument pointer p matches --help.
effect(mmap) fn swl_eq_lit_help(p:int) -> int =
  (swl_ub(p, 0) == 45 && swl_ub(p, 1) == 45 && swl_ub(p, 2) == 104 &&
   swl_ub(p, 3) == 101 && swl_ub(p, 4) == 108 && swl_ub(p, 5) == 112 && swl_ub(p, 6) == 0) ? 1 : 0;

/// Checks whether argument pointer p matches -h.
effect(mmap) fn swl_eq_lit_h(p:int) -> int =
  (swl_ub(p, 0) == 45 && swl_ub(p, 1) == 104 && swl_ub(p, 2) == 0) ? 1 : 0;

/// Checks whether argument pointer p matches --selftest.
effect(mmap) fn swl_eq_lit_st(p:int) -> int =
  (swl_ub(p, 0) == 45 && swl_ub(p, 1) == 45 && swl_ub(p, 2) == 115 &&
   swl_ub(p, 3) == 101 && swl_ub(p, 4) == 108 && swl_ub(p, 5) == 102 &&
   swl_ub(p, 6) == 116 && swl_ub(p, 7) == 101 && swl_ub(p, 8) == 115 &&
   swl_ub(p, 9) == 116 && swl_ub(p, 10) == 0) ? 1 : 0;

/// Runs built-in positive and negative tests for sys_write length checking.
effect(mmap, write, exit_group) fn swl_selftest(st:int) -> int =
  let b = st + 128 in
  let z1 = swl_sb(b, 0, 115) + swl_sb(b, 1, 121) + swl_sb(b, 2, 115) + swl_sb(b, 3, 95) + swl_sb(b, 4, 119) + swl_sb(b, 5, 114) + swl_sb(b, 6, 105) + swl_sb(b, 7, 116) + swl_sb(b, 8, 101) + swl_sb(b, 9, 40) + swl_sb(b, 10, 49) + swl_sb(b, 11, 44) + swl_sb(b, 12, 32) + swl_sb(b, 13, 34) + swl_sb(b, 14, 97) + swl_sb(b, 15, 98) + swl_sb(b, 16, 92) + swl_sb(b, 17, 110) + swl_sb(b, 18, 34) + swl_sb(b, 19, 44) + swl_sb(b, 20, 32) + swl_sb(b, 21, 51) + swl_sb(b, 22, 41) in
  let c_ok = swl_scan_buf(st, b + (z1 & 0), 23) in
  let z2 = swl_sb(b, 21, 52) in
  let c_over = swl_scan_buf(st, b + (z2 & 0), 23) in
  let z3 = swl_sb(b, 21, 50) in
  let c_under = swl_scan_buf(st, b + (z3 & 0), 23) in
  let z4 = swl_sb(b, 0, 115) + swl_sb(b, 1, 121) + swl_sb(b, 2, 115) + swl_sb(b, 3, 95) + swl_sb(b, 4, 119) + swl_sb(b, 5, 114) + swl_sb(b, 6, 105) + swl_sb(b, 7, 116) + swl_sb(b, 8, 101) + swl_sb(b, 9, 40) + swl_sb(b, 10, 49) + swl_sb(b, 11, 44) + swl_sb(b, 12, 32) + swl_sb(b, 13, 34) + swl_sb(b, 14, 92) + swl_sb(b, 15, 34) + swl_sb(b, 16, 120) + swl_sb(b, 17, 92) + swl_sb(b, 18, 34) + swl_sb(b, 19, 92) + swl_sb(b, 20, 110) + swl_sb(b, 21, 34) + swl_sb(b, 22, 44) + swl_sb(b, 23, 32) + swl_sb(b, 24, 52) + swl_sb(b, 25, 41) in
  let c_esc = swl_scan_buf(st, b + (z4 & 0), 26) in
  let z5 = swl_sb(b, 24, 53) in
  let c_esc_bad = swl_scan_buf(st, b + (z5 & 0), 26) in
  (c_ok == 0 && c_over == 1 && c_under == 1 && c_esc == 0 && c_esc_bad == 1) ? (
    let w = sys_write(1, "GS_SYSWRITE_LEN_GATE_SELFTEST=PASS cases=5/5\n", 45) in
    sys_exit(w == 45 ? 0 : 1)
  ) : (
    let w = sys_write(2, "GS_SYSWRITE_LEN_GATE_SELFTEST=FAIL\n", 35) in
    sys_exit(1 + (w & 0))
  );

/// Scans one file path from the CLI argument list.
effect(mmap, fs_ro, openat, read, close) fn swl_files_step(acc:int, idx:int, st:int) -> int =
  acc < 0 ? acc : (
    let buf = swl_r64(st, 64) in
    let r = swl_scan_file(st, buf, cli_argv_ptr(idx + 1)) in
    r < 0 ? (0 - 1) : (acc + r)
  );

/// CLI entry point dispatching help, selftest, or file scanning.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(589824) in
  mem <= 0 ? sys_exit(1) :
  let st = mem in
  let buf = mem + 4096 in
  let zbuf = swl_w64(st, 64, buf) in
  let argc = cli_argc() + (zbuf & 0) in
  argc < 2 ? (
    let w = sys_write(2, "GS_SYSWRITE_LEN_GATE=ERR reason=invalid_args\n", 45) in
    sys_exit(2 + (w & 0))
  ) : (
    let a1 = cli_argv_ptr(1) in
    (argc == 2 && (swl_eq_lit_help(a1) == 1 || swl_eq_lit_h(a1) == 1)) ? (
      let w = sys_write(1, "Usage: gs_syswrite_len_gate [--selftest|--help|<file1.gs> ...]\n", 63) in
      sys_exit(w == 63 ? 0 : 1)
    ) :
    (argc == 2 && swl_eq_lit_st(a1) == 1) ? swl_selftest(st) :
    (swl_ub(a1, 0) == 45) ? (
      let w = sys_write(2, "GS_SYSWRITE_LEN_GATE=ERR reason=invalid_args\n", 45) in
      sys_exit(2 + (w & 0))
    ) : (
      let mism = iterate(swl_files_step, argc - 1, 0, st) in
      mism < 0 ? (
        let w = sys_write(2, "GS_SYSWRITE_LEN_GATE=ERR reason=open_failed\n", 44) in
        sys_exit(2 + (w & 0))
      ) : mism == 0 ? (
        let w = sys_write(1, "GS_SYSWRITE_LEN_GATE=PASS\n", 26) in
        sys_exit(w == 26 ? 0 : 1)
      ) : (
        let w = sys_write(2, "GS_SYSWRITE_LEN_GATE=FAIL\n", 26) in
        sys_exit(1 + (w & 0))
      )
    )
  );
