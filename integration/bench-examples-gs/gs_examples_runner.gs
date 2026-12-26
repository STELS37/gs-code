// Pure-GS zero-libc gs_examples_runner (replaces integration/bench-examples-gs/gs_examples_runner.c)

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
fn c_len_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    buf_byte(b, rd64(b, 1816) + i) == 0 ? (
      let z = wr64(b, 1800, 1) + wr64(b, 1808, i) in
      z != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn c_len(b:int, off:int, mx:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, mx) + wr64(b, 1816, off) in
  let b1 = z != 999999999 ? iterate(c_len_step, mx, b) : b in
  rd64(b1, 1808);

effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 1824), i) in
    c == 0 ? (
      let z = buf_set_byte(b, rd64(b, 1816) + i, 0) + wr64(b, 1800, 1) + wr64(b, 1808, i) in
      z != 999999999 ? b : b
    ) : (
      let z = buf_set_byte(b, rd64(b, 1816) + i, c) in
      z != 999999999 ? b : b
    )
  );

effect(mmap)
fn copy_argv_z(b:int, idx:int, dst:int, mx:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1808, mx) + wr64(b, 1816, dst) + wr64(b, 1824, idx) in
  let b1 = z != 999999999 ? iterate(copy_argv_step, mx, b) : b in
  let n = rd64(b1, 1808) in
  let zn = buf_set_byte(b1, dst + n, 0) in
  zn != 999999999 ? b1 : b1;

effect(mmap)
fn cmp_eq_step(b:int, i:int) -> int =
  rd64(b, 1800) != 0 ? b : (
    buf_byte(b, rd64(b, 1816) + i) != buf_byte(b, rd64(b, 1824) + i) ? (
      let z = wr64(b, 1800, 1) in z != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn cmp_buf_eq(b:int, a:int, c:int, n:int) -> int =
  let z = wr64(b, 1800, 0) + wr64(b, 1816, a) + wr64(b, 1824, c) in
  let b1 = z != 999999999 ? iterate(cmp_eq_step, n, b) : b in
  rd64(b1, 1800) == 0 ? 1 : 0;

effect(mmap)
fn rev_step(b:int, i:int) -> int =
  let n = rd64(b, 1952) in
  let c = buf_byte(b, 1920 + (n - 1 - i)) in
  let z = buf_set_byte(b, 1960 + i, c) in
  z != 999999999 ? b : b;

effect(mmap)
fn u64_div_step(b:int, i:int) -> int =
  let v = rd64(b, 1944) in
  let n = rd64(b, 1952) in
  v == 0 ? b : (
    let d = v % 10 in
    let z = buf_set_byte(b, 1920 + n, 48 + d) + wr64(b, 1944, v / 10) + wr64(b, 1952, n + 1) in
    z != 999999999 ? b : b
  );

effect(mmap, write)
fn put_u64(fd:int, b:int, v:int) -> int =
  v == 0 ? (
    let z = buf_set_byte(b, 1960, 48) in
    z != 999999999 ? sys_write(fd, b + 1960, 1) : 0
  ) : (
    let z = wr64(b, 1944, v) + wr64(b, 1952, 0) in
    let b1 = z != 999999999 ? iterate(u64_div_step, 24, b) : b in
    let n = rd64(b1, 1952) in
    let b2 = iterate(rev_step, n, b1) in
    sys_write(fd, b2 + 1960, n)
  );

effect(mmap)
fn hex_nibble(n:int) -> int = n < 10 ? (48 + n) : (87 + n);

effect(mmap)
fn hex_step(b:int, i:int) -> int =
  let v = rd64(b, 1944) in
  let shift = (15 - i) * 4 in
  let nib = (v >> shift) & 15 in
  let z = buf_set_byte(b, 1960 + i, hex_nibble(nib)) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn put_hex64(fd:int, b:int, v:int) -> int =
  let z = wr64(b, 1944, v) in
  let b1 = z != 999999999 ? iterate(hex_step, 16, b) : b in
  sys_write(fd, b1 + 1960, 16);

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

effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 1816) + i) in
  let z = buf_set_byte(b, rd64(b, 1824) + i, c) in
  z != 999999999 ? b : b;

effect(mmap)
fn join_path(b:int, dst:int, cap:int, a:int, la:int, c:int, lc:int) -> int =
  (la + lc + 2 >= cap) ? 0 : (
    let z0 = wr64(b, 1816, a) + wr64(b, 1824, dst) in
    let b1 = z0 != 999999999 ? iterate(copy_bytes_step, la, b) : b in
    let need_sl = (la > 0 && buf_byte(b1, dst + la - 1) != 47) ? 1 : 0 in
    let pos = la + need_sl in
    let zs = need_sl == 1 ? buf_set_byte(b1, dst + la, 47) : 0 in
    let z1 = zs != 999999999 ? (wr64(b1, 1816, c) + wr64(b1, 1824, dst + pos)) : 0 in
    let b2 = z1 != 999999999 ? iterate(copy_bytes_step, lc, b1) : b1 in
    let tot = pos + lc in
    let zn = buf_set_byte(b2, dst + tot, 0) + wr64(b2, 1808, tot) in
    zn != 999999999 ? 1 : 1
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
fn fnv_step(b:int, i:int) -> int =
  let h = rd64(b, 1800) in
  let c = buf_byte(b, rd64(b, 1816) + i) in
  let nh = (h ^ c) * 1099511628211 in
  let z = wr64(b, 1800, nh) in
  z != 999999999 ? b : b;

effect(mmap)
fn fnv1a_64(b:int, off:int, n:int) -> int =
  let z = wr64(b, 1800, 0 - 3750763034362895579) + wr64(b, 1816, off) in
  let b1 = z != 999999999 ? iterate(fnv_step, n, b) : b in
  rd64(b1, 1800);

effect(mmap)
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

effect(mmap)
fn skip_ws_step(b:int, i:int) -> int =
  let idx = rd64(b, 4696) in
  let ln = rd64(b, 4688) in
  idx >= ln ? b : (
    is_ws(buf_byte(b, rd64(b, 4680) + idx)) == 1 ? (
      let z = wr64(b, 4696, idx + 1) in z != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn json_step(b:int, i:int) -> int =
  let done = rd64(b, 4640) in
  let idx = rd64(b, 4696) in
  let ln = rd64(b, 4688) in
  (done != 0 || idx >= ln) ? b : (
    let c = buf_byte(b, rd64(b, 4680) + idx) in
    let zadv = wr64(b, 4696, idx + 1) in
    let in_str = zadv != 999999999 ? rd64(b, 4656) : 0 in
    let esc = rd64(b, 4664) in
    in_str == 1 ? (
      esc == 1 ? (let z = wr64(b, 4664, 0) in z != 999999999 ? b : b) : (
        c == 92 ? (let z = wr64(b, 4664, 1) in z != 999999999 ? b : b) : (
          c == 34 ? (let z = wr64(b, 4656, 0) in z != 999999999 ? b : b) : b
        )
      )
    ) : (
      c == 34 ? (let z = wr64(b, 4656, 1) in z != 999999999 ? b : b) : (
        c == 123 ? (
          let sp = rd64(b, 4672) in
          sp >= 64 ? (let z = wr64(b, 4640, 2) in z != 999999999 ? b : b) : (
            let z = wr64(b, 4096 + sp * 8, 1) + wr64(b, 4672, sp + 1) + wr64(b, 4648, rd64(b, 4648) + 1) in
            z != 999999999 ? b : b
          )
        ) : (
          c == 91 ? (
            let sp = rd64(b, 4672) in
            sp >= 64 ? (let z = wr64(b, 4640, 2) in z != 999999999 ? b : b) : (
              let z = wr64(b, 4096 + sp * 8, 2) + wr64(b, 4672, sp + 1) + wr64(b, 4648, rd64(b, 4648) + 1) in
              z != 999999999 ? b : b
            )
          ) : (
            c == 125 ? (
              let sp = rd64(b, 4672) in
              (sp == 0 || rd64(b, 4096 + (sp - 1) * 8) != 1) ? (let z = wr64(b, 4640, 2) in z != 999999999 ? b : b) : (
                let nd = rd64(b, 4648) - 1 in
                let z = wr64(b, 4672, sp - 1) + wr64(b, 4648, nd) in
                nd == 0 ? (
                  let b1 = z != 999999999 ? iterate(skip_ws_step, ln - (idx + 1), b) : b in
                  let ok = rd64(b1, 4696) == ln ? 1 : 2 in
                  let zd = wr64(b1, 4640, ok) in zd != 999999999 ? b1 : b1
                ) : (z != 999999999 ? b : b)
              )
            ) : (
              c == 93 ? (
                let sp = rd64(b, 4672) in
                (sp == 0 || rd64(b, 4096 + (sp - 1) * 8) != 2) ? (let z = wr64(b, 4640, 2) in z != 999999999 ? b : b) : (
                  let nd = rd64(b, 4648) - 1 in
                  let z = wr64(b, 4672, sp - 1) + wr64(b, 4648, nd) in
                  (nd == 0 && rd64(b, 4704) == 0) ? (
                    let b1 = z != 999999999 ? iterate(skip_ws_step, ln - (idx + 1), b) : b in
                    let ok = rd64(b1, 4696) == ln ? 1 : 2 in
                    let zd = wr64(b1, 4640, ok) in zd != 999999999 ? b1 : b1
                  ) : (z != 999999999 ? b : b)
                )
              ) : b
            )
          )
        )
      )
    )
  );

effect(mmap)
fn validate_json(b:int, off:int, ln:int, obj_only:int) -> int =
  let z0 = wr64(b, 4640, 0) + wr64(b, 4648, 0) + wr64(b, 4656, 0) + wr64(b, 4664, 0) +
           wr64(b, 4672, 0) + wr64(b, 4680, off) + wr64(b, 4688, ln) + wr64(b, 4696, 0) + wr64(b, 4704, obj_only) in
  let b1 = z0 != 999999999 ? iterate(skip_ws_step, ln, b) : b in
  let st = rd64(b1, 4696) in
  st >= ln ? 0 : (
    let fc = buf_byte(b1, off + st) in
    let bad = obj_only == 1 ? (fc != 123 ? 1 : 0) : ((fc != 123 && fc != 91) ? 1 : 0) in
    bad == 1 ? 0 : (
      let b2 = iterate(json_step, ln - st, b1) in
      rd64(b2, 4640) == 1 ? 1 : 0
    )
  );

effect(mmap)
fn lit_nl(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 10);
effect(mmap)
fn lit_usage(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 85)
  + buf_set_byte(b, off + 1, 83)
  + buf_set_byte(b, off + 2, 65)
  + buf_set_byte(b, off + 3, 71)
  + buf_set_byte(b, off + 4, 69)
  + buf_set_byte(b, off + 5, 58)
  + buf_set_byte(b, off + 6, 32)
  + buf_set_byte(b, off + 7, 45)
  + buf_set_byte(b, off + 8, 45)
  + buf_set_byte(b, off + 9, 108)
  + buf_set_byte(b, off + 10, 105)
  + buf_set_byte(b, off + 11, 115)
  + buf_set_byte(b, off + 12, 116)
  + buf_set_byte(b, off + 13, 32)
  + buf_set_byte(b, off + 14, 124)
  + buf_set_byte(b, off + 15, 32)
  + buf_set_byte(b, off + 16, 45)
  + buf_set_byte(b, off + 17, 45)
  + buf_set_byte(b, off + 18, 115)
  + buf_set_byte(b, off + 19, 101)
  + buf_set_byte(b, off + 20, 108)
  + buf_set_byte(b, off + 21, 102)
  + buf_set_byte(b, off + 22, 116)
  + buf_set_byte(b, off + 23, 101)
  + buf_set_byte(b, off + 24, 115)
  + buf_set_byte(b, off + 25, 116)
  + buf_set_byte(b, off + 26, 32)
  + buf_set_byte(b, off + 27, 124)
  + buf_set_byte(b, off + 28, 32)
  + buf_set_byte(b, off + 29, 119)
  + buf_set_byte(b, off + 30, 97)
  + buf_set_byte(b, off + 31, 108)
  + buf_set_byte(b, off + 32, 108)
  + buf_set_byte(b, off + 33, 101)
  + buf_set_byte(b, off + 34, 116)
  + buf_set_byte(b, off + 35, 45)
  + buf_set_byte(b, off + 36, 111)
  + buf_set_byte(b, off + 37, 98)
  + buf_set_byte(b, off + 38, 115)
  + buf_set_byte(b, off + 39, 101)
  + buf_set_byte(b, off + 40, 114)
  + buf_set_byte(b, off + 41, 118)
  + buf_set_byte(b, off + 42, 101)
  + buf_set_byte(b, off + 43, 32)
  + buf_set_byte(b, off + 44, 124)
  + buf_set_byte(b, off + 45, 32)
  + buf_set_byte(b, off + 46, 99)
  + buf_set_byte(b, off + 47, 111)
  + buf_set_byte(b, off + 48, 110)
  + buf_set_byte(b, off + 49, 116)
  + buf_set_byte(b, off + 50, 114)
  + buf_set_byte(b, off + 51, 97)
  + buf_set_byte(b, off + 52, 99)
  + buf_set_byte(b, off + 53, 116)
  + buf_set_byte(b, off + 54, 45)
  + buf_set_byte(b, off + 55, 100)
  + buf_set_byte(b, off + 56, 101)
  + buf_set_byte(b, off + 57, 98)
  + buf_set_byte(b, off + 58, 105)
  + buf_set_byte(b, off + 59, 116)
  + buf_set_byte(b, off + 60, 32)
  + buf_set_byte(b, off + 61, 60)
  + buf_set_byte(b, off + 62, 98)
  + buf_set_byte(b, off + 63, 97)
  + buf_set_byte(b, off + 64, 108)
  + buf_set_byte(b, off + 65, 62)
  + buf_set_byte(b, off + 66, 32)
  + buf_set_byte(b, off + 67, 60)
  + buf_set_byte(b, off + 68, 97)
  + buf_set_byte(b, off + 69, 109)
  + buf_set_byte(b, off + 70, 116)
  + buf_set_byte(b, off + 71, 62)
  + buf_set_byte(b, off + 72, 32)
  + buf_set_byte(b, off + 73, 124)
  + buf_set_byte(b, off + 74, 32)
  + buf_set_byte(b, off + 75, 99)
  + buf_set_byte(b, off + 76, 111)
  + buf_set_byte(b, off + 77, 110)
  + buf_set_byte(b, off + 78, 116)
  + buf_set_byte(b, off + 79, 114)
  + buf_set_byte(b, off + 80, 97)
  + buf_set_byte(b, off + 81, 99)
  + buf_set_byte(b, off + 82, 116)
  + buf_set_byte(b, off + 83, 45)
  + buf_set_byte(b, off + 84, 112)
  + buf_set_byte(b, off + 85, 114)
  + buf_set_byte(b, off + 86, 101)
  + buf_set_byte(b, off + 87, 118)
  + buf_set_byte(b, off + 88, 105)
  + buf_set_byte(b, off + 89, 101)
  + buf_set_byte(b, off + 90, 119)
  + buf_set_byte(b, off + 91, 32)
  + buf_set_byte(b, off + 92, 60)
  + buf_set_byte(b, off + 93, 98)
  + buf_set_byte(b, off + 94, 97)
  + buf_set_byte(b, off + 95, 108)
  + buf_set_byte(b, off + 96, 62)
  + buf_set_byte(b, off + 97, 32)
  + buf_set_byte(b, off + 98, 60)
  + buf_set_byte(b, off + 99, 97)
  + buf_set_byte(b, off + 100, 109)
  + buf_set_byte(b, off + 101, 116)
  + buf_set_byte(b, off + 102, 62)
  + buf_set_byte(b, off + 103, 32)
  + buf_set_byte(b, off + 104, 124)
  + buf_set_byte(b, off + 105, 32)
  + buf_set_byte(b, off + 106, 118)
  + buf_set_byte(b, off + 107, 101)
  + buf_set_byte(b, off + 108, 114)
  + buf_set_byte(b, off + 109, 105)
  + buf_set_byte(b, off + 110, 102)
  + buf_set_byte(b, off + 111, 121)
  + buf_set_byte(b, off + 112, 45)
  + buf_set_byte(b, off + 113, 109)
  + buf_set_byte(b, off + 114, 97)
  + buf_set_byte(b, off + 115, 110)
  + buf_set_byte(b, off + 116, 105)
  + buf_set_byte(b, off + 117, 102)
  + buf_set_byte(b, off + 118, 101)
  + buf_set_byte(b, off + 119, 115)
  + buf_set_byte(b, off + 120, 116)
  + buf_set_byte(b, off + 121, 115)
  + buf_set_byte(b, off + 122, 32)
  + buf_set_byte(b, off + 123, 91)
  + buf_set_byte(b, off + 124, 100)
  + buf_set_byte(b, off + 125, 105)
  + buf_set_byte(b, off + 126, 114)
  + buf_set_byte(b, off + 127, 93)
  + buf_set_byte(b, off + 128, 32)
  + buf_set_byte(b, off + 129, 124)
  + buf_set_byte(b, off + 130, 32)
  + buf_set_byte(b, off + 131, 118)
  + buf_set_byte(b, off + 132, 101)
  + buf_set_byte(b, off + 133, 114)
  + buf_set_byte(b, off + 134, 105)
  + buf_set_byte(b, off + 135, 102)
  + buf_set_byte(b, off + 136, 121)
  + buf_set_byte(b, off + 137, 45)
  + buf_set_byte(b, off + 138, 97)
  + buf_set_byte(b, off + 139, 108)
  + buf_set_byte(b, off + 140, 108)
  + buf_set_byte(b, off + 141, 45)
  + buf_set_byte(b, off + 142, 101)
  + buf_set_byte(b, off + 143, 120)
  + buf_set_byte(b, off + 144, 97)
  + buf_set_byte(b, off + 145, 109)
  + buf_set_byte(b, off + 146, 112)
  + buf_set_byte(b, off + 147, 108)
  + buf_set_byte(b, off + 148, 101)
  + buf_set_byte(b, off + 149, 115)
  + buf_set_byte(b, off + 150, 32)
  + buf_set_byte(b, off + 151, 91)
  + buf_set_byte(b, off + 152, 100)
  + buf_set_byte(b, off + 153, 105)
  + buf_set_byte(b, off + 154, 114)
  + buf_set_byte(b, off + 155, 93)
  + buf_set_byte(b, off + 156, 32)
  + buf_set_byte(b, off + 157, 124)
  + buf_set_byte(b, off + 158, 32)
  + buf_set_byte(b, off + 159, 118)
  + buf_set_byte(b, off + 160, 101)
  + buf_set_byte(b, off + 161, 114)
  + buf_set_byte(b, off + 162, 105)
  + buf_set_byte(b, off + 163, 102)
  + buf_set_byte(b, off + 164, 121)
  + buf_set_byte(b, off + 165, 45)
  + buf_set_byte(b, off + 166, 102)
  + buf_set_byte(b, off + 167, 105)
  + buf_set_byte(b, off + 168, 108)
  + buf_set_byte(b, off + 169, 101)
  + buf_set_byte(b, off + 170, 32)
  + buf_set_byte(b, off + 171, 60)
  + buf_set_byte(b, off + 172, 112)
  + buf_set_byte(b, off + 173, 97)
  + buf_set_byte(b, off + 174, 116)
  + buf_set_byte(b, off + 175, 104)
  + buf_set_byte(b, off + 176, 62)
  + buf_set_byte(b, off + 177, 32)
  + buf_set_byte(b, off + 178, 124)
  + buf_set_byte(b, off + 179, 32)
  + buf_set_byte(b, off + 180, 98)
  + buf_set_byte(b, off + 181, 101)
  + buf_set_byte(b, off + 182, 110)
  + buf_set_byte(b, off + 183, 99)
  + buf_set_byte(b, off + 184, 104)
  + buf_set_byte(b, off + 185, 32)
  + buf_set_byte(b, off + 186, 91)
  + buf_set_byte(b, off + 187, 105)
  + buf_set_byte(b, off + 188, 116)
  + buf_set_byte(b, off + 189, 101)
  + buf_set_byte(b, off + 190, 114)
  + buf_set_byte(b, off + 191, 115)
  + buf_set_byte(b, off + 192, 93)
  + buf_set_byte(b, off + 193, 10);
effect(mmap)
fn lit_c_list(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45)
  + buf_set_byte(b, off + 1, 45)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 115)
  + buf_set_byte(b, off + 5, 116);
effect(mmap)
fn lit_c_help(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 104)
  + buf_set_byte(b, off + 1, 101)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 112);
effect(mmap)
fn lit_c_help2(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45)
  + buf_set_byte(b, off + 1, 45)
  + buf_set_byte(b, off + 2, 104)
  + buf_set_byte(b, off + 3, 101)
  + buf_set_byte(b, off + 4, 108)
  + buf_set_byte(b, off + 5, 112);
effect(mmap)
fn lit_c_selftest(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 45)
  + buf_set_byte(b, off + 1, 45)
  + buf_set_byte(b, off + 2, 115)
  + buf_set_byte(b, off + 3, 101)
  + buf_set_byte(b, off + 4, 108)
  + buf_set_byte(b, off + 5, 102)
  + buf_set_byte(b, off + 6, 116)
  + buf_set_byte(b, off + 7, 101)
  + buf_set_byte(b, off + 8, 115)
  + buf_set_byte(b, off + 9, 116);
effect(mmap)
fn lit_c_wobs(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 119)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 108)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 116)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 111)
  + buf_set_byte(b, off + 8, 98)
  + buf_set_byte(b, off + 9, 115)
  + buf_set_byte(b, off + 10, 101)
  + buf_set_byte(b, off + 11, 114)
  + buf_set_byte(b, off + 12, 118)
  + buf_set_byte(b, off + 13, 101);
