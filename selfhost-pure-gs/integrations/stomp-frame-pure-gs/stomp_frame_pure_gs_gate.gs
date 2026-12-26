// stomp_frame_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc STOMP 1.2 wire protocol & security guard gate.
// Single flat finite-state machine over bytes (ZERO nested iterate, strict linear s:ints,
// no recursion, no linear binding reuse, no bit-31 signed shifts).
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..511]      : frame byte buffer (1 byte per cell, 0..255)
//   s[1024..1047]  : FSM registers:
//     1024=err, 1025=state(0=cmd,1=cmd_cr,2=hdr_sol,3=hdr_end_cr,4=key,5=val,6=val_cr,7=body),
//     1026=cmd_id, 1027=len, 1028=eol_mode(0=unset,1=LF,2=CRLF), 1029=hdr_cnt,
//     1030=has_cl, 1031=cl_val, 1032=has_dest, 1033=key_hash, 1034=key_len,
//     1035=esc_next, 1036=cur_is_cl, 1037=cur_is_dest, 1038=cur_cl_val,
//     1039=cur_cl_len, 1040=body_start, 1041=seen_hdr_end, 1042=key_start
//   s[1100..1131]  : seen header key hashes (up to 32)
//   s[7936..7943]  : Summary (overall_ok, passed, total, last_fail,
//                    cmd_ok, hdr_ok, body_ok, magic)
//                    magic = 1398034256 (0x53544D50 "STMP")
//   s[7944..7985]  : Per-check PASS(1)/FAIL(0) flags for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);
fn reset_io(s:ints) -> ints =
  zero_range(zero_range(zero_range(s, 0, 256), 1024, 24), 1100, 32);

