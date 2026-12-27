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

// =====================================================================
// Pure-GS zero-libc read-only storage GC convergence (--storage-convergence)
// Mirrors /opt/server-storage-gc/bin/exhaustive-convergence.py (Slice 1):
//   - 9 JSON inputs + exhaustive-convergence-track.json (read-only)
//   - REQUIRED_ZERO_STREAK=3 sweep state machine
//   - Compact sorted JSON summary on stdout; zero live writes
// =====================================================================

effect(mmap)
/// Exact NUL-terminated match for --storage-convergence.
fn sc_is_sc_flag(p:int, n:int) -> int =
  (n == 21 && wgk_ub(p,0)==45 && wgk_ub(p,1)==45 && wgk_ub(p,2)==115 && wgk_ub(p,3)==116 && wgk_ub(p,4)==111 && wgk_ub(p,5)==114 && wgk_ub(p,6)==97 && wgk_ub(p,7)==103 && wgk_ub(p,8)==101 && wgk_ub(p,9)==45 && wgk_ub(p,10)==99 && wgk_ub(p,11)==111 && wgk_ub(p,12)==110 && wgk_ub(p,13)==118 && wgk_ub(p,14)==101 && wgk_ub(p,15)==114 && wgk_ub(p,16)==103 && wgk_ub(p,17)==101 && wgk_ub(p,18)==110 && wgk_ub(p,19)==99 && wgk_ub(p,20)==101) ? 1 : 0;

effect(mmap)
/// Exact NUL-terminated match for --storage-convergence-selftest.
fn sc_is_selftest_flag(p:int, n:int) -> int =
  (n == 30 && wgk_ub(p,0)==45 && wgk_ub(p,1)==45 && wgk_ub(p,2)==115 && wgk_ub(p,3)==116 && wgk_ub(p,4)==111 && wgk_ub(p,5)==114 && wgk_ub(p,6)==97 && wgk_ub(p,7)==103 && wgk_ub(p,8)==101 && wgk_ub(p,9)==45 && wgk_ub(p,10)==99 && wgk_ub(p,11)==111 && wgk_ub(p,12)==110 && wgk_ub(p,13)==118 && wgk_ub(p,14)==101 && wgk_ub(p,15)==114 && wgk_ub(p,16)==103 && wgk_ub(p,17)==101 && wgk_ub(p,18)==110 && wgk_ub(p,19)==99 && wgk_ub(p,20)==101 && wgk_ub(p,21)==45 && wgk_ub(p,22)==115 && wgk_ub(p,23)==101 && wgk_ub(p,24)==108 && wgk_ub(p,25)==102 && wgk_ub(p,26)==116 && wgk_ub(p,27)==101 && wgk_ub(p,28)==115 && wgk_ub(p,29)==116) ? 1 : 0;

effect(mmap)
/// Exact NUL-terminated match for --dry-run.
fn sc_is_dryrun_flag(p:int, n:int) -> int =
  (n == 9 && wgk_ub(p,0)==45 && wgk_ub(p,1)==45 && wgk_ub(p,2)==100 && wgk_ub(p,3)==114 && wgk_ub(p,4)==121 && wgk_ub(p,5)==45 && wgk_ub(p,6)==114 && wgk_ub(p,7)==117 && wgk_ub(p,8)==110) ? 1 : 0;

effect(mmap)
/// Exact NUL-terminated match for --check-dir.
fn sc_is_check_dir_flag(p:int, n:int) -> int =
  (n == 11 && wgk_ub(p,0)==45 && wgk_ub(p,1)==45 && wgk_ub(p,2)==99 && wgk_ub(p,3)==104 && wgk_ub(p,4)==101 && wgk_ub(p,5)==99 && wgk_ub(p,6)==107 && wgk_ub(p,7)==45 && wgk_ub(p,8)==100 && wgk_ub(p,9)==105 && wgk_ub(p,10)==114) ? 1 : 0;

effect(mmap)
/// Matches 4-byte JSON literal true.
fn sc_is_true_4(p:int, n:int) -> int =
  (n == 4 && wgk_ub(p,0)==116 && wgk_ub(p,1)==114 && wgk_ub(p,2)==117 && wgk_ub(p,3)==101) ? 1 : 0;

effect(mmap)
/// Matches sweep scope targeted-or-dry-run.
fn sc_is_targeted_scope(p:int, n:int) -> int =
  (n == 19 && wgk_ub(p,0)==116 && wgk_ub(p,1)==97 && wgk_ub(p,2)==114 && wgk_ub(p,3)==103 && wgk_ub(p,4)==101 && wgk_ub(p,5)==116 && wgk_ub(p,6)==101 && wgk_ub(p,7)==100 && wgk_ub(p,8)==45 && wgk_ub(p,9)==111 && wgk_ub(p,10)==114 && wgk_ub(p,11)==45 && wgk_ub(p,12)==100 && wgk_ub(p,13)==114 && wgk_ub(p,14)==121 && wgk_ub(p,15)==45 && wgk_ub(p,16)==114 && wgk_ub(p,17)==117 && wgk_ub(p,18)==110) ? 1 : 0;


effect(mmap)
/// Writes default /var/lib/server-storage-gc path.
fn sc_w_def_dir(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 47) | wgk_sb(b, off + 1, 118) | wgk_sb(b, off + 2, 97) | wgk_sb(b, off + 3, 114) | wgk_sb(b, off + 4, 47) | wgk_sb(b, off + 5, 108) | wgk_sb(b, off + 6, 105) | wgk_sb(b, off + 7, 98) in
  let u1 = wgk_sb(b, off + 8, 47) | wgk_sb(b, off + 9, 115) | wgk_sb(b, off + 10, 101) | wgk_sb(b, off + 11, 114) | wgk_sb(b, off + 12, 118) | wgk_sb(b, off + 13, 101) | wgk_sb(b, off + 14, 114) | wgk_sb(b, off + 15, 45) in
  let u2 = wgk_sb(b, off + 16, 115) | wgk_sb(b, off + 17, 116) | wgk_sb(b, off + 18, 111) | wgk_sb(b, off + 19, 114) | wgk_sb(b, off + 20, 97) | wgk_sb(b, off + 21, 103) | wgk_sb(b, off + 22, 101) | wgk_sb(b, off + 23, 45) in
  let u3 = wgk_sb(b, off + 24, 103) | wgk_sb(b, off + 25, 99) in
  26 + ((u0 | u1 | u2 | u3) & 0);

effect(mmap)
/// Writes track filename.
fn sc_w_f_track(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 101) | wgk_sb(b, off + 1, 120) | wgk_sb(b, off + 2, 104) | wgk_sb(b, off + 3, 97) | wgk_sb(b, off + 4, 117) | wgk_sb(b, off + 5, 115) | wgk_sb(b, off + 6, 116) | wgk_sb(b, off + 7, 105) in
  let u1 = wgk_sb(b, off + 8, 118) | wgk_sb(b, off + 9, 101) | wgk_sb(b, off + 10, 45) | wgk_sb(b, off + 11, 99) | wgk_sb(b, off + 12, 111) | wgk_sb(b, off + 13, 110) | wgk_sb(b, off + 14, 118) | wgk_sb(b, off + 15, 101) in
  let u2 = wgk_sb(b, off + 16, 114) | wgk_sb(b, off + 17, 103) | wgk_sb(b, off + 18, 101) | wgk_sb(b, off + 19, 110) | wgk_sb(b, off + 20, 99) | wgk_sb(b, off + 21, 101) | wgk_sb(b, off + 22, 45) | wgk_sb(b, off + 23, 116) in
  let u3 = wgk_sb(b, off + 24, 114) | wgk_sb(b, off + 25, 97) | wgk_sb(b, off + 26, 99) | wgk_sb(b, off + 27, 107) | wgk_sb(b, off + 28, 46) | wgk_sb(b, off + 29, 106) | wgk_sb(b, off + 30, 115) | wgk_sb(b, off + 31, 111) in
  let u4 = wgk_sb(b, off + 32, 110) in
  33 + ((u0 | u1 | u2 | u3 | u4) & 0);

effect(mmap)
/// Writes github-salvage-offload.json filename.
fn sc_w_f_gh(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 103) | wgk_sb(b, off + 1, 105) | wgk_sb(b, off + 2, 116) | wgk_sb(b, off + 3, 104) | wgk_sb(b, off + 4, 117) | wgk_sb(b, off + 5, 98) | wgk_sb(b, off + 6, 45) | wgk_sb(b, off + 7, 115) in
  let u1 = wgk_sb(b, off + 8, 97) | wgk_sb(b, off + 9, 108) | wgk_sb(b, off + 10, 118) | wgk_sb(b, off + 11, 97) | wgk_sb(b, off + 12, 103) | wgk_sb(b, off + 13, 101) | wgk_sb(b, off + 14, 45) | wgk_sb(b, off + 15, 111) in
  let u2 = wgk_sb(b, off + 16, 102) | wgk_sb(b, off + 17, 102) | wgk_sb(b, off + 18, 108) | wgk_sb(b, off + 19, 111) | wgk_sb(b, off + 20, 97) | wgk_sb(b, off + 21, 100) | wgk_sb(b, off + 22, 46) | wgk_sb(b, off + 23, 106) in
  let u3 = wgk_sb(b, off + 24, 115) | wgk_sb(b, off + 25, 111) | wgk_sb(b, off + 26, 110) in
  27 + ((u0 | u1 | u2 | u3) & 0);

effect(mmap)
/// Writes trading-public-data-gc.json filename.
fn sc_w_f_tr(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 116) | wgk_sb(b, off + 1, 114) | wgk_sb(b, off + 2, 97) | wgk_sb(b, off + 3, 100) | wgk_sb(b, off + 4, 105) | wgk_sb(b, off + 5, 110) | wgk_sb(b, off + 6, 103) | wgk_sb(b, off + 7, 45) in
  let u1 = wgk_sb(b, off + 8, 112) | wgk_sb(b, off + 9, 117) | wgk_sb(b, off + 10, 98) | wgk_sb(b, off + 11, 108) | wgk_sb(b, off + 12, 105) | wgk_sb(b, off + 13, 99) | wgk_sb(b, off + 14, 45) | wgk_sb(b, off + 15, 100) in
  let u2 = wgk_sb(b, off + 16, 97) | wgk_sb(b, off + 17, 116) | wgk_sb(b, off + 18, 97) | wgk_sb(b, off + 19, 45) | wgk_sb(b, off + 20, 103) | wgk_sb(b, off + 21, 99) | wgk_sb(b, off + 22, 46) | wgk_sb(b, off + 23, 106) in
  let u3 = wgk_sb(b, off + 24, 115) | wgk_sb(b, off + 25, 111) | wgk_sb(b, off + 26, 110) in
  27 + ((u0 | u1 | u2 | u3) & 0);

effect(mmap)
/// Writes myvpn-cache-direct.json filename.
fn sc_w_f_md(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 109) | wgk_sb(b, off + 1, 121) | wgk_sb(b, off + 2, 118) | wgk_sb(b, off + 3, 112) | wgk_sb(b, off + 4, 110) | wgk_sb(b, off + 5, 45) | wgk_sb(b, off + 6, 99) | wgk_sb(b, off + 7, 97) in
  let u1 = wgk_sb(b, off + 8, 99) | wgk_sb(b, off + 9, 104) | wgk_sb(b, off + 10, 101) | wgk_sb(b, off + 11, 45) | wgk_sb(b, off + 12, 100) | wgk_sb(b, off + 13, 105) | wgk_sb(b, off + 14, 114) | wgk_sb(b, off + 15, 101) in
  let u2 = wgk_sb(b, off + 16, 99) | wgk_sb(b, off + 17, 116) | wgk_sb(b, off + 18, 46) | wgk_sb(b, off + 19, 106) | wgk_sb(b, off + 20, 115) | wgk_sb(b, off + 21, 111) | wgk_sb(b, off + 22, 110) in
  23 + ((u0 | u1 | u2) & 0);

effect(mmap)
/// Writes myvpn-cache-recovery.json filename.
fn sc_w_f_mr(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 109) | wgk_sb(b, off + 1, 121) | wgk_sb(b, off + 2, 118) | wgk_sb(b, off + 3, 112) | wgk_sb(b, off + 4, 110) | wgk_sb(b, off + 5, 45) | wgk_sb(b, off + 6, 99) | wgk_sb(b, off + 7, 97) in
  let u1 = wgk_sb(b, off + 8, 99) | wgk_sb(b, off + 9, 104) | wgk_sb(b, off + 10, 101) | wgk_sb(b, off + 11, 45) | wgk_sb(b, off + 12, 114) | wgk_sb(b, off + 13, 101) | wgk_sb(b, off + 14, 99) | wgk_sb(b, off + 15, 111) in
  let u2 = wgk_sb(b, off + 16, 118) | wgk_sb(b, off + 17, 101) | wgk_sb(b, off + 18, 114) | wgk_sb(b, off + 19, 121) | wgk_sb(b, off + 20, 46) | wgk_sb(b, off + 21, 106) | wgk_sb(b, off + 22, 115) | wgk_sb(b, off + 23, 111) in
  let u3 = wgk_sb(b, off + 24, 110) in
  25 + ((u0 | u1 | u2 | u3) & 0);

effect(mmap)
/// Writes myvpn-source-vault-offload.json filename.
fn sc_w_f_ms(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 109) | wgk_sb(b, off + 1, 121) | wgk_sb(b, off + 2, 118) | wgk_sb(b, off + 3, 112) | wgk_sb(b, off + 4, 110) | wgk_sb(b, off + 5, 45) | wgk_sb(b, off + 6, 115) | wgk_sb(b, off + 7, 111) in
  let u1 = wgk_sb(b, off + 8, 117) | wgk_sb(b, off + 9, 114) | wgk_sb(b, off + 10, 99) | wgk_sb(b, off + 11, 101) | wgk_sb(b, off + 12, 45) | wgk_sb(b, off + 13, 118) | wgk_sb(b, off + 14, 97) | wgk_sb(b, off + 15, 117) in
  let u2 = wgk_sb(b, off + 16, 108) | wgk_sb(b, off + 17, 116) | wgk_sb(b, off + 18, 45) | wgk_sb(b, off + 19, 111) | wgk_sb(b, off + 20, 102) | wgk_sb(b, off + 21, 102) | wgk_sb(b, off + 22, 108) | wgk_sb(b, off + 23, 111) in
  let u3 = wgk_sb(b, off + 24, 97) | wgk_sb(b, off + 25, 100) | wgk_sb(b, off + 26, 46) | wgk_sb(b, off + 27, 106) | wgk_sb(b, off + 28, 115) | wgk_sb(b, off + 29, 111) | wgk_sb(b, off + 30, 110) in
  31 + ((u0 | u1 | u2 | u3) & 0);

effect(mmap)
/// Writes myvpn-dataset-vault-offload.json filename.
fn sc_w_f_mv(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 109) | wgk_sb(b, off + 1, 121) | wgk_sb(b, off + 2, 118) | wgk_sb(b, off + 3, 112) | wgk_sb(b, off + 4, 110) | wgk_sb(b, off + 5, 45) | wgk_sb(b, off + 6, 100) | wgk_sb(b, off + 7, 97) in
  let u1 = wgk_sb(b, off + 8, 116) | wgk_sb(b, off + 9, 97) | wgk_sb(b, off + 10, 115) | wgk_sb(b, off + 11, 101) | wgk_sb(b, off + 12, 116) | wgk_sb(b, off + 13, 45) | wgk_sb(b, off + 14, 118) | wgk_sb(b, off + 15, 97) in
  let u2 = wgk_sb(b, off + 16, 117) | wgk_sb(b, off + 17, 108) | wgk_sb(b, off + 18, 116) | wgk_sb(b, off + 19, 45) | wgk_sb(b, off + 20, 111) | wgk_sb(b, off + 21, 102) | wgk_sb(b, off + 22, 102) | wgk_sb(b, off + 23, 108) in
  let u3 = wgk_sb(b, off + 24, 111) | wgk_sb(b, off + 25, 97) | wgk_sb(b, off + 26, 100) | wgk_sb(b, off + 27, 46) | wgk_sb(b, off + 28, 106) | wgk_sb(b, off + 29, 115) | wgk_sb(b, off + 30, 111) | wgk_sb(b, off + 31, 110) in
  32 + ((u0 | u1 | u2 | u3) & 0);

effect(mmap)
/// Writes docker-gc-pending.json filename.
fn sc_w_f_dk(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 100) | wgk_sb(b, off + 1, 111) | wgk_sb(b, off + 2, 99) | wgk_sb(b, off + 3, 107) | wgk_sb(b, off + 4, 101) | wgk_sb(b, off + 5, 114) | wgk_sb(b, off + 6, 45) | wgk_sb(b, off + 7, 103) in
  let u1 = wgk_sb(b, off + 8, 99) | wgk_sb(b, off + 9, 45) | wgk_sb(b, off + 10, 112) | wgk_sb(b, off + 11, 101) | wgk_sb(b, off + 12, 110) | wgk_sb(b, off + 13, 100) | wgk_sb(b, off + 14, 105) | wgk_sb(b, off + 15, 110) in
  let u2 = wgk_sb(b, off + 16, 103) | wgk_sb(b, off + 17, 46) | wgk_sb(b, off + 18, 106) | wgk_sb(b, off + 19, 115) | wgk_sb(b, off + 20, 111) | wgk_sb(b, off + 21, 110) in
  22 + ((u0 | u1 | u2) & 0);

effect(mmap)
/// Writes workspace-stale-gc.json filename.
fn sc_w_f_ws(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 119) | wgk_sb(b, off + 1, 111) | wgk_sb(b, off + 2, 114) | wgk_sb(b, off + 3, 107) | wgk_sb(b, off + 4, 115) | wgk_sb(b, off + 5, 112) | wgk_sb(b, off + 6, 97) | wgk_sb(b, off + 7, 99) in
  let u1 = wgk_sb(b, off + 8, 101) | wgk_sb(b, off + 9, 45) | wgk_sb(b, off + 10, 115) | wgk_sb(b, off + 11, 116) | wgk_sb(b, off + 12, 97) | wgk_sb(b, off + 13, 108) | wgk_sb(b, off + 14, 101) | wgk_sb(b, off + 15, 45) in
  let u2 = wgk_sb(b, off + 16, 103) | wgk_sb(b, off + 17, 99) | wgk_sb(b, off + 18, 46) | wgk_sb(b, off + 19, 106) | wgk_sb(b, off + 20, 115) | wgk_sb(b, off + 21, 111) | wgk_sb(b, off + 22, 110) in
  23 + ((u0 | u1 | u2) & 0);

effect(mmap)
/// Writes workspace-generated-gc.json filename.
fn sc_w_f_wg(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 119) | wgk_sb(b, off + 1, 111) | wgk_sb(b, off + 2, 114) | wgk_sb(b, off + 3, 107) | wgk_sb(b, off + 4, 115) | wgk_sb(b, off + 5, 112) | wgk_sb(b, off + 6, 97) | wgk_sb(b, off + 7, 99) in
  let u1 = wgk_sb(b, off + 8, 101) | wgk_sb(b, off + 9, 45) | wgk_sb(b, off + 10, 103) | wgk_sb(b, off + 11, 101) | wgk_sb(b, off + 12, 110) | wgk_sb(b, off + 13, 101) | wgk_sb(b, off + 14, 114) | wgk_sb(b, off + 15, 97) in
  let u2 = wgk_sb(b, off + 16, 116) | wgk_sb(b, off + 17, 101) | wgk_sb(b, off + 18, 100) | wgk_sb(b, off + 19, 45) | wgk_sb(b, off + 20, 103) | wgk_sb(b, off + 21, 99) | wgk_sb(b, off + 22, 46) | wgk_sb(b, off + 23, 106) in
  let u3 = wgk_sb(b, off + 24, 115) | wgk_sb(b, off + 25, 111) | wgk_sb(b, off + 26, 110) in
  27 + ((u0 | u1 | u2 | u3) & 0);


effect(mmap)
/// Writes key remaining_dirs.
fn sc_w_k_rem_dirs(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 114) | wgk_sb(b, off + 1, 101) | wgk_sb(b, off + 2, 109) | wgk_sb(b, off + 3, 97) | wgk_sb(b, off + 4, 105) | wgk_sb(b, off + 5, 110) | wgk_sb(b, off + 6, 105) | wgk_sb(b, off + 7, 110) in
  let u1 = wgk_sb(b, off + 8, 103) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 100) | wgk_sb(b, off + 11, 105) | wgk_sb(b, off + 12, 114) | wgk_sb(b, off + 13, 115) in
  14 + ((u0 | u1) & 0);

effect(mmap)
/// Writes key candidate_count.
fn sc_w_k_cand_cnt(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 99) | wgk_sb(b, off + 1, 97) | wgk_sb(b, off + 2, 110) | wgk_sb(b, off + 3, 100) | wgk_sb(b, off + 4, 105) | wgk_sb(b, off + 5, 100) | wgk_sb(b, off + 6, 97) | wgk_sb(b, off + 7, 116) in
  let u1 = wgk_sb(b, off + 8, 101) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 99) | wgk_sb(b, off + 11, 111) | wgk_sb(b, off + 12, 117) | wgk_sb(b, off + 13, 110) | wgk_sb(b, off + 14, 116) in
  15 + ((u0 | u1) & 0);

effect(mmap)
/// Writes key backlog_count.
fn sc_w_k_bl_cnt(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 98) | wgk_sb(b, off + 1, 97) | wgk_sb(b, off + 2, 99) | wgk_sb(b, off + 3, 107) | wgk_sb(b, off + 4, 108) | wgk_sb(b, off + 5, 111) | wgk_sb(b, off + 6, 103) | wgk_sb(b, off + 7, 95) in
  let u1 = wgk_sb(b, off + 8, 99) | wgk_sb(b, off + 9, 111) | wgk_sb(b, off + 10, 117) | wgk_sb(b, off + 11, 110) | wgk_sb(b, off + 12, 116) in
  13 + ((u0 | u1) & 0);

effect(mmap)
/// Writes key direct_count.
fn sc_w_k_dir_cnt(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 100) | wgk_sb(b, off + 1, 105) | wgk_sb(b, off + 2, 114) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 99) | wgk_sb(b, off + 5, 116) | wgk_sb(b, off + 6, 95) | wgk_sb(b, off + 7, 99) in
  let u1 = wgk_sb(b, off + 8, 111) | wgk_sb(b, off + 9, 117) | wgk_sb(b, off + 10, 110) | wgk_sb(b, off + 11, 116) in
  12 + ((u0 | u1) & 0);

effect(mmap)
/// Writes key deleted.
fn sc_w_k_deleted(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 100) | wgk_sb(b, off + 1, 101) | wgk_sb(b, off + 2, 108) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 116) | wgk_sb(b, off + 5, 101) | wgk_sb(b, off + 6, 100) in
  7 + ((u0) & 0);

effect(mmap)
/// Writes key recovery_count.
fn sc_w_k_rec_cnt(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 114) | wgk_sb(b, off + 1, 101) | wgk_sb(b, off + 2, 99) | wgk_sb(b, off + 3, 111) | wgk_sb(b, off + 4, 118) | wgk_sb(b, off + 5, 101) | wgk_sb(b, off + 6, 114) | wgk_sb(b, off + 7, 121) in
  let u1 = wgk_sb(b, off + 8, 95) | wgk_sb(b, off + 9, 99) | wgk_sb(b, off + 10, 111) | wgk_sb(b, off + 11, 117) | wgk_sb(b, off + 12, 110) | wgk_sb(b, off + 13, 116) in
  14 + ((u0 | u1) & 0);

effect(mmap)
/// Writes key remaining_candidates.
fn sc_w_k_rem_cand(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 114) | wgk_sb(b, off + 1, 101) | wgk_sb(b, off + 2, 109) | wgk_sb(b, off + 3, 97) | wgk_sb(b, off + 4, 105) | wgk_sb(b, off + 5, 110) | wgk_sb(b, off + 6, 105) | wgk_sb(b, off + 7, 110) in
  let u1 = wgk_sb(b, off + 8, 103) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 99) | wgk_sb(b, off + 11, 97) | wgk_sb(b, off + 12, 110) | wgk_sb(b, off + 13, 100) | wgk_sb(b, off + 14, 105) | wgk_sb(b, off + 15, 100) in
  let u2 = wgk_sb(b, off + 16, 97) | wgk_sb(b, off + 17, 116) | wgk_sb(b, off + 18, 101) | wgk_sb(b, off + 19, 115) in
  20 + ((u0 | u1 | u2) & 0);

effect(mmap)
/// Writes key deleted_bytes.
fn sc_w_k_del_bytes(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 100) | wgk_sb(b, off + 1, 101) | wgk_sb(b, off + 2, 108) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 116) | wgk_sb(b, off + 5, 101) | wgk_sb(b, off + 6, 100) | wgk_sb(b, off + 7, 95) in
  let u1 = wgk_sb(b, off + 8, 98) | wgk_sb(b, off + 9, 121) | wgk_sb(b, off + 10, 116) | wgk_sb(b, off + 11, 101) | wgk_sb(b, off + 12, 115) in
  13 + ((u0 | u1) & 0);

effect(mmap)
/// Writes key freed_bytes.
fn sc_w_k_freed_bytes(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 102) | wgk_sb(b, off + 1, 114) | wgk_sb(b, off + 2, 101) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 100) | wgk_sb(b, off + 5, 95) | wgk_sb(b, off + 6, 98) | wgk_sb(b, off + 7, 121) in
  let u1 = wgk_sb(b, off + 8, 116) | wgk_sb(b, off + 9, 101) | wgk_sb(b, off + 10, 115) in
  11 + ((u0 | u1) & 0);

effect(mmap)
/// Writes key generated_utc.
fn sc_w_k_gen_utc(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 103) | wgk_sb(b, off + 1, 101) | wgk_sb(b, off + 2, 110) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 114) | wgk_sb(b, off + 5, 97) | wgk_sb(b, off + 6, 116) | wgk_sb(b, off + 7, 101) in
  let u1 = wgk_sb(b, off + 8, 100) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 117) | wgk_sb(b, off + 11, 116) | wgk_sb(b, off + 12, 99) in
  13 + ((u0 | u1) & 0);

effect(mmap)
/// Writes key updated_utc.
fn sc_w_k_upd_utc(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 117) | wgk_sb(b, off + 1, 112) | wgk_sb(b, off + 2, 100) | wgk_sb(b, off + 3, 97) | wgk_sb(b, off + 4, 116) | wgk_sb(b, off + 5, 101) | wgk_sb(b, off + 6, 100) | wgk_sb(b, off + 7, 95) in
  let u1 = wgk_sb(b, off + 8, 117) | wgk_sb(b, off + 9, 116) | wgk_sb(b, off + 10, 99) in
  11 + ((u0 | u1) & 0);

effect(mmap)
/// Writes key inventory_fingerprint.
fn sc_w_k_inv_fp(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 105) | wgk_sb(b, off + 1, 110) | wgk_sb(b, off + 2, 118) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 110) | wgk_sb(b, off + 5, 116) | wgk_sb(b, off + 6, 111) | wgk_sb(b, off + 7, 114) in
  let u1 = wgk_sb(b, off + 8, 121) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 102) | wgk_sb(b, off + 11, 105) | wgk_sb(b, off + 12, 110) | wgk_sb(b, off + 13, 103) | wgk_sb(b, off + 14, 101) | wgk_sb(b, off + 15, 114) in
  let u2 = wgk_sb(b, off + 16, 112) | wgk_sb(b, off + 17, 114) | wgk_sb(b, off + 18, 105) | wgk_sb(b, off + 19, 110) | wgk_sb(b, off + 20, 116) in
  21 + ((u0 | u1 | u2) & 0);

effect(mmap)
/// Writes key inventory_complete.
fn sc_w_k_inv_ok(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 105) | wgk_sb(b, off + 1, 110) | wgk_sb(b, off + 2, 118) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 110) | wgk_sb(b, off + 5, 116) | wgk_sb(b, off + 6, 111) | wgk_sb(b, off + 7, 114) in
  let u1 = wgk_sb(b, off + 8, 121) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 99) | wgk_sb(b, off + 11, 111) | wgk_sb(b, off + 12, 109) | wgk_sb(b, off + 13, 112) | wgk_sb(b, off + 14, 108) | wgk_sb(b, off + 15, 101) in
  let u2 = wgk_sb(b, off + 16, 116) | wgk_sb(b, off + 17, 101) in
  18 + ((u0 | u1 | u2) & 0);

effect(mmap)
/// Writes key scope.
fn sc_w_k_scope(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 115) | wgk_sb(b, off + 1, 99) | wgk_sb(b, off + 2, 111) | wgk_sb(b, off + 3, 112) | wgk_sb(b, off + 4, 101) in
  5 + ((u0) & 0);

effect(mmap)
/// Writes key inventory_stat_errors.
fn sc_w_k_stat_err(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 105) | wgk_sb(b, off + 1, 110) | wgk_sb(b, off + 2, 118) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 110) | wgk_sb(b, off + 5, 116) | wgk_sb(b, off + 6, 111) | wgk_sb(b, off + 7, 114) in
  let u1 = wgk_sb(b, off + 8, 121) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 115) | wgk_sb(b, off + 11, 116) | wgk_sb(b, off + 12, 97) | wgk_sb(b, off + 13, 116) | wgk_sb(b, off + 14, 95) | wgk_sb(b, off + 15, 101) in
  let u2 = wgk_sb(b, off + 16, 114) | wgk_sb(b, off + 17, 114) | wgk_sb(b, off + 18, 111) | wgk_sb(b, off + 19, 114) | wgk_sb(b, off + 20, 115) in
  21 + ((u0 | u1 | u2) & 0);

effect(mmap)
/// Writes key zero_streak.
fn sc_w_k_zstreak(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 122) | wgk_sb(b, off + 1, 101) | wgk_sb(b, off + 2, 114) | wgk_sb(b, off + 3, 111) | wgk_sb(b, off + 4, 95) | wgk_sb(b, off + 5, 115) | wgk_sb(b, off + 6, 116) | wgk_sb(b, off + 7, 114) in
  let u1 = wgk_sb(b, off + 8, 101) | wgk_sb(b, off + 9, 97) | wgk_sb(b, off + 10, 107) in
  11 + ((u0 | u1) & 0);

effect(mmap)
/// Writes key last_marker.
fn sc_w_k_last_m(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 108) | wgk_sb(b, off + 1, 97) | wgk_sb(b, off + 2, 115) | wgk_sb(b, off + 3, 116) | wgk_sb(b, off + 4, 95) | wgk_sb(b, off + 5, 109) | wgk_sb(b, off + 6, 97) | wgk_sb(b, off + 7, 114) in
  let u1 = wgk_sb(b, off + 8, 107) | wgk_sb(b, off + 9, 101) | wgk_sb(b, off + 10, 114) in
  11 + ((u0 | u1) & 0);


effect(mmap)
/// Writes metric name github_local_salvage.
fn sc_w_n_gh(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 103) | wgk_sb(b, off + 1, 105) | wgk_sb(b, off + 2, 116) | wgk_sb(b, off + 3, 104) | wgk_sb(b, off + 4, 117) | wgk_sb(b, off + 5, 98) | wgk_sb(b, off + 6, 95) | wgk_sb(b, off + 7, 108) in
  let u1 = wgk_sb(b, off + 8, 111) | wgk_sb(b, off + 9, 99) | wgk_sb(b, off + 10, 97) | wgk_sb(b, off + 11, 108) | wgk_sb(b, off + 12, 95) | wgk_sb(b, off + 13, 115) | wgk_sb(b, off + 14, 97) | wgk_sb(b, off + 15, 108) in
  let u2 = wgk_sb(b, off + 16, 118) | wgk_sb(b, off + 17, 97) | wgk_sb(b, off + 18, 103) | wgk_sb(b, off + 19, 101) in
  20 + ((u0 | u1 | u2) & 0);

effect(mmap)
/// Writes metric name trading_public_data.
fn sc_w_n_tr(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 116) | wgk_sb(b, off + 1, 114) | wgk_sb(b, off + 2, 97) | wgk_sb(b, off + 3, 100) | wgk_sb(b, off + 4, 105) | wgk_sb(b, off + 5, 110) | wgk_sb(b, off + 6, 103) | wgk_sb(b, off + 7, 95) in
  let u1 = wgk_sb(b, off + 8, 112) | wgk_sb(b, off + 9, 117) | wgk_sb(b, off + 10, 98) | wgk_sb(b, off + 11, 108) | wgk_sb(b, off + 12, 105) | wgk_sb(b, off + 13, 99) | wgk_sb(b, off + 14, 95) | wgk_sb(b, off + 15, 100) in
  let u2 = wgk_sb(b, off + 16, 97) | wgk_sb(b, off + 17, 116) | wgk_sb(b, off + 18, 97) in
  19 + ((u0 | u1 | u2) & 0);

effect(mmap)
/// Writes metric name myvpn_direct.
fn sc_w_n_md(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 109) | wgk_sb(b, off + 1, 121) | wgk_sb(b, off + 2, 118) | wgk_sb(b, off + 3, 112) | wgk_sb(b, off + 4, 110) | wgk_sb(b, off + 5, 95) | wgk_sb(b, off + 6, 100) | wgk_sb(b, off + 7, 105) in
  let u1 = wgk_sb(b, off + 8, 114) | wgk_sb(b, off + 9, 101) | wgk_sb(b, off + 10, 99) | wgk_sb(b, off + 11, 116) in
  12 + ((u0 | u1) & 0);

effect(mmap)
/// Writes metric name myvpn_recovery.
fn sc_w_n_mr(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 109) | wgk_sb(b, off + 1, 121) | wgk_sb(b, off + 2, 118) | wgk_sb(b, off + 3, 112) | wgk_sb(b, off + 4, 110) | wgk_sb(b, off + 5, 95) | wgk_sb(b, off + 6, 114) | wgk_sb(b, off + 7, 101) in
  let u1 = wgk_sb(b, off + 8, 99) | wgk_sb(b, off + 9, 111) | wgk_sb(b, off + 10, 118) | wgk_sb(b, off + 11, 101) | wgk_sb(b, off + 12, 114) | wgk_sb(b, off + 13, 121) in
  14 + ((u0 | u1) & 0);

