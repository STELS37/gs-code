// Pure-GS W1 multi-mode CLI: batch28/gs_greenchat_mjs_geo_region.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch28/gs_greenchat_mjs_geo_region.c
// Modes:
//   --selftest                 -> exit 0 if 7/7 checks pass (else 1)
//   --parse-v4 <ip>            -> exit 1=valid IPv4, 0=invalid
//   --match-v4 <ip> <n> <bits> -> exit 1=CIDR match, 0=no match
//   invalid argc/mode          -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ws(b:int) -> int = (b == 32 || b == 9 || b == 13 || b == 10) ? 1 : 0;
fn to_lower(b:int) -> int = (b >= 65 && b <= 90) ? b + 32 : b;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_parse_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 112) == 1 &&
  eq_b(ai, 3, 97) == 1 && eq_b(ai, 4, 114) == 1 && eq_b(ai, 5, 115) == 1 &&
  eq_b(ai, 6, 101) == 1 && eq_b(ai, 7, 45) == 1 && eq_b(ai, 8, 118) == 1 &&
  eq_b(ai, 9, 52) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_match_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 109) == 1 &&
  eq_b(ai, 3, 97) == 1 && eq_b(ai, 4, 116) == 1 && eq_b(ai, 5, 99) == 1 &&
  eq_b(ai, 6, 104) == 1 && eq_b(ai, 7, 45) == 1 && eq_b(ai, 8, 118) == 1 &&
  eq_b(ai, 9, 52) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn skip_ws(ai:int, i:int) -> int =
  is_ws(cli_argv_byte(ai, i)) == 1 ? i + 1 : i;

fn skip_v4_pfx(ai:int, i:int) -> int =
  (cli_argv_byte(ai, i) == 58 && cli_argv_byte(ai, i + 1) == 58 &&
   to_lower(cli_argv_byte(ai, i + 2)) == 102 && to_lower(cli_argv_byte(ai, i + 3)) == 102 &&
   to_lower(cli_argv_byte(ai, i + 4)) == 102 && to_lower(cli_argv_byte(ai, i + 5)) == 102 &&
   cli_argv_byte(ai, i + 6) == 58) ? i + 7 : i;

// Parse octet starting at (ai, p); returns value 0..255 or -1 on error
fn oct_val(ai:int, p:int) -> int =
  let b0 = cli_argv_byte(ai, p) in
  let b1 = cli_argv_byte(ai, p + 1) in
  let b2 = cli_argv_byte(ai, p + 2) in
  is_dig(b0) == 0 ? -1 :
  (b0 == 48 && is_dig(b1) == 1) ? -1 :
  is_dig(b1) == 0 ? (b0 - 48) :
  let v1 = (b0 - 48) * 10 + (b1 - 48) in
  is_dig(b2) == 0 ? v1 :
  let v2 = v1 * 10 + (b2 - 48) in
  v2 > 255 ? -1 : v2;

fn oct_len(ai:int, p:int) -> int =
  is_dig(cli_argv_byte(ai, p)) == 0 ? 0 :
  is_dig(cli_argv_byte(ai, p + 1)) == 0 ? 1 :
  is_dig(cli_argv_byte(ai, p + 2)) == 0 ? 2 : 3;

// Returns packed uint32 IPv4 value (>=0) or -1 if invalid
fn parse_ipv4(ai:int) -> int =
  let s0 = skip_ws(ai, skip_ws(ai, 0)) in
  let s = skip_v4_pfx(ai, s0) in
  let o0 = oct_val(ai, s) in
  let p0 = s + oct_len(ai, s) in
  (o0 < 0 || cli_argv_byte(ai, p0) != 46) ? -1 :
  let o1 = oct_val(ai, p0 + 1) in
  let p1 = p0 + 1 + oct_len(ai, p0 + 1) in
  (o1 < 0 || cli_argv_byte(ai, p1) != 46) ? -1 :
  let o2 = oct_val(ai, p1 + 1) in
  let p2 = p1 + 1 + oct_len(ai, p1 + 1) in
  (o2 < 0 || cli_argv_byte(ai, p2) != 46) ? -1 :
  let o3 = oct_val(ai, p2 + 1) in
  let p3 = p2 + 1 + oct_len(ai, p2 + 1) in
  let eb = cli_argv_byte(ai, p3) in
  (o3 < 0 || (eb != 0 && eb != 37 && is_ws(eb) == 0)) ? -1 :
  o0 * 16777216 + o1 * 65536 + o2 * 256 + o3;

fn parse_u32_10(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  let c7 = cli_argv_byte(ai, 7) in
  let c8 = cli_argv_byte(ai, 8) in
  let c9 = cli_argv_byte(ai, 9) in
  is_dig(c0) == 0 ? -1 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_dig(c1) == 0 ? -1 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_dig(c2) == 0 ? -1 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_dig(c3) == 0 ? -1 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_dig(c4) == 0 ? -1 :
  let v4 = v3 * 10 + (c4 - 48) in
  c5 == 0 ? v4 : (is_dig(c5) == 0 ? -1 :
  let v5 = v4 * 10 + (c5 - 48) in
  c6 == 0 ? v5 : (is_dig(c6) == 0 ? -1 :
  let v6 = v5 * 10 + (c6 - 48) in
  c7 == 0 ? v6 : (is_dig(c7) == 0 ? -1 :
  let v7 = v6 * 10 + (c7 - 48) in
  c8 == 0 ? v7 : (is_dig(c8) == 0 ? -1 :
  let v8 = v7 * 10 + (c8 - 48) in
  c9 == 0 ? v8 : (is_dig(c9) == 0 ? -1 : v8 * 10 + (c9 - 48))))))))));

fn pow2_shift(bits:int) -> int =
  let s = 32 - bits in
  s >= 32 ? 0 :
  s == 24 ? 16777216 :
  s == 20 ? 1048576 :
  s == 16 ? 65536 :
  s == 12 ? 4096 :
  s == 8 ? 256 :
  s == 0 ? 1 :
  s == 28 ? 268435456 : 1;

fn match_v4(ip:int, net:int, bits:int) -> int =
  (ip < 0 || net < 0 || bits < 0 || bits > 32) ? 0 :
  bits == 0 ? 1 :
  bits == 32 ? (ip == net ? 1 : 0) :
  let d = pow2_shift(bits) in
  (d > 0 && (ip / d) == (net / d)) ? 1 : 0;

fn run_selftest(x:int) -> int =
  let ip1 = 5 * 16777216 + 31 * 65536 + 255 * 256 + 255 in
  let ip2 = 5 * 16777216 + 32 * 65536 in
  let net = 5 * 16777216 + 16 * 65536 in
  let c1 = match_v4(ip1, net, 12) == 1 ? 1 : 0 in
  let c2 = match_v4(ip2, net, 12) == 0 ? 1 : 0 in
  let c3 = match_v4(ip1, net, 0) == 1 ? 1 : 0 in
  let c4 = match_v4(net, net, 32) == 1 ? 1 : 0 in
  c1 + c2 + c3 + c4 == 4 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let pf = ac == 3 ? is_parse_flag(1) : 0 in
  let mf = ac == 5 ? is_match_flag(1) : 0 in
  let ip = (pf == 1 || mf == 1) ? parse_ipv4(2) : -1 in
  let net = mf == 1 ? parse_u32_10(3) : -1 in
  let bits = mf == 1 ? parse_u32_10(4) : -1 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (pf == 1 ? (ip >= 0 ? 1 : 0) :
    (mf == 1 ? match_v4(ip, net, bits) : 2))));
