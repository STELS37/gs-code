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

effect(mmap) fn wgk_ub(b: int, o: int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn wgk_sb(b: int, o: int, v: int) -> int = buf_set_byte(b, o, v & 255);

// 32-bit unsigned LE scratchpad accessors (no libc, no recursion).
effect(mmap) fn wgk_g32(b: int, o: int) -> int =
  wgk_ub(b, o) |
  (wgk_ub(b, o + 1) << 8) |
  (wgk_ub(b, o + 2) << 16) |
  (wgk_ub(b, o + 3) << 24);

effect(mmap) fn wgk_s32(b: int, o: int, v: int) -> int =
  let _0 = wgk_sb(b, o, v & 255) in
  let _1 = wgk_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = wgk_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = wgk_sb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

// Scratchpad slots at b + 65536 (offsets in bytes, stride 4).
// 0: pos, 4: nl, 8: le, 12: rc, 16: got, 20: nread, 24: p, 28: col
// 32: ep_s, 36: ep_e, 40: ka_s, 44: ka_e, 48: acc, 52: valid, 56: bad, 60: cur_s

effect(mmap) fn wgk_is_none(b: int, s: int, e: int) -> int =
  ((e - s) == 6 &&
   wgk_ub(b, s) == 40 &&
   wgk_ub(b, s + 1) == 110 &&
   wgk_ub(b, s + 2) == 111 &&
   wgk_ub(b, s + 3) == 110 &&
   wgk_ub(b, s + 4) == 101 &&
   wgk_ub(b, s + 5) == 41) ? 1 : 0;

effect(mmap) fn wgk_is_off(b: int, s: int, e: int) -> int =
  ((e - s) == 3 &&
   wgk_ub(b, s) == 111 &&
   wgk_ub(b, s + 1) == 102 &&
   wgk_ub(b, s + 2) == 102) ? 1 : 0;

// Check one peer line [ls, le) using scratchpad at st = b + 65536.
// Returns 0 (OK / ignored) or 2 (violation).
effect(mmap) fn wgk_check_line(b: int, st: int, ls: int, le: int) -> int =
  let _a = wgk_s32(st, 24, ls) in
  let _b = wgk_s32(st, 28, 0) in
  let _c = wgk_s32(st, 32, 0) in
  let _d = wgk_s32(st, 36, 0) in
  let _e = wgk_s32(st, 40, 0) in
  let _f = wgk_s32(st, 44, 0) in
  let _g = wgk_s32(st, 60, ls) in
  let _w1 = while (wgk_g32(st, 24) <= le) {
    let p = wgk_g32(st, 24) in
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
    wgk_s32(st, 24, p + 1) + (_u & 0)
  } in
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
      let _w2 = while (wgk_g32(st, 24) < ka_e) {
        let p = wgk_g32(st, 24) in
        let ch = wgk_ub(b, p) in
        let okd = (ch >= 48 && ch <= 57) ? 1 : 0 in
        let _upd = (okd == 1) ? (
          let acc = wgk_g32(st, 48) in
          let _na = (acc < 100000000) ? (acc * 10 + (ch - 48)) : acc in
          wgk_s32(st, 48, _na) + wgk_s32(st, 52, 1)
        ) : wgk_s32(st, 56, 1) in
        wgk_s32(st, 24, p + 1) + (_upd & 0)
      } in
      let _d2 = (_p0 + _p1 + _p2 + _p3 + _w2) & 0 in
      let valid = wgk_g32(st, 52) in
      let bad = wgk_g32(st, 56) in
      let acc = wgk_g32(st, 48) in
      (bad == 0 && valid == 1 && acc > 0) ? (0 + _dep + _d2) : (2 + _dep + _d2)
    )
  );