effect(mmap)
fn lit_c_cdeb(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 99)
  + buf_set_byte(b, off + 1, 111)
  + buf_set_byte(b, off + 2, 110)
  + buf_set_byte(b, off + 3, 116)
  + buf_set_byte(b, off + 4, 114)
  + buf_set_byte(b, off + 5, 97)
  + buf_set_byte(b, off + 6, 99)
  + buf_set_byte(b, off + 7, 116)
  + buf_set_byte(b, off + 8, 45)
  + buf_set_byte(b, off + 9, 100)
  + buf_set_byte(b, off + 10, 101)
  + buf_set_byte(b, off + 11, 98)
  + buf_set_byte(b, off + 12, 105)
  + buf_set_byte(b, off + 13, 116);
effect(mmap)
fn lit_c_cpre(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 99)
  + buf_set_byte(b, off + 1, 111)
  + buf_set_byte(b, off + 2, 110)
  + buf_set_byte(b, off + 3, 116)
  + buf_set_byte(b, off + 4, 114)
  + buf_set_byte(b, off + 5, 97)
  + buf_set_byte(b, off + 6, 99)
  + buf_set_byte(b, off + 7, 116)
  + buf_set_byte(b, off + 8, 45)
  + buf_set_byte(b, off + 9, 112)
  + buf_set_byte(b, off + 10, 114)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 118)
  + buf_set_byte(b, off + 13, 105)
  + buf_set_byte(b, off + 14, 101)
  + buf_set_byte(b, off + 15, 119);
effect(mmap)
fn lit_c_vman(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 118)
  + buf_set_byte(b, off + 1, 101)
  + buf_set_byte(b, off + 2, 114)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 102)
  + buf_set_byte(b, off + 5, 121)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 109)
  + buf_set_byte(b, off + 8, 97)
  + buf_set_byte(b, off + 9, 110)
  + buf_set_byte(b, off + 10, 105)
  + buf_set_byte(b, off + 11, 102)
  + buf_set_byte(b, off + 12, 101)
  + buf_set_byte(b, off + 13, 115)
  + buf_set_byte(b, off + 14, 116)
  + buf_set_byte(b, off + 15, 115);
effect(mmap)
fn lit_c_vall(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 118)
  + buf_set_byte(b, off + 1, 101)
  + buf_set_byte(b, off + 2, 114)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 102)
  + buf_set_byte(b, off + 5, 121)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 97)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 108)
  + buf_set_byte(b, off + 10, 45)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 120)
  + buf_set_byte(b, off + 13, 97)
  + buf_set_byte(b, off + 14, 109)
  + buf_set_byte(b, off + 15, 112)
  + buf_set_byte(b, off + 16, 108)
  + buf_set_byte(b, off + 17, 101)
  + buf_set_byte(b, off + 18, 115);
effect(mmap)
fn lit_c_vfil(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 118)
  + buf_set_byte(b, off + 1, 101)
  + buf_set_byte(b, off + 2, 114)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 102)
  + buf_set_byte(b, off + 5, 121)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 102)
  + buf_set_byte(b, off + 8, 105)
  + buf_set_byte(b, off + 9, 108)
  + buf_set_byte(b, off + 10, 101);
effect(mmap)
fn lit_c_bench(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 98)
  + buf_set_byte(b, off + 1, 101)
  + buf_set_byte(b, off + 2, 110)
  + buf_set_byte(b, off + 3, 99)
  + buf_set_byte(b, off + 4, 104);
effect(mmap)
fn lit_def_ex(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 101)
  + buf_set_byte(b, off + 1, 120)
  + buf_set_byte(b, off + 2, 97)
  + buf_set_byte(b, off + 3, 109)
  + buf_set_byte(b, off + 4, 112)
  + buf_set_byte(b, off + 5, 108)
  + buf_set_byte(b, off + 6, 101)
  + buf_set_byte(b, off + 7, 115);
effect(mmap)
fn lit_list_body(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 103)
  + buf_set_byte(b, off + 1, 115)
  + buf_set_byte(b, off + 2, 95)
  + buf_set_byte(b, off + 3, 101)
  + buf_set_byte(b, off + 4, 120)
  + buf_set_byte(b, off + 5, 97)
  + buf_set_byte(b, off + 6, 109)
  + buf_set_byte(b, off + 7, 112)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 101)
  + buf_set_byte(b, off + 10, 115)
  + buf_set_byte(b, off + 11, 95)
  + buf_set_byte(b, off + 12, 114)
  + buf_set_byte(b, off + 13, 117)
  + buf_set_byte(b, off + 14, 110)
  + buf_set_byte(b, off + 15, 110)
  + buf_set_byte(b, off + 16, 101)
  + buf_set_byte(b, off + 17, 114)
  + buf_set_byte(b, off + 18, 32)
  + buf_set_byte(b, off + 19, 114)
  + buf_set_byte(b, off + 20, 111)
  + buf_set_byte(b, off + 21, 117)
  + buf_set_byte(b, off + 22, 116)
  + buf_set_byte(b, off + 23, 101)
  + buf_set_byte(b, off + 24, 115)
  + buf_set_byte(b, off + 25, 61)
  + buf_set_byte(b, off + 26, 55)
  + buf_set_byte(b, off + 27, 32)
  + buf_set_byte(b, off + 28, 122)
  + buf_set_byte(b, off + 29, 101)
  + buf_set_byte(b, off + 30, 114)
  + buf_set_byte(b, off + 31, 111)
  + buf_set_byte(b, off + 32, 95)
  + buf_set_byte(b, off + 33, 108)
  + buf_set_byte(b, off + 34, 105)
  + buf_set_byte(b, off + 35, 98)
  + buf_set_byte(b, off + 36, 99)
  + buf_set_byte(b, off + 37, 61)
  + buf_set_byte(b, off + 38, 116)
  + buf_set_byte(b, off + 39, 114)
  + buf_set_byte(b, off + 40, 117)
  + buf_set_byte(b, off + 41, 101)
  + buf_set_byte(b, off + 42, 32)
  + buf_set_byte(b, off + 43, 111)
  + buf_set_byte(b, off + 44, 95)
  + buf_set_byte(b, off + 45, 110)
  + buf_set_byte(b, off + 46, 111)
  + buf_set_byte(b, off + 47, 102)
  + buf_set_byte(b, off + 48, 111)
  + buf_set_byte(b, off + 49, 108)
  + buf_set_byte(b, off + 50, 108)
  + buf_set_byte(b, off + 51, 111)
  + buf_set_byte(b, off + 52, 119)
  + buf_set_byte(b, off + 53, 61)
  + buf_set_byte(b, off + 54, 48)
  + buf_set_byte(b, off + 55, 52)
  + buf_set_byte(b, off + 56, 48)
  + buf_set_byte(b, off + 57, 48)
  + buf_set_byte(b, off + 58, 48)
  + buf_set_byte(b, off + 59, 48)
  + buf_set_byte(b, off + 60, 48)
  + buf_set_byte(b, off + 61, 10)
  + buf_set_byte(b, off + 62, 49)
  + buf_set_byte(b, off + 63, 58)
  + buf_set_byte(b, off + 64, 119)
  + buf_set_byte(b, off + 65, 97)
  + buf_set_byte(b, off + 66, 108)
  + buf_set_byte(b, off + 67, 108)
  + buf_set_byte(b, off + 68, 101)
  + buf_set_byte(b, off + 69, 116)
  + buf_set_byte(b, off + 70, 45)
  + buf_set_byte(b, off + 71, 111)
  + buf_set_byte(b, off + 72, 98)
  + buf_set_byte(b, off + 73, 115)
  + buf_set_byte(b, off + 74, 101)
  + buf_set_byte(b, off + 75, 114)
  + buf_set_byte(b, off + 76, 118)
  + buf_set_byte(b, off + 77, 101)
  + buf_set_byte(b, off + 78, 58)
  + buf_set_byte(b, off + 79, 52)
  + buf_set_byte(b, off + 80, 32)
  + buf_set_byte(b, off + 81, 111)
  + buf_set_byte(b, off + 82, 114)
  + buf_set_byte(b, off + 83, 97)
  + buf_set_byte(b, off + 84, 99)
  + buf_set_byte(b, off + 85, 108)
  + buf_set_byte(b, off + 86, 101)
  + buf_set_byte(b, off + 87, 32)
  + buf_set_byte(b, off + 88, 115)
  + buf_set_byte(b, off + 89, 99)
  + buf_set_byte(b, off + 90, 101)
  + buf_set_byte(b, off + 91, 110)
  + buf_set_byte(b, off + 92, 97)
  + buf_set_byte(b, off + 93, 114)
  + buf_set_byte(b, off + 94, 105)
  + buf_set_byte(b, off + 95, 111)
  + buf_set_byte(b, off + 96, 115)
  + buf_set_byte(b, off + 97, 32)
  + buf_set_byte(b, off + 98, 109)
  + buf_set_byte(b, off + 99, 97)
  + buf_set_byte(b, off + 100, 116)
  + buf_set_byte(b, off + 101, 99)
  + buf_set_byte(b, off + 102, 104)
  + buf_set_byte(b, off + 103, 105)
  + buf_set_byte(b, off + 104, 110)
  + buf_set_byte(b, off + 105, 103)
  + buf_set_byte(b, off + 106, 32)
  + buf_set_byte(b, off + 107, 101)
  + buf_set_byte(b, off + 108, 120)
  + buf_set_byte(b, off + 109, 97)
  + buf_set_byte(b, off + 110, 109)
  + buf_set_byte(b, off + 111, 112)
  + buf_set_byte(b, off + 112, 108)
  + buf_set_byte(b, off + 113, 101)
  + buf_set_byte(b, off + 114, 115)
  + buf_set_byte(b, off + 115, 47)
  + buf_set_byte(b, off + 116, 119)
  + buf_set_byte(b, off + 117, 97)
  + buf_set_byte(b, off + 118, 108)
  + buf_set_byte(b, off + 119, 108)
  + buf_set_byte(b, off + 120, 101)
  + buf_set_byte(b, off + 121, 116)
  + buf_set_byte(b, off + 122, 47)
  + buf_set_byte(b, off + 123, 111)
  + buf_set_byte(b, off + 124, 98)
  + buf_set_byte(b, off + 125, 115)
  + buf_set_byte(b, off + 126, 101)
  + buf_set_byte(b, off + 127, 114)
  + buf_set_byte(b, off + 128, 118)
  + buf_set_byte(b, off + 129, 101)
  + buf_set_byte(b, off + 130, 46)
  + buf_set_byte(b, off + 131, 109)
  + buf_set_byte(b, off + 132, 106)
  + buf_set_byte(b, off + 133, 115)
  + buf_set_byte(b, off + 134, 10)
  + buf_set_byte(b, off + 135, 50)
  + buf_set_byte(b, off + 136, 58)
  + buf_set_byte(b, off + 137, 99)
  + buf_set_byte(b, off + 138, 111)
  + buf_set_byte(b, off + 139, 110)
  + buf_set_byte(b, off + 140, 116)
  + buf_set_byte(b, off + 141, 114)
  + buf_set_byte(b, off + 142, 97)
  + buf_set_byte(b, off + 143, 99)
  + buf_set_byte(b, off + 144, 116)
  + buf_set_byte(b, off + 145, 45)
  + buf_set_byte(b, off + 146, 100)
  + buf_set_byte(b, off + 147, 101)
  + buf_set_byte(b, off + 148, 98)
  + buf_set_byte(b, off + 149, 105)
  + buf_set_byte(b, off + 150, 116)
  + buf_set_byte(b, off + 151, 32)
  + buf_set_byte(b, off + 152, 60)
  + buf_set_byte(b, off + 153, 98)
  + buf_set_byte(b, off + 154, 97)
  + buf_set_byte(b, off + 155, 108)
  + buf_set_byte(b, off + 156, 62)
  + buf_set_byte(b, off + 157, 32)
  + buf_set_byte(b, off + 158, 60)
  + buf_set_byte(b, off + 159, 97)
  + buf_set_byte(b, off + 160, 109)
  + buf_set_byte(b, off + 161, 116)
  + buf_set_byte(b, off + 162, 62)
  + buf_set_byte(b, off + 163, 58)
  + buf_set_byte(b, off + 164, 119)
  + buf_set_byte(b, off + 165, 97)
  + buf_set_byte(b, off + 166, 108)
  + buf_set_byte(b, off + 167, 108)
  + buf_set_byte(b, off + 168, 101)
  + buf_set_byte(b, off + 169, 116)
  + buf_set_byte(b, off + 170, 46)
  + buf_set_byte(b, off + 171, 100)
  + buf_set_byte(b, off + 172, 101)
  + buf_set_byte(b, off + 173, 98)
  + buf_set_byte(b, off + 174, 105)
  + buf_set_byte(b, off + 175, 116)
  + buf_set_byte(b, off + 176, 32)
  + buf_set_byte(b, off + 177, 109)
  + buf_set_byte(b, off + 178, 97)
  + buf_set_byte(b, off + 179, 116)
  + buf_set_byte(b, off + 180, 99)
  + buf_set_byte(b, off + 181, 104)
  + buf_set_byte(b, off + 182, 105)
  + buf_set_byte(b, off + 183, 110)
  + buf_set_byte(b, off + 184, 103)
  + buf_set_byte(b, off + 185, 32)
  + buf_set_byte(b, off + 186, 101)
  + buf_set_byte(b, off + 187, 120)
  + buf_set_byte(b, off + 188, 97)
  + buf_set_byte(b, off + 189, 109)
  + buf_set_byte(b, off + 190, 112)
  + buf_set_byte(b, off + 191, 108)
  + buf_set_byte(b, off + 192, 101)
  + buf_set_byte(b, off + 193, 115)
  + buf_set_byte(b, off + 194, 47)
  + buf_set_byte(b, off + 195, 99)
  + buf_set_byte(b, off + 196, 111)
  + buf_set_byte(b, off + 197, 110)
  + buf_set_byte(b, off + 198, 116)
  + buf_set_byte(b, off + 199, 114)
  + buf_set_byte(b, off + 200, 97)
  + buf_set_byte(b, off + 201, 99)
  + buf_set_byte(b, off + 202, 116)
  + buf_set_byte(b, off + 203, 115)
  + buf_set_byte(b, off + 204, 47)
  + buf_set_byte(b, off + 205, 111)
  + buf_set_byte(b, off + 206, 98)
  + buf_set_byte(b, off + 207, 115)
  + buf_set_byte(b, off + 208, 101)
  + buf_set_byte(b, off + 209, 114)
  + buf_set_byte(b, off + 210, 118)
  + buf_set_byte(b, off + 211, 101)
  + buf_set_byte(b, off + 212, 46)
  + buf_set_byte(b, off + 213, 109)
  + buf_set_byte(b, off + 214, 106)
  + buf_set_byte(b, off + 215, 115)
  + buf_set_byte(b, off + 216, 10)
  + buf_set_byte(b, off + 217, 51)
  + buf_set_byte(b, off + 218, 58)
  + buf_set_byte(b, off + 219, 99)
  + buf_set_byte(b, off + 220, 111)
  + buf_set_byte(b, off + 221, 110)
  + buf_set_byte(b, off + 222, 116)
  + buf_set_byte(b, off + 223, 114)
  + buf_set_byte(b, off + 224, 97)
  + buf_set_byte(b, off + 225, 99)
  + buf_set_byte(b, off + 226, 116)
  + buf_set_byte(b, off + 227, 45)
  + buf_set_byte(b, off + 228, 112)
  + buf_set_byte(b, off + 229, 114)
  + buf_set_byte(b, off + 230, 101)
  + buf_set_byte(b, off + 231, 118)
  + buf_set_byte(b, off + 232, 105)
  + buf_set_byte(b, off + 233, 101)
  + buf_set_byte(b, off + 234, 119)
  + buf_set_byte(b, off + 235, 32)
  + buf_set_byte(b, off + 236, 60)
  + buf_set_byte(b, off + 237, 98)
  + buf_set_byte(b, off + 238, 97)
  + buf_set_byte(b, off + 239, 108)
  + buf_set_byte(b, off + 240, 62)
  + buf_set_byte(b, off + 241, 32)
  + buf_set_byte(b, off + 242, 60)
  + buf_set_byte(b, off + 243, 97)
  + buf_set_byte(b, off + 244, 109)
  + buf_set_byte(b, off + 245, 116)
  + buf_set_byte(b, off + 246, 62)
  + buf_set_byte(b, off + 247, 58)
  + buf_set_byte(b, off + 248, 119)
  + buf_set_byte(b, off + 249, 97)
  + buf_set_byte(b, off + 250, 108)
  + buf_set_byte(b, off + 251, 108)
  + buf_set_byte(b, off + 252, 101)
  + buf_set_byte(b, off + 253, 116)
  + buf_set_byte(b, off + 254, 46)
  + buf_set_byte(b, off + 255, 112)
  + buf_set_byte(b, off + 256, 114)
  + buf_set_byte(b, off + 257, 101)
  + buf_set_byte(b, off + 258, 118)
  + buf_set_byte(b, off + 259, 105)
  + buf_set_byte(b, off + 260, 101)
  + buf_set_byte(b, off + 261, 119)
  + buf_set_byte(b, off + 262, 32)
  + buf_set_byte(b, off + 263, 115)
  + buf_set_byte(b, off + 264, 116)
  + buf_set_byte(b, off + 265, 114)
  + buf_set_byte(b, off + 266, 105)
  + buf_set_byte(b, off + 267, 110)
  + buf_set_byte(b, off + 268, 103)
  + buf_set_byte(b, off + 269, 32)
  + buf_set_byte(b, off + 270, 112)
  + buf_set_byte(b, off + 271, 114)
  + buf_set_byte(b, off + 272, 111)
  + buf_set_byte(b, off + 273, 106)
  + buf_set_byte(b, off + 274, 101)
  + buf_set_byte(b, off + 275, 99)
  + buf_set_byte(b, off + 276, 116)
  + buf_set_byte(b, off + 277, 105)
  + buf_set_byte(b, off + 278, 111)
  + buf_set_byte(b, off + 279, 110)
  + buf_set_byte(b, off + 280, 10)
  + buf_set_byte(b, off + 281, 52)
  + buf_set_byte(b, off + 282, 58)
  + buf_set_byte(b, off + 283, 118)
  + buf_set_byte(b, off + 284, 101)
  + buf_set_byte(b, off + 285, 114)
  + buf_set_byte(b, off + 286, 105)
  + buf_set_byte(b, off + 287, 102)
  + buf_set_byte(b, off + 288, 121)
  + buf_set_byte(b, off + 289, 45)
  + buf_set_byte(b, off + 290, 109)
  + buf_set_byte(b, off + 291, 97)
  + buf_set_byte(b, off + 292, 110)
  + buf_set_byte(b, off + 293, 105)
  + buf_set_byte(b, off + 294, 102)
  + buf_set_byte(b, off + 295, 101)
  + buf_set_byte(b, off + 296, 115)
  + buf_set_byte(b, off + 297, 116)
  + buf_set_byte(b, off + 298, 115)
  + buf_set_byte(b, off + 299, 32)
  + buf_set_byte(b, off + 300, 91)
  + buf_set_byte(b, off + 301, 101)
  + buf_set_byte(b, off + 302, 120)
  + buf_set_byte(b, off + 303, 97)
  + buf_set_byte(b, off + 304, 109)
  + buf_set_byte(b, off + 305, 112)
  + buf_set_byte(b, off + 306, 108)
  + buf_set_byte(b, off + 307, 101)
  + buf_set_byte(b, off + 308, 115)
  + buf_set_byte(b, off + 309, 95)
  + buf_set_byte(b, off + 310, 100)
  + buf_set_byte(b, off + 311, 105)
  + buf_set_byte(b, off + 312, 114)
  + buf_set_byte(b, off + 313, 93)
  + buf_set_byte(b, off + 314, 58)
  + buf_set_byte(b, off + 315, 118)
  + buf_set_byte(b, off + 316, 97)
  + buf_set_byte(b, off + 317, 108)
  + buf_set_byte(b, off + 318, 105)
  + buf_set_byte(b, off + 319, 100)
  + buf_set_byte(b, off + 320, 97)
  + buf_set_byte(b, off + 321, 116)
  + buf_set_byte(b, off + 322, 101)
  + buf_set_byte(b, off + 323, 32)
  + buf_set_byte(b, off + 324, 53)
  + buf_set_byte(b, off + 325, 32)
  + buf_set_byte(b, off + 326, 103)
  + buf_set_byte(b, off + 327, 115)
  + buf_set_byte(b, off + 328, 45)
  + buf_set_byte(b, off + 329, 99)
  + buf_set_byte(b, off + 330, 111)
  + buf_set_byte(b, off + 331, 100)
  + buf_set_byte(b, off + 332, 101)
  + buf_set_byte(b, off + 333, 46)
  + buf_set_byte(b, off + 334, 106)
  + buf_set_byte(b, off + 335, 115)
  + buf_set_byte(b, off + 336, 111)
  + buf_set_byte(b, off + 337, 110)
  + buf_set_byte(b, off + 338, 32)
  + buf_set_byte(b, off + 339, 43)
  + buf_set_byte(b, off + 340, 32)
  + buf_set_byte(b, off + 341, 111)
  + buf_set_byte(b, off + 342, 114)
  + buf_set_byte(b, off + 343, 97)
  + buf_set_byte(b, off + 344, 99)
  + buf_set_byte(b, off + 345, 108)
  + buf_set_byte(b, off + 346, 101)
  + buf_set_byte(b, off + 347, 32)
  + buf_set_byte(b, off + 348, 43)
  + buf_set_byte(b, off + 349, 32)
  + buf_set_byte(b, off + 350, 99)
  + buf_set_byte(b, off + 351, 111)
  + buf_set_byte(b, off + 352, 110)
  + buf_set_byte(b, off + 353, 116)
  + buf_set_byte(b, off + 354, 114)
  + buf_set_byte(b, off + 355, 97)
  + buf_set_byte(b, off + 356, 99)
  + buf_set_byte(b, off + 357, 116)
  + buf_set_byte(b, off + 358, 32)
  + buf_set_byte(b, off + 359, 74)
  + buf_set_byte(b, off + 360, 83)
  + buf_set_byte(b, off + 361, 79)
  + buf_set_byte(b, off + 362, 78)
  + buf_set_byte(b, off + 363, 10)
  + buf_set_byte(b, off + 364, 53)
  + buf_set_byte(b, off + 365, 58)
  + buf_set_byte(b, off + 366, 118)
  + buf_set_byte(b, off + 367, 101)
  + buf_set_byte(b, off + 368, 114)
  + buf_set_byte(b, off + 369, 105)
  + buf_set_byte(b, off + 370, 102)
  + buf_set_byte(b, off + 371, 121)
  + buf_set_byte(b, off + 372, 45)
  + buf_set_byte(b, off + 373, 102)
  + buf_set_byte(b, off + 374, 105)
  + buf_set_byte(b, off + 375, 108)
  + buf_set_byte(b, off + 376, 101)
  + buf_set_byte(b, off + 377, 32)
  + buf_set_byte(b, off + 378, 60)
  + buf_set_byte(b, off + 379, 112)
  + buf_set_byte(b, off + 380, 97)
  + buf_set_byte(b, off + 381, 116)
  + buf_set_byte(b, off + 382, 104)
  + buf_set_byte(b, off + 383, 62)
  + buf_set_byte(b, off + 384, 58)
  + buf_set_byte(b, off + 385, 79)
  + buf_set_byte(b, off + 386, 95)
  + buf_set_byte(b, off + 387, 78)
  + buf_set_byte(b, off + 388, 79)
  + buf_set_byte(b, off + 389, 70)
  + buf_set_byte(b, off + 390, 79)
  + buf_set_byte(b, off + 391, 76)
  + buf_set_byte(b, off + 392, 76)
  + buf_set_byte(b, off + 393, 79)
  + buf_set_byte(b, off + 394, 87)
  + buf_set_byte(b, off + 395, 32)
  + buf_set_byte(b, off + 396, 74)
  + buf_set_byte(b, off + 397, 83)
  + buf_set_byte(b, off + 398, 79)
  + buf_set_byte(b, off + 399, 78)
  + buf_set_byte(b, off + 400, 32)
  + buf_set_byte(b, off + 401, 118)
  + buf_set_byte(b, off + 402, 97)
  + buf_set_byte(b, off + 403, 108)
  + buf_set_byte(b, off + 404, 105)
  + buf_set_byte(b, off + 405, 100)
  + buf_set_byte(b, off + 406, 97)
  + buf_set_byte(b, off + 407, 116)
  + buf_set_byte(b, off + 408, 105)
  + buf_set_byte(b, off + 409, 111)
  + buf_set_byte(b, off + 410, 110)
  + buf_set_byte(b, off + 411, 32)
  + buf_set_byte(b, off + 412, 43)
  + buf_set_byte(b, off + 413, 32)
  + buf_set_byte(b, off + 414, 102)
  + buf_set_byte(b, off + 415, 110)
  + buf_set_byte(b, off + 416, 118)
  + buf_set_byte(b, off + 417, 49)
  + buf_set_byte(b, off + 418, 97)
  + buf_set_byte(b, off + 419, 54)
  + buf_set_byte(b, off + 420, 52)
  + buf_set_byte(b, off + 421, 10)
  + buf_set_byte(b, off + 422, 54)
  + buf_set_byte(b, off + 423, 58)
  + buf_set_byte(b, off + 424, 98)
  + buf_set_byte(b, off + 425, 101)
  + buf_set_byte(b, off + 426, 110)
  + buf_set_byte(b, off + 427, 99)
  + buf_set_byte(b, off + 428, 104)
  + buf_set_byte(b, off + 429, 32)
  + buf_set_byte(b, off + 430, 91)
  + buf_set_byte(b, off + 431, 105)
  + buf_set_byte(b, off + 432, 116)
  + buf_set_byte(b, off + 433, 101)
  + buf_set_byte(b, off + 434, 114)
  + buf_set_byte(b, off + 435, 115)
  + buf_set_byte(b, off + 436, 93)
  + buf_set_byte(b, off + 437, 58)
  + buf_set_byte(b, off + 438, 109)
  + buf_set_byte(b, off + 439, 111)
  + buf_set_byte(b, off + 440, 110)
  + buf_set_byte(b, off + 441, 111)
  + buf_set_byte(b, off + 442, 116)
  + buf_set_byte(b, off + 443, 111)
  + buf_set_byte(b, off + 444, 110)
  + buf_set_byte(b, off + 445, 105)
  + buf_set_byte(b, off + 446, 99)
  + buf_set_byte(b, off + 447, 45)
  + buf_set_byte(b, off + 448, 99)
  + buf_set_byte(b, off + 449, 108)
  + buf_set_byte(b, off + 450, 111)
  + buf_set_byte(b, off + 451, 99)
  + buf_set_byte(b, off + 452, 107)
  + buf_set_byte(b, off + 453, 32)
  + buf_set_byte(b, off + 454, 112)
  + buf_set_byte(b, off + 455, 117)
  + buf_set_byte(b, off + 456, 114)
  + buf_set_byte(b, off + 457, 101)
  + buf_set_byte(b, off + 458, 45)
  + buf_set_byte(b, off + 459, 71)
  + buf_set_byte(b, off + 460, 83)
  + buf_set_byte(b, off + 461, 32)
  + buf_set_byte(b, off + 462, 119)
  + buf_set_byte(b, off + 463, 97)
  + buf_set_byte(b, off + 464, 108)
  + buf_set_byte(b, off + 465, 108)
  + buf_set_byte(b, off + 466, 101)
  + buf_set_byte(b, off + 467, 116)
  + buf_set_byte(b, off + 468, 43)
  + buf_set_byte(b, off + 469, 102)
  + buf_set_byte(b, off + 470, 110)
  + buf_set_byte(b, off + 471, 118)
  + buf_set_byte(b, off + 472, 49)
  + buf_set_byte(b, off + 473, 97)
  + buf_set_byte(b, off + 474, 54)
  + buf_set_byte(b, off + 475, 52)
  + buf_set_byte(b, off + 476, 32)
  + buf_set_byte(b, off + 477, 109)
  + buf_set_byte(b, off + 478, 105)
  + buf_set_byte(b, off + 479, 99)
  + buf_set_byte(b, off + 480, 114)
  + buf_set_byte(b, off + 481, 111)
  + buf_set_byte(b, off + 482, 45)
  + buf_set_byte(b, off + 483, 98)
  + buf_set_byte(b, off + 484, 101)
  + buf_set_byte(b, off + 485, 110)
  + buf_set_byte(b, off + 486, 99)
  + buf_set_byte(b, off + 487, 104)
  + buf_set_byte(b, off + 488, 109)
  + buf_set_byte(b, off + 489, 97)
  + buf_set_byte(b, off + 490, 114)
  + buf_set_byte(b, off + 491, 107)
  + buf_set_byte(b, off + 492, 10)
  + buf_set_byte(b, off + 493, 55)
  + buf_set_byte(b, off + 494, 58)
  + buf_set_byte(b, off + 495, 118)
  + buf_set_byte(b, off + 496, 101)
  + buf_set_byte(b, off + 497, 114)
  + buf_set_byte(b, off + 498, 105)
  + buf_set_byte(b, off + 499, 102)
  + buf_set_byte(b, off + 500, 121)
  + buf_set_byte(b, off + 501, 45)
  + buf_set_byte(b, off + 502, 97)
  + buf_set_byte(b, off + 503, 108)
  + buf_set_byte(b, off + 504, 108)
  + buf_set_byte(b, off + 505, 45)
  + buf_set_byte(b, off + 506, 101)
  + buf_set_byte(b, off + 507, 120)
  + buf_set_byte(b, off + 508, 97)
  + buf_set_byte(b, off + 509, 109)
  + buf_set_byte(b, off + 510, 112)
  + buf_set_byte(b, off + 511, 108)
  + buf_set_byte(b, off + 512, 101)
  + buf_set_byte(b, off + 513, 115)
  + buf_set_byte(b, off + 514, 32)
  + buf_set_byte(b, off + 515, 91)
  + buf_set_byte(b, off + 516, 101)
  + buf_set_byte(b, off + 517, 120)
  + buf_set_byte(b, off + 518, 97)
  + buf_set_byte(b, off + 519, 109)
  + buf_set_byte(b, off + 520, 112)
  + buf_set_byte(b, off + 521, 108)
  + buf_set_byte(b, off + 522, 101)
  + buf_set_byte(b, off + 523, 115)
  + buf_set_byte(b, off + 524, 95)
  + buf_set_byte(b, off + 525, 100)
  + buf_set_byte(b, off + 526, 105)
  + buf_set_byte(b, off + 527, 114)
  + buf_set_byte(b, off + 528, 93)
  + buf_set_byte(b, off + 529, 58)
  + buf_set_byte(b, off + 530, 118)
  + buf_set_byte(b, off + 531, 97)
  + buf_set_byte(b, off + 532, 108)
  + buf_set_byte(b, off + 533, 105)
  + buf_set_byte(b, off + 534, 100)
  + buf_set_byte(b, off + 535, 97)
  + buf_set_byte(b, off + 536, 116)
  + buf_set_byte(b, off + 537, 101)
  + buf_set_byte(b, off + 538, 32)
  + buf_set_byte(b, off + 539, 97)
  + buf_set_byte(b, off + 540, 108)
  + buf_set_byte(b, off + 541, 108)
  + buf_set_byte(b, off + 542, 32)
  + buf_set_byte(b, off + 543, 50)
  + buf_set_byte(b, off + 544, 50)
  + buf_set_byte(b, off + 545, 32)
  + buf_set_byte(b, off + 546, 74)
  + buf_set_byte(b, off + 547, 83)
  + buf_set_byte(b, off + 548, 79)
  + buf_set_byte(b, off + 549, 78)
  + buf_set_byte(b, off + 550, 32)
  + buf_set_byte(b, off + 551, 43)
  + buf_set_byte(b, off + 552, 32)
  + buf_set_byte(b, off + 553, 49)
  + buf_set_byte(b, off + 554, 48)
  + buf_set_byte(b, off + 555, 32)
  + buf_set_byte(b, off + 556, 115)
  + buf_set_byte(b, off + 557, 117)
  + buf_set_byte(b, off + 558, 98)
  + buf_set_byte(b, off + 559, 100)
  + buf_set_byte(b, off + 560, 105)
  + buf_set_byte(b, off + 561, 114)
  + buf_set_byte(b, off + 562, 32)
  + buf_set_byte(b, off + 563, 101)
  + buf_set_byte(b, off + 564, 110)
  + buf_set_byte(b, off + 565, 116)
  + buf_set_byte(b, off + 566, 114)
  + buf_set_byte(b, off + 567, 105)
  + buf_set_byte(b, off + 568, 101)
  + buf_set_byte(b, off + 569, 115)
  + buf_set_byte(b, off + 570, 10);
