// ion_json_cfg_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc ELF64 validator for Amazon Ion JSON schema configs.
// Strict RFC 8259 JSON root object, 12 allowlisted top-level keys,
// duplicate top-level key rejection (staged slot 582 -> mask slot 580),
// key buffer slots 540..569 (up to 30 bytes),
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
  (rd(s, 530) == 7 && rd(s, 540) == 118 && rd(s, 541) == 101 && rd(s, 542) == 114 && rd(s, 543) == 115 && rd(s, 544) == 105 && rd(s, 545) == 111 && rd(s, 546) == 110) ? 1 :
  (rd(s, 530) == 6 && rd(s, 540) == 102 && rd(s, 541) == 111 && rd(s, 542) == 114 && rd(s, 543) == 109 && rd(s, 544) == 97 && rd(s, 545) == 116) ? 2 :
  (rd(s, 530) == 14 && rd(s, 540) == 98 && rd(s, 541) == 105 && rd(s, 542) == 110 && rd(s, 543) == 97 && rd(s, 544) == 114 && rd(s, 545) == 121 && rd(s, 546) == 69 && rd(s, 547) == 110 && rd(s, 548) == 99 && rd(s, 549) == 111 && rd(s, 550) == 100 && rd(s, 551) == 105 && rd(s, 552) == 110 && rd(s, 553) == 103) ? 4 :
  (rd(s, 530) == 11 && rd(s, 540) == 115 && rd(s, 541) == 121 && rd(s, 542) == 109 && rd(s, 543) == 98 && rd(s, 544) == 111 && rd(s, 545) == 108 && rd(s, 546) == 84 && rd(s, 547) == 97 && rd(s, 548) == 98 && rd(s, 549) == 108 && rd(s, 550) == 101) ? 8 :
  (rd(s, 530) == 8 && rd(s, 540) == 109 && rd(s, 541) == 97 && rd(s, 542) == 120 && rd(s, 543) == 68 && rd(s, 544) == 101 && rd(s, 545) == 112 && rd(s, 546) == 116 && rd(s, 547) == 104) ? 16 :
  (rd(s, 530) == 18 && rd(s, 540) == 109 && rd(s, 541) == 97 && rd(s, 542) == 120 && rd(s, 543) == 65 && rd(s, 544) == 110 && rd(s, 545) == 110 && rd(s, 546) == 111 && rd(s, 547) == 116 && rd(s, 548) == 97 && rd(s, 549) == 116 && rd(s, 550) == 105 && rd(s, 551) == 111 && rd(s, 552) == 110 && rd(s, 553) == 67 && rd(s, 554) == 111 && rd(s, 555) == 117 && rd(s, 556) == 110 && rd(s, 557) == 116) ? 32 :
  (rd(s, 530) == 16 && rd(s, 540) == 109 && rd(s, 541) == 97 && rd(s, 542) == 120 && rd(s, 543) == 67 && rd(s, 544) == 111 && rd(s, 545) == 110 && rd(s, 546) == 116 && rd(s, 547) == 97 && rd(s, 548) == 105 && rd(s, 549) == 110 && rd(s, 550) == 101 && rd(s, 551) == 114 && rd(s, 552) == 83 && rd(s, 553) == 105 && rd(s, 554) == 122 && rd(s, 555) == 101) ? 64 :
  (rd(s, 530) == 12 && rd(s, 540) == 109 && rd(s, 541) == 97 && rd(s, 542) == 120 && rd(s, 543) == 83 && rd(s, 544) == 116 && rd(s, 545) == 114 && rd(s, 546) == 105 && rd(s, 547) == 110 && rd(s, 548) == 103 && rd(s, 549) == 76 && rd(s, 550) == 101 && rd(s, 551) == 110) ? 128 :
  (rd(s, 530) == 10 && rd(s, 540) == 115 && rd(s, 541) == 116 && rd(s, 542) == 114 && rd(s, 543) == 105 && rd(s, 544) == 99 && rd(s, 545) == 116 && rd(s, 546) == 85 && rd(s, 547) == 116 && rd(s, 548) == 102 && rd(s, 549) == 56) ? 256 :
  (rd(s, 530) == 13 && rd(s, 540) == 97 && rd(s, 541) == 108 && rd(s, 542) == 108 && rd(s, 543) == 111 && rd(s, 544) == 119 && rd(s, 545) == 67 && rd(s, 546) == 111 && rd(s, 547) == 109 && rd(s, 548) == 109 && rd(s, 549) == 101 && rd(s, 550) == 110 && rd(s, 551) == 116 && rd(s, 552) == 115) ? 512 :
  (rd(s, 530) == 14 && rd(s, 540) == 102 && rd(s, 541) == 108 && rd(s, 542) == 111 && rd(s, 543) == 97 && rd(s, 544) == 116 && rd(s, 545) == 80 && rd(s, 546) == 114 && rd(s, 547) == 101 && rd(s, 548) == 99 && rd(s, 549) == 105 && rd(s, 550) == 115 && rd(s, 551) == 105 && rd(s, 552) == 111 && rd(s, 553) == 110) ? 1024 :
  (rd(s, 530) == 18 && rd(s, 540) == 116 && rd(s, 541) == 105 && rd(s, 542) == 109 && rd(s, 543) == 101 && rd(s, 544) == 115 && rd(s, 545) == 116 && rd(s, 546) == 97 && rd(s, 547) == 109 && rd(s, 548) == 112 && rd(s, 549) == 80 && rd(s, 550) == 114 && rd(s, 551) == 101 && rd(s, 552) == 99 && rd(s, 553) == 105 && rd(s, 554) == 115 && rd(s, 555) == 105 && rd(s, 556) == 111 && rd(s, 557) == 110) ? 2048 :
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
  let v12 = wr(v11, 11, 49) in
  wr(v12, 12, 125);