effect(mmap)
/// Writes metric name myvpn_source_vault.
fn sc_w_n_ms(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 109) | wgk_sb(b, off + 1, 121) | wgk_sb(b, off + 2, 118) | wgk_sb(b, off + 3, 112) | wgk_sb(b, off + 4, 110) | wgk_sb(b, off + 5, 95) | wgk_sb(b, off + 6, 115) | wgk_sb(b, off + 7, 111) in
  let u1 = wgk_sb(b, off + 8, 117) | wgk_sb(b, off + 9, 114) | wgk_sb(b, off + 10, 99) | wgk_sb(b, off + 11, 101) | wgk_sb(b, off + 12, 95) | wgk_sb(b, off + 13, 118) | wgk_sb(b, off + 14, 97) | wgk_sb(b, off + 15, 117) in
  let u2 = wgk_sb(b, off + 16, 108) | wgk_sb(b, off + 17, 116) in
  18 + ((u0 | u1 | u2) & 0);

effect(mmap)
/// Writes metric name myvpn_dataset_vault.
fn sc_w_n_mv(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 109) | wgk_sb(b, off + 1, 121) | wgk_sb(b, off + 2, 118) | wgk_sb(b, off + 3, 112) | wgk_sb(b, off + 4, 110) | wgk_sb(b, off + 5, 95) | wgk_sb(b, off + 6, 100) | wgk_sb(b, off + 7, 97) in
  let u1 = wgk_sb(b, off + 8, 116) | wgk_sb(b, off + 9, 97) | wgk_sb(b, off + 10, 115) | wgk_sb(b, off + 11, 101) | wgk_sb(b, off + 12, 116) | wgk_sb(b, off + 13, 95) | wgk_sb(b, off + 14, 118) | wgk_sb(b, off + 15, 97) in
  let u2 = wgk_sb(b, off + 16, 117) | wgk_sb(b, off + 17, 108) | wgk_sb(b, off + 18, 116) in
  19 + ((u0 | u1 | u2) & 0);

effect(mmap)
/// Writes metric name docker_pending.
fn sc_w_n_dk(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 100) | wgk_sb(b, off + 1, 111) | wgk_sb(b, off + 2, 99) | wgk_sb(b, off + 3, 107) | wgk_sb(b, off + 4, 101) | wgk_sb(b, off + 5, 114) | wgk_sb(b, off + 6, 95) | wgk_sb(b, off + 7, 112) in
  let u1 = wgk_sb(b, off + 8, 101) | wgk_sb(b, off + 9, 110) | wgk_sb(b, off + 10, 100) | wgk_sb(b, off + 11, 105) | wgk_sb(b, off + 12, 110) | wgk_sb(b, off + 13, 103) in
  14 + ((u0 | u1) & 0);

effect(mmap)
/// Writes metric name workspace_stale.
fn sc_w_n_ws(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 119) | wgk_sb(b, off + 1, 111) | wgk_sb(b, off + 2, 114) | wgk_sb(b, off + 3, 107) | wgk_sb(b, off + 4, 115) | wgk_sb(b, off + 5, 112) | wgk_sb(b, off + 6, 97) | wgk_sb(b, off + 7, 99) in
  let u1 = wgk_sb(b, off + 8, 101) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 115) | wgk_sb(b, off + 11, 116) | wgk_sb(b, off + 12, 97) | wgk_sb(b, off + 13, 108) | wgk_sb(b, off + 14, 101) in
  15 + ((u0 | u1) & 0);

effect(mmap)
/// Writes metric name workspace_generated.
fn sc_w_n_wg(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 119) | wgk_sb(b, off + 1, 111) | wgk_sb(b, off + 2, 114) | wgk_sb(b, off + 3, 107) | wgk_sb(b, off + 4, 115) | wgk_sb(b, off + 5, 112) | wgk_sb(b, off + 6, 97) | wgk_sb(b, off + 7, 99) in
  let u1 = wgk_sb(b, off + 8, 101) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 103) | wgk_sb(b, off + 11, 101) | wgk_sb(b, off + 12, 110) | wgk_sb(b, off + 13, 101) | wgk_sb(b, off + 14, 114) | wgk_sb(b, off + 15, 97) in
  let u2 = wgk_sb(b, off + 16, 116) | wgk_sb(b, off + 17, 101) | wgk_sb(b, off + 18, 100) in
  19 + ((u0 | u1 | u2) & 0);


effect(mmap)
fn sc_app_hdr(dst:int, pos:int) -> int =
  (pos + 17) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 123) | wgk_sb(dst, pos + 1, 34) | wgk_sb(dst, pos + 2, 104) | wgk_sb(dst, pos + 3, 97) | wgk_sb(dst, pos + 4, 114) | wgk_sb(dst, pos + 5, 100) | wgk_sb(dst, pos + 6, 95) | wgk_sb(dst, pos + 7, 110) in
  let u1 = wgk_sb(dst, pos + 8, 111) | wgk_sb(dst, pos + 9, 110) | wgk_sb(dst, pos + 10, 122) | wgk_sb(dst, pos + 11, 101) | wgk_sb(dst, pos + 12, 114) | wgk_sb(dst, pos + 13, 111) | wgk_sb(dst, pos + 14, 34) | wgk_sb(dst, pos + 15, 58) in
  let u2 = wgk_sb(dst, pos + 16, 123) in
  pos + 17 + ((u0 | u1 | u2) & 0)
  );

effect(mmap)
fn sc_app_mid1(dst:int, pos:int) -> int =
  (pos + 18) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 125) | wgk_sb(dst, pos + 1, 44) | wgk_sb(dst, pos + 2, 34) | wgk_sb(dst, pos + 3, 104) | wgk_sb(dst, pos + 4, 97) | wgk_sb(dst, pos + 5, 114) | wgk_sb(dst, pos + 6, 100) | wgk_sb(dst, pos + 7, 95) in
  let u1 = wgk_sb(dst, pos + 8, 117) | wgk_sb(dst, pos + 9, 110) | wgk_sb(dst, pos + 10, 107) | wgk_sb(dst, pos + 11, 110) | wgk_sb(dst, pos + 12, 111) | wgk_sb(dst, pos + 13, 119) | wgk_sb(dst, pos + 14, 110) | wgk_sb(dst, pos + 15, 34) in
  let u2 = wgk_sb(dst, pos + 16, 58) | wgk_sb(dst, pos + 17, 91) in
  pos + 18 + ((u0 | u1 | u2) & 0)
  );

effect(mmap)
fn sc_app_safe_t(dst:int, pos:int) -> int =
  (pos + 53) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 93) | wgk_sb(dst, pos + 1, 44) | wgk_sb(dst, pos + 2, 34) | wgk_sb(dst, pos + 3, 115) | wgk_sb(dst, pos + 4, 97) | wgk_sb(dst, pos + 5, 102) | wgk_sb(dst, pos + 6, 101) | wgk_sb(dst, pos + 7, 95) in
  let u1 = wgk_sb(dst, pos + 8, 99) | wgk_sb(dst, pos + 9, 111) | wgk_sb(dst, pos + 10, 110) | wgk_sb(dst, pos + 11, 118) | wgk_sb(dst, pos + 12, 101) | wgk_sb(dst, pos + 13, 114) | wgk_sb(dst, pos + 14, 103) | wgk_sb(dst, pos + 15, 101) in
  let u2 = wgk_sb(dst, pos + 16, 100) | wgk_sb(dst, pos + 17, 34) | wgk_sb(dst, pos + 18, 58) | wgk_sb(dst, pos + 19, 116) | wgk_sb(dst, pos + 20, 114) | wgk_sb(dst, pos + 21, 117) | wgk_sb(dst, pos + 22, 101) | wgk_sb(dst, pos + 23, 44) in
  let u3 = wgk_sb(dst, pos + 24, 34) | wgk_sb(dst, pos + 25, 115) | wgk_sb(dst, pos + 26, 99) | wgk_sb(dst, pos + 27, 104) | wgk_sb(dst, pos + 28, 101) | wgk_sb(dst, pos + 29, 109) | wgk_sb(dst, pos + 30, 97) | wgk_sb(dst, pos + 31, 34) in
  let u4 = wgk_sb(dst, pos + 32, 58) | wgk_sb(dst, pos + 33, 49) | wgk_sb(dst, pos + 34, 44) | wgk_sb(dst, pos + 35, 34) | wgk_sb(dst, pos + 36, 115) | wgk_sb(dst, pos + 37, 119) | wgk_sb(dst, pos + 38, 101) | wgk_sb(dst, pos + 39, 101) in
  let u5 = wgk_sb(dst, pos + 40, 112) | wgk_sb(dst, pos + 41, 115) | wgk_sb(dst, pos + 42, 95) | wgk_sb(dst, pos + 43, 112) | wgk_sb(dst, pos + 44, 101) | wgk_sb(dst, pos + 45, 110) | wgk_sb(dst, pos + 46, 100) | wgk_sb(dst, pos + 47, 105) in
  let u6 = wgk_sb(dst, pos + 48, 110) | wgk_sb(dst, pos + 49, 103) | wgk_sb(dst, pos + 50, 34) | wgk_sb(dst, pos + 51, 58) | wgk_sb(dst, pos + 52, 123) in
  pos + 53 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6) & 0)
  );

effect(mmap)
fn sc_app_safe_f(dst:int, pos:int) -> int =
  (pos + 54) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 93) | wgk_sb(dst, pos + 1, 44) | wgk_sb(dst, pos + 2, 34) | wgk_sb(dst, pos + 3, 115) | wgk_sb(dst, pos + 4, 97) | wgk_sb(dst, pos + 5, 102) | wgk_sb(dst, pos + 6, 101) | wgk_sb(dst, pos + 7, 95) in
  let u1 = wgk_sb(dst, pos + 8, 99) | wgk_sb(dst, pos + 9, 111) | wgk_sb(dst, pos + 10, 110) | wgk_sb(dst, pos + 11, 118) | wgk_sb(dst, pos + 12, 101) | wgk_sb(dst, pos + 13, 114) | wgk_sb(dst, pos + 14, 103) | wgk_sb(dst, pos + 15, 101) in
  let u2 = wgk_sb(dst, pos + 16, 100) | wgk_sb(dst, pos + 17, 34) | wgk_sb(dst, pos + 18, 58) | wgk_sb(dst, pos + 19, 102) | wgk_sb(dst, pos + 20, 97) | wgk_sb(dst, pos + 21, 108) | wgk_sb(dst, pos + 22, 115) | wgk_sb(dst, pos + 23, 101) in
  let u3 = wgk_sb(dst, pos + 24, 44) | wgk_sb(dst, pos + 25, 34) | wgk_sb(dst, pos + 26, 115) | wgk_sb(dst, pos + 27, 99) | wgk_sb(dst, pos + 28, 104) | wgk_sb(dst, pos + 29, 101) | wgk_sb(dst, pos + 30, 109) | wgk_sb(dst, pos + 31, 97) in
  let u4 = wgk_sb(dst, pos + 32, 34) | wgk_sb(dst, pos + 33, 58) | wgk_sb(dst, pos + 34, 49) | wgk_sb(dst, pos + 35, 44) | wgk_sb(dst, pos + 36, 34) | wgk_sb(dst, pos + 37, 115) | wgk_sb(dst, pos + 38, 119) | wgk_sb(dst, pos + 39, 101) in
  let u5 = wgk_sb(dst, pos + 40, 101) | wgk_sb(dst, pos + 41, 112) | wgk_sb(dst, pos + 42, 115) | wgk_sb(dst, pos + 43, 95) | wgk_sb(dst, pos + 44, 112) | wgk_sb(dst, pos + 45, 101) | wgk_sb(dst, pos + 46, 110) | wgk_sb(dst, pos + 47, 100) in
  let u6 = wgk_sb(dst, pos + 48, 105) | wgk_sb(dst, pos + 49, 110) | wgk_sb(dst, pos + 50, 103) | wgk_sb(dst, pos + 51, 34) | wgk_sb(dst, pos + 52, 58) | wgk_sb(dst, pos + 53, 123) in
  pos + 54 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6) & 0)
  );

effect(mmap)
fn sc_app_end(dst:int, pos:int) -> int =
  (pos + 3) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 125) | wgk_sb(dst, pos + 1, 125) | wgk_sb(dst, pos + 2, 10) in
  pos + 3 + ((u0) & 0)
  );


effect(mmap)
/// Selftest fixture 1.
fn sc_st_j1(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 123) | wgk_sb(b, off + 1, 34) | wgk_sb(b, off + 2, 114) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 109) | wgk_sb(b, off + 5, 97) | wgk_sb(b, off + 6, 105) | wgk_sb(b, off + 7, 110) in
  let u1 = wgk_sb(b, off + 8, 105) | wgk_sb(b, off + 9, 110) | wgk_sb(b, off + 10, 103) | wgk_sb(b, off + 11, 95) | wgk_sb(b, off + 12, 100) | wgk_sb(b, off + 13, 105) | wgk_sb(b, off + 14, 114) | wgk_sb(b, off + 15, 115) in
  let u2 = wgk_sb(b, off + 16, 34) | wgk_sb(b, off + 17, 58) | wgk_sb(b, off + 18, 55) | wgk_sb(b, off + 19, 44) | wgk_sb(b, off + 20, 34) | wgk_sb(b, off + 21, 108) | wgk_sb(b, off + 22, 105) | wgk_sb(b, off + 23, 109) in
  let u3 = wgk_sb(b, off + 24, 105) | wgk_sb(b, off + 25, 116) | wgk_sb(b, off + 26, 115) | wgk_sb(b, off + 27, 34) | wgk_sb(b, off + 28, 58) | wgk_sb(b, off + 29, 123) | wgk_sb(b, off + 30, 34) | wgk_sb(b, off + 31, 114) in
  let u4 = wgk_sb(b, off + 32, 101) | wgk_sb(b, off + 33, 109) | wgk_sb(b, off + 34, 97) | wgk_sb(b, off + 35, 105) | wgk_sb(b, off + 36, 110) | wgk_sb(b, off + 37, 105) | wgk_sb(b, off + 38, 110) | wgk_sb(b, off + 39, 103) in
  let u5 = wgk_sb(b, off + 40, 95) | wgk_sb(b, off + 41, 100) | wgk_sb(b, off + 42, 105) | wgk_sb(b, off + 43, 114) | wgk_sb(b, off + 44, 115) | wgk_sb(b, off + 45, 34) | wgk_sb(b, off + 46, 58) | wgk_sb(b, off + 47, 57) in
  let u6 = wgk_sb(b, off + 48, 57) | wgk_sb(b, off + 49, 125) | wgk_sb(b, off + 50, 125) in
  51 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6) & 0);

effect(mmap)
/// Selftest fixture 2b.
fn sc_st_j2b(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 123) | wgk_sb(b, off + 1, 34) | wgk_sb(b, off + 2, 97) | wgk_sb(b, off + 3, 34) | wgk_sb(b, off + 4, 58) | wgk_sb(b, off + 5, 49) | wgk_sb(b, off + 6, 44) | wgk_sb(b, off + 7, 34) in
  let u1 = wgk_sb(b, off + 8, 98) | wgk_sb(b, off + 9, 34) | wgk_sb(b, off + 10, 58) | wgk_sb(b, off + 11, 50) | wgk_sb(b, off + 12, 125) in
  13 + ((u0 | u1) & 0);

effect(mmap)
/// Selftest fixture 3.
fn sc_st_j3(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 123) | wgk_sb(b, off + 1, 34) | wgk_sb(b, off + 2, 100) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 108) | wgk_sb(b, off + 5, 101) | wgk_sb(b, off + 6, 116) | wgk_sb(b, off + 7, 101) in
  let u1 = wgk_sb(b, off + 8, 100) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 98) | wgk_sb(b, off + 11, 121) | wgk_sb(b, off + 12, 116) | wgk_sb(b, off + 13, 101) | wgk_sb(b, off + 14, 115) | wgk_sb(b, off + 15, 34) in
  let u2 = wgk_sb(b, off + 16, 58) | wgk_sb(b, off + 17, 48) | wgk_sb(b, off + 18, 44) | wgk_sb(b, off + 19, 34) | wgk_sb(b, off + 20, 103) | wgk_sb(b, off + 21, 101) | wgk_sb(b, off + 22, 110) | wgk_sb(b, off + 23, 101) in
  let u3 = wgk_sb(b, off + 24, 114) | wgk_sb(b, off + 25, 97) | wgk_sb(b, off + 26, 116) | wgk_sb(b, off + 27, 101) | wgk_sb(b, off + 28, 100) | wgk_sb(b, off + 29, 95) | wgk_sb(b, off + 30, 117) | wgk_sb(b, off + 31, 116) in
  let u4 = wgk_sb(b, off + 32, 99) | wgk_sb(b, off + 33, 34) | wgk_sb(b, off + 34, 58) | wgk_sb(b, off + 35, 34) | wgk_sb(b, off + 36, 116) | wgk_sb(b, off + 37, 51) | wgk_sb(b, off + 38, 34) | wgk_sb(b, off + 39, 44) in
  let u5 = wgk_sb(b, off + 40, 34) | wgk_sb(b, off + 41, 105) | wgk_sb(b, off + 42, 110) | wgk_sb(b, off + 43, 118) | wgk_sb(b, off + 44, 101) | wgk_sb(b, off + 45, 110) | wgk_sb(b, off + 46, 116) | wgk_sb(b, off + 47, 111) in
  let u6 = wgk_sb(b, off + 48, 114) | wgk_sb(b, off + 49, 121) | wgk_sb(b, off + 50, 95) | wgk_sb(b, off + 51, 99) | wgk_sb(b, off + 52, 111) | wgk_sb(b, off + 53, 109) | wgk_sb(b, off + 54, 112) | wgk_sb(b, off + 55, 108) in
  let u7 = wgk_sb(b, off + 56, 101) | wgk_sb(b, off + 57, 116) | wgk_sb(b, off + 58, 101) | wgk_sb(b, off + 59, 34) | wgk_sb(b, off + 60, 58) | wgk_sb(b, off + 61, 116) | wgk_sb(b, off + 62, 114) | wgk_sb(b, off + 63, 117) in
  let u8 = wgk_sb(b, off + 64, 101) | wgk_sb(b, off + 65, 44) | wgk_sb(b, off + 66, 34) | wgk_sb(b, off + 67, 105) | wgk_sb(b, off + 68, 110) | wgk_sb(b, off + 69, 118) | wgk_sb(b, off + 70, 101) | wgk_sb(b, off + 71, 110) in
  let u9 = wgk_sb(b, off + 72, 116) | wgk_sb(b, off + 73, 111) | wgk_sb(b, off + 74, 114) | wgk_sb(b, off + 75, 121) | wgk_sb(b, off + 76, 95) | wgk_sb(b, off + 77, 102) | wgk_sb(b, off + 78, 105) | wgk_sb(b, off + 79, 110) in
  let u10 = wgk_sb(b, off + 80, 103) | wgk_sb(b, off + 81, 101) | wgk_sb(b, off + 82, 114) | wgk_sb(b, off + 83, 112) | wgk_sb(b, off + 84, 114) | wgk_sb(b, off + 85, 105) | wgk_sb(b, off + 86, 110) | wgk_sb(b, off + 87, 116) in
  let u11 = wgk_sb(b, off + 88, 34) | wgk_sb(b, off + 89, 58) | wgk_sb(b, off + 90, 34) | wgk_sb(b, off + 91, 97) | wgk_sb(b, off + 92, 98) | wgk_sb(b, off + 93, 99) | wgk_sb(b, off + 94, 34) | wgk_sb(b, off + 95, 44) in
  let u12 = wgk_sb(b, off + 96, 34) | wgk_sb(b, off + 97, 115) | wgk_sb(b, off + 98, 99) | wgk_sb(b, off + 99, 111) | wgk_sb(b, off + 100, 112) | wgk_sb(b, off + 101, 101) | wgk_sb(b, off + 102, 34) | wgk_sb(b, off + 103, 58) in
  let u13 = wgk_sb(b, off + 104, 34) | wgk_sb(b, off + 105, 103) | wgk_sb(b, off + 106, 108) | wgk_sb(b, off + 107, 111) | wgk_sb(b, off + 108, 98) | wgk_sb(b, off + 109, 97) | wgk_sb(b, off + 110, 108) | wgk_sb(b, off + 111, 34) in
  let u14 = wgk_sb(b, off + 112, 44) | wgk_sb(b, off + 113, 34) | wgk_sb(b, off + 114, 105) | wgk_sb(b, off + 115, 110) | wgk_sb(b, off + 116, 118) | wgk_sb(b, off + 117, 101) | wgk_sb(b, off + 118, 110) | wgk_sb(b, off + 119, 116) in
  let u15 = wgk_sb(b, off + 120, 111) | wgk_sb(b, off + 121, 114) | wgk_sb(b, off + 122, 121) | wgk_sb(b, off + 123, 95) | wgk_sb(b, off + 124, 115) | wgk_sb(b, off + 125, 116) | wgk_sb(b, off + 126, 97) | wgk_sb(b, off + 127, 116) in
  let u16 = wgk_sb(b, off + 128, 95) | wgk_sb(b, off + 129, 101) | wgk_sb(b, off + 130, 114) | wgk_sb(b, off + 131, 114) | wgk_sb(b, off + 132, 111) | wgk_sb(b, off + 133, 114) | wgk_sb(b, off + 134, 115) | wgk_sb(b, off + 135, 34) in
  let u17 = wgk_sb(b, off + 136, 58) | wgk_sb(b, off + 137, 48) | wgk_sb(b, off + 138, 125) in
  139 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8 | u9 | u10 | u11 | u12 | u13 | u14 | u15 | u16 | u17) & 0);

effect(mmap)
/// Selftest fixture 5.
fn sc_st_j5(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 123) | wgk_sb(b, off + 1, 34) | wgk_sb(b, off + 2, 100) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 108) | wgk_sb(b, off + 5, 101) | wgk_sb(b, off + 6, 116) | wgk_sb(b, off + 7, 101) in
  let u1 = wgk_sb(b, off + 8, 100) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 98) | wgk_sb(b, off + 11, 121) | wgk_sb(b, off + 12, 116) | wgk_sb(b, off + 13, 101) | wgk_sb(b, off + 14, 115) | wgk_sb(b, off + 15, 34) in
  let u2 = wgk_sb(b, off + 16, 58) | wgk_sb(b, off + 17, 48) | wgk_sb(b, off + 18, 44) | wgk_sb(b, off + 19, 34) | wgk_sb(b, off + 20, 103) | wgk_sb(b, off + 21, 101) | wgk_sb(b, off + 22, 110) | wgk_sb(b, off + 23, 101) in
  let u3 = wgk_sb(b, off + 24, 114) | wgk_sb(b, off + 25, 97) | wgk_sb(b, off + 26, 116) | wgk_sb(b, off + 27, 101) | wgk_sb(b, off + 28, 100) | wgk_sb(b, off + 29, 95) | wgk_sb(b, off + 30, 117) | wgk_sb(b, off + 31, 116) in
  let u4 = wgk_sb(b, off + 32, 99) | wgk_sb(b, off + 33, 34) | wgk_sb(b, off + 34, 58) | wgk_sb(b, off + 35, 34) | wgk_sb(b, off + 36, 116) | wgk_sb(b, off + 37, 51) | wgk_sb(b, off + 38, 34) | wgk_sb(b, off + 39, 44) in
  let u5 = wgk_sb(b, off + 40, 34) | wgk_sb(b, off + 41, 105) | wgk_sb(b, off + 42, 110) | wgk_sb(b, off + 43, 118) | wgk_sb(b, off + 44, 101) | wgk_sb(b, off + 45, 110) | wgk_sb(b, off + 46, 116) | wgk_sb(b, off + 47, 111) in
  let u6 = wgk_sb(b, off + 48, 114) | wgk_sb(b, off + 49, 121) | wgk_sb(b, off + 50, 95) | wgk_sb(b, off + 51, 99) | wgk_sb(b, off + 52, 111) | wgk_sb(b, off + 53, 109) | wgk_sb(b, off + 54, 112) | wgk_sb(b, off + 55, 108) in
  let u7 = wgk_sb(b, off + 56, 101) | wgk_sb(b, off + 57, 116) | wgk_sb(b, off + 58, 101) | wgk_sb(b, off + 59, 34) | wgk_sb(b, off + 60, 58) | wgk_sb(b, off + 61, 102) | wgk_sb(b, off + 62, 97) | wgk_sb(b, off + 63, 108) in
  let u8 = wgk_sb(b, off + 64, 115) | wgk_sb(b, off + 65, 101) | wgk_sb(b, off + 66, 44) | wgk_sb(b, off + 67, 34) | wgk_sb(b, off + 68, 105) | wgk_sb(b, off + 69, 110) | wgk_sb(b, off + 70, 118) | wgk_sb(b, off + 71, 101) in
  let u9 = wgk_sb(b, off + 72, 110) | wgk_sb(b, off + 73, 116) | wgk_sb(b, off + 74, 111) | wgk_sb(b, off + 75, 114) | wgk_sb(b, off + 76, 121) | wgk_sb(b, off + 77, 95) | wgk_sb(b, off + 78, 102) | wgk_sb(b, off + 79, 105) in
  let u10 = wgk_sb(b, off + 80, 110) | wgk_sb(b, off + 81, 103) | wgk_sb(b, off + 82, 101) | wgk_sb(b, off + 83, 114) | wgk_sb(b, off + 84, 112) | wgk_sb(b, off + 85, 114) | wgk_sb(b, off + 86, 105) | wgk_sb(b, off + 87, 110) in
  let u11 = wgk_sb(b, off + 88, 116) | wgk_sb(b, off + 89, 34) | wgk_sb(b, off + 90, 58) | wgk_sb(b, off + 91, 34) | wgk_sb(b, off + 92, 97) | wgk_sb(b, off + 93, 98) | wgk_sb(b, off + 94, 99) | wgk_sb(b, off + 95, 34) in
  let u12 = wgk_sb(b, off + 96, 44) | wgk_sb(b, off + 97, 34) | wgk_sb(b, off + 98, 115) | wgk_sb(b, off + 99, 99) | wgk_sb(b, off + 100, 111) | wgk_sb(b, off + 101, 112) | wgk_sb(b, off + 102, 101) | wgk_sb(b, off + 103, 34) in
  let u13 = wgk_sb(b, off + 104, 58) | wgk_sb(b, off + 105, 34) | wgk_sb(b, off + 106, 103) | wgk_sb(b, off + 107, 108) | wgk_sb(b, off + 108, 111) | wgk_sb(b, off + 109, 98) | wgk_sb(b, off + 110, 97) | wgk_sb(b, off + 111, 108) in
  let u14 = wgk_sb(b, off + 112, 34) | wgk_sb(b, off + 113, 44) | wgk_sb(b, off + 114, 34) | wgk_sb(b, off + 115, 105) | wgk_sb(b, off + 116, 110) | wgk_sb(b, off + 117, 118) | wgk_sb(b, off + 118, 101) | wgk_sb(b, off + 119, 110) in
  let u15 = wgk_sb(b, off + 120, 116) | wgk_sb(b, off + 121, 111) | wgk_sb(b, off + 122, 114) | wgk_sb(b, off + 123, 121) | wgk_sb(b, off + 124, 95) | wgk_sb(b, off + 125, 115) | wgk_sb(b, off + 126, 116) | wgk_sb(b, off + 127, 97) in
  let u16 = wgk_sb(b, off + 128, 116) | wgk_sb(b, off + 129, 95) | wgk_sb(b, off + 130, 101) | wgk_sb(b, off + 131, 114) | wgk_sb(b, off + 132, 114) | wgk_sb(b, off + 133, 111) | wgk_sb(b, off + 134, 114) | wgk_sb(b, off + 135, 115) in
  let u17 = wgk_sb(b, off + 136, 34) | wgk_sb(b, off + 137, 58) | wgk_sb(b, off + 138, 48) | wgk_sb(b, off + 139, 125) in
  140 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8 | u9 | u10 | u11 | u12 | u13 | u14 | u15 | u16 | u17) & 0);

effect(mmap)
/// Selftest fixture 6.
fn sc_st_j6(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 123) | wgk_sb(b, off + 1, 34) | wgk_sb(b, off + 2, 100) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 108) | wgk_sb(b, off + 5, 101) | wgk_sb(b, off + 6, 116) | wgk_sb(b, off + 7, 101) in
  let u1 = wgk_sb(b, off + 8, 100) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 98) | wgk_sb(b, off + 11, 121) | wgk_sb(b, off + 12, 116) | wgk_sb(b, off + 13, 101) | wgk_sb(b, off + 14, 115) | wgk_sb(b, off + 15, 34) in
  let u2 = wgk_sb(b, off + 16, 58) | wgk_sb(b, off + 17, 48) | wgk_sb(b, off + 18, 44) | wgk_sb(b, off + 19, 34) | wgk_sb(b, off + 20, 103) | wgk_sb(b, off + 21, 101) | wgk_sb(b, off + 22, 110) | wgk_sb(b, off + 23, 101) in
  let u3 = wgk_sb(b, off + 24, 114) | wgk_sb(b, off + 25, 97) | wgk_sb(b, off + 26, 116) | wgk_sb(b, off + 27, 101) | wgk_sb(b, off + 28, 100) | wgk_sb(b, off + 29, 95) | wgk_sb(b, off + 30, 117) | wgk_sb(b, off + 31, 116) in
  let u4 = wgk_sb(b, off + 32, 99) | wgk_sb(b, off + 33, 34) | wgk_sb(b, off + 34, 58) | wgk_sb(b, off + 35, 34) | wgk_sb(b, off + 36, 116) | wgk_sb(b, off + 37, 51) | wgk_sb(b, off + 38, 34) | wgk_sb(b, off + 39, 44) in
  let u5 = wgk_sb(b, off + 40, 34) | wgk_sb(b, off + 41, 105) | wgk_sb(b, off + 42, 110) | wgk_sb(b, off + 43, 118) | wgk_sb(b, off + 44, 101) | wgk_sb(b, off + 45, 110) | wgk_sb(b, off + 46, 116) | wgk_sb(b, off + 47, 111) in
  let u6 = wgk_sb(b, off + 48, 114) | wgk_sb(b, off + 49, 121) | wgk_sb(b, off + 50, 95) | wgk_sb(b, off + 51, 99) | wgk_sb(b, off + 52, 111) | wgk_sb(b, off + 53, 109) | wgk_sb(b, off + 54, 112) | wgk_sb(b, off + 55, 108) in
  let u7 = wgk_sb(b, off + 56, 101) | wgk_sb(b, off + 57, 116) | wgk_sb(b, off + 58, 101) | wgk_sb(b, off + 59, 34) | wgk_sb(b, off + 60, 58) | wgk_sb(b, off + 61, 116) | wgk_sb(b, off + 62, 114) | wgk_sb(b, off + 63, 117) in
  let u8 = wgk_sb(b, off + 64, 101) | wgk_sb(b, off + 65, 44) | wgk_sb(b, off + 66, 34) | wgk_sb(b, off + 67, 105) | wgk_sb(b, off + 68, 110) | wgk_sb(b, off + 69, 118) | wgk_sb(b, off + 70, 101) | wgk_sb(b, off + 71, 110) in
  let u9 = wgk_sb(b, off + 72, 116) | wgk_sb(b, off + 73, 111) | wgk_sb(b, off + 74, 114) | wgk_sb(b, off + 75, 121) | wgk_sb(b, off + 76, 95) | wgk_sb(b, off + 77, 102) | wgk_sb(b, off + 78, 105) | wgk_sb(b, off + 79, 110) in
  let u10 = wgk_sb(b, off + 80, 103) | wgk_sb(b, off + 81, 101) | wgk_sb(b, off + 82, 114) | wgk_sb(b, off + 83, 112) | wgk_sb(b, off + 84, 114) | wgk_sb(b, off + 85, 105) | wgk_sb(b, off + 86, 110) | wgk_sb(b, off + 87, 116) in
  let u11 = wgk_sb(b, off + 88, 34) | wgk_sb(b, off + 89, 58) | wgk_sb(b, off + 90, 34) | wgk_sb(b, off + 91, 97) | wgk_sb(b, off + 92, 98) | wgk_sb(b, off + 93, 99) | wgk_sb(b, off + 94, 34) | wgk_sb(b, off + 95, 44) in
  let u12 = wgk_sb(b, off + 96, 34) | wgk_sb(b, off + 97, 115) | wgk_sb(b, off + 98, 99) | wgk_sb(b, off + 99, 111) | wgk_sb(b, off + 100, 112) | wgk_sb(b, off + 101, 101) | wgk_sb(b, off + 102, 34) | wgk_sb(b, off + 103, 58) in
  let u13 = wgk_sb(b, off + 104, 34) | wgk_sb(b, off + 105, 116) | wgk_sb(b, off + 106, 97) | wgk_sb(b, off + 107, 114) | wgk_sb(b, off + 108, 103) | wgk_sb(b, off + 109, 101) | wgk_sb(b, off + 110, 116) | wgk_sb(b, off + 111, 101) in
  let u14 = wgk_sb(b, off + 112, 100) | wgk_sb(b, off + 113, 45) | wgk_sb(b, off + 114, 111) | wgk_sb(b, off + 115, 114) | wgk_sb(b, off + 116, 45) | wgk_sb(b, off + 117, 100) | wgk_sb(b, off + 118, 114) | wgk_sb(b, off + 119, 121) in
  let u15 = wgk_sb(b, off + 120, 45) | wgk_sb(b, off + 121, 114) | wgk_sb(b, off + 122, 117) | wgk_sb(b, off + 123, 110) | wgk_sb(b, off + 124, 34) | wgk_sb(b, off + 125, 44) | wgk_sb(b, off + 126, 34) | wgk_sb(b, off + 127, 105) in
  let u16 = wgk_sb(b, off + 128, 110) | wgk_sb(b, off + 129, 118) | wgk_sb(b, off + 130, 101) | wgk_sb(b, off + 131, 110) | wgk_sb(b, off + 132, 116) | wgk_sb(b, off + 133, 111) | wgk_sb(b, off + 134, 114) | wgk_sb(b, off + 135, 121) in
  let u17 = wgk_sb(b, off + 136, 95) | wgk_sb(b, off + 137, 115) | wgk_sb(b, off + 138, 116) | wgk_sb(b, off + 139, 97) | wgk_sb(b, off + 140, 116) | wgk_sb(b, off + 141, 95) | wgk_sb(b, off + 142, 101) | wgk_sb(b, off + 143, 114) in
  let u18 = wgk_sb(b, off + 144, 114) | wgk_sb(b, off + 145, 111) | wgk_sb(b, off + 146, 114) | wgk_sb(b, off + 147, 115) | wgk_sb(b, off + 148, 34) | wgk_sb(b, off + 149, 58) | wgk_sb(b, off + 150, 48) | wgk_sb(b, off + 151, 125) in
  152 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8 | u9 | u10 | u11 | u12 | u13 | u14 | u15 | u16 | u17 | u18) & 0);