effect(mmap)
fn lit_wobs_h(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 123)
  + buf_set_byte(b, off + 1, 34)
  + buf_set_byte(b, off + 2, 115)
  + buf_set_byte(b, off + 3, 99)
  + buf_set_byte(b, off + 4, 104)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 109)
  + buf_set_byte(b, off + 7, 97)
  + buf_set_byte(b, off + 8, 34)
  + buf_set_byte(b, off + 9, 58)
  + buf_set_byte(b, off + 10, 34)
  + buf_set_byte(b, off + 11, 103)
  + buf_set_byte(b, off + 12, 115)
  + buf_set_byte(b, off + 13, 45)
  + buf_set_byte(b, off + 14, 99)
  + buf_set_byte(b, off + 15, 111)
  + buf_set_byte(b, off + 16, 100)
  + buf_set_byte(b, off + 17, 101)
  + buf_set_byte(b, off + 18, 47)
  + buf_set_byte(b, off + 19, 111)
  + buf_set_byte(b, off + 20, 98)
  + buf_set_byte(b, off + 21, 115)
  + buf_set_byte(b, off + 22, 101)
  + buf_set_byte(b, off + 23, 114)
  + buf_set_byte(b, off + 24, 118)
  + buf_set_byte(b, off + 25, 97)
  + buf_set_byte(b, off + 26, 116)
  + buf_set_byte(b, off + 27, 105)
  + buf_set_byte(b, off + 28, 111)
  + buf_set_byte(b, off + 29, 110)
  + buf_set_byte(b, off + 30, 115)
  + buf_set_byte(b, off + 31, 45)
  + buf_set_byte(b, off + 32, 118)
  + buf_set_byte(b, off + 33, 49)
  + buf_set_byte(b, off + 34, 34)
  + buf_set_byte(b, off + 35, 44)
  + buf_set_byte(b, off + 36, 34)
  + buf_set_byte(b, off + 37, 115)
  + buf_set_byte(b, off + 38, 99)
  + buf_set_byte(b, off + 39, 101)
  + buf_set_byte(b, off + 40, 110)
  + buf_set_byte(b, off + 41, 97)
  + buf_set_byte(b, off + 42, 114)
  + buf_set_byte(b, off + 43, 105)
  + buf_set_byte(b, off + 44, 111)
  + buf_set_byte(b, off + 45, 115)
  + buf_set_byte(b, off + 46, 34)
  + buf_set_byte(b, off + 47, 58)
  + buf_set_byte(b, off + 48, 91)
  + buf_set_byte(b, off + 49, 123)
  + buf_set_byte(b, off + 50, 34)
  + buf_set_byte(b, off + 51, 105)
  + buf_set_byte(b, off + 52, 100)
  + buf_set_byte(b, off + 53, 34)
  + buf_set_byte(b, off + 54, 58)
  + buf_set_byte(b, off + 55, 34)
  + buf_set_byte(b, off + 56, 100)
  + buf_set_byte(b, off + 57, 101)
  + buf_set_byte(b, off + 58, 98)
  + buf_set_byte(b, off + 59, 105)
  + buf_set_byte(b, off + 60, 116)
  + buf_set_byte(b, off + 61, 45)
  + buf_set_byte(b, off + 62, 112)
  + buf_set_byte(b, off + 63, 111)
  + buf_set_byte(b, off + 64, 115)
  + buf_set_byte(b, off + 65, 105)
  + buf_set_byte(b, off + 66, 116)
  + buf_set_byte(b, off + 67, 105)
  + buf_set_byte(b, off + 68, 118)
  + buf_set_byte(b, off + 69, 101)
  + buf_set_byte(b, off + 70, 34)
  + buf_set_byte(b, off + 71, 44)
  + buf_set_byte(b, off + 72, 34)
  + buf_set_byte(b, off + 73, 111)
  + buf_set_byte(b, off + 74, 117)
  + buf_set_byte(b, off + 75, 116)
  + buf_set_byte(b, off + 76, 99)
  + buf_set_byte(b, off + 77, 111)
  + buf_set_byte(b, off + 78, 109)
  + buf_set_byte(b, off + 79, 101)
  + buf_set_byte(b, off + 80, 34)
  + buf_set_byte(b, off + 81, 58)
  + buf_set_byte(b, off + 82, 123)
  + buf_set_byte(b, off + 83, 34)
  + buf_set_byte(b, off + 84, 107)
  + buf_set_byte(b, off + 85, 105)
  + buf_set_byte(b, off + 86, 110)
  + buf_set_byte(b, off + 87, 100)
  + buf_set_byte(b, off + 88, 34)
  + buf_set_byte(b, off + 89, 58)
  + buf_set_byte(b, off + 90, 34)
  + buf_set_byte(b, off + 91, 114)
  + buf_set_byte(b, off + 92, 101)
  + buf_set_byte(b, off + 93, 116)
  + buf_set_byte(b, off + 94, 117)
  + buf_set_byte(b, off + 95, 114)
  + buf_set_byte(b, off + 96, 110)
  + buf_set_byte(b, off + 97, 34)
  + buf_set_byte(b, off + 98, 44)
  + buf_set_byte(b, off + 99, 34)
  + buf_set_byte(b, off + 100, 118)
  + buf_set_byte(b, off + 101, 97)
  + buf_set_byte(b, off + 102, 108)
  + buf_set_byte(b, off + 103, 117)
  + buf_set_byte(b, off + 104, 101)
  + buf_set_byte(b, off + 105, 34)
  + buf_set_byte(b, off + 106, 58);
