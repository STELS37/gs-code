// jsonschema_cfg_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc ELF64 validator for JSON Schema draft root objects.
// Strict RFC 8259 JSON root object, 12 allowlisted top-level keys,
// duplicate top-level key rejection (staged slot 572 -> mask slot 560),
// trailing-comma rejection, comment/unquoted-key & control-byte rejection.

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
  (rd(s, 530) == 7 && rd(s, 540) == 36 && rd(s, 541) == 115 && rd(s, 542) == 99 && rd(s, 543) == 104 && rd(s, 544) == 101 && rd(s, 545) == 109 && rd(s, 546) == 97) ? 1 :
  (rd(s, 530) == 3 && rd(s, 540) == 36 && rd(s, 541) == 105 && rd(s, 542) == 100) ? 2 :
  (rd(s, 530) == 5 && rd(s, 540) == 116 && rd(s, 541) == 105 && rd(s, 542) == 116 && rd(s, 543) == 108 && rd(s, 544) == 101) ? 4 :
  (rd(s, 530) == 11 && rd(s, 540) == 100 && rd(s, 541) == 101 && rd(s, 542) == 115 && rd(s, 543) == 99 && rd(s, 544) == 114 && rd(s, 545) == 105 && rd(s, 546) == 112 && rd(s, 547) == 116 && rd(s, 548) == 105 && rd(s, 549) == 111 && rd(s, 550) == 110) ? 8 :
  (rd(s, 530) == 4 && rd(s, 540) == 116 && rd(s, 541) == 121 && rd(s, 542) == 112 && rd(s, 543) == 101) ? 16 :
  (rd(s, 530) == 10 && rd(s, 540) == 112 && rd(s, 541) == 114 && rd(s, 542) == 111 && rd(s, 543) == 112 && rd(s, 544) == 101 && rd(s, 545) == 114 && rd(s, 546) == 116 && rd(s, 547) == 105 && rd(s, 548) == 101 && rd(s, 549) == 115) ? 32 :
  (rd(s, 530) == 8 && rd(s, 540) == 114 && rd(s, 541) == 101 && rd(s, 542) == 113 && rd(s, 543) == 117 && rd(s, 544) == 105 && rd(s, 545) == 114 && rd(s, 546) == 101 && rd(s, 547) == 100) ? 64 :
  (rd(s, 530) == 20 && rd(s, 540) == 97 && rd(s, 541) == 100 && rd(s, 542) == 100 && rd(s, 543) == 105 && rd(s, 544) == 116 && rd(s, 545) == 105 && rd(s, 546) == 111 && rd(s, 547) == 110 && rd(s, 548) == 97 && rd(s, 549) == 108 && rd(s, 550) == 80 && rd(s, 551) == 114 && rd(s, 552) == 111 && rd(s, 553) == 112 && rd(s, 554) == 101 && rd(s, 555) == 114 && rd(s, 556) == 116 && rd(s, 557) == 105 && rd(s, 558) == 101 && rd(s, 559) == 115) ? 128 :
  (rd(s, 530) == 11 && rd(s, 540) == 100 && rd(s, 541) == 101 && rd(s, 542) == 102 && rd(s, 543) == 105 && rd(s, 544) == 110 && rd(s, 545) == 105 && rd(s, 546) == 116 && rd(s, 547) == 105 && rd(s, 548) == 111 && rd(s, 549) == 110 && rd(s, 550) == 115) ? 256 :
  (rd(s, 530) == 5 && rd(s, 540) == 36 && rd(s, 541) == 100 && rd(s, 542) == 101 && rd(s, 543) == 102 && rd(s, 544) == 115) ? 512 :
  (rd(s, 530) == 5 && rd(s, 540) == 105 && rd(s, 541) == 116 && rd(s, 542) == 101 && rd(s, 543) == 109 && rd(s, 544) == 115) ? 1024 :
  (rd(s, 530) == 17 && rd(s, 540) == 112 && rd(s, 541) == 97 && rd(s, 542) == 116 && rd(s, 543) == 116 && rd(s, 544) == 101 && rd(s, 545) == 114 && rd(s, 546) == 110 && rd(s, 547) == 80 && rd(s, 548) == 114 && rd(s, 549) == 111 && rd(s, 550) == 112 && rd(s, 551) == 101 && rd(s, 552) == 114 && rd(s, 553) == 116 && rd(s, 554) == 105 && rd(s, 555) == 101 && rd(s, 556) == 115) ? 2048 :
  0;

fn stage_key_bit(s:ints) -> ints =
  let bit = classify_key(s) in
  wr(s, 572, bit);

fn check_key_valid_and_unique(s:ints) -> ints =
  let bit = rd(s, 572) in
  let seen = rd(s, 560) in
  let isdup = bit_is_set(seen, bit) in
  (bit == 0) ? wr(s, 521, 4) :
  (isdup == 1) ? wr(s, 521, 5) :
  s;

fn commit_key_bit(s:ints) -> ints =
  let bit = rd(s, 572) in
  let seen = rd(s, 560) in
  let rc = rd(s, 521) in
  let s1 = (rc == 0 && bit > 0) ? wr(s, 560, seen + bit) : s in
  (rc == 0 && bit > 0) ? wr(s1, 572, 0) : s1;

fn fail(s:ints, code:int) -> ints =
  wr(s, 521, code);

fn store_key_byte(s:ints, c:int) -> ints =
  let kl = rd(s, 530) in
  let s1 = (kl < 20) ? wr(s, 540 + kl, c) : s in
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
  let k = wr(j, 560, 0) in
  wr(k, 572, 0);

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
  let v0 = wr(s, 512, 58) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 36) in
  let v4 = wr(v3, 3, 115) in
  let v5 = wr(v4, 4, 99) in
  let v6 = wr(v5, 5, 104) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 109) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 34) in
  let v13 = wr(v12, 12, 104) in
  let v14 = wr(v13, 13, 116) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 112) in
  let v17 = wr(v16, 16, 115) in
  let v18 = wr(v17, 17, 58) in
  let v19 = wr(v18, 18, 47) in
  let v20 = wr(v19, 19, 47) in
  let v21 = wr(v20, 20, 106) in
  let v22 = wr(v21, 21, 115) in
  let v23 = wr(v22, 22, 111) in
  let v24 = wr(v23, 23, 110) in
  let v25 = wr(v24, 24, 45) in
  let v26 = wr(v25, 25, 115) in
  let v27 = wr(v26, 26, 99) in
  let v28 = wr(v27, 27, 104) in
  let v29 = wr(v28, 28, 101) in
  let v30 = wr(v29, 29, 109) in
  let v31 = wr(v30, 30, 97) in
  let v32 = wr(v31, 31, 46) in
  let v33 = wr(v32, 32, 111) in
  let v34 = wr(v33, 33, 114) in
  let v35 = wr(v34, 34, 103) in
  let v36 = wr(v35, 35, 47) in
  let v37 = wr(v36, 36, 100) in
  let v38 = wr(v37, 37, 114) in
  let v39 = wr(v38, 38, 97) in
  let v40 = wr(v39, 39, 102) in
  let v41 = wr(v40, 40, 116) in
  let v42 = wr(v41, 41, 47) in
  let v43 = wr(v42, 42, 50) in
  let v44 = wr(v43, 43, 48) in
  let v45 = wr(v44, 44, 50) in
  let v46 = wr(v45, 45, 48) in
  let v47 = wr(v46, 46, 45) in
  let v48 = wr(v47, 47, 49) in
  let v49 = wr(v48, 48, 50) in
  let v50 = wr(v49, 49, 47) in
  let v51 = wr(v50, 50, 115) in
  let v52 = wr(v51, 51, 99) in
  let v53 = wr(v52, 52, 104) in
  let v54 = wr(v53, 53, 101) in
  let v55 = wr(v54, 54, 109) in
  let v56 = wr(v55, 55, 97) in
  let v57 = wr(v56, 56, 34) in
  wr(v57, 57, 125);

