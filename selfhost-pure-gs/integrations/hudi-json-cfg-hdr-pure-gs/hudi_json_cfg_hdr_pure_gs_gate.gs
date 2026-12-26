// hudi_json_cfg_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc ELF64 validator for Apache Hudi table properties JSON configs.
// Strict RFC 8259 JSON root object, 12 allowlisted top-level keys,
// duplicate top-level key rejection (staged slot 582 -> mask slot 580),
// key buffer slots 540..571 (up to 32 bytes),
// trailing-comma rejection, unquoted-key & control-byte rejection.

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
  (rd(s, 530) == 17 && rd(s, 540) == 104 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 100 && rd(s, 544) == 105 && rd(s, 545) == 101 && rd(s, 546) == 46 && rd(s, 547) == 116 && rd(s, 548) == 97 && rd(s, 549) == 98 && rd(s, 550) == 108 && rd(s, 551) == 101 && rd(s, 552) == 46 && rd(s, 553) == 110 && rd(s, 554) == 97 && rd(s, 555) == 109 && rd(s, 556) == 101) ? 1 :
  (rd(s, 530) == 17 && rd(s, 540) == 104 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 100 && rd(s, 544) == 105 && rd(s, 545) == 101 && rd(s, 546) == 46 && rd(s, 547) == 116 && rd(s, 548) == 97 && rd(s, 549) == 98 && rd(s, 550) == 108 && rd(s, 551) == 101 && rd(s, 552) == 46 && rd(s, 553) == 116 && rd(s, 554) == 121 && rd(s, 555) == 112 && rd(s, 556) == 101) ? 2 :
  (rd(s, 530) == 20 && rd(s, 540) == 104 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 100 && rd(s, 544) == 105 && rd(s, 545) == 101 && rd(s, 546) == 46 && rd(s, 547) == 116 && rd(s, 548) == 97 && rd(s, 549) == 98 && rd(s, 550) == 108 && rd(s, 551) == 101 && rd(s, 552) == 46 && rd(s, 553) == 118 && rd(s, 554) == 101 && rd(s, 555) == 114 && rd(s, 556) == 115 && rd(s, 557) == 105 && rd(s, 558) == 111 && rd(s, 559) == 110) ? 4 :
  (rd(s, 530) == 29 && rd(s, 540) == 104 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 100 && rd(s, 544) == 105 && rd(s, 545) == 101 && rd(s, 546) == 46 && rd(s, 547) == 116 && rd(s, 548) == 97 && rd(s, 549) == 98 && rd(s, 550) == 108 && rd(s, 551) == 101 && rd(s, 552) == 46 && rd(s, 553) == 98 && rd(s, 554) == 97 && rd(s, 555) == 115 && rd(s, 556) == 101 && rd(s, 557) == 46 && rd(s, 558) == 102 && rd(s, 559) == 105 && rd(s, 560) == 108 && rd(s, 561) == 101 && rd(s, 562) == 46 && rd(s, 563) == 102 && rd(s, 564) == 111 && rd(s, 565) == 114 && rd(s, 566) == 109 && rd(s, 567) == 97 && rd(s, 568) == 116) ? 8 :
  (rd(s, 530) == 31 && rd(s, 540) == 104 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 100 && rd(s, 544) == 105 && rd(s, 545) == 101 && rd(s, 546) == 46 && rd(s, 547) == 116 && rd(s, 548) == 97 && rd(s, 549) == 98 && rd(s, 550) == 108 && rd(s, 551) == 101 && rd(s, 552) == 46 && rd(s, 553) == 107 && rd(s, 554) == 101 && rd(s, 555) == 121 && rd(s, 556) == 103 && rd(s, 557) == 101 && rd(s, 558) == 110 && rd(s, 559) == 101 && rd(s, 560) == 114 && rd(s, 561) == 97 && rd(s, 562) == 116 && rd(s, 563) == 111 && rd(s, 564) == 114 && rd(s, 565) == 46 && rd(s, 566) == 99 && rd(s, 567) == 108 && rd(s, 568) == 97 && rd(s, 569) == 115 && rd(s, 570) == 115) ? 16 :
  (rd(s, 530) == 29 && rd(s, 540) == 104 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 100 && rd(s, 544) == 105 && rd(s, 545) == 101 && rd(s, 546) == 46 && rd(s, 547) == 116 && rd(s, 548) == 97 && rd(s, 549) == 98 && rd(s, 550) == 108 && rd(s, 551) == 101 && rd(s, 552) == 46 && rd(s, 553) == 114 && rd(s, 554) == 101 && rd(s, 555) == 99 && rd(s, 556) == 111 && rd(s, 557) == 114 && rd(s, 558) == 100 && rd(s, 559) == 107 && rd(s, 560) == 101 && rd(s, 561) == 121 && rd(s, 562) == 46 && rd(s, 563) == 102 && rd(s, 564) == 105 && rd(s, 565) == 101 && rd(s, 566) == 108 && rd(s, 567) == 100 && rd(s, 568) == 115) ? 32 :
  (rd(s, 530) == 29 && rd(s, 540) == 104 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 100 && rd(s, 544) == 105 && rd(s, 545) == 101 && rd(s, 546) == 46 && rd(s, 547) == 116 && rd(s, 548) == 97 && rd(s, 549) == 98 && rd(s, 550) == 108 && rd(s, 551) == 101 && rd(s, 552) == 46 && rd(s, 553) == 112 && rd(s, 554) == 97 && rd(s, 555) == 114 && rd(s, 556) == 116 && rd(s, 557) == 105 && rd(s, 558) == 116 && rd(s, 559) == 105 && rd(s, 560) == 111 && rd(s, 561) == 110 && rd(s, 562) == 46 && rd(s, 563) == 102 && rd(s, 564) == 105 && rd(s, 565) == 101 && rd(s, 566) == 108 && rd(s, 567) == 100 && rd(s, 568) == 115) ? 64 :
  (rd(s, 530) == 29 && rd(s, 540) == 104 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 100 && rd(s, 544) == 105 && rd(s, 545) == 101 && rd(s, 546) == 46 && rd(s, 547) == 116 && rd(s, 548) == 97 && rd(s, 549) == 98 && rd(s, 550) == 108 && rd(s, 551) == 101 && rd(s, 552) == 46 && rd(s, 553) == 112 && rd(s, 554) == 114 && rd(s, 555) == 101 && rd(s, 556) == 99 && rd(s, 557) == 111 && rd(s, 558) == 109 && rd(s, 559) == 98 && rd(s, 560) == 105 && rd(s, 561) == 110 && rd(s, 562) == 101 && rd(s, 563) == 46 && rd(s, 564) == 102 && rd(s, 565) == 105 && rd(s, 566) == 101 && rd(s, 567) == 108 && rd(s, 568) == 100) ? 128 :
  (rd(s, 530) == 21 && rd(s, 540) == 104 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 100 && rd(s, 544) == 105 && rd(s, 545) == 101 && rd(s, 546) == 46 && rd(s, 547) == 116 && rd(s, 548) == 97 && rd(s, 549) == 98 && rd(s, 550) == 108 && rd(s, 551) == 101 && rd(s, 552) == 46 && rd(s, 553) == 99 && rd(s, 554) == 104 && rd(s, 555) == 101 && rd(s, 556) == 99 && rd(s, 557) == 107 && rd(s, 558) == 115 && rd(s, 559) == 117 && rd(s, 560) == 109) ? 256 :
  (rd(s, 530) == 24 && rd(s, 540) == 104 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 100 && rd(s, 544) == 105 && rd(s, 545) == 101 && rd(s, 546) == 46 && rd(s, 547) == 97 && rd(s, 548) == 114 && rd(s, 549) == 99 && rd(s, 550) == 104 && rd(s, 551) == 105 && rd(s, 552) == 118 && rd(s, 553) == 101 && rd(s, 554) == 108 && rd(s, 555) == 111 && rd(s, 556) == 103 && rd(s, 557) == 46 && rd(s, 558) == 102 && rd(s, 559) == 111 && rd(s, 560) == 108 && rd(s, 561) == 100 && rd(s, 562) == 101 && rd(s, 563) == 114) ? 512 :
  (rd(s, 530) == 30 && rd(s, 540) == 104 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 100 && rd(s, 544) == 105 && rd(s, 545) == 101 && rd(s, 546) == 46 && rd(s, 547) == 116 && rd(s, 548) == 105 && rd(s, 549) == 109 && rd(s, 550) == 101 && rd(s, 551) == 108 && rd(s, 552) == 105 && rd(s, 553) == 110 && rd(s, 554) == 101 && rd(s, 555) == 46 && rd(s, 556) == 108 && rd(s, 557) == 97 && rd(s, 558) == 121 && rd(s, 559) == 111 && rd(s, 560) == 117 && rd(s, 561) == 116 && rd(s, 562) == 46 && rd(s, 563) == 118 && rd(s, 564) == 101 && rd(s, 565) == 114 && rd(s, 566) == 115 && rd(s, 567) == 105 && rd(s, 568) == 111 && rd(s, 569) == 110) ? 1024 :
  (rd(s, 530) == 20 && rd(s, 540) == 104 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 100 && rd(s, 544) == 105 && rd(s, 545) == 101 && rd(s, 546) == 46 && rd(s, 547) == 100 && rd(s, 548) == 97 && rd(s, 549) == 116 && rd(s, 550) == 97 && rd(s, 551) == 98 && rd(s, 552) == 97 && rd(s, 553) == 115 && rd(s, 554) == 101 && rd(s, 555) == 46 && rd(s, 556) == 110 && rd(s, 557) == 97 && rd(s, 558) == 109 && rd(s, 559) == 101) ? 2048 :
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
  let s1 = (kl < 32) ? wr(s, 540 + kl, c) : s in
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
  let v0 = wr(s, 512, 2) in
  let v1 = wr(v0, 0, 123) in
  wr(v1, 1, 125);