effect(mmap)
fn lit_wobs_m(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 125)
  + buf_set_byte(b, off + 1, 125)
  + buf_set_byte(b, off + 2, 44)
  + buf_set_byte(b, off + 3, 123)
  + buf_set_byte(b, off + 4, 34)
  + buf_set_byte(b, off + 5, 105)
  + buf_set_byte(b, off + 6, 100)
  + buf_set_byte(b, off + 7, 34)
  + buf_set_byte(b, off + 8, 58)
  + buf_set_byte(b, off + 9, 34)
  + buf_set_byte(b, off + 10, 114)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 106)
  + buf_set_byte(b, off + 13, 101)
  + buf_set_byte(b, off + 14, 99)
  + buf_set_byte(b, off + 15, 116)
  + buf_set_byte(b, off + 16, 45)
  + buf_set_byte(b, off + 17, 111)
  + buf_set_byte(b, off + 18, 118)
  + buf_set_byte(b, off + 19, 101)
  + buf_set_byte(b, off + 20, 114)
  + buf_set_byte(b, off + 21, 100)
  + buf_set_byte(b, off + 22, 114)
  + buf_set_byte(b, off + 23, 97)
  + buf_set_byte(b, off + 24, 119)
  + buf_set_byte(b, off + 25, 34)
  + buf_set_byte(b, off + 26, 44)
  + buf_set_byte(b, off + 27, 34)
  + buf_set_byte(b, off + 28, 111)
  + buf_set_byte(b, off + 29, 117)
  + buf_set_byte(b, off + 30, 116)
  + buf_set_byte(b, off + 31, 99)
  + buf_set_byte(b, off + 32, 111)
  + buf_set_byte(b, off + 33, 109)
  + buf_set_byte(b, off + 34, 101)
  + buf_set_byte(b, off + 35, 34)
  + buf_set_byte(b, off + 36, 58)
  + buf_set_byte(b, off + 37, 123)
  + buf_set_byte(b, off + 38, 34)
  + buf_set_byte(b, off + 39, 107)
  + buf_set_byte(b, off + 40, 105)
  + buf_set_byte(b, off + 41, 110)
  + buf_set_byte(b, off + 42, 100)
  + buf_set_byte(b, off + 43, 34)
  + buf_set_byte(b, off + 44, 58)
  + buf_set_byte(b, off + 45, 34)
  + buf_set_byte(b, off + 46, 116)
  + buf_set_byte(b, off + 47, 104)
  + buf_set_byte(b, off + 48, 114)
  + buf_set_byte(b, off + 49, 111)
  + buf_set_byte(b, off + 50, 119)
  + buf_set_byte(b, off + 51, 34)
  + buf_set_byte(b, off + 52, 44)
  + buf_set_byte(b, off + 53, 34)
  + buf_set_byte(b, off + 54, 110)
  + buf_set_byte(b, off + 55, 97)
  + buf_set_byte(b, off + 56, 109)
  + buf_set_byte(b, off + 57, 101)
  + buf_set_byte(b, off + 58, 34)
  + buf_set_byte(b, off + 59, 58)
  + buf_set_byte(b, off + 60, 34)
  + buf_set_byte(b, off + 61, 69)
  + buf_set_byte(b, off + 62, 114)
  + buf_set_byte(b, off + 63, 114)
  + buf_set_byte(b, off + 64, 111)
  + buf_set_byte(b, off + 65, 114)
  + buf_set_byte(b, off + 66, 34)
  + buf_set_byte(b, off + 67, 44)
  + buf_set_byte(b, off + 68, 34)
  + buf_set_byte(b, off + 69, 109)
  + buf_set_byte(b, off + 70, 101)
  + buf_set_byte(b, off + 71, 115)
  + buf_set_byte(b, off + 72, 115)
  + buf_set_byte(b, off + 73, 97)
  + buf_set_byte(b, off + 74, 103)
  + buf_set_byte(b, off + 75, 101)
  + buf_set_byte(b, off + 76, 34)
  + buf_set_byte(b, off + 77, 58)
  + buf_set_byte(b, off + 78, 34)
  + buf_set_byte(b, off + 79, 105)
  + buf_set_byte(b, off + 80, 110)
  + buf_set_byte(b, off + 81, 118)
  + buf_set_byte(b, off + 82, 97)
  + buf_set_byte(b, off + 83, 108)
  + buf_set_byte(b, off + 84, 105)
  + buf_set_byte(b, off + 85, 100)
  + buf_set_byte(b, off + 86, 32)
  + buf_set_byte(b, off + 87, 100)
  + buf_set_byte(b, off + 88, 101)
  + buf_set_byte(b, off + 89, 98)
  + buf_set_byte(b, off + 90, 105)
  + buf_set_byte(b, off + 91, 116)
  + buf_set_byte(b, off + 92, 34)
  + buf_set_byte(b, off + 93, 125)
  + buf_set_byte(b, off + 94, 125)
  + buf_set_byte(b, off + 95, 44)
  + buf_set_byte(b, off + 96, 123)
  + buf_set_byte(b, off + 97, 34)
  + buf_set_byte(b, off + 98, 105)
  + buf_set_byte(b, off + 99, 100)
  + buf_set_byte(b, off + 100, 34)
  + buf_set_byte(b, off + 101, 58)
  + buf_set_byte(b, off + 102, 34)
  + buf_set_byte(b, off + 103, 114)
  + buf_set_byte(b, off + 104, 101)
  + buf_set_byte(b, off + 105, 106)
  + buf_set_byte(b, off + 106, 101)
  + buf_set_byte(b, off + 107, 99)
  + buf_set_byte(b, off + 108, 116)
  + buf_set_byte(b, off + 109, 45)
  + buf_set_byte(b, off + 110, 110)
  + buf_set_byte(b, off + 111, 101)
  + buf_set_byte(b, off + 112, 103)
  + buf_set_byte(b, off + 113, 97)
  + buf_set_byte(b, off + 114, 116)
  + buf_set_byte(b, off + 115, 105)
  + buf_set_byte(b, off + 116, 118)
  + buf_set_byte(b, off + 117, 101)
  + buf_set_byte(b, off + 118, 45)
  + buf_set_byte(b, off + 119, 97)
  + buf_set_byte(b, off + 120, 109)
  + buf_set_byte(b, off + 121, 111)
  + buf_set_byte(b, off + 122, 117)
  + buf_set_byte(b, off + 123, 110)
  + buf_set_byte(b, off + 124, 116)
  + buf_set_byte(b, off + 125, 34)
  + buf_set_byte(b, off + 126, 44)
  + buf_set_byte(b, off + 127, 34)
  + buf_set_byte(b, off + 128, 111)
  + buf_set_byte(b, off + 129, 117)
  + buf_set_byte(b, off + 130, 116)
  + buf_set_byte(b, off + 131, 99)
  + buf_set_byte(b, off + 132, 111)
  + buf_set_byte(b, off + 133, 109)
  + buf_set_byte(b, off + 134, 101)
  + buf_set_byte(b, off + 135, 34)
  + buf_set_byte(b, off + 136, 58)
  + buf_set_byte(b, off + 137, 123)
  + buf_set_byte(b, off + 138, 34)
  + buf_set_byte(b, off + 139, 107)
  + buf_set_byte(b, off + 140, 105)
  + buf_set_byte(b, off + 141, 110)
  + buf_set_byte(b, off + 142, 100)
  + buf_set_byte(b, off + 143, 34)
  + buf_set_byte(b, off + 144, 58)
  + buf_set_byte(b, off + 145, 34)
  + buf_set_byte(b, off + 146, 116)
  + buf_set_byte(b, off + 147, 104)
  + buf_set_byte(b, off + 148, 114)
  + buf_set_byte(b, off + 149, 111)
  + buf_set_byte(b, off + 150, 119)
  + buf_set_byte(b, off + 151, 34)
  + buf_set_byte(b, off + 152, 44)
  + buf_set_byte(b, off + 153, 34)
  + buf_set_byte(b, off + 154, 110)
  + buf_set_byte(b, off + 155, 97)
  + buf_set_byte(b, off + 156, 109)
  + buf_set_byte(b, off + 157, 101)
  + buf_set_byte(b, off + 158, 34)
  + buf_set_byte(b, off + 159, 58)
  + buf_set_byte(b, off + 160, 34)
  + buf_set_byte(b, off + 161, 69)
  + buf_set_byte(b, off + 162, 114)
  + buf_set_byte(b, off + 163, 114)
  + buf_set_byte(b, off + 164, 111)
  + buf_set_byte(b, off + 165, 114)
  + buf_set_byte(b, off + 166, 34)
  + buf_set_byte(b, off + 167, 44)
  + buf_set_byte(b, off + 168, 34)
  + buf_set_byte(b, off + 169, 109)
  + buf_set_byte(b, off + 170, 101)
  + buf_set_byte(b, off + 171, 115)
  + buf_set_byte(b, off + 172, 115)
  + buf_set_byte(b, off + 173, 97)
  + buf_set_byte(b, off + 174, 103)
  + buf_set_byte(b, off + 175, 101)
  + buf_set_byte(b, off + 176, 34)
  + buf_set_byte(b, off + 177, 58)
  + buf_set_byte(b, off + 178, 34)
  + buf_set_byte(b, off + 179, 105)
  + buf_set_byte(b, off + 180, 110)
  + buf_set_byte(b, off + 181, 118)
  + buf_set_byte(b, off + 182, 97)
  + buf_set_byte(b, off + 183, 108)
  + buf_set_byte(b, off + 184, 105)
  + buf_set_byte(b, off + 185, 100)
  + buf_set_byte(b, off + 186, 32)
  + buf_set_byte(b, off + 187, 100)
  + buf_set_byte(b, off + 188, 101)
  + buf_set_byte(b, off + 189, 98)
  + buf_set_byte(b, off + 190, 105)
  + buf_set_byte(b, off + 191, 116)
  + buf_set_byte(b, off + 192, 34)
  + buf_set_byte(b, off + 193, 125)
  + buf_set_byte(b, off + 194, 125)
  + buf_set_byte(b, off + 195, 44)
  + buf_set_byte(b, off + 196, 123)
  + buf_set_byte(b, off + 197, 34)
  + buf_set_byte(b, off + 198, 105)
  + buf_set_byte(b, off + 199, 100)
  + buf_set_byte(b, off + 200, 34)
  + buf_set_byte(b, off + 201, 58)
  + buf_set_byte(b, off + 202, 34)
  + buf_set_byte(b, off + 203, 112)
  + buf_set_byte(b, off + 204, 114)
  + buf_set_byte(b, off + 205, 101)
  + buf_set_byte(b, off + 206, 118)
  + buf_set_byte(b, off + 207, 105)
  + buf_set_byte(b, off + 208, 101)
  + buf_set_byte(b, off + 209, 119)
  + buf_set_byte(b, off + 210, 45)
  + buf_set_byte(b, off + 211, 114)
  + buf_set_byte(b, off + 212, 101)
  + buf_set_byte(b, off + 213, 102)
  + buf_set_byte(b, off + 214, 108)
  + buf_set_byte(b, off + 215, 101)
  + buf_set_byte(b, off + 216, 99)
  + buf_set_byte(b, off + 217, 116)
  + buf_set_byte(b, off + 218, 115)
  + buf_set_byte(b, off + 219, 45)
  + buf_set_byte(b, off + 220, 116)
  + buf_set_byte(b, off + 221, 114)
  + buf_set_byte(b, off + 222, 97)
  + buf_set_byte(b, off + 223, 110)
  + buf_set_byte(b, off + 224, 115)
  + buf_set_byte(b, off + 225, 102)
  + buf_set_byte(b, off + 226, 101)
  + buf_set_byte(b, off + 227, 114)
  + buf_set_byte(b, off + 228, 34)
  + buf_set_byte(b, off + 229, 44)
  + buf_set_byte(b, off + 230, 34)
  + buf_set_byte(b, off + 231, 111)
  + buf_set_byte(b, off + 232, 117)
  + buf_set_byte(b, off + 233, 116)
  + buf_set_byte(b, off + 234, 99)
  + buf_set_byte(b, off + 235, 111)
  + buf_set_byte(b, off + 236, 109)
  + buf_set_byte(b, off + 237, 101)
  + buf_set_byte(b, off + 238, 34)
  + buf_set_byte(b, off + 239, 58)
  + buf_set_byte(b, off + 240, 123)
  + buf_set_byte(b, off + 241, 34)
  + buf_set_byte(b, off + 242, 107)
  + buf_set_byte(b, off + 243, 105)
  + buf_set_byte(b, off + 244, 110)
  + buf_set_byte(b, off + 245, 100)
  + buf_set_byte(b, off + 246, 34)
  + buf_set_byte(b, off + 247, 58)
  + buf_set_byte(b, off + 248, 34)
  + buf_set_byte(b, off + 249, 114)
  + buf_set_byte(b, off + 250, 101)
  + buf_set_byte(b, off + 251, 116)
  + buf_set_byte(b, off + 252, 117)
  + buf_set_byte(b, off + 253, 114)
  + buf_set_byte(b, off + 254, 110)
  + buf_set_byte(b, off + 255, 34)
  + buf_set_byte(b, off + 256, 44)
  + buf_set_byte(b, off + 257, 34)
  + buf_set_byte(b, off + 258, 118)
  + buf_set_byte(b, off + 259, 97)
  + buf_set_byte(b, off + 260, 108)
  + buf_set_byte(b, off + 261, 117)
  + buf_set_byte(b, off + 262, 101)
  + buf_set_byte(b, off + 263, 34)
  + buf_set_byte(b, off + 264, 58)
  + buf_set_byte(b, off + 265, 34);
effect(mmap)
fn lit_wobs_t(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 34)
  + buf_set_byte(b, off + 1, 125)
  + buf_set_byte(b, off + 2, 125)
  + buf_set_byte(b, off + 3, 93)
  + buf_set_byte(b, off + 4, 125)
  + buf_set_byte(b, off + 5, 10);
effect(mmap)
fn lit_c_throw(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 123)
  + buf_set_byte(b, off + 1, 34)
  + buf_set_byte(b, off + 2, 107)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 110)
  + buf_set_byte(b, off + 5, 100)
  + buf_set_byte(b, off + 6, 34)
  + buf_set_byte(b, off + 7, 58)
  + buf_set_byte(b, off + 8, 34)
  + buf_set_byte(b, off + 9, 116)
  + buf_set_byte(b, off + 10, 104)
  + buf_set_byte(b, off + 11, 114)
  + buf_set_byte(b, off + 12, 111)
  + buf_set_byte(b, off + 13, 119)
  + buf_set_byte(b, off + 14, 34)
  + buf_set_byte(b, off + 15, 44)
  + buf_set_byte(b, off + 16, 34)
  + buf_set_byte(b, off + 17, 110)
  + buf_set_byte(b, off + 18, 97)
  + buf_set_byte(b, off + 19, 109)
  + buf_set_byte(b, off + 20, 101)
  + buf_set_byte(b, off + 21, 34)
  + buf_set_byte(b, off + 22, 58)
  + buf_set_byte(b, off + 23, 34)
  + buf_set_byte(b, off + 24, 73)
  + buf_set_byte(b, off + 25, 110)
  + buf_set_byte(b, off + 26, 118)
  + buf_set_byte(b, off + 27, 97)
  + buf_set_byte(b, off + 28, 108)
  + buf_set_byte(b, off + 29, 105)
  + buf_set_byte(b, off + 30, 100)
  + buf_set_byte(b, off + 31, 68)
  + buf_set_byte(b, off + 32, 101)
  + buf_set_byte(b, off + 33, 98)
  + buf_set_byte(b, off + 34, 105)
  + buf_set_byte(b, off + 35, 116)
  + buf_set_byte(b, off + 36, 34)
  + buf_set_byte(b, off + 37, 44)
  + buf_set_byte(b, off + 38, 34)
  + buf_set_byte(b, off + 39, 109)
  + buf_set_byte(b, off + 40, 101)
  + buf_set_byte(b, off + 41, 115)
  + buf_set_byte(b, off + 42, 115)
  + buf_set_byte(b, off + 43, 97)
  + buf_set_byte(b, off + 44, 103)
  + buf_set_byte(b, off + 45, 101)
  + buf_set_byte(b, off + 46, 34)
  + buf_set_byte(b, off + 47, 58)
  + buf_set_byte(b, off + 48, 34)
  + buf_set_byte(b, off + 49, 105)
  + buf_set_byte(b, off + 50, 110)
  + buf_set_byte(b, off + 51, 118)
  + buf_set_byte(b, off + 52, 97)
  + buf_set_byte(b, off + 53, 108)
  + buf_set_byte(b, off + 54, 105)
  + buf_set_byte(b, off + 55, 100)
  + buf_set_byte(b, off + 56, 32)
  + buf_set_byte(b, off + 57, 100)
  + buf_set_byte(b, off + 58, 101)
  + buf_set_byte(b, off + 59, 98)
  + buf_set_byte(b, off + 60, 105)
  + buf_set_byte(b, off + 61, 116)
  + buf_set_byte(b, off + 62, 34)
  + buf_set_byte(b, off + 63, 125)
  + buf_set_byte(b, off + 64, 10);
effect(mmap)
fn lit_c_ret_n(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 123)
  + buf_set_byte(b, off + 1, 34)
  + buf_set_byte(b, off + 2, 107)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 110)
  + buf_set_byte(b, off + 5, 100)
  + buf_set_byte(b, off + 6, 34)
  + buf_set_byte(b, off + 7, 58)
  + buf_set_byte(b, off + 8, 34)
  + buf_set_byte(b, off + 9, 114)
  + buf_set_byte(b, off + 10, 101)
  + buf_set_byte(b, off + 11, 116)
  + buf_set_byte(b, off + 12, 117)
  + buf_set_byte(b, off + 13, 114)
  + buf_set_byte(b, off + 14, 110)
  + buf_set_byte(b, off + 15, 34)
  + buf_set_byte(b, off + 16, 44)
  + buf_set_byte(b, off + 17, 34)
  + buf_set_byte(b, off + 18, 118)
  + buf_set_byte(b, off + 19, 97)
  + buf_set_byte(b, off + 20, 108)
  + buf_set_byte(b, off + 21, 117)
  + buf_set_byte(b, off + 22, 101)
  + buf_set_byte(b, off + 23, 34)
  + buf_set_byte(b, off + 24, 58);
effect(mmap)
fn lit_c_ret_s(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 123)
  + buf_set_byte(b, off + 1, 34)
  + buf_set_byte(b, off + 2, 107)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 110)
  + buf_set_byte(b, off + 5, 100)
  + buf_set_byte(b, off + 6, 34)
  + buf_set_byte(b, off + 7, 58)
  + buf_set_byte(b, off + 8, 34)
  + buf_set_byte(b, off + 9, 114)
  + buf_set_byte(b, off + 10, 101)
  + buf_set_byte(b, off + 11, 116)
  + buf_set_byte(b, off + 12, 117)
  + buf_set_byte(b, off + 13, 114)
  + buf_set_byte(b, off + 14, 110)
  + buf_set_byte(b, off + 15, 34)
  + buf_set_byte(b, off + 16, 44)
  + buf_set_byte(b, off + 17, 34)
  + buf_set_byte(b, off + 18, 118)
  + buf_set_byte(b, off + 19, 97)
  + buf_set_byte(b, off + 20, 108)
  + buf_set_byte(b, off + 21, 117)
  + buf_set_byte(b, off + 22, 101)
  + buf_set_byte(b, off + 23, 34)
  + buf_set_byte(b, off + 24, 58)
  + buf_set_byte(b, off + 25, 34);
effect(mmap)
fn lit_c_end_n(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 125)
  + buf_set_byte(b, off + 1, 10);
effect(mmap)
fn lit_c_end_s(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 34)
  + buf_set_byte(b, off + 1, 125)
  + buf_set_byte(b, off + 2, 10);
effect(mmap)
fn lit_err_args(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 82)
  + buf_set_byte(b, off + 2, 82)
  + buf_set_byte(b, off + 3, 95)
  + buf_set_byte(b, off + 4, 65)
  + buf_set_byte(b, off + 5, 82)
  + buf_set_byte(b, off + 6, 71)
  + buf_set_byte(b, off + 7, 83)
  + buf_set_byte(b, off + 8, 10);
effect(mmap)
fn lit_err_unk(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 82)
  + buf_set_byte(b, off + 2, 82)
  + buf_set_byte(b, off + 3, 95)
  + buf_set_byte(b, off + 4, 85)
  + buf_set_byte(b, off + 5, 78)
  + buf_set_byte(b, off + 6, 75)
  + buf_set_byte(b, off + 7, 78)
  + buf_set_byte(b, off + 8, 79)
  + buf_set_byte(b, off + 9, 87)
  + buf_set_byte(b, off + 10, 78)
  + buf_set_byte(b, off + 11, 95)
  + buf_set_byte(b, off + 12, 67)
  + buf_set_byte(b, off + 13, 77)
  + buf_set_byte(b, off + 14, 68)
  + buf_set_byte(b, off + 15, 10);
effect(mmap)
fn lit_err_int(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 82)
  + buf_set_byte(b, off + 2, 82)
  + buf_set_byte(b, off + 3, 95)
  + buf_set_byte(b, off + 4, 73)
  + buf_set_byte(b, off + 5, 78)
  + buf_set_byte(b, off + 6, 86)
  + buf_set_byte(b, off + 7, 65)
  + buf_set_byte(b, off + 8, 76)
  + buf_set_byte(b, off + 9, 73)
  + buf_set_byte(b, off + 10, 68)
  + buf_set_byte(b, off + 11, 95)
  + buf_set_byte(b, off + 12, 73)
  + buf_set_byte(b, off + 13, 78)
  + buf_set_byte(b, off + 14, 84)
  + buf_set_byte(b, off + 15, 10);
effect(mmap)
fn lit_err_path(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 82)
  + buf_set_byte(b, off + 2, 82)
  + buf_set_byte(b, off + 3, 95)
  + buf_set_byte(b, off + 4, 80)
  + buf_set_byte(b, off + 5, 65)
  + buf_set_byte(b, off + 6, 84)
  + buf_set_byte(b, off + 7, 72)
  + buf_set_byte(b, off + 8, 10);
effect(mmap)
fn lit_err_oman(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 82)
  + buf_set_byte(b, off + 2, 82)
  + buf_set_byte(b, off + 3, 95)
  + buf_set_byte(b, off + 4, 79)
  + buf_set_byte(b, off + 5, 80)
  + buf_set_byte(b, off + 6, 69)
  + buf_set_byte(b, off + 7, 78)
  + buf_set_byte(b, off + 8, 95)
  + buf_set_byte(b, off + 9, 77)
  + buf_set_byte(b, off + 10, 65)
  + buf_set_byte(b, off + 11, 78)
  + buf_set_byte(b, off + 12, 73)
  + buf_set_byte(b, off + 13, 70)
  + buf_set_byte(b, off + 14, 69)
  + buf_set_byte(b, off + 15, 83)
  + buf_set_byte(b, off + 16, 84)
  + buf_set_byte(b, off + 17, 10);
effect(mmap)
fn lit_err_ijson(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 82)
  + buf_set_byte(b, off + 2, 82)
  + buf_set_byte(b, off + 3, 95)
  + buf_set_byte(b, off + 4, 73)
  + buf_set_byte(b, off + 5, 78)
  + buf_set_byte(b, off + 6, 86)
  + buf_set_byte(b, off + 7, 65)
  + buf_set_byte(b, off + 8, 76)
  + buf_set_byte(b, off + 9, 73)
  + buf_set_byte(b, off + 10, 68)
  + buf_set_byte(b, off + 11, 95)
  + buf_set_byte(b, off + 12, 74)
  + buf_set_byte(b, off + 13, 83)
  + buf_set_byte(b, off + 14, 79)
  + buf_set_byte(b, off + 15, 78)
  + buf_set_byte(b, off + 16, 10);
effect(mmap)
fn lit_err_ijson_sp(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 82)
  + buf_set_byte(b, off + 2, 82)
  + buf_set_byte(b, off + 3, 95)
  + buf_set_byte(b, off + 4, 73)
  + buf_set_byte(b, off + 5, 78)
  + buf_set_byte(b, off + 6, 86)
  + buf_set_byte(b, off + 7, 65)
  + buf_set_byte(b, off + 8, 76)
  + buf_set_byte(b, off + 9, 73)
  + buf_set_byte(b, off + 10, 68)
  + buf_set_byte(b, off + 11, 95)
  + buf_set_byte(b, off + 12, 74)
  + buf_set_byte(b, off + 13, 83)
  + buf_set_byte(b, off + 14, 79)
  + buf_set_byte(b, off + 15, 78)
  + buf_set_byte(b, off + 16, 32);
effect(mmap)
fn lit_err_ojson_sp(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 82)
  + buf_set_byte(b, off + 2, 82)
  + buf_set_byte(b, off + 3, 95)
  + buf_set_byte(b, off + 4, 79)
  + buf_set_byte(b, off + 5, 80)
  + buf_set_byte(b, off + 6, 69)
  + buf_set_byte(b, off + 7, 78)
  + buf_set_byte(b, off + 8, 95)
  + buf_set_byte(b, off + 9, 74)
  + buf_set_byte(b, off + 10, 83)
  + buf_set_byte(b, off + 11, 79)
  + buf_set_byte(b, off + 12, 78)
  + buf_set_byte(b, off + 13, 32);
effect(mmap)
fn lit_err_oent_sp(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 82)
  + buf_set_byte(b, off + 2, 82)
  + buf_set_byte(b, off + 3, 95)
  + buf_set_byte(b, off + 4, 79)
  + buf_set_byte(b, off + 5, 80)
  + buf_set_byte(b, off + 6, 69)
  + buf_set_byte(b, off + 7, 78)
  + buf_set_byte(b, off + 8, 95)
  + buf_set_byte(b, off + 9, 69)
  + buf_set_byte(b, off + 10, 78)
  + buf_set_byte(b, off + 11, 84)
  + buf_set_byte(b, off + 12, 82)
  + buf_set_byte(b, off + 13, 89)
  + buf_set_byte(b, off + 14, 32);
effect(mmap)
fn lit_err_ofil(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 82)
  + buf_set_byte(b, off + 2, 82)
  + buf_set_byte(b, off + 3, 95)
  + buf_set_byte(b, off + 4, 79)
  + buf_set_byte(b, off + 5, 80)
  + buf_set_byte(b, off + 6, 69)
  + buf_set_byte(b, off + 7, 78)
  + buf_set_byte(b, off + 8, 95)
  + buf_set_byte(b, off + 9, 70)
  + buf_set_byte(b, off + 10, 73)
  + buf_set_byte(b, off + 11, 76)
  + buf_set_byte(b, off + 12, 69)
  + buf_set_byte(b, off + 13, 10);
