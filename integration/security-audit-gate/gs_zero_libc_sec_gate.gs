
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
fn lit_dotdot(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 46) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  z2 != 999999999 ? 2 : 2;

effect(mmap)
fn lit_t0(b:int, off:int) -> int =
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
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 111) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 108) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 115) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 0) : 0 in
  z5 != 999999999 ? 5 : 5;

effect(mmap)
fn lit_self(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 115) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 122) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 114) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 111) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 108) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 105) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 98) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 99) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 95) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 115) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 99) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 95) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 103) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 97) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 116) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 101) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 46) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 99) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 0) : 0 in
  z23 != 999999999 ? 23 : 23;

effect(mmap)
fn lit_ec(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 99) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  z2 != 999999999 ? 2 : 2;

effect(mmap)
fn lit_eh(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 104) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  z2 != 999999999 ? 2 : 2;

effect(mmap)
fn lit_es(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 115) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  z2 != 999999999 ? 2 : 2;

effect(mmap)
fn lit_eS(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  z2 != 999999999 ? 2 : 2;

effect(mmap)
fn lit_c1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  z2 != 999999999 ? 2 : 2;

effect(mmap)
fn lit_c2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 42) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  z2 != 999999999 ? 2 : 2;

effect(mmap)
fn lit_c3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 42) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

effect(mmap)
fn lit_c4(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 35) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

effect(mmap)
fn lit_c5(b:int, off:int) -> int =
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
fn lit_c6(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 103) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 108) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 111) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 98) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 108) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 32) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 0) : 0 in
  z8 != 999999999 ? 8 : 8;

effect(mmap)
fn lit_c7(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 120) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 114) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 110) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 32) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 0) : 0 in
  z8 != 999999999 ? 8 : 8;

effect(mmap)
fn lit_pw(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 80) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 82) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 79) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 84) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 87) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 82) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 73) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 84) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 69) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_px(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 80) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 82) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 79) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 84) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 69) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 88) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 69) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 67) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 0) : 0 in
  z9 != 999999999 ? 9 : 9;

effect(mmap)
fn lit_gs_sock(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 115) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 115) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 121) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 115) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 111) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 99) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 107) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 101) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 116) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 40) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 0) : 0 in
  z14 != 999999999 ? 14 : 14;

effect(mmap)
fn lit_sock(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 99) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 107) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 40) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_sys_sock(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 89) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 83) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 115) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 111) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 99) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 107) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 101) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_sclo(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 79) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 67) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 75) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 95) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 67) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 76) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 79) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 69) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 88) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 69) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 67) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 0) : 0 in
  z12 != 999999999 ? 12 : 12;

effect(mmap)
fn lit_80001(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 56) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 48) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 48) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 48) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 49) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_80000(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 120) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 56) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 48) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 48) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 48) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 48) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  z7 != 999999999 ? 7 : 7;

effect(mmap)
fn lit_mov41(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 109) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 118) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 32) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 120) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 44) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 32) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 52) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 49) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 0) : 0 in
  z11 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_socklbl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 115) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 115) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 121) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 115) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 111) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 99) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 107) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 101) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 116) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 58) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 0) : 0 in
  z14 != 999999999 ? 14 : 14;

effect(mmap)
fn lit_gs_oa(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 115) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 115) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 121) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 115) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 111) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 112) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 101) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 110) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 97) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 116) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 40) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 0) : 0 in
  z14 != 999999999 ? 14 : 14;

effect(mmap)
fn lit_oa(b:int, off:int) -> int =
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
fn lit_sys_os(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 89) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 83) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 111) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 112) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 110) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 32) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 0) : 0 in
  z9 != 999999999 ? 9 : 9;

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
fn lit_ordwr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 95) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 82) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 68) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 87) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 82) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 0) : 0 in
  z6 != 999999999 ? 6 : 6;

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
fn lit_devnull_q(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 34) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 47) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 100) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 118) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 47) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 110) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 117) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 108) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 108) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 34) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 0) : 0 in
  z11 != 999999999 ? 11 : 11;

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
fn lit_viol(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 86) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 73) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 79) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 76) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 65) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 84) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 73) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 79) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 78) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 32) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_r_wx(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 87) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 88) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 86) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 73) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 79) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 76) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 65) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 84) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 73) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 79) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 78) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 0) : 0 in
  z12 != 999999999 ? 12 : 12;

