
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
  n <= 0 ? 0 : (let b1 = iterate(copy_bytes_step, n, b) + (z & 0) in 0 + (b1 & 0));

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
  z != 999999999 ? iterate(copy_argv_step, maxn, b) : b;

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
fn fmt_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let v = rd64(b, 1864) in
    let d = v % 10 in
    let nv = v / 10 in
    let n = rd64(b, 1872) in
    let z = buf_set_byte(b, 1920 + n, 48 + d) + wr64(b, 1864, nv) + wr64(b, 1872, n + 1) in
    nv == 0 ? (let z2 = wr64(b, 1800, 1) + (z & 0) in b + (z2 & 0)) : (b + (z & 0))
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

effect(mmap, write)
fn put_i64(fd:int, b:int, v:int) -> int =
  v < 0 ? (
    let z = buf_set_byte(b, 1960, 45) in
    let w = sys_write(fd, b + 1960, 1) + (z & 0) in
    w != 999999999 ? put_u64(fd, b, 0 - v) : 0
  ) : put_u64(fd, b, v);

effect(mmap)
fn parse_i64_step(b:int, i:int) -> int =
  (rd64(b, 1800) != 0 || rd64(b, 1832) != 0) ? b : (
    let c = buf_byte(b, rd64(b, 1816) + i) in
    (c < 48 || c > 57) ? (let z = wr64(b, 1832, 1) in b + (z & 0)) : (
      let v = rd64(b, 1808) in
      let nv = v * 10 + (c - 48) in
      nv < v ? (let z = wr64(b, 1832, 1) in b + (z & 0)) : (
        let z = wr64(b, 1808, nv) in b + (z & 0)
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
      let b1 = iterate(parse_i64_step, ln, b) + (z & 0) in
      rd64(b1, 1832) != 0 ? 0 : (
        let v = rd64(b1, 1808) in
        let sv = neg == 1 ? (0 - v) : v in
        let zw = wr64(b1, out_off, sv) in
        1 + (zw & 0)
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
      (l == 1 && r == 1) ? (let z = wr64(b, 1800, 1) in b + (z & 0)) : b
    ) : b
  );

effect(mmap)
fn has_dotdot(b:int, off:int, n:int) -> int =
  n <= 0 ? 1 : (
    let z = wr64(b, 1800, 0) + wr64(b, 1816, off) + wr64(b, 1824, n) in
    let b1 = iterate(dotdot_step, n, b) + (z & 0) in
    rd64(b1, 1800)
  );

effect(mmap, read)
fn read_loop_step(b:int, i:int) -> int =
  let done = rd64(b, 1848) in
  let tot = rd64(b, 1840) in
  let cap = rd64(b, 1856) in
  done != 0 ? b : (
    tot + 1 >= cap ? (let z = wr64(b, 1848, 2) in b + (z & 0)) : (
      let fd = rd64(b, 1832) in
      let dst = rd64(b, 1864) in
      let r = sys_read(fd, b + dst + tot, cap - 1 - tot) in
      r < 0 ? (let z = wr64(b, 1848, 2) in b + (z & 0)) : (
        r == 0 ? (let z = wr64(b, 1848, 1) in b + (z & 0)) : (
          let z = wr64(b, 1840, tot + r) in b + (z & 0)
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
      let b1 = iterate(read_loop_step, 128, b) + (z & 0) in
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
  let z1 = buf_set_byte(b, off + 1, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 108) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 105) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 115) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 116) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 0) + (z5 & 0) in
  6 + (z6 & 0);

effect(mmap)
fn lit_help(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = buf_set_byte(b, off + 1, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 104) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 108) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 112) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 0) + (z5 & 0) in
  6 + (z6 & 0);

effect(mmap)
fn lit_help2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 104) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 108) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 112) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 0) + (z3 & 0) in
  4 + (z4 & 0);

effect(mmap)
fn lit_selftest(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 45) in
  let z1 = buf_set_byte(b, off + 1, 45) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 108) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 102) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 116) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 115) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 0) + (z9 & 0) in
  10 + (z10 & 0);

effect(mmap)
fn lit_runall(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 114) in
  let z1 = buf_set_byte(b, off + 1, 117) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 110) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 45) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 97) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 108) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 108) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 0) + (z6 & 0) in
  7 + (z7 & 0);

effect(mmap)
fn lit_bench(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 98) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 110) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 99) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 104) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 0) + (z4 & 0) in
  5 + (z5 & 0);

effect(mmap)
fn lit_def_tsv(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 98) in
  let z1 = buf_set_byte(b, off + 1, 101) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 110) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 99) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 104) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 109) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 97) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 114) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 107) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 115) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 47) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 103) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 101) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 110) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 116) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 105) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 99) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 45) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 97) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 114) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 101) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 110) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 97) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 47) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 116) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 97) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 115) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 107) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 115) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 46) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 116) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 115) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 118) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 0) + (z33 & 0) in
  34 + (z34 & 0);

