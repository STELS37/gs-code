
fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn rd64_step(acc:int, i:int, b:int, off:int) -> int =
  acc | (buf_byte(b, off + i) << (i << 3));

fn rd64(b:int, off:int) -> int =
  iterate(rd64_step, 8, 0, b, off);

fn wr64_step(acc:int, i:int, b:int, off:int, v:int) -> int =
  buf_set_byte(b, off + i, (v >> (i << 3)) & 255) + (acc & 0);

fn wr64(b:int, off:int, v:int) -> int =
  iterate(wr64_step, 8, 0, b, off, v) & 0;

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
  (b) + (z & 0);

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
    let z4 = buf_set_byte(b, dst + p2 + nl, 0) + (z3 & 0) in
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
    nv == 0 ? (let z2 = wr64(b, 1800, 1) + (z & 0) in z2 != 999999999 ? b : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn fmt_rev_step(b:int, i:int) -> int =
  let n = rd64(b, 1872) in
  let c = buf_byte(b, 1920 + n - 1 - i) in
  let z = buf_set_byte(b, 1960 + i, c) in
  (b) + (z & 0);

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
  let z1 = buf_set_byte(b, off + 1, 0) + (z0 & 0) in
  (1) + (z1 & 0);

effect(mmap)
fn lit_rtsub(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 108) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 102) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 104) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 45) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 112) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 117) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 114) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 45) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 103) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 115) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 47) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 114) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 117) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 110) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 116) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 105) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 109) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 101) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 0) + (z23 & 0) in
  (24) + (z24 & 0);

effect(mmap)
fn lit_pref(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 0) + (z10 & 0) in
  (11) + (z11 & 0);

effect(mmap)
fn lit_suf(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 108) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 102) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 0) + (z3 & 0) in
  (4) + (z4 & 0);

effect(mmap)
fn lit_devnull(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = buf_set_byte(b, off + 1, 100) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 101) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 118) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 47) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 110) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 117) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 108) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 108) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 0) + (z8 & 0) in
  (9) + (z9 & 0);

effect(mmap)
fn lit_err_path(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 85) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 84) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 73) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 77) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 69) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 83) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 69) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 76) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 70) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 84) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 69) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 83) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 84) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 95) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 71) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 65) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 84) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 69) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 61) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 70) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 65) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 73) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 76) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 32) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 114) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 101) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 97) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 115) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 111) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 110) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 61) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 112) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 97) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 116) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 104) + (z39 & 0) in
  let z41 = buf_set_byte(b, off + 41, 95) + (z40 & 0) in
  let z42 = buf_set_byte(b, off + 42, 116) + (z41 & 0) in
  let z43 = buf_set_byte(b, off + 43, 111) + (z42 & 0) in
  let z44 = buf_set_byte(b, off + 44, 111) + (z43 & 0) in
  let z45 = buf_set_byte(b, off + 45, 95) + (z44 & 0) in
  let z46 = buf_set_byte(b, off + 46, 108) + (z45 & 0) in
  let z47 = buf_set_byte(b, off + 47, 111) + (z46 & 0) in
  let z48 = buf_set_byte(b, off + 48, 110) + (z47 & 0) in
  let z49 = buf_set_byte(b, off + 49, 103) + (z48 & 0) in
  let z50 = buf_set_byte(b, off + 50, 10) + (z49 & 0) in
  let z51 = buf_set_byte(b, off + 51, 0) + (z50 & 0) in
  (51) + (z51 & 0);

effect(mmap)
fn lit_err_dir(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 85) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 84) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 73) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 77) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 69) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 83) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 69) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 76) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 70) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 84) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 69) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 83) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 84) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 95) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 71) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 65) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 84) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 69) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 61) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 70) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 65) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 73) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 76) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 32) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 114) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 101) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 97) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 115) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 111) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 110) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 61) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 111) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 112) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 101) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 110) + (z39 & 0) in
  let z41 = buf_set_byte(b, off + 41, 95) + (z40 & 0) in
  let z42 = buf_set_byte(b, off + 42, 100) + (z41 & 0) in
  let z43 = buf_set_byte(b, off + 43, 105) + (z42 & 0) in
  let z44 = buf_set_byte(b, off + 44, 114) + (z43 & 0) in
  let z45 = buf_set_byte(b, off + 45, 95) + (z44 & 0) in
  let z46 = buf_set_byte(b, off + 46, 102) + (z45 & 0) in
  let z47 = buf_set_byte(b, off + 47, 97) + (z46 & 0) in
  let z48 = buf_set_byte(b, off + 48, 105) + (z47 & 0) in
  let z49 = buf_set_byte(b, off + 49, 108) + (z48 & 0) in
  let z50 = buf_set_byte(b, off + 50, 101) + (z49 & 0) in
  let z51 = buf_set_byte(b, off + 51, 100) + (z50 & 0) in
  let z52 = buf_set_byte(b, off + 52, 10) + (z51 & 0) in
  let z53 = buf_set_byte(b, off + 53, 0) + (z52 & 0) in
  (53) + (z53 & 0);