fn load_c2(s:ints) -> ints =
  let v0 = wr(s, 512, 46) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 36) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 100) in
  let v6 = wr(v5, 5, 34) in
  let v7 = wr(v6, 6, 58) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 104) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 116) in
  let v12 = wr(v11, 11, 112) in
  let v13 = wr(v12, 12, 115) in
  let v14 = wr(v13, 13, 58) in
  let v15 = wr(v14, 14, 47) in
  let v16 = wr(v15, 15, 47) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 120) in
  let v19 = wr(v18, 18, 97) in
  let v20 = wr(v19, 19, 109) in
  let v21 = wr(v20, 20, 112) in
  let v22 = wr(v21, 21, 108) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 46) in
  let v25 = wr(v24, 24, 99) in
  let v26 = wr(v25, 25, 111) in
  let v27 = wr(v26, 26, 109) in
  let v28 = wr(v27, 27, 47) in
  let v29 = wr(v28, 28, 117) in
  let v30 = wr(v29, 29, 115) in
  let v31 = wr(v30, 30, 101) in
  let v32 = wr(v31, 31, 114) in
  let v33 = wr(v32, 32, 46) in
  let v34 = wr(v33, 33, 115) in
  let v35 = wr(v34, 34, 99) in
  let v36 = wr(v35, 35, 104) in
  let v37 = wr(v36, 36, 101) in
  let v38 = wr(v37, 37, 109) in
  let v39 = wr(v38, 38, 97) in
  let v40 = wr(v39, 39, 46) in
  let v41 = wr(v40, 40, 106) in
  let v42 = wr(v41, 41, 115) in
  let v43 = wr(v42, 42, 111) in
  let v44 = wr(v43, 43, 110) in
  let v45 = wr(v44, 44, 34) in
  wr(v45, 45, 125);

fn load_c3(s:ints) -> ints =
  let v0 = wr(s, 512, 16) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 108) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 85) in
  let v12 = wr(v11, 11, 115) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 34) in
  wr(v15, 15, 125);

fn load_c4(s:ints) -> ints =
  let v0 = wr(s, 512, 31) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 100) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 115) in
  let v6 = wr(v5, 5, 99) in
  let v7 = wr(v6, 6, 114) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 112) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 105) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 110) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 65) in
  let v18 = wr(v17, 17, 32) in
  let v19 = wr(v18, 18, 117) in
  let v20 = wr(v19, 19, 115) in
  let v21 = wr(v20, 20, 101) in
  let v22 = wr(v21, 21, 114) in
  let v23 = wr(v22, 22, 32) in
  let v24 = wr(v23, 23, 114) in
  let v25 = wr(v24, 24, 101) in
  let v26 = wr(v25, 25, 99) in
  let v27 = wr(v26, 26, 111) in
  let v28 = wr(v27, 27, 114) in
  let v29 = wr(v28, 28, 100) in
  let v30 = wr(v29, 29, 34) in
  wr(v30, 30, 125);

fn load_c5(s:ints) -> ints =
  let v0 = wr(s, 512, 17) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 121) in
  let v5 = wr(v4, 4, 112) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 34) in
  let v8 = wr(v7, 7, 58) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 111) in
  let v11 = wr(v10, 10, 98) in
  let v12 = wr(v11, 11, 106) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 99) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 34) in
  wr(v16, 16, 125);

fn load_c6(s:ints) -> ints =
  let v0 = wr(s, 512, 39) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 112) in
  let v4 = wr(v3, 3, 114) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 112) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 114) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 105) in
  let v11 = wr(v10, 10, 101) in
  let v12 = wr(v11, 11, 115) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 58) in
  let v15 = wr(v14, 14, 123) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 105) in
  let v18 = wr(v17, 17, 100) in
  let v19 = wr(v18, 18, 34) in
  let v20 = wr(v19, 19, 58) in
  let v21 = wr(v20, 20, 123) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 116) in
  let v24 = wr(v23, 23, 121) in
  let v25 = wr(v24, 24, 112) in
  let v26 = wr(v25, 25, 101) in
  let v27 = wr(v26, 26, 34) in
  let v28 = wr(v27, 27, 58) in
  let v29 = wr(v28, 28, 34) in
  let v30 = wr(v29, 29, 115) in
  let v31 = wr(v30, 30, 116) in
  let v32 = wr(v31, 31, 114) in
  let v33 = wr(v32, 32, 105) in
  let v34 = wr(v33, 33, 110) in
  let v35 = wr(v34, 34, 103) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 125) in
  let v38 = wr(v37, 37, 125) in
  wr(v38, 38, 125);

fn load_c7(s:ints) -> ints =
  let v0 = wr(s, 512, 19) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 114) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 113) in
  let v6 = wr(v5, 5, 117) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 114) in
  let v9 = wr(v8, 8, 101) in
  let v10 = wr(v9, 9, 100) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 58) in
  let v13 = wr(v12, 12, 91) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 105) in
  let v16 = wr(v15, 15, 100) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 93) in
  wr(v18, 18, 125);

