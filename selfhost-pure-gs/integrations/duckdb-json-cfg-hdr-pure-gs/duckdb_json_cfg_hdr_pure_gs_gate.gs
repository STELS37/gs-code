// lance_json_cfg_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc ELF64 validator for DuckDB columnar AI/vector manifest JSON configs.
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
  (rd(s, 530) == 7 && rd(s, 540) == 116 && rd(s, 541) == 104 && rd(s, 542) == 114 && rd(s, 543) == 101 && rd(s, 544) == 97 && rd(s, 545) == 100 && rd(s, 546) == 115) ? 1 :
  (rd(s, 530) == 11 && rd(s, 540) == 109 && rd(s, 541) == 101 && rd(s, 542) == 109 && rd(s, 543) == 111 && rd(s, 544) == 114 && rd(s, 545) == 121 && rd(s, 546) == 76 && rd(s, 547) == 105 && rd(s, 548) == 109 && rd(s, 549) == 105 && rd(s, 550) == 116) ? 2 :
  (rd(s, 530) == 13 && rd(s, 540) == 116 && rd(s, 541) == 101 && rd(s, 542) == 109 && rd(s, 543) == 112 && rd(s, 544) == 68 && rd(s, 545) == 105 && rd(s, 546) == 114 && rd(s, 547) == 101 && rd(s, 548) == 99 && rd(s, 549) == 116 && rd(s, 550) == 111 && rd(s, 551) == 114 && rd(s, 552) == 121) ? 4 :
  (rd(s, 530) == 10 && rd(s, 540) == 97 && rd(s, 541) == 99 && rd(s, 542) == 99 && rd(s, 543) == 101 && rd(s, 544) == 115 && rd(s, 545) == 115 && rd(s, 546) == 77 && rd(s, 547) == 111 && rd(s, 548) == 100 && rd(s, 549) == 101) ? 8 :
  (rd(s, 530) == 12 && rd(s, 540) == 100 && rd(s, 541) == 101 && rd(s, 542) == 102 && rd(s, 543) == 97 && rd(s, 544) == 117 && rd(s, 545) == 108 && rd(s, 546) == 116 && rd(s, 547) == 79 && rd(s, 548) == 114 && rd(s, 549) == 100 && rd(s, 550) == 101 && rd(s, 551) == 114) ? 16 :
  (rd(s, 530) == 22 && rd(s, 540) == 112 && rd(s, 541) == 114 && rd(s, 542) == 101 && rd(s, 543) == 115 && rd(s, 544) == 101 && rd(s, 545) == 114 && rd(s, 546) == 118 && rd(s, 547) == 101 && rd(s, 548) == 73 && rd(s, 549) == 110 && rd(s, 550) == 115 && rd(s, 551) == 101 && rd(s, 552) == 114 && rd(s, 553) == 116 && rd(s, 554) == 105 && rd(s, 555) == 111 && rd(s, 556) == 110 && rd(s, 557) == 79 && rd(s, 558) == 114 && rd(s, 559) == 100 && rd(s, 560) == 101 && rd(s, 561) == 114) ? 32 :
  (rd(s, 530) == 17 && rd(s, 540) == 101 && rd(s, 541) == 110 && rd(s, 542) == 97 && rd(s, 543) == 98 && rd(s, 544) == 108 && rd(s, 545) == 101 && rd(s, 546) == 80 && rd(s, 547) == 114 && rd(s, 548) == 111 && rd(s, 549) == 103 && rd(s, 550) == 114 && rd(s, 551) == 101 && rd(s, 552) == 115 && rd(s, 553) == 115 && rd(s, 554) == 66 && rd(s, 555) == 97 && rd(s, 556) == 114) ? 64 :
  (rd(s, 530) == 15 && rd(s, 540) == 101 && rd(s, 541) == 120 && rd(s, 542) == 116 && rd(s, 543) == 101 && rd(s, 544) == 114 && rd(s, 545) == 110 && rd(s, 546) == 97 && rd(s, 547) == 108 && rd(s, 548) == 84 && rd(s, 549) == 104 && rd(s, 550) == 114 && rd(s, 551) == 101 && rd(s, 552) == 97 && rd(s, 553) == 100 && rd(s, 554) == 115) ? 128 :
  (rd(s, 530) == 20 && rd(s, 540) == 109 && rd(s, 541) == 97 && rd(s, 542) == 120 && rd(s, 543) == 84 && rd(s, 544) == 101 && rd(s, 545) == 109 && rd(s, 546) == 112 && rd(s, 547) == 68 && rd(s, 548) == 105 && rd(s, 549) == 114 && rd(s, 550) == 101 && rd(s, 551) == 99 && rd(s, 552) == 116 && rd(s, 553) == 111 && rd(s, 554) == 114 && rd(s, 555) == 121 && rd(s, 556) == 83 && rd(s, 557) == 105 && rd(s, 558) == 122 && rd(s, 559) == 101) ? 256 :
  (rd(s, 530) == 13 && rd(s, 540) == 119 && rd(s, 541) == 111 && rd(s, 542) == 114 && rd(s, 543) == 107 && rd(s, 544) == 101 && rd(s, 545) == 114 && rd(s, 546) == 84 && rd(s, 547) == 104 && rd(s, 548) == 114 && rd(s, 549) == 101 && rd(s, 550) == 97 && rd(s, 551) == 100 && rd(s, 552) == 115) ? 512 :
  (rd(s, 530) == 18 && rd(s, 540) == 101 && rd(s, 541) == 120 && rd(s, 542) == 116 && rd(s, 543) == 101 && rd(s, 544) == 110 && rd(s, 545) == 115 && rd(s, 546) == 105 && rd(s, 547) == 111 && rd(s, 548) == 110 && rd(s, 549) == 68 && rd(s, 550) == 105 && rd(s, 551) == 114 && rd(s, 552) == 101 && rd(s, 553) == 99 && rd(s, 554) == 116 && rd(s, 555) == 111 && rd(s, 556) == 114 && rd(s, 557) == 121) ? 1024 :
  (rd(s, 530) == 5 && rd(s, 540) == 102 && rd(s, 541) == 108 && rd(s, 542) == 97 && rd(s, 543) == 103 && rd(s, 544) == 115) ? 2048 :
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
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 104) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 100) in
  let v9 = wr(v8, 8, 115) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 52) in
  wr(v12, 12, 125);

fn load_c3(s:ints) -> ints =
  let v0 = wr(s, 512, 21) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 109) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 109) in
  let v6 = wr(v5, 5, 111) in
  let v7 = wr(v6, 6, 114) in
  let v8 = wr(v7, 7, 121) in
  let v9 = wr(v8, 8, 76) in
  let v10 = wr(v9, 9, 105) in
  let v11 = wr(v10, 10, 109) in
  let v12 = wr(v11, 11, 105) in
  let v13 = wr(v12, 12, 116) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 56) in
  let v18 = wr(v17, 17, 71) in
  let v19 = wr(v18, 18, 66) in
  let v20 = wr(v19, 19, 34) in
  wr(v20, 20, 125);

