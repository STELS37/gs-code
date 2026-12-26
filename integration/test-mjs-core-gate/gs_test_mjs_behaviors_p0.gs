// gs_test_mjs_behaviors shard p0 of 3 — split from gs_test_mjs_behaviors.gs
// Compile entry with: --dep gs_test_mjs_behaviors_p0.gs


fn rd64_step(acc:int, i:int, b:int, off:int) -> int =
  acc | (buf_byte(b, off + i) << (i << 3));

fn rd64(b:int, off:int) -> int =
  iterate(rd64_step, 8, 0, b, off);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn wr64_step(acc:int, i:int, b:int, off:int, v:int) -> int =
  buf_set_byte(b, off + i, (v >> (i << 3)) & 255) + (acc & 0);

fn wr64(b:int, off:int, v:int) -> int =
  iterate(wr64_step, 8, 0, b, off, v) & 0;

effect(mmap)
fn lit_usage(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 70) in
  let z1 = buf_set_byte(b, off + 1, 65) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 73) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 85) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 83) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 65) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 71) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 69) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 32) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 45) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 45) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 115) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 108) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 102) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 116) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 101) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 115) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 116) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 32) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 124) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 32) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 118) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 101) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 114) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 105) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 102) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 121) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 45) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 97) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 108) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 108) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 32) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 60) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 114) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 101) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 112) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 111) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 95) + (z39 & 0) in
  let z41 = buf_set_byte(b, off + 41, 114) + (z40 & 0) in
  let z42 = buf_set_byte(b, off + 42, 111) + (z41 & 0) in
  let z43 = buf_set_byte(b, off + 43, 111) + (z42 & 0) in
  let z44 = buf_set_byte(b, off + 44, 116) + (z43 & 0) in
  let z45 = buf_set_byte(b, off + 45, 62) + (z44 & 0) in
  let z46 = buf_set_byte(b, off + 46, 32) + (z45 & 0) in
  let z47 = buf_set_byte(b, off + 47, 124) + (z46 & 0) in
  let z48 = buf_set_byte(b, off + 48, 32) + (z47 & 0) in
  let z49 = buf_set_byte(b, off + 49, 112) + (z48 & 0) in
  let z50 = buf_set_byte(b, off + 50, 97) + (z49 & 0) in
  let z51 = buf_set_byte(b, off + 51, 114) + (z50 & 0) in
  let z52 = buf_set_byte(b, off + 52, 115) + (z51 & 0) in
  let z53 = buf_set_byte(b, off + 53, 101) + (z52 & 0) in
  let z54 = buf_set_byte(b, off + 54, 45) + (z53 & 0) in
  let z55 = buf_set_byte(b, off + 55, 104) + (z54 & 0) in
  let z56 = buf_set_byte(b, off + 56, 116) + (z55 & 0) in
  let z57 = buf_set_byte(b, off + 57, 116) + (z56 & 0) in
  let z58 = buf_set_byte(b, off + 58, 112) + (z57 & 0) in
  let z59 = buf_set_byte(b, off + 59, 45) + (z58 & 0) in
  let z60 = buf_set_byte(b, off + 60, 100) + (z59 & 0) in
  let z61 = buf_set_byte(b, off + 61, 97) + (z60 & 0) in
  let z62 = buf_set_byte(b, off + 62, 116) + (z61 & 0) in
  let z63 = buf_set_byte(b, off + 63, 101) + (z62 & 0) in
  let z64 = buf_set_byte(b, off + 64, 32) + (z63 & 0) in
  let z65 = buf_set_byte(b, off + 65, 60) + (z64 & 0) in
  let z66 = buf_set_byte(b, off + 66, 100) + (z65 & 0) in
  let z67 = buf_set_byte(b, off + 67, 97) + (z66 & 0) in
  let z68 = buf_set_byte(b, off + 68, 116) + (z67 & 0) in
  let z69 = buf_set_byte(b, off + 69, 101) + (z68 & 0) in
  let z70 = buf_set_byte(b, off + 70, 62) + (z69 & 0) in
  let z71 = buf_set_byte(b, off + 71, 32) + (z70 & 0) in
  let z72 = buf_set_byte(b, off + 72, 60) + (z71 & 0) in
  let z73 = buf_set_byte(b, off + 73, 110) + (z72 & 0) in
  let z74 = buf_set_byte(b, off + 74, 111) + (z73 & 0) in
  let z75 = buf_set_byte(b, off + 75, 119) + (z74 & 0) in
  let z76 = buf_set_byte(b, off + 76, 95) + (z75 & 0) in
  let z77 = buf_set_byte(b, off + 77, 109) + (z76 & 0) in
  let z78 = buf_set_byte(b, off + 78, 115) + (z77 & 0) in
  let z79 = buf_set_byte(b, off + 79, 62) + (z78 & 0) in
  let z80 = buf_set_byte(b, off + 80, 32) + (z79 & 0) in
  let z81 = buf_set_byte(b, off + 81, 124) + (z80 & 0) in
  let z82 = buf_set_byte(b, off + 82, 32) + (z81 & 0) in
  let z83 = buf_set_byte(b, off + 83, 114) + (z82 & 0) in
  let z84 = buf_set_byte(b, off + 84, 101) + (z83 & 0) in
  let z85 = buf_set_byte(b, off + 85, 116) + (z84 & 0) in
  let z86 = buf_set_byte(b, off + 86, 114) + (z85 & 0) in
  let z87 = buf_set_byte(b, off + 87, 121) + (z86 & 0) in
  let z88 = buf_set_byte(b, off + 88, 45) + (z87 & 0) in
  let z89 = buf_set_byte(b, off + 89, 97) + (z88 & 0) in
  let z90 = buf_set_byte(b, off + 90, 102) + (z89 & 0) in
  let z91 = buf_set_byte(b, off + 91, 116) + (z90 & 0) in
  let z92 = buf_set_byte(b, off + 92, 101) + (z91 & 0) in
  let z93 = buf_set_byte(b, off + 93, 114) + (z92 & 0) in
  let z94 = buf_set_byte(b, off + 94, 32) + (z93 & 0) in
  let z95 = buf_set_byte(b, off + 95, 60) + (z94 & 0) in
  let z96 = buf_set_byte(b, off + 96, 104) + (z95 & 0) in
  let z97 = buf_set_byte(b, off + 97, 100) + (z96 & 0) in
  let z98 = buf_set_byte(b, off + 98, 114) + (z97 & 0) in
  let z99 = buf_set_byte(b, off + 99, 62) + (z98 & 0) in
  let z100 = buf_set_byte(b, off + 100, 32) + (z99 & 0) in
  let z101 = buf_set_byte(b, off + 101, 60) + (z100 & 0) in
  let z102 = buf_set_byte(b, off + 102, 110) + (z101 & 0) in
  let z103 = buf_set_byte(b, off + 103, 111) + (z102 & 0) in
  let z104 = buf_set_byte(b, off + 104, 119) + (z103 & 0) in
  let z105 = buf_set_byte(b, off + 105, 95) + (z104 & 0) in
  let z106 = buf_set_byte(b, off + 106, 109) + (z105 & 0) in
  let z107 = buf_set_byte(b, off + 107, 115) + (z106 & 0) in
  let z108 = buf_set_byte(b, off + 108, 62) + (z107 & 0) in
  let z109 = buf_set_byte(b, off + 109, 32) + (z108 & 0) in
  let z110 = buf_set_byte(b, off + 110, 60) + (z109 & 0) in
  let z111 = buf_set_byte(b, off + 111, 109) + (z110 & 0) in
  let z112 = buf_set_byte(b, off + 112, 97) + (z111 & 0) in
  let z113 = buf_set_byte(b, off + 113, 120) + (z112 & 0) in
  let z114 = buf_set_byte(b, off + 114, 95) + (z113 & 0) in
  let z115 = buf_set_byte(b, off + 115, 109) + (z114 & 0) in
  let z116 = buf_set_byte(b, off + 116, 115) + (z115 & 0) in
  let z117 = buf_set_byte(b, off + 117, 62) + (z116 & 0) in
  let z118 = buf_set_byte(b, off + 118, 10) + (z117 & 0) in
  (119) + (z118 & 0);

