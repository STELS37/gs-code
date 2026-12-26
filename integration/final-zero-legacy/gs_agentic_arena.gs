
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

effect(mmap, write)
fn put_i64(fd:int, b:int, v:int) -> int =
  v < 0 ? (
    let z = buf_set_byte(b, 1960, 45) in
    let w = z != 999999999 ? sys_write(fd, b + 1960, 1) : 0 in
    w != 999999999 ? put_u64(fd, b, 0 - v) : 0
  ) : put_u64(fd, b, v);

effect(mmap)
fn parse_i64_step(b:int, i:int) -> int =
  (rd64(b, 1800) != 0 || rd64(b, 1832) != 0) ? b : (
    let c = buf_byte(b, rd64(b, 1816) + i) in
    (c < 48 || c > 57) ? (let z = wr64(b, 1832, 1) in z != 999999999 ? b : b) : (
      let v = rd64(b, 1808) in
      let nv = v * 10 + (c - 48) in
      nv < v ? (let z = wr64(b, 1832, 1) in z != 999999999 ? b : b) : (
        let z = wr64(b, 1808, nv) in z != 999999999 ? b : b
      )
    )
  );

effect(mmap)
fn parse_i64_buf(b:int, off:int, n:int, out_off:int) -> int =
  n <= 0 ? 0 : (
    let neg = buf_byte(b, off) == 45 ? 1 : 0 in
    (neg == 1 && n <= 1) ? 0 : (
      let st = off + neg in
      let ln = n - neg in
      let z = wr64(b, 1800, 0) + wr64(b, 1808, 0) + wr64(b, 1816, st) + wr64(b, 1832, 0) in
      let b1 = z != 999999999 ? iterate(parse_i64_step, ln, b) : b in
      rd64(b1, 1832) != 0 ? 0 : (
        let v = rd64(b1, 1808) in
        let sv = neg == 1 ? (0 - v) : v in
        let zw = wr64(b1, out_off, sv) in
        zw != 999999999 ? 1 : 1
      )
    )
  );

effect(mmap)
fn dotdot_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let off = rd64(b, 1816) in
    let n = rd64(b, 1824) in
    (i + 1 < n && buf_byte(b, off + i) == 46 && buf_byte(b, off + i + 1) == 46) ? (
      let l = (i == 0 || buf_byte(b, off + i - 1) == 47) ? 1 : 0 in
      let r = (i + 2 == n || buf_byte(b, off + i + 2) == 47) ? 1 : 0 in
      (l == 1 && r == 1) ? (let z = wr64(b, 1800, 1) in z != 999999999 ? b : b) : b
    ) : b
  );

effect(mmap)
fn has_dotdot(b:int, off:int, n:int) -> int =
  n <= 0 ? 1 : (
    let z = wr64(b, 1800, 0) + wr64(b, 1816, off) + wr64(b, 1824, n) in
    let b1 = z != 999999999 ? iterate(dotdot_step, n, b) : b in
    rd64(b1, 1800)
  );

effect(mmap, read)
fn read_loop_step(b:int, i:int) -> int =
  let done = rd64(b, 1848) in
  let tot = rd64(b, 1840) in
  let cap = rd64(b, 1856) in
  done != 0 ? b : (
    tot + 1 >= cap ? (let z = wr64(b, 1848, 2) in z != 999999999 ? b : b) : (
      let fd = rd64(b, 1832) in
      let dst = rd64(b, 1864) in
      let r = sys_read(fd, b + dst + tot, cap - 1 - tot) in
      r < 0 ? (let z = wr64(b, 1848, 2) in z != 999999999 ? b : b) : (
        r == 0 ? (let z = wr64(b, 1848, 1) in z != 999999999 ? b : b) : (
          let z = wr64(b, 1840, tot + r) in z != 999999999 ? b : b
        )
      )
    )
  );

effect(mmap, openat, read, close)
fn read_file_nf(b:int, path_off:int, path_len:int, dst_off:int, cap:int) -> int =
  has_dotdot(b, path_off, path_len) == 1 ? (0 - 22) : (
    let fd = sys_openat(0 - 100, b + path_off, 131072, 0) in
    fd < 0 ? fd : (
      let z = wr64(b, 1832, fd) + wr64(b, 1840, 0) + wr64(b, 1848, 0) + wr64(b, 1856, cap) + wr64(b, 1864, dst_off) in
      let b1 = z != 999999999 ? iterate(read_loop_step, 128, b) : b in
      let cl = sys_close(fd) in
      let st = cl != 999999999 ? rd64(b1, 1848) : 2 in
      let tot = rd64(b1, 1840) in
      st != 1 ? (0 - 75) : (
        let zn = buf_set_byte(b1, dst_off + tot, 0) in
        zn != 999999999 ? tot : (0 - 75)
      )
    )
  );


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
fn lit_help(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 45) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 104) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 112) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 0) : 0 in
  z6 != 999999999 ? 6 : 6;

effect(mmap)
fn lit_help2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 108) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 112) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 0) : 0 in
  z4 != 999999999 ? 4 : 4;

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
fn lit_runall(b:int, off:int) -> int =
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
fn lit_bench(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 98) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 101) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 110) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 99) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 104) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 0) : 0 in
  z5 != 999999999 ? 5 : 5;

effect(mmap)
fn lit_def_tsv(b:int, off:int) -> int =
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
fn lit_usage(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 85) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 65) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 71) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 69) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 58) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 32) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 45) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 45) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 108) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 115) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 116) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 32) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 124) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 32) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 45) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 45) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 115) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 101) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 108) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 102) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 116) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 101) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 115) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 116) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 32) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 124) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 32) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 114) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 117) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 110) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 45) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 97) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 108) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 108) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 32) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 91) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 116) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 97) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 115) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 107) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 115) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 46) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 116) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 115) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 118) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 93) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 32) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 124) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 32) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 98) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 101) : 0 in
  let z53 = z52 != 999999999 ? buf_set_byte(b, off + 53, 110) : 0 in
  let z54 = z53 != 999999999 ? buf_set_byte(b, off + 54, 99) : 0 in
  let z55 = z54 != 999999999 ? buf_set_byte(b, off + 55, 104) : 0 in
  let z56 = z55 != 999999999 ? buf_set_byte(b, off + 56, 32) : 0 in
  let z57 = z56 != 999999999 ? buf_set_byte(b, off + 57, 91) : 0 in
  let z58 = z57 != 999999999 ? buf_set_byte(b, off + 58, 105) : 0 in
  let z59 = z58 != 999999999 ? buf_set_byte(b, off + 59, 116) : 0 in
  let z60 = z59 != 999999999 ? buf_set_byte(b, off + 60, 101) : 0 in
  let z61 = z60 != 999999999 ? buf_set_byte(b, off + 61, 114) : 0 in
  let z62 = z61 != 999999999 ? buf_set_byte(b, off + 62, 115) : 0 in
  let z63 = z62 != 999999999 ? buf_set_byte(b, off + 63, 93) : 0 in
  let z64 = z63 != 999999999 ? buf_set_byte(b, off + 64, 32) : 0 in
  let z65 = z64 != 999999999 ? buf_set_byte(b, off + 65, 124) : 0 in
  let z66 = z65 != 999999999 ? buf_set_byte(b, off + 66, 32) : 0 in
  let z67 = z66 != 999999999 ? buf_set_byte(b, off + 67, 60) : 0 in
  let z68 = z67 != 999999999 ? buf_set_byte(b, off + 68, 116) : 0 in
  let z69 = z68 != 999999999 ? buf_set_byte(b, off + 69, 97) : 0 in
  let z70 = z69 != 999999999 ? buf_set_byte(b, off + 70, 115) : 0 in
  let z71 = z70 != 999999999 ? buf_set_byte(b, off + 71, 107) : 0 in
  let z72 = z71 != 999999999 ? buf_set_byte(b, off + 72, 95) : 0 in
  let z73 = z72 != 999999999 ? buf_set_byte(b, off + 73, 105) : 0 in
  let z74 = z73 != 999999999 ? buf_set_byte(b, off + 74, 100) : 0 in
  let z75 = z74 != 999999999 ? buf_set_byte(b, off + 75, 62) : 0 in
  let z76 = z75 != 999999999 ? buf_set_byte(b, off + 76, 32) : 0 in
  let z77 = z76 != 999999999 ? buf_set_byte(b, off + 77, 60) : 0 in
  let z78 = z77 != 999999999 ? buf_set_byte(b, off + 78, 97) : 0 in
  let z79 = z78 != 999999999 ? buf_set_byte(b, off + 79, 62) : 0 in
  let z80 = z79 != 999999999 ? buf_set_byte(b, off + 80, 32) : 0 in
  let z81 = z80 != 999999999 ? buf_set_byte(b, off + 81, 60) : 0 in
  let z82 = z81 != 999999999 ? buf_set_byte(b, off + 82, 98) : 0 in
  let z83 = z82 != 999999999 ? buf_set_byte(b, off + 83, 62) : 0 in
  let z84 = z83 != 999999999 ? buf_set_byte(b, off + 84, 10) : 0 in
  let z85 = z84 != 999999999 ? buf_set_byte(b, off + 85, 0) : 0 in
  z85 != 999999999 ? 85 : 85;