fn load_c3(s:ints) -> ints =
  let v0 = wr(s, 512, 19) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 102) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 109) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 116) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 58) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 105) in
  let v14 = wr(v13, 13, 110) in
  let v15 = wr(v14, 14, 97) in
  let v16 = wr(v15, 15, 114) in
  let v17 = wr(v16, 16, 121) in
  let v18 = wr(v17, 17, 34) in
  wr(v18, 18, 125);

fn load_c4(s:ints) -> ints =
  let v0 = wr(s, 512, 27) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 98) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 110) in
  let v6 = wr(v5, 5, 97) in
  let v7 = wr(v6, 6, 114) in
  let v8 = wr(v7, 7, 121) in
  let v9 = wr(v8, 8, 69) in
  let v10 = wr(v9, 9, 110) in
  let v11 = wr(v10, 10, 99) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 100) in
  let v14 = wr(v13, 13, 105) in
  let v15 = wr(v14, 14, 110) in
  let v16 = wr(v15, 15, 103) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 58) in
  let v19 = wr(v18, 18, 34) in
  let v20 = wr(v19, 19, 105) in
  let v21 = wr(v20, 20, 111) in
  let v22 = wr(v21, 21, 110) in
  let v23 = wr(v22, 22, 49) in
  let v24 = wr(v23, 23, 46) in
  let v25 = wr(v24, 24, 49) in
  let v26 = wr(v25, 25, 34) in
  wr(v26, 26, 125);

fn load_c5(s:ints) -> ints =
  let v0 = wr(s, 512, 23) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 115) in
  let v4 = wr(v3, 3, 121) in
  let v5 = wr(v4, 4, 109) in
  let v6 = wr(v5, 5, 98) in
  let v7 = wr(v6, 6, 111) in
  let v8 = wr(v7, 7, 108) in
  let v9 = wr(v8, 8, 84) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 98) in
  let v12 = wr(v11, 11, 108) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 108) in
  let v18 = wr(v17, 17, 111) in
  let v19 = wr(v18, 18, 99) in
  let v20 = wr(v19, 19, 97) in
  let v21 = wr(v20, 20, 108) in
  let v22 = wr(v21, 21, 34) in
  wr(v22, 22, 125);

fn load_c6(s:ints) -> ints =
  let v0 = wr(s, 512, 15) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 109) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 120) in
  let v6 = wr(v5, 5, 68) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 112) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 104) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 58) in
  let v13 = wr(v12, 12, 54) in
  let v14 = wr(v13, 13, 52) in
  wr(v14, 14, 125);

fn load_c7(s:ints) -> ints =
  let v0 = wr(s, 512, 25) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 109) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 120) in
  let v6 = wr(v5, 5, 65) in
  let v7 = wr(v6, 6, 110) in
  let v8 = wr(v7, 7, 110) in
  let v9 = wr(v8, 8, 111) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 116) in
  let v13 = wr(v12, 12, 105) in
  let v14 = wr(v13, 13, 111) in
  let v15 = wr(v14, 14, 110) in
  let v16 = wr(v15, 15, 67) in
  let v17 = wr(v16, 16, 111) in
  let v18 = wr(v17, 17, 117) in
  let v19 = wr(v18, 18, 110) in
  let v20 = wr(v19, 19, 116) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 58) in
  let v23 = wr(v22, 22, 49) in
  let v24 = wr(v23, 23, 54) in
  wr(v24, 24, 125);

fn load_c8(s:ints) -> ints =
  let v0 = wr(s, 512, 26) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 109) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 120) in
  let v6 = wr(v5, 5, 67) in
  let v7 = wr(v6, 6, 111) in
  let v8 = wr(v7, 7, 110) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 105) in
  let v12 = wr(v11, 11, 110) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 83) in
  let v16 = wr(v15, 15, 105) in
  let v17 = wr(v16, 16, 122) in
  let v18 = wr(v17, 17, 101) in
  let v19 = wr(v18, 18, 34) in
  let v20 = wr(v19, 19, 58) in
  let v21 = wr(v20, 20, 54) in
  let v22 = wr(v21, 21, 53) in
  let v23 = wr(v22, 22, 53) in
  let v24 = wr(v23, 23, 51) in
  let v25 = wr(v24, 24, 54) in
  wr(v25, 25, 125);

fn load_c9(s:ints) -> ints =
  let v0 = wr(s, 512, 21) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 109) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 120) in
  let v6 = wr(v5, 5, 83) in
  let v7 = wr(v6, 6, 116) in
  let v8 = wr(v7, 7, 114) in
  let v9 = wr(v8, 8, 105) in
  let v10 = wr(v9, 9, 110) in
  let v11 = wr(v10, 10, 103) in
  let v12 = wr(v11, 11, 76) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 110) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 58) in
  let v17 = wr(v16, 16, 52) in
  let v18 = wr(v17, 17, 48) in
  let v19 = wr(v18, 18, 57) in
  let v20 = wr(v19, 19, 54) in
  wr(v20, 20, 125);

fn load_c10(s:ints) -> ints =
  let v0 = wr(s, 512, 19) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 115) in
  let v4 = wr(v3, 3, 116) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 105) in
  let v7 = wr(v6, 6, 99) in
  let v8 = wr(v7, 7, 116) in
  let v9 = wr(v8, 8, 85) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 102) in
  let v12 = wr(v11, 11, 56) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 58) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 114) in
  let v17 = wr(v16, 16, 117) in
  let v18 = wr(v17, 17, 101) in
  wr(v18, 18, 125);

fn load_c11(s:ints) -> ints =
  let v0 = wr(s, 512, 23) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 97) in
  let v4 = wr(v3, 3, 108) in
  let v5 = wr(v4, 4, 108) in
  let v6 = wr(v5, 5, 111) in
  let v7 = wr(v6, 6, 119) in
  let v8 = wr(v7, 7, 67) in
  let v9 = wr(v8, 8, 111) in
  let v10 = wr(v9, 9, 109) in
  let v11 = wr(v10, 10, 109) in
  let v12 = wr(v11, 11, 101) in
  let v13 = wr(v12, 12, 110) in
  let v14 = wr(v13, 13, 116) in
  let v15 = wr(v14, 14, 115) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 58) in
  let v18 = wr(v17, 17, 102) in
  let v19 = wr(v18, 18, 97) in
  let v20 = wr(v19, 19, 108) in
  let v21 = wr(v20, 20, 115) in
  let v22 = wr(v21, 21, 101) in
  wr(v22, 22, 125);

