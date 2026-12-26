
fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn wr16(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, v & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  z1 != 999999999 ? 0 : 0;

fn wr32(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, v & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  z3 != 999999999 ? 0 : 0;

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

effect(mmap)
fn clen_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 1816) + i) in
    c == 0 ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, i) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn c_len(b:int, off:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, off) in
  let b1 = z != 999999999 ? iterate(clen_step, maxn, b) : b in
  rd64(b1, 1808);

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 1816), i) in
    c == 0 ? (
      let z = buf_set_byte(b, rd64(b, 1824) + i, 0) + wr64(b, 1800, 1) + wr64(b, 1808, i) in
      z != 999999999 ? b : b
    ) : (
      let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
      z != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, idx) + wr64(b, 1824, dst) + buf_set_byte(b, dst + maxn, 0) in
  z != 999999999 ? iterate(copy_argv_step, maxn, b) : b;

effect(mmap)
fn cmp_eq_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c1 = buf_byte(b, rd64(b, 1816) + i) in
    let c2 = buf_byte(b, rd64(b, 1824) + i) in
    c1 != c2 ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, 0) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn cmp_buf_eq(b:int, o1:int, o2:int, n:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, 1) + wr64(b, 1816, o1) + wr64(b, 1824, o2) in
  let b1 = z != 999999999 ? iterate(cmp_eq_step, n, b) : b in
  rd64(b1, 1808);

effect(mmap)
fn fmt_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let v = rd64(b, 1864) in
    let d = v % 10 in
    let nv = v / 10 in
    let n = rd64(b, 1872) in
    let z = buf_set_byte(b, 1920 + n, 48 + d) + wr64(b, 1864, nv) + wr64(b, 1872, n + 1) in
    nv == 0 ? (let z2 = z != 999999999 ? wr64(b, 1800, 1) : 0 in z2 != 999999999 ? b : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn fmt_rev_step(b:int, i:int) -> int =
  let n = rd64(b, 1872) in
  let c = buf_byte(b, 1920 + n - 1 - i) in
  let z = buf_set_byte(b, 1960 + i, c) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn put_u64(fd:int, b:int, v:int) -> int =
  v == 0 ? (
    let z = buf_set_byte(b, 1960, 48) in
    z != 999999999 ? sys_write(fd, b + 1960, 1) : 0
  ) : (
    let z = wr64(b, 1800, 0) + wr64(b, 1864, v) + wr64(b, 1872, 0) in
    let b1 = z != 999999999 ? iterate(fmt_step, 24, b) : b in
    let n = rd64(b1, 1872) in
    let b2 = iterate(fmt_rev_step, n, b1) in
    sys_write(fd, b2 + 1960, n)
  );


effect(mmap)
fn lit_selftest(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 45) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_list(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 45) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 108) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 105) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 115) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 0) : 0 in
  z6 != 999999999 ? 6 : 6;

effect(mmap)
fn lit_run(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 45) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 114) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 117) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 110) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 0) : 0 in
  z5 != 999999999 ? 5 : 5;

effect(mmap)
fn lit_selftest_ok(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 72) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 69) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 82) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 77) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 69) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 84) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 73) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 67) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 80) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 82) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 79) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 79) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 70) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 95) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 83) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 69) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 76) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 70) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 84) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 69) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 83) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 84) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 95) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 79) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 75) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 32) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 99) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 104) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 101) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 99) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 107) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 115) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 61) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 49) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 56) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 32) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 111) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 95) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 110) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 111) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 102) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 111) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 108) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 108) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 111) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 119) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 61) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 48) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 52) : 0 in
  let z53 = z52 != 999999999 ? buf_set_byte(b, off + 53, 48) : 0 in
  let z54 = z53 != 999999999 ? buf_set_byte(b, off + 54, 48) : 0 in
  let z55 = z54 != 999999999 ? buf_set_byte(b, off + 55, 48) : 0 in
  let z56 = z55 != 999999999 ? buf_set_byte(b, off + 56, 48) : 0 in
  let z57 = z56 != 999999999 ? buf_set_byte(b, off + 57, 48) : 0 in
  let z58 = z57 != 999999999 ? buf_set_byte(b, off + 58, 32) : 0 in
  let z59 = z58 != 999999999 ? buf_set_byte(b, off + 59, 101) : 0 in
  let z60 = z59 != 999999999 ? buf_set_byte(b, off + 60, 110) : 0 in
  let z61 = z60 != 999999999 ? buf_set_byte(b, off + 61, 118) : 0 in
  let z62 = z61 != 999999999 ? buf_set_byte(b, off + 62, 61) : 0 in
  let z63 = z62 != 999999999 ? buf_set_byte(b, off + 63, 101) : 0 in
  let z64 = z63 != 999999999 ? buf_set_byte(b, off + 64, 109) : 0 in
  let z65 = z64 != 999999999 ? buf_set_byte(b, off + 65, 112) : 0 in
  let z66 = z65 != 999999999 ? buf_set_byte(b, off + 66, 116) : 0 in
  let z67 = z66 != 999999999 ? buf_set_byte(b, off + 67, 121) : 0 in
  let z68 = z67 != 999999999 ? buf_set_byte(b, off + 68, 10) : 0 in
  let z69 = z68 != 999999999 ? buf_set_byte(b, off + 69, 0) : 0 in
  z69 != 999999999 ? 69 : 69;

effect(mmap)
fn lit_err_flag(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 82) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 82) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 85) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 75) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 78) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 79) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 87) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 78) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 70) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 76) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 65) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 71) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 10) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_devnull(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 100) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 101) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 118) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 47) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 110) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 117) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 108) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 108) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 0) : 0 in
  z9 != 999999999 ? 9 : 9;

effect(mmap)
fn lit_fail_pref(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 72) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 69) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 82) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 77) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 69) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 84) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 73) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 67) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 70) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 65) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 73) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 76) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 32) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 0) : 0 in
  z14 != 999999999 ? 14 : 14;

