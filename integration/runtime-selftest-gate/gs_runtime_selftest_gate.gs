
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
fn copy_bytes_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 1816) + i) in
  let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_bytes(b:int, src:int, dst:int, n:int) -> int =
  let z = wr64(b, 1816, src) + wr64(b, 1824, dst) in
  n <= 0 ? 0 : (let b1 = z != 999999999 ? iterate(copy_bytes_step, n, b) : b in b1 != 999999999 ? 0 : 0);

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
fn scmp_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c1 = buf_byte(b, rd64(b, 1816) + i) in
    let c2 = buf_byte(b, rd64(b, 1824) + i) in
    (c1 != c2 || c1 == 0) ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, c1 - c2) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn str_cmp(b:int, o1:int, o2:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, 0) + wr64(b, 1816, o1) + wr64(b, 1824, o2) in
  let b1 = z != 999999999 ? iterate(scmp_step, 64, b) : b in
  rd64(b1, 1808);

effect(mmap)
fn join_path(b:int, dir:int, dl:int, name:int, nl:int, dst:int) -> int =
  dl + 1 + nl + 1 > 512 ? (0 - 1) : (
    let z1 = copy_bytes(b, dir, dst, dl) in
    let need = (dl > 0 && buf_byte(b, dst + dl - 1) != 47) ? 1 : 0 in
    let z2 = need == 1 ? (z1 != 999999999 ? buf_set_byte(b, dst + dl, 47) : 0) : z1 in
    let p2 = dl + need in
    let z3 = z2 != 999999999 ? copy_bytes(b, name, dst + p2, nl) : 0 in
    let z4 = z3 != 999999999 ? buf_set_byte(b, dst + p2 + nl, 0) : 0 in
    z4 != 999999999 ? (p2 + nl) : (0 - 1)
  );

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
fn lit_dot(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

effect(mmap)
fn lit_rtsub(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 108) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 102) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 104) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 111) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 116) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 45) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 112) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 117) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 114) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 101) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 45) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 103) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 115) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 47) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 114) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 117) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 110) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 116) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 105) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 109) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 101) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 0) : 0 in
  z24 != 999999999 ? 24 : 24;

effect(mmap)
fn lit_pref(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 0) : 0 in
  z11 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_suf(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 108) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 102) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 0) : 0 in
  z4 != 999999999 ? 4 : 4;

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
fn lit_err_path(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 85) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 84) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 73) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 77) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 69) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 83) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 69) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 76) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 70) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 84) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 69) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 83) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 84) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 95) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 71) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 65) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 84) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 69) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 61) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 70) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 65) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 73) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 76) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 32) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 114) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 101) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 97) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 115) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 111) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 110) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 61) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 112) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 97) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 116) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 104) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 95) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 116) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 111) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 111) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 95) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 108) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 111) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 110) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 103) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 10) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 0) : 0 in
  z51 != 999999999 ? 51 : 51;

effect(mmap)
fn lit_err_dir(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 85) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 84) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 73) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 77) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 69) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 83) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 69) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 76) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 70) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 84) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 69) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 83) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 84) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 95) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 71) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 65) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 84) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 69) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 61) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 70) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 65) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 73) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 76) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 32) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 114) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 101) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 97) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 115) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 111) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 110) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 61) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 111) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 112) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 101) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 110) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 95) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 100) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 105) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 114) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 95) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 102) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 97) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 105) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 108) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 101) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 100) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 10) : 0 in
  let z53 = z52 != 999999999 ? buf_set_byte(b, off + 53, 0) : 0 in
  z53 != 999999999 ? 53 : 53;

effect(mmap)
fn lit_err_gd(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 85) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 84) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 73) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 77) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 69) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 83) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 69) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 76) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 70) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 84) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 69) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 83) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 84) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 95) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 71) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 65) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 84) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 69) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 61) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 70) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 65) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 73) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 76) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 32) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 114) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 101) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 97) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 115) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 111) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 110) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 61) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 103) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 101) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 116) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 100) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 101) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 110) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 116) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 115) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 95) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 102) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 97) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 105) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 108) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 101) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 100) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 10) : 0 in
  let z53 = z52 != 999999999 ? buf_set_byte(b, off + 53, 0) : 0 in
  z53 != 999999999 ? 53 : 53;