effect(mmap)
fn lit_fail_args(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 70) in
  let z1 = buf_set_byte(b, off + 1, 65) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 73) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 65) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 82) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 71) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 83) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 10) + (z8 & 0) in
  (10) + (z9 & 0);

effect(mmap)
fn lit_fail_now(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 70) in
  let z1 = buf_set_byte(b, off + 1, 65) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 73) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 79) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 87) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 77) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 83) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 10) + (z10 & 0) in
  (12) + (z11 & 0);

effect(mmap)
fn lit_fail_num(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 70) in
  let z1 = buf_set_byte(b, off + 1, 65) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 73) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 85) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 77) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 10) + (z7 & 0) in
  (9) + (z8 & 0);

effect(mmap)
fn lit_fail_hd(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 70) in
  let z1 = buf_set_byte(b, off + 1, 65) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 73) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 72) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 84) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 84) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 80) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 68) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 65) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 84) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 69) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 10) + (z13 & 0) in
  (15) + (z14 & 0);

effect(mmap)
fn lit_fail_pr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 70) in
  let z1 = buf_set_byte(b, off + 1, 65) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 73) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 80) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 82) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 73) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 79) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 82) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 73) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 84) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 89) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 10) + (z12 & 0) in
  (14) + (z13 & 0);

effect(mmap)
fn lit_fail_ts(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 70) in
  let z1 = buf_set_byte(b, off + 1, 65) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 73) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 84) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 83) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 83) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 77) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 79) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 75) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 69) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 10) + (z12 & 0) in
  (14) + (z13 & 0);

