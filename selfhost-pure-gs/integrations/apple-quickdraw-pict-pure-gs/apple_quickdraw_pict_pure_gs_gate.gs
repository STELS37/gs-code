// Autonomous deterministic Pure-GS zero-libc Classic Mac QuickDraw .PICT v1/v2
// 512-byte header, picFrame, version opcode & end-of-picture opcode validator.
// Strict linear s:ints, flat 3-arg iterate, no bit-31 shifts, no if/then/else.
//
// Buffer layout (--geo 16384,0,0 --region-result):
//   s[0..1023]     : active .PICT container bytes
//   s[1024]        : parser error code (0=OK)
//   s[1025]        : detected PICT version (1 or 2, 0=invalid)
//   s[1026]        : parsed picSize (BE16)
//   s[1027]        : picFrame width (right - left)
//   s[1028]        : picFrame height (bottom - top)
//   s[1029]        : nonzero counter for 512-byte Mac header check
//   s[4096..4139]  : per-test PASS (1) / FAIL (0) for 44 vectors
//   s[4200..4243]  : per-test actual value / error code
//   s[16000..16006]: summary ABI (overall_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x504943)
//
// Error codes:
//   0=OK, 1=trunc, 2=nonzero 512B header byte, 3=invalid/inverted picFrame,
//   4=bad version opcode, 5=missing v2 HeaderOp(0x0C00) or short v2 header,
//   6=missing end-of-picture opcode (0xFF v1 / 0x00FF v2), 7=picSize mismatch

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn be16u(s:ints, o:int) -> int = r(s, o) * 256 + r(s, o + 1);
fn be16s(s:ints, o:int) -> int =
  let u = be16u(s, o) in
  u >= 32768 ? (u - 65536) : u;

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1024) in
  w(s, 1024, cur == 0 ? code : cur);

fn clear_step(s:ints, i:int) -> ints = w(s, i, 0);

fn chk_hdr_zero_step(s:ints, i:int) -> ints =
  let nz = r(s, i) != 0 ? 1 : 0 in
  let cur = r(s, 1029) in
  w(s, 1029, (cur == 1 || nz == 1) ? 1 : 0);

fn check_frame(s:ints, base:int) -> ints =
  let top = be16s(s, base + 2) in
  let left = be16s(s, base + 4) in
  let bot = be16s(s, base + 6) in
  let right = be16s(s, base + 8) in
  let bad = (bot <= top || right <= left) ? 1 : 0 in
  let s1 = w(w(s, 1027, right - left), 1028, bot - top) in
  set_err(s1, bad == 1 ? 3 : 0);

fn check_v1(s:ints, base:int, bl:int) -> ints =
  let s1 = w(s, 1025, 1) in
  let s2 = bl < base + 13 ? set_err(s1, 1) : s1 in
  let last = bl > base ? r(s2, bl - 1) : 0 in
  set_err(s2, last != 255 ? 6 : 0);

fn check_v2(s:ints, base:int, bl:int) -> ints =
  let s1 = w(s, 1025, 2) in
  let s2 = bl < base + 42 ? set_err(s1, 5) : s1 in
  let ho0 = r(s2, base + 14) in
  let ho1 = r(s2, base + 15) in
  let s3 = (ho0 != 12 || ho1 != 0) ? set_err(s2, 5) : s2 in
  let e0 = bl >= base + 2 ? r(s3, bl - 2) : 0 in
  let e1 = bl >= base + 1 ? r(s3, bl - 1) : 0 in
  set_err(s3, (e0 != 0 || e1 != 255) ? 6 : 0);

fn check_ver_and_end(s:ints, base:int, bl:int) -> ints =
  let b0 = r(s, base + 10) in
  let b1 = r(s, base + 11) in
  let b2 = r(s, base + 12) in
  let b3 = r(s, base + 13) in
  let is_v1 = (b0 == 17 && b1 == 1) ? 1 : 0 in
  let is_v2 = (b0 == 0 && b1 == 17 && b2 == 2 && b3 == 255) ? 1 : 0 in
  is_v1 == 1 ? check_v1(s, base, bl) :
  is_v2 == 1 ? check_v2(s, base, bl) : set_err(s, 4);

fn parse_pict(s:ints, bl:int, has_hdr:int) -> ints =
  let s0 = w(w(w(w(w(w(s, 1024, 0), 1025, 0), 1026, 0), 1027, 0), 1028, 0), 1029, 0) in
  let base = has_hdr == 1 ? 512 : 0 in
  let min_len = base + 13 in
  let s1 = bl < min_len ? set_err(s0, 1) : s0 in
  let s2 = (has_hdr == 1 && r(s1, 1024) == 0) ? iterate(chk_hdr_zero_step, 512, s1) : s1 in
  let s3 = (has_hdr == 1 && r(s2, 1029) == 1) ? set_err(s2, 2) : s2 in
  let psize = be16u(s3, base) in
  let body_len = (bl - base) & 65535 in
  let s4 = w(s3, 1026, psize) in
  let s5 = (psize != 0 && psize != body_len) ? set_err(s4, 7) : s4 in
  let s6 = check_frame(s5, base) in
  check_ver_and_end(s6, base, bl);