effect(mmap)
fn lit_err_ovf(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 85) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 84) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 73) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 77) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 69) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 83) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 69) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 76) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 70) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 84) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 69) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 83) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 84) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 95) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 71) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 65) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 84) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 69) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 61) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 70) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 65) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 73) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 76) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 32) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 114) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 101) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 97) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 115) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 111) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 110) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 61) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 116) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 97) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 98) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 108) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 101) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 95) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 111) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 118) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 101) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 114) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 102) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 108) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 111) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 119) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 10) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 0) : 0 in
  z52 != 999999999 ? 52 : 52;

effect(mmap)
fn lit_err_nf(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 85) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 84) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 73) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 77) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 69) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 83) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 69) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 76) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 70) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 84) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 69) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 83) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 84) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 95) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 71) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 65) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 84) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 69) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 61) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 70) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 65) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 73) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 76) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 32) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 114) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 101) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 97) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 115) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 111) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 110) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 61) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 110) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 111) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 102) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 111) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 108) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 108) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 111) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 119) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 95) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 111) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 114) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 95) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 111) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 112) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 101) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 110) : 0 in
  let z53 = z52 != 999999999 ? buf_set_byte(b, off + 53, 95) : 0 in
  let z54 = z53 != 999999999 ? buf_set_byte(b, off + 54, 102) : 0 in
  let z55 = z54 != 999999999 ? buf_set_byte(b, off + 55, 97) : 0 in
  let z56 = z55 != 999999999 ? buf_set_byte(b, off + 56, 105) : 0 in
  let z57 = z56 != 999999999 ? buf_set_byte(b, off + 57, 108) : 0 in
  let z58 = z57 != 999999999 ? buf_set_byte(b, off + 58, 101) : 0 in
  let z59 = z58 != 999999999 ? buf_set_byte(b, off + 59, 100) : 0 in
  let z60 = z59 != 999999999 ? buf_set_byte(b, off + 60, 10) : 0 in
  let z61 = z60 != 999999999 ? buf_set_byte(b, off + 61, 0) : 0 in
  z61 != 999999999 ? 61 : 61;

effect(mmap)
fn lit_err_none(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 85) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 84) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 73) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 77) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 69) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 83) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 69) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 76) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 70) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 84) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 69) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 83) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 84) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 95) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 71) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 65) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 84) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 69) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 61) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 70) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 65) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 73) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 76) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 32) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 114) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 101) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 97) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 115) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 111) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 110) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 61) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 110) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 111) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 95) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 101) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 108) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 102) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 115) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 95) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 102) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 111) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 117) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 110) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 100) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 10) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 0) : 0 in
  z51 != 999999999 ? 51 : 51;

effect(mmap)
fn lit_fail_p(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 70) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 65) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 73) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 76) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 32) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 0) : 0 in
  z5 != 999999999 ? 5 : 5;

effect(mmap)
fn lit_nl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 10) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

effect(mmap)
fn lit_pass_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 85) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 84) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 73) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 77) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 69) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 83) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 69) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 76) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 70) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 84) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 69) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 83) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 84) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 95) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 71) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 65) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 84) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 69) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 61) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 80) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 65) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 83) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 83) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 32) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 101) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 108) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 102) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 115) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 61) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 0) : 0 in
  z35 != 999999999 ? 35 : 35;

effect(mmap)
fn lit_fail_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 85) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 84) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 73) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 77) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 69) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 83) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 69) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 76) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 70) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 84) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 69) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 83) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 84) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 95) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 71) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 65) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 84) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 69) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 61) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 70) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 65) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 73) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 76) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 32) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 101) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 108) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 102) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 115) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 61) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 0) : 0 in
  z35 != 999999999 ? 35 : 35;

effect(mmap)
fn lit_slash(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

effect(mmap)
fn lit_s_fail(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 102) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 105) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 61) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 0) : 0 in
  z6 != 999999999 ? 6 : 6;

effect(mmap)
fn lit_s_ms(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 108) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 97) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 112) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 115) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 100) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 109) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 115) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 61) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 0) : 0 in
  z12 != 999999999 ? 12 : 12;

effect(mmap)
fn lit_tail(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 122) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 101) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 114) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 111) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 108) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 105) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 98) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 99) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 61) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 49) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 32) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 111) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 95) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 110) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 111) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 111) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 108) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 108) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 111) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 119) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 61) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 48) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 52) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 48) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 48) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 48) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 48) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 48) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 32) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 101) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 110) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 118) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 61) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 101) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 109) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 112) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 116) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 121) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 10) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 0) : 0 in
  z42 != 999999999 ? 42 : 42;