effect(mmap)
/// Selftest fixture 7.
fn sc_st_j7(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 123) | wgk_sb(b, off + 1, 34) | wgk_sb(b, off + 2, 100) | wgk_sb(b, off + 3, 101) | wgk_sb(b, off + 4, 108) | wgk_sb(b, off + 5, 101) | wgk_sb(b, off + 6, 116) | wgk_sb(b, off + 7, 101) in
  let u1 = wgk_sb(b, off + 8, 100) | wgk_sb(b, off + 9, 95) | wgk_sb(b, off + 10, 98) | wgk_sb(b, off + 11, 121) | wgk_sb(b, off + 12, 116) | wgk_sb(b, off + 13, 101) | wgk_sb(b, off + 14, 115) | wgk_sb(b, off + 15, 34) in
  let u2 = wgk_sb(b, off + 16, 58) | wgk_sb(b, off + 17, 48) | wgk_sb(b, off + 18, 44) | wgk_sb(b, off + 19, 34) | wgk_sb(b, off + 20, 103) | wgk_sb(b, off + 21, 101) | wgk_sb(b, off + 22, 110) | wgk_sb(b, off + 23, 101) in
  let u3 = wgk_sb(b, off + 24, 114) | wgk_sb(b, off + 25, 97) | wgk_sb(b, off + 26, 116) | wgk_sb(b, off + 27, 101) | wgk_sb(b, off + 28, 100) | wgk_sb(b, off + 29, 95) | wgk_sb(b, off + 30, 117) | wgk_sb(b, off + 31, 116) in
  let u4 = wgk_sb(b, off + 32, 99) | wgk_sb(b, off + 33, 34) | wgk_sb(b, off + 34, 58) | wgk_sb(b, off + 35, 34) | wgk_sb(b, off + 36, 116) | wgk_sb(b, off + 37, 51) | wgk_sb(b, off + 38, 34) | wgk_sb(b, off + 39, 44) in
  let u5 = wgk_sb(b, off + 40, 34) | wgk_sb(b, off + 41, 105) | wgk_sb(b, off + 42, 110) | wgk_sb(b, off + 43, 118) | wgk_sb(b, off + 44, 101) | wgk_sb(b, off + 45, 110) | wgk_sb(b, off + 46, 116) | wgk_sb(b, off + 47, 111) in
  let u6 = wgk_sb(b, off + 48, 114) | wgk_sb(b, off + 49, 121) | wgk_sb(b, off + 50, 95) | wgk_sb(b, off + 51, 99) | wgk_sb(b, off + 52, 111) | wgk_sb(b, off + 53, 109) | wgk_sb(b, off + 54, 112) | wgk_sb(b, off + 55, 108) in
  let u7 = wgk_sb(b, off + 56, 101) | wgk_sb(b, off + 57, 116) | wgk_sb(b, off + 58, 101) | wgk_sb(b, off + 59, 34) | wgk_sb(b, off + 60, 58) | wgk_sb(b, off + 61, 116) | wgk_sb(b, off + 62, 114) | wgk_sb(b, off + 63, 117) in
  let u8 = wgk_sb(b, off + 64, 101) | wgk_sb(b, off + 65, 44) | wgk_sb(b, off + 66, 34) | wgk_sb(b, off + 67, 105) | wgk_sb(b, off + 68, 110) | wgk_sb(b, off + 69, 118) | wgk_sb(b, off + 70, 101) | wgk_sb(b, off + 71, 110) in
  let u9 = wgk_sb(b, off + 72, 116) | wgk_sb(b, off + 73, 111) | wgk_sb(b, off + 74, 114) | wgk_sb(b, off + 75, 121) | wgk_sb(b, off + 76, 95) | wgk_sb(b, off + 77, 102) | wgk_sb(b, off + 78, 105) | wgk_sb(b, off + 79, 110) in
  let u10 = wgk_sb(b, off + 80, 103) | wgk_sb(b, off + 81, 101) | wgk_sb(b, off + 82, 114) | wgk_sb(b, off + 83, 112) | wgk_sb(b, off + 84, 114) | wgk_sb(b, off + 85, 105) | wgk_sb(b, off + 86, 110) | wgk_sb(b, off + 87, 116) in
  let u11 = wgk_sb(b, off + 88, 34) | wgk_sb(b, off + 89, 58) | wgk_sb(b, off + 90, 34) | wgk_sb(b, off + 91, 97) | wgk_sb(b, off + 92, 98) | wgk_sb(b, off + 93, 99) | wgk_sb(b, off + 94, 34) | wgk_sb(b, off + 95, 44) in
  let u12 = wgk_sb(b, off + 96, 34) | wgk_sb(b, off + 97, 115) | wgk_sb(b, off + 98, 99) | wgk_sb(b, off + 99, 111) | wgk_sb(b, off + 100, 112) | wgk_sb(b, off + 101, 101) | wgk_sb(b, off + 102, 34) | wgk_sb(b, off + 103, 58) in
  let u13 = wgk_sb(b, off + 104, 34) | wgk_sb(b, off + 105, 103) | wgk_sb(b, off + 106, 108) | wgk_sb(b, off + 107, 111) | wgk_sb(b, off + 108, 98) | wgk_sb(b, off + 109, 97) | wgk_sb(b, off + 110, 108) | wgk_sb(b, off + 111, 34) in
  let u14 = wgk_sb(b, off + 112, 44) | wgk_sb(b, off + 113, 34) | wgk_sb(b, off + 114, 105) | wgk_sb(b, off + 115, 110) | wgk_sb(b, off + 116, 118) | wgk_sb(b, off + 117, 101) | wgk_sb(b, off + 118, 110) | wgk_sb(b, off + 119, 116) in
  let u15 = wgk_sb(b, off + 120, 111) | wgk_sb(b, off + 121, 114) | wgk_sb(b, off + 122, 121) | wgk_sb(b, off + 123, 95) | wgk_sb(b, off + 124, 115) | wgk_sb(b, off + 125, 116) | wgk_sb(b, off + 126, 97) | wgk_sb(b, off + 127, 116) in
  let u16 = wgk_sb(b, off + 128, 95) | wgk_sb(b, off + 129, 101) | wgk_sb(b, off + 130, 114) | wgk_sb(b, off + 131, 114) | wgk_sb(b, off + 132, 111) | wgk_sb(b, off + 133, 114) | wgk_sb(b, off + 134, 115) | wgk_sb(b, off + 135, 34) in
  let u17 = wgk_sb(b, off + 136, 58) | wgk_sb(b, off + 137, 49) | wgk_sb(b, off + 138, 125) in
  139 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8 | u9 | u10 | u11 | u12 | u13 | u14 | u15 | u16 | u17) & 0);

effect(mmap)
/// Selftest track 3.
fn sc_st_tr3(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 123) | wgk_sb(b, off + 1, 34) | wgk_sb(b, off + 2, 119) | wgk_sb(b, off + 3, 111) | wgk_sb(b, off + 4, 114) | wgk_sb(b, off + 5, 107) | wgk_sb(b, off + 6, 115) | wgk_sb(b, off + 7, 112) in
  let u1 = wgk_sb(b, off + 8, 97) | wgk_sb(b, off + 9, 99) | wgk_sb(b, off + 10, 101) | wgk_sb(b, off + 11, 95) | wgk_sb(b, off + 12, 103) | wgk_sb(b, off + 13, 101) | wgk_sb(b, off + 14, 110) | wgk_sb(b, off + 15, 101) in
  let u2 = wgk_sb(b, off + 16, 114) | wgk_sb(b, off + 17, 97) | wgk_sb(b, off + 18, 116) | wgk_sb(b, off + 19, 101) | wgk_sb(b, off + 20, 100) | wgk_sb(b, off + 21, 34) | wgk_sb(b, off + 22, 58) | wgk_sb(b, off + 23, 123) in
  let u3 = wgk_sb(b, off + 24, 34) | wgk_sb(b, off + 25, 105) | wgk_sb(b, off + 26, 110) | wgk_sb(b, off + 27, 118) | wgk_sb(b, off + 28, 101) | wgk_sb(b, off + 29, 110) | wgk_sb(b, off + 30, 116) | wgk_sb(b, off + 31, 111) in
  let u4 = wgk_sb(b, off + 32, 114) | wgk_sb(b, off + 33, 121) | wgk_sb(b, off + 34, 95) | wgk_sb(b, off + 35, 102) | wgk_sb(b, off + 36, 105) | wgk_sb(b, off + 37, 110) | wgk_sb(b, off + 38, 103) | wgk_sb(b, off + 39, 101) in
  let u5 = wgk_sb(b, off + 40, 114) | wgk_sb(b, off + 41, 112) | wgk_sb(b, off + 42, 114) | wgk_sb(b, off + 43, 105) | wgk_sb(b, off + 44, 110) | wgk_sb(b, off + 45, 116) | wgk_sb(b, off + 46, 34) | wgk_sb(b, off + 47, 58) in
  let u6 = wgk_sb(b, off + 48, 34) | wgk_sb(b, off + 49, 97) | wgk_sb(b, off + 50, 98) | wgk_sb(b, off + 51, 99) | wgk_sb(b, off + 52, 34) | wgk_sb(b, off + 53, 44) | wgk_sb(b, off + 54, 34) | wgk_sb(b, off + 55, 108) in
  let u7 = wgk_sb(b, off + 56, 97) | wgk_sb(b, off + 57, 115) | wgk_sb(b, off + 58, 116) | wgk_sb(b, off + 59, 95) | wgk_sb(b, off + 60, 109) | wgk_sb(b, off + 61, 97) | wgk_sb(b, off + 62, 114) | wgk_sb(b, off + 63, 107) in
  let u8 = wgk_sb(b, off + 64, 101) | wgk_sb(b, off + 65, 114) | wgk_sb(b, off + 66, 34) | wgk_sb(b, off + 67, 58) | wgk_sb(b, off + 68, 34) | wgk_sb(b, off + 69, 116) | wgk_sb(b, off + 70, 50) | wgk_sb(b, off + 71, 34) in
  let u9 = wgk_sb(b, off + 72, 44) | wgk_sb(b, off + 73, 34) | wgk_sb(b, off + 74, 122) | wgk_sb(b, off + 75, 101) | wgk_sb(b, off + 76, 114) | wgk_sb(b, off + 77, 111) | wgk_sb(b, off + 78, 95) | wgk_sb(b, off + 79, 115) in
  let u10 = wgk_sb(b, off + 80, 116) | wgk_sb(b, off + 81, 114) | wgk_sb(b, off + 82, 101) | wgk_sb(b, off + 83, 97) | wgk_sb(b, off + 84, 107) | wgk_sb(b, off + 85, 34) | wgk_sb(b, off + 86, 58) | wgk_sb(b, off + 87, 50) in
  let u11 = wgk_sb(b, off + 88, 125) | wgk_sb(b, off + 89, 125) in
  90 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8 | u9 | u10 | u11) & 0);

effect(mmap)
/// Selftest track 4.
fn sc_st_tr4(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 123) | wgk_sb(b, off + 1, 34) | wgk_sb(b, off + 2, 119) | wgk_sb(b, off + 3, 111) | wgk_sb(b, off + 4, 114) | wgk_sb(b, off + 5, 107) | wgk_sb(b, off + 6, 115) | wgk_sb(b, off + 7, 112) in
  let u1 = wgk_sb(b, off + 8, 97) | wgk_sb(b, off + 9, 99) | wgk_sb(b, off + 10, 101) | wgk_sb(b, off + 11, 95) | wgk_sb(b, off + 12, 103) | wgk_sb(b, off + 13, 101) | wgk_sb(b, off + 14, 110) | wgk_sb(b, off + 15, 101) in
  let u2 = wgk_sb(b, off + 16, 114) | wgk_sb(b, off + 17, 97) | wgk_sb(b, off + 18, 116) | wgk_sb(b, off + 19, 101) | wgk_sb(b, off + 20, 100) | wgk_sb(b, off + 21, 34) | wgk_sb(b, off + 22, 58) | wgk_sb(b, off + 23, 123) in
  let u3 = wgk_sb(b, off + 24, 34) | wgk_sb(b, off + 25, 105) | wgk_sb(b, off + 26, 110) | wgk_sb(b, off + 27, 118) | wgk_sb(b, off + 28, 101) | wgk_sb(b, off + 29, 110) | wgk_sb(b, off + 30, 116) | wgk_sb(b, off + 31, 111) in
  let u4 = wgk_sb(b, off + 32, 114) | wgk_sb(b, off + 33, 121) | wgk_sb(b, off + 34, 95) | wgk_sb(b, off + 35, 102) | wgk_sb(b, off + 36, 105) | wgk_sb(b, off + 37, 110) | wgk_sb(b, off + 38, 103) | wgk_sb(b, off + 39, 101) in
  let u5 = wgk_sb(b, off + 40, 114) | wgk_sb(b, off + 41, 112) | wgk_sb(b, off + 42, 114) | wgk_sb(b, off + 43, 105) | wgk_sb(b, off + 44, 110) | wgk_sb(b, off + 45, 116) | wgk_sb(b, off + 46, 34) | wgk_sb(b, off + 47, 58) in
  let u6 = wgk_sb(b, off + 48, 34) | wgk_sb(b, off + 49, 97) | wgk_sb(b, off + 50, 98) | wgk_sb(b, off + 51, 99) | wgk_sb(b, off + 52, 34) | wgk_sb(b, off + 53, 44) | wgk_sb(b, off + 54, 34) | wgk_sb(b, off + 55, 108) in
  let u7 = wgk_sb(b, off + 56, 97) | wgk_sb(b, off + 57, 115) | wgk_sb(b, off + 58, 116) | wgk_sb(b, off + 59, 95) | wgk_sb(b, off + 60, 109) | wgk_sb(b, off + 61, 97) | wgk_sb(b, off + 62, 114) | wgk_sb(b, off + 63, 107) in
  let u8 = wgk_sb(b, off + 64, 101) | wgk_sb(b, off + 65, 114) | wgk_sb(b, off + 66, 34) | wgk_sb(b, off + 67, 58) | wgk_sb(b, off + 68, 34) | wgk_sb(b, off + 69, 116) | wgk_sb(b, off + 70, 51) | wgk_sb(b, off + 71, 34) in
  let u9 = wgk_sb(b, off + 72, 44) | wgk_sb(b, off + 73, 34) | wgk_sb(b, off + 74, 122) | wgk_sb(b, off + 75, 101) | wgk_sb(b, off + 76, 114) | wgk_sb(b, off + 77, 111) | wgk_sb(b, off + 78, 95) | wgk_sb(b, off + 79, 115) in
  let u10 = wgk_sb(b, off + 80, 116) | wgk_sb(b, off + 81, 114) | wgk_sb(b, off + 82, 101) | wgk_sb(b, off + 83, 97) | wgk_sb(b, off + 84, 107) | wgk_sb(b, off + 85, 34) | wgk_sb(b, off + 86, 58) | wgk_sb(b, off + 87, 50) in
  let u11 = wgk_sb(b, off + 88, 125) | wgk_sb(b, off + 89, 125) in
  90 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8 | u9 | u10 | u11) & 0);

effect(mmap)
/// Selftest bad flag.
fn sc_st_badflag(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 45) | wgk_sb(b, off + 1, 45) | wgk_sb(b, off + 2, 115) | wgk_sb(b, off + 3, 116) | wgk_sb(b, off + 4, 111) | wgk_sb(b, off + 5, 114) | wgk_sb(b, off + 6, 97) | wgk_sb(b, off + 7, 103) in
  let u1 = wgk_sb(b, off + 8, 101) | wgk_sb(b, off + 9, 45) | wgk_sb(b, off + 10, 99) | wgk_sb(b, off + 11, 111) | wgk_sb(b, off + 12, 110) | wgk_sb(b, off + 13, 118) | wgk_sb(b, off + 14, 101) | wgk_sb(b, off + 15, 114) in
  let u2 = wgk_sb(b, off + 16, 103) | wgk_sb(b, off + 17, 101) | wgk_sb(b, off + 18, 110) | wgk_sb(b, off + 19, 99) | wgk_sb(b, off + 20, 101) | wgk_sb(b, off + 21, 120) in
  22 + ((u0 | u1 | u2) & 0);


effect(write)
/// Emits fail-closed rc=64 error for malformed --storage-convergence CLI arguments.
fn sc_emit_bad_args() -> int =
  let u = sys_write(2, "STORAGE_CONVERGENCE=BAD_ARGS\n", 29) in
  64 + (u & 0);

effect(mmap)
/// Copies argv[idx] into dst (max 4095 bytes) and NUL-terminates; returns length.
fn sc_argv_copy(idx:int, dst:int) -> int =
  let i = wgk_s32(dst, 4096, 0) in
  let _w = while (wgk_g32(dst, 4096) < 4095) {
    let k = wgk_g32(dst, 4096) in
    let c = cli_argv_byte(idx, k) & 255 in
    let _s = wgk_sb(dst, k, c) in
    (c == 0) ? wgk_s32(dst, 4096, 4096 + k) : wgk_s32(dst, 4096, k + 1)
  } in
  let raw = wgk_g32(dst, 4096) in
  let len = raw >= 4096 ? (raw - 4096) : raw in
  let _z = wgk_sb(dst, len, 0) in
  len + ((i + _w + _z) & 0);

effect(mmap)
/// Checks whether two byte slices p[0..n) and s[0..slen) are identical.
fn sc_eq_buf(p:int, n:int, s:int, slen:int, tmp:int) -> int =
  n != slen ? 0 : (
    let _a = wgk_s32(tmp, 0, 0) in
    let _b = wgk_s32(tmp, 4, 0) in
    let _w = while (wgk_g32(tmp, 0) < n && wgk_g32(tmp, 4) == 0) {
      let i = wgk_g32(tmp, 0) in
      (wgk_ub(p, i) != wgk_ub(s, i)) ? wgk_s32(tmp, 4, 1) : wgk_s32(tmp, 0, i + 1)
    } in
    (wgk_g32(tmp, 4) == 0 ? 1 : 0) + ((_a + _b + _w) & 0)
  );

effect(mmap)
fn sc_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

effect(mmap)
/// Copies len bytes from src into dst and NUL-terminates (capped at max-1).
fn sc_copy_bytes(dst:int, src:int, len:int, max:int, tmp:int) -> int =
  let n = len < (max - 1) ? len : (max - 1) in
  let n2 = n > 0 ? n : 0 in
  let _a = wgk_s32(tmp, 0, 0) in
  let _w = while (wgk_g32(tmp, 0) < n2) {
    let i = wgk_g32(tmp, 0) in
    let _s = wgk_sb(dst, i, wgk_ub(src, i)) in
    wgk_s32(tmp, 0, i + 1) + (_s & 0)
  } in
  let _z = wgk_sb(dst, n2, 0) in
  n2 + ((_a + _w + _z) & 0);

effect(mmap)
/// Appends a single byte into dst at pos if pos < max-1; returns next pos.
fn sc_put_b(dst:int, pos:int, max:int, ch:int) -> int =
  pos >= (max - 1) ? pos : (let u = wgk_sb(dst, pos, ch) in pos + 1 + (u & 0));

effect(mmap)
/// Appends n bytes from src into dst at pos (bounded by max-1); returns next pos.
fn sc_put_buf(dst:int, pos:int, max:int, src:int, n:int, tmp:int) -> int =
  let room = (max - 1) - pos in
  let take = n < room ? n : room in
  let t2 = take > 0 ? take : 0 in
  let _a = wgk_s32(tmp, 0, 0) in
  let _w = while (wgk_g32(tmp, 0) < t2) {
    let i = wgk_g32(tmp, 0) in
    let _s = wgk_sb(dst, pos + i, wgk_ub(src, i)) in
    wgk_s32(tmp, 0, i + 1) + (_s & 0)
  } in
  (pos + t2) + ((_a + _w) & 0);

effect(mmap)
/// Appends non-negative integer v as decimal ASCII into dst at pos.
fn sc_put_u64(dst:int, pos:int, max:int, v:int, tmp:int) -> int =
  let nv = v < 0 ? 0 : v in
  nv == 0 ? sc_put_b(dst, pos, max, 48) : (
    let _a = wgk_s32(tmp, 0, nv) in
    let _b = wgk_s32(tmp, 4, 0) in
    let _w1 = while (wgk_g32(tmp, 0) > 0 && wgk_g32(tmp, 4) < 20) {
      let q = wgk_g32(tmp, 0) in
      let d = wgk_g32(tmp, 4) in
      let _s = wgk_sb(tmp, 16 + d, 48 + (q % 10)) in
      wgk_s32(tmp, 0, q / 10) + wgk_s32(tmp, 4, d + 1) + (_s & 0)
    } in
    let cnt = wgk_g32(tmp, 4) in
    (pos + cnt) >= max ? pos : (
      let _c = wgk_s32(tmp, 0, 0) in
      let _w2 = while (wgk_g32(tmp, 0) < cnt) {
        let i = wgk_g32(tmp, 0) in
        let _s = wgk_sb(dst, pos + i, wgk_ub(tmp, 16 + cnt - 1 - i)) in
        wgk_s32(tmp, 0, i + 1) + (_s & 0)
      } in
      (pos + cnt) + ((_a + _b + _w1 + _c + _w2) & 0)
    )
  );

effect(mmap)
/// Appends `"key":val` (with leading comma if cnt > 0) into a JSON object buffer.
fn sc_kv_append(dst:int, pos:int, max:int, cnt:int, key:int, klen:int, val:int, tmp:int) -> int =
  let p0 = cnt > 0 ? sc_put_b(dst, pos, max, 44) : pos in
  let p1 = sc_put_b(dst, p0, max, 34) in
  let p2 = sc_put_buf(dst, p1, max, key, klen, tmp) in
  let p3 = sc_put_b(dst, p2, max, 34) in
  let p4 = sc_put_b(dst, p3, max, 58) in
  sc_put_u64(dst, p4, max, val, tmp);

effect(mmap)
/// Appends `"key"` (with leading comma if cnt > 0) into a JSON array buffer.
fn sc_arr_append(dst:int, pos:int, max:int, cnt:int, key:int, klen:int, tmp:int) -> int =
  let p0 = cnt > 0 ? sc_put_b(dst, pos, max, 44) : pos in
  let p1 = sc_put_b(dst, p0, max, 34) in
  let p2 = sc_put_buf(dst, p1, max, key, klen, tmp) in
  sc_put_b(dst, p2, max, 34);

effect(mmap)
/// Finds top-level JSON key in object b[0..len), returning value start offset or -1 if absent.
fn sc_find_key_val(b:int, len:int, key:int, klen:int, st:int) -> int =
  // st: 0=pos, 4=depth, 8=instr, 12=esc, 16=res, 20=done, 24=tmp
  let _i0 = wgk_s32(st, 0, 0) | wgk_s32(st, 4, 0) | wgk_s32(st, 8, 0) in
  let _i1 = wgk_s32(st, 12, 0) | wgk_s32(st, 16, 0 - 1) | wgk_s32(st, 20, 0) in
  let _w = while (wgk_g32(st, 0) < len && wgk_g32(st, 20) == 0) {
    let pos = wgk_g32(st, 0) in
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
        let _ws1 = while (wgk_g32(st, 24) < len && sc_is_ws(wgk_ub(b, wgk_g32(st, 24))) == 1) {
          wgk_s32(st, 24, wgk_g32(st, 24) + 1)
        } in
        let aq = wgk_g32(st, 24) in
        (aq < len && wgk_ub(b, aq) == 58) ? (
          let _v = wgk_s32(st, 24, aq + 1) in
          let _ws2 = while (wgk_g32(st, 24) < len && sc_is_ws(wgk_ub(b, wgk_g32(st, 24))) == 1) {
            wgk_s32(st, 24, wgk_g32(st, 24) + 1)
          } in
          wgk_s32(st, 16, wgk_g32(st, 24)) + wgk_s32(st, 20, 1) + ((_q + _ws1 + _v + _ws2) & 0)
        ) : (wgk_s32(st, 8, 1) + wgk_s32(st, 0, pos + 1) + ((_q + _ws1) & 0))
      ) : (wgk_s32(st, 8, 1) + wgk_s32(st, 0, pos + 1))
    ) :
    wgk_s32(st, 0, pos + 1)
  } in
  let res = wgk_g32(st, 16) in
  (res == 4294967295 ? (0 - 1) : res) + ((_i0 + _i1 + _w) & 0);

effect(mmap)
/// Reads a signed integer JSON field at top level (truncating fractional part), or returns def.
fn sc_json_int(b:int, len:int, key:int, klen:int, def:int, st:int) -> int =
  let vpos = sc_find_key_val(b, len, key, klen, st) in
  (vpos < 0 || vpos >= len) ? def : (
    let c0 = wgk_ub(b, vpos) in
    let neg = c0 == 45 ? 1 : 0 in
    let dstart = neg == 1 ? (vpos + 1) : vpos in
    let _a = wgk_s32(st, 0, dstart) | wgk_s32(st, 4, 0) | wgk_s32(st, 8, 0) in
    let _w = while (wgk_g32(st, 0) < len && wgk_g32(st, 4) < 18 && wgk_ub(b, wgk_g32(st, 0)) >= 48 && wgk_ub(b, wgk_g32(st, 0)) <= 57) {
      let p = wgk_g32(st, 0) in
      let mag = wgk_g32(st, 8) in
      wgk_s32(st, 8, (mag * 10) + (wgk_ub(b, p) - 48)) +
      wgk_s32(st, 4, wgk_g32(st, 4) + 1) +
      wgk_s32(st, 0, p + 1)
    } in
    let nd = wgk_g32(st, 4) in
    let mag = wgk_g32(st, 8) in
    nd == 0 ? (def + ((_a + _w) & 0)) : ((neg == 1 ? (0 - mag) : mag) + ((_a + _w) & 0))
  );

effect(mmap)
/// Reads a boolean JSON field at top level: returns 1 if literal true, else 0.
fn sc_json_bool(b:int, len:int, key:int, klen:int, st:int) -> int =
  let vpos = sc_find_key_val(b, len, key, klen, st) in
  (vpos < 0 || (vpos + 4) > len) ? 0 : sc_is_true_4(b + vpos, 4);

effect(mmap)
/// Reads a JSON string field at top level into dst (NUL-terminated), returning copied length.
fn sc_json_str(b:int, len:int, key:int, klen:int, dst:int, max:int, st:int) -> int =
  let vpos = sc_find_key_val(b, len, key, klen, st) in
  (vpos < 0 || vpos >= len || wgk_ub(b, vpos) != 34) ? (let u = wgk_sb(dst, 0, 0) in u & 0) : (
    let _a = wgk_s32(st, 0, 0) in
    let lim = (len - (vpos + 1)) < (max - 1) ? (len - (vpos + 1)) : (max - 1) in
    let _w = while (wgk_g32(st, 0) < lim) {
      let i = wgk_g32(st, 0) in
      let c = wgk_ub(b, vpos + 1 + i) in
      (c == 34 || c == 92) ? wgk_s32(st, 0, lim + i + 1) : (
        let _s = wgk_sb(dst, i, c) in
        wgk_s32(st, 0, i + 1) + (_s & 0)
      )
    } in
    let raw = wgk_g32(st, 0) in
    let slen = raw > lim ? (raw - lim - 1) : raw in
    let _z = wgk_sb(dst, slen, 0) in
    slen + ((_a + _w + _z) & 0)
  );

effect(mmap)
/// Extracts a top-level JSON object value `{...}` for key into dst; returns byte length or 0.
fn sc_json_obj_slice(b:int, len:int, key:int, klen:int, dst:int, max:int, st:int) -> int =
  let vpos = sc_find_key_val(b, len, key, klen, st) in
  (vpos < 0 || vpos >= len || wgk_ub(b, vpos) != 123) ? (let u = wgk_sb(dst, 0, 0) in u & 0) : (
    let _i0 = wgk_s32(st, 0, vpos) | wgk_s32(st, 4, 0) | wgk_s32(st, 8, 0) | wgk_s32(st, 12, 0) | wgk_s32(st, 16, 0) in
    let _w = while (wgk_g32(st, 0) < len && wgk_g32(st, 16) == 0) {
      let pos = wgk_g32(st, 0) in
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
      wgk_s32(st, 0, pos + 1)
    } in
    let endp = wgk_g32(st, 16) in
    endp <= vpos ? (let z = wgk_sb(dst, 0, 0) in (_i0 + _w + z) & 0) : sc_copy_bytes(dst, b + vpos, endp - vpos, max, st + 32)
  );

effect(mmap)
/// Mirrors exhaustive-convergence.py docker_pending: non-dict JSON (e.g. `[]`) coerces to `{}` (0).
fn sc_docker_dict_len(b:int, len:int, st:int) -> int =
  let _p = wgk_s32(st, 0, 0) in
  let _ws = while (wgk_g32(st, 0) < len && sc_is_ws(wgk_ub(b, wgk_g32(st, 0))) == 1) {
    wgk_s32(st, 0, wgk_g32(st, 0) + 1)
  } in
  let p = wgk_g32(st, 0) in
  (len <= 0 || p >= len || wgk_ub(b, p) != 123) ? ((_p + _ws) & 0) : (
    let _i0 = wgk_s32(st, 0, 0) | wgk_s32(st, 4, 0) | wgk_s32(st, 8, 0) | wgk_s32(st, 12, 0) | wgk_s32(st, 16, 0) in
    let _w = while (wgk_g32(st, 0) < len) {
      let pos = wgk_g32(st, 0) in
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
      wgk_s32(st, 0, pos + 1)
    } in
    wgk_g32(st, 16) + ((_p + _ws + _i0 + _w) & 0)
  );

effect(mmap)
/// Builds `<dir>/<fname>\0` into dst (max 1536 bytes); returns length or -1 on overflow.
fn sc_join_path(dir:int, dlen:int, fname:int, flen:int, dst:int, tmp:int) -> int =
  (dlen <= 0 || flen <= 0 || (dlen + 1 + flen) >= 1535) ? (0 - 1) : (
    let p0 = sc_copy_bytes(dst, dir, dlen, 1536, tmp) in
    let p1 = wgk_ub(dst, p0 - 1) == 47 ? p0 : sc_put_b(dst, p0, 1536, 47) in
    let p2 = sc_put_buf(dst, p1, 1536, fname, flen, tmp) in
    let u = wgk_sb(dst, p2, 0) in
    p2 + (u & 0)
  );

effect(fs_rw)
/// Reads up to max-1 bytes from path into dst and NUL-terminates; returns length or -1 on error.
fn sc_read_file(path:int, dst:int, max:int) -> int =
  let fd = sys_openat(0 - 100, path, 524288, 0) in
  fd < 0 ? (let u = wgk_sb(dst, 0, 0) in (0 - 1) + (u & 0)) : (
    let n1 = sys_read(fd, dst, max - 1) in
    let n1ok = n1 > 0 ? n1 : 0 in
    let n2 = (n1ok > 0 && n1ok < (max - 1)) ? sys_read(fd, dst + n1ok, (max - 1) - n1ok) : 0 in
    let tot = n1ok + (n2 > 0 ? n2 : 0) in
    let cl = sys_close(fd) in
    let z = wgk_sb(dst, tot, 0) in
    tot + ((cl + z) & 0)
  );

effect(mmap)
/// Evaluates a single sweep JSON against previous track JSON (REQUIRED_ZERO_STREAK=3).
/// Returns packed: known | (converged << 1) | (complete << 2) | (streak << 8) | (value << 24).
fn sc_eval_sweep(buf:int, blen:int, track:int, tlen:int, name:int, nlen:int, sc:int) -> int =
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
  let m0 = sc_json_str(buf, blen, kb, k2l, m, 255, scan_st) in
  let k3l = sc_w_k_upd_utc(kb, 0) in
  let mlen = m0 > 0 ? m0 : sc_json_str(buf, blen, kb, k3l, m, 255, scan_st) in
  let k4l = sc_w_k_inv_fp(kb, 0) in
  let fplen = sc_json_str(buf, blen, kb, k4l, fp, 255, scan_st) in
  let k5l = sc_w_k_inv_ok(kb, 0) in
  let inv_ok = sc_json_bool(buf, blen, kb, k5l, scan_st) in
  let complete = (inv_ok == 1 && fplen > 0) ? 1 : 0 in
  let k6l = sc_w_k_scope(kb, 0) in
  let sclen = sc_json_str(buf, blen, kb, k6l, scope_b, 64, scan_st) in
  let scope_bad = sc_is_targeted_scope(scope_b, sclen) in
  let k7l = sc_w_k_stat_err(kb, 0) in
  let stat_err = sc_json_int(buf, blen, kb, k7l, 0, scan_st) in
  let wlen = sc_json_obj_slice(track, tlen, name, nlen, ws_sub, 1900, scan_st) in
  let k8l = sc_w_k_zstreak(kb, 0) in
  let old_streak = wlen > 0 ? sc_json_int(ws_sub, wlen, kb, k8l, 0, scan_st) : 0 in
  let k9l = sc_w_k_inv_fp(kb, 0) in
  let old_fplen = wlen > 0 ? sc_json_str(ws_sub, wlen, kb, k9l, old_fp, 255, scan_st) : 0 in
  let k10l = sc_w_k_last_m(kb, 0) in
  let old_mlen = wlen > 0 ? sc_json_str(ws_sub, wlen, kb, k10l, old_m, 255, scan_st) : 0 in
  let fp_same = sc_eq_buf(fp, fplen, old_fp, old_fplen, scan_st + 32) in
  let m_same = sc_eq_buf(m, mlen, old_m, old_mlen, scan_st + 32) in
  let reset = (fplen == 0 || fp_same == 0 || val != 0 || scope_bad == 1 || stat_err > 0) ? 1 : 0 in
  let s0 = reset == 1 ? 0 : old_streak in
  let s1 = (complete == 1 && val == 0 && mlen > 0 && m_same == 0) ? (s0 + 1) : s0 in
  let conv = (complete == 1 && val == 0 && s1 >= 3) ? 1 : 0 in
  let known = val >= 0 ? 1 : 0 in
  let _sm = wgk_s32(sc + 61440, 40, mlen) | wgk_s32(sc + 61440, 44, fplen) in
  (known | (conv << 1) | (complete << 2) | (s1 << 8) | ((val >= 0 ? val : 0) << 24)) + (_sm & 0);

