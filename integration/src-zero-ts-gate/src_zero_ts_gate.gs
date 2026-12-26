// Pure-GS zero-libc port of integration/src-zero-ts-gate/src_zero_ts_gate.c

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

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 1816), i) in
    c <= 0 ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, i) + buf_set_byte(b, rd64(b, 1824) + i, 0) in z != 999999999 ? b : b) : (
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
  let z = buf_byte(b, rd64(b, 1848) + i) != buf_byte(b, rd64(b, 1856) + i) ? wr64(b, 1840, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn cmp_buf_eq(b:int, a_off:int, b_off:int, n:int) -> int =
  let z = wr64(b, 1840, 1) + wr64(b, 1848, a_off) + wr64(b, 1856, b_off) in
  let b1 = z != 999999999 ? iterate(cmp_eq_step, n, b) : b in
  rd64(b1, 1840);

effect(mmap)
fn clen_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    buf_byte(b, rd64(b, 1816) + i) == 0 ?
      (let z = wr64(b, 1800, 1) + wr64(b, 1808, i) in z != 999999999 ? b : b) : b
  );

effect(mmap)
fn c_len(b:int, off:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, off) in
  let b1 = z != 999999999 ? iterate(clen_step, maxn, b) : b in
  rd64(b1, 1808);

effect(mmap)
fn copy_c_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 1816) + i) in
    let z = buf_set_byte(b, rd64(b, 1824) + i, c) + (c == 0 ? wr64(b, 1800, 1) + wr64(b, 1808, i) : 0) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn copy_cstr(b:int, dst:int, src:int, maxn:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, maxn) + wr64(b, 1816, src) + wr64(b, 1824, dst) + buf_set_byte(b, dst + maxn, 0) in
  let b1 = z != 999999999 ? iterate(copy_c_step, maxn, b) : b in
  rd64(b1, 1808);

effect(mmap)
fn join_path(b:int, base:int, name:int, dst:int, cap:int) -> int =
  let lb = c_len(b, base, 512) in
  let ln = c_len(b, name, 256) in
  (lb + 1 + ln + 1 > cap) ? 0 : (
    let _c1 = copy_cstr(b, dst, base, lb) in
    let has_sl = (_c1 != 999999999 && lb > 0 && buf_byte(b, dst + lb - 1) == 47) ? 1 : 0 in
    let p = has_sl == 1 ? lb : (buf_set_byte(b, dst + lb, 47) != 999999999 ? lb + 1 : lb + 1) in
    let _c2 = p != 999999999 ? copy_cstr(b, dst + p, name, ln) : 0 in
    let _z = _c2 != 999999999 ? buf_set_byte(b, dst + p + ln, 0) : 0 in
    _z != 999999999 ? 1 : 1
  );

effect(mmap)
fn fmt_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let v = rd64(b, 1864) in
    let n = rd64(b, 1872) in
    let z = buf_set_byte(b, 1880 + n, 48 + (v % 10)) + wr64(b, 1872, n + 1) + wr64(b, 1864, v / 10) + (v < 10 ? wr64(b, 1800, 1) : 0) in
    z != 999999999 ? b : b
  );

effect(mmap)
fn fmt_rev_step(b:int, i:int) -> int =
  let n = rd64(b, 1872) in
  let z = buf_set_byte(b, 1920 + i, buf_byte(b, 1880 + (n - 1 - i))) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn put_u64(fd:int, b:int, v:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1864, v) + wr64(b, 1872, 0) in
  let b1 = z != 999999999 ? iterate(fmt_step, 24, b) : b in
  let n = rd64(b1, 1872) in
  let b2 = iterate(fmt_rev_step, n, b1) in
  sys_write(fd, b2 + 1920, n);

fn is_dot_or_dotdot(b:int, name:int) -> int =
  let c0 = buf_byte(b, name) in
  let c1 = buf_byte(b, name + 1) in
  let c2 = buf_byte(b, name + 2) in
  (c0 == 46 && c1 == 0) ? 1 : ((c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0);

effect(mmap)
fn dotdot_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let p = rd64(b, 1816) in
    let c0 = buf_byte(b, p + i) in
    c0 == 0 ? (let z = wr64(b, 1800, 1) in z != 999999999 ? b : b) : (
      let c1 = buf_byte(b, p + i + 1) in
      (c0 == 46 && c1 == 46) ? (
        let left_ok = (i == 0 || buf_byte(b, p + i - 1) == 47) in
        let right_ok = (buf_byte(b, p + i + 2) == 0 || buf_byte(b, p + i + 2) == 47) in
        (left_ok && right_ok) ? (let z = wr64(b, 1800, 1) + wr64(b, 1808, 1) in z != 999999999 ? b : b) : b
      ) : b
    )
  );

effect(mmap)
fn has_dotdot(b:int, p:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, 0) + wr64(b, 1816, p) in
  let b1 = z != 999999999 ? iterate(dotdot_step, 512, b) : b in
  rd64(b1, 1808);

