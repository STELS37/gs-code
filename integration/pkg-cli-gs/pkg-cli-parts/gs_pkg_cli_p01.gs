// Pure-GS zero-libc replacement for integration/pkg-cli-gs/gs_pkg_cli.c (B29)

effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn fx_open_dir(p:int) -> int = sys_openat(0 - 100, p, 196608, 0);
effect(openat) fn fx_getdents64(fd:int, buf:int, n:int) -> int = sys_getdents64(fd, buf, n);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(proc) fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

effect(mmap)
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
fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let z =
    buf_set_byte(b, off, v & 255) +
    buf_set_byte(b, off + 1, (v >> 8) & 255) +
    buf_set_byte(b, off + 2, (v >> 16) & 255) +
    buf_set_byte(b, off + 3, (v >> 24) & 255) +
    buf_set_byte(b, off + 4, (v >> 32) & 255) +
    buf_set_byte(b, off + 5, (v >> 40) & 255) +
    buf_set_byte(b, off + 6, (v >> 48) & 255) +
    buf_set_byte(b, off + 7, (v >> 56) & 255) in
  z != 999999999 ? b : b;

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

effect(write)
fn put_s(b:int, off:int, n:int) -> int =
  let w = fx_write(1, b + off, n) in
  w != 999999999 ? 0 : 1;

effect(write)
fn put_e(b:int, off:int, n:int) -> int =
  let w = fx_write(2, b + off, n) in
  w != 999999999 ? 0 : 1;

// zero_mem
effect(mmap)
fn step_zero(b:int, i:int) -> int =
  let z = buf_set_byte(b, rd64(b, 157216) + i, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn zero_mem(b:int, dst:int, n:int) -> int =
  let z = wr64(b, 157216, dst) in
  iterate(step_zero, n, z);

// copy_mem
effect(mmap)
fn step_copy(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 157224) + i) in
  let z = buf_set_byte(b, rd64(b, 157216) + i, c) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_mem(b:int, dst:int, src:int, n:int) -> int =
  let z1 = wr64(b, 157216, dst) in
  let z2 = wr64(z1, 157224, src) in
  iterate(step_copy, n, z2);

// copy_cstr (cap <= 1024)
effect(mmap)
fn step_copy_cstr(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 157224) + i) in
    let z = buf_set_byte(b, rd64(b, 157216) + i, c) in
    c == 0 ? (z != 999999999 ? wr64(b, 157264, 1) : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn copy_cstr(b:int, dst:int, src:int, cap:int) -> int =
  let z0 = wr64(b, 157216, dst) in
  let z1 = wr64(z0, 157224, src) in
  let z2 = wr64(z1, 157264, 0) in
  let z3 = iterate(step_copy_cstr, cap - 1, z2) in
  let z4 = buf_set_byte(z3, dst + cap - 1, 0) in
  z4 != 999999999 ? 0 : 1;

// load_argv (cap <= 1024)
effect(mmap)
fn step_load_argv(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 157240), i) in
    let z = buf_set_byte(b, rd64(b, 157216) + i, c) in
    c == 0 ? (z != 999999999 ? wr64(b, 157264, 1) : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn load_argv(b:int, idx:int, dst:int, cap:int) -> int =
  let z0 = wr64(b, 157240, idx) in
  let z1 = wr64(z0, 157216, dst) in
  let z2 = wr64(z1, 157264, 0) in
  let z3 = iterate(step_load_argv, cap - 1, z2) in
  let z4 = buf_set_byte(z3, dst + cap - 1, 0) in
  z4 != 999999999 ? 0 : 1;

// st_len (bounded 1024)
effect(mmap)
fn step_st_len(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    buf_byte(b, rd64(b, 157224) + i) == 0 ? wr64(b, 157264, 1) : wr64(b, 157256, i + 1)
  );

effect(mmap)
fn st_len(b:int, off:int) -> int =
  let z0 = wr64(b, 157224, off) in
  let z1 = wr64(z0, 157264, 0) in
  let z2 = wr64(z1, 157256, 0) in
  let z3 = iterate(step_st_len, 1024, z2) in
  rd64(z3, 157256);

effect(mmap, write)
fn put_cstr(b:int, off:int) -> int =
  put_s(b, off, st_len(b, off));

// st_eq
effect(mmap)
fn step_st_eq(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    let ba = buf_byte(b, rd64(b, 157272) + i) in
    let bc = buf_byte(b, rd64(b, 157280) + i) in
    ba != bc ? wr64(wr64(b, 157256, 0), 157264, 1) : (
      ba == 0 ? wr64(b, 157264, 1) : b
    )
  );

effect(mmap)
fn st_eq(b:int, a:int, c:int) -> int =
  let z0 = wr64(b, 157272, a) in
  let z1 = wr64(z0, 157280, c) in
  let z2 = wr64(z1, 157264, 0) in
  let z3 = wr64(z2, 157256, 1) in
  let z4 = iterate(step_st_eq, 1024, z3) in
  rd64(z4, 157256);

// st_starts
effect(mmap)
fn step_st_starts(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    let bp = buf_byte(b, rd64(b, 157280) + i) in
    bp == 0 ? wr64(b, 157264, 1) : (
      buf_byte(b, rd64(b, 157272) + i) != bp ? wr64(wr64(b, 157256, 0), 157264, 1) : b
    )
  );

effect(mmap)
fn st_starts(b:int, s:int, pfx:int) -> int =
  let z0 = wr64(b, 157272, s) in
  let z1 = wr64(z0, 157280, pfx) in
  let z2 = wr64(z1, 157264, 0) in
  let z3 = wr64(z2, 157256, 1) in
  let z4 = iterate(step_st_starts, 1024, z3) in
  rd64(z4, 157256);

// find_sub
effect(mmap)
fn step_fsub_in(b:int, j:int) -> int =
  rd64(b, 157740) == 0 ? b : (
    let bc = buf_byte(b, rd64(b, 157700) + rd64(b, 157748) + j) in
    let nc = buf_byte(b, rd64(b, 157716) + j) in
    bc != nc ? wr64(b, 157740, 0) : b
  );

effect(mmap)
fn step_fsub_out(b:int, i:int) -> int =
  rd64(b, 157732) != 0 ? b : (
    let z0 = wr64(b, 157748, i) in
    let z1 = wr64(z0, 157740, 1) in
    let z2 = iterate(step_fsub_in, rd64(b, 157724), z1) in
    rd64(z2, 157740) == 1 ? wr64(z2, 157732, 1) : z2
  );

effect(mmap)
fn find_sub(b:int, hay:int, hlen:int, need:int, nlen:int) -> int =
  nlen == 0 ? 1 : (
    hlen < nlen ? 0 : (
      let z0 = wr64(b, 157700, hay) in
      let z1 = wr64(z0, 157708, hlen) in
      let z2 = wr64(z1, 157716, need) in
      let z3 = wr64(z2, 157724, nlen) in
      let z4 = wr64(z3, 157732, 0) in
      let z5 = iterate(step_fsub_out, hlen - nlen + 1, z4) in
      rd64(z5, 157732)
    )
  );

// put_u64
effect(mmap)
fn step_digits(b:int, k:int) -> int =
  let x = rd64(b, 157760) in
  x <= 0 ? b : (
    let ln = rd64(b, 157768) in
    let z = buf_set_byte(b, 156880 + ln, 48 + (x % 10)) in
    let z1 = wr64(b, 157760, x / 10) in
    let z2 = wr64(z1, 157768, ln + 1) in
    (z + z2) != 999999999 ? b : b
  );

effect(mmap)
fn step_rev_digits(b:int, j:int) -> int =
  let ln = rd64(b, 157768) in
  let c = buf_byte(b, 156880 + (ln - 1 - j)) in
  let z = buf_set_byte(b, 156880 + 32 + j, c) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn put_u64(b:int, v:int) -> int =
  v == 0 ? (
    let z = buf_set_byte(b, 156880, 48) in
    z != 999999999 ? put_s(b, 156880, 1) : 1
  ) : (
    let z0 = wr64(b, 157760, v) in
    let z1 = wr64(z0, 157768, 0) in
    let z2 = iterate(step_digits, 24, z1) in
    let ln = rd64(z2, 157768) in
    let z3 = iterate(step_rev_digits, ln, z2) in
    put_s(z3, 156880 + 32, ln)
  );

// put_hex64
effect(mmap)
fn step_hex(b:int, i:int) -> int =
  let v = rd64(b, 157248) in
  let nib = (v >> ((15 - i) * 4)) & 15 in
  let ch = buf_byte(b, 160000 + nib) in
  let z = buf_set_byte(b, 156944 + i, ch) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn put_hex64(b:int, v:int) -> int =
  let z0 = wr64(b, 157248, v) in
  let z1 = iterate(step_hex, 16, z0) in
  put_s(z1, 156944, 16);

// fnv1a_64
effect(mmap)
fn step_fnv(b:int, i:int) -> int =
  let c = buf_byte(b, rd64(b, 157224) + i) in
  let h = (rd64(b, 157256) ^ c) * 1099511628211 in
  wr64(b, 157256, h);

effect(mmap)
fn fnv1a_64(b:int, off:int, n:int) -> int =
  let z0 = wr64(b, 157224, off) in
  let z1 = wr64(z0, 157256, 0 - 3750763034362895579) in
  let z2 = iterate(step_fnv, n, z1) in
  rd64(z2, 157256);

// parse_u64
effect(mmap)
fn step_parse_u64(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 157224) + i) in
    c == 0 ? wr64(b, 157264, 1) : (
      (c < 48 || c > 57) ? wr64(wr64(b, 157256, 0 - 1), 157264, 1) : (
        let v = rd64(b, 157256) in
        let nv = v * 10 + (c - 48) in
        nv < v ? wr64(wr64(b, 157256, 0 - 1), 157264, 1) : wr64(b, 157256, nv)
      )
    )
  );

