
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

effect(mmap)
fn init_pool_c288(b:int) -> int =
  let z0 = buf_set_byte(b, 20288, 84) in
  let z1 = buf_set_byte(b, 20289, 32) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20290, 0) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20291, 77) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20292, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20293, 110) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20294, 44) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20295, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20296, 48) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20297, 54) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20298, 32) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20299, 78) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20300, 111) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20301, 118) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20302, 32) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20303, 49) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20304, 57) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20305, 57) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20306, 52) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20307, 32) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20308, 48) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20309, 56) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20310, 58) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20311, 52) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c312(b:int) -> int =
  let z0 = buf_set_byte(b, 20312, 57) in
  let z1 = buf_set_byte(b, 20313, 58) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20314, 51) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20315, 55) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20316, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20317, 71) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20318, 77) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20319, 84) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20320, 0) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20321, 83) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20322, 117) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20323, 110) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20324, 44) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20325, 32) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20326, 51) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20327, 49) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20328, 32) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20329, 70) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20330, 101) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20331, 98) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20332, 32) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20333, 49) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20334, 57) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20335, 57) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c336(b:int) -> int =
  let z0 = buf_set_byte(b, 20336, 52) in
  let z1 = buf_set_byte(b, 20337, 32) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20338, 48) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20339, 56) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20340, 58) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20341, 52) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20342, 57) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20343, 58) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20344, 51) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20345, 55) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20346, 32) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20347, 71) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20348, 77) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20349, 84) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20350, 0) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20351, 83) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20352, 117) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20353, 110) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20354, 44) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20355, 32) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20356, 48) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20357, 54) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20358, 32) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20359, 78) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c360(b:int) -> int =
  let z0 = buf_set_byte(b, 20360, 111) in
  let z1 = buf_set_byte(b, 20361, 118) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20362, 32) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20363, 49) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20364, 57) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20365, 57) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20366, 52) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20367, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20368, 50) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20369, 52) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20370, 58) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20371, 52) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20372, 57) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20373, 58) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20374, 51) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20375, 55) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20376, 32) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20377, 71) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20378, 77) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20379, 84) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20380, 0) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20381, 83) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20382, 117) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20383, 110) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c384(b:int) -> int =
  let z0 = buf_set_byte(b, 20384, 44) in
  let z1 = buf_set_byte(b, 20385, 32) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20386, 48) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20387, 54) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20388, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20389, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20390, 111) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20391, 118) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20392, 32) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20393, 49) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20394, 57) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20395, 57) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20396, 52) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20397, 32) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20398, 48) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20399, 56) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20400, 58) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20401, 54) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20402, 48) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20403, 58) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20404, 51) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20405, 55) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20406, 32) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20407, 71) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c408(b:int) -> int =
  let z0 = buf_set_byte(b, 20408, 77) in
  let z1 = buf_set_byte(b, 20409, 84) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20410, 0) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20411, 83) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20412, 117) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20413, 110) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20414, 44) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20415, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20416, 48) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20417, 54) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20418, 32) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20419, 78) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20420, 111) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20421, 118) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20422, 32) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20423, 49) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20424, 57) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20425, 57) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20426, 52) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20427, 32) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20428, 48) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20429, 56) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20430, 58) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20431, 52) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c432(b:int) -> int =
  let z0 = buf_set_byte(b, 20432, 57) in
  let z1 = buf_set_byte(b, 20433, 58) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20434, 54) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20435, 48) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20436, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20437, 71) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20438, 77) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20439, 84) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20440, 0) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20441, 83) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20442, 117) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20443, 110) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20444, 100) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20445, 97) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20446, 120) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20447, 44) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20448, 32) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20449, 48) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20450, 54) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20451, 45) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20452, 78) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20453, 111) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20454, 118) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20455, 45) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c456(b:int) -> int =
  let z0 = buf_set_byte(b, 20456, 57) in
  let z1 = buf_set_byte(b, 20457, 52) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20458, 32) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20459, 48) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20460, 56) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20461, 58) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20462, 52) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20463, 57) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20464, 58) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20465, 51) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20466, 55) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20467, 32) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20468, 71) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20469, 77) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20470, 84) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20471, 0) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20472, 83) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20473, 117) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20474, 110) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20475, 100) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20476, 97) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20477, 121) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20478, 44) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20479, 32) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c480(b:int) -> int =
  let z0 = buf_set_byte(b, 20480, 48) in
  let z1 = buf_set_byte(b, 20481, 54) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20482, 45) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20483, 78) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20484, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20485, 118) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20486, 45) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20487, 57) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20488, 52) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20489, 32) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20490, 48) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20491, 56) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20492, 58) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20493, 52) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20494, 57) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20495, 58) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20496, 51) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20497, 55) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20498, 32) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20499, 71) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20500, 77) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20501, 84) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20502, 120) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20503, 0) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c504(b:int) -> int =
  let z0 = buf_set_byte(b, 20504, 83) in
  let z1 = buf_set_byte(b, 20505, 117) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20506, 110) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20507, 32) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20508, 78) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20509, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20510, 118) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20511, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20512, 32) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20513, 54) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20514, 32) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20515, 48) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20516, 56) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20517, 58) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20518, 52) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20519, 57) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20520, 58) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20521, 51) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20522, 55) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20523, 32) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20524, 49) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20525, 57) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20526, 57) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20527, 52) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c528(b:int) -> int =
  let z0 = buf_set_byte(b, 20528, 120) in
  let z1 = buf_set_byte(b, 20529, 0) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20530, 83) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20531, 117) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20532, 110) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20533, 32) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20534, 78) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20535, 111) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20536, 118) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20537, 32) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20538, 48) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20539, 54) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20540, 32) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20541, 48) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20542, 56) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20543, 58) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20544, 52) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20545, 57) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20546, 58) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20547, 51) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20548, 55) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20549, 32) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20550, 49) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20551, 57) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c552(b:int) -> int =
  let z0 = buf_set_byte(b, 20552, 57) in
  let z1 = buf_set_byte(b, 20553, 52) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20554, 10) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20555, 0) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20556, 83) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20557, 117) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20558, 110) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20559, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20560, 78) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20561, 111) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20562, 118) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20563, 32) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20564, 32) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20565, 120) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20566, 32) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20567, 48) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20568, 56) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20569, 58) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20570, 52) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20571, 57) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20572, 58) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20573, 51) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20574, 55) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20575, 32) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c576(b:int) -> int =
  let z0 = buf_set_byte(b, 20576, 49) in
  let z1 = buf_set_byte(b, 20577, 57) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20578, 57) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20579, 52) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20580, 0) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20581, 83) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20582, 117) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20583, 110) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20584, 44) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20585, 32) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20586, 48) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20587, 54) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20588, 32) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20589, 78) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20590, 195) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20591, 182) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20592, 118) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20593, 32) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20594, 49) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20595, 57) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20596, 57) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20597, 52) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20598, 32) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20599, 48) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c600(b:int) -> int =
  let z0 = buf_set_byte(b, 20600, 56) in
  let z1 = buf_set_byte(b, 20601, 58) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20602, 52) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20603, 57) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20604, 58) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20605, 51) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20606, 55) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20607, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20608, 71) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20609, 77) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20610, 84) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20611, 0) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20612, 83) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20613, 117) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20614, 110) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20615, 44) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20616, 32) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20617, 48) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20618, 54) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20619, 32) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20620, 78) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20621, 111) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20622, 118) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20623, 32) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c624(b:int) -> int =
  let z0 = buf_set_byte(b, 20624, 49) in
  let z1 = buf_set_byte(b, 20625, 57) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20626, 57) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20627, 52) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20628, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20629, 48) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20630, 56) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20631, 58) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20632, 52) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20633, 57) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20634, 58) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20635, 51) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20636, 55) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20637, 32) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20638, 71) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20639, 0) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20640, 84) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20641, 0) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20642, 83) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20643, 117) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20644, 110) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20645, 44) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20646, 32) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20647, 51) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c648(b:int) -> int =
  let z0 = buf_set_byte(b, 20648, 49) in
  let z1 = buf_set_byte(b, 20649, 32) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20650, 68) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20651, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20652, 99) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20653, 32) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20654, 49) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20655, 56) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20656, 57) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20657, 57) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20658, 32) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20659, 48) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20660, 48) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20661, 58) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20662, 48) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20663, 48) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20664, 58) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20665, 48) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20666, 48) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20667, 32) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20668, 71) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20669, 77) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20670, 84) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20671, 0) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c672(b:int) -> int =
  let z0 = buf_set_byte(b, 20672, 48) in
  let z1 = buf_set_byte(b, 20673, 0) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20674, 49) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20675, 0) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20676, 48) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20677, 48) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20678, 48) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20679, 48) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20680, 48) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20681, 48) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20682, 52) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20683, 50) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20684, 0) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20685, 57) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20686, 57) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20687, 0) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20688, 50) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20689, 49) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20690, 52) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20691, 55) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20692, 52) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20693, 56) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20694, 51) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20695, 0) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c696(b:int) -> int =
  let z0 = buf_set_byte(b, 20696, 50) in
  let z1 = buf_set_byte(b, 20697, 49) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20698, 52) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20699, 55) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20700, 52) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20701, 56) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20702, 52) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20703, 0) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20704, 49) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20705, 120) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20706, 0) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20707, 49) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20708, 46) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20709, 53) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20710, 0) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20711, 48) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20712, 120) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20713, 49) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20714, 48) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20715, 0) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20716, 43) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20717, 50) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20718, 0) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20719, 50) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c720(b:int) -> int =
  let z0 = buf_set_byte(b, 20720, 0) in
  let z1 = buf_set_byte(b, 20721, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20722, 117) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20723, 110) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20724, 44) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20725, 32) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20726, 50) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20727, 48) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20728, 32) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20729, 68) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20730, 101) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20731, 99) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20732, 32) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20733, 50) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20734, 48) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20735, 50) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20736, 54) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20737, 32) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20738, 49) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20739, 50) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20740, 58) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20741, 51) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20742, 53) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20743, 58) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c744(b:int) -> int =
  let z0 = buf_set_byte(b, 20744, 48) in
  let z1 = buf_set_byte(b, 20745, 49) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20746, 32) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20747, 71) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20748, 77) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20749, 84) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20750, 0) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20751, 83) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20752, 117) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20753, 110) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20754, 100) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20755, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20756, 121) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20757, 44) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20758, 32) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20759, 50) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20760, 48) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20761, 45) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20762, 68) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20763, 101) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20764, 99) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20765, 45) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20766, 50) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20767, 54) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c768(b:int) -> int =
  let z0 = buf_set_byte(b, 20768, 32) in
  let z1 = buf_set_byte(b, 20769, 49) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20770, 50) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20771, 58) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20772, 51) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20773, 53) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20774, 58) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20775, 48) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20776, 49) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20777, 32) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20778, 71) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20779, 77) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20780, 84) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20781, 0) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20782, 83) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20783, 117) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20784, 110) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20785, 32) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20786, 68) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20787, 101) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20788, 99) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20789, 32) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20790, 50) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20791, 48) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c792(b:int) -> int =
  let z0 = buf_set_byte(b, 20792, 32) in
  let z1 = buf_set_byte(b, 20793, 49) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20794, 50) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20795, 58) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20796, 51) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20797, 53) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20798, 58) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20799, 48) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20800, 49) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20801, 32) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20802, 50) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20803, 48) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20804, 50) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20805, 54) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20806, 0) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20807, 83) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20808, 117) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20809, 110) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20810, 44) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20811, 32) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20812, 50) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20813, 48) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20814, 32) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20815, 68) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c816(b:int) -> int =
  let z0 = buf_set_byte(b, 20816, 101) in
  let z1 = buf_set_byte(b, 20817, 99) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20818, 32) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20819, 50) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20820, 48) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20821, 50) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20822, 54) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20823, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20824, 49) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20825, 50) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20826, 58) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20827, 51) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20828, 52) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20829, 58) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20830, 53) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20831, 49) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20832, 32) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20833, 71) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20834, 77) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20835, 84) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20836, 0) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20837, 83) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20838, 117) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20839, 110) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c840(b:int) -> int =
  let z0 = buf_set_byte(b, 20840, 100) in
  let z1 = buf_set_byte(b, 20841, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20842, 121) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20843, 44) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20844, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20845, 50) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20846, 48) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20847, 45) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20848, 68) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20849, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20850, 99) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20851, 45) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20852, 50) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20853, 54) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20854, 32) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20855, 49) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20856, 50) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20857, 58) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20858, 51) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20859, 52) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20860, 58) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20861, 53) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20862, 49) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20863, 32) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c864(b:int) -> int =
  let z0 = buf_set_byte(b, 20864, 71) in
  let z1 = buf_set_byte(b, 20865, 77) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20866, 84) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20867, 0) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20868, 83) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20869, 117) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20870, 110) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20871, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20872, 68) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20873, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20874, 99) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20875, 32) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20876, 50) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20877, 48) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20878, 32) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20879, 49) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20880, 50) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20881, 58) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20882, 51) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20883, 52) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20884, 58) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20885, 53) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20886, 49) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20887, 32) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c888(b:int) -> int =
  let z0 = buf_set_byte(b, 20888, 50) in
  let z1 = buf_set_byte(b, 20889, 48) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20890, 50) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20891, 54) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20892, 0) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20893, 83) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20894, 117) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20895, 110) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20896, 44) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20897, 32) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20898, 50) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20899, 48) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20900, 32) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20901, 68) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20902, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20903, 99) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20904, 32) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20905, 50) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20906, 48) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20907, 50) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20908, 54) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20909, 32) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20910, 49) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20911, 50) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c912(b:int) -> int =
  let z0 = buf_set_byte(b, 20912, 58) in
  let z1 = buf_set_byte(b, 20913, 51) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20914, 54) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20915, 58) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20916, 51) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20917, 54) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20918, 32) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20919, 71) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20920, 77) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20921, 84) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20922, 0) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20923, 83) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20924, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20925, 116) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20926, 44) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20927, 32) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20928, 51) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20929, 49) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20930, 32) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20931, 68) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20932, 101) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20933, 99) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20934, 32) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20935, 50) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c936(b:int) -> int =
  let z0 = buf_set_byte(b, 20936, 48) in
  let z1 = buf_set_byte(b, 20937, 49) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20938, 54) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20939, 32) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20940, 50) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20941, 51) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20942, 58) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20943, 53) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20944, 57) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20945, 58) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20946, 54) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20947, 48) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20948, 32) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20949, 71) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20950, 77) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20951, 84) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20952, 0) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20953, 83) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20954, 117) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20955, 110) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20956, 100) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20957, 97) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20958, 121) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20959, 44) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c960(b:int) -> int =
  let z0 = buf_set_byte(b, 20960, 32) in
  let z1 = buf_set_byte(b, 20961, 50) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20962, 48) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20963, 45) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20964, 68) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20965, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20966, 99) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20967, 45) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20968, 55) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20969, 54) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20970, 32) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20971, 49) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20972, 50) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20973, 58) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20974, 51) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20975, 52) + (z14 & 0) in
  let z16 = buf_set_byte(b, 20976, 58) + (z15 & 0) in
  let z17 = buf_set_byte(b, 20977, 53) + (z16 & 0) in
  let z18 = buf_set_byte(b, 20978, 54) + (z17 & 0) in
  let z19 = buf_set_byte(b, 20979, 32) + (z18 & 0) in
  let z20 = buf_set_byte(b, 20980, 71) + (z19 & 0) in
  let z21 = buf_set_byte(b, 20981, 77) + (z20 & 0) in
  let z22 = buf_set_byte(b, 20982, 84) + (z21 & 0) in
  let z23 = buf_set_byte(b, 20983, 0) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c984(b:int) -> int =
  let z0 = buf_set_byte(b, 20984, 77) in
  let z1 = buf_set_byte(b, 20985, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, 20986, 110) + (z1 & 0) in
  let z3 = buf_set_byte(b, 20987, 100) + (z2 & 0) in
  let z4 = buf_set_byte(b, 20988, 97) + (z3 & 0) in
  let z5 = buf_set_byte(b, 20989, 121) + (z4 & 0) in
  let z6 = buf_set_byte(b, 20990, 44) + (z5 & 0) in
  let z7 = buf_set_byte(b, 20991, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, 20992, 50) + (z7 & 0) in
  let z9 = buf_set_byte(b, 20993, 48) + (z8 & 0) in
  let z10 = buf_set_byte(b, 20994, 45) + (z9 & 0) in
  let z11 = buf_set_byte(b, 20995, 68) + (z10 & 0) in
  let z12 = buf_set_byte(b, 20996, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, 20997, 99) + (z12 & 0) in
  let z14 = buf_set_byte(b, 20998, 45) + (z13 & 0) in
  let z15 = buf_set_byte(b, 20999, 55) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21000, 54) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21001, 32) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21002, 49) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21003, 50) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21004, 58) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21005, 51) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21006, 52) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21007, 58) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1008(b:int) -> int =
  let z0 = buf_set_byte(b, 21008, 53) in
  let z1 = buf_set_byte(b, 21009, 55) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21010, 32) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21011, 71) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21012, 77) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21013, 84) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21014, 0) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21015, 84) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21016, 117) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21017, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21018, 115) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21019, 100) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21020, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21021, 121) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21022, 44) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21023, 32) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21024, 50) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21025, 49) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21026, 45) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21027, 68) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21028, 101) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21029, 99) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21030, 45) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21031, 55) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1032(b:int) -> int =
  let z0 = buf_set_byte(b, 21032, 54) in
  let z1 = buf_set_byte(b, 21033, 32) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21034, 48) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21035, 48) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21036, 58) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21037, 48) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21038, 48) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21039, 58) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21040, 48) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21041, 48) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21042, 32) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21043, 71) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21044, 77) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21045, 84) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21046, 0) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21047, 70) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21048, 114) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21049, 105) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21050, 100) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21051, 97) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21052, 121) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21053, 44) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21054, 32) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21055, 48) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1056(b:int) -> int =
  let z0 = buf_set_byte(b, 21056, 49) in
  let z1 = buf_set_byte(b, 21057, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21058, 74) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21059, 97) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21060, 110) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21061, 45) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21062, 55) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21063, 55) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21064, 32) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21065, 48) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21066, 48) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21067, 58) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21068, 48) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21069, 48) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21070, 58) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21071, 48) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21072, 48) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21073, 32) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21074, 71) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21075, 77) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21076, 84) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21077, 0) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21078, 84) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21079, 104) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1080(b:int) -> int =
  let z0 = buf_set_byte(b, 21080, 117) in
  let z1 = buf_set_byte(b, 21081, 114) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21082, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21083, 100) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21084, 97) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21085, 121) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21086, 44) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21087, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21088, 48) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21089, 49) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21090, 45) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21091, 74) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21092, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21093, 110) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21094, 45) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21095, 57) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21096, 57) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21097, 32) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21098, 48) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21099, 48) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21100, 58) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21101, 48) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21102, 48) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21103, 58) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1104(b:int) -> int =
  let z0 = buf_set_byte(b, 21104, 48) in
  let z1 = buf_set_byte(b, 21105, 48) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21106, 32) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21107, 71) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21108, 77) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21109, 84) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21110, 0) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21111, 83) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21112, 97) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21113, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21114, 117) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21115, 114) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21116, 100) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21117, 97) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21118, 121) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21119, 44) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21120, 32) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21121, 48) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21122, 49) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21123, 45) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21124, 74) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21125, 97) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21126, 110) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21127, 45) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1128(b:int) -> int =
  let z0 = buf_set_byte(b, 21128, 48) in
  let z1 = buf_set_byte(b, 21129, 48) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21130, 32) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21131, 48) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21132, 48) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21133, 58) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21134, 48) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21135, 48) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21136, 58) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21137, 48) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21138, 48) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21139, 32) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21140, 71) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21141, 77) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21142, 84) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21143, 0) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21144, 70) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21145, 114) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21146, 105) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21147, 100) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21148, 97) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21149, 121) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21150, 44) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21151, 32) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1152(b:int) -> int =
  let z0 = buf_set_byte(b, 21152, 48) in
  let z1 = buf_set_byte(b, 21153, 49) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21154, 45) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21155, 74) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21156, 97) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21157, 110) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21158, 45) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21159, 48) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21160, 48) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21161, 32) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21162, 48) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21163, 48) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21164, 58) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21165, 48) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21166, 48) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21167, 58) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21168, 48) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21169, 48) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21170, 32) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21171, 71) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21172, 77) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21173, 84) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21174, 0) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21175, 116) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1176(b:int) -> int =
  let z0 = buf_set_byte(b, 21176, 101) in
  let z1 = buf_set_byte(b, 21177, 115) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21178, 116) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21179, 47) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21180, 102) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21181, 105) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21182, 120) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21183, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21184, 117) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21185, 114) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21186, 101) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21187, 115) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21188, 47) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21189, 110) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21190, 97) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21191, 116) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21192, 105) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21193, 118) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21194, 101) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21195, 45) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21196, 104) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21197, 116) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21198, 116) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21199, 112) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1200(b:int) -> int =
  let z0 = buf_set_byte(b, 21200, 45) in
  let z1 = buf_set_byte(b, 21201, 100) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21202, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21203, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21204, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21205, 46) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21206, 109) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21207, 106) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21208, 115) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21209, 0) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21210, 116) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21211, 101) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21212, 115) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21213, 116) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21214, 47) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21215, 116) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21216, 101) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21217, 115) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21218, 116) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21219, 45) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21220, 112) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21221, 114) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21222, 105) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21223, 111) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1224(b:int) -> int =
  let z0 = buf_set_byte(b, 21224, 114) in
  let z1 = buf_set_byte(b, 21225, 105) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21226, 116) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21227, 121) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21228, 46) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21229, 116) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21230, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21231, 115) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21232, 116) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21233, 46) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21234, 109) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21235, 106) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21236, 115) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21237, 0) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21238, 116) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21239, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21240, 115) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21241, 116) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21242, 47) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21243, 122) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21244, 101) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21245, 114) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21246, 111) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21247, 45) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1248(b:int) -> int =
  let z0 = buf_set_byte(b, 21248, 100) in
  let z1 = buf_set_byte(b, 21249, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21250, 112) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21251, 45) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21252, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21253, 115) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21254, 45) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21255, 109) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21256, 105) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21257, 103) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21258, 114) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21259, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21260, 116) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21261, 105) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21262, 111) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21263, 110) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21264, 45) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21265, 115) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21266, 109) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21267, 111) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21268, 107) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21269, 101) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21270, 46) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21271, 116) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1272(b:int) -> int =
  let z0 = buf_set_byte(b, 21272, 101) in
  let z1 = buf_set_byte(b, 21273, 115) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21274, 116) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21275, 46) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21276, 109) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21277, 106) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21278, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21279, 0) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21280, 116) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21281, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21282, 115) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21283, 116) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21284, 47) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21285, 98) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21286, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21287, 104) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21288, 97) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21289, 118) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21290, 105) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21291, 111) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21292, 114) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21293, 46) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21294, 116) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21295, 101) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1296(b:int) -> int =
  let z0 = buf_set_byte(b, 21296, 115) in
  let z1 = buf_set_byte(b, 21297, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21298, 46) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21299, 109) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21300, 106) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21301, 115) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21302, 0) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21303, 97) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21304, 0) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21305, 98) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21306, 0) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21307, 99) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21308, 0) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21309, 100) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21310, 0) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21311, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21312, 0) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21313, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21314, 0) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21315, 97) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21316, 112) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21317, 112) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21318, 46) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21319, 112) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1320(b:int) -> int =
  let z0 = buf_set_byte(b, 21320, 121) in
  let z1 = buf_set_byte(b, 21321, 0) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21322, 111) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21323, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21324, 104) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21325, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21326, 114) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21327, 46) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21328, 116) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21329, 115) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21330, 0) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21331, 100) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21332, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21333, 108) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21334, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21335, 116) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21336, 101) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21337, 100) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21338, 46) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21339, 112) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21340, 121) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21341, 0) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21342, 97) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21343, 98) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1344(b:int) -> int =
  let z0 = buf_set_byte(b, 21344, 115) in
  let z1 = buf_set_byte(b, 21345, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21346, 110) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21347, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21348, 46) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21349, 112) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21350, 121) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21351, 0) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21352, 99) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21353, 104) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21354, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21355, 110) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21356, 103) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21357, 101) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21358, 100) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21359, 0) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21360, 115) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21361, 105) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21362, 98) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21363, 108) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21364, 105) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21365, 110) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21366, 103) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21367, 0) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1368(b:int) -> int =
  let z0 = buf_set_byte(b, 21368, 105) in
  let z1 = buf_set_byte(b, 21369, 110) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21370, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21371, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21372, 112) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21373, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21374, 110) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21375, 100) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21376, 101) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21377, 110) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21378, 116) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21379, 0) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21380, 111) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21381, 108) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21382, 100) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21383, 0) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21384, 100) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21385, 117) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21386, 112) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21387, 108) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21388, 105) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21389, 99) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21390, 97) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21391, 116) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1392(b:int) -> int =
  let z0 = buf_set_byte(b, 21392, 101) in
  let z1 = buf_set_byte(b, 21393, 0) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21394, 110) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21395, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21396, 119) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21397, 0) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21398, 100) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21399, 105) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21400, 102) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21401, 102) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21402, 101) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21403, 114) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21404, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21405, 110) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21406, 116) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21407, 0) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21408, 111) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21409, 116) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21410, 104) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21411, 101) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21412, 114) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21413, 0) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21414, 102) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21415, 105) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1416(b:int) -> int =
  let z0 = buf_set_byte(b, 21416, 108) in
  let z1 = buf_set_byte(b, 21417, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21418, 0) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21419, 100) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21420, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21421, 108) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21422, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21423, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21424, 101) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21425, 100) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21426, 0) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21427, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21428, 109) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21429, 98) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21430, 105) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21431, 103) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21432, 117) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21433, 111) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21434, 117) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21435, 115) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21436, 0) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21437, 117) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21438, 110) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21439, 98) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1440(b:int) -> int =
  let z0 = buf_set_byte(b, 21440, 111) in
  let z1 = buf_set_byte(b, 21441, 117) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21442, 110) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21443, 100) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21444, 0) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21445, 109) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21446, 105) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21447, 115) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21448, 115) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21449, 105) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21450, 110) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21451, 103) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21452, 0) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21453, 114) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21454, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21455, 109) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21456, 111) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21457, 118) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21458, 101) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21459, 100) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21460, 0) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21461, 109) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21462, 111) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21463, 118) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1464(b:int) -> int =
  let z0 = buf_set_byte(b, 21464, 101) in
  let z1 = buf_set_byte(b, 21465, 100) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21466, 0) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21467, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21468, 120) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21469, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21470, 99) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21471, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21472, 0) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21473, 97) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21474, 100) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21475, 100) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21476, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21477, 100) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21478, 0) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21479, 115) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21480, 97) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21481, 109) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21482, 101) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21483, 0) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21484, 98) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21485, 97) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21486, 100) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21487, 0) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1488(b:int) -> int =
  let z0 = buf_set_byte(b, 21488, 97) in
  let z1 = buf_set_byte(b, 21489, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21490, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21491, 97) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21492, 97) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21493, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21494, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21495, 97) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21496, 97) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21497, 97) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21498, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21499, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21500, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21501, 97) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21502, 97) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21503, 97) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21504, 97) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21505, 97) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21506, 97) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21507, 97) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21508, 97) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21509, 97) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21510, 97) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21511, 97) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1512(b:int) -> int =
  let z0 = buf_set_byte(b, 21512, 97) in
  let z1 = buf_set_byte(b, 21513, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21514, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21515, 97) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21516, 97) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21517, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21518, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21519, 97) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21520, 97) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21521, 97) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21522, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21523, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21524, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21525, 97) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21526, 97) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21527, 97) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21528, 97) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21529, 97) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21530, 97) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21531, 97) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21532, 97) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21533, 97) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21534, 97) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21535, 97) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1536(b:int) -> int =
  let z0 = buf_set_byte(b, 21536, 97) in
  let z1 = buf_set_byte(b, 21537, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21538, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21539, 97) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21540, 97) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21541, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21542, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21543, 97) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21544, 97) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21545, 97) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21546, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21547, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21548, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21549, 97) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21550, 97) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21551, 97) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21552, 0) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21553, 98) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21554, 98) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21555, 98) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21556, 98) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21557, 98) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21558, 98) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21559, 98) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1560(b:int) -> int =
  let z0 = buf_set_byte(b, 21560, 98) in
  let z1 = buf_set_byte(b, 21561, 98) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21562, 98) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21563, 98) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21564, 98) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21565, 98) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21566, 98) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21567, 98) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21568, 98) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21569, 98) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21570, 98) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21571, 98) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21572, 98) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21573, 98) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21574, 98) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21575, 98) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21576, 98) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21577, 98) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21578, 98) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21579, 98) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21580, 98) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21581, 98) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21582, 98) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21583, 98) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1584(b:int) -> int =
  let z0 = buf_set_byte(b, 21584, 98) in
  let z1 = buf_set_byte(b, 21585, 98) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21586, 98) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21587, 98) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21588, 98) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21589, 98) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21590, 98) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21591, 98) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21592, 98) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21593, 98) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21594, 98) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21595, 98) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21596, 98) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21597, 98) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21598, 98) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21599, 98) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21600, 98) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21601, 98) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21602, 98) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21603, 98) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21604, 98) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21605, 98) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21606, 98) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21607, 98) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1608(b:int) -> int =
  let z0 = buf_set_byte(b, 21608, 98) in
  let z1 = buf_set_byte(b, 21609, 98) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21610, 98) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21611, 98) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21612, 98) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21613, 98) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21614, 98) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21615, 98) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21616, 98) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21617, 0) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21618, 48) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21619, 48) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21620, 48) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21621, 48) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21622, 48) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21623, 48) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21624, 48) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21625, 48) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21626, 48) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21627, 48) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21628, 48) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21629, 48) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21630, 48) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21631, 48) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1632(b:int) -> int =
  let z0 = buf_set_byte(b, 21632, 48) in
  let z1 = buf_set_byte(b, 21633, 48) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21634, 48) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21635, 48) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21636, 48) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21637, 48) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21638, 48) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21639, 48) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21640, 48) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21641, 48) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21642, 48) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21643, 48) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21644, 48) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21645, 48) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21646, 48) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21647, 48) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21648, 48) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21649, 48) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21650, 48) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21651, 48) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21652, 48) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21653, 48) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21654, 48) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21655, 48) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1656(b:int) -> int =
  let z0 = buf_set_byte(b, 21656, 48) in
  let z1 = buf_set_byte(b, 21657, 48) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21658, 48) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21659, 48) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21660, 48) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21661, 48) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21662, 48) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21663, 48) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21664, 48) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21665, 48) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21666, 48) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21667, 48) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21668, 48) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21669, 48) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21670, 48) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21671, 48) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21672, 48) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21673, 48) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21674, 48) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21675, 48) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21676, 48) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21677, 48) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21678, 48) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21679, 48) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1680(b:int) -> int =
  let z0 = buf_set_byte(b, 21680, 48) in
  let z1 = buf_set_byte(b, 21681, 48) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21682, 0) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21683, 100) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21684, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21685, 98) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21686, 105) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21687, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21688, 45) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21689, 112) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21690, 111) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21691, 115) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21692, 105) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21693, 116) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21694, 105) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21695, 118) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21696, 101) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21697, 0) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21698, 112) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21699, 114) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21700, 101) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21701, 118) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21702, 105) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21703, 101) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1704(b:int) -> int =
  let z0 = buf_set_byte(b, 21704, 119) in
  let z1 = buf_set_byte(b, 21705, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21706, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21707, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21708, 102) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21709, 108) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21710, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, 21711, 99) + (z6 & 0) in
  let z8 = buf_set_byte(b, 21712, 116) + (z7 & 0) in
  let z9 = buf_set_byte(b, 21713, 115) + (z8 & 0) in
  let z10 = buf_set_byte(b, 21714, 45) + (z9 & 0) in
  let z11 = buf_set_byte(b, 21715, 116) + (z10 & 0) in
  let z12 = buf_set_byte(b, 21716, 114) + (z11 & 0) in
  let z13 = buf_set_byte(b, 21717, 97) + (z12 & 0) in
  let z14 = buf_set_byte(b, 21718, 110) + (z13 & 0) in
  let z15 = buf_set_byte(b, 21719, 115) + (z14 & 0) in
  let z16 = buf_set_byte(b, 21720, 102) + (z15 & 0) in
  let z17 = buf_set_byte(b, 21721, 101) + (z16 & 0) in
  let z18 = buf_set_byte(b, 21722, 114) + (z17 & 0) in
  let z19 = buf_set_byte(b, 21723, 0) + (z18 & 0) in
  let z20 = buf_set_byte(b, 21724, 55) + (z19 & 0) in
  let z21 = buf_set_byte(b, 21725, 48) + (z20 & 0) in
  let z22 = buf_set_byte(b, 21726, 0) + (z21 & 0) in
  let z23 = buf_set_byte(b, 21727, 49) + (z22 & 0) in
  (0) + (z23 & 0);