fn load_c12(s:ints) -> ints =
  let v0 = wr(s, 512, 28) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 102) in
  let v4 = wr(v3, 3, 108) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 97) in
  let v7 = wr(v6, 6, 116) in
  let v8 = wr(v7, 7, 80) in
  let v9 = wr(v8, 8, 114) in
  let v10 = wr(v9, 9, 101) in
  let v11 = wr(v10, 10, 99) in
  let v12 = wr(v11, 11, 105) in
  let v13 = wr(v12, 12, 115) in
  let v14 = wr(v13, 13, 105) in
  let v15 = wr(v14, 14, 111) in
  let v16 = wr(v15, 15, 110) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 58) in
  let v19 = wr(v18, 18, 34) in
  let v20 = wr(v19, 19, 102) in
  let v21 = wr(v20, 20, 108) in
  let v22 = wr(v21, 21, 111) in
  let v23 = wr(v22, 22, 97) in
  let v24 = wr(v23, 23, 116) in
  let v25 = wr(v24, 24, 54) in
  let v26 = wr(v25, 25, 52) in
  let v27 = wr(v26, 26, 34) in
  wr(v27, 27, 125);

fn load_c13(s:ints) -> ints =
  let v0 = wr(s, 512, 27) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 109) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 115) in
  let v8 = wr(v7, 7, 116) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 109) in
  let v11 = wr(v10, 10, 112) in
  let v12 = wr(v11, 11, 80) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 99) in
  let v16 = wr(v15, 15, 105) in
  let v17 = wr(v16, 16, 115) in
  let v18 = wr(v17, 17, 105) in
  let v19 = wr(v18, 18, 111) in
  let v20 = wr(v19, 19, 110) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 58) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 109) in
  let v25 = wr(v24, 24, 115) in
  let v26 = wr(v25, 25, 34) in
  wr(v26, 26, 125);

fn load_c14(s:ints) -> ints =
  let v0 = wr(s, 512, 43) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 13) in
  let v3 = wr(v2, 2, 10) in
  let v4 = wr(v3, 3, 32) in
  let v5 = wr(v4, 4, 32) in
  let v6 = wr(v5, 5, 34) in
  let v7 = wr(v6, 6, 118) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 114) in
  let v10 = wr(v9, 9, 115) in
  let v11 = wr(v10, 10, 105) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 110) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 32) in
  let v17 = wr(v16, 16, 49) in
  let v18 = wr(v17, 17, 44) in
  let v19 = wr(v18, 18, 13) in
  let v20 = wr(v19, 19, 10) in
  let v21 = wr(v20, 20, 32) in
  let v22 = wr(v21, 21, 32) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 115) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 114) in
  let v27 = wr(v26, 26, 105) in
  let v28 = wr(v27, 27, 99) in
  let v29 = wr(v28, 28, 116) in
  let v30 = wr(v29, 29, 85) in
  let v31 = wr(v30, 30, 116) in
  let v32 = wr(v31, 31, 102) in
  let v33 = wr(v32, 32, 56) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 58) in
  let v36 = wr(v35, 35, 32) in
  let v37 = wr(v36, 36, 116) in
  let v38 = wr(v37, 37, 114) in
  let v39 = wr(v38, 38, 117) in
  let v40 = wr(v39, 39, 101) in
  let v41 = wr(v40, 40, 13) in
  let v42 = wr(v41, 41, 10) in
  wr(v42, 42, 125);

fn load_c15(s:ints) -> ints =
  let v0 = wr(s, 512, 57) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 102) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 109) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 116) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 58) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 116) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 120) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 44) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 115) in
  let v20 = wr(v19, 19, 116) in
  let v21 = wr(v20, 20, 114) in
  let v22 = wr(v21, 21, 105) in
  let v23 = wr(v22, 22, 99) in
  let v24 = wr(v23, 23, 116) in
  let v25 = wr(v24, 24, 85) in
  let v26 = wr(v25, 25, 116) in
  let v27 = wr(v26, 26, 102) in
  let v28 = wr(v27, 27, 56) in
  let v29 = wr(v28, 28, 34) in
  let v30 = wr(v29, 29, 58) in
  let v31 = wr(v30, 30, 116) in
  let v32 = wr(v31, 31, 114) in
  let v33 = wr(v32, 32, 117) in
  let v34 = wr(v33, 33, 101) in
  let v35 = wr(v34, 34, 44) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 97) in
  let v38 = wr(v37, 37, 108) in
  let v39 = wr(v38, 38, 108) in
  let v40 = wr(v39, 39, 111) in
  let v41 = wr(v40, 40, 119) in
  let v42 = wr(v41, 41, 67) in
  let v43 = wr(v42, 42, 111) in
  let v44 = wr(v43, 43, 109) in
  let v45 = wr(v44, 44, 109) in
  let v46 = wr(v45, 45, 101) in
  let v47 = wr(v46, 46, 110) in
  let v48 = wr(v47, 47, 116) in
  let v49 = wr(v48, 48, 115) in
  let v50 = wr(v49, 49, 34) in
  let v51 = wr(v50, 50, 58) in
  let v52 = wr(v51, 51, 102) in
  let v53 = wr(v52, 52, 97) in
  let v54 = wr(v53, 53, 108) in
  let v55 = wr(v54, 54, 115) in
  let v56 = wr(v55, 55, 101) in
  wr(v56, 56, 125);