fn load_c8(s:ints) -> ints =
  let v0 = wr(s, 512, 30) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 97) in
  let v4 = wr(v3, 3, 100) in
  let v5 = wr(v4, 4, 100) in
  let v6 = wr(v5, 5, 105) in
  let v7 = wr(v6, 6, 116) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 111) in
  let v10 = wr(v9, 9, 110) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 108) in
  let v13 = wr(v12, 12, 80) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 111) in
  let v16 = wr(v15, 15, 112) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 114) in
  let v19 = wr(v18, 18, 116) in
  let v20 = wr(v19, 19, 105) in
  let v21 = wr(v20, 20, 101) in
  let v22 = wr(v21, 21, 115) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 58) in
  let v25 = wr(v24, 24, 102) in
  let v26 = wr(v25, 25, 97) in
  let v27 = wr(v26, 26, 108) in
  let v28 = wr(v27, 27, 115) in
  let v29 = wr(v28, 28, 101) in
  wr(v29, 29, 125);

fn load_c9(s:ints) -> ints =
  let v0 = wr(s, 512, 42) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 100) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 102) in
  let v6 = wr(v5, 5, 105) in
  let v7 = wr(v6, 6, 110) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 105) in
  let v11 = wr(v10, 10, 111) in
  let v12 = wr(v11, 11, 110) in
  let v13 = wr(v12, 12, 115) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 123) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 97) in
  let v19 = wr(v18, 18, 100) in
  let v20 = wr(v19, 19, 100) in
  let v21 = wr(v20, 20, 114) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 58) in
  let v24 = wr(v23, 23, 123) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 116) in
  let v27 = wr(v26, 26, 121) in
  let v28 = wr(v27, 27, 112) in
  let v29 = wr(v28, 28, 101) in
  let v30 = wr(v29, 29, 34) in
  let v31 = wr(v30, 30, 58) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 111) in
  let v34 = wr(v33, 33, 98) in
  let v35 = wr(v34, 34, 106) in
  let v36 = wr(v35, 35, 101) in
  let v37 = wr(v36, 36, 99) in
  let v38 = wr(v37, 37, 116) in
  let v39 = wr(v38, 38, 34) in
  let v40 = wr(v39, 39, 125) in
  let v41 = wr(v40, 40, 125) in
  wr(v41, 41, 125);

fn load_c10(s:ints) -> ints =
  let v0 = wr(s, 512, 36) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 36) in
  let v4 = wr(v3, 3, 100) in
  let v5 = wr(v4, 4, 101) in
  let v6 = wr(v5, 5, 102) in
  let v7 = wr(v6, 6, 115) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 123) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 117) in
  let v13 = wr(v12, 12, 117) in
  let v14 = wr(v13, 13, 105) in
  let v15 = wr(v14, 14, 100) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 58) in
  let v18 = wr(v17, 17, 123) in
  let v19 = wr(v18, 18, 34) in
  let v20 = wr(v19, 19, 116) in
  let v21 = wr(v20, 20, 121) in
  let v22 = wr(v21, 21, 112) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 58) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 115) in
  let v28 = wr(v27, 27, 116) in
  let v29 = wr(v28, 28, 114) in
  let v30 = wr(v29, 29, 105) in
  let v31 = wr(v30, 30, 110) in
  let v32 = wr(v31, 31, 103) in
  let v33 = wr(v32, 32, 34) in
  let v34 = wr(v33, 33, 125) in
  let v35 = wr(v34, 34, 125) in
  wr(v35, 35, 125);

fn load_c11(s:ints) -> ints =
  let v0 = wr(s, 512, 27) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 105) in
  let v4 = wr(v3, 3, 116) in
  let v5 = wr(v4, 4, 101) in
  let v6 = wr(v5, 5, 109) in
  let v7 = wr(v6, 6, 115) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 123) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 116) in
  let v13 = wr(v12, 12, 121) in
  let v14 = wr(v13, 13, 112) in
  let v15 = wr(v14, 14, 101) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 58) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 110) in
  let v20 = wr(v19, 19, 117) in
  let v21 = wr(v20, 20, 109) in
  let v22 = wr(v21, 21, 98) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 114) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 125) in
  wr(v26, 26, 125);

fn load_c12(s:ints) -> ints =
  let v0 = wr(s, 512, 47) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 112) in
  let v4 = wr(v3, 3, 97) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 116) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 114) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 80) in
  let v11 = wr(v10, 10, 114) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 112) in
  let v14 = wr(v13, 13, 101) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 105) in
  let v18 = wr(v17, 17, 101) in
  let v19 = wr(v18, 18, 115) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 123) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 94) in
  let v25 = wr(v24, 24, 120) in
  let v26 = wr(v25, 25, 45) in
  let v27 = wr(v26, 26, 34) in
  let v28 = wr(v27, 27, 58) in
  let v29 = wr(v28, 28, 123) in
  let v30 = wr(v29, 29, 34) in
  let v31 = wr(v30, 30, 116) in
  let v32 = wr(v31, 31, 121) in
  let v33 = wr(v32, 32, 112) in
  let v34 = wr(v33, 33, 101) in
  let v35 = wr(v34, 34, 34) in
  let v36 = wr(v35, 35, 58) in
  let v37 = wr(v36, 36, 34) in
  let v38 = wr(v37, 37, 115) in
  let v39 = wr(v38, 38, 116) in
  let v40 = wr(v39, 39, 114) in
  let v41 = wr(v40, 40, 105) in
  let v42 = wr(v41, 41, 110) in
  let v43 = wr(v42, 42, 103) in
  let v44 = wr(v43, 43, 34) in
  let v45 = wr(v44, 44, 125) in
  let v46 = wr(v45, 45, 125) in
  wr(v46, 46, 125);

fn load_c13(s:ints) -> ints =
  let v0 = wr(s, 512, 27) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 36) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 100) in
  let v6 = wr(v5, 5, 34) in
  let v7 = wr(v6, 6, 58) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 117) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 44) in
  let v12 = wr(v11, 11, 34) in
  let v13 = wr(v12, 12, 116) in
  let v14 = wr(v13, 13, 121) in
  let v15 = wr(v14, 14, 112) in
  let v16 = wr(v15, 15, 101) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 58) in
  let v19 = wr(v18, 18, 34) in
  let v20 = wr(v19, 19, 111) in
  let v21 = wr(v20, 20, 98) in
  let v22 = wr(v21, 21, 106) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 99) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 34) in
  wr(v26, 26, 125);

