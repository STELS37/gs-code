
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
    c == 0 ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, i) in b + (z & 0)) : b
  );

effect(mmap)
fn c_len(b:int, off:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, off) in
  let b1 = iterate(clen_step, maxn, b) + (z & 0) in
  rd64(b1, 1808);

effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 1816) + i) in
  let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
  b + (z & 0);

effect(mmap)
fn copy_bytes(b:int, src:int, dst:int, n:int) -> int =
  let z = wr64(b, 1816, src) + wr64(b, 1824, dst) in
  n <= 0 ? 0 : (let b1 = z != 999999999 ? iterate(copy_bytes_step, n, b) : b in 0 + (b1 & 0));

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 1816), i) in
    c == 0 ? (
      let z = buf_set_byte(b, rd64(b, 1824) + i, 0) + wr64(b, 1800, 1) + wr64(b, 1808, i) in
      b + (z & 0)
    ) : (
      let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
      b + (z & 0)
    )
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, idx) + wr64(b, 1824, dst) + buf_set_byte(b, dst + maxn, 0) in
  iterate(copy_argv_step, maxn, b) + (z & 0);

effect(mmap)
fn cmp_eq_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c1 = buf_byte(b, rd64(b, 1816) + i) in
    let c2 = buf_byte(b, rd64(b, 1824) + i) in
    c1 != c2 ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, 0) in b + (z & 0)) : b
  );

effect(mmap)
fn cmp_buf_eq(b:int, o1:int, o2:int, n:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, 1) + wr64(b, 1816, o1) + wr64(b, 1824, o2) in
  let b1 = iterate(cmp_eq_step, n, b) + (z & 0) in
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
  let b1 = iterate(cmp_eq_step, nl, b) + (z & 0) in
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
      eq == 1 ? (let z = wr64(b, 1840, 1) in b + (z & 0)) : b
    )
  );

effect(mmap)
fn has_sub(b:int, hay:int, hlen:int, ndl:int, nl:int) -> int =
  (nl <= 0 || hlen < nl) ? 0 : (
    let z = wr64(b, 1840, 0) + wr64(b, 1848, hay) + wr64(b, 1856, ndl) + wr64(b, 1880, nl) in
    let b1 = iterate(has_sub_step, hlen - nl + 1, b) + (z & 0) in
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
      eq == 1 ? (let z = wr64(b, 1840, 1) in b + (z & 0)) : b
    )
  );

effect(mmap)
fn has_call_or_sym(b:int, hay:int, hlen:int, ndl:int, nl:int) -> int =
  (nl <= 0 || hlen < nl) ? 0 : (
    let z = wr64(b, 1840, 0) + wr64(b, 1848, hay) + wr64(b, 1856, ndl) + wr64(b, 1880, nl) in
    let b1 = iterate(has_call_step, hlen - nl + 1, b) + (z & 0) in
    rd64(b1, 1840)
  );

effect(mmap)
fn join_path(b:int, dir:int, dl:int, name:int, nl:int, dst:int) -> int =
  dl + 1 + nl + 1 > 512 ? (0 - 1) : (
    let z1 = copy_bytes(b, dir, dst, dl) in
    let need = (dl > 0 && buf_byte(b, dst + dl - 1) != 47) ? 1 : 0 in
    let z2 = need == 1 ? (z1 != 999999999 ? buf_set_byte(b, dst + dl, 47) : 0) : z1 in
    let p2 = dl + need in
    let z3 = copy_bytes(b, name, dst + p2, nl) + (z2 & 0) in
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
    nv == 0 ? (let z2 = z != 999999999 ? wr64(b, 1800, 1) : 0 in b + (z2 & 0)) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn fmt_rev_step(b:int, i:int) -> int =
  let n = rd64(b, 1872) in
  let c = buf_byte(b, 1920 + n - 1 - i) in
  let z = buf_set_byte(b, 1960 + i, c) in
  b + (z & 0);

effect(mmap, write)
fn put_u64(fd:int, b:int, v:int) -> int =
  v == 0 ? (
    let z = buf_set_byte(b, 1960, 48) in
    z != 999999999 ? sys_write(fd, b + 1960, 1) : 0
  ) : (
    let z = wr64(b, 1800, 0) + wr64(b, 1864, v) + wr64(b, 1872, 0) in
    let b1 = iterate(fmt_step, 24, b) + (z & 0) in
    let n = rd64(b1, 1872) in
    let b2 = iterate(fmt_rev_step, n, b1) in
    sys_write(fd, b2 + 1960, n)
  );


effect(mmap)
fn lit_dir_flag(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = buf_set_byte(b, off + 1, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 105) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 114) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 0) + (z4 & 0) in
  5 + (z5 & 0);

