// yugabyte_json_cfg_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc ELF64 validator for YugabyteDB distributed SQL database JSON configs.
// Strict RFC 8259 JSON root object, 12 allowlisted top-level keys,
// duplicate top-level key rejection (staged slot 582 -> mask slot 580),
// key buffer slots 540..569 (up to 30 bytes),
// trailing-comma rejection, unquoted-key & control-byte/bare-CR rejection.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn is_ctrl_bad(c:int) -> int =
  ((c >= 0 && c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn is_val_start(c:int) -> int =
  (c == 34 || c == 123 || c == 91 || c == 116 || c == 102 || c == 110 || c == 45 || (c >= 48 && c <= 57)) ? 1 : 0;

fn bit_is_set(mask:int, bit:int) -> int =
  (bit > 0 && ((mask / bit) % 2) == 1) ? 1 : 0;

fn classify_key(s:ints) -> int =
  (rd(s, 530) == 18 && rd(s, 540) == 114 && rd(s, 541) == 112 && rd(s, 542) == 99 && rd(s, 543) == 95 && rd(s, 544) == 98 && rd(s, 545) == 105 && rd(s, 546) == 110 && rd(s, 547) == 100 && rd(s, 548) == 95 && rd(s, 549) == 97 && rd(s, 550) == 100 && rd(s, 551) == 100 && rd(s, 552) == 114 && rd(s, 553) == 101 && rd(s, 554) == 115 && rd(s, 555) == 115 && rd(s, 556) == 101 && rd(s, 557) == 115) ? 1 :
  (rd(s, 530) == 26 && rd(s, 540) == 115 && rd(s, 541) == 101 && rd(s, 542) == 114 && rd(s, 543) == 118 && rd(s, 544) == 101 && rd(s, 545) == 114 && rd(s, 546) == 95 && rd(s, 547) == 98 && rd(s, 548) == 114 && rd(s, 549) == 111 && rd(s, 550) == 97 && rd(s, 551) == 100 && rd(s, 552) == 99 && rd(s, 553) == 97 && rd(s, 554) == 115 && rd(s, 555) == 116 && rd(s, 556) == 95 && rd(s, 557) == 97 && rd(s, 558) == 100 && rd(s, 559) == 100 && rd(s, 560) == 114 && rd(s, 561) == 101 && rd(s, 562) == 115 && rd(s, 563) == 115 && rd(s, 564) == 101 && rd(s, 565) == 115) ? 2 :
  (rd(s, 530) == 20 && rd(s, 540) == 116 && rd(s, 541) == 115 && rd(s, 542) == 101 && rd(s, 543) == 114 && rd(s, 544) == 118 && rd(s, 545) == 101 && rd(s, 546) == 114 && rd(s, 547) == 95 && rd(s, 548) == 109 && rd(s, 549) == 97 && rd(s, 550) == 115 && rd(s, 551) == 116 && rd(s, 552) == 101 && rd(s, 553) == 114 && rd(s, 554) == 95 && rd(s, 555) == 97 && rd(s, 556) == 100 && rd(s, 557) == 100 && rd(s, 558) == 114 && rd(s, 559) == 115) ? 4 :
  (rd(s, 530) == 12 && rd(s, 540) == 102 && rd(s, 541) == 115 && rd(s, 542) == 95 && rd(s, 543) == 100 && rd(s, 544) == 97 && rd(s, 545) == 116 && rd(s, 546) == 97 && rd(s, 547) == 95 && rd(s, 548) == 100 && rd(s, 549) == 105 && rd(s, 550) == 114 && rd(s, 551) == 115) ? 8 :
  (rd(s, 530) == 24 && rd(s, 540) == 112 && rd(s, 541) == 103 && rd(s, 542) == 115 && rd(s, 543) == 113 && rd(s, 544) == 108 && rd(s, 545) == 95 && rd(s, 546) == 112 && rd(s, 547) == 114 && rd(s, 548) == 111 && rd(s, 549) == 120 && rd(s, 550) == 121 && rd(s, 551) == 95 && rd(s, 552) == 98 && rd(s, 553) == 105 && rd(s, 554) == 110 && rd(s, 555) == 100 && rd(s, 556) == 95 && rd(s, 557) == 97 && rd(s, 558) == 100 && rd(s, 559) == 100 && rd(s, 560) == 114 && rd(s, 561) == 101 && rd(s, 562) == 115 && rd(s, 563) == 115) ? 16 :
  (rd(s, 530) == 22 && rd(s, 540) == 99 && rd(s, 541) == 113 && rd(s, 542) == 108 && rd(s, 543) == 95 && rd(s, 544) == 112 && rd(s, 545) == 114 && rd(s, 546) == 111 && rd(s, 547) == 120 && rd(s, 548) == 121 && rd(s, 549) == 95 && rd(s, 550) == 98 && rd(s, 551) == 105 && rd(s, 552) == 110 && rd(s, 553) == 100 && rd(s, 554) == 95 && rd(s, 555) == 97 && rd(s, 556) == 100 && rd(s, 557) == 100 && rd(s, 558) == 114 && rd(s, 559) == 101 && rd(s, 560) == 115 && rd(s, 561) == 115) ? 32 :
  (rd(s, 530) == 15 && rd(s, 540) == 112 && rd(s, 541) == 108 && rd(s, 542) == 97 && rd(s, 543) == 99 && rd(s, 544) == 101 && rd(s, 545) == 109 && rd(s, 546) == 101 && rd(s, 547) == 110 && rd(s, 548) == 116 && rd(s, 549) == 95 && rd(s, 550) == 99 && rd(s, 551) == 108 && rd(s, 552) == 111 && rd(s, 553) == 117 && rd(s, 554) == 100) ? 64 :
  (rd(s, 530) == 16 && rd(s, 540) == 112 && rd(s, 541) == 108 && rd(s, 542) == 97 && rd(s, 543) == 99 && rd(s, 544) == 101 && rd(s, 545) == 109 && rd(s, 546) == 101 && rd(s, 547) == 110 && rd(s, 548) == 116 && rd(s, 549) == 95 && rd(s, 550) == 114 && rd(s, 551) == 101 && rd(s, 552) == 103 && rd(s, 553) == 105 && rd(s, 554) == 111 && rd(s, 555) == 110) ? 128 :
  (rd(s, 530) == 14 && rd(s, 540) == 112 && rd(s, 541) == 108 && rd(s, 542) == 97 && rd(s, 543) == 99 && rd(s, 544) == 101 && rd(s, 545) == 109 && rd(s, 546) == 101 && rd(s, 547) == 110 && rd(s, 548) == 116 && rd(s, 549) == 95 && rd(s, 550) == 122 && rd(s, 551) == 111 && rd(s, 552) == 110 && rd(s, 553) == 101) ? 256 :
  (rd(s, 530) == 18 && rd(s, 540) == 114 && rd(s, 541) == 101 && rd(s, 542) == 112 && rd(s, 543) == 108 && rd(s, 544) == 105 && rd(s, 545) == 99 && rd(s, 546) == 97 && rd(s, 547) == 116 && rd(s, 548) == 105 && rd(s, 549) == 111 && rd(s, 550) == 110 && rd(s, 551) == 95 && rd(s, 552) == 102 && rd(s, 553) == 97 && rd(s, 554) == 99 && rd(s, 555) == 116 && rd(s, 556) == 111 && rd(s, 557) == 114) ? 512 :
  (rd(s, 530) == 11 && rd(s, 540) == 101 && rd(s, 541) == 110 && rd(s, 542) == 97 && rd(s, 543) == 98 && rd(s, 544) == 108 && rd(s, 545) == 101 && rd(s, 546) == 95 && rd(s, 547) == 121 && rd(s, 548) == 115 && rd(s, 549) == 113 && rd(s, 550) == 108) ? 1024 :
  (rd(s, 530) == 12 && rd(s, 540) == 99 && rd(s, 541) == 108 && rd(s, 542) == 117 && rd(s, 543) == 115 && rd(s, 544) == 116 && rd(s, 545) == 101 && rd(s, 546) == 114 && rd(s, 547) == 95 && rd(s, 548) == 110 && rd(s, 549) == 97 && rd(s, 550) == 109 && rd(s, 551) == 101) ? 2048 :
  0;

fn stage_key_bit(s:ints) -> ints =
  let bit = classify_key(s) in
  wr(s, 582, bit);

fn check_key_valid_and_unique(s:ints) -> ints =
  let bit = rd(s, 582) in
  let seen = rd(s, 580) in
  let isdup = bit_is_set(seen, bit) in
  (bit == 0) ? wr(s, 521, 4) :
  (isdup == 1) ? wr(s, 521, 5) :
  s;

fn commit_key_bit(s:ints) -> ints =
  let bit = rd(s, 582) in
  let seen = rd(s, 580) in
  let rc = rd(s, 521) in
  let s1 = (rc == 0 && bit > 0) ? wr(s, 580, seen + bit) : s in
  (rc == 0 && bit > 0) ? wr(s1, 582, 0) : s1;

fn fail(s:ints, code:int) -> ints =
  wr(s, 521, code);

fn store_key_byte(s:ints, c:int) -> ints =
  let kl = rd(s, 530) in
  let s1 = (kl < 30) ? wr(s, 540 + kl, c) : s in
  wr(s1, 530, kl + 1);

fn step_phase0(s:ints, c:int) -> ints =
  (is_ctrl_bad(c) == 1) ? fail(s, 7) :
  (is_ws(c) == 1) ? s :
  (c == 123) ? wr(s, 522, 1) :
  fail(s, 2);

fn step_phase1(s:ints, c:int) -> ints =
  (is_ctrl_bad(c) == 1) ? fail(s, 7) :
  (is_ws(c) == 1) ? s :
  (c == 125) ? wr(s, 522, 8) :
  (c == 34) ? wr(wr(s, 530, 0), 522, 2) :
  fail(s, 8);

fn step_phase2(s:ints, c:int) -> ints =
  (c >= 0 && c < 32) ? fail(s, 7) :
  (c == 127) ? fail(s, 7) :
  (c == 34) ?
    commit_key_bit(check_key_valid_and_unique(stage_key_bit(wr(s, 522, 3)))) :
  store_key_byte(s, c);

fn step_phase3(s:ints, c:int) -> ints =
  (is_ctrl_bad(c) == 1) ? fail(s, 7) :
  (is_ws(c) == 1) ? s :
  (c == 58) ? wr(s, 522, 4) :
  fail(s, 3);

fn step_phase4(s:ints, c:int) -> ints =
  (is_ctrl_bad(c) == 1) ? fail(s, 7) :
  (is_ws(c) == 1) ? s :
  (c == 34) ? wr(wr(wr(s, 522, 5), 524, 1), 525, 0) :
  (c == 123 || c == 91) ? wr(wr(wr(s, 522, 5), 523, 1), 526, 0) :
  (is_val_start(c) == 1) ? wr(wr(s, 522, 5), 527, 1) :
  fail(s, 3);

fn step_phase5_str(s:ints, c:int) -> ints =
  let esc = rd(s, 525) in
  let depth = rd(s, 523) in
  (c >= 0 && c < 32) ? fail(s, 7) :
  (c == 127) ? fail(s, 7) :
  (esc == 1) ? wr(s, 525, 0) :
  (c == 92) ? wr(s, 525, 1) :
  (c == 34) ?
    ((depth == 0) ? wr(wr(s, 524, 0), 522, 6) : wr(s, 524, 0)) :
  s;

fn step_phase5_nested(s:ints, c:int) -> ints =
  let depth = rd(s, 523) in
  let tc = rd(s, 526) in
  (is_ctrl_bad(c) == 1) ? fail(s, 7) :
  (is_ws(c) == 1) ? s :
  (c == 34) ? wr(wr(wr(s, 524, 1), 525, 0), 526, 0) :
  (c == 123 || c == 91) ? wr(wr(s, 523, depth + 1), 526, 0) :
  (c == 125 || c == 93) ?
    ((tc == 1) ? fail(s, 6) :
     (depth == 1) ? wr(wr(s, 523, 0), 522, 6) :
     wr(s, 523, depth - 1)) :
  (c == 44) ? wr(s, 526, 1) :
  wr(s, 526, 0);

fn step_phase5_prim(s:ints, c:int) -> ints =
  (is_ctrl_bad(c) == 1) ? fail(s, 7) :
  (is_ws(c) == 1) ? wr(wr(s, 527, 0), 522, 6) :
  (c == 44) ? wr(wr(s, 527, 0), 522, 7) :
  (c == 125) ? wr(wr(s, 527, 0), 522, 8) :
  s;

fn step_phase5(s:ints, c:int) -> ints =
  let in_s = rd(s, 524) in
  let dep = rd(s, 523) in
  (in_s == 1) ? step_phase5_str(s, c) :
  (dep > 0) ? step_phase5_nested(s, c) :
  step_phase5_prim(s, c);

fn step_phase6(s:ints, c:int) -> ints =
  (is_ctrl_bad(c) == 1) ? fail(s, 7) :
  (is_ws(c) == 1) ? s :
  (c == 44) ? wr(s, 522, 7) :
  (c == 125) ? wr(s, 522, 8) :
  fail(s, 3);

fn step_phase7(s:ints, c:int) -> ints =
  (is_ctrl_bad(c) == 1) ? fail(s, 7) :
  (is_ws(c) == 1) ? s :
  (c == 125) ? fail(s, 6) :
  (c == 34) ? wr(wr(s, 530, 0), 522, 2) :
  fail(s, 8);

fn step_phase8(s:ints, c:int) -> ints =
  (is_ctrl_bad(c) == 1) ? fail(s, 7) :
  (is_ws(c) == 1) ? s :
  fail(s, 3);

fn step_char_active(s:ints, i:int, ph:int) -> ints =
  let c = rd(s, i) in
  (ph == 0) ? step_phase0(s, c) :
  (ph == 1) ? step_phase1(s, c) :
  (ph == 2) ? step_phase2(s, c) :
  (ph == 3) ? step_phase3(s, c) :
  (ph == 4) ? step_phase4(s, c) :
  (ph == 5) ? step_phase5(s, c) :
  (ph == 6) ? step_phase6(s, c) :
  (ph == 7) ? step_phase7(s, c) :
  step_phase8(s, c);

fn step_char(s:ints, i:int) -> ints =
  let n = rd(s, 512) in
  let rc = rd(s, 521) in
  let ph = rd(s, 522) in
  (rc != 0 || i >= n) ? s : step_char_active(s, i, ph);

fn finalize_rc(s:ints) -> ints =
  let rc = rd(s, 521) in
  let ph = rd(s, 522) in
  (rc != 0) ? s :
  (ph == 0) ? fail(s, 1) :
  (ph == 8) ? s :
  fail(s, 3);

fn init_parser(s:ints) -> ints =
  let a = wr(s, 520, 0) in
  let b = wr(a, 521, 0) in
  let c = wr(b, 522, 0) in
  let d = wr(c, 523, 0) in
  let e = wr(d, 524, 0) in
  let f = wr(e, 525, 0) in
  let g = wr(f, 526, 0) in
  let h = wr(g, 527, 0) in
  let j = wr(h, 530, 0) in
  let k = wr(j, 580, 0) in
  wr(k, 582, 0);

fn run_validate(s:ints) -> ints =
  let s0 = init_parser(s) in
  let s1 = iterate(step_char, 512, s0) in
  finalize_rc(s1);

fn record_test(s:ints, idx:int, exp_rc:int) -> ints =
  let rc = rd(s, 521) in
  let ok = (rc == exp_rc) ? 1 : 0 in
  let s1 = wr(s, 3000 + idx, ok) in
  wr(s1, 3100 + idx, rc);


fn load_c0(s:ints) -> ints =
  let s0 = wr(s, 512, 38) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 114) in
  let s4 = wr(s3, 3, 112) in
  let s5 = wr(s4, 4, 99) in
  let s6 = wr(s5, 5, 95) in
  let s7 = wr(s6, 6, 98) in
  let s8 = wr(s7, 7, 105) in
  let s9 = wr(s8, 8, 110) in
  let s10 = wr(s9, 9, 100) in
  let s11 = wr(s10, 10, 95) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 100) in
  let s14 = wr(s13, 13, 100) in
  let s15 = wr(s14, 14, 114) in
  let s16 = wr(s15, 15, 101) in
  let s17 = wr(s16, 16, 115) in
  let s18 = wr(s17, 17, 115) in
  let s19 = wr(s18, 18, 101) in
  let s20 = wr(s19, 19, 115) in
  let s21 = wr(s20, 20, 34) in
  let s22 = wr(s21, 21, 58) in
  let s23 = wr(s22, 22, 32) in
  let s24 = wr(s23, 23, 34) in
  let s25 = wr(s24, 24, 48) in
  let s26 = wr(s25, 25, 46) in
  let s27 = wr(s26, 26, 48) in
  let s28 = wr(s27, 27, 46) in
  let s29 = wr(s28, 28, 48) in
  let s30 = wr(s29, 29, 46) in
  let s31 = wr(s30, 30, 48) in
  let s32 = wr(s31, 31, 58) in
  let s33 = wr(s32, 32, 57) in
  let s34 = wr(s33, 33, 49) in
  let s35 = wr(s34, 34, 48) in
  let s36 = wr(s35, 35, 48) in
  let s37 = wr(s36, 36, 34) in
  let s38 = wr(s37, 37, 125) in
  s38;