effect(mmap)
fn lit_list_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 115) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 97) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 103) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 110) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 116) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 105) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 99) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 97) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 114) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 110) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 97) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 32) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 116) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 97) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 115) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 107) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 115) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 61) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 51) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 48) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 32) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 122) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 101) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 114) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 111) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 95) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 108) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 105) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 98) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 99) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 61) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 116) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 114) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 117) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 101) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 32) : 0 in
  let z41 = z40 != 999999999 ? buf_set_byte(b, off + 41, 111) : 0 in
  let z42 = z41 != 999999999 ? buf_set_byte(b, off + 42, 95) : 0 in
  let z43 = z42 != 999999999 ? buf_set_byte(b, off + 43, 110) : 0 in
  let z44 = z43 != 999999999 ? buf_set_byte(b, off + 44, 111) : 0 in
  let z45 = z44 != 999999999 ? buf_set_byte(b, off + 45, 102) : 0 in
  let z46 = z45 != 999999999 ? buf_set_byte(b, off + 46, 111) : 0 in
  let z47 = z46 != 999999999 ? buf_set_byte(b, off + 47, 108) : 0 in
  let z48 = z47 != 999999999 ? buf_set_byte(b, off + 48, 108) : 0 in
  let z49 = z48 != 999999999 ? buf_set_byte(b, off + 49, 111) : 0 in
  let z50 = z49 != 999999999 ? buf_set_byte(b, off + 50, 119) : 0 in
  let z51 = z50 != 999999999 ? buf_set_byte(b, off + 51, 61) : 0 in
  let z52 = z51 != 999999999 ? buf_set_byte(b, off + 52, 48) : 0 in
  let z53 = z52 != 999999999 ? buf_set_byte(b, off + 53, 52) : 0 in
  let z54 = z53 != 999999999 ? buf_set_byte(b, off + 54, 48) : 0 in
  let z55 = z54 != 999999999 ? buf_set_byte(b, off + 55, 48) : 0 in
  let z56 = z55 != 999999999 ? buf_set_byte(b, off + 56, 48) : 0 in
  let z57 = z56 != 999999999 ? buf_set_byte(b, off + 57, 48) : 0 in
  let z58 = z57 != 999999999 ? buf_set_byte(b, off + 58, 48) : 0 in
  let z59 = z58 != 999999999 ? buf_set_byte(b, off + 59, 10) : 0 in
  let z60 = z59 != 999999999 ? buf_set_byte(b, off + 60, 0) : 0 in
  z60 != 999999999 ? 60 : 60;

effect(mmap)
fn lit_st_ok(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 83) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 65) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 71) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 69) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 78) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 84) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 73) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 67) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 65) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 82) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 69) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 78) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 65) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 95) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 83) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 69) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 76) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 70) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 84) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 69) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 83) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 84) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 95) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 80) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 65) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 83) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 83) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 32) : 0 in
  let z31 = z30 != 999999999 ? buf_set_byte(b, off + 31, 116) : 0 in
  let z32 = z31 != 999999999 ? buf_set_byte(b, off + 32, 97) : 0 in
  let z33 = z32 != 999999999 ? buf_set_byte(b, off + 33, 115) : 0 in
  let z34 = z33 != 999999999 ? buf_set_byte(b, off + 34, 107) : 0 in
  let z35 = z34 != 999999999 ? buf_set_byte(b, off + 35, 115) : 0 in
  let z36 = z35 != 999999999 ? buf_set_byte(b, off + 36, 61) : 0 in
  let z37 = z36 != 999999999 ? buf_set_byte(b, off + 37, 51) : 0 in
  let z38 = z37 != 999999999 ? buf_set_byte(b, off + 38, 48) : 0 in
  let z39 = z38 != 999999999 ? buf_set_byte(b, off + 39, 10) : 0 in
  let z40 = z39 != 999999999 ? buf_set_byte(b, off + 40, 0) : 0 in
  z40 != 999999999 ? 40 : 40;

effect(mmap)
fn lit_err_int(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 82) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 82) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 73) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 78) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 86) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 65) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 76) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 73) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 68) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 73) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 78) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 84) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 10) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  z16 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_err_unk(b:int, off:int) -> int =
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
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 84) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 65) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 83) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 75) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 10) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_err_cmd(b:int, off:int) -> int =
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
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 67) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 77) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 68) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 10) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  z16 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_err_tsv(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 82) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 82) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 79) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 80) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 69) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 78) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 84) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 83) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 86) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 10) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 0) : 0 in
  z13 != 999999999 ? 13 : 13;

effect(mmap)
fn lit_err_row(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 82) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 82) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 66) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 65) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 68) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 84) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 83) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 86) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 82) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 79) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 87) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 10) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  z16 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_err_ti(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 82) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 82) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 66) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 65) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 68) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 84) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 83) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 86) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 73) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 78) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 84) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 10) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  z16 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_err_emp(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 82) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 82) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 69) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 77) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 80) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 84) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 89) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 84) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 83) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 86) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 10) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 0) : 0 in
  z14 != 999999999 ? 14 : 14;

effect(mmap)
fn lit_err_bi(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 82) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 82) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 95) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 66) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 69) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 78) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 67) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 72) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 73) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 84) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 69) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 82) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 83) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 10) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  z16 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_mism(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 77) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 73) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 83) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 77) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 65) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 84) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 67) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 72) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 32) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 0) : 0 in
  z9 != 999999999 ? 9 : 9;

