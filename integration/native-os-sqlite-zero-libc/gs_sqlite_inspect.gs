
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn wr64(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, v & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, (v >> 32) & 255) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, (v >> 40) & 255) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, (v >> 48) & 255) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, (v >> 56) & 255) : 0 in
  z7 != 999999999 ? 0 : 0;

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
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 81) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 76) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 73) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 84) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 69) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 82) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 79) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 70) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 65) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 73) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 76) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 32) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 114) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 101) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 97) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 115) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 111) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 110) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 61) : 0 in
  z21 != 999999999 ? 22 : 22;

effect(mmap)
fn lit_nl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 10) in
  z0 != 999999999 ? 1 : 1;

effect(mmap)
fn lit_r_usage(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 117) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 115) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 103) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 109) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 105) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 115) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 110) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 103) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 95) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 112) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 97) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 116) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 104) : 0 in
  z17 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_r_open(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 111) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 112) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 101) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 97) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 105) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 108) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 101) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 100) : 0 in
  z10 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_r_fstat(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 102) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 115) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 116) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 97) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 102) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 97) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 105) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 108) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 101) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 100) : 0 in
  z11 != 999999999 ? 12 : 12;

effect(mmap)
fn lit_r_small(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 102) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 105) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 108) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 111) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 111) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 115) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 109) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 97) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 108) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 108) : 0 in
  z13 != 999999999 ? 14 : 14;

effect(mmap)
fn lit_r_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 104) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 100) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 114) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 114) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 97) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 100) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 102) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 105) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 108) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 100) : 0 in
  z14 != 999999999 ? 15 : 15;

effect(mmap)
fn lit_r_magic(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 97) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 100) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 109) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 105) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 99) : 0 in
  z8 != 999999999 ? 9 : 9;

effect(mmap)
fn lit_r_ps(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 97) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 100) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 112) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 115) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 122) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 101) : 0 in
  z12 != 999999999 ? 13 : 13;

effect(mmap)
fn lit_r_fmt(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 97) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 100) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 102) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 111) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 114) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 109) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 118) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 101) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  z13 != 999999999 ? 14 : 14;

effect(mmap)
fn lit_r_frac(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 97) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 100) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 112) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 121) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 108) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 111) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 97) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 100) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 102) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 97) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 99) : 0 in
  z15 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_r_usable(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 97) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 100) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 117) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 115) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 97) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 98) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 108) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 101) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 115) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 105) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 122) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  z14 != 999999999 ? 15 : 15;

effect(mmap)
fn lit_r_trunc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 114) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 117) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 99) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 100) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 100) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 98) : 0 in
  z11 != 999999999 ? 12 : 12;

effect(mmap)
fn lit_r_enc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 97) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 100) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 110) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 99) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 111) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 100) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 105) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 110) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 103) : 0 in
  z11 != 999999999 ? 12 : 12;

effect(mmap)
fn lit_r_depth(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 116) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 114) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 100) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 112) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 104) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 101) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 120) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 99) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 101) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 100) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 101) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 100) : 0 in
  z19 != 999999999 ? 20 : 20;

effect(mmap)
fn lit_r_poob(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 116) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 114) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 112) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 97) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 103) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 101) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 111) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 98) : 0 in
  z13 != 999999999 ? 14 : 14;

effect(mmap)
fn lit_r_pread(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 116) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 114) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 112) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 97) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 103) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 101) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 114) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 101) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 97) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 100) : 0 in
  z14 != 999999999 ? 15 : 15;

effect(mmap)
fn lit_r_ptype(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 116) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 114) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 98) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 97) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 100) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 112) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 116) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 121) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 112) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  z14 != 999999999 ? 15 : 15;

effect(mmap)
fn lit_r_cpoob(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 99) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 108) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 108) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 112) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 111) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 111) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 98) : 0 in
  z11 != 999999999 ? 12 : 12;

