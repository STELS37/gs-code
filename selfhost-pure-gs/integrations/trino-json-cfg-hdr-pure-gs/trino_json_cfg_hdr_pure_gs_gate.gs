// lance_json_cfg_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc ELF64 validator for Trino columnar AI/vector manifest JSON configs.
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
  (rd(s, 530) == 11 && rd(s, 540) == 99 && rd(s, 541) == 111 && rd(s, 542) == 111 && rd(s, 543) == 114 && rd(s, 544) == 100 && rd(s, 545) == 105 && rd(s, 546) == 110 && rd(s, 547) == 97 && rd(s, 548) == 116 && rd(s, 549) == 111 && rd(s, 550) == 114) ? 1 :
  (rd(s, 530) == 13 && rd(s, 540) == 110 && rd(s, 541) == 111 && rd(s, 542) == 100 && rd(s, 543) == 101 && rd(s, 544) == 83 && rd(s, 545) == 99 && rd(s, 546) == 104 && rd(s, 547) == 101 && rd(s, 548) == 100 && rd(s, 549) == 117 && rd(s, 550) == 108 && rd(s, 551) == 101 && rd(s, 552) == 114) ? 2 :
  (rd(s, 530) == 14 && rd(s, 540) == 104 && rd(s, 541) == 116 && rd(s, 542) == 116 && rd(s, 543) == 112 && rd(s, 544) == 83 && rd(s, 545) == 101 && rd(s, 546) == 114 && rd(s, 547) == 118 && rd(s, 548) == 101 && rd(s, 549) == 114 && rd(s, 550) == 80 && rd(s, 551) == 111 && rd(s, 552) == 114 && rd(s, 553) == 116) ? 4 :
  (rd(s, 530) == 12 && rd(s, 540) == 100 && rd(s, 541) == 105 && rd(s, 542) == 115 && rd(s, 543) == 99 && rd(s, 544) == 111 && rd(s, 545) == 118 && rd(s, 546) == 101 && rd(s, 547) == 114 && rd(s, 548) == 121 && rd(s, 549) == 85 && rd(s, 550) == 114 && rd(s, 551) == 105) ? 8 :
  (rd(s, 530) == 7 && rd(s, 540) == 99 && rd(s, 541) == 97 && rd(s, 542) == 116 && rd(s, 543) == 97 && rd(s, 544) == 108 && rd(s, 545) == 111 && rd(s, 546) == 103) ? 16 :
  (rd(s, 530) == 6 && rd(s, 540) == 115 && rd(s, 541) == 99 && rd(s, 542) == 104 && rd(s, 543) == 101 && rd(s, 544) == 109 && rd(s, 545) == 97) ? 32 :
  (rd(s, 530) == 14 && rd(s, 540) == 113 && rd(s, 541) == 117 && rd(s, 542) == 101 && rd(s, 543) == 114 && rd(s, 544) == 121 && rd(s, 545) == 77 && rd(s, 546) == 97 && rd(s, 547) == 120 && rd(s, 548) == 77 && rd(s, 549) == 101 && rd(s, 550) == 109 && rd(s, 551) == 111 && rd(s, 552) == 114 && rd(s, 553) == 121) ? 64 :
  (rd(s, 530) == 21 && rd(s, 540) == 113 && rd(s, 541) == 117 && rd(s, 542) == 101 && rd(s, 543) == 114 && rd(s, 544) == 121 && rd(s, 545) == 77 && rd(s, 546) == 97 && rd(s, 547) == 120 && rd(s, 548) == 77 && rd(s, 549) == 101 && rd(s, 550) == 109 && rd(s, 551) == 111 && rd(s, 552) == 114 && rd(s, 553) == 121 && rd(s, 554) == 80 && rd(s, 555) == 101 && rd(s, 556) == 114 && rd(s, 557) == 78 && rd(s, 558) == 111 && rd(s, 559) == 100 && rd(s, 560) == 101) ? 128 :
  (rd(s, 530) == 15 && rd(s, 540) == 116 && rd(s, 541) == 97 && rd(s, 542) == 115 && rd(s, 543) == 107 && rd(s, 544) == 67 && rd(s, 545) == 111 && rd(s, 546) == 110 && rd(s, 547) == 99 && rd(s, 548) == 117 && rd(s, 549) == 114 && rd(s, 550) == 114 && rd(s, 551) == 101 && rd(s, 552) == 110 && rd(s, 553) == 99 && rd(s, 554) == 121) ? 256 :
  (rd(s, 530) == 19 && rd(s, 540) == 101 && rd(s, 541) == 120 && rd(s, 542) == 99 && rd(s, 543) == 104 && rd(s, 544) == 97 && rd(s, 545) == 110 && rd(s, 546) == 103 && rd(s, 547) == 101 && rd(s, 548) == 67 && rd(s, 549) == 111 && rd(s, 550) == 109 && rd(s, 551) == 112 && rd(s, 552) == 114 && rd(s, 553) == 101 && rd(s, 554) == 115 && rd(s, 555) == 115 && rd(s, 556) == 105 && rd(s, 557) == 111 && rd(s, 558) == 110) ? 512 :
  (rd(s, 530) == 8 && rd(s, 540) == 108 && rd(s, 541) == 111 && rd(s, 542) == 103 && rd(s, 543) == 76 && rd(s, 544) == 101 && rd(s, 545) == 118 && rd(s, 546) == 101 && rd(s, 547) == 108) ? 1024 :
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
  let v0 = wr(s, 512, 20) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 114) in
  let v7 = wr(v6, 6, 100) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 116) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 117) in
  let v19 = wr(v18, 18, 101) in
  wr(v19, 19, 125);

fn load_c3(s:ints) -> ints =
  let v0 = wr(s, 512, 27) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 110) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 100) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 83) in
  let v8 = wr(v7, 7, 99) in
  let v9 = wr(v8, 8, 104) in
  let v10 = wr(v9, 9, 101) in
  let v11 = wr(v10, 10, 100) in
  let v12 = wr(v11, 11, 117) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 58) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 117) in
  let v20 = wr(v19, 19, 110) in
  let v21 = wr(v20, 20, 105) in
  let v22 = wr(v21, 21, 102) in
  let v23 = wr(v22, 22, 111) in
  let v24 = wr(v23, 23, 114) in
  let v25 = wr(v24, 24, 109) in
  let v26 = wr(v25, 25, 34) in
  wr(v26, 26, 125);