fn load_c4(s:ints) -> ints =
  let v0 = wr(s, 512, 29) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 109) in
  let v6 = wr(v5, 5, 112) in
  let v7 = wr(v6, 6, 68) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 114) in
  let v10 = wr(v9, 9, 101) in
  let v11 = wr(v10, 10, 99) in
  let v12 = wr(v11, 11, 116) in
  let v13 = wr(v12, 12, 111) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 121) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 58) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 47) in
  let v20 = wr(v19, 19, 116) in
  let v21 = wr(v20, 20, 109) in
  let v22 = wr(v21, 21, 112) in
  let v23 = wr(v22, 22, 47) in
  let v24 = wr(v23, 23, 100) in
  let v25 = wr(v24, 24, 117) in
  let v26 = wr(v25, 25, 99) in
  let v27 = wr(v26, 26, 107) in
  let v28 = wr(v27, 27, 34) in
  wr(v28, 28, 125);

fn load_c5(s:ints) -> ints =
  let v0 = wr(s, 512, 26) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 97) in
  let v4 = wr(v3, 3, 99) in
  let v5 = wr(v4, 4, 99) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 115) in
  let v8 = wr(v7, 7, 115) in
  let v9 = wr(v8, 8, 77) in
  let v10 = wr(v9, 9, 111) in
  let v11 = wr(v10, 10, 100) in
  let v12 = wr(v11, 11, 101) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 58) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 82) in
  let v17 = wr(v16, 16, 69) in
  let v18 = wr(v17, 17, 65) in
  let v19 = wr(v18, 18, 68) in
  let v20 = wr(v19, 19, 95) in
  let v21 = wr(v20, 20, 79) in
  let v22 = wr(v21, 21, 78) in
  let v23 = wr(v22, 22, 76) in
  let v24 = wr(v23, 23, 89) in
  let v25 = wr(v24, 24, 34) in
  wr(v25, 25, 125);

fn load_c6(s:ints) -> ints =
  let v0 = wr(s, 512, 22) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 100) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 102) in
  let v6 = wr(v5, 5, 97) in
  let v7 = wr(v6, 6, 117) in
  let v8 = wr(v7, 7, 108) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 79) in
  let v11 = wr(v10, 10, 114) in
  let v12 = wr(v11, 11, 100) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 58) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 65) in
  let v19 = wr(v18, 18, 83) in
  let v20 = wr(v19, 19, 67) in
  let v21 = wr(v20, 20, 34) in
  wr(v21, 21, 125);

fn load_c7(s:ints) -> ints =
  let v0 = wr(s, 512, 32) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 112) in
  let v4 = wr(v3, 3, 114) in
  let v5 = wr(v4, 4, 101) in
  let v6 = wr(v5, 5, 115) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 114) in
  let v9 = wr(v8, 8, 118) in
  let v10 = wr(v9, 9, 101) in
  let v11 = wr(v10, 10, 73) in
  let v12 = wr(v11, 11, 110) in
  let v13 = wr(v12, 12, 115) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 105) in
  let v18 = wr(v17, 17, 111) in
  let v19 = wr(v18, 18, 110) in
  let v20 = wr(v19, 19, 79) in
  let v21 = wr(v20, 20, 114) in
  let v22 = wr(v21, 21, 100) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 114) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 58) in
  let v27 = wr(v26, 26, 102) in
  let v28 = wr(v27, 27, 97) in
  let v29 = wr(v28, 28, 108) in
  let v30 = wr(v29, 29, 115) in
  let v31 = wr(v30, 30, 101) in
  wr(v31, 31, 125);

fn load_c8(s:ints) -> ints =
  let v0 = wr(s, 512, 26) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 101) in
  let v4 = wr(v3, 3, 110) in
  let v5 = wr(v4, 4, 97) in
  let v6 = wr(v5, 5, 98) in
  let v7 = wr(v6, 6, 108) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 80) in
  let v10 = wr(v9, 9, 114) in
  let v11 = wr(v10, 10, 111) in
  let v12 = wr(v11, 11, 103) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 115) in
  let v16 = wr(v15, 15, 115) in
  let v17 = wr(v16, 16, 66) in
  let v18 = wr(v17, 17, 97) in
  let v19 = wr(v18, 18, 114) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 116) in
  let v23 = wr(v22, 22, 114) in
  let v24 = wr(v23, 23, 117) in
  let v25 = wr(v24, 24, 101) in
  wr(v25, 25, 125);

fn load_c9(s:ints) -> ints =
  let v0 = wr(s, 512, 21) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 101) in
  let v4 = wr(v3, 3, 120) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 114) in
  let v8 = wr(v7, 7, 110) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 108) in
  let v11 = wr(v10, 10, 84) in
  let v12 = wr(v11, 11, 104) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 97) in
  let v16 = wr(v15, 15, 100) in
  let v17 = wr(v16, 16, 115) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 58) in
  let v20 = wr(v19, 19, 50) in
  wr(v20, 20, 125);

fn load_c10(s:ints) -> ints =
  let v0 = wr(s, 512, 31) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 109) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 120) in
  let v6 = wr(v5, 5, 84) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 109) in
  let v9 = wr(v8, 8, 112) in
  let v10 = wr(v9, 9, 68) in
  let v11 = wr(v10, 10, 105) in
  let v12 = wr(v11, 11, 114) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 99) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 111) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 121) in
  let v19 = wr(v18, 18, 83) in
  let v20 = wr(v19, 19, 105) in
  let v21 = wr(v20, 20, 122) in
  let v22 = wr(v21, 21, 101) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 58) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 53) in
  let v27 = wr(v26, 26, 48) in
  let v28 = wr(v27, 27, 71) in
  let v29 = wr(v28, 28, 66) in
  let v30 = wr(v29, 29, 34) in
  wr(v30, 30, 125);

fn load_c11(s:ints) -> ints =
  let v0 = wr(s, 512, 19) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 119) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 107) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 114) in
  let v9 = wr(v8, 8, 84) in
  let v10 = wr(v9, 9, 104) in
  let v11 = wr(v10, 10, 114) in
  let v12 = wr(v11, 11, 101) in
  let v13 = wr(v12, 12, 97) in
  let v14 = wr(v13, 13, 100) in
  let v15 = wr(v14, 14, 115) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 58) in
  let v18 = wr(v17, 17, 56) in
  wr(v18, 18, 125);