effect(mmap)
fn lit_vname_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 52) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 46) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 108) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 102) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_vname_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 54) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 46) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 108) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 102) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_vname_2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 55) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 46) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 108) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 102) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_vname_3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 56) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 46) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 108) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 102) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_vname_4(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 57) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 46) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 108) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 102) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_vname_5(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 49) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 48) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 46) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_vname_6(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 49) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 49) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 46) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_vname_7(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 49) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 50) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 46) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_vname_8(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 49) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 51) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 46) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_vname_9(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 49) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 52) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 46) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_vname_10(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 49) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 53) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 46) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_vname_11(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 49) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 54) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 46) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_vname_12(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 49) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 55) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 46) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_vname_13(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 49) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 56) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 46) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_vname_14(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 112) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 49) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 57) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 46) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 108) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn vec_fill_0(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 13) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 0) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 5) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 3) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 5) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 210) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 4) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 0) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 1) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 1) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_1(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 1) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 0) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 4) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 28) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 32) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 1) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 3) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 57) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 48) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 0) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_2(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 1) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 0) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 1) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 11) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 0) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 1) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 0) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 19) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 1) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 0) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_3(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 1) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 0) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 26) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 0) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 1) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 1) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 1) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 1) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 0) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 4) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_4(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 6) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 0) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 0) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 2) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 3) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 11) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 8) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 0) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 255) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 255) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 255) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 255) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 255) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 255) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 255) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 255) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 0) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 2) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_5(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 208) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 7) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 2) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 29) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 12) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 34) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 56) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 32) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 0) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_6(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 8) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 0) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 11) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 0) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 0) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 0) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 128) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 0) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 0) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_7(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 1) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 0) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 1) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 18) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 64) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 128) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 1) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 1) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 3) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 3) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_8(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 13) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 0) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 1) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 2) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 17) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 0) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 0) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 0) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 0) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_9(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 1) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 0) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 4) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 4) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 64) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 64) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 8) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 0) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 6) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_10(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 8) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 0) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 36) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 1) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 36) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 10) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 66) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 1) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 2) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_11(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 232) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 7) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 2) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 29) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 23) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 59) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 59) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 20) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 1) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_12(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 0) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 246) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 1) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 4) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 0) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 0) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 1) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 2) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 3) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 2) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_13(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 1) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 0) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 0) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 1) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 5) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 0) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 2) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 0) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 64) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn vec_fill_14(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 17) in
  let v_0_1 = v_0_0 != 999999999 ? buf_set_byte(b, 6001, 0) : 0 in
  let v_0_2 = v_0_1 != 999999999 ? buf_set_byte(b, 6002, 0) : 0 in
  let v_0_3 = v_0_2 != 999999999 ? buf_set_byte(b, 6003, 0) : 0 in
  let v_0_4 = v_0_3 != 999999999 ? buf_set_byte(b, 6004, 0) : 0 in
  let v_0_5 = v_0_4 != 999999999 ? buf_set_byte(b, 6005, 0) : 0 in
  let v_0_6 = v_0_5 != 999999999 ? buf_set_byte(b, 6006, 0) : 0 in
  let v_0_7 = v_0_6 != 999999999 ? buf_set_byte(b, 6007, 0) : 0 in
  let v_1_0 = v_0_7 != 999999999 ? buf_set_byte(b, 6008, 40) : 0 in
  let v_1_1 = v_1_0 != 999999999 ? buf_set_byte(b, 6009, 0) : 0 in
  let v_1_2 = v_1_1 != 999999999 ? buf_set_byte(b, 6010, 0) : 0 in
  let v_1_3 = v_1_2 != 999999999 ? buf_set_byte(b, 6011, 0) : 0 in
  let v_1_4 = v_1_3 != 999999999 ? buf_set_byte(b, 6012, 0) : 0 in
  let v_1_5 = v_1_4 != 999999999 ? buf_set_byte(b, 6013, 0) : 0 in
  let v_1_6 = v_1_5 != 999999999 ? buf_set_byte(b, 6014, 0) : 0 in
  let v_1_7 = v_1_6 != 999999999 ? buf_set_byte(b, 6015, 0) : 0 in
  let v_2_0 = v_1_7 != 999999999 ? buf_set_byte(b, 6016, 8) : 0 in
  let v_2_1 = v_2_0 != 999999999 ? buf_set_byte(b, 6017, 0) : 0 in
  let v_2_2 = v_2_1 != 999999999 ? buf_set_byte(b, 6018, 0) : 0 in
  let v_2_3 = v_2_2 != 999999999 ? buf_set_byte(b, 6019, 0) : 0 in
  let v_2_4 = v_2_3 != 999999999 ? buf_set_byte(b, 6020, 0) : 0 in
  let v_2_5 = v_2_4 != 999999999 ? buf_set_byte(b, 6021, 0) : 0 in
  let v_2_6 = v_2_5 != 999999999 ? buf_set_byte(b, 6022, 0) : 0 in
  let v_2_7 = v_2_6 != 999999999 ? buf_set_byte(b, 6023, 0) : 0 in
  let v_3_0 = v_2_7 != 999999999 ? buf_set_byte(b, 6024, 1) : 0 in
  let v_3_1 = v_3_0 != 999999999 ? buf_set_byte(b, 6025, 0) : 0 in
  let v_3_2 = v_3_1 != 999999999 ? buf_set_byte(b, 6026, 0) : 0 in
  let v_3_3 = v_3_2 != 999999999 ? buf_set_byte(b, 6027, 0) : 0 in
  let v_3_4 = v_3_3 != 999999999 ? buf_set_byte(b, 6028, 0) : 0 in
  let v_3_5 = v_3_4 != 999999999 ? buf_set_byte(b, 6029, 0) : 0 in
  let v_3_6 = v_3_5 != 999999999 ? buf_set_byte(b, 6030, 0) : 0 in
  let v_3_7 = v_3_6 != 999999999 ? buf_set_byte(b, 6031, 0) : 0 in
  let v_4_0 = v_3_7 != 999999999 ? buf_set_byte(b, 6032, 1) : 0 in
  let v_4_1 = v_4_0 != 999999999 ? buf_set_byte(b, 6033, 0) : 0 in
  let v_4_2 = v_4_1 != 999999999 ? buf_set_byte(b, 6034, 0) : 0 in
  let v_4_3 = v_4_2 != 999999999 ? buf_set_byte(b, 6035, 0) : 0 in
  let v_4_4 = v_4_3 != 999999999 ? buf_set_byte(b, 6036, 0) : 0 in
  let v_4_5 = v_4_4 != 999999999 ? buf_set_byte(b, 6037, 0) : 0 in
  let v_4_6 = v_4_5 != 999999999 ? buf_set_byte(b, 6038, 0) : 0 in
  let v_4_7 = v_4_6 != 999999999 ? buf_set_byte(b, 6039, 0) : 0 in
  let v_5_0 = v_4_7 != 999999999 ? buf_set_byte(b, 6040, 0) : 0 in
  let v_5_1 = v_5_0 != 999999999 ? buf_set_byte(b, 6041, 0) : 0 in
  let v_5_2 = v_5_1 != 999999999 ? buf_set_byte(b, 6042, 0) : 0 in
  let v_5_3 = v_5_2 != 999999999 ? buf_set_byte(b, 6043, 0) : 0 in
  let v_5_4 = v_5_3 != 999999999 ? buf_set_byte(b, 6044, 0) : 0 in
  let v_5_5 = v_5_4 != 999999999 ? buf_set_byte(b, 6045, 0) : 0 in
  let v_5_6 = v_5_5 != 999999999 ? buf_set_byte(b, 6046, 0) : 0 in
  let v_5_7 = v_5_6 != 999999999 ? buf_set_byte(b, 6047, 0) : 0 in
  let v_6_0 = v_5_7 != 999999999 ? buf_set_byte(b, 6048, 5) : 0 in
  let v_6_1 = v_6_0 != 999999999 ? buf_set_byte(b, 6049, 0) : 0 in
  let v_6_2 = v_6_1 != 999999999 ? buf_set_byte(b, 6050, 0) : 0 in
  let v_6_3 = v_6_2 != 999999999 ? buf_set_byte(b, 6051, 0) : 0 in
  let v_6_4 = v_6_3 != 999999999 ? buf_set_byte(b, 6052, 0) : 0 in
  let v_6_5 = v_6_4 != 999999999 ? buf_set_byte(b, 6053, 0) : 0 in
  let v_6_6 = v_6_5 != 999999999 ? buf_set_byte(b, 6054, 0) : 0 in
  let v_6_7 = v_6_6 != 999999999 ? buf_set_byte(b, 6055, 0) : 0 in
  let v_7_0 = v_6_7 != 999999999 ? buf_set_byte(b, 6056, 64) : 0 in
  let v_7_1 = v_7_0 != 999999999 ? buf_set_byte(b, 6057, 0) : 0 in
  let v_7_2 = v_7_1 != 999999999 ? buf_set_byte(b, 6058, 0) : 0 in
  let v_7_3 = v_7_2 != 999999999 ? buf_set_byte(b, 6059, 0) : 0 in
  let v_7_4 = v_7_3 != 999999999 ? buf_set_byte(b, 6060, 0) : 0 in
  let v_7_5 = v_7_4 != 999999999 ? buf_set_byte(b, 6061, 0) : 0 in
  let v_7_6 = v_7_5 != 999999999 ? buf_set_byte(b, 6062, 0) : 0 in
  let v_7_7 = v_7_6 != 999999999 ? buf_set_byte(b, 6063, 0) : 0 in
  v_7_7 != 999999999 ? 1 : 1;