fn load_c14(s:ints) -> ints =
  let v0 = wr(s, 512, 40) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 10) in
  let v3 = wr(v2, 2, 32) in
  let v4 = wr(v3, 3, 32) in
  let v5 = wr(v4, 4, 34) in
  let v6 = wr(v5, 5, 116) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 116) in
  let v9 = wr(v8, 8, 108) in
  let v10 = wr(v9, 9, 101) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 58) in
  let v13 = wr(v12, 12, 32) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 67) in
  let v16 = wr(v15, 15, 102) in
  let v17 = wr(v16, 16, 103) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 44) in
  let v20 = wr(v19, 19, 10) in
  let v21 = wr(v20, 20, 32) in
  let v22 = wr(v21, 21, 32) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 116) in
  let v25 = wr(v24, 24, 121) in
  let v26 = wr(v25, 25, 112) in
  let v27 = wr(v26, 26, 101) in
  let v28 = wr(v27, 27, 34) in
  let v29 = wr(v28, 28, 58) in
  let v30 = wr(v29, 29, 32) in
  let v31 = wr(v30, 30, 34) in
  let v32 = wr(v31, 31, 111) in
  let v33 = wr(v32, 32, 98) in
  let v34 = wr(v33, 33, 106) in
  let v35 = wr(v34, 34, 101) in
  let v36 = wr(v35, 35, 99) in
  let v37 = wr(v36, 36, 116) in
  let v38 = wr(v37, 37, 34) in
  let v39 = wr(v38, 38, 10) in
  wr(v39, 39, 125);

fn load_c15(s:ints) -> ints =
  let v0 = wr(s, 512, 37) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 13) in
  let v3 = wr(v2, 2, 10) in
  let v4 = wr(v3, 3, 9) in
  let v5 = wr(v4, 4, 34) in
  let v6 = wr(v5, 5, 116) in
  let v7 = wr(v6, 6, 121) in
  let v8 = wr(v7, 7, 112) in
  let v9 = wr(v8, 8, 101) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 32) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 97) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 114) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 121) in
  let v19 = wr(v18, 18, 34) in
  let v20 = wr(v19, 19, 44) in
  let v21 = wr(v20, 20, 13) in
  let v22 = wr(v21, 21, 10) in
  let v23 = wr(v22, 22, 9) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 105) in
  let v26 = wr(v25, 25, 116) in
  let v27 = wr(v26, 26, 101) in
  let v28 = wr(v27, 27, 109) in
  let v29 = wr(v28, 28, 115) in
  let v30 = wr(v29, 29, 34) in
  let v31 = wr(v30, 30, 58) in
  let v32 = wr(v31, 31, 32) in
  let v33 = wr(v32, 32, 123) in
  let v34 = wr(v33, 33, 125) in
  let v35 = wr(v34, 34, 13) in
  let v36 = wr(v35, 35, 10) in
  wr(v36, 36, 125);

fn load_c16(s:ints) -> ints =
  let v0 = wr(s, 512, 55) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 36) in
  let v4 = wr(v3, 3, 115) in
  let v5 = wr(v4, 4, 99) in
  let v6 = wr(v5, 5, 104) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 109) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 34) in
  let v13 = wr(v12, 12, 115) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 44) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 36) in
  let v18 = wr(v17, 17, 105) in
  let v19 = wr(v18, 18, 100) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 34) in
  let v23 = wr(v22, 22, 105) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 44) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 116) in
  let v28 = wr(v27, 27, 105) in
  let v29 = wr(v28, 28, 116) in
  let v30 = wr(v29, 29, 108) in
  let v31 = wr(v30, 30, 101) in
  let v32 = wr(v31, 31, 34) in
  let v33 = wr(v32, 32, 58) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 116) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 44) in
  let v38 = wr(v37, 37, 34) in
  let v39 = wr(v38, 38, 100) in
  let v40 = wr(v39, 39, 101) in
  let v41 = wr(v40, 40, 115) in
  let v42 = wr(v41, 41, 99) in
  let v43 = wr(v42, 42, 114) in
  let v44 = wr(v43, 43, 105) in
  let v45 = wr(v44, 44, 112) in
  let v46 = wr(v45, 45, 116) in
  let v47 = wr(v46, 46, 105) in
  let v48 = wr(v47, 47, 111) in
  let v49 = wr(v48, 48, 110) in
  let v50 = wr(v49, 49, 34) in
  let v51 = wr(v50, 50, 58) in
  let v52 = wr(v51, 51, 34) in
  let v53 = wr(v52, 52, 100) in
  let v54 = wr(v53, 53, 34) in
  wr(v54, 54, 125);

fn load_c17(s:ints) -> ints =
  let v0 = wr(s, 512, 75) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 121) in
  let v5 = wr(v4, 4, 112) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 34) in
  let v8 = wr(v7, 7, 58) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 111) in
  let v11 = wr(v10, 10, 98) in
  let v12 = wr(v11, 11, 106) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 99) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 44) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 112) in
  let v20 = wr(v19, 19, 114) in
  let v21 = wr(v20, 20, 111) in
  let v22 = wr(v21, 21, 112) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 114) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 105) in
  let v27 = wr(v26, 26, 101) in
  let v28 = wr(v27, 27, 115) in
  let v29 = wr(v28, 28, 34) in
  let v30 = wr(v29, 29, 58) in
  let v31 = wr(v30, 30, 123) in
  let v32 = wr(v31, 31, 125) in
  let v33 = wr(v32, 32, 44) in
  let v34 = wr(v33, 33, 34) in
  let v35 = wr(v34, 34, 114) in
  let v36 = wr(v35, 35, 101) in
  let v37 = wr(v36, 36, 113) in
  let v38 = wr(v37, 37, 117) in
  let v39 = wr(v38, 38, 105) in
  let v40 = wr(v39, 39, 114) in
  let v41 = wr(v40, 40, 101) in
  let v42 = wr(v41, 41, 100) in
  let v43 = wr(v42, 42, 34) in
  let v44 = wr(v43, 43, 58) in
  let v45 = wr(v44, 44, 91) in
  let v46 = wr(v45, 45, 93) in
  let v47 = wr(v46, 46, 44) in
  let v48 = wr(v47, 47, 34) in
  let v49 = wr(v48, 48, 97) in
  let v50 = wr(v49, 49, 100) in
  let v51 = wr(v50, 50, 100) in
  let v52 = wr(v51, 51, 105) in
  let v53 = wr(v52, 52, 116) in
  let v54 = wr(v53, 53, 105) in
  let v55 = wr(v54, 54, 111) in
  let v56 = wr(v55, 55, 110) in
  let v57 = wr(v56, 56, 97) in
  let v58 = wr(v57, 57, 108) in
  let v59 = wr(v58, 58, 80) in
  let v60 = wr(v59, 59, 114) in
  let v61 = wr(v60, 60, 111) in
  let v62 = wr(v61, 61, 112) in
  let v63 = wr(v62, 62, 101) in
  let v64 = wr(v63, 63, 114) in
  let v65 = wr(v64, 64, 116) in
  let v66 = wr(v65, 65, 105) in
  let v67 = wr(v66, 66, 101) in
  let v68 = wr(v67, 67, 115) in
  let v69 = wr(v68, 68, 34) in
  let v70 = wr(v69, 69, 58) in
  let v71 = wr(v70, 70, 116) in
  let v72 = wr(v71, 71, 114) in
  let v73 = wr(v72, 72, 117) in
  let v74 = wr(v73, 73, 101) in
  wr(v74, 74, 125);

