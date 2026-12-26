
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
fn str_eq_z(b:int, o1:int, o2:int, maxn:int) -> int =
  let l1 = c_len(b, o1, maxn) in
  let l2 = c_len(b, o2, maxn) in
  l1 != l2 ? 0 : cmp_buf_eq(b, o1, o2, l1);

effect(mmap)
fn ends_with(b:int, s:int, sl:int, suf:int, sufl:int) -> int =
  sl < sufl ? 0 : cmp_buf_eq(b, s + sl - sufl, suf, sufl);

effect(mmap)
fn starts_with(b:int, s:int, sl:int, pref:int, pfl:int) -> int =
  sl < pfl ? 0 : cmp_buf_eq(b, s, pref, pfl);

effect(mmap)
fn has_sub_inner(b:int, i:int, hay:int, ndl:int, nl:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, 1) + wr64(b, 1816, hay + i) + wr64(b, 1824, ndl) in
  let b1 = z != 999999999 ? iterate(cmp_eq_step, nl, b) : b in
  rd64(b1, 1808);

effect(mmap)
fn has_sub_step(b:int, i:int) -> int =
  rd64(b, 1840) != 0 ? b : (
    let hay = rd64(b, 1848) in
    let ndl = rd64(b, 1856) in
    let nl = rd64(b, 1880) in
    let c0 = buf_byte(b, hay + i) in
    let n0 = buf_byte(b, ndl) in
    c0 != n0 ? b : (
      let eq = has_sub_inner(b, i, hay, ndl, nl) in
      eq == 1 ? (let z = wr64(b, 1840, 1) in z != 999999999 ? b : b) : b
    )
  );

effect(mmap)
fn has_sub(b:int, hay:int, hlen:int, ndl:int, nl:int) -> int =
  (nl <= 0 || hlen < nl) ? 0 : (
    let z = wr64(b, 1840, 0) + wr64(b, 1848, hay) + wr64(b, 1856, ndl) + wr64(b, 1880, nl) in
    let b1 = z != 999999999 ? iterate(has_sub_step, hlen - nl + 1, b) : b in
    rd64(b1, 1840)
  );

fn is_ident(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

effect(mmap)
fn has_call_step(b:int, i:int) -> int =
  rd64(b, 1840) != 0 ? b : (
    let hay = rd64(b, 1848) in
    let ndl = rd64(b, 1856) in
    let nl = rd64(b, 1880) in
    let c0 = buf_byte(b, hay + i) in
    let n0 = buf_byte(b, ndl) in
    (c0 != n0 || (i > 0 && is_ident(buf_byte(b, hay + i - 1)) == 1)) ? b : (
      let eq = has_sub_inner(b, i, hay, ndl, nl) in
      eq == 1 ? (let z = wr64(b, 1840, 1) in z != 999999999 ? b : b) : b
    )
  );

effect(mmap)
fn has_call_or_sym(b:int, hay:int, hlen:int, ndl:int, nl:int) -> int =
  (nl <= 0 || hlen < nl) ? 0 : (
    let z = wr64(b, 1840, 0) + wr64(b, 1848, hay) + wr64(b, 1856, ndl) + wr64(b, 1880, nl) in
    let b1 = z != 999999999 ? iterate(has_call_step, hlen - nl + 1, b) : b in
    rd64(b1, 1840)
  );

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
fn lit_dir_flag(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 45) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 100) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 105) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 114) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 0) : 0 in
  z5 != 999999999 ? 5 : 5;

effect(mmap)
fn lit_dot(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

effect(mmap)
fn lit_git(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 103) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 0) : 0 in
  z4 != 999999999 ? 4 : 4;

effect(mmap)
fn lit_ec(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 99) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  z2 != 999999999 ? 2 : 2;

effect(mmap)
fn lit_t0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 99) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 114) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 105) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 112) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 47) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 122) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 101) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 114) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 45) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 108) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 105) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 98) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 99) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 45) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 103) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 101) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 110) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 101) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 114) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 97) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 116) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 111) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 114) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 115) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 0) : 0 in
  z28 != 999999999 ? 28 : 28;