effect(mmap)
/// Records a hard backlog result into hard_nonzero / hard_unknown / all_hard_ok state.
fn sc_record_hard(st:int, hnz:int, huk:int, name:int, nlen:int, val:int) -> int =
  val < 0 ? (
    let p = wgk_g32(st, 8) in
    let c = wgk_g32(st, 24) in
    let np = sc_arr_append(huk, p, 2048, c, name, nlen, st + 64) in
    (wgk_s32(st, 8, np) + wgk_s32(st, 24, c + 1) + wgk_s32(st, 16, 0)) & 0
  ) :
  val > 0 ? (
    let p = wgk_g32(st, 4) in
    let c = wgk_g32(st, 28) in
    let np = sc_kv_append(hnz, p, 2048, c, name, nlen, val, st + 64) in
    (wgk_s32(st, 4, np) + wgk_s32(st, 28, c + 1) + wgk_s32(st, 16, 0)) & 0
  ) : 0;

effect(mmap)
/// Records a sweep evaluation into sweeps_pending / all_swp_ok state.
fn sc_record_sweep(st:int, swp:int, name:int, nlen:int, packed:int) -> int =
  let known = packed & 1 in
  let conv = (packed >> 1) & 1 in
  let val = packed >> 24 in
  (known == 1 && conv == 0) ? (
    let p = wgk_g32(st, 12) in
    let c = wgk_g32(st, 32) in
    let np = sc_kv_append(swp, p, 2048, c, name, nlen, val, st + 64) in
    (wgk_s32(st, 12, np) + wgk_s32(st, 32, c + 1) + wgk_s32(st, 20, 0)) & 0
  ) : (known == 0 ? wgk_s32(st, 20, 0) : 0);

effect(mmap)
/// Exact NUL-terminated match for --out-dir.
fn sc_is_out_dir_flag(p:int, n:int) -> int =
  (n == 9 && wgk_ub(p,0)==45 && wgk_ub(p,1)==45 && wgk_ub(p,2)==111 && wgk_ub(p,3)==117 && wgk_ub(p,4)==116 && wgk_ub(p,5)==45 && wgk_ub(p,6)==100 && wgk_ub(p,7)==105 && wgk_ub(p,8)==114) ? 1 : 0;

effect(mmap)
/// Writes exhaustive-convergence.json filename.
fn sc_w_f_out(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 101) | wgk_sb(b, off + 1, 120) | wgk_sb(b, off + 2, 104) | wgk_sb(b, off + 3, 97) | wgk_sb(b, off + 4, 117) | wgk_sb(b, off + 5, 115) | wgk_sb(b, off + 6, 116) | wgk_sb(b, off + 7, 105) in
  let u1 = wgk_sb(b, off + 8, 118) | wgk_sb(b, off + 9, 101) | wgk_sb(b, off + 10, 45) | wgk_sb(b, off + 11, 99) | wgk_sb(b, off + 12, 111) | wgk_sb(b, off + 13, 110) | wgk_sb(b, off + 14, 118) | wgk_sb(b, off + 15, 101) in
  let u2 = wgk_sb(b, off + 16, 114) | wgk_sb(b, off + 17, 103) | wgk_sb(b, off + 18, 101) | wgk_sb(b, off + 19, 110) | wgk_sb(b, off + 20, 99) | wgk_sb(b, off + 21, 101) | wgk_sb(b, off + 22, 46) | wgk_sb(b, off + 23, 106) in
  let u3 = wgk_sb(b, off + 24, 115) | wgk_sb(b, off + 25, 111) | wgk_sb(b, off + 26, 110) in
  27 + ((u0 | u1 | u2 | u3) & 0);

effect(mmap)
/// Writes github-workspace-archive dirname.
fn sc_w_f_proof_dir(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 103) | wgk_sb(b, off + 1, 105) | wgk_sb(b, off + 2, 116) | wgk_sb(b, off + 3, 104) | wgk_sb(b, off + 4, 117) | wgk_sb(b, off + 5, 98) | wgk_sb(b, off + 6, 45) | wgk_sb(b, off + 7, 119) in
  let u1 = wgk_sb(b, off + 8, 111) | wgk_sb(b, off + 9, 114) | wgk_sb(b, off + 10, 107) | wgk_sb(b, off + 11, 115) | wgk_sb(b, off + 12, 112) | wgk_sb(b, off + 13, 97) | wgk_sb(b, off + 14, 99) | wgk_sb(b, off + 15, 101) in
  let u2 = wgk_sb(b, off + 16, 45) | wgk_sb(b, off + 17, 97) | wgk_sb(b, off + 18, 114) | wgk_sb(b, off + 19, 99) | wgk_sb(b, off + 20, 104) | wgk_sb(b, off + 21, 105) | wgk_sb(b, off + 22, 118) | wgk_sb(b, off + 23, 101) in
  24 + ((u0 | u1 | u2) & 0);

effect(mmap)
/// Writes metric name github_workspace_existing_proofs.
fn sc_w_n_proofs(b:int, off:int) -> int =
  let u0 = wgk_sb(b, off + 0, 103) | wgk_sb(b, off + 1, 105) | wgk_sb(b, off + 2, 116) | wgk_sb(b, off + 3, 104) | wgk_sb(b, off + 4, 117) | wgk_sb(b, off + 5, 98) | wgk_sb(b, off + 6, 95) | wgk_sb(b, off + 7, 119) in
  let u1 = wgk_sb(b, off + 8, 111) | wgk_sb(b, off + 9, 114) | wgk_sb(b, off + 10, 107) | wgk_sb(b, off + 11, 115) | wgk_sb(b, off + 12, 112) | wgk_sb(b, off + 13, 97) | wgk_sb(b, off + 14, 99) | wgk_sb(b, off + 15, 101) in
  let u2 = wgk_sb(b, off + 16, 95) | wgk_sb(b, off + 17, 101) | wgk_sb(b, off + 18, 120) | wgk_sb(b, off + 19, 105) | wgk_sb(b, off + 20, 115) | wgk_sb(b, off + 21, 116) | wgk_sb(b, off + 22, 105) | wgk_sb(b, off + 23, 110) in
  let u3 = wgk_sb(b, off + 24, 103) | wgk_sb(b, off + 25, 95) | wgk_sb(b, off + 26, 112) | wgk_sb(b, off + 27, 114) | wgk_sb(b, off + 28, 111) | wgk_sb(b, off + 29, 111) | wgk_sb(b, off + 30, 102) | wgk_sb(b, off + 31, 115) in
  32 + ((u0 | u1 | u2 | u3) & 0);

effect(mmap)
/// Appends JSON fragment for sc_app_trk_hdr.
fn sc_app_trk_hdr(dst:int, pos:int) -> int =
  (pos + 49) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 123) | wgk_sb(dst, pos + 1, 34) | wgk_sb(dst, pos + 2, 119) | wgk_sb(dst, pos + 3, 111) | wgk_sb(dst, pos + 4, 114) | wgk_sb(dst, pos + 5, 107) | wgk_sb(dst, pos + 6, 115) | wgk_sb(dst, pos + 7, 112) in
  let u1 = wgk_sb(dst, pos + 8, 97) | wgk_sb(dst, pos + 9, 99) | wgk_sb(dst, pos + 10, 101) | wgk_sb(dst, pos + 11, 95) | wgk_sb(dst, pos + 12, 103) | wgk_sb(dst, pos + 13, 101) | wgk_sb(dst, pos + 14, 110) | wgk_sb(dst, pos + 15, 101) in
  let u2 = wgk_sb(dst, pos + 16, 114) | wgk_sb(dst, pos + 17, 97) | wgk_sb(dst, pos + 18, 116) | wgk_sb(dst, pos + 19, 101) | wgk_sb(dst, pos + 20, 100) | wgk_sb(dst, pos + 21, 34) | wgk_sb(dst, pos + 22, 58) | wgk_sb(dst, pos + 23, 123) in
  let u3 = wgk_sb(dst, pos + 24, 34) | wgk_sb(dst, pos + 25, 105) | wgk_sb(dst, pos + 26, 110) | wgk_sb(dst, pos + 27, 118) | wgk_sb(dst, pos + 28, 101) | wgk_sb(dst, pos + 29, 110) | wgk_sb(dst, pos + 30, 116) | wgk_sb(dst, pos + 31, 111) in
  let u4 = wgk_sb(dst, pos + 32, 114) | wgk_sb(dst, pos + 33, 121) | wgk_sb(dst, pos + 34, 95) | wgk_sb(dst, pos + 35, 102) | wgk_sb(dst, pos + 36, 105) | wgk_sb(dst, pos + 37, 110) | wgk_sb(dst, pos + 38, 103) | wgk_sb(dst, pos + 39, 101) in
  let u5 = wgk_sb(dst, pos + 40, 114) | wgk_sb(dst, pos + 41, 112) | wgk_sb(dst, pos + 42, 114) | wgk_sb(dst, pos + 43, 105) | wgk_sb(dst, pos + 44, 110) | wgk_sb(dst, pos + 45, 116) | wgk_sb(dst, pos + 46, 34) | wgk_sb(dst, pos + 47, 58) in
  let u6 = wgk_sb(dst, pos + 48, 34) in
  pos + 49 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6) & 0)
  );

effect(mmap)
/// Appends JSON fragment for sc_app_trk_mid1.
fn sc_app_trk_mid1(dst:int, pos:int) -> int =
  (pos + 17) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 34) | wgk_sb(dst, pos + 1, 44) | wgk_sb(dst, pos + 2, 34) | wgk_sb(dst, pos + 3, 108) | wgk_sb(dst, pos + 4, 97) | wgk_sb(dst, pos + 5, 115) | wgk_sb(dst, pos + 6, 116) | wgk_sb(dst, pos + 7, 95) in
  let u1 = wgk_sb(dst, pos + 8, 109) | wgk_sb(dst, pos + 9, 97) | wgk_sb(dst, pos + 10, 114) | wgk_sb(dst, pos + 11, 107) | wgk_sb(dst, pos + 12, 101) | wgk_sb(dst, pos + 13, 114) | wgk_sb(dst, pos + 14, 34) | wgk_sb(dst, pos + 15, 58) in
  let u2 = wgk_sb(dst, pos + 16, 34) in
  pos + 17 + ((u0 | u1 | u2) & 0)
  );

effect(mmap)
/// Appends JSON fragment for sc_app_trk_mid2.
fn sc_app_trk_mid2(dst:int, pos:int) -> int =
  (pos + 15) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 34) | wgk_sb(dst, pos + 1, 44) | wgk_sb(dst, pos + 2, 34) | wgk_sb(dst, pos + 3, 108) | wgk_sb(dst, pos + 4, 97) | wgk_sb(dst, pos + 5, 115) | wgk_sb(dst, pos + 6, 116) | wgk_sb(dst, pos + 7, 95) in
  let u1 = wgk_sb(dst, pos + 8, 118) | wgk_sb(dst, pos + 9, 97) | wgk_sb(dst, pos + 10, 108) | wgk_sb(dst, pos + 11, 117) | wgk_sb(dst, pos + 12, 101) | wgk_sb(dst, pos + 13, 34) | wgk_sb(dst, pos + 14, 58) in
  pos + 15 + ((u0 | u1) & 0)
  );

effect(mmap)
/// Appends JSON fragment for sc_app_trk_mid3.
fn sc_app_trk_mid3(dst:int, pos:int) -> int =
  (pos + 15) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 44) | wgk_sb(dst, pos + 1, 34) | wgk_sb(dst, pos + 2, 122) | wgk_sb(dst, pos + 3, 101) | wgk_sb(dst, pos + 4, 114) | wgk_sb(dst, pos + 5, 111) | wgk_sb(dst, pos + 6, 95) | wgk_sb(dst, pos + 7, 115) in
  let u1 = wgk_sb(dst, pos + 8, 116) | wgk_sb(dst, pos + 9, 114) | wgk_sb(dst, pos + 10, 101) | wgk_sb(dst, pos + 11, 97) | wgk_sb(dst, pos + 12, 107) | wgk_sb(dst, pos + 13, 34) | wgk_sb(dst, pos + 14, 58) in
  pos + 15 + ((u0 | u1) & 0)
  );

effect(mmap)
/// Appends JSON fragment for sc_app_trk_sep.
fn sc_app_trk_sep(dst:int, pos:int) -> int =
  (pos + 46) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 125) | wgk_sb(dst, pos + 1, 44) | wgk_sb(dst, pos + 2, 34) | wgk_sb(dst, pos + 3, 119) | wgk_sb(dst, pos + 4, 111) | wgk_sb(dst, pos + 5, 114) | wgk_sb(dst, pos + 6, 107) | wgk_sb(dst, pos + 7, 115) in
  let u1 = wgk_sb(dst, pos + 8, 112) | wgk_sb(dst, pos + 9, 97) | wgk_sb(dst, pos + 10, 99) | wgk_sb(dst, pos + 11, 101) | wgk_sb(dst, pos + 12, 95) | wgk_sb(dst, pos + 13, 115) | wgk_sb(dst, pos + 14, 116) | wgk_sb(dst, pos + 15, 97) in
  let u2 = wgk_sb(dst, pos + 16, 108) | wgk_sb(dst, pos + 17, 101) | wgk_sb(dst, pos + 18, 34) | wgk_sb(dst, pos + 19, 58) | wgk_sb(dst, pos + 20, 123) | wgk_sb(dst, pos + 21, 34) | wgk_sb(dst, pos + 22, 105) | wgk_sb(dst, pos + 23, 110) in
  let u3 = wgk_sb(dst, pos + 24, 118) | wgk_sb(dst, pos + 25, 101) | wgk_sb(dst, pos + 26, 110) | wgk_sb(dst, pos + 27, 116) | wgk_sb(dst, pos + 28, 111) | wgk_sb(dst, pos + 29, 114) | wgk_sb(dst, pos + 30, 121) | wgk_sb(dst, pos + 31, 95) in
  let u4 = wgk_sb(dst, pos + 32, 102) | wgk_sb(dst, pos + 33, 105) | wgk_sb(dst, pos + 34, 110) | wgk_sb(dst, pos + 35, 103) | wgk_sb(dst, pos + 36, 101) | wgk_sb(dst, pos + 37, 114) | wgk_sb(dst, pos + 38, 112) | wgk_sb(dst, pos + 39, 114) in
  let u5 = wgk_sb(dst, pos + 40, 105) | wgk_sb(dst, pos + 41, 110) | wgk_sb(dst, pos + 42, 116) | wgk_sb(dst, pos + 43, 34) | wgk_sb(dst, pos + 44, 58) | wgk_sb(dst, pos + 45, 34) in
  pos + 46 + ((u0 | u1 | u2 | u3 | u4 | u5) & 0)
  );

effect(mmap)
/// Appends JSON fragment for sc_app_trk_end.
fn sc_app_trk_end(dst:int, pos:int) -> int =
  (pos + 3) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 125) | wgk_sb(dst, pos + 1, 125) | wgk_sb(dst, pos + 2, 10) in
  pos + 3 + ((u0) & 0)
  );

effect(mmap)
/// Appends JSON fragment for sc_app_out_hdr.
fn sc_app_out_hdr(dst:int, pos:int) -> int =
  (pos + 19) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 123) | wgk_sb(dst, pos + 1, 34) | wgk_sb(dst, pos + 2, 103) | wgk_sb(dst, pos + 3, 101) | wgk_sb(dst, pos + 4, 110) | wgk_sb(dst, pos + 5, 101) | wgk_sb(dst, pos + 6, 114) | wgk_sb(dst, pos + 7, 97) in
  let u1 = wgk_sb(dst, pos + 8, 116) | wgk_sb(dst, pos + 9, 101) | wgk_sb(dst, pos + 10, 100) | wgk_sb(dst, pos + 11, 95) | wgk_sb(dst, pos + 12, 101) | wgk_sb(dst, pos + 13, 112) | wgk_sb(dst, pos + 14, 111) | wgk_sb(dst, pos + 15, 99) in
  let u2 = wgk_sb(dst, pos + 16, 104) | wgk_sb(dst, pos + 17, 34) | wgk_sb(dst, pos + 18, 58) in
  pos + 19 + ((u0 | u1 | u2) & 0)
  );

effect(mmap)
/// Appends JSON fragment for sc_app_out_hnz.
fn sc_app_out_hnz(dst:int, pos:int) -> int =
  (pos + 17) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 44) | wgk_sb(dst, pos + 1, 34) | wgk_sb(dst, pos + 2, 104) | wgk_sb(dst, pos + 3, 97) | wgk_sb(dst, pos + 4, 114) | wgk_sb(dst, pos + 5, 100) | wgk_sb(dst, pos + 6, 95) | wgk_sb(dst, pos + 7, 110) in
  let u1 = wgk_sb(dst, pos + 8, 111) | wgk_sb(dst, pos + 9, 110) | wgk_sb(dst, pos + 10, 122) | wgk_sb(dst, pos + 11, 101) | wgk_sb(dst, pos + 12, 114) | wgk_sb(dst, pos + 13, 111) | wgk_sb(dst, pos + 14, 34) | wgk_sb(dst, pos + 15, 58) in
  let u2 = wgk_sb(dst, pos + 16, 123) in
  pos + 17 + ((u0 | u1 | u2) & 0)
  );

effect(mmap)
/// Appends JSON fragment for sc_app_out_huk.
fn sc_app_out_huk(dst:int, pos:int) -> int =
  (pos + 18) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 125) | wgk_sb(dst, pos + 1, 44) | wgk_sb(dst, pos + 2, 34) | wgk_sb(dst, pos + 3, 104) | wgk_sb(dst, pos + 4, 97) | wgk_sb(dst, pos + 5, 114) | wgk_sb(dst, pos + 6, 100) | wgk_sb(dst, pos + 7, 95) in
  let u1 = wgk_sb(dst, pos + 8, 117) | wgk_sb(dst, pos + 9, 110) | wgk_sb(dst, pos + 10, 107) | wgk_sb(dst, pos + 11, 110) | wgk_sb(dst, pos + 12, 111) | wgk_sb(dst, pos + 13, 119) | wgk_sb(dst, pos + 14, 110) | wgk_sb(dst, pos + 15, 34) in
  let u2 = wgk_sb(dst, pos + 16, 58) | wgk_sb(dst, pos + 17, 91) in
  pos + 18 + ((u0 | u1 | u2) & 0)
  );

effect(mmap)
/// Appends JSON fragment for sc_app_out_mode.
fn sc_app_out_mode(dst:int, pos:int) -> int =
  (pos + 68) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 93) | wgk_sb(dst, pos + 1, 44) | wgk_sb(dst, pos + 2, 34) | wgk_sb(dst, pos + 3, 112) | wgk_sb(dst, pos + 4, 114) | wgk_sb(dst, pos + 5, 111) | wgk_sb(dst, pos + 6, 111) | wgk_sb(dst, pos + 7, 102) in
  let u1 = wgk_sb(dst, pos + 8, 95) | wgk_sb(dst, pos + 9, 105) | wgk_sb(dst, pos + 10, 110) | wgk_sb(dst, pos + 11, 100) | wgk_sb(dst, pos + 12, 101) | wgk_sb(dst, pos + 13, 120) | wgk_sb(dst, pos + 14, 95) | wgk_sb(dst, pos + 15, 109) in
  let u2 = wgk_sb(dst, pos + 16, 111) | wgk_sb(dst, pos + 17, 100) | wgk_sb(dst, pos + 18, 101) | wgk_sb(dst, pos + 19, 34) | wgk_sb(dst, pos + 20, 58) | wgk_sb(dst, pos + 21, 34) | wgk_sb(dst, pos + 22, 97) | wgk_sb(dst, pos + 23, 108) in
  let u3 = wgk_sb(dst, pos + 24, 108) | wgk_sb(dst, pos + 25, 111) | wgk_sb(dst, pos + 26, 119) | wgk_sb(dst, pos + 27, 95) | wgk_sb(dst, pos + 28, 122) | wgk_sb(dst, pos + 29, 101) | wgk_sb(dst, pos + 30, 114) | wgk_sb(dst, pos + 31, 111) in
  let u4 = wgk_sb(dst, pos + 32, 95) | wgk_sb(dst, pos + 33, 99) | wgk_sb(dst, pos + 34, 97) | wgk_sb(dst, pos + 35, 99) | wgk_sb(dst, pos + 36, 104) | wgk_sb(dst, pos + 37, 101) | wgk_sb(dst, pos + 38, 95) | wgk_sb(dst, pos + 39, 102) in
  let u5 = wgk_sb(dst, pos + 40, 97) | wgk_sb(dst, pos + 41, 108) | wgk_sb(dst, pos + 42, 115) | wgk_sb(dst, pos + 43, 101) | wgk_sb(dst, pos + 44, 95) | wgk_sb(dst, pos + 45, 115) | wgk_sb(dst, pos + 46, 116) | wgk_sb(dst, pos + 47, 97) in
  let u6 = wgk_sb(dst, pos + 48, 116) | wgk_sb(dst, pos + 49, 34) | wgk_sb(dst, pos + 50, 44) | wgk_sb(dst, pos + 51, 34) | wgk_sb(dst, pos + 52, 115) | wgk_sb(dst, pos + 53, 97) | wgk_sb(dst, pos + 54, 102) | wgk_sb(dst, pos + 55, 101) in
  let u7 = wgk_sb(dst, pos + 56, 95) | wgk_sb(dst, pos + 57, 99) | wgk_sb(dst, pos + 58, 111) | wgk_sb(dst, pos + 59, 110) | wgk_sb(dst, pos + 60, 118) | wgk_sb(dst, pos + 61, 101) | wgk_sb(dst, pos + 62, 114) | wgk_sb(dst, pos + 63, 103) in
  let u8 = wgk_sb(dst, pos + 64, 101) | wgk_sb(dst, pos + 65, 100) | wgk_sb(dst, pos + 66, 34) | wgk_sb(dst, pos + 67, 58) in
  pos + 68 + ((u0 | u1 | u2 | u3 | u4 | u5 | u6 | u7 | u8) & 0)
  );

effect(mmap)
/// Appends JSON fragment for sc_app_out_swp.
fn sc_app_out_swp(dst:int, pos:int) -> int =
  (pos + 30) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 44) | wgk_sb(dst, pos + 1, 34) | wgk_sb(dst, pos + 2, 115) | wgk_sb(dst, pos + 3, 99) | wgk_sb(dst, pos + 4, 104) | wgk_sb(dst, pos + 5, 101) | wgk_sb(dst, pos + 6, 109) | wgk_sb(dst, pos + 7, 97) in
  let u1 = wgk_sb(dst, pos + 8, 34) | wgk_sb(dst, pos + 9, 58) | wgk_sb(dst, pos + 10, 49) | wgk_sb(dst, pos + 11, 44) | wgk_sb(dst, pos + 12, 34) | wgk_sb(dst, pos + 13, 115) | wgk_sb(dst, pos + 14, 119) | wgk_sb(dst, pos + 15, 101) in
  let u2 = wgk_sb(dst, pos + 16, 101) | wgk_sb(dst, pos + 17, 112) | wgk_sb(dst, pos + 18, 115) | wgk_sb(dst, pos + 19, 95) | wgk_sb(dst, pos + 20, 112) | wgk_sb(dst, pos + 21, 101) | wgk_sb(dst, pos + 22, 110) | wgk_sb(dst, pos + 23, 100) in
  let u3 = wgk_sb(dst, pos + 24, 105) | wgk_sb(dst, pos + 25, 110) | wgk_sb(dst, pos + 26, 103) | wgk_sb(dst, pos + 27, 34) | wgk_sb(dst, pos + 28, 58) | wgk_sb(dst, pos + 29, 123) in
  pos + 30 + ((u0 | u1 | u2 | u3) & 0)
  );

effect(mmap)
/// Appends JSON fragment for sc_app_out_end.
fn sc_app_out_end(dst:int, pos:int) -> int =
  (pos + 3) >= 8192 ? pos : (
  let u0 = wgk_sb(dst, pos + 0, 125) | wgk_sb(dst, pos + 1, 125) | wgk_sb(dst, pos + 2, 10) in
  pos + 3 + ((u0) & 0)
  );


effect(write)
/// Emits fail-closed rc=3 error on atomic write failure.
fn sc_emit_write_fail() -> int =
  let u = sys_write(2, "STORAGE_CONVERGENCE=WRITE_FAILED\n", 33) in
  3 + (u & 0);

effect(mmap)
/// Reads a 64-bit little-endian integer from b+o.
fn sc_g64(b:int, o:int) -> int =
  (wgk_g32(b, o)) | (wgk_g32(b, o + 4) << 32);

effect(fs_rw)
/// Checks whether `<dir>/github-workspace-archive` exists and is readable as a directory (allow_zero_cache=false).
fn sc_proof_dir_ok(dir:int, dlen:int, sc:int) -> int =
  let pbuf = sc + 1024 in
  let fbuf = sc + 92672 in
  let tmp = sc + 61800 in
  let flen = sc_w_f_proof_dir(fbuf, 0) in
  let plen = sc_join_path(dir, dlen, fbuf, flen, pbuf, tmp) in
  plen <= 0 ? 0 : (
    let fd = sys_openat(0 - 100, pbuf, 589824, 0) in
    fd < 0 ? 0 : (let cl = sys_close(fd) in 1 + (cl & 0))
  );

effect(fs_rw)
/// Atomically writes data[0..dlen) to `<out_dir>/<fname>` via `.tmp.<tag>` + fchmod(0644) + fsync + rename.
fn sc_atomic_write(out_dir:int, odlen:int, fname:int, flen:int, data:int, dlen:int, tag:int, sc:int) -> int =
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
    let fd = sys_openat(0 - 100, tmp_p, 524865, 420) in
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

effect(mmap)
/// Saves sweep metadata (m, fp, streak, val) into slot buffer base so track JSON can be written atomically.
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

effect(mmap)
/// Formats exhaustive-convergence-track.json into dst (max 8192 bytes); returns length.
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
  sc_app_trk_end(dst, p15);

effect(fs_rw, time)
/// Atomically writes exhaustive-convergence-track.json and exhaustive-convergence.json to out_dir.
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
  let f4 = sc_app_out_huk(full_buf, f3) in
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
  let f10 = sc_app_out_end(full_buf, f9) in
  let fnt = sc_w_f_track(fb, 0) in
  let r1 = sc_atomic_write(out_dir, odlen, fb, fnt, trk_buf, trk_len, tag, sc) in
  let fno = sc_w_f_out(fb, 0) in
  let r2 = r1 == 0 ? sc_atomic_write(out_dir, odlen, fb, fno, full_buf, f10, tag, sc) : r1 in
  ((_gt + r2) != 0 && r2 != 0) ? 3 : 0;

effect(fs_rw)
/// Reads 9 JSON inputs + track JSON from dir (read-only) and prints compact convergence JSON to stdout.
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
  let ui = wgk_s32(st, 4, 0) | wgk_s32(st, 8, 0) | wgk_s32(st, 12, 0) |
           wgk_s32(st, 16, 1) | wgk_s32(st, 20, 1) |
           wgk_s32(st, 24, 0) | wgk_s32(st, 28, 0) | wgk_s32(st, 32, 0) in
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
  let s8 = sc_eval_sweep(buf, n8 > 0 ? n8 : 0, track, tlen_ok, nb, nn8, sc) in
  let _m8 = sc_save_sweep_meta(sc, 96800, s8) in
  let u8 = sc_record_sweep(st, swp, nb, nn8, s8) + (_m8 & 0) in
  // 9. workspace_generated
  let f9 = sc_w_f_wg(fb, 0) in
  let _p9 = sc_join_path(dir, dlen, fb, f9, path, tmp) in
  let n9 = _p9 > 0 ? sc_read_file(path, buf, 32768) : 0 in
  let nn9 = sc_w_n_wg(nb, 0) in
  let s9 = sc_eval_sweep(buf, n9 > 0 ? n9 : 0, track, tlen_ok, nb, nn9, sc) in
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

effect(write, mmap)
/// Runs 8 offline self-tests for JSON parsing, docker dict length, sweep streak machine, and strict CLI flags.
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
  let p3 = sc_eval_sweep(tb, n3, tr3, tn3, nb, nnw, sc) in
  let c3_conv = (p3 >> 1) & 1 in
  let c3_streak = (p3 >> 8) & 255 in
  // Case 4: same marker does NOT increment streak (2->2, not converged)
  let tn4 = sc_st_tr4(tr3, 0) in
  let p4 = sc_eval_sweep(tb, n3, tr3, tn4, nb, nnw, sc) in
  let c4_conv = (p4 >> 1) & 1 in
  let c4_streak = (p4 >> 8) & 255 in
  // Case 5: incomplete inventory resets streak to 0
  let n5 = sc_st_j5(tb, 0) in
  let p5 = sc_eval_sweep(tb, n5, tr3, tn3, nb, nnw, sc) in
  let c5_conv = (p5 >> 1) & 1 in
  // Case 6: targeted-or-dry-run resets streak 2->0 (then +1 for complete+zero+new_marker = 1)
  let tn6 = sc_st_tr3(tr3, 0) in
  let n6 = sc_st_j6(tb, 0) in
  let p6 = sc_eval_sweep(tb, n6, tr3, tn6, nb, nnw, sc) in
  let c6_streak = (p6 >> 8) & 255 in
  // Case 7: inventory_stat_errors > 0 resets streak 2->0 (then +1 = 1)
  let n7 = sc_st_j7(tb, 0) in
  let p7 = sc_eval_sweep(tb, n7, tr3, tn6, nb, nnw, sc) in
  let c7_streak = (p7 >> 8) & 255 in
  // Case 8: strict flag match rejects suffix
  let nbf = sc_st_badflag(kb, 0) in
  let fb = sc_is_sc_flag(kb, nbf) in
  let ok = (c1 == 7 && c1m == (0 - 1) && c2a == 0 && c2b == 2 &&
            c3_conv == 1 && c3_streak == 3 && c4_conv == 0 && c4_streak == 2 &&
            c5_conv == 0 && c6_streak == 1 && c7_streak == 1 && fb == 0) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "STORAGE_CONVERGENCE_SELFTEST=PASS cases=8/8\n", 44) in sys_exit(uw & 0)) :
            (let uw = sys_write(2, "STORAGE_CONVERGENCE_SELFTEST=FAIL\n", 34) in sys_exit(2 + (uw & 0)));

effect(fs_rw)
/// Dispatches `--storage-convergence (--dry-run | --out-dir <dir>) [--check-dir <dir>]` with fail-closed rc=64.
fn sc_cli(argc:int) -> int =
  let sc = sys_mmap_rw(131072) in
  let abuf = sc + 65536 in
  let cdir = sc + 114000 in
  let odir = sc + 115536 in
  let st = sc + 117072 in
  // st: 0=idx, 4=dry, 8=got_cdir, 12=cdir_len, 16=got_odir, 20=odir_len, 24=bad
  let _i0 = wgk_s32(st, 0, 2) | wgk_s32(st, 4, 0) | wgk_s32(st, 8, 0) | wgk_s32(st, 12, 0) in
  let _i1 = wgk_s32(st, 16, 0) | wgk_s32(st, 20, 0) | wgk_s32(st, 24, 0) in
  let _w = while (wgk_g32(st, 0) < argc && wgk_g32(st, 24) == 0) {
    let idx = wgk_g32(st, 0) in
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
    wgk_s32(st, 24, 1)
  } in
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

effect(mmap)
fn sc_match_arg1_is_selftest() -> int =
  let b = sys_mmap_rw(8192) in
  let n = sc_argv_copy(1, b) in
  sc_is_selftest_flag(b, n);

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
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 114) + wgk_sb(dst, 2, 117) + wgk_sb(dst, 3, 110) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 115) + wgk_sb(dst, 6, 101) + wgk_sb(dst, 7, 114) in
  let _2 = wgk_sb(dst, 8, 118) + wgk_sb(dst, 9, 101) + wgk_sb(dst, 10, 114) + wgk_sb(dst, 11, 45) in
  let _3 = wgk_sb(dst, 12, 115) + wgk_sb(dst, 13, 116) + wgk_sb(dst, 14, 111) + wgk_sb(dst, 15, 114) in
  let _4 = wgk_sb(dst, 16, 97) + wgk_sb(dst, 17, 103) + wgk_sb(dst, 18, 101) + wgk_sb(dst, 19, 45) in
  let _5 = wgk_sb(dst, 20, 103) + wgk_sb(dst, 21, 99) + wgk_sb(dst, 22, 47) + wgk_sb(dst, 23, 99) in
  let _6 = wgk_sb(dst, 24, 111) + wgk_sb(dst, 25, 110) + wgk_sb(dst, 26, 116) + wgk_sb(dst, 27, 114) in
  let _7 = wgk_sb(dst, 28, 111) + wgk_sb(dst, 29, 108) + wgk_sb(dst, 30, 45) + wgk_sb(dst, 31, 112) in
  let _8 = wgk_sb(dst, 32, 108) + wgk_sb(dst, 33, 97) + wgk_sb(dst, 34, 110) + wgk_sb(dst, 35, 101) in
  let _9 = wgk_sb(dst, 36, 45) + wgk_sb(dst, 37, 112) + wgk_sb(dst, 38, 97) + wgk_sb(dst, 39, 117) in
  let _a = wgk_sb(dst, 40, 115) + wgk_sb(dst, 41, 101) + wgk_sb(dst, 42, 46) + wgk_sb(dst, 43, 106) in
  let _b = wgk_sb(dst, 44, 115) + wgk_sb(dst, 45, 111) + wgk_sb(dst, 46, 110) + wgk_sb(dst, 47, 0) in
  47 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b) & 0);

/// Write default slice dir "/run/systemd/system.control/server-storage-gc.slice.d\0" (53 bytes).
effect(mmap) fn wgk_write_default_slice_dir(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 114) + wgk_sb(dst, 2, 117) + wgk_sb(dst, 3, 110) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 115) + wgk_sb(dst, 6, 121) + wgk_sb(dst, 7, 115) in
  let _2 = wgk_sb(dst, 8, 116) + wgk_sb(dst, 9, 101) + wgk_sb(dst, 10, 109) + wgk_sb(dst, 11, 100) in
  let _3 = wgk_sb(dst, 12, 47) + wgk_sb(dst, 13, 115) + wgk_sb(dst, 14, 121) + wgk_sb(dst, 15, 115) in
  let _4 = wgk_sb(dst, 16, 116) + wgk_sb(dst, 17, 101) + wgk_sb(dst, 18, 109) + wgk_sb(dst, 19, 46) in
  let _5 = wgk_sb(dst, 20, 99) + wgk_sb(dst, 21, 111) + wgk_sb(dst, 22, 110) + wgk_sb(dst, 23, 116) in
  let _6 = wgk_sb(dst, 24, 114) + wgk_sb(dst, 25, 111) + wgk_sb(dst, 26, 108) + wgk_sb(dst, 27, 47) in
  let _7 = wgk_sb(dst, 28, 115) + wgk_sb(dst, 29, 101) + wgk_sb(dst, 30, 114) + wgk_sb(dst, 31, 118) in
  let _8 = wgk_sb(dst, 32, 101) + wgk_sb(dst, 33, 114) + wgk_sb(dst, 34, 45) + wgk_sb(dst, 35, 115) in
  let _9 = wgk_sb(dst, 36, 116) + wgk_sb(dst, 37, 111) + wgk_sb(dst, 38, 114) + wgk_sb(dst, 39, 97) in
  let _a = wgk_sb(dst, 40, 103) + wgk_sb(dst, 41, 101) + wgk_sb(dst, 42, 45) + wgk_sb(dst, 43, 103) in
  let _b = wgk_sb(dst, 44, 99) + wgk_sb(dst, 45, 46) + wgk_sb(dst, 46, 115) + wgk_sb(dst, 47, 108) in
  let _c = wgk_sb(dst, 48, 105) + wgk_sb(dst, 49, 99) + wgk_sb(dst, 50, 101) + wgk_sb(dst, 51, 46) in
  let _d = wgk_sb(dst, 52, 100) + wgk_sb(dst, 53, 0) in
  53 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d) & 0);

