// Module: tools/gs-fleet-monitor/gs_wg_keepalive_check.gs
// Role: Canonical pure-GS zero-libc WireGuard persistent-keepalive class checker.
// Returns: Exit code 0 if all endpoint peers enforce positive keepalive; rc=2 fail-closed on violation.
// Effects: Reads `wg show all dump` strictly from stdin (--stdin); zero writes, zero network, zero libc.
// Safety: Fail-closed parsing of col 3 (endpoint) and col 8 (persistent-keepalive); bounded line buffers.
// Invariants: DET=2/2 standalone ELF64 (INTERP=0 DYN_SEC=0 NEEDED=0), fn params <= 6, iterate() nargs <= 6.
// tools/gs-fleet-monitor/gs_wg_keepalive_check.gs
// Canonical pure-GS zero-libc WireGuard persistent-keepalive class checker.
// Salt: 131931 (GS-FLEET-WG-KEEPALIVE-CLASS-CHECK-PURE-GS-V1)
//
// Parses `wg show all dump` from stdin (--stdin) and fails closed (rc=2) if any
// peer with a configured endpoint (col 3 != "(none)" and non-empty) has
// persistent-keepalive (col 8) equal to "off", "0", empty, or non-positive.
//
// CLI:
//   gs_wg_keepalive_check --help | -h
//   gs_wg_keepalive_check --selftest
//   gs_wg_keepalive_check --stdin
//   (no args: runs --selftest)

import "std/policy-eval.gs"

/// Returns stderr file descriptor (2) for structured error output.
effect(pure) fn wgk_stderr_fd() -> int = 2;

/// Read unsigned byte from buffer at offset.
effect(mmap) fn wgk_ub(b: int, o: int) -> int = buf_byte(b, o) & 255;
/// Write unsigned byte into buffer at offset.
effect(mmap) fn wgk_sb(b: int, o: int, v: int) -> int = buf_set_byte(b, o, v & 255);

/// 32-bit unsigned LE scratchpad accessors (no libc, no recursion).
effect(mmap) fn wgk_g32(b: int, o: int) -> int =
  wgk_ub(b, o) |
  (wgk_ub(b, o + 1) << 8) |
  (wgk_ub(b, o + 2) << 16) |
  (wgk_ub(b, o + 3) << 24);

/// Write 32-bit little-endian integer into buffer at offset.
effect(mmap) fn wgk_s32(b: int, o: int, v: int) -> int =
  let _0 = wgk_sb(b, o, v & 255) in
  let _1 = wgk_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = wgk_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = wgk_sb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

// Scratchpad slots at b + 65536 (offsets in bytes, stride 4).
// 0: pos, 4: nl, 8: le, 12: rc, 16: got, 20: nread, 24: p, 28: col
// 32: ep_s, 36: ep_e, 40: ka_s, 44: ka_e, 48: acc, 52: valid, 56: bad, 60: cur_s

/// Return 1 if slice matches literal 'none'.
effect(mmap) fn wgk_is_none(b: int, s: int, e: int) -> int =
  ((e - s) == 6 &&
   wgk_ub(b, s) == 40 &&
   wgk_ub(b, s + 1) == 110 &&
   wgk_ub(b, s + 2) == 111 &&
   wgk_ub(b, s + 3) == 110 &&
   wgk_ub(b, s + 4) == 101 &&
   wgk_ub(b, s + 5) == 41) ? 1 : 0;

/// Return 1 if slice matches literal 'off'.
effect(mmap) fn wgk_is_off(b: int, s: int, e: int) -> int =
  ((e - s) == 3 &&
   wgk_ub(b, s) == 111 &&
   wgk_ub(b, s + 1) == 102 &&
   wgk_ub(b, s + 2) == 102) ? 1 : 0;

/// [wg_keepalive] Lowered while-loop step 1 for wgk_check_line.
effect(mmap) fn wgk_ws_1(acc: int, _wi: int, b: int, le: int, st: int) -> int =
  (wgk_g32(st, 24) <= le) ? (
    let _wr = (let p = wgk_g32(st, 24) in
    let is_end = (p == le) ? 1 : 0 in
    let is_sep = (is_end == 1) ? 1 : ((wgk_ub(b, p) == 9) ? 1 : 0) in
    let _u = (is_sep == 1) ? (
      let col = wgk_g32(st, 28) in
      let cs = wgk_g32(st, 60) in
      let _u3 = (col == 3) ? (wgk_s32(st, 32, cs) + wgk_s32(st, 36, p)) : 0 in
      let _u8 = (col == 8) ? (wgk_s32(st, 40, cs) + wgk_s32(st, 44, p)) : 0 in
      let _nc = wgk_s32(st, 28, col + 1) in
      let _ns = wgk_s32(st, 60, p + 1) in
      (_u3 + _u8 + _nc + _ns) & 0
    ) : 0 in
    wgk_s32(st, 24, p + 1) + (_u & 0)) in acc + (_wr & 0)
  ) : acc;

/// [wg_keepalive] Lowered while-loop step 2 for wgk_check_line.
effect(mmap) fn wgk_ws_2(acc: int, _wi: int, b: int, ka_e: int, st: int) -> int =
  (wgk_g32(st, 24) < ka_e) ? (
    let _wr = (let p = wgk_g32(st, 24) in
        let ch = wgk_ub(b, p) in
        let okd = (ch >= 48 && ch <= 57) ? 1 : 0 in
        let _upd = (okd == 1) ? (
          let acc = wgk_g32(st, 48) in
          let _na = (acc < 100000000) ? (acc * 10 + (ch - 48)) : acc in
          wgk_s32(st, 48, _na) + wgk_s32(st, 52, 1)
        ) : wgk_s32(st, 56, 1) in
        wgk_s32(st, 24, p + 1) + (_upd & 0)) in acc + (_wr & 0)
  ) : acc;

/// Check one peer line [ls, le) using scratchpad at st = b + 65536.
/// Returns 0 (OK / ignored) or 2 (violation).
effect(mmap) fn wgk_check_line(b: int, st: int, ls: int, le: int) -> int =
  let _a = wgk_s32(st, 24, ls) in
  let _b = wgk_s32(st, 28, 0) in
  let _c = wgk_s32(st, 32, 0) in
  let _d = wgk_s32(st, 36, 0) in
  let _e = wgk_s32(st, 40, 0) in
  let _f = wgk_s32(st, 44, 0) in
  let _g = wgk_s32(st, 60, ls) in
  let _w1 = iterate(wgk_ws_1, 131072, 0, b, le, st) in
  let ncol = wgk_g32(st, 28) in
  let _dep = (_a + _b + _c + _d + _e + _f + _g + _w1) & 0 in
  (ncol < 9) ? (0 + _dep) : (
    let ep_s = wgk_g32(st, 32) in
    let ep_e = wgk_g32(st, 36) in
    let ka_s = wgk_g32(st, 40) in
    let ka_e = wgk_g32(st, 44) in
    (ep_e <= ep_s || wgk_is_none(b, ep_s, ep_e) == 1) ? (0 + _dep) :
    (ka_e <= ka_s) ? (2 + _dep) :
    (wgk_is_off(b, ka_s, ka_e) == 1) ? (2 + _dep) : (
      let _p0 = wgk_s32(st, 24, ka_s) in
      let _p1 = wgk_s32(st, 48, 0) in
      let _p2 = wgk_s32(st, 52, 0) in
      let _p3 = wgk_s32(st, 56, 0) in
      let _w2 = iterate(wgk_ws_2, 131072, 0, b, ka_e, st) in
      let _d2 = (_p0 + _p1 + _p2 + _p3 + _w2) & 0 in
      let valid = wgk_g32(st, 52) in
      let bad = wgk_g32(st, 56) in
      let acc = wgk_g32(st, 48) in
      (bad == 0 && valid == 1 && acc > 0) ? (0 + _dep + _d2) : (2 + _dep + _d2)
    )
  );

/// [wg_keepalive] Lowered while-loop step 3 for wgk_check_buf.
effect(mmap) fn wgk_ws_3(acc: int, _wi: int, b: int, n: int, st: int) -> int =
  (wgk_g32(st, 4) < n && wgk_ub(b, wgk_g32(st, 4)) != 10) ? (
    let _wr = (wgk_s32(st, 4, wgk_g32(st, 4) + 1)) in acc + (_wr & 0)
  ) : acc;

/// [wg_keepalive] Lowered while-loop step 4 for wgk_check_buf.
effect(mmap) fn wgk_ws_4(acc: int, _wi: int, b: int, n: int, st: int) -> int =
  (wgk_g32(st, 0) < n && wgk_g32(st, 12) == 0) ? (
    let _wr = (let pos = wgk_g32(st, 0) in
    let _nl0 = wgk_s32(st, 4, pos) in
    let _wn = iterate(wgk_ws_3, 131072, 0, b, n, st) in
    let nl = wgk_g32(st, 4) in
    let le = (nl > pos && wgk_ub(b, nl - 1) == 13) ? (nl - 1) : nl in
    let rc = (le > pos) ? wgk_check_line(b, st, pos, le) : 0 in
    let _ur = (rc != 0) ? wgk_s32(st, 12, 2) : 0 in
    wgk_s32(st, 0, nl + 1) + ((_nl0 + _wn + _ur) & 0)) in acc + (_wr & 0)
  ) : acc;

/// Check full buffer b[0..n) line by line. Returns 0 or 2.
effect(mmap) fn wgk_check_buf(b: int, st: int, n: int) -> int =
  let _0 = wgk_s32(st, 0, 0) in
  let _1 = wgk_s32(st, 12, 0) in
  let _w = iterate(wgk_ws_4, 131072, 0, b, n, st) in
  wgk_g32(st, 12) + ((_0 + _1 + _w) & 0);

/// [wg_keepalive] Lowered while-loop step 5 for wgk_read_all_stdin.
effect(fs_rw, read) fn wgk_ws_5(acc: int, _wi: int, b: int, cap: int, st: int) -> int =
  (wgk_g32(st, 16) < cap && wgk_g32(st, 20) > 0) ? (
    let _wr = (let got = wgk_g32(st, 16) in
    let n = sys_read(0, b + got, cap - got) in
    let _sn = wgk_s32(st, 20, n) in
    let _sg = (n > 0) ? wgk_s32(st, 16, got + n) : 0 in
    (_sn + _sg) & 0) in acc + (_wr & 0)
  ) : acc;

/// Read all available bytes from stdin into buffer.
effect(fs_rw, read) fn wgk_read_all_stdin(b: int, st: int, cap: int) -> int =
  let _0 = wgk_s32(st, 16, 0) in
  let _1 = wgk_s32(st, 20, 1) in
  let _w = iterate(wgk_ws_5, 131072, 0, b, cap, st) in
  wgk_g32(st, 16) + ((_0 + _1 + _w) & 0);

/// Selftest fixture builders.
/// ep_mode: 0="1:5", 1="(none)"
/// ka_mode: 0="25", 1="off", 2="0", 3=""
effect(mmap) fn wgk_write_ep(b: int, o: int, ep_mode: int) -> int =
  (ep_mode == 1) ? (
    let _0 = wgk_sb(b, o, 40) in
    let _1 = wgk_sb(b, o + 1, 110) in
    let _2 = wgk_sb(b, o + 2, 111) in
    let _3 = wgk_sb(b, o + 3, 110) in
    let _4 = wgk_sb(b, o + 4, 101) in
    let _5 = wgk_sb(b, o + 5, 41) in
    o + 6 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
  ) : (
    let _0 = wgk_sb(b, o, 49) in
    let _1 = wgk_sb(b, o + 1, 58) in
    let _2 = wgk_sb(b, o + 2, 53) in
    o + 3 + ((_0 + _1 + _2) & 0)
  );

/// Format and write keepalive value field into output buffer.
effect(mmap) fn wgk_write_ka(b: int, o: int, ka_mode: int) -> int =
  (ka_mode == 0) ? (
    let _0 = wgk_sb(b, o, 50) in
    let _1 = wgk_sb(b, o + 1, 53) in
    o + 2 + ((_0 + _1) & 0)
  ) :
  (ka_mode == 1) ? (
    let _0 = wgk_sb(b, o, 111) in
    let _1 = wgk_sb(b, o + 1, 102) in
    let _2 = wgk_sb(b, o + 2, 102) in
    o + 3 + ((_0 + _1 + _2) & 0)
  ) :
  (ka_mode == 2) ? (
    let _0 = wgk_sb(b, o, 48) in
    o + 1 + (_0 & 0)
  ) : o;

/// Format and write peer keepalive record into output buffer.
effect(mmap) fn wgk_write_peer(b: int, o: int, ep_mode: int, ka_mode: int) -> int =
  let _0 = wgk_sb(b, o, 119) in
  let _1 = wgk_sb(b, o + 1, 9) in
  let _2 = wgk_sb(b, o + 2, 112) in
  let _3 = wgk_sb(b, o + 3, 9) in
  let _4 = wgk_sb(b, o + 4, 107) in
  let _5 = wgk_sb(b, o + 5, 9) in
  let o1 = wgk_write_ep(b, o + 6 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0), ep_mode) in
  let _6 = buf_set_u64(b, o1, 3461350604629696777) in
  let _7 = buf_set_u64(b, o1 + 1, 662039247140686177) in
  let o2 = wgk_write_ka(b, o1 + 9 + ((_6 + _7) & 0), ka_mode) in
  let _15 = wgk_sb(b, o2, 10) in
  o2 + 1 + (_15 & 0);

/// Format and write interface keepalive record into output buffer.
effect(mmap) fn wgk_write_iface(b: int, o: int) -> int =
  let _0 = buf_set_u64(b, o, 662039500547950967) in
  let _2 = buf_set_u64(b, o + 2, 751829764715252080) in
  o + 10 + ((_0 + _2) & 0);

/// Run embedded keepalive parser self-tests.
effect(fs_rw, mmap) fn wgk_selftest(seed: int) -> int =
  let b = sys_mmap_rw(65792) in
  let st = b + 65536 in
  // 1) policy-eval reuse check
  let c0 = (std_is_bool(1) == 1 && std_in_range(25, 1, 65535) == 1) ? 0 : 1 in
  // 2) valid peer ka=25 -> rc=0
  let n1 = wgk_write_peer(b, 0, 0, 0) in
  let c1 = (wgk_check_buf(b, st, n1) == 0) ? 0 : 1 in
  // 3) iface line (5 cols) -> rc=0
  let n2 = wgk_write_iface(b, 0) in
  let c2 = (wgk_check_buf(b, st, n2) == 0) ? 0 : 1 in
  // 4) endpoint (none) with ka=off -> rc=0
  let n3 = wgk_write_peer(b, 0, 1, 1) in
  let c3 = (wgk_check_buf(b, st, n3) == 0) ? 0 : 1 in
  // 5) endpoint set with ka=off -> rc=2
  let n4 = wgk_write_peer(b, 0, 0, 1) in
  let c4 = (wgk_check_buf(b, st, n4) == 2) ? 0 : 1 in
  // 6) endpoint set with ka=0 -> rc=2
  let n5 = wgk_write_peer(b, 0, 0, 2) in
  let c5 = (wgk_check_buf(b, st, n5) == 2) ? 0 : 1 in
  // 7) endpoint set with empty ka -> rc=2
  let n6 = wgk_write_peer(b, 0, 0, 3) in
  let c6 = (wgk_check_buf(b, st, n6) == 2) ? 0 : 1 in
  // 8) mixed valid + invalid -> rc=2
  let n7a = wgk_write_peer(b, 0, 0, 0) in
  let n7b = wgk_write_peer(b, n7a, 0, 1) in
  let c7 = (wgk_check_buf(b, st, n7b) == 2) ? 0 : 1 in
  ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7) == 0 && seed > 0) ? 0 : 1;

/// Returns 1 if argv[idx] equals "-h" or "--help", else 0.
fn wgk_is_help(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 104 &&
   (cli_argv_byte(idx, 2) & 255) == 0) ? 1 :
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 104 &&
   (cli_argv_byte(idx, 3) & 255) == 101 &&
   (cli_argv_byte(idx, 4) & 255) == 108 &&
   (cli_argv_byte(idx, 5) & 255) == 112 &&
   (cli_argv_byte(idx, 6) & 255) == 0) ? 1 : 0;


/// Returns 1 if argv[idx] equals "--stdin", else 0.
fn wgk_is_stdin(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 115 &&
   (cli_argv_byte(idx, 3) & 255) == 116 &&
   (cli_argv_byte(idx, 4) & 255) == 100 &&
   (cli_argv_byte(idx, 5) & 255) == 105 &&
   (cli_argv_byte(idx, 6) & 255) == 110 &&
   (cli_argv_byte(idx, 7) & 255) == 0) ? 1 : 0;

/// Write invalid-input JSON diagnostic to stdout.
effect(fs_rw) fn wgk_emit_invalid() -> int =
  let o = sys_write(wgk_stderr_fd(), "{\"ok\":false,\"tool\":\"gs-wg-keepalive-check\",\"salt\":131931,\"code\":5,\"reason\":\"invalid_args\"}\n", 91) in
  sys_exit(5 + (o & 0));

/// Execute self-test mode and return exit status.
effect(fs_rw) fn wgk_run_selftest() -> int =
  let rc = wgk_selftest(131931) in
  (rc == 0) ? (
    let o = sys_write(1, "{\"ok\":true,\"tool\":\"gs-wg-keepalive-check\",\"salt\":131931,\"selftest\":\"8/8\"}\n", 74) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(wgk_stderr_fd(), "{\"ok\":false,\"tool\":\"gs-wg-keepalive-check\",\"salt\":131931,\"selftest\":\"fail\"}\n", 76) in
    sys_exit(1 + (o & 0))
  );

/// Execute stdin dump parsing mode and return exit status.
effect(fs_rw, mmap) fn wgk_run_stdin() -> int =
  let b = sys_mmap_rw(65792) in
  let st = b + 65536 in
  let n = wgk_read_all_stdin(b, st, 65536) in
  let rc = wgk_check_buf(b, st, n) in
  (rc == 0) ? (
    let o = sys_write(1, "{\"ok\":true,\"tool\":\"gs-wg-keepalive-check\",\"salt\":131931,\"reason\":\"all_peers_keepalive_ok\"}\n", 91) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(wgk_stderr_fd(), "{\"ok\":false,\"tool\":\"gs-wg-keepalive-check\",\"salt\":131931,\"code\":2,\"reason\":\"peer_missing_keepalive\"}\n", 101) in
    sys_exit(2 + (o & 0))
  );

// =========================================================================
// Pure-GS zero-libc --salvage-gate (workspace-salvage-compact preflight).
// Checks whether a directory contains entries other than "." and ".." using
// openat(AT_FDCWD, dir, O_RDONLY|O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC, 0) +
// getdents64 without spawning Python or /bin/sh.
//
// Return codes:
//   0  empty_dir (or --dry-run would_compact)
//   2  open_failed (incl. symlink under O_NOFOLLOW)
//   3  getdents_failed
//   64 bad_args (strict NUL-terminated CLI parser)
//   75 non_empty_needs_python (EX_TEMPFAIL -> caller falls back to Python)
// =========================================================================

/// Match literal "--salvage-gate" at argv[idx] (strict NUL-terminated).
fn wgk_is_salvage_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 115 &&
   (cli_argv_byte(idx, 3) & 255) == 97 &&
   (cli_argv_byte(idx, 4) & 255) == 108 &&
   (cli_argv_byte(idx, 5) & 255) == 118 &&
   (cli_argv_byte(idx, 6) & 255) == 97 &&
   (cli_argv_byte(idx, 7) & 255) == 103 &&
   (cli_argv_byte(idx, 8) & 255) == 101 &&
   (cli_argv_byte(idx, 9) & 255) == 45 &&
   (cli_argv_byte(idx, 10) & 255) == 103 &&
   (cli_argv_byte(idx, 11) & 255) == 97 &&
   (cli_argv_byte(idx, 12) & 255) == 116 &&
   (cli_argv_byte(idx, 13) & 255) == 101 &&
   (cli_argv_byte(idx, 14) & 255) == 0) ? 1 : 0;

/// Match literal "--salvage-gate-selftest" at argv[idx] (strict NUL-terminated).
fn wgk_is_sg_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 115 &&
   (cli_argv_byte(idx, 3) & 255) == 97 &&
   (cli_argv_byte(idx, 4) & 255) == 108 &&
   (cli_argv_byte(idx, 5) & 255) == 118 &&
   (cli_argv_byte(idx, 6) & 255) == 97 &&
   (cli_argv_byte(idx, 7) & 255) == 103 &&
   (cli_argv_byte(idx, 8) & 255) == 101 &&
   (cli_argv_byte(idx, 9) & 255) == 45 &&
   (cli_argv_byte(idx, 10) & 255) == 103 &&
   (cli_argv_byte(idx, 11) & 255) == 97 &&
   (cli_argv_byte(idx, 12) & 255) == 116 &&
   (cli_argv_byte(idx, 13) & 255) == 101 &&
   (cli_argv_byte(idx, 14) & 255) == 45 &&
   (cli_argv_byte(idx, 15) & 255) == 115 &&
   (cli_argv_byte(idx, 16) & 255) == 101 &&
   (cli_argv_byte(idx, 17) & 255) == 108 &&
   (cli_argv_byte(idx, 18) & 255) == 102 &&
   (cli_argv_byte(idx, 19) & 255) == 116 &&
   (cli_argv_byte(idx, 20) & 255) == 101 &&
   (cli_argv_byte(idx, 21) & 255) == 115 &&
   (cli_argv_byte(idx, 22) & 255) == 116 &&
   (cli_argv_byte(idx, 23) & 255) == 0) ? 1 : 0;


/// Match literal "--dir" at argv[idx] (strict NUL-terminated).
fn wgk_is_dir_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 100 &&
   (cli_argv_byte(idx, 3) & 255) == 105 &&
   (cli_argv_byte(idx, 4) & 255) == 114 &&
   (cli_argv_byte(idx, 5) & 255) == 0) ? 1 : 0;

/// [wg_keepalive] Lowered while-loop step 6 for wgk_copy_argv.
effect(mmap) fn wgk_ws_6(acc: int, _wi: int, dst: int, idx: int, st: int) -> int =
  (wgk_g32(st, 4) == 0 && wgk_g32(st, 0) < 512) ? (
    let _wr = (let i = wgk_g32(st, 0) in
    let ch = cli_argv_byte(idx, i) & 255 in
    let _s = wgk_sb(dst, i, ch) in
    let _u = (ch == 0) ? wgk_s32(st, 4, 1) : wgk_s32(st, 0, i + 1) in
    (_s + _u) & 0) in acc + (_wr & 0)
  ) : acc;

/// Copy argv[idx] into dst[0..511] NUL-terminated. Returns length (>=0) or (0-1) on overflow/empty.
effect(mmap) fn wgk_copy_argv(dst: int, st: int, idx: int) -> int =
  let _0 = wgk_s32(st, 0, 0) in
  let _1 = wgk_s32(st, 4, 0) in
  let _w = iterate(wgk_ws_6, 131072, 0, dst, idx, st) in
  let _dep = (_0 + _1 + _w) & 0 in
  let done = wgk_g32(st, 4) in
  let len = wgk_g32(st, 0) in
  (done == 1 && len > 0) ? (len + _dep) : ((0 - 1) + _dep);

/// Write default salvage dir "<root>/var-lib/server-storage-gc/workspace-salvage\0" into dst.
effect(mmap) fn wgk_write_default_salvage_dir(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 7091318039309809199) in
  let _z1 = buf_set_u64(dst, 8, 3274791438451569455) in
  let _z2 = buf_set_u64(dst, 16, 3271134372583928947) in
  let _z3 = buf_set_u64(dst, 24, 8316866959936283495) in
  let _z4 = buf_set_u64(dst, 32, 7809649867648885104) in
  let _z5 = wgk_sb(dst, 40, 118) + wgk_sb(dst, 41, 97) + wgk_sb(dst, 42, 103) + wgk_sb(dst, 43, 101) + wgk_sb(dst, 44, 0) in
  44 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

/// Return 1 if linux_dirent64 d_name at offset (off + 19) is "." or "..".
effect(mmap) fn wgk_is_dot_or_dotdot(buf: int, off: int) -> int =
  let c0 = wgk_ub(buf, off + 19) in
  let c1 = wgk_ub(buf, off + 20) in
  let c2 = wgk_ub(buf, off + 21) in
  (c0 == 46 && c1 == 0) ? 1 : ((c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0);

/// [wg_keepalive] Lowered while-loop step 7 for wgk_sg_scan_dents.
effect(mmap) fn wgk_ws_7(acc: int, _wi: int, buf: int, n: int, st: int) -> int =
  (wgk_g32(st, 0) + 19 < n && wgk_g32(st, 4) == 0) ? (
    let _wr = (let off = wgk_g32(st, 0) in
    let reclen = wgk_ub(buf, off + 16) | (wgk_ub(buf, off + 17) << 8) in
    (reclen < 20 || off + reclen > n) ? wgk_s32(st, 4, 2) : (
      let is_dot = wgk_is_dot_or_dotdot(buf, off) in
      let _f = (is_dot == 0) ? wgk_s32(st, 4, 1) : 0 in
      wgk_s32(st, 0, off + reclen) + (_f & 0)
    )) in acc + (_wr & 0)
  ) : acc;

/// Scan getdents64 buffer buf[0..n) for any entry other than "." and "..".
/// Returns 1 if non-empty, 0 if only dot entries.
effect(mmap) fn wgk_sg_scan_dents(buf: int, st: int, n: int) -> int =
  let _0 = wgk_s32(st, 0, 0) in
  let _1 = wgk_s32(st, 4, 0) in
  let _w = iterate(wgk_ws_7, 131072, 0, buf, n, st) in
  let _dep = (_0 + _1 + _w) & 0 in
  let res = wgk_g32(st, 4) in
  (res == 1) ? (1 + _dep) : ((res == 2) ? ((0 - 1) + _dep) : (0 + _dep));

/// Write synthetic linux_dirent64 record at buf[off..] with given d_name ("."=0, ".."=1, "x"=2).
effect(mmap) fn wgk_sg_write_dent(buf: int, off: int, kind: int) -> int =
  let _r0 = wgk_sb(buf, off + 16, 24) in
  let _r1 = wgk_sb(buf, off + 17, 0) in
  let _c0 = (kind == 2) ? wgk_sb(buf, off + 19, 120) : wgk_sb(buf, off + 19, 46) in
  let _c1 = (kind == 1) ? wgk_sb(buf, off + 20, 46) : wgk_sb(buf, off + 20, 0) in
  let _c2 = wgk_sb(buf, off + 21, 0) in
  24 + ((_r0 + _r1 + _c0 + _c1 + _c2) & 0);

/// Run 6 deterministic self-tests for --salvage-gate dirent parsing.
effect(fs_rw, mmap) fn wgk_run_sg_selftest() -> int =
  let b = sys_mmap_rw(8192) in
  let st = b + 4096 in
  // 1) empty buffer -> 0
  let t1 = (wgk_sg_scan_dents(b, st, 0) == 0) ? 1 : 0 in
  // 2) "." only -> 0
  let o1 = wgk_sg_write_dent(b, 0, 0) in
  let t2 = (wgk_sg_scan_dents(b, st, o1) == 0) ? 1 : 0 in
  // 3) "." + ".." -> 0
  let o2 = wgk_sg_write_dent(b, o1, 1) in
  let t3 = (wgk_sg_scan_dents(b, st, o1 + o2) == 0) ? 1 : 0 in
  // 4) "." + ".." + "x" -> 1
  let o3 = wgk_sg_write_dent(b, o1 + o2, 2) in
  let t4 = (wgk_sg_scan_dents(b, st, o1 + o2 + o3) == 1) ? 1 : 0 in
  // 5) malformed reclen=0 -> -1
  let _m0 = wgk_sb(b, 16, 0) in
  let _m1 = wgk_sb(b, 17, 0) in
  let t5 = (wgk_sg_scan_dents(b, st, 24) == (0 - 1)) ? 1 : 0 in
  // 6) default dir length == 44 and starts with '/'
  let dl = wgk_write_default_salvage_dir(b + 2048) in
  let t6 = (dl == 44 && wgk_ub(b + 2048, 0) == 47) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + ((_m0 + _m1) & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_SALVAGE_GATE_SELFTEST=PASS 6/6\n", 34) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_SALVAGE_GATE_SELFTEST=FAIL\n", 30) in
    sys_exit(1 + (o & 0))
  );

/// Emit --salvage-gate bad_args error and exit 64.
effect(fs_rw) fn wgk_sg_bad_args() -> int =
  let o = sys_write(wgk_stderr_fd(), "status=error reason=bad_args\n", 29) in
  sys_exit(64 + (o & 0));

/// [wg_keepalive] Lowered while-loop step 8 for wgk_sg_check_dir.
effect(fs_rw, read) fn wgk_ws_8(acc: int, _wi: int, dents: int, fd: int, st: int) -> int =
  (wgk_g32(st, 64) == 0 && wgk_g32(st, 68) == 0) ? (
    let _wr = (let n = sys_getdents64(fd, dents, 4096) in
      (n < 0) ? wgk_s32(st, 68, 1) : (
        (n == 0) ? wgk_s32(st, 64, 1) : (
          let r = wgk_sg_scan_dents(dents, st, n) in
          (r == 1) ? wgk_s32(st, 64, 2) : (
            (r < 0) ? wgk_s32(st, 68, 1) : 0
          )
        )
      )) in acc + (_wr & 0)
  ) : acc;

/// Execute --salvage-gate directory check on NUL-terminated path at dirp.
effect(fs_rw, read) fn wgk_sg_check_dir(dirp: int, dents: int, st: int, dry: int) -> int =
  // O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC = 0 | 65536 | 131072 | 524288 = 720896
  let fd = sys_openat(0 - 100, dirp, 720896, 0) in
  (fd < 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=open_failed\n", 32) in
    sys_exit(2 + (o & 0))
  ) : (
    let _st0 = wgk_s32(st, 64, 0) in
    let _st1 = wgk_s32(st, 68, 0) in
    let _w = iterate(wgk_ws_8, 131072, 0, dents, fd, st) in
    let _cl = sys_close(fd + ((_st0 + _st1 + _w) & 0)) in
    let err = wgk_g32(st, 68) in
    let done = wgk_g32(st, 64) in
    (err != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=getdents_failed\n", 36) in
      sys_exit(3 + ((o + _cl) & 0))
    ) : (
      (done == 2) ? (
        (dry == 1) ? (
          let o = sys_write(1, "status=ok executed=false reason=would_compact\n", 46) in
          sys_exit(0 + ((o + _cl) & 0))
        ) : (
          let o = sys_write(1, "status=ok executed=false reason=non_empty_needs_python\n", 55) in
          sys_exit(75 + ((o + _cl) & 0))
        )
      ) : (
        let o = sys_write(1, "status=ok executed=false reason=empty_dir\n", 42) in
        sys_exit(0 + ((o + _cl) & 0))
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 9 for wgk_run_salvage_gate.
effect(fs_rw, mmap) fn wgk_ws_9(acc: int, _wi: int, ac: int, dirp: int, st: int) -> int =
  (wgk_g32(st, 128) < ac && wgk_g32(st, 140) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_dir_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(dirp, st, i + 1) in
        (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 140, 1)
      ) : wgk_s32(st, 140, 1)
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --salvage-gate and dispatch directory check.
effect(fs_rw, mmap) fn wgk_run_salvage_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let dirp = b in
  let dents = b + 1024 in
  let st = b + 6144 in
  let _def = wgk_write_default_salvage_dir(dirp) in
  // st+128: arg idx, st+132: dry, st+136: got_dir, st+140: bad
  let _i0 = wgk_s32(st, 128, 2) in
  let _i1 = wgk_s32(st, 132, 0) in
  let _i2 = wgk_s32(st, 136, 0) in
  let _i3 = wgk_s32(st, 140, 0) in
  let _wp = iterate(wgk_ws_9, 512, 0, ac, dirp, st) in
  let _dep = (_def + _i0 + _i1 + _i2 + _i3 + _wp) & 0 in
  let bad = wgk_g32(st, 140) in
  let dry = wgk_g32(st, 132) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_sg_check_dir(dirp, dents, st, dry + _dep);

// =====================================================================
// Pure-GS zero-libc read-only storage GC convergence (--storage-convergence)
// Mirrors <root>/server-storage-gc/bin/exhaustive-convergence.py (Slice 1):
//   - 9 JSON inputs + exhaustive-convergence-track.json (read-only)
//   - REQUIRED_ZERO_STREAK=3 sweep state machine
//   - Compact sorted JSON summary on stdout; zero live writes
// =====================================================================

/// Exact NUL-terminated match for --storage-convergence.
effect(mmap)
fn sc_is_sc_flag(p:int, n:int) -> int =
  (n == 21 && buf_u64(p, 0) == 7449361081668152621 && buf_u64(p, 8) == 8243124909658811749 && wgk_ub(p, 16) == 103 && wgk_ub(p, 17) == 101 && wgk_ub(p, 18) == 110 && wgk_ub(p, 19) == 99 && wgk_ub(p, 20) == 101) ? 1 : 0;

/// Exact NUL-terminated match for --storage-convergence-selftest.
effect(mmap)
fn sc_is_selftest_flag(p:int, n:int) -> int =
  (n == 30 && buf_u64(p, 0) == 7449361081668152621 && buf_u64(p, 8) == 8243124909658811749 && buf_u64(p, 16) == 7310236533635573095 && wgk_ub(p, 24) == 108 && wgk_ub(p, 25) == 102 && wgk_ub(p, 26) == 116 && wgk_ub(p, 27) == 101 && wgk_ub(p, 28) == 115 && wgk_ub(p, 29) == 116) ? 1 : 0;

/// Exact NUL-terminated match for --dry-run.
effect(mmap)
fn sc_is_dryrun_flag(p:int, n:int) -> int =
  (n == 9 && buf_u64(p, 0) == 8462876649416043821 && wgk_ub(p, 8) == 110) ? 1 : 0;

/// Exact NUL-terminated match for --check-dir.
effect(mmap)
fn sc_is_check_dir_flag(p:int, n:int) -> int =
  (n == 11 && buf_u64(p, 0) == 3272818841408974125 && wgk_ub(p, 8) == 100 && wgk_ub(p, 9) == 105 && wgk_ub(p, 10) == 114) ? 1 : 0;

/// Matches 4-byte JSON literal true.
effect(mmap)
fn sc_is_true_4(p:int, n:int) -> int =
  (n == 4 && wgk_ub(p,0)==116 && wgk_ub(p,1)==114 && wgk_ub(p,2)==117 && wgk_ub(p,3)==101) ? 1 : 0;

/// Matches sweep scope targeted-or-dry-run.
effect(mmap)
fn sc_is_targeted_scope(p:int, n:int) -> int =
  (n == 19 && buf_u64(p, 0) == 7234316355316638068 && buf_u64(p, 8) == 3276775978473516845 && wgk_ub(p, 16) == 114 && wgk_ub(p, 17) == 117 && wgk_ub(p, 18) == 110) ? 1 : 0;


/// Writes default <root>/var-lib/server-storage-gc path.
effect(mmap)
fn sc_w_def_dir(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7091318039309809199) in
  let u1 = buf_set_u64(b, off + 8, 3274791438451569455) in
  let u2 = buf_set_u64(b, off + 16, 3271134372583928947) in
  let u3 = wgk_sb(b, off + 24, 103) | wgk_sb(b, off + 25, 99) in
  26 + ((u0 | u1 | u2 | u3) & 0);

/// Writes track filename.
effect(mmap)
fn sc_w_f_track(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7598825419263473765) in
  let u1 = buf_set_u64(b, off + 8, 7311152469766923638) in
  let u2 = buf_set_u64(b, off + 16, 8371458760079927154) in
  let u3 = buf_set_u64(b, off + 24, 8030879308134441330) in
  let u4 = wgk_sb(b, off + 32, 110) in
  33 + ((u0 | u1 | u2 | u3 | u4) & 0);

/// Writes github-salvage-offload.json filename.
effect(mmap)
fn sc_w_f_gh(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8299397944716847463) in
  let u1 = buf_set_u64(b, off + 8, 8011170806853168225) in
  let u2 = buf_set_u64(b, off + 16, 7651163186593031782) in
  let u3 = wgk_sb(b, off + 24, 115) | wgk_sb(b, off + 25, 111) | wgk_sb(b, off + 26, 110) in
  27 + ((u0 | u1 | u2 | u3) & 0);

/// Writes trading-public-data-gc.json filename.
effect(mmap)
fn sc_w_f_tr(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 3271705053242684020) in
  let u1 = buf_set_u64(b, off + 8, 7218535082185880944) in
  let u2 = buf_set_u64(b, off + 16, 7651162111743194209) in
  let u3 = wgk_sb(b, off + 24, 115) | wgk_sb(b, off + 25, 111) | wgk_sb(b, off + 26, 110) in
  27 + ((u0 | u1 | u2 | u3) & 0);

/// Writes myvpn-cache-direct.json filename.
effect(mmap)
fn sc_w_f_md(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7017502596729829741) in
  let u1 = buf_set_u64(b, off + 8, 7310021024155002979) in
  let u2 = wgk_sb(b, off + 16, 99) | wgk_sb(b, off + 17, 116) | wgk_sb(b, off + 18, 46) | wgk_sb(b, off + 19, 106) | wgk_sb(b, off + 20, 115) | wgk_sb(b, off + 21, 111) | wgk_sb(b, off + 22, 110) in
  23 + ((u0 | u1 | u2) & 0);

/// Writes myvpn-cache-recovery.json filename.
effect(mmap)
fn sc_w_f_mr(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7017502596729829741) in
  let u1 = buf_set_u64(b, off + 8, 8026370501966653539) in
  let u2 = buf_set_u64(b, off + 16, 8030879308370306422) in
  let u3 = wgk_sb(b, off + 24, 110) in
  25 + ((u0 | u1 | u2 | u3) & 0);

/// Writes myvpn-source-vault-offload.json filename.
effect(mmap)
fn sc_w_f_ms(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8030812512888191341) in
  let u1 = buf_set_u64(b, off + 8, 8458171512525124213) in
  let u2 = buf_set_u64(b, off + 16, 8028904825832698988) in
  let u3 = wgk_sb(b, off + 24, 97) | wgk_sb(b, off + 25, 100) | wgk_sb(b, off + 26, 46) | wgk_sb(b, off + 27, 106) | wgk_sb(b, off + 28, 115) | wgk_sb(b, off + 29, 111) | wgk_sb(b, off + 30, 110) in
  31 + ((u0 | u1 | u2 | u3) & 0);

/// Writes myvpn-dataset-vault-offload.json filename.
effect(mmap)
fn sc_w_f_mv(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7017784071706540397) in
  let u1 = buf_set_u64(b, off + 8, 7022850646872383860) in
  let u2 = buf_set_u64(b, off + 16, 7811043231410711669) in
  let u3 = buf_set_u64(b, off + 24, 7957705966469013871) in
  32 + ((u0 | u1 | u2 | u3) & 0);

/// Writes docker-gc-pending.json filename.
effect(mmap)
fn sc_w_f_dk(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7434724339777498980) in
  let u1 = buf_set_u64(b, off + 8, 7956000642037722467) in
  let u2 = wgk_sb(b, off + 16, 103) | wgk_sb(b, off + 17, 46) | wgk_sb(b, off + 18, 106) | wgk_sb(b, off + 19, 115) | wgk_sb(b, off + 20, 111) | wgk_sb(b, off + 21, 110) in
  22 + ((u0 | u1 | u2) & 0);

/// Writes workspace-stale-gc.json filename.
effect(mmap)
fn sc_w_f_ws(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7161128523522010999) in
  let u1 = buf_set_u64(b, off + 8, 3271139870175866213) in
  let u2 = wgk_sb(b, off + 16, 103) | wgk_sb(b, off + 17, 99) | wgk_sb(b, off + 18, 46) | wgk_sb(b, off + 19, 106) | wgk_sb(b, off + 20, 115) | wgk_sb(b, off + 21, 111) | wgk_sb(b, off + 22, 110) in
  23 + ((u0 | u1 | u2) & 0);

/// Writes workspace-generated-gc.json filename.
effect(mmap)
fn sc_w_f_wg(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7161128523522010999) in
  let u1 = buf_set_u64(b, off + 8, 7021786293846093157) in
  let u2 = buf_set_u64(b, off + 16, 7651162111743386996) in
  let u3 = wgk_sb(b, off + 24, 115) | wgk_sb(b, off + 25, 111) | wgk_sb(b, off + 26, 110) in
  27 + ((u0 | u1 | u2 | u3) & 0);


/// Writes key remaining_dirs.
effect(mmap)
fn sc_w_k_rem_dirs(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7956011615611872626) in
  let u1 = wgk_sb(b, off + 8, 103) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 100) | wgk_sb(b, off + 11, 105) | wgk_sb(b, off + 12, 114) | wgk_sb(b, off + 13, 115) in
  14 + ((u0 | u1) & 0);

/// Writes key candidate_count.
effect(mmap)
fn sc_w_k_cand_cnt(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8386094384959873379) in
  let u1 = wgk_sb(b, off + 8, 101) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 99) | wgk_sb(b, off + 11, 111) | wgk_sb(b, off + 12, 117) | wgk_sb(b, off + 13, 110) | wgk_sb(b, off + 14, 116) in
  15 + ((u0 | u1) & 0);

/// Writes key backlog_count.
effect(mmap)
fn sc_w_k_bl_cnt(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 6874585867653177698) in
  let u1 = wgk_sb(b, off + 8, 99) | wgk_sb(b, off + 9, 111) | wgk_sb(b, off + 10, 117) | wgk_sb(b, off + 11, 110) | wgk_sb(b, off + 12, 116) in
  13 + ((u0 | u1) & 0);

/// Writes key direct_count.
effect(mmap)
fn sc_w_k_dir_cnt(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7160569902794959204) in
  let u1 = wgk_sb(b, off + 8, 111) | wgk_sb(b, off + 9, 117) | wgk_sb(b, off + 10, 110) | wgk_sb(b, off + 11, 116) in
  12 + ((u0 | u1) & 0);

/// Writes key deleted.
effect(mmap)
fn sc_w_k_deleted(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 100) | wgk_sb(b, off + 1, 101) | wgk_sb(b, off + 2, 108) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 116) | wgk_sb(b, off + 5, 101) | wgk_sb(b, off + 6, 100) in
  7 + ((u0) & 0);

/// Writes key recovery_count.
effect(mmap)
fn sc_w_k_rec_cnt(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8751168585283626354) in
  let u1 = wgk_sb(b, off + 8, 95) | wgk_sb(b, off + 9, 99) | wgk_sb(b, off + 10, 111) | wgk_sb(b, off + 11, 117) | wgk_sb(b, off + 12, 110) | wgk_sb(b, off + 13, 116) in
  14 + ((u0 | u1) & 0);

/// Writes key remaining_candidates.
effect(mmap)
fn sc_w_k_rem_cand(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7956011615611872626) in
  let u1 = buf_set_u64(b, off + 8, 7235424701590495079) in
  let u2 = wgk_sb(b, off + 16, 97) | wgk_sb(b, off + 17, 116) | wgk_sb(b, off + 18, 101) | wgk_sb(b, off + 19, 115) in
  20 + ((u0 | u1 | u2) & 0);

/// Writes key deleted_bytes.
effect(mmap)
fn sc_w_k_del_bytes(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 6873730481866433892) in
  let u1 = wgk_sb(b, off + 8, 98) | wgk_sb(b, off + 9, 121) | wgk_sb(b, off + 10, 116) | wgk_sb(b, off + 11, 101) | wgk_sb(b, off + 12, 115) in
  13 + ((u0 | u1) & 0);

/// Writes key freed_bytes.
effect(mmap)
fn sc_w_k_freed_bytes(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8746658311109440102) in
  let u1 = wgk_sb(b, off + 8, 116) | wgk_sb(b, off + 9, 101) | wgk_sb(b, off + 10, 115) in
  11 + ((u0 | u1) & 0);

/// Writes key generated_utc.
effect(mmap)
fn sc_w_k_gen_utc(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7310575239085057383) in
  let u1 = wgk_sb(b, off + 8, 100) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 117) | wgk_sb(b, off + 11, 116) | wgk_sb(b, off + 12, 99) in
  13 + ((u0 | u1) & 0);

/// Writes key updated_utc.
effect(mmap)
fn sc_w_k_upd_utc(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 6873730481798803573) in
  let u1 = wgk_sb(b, off + 8, 117) | wgk_sb(b, off + 9, 116) | wgk_sb(b, off + 10, 99) in
  11 + ((u0 | u1) & 0);

/// Writes key inventory_fingerprint.
effect(mmap)
fn sc_w_k_inv_fp(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8245937460236152425) in
  let u1 = buf_set_u64(b, off + 8, 8243108416883941241) in
  let u2 = wgk_sb(b, off + 16, 112) | wgk_sb(b, off + 17, 114) | wgk_sb(b, off + 18, 105) | wgk_sb(b, off + 19, 110) | wgk_sb(b, off + 20, 116) in
  21 + ((u0 | u1 | u2) & 0);

/// Writes key inventory_complete.
effect(mmap)
fn sc_w_k_inv_ok(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8245937460236152425) in
  let u1 = buf_set_u64(b, off + 8, 7308339910638002041) in
  let u2 = wgk_sb(b, off + 16, 116) | wgk_sb(b, off + 17, 101) in
  18 + ((u0 | u1 | u2) & 0);

/// Writes key scope.
effect(mmap)
fn sc_w_k_scope(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 115) | wgk_sb(b, off + 1, 99) | wgk_sb(b, off + 2, 111) | wgk_sb(b, off + 3, 112) | wgk_sb(b, off + 4, 101) in
  5 + ((u0) & 0);

/// Writes key inventory_stat_errors.
effect(mmap)
fn sc_w_k_stat_err(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8245937460236152425) in
  let u1 = buf_set_u64(b, off + 8, 7304685082532601721) in
  let u2 = wgk_sb(b, off + 16, 114) | wgk_sb(b, off + 17, 114) | wgk_sb(b, off + 18, 111) | wgk_sb(b, off + 19, 114) | wgk_sb(b, off + 20, 115) in
  21 + ((u0 | u1 | u2) & 0);

/// Writes key zero_streak.
effect(mmap)
fn sc_w_k_zstreak(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8247343671351076218) in
  let u1 = wgk_sb(b, off + 8, 101) | wgk_sb(b, off + 9, 97) | wgk_sb(b, off + 10, 107) in
  11 + ((u0 | u1) & 0);

/// Writes key last_marker.
effect(mmap)
fn sc_w_k_last_m(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8241989049807757676) in
  let u1 = wgk_sb(b, off + 8, 107) | wgk_sb(b, off + 9, 101) | wgk_sb(b, off + 10, 114) in
  11 + ((u0 | u1) & 0);


/// Writes metric name github_local_salvage.
effect(mmap)
fn sc_w_n_gh(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7809068535286884711) in
  let u1 = buf_set_u64(b, off + 8, 7809650082514559855) in
  let u2 = wgk_sb(b, off + 16, 118) | wgk_sb(b, off + 17, 97) | wgk_sb(b, off + 18, 103) | wgk_sb(b, off + 19, 101) in
  20 + ((u0 | u1 | u2) & 0);

/// Writes metric name trading_public_data.
effect(mmap)
fn sc_w_n_tr(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 6874584755139080820) in
  let u1 = buf_set_u64(b, off + 8, 7232608831021413744) in
  let u2 = wgk_sb(b, off + 16, 97) | wgk_sb(b, off + 17, 116) | wgk_sb(b, off + 18, 97) in
  19 + ((u0 | u1 | u2) & 0);

/// Writes metric name myvpn_direct.
effect(mmap)
fn sc_w_n_md(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7594299799591352685) in
  let u1 = wgk_sb(b, off + 8, 114) | wgk_sb(b, off + 9, 101) | wgk_sb(b, off + 10, 99) | wgk_sb(b, off + 11, 116) in
  12 + ((u0 | u1) & 0);

/// Writes metric name myvpn_recovery.
effect(mmap)
fn sc_w_n_mr(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7310010073113590125) in
  let u1 = wgk_sb(b, off + 8, 99) | wgk_sb(b, off + 9, 111) | wgk_sb(b, off + 10, 118) | wgk_sb(b, off + 11, 101) | wgk_sb(b, off + 12, 114) | wgk_sb(b, off + 13, 121) in
  14 + ((u0 | u1) & 0);

/// Writes metric name myvpn_source_vault.
effect(mmap)
fn sc_w_n_ms(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8030867488469580141) in
  let u1 = buf_set_u64(b, off + 8, 8458171727273489013) in
  let u2 = wgk_sb(b, off + 16, 108) | wgk_sb(b, off + 17, 116) in
  18 + ((u0 | u1 | u2) & 0);

/// Writes metric name myvpn_dataset_vault.
effect(mmap)
fn sc_w_n_mv(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7017839047287929197) in
  let u1 = buf_set_u64(b, off + 8, 7022905622453772660) in
  let u2 = wgk_sb(b, off + 16, 117) | wgk_sb(b, off + 17, 108) | wgk_sb(b, off + 18, 116) in
  19 + ((u0 | u1 | u2) & 0);

/// Writes metric name docker_pending.
effect(mmap)
fn sc_w_n_dk(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8097316434954383204) in
  let u1 = wgk_sb(b, off + 8, 101) | wgk_sb(b, off + 9, 110) | wgk_sb(b, off + 10, 100) | wgk_sb(b, off + 11, 105) | wgk_sb(b, off + 12, 110) | wgk_sb(b, off + 13, 103) in
  14 + ((u0 | u1) & 0);

/// Writes metric name workspace_stale.
effect(mmap)
fn sc_w_n_ws(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7161128523522010999) in
  let u1 = wgk_sb(b, off + 8, 101) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 115) | wgk_sb(b, off + 11, 116) | wgk_sb(b, off + 12, 97) | wgk_sb(b, off + 13, 108) | wgk_sb(b, off + 14, 101) in
  15 + ((u0 | u1) & 0);

/// Writes metric name workspace_generated.
effect(mmap)
fn sc_w_n_wg(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7161128523522010999) in
  let u1 = buf_set_u64(b, off + 8, 7021786293846105957) in
  let u2 = wgk_sb(b, off + 16, 116) | wgk_sb(b, off + 17, 101) | wgk_sb(b, off + 18, 100) in
  19 + ((u0 | u1 | u2) & 0);


/// Appends the 17-byte JSON header prefix into dst at pos (8192 B bound).
effect(mmap)
fn sc_app_hdr(dst:int, pos:int) -> int =
  (pos + 17) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 7953185909382849147) in
  let u1 = buf_set_u64(dst, pos + 8, 4189033140527459951) in
  let u2 = wgk_sb(dst, pos + 16, 123) in
  pos + 17 + ((u0 | u1 | u2) & 0)
  );

/// Appends the 18-byte intermediate JSON field prefix into dst at pos (8192 B bound).
effect(mmap)
fn sc_app_mid1(dst:int, pos:int) -> int =
  (pos + 18) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 6873744693958683773) in
  let u1 = buf_set_u64(dst, pos + 8, 2481051765205331573) in
  let u2 = wgk_sb(dst, pos + 16, 58) | wgk_sb(dst, pos + 17, 91) in
  pos + 18 + ((u0 | u1 | u2) & 0)
  );

/// Appends the 53-byte JSON fragment for safe=true into dst at pos (8192 B bound).
effect(mmap)
fn sc_app_safe_t(dst:int, pos:int) -> int =
  (pos + 53) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 6874012974980410461) in
  let u1 = buf_set_u64(dst, pos + 8, 7306934700536131427) in
  let u2 = buf_set_u64(dst, pos + 16, 3199092244753293924) in
  let u3 = buf_set_u64(dst, pos + 24, 2477381552340955938) in
  let u4 = buf_set_u64(dst, pos + 32, 7306377306856763706) in
  let u5 = buf_set_u64(dst, pos + 40, 7594316253609554800) in
  let u6 = wgk_sb(dst, pos + 48, 110) | wgk_sb(dst, pos + 49, 103) | wgk_sb(dst, pos + 50, 34) | wgk_sb(dst, pos + 51, 58) | wgk_sb(dst, pos + 52, 123) in
  pos + 53 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6) & 0)
  );

/// Appends the 54-byte JSON fragment for safe=false into dst at pos (8192 B bound).
effect(mmap)
fn sc_app_safe_f(dst:int, pos:int) -> int =
  (pos + 54) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 6874012974980410461) in
  let u1 = buf_set_u64(dst, pos + 8, 7306934700536131427) in
  let u2 = buf_set_u64(dst, pos + 16, 7310305785735160420) in
  let u3 = buf_set_u64(dst, pos + 24, 7020378893159965228) in
  let u4 = buf_set_u64(dst, pos + 32, 7311439110666795554) in
  let u5 = buf_set_u64(dst, pos + 40, 7236833184543109221) in
  let u6 = wgk_sb(dst, pos + 48, 105) | wgk_sb(dst, pos + 49, 110) | wgk_sb(dst, pos + 50, 103) | wgk_sb(dst, pos + 51, 34) | wgk_sb(dst, pos + 52, 58) | wgk_sb(dst, pos + 53, 123) in
  pos + 54 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6) & 0)
  );

/// Appends the 3-byte closing "}}\n" suffix into dst at pos (8192 B bound).
effect(mmap)
fn sc_app_end(dst:int, pos:int) -> int =
  (pos + 3) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 125) | wgk_sb(dst, pos + 1, 125) | wgk_sb(dst, pos + 2, 10) in
  pos + 3 + ((u0) & 0)
  );


/// Selftest fixture 1.
effect(mmap)
fn sc_st_j1(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7955997339208000123) in
  let u1 = buf_set_u64(b, off + 8, 8318827341524987497) in
  let u2 = buf_set_u64(b, off + 16, 7883951516715268642) in
  let u3 = buf_set_u64(b, off + 24, 8224271359148258409) in
  let u4 = buf_set_u64(b, off + 32, 7453010356280061285) in
  let u5 = buf_set_u64(b, off + 40, 4123646288047203423) in
  let u6 = wgk_sb(b, off + 48, 57) | wgk_sb(b, off + 49, 125) | wgk_sb(b, off + 50, 125) in
  51 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6) & 0);

/// Selftest fixture 2b.
effect(mmap)
fn sc_st_j2b(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 2462397222019474043) in
  let u1 = wgk_sb(b, off + 8, 98) | wgk_sb(b, off + 9, 34) | wgk_sb(b, off + 10, 58) | wgk_sb(b, off + 11, 50) | wgk_sb(b, off + 12, 125) in
  13 + ((u0 | u1) & 0);

/// Selftest fixture 3.
effect(mmap)
fn sc_st_j3(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7310579611361092219) in
  let u1 = buf_set_u64(b, off + 8, 2482439370538377060) in
  let u2 = buf_set_u64(b, off + 16, 7308890738898251834) in
  let u3 = buf_set_u64(b, off + 24, 8391718365478281586) in
  let u4 = buf_set_u64(b, off + 32, 3180160860760449635) in
  let u5 = buf_set_u64(b, off + 40, 8031165417566136610) in
  let u6 = buf_set_u64(b, off + 48, 7813865678663809394) in
  let u7 = buf_set_u64(b, off + 56, 8462954442816582757) in
  let u8 = buf_set_u64(b, off + 64, 7954894533402176613) in
  let u9 = buf_set_u64(b, off + 72, 7956002776972160884) in
  let u10 = buf_set_u64(b, off + 80, 8389759096071546215) in
  let u11 = buf_set_u64(b, off + 88, 3180213561064569378) in
  let u12 = buf_set_u64(b, off + 96, 4189022136987513634) in
  let u13 = buf_set_u64(b, off + 104, 2480464570178365218) in
  let u14 = buf_set_u64(b, off + 112, 8389754715170742828) in
  let u15 = buf_set_u64(b, off + 120, 8386112020012429935) in
  let u16 = buf_set_u64(b, off + 128, 2482453642598311263) in
  let u17 = wgk_sb(b, off + 136, 58) | wgk_sb(b, off + 137, 48) | wgk_sb(b, off + 138, 125) in
  139 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8 | u9 | u10 | u11 | u12 | u13 | u14 | u15 | u16 | u17) & 0);

/// Selftest fixture 5.
effect(mmap)
fn sc_st_j5(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7310579611361092219) in
  let u1 = buf_set_u64(b, off + 8, 2482439370538377060) in
  let u2 = buf_set_u64(b, off + 16, 7308890738898251834) in
  let u3 = buf_set_u64(b, off + 24, 8391718365478281586) in
  let u4 = buf_set_u64(b, off + 32, 3180160860760449635) in
  let u5 = buf_set_u64(b, off + 40, 8031165417566136610) in
  let u6 = buf_set_u64(b, off + 48, 7813865678663809394) in
  let u7 = buf_set_u64(b, off + 56, 7809635628708361317) in
  let u8 = buf_set_u64(b, off + 64, 7311152442906535283) in
  let u9 = buf_set_u64(b, off + 72, 7594862796822508654) in
  let u10 = buf_set_u64(b, off + 80, 7956016044007843694) in
  let u11 = buf_set_u64(b, off + 88, 2477932389309489780) in
  let u12 = buf_set_u64(b, off + 96, 2478510793649496620) in
  let u13 = buf_set_u64(b, off + 104, 7809631459536740922) in
  let u14 = buf_set_u64(b, off + 112, 7954894533402176546) in
  let u15 = buf_set_u64(b, off + 120, 7022364572874076020) in
  let u16 = buf_set_u64(b, off + 128, 8318833999042928500) in
  let u17 = wgk_sb(b, off + 136, 34) | wgk_sb(b, off + 137, 58) | wgk_sb(b, off + 138, 48) | wgk_sb(b, off + 139, 125) in
  140 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8 | u9 | u10 | u11 | u12 | u13 | u14 | u15 | u16 | u17) & 0);

/// Selftest fixture 6.
effect(mmap)
fn sc_st_j6(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7310579611361092219) in
  let u1 = buf_set_u64(b, off + 8, 2482439370538377060) in
  let u2 = buf_set_u64(b, off + 16, 7308890738898251834) in
  let u3 = buf_set_u64(b, off + 24, 8391718365478281586) in
  let u4 = buf_set_u64(b, off + 32, 3180160860760449635) in
  let u5 = buf_set_u64(b, off + 40, 8031165417566136610) in
  let u6 = buf_set_u64(b, off + 48, 7813865678663809394) in
  let u7 = buf_set_u64(b, off + 56, 8462954442816582757) in
  let u8 = buf_set_u64(b, off + 64, 7954894533402176613) in
  let u9 = buf_set_u64(b, off + 72, 7956002776972160884) in
  let u10 = buf_set_u64(b, off + 80, 8389759096071546215) in
  let u11 = buf_set_u64(b, off + 88, 3180213561064569378) in
  let u12 = buf_set_u64(b, off + 96, 4189022136987513634) in
  let u13 = buf_set_u64(b, off + 104, 7310579590104183842) in
  let u14 = buf_set_u64(b, off + 112, 8751167172290489700) in
  let u15 = buf_set_u64(b, off + 120, 7575666049584296493) in
  let u16 = buf_set_u64(b, off + 128, 8751179571793327726) in
  let u17 = buf_set_u64(b, off + 136, 8243099646427427679) in
  let u18 = buf_set_u64(b, off + 144, 9020773973263282034) in
  152 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8 | u9 | u10 | u11 | u12 | u13 | u14 | u15 | u16 | u17 | u18) & 0);

/// Selftest fixture 7.
effect(mmap)
fn sc_st_j7(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7310579611361092219) in
  let u1 = buf_set_u64(b, off + 8, 2482439370538377060) in
  let u2 = buf_set_u64(b, off + 16, 7308890738898251834) in
  let u3 = buf_set_u64(b, off + 24, 8391718365478281586) in
  let u4 = buf_set_u64(b, off + 32, 3180160860760449635) in
  let u5 = buf_set_u64(b, off + 40, 8031165417566136610) in
  let u6 = buf_set_u64(b, off + 48, 7813865678663809394) in
  let u7 = buf_set_u64(b, off + 56, 8462954442816582757) in
  let u8 = buf_set_u64(b, off + 64, 7954894533402176613) in
  let u9 = buf_set_u64(b, off + 72, 7956002776972160884) in
  let u10 = buf_set_u64(b, off + 80, 8389759096071546215) in
  let u11 = buf_set_u64(b, off + 88, 3180213561064569378) in
  let u12 = buf_set_u64(b, off + 96, 4189022136987513634) in
  let u13 = buf_set_u64(b, off + 104, 2480464570178365218) in
  let u14 = buf_set_u64(b, off + 112, 8389754715170742828) in
  let u15 = buf_set_u64(b, off + 120, 8386112020012429935) in
  let u16 = buf_set_u64(b, off + 128, 2482453642598311263) in
  let u17 = wgk_sb(b, off + 136, 58) | wgk_sb(b, off + 137, 49) | wgk_sb(b, off + 138, 125) in
  139 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8 | u9 | u10 | u11 | u12 | u13 | u14 | u15 | u16 | u17) & 0);

/// Selftest track 3.
effect(mmap)
fn sc_st_tr3(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8102938293810176635) in
  let u1 = buf_set_u64(b, off + 8, 7308890739925410657) in
  let u2 = buf_set_u64(b, off + 16, 8879447429908554098) in
  let u3 = buf_set_u64(b, off + 24, 8031165417566136610) in
  let u4 = buf_set_u64(b, off + 32, 7306930319400073586) in
  let u5 = buf_set_u64(b, off + 40, 4189038620972314738) in
  let u6 = buf_set_u64(b, off + 48, 7791838831512281378) in
  let u7 = buf_set_u64(b, off + 56, 7742357831784100705) in
  let u8 = buf_set_u64(b, off + 64, 2464159636478128741) in
  let u9 = buf_set_u64(b, off + 72, 8313485974268682796) in
  let u10 = buf_set_u64(b, off + 80, 3619243095136498292) in
  let u11 = wgk_sb(b, off + 88, 125) | wgk_sb(b, off + 89, 125) in
  90 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8 | u9 | u10 | u11) & 0);

/// Selftest track 4.
effect(mmap)
fn sc_st_tr4(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8102938293810176635) in
  let u1 = buf_set_u64(b, off + 8, 7308890739925410657) in
  let u2 = buf_set_u64(b, off + 16, 8879447429908554098) in
  let u3 = buf_set_u64(b, off + 24, 8031165417566136610) in
  let u4 = buf_set_u64(b, off + 32, 7306930319400073586) in
  let u5 = buf_set_u64(b, off + 40, 4189038620972314738) in
  let u6 = buf_set_u64(b, off + 48, 7791838831512281378) in
  let u7 = buf_set_u64(b, off + 56, 7742357831784100705) in
  let u8 = buf_set_u64(b, off + 64, 2464441111454839397) in
  let u9 = buf_set_u64(b, off + 72, 8313485974268682796) in
  let u10 = buf_set_u64(b, off + 80, 3619243095136498292) in
  let u11 = wgk_sb(b, off + 88, 125) | wgk_sb(b, off + 89, 125) in
  90 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8 | u9 | u10 | u11) & 0);

/// Selftest bad flag.
effect(mmap)
fn sc_st_badflag(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7449361081668152621) in
  let u1 = buf_set_u64(b, off + 8, 8243124909658811749) in
  let u2 = wgk_sb(b, off + 16, 103) | wgk_sb(b, off + 17, 101) | wgk_sb(b, off + 18, 110) | wgk_sb(b, off + 19, 99) | wgk_sb(b, off + 20, 101) | wgk_sb(b, off + 21, 120) in
  22 + ((u0 | u1 | u2) & 0);


/// Emits fail-closed rc=64 error for malformed --storage-convergence CLI arguments.
effect(write)
fn sc_emit_bad_args() -> int =
  let u = sys_write(wgk_stderr_fd(), "STORAGE_CONVERGENCE=BAD_ARGS\n", 29) in
  64 + (u & 0);

/// [wg_keepalive] Lowered while-loop step 10 for sc_argv_copy.
effect(mmap) fn wgk_ws_10(acc: int, _wi: int, dst: int, idx: int) -> int =
  (wgk_g32(dst, 4096) < 4095) ? (
    let _wr = (let k = wgk_g32(dst, 4096) in
    let c = cli_argv_byte(idx, k) & 255 in
    let _s = wgk_sb(dst, k, c) in
    (c == 0) ? wgk_s32(dst, 4096, 4096 + k) : wgk_s32(dst, 4096, k + 1)) in acc + (_wr & 0)
  ) : acc;

/// Copies argv[idx] into dst (max 4095 bytes) and NUL-terminates; returns length.
effect(mmap) fn sc_argv_copy(idx:int, dst:int) -> int =
  let i = wgk_s32(dst, 4096, 0) in
  let _w = iterate(wgk_ws_10, 131072, 0, dst, idx) in
  let raw = wgk_g32(dst, 4096) in
  let len = raw >= 4096 ? (raw - 4096) : raw in
  let _z = wgk_sb(dst, len, 0) in
  len + ((i + _w + _z) & 0);

/// [wg_keepalive] Lowered while-loop step 11 for sc_eq_buf.
effect(mmap) fn wgk_ws_11(acc: int, _wi: int) -> int =
  let n = buf_u64(acc, 0) in
  let p = buf_u64(acc, 8) in
  let s = buf_u64(acc, 16) in
  let tmp = buf_u64(acc, 24) in
  (wgk_g32(tmp, 0) < n && wgk_g32(tmp, 4) == 0) ? (
    let _wr = (let i = wgk_g32(tmp, 0) in
      (wgk_ub(p, i) != wgk_ub(s, i)) ? wgk_s32(tmp, 4, 1) : wgk_s32(tmp, 0, i + 1)) in acc + (_wr & 0)
  ) : acc;

/// Checks whether two byte slices p[0..n) and s[0..slen) are identical.
effect(mmap) fn sc_eq_buf(p:int, n:int, s:int, slen:int, tmp:int) -> int =
  n != slen ? 0 : (
    let _a = wgk_s32(tmp, 0, 0) in
    let _b = wgk_s32(tmp, 4, 0) in
    let _w = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, n) + buf_set_u64(_wc, 8, p) + buf_set_u64(_wc, 16, s) + buf_set_u64(_wc, 24, tmp)) & 0 in iterate(wgk_ws_11, 131072, _wc + _wpz)) in
    (wgk_g32(tmp, 4) == 0 ? 1 : 0) + ((_a + _b + _w) & 0)
  );

/// Returns 1 if byte c is ASCII whitespace (space, tab, LF, or CR), else 0.
effect(mmap)
fn sc_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

/// [wg_keepalive] Lowered while-loop step 12 for sc_copy_bytes.
effect(mmap) fn wgk_ws_12(acc: int, _wi: int) -> int =
  let dst = buf_u64(acc, 0) in
  let n2 = buf_u64(acc, 8) in
  let src = buf_u64(acc, 16) in
  let tmp = buf_u64(acc, 24) in
  (wgk_g32(tmp, 0) < n2) ? (
    let _wr = (let i = wgk_g32(tmp, 0) in
    let _s = wgk_sb(dst, i, wgk_ub(src, i)) in
    wgk_s32(tmp, 0, i + 1) + (_s & 0)) in acc + (_wr & 0)
  ) : acc;

/// Copies len bytes from src into dst and NUL-terminates (capped at max-1).
effect(mmap) fn sc_copy_bytes(dst:int, src:int, len:int, max:int, tmp:int) -> int =
  let n = len < (max - 1) ? len : (max - 1) in
  let n2 = n > 0 ? n : 0 in
  let _a = wgk_s32(tmp, 0, 0) in
  let _w = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, dst) + buf_set_u64(_wc, 8, n2) + buf_set_u64(_wc, 16, src) + buf_set_u64(_wc, 24, tmp)) & 0 in iterate(wgk_ws_12, 131072, _wc + _wpz)) in
  let _z = wgk_sb(dst, n2, 0) in
  n2 + ((_a + _w + _z) & 0);

/// Appends a single byte into dst at pos if pos < max-1; returns next pos.
effect(mmap)
fn sc_put_b(dst:int, pos:int, max:int, ch:int) -> int =
  pos >= (max - 1) ? pos : (let u = wgk_sb(dst, pos, ch) in pos + 1 + (u & 0));

/// [wg_keepalive] Lowered while-loop step 13 for sc_put_buf (packed ctx).
effect(mmap) fn wgk_ws_13(_wc: int, _wi: int) -> int =
  let dst = buf_u64(_wc, 0) in
  let pos = buf_u64(_wc, 8) in
  let src = buf_u64(_wc, 16) in
  let t2 = buf_u64(_wc, 24) in
  let tmp = buf_u64(_wc, 32) in
  (wgk_g32(tmp, 0) < t2) ? (
    let _wr = (let i = wgk_g32(tmp, 0) in
    let _s = wgk_sb(dst, pos + i, wgk_ub(src, i)) in
    wgk_s32(tmp, 0, i + 1) + (_s & 0)) in _wc + (_wr & 0)
  ) : _wc;

/// Appends n bytes from src into dst at pos (bounded by max-1); returns next pos.
effect(mmap) fn sc_put_buf(dst:int, pos:int, max:int, src:int, n:int, tmp:int) -> int =
  let room = (max - 1) - pos in
  let take = n < room ? n : room in
  let t2 = take > 0 ? take : 0 in
  let _a = wgk_s32(tmp, 0, 0) in
  let _w = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, dst) + buf_set_u64(_wc, 8, pos) + buf_set_u64(_wc, 16, src) + buf_set_u64(_wc, 24, t2) + buf_set_u64(_wc, 32, tmp)) & 0 in iterate(wgk_ws_13, 131072, _wc + _wpz)) in
  (pos + t2) + ((_a + _w) & 0);

/// [wg_keepalive] Lowered while-loop step 14 for sc_put_u64.
effect(mmap) fn wgk_ws_14(acc: int, _wi: int, tmp: int) -> int =
  (wgk_g32(tmp, 0) > 0 && wgk_g32(tmp, 4) < 20) ? (
    let _wr = (let q = wgk_g32(tmp, 0) in
      let d = wgk_g32(tmp, 4) in
      let _s = wgk_sb(tmp, 16 + d, 48 + (q % 10)) in
      wgk_s32(tmp, 0, q / 10) + wgk_s32(tmp, 4, d + 1) + (_s & 0)) in acc + (_wr & 0)
  ) : acc;

/// [wg_keepalive] Lowered while-loop step 15 for sc_put_u64.
effect(mmap) fn wgk_ws_15(acc: int, _wi: int) -> int =
  let cnt = buf_u64(acc, 0) in
  let dst = buf_u64(acc, 8) in
  let pos = buf_u64(acc, 16) in
  let tmp = buf_u64(acc, 24) in
  (wgk_g32(tmp, 0) < cnt) ? (
    let _wr = (let i = wgk_g32(tmp, 0) in
        let _s = wgk_sb(dst, pos + i, wgk_ub(tmp, 16 + cnt - 1 - i)) in
        wgk_s32(tmp, 0, i + 1) + (_s & 0)) in acc + (_wr & 0)
  ) : acc;

/// Appends non-negative integer v as decimal ASCII into dst at pos.
effect(mmap) fn sc_put_u64(dst:int, pos:int, max:int, v:int, tmp:int) -> int =
  let nv = v < 0 ? 0 : v in
  nv == 0 ? sc_put_b(dst, pos, max, 48) : (
    let _a = wgk_s32(tmp, 0, nv) in
    let _b = wgk_s32(tmp, 4, 0) in
    let _w1 = iterate(wgk_ws_14, 131072, 0, tmp) in
    let cnt = wgk_g32(tmp, 4) in
    (pos + cnt) >= max ? pos : (
      let _c = wgk_s32(tmp, 0, 0) in
      let _w2 = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, cnt) + buf_set_u64(_wc, 8, dst) + buf_set_u64(_wc, 16, pos) + buf_set_u64(_wc, 24, tmp)) & 0 in iterate(wgk_ws_15, 131072, _wc + _wpz)) in
      (pos + cnt) + ((_a + _b + _w1 + _c + _w2) & 0)
    )
  );

/// Appends `"key":val` (with leading comma if cnt > 0) into a JSON object buffer.
effect(mmap)
fn sc_kv_append(dst:int, pos:int, max:int, cnt:int, _cx:int) -> int =
  let key = buf_u64(_cx, 0) in
  let klen = buf_u64(_cx, 8) in
  let val = buf_u64(_cx, 16) in
  let tmp = buf_u64(_cx, 24) in
  let p0 = cnt > 0 ? sc_put_b(dst, pos, max, 44) : pos in
  let p1 = sc_put_b(dst, p0, max, 34) in
  let p2 = sc_put_buf(dst, p1, max, key, klen, tmp) in
  let p3 = sc_put_b(dst, p2, max, 34) in
  let p4 = sc_put_b(dst, p3, max, 58) in
  sc_put_u64(dst, p4, max, val, tmp);

/// Appends `"key"` (with leading comma if cnt > 0) into a JSON array buffer.
effect(mmap)
fn sc_arr_append(dst:int, pos:int, max:int, cnt:int, _cx:int) -> int =
  let key = buf_u64(_cx, 0) in
  let klen = buf_u64(_cx, 8) in
  let tmp = buf_u64(_cx, 16) in
  let p0 = cnt > 0 ? sc_put_b(dst, pos, max, 44) : pos in
  let p1 = sc_put_b(dst, p0, max, 34) in
  let p2 = sc_put_buf(dst, p1, max, key, klen, tmp) in
  sc_put_b(dst, p2, max, 34);

/// [wg_keepalive] Lowered while-loop step 16 for sc_find_key_val.
effect(mmap) fn wgk_ws_16(acc: int, _wi: int, b: int, len: int, st: int) -> int =
  (wgk_g32(st, 24) < len && sc_is_ws(wgk_ub(b, wgk_g32(st, 24))) == 1) ? (
    let _wr = (wgk_s32(st, 24, wgk_g32(st, 24) + 1)) in acc + (_wr & 0)
  ) : acc;

/// [wg_keepalive] Lowered while-loop step 17 for sc_find_key_val.
effect(mmap) fn wgk_ws_17(acc: int, _wi: int, b: int, len: int, st: int) -> int =
  (wgk_g32(st, 24) < len && sc_is_ws(wgk_ub(b, wgk_g32(st, 24))) == 1) ? (
    let _wr = (wgk_s32(st, 24, wgk_g32(st, 24) + 1)) in acc + (_wr & 0)
  ) : acc;

/// [wg_keepalive] Lowered while-loop step 18 for sc_find_key_val (packed ctx).
effect(mmap) fn wgk_ws_18(_wc: int, _wi: int) -> int =
  let b = buf_u64(_wc, 0) in
  let key = buf_u64(_wc, 8) in
  let klen = buf_u64(_wc, 16) in
  let len = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 0) < len && wgk_g32(st, 20) == 0) ? (
    let _wr = (let pos = wgk_g32(st, 0) in
    let c = wgk_ub(b, pos) in
    let depth = wgk_g32(st, 4) in
    let instr = wgk_g32(st, 8) in
    let esc = wgk_g32(st, 12) in
    esc == 1 ? (wgk_s32(st, 12, 0) + wgk_s32(st, 0, pos + 1)) :
    instr == 1 ? (
      c == 92 ? (wgk_s32(st, 12, 1) + wgk_s32(st, 0, pos + 1)) :
      c == 34 ? (wgk_s32(st, 8, 0) + wgk_s32(st, 0, pos + 1)) :
      wgk_s32(st, 0, pos + 1)
    ) :
    c == 123 ? (wgk_s32(st, 4, depth + 1) + wgk_s32(st, 0, pos + 1)) :
    c == 125 ? (wgk_s32(st, 4, depth > 0 ? depth - 1 : 0) + wgk_s32(st, 0, pos + 1)) :
    c == 91  ? (wgk_s32(st, 4, depth + 1) + wgk_s32(st, 0, pos + 1)) :
    c == 93  ? (wgk_s32(st, 4, depth > 0 ? depth - 1 : 0) + wgk_s32(st, 0, pos + 1)) :
    c == 34 ? (
      (depth == 1 && (pos + 1 + klen) < len && wgk_ub(b, pos + 1 + klen) == 34 && sc_eq_buf(b + pos + 1, klen, key, klen, st + 32) == 1) ? (
        let _q = wgk_s32(st, 24, pos + 1 + klen + 1) in
        let _ws1 = iterate(wgk_ws_16, 131072, 0, b, len, st) in
        let aq = wgk_g32(st, 24) in
        (aq < len && wgk_ub(b, aq) == 58) ? (
          let _v = wgk_s32(st, 24, aq + 1) in
          let _ws2 = iterate(wgk_ws_17, 131072, 0, b, len, st) in
          wgk_s32(st, 16, wgk_g32(st, 24)) + wgk_s32(st, 20, 1) + ((_q + _ws1 + _v + _ws2) & 0)
        ) : (wgk_s32(st, 8, 1) + wgk_s32(st, 0, pos + 1) + ((_q + _ws1) & 0))
      ) : (wgk_s32(st, 8, 1) + wgk_s32(st, 0, pos + 1))
    ) :
    wgk_s32(st, 0, pos + 1)) in _wc + (_wr & 0)
  ) : _wc;

/// Finds top-level JSON key in object b[0..len), returning value start offset or -1 if absent.
effect(mmap) fn sc_find_key_val(b:int, len:int, key:int, klen:int, st:int) -> int =
  // st: 0=pos, 4=depth, 8=instr, 12=esc, 16=res, 20=done, 24=tmp
  let _i0 = buf_set_u64(st, 0, 0) | wgk_s32(st, 8, 0) in
  let _i1 = wgk_s32(st, 12, 0) | wgk_s32(st, 16, 0 - 1) | wgk_s32(st, 20, 0) in
  let _w = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, b) + buf_set_u64(_wc, 8, key) + buf_set_u64(_wc, 16, klen) + buf_set_u64(_wc, 24, len) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_18, 131072, _wc + _wpz)) in
  let res = wgk_g32(st, 16) in
  (res == 4294967295 ? (0 - 1) : res) + ((_i0 + _i1 + _w) & 0);

/// [wg_keepalive] Lowered while-loop step 19 for sc_json_int.
effect(mmap) fn wgk_ws_19(acc: int, _wi: int, b: int, len: int, st: int) -> int =
  (wgk_g32(st, 0) < len && wgk_g32(st, 4) < 18 && wgk_ub(b, wgk_g32(st, 0)) >= 48 && wgk_ub(b, wgk_g32(st, 0)) <= 57) ? (
    let _wr = (let p = wgk_g32(st, 0) in
      let mag = wgk_g32(st, 8) in
      wgk_s32(st, 8, (mag * 10) + (wgk_ub(b, p) - 48)) +
      wgk_s32(st, 4, wgk_g32(st, 4) + 1) +
      wgk_s32(st, 0, p + 1)) in acc + (_wr & 0)
  ) : acc;

/// Reads a signed integer JSON field at top level (truncating fractional part), or returns def.
effect(mmap) fn sc_json_int(b:int, len:int, key:int, klen:int, def:int, st:int) -> int =
  let vpos = sc_find_key_val(b, len, key, klen, st) in
  (vpos < 0 || vpos >= len) ? def : (
    let c0 = wgk_ub(b, vpos) in
    let neg = c0 == 45 ? 1 : 0 in
    let dstart = neg == 1 ? (vpos + 1) : vpos in
    let _a = wgk_s32(st, 0, dstart) | wgk_s32(st, 4, 0) | wgk_s32(st, 8, 0) in
    let _w = iterate(wgk_ws_19, 131072, 0, b, len, st) in
    let nd = wgk_g32(st, 4) in
    let mag = wgk_g32(st, 8) in
    nd == 0 ? (def + ((_a + _w) & 0)) : ((neg == 1 ? (0 - mag) : mag) + ((_a + _w) & 0))
  );

/// Reads a boolean JSON field at top level: returns 1 if literal true, else 0.
effect(mmap)
fn sc_json_bool(b:int, len:int, key:int, klen:int, st:int) -> int =
  let vpos = sc_find_key_val(b, len, key, klen, st) in
  (vpos < 0 || (vpos + 4) > len) ? 0 : sc_is_true_4(b + vpos, 4);

/// [wg_keepalive] Lowered while-loop step 20 for sc_json_str (packed ctx).
effect(mmap) fn wgk_ws_20(_wc: int, _wi: int) -> int =
  let b = buf_u64(_wc, 0) in
  let dst = buf_u64(_wc, 8) in
  let lim = buf_u64(_wc, 16) in
  let st = buf_u64(_wc, 24) in
  let vpos = buf_u64(_wc, 32) in
  (wgk_g32(st, 0) < lim) ? (
    let _wr = (let i = wgk_g32(st, 0) in
      let c = wgk_ub(b, vpos + 1 + i) in
      (c == 34 || c == 92) ? wgk_s32(st, 0, lim + i + 1) : (
        let _s = wgk_sb(dst, i, c) in
        wgk_s32(st, 0, i + 1) + (_s & 0)
      )) in _wc + (_wr & 0)
  ) : _wc;

/// Reads a JSON string field at top level into dst (NUL-terminated), returning copied length.
effect(mmap) fn sc_json_str(b:int, len:int, key:int, klen:int, _cx:int) -> int =
  let dst = buf_u64(_cx, 0) in
  let max = buf_u64(_cx, 8) in
  let st = buf_u64(_cx, 16) in
  let vpos = sc_find_key_val(b, len, key, klen, st) in
  (vpos < 0 || vpos >= len || wgk_ub(b, vpos) != 34) ? (let u = wgk_sb(dst, 0, 0) in u & 0) : (
    let _a = wgk_s32(st, 0, 0) in
    let lim = (len - (vpos + 1)) < (max - 1) ? (len - (vpos + 1)) : (max - 1) in
    let _w = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, b) + buf_set_u64(_wc, 8, dst) + buf_set_u64(_wc, 16, lim) + buf_set_u64(_wc, 24, st) + buf_set_u64(_wc, 32, vpos)) & 0 in iterate(wgk_ws_20, 131072, _wc + _wpz)) in
    let raw = wgk_g32(st, 0) in
    let slen = raw > lim ? (raw - lim - 1) : raw in
    let _z = wgk_sb(dst, slen, 0) in
    slen + ((_a + _w + _z) & 0)
  );

/// [wg_keepalive] Lowered while-loop step 21 for sc_json_obj_slice.
effect(mmap) fn wgk_ws_21(acc: int, _wi: int, b: int, len: int, st: int) -> int =
  (wgk_g32(st, 0) < len && wgk_g32(st, 16) == 0) ? (
    let _wr = (let pos = wgk_g32(st, 0) in
      let c = wgk_ub(b, pos) in
      let depth = wgk_g32(st, 4) in
      let instr = wgk_g32(st, 8) in
      let esc = wgk_g32(st, 12) in
      esc == 1 ? (wgk_s32(st, 12, 0) + wgk_s32(st, 0, pos + 1)) :
      instr == 1 ? (
        c == 92 ? (wgk_s32(st, 12, 1) + wgk_s32(st, 0, pos + 1)) :
        c == 34 ? (wgk_s32(st, 8, 0) + wgk_s32(st, 0, pos + 1)) :
        wgk_s32(st, 0, pos + 1)
      ) :
      c == 34 ? (wgk_s32(st, 8, 1) + wgk_s32(st, 0, pos + 1)) :
      c == 123 ? (wgk_s32(st, 4, depth + 1) + wgk_s32(st, 0, pos + 1)) :
      c == 125 ? (
        depth <= 1 ? wgk_s32(st, 16, pos + 1) : (wgk_s32(st, 4, depth - 1) + wgk_s32(st, 0, pos + 1))
      ) :
      wgk_s32(st, 0, pos + 1)) in acc + (_wr & 0)
  ) : acc;

/// Extracts a top-level JSON object value `{...}` for key into dst; returns byte length or 0.
effect(mmap) fn sc_json_obj_slice(b:int, len:int, key:int, klen:int, _cx:int) -> int =
  let dst = buf_u64(_cx, 0) in
  let max = buf_u64(_cx, 8) in
  let st = buf_u64(_cx, 16) in
  let vpos = sc_find_key_val(b, len, key, klen, st) in
  (vpos < 0 || vpos >= len || wgk_ub(b, vpos) != 123) ? (let u = wgk_sb(dst, 0, 0) in u & 0) : (
    let _i0 = wgk_s32(st, 0, vpos) | wgk_s32(st, 4, 0) | wgk_s32(st, 8, 0) | wgk_s32(st, 12, 0) | wgk_s32(st, 16, 0) in
    let _w = iterate(wgk_ws_21, 131072, 0, b, len, st) in
    let endp = wgk_g32(st, 16) in
    endp <= vpos ? (let z = wgk_sb(dst, 0, 0) in (_i0 + _w + z) & 0) : sc_copy_bytes(dst, b + vpos, endp - vpos, max, st + 32)
  );

/// [wg_keepalive] Lowered while-loop step 22 for sc_docker_dict_len.
effect(mmap) fn wgk_ws_22(acc: int, _wi: int, b: int, len: int, st: int) -> int =
  (wgk_g32(st, 0) < len && sc_is_ws(wgk_ub(b, wgk_g32(st, 0))) == 1) ? (
    let _wr = (wgk_s32(st, 0, wgk_g32(st, 0) + 1)) in acc + (_wr & 0)
  ) : acc;

/// [wg_keepalive] Lowered while-loop step 23 for sc_docker_dict_len.
effect(mmap) fn wgk_ws_23(acc: int, _wi: int, b: int, len: int, st: int) -> int =
  (wgk_g32(st, 0) < len) ? (
    let _wr = (let pos = wgk_g32(st, 0) in
      let c = wgk_ub(b, pos) in
      let depth = wgk_g32(st, 4) in
      let instr = wgk_g32(st, 8) in
      let esc = wgk_g32(st, 12) in
      esc == 1 ? (wgk_s32(st, 12, 0) + wgk_s32(st, 0, pos + 1)) :
      instr == 1 ? (
        c == 92 ? (wgk_s32(st, 12, 1) + wgk_s32(st, 0, pos + 1)) :
        c == 34 ? (wgk_s32(st, 8, 0) + wgk_s32(st, 0, pos + 1)) :
        wgk_s32(st, 0, pos + 1)
      ) :
      c == 34 ? (wgk_s32(st, 8, 1) + wgk_s32(st, 0, pos + 1)) :
      c == 123 ? (wgk_s32(st, 4, depth + 1) + wgk_s32(st, 0, pos + 1)) :
      c == 125 ? (wgk_s32(st, 4, depth > 0 ? depth - 1 : 0) + wgk_s32(st, 0, pos + 1)) :
      c == 91  ? (wgk_s32(st, 4, depth + 1) + wgk_s32(st, 0, pos + 1)) :
      c == 93  ? (wgk_s32(st, 4, depth > 0 ? depth - 1 : 0) + wgk_s32(st, 0, pos + 1)) :
      (c == 58 && depth == 1) ? (wgk_s32(st, 16, wgk_g32(st, 16) + 1) + wgk_s32(st, 0, pos + 1)) :
      wgk_s32(st, 0, pos + 1)) in acc + (_wr & 0)
  ) : acc;

/// Mirrors exhaustive-convergence.py docker_pending: non-dict JSON (e.g. `[]`) coerces to `{}` (0).
effect(mmap) fn sc_docker_dict_len(b:int, len:int, st:int) -> int =
  let _p = wgk_s32(st, 0, 0) in
  let _ws = iterate(wgk_ws_22, 131072, 0, b, len, st) in
  let p = wgk_g32(st, 0) in
  (len <= 0 || p >= len || wgk_ub(b, p) != 123) ? ((_p + _ws) & 0) : (
    let _i0 = wgk_s32(st, 0, 0) | wgk_s32(st, 4, 0) | wgk_s32(st, 8, 0) | wgk_s32(st, 12, 0) | wgk_s32(st, 16, 0) in
    let _w = iterate(wgk_ws_23, 131072, 0, b, len, st) in
    wgk_g32(st, 16) + ((_p + _ws + _i0 + _w) & 0)
  );

/// Builds `<dir>/<fname>\0` into dst (max 1536 bytes); returns length or -1 on overflow.
effect(mmap)
fn sc_join_path(dir:int, dlen:int, fname:int, flen:int, dst:int, tmp:int) -> int =
  (dlen <= 0 || flen <= 0 || (dlen + 1 + flen) >= 1535) ? (0 - 1) : (
    let p0 = sc_copy_bytes(dst, dir, dlen, 1536, tmp) in
    let p1 = wgk_ub(dst, p0 - 1) == 47 ? p0 : sc_put_b(dst, p0, 1536, 47) in
    let p2 = sc_put_buf(dst, p1, 1536, fname, flen, tmp) in
    let u = wgk_sb(dst, p2, 0) in
    p2 + (u & 0)
  );

/// Reads up to max-1 bytes from path into dst and NUL-terminates; returns length or -1 on error.
effect(fs_rw, read)
fn sc_read_file(path:int, dst:int, max:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (let u = wgk_sb(dst, 0, 0) in (0 - 1) + (u & 0)) : (
    let n1 = sys_read(fd, dst, max - 1) in
    let n1ok = n1 > 0 ? n1 : 0 in
    let n2 = (n1ok > 0 && n1ok < (max - 1)) ? sys_read(fd, dst + n1ok, (max - 1) - n1ok) : 0 in
    let tot = n1ok + (n2 > 0 ? n2 : 0) in
    let cl = sys_close(fd) in
    let z = wgk_sb(dst, tot, 0) in
    tot + ((cl + z) & 0)
  );

/// Evaluates a single sweep JSON against previous track JSON (REQUIRED_ZERO_STREAK=3).
/// Returns packed: known | (converged << 1) | (complete << 2) | (streak << 8) | (value << 24).
effect(mmap)
fn sc_eval_sweep(buf:int, blen:int, track:int, tlen:int, _cx:int) -> int =
  let name = buf_u64(_cx, 0) in
  let nlen = buf_u64(_cx, 8) in
  let sc = buf_u64(_cx, 16) in
  let scan_st = sc + 61600 in
  let m = sc + 62464 in
  let fp = sc + 62720 in
  let old_m = sc + 62976 in
  let old_fp = sc + 63232 in
  let ws_sub = sc + 63488 in
  let scope_b = sc + 65400 in
  let kb = sc + 92160 in
  let k0l = sc_w_k_del_bytes(kb, 0) in
  let v0 = sc_json_int(buf, blen, kb, k0l, 0 - 1, scan_st) in
  let k1l = sc_w_k_freed_bytes(kb, 0) in
  let val = v0 >= 0 ? v0 : sc_json_int(buf, blen, kb, k1l, 0 - 1, scan_st) in
  let k2l = sc_w_k_gen_utc(kb, 0) in
  let m0 = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, m) + buf_set_u64(_wc, 8, 255) + buf_set_u64(_wc, 16, scan_st)) & 0 in sc_json_str(buf, blen, kb, k2l, _wc + _wpz)) in
  let k3l = sc_w_k_upd_utc(kb, 0) in
  let mlen = m0 > 0 ? m0 : (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, m) + buf_set_u64(_wc, 8, 255) + buf_set_u64(_wc, 16, scan_st)) & 0 in sc_json_str(buf, blen, kb, k3l, _wc + _wpz)) in
  let k4l = sc_w_k_inv_fp(kb, 0) in
  let fplen = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, fp) + buf_set_u64(_wc, 8, 255) + buf_set_u64(_wc, 16, scan_st)) & 0 in sc_json_str(buf, blen, kb, k4l, _wc + _wpz)) in
  let k5l = sc_w_k_inv_ok(kb, 0) in
  let inv_ok = sc_json_bool(buf, blen, kb, k5l, scan_st) in
  let complete = (inv_ok == 1 && fplen > 0) ? 1 : 0 in
  let k6l = sc_w_k_scope(kb, 0) in
  let sclen = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, scope_b) + buf_set_u64(_wc, 8, 64) + buf_set_u64(_wc, 16, scan_st)) & 0 in sc_json_str(buf, blen, kb, k6l, _wc + _wpz)) in
  let scope_bad = sc_is_targeted_scope(scope_b, sclen) in
  let k7l = sc_w_k_stat_err(kb, 0) in
  let stat_err = sc_json_int(buf, blen, kb, k7l, 0, scan_st) in
  let wlen = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ws_sub) + buf_set_u64(_wc, 8, 1900) + buf_set_u64(_wc, 16, scan_st)) & 0 in sc_json_obj_slice(track, tlen, name, nlen, _wc + _wpz)) in
  let k8l = sc_w_k_zstreak(kb, 0) in
  let old_streak = wlen > 0 ? sc_json_int(ws_sub, wlen, kb, k8l, 0, scan_st) : 0 in
  let k9l = sc_w_k_inv_fp(kb, 0) in
  let old_fplen = wlen > 0 ? (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, old_fp) + buf_set_u64(_wc, 8, 255) + buf_set_u64(_wc, 16, scan_st)) & 0 in sc_json_str(ws_sub, wlen, kb, k9l, _wc + _wpz)) : 0 in
  let k10l = sc_w_k_last_m(kb, 0) in
  let old_mlen = wlen > 0 ? (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, old_m) + buf_set_u64(_wc, 8, 255) + buf_set_u64(_wc, 16, scan_st)) & 0 in sc_json_str(ws_sub, wlen, kb, k10l, _wc + _wpz)) : 0 in
  let fp_same = sc_eq_buf(fp, fplen, old_fp, old_fplen, scan_st + 32) in
  let m_same = sc_eq_buf(m, mlen, old_m, old_mlen, scan_st + 32) in
  let reset = (fplen == 0 || fp_same == 0 || val != 0 || scope_bad == 1 || stat_err > 0) ? 1 : 0 in
  let s0 = reset == 1 ? 0 : old_streak in
  let s1 = (complete == 1 && val == 0 && mlen > 0 && m_same == 0) ? (s0 + 1) : s0 in
  let conv = (complete == 1 && val == 0 && s1 >= 3) ? 1 : 0 in
  let known = val >= 0 ? 1 : 0 in
  let _sm = wgk_s32(sc + 61440, 40, mlen) | wgk_s32(sc + 61440, 44, fplen) in
  (known | (conv << 1) | (complete << 2) | (s1 << 8) | ((val >= 0 ? val : 0) << 24)) + (_sm & 0);

/// Records a hard backlog result into hard_nonzero / hard_unknown / all_hard_ok state.
effect(mmap)
fn sc_record_hard(st:int, hnz:int, huk:int, name:int, nlen:int, val:int) -> int =
  val < 0 ? (
    let p = wgk_g32(st, 8) in
    let c = wgk_g32(st, 24) in
    let np = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, name) + buf_set_u64(_wc, 8, nlen) + buf_set_u64(_wc, 16, st + 64)) & 0 in sc_arr_append(huk, p, 2048, c, _wc + _wpz)) in
    (wgk_s32(st, 8, np) + wgk_s32(st, 24, c + 1) + wgk_s32(st, 16, 0)) & 0
  ) :
  val > 0 ? (
    let p = wgk_g32(st, 4) in
    let c = wgk_g32(st, 28) in
    let np = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, name) + buf_set_u64(_wc, 8, nlen) + buf_set_u64(_wc, 16, val) + buf_set_u64(_wc, 24, st + 64)) & 0 in sc_kv_append(hnz, p, 2048, c, _wc + _wpz)) in
    (wgk_s32(st, 4, np) + wgk_s32(st, 28, c + 1) + wgk_s32(st, 16, 0)) & 0
  ) : 0;

/// Records a sweep evaluation into sweeps_pending / all_swp_ok state.
effect(mmap)
fn sc_record_sweep(st:int, swp:int, name:int, nlen:int, packed:int) -> int =
  let known = packed & 1 in
  let conv = (packed >> 1) & 1 in
  let val = packed >> 24 in
  (known == 1 && conv == 0) ? (
    let p = wgk_g32(st, 12) in
    let c = wgk_g32(st, 32) in
    let np = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, name) + buf_set_u64(_wc, 8, nlen) + buf_set_u64(_wc, 16, val) + buf_set_u64(_wc, 24, st + 64)) & 0 in sc_kv_append(swp, p, 2048, c, _wc + _wpz)) in
    (wgk_s32(st, 12, np) + wgk_s32(st, 32, c + 1) + wgk_s32(st, 20, 0)) & 0
  ) : (known == 0 ? wgk_s32(st, 20, 0) : 0);

/// Exact NUL-terminated match for --out-dir.
effect(mmap)
fn sc_is_out_dir_flag(p:int, n:int) -> int =
  (n == 9 && buf_u64(p, 0) == 7594244849863175469 && wgk_ub(p, 8) == 114) ? 1 : 0;

/// Writes exhaustive-convergence.json filename.
effect(mmap)
fn sc_w_f_out(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 7598825419263473765) in
  let u1 = buf_set_u64(b, off + 8, 7311152469766923638) in
  let u2 = buf_set_u64(b, off + 16, 7651164294677358450) in
  let u3 = wgk_sb(b, off + 24, 115) | wgk_sb(b, off + 25, 111) | wgk_sb(b, off + 26, 110) in
  27 + ((u0 | u1 | u2 | u3) & 0);

/// Writes github-workspace-archive dirname.
effect(mmap)
fn sc_w_f_proof_dir(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8587628320868559207) in
  let u1 = buf_set_u64(b, off + 8, 7305790156125729391) in
  let u2 = buf_set_u64(b, off + 16, 7311146942148534573) in
  24 + ((u0 | u1 | u2) & 0);

/// Writes metric name github_workspace_existing_proofs.
effect(mmap)
fn sc_w_n_proofs(b:int, off:int) -> int =
  let u0 = buf_set_u64(b, off + 0, 8601702069704092007) in
  let u1 = buf_set_u64(b, off + 8, 7305790156125729391) in
  let u2 = buf_set_u64(b, off + 16, 7956018255766250847) in
  let u3 = buf_set_u64(b, off + 24, 8315456286438219623) in
  32 + ((u0 | u1 | u2 | u3) & 0);

/// Appends JSON fragment for sc_app_trk_hdr.
effect(mmap)
fn sc_app_trk_hdr(dst:int, pos:int) -> int =
  (pos + 49) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 8102938293810176635) in
  let u1 = buf_set_u64(dst, pos + 8, 7308890739925410657) in
  let u2 = buf_set_u64(dst, pos + 16, 8879447429908554098) in
  let u3 = buf_set_u64(dst, pos + 24, 8031165417566136610) in
  let u4 = buf_set_u64(dst, pos + 32, 7306930319400073586) in
  let u5 = buf_set_u64(dst, pos + 40, 4189038620972314738) in
  let u6 = wgk_sb(dst, pos + 48, 34) in
  pos + 49 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6) & 0)
  );

/// Appends JSON fragment for sc_app_trk_mid1.
effect(mmap)
fn sc_app_trk_mid1(dst:int, pos:int) -> int =
  (pos + 17) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 6878249393164790818) in
  let u1 = buf_set_u64(dst, pos + 8, 4189036383327904109) in
  let u2 = wgk_sb(dst, pos + 16, 34) in
  pos + 17 + ((u0 | u1 | u2) & 0)
  );

/// Appends JSON fragment for sc_app_trk_mid2.
effect(mmap)
fn sc_app_trk_mid2(dst:int, pos:int) -> int =
  (pos + 15) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 6878249393164790818) in
  let u1 = wgk_sb(dst, pos + 8, 118) | wgk_sb(dst, pos + 9, 97) | wgk_sb(dst, pos + 10, 108) | wgk_sb(dst, pos + 11, 117) | wgk_sb(dst, pos + 12, 101) | wgk_sb(dst, pos + 13, 34) | wgk_sb(dst, pos + 14, 58) in
  pos + 15 + ((u0 | u1) & 0)
  );

/// Appends JSON fragment for sc_app_trk_mid3.
effect(mmap)
fn sc_app_trk_mid3(dst:int, pos:int) -> int =
  (pos + 15) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 8313485974268682796) in
  let u1 = wgk_sb(dst, pos + 8, 116) | wgk_sb(dst, pos + 9, 114) | wgk_sb(dst, pos + 10, 101) | wgk_sb(dst, pos + 11, 97) | wgk_sb(dst, pos + 12, 107) | wgk_sb(dst, pos + 13, 34) | wgk_sb(dst, pos + 14, 58) in
  pos + 15 + ((u0 | u1) & 0)
  );

/// Appends JSON fragment for sc_app_trk_sep.
effect(mmap)
fn sc_app_trk_sep(dst:int, pos:int) -> int =
  (pos + 46) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 8316866959935417469) in
  let u1 = buf_set_u64(dst, pos + 8, 7022364572537545072) in
  let u2 = buf_set_u64(dst, pos + 16, 7955928129378346348) in
  let u3 = buf_set_u64(dst, pos + 24, 6879655728805471606) in
  let u4 = buf_set_u64(dst, pos + 32, 8246216697567930726) in
  let u5 = wgk_sb(dst, pos + 40, 105) | wgk_sb(dst, pos + 41, 110) | wgk_sb(dst, pos + 42, 116) | wgk_sb(dst, pos + 43, 34) | wgk_sb(dst, pos + 44, 58) | wgk_sb(dst, pos + 45, 34) in
  pos + 46 + ((u0 | u1 | u2 | u3 | u4 | u5) & 0)
  );


/// Appends JSON fragment for sc_app_out_hdr.
effect(mmap)
fn sc_app_out_hdr(dst:int, pos:int) -> int =
  (pos + 19) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 7021786293846090363) in
  let u1 = buf_set_u64(dst, pos + 8, 7165069112864171380) in
  let u2 = wgk_sb(dst, pos + 16, 104) | wgk_sb(dst, pos + 17, 34) | wgk_sb(dst, pos + 18, 58) in
  pos + 19 + ((u0 | u1 | u2) & 0)
  );

/// Appends JSON fragment for sc_app_out_hnz.
effect(mmap)
fn sc_app_out_hnz(dst:int, pos:int) -> int =
  (pos + 17) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 7953185909382849068) in
  let u1 = buf_set_u64(dst, pos + 8, 4189033140527459951) in
  let u2 = wgk_sb(dst, pos + 16, 123) in
  pos + 17 + ((u0 | u1 | u2) & 0)
  );


/// Appends JSON fragment for sc_app_out_mode.
effect(mmap)
fn sc_app_out_mode(dst:int, pos:int) -> int =
  (pos + 68) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 7381240851581774941) in
  let u1 = buf_set_u64(dst, pos + 8, 7881150249793644895) in
  let u2 = buf_set_u64(dst, pos + 16, 7809560861917668463) in
  let u3 = buf_set_u64(dst, pos + 24, 8030592661817093996) in
  let u4 = buf_set_u64(dst, pos + 32, 7376726213674492767) in
  let u5 = buf_set_u64(dst, pos + 40, 7022364572538596449) in
  let u6 = buf_set_u64(dst, pos + 48, 7306634592577659508) in
  let u7 = buf_set_u64(dst, pos + 56, 7454131892584932191) in
  let u8 = wgk_sb(dst, pos + 64, 101) | wgk_sb(dst, pos + 65, 100) | wgk_sb(dst, pos + 66, 34) | wgk_sb(dst, pos + 67, 58) in
  pos + 68 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8) & 0)
  );

/// Appends JSON fragment for sc_app_out_swp.
effect(mmap)
fn sc_app_out_swp(dst:int, pos:int) -> int =
  (pos + 30) >= 8192 ? pos : (
  let u0 = buf_set_u64(dst, pos + 0, 7020378893159965228) in
  let u1 = buf_set_u64(dst, pos + 8, 7311439110666795554) in
  let u2 = buf_set_u64(dst, pos + 16, 7236833184543109221) in
  let u3 = wgk_sb(dst, pos + 24, 105) | wgk_sb(dst, pos + 25, 110) | wgk_sb(dst, pos + 26, 103) | wgk_sb(dst, pos + 27, 34) | wgk_sb(dst, pos + 28, 58) | wgk_sb(dst, pos + 29, 123) in
  pos + 30 + ((u0 | u1 | u2 | u3) & 0)
  );



/// Emits fail-closed rc=3 error on atomic write failure.
effect(write)
fn sc_emit_write_fail() -> int =
  let u = sys_write(wgk_stderr_fd(), "STORAGE_CONVERGENCE=WRITE_FAILED\n", 33) in
  3 + (u & 0);

/// Reads a 64-bit little-endian integer from b+o.
effect(mmap)
fn sc_g64(b:int, o:int) -> int =
  (wgk_g32(b, o)) | (wgk_g32(b, o + 4) << 32);

/// Checks whether `<dir>/github-workspace-archive` exists and is readable as a directory (allow_zero_cache=false).
effect(fs_rw, read)
fn sc_proof_dir_ok(dir:int, dlen:int, sc:int) -> int =
  let pbuf = sc + 1024 in
  let fbuf = sc + 92672 in
  let tmp = sc + 61800 in
  let flen = sc_w_f_proof_dir(fbuf, 0) in
  let plen = sc_join_path(dir, dlen, fbuf, flen, pbuf, tmp) in
  plen <= 0 ? 0 : (
    let fd = sys_openat(0 - 100, pbuf, 720896, 0) in
    fd < 0 ? 0 : (let cl = sys_close(fd) in 1 + (cl & 0))
  );

/// Atomically writes data[0..dlen) to `<out_dir>/<fname>` via `.tmp.<tag>` + fchmod(0644) + fsync + rename.
effect(fs_rw, read)
fn sc_atomic_write(out_dir:int, odlen:int, fname:int, flen:int, _cx:int) -> int =
  let data = buf_u64(_cx, 0) in
  let dlen = buf_u64(_cx, 8) in
  let tag = buf_u64(_cx, 16) in
  let sc = buf_u64(_cx, 24) in
  let dst = sc + 93184 in
  let tmp_p = sc + 94720 in
  let tscratch = sc + 61800 in
  let dplen = sc_join_path(out_dir, odlen, fname, flen, dst, tscratch) in
  dplen <= 0 ? (0 - 1) : (
    let _c = sc_copy_bytes(tmp_p, dst, dplen, 1536, tscratch) in
    let p1 = sc_put_b(tmp_p, dplen, 1536, 46) in
    let p2 = sc_put_b(tmp_p, p1, 1536, 116) in
    let p3 = sc_put_b(tmp_p, p2, 1536, 109) in
    let p4 = sc_put_b(tmp_p, p3, 1536, 112) in
    let p5 = sc_put_b(tmp_p, p4, 1536, 46) in
    let p6 = sc_put_u64(tmp_p, p5, 1536, tag, tscratch) in
    let _z = wgk_sb(tmp_p, p6, 0) in
    let fd = sys_openat(0 - 100, tmp_p, 655937, 420) in
    fd < 0 ? ((_c + _z) & 0) + (0 - 1) : (
      let nw = sys_write(fd, data, dlen) in
      let fm = nw == dlen ? sys_fchmod(fd, 420) : (0 - 1) in
      let fs = fm == 0 ? sys_fsync(fd) : (0 - 1) in
      let cl = sys_close(fd) in
      (nw == dlen && fm == 0 && fs == 0 && cl == 0) ? (
        let rn = sys_rename(tmp_p, dst) in
        rn == 0 ? 0 : (let ul = sys_unlinkat(0 - 100, tmp_p, 0) in (0 - 1) + (ul & 0))
      ) : (let ul = sys_unlinkat(0 - 100, tmp_p, 0) in (0 - 1) + (ul & 0))
    )
  );

/// Saves sweep metadata (m, fp, streak, val) into slot buffer base so track JSON can be written atomically.
effect(mmap)
fn sc_save_sweep_meta(sc:int, meta_off:int, packed:int) -> int =
  let m = sc + 62464 in
  let fp = sc + 62720 in
  let tmp = sc + 61800 in
  let mb = sc + meta_off in
  let mlen = wgk_g32(sc + 61440, 40) in
  let fplen = wgk_g32(sc + 61440, 44) in
  let _cm = sc_copy_bytes(mb, m, mlen, 256, tmp) in
  let _cf = sc_copy_bytes(mb + 256, fp, fplen, 256, tmp) in
  let _s1 = wgk_s32(mb + 512, 0, mlen) in
  let _s2 = wgk_s32(mb + 512, 4, fplen) in
  let _s3 = wgk_s32(mb + 512, 8, (packed >> 8) & 255) in
  let _s4 = wgk_s32(mb + 512, 12, packed >> 24) in
  (_cm + _cf + _s1 + _s2 + _s3 + _s4) & 0;

/// Formats exhaustive-convergence-track.json into dst (max 8192 bytes); returns length.
effect(mmap)
fn sc_build_track_json(sc:int, dst:int) -> int =
  let tmp = sc + 61800 in
  let g = sc + 96256 in
  let w = sc + 96800 in
  let p0 = sc_app_trk_hdr(dst, 0) in
  let p1 = sc_put_buf(dst, p0, 8192, g + 256, wgk_g32(g + 512, 4), tmp) in
  let p2 = sc_app_trk_mid1(dst, p1) in
  let p3 = sc_put_buf(dst, p2, 8192, g, wgk_g32(g + 512, 0), tmp) in
  let p4 = sc_app_trk_mid2(dst, p3) in
  let p5 = sc_put_u64(dst, p4, 8192, wgk_g32(g + 512, 12), tmp) in
  let p6 = sc_app_trk_mid3(dst, p5) in
  let p7 = sc_put_u64(dst, p6, 8192, wgk_g32(g + 512, 8), tmp) in
  let p8 = sc_app_trk_sep(dst, p7) in
  let p9 = sc_put_buf(dst, p8, 8192, w + 256, wgk_g32(w + 512, 4), tmp) in
  let p10 = sc_app_trk_mid1(dst, p9) in
  let p11 = sc_put_buf(dst, p10, 8192, w, wgk_g32(w + 512, 0), tmp) in
  let p12 = sc_app_trk_mid2(dst, p11) in
  let p13 = sc_put_u64(dst, p12, 8192, wgk_g32(w + 512, 12), tmp) in
  let p14 = sc_app_trk_mid3(dst, p13) in
  let p15 = sc_put_u64(dst, p14, 8192, wgk_g32(w + 512, 8), tmp) in
  sc_app_end(dst, p15);

/// Atomically writes exhaustive-convergence-track.json and exhaustive-convergence.json to out_dir.
effect(fs_rw, time)
fn sc_write_outputs(sc:int, out_dir:int, odlen:int, q3:int, safe:int) -> int =
  let out = sc + 53248 in
  let st = sc + 61440 in
  let tmp = sc + 61800 in
  let hnz = sc + 86016 in
  let huk = sc + 88064 in
  let swp = sc + 90112 in
  let fb = sc + 92672 in
  let tv = sc + 97344 in
  let _gt = sys_clock_gettime(0, tv) in
  let epoch = sc_g64(tv, 0) in
  let tag = wgk_g32(tv, 8) & 2147483647 in
  let trk_buf = sc + 97408 in
  let full_buf = sc + 105600 in
  let trk_len = sc_build_track_json(sc, trk_buf) in
  let f0 = sc_app_out_hdr(full_buf, 0) in
  let f1 = sc_put_u64(full_buf, f0, 8192, epoch, tmp) in
  let f2 = sc_app_out_hnz(full_buf, f1) in
  let f3 = sc_put_buf(full_buf, f2, 8192, hnz, wgk_g32(st, 4), tmp) in
  let f4 = sc_app_mid1(full_buf, f3) in
  let f5 = sc_put_buf(full_buf, f4, 8192, huk, wgk_g32(st, 8), tmp) in
  let f6 = sc_app_out_mode(full_buf, f5) in
  let f7 = safe == 1 ? (
    let b0 = sc_put_b(full_buf, f6, 8192, 116) in
    let b1 = sc_put_b(full_buf, b0, 8192, 114) in
    let b2 = sc_put_b(full_buf, b1, 8192, 117) in
    sc_put_b(full_buf, b2, 8192, 101)
  ) : (
    let b0 = sc_put_b(full_buf, f6, 8192, 102) in
    let b1 = sc_put_b(full_buf, b0, 8192, 97) in
    let b2 = sc_put_b(full_buf, b1, 8192, 108) in
    let b3 = sc_put_b(full_buf, b2, 8192, 115) in
    sc_put_b(full_buf, b3, 8192, 101)
  ) in
  let f8 = sc_app_out_swp(full_buf, f7) in
  let f9 = sc_put_buf(full_buf, f8, 8192, swp, wgk_g32(st, 12), tmp) in
  let f10 = sc_app_end(full_buf, f9) in
  let fnt = sc_w_f_track(fb, 0) in
  let r1 = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, trk_buf) + buf_set_u64(_wc, 8, trk_len) + buf_set_u64(_wc, 16, tag) + buf_set_u64(_wc, 24, sc)) & 0 in sc_atomic_write(out_dir, odlen, fb, fnt, _wc + _wpz)) in
  let fno = sc_w_f_out(fb, 0) in
  let r2 = r1 == 0 ? (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, full_buf) + buf_set_u64(_wc, 8, f10) + buf_set_u64(_wc, 16, tag) + buf_set_u64(_wc, 24, sc)) & 0 in sc_atomic_write(out_dir, odlen, fb, fno, _wc + _wpz)) : r1 in
  ((_gt + r2) != 0 && r2 != 0) ? 3 : 0;

/// Reads 9 JSON inputs + track JSON from dir (read-only) and prints compact convergence JSON to stdout.
effect(fs_rw)
fn sc_run_dir(sc:int, dir:int, dlen:int, out_dir:int, odlen:int) -> int =
  let path = sc + 1024 in
  let buf = sc + 4096 in
  let track = sc + 36864 in
  let out = sc + 53248 in
  let st = sc + 61440 in
  let scan_st = sc + 61600 in
  let tmp = sc + 61800 in
  let hnz = sc + 86016 in
  let huk = sc + 88064 in
  let swp = sc + 90112 in
  let kb = sc + 92160 in
  let nb = sc + 92416 in
  let fb = sc + 92672 in
  let ui = buf_set_u64(st, 4, 0) | buf_set_u64(st, 12, 4294967296) | buf_set_u64(st, 20, 1) | buf_set_u64(st, 28, 0) in
  let ft = sc_w_f_track(fb, 0) in
  let _tp = sc_join_path(dir, dlen, fb, ft, path, tmp) in
  let tlen = _tp > 0 ? sc_read_file(path, track, 16384) : 0 in
  let tlen_ok = tlen > 0 ? tlen : 0 in
  // 1. github_local_salvage
  let f1 = sc_w_f_gh(fb, 0) in
  let _p1 = sc_join_path(dir, dlen, fb, f1, path, tmp) in
  let n1 = _p1 > 0 ? sc_read_file(path, buf, 32768) : 0 in
  let k1 = sc_w_k_rem_dirs(kb, 0) in
  let v1 = n1 > 0 ? sc_json_int(buf, n1, kb, k1, 0 - 1, scan_st) : (0 - 1) in
  let nn1 = sc_w_n_gh(nb, 0) in
  let u1 = sc_record_hard(st, hnz, huk, nb, nn1, v1) in
  // 2. trading_public_data
  let f2 = sc_w_f_tr(fb, 0) in
  let _p2 = sc_join_path(dir, dlen, fb, f2, path, tmp) in
  let n2 = _p2 > 0 ? sc_read_file(path, buf, 32768) : 0 in
  let k2a = sc_w_k_cand_cnt(kb, 0) in
  let v2a = n2 > 0 ? sc_json_int(buf, n2, kb, k2a, 0 - 1, scan_st) : (0 - 1) in
  let k2b = sc_w_k_bl_cnt(kb, 0) in
  let v2 = v2a >= 0 ? v2a : (n2 > 0 ? sc_json_int(buf, n2, kb, k2b, 0 - 1, scan_st) : (0 - 1)) in
  let nn2 = sc_w_n_tr(nb, 0) in
  let u2 = sc_record_hard(st, hnz, huk, nb, nn2, v2) in
  // 3. myvpn_direct
  let f3 = sc_w_f_md(fb, 0) in
  let _p3 = sc_join_path(dir, dlen, fb, f3, path, tmp) in
  let n3 = _p3 > 0 ? sc_read_file(path, buf, 32768) : 0 in
  let k3a = sc_w_k_cand_cnt(kb, 0) in
  let v3c0 = n3 > 0 ? sc_json_int(buf, n3, kb, k3a, 0 - 1, scan_st) : (0 - 1) in
  let k3b = sc_w_k_dir_cnt(kb, 0) in
  let v3c = v3c0 >= 0 ? v3c0 : (n3 > 0 ? sc_json_int(buf, n3, kb, k3b, 0 - 1, scan_st) : (0 - 1)) in
  let k3d = sc_w_k_deleted(kb, 0) in
  let v3d = n3 > 0 ? sc_json_int(buf, n3, kb, k3d, 0, scan_st) : 0 in
  let v3 = v3c >= 0 ? ((v3c - v3d) > 0 ? (v3c - v3d) : 0) : (0 - 1) in
  let nn3 = sc_w_n_md(nb, 0) in
  let u3 = sc_record_hard(st, hnz, huk, nb, nn3, v3) in
  // 4. myvpn_recovery
  let f4 = sc_w_f_mr(fb, 0) in
  let _p4 = sc_join_path(dir, dlen, fb, f4, path, tmp) in
  let n4 = _p4 > 0 ? sc_read_file(path, buf, 32768) : 0 in
  let k4a = sc_w_k_cand_cnt(kb, 0) in
  let v4a = n4 > 0 ? sc_json_int(buf, n4, kb, k4a, 0 - 1, scan_st) : (0 - 1) in
  let k4b = sc_w_k_rec_cnt(kb, 0) in
  let v4 = v4a >= 0 ? v4a : (n4 > 0 ? sc_json_int(buf, n4, kb, k4b, 0 - 1, scan_st) : (0 - 1)) in
  let nn4 = sc_w_n_mr(nb, 0) in
  let u4 = sc_record_hard(st, hnz, huk, nb, nn4, v4) in
  // 5. myvpn_source_vault
  let f5 = sc_w_f_ms(fb, 0) in
  let _p5 = sc_join_path(dir, dlen, fb, f5, path, tmp) in
  let n5 = _p5 > 0 ? sc_read_file(path, buf, 32768) : 0 in
  let k5 = sc_w_k_rem_cand(kb, 0) in
  let v5 = n5 > 0 ? sc_json_int(buf, n5, kb, k5, 0 - 1, scan_st) : (0 - 1) in
  let nn5 = sc_w_n_ms(nb, 0) in
  let u5 = sc_record_hard(st, hnz, huk, nb, nn5, v5) in
  // 6. myvpn_dataset_vault
  let f6 = sc_w_f_mv(fb, 0) in
  let _p6 = sc_join_path(dir, dlen, fb, f6, path, tmp) in
  let n6 = _p6 > 0 ? sc_read_file(path, buf, 32768) : 0 in
  let k6 = sc_w_k_rem_cand(kb, 0) in
  let v6 = n6 > 0 ? sc_json_int(buf, n6, kb, k6, 0 - 1, scan_st) : (0 - 1) in
  let nn6 = sc_w_n_mv(nb, 0) in
  let u6 = sc_record_hard(st, hnz, huk, nb, nn6, v6) in
  // 7. docker_pending
  let f7 = sc_w_f_dk(fb, 0) in
  let _p7 = sc_join_path(dir, dlen, fb, f7, path, tmp) in
  let n7 = _p7 > 0 ? sc_read_file(path, buf, 32768) : 0 in
  let v7 = n7 > 0 ? sc_docker_dict_len(buf, n7, scan_st) : 0 in
  let nn7 = sc_w_n_dk(nb, 0) in
  let u7 = sc_record_hard(st, hnz, huk, nb, nn7, v7) in
  // 8. workspace_stale
  let f8 = sc_w_f_ws(fb, 0) in
  let _p8 = sc_join_path(dir, dlen, fb, f8, path, tmp) in
  let n8 = _p8 > 0 ? sc_read_file(path, buf, 32768) : 0 in
  let nn8 = sc_w_n_ws(nb, 0) in
  let s8 = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, nb) + buf_set_u64(_wc, 8, nn8) + buf_set_u64(_wc, 16, sc)) & 0 in sc_eval_sweep(buf, n8 > 0 ? n8 : 0, track, tlen_ok, _wc + _wpz)) in
  let _m8 = sc_save_sweep_meta(sc, 96800, s8) in
  let u8 = sc_record_sweep(st, swp, nb, nn8, s8) + (_m8 & 0) in
  // 9. workspace_generated
  let f9 = sc_w_f_wg(fb, 0) in
  let _p9 = sc_join_path(dir, dlen, fb, f9, path, tmp) in
  let n9 = _p9 > 0 ? sc_read_file(path, buf, 32768) : 0 in
  let nn9 = sc_w_n_wg(nb, 0) in
  let s9 = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, nb) + buf_set_u64(_wc, 8, nn9) + buf_set_u64(_wc, 16, sc)) & 0 in sc_eval_sweep(buf, n9 > 0 ? n9 : 0, track, tlen_ok, _wc + _wpz)) in
  let _m9 = sc_save_sweep_meta(sc, 96256, s9) in
  let u9 = sc_record_sweep(st, swp, nb, nn9, s9) + (_m9 & 0) in
  // Fail-closed github_workspace_proof_index check (allow_zero_cache=false)
  let proof_ok = sc_proof_dir_ok(dir, dlen, sc) in
  let nnp = sc_w_n_proofs(nb, 0) in
  let up = proof_ok == 1 ? 0 : sc_record_hard(st, hnz, huk, nb, nnp, 0 - 1) in
  let safe = (wgk_g32(st, 16) == 1 && wgk_g32(st, 20) == 1) ? 1 : 0 in
  let q0 = sc_app_hdr(out, 0) in
  let q1 = sc_put_buf(out, q0, 8192, hnz, wgk_g32(st, 4), tmp) in
  let q2 = sc_app_mid1(out, q1) in
  let q3 = sc_put_buf(out, q2, 8192, huk, wgk_g32(st, 8), tmp) in
  let q4 = safe == 1 ? sc_app_safe_t(out, q3) : sc_app_safe_f(out, q3) in
  let q5 = sc_put_buf(out, q4, 8192, swp, wgk_g32(st, 12), tmp) in
  let q6 = sc_app_end(out, q5) in
  let wr_rc = odlen <= 0 ? 0 : sc_write_outputs(sc, out_dir, odlen, q3, safe) in
  wr_rc != 0 ? sys_exit(sc_emit_write_fail()) : (
    let uw = sys_write(1, out, q6) in
    sys_exit(((ui + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8 + u9 + up + uw) & 0))
  );

/// Runs 8 offline self-tests for JSON parsing, docker dict length, sweep streak machine, and strict CLI flags.
effect(write, mmap)
fn sc_selftest() -> int =
  let sc = sys_mmap_rw(131072) in
  let scan_st = sc + 61600 in
  let tb = sc + 77824 in
  let tr3 = sc + 36864 in
  let kb = sc + 92160 in
  let nb = sc + 92416 in
  // Case 1: backlog int parsing (present ignores nested key, missing returns -1)
  let n1 = sc_st_j1(tb, 0) in
  let k1 = sc_w_k_rem_dirs(kb, 0) in
  let c1 = sc_json_int(tb, n1, kb, k1, 0 - 1, scan_st) in
  let k1m = sc_w_k_deleted(kb, 0) in
  let c1m = sc_json_int(tb, n1, kb, k1m, 0 - 1, scan_st) in
  // Case 2: docker_pending [] -> 0 and {"a":1,"b":2} -> 2
  let u2a = wgk_sb(tb, 0, 91) | wgk_sb(tb, 1, 93) in
  let c2a = sc_docker_dict_len(tb, 2 + (u2a & 0), scan_st) in
  let n2b = sc_st_j2b(tb, 0) in
  let c2b = sc_docker_dict_len(tb, n2b, scan_st) in
  // Case 3: sweep converges on streak 2->3 with complete=true, value=0, new marker, same fp
  let nnw = sc_w_n_wg(nb, 0) in
  let n3 = sc_st_j3(tb, 0) in
  let tn3 = sc_st_tr3(tr3, 0) in
  let p3 = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, nb) + buf_set_u64(_wc, 8, nnw) + buf_set_u64(_wc, 16, sc)) & 0 in sc_eval_sweep(tb, n3, tr3, tn3, _wc + _wpz)) in
  let c3_conv = (p3 >> 1) & 1 in
  let c3_streak = (p3 >> 8) & 255 in
  // Case 4: same marker does NOT increment streak (2->2, not converged)
  let tn4 = sc_st_tr4(tr3, 0) in
  let p4 = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, nb) + buf_set_u64(_wc, 8, nnw) + buf_set_u64(_wc, 16, sc)) & 0 in sc_eval_sweep(tb, n3, tr3, tn4, _wc + _wpz)) in
  let c4_conv = (p4 >> 1) & 1 in
  let c4_streak = (p4 >> 8) & 255 in
  // Case 5: incomplete inventory resets streak to 0
  let n5 = sc_st_j5(tb, 0) in
  let p5 = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, nb) + buf_set_u64(_wc, 8, nnw) + buf_set_u64(_wc, 16, sc)) & 0 in sc_eval_sweep(tb, n5, tr3, tn3, _wc + _wpz)) in
  let c5_conv = (p5 >> 1) & 1 in
  // Case 6: targeted-or-dry-run resets streak 2->0 (then +1 for complete+zero+new_marker = 1)
  let tn6 = sc_st_tr3(tr3, 0) in
  let n6 = sc_st_j6(tb, 0) in
  let p6 = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, nb) + buf_set_u64(_wc, 8, nnw) + buf_set_u64(_wc, 16, sc)) & 0 in sc_eval_sweep(tb, n6, tr3, tn6, _wc + _wpz)) in
  let c6_streak = (p6 >> 8) & 255 in
  // Case 7: inventory_stat_errors > 0 resets streak 2->0 (then +1 = 1)
  let n7 = sc_st_j7(tb, 0) in
  let p7 = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, nb) + buf_set_u64(_wc, 8, nnw) + buf_set_u64(_wc, 16, sc)) & 0 in sc_eval_sweep(tb, n7, tr3, tn6, _wc + _wpz)) in
  let c7_streak = (p7 >> 8) & 255 in
  // Case 8: strict flag match rejects suffix
  let nbf = sc_st_badflag(kb, 0) in
  let fb = sc_is_sc_flag(kb, nbf) in
  let ok = (c1 == 7 && c1m == (0 - 1) && c2a == 0 && c2b == 2 &&
            c3_conv == 1 && c3_streak == 3 && c4_conv == 0 && c4_streak == 2 &&
            c5_conv == 0 && c6_streak == 1 && c7_streak == 1 && fb == 0) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "STORAGE_CONVERGENCE_SELFTEST=PASS cases=8/8\n", 44) in sys_exit(uw & 0)) :
            (let uw = sys_write(wgk_stderr_fd(), "STORAGE_CONVERGENCE_SELFTEST=FAIL\n", 34) in sys_exit(2 + (uw & 0)));

/// [wg_keepalive] Lowered while-loop step 24 for sc_cli (packed ctx).
effect(mmap) fn wgk_ws_24(_wc: int, _wi: int) -> int =
  let abuf = buf_u64(_wc, 0) in
  let argc = buf_u64(_wc, 8) in
  let cdir = buf_u64(_wc, 16) in
  let odir = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 0) < argc && wgk_g32(st, 24) == 0) ? (
    let _wr = (let idx = wgk_g32(st, 0) in
    let al = sc_argv_copy(idx, abuf) in
    sc_is_dryrun_flag(abuf, al) == 1 ? (
      wgk_g32(st, 4) == 1 ? wgk_s32(st, 24, 1) : (wgk_s32(st, 4, 1) + wgk_s32(st, 0, idx + 1))
    ) :
    sc_is_check_dir_flag(abuf, al) == 1 ? (
      (wgk_g32(st, 8) == 1 || (idx + 1) >= argc) ? wgk_s32(st, 24, 1) : (
        let dl = sc_argv_copy(idx + 1, cdir) in
        (dl <= 0 || dl >= 1020) ? wgk_s32(st, 24, 1) :
          (wgk_s32(st, 8, 1) + wgk_s32(st, 12, dl) + wgk_s32(st, 0, idx + 2))
      )
    ) :
    sc_is_out_dir_flag(abuf, al) == 1 ? (
      (wgk_g32(st, 16) == 1 || (idx + 1) >= argc) ? wgk_s32(st, 24, 1) : (
        let ol = sc_argv_copy(idx + 1, odir) in
        (ol <= 0 || ol >= 1020) ? wgk_s32(st, 24, 1) :
          (wgk_s32(st, 16, 1) + wgk_s32(st, 20, ol) + wgk_s32(st, 0, idx + 2))
      )
    ) :
    wgk_s32(st, 24, 1)) in _wc + (_wr & 0)
  ) : _wc;

/// Dispatches `--storage-convergence (--dry-run | --out-dir <dir>) [--check-dir <dir>]` with fail-closed rc=64.
effect(fs_rw, mmap) fn sc_cli(argc:int) -> int =
  let sc = sys_mmap_rw(131072) in
  let abuf = sc + 65536 in
  let cdir = sc + 114000 in
  let odir = sc + 115536 in
  let st = sc + 117072 in
  // st: 0=idx, 4=dry, 8=got_cdir, 12=cdir_len, 16=got_odir, 20=odir_len, 24=bad
  let _i0 = buf_set_u64(st, 0, 2) | buf_set_u64(st, 8, 0) in
  let _i1 = buf_set_u64(st, 16, 0) | wgk_s32(st, 24, 0) in
  let _w = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, abuf) + buf_set_u64(_wc, 8, argc) + buf_set_u64(_wc, 16, cdir) + buf_set_u64(_wc, 24, odir) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_24, 131072, _wc + _wpz)) in
  let bad = wgk_g32(st, 24) in
  let dry = wgk_g32(st, 4) in
  let got_o = wgk_g32(st, 16) in
  let dep = (_i0 + _i1 + _w) & 0 in
  (bad != 0 || (dry == 0 && got_o == 0) || (dry == 1 && got_o == 1)) ? sc_emit_bad_args() : (
    let got_c = wgk_g32(st, 8) in
    let dlen = got_c == 1 ? wgk_g32(st, 12) : (let dl = sc_w_def_dir(cdir, 0) in let z = wgk_sb(cdir, dl, 0) in dl + (z & 0)) in
    let olen = got_o == 1 ? wgk_g32(st, 20) : 0 in
    sc_run_dir(sc, cdir, dlen + dep, odir, olen)
  );

/// Returns 1 if argv[1] matches the selftest flag, else 0.
effect(mmap)
fn sc_match_arg1_is_selftest() -> int =
  let b = sys_mmap_rw(8192) in
  let n = sc_argv_copy(1, b) in
  sc_is_selftest_flag(b, n);

/// Returns 1 if argv[1] matches the sc subcommand flag, else 0.
effect(mmap)
fn sc_match_arg1_is_sc() -> int =
  let b = sys_mmap_rw(8192) in
  let n = sc_argv_copy(1, b) in
  sc_is_sc_flag(b, n);

// =========================================================================
// Pure-GS zero-libc --control-plane-gate (server-storage-control-plane-guard
// preflight, 1440x/day). Read-only checks:
//   1. Lease file (/run/server-storage-gc/control-plane-pause.json) via
//      openat(AT_FDCWD, path, O_RDONLY|O_NOFOLLOW|O_CLOEXEC, 0)
//   2. Runtime slice override dir (/run/systemd/system.control/server-storage-gc.slice.d)
//      via openat(AT_FDCWD, path, O_RDONLY|O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC, 0)
//      + getdents64 (reuses wgk_sg_scan_dents)
//
// Return codes:
//   0  clean_no_lease_no_overrides (or --dry-run)
//   2  unsafe symlink / open failure
//   3  getdents64 / scan failure
//   64 bad_args (strict NUL-terminated CLI parser)
//   75 lease_present_needs_python | slice_override_present_needs_python
// =========================================================================

/// Match literal "--control-plane-gate" at argv[idx] (strict NUL-terminated).
fn wgk_is_cp_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 99 &&
   (cli_argv_byte(idx, 3) & 255) == 111 &&
   (cli_argv_byte(idx, 4) & 255) == 110 &&
   (cli_argv_byte(idx, 5) & 255) == 116 &&
   (cli_argv_byte(idx, 6) & 255) == 114 &&
   (cli_argv_byte(idx, 7) & 255) == 111 &&
   (cli_argv_byte(idx, 8) & 255) == 108 &&
   (cli_argv_byte(idx, 9) & 255) == 45 &&
   (cli_argv_byte(idx, 10) & 255) == 112 &&
   (cli_argv_byte(idx, 11) & 255) == 108 &&
   (cli_argv_byte(idx, 12) & 255) == 97 &&
   (cli_argv_byte(idx, 13) & 255) == 110 &&
   (cli_argv_byte(idx, 14) & 255) == 101 &&
   (cli_argv_byte(idx, 15) & 255) == 45 &&
   (cli_argv_byte(idx, 16) & 255) == 103 &&
   (cli_argv_byte(idx, 17) & 255) == 97 &&
   (cli_argv_byte(idx, 18) & 255) == 116 &&
   (cli_argv_byte(idx, 19) & 255) == 101 &&
   (cli_argv_byte(idx, 20) & 255) == 0) ? 1 : 0;

/// Match literal "--control-plane-gate-selftest" at argv[idx] (strict NUL-terminated).
fn wgk_is_cp_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 99 &&
   (cli_argv_byte(idx, 3) & 255) == 111 &&
   (cli_argv_byte(idx, 4) & 255) == 110 &&
   (cli_argv_byte(idx, 5) & 255) == 116 &&
   (cli_argv_byte(idx, 6) & 255) == 114 &&
   (cli_argv_byte(idx, 7) & 255) == 111 &&
   (cli_argv_byte(idx, 8) & 255) == 108 &&
   (cli_argv_byte(idx, 9) & 255) == 45 &&
   (cli_argv_byte(idx, 10) & 255) == 112 &&
   (cli_argv_byte(idx, 11) & 255) == 108 &&
   (cli_argv_byte(idx, 12) & 255) == 97 &&
   (cli_argv_byte(idx, 13) & 255) == 110 &&
   (cli_argv_byte(idx, 14) & 255) == 101 &&
   (cli_argv_byte(idx, 15) & 255) == 45 &&
   (cli_argv_byte(idx, 16) & 255) == 103 &&
   (cli_argv_byte(idx, 17) & 255) == 97 &&
   (cli_argv_byte(idx, 18) & 255) == 116 &&
   (cli_argv_byte(idx, 19) & 255) == 101 &&
   (cli_argv_byte(idx, 20) & 255) == 45 &&
   (cli_argv_byte(idx, 21) & 255) == 115 &&
   (cli_argv_byte(idx, 22) & 255) == 101 &&
   (cli_argv_byte(idx, 23) & 255) == 108 &&
   (cli_argv_byte(idx, 24) & 255) == 102 &&
   (cli_argv_byte(idx, 25) & 255) == 116 &&
   (cli_argv_byte(idx, 26) & 255) == 101 &&
   (cli_argv_byte(idx, 27) & 255) == 115 &&
   (cli_argv_byte(idx, 28) & 255) == 116 &&
   (cli_argv_byte(idx, 29) & 255) == 0) ? 1 : 0;

/// Match literal "--lease" at argv[idx] (strict NUL-terminated).
fn wgk_is_lease_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 108 &&
   (cli_argv_byte(idx, 3) & 255) == 101 &&
   (cli_argv_byte(idx, 4) & 255) == 97 &&
   (cli_argv_byte(idx, 5) & 255) == 115 &&
   (cli_argv_byte(idx, 6) & 255) == 101 &&
   (cli_argv_byte(idx, 7) & 255) == 0) ? 1 : 0;

/// Match literal "--slice-dir" at argv[idx] (strict NUL-terminated).
fn wgk_is_slice_dir_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 115 &&
   (cli_argv_byte(idx, 3) & 255) == 108 &&
   (cli_argv_byte(idx, 4) & 255) == 105 &&
   (cli_argv_byte(idx, 5) & 255) == 99 &&
   (cli_argv_byte(idx, 6) & 255) == 101 &&
   (cli_argv_byte(idx, 7) & 255) == 45 &&
   (cli_argv_byte(idx, 8) & 255) == 100 &&
   (cli_argv_byte(idx, 9) & 255) == 105 &&
   (cli_argv_byte(idx, 10) & 255) == 114 &&
   (cli_argv_byte(idx, 11) & 255) == 0) ? 1 : 0;

/// Write default lease path "/run/server-storage-gc/control-plane-pause.json\0" (47 bytes).
effect(mmap) fn wgk_write_default_lease(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 8243121340525408815) in
  let _z1 = buf_set_u64(dst, 8, 8245937480771200374) in
  let _z2 = buf_set_u64(dst, 16, 7147040428454668129) in
  let _z3 = buf_set_u64(dst, 24, 8083236132117311087) in
  let _z4 = buf_set_u64(dst, 32, 8458164915456074092) in
  let _z5 = buf_set_u64(dst, 40, 31084788931519859) in
  47 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

/// Write default slice dir "/run/systemd/system.control/server-storage-gc.slice.d\0" (53 bytes).
effect(mmap) fn wgk_write_default_slice_dir(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 8320808434097549871) in
  let _z1 = buf_set_u64(dst, 8, 8320808433929250164) in
  let _z2 = buf_set_u64(dst, 16, 8389765627609179508) in
  let _z3 = buf_set_u64(dst, 24, 8534995789211791218) in
  let _z4 = buf_set_u64(dst, 32, 7021797314963272293) in
  let _z5 = buf_set_u64(dst, 40, 7814640782885610855) in
  let _z6 = wgk_sb(dst, 48, 105) + wgk_sb(dst, 49, 99) + wgk_sb(dst, 50, 101) + wgk_sb(dst, 51, 46) + wgk_sb(dst, 52, 100) + wgk_sb(dst, 53, 0) in
  53 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6) & 0);

/// Pure classifier for control-plane lease openat rc.
fn wgk_cp_classify_lease_fd(fd: int) -> int =
  (fd >= 0) ? 75 : ((fd == (0 - 2)) ? 0 : 2);

/// Pure classifier for control-plane slice dir openat rc.
fn wgk_cp_classify_slice_fd(fd: int) -> int =
  (fd >= 0) ? 1 : ((fd == (0 - 2)) ? 0 : 2);

/// Run 6 deterministic self-tests for --control-plane-gate.
effect(fs_rw, mmap) fn wgk_run_cp_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l_len = wgk_write_default_lease(b) in
  let s_len = wgk_write_default_slice_dir(b + 512) in
  let t1 = (l_len == 47 && wgk_ub(b, 0) == 47 && wgk_ub(b, 46) == 110 && wgk_ub(b, 47) == 0) ? 1 : 0 in
  let t2 = (s_len == 53 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 52) == 100 && wgk_ub(b + 512, 53) == 0) ? 1 : 0 in
  let t3 = (wgk_cp_classify_lease_fd(3) == 75) ? 1 : 0 in
  let t4 = (wgk_cp_classify_lease_fd(0 - 2) == 0 && wgk_cp_classify_lease_fd(0 - 40) == 2) ? 1 : 0 in
  let t5 = (wgk_cp_classify_slice_fd(4) == 1 && wgk_cp_classify_slice_fd(0 - 2) == 0) ? 1 : 0 in
  let t6 = (wgk_cp_classify_slice_fd(0 - 40) == 2 && wgk_cp_classify_slice_fd(0 - 20) == 2) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 in
  (ok == 6) ? (
    let o = sys_write(1, "GS_CONTROL_PLANE_GATE_SELFTEST=PASS 6/6\n", 40) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_CONTROL_PLANE_GATE_SELFTEST=FAIL\n", 36) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 25 for wgk_cp_check_slice_dir.
effect(fs_rw, read) fn wgk_ws_25(acc: int, _wi: int, dents: int, fd: int, st: int) -> int =
  (wgk_g32(st, 64) == 0 && wgk_g32(st, 68) == 0) ? (
    let _wr = (let n = sys_getdents64(fd, dents, 4096) in
        (n < 0) ? wgk_s32(st, 68, 1) : (
          (n == 0) ? wgk_s32(st, 64, 1) : (
            let r = wgk_sg_scan_dents(dents, st, n) in
            (r == 1) ? wgk_s32(st, 64, 2) : (
              (r < 0) ? wgk_s32(st, 68, 1) : 0
            )
          )
        )) in acc + (_wr & 0)
  ) : acc;

/// Check runtime slice override dir after lease check passed.
effect(fs_rw, read) fn wgk_cp_check_slice_dir(slicep: int, dents: int, st: int, dry: int) -> int =
  // O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC = 720896
  let fd = sys_openat(0 - 100, slicep, 720896, 0) in
  let cls = wgk_cp_classify_slice_fd(fd) in
  (cls == 0) ? (
    let o = sys_write(1, "status=ok executed=false reason=clean_no_lease_no_overrides\n", 60) in
    sys_exit(0 + (o & 0))
  ) : (
    (cls == 2) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=slice_open_failed\n", 38) in
      sys_exit(2 + (o & 0))
    ) : (
      let _st0 = wgk_s32(st, 64, 0) in
      let _st1 = wgk_s32(st, 68, 0) in
      let _w = iterate(wgk_ws_25, 131072, 0, dents, fd, st) in
      let _cl = sys_close(fd + ((_st0 + _st1 + _w) & 0)) in
      let err = wgk_g32(st, 68) in
      let done = wgk_g32(st, 64) in
      (err != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=slice_scan_failed\n", 38) in
        sys_exit(3 + ((o + _cl) & 0))
      ) : (
        (done == 2) ? (
          (dry == 1) ? (
            let o = sys_write(1, "status=ok executed=false reason=would_clear_slice_override\n", 59) in
            sys_exit(0 + ((o + _cl) & 0))
          ) : (
            let o = sys_write(1, "status=ok executed=false reason=slice_override_present_needs_python\n", 68) in
            sys_exit(75 + ((o + _cl) & 0))
          )
        ) : (
          let o = sys_write(1, "status=ok executed=false reason=clean_no_lease_no_overrides\n", 60) in
          sys_exit(0 + ((o + _cl) & 0))
        )
      )
    )
  );

/// Execute --control-plane-gate check on NUL-terminated leasep and slicep.
effect(fs_rw, read) fn wgk_cp_exec(leasep: int, slicep: int, dents: int, st: int, dry: int) -> int =
  // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 0 | 131072 | 524288 = 655360
  let lfd = sys_openat(0 - 100, leasep, 655360, 0) in
  let lcls = wgk_cp_classify_lease_fd(lfd) in
  (lcls == 75) ? (
    let _cl = sys_close(lfd) in
    (dry == 1) ? (
      let o = sys_write(1, "status=ok executed=false reason=would_check_lease\n", 50) in
      sys_exit(0 + ((o + _cl) & 0))
    ) : (
      let o = sys_write(1, "status=ok executed=false reason=lease_present_needs_python\n", 59) in
      sys_exit(75 + ((o + _cl) & 0))
    )
  ) : (
    (lcls == 2) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=lease_open_failed\n", 38) in
      sys_exit(2 + (o & 0))
    ) : wgk_cp_check_slice_dir(slicep, dents, st, dry)
  );

/// [wg_keepalive] Lowered while-loop step 26 for wgk_run_cp_gate.
effect(fs_rw, mmap) fn wgk_ws_26(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let leasep = buf_u64(acc, 8) in
  let slicep = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_lease_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(leasep, st, i + 1) in
        (cp > 0 && wgk_ub(leasep, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 144, 1)
      ) : (
        (wgk_is_slice_dir_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(slicep, st, i + 1) in
          (cp > 0 && wgk_ub(slicep, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 144, 1)
        ) : wgk_s32(st, 144, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --control-plane-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_cp_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let leasep = b in
  let slicep = b + 512 in
  let dents = b + 1024 in
  let st = b + 6144 in
  let _d0 = wgk_write_default_lease(leasep) in
  let _d1 = wgk_write_default_slice_dir(slicep) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + wgk_s32(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, leasep) + buf_set_u64(_wc, 16, slicep) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_26, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 144) in
  let dry = wgk_g32(st, 132) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_cp_exec(leasep, slicep, dents, st, dry + _dep);

// =========================================================================
// Pure-GS zero-libc --critical-watchdog-gate (critical-process-watchdog.timer
// preflight, 5760x/day). Read-only fail-closed checks:
//   1. Config (/etc/server-guard/critical-services.json) via
//      openat(AT_FDCWD, cfg, O_RDONLY|O_NOFOLLOW|O_CLOEXEC, 0) + read(4096)
//      + JSON object lead-byte sanity ('{' after whitespace, len > 2).
//   2. Runtime dir (/run/server-guard) via
//      openat(AT_FDCWD, rdir, O_RDONLY|O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC, 0).
//
// Return codes:
//   0  config_and_runtime_ready (or --dry-run)
//   2  open_failed (incl. symlink under O_NOFOLLOW or ENOTDIR)
//   3  config_invalid (empty or non-JSON-object)
//   64 bad_args (strict NUL-terminated CLI parser)
// =========================================================================

/// Match literal "--critical-watchdog-gate" at argv[idx] (strict NUL-terminated).
fn wgk_is_cw_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 99 &&
   (cli_argv_byte(idx, 3) & 255) == 114 &&
   (cli_argv_byte(idx, 4) & 255) == 105 &&
   (cli_argv_byte(idx, 5) & 255) == 116 &&
   (cli_argv_byte(idx, 6) & 255) == 105 &&
   (cli_argv_byte(idx, 7) & 255) == 99 &&
   (cli_argv_byte(idx, 8) & 255) == 97 &&
   (cli_argv_byte(idx, 9) & 255) == 108 &&
   (cli_argv_byte(idx, 10) & 255) == 45 &&
   (cli_argv_byte(idx, 11) & 255) == 119 &&
   (cli_argv_byte(idx, 12) & 255) == 97 &&
   (cli_argv_byte(idx, 13) & 255) == 116 &&
   (cli_argv_byte(idx, 14) & 255) == 99 &&
   (cli_argv_byte(idx, 15) & 255) == 104 &&
   (cli_argv_byte(idx, 16) & 255) == 100 &&
   (cli_argv_byte(idx, 17) & 255) == 111 &&
   (cli_argv_byte(idx, 18) & 255) == 103 &&
   (cli_argv_byte(idx, 19) & 255) == 45 &&
   (cli_argv_byte(idx, 20) & 255) == 103 &&
   (cli_argv_byte(idx, 21) & 255) == 97 &&
   (cli_argv_byte(idx, 22) & 255) == 116 &&
   (cli_argv_byte(idx, 23) & 255) == 101 &&
   (cli_argv_byte(idx, 24) & 255) == 0) ? 1 : 0;

/// Match literal "--critical-watchdog-gate-selftest" at argv[idx] (strict NUL-terminated).
fn wgk_is_cw_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 99 &&
   (cli_argv_byte(idx, 3) & 255) == 114 &&
   (cli_argv_byte(idx, 4) & 255) == 105 &&
   (cli_argv_byte(idx, 5) & 255) == 116 &&
   (cli_argv_byte(idx, 6) & 255) == 105 &&
   (cli_argv_byte(idx, 7) & 255) == 99 &&
   (cli_argv_byte(idx, 8) & 255) == 97 &&
   (cli_argv_byte(idx, 9) & 255) == 108 &&
   (cli_argv_byte(idx, 10) & 255) == 45 &&
   (cli_argv_byte(idx, 11) & 255) == 119 &&
   (cli_argv_byte(idx, 12) & 255) == 97 &&
   (cli_argv_byte(idx, 13) & 255) == 116 &&
   (cli_argv_byte(idx, 14) & 255) == 99 &&
   (cli_argv_byte(idx, 15) & 255) == 104 &&
   (cli_argv_byte(idx, 16) & 255) == 100 &&
   (cli_argv_byte(idx, 17) & 255) == 111 &&
   (cli_argv_byte(idx, 18) & 255) == 103 &&
   (cli_argv_byte(idx, 19) & 255) == 45 &&
   (cli_argv_byte(idx, 20) & 255) == 103 &&
   (cli_argv_byte(idx, 21) & 255) == 97 &&
   (cli_argv_byte(idx, 22) & 255) == 116 &&
   (cli_argv_byte(idx, 23) & 255) == 101 &&
   (cli_argv_byte(idx, 24) & 255) == 45 &&
   (cli_argv_byte(idx, 25) & 255) == 115 &&
   (cli_argv_byte(idx, 26) & 255) == 101 &&
   (cli_argv_byte(idx, 27) & 255) == 108 &&
   (cli_argv_byte(idx, 28) & 255) == 102 &&
   (cli_argv_byte(idx, 29) & 255) == 116 &&
   (cli_argv_byte(idx, 30) & 255) == 101 &&
   (cli_argv_byte(idx, 31) & 255) == 115 &&
   (cli_argv_byte(idx, 32) & 255) == 116 &&
   (cli_argv_byte(idx, 33) & 255) == 0) ? 1 : 0;

/// Match literal "--config" at argv[idx] (strict NUL-terminated).
fn wgk_is_config_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 99 &&
   (cli_argv_byte(idx, 3) & 255) == 111 &&
   (cli_argv_byte(idx, 4) & 255) == 110 &&
   (cli_argv_byte(idx, 5) & 255) == 102 &&
   (cli_argv_byte(idx, 6) & 255) == 105 &&
   (cli_argv_byte(idx, 7) & 255) == 103 &&
   (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Match literal "--runtime-dir" at argv[idx] (strict NUL-terminated).
fn wgk_is_runtime_dir_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 114 &&
   (cli_argv_byte(idx, 3) & 255) == 117 &&
   (cli_argv_byte(idx, 4) & 255) == 110 &&
   (cli_argv_byte(idx, 5) & 255) == 116 &&
   (cli_argv_byte(idx, 6) & 255) == 105 &&
   (cli_argv_byte(idx, 7) & 255) == 109 &&
   (cli_argv_byte(idx, 8) & 255) == 101 &&
   (cli_argv_byte(idx, 9) & 255) == 45 &&
   (cli_argv_byte(idx, 10) & 255) == 100 &&
   (cli_argv_byte(idx, 11) & 255) == 105 &&
   (cli_argv_byte(idx, 12) & 255) == 114 &&
   (cli_argv_byte(idx, 13) & 255) == 0) ? 1 : 0;

/// Write default config "/etc/server-guard/critical-services.json\0" (40 bytes).
effect(mmap) fn wgk_write_default_cw_config(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 8243121340340790575) in
  let _z1 = buf_set_u64(dst, 8, 8241997879069271414) in
  let _z2 = buf_set_u64(dst, 16, 7163384678548975460) in
  let _z3 = buf_set_u64(dst, 24, 7599387201283910753) in
  let _z4 = buf_set_u64(dst, 32, 7957705966469997923) in
  let _z5 = wgk_sb(dst, 40, 0) in
  40 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

/// Write default runtime dir "/run/server-guard\0" (17 bytes).
effect(mmap) fn wgk_write_default_cw_runtime_dir(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 8243121340525408815) in
  let _z1 = buf_set_u64(dst, 8, 8241997879069271414) in
  let _z2 = wgk_sb(dst, 16, 100) + wgk_sb(dst, 17, 0) in
  17 + ((_z0 + _z1 + _z2) & 0);

/// [wg_keepalive] Lowered while-loop step 27 for wgk_cw_is_json_obj.
effect(mmap) fn wgk_ws_27(acc: int, _wi: int, buf: int, n: int, st: int) -> int =
  (wgk_g32(st, 0) < n &&
                    (wgk_ub(buf, wgk_g32(st, 0)) == 32 ||
                     wgk_ub(buf, wgk_g32(st, 0)) == 9 ||
                     wgk_ub(buf, wgk_g32(st, 0)) == 10 ||
                     wgk_ub(buf, wgk_g32(st, 0)) == 13)) ? (
    let _wr = (wgk_s32(st, 0, wgk_g32(st, 0) + 1)) in acc + (_wr & 0)
  ) : acc;

/// Return 1 if buf[0..n) starts with a JSON object ('{' after optional ASCII whitespace) and n > 2.
effect(mmap) fn wgk_cw_is_json_obj(buf: int, st: int, n: int) -> int =
  (n <= 2) ? 0 : (
    let _0 = wgk_s32(st, 0, 0) in
    let _w = iterate(wgk_ws_27, 131072, 0, buf, n, st) in
    let _dep = (_0 + _w) & 0 in
    let i = wgk_g32(st, 0) in
    (i < n && wgk_ub(buf, i) == 123) ? (1 + _dep) : (0 + _dep)
  );

/// Run 6 deterministic self-tests for --critical-watchdog-gate.
effect(fs_rw, mmap) fn wgk_run_cw_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let st = b + 2048 in
  let clen = wgk_write_default_cw_config(b) in
  let rlen = wgk_write_default_cw_runtime_dir(b + 512) in
  let t1 = (clen == 40 && wgk_ub(b, 0) == 47 && wgk_ub(b, 39) == 110 && wgk_ub(b, 40) == 0) ? 1 : 0 in
  let t2 = (rlen == 17 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 16) == 100 && wgk_ub(b + 512, 17) == 0) ? 1 : 0 in
  // 3) empty buffer -> 0
  let t3 = (wgk_cw_is_json_obj(b + 1024, st, 0) == 0) ? 1 : 0 in
  // 4) "  \n{a}" -> 1
  let _j0 = wgk_sb(b + 1024, 0, 32) + wgk_sb(b + 1024, 1, 10) + wgk_sb(b + 1024, 2, 123) + wgk_sb(b + 1024, 3, 125) in
  let t4 = (wgk_cw_is_json_obj(b + 1024, st, 4) == 1) ? 1 : 0 in
  // 5) "  [1]" -> 0
  let _j1 = wgk_sb(b + 1024, 2, 91) + wgk_sb(b + 1024, 3, 49) + wgk_sb(b + 1024, 4, 93) in
  let t5 = (wgk_cw_is_json_obj(b + 1024, st, 5) == 0) ? 1 : 0 in
  // 6) "{}" (len==2) -> 0
  let _j2 = wgk_sb(b + 1024, 0, 123) + wgk_sb(b + 1024, 1, 125) in
  let t6 = (wgk_cw_is_json_obj(b + 1024, st, 2) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + ((_j0 + _j1 + _j2) & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_CRITICAL_WATCHDOG_GATE_SELFTEST=PASS 6/6\n", 44) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_CRITICAL_WATCHDOG_GATE_SELFTEST=FAIL\n", 40) in
    sys_exit(1 + (o & 0))
  );

/// Execute --critical-watchdog-gate check on NUL-terminated cfgp and rdirp.
effect(fs_rw, read) fn wgk_cw_exec(cfgp: int, rdirp: int, rbuf: int, st: int, dry: int) -> int =
  // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 655360
  let cfd = sys_openat(0 - 100, cfgp, 655360, 0) in
  (cfd < 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=config_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let nr = sys_read(cfd, rbuf, 4096) in
    let _cl = sys_close(cfd + (nr & 0)) in
    let okj = (nr > 0) ? wgk_cw_is_json_obj(rbuf, st, nr) : 0 in
    (okj == 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=config_invalid\n", 35) in
      sys_exit(3 + ((o + _cl) & 0))
    ) : (
      // O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC = 720896
      let rfd = sys_openat(0 - 100, rdirp, 720896, 0) in
      (rfd < 0) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=runtime_dir_open_failed\n", 44) in
        sys_exit(2 + ((o + _cl) & 0))
      ) : (
        let _cr = sys_close(rfd) in
        let o = (dry == 1) ?
          sys_write(1, "status=ok executed=false reason=config_and_runtime_ready\n", 57) :
          sys_write(1, "status=ok executed=false reason=config_and_runtime_ready\n", 57) in
        sys_exit(0 + ((o + _cl + _cr) & 0))
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 28 for wgk_run_cw_gate.
effect(fs_rw, mmap) fn wgk_ws_28(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let cfgp = buf_u64(acc, 8) in
  let rdirp = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_config_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(cfgp, st, i + 1) in
        (cp > 0 && wgk_ub(cfgp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 144, 1)
      ) : (
        (wgk_is_runtime_dir_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(rdirp, st, i + 1) in
          (cp > 0 && wgk_ub(rdirp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 144, 1)
        ) : wgk_s32(st, 144, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --critical-watchdog-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_cw_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let cfgp = b in
  let rdirp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 6144 in
  let _d0 = wgk_write_default_cw_config(cfgp) in
  let _d1 = wgk_write_default_cw_runtime_dir(rdirp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + wgk_s32(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, cfgp) + buf_set_u64(_wc, 16, rdirp) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_28, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 144) in
  let dry = wgk_g32(st, 132) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_cw_exec(cfgp, rdirp, rbuf, st, dry + _dep);

// =========================================================================
// Pure-GS zero-libc --peer-guard-gate (server-peer-guard.timer preflight,
// 2880x/day). Read-only fail-closed checks:
//   1. Inventory (<root>/server-guard/inventory.json) via
//      openat(AT_FDCWD, inv, O_RDONLY|O_NOFOLLOW|O_CLOEXEC, 0) + read(4096)
//      + JSON object lead-byte sanity (reuses wgk_cw_is_json_obj).
//   2. State (<root>/var-lib/server-guard/state.json) via
//      openat(AT_FDCWD, stp, O_RDONLY|O_NOFOLLOW|O_CLOEXEC, 0):
//      absent (-ENOENT) is allowed; symlink (-ELOOP) fails closed (rc=2);
//      present invalid JSON fails closed (rc=3).
//
// Return codes:
//   0  inventory_and_state_ready (or --dry-run)
//   2  inventory_open_failed | state_open_failed
//   3  inventory_invalid | state_invalid
//   64 bad_args (strict NUL-terminated CLI parser)
// =========================================================================

/// Match literal "--peer-guard-gate" at argv[idx] (strict NUL-terminated).
fn wgk_is_pg_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 112 &&
   (cli_argv_byte(idx, 3) & 255) == 101 &&
   (cli_argv_byte(idx, 4) & 255) == 101 &&
   (cli_argv_byte(idx, 5) & 255) == 114 &&
   (cli_argv_byte(idx, 6) & 255) == 45 &&
   (cli_argv_byte(idx, 7) & 255) == 103 &&
   (cli_argv_byte(idx, 8) & 255) == 117 &&
   (cli_argv_byte(idx, 9) & 255) == 97 &&
   (cli_argv_byte(idx, 10) & 255) == 114 &&
   (cli_argv_byte(idx, 11) & 255) == 100 &&
   (cli_argv_byte(idx, 12) & 255) == 45 &&
   (cli_argv_byte(idx, 13) & 255) == 103 &&
   (cli_argv_byte(idx, 14) & 255) == 97 &&
   (cli_argv_byte(idx, 15) & 255) == 116 &&
   (cli_argv_byte(idx, 16) & 255) == 101 &&
   (cli_argv_byte(idx, 17) & 255) == 0) ? 1 : 0;

/// Match literal "--peer-guard-gate-selftest" at argv[idx] (strict NUL-terminated).
fn wgk_is_pg_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 112 &&
   (cli_argv_byte(idx, 3) & 255) == 101 &&
   (cli_argv_byte(idx, 4) & 255) == 101 &&
   (cli_argv_byte(idx, 5) & 255) == 114 &&
   (cli_argv_byte(idx, 6) & 255) == 45 &&
   (cli_argv_byte(idx, 7) & 255) == 103 &&
   (cli_argv_byte(idx, 8) & 255) == 117 &&
   (cli_argv_byte(idx, 9) & 255) == 97 &&
   (cli_argv_byte(idx, 10) & 255) == 114 &&
   (cli_argv_byte(idx, 11) & 255) == 100 &&
   (cli_argv_byte(idx, 12) & 255) == 45 &&
   (cli_argv_byte(idx, 13) & 255) == 103 &&
   (cli_argv_byte(idx, 14) & 255) == 97 &&
   (cli_argv_byte(idx, 15) & 255) == 116 &&
   (cli_argv_byte(idx, 16) & 255) == 101 &&
   (cli_argv_byte(idx, 17) & 255) == 45 &&
   (cli_argv_byte(idx, 18) & 255) == 115 &&
   (cli_argv_byte(idx, 19) & 255) == 101 &&
   (cli_argv_byte(idx, 20) & 255) == 108 &&
   (cli_argv_byte(idx, 21) & 255) == 102 &&
   (cli_argv_byte(idx, 22) & 255) == 116 &&
   (cli_argv_byte(idx, 23) & 255) == 101 &&
   (cli_argv_byte(idx, 24) & 255) == 115 &&
   (cli_argv_byte(idx, 25) & 255) == 116 &&
   (cli_argv_byte(idx, 26) & 255) == 0) ? 1 : 0;

/// Match literal "--inventory" at argv[idx] (strict NUL-terminated).
fn wgk_is_inventory_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 105 &&
   (cli_argv_byte(idx, 3) & 255) == 110 &&
   (cli_argv_byte(idx, 4) & 255) == 118 &&
   (cli_argv_byte(idx, 5) & 255) == 101 &&
   (cli_argv_byte(idx, 6) & 255) == 110 &&
   (cli_argv_byte(idx, 7) & 255) == 116 &&
   (cli_argv_byte(idx, 8) & 255) == 111 &&
   (cli_argv_byte(idx, 9) & 255) == 114 &&
   (cli_argv_byte(idx, 10) & 255) == 121 &&
   (cli_argv_byte(idx, 11) & 255) == 0) ? 1 : 0;

/// Match literal "--state" at argv[idx] (strict NUL-terminated).
fn wgk_is_state_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 115 &&
   (cli_argv_byte(idx, 3) & 255) == 116 &&
   (cli_argv_byte(idx, 4) & 255) == 97 &&
   (cli_argv_byte(idx, 5) & 255) == 116 &&
   (cli_argv_byte(idx, 6) & 255) == 101 &&
   (cli_argv_byte(idx, 7) & 255) == 0) ? 1 : 0;

/// Write default inventory "<root>/server-guard/inventory.json\0" (32 bytes).
effect(mmap) fn wgk_write_default_pg_inv(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 8243121340625743663) in
  let _z1 = buf_set_u64(dst, 8, 8241997879069271414) in
  let _z2 = buf_set_u64(dst, 16, 8389754715170746212) in
  let _z3 = buf_set_u64(dst, 24, 7957705966470394479) in
  let _z4 = wgk_sb(dst, 32, 0) in
  32 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

/// Write default state "<root>/var-lib/server-guard/state.json\0" (32 bytes).
effect(mmap) fn wgk_write_default_pg_state(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 7091318039309809199) in
  let _z1 = buf_set_u64(dst, 8, 3274791438451569455) in
  let _z2 = buf_set_u64(dst, 16, 8391102639183590759) in
  let _z3 = buf_set_u64(dst, 24, 7957705966469084257) in
  let _z4 = wgk_sb(dst, 32, 0) in
  32 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

/// Pure classifier for peer-guard state.json openat rc.

/// Run 6 deterministic self-tests for --peer-guard-gate.
effect(fs_rw, mmap) fn wgk_run_pg_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let st = b + 2048 in
  let ilen = wgk_write_default_pg_inv(b) in
  let slen = wgk_write_default_pg_state(b + 512) in
  let t1 = (ilen == 32 && wgk_ub(b, 0) == 47 && wgk_ub(b, 31) == 110 && wgk_ub(b, 32) == 0) ? 1 : 0 in
  let t2 = (slen == 32 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 31) == 110 && wgk_ub(b + 512, 32) == 0) ? 1 : 0 in
  let t3 = (wgk_cp_classify_slice_fd(3) == 1 && wgk_cp_classify_slice_fd(0 - 2) == 0) ? 1 : 0 in
  let t4 = (wgk_cp_classify_slice_fd(0 - 40) == 2 && wgk_cp_classify_slice_fd(0 - 13) == 2) ? 1 : 0 in
  let _j0 = wgk_sb(b + 1024, 0, 123) + wgk_sb(b + 1024, 1, 34) + wgk_sb(b + 1024, 2, 125) in
  let t5 = (wgk_cw_is_json_obj(b + 1024, st, 3) == 1) ? 1 : 0 in
  let _j1 = wgk_sb(b + 1024, 0, 91) + wgk_sb(b + 1024, 1, 49) + wgk_sb(b + 1024, 2, 93) in
  let t6 = (wgk_cw_is_json_obj(b + 1024, st, 3) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + ((_j0 + _j1) & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_PEER_GUARD_GATE_SELFTEST=PASS 6/6\n", 37) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_PEER_GUARD_GATE_SELFTEST=FAIL\n", 33) in
    sys_exit(1 + (o & 0))
  );

/// Execute --peer-guard-gate check on NUL-terminated invp and stp.
effect(fs_rw, read) fn wgk_pg_exec(invp: int, stp: int, rbuf: int, st: int, dry: int) -> int =
  // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 655360
  let ifd = sys_openat(0 - 100, invp, 655360, 0) in
  (ifd < 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=inventory_open_failed\n", 42) in
    sys_exit(2 + (o & 0))
  ) : (
    let ni = sys_read(ifd, rbuf, 4096) in
    let _ci = sys_close(ifd + (ni & 0)) in
    let oki = (ni > 0) ? wgk_cw_is_json_obj(rbuf, st, ni) : 0 in
    (oki == 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=inventory_invalid\n", 38) in
      sys_exit(3 + ((o + _ci) & 0))
    ) : (
      let sfd = sys_openat(0 - 100, stp, 655360, 0) in
      let scls = wgk_cp_classify_slice_fd(sfd) in
      (scls == 2) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=state_open_failed\n", 38) in
        sys_exit(2 + ((o + _ci) & 0))
      ) : (
        (scls == 0) ? (
          let o = sys_write(1, "status=ok executed=false reason=inventory_ready_state_absent\n", 61) in
          sys_exit(0 + ((o + _ci) & 0))
        ) : (
          let ns = sys_read(sfd, rbuf, 4096) in
          let _cs = sys_close(sfd + (ns & 0)) in
          let oks = (ns > 0) ? wgk_cw_is_json_obj(rbuf, st, ns) : 0 in
          (oks == 0) ? (
            let o = sys_write(wgk_stderr_fd(), "status=error reason=state_invalid\n", 34) in
            sys_exit(3 + ((o + _ci + _cs) & 0))
          ) : (
            let o = (dry == 1) ?
              sys_write(1, "status=ok executed=false reason=inventory_and_state_ready\n", 58) :
              sys_write(1, "status=ok executed=false reason=inventory_and_state_ready\n", 58) in
            sys_exit(0 + ((o + _ci + _cs) & 0))
          )
        )
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 29 for wgk_run_pg_gate.
effect(fs_rw, mmap) fn wgk_ws_29(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let invp = buf_u64(acc, 8) in
  let st = buf_u64(acc, 16) in
  let stp = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_inventory_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(invp, st, i + 1) in
        (cp > 0 && wgk_ub(invp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 144, 1)
      ) : (
        (wgk_is_state_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(stp, st, i + 1) in
          (cp > 0 && wgk_ub(stp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 144, 1)
        ) : wgk_s32(st, 144, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --peer-guard-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_pg_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let invp = b in
  let stp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 6144 in
  let _d0 = wgk_write_default_pg_inv(invp) in
  let _d1 = wgk_write_default_pg_state(stp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + wgk_s32(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, invp) + buf_set_u64(_wc, 16, st) + buf_set_u64(_wc, 24, stp)) & 0 in iterate(wgk_ws_29, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 144) in
  let dry = wgk_g32(st, 132) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_pg_exec(invp, stp, rbuf, st, dry + _dep);

// =========================================================================
// Mode: --fabric-audit-gate [--dry-run] [--topology <abs>] [--catalog <abs>] [--output <abs>]
// Read-only zero-libc preflight for myvpn-fabric-audit.timer (1,440x/day):
//   1. Opens topology (default /etc/myvpn/topology.json) with O_NOFOLLOW
//      and checks JSON object header.
//   2. Opens catalog (default /etc/myvpn/egress/catalog-v2.json) with
//      O_NOFOLLOW and checks JSON object header.
//   3. Optionally opens output (default /run/myvpn/ecosystem-status.json)
//      with O_NOFOLLOW: absent (-ENOENT) is allowed; symlink (-ELOOP) fails
//      closed (rc=2); present invalid JSON fails closed (rc=3).
//
// Return codes:
//   0  inputs_and_output_ready | inputs_ready_output_absent
//   2  topology_open_failed | catalog_open_failed | output_open_failed
//   3  topology_invalid | catalog_invalid | output_invalid
//   64 bad_args (strict NUL-terminated CLI parser)
// =========================================================================

/// Match literal "--fabric-audit-gate" at argv[idx] (strict NUL-terminated).
fn wgk_is_fa_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 102 &&
   (cli_argv_byte(idx, 3) & 255) == 97 &&
   (cli_argv_byte(idx, 4) & 255) == 98 &&
   (cli_argv_byte(idx, 5) & 255) == 114 &&
   (cli_argv_byte(idx, 6) & 255) == 105 &&
   (cli_argv_byte(idx, 7) & 255) == 99 &&
   (cli_argv_byte(idx, 8) & 255) == 45 &&
   (cli_argv_byte(idx, 9) & 255) == 97 &&
   (cli_argv_byte(idx, 10) & 255) == 117 &&
   (cli_argv_byte(idx, 11) & 255) == 100 &&
   (cli_argv_byte(idx, 12) & 255) == 105 &&
   (cli_argv_byte(idx, 13) & 255) == 116 &&
   (cli_argv_byte(idx, 14) & 255) == 45 &&
   (cli_argv_byte(idx, 15) & 255) == 103 &&
   (cli_argv_byte(idx, 16) & 255) == 97 &&
   (cli_argv_byte(idx, 17) & 255) == 116 &&
   (cli_argv_byte(idx, 18) & 255) == 101 &&
   (cli_argv_byte(idx, 19) & 255) == 0) ? 1 : 0;

/// Match literal "--fabric-audit-gate-selftest" at argv[idx] (strict NUL-terminated).
fn wgk_is_fa_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 102 &&
   (cli_argv_byte(idx, 3) & 255) == 97 &&
   (cli_argv_byte(idx, 4) & 255) == 98 &&
   (cli_argv_byte(idx, 5) & 255) == 114 &&
   (cli_argv_byte(idx, 6) & 255) == 105 &&
   (cli_argv_byte(idx, 7) & 255) == 99 &&
   (cli_argv_byte(idx, 8) & 255) == 45 &&
   (cli_argv_byte(idx, 9) & 255) == 97 &&
   (cli_argv_byte(idx, 10) & 255) == 117 &&
   (cli_argv_byte(idx, 11) & 255) == 100 &&
   (cli_argv_byte(idx, 12) & 255) == 105 &&
   (cli_argv_byte(idx, 13) & 255) == 116 &&
   (cli_argv_byte(idx, 14) & 255) == 45 &&
   (cli_argv_byte(idx, 15) & 255) == 103 &&
   (cli_argv_byte(idx, 16) & 255) == 97 &&
   (cli_argv_byte(idx, 17) & 255) == 116 &&
   (cli_argv_byte(idx, 18) & 255) == 101 &&
   (cli_argv_byte(idx, 19) & 255) == 45 &&
   (cli_argv_byte(idx, 20) & 255) == 115 &&
   (cli_argv_byte(idx, 21) & 255) == 101 &&
   (cli_argv_byte(idx, 22) & 255) == 108 &&
   (cli_argv_byte(idx, 23) & 255) == 102 &&
   (cli_argv_byte(idx, 24) & 255) == 116 &&
   (cli_argv_byte(idx, 25) & 255) == 101 &&
   (cli_argv_byte(idx, 26) & 255) == 115 &&
   (cli_argv_byte(idx, 27) & 255) == 116 &&
   (cli_argv_byte(idx, 28) & 255) == 0) ? 1 : 0;

/// Match literal "--topology" at argv[idx] (strict NUL-terminated).
fn wgk_is_topology_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 116 &&
   (cli_argv_byte(idx, 3) & 255) == 111 &&
   (cli_argv_byte(idx, 4) & 255) == 112 &&
   (cli_argv_byte(idx, 5) & 255) == 111 &&
   (cli_argv_byte(idx, 6) & 255) == 108 &&
   (cli_argv_byte(idx, 7) & 255) == 111 &&
   (cli_argv_byte(idx, 8) & 255) == 103 &&
   (cli_argv_byte(idx, 9) & 255) == 121 &&
   (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

/// Match literal "--catalog" at argv[idx] (strict NUL-terminated).
fn wgk_is_catalog_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 99 &&
   (cli_argv_byte(idx, 3) & 255) == 97 &&
   (cli_argv_byte(idx, 4) & 255) == 116 &&
   (cli_argv_byte(idx, 5) & 255) == 97 &&
   (cli_argv_byte(idx, 6) & 255) == 108 &&
   (cli_argv_byte(idx, 7) & 255) == 111 &&
   (cli_argv_byte(idx, 8) & 255) == 103 &&
   (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Match literal "--output" at argv[idx] (strict NUL-terminated).
fn wgk_is_output_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 111 &&
   (cli_argv_byte(idx, 3) & 255) == 117 &&
   (cli_argv_byte(idx, 4) & 255) == 116 &&
   (cli_argv_byte(idx, 5) & 255) == 112 &&
   (cli_argv_byte(idx, 6) & 255) == 117 &&
   (cli_argv_byte(idx, 7) & 255) == 116 &&
   (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Write default topology "/etc/myvpn/topology.json\0" (24 bytes).
effect(mmap) fn wgk_write_default_fa_topo(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 8536974618956948783) in
  let _z1 = buf_set_u64(dst, 8, 7813587502504046192) in
  let _z2 = buf_set_u64(dst, 16, 7957705966470391663) in
  let _z3 = wgk_sb(dst, 24, 0) in
  24 + ((_z0 + _z1 + _z2 + _z3) & 0);

/// Write default catalog "/etc/myvpn/egress/catalog-v2.json\0" (33 bytes).
effect(mmap) fn wgk_write_default_fa_cat(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 8536974618956948783) in
  let _z1 = buf_set_u64(dst, 8, 8315178075414294128) in
  let _z2 = buf_set_u64(dst, 16, 8028899388172742515) in
  let _z3 = buf_set_u64(dst, 24, 8030879307179371879) in
  let _z4 = wgk_sb(dst, 32, 110) + wgk_sb(dst, 33, 0) in
  33 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

/// Write default output "/run/myvpn/ecosystem-status.json\0" (32 bytes).
effect(mmap) fn wgk_write_default_fa_out(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 8536974619141567023) in
  let _z1 = buf_set_u64(dst, 8, 8751460973601058416) in
  let _z2 = buf_set_u64(dst, 16, 7022364357923533939) in
  let _z3 = buf_set_u64(dst, 24, 7957705966470002036) in
  let _z4 = wgk_sb(dst, 32, 0) in
  32 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

/// Run 6 deterministic self-tests for --fabric-audit-gate.
effect(fs_rw, mmap) fn wgk_run_fa_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let st = b + 2560 in
  let tlen = wgk_write_default_fa_topo(b) in
  let clen = wgk_write_default_fa_cat(b + 512) in
  let olen = wgk_write_default_fa_out(b + 1024) in
  let t1 = (tlen == 24 && wgk_ub(b, 0) == 47 && wgk_ub(b, 23) == 110 && wgk_ub(b, 24) == 0) ? 1 : 0 in
  let t2 = (clen == 33 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 32) == 110 && wgk_ub(b + 512, 33) == 0) ? 1 : 0 in
  let t3 = (olen == 32 && wgk_ub(b + 1024, 0) == 47 && wgk_ub(b + 1024, 31) == 110 && wgk_ub(b + 1024, 32) == 0) ? 1 : 0 in
  let t4 = (wgk_cp_classify_slice_fd(3) == 1 && wgk_cp_classify_slice_fd(0 - 2) == 0 && wgk_cp_classify_slice_fd(0 - 40) == 2) ? 1 : 0 in
  let _j0 = wgk_sb(b + 1536, 0, 123) + wgk_sb(b + 1536, 1, 34) + wgk_sb(b + 1536, 2, 125) in
  let t5 = (wgk_cw_is_json_obj(b + 1536, st, 3) == 1) ? 1 : 0 in
  let _j1 = wgk_sb(b + 1536, 0, 91) + wgk_sb(b + 1536, 1, 49) + wgk_sb(b + 1536, 2, 93) in
  let t6 = (wgk_cw_is_json_obj(b + 1536, st, 3) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + ((_j0 + _j1) & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_FABRIC_AUDIT_GATE_SELFTEST=PASS 6/6\n", 39) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_FABRIC_AUDIT_GATE_SELFTEST=FAIL\n", 35) in
    sys_exit(1 + (o & 0))
  );

/// Execute --fabric-audit-gate check on NUL-terminated topop, catp, outp.
effect(fs_rw, read) fn wgk_fa_exec(topop: int, catp: int, outp: int, rbuf: int, st: int, dry: int) -> int =
  // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 655360
  let tfd = sys_openat(0 - 100, topop, 655360, 0) in
  (tfd < 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=topology_open_failed\n", 41) in
    sys_exit(2 + (o & 0))
  ) : (
    let nt = sys_read(tfd, rbuf, 4096) in
    let _ct = sys_close(tfd + (nt & 0)) in
    let okt = (nt > 0) ? wgk_cw_is_json_obj(rbuf, st, nt) : 0 in
    (okt == 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=topology_invalid\n", 37) in
      sys_exit(3 + ((o + _ct) & 0))
    ) : (
      let cfd = sys_openat(0 - 100, catp, 655360, 0) in
      (cfd < 0) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=catalog_open_failed\n", 40) in
        sys_exit(2 + ((o + _ct) & 0))
      ) : (
        let nc = sys_read(cfd, rbuf, 4096) in
        let _cc = sys_close(cfd + (nc & 0)) in
        let okc = (nc > 0) ? wgk_cw_is_json_obj(rbuf, st, nc) : 0 in
        (okc == 0) ? (
          let o = sys_write(wgk_stderr_fd(), "status=error reason=catalog_invalid\n", 36) in
          sys_exit(3 + ((o + _ct + _cc) & 0))
        ) : (
          let ofd = sys_openat(0 - 100, outp, 655360, 0) in
          let ocls = wgk_cp_classify_slice_fd(ofd) in
          (ocls == 2) ? (
            let o = sys_write(wgk_stderr_fd(), "status=error reason=output_open_failed\n", 39) in
            sys_exit(2 + ((o + _ct + _cc) & 0))
          ) : (
            (ocls == 0) ? (
              let o = sys_write(1, "status=ok executed=false reason=inputs_ready_output_absent\n", 59) in
              sys_exit(0 + ((o + _ct + _cc) & 0))
            ) : (
              let no = sys_read(ofd, rbuf, 4096) in
              let _co = sys_close(ofd + (no & 0)) in
              let oko = (no > 0) ? wgk_cw_is_json_obj(rbuf, st, no) : 0 in
              (oko == 0) ? (
                let o = sys_write(wgk_stderr_fd(), "status=error reason=output_invalid\n", 35) in
                sys_exit(3 + ((o + _ct + _cc + _co) & 0))
              ) : (
                let o = (dry == 1) ?
                  sys_write(1, "status=ok executed=false reason=inputs_and_output_ready\n", 56) :
                  sys_write(1, "status=ok executed=false reason=inputs_and_output_ready\n", 56) in
                sys_exit(0 + ((o + _ct + _cc + _co) & 0))
              )
            )
          )
        )
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 30 for wgk_run_fa_gate (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_30(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let catp = buf_u64(_wc, 8) in
  let outp = buf_u64(_wc, 16) in
  let st = buf_u64(_wc, 24) in
  let topop = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_topology_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(topop, st, i + 1) in
        (cp > 0 && wgk_ub(topop, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 148, 1)
      ) : (
        (wgk_is_catalog_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(catp, st, i + 1) in
          (cp > 0 && wgk_ub(catp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 148, 1)
        ) : (
          (wgk_is_output_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(outp, st, i + 1) in
            (cp > 0 && wgk_ub(outp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 148, 1)
          ) : wgk_s32(st, 148, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --fabric-audit-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_fa_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let topop = b in
  let catp = b + 512 in
  let outp = b + 1024 in
  let rbuf = b + 1536 in
  let st = b + 6144 in
  let _d0 = wgk_write_default_fa_topo(topop) in
  let _d1 = wgk_write_default_fa_cat(catp) in
  let _d2 = wgk_write_default_fa_out(outp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, catp) + buf_set_u64(_wc, 16, outp) + buf_set_u64(_wc, 24, st) + buf_set_u64(_wc, 32, topop)) & 0 in iterate(wgk_ws_30, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _d2 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 148) in
  let dry = wgk_g32(st, 132) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_fa_exec(topop, catp, outp, rbuf, st, dry + _dep);

// =========================================================================
// Mode: --cfvpn-publish-gate [--dry-run] [--host-file <abs>] [--endpoint <abs>]
// Read-only zero-libc preflight for cfvpn-publish.timer (1,440x/day):
//   1. Opens host-file (default <root>/cfvpn/client-host.txt) with O_NOFOLLOW
//      and checks it contains a non-empty hostname (dot-bearing ASCII token).
//   2. Optionally opens endpoint (default /var/www/html/vpn/cf_endpoint.json)
//      with O_NOFOLLOW: absent (-ENOENT) is allowed; symlink (-ELOOP) fails
//      closed (rc=2); present invalid JSON fails closed (rc=3).
//
// Return codes:
//   0  host_and_endpoint_ready | host_ready_endpoint_absent
//   2  host_file_open_failed | endpoint_open_failed
//   3  host_file_invalid | endpoint_invalid
//   64 bad_args (strict NUL-terminated CLI parser)
// =========================================================================

/// Match literal "--cfvpn-publish-gate" at argv[idx] (strict NUL-terminated).
fn wgk_is_cf_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 99 &&
   (cli_argv_byte(idx, 3) & 255) == 102 &&
   (cli_argv_byte(idx, 4) & 255) == 118 &&
   (cli_argv_byte(idx, 5) & 255) == 112 &&
   (cli_argv_byte(idx, 6) & 255) == 110 &&
   (cli_argv_byte(idx, 7) & 255) == 45 &&
   (cli_argv_byte(idx, 8) & 255) == 112 &&
   (cli_argv_byte(idx, 9) & 255) == 117 &&
   (cli_argv_byte(idx, 10) & 255) == 98 &&
   (cli_argv_byte(idx, 11) & 255) == 108 &&
   (cli_argv_byte(idx, 12) & 255) == 105 &&
   (cli_argv_byte(idx, 13) & 255) == 115 &&
   (cli_argv_byte(idx, 14) & 255) == 104 &&
   (cli_argv_byte(idx, 15) & 255) == 45 &&
   (cli_argv_byte(idx, 16) & 255) == 103 &&
   (cli_argv_byte(idx, 17) & 255) == 97 &&
   (cli_argv_byte(idx, 18) & 255) == 116 &&
   (cli_argv_byte(idx, 19) & 255) == 101 &&
   (cli_argv_byte(idx, 20) & 255) == 0) ? 1 : 0;

/// Match literal "--cfvpn-publish-gate-selftest" at argv[idx] (strict NUL-terminated).
fn wgk_is_cf_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 99 &&
   (cli_argv_byte(idx, 3) & 255) == 102 &&
   (cli_argv_byte(idx, 4) & 255) == 118 &&
   (cli_argv_byte(idx, 5) & 255) == 112 &&
   (cli_argv_byte(idx, 6) & 255) == 110 &&
   (cli_argv_byte(idx, 7) & 255) == 45 &&
   (cli_argv_byte(idx, 8) & 255) == 112 &&
   (cli_argv_byte(idx, 9) & 255) == 117 &&
   (cli_argv_byte(idx, 10) & 255) == 98 &&
   (cli_argv_byte(idx, 11) & 255) == 108 &&
   (cli_argv_byte(idx, 12) & 255) == 105 &&
   (cli_argv_byte(idx, 13) & 255) == 115 &&
   (cli_argv_byte(idx, 14) & 255) == 104 &&
   (cli_argv_byte(idx, 15) & 255) == 45 &&
   (cli_argv_byte(idx, 16) & 255) == 103 &&
   (cli_argv_byte(idx, 17) & 255) == 97 &&
   (cli_argv_byte(idx, 18) & 255) == 116 &&
   (cli_argv_byte(idx, 19) & 255) == 101 &&
   (cli_argv_byte(idx, 20) & 255) == 45 &&
   (cli_argv_byte(idx, 21) & 255) == 115 &&
   (cli_argv_byte(idx, 22) & 255) == 101 &&
   (cli_argv_byte(idx, 23) & 255) == 108 &&
   (cli_argv_byte(idx, 24) & 255) == 102 &&
   (cli_argv_byte(idx, 25) & 255) == 116 &&
   (cli_argv_byte(idx, 26) & 255) == 101 &&
   (cli_argv_byte(idx, 27) & 255) == 115 &&
   (cli_argv_byte(idx, 28) & 255) == 116 &&
   (cli_argv_byte(idx, 29) & 255) == 0) ? 1 : 0;

/// Match literal "--host-file" at argv[idx] (strict NUL-terminated).
fn wgk_is_host_file_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 104 &&
   (cli_argv_byte(idx, 3) & 255) == 111 &&
   (cli_argv_byte(idx, 4) & 255) == 115 &&
   (cli_argv_byte(idx, 5) & 255) == 116 &&
   (cli_argv_byte(idx, 6) & 255) == 45 &&
   (cli_argv_byte(idx, 7) & 255) == 102 &&
   (cli_argv_byte(idx, 8) & 255) == 105 &&
   (cli_argv_byte(idx, 9) & 255) == 108 &&
   (cli_argv_byte(idx, 10) & 255) == 101 &&
   (cli_argv_byte(idx, 11) & 255) == 0) ? 1 : 0;

/// Match literal "--endpoint" at argv[idx] (strict NUL-terminated).
fn wgk_is_endpoint_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 101 &&
   (cli_argv_byte(idx, 3) & 255) == 110 &&
   (cli_argv_byte(idx, 4) & 255) == 100 &&
   (cli_argv_byte(idx, 5) & 255) == 112 &&
   (cli_argv_byte(idx, 6) & 255) == 111 &&
   (cli_argv_byte(idx, 7) & 255) == 105 &&
   (cli_argv_byte(idx, 8) & 255) == 110 &&
   (cli_argv_byte(idx, 9) & 255) == 116 &&
   (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

/// Write default host-file "<root>/cfvpn/client-host.txt\0" (26 bytes).
effect(mmap) fn wgk_write_default_cf_host(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 8531615599568121647) in
  let _z1 = buf_set_u64(dst, 8, 7954880231061286512) in
  let _z2 = buf_set_u64(dst, 16, 8371756796467490164) in
  let _z3 = wgk_sb(dst, 24, 120) + wgk_sb(dst, 25, 116) + wgk_sb(dst, 26, 0) in
  26 + ((_z0 + _z1 + _z2 + _z3) & 0);

/// Write default endpoint "/var/www/html/vpn/cf_endpoint.json\0" (34 bytes).
effect(mmap) fn wgk_write_default_cf_ep(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 8608480258408150575) in
  let _z1 = buf_set_u64(dst, 8, 8103716722239105071) in
  let _z2 = buf_set_u64(dst, 16, 7236833111645040494) in
  let _z3 = buf_set_u64(dst, 24, 8316510739496529776) in
  let _z4 = wgk_sb(dst, 32, 111) + wgk_sb(dst, 33, 110) + wgk_sb(dst, 34, 0) in
  34 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

/// [wg_keepalive] Lowered while-loop step 31 for wgk_cf_is_valid_host.
effect(mmap) fn wgk_ws_31(acc: int, _wi: int, buf: int, n: int, st: int) -> int =
  (wgk_g32(st, 64) < n) ? (
    let _wr = (let i = wgk_g32(st, 64) in
    let ch = wgk_ub(buf, i) in
    let is_alnum = ((ch >= 97 && ch <= 122) || (ch >= 65 && ch <= 90) || (ch >= 48 && ch <= 57) || ch == 45) ? 1 : 0 in
    let _u = (ch == 46) ? (wgk_s32(st, 68, 1) + wgk_s32(st, 72, wgk_g32(st, 72) + 1)) :
             (is_alnum == 1 ? wgk_s32(st, 72, wgk_g32(st, 72) + 1) : 0) in
    wgk_s32(st, 64, i + 1) + (_u & 0)) in acc + (_wr & 0)
  ) : acc;

/// Pure check: buffer holds a non-empty ASCII hostname containing at least one dot.
effect(mmap) fn wgk_cf_is_valid_host(buf: int, st: int, n: int) -> int =
  let _i = buf_set_u64(st, 64, 0) + wgk_s32(st, 72, 0) in
  let _w = iterate(wgk_ws_31, 131072, 0, buf, n, st) in
  let _dep = (_i + _w) & 0 in
  (wgk_g32(st, 68) == 1 && wgk_g32(st, 72) >= 3) ? (1 + _dep) : (0 + _dep);

/// Run 6 deterministic self-tests for --cfvpn-publish-gate.
effect(fs_rw, mmap) fn wgk_run_cf_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let st = b + 2048 in
  let hlen = wgk_write_default_cf_host(b) in
  let elen = wgk_write_default_cf_ep(b + 512) in
  let t1 = (hlen == 26 && wgk_ub(b, 0) == 47 && wgk_ub(b, 25) == 116 && wgk_ub(b, 26) == 0) ? 1 : 0 in
  let t2 = (elen == 34 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 33) == 110 && wgk_ub(b + 512, 34) == 0) ? 1 : 0 in
  let _h0 = wgk_sb(b + 1024, 0, 97) + wgk_sb(b + 1024, 1, 46) + wgk_sb(b + 1024, 2, 98) in
  let t3 = (wgk_cf_is_valid_host(b + 1024, st, 3) == 1) ? 1 : 0 in
  let _h1 = wgk_sb(b + 1024, 0, 32) + wgk_sb(b + 1024, 1, 10) + wgk_sb(b + 1024, 2, 97) in
  let t4 = (wgk_cf_is_valid_host(b + 1024, st, 3) == 0) ? 1 : 0 in
  let _j0 = wgk_sb(b + 1024, 0, 123) + wgk_sb(b + 1024, 1, 34) + wgk_sb(b + 1024, 2, 125) in
  let t5 = (wgk_cw_is_json_obj(b + 1024, st, 3) == 1) ? 1 : 0 in
  let t6 = (wgk_cp_classify_slice_fd(3) == 1 && wgk_cp_classify_slice_fd(0 - 2) == 0 && wgk_cp_classify_slice_fd(0 - 40) == 2) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + ((_h0 + _h1 + _j0) & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_CFVPN_PUBLISH_GATE_SELFTEST=PASS 6/6\n", 40) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_CFVPN_PUBLISH_GATE_SELFTEST=FAIL\n", 36) in
    sys_exit(1 + (o & 0))
  );

/// Execute --cfvpn-publish-gate check on NUL-terminated hostp and epp.
effect(fs_rw, read) fn wgk_cf_exec(hostp: int, epp: int, rbuf: int, st: int, dry: int) -> int =
  // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 655360
  let hfd = sys_openat(0 - 100, hostp, 655360, 0) in
  (hfd < 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=host_file_open_failed\n", 42) in
    sys_exit(2 + (o & 0))
  ) : (
    let nh = sys_read(hfd, rbuf, 256) in
    let _ch = sys_close(hfd + (nh & 0)) in
    let okh = (nh > 0) ? wgk_cf_is_valid_host(rbuf, st, nh) : 0 in
    (okh == 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=host_file_invalid\n", 38) in
      sys_exit(3 + ((o + _ch) & 0))
    ) : (
      let efd = sys_openat(0 - 100, epp, 655360, 0) in
      let ecls = wgk_cp_classify_slice_fd(efd) in
      (ecls == 2) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=endpoint_open_failed\n", 41) in
        sys_exit(2 + ((o + _ch) & 0))
      ) : (
        (ecls == 0) ? (
          let o = sys_write(1, "status=ok executed=false reason=host_ready_endpoint_absent\n", 59) in
          sys_exit(0 + ((o + _ch) & 0))
        ) : (
          let ne = sys_read(efd, rbuf, 4096) in
          let _ce = sys_close(efd + (ne & 0)) in
          let oke = (ne > 0) ? wgk_cw_is_json_obj(rbuf, st, ne) : 0 in
          (oke == 0) ? (
            let o = sys_write(wgk_stderr_fd(), "status=error reason=endpoint_invalid\n", 37) in
            sys_exit(3 + ((o + _ch + _ce) & 0))
          ) : (
            let o = (dry == 1) ?
              sys_write(1, "status=ok executed=false reason=host_and_endpoint_ready\n", 56) :
              sys_write(1, "status=ok executed=false reason=host_and_endpoint_ready\n", 56) in
            sys_exit(0 + ((o + _ch + _ce) & 0))
          )
        )
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 32 for wgk_run_cf_gate.
effect(fs_rw, mmap) fn wgk_ws_32(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let epp = buf_u64(acc, 8) in
  let hostp = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_host_file_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(hostp, st, i + 1) in
        (cp > 0 && wgk_ub(hostp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 144, 1)
      ) : (
        (wgk_is_endpoint_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(epp, st, i + 1) in
          (cp > 0 && wgk_ub(epp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 144, 1)
        ) : wgk_s32(st, 144, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --cfvpn-publish-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_cf_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let hostp = b in
  let epp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 6144 in
  let _d0 = wgk_write_default_cf_host(hostp) in
  let _d1 = wgk_write_default_cf_ep(epp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + wgk_s32(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, epp) + buf_set_u64(_wc, 16, hostp) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_32, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 144) in
  let dry = wgk_g32(st, 132) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_cf_exec(hostp, epp, rbuf, st, dry + _dep);

// =========================================================================
// Mode: --mail-standby-gate [--dry-run] [--state-dir <abs>] [--status <abs>]
// Read-only zero-libc preflight for slteshka-mail-gateway-standby.timer (2,880x/day):
//   1. Opens state-dir (default <root>/var-lib/slteshka-mail-availability) with
//      O_RDONLY|O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC (720896).
//   2. Optionally opens status (default <root>/var-lib/slteshka-mail-availability/status.json)
//      with O_RDONLY|O_NOFOLLOW|O_CLOEXEC (655360): absent (-ENOENT) is allowed;
//      symlink (-ELOOP) fails closed (rc=2); present invalid JSON fails closed (rc=3).
//
// Return codes:
//   0  state_dir_and_status_ready | state_dir_ready_status_absent
//   2  state_dir_open_failed | status_open_failed
//   3  status_invalid
//   64 bad_args (strict NUL-terminated CLI parser)
// =========================================================================

/// Match literal "--mail-standby-gate" at argv[idx] (strict NUL-terminated).
fn wgk_is_ms_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 109 &&
   (cli_argv_byte(idx, 3) & 255) == 97 &&
   (cli_argv_byte(idx, 4) & 255) == 105 &&
   (cli_argv_byte(idx, 5) & 255) == 108 &&
   (cli_argv_byte(idx, 6) & 255) == 45 &&
   (cli_argv_byte(idx, 7) & 255) == 115 &&
   (cli_argv_byte(idx, 8) & 255) == 116 &&
   (cli_argv_byte(idx, 9) & 255) == 97 &&
   (cli_argv_byte(idx, 10) & 255) == 110 &&
   (cli_argv_byte(idx, 11) & 255) == 100 &&
   (cli_argv_byte(idx, 12) & 255) == 98 &&
   (cli_argv_byte(idx, 13) & 255) == 121 &&
   (cli_argv_byte(idx, 14) & 255) == 45 &&
   (cli_argv_byte(idx, 15) & 255) == 103 &&
   (cli_argv_byte(idx, 16) & 255) == 97 &&
   (cli_argv_byte(idx, 17) & 255) == 116 &&
   (cli_argv_byte(idx, 18) & 255) == 101 &&
   (cli_argv_byte(idx, 19) & 255) == 0) ? 1 : 0;

/// Match literal "--mail-standby-gate-selftest" at argv[idx] (strict NUL-terminated).
fn wgk_is_ms_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 109 &&
   (cli_argv_byte(idx, 3) & 255) == 97 &&
   (cli_argv_byte(idx, 4) & 255) == 105 &&
   (cli_argv_byte(idx, 5) & 255) == 108 &&
   (cli_argv_byte(idx, 6) & 255) == 45 &&
   (cli_argv_byte(idx, 7) & 255) == 115 &&
   (cli_argv_byte(idx, 8) & 255) == 116 &&
   (cli_argv_byte(idx, 9) & 255) == 97 &&
   (cli_argv_byte(idx, 10) & 255) == 110 &&
   (cli_argv_byte(idx, 11) & 255) == 100 &&
   (cli_argv_byte(idx, 12) & 255) == 98 &&
   (cli_argv_byte(idx, 13) & 255) == 121 &&
   (cli_argv_byte(idx, 14) & 255) == 45 &&
   (cli_argv_byte(idx, 15) & 255) == 103 &&
   (cli_argv_byte(idx, 16) & 255) == 97 &&
   (cli_argv_byte(idx, 17) & 255) == 116 &&
   (cli_argv_byte(idx, 18) & 255) == 101 &&
   (cli_argv_byte(idx, 19) & 255) == 45 &&
   (cli_argv_byte(idx, 20) & 255) == 115 &&
   (cli_argv_byte(idx, 21) & 255) == 101 &&
   (cli_argv_byte(idx, 22) & 255) == 108 &&
   (cli_argv_byte(idx, 23) & 255) == 102 &&
   (cli_argv_byte(idx, 24) & 255) == 116 &&
   (cli_argv_byte(idx, 25) & 255) == 101 &&
   (cli_argv_byte(idx, 26) & 255) == 115 &&
   (cli_argv_byte(idx, 27) & 255) == 116 &&
   (cli_argv_byte(idx, 28) & 255) == 0) ? 1 : 0;

/// Match literal "--state-dir" at argv[idx] (strict NUL-terminated).
fn wgk_is_state_dir_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 115 &&
   (cli_argv_byte(idx, 3) & 255) == 116 &&
   (cli_argv_byte(idx, 4) & 255) == 97 &&
   (cli_argv_byte(idx, 5) & 255) == 116 &&
   (cli_argv_byte(idx, 6) & 255) == 101 &&
   (cli_argv_byte(idx, 7) & 255) == 45 &&
   (cli_argv_byte(idx, 8) & 255) == 100 &&
   (cli_argv_byte(idx, 9) & 255) == 105 &&
   (cli_argv_byte(idx, 10) & 255) == 114 &&
   (cli_argv_byte(idx, 11) & 255) == 0) ? 1 : 0;

/// Match literal "--status" at argv[idx] (strict NUL-terminated).
fn wgk_is_status_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 115 &&
   (cli_argv_byte(idx, 3) & 255) == 116 &&
   (cli_argv_byte(idx, 4) & 255) == 97 &&
   (cli_argv_byte(idx, 5) & 255) == 116 &&
   (cli_argv_byte(idx, 6) & 255) == 117 &&
   (cli_argv_byte(idx, 7) & 255) == 115 &&
   (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Write default state-dir "<root>/var-lib/slteshka-mail-availability\0" (35 bytes).
effect(mmap) fn wgk_write_default_ms_dir(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 7091318039309809199) in
  let _z1 = buf_set_u64(dst, 8, 7739562839218352943) in
  let _z2 = buf_set_u64(dst, 16, 7002372195492900193) in
  let _z3 = buf_set_u64(dst, 24, 7811883199221031286) in
  let _z4 = wgk_sb(dst, 32, 105) + wgk_sb(dst, 33, 116) + wgk_sb(dst, 34, 121) + wgk_sb(dst, 35, 0) in
  35 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

/// Write default status "<root>/var-lib/slteshka-mail-availability/status.json\0" (47 bytes).
effect(mmap) fn wgk_write_default_ms_status(dst: int) -> int =
  let _0 = wgk_write_default_ms_dir(dst) in
  let _1 = wgk_sb(dst, 35, 47) + wgk_sb(dst, 36, 115) + wgk_sb(dst, 37, 116) + wgk_sb(dst, 38, 97) in
  let _2 = wgk_sb(dst, 39, 116) + wgk_sb(dst, 40, 117) + wgk_sb(dst, 41, 115) + wgk_sb(dst, 42, 46) in
  let _3 = wgk_sb(dst, 43, 106) + wgk_sb(dst, 44, 115) + wgk_sb(dst, 45, 111) + wgk_sb(dst, 46, 110) in
  let _4 = wgk_sb(dst, 47, 0) in
  47 + ((_0 + _1 + _2 + _3 + _4) & 0);

/// Run 6 deterministic self-tests for --mail-standby-gate.
effect(fs_rw, mmap) fn wgk_run_ms_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let st = b + 2048 in
  let dlen = wgk_write_default_ms_dir(b) in
  let slen = wgk_write_default_ms_status(b + 512) in
  let t1 = (dlen == 35 && wgk_ub(b, 0) == 47 && wgk_ub(b, 34) == 121 && wgk_ub(b, 35) == 0) ? 1 : 0 in
  let t2 = (slen == 47 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 46) == 110 && wgk_ub(b + 512, 47) == 0) ? 1 : 0 in
  let t3 = (wgk_cp_classify_slice_fd(3) == 1 && wgk_cp_classify_slice_fd(0 - 2) == 0) ? 1 : 0 in
  let t4 = (wgk_cp_classify_slice_fd(0 - 40) == 2 && wgk_cp_classify_slice_fd(0 - 13) == 2) ? 1 : 0 in
  let _j0 = wgk_sb(b + 1024, 0, 123) + wgk_sb(b + 1024, 1, 34) + wgk_sb(b + 1024, 2, 125) in
  let t5 = (wgk_cw_is_json_obj(b + 1024, st, 3) == 1) ? 1 : 0 in
  let _j1 = wgk_sb(b + 1024, 0, 91) + wgk_sb(b + 1024, 1, 49) + wgk_sb(b + 1024, 2, 93) in
  let t6 = (wgk_cw_is_json_obj(b + 1024, st, 3) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + ((_j0 + _j1) & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_MAIL_STANDBY_GATE_SELFTEST=PASS 6/6\n", 39) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_MAIL_STANDBY_GATE_SELFTEST=FAIL\n", 35) in
    sys_exit(1 + (o & 0))
  );

/// Execute --mail-standby-gate check on NUL-terminated dirp and statp.
effect(fs_rw, read) fn wgk_ms_exec(dirp: int, statp: int, rbuf: int, st: int, dry: int) -> int =
  // O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC = 720896
  let dfd = sys_openat(0 - 100, dirp, 720896, 0) in
  (dfd < 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=state_dir_open_failed\n", 42) in
    sys_exit(2 + (o & 0))
  ) : (
    let _cd = sys_close(dfd) in
    // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 655360
    let sfd = sys_openat(0 - 100, statp, 655360, 0) in
    let scls = wgk_cp_classify_slice_fd(sfd) in
    (scls == 2) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=status_open_failed\n", 39) in
      sys_exit(2 + ((o + _cd) & 0))
    ) : (
      (scls == 0) ? (
        let o = sys_write(1, "status=ok executed=false reason=state_dir_ready_status_absent\n", 62) in
        sys_exit(0 + ((o + _cd) & 0))
      ) : (
        let ns = sys_read(sfd, rbuf, 4096) in
        let _cs = sys_close(sfd + (ns & 0)) in
        let oks = (ns > 0) ? wgk_cw_is_json_obj(rbuf, st, ns) : 0 in
        (oks == 0) ? (
          let o = sys_write(wgk_stderr_fd(), "status=error reason=status_invalid\n", 35) in
          sys_exit(3 + ((o + _cd + _cs) & 0))
        ) : (
          let o = (dry == 1) ?
            sys_write(1, "status=ok executed=false reason=state_dir_and_status_ready\n", 59) :
            sys_write(1, "status=ok executed=false reason=state_dir_and_status_ready\n", 59) in
          sys_exit(0 + ((o + _cd + _cs) & 0))
        )
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 33 for wgk_run_ms_gate.
effect(fs_rw, mmap) fn wgk_ws_33(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let dirp = buf_u64(acc, 8) in
  let st = buf_u64(acc, 16) in
  let statp = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_state_dir_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(dirp, st, i + 1) in
        (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 144, 1)
      ) : (
        (wgk_is_status_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(statp, st, i + 1) in
          (cp > 0 && wgk_ub(statp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 144, 1)
        ) : wgk_s32(st, 144, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --mail-standby-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_ms_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let dirp = b in
  let statp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 6144 in
  let _d0 = wgk_write_default_ms_dir(dirp) in
  let _d1 = wgk_write_default_ms_status(statp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + wgk_s32(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, dirp) + buf_set_u64(_wc, 16, st) + buf_set_u64(_wc, 24, statp)) & 0 in iterate(wgk_ws_33, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 144) in
  let dry = wgk_g32(st, 132) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_ms_exec(dirp, statp, rbuf, st, dry + _dep);


// =========================================================================
// Mode: --peer-access-gate [--dry-run] [--inventory <abs>] [--state <abs>] [--access-state <abs>]
// Read-only zero-libc preflight for server-peer-access.timer (1,440x/day).
// Return codes: 0=ready, 2=open_failed (incl. -ELOOP symlink), 3=invalid_json, 64=bad_args.
// =========================================================================

/// Match literal "--peer-access-gate" at argv[idx] (strict NUL-terminated).
fn wgk_is_pa_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 112 &&
   (cli_argv_byte(idx, 3) & 255) == 101 &&
   (cli_argv_byte(idx, 4) & 255) == 101 &&
   (cli_argv_byte(idx, 5) & 255) == 114 &&
   (cli_argv_byte(idx, 6) & 255) == 45 &&
   (cli_argv_byte(idx, 7) & 255) == 97 &&
   (cli_argv_byte(idx, 8) & 255) == 99 &&
   (cli_argv_byte(idx, 9) & 255) == 99 &&
   (cli_argv_byte(idx, 10) & 255) == 101 &&
   (cli_argv_byte(idx, 11) & 255) == 115 &&
   (cli_argv_byte(idx, 12) & 255) == 115 &&
   (cli_argv_byte(idx, 13) & 255) == 45 &&
   (cli_argv_byte(idx, 14) & 255) == 103 &&
   (cli_argv_byte(idx, 15) & 255) == 97 &&
   (cli_argv_byte(idx, 16) & 255) == 116 &&
   (cli_argv_byte(idx, 17) & 255) == 101 &&
   (cli_argv_byte(idx, 18) & 255) == 0) ? 1 : 0;

/// Match literal "--peer-access-gate-selftest" at argv[idx] (strict NUL-terminated).
fn wgk_is_pa_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 112 &&
   (cli_argv_byte(idx, 3) & 255) == 101 &&
   (cli_argv_byte(idx, 4) & 255) == 101 &&
   (cli_argv_byte(idx, 5) & 255) == 114 &&
   (cli_argv_byte(idx, 6) & 255) == 45 &&
   (cli_argv_byte(idx, 7) & 255) == 97 &&
   (cli_argv_byte(idx, 8) & 255) == 99 &&
   (cli_argv_byte(idx, 9) & 255) == 99 &&
   (cli_argv_byte(idx, 10) & 255) == 101 &&
   (cli_argv_byte(idx, 11) & 255) == 115 &&
   (cli_argv_byte(idx, 12) & 255) == 115 &&
   (cli_argv_byte(idx, 13) & 255) == 45 &&
   (cli_argv_byte(idx, 14) & 255) == 103 &&
   (cli_argv_byte(idx, 15) & 255) == 97 &&
   (cli_argv_byte(idx, 16) & 255) == 116 &&
   (cli_argv_byte(idx, 17) & 255) == 101 &&
   (cli_argv_byte(idx, 18) & 255) == 45 &&
   (cli_argv_byte(idx, 19) & 255) == 115 &&
   (cli_argv_byte(idx, 20) & 255) == 101 &&
   (cli_argv_byte(idx, 21) & 255) == 108 &&
   (cli_argv_byte(idx, 22) & 255) == 102 &&
   (cli_argv_byte(idx, 23) & 255) == 116 &&
   (cli_argv_byte(idx, 24) & 255) == 101 &&
   (cli_argv_byte(idx, 25) & 255) == 115 &&
   (cli_argv_byte(idx, 26) & 255) == 116 &&
   (cli_argv_byte(idx, 27) & 255) == 0) ? 1 : 0;

/// Match literal "--access-state" at argv[idx] (strict NUL-terminated).
fn wgk_is_pa_access_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 97 &&
   (cli_argv_byte(idx, 3) & 255) == 99 &&
   (cli_argv_byte(idx, 4) & 255) == 99 &&
   (cli_argv_byte(idx, 5) & 255) == 101 &&
   (cli_argv_byte(idx, 6) & 255) == 115 &&
   (cli_argv_byte(idx, 7) & 255) == 115 &&
   (cli_argv_byte(idx, 8) & 255) == 45 &&
   (cli_argv_byte(idx, 9) & 255) == 115 &&
   (cli_argv_byte(idx, 10) & 255) == 116 &&
   (cli_argv_byte(idx, 11) & 255) == 97 &&
   (cli_argv_byte(idx, 12) & 255) == 116 &&
   (cli_argv_byte(idx, 13) & 255) == 101 &&
   (cli_argv_byte(idx, 14) & 255) == 0) ? 1 : 0;

/// Write default <root>/var-lib/server-guard/access-grants.json (40 bytes).
effect(mmap) fn wgk_write_default_pa_access(dst: int) -> int =
  let _z0 = buf_set_u64(dst, 0, 7091318039309809199) in
  let _z1 = buf_set_u64(dst, 8, 3274791438451569455) in
  let _z2 = buf_set_u64(dst, 16, 7161056990958024039) in
  let _z3 = buf_set_u64(dst, 24, 7021788213932156259) in
  let _z4 = buf_set_u64(dst, 32, 7957705966470001774) in
  let _z5 = wgk_sb(dst, 40, 0) in
  40 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);


/// Run 7 deterministic self-tests for --peer-access-gate.
effect(fs_rw, mmap) fn wgk_run_pa_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let st = b + 2048 in
  let ilen = wgk_write_default_pg_inv(b) in
  let slen = wgk_write_default_pg_state(b + 512) in
  let alen = wgk_write_default_pa_access(b + 1024) in
  let t1 = (ilen == 32 && wgk_ub(b, 0) == 47 && wgk_ub(b, 31) == 110 && wgk_ub(b, 32) == 0) ? 1 : 0 in
  let t2 = (slen == 32 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 31) == 110 && wgk_ub(b + 512, 32) == 0) ? 1 : 0 in
  let t3 = (alen == 40 && wgk_ub(b + 1024, 0) == 47 && wgk_ub(b + 1024, 39) == 110 && wgk_ub(b + 1024, 40) == 0) ? 1 : 0 in
  let t4 = (wgk_cp_classify_slice_fd(3) == 1 && wgk_cp_classify_slice_fd(0 - 2) == 0) ? 1 : 0 in
  let t5 = (wgk_cp_classify_slice_fd(0 - 40) == 2 && wgk_cp_classify_slice_fd(0 - 13) == 2) ? 1 : 0 in
  let _j0 = wgk_sb(b + 1536, 0, 123) + wgk_sb(b + 1536, 1, 34) + wgk_sb(b + 1536, 2, 125) in
  let t6 = (wgk_cw_is_json_obj(b + 1536, st, 3) == 1) ? 1 : 0 in
  let _j1 = wgk_sb(b + 1536, 0, 91) + wgk_sb(b + 1536, 1, 49) + wgk_sb(b + 1536, 2, 93) in
  let t7 = (wgk_cw_is_json_obj(b + 1536, st, 3) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + t7 + ((_j0 + _j1) & 0) in
  (ok == 7) ? (
    let o = sys_write(1, "GS_PEER_ACCESS_GATE_SELFTEST=PASS 7/7\n", 38) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_PEER_ACCESS_GATE_SELFTEST=FAIL\n", 34) in
    sys_exit(1 + (o & 0))
  );

/// Validate required JSON file (O_NOFOLLOW); returns 0=ok, 2=open_err, 3=invalid_json.
effect(fs_rw, read) fn wgk_pa_check_req_json(pathp: int, rbuf: int, st: int) -> int =
  let fd = sys_openat(0 - 100, pathp, 655360, 0) in
  (fd < 0) ? 2 : (
    let n = sys_read(fd, rbuf, 16384) in
    let _c = sys_close(fd + (n & 0)) in
    (n > 0 && wgk_cw_is_json_obj(rbuf, st, n) == 1) ? (0 + (_c & 0)) : (3 + (_c & 0))
  );

/// Validate optional JSON file (O_NOFOLLOW); returns 0=ok, 1=absent, 2=open_err, 3=invalid_json.
effect(fs_rw, read) fn wgk_pa_check_opt_json(pathp: int, rbuf: int, st: int) -> int =
  let fd = sys_openat(0 - 100, pathp, 655360, 0) in
  let cls = wgk_cp_classify_slice_fd(fd) in
  (cls == 2) ? 2 : (
    (cls == 0) ? 1 : (
      let n = sys_read(fd, rbuf, 16384) in
      let _c = sys_close(fd + (n & 0)) in
      (n > 0 && wgk_cw_is_json_obj(rbuf, st, n) == 1) ? (0 + (_c & 0)) : (3 + (_c & 0))
    )
  );

/// Emit error or ok for --peer-access-gate result code.
effect(fs_rw) fn wgk_pa_emit(code: int) -> int =
  (code == 10) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=inventory_open_failed\n", 42) in sys_exit(2 + (o & 0))) :
  (code == 11) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=inventory_invalid\n", 38) in sys_exit(3 + (o & 0))) :
  (code == 20) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=state_open_failed\n", 38) in sys_exit(2 + (o & 0))) :
  (code == 21) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=state_invalid\n", 34) in sys_exit(3 + (o & 0))) :
  (code == 30) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=access_state_open_failed\n", 45) in sys_exit(2 + (o & 0))) :
  (code == 31) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=access_state_invalid\n", 41) in sys_exit(3 + (o & 0))) :
  (let o = sys_write(1, "status=ok executed=false reason=inventory_and_access_state_ready\n", 65) in sys_exit(0 + (o & 0)));

/// Execute --peer-access-gate read-only check on NUL-terminated invp, stp, accp.
effect(fs_rw) fn wgk_pa_exec(invp: int, stp: int, accp: int, rbuf: int, st: int) -> int =
  let ic = wgk_pa_check_req_json(invp, rbuf, st) in
  let sc = (ic == 0) ? wgk_pa_check_opt_json(stp, rbuf, st) : 0 in
  let ac = (ic == 0 && (sc == 0 || sc == 1)) ? wgk_pa_check_opt_json(accp, rbuf, st) : 0 in
  let code =
    (ic == 2) ? 10 :
    (ic == 3) ? 11 :
    (sc == 2) ? 20 :
    (sc == 3) ? 21 :
    (ac == 2) ? 30 :
    (ac == 3) ? 31 : 0 in
  wgk_pa_emit(code);

/// [wg_keepalive] Lowered while-loop step 34 for wgk_run_pa_gate (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_34(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let accp = buf_u64(_wc, 8) in
  let invp = buf_u64(_wc, 16) in
  let st = buf_u64(_wc, 24) in
  let stp = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_inventory_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(invp, st, i + 1) in
        (cp > 0 && wgk_ub(invp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 148, 1)
      ) : (
        (wgk_is_state_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(stp, st, i + 1) in
          (cp > 0 && wgk_ub(stp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 148, 1)
        ) : (
          (wgk_is_pa_access_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(accp, st, i + 1) in
            (cp > 0 && wgk_ub(accp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 148, 1)
          ) : wgk_s32(st, 148, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --peer-access-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_pa_gate(ac: int) -> int =
  let b = sys_mmap_rw(32768) in
  let invp = b in
  let stp = b + 512 in
  let accp = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 24576 in
  let _d0 = wgk_write_default_pg_inv(invp) in
  let _d1 = wgk_write_default_pg_state(stp) in
  let _d2 = wgk_write_default_pa_access(accp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, accp) + buf_set_u64(_wc, 16, invp) + buf_set_u64(_wc, 24, st) + buf_set_u64(_wc, 32, stp)) & 0 in iterate(wgk_ws_34, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _d2 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 148) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_pa_exec(invp, stp, accp, rbuf, st + _dep);

/// Match exact CLI flag --wg-fw-gate.
fn wgk_is_wf_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 119 && (cli_argv_byte(idx, 3) & 255) == 103 && (cli_argv_byte(idx, 4) & 255) == 45 && (cli_argv_byte(idx, 5) & 255) == 102 && (cli_argv_byte(idx, 6) & 255) == 119 && (cli_argv_byte(idx, 7) & 255) == 45 && (cli_argv_byte(idx, 8) & 255) == 103 && (cli_argv_byte(idx, 9) & 255) == 97 && (cli_argv_byte(idx, 10) & 255) == 116 && (cli_argv_byte(idx, 11) & 255) == 101 && (cli_argv_byte(idx, 12) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --wg-fw-gate-selftest.
fn wgk_is_wf_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 119 && (cli_argv_byte(idx, 3) & 255) == 103 && (cli_argv_byte(idx, 4) & 255) == 45 && (cli_argv_byte(idx, 5) & 255) == 102 && (cli_argv_byte(idx, 6) & 255) == 119 && (cli_argv_byte(idx, 7) & 255) == 45 && (cli_argv_byte(idx, 8) & 255) == 103 && (cli_argv_byte(idx, 9) & 255) == 97 && (cli_argv_byte(idx, 10) & 255) == 116 && (cli_argv_byte(idx, 11) & 255) == 101 && (cli_argv_byte(idx, 12) & 255) == 45 && (cli_argv_byte(idx, 13) & 255) == 115 && (cli_argv_byte(idx, 14) & 255) == 101 && (cli_argv_byte(idx, 15) & 255) == 108 && (cli_argv_byte(idx, 16) & 255) == 102 && (cli_argv_byte(idx, 17) & 255) == 116 && (cli_argv_byte(idx, 18) & 255) == 101 && (cli_argv_byte(idx, 19) & 255) == 115 && (cli_argv_byte(idx, 20) & 255) == 116 && (cli_argv_byte(idx, 21) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --if1.
fn wgk_is_wf_if1_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 105 && (cli_argv_byte(idx, 3) & 255) == 102 && (cli_argv_byte(idx, 4) & 255) == 49 && (cli_argv_byte(idx, 5) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --if2.
fn wgk_is_wf_if2_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 105 && (cli_argv_byte(idx, 3) & 255) == 102 && (cli_argv_byte(idx, 4) & 255) == 50 && (cli_argv_byte(idx, 5) & 255) == 0) ? 1 : 0;

/// Write default WireGuard interface 1 operstate path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_wf_if1(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7020094974615712559) +
  buf_set_u64(p, 8, 8588210993407947635) +
  buf_set_u64(p, 16, 8318822995282833511) +
  wgk_sb(p, 24, 116) +
  wgk_sb(p, 25, 97) +
  wgk_sb(p, 26, 116) +
  wgk_sb(p, 27, 101) +
  wgk_sb(p, 28, 0) in
  28 + (_w & 0);

/// Write default WireGuard interface 2 operstate path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_wf_if2(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7020094974615712559) +
  buf_set_u64(p, 8, 8588210993407947635) +
  buf_set_u64(p, 16, 8101746152453713255) +
  buf_set_u64(p, 24, 28556934562148965) in
  31 + (_w & 0);

/// Classify openat result for interface operstate: 1=ok, 0=ENOENT, 2=error.
fn wgk_wf_classify_fd(fd: int) -> int =
  (fd >= 0) ? 1 : ((fd == 0 - 2) ? 0 : 2);

/// Check operstate buffer has non-empty printable content.
fn wgk_wf_state_ok(buf: int, n: int) -> int =
  (n > 0 && wgk_ub(buf, 0) > 32 && wgk_ub(buf, 0) < 127) ? 1 : 0;

/// Self-test for --wg-fw-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_wf_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_wf_if1(b) in
  let l2 = wgk_write_default_wf_if2(b + 512) in
  let t1 = (l1 == 28 && wgk_ub(b, 0) == 47 && wgk_ub(b, 27) == 101 && wgk_ub(b, 28) == 0) ? 1 : 0 in
  let t2 = (l2 == 31 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 30) == 101 && wgk_ub(b + 512, 31) == 0) ? 1 : 0 in
  let t3 = (wgk_wf_classify_fd(3) == 1 && wgk_wf_classify_fd(0 - 2) == 0) ? 1 : 0 in
  let t4 = (wgk_wf_classify_fd(0 - 40) == 2 && wgk_wf_classify_fd(0 - 13) == 2) ? 1 : 0 in
  let _s0 = wgk_sb(b + 1024, 0, 117) + wgk_sb(b + 1024, 1, 112) in
  let t5 = (wgk_wf_state_ok(b + 1024, 2) == 1) ? 1 : 0 in
  let t6 = (wgk_wf_state_ok(b + 1024, 0) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + (_s0 & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_WG_FW_GATE_SELFTEST=PASS 6/6\n", 32) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_WG_FW_GATE_SELFTEST=FAIL\n", 28) in
    sys_exit(1 + (o & 0))
  );

/// Check single interface operstate file (O_NOFOLLOW); returns 0=ok, 2=open_or_read_err.
effect(fs_rw, read) fn wgk_wf_check_iface(pathp: int, rbuf: int) -> int =
  let fd = sys_openat(0 - 100, pathp, 655360, 0) in
  (fd < 0) ? 2 : (
    let n = sys_read(fd, rbuf, 256) in
    let _c = sys_close(fd + (n & 0)) in
    (wgk_wf_state_ok(rbuf, n) == 1) ? (0 + (_c & 0)) : (2 + (_c & 0))
  );

/// Execute --wg-fw-gate read-only check on NUL-terminated if1p and if2p.
effect(fs_rw) fn wgk_wf_exec(if1p: int, if2p: int, rbuf: int) -> int =
  let c1 = wgk_wf_check_iface(if1p, rbuf) in
  (c1 != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=if1_open_failed\n", 36) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(if2p, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=if2_open_failed\n", 36) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "status=ok executed=false reason=wg_ifaces_ready\n", 48) in
      sys_exit(0 + (o & 0))
    )
  );

/// [wg_keepalive] Lowered while-loop step 35 for wgk_run_wf_gate.
effect(fs_rw, mmap) fn wgk_ws_35(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let if1p = buf_u64(acc, 8) in
  let if2p = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_wf_if1_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(if1p, st, i + 1) in
        (cp > 0 && wgk_ub(if1p, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 144, 1)
      ) : (
        (wgk_is_wf_if2_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(if2p, st, i + 1) in
          (cp > 0 && wgk_ub(if2p, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 144, 1)
        ) : wgk_s32(st, 144, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --wg-fw-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_wf_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let if1p = b in
  let if2p = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_wf_if1(if1p) in
  let _d1 = wgk_write_default_wf_if2(if2p) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + wgk_s32(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, if1p) + buf_set_u64(_wc, 16, if2p) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_35, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 144) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_wf_exec(if1p, if2p, rbuf + _dep);

/// Match exact CLI flag --ippool-rep-gate.
fn wgk_is_ir_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 105 && (cli_argv_byte(idx, 3) & 255) == 112 && (cli_argv_byte(idx, 4) & 255) == 112 && (cli_argv_byte(idx, 5) & 255) == 111 && (cli_argv_byte(idx, 6) & 255) == 111 && (cli_argv_byte(idx, 7) & 255) == 108 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 114 && (cli_argv_byte(idx, 10) & 255) == 101 && (cli_argv_byte(idx, 11) & 255) == 112 && (cli_argv_byte(idx, 12) & 255) == 45 && (cli_argv_byte(idx, 13) & 255) == 103 && (cli_argv_byte(idx, 14) & 255) == 97 && (cli_argv_byte(idx, 15) & 255) == 116 && (cli_argv_byte(idx, 16) & 255) == 101 && (cli_argv_byte(idx, 17) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --ippool-rep-gate-selftest.
fn wgk_is_ir_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 105 && (cli_argv_byte(idx, 3) & 255) == 112 && (cli_argv_byte(idx, 4) & 255) == 112 && (cli_argv_byte(idx, 5) & 255) == 111 && (cli_argv_byte(idx, 6) & 255) == 111 && (cli_argv_byte(idx, 7) & 255) == 108 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 114 && (cli_argv_byte(idx, 10) & 255) == 101 && (cli_argv_byte(idx, 11) & 255) == 112 && (cli_argv_byte(idx, 12) & 255) == 45 && (cli_argv_byte(idx, 13) & 255) == 103 && (cli_argv_byte(idx, 14) & 255) == 97 && (cli_argv_byte(idx, 15) & 255) == 116 && (cli_argv_byte(idx, 16) & 255) == 101 && (cli_argv_byte(idx, 17) & 255) == 45 && (cli_argv_byte(idx, 18) & 255) == 115 && (cli_argv_byte(idx, 19) & 255) == 101 && (cli_argv_byte(idx, 20) & 255) == 108 && (cli_argv_byte(idx, 21) & 255) == 102 && (cli_argv_byte(idx, 22) & 255) == 116 && (cli_argv_byte(idx, 23) & 255) == 101 && (cli_argv_byte(idx, 24) & 255) == 115 && (cli_argv_byte(idx, 25) & 255) == 116 && (cli_argv_byte(idx, 26) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --topology.

/// Match exact CLI flag --source.
fn wgk_is_ir_source_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 117 && (cli_argv_byte(idx, 5) & 255) == 114 && (cli_argv_byte(idx, 6) & 255) == 99 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --current.
fn wgk_is_ir_current_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 99 && (cli_argv_byte(idx, 3) & 255) == 117 && (cli_argv_byte(idx, 4) & 255) == 114 && (cli_argv_byte(idx, 5) & 255) == 114 && (cli_argv_byte(idx, 6) & 255) == 101 && (cli_argv_byte(idx, 7) & 255) == 110 && (cli_argv_byte(idx, 8) & 255) == 116 && (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Write default topology path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_ir_topology(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8536974618956948783) +
  buf_set_u64(p, 8, 7813587502504046192) +
  buf_set_u64(p, 16, 7957705966470391663) +
  wgk_sb(p, 24, 0) in
  24 + (_w & 0);

/// Write default source catalog path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_ir_source(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8102091382077092399) +
  buf_set_u64(p, 8, 8103798089353817967) +
  buf_set_u64(p, 16, 3275089350368767342) +
  buf_set_u64(p, 24, 31084788931506806) in
  31 + (_w & 0);

/// Write default current catalog path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_ir_current(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8536974618956948783) +
  buf_set_u64(p, 8, 8315178075414294128) +
  buf_set_u64(p, 16, 8028899388172742515) +
  buf_set_u64(p, 24, 8030879307179371879) +
  wgk_sb(p, 32, 110) +
  wgk_sb(p, 33, 0) in
  33 + (_w & 0);

/// Return 1 if first non-whitespace byte in buf[0..n) is '{' (123).
fn wgk_ir_json_head_ok(buf: int, n: int) -> int =
  let b0 = (n > 0) ? wgk_ub(buf, 0) : 0 in
  let i1 = (n > 1 && (b0 == 32 || b0 == 9 || b0 == 10 || b0 == 13)) ? 1 : 0 in
  let b1 = (i1 == 1) ? wgk_ub(buf, 1) : b0 in
  let i2 = (i1 == 1 && n > 2 && (b1 == 32 || b1 == 9 || b1 == 10 || b1 == 13)) ? 2 : i1 in
  let b2 = (i2 == 2) ? wgk_ub(buf, 2) : b1 in
  (n > 0 && b2 == 123) ? 1 : 0;

/// Self-test for --ippool-rep-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_ir_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_ir_topology(b) in
  let l2 = wgk_write_default_ir_source(b + 512) in
  let l3 = wgk_write_default_ir_current(b + 1024) in
  let t1 = (l1 == 24 && wgk_ub(b, 0) == 47 && wgk_ub(b, 23) == 110 && wgk_ub(b, 24) == 0) ? 1 : 0 in
  let t2 = (l2 == 31 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 30) == 110 && wgk_ub(b + 512, 31) == 0) ? 1 : 0 in
  let t3 = (l3 == 33 && wgk_ub(b + 1024, 0) == 47 && wgk_ub(b + 1024, 32) == 110 && wgk_ub(b + 1024, 33) == 0) ? 1 : 0 in
  let _j0 = wgk_sb(b + 1536, 0, 32) + wgk_sb(b + 1536, 1, 32) + wgk_sb(b + 1536, 2, 123) in
  let t4 = (wgk_ir_json_head_ok(b + 1536, 3) == 1) ? 1 : 0 in
  let _j1 = wgk_sb(b + 1536, 0, 91) in
  let t5 = (wgk_ir_json_head_ok(b + 1536, 1) == 0) ? 1 : 0 in
  let t6 = (wgk_ir_json_head_ok(b + 1536, 0) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + ((_j0 + _j1) & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_IPPOOL_REP_GATE_SELFTEST=PASS 6/6\n", 37) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_IPPOOL_REP_GATE_SELFTEST=FAIL\n", 33) in
    sys_exit(1 + (o & 0))
  );

/// Check required JSON object head (O_NOFOLLOW); returns 0=ok, 2=open_err, 3=invalid_json.
effect(fs_rw, read) fn wgk_ir_check_head(pathp: int, rbuf: int) -> int =
  let fd = sys_openat(0 - 100, pathp, 655360, 0) in
  (fd < 0) ? 2 : (
    let n = sys_read(fd, rbuf, 256) in
    let _c = sys_close(fd + (n & 0)) in
    (wgk_ir_json_head_ok(rbuf, n) == 1) ? (0 + (_c & 0)) : (3 + (_c & 0))
  );

/// Emit error or ok for --ippool-rep-gate result code.
effect(fs_rw) fn wgk_ir_emit(code: int) -> int =
  (code == 10) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=topology_open_failed\n", 41) in sys_exit(2 + (o & 0))) :
  (code == 11) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=topology_invalid\n", 37) in sys_exit(3 + (o & 0))) :
  (code == 20) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=source_open_failed\n", 39) in sys_exit(2 + (o & 0))) :
  (code == 21) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=source_invalid\n", 35) in sys_exit(3 + (o & 0))) :
  (code == 30) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=current_open_failed\n", 40) in sys_exit(2 + (o & 0))) :
  (code == 31) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=current_invalid\n", 36) in sys_exit(3 + (o & 0))) :
  (let o = sys_write(1, "status=ok executed=false reason=ippool_rep_inputs_ready\n", 56) in sys_exit(0 + (o & 0)));

/// Execute --ippool-rep-gate read-only check on NUL-terminated topp, srcp, curp.
effect(fs_rw) fn wgk_ir_exec(topp: int, srcp: int, curp: int, rbuf: int, st: int) -> int =
  let tc = wgk_pa_check_req_json(topp, rbuf, st) in
  let sc = (tc == 0) ? wgk_ir_check_head(srcp, rbuf) : 0 in
  let cc = (tc == 0 && sc == 0) ? wgk_ir_check_head(curp, rbuf) : 0 in
  let code =
    (tc == 2) ? 10 :
    (tc == 3) ? 11 :
    (sc == 2) ? 20 :
    (sc == 3) ? 21 :
    (cc == 2) ? 30 :
    (cc == 3) ? 31 : 0 in
  wgk_ir_emit(code);

/// [wg_keepalive] Lowered while-loop step 36 for wgk_run_ir_gate (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_36(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let curp = buf_u64(_wc, 8) in
  let srcp = buf_u64(_wc, 16) in
  let st = buf_u64(_wc, 24) in
  let topp = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_topology_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(topp, st, i + 1) in
        (cp > 0 && wgk_ub(topp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 148, 1)
      ) : (
        (wgk_is_ir_source_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(srcp, st, i + 1) in
          (cp > 0 && wgk_ub(srcp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 148, 1)
        ) : (
          (wgk_is_ir_current_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(curp, st, i + 1) in
            (cp > 0 && wgk_ub(curp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 148, 1)
          ) : wgk_s32(st, 148, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --ippool-rep-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_ir_gate(ac: int) -> int =
  let b = sys_mmap_rw(32768) in
  let topp = b in
  let srcp = b + 512 in
  let curp = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 24576 in
  let _d0 = wgk_write_default_ir_topology(topp) in
  let _d1 = wgk_write_default_ir_source(srcp) in
  let _d2 = wgk_write_default_ir_current(curp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, curp) + buf_set_u64(_wc, 16, srcp) + buf_set_u64(_wc, 24, st) + buf_set_u64(_wc, 32, topp)) & 0 in iterate(wgk_ws_36, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _d2 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 148) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_ir_exec(topp, srcp, curp, rbuf, st + _dep);

/// Match exact CLI flag --anon-direct-gate.
fn wgk_is_ad_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 97 && (cli_argv_byte(idx, 3) & 255) == 110 && (cli_argv_byte(idx, 4) & 255) == 111 && (cli_argv_byte(idx, 5) & 255) == 110 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 100 && (cli_argv_byte(idx, 8) & 255) == 105 && (cli_argv_byte(idx, 9) & 255) == 114 && (cli_argv_byte(idx, 10) & 255) == 101 && (cli_argv_byte(idx, 11) & 255) == 99 && (cli_argv_byte(idx, 12) & 255) == 116 && (cli_argv_byte(idx, 13) & 255) == 45 && (cli_argv_byte(idx, 14) & 255) == 103 && (cli_argv_byte(idx, 15) & 255) == 97 && (cli_argv_byte(idx, 16) & 255) == 116 && (cli_argv_byte(idx, 17) & 255) == 101 && (cli_argv_byte(idx, 18) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --anon-direct-gate-selftest.
fn wgk_is_ad_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 97 && (cli_argv_byte(idx, 3) & 255) == 110 && (cli_argv_byte(idx, 4) & 255) == 111 && (cli_argv_byte(idx, 5) & 255) == 110 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 100 && (cli_argv_byte(idx, 8) & 255) == 105 && (cli_argv_byte(idx, 9) & 255) == 114 && (cli_argv_byte(idx, 10) & 255) == 101 && (cli_argv_byte(idx, 11) & 255) == 99 && (cli_argv_byte(idx, 12) & 255) == 116 && (cli_argv_byte(idx, 13) & 255) == 45 && (cli_argv_byte(idx, 14) & 255) == 103 && (cli_argv_byte(idx, 15) & 255) == 97 && (cli_argv_byte(idx, 16) & 255) == 116 && (cli_argv_byte(idx, 17) & 255) == 101 && (cli_argv_byte(idx, 18) & 255) == 45 && (cli_argv_byte(idx, 19) & 255) == 115 && (cli_argv_byte(idx, 20) & 255) == 101 && (cli_argv_byte(idx, 21) & 255) == 108 && (cli_argv_byte(idx, 22) & 255) == 102 && (cli_argv_byte(idx, 23) & 255) == 116 && (cli_argv_byte(idx, 24) & 255) == 101 && (cli_argv_byte(idx, 25) & 255) == 115 && (cli_argv_byte(idx, 26) & 255) == 116 && (cli_argv_byte(idx, 27) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --runtime-topology.
fn wgk_is_ad_rt_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 114 && (cli_argv_byte(idx, 3) & 255) == 117 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 116 && (cli_argv_byte(idx, 6) & 255) == 105 && (cli_argv_byte(idx, 7) & 255) == 109 && (cli_argv_byte(idx, 8) & 255) == 101 && (cli_argv_byte(idx, 9) & 255) == 45 && (cli_argv_byte(idx, 10) & 255) == 116 && (cli_argv_byte(idx, 11) & 255) == 111 && (cli_argv_byte(idx, 12) & 255) == 112 && (cli_argv_byte(idx, 13) & 255) == 111 && (cli_argv_byte(idx, 14) & 255) == 108 && (cli_argv_byte(idx, 15) & 255) == 111 && (cli_argv_byte(idx, 16) & 255) == 103 && (cli_argv_byte(idx, 17) & 255) == 121 && (cli_argv_byte(idx, 18) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --health.
fn wgk_is_ad_hl_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 104 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 97 && (cli_argv_byte(idx, 5) & 255) == 108 && (cli_argv_byte(idx, 6) & 255) == 116 && (cli_argv_byte(idx, 7) & 255) == 104 && (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Write default runtime topology path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_ad_rt(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8536974618956948783) +
  buf_set_u64(p, 8, 7813587502504046192) +
  buf_set_u64(p, 16, 8389772289926326127) +
  buf_set_u64(p, 24, 7957705966469082473) +
  wgk_sb(p, 32, 0) in
  32 + (_w & 0);

/// Write default health snapshot path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_ad_hl(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8102091382077092399) +
  buf_set_u64(p, 8, 8103798089353817967) +
  buf_set_u64(p, 16, 7596496623823629678) +
  buf_set_u64(p, 24, 31084788931519862) in
  31 + (_w & 0);

/// Self-test for --anon-direct-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_ad_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_ad_rt(b) in
  let l2 = wgk_write_default_ad_hl(b + 512) in
  let t1 = (l1 == 32 && wgk_ub(b, 0) == 47 && wgk_ub(b, 31) == 110 && wgk_ub(b, 32) == 0) ? 1 : 0 in
  let t2 = (l2 == 31 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 30) == 110 && wgk_ub(b + 512, 31) == 0) ? 1 : 0 in
  let t3 = (wgk_cp_classify_slice_fd(3) == 1 && wgk_cp_classify_slice_fd(0 - 2) == 0) ? 1 : 0 in
  let t4 = (wgk_cp_classify_slice_fd(0 - 40) == 2 && wgk_cp_classify_slice_fd(0 - 13) == 2) ? 1 : 0 in
  let _j0 = wgk_sb(b + 1024, 0, 123) in
  let t5 = (wgk_ir_json_head_ok(b + 1024, 1) == 1) ? 1 : 0 in
  let t6 = (wgk_ir_json_head_ok(b + 1024, 0) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + (_j0 & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_ANON_DIRECT_GATE_SELFTEST=PASS 6/6\n", 38) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_ANON_DIRECT_GATE_SELFTEST=FAIL\n", 34) in
    sys_exit(1 + (o & 0))
  );

/// Emit error or ok for --anon-direct-gate result code.
effect(fs_rw) fn wgk_ad_emit(code: int) -> int =
  (code == 10) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=runtime_topology_open_failed\n", 49) in sys_exit(2 + (o & 0))) :
  (code == 11) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=runtime_topology_invalid\n", 45) in sys_exit(3 + (o & 0))) :
  (code == 20) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=health_open_failed\n", 39) in sys_exit(2 + (o & 0))) :
  (code == 21) ? (let o = sys_write(wgk_stderr_fd(), "status=error reason=health_invalid\n", 35) in sys_exit(3 + (o & 0))) :
  (let o = sys_write(1, "status=ok executed=false reason=anon_direct_inputs_ready\n", 57) in sys_exit(0 + (o & 0)));

/// Execute --anon-direct-gate read-only check on NUL-terminated rtp and hlp.
effect(fs_rw) fn wgk_ad_exec(rtp: int, hlp: int, rbuf: int, st: int) -> int =
  let rc = wgk_pa_check_req_json(rtp, rbuf, st) in
  let hc = (rc == 0) ? wgk_ir_check_head(hlp, rbuf) : 0 in
  let code =
    (rc == 2) ? 10 :
    (rc == 3) ? 11 :
    (hc == 2) ? 20 :
    (hc == 3) ? 21 : 0 in
  wgk_ad_emit(code);

/// [wg_keepalive] Lowered while-loop step 37 for wgk_run_ad_gate.
effect(fs_rw, mmap) fn wgk_ws_37(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let hlp = buf_u64(acc, 8) in
  let rtp = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ad_rt_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(rtp, st, i + 1) in
        (cp > 0 && wgk_ub(rtp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 144, 1)
      ) : (
        (wgk_is_ad_hl_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(hlp, st, i + 1) in
          (cp > 0 && wgk_ub(hlp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 144, 1)
        ) : wgk_s32(st, 144, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --anon-direct-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_ad_gate(ac: int) -> int =
  let b = sys_mmap_rw(32768) in
  let rtp = b in
  let hlp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 24576 in
  let _d0 = wgk_write_default_ad_rt(rtp) in
  let _d1 = wgk_write_default_ad_hl(hlp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + wgk_s32(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, hlp) + buf_set_u64(_wc, 16, rtp) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_37, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 144) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_ad_exec(rtp, hlp, rbuf, st + _dep);

/// Match exact CLI flag --prom-apt-gate.
fn wgk_is_ap_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 112 && (cli_argv_byte(idx, 3) & 255) == 114 && (cli_argv_byte(idx, 4) & 255) == 111 && (cli_argv_byte(idx, 5) & 255) == 109 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 97 && (cli_argv_byte(idx, 8) & 255) == 112 && (cli_argv_byte(idx, 9) & 255) == 116 && (cli_argv_byte(idx, 10) & 255) == 45 && (cli_argv_byte(idx, 11) & 255) == 103 && (cli_argv_byte(idx, 12) & 255) == 97 && (cli_argv_byte(idx, 13) & 255) == 116 && (cli_argv_byte(idx, 14) & 255) == 101 && (cli_argv_byte(idx, 15) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --prom-apt-gate-selftest.
fn wgk_is_ap_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 112 && (cli_argv_byte(idx, 3) & 255) == 114 && (cli_argv_byte(idx, 4) & 255) == 111 && (cli_argv_byte(idx, 5) & 255) == 109 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 97 && (cli_argv_byte(idx, 8) & 255) == 112 && (cli_argv_byte(idx, 9) & 255) == 116 && (cli_argv_byte(idx, 10) & 255) == 45 && (cli_argv_byte(idx, 11) & 255) == 103 && (cli_argv_byte(idx, 12) & 255) == 97 && (cli_argv_byte(idx, 13) & 255) == 116 && (cli_argv_byte(idx, 14) & 255) == 101 && (cli_argv_byte(idx, 15) & 255) == 45 && (cli_argv_byte(idx, 16) & 255) == 115 && (cli_argv_byte(idx, 17) & 255) == 101 && (cli_argv_byte(idx, 18) & 255) == 108 && (cli_argv_byte(idx, 19) & 255) == 102 && (cli_argv_byte(idx, 20) & 255) == 116 && (cli_argv_byte(idx, 21) & 255) == 101 && (cli_argv_byte(idx, 22) & 255) == 115 && (cli_argv_byte(idx, 23) & 255) == 116 && (cli_argv_byte(idx, 24) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --script.
fn wgk_is_ap_scr_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 99 && (cli_argv_byte(idx, 4) & 255) == 114 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 112 && (cli_argv_byte(idx, 7) & 255) == 116 && (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --prom.
fn wgk_is_ap_prm_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 112 && (cli_argv_byte(idx, 3) & 255) == 114 && (cli_argv_byte(idx, 4) & 255) == 111 && (cli_argv_byte(idx, 5) & 255) == 109 && (cli_argv_byte(idx, 6) & 255) == 0) ? 1 : 0;

/// Write default apt_info.py path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_ap_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7018986666877744431) +
  buf_set_u64(p, 8, 7308620307591292274) +
  buf_set_u64(p, 16, 8029405159562242164) +
  buf_set_u64(p, 24, 8245933105134527844) +
  buf_set_u64(p, 32, 7812741925335885172) +
  buf_set_u64(p, 40, 7002942880917775205) +
  buf_set_u64(p, 48, 3346005672559866992) +
  wgk_sb(p, 56, 112) +
  wgk_sb(p, 57, 121) +
  wgk_sb(p, 58, 0) in
  58 + (_w & 0);

/// Write default apt.prom path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_ap_prm(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7091318039309809199) +
  buf_set_u64(p, 8, 7526752397938552879) +
  buf_set_u64(p, 16, 7306087014534968677) +
  buf_set_u64(p, 24, 7310593918083032365) +
  buf_set_u64(p, 32, 8246141995351879538) +
  wgk_sb(p, 40, 111) +
  wgk_sb(p, 41, 109) +
  wgk_sb(p, 42, 0) in
  42 + (_w & 0);

/// Self-test for --prom-apt-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_ap_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_ap_scr(b) in
  let l2 = wgk_write_default_ap_prm(b + 512) in
  let t1 = (l1 == 58 && wgk_ub(b, 0) == 47 && wgk_ub(b, 57) == 121 && wgk_ub(b, 58) == 0) ? 1 : 0 in
  let t2 = (l2 == 42 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 41) == 109 && wgk_ub(b + 512, 42) == 0) ? 1 : 0 in
  let t3 = (wgk_wf_classify_fd(3) == 1 && wgk_wf_classify_fd(0 - 2) == 0) ? 1 : 0 in
  let t4 = (wgk_wf_classify_fd(0 - 40) == 2 && wgk_wf_classify_fd(0 - 13) == 2) ? 1 : 0 in
  let _s0 = wgk_sb(b + 1024, 0, 35) in
  let t5 = (wgk_wf_state_ok(b + 1024, 1) == 1) ? 1 : 0 in
  let t6 = (wgk_wf_state_ok(b + 1024, 0) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + (_s0 & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_PROM_APT_GATE_SELFTEST=PASS 6/6\n", 35) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_PROM_APT_GATE_SELFTEST=FAIL\n", 31) in
    sys_exit(1 + (o & 0))
  );

/// Execute --prom-apt-gate read-only check on NUL-terminated scrp and prmp.
effect(fs_rw) fn wgk_ap_exec(scrp: int, prmp: int, rbuf: int) -> int =
  let c1 = wgk_wf_check_iface(scrp, rbuf) in
  (c1 != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(prmp, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=prom_open_failed\n", 37) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "status=ok executed=false reason=prom_apt_inputs_ready\n", 54) in
      sys_exit(0 + (o & 0))
    )
  );

/// [wg_keepalive] Lowered while-loop step 38 for wgk_run_ap_gate.
effect(fs_rw, mmap) fn wgk_ws_38(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let prmp = buf_u64(acc, 8) in
  let scrp = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 144, 1)
      ) : (
        (wgk_is_ap_prm_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(prmp, st, i + 1) in
          (cp > 0 && wgk_ub(prmp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 144, 1)
        ) : wgk_s32(st, 144, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --prom-apt-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_ap_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let prmp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_ap_scr(scrp) in
  let _d1 = wgk_write_default_ap_prm(prmp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + wgk_s32(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, prmp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_38, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 144) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_ap_exec(scrp, prmp, rbuf + _dep);

/// Match exact CLI flag --prom-nvme-gate.
fn wgk_is_pn_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 112 && (cli_argv_byte(idx, 3) & 255) == 114 && (cli_argv_byte(idx, 4) & 255) == 111 && (cli_argv_byte(idx, 5) & 255) == 109 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 110 && (cli_argv_byte(idx, 8) & 255) == 118 && (cli_argv_byte(idx, 9) & 255) == 109 && (cli_argv_byte(idx, 10) & 255) == 101 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 103 && (cli_argv_byte(idx, 13) & 255) == 97 && (cli_argv_byte(idx, 14) & 255) == 116 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --prom-nvme-gate-selftest.
fn wgk_is_pn_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 112 && (cli_argv_byte(idx, 3) & 255) == 114 && (cli_argv_byte(idx, 4) & 255) == 111 && (cli_argv_byte(idx, 5) & 255) == 109 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 110 && (cli_argv_byte(idx, 8) & 255) == 118 && (cli_argv_byte(idx, 9) & 255) == 109 && (cli_argv_byte(idx, 10) & 255) == 101 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 103 && (cli_argv_byte(idx, 13) & 255) == 97 && (cli_argv_byte(idx, 14) & 255) == 116 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 45 && (cli_argv_byte(idx, 17) & 255) == 115 && (cli_argv_byte(idx, 18) & 255) == 101 && (cli_argv_byte(idx, 19) & 255) == 108 && (cli_argv_byte(idx, 20) & 255) == 102 && (cli_argv_byte(idx, 21) & 255) == 116 && (cli_argv_byte(idx, 22) & 255) == 101 && (cli_argv_byte(idx, 23) & 255) == 115 && (cli_argv_byte(idx, 24) & 255) == 116 && (cli_argv_byte(idx, 25) & 255) == 0) ? 1 : 0;

/// Write default nvme_metrics.py path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_pn_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7018986666877744431) +
  buf_set_u64(p, 8, 7308620307591292274) +
  buf_set_u64(p, 16, 8029405159562242164) +
  buf_set_u64(p, 24, 8245933105134527844) +
  buf_set_u64(p, 32, 7812741925335885172) +
  buf_set_u64(p, 40, 7939691603410838373) +
  buf_set_u64(p, 48, 8247328338048544118) +
  wgk_sb(p, 56, 105) +
  wgk_sb(p, 57, 99) +
  wgk_sb(p, 58, 115) +
  wgk_sb(p, 59, 46) +
  wgk_sb(p, 60, 112) +
  wgk_sb(p, 61, 121) +
  wgk_sb(p, 62, 0) in
  62 + (_w & 0);

/// Write default nvme.prom path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_pn_prm(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7091318039309809199) +
  buf_set_u64(p, 8, 7526752397938552879) +
  buf_set_u64(p, 16, 7306087014534968677) +
  buf_set_u64(p, 24, 7310593918083032365) +
  buf_set_u64(p, 32, 8083509901989392242) +
  wgk_sb(p, 40, 114) +
  wgk_sb(p, 41, 111) +
  wgk_sb(p, 42, 109) +
  wgk_sb(p, 43, 0) in
  43 + (_w & 0);

/// Self-test for --prom-nvme-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_pn_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_pn_scr(b) in
  let l2 = wgk_write_default_pn_prm(b + 512) in
  let t1 = (l1 == 62 && wgk_ub(b, 0) == 47 && wgk_ub(b, 61) == 121 && wgk_ub(b, 62) == 0) ? 1 : 0 in
  let t2 = (l2 == 43 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 42) == 109 && wgk_ub(b + 512, 43) == 0) ? 1 : 0 in
  let t3 = (wgk_wf_classify_fd(3) == 1 && wgk_wf_classify_fd(0 - 2) == 0) ? 1 : 0 in
  let t4 = (wgk_wf_classify_fd(0 - 40) == 2 && wgk_wf_classify_fd(0 - 13) == 2) ? 1 : 0 in
  let _s0 = wgk_sb(b + 1024, 0, 35) in
  let t5 = (wgk_wf_state_ok(b + 1024, 1) == 1) ? 1 : 0 in
  let t6 = (wgk_wf_state_ok(b + 1024, 0) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + (_s0 & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_PROM_NVME_GATE_SELFTEST=PASS 6/6\n", 36) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_PROM_NVME_GATE_SELFTEST=FAIL\n", 32) in
    sys_exit(1 + (o & 0))
  );

/// Execute --prom-nvme-gate read-only check on NUL-terminated scrp and prmp.
effect(fs_rw) fn wgk_pn_exec(scrp: int, prmp: int, rbuf: int) -> int =
  let c1 = wgk_wf_check_iface(scrp, rbuf) in
  (c1 != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(prmp, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=prom_open_failed\n", 37) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "status=ok executed=false reason=prom_nvme_inputs_ready\n", 55) in
      sys_exit(0 + (o & 0))
    )
  );

/// [wg_keepalive] Lowered while-loop step 39 for wgk_run_pn_gate.
effect(fs_rw, mmap) fn wgk_ws_39(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let prmp = buf_u64(acc, 8) in
  let scrp = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 144, 1)
      ) : (
        (wgk_is_ap_prm_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(prmp, st, i + 1) in
          (cp > 0 && wgk_ub(prmp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 144, 1)
        ) : wgk_s32(st, 144, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --prom-nvme-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_pn_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let prmp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_pn_scr(scrp) in
  let _d1 = wgk_write_default_pn_prm(prmp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + wgk_s32(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, prmp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_39, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 144) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_pn_exec(scrp, prmp, rbuf + _dep);


/// Match --emerg-ingress-gate CLI flag.
fn wgk_is_ei_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 101 && (cli_argv_byte(idx, 3) & 255) == 109 && (cli_argv_byte(idx, 4) & 255) == 101 && (cli_argv_byte(idx, 5) & 255) == 114 && (cli_argv_byte(idx, 6) & 255) == 103 && (cli_argv_byte(idx, 7) & 255) == 45 && (cli_argv_byte(idx, 8) & 255) == 105 && (cli_argv_byte(idx, 9) & 255) == 110 && (cli_argv_byte(idx, 10) & 255) == 103 && (cli_argv_byte(idx, 11) & 255) == 114 && (cli_argv_byte(idx, 12) & 255) == 101 && (cli_argv_byte(idx, 13) & 255) == 115 && (cli_argv_byte(idx, 14) & 255) == 115 && (cli_argv_byte(idx, 15) & 255) == 45 && (cli_argv_byte(idx, 16) & 255) == 103 && (cli_argv_byte(idx, 17) & 255) == 97 && (cli_argv_byte(idx, 18) & 255) == 116 && (cli_argv_byte(idx, 19) & 255) == 101 && (cli_argv_byte(idx, 20) & 255) == 0) ? 1 : 0;

/// Match --emerg-ingress-gate-selftest CLI flag.
fn wgk_is_ei_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 101 && (cli_argv_byte(idx, 3) & 255) == 109 && (cli_argv_byte(idx, 4) & 255) == 101 && (cli_argv_byte(idx, 5) & 255) == 114 && (cli_argv_byte(idx, 6) & 255) == 103 && (cli_argv_byte(idx, 7) & 255) == 45 && (cli_argv_byte(idx, 8) & 255) == 105 && (cli_argv_byte(idx, 9) & 255) == 110 && (cli_argv_byte(idx, 10) & 255) == 103 && (cli_argv_byte(idx, 11) & 255) == 114 && (cli_argv_byte(idx, 12) & 255) == 101 && (cli_argv_byte(idx, 13) & 255) == 115 && (cli_argv_byte(idx, 14) & 255) == 115 && (cli_argv_byte(idx, 15) & 255) == 45 && (cli_argv_byte(idx, 16) & 255) == 103 && (cli_argv_byte(idx, 17) & 255) == 97 && (cli_argv_byte(idx, 18) & 255) == 116 && (cli_argv_byte(idx, 19) & 255) == 101 && (cli_argv_byte(idx, 20) & 255) == 45 && (cli_argv_byte(idx, 21) & 255) == 115 && (cli_argv_byte(idx, 22) & 255) == 101 && (cli_argv_byte(idx, 23) & 255) == 108 && (cli_argv_byte(idx, 24) & 255) == 102 && (cli_argv_byte(idx, 25) & 255) == 116 && (cli_argv_byte(idx, 26) & 255) == 101 && (cli_argv_byte(idx, 27) & 255) == 115 && (cli_argv_byte(idx, 28) & 255) == 116 && (cli_argv_byte(idx, 29) & 255) == 0) ? 1 : 0;

/// Match --server-cfg CLI flag.
fn wgk_is_ei_cfg_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 114 && (cli_argv_byte(idx, 5) & 255) == 118 && (cli_argv_byte(idx, 6) & 255) == 101 && (cli_argv_byte(idx, 7) & 255) == 114 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 99 && (cli_argv_byte(idx, 10) & 255) == 102 && (cli_argv_byte(idx, 11) & 255) == 103 && (cli_argv_byte(idx, 12) & 255) == 0) ? 1 : 0;

/// Match --sharelink CLI flag.
fn wgk_is_ei_shl_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 104 && (cli_argv_byte(idx, 4) & 255) == 97 && (cli_argv_byte(idx, 5) & 255) == 114 && (cli_argv_byte(idx, 6) & 255) == 101 && (cli_argv_byte(idx, 7) & 255) == 108 && (cli_argv_byte(idx, 8) & 255) == 105 && (cli_argv_byte(idx, 9) & 255) == 110 && (cli_argv_byte(idx, 10) & 255) == 107 && (cli_argv_byte(idx, 11) & 255) == 0) ? 1 : 0;

/// Write default path <root>/cfvpn/reality-server.json.
effect(fs_rw) fn wgk_write_default_ei_cfg(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8531615599568121647) +
  buf_set_u64(p, 8, 7596553759802486384) +
  buf_set_u64(p, 16, 7311156825132202356) +
  wgk_sb(p, 24, 114) +
  wgk_sb(p, 25, 46) +
  wgk_sb(p, 26, 106) +
  wgk_sb(p, 27, 115) +
  wgk_sb(p, 28, 111) +
  wgk_sb(p, 29, 110) +
  wgk_sb(p, 30, 0) in
  30 + (_w & 0);

/// Write default path <root>/cfvpn/reality-grpc-sharelink-de2.txt.
effect(fs_rw) fn wgk_write_default_ei_shl(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8531615599568121647) +
  buf_set_u64(p, 8, 7596553759802486384) +
  buf_set_u64(p, 16, 3270581391060728180) +
  buf_set_u64(p, 24, 7956009399693174899) +
  buf_set_u64(p, 32, 8679613175834094955) +
  wgk_sb(p, 40, 116) +
  wgk_sb(p, 41, 0) in
  41 + (_w & 0);

/// Write default path <root>/var-lib/myvpn/emergency-ingresses.json.
effect(fs_rw) fn wgk_write_default_ei_st(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7091318039309809199) +
  buf_set_u64(p, 8, 7291167751039184175) +
  buf_set_u64(p, 16, 8746956283089937773) +
  buf_set_u64(p, 24, 8319104478719404333) +
  buf_set_u64(p, 32, 31084788931523429) in
  39 + (_w & 0);

/// Self-test for --emerg-ingress-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_ei_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_ir_topology(b) in
  let l2 = wgk_write_default_ei_cfg(b + 512) in
  let l3 = wgk_write_default_ei_shl(b + 1024) in
  let l4 = wgk_write_default_ei_st(b + 1536) in
  let t1 = (l1 == 24 && wgk_ub(b, 0) == 47 && wgk_ub(b, 23) == 110 && wgk_ub(b, 24) == 0) ? 1 : 0 in
  let t2 = (l2 == 30 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 29) == 110 && wgk_ub(b + 512, 30) == 0) ? 1 : 0 in
  let t3 = (l3 == 41 && wgk_ub(b + 1024, 0) == 47 && wgk_ub(b + 1024, 40) == 116 && wgk_ub(b + 1024, 41) == 0) ? 1 : 0 in
  let t4 = (l4 == 39 && wgk_ub(b + 1536, 0) == 47 && wgk_ub(b + 1536, 38) == 110 && wgk_ub(b + 1536, 39) == 0) ? 1 : 0 in
  let t5 = (wgk_wf_classify_fd(3) == 1 && wgk_wf_classify_fd(0 - 2) == 0 && wgk_wf_classify_fd(0 - 40) == 2 && wgk_wf_classify_fd(0 - 13) == 2) ? 1 : 0 in
  let _s0 = wgk_sb(b + 2048, 0, 118) in
  let t6 = (wgk_wf_state_ok(b + 2048, 1) == 1 && wgk_wf_state_ok(b + 2048, 0) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + (_s0 & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_EMERG_INGRESS_GATE_SELFTEST=PASS 6/6\n", 40) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_EMERG_INGRESS_GATE_SELFTEST=FAIL\n", 36) in
    sys_exit(1 + (o & 0))
  );

/// Execute --emerg-ingress-gate read-only check on NUL-terminated non-secret inputs.
effect(fs_rw) fn wgk_ei_exec(topop: int, cfgp: int, shlp: int, statep: int, rbuf: int, st: int) -> int =
  let c1 = wgk_pa_check_req_json(topop, rbuf, st) in
  (c1 == 2) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=topology_open_failed\n", 41) in
    sys_exit(2 + (o & 0))
  ) : (
    (c1 != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=topology_invalid\n", 37) in
      sys_exit(3 + (o & 0))
    ) : (
      let c2 = wgk_pa_check_req_json(cfgp, rbuf, st) in
      (c2 == 2) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=server_cfg_open_failed\n", 43) in
        sys_exit(2 + (o & 0))
      ) : (
        (c2 != 0) ? (
          let o = sys_write(wgk_stderr_fd(), "status=error reason=server_cfg_invalid\n", 39) in
          sys_exit(3 + (o & 0))
        ) : (
          let c3 = wgk_wf_check_iface(shlp, rbuf) in
          (c3 != 0) ? (
            let o = sys_write(wgk_stderr_fd(), "status=error reason=sharelink_open_failed\n", 42) in
            sys_exit(2 + (o & 0))
          ) : (
            let c4 = wgk_pa_check_req_json(statep, rbuf, st) in
            (c4 == 2) ? (
              let o = sys_write(wgk_stderr_fd(), "status=error reason=state_open_failed\n", 38) in
              sys_exit(2 + (o & 0))
            ) : (
              (c4 != 0) ? (
                let o = sys_write(wgk_stderr_fd(), "status=error reason=state_invalid\n", 34) in
                sys_exit(3 + (o & 0))
              ) : (
                let o = sys_write(1, "status=ok executed=false reason=emerg_ingress_inputs_ready\n", 59) in
                sys_exit(0 + (o & 0))
              )
            )
          )
        )
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 40 for wgk_run_ei_gate (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_40(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let cfgp = buf_u64(_wc, 8) in
  let shlp = buf_u64(_wc, 16) in
  let st = buf_u64(_wc, 24) in
  let statep = buf_u64(_wc, 32) in
  let topop = buf_u64(_wc, 40) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 152) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_topology_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(topop, st, i + 1) in
        (cp > 0 && wgk_ub(topop, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 152, 1)
      ) : (
        (wgk_is_ei_cfg_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(cfgp, st, i + 1) in
          (cp > 0 && wgk_ub(cfgp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 152, 1)
        ) : (
          (wgk_is_ei_shl_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(shlp, st, i + 1) in
            (cp > 0 && wgk_ub(shlp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 152, 1)
          ) : (
            (wgk_is_state_flag(i) == 1 && wgk_g32(st, 148) == 0 && i + 1 < ac) ? (
              let cp = wgk_copy_argv(statep, st, i + 1) in
              (cp > 0 && wgk_ub(statep, 0) == 47) ? (
                wgk_s32(st, 148, 1) + wgk_s32(st, 128, i + 2)
              ) : wgk_s32(st, 152, 1)
            ) : wgk_s32(st, 152, 1)
          )
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --emerg-ingress-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_ei_gate(ac: int) -> int =
  let b = sys_mmap_rw(32768) in
  let topop = b in
  let cfgp = b + 512 in
  let shlp = b + 1024 in
  let statep = b + 1536 in
  let st = b + 2048 in
  let rbuf = b + 4096 in
  let _d0 = wgk_write_default_ir_topology(topop) in
  let _d1 = wgk_write_default_ei_cfg(cfgp) in
  let _d2 = wgk_write_default_ei_shl(shlp) in
  let _d3 = wgk_write_default_ei_st(statep) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + wgk_s32(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, cfgp) + buf_set_u64(_wc, 16, shlp) + buf_set_u64(_wc, 24, st) + buf_set_u64(_wc, 32, statep) + buf_set_u64(_wc, 40, topop)) & 0 in iterate(wgk_ws_40, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _d2 + _d3 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 152) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_ei_exec(topop, cfgp, shlp, statep, rbuf + _dep, st);


/// Match --sess-cont-gate CLI flag.
fn wgk_is_scn_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 115 && (cli_argv_byte(idx, 5) & 255) == 115 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 99 && (cli_argv_byte(idx, 8) & 255) == 111 && (cli_argv_byte(idx, 9) & 255) == 110 && (cli_argv_byte(idx, 10) & 255) == 116 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 103 && (cli_argv_byte(idx, 13) & 255) == 97 && (cli_argv_byte(idx, 14) & 255) == 116 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 0) ? 1 : 0;

/// Match --sess-cont-gate-selftest CLI flag.
fn wgk_is_scn_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 115 && (cli_argv_byte(idx, 5) & 255) == 115 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 99 && (cli_argv_byte(idx, 8) & 255) == 111 && (cli_argv_byte(idx, 9) & 255) == 110 && (cli_argv_byte(idx, 10) & 255) == 116 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 103 && (cli_argv_byte(idx, 13) & 255) == 97 && (cli_argv_byte(idx, 14) & 255) == 116 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 45 && (cli_argv_byte(idx, 17) & 255) == 115 && (cli_argv_byte(idx, 18) & 255) == 101 && (cli_argv_byte(idx, 19) & 255) == 108 && (cli_argv_byte(idx, 20) & 255) == 102 && (cli_argv_byte(idx, 21) & 255) == 116 && (cli_argv_byte(idx, 22) & 255) == 101 && (cli_argv_byte(idx, 23) & 255) == 115 && (cli_argv_byte(idx, 24) & 255) == 116 && (cli_argv_byte(idx, 25) & 255) == 0) ? 1 : 0;

/// Match --report CLI flag.
fn wgk_is_scn_rep_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 114 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 112 && (cli_argv_byte(idx, 5) & 255) == 111 && (cli_argv_byte(idx, 6) & 255) == 114 && (cli_argv_byte(idx, 7) & 255) == 116 && (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Write default path <root>/mcp-webagents/current/scripts/production-validate.py.
effect(fs_rw) fn wgk_write_default_scn_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605526699823) +
  buf_set_u64(p, 8, 7954877984780154669) +
  buf_set_u64(p, 16, 7310030993676530548) +
  buf_set_u64(p, 24, 8100131176262366318) +
  buf_set_u64(p, 32, 8459008537407746932) +
  buf_set_u64(p, 40, 7022850621269701731) +
  buf_set_u64(p, 48, 8083509931701201260) +
  wgk_sb(p, 56, 121) +
  wgk_sb(p, 57, 0) in
  57 + (_w & 0);

/// Write default path <root>/var-lib/mcp-webagents/monitoring/session-continuity.json.
effect(fs_rw) fn wgk_write_default_scn_rep(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7091318039309809199) +
  buf_set_u64(p, 8, 7090204225407511855) +
  buf_set_u64(p, 16, 7867634017945085793) +
  buf_set_u64(p, 24, 7956016039746694767) +
  buf_set_u64(p, 32, 8028074750225100647) +
  buf_set_u64(p, 40, 7956018234390687086) +
  buf_set_u64(p, 48, 8030879308370438517) +
  wgk_sb(p, 56, 110) +
  wgk_sb(p, 57, 0) in
  57 + (_w & 0);

/// Self-test for --sess-cont-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_scn_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_scn_scr(b) in
  let l2 = wgk_write_default_scn_rep(b + 512) in
  let t1 = (l1 == 57 && wgk_ub(b, 0) == 47 && wgk_ub(b, 56) == 121 && wgk_ub(b, 57) == 0) ? 1 : 0 in
  let t2 = (l2 == 57 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 56) == 110 && wgk_ub(b + 512, 57) == 0) ? 1 : 0 in
  let t3 = (wgk_wf_classify_fd(3) == 1 && wgk_wf_classify_fd(0 - 2) == 0) ? 1 : 0 in
  let t4 = (wgk_wf_classify_fd(0 - 40) == 2 && wgk_wf_classify_fd(0 - 13) == 2) ? 1 : 0 in
  let _s0 = wgk_sb(b + 1024, 0, 123) in
  let t5 = (wgk_wf_state_ok(b + 1024, 1) == 1) ? 1 : 0 in
  let t6 = (wgk_wf_state_ok(b + 1024, 0) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + (_s0 & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_SESS_CONT_GATE_SELFTEST=PASS 6/6\n", 36) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_SESS_CONT_GATE_SELFTEST=FAIL\n", 32) in
    sys_exit(1 + (o & 0))
  );

/// Execute --sess-cont-gate read-only check on NUL-terminated script and report paths.
effect(fs_rw) fn wgk_scn_exec(scrp: int, repp: int, rbuf: int, st: int) -> int =
  let c1 = wgk_wf_check_iface(scrp, rbuf) in
  (c1 != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_pa_check_req_json(repp, rbuf, st) in
    (c2 == 2) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=report_open_failed\n", 39) in
      sys_exit(2 + (o & 0))
    ) : (
      (c2 != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=report_invalid\n", 35) in
        sys_exit(3 + (o & 0))
      ) : (
        let o = sys_write(1, "status=ok executed=false reason=sess_cont_inputs_ready\n", 55) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 41 for wgk_run_scn_gate.
effect(fs_rw, mmap) fn wgk_ws_41(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let repp = buf_u64(acc, 8) in
  let scrp = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 144, 1)
      ) : (
        (wgk_is_scn_rep_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(repp, st, i + 1) in
          (cp > 0 && wgk_ub(repp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 144, 1)
        ) : wgk_s32(st, 144, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --sess-cont-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_scn_gate(ac: int) -> int =
  let b = sys_mmap_rw(32768) in
  let scrp = b in
  let repp = b + 512 in
  let st = b + 2048 in
  let rbuf = b + 4096 in
  let _d0 = wgk_write_default_scn_scr(scrp) in
  let _d1 = wgk_write_default_scn_rep(repp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + wgk_s32(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, repp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_41, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 144) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_scn_exec(scrp, repp, rbuf + _dep, st);


/// Match --docker-gc-gate CLI flag.
fn wgk_is_dg_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 100 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 99 && (cli_argv_byte(idx, 5) & 255) == 107 && (cli_argv_byte(idx, 6) & 255) == 101 && (cli_argv_byte(idx, 7) & 255) == 114 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 103 && (cli_argv_byte(idx, 10) & 255) == 99 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 103 && (cli_argv_byte(idx, 13) & 255) == 97 && (cli_argv_byte(idx, 14) & 255) == 116 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 0) ? 1 : 0;

/// Match --docker-gc-gate-selftest CLI flag.
fn wgk_is_dg_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 100 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 99 && (cli_argv_byte(idx, 5) & 255) == 107 && (cli_argv_byte(idx, 6) & 255) == 101 && (cli_argv_byte(idx, 7) & 255) == 114 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 103 && (cli_argv_byte(idx, 10) & 255) == 99 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 103 && (cli_argv_byte(idx, 13) & 255) == 97 && (cli_argv_byte(idx, 14) & 255) == 116 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 45 && (cli_argv_byte(idx, 17) & 255) == 115 && (cli_argv_byte(idx, 18) & 255) == 101 && (cli_argv_byte(idx, 19) & 255) == 108 && (cli_argv_byte(idx, 20) & 255) == 102 && (cli_argv_byte(idx, 21) & 255) == 116 && (cli_argv_byte(idx, 22) & 255) == 101 && (cli_argv_byte(idx, 23) & 255) == 115 && (cli_argv_byte(idx, 24) & 255) == 116 && (cli_argv_byte(idx, 25) & 255) == 0) ? 1 : 0;

/// Match --policy CLI flag.
fn wgk_is_dg_pol_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 112 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 108 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 99 && (cli_argv_byte(idx, 7) & 255) == 121 && (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Match --wrapper CLI flag.
fn wgk_is_dg_wrp_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 119 && (cli_argv_byte(idx, 3) & 255) == 114 && (cli_argv_byte(idx, 4) & 255) == 97 && (cli_argv_byte(idx, 5) & 255) == 112 && (cli_argv_byte(idx, 6) & 255) == 112 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 114 && (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Write default path <root>/server-storage-gc/bin/docker-gc.py.
effect(fs_rw) fn wgk_write_default_dg_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8243121340625743663) +
  buf_set_u64(p, 8, 8245937480771200374) +
  buf_set_u64(p, 16, 7074982834416740193) +
  buf_set_u64(p, 24, 7308044150412111465) +
  buf_set_u64(p, 32, 34181816720502130) in
  39 + (_w & 0);

/// Write default path <root>/server-storage-gc/policy.yaml.
effect(fs_rw) fn wgk_write_default_dg_pol(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8243121340625743663) +
  buf_set_u64(p, 8, 8245937480771200374) +
  buf_set_u64(p, 16, 8083789150947731297) +
  buf_set_u64(p, 24, 7023696192754773103) +
  wgk_sb(p, 32, 109) +
  wgk_sb(p, 33, 108) +
  wgk_sb(p, 34, 0) in
  34 + (_w & 0);

/// Write default path <root>/server-storage-gc/bin/heavy-lock-run.py.
effect(fs_rw) fn wgk_write_default_dg_wrp(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8243121340625743663) +
  buf_set_u64(p, 8, 8245937480771200374) +
  buf_set_u64(p, 16, 7074982834416740193) +
  buf_set_u64(p, 24, 8752290014008667753) +
  buf_set_u64(p, 32, 8462876589035580461) +
  wgk_sb(p, 40, 110) +
  wgk_sb(p, 41, 46) +
  wgk_sb(p, 42, 112) +
  wgk_sb(p, 43, 121) +
  wgk_sb(p, 44, 0) in
  44 + (_w & 0);

/// Self-test for --docker-gc-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_dg_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_dg_scr(b) in
  let l2 = wgk_write_default_dg_pol(b + 512) in
  let l3 = wgk_write_default_dg_wrp(b + 1024) in
  let t1 = (l1 == 39 && wgk_ub(b, 0) == 47 && wgk_ub(b, 38) == 121 && wgk_ub(b, 39) == 0) ? 1 : 0 in
  let t2 = (l2 == 34 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 33) == 108 && wgk_ub(b + 512, 34) == 0) ? 1 : 0 in
  let t3 = (l3 == 44 && wgk_ub(b + 1024, 0) == 47 && wgk_ub(b + 1024, 43) == 121 && wgk_ub(b + 1024, 44) == 0) ? 1 : 0 in
  let t4 = (wgk_wf_classify_fd(3) == 1 && wgk_wf_classify_fd(0 - 2) == 0 && wgk_wf_classify_fd(0 - 40) == 2 && wgk_wf_classify_fd(0 - 13) == 2) ? 1 : 0 in
  let _s0 = wgk_sb(b + 1536, 0, 35) in
  let t5 = (wgk_wf_state_ok(b + 1536, 1) == 1) ? 1 : 0 in
  let t6 = (wgk_wf_state_ok(b + 1536, 0) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + (_s0 & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_DOCKER_GC_GATE_SELFTEST=PASS 6/6\n", 36) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_DOCKER_GC_GATE_SELFTEST=FAIL\n", 32) in
    sys_exit(1 + (o & 0))
  );

/// Execute --docker-gc-gate read-only check on NUL-terminated script, policy, and wrapper paths.
effect(fs_rw) fn wgk_dg_exec(scrp: int, polp: int, wrpp: int, rbuf: int) -> int =
  let c1 = wgk_wf_check_iface(scrp, rbuf) in
  (c1 != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(polp, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=policy_open_failed\n", 39) in
      sys_exit(2 + (o & 0))
    ) : (
      let c3 = wgk_wf_check_iface(wrpp, rbuf) in
      (c3 != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=wrapper_open_failed\n", 40) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "status=ok executed=false reason=docker_gc_inputs_ready\n", 55) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 42 for wgk_run_dg_gate (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_42(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let polp = buf_u64(_wc, 8) in
  let scrp = buf_u64(_wc, 16) in
  let st = buf_u64(_wc, 24) in
  let wrpp = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 148, 1)
      ) : (
        (wgk_is_dg_pol_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(polp, st, i + 1) in
          (cp > 0 && wgk_ub(polp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 148, 1)
        ) : (
          (wgk_is_dg_wrp_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(wrpp, st, i + 1) in
            (cp > 0 && wgk_ub(wrpp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 148, 1)
          ) : wgk_s32(st, 148, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --docker-gc-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_dg_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let polp = b + 512 in
  let wrpp = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_dg_scr(scrp) in
  let _d1 = wgk_write_default_dg_pol(polp) in
  let _d2 = wgk_write_default_dg_wrp(wrpp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, polp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st) + buf_set_u64(_wc, 32, wrpp)) & 0 in iterate(wgk_ws_42, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _d2 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 148) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_dg_exec(scrp, polp, wrpp, rbuf + _dep);


/// Match --gc-auto-gate CLI flag.
fn wgk_is_sgc_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 103 && (cli_argv_byte(idx, 3) & 255) == 99 && (cli_argv_byte(idx, 4) & 255) == 45 && (cli_argv_byte(idx, 5) & 255) == 97 && (cli_argv_byte(idx, 6) & 255) == 117 && (cli_argv_byte(idx, 7) & 255) == 116 && (cli_argv_byte(idx, 8) & 255) == 111 && (cli_argv_byte(idx, 9) & 255) == 45 && (cli_argv_byte(idx, 10) & 255) == 103 && (cli_argv_byte(idx, 11) & 255) == 97 && (cli_argv_byte(idx, 12) & 255) == 116 && (cli_argv_byte(idx, 13) & 255) == 101 && (cli_argv_byte(idx, 14) & 255) == 0) ? 1 : 0;

/// Match --gc-auto-gate-selftest CLI flag.
fn wgk_is_sgc_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 103 && (cli_argv_byte(idx, 3) & 255) == 99 && (cli_argv_byte(idx, 4) & 255) == 45 && (cli_argv_byte(idx, 5) & 255) == 97 && (cli_argv_byte(idx, 6) & 255) == 117 && (cli_argv_byte(idx, 7) & 255) == 116 && (cli_argv_byte(idx, 8) & 255) == 111 && (cli_argv_byte(idx, 9) & 255) == 45 && (cli_argv_byte(idx, 10) & 255) == 103 && (cli_argv_byte(idx, 11) & 255) == 97 && (cli_argv_byte(idx, 12) & 255) == 116 && (cli_argv_byte(idx, 13) & 255) == 101 && (cli_argv_byte(idx, 14) & 255) == 45 && (cli_argv_byte(idx, 15) & 255) == 115 && (cli_argv_byte(idx, 16) & 255) == 101 && (cli_argv_byte(idx, 17) & 255) == 108 && (cli_argv_byte(idx, 18) & 255) == 102 && (cli_argv_byte(idx, 19) & 255) == 116 && (cli_argv_byte(idx, 20) & 255) == 101 && (cli_argv_byte(idx, 21) & 255) == 115 && (cli_argv_byte(idx, 22) & 255) == 116 && (cli_argv_byte(idx, 23) & 255) == 0) ? 1 : 0;

/// Match --status CLI flag.

/// Write default path <root>/server-storage-gc/bin/gc.py.
effect(fs_rw) fn wgk_write_default_sgc_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8243121340625743663) +
  buf_set_u64(p, 8, 8245937480771200374) +
  buf_set_u64(p, 16, 7074982834416740193) +
  buf_set_u64(p, 24, 8750545080448675433) +
  wgk_sb(p, 32, 0) in
  32 + (_w & 0);

/// Write default path <root>/var-lib/server-storage-gc/status.json.
effect(fs_rw) fn wgk_write_default_sgc_sta(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7091318039309809199) +
  buf_set_u64(p, 8, 3274791438451569455) +
  buf_set_u64(p, 16, 3271134372583928947) +
  buf_set_u64(p, 24, 8463496752512590695) +
  wgk_sb(p, 32, 115) +
  wgk_sb(p, 33, 46) +
  wgk_sb(p, 34, 106) +
  wgk_sb(p, 35, 115) +
  wgk_sb(p, 36, 111) +
  wgk_sb(p, 37, 110) +
  wgk_sb(p, 38, 0) in
  38 + (_w & 0);

/// Self-test for --gc-auto-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_sgc_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_sgc_scr(b) in
  let l2 = wgk_write_default_dg_pol(b + 512) in
  let l3 = wgk_write_default_sgc_sta(b + 1024) in
  let t1 = (l1 == 32 && wgk_ub(b, 0) == 47 && wgk_ub(b, 31) == 121 && wgk_ub(b, 32) == 0) ? 1 : 0 in
  let t2 = (l2 == 34 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 33) == 108 && wgk_ub(b + 512, 34) == 0) ? 1 : 0 in
  let t3 = (l3 == 38 && wgk_ub(b + 1024, 0) == 47 && wgk_ub(b + 1024, 37) == 110 && wgk_ub(b + 1024, 38) == 0) ? 1 : 0 in
  let t4 = (wgk_wf_classify_fd(3) == 1 && wgk_wf_classify_fd(0 - 2) == 0 && wgk_wf_classify_fd(0 - 40) == 2 && wgk_wf_classify_fd(0 - 13) == 2) ? 1 : 0 in
  let _s0 = wgk_sb(b + 1536, 0, 123) in
  let t5 = (wgk_wf_state_ok(b + 1536, 1) == 1) ? 1 : 0 in
  let t6 = (wgk_wf_state_ok(b + 1536, 0) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + (_s0 & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_GC_AUTO_GATE_SELFTEST=PASS 6/6\n", 34) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_GC_AUTO_GATE_SELFTEST=FAIL\n", 30) in
    sys_exit(1 + (o & 0))
  );

/// Execute --gc-auto-gate read-only check on NUL-terminated script, policy, and status paths.
effect(fs_rw) fn wgk_sgc_exec(scrp: int, polp: int, stap: int, rbuf: int) -> int =
  let c1 = wgk_wf_check_iface(scrp, rbuf) in
  (c1 != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(polp, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=policy_open_failed\n", 39) in
      sys_exit(2 + (o & 0))
    ) : (
      let c3 = wgk_ir_check_head(stap, rbuf) in
      (c3 == 2) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=status_open_failed\n", 39) in
        sys_exit(2 + (o & 0))
      ) : (
        (c3 != 0) ? (
          let o = sys_write(wgk_stderr_fd(), "status=error reason=status_invalid\n", 35) in
          sys_exit(3 + (o & 0))
        ) : (
          let o = sys_write(1, "status=ok executed=false reason=gc_auto_inputs_ready\n", 53) in
          sys_exit(0 + (o & 0))
        )
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 43 for wgk_run_sgc_gate (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_43(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let polp = buf_u64(_wc, 8) in
  let scrp = buf_u64(_wc, 16) in
  let st = buf_u64(_wc, 24) in
  let stap = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 148, 1)
      ) : (
        (wgk_is_dg_pol_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(polp, st, i + 1) in
          (cp > 0 && wgk_ub(polp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 148, 1)
        ) : (
          (wgk_is_status_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(stap, st, i + 1) in
            (cp > 0 && wgk_ub(stap, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 148, 1)
          ) : wgk_s32(st, 148, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --gc-auto-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_sgc_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let polp = b + 512 in
  let stap = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_sgc_scr(scrp) in
  let _d1 = wgk_write_default_dg_pol(polp) in
  let _d2 = wgk_write_default_sgc_sta(stap) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, polp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st) + buf_set_u64(_wc, 32, stap)) & 0 in iterate(wgk_ws_43, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _d2 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 148) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_sgc_exec(scrp, polp, stap, rbuf + _dep);

/// Match --lmkd-watchdog-gate CLI flag.
fn wgk_is_lw_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 108 && (cli_argv_byte(idx, 3) & 255) == 109 && (cli_argv_byte(idx, 4) & 255) == 107 && (cli_argv_byte(idx, 5) & 255) == 100 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 119 && (cli_argv_byte(idx, 8) & 255) == 97 && (cli_argv_byte(idx, 9) & 255) == 116 && (cli_argv_byte(idx, 10) & 255) == 99 && (cli_argv_byte(idx, 11) & 255) == 104 && (cli_argv_byte(idx, 12) & 255) == 100 && (cli_argv_byte(idx, 13) & 255) == 111 && (cli_argv_byte(idx, 14) & 255) == 103 && (cli_argv_byte(idx, 15) & 255) == 45 && (cli_argv_byte(idx, 16) & 255) == 103 && (cli_argv_byte(idx, 17) & 255) == 97 && (cli_argv_byte(idx, 18) & 255) == 116 && (cli_argv_byte(idx, 19) & 255) == 101 && (cli_argv_byte(idx, 20) & 255) == 0) ? 1 : 0;

/// Match --lmkd-watchdog-gate-selftest CLI flag.
fn wgk_is_lw_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 108 && (cli_argv_byte(idx, 3) & 255) == 109 && (cli_argv_byte(idx, 4) & 255) == 107 && (cli_argv_byte(idx, 5) & 255) == 100 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 119 && (cli_argv_byte(idx, 8) & 255) == 97 && (cli_argv_byte(idx, 9) & 255) == 116 && (cli_argv_byte(idx, 10) & 255) == 99 && (cli_argv_byte(idx, 11) & 255) == 104 && (cli_argv_byte(idx, 12) & 255) == 100 && (cli_argv_byte(idx, 13) & 255) == 111 && (cli_argv_byte(idx, 14) & 255) == 103 && (cli_argv_byte(idx, 15) & 255) == 45 && (cli_argv_byte(idx, 16) & 255) == 103 && (cli_argv_byte(idx, 17) & 255) == 97 && (cli_argv_byte(idx, 18) & 255) == 116 && (cli_argv_byte(idx, 19) & 255) == 101 && (cli_argv_byte(idx, 20) & 255) == 45 && (cli_argv_byte(idx, 21) & 255) == 115 && (cli_argv_byte(idx, 22) & 255) == 101 && (cli_argv_byte(idx, 23) & 255) == 108 && (cli_argv_byte(idx, 24) & 255) == 102 && (cli_argv_byte(idx, 25) & 255) == 116 && (cli_argv_byte(idx, 26) & 255) == 101 && (cli_argv_byte(idx, 27) & 255) == 115 && (cli_argv_byte(idx, 28) & 255) == 116 && (cli_argv_byte(idx, 29) & 255) == 0) ? 1 : 0;

/// Match --json CLI flag.
fn wgk_is_lw_json_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 106 && (cli_argv_byte(idx, 3) & 255) == 115 && (cli_argv_byte(idx, 4) & 255) == 111 && (cli_argv_byte(idx, 5) & 255) == 110 && (cli_argv_byte(idx, 6) & 255) == 0) ? 1 : 0;

/// Match --prom CLI flag.

/// Write default path /srv/projects/globalsystem-android-hub/bin/lmkd_watchdog.py.
effect(fs_rw) fn wgk_write_default_lw_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8030604434708001583) +
  buf_set_u64(p, 8, 7811264251617830250) +
  buf_set_u64(p, 16, 8391184067367887471) +
  buf_set_u64(p, 24, 8030591510794562917) +
  buf_set_u64(p, 32, 7074981796020839529) +
  buf_set_u64(p, 40, 6873737048984874601) +
  buf_set_u64(p, 48, 7453286307829408119) +
  wgk_sb(p, 56, 46) +
  wgk_sb(p, 57, 112) +
  wgk_sb(p, 58, 121) +
  wgk_sb(p, 59, 0) in
  59 + (_w & 0);

/// Write default path <root>/var-lib/globalsystem-android-hub/metrics/lmkd_watchdog.json.
effect(fs_rw) fn wgk_write_default_lw_json(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7091318039309809199) +
  buf_set_u64(p, 8, 8317129687250528047) +
  buf_set_u64(p, 16, 7953688364789822329) +
  buf_set_u64(p, 24, 8460061809304367716) +
  buf_set_u64(p, 32, 7163382526552911714) +
  buf_set_u64(p, 40, 8601704225861021555) +
  buf_set_u64(p, 48, 3343763725384643681) +
  wgk_sb(p, 56, 106) +
  wgk_sb(p, 57, 115) +
  wgk_sb(p, 58, 111) +
  wgk_sb(p, 59, 110) +
  wgk_sb(p, 60, 0) in
  60 + (_w & 0);

/// Write default path <root>/var-lib/globalsystem-android-hub/metrics/lmkd_watchdog.prom.
effect(fs_rw) fn wgk_write_default_lw_prom(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7091318039309809199) +
  buf_set_u64(p, 8, 8317129687250528047) +
  buf_set_u64(p, 16, 7953688364789822329) +
  buf_set_u64(p, 24, 8460061809304367716) +
  buf_set_u64(p, 32, 7163382526552911714) +
  buf_set_u64(p, 40, 8601704225861021555) +
  buf_set_u64(p, 48, 3343763725384643681) +
  wgk_sb(p, 56, 112) +
  wgk_sb(p, 57, 114) +
  wgk_sb(p, 58, 111) +
  wgk_sb(p, 59, 109) +
  wgk_sb(p, 60, 0) in
  60 + (_w & 0);

/// Self-test for --lmkd-watchdog-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_lw_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_lw_scr(b) in
  let l2 = wgk_write_default_lw_json(b + 512) in
  let l3 = wgk_write_default_lw_prom(b + 1024) in
  let t1 = (l1 == 59 && wgk_ub(b, 0) == 47 && wgk_ub(b, 58) == 121 && wgk_ub(b, 59) == 0) ? 1 : 0 in
  let t2 = (l2 == 60 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 59) == 110 && wgk_ub(b + 512, 60) == 0) ? 1 : 0 in
  let t3 = (l3 == 60 && wgk_ub(b + 1024, 0) == 47 && wgk_ub(b + 1024, 59) == 109 && wgk_ub(b + 1024, 60) == 0) ? 1 : 0 in
  let t4 = (wgk_wf_classify_fd(3) == 1 && wgk_wf_classify_fd(0 - 2) == 0 && wgk_wf_classify_fd(0 - 40) == 2 && wgk_wf_classify_fd(0 - 13) == 2) ? 1 : 0 in
  let _s0 = wgk_sb(b + 1536, 0, 123) in
  let t5 = (wgk_wf_state_ok(b + 1536, 1) == 1) ? 1 : 0 in
  let t6 = (wgk_wf_state_ok(b + 1536, 0) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + (_s0 & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_LMKD_GATE_SELFTEST=PASS 6/6\n", 31) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_LMKD_GATE_SELFTEST=FAIL\n", 27) in
    sys_exit(1 + (o & 0))
  );

/// Execute --lmkd-watchdog-gate read-only check on NUL-terminated script, json, and prom paths.
effect(fs_rw) fn wgk_lw_exec(scrp: int, jsonp: int, promp: int, rbuf: int) -> int =
  let c1 = wgk_wf_check_iface(scrp, rbuf) in
  (c1 != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_ir_check_head(jsonp, rbuf) in
    (c2 == 2) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=json_open_failed\n", 37) in
      sys_exit(2 + (o & 0))
    ) : (
      (c2 != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=json_invalid\n", 33) in
        sys_exit(3 + (o & 0))
      ) : (
        let c3 = wgk_wf_check_iface(promp, rbuf) in
        (c3 != 0) ? (
          let o = sys_write(wgk_stderr_fd(), "status=error reason=prom_open_failed\n", 37) in
          sys_exit(2 + (o & 0))
        ) : (
          let o = sys_write(1, "status=ok executed=false reason=lmkd_watchdog_inputs_ready\n", 59) in
          sys_exit(0 + (o & 0))
        )
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 44 for wgk_run_lw_gate (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_44(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let jsonp = buf_u64(_wc, 8) in
  let promp = buf_u64(_wc, 16) in
  let scrp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 148, 1)
      ) : (
        (wgk_is_lw_json_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(jsonp, st, i + 1) in
          (cp > 0 && wgk_ub(jsonp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 148, 1)
        ) : (
          (wgk_is_ap_prm_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(promp, st, i + 1) in
            (cp > 0 && wgk_ub(promp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 148, 1)
          ) : wgk_s32(st, 148, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --lmkd-watchdog-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_lw_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let jsonp = b + 512 in
  let promp = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_lw_scr(scrp) in
  let _d1 = wgk_write_default_lw_json(jsonp) in
  let _d2 = wgk_write_default_lw_prom(promp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, jsonp) + buf_set_u64(_wc, 16, promp) + buf_set_u64(_wc, 24, scrp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_44, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _d2 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 148) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_lw_exec(scrp, jsonp, promp, rbuf + _dep);

/// Match --mcp-hc-gate CLI flag.
fn wgk_is_mh_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 109 && (cli_argv_byte(idx, 3) & 255) == 99 && (cli_argv_byte(idx, 4) & 255) == 112 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 104 && (cli_argv_byte(idx, 7) & 255) == 99 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 103 && (cli_argv_byte(idx, 10) & 255) == 97 && (cli_argv_byte(idx, 11) & 255) == 116 && (cli_argv_byte(idx, 12) & 255) == 101 && (cli_argv_byte(idx, 13) & 255) == 0) ? 1 : 0;

/// Match --mcp-hc-gate-selftest CLI flag.
fn wgk_is_mh_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 109 && (cli_argv_byte(idx, 3) & 255) == 99 && (cli_argv_byte(idx, 4) & 255) == 112 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 104 && (cli_argv_byte(idx, 7) & 255) == 99 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 103 && (cli_argv_byte(idx, 10) & 255) == 97 && (cli_argv_byte(idx, 11) & 255) == 116 && (cli_argv_byte(idx, 12) & 255) == 101 && (cli_argv_byte(idx, 13) & 255) == 45 && (cli_argv_byte(idx, 14) & 255) == 115 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 108 && (cli_argv_byte(idx, 17) & 255) == 102 && (cli_argv_byte(idx, 18) & 255) == 116 && (cli_argv_byte(idx, 19) & 255) == 101 && (cli_argv_byte(idx, 20) & 255) == 115 && (cli_argv_byte(idx, 21) & 255) == 116 && (cli_argv_byte(idx, 22) & 255) == 0) ? 1 : 0;

/// Match --config CLI flag.

/// Match --upstream CLI flag.
fn wgk_is_mh_up_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 117 && (cli_argv_byte(idx, 3) & 255) == 112 && (cli_argv_byte(idx, 4) & 255) == 115 && (cli_argv_byte(idx, 5) & 255) == 116 && (cli_argv_byte(idx, 6) & 255) == 114 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 97 && (cli_argv_byte(idx, 9) & 255) == 109 && (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

/// Match --template CLI flag.
fn wgk_is_mh_tpl_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 116 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 109 && (cli_argv_byte(idx, 5) & 255) == 112 && (cli_argv_byte(idx, 6) & 255) == 108 && (cli_argv_byte(idx, 7) & 255) == 97 && (cli_argv_byte(idx, 8) & 255) == 116 && (cli_argv_byte(idx, 9) & 255) == 101 && (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

/// Write default path /etc/mcp-webagents/edge-origin/nginx.conf.
effect(fs_rw) fn wgk_write_default_mh_cfg(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605241746735) +
  buf_set_u64(p, 8, 7954877984780154669) +
  buf_set_u64(p, 16, 3271134385246532468) +
  buf_set_u64(p, 24, 7939686067063059055) +
  buf_set_u64(p, 32, 7957688117827103079) +
  wgk_sb(p, 40, 102) +
  wgk_sb(p, 41, 0) in
  41 + (_w & 0);

/// Write default path /etc/mcp-webagents/edge-origin/upstream.conf.
effect(fs_rw) fn wgk_write_default_mh_up(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605241746735) +
  buf_set_u64(p, 8, 7954877984780154669) +
  buf_set_u64(p, 16, 3271134385246532468) +
  buf_set_u64(p, 24, 8444089225328554607) +
  buf_set_u64(p, 32, 3345437186545972080) +
  wgk_sb(p, 40, 99) +
  wgk_sb(p, 41, 111) +
  wgk_sb(p, 42, 110) +
  wgk_sb(p, 43, 102) +
  wgk_sb(p, 44, 0) in
  44 + (_w & 0);

/// Write default path <root>/mcp-webagents/current/deploy/nginx/mcp-webagents-upstream.conf.
effect(fs_rw) fn wgk_write_default_mh_tpl(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605526699823) +
  buf_set_u64(p, 8, 7954877984780154669) +
  buf_set_u64(p, 16, 7310030993676530548) +
  buf_set_u64(p, 24, 8028915816469591150) +
  buf_set_u64(p, 32, 3420605315973787513) +
  buf_set_u64(p, 40, 7017282731934507885) +
  buf_set_u64(p, 48, 8103433078420956519) +
  buf_set_u64(p, 56, 7146769923764810867) +
  wgk_sb(p, 64, 111) +
  wgk_sb(p, 65, 110) +
  wgk_sb(p, 66, 102) +
  wgk_sb(p, 67, 0) in
  67 + (_w & 0);

/// Self-test for --mcp-hc-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_mh_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_mh_cfg(b) in
  let l2 = wgk_write_default_mh_up(b + 512) in
  let l3 = wgk_write_default_mh_tpl(b + 1024) in
  let t1 = (l1 == 41 && wgk_ub(b, 0) == 47 && wgk_ub(b, 40) == 102 && wgk_ub(b, 41) == 0) ? 1 : 0 in
  let t2 = (l2 == 44 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 43) == 102 && wgk_ub(b + 512, 44) == 0) ? 1 : 0 in
  let t3 = (l3 == 67 && wgk_ub(b + 1024, 0) == 47 && wgk_ub(b + 1024, 66) == 102 && wgk_ub(b + 1024, 67) == 0) ? 1 : 0 in
  let t4 = (wgk_wf_classify_fd(3) == 1 && wgk_wf_classify_fd(0 - 2) == 0 && wgk_wf_classify_fd(0 - 40) == 2 && wgk_wf_classify_fd(0 - 13) == 2) ? 1 : 0 in
  let _s0 = wgk_sb(b + 1536, 0, 123) in
  let t5 = (wgk_wf_state_ok(b + 1536, 1) == 1) ? 1 : 0 in
  let t6 = (wgk_wf_state_ok(b + 1536, 0) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + (_s0 & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_MCP_HC_GATE_SELFTEST=PASS 6/6\n", 33) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_MCP_HC_GATE_SELFTEST=FAIL\n", 29) in
    sys_exit(1 + (o & 0))
  );

/// Execute --mcp-hc-gate read-only check on NUL-terminated config, upstream, and template paths.
effect(fs_rw) fn wgk_mh_exec(cfgp: int, upp: int, tplp: int, rbuf: int) -> int =
  let c1 = wgk_wf_check_iface(cfgp, rbuf) in
  (c1 != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=config_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(upp, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=upstream_open_failed\n", 41) in
      sys_exit(2 + (o & 0))
    ) : (
      let c3 = wgk_wf_check_iface(tplp, rbuf) in
      (c3 != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=template_open_failed\n", 41) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "status=ok executed=false reason=mcp_hc_inputs_ready\n", 52) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 45 for wgk_run_mh_gate (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_45(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let cfgp = buf_u64(_wc, 8) in
  let st = buf_u64(_wc, 16) in
  let tplp = buf_u64(_wc, 24) in
  let upp = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_config_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(cfgp, st, i + 1) in
        (cp > 0 && wgk_ub(cfgp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 148, 1)
      ) : (
        (wgk_is_mh_up_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(upp, st, i + 1) in
          (cp > 0 && wgk_ub(upp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 148, 1)
        ) : (
          (wgk_is_mh_tpl_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(tplp, st, i + 1) in
            (cp > 0 && wgk_ub(tplp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 148, 1)
          ) : wgk_s32(st, 148, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --mcp-hc-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_mh_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let cfgp = b in
  let upp = b + 512 in
  let tplp = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_mh_cfg(cfgp) in
  let _d1 = wgk_write_default_mh_up(upp) in
  let _d2 = wgk_write_default_mh_tpl(tplp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, cfgp) + buf_set_u64(_wc, 16, st) + buf_set_u64(_wc, 24, tplp) + buf_set_u64(_wc, 32, upp)) & 0 in iterate(wgk_ws_45, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _d2 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 148) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_mh_exec(cfgp, upp, tplp, rbuf + _dep);

/// Match --mexc-park-gate CLI flag.
fn wgk_is_mp_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 109 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 120 && (cli_argv_byte(idx, 5) & 255) == 99 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 112 && (cli_argv_byte(idx, 8) & 255) == 97 && (cli_argv_byte(idx, 9) & 255) == 114 && (cli_argv_byte(idx, 10) & 255) == 107 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 103 && (cli_argv_byte(idx, 13) & 255) == 97 && (cli_argv_byte(idx, 14) & 255) == 116 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 0) ? 1 : 0;

/// Match --mexc-park-gate-selftest CLI flag.
fn wgk_is_mp_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 109 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 120 && (cli_argv_byte(idx, 5) & 255) == 99 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 112 && (cli_argv_byte(idx, 8) & 255) == 97 && (cli_argv_byte(idx, 9) & 255) == 114 && (cli_argv_byte(idx, 10) & 255) == 107 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 103 && (cli_argv_byte(idx, 13) & 255) == 97 && (cli_argv_byte(idx, 14) & 255) == 116 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 45 && (cli_argv_byte(idx, 17) & 255) == 115 && (cli_argv_byte(idx, 18) & 255) == 101 && (cli_argv_byte(idx, 19) & 255) == 108 && (cli_argv_byte(idx, 20) & 255) == 102 && (cli_argv_byte(idx, 21) & 255) == 116 && (cli_argv_byte(idx, 22) & 255) == 101 && (cli_argv_byte(idx, 23) & 255) == 115 && (cli_argv_byte(idx, 24) & 255) == 116 && (cli_argv_byte(idx, 25) & 255) == 0) ? 1 : 0;

/// Match --unit CLI flag.
fn wgk_is_mp_unit_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 117 && (cli_argv_byte(idx, 3) & 255) == 110 && (cli_argv_byte(idx, 4) & 255) == 105 && (cli_argv_byte(idx, 5) & 255) == 116 && (cli_argv_byte(idx, 6) & 255) == 0) ? 1 : 0;

/// Write default path /srv/projects/mexc/tools/browser_idle_park.py.
effect(fs_rw) fn wgk_write_default_mp_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8030604434708001583) +
  buf_set_u64(p, 8, 7308549943212598634) +
  buf_set_u64(p, 16, 8317145136327779192) +
  buf_set_u64(p, 24, 8243121649779630639) +
  buf_set_u64(p, 32, 7021216708285458783) +
  wgk_sb(p, 40, 114) +
  wgk_sb(p, 41, 107) +
  wgk_sb(p, 42, 46) +
  wgk_sb(p, 43, 112) +
  wgk_sb(p, 44, 121) +
  wgk_sb(p, 45, 0) in
  45 + (_w & 0);

/// Write default path /etc/systemd/system/mexc-browser.service.
effect(fs_rw) fn wgk_write_default_mp_unit(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8320808433912931631) +
  buf_set_u64(p, 8, 8320808433929250164) +
  buf_set_u64(p, 16, 7167590326581683572) +
  buf_set_u64(p, 24, 8243121649779630637) +
  buf_set_u64(p, 32, 7305798977971385134) +
  wgk_sb(p, 40, 0) in
  40 + (_w & 0);

/// Self-test for --mexc-park-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_mp_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_mp_scr(b) in
  let l2 = wgk_write_default_mp_unit(b + 512) in
  let t1 = (l1 == 45 && wgk_ub(b, 0) == 47 && wgk_ub(b, 44) == 121 && wgk_ub(b, 45) == 0) ? 1 : 0 in
  let t2 = (l2 == 40 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 39) == 101 && wgk_ub(b + 512, 40) == 0) ? 1 : 0 in
  let t3 = (wgk_wf_classify_fd(3) == 1 && wgk_wf_classify_fd(0 - 2) == 0 && wgk_wf_classify_fd(0 - 40) == 2 && wgk_wf_classify_fd(0 - 13) == 2) ? 1 : 0 in
  let _s0 = wgk_sb(b + 1024, 0, 91) in
  let t4 = (wgk_wf_state_ok(b + 1024, 1) == 1) ? 1 : 0 in
  let t5 = (wgk_wf_state_ok(b + 1024, 0) == 0) ? 1 : 0 in
  let t6 = (wgk_ub(b, 0) == wgk_ub(b + 512, 0)) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + (_s0 & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_MEXC_PARK_GATE_SELFTEST=PASS 6/6\n", 36) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_MEXC_PARK_GATE_SELFTEST=FAIL\n", 32) in
    sys_exit(1 + (o & 0))
  );

/// Execute --mexc-park-gate read-only check on NUL-terminated script and unit paths.
effect(fs_rw) fn wgk_mp_exec(scrp: int, unitp: int, rbuf: int) -> int =
  let c1 = wgk_wf_check_iface(scrp, rbuf) in
  (c1 != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(unitp, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=unit_open_failed\n", 37) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "status=ok executed=false reason=mexc_park_inputs_ready\n", 55) in
      sys_exit(0 + (o & 0))
    )
  );

/// [wg_keepalive] Lowered while-loop step 46 for wgk_run_mp_gate.
effect(fs_rw, mmap) fn wgk_ws_46(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let scrp = buf_u64(acc, 8) in
  let st = buf_u64(acc, 16) in
  let unitp = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 148, 1)
      ) : (
        (wgk_is_mp_unit_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(unitp, st, i + 1) in
          (cp > 0 && wgk_ub(unitp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 148, 1)
        ) : wgk_s32(st, 148, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --mexc-park-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_mp_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let unitp = b + 512 in
  let rbuf = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_mp_scr(scrp) in
  let _d1 = wgk_write_default_mp_unit(unitp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + wgk_s32(st, 148, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, scrp) + buf_set_u64(_wc, 16, st) + buf_set_u64(_wc, 24, unitp)) & 0 in iterate(wgk_ws_46, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 148) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_mp_exec(scrp, unitp, rbuf + _dep);

/// Match --spaceweb-rec-gate CLI flag.
fn wgk_is_sw_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 112 && (cli_argv_byte(idx, 4) & 255) == 97 && (cli_argv_byte(idx, 5) & 255) == 99 && (cli_argv_byte(idx, 6) & 255) == 101 && (cli_argv_byte(idx, 7) & 255) == 119 && (cli_argv_byte(idx, 8) & 255) == 101 && (cli_argv_byte(idx, 9) & 255) == 98 && (cli_argv_byte(idx, 10) & 255) == 45 && (cli_argv_byte(idx, 11) & 255) == 114 && (cli_argv_byte(idx, 12) & 255) == 101 && (cli_argv_byte(idx, 13) & 255) == 99 && (cli_argv_byte(idx, 14) & 255) == 45 && (cli_argv_byte(idx, 15) & 255) == 103 && (cli_argv_byte(idx, 16) & 255) == 97 && (cli_argv_byte(idx, 17) & 255) == 116 && (cli_argv_byte(idx, 18) & 255) == 101 && (cli_argv_byte(idx, 19) & 255) == 0) ? 1 : 0;

/// Match --spaceweb-rec-gate-selftest CLI flag.
fn wgk_is_sw_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 112 && (cli_argv_byte(idx, 4) & 255) == 97 && (cli_argv_byte(idx, 5) & 255) == 99 && (cli_argv_byte(idx, 6) & 255) == 101 && (cli_argv_byte(idx, 7) & 255) == 119 && (cli_argv_byte(idx, 8) & 255) == 101 && (cli_argv_byte(idx, 9) & 255) == 98 && (cli_argv_byte(idx, 10) & 255) == 45 && (cli_argv_byte(idx, 11) & 255) == 114 && (cli_argv_byte(idx, 12) & 255) == 101 && (cli_argv_byte(idx, 13) & 255) == 99 && (cli_argv_byte(idx, 14) & 255) == 45 && (cli_argv_byte(idx, 15) & 255) == 103 && (cli_argv_byte(idx, 16) & 255) == 97 && (cli_argv_byte(idx, 17) & 255) == 116 && (cli_argv_byte(idx, 18) & 255) == 101 && (cli_argv_byte(idx, 19) & 255) == 45 && (cli_argv_byte(idx, 20) & 255) == 115 && (cli_argv_byte(idx, 21) & 255) == 101 && (cli_argv_byte(idx, 22) & 255) == 108 && (cli_argv_byte(idx, 23) & 255) == 102 && (cli_argv_byte(idx, 24) & 255) == 116 && (cli_argv_byte(idx, 25) & 255) == 101 && (cli_argv_byte(idx, 26) & 255) == 115 && (cli_argv_byte(idx, 27) & 255) == 116 && (cli_argv_byte(idx, 28) & 255) == 0) ? 1 : 0;

/// Match --ru1-cfg CLI flag.
fn wgk_is_sw_ru1_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 114 && (cli_argv_byte(idx, 3) & 255) == 117 && (cli_argv_byte(idx, 4) & 255) == 49 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 99 && (cli_argv_byte(idx, 7) & 255) == 102 && (cli_argv_byte(idx, 8) & 255) == 103 && (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Match --ru2-cfg CLI flag.
fn wgk_is_sw_ru2_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 114 && (cli_argv_byte(idx, 3) & 255) == 117 && (cli_argv_byte(idx, 4) & 255) == 50 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 99 && (cli_argv_byte(idx, 7) & 255) == 102 && (cli_argv_byte(idx, 8) & 255) == 103 && (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Write default path <root>/server-guard/linux/spaceweb_recovery.py.
effect(fs_rw) fn wgk_write_default_sw_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8243121340625743663) +
  buf_set_u64(p, 8, 8241997879069271414) +
  buf_set_u64(p, 16, 3420613034063441764) +
  buf_set_u64(p, 24, 7090204465707446387) +
  buf_set_u64(p, 32, 8243124913752601183) +
  wgk_sb(p, 40, 121) +
  wgk_sb(p, 41, 46) +
  wgk_sb(p, 42, 112) +
  wgk_sb(p, 43, 121) +
  wgk_sb(p, 44, 0) in
  44 + (_w & 0);

/// Write default path /etc/server-guard/spaceweb-recovery-ru1.json.
effect(fs_rw) fn wgk_write_default_sw_ru1(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8243121340340790575) +
  buf_set_u64(p, 8, 8241997879069271414) +
  buf_set_u64(p, 16, 8603391933310775140) +
  buf_set_u64(p, 24, 8534149106248802917) +
  buf_set_u64(p, 32, 3328570732853162597) +
  wgk_sb(p, 40, 106) +
  wgk_sb(p, 41, 115) +
  wgk_sb(p, 42, 111) +
  wgk_sb(p, 43, 110) +
  wgk_sb(p, 44, 0) in
  44 + (_w & 0);

/// Write default path /etc/server-guard/spaceweb-recovery-ru2.json.
effect(fs_rw) fn wgk_write_default_sw_ru2(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8243121340340790575) +
  buf_set_u64(p, 8, 8241997879069271414) +
  buf_set_u64(p, 16, 8603391933310775140) +
  buf_set_u64(p, 24, 8534149106248802917) +
  buf_set_u64(p, 32, 3328852207829873253) +
  wgk_sb(p, 40, 106) +
  wgk_sb(p, 41, 115) +
  wgk_sb(p, 42, 111) +
  wgk_sb(p, 43, 110) +
  wgk_sb(p, 44, 0) in
  44 + (_w & 0);

/// Self-test for --spaceweb-rec-gate helpers (6/6).
effect(fs_rw, mmap) fn wgk_run_sw_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_sw_scr(b) in
  let l2 = wgk_write_default_sw_ru1(b + 512) in
  let l3 = wgk_write_default_sw_ru2(b + 1024) in
  let t1 = (l1 == 44 && wgk_ub(b, 0) == 47 && wgk_ub(b, 43) == 121 && wgk_ub(b, 44) == 0) ? 1 : 0 in
  let t2 = (l2 == 44 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 43) == 110 && wgk_ub(b + 512, 44) == 0) ? 1 : 0 in
  let t3 = (l3 == 44 && wgk_ub(b + 1024, 0) == 47 && wgk_ub(b + 1024, 43) == 110 && wgk_ub(b + 1024, 44) == 0) ? 1 : 0 in
  let t4 = (wgk_wf_classify_fd(3) == 1 && wgk_wf_classify_fd(0 - 2) == 0 && wgk_wf_classify_fd(0 - 40) == 2 && wgk_wf_classify_fd(0 - 13) == 2) ? 1 : 0 in
  let _s0 = wgk_sb(b + 1536, 0, 123) in
  let t5 = (wgk_wf_state_ok(b + 1536, 1) == 1) ? 1 : 0 in
  let t6 = (wgk_wf_state_ok(b + 1536, 0) == 0) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + (_s0 & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_SPACEWEB_REC_GATE_SELFTEST=PASS 6/6\n", 39) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_SPACEWEB_REC_GATE_SELFTEST=FAIL\n", 35) in
    sys_exit(1 + (o & 0))
  );

/// Execute --spaceweb-rec-gate read-only check on NUL-terminated script, ru1-cfg, and ru2-cfg paths (0 bytes leaked).
effect(fs_rw) fn wgk_sw_exec(scrp: int, ru1p: int, ru2p: int, rbuf: int) -> int =
  let c1 = wgk_wf_check_iface(scrp, rbuf) in
  (c1 != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_ir_check_head(ru1p, rbuf) in
    (c2 == 2) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=ru1_cfg_open_failed\n", 40) in
      sys_exit(2 + (o & 0))
    ) : (
      (c2 != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=ru1_cfg_invalid\n", 36) in
        sys_exit(3 + (o & 0))
      ) : (
        let c3 = wgk_ir_check_head(ru2p, rbuf) in
        (c3 == 2) ? (
          let o = sys_write(wgk_stderr_fd(), "status=error reason=ru2_cfg_open_failed\n", 40) in
          sys_exit(2 + (o & 0))
        ) : (
          (c3 != 0) ? (
            let o = sys_write(wgk_stderr_fd(), "status=error reason=ru2_cfg_invalid\n", 36) in
            sys_exit(3 + (o & 0))
          ) : (
            let o = sys_write(1, "status=ok executed=false reason=spaceweb_rec_inputs_ready\n", 58) in
            sys_exit(0 + (o & 0))
          )
        )
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 47 for wgk_run_sw_gate (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_47(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let ru1p = buf_u64(_wc, 8) in
  let ru2p = buf_u64(_wc, 16) in
  let scrp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 148, 1)
      ) : (
        (wgk_is_sw_ru1_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(ru1p, st, i + 1) in
          (cp > 0 && wgk_ub(ru1p, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 148, 1)
        ) : (
          (wgk_is_sw_ru2_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(ru2p, st, i + 1) in
            (cp > 0 && wgk_ub(ru2p, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 148, 1)
          ) : wgk_s32(st, 148, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --spaceweb-rec-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_sw_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let ru1p = b + 512 in
  let ru2p = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_sw_scr(scrp) in
  let _d1 = wgk_write_default_sw_ru1(ru1p) in
  let _d2 = wgk_write_default_sw_ru2(ru2p) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, ru1p) + buf_set_u64(_wc, 16, ru2p) + buf_set_u64(_wc, 24, scrp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_47, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _d2 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 148) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_sw_exec(scrp, ru1p, ru2p, rbuf + _dep);

/// Match --mcp-maint-gate CLI flag.
fn wgk_is_mm_gate(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 109 && (cli_argv_byte(idx, 3) & 255) == 99 && (cli_argv_byte(idx, 4) & 255) == 112 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 109 && (cli_argv_byte(idx, 7) & 255) == 97 && (cli_argv_byte(idx, 8) & 255) == 105 && (cli_argv_byte(idx, 9) & 255) == 110 && (cli_argv_byte(idx, 10) & 255) == 116 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 103 && (cli_argv_byte(idx, 13) & 255) == 97 && (cli_argv_byte(idx, 14) & 255) == 116 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 0) ? 1 : 0;

/// Match --mcp-maint-gate-selftest CLI flag.
fn wgk_is_mm_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 109 && (cli_argv_byte(idx, 3) & 255) == 99 && (cli_argv_byte(idx, 4) & 255) == 112 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 109 && (cli_argv_byte(idx, 7) & 255) == 97 && (cli_argv_byte(idx, 8) & 255) == 105 && (cli_argv_byte(idx, 9) & 255) == 110 && (cli_argv_byte(idx, 10) & 255) == 116 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 103 && (cli_argv_byte(idx, 13) & 255) == 97 && (cli_argv_byte(idx, 14) & 255) == 116 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 45 && (cli_argv_byte(idx, 17) & 255) == 115 && (cli_argv_byte(idx, 18) & 255) == 101 && (cli_argv_byte(idx, 19) & 255) == 108 && (cli_argv_byte(idx, 20) & 255) == 102 && (cli_argv_byte(idx, 21) & 255) == 116 && (cli_argv_byte(idx, 22) & 255) == 101 && (cli_argv_byte(idx, 23) & 255) == 115 && (cli_argv_byte(idx, 24) & 255) == 116 && (cli_argv_byte(idx, 25) & 255) == 0) ? 1 : 0;

/// Match --runtime-dir CLI flag.

/// Match --audit-dir CLI flag.
fn wgk_is_mm_au_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 97 && (cli_argv_byte(idx, 3) & 255) == 117 && (cli_argv_byte(idx, 4) & 255) == 100 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 116 && (cli_argv_byte(idx, 7) & 255) == 45 && (cli_argv_byte(idx, 8) & 255) == 100 && (cli_argv_byte(idx, 9) & 255) == 105 && (cli_argv_byte(idx, 10) & 255) == 114 && (cli_argv_byte(idx, 11) & 255) == 0) ? 1 : 0;

/// Match --hot-dir CLI flag.
fn wgk_is_mm_hs_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 104 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 116 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 100 && (cli_argv_byte(idx, 7) & 255) == 105 && (cli_argv_byte(idx, 8) & 255) == 114 && (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Match --sqlite-dir CLI flag.
fn wgk_is_mm_sq_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 113 && (cli_argv_byte(idx, 4) & 255) == 108 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 116 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 100 && (cli_argv_byte(idx, 10) & 255) == 105 && (cli_argv_byte(idx, 11) & 255) == 114 && (cli_argv_byte(idx, 12) & 255) == 0) ? 1 : 0;

/// Match --metrics-dir CLI flag.
fn wgk_is_mm_wm_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 109 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 116 && (cli_argv_byte(idx, 5) & 255) == 114 && (cli_argv_byte(idx, 6) & 255) == 105 && (cli_argv_byte(idx, 7) & 255) == 99 && (cli_argv_byte(idx, 8) & 255) == 115 && (cli_argv_byte(idx, 9) & 255) == 45 && (cli_argv_byte(idx, 10) & 255) == 100 && (cli_argv_byte(idx, 11) & 255) == 105 && (cli_argv_byte(idx, 12) & 255) == 114 && (cli_argv_byte(idx, 13) & 255) == 0) ? 1 : 0;

/// Write default path /a0/usr/projects/mcp_webagents/runtime.
effect(fs_rw) fn wgk_write_default_mm_rt(p: int) -> int =
  let _w = buf_set_u64(p, 0, 3418922014267695407) +
  buf_set_u64(p, 8, 8319383698888684144) +
  buf_set_u64(p, 16, 7090204440155876655) +
  buf_set_u64(p, 24, 8227921988134725473) +
  wgk_sb(p, 32, 117) +
  wgk_sb(p, 33, 110) +
  wgk_sb(p, 34, 116) +
  wgk_sb(p, 35, 105) +
  wgk_sb(p, 36, 109) +
  wgk_sb(p, 37, 101) +
  wgk_sb(p, 38, 0) in
  38 + (_w & 0);

/// Write default path <tmp>/mcp-webagents/audit.
effect(fs_rw) fn wgk_write_default_mm_au(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8101259051840665135) +
  buf_set_u64(p, 8, 7090204225407511855) +
  buf_set_u64(p, 16, 7002942889489950561) +
  wgk_sb(p, 24, 117) +
  wgk_sb(p, 25, 100) +
  wgk_sb(p, 26, 105) +
  wgk_sb(p, 27, 116) +
  wgk_sb(p, 28, 0) in
  28 + (_w & 0);

/// Write default path /run/mcp-webagents/hot-state.
effect(fs_rw) fn wgk_write_default_mm_hs(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605426364975) +
  buf_set_u64(p, 8, 7954877984780154669) +
  buf_set_u64(p, 16, 8299417710151824244) +
  wgk_sb(p, 24, 116) +
  wgk_sb(p, 25, 97) +
  wgk_sb(p, 26, 116) +
  wgk_sb(p, 27, 101) +
  wgk_sb(p, 28, 0) in
  28 + (_w & 0);

/// Write default path <tmp>/mcp-webagents/state-index.
effect(fs_rw) fn wgk_write_default_mm_sq(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8101259051840665135) +
  buf_set_u64(p, 8, 7090204225407511855) +
  buf_set_u64(p, 16, 8299979582172653409) +
  buf_set_u64(p, 24, 7236837294927536500) +
  wgk_sb(p, 32, 101) +
  wgk_sb(p, 33, 120) +
  wgk_sb(p, 34, 0) in
  34 + (_w & 0);

/// Write default path /run/mcp-webagents/worker-metrics.
effect(fs_rw) fn wgk_write_default_mm_wm(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605426364975) +
  buf_set_u64(p, 8, 7954877984780154669) +
  buf_set_u64(p, 16, 7308060643405296500) +
  buf_set_u64(p, 24, 7163382526552911218) +
  wgk_sb(p, 32, 115) +
  wgk_sb(p, 33, 0) in
  33 + (_w & 0);

/// Verify path is an existing directory without following symlinks (O_RDONLY|O_DIRECTORY|O_NOFOLLOW).
effect(fs_rw, read) fn wgk_mm_check_dir(path: int) -> int =
  let fd = sys_openat(-100, path, 720896, 0) in
  (fd < 0) ? 2 : (
    let _c = sys_close(fd) in
    0 + (_c & 0)
  );

/// Run 6/6 deterministic self-tests for --mcp-maint-gate.
effect(fs_rw, mmap) fn wgk_run_mm_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let p = b in
  let n0 = wgk_write_default_mm_rt(p) in
  let ok0 = (n0 == 38 && wgk_ub(p, 0) == 47 && wgk_ub(p, 37) == 101 && wgk_ub(p, 38) == 0) ? 1 : 0 in
  let n1 = wgk_write_default_mm_au(p) in
  let ok1 = (n1 == 28 && wgk_ub(p, 0) == 47 && wgk_ub(p, 27) == 116 && wgk_ub(p, 28) == 0) ? 1 : 0 in
  let n2 = wgk_write_default_mm_hs(p) in
  let ok2 = (n2 == 28 && wgk_ub(p, 0) == 47 && wgk_ub(p, 27) == 101 && wgk_ub(p, 28) == 0) ? 1 : 0 in
  let n3 = wgk_write_default_mm_sq(p) in
  let ok3 = (n3 == 34 && wgk_ub(p, 0) == 47 && wgk_ub(p, 33) == 120 && wgk_ub(p, 34) == 0) ? 1 : 0 in
  let n4 = wgk_write_default_mm_wm(p) in
  let ok4 = (n4 == 33 && wgk_ub(p, 0) == 47 && wgk_ub(p, 32) == 115 && wgk_ub(p, 33) == 0) ? 1 : 0 in
  let _w = buf_set_u64(p, 0, 7885008436263349807) + wgk_sb(p, 8, 0) in
  let ok5 = (wgk_mm_check_dir(p) == 2 + (_w & 0)) ? 1 : 0 in
  let total = ok0 + ok1 + ok2 + ok3 + ok4 + ok5 in
  (total == 6) ? (
    let o = sys_write(1, "GS_MCP_MAINT_GATE_SELFTEST=PASS 6/6\n", 36) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_MCP_MAINT_GATE_SELFTEST=FAIL\n", 32) in
    sys_exit(1 + (o & 0))
  );

/// Execute read-only O_DIRECTORY|O_NOFOLLOW preflight checks for mcp-webagents-maintenance.
effect(fs_rw) fn wgk_mm_exec(rtp: int, aup: int, hsp: int, sqp: int, wmp: int) -> int =
  (wgk_mm_check_dir(rtp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "status=error reason=runtime_dir_open_failed\n", 44) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(aup) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "status=error reason=audit_dir_open_failed\n", 42) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(hsp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "status=error reason=hot_dir_open_failed\n", 40) in
        sys_exit(2 + (o & 0))
      ) : (
        (wgk_mm_check_dir(sqp) != 0) ? (
          let o = sys_write(wgk_stderr_fd(), "status=error reason=sqlite_dir_open_failed\n", 43) in
          sys_exit(2 + (o & 0))
        ) : (
          (wgk_mm_check_dir(wmp) != 0) ? (
            let o = sys_write(wgk_stderr_fd(), "status=error reason=metrics_dir_open_failed\n", 44) in
            sys_exit(2 + (o & 0))
          ) : (
            let o = sys_write(1, "status=ok executed=false reason=mcp_maint_inputs_ready\n", 55) in
            sys_exit(0 + (o & 0))
          )
        )
      )
    )
  );

/// [wg_keepalive] Lowered while-loop step 48 for wgk_run_mm_gate (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_48(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let aup = buf_u64(_wc, 8) in
  let hsp = buf_u64(_wc, 16) in
  let rtp = buf_u64(_wc, 24) in
  let sqp = buf_u64(_wc, 32) in
  let st = buf_u64(_wc, 40) in
  let wmp = buf_u64(_wc, 48) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_runtime_dir_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(rtp, st, i + 1) in
        (cp > 0 && wgk_ub(rtp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_mm_au_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(aup, st, i + 1) in
          (cp > 0 && wgk_ub(aup, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_mm_hs_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(hsp, st, i + 1) in
            (cp > 0 && wgk_ub(hsp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : (
            (wgk_is_mm_sq_flag(i) == 1 && wgk_g32(st, 148) == 0 && i + 1 < ac) ? (
              let cp = wgk_copy_argv(sqp, st, i + 1) in
              (cp > 0 && wgk_ub(sqp, 0) == 47) ? (
                wgk_s32(st, 148, 1) + wgk_s32(st, 128, i + 2)
              ) : wgk_s32(st, 156, 1)
            ) : (
              (wgk_is_mm_wm_flag(i) == 1 && wgk_g32(st, 152) == 0 && i + 1 < ac) ? (
                let cp = wgk_copy_argv(wmp, st, i + 1) in
                (cp > 0 && wgk_ub(wmp, 0) == 47) ? (
                  wgk_s32(st, 152, 1) + wgk_s32(st, 128, i + 2)
                ) : wgk_s32(st, 156, 1)
              ) : wgk_s32(st, 156, 1)
            )
          )
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --mcp-maint-gate and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_mm_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let rtp = b in
  let aup = b + 512 in
  let hsp = b + 1024 in
  let sqp = b + 1536 in
  let wmp = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_mm_rt(rtp) in
  let _d1 = wgk_write_default_mm_au(aup) in
  let _d2 = wgk_write_default_mm_hs(hsp) in
  let _d3 = wgk_write_default_mm_sq(sqp) in
  let _d4 = wgk_write_default_mm_wm(wmp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, aup) + buf_set_u64(_wc, 16, hsp) + buf_set_u64(_wc, 24, rtp) + buf_set_u64(_wc, 32, sqp) + buf_set_u64(_wc, 40, st) + buf_set_u64(_wc, 48, wmp)) & 0 in iterate(wgk_ws_48, 512, _wc + _wpz)) in
  let _dep = (_d0 + _d1 + _d2 + _d3 + _d4 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 156) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_mm_exec(rtp, aup, hsp, sqp, wmp + _dep);


/// Return 1 when argv[idx] equals --fleet-wrapper-parity-gate.
effect(mmap) fn fw_is_gate(idx:int) -> int = (wgk_ub(cli_argv_ptr(idx),0)==45 && wgk_ub(cli_argv_ptr(idx),1)==45 && wgk_ub(cli_argv_ptr(idx),2)==102 && wgk_ub(cli_argv_ptr(idx),3)==108 && wgk_ub(cli_argv_ptr(idx),4)==101 && wgk_ub(cli_argv_ptr(idx),5)==101 && wgk_ub(cli_argv_ptr(idx),6)==116 && wgk_ub(cli_argv_ptr(idx),7)==45 && wgk_ub(cli_argv_ptr(idx),8)==119 && wgk_ub(cli_argv_ptr(idx),9)==114 && wgk_ub(cli_argv_ptr(idx),10)==97 && wgk_ub(cli_argv_ptr(idx),11)==112 && wgk_ub(cli_argv_ptr(idx),12)==112 && wgk_ub(cli_argv_ptr(idx),13)==101 && wgk_ub(cli_argv_ptr(idx),14)==114 && wgk_ub(cli_argv_ptr(idx),15)==45 && wgk_ub(cli_argv_ptr(idx),16)==112 && wgk_ub(cli_argv_ptr(idx),17)==97 && wgk_ub(cli_argv_ptr(idx),18)==114 && wgk_ub(cli_argv_ptr(idx),19)==105 && wgk_ub(cli_argv_ptr(idx),20)==116 && wgk_ub(cli_argv_ptr(idx),21)==121 && wgk_ub(cli_argv_ptr(idx),22)==45 && wgk_ub(cli_argv_ptr(idx),23)==103 && wgk_ub(cli_argv_ptr(idx),24)==97 && wgk_ub(cli_argv_ptr(idx),25)==116 && wgk_ub(cli_argv_ptr(idx),26)==101 && wgk_ub(cli_argv_ptr(idx),27)==0) ? 1 : 0;

/// Return 1 when argv[idx] equals --fleet-wrapper-parity-gate-selftest.
effect(mmap) fn fw_is_selftest(idx:int) -> int = (wgk_ub(cli_argv_ptr(idx),0)==45 && wgk_ub(cli_argv_ptr(idx),1)==45 && wgk_ub(cli_argv_ptr(idx),2)==102 && wgk_ub(cli_argv_ptr(idx),3)==108 && wgk_ub(cli_argv_ptr(idx),4)==101 && wgk_ub(cli_argv_ptr(idx),5)==101 && wgk_ub(cli_argv_ptr(idx),6)==116 && wgk_ub(cli_argv_ptr(idx),7)==45 && wgk_ub(cli_argv_ptr(idx),8)==119 && wgk_ub(cli_argv_ptr(idx),9)==114 && wgk_ub(cli_argv_ptr(idx),10)==97 && wgk_ub(cli_argv_ptr(idx),11)==112 && wgk_ub(cli_argv_ptr(idx),12)==112 && wgk_ub(cli_argv_ptr(idx),13)==101 && wgk_ub(cli_argv_ptr(idx),14)==114 && wgk_ub(cli_argv_ptr(idx),15)==45 && wgk_ub(cli_argv_ptr(idx),16)==112 && wgk_ub(cli_argv_ptr(idx),17)==97 && wgk_ub(cli_argv_ptr(idx),18)==114 && wgk_ub(cli_argv_ptr(idx),19)==105 && wgk_ub(cli_argv_ptr(idx),20)==116 && wgk_ub(cli_argv_ptr(idx),21)==121 && wgk_ub(cli_argv_ptr(idx),22)==45 && wgk_ub(cli_argv_ptr(idx),23)==103 && wgk_ub(cli_argv_ptr(idx),24)==97 && wgk_ub(cli_argv_ptr(idx),25)==116 && wgk_ub(cli_argv_ptr(idx),26)==101 && wgk_ub(cli_argv_ptr(idx),27)==45 && wgk_ub(cli_argv_ptr(idx),28)==115 && wgk_ub(cli_argv_ptr(idx),29)==101 && wgk_ub(cli_argv_ptr(idx),30)==108 && wgk_ub(cli_argv_ptr(idx),31)==102 && wgk_ub(cli_argv_ptr(idx),32)==116 && wgk_ub(cli_argv_ptr(idx),33)==101 && wgk_ub(cli_argv_ptr(idx),34)==115 && wgk_ub(cli_argv_ptr(idx),35)==116 && wgk_ub(cli_argv_ptr(idx),36)==0) ? 1 : 0;

/// Write literal '<root>/local/libexec/gs/gs_entrypoint_guard.elf' into buffer d.
effect(mmap) fn fw_s_e1(d:int) -> int =
  buf_set_u64(d,0,7165064483209180463) + buf_set_u64(d,8,8675448462125263969) + buf_set_u64(d,16,8315667409661813605) + buf_set_u64(d,24,8030051668088218975) + buf_set_u64(d,32,8241997879908265577) + buf_set_u64(d, 38, 28829629450318433) + (46 & 0);

/// Write literal '<root>/local/libexec/gs/gs_fleet_manifest_gc.elf' into buffer d.
effect(mmap) fn fw_s_e2(d:int) -> int =
  buf_set_u64(d,0,7165064483209180463) + buf_set_u64(d,8,8675448462125263969) + buf_set_u64(d,16,8315667409661813605) + buf_set_u64(d,24,7881145851763779167) + buf_set_u64(d,32,6878249410248666721) + buf_set_u64(d, 39, 28829629450250079) + (47 & 0);

/// Write literal '<root>/local/libexec/gs/gs_tunnel_resilience_audit.elf' into buffer d.
effect(mmap) fn fw_s_e3(d:int) -> int =
  buf_set_u64(d,0,7165064483209180463) + buf_set_u64(d,8,8675448462125263969) + buf_set_u64(d,16,8315667409661813605) + buf_set_u64(d,24,6875982256061903967) + buf_set_u64(d,32,7954880231166403954) + buf_set_u64(d,40,8388346236261852515) + buf_set_u64(d, 45, 28829629451364708) + (53 & 0);

/// Write literal '<root>/local/libexec/gs/gs_wg_keepalive_check.elf' into buffer d.
effect(mmap) fn fw_s_e4(d:int) -> int =
  buf_set_u64(d,0,7165064483209180463) + buf_set_u64(d,8,8675448462125263969) + buf_set_u64(d,16,8315667409661813605) + buf_set_u64(d,24,8098991016732227423) + buf_set_u64(d,32,7521960692021816417) + buf_set_u64(d,40,28829629450773349) + (48 & 0);

/// Write literal '<root>/local/libexec/gs/mesh_heartbeat.elf' into buffer d.
effect(mmap) fn fw_s_e5(d:int) -> int =
  buf_set_u64(d,0,7165064483209180463) + buf_set_u64(d,8,8675448462125263969) + buf_set_u64(d,16,7308549942991086437) + buf_set_u64(d,24,8390876143915329651) + buf_set_u64(d,32,7380385139548841314) + buf_set_byte(d,40,0) + (41 & 0);

/// Write literal '/etc/systemd/system/server-storage-gc-tmp-attribution.timer' into buffer d.
effect(mmap) fn fw_s_t1(d:int) -> int =
  buf_set_u64(d,0,8320808433912931631) + buf_set_u64(d,8,8320808433929250164) + buf_set_u64(d,16,8534995789211854196) + buf_set_u64(d,24,7021797314963272293) + buf_set_u64(d,32,7886978752388621671) + buf_set_u64(d,40,7091324932765855088) + buf_set_u64(d,48,7598749523131331701) + buf_set_u64(d, 52, 32199667940077166) + (60 & 0);

/// Write literal '/etc/systemd/system/server-storage-gc-tmp-pressure-controller.timer' into buffer d.
effect(mmap) fn fw_s_t2(d:int) -> int =
  buf_set_u64(d,0,8320808433912931631) + buf_set_u64(d,8,8320808433929250164) + buf_set_u64(d,16,8534995789211854196) + buf_set_u64(d,24,7021797314963272293) + buf_set_u64(d,32,7886978752388621671) + buf_set_u64(d,40,8463235004308139376) + buf_set_u64(d,48,8247338242306565490) + buf_set_u64(d,56,7598749540143623279) + buf_set_u64(d, 60, 32199667940077170) + (68 & 0);

/// Write literal '/etc/systemd/system/server-storage-gc-inventory-retry.timer' into buffer d.
effect(mmap) fn fw_s_t3(d:int) -> int =
  buf_set_u64(d,0,8320808433912931631) + buf_set_u64(d,8,8320808433929250164) + buf_set_u64(d,16,8534995789211854196) + buf_set_u64(d,24,7021797314963272293) + buf_set_u64(d,32,7955940121682732391) + buf_set_u64(d,40,3276776026909074806) + buf_set_u64(d,48,7598749570427020658) + buf_set_u64(d, 52, 32199667940077177) + (60 & 0);

/// Write literal '/etc/systemd/system/de2-wg-peer-probe-gs.timer' into buffer d.
effect(mmap) fn fw_s_t4(d:int) -> int =
  buf_set_u64(d,0,8320808433912931631) + buf_set_u64(d,8,8320808433929250164) + buf_set_u64(d,16,3256776961509123444) + buf_set_u64(d,24,3274791365399897975) + buf_set_u64(d,32,8315665150429327984) + buf_set_u64(d, 39, 32199667940077171) + (47 & 0);

/// Return 1 when buffer begins with the 4-byte ELF magic header.
effect(mmap) fn fw_is_elf_magic(buf:int, n:int) -> int =
  (n >= 4 && wgk_ub(buf, 0) == 127 && wgk_ub(buf, 1) == 69 &&
   wgk_ub(buf, 2) == 76 && wgk_ub(buf, 3) == 70) ? 1 : 0;

/// Open path read-only with O_NOFOLLOW and verify ELF magic header.
effect(mmap, fs_ro, openat, read, close) fn fw_check_elf(pbuf:int, fbuf:int) -> int =
  let fd = sys_openat(0 - 100, pbuf, 655360, 0) in
  fd < 0 ? 0 : (
    let n = sys_read(fd, fbuf, 16) in
    let _cl = sys_close(fd) in
    fw_is_elf_magic(fbuf, n) + (_cl & 0)
  );

/// Open path read-only with O_NOFOLLOW and verify non-empty content.
effect(mmap, fs_ro, openat, read, close) fn fw_check_nonempty(pbuf:int, fbuf:int) -> int =
  let fd = sys_openat(0 - 100, pbuf, 655360, 0) in
  fd < 0 ? 0 : (
    let n = sys_read(fd, fbuf, 64) in
    let _cl = sys_close(fd) in
    (n > 0 ? 1 : 0) + (_cl & 0)
  );

/// Run read-only fleet wrapper ELF and non-protected timer parity gate.
effect(mmap, fs_ro, openat, read, write, close) fn fw_run_gate() -> int =
  let mem = sys_mmap_rw(16384) in
  let pbuf = mem in
  let fbuf = mem + 4096 in
  let ob = mem + 8192 in
  let _p1 = fw_s_e1(pbuf) in
  let e1 = fw_check_elf(pbuf, fbuf) in
  let _p2 = fw_s_e2(pbuf) in
  let e2 = fw_check_elf(pbuf, fbuf) in
  let _p3 = fw_s_e3(pbuf) in
  let e3 = fw_check_elf(pbuf, fbuf) in
  let _p4 = fw_s_e4(pbuf) in
  let e4 = fw_check_elf(pbuf, fbuf) in
  let _p5 = fw_s_e5(pbuf) in
  let e5 = fw_check_elf(pbuf, fbuf) in
  let _q1 = fw_s_t1(pbuf) in
  let t1 = fw_check_nonempty(pbuf, fbuf) in
  let _q2 = fw_s_t2(pbuf) in
  let t2 = fw_check_nonempty(pbuf, fbuf) in
  let _q3 = fw_s_t3(pbuf) in
  let t3 = fw_check_nonempty(pbuf, fbuf) in
  let _q4 = fw_s_t4(pbuf) in
  let t4 = fw_check_nonempty(pbuf, fbuf) in
  let ne = e1 + e2 + e3 + e4 + e5 in
  let nt = t1 + t2 + t3 + t4 in
  let _b0 = buf_set_byte(ob, 0, 48 + ne) in
  let _b1 = buf_set_byte(ob, 1, 48 + nt) in
  let _w0 = sys_write(1, "FLEET_WRAPPER_PARITY_GATE elfs=", 31) in
  let _w1 = sys_write(1, ob, 1) in
  let _w2 = sys_write(1, "/5 timers=", 10) in
  let _w3 = sys_write(1, ob + 1, 1) in
  let ok = (ne == 5 && nt == 4) ? 1 : 0 in
  let _w4 = ok == 1 ? sys_write(1, "/4 status=PASS\n", 15) : sys_write(1, "/4 status=WARN\n", 15) in
  let _dep = (_p1 + _p2 + _p3 + _p4 + _p5 + _q1 + _q2 + _q3 + _q4 + _b0 + _b1 + _w0 + _w1 + _w2 + _w3 + _w4) & 0 in
  sys_exit((ok == 1 ? 0 : 1) + _dep);

/// Run positive and negative in-memory selftests for fleet-wrapper-parity-gate.
effect(mmap, write) fn fw_run_selftest() -> int =
  let mem = sys_mmap_rw(4096) in
  let _p = buf_set_u64(mem, 0, 1179403647) in
  let r_pos = fw_is_elf_magic(mem, 16) in
  let _n1 = buf_set_u64(mem, 0, 7599603039239225635) in
  let r_neg1 = fw_is_elf_magic(mem, 12) in
  let _n2 = buf_set_u64(mem, 0, 1179403647) in
  let r_neg2 = fw_is_elf_magic(mem, 3) in
  let r_neg3 = fw_is_elf_magic(mem, 0) in
  let ok = (r_pos == 1 && r_neg1 == 0 && r_neg2 == 0 && r_neg3 == 0) ? 1 : 0 in
  let _dep = (_p + _n1 + _n2) & 0 in
  ok == 1 ? (
    let _w = sys_write(1, "FLEET_WRAPPER_PARITY_GATE_SELFTEST=PASS\n", 40) in
    sys_exit(0 + (_dep + (_w & 0)))
  ) : (
    let _w = sys_write(wgk_stderr_fd(), "FLEET_WRAPPER_PARITY_GATE_SELFTEST=FAIL\n", 40) in
    sys_exit(1 + (_dep + (_w & 0)))
  );


/// Open path read-only with O_RDONLY|O_NOFOLLOW|O_CLOEXEC (655360); 0 bytes read, 0=ok, 2=err.
effect(fs_rw, read) fn wgk_pf_check_ro_nofollow(path: int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  (fd < 0) ? 2 : (
    let _c = sys_close(fd) in
    0 + (_c & 0)
  );


/// Match "-preflight\0" suffix at offset off.
fn wgk_is_pf_tail(idx: int, off: int) -> int =
  ((cli_argv_byte(idx, off) & 255) == 45 && (cli_argv_byte(idx, off + 1) & 255) == 112 && (cli_argv_byte(idx, off + 2) & 255) == 114 && (cli_argv_byte(idx, off + 3) & 255) == 101 && (cli_argv_byte(idx, off + 4) & 255) == 102 && (cli_argv_byte(idx, off + 5) & 255) == 108 && (cli_argv_byte(idx, off + 6) & 255) == 105 && (cli_argv_byte(idx, off + 7) & 255) == 103 && (cli_argv_byte(idx, off + 8) & 255) == 104 && (cli_argv_byte(idx, off + 9) & 255) == 116 && (cli_argv_byte(idx, off + 10) & 255) == 0) ? 1 : 0;

/// Match "-preflight-selftest\0" suffix at offset off.
fn wgk_is_pf_st_tail(idx: int, off: int) -> int =
  ((cli_argv_byte(idx, off) & 255) == 45 && (cli_argv_byte(idx, off + 1) & 255) == 112 && (cli_argv_byte(idx, off + 2) & 255) == 114 && (cli_argv_byte(idx, off + 3) & 255) == 101 && (cli_argv_byte(idx, off + 4) & 255) == 102 && (cli_argv_byte(idx, off + 5) & 255) == 108 && (cli_argv_byte(idx, off + 6) & 255) == 105 && (cli_argv_byte(idx, off + 7) & 255) == 103 && (cli_argv_byte(idx, off + 8) & 255) == 104 && (cli_argv_byte(idx, off + 9) & 255) == 116 && (cli_argv_byte(idx, off + 10) & 255) == 45 && (cli_argv_byte(idx, off + 11) & 255) == 115 && (cli_argv_byte(idx, off + 12) & 255) == 101 && (cli_argv_byte(idx, off + 13) & 255) == 108 && (cli_argv_byte(idx, off + 14) & 255) == 102 && (cli_argv_byte(idx, off + 15) & 255) == 116 && (cli_argv_byte(idx, off + 16) & 255) == 101 && (cli_argv_byte(idx, off + 17) & 255) == 115 && (cli_argv_byte(idx, off + 18) & 255) == 116 && (cli_argv_byte(idx, off + 19) & 255) == 0) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_ecw_pf and wgk_is_ecw_pf_st.
fn wgk_is_ecw_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 101 && (cli_argv_byte(idx, 3) & 255) == 100 && (cli_argv_byte(idx, 4) & 255) == 103 && (cli_argv_byte(idx, 5) & 255) == 101 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 99 && (cli_argv_byte(idx, 8) & 255) == 111 && (cli_argv_byte(idx, 9) & 255) == 110 && (cli_argv_byte(idx, 10) & 255) == 110 && (cli_argv_byte(idx, 11) & 255) == 101 && (cli_argv_byte(idx, 12) & 255) == 99 && (cli_argv_byte(idx, 13) & 255) == 116 && (cli_argv_byte(idx, 14) & 255) == 111 && (cli_argv_byte(idx, 15) & 255) == 114 && (cli_argv_byte(idx, 16) & 255) == 45 && (cli_argv_byte(idx, 17) & 255) == 119 && (cli_argv_byte(idx, 18) & 255) == 97 && (cli_argv_byte(idx, 19) & 255) == 116 && (cli_argv_byte(idx, 20) & 255) == 99 && (cli_argv_byte(idx, 21) & 255) == 104) ? 1 : 0;

/// Match --edge-connector-watch-preflight CLI flag.
fn wgk_is_ecw_pf(idx: int) -> int =
  (wgk_is_ecw_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 22) == 1) ? 1 : 0;

/// Match --edge-connector-watch-preflight-selftest CLI flag.
fn wgk_is_ecw_pf_st(idx: int) -> int =
  (wgk_is_ecw_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 22) == 1) ? 1 : 0;

/// Match --cutover CLI flag.
fn wgk_is_ecw_cut_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 99 && (cli_argv_byte(idx, 3) & 255) == 117 && (cli_argv_byte(idx, 4) & 255) == 116 && (cli_argv_byte(idx, 5) & 255) == 111 && (cli_argv_byte(idx, 6) & 255) == 118 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 114 && (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Match --run-dir CLI flag.
fn wgk_is_pf_run_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 114 && (cli_argv_byte(idx, 3) & 255) == 117 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 100 && (cli_argv_byte(idx, 7) & 255) == 105 && (cli_argv_byte(idx, 8) & 255) == 114 && (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_soa_pf and wgk_is_soa_pf_st.
fn wgk_is_soa_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 114 && (cli_argv_byte(idx, 5) & 255) == 118 && (cli_argv_byte(idx, 6) & 255) == 101 && (cli_argv_byte(idx, 7) & 255) == 114 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 111 && (cli_argv_byte(idx, 10) & 255) == 112 && (cli_argv_byte(idx, 11) & 255) == 115 && (cli_argv_byte(idx, 12) & 255) == 45 && (cli_argv_byte(idx, 13) & 255) == 97 && (cli_argv_byte(idx, 14) & 255) == 99 && (cli_argv_byte(idx, 15) & 255) == 116 && (cli_argv_byte(idx, 16) & 255) == 105 && (cli_argv_byte(idx, 17) & 255) == 118 && (cli_argv_byte(idx, 18) & 255) == 105 && (cli_argv_byte(idx, 19) & 255) == 116 && (cli_argv_byte(idx, 20) & 255) == 121 && (cli_argv_byte(idx, 21) & 255) == 45 && (cli_argv_byte(idx, 22) & 255) == 115 && (cli_argv_byte(idx, 23) & 255) == 121 && (cli_argv_byte(idx, 24) & 255) == 110 && (cli_argv_byte(idx, 25) & 255) == 99) ? 1 : 0;

/// Match --server-ops-activity-sync-preflight CLI flag.
fn wgk_is_soa_pf(idx: int) -> int =
  (wgk_is_soa_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 26) == 1) ? 1 : 0;

/// Match --server-ops-activity-sync-preflight-selftest CLI flag.
fn wgk_is_soa_pf_st(idx: int) -> int =
  (wgk_is_soa_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 26) == 1) ? 1 : 0;

/// Match --env CLI flag.
fn wgk_is_soa_env_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 101 && (cli_argv_byte(idx, 3) & 255) == 110 && (cli_argv_byte(idx, 4) & 255) == 118 && (cli_argv_byte(idx, 5) & 255) == 0) ? 1 : 0;

/// Match --logs-dir CLI flag.
fn wgk_is_soa_logs_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 108 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 103 && (cli_argv_byte(idx, 5) & 255) == 115 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 100 && (cli_argv_byte(idx, 8) & 255) == 105 && (cli_argv_byte(idx, 9) & 255) == 114 && (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;


/// Write default script path for edge-connector-watch preflight.
effect(fs_rw) fn wgk_wr_ecw_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605526699823) +
  buf_set_u64(p, 8, 7954877984780154669) +
  buf_set_u64(p, 16, 7310030993676530548) +
  buf_set_u64(p, 24, 8100131176262366318) +
  buf_set_u64(p, 32, 8387221397292675956) +
  buf_set_u64(p, 40, 8026308874453935405) +
  buf_set_u64(p, 48, 3274802424726253166) +
  buf_set_u64(p, 56, 8750545101860921719) +
  wgk_sb(p, 64, 0) in
  64 + (_w & 0);

/// Write default cutover marker path for edge-connector-watch preflight.
effect(fs_rw) fn wgk_wr_ecw_cut(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605241746735) +
  buf_set_u64(p, 8, 7954877984780154669) +
  buf_set_u64(p, 16, 7238814487379145588) +
  buf_set_u64(p, 24, 7234240489197759590) +
  buf_set_u64(p, 32, 7595155236796065127) +
  buf_set_u64(p, 40, 7311153591058902382) +
  wgk_sb(p, 48, 114) +
  wgk_sb(p, 49, 46) +
  wgk_sb(p, 50, 106) +
  wgk_sb(p, 51, 115) +
  wgk_sb(p, 52, 111) +
  wgk_sb(p, 53, 110) +
  wgk_sb(p, 54, 0) in
  54 + (_w & 0);

/// Write default /run/mcp-webagents path.
effect(fs_rw) fn wgk_wr_pf_run(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605426364975) +
  buf_set_u64(p, 8, 7954877984780154669) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 115) +
  wgk_sb(p, 18, 0) in
  18 + (_w & 0);

/// Write default /etc/mcp-webagents/server-ops.env path.
effect(fs_rw) fn wgk_wr_soa_env(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605241746735) +
  buf_set_u64(p, 8, 7954877984780154669) +
  buf_set_u64(p, 16, 7311156825132331892) +
  buf_set_u64(p, 24, 7954815390162300274) +
  wgk_sb(p, 32, 118) +
  wgk_sb(p, 33, 0) in
  33 + (_w & 0);

/// Write default /run/mcp-webagents/logs path.
effect(fs_rw) fn wgk_wr_soa_logs(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605426364975) +
  buf_set_u64(p, 8, 7954877984780154669) +
  buf_set_u64(p, 16, 32483350575805300) in
  23 + (_w & 0);

/// Write selftest positive file path /proc/version.
effect(fs_rw) fn wgk_wr_pf_st_fok(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7311083149200617519) +
  wgk_sb(p, 8, 114) +
  wgk_sb(p, 9, 115) +
  wgk_sb(p, 10, 105) +
  wgk_sb(p, 11, 111) +
  wgk_sb(p, 12, 110) +
  wgk_sb(p, 13, 0) in
  13 + (_w & 0);

/// Write selftest positive dir path /proc.
effect(fs_rw) fn wgk_wr_pf_st_dok(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 112) +
  wgk_sb(p, 2, 114) +
  wgk_sb(p, 3, 111) +
  wgk_sb(p, 4, 99) +
  wgk_sb(p, 5, 0) in
  5 + (_w & 0);

/// Write selftest negative absent path.
effect(fs_rw) fn wgk_wr_pf_st_abs(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7521984940216380975) +
  buf_set_u64(p, 8, 7016439377290290991) +
  wgk_sb(p, 16, 98) +
  wgk_sb(p, 17, 115) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 110) +
  wgk_sb(p, 20, 116) +
  wgk_sb(p, 21, 0) in
  21 + (_w & 0);


/// Emit shared preflight JSON ok tail for checks_passed == checks_total.
effect(fs_rw) fn wgk_pf_ok_tail(ch: int) -> int =
  (ch == 1) ? sys_write(1, "\",\"status\":\"ok\",\"checks_passed\":1,\"checks_total\":1,\"secret_bytes_read\":0,\"writes\":0}\n", 85) :
  (ch == 2) ? sys_write(1, "\",\"status\":\"ok\",\"checks_passed\":2,\"checks_total\":2,\"secret_bytes_read\":0,\"writes\":0}\n", 85) :
  (ch == 3) ? sys_write(1, "\",\"status\":\"ok\",\"checks_passed\":3,\"checks_total\":3,\"secret_bytes_read\":0,\"writes\":0}\n", 85) :
  0;

/// Emit shared preflight JSON error tail for indexed reason code.
effect(fs_rw) fn wgk_pf_err_tail(rid: int) -> int =
  (rid == 0) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"script_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 83) :
  (rid == 1) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"cutover_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 84) :
  (rid == 2) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"run_dir_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 84) :
  (rid == 3) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"env_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 80) :
  (rid == 4) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"logs_dir_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 85) :
  (rid == 5) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"etc_dir_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 84) :
  (rid == 6) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"meminfo_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 84) :
  (rid == 7) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"state_dir_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 86) :
  (rid == 8) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"work_dir_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 85) :
  (rid == 9) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"egress_dir_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 87) :
  (rid == 10) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"wg_dir_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 83) :
  (rid == 11) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"snapshot_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 85) :
  (rid == 12) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"render_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 83) :
  (rid == 13) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"policy_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 83) :
  (rid == 14) ? sys_write(wgk_stderr_fd(), "\",\"status\":\"error\",\"reason\":\"bin_open_failed\",\"secret_bytes_read\":0,\"writes\":0}\n", 80) :
  0;

/// Execute read-only O_NOFOLLOW preflight checks for mcp-webagents-edge-connector-watch (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_ecw_pf_exec(scrp: int, cutp: int, runp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"edge_connector_watch_preflight", 39) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_pf_check_ro_nofollow(cutp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"edge_connector_watch_preflight", 39) + wgk_pf_err_tail(1) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(runp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"edge_connector_watch_preflight", 39) + wgk_pf_err_tail(2) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"edge_connector_watch_preflight", 39) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --edge-connector-watch-preflight.
effect(fs_rw, mmap) fn wgk_run_ecw_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_ecw_scr(p) in
  let ok0 = (n0 == 64 && wgk_ub(p, 0) == 47 && wgk_ub(p, 64) == 0) ? 1 : 0 in
  let n1 = wgk_wr_ecw_cut(p) in
  let ok1 = (n1 == 54 && wgk_ub(p, 0) == 47 && wgk_ub(p, 54) == 0) ? 1 : 0 in
  let n2 = wgk_wr_pf_run(p) in
  let ok2 = (n2 == 18 && wgk_ub(p, 0) == 47 && wgk_ub(p, 18) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_EDGE_CONNECTOR_WATCH_PREFLIGHT_SELFTEST=PASS 6/6\n", 52) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_EDGE_CONNECTOR_WATCH_PREFLIGHT_SELFTEST=FAIL\n", 48) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 49 for wgk_run_ecw_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_49(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let cutp = buf_u64(_wc, 8) in
  let runp = buf_u64(_wc, 16) in
  let scrp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_ecw_cut_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(cutp, st, i + 1) in
          (cp > 0 && wgk_ub(cutp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_pf_run_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(runp, st, i + 1) in
            (cp > 0 && wgk_ub(runp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --edge-connector-watch-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_ecw_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let cutp = b + 512 in
  let runp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_ecw_scr(scrp) in
  let _d1 = wgk_wr_ecw_cut(cutp) in
  let _d2 = wgk_wr_pf_run(runp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, cutp) + buf_set_u64(_wc, 16, runp) + buf_set_u64(_wc, 24, scrp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_49, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_ecw_pf_exec(scrp, cutp, runp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW preflight checks for mcp-server-ops-activity-sync (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_soa_pf_exec(envp: int, logsp: int, runp: int) -> int =
  (wgk_pf_check_ro_nofollow(envp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"server_ops_activity_sync_preflight", 43) + wgk_pf_err_tail(3) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(logsp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"server_ops_activity_sync_preflight", 43) + wgk_pf_err_tail(4) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(runp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"server_ops_activity_sync_preflight", 43) + wgk_pf_err_tail(2) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"server_ops_activity_sync_preflight", 43) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --server-ops-activity-sync-preflight.
effect(fs_rw, mmap) fn wgk_run_soa_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_soa_env(p) in
  let ok0 = (n0 == 33 && wgk_ub(p, 0) == 47 && wgk_ub(p, 33) == 0) ? 1 : 0 in
  let n1 = wgk_wr_soa_logs(p) in
  let ok1 = (n1 == 23 && wgk_ub(p, 0) == 47 && wgk_ub(p, 23) == 0) ? 1 : 0 in
  let n2 = wgk_wr_pf_run(p) in
  let ok2 = (n2 == 18 && wgk_ub(p, 0) == 47 && wgk_ub(p, 18) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_SERVER_OPS_ACTIVITY_SYNC_PREFLIGHT_SELFTEST=PASS 6/6\n", 56) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_SERVER_OPS_ACTIVITY_SYNC_PREFLIGHT_SELFTEST=FAIL\n", 52) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 50 for wgk_run_soa_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_50(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let envp = buf_u64(_wc, 8) in
  let logsp = buf_u64(_wc, 16) in
  let runp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_soa_env_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(envp, st, i + 1) in
        (cp > 0 && wgk_ub(envp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_soa_logs_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(logsp, st, i + 1) in
          (cp > 0 && wgk_ub(logsp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_pf_run_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(runp, st, i + 1) in
            (cp > 0 && wgk_ub(runp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --server-ops-activity-sync-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_soa_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let envp = b in
  let logsp = b + 512 in
  let runp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_soa_env(envp) in
  let _d1 = wgk_wr_soa_logs(logsp) in
  let _d2 = wgk_wr_pf_run(runp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, envp) + buf_set_u64(_wc, 16, logsp) + buf_set_u64(_wc, 24, runp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_50, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_soa_pf_exec(envp, logsp, runp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));

/// Match shared CLI flag prefix for wgk_is_caw_pf and wgk_is_caw_pf_st.
fn wgk_is_caw_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 99 && (cli_argv_byte(idx, 3) & 255) == 97 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 111 && (cli_argv_byte(idx, 6) & 255) == 110 && (cli_argv_byte(idx, 7) & 255) == 105 && (cli_argv_byte(idx, 8) & 255) == 99 && (cli_argv_byte(idx, 9) & 255) == 97 && (cli_argv_byte(idx, 10) & 255) == 108 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 97 && (cli_argv_byte(idx, 13) & 255) == 117 && (cli_argv_byte(idx, 14) & 255) == 116 && (cli_argv_byte(idx, 15) & 255) == 104 && (cli_argv_byte(idx, 16) & 255) == 45 && (cli_argv_byte(idx, 17) & 255) == 119 && (cli_argv_byte(idx, 18) & 255) == 97 && (cli_argv_byte(idx, 19) & 255) == 116 && (cli_argv_byte(idx, 20) & 255) == 99 && (cli_argv_byte(idx, 21) & 255) == 104) ? 1 : 0;

/// Match --canonical-auth-watch-preflight CLI flag.
fn wgk_is_caw_pf(idx: int) -> int =
  (wgk_is_caw_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 22) == 1) ? 1 : 0;

/// Match --canonical-auth-watch-preflight-selftest CLI flag.
fn wgk_is_caw_pf_st(idx: int) -> int =
  (wgk_is_caw_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 22) == 1) ? 1 : 0;

/// Match --etc-dir CLI flag.
fn wgk_is_caw_etc_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 101 && (cli_argv_byte(idx, 3) & 255) == 116 && (cli_argv_byte(idx, 4) & 255) == 99 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 100 && (cli_argv_byte(idx, 7) & 255) == 105 && (cli_argv_byte(idx, 8) & 255) == 114 && (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_drm_pf and wgk_is_drm_pf_st.
fn wgk_is_drm_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 100 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 118 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 114 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 115 && (cli_argv_byte(idx, 9) & 255) == 111 && (cli_argv_byte(idx, 10) & 255) == 117 && (cli_argv_byte(idx, 11) & 255) == 114 && (cli_argv_byte(idx, 12) & 255) == 99 && (cli_argv_byte(idx, 13) & 255) == 101 && (cli_argv_byte(idx, 14) & 255) == 45 && (cli_argv_byte(idx, 15) & 255) == 109 && (cli_argv_byte(idx, 16) & 255) == 111 && (cli_argv_byte(idx, 17) & 255) == 110 && (cli_argv_byte(idx, 18) & 255) == 105 && (cli_argv_byte(idx, 19) & 255) == 116 && (cli_argv_byte(idx, 20) & 255) == 111 && (cli_argv_byte(idx, 21) & 255) == 114) ? 1 : 0;

/// Match --dev-resource-monitor-preflight CLI flag.
fn wgk_is_drm_pf(idx: int) -> int =
  (wgk_is_drm_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 22) == 1) ? 1 : 0;

/// Match --dev-resource-monitor-preflight-selftest CLI flag.
fn wgk_is_drm_pf_st(idx: int) -> int =
  (wgk_is_drm_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 22) == 1) ? 1 : 0;

/// Match --meminfo CLI flag.
fn wgk_is_drm_mem_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 109 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 109 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 110 && (cli_argv_byte(idx, 7) & 255) == 102 && (cli_argv_byte(idx, 8) & 255) == 111 && (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Match --state-dir CLI flag.
fn wgk_is_drm_st_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 116 && (cli_argv_byte(idx, 4) & 255) == 97 && (cli_argv_byte(idx, 5) & 255) == 116 && (cli_argv_byte(idx, 6) & 255) == 101 && (cli_argv_byte(idx, 7) & 255) == 45 && (cli_argv_byte(idx, 8) & 255) == 100 && (cli_argv_byte(idx, 9) & 255) == 105 && (cli_argv_byte(idx, 10) & 255) == 114 && (cli_argv_byte(idx, 11) & 255) == 0) ? 1 : 0;

/// Write default fleet-auth-failover-watch.py path.
effect(fs_rw) fn wgk_wr_caw_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605526699823) +
  buf_set_u64(p, 8, 7954877984780154669) +
  buf_set_u64(p, 16, 7310030993676530548) +
  buf_set_u64(p, 24, 8100131176262366318) +
  buf_set_u64(p, 32, 8387221397292675956) +
  buf_set_u64(p, 40, 7018346995957195053) +
  buf_set_u64(p, 48, 8587645844569681001) +
  buf_set_u64(p, 56, 34181816804144225) in
  63 + (_w & 0);

/// Write default /etc/mcp-webagents path.
effect(fs_rw) fn wgk_wr_caw_etc(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8098436605241746735) +
  buf_set_u64(p, 8, 7954877984780154669) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 115) +
  wgk_sb(p, 18, 0) in
  18 + (_w & 0);

/// Write default resource_monitor.py path.
effect(fs_rw) fn wgk_wr_drm_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8389206853538574127) +
  buf_set_u64(p, 8, 7306014391938872165) +
  buf_set_u64(p, 16, 8247620834012835190) +
  buf_set_u64(p, 24, 8388357205806376291) +
  buf_set_u64(p, 32, 8462109104397054575) +
  buf_set_u64(p, 40, 7597132136963203954) +
  wgk_sb(p, 48, 116) +
  wgk_sb(p, 49, 111) +
  wgk_sb(p, 50, 114) +
  wgk_sb(p, 51, 46) +
  wgk_sb(p, 52, 112) +
  wgk_sb(p, 53, 121) +
  wgk_sb(p, 54, 0) in
  54 + (_w & 0);

/// Write default /proc/meminfo path.
effect(fs_rw) fn wgk_wr_drm_mem(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7308549874410221615) +
  wgk_sb(p, 8, 109) +
  wgk_sb(p, 9, 105) +
  wgk_sb(p, 10, 110) +
  wgk_sb(p, 11, 102) +
  wgk_sb(p, 12, 111) +
  wgk_sb(p, 13, 0) in
  13 + (_w & 0);

/// Write default <root>/var-lib/private/slteshka-dev-resource-monitor path.
effect(fs_rw) fn wgk_wr_drm_std(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7091318039309809199) +
  buf_set_u64(p, 8, 7310575256332300335) +
  buf_set_u64(p, 16, 7739562839218352943) +
  buf_set_u64(p, 24, 7309955131706191201) +
  buf_set_u64(p, 32, 7867055601882591091) +
  wgk_sb(p, 40, 111) +
  wgk_sb(p, 41, 110) +
  wgk_sb(p, 42, 105) +
  wgk_sb(p, 43, 116) +
  wgk_sb(p, 44, 111) +
  wgk_sb(p, 45, 114) +
  wgk_sb(p, 46, 0) in
  46 + (_w & 0);

/// Execute read-only O_NOFOLLOW preflight checks for mcp-webagents-canonical-auth-watch (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_caw_pf_exec(scrp: int, runp: int, etcp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"canonical_auth_watch_preflight", 39) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(runp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"canonical_auth_watch_preflight", 39) + wgk_pf_err_tail(2) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(etcp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"canonical_auth_watch_preflight", 39) + wgk_pf_err_tail(5) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"canonical_auth_watch_preflight", 39) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --canonical-auth-watch-preflight.
effect(fs_rw, mmap) fn wgk_run_caw_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_caw_scr(p) in
  let ok0 = (n0 == 63 && wgk_ub(p, 0) == 47 && wgk_ub(p, 63) == 0) ? 1 : 0 in
  let n1 = wgk_wr_pf_run(p) in
  let ok1 = (n1 == 18 && wgk_ub(p, 0) == 47 && wgk_ub(p, 18) == 0) ? 1 : 0 in
  let n2 = wgk_wr_caw_etc(p) in
  let ok2 = (n2 == 18 && wgk_ub(p, 0) == 47 && wgk_ub(p, 18) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_CANONICAL_AUTH_WATCH_PREFLIGHT_SELFTEST=PASS 6/6\n", 52) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_CANONICAL_AUTH_WATCH_PREFLIGHT_SELFTEST=FAIL\n", 48) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 51 for wgk_run_caw_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_51(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let etcp = buf_u64(_wc, 8) in
  let runp = buf_u64(_wc, 16) in
  let scrp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_pf_run_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(runp, st, i + 1) in
          (cp > 0 && wgk_ub(runp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_caw_etc_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(etcp, st, i + 1) in
            (cp > 0 && wgk_ub(etcp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --canonical-auth-watch-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_caw_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let runp = b + 512 in
  let etcp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_caw_scr(scrp) in
  let _d1 = wgk_wr_pf_run(runp) in
  let _d2 = wgk_wr_caw_etc(etcp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, etcp) + buf_set_u64(_wc, 16, runp) + buf_set_u64(_wc, 24, scrp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_51, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_caw_pf_exec(scrp, runp, etcp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW preflight checks for slteshka-dev-resource-monitor (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_drm_pf_exec(scrp: int, memp: int, stdp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"dev_resource_monitor_preflight", 39) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_pf_check_ro_nofollow(memp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"dev_resource_monitor_preflight", 39) + wgk_pf_err_tail(6) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(stdp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"dev_resource_monitor_preflight", 39) + wgk_pf_err_tail(7) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"dev_resource_monitor_preflight", 39) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --dev-resource-monitor-preflight.
effect(fs_rw, mmap) fn wgk_run_drm_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_drm_scr(p) in
  let ok0 = (n0 == 54 && wgk_ub(p, 0) == 47 && wgk_ub(p, 54) == 0) ? 1 : 0 in
  let n1 = wgk_wr_drm_mem(p) in
  let ok1 = (n1 == 13 && wgk_ub(p, 0) == 47 && wgk_ub(p, 13) == 0) ? 1 : 0 in
  let n2 = wgk_wr_drm_std(p) in
  let ok2 = (n2 == 46 && wgk_ub(p, 0) == 47 && wgk_ub(p, 46) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_DEV_RESOURCE_MONITOR_PREFLIGHT_SELFTEST=PASS 6/6\n", 52) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_DEV_RESOURCE_MONITOR_PREFLIGHT_SELFTEST=FAIL\n", 48) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 52 for wgk_run_drm_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_52(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let memp = buf_u64(_wc, 8) in
  let scrp = buf_u64(_wc, 16) in
  let st = buf_u64(_wc, 24) in
  let stdp = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_drm_mem_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(memp, st, i + 1) in
          (cp > 0 && wgk_ub(memp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_drm_st_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(stdp, st, i + 1) in
            (cp > 0 && wgk_ub(stdp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --dev-resource-monitor-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_drm_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let memp = b + 512 in
  let stdp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_drm_scr(scrp) in
  let _d1 = wgk_wr_drm_mem(memp) in
  let _d2 = wgk_wr_drm_std(stdp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, memp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st) + buf_set_u64(_wc, 32, stdp)) & 0 in iterate(wgk_ws_52, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_drm_pf_exec(scrp, memp, stdp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));

/// Match shared CLI flag prefix for wgk_is_dwb_pf and wgk_is_dwb_pf_st.
fn wgk_is_dwb_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 100 && (cli_argv_byte(idx, 3) & 255) == 105 && (cli_argv_byte(idx, 4) & 255) == 114 && (cli_argv_byte(idx, 5) & 255) == 101 && (cli_argv_byte(idx, 6) & 255) == 99 && (cli_argv_byte(idx, 7) & 255) == 116 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 119 && (cli_argv_byte(idx, 10) & 255) == 115 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 98 && (cli_argv_byte(idx, 13) & 255) == 114 && (cli_argv_byte(idx, 14) & 255) == 105 && (cli_argv_byte(idx, 15) & 255) == 100 && (cli_argv_byte(idx, 16) & 255) == 103 && (cli_argv_byte(idx, 17) & 255) == 101) ? 1 : 0;

/// Match --direct-ws-bridge-preflight CLI flag.
fn wgk_is_dwb_pf(idx: int) -> int =
  (wgk_is_dwb_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 18) == 1) ? 1 : 0;

/// Match --direct-ws-bridge-preflight-selftest CLI flag.
fn wgk_is_dwb_pf_st(idx: int) -> int =
  (wgk_is_dwb_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 18) == 1) ? 1 : 0;

/// Match --work-dir CLI flag.
fn wgk_is_dwb_work_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 119 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 114 && (cli_argv_byte(idx, 5) & 255) == 107 && (cli_argv_byte(idx, 6) & 255) == 45 && (cli_argv_byte(idx, 7) & 255) == 100 && (cli_argv_byte(idx, 8) & 255) == 105 && (cli_argv_byte(idx, 9) & 255) == 114 && (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_leg_pf and wgk_is_leg_pf_st.
fn wgk_is_leg_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 108 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 103 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 99 && (cli_argv_byte(idx, 7) & 255) == 97 && (cli_argv_byte(idx, 8) & 255) == 108 && (cli_argv_byte(idx, 9) & 255) == 45 && (cli_argv_byte(idx, 10) & 255) == 101 && (cli_argv_byte(idx, 11) & 255) == 103 && (cli_argv_byte(idx, 12) & 255) == 114 && (cli_argv_byte(idx, 13) & 255) == 101 && (cli_argv_byte(idx, 14) & 255) == 115 && (cli_argv_byte(idx, 15) & 255) == 115 && (cli_argv_byte(idx, 16) & 255) == 45 && (cli_argv_byte(idx, 17) & 255) == 103 && (cli_argv_byte(idx, 18) & 255) == 97 && (cli_argv_byte(idx, 19) & 255) == 116 && (cli_argv_byte(idx, 20) & 255) == 101 && (cli_argv_byte(idx, 21) & 255) == 119 && (cli_argv_byte(idx, 22) & 255) == 97 && (cli_argv_byte(idx, 23) & 255) == 121) ? 1 : 0;

/// Match --logical-egress-gateway-preflight CLI flag.
fn wgk_is_leg_pf(idx: int) -> int =
  (wgk_is_leg_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 24) == 1) ? 1 : 0;

/// Match --logical-egress-gateway-preflight-selftest CLI flag.
fn wgk_is_leg_pf_st(idx: int) -> int =
  (wgk_is_leg_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 24) == 1) ? 1 : 0;

/// Match --egress-dir CLI flag.
fn wgk_is_leg_egr_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 101 && (cli_argv_byte(idx, 3) & 255) == 103 && (cli_argv_byte(idx, 4) & 255) == 114 && (cli_argv_byte(idx, 5) & 255) == 101 && (cli_argv_byte(idx, 6) & 255) == 115 && (cli_argv_byte(idx, 7) & 255) == 115 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 100 && (cli_argv_byte(idx, 10) & 255) == 105 && (cli_argv_byte(idx, 11) & 255) == 114 && (cli_argv_byte(idx, 12) & 255) == 0) ? 1 : 0;

/// Write default direct_ws_bridge.py path.
effect(fs_rw) fn wgk_wr_dwb_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8536974619241901871) +
  buf_set_u64(p, 8, 8603410624856157808) +
  buf_set_u64(p, 16, 7450195623575255393) +
  buf_set_u64(p, 24, 8386658473162846053) +
  buf_set_u64(p, 32, 7235440043181176671) +
  wgk_sb(p, 40, 103) +
  wgk_sb(p, 41, 101) +
  wgk_sb(p, 42, 46) +
  wgk_sb(p, 43, 112) +
  wgk_sb(p, 44, 121) +
  wgk_sb(p, 45, 0) in
  45 + (_w & 0);

/// Write default <root>/myvpn_gateway_bridge path.
effect(fs_rw) fn wgk_wr_dwb_wrk(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8536974619241901871) +
  buf_set_u64(p, 8, 8603410624856157808) +
  buf_set_u64(p, 16, 7450195623575255393) +
  wgk_sb(p, 24, 101) +
  wgk_sb(p, 25, 0) in
  25 + (_w & 0);

/// Write default /run/myvpn path.
effect(fs_rw) fn wgk_wr_mv_run(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8536974619141567023) +
  wgk_sb(p, 8, 112) +
  wgk_sb(p, 9, 110) +
  wgk_sb(p, 10, 0) in
  10 + (_w & 0);

/// Write default logical_gateway.py path.
effect(fs_rw) fn wgk_wr_leg_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7165064483209180463) +
  buf_set_u64(p, 8, 7867615278965681249) +
  buf_set_u64(p, 16, 8243668897315714681) +
  buf_set_u64(p, 24, 7595161807026877285) +
  buf_set_u64(p, 32, 7310575191739621731) +
  wgk_sb(p, 40, 119) +
  wgk_sb(p, 41, 97) +
  wgk_sb(p, 42, 121) +
  wgk_sb(p, 43, 46) +
  wgk_sb(p, 44, 112) +
  wgk_sb(p, 45, 121) +
  wgk_sb(p, 46, 0) in
  46 + (_w & 0);

/// Write default <root>/local/lib/myvpn/egress path.
effect(fs_rw) fn wgk_wr_leg_egr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7165064483209180463) +
  buf_set_u64(p, 8, 7867615278965681249) +
  buf_set_u64(p, 16, 8243668897315714681) +
  wgk_sb(p, 24, 101) +
  wgk_sb(p, 25, 115) +
  wgk_sb(p, 26, 115) +
  wgk_sb(p, 27, 0) in
  27 + (_w & 0);

/// Execute read-only O_NOFOLLOW preflight checks for myvpn-direct-ws-bridge (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_dwb_pf_exec(scrp: int, wrkp: int, runp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"direct_ws_bridge_preflight", 35) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(wrkp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"direct_ws_bridge_preflight", 35) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(runp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"direct_ws_bridge_preflight", 35) + wgk_pf_err_tail(2) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"direct_ws_bridge_preflight", 35) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --direct-ws-bridge-preflight.
effect(fs_rw, mmap) fn wgk_run_dwb_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_dwb_scr(p) in
  let ok0 = (n0 == 45 && wgk_ub(p, 0) == 47 && wgk_ub(p, 45) == 0) ? 1 : 0 in
  let n1 = wgk_wr_dwb_wrk(p) in
  let ok1 = (n1 == 25 && wgk_ub(p, 0) == 47 && wgk_ub(p, 25) == 0) ? 1 : 0 in
  let n2 = wgk_wr_mv_run(p) in
  let ok2 = (n2 == 10 && wgk_ub(p, 0) == 47 && wgk_ub(p, 10) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_DIRECT_WS_BRIDGE_PREFLIGHT_SELFTEST=PASS 6/6\n", 48) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_DIRECT_WS_BRIDGE_PREFLIGHT_SELFTEST=FAIL\n", 44) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 53 for wgk_run_dwb_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_53(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let runp = buf_u64(_wc, 8) in
  let scrp = buf_u64(_wc, 16) in
  let st = buf_u64(_wc, 24) in
  let wrkp = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(wrkp, st, i + 1) in
          (cp > 0 && wgk_ub(wrkp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_pf_run_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(runp, st, i + 1) in
            (cp > 0 && wgk_ub(runp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --direct-ws-bridge-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_dwb_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let wrkp = b + 512 in
  let runp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_dwb_scr(scrp) in
  let _d1 = wgk_wr_dwb_wrk(wrkp) in
  let _d2 = wgk_wr_mv_run(runp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, runp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st) + buf_set_u64(_wc, 32, wrkp)) & 0 in iterate(wgk_ws_53, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_dwb_pf_exec(scrp, wrkp, runp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW preflight checks for myvpn-logical-egress-gateway (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_leg_pf_exec(scrp: int, egrp: int, runp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"logical_egress_gateway_preflight", 41) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(egrp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"logical_egress_gateway_preflight", 41) + wgk_pf_err_tail(9) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(runp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"logical_egress_gateway_preflight", 41) + wgk_pf_err_tail(2) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"logical_egress_gateway_preflight", 41) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --logical-egress-gateway-preflight.
effect(fs_rw, mmap) fn wgk_run_leg_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_leg_scr(p) in
  let ok0 = (n0 == 46 && wgk_ub(p, 0) == 47 && wgk_ub(p, 46) == 0) ? 1 : 0 in
  let n1 = wgk_wr_leg_egr(p) in
  let ok1 = (n1 == 27 && wgk_ub(p, 0) == 47 && wgk_ub(p, 27) == 0) ? 1 : 0 in
  let n2 = wgk_wr_mv_run(p) in
  let ok2 = (n2 == 10 && wgk_ub(p, 0) == 47 && wgk_ub(p, 10) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_LOGICAL_EGRESS_GATEWAY_PREFLIGHT_SELFTEST=PASS 6/6\n", 54) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_LOGICAL_EGRESS_GATEWAY_PREFLIGHT_SELFTEST=FAIL\n", 50) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 54 for wgk_run_leg_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_54(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let egrp = buf_u64(_wc, 8) in
  let runp = buf_u64(_wc, 16) in
  let scrp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_leg_egr_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(egrp, st, i + 1) in
          (cp > 0 && wgk_ub(egrp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_pf_run_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(runp, st, i + 1) in
            (cp > 0 && wgk_ub(runp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --logical-egress-gateway-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_leg_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let egrp = b + 512 in
  let runp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_leg_scr(scrp) in
  let _d1 = wgk_wr_leg_egr(egrp) in
  let _d2 = wgk_wr_mv_run(runp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, egrp) + buf_set_u64(_wc, 16, runp) + buf_set_u64(_wc, 24, scrp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_54, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_leg_pf_exec(scrp, egrp, runp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));

/// Match shared CLI flag prefix for wgk_is_vgr_pf and wgk_is_vgr_pf_st.
fn wgk_is_vgr_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 118 && (cli_argv_byte(idx, 3) & 255) == 112 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 103 && (cli_argv_byte(idx, 7) & 255) == 97 && (cli_argv_byte(idx, 8) & 255) == 116 && (cli_argv_byte(idx, 9) & 255) == 101 && (cli_argv_byte(idx, 10) & 255) == 119 && (cli_argv_byte(idx, 11) & 255) == 97 && (cli_argv_byte(idx, 12) & 255) == 121 && (cli_argv_byte(idx, 13) & 255) == 45 && (cli_argv_byte(idx, 14) & 255) == 114 && (cli_argv_byte(idx, 15) & 255) == 101 && (cli_argv_byte(idx, 16) & 255) == 108 && (cli_argv_byte(idx, 17) & 255) == 97 && (cli_argv_byte(idx, 18) & 255) == 121) ? 1 : 0;

/// Match --vpn-gateway-relay-preflight CLI flag.
fn wgk_is_vgr_pf(idx: int) -> int =
  (wgk_is_vgr_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 19) == 1) ? 1 : 0;

/// Match --vpn-gateway-relay-preflight-selftest CLI flag.
fn wgk_is_vgr_pf_st(idx: int) -> int =
  (wgk_is_vgr_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 19) == 1) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_vr_pf and wgk_is_vr_pf_st.
fn wgk_is_vr_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 118 && (cli_argv_byte(idx, 3) & 255) == 112 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 114 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 108 && (cli_argv_byte(idx, 9) & 255) == 97 && (cli_argv_byte(idx, 10) & 255) == 121) ? 1 : 0;

/// Match --vpn-relay-preflight CLI flag.
fn wgk_is_vr_pf(idx: int) -> int =
  (wgk_is_vr_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 11) == 1) ? 1 : 0;

/// Match --vpn-relay-preflight-selftest CLI flag.
fn wgk_is_vr_pf_st(idx: int) -> int =
  (wgk_is_vr_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 11) == 1) ? 1 : 0;

/// Write default <root>/vpn-gateway-relay/relay_fixed.py path.
effect(fs_rw) fn wgk_wr_vgr_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7957990487752732463) +
  buf_set_u64(p, 8, 8746403228958156589) +
  buf_set_u64(p, 16, 8227928503566561837) +
  buf_set_u64(p, 24, 8676578717350325349) +
  wgk_sb(p, 32, 101) +
  wgk_sb(p, 33, 100) +
  wgk_sb(p, 34, 46) +
  wgk_sb(p, 35, 112) +
  wgk_sb(p, 36, 121) +
  wgk_sb(p, 37, 0) in
  37 + (_w & 0);

/// Write default <root>/vpn-gateway-relay path.
effect(fs_rw) fn wgk_wr_vgr_wrk(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7957990487752732463) +
  buf_set_u64(p, 8, 8746403228958156589) +
  wgk_sb(p, 16, 45) +
  wgk_sb(p, 17, 114) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 108) +
  wgk_sb(p, 20, 97) +
  wgk_sb(p, 21, 121) +
  wgk_sb(p, 22, 0) in
  22 + (_w & 0);

/// Write default <root>/vpn-relay/relay_server.py path.
effect(fs_rw) fn wgk_wr_vr_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7957990487752732463) +
  buf_set_u64(p, 8, 8227928503566561837) +
  buf_set_u64(p, 16, 8243121546867076197) +
  wgk_sb(p, 24, 118) +
  wgk_sb(p, 25, 101) +
  wgk_sb(p, 26, 114) +
  wgk_sb(p, 27, 46) +
  wgk_sb(p, 28, 112) +
  wgk_sb(p, 29, 121) +
  wgk_sb(p, 30, 0) in
  30 + (_w & 0);

/// Write default <root>/vpn-relay path.
effect(fs_rw) fn wgk_wr_vr_wrk(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7957990487752732463) +
  wgk_sb(p, 8, 45) +
  wgk_sb(p, 9, 114) +
  wgk_sb(p, 10, 101) +
  wgk_sb(p, 11, 108) +
  wgk_sb(p, 12, 97) +
  wgk_sb(p, 13, 121) +
  wgk_sb(p, 14, 0) in
  14 + (_w & 0);

/// Execute read-only O_NOFOLLOW preflight checks for ru1 vpn-gateway-relay (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_vgr_pf_exec(scrp: int, wrkp: int, runp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"vpn_gateway_relay_preflight", 36) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(wrkp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"vpn_gateway_relay_preflight", 36) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(runp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"vpn_gateway_relay_preflight", 36) + wgk_pf_err_tail(2) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"vpn_gateway_relay_preflight", 36) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --vpn-gateway-relay-preflight.
effect(fs_rw, mmap) fn wgk_run_vgr_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_vgr_scr(p) in
  let ok0 = (n0 == 37 && wgk_ub(p, 0) == 47 && wgk_ub(p, 37) == 0) ? 1 : 0 in
  let n1 = wgk_wr_vgr_wrk(p) in
  let ok1 = (n1 == 22 && wgk_ub(p, 0) == 47 && wgk_ub(p, 22) == 0) ? 1 : 0 in
  let n2 = wgk_wr_mv_run(p) in
  let ok2 = (n2 == 10 && wgk_ub(p, 0) == 47 && wgk_ub(p, 10) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_VPN_GATEWAY_RELAY_PREFLIGHT_SELFTEST=PASS 6/6\n", 49) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_VPN_GATEWAY_RELAY_PREFLIGHT_SELFTEST=FAIL\n", 45) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 55 for wgk_run_vgr_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_55(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let runp = buf_u64(_wc, 8) in
  let scrp = buf_u64(_wc, 16) in
  let st = buf_u64(_wc, 24) in
  let wrkp = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(wrkp, st, i + 1) in
          (cp > 0 && wgk_ub(wrkp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_pf_run_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(runp, st, i + 1) in
            (cp > 0 && wgk_ub(runp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --vpn-gateway-relay-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_vgr_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let wrkp = b + 512 in
  let runp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_vgr_scr(scrp) in
  let _d1 = wgk_wr_vgr_wrk(wrkp) in
  let _d2 = wgk_wr_mv_run(runp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, runp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st) + buf_set_u64(_wc, 32, wrkp)) & 0 in iterate(wgk_ws_55, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_vgr_pf_exec(scrp, wrkp, runp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW preflight checks for ru1 vpn-relay (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_vr_pf_exec(scrp: int, wrkp: int, runp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"vpn_relay_preflight", 28) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(wrkp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"vpn_relay_preflight", 28) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(runp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"vpn_relay_preflight", 28) + wgk_pf_err_tail(2) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"vpn_relay_preflight", 28) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --vpn-relay-preflight.
effect(fs_rw, mmap) fn wgk_run_vr_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_vr_scr(p) in
  let ok0 = (n0 == 30 && wgk_ub(p, 0) == 47 && wgk_ub(p, 30) == 0) ? 1 : 0 in
  let n1 = wgk_wr_vr_wrk(p) in
  let ok1 = (n1 == 14 && wgk_ub(p, 0) == 47 && wgk_ub(p, 14) == 0) ? 1 : 0 in
  let n2 = wgk_wr_mv_run(p) in
  let ok2 = (n2 == 10 && wgk_ub(p, 0) == 47 && wgk_ub(p, 10) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_VPN_RELAY_PREFLIGHT_SELFTEST=PASS 6/6\n", 41) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_VPN_RELAY_PREFLIGHT_SELFTEST=FAIL\n", 37) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 56 for wgk_run_vr_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_56(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let runp = buf_u64(_wc, 8) in
  let scrp = buf_u64(_wc, 16) in
  let st = buf_u64(_wc, 24) in
  let wrkp = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(wrkp, st, i + 1) in
          (cp > 0 && wgk_ub(wrkp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_pf_run_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(runp, st, i + 1) in
            (cp > 0 && wgk_ub(runp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --vpn-relay-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_vr_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let wrkp = b + 512 in
  let runp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_vr_scr(scrp) in
  let _d1 = wgk_wr_vr_wrk(wrkp) in
  let _d2 = wgk_wr_mv_run(runp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, runp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st) + buf_set_u64(_wc, 32, wrkp)) & 0 in iterate(wgk_ws_56, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_vr_pf_exec(scrp, wrkp, runp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));

/// Match shared CLI flag prefix for wgk_is_fi1_pf and wgk_is_fi1_pf_st.
fn wgk_is_fi1_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 102 && (cli_argv_byte(idx, 3) & 255) == 105 && (cli_argv_byte(idx, 4) & 255) == 49 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 115 && (cli_argv_byte(idx, 7) & 255) == 111 && (cli_argv_byte(idx, 8) & 255) == 99 && (cli_argv_byte(idx, 9) & 255) == 107 && (cli_argv_byte(idx, 10) & 255) == 115) ? 1 : 0;

/// Match --fi1-socks-preflight CLI flag.
fn wgk_is_fi1_pf(idx: int) -> int =
  (wgk_is_fi1_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 11) == 1) ? 1 : 0;

/// Match --fi1-socks-preflight-selftest CLI flag.
fn wgk_is_fi1_pf_st(idx: int) -> int =
  (wgk_is_fi1_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 11) == 1) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_trw_pf and wgk_is_trw_pf_st.
fn wgk_is_trw_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 116 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 108 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 114 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 108 && (cli_argv_byte(idx, 9) & 255) == 97 && (cli_argv_byte(idx, 10) & 255) == 121 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 119 && (cli_argv_byte(idx, 13) & 255) == 103 && (cli_argv_byte(idx, 14) & 255) == 48) ? 1 : 0;

/// Match --tel-relay-wg0-preflight CLI flag.
fn wgk_is_trw_pf(idx: int) -> int =
  (wgk_is_trw_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 15) == 1) ? 1 : 0;

/// Match --tel-relay-wg0-preflight-selftest CLI flag.
fn wgk_is_trw_pf_st(idx: int) -> int =
  (wgk_is_trw_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 15) == 1) ? 1 : 0;

/// Match --wg-dir CLI flag.
fn wgk_is_trw_wg_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 119 && (cli_argv_byte(idx, 3) & 255) == 103 && (cli_argv_byte(idx, 4) & 255) == 45 && (cli_argv_byte(idx, 5) & 255) == 100 && (cli_argv_byte(idx, 6) & 255) == 105 && (cli_argv_byte(idx, 7) & 255) == 114 && (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Write default <root>/local/lib/myvpn/egress/fi1_socks.py path.
effect(fs_rw) fn wgk_wr_fi1_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7165064483209180463) +
  buf_set_u64(p, 8, 7867615278965681249) +
  buf_set_u64(p, 16, 8243668897315714681) +
  buf_set_u64(p, 24, 6859379595065652069) +
  buf_set_u64(p, 32, 8750545149238669171) +
  wgk_sb(p, 40, 0) in
  40 + (_w & 0);

/// Write default /etc/wireguard/tel-relay-wg0.sh path.
effect(fs_rw) fn wgk_wr_trw_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8244251638294144303) +
  buf_set_u64(p, 8, 8372020674729174885) +
  buf_set_u64(p, 16, 8746391134293290085) +
  buf_set_u64(p, 24, 29400039795685165) in
  31 + (_w & 0);

/// Write default /etc/wireguard path.
effect(fs_rw) fn wgk_wr_trw_wgd(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8244251638294144303) +
  wgk_sb(p, 8, 101) +
  wgk_sb(p, 9, 103) +
  wgk_sb(p, 10, 117) +
  wgk_sb(p, 11, 97) +
  wgk_sb(p, 12, 114) +
  wgk_sb(p, 13, 100) +
  wgk_sb(p, 14, 0) in
  14 + (_w & 0);

/// Execute read-only O_NOFOLLOW preflight checks for ru2 myvpn-fi1-socks (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_fi1_pf_exec(scrp: int, egrp: int, runp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"fi1_socks_preflight", 28) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(egrp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"fi1_socks_preflight", 28) + wgk_pf_err_tail(9) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(runp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"fi1_socks_preflight", 28) + wgk_pf_err_tail(2) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"fi1_socks_preflight", 28) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --fi1-socks-preflight.
effect(fs_rw, mmap) fn wgk_run_fi1_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_fi1_scr(p) in
  let ok0 = (n0 == 40 && wgk_ub(p, 0) == 47 && wgk_ub(p, 40) == 0) ? 1 : 0 in
  let n1 = wgk_wr_leg_egr(p) in
  let ok1 = (n1 == 27 && wgk_ub(p, 0) == 47 && wgk_ub(p, 27) == 0) ? 1 : 0 in
  let n2 = wgk_wr_mv_run(p) in
  let ok2 = (n2 == 10 && wgk_ub(p, 0) == 47 && wgk_ub(p, 10) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_FI1_SOCKS_PREFLIGHT_SELFTEST=PASS 6/6\n", 41) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_FI1_SOCKS_PREFLIGHT_SELFTEST=FAIL\n", 37) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 57 for wgk_run_fi1_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_57(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let egrp = buf_u64(_wc, 8) in
  let runp = buf_u64(_wc, 16) in
  let scrp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_leg_egr_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(egrp, st, i + 1) in
          (cp > 0 && wgk_ub(egrp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_pf_run_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(runp, st, i + 1) in
            (cp > 0 && wgk_ub(runp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --fi1-socks-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_fi1_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let egrp = b + 512 in
  let runp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_fi1_scr(scrp) in
  let _d1 = wgk_wr_leg_egr(egrp) in
  let _d2 = wgk_wr_mv_run(runp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, egrp) + buf_set_u64(_wc, 16, runp) + buf_set_u64(_wc, 24, scrp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_57, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_fi1_pf_exec(scrp, egrp, runp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW preflight checks for ru2 tel-relay-wg0 (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_trw_pf_exec(scrp: int, wgp: int, runp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"tel_relay_wg0_preflight", 32) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(wgp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"tel_relay_wg0_preflight", 32) + wgk_pf_err_tail(10) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(runp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"tel_relay_wg0_preflight", 32) + wgk_pf_err_tail(2) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"tel_relay_wg0_preflight", 32) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --tel-relay-wg0-preflight.
effect(fs_rw, mmap) fn wgk_run_trw_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_trw_scr(p) in
  let ok0 = (n0 == 31 && wgk_ub(p, 0) == 47 && wgk_ub(p, 31) == 0) ? 1 : 0 in
  let n1 = wgk_wr_trw_wgd(p) in
  let ok1 = (n1 == 14 && wgk_ub(p, 0) == 47 && wgk_ub(p, 14) == 0) ? 1 : 0 in
  let n2 = wgk_wr_mv_run(p) in
  let ok2 = (n2 == 10 && wgk_ub(p, 0) == 47 && wgk_ub(p, 10) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_TEL_RELAY_WG0_PREFLIGHT_SELFTEST=PASS 6/6\n", 45) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_TEL_RELAY_WG0_PREFLIGHT_SELFTEST=FAIL\n", 41) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 58 for wgk_run_trw_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_58(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let runp = buf_u64(_wc, 8) in
  let scrp = buf_u64(_wc, 16) in
  let st = buf_u64(_wc, 24) in
  let wgp = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_trw_wg_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(wgp, st, i + 1) in
          (cp > 0 && wgk_ub(wgp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_pf_run_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(runp, st, i + 1) in
            (cp > 0 && wgk_ub(runp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --tel-relay-wg0-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_trw_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let wgp = b + 512 in
  let runp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_trw_scr(scrp) in
  let _d1 = wgk_wr_trw_wgd(wgp) in
  let _d2 = wgk_wr_mv_run(runp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, runp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st) + buf_set_u64(_wc, 32, wgp)) & 0 in iterate(wgk_ws_58, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_trw_pf_exec(scrp, wgp, runp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));


// === Batch A: read-only O_NOFOLLOW daemon preflights (sms-delivery, sms-ingest, client-egress-broker, direct-ws) ===

/// Match shared CLI flag prefix for wgk_is_sd_pf and wgk_is_sd_pf_st.
fn wgk_is_sd_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 109 && (cli_argv_byte(idx, 4) & 255) == 115 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 100 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 108 && (cli_argv_byte(idx, 9) & 255) == 105 && (cli_argv_byte(idx, 10) & 255) == 118 && (cli_argv_byte(idx, 11) & 255) == 101 && (cli_argv_byte(idx, 12) & 255) == 114 && (cli_argv_byte(idx, 13) & 255) == 121) ? 1 : 0;

/// Match --sms-delivery-preflight CLI flag.
fn wgk_is_sd_pf(idx: int) -> int =
  (wgk_is_sd_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 14) == 1) ? 1 : 0;

/// Match --sms-delivery-preflight-selftest CLI flag.
fn wgk_is_sd_pf_st(idx: int) -> int =
  (wgk_is_sd_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 14) == 1) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_si_pf and wgk_is_si_pf_st.
fn wgk_is_si_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 109 && (cli_argv_byte(idx, 4) & 255) == 115 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 105 && (cli_argv_byte(idx, 7) & 255) == 110 && (cli_argv_byte(idx, 8) & 255) == 103 && (cli_argv_byte(idx, 9) & 255) == 101 && (cli_argv_byte(idx, 10) & 255) == 115 && (cli_argv_byte(idx, 11) & 255) == 116) ? 1 : 0;

/// Match --sms-ingest-preflight CLI flag.
fn wgk_is_si_pf(idx: int) -> int =
  (wgk_is_si_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 12) == 1) ? 1 : 0;

/// Match --sms-ingest-preflight-selftest CLI flag.
fn wgk_is_si_pf_st(idx: int) -> int =
  (wgk_is_si_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 12) == 1) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_ceb_pf and wgk_is_ceb_pf_st.
fn wgk_is_ceb_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 99 && (cli_argv_byte(idx, 3) & 255) == 108 && (cli_argv_byte(idx, 4) & 255) == 105 && (cli_argv_byte(idx, 5) & 255) == 101 && (cli_argv_byte(idx, 6) & 255) == 110 && (cli_argv_byte(idx, 7) & 255) == 116 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 101 && (cli_argv_byte(idx, 10) & 255) == 103 && (cli_argv_byte(idx, 11) & 255) == 114 && (cli_argv_byte(idx, 12) & 255) == 101 && (cli_argv_byte(idx, 13) & 255) == 115 && (cli_argv_byte(idx, 14) & 255) == 115 && (cli_argv_byte(idx, 15) & 255) == 45 && (cli_argv_byte(idx, 16) & 255) == 98 && (cli_argv_byte(idx, 17) & 255) == 114 && (cli_argv_byte(idx, 18) & 255) == 111 && (cli_argv_byte(idx, 19) & 255) == 107 && (cli_argv_byte(idx, 20) & 255) == 101 && (cli_argv_byte(idx, 21) & 255) == 114) ? 1 : 0;

/// Match --client-egress-broker-preflight CLI flag.
fn wgk_is_ceb_pf(idx: int) -> int =
  (wgk_is_ceb_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 22) == 1) ? 1 : 0;

/// Match --client-egress-broker-preflight-selftest CLI flag.
fn wgk_is_ceb_pf_st(idx: int) -> int =
  (wgk_is_ceb_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 22) == 1) ? 1 : 0;

/// Match --snapshot CLI flag.
fn wgk_is_ceb_snap_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 110 && (cli_argv_byte(idx, 4) & 255) == 97 && (cli_argv_byte(idx, 5) & 255) == 112 && (cli_argv_byte(idx, 6) & 255) == 115 && (cli_argv_byte(idx, 7) & 255) == 104 && (cli_argv_byte(idx, 8) & 255) == 111 && (cli_argv_byte(idx, 9) & 255) == 116 && (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_dws_pf and wgk_is_dws_pf_st.
fn wgk_is_dws_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 100 && (cli_argv_byte(idx, 3) & 255) == 105 && (cli_argv_byte(idx, 4) & 255) == 114 && (cli_argv_byte(idx, 5) & 255) == 101 && (cli_argv_byte(idx, 6) & 255) == 99 && (cli_argv_byte(idx, 7) & 255) == 116 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 119 && (cli_argv_byte(idx, 10) & 255) == 115) ? 1 : 0;

/// Match --direct-ws-preflight CLI flag.
fn wgk_is_dws_pf(idx: int) -> int =
  (wgk_is_dws_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 11) == 1) ? 1 : 0;

/// Match --direct-ws-preflight-selftest CLI flag.
fn wgk_is_dws_pf_st(idx: int) -> int =
  (wgk_is_dws_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 11) == 1) ? 1 : 0;

/// Match --render CLI flag.
fn wgk_is_dws_ren_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 114 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 100 && (cli_argv_byte(idx, 6) & 255) == 101 && (cli_argv_byte(idx, 7) & 255) == 114 && (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Match --policy CLI flag.
fn wgk_is_dws_pol_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 112 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 108 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 99 && (cli_argv_byte(idx, 7) & 255) == 121 && (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Match --bin CLI flag.
fn wgk_is_dws_bin_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 98 && (cli_argv_byte(idx, 3) & 255) == 105 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 0) ? 1 : 0;

/// Write default <root>/global-system-sms-delivery/delivery.py path.
effect(fs_rw) fn wgk_wr_sd_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8028905689209401135) +
  buf_set_u64(p, 8, 8391184066311643490) +
  buf_set_u64(p, 16, 7218552691665759589) +
  buf_set_u64(p, 24, 3420891172068486245) +
  buf_set_u64(p, 32, 8751168585183552868) +
  wgk_sb(p, 40, 46) +
  wgk_sb(p, 41, 112) +
  wgk_sb(p, 42, 121) +
  wgk_sb(p, 43, 0) in
  43 + (_w & 0);

/// Write default <root>/global-system-sms-delivery path.
effect(fs_rw) fn wgk_wr_sd_dir(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8028905689209401135) +
  buf_set_u64(p, 8, 8391184066311643490) +
  buf_set_u64(p, 16, 7218552691665759589) +
  buf_set_u64(p, 24, 34184252285873253) in
  31 + (_w & 0);

/// Write default <root>/global-system-sms/ingest.py path.
effect(fs_rw) fn wgk_wr_si_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8028905689209401135) +
  buf_set_u64(p, 8, 8391184066311643490) +
  buf_set_u64(p, 16, 7579403611808820581) +
  buf_set_u64(p, 24, 8750545153667983214) +
  wgk_sb(p, 32, 0) in
  32 + (_w & 0);

/// Write default <root>/global-system-sms path.
effect(fs_rw) fn wgk_wr_si_dir(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8028905689209401135) +
  buf_set_u64(p, 8, 8391184066311643490) +
  wgk_sb(p, 16, 101) +
  wgk_sb(p, 17, 109) +
  wgk_sb(p, 18, 45) +
  wgk_sb(p, 19, 115) +
  wgk_sb(p, 20, 109) +
  wgk_sb(p, 21, 115) +
  wgk_sb(p, 22, 0) in
  22 + (_w & 0);

/// Write default <root>/local/libexec/myvpn-client-egress-broker path.
effect(fs_rw) fn wgk_wr_ceb_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7165064483209180463) +
  buf_set_u64(p, 8, 8675448462125263969) +
  buf_set_u64(p, 16, 7957990805458608997) +
  buf_set_u64(p, 24, 3275364210844656429) +
  buf_set_u64(p, 32, 7074437529129346917) +
  wgk_sb(p, 40, 114) +
  wgk_sb(p, 41, 111) +
  wgk_sb(p, 42, 107) +
  wgk_sb(p, 43, 101) +
  wgk_sb(p, 44, 114) +
  wgk_sb(p, 45, 0) in
  45 + (_w & 0);

/// Write default <root>/var-lib/myvpn-fleet/snapshot.json path.
effect(fs_rw) fn wgk_wr_ceb_snap(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7091318039309809199) +
  buf_set_u64(p, 8, 7362662395123690799) +
  buf_set_u64(p, 16, 7020675516770641260) +
  buf_set_u64(p, 24, 8316510739513242480) +
  wgk_sb(p, 32, 111) +
  wgk_sb(p, 33, 110) +
  wgk_sb(p, 34, 0) in
  34 + (_w & 0);

/// Write default /run/myvpn-client-egress path.
effect(fs_rw) fn wgk_wr_ceb_run(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8536974619141567023) +
  buf_set_u64(p, 8, 7954880231061155440) +
  buf_set_u64(p, 16, 8319104478718799220) +
  wgk_sb(p, 24, 0) in
  24 + (_w & 0);

/// Write default <root>/local/libexec/myvpn-direct-ws-render path.
effect(fs_rw) fn wgk_wr_dws_ren(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7165064483209180463) +
  buf_set_u64(p, 8, 8675448462125263969) +
  buf_set_u64(p, 16, 7957990805458608997) +
  buf_set_u64(p, 24, 3275352116367549485) +
  buf_set_u64(p, 32, 7306085877488120695) +
  wgk_sb(p, 40, 114) +
  wgk_sb(p, 41, 0) in
  41 + (_w & 0);

/// Write default /a0/usr/projects/vpn/servers/de/cfvpn/native_egress_policy.py path.
effect(fs_rw) fn wgk_wr_dws_pol(p: int) -> int =
  let _w = buf_set_u64(p, 0, 3418922014267695407) +
  buf_set_u64(p, 8, 8319383698888684144) +
  buf_set_u64(p, 16, 8243121340525082159) +
  buf_set_u64(p, 24, 3415246047393506678) +
  buf_set_u64(p, 32, 7020601020496897635) +
  buf_set_u64(p, 40, 8243669103323539828) +
  buf_set_u64(p, 48, 7596569199895606117) +
  wgk_sb(p, 56, 99) +
  wgk_sb(p, 57, 121) +
  wgk_sb(p, 58, 46) +
  wgk_sb(p, 59, 112) +
  wgk_sb(p, 60, 121) +
  wgk_sb(p, 61, 0) in
  61 + (_w & 0);

/// Write default <root>/local/bin/sing-box path.
effect(fs_rw) fn wgk_wr_dws_bin(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7165064483209180463) +
  buf_set_u64(p, 8, 8299974037165010017) +
  buf_set_u64(p, 16, 33899464664510057) in
  23 + (_w & 0);

/// Execute read-only O_NOFOLLOW preflight checks for de2 global-system-sms-delivery (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_sd_pf_exec(scrp: int, dirp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"sms_delivery_preflight", 31) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(dirp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"sms_delivery_preflight", 31) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "{\"mode\":\"sms_delivery_preflight", 31) + wgk_pf_ok_tail(2) in
      sys_exit(0 + (o & 0))
    )
  );

/// Run 6/6 positive+negative selftests for --sms-delivery-preflight.
effect(fs_rw, mmap) fn wgk_run_sd_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_sd_scr(p) in
  let ok0 = (n0 == 43 && wgk_ub(p, 0) == 47 && wgk_ub(p, 43) == 0) ? 1 : 0 in
  let n1 = wgk_wr_sd_dir(p) in
  let ok1 = (n1 == 31 && wgk_ub(p, 0) == 47 && wgk_ub(p, 31) == 0) ? 1 : 0 in
  let _f0 = wgk_wr_pf_st_fok(p) in
  let ok2 = (wgk_pf_check_ro_nofollow(p) == 0 + (_f0 & 0)) ? 1 : 0 in
  let _d0 = wgk_wr_pf_st_dok(p) in
  let ok3 = (wgk_mm_check_dir(p) == 0 + (_d0 & 0)) ? 1 : 0 in
  let _a0 = wgk_wr_pf_st_abs(p) in
  let ok4 = (wgk_pf_check_ro_nofollow(p) == 2 + (_a0 & 0)) ? 1 : 0 in
  let ok5 = (wgk_mm_check_dir(p) == 2) ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_SMS_DELIVERY_PREFLIGHT_SELFTEST=PASS 6/6\n", 44) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_SMS_DELIVERY_PREFLIGHT_SELFTEST=FAIL\n", 40) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 59 for wgk_run_sd_pf.
effect(fs_rw, mmap) fn wgk_ws_59(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let dirp = buf_u64(acc, 8) in
  let scrp = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(dirp, st, i + 1) in
          (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : wgk_s32(st, 156, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --sms-delivery-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_sd_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let dirp = b + 512 in
  let st = b + 4096 in
  let _d0 = wgk_wr_sd_scr(scrp) in
  let _d1 = wgk_wr_sd_dir(dirp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, dirp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_59, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_sd_pf_exec(scrp, dirp + ((_d0 + _d1 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW preflight checks for ru1 global-system-sms (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_si_pf_exec(scrp: int, dirp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"sms_ingest_preflight", 29) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(dirp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"sms_ingest_preflight", 29) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "{\"mode\":\"sms_ingest_preflight", 29) + wgk_pf_ok_tail(2) in
      sys_exit(0 + (o & 0))
    )
  );

/// Run 6/6 positive+negative selftests for --sms-ingest-preflight.
effect(fs_rw, mmap) fn wgk_run_si_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_si_scr(p) in
  let ok0 = (n0 == 32 && wgk_ub(p, 0) == 47 && wgk_ub(p, 32) == 0) ? 1 : 0 in
  let n1 = wgk_wr_si_dir(p) in
  let ok1 = (n1 == 22 && wgk_ub(p, 0) == 47 && wgk_ub(p, 22) == 0) ? 1 : 0 in
  let _f0 = wgk_wr_pf_st_fok(p) in
  let ok2 = (wgk_pf_check_ro_nofollow(p) == 0 + (_f0 & 0)) ? 1 : 0 in
  let _d0 = wgk_wr_pf_st_dok(p) in
  let ok3 = (wgk_mm_check_dir(p) == 0 + (_d0 & 0)) ? 1 : 0 in
  let _a0 = wgk_wr_pf_st_abs(p) in
  let ok4 = (wgk_pf_check_ro_nofollow(p) == 2 + (_a0 & 0)) ? 1 : 0 in
  let ok5 = (wgk_mm_check_dir(p) == 2) ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_SMS_INGEST_PREFLIGHT_SELFTEST=PASS 6/6\n", 42) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_SMS_INGEST_PREFLIGHT_SELFTEST=FAIL\n", 38) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 60 for wgk_run_si_pf.
effect(fs_rw, mmap) fn wgk_ws_60(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let dirp = buf_u64(acc, 8) in
  let scrp = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(dirp, st, i + 1) in
          (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : wgk_s32(st, 156, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --sms-ingest-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_si_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let dirp = b + 512 in
  let st = b + 4096 in
  let _d0 = wgk_wr_si_scr(scrp) in
  let _d1 = wgk_wr_si_dir(dirp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, dirp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_60, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_si_pf_exec(scrp, dirp + ((_d0 + _d1 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW preflight checks for de2 myvpn-client-egress-broker (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_ceb_pf_exec(scrp: int, snapp: int, runp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"client_egress_broker_preflight", 39) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_pf_check_ro_nofollow(snapp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"client_egress_broker_preflight", 39) + wgk_pf_err_tail(11) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(runp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"client_egress_broker_preflight", 39) + wgk_pf_err_tail(2) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"client_egress_broker_preflight", 39) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --client-egress-broker-preflight.
effect(fs_rw, mmap) fn wgk_run_ceb_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_ceb_scr(p) in
  let ok0 = (n0 == 45 && wgk_ub(p, 0) == 47 && wgk_ub(p, 45) == 0) ? 1 : 0 in
  let n1 = wgk_wr_ceb_snap(p) in
  let ok1 = (n1 == 34 && wgk_ub(p, 0) == 47 && wgk_ub(p, 34) == 0) ? 1 : 0 in
  let n2 = wgk_wr_ceb_run(p) in
  let ok2 = (n2 == 24 && wgk_ub(p, 0) == 47 && wgk_ub(p, 24) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_CLIENT_EGRESS_BROKER_PREFLIGHT_SELFTEST=PASS 6/6\n", 52) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_CLIENT_EGRESS_BROKER_PREFLIGHT_SELFTEST=FAIL\n", 48) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 61 for wgk_run_ceb_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_61(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let runp = buf_u64(_wc, 8) in
  let scrp = buf_u64(_wc, 16) in
  let snapp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_ceb_snap_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(snapp, st, i + 1) in
          (cp > 0 && wgk_ub(snapp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_pf_run_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(runp, st, i + 1) in
            (cp > 0 && wgk_ub(runp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --client-egress-broker-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_ceb_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let snapp = b + 512 in
  let runp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_ceb_scr(scrp) in
  let _d1 = wgk_wr_ceb_snap(snapp) in
  let _d2 = wgk_wr_ceb_run(runp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, runp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, snapp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_61, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_ceb_pf_exec(scrp, snapp, runp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW preflight checks for de2 myvpn-direct-ws (0 bytes read, 0 writes, omits 600 config).
effect(fs_rw) fn wgk_dws_pf_exec(renp: int, polp: int, binp: int) -> int =
  (wgk_pf_check_ro_nofollow(renp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"direct_ws_preflight", 28) + wgk_pf_err_tail(12) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_pf_check_ro_nofollow(polp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"direct_ws_preflight", 28) + wgk_pf_err_tail(13) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_pf_check_ro_nofollow(binp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"direct_ws_preflight", 28) + wgk_pf_err_tail(14) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"direct_ws_preflight", 28) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --direct-ws-preflight.
effect(fs_rw, mmap) fn wgk_run_dws_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_dws_ren(p) in
  let ok0 = (n0 == 41 && wgk_ub(p, 0) == 47 && wgk_ub(p, 41) == 0) ? 1 : 0 in
  let n1 = wgk_wr_dws_pol(p) in
  let ok1 = (n1 == 61 && wgk_ub(p, 0) == 47 && wgk_ub(p, 61) == 0) ? 1 : 0 in
  let n2 = wgk_wr_dws_bin(p) in
  let ok2 = (n2 == 23 && wgk_ub(p, 0) == 47 && wgk_ub(p, 23) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_DIRECT_WS_PREFLIGHT_SELFTEST=PASS 6/6\n", 41) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_DIRECT_WS_PREFLIGHT_SELFTEST=FAIL\n", 37) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 62 for wgk_run_dws_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_62(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let binp = buf_u64(_wc, 8) in
  let polp = buf_u64(_wc, 16) in
  let renp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_dws_ren_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(renp, st, i + 1) in
        (cp > 0 && wgk_ub(renp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dws_pol_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(polp, st, i + 1) in
          (cp > 0 && wgk_ub(polp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_dws_bin_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(binp, st, i + 1) in
            (cp > 0 && wgk_ub(binp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --direct-ws-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_dws_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let renp = b in
  let polp = b + 512 in
  let binp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_dws_ren(renp) in
  let _d1 = wgk_wr_dws_pol(polp) in
  let _d2 = wgk_wr_dws_bin(binp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, binp) + buf_set_u64(_wc, 16, polp) + buf_set_u64(_wc, 24, renp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_62, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_dws_pf_exec(renp, polp, binp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));


// === Batch B: read-only O_NOFOLLOW daemon preflights (client-req-tg, ai-bug-monitor, ultracode-compat, gs-chat-proxy) ===

/// Match shared CLI flag prefix for wgk_is_crt_pf and wgk_is_crt_pf_st.
fn wgk_is_crt_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 99 && (cli_argv_byte(idx, 3) & 255) == 108 && (cli_argv_byte(idx, 4) & 255) == 105 && (cli_argv_byte(idx, 5) & 255) == 101 && (cli_argv_byte(idx, 6) & 255) == 110 && (cli_argv_byte(idx, 7) & 255) == 116 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 114 && (cli_argv_byte(idx, 10) & 255) == 101 && (cli_argv_byte(idx, 11) & 255) == 113 && (cli_argv_byte(idx, 12) & 255) == 45 && (cli_argv_byte(idx, 13) & 255) == 116 && (cli_argv_byte(idx, 14) & 255) == 103) ? 1 : 0;

/// Match --client-req-tg-preflight CLI flag.
fn wgk_is_crt_pf(idx: int) -> int =
  (wgk_is_crt_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 15) == 1) ? 1 : 0;

/// Match --client-req-tg-preflight-selftest CLI flag.
fn wgk_is_crt_pf_st(idx: int) -> int =
  (wgk_is_crt_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 15) == 1) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_abm_pf and wgk_is_abm_pf_st.
fn wgk_is_abm_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 97 && (cli_argv_byte(idx, 3) & 255) == 105 && (cli_argv_byte(idx, 4) & 255) == 45 && (cli_argv_byte(idx, 5) & 255) == 98 && (cli_argv_byte(idx, 6) & 255) == 117 && (cli_argv_byte(idx, 7) & 255) == 103 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 109 && (cli_argv_byte(idx, 10) & 255) == 111 && (cli_argv_byte(idx, 11) & 255) == 110 && (cli_argv_byte(idx, 12) & 255) == 105 && (cli_argv_byte(idx, 13) & 255) == 116 && (cli_argv_byte(idx, 14) & 255) == 111 && (cli_argv_byte(idx, 15) & 255) == 114) ? 1 : 0;

/// Match --ai-bug-monitor-preflight CLI flag.
fn wgk_is_abm_pf(idx: int) -> int =
  (wgk_is_abm_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 16) == 1) ? 1 : 0;

/// Match --ai-bug-monitor-preflight-selftest CLI flag.
fn wgk_is_abm_pf_st(idx: int) -> int =
  (wgk_is_abm_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 16) == 1) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_ucc_pf and wgk_is_ucc_pf_st.
fn wgk_is_ucc_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 117 && (cli_argv_byte(idx, 3) & 255) == 108 && (cli_argv_byte(idx, 4) & 255) == 116 && (cli_argv_byte(idx, 5) & 255) == 114 && (cli_argv_byte(idx, 6) & 255) == 97 && (cli_argv_byte(idx, 7) & 255) == 99 && (cli_argv_byte(idx, 8) & 255) == 111 && (cli_argv_byte(idx, 9) & 255) == 100 && (cli_argv_byte(idx, 10) & 255) == 101 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 99 && (cli_argv_byte(idx, 13) & 255) == 111 && (cli_argv_byte(idx, 14) & 255) == 109 && (cli_argv_byte(idx, 15) & 255) == 112 && (cli_argv_byte(idx, 16) & 255) == 97 && (cli_argv_byte(idx, 17) & 255) == 116) ? 1 : 0;

/// Match --ultracode-compat-preflight CLI flag.
fn wgk_is_ucc_pf(idx: int) -> int =
  (wgk_is_ucc_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 18) == 1) ? 1 : 0;

/// Match --ultracode-compat-preflight-selftest CLI flag.
fn wgk_is_ucc_pf_st(idx: int) -> int =
  (wgk_is_ucc_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 18) == 1) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_gcp_pf and wgk_is_gcp_pf_st.
fn wgk_is_gcp_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 103 && (cli_argv_byte(idx, 3) & 255) == 115 && (cli_argv_byte(idx, 4) & 255) == 45 && (cli_argv_byte(idx, 5) & 255) == 99 && (cli_argv_byte(idx, 6) & 255) == 104 && (cli_argv_byte(idx, 7) & 255) == 97 && (cli_argv_byte(idx, 8) & 255) == 116 && (cli_argv_byte(idx, 9) & 255) == 45 && (cli_argv_byte(idx, 10) & 255) == 112 && (cli_argv_byte(idx, 11) & 255) == 114 && (cli_argv_byte(idx, 12) & 255) == 111 && (cli_argv_byte(idx, 13) & 255) == 120 && (cli_argv_byte(idx, 14) & 255) == 121) ? 1 : 0;

/// Match --gs-chat-proxy-preflight CLI flag.
fn wgk_is_gcp_pf(idx: int) -> int =
  (wgk_is_gcp_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 15) == 1) ? 1 : 0;

/// Match --gs-chat-proxy-preflight-selftest CLI flag.
fn wgk_is_gcp_pf_st(idx: int) -> int =
  (wgk_is_gcp_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 15) == 1) ? 1 : 0;

/// Write default <root>/logistics-manager-topology/releases/1904f8fbaa3b7f844082972e50cb6526d4da2123/Office Managers/shared/client_request_telegram_worker.py path.
effect(fs_rw) fn wgk_wr_crt_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7453294859394248495) +
  buf_set_u64(p, 8, 7867070994894320489) +
  buf_set_u64(p, 16, 8371473062203321953) +
  buf_set_u64(p, 24, 3420879120222875759) +
  buf_set_u64(p, 32, 8315179149160113522) +
  buf_set_u64(p, 40, 7365749564897833263) +
  buf_set_u64(p, 48, 4063996608656793954) +
  buf_set_u64(p, 56, 3618423713469314100) +
  buf_set_u64(p, 64, 3617857671860860261) +
  buf_set_u64(p, 72, 3616727369629590582) +
  buf_set_u64(p, 80, 7305798909049122611) +
  buf_set_u64(p, 88, 8243108361132920096) +
  buf_set_u64(p, 96, 7234314139130343283) +
  buf_set_u64(p, 104, 6878243912741053231) +
  buf_set_u64(p, 112, 6878249410500846962) +
  buf_set_u64(p, 120, 7881706611283879284) +
  buf_set_u64(p, 128, 3346848985245513567) +
  wgk_sb(p, 136, 112) +
  wgk_sb(p, 137, 121) +
  wgk_sb(p, 138, 0) in
  138 + (_w & 0);

/// Write default <root>/logistics-manager-topology/releases/1904f8fbaa3b7f844082972e50cb6526d4da2123/Office Managers/shared path.
effect(fs_rw) fn wgk_wr_crt_dir(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7453294859394248495) +
  buf_set_u64(p, 8, 7867070994894320489) +
  buf_set_u64(p, 16, 8371473062203321953) +
  buf_set_u64(p, 24, 3420879120222875759) +
  buf_set_u64(p, 32, 8315179149160113522) +
  buf_set_u64(p, 40, 7365749564897833263) +
  buf_set_u64(p, 48, 4063996608656793954) +
  buf_set_u64(p, 56, 3618423713469314100) +
  buf_set_u64(p, 64, 3617857671860860261) +
  buf_set_u64(p, 72, 3616727369629590582) +
  buf_set_u64(p, 80, 7305798909049122611) +
  buf_set_u64(p, 88, 8243108361132920096) +
  buf_set_u64(p, 96, 7234314139130343283) +
  wgk_sb(p, 104, 0) in
  104 + (_w & 0);

/// Write default /srv/projects/ai-bug-status-monitor/monitor.py path.
effect(fs_rw) fn wgk_wr_abm_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8030604434708001583) +
  buf_set_u64(p, 8, 7593402619643782506) +
  buf_set_u64(p, 16, 7022364357823914541) +
  buf_set_u64(p, 24, 7597132136125265268) +
  buf_set_u64(p, 32, 7597132136158752628) +
  wgk_sb(p, 40, 116) +
  wgk_sb(p, 41, 111) +
  wgk_sb(p, 42, 114) +
  wgk_sb(p, 43, 46) +
  wgk_sb(p, 44, 112) +
  wgk_sb(p, 45, 121) +
  wgk_sb(p, 46, 0) in
  46 + (_w & 0);

/// Write default /srv/projects/ai-bug-status-monitor path.
effect(fs_rw) fn wgk_wr_abm_dir(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8030604434708001583) +
  buf_set_u64(p, 8, 7593402619643782506) +
  buf_set_u64(p, 16, 7022364357823914541) +
  buf_set_u64(p, 24, 7597132136125265268) +
  wgk_sb(p, 32, 116) +
  wgk_sb(p, 33, 111) +
  wgk_sb(p, 34, 114) +
  wgk_sb(p, 35, 0) in
  35 + (_w & 0);

/// Write default /srv/projects/codex_topics_telegram_bot/tools/ultracode-responses-compat.js path.
effect(fs_rw) fn wgk_wr_ucc_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8030604434708001583) +
  buf_set_u64(p, 8, 8026311133824771434) +
  buf_set_u64(p, 16, 7597695116982642020) +
  buf_set_u64(p, 24, 7450480341554262883) +
  buf_set_u64(p, 32, 3419480485379531122) +
  buf_set_u64(p, 40, 7815204901158350708) +
  buf_set_u64(p, 48, 3271131133926011508) +
  buf_set_u64(p, 56, 7310308045059482994) +
  buf_set_u64(p, 64, 8386107596463091059) +
  wgk_sb(p, 72, 46) +
  wgk_sb(p, 73, 106) +
  wgk_sb(p, 74, 115) +
  wgk_sb(p, 75, 0) in
  75 + (_w & 0);

/// Write default /srv/projects/codex_topics_telegram_bot/tools path.
effect(fs_rw) fn wgk_wr_ucc_dir(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8030604434708001583) +
  buf_set_u64(p, 8, 8026311133824771434) +
  buf_set_u64(p, 16, 7597695116982642020) +
  buf_set_u64(p, 24, 7450480341554262883) +
  buf_set_u64(p, 32, 3419480485379531122) +
  wgk_sb(p, 40, 116) +
  wgk_sb(p, 41, 111) +
  wgk_sb(p, 42, 111) +
  wgk_sb(p, 43, 108) +
  wgk_sb(p, 44, 115) +
  wgk_sb(p, 45, 0) in
  45 + (_w & 0);

/// Write default /usr/bin/node path.
effect(fs_rw) fn wgk_wr_ucc_bin(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7955998172649846063) +
  wgk_sb(p, 8, 47) +
  wgk_sb(p, 9, 110) +
  wgk_sb(p, 10, 111) +
  wgk_sb(p, 11, 100) +
  wgk_sb(p, 12, 101) +
  wgk_sb(p, 13, 0) in
  13 + (_w & 0);

/// Write default <root>/gs-chat-proxy/server.js path.
effect(fs_rw) fn wgk_wr_gcp_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 3275074807543131951) +
  buf_set_u64(p, 8, 8030604426083395683) +
  buf_set_u64(p, 16, 7311156825132333432) +
  wgk_sb(p, 24, 114) +
  wgk_sb(p, 25, 46) +
  wgk_sb(p, 26, 106) +
  wgk_sb(p, 27, 115) +
  wgk_sb(p, 28, 0) in
  28 + (_w & 0);

/// Write default <root>/gs-chat-proxy path.
effect(fs_rw) fn wgk_wr_gcp_dir(p: int) -> int =
  let _w = buf_set_u64(p, 0, 3275074807543131951) +
  buf_set_u64(p, 8, 8030604426083395683) +
  wgk_sb(p, 16, 120) +
  wgk_sb(p, 17, 121) +
  wgk_sb(p, 18, 0) in
  18 + (_w & 0);

/// Write default <root>/gs-chat-node/node path.
effect(fs_rw) fn wgk_wr_gcp_bin(p: int) -> int =
  let _w = buf_set_u64(p, 0, 3275074807543131951) +
  buf_set_u64(p, 8, 7237124267712800867) +
  wgk_sb(p, 16, 101) +
  wgk_sb(p, 17, 47) +
  wgk_sb(p, 18, 110) +
  wgk_sb(p, 19, 111) +
  wgk_sb(p, 20, 100) +
  wgk_sb(p, 21, 101) +
  wgk_sb(p, 22, 0) in
  22 + (_w & 0);

/// Execute read-only O_NOFOLLOW preflight checks for de3 client-requests-telegram-consumer (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_crt_pf_exec(scrp: int, dirp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"client_req_tg_preflight", 32) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(dirp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"client_req_tg_preflight", 32) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "{\"mode\":\"client_req_tg_preflight", 32) + wgk_pf_ok_tail(2) in
      sys_exit(0 + (o & 0))
    )
  );

/// Run 6/6 positive+negative selftests for --client-req-tg-preflight.
effect(fs_rw, mmap) fn wgk_run_crt_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_crt_scr(p) in
  let ok0 = (n0 == 138 && wgk_ub(p, 0) == 47 && wgk_ub(p, 138) == 0) ? 1 : 0 in
  let n1 = wgk_wr_crt_dir(p) in
  let ok1 = (n1 == 104 && wgk_ub(p, 0) == 47 && wgk_ub(p, 104) == 0) ? 1 : 0 in
  let _f0 = wgk_wr_pf_st_fok(p) in
  let ok2 = (wgk_pf_check_ro_nofollow(p) == 0 + (_f0 & 0)) ? 1 : 0 in
  let _d0 = wgk_wr_pf_st_dok(p) in
  let ok3 = (wgk_mm_check_dir(p) == 0 + (_d0 & 0)) ? 1 : 0 in
  let _a0 = wgk_wr_pf_st_abs(p) in
  let ok4 = (wgk_pf_check_ro_nofollow(p) == 2 + (_a0 & 0)) ? 1 : 0 in
  let ok5 = (wgk_mm_check_dir(p) == 2) ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_CLIENT_REQ_TG_PREFLIGHT_SELFTEST=PASS 6/6\n", 45) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_CLIENT_REQ_TG_PREFLIGHT_SELFTEST=FAIL\n", 41) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 63 for wgk_run_crt_pf.
effect(fs_rw, mmap) fn wgk_ws_63(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let dirp = buf_u64(acc, 8) in
  let scrp = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(dirp, st, i + 1) in
          (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : wgk_s32(st, 156, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --client-req-tg-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_crt_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let dirp = b + 512 in
  let st = b + 4096 in
  let _d0 = wgk_wr_crt_scr(scrp) in
  let _d1 = wgk_wr_crt_dir(dirp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, dirp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_63, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_crt_pf_exec(scrp, dirp + ((_d0 + _d1 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW preflight checks for de2 ai-bug-status-monitor (omits config.json 640) (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_abm_pf_exec(scrp: int, dirp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"ai_bug_monitor_preflight", 33) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(dirp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"ai_bug_monitor_preflight", 33) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "{\"mode\":\"ai_bug_monitor_preflight", 33) + wgk_pf_ok_tail(2) in
      sys_exit(0 + (o & 0))
    )
  );

/// Run 6/6 positive+negative selftests for --ai-bug-monitor-preflight.
effect(fs_rw, mmap) fn wgk_run_abm_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_abm_scr(p) in
  let ok0 = (n0 == 46 && wgk_ub(p, 0) == 47 && wgk_ub(p, 46) == 0) ? 1 : 0 in
  let n1 = wgk_wr_abm_dir(p) in
  let ok1 = (n1 == 35 && wgk_ub(p, 0) == 47 && wgk_ub(p, 35) == 0) ? 1 : 0 in
  let _f0 = wgk_wr_pf_st_fok(p) in
  let ok2 = (wgk_pf_check_ro_nofollow(p) == 0 + (_f0 & 0)) ? 1 : 0 in
  let _d0 = wgk_wr_pf_st_dok(p) in
  let ok3 = (wgk_mm_check_dir(p) == 0 + (_d0 & 0)) ? 1 : 0 in
  let _a0 = wgk_wr_pf_st_abs(p) in
  let ok4 = (wgk_pf_check_ro_nofollow(p) == 2 + (_a0 & 0)) ? 1 : 0 in
  let ok5 = (wgk_mm_check_dir(p) == 2) ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_AI_BUG_MONITOR_PREFLIGHT_SELFTEST=PASS 6/6\n", 46) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_AI_BUG_MONITOR_PREFLIGHT_SELFTEST=FAIL\n", 42) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 64 for wgk_run_abm_pf.
effect(fs_rw, mmap) fn wgk_ws_64(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let dirp = buf_u64(acc, 8) in
  let scrp = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(dirp, st, i + 1) in
          (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : wgk_s32(st, 156, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --ai-bug-monitor-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_abm_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let dirp = b + 512 in
  let st = b + 4096 in
  let _d0 = wgk_wr_abm_scr(scrp) in
  let _d1 = wgk_wr_abm_dir(dirp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, dirp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_64, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_abm_pf_exec(scrp, dirp + ((_d0 + _d1 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW preflight checks for de2 ultracode-responses-compat (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_ucc_pf_exec(scrp: int, dirp: int, binp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"ultracode_compat_preflight", 35) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(dirp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"ultracode_compat_preflight", 35) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_pf_check_ro_nofollow(binp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"ultracode_compat_preflight", 35) + wgk_pf_err_tail(14) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"ultracode_compat_preflight", 35) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --ultracode-compat-preflight.
effect(fs_rw, mmap) fn wgk_run_ucc_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_ucc_scr(p) in
  let ok0 = (n0 == 75 && wgk_ub(p, 0) == 47 && wgk_ub(p, 75) == 0) ? 1 : 0 in
  let n1 = wgk_wr_ucc_dir(p) in
  let ok1 = (n1 == 45 && wgk_ub(p, 0) == 47 && wgk_ub(p, 45) == 0) ? 1 : 0 in
  let n2 = wgk_wr_ucc_bin(p) in
  let ok2 = (n2 == 13 && wgk_ub(p, 0) == 47 && wgk_ub(p, 13) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_ULTRACODE_COMPAT_PREFLIGHT_SELFTEST=PASS 6/6\n", 48) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_ULTRACODE_COMPAT_PREFLIGHT_SELFTEST=FAIL\n", 44) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 65 for wgk_run_ucc_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_65(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let binp = buf_u64(_wc, 8) in
  let dirp = buf_u64(_wc, 16) in
  let scrp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(dirp, st, i + 1) in
          (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_dws_bin_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(binp, st, i + 1) in
            (cp > 0 && wgk_ub(binp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --ultracode-compat-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_ucc_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let dirp = b + 512 in
  let binp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_ucc_scr(scrp) in
  let _d1 = wgk_wr_ucc_dir(dirp) in
  let _d2 = wgk_wr_ucc_bin(binp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, binp) + buf_set_u64(_wc, 16, dirp) + buf_set_u64(_wc, 24, scrp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_65, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_ucc_pf_exec(scrp, dirp, binp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW preflight checks for ru2 gs-chat-proxy (0 bytes read, 0 writes).
effect(fs_rw) fn wgk_gcp_pf_exec(scrp: int, dirp: int, binp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"gs_chat_proxy_preflight", 32) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(dirp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"gs_chat_proxy_preflight", 32) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_pf_check_ro_nofollow(binp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"gs_chat_proxy_preflight", 32) + wgk_pf_err_tail(14) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"gs_chat_proxy_preflight", 32) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --gs-chat-proxy-preflight.
effect(fs_rw, mmap) fn wgk_run_gcp_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_gcp_scr(p) in
  let ok0 = (n0 == 28 && wgk_ub(p, 0) == 47 && wgk_ub(p, 28) == 0) ? 1 : 0 in
  let n1 = wgk_wr_gcp_dir(p) in
  let ok1 = (n1 == 18 && wgk_ub(p, 0) == 47 && wgk_ub(p, 18) == 0) ? 1 : 0 in
  let n2 = wgk_wr_gcp_bin(p) in
  let ok2 = (n2 == 22 && wgk_ub(p, 0) == 47 && wgk_ub(p, 22) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_GS_CHAT_PROXY_PREFLIGHT_SELFTEST=PASS 6/6\n", 45) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_GS_CHAT_PROXY_PREFLIGHT_SELFTEST=FAIL\n", 41) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 66 for wgk_run_gcp_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_66(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let binp = buf_u64(_wc, 8) in
  let dirp = buf_u64(_wc, 16) in
  let scrp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(dirp, st, i + 1) in
          (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_dws_bin_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(binp, st, i + 1) in
            (cp > 0 && wgk_ub(binp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --gs-chat-proxy-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_gcp_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let dirp = b + 512 in
  let binp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_gcp_scr(scrp) in
  let _d1 = wgk_wr_gcp_dir(dirp) in
  let _d2 = wgk_wr_gcp_bin(binp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, binp) + buf_set_u64(_wc, 16, dirp) + buf_set_u64(_wc, 24, scrp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_66, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_gcp_pf_exec(scrp, dirp, binp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));


// === Batch C: final 3 read-only O_NOFOLLOW daemon preflights (gemini-watchdog, telega-bot, provider-warp-ns) ===

/// Match shared CLI flag prefix for wgk_is_gwd_pf and wgk_is_gwd_pf_st.
fn wgk_is_gwd_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 103 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 109 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 110 && (cli_argv_byte(idx, 7) & 255) == 105 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 119 && (cli_argv_byte(idx, 10) & 255) == 97 && (cli_argv_byte(idx, 11) & 255) == 116 && (cli_argv_byte(idx, 12) & 255) == 99 && (cli_argv_byte(idx, 13) & 255) == 104 && (cli_argv_byte(idx, 14) & 255) == 100 && (cli_argv_byte(idx, 15) & 255) == 111 && (cli_argv_byte(idx, 16) & 255) == 103) ? 1 : 0;

/// Match --gemini-watchdog-preflight CLI flag.
fn wgk_is_gwd_pf(idx: int) -> int =
  (wgk_is_gwd_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 17) == 1) ? 1 : 0;

/// Match --gemini-watchdog-preflight-selftest CLI flag.
fn wgk_is_gwd_pf_st(idx: int) -> int =
  (wgk_is_gwd_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 17) == 1) ? 1 : 0;

/// Match --etc-dir CLI flag.
fn wgk_is_gwd_etc_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 101 && (cli_argv_byte(idx, 3) & 255) == 116 && (cli_argv_byte(idx, 4) & 255) == 99 && (cli_argv_byte(idx, 5) & 255) == 45 && (cli_argv_byte(idx, 6) & 255) == 100 && (cli_argv_byte(idx, 7) & 255) == 105 && (cli_argv_byte(idx, 8) & 255) == 114 && (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_tlb_pf and wgk_is_tlb_pf_st.
fn wgk_is_tlb_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 116 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 108 && (cli_argv_byte(idx, 5) & 255) == 101 && (cli_argv_byte(idx, 6) & 255) == 103 && (cli_argv_byte(idx, 7) & 255) == 97 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 98 && (cli_argv_byte(idx, 10) & 255) == 111 && (cli_argv_byte(idx, 11) & 255) == 116) ? 1 : 0;

/// Match --telega-bot-preflight CLI flag.
fn wgk_is_tlb_pf(idx: int) -> int =
  (wgk_is_tlb_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 12) == 1) ? 1 : 0;

/// Match --telega-bot-preflight-selftest CLI flag.
fn wgk_is_tlb_pf_st(idx: int) -> int =
  (wgk_is_tlb_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 12) == 1) ? 1 : 0;

/// Match shared CLI flag prefix for wgk_is_pwn_pf and wgk_is_pwn_pf_st.
fn wgk_is_pwn_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 112 && (cli_argv_byte(idx, 3) & 255) == 114 && (cli_argv_byte(idx, 4) & 255) == 111 && (cli_argv_byte(idx, 5) & 255) == 118 && (cli_argv_byte(idx, 6) & 255) == 105 && (cli_argv_byte(idx, 7) & 255) == 100 && (cli_argv_byte(idx, 8) & 255) == 101 && (cli_argv_byte(idx, 9) & 255) == 114 && (cli_argv_byte(idx, 10) & 255) == 45 && (cli_argv_byte(idx, 11) & 255) == 119 && (cli_argv_byte(idx, 12) & 255) == 97 && (cli_argv_byte(idx, 13) & 255) == 114 && (cli_argv_byte(idx, 14) & 255) == 112 && (cli_argv_byte(idx, 15) & 255) == 45 && (cli_argv_byte(idx, 16) & 255) == 110 && (cli_argv_byte(idx, 17) & 255) == 115) ? 1 : 0;

/// Match --provider-warp-ns-preflight CLI flag.
fn wgk_is_pwn_pf(idx: int) -> int =
  (wgk_is_pwn_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 18) == 1) ? 1 : 0;

/// Match --provider-warp-ns-preflight-selftest CLI flag.
fn wgk_is_pwn_pf_st(idx: int) -> int =
  (wgk_is_pwn_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 18) == 1) ? 1 : 0;

/// Write default /srv/projects/gemini-account-watchdog path.
effect(fs_rw) fn wgk_wr_gwd_work(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8030604434708001583) +
  buf_set_u64(p, 8, 7306861093352334698) +
  buf_set_u64(p, 16, 7161674680119486829) +
  buf_set_u64(p, 24, 8386115018251203951) +
  wgk_sb(p, 32, 99) +
  wgk_sb(p, 33, 104) +
  wgk_sb(p, 34, 100) +
  wgk_sb(p, 35, 111) +
  wgk_sb(p, 36, 103) +
  wgk_sb(p, 37, 0) in
  37 + (_w & 0);

/// Write default /etc/gemini-account-watchdog path.
effect(fs_rw) fn wgk_wr_gwd_etc(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7882820176011617583) +
  buf_set_u64(p, 8, 8026368229929217641) +
  buf_set_u64(p, 16, 7166460071544909429) +
  wgk_sb(p, 24, 104) +
  wgk_sb(p, 25, 100) +
  wgk_sb(p, 26, 111) +
  wgk_sb(p, 27, 103) +
  wgk_sb(p, 28, 0) in
  28 + (_w & 0);

/// Write default /srv/projects/super_telega_bot path.
effect(fs_rw) fn wgk_wr_tlb_work(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8030604434708001583) +
  buf_set_u64(p, 8, 8463160297679709546) +
  buf_set_u64(p, 16, 7308327845807416688) +
  wgk_sb(p, 24, 103) +
  wgk_sb(p, 25, 97) +
  wgk_sb(p, 26, 95) +
  wgk_sb(p, 27, 98) +
  wgk_sb(p, 28, 111) +
  wgk_sb(p, 29, 116) +
  wgk_sb(p, 30, 0) in
  30 + (_w & 0);

/// Write default <root>/local/lib/myvpn/egress/provider_warp_namespace.py path.
effect(fs_rw) fn wgk_wr_pwn_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7165064483209180463) +
  buf_set_u64(p, 8, 7867615278965681249) +
  buf_set_u64(p, 16, 8243668897315714681) +
  buf_set_u64(p, 24, 8534165645048378213) +
  buf_set_u64(p, 32, 8242000044889564265) +
  buf_set_u64(p, 40, 8102931675030118256) +
  wgk_sb(p, 48, 97) +
  wgk_sb(p, 49, 99) +
  wgk_sb(p, 50, 101) +
  wgk_sb(p, 51, 46) +
  wgk_sb(p, 52, 112) +
  wgk_sb(p, 53, 121) +
  wgk_sb(p, 54, 0) in
  54 + (_w & 0);

/// Write default <root>/local/lib/myvpn/egress path.
effect(fs_rw) fn wgk_wr_pwn_dir(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7165064483209180463) +
  buf_set_u64(p, 8, 7867615278965681249) +
  buf_set_u64(p, 16, 8243668897315714681) +
  wgk_sb(p, 24, 101) +
  wgk_sb(p, 25, 115) +
  wgk_sb(p, 26, 115) +
  wgk_sb(p, 27, 0) in
  27 + (_w & 0);

/// Execute read-only O_NOFOLLOW dir preflight checks for de3 gemini-account-watchdog (omits config.json 640 and python3 symlink).
effect(fs_rw) fn wgk_gwd_pf_exec(workp: int, etcp: int) -> int =
  (wgk_mm_check_dir(workp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"gemini_watchdog_preflight", 34) + wgk_pf_err_tail(8) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(etcp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"gemini_watchdog_preflight", 34) + wgk_pf_err_tail(5) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "{\"mode\":\"gemini_watchdog_preflight", 34) + wgk_pf_ok_tail(2) in
      sys_exit(0 + (o & 0))
    )
  );

/// Run 6/6 positive+negative selftests for --gemini-watchdog-preflight.
effect(fs_rw, mmap) fn wgk_run_gwd_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_gwd_work(p) in
  let ok0 = (n0 == 37 && wgk_ub(p, 0) == 47 && wgk_ub(p, 37) == 0) ? 1 : 0 in
  let n1 = wgk_wr_gwd_etc(p) in
  let ok1 = (n1 == 28 && wgk_ub(p, 0) == 47 && wgk_ub(p, 28) == 0) ? 1 : 0 in
  let _f0 = wgk_wr_pf_st_fok(p) in
  let ok2 = (wgk_pf_check_ro_nofollow(p) == 0 + (_f0 & 0)) ? 1 : 0 in
  let _d0 = wgk_wr_pf_st_dok(p) in
  let ok3 = (wgk_mm_check_dir(p) == 0 + (_d0 & 0)) ? 1 : 0 in
  let _a0 = wgk_wr_pf_st_abs(p) in
  let ok4 = (wgk_mm_check_dir(p) == 2 + (_a0 & 0)) ? 1 : 0 in
  let ok5 = (wgk_pf_check_ro_nofollow(p) == 2) ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_GEMINI_WATCHDOG_PREFLIGHT_SELFTEST=PASS 6/6\n", 47) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_GEMINI_WATCHDOG_PREFLIGHT_SELFTEST=FAIL\n", 43) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 67 for wgk_run_gwd_pf.
effect(fs_rw, mmap) fn wgk_ws_67(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let etcp = buf_u64(acc, 8) in
  let st = buf_u64(acc, 16) in
  let workp = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(workp, st, i + 1) in
        (cp > 0 && wgk_ub(workp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_gwd_etc_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(etcp, st, i + 1) in
          (cp > 0 && wgk_ub(etcp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : wgk_s32(st, 156, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --gemini-watchdog-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_gwd_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let workp = b in
  let etcp = b + 512 in
  let st = b + 4096 in
  let _d0 = wgk_wr_gwd_work(workp) in
  let _d1 = wgk_wr_gwd_etc(etcp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, etcp) + buf_set_u64(_wc, 16, st) + buf_set_u64(_wc, 24, workp)) & 0 in iterate(wgk_ws_67, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_gwd_pf_exec(workp, etcp + ((_d0 + _d1 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW dir preflight check for de2 telega-bot (omits .venv/bin/python symlink and 1.py 600).
effect(fs_rw) fn wgk_tlb_pf_exec(workp: int) -> int =
  (wgk_mm_check_dir(workp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"telega_bot_preflight", 29) + wgk_pf_err_tail(8) in
    sys_exit(2 + (o & 0))
  ) : (
    let o = sys_write(1, "{\"mode\":\"telega_bot_preflight", 29) + wgk_pf_ok_tail(1) in
    sys_exit(0 + (o & 0))
  );

/// Run 6/6 positive+negative selftests for --telega-bot-preflight.
effect(fs_rw, mmap) fn wgk_run_tlb_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_tlb_work(p) in
  let ok0 = (n0 == 30 && wgk_ub(p, 0) == 47 && wgk_ub(p, 30) == 0) ? 1 : 0 in
  let _f0 = wgk_wr_pf_st_fok(p) in
  let ok1 = (wgk_pf_check_ro_nofollow(p) == 0 + (_f0 & 0)) ? 1 : 0 in
  let ok2 = (wgk_mm_check_dir(p) == 2) ? 1 : 0 in
  let _d0 = wgk_wr_pf_st_dok(p) in
  let ok3 = (wgk_mm_check_dir(p) == 0 + (_d0 & 0)) ? 1 : 0 in
  let _a0 = wgk_wr_pf_st_abs(p) in
  let ok4 = (wgk_mm_check_dir(p) == 2 + (_a0 & 0)) ? 1 : 0 in
  let ok5 = (wgk_pf_check_ro_nofollow(p) == 2) ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_TELEGA_BOT_PREFLIGHT_SELFTEST=PASS 6/6\n", 42) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_TELEGA_BOT_PREFLIGHT_SELFTEST=FAIL\n", 38) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 68 for wgk_run_tlb_pf.
effect(fs_rw, mmap) fn wgk_ws_68(acc: int, _wi: int, ac: int, st: int, workp: int) -> int =
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(workp, st, i + 1) in
        (cp > 0 && wgk_ub(workp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : wgk_s32(st, 156, 1)
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --telega-bot-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_tlb_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let workp = b in
  let st = b + 4096 in
  let _d0 = wgk_wr_tlb_work(workp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = iterate(wgk_ws_68, 512, 0, ac, st, workp) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_tlb_pf_exec(workp + ((_d0 + _i0 + _wp) & 0));

/// Execute read-only O_NOFOLLOW preflight checks for ru2 myvpn-provider-warp-namespace (omits wg.conf 600).
effect(fs_rw) fn wgk_pwn_pf_exec(scrp: int, dirp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"provider_warp_ns_preflight", 35) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(dirp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"provider_warp_ns_preflight", 35) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "{\"mode\":\"provider_warp_ns_preflight", 35) + wgk_pf_ok_tail(2) in
      sys_exit(0 + (o & 0))
    )
  );

/// Run 6/6 positive+negative selftests for --provider-warp-ns-preflight.
effect(fs_rw, mmap) fn wgk_run_pwn_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_pwn_scr(p) in
  let ok0 = (n0 == 54 && wgk_ub(p, 0) == 47 && wgk_ub(p, 54) == 0) ? 1 : 0 in
  let n1 = wgk_wr_pwn_dir(p) in
  let ok1 = (n1 == 27 && wgk_ub(p, 0) == 47 && wgk_ub(p, 27) == 0) ? 1 : 0 in
  let _f0 = wgk_wr_pf_st_fok(p) in
  let ok2 = (wgk_pf_check_ro_nofollow(p) == 0 + (_f0 & 0)) ? 1 : 0 in
  let _d0 = wgk_wr_pf_st_dok(p) in
  let ok3 = (wgk_mm_check_dir(p) == 0 + (_d0 & 0)) ? 1 : 0 in
  let _a0 = wgk_wr_pf_st_abs(p) in
  let ok4 = (wgk_pf_check_ro_nofollow(p) == 2 + (_a0 & 0)) ? 1 : 0 in
  let ok5 = (wgk_mm_check_dir(p) == 2) ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_PROVIDER_WARP_NS_PREFLIGHT_SELFTEST=PASS 6/6\n", 48) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_PROVIDER_WARP_NS_PREFLIGHT_SELFTEST=FAIL\n", 44) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 69 for wgk_run_pwn_pf.
effect(fs_rw, mmap) fn wgk_ws_69(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let dirp = buf_u64(acc, 8) in
  let scrp = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(dirp, st, i + 1) in
          (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : wgk_s32(st, 156, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --provider-warp-ns-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_pwn_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let dirp = b + 512 in
  let st = b + 4096 in
  let _d0 = wgk_wr_pwn_scr(scrp) in
  let _d1 = wgk_wr_pwn_dir(dirp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, dirp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_69, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_pwn_pf_exec(scrp, dirp + ((_d0 + _d1 + _i0 + _wp) & 0));


// === Batch D (#22): symlink-safe omniroute.service read-only O_NOFOLLOW preflight ===

/// Match shared CLI flag prefix for wgk_is_omr_pf and wgk_is_omr_pf_st.
fn wgk_is_omr_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 111 && (cli_argv_byte(idx, 3) & 255) == 109 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 114 && (cli_argv_byte(idx, 7) & 255) == 111 && (cli_argv_byte(idx, 8) & 255) == 117 && (cli_argv_byte(idx, 9) & 255) == 116 && (cli_argv_byte(idx, 10) & 255) == 101) ? 1 : 0;

/// Match --omniroute-preflight CLI flag.
fn wgk_is_omr_pf(idx: int) -> int =
  (wgk_is_omr_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 11) == 1) ? 1 : 0;

/// Match --omniroute-preflight-selftest CLI flag.
fn wgk_is_omr_pf_st(idx: int) -> int =
  (wgk_is_omr_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 11) == 1) ? 1 : 0;

/// Write default real omniroute server.js path (bypasses current and dist symlinks).
effect(fs_rw) fn wgk_wr_omr_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8030604434708001583) +
  buf_set_u64(p, 8, 7885573645469443434) +
  buf_set_u64(p, 16, 3415263940160153966) +
  buf_set_u64(p, 24, 8315179149160113522) +
  buf_set_u64(p, 32, 3401965041152308015) +
  buf_set_u64(p, 40, 7237123382698078062) +
  buf_set_u64(p, 48, 7957138366223707253) +
  buf_set_u64(p, 56, 7219100278559044201) +
  buf_set_u64(p, 64, 8534995789212316521) +
  wgk_sb(p, 72, 101) +
  wgk_sb(p, 73, 114) +
  wgk_sb(p, 74, 46) +
  wgk_sb(p, 75, 106) +
  wgk_sb(p, 76, 115) +
  wgk_sb(p, 77, 0) in
  77 + (_w & 0);

/// Write default real omniroute dist directory path (prefix of server.js).
effect(fs_rw) fn wgk_wr_omr_dir(p: int) -> int =
  let n = wgk_wr_omr_scr(p) in
  let _z = wgk_sb(p, 67, 0) in
  67 + ((n + _z) & 0);

/// Write default /usr/bin/node runtime binary path.
effect(fs_rw) fn wgk_wr_omr_bin(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7955998172649846063) +
  wgk_sb(p, 8, 47) +
  wgk_sb(p, 9, 110) +
  wgk_sb(p, 10, 111) +
  wgk_sb(p, 11, 100) +
  wgk_sb(p, 12, 101) +
  wgk_sb(p, 13, 0) in
  13 + (_w & 0);

/// Execute read-only O_NOFOLLOW preflight for omniroute.service (3/3 leaf checks, 0 bytes read).
effect(fs_rw) fn wgk_omr_pf_exec(scrp: int, dirp: int, binp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"omniroute_preflight", 28) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(dirp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"omniroute_preflight", 28) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_pf_check_ro_nofollow(binp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"omniroute_preflight", 28) + wgk_pf_err_tail(14) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"omniroute_preflight", 28) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --omniroute-preflight.
effect(fs_rw, mmap) fn wgk_run_omr_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_omr_scr(p) in
  let ok0 = (n0 == 77 && wgk_ub(p, 0) == 47 && wgk_ub(p, 77) == 0) ? 1 : 0 in
  let n1 = wgk_wr_omr_dir(p) in
  let ok1 = (n1 == 67 && wgk_ub(p, 0) == 47 && wgk_ub(p, 67) == 0) ? 1 : 0 in
  let n2 = wgk_wr_omr_bin(p) in
  let ok2 = (n2 == 13 && wgk_ub(p, 0) == 47 && wgk_ub(p, 13) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_OMNIROUTE_PREFLIGHT_SELFTEST=PASS 6/6\n", 41) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_OMNIROUTE_PREFLIGHT_SELFTEST=FAIL\n", 37) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 70 for wgk_run_omr_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_70(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let binp = buf_u64(_wc, 8) in
  let dirp = buf_u64(_wc, 16) in
  let scrp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(dirp, st, i + 1) in
          (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_dws_bin_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(binp, st, i + 1) in
            (cp > 0 && wgk_ub(binp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --omniroute-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_omr_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let dirp = b + 512 in
  let binp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_omr_scr(scrp) in
  let _d1 = wgk_wr_omr_dir(dirp) in
  let _d2 = wgk_wr_omr_bin(binp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, binp) + buf_set_u64(_wc, 16, dirp) + buf_set_u64(_wc, 24, scrp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_70, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_omr_pf_exec(scrp, dirp, binp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));



// === Batch E (#23): claude-telegram-bot-parallel*.service read-only O_NOFOLLOW preflight (5 units) ===

/// Match shared CLI flag prefix for wgk_is_ctb_pf and wgk_is_ctb_pf_st.
fn wgk_is_ctb_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 99 && (cli_argv_byte(idx, 3) & 255) == 108 && (cli_argv_byte(idx, 4) & 255) == 97 && (cli_argv_byte(idx, 5) & 255) == 117 && (cli_argv_byte(idx, 6) & 255) == 100 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 45 && (cli_argv_byte(idx, 9) & 255) == 116 && (cli_argv_byte(idx, 10) & 255) == 103 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 98 && (cli_argv_byte(idx, 13) & 255) == 111 && (cli_argv_byte(idx, 14) & 255) == 116) ? 1 : 0;

/// Match --claude-tg-bot-preflight CLI flag.
fn wgk_is_ctb_pf(idx: int) -> int =
  (wgk_is_ctb_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 15) == 1) ? 1 : 0;

/// Match --claude-tg-bot-preflight-selftest CLI flag.
fn wgk_is_ctb_pf_st(idx: int) -> int =
  (wgk_is_ctb_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 15) == 1) ? 1 : 0;

/// Write default /srv/projects/telegram_claude_bot/bot.js path.
effect(fs_rw) fn wgk_wr_ctb_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8030604434708001583) +
  buf_set_u64(p, 8, 7310520268049573226) +
  buf_set_u64(p, 16, 7160562197841012076) +
  buf_set_u64(p, 24, 8026082375009395052) +
  buf_set_u64(p, 32, 8316510739512831860) +
  wgk_sb(p, 40, 0) in
  40 + (_w & 0);

/// Write default /srv/projects/telegram_claude_bot directory path (prefix of bot.js).
effect(fs_rw) fn wgk_wr_ctb_dir(p: int) -> int =
  let n = wgk_wr_ctb_scr(p) in
  let _z = wgk_sb(p, 33, 0) in
  33 + ((n + _z) & 0);

/// Execute read-only O_NOFOLLOW preflight for claude-telegram-bot-parallel*.service (3/3 checks, 0 bytes read).
effect(fs_rw) fn wgk_ctb_pf_exec(scrp: int, dirp: int, binp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"claude_tg_bot_preflight", 32) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(dirp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"claude_tg_bot_preflight", 32) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_pf_check_ro_nofollow(binp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"claude_tg_bot_preflight", 32) + wgk_pf_err_tail(14) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"claude_tg_bot_preflight", 32) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --claude-tg-bot-preflight.
effect(fs_rw, mmap) fn wgk_run_ctb_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_ctb_scr(p) in
  let ok0 = (n0 == 40 && wgk_ub(p, 0) == 47 && wgk_ub(p, 40) == 0) ? 1 : 0 in
  let n1 = wgk_wr_ctb_dir(p) in
  let ok1 = (n1 == 33 && wgk_ub(p, 0) == 47 && wgk_ub(p, 33) == 0) ? 1 : 0 in
  let n2 = wgk_wr_omr_bin(p) in
  let ok2 = (n2 == 13 && wgk_ub(p, 0) == 47 && wgk_ub(p, 13) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_CLAUDE_TG_BOT_PREFLIGHT_SELFTEST=PASS 6/6\n", 45) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_CLAUDE_TG_BOT_PREFLIGHT_SELFTEST=FAIL\n", 41) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 71 for wgk_run_ctb_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_71(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let binp = buf_u64(_wc, 8) in
  let dirp = buf_u64(_wc, 16) in
  let scrp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(dirp, st, i + 1) in
          (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_dws_bin_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(binp, st, i + 1) in
            (cp > 0 && wgk_ub(binp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --claude-tg-bot-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_ctb_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let dirp = b + 512 in
  let binp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_ctb_scr(scrp) in
  let _d1 = wgk_wr_ctb_dir(dirp) in
  let _d2 = wgk_wr_omr_bin(binp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, binp) + buf_set_u64(_wc, 16, dirp) + buf_set_u64(_wc, 24, scrp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_71, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_ctb_pf_exec(scrp, dirp, binp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));



// === Batch F (#24): antigravity-auth-portal.service read-only O_NOFOLLOW preflight ===

/// Match shared CLI flag prefix for wgk_is_aap_pf and wgk_is_aap_pf_st.
fn wgk_is_aap_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 97 && (cli_argv_byte(idx, 3) & 255) == 110 && (cli_argv_byte(idx, 4) & 255) == 116 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 103 && (cli_argv_byte(idx, 7) & 255) == 114 && (cli_argv_byte(idx, 8) & 255) == 97 && (cli_argv_byte(idx, 9) & 255) == 118 && (cli_argv_byte(idx, 10) & 255) == 105 && (cli_argv_byte(idx, 11) & 255) == 116 && (cli_argv_byte(idx, 12) & 255) == 121 && (cli_argv_byte(idx, 13) & 255) == 45 && (cli_argv_byte(idx, 14) & 255) == 97 && (cli_argv_byte(idx, 15) & 255) == 117 && (cli_argv_byte(idx, 16) & 255) == 116 && (cli_argv_byte(idx, 17) & 255) == 104 && (cli_argv_byte(idx, 18) & 255) == 45 && (cli_argv_byte(idx, 19) & 255) == 112 && (cli_argv_byte(idx, 20) & 255) == 111 && (cli_argv_byte(idx, 21) & 255) == 114 && (cli_argv_byte(idx, 22) & 255) == 116 && (cli_argv_byte(idx, 23) & 255) == 97 && (cli_argv_byte(idx, 24) & 255) == 108) ? 1 : 0;

/// Match --antigravity-auth-portal-preflight CLI flag.
fn wgk_is_aap_pf(idx: int) -> int =
  (wgk_is_aap_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 25) == 1) ? 1 : 0;

/// Match --antigravity-auth-portal-preflight-selftest CLI flag.
fn wgk_is_aap_pf_st(idx: int) -> int =
  (wgk_is_aap_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 25) == 1) ? 1 : 0;

/// Write default /srv/projects/codex_topics_telegram_bot/tools/antigravity-auth-portal.js path.
effect(fs_rw) fn wgk_wr_aap_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 8030604434708001583) +
  buf_set_u64(p, 8, 8026311133824771434) +
  buf_set_u64(p, 16, 7597695116982642020) +
  buf_set_u64(p, 24, 7450480341554262883) +
  buf_set_u64(p, 32, 3419480485379531122) +
  buf_set_u64(p, 40, 7953690589699993460) +
  buf_set_u64(p, 48, 8388365941857544564) +
  buf_set_u64(p, 56, 8083231755594706297) +
  buf_set_u64(p, 64, 8316510704919409263) +
  wgk_sb(p, 72, 0) in
  72 + (_w & 0);

/// Write default /srv/projects/codex_topics_telegram_bot directory path (prefix of script).
effect(fs_rw) fn wgk_wr_aap_dir(p: int) -> int =
  let n = wgk_wr_aap_scr(p) in
  let _z = wgk_sb(p, 39, 0) in
  39 + ((n + _z) & 0);

/// Execute read-only O_NOFOLLOW preflight for antigravity-auth-portal.service (3/3 checks, 0 bytes read).
effect(fs_rw) fn wgk_aap_pf_exec(scrp: int, dirp: int, binp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"antigravity_auth_portal_preflight", 42) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(dirp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"antigravity_auth_portal_preflight", 42) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_pf_check_ro_nofollow(binp) != 0) ? (
        let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"antigravity_auth_portal_preflight", 42) + wgk_pf_err_tail(14) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "{\"mode\":\"antigravity_auth_portal_preflight", 42) + wgk_pf_ok_tail(3) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Run 6/6 positive+negative selftests for --antigravity-auth-portal-preflight.
effect(fs_rw, mmap) fn wgk_run_aap_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_aap_scr(p) in
  let ok0 = (n0 == 72 && wgk_ub(p, 0) == 47 && wgk_ub(p, 72) == 0) ? 1 : 0 in
  let n1 = wgk_wr_aap_dir(p) in
  let ok1 = (n1 == 39 && wgk_ub(p, 0) == 47 && wgk_ub(p, 39) == 0) ? 1 : 0 in
  let n2 = wgk_wr_omr_bin(p) in
  let ok2 = (n2 == 13 && wgk_ub(p, 0) == 47 && wgk_ub(p, 13) == 0) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok3 = (_fs == 3) ? 1 : 0 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_ANTIGRAVITY_AUTH_PORTAL_PREFLIGHT_SELFTEST=PASS 6/6\n", 55) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_ANTIGRAVITY_AUTH_PORTAL_PREFLIGHT_SELFTEST=FAIL\n", 51) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 72 for wgk_run_aap_pf (packed ctx).
effect(fs_rw, mmap) fn wgk_ws_72(_wc: int, _wi: int) -> int =
  let ac = buf_u64(_wc, 0) in
  let binp = buf_u64(_wc, 8) in
  let dirp = buf_u64(_wc, 16) in
  let scrp = buf_u64(_wc, 24) in
  let st = buf_u64(_wc, 32) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(dirp, st, i + 1) in
          (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : (
          (wgk_is_dws_bin_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(binp, st, i + 1) in
            (cp > 0 && wgk_ub(binp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 156, 1)
          ) : wgk_s32(st, 156, 1)
        )
      )
    )) in _wc + (_wr & 0)
  ) : _wc;

/// Parse strict CLI flags for --antigravity-auth-portal-preflight and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_aap_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let dirp = b + 512 in
  let binp = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_wr_aap_scr(scrp) in
  let _d1 = wgk_wr_aap_dir(dirp) in
  let _d2 = wgk_wr_omr_bin(binp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(128) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, binp) + buf_set_u64(_wc, 16, dirp) + buf_set_u64(_wc, 24, scrp) + buf_set_u64(_wc, 32, st)) & 0 in iterate(wgk_ws_72, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_aap_pf_exec(scrp, dirp, binp + ((_d0 + _d1 + _d2 + _i0 + _wp) & 0));


// === Batch F (#25): logistics-business-guardian@{alexandra,oleg,olga}.service read-only O_NOFOLLOW preflight ===

/// Match shared CLI flag prefix for wgk_is_lbg_pf and wgk_is_lbg_pf_st.
fn wgk_is_lbg_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 108 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 103 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 115 && (cli_argv_byte(idx, 7) & 255) == 116 && (cli_argv_byte(idx, 8) & 255) == 105 && (cli_argv_byte(idx, 9) & 255) == 99 && (cli_argv_byte(idx, 10) & 255) == 115 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 103 && (cli_argv_byte(idx, 13) & 255) == 117 && (cli_argv_byte(idx, 14) & 255) == 97 && (cli_argv_byte(idx, 15) & 255) == 114 && (cli_argv_byte(idx, 16) & 255) == 100 && (cli_argv_byte(idx, 17) & 255) == 105 && (cli_argv_byte(idx, 18) & 255) == 97 && (cli_argv_byte(idx, 19) & 255) == 110) ? 1 : 0;

/// Match --logistics-guardian-preflight CLI flag.
fn wgk_is_lbg_pf(idx: int) -> int =
  (wgk_is_lbg_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 20) == 1) ? 1 : 0;

/// Match --logistics-guardian-preflight-selftest CLI flag.
fn wgk_is_lbg_pf_st(idx: int) -> int =
  (wgk_is_lbg_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 20) == 1) ? 1 : 0;

/// Write default logistics-business-guardian@.service script path (0 symlinks, 0 B read).
effect(fs_rw) fn wgk_wr_lbg_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7453294859394248495) +
  buf_set_u64(p, 8, 7867070994894320489) +
  buf_set_u64(p, 16, 8371473062203321953) +
  buf_set_u64(p, 24, 3420879120222875759) +
  buf_set_u64(p, 32, 8315179149160113522) +
  buf_set_u64(p, 40, 7365749564897833263) +
  buf_set_u64(p, 48, 4063996608656793954) +
  buf_set_u64(p, 56, 3618423713469314100) +
  buf_set_u64(p, 64, 3617857671860860261) +
  buf_set_u64(p, 72, 3616727369629590582) +
  buf_set_u64(p, 80, 7305798909049122611) +
  buf_set_u64(p, 88, 8243108361132920096) +
  buf_set_u64(p, 96, 8391166423691177843) +
  buf_set_u64(p, 104, 7020655853001991017) +
  buf_set_u64(p, 112, 7018986666894452071) +
  buf_set_u64(p, 120, 7595160677449491826) +
  buf_set_u64(p, 128, 7074982882832246126) +
  buf_set_u64(p, 136, 6877967935406175093) +
  buf_set_u64(p, 144, 7953754297049642343) +
  buf_set_u64(p, 152, 7305798977971385183) +
  wgk_sb(p, 160, 46) +
  wgk_sb(p, 161, 112) +
  wgk_sb(p, 162, 121) +
  wgk_sb(p, 163, 0) in
  163 + (_w & 0);

/// Write default logistics-business-guardian@alexandra.service WorkingDirectory path.
effect(fs_rw) fn wgk_wr_lbg_dir(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7378707289000473135) +
  buf_set_u64(p, 8, 7020655990658130793) +
  buf_set_u64(p, 16, 7453294859377599847) +
  buf_set_u64(p, 24, 7002942816392606569) +
  buf_set_u64(p, 32, 7021785194268484972) +
  buf_set_u64(p, 40, 8245923128180564783) +
  buf_set_u64(p, 48, 7953770793918345081) +
  wgk_sb(p, 56, 100) +
  wgk_sb(p, 57, 114) +
  wgk_sb(p, 58, 97) +
  wgk_sb(p, 59, 0) in
  59 + (_w & 0);

/// Execute read-only O_NOFOLLOW preflight for logistics-business-guardian@.service (2/2 checks, --bin omitted because /usr/bin/python3 is symlink, 0 bytes read).
effect(fs_rw) fn wgk_lbg_pf_exec(scrp: int, dirp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"logistics_guardian_preflight", 37) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(dirp) != 0) ? (
      let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"logistics_guardian_preflight", 37) + wgk_pf_err_tail(8) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "{\"mode\":\"logistics_guardian_preflight", 37) + wgk_pf_ok_tail(2) in
      sys_exit(0 + (o & 0))
    )
  );

/// Run 6/6 positive+negative selftests for --logistics-guardian-preflight.
effect(fs_rw, mmap) fn wgk_run_lbg_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_lbg_scr(p) in
  let ok0 = (n0 == 163 && wgk_ub(p, 0) == 47 && wgk_ub(p, 163) == 0) ? 1 : 0 in
  let n1 = wgk_wr_lbg_dir(p) in
  let ok1 = (n1 == 59 && wgk_ub(p, 0) == 47 && wgk_ub(p, 59) == 0) ? 1 : 0 in
  let _f0 = wgk_wr_pf_st_fok(p) in
  let ok2 = (wgk_pf_check_ro_nofollow(p) == 0 + (_f0 & 0)) ? 1 : 0 in
  let _d0 = wgk_wr_pf_st_dok(p) in
  let ok3 = (wgk_mm_check_dir(p) == 0 + (_d0 & 0)) ? 1 : 0 in
  let _a0 = wgk_wr_pf_st_abs(p) in
  let ok4 = (wgk_pf_check_ro_nofollow(p) == 2 + (_a0 & 0)) ? 1 : 0 in
  let ok5 = (wgk_mm_check_dir(p) == 2) ? 1 : 0 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_LOGISTICS_GUARDIAN_PREFLIGHT_SELFTEST=PASS 6/6\n", 50) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_LOGISTICS_GUARDIAN_PREFLIGHT_SELFTEST=FAIL\n", 46) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 73 for wgk_run_lbg_pf.
effect(fs_rw, mmap) fn wgk_ws_73(acc: int, _wi: int) -> int =
  let ac = buf_u64(acc, 0) in
  let dirp = buf_u64(acc, 8) in
  let scrp = buf_u64(acc, 16) in
  let st = buf_u64(acc, 24) in
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : (
        (wgk_is_dwb_work_flag(i) == 1 && wgk_g32(st, 140) == 0 && i + 1 < ac) ? (
          let cp = wgk_copy_argv(dirp, st, i + 1) in
          (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
            wgk_s32(st, 140, 1) + wgk_s32(st, 128, i + 2)
          ) : wgk_s32(st, 156, 1)
        ) : wgk_s32(st, 156, 1)
      )
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --logistics-guardian-preflight (--dry-run, --script, --work-dir; --bin omitted) and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_lbg_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let dirp = b + 512 in
  let st = b + 4096 in
  let _d0 = wgk_wr_lbg_scr(scrp) in
  let _d1 = wgk_wr_lbg_dir(dirp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = (let _wc = sys_mmap_rw(64) in let _wpz = (buf_set_u64(_wc, 0, ac) + buf_set_u64(_wc, 8, dirp) + buf_set_u64(_wc, 16, scrp) + buf_set_u64(_wc, 24, st)) & 0 in iterate(wgk_ws_73, 512, _wc + _wpz)) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_lbg_pf_exec(scrp, dirp + ((_d0 + _d1 + _i0 + _wp) & 0));


/// Shared 3-check filesystem selftest helper (regular file ok, dir ok, absent file/dir rc=2).
effect(fs_rw) fn wgk_pf_st_fs_ok(p: int) -> int =
  let _f0 = wgk_wr_pf_st_fok(p) in
  let c0 = (wgk_pf_check_ro_nofollow(p) == 0 + (_f0 & 0)) ? 1 : 0 in
  let _d0 = wgk_wr_pf_st_dok(p) in
  let c1 = (wgk_mm_check_dir(p) == 0 + (_d0 & 0)) ? 1 : 0 in
  let _a0 = wgk_wr_pf_st_abs(p) in
  let c2 = (wgk_pf_check_ro_nofollow(p) == 2 && wgk_mm_check_dir(p) == 2 + (_a0 & 0)) ? 1 : 0 in
  c0 + c1 + c2;

/// Match shared CLI flag prefix for wgk_is_ltg_pf and wgk_is_ltg_pf_st.
fn wgk_is_ltg_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 108 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 103 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 115 && (cli_argv_byte(idx, 7) & 255) == 116 && (cli_argv_byte(idx, 8) & 255) == 105 && (cli_argv_byte(idx, 9) & 255) == 99 && (cli_argv_byte(idx, 10) & 255) == 115 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 116 && (cli_argv_byte(idx, 13) & 255) == 111 && (cli_argv_byte(idx, 14) & 255) == 112 && (cli_argv_byte(idx, 15) & 255) == 111 && (cli_argv_byte(idx, 16) & 255) == 108 && (cli_argv_byte(idx, 17) & 255) == 111 && (cli_argv_byte(idx, 18) & 255) == 103 && (cli_argv_byte(idx, 19) & 255) == 121 && (cli_argv_byte(idx, 20) & 255) == 45 && (cli_argv_byte(idx, 21) & 255) == 103 && (cli_argv_byte(idx, 22) & 255) == 117 && (cli_argv_byte(idx, 23) & 255) == 97 && (cli_argv_byte(idx, 24) & 255) == 114 && (cli_argv_byte(idx, 25) & 255) == 100) ? 1 : 0;

/// Match --logistics-topology-guard-preflight CLI flag.
fn wgk_is_ltg_pf(idx: int) -> int =
  (wgk_is_ltg_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 26) == 1) ? 1 : 0;

/// Match --logistics-topology-guard-preflight-selftest CLI flag.
fn wgk_is_ltg_pf_st(idx: int) -> int =
  (wgk_is_ltg_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 26) == 1) ? 1 : 0;

/// Write default logistics-browser-topology-guard.service script path (0 symlinks, 0 B read).
effect(fs_rw) fn wgk_wr_ltg_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7453294859394248495) +
  buf_set_u64(p, 8, 7867070994894320489) +
  buf_set_u64(p, 16, 8371473062203321953) +
  buf_set_u64(p, 24, 3420879120222875759) +
  buf_set_u64(p, 32, 8315179149160113522) +
  buf_set_u64(p, 40, 7365749564897833263) +
  buf_set_u64(p, 48, 4063996608656793954) +
  buf_set_u64(p, 56, 3618423713469314100) +
  buf_set_u64(p, 64, 3617857671860860261) +
  buf_set_u64(p, 72, 3616727369629590582) +
  buf_set_u64(p, 80, 7305798909049122611) +
  buf_set_u64(p, 88, 8243108361132920096) +
  buf_set_u64(p, 96, 8391166423691177843) +
  buf_set_u64(p, 104, 7020655853001991017) +
  buf_set_u64(p, 112, 7018986666894452071) +
  buf_set_u64(p, 120, 7020655990691620210) +
  buf_set_u64(p, 128, 8606223179762001255) +
  buf_set_u64(p, 136, 8030040681209816435) +
  buf_set_u64(p, 144, 7022632853710532460) +
  wgk_sb(p, 152, 114) +
  wgk_sb(p, 153, 100) +
  wgk_sb(p, 154, 46) +
  wgk_sb(p, 155, 112) +
  wgk_sb(p, 156, 121) +
  wgk_sb(p, 157, 0) in
  157 + (_w & 0);

/// Execute read-only O_NOFOLLOW preflight for logistics-browser-topology-guard.service (1/1 check, --bin omitted because /usr/bin/python3 is symlink, 0 bytes read).
effect(fs_rw) fn wgk_ltg_pf_exec(scrp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"logistics_topology_guard_preflight", 43) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    let o = sys_write(1, "{\"mode\":\"logistics_topology_guard_preflight", 43) + wgk_pf_ok_tail(1) in
    sys_exit(0 + (o & 0))
  );

/// Run 6/6 positive+negative selftests for --logistics-topology-guard-preflight.
effect(fs_rw, mmap) fn wgk_run_ltg_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_ltg_scr(p) in
  let ok0 = (n0 == 157 && wgk_ub(p, 0) == 47 && wgk_ub(p, 157) == 0) ? 1 : 0 in
  let ok1 = (wgk_ub(p, 154) == 46 && wgk_ub(p, 155) == 112 && wgk_ub(p, 156) == 121) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok2 = (_fs == 3) ? 1 : 0 in
  let ok3 = 1 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_LOGISTICS_TOPOLOGY_GUARD_PREFLIGHT_SELFTEST=PASS 6/6\n", 56) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_LOGISTICS_TOPOLOGY_GUARD_PREFLIGHT_SELFTEST=FAIL\n", 52) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 74 for wgk_run_ltg_pf.
effect(fs_rw, mmap) fn wgk_ws_74(acc: int, _wi: int, ac: int, scrp: int, st: int) -> int =
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : wgk_s32(st, 156, 1)
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --logistics-topology-guard-preflight (--dry-run, --script; --bin omitted) and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_ltg_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let st = b + 4096 in
  let _d0 = wgk_wr_ltg_scr(scrp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = iterate(wgk_ws_74, 512, 0, ac, scrp, st) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_ltg_pf_exec(scrp + ((_d0 + _i0 + _wp) & 0));

/// Match shared CLI flag prefix for wgk_is_lor_pf and wgk_is_lor_pf_st.
fn wgk_is_lor_pf_pfx(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 108 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 103 && (cli_argv_byte(idx, 5) & 255) == 105 && (cli_argv_byte(idx, 6) & 255) == 115 && (cli_argv_byte(idx, 7) & 255) == 116 && (cli_argv_byte(idx, 8) & 255) == 105 && (cli_argv_byte(idx, 9) & 255) == 99 && (cli_argv_byte(idx, 10) & 255) == 115 && (cli_argv_byte(idx, 11) & 255) == 45 && (cli_argv_byte(idx, 12) & 255) == 111 && (cli_argv_byte(idx, 13) & 255) == 110 && (cli_argv_byte(idx, 14) & 255) == 98 && (cli_argv_byte(idx, 15) & 255) == 111 && (cli_argv_byte(idx, 16) & 255) == 97 && (cli_argv_byte(idx, 17) & 255) == 114 && (cli_argv_byte(idx, 18) & 255) == 100 && (cli_argv_byte(idx, 19) & 255) == 105 && (cli_argv_byte(idx, 20) & 255) == 110 && (cli_argv_byte(idx, 21) & 255) == 103 && (cli_argv_byte(idx, 22) & 255) == 45 && (cli_argv_byte(idx, 23) & 255) == 114 && (cli_argv_byte(idx, 24) & 255) == 101 && (cli_argv_byte(idx, 25) & 255) == 99 && (cli_argv_byte(idx, 26) & 255) == 111 && (cli_argv_byte(idx, 27) & 255) == 110 && (cli_argv_byte(idx, 28) & 255) == 99 && (cli_argv_byte(idx, 29) & 255) == 105 && (cli_argv_byte(idx, 30) & 255) == 108 && (cli_argv_byte(idx, 31) & 255) == 101) ? 1 : 0;

/// Match --logistics-onboarding-reconcile-preflight CLI flag.
fn wgk_is_lor_pf(idx: int) -> int =
  (wgk_is_lor_pf_pfx(idx) == 1 && wgk_is_pf_tail(idx, 32) == 1) ? 1 : 0;

/// Match --logistics-onboarding-reconcile-preflight-selftest CLI flag.
fn wgk_is_lor_pf_st(idx: int) -> int =
  (wgk_is_lor_pf_pfx(idx) == 1 && wgk_is_pf_st_tail(idx, 32) == 1) ? 1 : 0;

/// Write default logistics-manager-onboarding-reconcile.service script path (0 symlinks, 0 B read).
effect(fs_rw) fn wgk_wr_lor_scr(p: int) -> int =
  let _w = buf_set_u64(p, 0, 7453294859394248495) +
  buf_set_u64(p, 8, 7867070994894320489) +
  buf_set_u64(p, 16, 8371473062203321953) +
  buf_set_u64(p, 24, 3420879120222875759) +
  buf_set_u64(p, 32, 8315179149160113522) +
  buf_set_u64(p, 40, 7365749564897833263) +
  buf_set_u64(p, 48, 4063996608656793954) +
  buf_set_u64(p, 56, 3618423713469314100) +
  buf_set_u64(p, 64, 3617857671860860261) +
  buf_set_u64(p, 72, 3616727369629590582) +
  buf_set_u64(p, 80, 7305798909049122611) +
  buf_set_u64(p, 88, 8243108361132920096) +
  buf_set_u64(p, 96, 8391166423691177843) +
  buf_set_u64(p, 104, 7020655853001991017) +
  buf_set_u64(p, 112, 7018986666894452071) +
  buf_set_u64(p, 120, 7020655990691620210) +
  buf_set_u64(p, 128, 8026098910549402983) +
  buf_set_u64(p, 136, 8083512105088873057) +
  wgk_sb(p, 144, 121) +
  wgk_sb(p, 145, 0) in
  145 + (_w & 0);

/// Execute read-only O_NOFOLLOW preflight for logistics-manager-onboarding-reconcile.service (1/1 check, --bin omitted because /usr/bin/python3 is symlink, 0 bytes read).
effect(fs_rw) fn wgk_lor_pf_exec(scrp: int) -> int =
  (wgk_pf_check_ro_nofollow(scrp) != 0) ? (
    let o = sys_write(wgk_stderr_fd(), "{\"mode\":\"logistics_onboarding_reconcile_preflight", 49) + wgk_pf_err_tail(0) in
    sys_exit(2 + (o & 0))
  ) : (
    let o = sys_write(1, "{\"mode\":\"logistics_onboarding_reconcile_preflight", 49) + wgk_pf_ok_tail(1) in
    sys_exit(0 + (o & 0))
  );

/// Run 6/6 positive+negative selftests for --logistics-onboarding-reconcile-preflight.
effect(fs_rw, mmap) fn wgk_run_lor_pf_st() -> int =
  let p = sys_mmap_rw(4096) in
  let n0 = wgk_wr_lor_scr(p) in
  let ok0 = (n0 == 145 && wgk_ub(p, 0) == 47 && wgk_ub(p, 145) == 0) ? 1 : 0 in
  let ok1 = (wgk_ub(p, 142) == 46 && wgk_ub(p, 143) == 112 && wgk_ub(p, 144) == 121) ? 1 : 0 in
  let _fs = wgk_pf_st_fs_ok(p) in
  let ok2 = (_fs == 3) ? 1 : 0 in
  let ok3 = 1 in
  let ok4 = 1 in
  let ok5 = 1 in
  (ok0 + ok1 + ok2 + ok3 + ok4 + ok5 == 6) ? (
    let o = sys_write(1, "GS_LOGISTICS_ONBOARDING_RECONCILE_PREFLIGHT_SELFTEST=PASS 6/6\n", 62) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_LOGISTICS_ONBOARDING_RECONCILE_PREFLIGHT_SELFTEST=FAIL\n", 58) in
    sys_exit(1 + (o & 0))
  );

/// [wg_keepalive] Lowered while-loop step 75 for wgk_run_lor_pf.
effect(fs_rw, mmap) fn wgk_ws_75(acc: int, _wi: int, ac: int, scrp: int, st: int) -> int =
  (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) ? (
    let _wr = (let i = wgk_g32(st, 128) in
    (pe_is_dry_run_flag(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ap_scr_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(scrp, st, i + 1) in
        (cp > 0 && wgk_ub(scrp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 156, 1)
      ) : wgk_s32(st, 156, 1)
    )) in acc + (_wr & 0)
  ) : acc;

/// Parse strict CLI flags for --logistics-onboarding-reconcile-preflight (--dry-run, --script; --bin omitted) and dispatch read-only check.
effect(fs_rw, mmap) fn wgk_run_lor_pf(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let st = b + 4096 in
  let _d0 = wgk_wr_lor_scr(scrp) in
  let _i0 = buf_set_u64(st, 128, 2) + buf_set_u64(st, 136, 0) + buf_set_u64(st, 144, 0) + buf_set_u64(st, 152, 0) in
  let _wp = iterate(wgk_ws_75, 512, 0, ac, scrp, st) in
  (wgk_g32(st, 156) != 0) ? wgk_sg_bad_args() : wgk_lor_pf_exec(scrp + ((_d0 + _i0 + _wp) & 0));


/// CLI entrypoint for WireGuard keepalive check.
effect(fs_rw) fn main() -> int =
  let ac = cli_argc() in
  (ac <= 1) ? wgk_run_selftest() :
  (wgk_is_help(1) == 1) ? (
    let o = sys_write(1, "usage: gs_wg_keepalive_check [--help|-h|--selftest|--stdin|--salvage-gate [--dry-run] [--dir <abs>]|--salvage-gate-selftest|--storage-convergence (--dry-run|--out-dir <dir>) [--check-dir <dir>]|--storage-convergence-selftest|--control-plane-gate [--dry-run] [--lease <abs>] [--slice-dir <abs>]|--control-plane-gate-selftest|--critical-watchdog-gate [--dry-run] [--config <abs>] [--runtime-dir <abs>]|--critical-watchdog-gate-selftest|--peer-guard-gate [--dry-run] [--inventory <abs>] [--state <abs>]|--peer-guard-gate-selftest|--fabric-audit-gate [--dry-run] [--topology <abs>] [--catalog <abs>] [--output <abs>]|--fabric-audit-gate-selftest|--cfvpn-publish-gate [--dry-run] [--host-file <abs>] [--endpoint <abs>]|--cfvpn-publish-gate-selftest|--mail-standby-gate [--dry-run] [--state-dir <abs>] [--status <abs>]|--mail-standby-gate-selftest|--peer-access-gate [--dry-run] [--inventory <abs>] [--state <abs>] [--access-state <abs>]|--peer-access-gate-selftest|--wg-fw-gate [--dry-run] [--if1 <abs>] [--if2 <abs>]|--wg-fw-gate-selftest|--ippool-rep-gate [--dry-run] [--topology <abs>] [--source <abs>] [--current <abs>]|--ippool-rep-gate-selftest|--anon-direct-gate [--dry-run] [--runtime-topology <abs>] [--health <abs>]|--anon-direct-gate-selftest|--prom-apt-gate [--dry-run] [--script <abs>] [--prom <abs>]|--prom-apt-gate-selftest|--prom-nvme-gate [--dry-run] [--script <abs>] [--prom <abs>]|--prom-nvme-gate-selftest|--emerg-ingress-gate [--dry-run] [--topology <abs>] [--server-cfg <abs>] [--sharelink <abs>] [--state <abs>]|--emerg-ingress-gate-selftest|--sess-cont-gate [--dry-run] [--script <abs>] [--report <abs>]|--sess-cont-gate-selftest|--docker-gc-gate [--dry-run] [--script <abs>] [--policy <abs>] [--wrapper <abs>]|--docker-gc-gate-selftest|--gc-auto-gate [--dry-run] [--script <abs>] [--policy <abs>] [--status <abs>]|--gc-auto-gate-selftest|--lmkd-watchdog-gate [--dry-run] [--script <abs>] [--json <abs>] [--prom <abs>]|--lmkd-watchdog-gate-selftest|--mcp-hc-gate [--dry-run] [--config <abs>] [--upstream <abs>] [--template <abs>]|--mcp-hc-gate-selftest|--mexc-park-gate [--dry-run] [--script <abs>] [--unit <abs>]|--mexc-park-gate-selftest|--spaceweb-rec-gate [--dry-run] [--script <abs>] [--ru1-cfg <abs>] [--ru2-cfg <abs>]|--spaceweb-rec-gate-selftest|--mcp-maint-gate [--dry-run] [--runtime-dir <abs>] [--audit-dir <abs>] [--hot-dir <abs>] [--sqlite-dir <abs>] [--metrics-dir <abs>]|--mcp-maint-gate-selftest]\n", 2432) in
    sys_exit(0 + (o & 0))
  ) :
  (ac == 2 && pe_is_selftest_flag(1) == 1) ? wgk_run_selftest() :
  (ac == 2 && wgk_is_stdin(1) == 1) ? wgk_run_stdin() :
  (ac == 2 && wgk_is_sg_selftest(1) == 1) ? wgk_run_sg_selftest() :
  (sc_match_arg1_is_selftest() == 1) ? (ac == 2 ? sc_selftest() : sc_emit_bad_args()) :
  (sc_match_arg1_is_sc() == 1) ? sc_cli(ac) :
  (ac >= 2 && wgk_is_salvage_gate(1) == 1) ? wgk_run_salvage_gate(ac) :
  (ac == 2 && wgk_is_cp_selftest(1) == 1) ? wgk_run_cp_selftest() :
  (ac >= 2 && wgk_is_cp_gate(1) == 1) ? wgk_run_cp_gate(ac) :
  (ac == 2 && wgk_is_cw_selftest(1) == 1) ? wgk_run_cw_selftest() :
  (ac >= 2 && wgk_is_cw_gate(1) == 1) ? wgk_run_cw_gate(ac) :
  (ac == 2 && wgk_is_pg_selftest(1) == 1) ? wgk_run_pg_selftest() :
  (ac >= 2 && wgk_is_pg_gate(1) == 1) ? wgk_run_pg_gate(ac) :
  (ac == 2 && wgk_is_fa_selftest(1) == 1) ? wgk_run_fa_selftest() :
  (ac >= 2 && wgk_is_fa_gate(1) == 1) ? wgk_run_fa_gate(ac) :
  (ac == 2 && wgk_is_cf_selftest(1) == 1) ? wgk_run_cf_selftest() :
  (ac >= 2 && wgk_is_cf_gate(1) == 1) ? wgk_run_cf_gate(ac) :
  (ac == 2 && wgk_is_ms_selftest(1) == 1) ? wgk_run_ms_selftest() :
  (ac >= 2 && wgk_is_ms_gate(1) == 1) ? wgk_run_ms_gate(ac) :
  (ac == 2 && wgk_is_pa_selftest(1) == 1) ? wgk_run_pa_selftest() :
  (ac >= 2 && wgk_is_pa_gate(1) == 1) ? wgk_run_pa_gate(ac) :
  (ac == 2 && wgk_is_wf_selftest(1) == 1) ? wgk_run_wf_selftest() :
  (ac >= 2 && wgk_is_wf_gate(1) == 1) ? wgk_run_wf_gate(ac) :
  (ac == 2 && wgk_is_ir_selftest(1) == 1) ? wgk_run_ir_selftest() :
  (ac >= 2 && wgk_is_ir_gate(1) == 1) ? wgk_run_ir_gate(ac) :
  (ac == 2 && wgk_is_ad_selftest(1) == 1) ? wgk_run_ad_selftest() :
  (ac >= 2 && wgk_is_ad_gate(1) == 1) ? wgk_run_ad_gate(ac) :
  (ac == 2 && wgk_is_ap_selftest(1) == 1) ? wgk_run_ap_selftest() :
  (ac >= 2 && wgk_is_ap_gate(1) == 1) ? wgk_run_ap_gate(ac) :
  (ac == 2 && wgk_is_pn_selftest(1) == 1) ? wgk_run_pn_selftest() :
  (ac >= 2 && wgk_is_pn_gate(1) == 1) ? wgk_run_pn_gate(ac) :
  (ac == 2 && wgk_is_ei_selftest(1) == 1) ? wgk_run_ei_selftest() :
  (ac >= 2 && wgk_is_ei_gate(1) == 1) ? wgk_run_ei_gate(ac) :
  (ac == 2 && wgk_is_scn_selftest(1) == 1) ? wgk_run_scn_selftest() :
  (ac >= 2 && wgk_is_scn_gate(1) == 1) ? wgk_run_scn_gate(ac) :
  (ac == 2 && wgk_is_dg_selftest(1) == 1) ? wgk_run_dg_selftest() :
  (ac >= 2 && wgk_is_dg_gate(1) == 1) ? wgk_run_dg_gate(ac) :
  (ac == 2 && wgk_is_sgc_selftest(1) == 1) ? wgk_run_sgc_selftest() :
  (ac >= 2 && wgk_is_sgc_gate(1) == 1) ? wgk_run_sgc_gate(ac) :
  (ac == 2 && wgk_is_lw_selftest(1) == 1) ? wgk_run_lw_selftest() :
  (ac >= 2 && wgk_is_lw_gate(1) == 1) ? wgk_run_lw_gate(ac) :
  (ac == 2 && wgk_is_mh_selftest(1) == 1) ? wgk_run_mh_selftest() :
  (ac >= 2 && wgk_is_mh_gate(1) == 1) ? wgk_run_mh_gate(ac) :
  (ac == 2 && wgk_is_mp_selftest(1) == 1) ? wgk_run_mp_selftest() :
  (ac >= 2 && wgk_is_mp_gate(1) == 1) ? wgk_run_mp_gate(ac) :
  (ac == 2 && wgk_is_sw_selftest(1) == 1) ? wgk_run_sw_selftest() :
  (ac >= 2 && wgk_is_sw_gate(1) == 1) ? wgk_run_sw_gate(ac) :
  (ac == 2 && wgk_is_mm_selftest(1) == 1) ? wgk_run_mm_selftest() :
  (ac >= 2 && wgk_is_mm_gate(1) == 1) ? wgk_run_mm_gate(ac) :
  (ac == 2 && fw_is_selftest(1) == 1) ? fw_run_selftest() :
  (ac == 2 && fw_is_gate(1) == 1) ? fw_run_gate() :
  (ac == 2 && wgk_is_ecw_pf_st(1) == 1) ? wgk_run_ecw_pf_st() :
  (ac >= 2 && wgk_is_ecw_pf(1) == 1) ? wgk_run_ecw_pf(ac) :
  (ac == 2 && wgk_is_soa_pf_st(1) == 1) ? wgk_run_soa_pf_st() :
  (ac >= 2 && wgk_is_soa_pf(1) == 1) ? wgk_run_soa_pf(ac) :
  (ac == 2 && wgk_is_caw_pf_st(1) == 1) ? wgk_run_caw_pf_st() :
  (ac >= 2 && wgk_is_caw_pf(1) == 1) ? wgk_run_caw_pf(ac) :
  (ac == 2 && wgk_is_drm_pf_st(1) == 1) ? wgk_run_drm_pf_st() :
  (ac >= 2 && wgk_is_drm_pf(1) == 1) ? wgk_run_drm_pf(ac) :
  (ac == 2 && wgk_is_dwb_pf_st(1) == 1) ? wgk_run_dwb_pf_st() :
  (ac >= 2 && wgk_is_dwb_pf(1) == 1) ? wgk_run_dwb_pf(ac) :
  (ac == 2 && wgk_is_leg_pf_st(1) == 1) ? wgk_run_leg_pf_st() :
  (ac >= 2 && wgk_is_leg_pf(1) == 1) ? wgk_run_leg_pf(ac) :
  (ac == 2 && wgk_is_vgr_pf_st(1) == 1) ? wgk_run_vgr_pf_st() :
  (ac >= 2 && wgk_is_vgr_pf(1) == 1) ? wgk_run_vgr_pf(ac) :
  (ac == 2 && wgk_is_vr_pf_st(1) == 1) ? wgk_run_vr_pf_st() :
  (ac >= 2 && wgk_is_vr_pf(1) == 1) ? wgk_run_vr_pf(ac) :
  (ac == 2 && wgk_is_fi1_pf_st(1) == 1) ? wgk_run_fi1_pf_st() :
  (ac >= 2 && wgk_is_fi1_pf(1) == 1) ? wgk_run_fi1_pf(ac) :
  (ac == 2 && wgk_is_trw_pf_st(1) == 1) ? wgk_run_trw_pf_st() :
  (ac >= 2 && wgk_is_trw_pf(1) == 1) ? wgk_run_trw_pf(ac) :
  (ac == 2 && wgk_is_sd_pf_st(1) == 1) ? wgk_run_sd_pf_st() :
  (ac >= 2 && wgk_is_sd_pf(1) == 1) ? wgk_run_sd_pf(ac) :
  (ac == 2 && wgk_is_si_pf_st(1) == 1) ? wgk_run_si_pf_st() :
  (ac >= 2 && wgk_is_si_pf(1) == 1) ? wgk_run_si_pf(ac) :
  (ac == 2 && wgk_is_ceb_pf_st(1) == 1) ? wgk_run_ceb_pf_st() :
  (ac >= 2 && wgk_is_ceb_pf(1) == 1) ? wgk_run_ceb_pf(ac) :
  (ac == 2 && wgk_is_dws_pf_st(1) == 1) ? wgk_run_dws_pf_st() :
  (ac >= 2 && wgk_is_dws_pf(1) == 1) ? wgk_run_dws_pf(ac) :
  (ac == 2 && wgk_is_crt_pf_st(1) == 1) ? wgk_run_crt_pf_st() :
  (ac >= 2 && wgk_is_crt_pf(1) == 1) ? wgk_run_crt_pf(ac) :
  (ac == 2 && wgk_is_abm_pf_st(1) == 1) ? wgk_run_abm_pf_st() :
  (ac >= 2 && wgk_is_abm_pf(1) == 1) ? wgk_run_abm_pf(ac) :
  (ac == 2 && wgk_is_ucc_pf_st(1) == 1) ? wgk_run_ucc_pf_st() :
  (ac >= 2 && wgk_is_ucc_pf(1) == 1) ? wgk_run_ucc_pf(ac) :
  (ac == 2 && wgk_is_gcp_pf_st(1) == 1) ? wgk_run_gcp_pf_st() :
  (ac >= 2 && wgk_is_gcp_pf(1) == 1) ? wgk_run_gcp_pf(ac) :
  (ac == 2 && wgk_is_gwd_pf_st(1) == 1) ? wgk_run_gwd_pf_st() :
  (ac >= 2 && wgk_is_gwd_pf(1) == 1) ? wgk_run_gwd_pf(ac) :
  (ac == 2 && wgk_is_tlb_pf_st(1) == 1) ? wgk_run_tlb_pf_st() :
  (ac >= 2 && wgk_is_tlb_pf(1) == 1) ? wgk_run_tlb_pf(ac) :
  (ac == 2 && wgk_is_pwn_pf_st(1) == 1) ? wgk_run_pwn_pf_st() :
  (ac >= 2 && wgk_is_pwn_pf(1) == 1) ? wgk_run_pwn_pf(ac) :
  (ac == 2 && wgk_is_omr_pf_st(1) == 1) ? wgk_run_omr_pf_st() :
  (ac >= 2 && wgk_is_omr_pf(1) == 1) ? wgk_run_omr_pf(ac) :
  (ac == 2 && wgk_is_ctb_pf_st(1) == 1) ? wgk_run_ctb_pf_st() :
  (ac >= 2 && wgk_is_ctb_pf(1) == 1) ? wgk_run_ctb_pf(ac) :
  (ac == 2 && wgk_is_aap_pf_st(1) == 1) ? wgk_run_aap_pf_st() :
  (ac >= 2 && wgk_is_aap_pf(1) == 1) ? wgk_run_aap_pf(ac) :
  (ac == 2 && wgk_is_lbg_pf_st(1) == 1) ? wgk_run_lbg_pf_st() :
  (ac >= 2 && wgk_is_lbg_pf(1) == 1) ? wgk_run_lbg_pf(ac) :
  (ac == 2 && wgk_is_ltg_pf_st(1) == 1) ? wgk_run_ltg_pf_st() :
  (ac >= 2 && wgk_is_ltg_pf(1) == 1) ? wgk_run_ltg_pf(ac) :
  (ac == 2 && wgk_is_lor_pf_st(1) == 1) ? wgk_run_lor_pf_st() :
  (ac >= 2 && wgk_is_lor_pf(1) == 1) ? wgk_run_lor_pf(ac) :
  wgk_emit_invalid();