effect(mmap)
fn lit_r_coob(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 99) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 108) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 108) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 111) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 102) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 102) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 111) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 111) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 98) : 0 in
  z11 != 999999999 ? 12 : 12;

effect(mmap)
fn lit_r_icoob(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 105) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 110) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 116) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 114) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 105) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 111) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 99) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 101) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 108) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 108) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 95) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 111) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 111) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 98) : 0 in
  z16 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_r_ovf_oob(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 111) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 118) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 102) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 112) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 114) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 111) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 111) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 98) : 0 in
  z10 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_r_ovf_inv(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 111) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 118) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 101) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 114) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 102) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 111) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 119) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 99) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 104) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 97) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 105) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 110) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 95) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 105) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 110) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 118) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 97) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 108) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 105) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 100) : 0 in
  z21 != 999999999 ? 22 : 22;

effect(mmap)
fn lit_r_ovf_seek(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 111) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 118) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 101) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 114) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 102) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 111) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 119) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 115) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 101) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 101) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 107) : 0 in
  z12 != 999999999 ? 13 : 13;

effect(mmap)
fn lit_r_ovf_read(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 111) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 118) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 101) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 114) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 102) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 111) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 119) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 114) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 101) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 97) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 100) : 0 in
  z12 != 999999999 ? 13 : 13;

effect(mmap)
fn lit_r_restore(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 114) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 111) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 114) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 112) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 97) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 103) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 101) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 95) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 102) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 97) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 105) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 101) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 100) : 0 in
  z18 != 999999999 ? 19 : 19;

effect(mmap)
fn lit_r_stack(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 116) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 114) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 116) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 99) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 107) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 111) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 118) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 114) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 102) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 108) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 111) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 119) : 0 in
  z19 != 999999999 ? 20 : 20;

effect(mmap)
fn lit_ok_pages(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 83) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 81) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 76) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 73) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 84) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 69) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 82) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 79) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 79) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 75) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 32) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 112) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 97) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 103) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 101) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 115) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 61) : 0 in
  z18 != 999999999 ? 19 : 19;

effect(mmap)
fn lit_ok_ps(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 112) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 103) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 105) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 122) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 101) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 61) : 0 in
  z10 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_ok_tbl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 116) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 98) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 61) : 0 in
  z7 != 999999999 ? 8 : 8;

effect(mmap)
fn lit_ok_idx(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 105) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 110) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 100) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 120) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 61) : 0 in
  z8 != 999999999 ? 9 : 9;

effect(mmap)
fn lit_ok_bt(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 98) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 116) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 114) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 112) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 103) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 101) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 115) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 61) : 0 in
  z12 != 999999999 ? 13 : 13;

effect(mmap)
fn lit_ok_ovf(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 118) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 114) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 108) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 111) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 119) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 99) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 104) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 97) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 105) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 110) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 115) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 61) : 0 in
  z16 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_ok_enc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 110) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 99) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 61) : 0 in
  z4 != 999999999 ? 5 : 5;

effect(mmap)
fn lit_ok_cc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 99) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 99) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 109) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 99) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 104) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 61) : 0 in
  z9 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_ok_wal(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 119) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 108) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 109) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 111) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 100) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 101) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 61) : 0 in
  z9 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_tbl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 97) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 98) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 108) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  z4 != 999999999 ? 5 : 5;

effect(mmap)
fn lit_idx(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 105) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 110) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 100) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 120) : 0 in
  z4 != 999999999 ? 5 : 5;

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
  let b1 = z != 999999999 ? iterate(copy_argv_step, maxn, b) : b in
  let z2 = buf_set_byte(b1, dst + maxn, 0) in
  z2 != 999999999 ? b1 : b1;

effect(mmap)
fn zero_step(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 1816) + i, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn zero_bytes(b:int, off:int, n:int) -> int =
  let z = wr64(b, 1816, off) in
  let b1 = z != 999999999 ? iterate(zero_step, n, b) : b in
  b1 != 999999999 ? 0 : 0;