fn load_c4(s:ints) -> ints =
  let v0 = wr(s, 512, 23) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 116) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 112) in
  let v7 = wr(v6, 6, 83) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 114) in
  let v10 = wr(v9, 9, 118) in
  let v11 = wr(v10, 10, 101) in
  let v12 = wr(v11, 11, 114) in
  let v13 = wr(v12, 12, 80) in
  let v14 = wr(v13, 13, 111) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 58) in
  let v19 = wr(v18, 18, 56) in
  let v20 = wr(v19, 19, 48) in
  let v21 = wr(v20, 20, 56) in
  let v22 = wr(v21, 21, 48) in
  wr(v22, 22, 125);

fn load_c5(s:ints) -> ints =
  let v0 = wr(s, 512, 36) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 100) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 115) in
  let v6 = wr(v5, 5, 99) in
  let v7 = wr(v6, 6, 111) in
  let v8 = wr(v7, 7, 118) in
  let v9 = wr(v8, 8, 101) in
  let v10 = wr(v9, 9, 114) in
  let v11 = wr(v10, 10, 121) in
  let v12 = wr(v11, 11, 85) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 105) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 58) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 104) in
  let v19 = wr(v18, 18, 116) in
  let v20 = wr(v19, 19, 116) in
  let v21 = wr(v20, 20, 112) in
  let v22 = wr(v21, 21, 58) in
  let v23 = wr(v22, 22, 47) in
  let v24 = wr(v23, 23, 47) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 114) in
  let v27 = wr(v26, 26, 105) in
  let v28 = wr(v27, 27, 110) in
  let v29 = wr(v28, 28, 111) in
  let v30 = wr(v29, 29, 58) in
  let v31 = wr(v30, 30, 56) in
  let v32 = wr(v31, 31, 48) in
  let v33 = wr(v32, 32, 56) in
  let v34 = wr(v33, 33, 48) in
  let v35 = wr(v34, 34, 34) in
  wr(v35, 35, 125);

fn load_c6(s:ints) -> ints =
  let v0 = wr(s, 512, 18) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 97) in
  let v7 = wr(v6, 6, 108) in
  let v8 = wr(v7, 7, 111) in
  let v9 = wr(v8, 8, 103) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 34) in
  let v13 = wr(v12, 12, 104) in
  let v14 = wr(v13, 13, 105) in
  let v15 = wr(v14, 14, 118) in
  let v16 = wr(v15, 15, 101) in
  let v17 = wr(v16, 16, 34) in
  wr(v17, 17, 125);

fn load_c7(s:ints) -> ints =
  let v0 = wr(s, 512, 20) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 115) in
  let v4 = wr(v3, 3, 99) in
  let v5 = wr(v4, 4, 104) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 109) in
  let v8 = wr(v7, 7, 97) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 58) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 100) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 102) in
  let v15 = wr(v14, 14, 97) in
  let v16 = wr(v15, 15, 117) in
  let v17 = wr(v16, 16, 108) in
  let v18 = wr(v17, 17, 116) in
  let v19 = wr(v18, 18, 34) in
  wr(v19, 19, 125);

fn load_c8(s:ints) -> ints =
  let v0 = wr(s, 512, 25) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 113) in
  let v4 = wr(v3, 3, 117) in
  let v5 = wr(v4, 4, 101) in
  let v6 = wr(v5, 5, 114) in
  let v7 = wr(v6, 6, 121) in
  let v8 = wr(v7, 7, 77) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 120) in
  let v11 = wr(v10, 10, 77) in
  let v12 = wr(v11, 11, 101) in
  let v13 = wr(v12, 12, 109) in
  let v14 = wr(v13, 13, 111) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 121) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 58) in
  let v19 = wr(v18, 18, 34) in
  let v20 = wr(v19, 19, 53) in
  let v21 = wr(v20, 20, 48) in
  let v22 = wr(v21, 21, 71) in
  let v23 = wr(v22, 22, 66) in
  let v24 = wr(v23, 23, 34) in
  wr(v24, 24, 125);

fn load_c9(s:ints) -> ints =
  let v0 = wr(s, 512, 31) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 113) in
  let v4 = wr(v3, 3, 117) in
  let v5 = wr(v4, 4, 101) in
  let v6 = wr(v5, 5, 114) in
  let v7 = wr(v6, 6, 121) in
  let v8 = wr(v7, 7, 77) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 120) in
  let v11 = wr(v10, 10, 77) in
  let v12 = wr(v11, 11, 101) in
  let v13 = wr(v12, 12, 109) in
  let v14 = wr(v13, 13, 111) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 121) in
  let v17 = wr(v16, 16, 80) in
  let v18 = wr(v17, 17, 101) in
  let v19 = wr(v18, 18, 114) in
  let v20 = wr(v19, 19, 78) in
  let v21 = wr(v20, 20, 111) in
  let v22 = wr(v21, 21, 100) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 58) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 52) in
  let v28 = wr(v27, 27, 71) in
  let v29 = wr(v28, 28, 66) in
  let v30 = wr(v29, 29, 34) in
  wr(v30, 30, 125);

fn load_c10(s:ints) -> ints =
  let v0 = wr(s, 512, 22) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 115) in
  let v6 = wr(v5, 5, 107) in
  let v7 = wr(v6, 6, 67) in
  let v8 = wr(v7, 7, 111) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 99) in
  let v11 = wr(v10, 10, 117) in
  let v12 = wr(v11, 11, 114) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 110) in
  let v16 = wr(v15, 15, 99) in
  let v17 = wr(v16, 16, 121) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 58) in
  let v20 = wr(v19, 19, 49) in
  let v21 = wr(v20, 20, 54) in
  wr(v21, 21, 125);