fn load_c1(s:ints) -> ints =
  let s0 = wr(s, 512, 41) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 115) in
  let s4 = wr(s3, 3, 101) in
  let s5 = wr(s4, 4, 114) in
  let s6 = wr(s5, 5, 118) in
  let s7 = wr(s6, 6, 101) in
  let s8 = wr(s7, 7, 114) in
  let s9 = wr(s8, 8, 95) in
  let s10 = wr(s9, 9, 98) in
  let s11 = wr(s10, 10, 114) in
  let s12 = wr(s11, 11, 111) in
  let s13 = wr(s12, 12, 97) in
  let s14 = wr(s13, 13, 100) in
  let s15 = wr(s14, 14, 99) in
  let s16 = wr(s15, 15, 97) in
  let s17 = wr(s16, 16, 115) in
  let s18 = wr(s17, 17, 116) in
  let s19 = wr(s18, 18, 95) in
  let s20 = wr(s19, 19, 97) in
  let s21 = wr(s20, 20, 100) in
  let s22 = wr(s21, 21, 100) in
  let s23 = wr(s22, 22, 114) in
  let s24 = wr(s23, 23, 101) in
  let s25 = wr(s24, 24, 115) in
  let s26 = wr(s25, 25, 115) in
  let s27 = wr(s26, 26, 101) in
  let s28 = wr(s27, 27, 115) in
  let s29 = wr(s28, 28, 34) in
  let s30 = wr(s29, 29, 58) in
  let s31 = wr(s30, 30, 32) in
  let s32 = wr(s31, 31, 34) in
  let s33 = wr(s32, 32, 110) in
  let s34 = wr(s33, 33, 49) in
  let s35 = wr(s34, 34, 58) in
  let s36 = wr(s35, 35, 57) in
  let s37 = wr(s36, 36, 49) in
  let s38 = wr(s37, 37, 48) in
  let s39 = wr(s38, 38, 48) in
  let s40 = wr(s39, 39, 34) in
  let s41 = wr(s40, 40, 125) in
  s41;

fn load_c2(s:ints) -> ints =
  let s0 = wr(s, 512, 35) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 116) in
  let s4 = wr(s3, 3, 115) in
  let s5 = wr(s4, 4, 101) in
  let s6 = wr(s5, 5, 114) in
  let s7 = wr(s6, 6, 118) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 109) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 115) in
  let s14 = wr(s13, 13, 116) in
  let s15 = wr(s14, 14, 101) in
  let s16 = wr(s15, 15, 114) in
  let s17 = wr(s16, 16, 95) in
  let s18 = wr(s17, 17, 97) in
  let s19 = wr(s18, 18, 100) in
  let s20 = wr(s19, 19, 100) in
  let s21 = wr(s20, 20, 114) in
  let s22 = wr(s21, 21, 115) in
  let s23 = wr(s22, 22, 34) in
  let s24 = wr(s23, 23, 58) in
  let s25 = wr(s24, 24, 32) in
  let s26 = wr(s25, 25, 34) in
  let s27 = wr(s26, 26, 109) in
  let s28 = wr(s27, 27, 49) in
  let s29 = wr(s28, 28, 58) in
  let s30 = wr(s29, 29, 55) in
  let s31 = wr(s30, 30, 49) in
  let s32 = wr(s31, 31, 48) in
  let s33 = wr(s32, 32, 48) in
  let s34 = wr(s33, 33, 34) in
  let s35 = wr(s34, 34, 125) in
  s35;