fn load_c1(s:ints) -> ints =
  let v0 = wr(s, 512, 5) in
  let v1 = wr(v0, 0, 32) in
  let v2 = wr(v1, 1, 123) in
  let v3 = wr(v2, 2, 32) in
  let v4 = wr(v3, 3, 125) in
  wr(v4, 4, 32);

fn load_c2(s:ints) -> ints =
  let v0 = wr(s, 512, 26) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 116) in
  let v24 = wr(v23, 23, 49) in
  let v25 = wr(v24, 24, 34) in
  wr(v25, 25, 125);

fn load_c3(s:ints) -> ints =
  let v0 = wr(s, 512, 37) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 121) in
  let v18 = wr(v17, 17, 112) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 67) in
  let v24 = wr(v23, 23, 79) in
  let v25 = wr(v24, 24, 80) in
  let v26 = wr(v25, 25, 89) in
  let v27 = wr(v26, 26, 95) in
  let v28 = wr(v27, 27, 79) in
  let v29 = wr(v28, 28, 78) in
  let v30 = wr(v29, 29, 95) in
  let v31 = wr(v30, 30, 87) in
  let v32 = wr(v31, 31, 82) in
  let v33 = wr(v32, 32, 73) in
  let v34 = wr(v33, 33, 84) in
  let v35 = wr(v34, 34, 69) in
  let v36 = wr(v35, 35, 34) in
  wr(v36, 36, 125);

fn load_c4(s:ints) -> ints =
  let v0 = wr(s, 512, 26) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 118) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 114) in
  let v19 = wr(v18, 18, 115) in
  let v20 = wr(v19, 19, 105) in
  let v21 = wr(v20, 20, 111) in
  let v22 = wr(v21, 21, 110) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 58) in
  let v25 = wr(v24, 24, 54) in
  wr(v25, 25, 125);

fn load_c5(s:ints) -> ints =
  let v0 = wr(s, 512, 43) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 98) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 115) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 46) in
  let v21 = wr(v20, 20, 102) in
  let v22 = wr(v21, 21, 105) in
  let v23 = wr(v22, 22, 108) in
  let v24 = wr(v23, 23, 101) in
  let v25 = wr(v24, 24, 46) in
  let v26 = wr(v25, 25, 102) in
  let v27 = wr(v26, 26, 111) in
  let v28 = wr(v27, 27, 114) in
  let v29 = wr(v28, 28, 109) in
  let v30 = wr(v29, 29, 97) in
  let v31 = wr(v30, 30, 116) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 58) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 80) in
  let v36 = wr(v35, 35, 65) in
  let v37 = wr(v36, 36, 82) in
  let v38 = wr(v37, 37, 81) in
  let v39 = wr(v38, 38, 85) in
  let v40 = wr(v39, 39, 69) in
  let v41 = wr(v40, 40, 84) in
  let v42 = wr(v41, 41, 34) in
  wr(v42, 42, 125);

fn load_c6(s:ints) -> ints =
  let v0 = wr(s, 512, 60) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 107) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 121) in
  let v19 = wr(v18, 18, 103) in
  let v20 = wr(v19, 19, 101) in
  let v21 = wr(v20, 20, 110) in
  let v22 = wr(v21, 21, 101) in
  let v23 = wr(v22, 22, 114) in
  let v24 = wr(v23, 23, 97) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 111) in
  let v27 = wr(v26, 26, 114) in
  let v28 = wr(v27, 27, 46) in
  let v29 = wr(v28, 28, 99) in
  let v30 = wr(v29, 29, 108) in
  let v31 = wr(v30, 30, 97) in
  let v32 = wr(v31, 31, 115) in
  let v33 = wr(v32, 32, 115) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 58) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 111) in
  let v38 = wr(v37, 37, 114) in
  let v39 = wr(v38, 38, 103) in
  let v40 = wr(v39, 39, 46) in
  let v41 = wr(v40, 40, 97) in
  let v42 = wr(v41, 41, 112) in
  let v43 = wr(v42, 42, 97) in
  let v44 = wr(v43, 43, 99) in
  let v45 = wr(v44, 44, 104) in
  let v46 = wr(v45, 45, 101) in
  let v47 = wr(v46, 46, 46) in
  let v48 = wr(v47, 47, 104) in
  let v49 = wr(v48, 48, 117) in
  let v50 = wr(v49, 49, 100) in
  let v51 = wr(v50, 50, 105) in
  let v52 = wr(v51, 51, 46) in
  let v53 = wr(v52, 52, 83) in
  let v54 = wr(v53, 53, 105) in
  let v55 = wr(v54, 54, 109) in
  let v56 = wr(v55, 55, 112) in
  let v57 = wr(v56, 56, 108) in
  let v58 = wr(v57, 57, 101) in
  let v59 = wr(v58, 58, 34) in
  wr(v59, 59, 125);

fn load_c7(s:ints) -> ints =
  let v0 = wr(s, 512, 38) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 114) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 99) in
  let v19 = wr(v18, 18, 111) in
  let v20 = wr(v19, 19, 114) in
  let v21 = wr(v20, 20, 100) in
  let v22 = wr(v21, 21, 107) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 121) in
  let v25 = wr(v24, 24, 46) in
  let v26 = wr(v25, 25, 102) in
  let v27 = wr(v26, 26, 105) in
  let v28 = wr(v27, 27, 101) in
  let v29 = wr(v28, 28, 108) in
  let v30 = wr(v29, 29, 100) in
  let v31 = wr(v30, 30, 115) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 58) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 105) in
  let v36 = wr(v35, 35, 100) in
  let v37 = wr(v36, 36, 34) in
  wr(v37, 37, 125);

fn load_c8(s:ints) -> ints =
  let v0 = wr(s, 512, 38) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 112) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 114) in
  let v19 = wr(v18, 18, 116) in
  let v20 = wr(v19, 19, 105) in
  let v21 = wr(v20, 20, 116) in
  let v22 = wr(v21, 21, 105) in
  let v23 = wr(v22, 22, 111) in
  let v24 = wr(v23, 23, 110) in
  let v25 = wr(v24, 24, 46) in
  let v26 = wr(v25, 25, 102) in
  let v27 = wr(v26, 26, 105) in
  let v28 = wr(v27, 27, 101) in
  let v29 = wr(v28, 28, 108) in
  let v30 = wr(v29, 29, 100) in
  let v31 = wr(v30, 30, 115) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 58) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 100) in
  let v36 = wr(v35, 35, 116) in
  let v37 = wr(v36, 36, 34) in
  wr(v37, 37, 125);

fn load_c9(s:ints) -> ints =
  let v0 = wr(s, 512, 38) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 112) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 101) in
  let v19 = wr(v18, 18, 99) in
  let v20 = wr(v19, 19, 111) in
  let v21 = wr(v20, 20, 109) in
  let v22 = wr(v21, 21, 98) in
  let v23 = wr(v22, 22, 105) in
  let v24 = wr(v23, 23, 110) in
  let v25 = wr(v24, 24, 101) in
  let v26 = wr(v25, 25, 46) in
  let v27 = wr(v26, 26, 102) in
  let v28 = wr(v27, 27, 105) in
  let v29 = wr(v28, 28, 101) in
  let v30 = wr(v29, 29, 108) in
  let v31 = wr(v30, 30, 100) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 58) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 116) in
  let v36 = wr(v35, 35, 115) in
  let v37 = wr(v36, 36, 34) in
  wr(v37, 37, 125);