effect(mmap)
fn lit_all_h(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 65) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 71) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 69) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 78) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 84) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 73) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 67) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 65) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 82) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 69) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 78) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 65) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 95) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 65) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 76) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 76) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 95) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 80) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 65) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 83) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 83) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 32) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 112) : 0 in
  let z24 = z23 != 999999999 ? buf_set_byte(b, off + 24, 97) : 0 in
  let z25 = z24 != 999999999 ? buf_set_byte(b, off + 25, 115) : 0 in
  let z26 = z25 != 999999999 ? buf_set_byte(b, off + 26, 115) : 0 in
  let z27 = z26 != 999999999 ? buf_set_byte(b, off + 27, 101) : 0 in
  let z28 = z27 != 999999999 ? buf_set_byte(b, off + 28, 100) : 0 in
  let z29 = z28 != 999999999 ? buf_set_byte(b, off + 29, 61) : 0 in
  let z30 = z29 != 999999999 ? buf_set_byte(b, off + 30, 0) : 0 in
  z30 != 999999999 ? 30 : 30;

effect(mmap)
fn lit_slash(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

effect(mmap)
fn lit_all_t(b:int, off:int) -> int =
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
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 116) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 117) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 10) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_b_h(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 65) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 82) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 69) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 78) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 65) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 66) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 69) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 78) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 67) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 72) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 79) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 75) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 32) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 105) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 116) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 101) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 114) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 115) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 61) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 0) : 0 in
  z21 != 999999999 ? 21 : 21;

effect(mmap)
fn lit_b_o(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 111) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 112) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 115) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 61) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 0) : 0 in
  z5 != 999999999 ? 5 : 5;

effect(mmap)
fn lit_b_n(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 110) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 115) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 61) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 0) : 0 in
  z4 != 999999999 ? 4 : 4;

effect(mmap)
fn lit_b_c(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 99) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 104) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 101) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 99) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 107) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 117) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 109) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 61) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 0) : 0 in
  z10 != 999999999 ? 10 : 10;

effect(mmap)
fn lit_nl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 10) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  z1 != 999999999 ? 1 : 1;

effect(mmap)
fn lit_id_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 49) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 109) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 121) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 118) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 112) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 110) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 104) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 110) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 100) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 111) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 102) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 102) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 95) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 115) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 111) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 114) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 101) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 0) : 0 in
  z22 != 999999999 ? 22 : 22;

effect(mmap)
fn lit_id_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 50) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 109) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 121) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 118) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 112) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 110) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 109) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 116) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 117) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 95) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 99) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 108) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 97) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 109) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 112) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 0) : 0 in
  z18 != 999999999 ? 18 : 18;

effect(mmap)
fn lit_id_2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 51) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 103) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 114) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 110) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 99) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 104) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 116) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 95) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 115) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 99) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 114) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 111) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 119) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 95) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 102) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 101) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 101) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 0) : 0 in
  z23 != 999999999 ? 23 : 23;

effect(mmap)
fn lit_id_3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 52) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 103) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 114) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 110) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 99) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 104) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 116) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 95) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 105) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 115) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 107) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 95) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 115) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 99) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 111) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 114) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 101) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 0) : 0 in
  z23 != 999999999 ? 23 : 23;

effect(mmap)
fn lit_id_4(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 53) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 108) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 100) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 98) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 97) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 108) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 97) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 110) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 99) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 101) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 95) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 104) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 101) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 99) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 107) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 0) : 0 in
  z23 != 999999999 ? 23 : 23;

effect(mmap)
fn lit_id_5(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 54) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 108) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 100) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 99) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 104) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 101) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 99) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 107) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 115) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 117) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 109) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 95) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 112) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 97) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 105) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 114) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 0) : 0 in
  z23 != 999999999 ? 23 : 23;

effect(mmap)
fn lit_id_6(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 55) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 111) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 102) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 105) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 99) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 101) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 104) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 116) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 116) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 112) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 95) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 103) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 97) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 116) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 101) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 0) : 0 in
  z19 != 999999999 ? 19 : 19;

effect(mmap)
fn lit_id_7(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 56) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 111) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 102) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 105) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 99) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 101) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 114) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 101) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 116) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 121) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 95) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 98) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 97) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 99) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 107) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 111) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 102) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 102) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 0) : 0 in
  z23 != 999999999 ? 23 : 23;

effect(mmap)
fn lit_id_8(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 57) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 115) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 115) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 105) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 110) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 118) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 111) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 105) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 99) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 95) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 114) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 111) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 117) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 110) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 100) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 0) : 0 in
  z20 != 999999999 ? 20 : 20;

effect(mmap)
fn lit_id_9(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 48) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 112) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 111) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 108) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 105) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 99) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 121) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 113) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 117) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 111) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 116) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 97) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 95) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 117) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 97) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 114) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 100) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 0) : 0 in
  z21 != 999999999 ? 21 : 21;

effect(mmap)
fn lit_id_10(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 49) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 109) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 121) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 118) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 112) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 110) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 95) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 98) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 105) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 116) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 102) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 105) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 108) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 100) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 95) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 114) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 111) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 117) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 116) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 101) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 0) : 0 in
  z23 != 999999999 ? 23 : 23;

effect(mmap)
fn lit_id_11(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 50) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 115) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 108) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 115) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 104) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 107) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 114) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 98) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 97) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 99) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 95) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 113) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 117) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 111) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 114) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 117) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 109) : 0 in
  let z23 = z22 != 999999999 ? buf_set_byte(b, off + 23, 0) : 0 in
  z23 != 999999999 ? 23 : 23;

effect(mmap)
fn lit_id_12(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 51) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 116) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 110) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 100) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 114) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 116) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 57) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 52) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 95) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 114) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 97) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 110) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 103) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 101) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 0) : 0 in
  z21 != 999999999 ? 21 : 21;

effect(mmap)
fn lit_id_13(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 52) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 108) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 100) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 103) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 117) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 100) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 105) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 116) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 95) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 116) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 97) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 103) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 0) : 0 in
  z19 != 999999999 ? 19 : 19;

effect(mmap)
fn lit_id_14(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 53) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 111) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 102) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 105) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 99) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 101) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 103) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 114) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 97) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 99) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 95) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 103) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 97) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 116) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 101) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 0) : 0 in
  z20 != 999999999 ? 20 : 20;

effect(mmap)
fn lit_id_15(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 54) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 103) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 114) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 101) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 110) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 99) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 104) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 116) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 95) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 116) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 105) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 114) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 95) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 109) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 97) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 115) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 107) : 0 in
  let z22 = z21 != 999999999 ? buf_set_byte(b, off + 22, 0) : 0 in
  z22 != 999999999 ? 22 : 22;

effect(mmap)
fn lit_id_16(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 55) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 104) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 112) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 104) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 101) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 100) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 101) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 95) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 98) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 117) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 100) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 103) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 101) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 116) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 0) : 0 in
  z21 != 999999999 ? 21 : 21;

effect(mmap)
fn lit_id_17(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 56) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 100) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 110) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 115) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 112) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 99) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 107) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 101) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 116) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 95) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 98) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 117) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 100) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 103) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 101) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 116) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 0) : 0 in
  z20 != 999999999 ? 20 : 20;