/// Pure classifier for control-plane lease openat rc.
fn wgk_cp_classify_lease_fd(fd: int) -> int =
  (fd >= 0) ? 75 : ((fd == (0 - 2)) ? 0 : 2);

/// Pure classifier for control-plane slice dir openat rc.
fn wgk_cp_classify_slice_fd(fd: int) -> int =
  (fd >= 0) ? 1 : ((fd == (0 - 2)) ? 0 : 2);

/// Run 6 deterministic self-tests for --control-plane-gate.
effect(fs_rw) fn wgk_run_cp_selftest() -> int =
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

/// Check runtime slice override dir after lease check passed.
effect(fs_rw) fn wgk_cp_check_slice_dir(slicep: int, dents: int, st: int, dry: int) -> int =
  // O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC = 720896
  let fd = sys_openat(0 - 100, slicep, 720896, 0) in
  let cls = wgk_cp_classify_slice_fd(fd) in
  (cls == 0) ? (
    let o = sys_write(1, "status=ok executed=false reason=clean_no_lease_no_overrides\n", 60) in
    sys_exit(0 + (o & 0))
  ) : (
    (cls == 2) ? (
      let o = sys_write(2, "status=error reason=slice_open_failed\n", 38) in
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
        let o = sys_write(2, "status=error reason=slice_scan_failed\n", 38) in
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
effect(fs_rw) fn wgk_cp_exec(leasep: int, slicep: int, dents: int, st: int, dry: int) -> int =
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
      let o = sys_write(2, "status=error reason=lease_open_failed\n", 38) in
      sys_exit(2 + (o & 0))
    ) : wgk_cp_check_slice_dir(slicep, dents, st, dry)
  );

/// Parse strict CLI flags for --control-plane-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_cp_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let leasep = b in
  let slicep = b + 512 in
  let dents = b + 1024 in
  let st = b + 6144 in
  let _d0 = wgk_write_default_lease(leasep) in
  let _d1 = wgk_write_default_slice_dir(slicep) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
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
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 101) + wgk_sb(dst, 2, 116) + wgk_sb(dst, 3, 99) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 115) + wgk_sb(dst, 6, 101) + wgk_sb(dst, 7, 114) in
  let _2 = wgk_sb(dst, 8, 118) + wgk_sb(dst, 9, 101) + wgk_sb(dst, 10, 114) + wgk_sb(dst, 11, 45) in
  let _3 = wgk_sb(dst, 12, 103) + wgk_sb(dst, 13, 117) + wgk_sb(dst, 14, 97) + wgk_sb(dst, 15, 114) in
  let _4 = wgk_sb(dst, 16, 100) + wgk_sb(dst, 17, 47) + wgk_sb(dst, 18, 99) + wgk_sb(dst, 19, 114) in
  let _5 = wgk_sb(dst, 20, 105) + wgk_sb(dst, 21, 116) + wgk_sb(dst, 22, 105) + wgk_sb(dst, 23, 99) in
  let _6 = wgk_sb(dst, 24, 97) + wgk_sb(dst, 25, 108) + wgk_sb(dst, 26, 45) + wgk_sb(dst, 27, 115) in
  let _7 = wgk_sb(dst, 28, 101) + wgk_sb(dst, 29, 114) + wgk_sb(dst, 30, 118) + wgk_sb(dst, 31, 105) in
  let _8 = wgk_sb(dst, 32, 99) + wgk_sb(dst, 33, 101) + wgk_sb(dst, 34, 115) + wgk_sb(dst, 35, 46) in
  let _9 = wgk_sb(dst, 36, 106) + wgk_sb(dst, 37, 115) + wgk_sb(dst, 38, 111) + wgk_sb(dst, 39, 110) in
  let _a = wgk_sb(dst, 40, 0) in
  40 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a) & 0);

/// Write default runtime dir "/run/server-guard\0" (17 bytes).
effect(mmap) fn wgk_write_default_cw_runtime_dir(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 114) + wgk_sb(dst, 2, 117) + wgk_sb(dst, 3, 110) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 115) + wgk_sb(dst, 6, 101) + wgk_sb(dst, 7, 114) in
  let _2 = wgk_sb(dst, 8, 118) + wgk_sb(dst, 9, 101) + wgk_sb(dst, 10, 114) + wgk_sb(dst, 11, 45) in
  let _3 = wgk_sb(dst, 12, 103) + wgk_sb(dst, 13, 117) + wgk_sb(dst, 14, 97) + wgk_sb(dst, 15, 114) in
  let _4 = wgk_sb(dst, 16, 100) + wgk_sb(dst, 17, 0) in
  17 + ((_0 + _1 + _2 + _3 + _4) & 0);

/// Return 1 if buf[0..n) starts with a JSON object ('{' after optional ASCII whitespace) and n > 2.
effect(mmap) fn wgk_cw_is_json_obj(buf: int, st: int, n: int) -> int =
  (n <= 2) ? 0 : (
    let _0 = wgk_s32(st, 0, 0) in
    let _w = while (wgk_g32(st, 0) < n &&
                    (wgk_ub(buf, wgk_g32(st, 0)) == 32 ||
                     wgk_ub(buf, wgk_g32(st, 0)) == 9 ||
                     wgk_ub(buf, wgk_g32(st, 0)) == 10 ||
                     wgk_ub(buf, wgk_g32(st, 0)) == 13)) {
      wgk_s32(st, 0, wgk_g32(st, 0) + 1)
    } in
    let _dep = (_0 + _w) & 0 in
    let i = wgk_g32(st, 0) in
    (i < n && wgk_ub(buf, i) == 123) ? (1 + _dep) : (0 + _dep)
  );

/// Run 6 deterministic self-tests for --critical-watchdog-gate.
effect(fs_rw) fn wgk_run_cw_selftest() -> int =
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
effect(fs_rw) fn wgk_cw_exec(cfgp: int, rdirp: int, rbuf: int, st: int, dry: int) -> int =
  // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 655360
  let cfd = sys_openat(0 - 100, cfgp, 655360, 0) in
  (cfd < 0) ? (
    let o = sys_write(2, "status=error reason=config_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let nr = sys_read(cfd, rbuf, 4096) in
    let _cl = sys_close(cfd + (nr & 0)) in
    let okj = (nr > 0) ? wgk_cw_is_json_obj(rbuf, st, nr) : 0 in
    (okj == 0) ? (
      let o = sys_write(2, "status=error reason=config_invalid\n", 35) in
      sys_exit(3 + ((o + _cl) & 0))
    ) : (
      // O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC = 720896
      let rfd = sys_openat(0 - 100, rdirp, 720896, 0) in
      (rfd < 0) ? (
        let o = sys_write(2, "status=error reason=runtime_dir_open_failed\n", 44) in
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

/// Parse strict CLI flags for --critical-watchdog-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_cw_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let cfgp = b in
  let rdirp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 6144 in
  let _d0 = wgk_write_default_cw_config(cfgp) in
  let _d1 = wgk_write_default_cw_runtime_dir(rdirp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 144) in
  let dry = wgk_g32(st, 132) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_cw_exec(cfgp, rdirp, rbuf, st, dry + _dep);

// =========================================================================
// Pure-GS zero-libc --peer-guard-gate (server-peer-guard.timer preflight,
// 2880x/day). Read-only fail-closed checks:
//   1. Inventory (/opt/server-guard/inventory.json) via
//      openat(AT_FDCWD, inv, O_RDONLY|O_NOFOLLOW|O_CLOEXEC, 0) + read(4096)
//      + JSON object lead-byte sanity (reuses wgk_cw_is_json_obj).
//   2. State (/var/lib/server-guard/state.json) via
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

/// Write default inventory "/opt/server-guard/inventory.json\0" (32 bytes).
effect(mmap) fn wgk_write_default_pg_inv(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 111) + wgk_sb(dst, 2, 112) + wgk_sb(dst, 3, 116) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 115) + wgk_sb(dst, 6, 101) + wgk_sb(dst, 7, 114) in
  let _2 = wgk_sb(dst, 8, 118) + wgk_sb(dst, 9, 101) + wgk_sb(dst, 10, 114) + wgk_sb(dst, 11, 45) in
  let _3 = wgk_sb(dst, 12, 103) + wgk_sb(dst, 13, 117) + wgk_sb(dst, 14, 97) + wgk_sb(dst, 15, 114) in
  let _4 = wgk_sb(dst, 16, 100) + wgk_sb(dst, 17, 47) + wgk_sb(dst, 18, 105) + wgk_sb(dst, 19, 110) in
  let _5 = wgk_sb(dst, 20, 118) + wgk_sb(dst, 21, 101) + wgk_sb(dst, 22, 110) + wgk_sb(dst, 23, 116) in
  let _6 = wgk_sb(dst, 24, 111) + wgk_sb(dst, 25, 114) + wgk_sb(dst, 26, 121) + wgk_sb(dst, 27, 46) in
  let _7 = wgk_sb(dst, 28, 106) + wgk_sb(dst, 29, 115) + wgk_sb(dst, 30, 111) + wgk_sb(dst, 31, 110) in
  let _8 = wgk_sb(dst, 32, 0) in
  32 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

/// Write default state "/var/lib/server-guard/state.json\0" (32 bytes).
effect(mmap) fn wgk_write_default_pg_state(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 118) + wgk_sb(dst, 2, 97) + wgk_sb(dst, 3, 114) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 108) + wgk_sb(dst, 6, 105) + wgk_sb(dst, 7, 98) in
  let _2 = wgk_sb(dst, 8, 47) + wgk_sb(dst, 9, 115) + wgk_sb(dst, 10, 101) + wgk_sb(dst, 11, 114) in
  let _3 = wgk_sb(dst, 12, 118) + wgk_sb(dst, 13, 101) + wgk_sb(dst, 14, 114) + wgk_sb(dst, 15, 45) in
  let _4 = wgk_sb(dst, 16, 103) + wgk_sb(dst, 17, 117) + wgk_sb(dst, 18, 97) + wgk_sb(dst, 19, 114) in
  let _5 = wgk_sb(dst, 20, 100) + wgk_sb(dst, 21, 47) + wgk_sb(dst, 22, 115) + wgk_sb(dst, 23, 116) in
  let _6 = wgk_sb(dst, 24, 97) + wgk_sb(dst, 25, 116) + wgk_sb(dst, 26, 101) + wgk_sb(dst, 27, 46) in
  let _7 = wgk_sb(dst, 28, 106) + wgk_sb(dst, 29, 115) + wgk_sb(dst, 30, 111) + wgk_sb(dst, 31, 110) in
  let _8 = wgk_sb(dst, 32, 0) in
  32 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

/// Pure classifier for peer-guard state.json openat rc.
fn wgk_pg_classify_state_fd(fd: int) -> int =
  (fd >= 0) ? 1 : ((fd == (0 - 2)) ? 0 : 2);

/// Run 6 deterministic self-tests for --peer-guard-gate.
effect(fs_rw) fn wgk_run_pg_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let st = b + 2048 in
  let ilen = wgk_write_default_pg_inv(b) in
  let slen = wgk_write_default_pg_state(b + 512) in
  let t1 = (ilen == 32 && wgk_ub(b, 0) == 47 && wgk_ub(b, 31) == 110 && wgk_ub(b, 32) == 0) ? 1 : 0 in
  let t2 = (slen == 32 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 31) == 110 && wgk_ub(b + 512, 32) == 0) ? 1 : 0 in
  let t3 = (wgk_pg_classify_state_fd(3) == 1 && wgk_pg_classify_state_fd(0 - 2) == 0) ? 1 : 0 in
  let t4 = (wgk_pg_classify_state_fd(0 - 40) == 2 && wgk_pg_classify_state_fd(0 - 13) == 2) ? 1 : 0 in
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
effect(fs_rw) fn wgk_pg_exec(invp: int, stp: int, rbuf: int, st: int, dry: int) -> int =
  // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 655360
  let ifd = sys_openat(0 - 100, invp, 655360, 0) in
  (ifd < 0) ? (
    let o = sys_write(2, "status=error reason=inventory_open_failed\n", 42) in
    sys_exit(2 + (o & 0))
  ) : (
    let ni = sys_read(ifd, rbuf, 4096) in
    let _ci = sys_close(ifd + (ni & 0)) in
    let oki = (ni > 0) ? wgk_cw_is_json_obj(rbuf, st, ni) : 0 in
    (oki == 0) ? (
      let o = sys_write(2, "status=error reason=inventory_invalid\n", 38) in
      sys_exit(3 + ((o + _ci) & 0))
    ) : (
      let sfd = sys_openat(0 - 100, stp, 655360, 0) in
      let scls = wgk_pg_classify_state_fd(sfd) in
      (scls == 2) ? (
        let o = sys_write(2, "status=error reason=state_open_failed\n", 38) in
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
            let o = sys_write(2, "status=error reason=state_invalid\n", 34) in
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

/// Parse strict CLI flags for --peer-guard-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_pg_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let invp = b in
  let stp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 6144 in
  let _d0 = wgk_write_default_pg_inv(invp) in
  let _d1 = wgk_write_default_pg_state(stp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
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

/// Write default topology "/etc/myvpn/topology.json " (24 bytes).
effect(mmap) fn wgk_write_default_fa_topo(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 101) + wgk_sb(dst, 2, 116) + wgk_sb(dst, 3, 99) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 109) + wgk_sb(dst, 6, 121) + wgk_sb(dst, 7, 118) in
  let _2 = wgk_sb(dst, 8, 112) + wgk_sb(dst, 9, 110) + wgk_sb(dst, 10, 47) + wgk_sb(dst, 11, 116) in
  let _3 = wgk_sb(dst, 12, 111) + wgk_sb(dst, 13, 112) + wgk_sb(dst, 14, 111) + wgk_sb(dst, 15, 108) in
  let _4 = wgk_sb(dst, 16, 111) + wgk_sb(dst, 17, 103) + wgk_sb(dst, 18, 121) + wgk_sb(dst, 19, 46) in
  let _5 = wgk_sb(dst, 20, 106) + wgk_sb(dst, 21, 115) + wgk_sb(dst, 22, 111) + wgk_sb(dst, 23, 110) in
  let _6 = wgk_sb(dst, 24, 0) in
  24 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);

/// Write default catalog "/etc/myvpn/egress/catalog-v2.json " (33 bytes).
effect(mmap) fn wgk_write_default_fa_cat(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 101) + wgk_sb(dst, 2, 116) + wgk_sb(dst, 3, 99) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 109) + wgk_sb(dst, 6, 121) + wgk_sb(dst, 7, 118) in
  let _2 = wgk_sb(dst, 8, 112) + wgk_sb(dst, 9, 110) + wgk_sb(dst, 10, 47) + wgk_sb(dst, 11, 101) in
  let _3 = wgk_sb(dst, 12, 103) + wgk_sb(dst, 13, 114) + wgk_sb(dst, 14, 101) + wgk_sb(dst, 15, 115) in
  let _4 = wgk_sb(dst, 16, 115) + wgk_sb(dst, 17, 47) + wgk_sb(dst, 18, 99) + wgk_sb(dst, 19, 97) in
  let _5 = wgk_sb(dst, 20, 116) + wgk_sb(dst, 21, 97) + wgk_sb(dst, 22, 108) + wgk_sb(dst, 23, 111) in
  let _6 = wgk_sb(dst, 24, 103) + wgk_sb(dst, 25, 45) + wgk_sb(dst, 26, 118) + wgk_sb(dst, 27, 50) in
  let _7 = wgk_sb(dst, 28, 46) + wgk_sb(dst, 29, 106) + wgk_sb(dst, 30, 115) + wgk_sb(dst, 31, 111) in
  let _8 = wgk_sb(dst, 32, 110) + wgk_sb(dst, 33, 0) in
  33 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

/// Write default output "/run/myvpn/ecosystem-status.json " (32 bytes).
effect(mmap) fn wgk_write_default_fa_out(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 114) + wgk_sb(dst, 2, 117) + wgk_sb(dst, 3, 110) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 109) + wgk_sb(dst, 6, 121) + wgk_sb(dst, 7, 118) in
  let _2 = wgk_sb(dst, 8, 112) + wgk_sb(dst, 9, 110) + wgk_sb(dst, 10, 47) + wgk_sb(dst, 11, 101) in
  let _3 = wgk_sb(dst, 12, 99) + wgk_sb(dst, 13, 111) + wgk_sb(dst, 14, 115) + wgk_sb(dst, 15, 121) in
  let _4 = wgk_sb(dst, 16, 115) + wgk_sb(dst, 17, 116) + wgk_sb(dst, 18, 101) + wgk_sb(dst, 19, 109) in
  let _5 = wgk_sb(dst, 20, 45) + wgk_sb(dst, 21, 115) + wgk_sb(dst, 22, 116) + wgk_sb(dst, 23, 97) in
  let _6 = wgk_sb(dst, 24, 116) + wgk_sb(dst, 25, 117) + wgk_sb(dst, 26, 115) + wgk_sb(dst, 27, 46) in
  let _7 = wgk_sb(dst, 28, 106) + wgk_sb(dst, 29, 115) + wgk_sb(dst, 30, 111) + wgk_sb(dst, 31, 110) in
  let _8 = wgk_sb(dst, 32, 0) in
  32 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

/// Run 6 deterministic self-tests for --fabric-audit-gate.
effect(fs_rw) fn wgk_run_fa_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let st = b + 2560 in
  let tlen = wgk_write_default_fa_topo(b) in
  let clen = wgk_write_default_fa_cat(b + 512) in
  let olen = wgk_write_default_fa_out(b + 1024) in
  let t1 = (tlen == 24 && wgk_ub(b, 0) == 47 && wgk_ub(b, 23) == 110 && wgk_ub(b, 24) == 0) ? 1 : 0 in
  let t2 = (clen == 33 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 32) == 110 && wgk_ub(b + 512, 33) == 0) ? 1 : 0 in
  let t3 = (olen == 32 && wgk_ub(b + 1024, 0) == 47 && wgk_ub(b + 1024, 31) == 110 && wgk_ub(b + 1024, 32) == 0) ? 1 : 0 in
  let t4 = (wgk_pg_classify_state_fd(3) == 1 && wgk_pg_classify_state_fd(0 - 2) == 0 && wgk_pg_classify_state_fd(0 - 40) == 2) ? 1 : 0 in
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
effect(fs_rw) fn wgk_fa_exec(topop: int, catp: int, outp: int, rbuf: int, st: int, dry: int) -> int =
  // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 655360
  let tfd = sys_openat(0 - 100, topop, 655360, 0) in
  (tfd < 0) ? (
    let o = sys_write(2, "status=error reason=topology_open_failed\n", 41) in
    sys_exit(2 + (o & 0))
  ) : (
    let nt = sys_read(tfd, rbuf, 4096) in
    let _ct = sys_close(tfd + (nt & 0)) in
    let okt = (nt > 0) ? wgk_cw_is_json_obj(rbuf, st, nt) : 0 in
    (okt == 0) ? (
      let o = sys_write(2, "status=error reason=topology_invalid\n", 37) in
      sys_exit(3 + ((o + _ct) & 0))
    ) : (
      let cfd = sys_openat(0 - 100, catp, 655360, 0) in
      (cfd < 0) ? (
        let o = sys_write(2, "status=error reason=catalog_open_failed\n", 40) in
        sys_exit(2 + ((o + _ct) & 0))
      ) : (
        let nc = sys_read(cfd, rbuf, 4096) in
        let _cc = sys_close(cfd + (nc & 0)) in
        let okc = (nc > 0) ? wgk_cw_is_json_obj(rbuf, st, nc) : 0 in
        (okc == 0) ? (
          let o = sys_write(2, "status=error reason=catalog_invalid\n", 36) in
          sys_exit(3 + ((o + _ct + _cc) & 0))
        ) : (
          let ofd = sys_openat(0 - 100, outp, 655360, 0) in
          let ocls = wgk_pg_classify_state_fd(ofd) in
          (ocls == 2) ? (
            let o = sys_write(2, "status=error reason=output_open_failed\n", 39) in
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
                let o = sys_write(2, "status=error reason=output_invalid\n", 35) in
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

/// Parse strict CLI flags for --fabric-audit-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_fa_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let topop = b in
  let catp = b + 512 in
  let outp = b + 1024 in
  let rbuf = b + 1536 in
  let st = b + 6144 in
  let _d0 = wgk_write_default_fa_topo(topop) in
  let _d1 = wgk_write_default_fa_cat(catp) in
  let _d2 = wgk_write_default_fa_out(outp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) + wgk_s32(st, 148, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
  let _dep = (_d0 + _d1 + _d2 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 148) in
  let dry = wgk_g32(st, 132) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_fa_exec(topop, catp, outp, rbuf, st, dry + _dep);

// =========================================================================
// Mode: --cfvpn-publish-gate [--dry-run] [--host-file <abs>] [--endpoint <abs>]
// Read-only zero-libc preflight for cfvpn-publish.timer (1,440x/day):
//   1. Opens host-file (default /opt/cfvpn/client-host.txt) with O_NOFOLLOW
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

/// Write default host-file "/opt/cfvpn/client-host.txt " (26 bytes).
effect(mmap) fn wgk_write_default_cf_host(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 111) + wgk_sb(dst, 2, 112) + wgk_sb(dst, 3, 116) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 99) + wgk_sb(dst, 6, 102) + wgk_sb(dst, 7, 118) in
  let _2 = wgk_sb(dst, 8, 112) + wgk_sb(dst, 9, 110) + wgk_sb(dst, 10, 47) + wgk_sb(dst, 11, 99) in
  let _3 = wgk_sb(dst, 12, 108) + wgk_sb(dst, 13, 105) + wgk_sb(dst, 14, 101) + wgk_sb(dst, 15, 110) in
  let _4 = wgk_sb(dst, 16, 116) + wgk_sb(dst, 17, 45) + wgk_sb(dst, 18, 104) + wgk_sb(dst, 19, 111) in
  let _5 = wgk_sb(dst, 20, 115) + wgk_sb(dst, 21, 116) + wgk_sb(dst, 22, 46) + wgk_sb(dst, 23, 116) in
  let _6 = wgk_sb(dst, 24, 120) + wgk_sb(dst, 25, 116) + wgk_sb(dst, 26, 0) in
  26 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);

/// Write default endpoint "/var/www/html/vpn/cf_endpoint.json " (34 bytes).
effect(mmap) fn wgk_write_default_cf_ep(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 118) + wgk_sb(dst, 2, 97) + wgk_sb(dst, 3, 114) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 119) + wgk_sb(dst, 6, 119) + wgk_sb(dst, 7, 119) in
  let _2 = wgk_sb(dst, 8, 47) + wgk_sb(dst, 9, 104) + wgk_sb(dst, 10, 116) + wgk_sb(dst, 11, 109) in
  let _3 = wgk_sb(dst, 12, 108) + wgk_sb(dst, 13, 47) + wgk_sb(dst, 14, 118) + wgk_sb(dst, 15, 112) in
  let _4 = wgk_sb(dst, 16, 110) + wgk_sb(dst, 17, 47) + wgk_sb(dst, 18, 99) + wgk_sb(dst, 19, 102) in
  let _5 = wgk_sb(dst, 20, 95) + wgk_sb(dst, 21, 101) + wgk_sb(dst, 22, 110) + wgk_sb(dst, 23, 100) in
  let _6 = wgk_sb(dst, 24, 112) + wgk_sb(dst, 25, 111) + wgk_sb(dst, 26, 105) + wgk_sb(dst, 27, 110) in
  let _7 = wgk_sb(dst, 28, 116) + wgk_sb(dst, 29, 46) + wgk_sb(dst, 30, 106) + wgk_sb(dst, 31, 115) in
  let _8 = wgk_sb(dst, 32, 111) + wgk_sb(dst, 33, 110) + wgk_sb(dst, 34, 0) in
  34 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

/// Pure check: buffer holds a non-empty ASCII hostname containing at least one dot.
effect(mmap) fn wgk_cf_is_valid_host(buf: int, st: int, n: int) -> int =
  let _i = wgk_s32(st, 64, 0) + wgk_s32(st, 68, 0) + wgk_s32(st, 72, 0) in
  let _w = while (wgk_g32(st, 64) < n) {
    let i = wgk_g32(st, 64) in
    let ch = wgk_ub(buf, i) in
    let is_alnum = ((ch >= 97 && ch <= 122) || (ch >= 65 && ch <= 90) || (ch >= 48 && ch <= 57) || ch == 45) ? 1 : 0 in
    let _u = (ch == 46) ? (wgk_s32(st, 68, 1) + wgk_s32(st, 72, wgk_g32(st, 72) + 1)) :
             (is_alnum == 1 ? wgk_s32(st, 72, wgk_g32(st, 72) + 1) : 0) in
    wgk_s32(st, 64, i + 1) + (_u & 0)
  } in
  let _dep = (_i + _w) & 0 in
  (wgk_g32(st, 68) == 1 && wgk_g32(st, 72) >= 3) ? (1 + _dep) : (0 + _dep);

/// Run 6 deterministic self-tests for --cfvpn-publish-gate.
effect(fs_rw) fn wgk_run_cf_selftest() -> int =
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
  let t6 = (wgk_pg_classify_state_fd(3) == 1 && wgk_pg_classify_state_fd(0 - 2) == 0 && wgk_pg_classify_state_fd(0 - 40) == 2) ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + ((_h0 + _h1 + _j0) & 0) in
  (ok == 6) ? (
    let o = sys_write(1, "GS_CFVPN_PUBLISH_GATE_SELFTEST=PASS 6/6\n", 40) in
    sys_exit(0 + (o & 0))
  ) : (
    let o = sys_write(2, "GS_CFVPN_PUBLISH_GATE_SELFTEST=FAIL\n", 36) in
    sys_exit(1 + (o & 0))
  );

/// Execute --cfvpn-publish-gate check on NUL-terminated hostp and epp.
effect(fs_rw) fn wgk_cf_exec(hostp: int, epp: int, rbuf: int, st: int, dry: int) -> int =
  // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 655360
  let hfd = sys_openat(0 - 100, hostp, 655360, 0) in
  (hfd < 0) ? (
    let o = sys_write(2, "status=error reason=host_file_open_failed\n", 42) in
    sys_exit(2 + (o & 0))
  ) : (
    let nh = sys_read(hfd, rbuf, 256) in
    let _ch = sys_close(hfd + (nh & 0)) in
    let okh = (nh > 0) ? wgk_cf_is_valid_host(rbuf, st, nh) : 0 in
    (okh == 0) ? (
      let o = sys_write(2, "status=error reason=host_file_invalid\n", 38) in
      sys_exit(3 + ((o + _ch) & 0))
    ) : (
      let efd = sys_openat(0 - 100, epp, 655360, 0) in
      let ecls = wgk_pg_classify_state_fd(efd) in
      (ecls == 2) ? (
        let o = sys_write(2, "status=error reason=endpoint_open_failed\n", 41) in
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
            let o = sys_write(2, "status=error reason=endpoint_invalid\n", 37) in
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

/// Parse strict CLI flags for --cfvpn-publish-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_cf_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let hostp = b in
  let epp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 6144 in
  let _d0 = wgk_write_default_cf_host(hostp) in
  let _d1 = wgk_write_default_cf_ep(epp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
  let _dep = (_d0 + _d1 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 144) in
  let dry = wgk_g32(st, 132) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_cf_exec(hostp, epp, rbuf, st, dry + _dep);

// =========================================================================
// Mode: --mail-standby-gate [--dry-run] [--state-dir <abs>] [--status <abs>]
// Read-only zero-libc preflight for slteshka-mail-gateway-standby.timer (2,880x/day):
//   1. Opens state-dir (default /var/lib/slteshka-mail-availability) with
//      O_RDONLY|O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC (720896).
//   2. Optionally opens status (default /var/lib/slteshka-mail-availability/status.json)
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

/// Write default state-dir "/var/lib/slteshka-mail-availability " (35 bytes).
effect(mmap) fn wgk_write_default_ms_dir(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 118) + wgk_sb(dst, 2, 97) + wgk_sb(dst, 3, 114) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 108) + wgk_sb(dst, 6, 105) + wgk_sb(dst, 7, 98) in
  let _2 = wgk_sb(dst, 8, 47) + wgk_sb(dst, 9, 115) + wgk_sb(dst, 10, 108) + wgk_sb(dst, 11, 116) in
  let _3 = wgk_sb(dst, 12, 101) + wgk_sb(dst, 13, 115) + wgk_sb(dst, 14, 104) + wgk_sb(dst, 15, 107) in
  let _4 = wgk_sb(dst, 16, 97) + wgk_sb(dst, 17, 45) + wgk_sb(dst, 18, 109) + wgk_sb(dst, 19, 97) in
  let _5 = wgk_sb(dst, 20, 105) + wgk_sb(dst, 21, 108) + wgk_sb(dst, 22, 45) + wgk_sb(dst, 23, 97) in
  let _6 = wgk_sb(dst, 24, 118) + wgk_sb(dst, 25, 97) + wgk_sb(dst, 26, 105) + wgk_sb(dst, 27, 108) in
  let _7 = wgk_sb(dst, 28, 97) + wgk_sb(dst, 29, 98) + wgk_sb(dst, 30, 105) + wgk_sb(dst, 31, 108) in
  let _8 = wgk_sb(dst, 32, 105) + wgk_sb(dst, 33, 116) + wgk_sb(dst, 34, 121) + wgk_sb(dst, 35, 0) in
  35 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

/// Write default status "/var/lib/slteshka-mail-availability/status.json " (47 bytes).
effect(mmap) fn wgk_write_default_ms_status(dst: int) -> int =
  let _0 = wgk_write_default_ms_dir(dst) in
  let _1 = wgk_sb(dst, 35, 47) + wgk_sb(dst, 36, 115) + wgk_sb(dst, 37, 116) + wgk_sb(dst, 38, 97) in
  let _2 = wgk_sb(dst, 39, 116) + wgk_sb(dst, 40, 117) + wgk_sb(dst, 41, 115) + wgk_sb(dst, 42, 46) in
  let _3 = wgk_sb(dst, 43, 106) + wgk_sb(dst, 44, 115) + wgk_sb(dst, 45, 111) + wgk_sb(dst, 46, 110) in
  let _4 = wgk_sb(dst, 47, 0) in
  47 + ((_0 + _1 + _2 + _3 + _4) & 0);

/// Run 6 deterministic self-tests for --mail-standby-gate.
effect(fs_rw) fn wgk_run_ms_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let st = b + 2048 in
  let dlen = wgk_write_default_ms_dir(b) in
  let slen = wgk_write_default_ms_status(b + 512) in
  let t1 = (dlen == 35 && wgk_ub(b, 0) == 47 && wgk_ub(b, 34) == 121 && wgk_ub(b, 35) == 0) ? 1 : 0 in
  let t2 = (slen == 47 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 46) == 110 && wgk_ub(b + 512, 47) == 0) ? 1 : 0 in
  let t3 = (wgk_pg_classify_state_fd(3) == 1 && wgk_pg_classify_state_fd(0 - 2) == 0) ? 1 : 0 in
  let t4 = (wgk_pg_classify_state_fd(0 - 40) == 2 && wgk_pg_classify_state_fd(0 - 13) == 2) ? 1 : 0 in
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
effect(fs_rw) fn wgk_ms_exec(dirp: int, statp: int, rbuf: int, st: int, dry: int) -> int =
  // O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC = 720896
  let dfd = sys_openat(0 - 100, dirp, 720896, 0) in
  (dfd < 0) ? (
    let o = sys_write(2, "status=error reason=state_dir_open_failed\n", 42) in
    sys_exit(2 + (o & 0))
  ) : (
    let _cd = sys_close(dfd) in
    // O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 655360
    let sfd = sys_openat(0 - 100, statp, 655360, 0) in
    let scls = wgk_pg_classify_state_fd(sfd) in
    (scls == 2) ? (
      let o = sys_write(2, "status=error reason=status_open_failed\n", 39) in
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
          let o = sys_write(2, "status=error reason=status_invalid\n", 35) in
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

/// Parse strict CLI flags for --mail-standby-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_ms_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let dirp = b in
  let statp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 6144 in
  let _d0 = wgk_write_default_ms_dir(dirp) in
  let _d1 = wgk_write_default_ms_status(statp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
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

/// Write default /opt/server-guard/inventory.json (32 bytes).
effect(mmap) fn wgk_write_default_pa_inv(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 111) + wgk_sb(dst, 2, 112) + wgk_sb(dst, 3, 116) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 115) + wgk_sb(dst, 6, 101) + wgk_sb(dst, 7, 114) in
  let _2 = wgk_sb(dst, 8, 118) + wgk_sb(dst, 9, 101) + wgk_sb(dst, 10, 114) + wgk_sb(dst, 11, 45) in
  let _3 = wgk_sb(dst, 12, 103) + wgk_sb(dst, 13, 117) + wgk_sb(dst, 14, 97) + wgk_sb(dst, 15, 114) in
  let _4 = wgk_sb(dst, 16, 100) + wgk_sb(dst, 17, 47) + wgk_sb(dst, 18, 105) + wgk_sb(dst, 19, 110) in
  let _5 = wgk_sb(dst, 20, 118) + wgk_sb(dst, 21, 101) + wgk_sb(dst, 22, 110) + wgk_sb(dst, 23, 116) in
  let _6 = wgk_sb(dst, 24, 111) + wgk_sb(dst, 25, 114) + wgk_sb(dst, 26, 121) + wgk_sb(dst, 27, 46) in
  let _7 = wgk_sb(dst, 28, 106) + wgk_sb(dst, 29, 115) + wgk_sb(dst, 30, 111) + wgk_sb(dst, 31, 110) in
  let _8 = wgk_sb(dst, 32, 0) in
  32 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

/// Write default /var/lib/server-guard/state.json (32 bytes).
effect(mmap) fn wgk_write_default_pa_state(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 118) + wgk_sb(dst, 2, 97) + wgk_sb(dst, 3, 114) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 108) + wgk_sb(dst, 6, 105) + wgk_sb(dst, 7, 98) in
  let _2 = wgk_sb(dst, 8, 47) + wgk_sb(dst, 9, 115) + wgk_sb(dst, 10, 101) + wgk_sb(dst, 11, 114) in
  let _3 = wgk_sb(dst, 12, 118) + wgk_sb(dst, 13, 101) + wgk_sb(dst, 14, 114) + wgk_sb(dst, 15, 45) in
  let _4 = wgk_sb(dst, 16, 103) + wgk_sb(dst, 17, 117) + wgk_sb(dst, 18, 97) + wgk_sb(dst, 19, 114) in
  let _5 = wgk_sb(dst, 20, 100) + wgk_sb(dst, 21, 47) + wgk_sb(dst, 22, 115) + wgk_sb(dst, 23, 116) in
  let _6 = wgk_sb(dst, 24, 97) + wgk_sb(dst, 25, 116) + wgk_sb(dst, 26, 101) + wgk_sb(dst, 27, 46) in
  let _7 = wgk_sb(dst, 28, 106) + wgk_sb(dst, 29, 115) + wgk_sb(dst, 30, 111) + wgk_sb(dst, 31, 110) in
  let _8 = wgk_sb(dst, 32, 0) in
  32 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

/// Write default /var/lib/server-guard/access-grants.json (40 bytes).
effect(mmap) fn wgk_write_default_pa_access(dst: int) -> int =
  let _0 = wgk_sb(dst, 0, 47) + wgk_sb(dst, 1, 118) + wgk_sb(dst, 2, 97) + wgk_sb(dst, 3, 114) in
  let _1 = wgk_sb(dst, 4, 47) + wgk_sb(dst, 5, 108) + wgk_sb(dst, 6, 105) + wgk_sb(dst, 7, 98) in
  let _2 = wgk_sb(dst, 8, 47) + wgk_sb(dst, 9, 115) + wgk_sb(dst, 10, 101) + wgk_sb(dst, 11, 114) in
  let _3 = wgk_sb(dst, 12, 118) + wgk_sb(dst, 13, 101) + wgk_sb(dst, 14, 114) + wgk_sb(dst, 15, 45) in
  let _4 = wgk_sb(dst, 16, 103) + wgk_sb(dst, 17, 117) + wgk_sb(dst, 18, 97) + wgk_sb(dst, 19, 114) in
  let _5 = wgk_sb(dst, 20, 100) + wgk_sb(dst, 21, 47) + wgk_sb(dst, 22, 97) + wgk_sb(dst, 23, 99) in
  let _6 = wgk_sb(dst, 24, 99) + wgk_sb(dst, 25, 101) + wgk_sb(dst, 26, 115) + wgk_sb(dst, 27, 115) in
  let _7 = wgk_sb(dst, 28, 45) + wgk_sb(dst, 29, 103) + wgk_sb(dst, 30, 114) + wgk_sb(dst, 31, 97) in
  let _8 = wgk_sb(dst, 32, 110) + wgk_sb(dst, 33, 116) + wgk_sb(dst, 34, 115) + wgk_sb(dst, 35, 46) in
  let _9 = wgk_sb(dst, 36, 106) + wgk_sb(dst, 37, 115) + wgk_sb(dst, 38, 111) + wgk_sb(dst, 39, 110) in
  let _10 = wgk_sb(dst, 40, 0) in
  40 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);


/// Run 7 deterministic self-tests for --peer-access-gate.
effect(fs_rw) fn wgk_run_pa_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let st = b + 2048 in
  let ilen = wgk_write_default_pa_inv(b) in
  let slen = wgk_write_default_pa_state(b + 512) in
  let alen = wgk_write_default_pa_access(b + 1024) in
  let t1 = (ilen == 32 && wgk_ub(b, 0) == 47 && wgk_ub(b, 31) == 110 && wgk_ub(b, 32) == 0) ? 1 : 0 in
  let t2 = (slen == 32 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 31) == 110 && wgk_ub(b + 512, 32) == 0) ? 1 : 0 in
  let t3 = (alen == 40 && wgk_ub(b + 1024, 0) == 47 && wgk_ub(b + 1024, 39) == 110 && wgk_ub(b + 1024, 40) == 0) ? 1 : 0 in
  let t4 = (wgk_pg_classify_state_fd(3) == 1 && wgk_pg_classify_state_fd(0 - 2) == 0) ? 1 : 0 in
  let t5 = (wgk_pg_classify_state_fd(0 - 40) == 2 && wgk_pg_classify_state_fd(0 - 13) == 2) ? 1 : 0 in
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
effect(fs_rw) fn wgk_pa_check_req_json(pathp: int, rbuf: int, st: int) -> int =
  let fd = sys_openat(0 - 100, pathp, 655360, 0) in
  (fd < 0) ? 2 : (
    let n = sys_read(fd, rbuf, 16384) in
    let _c = sys_close(fd + (n & 0)) in
    (n > 0 && wgk_cw_is_json_obj(rbuf, st, n) == 1) ? (0 + (_c & 0)) : (3 + (_c & 0))
  );

/// Validate optional JSON file (O_NOFOLLOW); returns 0=ok, 1=absent, 2=open_err, 3=invalid_json.
effect(fs_rw) fn wgk_pa_check_opt_json(pathp: int, rbuf: int, st: int) -> int =
  let fd = sys_openat(0 - 100, pathp, 655360, 0) in
  let cls = wgk_pg_classify_state_fd(fd) in
  (cls == 2) ? 2 : (
    (cls == 0) ? 1 : (
      let n = sys_read(fd, rbuf, 16384) in
      let _c = sys_close(fd + (n & 0)) in
      (n > 0 && wgk_cw_is_json_obj(rbuf, st, n) == 1) ? (0 + (_c & 0)) : (3 + (_c & 0))
    )
  );

/// Emit error or ok for --peer-access-gate result code.
effect(fs_rw) fn wgk_pa_emit(code: int) -> int =
  (code == 10) ? (let o = sys_write(2, "status=error reason=inventory_open_failed\n", 42) in sys_exit(2 + (o & 0))) :
  (code == 11) ? (let o = sys_write(2, "status=error reason=inventory_invalid\n", 38) in sys_exit(3 + (o & 0))) :
  (code == 20) ? (let o = sys_write(2, "status=error reason=state_open_failed\n", 38) in sys_exit(2 + (o & 0))) :
  (code == 21) ? (let o = sys_write(2, "status=error reason=state_invalid\n", 34) in sys_exit(3 + (o & 0))) :
  (code == 30) ? (let o = sys_write(2, "status=error reason=access_state_open_failed\n", 45) in sys_exit(2 + (o & 0))) :
  (code == 31) ? (let o = sys_write(2, "status=error reason=access_state_invalid\n", 41) in sys_exit(3 + (o & 0))) :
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

/// Parse strict CLI flags for --peer-access-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_pa_gate(ac: int) -> int =
  let b = sys_mmap_rw(32768) in
  let invp = b in
  let stp = b + 512 in
  let accp = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 24576 in
  let _d0 = wgk_write_default_pa_inv(invp) in
  let _d1 = wgk_write_default_pa_state(stp) in
  let _d2 = wgk_write_default_pa_access(accp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) + wgk_s32(st, 148, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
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
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 115) +
  wgk_sb(p, 2, 121) +
  wgk_sb(p, 3, 115) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 99) +
  wgk_sb(p, 6, 108) +
  wgk_sb(p, 7, 97) +
  wgk_sb(p, 8, 115) +
  wgk_sb(p, 9, 115) +
  wgk_sb(p, 10, 47) +
  wgk_sb(p, 11, 110) +
  wgk_sb(p, 12, 101) +
  wgk_sb(p, 13, 116) +
  wgk_sb(p, 14, 47) +
  wgk_sb(p, 15, 119) +
  wgk_sb(p, 16, 103) +
  wgk_sb(p, 17, 48) +
  wgk_sb(p, 18, 47) +
  wgk_sb(p, 19, 111) +
  wgk_sb(p, 20, 112) +
  wgk_sb(p, 21, 101) +
  wgk_sb(p, 22, 114) +
  wgk_sb(p, 23, 115) +
  wgk_sb(p, 24, 116) +
  wgk_sb(p, 25, 97) +
  wgk_sb(p, 26, 116) +
  wgk_sb(p, 27, 101) +
  wgk_sb(p, 28, 0) in
  28 + (_w & 0);

/// Write default WireGuard interface 2 operstate path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_wf_if2(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 115) +
  wgk_sb(p, 2, 121) +
  wgk_sb(p, 3, 115) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 99) +
  wgk_sb(p, 6, 108) +
  wgk_sb(p, 7, 97) +
  wgk_sb(p, 8, 115) +
  wgk_sb(p, 9, 115) +
  wgk_sb(p, 10, 47) +
  wgk_sb(p, 11, 110) +
  wgk_sb(p, 12, 101) +
  wgk_sb(p, 13, 116) +
  wgk_sb(p, 14, 47) +
  wgk_sb(p, 15, 119) +
  wgk_sb(p, 16, 103) +
  wgk_sb(p, 17, 45) +
  wgk_sb(p, 18, 100) +
  wgk_sb(p, 19, 101) +
  wgk_sb(p, 20, 51) +
  wgk_sb(p, 21, 47) +
  wgk_sb(p, 22, 111) +
  wgk_sb(p, 23, 112) +
  wgk_sb(p, 24, 101) +
  wgk_sb(p, 25, 114) +
  wgk_sb(p, 26, 115) +
  wgk_sb(p, 27, 116) +
  wgk_sb(p, 28, 97) +
  wgk_sb(p, 29, 116) +
  wgk_sb(p, 30, 101) +
  wgk_sb(p, 31, 0) in
  31 + (_w & 0);

/// Classify openat result for interface operstate: 1=ok, 0=ENOENT, 2=error.
fn wgk_wf_classify_fd(fd: int) -> int =
  (fd >= 0) ? 1 : ((fd == 0 - 2) ? 0 : 2);

/// Check operstate buffer has non-empty printable content.
fn wgk_wf_state_ok(buf: int, n: int) -> int =
  (n > 0 && wgk_ub(buf, 0) > 32 && wgk_ub(buf, 0) < 127) ? 1 : 0;

/// Self-test for --wg-fw-gate helpers (6/6).
effect(fs_rw) fn wgk_run_wf_selftest() -> int =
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
effect(fs_rw) fn wgk_wf_check_iface(pathp: int, rbuf: int) -> int =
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
    let o = sys_write(2, "status=error reason=if1_open_failed\n", 36) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(if2p, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(2, "status=error reason=if2_open_failed\n", 36) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "status=ok executed=false reason=wg_ifaces_ready\n", 48) in
      sys_exit(0 + (o & 0))
    )
  );