fn load_c10(s:ints) -> ints =
  let v0 = wr(s, 512, 31) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 99) in
  let v17 = wr(v16, 16, 104) in
  let v18 = wr(v17, 17, 101) in
  let v19 = wr(v18, 18, 99) in
  let v20 = wr(v19, 19, 107) in
  let v21 = wr(v20, 20, 115) in
  let v22 = wr(v21, 21, 117) in
  let v23 = wr(v22, 22, 109) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 58) in
  let v26 = wr(v25, 25, 49) in
  let v27 = wr(v26, 26, 50) in
  let v28 = wr(v27, 27, 51) in
  let v29 = wr(v28, 28, 52) in
  let v30 = wr(v29, 29, 53) in
  wr(v30, 30, 125);

fn load_c11(s:ints) -> ints =
  let v0 = wr(s, 512, 39) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 114) in
  let v12 = wr(v11, 11, 99) in
  let v13 = wr(v12, 12, 104) in
  let v14 = wr(v13, 13, 105) in
  let v15 = wr(v14, 14, 118) in
  let v16 = wr(v15, 15, 101) in
  let v17 = wr(v16, 16, 108) in
  let v18 = wr(v17, 17, 111) in
  let v19 = wr(v18, 18, 103) in
  let v20 = wr(v19, 19, 46) in
  let v21 = wr(v20, 20, 102) in
  let v22 = wr(v21, 21, 111) in
  let v23 = wr(v22, 22, 108) in
  let v24 = wr(v23, 23, 100) in
  let v25 = wr(v24, 24, 101) in
  let v26 = wr(v25, 25, 114) in
  let v27 = wr(v26, 26, 34) in
  let v28 = wr(v27, 27, 58) in
  let v29 = wr(v28, 28, 34) in
  let v30 = wr(v29, 29, 97) in
  let v31 = wr(v30, 30, 114) in
  let v32 = wr(v31, 31, 99) in
  let v33 = wr(v32, 32, 104) in
  let v34 = wr(v33, 33, 105) in
  let v35 = wr(v34, 34, 118) in
  let v36 = wr(v35, 35, 101) in
  let v37 = wr(v36, 36, 100) in
  let v38 = wr(v37, 37, 34) in
  wr(v38, 38, 125);

fn load_c12(s:ints) -> ints =
  let v0 = wr(s, 512, 36) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 105) in
  let v12 = wr(v11, 11, 109) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 108) in
  let v15 = wr(v14, 14, 105) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 46) in
  let v19 = wr(v18, 18, 108) in
  let v20 = wr(v19, 19, 97) in
  let v21 = wr(v20, 20, 121) in
  let v22 = wr(v21, 21, 111) in
  let v23 = wr(v22, 22, 117) in
  let v24 = wr(v23, 23, 116) in
  let v25 = wr(v24, 24, 46) in
  let v26 = wr(v25, 25, 118) in
  let v27 = wr(v26, 26, 101) in
  let v28 = wr(v27, 27, 114) in
  let v29 = wr(v28, 28, 115) in
  let v30 = wr(v29, 29, 105) in
  let v31 = wr(v30, 30, 111) in
  let v32 = wr(v31, 31, 110) in
  let v33 = wr(v32, 32, 34) in
  let v34 = wr(v33, 33, 58) in
  let v35 = wr(v34, 34, 49) in
  wr(v35, 35, 125);

fn load_c13(s:ints) -> ints =
  let v0 = wr(s, 512, 34) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 100) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 116) in
  let v13 = wr(v12, 12, 97) in
  let v14 = wr(v13, 13, 98) in
  let v15 = wr(v14, 14, 97) in
  let v16 = wr(v15, 15, 115) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 46) in
  let v19 = wr(v18, 18, 110) in
  let v20 = wr(v19, 19, 97) in
  let v21 = wr(v20, 20, 109) in
  let v22 = wr(v21, 21, 101) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 58) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 100) in
  let v27 = wr(v26, 26, 101) in
  let v28 = wr(v27, 27, 102) in
  let v29 = wr(v28, 28, 97) in
  let v30 = wr(v29, 29, 117) in
  let v31 = wr(v30, 30, 108) in
  let v32 = wr(v31, 31, 116) in
  let v33 = wr(v32, 32, 34) in
  wr(v33, 33, 125);

fn load_c14(s:ints) -> ints =
  let v0 = wr(s, 512, 63) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 13) in
  let v3 = wr(v2, 2, 10) in
  let v4 = wr(v3, 3, 32) in
  let v5 = wr(v4, 4, 32) in
  let v6 = wr(v5, 5, 34) in
  let v7 = wr(v6, 6, 104) in
  let v8 = wr(v7, 7, 111) in
  let v9 = wr(v8, 8, 111) in
  let v10 = wr(v9, 9, 100) in
  let v11 = wr(v10, 10, 105) in
  let v12 = wr(v11, 11, 101) in
  let v13 = wr(v12, 12, 46) in
  let v14 = wr(v13, 13, 116) in
  let v15 = wr(v14, 14, 97) in
  let v16 = wr(v15, 15, 98) in
  let v17 = wr(v16, 16, 108) in
  let v18 = wr(v17, 17, 101) in
  let v19 = wr(v18, 18, 46) in
  let v20 = wr(v19, 19, 110) in
  let v21 = wr(v20, 20, 97) in
  let v22 = wr(v21, 21, 109) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 58) in
  let v26 = wr(v25, 25, 32) in
  let v27 = wr(v26, 26, 34) in
  let v28 = wr(v27, 27, 116) in
  let v29 = wr(v28, 28, 49) in
  let v30 = wr(v29, 29, 34) in
  let v31 = wr(v30, 30, 44) in
  let v32 = wr(v31, 31, 13) in
  let v33 = wr(v32, 32, 10) in
  let v34 = wr(v33, 33, 32) in
  let v35 = wr(v34, 34, 32) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 104) in
  let v38 = wr(v37, 37, 111) in
  let v39 = wr(v38, 38, 111) in
  let v40 = wr(v39, 39, 100) in
  let v41 = wr(v40, 40, 105) in
  let v42 = wr(v41, 41, 101) in
  let v43 = wr(v42, 42, 46) in
  let v44 = wr(v43, 43, 116) in
  let v45 = wr(v44, 44, 97) in
  let v46 = wr(v45, 45, 98) in
  let v47 = wr(v46, 46, 108) in
  let v48 = wr(v47, 47, 101) in
  let v49 = wr(v48, 48, 46) in
  let v50 = wr(v49, 49, 118) in
  let v51 = wr(v50, 50, 101) in
  let v52 = wr(v51, 51, 114) in
  let v53 = wr(v52, 52, 115) in
  let v54 = wr(v53, 53, 105) in
  let v55 = wr(v54, 54, 111) in
  let v56 = wr(v55, 55, 110) in
  let v57 = wr(v56, 56, 34) in
  let v58 = wr(v57, 57, 58) in
  let v59 = wr(v58, 58, 32) in
  let v60 = wr(v59, 59, 54) in
  let v61 = wr(v60, 60, 13) in
  let v62 = wr(v61, 61, 10) in
  wr(v62, 62, 125);

fn load_c15(s:ints) -> ints =
  let v0 = wr(s, 512, 61) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 116) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 44) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 104) in
  let v28 = wr(v27, 27, 111) in
  let v29 = wr(v28, 28, 111) in
  let v30 = wr(v29, 29, 100) in
  let v31 = wr(v30, 30, 105) in
  let v32 = wr(v31, 31, 101) in
  let v33 = wr(v32, 32, 46) in
  let v34 = wr(v33, 33, 116) in
  let v35 = wr(v34, 34, 97) in
  let v36 = wr(v35, 35, 98) in
  let v37 = wr(v36, 36, 108) in
  let v38 = wr(v37, 37, 101) in
  let v39 = wr(v38, 38, 46) in
  let v40 = wr(v39, 39, 116) in
  let v41 = wr(v40, 40, 121) in
  let v42 = wr(v41, 41, 112) in
  let v43 = wr(v42, 42, 101) in
  let v44 = wr(v43, 43, 34) in
  let v45 = wr(v44, 44, 58) in
  let v46 = wr(v45, 45, 34) in
  let v47 = wr(v46, 46, 77) in
  let v48 = wr(v47, 47, 69) in
  let v49 = wr(v48, 48, 82) in
  let v50 = wr(v49, 49, 71) in
  let v51 = wr(v50, 50, 69) in
  let v52 = wr(v51, 51, 95) in
  let v53 = wr(v52, 52, 79) in
  let v54 = wr(v53, 53, 78) in
  let v55 = wr(v54, 54, 95) in
  let v56 = wr(v55, 55, 82) in
  let v57 = wr(v56, 56, 69) in
  let v58 = wr(v57, 57, 65) in
  let v59 = wr(v58, 58, 68) in
  let v60 = wr(v59, 59, 34) in
  wr(v60, 60, 125);

