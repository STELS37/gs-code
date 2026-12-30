import "std/slice.gs"
// tools/gs-ci/gs_entry_diag_contract_gate.gs
// Pure-GS zero-libc static gate: verifies GS entrypoint & non-silent diagnostic contract.
// Checks:
//   1. Mandatory effect(...) annotation immediately preceding fn main(...).
//   2. Rejects silent syscall error-swallowing (let _ = sys_*).
//   3. Rejects unstructured stderr literals (sys_write(2, "...") without ERR/GS_/WARN/FAIL/Usage: prefix).
// Modes:
//   --help | -h
//   --selftest
//   <file1.gs> [file2.gs ...]

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn edc_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Writes byte v into buffer b at offset o.
effect(mmap) fn edc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Skips forward over ASCII whitespace in buffer stored in st.
effect(mmap) fn edc_skip_ws(acc:int, _i:int, st:int) -> int =
  let buf = buf_u64(st, 0) in
  let n = buf_u64(st, 8) in
  (acc < n && bslice_is_ws(edc_ub(buf, acc)) == 1) ? (acc + 1) : acc;

/// Skips backward over ASCII whitespace in buffer stored in st.
effect(mmap) fn edc_skip_ws_back(acc:int, _i:int, st:int) -> int =
  let buf = buf_u64(st, 0) in
  (acc > 0 && bslice_is_ws(edc_ub(buf, acc - 1)) == 1) ? (acc - 1) : acc;

/// Skips forward until newline or end of buffer.
effect(mmap) fn edc_skip_line(acc:int, _i:int, st:int) -> int =
  let buf = buf_u64(st, 0) in
  let n = buf_u64(st, 8) in
  (acc < n && edc_ub(buf, acc) != 10) ? (acc + 1) : acc;

/// Returns 1 when buf[pos..pos+6] equals "effect(".
effect(mmap) fn edc_match_effect_open(buf:int, pos:int, n:int) -> int =
  (pos < 0 || pos + 7 > n) ? 0 :
  (edc_ub(buf, pos) == 101 && edc_ub(buf, pos + 1) == 102 && edc_ub(buf, pos + 2) == 102 &&
   edc_ub(buf, pos + 3) == 101 && edc_ub(buf, pos + 4) == 99 && edc_ub(buf, pos + 5) == 116 &&
   edc_ub(buf, pos + 6) == 40) ? 1 : 0;

/// Walks backward from pos to locate matching '(' for ')' at pos.
effect(mmap) fn edc_find_lparen_step(acc:int, _i:int, st:int) -> int =
  let buf = buf_u64(st, 0) in
  let done = buf_u64(st, 24) in
  (done == 1 || acc <= 0) ? acc : (
    let c = edc_ub(buf, acc - 1) in
    c == 40 ? (
      let zd = buf_set_u64(st, 24, 1) in
      (acc - 1) + (zd & 0)
    ) : (
      (c == 10 || c == 59) ? (
        let zd = buf_set_u64(st, 24, 1) in
        (0 - 1) + (zd & 0)
      ) : (acc - 1)
    )
  );

/// Checks if an effect(...) annotation immediately precedes fn at pos.
effect(mmap) fn edc_has_effect_before(st:int, pos:int) -> int =
  let buf = buf_u64(st, 0) in
  let p0 = iterate(edc_skip_ws_back, 64, pos, st) in
  (p0 <= 0 || edc_ub(buf, p0 - 1) != 41) ? 0 : (
    let zd0 = buf_set_u64(st, 24, 0) in
    let lp = iterate(edc_find_lparen_step, 512, p0 - 1 + (zd0 & 0), st) in
    (lp < 6 || buf_u64(st, 24) == 0) ? 0 :
    edc_match_effect_open(buf, lp - 6, buf_u64(st, 8))
  );

/// Returns 1 when buf[pos..] matches "fn" followed by whitespace and "main(".
effect(mmap) fn edc_is_fn_main(st:int, pos:int) -> int =
  let buf = buf_u64(st, 0) in
  let n = buf_u64(st, 8) in
  (pos + 7 > n || edc_ub(buf, pos) != 102 || edc_ub(buf, pos + 1) != 110) ? 0 :
  (pos > 0 && (edc_ub(buf, pos - 1) == 95 || (edc_ub(buf, pos - 1) >= 97 && edc_ub(buf, pos - 1) <= 122) || (edc_ub(buf, pos - 1) >= 65 && edc_ub(buf, pos - 1) <= 90))) ? 0 :
  (bslice_is_ws(edc_ub(buf, pos + 2)) == 0) ? 0 : (
    let p1 = iterate(edc_skip_ws, 16, pos + 2, st) in
    (p1 + 5 > n) ? 0 :
    (edc_ub(buf, p1) == 109 && edc_ub(buf, p1 + 1) == 97 && edc_ub(buf, p1 + 2) == 105 && edc_ub(buf, p1 + 3) == 110) ? (
      let p2 = iterate(edc_skip_ws, 16, p1 + 4, st) in
      (p2 < n && edc_ub(buf, p2) == 40) ? 1 : 0
    ) : 0
  );