/// Parse strict CLI flags for --wg-fw-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_wf_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let if1p = b in
  let if2p = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_wf_if1(if1p) in
  let _d1 = wgk_write_default_wf_if2(if2p) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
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
fn wgk_is_ir_topology_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 116 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 112 && (cli_argv_byte(idx, 5) & 255) == 111 && (cli_argv_byte(idx, 6) & 255) == 108 && (cli_argv_byte(idx, 7) & 255) == 111 && (cli_argv_byte(idx, 8) & 255) == 103 && (cli_argv_byte(idx, 9) & 255) == 121 && (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --source.
fn wgk_is_ir_source_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 117 && (cli_argv_byte(idx, 5) & 255) == 114 && (cli_argv_byte(idx, 6) & 255) == 99 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Match exact CLI flag --current.
fn wgk_is_ir_current_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 99 && (cli_argv_byte(idx, 3) & 255) == 117 && (cli_argv_byte(idx, 4) & 255) == 114 && (cli_argv_byte(idx, 5) & 255) == 114 && (cli_argv_byte(idx, 6) & 255) == 101 && (cli_argv_byte(idx, 7) & 255) == 110 && (cli_argv_byte(idx, 8) & 255) == 116 && (cli_argv_byte(idx, 9) & 255) == 0) ? 1 : 0;

/// Write default topology path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_ir_topology(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 101) +
  wgk_sb(p, 2, 116) +
  wgk_sb(p, 3, 99) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 109) +
  wgk_sb(p, 6, 121) +
  wgk_sb(p, 7, 118) +
  wgk_sb(p, 8, 112) +
  wgk_sb(p, 9, 110) +
  wgk_sb(p, 10, 47) +
  wgk_sb(p, 11, 116) +
  wgk_sb(p, 12, 111) +
  wgk_sb(p, 13, 112) +
  wgk_sb(p, 14, 111) +
  wgk_sb(p, 15, 108) +
  wgk_sb(p, 16, 111) +
  wgk_sb(p, 17, 103) +
  wgk_sb(p, 18, 121) +
  wgk_sb(p, 19, 46) +
  wgk_sb(p, 20, 106) +
  wgk_sb(p, 21, 115) +
  wgk_sb(p, 22, 111) +
  wgk_sb(p, 23, 110) +
  wgk_sb(p, 24, 0) in
  24 + (_w & 0);

/// Write default source catalog path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_ir_source(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 114) +
  wgk_sb(p, 2, 117) +
  wgk_sb(p, 3, 110) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 105) +
  wgk_sb(p, 6, 112) +
  wgk_sb(p, 7, 112) +
  wgk_sb(p, 8, 111) +
  wgk_sb(p, 9, 111) +
  wgk_sb(p, 10, 108) +
  wgk_sb(p, 11, 47) +
  wgk_sb(p, 12, 109) +
  wgk_sb(p, 13, 121) +
  wgk_sb(p, 14, 118) +
  wgk_sb(p, 15, 112) +
  wgk_sb(p, 16, 110) +
  wgk_sb(p, 17, 45) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 120) +
  wgk_sb(p, 20, 105) +
  wgk_sb(p, 21, 116) +
  wgk_sb(p, 22, 115) +
  wgk_sb(p, 23, 45) +
  wgk_sb(p, 24, 118) +
  wgk_sb(p, 25, 50) +
  wgk_sb(p, 26, 46) +
  wgk_sb(p, 27, 106) +
  wgk_sb(p, 28, 115) +
  wgk_sb(p, 29, 111) +
  wgk_sb(p, 30, 110) +
  wgk_sb(p, 31, 0) in
  31 + (_w & 0);

/// Write default current catalog path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_ir_current(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 101) +
  wgk_sb(p, 2, 116) +
  wgk_sb(p, 3, 99) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 109) +
  wgk_sb(p, 6, 121) +
  wgk_sb(p, 7, 118) +
  wgk_sb(p, 8, 112) +
  wgk_sb(p, 9, 110) +
  wgk_sb(p, 10, 47) +
  wgk_sb(p, 11, 101) +
  wgk_sb(p, 12, 103) +
  wgk_sb(p, 13, 114) +
  wgk_sb(p, 14, 101) +
  wgk_sb(p, 15, 115) +
  wgk_sb(p, 16, 115) +
  wgk_sb(p, 17, 47) +
  wgk_sb(p, 18, 99) +
  wgk_sb(p, 19, 97) +
  wgk_sb(p, 20, 116) +
  wgk_sb(p, 21, 97) +
  wgk_sb(p, 22, 108) +
  wgk_sb(p, 23, 111) +
  wgk_sb(p, 24, 103) +
  wgk_sb(p, 25, 45) +
  wgk_sb(p, 26, 118) +
  wgk_sb(p, 27, 50) +
  wgk_sb(p, 28, 46) +
  wgk_sb(p, 29, 106) +
  wgk_sb(p, 30, 115) +
  wgk_sb(p, 31, 111) +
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
effect(fs_rw) fn wgk_run_ir_selftest() -> int =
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
effect(fs_rw) fn wgk_ir_check_head(pathp: int, rbuf: int) -> int =
  let fd = sys_openat(0 - 100, pathp, 655360, 0) in
  (fd < 0) ? 2 : (
    let n = sys_read(fd, rbuf, 256) in
    let _c = sys_close(fd + (n & 0)) in
    (wgk_ir_json_head_ok(rbuf, n) == 1) ? (0 + (_c & 0)) : (3 + (_c & 0))
  );

/// Emit error or ok for --ippool-rep-gate result code.
effect(fs_rw) fn wgk_ir_emit(code: int) -> int =
  (code == 10) ? (let o = sys_write(2, "status=error reason=topology_open_failed\n", 41) in sys_exit(2 + (o & 0))) :
  (code == 11) ? (let o = sys_write(2, "status=error reason=topology_invalid\n", 37) in sys_exit(3 + (o & 0))) :
  (code == 20) ? (let o = sys_write(2, "status=error reason=source_open_failed\n", 39) in sys_exit(2 + (o & 0))) :
  (code == 21) ? (let o = sys_write(2, "status=error reason=source_invalid\n", 35) in sys_exit(3 + (o & 0))) :
  (code == 30) ? (let o = sys_write(2, "status=error reason=current_open_failed\n", 40) in sys_exit(2 + (o & 0))) :
  (code == 31) ? (let o = sys_write(2, "status=error reason=current_invalid\n", 36) in sys_exit(3 + (o & 0))) :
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

/// Parse strict CLI flags for --ippool-rep-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_ir_gate(ac: int) -> int =
  let b = sys_mmap_rw(32768) in
  let topp = b in
  let srcp = b + 512 in
  let curp = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 24576 in
  let _d0 = wgk_write_default_ir_topology(topp) in
  let _d1 = wgk_write_default_ir_source(srcp) in
  let _d2 = wgk_write_default_ir_current(curp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) + wgk_s32(st, 148, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_ir_topology_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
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
    )
  } in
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
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 101) +
  wgk_sb(p, 2, 116) +
  wgk_sb(p, 3, 99) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 109) +
  wgk_sb(p, 6, 121) +
  wgk_sb(p, 7, 118) +
  wgk_sb(p, 8, 112) +
  wgk_sb(p, 9, 110) +
  wgk_sb(p, 10, 47) +
  wgk_sb(p, 11, 116) +
  wgk_sb(p, 12, 111) +
  wgk_sb(p, 13, 112) +
  wgk_sb(p, 14, 111) +
  wgk_sb(p, 15, 108) +
  wgk_sb(p, 16, 111) +
  wgk_sb(p, 17, 103) +
  wgk_sb(p, 18, 121) +
  wgk_sb(p, 19, 95) +
  wgk_sb(p, 20, 114) +
  wgk_sb(p, 21, 117) +
  wgk_sb(p, 22, 110) +
  wgk_sb(p, 23, 116) +
  wgk_sb(p, 24, 105) +
  wgk_sb(p, 25, 109) +
  wgk_sb(p, 26, 101) +
  wgk_sb(p, 27, 46) +
  wgk_sb(p, 28, 106) +
  wgk_sb(p, 29, 115) +
  wgk_sb(p, 30, 111) +
  wgk_sb(p, 31, 110) +
  wgk_sb(p, 32, 0) in
  32 + (_w & 0);

/// Write default health snapshot path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_ad_hl(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 114) +
  wgk_sb(p, 2, 117) +
  wgk_sb(p, 3, 110) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 105) +
  wgk_sb(p, 6, 112) +
  wgk_sb(p, 7, 112) +
  wgk_sb(p, 8, 111) +
  wgk_sb(p, 9, 111) +
  wgk_sb(p, 10, 108) +
  wgk_sb(p, 11, 47) +
  wgk_sb(p, 12, 109) +
  wgk_sb(p, 13, 121) +
  wgk_sb(p, 14, 118) +
  wgk_sb(p, 15, 112) +
  wgk_sb(p, 16, 110) +
  wgk_sb(p, 17, 45) +
  wgk_sb(p, 18, 118) +
  wgk_sb(p, 19, 112) +
  wgk_sb(p, 20, 110) +
  wgk_sb(p, 21, 45) +
  wgk_sb(p, 22, 108) +
  wgk_sb(p, 23, 105) +
  wgk_sb(p, 24, 118) +
  wgk_sb(p, 25, 101) +
  wgk_sb(p, 26, 46) +
  wgk_sb(p, 27, 106) +
  wgk_sb(p, 28, 115) +
  wgk_sb(p, 29, 111) +
  wgk_sb(p, 30, 110) +
  wgk_sb(p, 31, 0) in
  31 + (_w & 0);

/// Self-test for --anon-direct-gate helpers (6/6).
effect(fs_rw) fn wgk_run_ad_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_ad_rt(b) in
  let l2 = wgk_write_default_ad_hl(b + 512) in
  let t1 = (l1 == 32 && wgk_ub(b, 0) == 47 && wgk_ub(b, 31) == 110 && wgk_ub(b, 32) == 0) ? 1 : 0 in
  let t2 = (l2 == 31 && wgk_ub(b + 512, 0) == 47 && wgk_ub(b + 512, 30) == 110 && wgk_ub(b + 512, 31) == 0) ? 1 : 0 in
  let t3 = (wgk_pg_classify_state_fd(3) == 1 && wgk_pg_classify_state_fd(0 - 2) == 0) ? 1 : 0 in
  let t4 = (wgk_pg_classify_state_fd(0 - 40) == 2 && wgk_pg_classify_state_fd(0 - 13) == 2) ? 1 : 0 in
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
  (code == 10) ? (let o = sys_write(2, "status=error reason=runtime_topology_open_failed\n", 49) in sys_exit(2 + (o & 0))) :
  (code == 11) ? (let o = sys_write(2, "status=error reason=runtime_topology_invalid\n", 45) in sys_exit(3 + (o & 0))) :
  (code == 20) ? (let o = sys_write(2, "status=error reason=health_open_failed\n", 39) in sys_exit(2 + (o & 0))) :
  (code == 21) ? (let o = sys_write(2, "status=error reason=health_invalid\n", 35) in sys_exit(3 + (o & 0))) :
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

/// Parse strict CLI flags for --anon-direct-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_ad_gate(ac: int) -> int =
  let b = sys_mmap_rw(32768) in
  let rtp = b in
  let hlp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 24576 in
  let _d0 = wgk_write_default_ad_rt(rtp) in
  let _d1 = wgk_write_default_ad_hl(hlp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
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
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 117) +
  wgk_sb(p, 2, 115) +
  wgk_sb(p, 3, 114) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 115) +
  wgk_sb(p, 6, 104) +
  wgk_sb(p, 7, 97) +
  wgk_sb(p, 8, 114) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 47) +
  wgk_sb(p, 11, 112) +
  wgk_sb(p, 12, 114) +
  wgk_sb(p, 13, 111) +
  wgk_sb(p, 14, 109) +
  wgk_sb(p, 15, 101) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 104) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 117) +
  wgk_sb(p, 20, 115) +
  wgk_sb(p, 21, 45) +
  wgk_sb(p, 22, 110) +
  wgk_sb(p, 23, 111) +
  wgk_sb(p, 24, 100) +
  wgk_sb(p, 25, 101) +
  wgk_sb(p, 26, 45) +
  wgk_sb(p, 27, 101) +
  wgk_sb(p, 28, 120) +
  wgk_sb(p, 29, 112) +
  wgk_sb(p, 30, 111) +
  wgk_sb(p, 31, 114) +
  wgk_sb(p, 32, 116) +
  wgk_sb(p, 33, 101) +
  wgk_sb(p, 34, 114) +
  wgk_sb(p, 35, 45) +
  wgk_sb(p, 36, 99) +
  wgk_sb(p, 37, 111) +
  wgk_sb(p, 38, 108) +
  wgk_sb(p, 39, 108) +
  wgk_sb(p, 40, 101) +
  wgk_sb(p, 41, 99) +
  wgk_sb(p, 42, 116) +
  wgk_sb(p, 43, 111) +
  wgk_sb(p, 44, 114) +
  wgk_sb(p, 45, 115) +
  wgk_sb(p, 46, 47) +
  wgk_sb(p, 47, 97) +
  wgk_sb(p, 48, 112) +
  wgk_sb(p, 49, 116) +
  wgk_sb(p, 50, 95) +
  wgk_sb(p, 51, 105) +
  wgk_sb(p, 52, 110) +
  wgk_sb(p, 53, 102) +
  wgk_sb(p, 54, 111) +
  wgk_sb(p, 55, 46) +
  wgk_sb(p, 56, 112) +
  wgk_sb(p, 57, 121) +
  wgk_sb(p, 58, 0) in
  58 + (_w & 0);

/// Write default apt.prom path (NUL-terminated).
effect(fs_rw) fn wgk_write_default_ap_prm(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 118) +
  wgk_sb(p, 2, 97) +
  wgk_sb(p, 3, 114) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 108) +
  wgk_sb(p, 6, 105) +
  wgk_sb(p, 7, 98) +
  wgk_sb(p, 8, 47) +
  wgk_sb(p, 9, 112) +
  wgk_sb(p, 10, 114) +
  wgk_sb(p, 11, 111) +
  wgk_sb(p, 12, 109) +
  wgk_sb(p, 13, 101) +
  wgk_sb(p, 14, 116) +
  wgk_sb(p, 15, 104) +
  wgk_sb(p, 16, 101) +
  wgk_sb(p, 17, 117) +
  wgk_sb(p, 18, 115) +
  wgk_sb(p, 19, 47) +
  wgk_sb(p, 20, 110) +
  wgk_sb(p, 21, 111) +
  wgk_sb(p, 22, 100) +
  wgk_sb(p, 23, 101) +
  wgk_sb(p, 24, 45) +
  wgk_sb(p, 25, 101) +
  wgk_sb(p, 26, 120) +
  wgk_sb(p, 27, 112) +
  wgk_sb(p, 28, 111) +
  wgk_sb(p, 29, 114) +
  wgk_sb(p, 30, 116) +
  wgk_sb(p, 31, 101) +
  wgk_sb(p, 32, 114) +
  wgk_sb(p, 33, 47) +
  wgk_sb(p, 34, 97) +
  wgk_sb(p, 35, 112) +
  wgk_sb(p, 36, 116) +
  wgk_sb(p, 37, 46) +
  wgk_sb(p, 38, 112) +
  wgk_sb(p, 39, 114) +
  wgk_sb(p, 40, 111) +
  wgk_sb(p, 41, 109) +
  wgk_sb(p, 42, 0) in
  42 + (_w & 0);

/// Self-test for --prom-apt-gate helpers (6/6).
effect(fs_rw) fn wgk_run_ap_selftest() -> int =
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
    let o = sys_write(2, "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(prmp, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(2, "status=error reason=prom_open_failed\n", 37) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "status=ok executed=false reason=prom_apt_inputs_ready\n", 54) in
      sys_exit(0 + (o & 0))
    )
  );

/// Parse strict CLI flags for --prom-apt-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_ap_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let prmp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_ap_scr(scrp) in
  let _d1 = wgk_write_default_ap_prm(prmp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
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
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 117) +
  wgk_sb(p, 2, 115) +
  wgk_sb(p, 3, 114) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 115) +
  wgk_sb(p, 6, 104) +
  wgk_sb(p, 7, 97) +
  wgk_sb(p, 8, 114) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 47) +
  wgk_sb(p, 11, 112) +
  wgk_sb(p, 12, 114) +
  wgk_sb(p, 13, 111) +
  wgk_sb(p, 14, 109) +
  wgk_sb(p, 15, 101) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 104) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 117) +
  wgk_sb(p, 20, 115) +
  wgk_sb(p, 21, 45) +
  wgk_sb(p, 22, 110) +
  wgk_sb(p, 23, 111) +
  wgk_sb(p, 24, 100) +
  wgk_sb(p, 25, 101) +
  wgk_sb(p, 26, 45) +
  wgk_sb(p, 27, 101) +
  wgk_sb(p, 28, 120) +
  wgk_sb(p, 29, 112) +
  wgk_sb(p, 30, 111) +
  wgk_sb(p, 31, 114) +
  wgk_sb(p, 32, 116) +
  wgk_sb(p, 33, 101) +
  wgk_sb(p, 34, 114) +
  wgk_sb(p, 35, 45) +
  wgk_sb(p, 36, 99) +
  wgk_sb(p, 37, 111) +
  wgk_sb(p, 38, 108) +
  wgk_sb(p, 39, 108) +
  wgk_sb(p, 40, 101) +
  wgk_sb(p, 41, 99) +
  wgk_sb(p, 42, 116) +
  wgk_sb(p, 43, 111) +
  wgk_sb(p, 44, 114) +
  wgk_sb(p, 45, 115) +
  wgk_sb(p, 46, 47) +
  wgk_sb(p, 47, 110) +
  wgk_sb(p, 48, 118) +
  wgk_sb(p, 49, 109) +
  wgk_sb(p, 50, 101) +
  wgk_sb(p, 51, 95) +
  wgk_sb(p, 52, 109) +
  wgk_sb(p, 53, 101) +
  wgk_sb(p, 54, 116) +
  wgk_sb(p, 55, 114) +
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
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 118) +
  wgk_sb(p, 2, 97) +
  wgk_sb(p, 3, 114) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 108) +
  wgk_sb(p, 6, 105) +
  wgk_sb(p, 7, 98) +
  wgk_sb(p, 8, 47) +
  wgk_sb(p, 9, 112) +
  wgk_sb(p, 10, 114) +
  wgk_sb(p, 11, 111) +
  wgk_sb(p, 12, 109) +
  wgk_sb(p, 13, 101) +
  wgk_sb(p, 14, 116) +
  wgk_sb(p, 15, 104) +
  wgk_sb(p, 16, 101) +
  wgk_sb(p, 17, 117) +
  wgk_sb(p, 18, 115) +
  wgk_sb(p, 19, 47) +
  wgk_sb(p, 20, 110) +
  wgk_sb(p, 21, 111) +
  wgk_sb(p, 22, 100) +
  wgk_sb(p, 23, 101) +
  wgk_sb(p, 24, 45) +
  wgk_sb(p, 25, 101) +
  wgk_sb(p, 26, 120) +
  wgk_sb(p, 27, 112) +
  wgk_sb(p, 28, 111) +
  wgk_sb(p, 29, 114) +
  wgk_sb(p, 30, 116) +
  wgk_sb(p, 31, 101) +
  wgk_sb(p, 32, 114) +
  wgk_sb(p, 33, 47) +
  wgk_sb(p, 34, 110) +
  wgk_sb(p, 35, 118) +
  wgk_sb(p, 36, 109) +
  wgk_sb(p, 37, 101) +
  wgk_sb(p, 38, 46) +
  wgk_sb(p, 39, 112) +
  wgk_sb(p, 40, 114) +
  wgk_sb(p, 41, 111) +
  wgk_sb(p, 42, 109) +
  wgk_sb(p, 43, 0) in
  43 + (_w & 0);

/// Self-test for --prom-nvme-gate helpers (6/6).
effect(fs_rw) fn wgk_run_pn_selftest() -> int =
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
    let o = sys_write(2, "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(prmp, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(2, "status=error reason=prom_open_failed\n", 37) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "status=ok executed=false reason=prom_nvme_inputs_ready\n", 55) in
      sys_exit(0 + (o & 0))
    )
  );

/// Parse strict CLI flags for --prom-nvme-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_pn_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let prmp = b + 512 in
  let rbuf = b + 1024 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_pn_scr(scrp) in
  let _d1 = wgk_write_default_pn_prm(prmp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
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

/// Write default path /etc/myvpn/topology.json.
effect(fs_rw) fn wgk_write_default_ei_topo(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 101) +
  wgk_sb(p, 2, 116) +
  wgk_sb(p, 3, 99) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 109) +
  wgk_sb(p, 6, 121) +
  wgk_sb(p, 7, 118) +
  wgk_sb(p, 8, 112) +
  wgk_sb(p, 9, 110) +
  wgk_sb(p, 10, 47) +
  wgk_sb(p, 11, 116) +
  wgk_sb(p, 12, 111) +
  wgk_sb(p, 13, 112) +
  wgk_sb(p, 14, 111) +
  wgk_sb(p, 15, 108) +
  wgk_sb(p, 16, 111) +
  wgk_sb(p, 17, 103) +
  wgk_sb(p, 18, 121) +
  wgk_sb(p, 19, 46) +
  wgk_sb(p, 20, 106) +
  wgk_sb(p, 21, 115) +
  wgk_sb(p, 22, 111) +
  wgk_sb(p, 23, 110) +
  wgk_sb(p, 24, 0) in
  24 + (_w & 0);

/// Write default path /opt/cfvpn/reality-server.json.
effect(fs_rw) fn wgk_write_default_ei_cfg(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 111) +
  wgk_sb(p, 2, 112) +
  wgk_sb(p, 3, 116) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 99) +
  wgk_sb(p, 6, 102) +
  wgk_sb(p, 7, 118) +
  wgk_sb(p, 8, 112) +
  wgk_sb(p, 9, 110) +
  wgk_sb(p, 10, 47) +
  wgk_sb(p, 11, 114) +
  wgk_sb(p, 12, 101) +
  wgk_sb(p, 13, 97) +
  wgk_sb(p, 14, 108) +
  wgk_sb(p, 15, 105) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 121) +
  wgk_sb(p, 18, 45) +
  wgk_sb(p, 19, 115) +
  wgk_sb(p, 20, 101) +
  wgk_sb(p, 21, 114) +
  wgk_sb(p, 22, 118) +
  wgk_sb(p, 23, 101) +
  wgk_sb(p, 24, 114) +
  wgk_sb(p, 25, 46) +
  wgk_sb(p, 26, 106) +
  wgk_sb(p, 27, 115) +
  wgk_sb(p, 28, 111) +
  wgk_sb(p, 29, 110) +
  wgk_sb(p, 30, 0) in
  30 + (_w & 0);

/// Write default path /opt/cfvpn/reality-grpc-sharelink-de2.txt.
effect(fs_rw) fn wgk_write_default_ei_shl(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 111) +
  wgk_sb(p, 2, 112) +
  wgk_sb(p, 3, 116) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 99) +
  wgk_sb(p, 6, 102) +
  wgk_sb(p, 7, 118) +
  wgk_sb(p, 8, 112) +
  wgk_sb(p, 9, 110) +
  wgk_sb(p, 10, 47) +
  wgk_sb(p, 11, 114) +
  wgk_sb(p, 12, 101) +
  wgk_sb(p, 13, 97) +
  wgk_sb(p, 14, 108) +
  wgk_sb(p, 15, 105) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 121) +
  wgk_sb(p, 18, 45) +
  wgk_sb(p, 19, 103) +
  wgk_sb(p, 20, 114) +
  wgk_sb(p, 21, 112) +
  wgk_sb(p, 22, 99) +
  wgk_sb(p, 23, 45) +
  wgk_sb(p, 24, 115) +
  wgk_sb(p, 25, 104) +
  wgk_sb(p, 26, 97) +
  wgk_sb(p, 27, 114) +
  wgk_sb(p, 28, 101) +
  wgk_sb(p, 29, 108) +
  wgk_sb(p, 30, 105) +
  wgk_sb(p, 31, 110) +
  wgk_sb(p, 32, 107) +
  wgk_sb(p, 33, 45) +
  wgk_sb(p, 34, 100) +
  wgk_sb(p, 35, 101) +
  wgk_sb(p, 36, 50) +
  wgk_sb(p, 37, 46) +
  wgk_sb(p, 38, 116) +
  wgk_sb(p, 39, 120) +
  wgk_sb(p, 40, 116) +
  wgk_sb(p, 41, 0) in
  41 + (_w & 0);

