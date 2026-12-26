
fn rd64_step(acc:int, i:int, b:int, off:int) -> int =
  acc | (buf_byte(b, off + i) << (i << 3));

fn rd64(b:int, off:int) -> int =
  iterate(rd64_step, 8, 0, b, off);

fn wr64_step(acc:int, i:int, b:int, off:int, v:int) -> int =
  buf_set_byte(b, off + i, (v >> (i << 3)) & 255) + (acc & 0);

fn wr64(b:int, off:int, v:int) -> int =
  iterate(wr64_step, 8, 0, b, off, v) & 0;

fn be16(b:int, off:int) -> int =
  (buf_byte(b, off) << 8) | buf_byte(b, off + 1);

fn be32(b:int, off:int) -> int =
  (buf_byte(b, off) << 24) |
  (buf_byte(b, off + 1) << 16) |
  (buf_byte(b, off + 2) << 8) |
  buf_byte(b, off + 3);

effect(mmap)
fn lit_fail_pfx(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 83) in
  let z1 = buf_set_byte(b, off + 1, 81) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 76) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 73) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 84) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 69) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 82) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 79) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 70) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 65) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 73) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 76) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 32) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 114) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 101) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 97) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 115) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 111) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 110) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 61) + (z20 & 0) in
  22 + (z21 & 0);

effect(mmap)
fn lit_nl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 10) in
  1 + (z0 & 0);

effect(mmap)
fn lit_r_usage(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 117) in
  let z1 = buf_set_byte(b, off + 1, 115) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 103) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 109) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 105) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 115) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 115) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 105) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 110) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 103) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 95) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 112) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 97) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 116) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 104) + (z16 & 0) in
  18 + (z17 & 0);

effect(mmap)
fn lit_r_open(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 111) in
  let z1 = buf_set_byte(b, off + 1, 112) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 101) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 110) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 102) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 105) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 108) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 100) + (z9 & 0) in
  11 + (z10 & 0);

effect(mmap)
fn lit_r_fstat(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 102) in
  let z1 = buf_set_byte(b, off + 1, 115) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 116) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 97) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 102) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 97) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 105) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 108) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 101) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 100) + (z10 & 0) in
  12 + (z11 & 0);

effect(mmap)
fn lit_r_small(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 102) in
  let z1 = buf_set_byte(b, off + 1, 105) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 108) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 116) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 111) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 111) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 115) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 109) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 108) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 108) + (z12 & 0) in
  14 + (z13 & 0);

effect(mmap)
fn lit_r_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 104) in
  let z1 = buf_set_byte(b, off + 1, 100) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 114) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 100) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 102) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 105) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 108) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 101) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 100) + (z13 & 0) in
  15 + (z14 & 0);

effect(mmap)
fn lit_r_magic(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = buf_set_byte(b, off + 1, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 109) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 103) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 105) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 99) + (z7 & 0) in
  9 + (z8 & 0);

effect(mmap)
fn lit_r_ps(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = buf_set_byte(b, off + 1, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 112) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 103) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 115) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 105) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 122) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 101) + (z11 & 0) in
  13 + (z12 & 0);

effect(mmap)
fn lit_r_fmt(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = buf_set_byte(b, off + 1, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 102) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 114) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 109) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 97) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 118) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 114) + (z12 & 0) in
  14 + (z13 & 0);

effect(mmap)
fn lit_r_frac(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = buf_set_byte(b, off + 1, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 112) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 121) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 108) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 111) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 97) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 100) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 102) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 114) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 97) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 99) + (z14 & 0) in
  16 + (z15 & 0);

effect(mmap)
fn lit_r_usable(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = buf_set_byte(b, off + 1, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 117) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 115) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 98) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 108) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 115) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 105) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 122) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  15 + (z14 & 0);

effect(mmap)
fn lit_r_trunc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 116) in
  let z1 = buf_set_byte(b, off + 1, 114) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 117) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 110) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 99) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 116) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 100) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 100) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 98) + (z10 & 0) in
  12 + (z11 & 0);

effect(mmap)
fn lit_r_enc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = buf_set_byte(b, off + 1, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 110) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 99) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 111) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 100) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 105) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 110) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 103) + (z10 & 0) in
  12 + (z11 & 0);

effect(mmap)
fn lit_r_depth(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = buf_set_byte(b, off + 1, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 100) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 112) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 104) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 120) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 99) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 101) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 100) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 101) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 100) + (z18 & 0) in
  20 + (z19 & 0);