effect(mmap)
fn lit_id_18(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 57) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 100) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 97) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 116) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 105) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 109) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 101) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 108) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 101) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 97) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 112) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 95) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 100) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 97) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 121) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 115) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 0) : 0 in
  z21 != 999999999 ? 21 : 21;

effect(mmap)
fn lit_id_19(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 48) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 115) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 111) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 114) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 97) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 103) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 101) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 115) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 108) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 105) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 99) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 101) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 95) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 102) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 105) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 116) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 0) : 0 in
  z20 != 999999999 ? 20 : 20;

effect(mmap)
fn lit_id_20(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 49) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 106) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 115) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 111) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 110) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 104) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 101) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 120) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 97) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 110) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 97) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_id_21(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 50) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 110) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 101) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 101) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 110) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 100) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 112) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 111) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 105) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 110) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 116) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 95) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 99) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 104) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 101) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 99) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 107) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 0) : 0 in
  z21 != 999999999 ? 21 : 21;

effect(mmap)
fn lit_id_22(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 51) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 119) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 105) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 114) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 101) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 102) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 114) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 109) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 101) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 95) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 119) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 111) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 114) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 100) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 115) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 0) : 0 in
  z19 != 999999999 ? 19 : 19;

effect(mmap)
fn lit_id_23(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 52) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 104) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 116) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 112) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 114) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 111) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 117) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 116) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 101) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 95) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 98) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 97) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 99) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 107) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 108) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 111) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 103) : 0 in
  let z21 = z20 != 999999999 ? buf_set_byte(b, off + 21, 0) : 0 in
  z21 != 999999999 ? 21 : 21;

effect(mmap)
fn lit_id_24(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 53) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 119) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 115) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 102) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 114) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 97) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 109) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 101) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 97) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 110) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 97) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_id_25(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 54) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 112) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 103) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 113) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 117) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 101) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 114) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 121) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 95) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 97) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 110) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 97) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_id_26(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 55) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 98) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 54) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 52) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 95) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 116) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 111) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 107) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 101) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 110) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 95) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 108) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 101) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 110) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 0) : 0 in
  z16 != 999999999 ? 16 : 16;

effect(mmap)
fn lit_id_27(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 56) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 117) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 116) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 102) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 56) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 95) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 115) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 99) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 97) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 108) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 97) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 114) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 95) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 119) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 115) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 0) : 0 in
  z17 != 999999999 ? 17 : 17;

effect(mmap)
fn lit_id_28(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 57) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 115) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 104) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 97) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 50) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 53) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 54) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 95) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 112) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 97) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 100) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 95) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 98) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 108) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 111) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 99) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 107) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 115) : 0 in
  let z20 = z19 != 999999999 ? buf_set_byte(b, off + 20, 0) : 0 in
  z20 != 999999999 ? 20 : 20;

effect(mmap)
fn lit_id_29(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 51) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, 48) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, 95) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, 100) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, 113) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, 95) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, 115) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, 108) : 0 in
  let z8 = z7 != 999999999 ? buf_set_byte(b, off + 8, 111) : 0 in
  let z9 = z8 != 999999999 ? buf_set_byte(b, off + 9, 116) : 0 in
  let z10 = z9 != 999999999 ? buf_set_byte(b, off + 10, 95) : 0 in
  let z11 = z10 != 999999999 ? buf_set_byte(b, off + 11, 99) : 0 in
  let z12 = z11 != 999999999 ? buf_set_byte(b, off + 12, 97) : 0 in
  let z13 = z12 != 999999999 ? buf_set_byte(b, off + 13, 112) : 0 in
  let z14 = z13 != 999999999 ? buf_set_byte(b, off + 14, 97) : 0 in
  let z15 = z14 != 999999999 ? buf_set_byte(b, off + 15, 99) : 0 in
  let z16 = z15 != 999999999 ? buf_set_byte(b, off + 16, 105) : 0 in
  let z17 = z16 != 999999999 ? buf_set_byte(b, off + 17, 116) : 0 in
  let z18 = z17 != 999999999 ? buf_set_byte(b, off + 18, 121) : 0 in
  let z19 = z18 != 999999999 ? buf_set_byte(b, off + 19, 0) : 0 in
  z19 != 999999999 ? 19 : 19;

fn clamp_i64(x:int, lo:int, hi:int) -> int = x < lo ? lo : (x > hi ? hi : x);
fn abs_i64(x:int) -> int = x < 0 ? (0 - x) : x;
fn mix_ck(h:int, v:int) -> int = (h * 131 + abs_i64(v) + 17) % 2147483647;

fn eval_id(id:int, a:int, b:int) -> int =
  id == 1 ? clamp_i64(clamp_i64(a, 0, 100) * 2 - clamp_i64(b, 0, 100) + 18, 0, 200) :
  id == 2 ? clamp_i64(a - clamp_i64(b, 0, 256), 576, 1500) :
  id == 3 ? (let ma = a > 0 ? a : 0 in clamp_i64((ma * clamp_i64(b, 0, 1000)) / 10000, 10, 5000)) :
  id == 4 ? clamp_i64(clamp_i64(a, 0, 100) + clamp_i64(b, 0, 100) * 2, 0, 300) :
  id == 5 ? (b <= a ? ((a - b) > 0 ? (a - b) : 0) : (0 - 1)) :
  id == 6 ? clamp_i64(mix_ck(mix_ck(7, a), b), 0, 2147483646) :
  id == 7 ? (let st = a > 4096 ? 413 : 200 in b >= 2000 ? st : 400) :
  id == 8 ? (let sh = clamp_i64(a, 0, 6) in clamp_i64(b * (1 << sh), 50, 30000)) :
  id == 9 ? (let net = a > 0 ? a : 0 in net + (net * clamp_i64(b, 0, 30)) / 100) :
  id == 10 ? (let rem = b - a in rem >= 0 ? rem : 0) :
  id == 11 ? (let tier = (a >> 4) & 15 in let relay = (a >> 8) & 63 in (a & b) == b ? (relay * 100 + tier) : 0) :
  id == 12 ? ((a >= 3 && b >= 2 && a <= 5) ? (a * 10 + b) : 0) :
  id == 13 ? ((a >= 1 && a <= 3 && b <= 15) ? (100140 + clamp_i64(a, 1, 3)) : 90140) :
  id == 14 ? (mix_ck(mix_ck(7, a), b) & 65535) :
  id == 15 ? (let st = a > 4096 ? 413 : 200 in b <= 15 ? st : 504) :
  id == 16 ? (let cap = (b & 1) == 1 ? 300 : 60 in let cl = clamp_i64(a, 0, cap) in (b & 5) == 5 ? cl : 0) :
  id == 17 ? (let cap = a < 32 ? 0 : (a - 32) in let lo = (b >= 65 && b <= 90) ? (b + 32) : b in let vc = (b == 9 || (b >= 32 && b <= 255 && b != 127)) ? 1 : 0 in vc == 1 ? (cap * 100 + lo) : 0) :
  id == 18 ? (let w = 48 + 2 * (a > 0 ? a : 0) in w <= b ? w : 3) :
  id == 19 ? (let leap = ((a % 4 == 0 && a % 100 != 0) || (a % 400 == 0)) ? 1 : 0 in (365 + leap + (b > 0 ? b : 0)) * 86400) :
  id == 20 ? (let fits = (a >= 0 && b >= 0 && b <= 4096 - a) ? 1 : 0 in let rem = (4096 - a) - b in let rm = rem < 0 ? 0 : rem in fits == 1 ? rm : (0 - 1)) :
  id == 21 ? (let hv = (b >= 48 && b <= 57) ? (b - 48) : ((b >= 65 && b <= 70) ? (b - 55) : ((b >= 97 && b <= 102) ? (b - 87) : (0 - 1))) in let w = 16 + (a > 0 ? a : 0) * 10 in hv >= 0 ? (w * 16 + hv) : (0 - 1)) :
  id == 22 ? ((a >= 0 && a <= 255 && b >= 1 && b <= 65535) ? (a * 65536 + b) : 0) :
  id == 23 ? (let w = 8 + (((a > 0 ? a : 0) + 3) / 4) in w <= b ? w : (0 - 3)) :
  id == 24 ? ((a >= 0 && a < 64) ? ((a + 1) * 1000 + clamp_i64(b, 0, 128)) : 0) :
  id == 25 ? (let w = 64 + (((a > 0 ? a : 0) + 3) / 4) in (b == 1 || b == 2) ? w : 1002) :
  id == 26 ? (let w = 32 + (a > 0 ? a : 0) * 10 in w <= b ? w : (0 - 2)) :
  id == 27 ? (let cl = clamp_i64(a, 0, 1024) in b != 0 ? ((cl * 4 + 2) / 3) : (((cl + 2) / 3) * 4)) :
  id == 28 ? (let ok = (a >= 0 && a <= 1114111 && (a < 55296 || a > 57343)) ? 1 : 0 in ok == 1 ? (6 + (b > 0 ? b : 0)) : (0 - 2)) :
  id == 29 ? (let padded = (((a > 0 ? a : 0) + 72) / 64) * 64 in padded / 64 + (b > 0 ? b : 0)) :
  id == 30 ? (let fs = 128 - (a > 0 ? a : 0) in let fs2 = fs < 0 ? 0 : fs in let req = b > 0 ? b : 0 in let adm = req < fs2 ? req : fs2 in adm * 12 + (1536 - fs2 * 12)) : 0;