effect(mmap)
fn init_pool_c1728(b:int) -> int =
  let z0 = buf_set_byte(b, 21728, 51) in
  let z1 = buf_set_byte(b, 21729, 48) + (z0 & 0) in
  let z2 = buf_set_byte(b, 21730, 0) + (z1 & 0) in
  let z3 = buf_set_byte(b, 21731, 57) + (z2 & 0) in
  let z4 = buf_set_byte(b, 21732, 57) + (z3 & 0) in
  let z5 = buf_set_byte(b, 21733, 57) + (z4 & 0) in
  let z6 = buf_set_byte(b, 21734, 0) + (z5 & 0) in
  (0) + (z6 & 0);

effect(mmap)
fn init_pool(b:int) -> int =
  let w0 = init_pool_c0(b) in
  let w1 = w0 != 999999999 ? init_pool_c24(b) : 0 in
  let w2 = w1 != 999999999 ? init_pool_c48(b) : 0 in
  let w3 = w2 != 999999999 ? init_pool_c72(b) : 0 in
  let w4 = w3 != 999999999 ? init_pool_c96(b) : 0 in
  let w5 = w4 != 999999999 ? init_pool_c120(b) : 0 in
  let w6 = w5 != 999999999 ? init_pool_c144(b) : 0 in
  let w7 = w6 != 999999999 ? init_pool_c168(b) : 0 in
  let w8 = w7 != 999999999 ? init_pool_c192(b) : 0 in
  let w9 = w8 != 999999999 ? init_pool_c216(b) : 0 in
  let w10 = w9 != 999999999 ? init_pool_c240(b) : 0 in
  let w11 = w10 != 999999999 ? init_pool_c264(b) : 0 in
  let w12 = w11 != 999999999 ? init_pool_c288(b) : 0 in
  let w13 = w12 != 999999999 ? init_pool_c312(b) : 0 in
  let w14 = w13 != 999999999 ? init_pool_c336(b) : 0 in
  let w15 = w14 != 999999999 ? init_pool_c360(b) : 0 in
  let w16 = w15 != 999999999 ? init_pool_c384(b) : 0 in
  let w17 = w16 != 999999999 ? init_pool_c408(b) : 0 in
  let w18 = w17 != 999999999 ? init_pool_c432(b) : 0 in
  let w19 = w18 != 999999999 ? init_pool_c456(b) : 0 in
  let w20 = w19 != 999999999 ? init_pool_c480(b) : 0 in
  let w21 = w20 != 999999999 ? init_pool_c504(b) : 0 in
  let w22 = w21 != 999999999 ? init_pool_c528(b) : 0 in
  let w23 = w22 != 999999999 ? init_pool_c552(b) : 0 in
  let w24 = w23 != 999999999 ? init_pool_c576(b) : 0 in
  let w25 = w24 != 999999999 ? init_pool_c600(b) : 0 in
  let w26 = w25 != 999999999 ? init_pool_c624(b) : 0 in
  let w27 = w26 != 999999999 ? init_pool_c648(b) : 0 in
  let w28 = w27 != 999999999 ? init_pool_c672(b) : 0 in
  let w29 = w28 != 999999999 ? init_pool_c696(b) : 0 in
  let w30 = w29 != 999999999 ? init_pool_c720(b) : 0 in
  let w31 = w30 != 999999999 ? init_pool_c744(b) : 0 in
  let w32 = w31 != 999999999 ? init_pool_c768(b) : 0 in
  let w33 = w32 != 999999999 ? init_pool_c792(b) : 0 in
  let w34 = w33 != 999999999 ? init_pool_c816(b) : 0 in
  let w35 = w34 != 999999999 ? init_pool_c840(b) : 0 in
  let w36 = w35 != 999999999 ? init_pool_c864(b) : 0 in
  let w37 = w36 != 999999999 ? init_pool_c888(b) : 0 in
  let w38 = w37 != 999999999 ? init_pool_c912(b) : 0 in
  let w39 = w38 != 999999999 ? init_pool_c936(b) : 0 in
  let w40 = w39 != 999999999 ? init_pool_c960(b) : 0 in
  let w41 = w40 != 999999999 ? init_pool_c984(b) : 0 in
  let w42 = w41 != 999999999 ? init_pool_c1008(b) : 0 in
  let w43 = w42 != 999999999 ? init_pool_c1032(b) : 0 in
  let w44 = w43 != 999999999 ? init_pool_c1056(b) : 0 in
  let w45 = w44 != 999999999 ? init_pool_c1080(b) : 0 in
  let w46 = w45 != 999999999 ? init_pool_c1104(b) : 0 in
  let w47 = w46 != 999999999 ? init_pool_c1128(b) : 0 in
  let w48 = w47 != 999999999 ? init_pool_c1152(b) : 0 in
  let w49 = w48 != 999999999 ? init_pool_c1176(b) : 0 in
  let w50 = w49 != 999999999 ? init_pool_c1200(b) : 0 in
  let w51 = w50 != 999999999 ? init_pool_c1224(b) : 0 in
  let w52 = w51 != 999999999 ? init_pool_c1248(b) : 0 in
  let w53 = w52 != 999999999 ? init_pool_c1272(b) : 0 in
  let w54 = w53 != 999999999 ? init_pool_c1296(b) : 0 in
  let w55 = w54 != 999999999 ? init_pool_c1320(b) : 0 in
  let w56 = w55 != 999999999 ? init_pool_c1344(b) : 0 in
  let w57 = w56 != 999999999 ? init_pool_c1368(b) : 0 in
  let w58 = w57 != 999999999 ? init_pool_c1392(b) : 0 in
  let w59 = w58 != 999999999 ? init_pool_c1416(b) : 0 in
  let w60 = w59 != 999999999 ? init_pool_c1440(b) : 0 in
  let w61 = w60 != 999999999 ? init_pool_c1464(b) : 0 in
  let w62 = w61 != 999999999 ? init_pool_c1488(b) : 0 in
  let w63 = w62 != 999999999 ? init_pool_c1512(b) : 0 in
  let w64 = w63 != 999999999 ? init_pool_c1536(b) : 0 in
  let w65 = w64 != 999999999 ? init_pool_c1560(b) : 0 in
  let w66 = w65 != 999999999 ? init_pool_c1584(b) : 0 in
  let w67 = w66 != 999999999 ? init_pool_c1608(b) : 0 in
  let w68 = w67 != 999999999 ? init_pool_c1632(b) : 0 in
  let w69 = w68 != 999999999 ? init_pool_c1656(b) : 0 in
  let w70 = w69 != 999999999 ? init_pool_c1680(b) : 0 in
  let w71 = w70 != 999999999 ? init_pool_c1704(b) : 0 in
  let w72 = w71 != 999999999 ? init_pool_c1728(b) : 0 in
  (0) + (w72 & 0);