fn wr2be(s:ints, o:int, v:int) -> ints =
  w(w(s, o, (v / 256) & 255), o + 1, v & 255);

fn wr_frame(s:ints, base:int, t:int, l:int, b:int, ri:int) -> ints =
  let s1 = wr2be(s, base + 2, t & 65535) in
  let s2 = wr2be(s1, base + 4, l & 65535) in
  let s3 = wr2be(s2, base + 6, b & 65535) in
  wr2be(s3, base + 8, ri & 65535);

// Valid PICT v1 with 512B header: total 525 bytes (body 13 bytes)
fn build_v1_hdr(s:ints) -> ints =
  let s0 = iterate(clear_step, 600, s) in
  let s1 = wr2be(s0, 512, 13) in
  let s2 = wr_frame(s1, 512, 0, 0, 100, 200) in
  let s3 = w(w(s2, 522, 17), 523, 1) in // 0x11 0x01
  w(s3, 524, 255);                      // 0xFF end

// Valid PICT v2 with 512B header: total 554 bytes (body 42 bytes)
fn build_v2_hdr(s:ints) -> ints =
  let s0 = iterate(clear_step, 600, s) in
  let s1 = wr2be(s0, 512, 42) in
  let s2 = wr_frame(s1, 512, 0, 0, 240, 320) in
  let s3 = w(w(w(w(s2, 522, 0), 523, 17), 524, 2), 525, 255) in // 0x0011 0x02FF
  let s4 = w(w(s3, 526, 12), 527, 0) in                         // 0x0C00 HeaderOp
  w(w(s4, 552, 0), 553, 255);                                   // 0x00FF end

fn build_v1_raw(s:ints) -> ints =
  let s0 = iterate(clear_step, 64, s) in
  let s1 = wr2be(s0, 0, 13) in
  let s2 = wr_frame(s1, 0, 0, 0, 50, 80) in
  let s3 = w(w(s2, 10, 17), 11, 1) in
  w(s3, 12, 255);

fn build_v2_raw(s:ints) -> ints =
  let s0 = iterate(clear_step, 64, s) in
  let s1 = wr2be(s0, 0, 42) in
  let s2 = wr_frame(s1, 0, 0, 0, 64, 64) in
  let s3 = w(w(w(w(s2, 10, 0), 11, 17), 12, 2), 13, 255) in
  let s4 = w(w(s3, 14, 12), 15, 0) in
  w(w(s4, 40, 0), 41, 255);

fn is_v2_tid(tid:int) -> int =
  (tid == 1 || tid == 3 || tid == 5 || (tid >= 20 && tid <= 31) || tid == 38 || tid == 39 || tid == 40) ? 1 : 0;

fn is_raw_tid(tid:int) -> int =
  (tid == 2 || tid == 3 || tid == 14 || tid == 15) ? 1 : 0;

fn mut_frame(s:ints, tid:int) -> ints =
  tid == 4 ? wr_frame(s, 512, 65526, 65526, 10, 20) :   // signed (-10,-10,10,20)
  tid == 5 ? wr_frame(s, 512, 65535, 0, 100, 100) :     // (-1,0,100,100)
  tid == 16 ? wr_frame(s, 512, 100, 0, 100, 200) :      // bot == top
  tid == 17 ? wr_frame(s, 512, 100, 0, 50, 200) :       // bot < top
  tid == 18 ? wr_frame(s, 512, 0, 200, 100, 200) :      // right == left
  tid == 19 ? wr_frame(s, 512, 0, 200, 100, 100) :      // right < left
  tid == 41 ? wr_frame(s, 512, 10, 10, 65530, 100) :    // signed bot=-6 < top=10
  s;

fn mut_op_end(s:ints, tid:int) -> ints =
  tid == 6 ? wr2be(s, 512, 0) :                         // picSize==0 allowed
  tid == 11 ? w(s, 0, 1) :                              // nonzero header byte 0
  tid == 12 ? w(s, 255, 65) :                           // nonzero header byte 255
  tid == 13 ? w(s, 511, 255) :                          // nonzero header byte 511
  tid == 20 ? w(s, 524, 1) :                            // bad v2 ver byte
  tid == 21 ? w(s, 525, 0) :                            // bad v2 ver byte
  tid == 22 ? w(s, 522, 18) :                           // bad opcode
  tid == 23 ? w(s, 526, 0) :                            // missing HeaderOp hi
  tid == 24 ? w(s, 527, 1) :                            // missing HeaderOp lo
  tid == 25 ? w(s, 553, 0) :                            // bad v2 end lo
  tid == 26 ? w(s, 552, 1) :                            // bad v2 end hi
  tid == 27 ? wr2be(s, 512, 0) :                        // v2 trunc header (picSize=0)
  tid == 28 ? wr2be(s, 512, 0) :                        // v2 1-byte short (picSize=0)
  tid == 32 ? w(s, 523, 2) :                            // bad v1 ver byte
  tid == 33 ? w(s, 522, 0) :                            // bad v1 opcode
  tid == 34 ? w(s, 524, 0) :                            // bad v1 end
  tid == 35 ? wr2be(s, 512, 99) :                       // picSize mismatch v1
  tid == 36 ? wr2be(s, 512, 14) :                       // picSize off by +1
  tid == 37 ? wr2be(s, 512, 12) :                       // picSize off by -1
  tid == 38 ? wr2be(s, 512, 999) :                      // picSize mismatch v2
  tid == 39 ? wr2be(s, 512, 0) :                        // v2 picSize==0 allowed
  tid == 42 ? w(s, 524, 254) :                          // v1 end 0xFE != 0xFF
  tid == 43 ? wr2be(s, 512, 50) :                       // v1 picSize mismatch
  s;