fn load_c12(s:ints) -> ints =
  let v0 = wr(s, 512, 29) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 101) in
  let v4 = wr(v3, 3, 120) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 110) in
  let v8 = wr(v7, 7, 115) in
  let v9 = wr(v8, 8, 105) in
  let v10 = wr(v9, 9, 111) in
  let v11 = wr(v10, 10, 110) in
  let v12 = wr(v11, 11, 68) in
  let v13 = wr(v12, 12, 105) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 101) in
  let v16 = wr(v15, 15, 99) in
  let v17 = wr(v16, 16, 116) in
  let v18 = wr(v17, 17, 111) in
  let v19 = wr(v18, 18, 114) in
  let v20 = wr(v19, 19, 121) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 58) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 47) in
  let v25 = wr(v24, 24, 101) in
  let v26 = wr(v25, 25, 120) in
  let v27 = wr(v26, 26, 116) in
  let v28 = wr(v27, 27, 34) in
  wr(v28, 28, 125);

fn load_c13(s:ints) -> ints =
  let v0 = wr(s, 512, 14) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 102) in
  let v4 = wr(v3, 3, 108) in
  let v5 = wr(v4, 4, 97) in
  let v6 = wr(v5, 5, 103) in
  let v7 = wr(v6, 6, 115) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 114) in
  let v12 = wr(v11, 11, 117) in
  let v13 = wr(v12, 12, 101) in
  wr(v13, 13, 125);

fn load_c14(s:ints) -> ints =
  let v0 = wr(s, 512, 33) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 104) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 100) in
  let v9 = wr(v8, 8, 115) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 56) in
  let v13 = wr(v12, 12, 44) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 109) in
  let v16 = wr(v15, 15, 101) in
  let v17 = wr(v16, 16, 109) in
  let v18 = wr(v17, 17, 111) in
  let v19 = wr(v18, 18, 114) in
  let v20 = wr(v19, 19, 121) in
  let v21 = wr(v20, 20, 76) in
  let v22 = wr(v21, 21, 105) in
  let v23 = wr(v22, 22, 109) in
  let v24 = wr(v23, 23, 105) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 58) in
  let v28 = wr(v27, 27, 34) in
  let v29 = wr(v28, 28, 52) in
  let v30 = wr(v29, 29, 71) in
  let v31 = wr(v30, 30, 66) in
  let v32 = wr(v31, 31, 34) in
  wr(v32, 32, 125);

fn load_c15(s:ints) -> ints =
  let v0 = wr(s, 512, 48) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 97) in
  let v4 = wr(v3, 3, 99) in
  let v5 = wr(v4, 4, 99) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 115) in
  let v8 = wr(v7, 7, 115) in
  let v9 = wr(v8, 8, 77) in
  let v10 = wr(v9, 9, 111) in
  let v11 = wr(v10, 10, 100) in
  let v12 = wr(v11, 11, 101) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 58) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 65) in
  let v17 = wr(v16, 16, 85) in
  let v18 = wr(v17, 17, 84) in
  let v19 = wr(v18, 18, 79) in
  let v20 = wr(v19, 19, 77) in
  let v21 = wr(v20, 20, 65) in
  let v22 = wr(v21, 21, 84) in
  let v23 = wr(v22, 22, 73) in
  let v24 = wr(v23, 23, 67) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 44) in
  let v27 = wr(v26, 26, 34) in
  let v28 = wr(v27, 27, 100) in
  let v29 = wr(v28, 28, 101) in
  let v30 = wr(v29, 29, 102) in
  let v31 = wr(v30, 30, 97) in
  let v32 = wr(v31, 31, 117) in
  let v33 = wr(v32, 32, 108) in
  let v34 = wr(v33, 33, 116) in
  let v35 = wr(v34, 34, 79) in
  let v36 = wr(v35, 35, 114) in
  let v37 = wr(v36, 36, 100) in
  let v38 = wr(v37, 37, 101) in
  let v39 = wr(v38, 38, 114) in
  let v40 = wr(v39, 39, 34) in
  let v41 = wr(v40, 40, 58) in
  let v42 = wr(v41, 41, 34) in
  let v43 = wr(v42, 42, 68) in
  let v44 = wr(v43, 43, 69) in
  let v45 = wr(v44, 44, 83) in
  let v46 = wr(v45, 45, 67) in
  let v47 = wr(v46, 46, 34) in
  wr(v47, 47, 125);

fn load_c16(s:ints) -> ints =
  let v0 = wr(s, 512, 57) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 112) in
  let v4 = wr(v3, 3, 114) in
  let v5 = wr(v4, 4, 101) in
  let v6 = wr(v5, 5, 115) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 114) in
  let v9 = wr(v8, 8, 118) in
  let v10 = wr(v9, 9, 101) in
  let v11 = wr(v10, 10, 73) in
  let v12 = wr(v11, 11, 110) in
  let v13 = wr(v12, 12, 115) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 105) in
  let v18 = wr(v17, 17, 111) in
  let v19 = wr(v18, 18, 110) in
  let v20 = wr(v19, 19, 79) in
  let v21 = wr(v20, 20, 114) in
  let v22 = wr(v21, 21, 100) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 114) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 58) in
  let v27 = wr(v26, 26, 116) in
  let v28 = wr(v27, 27, 114) in
  let v29 = wr(v28, 28, 117) in
  let v30 = wr(v29, 29, 101) in
  let v31 = wr(v30, 30, 44) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 101) in
  let v34 = wr(v33, 33, 110) in
  let v35 = wr(v34, 34, 97) in
  let v36 = wr(v35, 35, 98) in
  let v37 = wr(v36, 36, 108) in
  let v38 = wr(v37, 37, 101) in
  let v39 = wr(v38, 38, 80) in
  let v40 = wr(v39, 39, 114) in
  let v41 = wr(v40, 40, 111) in
  let v42 = wr(v41, 41, 103) in
  let v43 = wr(v42, 42, 114) in
  let v44 = wr(v43, 43, 101) in
  let v45 = wr(v44, 44, 115) in
  let v46 = wr(v45, 45, 115) in
  let v47 = wr(v46, 46, 66) in
  let v48 = wr(v47, 47, 97) in
  let v49 = wr(v48, 48, 114) in
  let v50 = wr(v49, 49, 34) in
  let v51 = wr(v50, 50, 58) in
  let v52 = wr(v51, 51, 102) in
  let v53 = wr(v52, 52, 97) in
  let v54 = wr(v53, 53, 108) in
  let v55 = wr(v54, 54, 115) in
  let v56 = wr(v55, 55, 101) in
  wr(v56, 56, 125);

