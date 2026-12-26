// Standalone Pure-GS Zero-Libc Redis Cluster CRC16-CCITT/XMODEM Slot Router & Redirect Guard
// Subsystem: selfhost-pure-gs/integrations/redis-cluster-pure-gs/redis_cluster_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
// Does not duplicate resp3-pure-gs/.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..1079] : Metadata & error codes
//     1024 = err_code (0=OK, 1=CROSSSLOT, 2=BAD_SLOT, 3=BAD_PORT, 4=MALFORMED,
//                      5=CTRL, 6=SSRF_LOOPBACK, 7=TOO_MANY_HOPS, 8=UNKNOWN_VERB)
//     1025 = crc16_val (0..65535)
//     1026 = slot_val (0..16383)
//     1027 = redir_kind (0=NONE, 1=MOVED, 2=ASK, 3=CLUSTERDOWN, 4=TRYAGAIN)
//     1028 = redir_slot
//     1029 = redir_port
//     1030 = pos / cur
//     1031 = aux1 (tag open / start)
//     1032 = aux2 (tag close / end)
//     1033 = aux3 (first key slot / space pos)
//     1034 = aux4 (colon pos / digits)
//     1035 = hops_cnt
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, slot_ok, redir_ok, abi_ver, magic)
//     magic = 1380142163 (0x52434C53 "RCLS"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(s, 0, 128), 1024, 56);

fn wb1(s:ints, off:int, c0:int) -> ints = w(s, off, c0 & 255);
fn wb4(s:ints, off:int, a:int, c1:int, c2:int, c3:int) -> ints =
  wb1(wb1(wb1(wb1(s, off, a), off+1, c1), off+2, c2), off+3, c3);