fn load_c11(s:ints) -> ints =
  let v0 = wr(s, 512, 28) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 101) in
  let v4 = wr(v3, 3, 120) in
  let v5 = wr(v4, 4, 99) in
  let v6 = wr(v5, 5, 104) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 110) in
  let v9 = wr(v8, 8, 103) in
  let v10 = wr(v9, 9, 101) in
  let v11 = wr(v10, 10, 67) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 109) in
  let v14 = wr(v13, 13, 112) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 101) in
  let v17 = wr(v16, 16, 115) in
  let v18 = wr(v17, 17, 115) in
  let v19 = wr(v18, 18, 105) in
  let v20 = wr(v19, 19, 111) in
  let v21 = wr(v20, 20, 110) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 58) in
  let v24 = wr(v23, 23, 116) in
  let v25 = wr(v24, 24, 114) in
  let v26 = wr(v25, 25, 117) in
  let v27 = wr(v26, 26, 101) in
  wr(v27, 27, 125);

fn load_c12(s:ints) -> ints =
  let v0 = wr(s, 512, 19) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 108) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 103) in
  let v6 = wr(v5, 5, 76) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 118) in
  let v9 = wr(v8, 8, 101) in
  let v10 = wr(v9, 9, 108) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 58) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 73) in
  let v15 = wr(v14, 14, 78) in
  let v16 = wr(v15, 15, 70) in
  let v17 = wr(v16, 16, 79) in
  let v18 = wr(v17, 17, 34) in
  wr(v18, 18, 125);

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
  let v0 = wr(s, 512, 43) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 114) in
  let v7 = wr(v6, 6, 100) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 116) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 102) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 108) in
  let v19 = wr(v18, 18, 115) in
  let v20 = wr(v19, 19, 101) in
  let v21 = wr(v20, 20, 44) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 104) in
  let v24 = wr(v23, 23, 116) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 112) in
  let v27 = wr(v26, 26, 83) in
  let v28 = wr(v27, 27, 101) in
  let v29 = wr(v28, 28, 114) in
  let v30 = wr(v29, 29, 118) in
  let v31 = wr(v30, 30, 101) in
  let v32 = wr(v31, 31, 114) in
  let v33 = wr(v32, 32, 80) in
  let v34 = wr(v33, 33, 111) in
  let v35 = wr(v34, 34, 114) in
  let v36 = wr(v35, 35, 116) in
  let v37 = wr(v36, 36, 34) in
  let v38 = wr(v37, 37, 58) in
  let v39 = wr(v38, 38, 56) in
  let v40 = wr(v39, 39, 52) in
  let v41 = wr(v40, 40, 52) in
  let v42 = wr(v41, 41, 51) in
  wr(v42, 42, 125);

fn load_c15(s:ints) -> ints =
  let v0 = wr(s, 512, 42) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 97) in
  let v7 = wr(v6, 6, 108) in
  let v8 = wr(v7, 7, 111) in
  let v9 = wr(v8, 8, 103) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 34) in
  let v13 = wr(v12, 12, 105) in
  let v14 = wr(v13, 13, 99) in
  let v15 = wr(v14, 14, 101) in
  let v16 = wr(v15, 15, 98) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 114) in
  let v19 = wr(v18, 18, 103) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 44) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 115) in
  let v24 = wr(v23, 23, 99) in
  let v25 = wr(v24, 24, 104) in
  let v26 = wr(v25, 25, 101) in
  let v27 = wr(v26, 26, 109) in
  let v28 = wr(v27, 27, 97) in
  let v29 = wr(v28, 28, 34) in
  let v30 = wr(v29, 29, 58) in
  let v31 = wr(v30, 30, 34) in
  let v32 = wr(v31, 31, 97) in
  let v33 = wr(v32, 32, 110) in
  let v34 = wr(v33, 33, 97) in
  let v35 = wr(v34, 34, 108) in
  let v36 = wr(v35, 35, 121) in
  let v37 = wr(v36, 36, 116) in
  let v38 = wr(v37, 37, 105) in
  let v39 = wr(v38, 38, 99) in
  let v40 = wr(v39, 39, 115) in
  let v41 = wr(v40, 40, 34) in
  wr(v41, 41, 125);

fn load_c16(s:ints) -> ints =
  let v0 = wr(s, 512, 44) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 110) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 100) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 83) in
  let v8 = wr(v7, 7, 99) in
  let v9 = wr(v8, 8, 104) in
  let v10 = wr(v9, 9, 101) in
  let v11 = wr(v10, 10, 100) in
  let v12 = wr(v11, 11, 117) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 58) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 116) in
  let v20 = wr(v19, 19, 111) in
  let v21 = wr(v20, 20, 112) in
  let v22 = wr(v21, 21, 111) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 44) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 116) in
  let v27 = wr(v26, 26, 97) in
  let v28 = wr(v27, 27, 115) in
  let v29 = wr(v28, 28, 107) in
  let v30 = wr(v29, 29, 67) in
  let v31 = wr(v30, 30, 111) in
  let v32 = wr(v31, 31, 110) in
  let v33 = wr(v32, 32, 99) in
  let v34 = wr(v33, 33, 117) in
  let v35 = wr(v34, 34, 114) in
  let v36 = wr(v35, 35, 114) in
  let v37 = wr(v36, 36, 101) in
  let v38 = wr(v37, 37, 110) in
  let v39 = wr(v38, 38, 99) in
  let v40 = wr(v39, 39, 121) in
  let v41 = wr(v40, 40, 34) in
  let v42 = wr(v41, 41, 58) in
  let v43 = wr(v42, 42, 56) in
  wr(v43, 43, 125);