fn load_c16(s:ints) -> ints =
  let v0 = wr(s, 512, 57) in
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
  let v12 = wr(v11, 11, 49) in
  let v13 = wr(v12, 12, 44) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 102) in
  let v16 = wr(v15, 15, 111) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 97) in
  let v20 = wr(v19, 19, 116) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 58) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 98) in
  let v25 = wr(v24, 24, 105) in
  let v26 = wr(v25, 25, 110) in
  let v27 = wr(v26, 26, 97) in
  let v28 = wr(v27, 27, 114) in
  let v29 = wr(v28, 28, 121) in
  let v30 = wr(v29, 29, 34) in
  let v31 = wr(v30, 30, 44) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 98) in
  let v34 = wr(v33, 33, 105) in
  let v35 = wr(v34, 34, 110) in
  let v36 = wr(v35, 35, 97) in
  let v37 = wr(v36, 36, 114) in
  let v38 = wr(v37, 37, 121) in
  let v39 = wr(v38, 38, 69) in
  let v40 = wr(v39, 39, 110) in
  let v41 = wr(v40, 40, 99) in
  let v42 = wr(v41, 41, 111) in
  let v43 = wr(v42, 42, 100) in
  let v44 = wr(v43, 43, 105) in
  let v45 = wr(v44, 44, 110) in
  let v46 = wr(v45, 45, 103) in
  let v47 = wr(v46, 46, 34) in
  let v48 = wr(v47, 47, 58) in
  let v49 = wr(v48, 48, 34) in
  let v50 = wr(v49, 49, 105) in
  let v51 = wr(v50, 50, 111) in
  let v52 = wr(v51, 51, 110) in
  let v53 = wr(v52, 52, 49) in
  let v54 = wr(v53, 53, 46) in
  let v55 = wr(v54, 54, 48) in
  let v56 = wr(v55, 55, 34) in
  wr(v56, 56, 125);

fn load_c17(s:ints) -> ints =
  let v0 = wr(s, 512, 61) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 115) in
  let v4 = wr(v3, 3, 121) in
  let v5 = wr(v4, 4, 109) in
  let v6 = wr(v5, 5, 98) in
  let v7 = wr(v6, 6, 111) in
  let v8 = wr(v7, 7, 108) in
  let v9 = wr(v8, 8, 84) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 98) in
  let v12 = wr(v11, 11, 108) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 115) in
  let v18 = wr(v17, 17, 104) in
  let v19 = wr(v18, 18, 97) in
  let v20 = wr(v19, 19, 114) in
  let v21 = wr(v20, 20, 101) in
  let v22 = wr(v21, 21, 100) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 44) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 109) in
  let v27 = wr(v26, 26, 97) in
  let v28 = wr(v27, 27, 120) in
  let v29 = wr(v28, 28, 65) in
  let v30 = wr(v29, 29, 110) in
  let v31 = wr(v30, 30, 110) in
  let v32 = wr(v31, 31, 111) in
  let v33 = wr(v32, 32, 116) in
  let v34 = wr(v33, 33, 97) in
  let v35 = wr(v34, 34, 116) in
  let v36 = wr(v35, 35, 105) in
  let v37 = wr(v36, 36, 111) in
  let v38 = wr(v37, 37, 110) in
  let v39 = wr(v38, 38, 67) in
  let v40 = wr(v39, 39, 111) in
  let v41 = wr(v40, 40, 117) in
  let v42 = wr(v41, 41, 110) in
  let v43 = wr(v42, 42, 116) in
  let v44 = wr(v43, 43, 34) in
  let v45 = wr(v44, 44, 58) in
  let v46 = wr(v45, 45, 56) in
  let v47 = wr(v46, 46, 44) in
  let v48 = wr(v47, 47, 34) in
  let v49 = wr(v48, 48, 109) in
  let v50 = wr(v49, 49, 97) in
  let v51 = wr(v50, 50, 120) in
  let v52 = wr(v51, 51, 68) in
  let v53 = wr(v52, 52, 101) in
  let v54 = wr(v53, 53, 112) in
  let v55 = wr(v54, 54, 116) in
  let v56 = wr(v55, 55, 104) in
  let v57 = wr(v56, 56, 34) in
  let v58 = wr(v57, 57, 58) in
  let v59 = wr(v58, 58, 51) in
  let v60 = wr(v59, 59, 50) in
  wr(v60, 60, 125);

fn load_c18(s:ints) -> ints =
  let v0 = wr(s, 512, 71) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 109) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 120) in
  let v6 = wr(v5, 5, 67) in
  let v7 = wr(v6, 6, 111) in
  let v8 = wr(v7, 7, 110) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 105) in
  let v12 = wr(v11, 11, 110) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 83) in
  let v16 = wr(v15, 15, 105) in
  let v17 = wr(v16, 16, 122) in
  let v18 = wr(v17, 17, 101) in
  let v19 = wr(v18, 18, 34) in
  let v20 = wr(v19, 19, 58) in
  let v21 = wr(v20, 20, 49) in
  let v22 = wr(v21, 21, 48) in
  let v23 = wr(v22, 22, 50) in
  let v24 = wr(v23, 23, 52) in
  let v25 = wr(v24, 24, 44) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 109) in
  let v28 = wr(v27, 27, 97) in
  let v29 = wr(v28, 28, 120) in
  let v30 = wr(v29, 29, 83) in
  let v31 = wr(v30, 30, 116) in
  let v32 = wr(v31, 31, 114) in
  let v33 = wr(v32, 32, 105) in
  let v34 = wr(v33, 33, 110) in
  let v35 = wr(v34, 34, 103) in
  let v36 = wr(v35, 35, 76) in
  let v37 = wr(v36, 36, 101) in
  let v38 = wr(v37, 37, 110) in
  let v39 = wr(v38, 38, 34) in
  let v40 = wr(v39, 39, 58) in
  let v41 = wr(v40, 40, 53) in
  let v42 = wr(v41, 41, 49) in
  let v43 = wr(v42, 42, 50) in
  let v44 = wr(v43, 43, 44) in
  let v45 = wr(v44, 44, 34) in
  let v46 = wr(v45, 45, 102) in
  let v47 = wr(v46, 46, 108) in
  let v48 = wr(v47, 47, 111) in
  let v49 = wr(v48, 48, 97) in
  let v50 = wr(v49, 49, 116) in
  let v51 = wr(v50, 50, 80) in
  let v52 = wr(v51, 51, 114) in
  let v53 = wr(v52, 52, 101) in
  let v54 = wr(v53, 53, 99) in
  let v55 = wr(v54, 54, 105) in
  let v56 = wr(v55, 55, 115) in
  let v57 = wr(v56, 56, 105) in
  let v58 = wr(v57, 57, 111) in
  let v59 = wr(v58, 58, 110) in
  let v60 = wr(v59, 59, 34) in
  let v61 = wr(v60, 60, 58) in
  let v62 = wr(v61, 61, 34) in
  let v63 = wr(v62, 62, 102) in
  let v64 = wr(v63, 63, 108) in
  let v65 = wr(v64, 64, 111) in
  let v66 = wr(v65, 65, 97) in
  let v67 = wr(v66, 66, 116) in
  let v68 = wr(v67, 67, 51) in
  let v69 = wr(v68, 68, 50) in
  let v70 = wr(v69, 69, 34) in
  wr(v70, 70, 125);