effect(mmap)
fn lit_usage(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 85) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 65) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 71) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 69) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 58) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 32) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 45) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 45) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 108) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 105) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 115) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 116) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 32) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 124) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 32) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 45) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 45) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 115) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 101) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 108) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 102) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 116) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 101) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 115) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 116) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 32) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 124) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 32) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 114) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 117) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 110) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 45) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 97) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 108) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 108) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 32) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 91) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 116) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 97) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 115) + (z39 & 0) in
  let z41 = buf_set_byte(b, off + 41, 107) + (z40 & 0) in
  let z42 = buf_set_byte(b, off + 42, 115) + (z41 & 0) in
  let z43 = buf_set_byte(b, off + 43, 46) + (z42 & 0) in
  let z44 = buf_set_byte(b, off + 44, 116) + (z43 & 0) in
  let z45 = buf_set_byte(b, off + 45, 115) + (z44 & 0) in
  let z46 = buf_set_byte(b, off + 46, 118) + (z45 & 0) in
  let z47 = buf_set_byte(b, off + 47, 93) + (z46 & 0) in
  let z48 = buf_set_byte(b, off + 48, 32) + (z47 & 0) in
  let z49 = buf_set_byte(b, off + 49, 124) + (z48 & 0) in
  let z50 = buf_set_byte(b, off + 50, 32) + (z49 & 0) in
  let z51 = buf_set_byte(b, off + 51, 98) + (z50 & 0) in
  let z52 = buf_set_byte(b, off + 52, 101) + (z51 & 0) in
  let z53 = buf_set_byte(b, off + 53, 110) + (z52 & 0) in
  let z54 = buf_set_byte(b, off + 54, 99) + (z53 & 0) in
  let z55 = buf_set_byte(b, off + 55, 104) + (z54 & 0) in
  let z56 = buf_set_byte(b, off + 56, 32) + (z55 & 0) in
  let z57 = buf_set_byte(b, off + 57, 91) + (z56 & 0) in
  let z58 = buf_set_byte(b, off + 58, 105) + (z57 & 0) in
  let z59 = buf_set_byte(b, off + 59, 116) + (z58 & 0) in
  let z60 = buf_set_byte(b, off + 60, 101) + (z59 & 0) in
  let z61 = buf_set_byte(b, off + 61, 114) + (z60 & 0) in
  let z62 = buf_set_byte(b, off + 62, 115) + (z61 & 0) in
  let z63 = buf_set_byte(b, off + 63, 93) + (z62 & 0) in
  let z64 = buf_set_byte(b, off + 64, 32) + (z63 & 0) in
  let z65 = buf_set_byte(b, off + 65, 124) + (z64 & 0) in
  let z66 = buf_set_byte(b, off + 66, 32) + (z65 & 0) in
  let z67 = buf_set_byte(b, off + 67, 60) + (z66 & 0) in
  let z68 = buf_set_byte(b, off + 68, 116) + (z67 & 0) in
  let z69 = buf_set_byte(b, off + 69, 97) + (z68 & 0) in
  let z70 = buf_set_byte(b, off + 70, 115) + (z69 & 0) in
  let z71 = buf_set_byte(b, off + 71, 107) + (z70 & 0) in
  let z72 = buf_set_byte(b, off + 72, 95) + (z71 & 0) in
  let z73 = buf_set_byte(b, off + 73, 105) + (z72 & 0) in
  let z74 = buf_set_byte(b, off + 74, 100) + (z73 & 0) in
  let z75 = buf_set_byte(b, off + 75, 62) + (z74 & 0) in
  let z76 = buf_set_byte(b, off + 76, 32) + (z75 & 0) in
  let z77 = buf_set_byte(b, off + 77, 60) + (z76 & 0) in
  let z78 = buf_set_byte(b, off + 78, 97) + (z77 & 0) in
  let z79 = buf_set_byte(b, off + 79, 62) + (z78 & 0) in
  let z80 = buf_set_byte(b, off + 80, 32) + (z79 & 0) in
  let z81 = buf_set_byte(b, off + 81, 60) + (z80 & 0) in
  let z82 = buf_set_byte(b, off + 82, 98) + (z81 & 0) in
  let z83 = buf_set_byte(b, off + 83, 62) + (z82 & 0) in
  let z84 = buf_set_byte(b, off + 84, 10) + (z83 & 0) in
  let z85 = buf_set_byte(b, off + 85, 0) + (z84 & 0) in
  85 + (z85 & 0);

effect(mmap)
fn lit_list_hdr(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 103) in
  let z1 = buf_set_byte(b, off + 1, 115) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 97) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 103) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 110) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 105) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 99) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 114) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 101) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 110) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 97) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 32) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 116) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 97) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 115) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 107) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 115) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 61) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 51) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 48) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 32) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 122) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 101) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 114) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 111) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 95) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 108) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 105) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 98) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 99) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 61) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 116) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 114) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 117) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 101) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 32) + (z39 & 0) in
  let z41 = buf_set_byte(b, off + 41, 111) + (z40 & 0) in
  let z42 = buf_set_byte(b, off + 42, 95) + (z41 & 0) in
  let z43 = buf_set_byte(b, off + 43, 110) + (z42 & 0) in
  let z44 = buf_set_byte(b, off + 44, 111) + (z43 & 0) in
  let z45 = buf_set_byte(b, off + 45, 102) + (z44 & 0) in
  let z46 = buf_set_byte(b, off + 46, 111) + (z45 & 0) in
  let z47 = buf_set_byte(b, off + 47, 108) + (z46 & 0) in
  let z48 = buf_set_byte(b, off + 48, 108) + (z47 & 0) in
  let z49 = buf_set_byte(b, off + 49, 111) + (z48 & 0) in
  let z50 = buf_set_byte(b, off + 50, 119) + (z49 & 0) in
  let z51 = buf_set_byte(b, off + 51, 61) + (z50 & 0) in
  let z52 = buf_set_byte(b, off + 52, 48) + (z51 & 0) in
  let z53 = buf_set_byte(b, off + 53, 52) + (z52 & 0) in
  let z54 = buf_set_byte(b, off + 54, 48) + (z53 & 0) in
  let z55 = buf_set_byte(b, off + 55, 48) + (z54 & 0) in
  let z56 = buf_set_byte(b, off + 56, 48) + (z55 & 0) in
  let z57 = buf_set_byte(b, off + 57, 48) + (z56 & 0) in
  let z58 = buf_set_byte(b, off + 58, 48) + (z57 & 0) in
  let z59 = buf_set_byte(b, off + 59, 10) + (z58 & 0) in
  let z60 = buf_set_byte(b, off + 60, 0) + (z59 & 0) in
  60 + (z60 & 0);

effect(mmap)
fn lit_st_ok(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 71) in
  let z1 = buf_set_byte(b, off + 1, 83) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 65) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 71) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 69) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 78) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 84) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 73) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 67) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 65) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 82) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 69) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 78) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 65) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 95) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 83) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 69) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 76) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 70) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 84) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 69) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 83) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 84) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 95) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 80) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 65) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 83) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 83) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 32) + (z29 & 0) in
  let z31 = buf_set_byte(b, off + 31, 116) + (z30 & 0) in
  let z32 = buf_set_byte(b, off + 32, 97) + (z31 & 0) in
  let z33 = buf_set_byte(b, off + 33, 115) + (z32 & 0) in
  let z34 = buf_set_byte(b, off + 34, 107) + (z33 & 0) in
  let z35 = buf_set_byte(b, off + 35, 115) + (z34 & 0) in
  let z36 = buf_set_byte(b, off + 36, 61) + (z35 & 0) in
  let z37 = buf_set_byte(b, off + 37, 51) + (z36 & 0) in
  let z38 = buf_set_byte(b, off + 38, 48) + (z37 & 0) in
  let z39 = buf_set_byte(b, off + 39, 10) + (z38 & 0) in
  let z40 = buf_set_byte(b, off + 40, 0) + (z39 & 0) in
  40 + (z40 & 0);