effect(mmap)
fn init_tp_before(b:int) -> int =
  let z0 = wr64(b, 40000, 21303) in
  let z1 = wr64(b, 40008, 21315) + (z0 & 0) in
  let z2 = wr64(b, 40016, 21352) + (z1 & 0) in
  let z3 = wr64(b, 40024, 0) + (z2 & 0) in
  let z4 = wr64(b, 40032, 21305) + (z3 & 0) in
  let z5 = wr64(b, 40040, 21315) + (z4 & 0) in
  let z6 = wr64(b, 40048, 21360) + (z5 & 0) in
  let z7 = wr64(b, 40056, 0) + (z6 & 0) in
  let z8 = wr64(b, 40064, 21307) + (z7 & 0) in
  let z9 = wr64(b, 40072, 21322) + (z8 & 0) in
  let z10 = wr64(b, 40080, 21368) + (z9 & 0) in
  let z11 = wr64(b, 40088, 0) + (z10 & 0) in
  let z12 = wr64(b, 40096, 21309) + (z11 & 0) in
  let z13 = wr64(b, 40104, 21331) + (z12 & 0) in
  let z14 = wr64(b, 40112, 21380) + (z13 & 0) in
  let z15 = wr64(b, 40120, 0) + (z14 & 0) in
  let z16 = wr64(b, 40128, 21311) + (z15 & 0) in
  let z17 = wr64(b, 40136, 21315) + (z16 & 0) in
  let z18 = wr64(b, 40144, 21384) + (z17 & 0) in
  let z19 = wr64(b, 40152, 0) + (z18 & 0) in
  let z20 = wr64(b, 40160, 21313) + (z19 & 0) in
  let z21 = wr64(b, 40168, 21315) + (z20 & 0) in
  let z22 = wr64(b, 40176, 21384) + (z21 & 0) in
  let z23 = wr64(b, 40184, 1) + (z22 & 0) in
  (6) + (z23 & 0);
effect(mmap)
fn init_tp_after(b:int) -> int =
  let z0 = wr64(b, 41000, 21303) in
  let z1 = wr64(b, 41008, 21315) + (z0 & 0) in
  let z2 = wr64(b, 41016, 21352) + (z1 & 0) in
  let z3 = wr64(b, 41024, 0) + (z2 & 0) in
  let z4 = wr64(b, 41032, 21305) + (z3 & 0) in
  let z5 = wr64(b, 41040, 21315) + (z4 & 0) in
  let z6 = wr64(b, 41048, 21360) + (z5 & 0) in
  let z7 = wr64(b, 41056, 0) + (z6 & 0) in
  let z8 = wr64(b, 41064, 21307) + (z7 & 0) in
  let z9 = wr64(b, 41072, 21322) + (z8 & 0) in
  let z10 = wr64(b, 41080, 21368) + (z9 & 0) in
  let z11 = wr64(b, 41088, 0) + (z10 & 0) in
  let z12 = wr64(b, 41096, 21311) + (z11 & 0) in
  let z13 = wr64(b, 41104, 21315) + (z12 & 0) in
  let z14 = wr64(b, 41112, 21384) + (z13 & 0) in
  let z15 = wr64(b, 41120, 0) + (z14 & 0) in
  let z16 = wr64(b, 41128, 21313) + (z15 & 0) in
  let z17 = wr64(b, 41136, 21315) + (z16 & 0) in
  let z18 = wr64(b, 41144, 21384) + (z17 & 0) in
  let z19 = wr64(b, 41152, 1) + (z18 & 0) in
  (5) + (z19 & 0);