fn load_c3(s:ints) -> ints =
  let s0 = wr(s, 512, 27) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 102) in
  let s4 = wr(s3, 3, 115) in
  let s5 = wr(s4, 4, 95) in
  let s6 = wr(s5, 5, 100) in
  let s7 = wr(s6, 6, 97) in
  let s8 = wr(s7, 7, 116) in
  let s9 = wr(s8, 8, 97) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 100) in
  let s12 = wr(s11, 11, 105) in
  let s13 = wr(s12, 12, 114) in
  let s14 = wr(s13, 13, 115) in
  let s15 = wr(s14, 14, 34) in
  let s16 = wr(s15, 15, 58) in
  let s17 = wr(s16, 16, 32) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 47) in
  let s20 = wr(s19, 19, 109) in
  let s21 = wr(s20, 20, 110) in
  let s22 = wr(s21, 21, 116) in
  let s23 = wr(s22, 22, 47) in
  let s24 = wr(s23, 23, 100) in
  let s25 = wr(s24, 24, 48) in
  let s26 = wr(s25, 25, 34) in
  let s27 = wr(s26, 26, 125) in
  s27;

fn load_c4(s:ints) -> ints =
  let s0 = wr(s, 512, 44) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 112) in
  let s4 = wr(s3, 3, 103) in
  let s5 = wr(s4, 4, 115) in
  let s6 = wr(s5, 5, 113) in
  let s7 = wr(s6, 6, 108) in
  let s8 = wr(s7, 7, 95) in
  let s9 = wr(s8, 8, 112) in
  let s10 = wr(s9, 9, 114) in
  let s11 = wr(s10, 10, 111) in
  let s12 = wr(s11, 11, 120) in
  let s13 = wr(s12, 12, 121) in
  let s14 = wr(s13, 13, 95) in
  let s15 = wr(s14, 14, 98) in
  let s16 = wr(s15, 15, 105) in
  let s17 = wr(s16, 16, 110) in
  let s18 = wr(s17, 17, 100) in
  let s19 = wr(s18, 18, 95) in
  let s20 = wr(s19, 19, 97) in
  let s21 = wr(s20, 20, 100) in
  let s22 = wr(s21, 21, 100) in
  let s23 = wr(s22, 22, 114) in
  let s24 = wr(s23, 23, 101) in
  let s25 = wr(s24, 24, 115) in
  let s26 = wr(s25, 25, 115) in
  let s27 = wr(s26, 26, 34) in
  let s28 = wr(s27, 27, 58) in
  let s29 = wr(s28, 28, 32) in
  let s30 = wr(s29, 29, 34) in
  let s31 = wr(s30, 30, 48) in
  let s32 = wr(s31, 31, 46) in
  let s33 = wr(s32, 32, 48) in
  let s34 = wr(s33, 33, 46) in
  let s35 = wr(s34, 34, 48) in
  let s36 = wr(s35, 35, 46) in
  let s37 = wr(s36, 36, 48) in
  let s38 = wr(s37, 37, 58) in
  let s39 = wr(s38, 38, 53) in
  let s40 = wr(s39, 39, 52) in
  let s41 = wr(s40, 40, 51) in
  let s42 = wr(s41, 41, 51) in
  let s43 = wr(s42, 42, 34) in
  let s44 = wr(s43, 43, 125) in
  s44;

fn load_c5(s:ints) -> ints =
  let s0 = wr(s, 512, 42) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 99) in
  let s4 = wr(s3, 3, 113) in
  let s5 = wr(s4, 4, 108) in
  let s6 = wr(s5, 5, 95) in
  let s7 = wr(s6, 6, 112) in
  let s8 = wr(s7, 7, 114) in
  let s9 = wr(s8, 8, 111) in
  let s10 = wr(s9, 9, 120) in
  let s11 = wr(s10, 10, 121) in
  let s12 = wr(s11, 11, 95) in
  let s13 = wr(s12, 12, 98) in
  let s14 = wr(s13, 13, 105) in
  let s15 = wr(s14, 14, 110) in
  let s16 = wr(s15, 15, 100) in
  let s17 = wr(s16, 16, 95) in
  let s18 = wr(s17, 17, 97) in
  let s19 = wr(s18, 18, 100) in
  let s20 = wr(s19, 19, 100) in
  let s21 = wr(s20, 20, 114) in
  let s22 = wr(s21, 21, 101) in
  let s23 = wr(s22, 22, 115) in
  let s24 = wr(s23, 23, 115) in
  let s25 = wr(s24, 24, 34) in
  let s26 = wr(s25, 25, 58) in
  let s27 = wr(s26, 26, 32) in
  let s28 = wr(s27, 27, 34) in
  let s29 = wr(s28, 28, 48) in
  let s30 = wr(s29, 29, 46) in
  let s31 = wr(s30, 30, 48) in
  let s32 = wr(s31, 31, 46) in
  let s33 = wr(s32, 32, 48) in
  let s34 = wr(s33, 33, 46) in
  let s35 = wr(s34, 34, 48) in
  let s36 = wr(s35, 35, 58) in
  let s37 = wr(s36, 36, 57) in
  let s38 = wr(s37, 37, 48) in
  let s39 = wr(s38, 38, 52) in
  let s40 = wr(s39, 39, 50) in
  let s41 = wr(s40, 40, 34) in
  let s42 = wr(s41, 41, 125) in
  s42;

fn load_c6(s:ints) -> ints =
  let s0 = wr(s, 512, 26) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 112) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 97) in
  let s6 = wr(s5, 5, 99) in
  let s7 = wr(s6, 6, 101) in
  let s8 = wr(s7, 7, 109) in
  let s9 = wr(s8, 8, 101) in
  let s10 = wr(s9, 9, 110) in
  let s11 = wr(s10, 10, 116) in
  let s12 = wr(s11, 11, 95) in
  let s13 = wr(s12, 12, 99) in
  let s14 = wr(s13, 13, 108) in
  let s15 = wr(s14, 14, 111) in
  let s16 = wr(s15, 15, 117) in
  let s17 = wr(s16, 16, 100) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 58) in
  let s20 = wr(s19, 19, 32) in
  let s21 = wr(s20, 20, 34) in
  let s22 = wr(s21, 21, 97) in
  let s23 = wr(s22, 22, 119) in
  let s24 = wr(s23, 23, 115) in
  let s25 = wr(s24, 24, 34) in
  let s26 = wr(s25, 25, 125) in
  s26;

fn load_c7(s:ints) -> ints =
  let s0 = wr(s, 512, 33) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 112) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 97) in
  let s6 = wr(s5, 5, 99) in
  let s7 = wr(s6, 6, 101) in
  let s8 = wr(s7, 7, 109) in
  let s9 = wr(s8, 8, 101) in
  let s10 = wr(s9, 9, 110) in
  let s11 = wr(s10, 10, 116) in
  let s12 = wr(s11, 11, 95) in
  let s13 = wr(s12, 12, 114) in
  let s14 = wr(s13, 13, 101) in
  let s15 = wr(s14, 14, 103) in
  let s16 = wr(s15, 15, 105) in
  let s17 = wr(s16, 16, 111) in
  let s18 = wr(s17, 17, 110) in
  let s19 = wr(s18, 18, 34) in
  let s20 = wr(s19, 19, 58) in
  let s21 = wr(s20, 20, 32) in
  let s22 = wr(s21, 21, 34) in
  let s23 = wr(s22, 22, 117) in
  let s24 = wr(s23, 23, 115) in
  let s25 = wr(s24, 24, 45) in
  let s26 = wr(s25, 25, 101) in
  let s27 = wr(s26, 26, 97) in
  let s28 = wr(s27, 27, 115) in
  let s29 = wr(s28, 28, 116) in
  let s30 = wr(s29, 29, 45) in
  let s31 = wr(s30, 30, 49) in
  let s32 = wr(s31, 31, 34) in
  let s33 = wr(s32, 32, 125) in
  s33;

fn load_c8(s:ints) -> ints =
  let s0 = wr(s, 512, 32) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 112) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 97) in
  let s6 = wr(s5, 5, 99) in
  let s7 = wr(s6, 6, 101) in
  let s8 = wr(s7, 7, 109) in
  let s9 = wr(s8, 8, 101) in
  let s10 = wr(s9, 9, 110) in
  let s11 = wr(s10, 10, 116) in
  let s12 = wr(s11, 11, 95) in
  let s13 = wr(s12, 12, 122) in
  let s14 = wr(s13, 13, 111) in
  let s15 = wr(s14, 14, 110) in
  let s16 = wr(s15, 15, 101) in
  let s17 = wr(s16, 16, 34) in
  let s18 = wr(s17, 17, 58) in
  let s19 = wr(s18, 18, 32) in
  let s20 = wr(s19, 19, 34) in
  let s21 = wr(s20, 20, 117) in
  let s22 = wr(s21, 21, 115) in
  let s23 = wr(s22, 22, 45) in
  let s24 = wr(s23, 23, 101) in
  let s25 = wr(s24, 24, 97) in
  let s26 = wr(s25, 25, 115) in
  let s27 = wr(s26, 26, 116) in
  let s28 = wr(s27, 27, 45) in
  let s29 = wr(s28, 28, 49) in
  let s30 = wr(s29, 29, 97) in
  let s31 = wr(s30, 30, 34) in
  let s32 = wr(s31, 31, 125) in
  s32;