effect(mmap)
fn lit_err_int(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = buf_set_byte(b, off + 1, 82) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 82) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 73) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 86) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 65) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 76) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 73) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 68) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 73) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 78) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 84) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 10) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 0) + (z15 & 0) in
  16 + (z16 & 0);

effect(mmap)
fn lit_err_unk(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = buf_set_byte(b, off + 1, 82) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 82) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 85) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 75) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 78) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 79) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 87) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 78) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 84) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 65) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 83) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 75) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 10) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 0) + (z16 & 0) in
  17 + (z17 & 0);

effect(mmap)
fn lit_err_cmd(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = buf_set_byte(b, off + 1, 82) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 82) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 85) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 78) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 75) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 78) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 79) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 87) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 78) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 67) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 77) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 68) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 10) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 0) + (z15 & 0) in
  16 + (z16 & 0);

effect(mmap)
fn lit_err_tsv(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = buf_set_byte(b, off + 1, 82) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 82) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 79) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 80) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 69) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 78) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 84) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 83) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 86) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 10) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 0) + (z12 & 0) in
  13 + (z13 & 0);

effect(mmap)
fn lit_err_row(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = buf_set_byte(b, off + 1, 82) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 82) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 66) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 65) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 68) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 84) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 83) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 86) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 82) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 79) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 87) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 10) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 0) + (z15 & 0) in
  16 + (z16 & 0);

effect(mmap)
fn lit_err_ti(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = buf_set_byte(b, off + 1, 82) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 82) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 66) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 65) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 68) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 84) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 83) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 86) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 73) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 78) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 84) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 10) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 0) + (z15 & 0) in
  16 + (z16 & 0);

effect(mmap)
fn lit_err_emp(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = buf_set_byte(b, off + 1, 82) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 82) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 69) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 77) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 80) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 84) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 89) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 84) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 83) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 86) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 10) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 0) + (z13 & 0) in
  14 + (z14 & 0);

effect(mmap)
fn lit_err_bi(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 69) in
  let z1 = buf_set_byte(b, off + 1, 82) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 82) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 95) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 66) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 69) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 78) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 67) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 72) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 73) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 84) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 69) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 82) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 83) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 10) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 0) + (z15 & 0) in
  16 + (z16 & 0);

effect(mmap)
fn lit_mism(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 77) in
  let z1 = buf_set_byte(b, off + 1, 73) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 83) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 77) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 65) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 84) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 67) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 72) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 32) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 0) + (z8 & 0) in
  9 + (z9 & 0);

effect(mmap)
fn lit_all_h(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 65) in
  let z1 = buf_set_byte(b, off + 1, 71) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 69) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 78) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 84) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 73) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 67) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 65) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 82) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 69) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 78) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 65) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 95) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 65) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 76) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 76) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 95) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 80) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 65) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 83) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 83) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 32) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 112) + (z22 & 0) in
  let z24 = buf_set_byte(b, off + 24, 97) + (z23 & 0) in
  let z25 = buf_set_byte(b, off + 25, 115) + (z24 & 0) in
  let z26 = buf_set_byte(b, off + 26, 115) + (z25 & 0) in
  let z27 = buf_set_byte(b, off + 27, 101) + (z26 & 0) in
  let z28 = buf_set_byte(b, off + 28, 100) + (z27 & 0) in
  let z29 = buf_set_byte(b, off + 29, 61) + (z28 & 0) in
  let z30 = buf_set_byte(b, off + 30, 0) + (z29 & 0) in
  30 + (z30 & 0);

effect(mmap)
fn lit_slash(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 47) in
  let z1 = buf_set_byte(b, off + 1, 0) + (z0 & 0) in
  1 + (z1 & 0);

effect(mmap)
fn lit_all_t(b:int, off:int) -> int =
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
  let z12 = buf_set_byte(b, off + 12, 116) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 114) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 117) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 10) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 0) + (z16 & 0) in
  17 + (z17 & 0);

effect(mmap)
fn lit_b_h(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 65) in
  let z1 = buf_set_byte(b, off + 1, 82) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 69) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 78) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 65) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 66) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 69) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 78) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 67) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 72) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 79) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 75) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 32) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 105) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 116) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 101) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 114) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 115) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 61) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 0) + (z20 & 0) in
  21 + (z21 & 0);

effect(mmap)
fn lit_b_o(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = buf_set_byte(b, off + 1, 111) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 112) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 61) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 0) + (z4 & 0) in
  5 + (z5 & 0);

effect(mmap)
fn lit_b_n(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = buf_set_byte(b, off + 1, 110) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 115) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 61) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 0) + (z3 & 0) in
  4 + (z4 & 0);

effect(mmap)
fn lit_b_c(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 32) in
  let z1 = buf_set_byte(b, off + 1, 99) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 104) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 101) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 99) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 107) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 117) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 109) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 61) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 0) + (z9 & 0) in
  10 + (z10 & 0);

effect(mmap)
fn lit_nl(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 10) in
  let z1 = buf_set_byte(b, off + 1, 0) + (z0 & 0) in
  1 + (z1 & 0);

effect(mmap)
fn lit_id_0(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 49) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 109) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 121) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 118) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 112) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 110) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 104) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 110) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 100) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 111) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 102) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 102) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 95) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 115) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 99) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 111) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 114) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 101) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 0) + (z21 & 0) in
  22 + (z22 & 0);

effect(mmap)
fn lit_id_1(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 50) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 109) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 121) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 118) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 112) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 110) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 109) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 116) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 117) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 95) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 99) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 108) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 97) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 109) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 112) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 0) + (z17 & 0) in
  18 + (z18 & 0);