fn load_c19(s:ints) -> ints =
  let v0 = wr(s, 512, 22) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 102) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 109) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 116) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 58) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 116) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 120) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 92) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 105) in
  let v19 = wr(v18, 18, 111) in
  let v20 = wr(v19, 19, 110) in
  let v21 = wr(v20, 20, 34) in
  wr(v21, 21, 125);

fn load_c20(s:ints) -> ints =
  let v0 = wr(s, 512, 53) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 109) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 115) in
  let v8 = wr(v7, 7, 116) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 109) in
  let v11 = wr(v10, 10, 112) in
  let v12 = wr(v11, 11, 80) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 99) in
  let v16 = wr(v15, 15, 105) in
  let v17 = wr(v16, 16, 115) in
  let v18 = wr(v17, 17, 105) in
  let v19 = wr(v18, 18, 111) in
  let v20 = wr(v19, 19, 110) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 58) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 117) in
  let v25 = wr(v24, 24, 115) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 44) in
  let v28 = wr(v27, 27, 34) in
  let v29 = wr(v28, 28, 118) in
  let v30 = wr(v29, 29, 101) in
  let v31 = wr(v30, 30, 114) in
  let v32 = wr(v31, 31, 115) in
  let v33 = wr(v32, 32, 105) in
  let v34 = wr(v33, 33, 111) in
  let v35 = wr(v34, 34, 110) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 58) in
  let v38 = wr(v37, 37, 49) in
  let v39 = wr(v38, 38, 44) in
  let v40 = wr(v39, 39, 34) in
  let v41 = wr(v40, 40, 109) in
  let v42 = wr(v41, 41, 97) in
  let v43 = wr(v42, 42, 120) in
  let v44 = wr(v43, 43, 68) in
  let v45 = wr(v44, 44, 101) in
  let v46 = wr(v45, 45, 112) in
  let v47 = wr(v46, 46, 116) in
  let v48 = wr(v47, 47, 104) in
  let v49 = wr(v48, 48, 34) in
  let v50 = wr(v49, 49, 58) in
  let v51 = wr(v50, 50, 49) in
  let v52 = wr(v51, 51, 54) in
  wr(v52, 52, 125);