fn load_c9(s:ints) -> ints =
  let s0 = wr(s, 512, 25) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 114) in
  let s4 = wr(s3, 3, 101) in
  let s5 = wr(s4, 4, 112) in
  let s6 = wr(s5, 5, 108) in
  let s7 = wr(s6, 6, 105) in
  let s8 = wr(s7, 7, 99) in
  let s9 = wr(s8, 8, 97) in
  let s10 = wr(s9, 9, 116) in
  let s11 = wr(s10, 10, 105) in
  let s12 = wr(s11, 11, 111) in
  let s13 = wr(s12, 12, 110) in
  let s14 = wr(s13, 13, 95) in
  let s15 = wr(s14, 14, 102) in
  let s16 = wr(s15, 15, 97) in
  let s17 = wr(s16, 16, 99) in
  let s18 = wr(s17, 17, 116) in
  let s19 = wr(s18, 18, 111) in
  let s20 = wr(s19, 19, 114) in
  let s21 = wr(s20, 20, 34) in
  let s22 = wr(s21, 21, 58) in
  let s23 = wr(s22, 22, 32) in
  let s24 = wr(s23, 23, 51) in
  let s25 = wr(s24, 24, 125) in
  s25;

fn load_c10(s:ints) -> ints =
  let s0 = wr(s, 512, 21) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 101) in
  let s4 = wr(s3, 3, 110) in
  let s5 = wr(s4, 4, 97) in
  let s6 = wr(s5, 5, 98) in
  let s7 = wr(s6, 6, 108) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 95) in
  let s10 = wr(s9, 9, 121) in
  let s11 = wr(s10, 10, 115) in
  let s12 = wr(s11, 11, 113) in
  let s13 = wr(s12, 12, 108) in
  let s14 = wr(s13, 13, 34) in
  let s15 = wr(s14, 14, 58) in
  let s16 = wr(s15, 15, 32) in
  let s17 = wr(s16, 16, 116) in
  let s18 = wr(s17, 17, 114) in
  let s19 = wr(s18, 18, 117) in
  let s20 = wr(s19, 19, 101) in
  let s21 = wr(s20, 20, 125) in
  s21;

fn load_c11(s:ints) -> ints =
  let s0 = wr(s, 512, 24) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 99) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 117) in
  let s6 = wr(s5, 5, 115) in
  let s7 = wr(s6, 6, 116) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 110) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 109) in
  let s14 = wr(s13, 13, 101) in
  let s15 = wr(s14, 14, 34) in
  let s16 = wr(s15, 15, 58) in
  let s17 = wr(s16, 16, 32) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 112) in
  let s20 = wr(s19, 19, 114) in
  let s21 = wr(s20, 20, 111) in
  let s22 = wr(s21, 21, 100) in
  let s23 = wr(s22, 22, 34) in
  let s24 = wr(s23, 23, 125) in
  s24;

fn load_c12(s:ints) -> ints =
  let s0 = wr(s, 512, 2) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 125) in
  s2;

fn load_c13(s:ints) -> ints =
  let s0 = wr(s, 512, 9) in
  let s1 = wr(s0, 0, 32) in
  let s2 = wr(s1, 1, 32) in
  let s3 = wr(s2, 2, 123) in
  let s4 = wr(s3, 3, 32) in
  let s5 = wr(s4, 4, 32) in
  let s6 = wr(s5, 5, 125) in
  let s7 = wr(s6, 6, 32) in
  let s8 = wr(s7, 7, 32) in
  let s9 = wr(s8, 8, 10) in
  s9;

fn load_c14(s:ints) -> ints =
  let s0 = wr(s, 512, 61) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 112) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 97) in
  let s6 = wr(s5, 5, 99) in
  let s7 = wr(s6, 6, 101) in
  let s8 = wr(s7, 7, 109) in
  let s9 = wr(s8, 8, 101) in
  let s10 = wr(s9, 9, 110) in
  let s11 = wr(s10, 10, 116) in
  let s12 = wr(s11, 11, 95) in
  let s13 = wr(s12, 12, 99) in
  let s14 = wr(s13, 13, 108) in
  let s15 = wr(s14, 14, 111) in
  let s16 = wr(s15, 15, 117) in
  let s17 = wr(s16, 16, 100) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 58) in
  let s20 = wr(s19, 19, 32) in
  let s21 = wr(s20, 20, 34) in
  let s22 = wr(s21, 21, 103) in
  let s23 = wr(s22, 22, 99) in
  let s24 = wr(s23, 23, 112) in
  let s25 = wr(s24, 24, 34) in
  let s26 = wr(s25, 25, 44) in
  let s27 = wr(s26, 26, 32) in
  let s28 = wr(s27, 27, 34) in
  let s29 = wr(s28, 28, 112) in
  let s30 = wr(s29, 29, 108) in
  let s31 = wr(s30, 30, 97) in
  let s32 = wr(s31, 31, 99) in
  let s33 = wr(s32, 32, 101) in
  let s34 = wr(s33, 33, 109) in
  let s35 = wr(s34, 34, 101) in
  let s36 = wr(s35, 35, 110) in
  let s37 = wr(s36, 36, 116) in
  let s38 = wr(s37, 37, 95) in
  let s39 = wr(s38, 38, 114) in
  let s40 = wr(s39, 39, 101) in
  let s41 = wr(s40, 40, 103) in
  let s42 = wr(s41, 41, 105) in
  let s43 = wr(s42, 42, 111) in
  let s44 = wr(s43, 43, 110) in
  let s45 = wr(s44, 44, 34) in
  let s46 = wr(s45, 45, 58) in
  let s47 = wr(s46, 46, 32) in
  let s48 = wr(s47, 47, 34) in
  let s49 = wr(s48, 48, 117) in
  let s50 = wr(s49, 49, 115) in
  let s51 = wr(s50, 50, 45) in
  let s52 = wr(s51, 51, 99) in
  let s53 = wr(s52, 52, 101) in
  let s54 = wr(s53, 53, 110) in
  let s55 = wr(s54, 54, 116) in
  let s56 = wr(s55, 55, 114) in
  let s57 = wr(s56, 56, 97) in
  let s58 = wr(s57, 57, 108) in
  let s59 = wr(s58, 58, 49) in
  let s60 = wr(s59, 59, 34) in
  let s61 = wr(s60, 60, 125) in
  s61;

fn load_c15(s:ints) -> ints =
  let s0 = wr(s, 512, 47) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 114) in
  let s4 = wr(s3, 3, 101) in
  let s5 = wr(s4, 4, 112) in
  let s6 = wr(s5, 5, 108) in
  let s7 = wr(s6, 6, 105) in
  let s8 = wr(s7, 7, 99) in
  let s9 = wr(s8, 8, 97) in
  let s10 = wr(s9, 9, 116) in
  let s11 = wr(s10, 10, 105) in
  let s12 = wr(s11, 11, 111) in
  let s13 = wr(s12, 12, 110) in
  let s14 = wr(s13, 13, 95) in
  let s15 = wr(s14, 14, 102) in
  let s16 = wr(s15, 15, 97) in
  let s17 = wr(s16, 16, 99) in
  let s18 = wr(s17, 17, 116) in
  let s19 = wr(s18, 18, 111) in
  let s20 = wr(s19, 19, 114) in
  let s21 = wr(s20, 20, 34) in
  let s22 = wr(s21, 21, 58) in
  let s23 = wr(s22, 22, 32) in
  let s24 = wr(s23, 23, 51) in
  let s25 = wr(s24, 24, 44) in
  let s26 = wr(s25, 25, 32) in
  let s27 = wr(s26, 26, 34) in
  let s28 = wr(s27, 27, 101) in
  let s29 = wr(s28, 28, 110) in
  let s30 = wr(s29, 29, 97) in
  let s31 = wr(s30, 30, 98) in
  let s32 = wr(s31, 31, 108) in
  let s33 = wr(s32, 32, 101) in
  let s34 = wr(s33, 33, 95) in
  let s35 = wr(s34, 34, 121) in
  let s36 = wr(s35, 35, 115) in
  let s37 = wr(s36, 36, 113) in
  let s38 = wr(s37, 37, 108) in
  let s39 = wr(s38, 38, 34) in
  let s40 = wr(s39, 39, 58) in
  let s41 = wr(s40, 40, 32) in
  let s42 = wr(s41, 41, 102) in
  let s43 = wr(s42, 42, 97) in
  let s44 = wr(s43, 43, 108) in
  let s45 = wr(s44, 44, 115) in
  let s46 = wr(s45, 45, 101) in
  let s47 = wr(s46, 46, 125) in
  s47;

fn load_c16(s:ints) -> ints =
  let s0 = wr(s, 512, 72) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 112) in
  let s4 = wr(s3, 3, 103) in
  let s5 = wr(s4, 4, 115) in
  let s6 = wr(s5, 5, 113) in
  let s7 = wr(s6, 6, 108) in
  let s8 = wr(s7, 7, 95) in
  let s9 = wr(s8, 8, 112) in
  let s10 = wr(s9, 9, 114) in
  let s11 = wr(s10, 10, 111) in
  let s12 = wr(s11, 11, 120) in
  let s13 = wr(s12, 12, 121) in
  let s14 = wr(s13, 13, 95) in
  let s15 = wr(s14, 14, 98) in
  let s16 = wr(s15, 15, 105) in
  let s17 = wr(s16, 16, 110) in
  let s18 = wr(s17, 17, 100) in
  let s19 = wr(s18, 18, 95) in
  let s20 = wr(s19, 19, 97) in
  let s21 = wr(s20, 20, 100) in
  let s22 = wr(s21, 21, 100) in
  let s23 = wr(s22, 22, 114) in
  let s24 = wr(s23, 23, 101) in
  let s25 = wr(s24, 24, 115) in
  let s26 = wr(s25, 25, 115) in
  let s27 = wr(s26, 26, 34) in
  let s28 = wr(s27, 27, 58) in
  let s29 = wr(s28, 28, 32) in
  let s30 = wr(s29, 29, 34) in
  let s31 = wr(s30, 30, 58) in
  let s32 = wr(s31, 31, 53) in
  let s33 = wr(s32, 32, 52) in
  let s34 = wr(s33, 33, 51) in
  let s35 = wr(s34, 34, 51) in
  let s36 = wr(s35, 35, 34) in
  let s37 = wr(s36, 36, 44) in
  let s38 = wr(s37, 37, 32) in
  let s39 = wr(s38, 38, 34) in
  let s40 = wr(s39, 39, 99) in
  let s41 = wr(s40, 40, 113) in
  let s42 = wr(s41, 41, 108) in
  let s43 = wr(s42, 42, 95) in
  let s44 = wr(s43, 43, 112) in
  let s45 = wr(s44, 44, 114) in
  let s46 = wr(s45, 45, 111) in
  let s47 = wr(s46, 46, 120) in
  let s48 = wr(s47, 47, 121) in
  let s49 = wr(s48, 48, 95) in
  let s50 = wr(s49, 49, 98) in
  let s51 = wr(s50, 50, 105) in
  let s52 = wr(s51, 51, 110) in
  let s53 = wr(s52, 52, 100) in
  let s54 = wr(s53, 53, 95) in
  let s55 = wr(s54, 54, 97) in
  let s56 = wr(s55, 55, 100) in
  let s57 = wr(s56, 56, 100) in
  let s58 = wr(s57, 57, 114) in
  let s59 = wr(s58, 58, 101) in
  let s60 = wr(s59, 59, 115) in
  let s61 = wr(s60, 60, 115) in
  let s62 = wr(s61, 61, 34) in
  let s63 = wr(s62, 62, 58) in
  let s64 = wr(s63, 63, 32) in
  let s65 = wr(s64, 64, 34) in
  let s66 = wr(s65, 65, 58) in
  let s67 = wr(s66, 66, 57) in
  let s68 = wr(s67, 67, 48) in
  let s69 = wr(s68, 68, 52) in
  let s70 = wr(s69, 69, 50) in
  let s71 = wr(s70, 70, 34) in
  let s72 = wr(s71, 71, 125) in
  s72;