effect(mmap)
fn lit_r_sk(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 79) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 67) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 75) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 69) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 84) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 78) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 79) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 67) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 76) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 79) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 69) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 88) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 69) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 67) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_r_oa(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 80) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 69) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 78) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 65) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 84) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 78) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 79) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 78) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 79) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 70) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 79) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 76) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 76) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 79) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 87) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_sp(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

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
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 90) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 69) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 82) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 79) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 76) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 73) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 66) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 67) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 95) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 83) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 69) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 67) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 95) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 71) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 65) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 84) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 69) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 61) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 80) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 65) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 83) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 83) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 32) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 102) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 105) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 108) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 101) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 115) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 61) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 0) : 0 in
  z33 != 999999999 ? 33 : 33;

effect(mmap)
fn lit_fail_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 90) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 69) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 82) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 79) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 76) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 73) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 66) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 67) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 95) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 83) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 69) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 67) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 95) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 71) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 65) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 84) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 69) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 61) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 70) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 65) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 73) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 76) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 32) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 102) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 105) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 108) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 101) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 115) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 61) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 0) : 0 in
  z33 != 999999999 ? 33 : 33;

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
fn lit_s_sock(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 115) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 111) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 99) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 107) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 102) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 97) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 105) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 108) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 61) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 0) : 0 in
  z11 != 999999999 ? 11 : 11;

effect(mmap)
fn lit_s_wx(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 119) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 120) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 102) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 105) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 108) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 61) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 0) : 0 in
  z9 != 999999999 ? 9 : 9;

effect(mmap)
fn lit_s_oa(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 112) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 110) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 116) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 102) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 97) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 108) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 61) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 0) : 0 in
  z13 != 999999999 ? 13 : 13;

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
fn sec_is_src(b:int, off:int, n:int) -> int =
  let l1 = lit_ec(b, 3072) in
  (l1 != 999999999 && ends_with(b, off, n, 3072, 2) == 1) ? 1 : (
    let l2 = lit_eh(b, 3072) in
    (l2 != 999999999 && ends_with(b, off, n, 3072, 2) == 1) ? 1 : (
      let l3 = lit_es(b, 3072) in
      (l3 != 999999999 && ends_with(b, off, n, 3072, 2) == 1) ? 1 : (
        let l4 = lit_eS(b, 3072) in
        (l4 != 999999999 && ends_with(b, off, n, 3072, 2) == 1) ? 1 : 0
      )
    )
  );

effect(mmap, write)
fn sec_report(b:int, rule_id:int, path_off:int, path_len:int, lineno:int) -> int =
  let l0 = lit_viol(b, 2048) in
  let w0 = l0 != 999999999 ? sys_write(2, b + 2048, 10) : 0 in
  let lr = w0 != 999999999 ? (rule_id == 1 ? lit_r_wx(b, 2048) : (rule_id == 2 ? lit_r_sk(b, 2048) : lit_r_oa(b, 2048))) : 0 in
  let rlen = rule_id == 1 ? 12 : (rule_id == 2 ? 17 : 18) in
  let w1 = lr != 999999999 ? sys_write(2, b + 2048, rlen) : 0 in
  let lsp = w1 != 999999999 ? lit_sp(b, 2048) : 0 in
  let w2 = lsp != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
  let w3 = w2 != 999999999 ? sys_write(2, b + path_off, path_len) : 0 in
  let lc = w3 != 999999999 ? lit_col(b, 2048) : 0 in
  let w4 = lc != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
  let wu = w4 != 999999999 ? put_u64(2, b, lineno) : 0 in
  let ln = wu != 999999999 ? lit_nl(b, 2048) : 0 in
  ln != 999999999 ? sys_write(2, b + 2048, 1) : 0;