effect(mmap)
fn lit_err_gd(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 85) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 84) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 73) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 77) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 69) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 83) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 69) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 76) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 70) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 84) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 69) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 83) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 84) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 95) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 71) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 65) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 84) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 69) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 61) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 70) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 65) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 73) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 76) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 32) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 114) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 101) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 97) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 115) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 111) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 110) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 61) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 103) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 101) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 116) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 100) + (z39 & 0) in
  let z41 = buf_set_byte(b, off + 41, 101) + (z40 & 0) in
  let z42 = buf_set_byte(b, off + 42, 110) + (z41 & 0) in
  let z43 = buf_set_byte(b, off + 43, 116) + (z42 & 0) in
  let z44 = buf_set_byte(b, off + 44, 115) + (z43 & 0) in
  let z45 = buf_set_byte(b, off + 45, 95) + (z44 & 0) in
  let z46 = buf_set_byte(b, off + 46, 102) + (z45 & 0) in
  let z47 = buf_set_byte(b, off + 47, 97) + (z46 & 0) in
  let z48 = buf_set_byte(b, off + 48, 105) + (z47 & 0) in
  let z49 = buf_set_byte(b, off + 49, 108) + (z48 & 0) in
  let z50 = buf_set_byte(b, off + 50, 101) + (z49 & 0) in
  let z51 = buf_set_byte(b, off + 51, 100) + (z50 & 0) in
  let z52 = buf_set_byte(b, off + 52, 10) + (z51 & 0) in
  let z53 = buf_set_byte(b, off + 53, 0) + (z52 & 0) in
  (53) + (z53 & 0);

effect(mmap)
fn lit_err_ovf(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 85) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 84) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 73) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 77) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 69) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 83) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 69) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 76) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 70) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 84) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 69) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 83) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 84) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 95) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 71) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 65) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 84) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 69) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 61) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 70) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 65) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 73) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 76) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 32) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 114) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 101) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 97) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 115) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 111) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 110) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 61) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 116) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 97) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 98) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 108) + (z39 & 0) in
  let z41 = buf_set_byte(b, off + 41, 101) + (z40 & 0) in
  let z42 = buf_set_byte(b, off + 42, 95) + (z41 & 0) in
  let z43 = buf_set_byte(b, off + 43, 111) + (z42 & 0) in
  let z44 = buf_set_byte(b, off + 44, 118) + (z43 & 0) in
  let z45 = buf_set_byte(b, off + 45, 101) + (z44 & 0) in
  let z46 = buf_set_byte(b, off + 46, 114) + (z45 & 0) in
  let z47 = buf_set_byte(b, off + 47, 102) + (z46 & 0) in
  let z48 = buf_set_byte(b, off + 48, 108) + (z47 & 0) in
  let z49 = buf_set_byte(b, off + 49, 111) + (z48 & 0) in
  let z50 = buf_set_byte(b, off + 50, 119) + (z49 & 0) in
  let z51 = buf_set_byte(b, off + 51, 10) + (z50 & 0) in
  let z52 = buf_set_byte(b, off + 52, 0) + (z51 & 0) in
  (52) + (z52 & 0);