effect(mmap)
fn lit_r_poob(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = buf_set_byte(b, off + 1, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 112) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 97) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 103) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 111) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 111) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 98) + (z12 & 0) in
  14 + (z13 & 0);

effect(mmap)
fn lit_r_pread(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = buf_set_byte(b, off + 1, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 112) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 97) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 103) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 114) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 97) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 100) + (z13 & 0) in
  15 + (z14 & 0);

effect(mmap)
fn lit_r_ptype(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = buf_set_byte(b, off + 1, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 98) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 97) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 100) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 112) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 116) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 121) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 112) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  15 + (z14 & 0);

effect(mmap)
fn lit_r_cpoob(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 99) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 108) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 108) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 112) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 116) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 114) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 111) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 111) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 98) + (z10 & 0) in
  12 + (z11 & 0);

effect(mmap)
fn lit_r_coob(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 99) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 108) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 108) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 102) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 102) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 111) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 111) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 98) + (z10 & 0) in
  12 + (z11 & 0);

effect(mmap)
fn lit_r_icoob(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 105) in
  let z1 = buf_set_byte(b, off + 1, 110) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 116) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 114) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 105) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 111) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 114) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 99) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 101) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 108) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 108) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 95) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 111) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 111) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 98) + (z15 & 0) in
  17 + (z16 & 0);

effect(mmap)
fn lit_r_ovf_oob(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 111) in
  let z1 = buf_set_byte(b, off + 1, 118) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 102) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 112) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 116) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 114) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 111) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 111) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 98) + (z9 & 0) in
  11 + (z10 & 0);

effect(mmap)
fn lit_r_ovf_inv(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 111) in
  let z1 = buf_set_byte(b, off + 1, 118) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 101) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 114) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 102) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 108) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 111) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 119) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 99) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 104) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 105) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 110) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 95) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 105) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 110) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 118) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 97) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 108) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 105) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 100) + (z20 & 0) in
  22 + (z21 & 0);

effect(mmap)
fn lit_r_ovf_seek(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 111) in
  let z1 = buf_set_byte(b, off + 1, 118) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 101) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 114) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 102) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 108) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 111) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 119) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 115) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 101) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 101) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 107) + (z11 & 0) in
  13 + (z12 & 0);

effect(mmap)
fn lit_r_ovf_read(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 111) in
  let z1 = buf_set_byte(b, off + 1, 118) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 101) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 114) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 102) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 108) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 111) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 119) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 114) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 101) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 100) + (z11 & 0) in
  13 + (z12 & 0);

effect(mmap)
fn lit_r_restore(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 114) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 114) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 112) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 97) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 103) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 101) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 95) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 102) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 97) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 105) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 108) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 101) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 100) + (z17 & 0) in
  19 + (z18 & 0);

effect(mmap)
fn lit_r_stack(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = buf_set_byte(b, off + 1, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 114) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 97) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 99) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 107) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 111) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 118) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 114) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 102) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 108) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 111) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 119) + (z18 & 0) in
  20 + (z19 & 0);

effect(mmap)
fn lit_ok_pages(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 83) in
  let z1 = buf_set_byte(b, off + 1, 81) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 76) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 73) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 84) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 69) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 82) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 79) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 79) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 75) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 32) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 112) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 97) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 103) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 101) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 115) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 61) + (z17 & 0) in
  19 + (z18 & 0);

effect(mmap)
fn lit_ok_ps(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 112) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 103) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 105) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 122) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 61) + (z9 & 0) in
  11 + (z10 & 0);

effect(mmap)
fn lit_ok_tbl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 116) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 98) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 108) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 61) + (z6 & 0) in
  8 + (z7 & 0);

effect(mmap)
fn lit_ok_idx(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 105) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 110) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 100) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 120) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 115) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 61) + (z7 & 0) in
  9 + (z8 & 0);

effect(mmap)
fn lit_ok_bt(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 98) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 116) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 114) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 112) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 97) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 103) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 101) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 115) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 61) + (z11 & 0) in
  13 + (z12 & 0);

effect(mmap)
fn lit_ok_ovf(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 118) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 114) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 102) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 108) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 111) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 119) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 99) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 104) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 105) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 110) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 115) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 61) + (z15 & 0) in
  17 + (z16 & 0);

effect(mmap)
fn lit_ok_enc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 110) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 99) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 61) + (z3 & 0) in
  5 + (z4 & 0);

effect(mmap)
fn lit_ok_cc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 99) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 99) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 109) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 116) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 99) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 104) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 61) + (z8 & 0) in
  10 + (z9 & 0);