effect(mmap)
fn parse_u64(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? (0 - 1) : (
    let z0 = wr64(b, 157224, off) in
    let z1 = wr64(z0, 157264, 0) in
    let z2 = wr64(z1, 157256, 0) in
    let z3 = iterate(step_parse_u64, 64, z2) in
    rd64(z3, 157256)
  );

// has_dotdot
effect(mmap)
fn step_dd(b:int, i:int) -> int =
  rd64(b, 157256) != 0 ? b : (
    let off = rd64(b, 157224) in
    let n = rd64(b, 157232) in
    let c0 = buf_byte(b, off + i) in
    let c1 = (i + 1 < n) ? buf_byte(b, off + i + 1) : 0 in
    (c0 == 46 && c1 == 46) ? (
      let lo = (i == 0 || buf_byte(b, off + i - 1) == 47) ? 1 : 0 in
      let ro = (i + 2 == n || buf_byte(b, off + i + 2) == 47) ? 1 : 0 in
      (lo == 1 && ro == 1) ? wr64(b, 157256, 1) : b
    ) : b
  );

effect(mmap)
fn has_dotdot(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 1 : (
    let n = st_len(b, off) in
    let z0 = wr64(b, 157224, off) in
    let z1 = wr64(z0, 157232, n) in
    let z2 = wr64(z1, 157256, 0) in
    let z3 = iterate(step_dd, n, z2) in
    rd64(z3, 157256)
  );

// join_path
effect(mmap)
fn join_path(b:int, dst:int, a:int, c:int) -> int =
  let la = st_len(b, a) in
  let lb = st_len(b, c) in
  (la + lb + 2 >= 1024) ? 0 : (
    let b1 = copy_mem(b, dst, a, la) in
    let need_sl = (la > 0 && buf_byte(b1, dst + la - 1) != 47) ? 1 : 0 in
    let b2 = need_sl == 1 ? (let z = buf_set_byte(b1, dst + la, 47) in z != 999999999 ? b1 : b1) : b1 in
    let pos = la + need_sl in
    let b3 = copy_mem(b2, dst + pos, c, lb) in
    let z = buf_set_byte(b3, dst + pos + lb, 0) in
    z != 999999999 ? 1 : 0
  );

// read_file_nofollow
effect(mmap, read)
fn step_read_file(b:int, k:int) -> int =
  rd64(b, 157540) != 0 ? b : (
    let tot = rd64(b, 157524) in
    let cap = rd64(b, 157516) in
    tot + 1 >= cap ? wr64(wr64(b, 157532, 0 - 75), 157540, 1) : (
      let r = fx_read(rd64(b, 157500), b + rd64(b, 157508) + tot, cap - 1 - tot) in
      r < 0 ? wr64(wr64(b, 157532, r), 157540, 1) : (
        r == 0 ? wr64(b, 157540, 1) : wr64(b, 157524, tot + r)
      )
    )
  );

effect(mmap, openat, read, close)
fn read_file_nofollow(b:int, path:int, dst:int, cap:int) -> int =
  has_dotdot(b, path) != 0 ? (0 - 22) : (
    let fd = fx_open_nf(b + path) in
    fd < 0 ? fd : (
      let z0 = wr64(b, 157500, fd) in
      let z1 = wr64(z0, 157508, dst) in
      let z2 = wr64(z1, 157516, cap) in
      let z3 = wr64(z2, 157524, 0) in
      let z4 = wr64(z3, 157532, 0) in
      let z5 = wr64(z4, 157540, 0) in
      let z6 = iterate(step_read_file, 2048, z5) in
      let tot = rd64(z6, 157524) in
      let err = rd64(z6, 157532) in
      let zb = buf_set_byte(z6, dst + tot, 0) in
      let cl = fx_close(fd) in
      (zb + cl) != 999999999 ? (err != 0 ? err : tot) : (0 - 5)
    )
  );

// validate_json_object
effect(mmap)
fn step_skip_ws_jpos(b:int, step:int) -> int =
  let p = rd64(b, 157316) in
  let ln = rd64(b, 157308) in
  (p < ln && is_ws(buf_byte(b, rd64(b, 157300) + p)) == 1) ? wr64(b, 157316, p + 1) : b;

effect(mmap)
fn step_key_scan(b:int, step:int) -> int =
  rd64(b, 157404) != 0 ? b : (
    let kp = rd64(b, 157388) in
    let ln = rd64(b, 157308) in
    kp >= ln ? wr64(b, 157404, 1) : (
      let kc = buf_byte(b, rd64(b, 157300) + kp) in
      rd64(b, 157396) == 1 ? wr64(wr64(b, 157396, 0), 157388, kp + 1) : (
        kc == 92 ? wr64(wr64(b, 157396, 1), 157388, kp + 1) : (
          kc == 34 ? wr64(wr64(b, 157388, kp + 1), 157404, 1) : wr64(b, 157388, kp + 1)
        )
      )
    )
  );

effect(mmap)
fn step_key_ws(b:int, step:int) -> int =
  let kp = rd64(b, 157388) in
  let ln = rd64(b, 157308) in
  (kp < ln && is_ws(buf_byte(b, rd64(b, 157300) + kp)) == 1) ? wr64(b, 157388, kp + 1) : b;

effect(mmap)
fn step_json(b:int, step:int) -> int =
  rd64(b, 157380) != 0 ? b : (
    let p = rd64(b, 157316) in
    let ln = rd64(b, 157308) in
    p >= ln ? wr64(b, 157380, 1) : (
      let c = buf_byte(b, rd64(b, 157300) + p) in
      rd64(b, 157332) == 1 ? (
        rd64(b, 157340) == 1 ? wr64(wr64(b, 157340, 0), 157316, p + 1) : (
          c == 92 ? wr64(wr64(b, 157340, 1), 157316, p + 1) : (
            c == 34 ? wr64(wr64(b, 157332, 0), 157316, p + 1) : wr64(b, 157316, p + 1)
          )
        )
      ) : (
        c == 34 ? (
          let z0 = wr64(b, 157332, 1) in
          let z1 = wr64(z0, 157364, rd64(z0, 157364) + 1) in
          let z2 = rd64(z1, 157324) == 1 ? (
            let k0 = wr64(z1, 157388, p + 1) in
            let k1 = wr64(k0, 157396, 0) in
            let k2 = wr64(k1, 157404, 0) in
            let k3 = iterate(step_key_scan, ln - p, k2) in
            let k4 = iterate(step_key_ws, ln - rd64(k3, 157388), k3) in
            let kp = rd64(k4, 157388) in
            (kp < ln && buf_byte(k4, rd64(k4, 157300) + kp) == 58) ? wr64(k4, 157356, rd64(k4, 157356) + 1) : k4
          ) : z1 in
          wr64(z2, 157316, p + 1)
        ) : (
          c == 123 ? (
            let sp = rd64(b, 157348) in
            sp >= 64 ? wr64(b, 157380, 1) : (
              let zs = buf_set_byte(b, 157008 + sp, 1) in
              let z0 = wr64(b, 157348, sp + 1) in
              let z1 = wr64(z0, 157324, rd64(z0, 157324) + 1) in
              zs != 999999999 ? wr64(z1, 157316, p + 1) : b
            )
          ) : (
            c == 91 ? (
              let sp = rd64(b, 157348) in
              sp >= 64 ? wr64(b, 157380, 1) : (
                let zs = buf_set_byte(b, 157008 + sp, 2) in
                let z0 = wr64(b, 157348, sp + 1) in
                let z1 = wr64(z0, 157324, rd64(z0, 157324) + 1) in
                zs != 999999999 ? wr64(z1, 157316, p + 1) : b
              )
            ) : (
              c == 125 ? (
                let sp = rd64(b, 157348) in
                (sp == 0 || buf_byte(b, 157008 + sp - 1) != 1) ? wr64(b, 157380, 1) : (
                  let nd = rd64(b, 157324) - 1 in
                  let z0 = wr64(b, 157348, sp - 1) in
                  let z1 = wr64(z0, 157324, nd) in
                  nd == 0 ? (
                    let z2 = wr64(z1, 157316, p + 1) in
                    let z3 = iterate(step_skip_ws_jpos, ln - p, z2) in
                    rd64(z3, 157316) == ln ? wr64(wr64(z3, 157372, 1), 157380, 1) : wr64(z3, 157380, 1)
                  ) : wr64(z1, 157316, p + 1)
                )
              ) : (
                c == 93 ? (
                  let sp = rd64(b, 157348) in
                  (sp == 0 || buf_byte(b, 157008 + sp - 1) != 2) ? wr64(b, 157380, 1) : (
                    let z0 = wr64(b, 157348, sp - 1) in
                    let z1 = wr64(z0, 157324, rd64(z0, 157324) - 1) in
                    wr64(z1, 157316, p + 1)
                  )
                ) : wr64(b, 157316, p + 1)
              )
            )
          )
        )
      )
    )
  );

effect(mmap)
fn validate_json_object(b:int, buf:int, blen:int) -> int =
  let z0 = wr64(b, 157300, buf) in
  let z1 = wr64(z0, 157308, blen) in
  let z2 = wr64(z1, 157316, 0) in
  let z3 = iterate(step_skip_ws_jpos, blen, z2) in
  let p = rd64(z3, 157316) in
  (p >= blen || buf_byte(z3, buf + p) != 123) ? 0 : (
    let k0 = wr64(z3, 157324, 0) in
    let k1 = wr64(k0, 157332, 0) in
    let k2 = wr64(k1, 157340, 0) in
    let k3 = wr64(k2, 157348, 0) in
    let k4 = wr64(k3, 157356, 0) in
    let k5 = wr64(k4, 157364, 0) in
    let k6 = wr64(k5, 157372, 0) in
    let k7 = wr64(k6, 157380, 0) in
    let k8 = iterate(step_json, blen - p + 1, k7) in
    rd64(k8, 157372) == 1 ? (
      let o1 = wr64(k8, 157200, rd64(k8, 157356)) in
      let o2 = wr64(o1, 157208, rd64(o1, 157364)) in
      o2 != 999999999 ? 1 : 0
    ) : 0
  );

// valid_doc_name
effect(mmap)
fn step_docname(b:int, i:int) -> int =
  rd64(b, 157264) != 0 ? b : (
    let c = buf_byte(b, rd64(b, 157224) + i) in
    c == 0 ? wr64(b, 157264, 1) : (
      ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || (i > 0 && c == 45)) ? b : wr64(wr64(b, 157256, 0), 157264, 1)
    )
  );

effect(mmap)
fn valid_doc_name(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 0 : (
    (st_eq(b, off, 160154) == 1 || st_eq(b, off, 160160) == 1) ? 0 : (
      let z0 = wr64(b, 157224, off) in
      let z1 = wr64(z0, 157264, 0) in
      let z2 = wr64(z1, 157256, 1) in
      let z3 = iterate(step_docname, 1024, z2) in
      rd64(z3, 157256)
    )
  );

// cmd_list
effect(write)
fn cmd_list(b:int) -> int =
  let a = put_s(b, 160281, 54) + put_s(b, 160336, 46) + put_s(b, 160383, 57) + put_s(b, 160441, 59) + put_s(b, 160501, 57) + put_s(b, 160559, 69) + put_s(b, 160629, 57) + put_s(b, 160687, 67) + put_s(b, 160755, 73) in
  a != 999999999 ? 0 : 1;

// cmd_docs
effect(mmap, openat, read, close)
fn step_docs_inner(b:int, step:int) -> int =
  let pos = rd64(b, 157484) in
  let nread = rd64(b, 157476) in
  pos >= nread ? b : (
    let reclen = rd16(b, 131072 + pos + 16) in
    let dtype = buf_byte(b, 131072 + pos + 18) in
    let name_off = 131072 + pos + 19 in
    let npos = pos + (reclen > 0 ? reclen : nread) in
    let z0 = wr64(b, 157484, npos) in
    (buf_byte(z0, name_off) == 46 || (dtype != 4 && dtype != 0)) ? z0 : (
      let z1 = wr64(z0, 157436, rd64(z0, 157436) + 1) in
      let jp1 = join_path(z1, 147456, rd64(z1, 157420), name_off) in
      let jp2 = jp1 == 1 ? join_path(z1, 148480, 147456, 160141) : 0 in
      jp2 != 1 ? z1 : (
        let sz = read_file_nofollow(z1, 148480, 0, 65536) in
        sz < 0 ? z1 : (
          validate_json_object(z1, 0, sz) == 0 ? wr64(z1, 157452, rd64(z1, 157452) + 1) : (
            find_sub(z1, 0, sz, 160265, 15) == 1 ? (
              valid_doc_name(z1, name_off) == 1 ? wr64(z1, 157444, rd64(z1, 157444) + 1) : wr64(z1, 157452, rd64(z1, 157452) + 1)
            ) : z1
          )
        )
      )
    )
  );

effect(mmap, openat, read, close)
fn step_docs_outer(b:int, outer:int) -> int =
  rd64(b, 157468) != 0 ? b : (
    let nread = fx_getdents64(rd64(b, 157428), b + 131072, 16384) in
    nread < 0 ? wr64(wr64(b, 157460, 1), 157468, 1) : (
      nread == 0 ? wr64(b, 157468, 1) : (
        let z0 = wr64(b, 157476, nread) in
        let z1 = wr64(z0, 157484, 0) in
        iterate(step_docs_inner, 1024, z1)
      )
    )
  );

effect(mmap, openat, read, write, close)
fn cmd_docs(b:int, dir_off:int) -> int =
  has_dotdot(b, dir_off) != 0 ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
    let dfd = fx_open_dir(b + dir_off) in
    dfd < 0 ? (put_e(b, 160849, 18) != 999999999 ? 3 : 1) : (
      let z0 = wr64(b, 157420, dir_off) in
      let z1 = wr64(z0, 157428, dfd) in
      let z2 = wr64(z1, 157436, 0) in
      let z3 = wr64(z2, 157444, 0) in
      let z4 = wr64(z3, 157452, 0) in
      let z5 = wr64(z4, 157460, 0) in
      let z6 = wr64(z5, 157468, 0) in
      let z7 = iterate(step_docs_outer, 128, z6) in
      let cl = fx_close(dfd) in
      rd64(z7, 157460) == 1 ? ((cl + put_e(b, 160868, 13)) != 999999999 ? 3 : 1) : (
        let inv = rd64(z7, 157452) in
        let p = put_s(b, 160882, 16) + put_u64(z7, rd64(z7, 157436)) +
                put_s(b, 160899, 12) + put_u64(z7, rd64(z7, 157444)) +
                put_s(b, 160912, 9) + put_u64(z7, inv) + put_s(b, 160922, 17) in
        (cl + p) != 999999999 ? (inv == 0 ? 0 : 3) : 1
      )
    )
  );

// cmd_analyze
effect(mmap, openat, read, write, close)
fn cmd_analyze(b:int, path_off:int) -> int =
  let sz = read_file_nofollow(b, path_off, 0, 65536) in
  sz < 0 ? (put_e(b, 160940, 18) != 999999999 ? 3 : 1) : (
    validate_json_object(b, 0, sz) == 0 ? (put_e(b, 160959, 17) != 999999999 ? 3 : 1) : (
      let keys = rd64(b, 157200) in
      let strs = rd64(b, 157208) in
      let h = fnv1a_64(b, 0, sz) in
      let hi = find_sub(b, 0, sz, 162519, 9) in
      let hc = find_sub(b, 0, sz, 162529, 17) in
      let he = (find_sub(b, 0, sz, 162547, 9) == 1 || find_sub(b, 0, sz, 162557, 7) == 1) ? 1 : 0 in
      let p = put_s(b, 160977, 39) + put_u64(b, sz) +
              put_s(b, 161017, 16) + put_u64(b, keys) +
              put_s(b, 161034, 16) + put_u64(b, strs) +
              put_s(b, 161051, 14) + (hi == 1 ? put_s(b, 161117, 4) : put_s(b, 161122, 5)) +
              put_s(b, 161066, 22) + (hc == 1 ? put_s(b, 161117, 4) : put_s(b, 161122, 5)) +
              put_s(b, 161089, 14) + (he == 1 ? put_s(b, 161117, 4) : put_s(b, 161122, 5)) +
              put_s(b, 161104, 12) + put_hex64(b, h) + put_s(b, 161128, 3) in
      p != 999999999 ? ((hi == 0 && hc == 0 && he == 0) ? 2 : 0) : 1
    )
  );

// cmd_impact
effect(mmap, openat, read, close)
fn step_impact(b:int, k:int) -> int =
  rd64(b, 157592) != 0 ? b : (
    let i = 3 + k in
    i >= rd64(b, 157560) ? b : (
      let lt = load_argv(b, i, 151552, 1024) in
      (lt >= 0 && has_dotdot(b, 151552) != 0) ? wr64(b, 157592, 1) : (
        let fsz = read_file_nofollow(b, 151552, 65536, 65536) in
        fsz < 0 ? wr64(b, 157592, 2) : (
          let fh = fnv1a_64(b, 65536, fsz) in
          let nh = (rd64(b, 157584) ^ fh) * 1099511628211 in
          let z0 = wr64(b, 157568, rd64(b, 157568) + 1) in
          let z1 = wr64(z0, 157576, rd64(z0, 157576) + fsz) in
          wr64(z1, 157584, nh)
        )
      )
    )
  );

effect(mmap, openat, read, write, close)
fn cmd_impact(b:int, argc:int) -> int =
  argc < 4 ? (put_e(b, 161132, 16) != 999999999 ? 2 : 1) : (
    let lm = load_argv(b, 2, 149504, 1024) in
    let msz = lm >= 0 ? read_file_nofollow(b, 149504, 0, 65536) : (0 - 1) in
    msz < 0 ? (put_e(b, 160940, 18) != 999999999 ? 3 : 1) : (
      validate_json_object(b, 0, msz) == 0 ? (put_e(b, 160959, 17) != 999999999 ? 3 : 1) : (
        let mkeys = rd64(b, 157200) in
        let h0 = fnv1a_64(b, 0, msz) in
        let z0 = wr64(b, 157560, argc) in
        let z1 = wr64(z0, 157568, 0) in
        let z2 = wr64(z1, 157576, 0) in
        let z3 = wr64(z2, 157584, h0) in
        let z4 = wr64(z3, 157592, 0) in
        let z5 = iterate(step_impact, argc - 3, z4) in
        let ec = rd64(z5, 157592) in
        ec == 1 ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
          ec == 2 ? (put_e(b, 161149, 16) != 999999999 ? 3 : 1) : (
            let p = put_s(b, 161166, 45) + put_u64(z5, mkeys) +
                    put_s(b, 161212, 17) + put_u64(z5, rd64(z5, 157568)) +
                    put_s(b, 161230, 20) + put_u64(z5, rd64(z5, 157576)) +
                    put_s(b, 161104, 12) + put_hex64(z5, rd64(z5, 157584)) + put_s(b, 161128, 3) in
            p != 999999999 ? 0 : 1
          )
        )
      )
    )
  );