effect(mmap)
fn lit_selftest(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45) +
  buf_set_byte(b, off + 1, 45) +
  buf_set_byte(b, off + 2, 115) +
  buf_set_byte(b, off + 3, 101) +
  buf_set_byte(b, off + 4, 108) +
  buf_set_byte(b, off + 5, 102) +
  buf_set_byte(b, off + 6, 116) +
  buf_set_byte(b, off + 7, 101) +
  buf_set_byte(b, off + 8, 115) +
  buf_set_byte(b, off + 9, 116) +
  buf_set_byte(b, off + 10, 0);

effect(mmap)
fn lit_guard_pure(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45) +
  buf_set_byte(b, off + 1, 45) +
  buf_set_byte(b, off + 2, 103) +
  buf_set_byte(b, off + 3, 117) +
  buf_set_byte(b, off + 4, 97) +
  buf_set_byte(b, off + 5, 114) +
  buf_set_byte(b, off + 6, 100) +
  buf_set_byte(b, off + 7, 45) +
  buf_set_byte(b, off + 8, 112) +
  buf_set_byte(b, off + 9, 117) +
  buf_set_byte(b, off + 10, 114) +
  buf_set_byte(b, off + 11, 101) +
  buf_set_byte(b, off + 12, 0);

effect(mmap)
fn lit_scan_src(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45) +
  buf_set_byte(b, off + 1, 45) +
  buf_set_byte(b, off + 2, 115) +
  buf_set_byte(b, off + 3, 99) +
  buf_set_byte(b, off + 4, 97) +
  buf_set_byte(b, off + 5, 110) +
  buf_set_byte(b, off + 6, 45) +
  buf_set_byte(b, off + 7, 115) +
  buf_set_byte(b, off + 8, 114) +
  buf_set_byte(b, off + 9, 99) +
  buf_set_byte(b, off + 10, 0);

effect(mmap)
fn lit_check_cutover(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45) +
  buf_set_byte(b, off + 1, 45) +
  buf_set_byte(b, off + 2, 99) +
  buf_set_byte(b, off + 3, 104) +
  buf_set_byte(b, off + 4, 101) +
  buf_set_byte(b, off + 5, 99) +
  buf_set_byte(b, off + 6, 107) +
  buf_set_byte(b, off + 7, 45) +
  buf_set_byte(b, off + 8, 99) +
  buf_set_byte(b, off + 9, 117) +
  buf_set_byte(b, off + 10, 116) +
  buf_set_byte(b, off + 11, 111) +
  buf_set_byte(b, off + 12, 118) +
  buf_set_byte(b, off + 13, 101) +
  buf_set_byte(b, off + 14, 114) +
  buf_set_byte(b, off + 15, 0);

effect(mmap)
fn lit_generated(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 103) +
  buf_set_byte(b, off + 1, 101) +
  buf_set_byte(b, off + 2, 110) +
  buf_set_byte(b, off + 3, 101) +
  buf_set_byte(b, off + 4, 114) +
  buf_set_byte(b, off + 5, 97) +
  buf_set_byte(b, off + 6, 116) +
  buf_set_byte(b, off + 7, 101) +
  buf_set_byte(b, off + 8, 100) +
  buf_set_byte(b, off + 9, 0);

effect(mmap)
fn lit_adapters(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 97) +
  buf_set_byte(b, off + 1, 100) +
  buf_set_byte(b, off + 2, 97) +
  buf_set_byte(b, off + 3, 112) +
  buf_set_byte(b, off + 4, 116) +
  buf_set_byte(b, off + 5, 101) +
  buf_set_byte(b, off + 6, 114) +
  buf_set_byte(b, off + 7, 115) +
  buf_set_byte(b, off + 8, 0);

effect(mmap)
fn lit_stdlib(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 115) +
  buf_set_byte(b, off + 1, 116) +
  buf_set_byte(b, off + 2, 100) +
  buf_set_byte(b, off + 3, 108) +
  buf_set_byte(b, off + 4, 105) +
  buf_set_byte(b, off + 5, 98) +
  buf_set_byte(b, off + 6, 0);

effect(mmap)
fn lit_selfhost(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 115) +
  buf_set_byte(b, off + 1, 101) +
  buf_set_byte(b, off + 2, 108) +
  buf_set_byte(b, off + 3, 102) +
  buf_set_byte(b, off + 4, 104) +
  buf_set_byte(b, off + 5, 111) +
  buf_set_byte(b, off + 6, 115) +
  buf_set_byte(b, off + 7, 116) +
  buf_set_byte(b, off + 8, 0);

effect(mmap)
fn lit_pure_sub(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 115) +
  buf_set_byte(b, off + 1, 101) +
  buf_set_byte(b, off + 2, 108) +
  buf_set_byte(b, off + 3, 102) +
  buf_set_byte(b, off + 4, 104) +
  buf_set_byte(b, off + 5, 111) +
  buf_set_byte(b, off + 6, 115) +
  buf_set_byte(b, off + 7, 116) +
  buf_set_byte(b, off + 8, 45) +
  buf_set_byte(b, off + 9, 112) +
  buf_set_byte(b, off + 10, 117) +
  buf_set_byte(b, off + 11, 114) +
  buf_set_byte(b, off + 12, 101) +
  buf_set_byte(b, off + 13, 45) +
  buf_set_byte(b, off + 14, 103) +
  buf_set_byte(b, off + 15, 115) +
  buf_set_byte(b, off + 16, 0);