effect(mmap)
fn lit_dot(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = buf_set_byte(b, off + 1, 0) + (z0 & 0) in
  1 + (z1 & 0);

effect(mmap)
fn lit_dotdot(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = buf_set_byte(b, off + 1, 46) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 0) + (z1 & 0) in
  2 + (z2 & 0);

effect(mmap)
fn lit_t0(b:int, off:int) -> int =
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
  let z16 = buf_set_byte(b, off + 16, 0) + (z15 & 0) in
  16 + (z16 & 0);

effect(mmap)
fn lit_t1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 105) in
  let z1 = buf_set_byte(b, off + 1, 110) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 116) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 103) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 114) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 105) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 111) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 110) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 0) + (z10 & 0) in
  11 + (z11 & 0);

effect(mmap)
fn lit_t2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 116) in
  let z1 = buf_set_byte(b, off + 1, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 111) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 108) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 115) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 0) + (z4 & 0) in
  5 + (z5 & 0);

effect(mmap)
fn lit_self(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) in
  let z1 = buf_set_byte(b, off + 1, 115) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 122) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 114) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 111) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 108) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 105) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 98) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 99) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 95) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 115) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 99) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 95) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 103) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 97) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 116) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 101) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 46) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 99) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 0) + (z22 & 0) in
  23 + (z23 & 0);

effect(mmap)
fn lit_ec(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = buf_set_byte(b, off + 1, 99) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 0) + (z1 & 0) in
  2 + (z2 & 0);

effect(mmap)
fn lit_eh(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = buf_set_byte(b, off + 1, 104) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 0) + (z1 & 0) in
  2 + (z2 & 0);

effect(mmap)
fn lit_es(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = buf_set_byte(b, off + 1, 115) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 0) + (z1 & 0) in
  2 + (z2 & 0);

effect(mmap)
fn lit_eS(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 0) + (z1 & 0) in
  2 + (z2 & 0);

effect(mmap)
fn lit_c1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = buf_set_byte(b, off + 1, 47) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 0) + (z1 & 0) in
  2 + (z2 & 0);

effect(mmap)
fn lit_c2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = buf_set_byte(b, off + 1, 42) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 0) + (z1 & 0) in
  2 + (z2 & 0);

effect(mmap)
fn lit_c3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 42) in
  let z1 = buf_set_byte(b, off + 1, 0) + (z0 & 0) in
  1 + (z1 & 0);

effect(mmap)
fn lit_c4(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 35) in
  let z1 = buf_set_byte(b, off + 1, 0) + (z0 & 0) in
  1 + (z1 & 0);

effect(mmap)
fn lit_c5(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 101) in
  let z1 = buf_set_byte(b, off + 1, 120) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 116) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 114) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 110) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 32) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 0) + (z6 & 0) in
  7 + (z7 & 0);

effect(mmap)
fn lit_c6(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = buf_set_byte(b, off + 1, 103) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 108) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 111) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 98) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 108) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 0) + (z7 & 0) in
  8 + (z8 & 0);

effect(mmap)
fn lit_c7(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 120) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 114) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 110) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 32) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 0) + (z7 & 0) in
  8 + (z8 & 0);

effect(mmap)
fn lit_pw(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 80) in
  let z1 = buf_set_byte(b, off + 1, 82) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 79) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 84) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 87) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 82) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 73) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 84) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 69) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 0) + (z9 & 0) in
  10 + (z10 & 0);

effect(mmap)
fn lit_px(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 80) in
  let z1 = buf_set_byte(b, off + 1, 82) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 79) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 84) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 69) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 88) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 69) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 67) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 0) + (z8 & 0) in
  9 + (z9 & 0);