effect(mmap)
fn lit_err_bi(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 82)
  + buf_set_byte(b, off + 2, 82)
  + buf_set_byte(b, off + 3, 95)
  + buf_set_byte(b, off + 4, 66)
  + buf_set_byte(b, off + 5, 69)
  + buf_set_byte(b, off + 6, 78)
  + buf_set_byte(b, off + 7, 67)
  + buf_set_byte(b, off + 8, 72)
  + buf_set_byte(b, off + 9, 95)
  + buf_set_byte(b, off + 10, 73)
  + buf_set_byte(b, off + 11, 84)
  + buf_set_byte(b, off + 12, 69)
  + buf_set_byte(b, off + 13, 82)
  + buf_set_byte(b, off + 14, 83)
  + buf_set_byte(b, off + 15, 10);
effect(mmap)
fn lit_man_h(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 88)
  + buf_set_byte(b, off + 2, 65)
  + buf_set_byte(b, off + 3, 77)
  + buf_set_byte(b, off + 4, 80)
  + buf_set_byte(b, off + 5, 76)
  + buf_set_byte(b, off + 6, 69)
  + buf_set_byte(b, off + 7, 83)
  + buf_set_byte(b, off + 8, 95)
  + buf_set_byte(b, off + 9, 77)
  + buf_set_byte(b, off + 10, 65)
  + buf_set_byte(b, off + 11, 78)
  + buf_set_byte(b, off + 12, 73)
  + buf_set_byte(b, off + 13, 70)
  + buf_set_byte(b, off + 14, 69)
  + buf_set_byte(b, off + 15, 83)
  + buf_set_byte(b, off + 16, 84)
  + buf_set_byte(b, off + 17, 83)
  + buf_set_byte(b, off + 18, 95)
  + buf_set_byte(b, off + 19, 79)
  + buf_set_byte(b, off + 20, 75)
  + buf_set_byte(b, off + 21, 32)
  + buf_set_byte(b, off + 22, 99)
  + buf_set_byte(b, off + 23, 111)
  + buf_set_byte(b, off + 24, 117)
  + buf_set_byte(b, off + 25, 110)
  + buf_set_byte(b, off + 26, 116)
  + buf_set_byte(b, off + 27, 61)
  + buf_set_byte(b, off + 28, 55)
  + buf_set_byte(b, off + 29, 32)
  + buf_set_byte(b, off + 30, 98)
  + buf_set_byte(b, off + 31, 121)
  + buf_set_byte(b, off + 32, 116)
  + buf_set_byte(b, off + 33, 101)
  + buf_set_byte(b, off + 34, 115)
  + buf_set_byte(b, off + 35, 61);
effect(mmap)
fn lit_all_h(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 69)
  + buf_set_byte(b, off + 1, 88)
  + buf_set_byte(b, off + 2, 65)
  + buf_set_byte(b, off + 3, 77)
  + buf_set_byte(b, off + 4, 80)
  + buf_set_byte(b, off + 5, 76)
  + buf_set_byte(b, off + 6, 69)
  + buf_set_byte(b, off + 7, 83)
  + buf_set_byte(b, off + 8, 95)
  + buf_set_byte(b, off + 9, 65)
  + buf_set_byte(b, off + 10, 76)
  + buf_set_byte(b, off + 11, 76)
  + buf_set_byte(b, off + 12, 95)
  + buf_set_byte(b, off + 13, 79)
  + buf_set_byte(b, off + 14, 75)
  + buf_set_byte(b, off + 15, 32)
  + buf_set_byte(b, off + 16, 106)
  + buf_set_byte(b, off + 17, 115)
  + buf_set_byte(b, off + 18, 111)
  + buf_set_byte(b, off + 19, 110)
  + buf_set_byte(b, off + 20, 61);
effect(mmap)
fn lit_all_e(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 32)
  + buf_set_byte(b, off + 1, 101)
  + buf_set_byte(b, off + 2, 110)
  + buf_set_byte(b, off + 3, 116)
  + buf_set_byte(b, off + 4, 114)
  + buf_set_byte(b, off + 5, 105)
  + buf_set_byte(b, off + 6, 101)
  + buf_set_byte(b, off + 7, 115)
  + buf_set_byte(b, off + 8, 61);
effect(mmap)
fn lit_all_b(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 32)
  + buf_set_byte(b, off + 1, 98)
  + buf_set_byte(b, off + 2, 121)
  + buf_set_byte(b, off + 3, 116)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 115)
  + buf_set_byte(b, off + 6, 61);
effect(mmap)
fn lit_fnv_k(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 32)
  + buf_set_byte(b, off + 1, 102)
  + buf_set_byte(b, off + 2, 110)
  + buf_set_byte(b, off + 3, 118)
  + buf_set_byte(b, off + 4, 49)
  + buf_set_byte(b, off + 5, 97)
  + buf_set_byte(b, off + 6, 54)
  + buf_set_byte(b, off + 7, 52)
  + buf_set_byte(b, off + 8, 61);
effect(mmap)
fn lit_nf_t(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 32)
  + buf_set_byte(b, off + 1, 111)
  + buf_set_byte(b, off + 2, 95)
  + buf_set_byte(b, off + 3, 110)
  + buf_set_byte(b, off + 4, 111)
  + buf_set_byte(b, off + 5, 102)
  + buf_set_byte(b, off + 6, 111)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 111)
  + buf_set_byte(b, off + 10, 119)
  + buf_set_byte(b, off + 11, 61)
  + buf_set_byte(b, off + 12, 116)
  + buf_set_byte(b, off + 13, 114)
  + buf_set_byte(b, off + 14, 117)
  + buf_set_byte(b, off + 15, 101)
  + buf_set_byte(b, off + 16, 10);
effect(mmap)
fn lit_fil_h(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 70)
  + buf_set_byte(b, off + 1, 73)
  + buf_set_byte(b, off + 2, 76)
  + buf_set_byte(b, off + 3, 69)
  + buf_set_byte(b, off + 4, 95)
  + buf_set_byte(b, off + 5, 74)
  + buf_set_byte(b, off + 6, 83)
  + buf_set_byte(b, off + 7, 79)
  + buf_set_byte(b, off + 8, 78)
  + buf_set_byte(b, off + 9, 95)
  + buf_set_byte(b, off + 10, 79)
  + buf_set_byte(b, off + 11, 75)
  + buf_set_byte(b, off + 12, 32)
  + buf_set_byte(b, off + 13, 98)
  + buf_set_byte(b, off + 14, 121)
  + buf_set_byte(b, off + 15, 116)
  + buf_set_byte(b, off + 16, 101)
  + buf_set_byte(b, off + 17, 115)
  + buf_set_byte(b, off + 18, 61);
effect(mmap)
fn lit_bn_h(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 66)
  + buf_set_byte(b, off + 1, 69)
  + buf_set_byte(b, off + 2, 78)
  + buf_set_byte(b, off + 3, 67)
  + buf_set_byte(b, off + 4, 72)
  + buf_set_byte(b, off + 5, 95)
  + buf_set_byte(b, off + 6, 79)
  + buf_set_byte(b, off + 7, 75)
  + buf_set_byte(b, off + 8, 32)
  + buf_set_byte(b, off + 9, 105)
  + buf_set_byte(b, off + 10, 116)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 114)
  + buf_set_byte(b, off + 13, 115)
  + buf_set_byte(b, off + 14, 61);
effect(mmap)
fn lit_bn_n(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 32)
  + buf_set_byte(b, off + 1, 110)
  + buf_set_byte(b, off + 2, 115)
  + buf_set_byte(b, off + 3, 61);
effect(mmap)
fn lit_bn_c(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 32)
  + buf_set_byte(b, off + 1, 99)
  + buf_set_byte(b, off + 2, 104)
  + buf_set_byte(b, off + 3, 101)
  + buf_set_byte(b, off + 4, 99)
  + buf_set_byte(b, off + 5, 107)
  + buf_set_byte(b, off + 6, 115)
  + buf_set_byte(b, off + 7, 117)
  + buf_set_byte(b, off + 8, 109)
  + buf_set_byte(b, off + 9, 61);
effect(mmap)
fn lit_st_ok(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 71)
  + buf_set_byte(b, off + 1, 83)
  + buf_set_byte(b, off + 2, 95)
  + buf_set_byte(b, off + 3, 69)
  + buf_set_byte(b, off + 4, 88)
  + buf_set_byte(b, off + 5, 65)
  + buf_set_byte(b, off + 6, 77)
  + buf_set_byte(b, off + 7, 80)
  + buf_set_byte(b, off + 8, 76)
  + buf_set_byte(b, off + 9, 69)
  + buf_set_byte(b, off + 10, 83)
  + buf_set_byte(b, off + 11, 95)
  + buf_set_byte(b, off + 12, 82)
  + buf_set_byte(b, off + 13, 85)
  + buf_set_byte(b, off + 14, 78)
  + buf_set_byte(b, off + 15, 78)
  + buf_set_byte(b, off + 16, 69)
  + buf_set_byte(b, off + 17, 82)
  + buf_set_byte(b, off + 18, 95)
  + buf_set_byte(b, off + 19, 83)
  + buf_set_byte(b, off + 20, 69)
  + buf_set_byte(b, off + 21, 76)
  + buf_set_byte(b, off + 22, 70)
  + buf_set_byte(b, off + 23, 84)
  + buf_set_byte(b, off + 24, 69)
  + buf_set_byte(b, off + 25, 83)
  + buf_set_byte(b, off + 26, 84)
  + buf_set_byte(b, off + 27, 95)
  + buf_set_byte(b, off + 28, 80)
  + buf_set_byte(b, off + 29, 65)
  + buf_set_byte(b, off + 30, 83)
  + buf_set_byte(b, off + 31, 83)
  + buf_set_byte(b, off + 32, 10);
effect(mmap)
fn lit_st_ok_j(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 123)
  + buf_set_byte(b, off + 1, 34)
  + buf_set_byte(b, off + 2, 120)
  + buf_set_byte(b, off + 3, 34)
  + buf_set_byte(b, off + 4, 58)
  + buf_set_byte(b, off + 5, 91)
  + buf_set_byte(b, off + 6, 49)
  + buf_set_byte(b, off + 7, 44)
  + buf_set_byte(b, off + 8, 50)
  + buf_set_byte(b, off + 9, 93)
  + buf_set_byte(b, off + 10, 44)
  + buf_set_byte(b, off + 11, 34)
  + buf_set_byte(b, off + 12, 121)
  + buf_set_byte(b, off + 13, 34)
  + buf_set_byte(b, off + 14, 58)
  + buf_set_byte(b, off + 15, 34)
  + buf_set_byte(b, off + 16, 122)
  + buf_set_byte(b, off + 17, 34)
  + buf_set_byte(b, off + 18, 125);
effect(mmap)
fn lit_st_bad_j(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 123)
  + buf_set_byte(b, off + 1, 34)
  + buf_set_byte(b, off + 2, 120)
  + buf_set_byte(b, off + 3, 34)
  + buf_set_byte(b, off + 4, 58)
  + buf_set_byte(b, off + 5, 91)
  + buf_set_byte(b, off + 6, 49)
  + buf_set_byte(b, off + 7, 44)
  + buf_set_byte(b, off + 8, 50)
  + buf_set_byte(b, off + 9, 125);
effect(mmap)
fn lit_st_ok_a(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 91)
  + buf_set_byte(b, off + 1, 123)
  + buf_set_byte(b, off + 2, 34)
  + buf_set_byte(b, off + 3, 97)
  + buf_set_byte(b, off + 4, 34)
  + buf_set_byte(b, off + 5, 58)
  + buf_set_byte(b, off + 6, 49)
  + buf_set_byte(b, off + 7, 125)
  + buf_set_byte(b, off + 8, 44)
  + buf_set_byte(b, off + 9, 50)
  + buf_set_byte(b, off + 10, 44)
  + buf_set_byte(b, off + 11, 51)
  + buf_set_byte(b, off + 12, 93);
effect(mmap)
fn lit_st_bad_a(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 91)
  + buf_set_byte(b, off + 1, 49)
  + buf_set_byte(b, off + 2, 44)
  + buf_set_byte(b, off + 3, 50)
  + buf_set_byte(b, off + 4, 125);
effect(mmap)
fn lit_st_dd(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 46)
  + buf_set_byte(b, off + 1, 46)
  + buf_set_byte(b, off + 2, 47)
  + buf_set_byte(b, off + 3, 115)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 99)
  + buf_set_byte(b, off + 6, 114)
  + buf_set_byte(b, off + 7, 101)
  + buf_set_byte(b, off + 8, 116);
effect(mmap)
fn lit_st_nodd(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 101)
  + buf_set_byte(b, off + 1, 120)
  + buf_set_byte(b, off + 2, 97)
  + buf_set_byte(b, off + 3, 109)
  + buf_set_byte(b, off + 4, 112)
  + buf_set_byte(b, off + 5, 108)
  + buf_set_byte(b, off + 6, 101)
  + buf_set_byte(b, off + 7, 115)
  + buf_set_byte(b, off + 8, 47)
  + buf_set_byte(b, off + 9, 119)
  + buf_set_byte(b, off + 10, 97)
  + buf_set_byte(b, off + 11, 108)
  + buf_set_byte(b, off + 12, 108)
  + buf_set_byte(b, off + 13, 101)
  + buf_set_byte(b, off + 14, 116)
  + buf_set_byte(b, off + 15, 47)
  + buf_set_byte(b, off + 16, 103)
  + buf_set_byte(b, off + 17, 115)
  + buf_set_byte(b, off + 18, 45)
  + buf_set_byte(b, off + 19, 99)
  + buf_set_byte(b, off + 20, 111)
  + buf_set_byte(b, off + 21, 100)
  + buf_set_byte(b, off + 22, 101)
  + buf_set_byte(b, off + 23, 46)
  + buf_set_byte(b, off + 24, 106)
  + buf_set_byte(b, off + 25, 115)
  + buf_set_byte(b, off + 26, 111)
  + buf_set_byte(b, off + 27, 110);
effect(mmap)
fn lit_hex(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 48)
  + buf_set_byte(b, off + 1, 49)
  + buf_set_byte(b, off + 2, 50)
  + buf_set_byte(b, off + 3, 51)
  + buf_set_byte(b, off + 4, 52)
  + buf_set_byte(b, off + 5, 53)
  + buf_set_byte(b, off + 6, 54)
  + buf_set_byte(b, off + 7, 55)
  + buf_set_byte(b, off + 8, 56)
  + buf_set_byte(b, off + 9, 57)
  + buf_set_byte(b, off + 10, 97)
  + buf_set_byte(b, off + 11, 98)
  + buf_set_byte(b, off + 12, 99)
  + buf_set_byte(b, off + 13, 100)
  + buf_set_byte(b, off + 14, 101)
  + buf_set_byte(b, off + 15, 102);
effect(mmap)
fn lit_m_0(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 104)
  + buf_set_byte(b, off + 1, 116)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 112)
  + buf_set_byte(b, off + 4, 45)
  + buf_set_byte(b, off + 5, 119)
  + buf_set_byte(b, off + 6, 97)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 101)
  + buf_set_byte(b, off + 10, 116)
  + buf_set_byte(b, off + 11, 47)
  + buf_set_byte(b, off + 12, 103)
  + buf_set_byte(b, off + 13, 115)
  + buf_set_byte(b, off + 14, 45)
  + buf_set_byte(b, off + 15, 99)
  + buf_set_byte(b, off + 16, 111)
  + buf_set_byte(b, off + 17, 100)
  + buf_set_byte(b, off + 18, 101)
  + buf_set_byte(b, off + 19, 46)
  + buf_set_byte(b, off + 20, 106)
  + buf_set_byte(b, off + 21, 115)
  + buf_set_byte(b, off + 22, 111)
  + buf_set_byte(b, off + 23, 110);
effect(mmap)
fn lit_m_1(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 104)
  + buf_set_byte(b, off + 1, 116)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 112)
  + buf_set_byte(b, off + 4, 45)
  + buf_set_byte(b, off + 5, 119)
  + buf_set_byte(b, off + 6, 97)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 101)
  + buf_set_byte(b, off + 10, 116)
  + buf_set_byte(b, off + 11, 47)
  + buf_set_byte(b, off + 12, 98)
  + buf_set_byte(b, off + 13, 97)
  + buf_set_byte(b, off + 14, 99)
  + buf_set_byte(b, off + 15, 107)
  + buf_set_byte(b, off + 16, 101)
  + buf_set_byte(b, off + 17, 110)
  + buf_set_byte(b, off + 18, 100)
  + buf_set_byte(b, off + 19, 47)
  + buf_set_byte(b, off + 20, 103)
  + buf_set_byte(b, off + 21, 115)
  + buf_set_byte(b, off + 22, 45)
  + buf_set_byte(b, off + 23, 99)
  + buf_set_byte(b, off + 24, 111)
  + buf_set_byte(b, off + 25, 100)
  + buf_set_byte(b, off + 26, 101)
  + buf_set_byte(b, off + 27, 46)
  + buf_set_byte(b, off + 28, 106)
  + buf_set_byte(b, off + 29, 115)
  + buf_set_byte(b, off + 30, 111)
  + buf_set_byte(b, off + 31, 110);
effect(mmap)
fn lit_m_2(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 104)
  + buf_set_byte(b, off + 1, 116)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 112)
  + buf_set_byte(b, off + 4, 45)
  + buf_set_byte(b, off + 5, 119)
  + buf_set_byte(b, off + 6, 97)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 101)
  + buf_set_byte(b, off + 10, 116)
  + buf_set_byte(b, off + 11, 47)
  + buf_set_byte(b, off + 12, 102)
  + buf_set_byte(b, off + 13, 114)
  + buf_set_byte(b, off + 14, 111)
  + buf_set_byte(b, off + 15, 110)
  + buf_set_byte(b, off + 16, 116)
  + buf_set_byte(b, off + 17, 101)
  + buf_set_byte(b, off + 18, 110)
  + buf_set_byte(b, off + 19, 100)
  + buf_set_byte(b, off + 20, 47)
  + buf_set_byte(b, off + 21, 103)
  + buf_set_byte(b, off + 22, 115)
  + buf_set_byte(b, off + 23, 45)
  + buf_set_byte(b, off + 24, 99)
  + buf_set_byte(b, off + 25, 111)
  + buf_set_byte(b, off + 26, 100)
  + buf_set_byte(b, off + 27, 101)
  + buf_set_byte(b, off + 28, 46)
  + buf_set_byte(b, off + 29, 106)
  + buf_set_byte(b, off + 30, 115)
  + buf_set_byte(b, off + 31, 111)
  + buf_set_byte(b, off + 32, 110);
effect(mmap)
fn lit_m_3(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 112)
  + buf_set_byte(b, off + 1, 121)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 104)
  + buf_set_byte(b, off + 4, 111)
  + buf_set_byte(b, off + 5, 110)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 119)
  + buf_set_byte(b, off + 8, 97)
  + buf_set_byte(b, off + 9, 108)
  + buf_set_byte(b, off + 10, 108)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 116)
  + buf_set_byte(b, off + 13, 47)
  + buf_set_byte(b, off + 14, 103)
  + buf_set_byte(b, off + 15, 115)
  + buf_set_byte(b, off + 16, 45)
  + buf_set_byte(b, off + 17, 99)
  + buf_set_byte(b, off + 18, 111)
  + buf_set_byte(b, off + 19, 100)
  + buf_set_byte(b, off + 20, 101)
  + buf_set_byte(b, off + 21, 46)
  + buf_set_byte(b, off + 22, 106)
  + buf_set_byte(b, off + 23, 115)
  + buf_set_byte(b, off + 24, 111)
  + buf_set_byte(b, off + 25, 110);
effect(mmap)
fn lit_m_4(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 119)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 108)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 116)
  + buf_set_byte(b, off + 6, 47)
  + buf_set_byte(b, off + 7, 103)
  + buf_set_byte(b, off + 8, 115)
  + buf_set_byte(b, off + 9, 45)
  + buf_set_byte(b, off + 10, 99)
  + buf_set_byte(b, off + 11, 111)
  + buf_set_byte(b, off + 12, 100)
  + buf_set_byte(b, off + 13, 101)
  + buf_set_byte(b, off + 14, 46)
  + buf_set_byte(b, off + 15, 106)
  + buf_set_byte(b, off + 16, 115)
  + buf_set_byte(b, off + 17, 111)
  + buf_set_byte(b, off + 18, 110);
effect(mmap)
fn lit_m_5(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 119)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 108)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 116)
  + buf_set_byte(b, off + 6, 47)
  + buf_set_byte(b, off + 7, 111)
  + buf_set_byte(b, off + 8, 114)
  + buf_set_byte(b, off + 9, 97)
  + buf_set_byte(b, off + 10, 99)
  + buf_set_byte(b, off + 11, 108)
  + buf_set_byte(b, off + 12, 101)
  + buf_set_byte(b, off + 13, 46)
  + buf_set_byte(b, off + 14, 106)
  + buf_set_byte(b, off + 15, 115)
  + buf_set_byte(b, off + 16, 111)
  + buf_set_byte(b, off + 17, 110);
