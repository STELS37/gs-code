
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