effect(mmap)
fn lit_ok_wal(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = buf_set_byte(b, off + 1, 119) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 108) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 109) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 111) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 100) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 101) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 61) + (z8 & 0) in
  10 + (z9 & 0);

effect(mmap)
fn lit_tbl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 116) in
  let z1 = buf_set_byte(b, off + 1, 97) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 98) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 108) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  5 + (z4 & 0);

effect(mmap)
fn lit_idx(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 105) in
  let z1 = buf_set_byte(b, off + 1, 110) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 120) + (z3 & 0) in
  5 + (z4 & 0);

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 1816), i) in
    let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
    c == 0 ? (let w = wr64(b, 1800, 1) in (z + w) != 999999999 ? b : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1816, idx) + wr64(b, 1824, dst) in
  let b1 = iterate(copy_argv_step, maxn, b) + (z & 0) in
  let z2 = buf_set_byte(b1, dst + maxn, 0) in
  b1 + (z2 & 0);

effect(mmap)
fn zero_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 1816) + i, 0) in
  b + (z & 0);

effect(mmap)
fn zero_bytes(b:int, off:int, n:int) -> int =
  let z = wr64(b, 1816, off) in
  let b1 = iterate(zero_step, n, b) + (z & 0) in
  0 + (b1 & 0);

effect(mmap)
fn out_byte(b:int, c:int) -> int =
  let n = rd64(b, 2872) in
  let z = buf_set_byte(b, 300000 + n, c & 255) in
  let w = wr64(b, 2872, n + 1) + (z & 0) in
  0 + (w & 0);

effect(mmap)
fn out_copy_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 1816) + i) in
  let z = out_byte(b, c) in
  b + (z & 0);

effect(mmap)
fn out_slice(b:int, src:int, n:int) -> int =
  let z = wr64(b, 1816, src) in
  let b1 = iterate(out_copy_step, n, b) + (z & 0) in
  0 + (b1 & 0);

effect(mmap)
fn u64_rev_step(b:int, i:int) -> int =
  let dlen = rd64(b, 1808) in
  let c = buf_byte(b, 1400 + (dlen - 1 - i)) in
  let z = out_byte(b, c) in
  b + (z & 0);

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
    b + (f & 0)
  );

effect(mmap)
fn out_u64(b:int, v:int) -> int =
  v == 0 ? out_byte(b, 48) : (
    let z = wr64(b, 1800, 0) + wr64(b, 1808, 0) + wr64(b, 1816, v) in
    let b1 = iterate(u64_digit_step, 24, b) + (z & 0) in
    let dlen = rd64(b1, 1808) in
    let b2 = iterate(u64_rev_step, dlen, b1) in
    0 + (b2 & 0)
  );

effect(mmap, write)
fn die_msg(b:int, reason_len:int) -> int =
  rd64(b, 2672) != 0 ? 2 : (
    let d = wr64(b, 2672, 1) in
    let lp = lit_fail_pfx(b, 2100) + (d & 0) in
    let w1 = sys_write(2, b + 2100, lp) + (lp & 0) in
    let w2 = sys_write(2, b + 2200, reason_len) + (w1 & 0) in
    let ln = lit_nl(b, 2100) + (w2 & 0) in
    let w3 = sys_write(2, b + 2100, 1) + (ln & 0) in
    2 + (w3 & 0)
  );

effect(mmap, read, lseek)
fn read_page(b:int, pno:int) -> int =
  let dbp = rd64(b, 2608) in
  let ps = rd64(b, 2616) in
  let fd = rd64(b, 2600) in
  (pno < 1 || pno > dbp) ? 0 : (
    let off = (pno - 1) * ps in
    let sr = sys_lseek(fd, off, 0) in
    sr != off ? 0 : (
      let rr = sys_read(fd, b + 16384, ps) in
      rr == ps ? 1 : 0
    )
  );

effect(mmap)
fn mark_visited(b:int, pno:int) -> int =
  (pno < 1 || pno > 65536) ? 1 : (
    let idx = (pno - 1) >> 3 in
    let bit = 1 << ((pno - 1) & 7) in
    let cur = buf_byte(b, 4096 + idx) in
    (cur & bit) != 0 ? 0 : (
      let z = buf_set_byte(b, 4096 + idx, cur | bit) in
      1 + (z & 0)
    )
  );