effect(mmap)
fn lit_m_6(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 99)
  + buf_set_byte(b, off + 1, 111)
  + buf_set_byte(b, off + 2, 110)
  + buf_set_byte(b, off + 3, 116)
  + buf_set_byte(b, off + 4, 114)
  + buf_set_byte(b, off + 5, 97)
  + buf_set_byte(b, off + 6, 99)
  + buf_set_byte(b, off + 7, 116)
  + buf_set_byte(b, off + 8, 115)
  + buf_set_byte(b, off + 9, 47)
  + buf_set_byte(b, off + 10, 119)
  + buf_set_byte(b, off + 11, 97)
  + buf_set_byte(b, off + 12, 108)
  + buf_set_byte(b, off + 13, 108)
  + buf_set_byte(b, off + 14, 101)
  + buf_set_byte(b, off + 15, 116)
  + buf_set_byte(b, off + 16, 46)
  + buf_set_byte(b, off + 17, 106)
  + buf_set_byte(b, off + 18, 115)
  + buf_set_byte(b, off + 19, 111)
  + buf_set_byte(b, off + 20, 110);
effect(mmap)
fn lit_j_0(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 99)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 112)
  + buf_set_byte(b, off + 3, 45)
  + buf_set_byte(b, off + 4, 105)
  + buf_set_byte(b, off + 5, 111)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 115)
  + buf_set_byte(b, off + 8, 101)
  + buf_set_byte(b, off + 9, 114)
  + buf_set_byte(b, off + 10, 118)
  + buf_set_byte(b, off + 11, 105)
  + buf_set_byte(b, off + 12, 99)
  + buf_set_byte(b, off + 13, 101)
  + buf_set_byte(b, off + 14, 47)
  + buf_set_byte(b, off + 15, 109)
  + buf_set_byte(b, off + 16, 97)
  + buf_set_byte(b, off + 17, 110)
  + buf_set_byte(b, off + 18, 105)
  + buf_set_byte(b, off + 19, 102)
  + buf_set_byte(b, off + 20, 101)
  + buf_set_byte(b, off + 21, 115)
  + buf_set_byte(b, off + 22, 116)
  + buf_set_byte(b, off + 23, 46)
  + buf_set_byte(b, off + 24, 106)
  + buf_set_byte(b, off + 25, 115)
  + buf_set_byte(b, off + 26, 111)
  + buf_set_byte(b, off + 27, 110);
effect(mmap)
fn lit_j_1(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 99)
  + buf_set_byte(b, off + 1, 111)
  + buf_set_byte(b, off + 2, 110)
  + buf_set_byte(b, off + 3, 116)
  + buf_set_byte(b, off + 4, 114)
  + buf_set_byte(b, off + 5, 97)
  + buf_set_byte(b, off + 6, 99)
  + buf_set_byte(b, off + 7, 116)
  + buf_set_byte(b, off + 8, 115)
  + buf_set_byte(b, off + 9, 47)
  + buf_set_byte(b, off + 10, 119)
  + buf_set_byte(b, off + 11, 97)
  + buf_set_byte(b, off + 12, 108)
  + buf_set_byte(b, off + 13, 108)
  + buf_set_byte(b, off + 14, 101)
  + buf_set_byte(b, off + 15, 116)
  + buf_set_byte(b, off + 16, 46)
  + buf_set_byte(b, off + 17, 106)
  + buf_set_byte(b, off + 18, 115)
  + buf_set_byte(b, off + 19, 111)
  + buf_set_byte(b, off + 20, 110);
effect(mmap)
fn lit_j_2(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 104)
  + buf_set_byte(b, off + 1, 116)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 112)
  + buf_set_byte(b, off + 4, 45)
  + buf_set_byte(b, off + 5, 119)
  + buf_set_byte(b, off + 6, 97)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 101)
  + buf_set_byte(b, off + 10, 116)
  + buf_set_byte(b, off + 11, 47)
  + buf_set_byte(b, off + 12, 98)
  + buf_set_byte(b, off + 13, 97)
  + buf_set_byte(b, off + 14, 99)
  + buf_set_byte(b, off + 15, 107)
  + buf_set_byte(b, off + 16, 101)
  + buf_set_byte(b, off + 17, 110)
  + buf_set_byte(b, off + 18, 100)
  + buf_set_byte(b, off + 19, 47)
  + buf_set_byte(b, off + 20, 103)
  + buf_set_byte(b, off + 21, 115)
  + buf_set_byte(b, off + 22, 45)
  + buf_set_byte(b, off + 23, 99)
  + buf_set_byte(b, off + 24, 111)
  + buf_set_byte(b, off + 25, 100)
  + buf_set_byte(b, off + 26, 101)
  + buf_set_byte(b, off + 27, 46)
  + buf_set_byte(b, off + 28, 106)
  + buf_set_byte(b, off + 29, 115)
  + buf_set_byte(b, off + 30, 111)
  + buf_set_byte(b, off + 31, 110);
effect(mmap)
fn lit_j_3(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 104)
  + buf_set_byte(b, off + 1, 116)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 112)
  + buf_set_byte(b, off + 4, 45)
  + buf_set_byte(b, off + 5, 119)
  + buf_set_byte(b, off + 6, 97)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 101)
  + buf_set_byte(b, off + 10, 116)
  + buf_set_byte(b, off + 11, 47)
  + buf_set_byte(b, off + 12, 102)
  + buf_set_byte(b, off + 13, 114)
  + buf_set_byte(b, off + 14, 111)
  + buf_set_byte(b, off + 15, 110)
  + buf_set_byte(b, off + 16, 116)
  + buf_set_byte(b, off + 17, 101)
  + buf_set_byte(b, off + 18, 110)
  + buf_set_byte(b, off + 19, 100)
  + buf_set_byte(b, off + 20, 47)
  + buf_set_byte(b, off + 21, 103)
  + buf_set_byte(b, off + 22, 115)
  + buf_set_byte(b, off + 23, 45)
  + buf_set_byte(b, off + 24, 99)
  + buf_set_byte(b, off + 25, 111)
  + buf_set_byte(b, off + 26, 100)
  + buf_set_byte(b, off + 27, 101)
  + buf_set_byte(b, off + 28, 46)
  + buf_set_byte(b, off + 29, 106)
  + buf_set_byte(b, off + 30, 115)
  + buf_set_byte(b, off + 31, 111)
  + buf_set_byte(b, off + 32, 110);
effect(mmap)
fn lit_j_4(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 104)
  + buf_set_byte(b, off + 1, 116)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 112)
  + buf_set_byte(b, off + 4, 45)
  + buf_set_byte(b, off + 5, 119)
  + buf_set_byte(b, off + 6, 97)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 101)
  + buf_set_byte(b, off + 10, 116)
  + buf_set_byte(b, off + 11, 47)
  + buf_set_byte(b, off + 12, 102)
  + buf_set_byte(b, off + 13, 114)
  + buf_set_byte(b, off + 14, 111)
  + buf_set_byte(b, off + 15, 110)
  + buf_set_byte(b, off + 16, 116)
  + buf_set_byte(b, off + 17, 101)
  + buf_set_byte(b, off + 18, 110)
  + buf_set_byte(b, off + 19, 100)
  + buf_set_byte(b, off + 20, 47)
  + buf_set_byte(b, off + 21, 116)
  + buf_set_byte(b, off + 22, 115)
  + buf_set_byte(b, off + 23, 99)
  + buf_set_byte(b, off + 24, 111)
  + buf_set_byte(b, off + 25, 110)
  + buf_set_byte(b, off + 26, 102)
  + buf_set_byte(b, off + 27, 105)
  + buf_set_byte(b, off + 28, 103)
  + buf_set_byte(b, off + 29, 46)
  + buf_set_byte(b, off + 30, 106)
  + buf_set_byte(b, off + 31, 115)
  + buf_set_byte(b, off + 32, 111)
  + buf_set_byte(b, off + 33, 110);
effect(mmap)
fn lit_j_5(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 104)
  + buf_set_byte(b, off + 1, 116)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 112)
  + buf_set_byte(b, off + 4, 45)
  + buf_set_byte(b, off + 5, 119)
  + buf_set_byte(b, off + 6, 97)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 101)
  + buf_set_byte(b, off + 10, 116)
  + buf_set_byte(b, off + 11, 47)
  + buf_set_byte(b, off + 12, 103)
  + buf_set_byte(b, off + 13, 115)
  + buf_set_byte(b, off + 14, 45)
  + buf_set_byte(b, off + 15, 99)
  + buf_set_byte(b, off + 16, 111)
  + buf_set_byte(b, off + 17, 100)
  + buf_set_byte(b, off + 18, 101)
  + buf_set_byte(b, off + 19, 46)
  + buf_set_byte(b, off + 20, 106)
  + buf_set_byte(b, off + 21, 115)
  + buf_set_byte(b, off + 22, 111)
  + buf_set_byte(b, off + 23, 110);
effect(mmap)
fn lit_j_6(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 110)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 118)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 97)
  + buf_set_byte(b, off + 8, 102)
  + buf_set_byte(b, off + 9, 102)
  + buf_set_byte(b, off + 10, 105)
  + buf_set_byte(b, off + 11, 110)
  + buf_set_byte(b, off + 12, 101)
  + buf_set_byte(b, off + 13, 45)
  + buf_set_byte(b, off + 14, 97)
  + buf_set_byte(b, off + 15, 112)
  + buf_set_byte(b, off + 16, 112)
  + buf_set_byte(b, off + 17, 46)
  + buf_set_byte(b, off + 18, 105)
  + buf_set_byte(b, off + 19, 110)
  + buf_set_byte(b, off + 20, 105)
  + buf_set_byte(b, off + 21, 116)
  + buf_set_byte(b, off + 22, 105)
  + buf_set_byte(b, off + 23, 97)
  + buf_set_byte(b, off + 24, 108)
  + buf_set_byte(b, off + 25, 46)
  + buf_set_byte(b, off + 26, 106)
  + buf_set_byte(b, off + 27, 115)
  + buf_set_byte(b, off + 28, 111)
  + buf_set_byte(b, off + 29, 110);
effect(mmap)
fn lit_j_7(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 110)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 118)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 99)
  + buf_set_byte(b, off + 8, 117)
  + buf_set_byte(b, off + 9, 114)
  + buf_set_byte(b, off + 10, 118)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 45)
  + buf_set_byte(b, off + 13, 97)
  + buf_set_byte(b, off + 14, 112)
  + buf_set_byte(b, off + 15, 112)
  + buf_set_byte(b, off + 16, 46)
  + buf_set_byte(b, off + 17, 105)
  + buf_set_byte(b, off + 18, 110)
  + buf_set_byte(b, off + 19, 105)
  + buf_set_byte(b, off + 20, 116)
  + buf_set_byte(b, off + 21, 105)
  + buf_set_byte(b, off + 22, 97)
  + buf_set_byte(b, off + 23, 108)
  + buf_set_byte(b, off + 24, 46)
  + buf_set_byte(b, off + 25, 106)
  + buf_set_byte(b, off + 26, 115)
  + buf_set_byte(b, off + 27, 111)
  + buf_set_byte(b, off + 28, 110);
effect(mmap)
fn lit_j_8(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 110)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 118)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 102)
  + buf_set_byte(b, off + 8, 105)
  + buf_set_byte(b, off + 9, 114)
  + buf_set_byte(b, off + 10, 109)
  + buf_set_byte(b, off + 11, 119)
  + buf_set_byte(b, off + 12, 97)
  + buf_set_byte(b, off + 13, 114)
  + buf_set_byte(b, off + 14, 101)
  + buf_set_byte(b, off + 15, 45)
  + buf_set_byte(b, off + 16, 105)
  + buf_set_byte(b, off + 17, 110)
  + buf_set_byte(b, off + 18, 118)
  + buf_set_byte(b, off + 19, 111)
  + buf_set_byte(b, off + 20, 99)
  + buf_set_byte(b, off + 21, 97)
  + buf_set_byte(b, off + 22, 116)
  + buf_set_byte(b, off + 23, 105)
  + buf_set_byte(b, off + 24, 111)
  + buf_set_byte(b, off + 25, 110)
  + buf_set_byte(b, off + 26, 115)
  + buf_set_byte(b, off + 27, 46)
  + buf_set_byte(b, off + 28, 106)
  + buf_set_byte(b, off + 29, 115)
  + buf_set_byte(b, off + 30, 111)
  + buf_set_byte(b, off + 31, 110);
effect(mmap)
fn lit_j_9(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 110)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 118)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 107)
  + buf_set_byte(b, off + 8, 101)
  + buf_set_byte(b, off + 9, 121)
  + buf_set_byte(b, off + 10, 101)
  + buf_set_byte(b, off + 11, 100)
  + buf_set_byte(b, off + 12, 45)
  + buf_set_byte(b, off + 13, 97)
  + buf_set_byte(b, off + 14, 112)
  + buf_set_byte(b, off + 15, 112)
  + buf_set_byte(b, off + 16, 46)
  + buf_set_byte(b, off + 17, 105)
  + buf_set_byte(b, off + 18, 110)
  + buf_set_byte(b, off + 19, 105)
  + buf_set_byte(b, off + 20, 116)
  + buf_set_byte(b, off + 21, 105)
  + buf_set_byte(b, off + 22, 97)
  + buf_set_byte(b, off + 23, 108)
  + buf_set_byte(b, off + 24, 46)
  + buf_set_byte(b, off + 25, 106)
  + buf_set_byte(b, off + 26, 115)
  + buf_set_byte(b, off + 27, 111)
  + buf_set_byte(b, off + 28, 110);
effect(mmap)
fn lit_j_10(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 110)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 118)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 101)
  + buf_set_byte(b, off + 9, 100)
  + buf_set_byte(b, off + 10, 103)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 114)
  + buf_set_byte(b, off + 13, 45)
  + buf_set_byte(b, off + 14, 97)
  + buf_set_byte(b, off + 15, 112)
  + buf_set_byte(b, off + 16, 112)
  + buf_set_byte(b, off + 17, 46)
  + buf_set_byte(b, off + 18, 105)
  + buf_set_byte(b, off + 19, 110)
  + buf_set_byte(b, off + 20, 105)
  + buf_set_byte(b, off + 21, 116)
  + buf_set_byte(b, off + 22, 105)
  + buf_set_byte(b, off + 23, 97)
  + buf_set_byte(b, off + 24, 108)
  + buf_set_byte(b, off + 25, 46)
  + buf_set_byte(b, off + 26, 106)
  + buf_set_byte(b, off + 27, 115)
  + buf_set_byte(b, off + 28, 111)
  + buf_set_byte(b, off + 29, 110);
effect(mmap)
fn lit_j_11(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 110)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 118)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 101)
  + buf_set_byte(b, off + 9, 100)
  + buf_set_byte(b, off + 10, 103)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 114)
  + buf_set_byte(b, off + 13, 45)
  + buf_set_byte(b, off + 14, 115)
  + buf_set_byte(b, off + 15, 116)
  + buf_set_byte(b, off + 16, 97)
  + buf_set_byte(b, off + 17, 116)
  + buf_set_byte(b, off + 18, 101)
  + buf_set_byte(b, off + 19, 46)
  + buf_set_byte(b, off + 20, 106)
  + buf_set_byte(b, off + 21, 115)
  + buf_set_byte(b, off + 22, 111)
  + buf_set_byte(b, off + 23, 110);
effect(mmap)
fn lit_j_12(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 110)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 118)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 109)
  + buf_set_byte(b, off + 8, 97)
  + buf_set_byte(b, off + 9, 116)
  + buf_set_byte(b, off + 10, 101)
  + buf_set_byte(b, off + 11, 114)
  + buf_set_byte(b, off + 12, 105)
  + buf_set_byte(b, off + 13, 97)
  + buf_set_byte(b, off + 14, 108)
  + buf_set_byte(b, off + 15, 45)
  + buf_set_byte(b, off + 16, 97)
  + buf_set_byte(b, off + 17, 112)
  + buf_set_byte(b, off + 18, 112)
  + buf_set_byte(b, off + 19, 46)
  + buf_set_byte(b, off + 20, 105)
  + buf_set_byte(b, off + 21, 110)
  + buf_set_byte(b, off + 22, 105)
  + buf_set_byte(b, off + 23, 116)
  + buf_set_byte(b, off + 24, 105)
  + buf_set_byte(b, off + 25, 97)
  + buf_set_byte(b, off + 26, 108)
  + buf_set_byte(b, off + 27, 46)
  + buf_set_byte(b, off + 28, 106)
  + buf_set_byte(b, off + 29, 115)
  + buf_set_byte(b, off + 30, 111)
  + buf_set_byte(b, off + 31, 110);
effect(mmap)
fn lit_j_13(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 110)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 118)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 112)
  + buf_set_byte(b, off + 8, 97)
  + buf_set_byte(b, off + 9, 116)
  + buf_set_byte(b, off + 10, 104)
  + buf_set_byte(b, off + 11, 45)
  + buf_set_byte(b, off + 12, 97)
  + buf_set_byte(b, off + 13, 112)
  + buf_set_byte(b, off + 14, 112)
  + buf_set_byte(b, off + 15, 46)
  + buf_set_byte(b, off + 16, 105)
  + buf_set_byte(b, off + 17, 110)
  + buf_set_byte(b, off + 18, 105)
  + buf_set_byte(b, off + 19, 116)
  + buf_set_byte(b, off + 20, 105)
  + buf_set_byte(b, off + 21, 97)
  + buf_set_byte(b, off + 22, 108)
  + buf_set_byte(b, off + 23, 46)
  + buf_set_byte(b, off + 24, 106)
  + buf_set_byte(b, off + 25, 115)
  + buf_set_byte(b, off + 26, 111)
  + buf_set_byte(b, off + 27, 110);
effect(mmap)
fn lit_j_14(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 110)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 118)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 116)
  + buf_set_byte(b, off + 8, 101)
  + buf_set_byte(b, off + 9, 110)
  + buf_set_byte(b, off + 10, 115)
  + buf_set_byte(b, off + 11, 111)
  + buf_set_byte(b, off + 12, 114)
  + buf_set_byte(b, off + 13, 45)
  + buf_set_byte(b, off + 14, 105)
  + buf_set_byte(b, off + 15, 110)
  + buf_set_byte(b, off + 16, 112)
  + buf_set_byte(b, off + 17, 117)
  + buf_set_byte(b, off + 18, 116)
  + buf_set_byte(b, off + 19, 46)
  + buf_set_byte(b, off + 20, 106)
  + buf_set_byte(b, off + 21, 115)
  + buf_set_byte(b, off + 22, 111)
  + buf_set_byte(b, off + 23, 110);
effect(mmap)
fn lit_j_15(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 110)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 118)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 118)
  + buf_set_byte(b, off + 8, 101)
  + buf_set_byte(b, off + 9, 99)
  + buf_set_byte(b, off + 10, 116)
  + buf_set_byte(b, off + 11, 111)
  + buf_set_byte(b, off + 12, 114)
  + buf_set_byte(b, off + 13, 45)
  + buf_set_byte(b, off + 14, 97)
  + buf_set_byte(b, off + 15, 112)
  + buf_set_byte(b, off + 16, 112)
  + buf_set_byte(b, off + 17, 46)
  + buf_set_byte(b, off + 18, 105)
  + buf_set_byte(b, off + 19, 110)
  + buf_set_byte(b, off + 20, 105)
  + buf_set_byte(b, off + 21, 116)
  + buf_set_byte(b, off + 22, 105)
  + buf_set_byte(b, off + 23, 97)
  + buf_set_byte(b, off + 24, 108)
  + buf_set_byte(b, off + 25, 46)
  + buf_set_byte(b, off + 26, 106)
  + buf_set_byte(b, off + 27, 115)
  + buf_set_byte(b, off + 28, 111)
  + buf_set_byte(b, off + 29, 110);
effect(mmap)
fn lit_j_16(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 112)
  + buf_set_byte(b, off + 1, 121)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 104)
  + buf_set_byte(b, off + 4, 111)
  + buf_set_byte(b, off + 5, 110)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 119)
  + buf_set_byte(b, off + 8, 97)
  + buf_set_byte(b, off + 9, 108)
  + buf_set_byte(b, off + 10, 108)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 116)
  + buf_set_byte(b, off + 13, 47)
  + buf_set_byte(b, off + 14, 99)
  + buf_set_byte(b, off + 15, 111)
  + buf_set_byte(b, off + 16, 110)
  + buf_set_byte(b, off + 17, 116)
  + buf_set_byte(b, off + 18, 114)
  + buf_set_byte(b, off + 19, 97)
  + buf_set_byte(b, off + 20, 99)
  + buf_set_byte(b, off + 21, 116)
  + buf_set_byte(b, off + 22, 45)
  + buf_set_byte(b, off + 23, 98)
  + buf_set_byte(b, off + 24, 105)
  + buf_set_byte(b, off + 25, 110)
  + buf_set_byte(b, off + 26, 100)
  + buf_set_byte(b, off + 27, 105)
  + buf_set_byte(b, off + 28, 110)
  + buf_set_byte(b, off + 29, 103)
  + buf_set_byte(b, off + 30, 115)
  + buf_set_byte(b, off + 31, 46)
  + buf_set_byte(b, off + 32, 106)
  + buf_set_byte(b, off + 33, 115)
  + buf_set_byte(b, off + 34, 111)
  + buf_set_byte(b, off + 35, 110);
effect(mmap)
fn lit_j_17(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 112)
  + buf_set_byte(b, off + 1, 121)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 104)
  + buf_set_byte(b, off + 4, 111)
  + buf_set_byte(b, off + 5, 110)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 119)
  + buf_set_byte(b, off + 8, 97)
  + buf_set_byte(b, off + 9, 108)
  + buf_set_byte(b, off + 10, 108)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 116)
  + buf_set_byte(b, off + 13, 47)
  + buf_set_byte(b, off + 14, 103)
  + buf_set_byte(b, off + 15, 115)
  + buf_set_byte(b, off + 16, 45)
  + buf_set_byte(b, off + 17, 99)
  + buf_set_byte(b, off + 18, 111)
  + buf_set_byte(b, off + 19, 100)
  + buf_set_byte(b, off + 20, 101)
  + buf_set_byte(b, off + 21, 46)
  + buf_set_byte(b, off + 22, 106)
  + buf_set_byte(b, off + 23, 115)
  + buf_set_byte(b, off + 24, 111)
  + buf_set_byte(b, off + 25, 110);