effect(mmap)
fn lit_id_2(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 51) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 103) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 114) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 110) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 99) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 104) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 116) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 95) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 101) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 115) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 99) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 114) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 111) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 119) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 95) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 102) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 101) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 101) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 0) + (z22 & 0) in
  23 + (z23 & 0);

effect(mmap)
fn lit_id_3(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 52) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 103) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 114) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 110) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 99) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 104) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 116) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 95) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 114) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 105) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 115) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 107) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 95) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 115) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 99) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 111) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 114) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 101) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 0) + (z22 & 0) in
  23 + (z23 & 0);

effect(mmap)
fn lit_id_4(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 53) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 108) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 100) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 103) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 98) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 108) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 97) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 110) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 99) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 101) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 95) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 99) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 104) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 101) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 99) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 107) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 0) + (z22 & 0) in
  23 + (z23 & 0);

effect(mmap)
fn lit_id_5(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 54) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 108) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 100) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 103) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 99) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 104) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 99) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 107) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 115) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 117) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 109) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 95) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 112) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 97) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 105) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 114) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 0) + (z22 & 0) in
  23 + (z23 & 0);

effect(mmap)
fn lit_id_6(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 55) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 111) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 102) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 102) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 105) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 99) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 101) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 104) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 116) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 116) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 112) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 95) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 103) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 97) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 116) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 101) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 0) + (z18 & 0) in
  19 + (z19 & 0);

effect(mmap)
fn lit_id_7(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 56) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 111) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 102) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 102) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 105) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 99) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 101) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 114) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 101) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 116) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 114) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 121) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 95) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 98) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 97) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 99) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 107) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 111) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 102) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 102) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 0) + (z22 & 0) in
  23 + (z23 & 0);

effect(mmap)
fn lit_id_8(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 48) in
  let z1 = buf_set_byte(b, off + 1, 57) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 108) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 115) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 105) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 110) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 118) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 111) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 105) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 99) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 101) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 95) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 114) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 111) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 117) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 110) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 100) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 0) + (z19 & 0) in
  20 + (z20 & 0);

effect(mmap)
fn lit_id_9(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = buf_set_byte(b, off + 1, 48) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 112) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 111) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 108) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 105) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 99) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 121) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 113) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 117) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 111) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 116) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 97) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 95) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 103) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 117) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 97) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 114) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 100) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 0) + (z20 & 0) in
  21 + (z21 & 0);

effect(mmap)
fn lit_id_10(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = buf_set_byte(b, off + 1, 49) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 109) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 121) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 118) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 112) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 110) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 95) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 98) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 105) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 116) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 102) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 105) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 108) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 100) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 95) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 114) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 111) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 117) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 116) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 101) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 0) + (z22 & 0) in
  23 + (z23 & 0);

effect(mmap)
fn lit_id_11(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = buf_set_byte(b, off + 1, 50) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 108) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 116) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 115) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 104) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 107) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 114) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 98) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 97) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 99) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 95) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 113) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 117) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 111) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 114) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 117) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 109) + (z21 & 0) in
  let z23 = buf_set_byte(b, off + 23, 0) + (z22 & 0) in
  23 + (z23 & 0);

effect(mmap)
fn lit_id_12(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = buf_set_byte(b, off + 1, 51) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 116) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 110) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 100) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 114) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 116) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 57) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 52) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 95) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 114) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 97) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 110) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 103) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 101) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 0) + (z20 & 0) in
  21 + (z21 & 0);

effect(mmap)
fn lit_id_13(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = buf_set_byte(b, off + 1, 52) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 108) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 100) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 103) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 117) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 100) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 105) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 116) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 95) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 116) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 97) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 103) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 0) + (z18 & 0) in
  19 + (z19 & 0);

effect(mmap)
fn lit_id_14(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = buf_set_byte(b, off + 1, 53) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 111) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 102) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 102) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 105) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 99) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 101) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 103) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 114) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 99) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 95) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 103) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 97) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 116) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 101) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 0) + (z19 & 0) in
  20 + (z20 & 0);

effect(mmap)
fn lit_id_15(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = buf_set_byte(b, off + 1, 54) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 103) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 114) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 101) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 110) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 99) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 104) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 116) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 95) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 116) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 105) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 114) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 95) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 109) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 97) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 115) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 107) + (z20 & 0) in
  let z22 = buf_set_byte(b, off + 22, 0) + (z21 & 0) in
  22 + (z22 & 0);

effect(mmap)
fn lit_id_16(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = buf_set_byte(b, off + 1, 55) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 104) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 116) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 112) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 104) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 100) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 114) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 95) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 98) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 117) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 100) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 103) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 101) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 116) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 0) + (z20 & 0) in
  21 + (z21 & 0);

effect(mmap)
fn lit_id_17(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = buf_set_byte(b, off + 1, 56) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 100) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 110) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 115) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 112) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 97) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 99) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 107) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 101) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 116) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 95) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 98) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 117) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 100) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 103) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 101) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 116) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 0) + (z19 & 0) in
  20 + (z20 & 0);

effect(mmap)
fn lit_id_18(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 49) in
  let z1 = buf_set_byte(b, off + 1, 57) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 100) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 97) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 116) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 105) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 109) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 101) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 108) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 101) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 97) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 112) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 95) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 100) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 97) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 121) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 115) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 0) + (z20 & 0) in
  21 + (z21 & 0);

effect(mmap)
fn lit_id_19(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = buf_set_byte(b, off + 1, 48) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 114) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 97) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 103) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 115) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 108) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 105) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 99) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 101) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 95) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 102) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 105) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 116) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 0) + (z19 & 0) in
  20 + (z20 & 0);

effect(mmap)
fn lit_id_20(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = buf_set_byte(b, off + 1, 49) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 106) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 115) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 111) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 110) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 104) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 101) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 120) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 114) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 110) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 97) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 0) + (z16 & 0) in
  17 + (z17 & 0);

effect(mmap)
fn lit_id_21(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = buf_set_byte(b, off + 1, 50) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 110) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 101) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 116) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 101) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 110) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 100) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 112) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 111) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 105) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 110) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 116) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 95) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 99) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 104) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 101) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 99) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 107) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 0) + (z20 & 0) in
  21 + (z21 & 0);