effect(mmap)
fn sec_skip_line(b:int, off:int, n:int) -> int =
  let c1 = lit_c1(b, 3072) in
  (c1 != 999999999 && starts_with(b, off, n, 3072, 2) == 1) ? 1 : (
    let c2 = lit_c2(b, 3072) in
    (c2 != 999999999 && starts_with(b, off, n, 3072, 2) == 1) ? 1 : (
      let c3 = lit_c3(b, 3072) in
      (c3 != 999999999 && starts_with(b, off, n, 3072, 1) == 1) ? 1 : (
        let c4 = lit_c4(b, 3072) in
        (c4 != 999999999 && starts_with(b, off, n, 3072, 1) == 1) ? 1 : (
          let c5 = lit_c5(b, 3072) in
          (c5 != 999999999 && starts_with(b, off, n, 3072, 7) == 1) ? 1 : (
            let c6 = lit_c6(b, 3072) in
            (c6 != 999999999 && starts_with(b, off, n, 3072, 8) == 1) ? 1 : (
              let c7 = lit_c7(b, 3072) in
              (c7 != 999999999 && starts_with(b, off, n, 3072, 8) == 1) ? 1 : 0
            )
          )
        )
      )
    )
  );

effect(mmap)
fn sec_has_sub_lit(b:int, off:int, n:int, lit_id:int) -> int =
  let nl =
    lit_id == 1 ? lit_pw(b, 3072) :
    lit_id == 2 ? lit_px(b, 3072) :
    lit_id == 3 ? lit_sclo(b, 3072) :
    lit_id == 4 ? lit_80001(b, 3072) :
    lit_id == 5 ? lit_80000(b, 3072) :
    lit_id == 6 ? lit_mov41(b, 3072) :
    lit_id == 7 ? lit_socklbl(b, 3072) :
    lit_id == 8 ? lit_ocreat(b, 3072) :
    lit_id == 9 ? lit_owronly(b, 3072) :
    lit_id == 10 ? lit_ordwr(b, 3072) :
    lit_id == 11 ? lit_otrunc(b, 3072) :
    lit_id == 12 ? lit_devnull_q(b, 3072) :
    lit_id == 13 ? lit_onf(b, 3072) :
    lit_id == 14 ? lit_0400000(b, 3072) :
    lit_id == 15 ? lit_0x20000(b, 3072) :
    lit_oexcl(b, 3072) in
  nl != 999999999 ? has_sub(b, off, n, 3072, nl) : 0;

effect(mmap)
fn sec_has_call_lit(b:int, off:int, n:int, lit_id:int) -> int =
  let nl =
    lit_id == 1 ? lit_gs_sock(b, 3072) :
    lit_id == 2 ? lit_sock(b, 3072) :
    lit_id == 3 ? lit_sys_sock(b, 3072) :
    lit_id == 4 ? lit_gs_oa(b, 3072) :
    lit_id == 5 ? lit_oa(b, 3072) :
    lit_id == 6 ? lit_sys_oa(b, 3072) :
    lit_id == 7 ? lit_sys_oc(b, 3072) :
    lit_sys_os(b, 3072) in
  nl != 999999999 ? has_call_or_sym(b, off, n, 3072, nl) : 0;

effect(mmap)
fn sec_trim_step(b:int, i:int) -> int =
  rd64(b, 2664) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 2648) + i) in
    (c == 32 || c == 9 || c == 13) ? b : (let z = wr64(b, 2664, 1) + wr64(b, 2672, i) in z != 999999999 ? b : b)
  );