effect(mmap)
fn lit_j_18(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 119)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 108)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 116)
  + buf_set_byte(b, off + 6, 47)
  + buf_set_byte(b, off + 7, 99)
  + buf_set_byte(b, off + 8, 111)
  + buf_set_byte(b, off + 9, 110)
  + buf_set_byte(b, off + 10, 116)
  + buf_set_byte(b, off + 11, 114)
  + buf_set_byte(b, off + 12, 97)
  + buf_set_byte(b, off + 13, 99)
  + buf_set_byte(b, off + 14, 116)
  + buf_set_byte(b, off + 15, 45)
  + buf_set_byte(b, off + 16, 98)
  + buf_set_byte(b, off + 17, 105)
  + buf_set_byte(b, off + 18, 110)
  + buf_set_byte(b, off + 19, 100)
  + buf_set_byte(b, off + 20, 105)
  + buf_set_byte(b, off + 21, 110)
  + buf_set_byte(b, off + 22, 103)
  + buf_set_byte(b, off + 23, 115)
  + buf_set_byte(b, off + 24, 46)
  + buf_set_byte(b, off + 25, 106)
  + buf_set_byte(b, off + 26, 115)
  + buf_set_byte(b, off + 27, 111)
  + buf_set_byte(b, off + 28, 110);
effect(mmap)
fn lit_j_19(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 119)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 108)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 116)
  + buf_set_byte(b, off + 6, 47)
  + buf_set_byte(b, off + 7, 103)
  + buf_set_byte(b, off + 8, 115)
  + buf_set_byte(b, off + 9, 45)
  + buf_set_byte(b, off + 10, 99)
  + buf_set_byte(b, off + 11, 111)
  + buf_set_byte(b, off + 12, 100)
  + buf_set_byte(b, off + 13, 101)
  + buf_set_byte(b, off + 14, 46)
  + buf_set_byte(b, off + 15, 106)
  + buf_set_byte(b, off + 16, 115)
  + buf_set_byte(b, off + 17, 111)
  + buf_set_byte(b, off + 18, 110);
effect(mmap)
fn lit_j_20(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 119)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 108)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 116)
  + buf_set_byte(b, off + 6, 47)
  + buf_set_byte(b, off + 7, 111)
  + buf_set_byte(b, off + 8, 114)
  + buf_set_byte(b, off + 9, 97)
  + buf_set_byte(b, off + 10, 99)
  + buf_set_byte(b, off + 11, 108)
  + buf_set_byte(b, off + 12, 101)
  + buf_set_byte(b, off + 13, 46)
  + buf_set_byte(b, off + 14, 106)
  + buf_set_byte(b, off + 15, 115)
  + buf_set_byte(b, off + 16, 111)
  + buf_set_byte(b, off + 17, 110);
effect(mmap)
fn lit_j_21(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 119)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 108)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 116)
  + buf_set_byte(b, off + 6, 47)
  + buf_set_byte(b, off + 7, 116)
  + buf_set_byte(b, off + 8, 115)
  + buf_set_byte(b, off + 9, 99)
  + buf_set_byte(b, off + 10, 111)
  + buf_set_byte(b, off + 11, 110)
  + buf_set_byte(b, off + 12, 102)
  + buf_set_byte(b, off + 13, 105)
  + buf_set_byte(b, off + 14, 103)
  + buf_set_byte(b, off + 15, 46)
  + buf_set_byte(b, off + 16, 106)
  + buf_set_byte(b, off + 17, 115)
  + buf_set_byte(b, off + 18, 111)
  + buf_set_byte(b, off + 19, 110);
effect(mmap)
fn lit_e_0(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 99)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 112)
  + buf_set_byte(b, off + 3, 45)
  + buf_set_byte(b, off + 4, 105)
  + buf_set_byte(b, off + 5, 111)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 115)
  + buf_set_byte(b, off + 8, 101)
  + buf_set_byte(b, off + 9, 114)
  + buf_set_byte(b, off + 10, 118)
  + buf_set_byte(b, off + 11, 105)
  + buf_set_byte(b, off + 12, 99)
  + buf_set_byte(b, off + 13, 101)
  + buf_set_byte(b, off + 14, 47)
  + buf_set_byte(b, off + 15, 99)
  + buf_set_byte(b, off + 16, 97)
  + buf_set_byte(b, off + 17, 112)
  + buf_set_byte(b, off + 18, 95)
  + buf_set_byte(b, off + 19, 105)
  + buf_set_byte(b, off + 20, 111)
  + buf_set_byte(b, off + 21, 95)
  + buf_set_byte(b, off + 22, 98)
  + buf_set_byte(b, off + 23, 112)
  + buf_set_byte(b, off + 24, 102)
  + buf_set_byte(b, off + 25, 95)
  + buf_set_byte(b, off + 26, 115)
  + buf_set_byte(b, off + 27, 116)
  + buf_set_byte(b, off + 28, 97)
  + buf_set_byte(b, off + 29, 110)
  + buf_set_byte(b, off + 30, 100)
  + buf_set_byte(b, off + 31, 97)
  + buf_set_byte(b, off + 32, 108)
  + buf_set_byte(b, off + 33, 111)
  + buf_set_byte(b, off + 34, 110)
  + buf_set_byte(b, off + 35, 101)
  + buf_set_byte(b, off + 36, 46)
  + buf_set_byte(b, off + 37, 99);
effect(mmap)
fn lit_e_1(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 99)
  + buf_set_byte(b, off + 1, 111)
  + buf_set_byte(b, off + 2, 110)
  + buf_set_byte(b, off + 3, 116)
  + buf_set_byte(b, off + 4, 114)
  + buf_set_byte(b, off + 5, 97)
  + buf_set_byte(b, off + 6, 99)
  + buf_set_byte(b, off + 7, 116)
  + buf_set_byte(b, off + 8, 115)
  + buf_set_byte(b, off + 9, 47)
  + buf_set_byte(b, off + 10, 111)
  + buf_set_byte(b, off + 11, 98)
  + buf_set_byte(b, off + 12, 115)
  + buf_set_byte(b, off + 13, 101)
  + buf_set_byte(b, off + 14, 114)
  + buf_set_byte(b, off + 15, 118)
  + buf_set_byte(b, off + 16, 101)
  + buf_set_byte(b, off + 17, 46)
  + buf_set_byte(b, off + 18, 103)
  + buf_set_byte(b, off + 19, 115);
effect(mmap)
fn lit_e_2(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 104)
  + buf_set_byte(b, off + 1, 116)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 112)
  + buf_set_byte(b, off + 4, 45)
  + buf_set_byte(b, off + 5, 119)
  + buf_set_byte(b, off + 6, 97)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 101)
  + buf_set_byte(b, off + 10, 116)
  + buf_set_byte(b, off + 11, 47)
  + buf_set_byte(b, off + 12, 102)
  + buf_set_byte(b, off + 13, 114)
  + buf_set_byte(b, off + 14, 111)
  + buf_set_byte(b, off + 15, 110)
  + buf_set_byte(b, off + 16, 116)
  + buf_set_byte(b, off + 17, 101)
  + buf_set_byte(b, off + 18, 110)
  + buf_set_byte(b, off + 19, 100)
  + buf_set_byte(b, off + 20, 47)
  + buf_set_byte(b, off + 21, 97)
  + buf_set_byte(b, off + 22, 112)
  + buf_set_byte(b, off + 23, 105)
  + buf_set_byte(b, off + 24, 46)
  + buf_set_byte(b, off + 25, 116)
  + buf_set_byte(b, off + 26, 115);
effect(mmap)
fn lit_e_3(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 104)
  + buf_set_byte(b, off + 1, 116)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 112)
  + buf_set_byte(b, off + 4, 45)
  + buf_set_byte(b, off + 5, 119)
  + buf_set_byte(b, off + 6, 97)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 101)
  + buf_set_byte(b, off + 10, 116)
  + buf_set_byte(b, off + 11, 47)
  + buf_set_byte(b, off + 12, 102)
  + buf_set_byte(b, off + 13, 114)
  + buf_set_byte(b, off + 14, 111)
  + buf_set_byte(b, off + 15, 110)
  + buf_set_byte(b, off + 16, 116)
  + buf_set_byte(b, off + 17, 101)
  + buf_set_byte(b, off + 18, 110)
  + buf_set_byte(b, off + 19, 100)
  + buf_set_byte(b, off + 20, 47)
  + buf_set_byte(b, off + 21, 118)
  + buf_set_byte(b, off + 22, 105)
  + buf_set_byte(b, off + 23, 101)
  + buf_set_byte(b, off + 24, 119)
  + buf_set_byte(b, off + 25, 46)
  + buf_set_byte(b, off + 26, 116)
  + buf_set_byte(b, off + 27, 115);
effect(mmap)
fn lit_e_4(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 110)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 118)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 105)
  + buf_set_byte(b, off + 8, 109)
  + buf_set_byte(b, off + 9, 97)
  + buf_set_byte(b, off + 10, 103)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 47)
  + buf_set_byte(b, off + 13, 97)
  + buf_set_byte(b, off + 14, 118)
  + buf_set_byte(b, off + 15, 97)
  + buf_set_byte(b, off + 16, 116)
  + buf_set_byte(b, off + 17, 97)
  + buf_set_byte(b, off + 18, 114)
  + buf_set_byte(b, off + 19, 46)
  + buf_set_byte(b, off + 20, 103)
  + buf_set_byte(b, off + 21, 115);
effect(mmap)
fn lit_e_5(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 110)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 105)
  + buf_set_byte(b, off + 4, 118)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 106)
  + buf_set_byte(b, off + 8, 115)
  + buf_set_byte(b, off + 9, 111)
  + buf_set_byte(b, off + 10, 110)
  + buf_set_byte(b, off + 11, 47)
  + buf_set_byte(b, off + 12, 115)
  + buf_set_byte(b, off + 13, 117)
  + buf_set_byte(b, off + 14, 109)
  + buf_set_byte(b, off + 15, 46)
  + buf_set_byte(b, off + 16, 103)
  + buf_set_byte(b, off + 17, 115);
effect(mmap)
fn lit_e_6(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 112)
  + buf_set_byte(b, off + 1, 121)
  + buf_set_byte(b, off + 2, 116)
  + buf_set_byte(b, off + 3, 104)
  + buf_set_byte(b, off + 4, 111)
  + buf_set_byte(b, off + 5, 110)
  + buf_set_byte(b, off + 6, 45)
  + buf_set_byte(b, off + 7, 119)
  + buf_set_byte(b, off + 8, 97)
  + buf_set_byte(b, off + 9, 108)
  + buf_set_byte(b, off + 10, 108)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 116)
  + buf_set_byte(b, off + 13, 47)
  + buf_set_byte(b, off + 14, 108)
  + buf_set_byte(b, off + 15, 101)
  + buf_set_byte(b, off + 16, 100)
  + buf_set_byte(b, off + 17, 103)
  + buf_set_byte(b, off + 18, 101)
  + buf_set_byte(b, off + 19, 114)
  + buf_set_byte(b, off + 20, 46)
  + buf_set_byte(b, off + 21, 103)
  + buf_set_byte(b, off + 22, 115);
effect(mmap)
fn lit_e_7(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 115)
  + buf_set_byte(b, off + 1, 116)
  + buf_set_byte(b, off + 2, 100)
  + buf_set_byte(b, off + 3, 45)
  + buf_set_byte(b, off + 4, 115)
  + buf_set_byte(b, off + 5, 101)
  + buf_set_byte(b, off + 6, 114)
  + buf_set_byte(b, off + 7, 118)
  + buf_set_byte(b, off + 8, 105)
  + buf_set_byte(b, off + 9, 99)
  + buf_set_byte(b, off + 10, 101)
  + buf_set_byte(b, off + 11, 45)
  + buf_set_byte(b, off + 12, 112)
  + buf_set_byte(b, off + 13, 105)
  + buf_set_byte(b, off + 14, 108)
  + buf_set_byte(b, off + 15, 111)
  + buf_set_byte(b, off + 16, 116)
  + buf_set_byte(b, off + 17, 47)
  + buf_set_byte(b, off + 18, 109)
  + buf_set_byte(b, off + 19, 97)
  + buf_set_byte(b, off + 20, 105)
  + buf_set_byte(b, off + 21, 110)
  + buf_set_byte(b, off + 22, 46)
  + buf_set_byte(b, off + 23, 103)
  + buf_set_byte(b, off + 24, 115);
effect(mmap)
fn lit_e_8(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 117)
  + buf_set_byte(b, off + 1, 110)
  + buf_set_byte(b, off + 2, 105)
  + buf_set_byte(b, off + 3, 118)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 114)
  + buf_set_byte(b, off + 6, 115)
  + buf_set_byte(b, off + 7, 97)
  + buf_set_byte(b, off + 8, 108)
  + buf_set_byte(b, off + 9, 45)
  + buf_set_byte(b, off + 10, 115)
  + buf_set_byte(b, off + 11, 116)
  + buf_set_byte(b, off + 12, 100)
  + buf_set_byte(b, off + 13, 45)
  + buf_set_byte(b, off + 14, 104)
  + buf_set_byte(b, off + 15, 101)
  + buf_set_byte(b, off + 16, 108)
  + buf_set_byte(b, off + 17, 108)
  + buf_set_byte(b, off + 18, 111)
  + buf_set_byte(b, off + 19, 47)
  + buf_set_byte(b, off + 20, 109)
  + buf_set_byte(b, off + 21, 97)
  + buf_set_byte(b, off + 22, 105)
  + buf_set_byte(b, off + 23, 110)
  + buf_set_byte(b, off + 24, 46)
  + buf_set_byte(b, off + 25, 103)
  + buf_set_byte(b, off + 26, 115);
effect(mmap)
fn lit_e_9(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 119)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 108)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 116)
  + buf_set_byte(b, off + 6, 47)
  + buf_set_byte(b, off + 7, 108)
  + buf_set_byte(b, off + 8, 101)
  + buf_set_byte(b, off + 9, 100)
  + buf_set_byte(b, off + 10, 103)
  + buf_set_byte(b, off + 11, 101)
  + buf_set_byte(b, off + 12, 114)
  + buf_set_byte(b, off + 13, 46)
  + buf_set_byte(b, off + 14, 116)
  + buf_set_byte(b, off + 15, 115);
effect(mmap)
fn lit_e_10(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 119)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 108)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 116)
  + buf_set_byte(b, off + 6, 47)
  + buf_set_byte(b, off + 7, 116)
  + buf_set_byte(b, off + 8, 114)
  + buf_set_byte(b, off + 9, 97)
  + buf_set_byte(b, off + 10, 110)
  + buf_set_byte(b, off + 11, 115)
  + buf_set_byte(b, off + 12, 102)
  + buf_set_byte(b, off + 13, 101)
  + buf_set_byte(b, off + 14, 114)
  + buf_set_byte(b, off + 15, 46)
  + buf_set_byte(b, off + 16, 116)
  + buf_set_byte(b, off + 17, 115);
effect(mmap)
fn lit_e_11(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 119)
  + buf_set_byte(b, off + 1, 97)
  + buf_set_byte(b, off + 2, 108)
  + buf_set_byte(b, off + 3, 108)
  + buf_set_byte(b, off + 4, 101)
  + buf_set_byte(b, off + 5, 116)
  + buf_set_byte(b, off + 6, 47)
  + buf_set_byte(b, off + 7, 118)
  + buf_set_byte(b, off + 8, 105)
  + buf_set_byte(b, off + 9, 101)
  + buf_set_byte(b, off + 10, 119)
  + buf_set_byte(b, off + 11, 46)
  + buf_set_byte(b, off + 12, 116)
  + buf_set_byte(b, off + 13, 115);
effect(mmap)
fn lit_e_12(b:int, off:int) -> int =
  buf_set_byte(b, off + 0, 122)
  + buf_set_byte(b, off + 1, 101)
  + buf_set_byte(b, off + 2, 114)
  + buf_set_byte(b, off + 3, 111)
  + buf_set_byte(b, off + 4, 45)
  + buf_set_byte(b, off + 5, 99)
  + buf_set_byte(b, off + 6, 111)
  + buf_set_byte(b, off + 7, 112)
  + buf_set_byte(b, off + 8, 121)
  + buf_set_byte(b, off + 9, 45)
  + buf_set_byte(b, off + 10, 102)
  + buf_set_byte(b, off + 11, 114)
  + buf_set_byte(b, off + 12, 97)
  + buf_set_byte(b, off + 13, 109)
  + buf_set_byte(b, off + 14, 101)
  + buf_set_byte(b, off + 15, 45)
  + buf_set_byte(b, off + 16, 97)
  + buf_set_byte(b, off + 17, 98)
  + buf_set_byte(b, off + 18, 105)
  + buf_set_byte(b, off + 19, 47)
  + buf_set_byte(b, off + 20, 102)
  + buf_set_byte(b, off + 21, 114)
  + buf_set_byte(b, off + 22, 97)
  + buf_set_byte(b, off + 23, 109)
  + buf_set_byte(b, off + 24, 101)
  + buf_set_byte(b, off + 25, 95)
  + buf_set_byte(b, off + 26, 97)
  + buf_set_byte(b, off + 27, 98)
  + buf_set_byte(b, off + 28, 105)
  + buf_set_byte(b, off + 29, 95)
  + buf_set_byte(b, off + 30, 101)
  + buf_set_byte(b, off + 31, 120)
  + buf_set_byte(b, off + 32, 97)
  + buf_set_byte(b, off + 33, 109)
  + buf_set_byte(b, off + 34, 112)
  + buf_set_byte(b, off + 35, 108)
  + buf_set_byte(b, off + 36, 101)
  + buf_set_byte(b, off + 37, 46)
  + buf_set_byte(b, off + 38, 103)
  + buf_set_byte(b, off + 39, 115);

effect(mmap, write)
fn do_list(b:int) -> int =
  let l = lit_list_body(b, 2048) in
  let w = l != 999999999 ? sys_write(1, b + 2048, 571) : 0 in
  w != 999999999 ? 0 : 0;

effect(mmap, write)
fn do_wallet_observe(b:int) -> int =
  let l1 = lit_wobs_h(b, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b + 2048, 107) : 0 in
  let u1 = w1 != 999999999 ? put_u64(1, b, 70) : 0 in
  let l2 = u1 != 999999999 ? lit_wobs_m(b, 2048) : 0 in let w2 = l2 != 999999999 ? sys_write(1, b + 2048, 266) : 0 in
  let u2 = w2 != 999999999 ? put_u64(1, b, 70) : 0 in
  let l3 = u2 != 999999999 ? lit_wobs_t(b, 2048) : 0 in let w3 = l3 != 999999999 ? sys_write(1, b + 2048, 6) : 0 in
  w3 != 999999999 ? 0 : 0;

effect(mmap, write)
fn do_contract(b:int, is_preview:int) -> int =
  let b1 = copy_argv_z(b, 2, 512, 63) in
  let b2 = copy_argv_z(b1, 3, 1024, 63) in
  let l1 = c_len(b2, 512, 63) in
  let l2 = c_len(b2, 1024, 63) in
  (parse_i64_buf(b2, 512, l1, 4720) == 0 || parse_i64_buf(b2, 1024, l2, 4728) == 0) ? (
    let le = lit_err_int(b2, 2048) in let w = le != 999999999 ? sys_write(2, b2 + 2048, 16) : 0 in w != 999999999 ? 3 : 3
  ) : (
    let bal = rd64(b2, 4720) in
    let amt = rd64(b2, 4728) in
    (amt < 0 || amt > bal) ? (
      let lt = lit_c_throw(b2, 2048) in let w = lt != 999999999 ? sys_write(1, b2 + 2048, 65) : 0 in w != 999999999 ? 0 : 0
    ) : (
      let res = bal - amt in
      is_preview == 1 ? (
        let lh = lit_c_ret_s(b2, 2048) in let w0 = lh != 999999999 ? sys_write(1, b2 + 2048, 26) : 0 in
        let u0 = w0 != 999999999 ? put_u64(1, b2, res) : 0 in
        let lt = u0 != 999999999 ? lit_c_end_s(b2, 2048) : 0 in let w1 = lt != 999999999 ? sys_write(1, b2 + 2048, 3) : 0 in
        w1 != 999999999 ? 0 : 0
      ) : (
        let lh = lit_c_ret_n(b2, 2048) in let w0 = lh != 999999999 ? sys_write(1, b2 + 2048, 25) : 0 in
        let u0 = w0 != 999999999 ? put_u64(1, b2, res) : 0 in
        let lt = u0 != 999999999 ? lit_c_end_n(b2, 2048) : 0 in let w1 = lt != 999999999 ? sys_write(1, b2 + 2048, 2) : 0 in
        w1 != 999999999 ? 0 : 0
      )
    )
  );

effect(mmap, openat, read, close, write)
fn man_one_0(b:int, dlen:int) -> int =
  let l = lit_m_0(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 24) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn man_one_1(b:int, dlen:int) -> int =
  let l = lit_m_1(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 32) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn man_one_2(b:int, dlen:int) -> int =
  let l = lit_m_2(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 33) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn man_one_3(b:int, dlen:int) -> int =
  let l = lit_m_3(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 26) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn man_one_4(b:int, dlen:int) -> int =
  let l = lit_m_4(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 19) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn man_one_5(b:int, dlen:int) -> int =
  let l = lit_m_5(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 18) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn man_one_6(b:int, dlen:int) -> int =
  let l = lit_m_6(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 21) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (let le = lit_err_oman(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 18) : 0 in w != 999999999 ? 3 : 3) : (
      validate_json(b, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) in
        z != 999999999 ? 0 : 0
      )
    )
  );