effect(mmap)
fn lit_err_nf(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 85) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 84) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 73) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 77) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 69) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 83) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 69) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 76) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 70) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 84) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 69) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 83) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 84) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 95) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 71) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 65) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 84) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 69) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 61) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 70) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 65) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 73) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 76) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 32) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 114) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 101) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 97) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 115) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 111) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 110) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 61) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 110) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 111) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 102) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 111) + (z39 & 0) in
  let z41 = buf_set_byte(b, off + 41, 108) + (z40 & 0) in
  let z42 = buf_set_byte(b, off + 42, 108) + (z41 & 0) in
  let z43 = buf_set_byte(b, off + 43, 111) + (z42 & 0) in
  let z44 = buf_set_byte(b, off + 44, 119) + (z43 & 0) in
  let z45 = buf_set_byte(b, off + 45, 95) + (z44 & 0) in
  let z46 = buf_set_byte(b, off + 46, 111) + (z45 & 0) in
  let z47 = buf_set_byte(b, off + 47, 114) + (z46 & 0) in
  let z48 = buf_set_byte(b, off + 48, 95) + (z47 & 0) in
  let z49 = buf_set_byte(b, off + 49, 111) + (z48 & 0) in
  let z50 = buf_set_byte(b, off + 50, 112) + (z49 & 0) in
  let z51 = buf_set_byte(b, off + 51, 101) + (z50 & 0) in
  let z52 = buf_set_byte(b, off + 52, 110) + (z51 & 0) in
  let z53 = buf_set_byte(b, off + 53, 95) + (z52 & 0) in
  let z54 = buf_set_byte(b, off + 54, 102) + (z53 & 0) in
  let z55 = buf_set_byte(b, off + 55, 97) + (z54 & 0) in
  let z56 = buf_set_byte(b, off + 56, 105) + (z55 & 0) in
  let z57 = buf_set_byte(b, off + 57, 108) + (z56 & 0) in
  let z58 = buf_set_byte(b, off + 58, 101) + (z57 & 0) in
  let z59 = buf_set_byte(b, off + 59, 100) + (z58 & 0) in
  let z60 = buf_set_byte(b, off + 60, 10) + (z59 & 0) in
  let z61 = buf_set_byte(b, off + 61, 0) + (z60 & 0) in
  (61) + (z61 & 0);

effect(mmap)
fn lit_err_none(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 85) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 84) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 73) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 77) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 69) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 83) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 69) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 76) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 70) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 84) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 69) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 83) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 84) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 95) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 71) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 65) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 84) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 69) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 61) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 70) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 65) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 73) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 76) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 32) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 114) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 101) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 97) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 115) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 111) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 110) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 61) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 110) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 111) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 95) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 101) + (z39 & 0) in
  let z41 = buf_set_byte(b, off + 41, 108) + (z40 & 0) in
  let z42 = buf_set_byte(b, off + 42, 102) + (z41 & 0) in
  let z43 = buf_set_byte(b, off + 43, 115) + (z42 & 0) in
  let z44 = buf_set_byte(b, off + 44, 95) + (z43 & 0) in
  let z45 = buf_set_byte(b, off + 45, 102) + (z44 & 0) in
  let z46 = buf_set_byte(b, off + 46, 111) + (z45 & 0) in
  let z47 = buf_set_byte(b, off + 47, 117) + (z46 & 0) in
  let z48 = buf_set_byte(b, off + 48, 110) + (z47 & 0) in
  let z49 = buf_set_byte(b, off + 49, 100) + (z48 & 0) in
  let z50 = buf_set_byte(b, off + 50, 10) + (z49 & 0) in
  let z51 = buf_set_byte(b, off + 51, 0) + (z50 & 0) in
  (51) + (z51 & 0);

effect(mmap)
fn lit_fail_p(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 70) in
  let z1 = buf_set_byte(b, off + 1, 65) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 73) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 32) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 0) + (z4 & 0) in
  (5) + (z5 & 0);

effect(mmap)
fn lit_nl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 10) in
  let z1 = buf_set_byte(b, off + 1, 0) + (z0 & 0) in
  (1) + (z1 & 0);

effect(mmap)
fn lit_pass_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 85) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 84) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 73) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 77) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 69) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 83) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 69) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 76) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 70) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 84) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 69) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 83) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 84) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 95) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 71) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 65) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 84) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 69) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 61) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 80) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 65) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 83) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 83) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 32) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 101) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 108) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 102) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 115) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 61) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 0) + (z34 & 0) in
  (35) + (z35 & 0);

effect(mmap)
fn lit_fail_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 85) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 84) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 73) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 77) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 69) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 83) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 69) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 76) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 70) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 84) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 69) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 83) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 84) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 95) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 71) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 65) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 84) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 69) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 61) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 70) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 65) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 73) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 76) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 32) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 101) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 108) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 102) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 115) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 61) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 0) + (z34 & 0) in
  (35) + (z35 & 0);

effect(mmap)
fn lit_slash(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = buf_set_byte(b, off + 1, 0) + (z0 & 0) in
  (1) + (z1 & 0);

effect(mmap)
fn lit_s_fail(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = buf_set_byte(b, off + 1, 102) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 97) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 105) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 108) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 61) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 0) + (z5 & 0) in
  (6) + (z6 & 0);