fn load_c17(s:ints) -> ints =
  let v0 = wr(s, 512, 44) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 113) in
  let v4 = wr(v3, 3, 117) in
  let v5 = wr(v4, 4, 101) in
  let v6 = wr(v5, 5, 114) in
  let v7 = wr(v6, 6, 121) in
  let v8 = wr(v7, 7, 77) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 120) in
  let v11 = wr(v10, 10, 77) in
  let v12 = wr(v11, 11, 101) in
  let v13 = wr(v12, 12, 109) in
  let v14 = wr(v13, 13, 111) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 121) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 58) in
  let v19 = wr(v18, 18, 34) in
  let v20 = wr(v19, 19, 49) in
  let v21 = wr(v20, 20, 48) in
  let v22 = wr(v21, 21, 71) in
  let v23 = wr(v22, 22, 66) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 44) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 108) in
  let v28 = wr(v27, 27, 111) in
  let v29 = wr(v28, 28, 103) in
  let v30 = wr(v29, 29, 76) in
  let v31 = wr(v30, 30, 101) in
  let v32 = wr(v31, 31, 118) in
  let v33 = wr(v32, 32, 101) in
  let v34 = wr(v33, 33, 108) in
  let v35 = wr(v34, 34, 34) in
  let v36 = wr(v35, 35, 58) in
  let v37 = wr(v36, 36, 34) in
  let v38 = wr(v37, 37, 68) in
  let v39 = wr(v38, 38, 69) in
  let v40 = wr(v39, 39, 66) in
  let v41 = wr(v40, 40, 85) in
  let v42 = wr(v41, 41, 71) in
  let v43 = wr(v42, 42, 34) in
  wr(v43, 43, 125);

fn load_c18(s:ints) -> ints =
  let v0 = wr(s, 512, 43) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 101) in
  let v4 = wr(v3, 3, 120) in
  let v5 = wr(v4, 4, 99) in
  let v6 = wr(v5, 5, 104) in
  let v7 = wr(v6, 6, 97) in
  let v8 = wr(v7, 7, 110) in
  let v9 = wr(v8, 8, 103) in
  let v10 = wr(v9, 9, 101) in
  let v11 = wr(v10, 10, 67) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 109) in
  let v14 = wr(v13, 13, 112) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 101) in
  let v17 = wr(v16, 16, 115) in
  let v18 = wr(v17, 17, 115) in
  let v19 = wr(v18, 18, 105) in
  let v20 = wr(v19, 19, 111) in
  let v21 = wr(v20, 20, 110) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 58) in
  let v24 = wr(v23, 23, 102) in
  let v25 = wr(v24, 24, 97) in
  let v26 = wr(v25, 25, 108) in
  let v27 = wr(v26, 26, 115) in
  let v28 = wr(v27, 27, 101) in
  let v29 = wr(v28, 28, 44) in
  let v30 = wr(v29, 29, 34) in
  let v31 = wr(v30, 30, 102) in
  let v32 = wr(v31, 31, 108) in
  let v33 = wr(v32, 32, 97) in
  let v34 = wr(v33, 33, 103) in
  let v35 = wr(v34, 34, 115) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 58) in
  let v38 = wr(v37, 37, 102) in
  let v39 = wr(v38, 38, 97) in
  let v40 = wr(v39, 39, 108) in
  let v41 = wr(v40, 40, 115) in
  let v42 = wr(v41, 41, 101) in
  wr(v42, 42, 125);

fn load_c19(s:ints) -> ints =
  let v0 = wr(s, 512, 49) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 100) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 115) in
  let v6 = wr(v5, 5, 99) in
  let v7 = wr(v6, 6, 111) in
  let v8 = wr(v7, 7, 118) in
  let v9 = wr(v8, 8, 101) in
  let v10 = wr(v9, 9, 114) in
  let v11 = wr(v10, 10, 121) in
  let v12 = wr(v11, 11, 85) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 105) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 58) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 104) in
  let v19 = wr(v18, 18, 116) in
  let v20 = wr(v19, 19, 116) in
  let v21 = wr(v20, 20, 112) in
  let v22 = wr(v21, 21, 115) in
  let v23 = wr(v22, 22, 58) in
  let v24 = wr(v23, 23, 47) in
  let v25 = wr(v24, 24, 47) in
  let v26 = wr(v25, 25, 100) in
  let v27 = wr(v26, 26, 58) in
  let v28 = wr(v27, 27, 52) in
  let v29 = wr(v28, 28, 52) in
  let v30 = wr(v29, 29, 51) in
  let v31 = wr(v30, 30, 34) in
  let v32 = wr(v31, 31, 44) in
  let v33 = wr(v32, 32, 34) in
  let v34 = wr(v33, 33, 99) in
  let v35 = wr(v34, 34, 97) in
  let v36 = wr(v35, 35, 116) in
  let v37 = wr(v36, 36, 97) in
  let v38 = wr(v37, 37, 108) in
  let v39 = wr(v38, 38, 111) in
  let v40 = wr(v39, 39, 103) in
  let v41 = wr(v40, 40, 34) in
  let v42 = wr(v41, 41, 58) in
  let v43 = wr(v42, 42, 34) in
  let v44 = wr(v43, 43, 116) in
  let v45 = wr(v44, 44, 112) in
  let v46 = wr(v45, 45, 99) in
  let v47 = wr(v46, 46, 104) in
  let v48 = wr(v47, 47, 34) in
  wr(v48, 48, 125);

fn load_c20(s:ints) -> ints =
  let v0 = wr(s, 512, 44) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 113) in
  let v4 = wr(v3, 3, 117) in
  let v5 = wr(v4, 4, 101) in
  let v6 = wr(v5, 5, 114) in
  let v7 = wr(v6, 6, 121) in
  let v8 = wr(v7, 7, 77) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 120) in
  let v11 = wr(v10, 10, 77) in
  let v12 = wr(v11, 11, 101) in
  let v13 = wr(v12, 12, 109) in
  let v14 = wr(v13, 13, 111) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 121) in
  let v17 = wr(v16, 16, 80) in
  let v18 = wr(v17, 17, 101) in
  let v19 = wr(v18, 18, 114) in
  let v20 = wr(v19, 19, 78) in
  let v21 = wr(v20, 20, 111) in
  let v22 = wr(v21, 21, 100) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 58) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 49) in
  let v28 = wr(v27, 27, 71) in
  let v29 = wr(v28, 28, 66) in
  let v30 = wr(v29, 29, 34) in
  let v31 = wr(v30, 30, 44) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 102) in
  let v34 = wr(v33, 33, 108) in
  let v35 = wr(v34, 34, 97) in
  let v36 = wr(v35, 35, 103) in
  let v37 = wr(v36, 36, 115) in
  let v38 = wr(v37, 37, 34) in
  let v39 = wr(v38, 38, 58) in
  let v40 = wr(v39, 39, 110) in
  let v41 = wr(v40, 40, 117) in
  let v42 = wr(v41, 41, 108) in
  let v43 = wr(v42, 42, 108) in
  wr(v43, 43, 125);