fn load_c18(s:ints) -> ints =
  let v0 = wr(s, 512, 63) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 100) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 102) in
  let v6 = wr(v5, 5, 105) in
  let v7 = wr(v6, 6, 110) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 105) in
  let v11 = wr(v10, 10, 111) in
  let v12 = wr(v11, 11, 110) in
  let v13 = wr(v12, 12, 115) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 123) in
  let v17 = wr(v16, 16, 125) in
  let v18 = wr(v17, 17, 44) in
  let v19 = wr(v18, 18, 34) in
  let v20 = wr(v19, 19, 36) in
  let v21 = wr(v20, 20, 100) in
  let v22 = wr(v21, 21, 101) in
  let v23 = wr(v22, 22, 102) in
  let v24 = wr(v23, 23, 115) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 58) in
  let v27 = wr(v26, 26, 123) in
  let v28 = wr(v27, 27, 125) in
  let v29 = wr(v28, 28, 44) in
  let v30 = wr(v29, 29, 34) in
  let v31 = wr(v30, 30, 105) in
  let v32 = wr(v31, 31, 116) in
  let v33 = wr(v32, 32, 101) in
  let v34 = wr(v33, 33, 109) in
  let v35 = wr(v34, 34, 115) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 58) in
  let v38 = wr(v37, 37, 123) in
  let v39 = wr(v38, 38, 125) in
  let v40 = wr(v39, 39, 44) in
  let v41 = wr(v40, 40, 34) in
  let v42 = wr(v41, 41, 112) in
  let v43 = wr(v42, 42, 97) in
  let v44 = wr(v43, 43, 116) in
  let v45 = wr(v44, 44, 116) in
  let v46 = wr(v45, 45, 101) in
  let v47 = wr(v46, 46, 114) in
  let v48 = wr(v47, 47, 110) in
  let v49 = wr(v48, 48, 80) in
  let v50 = wr(v49, 49, 114) in
  let v51 = wr(v50, 50, 111) in
  let v52 = wr(v51, 51, 112) in
  let v53 = wr(v52, 52, 101) in
  let v54 = wr(v53, 53, 114) in
  let v55 = wr(v54, 54, 116) in
  let v56 = wr(v55, 55, 105) in
  let v57 = wr(v56, 56, 101) in
  let v58 = wr(v57, 57, 115) in
  let v59 = wr(v58, 58, 34) in
  let v60 = wr(v59, 59, 58) in
  let v61 = wr(v60, 60, 123) in
  let v62 = wr(v61, 61, 125) in
  wr(v62, 62, 125);

fn load_c19(s:ints) -> ints =
  let v0 = wr(s, 512, 56) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 112) in
  let v4 = wr(v3, 3, 114) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 112) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 114) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 105) in
  let v11 = wr(v10, 10, 101) in
  let v12 = wr(v11, 11, 115) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 58) in
  let v15 = wr(v14, 14, 123) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 58) in
  let v20 = wr(v19, 19, 123) in
  let v21 = wr(v20, 20, 34) in
  let v22 = wr(v21, 21, 116) in
  let v23 = wr(v22, 22, 121) in
  let v24 = wr(v23, 23, 112) in
  let v25 = wr(v24, 24, 101) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 58) in
  let v28 = wr(v27, 27, 34) in
  let v29 = wr(v28, 28, 105) in
  let v30 = wr(v29, 29, 110) in
  let v31 = wr(v30, 30, 116) in
  let v32 = wr(v31, 31, 101) in
  let v33 = wr(v32, 32, 103) in
  let v34 = wr(v33, 33, 101) in
  let v35 = wr(v34, 34, 114) in
  let v36 = wr(v35, 35, 34) in
  let v37 = wr(v36, 36, 125) in
  let v38 = wr(v37, 37, 125) in
  let v39 = wr(v38, 38, 44) in
  let v40 = wr(v39, 39, 34) in
  let v41 = wr(v40, 40, 114) in
  let v42 = wr(v41, 41, 101) in
  let v43 = wr(v42, 42, 113) in
  let v44 = wr(v43, 43, 117) in
  let v45 = wr(v44, 44, 105) in
  let v46 = wr(v45, 45, 114) in
  let v47 = wr(v46, 46, 101) in
  let v48 = wr(v47, 47, 100) in
  let v49 = wr(v48, 48, 34) in
  let v50 = wr(v49, 49, 58) in
  let v51 = wr(v50, 50, 91) in
  let v52 = wr(v51, 51, 34) in
  let v53 = wr(v52, 52, 97) in
  let v54 = wr(v53, 53, 34) in
  let v55 = wr(v54, 54, 93) in
  wr(v55, 55, 125);

fn load_c20(s:ints) -> ints =
  let v0 = wr(s, 512, 65) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 108) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 110) in
  let v11 = wr(v10, 10, 117) in
  let v12 = wr(v11, 11, 108) in
  let v13 = wr(v12, 12, 108) in
  let v14 = wr(v13, 13, 44) in
  let v15 = wr(v14, 14, 34) in
  let v16 = wr(v15, 15, 116) in
  let v17 = wr(v16, 16, 121) in
  let v18 = wr(v17, 17, 112) in
  let v19 = wr(v18, 18, 101) in
  let v20 = wr(v19, 19, 34) in
  let v21 = wr(v20, 20, 58) in
  let v22 = wr(v21, 21, 49) in
  let v23 = wr(v22, 22, 44) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 97) in
  let v26 = wr(v25, 25, 100) in
  let v27 = wr(v26, 26, 100) in
  let v28 = wr(v27, 27, 105) in
  let v29 = wr(v28, 28, 116) in
  let v30 = wr(v29, 29, 105) in
  let v31 = wr(v30, 30, 111) in
  let v32 = wr(v31, 31, 110) in
  let v33 = wr(v32, 32, 97) in
  let v34 = wr(v33, 33, 108) in
  let v35 = wr(v34, 34, 80) in
  let v36 = wr(v35, 35, 114) in
  let v37 = wr(v36, 36, 111) in
  let v38 = wr(v37, 37, 112) in
  let v39 = wr(v38, 38, 101) in
  let v40 = wr(v39, 39, 114) in
  let v41 = wr(v40, 40, 116) in
  let v42 = wr(v41, 41, 105) in
  let v43 = wr(v42, 42, 101) in
  let v44 = wr(v43, 43, 115) in
  let v45 = wr(v44, 44, 34) in
  let v46 = wr(v45, 45, 58) in
  let v47 = wr(v46, 46, 116) in
  let v48 = wr(v47, 47, 114) in
  let v49 = wr(v48, 48, 117) in
  let v50 = wr(v49, 49, 101) in
  let v51 = wr(v50, 50, 44) in
  let v52 = wr(v51, 51, 34) in
  let v53 = wr(v52, 52, 105) in
  let v54 = wr(v53, 53, 116) in
  let v55 = wr(v54, 54, 101) in
  let v56 = wr(v55, 55, 109) in
  let v57 = wr(v56, 56, 115) in
  let v58 = wr(v57, 57, 34) in
  let v59 = wr(v58, 58, 58) in
  let v60 = wr(v59, 59, 102) in
  let v61 = wr(v60, 60, 97) in
  let v62 = wr(v61, 61, 108) in
  let v63 = wr(v62, 62, 115) in
  let v64 = wr(v63, 63, 101) in
  wr(v64, 64, 125);