fn load_c17(s:ints) -> ints =
  let v0 = wr(s, 512, 39) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 101) in
  let v4 = wr(v3, 3, 120) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 114) in
  let v8 = wr(v7, 7, 110) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 108) in
  let v11 = wr(v10, 10, 84) in
  let v12 = wr(v11, 11, 104) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 97) in
  let v16 = wr(v15, 15, 100) in
  let v17 = wr(v16, 16, 115) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 58) in
  let v20 = wr(v19, 19, 49) in
  let v21 = wr(v20, 20, 44) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 119) in
  let v24 = wr(v23, 23, 111) in
  let v25 = wr(v24, 24, 114) in
  let v26 = wr(v25, 25, 107) in
  let v27 = wr(v26, 26, 101) in
  let v28 = wr(v27, 27, 114) in
  let v29 = wr(v28, 28, 84) in
  let v30 = wr(v29, 29, 104) in
  let v31 = wr(v30, 30, 114) in
  let v32 = wr(v31, 31, 101) in
  let v33 = wr(v32, 32, 97) in
  let v34 = wr(v33, 33, 100) in
  let v35 = wr(v34, 34, 115) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 58) in
  let v38 = wr(v37, 37, 52) in
  wr(v38, 38, 125);

fn load_c18(s:ints) -> ints =
  let v0 = wr(s, 512, 51) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 109) in
  let v6 = wr(v5, 5, 112) in
  let v7 = wr(v6, 6, 68) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 114) in
  let v10 = wr(v9, 9, 101) in
  let v11 = wr(v10, 10, 99) in
  let v12 = wr(v11, 11, 116) in
  let v13 = wr(v12, 12, 111) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 121) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 58) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 47) in
  let v20 = wr(v19, 19, 116) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 44) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 109) in
  let v25 = wr(v24, 24, 97) in
  let v26 = wr(v25, 25, 120) in
  let v27 = wr(v26, 26, 84) in
  let v28 = wr(v27, 27, 101) in
  let v29 = wr(v28, 28, 109) in
  let v30 = wr(v29, 29, 112) in
  let v31 = wr(v30, 30, 68) in
  let v32 = wr(v31, 31, 105) in
  let v33 = wr(v32, 32, 114) in
  let v34 = wr(v33, 33, 101) in
  let v35 = wr(v34, 34, 99) in
  let v36 = wr(v35, 35, 116) in
  let v37 = wr(v36, 36, 111) in
  let v38 = wr(v37, 37, 114) in
  let v39 = wr(v38, 38, 121) in
  let v40 = wr(v39, 39, 83) in
  let v41 = wr(v40, 40, 105) in
  let v42 = wr(v41, 41, 122) in
  let v43 = wr(v42, 42, 101) in
  let v44 = wr(v43, 43, 34) in
  let v45 = wr(v44, 44, 58) in
  let v46 = wr(v45, 45, 34) in
  let v47 = wr(v46, 46, 49) in
  let v48 = wr(v47, 47, 71) in
  let v49 = wr(v48, 48, 66) in
  let v50 = wr(v49, 49, 34) in
  wr(v50, 50, 125);

fn load_c19(s:ints) -> ints =
  let v0 = wr(s, 512, 41) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 101) in
  let v4 = wr(v3, 3, 120) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 110) in
  let v8 = wr(v7, 7, 115) in
  let v9 = wr(v8, 8, 105) in
  let v10 = wr(v9, 9, 111) in
  let v11 = wr(v10, 10, 110) in
  let v12 = wr(v11, 11, 68) in
  let v13 = wr(v12, 12, 105) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 101) in
  let v16 = wr(v15, 15, 99) in
  let v17 = wr(v16, 16, 116) in
  let v18 = wr(v17, 17, 111) in
  let v19 = wr(v18, 18, 114) in
  let v20 = wr(v19, 19, 121) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 58) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 47) in
  let v25 = wr(v24, 24, 101) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 44) in
  let v28 = wr(v27, 27, 34) in
  let v29 = wr(v28, 28, 102) in
  let v30 = wr(v29, 29, 108) in
  let v31 = wr(v30, 30, 97) in
  let v32 = wr(v31, 31, 103) in
  let v33 = wr(v32, 32, 115) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 58) in
  let v36 = wr(v35, 35, 102) in
  let v37 = wr(v36, 36, 97) in
  let v38 = wr(v37, 37, 108) in
  let v39 = wr(v38, 38, 115) in
  let v40 = wr(v39, 39, 101) in
  wr(v40, 40, 125);

fn load_c20(s:ints) -> ints =
  let v0 = wr(s, 512, 26) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 104) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 100) in
  let v9 = wr(v8, 8, 115) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 49) in
  let v13 = wr(v12, 12, 44) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 102) in
  let v16 = wr(v15, 15, 108) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 103) in
  let v19 = wr(v18, 18, 115) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 110) in
  let v23 = wr(v22, 22, 117) in
  let v24 = wr(v23, 23, 108) in
  let v25 = wr(v24, 24, 108) in
  wr(v25, 25, 125);