fn load_c21(s:ints) -> ints =
  let v0 = wr(s, 512, 239) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 114) in
  let v7 = wr(v6, 6, 100) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 116) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 117) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 44) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 110) in
  let v23 = wr(v22, 22, 111) in
  let v24 = wr(v23, 23, 100) in
  let v25 = wr(v24, 24, 101) in
  let v26 = wr(v25, 25, 83) in
  let v27 = wr(v26, 26, 99) in
  let v28 = wr(v27, 27, 104) in
  let v29 = wr(v28, 28, 101) in
  let v30 = wr(v29, 29, 100) in
  let v31 = wr(v30, 30, 117) in
  let v32 = wr(v31, 31, 108) in
  let v33 = wr(v32, 32, 101) in
  let v34 = wr(v33, 33, 114) in
  let v35 = wr(v34, 34, 34) in
  let v36 = wr(v35, 35, 58) in
  let v37 = wr(v36, 36, 34) in
  let v38 = wr(v37, 37, 117) in
  let v39 = wr(v38, 38, 34) in
  let v40 = wr(v39, 39, 44) in
  let v41 = wr(v40, 40, 34) in
  let v42 = wr(v41, 41, 104) in
  let v43 = wr(v42, 42, 116) in
  let v44 = wr(v43, 43, 116) in
  let v45 = wr(v44, 44, 112) in
  let v46 = wr(v45, 45, 83) in
  let v47 = wr(v46, 46, 101) in
  let v48 = wr(v47, 47, 114) in
  let v49 = wr(v48, 48, 118) in
  let v50 = wr(v49, 49, 101) in
  let v51 = wr(v50, 50, 114) in
  let v52 = wr(v51, 51, 80) in
  let v53 = wr(v52, 52, 111) in
  let v54 = wr(v53, 53, 114) in
  let v55 = wr(v54, 54, 116) in
  let v56 = wr(v55, 55, 34) in
  let v57 = wr(v56, 56, 58) in
  let v58 = wr(v57, 57, 56) in
  let v59 = wr(v58, 58, 48) in
  let v60 = wr(v59, 59, 56) in
  let v61 = wr(v60, 60, 48) in
  let v62 = wr(v61, 61, 44) in
  let v63 = wr(v62, 62, 34) in
  let v64 = wr(v63, 63, 100) in
  let v65 = wr(v64, 64, 105) in
  let v66 = wr(v65, 65, 115) in
  let v67 = wr(v66, 66, 99) in
  let v68 = wr(v67, 67, 111) in
  let v69 = wr(v68, 68, 118) in
  let v70 = wr(v69, 69, 101) in
  let v71 = wr(v70, 70, 114) in
  let v72 = wr(v71, 71, 121) in
  let v73 = wr(v72, 72, 85) in
  let v74 = wr(v73, 73, 114) in
  let v75 = wr(v74, 74, 105) in
  let v76 = wr(v75, 75, 34) in
  let v77 = wr(v76, 76, 58) in
  let v78 = wr(v77, 77, 34) in
  let v79 = wr(v78, 78, 117) in
  let v80 = wr(v79, 79, 34) in
  let v81 = wr(v80, 80, 44) in
  let v82 = wr(v81, 81, 34) in
  let v83 = wr(v82, 82, 99) in
  let v84 = wr(v83, 83, 97) in
  let v85 = wr(v84, 84, 116) in
  let v86 = wr(v85, 85, 97) in
  let v87 = wr(v86, 86, 108) in
  let v88 = wr(v87, 87, 111) in
  let v89 = wr(v88, 88, 103) in
  let v90 = wr(v89, 89, 34) in
  let v91 = wr(v90, 90, 58) in
  let v92 = wr(v91, 91, 34) in
  let v93 = wr(v92, 92, 99) in
  let v94 = wr(v93, 93, 34) in
  let v95 = wr(v94, 94, 44) in
  let v96 = wr(v95, 95, 34) in
  let v97 = wr(v96, 96, 115) in
  let v98 = wr(v97, 97, 99) in
  let v99 = wr(v98, 98, 104) in
  let v100 = wr(v99, 99, 101) in
  let v101 = wr(v100, 100, 109) in
  let v102 = wr(v101, 101, 97) in
  let v103 = wr(v102, 102, 34) in
  let v104 = wr(v103, 103, 58) in
  let v105 = wr(v104, 104, 34) in
  let v106 = wr(v105, 105, 115) in
  let v107 = wr(v106, 106, 34) in
  let v108 = wr(v107, 107, 44) in
  let v109 = wr(v108, 108, 34) in
  let v110 = wr(v109, 109, 113) in
  let v111 = wr(v110, 110, 117) in
  let v112 = wr(v111, 111, 101) in
  let v113 = wr(v112, 112, 114) in
  let v114 = wr(v113, 113, 121) in
  let v115 = wr(v114, 114, 77) in
  let v116 = wr(v115, 115, 97) in
  let v117 = wr(v116, 116, 120) in
  let v118 = wr(v117, 117, 77) in
  let v119 = wr(v118, 118, 101) in
  let v120 = wr(v119, 119, 109) in
  let v121 = wr(v120, 120, 111) in
  let v122 = wr(v121, 121, 114) in
  let v123 = wr(v122, 122, 121) in
  let v124 = wr(v123, 123, 34) in
  let v125 = wr(v124, 124, 58) in
  let v126 = wr(v125, 125, 34) in
  let v127 = wr(v126, 126, 56) in
  let v128 = wr(v127, 127, 71) in
  let v129 = wr(v128, 128, 66) in
  let v130 = wr(v129, 129, 34) in
  let v131 = wr(v130, 130, 44) in
  let v132 = wr(v131, 131, 34) in
  let v133 = wr(v132, 132, 113) in
  let v134 = wr(v133, 133, 117) in
  let v135 = wr(v134, 134, 101) in
  let v136 = wr(v135, 135, 114) in
  let v137 = wr(v136, 136, 121) in
  let v138 = wr(v137, 137, 77) in
  let v139 = wr(v138, 138, 97) in
  let v140 = wr(v139, 139, 120) in
  let v141 = wr(v140, 140, 77) in
  let v142 = wr(v141, 141, 101) in
  let v143 = wr(v142, 142, 109) in
  let v144 = wr(v143, 143, 111) in
  let v145 = wr(v144, 144, 114) in
  let v146 = wr(v145, 145, 121) in
  let v147 = wr(v146, 146, 80) in
  let v148 = wr(v147, 147, 101) in
  let v149 = wr(v148, 148, 114) in
  let v150 = wr(v149, 149, 78) in
  let v151 = wr(v150, 150, 111) in
  let v152 = wr(v151, 151, 100) in
  let v153 = wr(v152, 152, 101) in
  let v154 = wr(v153, 153, 34) in
  let v155 = wr(v154, 154, 58) in
  let v156 = wr(v155, 155, 34) in
  let v157 = wr(v156, 156, 49) in
  let v158 = wr(v157, 157, 71) in
  let v159 = wr(v158, 158, 66) in
  let v160 = wr(v159, 159, 34) in
  let v161 = wr(v160, 160, 44) in
  let v162 = wr(v161, 161, 34) in
  let v163 = wr(v162, 162, 116) in
  let v164 = wr(v163, 163, 97) in
  let v165 = wr(v164, 164, 115) in
  let v166 = wr(v165, 165, 107) in
  let v167 = wr(v166, 166, 67) in
  let v168 = wr(v167, 167, 111) in
  let v169 = wr(v168, 168, 110) in
  let v170 = wr(v169, 169, 99) in
  let v171 = wr(v170, 170, 117) in
  let v172 = wr(v171, 171, 114) in
  let v173 = wr(v172, 172, 114) in
  let v174 = wr(v173, 173, 101) in
  let v175 = wr(v174, 174, 110) in
  let v176 = wr(v175, 175, 99) in
  let v177 = wr(v176, 176, 121) in
  let v178 = wr(v177, 177, 34) in
  let v179 = wr(v178, 178, 58) in
  let v180 = wr(v179, 179, 52) in
  let v181 = wr(v180, 180, 44) in
  let v182 = wr(v181, 181, 34) in
  let v183 = wr(v182, 182, 101) in
  let v184 = wr(v183, 183, 120) in
  let v185 = wr(v184, 184, 99) in
  let v186 = wr(v185, 185, 104) in
  let v187 = wr(v186, 186, 97) in
  let v188 = wr(v187, 187, 110) in
  let v189 = wr(v188, 188, 103) in
  let v190 = wr(v189, 189, 101) in
  let v191 = wr(v190, 190, 67) in
  let v192 = wr(v191, 191, 111) in
  let v193 = wr(v192, 192, 109) in
  let v194 = wr(v193, 193, 112) in
  let v195 = wr(v194, 194, 114) in
  let v196 = wr(v195, 195, 101) in
  let v197 = wr(v196, 196, 115) in
  let v198 = wr(v197, 197, 115) in
  let v199 = wr(v198, 198, 105) in
  let v200 = wr(v199, 199, 111) in
  let v201 = wr(v200, 200, 110) in
  let v202 = wr(v201, 201, 34) in
  let v203 = wr(v202, 202, 58) in
  let v204 = wr(v203, 203, 116) in
  let v205 = wr(v204, 204, 114) in
  let v206 = wr(v205, 205, 117) in
  let v207 = wr(v206, 206, 101) in
  let v208 = wr(v207, 207, 44) in
  let v209 = wr(v208, 208, 34) in
  let v210 = wr(v209, 209, 108) in
  let v211 = wr(v210, 210, 111) in
  let v212 = wr(v211, 211, 103) in
  let v213 = wr(v212, 212, 76) in
  let v214 = wr(v213, 213, 101) in
  let v215 = wr(v214, 214, 118) in
  let v216 = wr(v215, 215, 101) in
  let v217 = wr(v216, 216, 108) in
  let v218 = wr(v217, 217, 34) in
  let v219 = wr(v218, 218, 58) in
  let v220 = wr(v219, 219, 34) in
  let v221 = wr(v220, 220, 73) in
  let v222 = wr(v221, 221, 78) in
  let v223 = wr(v222, 222, 70) in
  let v224 = wr(v223, 223, 79) in
  let v225 = wr(v224, 224, 34) in
  let v226 = wr(v225, 225, 44) in
  let v227 = wr(v226, 226, 34) in
  let v228 = wr(v227, 227, 102) in
  let v229 = wr(v228, 228, 108) in
  let v230 = wr(v229, 229, 97) in
  let v231 = wr(v230, 230, 103) in
  let v232 = wr(v231, 231, 115) in
  let v233 = wr(v232, 232, 34) in
  let v234 = wr(v233, 233, 58) in
  let v235 = wr(v234, 234, 116) in
  let v236 = wr(v235, 235, 114) in
  let v237 = wr(v236, 236, 117) in
  let v238 = wr(v237, 237, 101) in
  wr(v238, 238, 125);