fn load_c17(s:ints) -> ints =
  let s0 = wr(s, 512, 53) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 116) in
  let s4 = wr(s3, 3, 115) in
  let s5 = wr(s4, 4, 101) in
  let s6 = wr(s5, 5, 114) in
  let s7 = wr(s6, 6, 118) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 109) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 115) in
  let s14 = wr(s13, 13, 116) in
  let s15 = wr(s14, 14, 101) in
  let s16 = wr(s15, 15, 114) in
  let s17 = wr(s16, 16, 95) in
  let s18 = wr(s17, 17, 97) in
  let s19 = wr(s18, 18, 100) in
  let s20 = wr(s19, 19, 100) in
  let s21 = wr(s20, 20, 114) in
  let s22 = wr(s21, 21, 115) in
  let s23 = wr(s22, 22, 34) in
  let s24 = wr(s23, 23, 58) in
  let s25 = wr(s24, 24, 32) in
  let s26 = wr(s25, 25, 34) in
  let s27 = wr(s26, 26, 109) in
  let s28 = wr(s27, 27, 49) in
  let s29 = wr(s28, 28, 34) in
  let s30 = wr(s29, 29, 44) in
  let s31 = wr(s30, 30, 32) in
  let s32 = wr(s31, 31, 34) in
  let s33 = wr(s32, 32, 102) in
  let s34 = wr(s33, 33, 115) in
  let s35 = wr(s34, 34, 95) in
  let s36 = wr(s35, 35, 100) in
  let s37 = wr(s36, 36, 97) in
  let s38 = wr(s37, 37, 116) in
  let s39 = wr(s38, 38, 97) in
  let s40 = wr(s39, 39, 95) in
  let s41 = wr(s40, 40, 100) in
  let s42 = wr(s41, 41, 105) in
  let s43 = wr(s42, 42, 114) in
  let s44 = wr(s43, 43, 115) in
  let s45 = wr(s44, 44, 34) in
  let s46 = wr(s45, 45, 58) in
  let s47 = wr(s46, 46, 32) in
  let s48 = wr(s47, 47, 34) in
  let s49 = wr(s48, 48, 47) in
  let s50 = wr(s49, 49, 100) in
  let s51 = wr(s50, 50, 48) in
  let s52 = wr(s51, 51, 34) in
  let s53 = wr(s52, 52, 125) in
  s53;

fn load_c18(s:ints) -> ints =
  let s0 = wr(s, 512, 50) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 112) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 97) in
  let s6 = wr(s5, 5, 99) in
  let s7 = wr(s6, 6, 101) in
  let s8 = wr(s7, 7, 109) in
  let s9 = wr(s8, 8, 101) in
  let s10 = wr(s9, 9, 110) in
  let s11 = wr(s10, 10, 116) in
  let s12 = wr(s11, 11, 95) in
  let s13 = wr(s12, 12, 122) in
  let s14 = wr(s13, 13, 111) in
  let s15 = wr(s14, 14, 110) in
  let s16 = wr(s15, 15, 101) in
  let s17 = wr(s16, 16, 34) in
  let s18 = wr(s17, 17, 58) in
  let s19 = wr(s18, 18, 32) in
  let s20 = wr(s19, 19, 34) in
  let s21 = wr(s20, 20, 122) in
  let s22 = wr(s21, 21, 111) in
  let s23 = wr(s22, 22, 110) in
  let s24 = wr(s23, 23, 101) in
  let s25 = wr(s24, 24, 45) in
  let s26 = wr(s25, 25, 97) in
  let s27 = wr(s26, 26, 34) in
  let s28 = wr(s27, 27, 44) in
  let s29 = wr(s28, 28, 32) in
  let s30 = wr(s29, 29, 34) in
  let s31 = wr(s30, 30, 99) in
  let s32 = wr(s31, 31, 108) in
  let s33 = wr(s32, 32, 117) in
  let s34 = wr(s33, 33, 115) in
  let s35 = wr(s34, 34, 116) in
  let s36 = wr(s35, 35, 101) in
  let s37 = wr(s36, 36, 114) in
  let s38 = wr(s37, 37, 95) in
  let s39 = wr(s38, 38, 110) in
  let s40 = wr(s39, 39, 97) in
  let s41 = wr(s40, 40, 109) in
  let s42 = wr(s41, 41, 101) in
  let s43 = wr(s42, 42, 34) in
  let s44 = wr(s43, 43, 58) in
  let s45 = wr(s44, 44, 32) in
  let s46 = wr(s45, 45, 34) in
  let s47 = wr(s46, 46, 121) in
  let s48 = wr(s47, 47, 98) in
  let s49 = wr(s48, 48, 34) in
  let s50 = wr(s49, 49, 125) in
  s50;

fn load_c19(s:ints) -> ints =
  let s0 = wr(s, 512, 83) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 114) in
  let s4 = wr(s3, 3, 112) in
  let s5 = wr(s4, 4, 99) in
  let s6 = wr(s5, 5, 95) in
  let s7 = wr(s6, 6, 98) in
  let s8 = wr(s7, 7, 105) in
  let s9 = wr(s8, 8, 110) in
  let s10 = wr(s9, 9, 100) in
  let s11 = wr(s10, 10, 95) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 100) in
  let s14 = wr(s13, 13, 100) in
  let s15 = wr(s14, 14, 114) in
  let s16 = wr(s15, 15, 101) in
  let s17 = wr(s16, 16, 115) in
  let s18 = wr(s17, 17, 115) in
  let s19 = wr(s18, 18, 101) in
  let s20 = wr(s19, 19, 115) in
  let s21 = wr(s20, 20, 34) in
  let s22 = wr(s21, 21, 58) in
  let s23 = wr(s22, 22, 32) in
  let s24 = wr(s23, 23, 91) in
  let s25 = wr(s24, 24, 93) in
  let s26 = wr(s25, 25, 44) in
  let s27 = wr(s26, 26, 32) in
  let s28 = wr(s27, 27, 34) in
  let s29 = wr(s28, 28, 115) in
  let s30 = wr(s29, 29, 101) in
  let s31 = wr(s30, 30, 114) in
  let s32 = wr(s31, 31, 118) in
  let s33 = wr(s32, 32, 101) in
  let s34 = wr(s33, 33, 114) in
  let s35 = wr(s34, 34, 95) in
  let s36 = wr(s35, 35, 98) in
  let s37 = wr(s36, 36, 114) in
  let s38 = wr(s37, 37, 111) in
  let s39 = wr(s38, 38, 97) in
  let s40 = wr(s39, 39, 100) in
  let s41 = wr(s40, 40, 99) in
  let s42 = wr(s41, 41, 97) in
  let s43 = wr(s42, 42, 115) in
  let s44 = wr(s43, 43, 116) in
  let s45 = wr(s44, 44, 95) in
  let s46 = wr(s45, 45, 97) in
  let s47 = wr(s46, 46, 100) in
  let s48 = wr(s47, 47, 100) in
  let s49 = wr(s48, 48, 114) in
  let s50 = wr(s49, 49, 101) in
  let s51 = wr(s50, 50, 115) in
  let s52 = wr(s51, 51, 115) in
  let s53 = wr(s52, 52, 101) in
  let s54 = wr(s53, 53, 115) in
  let s55 = wr(s54, 54, 34) in
  let s56 = wr(s55, 55, 58) in
  let s57 = wr(s56, 56, 32) in
  let s58 = wr(s57, 57, 110) in
  let s59 = wr(s58, 58, 117) in
  let s60 = wr(s59, 59, 108) in
  let s61 = wr(s60, 60, 108) in
  let s62 = wr(s61, 61, 44) in
  let s63 = wr(s62, 62, 32) in
  let s64 = wr(s63, 63, 34) in
  let s65 = wr(s64, 64, 101) in
  let s66 = wr(s65, 65, 110) in
  let s67 = wr(s66, 66, 97) in
  let s68 = wr(s67, 67, 98) in
  let s69 = wr(s68, 68, 108) in
  let s70 = wr(s69, 69, 101) in
  let s71 = wr(s70, 70, 95) in
  let s72 = wr(s71, 71, 121) in
  let s73 = wr(s72, 72, 115) in
  let s74 = wr(s73, 73, 113) in
  let s75 = wr(s74, 74, 108) in
  let s76 = wr(s75, 75, 34) in
  let s77 = wr(s76, 76, 58) in
  let s78 = wr(s77, 77, 32) in
  let s79 = wr(s78, 78, 116) in
  let s80 = wr(s79, 79, 114) in
  let s81 = wr(s80, 80, 117) in
  let s82 = wr(s81, 81, 101) in
  let s83 = wr(s82, 82, 125) in
  s83;

fn load_c20(s:ints) -> ints =
  let s0 = wr(s, 512, 0) in
  s0;