fn load_c16(s:ints) -> ints =
  let v0 = wr(s, 512, 52) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 116) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 44) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 104) in
  let v28 = wr(v27, 27, 111) in
  let v29 = wr(v28, 28, 111) in
  let v30 = wr(v29, 29, 100) in
  let v31 = wr(v30, 30, 105) in
  let v32 = wr(v31, 31, 101) in
  let v33 = wr(v32, 32, 46) in
  let v34 = wr(v33, 33, 116) in
  let v35 = wr(v34, 34, 97) in
  let v36 = wr(v35, 35, 98) in
  let v37 = wr(v36, 36, 108) in
  let v38 = wr(v37, 37, 101) in
  let v39 = wr(v38, 38, 46) in
  let v40 = wr(v39, 39, 99) in
  let v41 = wr(v40, 40, 104) in
  let v42 = wr(v41, 41, 101) in
  let v43 = wr(v42, 42, 99) in
  let v44 = wr(v43, 43, 107) in
  let v45 = wr(v44, 44, 115) in
  let v46 = wr(v45, 45, 117) in
  let v47 = wr(v46, 46, 109) in
  let v48 = wr(v47, 47, 34) in
  let v49 = wr(v48, 48, 58) in
  let v50 = wr(v49, 49, 57) in
  let v51 = wr(v50, 50, 57) in
  wr(v51, 51, 125);

fn load_c17(s:ints) -> ints =
  let v0 = wr(s, 512, 73) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 114) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 99) in
  let v19 = wr(v18, 18, 111) in
  let v20 = wr(v19, 19, 114) in
  let v21 = wr(v20, 20, 100) in
  let v22 = wr(v21, 21, 107) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 121) in
  let v25 = wr(v24, 24, 46) in
  let v26 = wr(v25, 25, 102) in
  let v27 = wr(v26, 26, 105) in
  let v28 = wr(v27, 27, 101) in
  let v29 = wr(v28, 28, 108) in
  let v30 = wr(v29, 29, 100) in
  let v31 = wr(v30, 30, 115) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 58) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 107) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 44) in
  let v38 = wr(v37, 37, 34) in
  let v39 = wr(v38, 38, 104) in
  let v40 = wr(v39, 39, 111) in
  let v41 = wr(v40, 40, 111) in
  let v42 = wr(v41, 41, 100) in
  let v43 = wr(v42, 42, 105) in
  let v44 = wr(v43, 43, 101) in
  let v45 = wr(v44, 44, 46) in
  let v46 = wr(v45, 45, 116) in
  let v47 = wr(v46, 46, 97) in
  let v48 = wr(v47, 47, 98) in
  let v49 = wr(v48, 48, 108) in
  let v50 = wr(v49, 49, 101) in
  let v51 = wr(v50, 50, 46) in
  let v52 = wr(v51, 51, 112) in
  let v53 = wr(v52, 52, 97) in
  let v54 = wr(v53, 53, 114) in
  let v55 = wr(v54, 54, 116) in
  let v56 = wr(v55, 55, 105) in
  let v57 = wr(v56, 56, 116) in
  let v58 = wr(v57, 57, 105) in
  let v59 = wr(v58, 58, 111) in
  let v60 = wr(v59, 59, 110) in
  let v61 = wr(v60, 60, 46) in
  let v62 = wr(v61, 61, 102) in
  let v63 = wr(v62, 62, 105) in
  let v64 = wr(v63, 63, 101) in
  let v65 = wr(v64, 64, 108) in
  let v66 = wr(v65, 65, 100) in
  let v67 = wr(v66, 66, 115) in
  let v68 = wr(v67, 67, 34) in
  let v69 = wr(v68, 68, 58) in
  let v70 = wr(v69, 69, 34) in
  let v71 = wr(v70, 70, 112) in
  let v72 = wr(v71, 71, 34) in
  wr(v72, 72, 125);

fn load_c18(s:ints) -> ints =
  let v0 = wr(s, 512, 63) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 114) in
  let v12 = wr(v11, 11, 99) in
  let v13 = wr(v12, 12, 104) in
  let v14 = wr(v13, 13, 105) in
  let v15 = wr(v14, 14, 118) in
  let v16 = wr(v15, 15, 101) in
  let v17 = wr(v16, 16, 108) in
  let v18 = wr(v17, 17, 111) in
  let v19 = wr(v18, 18, 103) in
  let v20 = wr(v19, 19, 46) in
  let v21 = wr(v20, 20, 102) in
  let v22 = wr(v21, 21, 111) in
  let v23 = wr(v22, 22, 108) in
  let v24 = wr(v23, 23, 100) in
  let v25 = wr(v24, 24, 101) in
  let v26 = wr(v25, 25, 114) in
  let v27 = wr(v26, 26, 34) in
  let v28 = wr(v27, 27, 58) in
  let v29 = wr(v28, 28, 34) in
  let v30 = wr(v29, 29, 97) in
  let v31 = wr(v30, 30, 114) in
  let v32 = wr(v31, 31, 99) in
  let v33 = wr(v32, 32, 104) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 44) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 104) in
  let v38 = wr(v37, 37, 111) in
  let v39 = wr(v38, 38, 111) in
  let v40 = wr(v39, 39, 100) in
  let v41 = wr(v40, 40, 105) in
  let v42 = wr(v41, 41, 101) in
  let v43 = wr(v42, 42, 46) in
  let v44 = wr(v43, 43, 100) in
  let v45 = wr(v44, 44, 97) in
  let v46 = wr(v45, 45, 116) in
  let v47 = wr(v46, 46, 97) in
  let v48 = wr(v47, 47, 98) in
  let v49 = wr(v48, 48, 97) in
  let v50 = wr(v49, 49, 115) in
  let v51 = wr(v50, 50, 101) in
  let v52 = wr(v51, 51, 46) in
  let v53 = wr(v52, 52, 110) in
  let v54 = wr(v53, 53, 97) in
  let v55 = wr(v54, 54, 109) in
  let v56 = wr(v55, 55, 101) in
  let v57 = wr(v56, 56, 34) in
  let v58 = wr(v57, 57, 58) in
  let v59 = wr(v58, 58, 34) in
  let v60 = wr(v59, 59, 100) in
  let v61 = wr(v60, 60, 98) in
  let v62 = wr(v61, 61, 34) in
  wr(v62, 62, 125);

fn load_c19(s:ints) -> ints =
  let v0 = wr(s, 512, 28) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 97) in
  let v24 = wr(v23, 23, 92) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 98) in
  let v27 = wr(v26, 26, 34) in
  wr(v27, 27, 125);

fn load_c20(s:ints) -> ints =
  let v0 = wr(s, 512, 64) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 107) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 121) in
  let v19 = wr(v18, 18, 103) in
  let v20 = wr(v19, 19, 101) in
  let v21 = wr(v20, 20, 110) in
  let v22 = wr(v21, 21, 101) in
  let v23 = wr(v22, 22, 114) in
  let v24 = wr(v23, 23, 97) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 111) in
  let v27 = wr(v26, 26, 114) in
  let v28 = wr(v27, 27, 46) in
  let v29 = wr(v28, 28, 99) in
  let v30 = wr(v29, 29, 108) in
  let v31 = wr(v30, 30, 97) in
  let v32 = wr(v31, 31, 115) in
  let v33 = wr(v32, 32, 115) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 58) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 107) in
  let v38 = wr(v37, 37, 34) in
  let v39 = wr(v38, 38, 44) in
  let v40 = wr(v39, 39, 34) in
  let v41 = wr(v40, 40, 104) in
  let v42 = wr(v41, 41, 111) in
  let v43 = wr(v42, 42, 111) in
  let v44 = wr(v43, 43, 100) in
  let v45 = wr(v44, 44, 105) in
  let v46 = wr(v45, 45, 101) in
  let v47 = wr(v46, 46, 46) in
  let v48 = wr(v47, 47, 116) in
  let v49 = wr(v48, 48, 97) in
  let v50 = wr(v49, 49, 98) in
  let v51 = wr(v50, 50, 108) in
  let v52 = wr(v51, 51, 101) in
  let v53 = wr(v52, 52, 46) in
  let v54 = wr(v53, 53, 118) in
  let v55 = wr(v54, 54, 101) in
  let v56 = wr(v55, 55, 114) in
  let v57 = wr(v56, 56, 115) in
  let v58 = wr(v57, 57, 105) in
  let v59 = wr(v58, 58, 111) in
  let v60 = wr(v59, 59, 110) in
  let v61 = wr(v60, 60, 34) in
  let v62 = wr(v61, 61, 58) in
  let v63 = wr(v62, 62, 54) in
  wr(v63, 63, 125);