fn chk(s:ints, idx:int, reg:int, expected:int) -> ints =
  w(s, 7943 + idx, r(s, reg) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// 1. Command & header-name matchers (pure read-only, zero iterate)
// ---------------------------------------------------------------------------
fn eq3(s:ints, o:int, a:int, b:int, c:int) -> int =
  (r(s, o) == a && r(s, o + 1) == b && r(s, o + 2) == c) ? 1 : 0;

fn eq4(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (eq3(s, o, a, b, c) == 1 && r(s, o + 3) == d) ? 1 : 0;

fn eq5(s:ints, o:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (eq4(s, o, a, b, c, d) == 1 && r(s, o + 4) == e) ? 1 : 0;

fn match_cmd_len5(s:ints) -> int =
  eq5(s, 0, 83, 84, 79, 77, 80) == 1 ? 2 :
  eq5(s, 0, 66, 69, 71, 73, 78) == 1 ? 8 :
  eq5(s, 0, 65, 66, 79, 82, 84) == 1 ? 10 :
  eq5(s, 0, 69, 82, 82, 79, 82) == 1 ? 15 : 0;

fn match_cmd_len7(s:ints) -> int =
  (eq4(s, 0, 67, 79, 78, 78) == 1 && eq3(s, 4, 69, 67, 84) == 1) ? 1 :
  (eq4(s, 0, 77, 69, 83, 83) == 1 && eq3(s, 4, 65, 71, 69) == 1) ? 13 :
  (eq4(s, 0, 82, 69, 67, 69) == 1 && eq3(s, 4, 73, 80, 84) == 1) ? 14 : 0;

fn match_cmd_len9(s:ints) -> int =
  (eq4(s, 0, 83, 85, 66, 83) == 1 && eq5(s, 4, 67, 82, 73, 66, 69) == 1) ? 4 :
  (eq4(s, 0, 67, 79, 78, 78) == 1 && eq5(s, 4, 69, 67, 84, 69, 68) == 1) ? 12 : 0;

fn match_cmd(s:ints, n:int) -> int =
  n == 3 ? (eq3(s, 0, 65, 67, 75) == 1 ? 6 : 0) :
  n == 4 ? (eq4(s, 0, 83, 69, 78, 68) == 1 ? 3 : eq4(s, 0, 78, 65, 67, 75) == 1 ? 7 : 0) :
  n == 5 ? match_cmd_len5(s) :
  n == 6 ? (eq3(s, 0, 67, 79, 77) == 1 && eq3(s, 3, 77, 73, 84) == 1 ? 9 : 0) :
  n == 7 ? match_cmd_len7(s) :
  n == 9 ? match_cmd_len9(s) :
  n == 10 ? (eq5(s, 0, 68, 73, 83, 67, 79) == 1 && eq5(s, 5, 78, 78, 69, 67, 84) == 1 ? 11 : 0) :
  n == 11 ? (eq5(s, 0, 85, 78, 83, 85, 66) == 1 && eq5(s, 5, 83, 67, 82, 73, 66) == 1 && r(s, 10) == 69 ? 5 : 0) :
  0;

fn is_cl_key(s:ints, st:int, kl:int) -> int =
  kl != 14 ? 0 :
  (eq5(s, st, 99, 111, 110, 116, 101) == 1 &&
   eq5(s, st + 5, 110, 116, 45, 108, 101) == 1 &&
   eq4(s, st + 10, 110, 103, 116, 104) == 1) ? 1 : 0;

fn is_dest_key(s:ints, st:int, kl:int) -> int =
  kl != 11 ? 0 :
  (eq5(s, st, 100, 101, 115, 116, 105) == 1 &&
   eq5(s, st + 5, 110, 97, 116, 105, 111) == 1 &&
   r(s, st + 10) == 110) ? 1 : 0;

fn escape_valid(b:int) -> int =
  (b == 114 || b == 110 || b == 99 || b == 92) ? 1 : 0;

// Unrolled duplicate hash check (up to 32 entries, zero iterate!)
fn dup_hit_4(s:ints, base:int, h:int, cnt:int) -> int =
  (base < cnt && r(s, 1100 + base) == h) ? 1 :
  (base + 1 < cnt && r(s, 1101 + base) == h) ? 1 :
  (base + 2 < cnt && r(s, 1102 + base) == h) ? 1 :
  (base + 3 < cnt && r(s, 1103 + base) == h) ? 1 : 0;

fn dup_hit(s:ints, h:int, cnt:int) -> int =
  (dup_hit_4(s, 0, h, cnt) == 1 || dup_hit_4(s, 4, h, cnt) == 1 ||
   dup_hit_4(s, 8, h, cnt) == 1 || dup_hit_4(s, 12, h, cnt) == 1 ||
   dup_hit_4(s, 16, h, cnt) == 1 || dup_hit_4(s, 20, h, cnt) == 1 ||
   dup_hit_4(s, 24, h, cnt) == 1 || dup_hit_4(s, 28, h, cnt) == 1) ? 1 : 0;

// ---------------------------------------------------------------------------
// 2. Single flat byte-by-byte FSM (ZERO nested iterate)
// ---------------------------------------------------------------------------
fn finish_cmd(s:ints, cmd_len:int, eol:int, next_state:int) -> ints =
  let cid = match_cmd(s, cmd_len) in
  cid == 0 ? w(s, 1024, 2) :
  w(w(w(s, 1026, cid), 1028, eol), 1025, next_state);

fn finish_hdr_val(s:ints) -> ints =
  r(s, 1035) == 1 ? w(s, 1024, 9) :
  let is_cl = r(s, 1036) in
  (is_cl == 1 && r(s, 1039) == 0) ? w(s, 1024, 11) :
  let s1 = is_cl == 1 ? w(w(s, 1030, 1), 1031, r(s, 1038)) : s in
  w(s1, 1025, 2);

fn finish_key_colon(s:ints) -> ints =
  r(s, 1035) == 1 ? w(s, 1024, 9) :
  let kl = r(s, 1034) in
  kl == 0 ? w(s, 1024, 7) :
  let cnt = r(s, 1029) in
  cnt >= 32 ? w(s, 1024, 4) :
  let h = r(s, 1033) in
  dup_hit(s, h, cnt) == 1 ? w(s, 1024, 10) :
  let kst = r(s, 1042) in
  let is_cl = is_cl_key(s, kst, kl) in
  let is_dest = is_dest_key(s, kst, kl) in
  let s1 = w(w(s, 1100 + cnt, h), 1029, cnt + 1) in
  let s2 = is_dest == 1 ? w(s1, 1032, 1) : s1 in
  w(w(w(w(w(s2, 1036, is_cl), 1037, is_dest), 1038, 0), 1039, 0), 1025, 5);

fn step_cmd(s:ints, i:int, b:int) -> ints =
  b == 10 ? (i == 0 ? w(s, 1024, 3) : finish_cmd(s, i, 1, 2)) :
  b == 13 ? (i == 0 ? w(s, 1024, 3) : finish_cmd(s, i, 2, 1)) :
  s;

fn step_hdr_sol(s:ints, i:int, b:int) -> ints =
  let em = r(s, 1028) in
  b == 10 ? (em == 2 ? w(s, 1024, 5) : w(w(w(s, 1025, 7), 1040, i + 1), 1041, 1)) :
  b == 13 ? (em == 1 ? w(s, 1024, 5) : w(s, 1025, 3)) :
  b == 0 ? w(s, 1024, 5) :
  b == 58 ? w(s, 1024, 7) :
  (b < 32 || b == 127) ? w(s, 1024, 8) :
  r(s, 1029) >= 32 ? w(s, 1024, 4) :
  let esc = b == 92 ? 1 : 0 in
  w(w(w(w(w(s, 1025, 4), 1042, i), 1034, 1), 1033, ((7 * 31) + b) & 1073741823), 1035, esc);

fn step_key(s:ints, i:int, b:int) -> ints =
  r(s, 1035) == 1 ?
    (escape_valid(b) == 0 ? w(s, 1024, 9) :
     w(w(w(s, 1035, 0), 1034, r(s, 1034) + 1), 1033, ((r(s, 1033) * 31) + b) & 1073741823)) :
  b == 58 ? finish_key_colon(s) :
  (b == 10 || b == 13) ? w(s, 1024, 6) :
  (b < 32 || b == 127) ? w(s, 1024, 8) :
  let esc = b == 92 ? 1 : 0 in
  w(w(w(s, 1035, esc), 1034, r(s, 1034) + 1), 1033, ((r(s, 1033) * 31) + b) & 1073741823);

fn step_val(s:ints, i:int, b:int) -> ints =
  let em = r(s, 1028) in
  b == 10 ? (em == 2 ? w(s, 1024, 5) : finish_hdr_val(s)) :
  b == 13 ? (em == 1 ? w(s, 1024, 5) : (r(s, 1035) == 1 ? w(s, 1024, 9) : w(s, 1025, 6))) :
  r(s, 1035) == 1 ? (escape_valid(b) == 0 ? w(s, 1024, 9) : w(s, 1035, 0)) :
  (b < 32 || b == 127) ? w(s, 1024, 8) :
  b == 92 ? (r(s, 1036) == 1 ? w(s, 1024, 11) : w(s, 1035, 1)) :
  r(s, 1036) == 0 ? s :
  (b < 48 || b > 57) ? w(s, 1024, 11) :
  let nv = (r(s, 1038) * 10) + (b - 48) in
  nv > 65536 ? w(s, 1024, 12) :
  w(w(s, 1038, nv), 1039, r(s, 1039) + 1);

fn step_body(s:ints, i:int, b:int) -> ints =
  let len = r(s, 1027) in
  i == len - 1 ? s :
  (r(s, 1030) == 0 && b == 0) ? w(s, 1024, 16) : s;

fn stomp_byte_step(s:ints, i:int, dummy:int) -> ints =
  r(s, 1024) != 0 ? s :
  let st = r(s, 1025) in
  let b = r(s, i) in
  st == 0 ? step_cmd(s, i, b) :
  st == 1 ? (b == 10 ? w(s, 1025, 2) : w(s, 1024, 3)) :
  st == 2 ? step_hdr_sol(s, i, b) :
  st == 3 ? (b == 10 ? w(w(w(s, 1025, 7), 1040, i + 1), 1041, 1) : w(s, 1024, 5)) :
  st == 4 ? step_key(s, i, b) :
  st == 5 ? step_val(s, i, b) :
  st == 6 ? (b == 10 ? finish_hdr_val(s) : w(s, 1024, 5)) :
  step_body(s, i, b);

fn validate_stomp(s:ints, len:int) -> ints =
  len < 5 ? w(s, 1024, 1) :
  let s0 = w(w(w(w(w(w(s, 1024, 0), 1025, 0), 1026, 0), 1027, len), 1028, 0), 1029, 0) in
  let s1 = w(w(w(w(w(w(s0, 1030, 0), 1031, 0), 1032, 0), 1035, 0), 1040, 0), 1041, 0) in
  let s2 = iterate(stomp_byte_step, len, s1, 0) in
  r(s2, 1024) != 0 ? s2 :
  r(s2, 1026) == 0 ? w(s2, 1024, 3) :
  r(s2, 1041) == 0 ? w(s2, 1024, 5) :
  ((r(s2, 1026) == 3 || r(s2, 1026) == 4) && r(s2, 1032) == 0) ? w(s2, 1024, 13) :
  r(s2, len - 1) != 0 ? w(s2, 1024, 14) :
  let blen = len - r(s2, 1040) - 1 in
  blen < 0 ? w(s2, 1024, 14) :
  r(s2, 1030) == 1 ? (blen != r(s2, 1031) ? w(s2, 1024, 15) : w(s2, 1024, 0)) :
  w(s2, 1024, 0);

// ---------------------------------------------------------------------------
// 3. Compact Frame Builders
// ---------------------------------------------------------------------------
fn mk_ack(s:ints) -> ints =
  w(w(w(w(w(reset_io(s), 0, 65), 1, 67), 2, 75), 3, 10), 4, 10);

fn mk_ack_crlf(s:ints) -> ints =
  w(w(w(w(w(w(w(reset_io(s), 0, 65), 1, 67), 2, 75), 3, 13), 4, 10), 5, 13), 6, 10);

fn mk_send_pre(s:ints) -> ints =
  w(w(w(w(w(reset_io(s), 0, 83), 1, 69), 2, 78), 3, 68), 4, 10);

fn put_kv(s:ints, o:int, k:int, v:int) -> ints =
  w(w(w(w(s, o, k), o + 1, 58), o + 2, v), o + 3, 10);

fn put_dest(s:ints, o:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    o, 100), o+1, 101), o+2, 115), o+3, 116), o+4, 105),
    o+5, 110), o+6, 97), o+7, 116), o+8, 105), o+9, 111),
    o+10, 110), o+11, 58), o+12, 47), o+13, 113), o+14, 10);