fn load_c21(s:ints) -> ints =
  let s0 = wr(s, 512, 7) in
  let s1 = wr(s0, 0, 32) in
  let s2 = wr(s1, 1, 32) in
  let s3 = wr(s2, 2, 32) in
  let s4 = wr(s3, 3, 9) in
  let s5 = wr(s4, 4, 10) in
  let s6 = wr(s5, 5, 32) in
  let s7 = wr(s6, 6, 32) in
  s7;

fn load_c22(s:ints) -> ints =
  let s0 = wr(s, 512, 2) in
  let s1 = wr(s0, 0, 91) in
  let s2 = wr(s1, 1, 93) in
  s2;

fn load_c23(s:ints) -> ints =
  let s0 = wr(s, 512, 3) in
  let s1 = wr(s0, 0, 49) in
  let s2 = wr(s1, 1, 50) in
  let s3 = wr(s2, 2, 51) in
  s3;

fn load_c24(s:ints) -> ints =
  let s0 = wr(s, 512, 5) in
  let s1 = wr(s0, 0, 34) in
  let s2 = wr(s1, 1, 115) in
  let s3 = wr(s2, 2, 116) in
  let s4 = wr(s3, 3, 114) in
  let s5 = wr(s4, 4, 34) in
  s5;

fn load_c25(s:ints) -> ints =
  let s0 = wr(s, 512, 4) in
  let s1 = wr(s0, 0, 116) in
  let s2 = wr(s1, 1, 114) in
  let s3 = wr(s2, 2, 117) in
  let s4 = wr(s3, 3, 101) in
  s4;

fn load_c26(s:ints) -> ints =
  let s0 = wr(s, 512, 1) in
  let s1 = wr(s0, 0, 123) in
  s1;

fn load_c27(s:ints) -> ints =
  let s0 = wr(s, 512, 20) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 99) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 117) in
  let s6 = wr(s5, 5, 115) in
  let s7 = wr(s6, 6, 116) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 110) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 109) in
  let s14 = wr(s13, 13, 101) in
  let s15 = wr(s14, 14, 34) in
  let s16 = wr(s15, 15, 58) in
  let s17 = wr(s16, 16, 32) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 120) in
  let s20 = wr(s19, 19, 34) in
  s20;

fn load_c28(s:ints) -> ints =
  let s0 = wr(s, 512, 30) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 99) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 117) in
  let s6 = wr(s5, 5, 115) in
  let s7 = wr(s6, 6, 116) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 110) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 109) in
  let s14 = wr(s13, 13, 101) in
  let s15 = wr(s14, 14, 34) in
  let s16 = wr(s15, 15, 58) in
  let s17 = wr(s16, 16, 32) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 120) in
  let s20 = wr(s19, 19, 34) in
  let s21 = wr(s20, 20, 125) in
  let s22 = wr(s21, 21, 32) in
  let s23 = wr(s22, 22, 116) in
  let s24 = wr(s23, 23, 114) in
  let s25 = wr(s24, 24, 97) in
  let s26 = wr(s25, 25, 105) in
  let s27 = wr(s26, 26, 108) in
  let s28 = wr(s27, 27, 105) in
  let s29 = wr(s28, 28, 110) in
  let s30 = wr(s29, 29, 103) in
  s30;

fn load_c29(s:ints) -> ints =
  let s0 = wr(s, 512, 20) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 99) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 117) in
  let s6 = wr(s5, 5, 115) in
  let s7 = wr(s6, 6, 116) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 110) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 109) in
  let s14 = wr(s13, 13, 101) in
  let s15 = wr(s14, 14, 34) in
  let s16 = wr(s15, 15, 32) in
  let s17 = wr(s16, 16, 34) in
  let s18 = wr(s17, 17, 120) in
  let s19 = wr(s18, 18, 34) in
  let s20 = wr(s19, 19, 125) in
  s20;

fn load_c30(s:ints) -> ints =
  let s0 = wr(s, 512, 18) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 117) in
  let s4 = wr(s3, 3, 110) in
  let s5 = wr(s4, 4, 107) in
  let s6 = wr(s5, 5, 110) in
  let s7 = wr(s6, 6, 111) in
  let s8 = wr(s7, 7, 119) in
  let s9 = wr(s8, 8, 110) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 107) in
  let s12 = wr(s11, 11, 101) in
  let s13 = wr(s12, 12, 121) in
  let s14 = wr(s13, 13, 34) in
  let s15 = wr(s14, 14, 58) in
  let s16 = wr(s15, 15, 32) in
  let s17 = wr(s16, 16, 49) in
  let s18 = wr(s17, 17, 125) in
  s18;

fn load_c31(s:ints) -> ints =
  let s0 = wr(s, 512, 21) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 99) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 117) in
  let s6 = wr(s5, 5, 115) in
  let s7 = wr(s6, 6, 116) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 105) in
  let s12 = wr(s11, 11, 100) in
  let s13 = wr(s12, 12, 34) in
  let s14 = wr(s13, 13, 58) in
  let s15 = wr(s14, 14, 32) in
  let s16 = wr(s15, 15, 34) in
  let s17 = wr(s16, 16, 97) in
  let s18 = wr(s17, 17, 98) in
  let s19 = wr(s18, 18, 99) in
  let s20 = wr(s19, 19, 34) in
  let s21 = wr(s20, 20, 125) in
  s21;

fn load_c32(s:ints) -> ints =
  let s0 = wr(s, 512, 33) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 99) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 117) in
  let s6 = wr(s5, 5, 115) in
  let s7 = wr(s6, 6, 116) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 110) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 109) in
  let s14 = wr(s13, 13, 101) in
  let s15 = wr(s14, 14, 34) in
  let s16 = wr(s15, 15, 58) in
  let s17 = wr(s16, 16, 32) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 97) in
  let s20 = wr(s19, 19, 34) in
  let s21 = wr(s20, 20, 44) in
  let s22 = wr(s21, 21, 32) in
  let s23 = wr(s22, 22, 34) in
  let s24 = wr(s23, 23, 98) in
  let s25 = wr(s24, 24, 111) in
  let s26 = wr(s25, 25, 103) in
  let s27 = wr(s26, 26, 117) in
  let s28 = wr(s27, 27, 115) in
  let s29 = wr(s28, 28, 34) in
  let s30 = wr(s29, 29, 58) in
  let s31 = wr(s30, 30, 32) in
  let s32 = wr(s31, 31, 50) in
  let s33 = wr(s32, 32, 125) in
  s33;

fn load_c33(s:ints) -> ints =
  let s0 = wr(s, 512, 14) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 112) in
  let s4 = wr(s3, 3, 111) in
  let s5 = wr(s4, 4, 114) in
  let s6 = wr(s5, 5, 116) in
  let s7 = wr(s6, 6, 34) in
  let s8 = wr(s7, 7, 58) in
  let s9 = wr(s8, 8, 32) in
  let s10 = wr(s9, 9, 53) in
  let s11 = wr(s10, 10, 52) in
  let s12 = wr(s11, 11, 51) in
  let s13 = wr(s12, 12, 51) in
  let s14 = wr(s13, 13, 125) in
  s14;

fn load_c34(s:ints) -> ints =
  let s0 = wr(s, 512, 42) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 99) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 117) in
  let s6 = wr(s5, 5, 115) in
  let s7 = wr(s6, 6, 116) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 110) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 109) in
  let s14 = wr(s13, 13, 101) in
  let s15 = wr(s14, 14, 34) in
  let s16 = wr(s15, 15, 58) in
  let s17 = wr(s16, 16, 32) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 97) in
  let s20 = wr(s19, 19, 34) in
  let s21 = wr(s20, 20, 44) in
  let s22 = wr(s21, 21, 32) in
  let s23 = wr(s22, 22, 34) in
  let s24 = wr(s23, 23, 99) in
  let s25 = wr(s24, 24, 108) in
  let s26 = wr(s25, 25, 117) in
  let s27 = wr(s26, 26, 115) in
  let s28 = wr(s27, 27, 116) in
  let s29 = wr(s28, 28, 101) in
  let s30 = wr(s29, 29, 114) in
  let s31 = wr(s30, 30, 95) in
  let s32 = wr(s31, 31, 110) in
  let s33 = wr(s32, 32, 97) in
  let s34 = wr(s33, 33, 109) in
  let s35 = wr(s34, 34, 101) in
  let s36 = wr(s35, 35, 34) in
  let s37 = wr(s36, 36, 58) in
  let s38 = wr(s37, 37, 32) in
  let s39 = wr(s38, 38, 34) in
  let s40 = wr(s39, 39, 98) in
  let s41 = wr(s40, 40, 34) in
  let s42 = wr(s41, 41, 125) in
  s42;

fn load_c35(s:ints) -> ints =
  let s0 = wr(s, 512, 50) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 114) in
  let s4 = wr(s3, 3, 101) in
  let s5 = wr(s4, 4, 112) in
  let s6 = wr(s5, 5, 108) in
  let s7 = wr(s6, 6, 105) in
  let s8 = wr(s7, 7, 99) in
  let s9 = wr(s8, 8, 97) in
  let s10 = wr(s9, 9, 116) in
  let s11 = wr(s10, 10, 105) in
  let s12 = wr(s11, 11, 111) in
  let s13 = wr(s12, 12, 110) in
  let s14 = wr(s13, 13, 95) in
  let s15 = wr(s14, 14, 102) in
  let s16 = wr(s15, 15, 97) in
  let s17 = wr(s16, 16, 99) in
  let s18 = wr(s17, 17, 116) in
  let s19 = wr(s18, 18, 111) in
  let s20 = wr(s19, 19, 114) in
  let s21 = wr(s20, 20, 34) in
  let s22 = wr(s21, 21, 58) in
  let s23 = wr(s22, 22, 32) in
  let s24 = wr(s23, 23, 49) in
  let s25 = wr(s24, 24, 44) in
  let s26 = wr(s25, 25, 32) in
  let s27 = wr(s26, 26, 34) in
  let s28 = wr(s27, 27, 114) in
  let s29 = wr(s28, 28, 101) in
  let s30 = wr(s29, 29, 112) in
  let s31 = wr(s30, 30, 108) in
  let s32 = wr(s31, 31, 105) in
  let s33 = wr(s32, 32, 99) in
  let s34 = wr(s33, 33, 97) in
  let s35 = wr(s34, 34, 116) in
  let s36 = wr(s35, 35, 105) in
  let s37 = wr(s36, 36, 111) in
  let s38 = wr(s37, 37, 110) in
  let s39 = wr(s38, 38, 95) in
  let s40 = wr(s39, 39, 102) in
  let s41 = wr(s40, 40, 97) in
  let s42 = wr(s41, 41, 99) in
  let s43 = wr(s42, 42, 116) in
  let s44 = wr(s43, 43, 111) in
  let s45 = wr(s44, 44, 114) in
  let s46 = wr(s45, 45, 34) in
  let s47 = wr(s46, 46, 58) in
  let s48 = wr(s47, 47, 32) in
  let s49 = wr(s48, 48, 51) in
  let s50 = wr(s49, 49, 125) in
  s50;