effect(mmap)
fn varint_step(b:int, i:int) -> int =
  rd64(b, 2760) != 0 ? b : (
    let pos = rd64(b, 2744) in
    let lim = rd64(b, 2768) in
    pos >= lim ? (let z = wr64(b, 2760, 1) in b + (z & 0)) : (
      let by = buf_byte(b, 16384 + pos) in
      let acc = (rd64(b, 2752) << 7) | (by & 127) in
      let z = wr64(b, 2744, pos + 1) + wr64(b, 2752, acc) in
      (z != 999999999 && (by & 128) == 0) ? (let d = wr64(b, 2760, 1) in b + (d & 0)) : b
    )
  );

effect(mmap)
fn read_varint(b:int, limit:int) -> int =
  let z = wr64(b, 2752, 0) + wr64(b, 2760, 0) + wr64(b, 2768, limit) in
  let b1 = iterate(varint_step, 8, b) + (z & 0) in
  let done = rd64(b1, 2760) in
  let pos = rd64(b1, 2744) in
  (done == 0 && pos < limit) ? (
    let by = buf_byte(b1, 16384 + pos) in
    let acc = (rd64(b1, 2752) << 8) | by in
    let z2 = wr64(b1, 2744, pos + 1) + wr64(b1, 2752, acc) in
    acc + (z2 & 0)
  ) : rd64(b1, 2752);

fn serial_bytes(st:int) -> int =
  (st == 0 || st == 8 || st == 9) ? 0 : (
    st <= 4 ? st : (
      st == 5 ? 6 : (
        (st == 6 || st == 7) ? 8 : (
          st >= 12 ? ((st - ((st & 1) != 0 ? 13 : 12)) / 2) : (0 - 1)
        )
      )
    )
  );

effect(mmap)
fn eq_lit_step(b:int, i:int) -> int =
  rd64(b, 2896) == 0 ? b : (
    let c1 = buf_byte(b, 16384 + rd64(b, 2904) + i) in
    let c2 = buf_byte(b, 2500 + i) in
    c1 != c2 ? (let z = wr64(b, 2896, 0) in b + (z & 0)) : b
  );

effect(mmap)
fn eq_page_lit(b:int, poff:int, n:int, lit_len:int) -> int =
  n != lit_len ? 0 : (
    let z = wr64(b, 2896, 1) + wr64(b, 2904, poff) in
    let b1 = iterate(eq_lit_step, n, b) + (z & 0) in
    rd64(b1, 2896)
  );

effect(mmap, read, lseek, write)
fn ovf_step(b:int, iter:int) -> int =
  (rd64(b, 2672) != 0 || rd64(b, 2792) != 0) ? b : (
    let cur = rd64(b, 2776) in
    cur == 0 ? (let z = wr64(b, 2792, 1) in b + (z & 0)) : (
      let hops = rd64(b, 2784) in
      let dbp = rd64(b, 2608) in
      (cur > dbp || hops > 16384) ? (
        let lr = lit_r_ovf_inv(b, 2200) in
        let d = die_msg(b, lr) in
        b + (d & 0)
      ) : (
        let ps = rd64(b, 2616) in
        let fd = rd64(b, 2600) in
        let off = (cur - 1) * ps in
        let sr = sys_lseek(fd, off, 0) in
        sr != off ? (
          let lr = lit_r_ovf_seek(b, 2200) in
          let d = die_msg(b, lr) in
          b + (d & 0)
        ) : (
          let rr = sys_read(fd, b + 1300, 4) in
          rr != 4 ? (
            let lr = lit_r_ovf_read(b, 2200) in
            let d = die_msg(b, lr) in
            b + (d & 0)
          ) : (
            let nxt = be32(b, 1300) in
            let z = wr64(b, 2776, nxt) + wr64(b, 2784, hops + 1) in
            b + (z & 0)
          )
        )
      )
    )
  );

effect(mmap, read, lseek, write)
fn check_overflow_chain(b:int, first_ovf:int) -> int =
  let z = wr64(b, 2776, first_ovf) + wr64(b, 2784, 0) + wr64(b, 2792, 0) in
  let b1 = iterate(ovf_step, 16388, b) + (z & 0) in
  rd64(b1, 2672) != 0 ? 0 : (
    let c = rd64(b1, 2640) in
    let w = wr64(b1, 2640, c + 1) in
    1 + (w & 0)
  );

effect(mmap, write)
fn push_frame(b:int, pno:int, is_master:int, depth:int) -> int =
  let sp = rd64(b, 2664) in
  sp >= 8192 ? (
    let lr = lit_r_stack(b, 2200) in
    let d = die_msg(b, lr) in
    0 + (d & 0)
  ) : (
    let off = 90112 + sp * 24 in
    let z = wr64(b, off, pno) + wr64(b, off + 8, is_master) + wr64(b, off + 16, depth) + wr64(b, 2664, sp + 1) in
    1 + (z & 0)
  );