effect(mmap)
fn lit_t1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 105) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 110) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 116) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 103) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 114) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 97) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 116) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 105) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 111) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 110) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 0) : 0 in
  z11 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_t2(b:int, off:int) -> int =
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
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  z16 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_t3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 111) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 108) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 115) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 0) : 0 in
  z5 != 999999999 ? 5 : 5;

effect(mmap)
fn lit_t4(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 0) : 0 in
  z4 != 999999999 ? 4 : 4;

effect(mmap)
fn lit_t5(b:int, off:int) -> int =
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
fn lit_t6(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 114) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 99) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 0) : 0 in
  z3 != 999999999 ? 3 : 3;

effect(mmap)
fn lit_onf(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 95) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 78) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 79) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 70) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 79) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 76) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 76) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 79) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 87) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_0400000(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 52) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 48) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 48) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 48) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 48) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 48) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_0x20000(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 50) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 48) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 48) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 48) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 48) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_0xB0000(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 66) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 48) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 48) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 48) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 48) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_0xb0000(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 98) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 48) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 48) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 48) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 48) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_odirclo(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 95) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 68) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 73) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 82) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 67) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 76) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 79) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 0) : 0 in
  z9 != 999999999 ? 9 : 9;

effect(mmap)
fn lit_oexcl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 95) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 69) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 88) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 67) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 76) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 0) : 0 in
  z6 != 999999999 ? 6 : 6;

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
fn lit_owronly(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 95) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 87) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 79) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 76) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 89) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 0) : 0 in
  z8 != 999999999 ? 8 : 8;

effect(mmap)
fn lit_otrunc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 95) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 84) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 85) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 67) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_safe_c(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 111) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 112) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 101) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 97) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 102) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 101) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 99) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 97) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 116) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 101) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_deny(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 68) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 69) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 78) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 89) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 61) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 79) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 80) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 69) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 78) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 65) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 84) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 69) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 80) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 69) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 82) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 77) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_0x80(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 56) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 48) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 0) : 0 in
  z4 != 999999999 ? 4 : 4;

effect(mmap)
fn lit_sl_sl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  z2 != 999999999 ? 2 : 2;

effect(mmap)
fn lit_sl_st(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 42) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  z2 != 999999999 ? 2 : 2;

effect(mmap)
fn lit_st_sl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 42) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  z2 != 999999999 ? 2 : 2;

effect(mmap)
fn lit_extern(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 101) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 116) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 114) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 110) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 32) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_static(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 116) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 97) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 105) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 99) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 32) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_sys_oa_p(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 121) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 111) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 112) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 110) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 40) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 0) : 0 in
  z11 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_ret(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 114) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 116) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 117) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 114) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 110) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 32) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_fm(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 44) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 32) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 102) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 108) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 97) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 103) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 44) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 32) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 109) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 111) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 100) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 101) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 41) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 59) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 0) : 0 in
  z15 != 999999999 ? 15 : 15;

effect(mmap)
fn lit_hcos(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 97) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 99) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 108) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 108) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 111) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 114) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 115) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 121) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 109) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 40) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  z16 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_hs(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 97) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 115) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 117) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 98) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 40) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 0) : 0 in
  z8 != 999999999 ? 8 : 8;

effect(mmap)
fn lit_cb1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 41) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 32) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 123) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 0) : 0 in
  z3 != 999999999 ? 3 : 3;

effect(mmap)
fn lit_cb2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 41) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 123) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  z2 != 999999999 ? 2 : 2;

effect(mmap)
fn lit_atfd(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 65) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 84) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 70) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 68) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 67) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 87) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 68) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 0) : 0 in
  z8 != 999999999 ? 8 : 8;

effect(mmap)
fn lit_ordonly(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 95) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 82) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 68) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 79) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 76) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 89) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 0) : 0 in
  z8 != 999999999 ? 8 : 8;

effect(mmap)
fn lit_odir(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 95) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 68) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 73) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 82) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 69) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 67) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 84) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 79) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 82) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 89) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 0) : 0 in
  z11 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_long(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 108) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 110) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 103) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 32) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 0) : 0 in
  z5 != 999999999 ? 5 : 5;

effect(mmap)
fn lit_int(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 105) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 110) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 116) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 32) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 0) : 0 in
  z4 != 999999999 ? 4 : 4;