effect(mmap)
fn out_byte(b:int, c:int) -> int =
  let n = rd64(b, 2872) in
  let z = buf_set_byte(b, 300000 + n, c & 255) in
  let w = z != 999999999 ? wr64(b, 2872, n + 1) : 0 in
  w != 999999999 ? 0 : 0;

effect(mmap)
fn out_copy_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 1816) + i) in
  let z = out_byte(b, c) in
  z != 999999999 ? b : b;

effect(mmap)
fn out_slice(b:int, src:int, n:int) -> int =
  let z = wr64(b, 1816, src) in
  let b1 = z != 999999999 ? iterate(out_copy_step, n, b) : b in
  b1 != 999999999 ? 0 : 0;

effect(mmap)
fn u64_rev_step(b:int, i:int) -> int =
  let dlen = rd64(b, 1808) in
  let c = buf_byte(b, 1400 + (dlen - 1 - i)) in
  let z = out_byte(b, c) in
  z != 999999999 ? b : b;

effect(mmap)
fn u64_digit_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let v = rd64(b, 1816) in
    let dlen = rd64(b, 1808) in
    let d = v - (v / 10) * 10 in
    let q = v / 10 in
    let z = buf_set_byte(b, 1400 + dlen, 48 + d) in
    let w = z != 999999999 ? wr64(b, 1808, dlen + 1) + wr64(b, 1816, q) : 0 in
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

effect(mmap, write)
fn die_msg(b:int, reason_len:int) -> int =
  rd64(b, 2672) != 0 ? 2 : (
    let d = wr64(b, 2672, 1) in
    let lp = d != 999999999 ? lit_fail_pfx(b, 2100) : 0 in
    let w1 = lp != 999999999 ? sys_write(2, b + 2100, lp) : 0 in
    let w2 = w1 != 999999999 ? sys_write(2, b + 2200, reason_len) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2100) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2100, 1) : 0 in
    w3 != 999999999 ? 2 : 2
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
      z != 999999999 ? 1 : 1
    )
  );

effect(mmap)
fn varint_step(b:int, i:int) -> int =
  rd64(b, 2760) != 0 ? b : (
    let pos = rd64(b, 2744) in
    let lim = rd64(b, 2768) in
    pos >= lim ? (let z = wr64(b, 2760, 1) in z != 999999999 ? b : b) : (
      let by = buf_byte(b, 16384 + pos) in
      let acc = (rd64(b, 2752) << 7) | (by & 127) in
      let z = wr64(b, 2744, pos + 1) + wr64(b, 2752, acc) in
      (z != 999999999 && (by & 128) == 0) ? (let d = wr64(b, 2760, 1) in d != 999999999 ? b : b) : b
    )
  );