fn load_c21(s:ints) -> ints =
  let v0 = wr(s, 512, 401) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 116) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 44) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 104) in
  let v28 = wr(v27, 27, 111) in
  let v29 = wr(v28, 28, 111) in
  let v30 = wr(v29, 29, 100) in
  let v31 = wr(v30, 30, 105) in
  let v32 = wr(v31, 31, 101) in
  let v33 = wr(v32, 32, 46) in
  let v34 = wr(v33, 33, 116) in
  let v35 = wr(v34, 34, 97) in
  let v36 = wr(v35, 35, 98) in
  let v37 = wr(v36, 36, 108) in
  let v38 = wr(v37, 37, 101) in
  let v39 = wr(v38, 38, 46) in
  let v40 = wr(v39, 39, 116) in
  let v41 = wr(v40, 40, 121) in
  let v42 = wr(v41, 41, 112) in
  let v43 = wr(v42, 42, 101) in
  let v44 = wr(v43, 43, 34) in
  let v45 = wr(v44, 44, 58) in
  let v46 = wr(v45, 45, 34) in
  let v47 = wr(v46, 46, 67) in
  let v48 = wr(v47, 47, 79) in
  let v49 = wr(v48, 48, 80) in
  let v50 = wr(v49, 49, 89) in
  let v51 = wr(v50, 50, 95) in
  let v52 = wr(v51, 51, 79) in
  let v53 = wr(v52, 52, 78) in
  let v54 = wr(v53, 53, 95) in
  let v55 = wr(v54, 54, 87) in
  let v56 = wr(v55, 55, 82) in
  let v57 = wr(v56, 56, 73) in
  let v58 = wr(v57, 57, 84) in
  let v59 = wr(v58, 58, 69) in
  let v60 = wr(v59, 59, 34) in
  let v61 = wr(v60, 60, 44) in
  let v62 = wr(v61, 61, 34) in
  let v63 = wr(v62, 62, 104) in
  let v64 = wr(v63, 63, 111) in
  let v65 = wr(v64, 64, 111) in
  let v66 = wr(v65, 65, 100) in
  let v67 = wr(v66, 66, 105) in
  let v68 = wr(v67, 67, 101) in
  let v69 = wr(v68, 68, 46) in
  let v70 = wr(v69, 69, 116) in
  let v71 = wr(v70, 70, 97) in
  let v72 = wr(v71, 71, 98) in
  let v73 = wr(v72, 72, 108) in
  let v74 = wr(v73, 73, 101) in
  let v75 = wr(v74, 74, 46) in
  let v76 = wr(v75, 75, 118) in
  let v77 = wr(v76, 76, 101) in
  let v78 = wr(v77, 77, 114) in
  let v79 = wr(v78, 78, 115) in
  let v80 = wr(v79, 79, 105) in
  let v81 = wr(v80, 80, 111) in
  let v82 = wr(v81, 81, 110) in
  let v83 = wr(v82, 82, 34) in
  let v84 = wr(v83, 83, 58) in
  let v85 = wr(v84, 84, 54) in
  let v86 = wr(v85, 85, 44) in
  let v87 = wr(v86, 86, 34) in
  let v88 = wr(v87, 87, 104) in
  let v89 = wr(v88, 88, 111) in
  let v90 = wr(v89, 89, 111) in
  let v91 = wr(v90, 90, 100) in
  let v92 = wr(v91, 91, 105) in
  let v93 = wr(v92, 92, 101) in
  let v94 = wr(v93, 93, 46) in
  let v95 = wr(v94, 94, 116) in
  let v96 = wr(v95, 95, 97) in
  let v97 = wr(v96, 96, 98) in
  let v98 = wr(v97, 97, 108) in
  let v99 = wr(v98, 98, 101) in
  let v100 = wr(v99, 99, 46) in
  let v101 = wr(v100, 100, 98) in
  let v102 = wr(v101, 101, 97) in
  let v103 = wr(v102, 102, 115) in
  let v104 = wr(v103, 103, 101) in
  let v105 = wr(v104, 104, 46) in
  let v106 = wr(v105, 105, 102) in
  let v107 = wr(v106, 106, 105) in
  let v108 = wr(v107, 107, 108) in
  let v109 = wr(v108, 108, 101) in
  let v110 = wr(v109, 109, 46) in
  let v111 = wr(v110, 110, 102) in
  let v112 = wr(v111, 111, 111) in
  let v113 = wr(v112, 112, 114) in
  let v114 = wr(v113, 113, 109) in
  let v115 = wr(v114, 114, 97) in
  let v116 = wr(v115, 115, 116) in
  let v117 = wr(v116, 116, 34) in
  let v118 = wr(v117, 117, 58) in
  let v119 = wr(v118, 118, 34) in
  let v120 = wr(v119, 119, 80) in
  let v121 = wr(v120, 120, 65) in
  let v122 = wr(v121, 121, 82) in
  let v123 = wr(v122, 122, 81) in
  let v124 = wr(v123, 123, 85) in
  let v125 = wr(v124, 124, 69) in
  let v126 = wr(v125, 125, 84) in
  let v127 = wr(v126, 126, 34) in
  let v128 = wr(v127, 127, 44) in
  let v129 = wr(v128, 128, 34) in
  let v130 = wr(v129, 129, 104) in
  let v131 = wr(v130, 130, 111) in
  let v132 = wr(v131, 131, 111) in
  let v133 = wr(v132, 132, 100) in
  let v134 = wr(v133, 133, 105) in
  let v135 = wr(v134, 134, 101) in
  let v136 = wr(v135, 135, 46) in
  let v137 = wr(v136, 136, 116) in
  let v138 = wr(v137, 137, 97) in
  let v139 = wr(v138, 138, 98) in
  let v140 = wr(v139, 139, 108) in
  let v141 = wr(v140, 140, 101) in
  let v142 = wr(v141, 141, 46) in
  let v143 = wr(v142, 142, 107) in
  let v144 = wr(v143, 143, 101) in
  let v145 = wr(v144, 144, 121) in
  let v146 = wr(v145, 145, 103) in
  let v147 = wr(v146, 146, 101) in
  let v148 = wr(v147, 147, 110) in
  let v149 = wr(v148, 148, 101) in
  let v150 = wr(v149, 149, 114) in
  let v151 = wr(v150, 150, 97) in
  let v152 = wr(v151, 151, 116) in
  let v153 = wr(v152, 152, 111) in
  let v154 = wr(v153, 153, 114) in
  let v155 = wr(v154, 154, 46) in
  let v156 = wr(v155, 155, 99) in
  let v157 = wr(v156, 156, 108) in
  let v158 = wr(v157, 157, 97) in
  let v159 = wr(v158, 158, 115) in
  let v160 = wr(v159, 159, 115) in
  let v161 = wr(v160, 160, 34) in
  let v162 = wr(v161, 161, 58) in
  let v163 = wr(v162, 162, 34) in
  let v164 = wr(v163, 163, 107) in
  let v165 = wr(v164, 164, 103) in
  let v166 = wr(v165, 165, 34) in
  let v167 = wr(v166, 166, 44) in
  let v168 = wr(v167, 167, 34) in
  let v169 = wr(v168, 168, 104) in
  let v170 = wr(v169, 169, 111) in
  let v171 = wr(v170, 170, 111) in
  let v172 = wr(v171, 171, 100) in
  let v173 = wr(v172, 172, 105) in
  let v174 = wr(v173, 173, 101) in
  let v175 = wr(v174, 174, 46) in
  let v176 = wr(v175, 175, 116) in
  let v177 = wr(v176, 176, 97) in
  let v178 = wr(v177, 177, 98) in
  let v179 = wr(v178, 178, 108) in
  let v180 = wr(v179, 179, 101) in
  let v181 = wr(v180, 180, 46) in
  let v182 = wr(v181, 181, 114) in
  let v183 = wr(v182, 182, 101) in
  let v184 = wr(v183, 183, 99) in
  let v185 = wr(v184, 184, 111) in
  let v186 = wr(v185, 185, 114) in
  let v187 = wr(v186, 186, 100) in
  let v188 = wr(v187, 187, 107) in
  let v189 = wr(v188, 188, 101) in
  let v190 = wr(v189, 189, 121) in
  let v191 = wr(v190, 190, 46) in
  let v192 = wr(v191, 191, 102) in
  let v193 = wr(v192, 192, 105) in
  let v194 = wr(v193, 193, 101) in
  let v195 = wr(v194, 194, 108) in
  let v196 = wr(v195, 195, 100) in
  let v197 = wr(v196, 196, 115) in
  let v198 = wr(v197, 197, 34) in
  let v199 = wr(v198, 198, 58) in
  let v200 = wr(v199, 199, 34) in
  let v201 = wr(v200, 200, 105) in
  let v202 = wr(v201, 201, 100) in
  let v203 = wr(v202, 202, 34) in
  let v204 = wr(v203, 203, 44) in
  let v205 = wr(v204, 204, 34) in
  let v206 = wr(v205, 205, 104) in
  let v207 = wr(v206, 206, 111) in
  let v208 = wr(v207, 207, 111) in
  let v209 = wr(v208, 208, 100) in
  let v210 = wr(v209, 209, 105) in
  let v211 = wr(v210, 210, 101) in
  let v212 = wr(v211, 211, 46) in
  let v213 = wr(v212, 212, 116) in
  let v214 = wr(v213, 213, 97) in
  let v215 = wr(v214, 214, 98) in
  let v216 = wr(v215, 215, 108) in
  let v217 = wr(v216, 216, 101) in
  let v218 = wr(v217, 217, 46) in
  let v219 = wr(v218, 218, 112) in
  let v220 = wr(v219, 219, 97) in
  let v221 = wr(v220, 220, 114) in
  let v222 = wr(v221, 221, 116) in
  let v223 = wr(v222, 222, 105) in
  let v224 = wr(v223, 223, 116) in
  let v225 = wr(v224, 224, 105) in
  let v226 = wr(v225, 225, 111) in
  let v227 = wr(v226, 226, 110) in
  let v228 = wr(v227, 227, 46) in
  let v229 = wr(v228, 228, 102) in
  let v230 = wr(v229, 229, 105) in
  let v231 = wr(v230, 230, 101) in
  let v232 = wr(v231, 231, 108) in
  let v233 = wr(v232, 232, 100) in
  let v234 = wr(v233, 233, 115) in
  let v235 = wr(v234, 234, 34) in
  let v236 = wr(v235, 235, 58) in
  let v237 = wr(v236, 236, 34) in
  let v238 = wr(v237, 237, 100) in
  let v239 = wr(v238, 238, 116) in
  let v240 = wr(v239, 239, 34) in
  let v241 = wr(v240, 240, 44) in
  let v242 = wr(v241, 241, 34) in
  let v243 = wr(v242, 242, 104) in
  let v244 = wr(v243, 243, 111) in
  let v245 = wr(v244, 244, 111) in
  let v246 = wr(v245, 245, 100) in
  let v247 = wr(v246, 246, 105) in
  let v248 = wr(v247, 247, 101) in
  let v249 = wr(v248, 248, 46) in
  let v250 = wr(v249, 249, 116) in
  let v251 = wr(v250, 250, 97) in
  let v252 = wr(v251, 251, 98) in
  let v253 = wr(v252, 252, 108) in
  let v254 = wr(v253, 253, 101) in
  let v255 = wr(v254, 254, 46) in
  let v256 = wr(v255, 255, 112) in
  let v257 = wr(v256, 256, 114) in
  let v258 = wr(v257, 257, 101) in
  let v259 = wr(v258, 258, 99) in
  let v260 = wr(v259, 259, 111) in
  let v261 = wr(v260, 260, 109) in
  let v262 = wr(v261, 261, 98) in
  let v263 = wr(v262, 262, 105) in
  let v264 = wr(v263, 263, 110) in
  let v265 = wr(v264, 264, 101) in
  let v266 = wr(v265, 265, 46) in
  let v267 = wr(v266, 266, 102) in
  let v268 = wr(v267, 267, 105) in
  let v269 = wr(v268, 268, 101) in
  let v270 = wr(v269, 269, 108) in
  let v271 = wr(v270, 270, 100) in
  let v272 = wr(v271, 271, 34) in
  let v273 = wr(v272, 272, 58) in
  let v274 = wr(v273, 273, 34) in
  let v275 = wr(v274, 274, 116) in
  let v276 = wr(v275, 275, 115) in
  let v277 = wr(v276, 276, 34) in
  let v278 = wr(v277, 277, 44) in
  let v279 = wr(v278, 278, 34) in
  let v280 = wr(v279, 279, 104) in
  let v281 = wr(v280, 280, 111) in
  let v282 = wr(v281, 281, 111) in
  let v283 = wr(v282, 282, 100) in
  let v284 = wr(v283, 283, 105) in
  let v285 = wr(v284, 284, 101) in
  let v286 = wr(v285, 285, 46) in
  let v287 = wr(v286, 286, 116) in
  let v288 = wr(v287, 287, 97) in
  let v289 = wr(v288, 288, 98) in
  let v290 = wr(v289, 289, 108) in
  let v291 = wr(v290, 290, 101) in
  let v292 = wr(v291, 291, 46) in
  let v293 = wr(v292, 292, 99) in
  let v294 = wr(v293, 293, 104) in
  let v295 = wr(v294, 294, 101) in
  let v296 = wr(v295, 295, 99) in
  let v297 = wr(v296, 296, 107) in
  let v298 = wr(v297, 297, 115) in
  let v299 = wr(v298, 298, 117) in
  let v300 = wr(v299, 299, 109) in
  let v301 = wr(v300, 300, 34) in
  let v302 = wr(v301, 301, 58) in
  let v303 = wr(v302, 302, 49) in
  let v304 = wr(v303, 303, 44) in
  let v305 = wr(v304, 304, 34) in
  let v306 = wr(v305, 305, 104) in
  let v307 = wr(v306, 306, 111) in
  let v308 = wr(v307, 307, 111) in
  let v309 = wr(v308, 308, 100) in
  let v310 = wr(v309, 309, 105) in
  let v311 = wr(v310, 310, 101) in
  let v312 = wr(v311, 311, 46) in
  let v313 = wr(v312, 312, 97) in
  let v314 = wr(v313, 313, 114) in
  let v315 = wr(v314, 314, 99) in
  let v316 = wr(v315, 315, 104) in
  let v317 = wr(v316, 316, 105) in
  let v318 = wr(v317, 317, 118) in
  let v319 = wr(v318, 318, 101) in
  let v320 = wr(v319, 319, 108) in
  let v321 = wr(v320, 320, 111) in
  let v322 = wr(v321, 321, 103) in
  let v323 = wr(v322, 322, 46) in
  let v324 = wr(v323, 323, 102) in
  let v325 = wr(v324, 324, 111) in
  let v326 = wr(v325, 325, 108) in
  let v327 = wr(v326, 326, 100) in
  let v328 = wr(v327, 327, 101) in
  let v329 = wr(v328, 328, 114) in
  let v330 = wr(v329, 329, 34) in
  let v331 = wr(v330, 330, 58) in
  let v332 = wr(v331, 331, 34) in
  let v333 = wr(v332, 332, 97) in
  let v334 = wr(v333, 333, 114) in
  let v335 = wr(v334, 334, 99) in
  let v336 = wr(v335, 335, 104) in
  let v337 = wr(v336, 336, 34) in
  let v338 = wr(v337, 337, 44) in
  let v339 = wr(v338, 338, 34) in
  let v340 = wr(v339, 339, 104) in
  let v341 = wr(v340, 340, 111) in
  let v342 = wr(v341, 341, 111) in
  let v343 = wr(v342, 342, 100) in
  let v344 = wr(v343, 343, 105) in
  let v345 = wr(v344, 344, 101) in
  let v346 = wr(v345, 345, 46) in
  let v347 = wr(v346, 346, 116) in
  let v348 = wr(v347, 347, 105) in
  let v349 = wr(v348, 348, 109) in
  let v350 = wr(v349, 349, 101) in
  let v351 = wr(v350, 350, 108) in
  let v352 = wr(v351, 351, 105) in
  let v353 = wr(v352, 352, 110) in
  let v354 = wr(v353, 353, 101) in
  let v355 = wr(v354, 354, 46) in
  let v356 = wr(v355, 355, 108) in
  let v357 = wr(v356, 356, 97) in
  let v358 = wr(v357, 357, 121) in
  let v359 = wr(v358, 358, 111) in
  let v360 = wr(v359, 359, 117) in
  let v361 = wr(v360, 360, 116) in
  let v362 = wr(v361, 361, 46) in
  let v363 = wr(v362, 362, 118) in
  let v364 = wr(v363, 363, 101) in
  let v365 = wr(v364, 364, 114) in
  let v366 = wr(v365, 365, 115) in
  let v367 = wr(v366, 366, 105) in
  let v368 = wr(v367, 367, 111) in
  let v369 = wr(v368, 368, 110) in
  let v370 = wr(v369, 369, 34) in
  let v371 = wr(v370, 370, 58) in
  let v372 = wr(v371, 371, 49) in
  let v373 = wr(v372, 372, 44) in
  let v374 = wr(v373, 373, 34) in
  let v375 = wr(v374, 374, 104) in
  let v376 = wr(v375, 375, 111) in
  let v377 = wr(v376, 376, 111) in
  let v378 = wr(v377, 377, 100) in
  let v379 = wr(v378, 378, 105) in
  let v380 = wr(v379, 379, 101) in
  let v381 = wr(v380, 380, 46) in
  let v382 = wr(v381, 381, 100) in
  let v383 = wr(v382, 382, 97) in
  let v384 = wr(v383, 383, 116) in
  let v385 = wr(v384, 384, 97) in
  let v386 = wr(v385, 385, 98) in
  let v387 = wr(v386, 386, 97) in
  let v388 = wr(v387, 387, 115) in
  let v389 = wr(v388, 388, 101) in
  let v390 = wr(v389, 389, 46) in
  let v391 = wr(v390, 390, 110) in
  let v392 = wr(v391, 391, 97) in
  let v393 = wr(v392, 392, 109) in
  let v394 = wr(v393, 393, 101) in
  let v395 = wr(v394, 394, 34) in
  let v396 = wr(v395, 395, 58) in
  let v397 = wr(v396, 396, 34) in
  let v398 = wr(v397, 397, 100) in
  let v399 = wr(v398, 398, 98) in
  let v400 = wr(v399, 399, 34) in
  wr(v400, 400, 125);