effect(mmap)
fn lit_s_ms(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 108) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 97) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 112) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 115) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 100) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 109) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 115) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 61) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 0) + (z11 & 0) in
  (12) + (z12 & 0);

effect(mmap)
fn lit_tail(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = buf_set_byte(b, off + 1, 122) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 101) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 114) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 108) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 105) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 98) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 99) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 61) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 49) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 32) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 111) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 95) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 110) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 111) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 111) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 108) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 108) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 111) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 119) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 61) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 48) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 52) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 48) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 48) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 48) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 48) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 48) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 32) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 101) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 110) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 118) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 61) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 101) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 109) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 112) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 116) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 121) + (z39 & 0) in
  let z41 = buf_set_byte(b, off + 41, 10) + (z40 & 0) in
  let z42 = buf_set_byte(b, off + 42, 0) + (z41 & 0) in
  (42) + (z42 & 0);

effect(mmap)
fn lit_vname_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 52) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 46) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 108) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 102) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 0) + (z16 & 0) in
  (17) + (z17 & 0);

effect(mmap)
fn lit_vname_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 54) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 46) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 108) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 102) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 0) + (z16 & 0) in
  (17) + (z17 & 0);

effect(mmap)
fn lit_vname_2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 55) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 46) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 108) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 102) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 0) + (z16 & 0) in
  (17) + (z17 & 0);

effect(mmap)
fn lit_vname_3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 56) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 46) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 108) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 102) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 0) + (z16 & 0) in
  (17) + (z17 & 0);

effect(mmap)
fn lit_vname_4(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 57) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 46) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 108) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 102) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 0) + (z16 & 0) in
  (17) + (z17 & 0);

effect(mmap)
fn lit_vname_5(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 49) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 48) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 46) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 108) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 0) + (z17 & 0) in
  (18) + (z18 & 0);

effect(mmap)
fn lit_vname_6(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 49) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 49) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 46) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 108) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 0) + (z17 & 0) in
  (18) + (z18 & 0);

effect(mmap)
fn lit_vname_7(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 49) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 50) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 46) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 108) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 0) + (z17 & 0) in
  (18) + (z18 & 0);

effect(mmap)
fn lit_vname_8(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 49) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 51) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 46) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 108) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 0) + (z17 & 0) in
  (18) + (z18 & 0);

effect(mmap)
fn lit_vname_9(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 49) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 52) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 46) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 108) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 0) + (z17 & 0) in
  (18) + (z18 & 0);

effect(mmap)
fn lit_vname_10(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 49) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 53) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 46) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 108) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 0) + (z17 & 0) in
  (18) + (z18 & 0);

effect(mmap)
fn lit_vname_11(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 49) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 54) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 46) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 108) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 0) + (z17 & 0) in
  (18) + (z18 & 0);

effect(mmap)
fn lit_vname_12(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 49) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 55) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 46) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 108) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 0) + (z17 & 0) in
  (18) + (z18 & 0);

effect(mmap)
fn lit_vname_13(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 49) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 56) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 46) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 108) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 0) + (z17 & 0) in
  (18) + (z18 & 0);

effect(mmap)
fn lit_vname_14(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 103) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 112) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 49) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 57) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 46) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 108) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 0) + (z17 & 0) in
  (18) + (z18 & 0);