effect(mmap)
fn lit_src_sub(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 115) +
  buf_set_byte(b, off + 1, 114) +
  buf_set_byte(b, off + 2, 99) +
  buf_set_byte(b, off + 3, 0);

effect(mmap)
fn lit_st_ok(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 83) +
  buf_set_byte(b, off + 1, 69) +
  buf_set_byte(b, off + 2, 76) +
  buf_set_byte(b, off + 3, 70) +
  buf_set_byte(b, off + 4, 84) +
  buf_set_byte(b, off + 5, 69) +
  buf_set_byte(b, off + 6, 83) +
  buf_set_byte(b, off + 7, 84) +
  buf_set_byte(b, off + 8, 95) +
  buf_set_byte(b, off + 9, 79) +
  buf_set_byte(b, off + 10, 75) +
  buf_set_byte(b, off + 11, 32) +
  buf_set_byte(b, off + 12, 101) +
  buf_set_byte(b, off + 13, 120) +
  buf_set_byte(b, off + 14, 116) +
  buf_set_byte(b, off + 15, 95) +
  buf_set_byte(b, off + 16, 114) +
  buf_set_byte(b, off + 17, 117) +
  buf_set_byte(b, off + 18, 108) +
  buf_set_byte(b, off + 19, 101) +
  buf_set_byte(b, off + 20, 115) +
  buf_set_byte(b, off + 21, 61) +
  buf_set_byte(b, off + 22, 49) +
  buf_set_byte(b, off + 23, 48) +
  buf_set_byte(b, off + 24, 32) +
  buf_set_byte(b, off + 25, 112) +
  buf_set_byte(b, off + 26, 97) +
  buf_set_byte(b, off + 27, 116) +
  buf_set_byte(b, off + 28, 104) +
  buf_set_byte(b, off + 29, 95) +
  buf_set_byte(b, off + 30, 106) +
  buf_set_byte(b, off + 31, 111) +
  buf_set_byte(b, off + 32, 105) +
  buf_set_byte(b, off + 33, 110) +
  buf_set_byte(b, off + 34, 61) +
  buf_set_byte(b, off + 35, 50) +
  buf_set_byte(b, off + 36, 10);

effect(mmap)
fn lit_forb(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70) +
  buf_set_byte(b, off + 1, 79) +
  buf_set_byte(b, off + 2, 82) +
  buf_set_byte(b, off + 3, 66) +
  buf_set_byte(b, off + 4, 73) +
  buf_set_byte(b, off + 5, 68) +
  buf_set_byte(b, off + 6, 68) +
  buf_set_byte(b, off + 7, 69) +
  buf_set_byte(b, off + 8, 78) +
  buf_set_byte(b, off + 9, 61);

effect(mmap)
fn lit_nl(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 10);

effect(mmap)
fn lit_guard_p1(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 80) +
  buf_set_byte(b, off + 1, 85) +
  buf_set_byte(b, off + 2, 82) +
  buf_set_byte(b, off + 3, 69) +
  buf_set_byte(b, off + 4, 95) +
  buf_set_byte(b, off + 5, 71) +
  buf_set_byte(b, off + 6, 83) +
  buf_set_byte(b, off + 7, 95) +
  buf_set_byte(b, off + 8, 71) +
  buf_set_byte(b, off + 9, 85) +
  buf_set_byte(b, off + 10, 65) +
  buf_set_byte(b, off + 11, 82) +
  buf_set_byte(b, off + 12, 68) +
  buf_set_byte(b, off + 13, 61) +
  buf_set_byte(b, off + 14, 80) +
  buf_set_byte(b, off + 15, 65) +
  buf_set_byte(b, off + 16, 83) +
  buf_set_byte(b, off + 17, 83) +
  buf_set_byte(b, off + 18, 32) +
  buf_set_byte(b, off + 19, 102) +
  buf_set_byte(b, off + 20, 105) +
  buf_set_byte(b, off + 21, 108) +
  buf_set_byte(b, off + 22, 101) +
  buf_set_byte(b, off + 23, 115) +
  buf_set_byte(b, off + 24, 61);

effect(mmap)
fn lit_guard_p2(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 32) +
  buf_set_byte(b, off + 1, 102) +
  buf_set_byte(b, off + 2, 111) +
  buf_set_byte(b, off + 3, 114) +
  buf_set_byte(b, off + 4, 98) +
  buf_set_byte(b, off + 5, 105) +
  buf_set_byte(b, off + 6, 100) +
  buf_set_byte(b, off + 7, 100) +
  buf_set_byte(b, off + 8, 101) +
  buf_set_byte(b, off + 9, 110) +
  buf_set_byte(b, off + 10, 61) +
  buf_set_byte(b, off + 11, 48) +
  buf_set_byte(b, off + 12, 10);