fn load_c21(s:ints) -> ints =
  let v0 = wr(s, 512, 48) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 100) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 115) in
  let v6 = wr(v5, 5, 99) in
  let v7 = wr(v6, 6, 114) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 112) in
  let v10 = wr(v9, 9, 116) in
  let v11 = wr(v10, 10, 105) in
  let v12 = wr(v11, 11, 111) in
  let v13 = wr(v12, 12, 110) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 58) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 97) in
  let v18 = wr(v17, 17, 92) in
  let v19 = wr(v18, 18, 47) in
  let v20 = wr(v19, 19, 98) in
  let v21 = wr(v20, 20, 92) in
  let v22 = wr(v21, 21, 110) in
  let v23 = wr(v22, 22, 92) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 99) in
  let v26 = wr(v25, 25, 92) in
  let v27 = wr(v26, 26, 34) in
  let v28 = wr(v27, 27, 34) in
  let v29 = wr(v28, 28, 44) in
  let v30 = wr(v29, 29, 34) in
  let v31 = wr(v30, 30, 114) in
  let v32 = wr(v31, 31, 101) in
  let v33 = wr(v32, 32, 113) in
  let v34 = wr(v33, 33, 117) in
  let v35 = wr(v34, 34, 105) in
  let v36 = wr(v35, 35, 114) in
  let v37 = wr(v36, 36, 101) in
  let v38 = wr(v37, 37, 100) in
  let v39 = wr(v38, 38, 34) in
  let v40 = wr(v39, 39, 58) in
  let v41 = wr(v40, 40, 91) in
  let v42 = wr(v41, 41, 49) in
  let v43 = wr(v42, 42, 44) in
  let v44 = wr(v43, 43, 50) in
  let v45 = wr(v44, 44, 44) in
  let v46 = wr(v45, 45, 51) in
  let v47 = wr(v46, 46, 93) in
  wr(v47, 47, 125);

fn load_c22(s:ints) -> ints =
  wr(s, 512, 0);

fn load_c23(s:ints) -> ints =
  let v0 = wr(s, 512, 7) in
  let v1 = wr(v0, 0, 32) in
  let v2 = wr(v1, 1, 32) in
  let v3 = wr(v2, 2, 32) in
  let v4 = wr(v3, 3, 10) in
  let v5 = wr(v4, 4, 9) in
  let v6 = wr(v5, 5, 32) in
  wr(v6, 6, 32);

fn load_c24(s:ints) -> ints =
  let v0 = wr(s, 512, 2) in
  let v1 = wr(v0, 0, 91) in
  wr(v1, 1, 93);

fn load_c25(s:ints) -> ints =
  let v0 = wr(s, 512, 8) in
  let v1 = wr(v0, 0, 34) in
  let v2 = wr(v1, 1, 115) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 104) in
  let v5 = wr(v4, 4, 101) in
  let v6 = wr(v5, 5, 109) in
  let v7 = wr(v6, 6, 97) in
  wr(v7, 7, 34);

fn load_c26(s:ints) -> ints =
  let v0 = wr(s, 512, 2) in
  let v1 = wr(v0, 0, 52) in
  wr(v1, 1, 50);

fn load_c27(s:ints) -> ints =
  let v0 = wr(s, 512, 4) in
  let v1 = wr(v0, 0, 116) in
  let v2 = wr(v1, 1, 114) in
  let v3 = wr(v2, 2, 117) in
  wr(v3, 3, 101);

fn load_c28(s:ints) -> ints =
  let v0 = wr(s, 512, 26) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 121) in
  let v5 = wr(v4, 4, 112) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 34) in
  let v8 = wr(v7, 7, 58) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 111) in
  let v11 = wr(v10, 10, 98) in
  let v12 = wr(v11, 11, 106) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 99) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 125) in
  let v18 = wr(v17, 17, 32) in
  let v19 = wr(v18, 18, 116) in
  let v20 = wr(v19, 19, 114) in
  let v21 = wr(v20, 20, 97) in
  let v22 = wr(v21, 21, 105) in
  let v23 = wr(v22, 22, 108) in
  let v24 = wr(v23, 23, 105) in
  let v25 = wr(v24, 24, 110) in
  wr(v25, 25, 103);

fn load_c29(s:ints) -> ints =
  let v0 = wr(s, 512, 19) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 117) in
  let v4 = wr(v3, 3, 110) in
  let v5 = wr(v4, 4, 107) in
  let v6 = wr(v5, 5, 110) in
  let v7 = wr(v6, 6, 111) in
  let v8 = wr(v7, 7, 119) in
  let v9 = wr(v8, 8, 110) in
  let v10 = wr(v9, 9, 75) in
  let v11 = wr(v10, 10, 101) in
  let v12 = wr(v11, 11, 121) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 58) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 114) in
  let v17 = wr(v16, 16, 117) in
  let v18 = wr(v17, 17, 101) in
  wr(v18, 18, 125);

fn load_c30(s:ints) -> ints =
  let v0 = wr(s, 512, 16) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 84) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 108) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 85) in
  let v12 = wr(v11, 11, 115) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 34) in
  wr(v15, 15, 125);