effect(mmap)
fn lit_id_22(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = buf_set_byte(b, off + 1, 51) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 119) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 105) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 114) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 101) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 102) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 114) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 109) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 95) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 119) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 111) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 114) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 100) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 115) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 0) + (z18 & 0) in
  19 + (z19 & 0);

effect(mmap)
fn lit_id_23(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = buf_set_byte(b, off + 1, 52) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 104) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 116) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 112) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 114) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 111) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 117) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 116) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 101) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 95) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 98) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 97) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 99) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 107) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 108) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 111) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 103) + (z19 & 0) in
  let z21 = buf_set_byte(b, off + 21, 0) + (z20 & 0) in
  21 + (z21 & 0);

effect(mmap)
fn lit_id_24(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = buf_set_byte(b, off + 1, 53) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 119) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 115) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 102) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 114) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 97) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 109) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 101) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 114) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 110) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 97) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 0) + (z16 & 0) in
  17 + (z17 & 0);

effect(mmap)
fn lit_id_25(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = buf_set_byte(b, off + 1, 54) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 112) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 103) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 113) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 117) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 101) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 114) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 121) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 95) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 114) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 110) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 97) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 0) + (z16 & 0) in
  17 + (z17 & 0);

effect(mmap)
fn lit_id_26(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = buf_set_byte(b, off + 1, 55) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 98) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 54) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 52) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 95) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 116) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 111) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 107) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 101) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 110) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 95) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 108) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 101) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 110) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 0) + (z15 & 0) in
  16 + (z16 & 0);

effect(mmap)
fn lit_id_27(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = buf_set_byte(b, off + 1, 56) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 117) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 116) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 102) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 56) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 95) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 115) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 99) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 97) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 108) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 114) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 95) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 119) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 115) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 0) + (z16 & 0) in
  17 + (z17 & 0);

effect(mmap)
fn lit_id_28(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 50) in
  let z1 = buf_set_byte(b, off + 1, 57) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 115) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 104) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 97) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 50) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 53) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 54) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 95) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 112) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 97) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 100) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 95) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 98) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 108) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 111) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 99) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 107) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 115) + (z18 & 0) in
  let z20 = buf_set_byte(b, off + 20, 0) + (z19 & 0) in
  20 + (z20 & 0);