effect(mmap)
fn lit_fail_bv(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 70) in
  let z1 = buf_set_byte(b, off + 1, 65) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 73) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 66) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 69) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 72) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 65) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 86) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 73) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 79) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 82) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 10) + (z12 & 0) in
  (14) + (z13 & 0);

effect(mmap)
fn lit_fail_mjs(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 70) in
  let z1 = buf_set_byte(b, off + 1, 65) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 73) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 77) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 74) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 83) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 72) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 89) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 71) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 73) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 69) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 78) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 69) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 10) + (z15 & 0) in
  (17) + (z16 & 0);

effect(mmap)
fn lit_fail_usage_va(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 70) in
  let z1 = buf_set_byte(b, off + 1, 65) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 73) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 85) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 83) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 65) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 71) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 69) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 32) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 118) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 114) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 105) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 102) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 121) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 45) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 97) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 108) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 108) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 32) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 60) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 114) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 101) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 112) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 111) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 95) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 114) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 111) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 111) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 116) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 62) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 10) + (z32 & 0) in
  (34) + (z33 & 0);

effect(mmap)
fn lit_fail_unk(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 70) in
  let z1 = buf_set_byte(b, off + 1, 65) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 73) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 85) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 78) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 75) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 78) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 79) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 87) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 78) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 95) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 77) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 79) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 68) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 69) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 10) + (z16 & 0) in
  (18) + (z17 & 0);

effect(mmap)
fn lit_err_st(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 69) in
  let z1 = buf_set_byte(b, off + 1, 82) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 82) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 32) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 115) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 116) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 117) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 115) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 61) + (z9 & 0) in
  (11) + (z10 & 0);

effect(mmap)
fn lit_status(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 115) in
  let z1 = buf_set_byte(b, off + 1, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 117) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 115) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 61) + (z5 & 0) in
  (7) + (z6 & 0);