effect(mmap)
fn lit_i64(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 105) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 54) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 52) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 32) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 0) : 0 in
  z4 != 999999999 ? 4 : 4;

effect(mmap)
fn lit_eq(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 61) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

effect(mmap)
fn lit_oa_p(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 111) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 112) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 101) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 97) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 40) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_sys_oa(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 89) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 83) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 111) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 112) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 110) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_nr_oa(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 95) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 95) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 78) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 111) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 112) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 110) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 97) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 116) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 0) : 0 in
  z11 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_sys_oc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 89) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 83) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 111) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 112) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 110) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 44) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 0) : 0 in
  z9 != 999999999 ? 9 : 9;

effect(mmap)
fn lit_sys_op(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 89) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 83) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 111) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 112) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 110) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 41) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 0) : 0 in
  z9 != 999999999 ? 9 : 9;

effect(mmap)
fn lit_nr_oc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 95) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 95) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 78) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 111) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 112) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 110) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 44) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_ocreat(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 95) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 67) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 82) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 69) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 65) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 84) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_cont_n(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 99) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 110) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 97) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 105) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 110) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 110) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 40) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 0) : 0 in
  z11 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_vr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 86) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 73) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 79) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 76) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 65) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 84) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 73) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 79) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 78) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 82) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 69) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 65) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 68) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 32) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 0) : 0 in
  z15 != 999999999 ? 15 : 15;

effect(mmap)
fn lit_vc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 86) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 73) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 79) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 76) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 65) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 84) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 73) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 79) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 78) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 67) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 82) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 69) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 65) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 84) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 32) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  z16 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_col(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 58) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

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
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 78) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 79) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 70) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 79) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 76) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 76) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 79) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 87) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 65) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 85) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 68) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 73) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 84) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 61) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 80) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 65) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 83) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 83) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 32) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 102) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 105) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 108) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 101) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 115) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 61) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 0) : 0 in
  z29 != 999999999 ? 29 : 29;

effect(mmap)
fn lit_fail_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 78) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 79) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 70) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 79) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 76) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 76) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 79) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 87) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 65) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 85) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 68) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 73) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 84) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 61) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 70) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 65) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 73) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 76) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 32) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 102) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 105) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 108) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 101) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 115) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 61) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 0) : 0 in
  z29 != 999999999 ? 29 : 29;

effect(mmap)
fn lit_s_viol(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 118) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 105) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 111) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 105) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 111) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 110) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 115) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 61) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 0) : 0 in
  z12 != 999999999 ? 12 : 12;

effect(mmap)
fn lit_tail(b:int, off:int) -> int =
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
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 10) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 0) : 0 in
  z30 != 999999999 ? 30 : 30;

effect(mmap)
fn nf_sub(b:int, off:int, n:int, id:int) -> int =
  let nl =
    id == 1 ? lit_onf(b, 3072) :
    id == 2 ? lit_0400000(b, 3072) :
    id == 3 ? lit_0x20000(b, 3072) :
    id == 4 ? lit_0xB0000(b, 3072) :
    id == 5 ? lit_0xb0000(b, 3072) :
    id == 6 ? lit_odirclo(b, 3072) :
    id == 7 ? lit_oexcl(b, 3072) :
    id == 8 ? lit_devnull(b, 3072) :
    id == 9 ? lit_owronly(b, 3072) :
    id == 10 ? lit_otrunc(b, 3072) :
    id == 11 ? lit_safe_c(b, 3072) :
    id == 12 ? lit_deny(b, 3072) :
    id == 13 ? lit_0x80(b, 3072) :
    id == 14 ? lit_sl_st(b, 3072) :
    id == 15 ? lit_st_sl(b, 3072) :
    id == 16 ? lit_extern(b, 3072) :
    id == 17 ? lit_static(b, 3072) :
    id == 18 ? lit_sys_oa_p(b, 3072) :
    id == 19 ? lit_ret(b, 3072) :
    id == 20 ? lit_fm(b, 3072) :
    id == 21 ? lit_hcos(b, 3072) :
    id == 22 ? lit_hs(b, 3072) :
    id == 23 ? lit_cb1(b, 3072) :
    id == 24 ? lit_cb2(b, 3072) :
    id == 25 ? lit_atfd(b, 3072) :
    id == 26 ? lit_ordonly(b, 3072) :
    id == 27 ? lit_odir(b, 3072) :
    id == 28 ? lit_long(b, 3072) :
    id == 29 ? lit_int(b, 3072) :
    id == 30 ? lit_i64(b, 3072) :
    id == 31 ? lit_eq(b, 3072) :
    id == 32 ? lit_oa_p(b, 3072) :
    id == 33 ? lit_sys_oa(b, 3072) :
    id == 34 ? lit_nr_oa(b, 3072) :
    id == 35 ? lit_sys_oc(b, 3072) :
    id == 36 ? lit_sys_op(b, 3072) :
    id == 37 ? lit_nr_oc(b, 3072) :
    id == 38 ? lit_ocreat(b, 3072) :
    lit_cont_n(b, 3072) in
  nl != 999999999 ? has_sub(b, off, n, 3072, nl) : 0;