effect(mmap)
fn arena_id_num(b:int, off:int, n:int) -> int =
  (let l0 = lit_id_0(b, 2048) in (l0 != 999999999 && n == 22 && cmp_buf_eq(b, off, 2048, 22) == 1) ? 1 : ((let l1 = lit_id_1(b, 2048) in (l1 != 999999999 && n == 18 && cmp_buf_eq(b, off, 2048, 18) == 1) ? 2 : ((let l2 = lit_id_2(b, 2048) in (l2 != 999999999 && n == 23 && cmp_buf_eq(b, off, 2048, 23) == 1) ? 3 : ((let l3 = lit_id_3(b, 2048) in (l3 != 999999999 && n == 23 && cmp_buf_eq(b, off, 2048, 23) == 1) ? 4 : ((let l4 = lit_id_4(b, 2048) in (l4 != 999999999 && n == 23 && cmp_buf_eq(b, off, 2048, 23) == 1) ? 5 : ((let l5 = lit_id_5(b, 2048) in (l5 != 999999999 && n == 23 && cmp_buf_eq(b, off, 2048, 23) == 1) ? 6 : ((let l6 = lit_id_6(b, 2048) in (l6 != 999999999 && n == 19 && cmp_buf_eq(b, off, 2048, 19) == 1) ? 7 : ((let l7 = lit_id_7(b, 2048) in (l7 != 999999999 && n == 23 && cmp_buf_eq(b, off, 2048, 23) == 1) ? 8 : ((let l8 = lit_id_8(b, 2048) in (l8 != 999999999 && n == 20 && cmp_buf_eq(b, off, 2048, 20) == 1) ? 9 : ((let l9 = lit_id_9(b, 2048) in (l9 != 999999999 && n == 21 && cmp_buf_eq(b, off, 2048, 21) == 1) ? 10 : ((let l10 = lit_id_10(b, 2048) in (l10 != 999999999 && n == 23 && cmp_buf_eq(b, off, 2048, 23) == 1) ? 11 : ((let l11 = lit_id_11(b, 2048) in (l11 != 999999999 && n == 23 && cmp_buf_eq(b, off, 2048, 23) == 1) ? 12 : ((let l12 = lit_id_12(b, 2048) in (l12 != 999999999 && n == 21 && cmp_buf_eq(b, off, 2048, 21) == 1) ? 13 : ((let l13 = lit_id_13(b, 2048) in (l13 != 999999999 && n == 19 && cmp_buf_eq(b, off, 2048, 19) == 1) ? 14 : ((let l14 = lit_id_14(b, 2048) in (l14 != 999999999 && n == 20 && cmp_buf_eq(b, off, 2048, 20) == 1) ? 15 : ((let l15 = lit_id_15(b, 2048) in (l15 != 999999999 && n == 22 && cmp_buf_eq(b, off, 2048, 22) == 1) ? 16 : ((let l16 = lit_id_16(b, 2048) in (l16 != 999999999 && n == 21 && cmp_buf_eq(b, off, 2048, 21) == 1) ? 17 : ((let l17 = lit_id_17(b, 2048) in (l17 != 999999999 && n == 20 && cmp_buf_eq(b, off, 2048, 20) == 1) ? 18 : ((let l18 = lit_id_18(b, 2048) in (l18 != 999999999 && n == 21 && cmp_buf_eq(b, off, 2048, 21) == 1) ? 19 : ((let l19 = lit_id_19(b, 2048) in (l19 != 999999999 && n == 20 && cmp_buf_eq(b, off, 2048, 20) == 1) ? 20 : ((let l20 = lit_id_20(b, 2048) in (l20 != 999999999 && n == 17 && cmp_buf_eq(b, off, 2048, 17) == 1) ? 21 : ((let l21 = lit_id_21(b, 2048) in (l21 != 999999999 && n == 21 && cmp_buf_eq(b, off, 2048, 21) == 1) ? 22 : ((let l22 = lit_id_22(b, 2048) in (l22 != 999999999 && n == 19 && cmp_buf_eq(b, off, 2048, 19) == 1) ? 23 : ((let l23 = lit_id_23(b, 2048) in (l23 != 999999999 && n == 21 && cmp_buf_eq(b, off, 2048, 21) == 1) ? 24 : ((let l24 = lit_id_24(b, 2048) in (l24 != 999999999 && n == 17 && cmp_buf_eq(b, off, 2048, 17) == 1) ? 25 : ((let l25 = lit_id_25(b, 2048) in (l25 != 999999999 && n == 17 && cmp_buf_eq(b, off, 2048, 17) == 1) ? 26 : ((let l26 = lit_id_26(b, 2048) in (l26 != 999999999 && n == 16 && cmp_buf_eq(b, off, 2048, 16) == 1) ? 27 : ((let l27 = lit_id_27(b, 2048) in (l27 != 999999999 && n == 17 && cmp_buf_eq(b, off, 2048, 17) == 1) ? 28 : ((let l28 = lit_id_28(b, 2048) in (l28 != 999999999 && n == 20 && cmp_buf_eq(b, off, 2048, 20) == 1) ? 29 : ((let l29 = lit_id_29(b, 2048) in (l29 != 999999999 && n == 19 && cmp_buf_eq(b, off, 2048, 19) == 1) ? 30 : (0))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));

effect(mmap, write)
fn do_list(b:int) -> int =
  let lh = lit_list_hdr(b, 2048) in
  let w0 = lh != 999999999 ? sys_write(1, b + 2048, 60) : 0 in
  let li0 = w0 != 999999999 ? lit_id_0(b, 2048) : 0 in
  let wi0 = li0 != 999999999 ? sys_write(1, b + 2048, 22) : 0 in
  let ln0 = wi0 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn0 = ln0 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li1 = wn0 != 999999999 ? lit_id_1(b, 2048) : 0 in
  let wi1 = li1 != 999999999 ? sys_write(1, b + 2048, 18) : 0 in
  let ln1 = wi1 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn1 = ln1 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li2 = wn1 != 999999999 ? lit_id_2(b, 2048) : 0 in
  let wi2 = li2 != 999999999 ? sys_write(1, b + 2048, 23) : 0 in
  let ln2 = wi2 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn2 = ln2 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li3 = wn2 != 999999999 ? lit_id_3(b, 2048) : 0 in
  let wi3 = li3 != 999999999 ? sys_write(1, b + 2048, 23) : 0 in
  let ln3 = wi3 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn3 = ln3 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li4 = wn3 != 999999999 ? lit_id_4(b, 2048) : 0 in
  let wi4 = li4 != 999999999 ? sys_write(1, b + 2048, 23) : 0 in
  let ln4 = wi4 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn4 = ln4 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li5 = wn4 != 999999999 ? lit_id_5(b, 2048) : 0 in
  let wi5 = li5 != 999999999 ? sys_write(1, b + 2048, 23) : 0 in
  let ln5 = wi5 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn5 = ln5 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li6 = wn5 != 999999999 ? lit_id_6(b, 2048) : 0 in
  let wi6 = li6 != 999999999 ? sys_write(1, b + 2048, 19) : 0 in
  let ln6 = wi6 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn6 = ln6 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li7 = wn6 != 999999999 ? lit_id_7(b, 2048) : 0 in
  let wi7 = li7 != 999999999 ? sys_write(1, b + 2048, 23) : 0 in
  let ln7 = wi7 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn7 = ln7 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li8 = wn7 != 999999999 ? lit_id_8(b, 2048) : 0 in
  let wi8 = li8 != 999999999 ? sys_write(1, b + 2048, 20) : 0 in
  let ln8 = wi8 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn8 = ln8 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li9 = wn8 != 999999999 ? lit_id_9(b, 2048) : 0 in
  let wi9 = li9 != 999999999 ? sys_write(1, b + 2048, 21) : 0 in
  let ln9 = wi9 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn9 = ln9 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li10 = wn9 != 999999999 ? lit_id_10(b, 2048) : 0 in
  let wi10 = li10 != 999999999 ? sys_write(1, b + 2048, 23) : 0 in
  let ln10 = wi10 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn10 = ln10 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li11 = wn10 != 999999999 ? lit_id_11(b, 2048) : 0 in
  let wi11 = li11 != 999999999 ? sys_write(1, b + 2048, 23) : 0 in
  let ln11 = wi11 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn11 = ln11 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li12 = wn11 != 999999999 ? lit_id_12(b, 2048) : 0 in
  let wi12 = li12 != 999999999 ? sys_write(1, b + 2048, 21) : 0 in
  let ln12 = wi12 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn12 = ln12 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li13 = wn12 != 999999999 ? lit_id_13(b, 2048) : 0 in
  let wi13 = li13 != 999999999 ? sys_write(1, b + 2048, 19) : 0 in
  let ln13 = wi13 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn13 = ln13 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li14 = wn13 != 999999999 ? lit_id_14(b, 2048) : 0 in
  let wi14 = li14 != 999999999 ? sys_write(1, b + 2048, 20) : 0 in
  let ln14 = wi14 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn14 = ln14 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li15 = wn14 != 999999999 ? lit_id_15(b, 2048) : 0 in
  let wi15 = li15 != 999999999 ? sys_write(1, b + 2048, 22) : 0 in
  let ln15 = wi15 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn15 = ln15 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li16 = wn15 != 999999999 ? lit_id_16(b, 2048) : 0 in
  let wi16 = li16 != 999999999 ? sys_write(1, b + 2048, 21) : 0 in
  let ln16 = wi16 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn16 = ln16 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li17 = wn16 != 999999999 ? lit_id_17(b, 2048) : 0 in
  let wi17 = li17 != 999999999 ? sys_write(1, b + 2048, 20) : 0 in
  let ln17 = wi17 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn17 = ln17 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li18 = wn17 != 999999999 ? lit_id_18(b, 2048) : 0 in
  let wi18 = li18 != 999999999 ? sys_write(1, b + 2048, 21) : 0 in
  let ln18 = wi18 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn18 = ln18 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li19 = wn18 != 999999999 ? lit_id_19(b, 2048) : 0 in
  let wi19 = li19 != 999999999 ? sys_write(1, b + 2048, 20) : 0 in
  let ln19 = wi19 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn19 = ln19 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li20 = wn19 != 999999999 ? lit_id_20(b, 2048) : 0 in
  let wi20 = li20 != 999999999 ? sys_write(1, b + 2048, 17) : 0 in
  let ln20 = wi20 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn20 = ln20 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li21 = wn20 != 999999999 ? lit_id_21(b, 2048) : 0 in
  let wi21 = li21 != 999999999 ? sys_write(1, b + 2048, 21) : 0 in
  let ln21 = wi21 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn21 = ln21 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li22 = wn21 != 999999999 ? lit_id_22(b, 2048) : 0 in
  let wi22 = li22 != 999999999 ? sys_write(1, b + 2048, 19) : 0 in
  let ln22 = wi22 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn22 = ln22 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li23 = wn22 != 999999999 ? lit_id_23(b, 2048) : 0 in
  let wi23 = li23 != 999999999 ? sys_write(1, b + 2048, 21) : 0 in
  let ln23 = wi23 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn23 = ln23 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li24 = wn23 != 999999999 ? lit_id_24(b, 2048) : 0 in
  let wi24 = li24 != 999999999 ? sys_write(1, b + 2048, 17) : 0 in
  let ln24 = wi24 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn24 = ln24 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li25 = wn24 != 999999999 ? lit_id_25(b, 2048) : 0 in
  let wi25 = li25 != 999999999 ? sys_write(1, b + 2048, 17) : 0 in
  let ln25 = wi25 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn25 = ln25 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li26 = wn25 != 999999999 ? lit_id_26(b, 2048) : 0 in
  let wi26 = li26 != 999999999 ? sys_write(1, b + 2048, 16) : 0 in
  let ln26 = wi26 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn26 = ln26 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li27 = wn26 != 999999999 ? lit_id_27(b, 2048) : 0 in
  let wi27 = li27 != 999999999 ? sys_write(1, b + 2048, 17) : 0 in
  let ln27 = wi27 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn27 = ln27 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li28 = wn27 != 999999999 ? lit_id_28(b, 2048) : 0 in
  let wi28 = li28 != 999999999 ? sys_write(1, b + 2048, 20) : 0 in
  let ln28 = wi28 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn28 = ln28 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  let li29 = wn28 != 999999999 ? lit_id_29(b, 2048) : 0 in
  let wi29 = li29 != 999999999 ? sys_write(1, b + 2048, 19) : 0 in
  let ln29 = wi29 != 999999999 ? lit_nl(b, 2048) : 0 in
  let wn29 = ln29 != 999999999 ? sys_write(1, b + 2048, 1) : 0 in
  wn29 != 999999999 ? 0 : 0;

effect(mmap, write)
fn do_selftest(b:int) -> int =
  (eval_id(1, 82, 35) != 147 || eval_id(5, 5000, 1850) != 3150 ||
   eval_id(6, 12345, 67890) != 1807456 || eval_id(13, 2, 14) != 100142 ||
   eval_id(16, 450, 7) != 300 || eval_id(22, 192, 443) != 12583355 ||
   eval_id(30, 90, 12) != 1224) ? 1 : (
    let l = lit_st_ok(b, 2048) in
    let w = l != 999999999 ? sys_write(1, b + 2048, 40) : 0 in
    w != 999999999 ? 0 : 0
  );

effect(mmap)
fn bench_inner(b:int, t:int) -> int =
  let i = rd64(b, 2560) in
  let v = eval_id(t + 1, 100 + (i & 31), 20 + (t & 7)) in
  let z = wr64(b, 2568, rd64(b, 2568) ^ v) in
  z != 999999999 ? b : b;

effect(mmap)
fn bench_outer(b:int, i:int) -> int =
  let z = wr64(b, 2560, i) in
  z != 999999999 ? iterate(bench_inner, 30, b) : b;

effect(mmap, write, clock_gettime)
fn do_bench(b:int, has_arg:int) -> int =
  let ok = has_arg == 0 ? wr64(b, 2576, 10000) : (
    let b1 = copy_argv_z(b, 2, 512, 63) in
    let nl = c_len(b1, 512, 63) in
    parse_i64_buf(b1, 512, nl, 2576)
  ) in
  let iters = ok == 1 ? rd64(b, 2576) : 0 in
  (ok != 1 || iters <= 0 || iters > 1000000) ? (
    let l = lit_err_bi(b, 2048) in
    let w = l != 999999999 ? sys_write(2, b + 2048, 16) : 0 in
    w != 999999999 ? 3 : 3
  ) : (
    let t0 = sys_clock_gettime(1, b + 2600) in
    let s0 = t0 != 999999999 ? rd64(b, 2600) : 0 in
    let n0 = t0 != 999999999 ? rd64(b, 2608) : 0 in
    let z = wr64(b, 2568, 0) in
    let b2 = z != 999999999 ? iterate(bench_outer, iters, b) : b in
    let t1 = sys_clock_gettime(1, b2 + 2600) in
    let s1 = t1 != 999999999 ? rd64(b2, 2600) : 0 in
    let n1 = t1 != 999999999 ? rd64(b2, 2608) : 0 in
    let raw = (s1 - s0) * 1000000000 + (n1 - n0) in
    let ns = raw < 0 ? 0 : raw in
    let acc = rd64(b2, 2568) in
    let l1 = lit_b_h(b2, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b2 + 2048, 21) : 0 in
    let u1 = w1 != 999999999 ? put_u64(1, b2, iters) : 0 in
    let l2 = u1 != 999999999 ? lit_b_o(b2, 2048) : 0 in let w2 = l2 != 999999999 ? sys_write(1, b2 + 2048, 5) : 0 in
    let u2 = w2 != 999999999 ? put_u64(1, b2, iters * 30) : 0 in
    let l3 = u2 != 999999999 ? lit_b_n(b2, 2048) : 0 in let w3 = l3 != 999999999 ? sys_write(1, b2 + 2048, 4) : 0 in
    let u3 = w3 != 999999999 ? put_u64(1, b2, ns) : 0 in
    let l4 = u3 != 999999999 ? lit_b_c(b2, 2048) : 0 in let w4 = l4 != 999999999 ? sys_write(1, b2 + 2048, 10) : 0 in
    let u4 = w4 != 999999999 ? put_i64(1, b2, acc) : 0 in
    let ln = u4 != 999999999 ? lit_nl(b2, 2048) : 0 in let wn = ln != 999999999 ? sys_write(1, b2 + 2048, 1) : 0 in
    wn != 999999999 ? 0 : 0
  );

effect(mmap)
fn tsv_find_nl_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let pos = rd64(b, 1816) in
    let sz = rd64(b, 1824) in
    (pos + i >= sz || buf_byte(b, 8192 + pos + i) == 10 || buf_byte(b, 8192 + pos + i) == 13) ? (
      let z = wr64(b, 1800, 1) + wr64(b, 1808, pos + i) in z != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn tsv_skip_eol_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let pos = rd64(b, 1816) in
    let sz = rd64(b, 1824) in
    (pos + i >= sz || (buf_byte(b, 8192 + pos + i) != 10 && buf_byte(b, 8192 + pos + i) != 13)) ? (
      let z = wr64(b, 1800, 1) + wr64(b, 1808, pos + i) in z != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn tsv_split_step(b:int, i:int) -> int =
  let lo = rd64(b, 2632) in
  let c = buf_byte(b, 8192 + lo + i) in
  c != 9 ? b : (
    let ci = rd64(b, 2640) in
    ci < 5 ? (
      let z = buf_set_byte(b, 8192 + lo + i, 0) + wr64(b, 2648 + ci * 8, 8192 + lo + i + 1) + wr64(b, 2640, ci + 1) in
      z != 999999999 ? b : b
    ) : b
  );

effect(mmap, write)
fn tsv_row_step(b:int, idx:int) -> int =
  let pos = rd64(b, 2616) in
  let sz = rd64(b, 2624) in
  (rd64(b, 2688) != 0 || pos >= sz) ? b : (
    let z0 = wr64(b, 1800, 0) + wr64(b, 1808, sz) + wr64(b, 1816, pos) + wr64(b, 1824, sz) in
    let b1 = z0 != 999999999 ? iterate(tsv_find_nl_step, sz - pos + 1, b) : b in
    let nl = rd64(b1, 1808) in
    let z1 = wr64(b1, 1800, 0) + wr64(b1, 1808, sz) + wr64(b1, 1816, nl) + wr64(b1, 1824, sz) in
    let b2 = z1 != 999999999 ? iterate(tsv_skip_eol_step, sz - nl + 1, b1) : b1 in
    let nxt = rd64(b2, 1808) in
    let z2 = buf_set_byte(b2, 8192 + nl, 0) + wr64(b2, 2616, nxt) in
    let llen = nl - pos in
    (llen == 0 || buf_byte(b2, 8192 + pos) == 35) ? (z2 != 999999999 ? b2 : b2) : (
      let z3 = z2 != 999999999 ? (wr64(b2, 2632, pos) + wr64(b2, 2640, 1) + wr64(b2, 2648, 8192 + pos)) : 0 in
      let b3 = z3 != 999999999 ? iterate(tsv_split_step, llen, b2) : b2 in
      let ci = rd64(b3, 2640) in
      ci != 5 ? (let z = wr64(b3, 2688, 3) + wr64(b3, 2696, 1) in z != 999999999 ? b3 : b3) : (
        let c0 = rd64(b3, 2648) in
        let c2 = rd64(b3, 2664) in
        let c3 = rd64(b3, 2672) in
        let c4 = rd64(b3, 2680) in
        let ok = (parse_i64_buf(b3, c2, c_len(b3, c2, 63), 2704) == 1 &&
                  parse_i64_buf(b3, c3, c_len(b3, c3, 63), 2712) == 1 &&
                  parse_i64_buf(b3, c4, c_len(b3, c4, 63), 2720) == 1) ? 1 : 0 in
        ok == 0 ? (let z = wr64(b3, 2688, 3) + wr64(b3, 2696, 2) in z != 999999999 ? b3 : b3) : (
          let c0l = c_len(b3, c0, 127) in
          let id = arena_id_num(b3, c0, c0l) in
          id == 0 ? (let z = wr64(b3, 2688, 3) + wr64(b3, 2696, 3) in z != 999999999 ? b3 : b3) : (
            let got = eval_id(id, rd64(b3, 2704), rd64(b3, 2712)) in
            let exp = rd64(b3, 2720) in
            let zt = wr64(b3, 2728, rd64(b3, 2728) + 1) in
            got == exp ? (let zp = zt != 999999999 ? wr64(b3, 2736, rd64(b3, 2736) + 1) : 0 in zp != 999999999 ? b3 : b3) : (
              let lm = zt != 999999999 ? lit_mism(b3, 2048) : 0 in
              let w0 = lm != 999999999 ? sys_write(2, b3 + 2048, 9) : 0 in
              let w1 = w0 != 999999999 ? sys_write(2, b3 + c0, c0l) : 0 in
              let ln = w1 != 999999999 ? lit_nl(b3, 2048) : 0 in
              let w2 = ln != 999999999 ? sys_write(2, b3 + 2048, 1) : 0 in
              let z = w2 != 999999999 ? (wr64(b3, 2688, 1) + wr64(b3, 2696, 9)) : 0 in
              z != 999999999 ? b3 : b3
            )
          )
        )
      )
    )
  );

effect(mmap, openat, read, close, write)
fn do_run_all(b:int, has_arg:int) -> int =
  let b1 = has_arg == 1 ? copy_argv_z(b, 2, 512, 400) : (let l = lit_def_tsv(b, 512) in let z = l != 999999999 ? wr64(b, 1808, 34) : 0 in z != 999999999 ? b : b) in
  let pl = rd64(b1, 1808) in
  let sz = read_file_nf(b1, 512, pl, 8192, 32768) in
  sz < 0 ? (let l = lit_err_tsv(b1, 2048) in let w = l != 999999999 ? sys_write(2, b1 + 2048, 13) : 0 in w != 999999999 ? 3 : 3) : (
    let z = wr64(b1, 2616, 0) + wr64(b1, 2624, sz) + wr64(b1, 2688, 0) + wr64(b1, 2696, 0) + wr64(b1, 2728, 0) + wr64(b1, 2736, 0) in
    let b2 = z != 999999999 ? iterate(tsv_row_step, 1024, b1) : b1 in
    let rc = rd64(b2, 2688) in
    let ek = rd64(b2, 2696) in
    rc != 0 ? (
      ek == 9 ? rc : (
        let le = ek == 1 ? lit_err_row(b2, 2048) : (ek == 2 ? lit_err_ti(b2, 2048) : lit_err_unk(b2, 2048)) in
        let ln = ek == 1 ? 16 : (ek == 2 ? 16 : 17) in
        let w = le != 999999999 ? sys_write(2, b2 + 2048, ln) : 0 in
        w != 999999999 ? rc : rc
      )
    ) : (
      let tot = rd64(b2, 2728) in
      let pas = rd64(b2, 2736) in
      tot == 0 ? (let l = lit_err_emp(b2, 2048) in let w = l != 999999999 ? sys_write(2, b2 + 2048, 14) : 0 in w != 999999999 ? 3 : 3) : (
        let l1 = lit_all_h(b2, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b2 + 2048, 30) : 0 in
        let u1 = w1 != 999999999 ? put_u64(1, b2, pas) : 0 in
        let ls = u1 != 999999999 ? lit_slash(b2, 2048) : 0 in let ws = ls != 999999999 ? sys_write(1, b2 + 2048, 1) : 0 in
        let u2 = ws != 999999999 ? put_u64(1, b2, tot) : 0 in
        let lt = u2 != 999999999 ? lit_all_t(b2, 2048) : 0 in let wt = lt != 999999999 ? sys_write(1, b2 + 2048, 17) : 0 in
        wt != 999999999 ? (pas == tot ? 0 : 1) : 1
      )
    )
  );

effect(mmap, openat, read, close, write, clock_gettime)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac < 2 ? (let l = lit_usage(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 85) : 0 in w != 999999999 ? 2 : 2) : (
    let b1 = copy_argv_z(b, 1, 256, 127) in
    let cl = rd64(b1, 1808) in
    let is_list = (
      (let l = lit_list(b1, 2048) in (l != 999999999 && cl == 6 && cmp_buf_eq(b1, 256, 2048, 6) == 1)) ||
      (let l = lit_help(b1, 2048) in (l != 999999999 && cl == 6 && cmp_buf_eq(b1, 256, 2048, 6) == 1)) ||
      (let l = lit_help2(b1, 2048) in (l != 999999999 && cl == 4 && cmp_buf_eq(b1, 256, 2048, 4) == 1))
    ) ? 1 : 0 in
    is_list == 1 ? do_list(b1) : (
      let lst = lit_selftest(b1, 2048) in
      (lst != 999999999 && cl == 10 && cmp_buf_eq(b1, 256, 2048, 10) == 1) ? do_selftest(b1) : (
        let lra = lit_runall(b1, 2048) in
        (lra != 999999999 && cl == 7 && cmp_buf_eq(b1, 256, 2048, 7) == 1) ? do_run_all(b1, ac >= 3 ? 1 : 0) : (
          let lbn = lit_bench(b1, 2048) in
          (lbn != 999999999 && cl == 5 && cmp_buf_eq(b1, 256, 2048, 5) == 1) ? do_bench(b1, ac >= 3 ? 1 : 0) : (
            ac == 4 ? (
              let b2 = copy_argv_z(b1, 2, 512, 63) in
              let b3 = copy_argv_z(b2, 3, 640, 63) in let l2 = c_len(b3, 512, 63) in let l3 = c_len(b3, 640, 63) in
              (parse_i64_buf(b3, 512, l2, 2704) == 0 || parse_i64_buf(b3, 640, l3, 2712) == 0) ? (
                let le = lit_err_int(b3, 2048) in let w = le != 999999999 ? sys_write(2, b3 + 2048, 16) : 0 in w != 999999999 ? 3 : 3
              ) : (
                let id = arena_id_num(b3, 256, cl) in
                id == 0 ? (
                  let le = lit_err_unk(b3, 2048) in let w = le != 999999999 ? sys_write(2, b3 + 2048, 17) : 0 in w != 999999999 ? 3 : 3
                ) : (
                  let w = put_i64(1, b3, eval_id(id, rd64(b3, 2704), rd64(b3, 2712))) in
                  let ln = w != 999999999 ? lit_nl(b3, 2048) : 0 in
                  let wn = ln != 999999999 ? sys_write(1, b3 + 2048, 1) : 0 in
                  wn != 999999999 ? 0 : 0
                )
              )
            ) : (
              let le = lit_err_cmd(b1, 2048) in let w = le != 999999999 ? sys_write(2, b1 + 2048, 16) : 0 in w != 999999999 ? 3 : 3
            )
          )
        )
      )
    )
  );