effect(mmap)
fn scalar_vec_for(b:int, name_off:int, nl:int) -> int =
  (let l0 = lit_vname_0(b, 2048) in (l0 != 999999999 && nl == 17 && cmp_buf_eq(b, name_off, 2048, 17) == 1) ? vec_fill_0(b) : ((let l1 = lit_vname_1(b, 2048) in (l1 != 999999999 && nl == 17 && cmp_buf_eq(b, name_off, 2048, 17) == 1) ? vec_fill_1(b) : ((let l2 = lit_vname_2(b, 2048) in (l2 != 999999999 && nl == 17 && cmp_buf_eq(b, name_off, 2048, 17) == 1) ? vec_fill_2(b) : ((let l3 = lit_vname_3(b, 2048) in (l3 != 999999999 && nl == 17 && cmp_buf_eq(b, name_off, 2048, 17) == 1) ? vec_fill_3(b) : ((let l4 = lit_vname_4(b, 2048) in (l4 != 999999999 && nl == 17 && cmp_buf_eq(b, name_off, 2048, 17) == 1) ? vec_fill_4(b) : ((let l5 = lit_vname_5(b, 2048) in (l5 != 999999999 && nl == 18 && cmp_buf_eq(b, name_off, 2048, 18) == 1) ? vec_fill_5(b) : ((let l6 = lit_vname_6(b, 2048) in (l6 != 999999999 && nl == 18 && cmp_buf_eq(b, name_off, 2048, 18) == 1) ? vec_fill_6(b) : ((let l7 = lit_vname_7(b, 2048) in (l7 != 999999999 && nl == 18 && cmp_buf_eq(b, name_off, 2048, 18) == 1) ? vec_fill_7(b) : ((let l8 = lit_vname_8(b, 2048) in (l8 != 999999999 && nl == 18 && cmp_buf_eq(b, name_off, 2048, 18) == 1) ? vec_fill_8(b) : ((let l9 = lit_vname_9(b, 2048) in (l9 != 999999999 && nl == 18 && cmp_buf_eq(b, name_off, 2048, 18) == 1) ? vec_fill_9(b) : ((let l10 = lit_vname_10(b, 2048) in (l10 != 999999999 && nl == 18 && cmp_buf_eq(b, name_off, 2048, 18) == 1) ? vec_fill_10(b) : ((let l11 = lit_vname_11(b, 2048) in (l11 != 999999999 && nl == 18 && cmp_buf_eq(b, name_off, 2048, 18) == 1) ? vec_fill_11(b) : ((let l12 = lit_vname_12(b, 2048) in (l12 != 999999999 && nl == 18 && cmp_buf_eq(b, name_off, 2048, 18) == 1) ? vec_fill_12(b) : ((let l13 = lit_vname_13(b, 2048) in (l13 != 999999999 && nl == 18 && cmp_buf_eq(b, name_off, 2048, 18) == 1) ? vec_fill_13(b) : ((let l14 = lit_vname_14(b, 2048) in (l14 != 999999999 && nl == 18 && cmp_buf_eq(b, name_off, 2048, 18) == 1) ? vec_fill_14(b) : (0))))))))))))))))))))))))))))));