effect(mmap)
fn lit_gs_sock(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) in
  let z1 = buf_set_byte(b, off + 1, 115) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 121) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 115) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 115) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 111) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 99) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 107) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 101) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 116) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 40) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 0) + (z13 & 0) in
  14 + (z14 & 0);

effect(mmap)
fn lit_sock(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) in
  let z1 = buf_set_byte(b, off + 1, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 99) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 107) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 116) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 40) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 0) + (z6 & 0) in
  7 + (z7 & 0);

effect(mmap)
fn lit_sys_sock(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = buf_set_byte(b, off + 1, 89) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 83) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 115) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 99) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 107) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 101) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 0) + (z9 & 0) in
  10 + (z10 & 0);

effect(mmap)
fn lit_sclo(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = buf_set_byte(b, off + 1, 79) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 67) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 75) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 95) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 67) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 76) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 79) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 69) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 88) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 69) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 67) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 0) + (z11 & 0) in
  12 + (z12 & 0);

effect(mmap)
fn lit_80001(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 120) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 56) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 48) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 48) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 48) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 49) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 0) + (z6 & 0) in
  7 + (z7 & 0);

effect(mmap)
fn lit_80000(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 120) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 56) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 48) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 48) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 48) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 48) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 0) + (z6 & 0) in
  7 + (z7 & 0);

effect(mmap)
fn lit_mov41(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 109) in
  let z1 = buf_set_byte(b, off + 1, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 118) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 32) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 120) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 44) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 32) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 52) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 49) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 0) + (z10 & 0) in
  11 + (z11 & 0);

effect(mmap)
fn lit_socklbl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) in
  let z1 = buf_set_byte(b, off + 1, 115) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 121) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 115) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 115) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 111) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 99) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 107) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 101) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 116) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 58) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 0) + (z13 & 0) in
  14 + (z14 & 0);

effect(mmap)
fn lit_gs_oa(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) in
  let z1 = buf_set_byte(b, off + 1, 115) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 121) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 115) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 111) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 112) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 110) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 116) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 40) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 0) + (z13 & 0) in
  14 + (z14 & 0);

effect(mmap)
fn lit_oa(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 111) in
  let z1 = buf_set_byte(b, off + 1, 112) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 101) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 110) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 97) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 116) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 40) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 0) + (z6 & 0) in
  7 + (z7 & 0);

effect(mmap)
fn lit_sys_oa(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = buf_set_byte(b, off + 1, 89) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 83) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 112) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 110) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 97) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 0) + (z9 & 0) in
  10 + (z10 & 0);

effect(mmap)
fn lit_sys_oc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = buf_set_byte(b, off + 1, 89) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 83) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 112) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 110) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 44) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 0) + (z8 & 0) in
  9 + (z9 & 0);

effect(mmap)
fn lit_sys_os(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = buf_set_byte(b, off + 1, 89) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 83) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 112) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 110) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 32) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 0) + (z8 & 0) in
  9 + (z9 & 0);

effect(mmap)
fn lit_ocreat(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = buf_set_byte(b, off + 1, 95) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 67) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 69) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 65) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 84) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 0) + (z6 & 0) in
  7 + (z7 & 0);

effect(mmap)
fn lit_owronly(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = buf_set_byte(b, off + 1, 95) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 87) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 79) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 76) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 89) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 0) + (z7 & 0) in
  8 + (z8 & 0);

effect(mmap)
fn lit_ordwr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = buf_set_byte(b, off + 1, 95) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 82) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 68) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 87) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 82) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 0) + (z5 & 0) in
  6 + (z6 & 0);

effect(mmap)
fn lit_otrunc(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = buf_set_byte(b, off + 1, 95) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 84) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 82) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 85) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 67) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 0) + (z6 & 0) in
  7 + (z7 & 0);

effect(mmap)
fn lit_devnull_q(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 34) in
  let z1 = buf_set_byte(b, off + 1, 47) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 100) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 118) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 47) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 110) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 117) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 108) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 108) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 34) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 0) + (z10 & 0) in
  11 + (z11 & 0);