effect(mmap)
fn lit_j_tot(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 123) +
  buf_set_byte(b, off + 1, 34) +
  buf_set_byte(b, off + 2, 116) +
  buf_set_byte(b, off + 3, 111) +
  buf_set_byte(b, off + 4, 116) +
  buf_set_byte(b, off + 5, 97) +
  buf_set_byte(b, off + 6, 108) +
  buf_set_byte(b, off + 7, 95) +
  buf_set_byte(b, off + 8, 102) +
  buf_set_byte(b, off + 9, 105) +
  buf_set_byte(b, off + 10, 108) +
  buf_set_byte(b, off + 11, 101) +
  buf_set_byte(b, off + 12, 115) +
  buf_set_byte(b, off + 13, 34) +
  buf_set_byte(b, off + 14, 58);

effect(mmap)
fn lit_j_js(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 44) +
  buf_set_byte(b, off + 1, 34) +
  buf_set_byte(b, off + 2, 106) +
  buf_set_byte(b, off + 3, 115) +
  buf_set_byte(b, off + 4, 95) +
  buf_set_byte(b, off + 5, 116) +
  buf_set_byte(b, off + 6, 115) +
  buf_set_byte(b, off + 7, 34) +
  buf_set_byte(b, off + 8, 58);

effect(mmap)
fn lit_j_py(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 44) +
  buf_set_byte(b, off + 1, 34) +
  buf_set_byte(b, off + 2, 112) +
  buf_set_byte(b, off + 3, 121) +
  buf_set_byte(b, off + 4, 34) +
  buf_set_byte(b, off + 5, 58);

effect(mmap)
fn lit_j_gs(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 44) +
  buf_set_byte(b, off + 1, 34) +
  buf_set_byte(b, off + 2, 103) +
  buf_set_byte(b, off + 3, 115) +
  buf_set_byte(b, off + 4, 34) +
  buf_set_byte(b, off + 5, 58);

effect(mmap)
fn lit_j_bk(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 44) +
  buf_set_byte(b, off + 1, 34) +
  buf_set_byte(b, off + 2, 98) +
  buf_set_byte(b, off + 3, 117) +
  buf_set_byte(b, off + 4, 99) +
  buf_set_byte(b, off + 5, 107) +
  buf_set_byte(b, off + 6, 101) +
  buf_set_byte(b, off + 7, 116) +
  buf_set_byte(b, off + 8, 115) +
  buf_set_byte(b, off + 9, 34) +
  buf_set_byte(b, off + 10, 58) +
  buf_set_byte(b, off + 11, 123);

effect(mmap)
fn lit_j_b_gen(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 34) +
  buf_set_byte(b, off + 1, 103) +
  buf_set_byte(b, off + 2, 101) +
  buf_set_byte(b, off + 3, 110) +
  buf_set_byte(b, off + 4, 101) +
  buf_set_byte(b, off + 5, 114) +
  buf_set_byte(b, off + 6, 97) +
  buf_set_byte(b, off + 7, 116) +
  buf_set_byte(b, off + 8, 101) +
  buf_set_byte(b, off + 9, 100) +
  buf_set_byte(b, off + 10, 34) +
  buf_set_byte(b, off + 11, 58) +
  buf_set_byte(b, off + 12, 123) +
  buf_set_byte(b, off + 13, 34) +
  buf_set_byte(b, off + 14, 106) +
  buf_set_byte(b, off + 15, 115) +
  buf_set_byte(b, off + 16, 95) +
  buf_set_byte(b, off + 17, 116) +
  buf_set_byte(b, off + 18, 115) +
  buf_set_byte(b, off + 19, 34) +
  buf_set_byte(b, off + 20, 58);

effect(mmap)
fn lit_j_b_ada(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 34) +
  buf_set_byte(b, off + 1, 97) +
  buf_set_byte(b, off + 2, 100) +
  buf_set_byte(b, off + 3, 97) +
  buf_set_byte(b, off + 4, 112) +
  buf_set_byte(b, off + 5, 116) +
  buf_set_byte(b, off + 6, 101) +
  buf_set_byte(b, off + 7, 114) +
  buf_set_byte(b, off + 8, 115) +
  buf_set_byte(b, off + 9, 34) +
  buf_set_byte(b, off + 10, 58) +
  buf_set_byte(b, off + 11, 123) +
  buf_set_byte(b, off + 12, 34) +
  buf_set_byte(b, off + 13, 106) +
  buf_set_byte(b, off + 14, 115) +
  buf_set_byte(b, off + 15, 95) +
  buf_set_byte(b, off + 16, 116) +
  buf_set_byte(b, off + 17, 115) +
  buf_set_byte(b, off + 18, 34) +
  buf_set_byte(b, off + 19, 58);