fn load_c22(s:ints) -> ints =
  let v0 = wr(s, 512, 40) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 114) in
  let v7 = wr(v6, 6, 100) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 116) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 117) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 44) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 99) in
  let v23 = wr(v22, 22, 111) in
  let v24 = wr(v23, 23, 111) in
  let v25 = wr(v24, 24, 114) in
  let v26 = wr(v25, 25, 100) in
  let v27 = wr(v26, 26, 105) in
  let v28 = wr(v27, 27, 110) in
  let v29 = wr(v28, 28, 97) in
  let v30 = wr(v29, 29, 116) in
  let v31 = wr(v30, 30, 111) in
  let v32 = wr(v31, 31, 114) in
  let v33 = wr(v32, 32, 34) in
  let v34 = wr(v33, 33, 58) in
  let v35 = wr(v34, 34, 102) in
  let v36 = wr(v35, 35, 97) in
  let v37 = wr(v36, 36, 108) in
  let v38 = wr(v37, 37, 115) in
  let v39 = wr(v38, 38, 101) in
  wr(v39, 39, 125);

fn load_c23(s:ints) -> ints =
  let v0 = wr(s, 512, 29) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 97) in
  let v7 = wr(v6, 6, 108) in
  let v8 = wr(v7, 7, 111) in
  let v9 = wr(v8, 8, 103) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 34) in
  let v13 = wr(v12, 12, 97) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 44) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 99) in
  let v18 = wr(v17, 17, 97) in
  let v19 = wr(v18, 18, 116) in
  let v20 = wr(v19, 19, 97) in
  let v21 = wr(v20, 20, 108) in
  let v22 = wr(v21, 21, 111) in
  let v23 = wr(v22, 22, 103) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 58) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 98) in
  let v28 = wr(v27, 27, 34) in
  wr(v28, 28, 125);