effect(mmap)
fn init_tp_cur1(b:int) -> int =
  let z0 = wr64(b, 44000, 21322) in
  let z1 = wr64(b, 44008, 21368) + (z0 & 0) in
  let z2 = wr64(b, 44016, 0) + (z1 & 0) in
  let z3 = wr64(b, 42000, 21408) + (z2 & 0) in
  let z4 = wr64(b, 42008, 44000) + (z3 & 0) in
  let z5 = wr64(b, 42016, 1) + (z4 & 0) in
  let z6 = wr64(b, 44024, 21315) + (z5 & 0) in
  let z7 = wr64(b, 44032, 21360) + (z6 & 0) in
  let z8 = wr64(b, 44040, 0) + (z7 & 0) in
  let z9 = wr64(b, 42024, 21360) + (z8 & 0) in
  let z10 = wr64(b, 42032, 44024) + (z9 & 0) in
  let z11 = wr64(b, 42040, 1) + (z10 & 0) in
  let z12 = wr64(b, 44048, 21315) + (z11 & 0) in
  let z13 = wr64(b, 44056, 0) + (z12 & 0) in
  let z14 = wr64(b, 44064, 0) + (z13 & 0) in
  let z15 = wr64(b, 42048, 21414) + (z14 & 0) in
  let z16 = wr64(b, 42056, 44048) + (z15 & 0) in
  let z17 = wr64(b, 42064, 1) + (z16 & 0) in
  let z18 = wr64(b, 44072, 21315) + (z17 & 0) in
  let z19 = wr64(b, 44080, 21352) + (z18 & 0) in
  let z20 = wr64(b, 44088, 0) + (z19 & 0) in
  let z21 = wr64(b, 42072, 21352) + (z20 & 0) in
  let z22 = wr64(b, 42080, 44072) + (z21 & 0) in
  let z23 = wr64(b, 42088, 1) + (z22 & 0) in
  let z24 = wr64(b, 44096, 21331) + (z23 & 0) in
  let z25 = wr64(b, 44104, 21380) + (z24 & 0) in
  let z26 = wr64(b, 44112, 0) + (z25 & 0) in
  let z27 = wr64(b, 42096, 21419) + (z26 & 0) in
  let z28 = wr64(b, 42104, 44096) + (z27 & 0) in
  let z29 = wr64(b, 42112, 1) + (z28 & 0) in
  let z30 = wr64(b, 44120, 21315) + (z29 & 0) in
  let z31 = wr64(b, 44128, 21384) + (z30 & 0) in
  let z32 = wr64(b, 44136, 0) + (z31 & 0) in
  let z33 = wr64(b, 42120, 21427) + (z32 & 0) in
  let z34 = wr64(b, 42128, 44120) + (z33 & 0) in
  let z35 = wr64(b, 42136, 1) + (z34 & 0) in
  let z36 = wr64(b, 42144, 21437) + (z35 & 0) in
  let z37 = wr64(b, 42152, 0) + (z36 & 0) in
  let z38 = wr64(b, 42160, 0) + (z37 & 0) in
  let z39 = wr64(b, 44144, 21342) + (z38 & 0) in
  let z40 = wr64(b, 44152, 0) + (z39 & 0) in
  let z41 = wr64(b, 44160, 0) + (z40 & 0) in
  let z42 = wr64(b, 42168, 21445) + (z41 & 0) in
  let z43 = wr64(b, 42176, 44144) + (z42 & 0) in
  let z44 = wr64(b, 42184, 1) + (z43 & 0) in
  (8) + (z44 & 0);
effect(mmap)
fn init_tp_old2(b:int) -> int =
  let z0 = wr64(b, 42500, 21453) in
  let z1 = wr64(b, 42508, 0) + (z0 & 0) in
  let z2 = wr64(b, 42516, 0) + (z1 & 0) in
  let z3 = wr64(b, 45000, 21315) + (z2 & 0) in
  let z4 = wr64(b, 45008, 21352) + (z3 & 0) in
  let z5 = wr64(b, 45016, 0) + (z4 & 0) in
  let z6 = wr64(b, 42524, 21461) + (z5 & 0) in
  let z7 = wr64(b, 42532, 45000) + (z6 & 0) in
  let z8 = wr64(b, 42540, 1) + (z7 & 0) in
  let z9 = wr64(b, 45024, 21315) + (z8 & 0) in
  let z10 = wr64(b, 45032, 21384) + (z9 & 0) in
  let z11 = wr64(b, 45040, 1) + (z10 & 0) in
  let z12 = wr64(b, 42548, 21467) + (z11 & 0) in
  let z13 = wr64(b, 42556, 45024) + (z12 & 0) in
  let z14 = wr64(b, 42564, 1) + (z13 & 0) in
  (3) + (z14 & 0);
effect(mmap)
fn init_tp_cur2(b:int) -> int =
  let z0 = wr64(b, 45500, 21322) in
  let z1 = wr64(b, 45508, 0) + (z0 & 0) in
  let z2 = wr64(b, 45516, 0) + (z1 & 0) in
  let z3 = wr64(b, 43000, 21473) + (z2 & 0) in
  let z4 = wr64(b, 43008, 45500) + (z3 & 0) in
  let z5 = wr64(b, 43016, 1) + (z4 & 0) in
  let z6 = wr64(b, 45524, 21322) + (z5 & 0) in
  let z7 = wr64(b, 45532, 21368) + (z6 & 0) in
  let z8 = wr64(b, 45540, 0) + (z7 & 0) in
  let z9 = wr64(b, 43024, 21461) + (z8 & 0) in
  let z10 = wr64(b, 43032, 45524) + (z9 & 0) in
  let z11 = wr64(b, 43040, 1) + (z10 & 0) in
  let z12 = wr64(b, 45548, 21315) + (z11 & 0) in
  let z13 = wr64(b, 45556, 21384) + (z12 & 0) in
  let z14 = wr64(b, 45564, 1) + (z13 & 0) in
  let z15 = wr64(b, 43048, 21467) + (z14 & 0) in
  let z16 = wr64(b, 43056, 45548) + (z15 & 0) in
  let z17 = wr64(b, 43064, 1) + (z16 & 0) in
  (3) + (z17 & 0);
effect(mmap)
fn init_tp_dup_id(b:int) -> int =
  let z0 = wr64(b, 43200, 21479) in
  let z1 = wr64(b, 43208, 0) + (z0 & 0) in
  let z2 = wr64(b, 43216, 0) + (z1 & 0) in
  let z3 = wr64(b, 43224, 21479) + (z2 & 0) in
  let z4 = wr64(b, 43232, 0) + (z3 & 0) in
  let z5 = wr64(b, 43240, 0) + (z4 & 0) in
  (2) + (z5 & 0);
effect(mmap)
fn init_tp_bad_ord(b:int) -> int =
  let z0 = wr64(b, 46100, 21315) in
  let z1 = wr64(b, 46108, 0) + (z0 & 0) in
  let z2 = wr64(b, 46116, 2) + (z1 & 0) in
  let z3 = wr64(b, 43300, 21484) + (z2 & 0) in
  let z4 = wr64(b, 43308, 46100) + (z3 & 0) in
  let z5 = wr64(b, 43316, 1) + (z4 & 0) in
  (1) + (z5 & 0);
effect(mmap)
fn init_tp_dup_tgt(b:int) -> int =
  let z0 = wr64(b, 46200, 21315) in
  let z1 = wr64(b, 46208, 0) + (z0 & 0) in
  let z2 = wr64(b, 46216, 0) + (z1 & 0) in
  let z3 = wr64(b, 46224, 21315) + (z2 & 0) in
  let z4 = wr64(b, 46232, 0) + (z3 & 0) in
  let z5 = wr64(b, 46240, 0) + (z4 & 0) in
  let z6 = wr64(b, 43400, 21484) + (z5 & 0) in
  let z7 = wr64(b, 43408, 46200) + (z6 & 0) in
  let z8 = wr64(b, 43416, 2) + (z7 & 0) in
  (1) + (z8 & 0);
effect(mmap)
fn init_tp_empty_id(b:int) -> int =
  let z0 = wr64(b, 46300, 21315) in
  let z1 = wr64(b, 46308, 0) + (z0 & 0) in
  let z2 = wr64(b, 46316, 0) + (z1 & 0) in
  let z3 = wr64(b, 43500, 20138) + (z2 & 0) in
  let z4 = wr64(b, 43508, 46300) + (z3 & 0) in
  let z5 = wr64(b, 43516, 1) + (z4 & 0) in
  (1) + (z5 & 0);

effect(mmap)
fn init_bv_oracle(b:int) -> int =
  let z0 = wr64(b, 50000, 21683) in
  let z1 = wr64(b, 50008, 21724) + (z0 & 0) in
  let z2 = wr64(b, 50016, 21724) + (z1 & 0) in
  let z3 = wr64(b, 50024, 21698) + (z2 & 0) in
  let z4 = wr64(b, 50032, 21724) + (z3 & 0) in
  let z5 = wr64(b, 50040, 21724) + (z4 & 0) in
  (2) + (z5 & 0);
effect(mmap)
fn init_bv_rec_a(b:int) -> int =
  let z0 = wr64(b, 50200, 21683) in
  let z1 = wr64(b, 50208, 21724) + (z0 & 0) in
  let z2 = wr64(b, 50216, 21724) + (z1 & 0) in
  let z3 = wr64(b, 50224, 21698) + (z2 & 0) in
  let z4 = wr64(b, 50232, 21724) + (z3 & 0) in
  let z5 = wr64(b, 50240, 21724) + (z4 & 0) in
  (2) + (z5 & 0);
effect(mmap)
fn init_bv_rec_b(b:int) -> int =
  let z0 = wr64(b, 50400, 21683) in
  let z1 = wr64(b, 50408, 21724) + (z0 & 0) in
  let z2 = wr64(b, 50416, 21727) + (z1 & 0) in
  let z3 = wr64(b, 50424, 21698) + (z2 & 0) in
  let z4 = wr64(b, 50432, 21724) + (z3 & 0) in
  let z5 = wr64(b, 50440, 21727) + (z4 & 0) in
  (2) + (z5 & 0);
effect(mmap)
fn init_bv_rec_miss(b:int) -> int =
  let z0 = wr64(b, 50600, 21698) in
  let z1 = wr64(b, 50608, 21724) + (z0 & 0) in
  let z2 = wr64(b, 50616, 21727) + (z1 & 0) in
  (1) + (z2 & 0);
effect(mmap)
fn init_bv_or_chg(b:int) -> int =
  let z0 = wr64(b, 50800, 21683) in
  let z1 = wr64(b, 50808, 21724) + (z0 & 0) in
  let z2 = wr64(b, 50816, 21727) + (z1 & 0) in
  let z3 = wr64(b, 50824, 21698) + (z2 & 0) in
  let z4 = wr64(b, 50832, 21724) + (z3 & 0) in
  let z5 = wr64(b, 50840, 21727) + (z4 & 0) in
  (2) + (z5 & 0);
effect(mmap)
fn init_bv_or_bad(b:int) -> int =
  let z0 = wr64(b, 51000, 21683) in
  let z1 = wr64(b, 51008, 21731) + (z0 & 0) in
  let z2 = wr64(b, 51016, 21724) + (z1 & 0) in
  let z3 = wr64(b, 51024, 21698) + (z2 & 0) in
  let z4 = wr64(b, 51032, 21724) + (z3 & 0) in
  let z5 = wr64(b, 51040, 21724) + (z4 & 0) in
  (2) + (z5 & 0);

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 1816), i) in
    let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
    c == 0 ? (let w = wr64(b, 1800, 1) + wr64(b, 1808, i) in (z + w) != 999999999 ? b : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, idx) + wr64(b, 1824, dst) in
  let b1 = z != 999999999 ? iterate(copy_argv_step, maxn, b) : b in
  let z2 = buf_set_byte(b1, dst + maxn, 0) in
  z2 != 999999999 ? rd64(b1, 1808) : 0;

effect(mmap)
fn mem_eq_step(b:int, i:int) -> int =
  rd64(b, 1856) == 0 ? b : (
    buf_byte(b, rd64(b, 1848) + i) != buf_byte(b, rd64(b, 1864) + i) ? (
      let z = wr64(b, 1856, 0) in z != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn mem_eq(b:int, a:int, c:int, n:int) -> int =
  let z = wr64(b, 1848, a) + wr64(b, 1864, c) + wr64(b, 1856, 1) in
  let b1 = z != 999999999 ? iterate(mem_eq_step, n, b) : b in
  rd64(b1, 1856);

effect(mmap)
fn cstr_cmp_step(b:int, i:int) -> int =
  rd64(b, 1872) != 0 ? b : (
    let ca = buf_byte(b, rd64(b, 1848) + i) in
    let cb = buf_byte(b, rd64(b, 1864) + i) in
    ca != cb ? (
      let z = wr64(b, 1872, 1) + wr64(b, 1880, ca - cb) in
      z != 999999999 ? b : b
    ) : (
      ca == 0 ? (let z = wr64(b, 1872, 1) + wr64(b, 1880, 0) in z != 999999999 ? b : b) : b
    )
  );

effect(mmap)
fn cstr_cmp(b:int, a:int, c:int) -> int =
  let z = wr64(b, 1848, a) + wr64(b, 1864, c) + wr64(b, 1872, 0) + wr64(b, 1880, 0) in
  let b1 = z != 999999999 ? iterate(cstr_cmp_step, 128, b) : b in
  rd64(b1, 1880);

fn cstr_eq(b:int, a:int, c:int) -> int = cstr_cmp(b, a, c) == 0 ? 1 : 0;

effect(mmap)
fn out_byte(b:int, c:int) -> int =
  let n = rd64(b, 1900) in
  let z = buf_set_byte(b, 60000 + n, c & 255) in
  let w = wr64(b, 1900, n + 1) + (z & 0) in
  (0) + (w & 0);

effect(mmap)
fn out_copy_step(b:int, i:int) -> int =
  let z = out_byte(b, buf_byte(b, rd64(b, 1816) + i)) in
  (b) + (z & 0);

effect(mmap)
fn out_slice(b:int, src:int, n:int) -> int =
  let z = wr64(b, 1816, src) in
  let b1 = z != 999999999 ? iterate(out_copy_step, n, b) : b in
  (0) + (b1 & 0);

effect(mmap)
fn u64_rev_step(b:int, i:int) -> int =
  let dlen = rd64(b, 1808) in
  let z = out_byte(b, buf_byte(b, 1400 + (dlen - 1 - i))) in
  (b) + (z & 0);

effect(mmap)
fn u64_digit_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let v = rd64(b, 1816) in
    let dlen = rd64(b, 1808) in
    let d = v - (v / 10) * 10 in
    let q = v / 10 in
    let z = buf_set_byte(b, 1400 + dlen, 48 + d) in
    let w = wr64(b, 1808, dlen + 1) + wr64(b, 1816, q) + (z & 0) in
    let f = (w != 999999999 && q == 0) ? wr64(b, 1800, 1) : 0 in
    f != 999999999 ? b : b
  );

effect(mmap)
fn out_u64(b:int, v:int) -> int =
  v == 0 ? out_byte(b, 48) : (
    let z = wr64(b, 1800, 0) + wr64(b, 1808, 0) + wr64(b, 1816, v) in
    let b1 = z != 999999999 ? iterate(u64_digit_step, 24, b) : b in
    let dlen = rd64(b1, 1808) in
    let b2 = iterate(u64_rev_step, dlen, b1) in
    b2 != 999999999 ? 0 : 0
  );

effect(mmap)
fn out_i64(b:int, v:int) -> int =
  v < 0 ? (
    let z = out_byte(b, 45) in
    z != 999999999 ? out_u64(b, 0 - v) : 0
  ) : out_u64(b, v);

effect(mmap, write)
fn out_flush(b:int) -> int =
  let n = rd64(b, 1900) in
  let w = n > 0 ? sys_write(1, b + 60000, n) : 0 in
  let z = wr64(b, 1900, 0) + (w & 0) in
  (0) + (z & 0);

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

effect(mmap)
fn parse_fixed_step(b:int, i:int) -> int =
  rd64(b, 1916) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 1908) + i) in
    is_digit(c) == 0 ? (let z = wr64(b, 1916, 1) in z != 999999999 ? b : b) : (
      let v = rd64(b, 1924) * 10 + (c - 48) in
      let z = wr64(b, 1924, v) in
      z != 999999999 ? b : b
    )
  );