fn load_c21(s:ints) -> ints =
  let v0 = wr(s, 512, 254) in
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
  let v12 = wr(v11, 11, 49) in
  let v13 = wr(v12, 12, 44) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 102) in
  let v16 = wr(v15, 15, 111) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 109) in
  let v19 = wr(v18, 18, 97) in
  let v20 = wr(v19, 19, 116) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 58) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 98) in
  let v25 = wr(v24, 24, 105) in
  let v26 = wr(v25, 25, 110) in
  let v27 = wr(v26, 26, 97) in
  let v28 = wr(v27, 27, 114) in
  let v29 = wr(v28, 28, 121) in
  let v30 = wr(v29, 29, 34) in
  let v31 = wr(v30, 30, 44) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 98) in
  let v34 = wr(v33, 33, 105) in
  let v35 = wr(v34, 34, 110) in
  let v36 = wr(v35, 35, 97) in
  let v37 = wr(v36, 36, 114) in
  let v38 = wr(v37, 37, 121) in
  let v39 = wr(v38, 38, 69) in
  let v40 = wr(v39, 39, 110) in
  let v41 = wr(v40, 40, 99) in
  let v42 = wr(v41, 41, 111) in
  let v43 = wr(v42, 42, 100) in
  let v44 = wr(v43, 43, 105) in
  let v45 = wr(v44, 44, 110) in
  let v46 = wr(v45, 45, 103) in
  let v47 = wr(v46, 46, 34) in
  let v48 = wr(v47, 47, 58) in
  let v49 = wr(v48, 48, 34) in
  let v50 = wr(v49, 49, 105) in
  let v51 = wr(v50, 50, 111) in
  let v52 = wr(v51, 51, 110) in
  let v53 = wr(v52, 52, 49) in
  let v54 = wr(v53, 53, 46) in
  let v55 = wr(v54, 54, 49) in
  let v56 = wr(v55, 55, 34) in
  let v57 = wr(v56, 56, 44) in
  let v58 = wr(v57, 57, 34) in
  let v59 = wr(v58, 58, 115) in
  let v60 = wr(v59, 59, 121) in
  let v61 = wr(v60, 60, 109) in
  let v62 = wr(v61, 61, 98) in
  let v63 = wr(v62, 62, 111) in
  let v64 = wr(v63, 63, 108) in
  let v65 = wr(v64, 64, 84) in
  let v66 = wr(v65, 65, 97) in
  let v67 = wr(v66, 66, 98) in
  let v68 = wr(v67, 67, 108) in
  let v69 = wr(v68, 68, 101) in
  let v70 = wr(v69, 69, 34) in
  let v71 = wr(v70, 70, 58) in
  let v72 = wr(v71, 71, 34) in
  let v73 = wr(v72, 72, 108) in
  let v74 = wr(v73, 73, 111) in
  let v75 = wr(v74, 74, 99) in
  let v76 = wr(v75, 75, 97) in
  let v77 = wr(v76, 76, 108) in
  let v78 = wr(v77, 77, 34) in
  let v79 = wr(v78, 78, 44) in
  let v80 = wr(v79, 79, 34) in
  let v81 = wr(v80, 80, 109) in
  let v82 = wr(v81, 81, 97) in
  let v83 = wr(v82, 82, 120) in
  let v84 = wr(v83, 83, 68) in
  let v85 = wr(v84, 84, 101) in
  let v86 = wr(v85, 85, 112) in
  let v87 = wr(v86, 86, 116) in
  let v88 = wr(v87, 87, 104) in
  let v89 = wr(v88, 88, 34) in
  let v90 = wr(v89, 89, 58) in
  let v91 = wr(v90, 90, 54) in
  let v92 = wr(v91, 91, 52) in
  let v93 = wr(v92, 92, 44) in
  let v94 = wr(v93, 93, 34) in
  let v95 = wr(v94, 94, 109) in
  let v96 = wr(v95, 95, 97) in
  let v97 = wr(v96, 96, 120) in
  let v98 = wr(v97, 97, 65) in
  let v99 = wr(v98, 98, 110) in
  let v100 = wr(v99, 99, 110) in
  let v101 = wr(v100, 100, 111) in
  let v102 = wr(v101, 101, 116) in
  let v103 = wr(v102, 102, 97) in
  let v104 = wr(v103, 103, 116) in
  let v105 = wr(v104, 104, 105) in
  let v106 = wr(v105, 105, 111) in
  let v107 = wr(v106, 106, 110) in
  let v108 = wr(v107, 107, 67) in
  let v109 = wr(v108, 108, 111) in
  let v110 = wr(v109, 109, 117) in
  let v111 = wr(v110, 110, 110) in
  let v112 = wr(v111, 111, 116) in
  let v113 = wr(v112, 112, 34) in
  let v114 = wr(v113, 113, 58) in
  let v115 = wr(v114, 114, 49) in
  let v116 = wr(v115, 115, 54) in
  let v117 = wr(v116, 116, 44) in
  let v118 = wr(v117, 117, 34) in
  let v119 = wr(v118, 118, 109) in
  let v120 = wr(v119, 119, 97) in
  let v121 = wr(v120, 120, 120) in
  let v122 = wr(v121, 121, 67) in
  let v123 = wr(v122, 122, 111) in
  let v124 = wr(v123, 123, 110) in
  let v125 = wr(v124, 124, 116) in
  let v126 = wr(v125, 125, 97) in
  let v127 = wr(v126, 126, 105) in
  let v128 = wr(v127, 127, 110) in
  let v129 = wr(v128, 128, 101) in
  let v130 = wr(v129, 129, 114) in
  let v131 = wr(v130, 130, 83) in
  let v132 = wr(v131, 131, 105) in
  let v133 = wr(v132, 132, 122) in
  let v134 = wr(v133, 133, 101) in
  let v135 = wr(v134, 134, 34) in
  let v136 = wr(v135, 135, 58) in
  let v137 = wr(v136, 136, 52) in
  let v138 = wr(v137, 137, 48) in
  let v139 = wr(v138, 138, 57) in
  let v140 = wr(v139, 139, 54) in
  let v141 = wr(v140, 140, 44) in
  let v142 = wr(v141, 141, 34) in
  let v143 = wr(v142, 142, 109) in
  let v144 = wr(v143, 143, 97) in
  let v145 = wr(v144, 144, 120) in
  let v146 = wr(v145, 145, 83) in
  let v147 = wr(v146, 146, 116) in
  let v148 = wr(v147, 147, 114) in
  let v149 = wr(v148, 148, 105) in
  let v150 = wr(v149, 149, 110) in
  let v151 = wr(v150, 150, 103) in
  let v152 = wr(v151, 151, 76) in
  let v153 = wr(v152, 152, 101) in
  let v154 = wr(v153, 153, 110) in
  let v155 = wr(v154, 154, 34) in
  let v156 = wr(v155, 155, 58) in
  let v157 = wr(v156, 156, 49) in
  let v158 = wr(v157, 157, 48) in
  let v159 = wr(v158, 158, 50) in
  let v160 = wr(v159, 159, 52) in
  let v161 = wr(v160, 160, 44) in
  let v162 = wr(v161, 161, 34) in
  let v163 = wr(v162, 162, 115) in
  let v164 = wr(v163, 163, 116) in
  let v165 = wr(v164, 164, 114) in
  let v166 = wr(v165, 165, 105) in
  let v167 = wr(v166, 166, 99) in
  let v168 = wr(v167, 167, 116) in
  let v169 = wr(v168, 168, 85) in
  let v170 = wr(v169, 169, 116) in
  let v171 = wr(v170, 170, 102) in
  let v172 = wr(v171, 171, 56) in
  let v173 = wr(v172, 172, 34) in
  let v174 = wr(v173, 173, 58) in
  let v175 = wr(v174, 174, 116) in
  let v176 = wr(v175, 175, 114) in
  let v177 = wr(v176, 176, 117) in
  let v178 = wr(v177, 177, 101) in
  let v179 = wr(v178, 178, 44) in
  let v180 = wr(v179, 179, 34) in
  let v181 = wr(v180, 180, 97) in
  let v182 = wr(v181, 181, 108) in
  let v183 = wr(v182, 182, 108) in
  let v184 = wr(v183, 183, 111) in
  let v185 = wr(v184, 184, 119) in
  let v186 = wr(v185, 185, 67) in
  let v187 = wr(v186, 186, 111) in
  let v188 = wr(v187, 187, 109) in
  let v189 = wr(v188, 188, 109) in
  let v190 = wr(v189, 189, 101) in
  let v191 = wr(v190, 190, 110) in
  let v192 = wr(v191, 191, 116) in
  let v193 = wr(v192, 192, 115) in
  let v194 = wr(v193, 193, 34) in
  let v195 = wr(v194, 194, 58) in
  let v196 = wr(v195, 195, 102) in
  let v197 = wr(v196, 196, 97) in
  let v198 = wr(v197, 197, 108) in
  let v199 = wr(v198, 198, 115) in
  let v200 = wr(v199, 199, 101) in
  let v201 = wr(v200, 200, 44) in
  let v202 = wr(v201, 201, 34) in
  let v203 = wr(v202, 202, 102) in
  let v204 = wr(v203, 203, 108) in
  let v205 = wr(v204, 204, 111) in
  let v206 = wr(v205, 205, 97) in
  let v207 = wr(v206, 206, 116) in
  let v208 = wr(v207, 207, 80) in
  let v209 = wr(v208, 208, 114) in
  let v210 = wr(v209, 209, 101) in
  let v211 = wr(v210, 210, 99) in
  let v212 = wr(v211, 211, 105) in
  let v213 = wr(v212, 212, 115) in
  let v214 = wr(v213, 213, 105) in
  let v215 = wr(v214, 214, 111) in
  let v216 = wr(v215, 215, 110) in
  let v217 = wr(v216, 216, 34) in
  let v218 = wr(v217, 217, 58) in
  let v219 = wr(v218, 218, 34) in
  let v220 = wr(v219, 219, 102) in
  let v221 = wr(v220, 220, 108) in
  let v222 = wr(v221, 221, 111) in
  let v223 = wr(v222, 222, 97) in
  let v224 = wr(v223, 223, 116) in
  let v225 = wr(v224, 224, 54) in
  let v226 = wr(v225, 225, 52) in
  let v227 = wr(v226, 226, 34) in
  let v228 = wr(v227, 227, 44) in
  let v229 = wr(v228, 228, 34) in
  let v230 = wr(v229, 229, 116) in
  let v231 = wr(v230, 230, 105) in
  let v232 = wr(v231, 231, 109) in
  let v233 = wr(v232, 232, 101) in
  let v234 = wr(v233, 233, 115) in
  let v235 = wr(v234, 234, 116) in
  let v236 = wr(v235, 235, 97) in
  let v237 = wr(v236, 236, 109) in
  let v238 = wr(v237, 237, 112) in
  let v239 = wr(v238, 238, 80) in
  let v240 = wr(v239, 239, 114) in
  let v241 = wr(v240, 240, 101) in
  let v242 = wr(v241, 241, 99) in
  let v243 = wr(v242, 242, 105) in
  let v244 = wr(v243, 243, 115) in
  let v245 = wr(v244, 244, 105) in
  let v246 = wr(v245, 245, 111) in
  let v247 = wr(v246, 246, 110) in
  let v248 = wr(v247, 247, 34) in
  let v249 = wr(v248, 248, 58) in
  let v250 = wr(v249, 249, 34) in
  let v251 = wr(v250, 250, 110) in
  let v252 = wr(v251, 251, 115) in
  let v253 = wr(v252, 252, 34) in
  wr(v253, 253, 125);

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
  let v0 = wr(s, 512, 5) in
  let v1 = wr(v0, 0, 34) in
  let v2 = wr(v1, 1, 105) in
  let v3 = wr(v2, 2, 111) in
  let v4 = wr(v3, 3, 110) in
  wr(v4, 4, 34);