effect(mmap, write)
fn load_ptrs_step(b:int, i:int) -> int =
  rd64(b, 2672) != 0 ? b : (
    let base = rd64(b, 2704) in
    let hsz = rd64(b, 2712) in
    let ps = rd64(b, 2616) in
    let poff = base + hsz + i * 2 in
    poff + 2 > ps ? (
      let lr = lit_r_cpoob(b, 2200) in
      let d = die_msg(b, lr) in
      b + (d & 0)
    ) : (
      let p = be16(b, 16384 + poff) in
      (p < base + hsz || p >= ps) ? (
        let lr = lit_r_coob(b, 2200) in
        let d = die_msg(b, lr) in
        b + (d & 0)
      ) : (
        let z0 = buf_set_byte(b, 81920 + i * 2, p & 255) in
        let z1 = buf_set_byte(b, 81920 + i * 2 + 1, (p >> 8) & 255) + (z0 & 0) in
        b + (z1 & 0)
      )
    )
  );

fn get_ptr(b:int, i:int) -> int =
  buf_byte(b, 81920 + i * 2) | (buf_byte(b, 81920 + i * 2 + 1) << 8);

effect(mmap, write)
fn interior_collect_step(b:int, i:int) -> int =
  rd64(b, 2672) != 0 ? b : (
    let p = get_ptr(b, i) in
    let ps = rd64(b, 2616) in
    p + 4 > ps ? (
      let lr = lit_r_icoob(b, 2200) in
      let d = die_msg(b, lr) in
      b + (d & 0)
    ) : (
      let cp = be32(b, 16384 + p) in
      let nc = rd64(b, 2728) in
      let z = wr64(b, 82944 + nc * 8, cp) + wr64(b, 2728, nc + 1) in
      b + (z & 0)
    )
  );

effect(mmap, write)
fn interior_push_step(b:int, i:int) -> int =
  rd64(b, 2672) != 0 ? b : (
    let nc = rd64(b, 2728) in
    let cp = rd64(b, 82944 + (nc - 1 - i) * 8) in
    let dbp = rd64(b, 2608) in
    (cp >= 1 && cp <= dbp) ? (
      let ok = push_frame(b, cp, rd64(b, 2688), rd64(b, 2696) + 1) in
      b + (ok & 0)
    ) : b
  );

effect(mmap)
fn rp_byte_step(b:int, k:int) -> int =
  let rp = (rd64(b, 2864) << 8) | buf_byte(b, 16384 + rd64(b, 2904) + k) in
  let z = wr64(b, 2864, rp) in
  b + (z & 0);

