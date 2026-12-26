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

effect(fs_rw) fn main() -> int =
  let ac = cli_argc() in
  (ac <= 1) ? wgk_run_selftest() :
  (wgk_is_help(1) == 1) ? (
    let o = sys_write(1, "usage: gs_wg_keepalive_check [--help|-h|--selftest|--stdin]\n", 60) in
    sys_exit(0 + (o & 0))
  ) :
  (ac == 2 && wgk_is_selftest(1) == 1) ? wgk_run_selftest() :
  (ac == 2 && wgk_is_stdin(1) == 1) ? wgk_run_stdin() :
  wgk_emit_invalid();