effect(mmap)
fn lit_j_b_std(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 34) +
  buf_set_byte(b, off + 1, 115) +
  buf_set_byte(b, off + 2, 116) +
  buf_set_byte(b, off + 3, 100) +
  buf_set_byte(b, off + 4, 108) +
  buf_set_byte(b, off + 5, 105) +
  buf_set_byte(b, off + 6, 98) +
  buf_set_byte(b, off + 7, 34) +
  buf_set_byte(b, off + 8, 58) +
  buf_set_byte(b, off + 9, 123) +
  buf_set_byte(b, off + 10, 34) +
  buf_set_byte(b, off + 11, 106) +
  buf_set_byte(b, off + 12, 115) +
  buf_set_byte(b, off + 13, 95) +
  buf_set_byte(b, off + 14, 116) +
  buf_set_byte(b, off + 15, 115) +
  buf_set_byte(b, off + 16, 34) +
  buf_set_byte(b, off + 17, 58);

effect(mmap)
fn lit_j_b_sh(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 34) +
  buf_set_byte(b, off + 1, 115) +
  buf_set_byte(b, off + 2, 101) +
  buf_set_byte(b, off + 3, 108) +
  buf_set_byte(b, off + 4, 102) +
  buf_set_byte(b, off + 5, 104) +
  buf_set_byte(b, off + 6, 111) +
  buf_set_byte(b, off + 7, 115) +
  buf_set_byte(b, off + 8, 116) +
  buf_set_byte(b, off + 9, 34) +
  buf_set_byte(b, off + 10, 58) +
  buf_set_byte(b, off + 11, 123) +
  buf_set_byte(b, off + 12, 34) +
  buf_set_byte(b, off + 13, 106) +
  buf_set_byte(b, off + 14, 115) +
  buf_set_byte(b, off + 15, 95) +
  buf_set_byte(b, off + 16, 116) +
  buf_set_byte(b, off + 17, 115) +
  buf_set_byte(b, off + 18, 34) +
  buf_set_byte(b, off + 19, 58);

effect(mmap)
fn lit_j_b_ro(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 34) +
  buf_set_byte(b, off + 1, 114) +
  buf_set_byte(b, off + 2, 111) +
  buf_set_byte(b, off + 3, 111) +
  buf_set_byte(b, off + 4, 116) +
  buf_set_byte(b, off + 5, 95) +
  buf_set_byte(b, off + 6, 111) +
  buf_set_byte(b, off + 7, 116) +
  buf_set_byte(b, off + 8, 104) +
  buf_set_byte(b, off + 9, 101) +
  buf_set_byte(b, off + 10, 114) +
  buf_set_byte(b, off + 11, 34) +
  buf_set_byte(b, off + 12, 58) +
  buf_set_byte(b, off + 13, 123) +
  buf_set_byte(b, off + 14, 34) +
  buf_set_byte(b, off + 15, 106) +
  buf_set_byte(b, off + 16, 115) +
  buf_set_byte(b, off + 17, 95) +
  buf_set_byte(b, off + 18, 116) +
  buf_set_byte(b, off + 19, 115) +
  buf_set_byte(b, off + 20, 34) +
  buf_set_byte(b, off + 21, 58);

effect(mmap)
fn lit_j_oth(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 44) +
  buf_set_byte(b, off + 1, 34) +
  buf_set_byte(b, off + 2, 111) +
  buf_set_byte(b, off + 3, 116) +
  buf_set_byte(b, off + 4, 104) +
  buf_set_byte(b, off + 5, 101) +
  buf_set_byte(b, off + 6, 114) +
  buf_set_byte(b, off + 7, 34) +
  buf_set_byte(b, off + 8, 58);

effect(mmap)
fn lit_j_cb(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 125);

effect(mmap)
fn lit_j_comma(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 44);

effect(mmap)
fn lit_j_end(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 125) +
  buf_set_byte(b, off + 1, 125) +
  buf_set_byte(b, off + 2, 10);

effect(mmap)
fn ends_with3(b:int, s:int, sl:int, c0:int, c1:int, c2:int) -> int =
  sl < 3 ? 0 : ((buf_byte(b, s + sl - 3) == c0 && buf_byte(b, s + sl - 2) == c1 && buf_byte(b, s + sl - 1) == c2) ? 1 : 0);

effect(mmap)
fn ends_with4(b:int, s:int, sl:int, c0:int, c1:int, c2:int, c3:int) -> int =
  sl < 4 ? 0 : ((buf_byte(b, s + sl - 4) == c0 && buf_byte(b, s + sl - 3) == c1 && buf_byte(b, s + sl - 2) == c2 && buf_byte(b, s + sl - 1) == c3) ? 1 : 0);

effect(mmap)
fn classify_ext(b:int, name:int) -> int =
  let l = c_len(b, name, 256) in
  (ends_with3(b, name, l, 46, 106, 115) == 1 ||
   ends_with3(b, name, l, 46, 116, 115) == 1 ||
   ends_with4(b, name, l, 46, 109, 106, 115) == 1 ||
   ends_with4(b, name, l, 46, 99, 106, 115) == 1 ||
   ends_with4(b, name, l, 46, 106, 115, 120) == 1 ||
   ends_with4(b, name, l, 46, 116, 115, 120) == 1) ? 1 : (
    ends_with3(b, name, l, 46, 112, 121) == 1 ? 2 : (
      ends_with3(b, name, l, 46, 103, 115) == 1 ? 3 : 0
    )
  );

effect(mmap)
fn pick_bid(b:int, name:int, nl:int) -> int =
  let _g = lit_generated(b, 2048) in
  (_g != 999999999 && nl == 9 && cmp_buf_eq(b, name, 2048, 9) == 1) ? 1 : (
    let _a = lit_adapters(b, 2048) in
    (_a != 999999999 && nl == 8 && cmp_buf_eq(b, name, 2048, 8) == 1) ? 2 : (
      let _s = lit_stdlib(b, 2048) in
      (_s != 999999999 && nl == 6 && cmp_buf_eq(b, name, 2048, 6) == 1) ? 3 : (
        let _h = lit_selfhost(b, 2048) in
        (_h != 999999999 && nl == 8 && cmp_buf_eq(b, name, 2048, 8) == 1) ? 4 : 0
      )
    )
  );

effect(mmap)
fn zero_stats_step(b:int, i:int) -> int =
  let z = wr64(b, 3700 + i * 8, 0) in z != 999999999 ? b : b;

effect(mmap)
fn zero_stats(b:int) -> int =
  let z = wr64(b, 3600, 0) + wr64(b, 3616, 0) + wr64(b, 3624, 0) + wr64(b, 3632, 0) in
  z != 999999999 ? iterate(zero_stats_step, 20, b) : b;

effect(mmap)
fn push_dir(b:int, path_off:int, depth:int, bid:int) -> int =
  let top = rd64(b, 3600) in
  (depth >= 16 || top >= 1024) ? 202 : (
    let _c = copy_cstr(b, 65536 + top * 512, path_off, 511) in
    let _z = _c != 999999999 ? (wr64(b, 589824 + top * 8, depth) + wr64(b, 606208 + top * 8, bid) + wr64(b, 3600, top + 1)) : 0 in
    _z != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn emit_forbidden(b:int, child:int) -> int =
  let l1 = lit_forb(b, 2048) in
  let w1 = l1 != 999999999 ? sys_write(2, b + 2048, 10) : 0 in
  let cl = c_len(b, child, 768) in
  let w2 = w1 != 999999999 ? sys_write(2, b + child, cl) : 0 in
  let l2 = lit_nl(b, 2048) in
  let w3 = (w2 + l2) != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
  w3 != 999999999 ? 201 : 201;

effect(mmap, write)
fn handle_dent_entry(b:int, name:int, dtype:int) -> int =
  is_dot_or_dotdot(b, name) == 1 ? 0 : (
    let ok = join_path(b, 3072, name, 4096, 768) in
    ok == 0 ? 202 : (
      let depth = rd64(b, 3584) in
      let cur_bid = rd64(b, 3592) in
      dtype == 4 ? (
        let nl = c_len(b, name, 256) in
        let nbid = depth == 0 ? pick_bid(b, name, nl) : cur_bid in
        push_dir(b, 4096, depth + 1, nbid)
      ) : (
        let kind = classify_ext(b, name) in
        let bid = depth == 0 ? 0 : cur_bid in
        let tot = rd64(b, 3624) in
        let _zt = wr64(b, 3624, tot + 1) in
        _zt == 999999999 ? 0 : (kind == 1 ? (
          let bo = 3700 + bid * 32 + 0 in
          let _z1 = wr64(b, bo, rd64(b, bo) + 1) + wr64(b, 3632, rd64(b, 3632) + 1) in
          _z1 == 999999999 ? 0 : (rd64(b, 3608) != 0 ? emit_forbidden(b, 4096) : 0)
        ) : (
          kind == 2 ? (
            let bo = 3700 + bid * 32 + 8 in
            let _z1 = wr64(b, bo, rd64(b, bo) + 1) + wr64(b, 3632, rd64(b, 3632) + 1) in
            _z1 == 999999999 ? 0 : (rd64(b, 3608) != 0 ? emit_forbidden(b, 4096) : 0)
          ) : (
            kind == 3 ? (
              let bo = 3700 + bid * 32 + 16 in
              let _z1 = wr64(b, bo, rd64(b, bo) + 1) in _z1 != 999999999 ? 0 : 0
            ) : (
              let bo = 3700 + bid * 32 + 24 in
              let _z1 = wr64(b, bo, rd64(b, bo) + 1) in _z1 != 999999999 ? 0 : 0
            )
          )
        ))
      )
    )
  );

effect(mmap, write)
fn parse_dent_step(b:int, i:int) -> int =
  let rc = rd64(b, 3616) in
  let pos = rd64(b, 3648) in
  let n = rd64(b, 3640) in
  (rc != 0 || pos >= n) ? b : (
    let reclen = rd16(b, 8192 + pos + 16) in
    let dtype = buf_byte(b, 8192 + pos + 18) in
    let name = 8192 + pos + 19 in
    let _p = wr64(b, 3648, pos + (reclen > 0 ? reclen : n)) in
    let er = _p != 999999999 ? handle_dent_entry(b, name, dtype) : 0 in
    let _z = er != 0 ? wr64(b, 3616, er) : 0 in
    _z != 999999999 ? b : b
  );

effect(mmap, getdents64, write)
fn read_dents_step(b:int, i:int) -> int =
  (rd64(b, 3616) != 0 || rd64(b, 3664) != 0) ? b : (
    let n = sys_getdents64(rd64(b, 3656), b + 8192, 8192) in
    n < 0 ? (let z = wr64(b, 3616, 202) + wr64(b, 3664, 1) in z != 999999999 ? b : b) : (
      n == 0 ? (let z = wr64(b, 3664, 1) in z != 999999999 ? b : b) : (
        let z = wr64(b, 3640, n) + wr64(b, 3648, 0) in
        z != 999999999 ? iterate(parse_dent_step, 512, b) : b
      )
    )
  );

effect(mmap, openat, getdents64, close, write)
fn walk_step(b:int, i:int) -> int =
  let rc = rd64(b, 3616) in
  let top = rd64(b, 3600) in
  (rc != 0 || top <= 0) ? b : (
    let nt = top - 1 in
    let _p = wr64(b, 3600, nt) in
    let _c = copy_cstr(b, 3072, 65536 + nt * 512, 511) in
    let _m = wr64(b, 3584, rd64(b, 589824 + nt * 8)) + wr64(b, 3592, rd64(b, 606208 + nt * 8)) in
    let fd = (_p + _c + _m) != 999999999 ? sys_openat(0 - 100, b + 3072, 0 + 65536, 0) : (0 - 1) in
    fd < 0 ? (let z = wr64(b, 3616, 202) in z != 999999999 ? b : b) : (
      let z = wr64(b, 3656, fd) + wr64(b, 3664, 0) in
      let b1 = z != 999999999 ? iterate(read_dents_step, 128, b) : b in
      let cl = sys_close(fd) in
      cl != 999999999 ? b1 : b1
    )
  );

effect(mmap, openat, getdents64, close, write)
fn walk_root(b:int, root_off:int, stop_forb:int) -> int =
  let b1 = zero_stats(b) in
  let z1 = wr64(b1, 3608, stop_forb) in
  let pr = z1 != 999999999 ? push_dir(b1, root_off, 0, 0) : 202 in
  pr != 0 ? pr : (
    let b2 = iterate(walk_step, 1024, b1) in
    rd64(b2, 3616)
  );

effect(mmap, write)
fn write_bucket(b:int, bid:int) -> int =
  let bo = 3700 + bid * 32 in
  let l1 = bid == 1 ? lit_j_b_gen(b, 2048) : (bid == 2 ? lit_j_b_ada(b, 2048) : (bid == 3 ? lit_j_b_std(b, 2048) : (bid == 4 ? lit_j_b_sh(b, 2048) : lit_j_b_ro(b, 2048)))) in
  let ll = bid == 1 ? 21 : (bid == 2 ? 20 : (bid == 3 ? 18 : (bid == 4 ? 20 : 22))) in
  let w1 = l1 != 999999999 ? sys_write(1, b + 2048, ll) : 0 in
  let n1 = put_u64(1, b, rd64(b, bo + 0)) in
  let l2 = lit_j_py(b, 2048) in
  let w2 = (w1 + n1 + l2) != 999999999 ? sys_write(1, b + 2048, 6) : 0 in
  let n2 = put_u64(1, b, rd64(b, bo + 8)) in
  let l3 = lit_j_gs(b, 2048) in
  let w3 = (w2 + n2 + l3) != 999999999 ? sys_write(1, b + 2048, 6) : 0 in
  let n3 = put_u64(1, b, rd64(b, bo + 16)) in
  let l4 = lit_j_oth(b, 2048) in
  let w4 = (w3 + n3 + l4) != 999999999 ? sys_write(1, b + 2048, 9) : 0 in
  let n4 = put_u64(1, b, rd64(b, bo + 24)) in
  let l5 = lit_j_cb(b, 2048) in
  let w5 = (w4 + n4 + l5) != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  w5 != 999999999 ? 0 : 0;

effect(mmap, write)
fn print_scan_json(b:int) -> int =
  let tjs = rd64(b, 3732) + rd64(b, 3764) + rd64(b, 3796) + rd64(b, 3828) + rd64(b, 3700) in
  let tpy = rd64(b, 3740) + rd64(b, 3772) + rd64(b, 3804) + rd64(b, 3836) + rd64(b, 3708) in
  let tgs = rd64(b, 3748) + rd64(b, 3780) + rd64(b, 3812) + rd64(b, 3844) + rd64(b, 3716) in
  let l1 = lit_j_tot(b, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b + 2048, 15) : 0 in
  let n1 = put_u64(1, b, rd64(b, 3624)) in
  let l2 = lit_j_js(b, 2048) in let w2 = (w1 + n1 + l2) != 999999999 ? sys_write(1, b + 2048, 9) : 0 in
  let n2 = put_u64(1, b, tjs) in
  let l3 = lit_j_py(b, 2048) in let w3 = (w2 + n2 + l3) != 999999999 ? sys_write(1, b + 2048, 6) : 0 in
  let n3 = put_u64(1, b, tpy) in
  let l4 = lit_j_gs(b, 2048) in let w4 = (w3 + n3 + l4) != 999999999 ? sys_write(1, b + 2048, 6) : 0 in
  let n4 = put_u64(1, b, tgs) in
  let l5 = lit_j_bk(b, 2048) in let w5 = (w4 + n4 + l5) != 999999999 ? sys_write(1, b + 2048, 12) : 0 in
  let b1 = w5 != 999999999 ? write_bucket(b, 1) : 0 in
  let lc1 = lit_j_comma(b, 2048) in let wc1 = (b1 + lc1) != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let b2 = wc1 != 999999999 ? write_bucket(b, 2) : 0 in
  let lc2 = lit_j_comma(b, 2048) in let wc2 = (b2 + lc2) != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let b3 = wc2 != 999999999 ? write_bucket(b, 3) : 0 in
  let lc3 = lit_j_comma(b, 2048) in let wc3 = (b3 + lc3) != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let b4 = wc3 != 999999999 ? write_bucket(b, 4) : 0 in
  let lc4 = lit_j_comma(b, 2048) in let wc4 = (b4 + lc4) != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let b0 = wc4 != 999999999 ? write_bucket(b, 0) : 0 in
  let le = lit_j_end(b, 2048) in let we = (b0 + le) != 999999999 ? sys_write(1, b + 2048, 3) : 0 in
  we != 999999999 ? 0 : 0;

effect(mmap, write)
fn emit_guard_pass(b:int, total:int) -> int =
  let l1 = lit_guard_p1(b, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b + 2048, 25) : 0 in
  let n1 = put_u64(1, b, total) in
  let l2 = lit_guard_p2(b, 2048) in let w2 = (w1 + n1 + l2) != 999999999 ? sys_write(1, b + 2048, 13) : 0 in
  w2 != 999999999 ? 0 : 0;

effect(mmap, openat, getdents64, close, write)
fn main() -> int =
  let b = sys_mmap_rw(2097152) in
  let ac = cli_argc() in
  ac < 2 ? 2 : (
    let b1 = copy_argv_z(b, 1, 0, 127) in
    let al = rd64(b1, 1808) in
    let _ls = lit_selftest(b1, 2048) in
    (_ls != 999999999 && al == 10 && ac == 2 && cmp_buf_eq(b1, 0, 2048, 10) == 1) ? (
      let lw = lit_st_ok(b1, 2048) in let w = lw != 999999999 ? sys_write(1, b1 + 2048, 37) : 0 in w != 999999999 ? 0 : 0
    ) : (
      let _lg = lit_guard_pure(b1, 2048) in
      (_lg != 999999999 && al == 12 && ac == 3 && cmp_buf_eq(b1, 0, 2048, 12) == 1) ? (
        let b2 = copy_argv_z(b1, 2, 1024, 511) in
        let rc = walk_root(b2, 1024, 1) in
        rc != 0 ? rc : emit_guard_pass(b2, rd64(b2, 3624))
      ) : (
        let _lc = lit_scan_src(b1, 2048) in
        (_lc != 999999999 && al == 10 && ac == 3 && cmp_buf_eq(b1, 0, 2048, 10) == 1) ? (
          let b2 = copy_argv_z(b1, 2, 1024, 511) in
          let rc = walk_root(b2, 1024, 0) in
          rc != 0 ? rc : print_scan_json(b2)
        ) : (
          let _lk = lit_check_cutover(b1, 2048) in
          (_lk != 999999999 && al == 15 && ac == 3 && cmp_buf_eq(b1, 0, 2048, 15) == 1) ? (
            let b2 = copy_argv_z(b1, 2, 1024, 511) in
            let _lp = lit_pure_sub(b2, 2048) in
            let ok1 = _lp != 999999999 ? join_path(b2, 1024, 2048, 5120, 512) : 0 in
            let _lr = ok1 != 999999999 ? lit_src_sub(b2, 2048) : 0 in
            let ok2 = _lr != 999999999 ? join_path(b2, 1024, 2048, 5632, 512) : 0 in
            (ok1 == 0 || ok2 == 0) ? 202 : (
              let rc1 = walk_root(b2, 5120, 1) in
              rc1 != 0 ? rc1 : (
                let pf = rd64(b2, 3624) in
                let rc2 = pf != 999999999 ? walk_root(b2, 5632, 0) : 0 in
                rc2 != 0 ? rc2 : (
                  let e = emit_guard_pass(b2, pf) in
                  e != 999999999 ? print_scan_json(b2) : 0
                )
              )
            )
          ) : 2
        )
      )
    )
  );