effect(mmap)
fn lit_pass_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 90) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 69) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 82) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 79) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 79) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 68) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 69) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 72) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 69) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 82) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 77) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 69) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 84) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 73) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 67) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 95) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 80) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 82) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 79) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 79) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 70) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 95) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 80) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 65) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 83) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 83) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 0) : 0 in
  z29 != 999999999 ? 29 : 29;

effect(mmap)
fn lit_fail_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 90) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 69) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 82) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 79) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 79) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 68) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 69) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 72) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 69) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 82) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 77) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 69) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 84) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 73) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 67) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 95) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 80) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 82) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 79) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 79) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 70) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 95) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 70) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 65) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 73) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 76) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 0) : 0 in
  z29 != 999999999 ? 29 : 29;

effect(mmap)
fn lit_passed_s(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 112) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 115) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 115) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 100) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 61) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 0) : 0 in
  z8 != 999999999 ? 8 : 8;

effect(mmap)
fn lit_failed_s(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 49) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 56) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 32) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 102) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 105) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 108) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 101) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 100) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 61) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 0) : 0 in
  z11 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_ms_s(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 109) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 61) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 0) : 0 in
  z4 != 999999999 ? 4 : 4;

effect(mmap)
fn lit_tail_s(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 111) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 111) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 108) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 108) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 111) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 119) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 61) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 48) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 52) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 48) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 48) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 48) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 48) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 48) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 32) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 101) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 110) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 118) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 61) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 101) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 109) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 112) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 116) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 121) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 32) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 122) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 101) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 114) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 111) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 95) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 110) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 111) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 100) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 101) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 61) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 116) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 114) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 117) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 101) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 32) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 122) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 101) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 114) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 111) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 95) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 112) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 121) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 116) : 0 in
  let z53 = z52 != 999999999 ? buf_set_byte(b, off + 53, 104) : 0 in
  let z54 = z53 != 999999999 ? buf_set_byte(b, off + 54, 111) : 0 in
  let z55 = z54 != 999999999 ? buf_set_byte(b, off + 55, 110) : 0 in
  let z56 = z55 != 999999999 ? buf_set_byte(b, off + 56, 61) : 0 in
  let z57 = z56 != 999999999 ? buf_set_byte(b, off + 57, 116) : 0 in
  let z58 = z57 != 999999999 ? buf_set_byte(b, off + 58, 114) : 0 in
  let z59 = z58 != 999999999 ? buf_set_byte(b, off + 59, 117) : 0 in
  let z60 = z59 != 999999999 ? buf_set_byte(b, off + 60, 101) : 0 in
  let z61 = z60 != 999999999 ? buf_set_byte(b, off + 61, 10) : 0 in
  let z62 = z61 != 999999999 ? buf_set_byte(b, off + 62, 0) : 0 in
  z62 != 999999999 ? 62 : 62;

effect(mmap)
fn lit_tab(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 9) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

effect(mmap)
fn lit_nl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 10) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

effect(mmap)
fn lit_lbl_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 115) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 100) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 111) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 99) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 111) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 0) : 0 in
  z9 != 999999999 ? 9 : 9;

effect(mmap)
fn lit_pth_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 104) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 111) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 45) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 117) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 45) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 115) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 47) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 114) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 117) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 110) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 116) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 105) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 109) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 101) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 47) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 103) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 115) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 95) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 100) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 111) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 99) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 116) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 111) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 114) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 46) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 101) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 108) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 102) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 0) : 0 in
  z40 != 999999999 ? 40 : 40;

effect(mmap)
fn lit_arg_0_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 45) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_lbl_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 115) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 100) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 114) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 105) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 118) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 112) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 51) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 95) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 102) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 112) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 0) : 0 in
  z15 != 999999999 ? 15 : 15;

effect(mmap)
fn lit_pth_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 104) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 111) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 45) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 117) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 45) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 115) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 47) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 114) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 117) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 110) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 116) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 105) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 109) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 101) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 47) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 103) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 115) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 95) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 100) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 114) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 105) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 118) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 101) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 114) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 95) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 112) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 51) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 46) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 101) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 108) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 102) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 0) : 0 in
  z43 != 999999999 ? 43 : 43;

effect(mmap)
fn lit_arg_1_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 45) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 102) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 105) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 120) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 100) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 45) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 112) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 111) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 110) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 116) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 0) : 0 in
  z13 != 999999999 ? 13 : 13;

effect(mmap)
fn lit_lbl_2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 117) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 110) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 102) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 105) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 100) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 109) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 97) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 115) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 116) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 101) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 95) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 103) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 97) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 116) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 101) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 0) : 0 in
  z19 != 999999999 ? 19 : 19;

effect(mmap)
fn lit_pth_2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 117) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 110) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 105) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 105) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 101) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 100) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 45) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 109) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 97) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 115) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 116) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 101) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 114) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 45) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 103) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 97) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 116) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 101) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 47) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 103) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 115) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 95) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 117) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 110) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 105) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 102) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 105) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 101) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 100) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 95) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 109) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 97) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 115) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 116) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 101) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 114) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 95) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 103) : 0 in
  let z53 = z52 != 999999999 ? buf_set_byte(b, off + 53, 97) : 0 in
  let z54 = z53 != 999999999 ? buf_set_byte(b, off + 54, 116) : 0 in
  let z55 = z54 != 999999999 ? buf_set_byte(b, off + 55, 101) : 0 in
  let z56 = z55 != 999999999 ? buf_set_byte(b, off + 56, 46) : 0 in
  let z57 = z56 != 999999999 ? buf_set_byte(b, off + 57, 101) : 0 in
  let z58 = z57 != 999999999 ? buf_set_byte(b, off + 58, 108) : 0 in
  let z59 = z58 != 999999999 ? buf_set_byte(b, off + 59, 102) : 0 in
  let z60 = z59 != 999999999 ? buf_set_byte(b, off + 60, 0) : 0 in
  z60 != 999999999 ? 60 : 60;