effect(mmap)
fn lit_id_29(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 51) in
  let z1 = buf_set_byte(b, off + 1, 48) + (z0 & 0) in
  let z2 = buf_set_byte(b, off + 2, 95) + (z1 & 0) in
  let z3 = buf_set_byte(b, off + 3, 100) + (z2 & 0) in
  let z4 = buf_set_byte(b, off + 4, 113) + (z3 & 0) in
  let z5 = buf_set_byte(b, off + 5, 95) + (z4 & 0) in
  let z6 = buf_set_byte(b, off + 6, 115) + (z5 & 0) in
  let z7 = buf_set_byte(b, off + 7, 108) + (z6 & 0) in
  let z8 = buf_set_byte(b, off + 8, 111) + (z7 & 0) in
  let z9 = buf_set_byte(b, off + 9, 116) + (z8 & 0) in
  let z10 = buf_set_byte(b, off + 10, 95) + (z9 & 0) in
  let z11 = buf_set_byte(b, off + 11, 99) + (z10 & 0) in
  let z12 = buf_set_byte(b, off + 12, 97) + (z11 & 0) in
  let z13 = buf_set_byte(b, off + 13, 112) + (z12 & 0) in
  let z14 = buf_set_byte(b, off + 14, 97) + (z13 & 0) in
  let z15 = buf_set_byte(b, off + 15, 99) + (z14 & 0) in
  let z16 = buf_set_byte(b, off + 16, 105) + (z15 & 0) in
  let z17 = buf_set_byte(b, off + 17, 116) + (z16 & 0) in
  let z18 = buf_set_byte(b, off + 18, 121) + (z17 & 0) in
  let z19 = buf_set_byte(b, off + 19, 0) + (z18 & 0) in
  19 + (z19 & 0);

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
  let w0 = sys_write(1, b + 2048, 60) + (lh & 0) in
  let li0 = lit_id_0(b, 2048) + (w0 & 0) in
  let wi0 = sys_write(1, b + 2048, 22) + (li0 & 0) in
  let ln0 = lit_nl(b, 2048) + (wi0 & 0) in
  let wn0 = sys_write(1, b + 2048, 1) + (ln0 & 0) in
  let li1 = lit_id_1(b, 2048) + (wn0 & 0) in
  let wi1 = sys_write(1, b + 2048, 18) + (li1 & 0) in
  let ln1 = lit_nl(b, 2048) + (wi1 & 0) in
  let wn1 = sys_write(1, b + 2048, 1) + (ln1 & 0) in
  let li2 = lit_id_2(b, 2048) + (wn1 & 0) in
  let wi2 = sys_write(1, b + 2048, 23) + (li2 & 0) in
  let ln2 = lit_nl(b, 2048) + (wi2 & 0) in
  let wn2 = sys_write(1, b + 2048, 1) + (ln2 & 0) in
  let li3 = lit_id_3(b, 2048) + (wn2 & 0) in
  let wi3 = sys_write(1, b + 2048, 23) + (li3 & 0) in
  let ln3 = lit_nl(b, 2048) + (wi3 & 0) in
  let wn3 = sys_write(1, b + 2048, 1) + (ln3 & 0) in
  let li4 = lit_id_4(b, 2048) + (wn3 & 0) in
  let wi4 = sys_write(1, b + 2048, 23) + (li4 & 0) in
  let ln4 = lit_nl(b, 2048) + (wi4 & 0) in
  let wn4 = sys_write(1, b + 2048, 1) + (ln4 & 0) in
  let li5 = lit_id_5(b, 2048) + (wn4 & 0) in
  let wi5 = sys_write(1, b + 2048, 23) + (li5 & 0) in
  let ln5 = lit_nl(b, 2048) + (wi5 & 0) in
  let wn5 = sys_write(1, b + 2048, 1) + (ln5 & 0) in
  let li6 = lit_id_6(b, 2048) + (wn5 & 0) in
  let wi6 = sys_write(1, b + 2048, 19) + (li6 & 0) in
  let ln6 = lit_nl(b, 2048) + (wi6 & 0) in
  let wn6 = sys_write(1, b + 2048, 1) + (ln6 & 0) in
  let li7 = lit_id_7(b, 2048) + (wn6 & 0) in
  let wi7 = sys_write(1, b + 2048, 23) + (li7 & 0) in
  let ln7 = lit_nl(b, 2048) + (wi7 & 0) in
  let wn7 = sys_write(1, b + 2048, 1) + (ln7 & 0) in
  let li8 = lit_id_8(b, 2048) + (wn7 & 0) in
  let wi8 = sys_write(1, b + 2048, 20) + (li8 & 0) in
  let ln8 = lit_nl(b, 2048) + (wi8 & 0) in
  let wn8 = sys_write(1, b + 2048, 1) + (ln8 & 0) in
  let li9 = lit_id_9(b, 2048) + (wn8 & 0) in
  let wi9 = sys_write(1, b + 2048, 21) + (li9 & 0) in
  let ln9 = lit_nl(b, 2048) + (wi9 & 0) in
  let wn9 = sys_write(1, b + 2048, 1) + (ln9 & 0) in
  let li10 = lit_id_10(b, 2048) + (wn9 & 0) in
  let wi10 = sys_write(1, b + 2048, 23) + (li10 & 0) in
  let ln10 = lit_nl(b, 2048) + (wi10 & 0) in
  let wn10 = sys_write(1, b + 2048, 1) + (ln10 & 0) in
  let li11 = lit_id_11(b, 2048) + (wn10 & 0) in
  let wi11 = sys_write(1, b + 2048, 23) + (li11 & 0) in
  let ln11 = lit_nl(b, 2048) + (wi11 & 0) in
  let wn11 = sys_write(1, b + 2048, 1) + (ln11 & 0) in
  let li12 = lit_id_12(b, 2048) + (wn11 & 0) in
  let wi12 = sys_write(1, b + 2048, 21) + (li12 & 0) in
  let ln12 = lit_nl(b, 2048) + (wi12 & 0) in
  let wn12 = sys_write(1, b + 2048, 1) + (ln12 & 0) in
  let li13 = lit_id_13(b, 2048) + (wn12 & 0) in
  let wi13 = sys_write(1, b + 2048, 19) + (li13 & 0) in
  let ln13 = lit_nl(b, 2048) + (wi13 & 0) in
  let wn13 = sys_write(1, b + 2048, 1) + (ln13 & 0) in
  let li14 = lit_id_14(b, 2048) + (wn13 & 0) in
  let wi14 = sys_write(1, b + 2048, 20) + (li14 & 0) in
  let ln14 = lit_nl(b, 2048) + (wi14 & 0) in
  let wn14 = sys_write(1, b + 2048, 1) + (ln14 & 0) in
  let li15 = lit_id_15(b, 2048) + (wn14 & 0) in
  let wi15 = sys_write(1, b + 2048, 22) + (li15 & 0) in
  let ln15 = lit_nl(b, 2048) + (wi15 & 0) in
  let wn15 = sys_write(1, b + 2048, 1) + (ln15 & 0) in
  let li16 = lit_id_16(b, 2048) + (wn15 & 0) in
  let wi16 = sys_write(1, b + 2048, 21) + (li16 & 0) in
  let ln16 = lit_nl(b, 2048) + (wi16 & 0) in
  let wn16 = sys_write(1, b + 2048, 1) + (ln16 & 0) in
  let li17 = lit_id_17(b, 2048) + (wn16 & 0) in
  let wi17 = sys_write(1, b + 2048, 20) + (li17 & 0) in
  let ln17 = lit_nl(b, 2048) + (wi17 & 0) in
  let wn17 = sys_write(1, b + 2048, 1) + (ln17 & 0) in
  let li18 = lit_id_18(b, 2048) + (wn17 & 0) in
  let wi18 = sys_write(1, b + 2048, 21) + (li18 & 0) in
  let ln18 = lit_nl(b, 2048) + (wi18 & 0) in
  let wn18 = sys_write(1, b + 2048, 1) + (ln18 & 0) in
  let li19 = lit_id_19(b, 2048) + (wn18 & 0) in
  let wi19 = sys_write(1, b + 2048, 20) + (li19 & 0) in
  let ln19 = lit_nl(b, 2048) + (wi19 & 0) in
  let wn19 = sys_write(1, b + 2048, 1) + (ln19 & 0) in
  let li20 = lit_id_20(b, 2048) + (wn19 & 0) in
  let wi20 = sys_write(1, b + 2048, 17) + (li20 & 0) in
  let ln20 = lit_nl(b, 2048) + (wi20 & 0) in
  let wn20 = sys_write(1, b + 2048, 1) + (ln20 & 0) in
  let li21 = lit_id_21(b, 2048) + (wn20 & 0) in
  let wi21 = sys_write(1, b + 2048, 21) + (li21 & 0) in
  let ln21 = lit_nl(b, 2048) + (wi21 & 0) in
  let wn21 = sys_write(1, b + 2048, 1) + (ln21 & 0) in
  let li22 = lit_id_22(b, 2048) + (wn21 & 0) in
  let wi22 = sys_write(1, b + 2048, 19) + (li22 & 0) in
  let ln22 = lit_nl(b, 2048) + (wi22 & 0) in
  let wn22 = sys_write(1, b + 2048, 1) + (ln22 & 0) in
  let li23 = lit_id_23(b, 2048) + (wn22 & 0) in
  let wi23 = sys_write(1, b + 2048, 21) + (li23 & 0) in
  let ln23 = lit_nl(b, 2048) + (wi23 & 0) in
  let wn23 = sys_write(1, b + 2048, 1) + (ln23 & 0) in
  let li24 = lit_id_24(b, 2048) + (wn23 & 0) in
  let wi24 = sys_write(1, b + 2048, 17) + (li24 & 0) in
  let ln24 = lit_nl(b, 2048) + (wi24 & 0) in
  let wn24 = sys_write(1, b + 2048, 1) + (ln24 & 0) in
  let li25 = lit_id_25(b, 2048) + (wn24 & 0) in
  let wi25 = sys_write(1, b + 2048, 17) + (li25 & 0) in
  let ln25 = lit_nl(b, 2048) + (wi25 & 0) in
  let wn25 = sys_write(1, b + 2048, 1) + (ln25 & 0) in
  let li26 = lit_id_26(b, 2048) + (wn25 & 0) in
  let wi26 = sys_write(1, b + 2048, 16) + (li26 & 0) in
  let ln26 = lit_nl(b, 2048) + (wi26 & 0) in
  let wn26 = sys_write(1, b + 2048, 1) + (ln26 & 0) in
  let li27 = lit_id_27(b, 2048) + (wn26 & 0) in
  let wi27 = sys_write(1, b + 2048, 17) + (li27 & 0) in
  let ln27 = lit_nl(b, 2048) + (wi27 & 0) in
  let wn27 = sys_write(1, b + 2048, 1) + (ln27 & 0) in
  let li28 = lit_id_28(b, 2048) + (wn27 & 0) in
  let wi28 = sys_write(1, b + 2048, 20) + (li28 & 0) in
  let ln28 = lit_nl(b, 2048) + (wi28 & 0) in
  let wn28 = sys_write(1, b + 2048, 1) + (ln28 & 0) in
  let li29 = lit_id_29(b, 2048) + (wn28 & 0) in
  let wi29 = sys_write(1, b + 2048, 19) + (li29 & 0) in
  let ln29 = lit_nl(b, 2048) + (wi29 & 0) in
  let wn29 = sys_write(1, b + 2048, 1) + (ln29 & 0) in
  0 + (wn29 & 0);