effect(mmap, read, lseek, write)
fn leaf_cell_step(b:int, i:int) -> int =
  rd64(b, 2672) != 0 ? b : (
    let ps = rd64(b, 2616) in
    let pno = rd64(b, 2680) in
    let is_m = rd64(b, 2688) in
    let x = rd64(b, 2800) in
    let m = rd64(b, 2808) in
    let u = rd64(b, 2624) in
    let ptr = get_ptr(b, i) in
    let wp = wr64(b, 2744, ptr) in
    let plen = read_varint(b, ps) + (wp & 0) in
    let rowid = read_varint(b, ps) + (plen & 0) in
    let pos = rd64(b, 2744) + (rowid & 0) in
    let local0 = plen <= x ? plen : (m + ((plen - m) - ((plen - m) / (u - 4)) * (u - 4))) in
    let local = local0 > x ? m : local0 in
    let o_ok = plen > x ? (
      pos + local + 4 > ps ? (
        let lr = lit_r_ovf_oob(b, 2200) in
        let d = die_msg(b, lr) in
        0 + (d & 0)
      ) : (
        let fovf = be32(b, 16384 + pos + local) in
        let cok = check_overflow_chain(b, fovf) in
        cok == 0 ? 0 : (
          let rpok = read_page(b, pno) in
          rpok == 0 ? (
            let lr = lit_r_restore(b, 2200) in
            let d = die_msg(b, lr) in
            0 + (d & 0)
          ) : 1
        )
      )
    ) : 1 in
    (o_ok == 0 || rd64(b, 2672) != 0) ? b : (
      (is_m != 0 && pos + local <= ps) ? (
        let rstart = pos in
        let lim = rstart + local in
        let hlen = read_varint(b, lim) in
        let hend = rstart + hlen in
        (hend <= ps && hend <= lim) ? (
          let st0 = read_varint(b, hend) in
          let st1 = read_varint(b, hend) + (st0 & 0) in
          let st2 = read_varint(b, hend) + (st1 & 0) in
          let st3 = read_varint(b, hend) + (st2 & 0) in
          let l0 = serial_bytes(st0) in
          let l1 = serial_bytes(st1) in
          let l2 = serial_bytes(st2) in
          let l3 = serial_bytes(st3) in
          (l0 >= 0 && l1 >= 0 && l2 >= 0 && l3 >= 0 && hend + l0 + l1 + l2 + l3 <= lim) ? (
            let lt = lit_tbl(b, 2500) in
            let is_t = eq_page_lit(b, hend, l0, lt) + (lt & 0) in
            let tc = is_t != 0 ? wr64(b, 2648, rd64(b, 2648) + 1) : (
              let li = lit_idx(b, 2500) in
              let is_i = eq_page_lit(b, hend, l0, li) + (li & 0) in
              is_i != 0 ? wr64(b, 2656, rd64(b, 2656) + 1) : 0
            ) in
            let zrp = wr64(b, 2864, 0) + wr64(b, 2904, hend + l0 + l1 + l2) + (tc & 0) in
            let brp = iterate(rp_byte_step, l3, b) + (zrp & 0) in
            let rp = rd64(brp, 2864) in
            let dbp = rd64(brp, 2608) in
            let nr = rd64(brp, 2736) in
            (rp >= 2 && rp <= dbp && nr < 256) ? (
              let z = wr64(brp, 87048 + nr * 8, rp) + wr64(brp, 2736, nr + 1) in
              brp + (z & 0)
            ) : brp
          ) : b
        ) : b
      ) : b
    )
  );

effect(mmap, write)
fn roots_push_step(b:int, i:int) -> int =
  rd64(b, 2672) != 0 ? b : (
    let nr = rd64(b, 2736) in
    let rp = rd64(b, 87048 + (nr - 1 - i) * 8) in
    let ok = push_frame(b, rp, 0, rd64(b, 2696) + 1) in
    b + (ok & 0)
  );

effect(mmap, read, lseek, write)
fn walk_step(b:int, iter:int) -> int =
  (rd64(b, 2672) != 0 || rd64(b, 2664) == 0) ? b : (
    let sp = rd64(b, 2664) - 1 in
    let foff = 90112 + sp * 24 in
    let pno = rd64(b, foff) in
    let is_m = rd64(b, foff + 8) in
    let depth = rd64(b, foff + 16) in
    let ws = wr64(b, 2664, sp) + wr64(b, 2680, pno) + wr64(b, 2688, is_m) + wr64(b, 2696, depth) in
    ws != 999999999 ? (
      depth > 64 ? (
        let lr = lit_r_depth(b, 2200) in
        let d = die_msg(b, lr) in
        b + (d & 0)
      ) : (
        let dbp = rd64(b, 2608) in
        (pno < 1 || pno > dbp) ? (
          let lr = lit_r_poob(b, 2200) in
          let d = die_msg(b, lr) in
          b + (d & 0)
        ) : (
          let nv = mark_visited(b, pno) in
          nv == 0 ? b : (
            let rpok = read_page(b, pno) in
            rpok == 0 ? (
              let lr = lit_r_pread(b, 2200) in
              let d = die_msg(b, lr) in
              b + (d & 0)
            ) : (
              let base = pno == 1 ? 100 : 0 in
              let ptype = buf_byte(b, 16384 + base) in
              (ptype != 2 && ptype != 5 && ptype != 10 && ptype != 13) ? (
                let lr = lit_r_ptype(b, 2200) in
                let d = die_msg(b, lr) in
                b + (d & 0)
              ) : (
                let hsz = (ptype == 2 || ptype == 5) ? 12 : 8 in
                let ncells = be16(b, 16384 + base + 3) in
                let maxc = ncells <= 512 ? ncells : 512 in
                let btp = rd64(b, 2632) in
                let z0 = wr64(b, 2632, btp + 1) + wr64(b, 2704, base) + wr64(b, 2712, hsz) + wr64(b, 2720, maxc) in
                let b1 = iterate(load_ptrs_step, maxc, b) + (z0 & 0) in
                rd64(b1, 2672) != 0 ? b1 : (
                  (ptype == 5 || ptype == 2) ? (
                    let rchild = be32(b1, 16384 + base + 8) in
                    let z1 = wr64(b1, 2728, 0) in
                    let b2 = iterate(interior_collect_step, maxc, b1) + (z1 & 0) in
                    rd64(b2, 2672) != 0 ? b2 : (
                      let nc = rd64(b2, 2728) in
                      let z2 = wr64(b2, 82944 + nc * 8, rchild) + wr64(b2, 2728, nc + 1) in
                      let b3 = iterate(interior_push_step, nc + 1, b2) + (z2 & 0) in
                      b3
                    )
                  ) : (
                    ptype == 13 ? (
                      let u = rd64(b1, 2624) in
                      let x = u - 35 in
                      let m = ((u - 12) * 32) / 255 - 23 in
                      let z1 = wr64(b1, 2800, x) + wr64(b1, 2808, m) + wr64(b1, 2736, 0) in
                      let b2 = iterate(leaf_cell_step, maxc, b1) + (z1 & 0) in
                      (rd64(b2, 2672) != 0 || is_m == 0) ? b2 : (
                        let nr = rd64(b2, 2736) in
                        iterate(roots_push_step, nr, b2)
                      )
                    ) : b1
                  )
                )
              )
            )
          )
        )
      )
    ) : b
  );