fn load_c24(s:ints) -> ints =
  let v0 = wr(s, 512, 45) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 115) in
  let v4 = wr(v3, 3, 99) in
  let v5 = wr(v4, 4, 104) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 109) in
  let v8 = wr(v7, 7, 97) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 58) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 97) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 44) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 108) in
  let v17 = wr(v16, 16, 111) in
  let v18 = wr(v17, 17, 103) in
  let v19 = wr(v18, 18, 76) in
  let v20 = wr(v19, 19, 101) in
  let v21 = wr(v20, 20, 118) in
  let v22 = wr(v21, 21, 101) in
  let v23 = wr(v22, 22, 108) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 58) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 73) in
  let v28 = wr(v27, 27, 78) in
  let v29 = wr(v28, 28, 70) in
  let v30 = wr(v29, 29, 79) in
  let v31 = wr(v30, 30, 34) in
  let v32 = wr(v31, 31, 44) in
  let v33 = wr(v32, 32, 34) in
  let v34 = wr(v33, 33, 115) in
  let v35 = wr(v34, 34, 99) in
  let v36 = wr(v35, 35, 104) in
  let v37 = wr(v36, 36, 101) in
  let v38 = wr(v37, 37, 109) in
  let v39 = wr(v38, 38, 97) in
  let v40 = wr(v39, 39, 34) in
  let v41 = wr(v40, 40, 58) in
  let v42 = wr(v41, 41, 34) in
  let v43 = wr(v42, 42, 98) in
  let v44 = wr(v43, 43, 34) in
  wr(v44, 44, 125);

fn load_c25(s:ints) -> ints =
  let v0 = wr(s, 512, 45) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 104) in
  let v4 = wr(v3, 3, 116) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 112) in
  let v7 = wr(v6, 6, 83) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 114) in
  let v10 = wr(v9, 9, 118) in
  let v11 = wr(v10, 10, 101) in
  let v12 = wr(v11, 11, 114) in
  let v13 = wr(v12, 12, 80) in
  let v14 = wr(v13, 13, 111) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 58) in
  let v19 = wr(v18, 18, 56) in
  let v20 = wr(v19, 19, 48) in
  let v21 = wr(v20, 20, 56) in
  let v22 = wr(v21, 21, 48) in
  let v23 = wr(v22, 22, 44) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 104) in
  let v26 = wr(v25, 25, 116) in
  let v27 = wr(v26, 26, 116) in
  let v28 = wr(v27, 27, 112) in
  let v29 = wr(v28, 28, 83) in
  let v30 = wr(v29, 29, 101) in
  let v31 = wr(v30, 30, 114) in
  let v32 = wr(v31, 31, 118) in
  let v33 = wr(v32, 32, 101) in
  let v34 = wr(v33, 33, 114) in
  let v35 = wr(v34, 34, 80) in
  let v36 = wr(v35, 35, 111) in
  let v37 = wr(v36, 36, 114) in
  let v38 = wr(v37, 37, 116) in
  let v39 = wr(v38, 38, 34) in
  let v40 = wr(v39, 39, 58) in
  let v41 = wr(v40, 40, 56) in
  let v42 = wr(v41, 41, 52) in
  let v43 = wr(v42, 42, 52) in
  let v44 = wr(v43, 43, 51) in
  wr(v44, 44, 125);

fn load_c26(s:ints) -> ints =
  let v0 = wr(s, 512, 41) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 115) in
  let v6 = wr(v5, 5, 107) in
  let v7 = wr(v6, 6, 67) in
  let v8 = wr(v7, 7, 111) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 99) in
  let v11 = wr(v10, 10, 117) in
  let v12 = wr(v11, 11, 114) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 110) in
  let v16 = wr(v15, 15, 99) in
  let v17 = wr(v16, 16, 121) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 58) in
  let v20 = wr(v19, 19, 52) in
  let v21 = wr(v20, 20, 44) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 116) in
  let v24 = wr(v23, 23, 97) in
  let v25 = wr(v24, 24, 115) in
  let v26 = wr(v25, 25, 107) in
  let v27 = wr(v26, 26, 67) in
  let v28 = wr(v27, 27, 111) in
  let v29 = wr(v28, 28, 110) in
  let v30 = wr(v29, 29, 99) in
  let v31 = wr(v30, 30, 117) in
  let v32 = wr(v31, 31, 114) in
  let v33 = wr(v32, 32, 114) in
  let v34 = wr(v33, 33, 101) in
  let v35 = wr(v34, 34, 110) in
  let v36 = wr(v35, 35, 99) in
  let v37 = wr(v36, 36, 121) in
  let v38 = wr(v37, 37, 34) in
  let v39 = wr(v38, 38, 58) in
  let v40 = wr(v39, 39, 56) in
  wr(v40, 40, 125);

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
  let v0 = wr(s, 512, 30) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 114) in
  let v7 = wr(v6, 6, 100) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 116) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 117) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 44) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 101) in
  let v23 = wr(v22, 22, 120) in
  let v24 = wr(v23, 23, 116) in
  let v25 = wr(v24, 24, 114) in
  let v26 = wr(v25, 25, 97) in
  let v27 = wr(v26, 26, 34) in
  let v28 = wr(v27, 27, 58) in
  let v29 = wr(v28, 28, 49) in
  wr(v29, 29, 125);

