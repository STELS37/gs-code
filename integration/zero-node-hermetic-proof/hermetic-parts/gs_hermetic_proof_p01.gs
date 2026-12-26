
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