effect(mmap, write)
fn sec_scan_line(b:int, path_off:int, path_len:int, lineno:int, raw:int, rlen:int) -> int =
  let z0 = wr64(b, 2648, raw) + wr64(b, 2664, 0) + wr64(b, 2672, rlen) in
  let b1 = z0 != 999999999 ? iterate(sec_trim_step, rlen, b) : b in
  let s = rd64(b1, 2672) in
  s >= rlen ? 0 : (
    let loff = raw + s in
    let llen = rlen - s in
    sec_skip_line(b1, loff, llen) == 1 ? 0 : (
      let wxf = (sec_has_sub_lit(b1, loff, llen, 1) == 1 && sec_has_sub_lit(b1, loff, llen, 2) == 1) ? (
        let z = wr64(b1, 2576, rd64(b1, 2576) + 1) in
        z != 999999999 ? sec_report(b1, 1, path_off, path_len, lineno) : 0
      ) : 0 in
      let is_sk = (wxf != 999999999 && (sec_has_call_lit(b1, loff, llen, 1) == 1 || sec_has_call_lit(b1, loff, llen, 2) == 1 || sec_has_call_lit(b1, loff, llen, 3) == 1)) ? 1 : 0 in
      let skf = is_sk == 0 ? 0 : (
        (sec_has_sub_lit(b1, loff, llen, 3) == 0 && sec_has_sub_lit(b1, loff, llen, 4) == 0 && sec_has_sub_lit(b1, loff, llen, 5) == 0 && sec_has_sub_lit(b1, loff, llen, 6) == 0 && sec_has_sub_lit(b1, loff, llen, 7) == 0) ? (
          let z = wr64(b1, 2568, rd64(b1, 2568) + 1) in
          z != 999999999 ? sec_report(b1, 2, path_off, path_len, lineno) : 0
        ) : 0
      ) in
      let is_oa = (skf != 999999999 && (sec_has_call_lit(b1, loff, llen, 4) == 1 || sec_has_call_lit(b1, loff, llen, 5) == 1 || sec_has_call_lit(b1, loff, llen, 6) == 1 || sec_has_call_lit(b1, loff, llen, 7) == 1 || sec_has_call_lit(b1, loff, llen, 8) == 1)) ? 1 : 0 in
      is_oa == 0 ? 0 : (
        let hc = sec_has_sub_lit(b1, loff, llen, 8) in
        let is_mut = (hc == 1 || sec_has_sub_lit(b1, loff, llen, 9) == 1 || sec_has_sub_lit(b1, loff, llen, 10) == 1 || sec_has_sub_lit(b1, loff, llen, 11) == 1) ? 1 : 0 in
        is_mut == 0 ? 0 : (
          (sec_has_sub_lit(b1, loff, llen, 12) == 1 && hc == 0) ? 0 : (
            (sec_has_sub_lit(b1, loff, llen, 13) == 0 && sec_has_sub_lit(b1, loff, llen, 14) == 0 && sec_has_sub_lit(b1, loff, llen, 15) == 0 && sec_has_sub_lit(b1, loff, llen, 16) == 0) ? (
              let z = wr64(b1, 2584, rd64(b1, 2584) + 1) in
              z != 999999999 ? sec_report(b1, 3, path_off, path_len, lineno) : 0
            ) : 0
          )
        )
      )
    )
  );

effect(mmap, write)
fn sec_line_step(b:int, i:int) -> int =
  let c = buf_byte(b, 1048576 + i) in
  c != 10 ? b : (
    let ls = rd64(b, 2624) in
    let ln = rd64(b, 2632) in
    let po = rd64(b, 2680) in
    let pl = rd64(b, 2688) in
    let s1 = sec_scan_line(b, po, pl, ln, 1048576 + ls, i - ls) in
    let z = s1 != 999999999 ? (wr64(b, 2624, i + 1) + wr64(b, 2632, ln + 1)) : 0 in
    z != 999999999 ? b : b
  );

effect(mmap, read)
fn sec_read_step(b:int, i:int) -> int =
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
fn sec_read_all(b:int, fd:int, tot:int, iters:int) -> int =
  let z = wr64(b, 2752, fd) + wr64(b, 2760, tot) + wr64(b, 2768, 0) in
  let b1 = z != 999999999 ? iterate(sec_read_step, iters, b) : b in
  rd64(b1, 2760);

effect(mmap)
fn chk_reg_mode(b:int) -> int =
  let m = rd32(b, 2924) in
  (m & 61440) == 32768 ? 1 : 0;