effect(mmap, write)
fn do_selftest(b:int) -> int =
  (eval_id(1, 82, 35) != 147 || eval_id(5, 5000, 1850) != 3150 ||
   eval_id(6, 12345, 67890) != 1807456 || eval_id(13, 2, 14) != 100142 ||
   eval_id(16, 450, 7) != 300 || eval_id(22, 192, 443) != 12583355 ||
   eval_id(30, 90, 12) != 1224) ? 1 : (
    let l = lit_st_ok(b, 2048) in
    let w = sys_write(1, b + 2048, 40) + (l & 0) in
    0 + (w & 0)
  );

effect(mmap)
fn bench_inner(b:int, t:int) -> int =
  let i = rd64(b, 2560) in
  let v = eval_id(t + 1, 100 + (i & 31), 20 + (t & 7)) in
  let z = wr64(b, 2568, rd64(b, 2568) ^ v) in
  b + (z & 0);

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
    let w = sys_write(2, b + 2048, 16) + (l & 0) in
    3 + (w & 0)
  ) : (
    let t0 = sys_clock_gettime(1, b + 2600) in
    let s0 = rd64(b, 2600) + (t0 & 0) in
    let n0 = rd64(b, 2608) + (t0 & 0) in
    let z = wr64(b, 2568, 0) in
    let b2 = iterate(bench_outer, iters, b) + (z & 0) in
    let t1 = sys_clock_gettime(1, b2 + 2600) in
    let s1 = rd64(b2, 2600) + (t1 & 0) in
    let n1 = rd64(b2, 2608) + (t1 & 0) in
    let raw = (s1 - s0) * 1000000000 + (n1 - n0) in
    let ns = raw < 0 ? 0 : raw in
    let acc = rd64(b2, 2568) in
    let l1 = lit_b_h(b2, 2048) in let w1 = sys_write(1, b2 + 2048, 21) + (l1 & 0) in
    let u1 = put_u64(1, b2, iters) + (w1 & 0) in
    let l2 = lit_b_o(b2, 2048) + (u1 & 0) in let w2 = sys_write(1, b2 + 2048, 5) + (l2 & 0) in
    let u2 = put_u64(1, b2, iters * 30) + (w2 & 0) in
    let l3 = lit_b_n(b2, 2048) + (u2 & 0) in let w3 = sys_write(1, b2 + 2048, 4) + (l3 & 0) in
    let u3 = put_u64(1, b2, ns) + (w3 & 0) in
    let l4 = lit_b_c(b2, 2048) + (u3 & 0) in let w4 = sys_write(1, b2 + 2048, 10) + (l4 & 0) in
    let u4 = put_i64(1, b2, acc) + (w4 & 0) in
    let ln = lit_nl(b2, 2048) + (u4 & 0) in let wn = sys_write(1, b2 + 2048, 1) + (ln & 0) in
    0 + (wn & 0)
  );

effect(mmap)
fn tsv_find_nl_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let pos = rd64(b, 1816) in
    let sz = rd64(b, 1824) in
    (pos + i >= sz || buf_byte(b, 8192 + pos + i) == 10 || buf_byte(b, 8192 + pos + i) == 13) ? (
      let z = wr64(b, 1800, 1) + wr64(b, 1808, pos + i) in b + (z & 0)
    ) : b
  );

effect(mmap)
fn tsv_skip_eol_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let pos = rd64(b, 1816) in
    let sz = rd64(b, 1824) in
    (pos + i >= sz || (buf_byte(b, 8192 + pos + i) != 10 && buf_byte(b, 8192 + pos + i) != 13)) ? (
      let z = wr64(b, 1800, 1) + wr64(b, 1808, pos + i) in b + (z & 0)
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
      b + (z & 0)
    ) : b
  );