/// Returns 1 when buf[pos..] matches silent discard "let _ = sys_".
effect(mmap) fn edc_is_silent_sys(st:int, pos:int) -> int =
  let buf = buf_u64(st, 0) in
  let n = buf_u64(st, 8) in
  (pos + 10 > n || edc_ub(buf, pos) != 108 || edc_ub(buf, pos + 1) != 101 || edc_ub(buf, pos + 2) != 116) ? 0 :
  (bslice_is_ws(edc_ub(buf, pos + 3)) == 0) ? 0 : (
    let p1 = iterate(edc_skip_ws, 16, pos + 3, st) in
    (p1 + 2 >= n || edc_ub(buf, p1) != 95 || bslice_is_ws(edc_ub(buf, p1 + 1)) == 0) ? 0 : (
      let p2 = iterate(edc_skip_ws, 16, p1 + 1, st) in
      (p2 + 2 >= n || edc_ub(buf, p2) != 61) ? 0 : (
        let p3 = iterate(edc_skip_ws, 16, p2 + 1, st) in
        (p3 + 4 > n) ? 0 :
        (edc_ub(buf, p3) == 115 && edc_ub(buf, p3 + 1) == 121 && edc_ub(buf, p3 + 2) == 115 && edc_ub(buf, p3 + 3) == 95) ? 1 : 0
      )
    )
  );

/// Returns 1 when stderr literal at buf[pos..] begins with a structured prefix.
effect(mmap) fn edc_is_struct_prefix(buf:int, pos:int, n:int) -> int =
  (pos + 3 <= n && edc_ub(buf, pos) == 69 && edc_ub(buf, pos + 1) == 82 && edc_ub(buf, pos + 2) == 82) ? 1 :
  (pos + 3 <= n && edc_ub(buf, pos) == 71 && edc_ub(buf, pos + 1) == 83 && edc_ub(buf, pos + 2) == 95) ? 1 :
  (pos + 4 <= n && edc_ub(buf, pos) == 87 && edc_ub(buf, pos + 1) == 65 && edc_ub(buf, pos + 2) == 82 && edc_ub(buf, pos + 3) == 78) ? 1 :
  (pos + 4 <= n && edc_ub(buf, pos) == 70 && edc_ub(buf, pos + 1) == 65 && edc_ub(buf, pos + 2) == 73 && edc_ub(buf, pos + 3) == 76) ? 1 :
  (pos + 6 <= n && edc_ub(buf, pos) == 85 && edc_ub(buf, pos + 1) == 115 && edc_ub(buf, pos + 2) == 97 && edc_ub(buf, pos + 3) == 103 && edc_ub(buf, pos + 4) == 101 && edc_ub(buf, pos + 5) == 58) ? 1 :
  (pos + 2 <= n && edc_ub(buf, pos) == 92 && edc_ub(buf, pos + 1) == 110) ? 1 :
  (pos + 3 <= n && edc_ub(buf, pos) == 39 && edc_ub(buf, pos + 1) == 92 && edc_ub(buf, pos + 2) == 110) ? 1 :
  (pos + 8 <= n && edc_ub(buf, pos) == 32 && edc_ub(buf, pos + 1) == 111 && edc_ub(buf, pos + 2) == 112 && edc_ub(buf, pos + 3) == 116 && edc_ub(buf, pos + 4) == 105 && edc_ub(buf, pos + 5) == 111 && edc_ub(buf, pos + 6) == 110 && edc_ub(buf, pos + 7) == 32) ? 1 : 0;

/// Returns 1 when buf[pos..] is sys_write(2, "...") with an unstructured literal.
effect(mmap) fn edc_is_bad_stderr_write(st:int, pos:int) -> int =
  let buf = buf_u64(st, 0) in
  let n = buf_u64(st, 8) in
  (pos + 12 > n) ? 0 :
  (edc_ub(buf, pos) == 115 && edc_ub(buf, pos + 1) == 121 && edc_ub(buf, pos + 2) == 115 &&
   edc_ub(buf, pos + 3) == 95 && edc_ub(buf, pos + 4) == 119 && edc_ub(buf, pos + 5) == 114 &&
   edc_ub(buf, pos + 6) == 105 && edc_ub(buf, pos + 7) == 116 && edc_ub(buf, pos + 8) == 101) ? (
    let p0 = iterate(edc_skip_ws, 16, pos + 9, st) in
    (p0 >= n || edc_ub(buf, p0) != 40) ? 0 : (
      let p1 = iterate(edc_skip_ws, 16, p0 + 1, st) in
      (p1 >= n || edc_ub(buf, p1) != 50) ? 0 : (
        let p2 = iterate(edc_skip_ws, 16, p1 + 1, st) in
        (p2 >= n || edc_ub(buf, p2) != 44) ? 0 : (
          let p3 = iterate(edc_skip_ws, 16, p2 + 1, st) in
          (p3 >= n || edc_ub(buf, p3) != 34) ? 0 : (
            edc_is_struct_prefix(buf, p3 + 1, n) == 1 ? 0 : 1
          )
        )
      )
    )
  ) : 0;