effect(mmap, openat, read, close, fstat, write)
fn sec_scan_file(b:int, path_off:int, path_len:int) -> int =
  let ls = lit_self(b, 3072) in
  (ls != 999999999 && ends_with(b, path_off, path_len, 3072, 23) == 1) ? 0 : (
    let fd = sys_openat(0 - 100, b + path_off, 131072 + 524288, 0) in
    fd < 0 ? 0 : (
      let fs = sys_fstat(fd, b + 2900) in
      let ok = fs == 0 ? chk_reg_mode(b) : 0 in
      ok == 0 ? (let cl = sys_close(fd) in cl != 999999999 ? 0 : 0) : (
        let tot = sec_read_all(b, fd, 0, 256) in
        let cl = sys_close(fd) in
        let z0 = cl != 999999999 ? (wr64(b, 2560, rd64(b, 2560) + 1) + wr64(b, 2624, 0) + wr64(b, 2632, 1) + wr64(b, 2680, path_off) + wr64(b, 2688, path_len)) : 0 in
        let b1 = z0 != 999999999 ? iterate(sec_line_step, tot, b) : b in
        let ls2 = rd64(b1, 2624) in
        let ln2 = rd64(b1, 2632) in
        ls2 < tot ? sec_scan_line(b1, path_off, path_len, ln2, 1048576 + ls2, tot - ls2) : 0
      )
    )
  );

effect(mmap)
fn sec_push_dir(b:int, path_off:int, path_len:int, depth:int) -> int =
  let sp = rd64(b, 2592) in
  (depth > 15 || sp >= 1024) ? 0 : (
    let ent = 3145728 + sp * 528 in
    let z0 = wr64(b, ent, path_len) + wr64(b, ent + 8, depth) in
    let z1 = z0 != 999999999 ? copy_bytes(b, path_off, ent + 16, path_len) : 0 in
    let z2 = z1 != 999999999 ? buf_set_byte(b, ent + 16 + path_len, 0) : 0 in
    z2 != 999999999 ? wr64(b, 2592, sp + 1) : 0
  );

effect(mmap, openat, read, close, fstat, getdents64, write)
fn sec_dent_step(b:int, i:int) -> int =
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
      let depth = rd64(b, 2840) in
      let dir_len = rd64(b, 2848) in
      let r1 = (is_dot == 1 || is_dd == 1) ? 0 : (
        let cl = join_path(b, 4096, dir_len, no, nl, 4608) in
        cl < 0 ? 0 : (
          dtype == 4 ? sec_push_dir(b, 4608, cl, depth + 1) : (
            dtype == 8 ? (sec_is_src(b, no, nl) == 1 ? sec_scan_file(b, 4608, cl) : 0) : (
              dtype == 0 ? (sec_is_src(b, no, nl) == 1 ? sec_scan_file(b, 4608, cl) : sec_push_dir(b, 4608, cl, depth + 1)) : 0
            )
          )
        )
      ) in
      let z = r1 != 999999999 ? wr64(b, 2832, pos + reclen) : 0 in
      z != 999999999 ? b : b
    )
  );

effect(mmap, openat, read, close, fstat, getdents64, write)
fn sec_loop_step(b:int, i:int) -> int =
  rd64(b, 2856) != 0 ? b : (
    let dfd = rd64(b, 2808) in
    let n = sys_getdents64(dfd, b + 12288, 16384) in
    n <= 0 ? (let z = wr64(b, 2856, 1) in z != 999999999 ? b : b) : (
      let z = wr64(b, 2816, 12288) + wr64(b, 2824, n) + wr64(b, 2832, 0) in
      z != 999999999 ? iterate(sec_dent_step, 1024, b) : b
    )
  );

effect(mmap, openat, read, close, fstat, getdents64, write)
fn sec_drain_step(b:int, i:int) -> int =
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
      let b1 = z3 != 999999999 ? iterate(sec_loop_step, 256, b) : b in
      let cl = sys_close(dfd) in
      cl != 999999999 ? b1 : b1
    )
  );

effect(mmap, openat, read, close, fstat, getdents64, write)
fn sec_walk_dir(b:int, depth:int, dir_off:int, dir_len:int) -> int =
  let z0 = wr64(b, 2592, 0) in
  let z1 = z0 != 999999999 ? sec_push_dir(b, dir_off, dir_len, depth) : 0 in
  let b1 = z1 != 999999999 ? iterate(sec_drain_step, 8192, b) : b in
  b1 != 999999999 ? 0 : 0;