effect(mmap, openat, fstat, read, lseek, close, write)
fn run_inspect(b:int) -> int =
  let b1 = copy_argv_z(b, 1, 0, 1020) in
  let fd = sys_openat(0 - 100, b1, 131072, 0) in
  fd < 0 ? (
    let lr = lit_r_open(b1, 2200) in
    die_msg(b1, lr)
  ) : (
    let zf = wr64(b1, 2600, fd) in
    let sr = zf != 999999999 ? sys_fstat(fd, b1 + 1024) : (0 - 1) in
    sr < 0 ? (
      let cl = sys_close(fd) in
      let lr = lit_r_fstat(b1, 2200) + (cl & 0) in
      die_msg(b1, lr)
    ) : (
      let fbytes = rd64(b1, 1024 + 48) in
      fbytes < 100 ? (
        let cl = sys_close(fd) in
        let lr = lit_r_small(b1, 2200) + (cl & 0) in
        die_msg(b1, lr)
      ) : (
        let hr = sys_read(fd, b1 + 1200, 100) in
        hr != 100 ? (
          let cl = sys_close(fd) in
          let lr = lit_r_hdr(b1, 2200) + (cl & 0) in
          die_msg(b1, lr)
        ) : (
          let m0 = be32(b1, 1200) in
          let m1 = be32(b1, 1204) in
          let m2 = be32(b1, 1208) in
          let m3 = be32(b1, 1212) in
          (m0 != 1397836905 || m1 != 1952784486 || m2 != 1869770081 || m3 != 1948267264) ? (
            let cl = sys_close(fd) in
            let lr = lit_r_magic(b1, 2200) + (cl & 0) in
            die_msg(b1, lr)
          ) : (
            let rps = be16(b1, 1216) in
            let ps = rps == 1 ? 65536 : rps in
            (ps < 512 || ps > 65536 || (ps & (ps - 1)) != 0) ? (
              let cl = sys_close(fd) in
              let lr = lit_r_ps(b1, 2200) + (cl & 0) in
              die_msg(b1, lr)
            ) : (
              let wv = buf_byte(b1, 1218) in
              let rv = buf_byte(b1, 1219) in
              let rsv = buf_byte(b1, 1220) in
              ((wv != 1 && wv != 2) || (rv != 1 && rv != 2)) ? (
                let cl = sys_close(fd) in
                let lr = lit_r_fmt(b1, 2200) + (cl & 0) in
                die_msg(b1, lr)
              ) : (
                (buf_byte(b1, 1221) != 64 || buf_byte(b1, 1222) != 32 || buf_byte(b1, 1223) != 32) ? (
                  let cl = sys_close(fd) in
                  let lr = lit_r_frac(b1, 2200) + (cl & 0) in
                  die_msg(b1, lr)
                ) : (
                  let usable = ps - rsv in
                  usable < 480 ? (
                    let cl = sys_close(fd) in
                    let lr = lit_r_usable(b1, 2200) + (cl & 0) in
                    die_msg(b1, lr)
                  ) : (
                    let raw_dbp = be32(b1, 1228) in
                    let dbp = raw_dbp == 0 ? (fbytes / ps) : raw_dbp in
                    dbp * ps > fbytes ? (
                      let cl = sys_close(fd) in
                      let lr = lit_r_trunc(b1, 2200) + (cl & 0) in
                      die_msg(b1, lr)
                    ) : (
                      let cc = be32(b1, 1224) in
                      let vvf = be32(b1, 1292) in
                      let enc = be32(b1, 1256) in
                      (enc != 1 && enc != 2 && enc != 3) ? (
                        let cl = sys_close(fd) in
                        let lr = lit_r_enc(b1, 2200) + (cl & 0) in
                        die_msg(b1, lr)
                      ) : (
                        let zz = zero_bytes(b1, 4096, 8192) in
                        let zg = zz != 999999999 ? (
                          wr64(b1, 2608, dbp) + wr64(b1, 2616, ps) + wr64(b1, 2624, usable) +
                          wr64(b1, 2632, 0) + wr64(b1, 2640, 0) + wr64(b1, 2648, 0) +
                          wr64(b1, 2656, 0) + wr64(b1, 2664, 0) + wr64(b1, 2672, 0) +
                          wr64(b1, 2816, cc) + wr64(b1, 2824, vvf) + wr64(b1, 2832, enc) +
                          wr64(b1, 2840, wv) + wr64(b1, 2848, rv) + wr64(b1, 2872, 0)
                        ) : 0 in
                        let pf = push_frame(b1, 1, 1, 0) + (zg & 0) in
                        let b2 = iterate(walk_step, 131072, b1) + (pf & 0) in
                        let cl = sys_close(fd) in
                        (cl != 999999999 && rd64(b2, 2672) != 0) ? 2 : (
                          let l0 = lit_ok_pages(b2, 2100) in
                          let o0 = out_slice(b2, 2100, l0) + (l0 & 0) in
                          let o1 = out_u64(b2, rd64(b2, 2608)) + (o0 & 0) in
                          let l1 = lit_ok_ps(b2, 2100) + (o1 & 0) in
                          let o2 = out_slice(b2, 2100, l1) + (l1 & 0) in
                          let o3 = out_u64(b2, rd64(b2, 2616)) + (o2 & 0) in
                          let l2 = lit_ok_tbl(b2, 2100) + (o3 & 0) in
                          let o4 = out_slice(b2, 2100, l2) + (l2 & 0) in
                          let o5 = out_u64(b2, rd64(b2, 2648)) + (o4 & 0) in
                          let l3 = lit_ok_idx(b2, 2100) + (o5 & 0) in
                          let o6 = out_slice(b2, 2100, l3) + (l3 & 0) in
                          let o7 = out_u64(b2, rd64(b2, 2656)) + (o6 & 0) in
                          let l4 = lit_ok_bt(b2, 2100) + (o7 & 0) in
                          let o8 = out_slice(b2, 2100, l4) + (l4 & 0) in
                          let o9 = out_u64(b2, rd64(b2, 2632)) + (o8 & 0) in
                          let l5 = lit_ok_ovf(b2, 2100) + (o9 & 0) in
                          let oa = out_slice(b2, 2100, l5) + (l5 & 0) in
                          let ob = out_u64(b2, rd64(b2, 2640)) + (oa & 0) in
                          let l6 = lit_ok_enc(b2, 2100) + (ob & 0) in
                          let oc = out_slice(b2, 2100, l6) + (l6 & 0) in
                          let od = out_u64(b2, rd64(b2, 2832)) + (oc & 0) in
                          let l7 = lit_ok_cc(b2, 2100) + (od & 0) in
                          let oe = out_slice(b2, 2100, l7) + (l7 & 0) in
                          let ccm = rd64(b2, 2816) == rd64(b2, 2824) ? 1 : 0 in
                          let of_ = out_u64(b2, ccm) + (oe & 0) in
                          let l8 = lit_ok_wal(b2, 2100) + (of_ & 0) in
                          let og = out_slice(b2, 2100, l8) + (l8 & 0) in
                          let walm = (rd64(b2, 2840) == 2 && rd64(b2, 2848) == 2) ? 1 : 0 in
                          let oh = out_u64(b2, walm) + (og & 0) in
                          let oi = out_byte(b2, 10) + (oh & 0) in
                          let nw = rd64(b2, 2872) + (oi & 0) in
                          let wr = nw > 0 ? sys_write(1, b2 + 300000, nw) : 0 in
                          0 + (wr & 0)
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, lseek, close, write)
fn main(x:int) -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac < 2 ? (
    let lr = lit_r_usage(b, 2200) in
    die_msg(b, lr)
  ) : run_inspect(b);