/// Scans one byte index in source buffer, fast-rejecting non-trigger bytes before state loads.
effect(mmap) fn edc_scan_step(errs:int, i:int, st:int) -> int =
  let buf = buf_u64(st, 0) in
  let c = edc_ub(buf, i) in
  (c != 47 && c != 102 && c != 108 && c != 115) ? errs : (
    let skip_to = buf_u64(st, 16) in
    i < skip_to ? errs : (
      let n = buf_u64(st, 8) in
      (c == 47) ? (
        (i + 1 < n && edc_ub(buf, i + 1) == 47) ? (
          let eol = iterate(edc_skip_line, 4096, i + 2, st) in
          let zs = buf_set_u64(st, 16, eol + 1) in
          errs + (zs & 0)
        ) : errs
      ) : (c == 102) ? (
        edc_is_fn_main(st, i) == 1 ? (edc_has_effect_before(st, i) == 1 ? errs : (errs + 1)) : errs
      ) : (c == 108) ? (
        edc_is_silent_sys(st, i) == 1 ? (errs + 1) : errs
      ) : (
        edc_is_bad_stderr_write(st, i) == 1 ? (errs + 1) : errs
      )
    )
  );

/// Scans an entire source buffer of length n and returns violation count.
effect(mmap) fn edc_scan_buf(st:int, buf:int, n:int) -> int =
  let z = buf_set_u64(st, 0, buf) + buf_set_u64(st, 8, n) + buf_set_u64(st, 16, 0) in
  iterate(edc_scan_step, n, 0 + (z & 0), st);

/// Opens, reads, and scans a single source file for contract violations.
effect(mmap, fs_ro, openat, read, close) fn edc_scan_file(st:int, buf:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let nr = sys_read(fd, buf, 524288) in
    let zc = sys_close(fd) in
    nr < 0 ? (0 - 1) : (edc_scan_buf(st, buf, nr) + (zc & 0))
  );

/// Checks whether argument pointer p matches --help.
effect(mmap) fn edc_eq_help(p:int) -> int =
  (edc_ub(p, 0) == 45 && edc_ub(p, 1) == 45 && edc_ub(p, 2) == 104 &&
   edc_ub(p, 3) == 101 && edc_ub(p, 4) == 108 && edc_ub(p, 5) == 112 && edc_ub(p, 6) == 0) ? 1 : 0;

/// Checks whether argument pointer p matches -h.
effect(mmap) fn edc_eq_h(p:int) -> int =
  (edc_ub(p, 0) == 45 && edc_ub(p, 1) == 104 && edc_ub(p, 2) == 0) ? 1 : 0;