effect(mmap, openat, close)
fn dent_collect_step(b:int, i:int) -> int =
  let pos = rd64(b, 2592) in
  let nread = rd64(b, 2584) in
  (rd64(b, 2624) != 0 || pos >= nread) ? b : (
    let reclen = rd16(b, 8192 + pos + 16) in
    reclen == 0 ? (let z = wr64(b, 2592, nread) in z != 999999999 ? b : b) : (
      let no = 8192 + pos + 19 in
      let nl = c_len(b, no, 255) in
      let lp = lit_pref(b, 2048) in
      let is_p = (lp != 999999999 && nl >= 11 && cmp_buf_eq(b, no, 2048, 11) == 1) ? 1 : 0 in
      let ls = is_p == 1 ? lit_suf(b, 2048) : 0 in
      let is_m = (is_p == 1 && ls != 999999999 && nl >= 4 && cmp_buf_eq(b, no + nl - 4, 2048, 4) == 1) ? 1 : 0 in
      let r1 = is_m == 0 ? 0 : (
        let cnt = rd64(b, 2560) in
        (nl >= 64 || cnt >= 64) ? wr64(b, 2624, 3) : (
          let dfd = rd64(b, 2576) in
          let tfd = sys_openat(dfd, b + no, 131072 + 524288, 0) in
          tfd < 0 ? wr64(b, 2624, 4) : (
            let cl = sys_close(tfd) in
            let dst = 4096 + cnt * 64 in
            let z0 = cl != 999999999 ? copy_bytes(b, no, dst, nl) : 0 in
            let z1 = z0 != 999999999 ? buf_set_byte(b, dst + nl, 0) : 0 in
            z1 != 999999999 ? wr64(b, 2560, cnt + 1) : 0
          )
        )
      ) in
      let z = r1 != 999999999 ? wr64(b, 2592, pos + reclen) : 0 in
      z != 999999999 ? b : b
    )
  );