// Check full buffer b[0..n) line by line. Returns 0 or 2.
effect(mmap) fn wgk_check_buf(b: int, st: int, n: int) -> int =
  let _0 = wgk_s32(st, 0, 0) in
  let _1 = wgk_s32(st, 12, 0) in
  let _w = while (wgk_g32(st, 0) < n && wgk_g32(st, 12) == 0) {
    let pos = wgk_g32(st, 0) in
    let _nl0 = wgk_s32(st, 4, pos) in
    let _wn = while (wgk_g32(st, 4) < n && wgk_ub(b, wgk_g32(st, 4)) != 10) {
      wgk_s32(st, 4, wgk_g32(st, 4) + 1)
    } in
    let nl = wgk_g32(st, 4) in
    let le = (nl > pos && wgk_ub(b, nl - 1) == 13) ? (nl - 1) : nl in
    let rc = (le > pos) ? wgk_check_line(b, st, pos, le) : 0 in
    let _ur = (rc != 0) ? wgk_s32(st, 12, 2) : 0 in
    wgk_s32(st, 0, nl + 1) + ((_nl0 + _wn + _ur) & 0)
  } in
  wgk_g32(st, 12) + ((_0 + _1 + _w) & 0);

effect(fs_rw) fn wgk_read_all_stdin(b: int, st: int, cap: int) -> int =
  let _0 = wgk_s32(st, 16, 0) in
  let _1 = wgk_s32(st, 20, 1) in
  let _w = while (wgk_g32(st, 16) < cap && wgk_g32(st, 20) > 0) {
    let got = wgk_g32(st, 16) in
    let n = sys_read(0, b + got, cap - got) in
    let _sn = wgk_s32(st, 20, n) in
    let _sg = (n > 0) ? wgk_s32(st, 16, got + n) : 0 in
    (_sn + _sg) & 0
  } in
  wgk_g32(st, 16) + ((_0 + _1 + _w) & 0);

// Selftest fixture builders.
// ep_mode: 0="1:5", 1="(none)"
// ka_mode: 0="25", 1="off", 2="0", 3=""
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

effect(mmap) fn wgk_write_peer(b: int, o: int, ep_mode: int, ka_mode: int) -> int =
  let _0 = wgk_sb(b, o, 119) in
  let _1 = wgk_sb(b, o + 1, 9) in
  let _2 = wgk_sb(b, o + 2, 112) in
  let _3 = wgk_sb(b, o + 3, 9) in
  let _4 = wgk_sb(b, o + 4, 107) in
  let _5 = wgk_sb(b, o + 5, 9) in
  let o1 = wgk_write_ep(b, o + 6 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0), ep_mode) in
  let _6 = wgk_sb(b, o1, 9) in
  let _7 = wgk_sb(b, o1 + 1, 97) in
  let _8 = wgk_sb(b, o1 + 2, 9) in
  let _9 = wgk_sb(b, o1 + 3, 48) in
  let _10 = wgk_sb(b, o1 + 4, 9) in
  let _11 = wgk_sb(b, o1 + 5, 48) in
  let _12 = wgk_sb(b, o1 + 6, 9) in
  let _13 = wgk_sb(b, o1 + 7, 48) in
  let _14 = wgk_sb(b, o1 + 8, 9) in
  let o2 = wgk_write_ka(b, o1 + 9 + ((_6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14) & 0), ka_mode) in
  let _15 = wgk_sb(b, o2, 10) in
  o2 + 1 + (_15 & 0);

effect(mmap) fn wgk_write_iface(b: int, o: int) -> int =
  let _0 = wgk_sb(b, o, 119) in
  let _1 = wgk_sb(b, o + 1, 9) in
  let _2 = wgk_sb(b, o + 2, 112) in
  let _3 = wgk_sb(b, o + 3, 9) in
  let _4 = wgk_sb(b, o + 4, 107) in
  let _5 = wgk_sb(b, o + 5, 9) in
  let _6 = wgk_sb(b, o + 6, 48) in
  let _7 = wgk_sb(b, o + 7, 9) in
  let _8 = wgk_sb(b, o + 8, 111) in
  let _9 = wgk_sb(b, o + 9, 10) in
  o + 10 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

effect(fs_rw) fn wgk_selftest(seed: int) -> int =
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