effect(mmap)
fn lit_onf(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = buf_set_byte(b, off + 1, 95) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 78) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 79) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 70) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 79) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 76) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 76) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 79) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 87) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 0) + (z9 & 0) in
  10 + (z10 & 0);

effect(mmap)
fn lit_0400000(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 52) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 48) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 48) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 48) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 48) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 48) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 0) + (z6 & 0) in
  7 + (z7 & 0);

effect(mmap)
fn lit_0x20000(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 120) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 50) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 48) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 48) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 48) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 48) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 0) + (z6 & 0) in
  7 + (z7 & 0);

effect(mmap)
fn lit_oexcl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = buf_set_byte(b, off + 1, 95) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 69) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 88) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 67) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 76) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 0) + (z5 & 0) in
  6 + (z6 & 0);

effect(mmap)
fn lit_viol(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 86) in
  let z1 = buf_set_byte(b, off + 1, 73) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 79) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 76) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 65) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 84) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 73) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 79) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 78) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 32) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 0) + (z9 & 0) in
  10 + (z10 & 0);

effect(mmap)
fn lit_r_wx(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 87) in
  let z1 = buf_set_byte(b, off + 1, 88) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 86) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 73) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 79) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 76) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 65) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 84) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 73) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 79) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 78) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 0) + (z11 & 0) in
  12 + (z12 & 0);

effect(mmap)
fn lit_r_sk(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 83) in
  let z1 = buf_set_byte(b, off + 1, 79) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 67) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 75) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 69) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 84) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 78) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 79) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 67) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 76) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 79) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 69) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 88) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 69) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 67) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 0) + (z16 & 0) in
  17 + (z17 & 0);

effect(mmap)
fn lit_r_oa(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 79) in
  let z1 = buf_set_byte(b, off + 1, 80) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 69) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 78) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 65) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 84) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 78) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 79) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 78) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 79) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 70) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 79) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 76) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 76) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 79) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 87) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 0) + (z17 & 0) in
  18 + (z18 & 0);

effect(mmap)
fn lit_sp(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = buf_set_byte(b, off + 1, 0) + (z0 & 0) in
  1 + (z1 & 0);

effect(mmap)
fn lit_col(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 58) in
  let z1 = buf_set_byte(b, off + 1, 0) + (z0 & 0) in
  1 + (z1 & 0);

effect(mmap)
fn lit_nl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 10) in
  let z1 = buf_set_byte(b, off + 1, 0) + (z0 & 0) in
  1 + (z1 & 0);

effect(mmap)
fn lit_pass_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 90) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 69) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 82) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 79) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 76) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 73) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 66) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 67) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 95) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 83) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 69) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 67) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 95) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 71) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 65) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 84) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 69) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 61) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 80) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 65) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 83) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 83) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 32) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 102) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 105) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 108) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 101) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 115) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 61) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 0) + (z32 & 0) in
  33 + (z33 & 0);

effect(mmap)
fn lit_fail_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 90) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 69) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 82) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 79) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 76) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 73) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 66) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 67) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 95) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 83) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 69) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 67) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 95) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 71) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 65) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 84) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 69) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 61) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 70) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 65) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 73) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 76) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 32) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 102) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 105) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 108) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 101) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 115) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 61) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 0) + (z32 & 0) in
  33 + (z33 & 0);

effect(mmap)
fn lit_s_viol(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = buf_set_byte(b, off + 1, 118) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 105) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 111) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 108) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 116) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 105) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 111) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 110) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 115) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 61) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 0) + (z11 & 0) in
  12 + (z12 & 0);

effect(mmap)
fn lit_s_sock(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = buf_set_byte(b, off + 1, 115) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 111) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 99) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 107) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 102) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 97) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 105) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 108) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 61) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 0) + (z10 & 0) in
  11 + (z11 & 0);

effect(mmap)
fn lit_s_wx(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = buf_set_byte(b, off + 1, 119) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 120) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 102) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 105) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 108) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 61) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 0) + (z8 & 0) in
  9 + (z9 & 0);