/// Runs built-in positive and negative selftests for entrypoint & diagnostic contract.
effect(mmap, write, exit_group) fn edc_selftest(st:int) -> int =
  let b = st + 128 in
  let z1 = (buf_set_u64(b, 0, 7289203967150941797) & 0) + (buf_set_u64(b, 8, 8462108013161113976) & 0) + (buf_set_u64(b, 16, 7020303052672346480) & 0) + (buf_set_u64(b, 24, 2323344073922473577) & 0) + (buf_set_u64(b, 32, 8751373947820600937) & 0) + (buf_set_u64(b, 40, 3470151509229264755) & 0) + (edc_sb(b, 48, 41) & 0) + (edc_sb(b, 49, 59) & 0) in
  let c1 = edc_scan_buf(st, b + (z1 & 0), 50) in
  let z2 = (buf_set_u64(b, 0, 2913381876118875750) & 0) + (buf_set_u64(b, 8, 8389758743040827433) & 0) + (edc_sb(b, 16, 32) & 0) + (edc_sb(b, 17, 61) & 0) + (edc_sb(b, 18, 32) & 0) + (edc_sb(b, 19, 48) & 0) + (edc_sb(b, 20, 59) & 0) in
  let c2 = edc_scan_buf(st, b + (z2 & 0), 21) in
  let z3 = (buf_set_u64(b, 0, 7145088779075085925) & 0) + (buf_set_u64(b, 8, 7955081153964371820) & 0) + (buf_set_u64(b, 16, 2317427937938337056) & 0) + (buf_set_u64(b, 24, 4404648453127290413) & 0) + (buf_set_u64(b, 32, 4404625028564741152) & 0) + (buf_set_u64(b, 40, 8028901497305133856) & 0) + (buf_set_u64(b, 48, 7955925578017170803) & 0) + (edc_sb(b, 56, 32) & 0) + (edc_sb(b, 57, 48) & 0) + (edc_sb(b, 58, 59) & 0) in
  let c3 = edc_scan_buf(st, b + (z3 & 0), 59) in
  let z4 = (buf_set_u64(b, 0, 8586240659833644645) & 0) + (buf_set_u64(b, 8, 7955081153964435826) & 0) + (buf_set_u64(b, 16, 2317427937938337056) & 0) + (buf_set_u64(b, 24, 4404648453127290413) & 0) + (buf_set_u64(b, 32, 7598266773170385696) & 0) + (buf_set_u64(b, 40, 4981579512017347956) & 0) + (buf_set_u64(b, 48, 3180214656297882194) & 0) + (edc_sb(b, 56, 32) & 0) + (edc_sb(b, 57, 55) & 0) + (edc_sb(b, 58, 41) & 0) + (edc_sb(b, 59, 59) & 0) in
  let c4 = edc_scan_buf(st, b + (z4 & 0), 60) in
  let z5 = (buf_set_u64(b, 0, 8586240659833644645) & 0) + (buf_set_u64(b, 8, 7955081153964435826) & 0) + (buf_set_u64(b, 16, 2317427937938337056) & 0) + (buf_set_u64(b, 24, 4404648453127290413) & 0) + (buf_set_u64(b, 32, 7598266773170385696) & 0) + (buf_set_u64(b, 40, 8007998461610321268) & 0) + (buf_set_u64(b, 48, 2969033428272640111) & 0) + (edc_sb(b, 56, 59) & 0) in
  let c5 = edc_scan_buf(st, b + (z5 & 0), 57) in
  (c1 == 0 && c2 == 1 && c3 == 1 && c4 == 0 && c5 == 1) ? (
    let w = sys_write(1, "GS_ENTRY_DIAG_CONTRACT_GATE_SELFTEST=PASS cases=5/5\n", 52) in
    sys_exit(w == 52 ? 0 : 1)
  ) : (
    let w = sys_write(2, "GS_ENTRY_DIAG_CONTRACT_GATE_SELFTEST=FAIL\n", 42) in
    sys_exit(1 + (w & 0))
  );

/// Scans one file path from the CLI argument list.
effect(mmap, fs_ro, openat, read, close) fn edc_files_step(acc:int, idx:int, st:int) -> int =
  acc < 0 ? acc : (
    let buf = buf_u64(st, 64) in
    let r = edc_scan_file(st, buf, cli_argv_ptr(idx + 1)) in
    r < 0 ? (0 - 1) : (acc + r)
  );

/// CLI entry point dispatching help, selftest, or file scanning.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(589824) in
  mem <= 0 ? sys_exit(1) :
  let st = mem in
  let buf = mem + 4096 in
  let zbuf = buf_set_u64(st, 64, buf) in
  let argc = cli_argc() + (zbuf & 0) in
  argc < 2 ? (
    let w = sys_write(2, "GS_ENTRY_DIAG_CONTRACT_GATE=ERR reason=invalid_args\n", 52) in
    sys_exit(2 + (w & 0))
  ) : (
    let a1 = cli_argv_ptr(1) in
    (argc == 2 && (edc_eq_help(a1) == 1 || edc_eq_h(a1) == 1)) ? (
      let w = sys_write(1, "Usage: gs_entry_diag_contract_gate [--selftest|--help|<file1.gs> ...]\n", 70) in
      sys_exit(w == 70 ? 0 : 1)
    ) :
    (argc == 2 && bslice_is_selftest(a1) == 1) ? edc_selftest(st) :
    (edc_ub(a1, 0) == 45) ? (
      let w = sys_write(2, "GS_ENTRY_DIAG_CONTRACT_GATE=ERR reason=invalid_args\n", 52) in
      sys_exit(2 + (w & 0))
    ) : (
      let errs = iterate(edc_files_step, argc - 1, 0, st) in
      errs < 0 ? (
        let w = sys_write(2, "GS_ENTRY_DIAG_CONTRACT_GATE=ERR reason=open_failed\n", 51) in
        sys_exit(2 + (w & 0))
      ) : errs == 0 ? (
        let w = sys_write(1, "GS_ENTRY_DIAG_CONTRACT_GATE=PASS\n", 33) in
        sys_exit(w == 33 ? 0 : 1)
      ) : (
        let w = sys_write(2, "GS_ENTRY_DIAG_CONTRACT_GATE=FAIL\n", 33) in
        sys_exit(1 + (w & 0))
      )
    )
  );