fn put_cl1(s:ints, o:int, ch:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    o, 99), o+1, 111), o+2, 110), o+3, 116), o+4, 101),
    o+5, 110), o+6, 116), o+7, 45), o+8, 108), o+9, 101),
    o+10, 110), o+11, 103), o+12, 116), o+13, 104), o+14, 58), o+15, ch), o+16, 10);

// ---------------------------------------------------------------------------
// 4. Test suites (42 checks -> s[7944..7985])
// ---------------------------------------------------------------------------
fn run_c1_c8(s:ints) -> ints =
  let c1 = chk(validate_stomp(mk_ack(s), 6), 1, 1024, 0) in
  let c2 = chk(validate_stomp(mk_ack_crlf(c1), 8), 2, 1024, 0) in
  let c3 = chk(validate_stomp(w(w(w(w(w(w(reset_io(c2), 0, 78), 1, 65), 2, 67), 3, 75), 4, 10), 5, 10), 7), 3, 1024, 0) in
  let c4 = chk(validate_stomp(w(w(w(w(w(w(w(reset_io(c3), 0, 66), 1, 69), 2, 71), 3, 73), 4, 78), 5, 10), 6, 10), 8), 4, 1024, 0) in
  let c5 = chk(validate_stomp(w(w(w(w(w(w(w(reset_io(c4), 0, 65), 1, 66), 2, 79), 3, 82), 4, 84), 5, 10), 6, 10), 8), 5, 1024, 0) in
  let c6 = chk(validate_stomp(w(w(w(w(w(w(w(reset_io(c5), 0, 69), 1, 82), 2, 82), 3, 79), 4, 82), 5, 10), 6, 10), 8), 6, 1024, 0) in
  let c7 = chk(validate_stomp(w(w(w(w(w(w(w(reset_io(c6), 0, 83), 1, 84), 2, 79), 3, 77), 4, 80), 5, 10), 6, 10), 8), 7, 1024, 0) in
  chk(validate_stomp(w(w(w(w(w(w(w(w(reset_io(c7), 0, 67), 1, 79), 2, 77), 3, 77), 4, 73), 5, 84), 6, 10), 7, 10), 9), 8, 1024, 0);