/// Write default path /var/lib/myvpn/emergency-ingresses.json.
effect(fs_rw) fn wgk_write_default_ei_st(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 118) +
  wgk_sb(p, 2, 97) +
  wgk_sb(p, 3, 114) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 108) +
  wgk_sb(p, 6, 105) +
  wgk_sb(p, 7, 98) +
  wgk_sb(p, 8, 47) +
  wgk_sb(p, 9, 109) +
  wgk_sb(p, 10, 121) +
  wgk_sb(p, 11, 118) +
  wgk_sb(p, 12, 112) +
  wgk_sb(p, 13, 110) +
  wgk_sb(p, 14, 47) +
  wgk_sb(p, 15, 101) +
  wgk_sb(p, 16, 109) +
  wgk_sb(p, 17, 101) +
  wgk_sb(p, 18, 114) +
  wgk_sb(p, 19, 103) +
  wgk_sb(p, 20, 101) +
  wgk_sb(p, 21, 110) +
  wgk_sb(p, 22, 99) +
  wgk_sb(p, 23, 121) +
  wgk_sb(p, 24, 45) +
  wgk_sb(p, 25, 105) +
  wgk_sb(p, 26, 110) +
  wgk_sb(p, 27, 103) +
  wgk_sb(p, 28, 114) +
  wgk_sb(p, 29, 101) +
  wgk_sb(p, 30, 115) +
  wgk_sb(p, 31, 115) +
  wgk_sb(p, 32, 101) +
  wgk_sb(p, 33, 115) +
  wgk_sb(p, 34, 46) +
  wgk_sb(p, 35, 106) +
  wgk_sb(p, 36, 115) +
  wgk_sb(p, 37, 111) +
  wgk_sb(p, 38, 110) +
  wgk_sb(p, 39, 0) in
  39 + (_w & 0);

/// Self-test for --emerg-ingress-gate helpers (6/6).
effect(fs_rw) fn wgk_run_ei_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_ei_topo(b) in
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
    let o = sys_write(2, "status=error reason=topology_open_failed\n", 41) in
    sys_exit(2 + (o & 0))
  ) : (
    (c1 != 0) ? (
      let o = sys_write(2, "status=error reason=topology_invalid\n", 37) in
      sys_exit(3 + (o & 0))
    ) : (
      let c2 = wgk_pa_check_req_json(cfgp, rbuf, st) in
      (c2 == 2) ? (
        let o = sys_write(2, "status=error reason=server_cfg_open_failed\n", 43) in
        sys_exit(2 + (o & 0))
      ) : (
        (c2 != 0) ? (
          let o = sys_write(2, "status=error reason=server_cfg_invalid\n", 39) in
          sys_exit(3 + (o & 0))
        ) : (
          let c3 = wgk_wf_check_iface(shlp, rbuf) in
          (c3 != 0) ? (
            let o = sys_write(2, "status=error reason=sharelink_open_failed\n", 42) in
            sys_exit(2 + (o & 0))
          ) : (
            let c4 = wgk_pa_check_req_json(statep, rbuf, st) in
            (c4 == 2) ? (
              let o = sys_write(2, "status=error reason=state_open_failed\n", 38) in
              sys_exit(2 + (o & 0))
            ) : (
              (c4 != 0) ? (
                let o = sys_write(2, "status=error reason=state_invalid\n", 34) in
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

/// Parse strict CLI flags for --emerg-ingress-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_ei_gate(ac: int) -> int =
  let b = sys_mmap_rw(32768) in
  let topop = b in
  let cfgp = b + 512 in
  let shlp = b + 1024 in
  let statep = b + 1536 in
  let st = b + 2048 in
  let rbuf = b + 4096 in
  let _d0 = wgk_write_default_ei_topo(topop) in
  let _d1 = wgk_write_default_ei_cfg(cfgp) in
  let _d2 = wgk_write_default_ei_shl(shlp) in
  let _d3 = wgk_write_default_ei_st(statep) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) + wgk_s32(st, 148, 0) + wgk_s32(st, 152, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 152) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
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

/// Write default path /opt/mcp-webagents/current/scripts/production-validate.py.
effect(fs_rw) fn wgk_write_default_scn_scr(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 111) +
  wgk_sb(p, 2, 112) +
  wgk_sb(p, 3, 116) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 109) +
  wgk_sb(p, 6, 99) +
  wgk_sb(p, 7, 112) +
  wgk_sb(p, 8, 45) +
  wgk_sb(p, 9, 119) +
  wgk_sb(p, 10, 101) +
  wgk_sb(p, 11, 98) +
  wgk_sb(p, 12, 97) +
  wgk_sb(p, 13, 103) +
  wgk_sb(p, 14, 101) +
  wgk_sb(p, 15, 110) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 115) +
  wgk_sb(p, 18, 47) +
  wgk_sb(p, 19, 99) +
  wgk_sb(p, 20, 117) +
  wgk_sb(p, 21, 114) +
  wgk_sb(p, 22, 114) +
  wgk_sb(p, 23, 101) +
  wgk_sb(p, 24, 110) +
  wgk_sb(p, 25, 116) +
  wgk_sb(p, 26, 47) +
  wgk_sb(p, 27, 115) +
  wgk_sb(p, 28, 99) +
  wgk_sb(p, 29, 114) +
  wgk_sb(p, 30, 105) +
  wgk_sb(p, 31, 112) +
  wgk_sb(p, 32, 116) +
  wgk_sb(p, 33, 115) +
  wgk_sb(p, 34, 47) +
  wgk_sb(p, 35, 112) +
  wgk_sb(p, 36, 114) +
  wgk_sb(p, 37, 111) +
  wgk_sb(p, 38, 100) +
  wgk_sb(p, 39, 117) +
  wgk_sb(p, 40, 99) +
  wgk_sb(p, 41, 116) +
  wgk_sb(p, 42, 105) +
  wgk_sb(p, 43, 111) +
  wgk_sb(p, 44, 110) +
  wgk_sb(p, 45, 45) +
  wgk_sb(p, 46, 118) +
  wgk_sb(p, 47, 97) +
  wgk_sb(p, 48, 108) +
  wgk_sb(p, 49, 105) +
  wgk_sb(p, 50, 100) +
  wgk_sb(p, 51, 97) +
  wgk_sb(p, 52, 116) +
  wgk_sb(p, 53, 101) +
  wgk_sb(p, 54, 46) +
  wgk_sb(p, 55, 112) +
  wgk_sb(p, 56, 121) +
  wgk_sb(p, 57, 0) in
  57 + (_w & 0);

/// Write default path /var/lib/mcp-webagents/monitoring/session-continuity.json.
effect(fs_rw) fn wgk_write_default_scn_rep(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 118) +
  wgk_sb(p, 2, 97) +
  wgk_sb(p, 3, 114) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 108) +
  wgk_sb(p, 6, 105) +
  wgk_sb(p, 7, 98) +
  wgk_sb(p, 8, 47) +
  wgk_sb(p, 9, 109) +
  wgk_sb(p, 10, 99) +
  wgk_sb(p, 11, 112) +
  wgk_sb(p, 12, 45) +
  wgk_sb(p, 13, 119) +
  wgk_sb(p, 14, 101) +
  wgk_sb(p, 15, 98) +
  wgk_sb(p, 16, 97) +
  wgk_sb(p, 17, 103) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 110) +
  wgk_sb(p, 20, 116) +
  wgk_sb(p, 21, 115) +
  wgk_sb(p, 22, 47) +
  wgk_sb(p, 23, 109) +
  wgk_sb(p, 24, 111) +
  wgk_sb(p, 25, 110) +
  wgk_sb(p, 26, 105) +
  wgk_sb(p, 27, 116) +
  wgk_sb(p, 28, 111) +
  wgk_sb(p, 29, 114) +
  wgk_sb(p, 30, 105) +
  wgk_sb(p, 31, 110) +
  wgk_sb(p, 32, 103) +
  wgk_sb(p, 33, 47) +
  wgk_sb(p, 34, 115) +
  wgk_sb(p, 35, 101) +
  wgk_sb(p, 36, 115) +
  wgk_sb(p, 37, 115) +
  wgk_sb(p, 38, 105) +
  wgk_sb(p, 39, 111) +
  wgk_sb(p, 40, 110) +
  wgk_sb(p, 41, 45) +
  wgk_sb(p, 42, 99) +
  wgk_sb(p, 43, 111) +
  wgk_sb(p, 44, 110) +
  wgk_sb(p, 45, 116) +
  wgk_sb(p, 46, 105) +
  wgk_sb(p, 47, 110) +
  wgk_sb(p, 48, 117) +
  wgk_sb(p, 49, 105) +
  wgk_sb(p, 50, 116) +
  wgk_sb(p, 51, 121) +
  wgk_sb(p, 52, 46) +
  wgk_sb(p, 53, 106) +
  wgk_sb(p, 54, 115) +
  wgk_sb(p, 55, 111) +
  wgk_sb(p, 56, 110) +
  wgk_sb(p, 57, 0) in
  57 + (_w & 0);

/// Self-test for --sess-cont-gate helpers (6/6).
effect(fs_rw) fn wgk_run_scn_selftest() -> int =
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
    let o = sys_write(2, "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_pa_check_req_json(repp, rbuf, st) in
    (c2 == 2) ? (
      let o = sys_write(2, "status=error reason=report_open_failed\n", 39) in
      sys_exit(2 + (o & 0))
    ) : (
      (c2 != 0) ? (
        let o = sys_write(2, "status=error reason=report_invalid\n", 35) in
        sys_exit(3 + (o & 0))
      ) : (
        let o = sys_write(1, "status=ok executed=false reason=sess_cont_inputs_ready\n", 55) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Parse strict CLI flags for --sess-cont-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_scn_gate(ac: int) -> int =
  let b = sys_mmap_rw(32768) in
  let scrp = b in
  let repp = b + 512 in
  let st = b + 2048 in
  let rbuf = b + 4096 in
  let _d0 = wgk_write_default_scn_scr(scrp) in
  let _d1 = wgk_write_default_scn_rep(repp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 144) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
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

/// Write default path /opt/server-storage-gc/bin/docker-gc.py.
effect(fs_rw) fn wgk_write_default_dg_scr(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 111) +
  wgk_sb(p, 2, 112) +
  wgk_sb(p, 3, 116) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 115) +
  wgk_sb(p, 6, 101) +
  wgk_sb(p, 7, 114) +
  wgk_sb(p, 8, 118) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 114) +
  wgk_sb(p, 11, 45) +
  wgk_sb(p, 12, 115) +
  wgk_sb(p, 13, 116) +
  wgk_sb(p, 14, 111) +
  wgk_sb(p, 15, 114) +
  wgk_sb(p, 16, 97) +
  wgk_sb(p, 17, 103) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 45) +
  wgk_sb(p, 20, 103) +
  wgk_sb(p, 21, 99) +
  wgk_sb(p, 22, 47) +
  wgk_sb(p, 23, 98) +
  wgk_sb(p, 24, 105) +
  wgk_sb(p, 25, 110) +
  wgk_sb(p, 26, 47) +
  wgk_sb(p, 27, 100) +
  wgk_sb(p, 28, 111) +
  wgk_sb(p, 29, 99) +
  wgk_sb(p, 30, 107) +
  wgk_sb(p, 31, 101) +
  wgk_sb(p, 32, 114) +
  wgk_sb(p, 33, 45) +
  wgk_sb(p, 34, 103) +
  wgk_sb(p, 35, 99) +
  wgk_sb(p, 36, 46) +
  wgk_sb(p, 37, 112) +
  wgk_sb(p, 38, 121) +
  wgk_sb(p, 39, 0) in
  39 + (_w & 0);

/// Write default path /opt/server-storage-gc/policy.yaml.
effect(fs_rw) fn wgk_write_default_dg_pol(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 111) +
  wgk_sb(p, 2, 112) +
  wgk_sb(p, 3, 116) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 115) +
  wgk_sb(p, 6, 101) +
  wgk_sb(p, 7, 114) +
  wgk_sb(p, 8, 118) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 114) +
  wgk_sb(p, 11, 45) +
  wgk_sb(p, 12, 115) +
  wgk_sb(p, 13, 116) +
  wgk_sb(p, 14, 111) +
  wgk_sb(p, 15, 114) +
  wgk_sb(p, 16, 97) +
  wgk_sb(p, 17, 103) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 45) +
  wgk_sb(p, 20, 103) +
  wgk_sb(p, 21, 99) +
  wgk_sb(p, 22, 47) +
  wgk_sb(p, 23, 112) +
  wgk_sb(p, 24, 111) +
  wgk_sb(p, 25, 108) +
  wgk_sb(p, 26, 105) +
  wgk_sb(p, 27, 99) +
  wgk_sb(p, 28, 121) +
  wgk_sb(p, 29, 46) +
  wgk_sb(p, 30, 121) +
  wgk_sb(p, 31, 97) +
  wgk_sb(p, 32, 109) +
  wgk_sb(p, 33, 108) +
  wgk_sb(p, 34, 0) in
  34 + (_w & 0);

/// Write default path /opt/server-storage-gc/bin/heavy-lock-run.py.
effect(fs_rw) fn wgk_write_default_dg_wrp(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 111) +
  wgk_sb(p, 2, 112) +
  wgk_sb(p, 3, 116) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 115) +
  wgk_sb(p, 6, 101) +
  wgk_sb(p, 7, 114) +
  wgk_sb(p, 8, 118) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 114) +
  wgk_sb(p, 11, 45) +
  wgk_sb(p, 12, 115) +
  wgk_sb(p, 13, 116) +
  wgk_sb(p, 14, 111) +
  wgk_sb(p, 15, 114) +
  wgk_sb(p, 16, 97) +
  wgk_sb(p, 17, 103) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 45) +
  wgk_sb(p, 20, 103) +
  wgk_sb(p, 21, 99) +
  wgk_sb(p, 22, 47) +
  wgk_sb(p, 23, 98) +
  wgk_sb(p, 24, 105) +
  wgk_sb(p, 25, 110) +
  wgk_sb(p, 26, 47) +
  wgk_sb(p, 27, 104) +
  wgk_sb(p, 28, 101) +
  wgk_sb(p, 29, 97) +
  wgk_sb(p, 30, 118) +
  wgk_sb(p, 31, 121) +
  wgk_sb(p, 32, 45) +
  wgk_sb(p, 33, 108) +
  wgk_sb(p, 34, 111) +
  wgk_sb(p, 35, 99) +
  wgk_sb(p, 36, 107) +
  wgk_sb(p, 37, 45) +
  wgk_sb(p, 38, 114) +
  wgk_sb(p, 39, 117) +
  wgk_sb(p, 40, 110) +
  wgk_sb(p, 41, 46) +
  wgk_sb(p, 42, 112) +
  wgk_sb(p, 43, 121) +
  wgk_sb(p, 44, 0) in
  44 + (_w & 0);

/// Self-test for --docker-gc-gate helpers (6/6).
effect(fs_rw) fn wgk_run_dg_selftest() -> int =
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
    let o = sys_write(2, "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(polp, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(2, "status=error reason=policy_open_failed\n", 39) in
      sys_exit(2 + (o & 0))
    ) : (
      let c3 = wgk_wf_check_iface(wrpp, rbuf) in
      (c3 != 0) ? (
        let o = sys_write(2, "status=error reason=wrapper_open_failed\n", 40) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "status=ok executed=false reason=docker_gc_inputs_ready\n", 55) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Parse strict CLI flags for --docker-gc-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_dg_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let polp = b + 512 in
  let wrpp = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_dg_scr(scrp) in
  let _d1 = wgk_write_default_dg_pol(polp) in
  let _d2 = wgk_write_default_dg_wrp(wrpp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) + wgk_s32(st, 148, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
    )
  } in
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
fn wgk_is_sgc_st_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 115 && (cli_argv_byte(idx, 3) & 255) == 116 && (cli_argv_byte(idx, 4) & 255) == 97 && (cli_argv_byte(idx, 5) & 255) == 116 && (cli_argv_byte(idx, 6) & 255) == 117 && (cli_argv_byte(idx, 7) & 255) == 115 && (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Write default path /opt/server-storage-gc/bin/gc.py.
effect(fs_rw) fn wgk_write_default_sgc_scr(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 111) +
  wgk_sb(p, 2, 112) +
  wgk_sb(p, 3, 116) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 115) +
  wgk_sb(p, 6, 101) +
  wgk_sb(p, 7, 114) +
  wgk_sb(p, 8, 118) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 114) +
  wgk_sb(p, 11, 45) +
  wgk_sb(p, 12, 115) +
  wgk_sb(p, 13, 116) +
  wgk_sb(p, 14, 111) +
  wgk_sb(p, 15, 114) +
  wgk_sb(p, 16, 97) +
  wgk_sb(p, 17, 103) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 45) +
  wgk_sb(p, 20, 103) +
  wgk_sb(p, 21, 99) +
  wgk_sb(p, 22, 47) +
  wgk_sb(p, 23, 98) +
  wgk_sb(p, 24, 105) +
  wgk_sb(p, 25, 110) +
  wgk_sb(p, 26, 47) +
  wgk_sb(p, 27, 103) +
  wgk_sb(p, 28, 99) +
  wgk_sb(p, 29, 46) +
  wgk_sb(p, 30, 112) +
  wgk_sb(p, 31, 121) +
  wgk_sb(p, 32, 0) in
  32 + (_w & 0);

/// Write default path /opt/server-storage-gc/policy.yaml.
effect(fs_rw) fn wgk_write_default_sgc_pol(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 111) +
  wgk_sb(p, 2, 112) +
  wgk_sb(p, 3, 116) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 115) +
  wgk_sb(p, 6, 101) +
  wgk_sb(p, 7, 114) +
  wgk_sb(p, 8, 118) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 114) +
  wgk_sb(p, 11, 45) +
  wgk_sb(p, 12, 115) +
  wgk_sb(p, 13, 116) +
  wgk_sb(p, 14, 111) +
  wgk_sb(p, 15, 114) +
  wgk_sb(p, 16, 97) +
  wgk_sb(p, 17, 103) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 45) +
  wgk_sb(p, 20, 103) +
  wgk_sb(p, 21, 99) +
  wgk_sb(p, 22, 47) +
  wgk_sb(p, 23, 112) +
  wgk_sb(p, 24, 111) +
  wgk_sb(p, 25, 108) +
  wgk_sb(p, 26, 105) +
  wgk_sb(p, 27, 99) +
  wgk_sb(p, 28, 121) +
  wgk_sb(p, 29, 46) +
  wgk_sb(p, 30, 121) +
  wgk_sb(p, 31, 97) +
  wgk_sb(p, 32, 109) +
  wgk_sb(p, 33, 108) +
  wgk_sb(p, 34, 0) in
  34 + (_w & 0);

/// Write default path /var/lib/server-storage-gc/status.json.
effect(fs_rw) fn wgk_write_default_sgc_sta(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 118) +
  wgk_sb(p, 2, 97) +
  wgk_sb(p, 3, 114) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 108) +
  wgk_sb(p, 6, 105) +
  wgk_sb(p, 7, 98) +
  wgk_sb(p, 8, 47) +
  wgk_sb(p, 9, 115) +
  wgk_sb(p, 10, 101) +
  wgk_sb(p, 11, 114) +
  wgk_sb(p, 12, 118) +
  wgk_sb(p, 13, 101) +
  wgk_sb(p, 14, 114) +
  wgk_sb(p, 15, 45) +
  wgk_sb(p, 16, 115) +
  wgk_sb(p, 17, 116) +
  wgk_sb(p, 18, 111) +
  wgk_sb(p, 19, 114) +
  wgk_sb(p, 20, 97) +
  wgk_sb(p, 21, 103) +
  wgk_sb(p, 22, 101) +
  wgk_sb(p, 23, 45) +
  wgk_sb(p, 24, 103) +
  wgk_sb(p, 25, 99) +
  wgk_sb(p, 26, 47) +
  wgk_sb(p, 27, 115) +
  wgk_sb(p, 28, 116) +
  wgk_sb(p, 29, 97) +
  wgk_sb(p, 30, 116) +
  wgk_sb(p, 31, 117) +
  wgk_sb(p, 32, 115) +
  wgk_sb(p, 33, 46) +
  wgk_sb(p, 34, 106) +
  wgk_sb(p, 35, 115) +
  wgk_sb(p, 36, 111) +
  wgk_sb(p, 37, 110) +
  wgk_sb(p, 38, 0) in
  38 + (_w & 0);

/// Self-test for --gc-auto-gate helpers (6/6).
effect(fs_rw) fn wgk_run_sgc_selftest() -> int =
  let b = sys_mmap_rw(4096) in
  let l1 = wgk_write_default_sgc_scr(b) in
  let l2 = wgk_write_default_sgc_pol(b + 512) in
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
    let o = sys_write(2, "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(polp, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(2, "status=error reason=policy_open_failed\n", 39) in
      sys_exit(2 + (o & 0))
    ) : (
      let c3 = wgk_ir_check_head(stap, rbuf) in
      (c3 == 2) ? (
        let o = sys_write(2, "status=error reason=status_open_failed\n", 39) in
        sys_exit(2 + (o & 0))
      ) : (
        (c3 != 0) ? (
          let o = sys_write(2, "status=error reason=status_invalid\n", 35) in
          sys_exit(3 + (o & 0))
        ) : (
          let o = sys_write(1, "status=ok executed=false reason=gc_auto_inputs_ready\n", 53) in
          sys_exit(0 + (o & 0))
        )
      )
    )
  );

/// Parse strict CLI flags for --gc-auto-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_sgc_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let polp = b + 512 in
  let stap = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_sgc_scr(scrp) in
  let _d1 = wgk_write_default_sgc_pol(polp) in
  let _d2 = wgk_write_default_sgc_sta(stap) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) + wgk_s32(st, 148, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1) ? (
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
          (wgk_is_sgc_st_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(stap, st, i + 1) in
            (cp > 0 && wgk_ub(stap, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 148, 1)
          ) : wgk_s32(st, 148, 1)
        )
      )
    )
  } in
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
fn wgk_is_lw_prom_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 112 && (cli_argv_byte(idx, 3) & 255) == 114 && (cli_argv_byte(idx, 4) & 255) == 111 && (cli_argv_byte(idx, 5) & 255) == 109 && (cli_argv_byte(idx, 6) & 255) == 0) ? 1 : 0;

/// Write default path /srv/projects/globalsystem-android-hub/bin/lmkd_watchdog.py.
effect(fs_rw) fn wgk_write_default_lw_scr(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 115) +
  wgk_sb(p, 2, 114) +
  wgk_sb(p, 3, 118) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 112) +
  wgk_sb(p, 6, 114) +
  wgk_sb(p, 7, 111) +
  wgk_sb(p, 8, 106) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 99) +
  wgk_sb(p, 11, 116) +
  wgk_sb(p, 12, 115) +
  wgk_sb(p, 13, 47) +
  wgk_sb(p, 14, 103) +
  wgk_sb(p, 15, 108) +
  wgk_sb(p, 16, 111) +
  wgk_sb(p, 17, 98) +
  wgk_sb(p, 18, 97) +
  wgk_sb(p, 19, 108) +
  wgk_sb(p, 20, 115) +
  wgk_sb(p, 21, 121) +
  wgk_sb(p, 22, 115) +
  wgk_sb(p, 23, 116) +
  wgk_sb(p, 24, 101) +
  wgk_sb(p, 25, 109) +
  wgk_sb(p, 26, 45) +
  wgk_sb(p, 27, 97) +
  wgk_sb(p, 28, 110) +
  wgk_sb(p, 29, 100) +
  wgk_sb(p, 30, 114) +
  wgk_sb(p, 31, 111) +
  wgk_sb(p, 32, 105) +
  wgk_sb(p, 33, 100) +
  wgk_sb(p, 34, 45) +
  wgk_sb(p, 35, 104) +
  wgk_sb(p, 36, 117) +
  wgk_sb(p, 37, 98) +
  wgk_sb(p, 38, 47) +
  wgk_sb(p, 39, 98) +
  wgk_sb(p, 40, 105) +
  wgk_sb(p, 41, 110) +
  wgk_sb(p, 42, 47) +
  wgk_sb(p, 43, 108) +
  wgk_sb(p, 44, 109) +
  wgk_sb(p, 45, 107) +
  wgk_sb(p, 46, 100) +
  wgk_sb(p, 47, 95) +
  wgk_sb(p, 48, 119) +
  wgk_sb(p, 49, 97) +
  wgk_sb(p, 50, 116) +
  wgk_sb(p, 51, 99) +
  wgk_sb(p, 52, 104) +
  wgk_sb(p, 53, 100) +
  wgk_sb(p, 54, 111) +
  wgk_sb(p, 55, 103) +
  wgk_sb(p, 56, 46) +
  wgk_sb(p, 57, 112) +
  wgk_sb(p, 58, 121) +
  wgk_sb(p, 59, 0) in
  59 + (_w & 0);

/// Write default path /var/lib/globalsystem-android-hub/metrics/lmkd_watchdog.json.
effect(fs_rw) fn wgk_write_default_lw_json(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 118) +
  wgk_sb(p, 2, 97) +
  wgk_sb(p, 3, 114) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 108) +
  wgk_sb(p, 6, 105) +
  wgk_sb(p, 7, 98) +
  wgk_sb(p, 8, 47) +
  wgk_sb(p, 9, 103) +
  wgk_sb(p, 10, 108) +
  wgk_sb(p, 11, 111) +
  wgk_sb(p, 12, 98) +
  wgk_sb(p, 13, 97) +
  wgk_sb(p, 14, 108) +
  wgk_sb(p, 15, 115) +
  wgk_sb(p, 16, 121) +
  wgk_sb(p, 17, 115) +
  wgk_sb(p, 18, 116) +
  wgk_sb(p, 19, 101) +
  wgk_sb(p, 20, 109) +
  wgk_sb(p, 21, 45) +
  wgk_sb(p, 22, 97) +
  wgk_sb(p, 23, 110) +
  wgk_sb(p, 24, 100) +
  wgk_sb(p, 25, 114) +
  wgk_sb(p, 26, 111) +
  wgk_sb(p, 27, 105) +
  wgk_sb(p, 28, 100) +
  wgk_sb(p, 29, 45) +
  wgk_sb(p, 30, 104) +
  wgk_sb(p, 31, 117) +
  wgk_sb(p, 32, 98) +
  wgk_sb(p, 33, 47) +
  wgk_sb(p, 34, 109) +
  wgk_sb(p, 35, 101) +
  wgk_sb(p, 36, 116) +
  wgk_sb(p, 37, 114) +
  wgk_sb(p, 38, 105) +
  wgk_sb(p, 39, 99) +
  wgk_sb(p, 40, 115) +
  wgk_sb(p, 41, 47) +
  wgk_sb(p, 42, 108) +
  wgk_sb(p, 43, 109) +
  wgk_sb(p, 44, 107) +
  wgk_sb(p, 45, 100) +
  wgk_sb(p, 46, 95) +
  wgk_sb(p, 47, 119) +
  wgk_sb(p, 48, 97) +
  wgk_sb(p, 49, 116) +
  wgk_sb(p, 50, 99) +
  wgk_sb(p, 51, 104) +
  wgk_sb(p, 52, 100) +
  wgk_sb(p, 53, 111) +
  wgk_sb(p, 54, 103) +
  wgk_sb(p, 55, 46) +
  wgk_sb(p, 56, 106) +
  wgk_sb(p, 57, 115) +
  wgk_sb(p, 58, 111) +
  wgk_sb(p, 59, 110) +
  wgk_sb(p, 60, 0) in
  60 + (_w & 0);

/// Write default path /var/lib/globalsystem-android-hub/metrics/lmkd_watchdog.prom.
effect(fs_rw) fn wgk_write_default_lw_prom(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 118) +
  wgk_sb(p, 2, 97) +
  wgk_sb(p, 3, 114) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 108) +
  wgk_sb(p, 6, 105) +
  wgk_sb(p, 7, 98) +
  wgk_sb(p, 8, 47) +
  wgk_sb(p, 9, 103) +
  wgk_sb(p, 10, 108) +
  wgk_sb(p, 11, 111) +
  wgk_sb(p, 12, 98) +
  wgk_sb(p, 13, 97) +
  wgk_sb(p, 14, 108) +
  wgk_sb(p, 15, 115) +
  wgk_sb(p, 16, 121) +
  wgk_sb(p, 17, 115) +
  wgk_sb(p, 18, 116) +
  wgk_sb(p, 19, 101) +
  wgk_sb(p, 20, 109) +
  wgk_sb(p, 21, 45) +
  wgk_sb(p, 22, 97) +
  wgk_sb(p, 23, 110) +
  wgk_sb(p, 24, 100) +
  wgk_sb(p, 25, 114) +
  wgk_sb(p, 26, 111) +
  wgk_sb(p, 27, 105) +
  wgk_sb(p, 28, 100) +
  wgk_sb(p, 29, 45) +
  wgk_sb(p, 30, 104) +
  wgk_sb(p, 31, 117) +
  wgk_sb(p, 32, 98) +
  wgk_sb(p, 33, 47) +
  wgk_sb(p, 34, 109) +
  wgk_sb(p, 35, 101) +
  wgk_sb(p, 36, 116) +
  wgk_sb(p, 37, 114) +
  wgk_sb(p, 38, 105) +
  wgk_sb(p, 39, 99) +
  wgk_sb(p, 40, 115) +
  wgk_sb(p, 41, 47) +
  wgk_sb(p, 42, 108) +
  wgk_sb(p, 43, 109) +
  wgk_sb(p, 44, 107) +
  wgk_sb(p, 45, 100) +
  wgk_sb(p, 46, 95) +
  wgk_sb(p, 47, 119) +
  wgk_sb(p, 48, 97) +
  wgk_sb(p, 49, 116) +
  wgk_sb(p, 50, 99) +
  wgk_sb(p, 51, 104) +
  wgk_sb(p, 52, 100) +
  wgk_sb(p, 53, 111) +
  wgk_sb(p, 54, 103) +
  wgk_sb(p, 55, 46) +
  wgk_sb(p, 56, 112) +
  wgk_sb(p, 57, 114) +
  wgk_sb(p, 58, 111) +
  wgk_sb(p, 59, 109) +
  wgk_sb(p, 60, 0) in
  60 + (_w & 0);

/// Self-test for --lmkd-watchdog-gate helpers (6/6).
effect(fs_rw) fn wgk_run_lw_selftest() -> int =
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
    let o = sys_write(2, "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_ir_check_head(jsonp, rbuf) in
    (c2 == 2) ? (
      let o = sys_write(2, "status=error reason=json_open_failed\n", 37) in
      sys_exit(2 + (o & 0))
    ) : (
      (c2 != 0) ? (
        let o = sys_write(2, "status=error reason=json_invalid\n", 33) in
        sys_exit(3 + (o & 0))
      ) : (
        let c3 = wgk_wf_check_iface(promp, rbuf) in
        (c3 != 0) ? (
          let o = sys_write(2, "status=error reason=prom_open_failed\n", 37) in
          sys_exit(2 + (o & 0))
        ) : (
          let o = sys_write(1, "status=ok executed=false reason=lmkd_watchdog_inputs_ready\n", 59) in
          sys_exit(0 + (o & 0))
        )
      )
    )
  );

/// Parse strict CLI flags for --lmkd-watchdog-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_lw_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let jsonp = b + 512 in
  let promp = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_lw_scr(scrp) in
  let _d1 = wgk_write_default_lw_json(jsonp) in
  let _d2 = wgk_write_default_lw_prom(promp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) + wgk_s32(st, 148, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1 && wgk_g32(st, 132) == 0) ? (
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
          (wgk_is_lw_prom_flag(i) == 1 && wgk_g32(st, 144) == 0 && i + 1 < ac) ? (
            let cp = wgk_copy_argv(promp, st, i + 1) in
            (cp > 0 && wgk_ub(promp, 0) == 47) ? (
              wgk_s32(st, 144, 1) + wgk_s32(st, 128, i + 2)
            ) : wgk_s32(st, 148, 1)
          ) : wgk_s32(st, 148, 1)
        )
      )
    )
  } in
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
fn wgk_is_mh_cfg_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 99 && (cli_argv_byte(idx, 3) & 255) == 111 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 102 && (cli_argv_byte(idx, 6) & 255) == 105 && (cli_argv_byte(idx, 7) & 255) == 103 && (cli_argv_byte(idx, 8) & 255) == 0) ? 1 : 0;

/// Match --upstream CLI flag.
fn wgk_is_mh_up_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 117 && (cli_argv_byte(idx, 3) & 255) == 112 && (cli_argv_byte(idx, 4) & 255) == 115 && (cli_argv_byte(idx, 5) & 255) == 116 && (cli_argv_byte(idx, 6) & 255) == 114 && (cli_argv_byte(idx, 7) & 255) == 101 && (cli_argv_byte(idx, 8) & 255) == 97 && (cli_argv_byte(idx, 9) & 255) == 109 && (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

/// Match --template CLI flag.
fn wgk_is_mh_tpl_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 116 && (cli_argv_byte(idx, 3) & 255) == 101 && (cli_argv_byte(idx, 4) & 255) == 109 && (cli_argv_byte(idx, 5) & 255) == 112 && (cli_argv_byte(idx, 6) & 255) == 108 && (cli_argv_byte(idx, 7) & 255) == 97 && (cli_argv_byte(idx, 8) & 255) == 116 && (cli_argv_byte(idx, 9) & 255) == 101 && (cli_argv_byte(idx, 10) & 255) == 0) ? 1 : 0;