effect(mmap, openat, read, close, fstat, getdents64, write)
fn sec_walk_tree(b:int, root_off:int, root_len:int, tree_id:int) -> int =
  let tl = tree_id == 0 ? lit_t0(b, 3584) : (tree_id == 1 ? lit_t1(b, 3584) : lit_t2(b, 3584)) in
  let pl = tl != 999999999 ? join_path(b, root_off, root_len, 3584, tl, 4096) : (0 - 1) in
  pl < 0 ? 0 : sec_walk_dir(b, 0, 4096, pl);

effect(mmap, openat, read, close, fstat, getdents64, write)
fn sec_finish(b:int) -> int =
  let files = rd64(b, 2560) in
  let sk = rd64(b, 2568) in
  let wx = rd64(b, 2576) in
  let oa = rd64(b, 2584) in
  let tot = sk + wx + oa in
  let pass = (tot == 0 && files > 0) ? 1 : 0 in
  let lh = pass == 1 ? lit_pass_hdr(b, 2048) : lit_fail_hdr(b, 2048) in
  let w0 = lh != 999999999 ? sys_write(1, b + 2048, 33) : 0 in
  let u0 = w0 != 999999999 ? put_u64(1, b, files) : 0 in
  let l1 = u0 != 999999999 ? lit_s_viol(b, 2048) : 0 in
  let w1 = l1 != 999999999 ? sys_write(1, b + 2048, 12) : 0 in
  let u1 = w1 != 999999999 ? put_u64(1, b, tot) : 0 in
  let l2 = u1 != 999999999 ? lit_s_sock(b, 2048) : 0 in
  let w2 = l2 != 999999999 ? sys_write(1, b + 2048, 11) : 0 in
  let u2 = w2 != 999999999 ? put_u64(1, b, sk) : 0 in
  let l3 = u2 != 999999999 ? lit_s_wx(b, 2048) : 0 in
  let w3 = l3 != 999999999 ? sys_write(1, b + 2048, 9) : 0 in
  let u3 = w3 != 999999999 ? put_u64(1, b, wx) : 0 in
  let l4 = u3 != 999999999 ? lit_s_oa(b, 2048) : 0 in
  let w4 = l4 != 999999999 ? sys_write(1, b + 2048, 13) : 0 in
  let u4 = w4 != 999999999 ? put_u64(1, b, oa) : 0 in
  let l5 = u4 != 999999999 ? lit_tail(b, 2048) : 0 in
  let w5 = l5 != 999999999 ? sys_write(1, b + 2048, 30) : 0 in
  w5 != 999999999 ? (pass == 1 ? 0 : 1) : 1;

effect(mmap, openat, read, close, fstat, getdents64, write)
fn main() -> int =
  let b = sys_mmap_rw(4194304) in
  let ac = cli_argc() in
  let b1 = ac == 3 ? copy_argv_z(b, 1, 256, 200) : b in
  let a1l = ac == 3 ? rd64(b1, 1808) : 0 in
  let ld = lit_dir_flag(b1, 2048) in
  let is_dir = (ac == 3 && ld != 999999999 && a1l == 5 && cmp_buf_eq(b1, 256, 2048, 5) == 1) ? 1 : 0 in
  let r = is_dir == 1 ? (
    let b2 = copy_argv_z(b1, 2, 4096, 500) in
    let dl = rd64(b2, 1808) in
    sec_walk_dir(b2, 0, 4096, dl)
  ) : (
    let b2 = ac >= 2 ? copy_argv_z(b1, 1, 256, 500) : (let l = lit_dot(b1, 256) in let z = l != 999999999 ? wr64(b1, 1808, 1) : 0 in z != 999999999 ? b1 : b1) in
    let rl = rd64(b2, 1808) in
    let w0 = sec_walk_tree(b2, 256, rl, 0) in
    let w1 = w0 != 999999999 ? sec_walk_tree(b2, 256, rl, 1) : 0 in
    w1 != 999999999 ? sec_walk_tree(b2, 256, rl, 2) : 0
  ) in
  r != 999999999 ? sec_finish(b1) : 1;