fn wb8(s:ints, off:int, a:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> ints =
  wb4(wb4(s, off, a, c1, c2, c3), off+4, c4, c5, c6, c7);

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

// ---------------------------------------------------------------------------
// 1. CRC16-CCITT/XMODEM (poly=0x1021, init=0) & Hash-Tag Slot Router
// ---------------------------------------------------------------------------
fn crc16_bit(crc:int) -> int =
  let c2 = (crc * 2) & 65535 in
  (crc & 32768) != 0 ? ((c2 ^ 4129) & 65535) : c2;

fn crc16_byte(crc:int, byte:int) -> int =
  let c0 = (crc ^ ((byte & 255) * 256)) & 65535 in
  crc16_bit(crc16_bit(crc16_bit(crc16_bit(crc16_bit(crc16_bit(crc16_bit(crc16_bit(c0))))))));

fn crc16_step(s:ints, i:int, end_off:int) -> ints =
  let pos = r(s, 1030) in
  pos >= end_off ? s :
  w(w(s, 1025, crc16_byte(r(s, 1025), b(s, pos))), 1030, pos + 1);

fn crc16_range(s:ints, start_off:int, end_off:int) -> ints =
  let s1 = iterate(crc16_step, 64, w(w(s, 1025, 0), 1030, start_off), end_off) in
  w(s1, 1026, r(s1, 1025) & 16383);

// Find first '{' (123) in [start_off, end_off) -> store idx+1 in 1031 (0=none)
fn find_lbrace_step(s:ints, i:int, end_off:int) -> ints =
  let pos = r(s, 1030) in
  (r(s, 1031) != 0 || pos >= end_off) ? s :
  b(s, pos) == 123 ? w(w(s, 1031, pos + 1), 1030, pos + 1) :
  w(s, 1030, pos + 1);

// Find first '}' (125) after open_pos -> store idx+1 in 1032 (0=none)
fn find_rbrace_step(s:ints, i:int, end_off:int) -> ints =
  let pos = r(s, 1030) in
  (r(s, 1032) != 0 || pos >= end_off) ? s :
  b(s, pos) == 125 ? w(w(s, 1032, pos + 1), 1030, pos + 1) :
  w(s, 1030, pos + 1);

fn key_slot(s:ints, start_off:int, end_off:int) -> ints =
  let s1 = iterate(find_lbrace_step, 64, w(w(w(s, 1031, 0), 1032, 0), 1030, start_off), end_off) in
  let l1 = r(s1, 1031) in
  l1 == 0 ? crc16_range(s1, start_off, end_off) :
  let s2 = iterate(find_rbrace_step, 64, w(s1, 1030, l1), end_off) in
  let r1 = r(s2, 1032) in
  (r1 == 0 || r1 - 1 == l1) ? crc16_range(s2, start_off, end_off) :
  crc16_range(s2, l1, r1 - 1);

// Multi-key CROSSSLOT check
fn crossslot_add_key(s:ints, start_off:int, end_off:int, is_first:int) -> ints =
  r(s, 1024) != 0 ? s :
  let s1 = key_slot(s, start_off, end_off) in
  is_first == 1 ? w(s1, 1033, r(s1, 1026)) :
  r(s1, 1026) == r(s1, 1033) ? s1 : set_err(s1, 1);

// ---------------------------------------------------------------------------
// 2. MOVED / ASK / CLUSTERDOWN / TRYAGAIN Redirect & SSRF Guard
// ---------------------------------------------------------------------------
fn ctrl_scan_step(s:ints, i:int, n:int) -> ints =
  (r(s, 1024) != 0 || i >= n) ? s :
  let c = b(s, i) in
  (c < 32 || c == 127) ? set_err(s, 5) : s;

fn match_moved(s:ints, n:int) -> int =
  (n >= 6 && b(s,0)==77 && b(s,1)==79 && b(s,2)==86 && b(s,3)==69 && b(s,4)==68 && b(s,5)==32) ? 1 : 0;

fn match_ask(s:ints, n:int) -> int =
  (n >= 4 && b(s,0)==65 && b(s,1)==83 && b(s,2)==75 && b(s,3)==32) ? 1 : 0;

fn match_clusterdown(s:ints, n:int) -> int =
  (n >= 11 && b(s,0)==67 && b(s,1)==76 && b(s,2)==85 && b(s,3)==83 && b(s,4)==84 &&
   b(s,5)==69 && b(s,6)==82 && b(s,7)==68 && b(s,8)==79 && b(s,9)==87 && b(s,10)==78) ? 1 : 0;

fn match_tryagain(s:ints, n:int) -> int =
  (n >= 8 && b(s,0)==84 && b(s,1)==82 && b(s,2)==89 && b(s,3)==65 &&
   b(s,4)==71 && b(s,5)==65 && b(s,6)==73 && b(s,7)==78) ? 1 : 0;

fn find_sp_step(s:ints, i:int, end_off:int) -> ints =
  let p = r(s, 1030) in
  (p < end_off && b(s, p) != 32) ? w(s, 1030, p + 1) : s;

fn find_colon_step(s:ints, i:int, end_off:int) -> ints =
  let p = r(s, 1030) in
  (p < end_off && b(s, p) != 58) ? w(s, 1030, p + 1) : s;

fn parse_uint_step(s:ints, i:int, end_off:int) -> ints =
  let p = r(s, 1030) in
  (r(s, 1024) != 0 || p >= end_off) ? s :
  let c = b(s, p) in
  is_digit(c) == 0 ? set_err(s, r(s, 1034)) :
  let v = (r(s, 1031) * 10) + (c - 48) in
  v > 100000 ? set_err(s, r(s, 1034)) :
  w(w(s, 1031, v), 1030, p + 1);

fn parse_uint_into(s:ints, start_off:int, end_off:int, err_code:int) -> ints =
  (start_off >= end_off || end_off - start_off > 6) ? set_err(s, err_code) :
  iterate(parse_uint_step, 8, w(w(w(s, 1030, start_off), 1031, 0), 1034, err_code), end_off);

fn is_loopback_host(s:ints, h0:int, h1:int) -> int =
  let hl = h1 - h0 in
  (hl == 9 && b(s,h0)==49 && b(s,h0+1)==50 && b(s,h0+2)==55 && b(s,h0+3)==46 &&
   b(s,h0+4)==48 && b(s,h0+5)==46 && b(s,h0+6)==48 && b(s,h0+7)==46 && b(s,h0+8)==49) ? 1 :
  (hl == 9 && b(s,h0)==108 && b(s,h0+1)==111 && b(s,h0+2)==99 && b(s,h0+3)==97 &&
   b(s,h0+4)==108 && b(s,h0+5)==104 && b(s,h0+6)==111 && b(s,h0+7)==115 && b(s,h0+8)==116) ? 1 : 0;

fn parse_redir_target(s:ints, pos0:int, n:int, strict:int) -> ints =
  let s1 = iterate(find_sp_step, 16, w(s, 1030, pos0), n) in
  let sp = r(s1, 1030) in
  sp >= n ? set_err(s1, 4) :
  let s2 = parse_uint_into(s1, pos0, sp, 2) in
  r(s2, 1024) != 0 ? s2 :
  let slot = r(s2, 1031) in
  slot >= 16384 ? set_err(s2, 2) :
  let s3 = w(s2, 1028, slot) in
  let h0 = sp + 1 in
  let s4 = iterate(find_colon_step, 32, w(s3, 1030, h0), n) in
  let cp = r(s4, 1030) in
  (cp <= h0 || cp + 1 >= n) ? set_err(s4, 4) :
  let s5 = (strict == 1 && is_loopback_host(s4, h0, cp) == 1) ? set_err(s4, 6) : s4 in
  r(s5, 1024) != 0 ? s5 :
  let s6 = parse_uint_into(s5, cp + 1, n, 3) in
  r(s6, 1024) != 0 ? s6 :
  let port = r(s6, 1031) in
  (port < 1 || port > 65535) ? set_err(s6, 3) :
  w(s6, 1029, port);

fn check_hops(s:ints, hops:int) -> ints =
  hops > 5 ? set_err(s, 7) : w(s, 1035, hops);

fn parse_redirect(s:ints, n:int, strict:int, hops:int) -> ints =
  let s0 = check_hops(s, hops) in
  r(s0, 1024) != 0 ? s0 :
  let s1 = iterate(ctrl_scan_step, 64, s0, n) in
  r(s1, 1024) != 0 ? s1 :
  match_moved(s1, n) == 1 ? parse_redir_target(w(s1, 1027, 1), 6, n, strict) :
  match_ask(s1, n) == 1 ? parse_redir_target(w(s1, 1027, 2), 4, n, strict) :
  match_clusterdown(s1, n) == 1 ? w(s1, 1027, 3) :
  match_tryagain(s1, n) == 1 ? w(s1, 1027, 4) :
  set_err(s1, 8);

// ---------------------------------------------------------------------------
// Assertion helpers
// ---------------------------------------------------------------------------
fn chk1(s:ints, idx:int, sl:int, e:int) -> ints =
  w(s, 7943 + idx, r(s, sl) == e ? 1 : 0);

fn chk2(s:ints, idx:int, s1:int, e1:int, s2:int, e2:int) -> ints =
  w(s, 7943 + idx, (r(s, s1) == e1 && r(s, s2) == e2) ? 1 : 0);

fn chk3(s:ints, idx:int, s1:int, e1:int, s2:int, e2:int, s3:int, e3:int) -> ints =
  w(s, 7943 + idx, (r(s, s1) == e1 && r(s, s2) == e2 && r(s, s3) == e3) ? 1 : 0);

// Checks 1..12: CRC16-CCITT/XMODEM & Hash-Tag Extraction
fn run_c1_c12(s:ints) -> ints =
  // 1: "123456789" -> crc=0x31C3 (12739), slot=12739
  let s1 = chk2(crc16_range(wb1(wb8(reset_state(s), 0, 49,50,51,52,53,54,55,56), 8, 57), 0, 9), 1, 1025, 12739, 1026, 12739) in
  // 2: "" -> crc=0, slot=0
  let s2 = chk2(crc16_range(reset_state(s1), 0, 0), 2, 1025, 0, 1026, 0) in
  // 3: "foo" -> crc=44950, slot=12182
  let s3 = chk2(crc16_range(wb4(reset_state(s2), 0, 102,111,111,0), 0, 3), 3, 1025, 44950, 1026, 12182) in
  // 4: "bar" -> crc=37829, slot=5061
  let s4 = chk2(crc16_range(wb4(reset_state(s3), 0, 98,97,114,0), 0, 3), 4, 1025, 37829, 1026, 5061) in
  // 5: "a" -> crc=31879, slot=15495
  let s5 = chk2(crc16_range(wb1(reset_state(s4), 0, 97), 0, 1), 5, 1025, 31879, 1026, 15495) in
  // 6: "user1000" -> slot=3443
  let s6 = chk1(key_slot(wb8(reset_state(s5), 0, 117,115,101,114,49,48,48,48), 0, 8), 6, 1026, 3443) in
  // 7: "{user1000}.a" (12) -> slot=3443
  let s7 = chk1(key_slot(wb4(wb8(reset_state(s6), 0, 123,117,115,101,114,49,48,48), 8, 48,125,46,97), 0, 12), 7, 1026, 3443) in
  // 8: "{user1000}.b" (12) -> slot=3443
  let s8 = chk1(key_slot(wb4(wb8(reset_state(s7), 0, 123,117,115,101,114,49,48,48), 8, 48,125,46,98), 0, 12), 8, 1026, 3443) in
  // 9: "foo{}{bar}" (10) -> empty {} hashes full key -> slot=8363
  let s9 = chk1(key_slot(wb4(wb8(reset_state(s8), 0, 102,111,111,123,125,123,98,97), 8, 114,125,0,0), 0, 10), 9, 1026, 8363) in
  // 10: "foo{{bar}}zap" (13) -> hashes "{bar" -> slot=4015
  let s10 = chk1(key_slot(wb8(wb8(reset_state(s9), 0, 102,111,111,123,123,98,97,114), 8, 125,125,122,97,112,0,0,0), 0, 13), 10, 1026, 4015) in
  // 11: "foo{bar}{zap}" (13) -> hashes "bar" -> slot=5061
  let s11 = chk1(key_slot(wb8(wb8(reset_state(s10), 0, 102,111,111,123,98,97,114,125), 8, 123,122,97,112,125,0,0,0), 0, 13), 11, 1026, 5061) in
  // 12: "{bar" (4) -> unclosed { hashes full key -> slot=4015
  chk1(key_slot(wb4(reset_state(s11), 0, 123,98,97,114), 0, 4), 12, 1026, 4015);

// Checks 13..20: Multi-key CROSSSLOT Guard
fn run_c13_c20(s:ints) -> ints =
  // 13: single key "foo" -> OK
  let s1 = chk1(crossslot_add_key(wb4(reset_state(s), 0, 102,111,111,0), 0, 3, 1), 13, 1024, 0) in
  // 14: "{a}:1" and "{a}:2" -> OK
  let s2 = chk1(crossslot_add_key(crossslot_add_key(
    wb8(wb4(reset_state(s1), 0, 123,97,125,58), 4, 49,123,97,125,58,50,0,0), 0, 5, 1), 5, 10, 0), 14, 1024, 0) in
  // 15: "foo" and "bar" -> CROSSSLOT (1)
  let s3 = chk1(crossslot_add_key(crossslot_add_key(
    wb8(reset_state(s2), 0, 102,111,111,98,97,114,0,0), 0, 3, 1), 3, 6, 0), 15, 1024, 1) in
  // 16: "foo{}{bar}" and "bar" -> CROSSSLOT (1)
  let s4 = chk1(crossslot_add_key(crossslot_add_key(
    wb8(wb8(reset_state(s3), 0, 102,111,111,123,125,123,98,97), 8, 114,125,98,97,114,0,0,0), 0, 10, 1), 10, 13, 0), 16, 1024, 1) in
  // 17: "{a}:1", "{a}:2", "{a}:3" -> OK
  let s5 = chk1(crossslot_add_key(crossslot_add_key(crossslot_add_key(
    wb8(wb8(reset_state(s4), 0, 123,97,125,49,123,97,125,50), 8, 123,97,125,51,0,0,0,0), 0, 4, 1), 4, 8, 0), 8, 12, 0), 17, 1024, 0) in
  // 18: "{a}:1", "{a}:2", "bar" -> CROSSSLOT (1)
  let s6 = chk1(crossslot_add_key(crossslot_add_key(crossslot_add_key(
    wb8(wb8(reset_state(s5), 0, 123,97,125,49,123,97,125,50), 8, 98,97,114,0,0,0,0,0), 0, 4, 1), 4, 8, 0), 8, 11, 0), 18, 1024, 1) in
  // 19: "foo{bar}{zap}" and "bar" -> SAME SLOT (5061) -> OK
  let s7 = chk1(crossslot_add_key(crossslot_add_key(
    wb8(wb8(reset_state(s6), 0, 102,111,111,123,98,97,114,125), 8, 123,122,97,112,125,98,97,114), 0, 13, 1), 13, 16, 0), 19, 1024, 0) in
  // 20: "{user1000}" and "user1000" -> SAME SLOT (3443) -> OK
  chk1(crossslot_add_key(crossslot_add_key(
    wb4(wb8(wb8(reset_state(s7), 0, 123,117,115,101,114,49,48,48), 8, 48,125,117,115,101,114,49,48), 16, 48,48,0,0), 0, 10, 1), 10, 18, 0), 20, 1024, 0);

// Checks 21..30: Valid MOVED/ASK/CLUSTERDOWN/TRYAGAIN
fn run_c21_c30(s:ints) -> ints =
  // 21: "MOVED 3999 10.0.0.1:6379" (24)
  let s1 = chk3(parse_redirect(
    wb8(wb8(wb8(reset_state(s), 0, 77,79,86,69,68,32,51,57), 8, 57,57,32,49,48,46,48,46), 16, 48,46,49,58,54,51,55,57), 24, 1, 0),
    21, 1027, 1, 1028, 3999, 1029, 6379) in
  // 22: "ASK 16383 10.0.0.2:7000" (23)
  let s2 = chk3(parse_redirect(
    wb8(wb8(wb8(reset_state(s1), 0, 65,83,75,32,49,54,51,56), 8, 51,32,49,48,46,48,46,48), 16, 46,50,58,55,48,48,48,0), 23, 1, 1),
    22, 1027, 2, 1028, 16383, 1029, 7000) in
  // 23: "MOVED 0 a.b:6380" (16)
  let s3 = chk3(parse_redirect(
    wb8(wb8(reset_state(s2), 0, 77,79,86,69,68,32,48,32), 8, 97,46,98,58,54,51,56,48), 16, 1, 0),
    23, 1027, 1, 1028, 0, 1029, 6380) in
  // 24: "CLUSTERDOWN x" (13)
  let s4 = chk2(parse_redirect(
    wb8(wb8(reset_state(s3), 0, 67,76,85,83,84,69,82,68), 8, 79,87,78,32,120,0,0,0), 13, 1, 0),
    24, 1024, 0, 1027, 3) in
  // 25: "TRYAGAIN ok" (11)
  let s5 = chk2(parse_redirect(
    wb4(wb8(reset_state(s4), 0, 84,82,89,65,71,65,73,78), 8, 32,111,107,0), 11, 1, 0),
    25, 1024, 0, 1027, 4) in
  // 26: hops=5 allowed
  let s6 = chk1(parse_redirect(
    wb8(wb8(reset_state(s5), 0, 77,79,86,69,68,32,48,32), 8, 97,46,98,58,54,51,56,48), 16, 1, 5),
    26, 1024, 0) in
  // 27: hops=6 rejected -> TOO_MANY_HOPS (7)
  let s7 = chk1(parse_redirect(
    wb8(wb8(reset_state(s6), 0, 77,79,86,69,68,32,48,32), 8, 97,46,98,58,54,51,56,48), 16, 1, 6),
    27, 1024, 7) in
  // 28: loopback allowed when strict=0 "MOVED 1 127.0.0.1:6379" (22)
  let s8 = chk2(parse_redirect(
    wb8(wb8(wb8(reset_state(s7), 0, 77,79,86,69,68,32,49,32), 8, 49,50,55,46,48,46,48,46), 16, 49,58,54,51,55,57,0,0), 22, 0, 0),
    28, 1024, 0, 1029, 6379) in
  // 29: "MOVED 1 127.0.0.1:6379" strict=1 -> SSRF_LOOPBACK (6)
  let s9 = chk1(parse_redirect(
    wb8(wb8(wb8(reset_state(s8), 0, 77,79,86,69,68,32,49,32), 8, 49,50,55,46,48,46,48,46), 16, 49,58,54,51,55,57,0,0), 22, 1, 0),
    29, 1024, 6) in
  // 30: "MOVED 1 localhost:6379" strict=1 -> SSRF_LOOPBACK (6)
  chk1(parse_redirect(
    wb8(wb8(wb8(reset_state(s9), 0, 77,79,86,69,68,32,49,32), 8, 108,111,99,97,108,104,111,115), 16, 116,58,54,51,55,57,0,0), 22, 1, 0),
    30, 1024, 6);

// Checks 31..40: Malformed / Injection / Bounds Rejections
fn run_c31_c40(s:ints) -> ints =
  // 31: slot 16384 -> BAD_SLOT (2)
  let s1 = chk1(parse_redirect(
    wb8(wb8(wb8(reset_state(s), 0, 77,79,86,69,68,32,49,54), 8, 51,56,52,32,97,58,54,51), 16, 55,57,0,0,0,0,0,0), 18, 1, 0),
    31, 1024, 2) in
  // 32: non-digit slot "MOVED x a:6379" -> BAD_SLOT (2)
  let s2 = chk1(parse_redirect(
    wb8(wb8(reset_state(s1), 0, 77,79,86,69,68,32,120,32), 8, 97,58,54,51,55,57,0,0), 14, 1, 0),
    32, 1024, 2) in
  // 33: port 0 "MOVED 1 a:0" -> BAD_PORT (3)
  let s3 = chk1(parse_redirect(
    wb4(wb8(reset_state(s2), 0, 77,79,86,69,68,32,49,32), 8, 97,58,48,0), 11, 1, 0),
    33, 1024, 3) in
  // 34: port 65536 "MOVED 1 a:65536" -> BAD_PORT (3)
  let s4 = chk1(parse_redirect(
    wb8(wb8(reset_state(s3), 0, 77,79,86,69,68,32,49,32), 8, 97,58,54,53,53,51,54,0), 15, 1, 0),
    34, 1024, 3) in
  // 35: missing colon "MOVED 1 a6379" -> MALFORMED (4)
  let s5 = chk1(parse_redirect(
    wb8(wb8(reset_state(s4), 0, 77,79,86,69,68,32,49,32), 8, 97,54,51,55,57,0,0,0), 13, 1, 0),
    35, 1024, 4) in
  // 36: empty host "MOVED 1 :6379" -> MALFORMED (4)
  let s6 = chk1(parse_redirect(
    wb8(wb8(reset_state(s5), 0, 77,79,86,69,68,32,49,32), 8, 58,54,51,55,57,0,0,0), 13, 1, 0),
    36, 1024, 4) in
  // 37: CRLF smuggling "MOVED 1 a:6\r\n" -> CTRL (5)
  let s7 = chk1(parse_redirect(
    wb8(wb8(reset_state(s6), 0, 77,79,86,69,68,32,49,32), 8, 97,58,54,13,10,0,0,0), 13, 1, 0),
    37, 1024, 5) in
  // 38: NUL smuggling "MOVED 1 a:6\0" -> CTRL (5)
  let s8 = chk1(parse_redirect(
    wb4(wb8(reset_state(s7), 0, 77,79,86,69,68,32,49,32), 8, 97,58,54,0), 12, 1, 0),
    38, 1024, 5) in
  // 39: unknown verb "ERR boom" -> UNKNOWN_VERB (8)
  let s9 = chk1(parse_redirect(wb8(reset_state(s8), 0, 69,82,82,32,98,111,111,109), 8, 1, 0), 39, 1024, 8) in
  // 40: port 65535 max valid "ASK 10 b:65535" -> OK
  chk3(parse_redirect(
    wb8(wb8(reset_state(s9), 0, 65,83,75,32,49,48,32,98), 8, 58,54,53,53,51,53,0,0), 14, 1, 0),
    40, 1024, 0, 1028, 10, 1029, 65535);

fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1380142163);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c31_c40(run_c21_c30(run_c13_c20(run_c1_c12(zero_range(s, 7936, 48))))), 0));