effect(mmap)
fn lit_s_oa(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = buf_set_byte(b, off + 1, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 112) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 110) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 116) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 102) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 97) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 105) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 108) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 61) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 0) + (z12 & 0) in
  13 + (z13 & 0);

effect(mmap)
fn lit_tail(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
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
  let z29 = buf_set_byte(b, off + 29, 10) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 0) + (z29 & 0) in
  30 + (z30 & 0);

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
  let w0 = sys_write(2, b + 2048, 10) + (l0 & 0) in
  let lr = (rule_id == 1 ? lit_r_wx(b, 2048) : (rule_id == 2 ? lit_r_sk(b, 2048) : lit_r_oa(b, 2048))) + (w0 & 0) in
  let rlen = rule_id == 1 ? 12 : (rule_id == 2 ? 17 : 18) in
  let w1 = sys_write(2, b + 2048, rlen) + (lr & 0) in
  let lsp = lit_sp(b, 2048) + (w1 & 0) in
  let w2 = sys_write(2, b + 2048, 1) + (lsp & 0) in
  let w3 = sys_write(2, b + path_off, path_len) + (w2 & 0) in
  let lc = lit_col(b, 2048) + (w3 & 0) in
  let w4 = sys_write(2, b + 2048, 1) + (lc & 0) in
  let wu = put_u64(2, b, lineno) + (w4 & 0) in
  let ln = lit_nl(b, 2048) + (wu & 0) in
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
    (c == 32 || c == 9 || c == 13) ? b : (let z = wr64(b, 2664, 1) + wr64(b, 2672, i) in b + (z & 0))
  );

effect(mmap, write)
fn sec_scan_line(b:int, path_off:int, path_len:int, lineno:int, raw:int, rlen:int) -> int =
  let z0 = wr64(b, 2648, raw) + wr64(b, 2664, 0) + wr64(b, 2672, rlen) in
  let b1 = iterate(sec_trim_step, rlen, b) + (z0 & 0) in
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
    let z = (wr64(b, 2624, i + 1) + wr64(b, 2632, ln + 1)) + (s1 & 0) in
    b + (z & 0)
  );

effect(mmap, read)
fn sec_read_step(b:int, i:int) -> int =
  let done = rd64(b, 2768) in
  let tot = rd64(b, 2760) in
  (done != 0 || tot >= 2097152) ? b : (
    let fd = rd64(b, 2752) in
    let r = sys_read(fd, b + 1048576 + tot, 2097152 - tot) in
    r <= 0 ? (let z = wr64(b, 2768, 1) in b + (z & 0)) : (
      let z = wr64(b, 2760, tot + r) in
      b + (z & 0)
    )
  );

effect(mmap, read)
fn sec_read_all(b:int, fd:int, tot:int, iters:int) -> int =
  let z = wr64(b, 2752, fd) + wr64(b, 2760, tot) + wr64(b, 2768, 0) in
  let b1 = iterate(sec_read_step, iters, b) + (z & 0) in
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
      ok == 0 ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
        let tot = sec_read_all(b, fd, 0, 256) in
        let cl = sys_close(fd) in
        let z0 = (wr64(b, 2560, rd64(b, 2560) + 1) + wr64(b, 2624, 0) + wr64(b, 2632, 1) + wr64(b, 2680, path_off) + wr64(b, 2688, path_len)) + (cl & 0) in
        let b1 = iterate(sec_line_step, tot, b) + (z0 & 0) in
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
    let z1 = copy_bytes(b, path_off, ent + 16, path_len) + (z0 & 0) in
    let z2 = buf_set_byte(b, ent + 16 + path_len, 0) + (z1 & 0) in
    z2 != 999999999 ? wr64(b, 2592, sp + 1) : 0
  );

effect(mmap, openat, read, close, fstat, getdents64, write)
fn sec_dent_step(b:int, i:int) -> int =
  let pos = rd64(b, 2832) in
  let n = rd64(b, 2824) in
  pos >= n ? b : (
    let dbuf_off = rd64(b, 2816) in
    let reclen = rd16(b, dbuf_off + pos + 16) in
    reclen == 0 ? (let z = wr64(b, 2832, n) in b + (z & 0)) : (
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
      let z = wr64(b, 2832, pos + reclen) + (r1 & 0) in
      b + (z & 0)
    )
  );