effect(mmap)
fn nf_win_read_guard(b:int, off:int, n:int) -> int =
  (nf_sub(b, off, n, 1) == 1 || nf_sub(b, off, n, 2) == 1 || nf_sub(b, off, n, 3) == 1 ||
   nf_sub(b, off, n, 4) == 1 || nf_sub(b, off, n, 5) == 1 || nf_sub(b, off, n, 6) == 1 ||
   nf_sub(b, off, n, 7) == 1 || nf_sub(b, off, n, 8) == 1 || nf_sub(b, off, n, 9) == 1 ||
   nf_sub(b, off, n, 10) == 1 || nf_sub(b, off, n, 11) == 1 || nf_sub(b, off, n, 12) == 1) ? 1 : 0;

effect(mmap)
fn nf_win_creat_guard(b:int, off:int, n:int) -> int =
  (nf_sub(b, off, n, 1) == 1 || nf_sub(b, off, n, 2) == 1 || nf_sub(b, off, n, 3) == 1 ||
   nf_sub(b, off, n, 7) == 1 || nf_sub(b, off, n, 13) == 1 || nf_sub(b, off, n, 11) == 1) ? 1 : 0;

effect(mmap)
fn nf_trim_step(b:int, i:int) -> int =
  rd64(b, 2664) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 2648) + i) in
    (c == 32 || c == 9) ? b : (let z = wr64(b, 2664, 1) + wr64(b, 2672, i) in z != 999999999 ? b : b)
  );