effect(mmap, openat, close, getdents64)
fn gd_loop_step(b:int, i:int) -> int =
  (rd64(b, 2600) != 0 || rd64(b, 2624) != 0) ? b : (
    let dfd = rd64(b, 2576) in
    let n = sys_getdents64(dfd, b + 8192, 8192) in
    n < 0 ? (let z = wr64(b, 2624, 2) in z != 999999999 ? b : b) : (
      n == 0 ? (let z = wr64(b, 2600, 1) in z != 999999999 ? b : b) : (
        let z = wr64(b, 2584, n) + wr64(b, 2592, 0) in
        z != 999999999 ? iterate(dent_collect_step, 512, b) : b
      )
    )
  );

effect(mmap)
fn sort_shift_step(b:int, k:int) -> int =
  let j = rd64(b, 2672) in
  (rd64(b, 2688) != 0 || j < 0) ? b : (
    str_cmp(b, 4096 + j * 64, 3584) <= 0 ? (let z = wr64(b, 2688, 1) in z != 999999999 ? b : b) : (
      let z = copy_bytes(b, 4096 + j * 64, 4096 + (j + 1) * 64, 64) in
      let z2 = z != 999999999 ? wr64(b, 2672, j - 1) : 0 in
      z2 != 999999999 ? b : b
    )
  );

effect(mmap)
fn sort_outer_step(b:int, idx:int) -> int =
  let cnt = rd64(b, 2560) in
  let i = idx + 1 in
  i >= cnt ? b : (
    let z0 = copy_bytes(b, 4096 + i * 64, 3584, 64) in
    let z1 = z0 != 999999999 ? (wr64(b, 2672, i - 1) + wr64(b, 2688, 0)) : 0 in
    let b1 = z1 != 999999999 ? iterate(sort_shift_step, 64, b) : b in
    let j = rd64(b1, 2672) in
    let z2 = copy_bytes(b1, 3584, 4096 + (j + 1) * 64, 64) in
    z2 != 999999999 ? b1 : b1
  );