fn load_c22(s:ints) -> ints =
  wr(s, 512, 0);

fn load_c23(s:ints) -> ints =
  let v0 = wr(s, 512, 8) in
  let v1 = wr(v0, 0, 32) in
  let v2 = wr(v1, 1, 32) in
  let v3 = wr(v2, 2, 32) in
  let v4 = wr(v3, 3, 9) in
  let v5 = wr(v4, 4, 13) in
  let v6 = wr(v5, 5, 10) in
  let v7 = wr(v6, 6, 32) in
  wr(v7, 7, 32);

fn load_c24(s:ints) -> ints =
  let v0 = wr(s, 512, 2) in
  let v1 = wr(v0, 0, 91) in
  wr(v1, 1, 93);

fn load_c25(s:ints) -> ints =
  let v0 = wr(s, 512, 6) in
  let v1 = wr(v0, 0, 34) in
  let v2 = wr(v1, 1, 104) in
  let v3 = wr(v2, 2, 117) in
  let v4 = wr(v3, 3, 100) in
  let v5 = wr(v4, 4, 105) in
  wr(v5, 5, 34);

fn load_c26(s:ints) -> ints =
  let v0 = wr(s, 512, 1) in
  wr(v0, 0, 54);

fn load_c27(s:ints) -> ints =
  let v0 = wr(s, 512, 1) in
  wr(v0, 0, 123);