effect(mmap, openat, read, close, write)
fn do_verify_manifests(b:int, has_arg:int) -> int =
  let b1 = has_arg == 1 ? copy_argv_z(b, 2, 512, 400) : (let l = lit_def_ex(b, 512) in l != 999999999 ? b : b) in
  let dlen = c_len(b1, 512, 400) in
  let z = wr64(b1, 4608, 0 - 3750763034362895579) + wr64(b1, 4616, 0) in
  let rc = z != 999999999 ? ((let r0 = man_one_0(b, dlen) in r0 != 0 ? r0 : (let r1 = man_one_1(b, dlen) in r1 != 0 ? r1 : (let r2 = man_one_2(b, dlen) in r2 != 0 ? r2 : (let r3 = man_one_3(b, dlen) in r3 != 0 ? r3 : (let r4 = man_one_4(b, dlen) in r4 != 0 ? r4 : (let r5 = man_one_5(b, dlen) in r5 != 0 ? r5 : (let r6 = man_one_6(b, dlen) in r6 != 0 ? r6 : 0)))))))) : 3 in
  rc != 0 ? rc : (
    let l1 = lit_man_h(b1, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b1 + 2048, 36) : 0 in
    let u1 = w1 != 999999999 ? put_u64(1, b1, rd64(b1, 4616)) : 0 in
    let l2 = u1 != 999999999 ? lit_fnv_k(b1, 2048) : 0 in let w2 = l2 != 999999999 ? sys_write(1, b1 + 2048, 9) : 0 in
    let u2 = w2 != 999999999 ? put_hex64(1, b1, rd64(b1, 4608)) : 0 in
    let l3 = u2 != 999999999 ? lit_nf_t(b1, 2048) : 0 in let w3 = l3 != 999999999 ? sys_write(1, b1 + 2048, 17) : 0 in
    w3 != 999999999 ? 0 : 0
  );

effect(mmap, openat, read, close, write)
fn allj_one_0(b:int, dlen:int) -> int =
  let l = lit_j_0(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 28) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_0(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 28) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_0(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 28) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_1(b:int, dlen:int) -> int =
  let l = lit_j_1(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 21) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_1(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 21) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_1(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 21) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_2(b:int, dlen:int) -> int =
  let l = lit_j_2(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 32) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_2(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 32) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_2(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 32) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_3(b:int, dlen:int) -> int =
  let l = lit_j_3(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 33) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_3(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 33) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_3(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 33) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_4(b:int, dlen:int) -> int =
  let l = lit_j_4(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 34) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_4(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 34) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_4(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 34) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_5(b:int, dlen:int) -> int =
  let l = lit_j_5(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 24) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_5(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 24) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_5(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 24) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_6(b:int, dlen:int) -> int =
  let l = lit_j_6(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 30) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_6(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 30) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_6(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 30) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_7(b:int, dlen:int) -> int =
  let l = lit_j_7(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 29) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_7(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 29) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_7(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 29) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_8(b:int, dlen:int) -> int =
  let l = lit_j_8(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 32) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_8(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 32) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_8(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 32) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_9(b:int, dlen:int) -> int =
  let l = lit_j_9(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 29) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_9(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 29) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_9(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 29) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_10(b:int, dlen:int) -> int =
  let l = lit_j_10(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 30) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_10(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 30) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_10(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 30) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_11(b:int, dlen:int) -> int =
  let l = lit_j_11(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 24) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_11(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 24) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_11(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 24) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_12(b:int, dlen:int) -> int =
  let l = lit_j_12(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 32) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_12(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 32) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_12(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 32) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_13(b:int, dlen:int) -> int =
  let l = lit_j_13(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 28) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_13(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 28) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_13(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 28) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_14(b:int, dlen:int) -> int =
  let l = lit_j_14(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 24) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_14(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 24) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_14(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 24) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_15(b:int, dlen:int) -> int =
  let l = lit_j_15(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 30) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_15(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 30) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_15(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 30) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_16(b:int, dlen:int) -> int =
  let l = lit_j_16(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 36) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_16(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 36) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_16(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 36) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_17(b:int, dlen:int) -> int =
  let l = lit_j_17(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 26) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_17(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 26) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_17(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 26) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_18(b:int, dlen:int) -> int =
  let l = lit_j_18(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 29) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_18(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 29) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_18(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 29) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_19(b:int, dlen:int) -> int =
  let l = lit_j_19(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 19) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_19(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 19) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_19(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 19) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_20(b:int, dlen:int) -> int =
  let l = lit_j_20(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 18) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_20(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 18) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_20(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 18) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, read, close, write)
fn allj_one_21(b:int, dlen:int) -> int =
  let l = lit_j_21(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 20) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    let sz = read_file_nf(b, 3072, plen, 8192, 65536) in
    sz < 0 ? (
      let le = lit_err_ojson_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let lr = w0 != 999999999 ? lit_j_21(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 20) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      validate_json(b, 8192, sz, 0) == 0 ? (
        let le = lit_err_ijson_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 17) : 0 in
        let lr = w0 != 999999999 ? lit_j_21(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 20) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let h = fnv1a_64(b, 8192, sz) in
        let z = wr64(b, 4608, (rd64(b, 4608) ^ h) * 1099511628211) + wr64(b, 4616, rd64(b, 4616) + sz) + wr64(b, 4624, rd64(b, 4624) + 1) in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_0(b:int, dlen:int) -> int =
  let l = lit_e_0(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 38) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_0(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 38) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_0(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 38) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_1(b:int, dlen:int) -> int =
  let l = lit_e_1(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 20) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_1(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 20) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_1(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 20) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_2(b:int, dlen:int) -> int =
  let l = lit_e_2(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 27) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_2(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 27) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_2(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 27) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_3(b:int, dlen:int) -> int =
  let l = lit_e_3(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 28) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_3(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 28) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_3(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 28) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_4(b:int, dlen:int) -> int =
  let l = lit_e_4(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 22) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_4(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 22) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_4(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 22) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_5(b:int, dlen:int) -> int =
  let l = lit_e_5(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 18) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_5(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 18) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_5(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 18) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_6(b:int, dlen:int) -> int =
  let l = lit_e_6(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 23) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_6(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 23) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_6(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 23) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_7(b:int, dlen:int) -> int =
  let l = lit_e_7(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 25) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_7(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 25) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_7(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 25) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_8(b:int, dlen:int) -> int =
  let l = lit_e_8(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 27) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_8(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 27) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_8(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 27) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_9(b:int, dlen:int) -> int =
  let l = lit_e_9(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 16) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_9(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 16) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_9(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 16) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_10(b:int, dlen:int) -> int =
  let l = lit_e_10(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 18) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_10(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 18) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_10(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 18) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_11(b:int, dlen:int) -> int =
  let l = lit_e_11(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 14) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_11(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_11(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 14) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );
effect(mmap, openat, close, write)
fn ent_one_12(b:int, dlen:int) -> int =
  let l = lit_e_12(b, 2048) in
  let okj = l != 999999999 ? join_path(b, 3072, 1024, 512, dlen, 2048, 40) : 0 in
  okj == 0 ? (let le = lit_err_path(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 9) : 0 in w != 999999999 ? 3 : 3) : (
    let plen = rd64(b, 1808) in
    has_dotdot(b, 3072, plen) == 1 ? (
      let le = lit_err_oent_sp(b, 2048) in
      let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
      let lr = w0 != 999999999 ? lit_e_12(b, 2048) : 0 in
      let w1 = lr != 999999999 ? sys_write(2, b + 2048, 40) : 0 in
      let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
      let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
      w2 != 999999999 ? 3 : 3
    ) : (
      let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
      fd < 0 ? (
        let le = lit_err_oent_sp(b, 2048) in
        let w0 = le != 999999999 ? sys_write(2, b + 2048, 15) : 0 in
        let lr = w0 != 999999999 ? lit_e_12(b, 2048) : 0 in
        let w1 = lr != 999999999 ? sys_write(2, b + 2048, 40) : 0 in
        let ln1 = w1 != 999999999 ? lit_nl(b, 2048) : 0 in
        let w2 = ln1 != 999999999 ? sys_write(2, b + 2048, 1) : 0 in
        w2 != 999999999 ? 3 : 3
      ) : (
        let cl = sys_close(fd) in
        let z = cl != 999999999 ? wr64(b, 4632, rd64(b, 4632) + 1) : 0 in
        z != 999999999 ? 0 : 0
      )
    )
  );

effect(mmap, openat, read, close, write)
fn do_verify_all_examples(b:int, has_arg:int) -> int =
  let b1 = has_arg == 1 ? copy_argv_z(b, 2, 512, 400) : (let l = lit_def_ex(b, 512) in l != 999999999 ? b : b) in
  let dlen = c_len(b1, 512, 400) in
  let z = wr64(b1, 4608, 0 - 3750763034362895579) + wr64(b1, 4616, 0) + wr64(b1, 4624, 0) + wr64(b1, 4632, 0) in
  let rc1 = z != 999999999 ? ((let r0 = allj_one_0(b, dlen) in r0 != 0 ? r0 : (let r1 = allj_one_1(b, dlen) in r1 != 0 ? r1 : (let r2 = allj_one_2(b, dlen) in r2 != 0 ? r2 : (let r3 = allj_one_3(b, dlen) in r3 != 0 ? r3 : (let r4 = allj_one_4(b, dlen) in r4 != 0 ? r4 : (let r5 = allj_one_5(b, dlen) in r5 != 0 ? r5 : (let r6 = allj_one_6(b, dlen) in r6 != 0 ? r6 : (let r7 = allj_one_7(b, dlen) in r7 != 0 ? r7 : (let r8 = allj_one_8(b, dlen) in r8 != 0 ? r8 : (let r9 = allj_one_9(b, dlen) in r9 != 0 ? r9 : (let r10 = allj_one_10(b, dlen) in r10 != 0 ? r10 : (let r11 = allj_one_11(b, dlen) in r11 != 0 ? r11 : (let r12 = allj_one_12(b, dlen) in r12 != 0 ? r12 : (let r13 = allj_one_13(b, dlen) in r13 != 0 ? r13 : (let r14 = allj_one_14(b, dlen) in r14 != 0 ? r14 : (let r15 = allj_one_15(b, dlen) in r15 != 0 ? r15 : (let r16 = allj_one_16(b, dlen) in r16 != 0 ? r16 : (let r17 = allj_one_17(b, dlen) in r17 != 0 ? r17 : (let r18 = allj_one_18(b, dlen) in r18 != 0 ? r18 : (let r19 = allj_one_19(b, dlen) in r19 != 0 ? r19 : (let r20 = allj_one_20(b, dlen) in r20 != 0 ? r20 : (let r21 = allj_one_21(b, dlen) in r21 != 0 ? r21 : 0))))))))))))))))))))))) : 3 in
  rc1 != 0 ? rc1 : (
    let rc2 = ((let r0 = ent_one_0(b, dlen) in r0 != 0 ? r0 : (let r1 = ent_one_1(b, dlen) in r1 != 0 ? r1 : (let r2 = ent_one_2(b, dlen) in r2 != 0 ? r2 : (let r3 = ent_one_3(b, dlen) in r3 != 0 ? r3 : (let r4 = ent_one_4(b, dlen) in r4 != 0 ? r4 : (let r5 = ent_one_5(b, dlen) in r5 != 0 ? r5 : (let r6 = ent_one_6(b, dlen) in r6 != 0 ? r6 : (let r7 = ent_one_7(b, dlen) in r7 != 0 ? r7 : (let r8 = ent_one_8(b, dlen) in r8 != 0 ? r8 : (let r9 = ent_one_9(b, dlen) in r9 != 0 ? r9 : (let r10 = ent_one_10(b, dlen) in r10 != 0 ? r10 : (let r11 = ent_one_11(b, dlen) in r11 != 0 ? r11 : (let r12 = ent_one_12(b, dlen) in r12 != 0 ? r12 : 0)))))))))))))) in
    rc2 != 0 ? rc2 : (
      let l1 = lit_all_h(b1, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b1 + 2048, 21) : 0 in
      let u1 = w1 != 999999999 ? put_u64(1, b1, rd64(b1, 4624)) : 0 in
      let l2 = u1 != 999999999 ? lit_all_e(b1, 2048) : 0 in let w2 = l2 != 999999999 ? sys_write(1, b1 + 2048, 9) : 0 in
      let u2 = w2 != 999999999 ? put_u64(1, b1, rd64(b1, 4632)) : 0 in
      let l3 = u2 != 999999999 ? lit_all_b(b1, 2048) : 0 in let w3 = l3 != 999999999 ? sys_write(1, b1 + 2048, 7) : 0 in
      let u3 = w3 != 999999999 ? put_u64(1, b1, rd64(b1, 4616)) : 0 in
      let l4 = u3 != 999999999 ? lit_fnv_k(b1, 2048) : 0 in let w4 = l4 != 999999999 ? sys_write(1, b1 + 2048, 9) : 0 in
      let u4 = w4 != 999999999 ? put_hex64(1, b1, rd64(b1, 4608)) : 0 in
      let l5 = u4 != 999999999 ? lit_nf_t(b1, 2048) : 0 in let w5 = l5 != 999999999 ? sys_write(1, b1 + 2048, 17) : 0 in
      w5 != 999999999 ? 0 : 0
    )
  );

effect(mmap, openat, read, close, write)
fn do_verify_file(b:int) -> int =
  let b1 = copy_argv_z(b, 2, 512, 400) in
  let pl = c_len(b1, 512, 400) in
  let sz = read_file_nf(b1, 512, pl, 8192, 65536) in
  sz < 0 ? (let le = lit_err_ofil(b1, 2048) in let w = le != 999999999 ? sys_write(2, b1 + 2048, 14) : 0 in w != 999999999 ? 3 : 3) : (
    validate_json(b1, 8192, sz, 1) == 0 ? (let le = lit_err_ijson(b1, 2048) in let w = le != 999999999 ? sys_write(2, b1 + 2048, 17) : 0 in w != 999999999 ? 3 : 3) : (
      let h = fnv1a_64(b1, 8192, sz) in
      let l1 = lit_fil_h(b1, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b1 + 2048, 19) : 0 in
      let u1 = w1 != 999999999 ? put_u64(1, b1, sz) : 0 in
      let l2 = u1 != 999999999 ? lit_fnv_k(b1, 2048) : 0 in let w2 = l2 != 999999999 ? sys_write(1, b1 + 2048, 9) : 0 in
      let u2 = w2 != 999999999 ? put_hex64(1, b1, h) : 0 in
      let l3 = u2 != 999999999 ? lit_nf_t(b1, 2048) : 0 in let w3 = l3 != 999999999 ? sys_write(1, b1 + 2048, 17) : 0 in
      w3 != 999999999 ? 0 : 0
    )
  );

effect(mmap)
fn bench_step(b:int, i:int) -> int =
  let amt = i & 127 in
  let res = amt <= 1000 ? (1000 - amt) : (0 - 1) in
  let acc = (rd64(b, 4736) ^ res) * 1099511628211 in
  let z = wr64(b, 4736, acc) in
  z != 999999999 ? b : b;

effect(mmap, write, clock_gettime)
fn do_bench(b:int, has_arg:int) -> int =
  let ok = has_arg == 0 ? wr64(b, 4720, 100000) : (
    let b1 = copy_argv_z(b, 2, 512, 63) in
    let nl = c_len(b1, 512, 63) in
    parse_i64_buf(b1, 512, nl, 4720)
  ) in
  let iters = ok == 1 ? rd64(b, 4720) : 0 in
  (ok != 1 || iters <= 0 || iters > 10000000) ? (
    let le = lit_err_bi(b, 2048) in let w = le != 999999999 ? sys_write(2, b + 2048, 16) : 0 in w != 999999999 ? 3 : 3
  ) : (
    let t0 = sys_clock_gettime(1, b + 4752) in
    let z = t0 != 999999999 ? wr64(b, 4736, 0 - 3750763034362895579) : 0 in
    let b1 = z != 999999999 ? iterate(bench_step, iters, b) : b in
    let t1 = sys_clock_gettime(1, b1 + 4768) in
    let ns_raw = t1 != 999999999 ? ((rd64(b1, 4768) - rd64(b1, 4752)) * 1000000000 + (rd64(b1, 4776) - rd64(b1, 4760))) : 0 in
    let ns = ns_raw < 0 ? 0 : ns_raw in
    let l1 = lit_bn_h(b1, 2048) in let w1 = l1 != 999999999 ? sys_write(1, b1 + 2048, 15) : 0 in
    let u1 = w1 != 999999999 ? put_u64(1, b1, iters) : 0 in
    let l2 = u1 != 999999999 ? lit_bn_n(b1, 2048) : 0 in let w2 = l2 != 999999999 ? sys_write(1, b1 + 2048, 4) : 0 in
    let u2 = w2 != 999999999 ? put_u64(1, b1, ns) : 0 in
    let l3 = u2 != 999999999 ? lit_bn_c(b1, 2048) : 0 in let w3 = l3 != 999999999 ? sys_write(1, b1 + 2048, 10) : 0 in
    let u3 = w3 != 999999999 ? put_hex64(1, b1, rd64(b1, 4736)) : 0 in
    let ln = u3 != 999999999 ? lit_nl(b1, 2048) : 0 in let wn = ln != 999999999 ? sys_write(1, b1 + 2048, 1) : 0 in
    wn != 999999999 ? 0 : 0
  );

effect(mmap, write)
fn do_selftest(b:int) -> int =
  let l1 = lit_st_ok_j(b, 8192) in
  let ok1 = l1 != 999999999 ? validate_json(b, 8192, 19, 1) : 0 in
  let l2 = lit_st_bad_j(b, 8192) in
  let ok2 = l2 != 999999999 ? validate_json(b, 8192, 10, 1) : 1 in
  let l3 = lit_st_ok_a(b, 8192) in
  let ok3 = l3 != 999999999 ? validate_json(b, 8192, 13, 0) : 0 in
  let l4 = lit_st_bad_a(b, 8192) in
  let ok4 = l4 != 999999999 ? validate_json(b, 8192, 5, 0) : 1 in
  let l5 = lit_st_dd(b, 8192) in
  let ok5 = l5 != 999999999 ? has_dotdot(b, 8192, 9) : 0 in
  let l6 = lit_st_nodd(b, 8192) in
  let ok6 = l6 != 999999999 ? has_dotdot(b, 8192, 28) : 1 in
  (ok1 == 1 && ok2 == 0 && ok3 == 1 && ok4 == 0 && ok5 == 1 && ok6 == 0) ? (
    let l = lit_st_ok(b, 2048) in let w = l != 999999999 ? sys_write(1, b + 2048, 33) : 0 in w != 999999999 ? 0 : 0
  ) : 1;

effect(mmap)
fn cmd_eq(b:int, cmd_len:int, lit_len:int) -> int =
  (cmd_len == lit_len && cmp_buf_eq(b, 256, 2048, lit_len) == 1) ? 1 : 0;

effect(mmap, openat, read, close, write, clock_gettime)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac < 2 ? (let l = lit_usage(b, 2048) in let w = l != 999999999 ? sys_write(2, b + 2048, 194) : 0 in w != 999999999 ? 2 : 2) : (
    let b1 = copy_argv_z(b, 1, 256, 127) in
    let cl = c_len(b1, 256, 127) in
    let is_l1 = (let l = lit_c_list(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 6) : 0) in
    let is_l2 = (let l = lit_c_help(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 4) : 0) in
    let is_l3 = (let l = lit_c_help2(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 6) : 0) in
    (is_l1 == 1 || is_l2 == 1 || is_l3 == 1) ? do_list(b1) : (
      (let l = lit_c_selftest(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 10) : 0) == 1 ? do_selftest(b1) : (
        (let l = lit_c_wobs(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 14) : 0) == 1 ? do_wallet_observe(b1) : (
          (let l = lit_c_cdeb(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 14) : 0) == 1 ? (
            ac != 4 ? (let le = lit_err_args(b1, 2048) in let w = le != 999999999 ? sys_write(2, b1 + 2048, 9) : 0 in w != 999999999 ? 2 : 2) : do_contract(b1, 0)
          ) : (
            (let l = lit_c_cpre(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 16) : 0) == 1 ? (
              ac != 4 ? (let le = lit_err_args(b1, 2048) in let w = le != 999999999 ? sys_write(2, b1 + 2048, 9) : 0 in w != 999999999 ? 2 : 2) : do_contract(b1, 1)
            ) : (
              (let l = lit_c_vman(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 16) : 0) == 1 ? do_verify_manifests(b1, ac >= 3 ? 1 : 0) : (
                (let l = lit_c_vall(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 19) : 0) == 1 ? do_verify_all_examples(b1, ac >= 3 ? 1 : 0) : (
                  (let l = lit_c_vfil(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 11) : 0) == 1 ? (
                    ac != 3 ? (let le = lit_err_args(b1, 2048) in let w = le != 999999999 ? sys_write(2, b1 + 2048, 9) : 0 in w != 999999999 ? 2 : 2) : do_verify_file(b1)
                  ) : (
                    (let l = lit_c_bench(b1, 2048) in l != 999999999 ? cmd_eq(b1, cl, 5) : 0) == 1 ? do_bench(b1, ac >= 3 ? 1 : 0) : (
                      let le = lit_err_unk(b1, 2048) in let w = le != 999999999 ? sys_write(2, b1 + 2048, 16) : 0 in w != 999999999 ? 3 : 3
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );
