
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
fn copy_c_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 1816) + i) in
    c == 0 ? (
      let z = buf_set_byte(b, rd64(b, 1824) + i, 0) + wr64(b, 1800, 1) + wr64(b, 1808, i) in
      z != 999999999 ? b : b
    ) : (
      let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
      z != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_cstr(b:int, dst:int, src:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, src) + wr64(b, 1824, dst) + buf_set_byte(b, dst + maxn, 0) in
  let b1 = z != 999999999 ? iterate(copy_c_step, maxn, b) : b in
  rd64(b1, 1808);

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
fn dotdot_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let off = rd64(b, 1816) in
    let c0 = buf_byte(b, off + i) in
    let c1 = buf_byte(b, off + i + 1) in
    (c0 == 46 && c1 == 46) ? (
      let l = (i == 0 || buf_byte(b, off + i - 1) == 47) ? 1 : 0 in
      let c2 = buf_byte(b, off + i + 2) in
      let r = (c2 == 0 || c2 == 47) ? 1 : 0 in
      (l == 1 && r == 1) ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, 1) in z != 999999999 ? b : b) : b
    ) : b
  );

effect(mmap)
fn has_dotdot_seg(b:int, off:int) -> int =
  let c0 = buf_byte(b, off) in
  c0 == 0 ? 1 : (
    let len = c_len(b, off, 512) in
    len < 2 ? 0 : (
      let z = wr64(b, 1800, 0) + wr64(b, 1808, 0) + wr64(b, 1816, off) in
      let b1 = z != 999999999 ? iterate(dotdot_step, len - 1, b) : b in
      rd64(b1, 1808)
    )
  );

effect(mmap)
fn join_path(b:int, base:int, name:int, dst:int, cap:int) -> int =
  let lb = c_len(b, base, 512) in
  let ln = c_len(b, name, 256) in
  (lb + 1 + ln + 1 > cap) ? 0 : (
    let c1 = copy_cstr(b, dst, base, lb) in
    let has_sl = (c1 != 999999999 && lb > 0 && buf_byte(b, dst + lb - 1) == 47) ? 1 : 0 in
    let p = has_sl == 1 ? lb : (buf_set_byte(b, dst + lb, 47) != 999999999 ? lb + 1 : lb + 1) in
    let c2 = p != 999999999 ? copy_cstr(b, dst + p, name, ln) : 0 in
    let z = c2 != 999999999 ? buf_set_byte(b, dst + p + ln, 0) : 0 in
    z != 999999999 ? 1 : 1
  );

fn lit_selftest(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) + buf_set_byte(b, off + 1, 45) + buf_set_byte(b, off + 2, 115) + buf_set_byte(b, off + 3, 101) + buf_set_byte(b, off + 4, 108) + buf_set_byte(b, off + 5, 102) + buf_set_byte(b, off + 6, 116) + buf_set_byte(b, off + 7, 101) + buf_set_byte(b, off + 8, 115) + buf_set_byte(b, off + 9, 116) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_counts_only(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) + buf_set_byte(b, off + 1, 45) + buf_set_byte(b, off + 2, 99) + buf_set_byte(b, off + 3, 111) + buf_set_byte(b, off + 4, 117) + buf_set_byte(b, off + 5, 110) + buf_set_byte(b, off + 6, 116) + buf_set_byte(b, off + 7, 115) + buf_set_byte(b, off + 8, 45) + buf_set_byte(b, off + 9, 111) + buf_set_byte(b, off + 10, 110) + buf_set_byte(b, off + 11, 108) + buf_set_byte(b, off + 12, 121) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 13, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_skip_gates(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) + buf_set_byte(b, off + 1, 45) + buf_set_byte(b, off + 2, 115) + buf_set_byte(b, off + 3, 107) + buf_set_byte(b, off + 4, 105) + buf_set_byte(b, off + 5, 112) + buf_set_byte(b, off + 6, 45) + buf_set_byte(b, off + 7, 103) + buf_set_byte(b, off + 8, 97) + buf_set_byte(b, off + 9, 116) + buf_set_byte(b, off + 10, 101) + buf_set_byte(b, off + 11, 115) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 12, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_dot(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 46) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_scripts(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) + buf_set_byte(b, off + 1, 99) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 105) + buf_set_byte(b, off + 4, 112) + buf_set_byte(b, off + 5, 116) + buf_set_byte(b, off + 6, 115) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 7, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_dev_js(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) + buf_set_byte(b, off + 1, 99) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 105) + buf_set_byte(b, off + 4, 112) + buf_set_byte(b, off + 5, 116) + buf_set_byte(b, off + 6, 115) + buf_set_byte(b, off + 7, 47) + buf_set_byte(b, off + 8, 100) + buf_set_byte(b, off + 9, 101) + buf_set_byte(b, off + 10, 118) + buf_set_byte(b, off + 11, 45) + buf_set_byte(b, off + 12, 106) + buf_set_byte(b, off + 13, 115) + buf_set_byte(b, off + 14, 45) + buf_set_byte(b, off + 15, 116) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 101) + buf_set_byte(b, off + 17, 115) + buf_set_byte(b, off + 18, 116) + buf_set_byte(b, off + 19, 115)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 20, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_arch(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) + buf_set_byte(b, off + 1, 99) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 105) + buf_set_byte(b, off + 4, 112) + buf_set_byte(b, off + 5, 116) + buf_set_byte(b, off + 6, 115) + buf_set_byte(b, off + 7, 47) + buf_set_byte(b, off + 8, 108) + buf_set_byte(b, off + 9, 101) + buf_set_byte(b, off + 10, 103) + buf_set_byte(b, off + 11, 97) + buf_set_byte(b, off + 12, 99) + buf_set_byte(b, off + 13, 121) + buf_set_byte(b, off + 14, 45) + buf_set_byte(b, off + 15, 97) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 114) + buf_set_byte(b, off + 17, 99) + buf_set_byte(b, off + 18, 104) + buf_set_byte(b, off + 19, 105) + buf_set_byte(b, off + 20, 118) + buf_set_byte(b, off + 21, 101)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 22, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_src(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) + buf_set_byte(b, off + 1, 114) + buf_set_byte(b, off + 2, 99) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 3, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_src_gen(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) + buf_set_byte(b, off + 1, 114) + buf_set_byte(b, off + 2, 99) + buf_set_byte(b, off + 3, 47) + buf_set_byte(b, off + 4, 103) + buf_set_byte(b, off + 5, 101) + buf_set_byte(b, off + 6, 110) + buf_set_byte(b, off + 7, 101) + buf_set_byte(b, off + 8, 114) + buf_set_byte(b, off + 9, 97) + buf_set_byte(b, off + 10, 116) + buf_set_byte(b, off + 11, 101) + buf_set_byte(b, off + 12, 100) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 13, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_src_lb(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) + buf_set_byte(b, off + 1, 114) + buf_set_byte(b, off + 2, 99) + buf_set_byte(b, off + 3, 47) + buf_set_byte(b, off + 4, 108) + buf_set_byte(b, off + 5, 101) + buf_set_byte(b, off + 6, 103) + buf_set_byte(b, off + 7, 97) + buf_set_byte(b, off + 8, 99) + buf_set_byte(b, off + 9, 121) + buf_set_byte(b, off + 10, 45) + buf_set_byte(b, off + 11, 98) + buf_set_byte(b, off + 12, 114) + buf_set_byte(b, off + 13, 105) + buf_set_byte(b, off + 14, 100) + buf_set_byte(b, off + 15, 103) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 101)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_hot0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) + buf_set_byte(b, off + 1, 99) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 105) + buf_set_byte(b, off + 4, 112) + buf_set_byte(b, off + 5, 116) + buf_set_byte(b, off + 6, 115) + buf_set_byte(b, off + 7, 47) + buf_set_byte(b, off + 8, 103) + buf_set_byte(b, off + 9, 115) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_hot1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) + buf_set_byte(b, off + 1, 99) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 105) + buf_set_byte(b, off + 4, 112) + buf_set_byte(b, off + 5, 116) + buf_set_byte(b, off + 6, 115) + buf_set_byte(b, off + 7, 47) + buf_set_byte(b, off + 8, 103) + buf_set_byte(b, off + 9, 115) + buf_set_byte(b, off + 10, 45) + buf_set_byte(b, off + 11, 100) + buf_set_byte(b, off + 12, 111) + buf_set_byte(b, off + 13, 99) + buf_set_byte(b, off + 14, 116) + buf_set_byte(b, off + 15, 111) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 114) + buf_set_byte(b, off + 17, 46) + buf_set_byte(b, off + 18, 115) + buf_set_byte(b, off + 19, 104)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 20, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_hot2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) + buf_set_byte(b, off + 1, 99) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 105) + buf_set_byte(b, off + 4, 112) + buf_set_byte(b, off + 5, 116) + buf_set_byte(b, off + 6, 115) + buf_set_byte(b, off + 7, 47) + buf_set_byte(b, off + 8, 103) + buf_set_byte(b, off + 9, 115) + buf_set_byte(b, off + 10, 45) + buf_set_byte(b, off + 11, 97) + buf_set_byte(b, off + 12, 114) + buf_set_byte(b, off + 13, 101) + buf_set_byte(b, off + 14, 110) + buf_set_byte(b, off + 15, 97) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 45) + buf_set_byte(b, off + 17, 98) + buf_set_byte(b, off + 18, 101) + buf_set_byte(b, off + 19, 110) + buf_set_byte(b, off + 20, 99) + buf_set_byte(b, off + 21, 104) + buf_set_byte(b, off + 22, 46) + buf_set_byte(b, off + 23, 115) + buf_set_byte(b, off + 24, 104)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 25, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_hot3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) + buf_set_byte(b, off + 1, 99) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 105) + buf_set_byte(b, off + 4, 112) + buf_set_byte(b, off + 5, 116) + buf_set_byte(b, off + 6, 115) + buf_set_byte(b, off + 7, 47) + buf_set_byte(b, off + 8, 118) + buf_set_byte(b, off + 9, 101) + buf_set_byte(b, off + 10, 114) + buf_set_byte(b, off + 11, 105) + buf_set_byte(b, off + 12, 102) + buf_set_byte(b, off + 13, 121) + buf_set_byte(b, off + 14, 45) + buf_set_byte(b, off + 15, 118) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 105) + buf_set_byte(b, off + 17, 115) + buf_set_byte(b, off + 18, 117) + buf_set_byte(b, off + 19, 97) + buf_set_byte(b, off + 20, 108) + buf_set_byte(b, off + 21, 45) + buf_set_byte(b, off + 22, 122) + buf_set_byte(b, off + 23, 101) + buf_set_byte(b, off + 24, 114) + buf_set_byte(b, off + 25, 111) + buf_set_byte(b, off + 26, 45) + buf_set_byte(b, off + 27, 108) + buf_set_byte(b, off + 28, 105) + buf_set_byte(b, off + 29, 98) + buf_set_byte(b, off + 30, 99) + buf_set_byte(b, off + 31, 46)) : 0 in
  let z2 = z1 != 999999999 ? (buf_set_byte(b, off + 32, 115) + buf_set_byte(b, off + 33, 104)) : 0 in
  let zend = z2 != 999999999 ? buf_set_byte(b, off + 34, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_b1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 105) + buf_set_byte(b, off + 1, 110) + buf_set_byte(b, off + 2, 116) + buf_set_byte(b, off + 3, 101) + buf_set_byte(b, off + 4, 103) + buf_set_byte(b, off + 5, 114) + buf_set_byte(b, off + 6, 97) + buf_set_byte(b, off + 7, 116) + buf_set_byte(b, off + 8, 105) + buf_set_byte(b, off + 9, 111) + buf_set_byte(b, off + 10, 110) + buf_set_byte(b, off + 11, 47) + buf_set_byte(b, off + 12, 117) + buf_set_byte(b, off + 13, 110) + buf_set_byte(b, off + 14, 105) + buf_set_byte(b, off + 15, 102) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 105) + buf_set_byte(b, off + 17, 101) + buf_set_byte(b, off + 18, 100) + buf_set_byte(b, off + 19, 45) + buf_set_byte(b, off + 20, 109) + buf_set_byte(b, off + 21, 97) + buf_set_byte(b, off + 22, 115) + buf_set_byte(b, off + 23, 116) + buf_set_byte(b, off + 24, 101) + buf_set_byte(b, off + 25, 114) + buf_set_byte(b, off + 26, 45) + buf_set_byte(b, off + 27, 103) + buf_set_byte(b, off + 28, 97) + buf_set_byte(b, off + 29, 116) + buf_set_byte(b, off + 30, 101) + buf_set_byte(b, off + 31, 47)) : 0 in
  let z2 = z1 != 999999999 ? (buf_set_byte(b, off + 32, 103) + buf_set_byte(b, off + 33, 115) + buf_set_byte(b, off + 34, 95) + buf_set_byte(b, off + 35, 117) + buf_set_byte(b, off + 36, 110) + buf_set_byte(b, off + 37, 105) + buf_set_byte(b, off + 38, 102) + buf_set_byte(b, off + 39, 105) + buf_set_byte(b, off + 40, 101) + buf_set_byte(b, off + 41, 100) + buf_set_byte(b, off + 42, 95) + buf_set_byte(b, off + 43, 109) + buf_set_byte(b, off + 44, 97) + buf_set_byte(b, off + 45, 115) + buf_set_byte(b, off + 46, 116) + buf_set_byte(b, off + 47, 101)) : 0 in
  let z3 = z2 != 999999999 ? (buf_set_byte(b, off + 48, 114) + buf_set_byte(b, off + 49, 95) + buf_set_byte(b, off + 50, 103) + buf_set_byte(b, off + 51, 97) + buf_set_byte(b, off + 52, 116) + buf_set_byte(b, off + 53, 101) + buf_set_byte(b, off + 54, 46) + buf_set_byte(b, off + 55, 101) + buf_set_byte(b, off + 56, 108) + buf_set_byte(b, off + 57, 102)) : 0 in
  let zend = z3 != 999999999 ? buf_set_byte(b, off + 58, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_b2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 105) + buf_set_byte(b, off + 1, 110) + buf_set_byte(b, off + 2, 116) + buf_set_byte(b, off + 3, 101) + buf_set_byte(b, off + 4, 103) + buf_set_byte(b, off + 5, 114) + buf_set_byte(b, off + 6, 97) + buf_set_byte(b, off + 7, 116) + buf_set_byte(b, off + 8, 105) + buf_set_byte(b, off + 9, 111) + buf_set_byte(b, off + 10, 110) + buf_set_byte(b, off + 11, 47) + buf_set_byte(b, off + 12, 118) + buf_set_byte(b, off + 13, 101) + buf_set_byte(b, off + 14, 114) + buf_set_byte(b, off + 15, 105) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 102) + buf_set_byte(b, off + 17, 121) + buf_set_byte(b, off + 18, 45) + buf_set_byte(b, off + 19, 112) + buf_set_byte(b, off + 20, 121) + buf_set_byte(b, off + 21, 45) + buf_set_byte(b, off + 22, 99) + buf_set_byte(b, off + 23, 108) + buf_set_byte(b, off + 24, 111) + buf_set_byte(b, off + 25, 115) + buf_set_byte(b, off + 26, 117) + buf_set_byte(b, off + 27, 114) + buf_set_byte(b, off + 28, 101) + buf_set_byte(b, off + 29, 47) + buf_set_byte(b, off + 30, 103) + buf_set_byte(b, off + 31, 115)) : 0 in
  let z2 = z1 != 999999999 ? (buf_set_byte(b, off + 32, 95) + buf_set_byte(b, off + 33, 105) + buf_set_byte(b, off + 34, 110) + buf_set_byte(b, off + 35, 116) + buf_set_byte(b, off + 36, 101) + buf_set_byte(b, off + 37, 103) + buf_set_byte(b, off + 38, 114) + buf_set_byte(b, off + 39, 97) + buf_set_byte(b, off + 40, 116) + buf_set_byte(b, off + 41, 105) + buf_set_byte(b, off + 42, 111) + buf_set_byte(b, off + 43, 110) + buf_set_byte(b, off + 44, 95) + buf_set_byte(b, off + 45, 118) + buf_set_byte(b, off + 46, 101) + buf_set_byte(b, off + 47, 114)) : 0 in
  let z3 = z2 != 999999999 ? (buf_set_byte(b, off + 48, 105) + buf_set_byte(b, off + 49, 102) + buf_set_byte(b, off + 50, 121) + buf_set_byte(b, off + 51, 95) + buf_set_byte(b, off + 52, 99) + buf_set_byte(b, off + 53, 111) + buf_set_byte(b, off + 54, 114) + buf_set_byte(b, off + 55, 101) + buf_set_byte(b, off + 56, 46) + buf_set_byte(b, off + 57, 101) + buf_set_byte(b, off + 58, 108) + buf_set_byte(b, off + 59, 102)) : 0 in
  let zend = z3 != 999999999 ? buf_set_byte(b, off + 60, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_b3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 105) + buf_set_byte(b, off + 1, 110) + buf_set_byte(b, off + 2, 116) + buf_set_byte(b, off + 3, 101) + buf_set_byte(b, off + 4, 103) + buf_set_byte(b, off + 5, 114) + buf_set_byte(b, off + 6, 97) + buf_set_byte(b, off + 7, 116) + buf_set_byte(b, off + 8, 105) + buf_set_byte(b, off + 9, 111) + buf_set_byte(b, off + 10, 110) + buf_set_byte(b, off + 11, 47) + buf_set_byte(b, off + 12, 116) + buf_set_byte(b, off + 13, 101) + buf_set_byte(b, off + 14, 115) + buf_set_byte(b, off + 15, 116) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 45) + buf_set_byte(b, off + 17, 99) + buf_set_byte(b, off + 18, 111) + buf_set_byte(b, off + 19, 114) + buf_set_byte(b, off + 20, 112) + buf_set_byte(b, off + 21, 117) + buf_set_byte(b, off + 22, 115) + buf_set_byte(b, off + 23, 45) + buf_set_byte(b, off + 24, 103) + buf_set_byte(b, off + 25, 97) + buf_set_byte(b, off + 26, 116) + buf_set_byte(b, off + 27, 101) + buf_set_byte(b, off + 28, 47) + buf_set_byte(b, off + 29, 103) + buf_set_byte(b, off + 30, 115) + buf_set_byte(b, off + 31, 95)) : 0 in
  let z2 = z1 != 999999999 ? (buf_set_byte(b, off + 32, 116) + buf_set_byte(b, off + 33, 101) + buf_set_byte(b, off + 34, 115) + buf_set_byte(b, off + 35, 116) + buf_set_byte(b, off + 36, 95) + buf_set_byte(b, off + 37, 99) + buf_set_byte(b, off + 38, 111) + buf_set_byte(b, off + 39, 114) + buf_set_byte(b, off + 40, 112) + buf_set_byte(b, off + 41, 117) + buf_set_byte(b, off + 42, 115) + buf_set_byte(b, off + 43, 95) + buf_set_byte(b, off + 44, 103) + buf_set_byte(b, off + 45, 97) + buf_set_byte(b, off + 46, 116) + buf_set_byte(b, off + 47, 101)) : 0 in
  let z3 = z2 != 999999999 ? (buf_set_byte(b, off + 48, 46) + buf_set_byte(b, off + 49, 101) + buf_set_byte(b, off + 50, 108) + buf_set_byte(b, off + 51, 102)) : 0 in
  let zend = z3 != 999999999 ? buf_set_byte(b, off + 52, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_verify_all(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 118) + buf_set_byte(b, off + 1, 101) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 105) + buf_set_byte(b, off + 4, 102) + buf_set_byte(b, off + 5, 121) + buf_set_byte(b, off + 6, 45) + buf_set_byte(b, off + 7, 97) + buf_set_byte(b, off + 8, 108) + buf_set_byte(b, off + 9, 108) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_fail_dotdot(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 70) + buf_set_byte(b, off + 1, 65) + buf_set_byte(b, off + 2, 73) + buf_set_byte(b, off + 3, 76) + buf_set_byte(b, off + 4, 32) + buf_set_byte(b, off + 5, 100) + buf_set_byte(b, off + 6, 111) + buf_set_byte(b, off + 7, 116) + buf_set_byte(b, off + 8, 100) + buf_set_byte(b, off + 9, 111) + buf_set_byte(b, off + 10, 116) + buf_set_byte(b, off + 11, 95) + buf_set_byte(b, off + 12, 114) + buf_set_byte(b, off + 13, 111) + buf_set_byte(b, off + 14, 111) + buf_set_byte(b, off + 15, 116) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 10)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_hot_fail(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) + buf_set_byte(b, off + 1, 83) + buf_set_byte(b, off + 2, 95) + buf_set_byte(b, off + 3, 90) + buf_set_byte(b, off + 4, 69) + buf_set_byte(b, off + 5, 82) + buf_set_byte(b, off + 6, 79) + buf_set_byte(b, off + 7, 95) + buf_set_byte(b, off + 8, 78) + buf_set_byte(b, off + 9, 79) + buf_set_byte(b, off + 10, 68) + buf_set_byte(b, off + 11, 69) + buf_set_byte(b, off + 12, 95) + buf_set_byte(b, off + 13, 72) + buf_set_byte(b, off + 14, 79) + buf_set_byte(b, off + 15, 84) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 95) + buf_set_byte(b, off + 17, 70) + buf_set_byte(b, off + 18, 65) + buf_set_byte(b, off + 19, 73) + buf_set_byte(b, off + 20, 76) + buf_set_byte(b, off + 21, 61)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 22, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_doc_fail(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) + buf_set_byte(b, off + 1, 83) + buf_set_byte(b, off + 2, 95) + buf_set_byte(b, off + 3, 90) + buf_set_byte(b, off + 4, 69) + buf_set_byte(b, off + 5, 82) + buf_set_byte(b, off + 6, 79) + buf_set_byte(b, off + 7, 95) + buf_set_byte(b, off + 8, 78) + buf_set_byte(b, off + 9, 79) + buf_set_byte(b, off + 10, 68) + buf_set_byte(b, off + 11, 69) + buf_set_byte(b, off + 12, 95) + buf_set_byte(b, off + 13, 68) + buf_set_byte(b, off + 14, 79) + buf_set_byte(b, off + 15, 67) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 84) + buf_set_byte(b, off + 17, 79) + buf_set_byte(b, off + 18, 82) + buf_set_byte(b, off + 19, 61) + buf_set_byte(b, off + 20, 70) + buf_set_byte(b, off + 21, 65) + buf_set_byte(b, off + 22, 73) + buf_set_byte(b, off + 23, 76) + buf_set_byte(b, off + 24, 10)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 25, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_doc_p1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) + buf_set_byte(b, off + 1, 83) + buf_set_byte(b, off + 2, 95) + buf_set_byte(b, off + 3, 90) + buf_set_byte(b, off + 4, 69) + buf_set_byte(b, off + 5, 82) + buf_set_byte(b, off + 6, 79) + buf_set_byte(b, off + 7, 95) + buf_set_byte(b, off + 8, 78) + buf_set_byte(b, off + 9, 79) + buf_set_byte(b, off + 10, 68) + buf_set_byte(b, off + 11, 69) + buf_set_byte(b, off + 12, 95) + buf_set_byte(b, off + 13, 68) + buf_set_byte(b, off + 14, 79) + buf_set_byte(b, off + 15, 67) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 84) + buf_set_byte(b, off + 17, 79) + buf_set_byte(b, off + 18, 82) + buf_set_byte(b, off + 19, 61) + buf_set_byte(b, off + 20, 80) + buf_set_byte(b, off + 21, 65) + buf_set_byte(b, off + 22, 83) + buf_set_byte(b, off + 23, 83) + buf_set_byte(b, off + 24, 32) + buf_set_byte(b, off + 25, 40) + buf_set_byte(b, off + 26, 104) + buf_set_byte(b, off + 27, 111) + buf_set_byte(b, off + 28, 116) + buf_set_byte(b, off + 29, 95) + buf_set_byte(b, off + 30, 110) + buf_set_byte(b, off + 31, 111)) : 0 in
  let z2 = z1 != 999999999 ? (buf_set_byte(b, off + 32, 100) + buf_set_byte(b, off + 33, 101) + buf_set_byte(b, off + 34, 95) + buf_set_byte(b, off + 35, 99) + buf_set_byte(b, off + 36, 97) + buf_set_byte(b, off + 37, 108) + buf_set_byte(b, off + 38, 108) + buf_set_byte(b, off + 39, 115) + buf_set_byte(b, off + 40, 61) + buf_set_byte(b, off + 41, 48) + buf_set_byte(b, off + 42, 32) + buf_set_byte(b, off + 43, 97) + buf_set_byte(b, off + 44, 99) + buf_set_byte(b, off + 45, 116) + buf_set_byte(b, off + 46, 105) + buf_set_byte(b, off + 47, 118)) : 0 in
  let z3 = z2 != 999999999 ? (buf_set_byte(b, off + 48, 101) + buf_set_byte(b, off + 49, 95) + buf_set_byte(b, off + 50, 115) + buf_set_byte(b, off + 51, 99) + buf_set_byte(b, off + 52, 114) + buf_set_byte(b, off + 53, 105) + buf_set_byte(b, off + 54, 112) + buf_set_byte(b, off + 55, 116) + buf_set_byte(b, off + 56, 115) + buf_set_byte(b, off + 57, 95) + buf_set_byte(b, off + 58, 109) + buf_set_byte(b, off + 59, 106) + buf_set_byte(b, off + 60, 115) + buf_set_byte(b, off + 61, 61)) : 0 in
  let zend = z3 != 999999999 ? buf_set_byte(b, off + 62, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_doc_p2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) + buf_set_byte(b, off + 1, 100) + buf_set_byte(b, off + 2, 101) + buf_set_byte(b, off + 3, 118) + buf_set_byte(b, off + 4, 95) + buf_set_byte(b, off + 5, 106) + buf_set_byte(b, off + 6, 115) + buf_set_byte(b, off + 7, 95) + buf_set_byte(b, off + 8, 116) + buf_set_byte(b, off + 9, 101) + buf_set_byte(b, off + 10, 115) + buf_set_byte(b, off + 11, 116) + buf_set_byte(b, off + 12, 115) + buf_set_byte(b, off + 13, 95) + buf_set_byte(b, off + 14, 109) + buf_set_byte(b, off + 15, 106) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 115) + buf_set_byte(b, off + 17, 61)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_doc_p3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) + buf_set_byte(b, off + 1, 97) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 99) + buf_set_byte(b, off + 4, 104) + buf_set_byte(b, off + 5, 105) + buf_set_byte(b, off + 6, 118) + buf_set_byte(b, off + 7, 101) + buf_set_byte(b, off + 8, 100) + buf_set_byte(b, off + 9, 95) + buf_set_byte(b, off + 10, 115) + buf_set_byte(b, off + 11, 99) + buf_set_byte(b, off + 12, 114) + buf_set_byte(b, off + 13, 105) + buf_set_byte(b, off + 14, 112) + buf_set_byte(b, off + 15, 116) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 115) + buf_set_byte(b, off + 17, 95) + buf_set_byte(b, off + 18, 109) + buf_set_byte(b, off + 19, 106) + buf_set_byte(b, off + 20, 115) + buf_set_byte(b, off + 21, 61)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 22, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_doc_p4(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) + buf_set_byte(b, off + 1, 115) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 99) + buf_set_byte(b, off + 4, 95) + buf_set_byte(b, off + 5, 109) + buf_set_byte(b, off + 6, 106) + buf_set_byte(b, off + 7, 115) + buf_set_byte(b, off + 8, 61) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 9, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_doc_p5(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) + buf_set_byte(b, off + 1, 115) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 99) + buf_set_byte(b, off + 4, 95) + buf_set_byte(b, off + 5, 103) + buf_set_byte(b, off + 6, 101) + buf_set_byte(b, off + 7, 110) + buf_set_byte(b, off + 8, 101) + buf_set_byte(b, off + 9, 114) + buf_set_byte(b, off + 10, 97) + buf_set_byte(b, off + 11, 116) + buf_set_byte(b, off + 12, 101) + buf_set_byte(b, off + 13, 100) + buf_set_byte(b, off + 14, 95) + buf_set_byte(b, off + 15, 109) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 106) + buf_set_byte(b, off + 17, 115) + buf_set_byte(b, off + 18, 61)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 19, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_doc_p6(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) + buf_set_byte(b, off + 1, 115) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 99) + buf_set_byte(b, off + 4, 95) + buf_set_byte(b, off + 5, 108) + buf_set_byte(b, off + 6, 101) + buf_set_byte(b, off + 7, 103) + buf_set_byte(b, off + 8, 97) + buf_set_byte(b, off + 9, 99) + buf_set_byte(b, off + 10, 121) + buf_set_byte(b, off + 11, 95) + buf_set_byte(b, off + 12, 98) + buf_set_byte(b, off + 13, 114) + buf_set_byte(b, off + 14, 105) + buf_set_byte(b, off + 15, 100) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 103) + buf_set_byte(b, off + 17, 101) + buf_set_byte(b, off + 18, 95) + buf_set_byte(b, off + 19, 109) + buf_set_byte(b, off + 20, 106) + buf_set_byte(b, off + 21, 115) + buf_set_byte(b, off + 22, 61)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 23, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_doc_p7(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 41) + buf_set_byte(b, off + 1, 10) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 2, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_g1_fail(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) + buf_set_byte(b, off + 1, 83) + buf_set_byte(b, off + 2, 95) + buf_set_byte(b, off + 3, 85) + buf_set_byte(b, off + 4, 78) + buf_set_byte(b, off + 5, 73) + buf_set_byte(b, off + 6, 70) + buf_set_byte(b, off + 7, 73) + buf_set_byte(b, off + 8, 69) + buf_set_byte(b, off + 9, 68) + buf_set_byte(b, off + 10, 95) + buf_set_byte(b, off + 11, 77) + buf_set_byte(b, off + 12, 65) + buf_set_byte(b, off + 13, 83) + buf_set_byte(b, off + 14, 84) + buf_set_byte(b, off + 15, 69) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 82) + buf_set_byte(b, off + 17, 95) + buf_set_byte(b, off + 18, 71) + buf_set_byte(b, off + 19, 65) + buf_set_byte(b, off + 20, 84) + buf_set_byte(b, off + 21, 69) + buf_set_byte(b, off + 22, 61) + buf_set_byte(b, off + 23, 70) + buf_set_byte(b, off + 24, 65) + buf_set_byte(b, off + 25, 73) + buf_set_byte(b, off + 26, 76) + buf_set_byte(b, off + 27, 10)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 28, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_g2_fail(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) + buf_set_byte(b, off + 1, 83) + buf_set_byte(b, off + 2, 95) + buf_set_byte(b, off + 3, 73) + buf_set_byte(b, off + 4, 78) + buf_set_byte(b, off + 5, 84) + buf_set_byte(b, off + 6, 69) + buf_set_byte(b, off + 7, 71) + buf_set_byte(b, off + 8, 82) + buf_set_byte(b, off + 9, 65) + buf_set_byte(b, off + 10, 84) + buf_set_byte(b, off + 11, 73) + buf_set_byte(b, off + 12, 79) + buf_set_byte(b, off + 13, 78) + buf_set_byte(b, off + 14, 95) + buf_set_byte(b, off + 15, 86) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 69) + buf_set_byte(b, off + 17, 82) + buf_set_byte(b, off + 18, 73) + buf_set_byte(b, off + 19, 70) + buf_set_byte(b, off + 20, 89) + buf_set_byte(b, off + 21, 95) + buf_set_byte(b, off + 22, 65) + buf_set_byte(b, off + 23, 76) + buf_set_byte(b, off + 24, 76) + buf_set_byte(b, off + 25, 61) + buf_set_byte(b, off + 26, 70) + buf_set_byte(b, off + 27, 65) + buf_set_byte(b, off + 28, 73) + buf_set_byte(b, off + 29, 76) + buf_set_byte(b, off + 30, 10)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 31, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_g3_fail(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) + buf_set_byte(b, off + 1, 83) + buf_set_byte(b, off + 2, 95) + buf_set_byte(b, off + 3, 84) + buf_set_byte(b, off + 4, 69) + buf_set_byte(b, off + 5, 83) + buf_set_byte(b, off + 6, 84) + buf_set_byte(b, off + 7, 95) + buf_set_byte(b, off + 8, 67) + buf_set_byte(b, off + 9, 79) + buf_set_byte(b, off + 10, 82) + buf_set_byte(b, off + 11, 80) + buf_set_byte(b, off + 12, 85) + buf_set_byte(b, off + 13, 83) + buf_set_byte(b, off + 14, 95) + buf_set_byte(b, off + 15, 71) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 65) + buf_set_byte(b, off + 17, 84) + buf_set_byte(b, off + 18, 69) + buf_set_byte(b, off + 19, 61) + buf_set_byte(b, off + 20, 70) + buf_set_byte(b, off + 21, 65) + buf_set_byte(b, off + 22, 73) + buf_set_byte(b, off + 23, 76) + buf_set_byte(b, off + 24, 10)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 25, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_neg1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 115) + buf_set_byte(b, off + 1, 99) + buf_set_byte(b, off + 2, 114) + buf_set_byte(b, off + 3, 105) + buf_set_byte(b, off + 4, 112) + buf_set_byte(b, off + 5, 116) + buf_set_byte(b, off + 6, 115) + buf_set_byte(b, off + 7, 47) + buf_set_byte(b, off + 8, 46) + buf_set_byte(b, off + 9, 46) + buf_set_byte(b, off + 10, 47) + buf_set_byte(b, off + 11, 101) + buf_set_byte(b, off + 12, 116) + buf_set_byte(b, off + 13, 99) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 14, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_neg2a(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 110) + buf_set_byte(b, off + 1, 111) + buf_set_byte(b, off + 2, 100) + buf_set_byte(b, off + 3, 101) + buf_set_byte(b, off + 4, 32) + buf_set_byte(b, off + 5, 102) + buf_set_byte(b, off + 6, 111) + buf_set_byte(b, off + 7, 111) + buf_set_byte(b, off + 8, 46) + buf_set_byte(b, off + 9, 109) + buf_set_byte(b, off + 10, 106) + buf_set_byte(b, off + 11, 115) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 12, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_neg2b(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 36) + buf_set_byte(b, off + 1, 40) + buf_set_byte(b, off + 2, 110) + buf_set_byte(b, off + 3, 111) + buf_set_byte(b, off + 4, 100) + buf_set_byte(b, off + 5, 101) + buf_set_byte(b, off + 6, 32) + buf_set_byte(b, off + 7, 98) + buf_set_byte(b, off + 8, 97) + buf_set_byte(b, off + 9, 114) + buf_set_byte(b, off + 10, 46) + buf_set_byte(b, off + 11, 109) + buf_set_byte(b, off + 12, 106) + buf_set_byte(b, off + 13, 115) + buf_set_byte(b, off + 14, 41) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 15, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_neg3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) + buf_set_byte(b, off + 1, 32) + buf_set_byte(b, off + 2, 35) + buf_set_byte(b, off + 3, 32) + buf_set_byte(b, off + 4, 110) + buf_set_byte(b, off + 5, 111) + buf_set_byte(b, off + 6, 100) + buf_set_byte(b, off + 7, 101) + buf_set_byte(b, off + 8, 32) + buf_set_byte(b, off + 9, 102) + buf_set_byte(b, off + 10, 111) + buf_set_byte(b, off + 11, 111) + buf_set_byte(b, off + 12, 46) + buf_set_byte(b, off + 13, 109) + buf_set_byte(b, off + 14, 106) + buf_set_byte(b, off + 15, 115) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_neg4(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) + buf_set_byte(b, off + 1, 110) + buf_set_byte(b, off + 2, 111) + buf_set_byte(b, off + 3, 110) + buf_set_byte(b, off + 4, 101) + buf_set_byte(b, off + 5, 120) + buf_set_byte(b, off + 6, 105) + buf_set_byte(b, off + 7, 115) + buf_set_byte(b, off + 8, 116) + buf_set_byte(b, off + 9, 101) + buf_set_byte(b, off + 10, 110) + buf_set_byte(b, off + 11, 116) + buf_set_byte(b, off + 12, 95) + buf_set_byte(b, off + 13, 103) + buf_set_byte(b, off + 14, 115) + buf_set_byte(b, off + 15, 95) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 104) + buf_set_byte(b, off + 17, 111) + buf_set_byte(b, off + 18, 116) + buf_set_byte(b, off + 19, 95) + buf_set_byte(b, off + 20, 120) + buf_set_byte(b, off + 21, 121) + buf_set_byte(b, off + 22, 122) + buf_set_byte(b, off + 23, 46) + buf_set_byte(b, off + 24, 115) + buf_set_byte(b, off + 25, 104)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 26, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_fail_st_neg(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 70) + buf_set_byte(b, off + 1, 65) + buf_set_byte(b, off + 2, 73) + buf_set_byte(b, off + 3, 76) + buf_set_byte(b, off + 4, 32) + buf_set_byte(b, off + 5, 115) + buf_set_byte(b, off + 6, 101) + buf_set_byte(b, off + 7, 108) + buf_set_byte(b, off + 8, 102) + buf_set_byte(b, off + 9, 116) + buf_set_byte(b, off + 10, 101) + buf_set_byte(b, off + 11, 115) + buf_set_byte(b, off + 12, 116) + buf_set_byte(b, off + 13, 95) + buf_set_byte(b, off + 14, 110) + buf_set_byte(b, off + 15, 101) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 103) + buf_set_byte(b, off + 17, 10)) : 0 in
  let zend = z1 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_st_ok(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) + buf_set_byte(b, off + 1, 83) + buf_set_byte(b, off + 2, 95) + buf_set_byte(b, off + 3, 90) + buf_set_byte(b, off + 4, 69) + buf_set_byte(b, off + 5, 82) + buf_set_byte(b, off + 6, 79) + buf_set_byte(b, off + 7, 95) + buf_set_byte(b, off + 8, 78) + buf_set_byte(b, off + 9, 79) + buf_set_byte(b, off + 10, 68) + buf_set_byte(b, off + 11, 69) + buf_set_byte(b, off + 12, 95) + buf_set_byte(b, off + 13, 68) + buf_set_byte(b, off + 14, 79) + buf_set_byte(b, off + 15, 67) in
  let z1 = z0 != 999999999 ? (buf_set_byte(b, off + 16, 84) + buf_set_byte(b, off + 17, 79) + buf_set_byte(b, off + 18, 82) + buf_set_byte(b, off + 19, 95) + buf_set_byte(b, off + 20, 83) + buf_set_byte(b, off + 21, 69) + buf_set_byte(b, off + 22, 76) + buf_set_byte(b, off + 23, 70) + buf_set_byte(b, off + 24, 84) + buf_set_byte(b, off + 25, 69) + buf_set_byte(b, off + 26, 83) + buf_set_byte(b, off + 27, 84) + buf_set_byte(b, off + 28, 95) + buf_set_byte(b, off + 29, 79) + buf_set_byte(b, off + 30, 75) + buf_set_byte(b, off + 31, 32)) : 0 in
  let z2 = z1 != 999999999 ? (buf_set_byte(b, off + 32, 110) + buf_set_byte(b, off + 33, 101) + buf_set_byte(b, off + 34, 103) + buf_set_byte(b, off + 35, 61) + buf_set_byte(b, off + 36, 52) + buf_set_byte(b, off + 37, 47) + buf_set_byte(b, off + 38, 52) + buf_set_byte(b, off + 39, 32) + buf_set_byte(b, off + 40, 111) + buf_set_byte(b, off + 41, 95) + buf_set_byte(b, off + 42, 110) + buf_set_byte(b, off + 43, 111) + buf_set_byte(b, off + 44, 102) + buf_set_byte(b, off + 45, 111) + buf_set_byte(b, off + 46, 108) + buf_set_byte(b, off + 47, 108)) : 0 in
  let z3 = z2 != 999999999 ? (buf_set_byte(b, off + 48, 111) + buf_set_byte(b, off + 49, 119) + buf_set_byte(b, off + 50, 61) + buf_set_byte(b, off + 51, 48) + buf_set_byte(b, off + 52, 52) + buf_set_byte(b, off + 53, 48) + buf_set_byte(b, off + 54, 48) + buf_set_byte(b, off + 55, 48) + buf_set_byte(b, off + 56, 48) + buf_set_byte(b, off + 57, 48) + buf_set_byte(b, off + 58, 32) + buf_set_byte(b, off + 59, 101) + buf_set_byte(b, off + 60, 110) + buf_set_byte(b, off + 61, 118) + buf_set_byte(b, off + 62, 61) + buf_set_byte(b, off + 63, 101)) : 0 in
  let z4 = z3 != 999999999 ? (buf_set_byte(b, off + 64, 109) + buf_set_byte(b, off + 65, 112) + buf_set_byte(b, off + 66, 116) + buf_set_byte(b, off + 67, 121) + buf_set_byte(b, off + 68, 10)) : 0 in
  let zend = z4 != 999999999 ? buf_set_byte(b, off + 69, 0) : 0 in
  zend != 999999999 ? 0 : 0;

fn lit_nl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 10) in
  let zend = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  zend != 999999999 ? 0 : 0;

effect(mmap)
fn is_dot_or_dotdot(b:int, name:int) -> int =
  let c0 = buf_byte(b, name) in
  let c1 = buf_byte(b, name + 1) in
  let c2 = buf_byte(b, name + 2) in
  (c0 == 46 && (c1 == 0 || (c1 == 46 && c2 == 0))) ? 1 : 0;

effect(mmap)
fn ends_mjs(b:int, name:int) -> int =
  let l = c_len(b, name, 256) in
  l < 4 ? 0 : (
    let c0 = buf_byte(b, name + l - 4) in
    let c1 = buf_byte(b, name + l - 3) in
    let c2 = buf_byte(b, name + l - 2) in
    let c3 = buf_byte(b, name + l - 1) in
    (c0 == 46 && c1 == 109 && c2 == 106 && c3 == 115) ? 1 : 0
  );

effect(mmap)
fn push_dir(b:int, path_off:int, depth:int) -> int =
  let top = rd64(b, 3600) in
  (depth > 8 || top >= 1024 || has_dotdot_seg(b, path_off) == 1) ? 0 : (
    let c = copy_cstr(b, 131072 + top * 512, path_off, 511) in
    let z = c != 999999999 ? (wr64(b, 655360 + top * 8, depth) + wr64(b, 3600, top + 1)) : 0 in
    z != 999999999 ? 1 : 1
  );

effect(mmap)
fn handle_dent(b:int, name:int, dtype:int) -> int =
  is_dot_or_dotdot(b, name) == 1 ? 0 : (
    (dtype == 8 && ends_mjs(b, name) == 1) ? (
      let z = wr64(b, 3624, rd64(b, 3624) + 1) in z != 999999999 ? 1 : 1
    ) : (
      (rd64(b, 3608) != 0 && dtype == 4) ? (
        let ok = join_path(b, 3072, name, 5120, 512) in
        ok == 1 ? push_dir(b, 5120, rd64(b, 3672) + 1) : 0
      ) : 0
    )
  );

effect(mmap)
fn parse_dent_step(b:int, i:int) -> int =
  let pos = rd64(b, 3648) in
  let nr = rd64(b, 3664) in
  pos >= nr ? b : (
    let reclen = rd16(b, 8192 + pos + 16) in
    let dtype = buf_byte(b, 8192 + pos + 18) in
    let name = 8192 + pos + 19 in
    let np = wr64(b, 3648, pos + (reclen > 0 ? reclen : nr)) in
    let h = np != 999999999 ? handle_dent(b, name, dtype) : 0 in
    h != 999999999 ? b : b
  );

effect(mmap, getdents64)
fn read_dents_step(b:int, i:int) -> int =
  let fd = rd64(b, 3656) in
  fd < 0 ? b : (
    let nr = sys_getdents64(fd, b + 8192, 8192) in
    nr <= 0 ? (let z = wr64(b, 3656, 0 - 1) in z != 999999999 ? b : b) : (
      let z = wr64(b, 3664, nr) + wr64(b, 3648, 0) in
      z != 999999999 ? iterate(parse_dent_step, 512, b) : b
    )
  );

effect(mmap, openat, getdents64, close)
fn walk_step(b:int, i:int) -> int =
  let top = rd64(b, 3600) in
  top <= 0 ? b : (
    let nt = top - 1 in
    let p = wr64(b, 3600, nt) in
    let c = p != 999999999 ? copy_cstr(b, 3072, 131072 + nt * 512, 511) : 0 in
    let d = c != 999999999 ? rd64(b, 655360 + nt * 8) : 0 in
    let m = wr64(b, 3672, d) in
    let fd = m != 999999999 ? sys_openat(0 - 100, b + 3072, 65536 + 131072 + 524288, 0) : (0 - 1) in
    fd < 0 ? b : (
      let z = wr64(b, 3656, fd) + wr64(b, 3664, 0) in
      let b1 = z != 999999999 ? iterate(read_dents_step, 128, b) : b in
      let cl = sys_close(fd) in
      cl != 999999999 ? b1 : b1
    )
  );

effect(mmap, openat, getdents64, close)
fn count_mjs_opt(b:int, root_off:int, rel_off:int, rec:int) -> int =
  let ok = join_path(b, root_off, rel_off, 5120, 512) in
  ok == 0 ? 0 : (
    let z = wr64(b, 3600, 0) + wr64(b, 3608, rec) + wr64(b, 3624, 0) in
    let pd = z != 999999999 ? push_dir(b, 5120, 0) : 0 in
    pd == 0 ? 0 : (
      let b1 = iterate(walk_step, 2048, b) in
      rd64(b1, 3624)
    )
  );

effect(mmap)
fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;

effect(mmap)
fn is_node_delim(c:int) -> int =
  (c == 59 || c == 38 || c == 124 || c == 40) ? 1 : 0;

effect(mmap)
fn skip_ws_fwd(b:int, i:int) -> int =
  let lo = rd64(b, 1816) in
  let ll = rd64(b, 1824) in
  let cur = rd64(b, 1808) in
  cur >= ll ? b : (
    is_ws(buf_byte(b, lo + cur)) == 1 ? (
      let z = wr64(b, 1808, cur + 1) in z != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn skip_ws_back(b:int, i:int) -> int =
  let lo = rd64(b, 1816) in
  let is_ = rd64(b, 1808) in
  let j = rd64(b, 1864) in
  j <= is_ ? b : (
    is_ws(buf_byte(b, lo + j - 1)) == 1 ? (
      let z = wr64(b, 1864, j - 1) in z != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn node_scan_step(b:int, step:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let is_ = rd64(b, 1808) in
    let lo = rd64(b, 1816) in
    let ll = rd64(b, 1824) in
    let k = is_ + step in
    k + 4 > ll ? b : (
      (buf_byte(b, lo + k) == 110 &&
       buf_byte(b, lo + k + 1) == 111 &&
       buf_byte(b, lo + k + 2) == 100 &&
       buf_byte(b, lo + k + 3) == 101 &&
       (k + 4 == ll || is_ws(buf_byte(b, lo + k + 4)) == 1)) ? (
        k == is_ ? (
          let z = wr64(b, 1800, 1) in z != 999999999 ? b : b
        ) : (
          let zj = wr64(b, 1864, k) in
          let b1 = zj != 999999999 ? iterate(skip_ws_back, k - is_, b) : b in
          let j = rd64(b1, 1864) in
          (j > is_ && is_node_delim(buf_byte(b1, lo + j - 1)) == 1) ? (
            let z = wr64(b1, 1800, 1) in z != 999999999 ? b1 : b1
          ) : b1
        )
      ) : b
    )
  );

effect(mmap)
fn line_has_node_call(b:int, lo:int, ll:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, 0) + wr64(b, 1816, lo) + wr64(b, 1824, ll) in
  let b1 = z != 999999999 ? iterate(skip_ws_fwd, ll, b) : b in
  let is_ = rd64(b1, 1808) in
  (is_ >= ll || buf_byte(b1, lo + is_) == 35 || ll - is_ < 4) ? 0 : (
    let b2 = iterate(node_scan_step, ll - is_ - 3, b1) in
    rd64(b2, 1800)
  );

effect(mmap, read)
fn read_hot_step(b:int, i:int) -> int =
  let fd = rd64(b, 3656) in
  let tot = rd64(b, 3664) in
  (fd < 0 || tot >= 65535) ? b : (
    let r = sys_read(fd, b + 32768 + tot, 65535 - tot) in
    r <= 0 ? (let z = wr64(b, 3656, 0 - 1) in z != 999999999 ? b : b) : (
      let z = wr64(b, 3664, tot + r) in z != 999999999 ? b : b
    )
  );

effect(mmap)
fn scan_byte_step(b:int, i:int) -> int =
  buf_byte(b, 32768 + i) != 10 ? b : (
    let pos = rd64(b, 3648) in
    let hit = line_has_node_call(b, 32768 + pos, i - pos) in
    let zh = hit != 0 ? wr64(b, 3624, rd64(b, 3624) + 1) : 0 in
    let zp = zh != 999999999 ? wr64(b, 3648, i + 1) : 0 in
    zp != 999999999 ? b : b
  );

effect(mmap, openat, fstat, read, close)
fn scan_hot_file(b:int, path_off:int) -> int =
  has_dotdot_seg(b, path_off) == 1 ? (0 - 1) : (
    let fd = sys_openat(0 - 100, b + path_off, 131072 + 524288, 0) in
    fd < 0 ? (0 - 2) : (
      let fs = sys_fstat(fd, b + 1536) in
      let mode = fs == 0 ? rd32(b, 1536 + 24) : 0 in
      (fs < 0 || (mode & 61440) != 32768) ? (
        let cl = sys_close(fd) in cl != 999999999 ? (0 - 3) : (0 - 3)
      ) : (
        let z = wr64(b, 3656, fd) + wr64(b, 3664, 0) + wr64(b, 3648, 0) + wr64(b, 3624, 0) in
        let b1 = z != 999999999 ? iterate(read_hot_step, 16, b) : b in
        let cl = sys_close(fd) in
        let tot = cl != 999999999 ? rd64(b1, 3664) : 0 in
        let z0 = buf_set_byte(b1, 32768 + tot, 0) in
        let b2 = z0 != 999999999 ? iterate(scan_byte_step, tot, b1) : b1 in
        let pos_end = rd64(b2, 3648) in
        let tail_hit = pos_end < tot ? line_has_node_call(b2, 32768 + pos_end, tot - pos_end) : 0 in
        rd64(b2, 3624) + (tail_hit != 0 ? 1 : 0)
      )
    )
  );

effect(mmap, openat, fstat, read, close, write)
fn check_hot(b:int, root_off:int, rel_off:int) -> int =
  let ok = join_path(b, root_off, rel_off, 5120, 512) in
  ok == 0 ? 0 : (
    let h = scan_hot_file(b, 5120) in
    h <= 0 ? 0 : (
      let l = lit_hot_fail(b, 2048) in
      let w1 = l != 999999999 ? sys_write(2, b + 2048, 22) : 0 in
      let w2 = w1 != 999999999 ? sys_write(2, b + rel_off, c_len(b, rel_off, 128)) : 0 in
      let ln = lit_nl(b, 2048) in
      let w3 = (w2 + ln) != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w3 != 999999999 ? h : h
    )
  );

effect(mmap, read)
fn read_pipe_step(b:int, i:int) -> int =
  let rfd = rd64(b, 3656) in
  let olen = rd64(b, 3776) in
  (rfd < 0 || olen >= 16383) ? b : (
    let r = sys_read(rfd, b + 16384 + olen, 16383 - olen) in
    r <= 0 ? (let z = wr64(b, 3656, 0 - 1) in z != 999999999 ? b : b) : (
      let z = wr64(b, 3776, olen + r) in z != 999999999 ? b : b
    )
  );

effect(mmap)
fn trim_end_step(b:int, i:int) -> int =
  let e = rd64(b, 1872) in
  e <= 0 ? b : (
    let c = buf_byte(b, 16384 + e - 1) in
    (c == 10 || c == 13) ? (let z = wr64(b, 1872, e - 1) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn find_start_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let s = rd64(b, 1864) in
    s <= 0 ? b : (
      buf_byte(b, 16384 + s - 1) == 10 ? (let z = wr64(b, 1800, 1) in z != 999999999 ? b : b) : (
        let z = wr64(b, 1864, s - 1) in z != 999999999 ? b : b
      )
    )
  );

effect(mmap, openat, close, pipe2, fork, dup2, execve, wait4, read, write)
fn run_gate_tail(b:int, bin_off:int) -> int =
  let pr = sys_pipe2(b + 3700, 0) in
  pr < 0 ? 1 : (
    let p0 = rd32(b, 3700) in
    let p1 = rd32(b, 3704) in
    let fd = sys_openat(0 - 100, b + bin_off, 131072 + 524288, 0) in
    fd < 0 ? (
      let c0 = sys_close(p0) in let c1 = c0 != 999999999 ? sys_close(p1) : 0 in c1 != 999999999 ? 126 : 126
    ) : (
      let cf = sys_close(fd) in
      let pid = cf != 999999999 ? sys_fork() : (0 - 1) in
      pid < 0 ? (
        let c0 = sys_close(p0) in let c1 = c0 != 999999999 ? sys_close(p1) : 0 in c1 != 999999999 ? 127 : 127
      ) : (
        pid == 0 ? (
          let c0 = sys_close(p0) in
          let d = c0 != 999999999 ? sys_dup2(p1, 1) : 0 in
          let c1 = d != 999999999 ? sys_close(p1) : 0 in
          let ze = c1 != 999999999 ? wr64(b, 3752, 0) : 0 in
          let ex = ze != 999999999 ? sys_execve(b + bin_off, b + 3720, b + 3752) : 0 in
          sys_exit(ex != 999999999 ? 124 : 124)
        ) : (
          let c1 = sys_close(p1) in
          let z = c1 != 999999999 ? (wr64(b, 3656, p0) + wr64(b, 3776, 0) + wr64(b, 3712, 0)) : 0 in
          let b1 = z != 999999999 ? iterate(read_pipe_step, 128, b) : b in
          let c0 = sys_close(p0) in
          let olen = c0 != 999999999 ? rd64(b1, 3776) : 0 in
          let z0 = buf_set_byte(b1, 16384 + olen, 0) in
          let wt = z0 != 999999999 ? sys_wait4(pid, b1 + 3712, 0, 0) : 0 in
          let st = wt != 999999999 ? rd32(b1, 3712) : 0 in
          let _wp = olen <= 0 ? 0 : (
            let ze = wr64(b1, 1872, olen) in
            let b2 = ze != 999999999 ? iterate(trim_end_step, 16, b1) : b1 in
            let end_ = rd64(b2, 1872) in
            let zs = wr64(b2, 1864, end_) + wr64(b2, 1800, 0) in
            let b3 = zs != 999999999 ? iterate(find_start_step, end_, b2) : b2 in
            let start_ = rd64(b3, 1864) in
            end_ > start_ ? (
              let w1 = sys_write(1, b3 + 16384 + start_, end_ - start_) in
              let ln = w1 != 999999999 ? lit_nl(b3, 2048) : 0 in
              let w2 = ln != 999999999 ? sys_write(1, b3 + 2048, 1) : 0 in
              w2 != 999999999 ? 0 : 0
            ) : 0
          ) in
          _wp != 999999999 ? (
            (st & 127) != 0 ? (128 + (st & 127)) : ((st >> 8) & 255)
          ) : 1
        )
      )
    )
  );

effect(mmap, openat, fstat, read, close, getdents64, write, pipe2, fork, dup2, execve, wait4, exit_group)
fn run_gates(b:int, root_off:int) -> int =
  let l1 = lit_b1(b, 2048) in
  let ok1 = l1 != 999999999 ? join_path(b, root_off, 2048, 4096, 512) : 0 in
  let za1 = ok1 != 999999999 ? (wr64(b, 3720, b + 4096) + wr64(b, 3728, b + root_off) + wr64(b, 3736, 0)) : 0 in
  let r1 = za1 != 999999999 ? run_gate_tail(b, 4096) : 1 in
  r1 != 0 ? (
    let lf = lit_g1_fail(b, 2048) in let w = lf != 999999999 ? sys_write(2, b + 2048, 28) : 0 in w != 999999999 ? 1 : 1
  ) : (
    let l2 = lit_b2(b, 2048) in
    let ok2 = l2 != 999999999 ? join_path(b, root_off, 2048, 4096, 512) : 0 in
    let lv = ok2 != 999999999 ? lit_verify_all(b, 2048) : 0 in
    let za2 = lv != 999999999 ? (wr64(b, 3720, b + 4096) + wr64(b, 3728, b + 2048) + wr64(b, 3736, b + root_off) + wr64(b, 3744, 0)) : 0 in
    let r2 = za2 != 999999999 ? run_gate_tail(b, 4096) : 1 in
    r2 != 0 ? (
      let lf = lit_g2_fail(b, 2048) in let w = lf != 999999999 ? sys_write(2, b + 2048, 31) : 0 in w != 999999999 ? 1 : 1
    ) : (
      let l3 = lit_b3(b, 2048) in
      let ok3 = l3 != 999999999 ? join_path(b, root_off, 2048, 4096, 512) : 0 in
      let lv3 = ok3 != 999999999 ? lit_verify_all(b, 2048) : 0 in
      let za3 = lv3 != 999999999 ? (wr64(b, 3720, b + 4096) + wr64(b, 3728, b + 2048) + wr64(b, 3736, b + root_off) + wr64(b, 3744, 0)) : 0 in
      let r3 = za3 != 999999999 ? run_gate_tail(b, 4096) : 1 in
      r3 != 0 ? (
        let lf = lit_g3_fail(b, 2048) in let w = lf != 999999999 ? sys_write(2, b + 2048, 25) : 0 in w != 999999999 ? 1 : 1
      ) : 0
    )
  );

effect(mmap, openat, fstat, read, close, getdents64, write, pipe2, fork, dup2, execve, wait4, exit_group)
fn run_doctor(b:int, root_off:int, skip_gates:int) -> int =
  has_dotdot_seg(b, root_off) == 1 ? (
    let l = lit_fail_dotdot(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 2 : 2
  ) : (
    let l0 = lit_scripts(b, 2048) in let c0 = l0 != 999999999 ? count_mjs_opt(b, root_off, 2048, 0) : 0 in
    let l1 = lit_dev_js(b, 2048) in let c1 = (c0 != 999999999 && l1 != 999999999) ? count_mjs_opt(b, root_off, 2048, 0) : 0 in
    let l2 = lit_arch(b, 2048) in let c2 = (c1 != 999999999 && l2 != 999999999) ? count_mjs_opt(b, root_off, 2048, 0) : 0 in
    let l3 = lit_src(b, 2048) in let c3 = (c2 != 999999999 && l3 != 999999999) ? count_mjs_opt(b, root_off, 2048, 1) : 0 in
    let l4 = lit_src_gen(b, 2048) in let c4 = (c3 != 999999999 && l4 != 999999999) ? count_mjs_opt(b, root_off, 2048, 0) : 0 in
    let l5 = lit_src_lb(b, 2048) in let c5 = (c4 != 999999999 && l5 != 999999999) ? count_mjs_opt(b, root_off, 2048, 1) : 0 in
    let h0 = c5 != 999999999 ? (let lh = lit_hot0(b, 2048) in lh != 999999999 ? check_hot(b, root_off, 2048) : 0) : 0 in
    let h1 = h0 != 999999999 ? (let lh = lit_hot1(b, 2048) in lh != 999999999 ? check_hot(b, root_off, 2048) : 0) : 0 in
    let h2 = h1 != 999999999 ? (let lh = lit_hot2(b, 2048) in lh != 999999999 ? check_hot(b, root_off, 2048) : 0) : 0 in
    let h3 = h2 != 999999999 ? (let lh = lit_hot3(b, 2048) in lh != 999999999 ? check_hot(b, root_off, 2048) : 0) : 0 in
    let hc = h0 + h1 + h2 + h3 in
    hc > 0 ? (
      let lf = lit_doc_fail(b, 2048) in let w = lf != 999999999 ? sys_write(2, b + 2048, 25) : 0 in w != 999999999 ? 1 : 1
    ) : (
      let p1 = lit_doc_p1(b, 2048) in let w1 = p1 != 999999999 ? sys_write(1, b + 2048, 62) : 0 in
      let u0 = w1 != 999999999 ? put_u64(1, b, c0) : 0 in
      let p2 = u0 != 999999999 ? lit_doc_p2(b, 2048) : 0 in let w2 = p2 != 999999999 ? sys_write(1, b + 2048, 18) : 0 in
      let u1 = w2 != 999999999 ? put_u64(1, b, c1) : 0 in
      let p3 = u1 != 999999999 ? lit_doc_p3(b, 2048) : 0 in let w3 = p3 != 999999999 ? sys_write(1, b + 2048, 22) : 0 in
      let u2 = w3 != 999999999 ? put_u64(1, b, c2) : 0 in
      let p4 = u2 != 999999999 ? lit_doc_p4(b, 2048) : 0 in let w4 = p4 != 999999999 ? sys_write(1, b + 2048, 9) : 0 in
      let u3 = w4 != 999999999 ? put_u64(1, b, c3) : 0 in
      let p5 = u3 != 999999999 ? lit_doc_p5(b, 2048) : 0 in let w5 = p5 != 999999999 ? sys_write(1, b + 2048, 19) : 0 in
      let u4 = w5 != 999999999 ? put_u64(1, b, c4) : 0 in
      let p6 = u4 != 999999999 ? lit_doc_p6(b, 2048) : 0 in let w6 = p6 != 999999999 ? sys_write(1, b + 2048, 23) : 0 in
      let u5 = w6 != 999999999 ? put_u64(1, b, c5) : 0 in
      let p7 = u5 != 999999999 ? lit_doc_p7(b, 2048) : 0 in let w7 = p7 != 999999999 ? sys_write(1, b + 2048, 2) : 0 in
      w7 == 999999999 ? 0 : (skip_gates != 0 ? 0 : run_gates(b, root_off))
    )
  );

effect(mmap, openat, fstat, read, close, getdents64, write, pipe2, fork, dup2, execve, wait4, exit_group)
fn run_selftest(b:int) -> int =
  let l1 = lit_neg1(b, 6144) in let n1 = l1 != 999999999 ? (run_doctor(b, 6144, 1) != 0 ? 1 : 0) : 0 in
  let l2a = n1 != 999999999 ? lit_neg2a(b, 6144) : 0 in let h2a = l2a != 999999999 ? line_has_node_call(b, 6144, 12) : 0 in
  let l2b = h2a != 999999999 ? lit_neg2b(b, 6144) : 0 in let h2b = l2b != 999999999 ? line_has_node_call(b, 6144, 15) : 0 in
  let n2 = (h2a == 1 && h2b == 1) ? 1 : 0 in
  let l3 = n2 != 999999999 ? lit_neg3(b, 6144) : 0 in let n3 = l3 != 999999999 ? (line_has_node_call(b, 6144, 16) == 0 ? 1 : 0) : 0 in
  let l4 = n3 != 999999999 ? lit_neg4(b, 6144) : 0 in let n4 = l4 != 999999999 ? (scan_hot_file(b, 6144) < 0 ? 1 : 0) : 0 in
  (n1 + n2 + n3 + n4) != 4 ? (
    let lf = lit_fail_st_neg(b, 2048) in let w = lf != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 1 : 1
  ) : (
    let ld = lit_dot(b, 0) in
    let rc = ld != 999999999 ? run_doctor(b, 0, 1) : 1 in
    rc != 0 ? rc : (
      let ls = lit_st_ok(b, 2048) in let w = ls != 999999999 ? sys_write(1, b + 2048, 69) : 0 in w != 999999999 ? 0 : 0
    )
  );

effect(mmap, openat, fstat, read, close, getdents64, write, pipe2, fork, dup2, execve, wait4, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(2097152) in
  let ac = cli_argc() in
  ac < 2 ? (
    let ld = lit_dot(b, 0) in ld != 999999999 ? run_doctor(b, 0, 0) : 1
  ) : (
    let b1 = copy_argv_z(b, 1, 1024, 127) in
    let al = rd64(b1, 1808) in
    let ls = lit_selftest(b1, 2048) in
    (ls != 999999999 && al == 10 && cmp_buf_eq(b1, 1024, 2048, 10) == 1) ? run_selftest(b1) : (
      let lc = lit_counts_only(b1, 2048) in
      let lsk = lc != 999999999 ? lit_skip_gates(b1, 2304) : 0 in
      let is_co = (lsk != 999999999 && al == 13 && cmp_buf_eq(b1, 1024, 2048, 13) == 1) ? 1 : 0 in
      let is_sk = (lsk != 999999999 && al == 12 && cmp_buf_eq(b1, 1024, 2304, 12) == 1) ? 1 : 0 in
      (is_co == 1 || is_sk == 1) ? (
        let b2 = ac >= 3 ? copy_argv_z(b1, 2, 0, 511) : (lit_dot(b1, 0) != 999999999 ? b1 : b1) in
        run_doctor(b2, 0, 1)
      ) : (
        let b2 = copy_argv_z(b1, 1, 0, 511) in
        run_doctor(b2, 0, 0)
      )
    )
  );