effect(mmap, openat, read, close, fstat, getdents64, write)
fn sec_loop_step(b:int, i:int) -> int =
  rd64(b, 2856) != 0 ? b : (
    let dfd = rd64(b, 2808) in
    let n = sys_getdents64(dfd, b + 12288, 16384) in
    n <= 0 ? (let z = wr64(b, 2856, 1) in b + (z & 0)) : (
      let z = wr64(b, 2816, 12288) + wr64(b, 2824, n) + wr64(b, 2832, 0) in
      iterate(sec_dent_step, 1024, b) + (z & 0)
    )
  );

effect(mmap, openat, read, close, fstat, getdents64, write)
fn sec_drain_step(b:int, i:int) -> int =
  let sp = rd64(b, 2592) in
  sp <= 0 ? b : (
    let nsp = sp - 1 in
    let z0 = wr64(b, 2592, nsp) in
    let ent = 3145728 + nsp * 528 in
    let dl = rd64(b, ent) + (z0 & 0) in
    let dp = rd64(b, ent + 8) in
    let z1 = copy_bytes(b, ent + 16, 4096, dl) in
    let z2 = buf_set_byte(b, 4096 + dl, 0) + (z1 & 0) in
    let dfd = z2 != 999999999 ? sys_openat(0 - 100, b + 4096, 65536 + 131072 + 524288, 0) : (0 - 1) in
    dfd < 0 ? b : (
      let z3 = wr64(b, 2808, dfd) + wr64(b, 2840, dp) + wr64(b, 2848, dl) + wr64(b, 2856, 0) in
      let b1 = iterate(sec_loop_step, 256, b) + (z3 & 0) in
      let cl = sys_close(dfd) in
      b1 + (cl & 0)
    )
  );

effect(mmap, openat, read, close, fstat, getdents64, write)
fn sec_walk_dir(b:int, depth:int, dir_off:int, dir_len:int) -> int =
  let z0 = wr64(b, 2592, 0) in
  let z1 = sec_push_dir(b, dir_off, dir_len, depth) + (z0 & 0) in
  let b1 = iterate(sec_drain_step, 8192, b) + (z1 & 0) in
  0 + (b1 & 0);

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
  let w0 = sys_write(1, b + 2048, 33) + (lh & 0) in
  let u0 = put_u64(1, b, files) + (w0 & 0) in
  let l1 = lit_s_viol(b, 2048) + (u0 & 0) in
  let w1 = sys_write(1, b + 2048, 12) + (l1 & 0) in
  let u1 = put_u64(1, b, tot) + (w1 & 0) in
  let l2 = lit_s_sock(b, 2048) + (u1 & 0) in
  let w2 = sys_write(1, b + 2048, 11) + (l2 & 0) in
  let u2 = put_u64(1, b, sk) + (w2 & 0) in
  let l3 = lit_s_wx(b, 2048) + (u2 & 0) in
  let w3 = sys_write(1, b + 2048, 9) + (l3 & 0) in
  let u3 = put_u64(1, b, wx) + (w3 & 0) in
  let l4 = lit_s_oa(b, 2048) + (u3 & 0) in
  let w4 = sys_write(1, b + 2048, 13) + (l4 & 0) in
  let u4 = put_u64(1, b, oa) + (w4 & 0) in
  let l5 = lit_tail(b, 2048) + (u4 & 0) in
  let w5 = sys_write(1, b + 2048, 30) + (l5 & 0) in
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
    let b2 = ac >= 2 ? copy_argv_z(b1, 1, 256, 500) : (let l = lit_dot(b1, 256) in let z = l != 999999999 ? wr64(b1, 1808, 1) : 0 in b1 + (z & 0)) in
    let rl = rd64(b2, 1808) in
    let w0 = sec_walk_tree(b2, 256, rl, 0) in
    let w1 = sec_walk_tree(b2, 256, rl, 1) + (w0 & 0) in
    w1 != 999999999 ? sec_walk_tree(b2, 256, rl, 2) : 0
  ) in
  r != 999999999 ? sec_finish(b1) : 1;