// cmd_demo
effect(mmap, openat, read, write, close)
fn cmd_demo(b:int, path_off:int) -> int =
  let sz = read_file_nofollow(b, path_off, 0, 65536) in
  sz < 0 ? (put_e(b, 161251, 16) != 999999999 ? 3 : 1) : (
    find_sub(b, 0, sz, 162565, 16) == 0 ? (put_e(b, 161268, 27) != 999999999 ? 3 : 1) : (
      let p = put_s(b, 161296, 94) + put_u64(b, 130) + put_s(b, 161391, 27) + put_s(b, 161419, 6) + put_s(b, 161433, 13) + put_u64(b, 1) + put_s(b, 161447, 3) in
      p != 999999999 ? 0 : 1
    )
  );

// cmd_test_http
effect(mmap, openat, read, write, close)
fn cmd_test_http(b:int, dir_off:int) -> int =
  join_path(b, 148480, dir_off, 160141) != 1 ? (put_e(b, 161451, 9) != 999999999 ? 3 : 1) : (
    let sz = read_file_nofollow(b, 148480, 0, 65536) in
    sz < 0 ? (put_e(b, 161461, 22) != 999999999 ? 3 : 1) : (
      validate_json_object(b, 0, sz) == 0 ? (put_e(b, 161484, 26) != 999999999 ? 3 : 1) : (
        let p = put_s(b, 161511, 33) + put_u64(b, 70) +
                put_s(b, 161545, 15) + put_u64(b, rd64(b, 157200)) +
                put_s(b, 161561, 7) + put_u64(b, sz) +
                put_s(b, 160922, 17) in
        p != 999999999 ? 0 : 1
      )
    )
  );