fn run_c9_c15(s:ints) -> ints =
  let c9 = chk(validate_stomp(w(w(w(w(w(w(w(w(w(reset_io(s), 0, 67), 1, 79), 2, 78), 3, 78), 4, 69), 5, 67), 6, 84), 7, 10), 8, 10), 10), 9, 1024, 0) in
  let c10 = chk(validate_stomp(w(w(w(w(w(w(w(w(w(reset_io(c9), 0, 77), 1, 69), 2, 83), 3, 83), 4, 65), 5, 71), 6, 69), 7, 10), 8, 10), 10), 10, 1024, 0) in
  let c11 = chk(validate_stomp(w(w(w(w(w(w(w(w(w(reset_io(c10), 0, 82), 1, 69), 2, 67), 3, 69), 4, 73), 5, 80), 6, 84), 7, 10), 8, 10), 10), 11, 1024, 0) in
  let c12 = chk(validate_stomp(w(w(w(w(w(w(w(w(w(w(w(reset_io(c11), 0, 67), 1, 79), 2, 78), 3, 78), 4, 69), 5, 67), 6, 84), 7, 69), 8, 68), 9, 10), 10, 10), 12), 12, 1024, 0) in
  let c13 = chk(validate_stomp(w(w(w(w(w(w(w(w(w(w(w(w(reset_io(c12), 0, 68), 1, 73), 2, 83), 3, 67), 4, 79), 5, 78), 6, 78), 7, 69), 8, 67), 9, 84), 10, 10), 11, 10), 13), 13, 1024, 0) in
  let c14 = chk(validate_stomp(w(w(w(w(w(reset_io(c13), 0, 70), 1, 79), 2, 79), 3, 10), 4, 10), 6), 14, 1024, 2) in
  chk(validate_stomp(w(w(w(w(w(reset_io(c14), 0, 97), 1, 99), 2, 107), 3, 10), 4, 10), 6), 15, 1024, 2);