effect(mmap, write)
fn tsv_row_step(b:int, idx:int) -> int =
  let pos = rd64(b, 2616) in
  let sz = rd64(b, 2624) in
  (rd64(b, 2688) != 0 || pos >= sz) ? b : (
    let z0 = wr64(b, 1800, 0) + wr64(b, 1808, sz) + wr64(b, 1816, pos) + wr64(b, 1824, sz) in
    let b1 = iterate(tsv_find_nl_step, sz - pos + 1, b) + (z0 & 0) in
    let nl = rd64(b1, 1808) in
    let z1 = wr64(b1, 1800, 0) + wr64(b1, 1808, sz) + wr64(b1, 1816, nl) + wr64(b1, 1824, sz) in
    let b2 = iterate(tsv_skip_eol_step, sz - nl + 1, b1) + (z1 & 0) in
    let nxt = rd64(b2, 1808) in
    let z2 = buf_set_byte(b2, 8192 + nl, 0) + wr64(b2, 2616, nxt) in
    let llen = nl - pos in
    (llen == 0 || buf_byte(b2, 8192 + pos) == 35) ? (b2 + (z2 & 0)) : (
      let z3 = (wr64(b2, 2632, pos) + wr64(b2, 2640, 1) + wr64(b2, 2648, 8192 + pos)) + (z2 & 0) in
      let b3 = iterate(tsv_split_step, llen, b2) + (z3 & 0) in
      let ci = rd64(b3, 2640) in
      ci != 5 ? (let z = wr64(b3, 2688, 3) + wr64(b3, 2696, 1) in b3 + (z & 0)) : (
        let c0 = rd64(b3, 2648) in
        let c2 = rd64(b3, 2664) in
        let c3 = rd64(b3, 2672) in
        let c4 = rd64(b3, 2680) in
        let ok = (parse_i64_buf(b3, c2, c_len(b3, c2, 63), 2704) == 1 &&
                  parse_i64_buf(b3, c3, c_len(b3, c3, 63), 2712) == 1 &&
                  parse_i64_buf(b3, c4, c_len(b3, c4, 63), 2720) == 1) ? 1 : 0 in
        ok == 0 ? (let z = wr64(b3, 2688, 3) + wr64(b3, 2696, 2) in b3 + (z & 0)) : (
          let c0l = c_len(b3, c0, 127) in
          let id = arena_id_num(b3, c0, c0l) in
          id == 0 ? (let z = wr64(b3, 2688, 3) + wr64(b3, 2696, 3) in b3 + (z & 0)) : (
            let got = eval_id(id, rd64(b3, 2704), rd64(b3, 2712)) in
            let exp = rd64(b3, 2720) in
            let zt = wr64(b3, 2728, rd64(b3, 2728) + 1) in
            got == exp ? (let zp = wr64(b3, 2736, rd64(b3, 2736) + 1) + (zt & 0) in b3 + (zp & 0)) : (
              let lm = lit_mism(b3, 2048) + (zt & 0) in
              let w0 = sys_write(2, b3 + 2048, 9) + (lm & 0) in
              let w1 = sys_write(2, b3 + c0, c0l) + (w0 & 0) in
              let ln = lit_nl(b3, 2048) + (w1 & 0) in
              let w2 = sys_write(2, b3 + 2048, 1) + (ln & 0) in
              let z = (wr64(b3, 2688, 1) + wr64(b3, 2696, 9)) + (w2 & 0) in
              b3 + (z & 0)
            )
          )
        )
      )
    )
  );

effect(mmap, openat, read, close, write)
fn do_run_all(b:int, has_arg:int) -> int =
  let b1 = has_arg == 1 ? copy_argv_z(b, 2, 512, 400) : (let l = lit_def_tsv(b, 512) in let z = wr64(b, 1808, 34) + (l & 0) in b + (z & 0)) in
  let pl = rd64(b1, 1808) in
  let sz = read_file_nf(b1, 512, pl, 8192, 32768) in
  sz < 0 ? (let l = lit_err_tsv(b1, 2048) in let w = sys_write(2, b1 + 2048, 13) + (l & 0) in 3 + (w & 0)) : (
    let z = wr64(b1, 2616, 0) + wr64(b1, 2624, sz) + wr64(b1, 2688, 0) + wr64(b1, 2696, 0) + wr64(b1, 2728, 0) + wr64(b1, 2736, 0) in
    let b2 = iterate(tsv_row_step, 1024, b1) + (z & 0) in
    let rc = rd64(b2, 2688) in
    let ek = rd64(b2, 2696) in
    rc != 0 ? (
      ek == 9 ? rc : (
        let le = ek == 1 ? lit_err_row(b2, 2048) : (ek == 2 ? lit_err_ti(b2, 2048) : lit_err_unk(b2, 2048)) in
        let ln = ek == 1 ? 16 : (ek == 2 ? 16 : 17) in
        let w = sys_write(2, b2 + 2048, ln) + (le & 0) in
        rc + (w & 0)
      )
    ) : (
      let tot = rd64(b2, 2728) in
      let pas = rd64(b2, 2736) in
      tot == 0 ? (let l = lit_err_emp(b2, 2048) in let w = sys_write(2, b2 + 2048, 14) + (l & 0) in 3 + (w & 0)) : (
        let l1 = lit_all_h(b2, 2048) in let w1 = sys_write(1, b2 + 2048, 30) + (l1 & 0) in
        let u1 = put_u64(1, b2, pas) + (w1 & 0) in
        let ls = lit_slash(b2, 2048) + (u1 & 0) in let ws = sys_write(1, b2 + 2048, 1) + (ls & 0) in
        let u2 = put_u64(1, b2, tot) + (ws & 0) in
        let lt = lit_all_t(b2, 2048) + (u2 & 0) in let wt = sys_write(1, b2 + 2048, 17) + (lt & 0) in
        wt != 999999999 ? (pas == tot ? 0 : 1) : 1
      )
    )
  );

effect(mmap, openat, read, close, write, clock_gettime)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac < 2 ? (let l = lit_usage(b, 2048) in let w = sys_write(2, b + 2048, 85) + (l & 0) in 2 + (w & 0)) : (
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
                let le = lit_err_int(b3, 2048) in let w = sys_write(2, b3 + 2048, 16) + (le & 0) in 3 + (w & 0)
              ) : (
                let id = arena_id_num(b3, 256, cl) in
                id == 0 ? (
                  let le = lit_err_unk(b3, 2048) in let w = sys_write(2, b3 + 2048, 17) + (le & 0) in 3 + (w & 0)
                ) : (
                  let w = put_i64(1, b3, eval_id(id, rd64(b3, 2704), rd64(b3, 2712))) in
                  let ln = lit_nl(b3, 2048) + (w & 0) in
                  let wn = sys_write(1, b3 + 2048, 1) + (ln & 0) in
                  0 + (wn & 0)
                )
              )
            ) : (
              let le = lit_err_cmd(b1, 2048) in let w = sys_write(2, b1 + 2048, 16) + (le & 0) in 3 + (w & 0)
            )
          )
        )
      )
    )
  );