fn load_c31(s:ints) -> ints =
  let v0 = wr(s, 512, 31) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 97) in
  let v4 = wr(v3, 3, 100) in
  let v5 = wr(v4, 4, 100) in
  let v6 = wr(v5, 5, 105) in
  let v7 = wr(v6, 6, 116) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 111) in
  let v10 = wr(v9, 9, 110) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 108) in
  let v13 = wr(v12, 12, 95) in
  let v14 = wr(v13, 13, 112) in
  let v15 = wr(v14, 14, 114) in
  let v16 = wr(v15, 15, 111) in
  let v17 = wr(v16, 16, 112) in
  let v18 = wr(v17, 17, 101) in
  let v19 = wr(v18, 18, 114) in
  let v20 = wr(v19, 19, 116) in
  let v21 = wr(v20, 20, 105) in
  let v22 = wr(v21, 21, 101) in
  let v23 = wr(v22, 22, 115) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 58) in
  let v26 = wr(v25, 25, 102) in
  let v27 = wr(v26, 26, 97) in
  let v28 = wr(v27, 27, 108) in
  let v29 = wr(v28, 28, 115) in
  let v30 = wr(v29, 29, 101) in
  wr(v30, 30, 125);

fn load_c32(s:ints) -> ints =
  let v0 = wr(s, 512, 29) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 36) in
  let v4 = wr(v3, 3, 115) in
  let v5 = wr(v4, 4, 99) in
  let v6 = wr(v5, 5, 104) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 109) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 58) in
  let v12 = wr(v11, 11, 34) in
  let v13 = wr(v12, 12, 97) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 44) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 36) in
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

fn load_c33(s:ints) -> ints =
  let v0 = wr(s, 512, 21) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 36) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 100) in
  let v6 = wr(v5, 5, 34) in
  let v7 = wr(v6, 6, 58) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 97) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 44) in
  let v12 = wr(v11, 11, 34) in
  let v13 = wr(v12, 12, 36) in
  let v14 = wr(v13, 13, 105) in
  let v15 = wr(v14, 14, 100) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 58) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 98) in
  let v20 = wr(v19, 19, 34) in
  wr(v20, 20, 125);

fn load_c34(s:ints) -> ints =
  let v0 = wr(s, 512, 32) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 121) in
  let v5 = wr(v4, 4, 112) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 34) in
  let v8 = wr(v7, 7, 58) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 111) in
  let v11 = wr(v10, 10, 98) in
  let v12 = wr(v11, 11, 106) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 99) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 44) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 116) in
  let v20 = wr(v19, 19, 121) in
  let v21 = wr(v20, 20, 112) in
  let v22 = wr(v21, 21, 101) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 58) in
  let v25 = wr(v24, 24, 34) in
  let v26 = wr(v25, 25, 97) in
  let v27 = wr(v26, 26, 114) in
  let v28 = wr(v27, 27, 114) in
  let v29 = wr(v28, 28, 97) in
  let v30 = wr(v29, 29, 121) in
  let v31 = wr(v30, 30, 34) in
  wr(v31, 31, 125);

fn load_c35(s:ints) -> ints =
  let v0 = wr(s, 512, 33) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 112) in
  let v4 = wr(v3, 3, 114) in
  let v5 = wr(v4, 4, 111) in
  let v6 = wr(v5, 5, 112) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 114) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 105) in
  let v11 = wr(v10, 10, 101) in
  let v12 = wr(v11, 11, 115) in
  let v13 = wr(v12, 12, 34) in
  let v14 = wr(v13, 13, 58) in
  let v15 = wr(v14, 14, 123) in
  let v16 = wr(v15, 15, 125) in
  let v17 = wr(v16, 16, 44) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 112) in
  let v20 = wr(v19, 19, 114) in
  let v21 = wr(v20, 20, 111) in
  let v22 = wr(v21, 21, 112) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 114) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 105) in
  let v27 = wr(v26, 26, 101) in
  let v28 = wr(v27, 27, 115) in
  let v29 = wr(v28, 28, 34) in
  let v30 = wr(v29, 29, 58) in
  let v31 = wr(v30, 30, 123) in
  let v32 = wr(v31, 31, 125) in
  wr(v32, 32, 125);

fn load_c36(s:ints) -> ints =
  let v0 = wr(s, 512, 58) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 97) in
  let v4 = wr(v3, 3, 100) in
  let v5 = wr(v4, 4, 100) in
  let v6 = wr(v5, 5, 105) in
  let v7 = wr(v6, 6, 116) in
  let v8 = wr(v7, 7, 105) in
  let v9 = wr(v8, 8, 111) in
  let v10 = wr(v9, 9, 110) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 108) in
  let v13 = wr(v12, 12, 80) in
  let v14 = wr(v13, 13, 114) in
  let v15 = wr(v14, 14, 111) in
  let v16 = wr(v15, 15, 112) in
  let v17 = wr(v16, 16, 101) in
  let v18 = wr(v17, 17, 114) in
  let v19 = wr(v18, 18, 116) in
  let v20 = wr(v19, 19, 105) in
  let v21 = wr(v20, 20, 101) in
  let v22 = wr(v21, 21, 115) in
  let v23 = wr(v22, 22, 34) in
  let v24 = wr(v23, 23, 58) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 114) in
  let v27 = wr(v26, 26, 117) in
  let v28 = wr(v27, 27, 101) in
  let v29 = wr(v28, 28, 44) in
  let v30 = wr(v29, 29, 34) in
  let v31 = wr(v30, 30, 97) in
  let v32 = wr(v31, 31, 100) in
  let v33 = wr(v32, 32, 100) in
  let v34 = wr(v33, 33, 105) in
  let v35 = wr(v34, 34, 116) in
  let v36 = wr(v35, 35, 105) in
  let v37 = wr(v36, 36, 111) in
  let v38 = wr(v37, 37, 110) in
  let v39 = wr(v38, 38, 97) in
  let v40 = wr(v39, 39, 108) in
  let v41 = wr(v40, 40, 80) in
  let v42 = wr(v41, 41, 114) in
  let v43 = wr(v42, 42, 111) in
  let v44 = wr(v43, 43, 112) in
  let v45 = wr(v44, 44, 101) in
  let v46 = wr(v45, 45, 114) in
  let v47 = wr(v46, 46, 116) in
  let v48 = wr(v47, 47, 105) in
  let v49 = wr(v48, 48, 101) in
  let v50 = wr(v49, 49, 115) in
  let v51 = wr(v50, 50, 34) in
  let v52 = wr(v51, 51, 58) in
  let v53 = wr(v52, 52, 102) in
  let v54 = wr(v53, 53, 97) in
  let v55 = wr(v54, 54, 108) in
  let v56 = wr(v55, 55, 115) in
  let v57 = wr(v56, 56, 101) in
  wr(v57, 57, 125);

fn load_c37(s:ints) -> ints =
  let v0 = wr(s, 512, 18) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 121) in
  let v5 = wr(v4, 4, 112) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 34) in
  let v8 = wr(v7, 7, 58) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 111) in
  let v11 = wr(v10, 10, 98) in
  let v12 = wr(v11, 11, 106) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 99) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 44) in
  wr(v17, 17, 125);