fn run_c16_c21(s:ints) -> ints =
  let c16 = chk(validate_stomp(reset_io(s), 4), 16, 1024, 1) in
  let c17 = chk(validate_stomp(w(w(w(reset_io(c16), 0, 65), 1, 67), 2, 75), 6), 17, 1024, 3) in
  let c18 = chk(validate_stomp(w(w(w(w(w(w(reset_io(c17), 0, 65), 1, 67), 2, 75), 3, 10), 4, 13), 5, 10), 7), 18, 1024, 5) in
  let c19 = chk(validate_stomp(w(w(w(w(w(w(reset_io(c18), 0, 65), 1, 67), 2, 75), 3, 13), 4, 10), 5, 10), 7), 19, 1024, 5) in
  let c20 = chk(validate_stomp(put_kv(w(w(w(w(reset_io(c19), 0, 65), 1, 67), 2, 75), 3, 10), 4, 97, 98), 9), 20, 1024, 5) in
  chk(validate_stomp(w(mk_send_pre(c20), 5, 10), 7), 21, 1024, 13);

fn fill_33_hdrs_step(s:ints, i:int, dummy:int) -> ints =
  put_kv(put_kv(s, 4 + (i * 4), 65 + (i & 15), 48), 4 + (i * 4), 65 + (i & 15), 48 + ((i >> 4) & 7));

fn run_c22_c28(s:ints) -> ints =
  let c22 = chk(validate_stomp(w(put_kv(w(w(w(w(reset_io(s), 0, 65), 1, 67), 2, 75), 3, 10), 4, 97, 98), 8, 10), 10), 22, 1024, 0) in
  let c23 = chk(validate_stomp(w(w(w(w(w(w(w(reset_io(c22), 0, 65), 1, 67), 2, 75), 3, 10), 4, 97), 5, 10), 6, 10), 8), 23, 1024, 6) in
  let c24 = chk(validate_stomp(w(w(w(w(w(w(w(w(reset_io(c23), 0, 65), 1, 67), 2, 75), 3, 10), 4, 58), 5, 98), 6, 10), 7, 10), 9), 24, 1024, 7) in
  let c25 = chk(validate_stomp(w(put_kv(put_kv(w(w(w(w(reset_io(c24), 0, 65), 1, 67), 2, 75), 3, 10), 4, 97, 49), 8, 97, 50), 12, 10), 14), 25, 1024, 10) in
  let c26 = chk(validate_stomp(w(put_kv(w(w(w(w(reset_io(c25), 0, 65), 1, 67), 2, 75), 3, 10), 4, 97, 1), 8, 10), 10), 26, 1024, 8) in
  // 27: 33 distinct headers (each 5B: "kN:v\n" with k='A'..'Z', N='0'..'9')
  let h33 = iterate(fill_33_hdrs_step, 33, w(w(w(w(reset_io(c26), 0, 65), 1, 67), 2, 75), 3, 10), 0) in
  let c27 = chk(validate_stomp(w(h33, 136, 10), 138), 27, 1024, 4) in
  // 28: Valid escapes \r \n \c \\
  let s28 = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(reset_io(c27),
    0, 65), 1, 67), 2, 75), 3, 10), 4, 97), 5, 58),
    6, 92), 7, 114), 8, 92), 9, 110), 10, 92), 11, 99), 12, 92), 13, 92), 14, 10), 15, 10) in
  chk(validate_stomp(s28, 17), 28, 1024, 0);