effect(mmap)
fn lit_wait(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 119) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 105) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 61) + (z4 & 0) in
  (6) + (z5 & 0);

effect(mmap)
fn lit_st_pfx(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 84) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 69) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 83) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 84) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 77) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 74) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 83) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 66) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 69) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 72) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 65) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 86) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 73) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 79) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 82) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 83) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 95) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 83) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 69) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 76) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 70) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 84) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 69) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 83) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 84) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 61) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 80) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 65) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 83) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 83) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 32) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 104) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 116) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 116) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 112) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 95) + (z39 & 0) in
  let z41 = buf_set_byte(b, off + 41, 100) + (z40 & 0) in
  let z42 = buf_set_byte(b, off + 42, 97) + (z41 & 0) in
  let z43 = buf_set_byte(b, off + 43, 116) + (z42 & 0) in
  let z44 = buf_set_byte(b, off + 44, 101) + (z43 & 0) in
  let z45 = buf_set_byte(b, off + 45, 61) + (z44 & 0) in
  (46) + (z45 & 0);

effect(mmap)
fn lit_va_pfx(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 84) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 69) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 83) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 84) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 77) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 74) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 83) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 66) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 69) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 72) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 65) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 86) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 73) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 79) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 82) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 83) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 61) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 80) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 65) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 83) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 83) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 32) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 104) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 116) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 116) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 112) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 95) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 100) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 97) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 116) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 101) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 61) + (z35 & 0) in
  (37) + (z36 & 0);

effect(mmap)
fn lit_prio(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 112) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 105) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 114) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 105) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 121) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 61) + (z8 & 0) in
  (10) + (z9 & 0);

effect(mmap)
fn lit_tssm(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 115) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 109) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 111) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 107) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 101) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 61) + (z8 & 0) in
  (10) + (z9 & 0);

effect(mmap)
fn lit_beh(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 98) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 101) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 104) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 97) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 118) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 105) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 111) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 61) + (z8 & 0) in
  (10) + (z9 & 0);

effect(mmap)
fn lit_files(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 102) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 105) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 108) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 115) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 61) + (z5 & 0) in
  (7) + (z6 & 0);

effect(mmap)
fn lit_elap(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 47) in
  let z1 = buf_set_byte(b, off + 1, 52) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 32) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 108) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 112) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 115) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 101) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 100) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 109) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 115) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 61) + (z12 & 0) in
  (14) + (z13 & 0);

effect(mmap)
fn lit_st_end(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 110) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 102) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 111) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 108) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 108) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 111) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 119) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 61) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 48) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 52) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 48) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 48) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 48) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 48) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 48) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 32) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 122) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 101) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 114) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 111) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 95) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 108) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 105) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 98) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 99) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 61) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 49) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 10) + (z30 & 0) in
  (32) + (z31 & 0);

effect(mmap)
fn lit_va_end(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 110) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 102) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 111) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 108) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 108) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 111) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 119) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 61) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 48) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 52) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 48) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 48) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 48) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 48) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 48) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 32) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 101) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 110) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 118) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 61) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 101) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 109) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 112) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 116) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 121) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 32) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 122) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 101) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 114) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 111) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 95) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 108) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 105) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 98) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 99) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 61) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 49) + (z39 & 0) in
  let z41 = buf_set_byte(b, off + 41, 32) + (z40 & 0) in
  let z42 = buf_set_byte(b, off + 42, 122) + (z41 & 0) in
  let z43 = buf_set_byte(b, off + 43, 101) + (z42 & 0) in
  let z44 = buf_set_byte(b, off + 44, 114) + (z43 & 0) in
  let z45 = buf_set_byte(b, off + 45, 111) + (z44 & 0) in
  let z46 = buf_set_byte(b, off + 46, 95) + (z45 & 0) in
  let z47 = buf_set_byte(b, off + 47, 110) + (z46 & 0) in
  let z48 = buf_set_byte(b, off + 48, 111) + (z47 & 0) in
  let z49 = buf_set_byte(b, off + 49, 100) + (z48 & 0) in
  let z50 = buf_set_byte(b, off + 50, 101) + (z49 & 0) in
  let z51 = buf_set_byte(b, off + 51, 61) + (z50 & 0) in
  let z52 = buf_set_byte(b, off + 52, 49) + (z51 & 0) in
  let z53 = buf_set_byte(b, off + 53, 10) + (z52 & 0) in
  (54) + (z53 & 0);