effect(mmap)
fn vec_fill_0(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 13) in
  let v_0_1 = buf_set_byte(b, 6001, 0) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 5) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 3) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 5) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 210) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 4) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 0) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 1) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 1) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_1(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 1) in
  let v_0_1 = buf_set_byte(b, 6001, 0) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 4) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 28) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 32) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 1) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 3) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 57) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 48) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 0) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_2(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 1) in
  let v_0_1 = buf_set_byte(b, 6001, 0) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 1) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 11) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 0) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 1) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 0) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 19) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 1) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 0) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_3(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 1) in
  let v_0_1 = buf_set_byte(b, 6001, 0) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 26) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 0) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 1) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 1) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 1) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 1) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 0) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 4) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_4(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 6) in
  let v_0_1 = buf_set_byte(b, 6001, 0) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 0) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 2) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 3) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 11) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 8) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 0) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 255) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 255) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 255) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 255) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 255) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 255) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 255) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 255) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 0) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 2) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_5(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 208) in
  let v_0_1 = buf_set_byte(b, 6001, 7) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 2) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 29) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 12) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 34) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 56) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 32) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 0) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_6(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 8) in
  let v_0_1 = buf_set_byte(b, 6001, 0) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 11) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 0) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 0) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 0) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 128) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 0) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 0) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_7(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 1) in
  let v_0_1 = buf_set_byte(b, 6001, 0) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 1) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 18) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 64) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 128) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 1) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 1) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 3) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 3) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_8(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 13) in
  let v_0_1 = buf_set_byte(b, 6001, 0) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 1) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 2) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 17) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 0) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 0) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 0) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 0) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_9(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 1) in
  let v_0_1 = buf_set_byte(b, 6001, 0) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 4) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 4) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 64) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 64) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 8) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 0) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 6) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_10(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 8) in
  let v_0_1 = buf_set_byte(b, 6001, 0) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 36) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 1) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 36) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 10) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 66) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 1) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 2) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_11(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 232) in
  let v_0_1 = buf_set_byte(b, 6001, 7) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 2) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 29) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 23) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 59) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 59) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 20) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 1) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_12(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 0) in
  let v_0_1 = buf_set_byte(b, 6001, 246) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 1) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 4) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 0) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 0) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 1) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 2) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 3) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 2) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_13(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 1) in
  let v_0_1 = buf_set_byte(b, 6001, 0) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 0) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 1) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 5) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 0) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 2) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 0) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 64) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