fn wgk_is_selftest(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 115 &&
   (cli_argv_byte(idx, 3) & 255) == 101 &&
   (cli_argv_byte(idx, 4) & 255) == 108 &&
   (cli_argv_byte(idx, 5) & 255) == 102 &&
   (cli_argv_byte(idx, 6) & 255) == 116 &&
   (cli_argv_byte(idx, 7) & 255) == 101 &&
   (cli_argv_byte(idx, 8) & 255) == 115 &&
   (cli_argv_byte(idx, 9) & 255) == 116 &&
   (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

fn wgk_is_stdin(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 115 &&
   (cli_argv_byte(idx, 3) & 255) == 116 &&
   (cli_argv_byte(idx, 4) & 255) == 100 &&
   (cli_argv_byte(idx, 5) & 255) == 105 &&
   (cli_argv_byte(idx, 6) & 255) == 110 &&
   (cli_argv_byte(idx, 7) & 255) == 0) ? 1 : 0;

effect(fs_rw) fn wgk_emit_invalid() -> int =
  let o = sys_write(2, "{\"ok\":false,\"tool\":\"gs-wg-keepalive-check\",\"salt\":131931,\"code\":5,\"reason\":\"invalid_args\"}\n", 91) in
  sys_exit(5 + (o & 0));

effect(fs_rw) fn wgk_run_selftest() -> int =
  let rc = wgk_selftest(131931) in
  (rc == 0) ? (
    let o = sys_write(1, "{\"ok\":true,\"tool\":\"gs-wg-keepalive-check\",\"salt\":131931,\"selftest\":\"8/8\"}\n", 74) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "{\"ok\":false,\"tool\":\"gs-wg-keepalive-check\",\"salt\":131931,\"selftest\":\"fail\"}\n", 76) in
    sys_exit(1 + (o & 0))
  );

effect(fs_rw) fn wgk_run_stdin() -> int =
  let b = sys_mmap_rw(65792) in
  let st = b + 65536 in
  let n = wgk_read_all_stdin(b, st, 65536) in
  let rc = wgk_check_buf(b, st, n) in
  (rc == 0) ? (
    let o = sys_write(1, "{\"ok\":true,\"tool\":\"gs-wg-keepalive-check\",\"salt\":131931,\"reason\":\"all_peers_keepalive_ok\"}\n", 91) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "{\"ok\":false,\"tool\":\"gs-wg-keepalive-check\",\"salt\":131931,\"code\":2,\"reason\":\"peer_missing_keepalive\"}\n", 101) in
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

/// Match literal "--dry-run" at argv[idx] (strict NUL-terminated).
fn wgk_is_dry_run(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 100 &&
   (cli_argv_byte(idx, 3) & 255) == 114 &&
   (cli_argv_byte(idx, 4) & 255) == 121 &&
   (cli_argv_byte(idx, 5) & 255) == 45 &&
   (cli_argv_byte(idx, 6) & 255) == 114 &&
   (cli_argv_byte(idx, 7) & 255) == 117 &&
   (cli_argv_byte(idx, 8) & 255) == 110 &&
   (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Match literal "--dir" at argv[idx] (strict NUL-terminated).
fn wgk_is_dir_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 &&
   (cli_argv_byte(idx, 1) & 255) == 45 &&
   (cli_argv_byte(idx, 2) & 255) == 100 &&
   (cli_argv_byte(idx, 3) & 255) == 105 &&
   (cli_argv_byte(idx, 4) & 255) == 114 &&
   (cli_argv_byte(idx, 5) & 255) == 0) ? 1 : 0;

/// Copy argv[idx] into dst[0..511] NUL-terminated. Returns length (>=0) or (0-1) on overflow/empty.
effect(mmap) fn wgk_copy_argv(dst: int, st: int, idx: int) -> int =
  let _0 = wgk_s32(st, 0, 0) in
  let _1 = wgk_s32(st, 4, 0) in
  let _w = while (wgk_g32(st, 4) == 0 && wgk_g32(st, 0) < 512) {
    let i = wgk_g32(st, 0) in
    let ch = cli_argv_byte(idx, i) & 255 in
    let _s = wgk_sb(dst, i, ch) in
    let _u = (ch == 0) ? wgk_s32(st, 4, 1) : wgk_s32(st, 0, i + 1) in
    (_s + _u) & 0
  } in
  let _dep = (_0 + _1 + _w) & 0 in
  let done = wgk_g32(st, 4) in
  let len = wgk_g32(st, 0) in
  (done == 1 && len > 0) ? (len + _dep) : ((0 - 1) + _dep);

/// Write default salvage dir "/var/lib/server-storage-gc/workspace-salvage\0" into dst.
effect(mmap) fn wgk_write_default_salvage_dir(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) in   // /
  let _1 = wgk_sb(dst, 1, 118) in  // v
  let _2 = wgk_sb(dst, 2, 97) in   // a
  let _3 = wgk_sb(dst, 3, 114) in  // r
  let _4 = wgk_sb(dst, 4, 47) in   // /
  let _5 = wgk_sb(dst, 5, 108) in  // l
  let _6 = wgk_sb(dst, 6, 105) in  // i
  let _7 = wgk_sb(dst, 7, 98) in   // b
  let _8 = wgk_sb(dst, 8, 47) in   // /
  let _9 = wgk_sb(dst, 9, 115) in  // s
  let _10 = wgk_sb(dst, 10, 101) in // e
  let _11 = wgk_sb(dst, 11, 114) in // r
  let _12 = wgk_sb(dst, 12, 118) in // v
  let _13 = wgk_sb(dst, 13, 101) in // e
  let _14 = wgk_sb(dst, 14, 114) in // r
  let _15 = wgk_sb(dst, 15, 45) in  // -
  let _16 = wgk_sb(dst, 16, 115) in // s
  let _17 = wgk_sb(dst, 17, 116) in // t
  let _18 = wgk_sb(dst, 18, 111) in // o
  let _19 = wgk_sb(dst, 19, 114) in // r
  let _20 = wgk_sb(dst, 20, 97) in  // a
  let _21 = wgk_sb(dst, 21, 103) in // g
  let _22 = wgk_sb(dst, 22, 101) in // e
  let _23 = wgk_sb(dst, 23, 45) in  // -
  let _24 = wgk_sb(dst, 24, 103) in // g
  let _25 = wgk_sb(dst, 25, 99) in  // c
  let _26 = wgk_sb(dst, 26, 47) in  // /
  let _27 = wgk_sb(dst, 27, 119) in // w
  let _28 = wgk_sb(dst, 28, 111) in // o
  let _29 = wgk_sb(dst, 29, 114) in // r
  let _30 = wgk_sb(dst, 30, 107) in // k
  let _31 = wgk_sb(dst, 31, 115) in // s
  let _32 = wgk_sb(dst, 32, 112) in // p
  let _33 = wgk_sb(dst, 33, 97) in  // a
  let _34 = wgk_sb(dst, 34, 99) in  // c
  let _35 = wgk_sb(dst, 35, 101) in // e
  let _36 = wgk_sb(dst, 36, 45) in  // -
  let _37 = wgk_sb(dst, 37, 115) in // s
  let _38 = wgk_sb(dst, 38, 97) in  // a
  let _39 = wgk_sb(dst, 39, 108) in // l
  let _40 = wgk_sb(dst, 40, 118) in // v
  let _41 = wgk_sb(dst, 41, 97) in  // a
  let _42 = wgk_sb(dst, 42, 103) in // g
  let _43 = wgk_sb(dst, 43, 101) in // e
  let _44 = wgk_sb(dst, 44, 0) in   // NUL
  44 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26 + _27 + _28 + _29 + _30 + _31 + _32 + _33 + _34 + _35 + _36 + _37 + _38 + _39 + _40 + _41 + _42 + _43 + _44) & 0);