fn load_c21(s:ints) -> ints =
  let v0 = wr(s, 512, 253) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 104) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 100) in
  let v9 = wr(v8, 8, 115) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 52) in
  let v13 = wr(v12, 12, 44) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 109) in
  let v16 = wr(v15, 15, 101) in
  let v17 = wr(v16, 16, 109) in
  let v18 = wr(v17, 17, 111) in
  let v19 = wr(v18, 18, 114) in
  let v20 = wr(v19, 19, 121) in
  let v21 = wr(v20, 20, 76) in
  let v22 = wr(v21, 21, 105) in
  let v23 = wr(v22, 22, 109) in
  let v24 = wr(v23, 23, 105) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 58) in
  let v28 = wr(v27, 27, 34) in
  let v29 = wr(v28, 28, 56) in
  let v30 = wr(v29, 29, 71) in
  let v31 = wr(v30, 30, 66) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 44) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 116) in
  let v36 = wr(v35, 35, 101) in
  let v37 = wr(v36, 36, 109) in
  let v38 = wr(v37, 37, 112) in
  let v39 = wr(v38, 38, 68) in
  let v40 = wr(v39, 39, 105) in
  let v41 = wr(v40, 40, 114) in
  let v42 = wr(v41, 41, 101) in
  let v43 = wr(v42, 42, 99) in
  let v44 = wr(v43, 43, 116) in
  let v45 = wr(v44, 44, 111) in
  let v46 = wr(v45, 45, 114) in
  let v47 = wr(v46, 46, 121) in
  let v48 = wr(v47, 47, 34) in
  let v49 = wr(v48, 48, 58) in
  let v50 = wr(v49, 49, 34) in
  let v51 = wr(v50, 50, 116) in
  let v52 = wr(v51, 51, 34) in
  let v53 = wr(v52, 52, 44) in
  let v54 = wr(v53, 53, 34) in
  let v55 = wr(v54, 54, 97) in
  let v56 = wr(v55, 55, 99) in
  let v57 = wr(v56, 56, 99) in
  let v58 = wr(v57, 57, 101) in
  let v59 = wr(v58, 58, 115) in
  let v60 = wr(v59, 59, 115) in
  let v61 = wr(v60, 60, 77) in
  let v62 = wr(v61, 61, 111) in
  let v63 = wr(v62, 62, 100) in
  let v64 = wr(v63, 63, 101) in
  let v65 = wr(v64, 64, 34) in
  let v66 = wr(v65, 65, 58) in
  let v67 = wr(v66, 66, 34) in
  let v68 = wr(v67, 67, 82) in
  let v69 = wr(v68, 68, 87) in
  let v70 = wr(v69, 69, 34) in
  let v71 = wr(v70, 70, 44) in
  let v72 = wr(v71, 71, 34) in
  let v73 = wr(v72, 72, 100) in
  let v74 = wr(v73, 73, 101) in
  let v75 = wr(v74, 74, 102) in
  let v76 = wr(v75, 75, 97) in
  let v77 = wr(v76, 76, 117) in
  let v78 = wr(v77, 77, 108) in
  let v79 = wr(v78, 78, 116) in
  let v80 = wr(v79, 79, 79) in
  let v81 = wr(v80, 80, 114) in
  let v82 = wr(v81, 81, 100) in
  let v83 = wr(v82, 82, 101) in
  let v84 = wr(v83, 83, 114) in
  let v85 = wr(v84, 84, 34) in
  let v86 = wr(v85, 85, 58) in
  let v87 = wr(v86, 86, 34) in
  let v88 = wr(v87, 87, 65) in
  let v89 = wr(v88, 88, 83) in
  let v90 = wr(v89, 89, 67) in
  let v91 = wr(v90, 90, 34) in
  let v92 = wr(v91, 91, 44) in
  let v93 = wr(v92, 92, 34) in
  let v94 = wr(v93, 93, 112) in
  let v95 = wr(v94, 94, 114) in
  let v96 = wr(v95, 95, 101) in
  let v97 = wr(v96, 96, 115) in
  let v98 = wr(v97, 97, 101) in
  let v99 = wr(v98, 98, 114) in
  let v100 = wr(v99, 99, 118) in
  let v101 = wr(v100, 100, 101) in
  let v102 = wr(v101, 101, 73) in
  let v103 = wr(v102, 102, 110) in
  let v104 = wr(v103, 103, 115) in
  let v105 = wr(v104, 104, 101) in
  let v106 = wr(v105, 105, 114) in
  let v107 = wr(v106, 106, 116) in
  let v108 = wr(v107, 107, 105) in
  let v109 = wr(v108, 108, 111) in
  let v110 = wr(v109, 109, 110) in
  let v111 = wr(v110, 110, 79) in
  let v112 = wr(v111, 111, 114) in
  let v113 = wr(v112, 112, 100) in
  let v114 = wr(v113, 113, 101) in
  let v115 = wr(v114, 114, 114) in
  let v116 = wr(v115, 115, 34) in
  let v117 = wr(v116, 116, 58) in
  let v118 = wr(v117, 117, 102) in
  let v119 = wr(v118, 118, 97) in
  let v120 = wr(v119, 119, 108) in
  let v121 = wr(v120, 120, 115) in
  let v122 = wr(v121, 121, 101) in
  let v123 = wr(v122, 122, 44) in
  let v124 = wr(v123, 123, 34) in
  let v125 = wr(v124, 124, 101) in
  let v126 = wr(v125, 125, 110) in
  let v127 = wr(v126, 126, 97) in
  let v128 = wr(v127, 127, 98) in
  let v129 = wr(v128, 128, 108) in
  let v130 = wr(v129, 129, 101) in
  let v131 = wr(v130, 130, 80) in
  let v132 = wr(v131, 131, 114) in
  let v133 = wr(v132, 132, 111) in
  let v134 = wr(v133, 133, 103) in
  let v135 = wr(v134, 134, 114) in
  let v136 = wr(v135, 135, 101) in
  let v137 = wr(v136, 136, 115) in
  let v138 = wr(v137, 137, 115) in
  let v139 = wr(v138, 138, 66) in
  let v140 = wr(v139, 139, 97) in
  let v141 = wr(v140, 140, 114) in
  let v142 = wr(v141, 141, 34) in
  let v143 = wr(v142, 142, 58) in
  let v144 = wr(v143, 143, 116) in
  let v145 = wr(v144, 144, 114) in
  let v146 = wr(v145, 145, 117) in
  let v147 = wr(v146, 146, 101) in
  let v148 = wr(v147, 147, 44) in
  let v149 = wr(v148, 148, 34) in
  let v150 = wr(v149, 149, 101) in
  let v151 = wr(v150, 150, 120) in
  let v152 = wr(v151, 151, 116) in
  let v153 = wr(v152, 152, 101) in
  let v154 = wr(v153, 153, 114) in
  let v155 = wr(v154, 154, 110) in
  let v156 = wr(v155, 155, 97) in
  let v157 = wr(v156, 156, 108) in
  let v158 = wr(v157, 157, 84) in
  let v159 = wr(v158, 158, 104) in
  let v160 = wr(v159, 159, 114) in
  let v161 = wr(v160, 160, 101) in
  let v162 = wr(v161, 161, 97) in
  let v163 = wr(v162, 162, 100) in
  let v164 = wr(v163, 163, 115) in
  let v165 = wr(v164, 164, 34) in
  let v166 = wr(v165, 165, 58) in
  let v167 = wr(v166, 166, 50) in
  let v168 = wr(v167, 167, 44) in
  let v169 = wr(v168, 168, 34) in
  let v170 = wr(v169, 169, 109) in
  let v171 = wr(v170, 170, 97) in
  let v172 = wr(v171, 171, 120) in
  let v173 = wr(v172, 172, 84) in
  let v174 = wr(v173, 173, 101) in
  let v175 = wr(v174, 174, 109) in
  let v176 = wr(v175, 175, 112) in
  let v177 = wr(v176, 176, 68) in
  let v178 = wr(v177, 177, 105) in
  let v179 = wr(v178, 178, 114) in
  let v180 = wr(v179, 179, 101) in
  let v181 = wr(v180, 180, 99) in
  let v182 = wr(v181, 181, 116) in
  let v183 = wr(v182, 182, 111) in
  let v184 = wr(v183, 183, 114) in
  let v185 = wr(v184, 184, 121) in
  let v186 = wr(v185, 185, 83) in
  let v187 = wr(v186, 186, 105) in
  let v188 = wr(v187, 187, 122) in
  let v189 = wr(v188, 188, 101) in
  let v190 = wr(v189, 189, 34) in
  let v191 = wr(v190, 190, 58) in
  let v192 = wr(v191, 191, 34) in
  let v193 = wr(v192, 192, 57) in
  let v194 = wr(v193, 193, 71) in
  let v195 = wr(v194, 194, 66) in
  let v196 = wr(v195, 195, 34) in
  let v197 = wr(v196, 196, 44) in
  let v198 = wr(v197, 197, 34) in
  let v199 = wr(v198, 198, 119) in
  let v200 = wr(v199, 199, 111) in
  let v201 = wr(v200, 200, 114) in
  let v202 = wr(v201, 201, 107) in
  let v203 = wr(v202, 202, 101) in
  let v204 = wr(v203, 203, 114) in
  let v205 = wr(v204, 204, 84) in
  let v206 = wr(v205, 205, 104) in
  let v207 = wr(v206, 206, 114) in
  let v208 = wr(v207, 207, 101) in
  let v209 = wr(v208, 208, 97) in
  let v210 = wr(v209, 209, 100) in
  let v211 = wr(v210, 210, 115) in
  let v212 = wr(v211, 211, 34) in
  let v213 = wr(v212, 212, 58) in
  let v214 = wr(v213, 213, 52) in
  let v215 = wr(v214, 214, 44) in
  let v216 = wr(v215, 215, 34) in
  let v217 = wr(v216, 216, 101) in
  let v218 = wr(v217, 217, 120) in
  let v219 = wr(v218, 218, 116) in
  let v220 = wr(v219, 219, 101) in
  let v221 = wr(v220, 220, 110) in
  let v222 = wr(v221, 221, 115) in
  let v223 = wr(v222, 222, 105) in
  let v224 = wr(v223, 223, 111) in
  let v225 = wr(v224, 224, 110) in
  let v226 = wr(v225, 225, 68) in
  let v227 = wr(v226, 226, 105) in
  let v228 = wr(v227, 227, 114) in
  let v229 = wr(v228, 228, 101) in
  let v230 = wr(v229, 229, 99) in
  let v231 = wr(v230, 230, 116) in
  let v232 = wr(v231, 231, 111) in
  let v233 = wr(v232, 232, 114) in
  let v234 = wr(v233, 233, 121) in
  let v235 = wr(v234, 234, 34) in
  let v236 = wr(v235, 235, 58) in
  let v237 = wr(v236, 236, 34) in
  let v238 = wr(v237, 237, 101) in
  let v239 = wr(v238, 238, 34) in
  let v240 = wr(v239, 239, 44) in
  let v241 = wr(v240, 240, 34) in
  let v242 = wr(v241, 241, 102) in
  let v243 = wr(v242, 242, 108) in
  let v244 = wr(v243, 243, 97) in
  let v245 = wr(v244, 244, 103) in
  let v246 = wr(v245, 245, 115) in
  let v247 = wr(v246, 246, 34) in
  let v248 = wr(v247, 247, 58) in
  let v249 = wr(v248, 248, 116) in
  let v250 = wr(v249, 249, 114) in
  let v251 = wr(v250, 250, 117) in
  let v252 = wr(v251, 251, 101) in
  wr(v252, 252, 125);