fn load_c26(s:ints) -> ints =
  let v0 = wr(s, 512, 3) in
  let v1 = wr(v0, 0, 49) in
  let v2 = wr(v1, 1, 48) in
  wr(v2, 2, 49);

fn load_c27(s:ints) -> ints =
  let v0 = wr(s, 512, 1) in
  wr(v0, 0, 123);

fn load_c28(s:ints) -> ints =
  let v0 = wr(s, 512, 11) in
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
  wr(v10, 10, 58);

fn load_c29(s:ints) -> ints =
  let v0 = wr(s, 512, 15) in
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
  let v12 = wr(v11, 11, 49) in
  let v13 = wr(v12, 12, 125) in
  let v14 = wr(v13, 13, 32) in
  wr(v14, 14, 120);

fn load_c30(s:ints) -> ints =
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
  let v11 = wr(v10, 10, 32) in
  let v12 = wr(v11, 11, 49) in
  wr(v12, 12, 125);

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
  let v0 = wr(s, 512, 26) in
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
  let v12 = wr(v11, 11, 49) in
  let v13 = wr(v12, 12, 44) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 101) in
  let v16 = wr(v15, 15, 120) in
  let v17 = wr(v16, 16, 116) in
  let v18 = wr(v17, 17, 114) in
  let v19 = wr(v18, 18, 97) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 116) in
  let v23 = wr(v22, 22, 114) in
  let v24 = wr(v23, 23, 117) in
  let v25 = wr(v24, 24, 101) in
  wr(v25, 25, 125);

fn load_c33(s:ints) -> ints =
  let v0 = wr(s, 512, 15) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 101) in
  let v4 = wr(v3, 3, 110) in
  let v5 = wr(v4, 4, 100) in
  let v6 = wr(v5, 5, 105) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 110) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 58) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 108) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 34) in
  wr(v14, 14, 125);

fn load_c34(s:ints) -> ints =
  let v0 = wr(s, 512, 24) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 115) in
  let v4 = wr(v3, 3, 121) in
  let v5 = wr(v4, 4, 109) in
  let v6 = wr(v5, 5, 98) in
  let v7 = wr(v6, 6, 111) in
  let v8 = wr(v7, 7, 108) in
  let v9 = wr(v8, 8, 84) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 98) in
  let v12 = wr(v11, 11, 108) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 115) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 58) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 108) in
  let v19 = wr(v18, 18, 111) in
  let v20 = wr(v19, 19, 99) in
  let v21 = wr(v20, 20, 97) in
  let v22 = wr(v21, 21, 108) in
  let v23 = wr(v22, 22, 34) in
  wr(v23, 23, 125);