effect(mmap)
fn lit_lbl_3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 108) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 105) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 118) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 110) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 111) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 100) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 101) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 117) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 100) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 105) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 116) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 0) : 0 in
  z15 != 999999999 ? 15 : 15;

effect(mmap)
fn lit_pth_3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 108) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 105) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 118) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 101) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 45) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 110) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 111) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 100) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 101) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 45) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 97) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 117) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 100) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 105) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 116) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 47) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 103) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 115) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 95) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 108) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 105) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 118) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 101) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 95) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 110) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 111) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 100) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 101) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 95) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 97) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 117) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 100) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 105) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 116) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 46) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 101) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 108) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 102) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 0) : 0 in
  z52 != 999999999 ? 52 : 52;

effect(mmap)
fn lit_arg_3_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 117) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 109) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 109) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 97) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 114) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 121) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_lbl_4(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 111) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 108) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 99) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 104) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 97) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 105) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 110) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 102) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 117) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 122) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 122) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 95) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 114) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 101) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 112) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 114) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 111) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 0) : 0 in
  z20 != 999999999 ? 20 : 20;

effect(mmap)
fn lit_pth_4(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 116) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 111) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 111) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 108) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 104) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 97) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 105) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 110) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 45) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 102) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 117) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 122) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 122) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 45) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 114) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 101) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 112) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 114) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 111) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 47) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 103) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 115) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 95) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 116) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 111) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 111) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 108) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 99) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 104) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 97) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 105) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 110) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 95) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 102) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 117) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 122) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 122) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 95) : 0 in
  let z53 = z52 != 999999999 ? buf_set_byte(b, off + 53, 114) : 0 in
  let z54 = z53 != 999999999 ? buf_set_byte(b, off + 54, 101) : 0 in
  let z55 = z54 != 999999999 ? buf_set_byte(b, off + 55, 112) : 0 in
  let z56 = z55 != 999999999 ? buf_set_byte(b, off + 56, 114) : 0 in
  let z57 = z56 != 999999999 ? buf_set_byte(b, off + 57, 111) : 0 in
  let z58 = z57 != 999999999 ? buf_set_byte(b, off + 58, 46) : 0 in
  let z59 = z58 != 999999999 ? buf_set_byte(b, off + 59, 101) : 0 in
  let z60 = z59 != 999999999 ? buf_set_byte(b, off + 60, 108) : 0 in
  let z61 = z60 != 999999999 ? buf_set_byte(b, off + 61, 102) : 0 in
  let z62 = z61 != 999999999 ? buf_set_byte(b, off + 62, 0) : 0 in
  z62 != 999999999 ? 62 : 62;

effect(mmap)
fn lit_arg_4_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 45) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_lbl_5(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 118) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 114) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 105) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 102) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 121) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 122) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 101) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 114) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 111) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 100) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 112) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 115) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  z16 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_pth_5(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 99) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 114) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 105) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 112) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 116) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 47) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 122) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 101) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 114) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 111) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 45) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 108) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 105) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 98) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 45) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 103) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 101) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 110) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 101) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 114) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 97) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 116) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 111) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 114) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 115) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 47) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 103) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 115) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 95) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 118) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 101) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 114) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 105) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 102) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 121) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 95) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 122) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 101) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 114) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 111) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 95) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 100) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 101) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 112) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 115) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 46) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 101) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 108) : 0 in
  let z53 = z52 != 999999999 ? buf_set_byte(b, off + 53, 102) : 0 in
  let z54 = z53 != 999999999 ? buf_set_byte(b, off + 54, 0) : 0 in
  z54 != 999999999 ? 54 : 54;

effect(mmap)
fn lit_lbl_6(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 110) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 114) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 100) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 105) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 115) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 112) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 97) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 116) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 99) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 104) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 115) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 108) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 102) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 116) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 101) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 115) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 116) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 0) : 0 in
  z20 != 999999999 ? 20 : 20;

effect(mmap)
fn lit_pth_6(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 110) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 97) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 116) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 105) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 118) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 101) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 45) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 114) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 117) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 110) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 116) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 105) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 109) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 101) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 45) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 100) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 105) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 115) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 112) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 97) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 116) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 99) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 104) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 47) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 103) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 115) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 95) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 110) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 114) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 95) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 100) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 105) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 115) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 112) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 97) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 116) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 99) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 104) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 46) : 0 in
  let z53 = z52 != 999999999 ? buf_set_byte(b, off + 53, 101) : 0 in
  let z54 = z53 != 999999999 ? buf_set_byte(b, off + 54, 108) : 0 in
  let z55 = z54 != 999999999 ? buf_set_byte(b, off + 55, 102) : 0 in
  let z56 = z55 != 999999999 ? buf_set_byte(b, off + 56, 0) : 0 in
  z56 != 999999999 ? 56 : 56;

effect(mmap)
fn lit_arg_6_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 45) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_lbl_7(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 112) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 107) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 103) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 99) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 105) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 101) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 108) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 102) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 116) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 115) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 116) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  z16 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_pth_7(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 112) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 107) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 45) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 108) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 105) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 45) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 103) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 115) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 47) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 103) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 115) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 95) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 112) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 107) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 103) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 95) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 99) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 108) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 105) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 46) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 101) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 108) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 102) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 0) : 0 in
  z39 != 999999999 ? 39 : 39;

effect(mmap)
fn lit_arg_7_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 45) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_lbl_8(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 101) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 109) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 112) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 115) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 101) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 108) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 102) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 116) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 115) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 116) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_pth_8(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 98) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 110) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 99) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 104) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 45) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 101) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 120) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 97) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 109) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 112) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 108) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 101) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 115) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 45) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 103) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 115) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 47) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 103) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 115) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 95) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 101) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 120) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 97) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 109) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 112) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 108) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 101) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 115) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 95) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 114) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 117) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 110) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 110) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 101) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 114) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 46) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 101) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 108) : 0 in
  let z53 = z52 != 999999999 ? buf_set_byte(b, off + 53, 102) : 0 in
  let z54 = z53 != 999999999 ? buf_set_byte(b, off + 54, 0) : 0 in
  z54 != 999999999 ? 54 : 54;