fn load_c22(s:ints) -> ints =
  let v0 = wr(s, 512, 25) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 104) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 100) in
  let v9 = wr(v8, 8, 115) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 49) in
  let v13 = wr(v12, 12, 44) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 104) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 101) in
  let v19 = wr(v18, 18, 97) in
  let v20 = wr(v19, 19, 100) in
  let v21 = wr(v20, 20, 115) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 58) in
  let v24 = wr(v23, 23, 50) in
  wr(v24, 24, 125);

fn load_c23(s:ints) -> ints =
  let v0 = wr(s, 512, 41) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 109) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 109) in
  let v6 = wr(v5, 5, 111) in
  let v7 = wr(v6, 6, 114) in
  let v8 = wr(v7, 7, 121) in
  let v9 = wr(v8, 8, 76) in
  let v10 = wr(v9, 9, 105) in
  let v11 = wr(v10, 10, 109) in
  let v12 = wr(v11, 11, 105) in
  let v13 = wr(v12, 12, 116) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 49) in
  let v18 = wr(v17, 17, 71) in
  let v19 = wr(v18, 18, 66) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 44) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 109) in
  let v24 = wr(v23, 23, 101) in
  let v25 = wr(v24, 24, 109) in
  let v26 = wr(v25, 25, 111) in
  let v27 = wr(v26, 26, 114) in
  let v28 = wr(v27, 27, 121) in
  let v29 = wr(v28, 28, 76) in
  let v30 = wr(v29, 29, 105) in
  let v31 = wr(v30, 30, 109) in
  let v32 = wr(v31, 31, 105) in
  let v33 = wr(v32, 32, 116) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 58) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 50) in
  let v38 = wr(v37, 37, 71) in
  let v39 = wr(v38, 38, 66) in
  let v40 = wr(v39, 39, 34) in
  wr(v40, 40, 125);

fn load_c24(s:ints) -> ints =
  let v0 = wr(s, 512, 50) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 97) in
  let v4 = wr(v3, 3, 99) in
  let v5 = wr(v4, 4, 99) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 115) in
  let v8 = wr(v7, 7, 115) in
  let v9 = wr(v8, 8, 77) in
  let v10 = wr(v9, 9, 111) in
  let v11 = wr(v10, 10, 100) in
  let v12 = wr(v11, 11, 101) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 58) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 82) in
  let v17 = wr(v16, 16, 79) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 44) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 102) in
  let v22 = wr(v21, 21, 108) in
  let v23 = wr(v22, 22, 97) in
  let v24 = wr(v23, 23, 103) in
  let v25 = wr(v24, 24, 115) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 58) in
  let v28 = wr(v27, 27, 116) in
  let v29 = wr(v28, 28, 114) in
  let v30 = wr(v29, 29, 117) in
  let v31 = wr(v30, 30, 101) in
  let v32 = wr(v31, 31, 44) in
  let v33 = wr(v32, 32, 34) in
  let v34 = wr(v33, 33, 97) in
  let v35 = wr(v34, 34, 99) in
  let v36 = wr(v35, 35, 99) in
  let v37 = wr(v36, 36, 101) in
  let v38 = wr(v37, 37, 115) in
  let v39 = wr(v38, 38, 115) in
  let v40 = wr(v39, 39, 77) in
  let v41 = wr(v40, 40, 111) in
  let v42 = wr(v41, 41, 100) in
  let v43 = wr(v42, 42, 101) in
  let v44 = wr(v43, 43, 34) in
  let v45 = wr(v44, 44, 58) in
  let v46 = wr(v45, 45, 34) in
  let v47 = wr(v46, 46, 82) in
  let v48 = wr(v47, 47, 87) in
  let v49 = wr(v48, 48, 34) in
  wr(v49, 49, 125);