effect(mmap, openat, read, write, close, pipe2, fork, dup2, execve, wait4, exit_group)
fn run_one_elf(b:int, name_off:int) -> int =
  let nl = c_len(b, name_off, 63) in
  let rt_len = rd64(b, 2568) in
  let bl = join_path(b, 512, rt_len, name_off, nl, 3072) in
  bl < 0 ? (0 - 1) : (
    let is_sc = scalar_vec_for(b, name_off, nl) in
    let p_ok = is_sc == 0 ? 1 : (
      let p1 = sys_pipe2(b + 17024, 0) in
      p1 != 0 ? 0 : (
        let p2 = sys_pipe2(b + 17032, 0) in
        p2 != 0 ? (
          let c0 = sys_close(rd32(b, 17024)) in
          let c1 = c0 != 999999999 ? sys_close(rd32(b, 17028)) : 0 in
          c1 != 999999999 ? 0 : 0
        ) : (
          let wv = sys_write(rd32(b, 17028), b + 6000, 64) in
          let cw = wv != 999999999 ? sys_close(rd32(b, 17028)) : 0 in
          cw != 999999999 ? 1 : 0
        )
      )
    ) in
    p_ok == 0 ? (0 - 1) : (
      let za = wr64(b, 17000, b + 3072) + wr64(b, 17008, 0) + wr64(b, 17016, 0) in
      let pid = za != 999999999 ? sys_fork() : (0 - 1) in
      pid < 0 ? (0 - 1) : (
        pid == 0 ? (
          let sd = is_sc == 0 ? 0 : (
            let in0 = rd32(b, 17024) in
            let out0 = rd32(b, 17032) in
            let out1 = rd32(b, 17036) in
            let d0 = sys_dup2(in0, 0) in
            let d1 = d0 != 999999999 ? sys_dup2(out1, 1) : 0 in
            let c0 = (d1 != 999999999 && in0 > 1) ? sys_close(in0) : 0 in
            let c1 = (c0 != 999999999 && out0 > 1) ? sys_close(out0) : 0 in
            (c1 != 999999999 && out1 > 1) ? sys_close(out1) : 0
          ) in
          let ld = sd != 999999999 ? lit_devnull(b, 2048) : 0 in
          let dn = ld != 999999999 ? sys_openat(0 - 100, b + 2048, 1 + 524288, 0) : (0 - 1) in
          let dd = dn < 0 ? 0 : (
            let dx1 = is_sc == 0 ? sys_dup2(dn, 1) : 0 in
            let dx2 = dx1 != 999999999 ? sys_dup2(dn, 2) : 0 in
            (dx2 != 999999999 && dn > 2) ? sys_close(dn) : dx2
          ) in
          let ex = dd != 999999999 ? sys_execve(b + 3072, b + 17000, b + 17016) : (0 - 1) in
          sys_exit(ex != 999999999 ? 127 : 127)
        ) : (
          let got = is_sc == 0 ? 8 : (
            let c0 = sys_close(rd32(b, 17024)) in
            let c1 = c0 != 999999999 ? sys_close(rd32(b, 17036)) : 0 in
            let z0 = c1 != 999999999 ? wr64(b, 17048, 1) : 0 in
            let rd = z0 != 999999999 ? sys_read(rd32(b, 17032), b + 17048, 8) : 0 in
            let c2 = rd != 999999999 ? sys_close(rd32(b, 17032)) : 0 in
            c2 != 999999999 ? rd : 0
          ) in
          let wt = sys_wait4(pid, b + 17040, 0, 0) in
          wt < 0 ? (0 - 1) : (
            let st = rd32(b, 17040) in
            (st & 127) != 0 ? (0 - 1) : (
              let rc = (st >> 8) & 255 in
              rc != 0 ? rc : (
                (is_sc == 1 && (got != 8 || rd64(b, 17048) != 0)) ? 1 : 0
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, read, write, close, pipe2, fork, dup2, execve, wait4, exit_group)
fn run_step(b:int, idx:int) -> int =
  let cnt = rd64(b, 2560) in
  idx >= cnt ? b : (
    let no = 4096 + idx * 64 in
    let rc = run_one_elf(b, no) in
    rc == 0 ? (let z = wr64(b, 2608, rd64(b, 2608) + 1) in z != 999999999 ? b : b) : (
      let z = wr64(b, 2616, rd64(b, 2616) + 1) in
      let lp = z != 999999999 ? lit_fail_p(b, 2048) : 0 in
      let w0 = lp != 999999999 ? sys_write(2, b + 2048, 5) : 0 in
      let nl = c_len(b, no, 63) in
      let w1 = w0 != 999999999 ? sys_write(2, b + no, nl) : 0 in
      let ln = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? b : b
    )
  );

effect(mmap, openat, read, write, close, getdents64, pipe2, fork, dup2, execve, wait4, exit_group, clock_gettime)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  let b1 = ac >= 2 ? copy_argv_z(b, 1, 256, 400) : (let l = lit_dot(b, 256) in let z = l != 999999999 ? wr64(b, 1808, 1) : 0 in z != 999999999 ? b : b) in
  let rl0 = rd64(b1, 1808) in
  let b2 = rl0 == 0 ? (let l = lit_dot(b1, 256) in let z = l != 999999999 ? wr64(b1, 1808, 1) : 0 in z != 999999999 ? b1 : b1) : b1 in
  let rl = rd64(b2, 1808) in
  let ls = lit_rtsub(b2, 2048) in
  let rt_len = ls != 999999999 ? join_path(b2, 256, rl, 2048, 24, 512) : (0 - 1) in
  rt_len < 0 ? (
    let le = lit_err_path(b2, 2048) in
    let w = le != 999999999 ? sys_write(2, b2 + 2048, 51) : 0 in
    w != 999999999 ? 2 : 2
  ) : (
    let z0 = wr64(b2, 2568, rt_len) + wr64(b2, 2560, 0) + wr64(b2, 2600, 0) + wr64(b2, 2624, 0) in
    let dfd = z0 != 999999999 ? sys_openat(0 - 100, b2 + 512, 65536 + 131072 + 524288, 0) : (0 - 1) in
    dfd < 0 ? (
      let le = lit_err_dir(b2, 2048) in
      let w = le != 999999999 ? sys_write(2, b2 + 2048, 53) : 0 in
      w != 999999999 ? 2 : 2
    ) : (
      let z1 = wr64(b2, 2576, dfd) in
      let b3 = z1 != 999999999 ? iterate(gd_loop_step, 128, b2) : b2 in
      let cl = sys_close(dfd) in
      let ef = cl != 999999999 ? rd64(b3, 2624) : 2 in
      ef != 0 ? (
        let le = ef == 2 ? lit_err_gd(b3, 2048) : (ef == 3 ? lit_err_ovf(b3, 2048) : lit_err_nf(b3, 2048)) in
        let ln = ef == 2 ? 53 : (ef == 3 ? 52 : 61) in
        let w = le != 999999999 ? sys_write(2, b3 + 2048, ln) : 0 in
        w != 999999999 ? 2 : 2
      ) : (
        let cnt = rd64(b3, 2560) in
        cnt == 0 ? (
          let le = lit_err_none(b3, 2048) in
          let w = le != 999999999 ? sys_write(2, b3 + 2048, 51) : 0 in
          w != 999999999 ? 1 : 1
        ) : (
          let b4 = iterate(sort_outer_step, 64, b3) in
          let t0 = sys_clock_gettime(1, b4 + 17056) in
          let s0 = t0 != 999999999 ? rd64(b4, 17056) : 0 in
          let n0 = t0 != 999999999 ? rd64(b4, 17064) : 0 in
          let z2 = wr64(b4, 2608, 0) + wr64(b4, 2616, 0) in
          let b5 = z2 != 999999999 ? iterate(run_step, 64, b4) : b4 in
          let t1 = sys_clock_gettime(1, b5 + 17056) in
          let s1 = t1 != 999999999 ? rd64(b5, 17056) : 0 in
          let n1 = t1 != 999999999 ? rd64(b5, 17064) : 0 in
          let raw_ms = (s1 - s0) * 1000 + (n1 - n0) / 1000000 in
          let ms = raw_ms < 0 ? 0 : raw_ms in
          let pass = rd64(b5, 2608) in
          let fail = rd64(b5, 2616) in
          let lh = fail == 0 ? lit_pass_hdr(b5, 2048) : lit_fail_hdr(b5, 2048) in
          let w0 = lh != 999999999 ? sys_write(1, b5 + 2048, 35) : 0 in
          let u0 = w0 != 999999999 ? put_u64(1, b5, pass) : 0 in
          let l1 = u0 != 999999999 ? lit_slash(b5, 2048) : 0 in
          let w1 = l1 != 999999999 ? sys_write(1, b5 + 2048, 1) : 0 in
          let u1 = w1 != 999999999 ? put_u64(1, b5, cnt) : 0 in
          let l2 = u1 != 999999999 ? lit_s_fail(b5, 2048) : 0 in
          let w2 = l2 != 999999999 ? sys_write(1, b5 + 2048, 6) : 0 in
          let u2 = w2 != 999999999 ? put_u64(1, b5, fail) : 0 in
          let l3 = u2 != 999999999 ? lit_s_ms(b5, 2048) : 0 in
          let w3 = l3 != 999999999 ? sys_write(1, b5 + 2048, 12) : 0 in
          let u3 = w3 != 999999999 ? put_u64(1, b5, ms) : 0 in
          let l4 = u3 != 999999999 ? lit_tail(b5, 2048) : 0 in
          let w4 = l4 != 999999999 ? sys_write(1, b5 + 2048, 42) : 0 in
          w4 != 999999999 ? (fail == 0 ? 0 : 1) : 1
        )
      )
    )
  );