effect(mmap)
fn parse_fixed_u32(b:int, off:int, n:int) -> int =
  let z = wr64(b, 1908, off) + wr64(b, 1916, 0) + wr64(b, 1924, 0) in
  let b1 = z != 999999999 ? iterate(parse_fixed_step, n, b) : b in
  rd64(b1, 1916) != 0 ? (0 - 1) : rd64(b1, 1924);

effect(mmap)
fn parse_i64_step(b:int, i:int) -> int =
  rd64(b, 1916) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 1908) + i) in
    is_digit(c) == 0 ? (let z = wr64(b, 1916, 1) in z != 999999999 ? b : b) : (
      let v = rd64(b, 1924) * 10 + (c - 48) in
      let z = wr64(b, 1924, v) in
      z != 999999999 ? b : b
    )
  );

effect(mmap)
fn parse_i64_buf(b:int, off:int, ln:int, out_off:int) -> int =
  ln <= 0 ? (0 - 1) : (
    let neg = buf_byte(b, off) == 45 ? 1 : 0 in
    let st = neg != 0 ? 1 : 0 in
    st >= ln ? (0 - 1) : (
      let z = wr64(b, 1908, off + st) + wr64(b, 1916, 0) + wr64(b, 1924, 0) in
      let b1 = z != 999999999 ? iterate(parse_i64_step, ln - st, b) : b in
      rd64(b1, 1916) != 0 ? (0 - 1) : (
        let v = neg != 0 ? (0 - rd64(b1, 1924)) : rd64(b1, 1924) in
        let w = wr64(b1, out_off, v) in
        w != 999999999 ? 0 : 0
      )
    )
  );

fn is_leap_year(y:int) -> int =
  let m4 = y - (y / 4) * 4 in
  let m100 = y - (y / 100) * 100 in
  let m400 = y - (y / 400) * 400 in
  ((m4 == 0 && m100 != 0) || m400 == 0) ? 1 : 0;

fn days_in_month(y:int, m:int) -> int =
  m == 1 ? (31) : (m == 2 ? (is_leap_year(y) != 0 ? 29 : 28) : (m == 3 ? (31) : (m == 4 ? (30) : (m == 5 ? (31) : (m == 6 ? (30) : (m == 7 ? (31) : (m == 8 ? (31) : (m == 9 ? (30) : (m == 10 ? (31) : (m == 11 ? (30) : (m == 12 ? (31) : (0))))))))))));

fn days_from_civil(y0:int, m:int, d:int) -> int =
  let y = m <= 2 ? (y0 - 1) : y0 in
  let era = (y >= 0 ? y : (y - 399)) / 400 in
  let yoe = y - era * 400 in
  let mp = m > 2 ? (m - 3) : (m + 9) in
  let doy = (153 * mp + 2) / 5 + d - 1 in
  let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy in
  era * 146097 + doe - 719468;

fn weekday_from_days(z:int) -> int =
  let v = z + 4 in
  let w0 = v - (v / 7) * 7 in
  w0 < 0 ? (w0 + 7) : w0;

fn match_month(b:int, off:int) -> int =
  mem_eq(b, off, 20000, 3) != 0 ? 1 : (mem_eq(b, off, 20004, 3) != 0 ? 2 : (mem_eq(b, off, 20008, 3) != 0 ? 3 : (mem_eq(b, off, 20012, 3) != 0 ? 4 : (mem_eq(b, off, 20016, 3) != 0 ? 5 : (mem_eq(b, off, 20020, 3) != 0 ? 6 : (mem_eq(b, off, 20024, 3) != 0 ? 7 : (mem_eq(b, off, 20028, 3) != 0 ? 8 : (mem_eq(b, off, 20032, 3) != 0 ? 9 : (mem_eq(b, off, 20036, 3) != 0 ? 10 : (mem_eq(b, off, 20040, 3) != 0 ? 11 : (mem_eq(b, off, 20044, 3) != 0 ? 12 : (0 - 1))))))))))));
fn match_wkday3(b:int, off:int) -> int =
  mem_eq(b, off, 20048, 3) != 0 ? 0 : (mem_eq(b, off, 20052, 3) != 0 ? 1 : (mem_eq(b, off, 20056, 3) != 0 ? 2 : (mem_eq(b, off, 20060, 3) != 0 ? 3 : (mem_eq(b, off, 20064, 3) != 0 ? 4 : (mem_eq(b, off, 20068, 3) != 0 ? 5 : (mem_eq(b, off, 20072, 3) != 0 ? 6 : (0 - 1)))))));
effect(mmap)
fn match_wklong(b:int, off:int) -> int =
  mem_eq(b, off, 20076, 6) != 0 ? (let z = wr64(b, 1840, 6) in z != 999999999 ? 0 : 0) : (mem_eq(b, off, 20083, 6) != 0 ? (let z = wr64(b, 1840, 6) in z != 999999999 ? 1 : 1) : (mem_eq(b, off, 20090, 7) != 0 ? (let z = wr64(b, 1840, 7) in z != 999999999 ? 2 : 2) : (mem_eq(b, off, 20098, 9) != 0 ? (let z = wr64(b, 1840, 9) in z != 999999999 ? 3 : 3) : (mem_eq(b, off, 20108, 8) != 0 ? (let z = wr64(b, 1840, 8) in z != 999999999 ? 4 : 4) : (mem_eq(b, off, 20117, 6) != 0 ? (let z = wr64(b, 1840, 6) in z != 999999999 ? 5 : 5) : (mem_eq(b, off, 20124, 8) != 0 ? (let z = wr64(b, 1840, 8) in z != 999999999 ? 6 : 6) : (0 - 1)))))));

effect(mmap)
fn validate_date(b:int, wk:int, year:int, mon:int, day:int, hh:int, mm:int, ss:int) -> int =
  (year < 1900 || year > 9999) ? 2 : (
    let dim = days_in_month(year, mon) in
    (day < 1 || day > dim) ? 2 : (
      (hh > 23 || mm > 59) ? 2 : (
        ss == 60 ? 5 : (
          ss > 59 ? 2 : (
            let days = days_from_civil(year, mon, day) in
            weekday_from_days(days) != wk ? 2 : (
              let sec = days * 86400 + hh * 3600 + mm * 60 + ss in
              let z = wr64(b, 1936, sec * 1000) in
              z != 999999999 ? 1 : 1
            )
          )
        )
      )
    )
  );

effect(mmap)
fn parse_rfc850(b:int, off:int, ln:int, now_ms:int) -> int =
  let wk = match_wklong(b, off) in
  wk < 0 ? 2 : (
    let wl = rd64(b, 1840) in
    ln != wl + 24 ? 2 : (
      let p = off + wl in
      (buf_byte(b, p) != 44 || buf_byte(b, p + 1) != 32 || buf_byte(b, p + 4) != 45 ||
       buf_byte(b, p + 8) != 45 || buf_byte(b, p + 11) != 32 || buf_byte(b, p + 14) != 58 ||
       buf_byte(b, p + 17) != 58 || mem_eq(b, p + 20, 20133, 4) == 0) ? 2 : (
        let day = parse_fixed_u32(b, p + 2, 2) in
        let mon = match_month(b, p + 5) in
        let yy = parse_fixed_u32(b, p + 9, 2) in
        let hh = parse_fixed_u32(b, p + 12, 2) in
        let mm = parse_fixed_u32(b, p + 15, 2) in
        let ss = parse_fixed_u32(b, p + 18, 2) in
        (day < 0 || mon < 0 || yy < 0 || hh < 0 || mm < 0 || ss < 0) ? 2 : (
          let ndays = now_ms >= 0 ? (now_ms / 86400000) : ((now_ms - 86399999) / 86400000) in
          let tod = now_ms - ndays * 86400000 in
          let z = ndays + 719468 in
          let era = (z >= 0 ? z : (z - 146096)) / 146097 in
          let doe = z - era * 146097 in
          let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 in
          let ny0 = yoe + era * 400 in
          let doy = doe - (365 * yoe + yoe / 4 - yoe / 100) in
          let mp = (5 * doy + 2) / 153 in
          let nd = doy - (153 * mp + 2) / 5 + 1 in
          let nm = mp < 10 ? (mp + 3) : (mp - 9) in
          let ny = ny0 + (nm <= 2 ? 1 : 0) in
          let base = (ny / 100) * 100 in
          let y1 = base + yy in
          let y2 = y1 > ny + 50 ? (y1 - 100) : (
            y1 + 50 < ny ? (y1 + 100) : (
              y1 + 50 == ny ? (
                let pdim = days_in_month(ny - 50, nm) in
                let pd = nd > pdim ? pdim : nd in
                let lim_lo = days_from_civil(ny - 50, nm, pd) * 86400000 + tod in
                let cand = (days_from_civil(y1, mon, day) * 86400 + hh * 3600 + mm * 60 + ss) * 1000 in
                cand <= lim_lo ? (y1 + 100) : y1
              ) : y1
            )
          ) in
          let y3 = (y2 >= 1900 && y2 <= 9999 && mon >= 1 && mon <= 12 &&
                    day >= 1 && day <= days_in_month(y2, mon) && hh <= 23 && mm <= 59 && ss <= 59) ? (
            let fdim = days_in_month(ny + 50, nm) in
            let fd = nd > fdim ? fdim : nd in
            let lim_hi = days_from_civil(ny + 50, nm, fd) * 86400000 + tod in
            let cand = (days_from_civil(y2, mon, day) * 86400 + hh * 3600 + mm * 60 + ss) * 1000 in
            cand > lim_hi ? (y2 - 100) : y2
          ) : y2 in
          validate_date(b, wk, y3, mon, day, hh, mm, ss)
        )
      )
    )
  );

effect(mmap)
fn parse_http_date_strict(b:int, off:int, ln:int, now_ms:int) -> int =
  (ln == 29 && buf_byte(b, off + 3) == 44 && buf_byte(b, off + 4) == 32 &&
   buf_byte(b, off + 7) == 32 && buf_byte(b, off + 11) == 32 &&
   buf_byte(b, off + 16) == 32 && buf_byte(b, off + 19) == 58 &&
   buf_byte(b, off + 22) == 58 && mem_eq(b, off + 25, 20133, 4) != 0) ? (
    let wk = match_wkday3(b, off) in
    let day = parse_fixed_u32(b, off + 5, 2) in
    let mon = match_month(b, off + 8) in
    let year = parse_fixed_u32(b, off + 12, 4) in
    let hh = parse_fixed_u32(b, off + 17, 2) in
    let mm = parse_fixed_u32(b, off + 20, 2) in
    let ss = parse_fixed_u32(b, off + 23, 2) in
    (wk < 0 || day < 0 || mon < 0 || year < 0 || hh < 0 || mm < 0 || ss < 0) ? 2 :
      validate_date(b, wk, year, mon, day, hh, mm, ss)
  ) : (
    (ln == 24 && buf_byte(b, off + 3) == 32 && buf_byte(b, off + 7) == 32 &&
     buf_byte(b, off + 10) == 32 && buf_byte(b, off + 13) == 58 &&
     buf_byte(b, off + 16) == 58 && buf_byte(b, off + 19) == 32) ? (
      let wk = match_wkday3(b, off) in
      let mon = match_month(b, off + 4) in
      let day = buf_byte(b, off + 8) == 32 ? (
        is_digit(buf_byte(b, off + 9)) != 0 ? (buf_byte(b, off + 9) - 48) : (0 - 1)
      ) : parse_fixed_u32(b, off + 8, 2) in
      let hh = parse_fixed_u32(b, off + 11, 2) in
      let mm = parse_fixed_u32(b, off + 14, 2) in
      let ss = parse_fixed_u32(b, off + 17, 2) in
      let year = parse_fixed_u32(b, off + 20, 4) in
      (wk < 0 || mon < 0 || day < 0 || hh < 0 || mm < 0 || ss < 0 || year < 0) ? 2 :
        validate_date(b, wk, year, mon, day, hh, mm, ss)
    ) : parse_rfc850(b, off, ln, now_ms)
  );