effect(mmap)
fn lit_m_phd(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 112) in
  let z1 = buf_set_byte(b, off + 1, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 45) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 104) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 116) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 112) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 45) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 100) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 116) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  (15) + (z14 & 0);

effect(mmap)
fn lit_m_ra(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 114) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 116) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 114) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 121) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 45) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 102) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 116) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 114) + (z9 & 0) in
  (11) + (z10 & 0);

effect(mmap)
fn lit_m_st(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 45) in
  let z1 = buf_set_byte(b, off + 1, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 108) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 102) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 116) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 115) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  (10) + (z9 & 0);

effect(mmap)
fn lit_m_va(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 118) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 105) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 102) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 121) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 45) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 97) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 108) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 108) + (z8 & 0) in
  (10) + (z9 & 0);

effect(mmap)
fn init_pool_c0(b:int) -> int =
  let z0 = buf_set_byte(b, 20000, 74) in
  let z1 = buf_set_byte(b, 20001, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20002, 110) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20003, 0) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20004, 70) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20005, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20006, 98) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20007, 0) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20008, 77) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20009, 97) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20010, 114) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20011, 0) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20012, 65) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20013, 112) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20014, 114) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20015, 0) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20016, 77) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20017, 97) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20018, 121) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20019, 0) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20020, 74) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20021, 117) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20022, 110) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20023, 0) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c24(b:int) -> int =
  let z0 = buf_set_byte(b, 20024, 74) in
  let z1 = buf_set_byte(b, 20025, 117) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20026, 108) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20027, 0) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20028, 65) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20029, 117) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20030, 103) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20031, 0) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20032, 83) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20033, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20034, 112) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20035, 0) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20036, 79) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20037, 99) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20038, 116) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20039, 0) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20040, 78) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20041, 111) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20042, 118) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20043, 0) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20044, 68) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20045, 101) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20046, 99) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20047, 0) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c48(b:int) -> int =
  let z0 = buf_set_byte(b, 20048, 83) in
  let z1 = buf_set_byte(b, 20049, 117) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20050, 110) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20051, 0) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20052, 77) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20053, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20054, 110) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20055, 0) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20056, 84) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20057, 117) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20058, 101) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20059, 0) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20060, 87) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20061, 101) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20062, 100) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20063, 0) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20064, 84) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20065, 104) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20066, 117) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20067, 0) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20068, 70) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20069, 114) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20070, 105) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20071, 0) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c72(b:int) -> int =
  let z0 = buf_set_byte(b, 20072, 83) in
  let z1 = buf_set_byte(b, 20073, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20074, 116) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20075, 0) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20076, 83) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20077, 117) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20078, 110) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20079, 100) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20080, 97) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20081, 121) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20082, 0) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20083, 77) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20084, 111) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20085, 110) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20086, 100) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20087, 97) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20088, 121) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20089, 0) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20090, 84) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20091, 117) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20092, 101) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20093, 115) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20094, 100) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20095, 97) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c96(b:int) -> int =
  let z0 = buf_set_byte(b, 20096, 121) in
  let z1 = buf_set_byte(b, 20097, 0) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20098, 87) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20099, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20100, 100) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20101, 110) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20102, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20103, 115) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20104, 100) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20105, 97) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20106, 121) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20107, 0) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20108, 84) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20109, 104) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20110, 117) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20111, 114) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20112, 115) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20113, 100) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20114, 97) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20115, 121) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20116, 0) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20117, 70) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20118, 114) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20119, 105) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c120(b:int) -> int =
  let z0 = buf_set_byte(b, 20120, 100) in
  let z1 = buf_set_byte(b, 20121, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20122, 121) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20123, 0) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20124, 83) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20125, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20126, 116) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20127, 117) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20128, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20129, 100) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20130, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20131, 121) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20132, 0) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20133, 32) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20134, 71) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20135, 77) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20136, 84) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20137, 0) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20138, 0) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20139, 120) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20140, 0) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20141, 83) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20142, 117) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20143, 110) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c144(b:int) -> int =
  let z0 = buf_set_byte(b, 20144, 44) in
  let z1 = buf_set_byte(b, 20145, 32) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20146, 48) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20147, 54) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20148, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20149, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20150, 111) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20151, 118) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20152, 32) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20153, 49) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20154, 57) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20155, 57) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20156, 52) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20157, 32) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20158, 48) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20159, 56) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20160, 58) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20161, 52) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20162, 57) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20163, 58) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20164, 51) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20165, 55) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20166, 32) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20167, 85) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c168(b:int) -> int =
  let z0 = buf_set_byte(b, 20168, 84) in
  let z1 = buf_set_byte(b, 20169, 67) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20170, 0) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20171, 83) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20172, 117) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20173, 110) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20174, 44) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20175, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20176, 48) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20177, 54) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20178, 32) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20179, 110) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20180, 111) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20181, 118) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20182, 32) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20183, 49) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20184, 57) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20185, 57) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20186, 52) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20187, 32) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20188, 48) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20189, 56) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20190, 58) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20191, 52) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c192(b:int) -> int =
  let z0 = buf_set_byte(b, 20192, 57) in
  let z1 = buf_set_byte(b, 20193, 58) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20194, 51) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20195, 55) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20196, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20197, 71) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20198, 77) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20199, 84) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20200, 0) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20201, 115) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20202, 117) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20203, 110) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20204, 44) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20205, 32) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20206, 48) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20207, 54) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20208, 32) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20209, 78) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20210, 111) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20211, 118) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20212, 32) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20213, 49) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20214, 57) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20215, 57) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c216(b:int) -> int =
  let z0 = buf_set_byte(b, 20216, 52) in
  let z1 = buf_set_byte(b, 20217, 32) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20218, 48) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20219, 56) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20220, 58) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20221, 52) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20222, 57) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20223, 58) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20224, 51) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20225, 55) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20226, 32) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20227, 71) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20228, 77) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20229, 84) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20230, 0) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20231, 83) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20232, 117) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20233, 110) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20234, 44) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20235, 32) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20236, 54) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20237, 32) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20238, 78) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20239, 111) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c240(b:int) -> int =
  let z0 = buf_set_byte(b, 20240, 118) in
  let z1 = buf_set_byte(b, 20241, 32) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20242, 49) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20243, 57) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20244, 57) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20245, 52) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20246, 32) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20247, 48) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20248, 56) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20249, 58) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20250, 52) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20251, 57) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20252, 58) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20253, 51) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20254, 55) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20255, 32) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20256, 71) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20257, 77) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20258, 84) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20259, 0) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20260, 83) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20261, 117) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20262, 110) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20263, 44) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c264(b:int) -> int =
  let z0 = buf_set_byte(b, 20264, 32) in
  let z1 = buf_set_byte(b, 20265, 48) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20266, 54) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20267, 32) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20268, 78) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20269, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20270, 118) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20271, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20272, 49) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20273, 57) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20274, 57) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20275, 52) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20276, 32) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20277, 48) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20278, 56) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20279, 58) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20280, 52) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20281, 57) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20282, 58) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20283, 51) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20284, 55) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20285, 32) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20286, 71) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20287, 77) + (z22 & 0) in
  (0) + (z23 & 0);