fn load_c36(s:ints) -> ints =
  let s0 = wr(s, 512, 78) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 112) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 97) in
  let s6 = wr(s5, 5, 99) in
  let s7 = wr(s6, 6, 101) in
  let s8 = wr(s7, 7, 109) in
  let s9 = wr(s8, 8, 101) in
  let s10 = wr(s9, 9, 110) in
  let s11 = wr(s10, 10, 116) in
  let s12 = wr(s11, 11, 95) in
  let s13 = wr(s12, 12, 99) in
  let s14 = wr(s13, 13, 108) in
  let s15 = wr(s14, 14, 111) in
  let s16 = wr(s15, 15, 117) in
  let s17 = wr(s16, 16, 100) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 58) in
  let s20 = wr(s19, 19, 32) in
  let s21 = wr(s20, 20, 34) in
  let s22 = wr(s21, 21, 97) in
  let s23 = wr(s22, 22, 119) in
  let s24 = wr(s23, 23, 115) in
  let s25 = wr(s24, 24, 34) in
  let s26 = wr(s25, 25, 44) in
  let s27 = wr(s26, 26, 32) in
  let s28 = wr(s27, 27, 34) in
  let s29 = wr(s28, 28, 112) in
  let s30 = wr(s29, 29, 108) in
  let s31 = wr(s30, 30, 97) in
  let s32 = wr(s31, 31, 99) in
  let s33 = wr(s32, 32, 101) in
  let s34 = wr(s33, 33, 109) in
  let s35 = wr(s34, 34, 101) in
  let s36 = wr(s35, 35, 110) in
  let s37 = wr(s36, 36, 116) in
  let s38 = wr(s37, 37, 95) in
  let s39 = wr(s38, 38, 114) in
  let s40 = wr(s39, 39, 101) in
  let s41 = wr(s40, 40, 103) in
  let s42 = wr(s41, 41, 105) in
  let s43 = wr(s42, 42, 111) in
  let s44 = wr(s43, 43, 110) in
  let s45 = wr(s44, 44, 34) in
  let s46 = wr(s45, 45, 58) in
  let s47 = wr(s46, 46, 32) in
  let s48 = wr(s47, 47, 34) in
  let s49 = wr(s48, 48, 117) in
  let s50 = wr(s49, 49, 115) in
  let s51 = wr(s50, 50, 34) in
  let s52 = wr(s51, 51, 44) in
  let s53 = wr(s52, 52, 32) in
  let s54 = wr(s53, 53, 34) in
  let s55 = wr(s54, 54, 112) in
  let s56 = wr(s55, 55, 108) in
  let s57 = wr(s56, 56, 97) in
  let s58 = wr(s57, 57, 99) in
  let s59 = wr(s58, 58, 101) in
  let s60 = wr(s59, 59, 109) in
  let s61 = wr(s60, 60, 101) in
  let s62 = wr(s61, 61, 110) in
  let s63 = wr(s62, 62, 116) in
  let s64 = wr(s63, 63, 95) in
  let s65 = wr(s64, 64, 99) in
  let s66 = wr(s65, 65, 108) in
  let s67 = wr(s66, 66, 111) in
  let s68 = wr(s67, 67, 117) in
  let s69 = wr(s68, 68, 100) in
  let s70 = wr(s69, 69, 34) in
  let s71 = wr(s70, 70, 58) in
  let s72 = wr(s71, 71, 32) in
  let s73 = wr(s72, 72, 34) in
  let s74 = wr(s73, 73, 103) in
  let s75 = wr(s74, 74, 99) in
  let s76 = wr(s75, 75, 112) in
  let s77 = wr(s76, 76, 34) in
  let s78 = wr(s77, 77, 125) in
  s78;

fn load_c37(s:ints) -> ints =
  let s0 = wr(s, 512, 43) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 101) in
  let s4 = wr(s3, 3, 110) in
  let s5 = wr(s4, 4, 97) in
  let s6 = wr(s5, 5, 98) in
  let s7 = wr(s6, 6, 108) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 95) in
  let s10 = wr(s9, 9, 121) in
  let s11 = wr(s10, 10, 115) in
  let s12 = wr(s11, 11, 113) in
  let s13 = wr(s12, 12, 108) in
  let s14 = wr(s13, 13, 34) in
  let s15 = wr(s14, 14, 58) in
  let s16 = wr(s15, 15, 32) in
  let s17 = wr(s16, 16, 116) in
  let s18 = wr(s17, 17, 114) in
  let s19 = wr(s18, 18, 117) in
  let s20 = wr(s19, 19, 101) in
  let s21 = wr(s20, 20, 44) in
  let s22 = wr(s21, 21, 32) in
  let s23 = wr(s22, 22, 34) in
  let s24 = wr(s23, 23, 101) in
  let s25 = wr(s24, 24, 110) in
  let s26 = wr(s25, 25, 97) in
  let s27 = wr(s26, 26, 98) in
  let s28 = wr(s27, 27, 108) in
  let s29 = wr(s28, 28, 101) in
  let s30 = wr(s29, 29, 95) in
  let s31 = wr(s30, 30, 121) in
  let s32 = wr(s31, 31, 115) in
  let s33 = wr(s32, 32, 113) in
  let s34 = wr(s33, 33, 108) in
  let s35 = wr(s34, 34, 34) in
  let s36 = wr(s35, 35, 58) in
  let s37 = wr(s36, 36, 32) in
  let s38 = wr(s37, 37, 102) in
  let s39 = wr(s38, 38, 97) in
  let s40 = wr(s39, 39, 108) in
  let s41 = wr(s40, 40, 115) in
  let s42 = wr(s41, 41, 101) in
  let s43 = wr(s42, 42, 125) in
  s43;

fn load_c38(s:ints) -> ints =
  let s0 = wr(s, 512, 22) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 99) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 117) in
  let s6 = wr(s5, 5, 115) in
  let s7 = wr(s6, 6, 116) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 110) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 109) in
  let s14 = wr(s13, 13, 101) in
  let s15 = wr(s14, 14, 34) in
  let s16 = wr(s15, 15, 58) in
  let s17 = wr(s16, 16, 32) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 97) in
  let s20 = wr(s19, 19, 34) in
  let s21 = wr(s20, 20, 44) in
  let s22 = wr(s21, 21, 125) in
  s22;

fn load_c39(s:ints) -> ints =
  let s0 = wr(s, 512, 48) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 114) in
  let s4 = wr(s3, 3, 101) in
  let s5 = wr(s4, 4, 112) in
  let s6 = wr(s5, 5, 108) in
  let s7 = wr(s6, 6, 105) in
  let s8 = wr(s7, 7, 99) in
  let s9 = wr(s8, 8, 97) in
  let s10 = wr(s9, 9, 116) in
  let s11 = wr(s10, 10, 105) in
  let s12 = wr(s11, 11, 111) in
  let s13 = wr(s12, 12, 110) in
  let s14 = wr(s13, 13, 95) in
  let s15 = wr(s14, 14, 102) in
  let s16 = wr(s15, 15, 97) in
  let s17 = wr(s16, 16, 99) in
  let s18 = wr(s17, 17, 116) in
  let s19 = wr(s18, 18, 111) in
  let s20 = wr(s19, 19, 114) in
  let s21 = wr(s20, 20, 34) in
  let s22 = wr(s21, 21, 58) in
  let s23 = wr(s22, 22, 32) in
  let s24 = wr(s23, 23, 51) in
  let s25 = wr(s24, 24, 44) in
  let s26 = wr(s25, 25, 32) in
  let s27 = wr(s26, 26, 34) in
  let s28 = wr(s27, 27, 101) in
  let s29 = wr(s28, 28, 110) in
  let s30 = wr(s29, 29, 97) in
  let s31 = wr(s30, 30, 98) in
  let s32 = wr(s31, 31, 108) in
  let s33 = wr(s32, 32, 101) in
  let s34 = wr(s33, 33, 95) in
  let s35 = wr(s34, 34, 121) in
  let s36 = wr(s35, 35, 115) in
  let s37 = wr(s36, 36, 113) in
  let s38 = wr(s37, 37, 108) in
  let s39 = wr(s38, 38, 34) in
  let s40 = wr(s39, 39, 58) in
  let s41 = wr(s40, 40, 32) in
  let s42 = wr(s41, 41, 116) in
  let s43 = wr(s42, 42, 114) in
  let s44 = wr(s43, 43, 117) in
  let s45 = wr(s44, 44, 101) in
  let s46 = wr(s45, 45, 44) in
  let s47 = wr(s46, 46, 32) in
  let s48 = wr(s47, 47, 125) in
  s48;

fn load_c40(s:ints) -> ints =
  let s0 = wr(s, 512, 23) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 99) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 117) in
  let s6 = wr(s5, 5, 115) in
  let s7 = wr(s6, 6, 116) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 110) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 109) in
  let s14 = wr(s13, 13, 101) in
  let s15 = wr(s14, 14, 34) in
  let s16 = wr(s15, 15, 58) in
  let s17 = wr(s16, 16, 32) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 97) in
  let s20 = wr(s19, 19, 1) in
  let s21 = wr(s20, 20, 98) in
  let s22 = wr(s21, 21, 34) in
  let s23 = wr(s22, 22, 125) in
  s23;