fn load_c25(s:ints) -> ints =
  let v0 = wr(s, 512, 44) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 100) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 102) in
  let v6 = wr(v5, 5, 97) in
  let v7 = wr(v6, 6, 117) in
  let v8 = wr(v7, 7, 108) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 79) in
  let v11 = wr(v10, 10, 114) in
  let v12 = wr(v11, 11, 100) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 58) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 65) in
  let v19 = wr(v18, 18, 83) in
  let v20 = wr(v19, 19, 67) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 44) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 100) in
  let v25 = wr(v24, 24, 101) in
  let v26 = wr(v25, 25, 102) in
  let v27 = wr(v26, 26, 97) in
  let v28 = wr(v27, 27, 117) in
  let v29 = wr(v28, 28, 108) in
  let v30 = wr(v29, 29, 116) in
  let v31 = wr(v30, 30, 79) in
  let v32 = wr(v31, 31, 114) in
  let v33 = wr(v32, 32, 100) in
  let v34 = wr(v33, 33, 101) in
  let v35 = wr(v34, 34, 114) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 58) in
  let v38 = wr(v37, 37, 34) in
  let v39 = wr(v38, 38, 68) in
  let v40 = wr(v39, 39, 69) in
  let v41 = wr(v40, 40, 83) in
  let v42 = wr(v41, 41, 67) in
  let v43 = wr(v42, 42, 34) in
  wr(v43, 43, 125);

fn load_c26(s:ints) -> ints =
  let v0 = wr(s, 512, 37) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 119) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 107) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 114) in
  let v9 = wr(v8, 8, 84) in
  let v10 = wr(v9, 9, 104) in
  let v11 = wr(v10, 10, 114) in
  let v12 = wr(v11, 11, 101) in
  let v13 = wr(v12, 12, 97) in
  let v14 = wr(v13, 13, 100) in
  let v15 = wr(v14, 14, 115) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 58) in
  let v18 = wr(v17, 17, 50) in
  let v19 = wr(v18, 18, 44) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 119) in
  let v22 = wr(v21, 21, 111) in
  let v23 = wr(v22, 22, 114) in
  let v24 = wr(v23, 23, 107) in
  let v25 = wr(v24, 24, 101) in
  let v26 = wr(v25, 25, 114) in
  let v27 = wr(v26, 26, 84) in
  let v28 = wr(v27, 27, 104) in
  let v29 = wr(v28, 28, 114) in
  let v30 = wr(v29, 29, 101) in
  let v31 = wr(v30, 30, 97) in
  let v32 = wr(v31, 31, 100) in
  let v33 = wr(v32, 32, 115) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 58) in
  let v36 = wr(v35, 35, 52) in
  wr(v36, 36, 125);

fn load_c27(s:ints) -> ints =
  let v0 = wr(s, 512, 28) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 102) in
  let v4 = wr(v3, 3, 108) in
  let v5 = wr(v4, 4, 97) in
  let v6 = wr(v5, 5, 103) in
  let v7 = wr(v6, 6, 115) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 114) in
  let v12 = wr(v11, 11, 117) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 44) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 102) in
  let v17 = wr(v16, 16, 108) in
  let v18 = wr(v17, 17, 97) in
  let v19 = wr(v18, 18, 103) in
  let v20 = wr(v19, 19, 115) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 58) in
  let v23 = wr(v22, 22, 102) in
  let v24 = wr(v23, 23, 97) in
  let v25 = wr(v24, 24, 108) in
  let v26 = wr(v25, 25, 115) in
  let v27 = wr(v26, 26, 101) in
  wr(v27, 27, 125);

fn load_c28(s:ints) -> ints =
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

fn load_c29(s:ints) -> ints =
  let v0 = wr(s, 512, 23) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 104) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 100) in
  let v9 = wr(v8, 8, 115) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 52) in
  let v13 = wr(v12, 12, 44) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 101) in
  let v16 = wr(v15, 15, 120) in
  let v17 = wr(v16, 16, 116) in
  let v18 = wr(v17, 17, 114) in
  let v19 = wr(v18, 18, 97) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 49) in
  wr(v22, 22, 125);

fn load_c30(s:ints) -> ints =
  let v0 = wr(s, 512, 12) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 104) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 100) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 58) in
  let v11 = wr(v10, 10, 52) in
  wr(v11, 11, 125);

fn load_c31(s:ints) -> ints =
  let v0 = wr(s, 512, 20) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 97) in
  let v4 = wr(v3, 3, 99) in
  let v5 = wr(v4, 4, 99) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 115) in
  let v8 = wr(v7, 7, 115) in
  let v9 = wr(v8, 8, 95) in
  let v10 = wr(v9, 9, 109) in
  let v11 = wr(v10, 10, 111) in
  let v12 = wr(v11, 11, 100) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 82) in
  let v18 = wr(v17, 17, 79) in
  let v19 = wr(v18, 18, 34) in
  wr(v19, 19, 125);

fn load_c32(s:ints) -> ints =
  let v0 = wr(s, 512, 11) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 70) in
  let v4 = wr(v3, 3, 76) in
  let v5 = wr(v4, 4, 65) in
  let v6 = wr(v5, 5, 71) in
  let v7 = wr(v6, 6, 83) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 49) in
  wr(v10, 10, 125);

fn load_c33(s:ints) -> ints =
  let v0 = wr(s, 512, 14) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 104) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 100) in
  let v9 = wr(v8, 8, 115) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 52) in
  let v13 = wr(v12, 12, 44) in
  wr(v13, 13, 125);

fn load_c34(s:ints) -> ints =
  let v0 = wr(s, 512, 32) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 104) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 100) in
  let v9 = wr(v8, 8, 115) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 52) in
  let v13 = wr(v12, 12, 44) in
  let v14 = wr(v13, 13, 44) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 119) in
  let v17 = wr(v16, 16, 111) in
  let v18 = wr(v17, 17, 114) in
  let v19 = wr(v18, 18, 107) in
  let v20 = wr(v19, 19, 101) in
  let v21 = wr(v20, 20, 114) in
  let v22 = wr(v21, 21, 84) in
  let v23 = wr(v22, 22, 104) in
  let v24 = wr(v23, 23, 114) in
  let v25 = wr(v24, 24, 101) in
  let v26 = wr(v25, 25, 97) in
  let v27 = wr(v26, 26, 100) in
  let v28 = wr(v27, 27, 115) in
  let v29 = wr(v28, 28, 34) in
  let v30 = wr(v29, 29, 58) in
  let v31 = wr(v30, 30, 50) in
  wr(v31, 31, 125);

fn load_c35(s:ints) -> ints =
  let v0 = wr(s, 512, 7) in
  let v1 = wr(v0, 0, 91) in
  let v2 = wr(v1, 1, 49) in
  let v3 = wr(v2, 2, 44) in
  let v4 = wr(v3, 3, 50) in
  let v5 = wr(v4, 4, 44) in
  let v6 = wr(v5, 5, 51) in
  wr(v6, 6, 93);