fn run_c29_c32(s:ints) -> ints =
  let c29 = chk(validate_stomp(w(w(w(w(w(w(w(w(w(w(reset_io(s), 0, 65), 1, 67), 2, 75), 3, 10), 4, 97), 5, 58), 6, 92), 7, 116), 8, 10), 9, 10), 11), 29, 1024, 9) in
  let c30 = chk(validate_stomp(w(w(w(w(w(w(w(w(w(reset_io(c29), 0, 65), 1, 67), 2, 75), 3, 10), 4, 97), 5, 58), 6, 92), 7, 10), 8, 10), 10), 30, 1024, 9) in
  let c31 = chk(validate_stomp(w(put_dest(mk_send_pre(c30), 5), 20, 10), 22), 31, 1024, 0) in
  let s32 = w(w(w(w(w(w(w(w(w(w(reset_io(c31), 0, 83), 1, 85), 2, 66), 3, 83), 4, 67), 5, 82), 6, 73), 7, 66), 8, 69), 9, 10) in
  chk(validate_stomp(w(put_dest(s32, 10), 25, 10), 27), 32, 1024, 0);

fn run_c33_c38(s:ints) -> ints =
  let s33 = w(w(w(w(put_cl1(put_dest(mk_send_pre(s), 5), 20, 51), 37, 10), 38, 97), 39, 98), 40, 99) in
  let c33 = chk(validate_stomp(s33, 42), 33, 1024, 0) in
  let s34 = w(w(w(put_cl1(put_dest(mk_send_pre(c33), 5), 20, 51), 37, 10), 38, 97), 39, 98) in
  let c34 = chk(validate_stomp(s34, 41), 34, 1024, 15) in
  let s35 = w(w(w(w(put_cl1(put_dest(mk_send_pre(c34), 5), 20, 50), 37, 10), 38, 97), 39, 98), 40, 99) in
  let c35 = chk(validate_stomp(s35, 42), 35, 1024, 15) in
  let a36 = put_cl1(w(w(w(w(reset_io(c35), 0, 65), 1, 67), 2, 75), 3, 10), 4, 45) in
  let s36 = w(w(a36, 20, 49), 21, 10) in
  let c36 = chk(validate_stomp(w(s36, 22, 10), 24), 36, 1024, 11) in
  let a37 = put_cl1(w(w(w(w(reset_io(c36), 0, 65), 1, 67), 2, 75), 3, 10), 4, 97) in
  let c37 = chk(validate_stomp(w(a37, 21, 10), 23), 37, 1024, 11) in
  let a38 = put_cl1(w(w(w(w(reset_io(c37), 0, 65), 1, 67), 2, 75), 3, 10), 4, 54) in
  let b38 = w(w(w(w(a38, 20, 53), 21, 53), 22, 51), 23, 55) in
  chk(validate_stomp(w(w(b38, 24, 10), 25, 10), 27), 38, 1024, 12);

fn run_c39_c42(s:ints) -> ints =
  let c39 = chk(validate_stomp(w(mk_ack(s), 5, 65), 6), 39, 1024, 14) in
  let c40 = chk(validate_stomp(w(w(mk_ack(c39), 5, 0), 6, 88), 8), 40, 1024, 16) in
  let s41 = w(w(w(w(put_cl1(put_dest(mk_send_pre(c40), 5), 20, 51), 37, 10), 38, 97), 39, 0), 40, 98) in
  let c41 = chk(validate_stomp(s41, 42), 41, 1024, 0) in
  let s42 = w(put_cl1(put_dest(mk_send_pre(c41), 5), 20, 48), 37, 10) in
  chk(validate_stomp(s42, 39), 42, 1024, 0);

// Replace fill_33_hdrs_step with strictly distinct 33 keys: 'a'..'z' (26) + 'A'..'G' (7)
fn fill_33_distinct_step(s:ints, i:int, dummy:int) -> ints =
  let k = i < 26 ? 97 + i : 65 + (i - 26) in
  put_kv(s, 4 + (i * 4), k, 49);

fn run_c27_fix(s:ints) -> ints =
  let h33 = iterate(fill_33_distinct_step, 33, w(w(w(w(reset_io(s), 0, 65), 1, 67), 2, 75), 3, 10), 0) in
  chk(validate_stomp(w(h33, 136, 10), 138), 27, 1024, 4);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1398034256);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c27_fix(run_c39_c42(run_c33_c38(run_c29_c32(run_c22_c28(run_c16_c21(run_c9_c15(run_c1_c8(zero_range(s, 7936, 50))))))))), 0));