effect(mmap)
fn nf_is_decl_or_cmt(b:int, raw:int, rlen:int) -> int =
  let z0 = wr64(b, 2648, raw) + wr64(b, 2664, 0) + wr64(b, 2672, rlen) in
  let b1 = z0 != 999999999 ? iterate(nf_trim_step, rlen, b) : b in
  let i = rd64(b1, 2672) in
  i >= rlen ? 1 : (
    let c0 = buf_byte(b1, raw + i) in
    let c1 = (i + 1 < rlen) ? buf_byte(b1, raw + i + 1) : 0 in
    ((c0 == 47 && (c1 == 47 || c1 == 42)) || c0 == 42 || c0 == 35) ? 1 : (
      let rem = rlen - i in
      let off = raw + i in
      (rem >= 7 && nf_sub(b1, off, 7, 16) == 1) ? 1 : (
        (nf_sub(b1, raw, rlen, 17) == 1 && nf_sub(b1, raw, rlen, 18) == 1) ? 1 : (
          (nf_sub(b1, raw, rlen, 19) == 1 && nf_sub(b1, raw, rlen, 20) == 1) ? 1 : (
            (nf_sub(b1, raw, rlen, 21) == 1 || nf_sub(b1, raw, rlen, 22) == 1) ? 1 : (
              let no_hdr = (nf_sub(b1, raw, rlen, 25) == 0 && nf_sub(b1, raw, rlen, 26) == 0) ? 1 : 0 in
              (rem >= 7 && nf_sub(b1, off, 7, 17) == 1 && (nf_sub(b1, raw, rlen, 23) == 1 || nf_sub(b1, raw, rlen, 24) == 1) && no_hdr == 1 && nf_sub(b1, raw, rlen, 27) == 0) ? 1 : (
                (no_hdr == 1 && nf_sub(b1, raw, rlen, 31) == 0 && (
                  (rem >= 5 && nf_sub(b1, off, 5, 28) == 1) ||
                  (rem >= 4 && nf_sub(b1, off, 4, 29) == 1) ||
                  (rem >= 4 && nf_sub(b1, off, 4, 30) == 1)
                )) ? 1 : 0
              )
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn nf_report(b:int, kind:int, po:int, pl:int, ln:int) -> int =
  let l0 = kind == 1 ? lit_vr(b, 2048) : lit_vc(b, 2048) in
  let l0n = kind == 1 ? 15 : 16 in
  let w0 = l0 != 999999999 ? sys_write(2, b + 2048, l0n) : 0 in
  let w1 = w0 != 999999999 ? sys_write(2, b + po, pl) : 0 in
  let lc = w1 != 999999999 ? lit_col(b, 2048) : 0 in
  let w2 = lc != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
  let wu = w2 != 999999999 ? put_u64(2, b, ln) : 0 in
  let ln2 = wu != 999999999 ? lit_nl(b, 2048) : 0 in
  ln2 != 999999999 ? sys_write(2, b + 2048, 1) : 0;

effect(mmap)
fn nf_win_step(b:int, i:int) -> int =
  rd64(b, 2776) != 0 ? b : (
    let pos = rd64(b, 2784) in
    let tot = rd64(b, 2792) in
    let extra = rd64(b, 2800) in
    (pos >= tot || extra >= 2) ? (let z = wr64(b, 2776, 1) in z != 999999999 ? b : b) : (
      let c = buf_byte(b, 1048576 + pos) in
      let z = wr64(b, 2784, pos + 1) + wr64(b, 2800, c == 10 ? extra + 1 : extra) in
      z != 999999999 ? b : b
    )
  );

effect(mmap)
fn nf_win_end(b:int, pos:int, tot:int, extra:int) -> int =
  let z = wr64(b, 2776, 0) + wr64(b, 2784, pos) + wr64(b, 2792, tot) + wr64(b, 2800, extra) in
  let b1 = z != 999999999 ? iterate(nf_win_step, 4096, b) : b in
  rd64(b1, 2784);

effect(mmap, write)
fn nf_scan_line(b:int, po:int, pl:int, lstart:int, lend:int, next_pos:int, tot:int, lno:int) -> int =
  let raw = 1048576 + lstart in
  let rlen = lend - lstart in
  let in_bc = rd64(b, 2600) in
  in_bc == 1 ? (
    nf_sub(b, raw, rlen, 15) == 1 ? wr64(b, 2600, 0) : 0
  ) : (
    let starts_bc = (nf_sub(b, raw, rlen, 14) == 1 && nf_sub(b, raw, rlen, 15) == 0) ? (
      let z0 = wr64(b, 2648, raw) + wr64(b, 2664, 0) + wr64(b, 2672, rlen) in
      let b1 = z0 != 999999999 ? iterate(nf_trim_step, rlen, b) : b in
      let ws = rd64(b1, 2672) in
      (ws + 1 < rlen && buf_byte(b1, raw + ws) == 47 && buf_byte(b1, raw + ws + 1) == 42) ? 1 : 0
    ) : 0 in
    starts_bc == 1 ? wr64(b, 2600, 1) : (
      nf_is_decl_or_cmt(b, raw, rlen) == 1 ? 0 : (
        let hc = (nf_sub(b, raw, rlen, 32) == 1 || nf_sub(b, raw, rlen, 33) == 1 || nf_sub(b, raw, rlen, 34) == 1 || nf_sub(b, raw, rlen, 35) == 1 || nf_sub(b, raw, rlen, 36) == 1 || nf_sub(b, raw, rlen, 37) == 1) ? 1 : 0 in
        let hcr = nf_sub(b, raw, rlen, 38) in
        (hc == 0 && hcr == 0) ? 0 : (
          nf_sub(b, raw, rlen, 39) == 1 ? 0 : (
            let wend = nf_win_end(b, next_pos, tot, 0) in
            let wlen = wend - lstart in
            (hc == 1 && nf_win_read_guard(b, raw, wlen) == 0) ? (
              let z = wr64(b, 2568, rd64(b, 2568) + 1) in
              z != 999999999 ? nf_report(b, 1, po, pl, lno) : 0
            ) : (
              (hcr == 1 && nf_win_creat_guard(b, raw, wlen) == 0) ? (
                let z = wr64(b, 2568, rd64(b, 2568) + 1) in
                z != 999999999 ? nf_report(b, 2, po, pl, lno) : 0
              ) : 0
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn nf_line_step(b:int, i:int) -> int =
  let c = buf_byte(b, 1048576 + i) in
  c != 10 ? b : (
    let ls = rd64(b, 2624) in
    let ln = rd64(b, 2632) in
    let po = rd64(b, 2680) in
    let pl = rd64(b, 2688) in
    let tot = rd64(b, 2640) in
    let s1 = nf_scan_line(b, po, pl, ls, i, i + 1, tot, ln) in
    let z = s1 != 999999999 ? (wr64(b, 2624, i + 1) + wr64(b, 2632, ln + 1)) : 0 in
    z != 999999999 ? b : b
  );

effect(mmap, read)
fn nf_read_step(b:int, i:int) -> int =
  let done = rd64(b, 2768) in
  let tot = rd64(b, 2760) in
  (done != 0 || tot >= 2097152) ? b : (
    let fd = rd64(b, 2752) in
    let r = sys_read(fd, b + 1048576 + tot, 2097152 - tot) in
    r <= 0 ? (let z = wr64(b, 2768, 1) in z != 999999999 ? b : b) : (
      let z = wr64(b, 2760, tot + r) in
      z != 999999999 ? b : b
    )
  );

effect(mmap, read)
fn nf_read_all(b:int, fd:int, tot:int, iters:int) -> int =
  let z = wr64(b, 2752, fd) + wr64(b, 2760, tot) + wr64(b, 2768, 0) in
  let b1 = z != 999999999 ? iterate(nf_read_step, iters, b) : b in
  rd64(b1, 2760);

effect(mmap)
fn chk_reg_mode(b:int) -> int =
  let m = rd32(b, 2924) in
  (m & 61440) == 32768 ? 1 : 0;

effect(mmap, openat, read, close, fstat, write)
fn nf_check_file(b:int, po:int, pl:int) -> int =
  let fd = sys_openat(0 - 100, b + po, 131072 + 524288, 0) in
  fd < 0 ? 0 : (
    let fs = sys_fstat(fd, b + 2900) in
    let ok = fs == 0 ? chk_reg_mode(b) : 0 in
    ok == 0 ? (let cl = sys_close(fd) in cl != 999999999 ? 0 : 0) : (
      let tot = nf_read_all(b, fd, 0, 256) in
      let cl = sys_close(fd) in
      let z0 = cl != 999999999 ? (wr64(b, 2560, rd64(b, 2560) + 1) + wr64(b, 2600, 0) + wr64(b, 2624, 0) + wr64(b, 2632, 1) + wr64(b, 2640, tot) + wr64(b, 2680, po) + wr64(b, 2688, pl)) : 0 in
      let b1 = z0 != 999999999 ? iterate(nf_line_step, tot, b) : b in
      let ls2 = rd64(b1, 2624) in
      let ln2 = rd64(b1, 2632) in
      ls2 < tot ? nf_scan_line(b1, po, pl, ls2, tot, tot, tot, ln2) : 0
    )
  );

effect(mmap)
fn nf_is_c(b:int, off:int, n:int) -> int =
  let l1 = lit_ec(b, 3072) in
  (l1 != 999999999 && ends_with(b, off, n, 3072, 2) == 1) ? 1 : 0;

effect(mmap)
fn nf_push_dir(b:int, path_off:int, path_len:int, depth:int) -> int =
  let sp = rd64(b, 2592) in
  (depth > 15 || sp >= 1024) ? 0 : (
    let ent = 3145728 + sp * 528 in
    let z0 = wr64(b, ent, path_len) + wr64(b, ent + 8, depth) in
    let z1 = z0 != 999999999 ? copy_bytes(b, path_off, ent + 16, path_len) : 0 in
    let z2 = z1 != 999999999 ? buf_set_byte(b, ent + 16 + path_len, 0) : 0 in
    z2 != 999999999 ? wr64(b, 2592, sp + 1) : 0
  );

effect(mmap, openat, read, close, fstat, getdents64, write)
fn nf_dent_step(b:int, i:int) -> int =
  let pos = rd64(b, 2832) in
  let n = rd64(b, 2824) in
  pos >= n ? b : (
    let dbuf_off = rd64(b, 2816) in
    let reclen = rd16(b, dbuf_off + pos + 16) in
    reclen == 0 ? (let z = wr64(b, 2832, n) in z != 999999999 ? b : b) : (
      let dtype = buf_byte(b, dbuf_off + pos + 18) in
      let no = dbuf_off + pos + 19 in
      let nl = c_len(b, no, 255) in
      let is_dot = (nl == 1 && buf_byte(b, no) == 46) ? 1 : 0 in
      let is_dd = (nl == 2 && buf_byte(b, no) == 46 && buf_byte(b, no + 1) == 46) ? 1 : 0 in
      let is_git = (nl == 4 && buf_byte(b, no) == 46 && buf_byte(b, no + 1) == 103 && buf_byte(b, no + 2) == 105 && buf_byte(b, no + 3) == 116) ? 1 : 0 in
      let depth = rd64(b, 2840) in
      let dir_len = rd64(b, 2848) in
      let r1 = (is_dot == 1 || is_dd == 1 || is_git == 1) ? 0 : (
        let cl = join_path(b, 4096, dir_len, no, nl, 4608) in
        cl < 0 ? 0 : (
          dtype == 4 ? nf_push_dir(b, 4608, cl, depth + 1) : (
            dtype == 8 ? (nf_is_c(b, no, nl) == 1 ? nf_check_file(b, 4608, cl) : 0) : (
              dtype == 0 ? (nf_is_c(b, no, nl) == 1 ? nf_check_file(b, 4608, cl) : nf_push_dir(b, 4608, cl, depth + 1)) : 0
            )
          )
        )
      ) in
      let z = r1 != 999999999 ? wr64(b, 2832, pos + reclen) : 0 in
      z != 999999999 ? b : b
    )
  );

effect(mmap, openat, read, close, fstat, getdents64, write)
fn nf_loop_step(b:int, i:int) -> int =
  rd64(b, 2856) != 0 ? b : (
    let dfd = rd64(b, 2808) in
    let n = sys_getdents64(dfd, b + 12288, 16384) in
    n <= 0 ? (let z = wr64(b, 2856, 1) in z != 999999999 ? b : b) : (
      let z = wr64(b, 2816, 12288) + wr64(b, 2824, n) + wr64(b, 2832, 0) in
      z != 999999999 ? iterate(nf_dent_step, 1024, b) : b
    )
  );

effect(mmap, openat, read, close, fstat, getdents64, write)
fn nf_drain_step(b:int, i:int) -> int =
  let sp = rd64(b, 2592) in
  sp <= 0 ? b : (
    let nsp = sp - 1 in
    let z0 = wr64(b, 2592, nsp) in
    let ent = 3145728 + nsp * 528 in
    let dl = z0 != 999999999 ? rd64(b, ent) : 0 in
    let dp = rd64(b, ent + 8) in
    let z1 = copy_bytes(b, ent + 16, 4096, dl) in
    let z2 = z1 != 999999999 ? buf_set_byte(b, 4096 + dl, 0) : 0 in
    let dfd = z2 != 999999999 ? sys_openat(0 - 100, b + 4096, 65536 + 131072 + 524288, 0) : (0 - 1) in
    dfd < 0 ? b : (
      let z3 = wr64(b, 2808, dfd) + wr64(b, 2840, dp) + wr64(b, 2848, dl) + wr64(b, 2856, 0) in
      let b1 = z3 != 999999999 ? iterate(nf_loop_step, 256, b) : b in
      let cl = sys_close(dfd) in
      cl != 999999999 ? b1 : b1
    )
  );

effect(mmap, openat, read, close, fstat, getdents64, write)
fn nf_walk_dir(b:int, depth:int, dir_off:int, dir_len:int) -> int =
  let z0 = wr64(b, 2592, 0) in
  let z1 = z0 != 999999999 ? nf_push_dir(b, dir_off, dir_len, depth) : 0 in
  let b1 = z1 != 999999999 ? iterate(nf_drain_step, 8192, b) : b in
  b1 != 999999999 ? 0 : 0;

effect(mmap, openat, read, close, fstat, getdents64, write)
fn nf_walk_tree(b:int, root_off:int, root_len:int, id:int) -> int =
  let tl =
    id == 0 ? lit_t0(b, 3584) :
    id == 1 ? lit_t1(b, 3584) :
    id == 2 ? lit_t2(b, 3584) :
    id == 3 ? lit_t3(b, 3584) :
    id == 4 ? lit_t4(b, 3584) :
    id == 5 ? lit_t5(b, 3584) :
    lit_t6(b, 3584) in
  let pl = tl != 999999999 ? join_path(b, root_off, root_len, 3584, tl, 4096) : (0 - 1) in
  pl < 0 ? 0 : nf_walk_dir(b, 0, 4096, pl);

effect(mmap, write)
fn nf_finish(b:int) -> int =
  let files = rd64(b, 2560) in
  let viol = rd64(b, 2568) in
  let pass = viol == 0 ? 1 : 0 in
  let lh = pass == 1 ? lit_pass_hdr(b, 2048) : lit_fail_hdr(b, 2048) in
  let w0 = lh != 999999999 ? sys_write(1, b + 2048, 29) : 0 in
  let u0 = w0 != 999999999 ? put_u64(1, b, files) : 0 in
  let l1 = u0 != 999999999 ? lit_s_viol(b, 2048) : 0 in
  let w1 = l1 != 999999999 ? sys_write(1, b + 2048, 12) : 0 in
  let u1 = w1 != 999999999 ? put_u64(1, b, viol) : 0 in
  let l2 = u1 != 999999999 ? lit_tail(b, 2048) : 0 in
  let w2 = l2 != 999999999 ? sys_write(1, b + 2048, 30) : 0 in
  w2 != 999999999 ? (pass == 1 ? 0 : 1) : 1;

effect(mmap, openat, read, close, fstat, getdents64, write)
fn main() -> int =
  let b = sys_mmap_rw(4194304) in
  let ac = cli_argc() in
  let b1 = ac >= 3 ? copy_argv_z(b, 1, 256, 200) : b in
  let a1l = ac >= 3 ? rd64(b1, 1808) : 0 in
  let ld = lit_dir_flag(b1, 2048) in
  let is_dir = (ac >= 3 && ld != 999999999 && a1l == 5 && cmp_buf_eq(b1, 256, 2048, 5) == 1) ? 1 : 0 in
  let r = is_dir == 1 ? (
    let b2 = copy_argv_z(b1, 2, 4096, 500) in
    let dl = rd64(b2, 1808) in
    nf_walk_dir(b2, 0, 4096, dl)
  ) : (
    let b2 = ac >= 2 ? copy_argv_z(b1, 1, 256, 500) : (let l = lit_dot(b1, 256) in let z = l != 999999999 ? wr64(b1, 1808, 1) : 0 in z != 999999999 ? b1 : b1) in
    let rl = rd64(b2, 1808) in
    let w0 = nf_walk_tree(b2, 256, rl, 0) in
    let w1 = w0 != 999999999 ? nf_walk_tree(b2, 256, rl, 1) : 0 in
    let w2 = w1 != 999999999 ? nf_walk_tree(b2, 256, rl, 2) : 0 in
    let w3 = w2 != 999999999 ? nf_walk_tree(b2, 256, rl, 3) : 0 in
    let w4 = w3 != 999999999 ? nf_walk_tree(b2, 256, rl, 4) : 0 in
    let w5 = w4 != 999999999 ? nf_walk_tree(b2, 256, rl, 5) : 0 in
    w5 != 999999999 ? nf_walk_tree(b2, 256, rl, 6) : 0
  ) in
  r != 999999999 ? nf_finish(b1) : 1;