/// Return 1 if linux_dirent64 d_name at offset (off + 19) is "." or "..".
effect(mmap) fn wgk_is_dot_or_dotdot(buf: int, off: int) -> int =
  let c0 = wgk_ub(buf, off + 19) in
  let c1 = wgk_ub(buf, off + 20) in
  let c2 = wgk_ub(buf, off + 21) in
  (c0 == 46 && c1 == 0) ? 1 : ((c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0);

/// Scan getdents64 buffer buf[0..n) for any entry other than "." and "..".
/// Returns 1 if non-empty, 0 if only dot entries.
effect(mmap) fn wgk_sg_scan_dents(buf: int, st: int, n: int) -> int =
  let _0 = wgk_s32(st, 0, 0) in
  let _1 = wgk_s32(st, 4, 0) in
  let _w = while (wgk_g32(st, 0) + 19 < n && wgk_g32(st, 4) == 0) {
    let off = wgk_g32(st, 0) in
    let reclen = wgk_ub(buf, off + 16) | (wgk_ub(buf, off + 17) << 8) in
    (reclen < 20 || off + reclen > n) ? wgk_s32(st, 4, 2) : (
      let is_dot = wgk_is_dot_or_dotdot(buf, off) in
      let _f = (is_dot == 0) ? wgk_s32(st, 4, 1) : 0 in
      wgk_s32(st, 0, off + reclen) + (_f & 0)
    )
  } in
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
effect(fs_rw) fn wgk_run_sg_selftest() -> int =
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
  let o = sys_write(2, "status=error reason=bad_args\n", 29) in
  sys_exit(64 + (o & 0));

/// Execute --salvage-gate directory check on NUL-terminated path at dirp.
effect(fs_rw) fn wgk_sg_check_dir(dirp: int, dents: int, st: int, dry: int) -> int =
  // O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC = 0 | 65536 | 131072 | 524288 = 720896
  let fd = sys_openat(0 - 100, dirp, 720896, 0) in
  (fd < 0) ? (
    let o = sys_write(2, "status=error reason=open_failed\n", 32) in
    sys_exit(2 + (o & 0))
  ) : (
    let _st0 = wgk_s32(st, 64, 0) in
    let _st1 = wgk_s32(st, 68, 0) in
    let _w = while (wgk_g32(st, 64) == 0 && wgk_g32(st, 68) == 0) {
      let n = sys_getdents64(fd, dents, 4096) in
      (n < 0) ? wgk_s32(st, 68, 1) : (
        (n == 0) ? wgk_s32(st, 64, 1) : (
          let r = wgk_sg_scan_dents(dents, st, n) in
          (r == 1) ? wgk_s32(st, 64, 2) : (
            (r < 0) ? wgk_s32(st, 68, 1) : 0
          )
        )
      )
    } in
    let _cl = sys_close(fd + ((_st0 + _st1 + _w) & 0)) in
    let err = wgk_g32(st, 68) in
    let done = wgk_g32(st, 64) in
    (err != 0) ? (
      let o = sys_write(2, "status=error reason=getdents_failed\n", 36) in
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

/// Parse strict CLI flags for --salvage-gate and dispatch directory check.
effect(fs_rw) fn wgk_run_salvage_gate(ac: int) -> int =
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
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 140) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_dir_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
        let cp = wgk_copy_argv(dirp, st, i + 1) in
        (cp > 0 && wgk_ub(dirp, 0) == 47) ? (
          wgk_s32(st, 136, 1) + wgk_s32(st, 128, i + 2)
        ) : wgk_s32(st, 140, 1)
      ) : wgk_s32(st, 140, 1)
    )
  } in
  let _dep = (_def + _i0 + _i1 + _i2 + _i3 + _wp) & 0 in
  let bad = wgk_g32(st, 140) in
  let dry = wgk_g32(st, 132) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_sg_check_dir(dirp, dents, st, dry + _dep);

effect(fs_rw) fn main() -> int =
  let ac = cli_argc() in
  (ac <= 1) ? wgk_run_selftest() :
  (wgk_is_help(1) == 1) ? (
    let o = sys_write(1, "usage: gs_wg_keepalive_check [--help|-h|--selftest|--stdin|--salvage-gate [--dry-run] [--dir <abs>]|--salvage-gate-selftest]\n", 126) in
    sys_exit(0 + (o & 0))
  ) :
  (ac == 2 && wgk_is_selftest(1) == 1) ? wgk_run_selftest() :
  (ac == 2 && wgk_is_stdin(1) == 1) ? wgk_run_stdin() :
  (ac == 2 && wgk_is_sg_selftest(1) == 1) ? wgk_run_sg_selftest() :
  (ac >= 2 && wgk_is_salvage_gate(1) == 1) ? wgk_run_salvage_gate(ac) :
  wgk_emit_invalid();