fn load_c38(s:ints) -> ints =
  let v0 = wr(s, 512, 20) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 114) in
  let v4 = wr(v3, 3, 101) in
  let v5 = wr(v4, 4, 113) in
  let v6 = wr(v5, 5, 117) in
  let v7 = wr(v6, 6, 105) in
  let v8 = wr(v7, 7, 114) in
  let v9 = wr(v8, 8, 101) in
  let v10 = wr(v9, 9, 100) in
  let v11 = wr(v10, 10, 34) in
  let v12 = wr(v11, 11, 58) in
  let v13 = wr(v12, 12, 91) in
  let v14 = wr(v13, 13, 34) in
  let v15 = wr(v14, 14, 105) in
  let v16 = wr(v15, 15, 100) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 44) in
  let v19 = wr(v18, 18, 93) in
  wr(v19, 19, 125);

fn load_c39(s:ints) -> ints =
  let v0 = wr(s, 512, 15) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 116) in
  let v3 = wr(v2, 2, 121) in
  let v4 = wr(v3, 3, 112) in
  let v5 = wr(v4, 4, 101) in
  let v6 = wr(v5, 5, 58) in
  let v7 = wr(v6, 6, 34) in
  let v8 = wr(v7, 7, 111) in
  let v9 = wr(v8, 8, 98) in
  let v10 = wr(v9, 9, 106) in
  let v11 = wr(v10, 10, 101) in
  let v12 = wr(v11, 11, 99) in
  let v13 = wr(v12, 12, 116) in
  let v14 = wr(v13, 13, 34) in
  wr(v14, 14, 125);

fn load_c40(s:ints) -> ints =
  let v0 = wr(s, 512, 27) in
  let v1 = wr(v0, 0, 35) in
  let v2 = wr(v1, 1, 32) in
  let v3 = wr(v2, 2, 99) in
  let v4 = wr(v3, 3, 111) in
  let v5 = wr(v4, 4, 109) in
  let v6 = wr(v5, 5, 109) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 110) in
  let v9 = wr(v8, 8, 116) in
  let v10 = wr(v9, 9, 10) in
  let v11 = wr(v10, 10, 123) in
  let v12 = wr(v11, 11, 34) in
  let v13 = wr(v12, 12, 116) in
  let v14 = wr(v13, 13, 121) in
  let v15 = wr(v14, 14, 112) in
  let v16 = wr(v15, 15, 101) in
  let v17 = wr(v16, 16, 34) in
  let v18 = wr(v17, 17, 58) in
  let v19 = wr(v18, 18, 34) in
  let v20 = wr(v19, 19, 111) in
  let v21 = wr(v20, 20, 98) in
  let v22 = wr(v21, 21, 106) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 99) in
  let v25 = wr(v24, 24, 116) in
  let v26 = wr(v25, 25, 34) in
  wr(v26, 26, 125);

fn load_c41(s:ints) -> ints =
  let v0 = wr(s, 512, 29) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 121) in
  let v5 = wr(v4, 4, 112) in
  let v6 = wr(v5, 5, 101) in
  let v7 = wr(v6, 6, 34) in
  let v8 = wr(v7, 7, 58) in
  let v9 = wr(v8, 8, 34) in
  let v10 = wr(v9, 9, 111) in
  let v11 = wr(v10, 10, 98) in
  let v12 = wr(v11, 11, 106) in
  let v13 = wr(v12, 12, 101) in
  let v14 = wr(v13, 13, 99) in
  let v15 = wr(v14, 14, 116) in
  let v16 = wr(v15, 15, 34) in
  let v17 = wr(v16, 16, 32) in
  let v18 = wr(v17, 17, 34) in
  let v19 = wr(v18, 18, 116) in
  let v20 = wr(v19, 19, 105) in
  let v21 = wr(v20, 20, 116) in
  let v22 = wr(v21, 21, 108) in
  let v23 = wr(v22, 22, 101) in
  let v24 = wr(v23, 23, 34) in
  let v25 = wr(v24, 24, 58) in
  let v26 = wr(v25, 25, 34) in
  let v27 = wr(v26, 26, 120) in
  let v28 = wr(v27, 27, 34) in
  wr(v28, 28, 125);

fn load_c42(s:ints) -> ints =
  let v0 = wr(s, 512, 15) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 108) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 97) in
  let v12 = wr(v11, 11, 1) in
  let v13 = wr(v12, 12, 98) in
  let v14 = wr(v13, 13, 34) in
  wr(v14, 14, 125);

fn load_c43(s:ints) -> ints =
  let v0 = wr(s, 512, 18) in
  let v1 = wr(v0, 0, 123) in
  let v2 = wr(v1, 1, 34) in
  let v3 = wr(v2, 2, 116) in
  let v4 = wr(v3, 3, 105) in
  let v5 = wr(v4, 4, 116) in
  let v6 = wr(v5, 5, 108) in
  let v7 = wr(v6, 6, 101) in
  let v8 = wr(v7, 7, 34) in
  let v9 = wr(v8, 8, 58) in
  let v10 = wr(v9, 9, 34) in
  let v11 = wr(v10, 10, 117) in
  let v12 = wr(v11, 11, 110) in
  let v13 = wr(v12, 12, 99) in
  let v14 = wr(v13, 13, 108) in
  let v15 = wr(v14, 14, 111) in
  let v16 = wr(v15, 15, 115) in
  let v17 = wr(v16, 16, 101) in
  wr(v17, 17, 100);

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
  let r27 = record_test(w27, 27, 2) in
  let l28 = load_c28(r27) in
  let w28 = run_validate(l28) in
  let r28 = record_test(w28, 28, 3) in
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
  let r32 = record_test(w32, 32, 5) in
  let l33 = load_c33(r32) in
  let w33 = run_validate(l33) in
  let r33 = record_test(w33, 33, 5) in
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
  let r37 = record_test(w37, 37, 6) in
  let l38 = load_c38(r37) in
  let w38 = run_validate(l38) in
  let r38 = record_test(w38, 38, 6) in
  let l39 = load_c39(r38) in
  let w39 = run_validate(l39) in
  let r39 = record_test(w39, 39, 8) in
  let l40 = load_c40(r39) in
  let w40 = run_validate(l40) in
  let r40 = record_test(w40, 40, 2) in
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
  let a = wr(s, 4000, 1246970696) in
  let b = wr(a, 4001, 44) in
  wr(b, 4003, 1);

fn main(s:ints) -> ints =
  let s1 = run_all_tests(s) in
  let s2 = wr(s1, 4002, 0) in
  let s3 = iterate(sum_pass, 44, s2) in
  write_header(s3);