fn case_len(tid:int) -> int =
  tid == 2 ? 13 :
  tid == 3 ? 42 :
  tid == 7 ? 0 :
  tid == 8 ? 511 :
  tid == 9 ? 521 :
  tid == 10 ? 524 :
  tid == 14 ? 0 :
  tid == 15 ? 12 :
  tid == 27 ? 530 :
  tid == 28 ? 553 :
  is_v2_tid(tid) == 1 ? 554 : 525;

fn case_exp(tid:int) -> int =
  (tid >= 0 && tid <= 6) ? 0 :
  (tid >= 7 && tid <= 10) ? 1 :
  (tid >= 11 && tid <= 13) ? 2 :
  (tid == 14 || tid == 15) ? 1 :
  (tid >= 16 && tid <= 19) ? 3 :
  (tid >= 20 && tid <= 22) ? 4 :
  (tid == 23 || tid == 24) ? 5 :
  (tid == 25 || tid == 26) ? 6 :
  (tid == 27 || tid == 28) ? 5 :
  (tid == 29) ? 2 :
  (tid == 30) ? 320 :
  (tid == 31) ? 240 :
  (tid == 32 || tid == 33) ? 4 :
  (tid == 34) ? 6 :
  (tid >= 35 && tid <= 38) ? 7 :
  (tid == 39) ? 0 :
  (tid == 40) ? 320 :
  (tid == 41) ? 3 :
  (tid == 42) ? 6 : 7;

fn test_step(s:ints, tid:int) -> ints =
  let v2 = is_v2_tid(tid) in
  let raw = is_raw_tid(tid) in
  let s0 = (raw == 1 && v2 == 1) ? build_v2_raw(s) :
           (raw == 1 && v2 == 0) ? build_v1_raw(s) :
           (raw == 0 && v2 == 1) ? build_v2_hdr(s) : build_v1_hdr(s) in
  let s1 = mut_frame(s0, tid) in
  let s2 = mut_op_end(s1, tid) in
  let s3 = parse_pict(s2, case_len(tid), raw == 1 ? 0 : 1) in
  let actual = tid == 29 ? r(s3, 1025) :
               tid == 30 ? r(s3, 1027) :
               tid == 31 ? r(s3, 1028) :
               tid == 40 ? r(s3, 1027) : r(s3, 1024) in
  let exp = case_exp(tid) in
  let ok = actual == exp ? 1 : 0 in
  w(w(s3, 4096 + tid, ok), 4200 + tid, actual);

fn sum_a_step(s:ints, i:int) -> ints =
  let cur = r(s, 16004) in
  let v = r(s, 4096 + i) in
  w(s, 16004, cur + v);

fn sum_b_step(s:ints, i:int) -> ints =
  let cur = r(s, 16005) in
  let v = r(s, 4096 + 22 + i) in
  w(s, 16005, cur + v);

fn first_fail_step(s:ints, i:int) -> ints =
  let cur = r(s, 16003) in
  let ok = r(s, 4096 + i) in
  w(s, 16003, (cur == 0 && ok == 0) ? (i + 1) : cur);

fn main(s:ints) -> ints =
  let s0 = iterate(test_step, 44, s) in
  let s1 = w(w(w(s0, 16003, 0), 16004, 0), 16005, 0) in
  let s2 = iterate(sum_a_step, 22, s1) in
  let s3 = iterate(sum_b_step, 22, s2) in
  let s4 = iterate(first_fail_step, 44, s3) in
  let ga = r(s4, 16004) in
  let gb = r(s4, 16005) in
  let tot = ga + gb in
  let gb_ok = gb == 22 ? 1 : 0 in
  let all_ok = tot == 44 ? 1 : 0 in
  let s5 = w(w(w(s4, 16000, all_ok), 16001, tot), 16002, 44) in
  w(w(w(s5, 16004, ga), 16005, gb_ok), 16006, 5261635); // 0x504943 ("PIC")