effect(mmap)
fn vec_fill_14(b:int) -> int =
  let v_0_0 = buf_set_byte(b, 6000, 17) in
  let v_0_1 = buf_set_byte(b, 6001, 0) + (v_0_0 & 0) in
  let v_0_2 = buf_set_byte(b, 6002, 0) + (v_0_1 & 0) in
  let v_0_3 = buf_set_byte(b, 6003, 0) + (v_0_2 & 0) in
  let v_0_4 = buf_set_byte(b, 6004, 0) + (v_0_3 & 0) in
  let v_0_5 = buf_set_byte(b, 6005, 0) + (v_0_4 & 0) in
  let v_0_6 = buf_set_byte(b, 6006, 0) + (v_0_5 & 0) in
  let v_0_7 = buf_set_byte(b, 6007, 0) + (v_0_6 & 0) in
  let v_1_0 = buf_set_byte(b, 6008, 40) + (v_0_7 & 0) in
  let v_1_1 = buf_set_byte(b, 6009, 0) + (v_1_0 & 0) in
  let v_1_2 = buf_set_byte(b, 6010, 0) + (v_1_1 & 0) in
  let v_1_3 = buf_set_byte(b, 6011, 0) + (v_1_2 & 0) in
  let v_1_4 = buf_set_byte(b, 6012, 0) + (v_1_3 & 0) in
  let v_1_5 = buf_set_byte(b, 6013, 0) + (v_1_4 & 0) in
  let v_1_6 = buf_set_byte(b, 6014, 0) + (v_1_5 & 0) in
  let v_1_7 = buf_set_byte(b, 6015, 0) + (v_1_6 & 0) in
  let v_2_0 = buf_set_byte(b, 6016, 8) + (v_1_7 & 0) in
  let v_2_1 = buf_set_byte(b, 6017, 0) + (v_2_0 & 0) in
  let v_2_2 = buf_set_byte(b, 6018, 0) + (v_2_1 & 0) in
  let v_2_3 = buf_set_byte(b, 6019, 0) + (v_2_2 & 0) in
  let v_2_4 = buf_set_byte(b, 6020, 0) + (v_2_3 & 0) in
  let v_2_5 = buf_set_byte(b, 6021, 0) + (v_2_4 & 0) in
  let v_2_6 = buf_set_byte(b, 6022, 0) + (v_2_5 & 0) in
  let v_2_7 = buf_set_byte(b, 6023, 0) + (v_2_6 & 0) in
  let v_3_0 = buf_set_byte(b, 6024, 1) + (v_2_7 & 0) in
  let v_3_1 = buf_set_byte(b, 6025, 0) + (v_3_0 & 0) in
  let v_3_2 = buf_set_byte(b, 6026, 0) + (v_3_1 & 0) in
  let v_3_3 = buf_set_byte(b, 6027, 0) + (v_3_2 & 0) in
  let v_3_4 = buf_set_byte(b, 6028, 0) + (v_3_3 & 0) in
  let v_3_5 = buf_set_byte(b, 6029, 0) + (v_3_4 & 0) in
  let v_3_6 = buf_set_byte(b, 6030, 0) + (v_3_5 & 0) in
  let v_3_7 = buf_set_byte(b, 6031, 0) + (v_3_6 & 0) in
  let v_4_0 = buf_set_byte(b, 6032, 1) + (v_3_7 & 0) in
  let v_4_1 = buf_set_byte(b, 6033, 0) + (v_4_0 & 0) in
  let v_4_2 = buf_set_byte(b, 6034, 0) + (v_4_1 & 0) in
  let v_4_3 = buf_set_byte(b, 6035, 0) + (v_4_2 & 0) in
  let v_4_4 = buf_set_byte(b, 6036, 0) + (v_4_3 & 0) in
  let v_4_5 = buf_set_byte(b, 6037, 0) + (v_4_4 & 0) in
  let v_4_6 = buf_set_byte(b, 6038, 0) + (v_4_5 & 0) in
  let v_4_7 = buf_set_byte(b, 6039, 0) + (v_4_6 & 0) in
  let v_5_0 = buf_set_byte(b, 6040, 0) + (v_4_7 & 0) in
  let v_5_1 = buf_set_byte(b, 6041, 0) + (v_5_0 & 0) in
  let v_5_2 = buf_set_byte(b, 6042, 0) + (v_5_1 & 0) in
  let v_5_3 = buf_set_byte(b, 6043, 0) + (v_5_2 & 0) in
  let v_5_4 = buf_set_byte(b, 6044, 0) + (v_5_3 & 0) in
  let v_5_5 = buf_set_byte(b, 6045, 0) + (v_5_4 & 0) in
  let v_5_6 = buf_set_byte(b, 6046, 0) + (v_5_5 & 0) in
  let v_5_7 = buf_set_byte(b, 6047, 0) + (v_5_6 & 0) in
  let v_6_0 = buf_set_byte(b, 6048, 5) + (v_5_7 & 0) in
  let v_6_1 = buf_set_byte(b, 6049, 0) + (v_6_0 & 0) in
  let v_6_2 = buf_set_byte(b, 6050, 0) + (v_6_1 & 0) in
  let v_6_3 = buf_set_byte(b, 6051, 0) + (v_6_2 & 0) in
  let v_6_4 = buf_set_byte(b, 6052, 0) + (v_6_3 & 0) in
  let v_6_5 = buf_set_byte(b, 6053, 0) + (v_6_4 & 0) in
  let v_6_6 = buf_set_byte(b, 6054, 0) + (v_6_5 & 0) in
  let v_6_7 = buf_set_byte(b, 6055, 0) + (v_6_6 & 0) in
  let v_7_0 = buf_set_byte(b, 6056, 64) + (v_6_7 & 0) in
  let v_7_1 = buf_set_byte(b, 6057, 0) + (v_7_0 & 0) in
  let v_7_2 = buf_set_byte(b, 6058, 0) + (v_7_1 & 0) in
  let v_7_3 = buf_set_byte(b, 6059, 0) + (v_7_2 & 0) in
  let v_7_4 = buf_set_byte(b, 6060, 0) + (v_7_3 & 0) in
  let v_7_5 = buf_set_byte(b, 6061, 0) + (v_7_4 & 0) in
  let v_7_6 = buf_set_byte(b, 6062, 0) + (v_7_5 & 0) in
  let v_7_7 = buf_set_byte(b, 6063, 0) + (v_7_6 & 0) in
  (1) + (v_7_7 & 0);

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
            let z1 = buf_set_byte(b, dst + nl, 0) + (z0 & 0) in
            z1 != 999999999 ? wr64(b, 2560, cnt + 1) : 0
          )
        )
      ) in
      let z = wr64(b, 2592, pos + reclen) + (r1 & 0) in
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
      let z2 = wr64(b, 2672, j - 1) + (z & 0) in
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
            let z0 = wr64(b, 17048, 1) + (c1 & 0) in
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
  let b1 = ac >= 2 ? copy_argv_z(b, 1, 256, 400) : (let l = lit_dot(b, 256) in let z = wr64(b, 1808, 1) + (l & 0) in z != 999999999 ? b : b) in
  let rl0 = rd64(b1, 1808) in
  let b2 = rl0 == 0 ? (let l = lit_dot(b1, 256) in let z = wr64(b1, 1808, 1) + (l & 0) in z != 999999999 ? b1 : b1) : b1 in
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