// cmd_bootstrap
effect(mmap)
fn step_bootstrap(b:int, k:int) -> int =
  rd64(b, 157648) != 0 ? b : (
    let i = 2 + k * 2 in
    i >= rd64(b, 157600) ? b : (
      let lf = load_argv(b, i, 149504, 1024) in
      (lf >= 0 && i + 1 >= rd64(b, 157600)) ? wr64(b, 157648, 1) : (
        let lv = load_argv(b, i + 1, 151552, 1024) in
        (lv >= 0 && buf_byte(b, 151552) == 0) ? wr64(b, 157648, 1) : (
          st_eq(b, 149504, 162449) == 1 ? (
            let cp = copy_cstr(b, 152576, 151552, 1024) in
            cp >= 0 ? wr64(b, 157608, 1) : b
          ) : (
            (st_eq(b, 149504, 162458) == 1 && rd64(b, 157616) == 0) ? (
              let cp = copy_cstr(b, 153600, 151552, 1024) in
              cp >= 0 ? wr64(b, 157616, 1) : b
            ) : (
              (st_eq(b, 149504, 162466) == 1 && rd64(b, 157624) == 0) ? (
                let pv = parse_u64(b, 151552) in
                pv < 0 ? wr64(b, 157648, 2) : wr64(wr64(b, 157640, pv), 157624, 1)
              ) : (
                (st_eq(b, 149504, 162477) == 1 && rd64(b, 157632) == 0) ? (
                  let cp = copy_cstr(b, 154624, 151552, 1024) in
                  cp >= 0 ? wr64(b, 157632, 1) : b
                ) : wr64(b, 157648, 2)
              )
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn cmd_bootstrap(b:int, is_build:int, argc:int) -> int =
  let z0 = wr64(b, 157600, argc) in
  let z1 = wr64(z0, 157608, 0) in
  let z2 = wr64(z1, 157616, 0) in
  let z3 = wr64(z2, 157624, 0) in
  let z4 = wr64(z3, 157632, 0) in
  let z5 = wr64(z4, 157640, 0) in
  let z6 = wr64(z5, 157648, 0) in
  let npairs = argc > 2 ? ((argc - 1) / 2) : 0 in
  let z7 = iterate(step_bootstrap, npairs, z6) in
  let ec = rd64(z7, 157648) in
  ec == 1 ? (put_e(b, 161569, 28) != 999999999 ? 3 : 1) : (
    ec == 2 ? (put_e(b, 161598, 31) != 999999999 ? 3 : 1) : (
      (rd64(z7, 157624) == 1 && rd64(z7, 157616) == 0) ? (put_e(b, 161630, 28) != 999999999 ? 3 : 1) : (
        (rd64(z7, 157632) == 1 && has_dotdot(z7, 154624) != 0) ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
          let p = (is_build == 1 ? put_s(b, 161659, 21) : put_s(b, 161681, 21)) +
                  put_s(b, 161703, 8) + (rd64(z7, 157608) == 1 ? put_cstr(z7, 152576) : put_cstr(z7, 160170)) +
                  put_s(b, 161712, 7) + (rd64(z7, 157616) == 1 ? put_cstr(z7, 153600) : put_cstr(z7, 160174)) +
                  put_s(b, 161720, 5) + (rd64(z7, 157624) == 1 ? put_u64(z7, rd64(z7, 157640)) : put_cstr(z7, 160179)) +
                  put_s(b, 160922, 17) in
          p != 999999999 ? 0 : 1
        )
      )
    )
  );

// cmd_test
effect(mmap)
fn step_test_args(b:int, k:int) -> int =
  rd64(b, 157676) != 0 ? b : (
    let i = 2 + k in
    i >= rd64(b, 157660) ? b : (
      let la = load_argv(b, i, 151552, 1024) in
      (la >= 0 && st_eq(b, 151552, 162490) == 1) ? wr64(b, 157668, 1) : (
        st_eq(b, 151552, 162497) == 1 ? wr64(b, 157668, 0) : (
          st_starts(b, 151552, 162507) == 1 ? (
            let cp = copy_cstr(b, 155648, 151552 + 11, 1024) in
            cp >= 0 ? b : b
          ) : wr64(b, 157676, 1)
        )
      )
    )
  );

effect(mmap, proc, openat, fstat, read, write, close)
fn cmd_test(b:int, argc:int) -> int =
  argc < 3 ? (put_e(b, 164496, 6961) != 999999999 ? 1 : 1) : (
  let cp0 = copy_cstr(b, 155648, 160084, 1024) in
  let z0 = cp0 >= 0 ? wr64(b, 157660, argc) : b in
  let z1 = wr64(z0, 157668, 0) in
  let z2 = wr64(z1, 157676, 0) in
  let narg = argc > 2 ? (argc - 2) : 0 in
  let z3 = iterate(step_test_args, narg, z2) in
  rd64(z3, 157676) == 1 ? (put_e(b, 161726, 14) != 999999999 ? 3 : 1) : (
    has_dotdot(z3, 155648) != 0 ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
      let fd = fx_open_nf(z3 + 155648) in
      fd < 0 ? (put_e(b, 161741, 18) != 999999999 ? 3 : 1) : (
        let z4 = zero_mem(z3, 156672, 144) in
        let fs = fx_fstat(fd, z4 + 156672) in
        fs < 0 ? ((fx_close(fd) + put_e(b, 161760, 19)) != 999999999 ? 3 : 1) : (
          let sm = rd32(z4, 156672 + 24) in
          (sm & 61440) != 32768 ? ((fx_close(fd) + put_e(b, 161780, 21)) != 999999999 ? 3 : 1) : (
            let z5 = zero_mem(z4, 156816, 4) in
            let r = fx_read(fd, z5 + 156816, 4) in
            let cl = r != 999999999 ? fx_close(fd) : (0 - 1) in
            (cl != 999999999 && (r != 4 || buf_byte(z5, 156816) != 127 || buf_byte(z5, 156816 + 1) != 69 || buf_byte(z5, 156816 + 2) != 76 || buf_byte(z5, 156816 + 3) != 70)) ? (
              put_e(b, 161802, 18) != 999999999 ? 3 : 1
            ) : (
              rd64(z5, 157668) == 0 ? (
                let p = put_s(b, 161840, 28) + put_cstr(z5, 155648) + put_s(b, 161869, 30) in
                p != 999999999 ? 0 : 1
              ) : (
                let a0 = wr64(z5, 157136, z5 + 155648) in
                let a1 = wr64(a0, 157136 + 8, a0 + 160017) in
                let a2 = wr64(a1, 157136 + 16, 0) in
                let e0 = wr64(a2, 157168, 0) in
                let ex = fx_execve(e0 + 155648, e0 + 157136, e0 + 157168) in
                (ex + put_e(b, 161821, 18)) != 999999999 ? 127 : 127
              )
            )
          )
        )
      )
    )
  ));

// cmd_selftest
effect(mmap, write)
fn cmd_selftest(b:int) -> int =
  (validate_json_object(b, 160184, 26) == 0 || rd64(b, 157200) != 3) ? (
    put_e(b, 161900, 24) != 999999999 ? 1 : 1
  ) : (
    validate_json_object(b, 160211, 16) != 0 ? (
      put_e(b, 161925, 23) != 999999999 ? 1 : 1
    ) : (
      (valid_doc_name(b, 160228) == 0 ||
       valid_doc_name(b, 160154) != 0 ||
       valid_doc_name(b, 160160) != 0 ||
       valid_doc_name(b, 160240) != 0) ? (
        put_e(b, 161949, 22) != 999999999 ? 1 : 1
      ) : (
        (has_dotdot(b, 160248) == 0 || has_dotdot(b, 160037) != 0) ? (
          put_e(b, 161972, 21) != 999999999 ? 1 : 1
        ) : (
          ((100 - 30) != 70 || (100 + 30) != 130) ? (
            put_e(b, 161994, 21) != 999999999 ? 1 : 1
          ) : (
            fnv1a_64(b, 160262, 2) == 0 ? (
              put_e(b, 162016, 18) != 999999999 ? 1 : 1
            ) : (
              put_s(b, 162035, 82) != 999999999 ? 0 : 1
            )
          )
        )
      )
    )
  );

effect(mmap)
fn init_pool_0(b:int) -> int =
  let w0 = wr64(b, 160000, 3978425819141910832) in
  let w1 = wr64(b, 160008, 7378413942531504440) in
  let w2 = wr64(b, 160016, 8387510539003964672) in
  let w3 = wr64(b, 160024, 7881713198069740389) in
  let w4 = wr64(b, 160032, 7023474671494720624) in
  let w5 = wr64(b, 160040, 7023134316576927853) in
  let w6 = wr64(b, 160048, 7234307327512636524) in
  let w7 = wr64(b, 160056, 7277943940663371111) in
  let w8 = wr64(b, 160064, 3419188058521428344) in
  let w9 = wr64(b, 160072, 7809654265881064552) in
  let w10 = wr64(b, 160080, 7955942091349321068) in
  let w11 = wr64(b, 160088, 8028075772644648308) in
  let w12 = wr64(b, 160096, 7311146993654312814) in
  let w13 = wr64(b, 160104, 7308613719082496557) in
  let w14 = wr64(b, 160112, 7166460042653819949) in
  let w15 = wr64(b, 160120, 6877680937185259368) in
  let w16 = wr64(b, 160128, 7521983764486121828) in
  let w17 = wr64(b, 160136, 3275074605444523310) in
  let w18 = wr64(b, 160144, 8030879308033847139) in
  let w19 = wr64(b, 160152, 33888479228788846) in
  let w20 = wr64(b, 160160, 8243105097092919920) in
  let w21 = wr64(b, 160168, 8029355651322937459) in
  let w22 = wr64(b, 160176, 28254585835513198) in
  let w23 = wr64(b, 160184, 2462397222019474043) in
  let w24 = wr64(b, 160192, 6715760064130064994) in
  let w25 = wr64(b, 160200, 7741443917553541676) in
  let w26 = wr64(b, 160208, 4189017404128394530) in
  let w27 = wr64(b, 160216, 3628557844126772273) in
  let w28 = wr64(b, 160224, 8103229619579990828) in
  let w29 = wr64(b, 160232, 32762613647636269) in
  let w30 = wr64(b, 160240, 28549237342232898) in
  let w31 = wr64(b, 160248, 8083789207718276654) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_1(b:int) -> int =
  let w0 = wr64(b, 160256, 8315615668463694689) in
  let w1 = wr64(b, 160264, 7308626840223228416) in
  let w2 = wr64(b, 160272, 2481042943442515054) in
  let w3 = wr64(b, 160280, 6874581486586259200) in
  let w4 = wr64(b, 160288, 8391736016635522147) in
  let w5 = wr64(b, 160296, 8243128971772654437) in
  let w6 = wr64(b, 160304, 8375960156305645423) in
  let w7 = wr64(b, 160312, 8029460116537701746) in
  let w8 = wr64(b, 160320, 3476065807844011878) in
  let w9 = wr64(b, 160328, 2867733292134452) in
  let w10 = wr64(b, 160336, 7222212991414188593) in
  let w11 = wr64(b, 160344, 2335225758293717865) in
  let w12 = wr64(b, 160352, 7594299816736158567) in
  let w13 = wr64(b, 160360, 7290879623123005555) in
  let w14 = wr64(b, 160368, 7810775766611813996) in
  let w15 = wr64(b, 160376, 3602891197164909670) in
  let w16 = wr64(b, 160384, 7166135699340485690) in
  let w17 = wr64(b, 160392, 8101238474429984353) in
  let w18 = wr64(b, 160400, 8315667095194133868) in
  let w19 = wr64(b, 160408, 8316510674904638253) in
  let w20 = wr64(b, 160416, 7809653109287841391) in
  let w21 = wr64(b, 160424, 8026576055997391977) in
  let w22 = wr64(b, 160432, 753057083161452643) in
  let w23 = wr64(b, 160440, 8749475302779532032) in
  let w24 = wr64(b, 160448, 7235433442198578554) in
  let w25 = wr64(b, 160456, 5642820435954725985) in
  let w26 = wr64(b, 160464, 8315164890018966816) in
  let w27 = wr64(b, 160472, 7380959312236261236) in
  let w28 = wr64(b, 160480, 7166760226503288681) in
  let w29 = wr64(b, 160488, 8223614840161334644) in
  let w30 = wr64(b, 160496, 7582430097411630693) in
  let w31 = wr64(b, 160504, 7022864940488814701) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_2(b:int) -> int =
  let w0 = wr64(b, 160512, 7863396499913468268) in
  let w1 = wr64(b, 160520, 2338620985859206753) in
  let w2 = wr64(b, 160528, 8387223622006349867) in
  let w3 = wr64(b, 160536, 2318354800655298592) in
  let w4 = wr64(b, 160544, 2747302636537925190) in
  let w5 = wr64(b, 160552, 3819063914971886368) in
  let w6 = wr64(b, 160560, 7023146394158720058) in
  let w7 = wr64(b, 160568, 7090183278919249004) in
  let w8 = wr64(b, 160576, 8386112028831413353) in
  let w9 = wr64(b, 160584, 8243669183769767785) in
  let w10 = wr64(b, 160592, 8511924720519836517) in
  let w11 = wr64(b, 160600, 7308325565498335347) in
  let w12 = wr64(b, 160608, 3473169422622992416) in
  let w13 = wr64(b, 160616, 3539956258296575805) in
  let w14 = wr64(b, 160624, 8375065830847230003) in
  let w15 = wr64(b, 160632, 8103229620552495973) in
  let w16 = wr64(b, 160640, 2340014084472534586) in
  let w17 = wr64(b, 160648, 8315171517136730213) in
  let w18 = wr64(b, 160656, 7023132104920950831) in
  let w19 = wr64(b, 160664, 8676578446683761772) in
  let w20 = wr64(b, 160672, 8007442058047550836) in
  let w21 = wr64(b, 160680, 3963179102812463474) in
  let w22 = wr64(b, 160688, 8247343761545191994) in
  let w23 = wr64(b, 160696, 7162249965383348321) in
  let w24 = wr64(b, 160704, 7596553831445589876) in
  let w25 = wr64(b, 160712, 3107605167675302244) in
  let w26 = wr64(b, 160720, 8317981825891136288) in
  let w27 = wr64(b, 160728, 7305808869231632500) in
  let w28 = wr64(b, 160736, 2338330706182693664) in
  let w29 = wr64(b, 160744, 7236274654156762408) in
  let w30 = wr64(b, 160752, 8029744662812035625) in
  let w31 = wr64(b, 160760, 7150150922238456692) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_3(b:int) -> int =
  let w0 = wr64(b, 160768, 7810775823490966888) in
  let w1 = wr64(b, 160776, 7022836344799126373) in
  let w2 = wr64(b, 160784, 7957695015158049132) in
  let w3 = wr64(b, 160792, 7522819410547976992) in
  let w4 = wr64(b, 160800, 8247620832855356271) in
  let w5 = wr64(b, 160808, 7738140083766715747) in
  let w6 = wr64(b, 160816, 7307199441090912371) in
  let w7 = wr64(b, 160824, 5931879525673167715) in
  let w8 = wr64(b, 160832, 5932471373409636447) in
  let w9 = wr64(b, 160840, 742039864727656001) in
  let w10 = wr64(b, 160848, 4994579257575490816) in
  let w11 = wr64(b, 160856, 5498980088068529998) in
  let w12 = wr64(b, 160864, 6868642838000325445) in
  let w13 = wr64(b, 160872, 6004510262597797191) in
  let w14 = wr64(b, 160880, 5719381600341590026) in
  let w15 = wr64(b, 160888, 7308900609828266059) in
  let w16 = wr64(b, 160896, 8458727000956222820) in
  let w17 = wr64(b, 160904, 17280360487216493) in
  let w18 = wr64(b, 160912, 7235433442201987360) in
  let w19 = wr64(b, 160920, 7381239670448848957) in
  let w20 = wr64(b, 160928, 8247284400801999983) in
  let w21 = wr64(b, 160936, 6868642838000330101) in
  let w22 = wr64(b, 160944, 5638873280174968911) in
  let w23 = wr64(b, 160952, 4971985345907607113) in
  let w24 = wr64(b, 160960, 5494767914607137362) in
  let w25 = wr64(b, 160968, 742618207711347785) in
  let w26 = wr64(b, 160976, 8375044301870234368) in
  let w27 = wr64(b, 160984, 7885630470973912434) in
  let w28 = wr64(b, 160992, 6999220690275426669) in
  let w29 = wr64(b, 161000, 3180215863574552942) in
  let w30 = wr64(b, 161008, 4189037482990985762) in
  let w31 = wr64(b, 161016, 7299332720052808704) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_4(b:int) -> int =
  let w0 = wr64(b, 161024, 2482461295575328118) in
  let w1 = wr64(b, 161032, 7598263559170818106) in
  let w2 = wr64(b, 161040, 8317697073903593326) in
  let w3 = wr64(b, 161048, 8314040883079035426) in
  let w4 = wr64(b, 161056, 2478497625429732937) in
  let w5 = wr64(b, 161064, 4860335522740699194) in
  let w6 = wr64(b, 161072, 5724749592641170799) in
  let w7 = wr64(b, 161080, 4189037521560761456) in
  let w8 = wr64(b, 161088, 7945883979761200128) in
  let w9 = wr64(b, 161096, 16363427667210868) in
  let w10 = wr64(b, 161104, 3918467535517131308) in
  let w11 = wr64(b, 161112, 8462954193705640500) in
  let w12 = wr64(b, 161120, 28555881975513189) in
  let w13 = wr64(b, 161128, 6868642838000336162) in
  let w14 = wr64(b, 161136, 4710576383088151881) in
  let w15 = wr64(b, 161144, 5931879525675910994) in
  let w16 = wr64(b, 161152, 4707492300283989855) in
  let w17 = wr64(b, 161160, 2484579663788459858) in
  let w18 = wr64(b, 161168, 7310875413622975343) in
  let w19 = wr64(b, 161176, 7953758733700637228) in
  let w20 = wr64(b, 161184, 7021232117383832164) in
  let w21 = wr64(b, 161192, 7953758410449777763) in
  let w22 = wr64(b, 161200, 8747480814761371241) in
  let w23 = wr64(b, 161208, 7377215236987298419) in
  let w24 = wr64(b, 161216, 7585861009259324774) in
  let w25 = wr64(b, 161224, 2462343345950909804) in
  let w26 = wr64(b, 161232, 8241961617532940148) in
  let w27 = wr64(b, 161240, 8315180351164278119) in
  let w28 = wr64(b, 161248, 5719380565082257954) in
  let w29 = wr64(b, 161256, 5135305669428004176) in
  let w30 = wr64(b, 161264, 6868642838000325189) in
  let w31 = wr64(b, 161272, 6076848343954048324) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_5(b:int) -> int =
  let w0 = wr64(b, 161280, 5281982727917753409) in
  let w1 = wr64(b, 161288, 2894203780681043) in
  let w2 = wr64(b, 161296, 8389754706580808315) in
  let w3 = wr64(b, 161304, 5294382049697623913) in
  let w4 = wr64(b, 161312, 5936981759339358830) in
  let w5 = wr64(b, 161320, 8028074750225049445) in
  let w6 = wr64(b, 161328, 7593743402445447790) in
  let w7 = wr64(b, 161336, 7575181448255185012) in
  let w8 = wr64(b, 161344, 8007510506941477742) in
  let w9 = wr64(b, 161352, 7021802735250120806) in
  let w10 = wr64(b, 161360, 2462380923894199395) in
  let w11 = wr64(b, 161368, 7234316346693023845) in
  let w12 = wr64(b, 161376, 7161042455678630434) in
  let w13 = wr64(b, 161384, 3170598057190454644) in
  let w14 = wr64(b, 161392, 7163369285386335778) in
  let w15 = wr64(b, 161400, 8879447473025283169) in
  let w16 = wr64(b, 161408, 2482456962322952994) in
  let w17 = wr64(b, 161416, 7308332162359501370) in
  let w18 = wr64(b, 161424, 7234315315833733220) in
  let w19 = wr64(b, 161432, 7811882119938712064) in
  let w20 = wr64(b, 161440, 9007263174380319349) in
  let w21 = wr64(b, 161448, 5791438159120173693) in
  let w22 = wr64(b, 161456, 5931879525675193409) in
  let w23 = wr64(b, 161464, 6073208887284092767) in
  let w24 = wr64(b, 161472, 6148636463004078164) in
  let w25 = wr64(b, 161480, 6868642838000321874) in
  let w26 = wr64(b, 161488, 6864692323881995849) in
  let w27 = wr64(b, 161496, 5638873280209507400) in
  let w28 = wr64(b, 161504, 6052849256476526153) in
  let w29 = wr64(b, 161512, 5788344090891670341) in
  let w30 = wr64(b, 161520, 4995148757454112351) in
  let w31 = wr64(b, 161528, 6875149868613717855) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_6(b:int) -> int =
  let w0 = wr64(b, 161536, 4424051534693425506) in
  let w1 = wr64(b, 161544, 7306643368257069056) in
  let w2 = wr64(b, 161552, 4428016335135405171) in
  let w3 = wr64(b, 161560, 4427994409562415104) in
  let w4 = wr64(b, 161568, 6001413050246251776) in
  let w5 = wr64(b, 161576, 5714859429142088019) in
  let w6 = wr64(b, 161584, 6223781451533669204) in
  let w7 = wr64(b, 161592, 5928144528616016961) in
  let w8 = wr64(b, 161600, 5281668301935173458) in
  let w9 = wr64(b, 161608, 6076293021861830468) in
  let w10 = wr64(b, 161616, 4993442311230734674) in
  let w11 = wr64(b, 161624, 5928144528833729603) in
  let w12 = wr64(b, 161632, 5283647422714765138) in
  let w13 = wr64(b, 161640, 5284219095965716047) in
  let w14 = wr64(b, 161648, 5931051951328544082) in
  let w15 = wr64(b, 161656, 6004511405020023365) in
  let w16 = wr64(b, 161664, 5284202714924929620) in
  let w17 = wr64(b, 161672, 4920547911384646732) in
  let w18 = wr64(b, 161680, 5932458230726738432) in
  let w19 = wr64(b, 161688, 5423254552954490945) in
  let w20 = wr64(b, 161696, 2305918090816345695) in
  let w21 = wr64(b, 161704, 17297952455418228) in
  let w22 = wr64(b, 161712, 17281515749929760) in
  let w23 = wr64(b, 161720, 5928144748482490912) in
  let w24 = wr64(b, 161728, 5070864422064643922) in
  let w25 = wr64(b, 161736, 5931879525675123020) in
  let w26 = wr64(b, 161744, 5279449452960042847) in
  let w27 = wr64(b, 161752, 2894203780681811) in
  let w28 = wr64(b, 161760, 4707479072221057605) in
  let w29 = wr64(b, 161768, 6071222091313864532) in
  let w30 = wr64(b, 161776, 6868642838000322627) in
  let w31 = wr64(b, 161784, 6865532377038606158) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_7(b:int) -> int =
  let w0 = wr64(b, 161792, 5207098233667668292) in
  let w1 = wr64(b, 161800, 4702425768100429834) in
  let w2 = wr64(b, 161808, 4705521941204000580) in
  let w3 = wr64(b, 161816, 5931879525674862919) in
  let w4 = wr64(b, 161824, 6864988053922399583) in
  let w5 = wr64(b, 161832, 2889814190408006) in
  let w6 = wr64(b, 161840, 6147222585774130516) in
  let w7 = wr64(b, 161848, 6432337933782435156) in
  let w8 = wr64(b, 161856, 7166460042653819936) in
  let w9 = wr64(b, 161864, 7810684314146989416) in
  let w10 = wr64(b, 161872, 4423495151745064806) in
  let w11 = wr64(b, 161880, 7381239670448868175) in
  let w12 = wr64(b, 161888, 8247284400801999983) in
  let w13 = wr64(b, 161896, 5065499903670248821) in
  let w14 = wr64(b, 161904, 5715994125360383316) in
  let w15 = wr64(b, 161912, 5070846812865650510) in
  let w16 = wr64(b, 161920, 5495890179913435457) in
  let w17 = wr64(b, 161928, 6001714269203551302) in
  let w18 = wr64(b, 161936, 5070846752519573071) in
  let w19 = wr64(b, 161944, 5495890179913435457) in
  let w20 = wr64(b, 161952, 5711795043191575622) in
  let w21 = wr64(b, 161960, 4703551612088569411) in
  let w22 = wr64(b, 161968, 5065499903670242377) in
  let w23 = wr64(b, 161976, 6075149598573413716) in
  let w24 = wr64(b, 161984, 5496996590685278020) in
  let w25 = wr64(b, 161992, 4995695180055248906) in
  let w26 = wr64(b, 162000, 4993449930369487955) in
  let w27 = wr64(b, 162008, 2898627278561108) in
  let w28 = wr64(b, 162016, 6076276550511904083) in
  let w29 = wr64(b, 162024, 5278577613538739807) in
  let w30 = wr64(b, 162032, 5426942362259556940) in
  let w31 = wr64(b, 162040, 4995441180100747079) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_8(b:int) -> int =
  let w0 = wr64(b, 162048, 5791440362443916876) in
  let w1 = wr64(b, 162056, 8391736016634073921) in
  let w2 = wr64(b, 162064, 8030879247146775397) in
  let w3 = wr64(b, 162072, 7165055622034963822) in
  let w4 = wr64(b, 162080, 2327040757580259694) in
  let w5 = wr64(b, 162088, 5709847924351201124) in
  let w6 = wr64(b, 162096, 8387229093794881611) in
  let w7 = wr64(b, 162104, 3564157540017852221) in
  let w8 = wr64(b, 162112, 6004705722381581665) in
  let w9 = wr64(b, 162120, 7794936146488018753) in
  let w10 = wr64(b, 162128, 3255293823151272809) in
  let w11 = wr64(b, 162136, 8391162081330357619) in
  let w12 = wr64(b, 162144, 2338321961607789600) in
  let w13 = wr64(b, 162152, 2340781492049372251) in
  let w14 = wr64(b, 162160, 2334406643789426273) in
  let w15 = wr64(b, 162168, 8944217503994964540) in
  let w16 = wr64(b, 162176, 2338603376661326112) in
  let w17 = wr64(b, 162184, 4332531485567576636) in
  let w18 = wr64(b, 162192, 3327648020197828966) in
  let w19 = wr64(b, 162200, 2337207013867551776) in
  let w20 = wr64(b, 162208, 3346848967830105179) in
  let w21 = wr64(b, 162216, 7310503812620186484) in
  let w22 = wr64(b, 162224, 8242762890820482163) in
  let w23 = wr64(b, 162232, 3255394919517400441) in
  let w24 = wr64(b, 162240, 3268241540059068517) in
  let w25 = wr64(b, 162248, 7166460042653819949) in
  let w26 = wr64(b, 162256, 2332099708758015336) in
  let w27 = wr64(b, 162264, 7510443367565893756) in
  let w28 = wr64(b, 162272, 8244230935427445876) in
  let w29 = wr64(b, 162280, 8390047098057007197) in
  let w30 = wr64(b, 162288, 7375524481792636019) in
  let w31 = wr64(b, 162296, 2340781492066017644) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_9(b:int) -> int =
  let w0 = wr64(b, 162304, 7021802808247545698) in
  let w1 = wr64(b, 162312, 2336070118915914352) in
  let w2 = wr64(b, 162320, 746880001066690139) in
  let w3 = wr64(b, 162328, 4705770538307568896) in
  let w4 = wr64(b, 162336, 5139242002224404812) in
  let w5 = wr64(b, 162344, 6151726129309813331) in
  let w6 = wr64(b, 162352, 4854685060228336462) in
  let w7 = wr64(b, 162360, 7596496342764635213) in
  let w8 = wr64(b, 162368, 31644380183950451) in
  let w9 = wr64(b, 162376, 7205883014652898605) in
  let w10 = wr64(b, 162384, 7809644591735595887) in
  let w11 = wr64(b, 162392, 7021232116816247417) in
  let w12 = wr64(b, 162400, 31364004651758691) in
  let w13 = wr64(b, 162408, 8391446605969188212) in
  let w14 = wr64(b, 162416, 8391178552680251504) in
  let w15 = wr64(b, 162424, 8390047097519366514) in
  let w16 = wr64(b, 162432, 7521920056984499315) in
  let w17 = wr64(b, 162440, 8391162079619015525) in
  let w18 = wr64(b, 162448, 7306934683318430976) in
  let w19 = wr64(b, 162456, 8245937480766652532) in
  let w20 = wr64(b, 162464, 7599372962292891749) in
  let w21 = wr64(b, 162472, 8011108792038025587) in
  let w22 = wr64(b, 162480, 7594244849863259253) in
  let w23 = wr64(b, 162488, 7162263158347595890) in
  let w24 = wr64(b, 162496, 8227365626489679104) in
  let w25 = wr64(b, 162504, 8316288332107640437) in
  let w26 = wr64(b, 162512, 2450025715844014448) in
  let w27 = wr64(b, 162520, 2478497625429732969) in
  let w28 = wr64(b, 162528, 7811898643973349888) in
  let w29 = wr64(b, 162536, 7957695015408333413) in
  let w30 = wr64(b, 162544, 8247338198263407219) in
  let w31 = wr64(b, 162552, 7954801700793181545) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_10(b:int) -> int =
  let w0 = wr64(b, 162560, 7809630981555057268) in
  let w1 = wr64(b, 162568, 6998643438096969313) in
  let w2 = wr64(b, 162576, 500069396333) in
  (w0 + w1 + w2) != 999999999 ? b : b;

effect(mmap)
fn init_ext_pool_0(b:int) -> int =
  let w0 = wr64(b, 163840, 8028074745930329389) in
  let w1 = wr64(b, 163848, 110) in
  let w2 = wr64(b, 163856, 31084746137298294) in
  let w3 = wr64(b, 163864, 11202049945136) in
  let w4 = wr64(b, 163872, 123610860105005) in
  let w5 = wr64(b, 163880, 1886152040) in
  let w6 = wr64(b, 163888, 26669) in
  let w7 = wr64(b, 163896, 30253) in
  let w8 = wr64(b, 163904, 7146479742956626286) in
  let w9 = wr64(b, 163912, 1801676136) in
  let w10 = wr64(b, 163920, 12777933201760622) in
  let w11 = wr64(b, 163928, 1802661751) in
  let w12 = wr64(b, 163936, 8028075858443859557) in
  let w13 = wr64(b, 163944, 110) in
  let w14 = wr64(b, 163952, 8028075772644649325) in
  let w15 = wr64(b, 163960, 11630) in
  let w16 = wr64(b, 163968, 2322261253009919557) in
  let w17 = wr64(b, 163976, 2335225762885431150) in
  let w18 = wr64(b, 163984, 2338053341489949030) in
  let w19 = wr64(b, 163992, 8245937412991248740) in
  let w20 = wr64(b, 164000, 2336916790226988153) in
  let w21 = wr64(b, 164008, 39) in
  let w22 = wr64(b, 164016, 2599) in
  let w23 = wr64(b, 164024, 8247280737127965307) in
  let w24 = wr64(b, 164032, 7885080994161386869) in
  let w25 = wr64(b, 164040, 7020586502197636705) in
  let w26 = wr64(b, 164048, 7307199442035566964) in
  let w27 = wr64(b, 164056, 8392847279490493283) in
  let w28 = wr64(b, 164064, 975336293) in
  let w29 = wr64(b, 164072, 3918467535517131308) in
  let w30 = wr64(b, 164080, 574235188) in
  let w31 = wr64(b, 164088, 687394) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_1(b:int) -> int =
  let w0 = wr64(b, 164096, 7018360988809241211) in
  let w1 = wr64(b, 164104, 8246765065116939116) in
  let w2 = wr64(b, 164112, 6147222323341718127) in
  let w3 = wr64(b, 164120, 5279430722793194836) in
  let w4 = wr64(b, 164128, 6864983707382400846) in
  let w5 = wr64(b, 164136, 2469464948024956242) in
  let w6 = wr64(b, 164144, 7953758733700637228) in
  let w7 = wr64(b, 164152, 574235236) in
  let w8 = wr64(b, 164160, 687394) in
  let w9 = wr64(b, 164168, 7022364309382498939) in
  let w10 = wr64(b, 164176, 6999192204945356148) in
  let w11 = wr64(b, 164184, 2478217237130404718) in
  let w12 = wr64(b, 164192, 7164770856388790828) in
  let w13 = wr64(b, 164200, 755232796572807016) in
  let w14 = wr64(b, 164208, 8531350560016703520) in
  let w15 = wr64(b, 164216, 2322206415573840745) in
  let w16 = wr64(b, 164224, 2314885530450147121) in
  let w17 = wr64(b, 164232, 7598819836007117602) in
  let w18 = wr64(b, 164240, 2322206389870610531) in
  let w19 = wr64(b, 164248, 7364904256046195234) in
  let w20 = wr64(b, 164256, 7377233963919684151) in
  let w21 = wr64(b, 164264, 3472663867139843385) in
  let w22 = wr64(b, 164272, 3618986882432710710) in
  let w23 = wr64(b, 164280, 3978701805922051634) in
  let w24 = wr64(b, 164288, 3832625075395506789) in
  let w25 = wr64(b, 164296, 7018406355625468467) in
  let w26 = wr64(b, 164304, 3905011441411895862) in
  let w27 = wr64(b, 164312, 2314885530450141795) in
  let w28 = wr64(b, 164320, 5216420091136406050) in
  let w29 = wr64(b, 164328, 3972773255351661409) in
  let w30 = wr64(b, 164336, 3832952940367262517) in
  let w31 = wr64(b, 164344, 7306588341169174323) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_2(b:int) -> int =
  let w0 = wr64(b, 164352, 7017227486722734385) in
  let w1 = wr64(b, 164360, 3762812688514115125) in
  let w2 = wr64(b, 164368, 7149857175532352357) in
  let w3 = wr64(b, 164376, 3618700781826500144) in
  let w4 = wr64(b, 164384, 7306587051907036976) in
  let w5 = wr64(b, 164392, 2477604752278643555) in
  let w6 = wr64(b, 164400, 7431537657464752684) in
  let w7 = wr64(b, 164408, 4189037500152770149) in
  let w8 = wr64(b, 164416, 3689355398994076192) in
  let w9 = wr64(b, 164424, 3832671461146047331) in
  let w10 = wr64(b, 164432, 4121415305721688116) in
  let w11 = wr64(b, 164440, 3833460919051301217) in
  let w12 = wr64(b, 164448, 7148117726609236785) in
  let w13 = wr64(b, 164456, 7293634788503664994) in
  let w14 = wr64(b, 164464, 7306072687358731833) in
  let w15 = wr64(b, 164472, 3474352515203938614) in
  let w16 = wr64(b, 164480, 755795634449180210) in
  let w17 = wr64(b, 164488, 2685) in
  let w18 = wr64(b, 164496, 7431003592361866069) in
  let w19 = wr64(b, 164504, 8583972371808071027) in
  let w20 = wr64(b, 164512, 7164771101206868591) in
  let w21 = wr64(b, 164520, 8386112020498509672) in
  let w22 = wr64(b, 164528, 7309469113275675509) in
  let w23 = wr64(b, 164536, 8030040672905753699) in
  let w24 = wr64(b, 164544, 7307502048469869939) in
  let w25 = wr64(b, 164552, 8317990652099132535) in
  let w26 = wr64(b, 164560, 8462656716635397477) in
  let w27 = wr64(b, 164568, 7957705966470067045) in
  let w28 = wr64(b, 164576, 8315650954453921148) in
  let w29 = wr64(b, 164584, 7020584488965989165) in
  let w30 = wr64(b, 164592, 7094703426805066100) in
  let w31 = wr64(b, 164600, 8386105185662167405) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_3(b:int) -> int =
  let w0 = wr64(b, 164608, 7310021024155006569) in
  let w1 = wr64(b, 164616, 4332531532862288995) in
  let w2 = wr64(b, 164624, 3347427302642378098) in
  let w3 = wr64(b, 164632, 2323344470221747050) in
  let w4 = wr64(b, 164640, 7311150271012089179) in
  let w5 = wr64(b, 164648, 7961360787260383346) in
  let w6 = wr64(b, 164656, 3709414018313188449) in
  let w7 = wr64(b, 164664, 8031718230170738781) in
  let w8 = wr64(b, 164672, 8299411113103357292) in
  let w9 = wr64(b, 164680, 8244230683182133108) in
  let w10 = wr64(b, 164688, 2332153714450916197) in
  let w11 = wr64(b, 164696, 7809651190461705563) in
  let w12 = wr64(b, 164704, 7162256579379619695) in
  let w13 = wr64(b, 164712, 2340781492167405428) in
  let w14 = wr64(b, 164720, 7146479742956626286) in