fn load_c28(s:ints) -> ints =
  let v0 = wr(s, 512, 21) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  wr(v20, 20, 58);

fn load_c29(s:ints) -> ints =
  let v0 = wr(s, 512, 27) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 116) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 125) in
  let v26 = wr(v25, 25, 32) in
  wr(v26, 26, 120);

fn load_c30(s:ints) -> ints =
  let v0 = wr(s, 512, 25) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 32) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 116) in
  let v24 = wr(v23, 23, 34) in
  wr(v24, 24, 125);

fn load_c31(s:ints) -> ints =
  let v0 = wr(s, 512, 13) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 117) in
  let v4 = wr(v3, 3, 110) in
  let v5 = wr(v4, 4, 107) in
  let v6 = wr(v5, 5, 110) in
  let v7 = wr(v6, 6, 111) in
  let v8 = wr(v7, 7, 119) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 49) in
  wr(v12, 12, 125);

fn load_c32(s:ints) -> ints =
  let v0 = wr(s, 512, 38) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 116) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 44) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 101) in
  let v28 = wr(v27, 27, 120) in
  let v29 = wr(v28, 28, 116) in
  let v30 = wr(v29, 29, 114) in
  let v31 = wr(v30, 30, 97) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 58) in
  let v34 = wr(v33, 33, 116) in
  let v35 = wr(v34, 34, 114) in
  let v36 = wr(v35, 35, 117) in
  let v37 = wr(v36, 36, 101) in
  wr(v37, 37, 125);

fn load_c33(s:ints) -> ints =
  let v0 = wr(s, 512, 13) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 118) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 115) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 111) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 54) in
  wr(v12, 12, 125);

fn load_c34(s:ints) -> ints =
  let v0 = wr(s, 512, 38) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 107) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 121) in
  let v19 = wr(v18, 18, 103) in
  let v20 = wr(v19, 19, 101) in
  let v21 = wr(v20, 20, 110) in
  let v22 = wr(v21, 21, 101) in
  let v23 = wr(v22, 22, 114) in
  let v24 = wr(v23, 23, 97) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 111) in
  let v27 = wr(v26, 26, 114) in
  let v28 = wr(v27, 27, 46) in
  let v29 = wr(v28, 28, 99) in
  let v30 = wr(v29, 29, 108) in
  let v31 = wr(v30, 30, 97) in
  let v32 = wr(v31, 31, 115) in
  let v33 = wr(v32, 32, 34) in
  let v34 = wr(v33, 33, 58) in
  let v35 = wr(v34, 34, 34) in
  let v36 = wr(v35, 35, 120) in
  let v37 = wr(v36, 36, 34) in
  wr(v37, 37, 125);

fn load_c35(s:ints) -> ints =
  let v0 = wr(s, 512, 49) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 97) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 44) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 104) in
  let v28 = wr(v27, 27, 111) in
  let v29 = wr(v28, 28, 111) in
  let v30 = wr(v29, 29, 100) in
  let v31 = wr(v30, 30, 105) in
  let v32 = wr(v31, 31, 101) in
  let v33 = wr(v32, 32, 46) in
  let v34 = wr(v33, 33, 116) in
  let v35 = wr(v34, 34, 97) in
  let v36 = wr(v35, 35, 98) in
  let v37 = wr(v36, 36, 108) in
  let v38 = wr(v37, 37, 101) in
  let v39 = wr(v38, 38, 46) in
  let v40 = wr(v39, 39, 110) in
  let v41 = wr(v40, 40, 97) in
  let v42 = wr(v41, 41, 109) in
  let v43 = wr(v42, 42, 101) in
  let v44 = wr(v43, 43, 34) in
  let v45 = wr(v44, 44, 58) in
  let v46 = wr(v45, 45, 34) in
  let v47 = wr(v46, 46, 98) in
  let v48 = wr(v47, 47, 34) in
  wr(v48, 48, 125);

fn load_c36(s:ints) -> ints =
  let v0 = wr(s, 512, 78) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 118) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 114) in
  let v19 = wr(v18, 18, 115) in
  let v20 = wr(v19, 19, 105) in
  let v21 = wr(v20, 20, 111) in
  let v22 = wr(v21, 21, 110) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 58) in
  let v25 = wr(v24, 24, 53) in
  let v26 = wr(v25, 25, 44) in
  let v27 = wr(v26, 26, 34) in
  let v28 = wr(v27, 27, 104) in
  let v29 = wr(v28, 28, 111) in
  let v30 = wr(v29, 29, 111) in
  let v31 = wr(v30, 30, 100) in
  let v32 = wr(v31, 31, 105) in
  let v33 = wr(v32, 32, 101) in
  let v34 = wr(v33, 33, 46) in
  let v35 = wr(v34, 34, 100) in
  let v36 = wr(v35, 35, 97) in
  let v37 = wr(v36, 36, 116) in
  let v38 = wr(v37, 37, 97) in
  let v39 = wr(v38, 38, 98) in
  let v40 = wr(v39, 39, 97) in
  let v41 = wr(v40, 40, 115) in
  let v42 = wr(v41, 41, 101) in
  let v43 = wr(v42, 42, 46) in
  let v44 = wr(v43, 43, 110) in
  let v45 = wr(v44, 44, 97) in
  let v46 = wr(v45, 45, 109) in
  let v47 = wr(v46, 46, 101) in
  let v48 = wr(v47, 47, 34) in
  let v49 = wr(v48, 48, 58) in
  let v50 = wr(v49, 49, 34) in
  let v51 = wr(v50, 50, 100) in
  let v52 = wr(v51, 51, 34) in
  let v53 = wr(v52, 52, 44) in
  let v54 = wr(v53, 53, 34) in
  let v55 = wr(v54, 54, 104) in
  let v56 = wr(v55, 55, 111) in
  let v57 = wr(v56, 56, 111) in
  let v58 = wr(v57, 57, 100) in
  let v59 = wr(v58, 58, 105) in
  let v60 = wr(v59, 59, 101) in
  let v61 = wr(v60, 60, 46) in
  let v62 = wr(v61, 61, 116) in
  let v63 = wr(v62, 62, 97) in
  let v64 = wr(v63, 63, 98) in
  let v65 = wr(v64, 64, 108) in
  let v66 = wr(v65, 65, 101) in
  let v67 = wr(v66, 66, 46) in
  let v68 = wr(v67, 67, 118) in
  let v69 = wr(v68, 68, 101) in
  let v70 = wr(v69, 69, 114) in
  let v71 = wr(v70, 70, 115) in
  let v72 = wr(v71, 71, 105) in
  let v73 = wr(v72, 72, 111) in
  let v74 = wr(v73, 73, 110) in
  let v75 = wr(v74, 74, 34) in
  let v76 = wr(v75, 75, 58) in
  let v77 = wr(v76, 76, 54) in
  wr(v77, 77, 125);