effect(mmap)
fn read_varint(b:int, limit:int) -> int =
  let z = wr64(b, 2752, 0) + wr64(b, 2760, 0) + wr64(b, 2768, limit) in
  let b1 = z != 999999999 ? iterate(varint_step, 8, b) : b in
  let done = rd64(b1, 2760) in
  let pos = rd64(b1, 2744) in
  (done == 0 && pos < limit) ? (
    let by = buf_byte(b1, 16384 + pos) in
    let acc = (rd64(b1, 2752) << 8) | by in
    let z2 = wr64(b1, 2744, pos + 1) + wr64(b1, 2752, acc) in
    z2 != 999999999 ? acc : acc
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
    c1 != c2 ? (let z = wr64(b, 2896, 0) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn eq_page_lit(b:int, poff:int, n:int, lit_len:int) -> int =
  n != lit_len ? 0 : (
    let z = wr64(b, 2896, 1) + wr64(b, 2904, poff) in
    let b1 = z != 999999999 ? iterate(eq_lit_step, n, b) : b in
    rd64(b1, 2896)
  );

effect(mmap, read, lseek, write)
fn ovf_step(b:int, iter:int) -> int =
  (rd64(b, 2672) != 0 || rd64(b, 2792) != 0) ? b : (
    let cur = rd64(b, 2776) in
    cur == 0 ? (let z = wr64(b, 2792, 1) in z != 999999999 ? b : b) : (
      let hops = rd64(b, 2784) in
      let dbp = rd64(b, 2608) in
      (cur > dbp || hops > 16384) ? (
        let lr = lit_r_ovf_inv(b, 2200) in
        let d = die_msg(b, lr) in
        d != 999999999 ? b : b
      ) : (
        let ps = rd64(b, 2616) in
        let fd = rd64(b, 2600) in
        let off = (cur - 1) * ps in
        let sr = sys_lseek(fd, off, 0) in
        sr != off ? (
          let lr = lit_r_ovf_seek(b, 2200) in
          let d = die_msg(b, lr) in
          d != 999999999 ? b : b
        ) : (
          let rr = sys_read(fd, b + 1300, 4) in
          rr != 4 ? (
            let lr = lit_r_ovf_read(b, 2200) in
            let d = die_msg(b, lr) in
            d != 999999999 ? b : b
          ) : (
            let nxt = be32(b, 1300) in
            let z = wr64(b, 2776, nxt) + wr64(b, 2784, hops + 1) in
            z != 999999999 ? b : b
          )
        )
      )
    )
  );

effect(mmap, read, lseek, write)
fn check_overflow_chain(b:int, first_ovf:int) -> int =
  let z = wr64(b, 2776, first_ovf) + wr64(b, 2784, 0) + wr64(b, 2792, 0) in
  let b1 = z != 999999999 ? iterate(ovf_step, 16388, b) : b in
  rd64(b1, 2672) != 0 ? 0 : (
    let c = rd64(b1, 2640) in
    let w = wr64(b1, 2640, c + 1) in
    w != 999999999 ? 1 : 1
  );

effect(mmap, write)
fn push_frame(b:int, pno:int, is_master:int, depth:int) -> int =
  let sp = rd64(b, 2664) in
  sp >= 8192 ? (
    let lr = lit_r_stack(b, 2200) in
    let d = die_msg(b, lr) in
    d != 999999999 ? 0 : 0
  ) : (
    let off = 90112 + sp * 24 in
    let z = wr64(b, off, pno) + wr64(b, off + 8, is_master) + wr64(b, off + 16, depth) + wr64(b, 2664, sp + 1) in
    z != 999999999 ? 1 : 1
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
      d != 999999999 ? b : b
    ) : (
      let p = be16(b, 16384 + poff) in
      (p < base + hsz || p >= ps) ? (
        let lr = lit_r_coob(b, 2200) in
        let d = die_msg(b, lr) in
        d != 999999999 ? b : b
      ) : (
        let z0 = buf_set_byte(b, 81920 + i * 2, p & 255) in
        let z1 = z0 != 999999999 ? buf_set_byte(b, 81920 + i * 2 + 1, (p >> 8) & 255) : 0 in
        z1 != 999999999 ? b : b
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
      d != 999999999 ? b : b
    ) : (
      let cp = be32(b, 16384 + p) in
      let nc = rd64(b, 2728) in
      let z = wr64(b, 82944 + nc * 8, cp) + wr64(b, 2728, nc + 1) in
      z != 999999999 ? b : b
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
      ok != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn rp_byte_step(b:int, k:int) -> int =
  let rp = (rd64(b, 2864) << 8) | buf_byte(b, 16384 + rd64(b, 2904) + k) in
  let z = wr64(b, 2864, rp) in
  z != 999999999 ? b : b;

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
    let plen = wp != 999999999 ? read_varint(b, ps) : 0 in
    let rowid = plen != 999999999 ? read_varint(b, ps) : 0 in
    let pos = rowid != 999999999 ? rd64(b, 2744) : 0 in
    let local0 = plen <= x ? plen : (m + ((plen - m) - ((plen - m) / (u - 4)) * (u - 4))) in
    let local = local0 > x ? m : local0 in
    let o_ok = plen > x ? (
      pos + local + 4 > ps ? (
        let lr = lit_r_ovf_oob(b, 2200) in
        let d = die_msg(b, lr) in
        d != 999999999 ? 0 : 0
      ) : (
        let fovf = be32(b, 16384 + pos + local) in
        let cok = check_overflow_chain(b, fovf) in
        cok == 0 ? 0 : (
          let rpok = read_page(b, pno) in
          rpok == 0 ? (
            let lr = lit_r_restore(b, 2200) in
            let d = die_msg(b, lr) in
            d != 999999999 ? 0 : 0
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
          let st1 = st0 != 999999999 ? read_varint(b, hend) : 0 in
          let st2 = st1 != 999999999 ? read_varint(b, hend) : 0 in
          let st3 = st2 != 999999999 ? read_varint(b, hend) : 0 in
          let l0 = serial_bytes(st0) in
          let l1 = serial_bytes(st1) in
          let l2 = serial_bytes(st2) in
          let l3 = serial_bytes(st3) in
          (l0 >= 0 && l1 >= 0 && l2 >= 0 && l3 >= 0 && hend + l0 + l1 + l2 + l3 <= lim) ? (
            let lt = lit_tbl(b, 2500) in
            let is_t = lt != 999999999 ? eq_page_lit(b, hend, l0, lt) : 0 in
            let tc = is_t != 0 ? wr64(b, 2648, rd64(b, 2648) + 1) : (
              let li = lit_idx(b, 2500) in
              let is_i = li != 999999999 ? eq_page_lit(b, hend, l0, li) : 0 in
              is_i != 0 ? wr64(b, 2656, rd64(b, 2656) + 1) : 0
            ) in
            let zrp = tc != 999999999 ? wr64(b, 2864, 0) + wr64(b, 2904, hend + l0 + l1 + l2) : 0 in
            let brp = zrp != 999999999 ? iterate(rp_byte_step, l3, b) : b in
            let rp = rd64(brp, 2864) in
            let dbp = rd64(brp, 2608) in
            let nr = rd64(brp, 2736) in
            (rp >= 2 && rp <= dbp && nr < 256) ? (
              let z = wr64(brp, 87048 + nr * 8, rp) + wr64(brp, 2736, nr + 1) in
              z != 999999999 ? brp : brp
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
    ok != 999999999 ? b : b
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
        d != 999999999 ? b : b
      ) : (
        let dbp = rd64(b, 2608) in
        (pno < 1 || pno > dbp) ? (
          let lr = lit_r_poob(b, 2200) in
          let d = die_msg(b, lr) in
          d != 999999999 ? b : b
        ) : (
          let nv = mark_visited(b, pno) in
          nv == 0 ? b : (
            let rpok = read_page(b, pno) in
            rpok == 0 ? (
              let lr = lit_r_pread(b, 2200) in
              let d = die_msg(b, lr) in
              d != 999999999 ? b : b
            ) : (
              let base = pno == 1 ? 100 : 0 in
              let ptype = buf_byte(b, 16384 + base) in
              (ptype != 2 && ptype != 5 && ptype != 10 && ptype != 13) ? (
                let lr = lit_r_ptype(b, 2200) in
                let d = die_msg(b, lr) in
                d != 999999999 ? b : b
              ) : (
                let hsz = (ptype == 2 || ptype == 5) ? 12 : 8 in
                let ncells = be16(b, 16384 + base + 3) in
                let maxc = ncells <= 512 ? ncells : 512 in
                let btp = rd64(b, 2632) in
                let z0 = wr64(b, 2632, btp + 1) + wr64(b, 2704, base) + wr64(b, 2712, hsz) + wr64(b, 2720, maxc) in
                let b1 = z0 != 999999999 ? iterate(load_ptrs_step, maxc, b) : b in
                rd64(b1, 2672) != 0 ? b1 : (
                  (ptype == 5 || ptype == 2) ? (
                    let rchild = be32(b1, 16384 + base + 8) in
                    let z1 = wr64(b1, 2728, 0) in
                    let b2 = z1 != 999999999 ? iterate(interior_collect_step, maxc, b1) : b1 in
                    rd64(b2, 2672) != 0 ? b2 : (
                      let nc = rd64(b2, 2728) in
                      let z2 = wr64(b2, 82944 + nc * 8, rchild) + wr64(b2, 2728, nc + 1) in
                      let b3 = z2 != 999999999 ? iterate(interior_push_step, nc + 1, b2) : b2 in
                      b3
                    )
                  ) : (
                    ptype == 13 ? (
                      let u = rd64(b1, 2624) in
                      let x = u - 35 in
                      let m = ((u - 12) * 32) / 255 - 23 in
                      let z1 = wr64(b1, 2800, x) + wr64(b1, 2808, m) + wr64(b1, 2736, 0) in
                      let b2 = z1 != 999999999 ? iterate(leaf_cell_step, maxc, b1) : b1 in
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
      let lr = cl != 999999999 ? lit_r_fstat(b1, 2200) : 0 in
      die_msg(b1, lr)
    ) : (
      let fbytes = rd64(b1, 1024 + 48) in
      fbytes < 100 ? (
        let cl = sys_close(fd) in
        let lr = cl != 999999999 ? lit_r_small(b1, 2200) : 0 in
        die_msg(b1, lr)
      ) : (
        let hr = sys_read(fd, b1 + 1200, 100) in
        hr != 100 ? (
          let cl = sys_close(fd) in
          let lr = cl != 999999999 ? lit_r_hdr(b1, 2200) : 0 in
          die_msg(b1, lr)
        ) : (
          let m0 = be32(b1, 1200) in
          let m1 = be32(b1, 1204) in
          let m2 = be32(b1, 1208) in
          let m3 = be32(b1, 1212) in
          (m0 != 1397836905 || m1 != 1952784486 || m2 != 1869770081 || m3 != 1948267264) ? (
            let cl = sys_close(fd) in
            let lr = cl != 999999999 ? lit_r_magic(b1, 2200) : 0 in
            die_msg(b1, lr)
          ) : (
            let rps = be16(b1, 1216) in
            let ps = rps == 1 ? 65536 : rps in
            (ps < 512 || ps > 65536 || (ps & (ps - 1)) != 0) ? (
              let cl = sys_close(fd) in
              let lr = cl != 999999999 ? lit_r_ps(b1, 2200) : 0 in
              die_msg(b1, lr)
            ) : (
              let wv = buf_byte(b1, 1218) in
              let rv = buf_byte(b1, 1219) in
              let rsv = buf_byte(b1, 1220) in
              ((wv != 1 && wv != 2) || (rv != 1 && rv != 2)) ? (
                let cl = sys_close(fd) in
                let lr = cl != 999999999 ? lit_r_fmt(b1, 2200) : 0 in
                die_msg(b1, lr)
              ) : (
                (buf_byte(b1, 1221) != 64 || buf_byte(b1, 1222) != 32 || buf_byte(b1, 1223) != 32) ? (
                  let cl = sys_close(fd) in
                  let lr = cl != 999999999 ? lit_r_frac(b1, 2200) : 0 in
                  die_msg(b1, lr)
                ) : (
                  let usable = ps - rsv in
                  usable < 480 ? (
                    let cl = sys_close(fd) in
                    let lr = cl != 999999999 ? lit_r_usable(b1, 2200) : 0 in
                    die_msg(b1, lr)
                  ) : (
                    let raw_dbp = be32(b1, 1228) in
                    let dbp = raw_dbp == 0 ? (fbytes / ps) : raw_dbp in
                    dbp * ps > fbytes ? (
                      let cl = sys_close(fd) in
                      let lr = cl != 999999999 ? lit_r_trunc(b1, 2200) : 0 in
                      die_msg(b1, lr)
                    ) : (
                      let cc = be32(b1, 1224) in
                      let vvf = be32(b1, 1292) in
                      let enc = be32(b1, 1256) in
                      (enc != 1 && enc != 2 && enc != 3) ? (
                        let cl = sys_close(fd) in
                        let lr = cl != 999999999 ? lit_r_enc(b1, 2200) : 0 in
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
                        let pf = zg != 999999999 ? push_frame(b1, 1, 1, 0) : 0 in
                        let b2 = pf != 999999999 ? iterate(walk_step, 131072, b1) : b1 in
                        let cl = sys_close(fd) in
                        (cl != 999999999 && rd64(b2, 2672) != 0) ? 2 : (
                          let l0 = lit_ok_pages(b2, 2100) in
                          let o0 = l0 != 999999999 ? out_slice(b2, 2100, l0) : 0 in
                          let o1 = o0 != 999999999 ? out_u64(b2, rd64(b2, 2608)) : 0 in
                          let l1 = o1 != 999999999 ? lit_ok_ps(b2, 2100) : 0 in
                          let o2 = l1 != 999999999 ? out_slice(b2, 2100, l1) : 0 in
                          let o3 = o2 != 999999999 ? out_u64(b2, rd64(b2, 2616)) : 0 in
                          let l2 = o3 != 999999999 ? lit_ok_tbl(b2, 2100) : 0 in
                          let o4 = l2 != 999999999 ? out_slice(b2, 2100, l2) : 0 in
                          let o5 = o4 != 999999999 ? out_u64(b2, rd64(b2, 2648)) : 0 in
                          let l3 = o5 != 999999999 ? lit_ok_idx(b2, 2100) : 0 in
                          let o6 = l3 != 999999999 ? out_slice(b2, 2100, l3) : 0 in
                          let o7 = o6 != 999999999 ? out_u64(b2, rd64(b2, 2656)) : 0 in
                          let l4 = o7 != 999999999 ? lit_ok_bt(b2, 2100) : 0 in
                          let o8 = l4 != 999999999 ? out_slice(b2, 2100, l4) : 0 in
                          let o9 = o8 != 999999999 ? out_u64(b2, rd64(b2, 2632)) : 0 in
                          let l5 = o9 != 999999999 ? lit_ok_ovf(b2, 2100) : 0 in
                          let oa = l5 != 999999999 ? out_slice(b2, 2100, l5) : 0 in
                          let ob = oa != 999999999 ? out_u64(b2, rd64(b2, 2640)) : 0 in
                          let l6 = ob != 999999999 ? lit_ok_enc(b2, 2100) : 0 in
                          let oc = l6 != 999999999 ? out_slice(b2, 2100, l6) : 0 in
                          let od = oc != 999999999 ? out_u64(b2, rd64(b2, 2832)) : 0 in
                          let l7 = od != 999999999 ? lit_ok_cc(b2, 2100) : 0 in
                          let oe = l7 != 999999999 ? out_slice(b2, 2100, l7) : 0 in
                          let ccm = rd64(b2, 2816) == rd64(b2, 2824) ? 1 : 0 in
                          let of_ = oe != 999999999 ? out_u64(b2, ccm) : 0 in
                          let l8 = of_ != 999999999 ? lit_ok_wal(b2, 2100) : 0 in
                          let og = l8 != 999999999 ? out_slice(b2, 2100, l8) : 0 in
                          let walm = (rd64(b2, 2840) == 2 && rd64(b2, 2848) == 2) ? 1 : 0 in
                          let oh = og != 999999999 ? out_u64(b2, walm) : 0 in
                          let oi = oh != 999999999 ? out_byte(b2, 10) : 0 in
                          let nw = oi != 999999999 ? rd64(b2, 2872) : 0 in
                          let wr = nw > 0 ? sys_write(1, b2 + 300000, nw) : 0 in
                          wr != 999999999 ? 0 : 0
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