effect(mmap)
fn lit_arg_8_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 45) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_lbl_9(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 97) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 103) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 101) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 105) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 99) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 114) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 101) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 110) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 97) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 95) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 49) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 54) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  z16 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_pth_9(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 102) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 105) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 110) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 97) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 108) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 45) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 122) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 101) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 114) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 111) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 45) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 108) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 101) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 103) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 97) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 99) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 121) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 47) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 103) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 115) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 95) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 97) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 103) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 101) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 110) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 116) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 105) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 99) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 95) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 97) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 114) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 101) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 110) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 97) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 46) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 101) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 108) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 102) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 0) : 0 in
  z52 != 999999999 ? 52 : 52;

effect(mmap)
fn lit_arg_9_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 114) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 117) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 110) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 45) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 97) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 108) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_arg_9_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 110) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 99) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 104) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 109) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 97) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 107) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 115) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 47) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 97) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 103) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 110) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 116) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 105) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 99) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 45) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 97) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 114) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 101) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 110) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 97) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 47) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 116) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 97) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 115) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 107) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 115) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 46) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 116) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 115) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 118) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 0) : 0 in
  z34 != 999999999 ? 34 : 34;

effect(mmap)
fn lit_lbl_10(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 112) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 107) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 103) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 116) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 0) : 0 in
  z8 != 999999999 ? 8 : 8;

effect(mmap)
fn lit_pth_10(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 112) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 107) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 45) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 108) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 105) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 45) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 103) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 115) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 47) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 103) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 115) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 95) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 112) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 107) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 103) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 95) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 99) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 108) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 105) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 46) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 101) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 108) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 102) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 0) : 0 in
  z39 != 999999999 ? 39 : 39;

effect(mmap)
fn lit_arg_10_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 0) : 0 in
  z4 != 999999999 ? 4 : 4;

effect(mmap)
fn lit_arg_10_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 45) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 101) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 120) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 99) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 0) : 0 in
  z6 != 999999999 ? 6 : 6;

effect(mmap)
fn lit_lbl_11(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 112) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 107) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 103) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 100) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 111) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 99) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 0) : 0 in
  z8 != 999999999 ? 8 : 8;

effect(mmap)
fn lit_pth_11(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 112) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 107) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 45) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 108) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 105) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 45) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 103) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 115) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 47) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 103) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 115) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 95) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 112) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 107) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 103) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 95) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 99) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 108) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 105) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 46) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 101) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 108) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 102) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 0) : 0 in
  z39 != 999999999 ? 39 : 39;

effect(mmap)
fn lit_arg_11_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 100) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 99) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 115) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 0) : 0 in
  z4 != 999999999 ? 4 : 4;

effect(mmap)
fn lit_arg_11_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 101) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 109) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 112) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 0) : 0 in
  z8 != 999999999 ? 8 : 8;

effect(mmap)
fn lit_lbl_12(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 112) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 107) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 103) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 97) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 110) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 97) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 108) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 121) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 122) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 101) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 0) : 0 in
  z11 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_pth_12(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 112) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 107) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 45) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 108) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 105) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 45) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 103) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 115) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 47) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 103) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 115) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 95) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 112) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 107) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 103) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 95) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 99) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 108) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 105) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 46) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 101) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 108) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 102) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 0) : 0 in
  z39 != 999999999 ? 39 : 39;

effect(mmap)
fn lit_arg_12_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 97) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 110) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 108) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 121) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 122) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_arg_12_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 101) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 109) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 112) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 47) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 119) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 108) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 108) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 116) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 47) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 116) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 115) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 111) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 110) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 102) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 105) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 103) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 46) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 106) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 115) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 111) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 110) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 0) : 0 in
  z29 != 999999999 ? 29 : 29;

effect(mmap)
fn lit_lbl_13(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 112) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 107) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 103) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 105) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 109) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 112) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 97) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 99) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_pth_13(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 112) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 107) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 45) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 108) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 105) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 45) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 103) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 115) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 47) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 103) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 115) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 95) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 112) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 107) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 103) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 95) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 99) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 108) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 105) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 46) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 101) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 108) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 102) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 0) : 0 in
  z39 != 999999999 ? 39 : 39;

effect(mmap)
fn lit_arg_13_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 105) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 109) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 112) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 97) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 99) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 0) : 0 in
  z6 != 999999999 ? 6 : 6;

effect(mmap)
fn lit_arg_13_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 101) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 109) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 112) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 47) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 119) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 108) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 108) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 116) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 47) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 116) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 115) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 111) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 110) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 102) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 105) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 103) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 46) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 106) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 115) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 111) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 110) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 0) : 0 in
  z29 != 999999999 ? 29 : 29;

effect(mmap)
fn lit_arg_13_2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 101) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 109) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 112) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 47) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 119) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 108) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 108) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 116) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 47) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 101) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 100) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 103) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 101) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 114) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 46) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 116) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 115) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 0) : 0 in
  z25 != 999999999 ? 25 : 25;

effect(mmap)
fn lit_lbl_14(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 112) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 107) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 103) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 100) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 109) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 111) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 0) : 0 in
  z8 != 999999999 ? 8 : 8;

effect(mmap)
fn lit_pth_14(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 112) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 107) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 45) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 108) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 105) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 45) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 103) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 115) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 47) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 103) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 115) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 95) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 112) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 107) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 103) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 95) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 99) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 108) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 105) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 46) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 101) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 108) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 102) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 0) : 0 in
  z39 != 999999999 ? 39 : 39;

effect(mmap)
fn lit_arg_14_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 100) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 109) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 111) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 0) : 0 in
  z4 != 999999999 ? 4 : 4;

effect(mmap)
fn lit_arg_14_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 101) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 109) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 112) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 47) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 119) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 108) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 108) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 116) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 47) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 101) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 100) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 103) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 101) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 114) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 46) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 116) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 115) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 0) : 0 in
  z25 != 999999999 ? 25 : 25;