fn load_c35(s:ints) -> ints =
  let v0 = wr(s, 512, 25) in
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
  let v12 = wr(v11, 11, 49) in
  let v13 = wr(v12, 12, 44) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 118) in
  let v16 = wr(v15, 15, 101) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 115) in
  let v19 = wr(v18, 18, 105) in
  let v20 = wr(v19, 19, 111) in
  let v21 = wr(v20, 20, 110) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 58) in
  let v24 = wr(v23, 23, 49) in
  wr(v24, 24, 125);

fn load_c36(s:ints) -> ints =
  let v0 = wr(s, 512, 46) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 109) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 120) in
  let v6 = wr(v5, 5, 68) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 112) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 104) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 58) in
  let v13 = wr(v12, 12, 56) in
  let v14 = wr(v13, 13, 44) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 115) in
  let v17 = wr(v16, 16, 116) in
  let v18 = wr(v17, 17, 114) in
  let v19 = wr(v18, 18, 105) in
  let v20 = wr(v19, 19, 99) in
  let v21 = wr(v20, 20, 116) in
  let v22 = wr(v21, 21, 85) in
  let v23 = wr(v22, 22, 116) in
  let v24 = wr(v23, 23, 102) in
  let v25 = wr(v24, 24, 56) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 58) in
  let v28 = wr(v27, 27, 116) in
  let v29 = wr(v28, 28, 114) in
  let v30 = wr(v29, 29, 117) in
  let v31 = wr(v30, 30, 101) in
  let v32 = wr(v31, 31, 44) in
  let v33 = wr(v32, 32, 34) in
  let v34 = wr(v33, 33, 109) in
  let v35 = wr(v34, 34, 97) in
  let v36 = wr(v35, 35, 120) in
  let v37 = wr(v36, 36, 68) in
  let v38 = wr(v37, 37, 101) in
  let v39 = wr(v38, 38, 112) in
  let v40 = wr(v39, 39, 116) in
  let v41 = wr(v40, 40, 104) in
  let v42 = wr(v41, 41, 34) in
  let v43 = wr(v42, 42, 58) in
  let v44 = wr(v43, 43, 49) in
  let v45 = wr(v44, 44, 54) in
  wr(v45, 45, 125);

fn load_c37(s:ints) -> ints =
  let v0 = wr(s, 512, 35) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 102) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 109) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 116) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 58) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 116) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 120) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 44) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 102) in
  let v20 = wr(v19, 19, 111) in
  let v21 = wr(v20, 20, 114) in
  let v22 = wr(v21, 21, 109) in
  let v23 = wr(v22, 22, 97) in
  let v24 = wr(v23, 23, 116) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 58) in
  let v27 = wr(v26, 26, 34) in
  let v28 = wr(v27, 27, 98) in
  let v29 = wr(v28, 28, 105) in
  let v30 = wr(v29, 29, 110) in
  let v31 = wr(v30, 30, 97) in
  let v32 = wr(v31, 31, 114) in
  let v33 = wr(v32, 32, 121) in
  let v34 = wr(v33, 33, 34) in
  wr(v34, 34, 125);

fn load_c38(s:ints) -> ints =
  let v0 = wr(s, 512, 14) in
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
  let v12 = wr(v11, 11, 49) in
  let v13 = wr(v12, 12, 44) in
  wr(v13, 13, 125);

fn load_c39(s:ints) -> ints =
  let v0 = wr(s, 512, 32) in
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
  let v12 = wr(v11, 11, 49) in
  let v13 = wr(v12, 12, 44) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 115) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 105) in
  let v19 = wr(v18, 18, 99) in
  let v20 = wr(v19, 19, 116) in
  let v21 = wr(v20, 20, 85) in
  let v22 = wr(v21, 21, 116) in
  let v23 = wr(v22, 22, 102) in
  let v24 = wr(v23, 23, 56) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 58) in
  let v27 = wr(v26, 26, 116) in
  let v28 = wr(v27, 27, 114) in
  let v29 = wr(v28, 28, 117) in
  let v30 = wr(v29, 29, 101) in
  let v31 = wr(v30, 30, 44) in
  wr(v31, 31, 125);

fn load_c40(s:ints) -> ints =
  let v0 = wr(s, 512, 11) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 118) in
  let v3 = wr(v2, 2, 101) in
  let v4 = wr(v3, 3, 114) in
  let v5 = wr(v4, 4, 115) in
  let v6 = wr(v5, 5, 105) in
  let v7 = wr(v6, 6, 111) in
  let v8 = wr(v7, 7, 110) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 49) in
  wr(v10, 10, 125);

fn load_c41(s:ints) -> ints =
  let v0 = wr(s, 512, 24) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 102) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 109) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 116) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 58) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 117) in
  let v13 = wr(v12, 12, 110) in
  let v14 = wr(v13, 13, 116) in
  let v15 = wr(v14, 14, 101) in
  let v16 = wr(v15, 15, 114) in
  let v17 = wr(v16, 16, 109) in
  let v18 = wr(v17, 17, 105) in
  let v19 = wr(v18, 18, 110) in
  let v20 = wr(v19, 19, 97) in
  let v21 = wr(v20, 20, 116) in
  let v22 = wr(v21, 21, 101) in
  let v23 = wr(v22, 22, 100) in
  wr(v23, 23, 125);

fn load_c42(s:ints) -> ints =
  let v0 = wr(s, 512, 20) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 102) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 109) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 116) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 58) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 98) in
  let v13 = wr(v12, 12, 97) in
  let v14 = wr(v13, 13, 100) in
  let v15 = wr(v14, 14, 1) in
  let v16 = wr(v15, 15, 118) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 108) in
  let v19 = wr(v18, 18, 34) in
  wr(v19, 19, 125);

fn load_c43(s:ints) -> ints =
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
  let v12 = wr(v11, 11, 64) in
  wr(v12, 12, 125);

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
  let a = wr(s, 4000, 1229934163) in
  let b = wr(a, 4001, 44) in
  wr(b, 4003, 1);

fn main(s:ints) -> ints =
  let s1 = run_all_tests(s) in
  let s2 = wr(s1, 4002, 0) in
  let s3 = iterate(sum_pass, 44, s2) in
  write_header(s3);