fn load_c41(s:ints) -> ints =
  let s0 = wr(s, 512, 23) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 99) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 117) in
  let s6 = wr(s5, 5, 115) in
  let s7 = wr(s6, 6, 116) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 110) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 109) in
  let s14 = wr(s13, 13, 101) in
  let s15 = wr(s14, 14, 34) in
  let s16 = wr(s15, 15, 58) in
  let s17 = wr(s16, 16, 32) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 97) in
  let s20 = wr(s19, 19, 13) in
  let s21 = wr(s20, 20, 98) in
  let s22 = wr(s21, 21, 34) in
  let s23 = wr(s22, 22, 125) in
  s23;

fn load_c42(s:ints) -> ints =
  let s0 = wr(s, 512, 47) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 34) in
  let s3 = wr(s2, 2, 99) in
  let s4 = wr(s3, 3, 108) in
  let s5 = wr(s4, 4, 117) in
  let s6 = wr(s5, 5, 115) in
  let s7 = wr(s6, 6, 116) in
  let s8 = wr(s7, 7, 101) in
  let s9 = wr(s8, 8, 114) in
  let s10 = wr(s9, 9, 95) in
  let s11 = wr(s10, 10, 110) in
  let s12 = wr(s11, 11, 97) in
  let s13 = wr(s12, 12, 109) in
  let s14 = wr(s13, 13, 101) in
  let s15 = wr(s14, 14, 34) in
  let s16 = wr(s15, 15, 58) in
  let s17 = wr(s16, 16, 32) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 97) in
  let s20 = wr(s19, 19, 34) in
  let s21 = wr(s20, 20, 44) in
  let s22 = wr(s21, 21, 44) in
  let s23 = wr(s22, 22, 32) in
  let s24 = wr(s23, 23, 34) in
  let s25 = wr(s24, 24, 114) in
  let s26 = wr(s25, 25, 101) in
  let s27 = wr(s26, 26, 112) in
  let s28 = wr(s27, 27, 108) in
  let s29 = wr(s28, 28, 105) in
  let s30 = wr(s29, 29, 99) in
  let s31 = wr(s30, 30, 97) in
  let s32 = wr(s31, 31, 116) in
  let s33 = wr(s32, 32, 105) in
  let s34 = wr(s33, 33, 111) in
  let s35 = wr(s34, 34, 110) in
  let s36 = wr(s35, 35, 95) in
  let s37 = wr(s36, 36, 102) in
  let s38 = wr(s37, 37, 97) in
  let s39 = wr(s38, 38, 99) in
  let s40 = wr(s39, 39, 116) in
  let s41 = wr(s40, 40, 111) in
  let s42 = wr(s41, 41, 114) in
  let s43 = wr(s42, 42, 34) in
  let s44 = wr(s43, 43, 58) in
  let s45 = wr(s44, 44, 32) in
  let s46 = wr(s45, 45, 51) in
  let s47 = wr(s46, 46, 125) in
  s47;

fn load_c43(s:ints) -> ints =
  let s0 = wr(s, 512, 19) in
  let s1 = wr(s0, 0, 123) in
  let s2 = wr(s1, 1, 99) in
  let s3 = wr(s2, 2, 108) in
  let s4 = wr(s3, 3, 117) in
  let s5 = wr(s4, 4, 115) in
  let s6 = wr(s5, 5, 116) in
  let s7 = wr(s6, 6, 101) in
  let s8 = wr(s7, 7, 114) in
  let s9 = wr(s8, 8, 95) in
  let s10 = wr(s9, 9, 110) in
  let s11 = wr(s10, 10, 97) in
  let s12 = wr(s11, 11, 109) in
  let s13 = wr(s12, 12, 101) in
  let s14 = wr(s13, 13, 58) in
  let s15 = wr(s14, 14, 32) in
  let s16 = wr(s15, 15, 34) in
  let s17 = wr(s16, 16, 97) in
  let s18 = wr(s17, 17, 34) in
  let s19 = wr(s18, 18, 125) in
  s19;

fn run_all_tests(s:ints) -> ints =
  let l0 = load_c0(s) in
  let w0 = run_validate(l0) in
  let r0 = record_test(w0, 0, 0) in
  let l1 = load_c1(r0) in
  let w1 = run_validate(l1) in
  let r1 = record_test(w1, 1, 0) in
  let l2 = load_c2(r1) in
  let w2 = run_validate(l2) in
  let r2 = record_test(w2, 2, 0) in
  let l3 = load_c3(r2) in
  let w3 = run_validate(l3) in
  let r3 = record_test(w3, 3, 0) in
  let l4 = load_c4(r3) in
  let w4 = run_validate(l4) in
  let r4 = record_test(w4, 4, 0) in
  let l5 = load_c5(r4) in
  let w5 = run_validate(l5) in
  let r5 = record_test(w5, 5, 0) in
  let l6 = load_c6(r5) in
  let w6 = run_validate(l6) in
  let r6 = record_test(w6, 6, 0) in
  let l7 = load_c7(r6) in
  let w7 = run_validate(l7) in
  let r7 = record_test(w7, 7, 0) in
  let l8 = load_c8(r7) in
  let w8 = run_validate(l8) in
  let r8 = record_test(w8, 8, 0) in
  let l9 = load_c9(r8) in
  let w9 = run_validate(l9) in
  let r9 = record_test(w9, 9, 0) in
  let l10 = load_c10(r9) in
  let w10 = run_validate(l10) in
  let r10 = record_test(w10, 10, 0) in
  let l11 = load_c11(r10) in
  let w11 = run_validate(l11) in
  let r11 = record_test(w11, 11, 0) in
  let l12 = load_c12(r11) in
  let w12 = run_validate(l12) in
  let r12 = record_test(w12, 12, 0) in
  let l13 = load_c13(r12) in
  let w13 = run_validate(l13) in
  let r13 = record_test(w13, 13, 0) in
  let l14 = load_c14(r13) in
  let w14 = run_validate(l14) in
  let r14 = record_test(w14, 14, 0) in
  let l15 = load_c15(r14) in
  let w15 = run_validate(l15) in
  let r15 = record_test(w15, 15, 0) in
  let l16 = load_c16(r15) in
  let w16 = run_validate(l16) in
  let r16 = record_test(w16, 16, 0) in
  let l17 = load_c17(r16) in
  let w17 = run_validate(l17) in
  let r17 = record_test(w17, 17, 0) in
  let l18 = load_c18(r17) in
  let w18 = run_validate(l18) in
  let r18 = record_test(w18, 18, 0) in
  let l19 = load_c19(r18) in
  let w19 = run_validate(l19) in
  let r19 = record_test(w19, 19, 0) in
  let l20 = load_c20(r19) in
  let w20 = run_validate(l20) in
  let r20 = record_test(w20, 20, 1) in
  let l21 = load_c21(r20) in
  let w21 = run_validate(l21) in
  let r21 = record_test(w21, 21, 1) in
  let l22 = load_c22(r21) in
  let w22 = run_validate(l22) in
  let r22 = record_test(w22, 22, 2) in
  let l23 = load_c23(r22) in
  let w23 = run_validate(l23) in
  let r23 = record_test(w23, 23, 2) in
  let l24 = load_c24(r23) in
  let w24 = run_validate(l24) in
  let r24 = record_test(w24, 24, 2) in
  let l25 = load_c25(r24) in
  let w25 = run_validate(l25) in
  let r25 = record_test(w25, 25, 2) in
  let l26 = load_c26(r25) in
  let w26 = run_validate(l26) in
  let r26 = record_test(w26, 26, 3) in
  let l27 = load_c27(r26) in
  let w27 = run_validate(l27) in
  let r27 = record_test(w27, 27, 3) in
  let l28 = load_c28(r27) in
  let w28 = run_validate(l28) in
  let r28 = record_test(w28, 28, 3) in
  let l29 = load_c29(r28) in
  let w29 = run_validate(l29) in
  let r29 = record_test(w29, 29, 3) in
  let l30 = load_c30(r29) in
  let w30 = run_validate(l30) in
  let r30 = record_test(w30, 30, 4) in
  let l31 = load_c31(r30) in
  let w31 = run_validate(l31) in
  let r31 = record_test(w31, 31, 4) in
  let l32 = load_c32(r31) in
  let w32 = run_validate(l32) in
  let r32 = record_test(w32, 32, 4) in
  let l33 = load_c33(r32) in
  let w33 = run_validate(l33) in
  let r33 = record_test(w33, 33, 4) in
  let l34 = load_c34(r33) in
  let w34 = run_validate(l34) in
  let r34 = record_test(w34, 34, 5) in
  let l35 = load_c35(r34) in
  let w35 = run_validate(l35) in
  let r35 = record_test(w35, 35, 5) in
  let l36 = load_c36(r35) in
  let w36 = run_validate(l36) in
  let r36 = record_test(w36, 36, 5) in
  let l37 = load_c37(r36) in
  let w37 = run_validate(l37) in
  let r37 = record_test(w37, 37, 5) in
  let l38 = load_c38(r37) in
  let w38 = run_validate(l38) in
  let r38 = record_test(w38, 38, 6) in
  let l39 = load_c39(r38) in
  let w39 = run_validate(l39) in
  let r39 = record_test(w39, 39, 6) in
  let l40 = load_c40(r39) in
  let w40 = run_validate(l40) in
  let r40 = record_test(w40, 40, 7) in
  let l41 = load_c41(r40) in
  let w41 = run_validate(l41) in
  let r41 = record_test(w41, 41, 7) in
  let l42 = load_c42(r41) in
  let w42 = run_validate(l42) in
  let r42 = record_test(w42, 42, 8) in
  let l43 = load_c43(r42) in
  let w43 = run_validate(l43) in
  let r43 = record_test(w43, 43, 8) in
  r43;

fn sum_pass(s:ints, i:int) -> ints =
  let acc = rd(s, 4002) in
  let v = rd(s, 3000 + i) in
  wr(s, 4002, acc + v);

fn write_header(s:ints) -> ints =
  let a = wr(s, 4000, 1497515074) in
  let b = wr(a, 4001, 44) in
  wr(b, 4003, 1);

fn main(s:ints) -> ints =
  let s1 = run_all_tests(s) in
  let s2 = wr(s1, 4002, 0) in
  let s3 = iterate(sum_pass, 44, s2) in
  write_header(s3);