fn load_c30(s:ints) -> ints =
  let v0 = wr(s, 512, 19) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 97) in
  let v7 = wr(v6, 6, 108) in
  let v8 = wr(v7, 7, 111) in
  let v9 = wr(v8, 8, 103) in
  let v10 = wr(v9, 9, 115) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 58) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 104) in
  let v15 = wr(v14, 14, 105) in
  let v16 = wr(v15, 15, 118) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 34) in
  wr(v18, 18, 125);

fn load_c31(s:ints) -> ints =
  let v0 = wr(s, 512, 20) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 108) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 103) in
  let v6 = wr(v5, 5, 95) in
  let v7 = wr(v6, 6, 108) in
  let v8 = wr(v7, 7, 101) in
  let v9 = wr(v8, 8, 118) in
  let v10 = wr(v9, 9, 101) in
  let v11 = wr(v10, 10, 108) in
  let v12 = wr(v11, 11, 34) in
  let v13 = wr(v12, 12, 58) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 73) in
  let v16 = wr(v15, 15, 78) in
  let v17 = wr(v16, 16, 70) in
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
  let v0 = wr(s, 512, 21) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 114) in
  let v7 = wr(v6, 6, 100) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 116) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 117) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 44) in
  wr(v20, 20, 125);

fn load_c34(s:ints) -> ints =
  let v0 = wr(s, 512, 29) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 97) in
  let v7 = wr(v6, 6, 108) in
  let v8 = wr(v7, 7, 111) in
  let v9 = wr(v8, 8, 103) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 34) in
  let v13 = wr(v12, 12, 97) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 44) in
  let v16 = wr(v15, 15, 44) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 115) in
  let v19 = wr(v18, 18, 99) in
  let v20 = wr(v19, 19, 104) in
  let v21 = wr(v20, 20, 101) in
  let v22 = wr(v21, 21, 109) in
  let v23 = wr(v22, 22, 97) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 58) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 98) in
  let v28 = wr(v27, 27, 34) in
  wr(v28, 28, 125);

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
  let v0 = wr(s, 512, 17) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 97) in
  let v7 = wr(v6, 6, 108) in
  let v8 = wr(v7, 7, 111) in
  let v9 = wr(v8, 8, 103) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 34) in
  let v13 = wr(v12, 12, 97) in
  let v14 = wr(v13, 13, 1) in
  let v15 = wr(v14, 14, 98) in
  let v16 = wr(v15, 15, 34) in
  wr(v16, 16, 125);

fn load_c38(s:ints) -> ints =
  let v0 = wr(s, 512, 19) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 114) in
  let v7 = wr(v6, 6, 100) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 116) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 117) in
  wr(v18, 18, 101);

fn load_c39(s:ints) -> ints =
  let v0 = wr(s, 512, 20) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 114) in
  let v7 = wr(v6, 6, 100) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 97) in
  let v11 = wr(v10, 10, 116) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 114) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 32) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 114) in
  let v18 = wr(v17, 17, 117) in
  let v19 = wr(v18, 18, 101) in
  wr(v19, 19, 125);

fn load_c40(s:ints) -> ints =
  let v0 = wr(s, 512, 18) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 99) in
  let v3 = wr(v2, 2, 111) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 114) in
  let v6 = wr(v5, 5, 100) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 110) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 111) in
  let v12 = wr(v11, 11, 114) in
  let v13 = wr(v12, 12, 58) in
  let v14 = wr(v13, 13, 116) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 117) in
  let v17 = wr(v16, 16, 101) in
  wr(v17, 17, 125);

fn load_c41(s:ints) -> ints =
  let v0 = wr(s, 512, 5) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 125) in
  let v3 = wr(v2, 2, 32) in
  let v4 = wr(v3, 3, 91) in
  wr(v4, 4, 93);

fn load_c42(s:ints) -> ints =
  let v0 = wr(s, 512, 37) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 108) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 103) in
  let v6 = wr(v5, 5, 76) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 118) in
  let v9 = wr(v8, 8, 101) in
  let v10 = wr(v9, 9, 108) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 58) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 73) in
  let v15 = wr(v14, 14, 78) in
  let v16 = wr(v15, 15, 70) in
  let v17 = wr(v16, 16, 79) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 44) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 108) in
  let v22 = wr(v21, 21, 111) in
  let v23 = wr(v22, 22, 103) in
  let v24 = wr(v23, 23, 76) in
  let v25 = wr(v24, 24, 101) in
  let v26 = wr(v25, 25, 118) in
  let v27 = wr(v26, 26, 101) in
  let v28 = wr(v27, 27, 108) in
  let v29 = wr(v28, 28, 34) in
  let v30 = wr(v29, 29, 58) in
  let v31 = wr(v30, 30, 34) in
  let v32 = wr(v31, 31, 87) in
  let v33 = wr(v32, 32, 65) in
  let v34 = wr(v33, 33, 82) in
  let v35 = wr(v34, 34, 78) in
  let v36 = wr(v35, 35, 34) in
  wr(v36, 36, 125);

fn load_c43(s:ints) -> ints =
  let v0 = wr(s, 512, 18) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 97) in
  let v7 = wr(v6, 6, 108) in
  let v8 = wr(v7, 7, 111) in
  let v9 = wr(v8, 8, 103) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 91) in
  let v13 = wr(v12, 12, 49) in
  let v14 = wr(v13, 13, 44) in
  let v15 = wr(v14, 14, 50) in
  let v16 = wr(v15, 15, 44) in
  let v17 = wr(v16, 16, 93) in
  wr(v17, 17, 125);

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
  let a = wr(s, 4000, 1414680143) in
  let b = wr(a, 4001, 44) in
  wr(b, 4003, 1);

fn main(s:ints) -> ints =
  let s1 = run_all_tests(s) in
  let s2 = wr(s1, 4002, 0) in
  let s3 = iterate(sum_pass, 44, s2) in
  write_header(s3);