effect(mmap)
fn all_digits_step(b:int, i:int) -> int =
  rd64(b, 1944) == 0 ? b : (
    is_digit(buf_byte(b, rd64(b, 1908) + i)) == 0 ? (let z = wr64(b, 1944, 0) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn sat_digits_step(b:int, i:int) -> int =
  rd64(b, 1952) != 0 ? b : (
    let d = buf_byte(b, rd64(b, 1908) + i) - 48 in
    let sec = rd64(b, 1960) in
    let max_sec = rd64(b, 1968) in
    sec > (max_sec - d) / 10 ? (let z = wr64(b, 1952, 1) in z != 999999999 ? b : b) : (
      let z = wr64(b, 1960, sec * 10 + d) in z != 999999999 ? b : b
    )
  );

effect(mmap)
fn parse_retry_after(b:int, off:int, ln:int, now_ms:int, max_ms:int) -> int =
  max_ms < 0 ? (let z = wr64(b, 1976, 0) in z != 999999999 ? 3 : 3) : (
    ln == 0 ? (let z = wr64(b, 1976, 0) in z != 999999999 ? 2 : 2) : (
      let za = wr64(b, 1908, off) + wr64(b, 1944, 1) in
      let ba = za != 999999999 ? iterate(all_digits_step, ln, b) : b in
      rd64(ba, 1944) != 0 ? (
        let max_sec = (max_ms + 999) / 1000 in
        let zs = wr64(ba, 1952, 0) + wr64(ba, 1960, 0) + wr64(ba, 1968, max_sec) in
        let bs = zs != 999999999 ? iterate(sat_digits_step, ln, ba) : ba in
        let sat = rd64(bs, 1952) in
        let sec = rd64(bs, 1960) in
        (sat != 0 || sec * 1000 >= max_ms) ? (
          let zw = wr64(bs, 1976, max_ms) in zw != 999999999 ? 1 : 1
        ) : (
          let zw = wr64(bs, 1976, sec * 1000) in zw != 999999999 ? 1 : 1
        )
      ) : (
        let st = parse_http_date_strict(ba, off, ln, now_ms) in
        st != 1 ? (let zw = wr64(ba, 1976, 0) in zw != 999999999 ? st : st) : (
          let diff0 = rd64(ba, 1936) - now_ms in
          let diff1 = diff0 < 0 ? 0 : diff0 in
          let diff2 = diff1 > max_ms ? max_ms : diff1 in
          let zw = wr64(ba, 1976, diff2) in zw != 999999999 ? 1 : 1
        )
      )
    )
  );

effect(mmap)
fn check_inv(b:int, off:int, ln:int) -> int =
  let st = parse_http_date_strict(b, off, ln, 1797770096789) in
  st == 1 ? (0 - 1) : 0;

effect(mmap)
fn check_rc(b:int, off:int, ln:int, max_ms:int, want_st:int, want_w:int) -> int =
  let st = parse_retry_after(b, off, ln, 1797770096789, max_ms) in
  (st == want_st && rd64(b, 1976) == want_w) ? 0 : (0 - 1);

effect(mmap)
fn check_yb(b:int, off:int, ln:int, nv:int, want:int) -> int =
  let st = parse_http_date_strict(b, off, ln, nv) in
  (st == 1 && rd64(b, 1936) == want) ? 0 : (0 - 1);

effect(mmap)
fn test_inv_all(b:int) -> int =
  let r0 = check_inv(b, 20138, 0) in
  let r1 = r0 == 0 ? check_inv(b, 20139, 1) : 0 in
  let r2 = r1 == 0 ? check_inv(b, 20141, 29) : 0 in
  let r3 = r2 == 0 ? check_inv(b, 20171, 29) : 0 in
  let r4 = r3 == 0 ? check_inv(b, 20201, 29) : 0 in
  let r5 = r4 == 0 ? check_inv(b, 20231, 28) : 0 in
  let r6 = r5 == 0 ? check_inv(b, 20260, 30) : 0 in
  let r7 = r6 == 0 ? check_inv(b, 20291, 29) : 0 in
  let r8 = r7 == 0 ? check_inv(b, 20321, 29) : 0 in
  let r9 = r8 == 0 ? check_inv(b, 20351, 29) : 0 in
  let r10 = r9 == 0 ? check_inv(b, 20381, 29) : 0 in
  let r11 = r10 == 0 ? check_inv(b, 20411, 29) : 0 in
  let r12 = r11 == 0 ? check_inv(b, 20441, 30) : 0 in
  let r13 = r12 == 0 ? check_inv(b, 20472, 31) : 0 in
  let r14 = r13 == 0 ? check_inv(b, 20504, 25) : 0 in
  let r15 = r14 == 0 ? check_inv(b, 20530, 25) : 0 in
  let r16 = r15 == 0 ? check_inv(b, 20556, 24) : 0 in
  let r17 = r16 == 0 ? check_inv(b, 20581, 30) : 0 in
  let r18 = r17 == 0 ? check_inv(b, 20612, 29) : 0 in
  let r19 = r18 == 0 ? check_inv(b, 20642, 29) : 0 in
  r19 == 0 ? 20 : (0 - 1);

effect(mmap)
fn test_rc_all(b:int) -> int =
  let r0 = check_rc(b, 20672, 1, 60000, 1, 0) in
  let r1 = r0 == 0 ? check_rc(b, 20674, 1, 60000, 1, 1000) : 0 in
  let r2 = r1 == 0 ? check_rc(b, 20676, 8, 60000, 1, 42000) : 0 in
  let r3 = r2 == 0 ? check_rc(b, 20685, 2, 60000, 1, 60000) : 0 in
  let r4 = r3 == 0 ? check_rc(b, 20674, 1, 1, 1, 1) : 0 in
  let r5 = r4 == 0 ? check_rc(b, 20672, 1, 0, 1, 0) : 0 in
  let r6 = r5 == 0 ? check_rc(b, 20674, 1, 0, 1, 0) : 0 in
  let r7 = r6 == 0 ? check_rc(b, 20688, 7, 2147483647, 1, 2147483000) : 0 in
  let r8 = r7 == 0 ? check_rc(b, 20696, 7, 2147483647, 1, 2147483647) : 0 in
  let r9 = r8 == 0 ? check_rc(b, 20704, 2, 0, 2, 0) : 0 in
  let r10 = r9 == 0 ? check_rc(b, 20707, 3, 60000, 2, 0) : 0 in
  let r11 = r10 == 0 ? check_rc(b, 20711, 4, 60000, 2, 0) : 0 in
  let r12 = r11 == 0 ? check_rc(b, 20716, 2, 60000, 2, 0) : 0 in
  let r13 = r12 == 0 ? check_rc(b, 20138, 0, 60000, 2, 0) : 0 in
  let r14 = r13 == 0 ? check_rc(b, 20719, 1, (0 - 1), 3, 0) : 0 in
  let r15 = r14 == 0 ? check_rc(b, 20721, 29, 60000, 1, 4211) : 0 in
  let r16 = r15 == 0 ? check_rc(b, 20751, 30, 60000, 1, 4211) : 0 in
  let r17 = r16 == 0 ? check_rc(b, 20782, 24, 60000, 1, 4211) : 0 in
  let r18 = r17 == 0 ? check_rc(b, 20807, 29, 60000, 1, 0) : 0 in
  let r19 = r18 == 0 ? check_rc(b, 20837, 30, 60000, 1, 0) : 0 in
  let r20 = r19 == 0 ? check_rc(b, 20868, 24, 60000, 1, 0) : 0 in
  let r21 = r20 == 0 ? check_rc(b, 20893, 29, 60000, 1, 60000) : 0 in
  let r22 = r21 == 0 ? check_rc(b, 20923, 29, 60000, 5, 0) : 0 in
  r22 == 0 ? 23 : (0 - 1);

effect(mmap)
fn test_yb_all(b:int) -> int =
  let r0 = check_yb(b, 20953, 30, 1797770096789, 3375693296000) in
  let r1 = r0 == 0 ? check_yb(b, 20984, 30, 1797770096789, 219933297000) : 0 in
  let r2 = r1 == 0 ? check_yb(b, 21015, 31, 1797770096789, 219974400000) : 0 in
  let r3 = r2 == 0 ? check_yb(b, 21047, 30, 1798761600000, 3376684800000) : 0 in
  let r4 = r3 == 0 ? check_yb(b, 21078, 32, 2524608000000, 4070908800000) : 0 in
  let r5 = r4 == 0 ? check_yb(b, 21111, 32, 2524521600000, 946684800000) : 0 in
  let r6 = r5 == 0 ? check_yb(b, 21144, 30, 2524608000000, 4102444800000) : 0 in
  r6 == 0 ? 7 : (0 - 1);

effect(mmap)
fn fill_9_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, 55000 + i, 57) in
  (b) + (z & 0);

effect(mmap)
fn test_d1000(b:int) -> int =
  let b1 = iterate(fill_9_step, 1000, b) in
  let z0 = buf_set_byte(b1, 56000, 0) in
  let s1 = z0 != 999999999 ? parse_retry_after(b1, 55000, 1000, 1797770096789, 60000) : 0 in
  (s1 != 1 || rd64(b1, 1976) != 60000) ? (0 - 1) : (
    let z1 = buf_set_byte(b1, 56000, 120) in
    let z2 = buf_set_byte(b1, 56001, 0) + (z1 & 0) in
    let s2 = z2 != 999999999 ? parse_retry_after(b1, 55000, 1001, 1797770096789, 60000) : 0 in
    (s2 != 2 || rd64(b1, 1976) != 0) ? (0 - 1) : 2
  );

effect(mmap)
fn test_http_date_fixture(b:int) -> int =
  let n1 = test_inv_all(b) in
  let n2 = n1 >= 0 ? test_d1000(b) : (0 - 1) in
  let n3 = n2 >= 0 ? test_rc_all(b) : (0 - 1) in
  let n4 = n3 >= 0 ? test_yb_all(b) : (0 - 1) in
  n4 >= 0 ? (n1 + n2 + n3 + n4) : (0 - 1);

fn tp_tgt_eq(b:int, a:int, c:int) -> int =
  cstr_eq(b, rd64(b, a), rd64(b, c)) == 0 ? 0 : (
    let an = rd64(b, a + 8) in
    let cn = rd64(b, c + 8) in
    (an == 0) != (cn == 0) ? 0 : (
      (an != 0 && cstr_eq(b, an, cn) == 0) ? 0 : (
        rd64(b, a + 16) == rd64(b, c + 16) ? 1 : 0
      )
    )
  );

effect(mmap)
fn tp_val_tgt_inner(b:int, bi:int) -> int =
  rd64(b, 3000) != 0 ? b : (
    let base = rd64(b, 3008) in
    let ai = rd64(b, 3016) in
    bi <= ai ? b : (
      tp_tgt_eq(b, base + ai * 24, base + bi * 24) != 0 ? (
        let z = wr64(b, 3000, 1) in z != 999999999 ? b : b
      ) : b
    )
  );

effect(mmap)
fn tp_val_tgt_step(b:int, ai:int) -> int =
  rd64(b, 3000) != 0 ? b : (
    let base = rd64(b, 3008) in
    let nt = rd64(b, 3024) in
    let t = base + ai * 24 in
    let tf = rd64(b, t) in
    (tf == 0 || buf_byte(b, tf) == 0) ? (let z = wr64(b, 3000, 1) in z != 999999999 ? b : b) : (
      (rd64(b, t + 8) == 0 && rd64(b, t + 16) != 0) ? (let z = wr64(b, 3000, 1) in z != 999999999 ? b : b) : (
        let z = wr64(b, 3016, ai) in
        z != 999999999 ? iterate(tp_val_tgt_inner, nt, b) : b
      )
    )
  );

effect(mmap)
fn tp_val_cat_inner(b:int, ji:int) -> int =
  rd64(b, 3000) != 0 ? b : (
    let cat = rd64(b, 3032) in
    let ii = rd64(b, 3040) in
    ji <= ii ? b : (
      cstr_eq(b, rd64(b, cat + ii * 24), rd64(b, cat + ji * 24)) != 0 ? (
        let z = wr64(b, 3000, 1) in z != 999999999 ? b : b
      ) : b
    )
  );

effect(mmap)
fn tp_val_cat_step(b:int, ii:int) -> int =
  rd64(b, 3000) != 0 ? b : (
    let cat = rd64(b, 3032) in
    let ncat = rd64(b, 3048) in
    let id = rd64(b, cat + ii * 24) in
    (id == 0 || buf_byte(b, id) == 0) ? (let z = wr64(b, 3000, 1) in z != 999999999 ? b : b) : (
      let z = wr64(b, 3040, ii) in
      let b1 = z != 999999999 ? iterate(tp_val_cat_inner, ncat, b) : b in
      rd64(b1, 3000) != 0 ? b1 : (
        let nt = rd64(b1, cat + ii * 24 + 16) in
        let tbase = rd64(b1, cat + ii * 24 + 8) in
        let z2 = wr64(b1, 3008, tbase) + wr64(b1, 3024, nt) in
        z2 != 999999999 ? iterate(tp_val_tgt_step, nt, b1) : b1
      )
    )
  );

effect(mmap)
fn tp_validate_catalog(b:int, cat:int, ncat:int) -> int =
  let z = wr64(b, 3000, 0) + wr64(b, 3032, cat) + wr64(b, 3048, ncat) in
  let b1 = z != 999999999 ? iterate(tp_val_cat_step, ncat, b) : b in
  rd64(b1, 3000) != 0 ? (0 - 1) : 0;

fn tp_in_2(b:int, s:int, a0:int, a1:int) -> int =
  ((a0 != 0 && cstr_eq(b, s, a0) != 0) || (a1 != 0 && cstr_eq(b, s, a1) != 0)) ? 1 : 0;


effect(mmap)
fn tp_find_in_cur_step(b:int, j:int) -> int =
  rd64(b, 3128) != 0 ? b : (
    let cur = rd64(b, 3112) in
    let oid = rd64(b, 3136) in
    cstr_eq(b, rd64(b, cur + j * 24), oid) != 0 ? (let z = wr64(b, 3128, 1) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn tp_rem_step(b:int, i:int) -> int =
  let old = rd64(b, 3104) in
  let ncur = rd64(b, 3120) in
  let oid = rd64(b, old + i * 24) in
  let z = wr64(b, 3128, 0) + wr64(b, 3136, oid) in
  let b1 = z != 999999999 ? iterate(tp_find_in_cur_step, ncur, b) : b in
  rd64(b1, 3128) == 0 ? (let w = wr64(b1, 3144, rd64(b1, 3144) + 1) in w != 999999999 ? b1 : b1) : b1;

effect(mmap)
fn tp_find_old_step(b:int, j:int) -> int =
  rd64(b, 3152) >= 0 ? b : (
    let old = rd64(b, 3104) in
    let tid = rd64(b, 3160) in
    cstr_eq(b, rd64(b, old + j * 24), tid) != 0 ? (let z = wr64(b, 3152, j) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn tp_scan_nodes_step(b:int, n:int) -> int =
  let nbase = rd64(b, 3200) in
  let tgf = rd64(b, 3208) in
  let tgn = rd64(b, 3216) in
  let tgo = rd64(b, 3224) in
  let nd = nbase + n * 32 in
  (cstr_eq(b, rd64(b, nd + 8), tgf) != 0 &&
   cstr_eq(b, rd64(b, nd + 16), tgn) != 0 &&
   (tgo == 0 || rd64(b, nd + 24) == tgo)) ? (
    let cnt = rd64(b, 3232) in
    let nid = rd64(b, nd) in
    let hit = tp_in_2(b, nid, rd64(b, 3240), rd64(b, 3248)) in
    let z = wr64(b, 3232, tgo == 0 ? (cnt + 1) : 1) in
    let zh = (z != 999999999 && hit != 0) ? wr64(b, 3256, 1) : 0 in
    zh != 999999999 ? b : b
  ) : b;

effect(mmap)
fn tp_file_known_step(b:int, n:int) -> int =
  rd64(b, 3264) != 0 ? b : (
    let nbase = rd64(b, 3200) in
    let tgf = rd64(b, 3208) in
    cstr_eq(b, rd64(b, nbase + n * 32 + 8), tgf) != 0 ? (let z = wr64(b, 3264, 1) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn tp_item_tgt_step(b:int, k:int) -> int =
  let tbase = rd64(b, 3168) in
  let tg = tbase + k * 24 in
  let tgf = rd64(b, tg) in
  let tgn = rd64(b, tg + 8) in
  let tgo = rd64(b, tg + 16) in
  let prio = rd64(b, 3176) in
  let rsn = rd64(b, 3184) in
  tgn != 0 ? (
    let za = wr64(b, 3200, 41000) + wr64(b, 3208, tgf) + wr64(b, 3216, tgn) + wr64(b, 3224, tgo) +
             wr64(b, 3232, 0) + wr64(b, 3240, rd64(b, 3300)) + wr64(b, 3248, 0) + wr64(b, 3256, 0) in
    let ba = za != 999999999 ? iterate(tp_scan_nodes_step, 5, b) : b in
    let ma = rd64(ba, 3232) in
    let ha = rd64(ba, 3256) in
    let zb = (ma + ha) != 999999999 ? (wr64(ba, 3200, 40000) + wr64(ba, 3208, tgf) + wr64(ba, 3216, tgn) + wr64(ba, 3224, tgo) +
             wr64(ba, 3232, 0) + wr64(ba, 3240, rd64(ba, 3308)) + wr64(ba, 3248, rd64(ba, 3316)) + wr64(ba, 3256, 0)) : 0 in
    let bb = zb != 999999999 ? iterate(tp_scan_nodes_step, 6, ba) : ba in
    let mb = rd64(bb, 3232) in
    let hb = rd64(bb, 3256) in
    (ma > 1 || mb > 1 || (ma == 0 && mb == 0)) ? (
      let w = wr64(bb, 3176, prio > 1 ? 1 : prio) + wr64(bb, 3184, rsn | 1) in
      w != 999999999 ? bb : bb
    ) : (
      (ha != 0 || hb != 0) ? (
        let np = prio > 0 ? 0 : prio in
        let nr = (mb == 1 && ma == 0) ? (rsn | 1) : rsn in
        let w = wr64(bb, 3176, np) + wr64(bb, 3184, nr) in
        w != 999999999 ? bb : bb
      ) : (
        (tp_in_2(bb, tgf, rd64(bb, 3324), rd64(bb, 3332)) != 0 || tp_in_2(bb, tgf, rd64(bb, 3340), 0) != 0) ? (
          let w = wr64(bb, 3176, prio > 2 ? 2 : prio) in
          w != 999999999 ? bb : bb
        ) : bb
      )
    )
  ) : (
    let z1 = wr64(b, 3264, 0) + wr64(b, 3200, 41000) + wr64(b, 3208, tgf) in
    let b1 = z1 != 999999999 ? iterate(tp_file_known_step, 5, b) : b in
    let z2 = wr64(b1, 3200, 40000) in
    let b2 = z2 != 999999999 ? iterate(tp_file_known_step, 6, b1) : b1 in
    rd64(b2, 3264) == 0 ? (
      let w = wr64(b2, 3176, prio > 1 ? 1 : prio) + wr64(b2, 3184, rsn | 1) in
      w != 999999999 ? b2 : b2
    ) : (
      (tp_in_2(b2, tgf, rd64(b2, 3324), rd64(b2, 3332)) != 0 || tp_in_2(b2, tgf, rd64(b2, 3340), 0) != 0) ? (
        let w = wr64(b2, 3176, prio > 2 ? 2 : prio) in
        w != 999999999 ? b2 : b2
      ) : b2
    )
  );

effect(mmap)
fn tp_diff_tgt_step(b:int, k:int) -> int =
  rd64(b, 3192) != 0 ? b : (
    tp_tgt_eq(b, rd64(b, 3168) + k * 24, rd64(b, 3272) + k * 24) == 0 ? (
      let z = wr64(b, 3192, 1) in z != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn tp_cur_step(b:int, i:int) -> int =
  let cur = rd64(b, 3112) in
  let old = rd64(b, 3104) in
  let nold = rd64(b, 3352) in
  let tid = rd64(b, cur + i * 24) in
  let tbase = rd64(b, cur + i * 24 + 8) in
  let nt = rd64(b, cur + i * 24 + 16) in
  let z0 = wr64(b, 3176, 3) + wr64(b, 3184, 0) + wr64(b, 3160, tid) + wr64(b, 3168, tbase) in
  let b1 = z0 != 999999999 ? (
    old != 0 ? (
      let zf = wr64(b, 3152, 0 - 1) in
      let bf = zf != 999999999 ? iterate(tp_find_old_step, nold, b) : b in
      let pi = rd64(bf, 3152) in
      pi < 0 ? (
        let w = wr64(bf, 3176, 0) + wr64(bf, 3184, 2) in
        w != 999999999 ? bf : bf
      ) : (
        let pnt = rd64(bf, old + pi * 24 + 16) in
        let ptb = rd64(bf, old + pi * 24 + 8) in
        pnt != nt ? (
          let w = wr64(bf, 3176, 0) + wr64(bf, 3184, 4) in
          w != 999999999 ? bf : bf
        ) : (
          let zd = wr64(bf, 3192, 0) + wr64(bf, 3272, ptb) in
          let bd = zd != 999999999 ? iterate(tp_diff_tgt_step, nt, bf) : bf in
          rd64(bd, 3192) != 0 ? (
            let w = wr64(bd, 3176, 0) + wr64(bd, 3184, 4) in
            w != 999999999 ? bd : bd
          ) : bd
        )
      )
    ) : b
  ) : b in
  let bu = (nt == 0 && rd64(b1, 3176) > 1) ? (
    let w = wr64(b1, 3176, 1) + wr64(b1, 3184, rd64(b1, 3184) | 1) in
    w != 999999999 ? b1 : b1
  ) : b1 in
  let bt = iterate(tp_item_tgt_step, nt, bu) in
  let pr = rd64(bt, 3176) in
  let rs = rd64(bt, 3184) in
  let out = 47000 + i * 24 in
  let zw = wr64(bt, out, tid) + wr64(bt, out + 8, pr) + wr64(bt, out + 16, rs) +
           wr64(bt, 48000 + pr * 8, rd64(bt, 48000 + pr * 8) + 1) in
  (bt) + (zw & 0);

effect(mmap)
fn tp_sort_inner(b:int, j:int) -> int =
  let i = rd64(b, 3280) in
  j <= i ? b : (
    let ai = 47000 + i * 24 in
    let aj = 47000 + j * 24 in
    let pi = rd64(b, ai + 8) in
    let pj = rd64(b, aj + 8) in
    let do_sw = (pj < pi || (pj == pi && cstr_cmp(b, rd64(b, aj), rd64(b, ai)) < 0)) ? 1 : 0 in
    do_sw != 0 ? (
      let tid = rd64(b, ai) in let tpr = rd64(b, ai + 8) in let trs = rd64(b, ai + 16) in
      let jid = rd64(b, aj) in let jpr = rd64(b, aj + 8) in let jrs = rd64(b, aj + 16) in
      let z1 = (tid + tpr + trs + jid + jpr + jrs) != 999999999 ? (wr64(b, ai, jid) + wr64(b, ai + 8, jpr) + wr64(b, ai + 16, jrs)) : 0 in
      let z2 = z1 != 999999999 ? (wr64(b, aj, tid) + wr64(b, aj + 8, tpr) + wr64(b, aj + 16, trs)) : 0 in
      z2 != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn tp_sort_step(b:int, i:int) -> int =
  let z = wr64(b, 3280, i) in
  z != 999999999 ? iterate(tp_sort_inner, rd64(b, 3120), b) : b;

effect(mmap)
fn tp_prioritize(b:int, bh:int, ah:int, db:int, da:int, ff0:int, cur:int, ncur:int, old:int, nold:int) -> int =
  (cstr_eq(b, bh, db) == 0 || cstr_eq(b, ah, da) == 0) ? (0 - 1) : (
    tp_validate_catalog(b, cur, ncur) < 0 ? (0 - 1) : (
      (old != 0 && tp_validate_catalog(b, old, nold) < 0) ? (0 - 1) : (
        let z0 = wr64(b, 48000, 0) + wr64(b, 48008, 0) + wr64(b, 48016, 0) + wr64(b, 48024, 0) +
                 wr64(b, 3144, 0) + wr64(b, 3104, old) + wr64(b, 3352, nold) +
                 wr64(b, 3112, cur) + wr64(b, 3120, ncur) +
                 wr64(b, 3300, 21303) + wr64(b, 3308, 21303) + wr64(b, 3316, 21309) +
                 wr64(b, 3324, 21315) + wr64(b, 3332, 21331) + wr64(b, 3340, ff0) in
        let b1 = (z0 != 999999999 && old != 0) ? iterate(tp_rem_step, nold, b) : b in
        let b2 = iterate(tp_cur_step, ncur, b1) in
        let b3 = iterate(tp_sort_step, ncur, b2) in
        b3 != 999999999 ? 0 : 0
      )
    )
  );

effect(mmap)
fn tp_check_r1(b:int) -> int =
  let c0 = cstr_eq(b, rd64(b, 47000 + 0*24), 21352) in
  let c1 = cstr_eq(b, rd64(b, 47000 + 1*24), 21419) in
  let c2 = cstr_eq(b, rd64(b, 47000 + 2*24), 21427) in
  let c3 = cstr_eq(b, rd64(b, 47000 + 3*24), 21445) in
  let c4 = cstr_eq(b, rd64(b, 47000 + 4*24), 21437) in
  let c5 = cstr_eq(b, rd64(b, 47000 + 5*24), 21414) in
  let c6 = cstr_eq(b, rd64(b, 47000 + 6*24), 21360) in
  let c7 = cstr_eq(b, rd64(b, 47000 + 7*24), 21408) in
  let sum_id = c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 in
  sum_id != 8 ? (0 - 1) : (
    let ok_cnt = (rd64(b, 48000) == 2 && rd64(b, 48008) == 3 && rd64(b, 48016) == 2 && rd64(b, 48024) == 1 && rd64(b, 3144) == 0) ? 1 : 0 in
    let ok_rsn = (rd64(b, 47000 + 1*24 + 16) & 1) != 0 ? 1 : 0 in
    (ok_cnt == 1 && ok_rsn == 1) ? 0 : (0 - 1)
  );

effect(mmap)
fn tp_check_r2(b:int) -> int =
  let c0 = cstr_eq(b, rd64(b, 47000 + 0*24), 21473) in
  let c1 = cstr_eq(b, rd64(b, 47000 + 1*24), 21461) in
  let c2 = cstr_eq(b, rd64(b, 47000 + 2*24), 21467) in
  (c0 + c1 + c2 != 3 || rd64(b, 3144) != 1) ? (0 - 1) : (
    (rd64(b, 47000 + 0*24 + 8) != 0 || (rd64(b, 47000 + 0*24 + 16) & 2) == 0) ? (0 - 1) : (
      (rd64(b, 47000 + 1*24 + 8) != 0 || (rd64(b, 47000 + 1*24 + 16) & 4) == 0) ? (0 - 1) : (
        rd64(b, 47000 + 2*24 + 8) != 2 ? (0 - 1) : 0
      )
    )
  );

effect(mmap)
fn test_priority_contracts(b:int) -> int =
  let s1 = init_tp_before(b) + init_tp_after(b) + init_tp_cur1(b) + init_tp_old2(b) + init_tp_cur2(b) +
           init_tp_dup_id(b) + init_tp_bad_ord(b) + init_tp_dup_tgt(b) + init_tp_empty_id(b) in
  let r1 = s1 != 999999999 ? tp_prioritize(b, 21380, 21394, 21380, 21394, 0, 42000, 8, 0, 0) : (0 - 1) in
  (r1 != 0 || tp_check_r1(b) != 0) ? (0 - 1) : (
    let r2 = tp_prioritize(b, 21380, 21394, 21380, 21394, 21322, 43000, 3, 42500, 3) in
    (r2 != 0 || tp_check_r2(b) != 0) ? (0 - 1) : (
      let f1 = tp_prioritize(b, 21380, 21394, 21380, 21394, 0, 43200, 2, 0, 0) in
      let f2 = tp_prioritize(b, 21380, 21394, 21380, 21394, 0, 43300, 1, 0, 0) in
      let f3 = tp_prioritize(b, 21380, 21394, 21380, 21394, 0, 43400, 1, 0, 0) in
      let f4 = tp_prioritize(b, 21380, 21394, 21380, 21394, 0, 43500, 1, 0, 0) in
      let f5 = tp_prioritize(b, 21380, 21394, 21380, 21398, 0, 42000, 0, 0, 0) in
      (f1 == 0 || f2 == 0 || f3 == 0 || f4 == 0 || f5 == 0) ? (0 - 1) : 7
    )
  );

fn ts_remaining(cap:int, exp:int) -> int = cap <= exp ? 0 : (cap - exp);
fn ts_threshold_bump(x:int) -> int = x == 123456789 ? (x + 1) : x;
fn test_zero_dep_ts_smoke() -> int =
  (ts_remaining(100, 40) != 60 || ts_remaining(40, 100) != 0 || ts_remaining(0, 0) != 0 ||
   ts_threshold_bump(123456789) != 123456790 || ts_threshold_bump(123456788) != 123456788 || ts_threshold_bump(0) != 0 ||
   ts_threshold_bump(123456789) == 123456789) ? (0 - 1) : 4;

effect(mmap)
fn bv_zero_step(b:int, i:int) -> int =
  rd64(b, 3400) == 0 ? b : (
    buf_byte(b, rd64(b, 3408) + i) != 48 ? (let z = wr64(b, 3400, 0) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn bv_is_zero_hash(b:int, h:int) -> int =
  let z = wr64(b, 3400, 1) + wr64(b, 3408, h) in
  let b1 = z != 999999999 ? iterate(bv_zero_step, 64, b) : b in
  (rd64(b1, 3400) != 0 && buf_byte(b1, h + 64) == 0) ? 1 : 0;

effect(mmap)
fn bv_find_step(b:int, j:int) -> int =
  rd64(b, 3424) >= 0 ? b : (
    let base = rd64(b, 3416) in
    let oid = rd64(b, 3432) in
    cstr_eq(b, rd64(b, base + j * 24), oid) != 0 ? (let z = wr64(b, 3424, j) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn bv_check_step(b:int, i:int) -> int =
  let ob = rd64(b, 3440) + i * 24 in
  let oid = rd64(b, ob) in
  let obv = rd64(b, ob + 8) in
  let oav = rd64(b, ob + 16) in
  let zb = wr64(b, 3416, rd64(b, 3448)) + wr64(b, 3424, 0 - 1) + wr64(b, 3432, oid) in
  let bb = zb != 999999999 ? iterate(bv_find_step, rd64(b, 3456), b) : b in
  let bi = rd64(bb, 3424) in
  let za = wr64(bb, 3416, rd64(bb, 3464)) + wr64(bb, 3424, 0 - 1) + wr64(bb, 3432, oid) in
  let ba = za != 999999999 ? iterate(bv_find_step, rd64(bb, 3472), bb) : bb in
  let ai = rd64(ba, 3424) in
  let rbv = bi >= 0 ? rd64(ba, rd64(ba, 3448) + bi * 24 + 8) : 0 in
  let rav = ai >= 0 ? rd64(ba, rd64(ba, 3464) + ai * 24 + 16) : 0 in
  (bi < 0 || ai < 0 || cstr_eq(ba, rbv, obv) == 0 || cstr_eq(ba, rav, oav) == 0) ? (
    let z = wr64(ba, 3480, 1) + wr64(ba, 3488, rd64(ba, 3488) | (1 << i)) in
    let z2 = (z != 999999999 && ai >= 0) ? (wr64(ba, 3496, oav) + wr64(ba, 3504, rav)) : 0 in
    z2 != 999999999 ? ba : ba
  ) : ba;

effect(mmap)
fn verify_behavior(b:int, gb:int, ga:int, rb:int, ra:int, orcl:int, rbase:int, nrb:int, abase:int, nra:int) -> int =
  (bv_is_zero_hash(b, gb) != 0 || bv_is_zero_hash(b, ga) != 0) ? (0 - 2) : (
    (cstr_eq(b, gb, rb) == 0 || cstr_eq(b, ga, ra) == 0) ? (0 - 1) : (
      (nrb == 0 || nra == 0) ? 2 : (
        let z = wr64(b, 3440, orcl) + wr64(b, 3448, rbase) + wr64(b, 3456, nrb) +
                wr64(b, 3464, abase) + wr64(b, 3472, nra) +
                wr64(b, 3480, 0) + wr64(b, 3488, 0) + wr64(b, 3496, 0) + wr64(b, 3504, 0) in
        let b1 = z != 999999999 ? iterate(bv_check_step, 2, b) : b in
        rd64(b1, 3480) != 0 ? 1 : 0
      )
    )
  );

effect(mmap)
fn test_behavior_contracts(b:int) -> int =
  let si = init_bv_oracle(b) + init_bv_rec_a(b) + init_bv_rec_b(b) + init_bv_rec_miss(b) + init_bv_or_chg(b) + init_bv_or_bad(b) in
  let ha = 21488 in let hb = 21553 in let h0 = 21618 in
  si == 999999999 ? (0 - 1) : (
    verify_behavior(b, ha, ha, ha, ha, 50000, 50200, 2, 50200, 2) != 0 ? (0 - 1) : (
      let v2 = verify_behavior(b, ha, hb, ha, hb, 50000, 50200, 2, 50400, 2) in
      (v2 != 1 || rd64(b, 3488) != 3 || cstr_eq(b, rd64(b, 3496), 21724) == 0 || cstr_eq(b, rd64(b, 3504), 21727) == 0) ? (0 - 1) : (
        verify_behavior(b, ha, hb, ha, hb, 50000, 50200, 2, 50600, 1) != 1 ? (0 - 1) : (
          verify_behavior(b, ha, ha, ha, ha, 50000, 50200, 2, 0, 0) != 2 ? (0 - 1) : (
            verify_behavior(b, ha, hb, ha, ha, 50000, 50200, 2, 50200, 2) != (0 - 1) ? (0 - 1) : (
              verify_behavior(b, h0, hb, h0, hb, 50000, 50200, 2, 50400, 2) != (0 - 2) ? (0 - 1) : (
                verify_behavior(b, ha, hb, ha, hb, 50800, 50200, 2, 50400, 2) != 0 ? (0 - 1) : (
                  verify_behavior(b, ha, ha, ha, ha, 51000, 50200, 2, 50200, 2) != 1 ? (0 - 1) : 8
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap)
fn copy_b_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 1824) + i, buf_byte(b, rd64(b, 1816) + i)) in
  (b) + (z & 0);

effect(mmap, openat, fstat, close)
fn check_one_mjs(b:int, rel_off:int, rel_ln:int) -> int =
  let rl = rd64(b, 3600) in
  (rl + 1 + rel_ln + 1 > 1024) ? (0 - 1) : (
    let need_sl = (rl > 0 && buf_byte(b, 512 + rl - 1) != 47) ? 1 : 0 in
    let p = 512 + rl in
    let zs = need_sl != 0 ? buf_set_byte(b, p, 47) : 0 in
    let dst = p + need_sl in
    let zc = zs != 999999999 ? (wr64(b, 1816, rel_off) + wr64(b, 1824, dst)) : 0 in
    let b1 = zc != 999999999 ? iterate(copy_b_step, rel_ln, b) : b in
    let zn = buf_set_byte(b1, dst + rel_ln, 0) in
    let fd = zn != 999999999 ? sys_openat(0 - 100, b1 + 512, 655360, 0) : (0 - 1) in
    fd < 0 ? (0 - 1) : (
      let sr = sys_fstat(fd, b1 + 3700) in
      let cl = sys_close(fd) in
      (sr < 0 || cl < 0) ? (0 - 1) : (
        let mode = rd32(b1, 3700 + 24) in
        let sz = rd64(b1, 3700 + 48) in
        ((mode & 61440) != 32768 || sz == 0) ? (0 - 1) : 0
      )
    )
  );

effect(mmap, openat, fstat, close)
fn verify_tracked_mjs_files(b:int) -> int =
  let rl = copy_argv_z(b, 2, 512, 500) in
  let zr = wr64(b, 3600, rl) in
  zr == 999999999 ? (0 - 1) : (
  let r0 = check_one_mjs(b, 21175, 34) in
  let r1 = r0 == 0 ? check_one_mjs(b, 21210, 27) : (0 - 1) in
  let r2 = r1 == 0 ? check_one_mjs(b, 21238, 41) : (0 - 1) in
  let r3 = r2 == 0 ? check_one_mjs(b, 21280, 22) : (0 - 1) in
  r3 == 0 ? 4 : (0 - 1)
  );

effect(mmap, clock_gettime)
fn now_ms(b:int) -> int =
  let z = wr64(b, 3900, 0) + wr64(b, 3908, 0) in
  let r = z != 999999999 ? sys_clock_gettime(1, b + 3900) : 0 in
  r != 999999999 ? (rd64(b, 3900) * 1000 + rd64(b, 3908) / 1000000) : 0;

effect(mmap, write)
fn err_lit_exit(b:int, l:int, code:int) -> int =
  let w = sys_write(2, b + 2100, l) in
  (code) + (w & 0);

effect(mmap, openat, fstat, close, clock_gettime, write)
fn dispatch(b:int, ac:int) -> int =
  let ip = init_pool(b) in
  let l1 = ip != 999999999 ? copy_argv_z(b, 1, 0, 255) : 0 in
  let lm1 = lit_m_phd(b, 2100) in
  (l1 == lm1 && mem_eq(b, 0, 2100, lm1) != 0) ? (
    ac < 4 ? err_lit_exit(b, lit_fail_args(b, 2100), 2) : (
      let l2 = copy_argv_z(b, 2, 1000, 1020) in
      let l3 = copy_argv_z(b, 3, 256, 63) in
      parse_i64_buf(b, 256, l3, 3920) < 0 ? err_lit_exit(b, lit_fail_now(b, 2100), 2) : (
        let st = parse_http_date_strict(b, 1000, l2, rd64(b, 3920)) in
        let z0 = wr64(b, 1900, 0) in
        st != 1 ? (
          let lp = z0 != 999999999 ? lit_err_st(b, 2100) : 0 in
          let o1 = out_slice(b, 2100, lp) in
          let o2 = o1 != 999999999 ? out_i64(b, st) : 0 in
          let o3 = o2 != 999999999 ? out_byte(b, 10) : 0 in
          let f = o3 != 999999999 ? out_flush(b) : 0 in
          f != 999999999 ? st : st
        ) : (
          let o1 = z0 != 999999999 ? out_i64(b, rd64(b, 1936)) : 0 in
          let o2 = o1 != 999999999 ? out_byte(b, 10) : 0 in
          let f = o2 != 999999999 ? out_flush(b) : 0 in
          f != 999999999 ? 0 : 0
        )
      )
    )
  ) : (
    let lm2 = lit_m_ra(b, 2100) in
    (l1 == lm2 && mem_eq(b, 0, 2100, lm2) != 0) ? (
      ac < 5 ? err_lit_exit(b, lit_fail_args(b, 2100), 2) : (
        let l2 = copy_argv_z(b, 2, 1000, 1020) in
        let l3 = copy_argv_z(b, 3, 256, 63) in
        let l4 = copy_argv_z(b, 4, 320, 63) in
        (parse_i64_buf(b, 256, l3, 3920) < 0 || parse_i64_buf(b, 320, l4, 3928) < 0) ?
          err_lit_exit(b, lit_fail_num(b, 2100), 2) : (
            let st = parse_retry_after(b, 1000, l2, rd64(b, 3920), rd64(b, 3928)) in
            let z0 = wr64(b, 1900, 0) in
            let lp = z0 != 999999999 ? lit_status(b, 2100) : 0 in
            let o1 = out_slice(b, 2100, lp) in
            let o2 = o1 != 999999999 ? out_i64(b, st) : 0 in
            let lw = o2 != 999999999 ? lit_wait(b, 2100) : 0 in
            let o3 = out_slice(b, 2100, lw) in
            let o4 = o3 != 999999999 ? out_i64(b, rd64(b, 1976)) : 0 in
            let o5 = o4 != 999999999 ? out_byte(b, 10) : 0 in
            let f = o5 != 999999999 ? out_flush(b) : 0 in
            f != 999999999 ? 0 : 0
          )
      )
    ) : (
      let lm3 = lit_m_st(b, 2100) in
      (l1 == lm3 && mem_eq(b, 0, 2100, lm3) != 0) ? (
        let d = test_http_date_fixture(b) in
        d < 0 ? err_lit_exit(b, lit_fail_hd(b, 2100), 10) : (
          let p = test_priority_contracts(b) in
          p < 0 ? err_lit_exit(b, lit_fail_pr(b, 2100), 11) : (
            let t = test_zero_dep_ts_smoke() in
            t < 0 ? err_lit_exit(b, lit_fail_ts(b, 2100), 12) : (
              let bv = test_behavior_contracts(b) in
              bv < 0 ? err_lit_exit(b, lit_fail_bv(b, 2100), 13) : (
                let z0 = wr64(b, 1900, 0) in
                let o0 = z0 != 999999999 ? out_slice(b, 2100, lit_st_pfx(b, 2100)) : 0 in
                let o1 = o0 != 999999999 ? out_u64(b, d) : 0 in
                let o2 = o1 != 999999999 ? out_slice(b, 2100, lit_prio(b, 2100)) : 0 in
                let o3 = o2 != 999999999 ? out_u64(b, p) : 0 in
                let o4 = o3 != 999999999 ? out_slice(b, 2100, lit_tssm(b, 2100)) : 0 in
                let o5 = o4 != 999999999 ? out_u64(b, t) : 0 in
                let o6 = o5 != 999999999 ? out_slice(b, 2100, lit_beh(b, 2100)) : 0 in
                let o7 = o6 != 999999999 ? out_u64(b, bv) : 0 in
                let o8 = o7 != 999999999 ? out_slice(b, 2100, lit_st_end(b, 2100)) : 0 in
                let f = o8 != 999999999 ? out_flush(b) : 0 in
                f != 999999999 ? 0 : 0
              )
            )
          )
        )
      ) : (
        let lm4 = lit_m_va(b, 2100) in
        (l1 == lm4 && mem_eq(b, 0, 2100, lm4) != 0) ? (
          ac < 3 ? err_lit_exit(b, lit_fail_usage_va(b, 2100), 2) : (
            let t0 = now_ms(b) in
            let d = test_http_date_fixture(b) in
            d < 0 ? err_lit_exit(b, lit_fail_hd(b, 2100), 10) : (
              let p = test_priority_contracts(b) in
              p < 0 ? err_lit_exit(b, lit_fail_pr(b, 2100), 11) : (
                let t = test_zero_dep_ts_smoke() in
                t < 0 ? err_lit_exit(b, lit_fail_ts(b, 2100), 12) : (
                  let bv = test_behavior_contracts(b) in
                  bv < 0 ? err_lit_exit(b, lit_fail_bv(b, 2100), 13) : (
                    let mf = verify_tracked_mjs_files(b) in
                    mf < 0 ? err_lit_exit(b, lit_fail_mjs(b, 2100), 14) : (
                      let dt = now_ms(b) - t0 in
                      let z0 = wr64(b, 1900, 0) in
                      let o0 = z0 != 999999999 ? out_slice(b, 2100, lit_va_pfx(b, 2100)) : 0 in
                      let o1 = o0 != 999999999 ? out_u64(b, d) : 0 in
                      let o2 = o1 != 999999999 ? out_slice(b, 2100, lit_prio(b, 2100)) : 0 in
                      let o3 = o2 != 999999999 ? out_u64(b, p) : 0 in
                      let o4 = o3 != 999999999 ? out_slice(b, 2100, lit_tssm(b, 2100)) : 0 in
                      let o5 = o4 != 999999999 ? out_u64(b, t) : 0 in
                      let o6 = o5 != 999999999 ? out_slice(b, 2100, lit_beh(b, 2100)) : 0 in
                      let o7 = o6 != 999999999 ? out_u64(b, bv) : 0 in
                      let o8 = o7 != 999999999 ? out_slice(b, 2100, lit_files(b, 2100)) : 0 in
                      let o9 = o8 != 999999999 ? out_u64(b, mf) : 0 in
                      let oa = o9 != 999999999 ? out_slice(b, 2100, lit_elap(b, 2100)) : 0 in
                      let ob = oa != 999999999 ? out_u64(b, dt) : 0 in
                      let oc = ob != 999999999 ? out_slice(b, 2100, lit_va_end(b, 2100)) : 0 in
                      let f = oc != 999999999 ? out_flush(b) : 0 in
                      f != 999999999 ? 0 : 0
                    )
                  )
                )
              )
            )
          )
        ) : err_lit_exit(b, lit_fail_unk(b, 2100), 2)
      )
    )
  );

effect(mmap, openat, fstat, close, clock_gettime, write)
fn main(x:int) -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac < 2 ? err_lit_exit(b, lit_usage(b, 2100), 2) : dispatch(b, ac);