fn load_c37(s:ints) -> ints =
  let v0 = wr(s, 512, 77) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 107) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 121) in
  let v19 = wr(v18, 18, 103) in
  let v20 = wr(v19, 19, 101) in
  let v21 = wr(v20, 20, 110) in
  let v22 = wr(v21, 21, 101) in
  let v23 = wr(v22, 22, 114) in
  let v24 = wr(v23, 23, 97) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 111) in
  let v27 = wr(v26, 26, 114) in
  let v28 = wr(v27, 27, 46) in
  let v29 = wr(v28, 28, 99) in
  let v30 = wr(v29, 29, 108) in
  let v31 = wr(v30, 30, 97) in
  let v32 = wr(v31, 31, 115) in
  let v33 = wr(v32, 32, 115) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 58) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 97) in
  let v38 = wr(v37, 37, 34) in
  let v39 = wr(v38, 38, 44) in
  let v40 = wr(v39, 39, 34) in
  let v41 = wr(v40, 40, 104) in
  let v42 = wr(v41, 41, 111) in
  let v43 = wr(v42, 42, 111) in
  let v44 = wr(v43, 43, 100) in
  let v45 = wr(v44, 44, 105) in
  let v46 = wr(v45, 45, 101) in
  let v47 = wr(v46, 46, 46) in
  let v48 = wr(v47, 47, 116) in
  let v49 = wr(v48, 48, 97) in
  let v50 = wr(v49, 49, 98) in
  let v51 = wr(v50, 50, 108) in
  let v52 = wr(v51, 51, 101) in
  let v53 = wr(v52, 52, 46) in
  let v54 = wr(v53, 53, 107) in
  let v55 = wr(v54, 54, 101) in
  let v56 = wr(v55, 55, 121) in
  let v57 = wr(v56, 56, 103) in
  let v58 = wr(v57, 57, 101) in
  let v59 = wr(v58, 58, 110) in
  let v60 = wr(v59, 59, 101) in
  let v61 = wr(v60, 60, 114) in
  let v62 = wr(v61, 61, 97) in
  let v63 = wr(v62, 62, 116) in
  let v64 = wr(v63, 63, 111) in
  let v65 = wr(v64, 64, 114) in
  let v66 = wr(v65, 65, 46) in
  let v67 = wr(v66, 66, 99) in
  let v68 = wr(v67, 67, 108) in
  let v69 = wr(v68, 68, 97) in
  let v70 = wr(v69, 69, 115) in
  let v71 = wr(v70, 70, 115) in
  let v72 = wr(v71, 71, 34) in
  let v73 = wr(v72, 72, 58) in
  let v74 = wr(v73, 73, 34) in
  let v75 = wr(v74, 74, 98) in
  let v76 = wr(v75, 75, 34) in
  wr(v76, 76, 125);

fn load_c38(s:ints) -> ints =
  let v0 = wr(s, 512, 26) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 116) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 44) in
  wr(v25, 25, 125);

fn load_c39(s:ints) -> ints =
  let v0 = wr(s, 512, 51) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 116) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 44) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 104) in
  let v28 = wr(v27, 27, 111) in
  let v29 = wr(v28, 28, 111) in
  let v30 = wr(v29, 29, 100) in
  let v31 = wr(v30, 30, 105) in
  let v32 = wr(v31, 31, 101) in
  let v33 = wr(v32, 32, 46) in
  let v34 = wr(v33, 33, 116) in
  let v35 = wr(v34, 34, 97) in
  let v36 = wr(v35, 35, 98) in
  let v37 = wr(v36, 36, 108) in
  let v38 = wr(v37, 37, 101) in
  let v39 = wr(v38, 38, 46) in
  let v40 = wr(v39, 39, 118) in
  let v41 = wr(v40, 40, 101) in
  let v42 = wr(v41, 41, 114) in
  let v43 = wr(v42, 42, 115) in
  let v44 = wr(v43, 43, 105) in
  let v45 = wr(v44, 44, 111) in
  let v46 = wr(v45, 45, 110) in
  let v47 = wr(v46, 46, 34) in
  let v48 = wr(v47, 47, 58) in
  let v49 = wr(v48, 48, 54) in
  let v50 = wr(v49, 49, 44) in
  wr(v50, 50, 125);

fn load_c40(s:ints) -> ints =
  let v0 = wr(s, 512, 23) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 104) in
  let v3 = wr(v2, 2, 111) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 100) in
  let v6 = wr(v5, 5, 105) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 46) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 98) in
  let v12 = wr(v11, 11, 108) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 46) in
  let v15 = wr(v14, 14, 110) in
  let v16 = wr(v15, 15, 97) in
  let v17 = wr(v16, 16, 109) in
  let v18 = wr(v17, 17, 101) in
  let v19 = wr(v18, 18, 58) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 116) in
  let v22 = wr(v21, 21, 34) in
  wr(v22, 22, 125);

fn load_c41(s:ints) -> ints =
  let v0 = wr(s, 512, 35) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 117) in
  let v24 = wr(v23, 23, 110) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 101) in
  let v27 = wr(v26, 26, 114) in
  let v28 = wr(v27, 27, 109) in
  let v29 = wr(v28, 28, 105) in
  let v30 = wr(v29, 29, 110) in
  let v31 = wr(v30, 30, 97) in
  let v32 = wr(v31, 31, 116) in
  let v33 = wr(v32, 32, 101) in
  let v34 = wr(v33, 33, 100) in
  wr(v34, 34, 125);

fn load_c42(s:ints) -> ints =
  let v0 = wr(s, 512, 31) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 98) in
  let v24 = wr(v23, 23, 97) in
  let v25 = wr(v24, 24, 100) in
  let v26 = wr(v25, 25, 1) in
  let v27 = wr(v26, 26, 118) in
  let v28 = wr(v27, 27, 97) in
  let v29 = wr(v28, 28, 108) in
  let v30 = wr(v29, 29, 34) in
  wr(v30, 30, 125);

fn load_c43(s:ints) -> ints =
  let v0 = wr(s, 512, 26) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 46) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 46) in
  let v16 = wr(v15, 15, 118) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 114) in
  let v19 = wr(v18, 18, 115) in
  let v20 = wr(v19, 19, 105) in
  let v21 = wr(v20, 20, 111) in
  let v22 = wr(v21, 21, 110) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 58) in
  let v25 = wr(v24, 24, 64) in
  wr(v25, 25, 125);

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
  let r20 = record_test(w20, 20, 0) in
  let l21 = load_c21(r20) in
  let w21 = run_validate(l21) in
  let r21 = record_test(w21, 21, 0) in
  let l22 = load_c22(r21) in
  let w22 = run_validate(l22) in
  let r22 = record_test(w22, 22, 1) in
  let l23 = load_c23(r22) in
  let w23 = run_validate(l23) in
  let r23 = record_test(w23, 23, 1) in
  let l24 = load_c24(r23) in
  let w24 = run_validate(l24) in
  let r24 = record_test(w24, 24, 2) in
  let l25 = load_c25(r24) in
  let w25 = run_validate(l25) in
  let r25 = record_test(w25, 25, 2) in
  let l26 = load_c26(r25) in
  let w26 = run_validate(l26) in
  let r26 = record_test(w26, 26, 2) in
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
  let r30 = record_test(w30, 30, 3) in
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
  let r34 = record_test(w34, 34, 4) in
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
  let r40 = record_test(w40, 40, 8) in
  let l41 = load_c41(r40) in
  let w41 = run_validate(l41) in
  let r41 = record_test(w41, 41, 3) in
  let l42 = load_c42(r41) in
  let w42 = run_validate(l42) in
  let r42 = record_test(w42, 42, 7) in
  let l43 = load_c43(r42) in
  let w43 = run_validate(l43) in
  record_test(w43, 43, 3);

fn sum_pass(s:ints, i:int) -> ints =
  let acc = rd(s, 4002) in
  let v = rd(s, 3000 + i) in
  wr(s, 4002, acc + v);

fn write_header(s:ints) -> ints =
  let a = wr(s, 4000, 1213547593) in
  let b = wr(a, 4001, 44) in
  wr(b, 4003, 1);

fn main(s:ints) -> ints =
  let s1 = run_all_tests(s) in
  let s2 = wr(s1, 4002, 0) in
  let s3 = iterate(sum_pass, 44, s2) in
  write_header(s3);