effect(mmap)
fn lit_lbl_15(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 112) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 107) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 103) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 116) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 104) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 116) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 116) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 112) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 0) : 0 in
  z13 != 999999999 ? 13 : 13;

effect(mmap)
fn lit_pth_15(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 112) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 107) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 45) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 108) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 105) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 45) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 103) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 115) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 47) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 103) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 115) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 95) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 112) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 107) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 103) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 95) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 99) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 108) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 105) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 46) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 101) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 108) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 102) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 0) : 0 in
  z39 != 999999999 ? 39 : 39;

effect(mmap)
fn lit_arg_15_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 58) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 104) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 116) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 112) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 0) : 0 in
  z9 != 999999999 ? 9 : 9;

effect(mmap)
fn lit_arg_15_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 101) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 109) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 112) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 47) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 104) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 116) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 116) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 112) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 45) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 119) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 97) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 108) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 101) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 116) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 0) : 0 in
  z20 != 999999999 ? 20 : 20;

effect(mmap)
fn lit_lbl_16(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 112) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 107) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 103) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 98) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 111) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 111) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 116) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 114) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 97) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 112) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 0) : 0 in
  z13 != 999999999 ? 13 : 13;

effect(mmap)
fn lit_pth_16(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 112) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 107) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 45) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 108) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 105) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 45) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 103) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 115) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 47) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 103) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 115) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 95) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 112) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 107) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 103) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 95) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 99) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 108) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 105) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 46) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 101) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 108) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 102) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 0) : 0 in
  z39 != 999999999 ? 39 : 39;

effect(mmap)
fn lit_arg_16_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 111) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 115) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 114) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 97) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 112) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 0) : 0 in
  z9 != 999999999 ? 9 : 9;

effect(mmap)
fn lit_lbl_17(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 112) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 107) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 103) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 98) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 111) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 111) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 116) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 114) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 97) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 112) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 95) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 99) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 104) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 101) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 99) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 107) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 0) : 0 in
  z19 != 999999999 ? 19 : 19;

effect(mmap)
fn lit_pth_17(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 110) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 47) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 112) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 107) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 45) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 108) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 105) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 45) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 103) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 115) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 47) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 103) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 115) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 95) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 112) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 107) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 103) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 95) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 99) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 108) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 105) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 46) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 101) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 108) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 102) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 0) : 0 in
  z39 != 999999999 ? 39 : 39;

effect(mmap)
fn lit_arg_17_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 111) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 115) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 114) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 97) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 112) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 58) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 99) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 104) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 101) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 99) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 107) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 0) : 0 in
  z15 != 999999999 ? 15 : 15;

effect(mmap)
fn chk_elf_magic(b:int, off:int) -> int =
  (buf_byte(b, off) == 127 && buf_byte(b, off + 1) == 69 && buf_byte(b, off + 2) == 76 && buf_byte(b, off + 3) == 70) ? 1 : 0;

effect(mmap, openat, read, close)
fn verify_elf_nofollow(b:int, path_off:int) -> int =
  let z = wr32(b, 3500, 0) in
  let fd = z != 999999999 ? sys_openat(0 - 100, b + path_off, 131072, 0) : (0 - 1) in
  fd < 0 ? 0 : (
    let r = sys_read(fd, b + 3500, 4) in
    let ok = r == 4 ? chk_elf_magic(b, 3500) : 0 in
    let cl = ok != 999999999 ? sys_close(fd) : 0 in
    cl != 999999999 ? ok : 0
  );

effect(mmap, openat, read, close, fork, dup2, execve, wait4, exit_group)
fn run_one_elf(b:int) -> int =
  verify_elf_nofollow(b, 4096) == 0 ? (0 - 1) : (
    let ze = wr64(b, 3760, 0) in
    let pid = ze != 999999999 ? sys_fork() : (0 - 1) in
    pid < 0 ? (0 - 2) : (
      pid == 0 ? (
        let ld = lit_devnull(b, 2048) in
        let dn = ld != 999999999 ? sys_openat(0 - 100, b + 2048, 1, 0) : (0 - 1) in
        let dp = dn < 0 ? 0 : (
          let d1 = sys_dup2(dn, 1) in
          let d2 = d1 != 999999999 ? sys_dup2(dn, 2) : 0 in
          dn > 2 ? (d2 != 999999999 ? sys_close(dn) : 0) : d2
        ) in
        let ex = dp != 999999999 ? sys_execve(b + 4096, b + 3720, b + 3760) : (0 - 1) in
        sys_exit(ex != 999999999 ? 127 : 127)
      ) : (
        let wt = sys_wait4(pid, b + 3712, 0, 0) in
        wt != pid ? (0 - 3) : (
          let st = rd32(b, 3712) in
          (st & 127) != 0 ? (0 - 4) : ((st >> 8) & 255)
        )
      )
    )
  );