fn load_c36(s:ints) -> ints =
  wr(s, 512, 0);

fn load_c37(s:ints) -> ints =
  let v0 = wr(s, 512, 23) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 109) in
  let v6 = wr(v5, 5, 112) in
  let v7 = wr(v6, 6, 68) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 114) in
  let v10 = wr(v9, 9, 101) in
  let v11 = wr(v10, 10, 99) in
  let v12 = wr(v11, 11, 116) in
  let v13 = wr(v12, 12, 111) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 121) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 58) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 97) in
  let v20 = wr(v19, 19, 1) in
  let v21 = wr(v20, 20, 98) in
  let v22 = wr(v21, 21, 34) in
  wr(v22, 22, 125);

fn load_c38(s:ints) -> ints =
  let v0 = wr(s, 512, 12) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 104) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 100) in
  let v9 = wr(v8, 8, 115) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  wr(v11, 11, 52);

fn load_c39(s:ints) -> ints =
  let v0 = wr(s, 512, 13) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 104) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 100) in
  let v9 = wr(v8, 8, 115) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 32) in
  let v12 = wr(v11, 11, 52) in
  wr(v12, 12, 125);

fn load_c40(s:ints) -> ints =
  let v0 = wr(s, 512, 11) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 116) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 114) in
  let v5 = wr(v4, 4, 101) in
  let v6 = wr(v5, 5, 97) in
  let v7 = wr(v6, 6, 100) in
  let v8 = wr(v7, 7, 115) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 52) in
  wr(v10, 10, 125);

fn load_c41(s:ints) -> ints =
  let v0 = wr(s, 512, 5) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 125) in
  let v3 = wr(v2, 2, 32) in
  let v4 = wr(v3, 3, 91) in
  wr(v4, 4, 93);

fn load_c42(s:ints) -> ints =
  let v0 = wr(s, 512, 41) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 101) in
  let v4 = wr(v3, 3, 120) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 114) in
  let v8 = wr(v7, 7, 110) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 108) in
  let v11 = wr(v10, 10, 84) in
  let v12 = wr(v11, 11, 104) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 97) in
  let v16 = wr(v15, 15, 100) in
  let v17 = wr(v16, 16, 115) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 58) in
  let v20 = wr(v19, 19, 49) in
  let v21 = wr(v20, 20, 44) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 120) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 101) in
  let v27 = wr(v26, 26, 114) in
  let v28 = wr(v27, 27, 110) in
  let v29 = wr(v28, 28, 97) in
  let v30 = wr(v29, 29, 108) in
  let v31 = wr(v30, 30, 84) in
  let v32 = wr(v31, 31, 104) in
  let v33 = wr(v32, 32, 114) in
  let v34 = wr(v33, 33, 101) in
  let v35 = wr(v34, 34, 97) in
  let v36 = wr(v35, 35, 100) in
  let v37 = wr(v36, 36, 115) in
  let v38 = wr(v37, 37, 34) in
  let v39 = wr(v38, 38, 58) in
  let v40 = wr(v39, 39, 50) in
  wr(v40, 40, 125);

fn load_c43(s:ints) -> ints =
  let v0 = wr(s, 512, 16) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 102) in
  let v4 = wr(v3, 3, 108) in
  let v5 = wr(v4, 4, 97) in
  let v6 = wr(v5, 5, 103) in
  let v7 = wr(v6, 6, 115) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 91) in
  let v11 = wr(v10, 10, 49) in
  let v12 = wr(v11, 11, 44) in
  let v13 = wr(v12, 12, 50) in
  let v14 = wr(v13, 13, 44) in
  let v15 = wr(v14, 14, 93) in
  wr(v15, 15, 125);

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
  let r22 = record_test(w22, 22, 5) in
  let l23 = load_c23(r22) in
  let w23 = run_validate(l23) in
  let r23 = record_test(w23, 23, 5) in
  let l24 = load_c24(r23) in
  let w24 = run_validate(l24) in
  let r24 = record_test(w24, 24, 5) in
  let l25 = load_c25(r24) in
  let w25 = run_validate(l25) in
  let r25 = record_test(w25, 25, 5) in
  let l26 = load_c26(r25) in
  let w26 = run_validate(l26) in
  let r26 = record_test(w26, 26, 5) in
  let l27 = load_c27(r26) in
  let w27 = run_validate(l27) in
  let r27 = record_test(w27, 27, 5) in
  let l28 = load_c28(r27) in
  let w28 = run_validate(l28) in
  let r28 = record_test(w28, 28, 4) in
  let l29 = load_c29(r28) in
  let w29 = run_validate(l29) in
  let r29 = record_test(w29, 29, 4) in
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
  let r33 = record_test(w33, 33, 6) in
  let l34 = load_c34(r33) in
  let w34 = run_validate(l34) in
  let r34 = record_test(w34, 34, 8) in
  let l35 = load_c35(r34) in
  let w35 = run_validate(l35) in
  let r35 = record_test(w35, 35, 2) in
  let l36 = load_c36(r35) in
  let w36 = run_validate(l36) in
  let r36 = record_test(w36, 36, 1) in
  let l37 = load_c37(r36) in
  let w37 = run_validate(l37) in
  let r37 = record_test(w37, 37, 7) in
  let l38 = load_c38(r37) in
  let w38 = run_validate(l38) in
  let r38 = record_test(w38, 38, 3) in
  let l39 = load_c39(r38) in
  let w39 = run_validate(l39) in
  let r39 = record_test(w39, 39, 3) in
  let l40 = load_c40(r39) in
  let w40 = run_validate(l40) in
  let r40 = record_test(w40, 40, 8) in
  let l41 = load_c41(r40) in
  let w41 = run_validate(l41) in
  let r41 = record_test(w41, 41, 3) in
  let l42 = load_c42(r41) in
  let w42 = run_validate(l42) in
  let r42 = record_test(w42, 42, 5) in
  let l43 = load_c43(r42) in
  let w43 = run_validate(l43) in
  record_test(w43, 43, 6);

fn sum_pass(s:ints, i:int) -> ints =
  let acc = rd(s, 4002) in
  let v = rd(s, 3000 + i) in
  wr(s, 4002, acc + v);

fn write_header(s:ints) -> ints =
  let a = wr(s, 4000, 1145783362) in
  let b = wr(a, 4001, 44) in
  wr(b, 4003, 1);

fn main(s:ints) -> ints =
  let s1 = run_all_tests(s) in
  let s2 = wr(s1, 4002, 0) in
  let s3 = iterate(sum_pass, 44, s2) in
  write_header(s3);