/// Write default path /etc/mcp-webagents/edge-origin/nginx.conf.
effect(fs_rw) fn wgk_write_default_mh_cfg(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 101) +
  wgk_sb(p, 2, 116) +
  wgk_sb(p, 3, 99) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 109) +
  wgk_sb(p, 6, 99) +
  wgk_sb(p, 7, 112) +
  wgk_sb(p, 8, 45) +
  wgk_sb(p, 9, 119) +
  wgk_sb(p, 10, 101) +
  wgk_sb(p, 11, 98) +
  wgk_sb(p, 12, 97) +
  wgk_sb(p, 13, 103) +
  wgk_sb(p, 14, 101) +
  wgk_sb(p, 15, 110) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 115) +
  wgk_sb(p, 18, 47) +
  wgk_sb(p, 19, 101) +
  wgk_sb(p, 20, 100) +
  wgk_sb(p, 21, 103) +
  wgk_sb(p, 22, 101) +
  wgk_sb(p, 23, 45) +
  wgk_sb(p, 24, 111) +
  wgk_sb(p, 25, 114) +
  wgk_sb(p, 26, 105) +
  wgk_sb(p, 27, 103) +
  wgk_sb(p, 28, 105) +
  wgk_sb(p, 29, 110) +
  wgk_sb(p, 30, 47) +
  wgk_sb(p, 31, 110) +
  wgk_sb(p, 32, 103) +
  wgk_sb(p, 33, 105) +
  wgk_sb(p, 34, 110) +
  wgk_sb(p, 35, 120) +
  wgk_sb(p, 36, 46) +
  wgk_sb(p, 37, 99) +
  wgk_sb(p, 38, 111) +
  wgk_sb(p, 39, 110) +
  wgk_sb(p, 40, 102) +
  wgk_sb(p, 41, 0) in
  41 + (_w & 0);

/// Write default path /etc/mcp-webagents/edge-origin/upstream.conf.
effect(fs_rw) fn wgk_write_default_mh_up(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 101) +
  wgk_sb(p, 2, 116) +
  wgk_sb(p, 3, 99) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 109) +
  wgk_sb(p, 6, 99) +
  wgk_sb(p, 7, 112) +
  wgk_sb(p, 8, 45) +
  wgk_sb(p, 9, 119) +
  wgk_sb(p, 10, 101) +
  wgk_sb(p, 11, 98) +
  wgk_sb(p, 12, 97) +
  wgk_sb(p, 13, 103) +
  wgk_sb(p, 14, 101) +
  wgk_sb(p, 15, 110) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 115) +
  wgk_sb(p, 18, 47) +
  wgk_sb(p, 19, 101) +
  wgk_sb(p, 20, 100) +
  wgk_sb(p, 21, 103) +
  wgk_sb(p, 22, 101) +
  wgk_sb(p, 23, 45) +
  wgk_sb(p, 24, 111) +
  wgk_sb(p, 25, 114) +
  wgk_sb(p, 26, 105) +
  wgk_sb(p, 27, 103) +
  wgk_sb(p, 28, 105) +
  wgk_sb(p, 29, 110) +
  wgk_sb(p, 30, 47) +
  wgk_sb(p, 31, 117) +
  wgk_sb(p, 32, 112) +
  wgk_sb(p, 33, 115) +
  wgk_sb(p, 34, 116) +
  wgk_sb(p, 35, 114) +
  wgk_sb(p, 36, 101) +
  wgk_sb(p, 37, 97) +
  wgk_sb(p, 38, 109) +
  wgk_sb(p, 39, 46) +
  wgk_sb(p, 40, 99) +
  wgk_sb(p, 41, 111) +
  wgk_sb(p, 42, 110) +
  wgk_sb(p, 43, 102) +
  wgk_sb(p, 44, 0) in
  44 + (_w & 0);

/// Write default path /opt/mcp-webagents/current/deploy/nginx/mcp-webagents-upstream.conf.
effect(fs_rw) fn wgk_write_default_mh_tpl(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 111) +
  wgk_sb(p, 2, 112) +
  wgk_sb(p, 3, 116) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 109) +
  wgk_sb(p, 6, 99) +
  wgk_sb(p, 7, 112) +
  wgk_sb(p, 8, 45) +
  wgk_sb(p, 9, 119) +
  wgk_sb(p, 10, 101) +
  wgk_sb(p, 11, 98) +
  wgk_sb(p, 12, 97) +
  wgk_sb(p, 13, 103) +
  wgk_sb(p, 14, 101) +
  wgk_sb(p, 15, 110) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 115) +
  wgk_sb(p, 18, 47) +
  wgk_sb(p, 19, 99) +
  wgk_sb(p, 20, 117) +
  wgk_sb(p, 21, 114) +
  wgk_sb(p, 22, 114) +
  wgk_sb(p, 23, 101) +
  wgk_sb(p, 24, 110) +
  wgk_sb(p, 25, 116) +
  wgk_sb(p, 26, 47) +
  wgk_sb(p, 27, 100) +
  wgk_sb(p, 28, 101) +
  wgk_sb(p, 29, 112) +
  wgk_sb(p, 30, 108) +
  wgk_sb(p, 31, 111) +
  wgk_sb(p, 32, 121) +
  wgk_sb(p, 33, 47) +
  wgk_sb(p, 34, 110) +
  wgk_sb(p, 35, 103) +
  wgk_sb(p, 36, 105) +
  wgk_sb(p, 37, 110) +
  wgk_sb(p, 38, 120) +
  wgk_sb(p, 39, 47) +
  wgk_sb(p, 40, 109) +
  wgk_sb(p, 41, 99) +
  wgk_sb(p, 42, 112) +
  wgk_sb(p, 43, 45) +
  wgk_sb(p, 44, 119) +
  wgk_sb(p, 45, 101) +
  wgk_sb(p, 46, 98) +
  wgk_sb(p, 47, 97) +
  wgk_sb(p, 48, 103) +
  wgk_sb(p, 49, 101) +
  wgk_sb(p, 50, 110) +
  wgk_sb(p, 51, 116) +
  wgk_sb(p, 52, 115) +
  wgk_sb(p, 53, 45) +
  wgk_sb(p, 54, 117) +
  wgk_sb(p, 55, 112) +
  wgk_sb(p, 56, 115) +
  wgk_sb(p, 57, 116) +
  wgk_sb(p, 58, 114) +
  wgk_sb(p, 59, 101) +
  wgk_sb(p, 60, 97) +
  wgk_sb(p, 61, 109) +
  wgk_sb(p, 62, 46) +
  wgk_sb(p, 63, 99) +
  wgk_sb(p, 64, 111) +
  wgk_sb(p, 65, 110) +
  wgk_sb(p, 66, 102) +
  wgk_sb(p, 67, 0) in
  67 + (_w & 0);

/// Self-test for --mcp-hc-gate helpers (6/6).
effect(fs_rw) fn wgk_run_mh_selftest() -> int =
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
    let o = sys_write(2, "status=error reason=config_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(upp, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(2, "status=error reason=upstream_open_failed\n", 41) in
      sys_exit(2 + (o & 0))
    ) : (
      let c3 = wgk_wf_check_iface(tplp, rbuf) in
      (c3 != 0) ? (
        let o = sys_write(2, "status=error reason=template_open_failed\n", 41) in
        sys_exit(2 + (o & 0))
      ) : (
        let o = sys_write(1, "status=ok executed=false reason=mcp_hc_inputs_ready\n", 52) in
        sys_exit(0 + (o & 0))
      )
    )
  );

/// Parse strict CLI flags for --mcp-hc-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_mh_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let cfgp = b in
  let upp = b + 512 in
  let tplp = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_mh_cfg(cfgp) in
  let _d1 = wgk_write_default_mh_up(upp) in
  let _d2 = wgk_write_default_mh_tpl(tplp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) + wgk_s32(st, 148, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_mh_cfg_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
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
    )
  } in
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
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 115) +
  wgk_sb(p, 2, 114) +
  wgk_sb(p, 3, 118) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 112) +
  wgk_sb(p, 6, 114) +
  wgk_sb(p, 7, 111) +
  wgk_sb(p, 8, 106) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 99) +
  wgk_sb(p, 11, 116) +
  wgk_sb(p, 12, 115) +
  wgk_sb(p, 13, 47) +
  wgk_sb(p, 14, 109) +
  wgk_sb(p, 15, 101) +
  wgk_sb(p, 16, 120) +
  wgk_sb(p, 17, 99) +
  wgk_sb(p, 18, 47) +
  wgk_sb(p, 19, 116) +
  wgk_sb(p, 20, 111) +
  wgk_sb(p, 21, 111) +
  wgk_sb(p, 22, 108) +
  wgk_sb(p, 23, 115) +
  wgk_sb(p, 24, 47) +
  wgk_sb(p, 25, 98) +
  wgk_sb(p, 26, 114) +
  wgk_sb(p, 27, 111) +
  wgk_sb(p, 28, 119) +
  wgk_sb(p, 29, 115) +
  wgk_sb(p, 30, 101) +
  wgk_sb(p, 31, 114) +
  wgk_sb(p, 32, 95) +
  wgk_sb(p, 33, 105) +
  wgk_sb(p, 34, 100) +
  wgk_sb(p, 35, 108) +
  wgk_sb(p, 36, 101) +
  wgk_sb(p, 37, 95) +
  wgk_sb(p, 38, 112) +
  wgk_sb(p, 39, 97) +
  wgk_sb(p, 40, 114) +
  wgk_sb(p, 41, 107) +
  wgk_sb(p, 42, 46) +
  wgk_sb(p, 43, 112) +
  wgk_sb(p, 44, 121) +
  wgk_sb(p, 45, 0) in
  45 + (_w & 0);

/// Write default path /etc/systemd/system/mexc-browser.service.
effect(fs_rw) fn wgk_write_default_mp_unit(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 101) +
  wgk_sb(p, 2, 116) +
  wgk_sb(p, 3, 99) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 115) +
  wgk_sb(p, 6, 121) +
  wgk_sb(p, 7, 115) +
  wgk_sb(p, 8, 116) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 109) +
  wgk_sb(p, 11, 100) +
  wgk_sb(p, 12, 47) +
  wgk_sb(p, 13, 115) +
  wgk_sb(p, 14, 121) +
  wgk_sb(p, 15, 115) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 101) +
  wgk_sb(p, 18, 109) +
  wgk_sb(p, 19, 47) +
  wgk_sb(p, 20, 109) +
  wgk_sb(p, 21, 101) +
  wgk_sb(p, 22, 120) +
  wgk_sb(p, 23, 99) +
  wgk_sb(p, 24, 45) +
  wgk_sb(p, 25, 98) +
  wgk_sb(p, 26, 114) +
  wgk_sb(p, 27, 111) +
  wgk_sb(p, 28, 119) +
  wgk_sb(p, 29, 115) +
  wgk_sb(p, 30, 101) +
  wgk_sb(p, 31, 114) +
  wgk_sb(p, 32, 46) +
  wgk_sb(p, 33, 115) +
  wgk_sb(p, 34, 101) +
  wgk_sb(p, 35, 114) +
  wgk_sb(p, 36, 118) +
  wgk_sb(p, 37, 105) +
  wgk_sb(p, 38, 99) +
  wgk_sb(p, 39, 101) +
  wgk_sb(p, 40, 0) in
  40 + (_w & 0);

/// Self-test for --mexc-park-gate helpers (6/6).
effect(fs_rw) fn wgk_run_mp_selftest() -> int =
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
    let o = sys_write(2, "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_wf_check_iface(unitp, rbuf) in
    (c2 != 0) ? (
      let o = sys_write(2, "status=error reason=unit_open_failed\n", 37) in
      sys_exit(2 + (o & 0))
    ) : (
      let o = sys_write(1, "status=ok executed=false reason=mexc_park_inputs_ready\n", 55) in
      sys_exit(0 + (o & 0))
    )
  );

/// Parse strict CLI flags for --mexc-park-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_mp_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let unitp = b + 512 in
  let rbuf = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_mp_scr(scrp) in
  let _d1 = wgk_write_default_mp_unit(unitp) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 148, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1 && wgk_g32(st, 132) == 0) ? (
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
    )
  } in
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

/// Write default path /opt/server-guard/linux/spaceweb_recovery.py.
effect(fs_rw) fn wgk_write_default_sw_scr(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 111) +
  wgk_sb(p, 2, 112) +
  wgk_sb(p, 3, 116) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 115) +
  wgk_sb(p, 6, 101) +
  wgk_sb(p, 7, 114) +
  wgk_sb(p, 8, 118) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 114) +
  wgk_sb(p, 11, 45) +
  wgk_sb(p, 12, 103) +
  wgk_sb(p, 13, 117) +
  wgk_sb(p, 14, 97) +
  wgk_sb(p, 15, 114) +
  wgk_sb(p, 16, 100) +
  wgk_sb(p, 17, 47) +
  wgk_sb(p, 18, 108) +
  wgk_sb(p, 19, 105) +
  wgk_sb(p, 20, 110) +
  wgk_sb(p, 21, 117) +
  wgk_sb(p, 22, 120) +
  wgk_sb(p, 23, 47) +
  wgk_sb(p, 24, 115) +
  wgk_sb(p, 25, 112) +
  wgk_sb(p, 26, 97) +
  wgk_sb(p, 27, 99) +
  wgk_sb(p, 28, 101) +
  wgk_sb(p, 29, 119) +
  wgk_sb(p, 30, 101) +
  wgk_sb(p, 31, 98) +
  wgk_sb(p, 32, 95) +
  wgk_sb(p, 33, 114) +
  wgk_sb(p, 34, 101) +
  wgk_sb(p, 35, 99) +
  wgk_sb(p, 36, 111) +
  wgk_sb(p, 37, 118) +
  wgk_sb(p, 38, 101) +
  wgk_sb(p, 39, 114) +
  wgk_sb(p, 40, 121) +
  wgk_sb(p, 41, 46) +
  wgk_sb(p, 42, 112) +
  wgk_sb(p, 43, 121) +
  wgk_sb(p, 44, 0) in
  44 + (_w & 0);

/// Write default path /etc/server-guard/spaceweb-recovery-ru1.json.
effect(fs_rw) fn wgk_write_default_sw_ru1(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 101) +
  wgk_sb(p, 2, 116) +
  wgk_sb(p, 3, 99) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 115) +
  wgk_sb(p, 6, 101) +
  wgk_sb(p, 7, 114) +
  wgk_sb(p, 8, 118) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 114) +
  wgk_sb(p, 11, 45) +
  wgk_sb(p, 12, 103) +
  wgk_sb(p, 13, 117) +
  wgk_sb(p, 14, 97) +
  wgk_sb(p, 15, 114) +
  wgk_sb(p, 16, 100) +
  wgk_sb(p, 17, 47) +
  wgk_sb(p, 18, 115) +
  wgk_sb(p, 19, 112) +
  wgk_sb(p, 20, 97) +
  wgk_sb(p, 21, 99) +
  wgk_sb(p, 22, 101) +
  wgk_sb(p, 23, 119) +
  wgk_sb(p, 24, 101) +
  wgk_sb(p, 25, 98) +
  wgk_sb(p, 26, 45) +
  wgk_sb(p, 27, 114) +
  wgk_sb(p, 28, 101) +
  wgk_sb(p, 29, 99) +
  wgk_sb(p, 30, 111) +
  wgk_sb(p, 31, 118) +
  wgk_sb(p, 32, 101) +
  wgk_sb(p, 33, 114) +
  wgk_sb(p, 34, 121) +
  wgk_sb(p, 35, 45) +
  wgk_sb(p, 36, 114) +
  wgk_sb(p, 37, 117) +
  wgk_sb(p, 38, 49) +
  wgk_sb(p, 39, 46) +
  wgk_sb(p, 40, 106) +
  wgk_sb(p, 41, 115) +
  wgk_sb(p, 42, 111) +
  wgk_sb(p, 43, 110) +
  wgk_sb(p, 44, 0) in
  44 + (_w & 0);

/// Write default path /etc/server-guard/spaceweb-recovery-ru2.json.
effect(fs_rw) fn wgk_write_default_sw_ru2(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 101) +
  wgk_sb(p, 2, 116) +
  wgk_sb(p, 3, 99) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 115) +
  wgk_sb(p, 6, 101) +
  wgk_sb(p, 7, 114) +
  wgk_sb(p, 8, 118) +
  wgk_sb(p, 9, 101) +
  wgk_sb(p, 10, 114) +
  wgk_sb(p, 11, 45) +
  wgk_sb(p, 12, 103) +
  wgk_sb(p, 13, 117) +
  wgk_sb(p, 14, 97) +
  wgk_sb(p, 15, 114) +
  wgk_sb(p, 16, 100) +
  wgk_sb(p, 17, 47) +
  wgk_sb(p, 18, 115) +
  wgk_sb(p, 19, 112) +
  wgk_sb(p, 20, 97) +
  wgk_sb(p, 21, 99) +
  wgk_sb(p, 22, 101) +
  wgk_sb(p, 23, 119) +
  wgk_sb(p, 24, 101) +
  wgk_sb(p, 25, 98) +
  wgk_sb(p, 26, 45) +
  wgk_sb(p, 27, 114) +
  wgk_sb(p, 28, 101) +
  wgk_sb(p, 29, 99) +
  wgk_sb(p, 30, 111) +
  wgk_sb(p, 31, 118) +
  wgk_sb(p, 32, 101) +
  wgk_sb(p, 33, 114) +
  wgk_sb(p, 34, 121) +
  wgk_sb(p, 35, 45) +
  wgk_sb(p, 36, 114) +
  wgk_sb(p, 37, 117) +
  wgk_sb(p, 38, 50) +
  wgk_sb(p, 39, 46) +
  wgk_sb(p, 40, 106) +
  wgk_sb(p, 41, 115) +
  wgk_sb(p, 42, 111) +
  wgk_sb(p, 43, 110) +
  wgk_sb(p, 44, 0) in
  44 + (_w & 0);

/// Self-test for --spaceweb-rec-gate helpers (6/6).
effect(fs_rw) fn wgk_run_sw_selftest() -> int =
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
    let o = sys_write(2, "status=error reason=script_open_failed\n", 39) in
    sys_exit(2 + (o & 0))
  ) : (
    let c2 = wgk_ir_check_head(ru1p, rbuf) in
    (c2 == 2) ? (
      let o = sys_write(2, "status=error reason=ru1_cfg_open_failed\n", 40) in
      sys_exit(2 + (o & 0))
    ) : (
      (c2 != 0) ? (
        let o = sys_write(2, "status=error reason=ru1_cfg_invalid\n", 36) in
        sys_exit(3 + (o & 0))
      ) : (
        let c3 = wgk_ir_check_head(ru2p, rbuf) in
        (c3 == 2) ? (
          let o = sys_write(2, "status=error reason=ru2_cfg_open_failed\n", 40) in
          sys_exit(2 + (o & 0))
        ) : (
          (c3 != 0) ? (
            let o = sys_write(2, "status=error reason=ru2_cfg_invalid\n", 36) in
            sys_exit(3 + (o & 0))
          ) : (
            let o = sys_write(1, "status=ok executed=false reason=spaceweb_rec_inputs_ready\n", 58) in
            sys_exit(0 + (o & 0))
          )
        )
      )
    )
  );

/// Parse strict CLI flags for --spaceweb-rec-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_sw_gate(ac: int) -> int =
  let b = sys_mmap_rw(8192) in
  let scrp = b in
  let ru1p = b + 512 in
  let ru2p = b + 1024 in
  let rbuf = b + 2048 in
  let st = b + 4096 in
  let _d0 = wgk_write_default_sw_scr(scrp) in
  let _d1 = wgk_write_default_sw_ru1(ru1p) in
  let _d2 = wgk_write_default_sw_ru2(ru2p) in
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) + wgk_s32(st, 148, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 148) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1 && wgk_g32(st, 132) == 0) ? (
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
    )
  } in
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
fn wgk_is_mm_rt_flag(idx: int) -> int =
  ((cli_argv_byte(idx, 0) & 255) == 45 && (cli_argv_byte(idx, 1) & 255) == 45 && (cli_argv_byte(idx, 2) & 255) == 114 && (cli_argv_byte(idx, 3) & 255) == 117 && (cli_argv_byte(idx, 4) & 255) == 110 && (cli_argv_byte(idx, 5) & 255) == 116 && (cli_argv_byte(idx, 6) & 255) == 105 && (cli_argv_byte(idx, 7) & 255) == 109 && (cli_argv_byte(idx, 8) & 255) == 101 && (cli_argv_byte(idx, 9) & 255) == 45 && (cli_argv_byte(idx, 10) & 255) == 100 && (cli_argv_byte(idx, 11) & 255) == 105 && (cli_argv_byte(idx, 12) & 255) == 114 && (cli_argv_byte(idx, 13) & 255) == 0) ? 1 : 0;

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
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 97) +
  wgk_sb(p, 2, 48) +
  wgk_sb(p, 3, 47) +
  wgk_sb(p, 4, 117) +
  wgk_sb(p, 5, 115) +
  wgk_sb(p, 6, 114) +
  wgk_sb(p, 7, 47) +
  wgk_sb(p, 8, 112) +
  wgk_sb(p, 9, 114) +
  wgk_sb(p, 10, 111) +
  wgk_sb(p, 11, 106) +
  wgk_sb(p, 12, 101) +
  wgk_sb(p, 13, 99) +
  wgk_sb(p, 14, 116) +
  wgk_sb(p, 15, 115) +
  wgk_sb(p, 16, 47) +
  wgk_sb(p, 17, 109) +
  wgk_sb(p, 18, 99) +
  wgk_sb(p, 19, 112) +
  wgk_sb(p, 20, 95) +
  wgk_sb(p, 21, 119) +
  wgk_sb(p, 22, 101) +
  wgk_sb(p, 23, 98) +
  wgk_sb(p, 24, 97) +
  wgk_sb(p, 25, 103) +
  wgk_sb(p, 26, 101) +
  wgk_sb(p, 27, 110) +
  wgk_sb(p, 28, 116) +
  wgk_sb(p, 29, 115) +
  wgk_sb(p, 30, 47) +
  wgk_sb(p, 31, 114) +
  wgk_sb(p, 32, 117) +
  wgk_sb(p, 33, 110) +
  wgk_sb(p, 34, 116) +
  wgk_sb(p, 35, 105) +
  wgk_sb(p, 36, 109) +
  wgk_sb(p, 37, 101) +
  wgk_sb(p, 38, 0) in
  38 + (_w & 0);

/// Write default path /var/tmp/mcp-webagents/audit.
effect(fs_rw) fn wgk_write_default_mm_au(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 118) +
  wgk_sb(p, 2, 97) +
  wgk_sb(p, 3, 114) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 116) +
  wgk_sb(p, 6, 109) +
  wgk_sb(p, 7, 112) +
  wgk_sb(p, 8, 47) +
  wgk_sb(p, 9, 109) +
  wgk_sb(p, 10, 99) +
  wgk_sb(p, 11, 112) +
  wgk_sb(p, 12, 45) +
  wgk_sb(p, 13, 119) +
  wgk_sb(p, 14, 101) +
  wgk_sb(p, 15, 98) +
  wgk_sb(p, 16, 97) +
  wgk_sb(p, 17, 103) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 110) +
  wgk_sb(p, 20, 116) +
  wgk_sb(p, 21, 115) +
  wgk_sb(p, 22, 47) +
  wgk_sb(p, 23, 97) +
  wgk_sb(p, 24, 117) +
  wgk_sb(p, 25, 100) +
  wgk_sb(p, 26, 105) +
  wgk_sb(p, 27, 116) +
  wgk_sb(p, 28, 0) in
  28 + (_w & 0);

/// Write default path /run/mcp-webagents/hot-state.
effect(fs_rw) fn wgk_write_default_mm_hs(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 114) +
  wgk_sb(p, 2, 117) +
  wgk_sb(p, 3, 110) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 109) +
  wgk_sb(p, 6, 99) +
  wgk_sb(p, 7, 112) +
  wgk_sb(p, 8, 45) +
  wgk_sb(p, 9, 119) +
  wgk_sb(p, 10, 101) +
  wgk_sb(p, 11, 98) +
  wgk_sb(p, 12, 97) +
  wgk_sb(p, 13, 103) +
  wgk_sb(p, 14, 101) +
  wgk_sb(p, 15, 110) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 115) +
  wgk_sb(p, 18, 47) +
  wgk_sb(p, 19, 104) +
  wgk_sb(p, 20, 111) +
  wgk_sb(p, 21, 116) +
  wgk_sb(p, 22, 45) +
  wgk_sb(p, 23, 115) +
  wgk_sb(p, 24, 116) +
  wgk_sb(p, 25, 97) +
  wgk_sb(p, 26, 116) +
  wgk_sb(p, 27, 101) +
  wgk_sb(p, 28, 0) in
  28 + (_w & 0);

/// Write default path /var/tmp/mcp-webagents/state-index.
effect(fs_rw) fn wgk_write_default_mm_sq(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 118) +
  wgk_sb(p, 2, 97) +
  wgk_sb(p, 3, 114) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 116) +
  wgk_sb(p, 6, 109) +
  wgk_sb(p, 7, 112) +
  wgk_sb(p, 8, 47) +
  wgk_sb(p, 9, 109) +
  wgk_sb(p, 10, 99) +
  wgk_sb(p, 11, 112) +
  wgk_sb(p, 12, 45) +
  wgk_sb(p, 13, 119) +
  wgk_sb(p, 14, 101) +
  wgk_sb(p, 15, 98) +
  wgk_sb(p, 16, 97) +
  wgk_sb(p, 17, 103) +
  wgk_sb(p, 18, 101) +
  wgk_sb(p, 19, 110) +
  wgk_sb(p, 20, 116) +
  wgk_sb(p, 21, 115) +
  wgk_sb(p, 22, 47) +
  wgk_sb(p, 23, 115) +
  wgk_sb(p, 24, 116) +
  wgk_sb(p, 25, 97) +
  wgk_sb(p, 26, 116) +
  wgk_sb(p, 27, 101) +
  wgk_sb(p, 28, 45) +
  wgk_sb(p, 29, 105) +
  wgk_sb(p, 30, 110) +
  wgk_sb(p, 31, 100) +
  wgk_sb(p, 32, 101) +
  wgk_sb(p, 33, 120) +
  wgk_sb(p, 34, 0) in
  34 + (_w & 0);

/// Write default path /run/mcp-webagents/worker-metrics.
effect(fs_rw) fn wgk_write_default_mm_wm(p: int) -> int =
  let _w = wgk_sb(p, 0, 47) +
  wgk_sb(p, 1, 114) +
  wgk_sb(p, 2, 117) +
  wgk_sb(p, 3, 110) +
  wgk_sb(p, 4, 47) +
  wgk_sb(p, 5, 109) +
  wgk_sb(p, 6, 99) +
  wgk_sb(p, 7, 112) +
  wgk_sb(p, 8, 45) +
  wgk_sb(p, 9, 119) +
  wgk_sb(p, 10, 101) +
  wgk_sb(p, 11, 98) +
  wgk_sb(p, 12, 97) +
  wgk_sb(p, 13, 103) +
  wgk_sb(p, 14, 101) +
  wgk_sb(p, 15, 110) +
  wgk_sb(p, 16, 116) +
  wgk_sb(p, 17, 115) +
  wgk_sb(p, 18, 47) +
  wgk_sb(p, 19, 119) +
  wgk_sb(p, 20, 111) +
  wgk_sb(p, 21, 114) +
  wgk_sb(p, 22, 107) +
  wgk_sb(p, 23, 101) +
  wgk_sb(p, 24, 114) +
  wgk_sb(p, 25, 45) +
  wgk_sb(p, 26, 109) +
  wgk_sb(p, 27, 101) +
  wgk_sb(p, 28, 116) +
  wgk_sb(p, 29, 114) +
  wgk_sb(p, 30, 105) +
  wgk_sb(p, 31, 99) +
  wgk_sb(p, 32, 115) +
  wgk_sb(p, 33, 0) in
  33 + (_w & 0);

/// Verify path is an existing directory without following symlinks (O_RDONLY|O_DIRECTORY|O_NOFOLLOW).
effect(fs_rw) fn wgk_mm_check_dir(path: int) -> int =
  let fd = sys_openat(-100, path, 196608, 0) in
  (fd < 0) ? 2 : (
    let _c = sys_close(fd) in
    0 + (_c & 0)
  );

/// Run 6/6 deterministic self-tests for --mcp-maint-gate.
effect(fs_rw) fn wgk_run_mm_selftest() -> int =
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
  let _w = wgk_sb(p, 0, 47) + wgk_sb(p, 1, 110) + wgk_sb(p, 2, 111) + wgk_sb(p, 3, 110) + wgk_sb(p, 4, 101) + wgk_sb(p, 5, 45) + wgk_sb(p, 6, 109) + wgk_sb(p, 7, 109) + wgk_sb(p, 8, 0) in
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
    let o = sys_write(2, "status=error reason=runtime_dir_open_failed\n", 44) in
    sys_exit(2 + (o & 0))
  ) : (
    (wgk_mm_check_dir(aup) != 0) ? (
      let o = sys_write(2, "status=error reason=audit_dir_open_failed\n", 42) in
      sys_exit(2 + (o & 0))
    ) : (
      (wgk_mm_check_dir(hsp) != 0) ? (
        let o = sys_write(2, "status=error reason=hot_dir_open_failed\n", 40) in
        sys_exit(2 + (o & 0))
      ) : (
        (wgk_mm_check_dir(sqp) != 0) ? (
          let o = sys_write(2, "status=error reason=sqlite_dir_open_failed\n", 43) in
          sys_exit(2 + (o & 0))
        ) : (
          (wgk_mm_check_dir(wmp) != 0) ? (
            let o = sys_write(2, "status=error reason=metrics_dir_open_failed\n", 44) in
            sys_exit(2 + (o & 0))
          ) : (
            let o = sys_write(1, "status=ok executed=false reason=mcp_maint_inputs_ready\n", 55) in
            sys_exit(0 + (o & 0))
          )
        )
      )
    )
  );

/// Parse strict CLI flags for --mcp-maint-gate and dispatch read-only check.
effect(fs_rw) fn wgk_run_mm_gate(ac: int) -> int =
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
  let _i0 = wgk_s32(st, 128, 2) + wgk_s32(st, 132, 0) + wgk_s32(st, 136, 0) + wgk_s32(st, 140, 0) + wgk_s32(st, 144, 0) + wgk_s32(st, 148, 0) + wgk_s32(st, 152, 0) + wgk_s32(st, 156, 0) in
  let _wp = while (wgk_g32(st, 128) < ac && wgk_g32(st, 156) == 0) {
    let i = wgk_g32(st, 128) in
    (wgk_is_dry_run(i) == 1 && wgk_g32(st, 132) == 0) ? (
      wgk_s32(st, 132, 1) + wgk_s32(st, 128, i + 1)
    ) : (
      (wgk_is_mm_rt_flag(i) == 1 && wgk_g32(st, 136) == 0 && i + 1 < ac) ? (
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
    )
  } in
  let _dep = (_d0 + _d1 + _d2 + _d3 + _d4 + _i0 + _wp) & 0 in
  let bad = wgk_g32(st, 156) in
  (bad != 0) ? wgk_sg_bad_args() : wgk_mm_exec(rtp, aup, hsp, sqp, wmp + _dep);

effect(fs_rw) fn main() -> int =
  let ac = cli_argc() in
  (ac <= 1) ? wgk_run_selftest() :
  (wgk_is_help(1) == 1) ? (
    let o = sys_write(1, "usage: gs_wg_keepalive_check [--help|-h|--selftest|--stdin|--salvage-gate [--dry-run] [--dir <abs>]|--salvage-gate-selftest|--storage-convergence (--dry-run|--out-dir <dir>) [--check-dir <dir>]|--storage-convergence-selftest|--control-plane-gate [--dry-run] [--lease <abs>] [--slice-dir <abs>]|--control-plane-gate-selftest|--critical-watchdog-gate [--dry-run] [--config <abs>] [--runtime-dir <abs>]|--critical-watchdog-gate-selftest|--peer-guard-gate [--dry-run] [--inventory <abs>] [--state <abs>]|--peer-guard-gate-selftest|--fabric-audit-gate [--dry-run] [--topology <abs>] [--catalog <abs>] [--output <abs>]|--fabric-audit-gate-selftest|--cfvpn-publish-gate [--dry-run] [--host-file <abs>] [--endpoint <abs>]|--cfvpn-publish-gate-selftest|--mail-standby-gate [--dry-run] [--state-dir <abs>] [--status <abs>]|--mail-standby-gate-selftest|--peer-access-gate [--dry-run] [--inventory <abs>] [--state <abs>] [--access-state <abs>]|--peer-access-gate-selftest|--wg-fw-gate [--dry-run] [--if1 <abs>] [--if2 <abs>]|--wg-fw-gate-selftest|--ippool-rep-gate [--dry-run] [--topology <abs>] [--source <abs>] [--current <abs>]|--ippool-rep-gate-selftest|--anon-direct-gate [--dry-run] [--runtime-topology <abs>] [--health <abs>]|--anon-direct-gate-selftest|--prom-apt-gate [--dry-run] [--script <abs>] [--prom <abs>]|--prom-apt-gate-selftest|--prom-nvme-gate [--dry-run] [--script <abs>] [--prom <abs>]|--prom-nvme-gate-selftest|--emerg-ingress-gate [--dry-run] [--topology <abs>] [--server-cfg <abs>] [--sharelink <abs>] [--state <abs>]|--emerg-ingress-gate-selftest|--sess-cont-gate [--dry-run] [--script <abs>] [--report <abs>]|--sess-cont-gate-selftest|--docker-gc-gate [--dry-run] [--script <abs>] [--policy <abs>] [--wrapper <abs>]|--docker-gc-gate-selftest|--gc-auto-gate [--dry-run] [--script <abs>] [--policy <abs>] [--status <abs>]|--gc-auto-gate-selftest|--lmkd-watchdog-gate [--dry-run] [--script <abs>] [--json <abs>] [--prom <abs>]|--lmkd-watchdog-gate-selftest|--mcp-hc-gate [--dry-run] [--config <abs>] [--upstream <abs>] [--template <abs>]|--mcp-hc-gate-selftest|--mexc-park-gate [--dry-run] [--script <abs>] [--unit <abs>]|--mexc-park-gate-selftest|--spaceweb-rec-gate [--dry-run] [--script <abs>] [--ru1-cfg <abs>] [--ru2-cfg <abs>]|--spaceweb-rec-gate-selftest|--mcp-maint-gate [--dry-run] [--runtime-dir <abs>] [--audit-dir <abs>] [--hot-dir <abs>] [--sqlite-dir <abs>] [--metrics-dir <abs>]|--mcp-maint-gate-selftest]\n", 2432) in
    sys_exit(0 + (o & 0))
  ) :
  (ac == 2 && wgk_is_selftest(1) == 1) ? wgk_run_selftest() :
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
  wgk_emit_invalid();