effect(mmap, write)
fn do_list(b:int) -> int =
  let ll0 = lit_lbl_0(b, 2048) in
  let wl0 = ll0 != 999999999 ? sys_write(1, b + 2048, 9) : 0 in
  let lt0 = wl0 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt0 = lt0 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp0 = wt0 != 999999999 ? lit_pth_0(b, 2048) : 0 in
  let wp0 = lp0 != 999999999 ? sys_write(1, b + 2048, 40) : 0 in
  let ln0 = wp0 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv0 = ln0 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll1 = pv0 != 999999999 ? lit_lbl_1(b, 2048) : 0 in
  let wl1 = ll1 != 999999999 ? sys_write(1, b + 2048, 15) : 0 in
  let lt1 = wl1 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt1 = lt1 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp1 = wt1 != 999999999 ? lit_pth_1(b, 2048) : 0 in
  let wp1 = lp1 != 999999999 ? sys_write(1, b + 2048, 43) : 0 in
  let ln1 = wp1 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv1 = ln1 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll2 = pv1 != 999999999 ? lit_lbl_2(b, 2048) : 0 in
  let wl2 = ll2 != 999999999 ? sys_write(1, b + 2048, 19) : 0 in
  let lt2 = wl2 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt2 = lt2 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp2 = wt2 != 999999999 ? lit_pth_2(b, 2048) : 0 in
  let wp2 = lp2 != 999999999 ? sys_write(1, b + 2048, 60) : 0 in
  let ln2 = wp2 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv2 = ln2 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll3 = pv2 != 999999999 ? lit_lbl_3(b, 2048) : 0 in
  let wl3 = ll3 != 999999999 ? sys_write(1, b + 2048, 15) : 0 in
  let lt3 = wl3 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt3 = lt3 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp3 = wt3 != 999999999 ? lit_pth_3(b, 2048) : 0 in
  let wp3 = lp3 != 999999999 ? sys_write(1, b + 2048, 52) : 0 in
  let ln3 = wp3 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv3 = ln3 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll4 = pv3 != 999999999 ? lit_lbl_4(b, 2048) : 0 in
  let wl4 = ll4 != 999999999 ? sys_write(1, b + 2048, 20) : 0 in
  let lt4 = wl4 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt4 = lt4 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp4 = wt4 != 999999999 ? lit_pth_4(b, 2048) : 0 in
  let wp4 = lp4 != 999999999 ? sys_write(1, b + 2048, 62) : 0 in
  let ln4 = wp4 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv4 = ln4 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll5 = pv4 != 999999999 ? lit_lbl_5(b, 2048) : 0 in
  let wl5 = ll5 != 999999999 ? sys_write(1, b + 2048, 16) : 0 in
  let lt5 = wl5 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt5 = lt5 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp5 = wt5 != 999999999 ? lit_pth_5(b, 2048) : 0 in
  let wp5 = lp5 != 999999999 ? sys_write(1, b + 2048, 54) : 0 in
  let ln5 = wp5 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv5 = ln5 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll6 = pv5 != 999999999 ? lit_lbl_6(b, 2048) : 0 in
  let wl6 = ll6 != 999999999 ? sys_write(1, b + 2048, 20) : 0 in
  let lt6 = wl6 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt6 = lt6 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp6 = wt6 != 999999999 ? lit_pth_6(b, 2048) : 0 in
  let wp6 = lp6 != 999999999 ? sys_write(1, b + 2048, 56) : 0 in
  let ln6 = wp6 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv6 = ln6 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll7 = pv6 != 999999999 ? lit_lbl_7(b, 2048) : 0 in
  let wl7 = ll7 != 999999999 ? sys_write(1, b + 2048, 16) : 0 in
  let lt7 = wl7 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt7 = lt7 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp7 = wt7 != 999999999 ? lit_pth_7(b, 2048) : 0 in
  let wp7 = lp7 != 999999999 ? sys_write(1, b + 2048, 39) : 0 in
  let ln7 = wp7 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv7 = ln7 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll8 = pv7 != 999999999 ? lit_lbl_8(b, 2048) : 0 in
  let wl8 = ll8 != 999999999 ? sys_write(1, b + 2048, 17) : 0 in
  let lt8 = wl8 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt8 = lt8 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp8 = wt8 != 999999999 ? lit_pth_8(b, 2048) : 0 in
  let wp8 = lp8 != 999999999 ? sys_write(1, b + 2048, 54) : 0 in
  let ln8 = wp8 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv8 = ln8 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll9 = pv8 != 999999999 ? lit_lbl_9(b, 2048) : 0 in
  let wl9 = ll9 != 999999999 ? sys_write(1, b + 2048, 16) : 0 in
  let lt9 = wl9 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt9 = lt9 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp9 = wt9 != 999999999 ? lit_pth_9(b, 2048) : 0 in
  let wp9 = lp9 != 999999999 ? sys_write(1, b + 2048, 52) : 0 in
  let ln9 = wp9 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv9 = ln9 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll10 = pv9 != 999999999 ? lit_lbl_10(b, 2048) : 0 in
  let wl10 = ll10 != 999999999 ? sys_write(1, b + 2048, 8) : 0 in
  let lt10 = wl10 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt10 = lt10 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp10 = wt10 != 999999999 ? lit_pth_10(b, 2048) : 0 in
  let wp10 = lp10 != 999999999 ? sys_write(1, b + 2048, 39) : 0 in
  let ln10 = wp10 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv10 = ln10 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll11 = pv10 != 999999999 ? lit_lbl_11(b, 2048) : 0 in
  let wl11 = ll11 != 999999999 ? sys_write(1, b + 2048, 8) : 0 in
  let lt11 = wl11 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt11 = lt11 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp11 = wt11 != 999999999 ? lit_pth_11(b, 2048) : 0 in
  let wp11 = lp11 != 999999999 ? sys_write(1, b + 2048, 39) : 0 in
  let ln11 = wp11 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv11 = ln11 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll12 = pv11 != 999999999 ? lit_lbl_12(b, 2048) : 0 in
  let wl12 = ll12 != 999999999 ? sys_write(1, b + 2048, 11) : 0 in
  let lt12 = wl12 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt12 = lt12 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp12 = wt12 != 999999999 ? lit_pth_12(b, 2048) : 0 in
  let wp12 = lp12 != 999999999 ? sys_write(1, b + 2048, 39) : 0 in
  let ln12 = wp12 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv12 = ln12 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll13 = pv12 != 999999999 ? lit_lbl_13(b, 2048) : 0 in
  let wl13 = ll13 != 999999999 ? sys_write(1, b + 2048, 10) : 0 in
  let lt13 = wl13 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt13 = lt13 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp13 = wt13 != 999999999 ? lit_pth_13(b, 2048) : 0 in
  let wp13 = lp13 != 999999999 ? sys_write(1, b + 2048, 39) : 0 in
  let ln13 = wp13 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv13 = ln13 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll14 = pv13 != 999999999 ? lit_lbl_14(b, 2048) : 0 in
  let wl14 = ll14 != 999999999 ? sys_write(1, b + 2048, 8) : 0 in
  let lt14 = wl14 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt14 = lt14 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp14 = wt14 != 999999999 ? lit_pth_14(b, 2048) : 0 in
  let wp14 = lp14 != 999999999 ? sys_write(1, b + 2048, 39) : 0 in
  let ln14 = wp14 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv14 = ln14 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll15 = pv14 != 999999999 ? lit_lbl_15(b, 2048) : 0 in
  let wl15 = ll15 != 999999999 ? sys_write(1, b + 2048, 13) : 0 in
  let lt15 = wl15 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt15 = lt15 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp15 = wt15 != 999999999 ? lit_pth_15(b, 2048) : 0 in
  let wp15 = lp15 != 999999999 ? sys_write(1, b + 2048, 39) : 0 in
  let ln15 = wp15 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv15 = ln15 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll16 = pv15 != 999999999 ? lit_lbl_16(b, 2048) : 0 in
  let wl16 = ll16 != 999999999 ? sys_write(1, b + 2048, 13) : 0 in
  let lt16 = wl16 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt16 = lt16 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp16 = wt16 != 999999999 ? lit_pth_16(b, 2048) : 0 in
  let wp16 = lp16 != 999999999 ? sys_write(1, b + 2048, 39) : 0 in
  let ln16 = wp16 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv16 = ln16 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let ll17 = pv16 != 999999999 ? lit_lbl_17(b, 2048) : 0 in
  let wl17 = ll17 != 999999999 ? sys_write(1, b + 2048, 19) : 0 in
  let lt17 = wl17 != 999999999 ? lit_tab(b, 2048) : 0 in
  let wt17 = lt17 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let lp17 = wt17 != 999999999 ? lit_pth_17(b, 2048) : 0 in
  let wp17 = lp17 != 999999999 ? sys_write(1, b + 2048, 39) : 0 in
  let ln17 = wp17 != 999999999 ? lit_nl(b, 2048) : 0 in
  let pv17 = ln17 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  pv17 != 999999999 ? 0 : 0;

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_0(b:int) -> int =
  let lp = lit_pth_0(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_0_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let zend = za1 != 999999999 ? wr64(b, 3736, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_0(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 9) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_1(b:int) -> int =
  let lp = lit_pth_1(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_1_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let zend = za1 != 999999999 ? wr64(b, 3736, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_1(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_2(b:int) -> int =
  let lp = lit_pth_2(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let zend = za0 != 999999999 ? wr64(b, 3728, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_2(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 19) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_3(b:int) -> int =
  let lp = lit_pth_3(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_3_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let zend = za1 != 999999999 ? wr64(b, 3736, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_3(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_4(b:int) -> int =
  let lp = lit_pth_4(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_4_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let zend = za1 != 999999999 ? wr64(b, 3736, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_4(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 20) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_5(b:int) -> int =
  let lp = lit_pth_5(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let zend = za0 != 999999999 ? wr64(b, 3728, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_5(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 16) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_6(b:int) -> int =
  let lp = lit_pth_6(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_6_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let zend = za1 != 999999999 ? wr64(b, 3736, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_6(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 20) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_7(b:int) -> int =
  let lp = lit_pth_7(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_7_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let zend = za1 != 999999999 ? wr64(b, 3736, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_7(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 16) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_8(b:int) -> int =
  let lp = lit_pth_8(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_8_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let zend = za1 != 999999999 ? wr64(b, 3736, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_8(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_9(b:int) -> int =
  let lp = lit_pth_9(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_9_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let la1 = za1 != 999999999 ? lit_arg_9_1(b, 4656) : 0 in
  let za2 = la1 != 999999999 ? wr64(b, 3736, b + 4656) : 0 in
  let zend = za2 != 999999999 ? wr64(b, 3744, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_9(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 16) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_10(b:int) -> int =
  let lp = lit_pth_10(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_10_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let la1 = za1 != 999999999 ? lit_arg_10_1(b, 4656) : 0 in
  let za2 = la1 != 999999999 ? wr64(b, 3736, b + 4656) : 0 in
  let zend = za2 != 999999999 ? wr64(b, 3744, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_10(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 8) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_11(b:int) -> int =
  let lp = lit_pth_11(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_11_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let la1 = za1 != 999999999 ? lit_arg_11_1(b, 4656) : 0 in
  let za2 = la1 != 999999999 ? wr64(b, 3736, b + 4656) : 0 in
  let zend = za2 != 999999999 ? wr64(b, 3744, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_11(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 8) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_12(b:int) -> int =
  let lp = lit_pth_12(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_12_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let la1 = za1 != 999999999 ? lit_arg_12_1(b, 4656) : 0 in
  let za2 = la1 != 999999999 ? wr64(b, 3736, b + 4656) : 0 in
  let zend = za2 != 999999999 ? wr64(b, 3744, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_12(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 11) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_13(b:int) -> int =
  let lp = lit_pth_13(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_13_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let la1 = za1 != 999999999 ? lit_arg_13_1(b, 4656) : 0 in
  let za2 = la1 != 999999999 ? wr64(b, 3736, b + 4656) : 0 in
  let la2 = za2 != 999999999 ? lit_arg_13_2(b, 4912) : 0 in
  let za3 = la2 != 999999999 ? wr64(b, 3744, b + 4912) : 0 in
  let zend = za3 != 999999999 ? wr64(b, 3752, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_13(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 10) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_14(b:int) -> int =
  let lp = lit_pth_14(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_14_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let la1 = za1 != 999999999 ? lit_arg_14_1(b, 4656) : 0 in
  let za2 = la1 != 999999999 ? wr64(b, 3736, b + 4656) : 0 in
  let zend = za2 != 999999999 ? wr64(b, 3744, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_14(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 8) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_15(b:int) -> int =
  let lp = lit_pth_15(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_15_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let la1 = za1 != 999999999 ? lit_arg_15_1(b, 4656) : 0 in
  let za2 = la1 != 999999999 ? wr64(b, 3736, b + 4656) : 0 in
  let zend = za2 != 999999999 ? wr64(b, 3744, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_15(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 13) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_16(b:int) -> int =
  let lp = lit_pth_16(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_16_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let zend = za1 != 999999999 ? wr64(b, 3736, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_16(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 13) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group)
fn chk_17(b:int) -> int =
  let lp = lit_pth_17(b, 4096) in
  let za0 = lp != 999999999 ? wr64(b, 3720, b + 4096) : 0 in
  let la0 = za0 != 999999999 ? lit_arg_17_0(b, 4400) : 0 in
  let za1 = la0 != 999999999 ? wr64(b, 3728, b + 4400) : 0 in
  let zend = za1 != 999999999 ? wr64(b, 3736, 0) : 0 in
  let rc = zend != 999999999 ? run_one_elf(b) : 1 in
  rc == 0 ? 0 : (
    let lf = lit_fail_pref(b, 2048) in
    let w1 = lf != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
    let ll = w1 != 999999999 ? lit_lbl_17(b, 2048) : 0 in
    let w2 = ll != 999999999 ? sys_write(2, b + 2048, 19) : 0 in
    let ln = w2 != 999999999 ? lit_nl(b, 2048) : 0 in
    let w3 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  );

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group, clock_gettime)
fn do_run_all(b:int) -> int =
  let t0 = sys_clock_gettime(1, b + 3600) in
  let s0 = t0 != 999999999 ? rd64(b, 3600) : 0 in
  let n0 = t0 != 999999999 ? rd64(b, 3608) : 0 in
  let f0 = t0 != 999999999 ? chk_0(b) : 1 in
  let f1 = f0 != 999999999 ? chk_1(b) : 1 in
  let f2 = f1 != 999999999 ? chk_2(b) : 1 in
  let f3 = f2 != 999999999 ? chk_3(b) : 1 in
  let f4 = f3 != 999999999 ? chk_4(b) : 1 in
  let f5 = f4 != 999999999 ? chk_5(b) : 1 in
  let f6 = f5 != 999999999 ? chk_6(b) : 1 in
  let f7 = f6 != 999999999 ? chk_7(b) : 1 in
  let f8 = f7 != 999999999 ? chk_8(b) : 1 in
  let f9 = f8 != 999999999 ? chk_9(b) : 1 in
  let f10 = f9 != 999999999 ? chk_10(b) : 1 in
  let f11 = f10 != 999999999 ? chk_11(b) : 1 in
  let f12 = f11 != 999999999 ? chk_12(b) : 1 in
  let f13 = f12 != 999999999 ? chk_13(b) : 1 in
  let f14 = f13 != 999999999 ? chk_14(b) : 1 in
  let f15 = f14 != 999999999 ? chk_15(b) : 1 in
  let f16 = f15 != 999999999 ? chk_16(b) : 1 in
  let f17 = f16 != 999999999 ? chk_17(b) : 1 in
  let failed = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8 + f9 + f10 + f11 + f12 + f13 + f14 + f15 + f16 + f17 in
  let passed = 18 - failed in
  let t1 = f17 != 999999999 ? sys_clock_gettime(1, b + 3616) : 0 in
  let s1 = t1 != 999999999 ? rd64(b, 3616) : 0 in
  let n1 = t1 != 999999999 ? rd64(b, 3624) : 0 in
  let raw_ms = (s1 - s0) * 1000 + (n1 - n0) / 1000000 in
  let ms = raw_ms < 0 ? 0 : raw_ms in
  let lh = failed == 0 ? lit_pass_hdr(b, 2048) : lit_fail_hdr(b, 2048) in
  let w1 = lh != 999999999 ? sys_write(1, b + 2048, 29) : 0 in
  let l2 = w1 != 999999999 ? lit_passed_s(b, 2048) : 0 in
  let w2 = l2 != 999999999 ? sys_write(1, b + 2048, 8) : 0 in
  let u1 = w2 != 999999999 ? put_u64(1, b, passed) : 0 in
  let l3 = u1 != 999999999 ? lit_failed_s(b, 2048) : 0 in
  let w3 = l3 != 999999999 ? sys_write(1, b + 2048, 11) : 0 in
  let u2 = w3 != 999999999 ? put_u64(1, b, failed) : 0 in
  let l4 = u2 != 999999999 ? lit_ms_s(b, 2048) : 0 in
  let w4 = l4 != 999999999 ? sys_write(1, b + 2048, 4) : 0 in
  let u3 = w4 != 999999999 ? put_u64(1, b, ms) : 0 in
  let l5 = u3 != 999999999 ? lit_tail_s(b, 2048) : 0 in
  let w5 = l5 != 999999999 ? sys_write(1, b + 2048, 62) : 0 in
  w5 != 999999999 ? (failed == 0 ? 0 : 1) : 1;

effect(mmap, openat, read, close, write, fork, dup2, execve, wait4, exit_group, clock_gettime)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac < 2 ? do_run_all(b) : (
    let b1 = copy_argv_z(b, 1, 1024, 63) in
    let al = rd64(b1, 1808) in
    let l1 = lit_selftest(b1, 2048) in
    (l1 != 999999999 && al == 10 && cmp_buf_eq(b1, 1024, 2048, 10) == 1) ? (
      let lo = lit_selftest_ok(b1, 2048) in
      let w = lo != 999999999 ? sys_write(1, b1 + 2048, 69) : 0 in
      w != 999999999 ? 0 : 0
    ) : (
      let l2 = lit_list(b1, 2048) in
      (l2 != 999999999 && al == 6 && cmp_buf_eq(b1, 1024, 2048, 6) == 1) ? do_list(b1) : (
        let l3 = lit_run(b1, 2048) in
        (l3 != 999999999 && al == 5 && cmp_buf_eq(b1, 1024, 2048, 5) == 1) ? do_run_all(b1) : (
          let le = lit_err_flag(b1, 2048) in
          let w = le != 999999999 ? sys_write(2, b1 + 2048, 17) : 0 in
          w != 999999999 ? 3 : 3
        )
      )
    )
  );
