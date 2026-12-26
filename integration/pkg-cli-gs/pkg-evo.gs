// Consolidated domain module: integration/pkg-cli-gs/pkg-evo.gs

// Pure-GS zero-libc replacement for integration/pkg-cli-gs/gs_pkg_cli.c (B29)
import "std/slice.gs"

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
  let z = buf_set_byte(b, bslice_get_u64_le(b, 157216) + i, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn zero_mem(b:int, dst:int, n:int) -> int =
  let z = bslice_put_u64_le_ret(b, 157216, dst) in
  iterate(step_zero, n, z);

// copy_mem
effect(mmap)
fn step_copy(b:int, i:int) -> int =
  let c = buf_byte(b, bslice_get_u64_le(b, 157224) + i) in
  let z = buf_set_byte(b, bslice_get_u64_le(b, 157216) + i, c) in
  z != 999999999 ? b : b;

effect(mmap)
fn copy_mem(b:int, dst:int, src:int, n:int) -> int =
  let z1 = bslice_put_u64_le_ret(b, 157216, dst) in
  let z2 = bslice_put_u64_le_ret(z1, 157224, src) in
  iterate(step_copy, n, z2);

// copy_cstr (cap <= 1024)
effect(mmap)
fn step_copy_cstr(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    let c = buf_byte(b, bslice_get_u64_le(b, 157224) + i) in
    let z = buf_set_byte(b, bslice_get_u64_le(b, 157216) + i, c) in
    c == 0 ? (z != 999999999 ? bslice_put_u64_le_ret(b, 157264, 1) : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn copy_cstr(b:int, dst:int, src:int, cap:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157216, dst) in
  let z1 = bslice_put_u64_le_ret(z0, 157224, src) in
  let z2 = bslice_put_u64_le_ret(z1, 157264, 0) in
  let z3 = iterate(step_copy_cstr, cap - 1, z2) in
  let z4 = buf_set_byte(z3, dst + cap - 1, 0) in
  z4 != 999999999 ? 0 : 1;

// load_argv (cap <= 1024)
effect(mmap)
fn step_load_argv(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    let c = cli_argv_byte(bslice_get_u64_le(b, 157240), i) in
    let z = buf_set_byte(b, bslice_get_u64_le(b, 157216) + i, c) in
    c == 0 ? (z != 999999999 ? bslice_put_u64_le_ret(b, 157264, 1) : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
fn load_argv(b:int, idx:int, dst:int, cap:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157240, idx) in
  let z1 = bslice_put_u64_le_ret(z0, 157216, dst) in
  let z2 = bslice_put_u64_le_ret(z1, 157264, 0) in
  let z3 = iterate(step_load_argv, cap - 1, z2) in
  let z4 = buf_set_byte(z3, dst + cap - 1, 0) in
  z4 != 999999999 ? 0 : 1;

// st_len (bounded 1024)
effect(mmap)
fn step_st_len(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    buf_byte(b, bslice_get_u64_le(b, 157224) + i) == 0 ? bslice_put_u64_le_ret(b, 157264, 1) : bslice_put_u64_le_ret(b, 157256, i + 1)
  );

effect(mmap)
fn st_len(b:int, off:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157224, off) in
  let z1 = bslice_put_u64_le_ret(z0, 157264, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 157256, 0) in
  let z3 = iterate(step_st_len, 1024, z2) in
  bslice_get_u64_le(z3, 157256);

effect(mmap, write)
fn put_cstr(b:int, off:int) -> int =
  put_s(b, off, st_len(b, off));

// st_eq
effect(mmap)
fn step_st_eq(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    let ba = buf_byte(b, bslice_get_u64_le(b, 157272) + i) in
    let bc = buf_byte(b, bslice_get_u64_le(b, 157280) + i) in
    ba != bc ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157256, 0), 157264, 1) : (
      ba == 0 ? bslice_put_u64_le_ret(b, 157264, 1) : b
    )
  );

effect(mmap)
fn st_eq(b:int, a:int, c:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157272, a) in
  let z1 = bslice_put_u64_le_ret(z0, 157280, c) in
  let z2 = bslice_put_u64_le_ret(z1, 157264, 0) in
  let z3 = bslice_put_u64_le_ret(z2, 157256, 1) in
  let z4 = iterate(step_st_eq, 1024, z3) in
  bslice_get_u64_le(z4, 157256);

// st_starts
effect(mmap)
fn step_st_starts(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    let bp = buf_byte(b, bslice_get_u64_le(b, 157280) + i) in
    bp == 0 ? bslice_put_u64_le_ret(b, 157264, 1) : (
      buf_byte(b, bslice_get_u64_le(b, 157272) + i) != bp ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157256, 0), 157264, 1) : b
    )
  );

effect(mmap)
fn st_starts(b:int, s:int, pfx:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157272, s) in
  let z1 = bslice_put_u64_le_ret(z0, 157280, pfx) in
  let z2 = bslice_put_u64_le_ret(z1, 157264, 0) in
  let z3 = bslice_put_u64_le_ret(z2, 157256, 1) in
  let z4 = iterate(step_st_starts, 1024, z3) in
  bslice_get_u64_le(z4, 157256);

// find_sub
effect(mmap)
fn step_fsub_in(b:int, j:int) -> int =
  bslice_get_u64_le(b, 157740) == 0 ? b : (
    let bc = buf_byte(b, bslice_get_u64_le(b, 157700) + bslice_get_u64_le(b, 157748) + j) in
    let nc = buf_byte(b, bslice_get_u64_le(b, 157716) + j) in
    bc != nc ? bslice_put_u64_le_ret(b, 157740, 0) : b
  );

effect(mmap)
fn step_fsub_out(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157732) != 0 ? b : (
    let z0 = bslice_put_u64_le_ret(b, 157748, i) in
    let z1 = bslice_put_u64_le_ret(z0, 157740, 1) in
    let z2 = iterate(step_fsub_in, bslice_get_u64_le(b, 157724), z1) in
    bslice_get_u64_le(z2, 157740) == 1 ? bslice_put_u64_le_ret(z2, 157732, 1) : z2
  );

effect(mmap)
fn find_sub(b:int, hay:int, hlen:int, need:int, nlen:int) -> int =
  nlen == 0 ? 1 : (
    hlen < nlen ? 0 : (
      let z0 = bslice_put_u64_le_ret(b, 157700, hay) in
      let z1 = bslice_put_u64_le_ret(z0, 157708, hlen) in
      let z2 = bslice_put_u64_le_ret(z1, 157716, need) in
      let z3 = bslice_put_u64_le_ret(z2, 157724, nlen) in
      let z4 = bslice_put_u64_le_ret(z3, 157732, 0) in
      let z5 = iterate(step_fsub_out, hlen - nlen + 1, z4) in
      bslice_get_u64_le(z5, 157732)
    )
  );

// put_u64
effect(mmap)
fn step_digits(b:int, k:int) -> int =
  let x = bslice_get_u64_le(b, 157760) in
  x <= 0 ? b : (
    let ln = bslice_get_u64_le(b, 157768) in
    let z = buf_set_byte(b, 156880 + ln, 48 + (x % 10)) in
    let z1 = bslice_put_u64_le_ret(b, 157760, x / 10) in
    let z2 = bslice_put_u64_le_ret(z1, 157768, ln + 1) in
    (z + z2) != 999999999 ? b : b
  );

effect(mmap)
fn step_rev_digits(b:int, j:int) -> int =
  let ln = bslice_get_u64_le(b, 157768) in
  let c = buf_byte(b, 156880 + (ln - 1 - j)) in
  let z = buf_set_byte(b, 156880 + 32 + j, c) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn put_u64(b:int, v:int) -> int =
  v == 0 ? (
    let z = buf_set_byte(b, 156880, 48) in
    z != 999999999 ? put_s(b, 156880, 1) : 1
  ) : (
    let z0 = bslice_put_u64_le_ret(b, 157760, v) in
    let z1 = bslice_put_u64_le_ret(z0, 157768, 0) in
    let z2 = iterate(step_digits, 24, z1) in
    let ln = bslice_get_u64_le(z2, 157768) in
    let z3 = iterate(step_rev_digits, ln, z2) in
    put_s(z3, 156880 + 32, ln)
  );

// put_hex64
effect(mmap)
fn step_hex(b:int, i:int) -> int =
  let v = bslice_get_u64_le(b, 157248) in
  let nib = (v >> ((15 - i) * 4)) & 15 in
  let ch = buf_byte(b, 160000 + nib) in
  let z = buf_set_byte(b, 156944 + i, ch) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn put_hex64(b:int, v:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157248, v) in
  let z1 = iterate(step_hex, 16, z0) in
  put_s(z1, 156944, 16);

// fnv1a_64
effect(mmap)
fn step_fnv(b:int, i:int) -> int =
  let c = buf_byte(b, bslice_get_u64_le(b, 157224) + i) in
  let h = (bslice_get_u64_le(b, 157256) ^ c) * 1099511628211 in
  bslice_put_u64_le_ret(b, 157256, h);

effect(mmap)
fn fnv1a_64(b:int, off:int, n:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157224, off) in
  let z1 = bslice_put_u64_le_ret(z0, 157256, 0 - 3750763034362895579) in
  let z2 = iterate(step_fnv, n, z1) in
  bslice_get_u64_le(z2, 157256);

// parse_u64
effect(mmap)
fn step_parse_u64(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    let c = buf_byte(b, bslice_get_u64_le(b, 157224) + i) in
    c == 0 ? bslice_put_u64_le_ret(b, 157264, 1) : (
      (c < 48 || c > 57) ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157256, 0 - 1), 157264, 1) : (
        let v = bslice_get_u64_le(b, 157256) in
        let nv = v * 10 + (c - 48) in
        nv < v ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157256, 0 - 1), 157264, 1) : bslice_put_u64_le_ret(b, 157256, nv)
      )
    )
  );

effect(mmap)
fn parse_u64(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? (0 - 1) : (
    let z0 = bslice_put_u64_le_ret(b, 157224, off) in
    let z1 = bslice_put_u64_le_ret(z0, 157264, 0) in
    let z2 = bslice_put_u64_le_ret(z1, 157256, 0) in
    let z3 = iterate(step_parse_u64, 64, z2) in
    bslice_get_u64_le(z3, 157256)
  );

// has_dotdot
effect(mmap)
fn step_dd(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157256) != 0 ? b : (
    let off = bslice_get_u64_le(b, 157224) in
    let n = bslice_get_u64_le(b, 157232) in
    let c0 = buf_byte(b, off + i) in
    let c1 = (i + 1 < n) ? buf_byte(b, off + i + 1) : 0 in
    (c0 == 46 && c1 == 46) ? (
      let lo = (i == 0 || buf_byte(b, off + i - 1) == 47) ? 1 : 0 in
      let ro = (i + 2 == n || buf_byte(b, off + i + 2) == 47) ? 1 : 0 in
      (lo == 1 && ro == 1) ? bslice_put_u64_le_ret(b, 157256, 1) : b
    ) : b
  );

effect(mmap)
fn has_dotdot(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 1 : (
    let n = st_len(b, off) in
    let z0 = bslice_put_u64_le_ret(b, 157224, off) in
    let z1 = bslice_put_u64_le_ret(z0, 157232, n) in
    let z2 = bslice_put_u64_le_ret(z1, 157256, 0) in
    let z3 = iterate(step_dd, n, z2) in
    bslice_get_u64_le(z3, 157256)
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
  bslice_get_u64_le(b, 157540) != 0 ? b : (
    let tot = bslice_get_u64_le(b, 157524) in
    let cap = bslice_get_u64_le(b, 157516) in
    tot + 1 >= cap ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157532, 0 - 75), 157540, 1) : (
      let r = fx_read(bslice_get_u64_le(b, 157500), b + bslice_get_u64_le(b, 157508) + tot, cap - 1 - tot) in
      r < 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157532, r), 157540, 1) : (
        r == 0 ? bslice_put_u64_le_ret(b, 157540, 1) : bslice_put_u64_le_ret(b, 157524, tot + r)
      )
    )
  );

effect(mmap, openat, read, close)
fn read_file_nofollow(b:int, path:int, dst:int, cap:int) -> int =
  has_dotdot(b, path) != 0 ? (0 - 22) : (
    let fd = fx_open_nf(b + path) in
    fd < 0 ? fd : (
      let z0 = bslice_put_u64_le_ret(b, 157500, fd) in
      let z1 = bslice_put_u64_le_ret(z0, 157508, dst) in
      let z2 = bslice_put_u64_le_ret(z1, 157516, cap) in
      let z3 = bslice_put_u64_le_ret(z2, 157524, 0) in
      let z4 = bslice_put_u64_le_ret(z3, 157532, 0) in
      let z5 = bslice_put_u64_le_ret(z4, 157540, 0) in
      let z6 = iterate(step_read_file, 2048, z5) in
      let tot = bslice_get_u64_le(z6, 157524) in
      let err = bslice_get_u64_le(z6, 157532) in
      let zb = buf_set_byte(z6, dst + tot, 0) in
      let cl = fx_close(fd) in
      (zb + cl) != 999999999 ? (err != 0 ? err : tot) : (0 - 5)
    )
  );

// validate_json_object
effect(mmap)
fn step_skip_ws_jpos(b:int, step:int) -> int =
  let p = bslice_get_u64_le(b, 157316) in
  let ln = bslice_get_u64_le(b, 157308) in
  (p < ln && is_ws(buf_byte(b, bslice_get_u64_le(b, 157300) + p)) == 1) ? bslice_put_u64_le_ret(b, 157316, p + 1) : b;

effect(mmap)
fn step_key_scan(b:int, step:int) -> int =
  bslice_get_u64_le(b, 157404) != 0 ? b : (
    let kp = bslice_get_u64_le(b, 157388) in
    let ln = bslice_get_u64_le(b, 157308) in
    kp >= ln ? bslice_put_u64_le_ret(b, 157404, 1) : (
      let kc = buf_byte(b, bslice_get_u64_le(b, 157300) + kp) in
      bslice_get_u64_le(b, 157396) == 1 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157396, 0), 157388, kp + 1) : (
        kc == 92 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157396, 1), 157388, kp + 1) : (
          kc == 34 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157388, kp + 1), 157404, 1) : bslice_put_u64_le_ret(b, 157388, kp + 1)
        )
      )
    )
  );

effect(mmap)
fn step_key_ws(b:int, step:int) -> int =
  let kp = bslice_get_u64_le(b, 157388) in
  let ln = bslice_get_u64_le(b, 157308) in
  (kp < ln && is_ws(buf_byte(b, bslice_get_u64_le(b, 157300) + kp)) == 1) ? bslice_put_u64_le_ret(b, 157388, kp + 1) : b;

effect(mmap)
fn step_json(b:int, step:int) -> int =
  bslice_get_u64_le(b, 157380) != 0 ? b : (
    let p = bslice_get_u64_le(b, 157316) in
    let ln = bslice_get_u64_le(b, 157308) in
    p >= ln ? bslice_put_u64_le_ret(b, 157380, 1) : (
      let c = buf_byte(b, bslice_get_u64_le(b, 157300) + p) in
      bslice_get_u64_le(b, 157332) == 1 ? (
        bslice_get_u64_le(b, 157340) == 1 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157340, 0), 157316, p + 1) : (
          c == 92 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157340, 1), 157316, p + 1) : (
            c == 34 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157332, 0), 157316, p + 1) : bslice_put_u64_le_ret(b, 157316, p + 1)
          )
        )
      ) : (
        c == 34 ? (
          let z0 = bslice_put_u64_le_ret(b, 157332, 1) in
          let z1 = bslice_put_u64_le_ret(z0, 157364, bslice_get_u64_le(z0, 157364) + 1) in
          let z2 = bslice_get_u64_le(z1, 157324) == 1 ? (
            let k0 = bslice_put_u64_le_ret(z1, 157388, p + 1) in
            let k1 = bslice_put_u64_le_ret(k0, 157396, 0) in
            let k2 = bslice_put_u64_le_ret(k1, 157404, 0) in
            let k3 = iterate(step_key_scan, ln - p, k2) in
            let k4 = iterate(step_key_ws, ln - bslice_get_u64_le(k3, 157388), k3) in
            let kp = bslice_get_u64_le(k4, 157388) in
            (kp < ln && buf_byte(k4, bslice_get_u64_le(k4, 157300) + kp) == 58) ? bslice_put_u64_le_ret(k4, 157356, bslice_get_u64_le(k4, 157356) + 1) : k4
          ) : z1 in
          bslice_put_u64_le_ret(z2, 157316, p + 1)
        ) : (
          c == 123 ? (
            let sp = bslice_get_u64_le(b, 157348) in
            sp >= 64 ? bslice_put_u64_le_ret(b, 157380, 1) : (
              let zs = buf_set_byte(b, 157008 + sp, 1) in
              let z0 = bslice_put_u64_le_ret(b, 157348, sp + 1) in
              let z1 = bslice_put_u64_le_ret(z0, 157324, bslice_get_u64_le(z0, 157324) + 1) in
              zs != 999999999 ? bslice_put_u64_le_ret(z1, 157316, p + 1) : b
            )
          ) : (
            c == 91 ? (
              let sp = bslice_get_u64_le(b, 157348) in
              sp >= 64 ? bslice_put_u64_le_ret(b, 157380, 1) : (
                let zs = buf_set_byte(b, 157008 + sp, 2) in
                let z0 = bslice_put_u64_le_ret(b, 157348, sp + 1) in
                let z1 = bslice_put_u64_le_ret(z0, 157324, bslice_get_u64_le(z0, 157324) + 1) in
                zs != 999999999 ? bslice_put_u64_le_ret(z1, 157316, p + 1) : b
              )
            ) : (
              c == 125 ? (
                let sp = bslice_get_u64_le(b, 157348) in
                (sp == 0 || buf_byte(b, 157008 + sp - 1) != 1) ? bslice_put_u64_le_ret(b, 157380, 1) : (
                  let nd = bslice_get_u64_le(b, 157324) - 1 in
                  let z0 = bslice_put_u64_le_ret(b, 157348, sp - 1) in
                  let z1 = bslice_put_u64_le_ret(z0, 157324, nd) in
                  nd == 0 ? (
                    let z2 = bslice_put_u64_le_ret(z1, 157316, p + 1) in
                    let z3 = iterate(step_skip_ws_jpos, ln - p, z2) in
                    bslice_get_u64_le(z3, 157316) == ln ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(z3, 157372, 1), 157380, 1) : bslice_put_u64_le_ret(z3, 157380, 1)
                  ) : bslice_put_u64_le_ret(z1, 157316, p + 1)
                )
              ) : (
                c == 93 ? (
                  let sp = bslice_get_u64_le(b, 157348) in
                  (sp == 0 || buf_byte(b, 157008 + sp - 1) != 2) ? bslice_put_u64_le_ret(b, 157380, 1) : (
                    let z0 = bslice_put_u64_le_ret(b, 157348, sp - 1) in
                    let z1 = bslice_put_u64_le_ret(z0, 157324, bslice_get_u64_le(z0, 157324) - 1) in
                    bslice_put_u64_le_ret(z1, 157316, p + 1)
                  )
                ) : bslice_put_u64_le_ret(b, 157316, p + 1)
              )
            )
          )
        )
      )
    )
  );

effect(mmap)
fn validate_json_object(b:int, buf:int, blen:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157300, buf) in
  let z1 = bslice_put_u64_le_ret(z0, 157308, blen) in
  let z2 = bslice_put_u64_le_ret(z1, 157316, 0) in
  let z3 = iterate(step_skip_ws_jpos, blen, z2) in
  let p = bslice_get_u64_le(z3, 157316) in
  (p >= blen || buf_byte(z3, buf + p) != 123) ? 0 : (
    let k0 = bslice_put_u64_le_ret(z3, 157324, 0) in
    let k1 = bslice_put_u64_le_ret(k0, 157332, 0) in
    let k2 = bslice_put_u64_le_ret(k1, 157340, 0) in
    let k3 = bslice_put_u64_le_ret(k2, 157348, 0) in
    let k4 = bslice_put_u64_le_ret(k3, 157356, 0) in
    let k5 = bslice_put_u64_le_ret(k4, 157364, 0) in
    let k6 = bslice_put_u64_le_ret(k5, 157372, 0) in
    let k7 = bslice_put_u64_le_ret(k6, 157380, 0) in
    let k8 = iterate(step_json, blen - p + 1, k7) in
    bslice_get_u64_le(k8, 157372) == 1 ? (
      let o1 = bslice_put_u64_le_ret(k8, 157200, bslice_get_u64_le(k8, 157356)) in
      let o2 = bslice_put_u64_le_ret(o1, 157208, bslice_get_u64_le(o1, 157364)) in
      o2 != 999999999 ? 1 : 0
    ) : 0
  );

// valid_doc_name
effect(mmap)
fn step_docname(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    let c = buf_byte(b, bslice_get_u64_le(b, 157224) + i) in
    c == 0 ? bslice_put_u64_le_ret(b, 157264, 1) : (
      ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || (i > 0 && c == 45)) ? b : bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157256, 0), 157264, 1)
    )
  );

effect(mmap)
fn valid_doc_name(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 0 : (
    (st_eq(b, off, 160154) == 1 || st_eq(b, off, 160160) == 1) ? 0 : (
      let z0 = bslice_put_u64_le_ret(b, 157224, off) in
      let z1 = bslice_put_u64_le_ret(z0, 157264, 0) in
      let z2 = bslice_put_u64_le_ret(z1, 157256, 1) in
      let z3 = iterate(step_docname, 1024, z2) in
      bslice_get_u64_le(z3, 157256)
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
  let pos = bslice_get_u64_le(b, 157484) in
  let nread = bslice_get_u64_le(b, 157476) in
  pos >= nread ? b : (
    let reclen = bslice_get_u16_le(b, 131072 + pos + 16) in
    let dtype = buf_byte(b, 131072 + pos + 18) in
    let name_off = 131072 + pos + 19 in
    let npos = pos + (reclen > 0 ? reclen : nread) in
    let z0 = bslice_put_u64_le_ret(b, 157484, npos) in
    (buf_byte(z0, name_off) == 46 || (dtype != 4 && dtype != 0)) ? z0 : (
      let z1 = bslice_put_u64_le_ret(z0, 157436, bslice_get_u64_le(z0, 157436) + 1) in
      let jp1 = join_path(z1, 147456, bslice_get_u64_le(z1, 157420), name_off) in
      let jp2 = jp1 == 1 ? join_path(z1, 148480, 147456, 160141) : 0 in
      jp2 != 1 ? z1 : (
        let sz = read_file_nofollow(z1, 148480, 0, 65536) in
        sz < 0 ? z1 : (
          validate_json_object(z1, 0, sz) == 0 ? bslice_put_u64_le_ret(z1, 157452, bslice_get_u64_le(z1, 157452) + 1) : (
            find_sub(z1, 0, sz, 160265, 15) == 1 ? (
              valid_doc_name(z1, name_off) == 1 ? bslice_put_u64_le_ret(z1, 157444, bslice_get_u64_le(z1, 157444) + 1) : bslice_put_u64_le_ret(z1, 157452, bslice_get_u64_le(z1, 157452) + 1)
            ) : z1
          )
        )
      )
    )
  );

effect(mmap, openat, read, close)
fn step_docs_outer(b:int, outer:int) -> int =
  bslice_get_u64_le(b, 157468) != 0 ? b : (
    let nread = fx_getdents64(bslice_get_u64_le(b, 157428), b + 131072, 16384) in
    nread < 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157460, 1), 157468, 1) : (
      nread == 0 ? bslice_put_u64_le_ret(b, 157468, 1) : (
        let z0 = bslice_put_u64_le_ret(b, 157476, nread) in
        let z1 = bslice_put_u64_le_ret(z0, 157484, 0) in
        iterate(step_docs_inner, 1024, z1)
      )
    )
  );

effect(mmap, openat, read, write, close)
fn cmd_docs(b:int, dir_off:int) -> int =
  has_dotdot(b, dir_off) != 0 ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
    let dfd = fx_open_dir(b + dir_off) in
    dfd < 0 ? (put_e(b, 160849, 18) != 999999999 ? 3 : 1) : (
      let z0 = bslice_put_u64_le_ret(b, 157420, dir_off) in
      let z1 = bslice_put_u64_le_ret(z0, 157428, dfd) in
      let z2 = bslice_put_u64_le_ret(z1, 157436, 0) in
      let z3 = bslice_put_u64_le_ret(z2, 157444, 0) in
      let z4 = bslice_put_u64_le_ret(z3, 157452, 0) in
      let z5 = bslice_put_u64_le_ret(z4, 157460, 0) in
      let z6 = bslice_put_u64_le_ret(z5, 157468, 0) in
      let z7 = iterate(step_docs_outer, 128, z6) in
      let cl = fx_close(dfd) in
      bslice_get_u64_le(z7, 157460) == 1 ? ((cl + put_e(b, 160868, 13)) != 999999999 ? 3 : 1) : (
        let inv = bslice_get_u64_le(z7, 157452) in
        let p = put_s(b, 160882, 16) + put_u64(z7, bslice_get_u64_le(z7, 157436)) +
                put_s(b, 160899, 12) + put_u64(z7, bslice_get_u64_le(z7, 157444)) +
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
      let keys = bslice_get_u64_le(b, 157200) in
      let strs = bslice_get_u64_le(b, 157208) in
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
  bslice_get_u64_le(b, 157592) != 0 ? b : (
    let i = 3 + k in
    i >= bslice_get_u64_le(b, 157560) ? b : (
      let lt = load_argv(b, i, 151552, 1024) in
      (lt >= 0 && has_dotdot(b, 151552) != 0) ? bslice_put_u64_le_ret(b, 157592, 1) : (
        let fsz = read_file_nofollow(b, 151552, 65536, 65536) in
        fsz < 0 ? bslice_put_u64_le_ret(b, 157592, 2) : (
          let fh = fnv1a_64(b, 65536, fsz) in
          let nh = (bslice_get_u64_le(b, 157584) ^ fh) * 1099511628211 in
          let z0 = bslice_put_u64_le_ret(b, 157568, bslice_get_u64_le(b, 157568) + 1) in
          let z1 = bslice_put_u64_le_ret(z0, 157576, bslice_get_u64_le(z0, 157576) + fsz) in
          bslice_put_u64_le_ret(z1, 157584, nh)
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
        let mkeys = bslice_get_u64_le(b, 157200) in
        let h0 = fnv1a_64(b, 0, msz) in
        let z0 = bslice_put_u64_le_ret(b, 157560, argc) in
        let z1 = bslice_put_u64_le_ret(z0, 157568, 0) in
        let z2 = bslice_put_u64_le_ret(z1, 157576, 0) in
        let z3 = bslice_put_u64_le_ret(z2, 157584, h0) in
        let z4 = bslice_put_u64_le_ret(z3, 157592, 0) in
        let z5 = iterate(step_impact, argc - 3, z4) in
        let ec = bslice_get_u64_le(z5, 157592) in
        ec == 1 ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
          ec == 2 ? (put_e(b, 161149, 16) != 999999999 ? 3 : 1) : (
            let p = put_s(b, 161166, 45) + put_u64(z5, mkeys) +
                    put_s(b, 161212, 17) + put_u64(z5, bslice_get_u64_le(z5, 157568)) +
                    put_s(b, 161230, 20) + put_u64(z5, bslice_get_u64_le(z5, 157576)) +
                    put_s(b, 161104, 12) + put_hex64(z5, bslice_get_u64_le(z5, 157584)) + put_s(b, 161128, 3) in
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
                put_s(b, 161545, 15) + put_u64(b, bslice_get_u64_le(b, 157200)) +
                put_s(b, 161561, 7) + put_u64(b, sz) +
                put_s(b, 160922, 17) in
        p != 999999999 ? 0 : 1
      )
    )
  );

// cmd_bootstrap
effect(mmap)
fn step_bootstrap(b:int, k:int) -> int =
  bslice_get_u64_le(b, 157648) != 0 ? b : (
    let i = 2 + k * 2 in
    i >= bslice_get_u64_le(b, 157600) ? b : (
      let lf = load_argv(b, i, 149504, 1024) in
      (lf >= 0 && i + 1 >= bslice_get_u64_le(b, 157600)) ? bslice_put_u64_le_ret(b, 157648, 1) : (
        let lv = load_argv(b, i + 1, 151552, 1024) in
        (lv >= 0 && buf_byte(b, 151552) == 0) ? bslice_put_u64_le_ret(b, 157648, 1) : (
          st_eq(b, 149504, 162449) == 1 ? (
            let cp = copy_cstr(b, 152576, 151552, 1024) in
            cp >= 0 ? bslice_put_u64_le_ret(b, 157608, 1) : b
          ) : (
            (st_eq(b, 149504, 162458) == 1 && bslice_get_u64_le(b, 157616) == 0) ? (
              let cp = copy_cstr(b, 153600, 151552, 1024) in
              cp >= 0 ? bslice_put_u64_le_ret(b, 157616, 1) : b
            ) : (
              (st_eq(b, 149504, 162466) == 1 && bslice_get_u64_le(b, 157624) == 0) ? (
                let pv = parse_u64(b, 151552) in
                pv < 0 ? bslice_put_u64_le_ret(b, 157648, 2) : bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157640, pv), 157624, 1)
              ) : (
                (st_eq(b, 149504, 162477) == 1 && bslice_get_u64_le(b, 157632) == 0) ? (
                  let cp = copy_cstr(b, 154624, 151552, 1024) in
                  cp >= 0 ? bslice_put_u64_le_ret(b, 157632, 1) : b
                ) : bslice_put_u64_le_ret(b, 157648, 2)
              )
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn cmd_bootstrap(b:int, is_build:int, argc:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157600, argc) in
  let z1 = bslice_put_u64_le_ret(z0, 157608, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 157616, 0) in
  let z3 = bslice_put_u64_le_ret(z2, 157624, 0) in
  let z4 = bslice_put_u64_le_ret(z3, 157632, 0) in
  let z5 = bslice_put_u64_le_ret(z4, 157640, 0) in
  let z6 = bslice_put_u64_le_ret(z5, 157648, 0) in
  let npairs = argc > 2 ? ((argc - 1) / 2) : 0 in
  let z7 = iterate(step_bootstrap, npairs, z6) in
  let ec = bslice_get_u64_le(z7, 157648) in
  ec == 1 ? (put_e(b, 161569, 28) != 999999999 ? 3 : 1) : (
    ec == 2 ? (put_e(b, 161598, 31) != 999999999 ? 3 : 1) : (
      (bslice_get_u64_le(z7, 157624) == 1 && bslice_get_u64_le(z7, 157616) == 0) ? (put_e(b, 161630, 28) != 999999999 ? 3 : 1) : (
        (bslice_get_u64_le(z7, 157632) == 1 && has_dotdot(z7, 154624) != 0) ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
          let p = (is_build == 1 ? put_s(b, 161659, 21) : put_s(b, 161681, 21)) +
                  put_s(b, 161703, 8) + (bslice_get_u64_le(z7, 157608) == 1 ? put_cstr(z7, 152576) : put_cstr(z7, 160170)) +
                  put_s(b, 161712, 7) + (bslice_get_u64_le(z7, 157616) == 1 ? put_cstr(z7, 153600) : put_cstr(z7, 160174)) +
                  put_s(b, 161720, 5) + (bslice_get_u64_le(z7, 157624) == 1 ? put_u64(z7, bslice_get_u64_le(z7, 157640)) : put_cstr(z7, 160179)) +
                  put_s(b, 160922, 17) in
          p != 999999999 ? 0 : 1
        )
      )
    )
  );

// cmd_test
effect(mmap)
fn step_test_args(b:int, k:int) -> int =
  bslice_get_u64_le(b, 157676) != 0 ? b : (
    let i = 2 + k in
    i >= bslice_get_u64_le(b, 157660) ? b : (
      let la = load_argv(b, i, 151552, 1024) in
      (la >= 0 && st_eq(b, 151552, 162490) == 1) ? bslice_put_u64_le_ret(b, 157668, 1) : (
        st_eq(b, 151552, 162497) == 1 ? bslice_put_u64_le_ret(b, 157668, 0) : (
          st_starts(b, 151552, 162507) == 1 ? (
            let cp = copy_cstr(b, 155648, 151552 + 11, 1024) in
            cp >= 0 ? b : b
          ) : bslice_put_u64_le_ret(b, 157676, 1)
        )
      )
    )
  );

effect(mmap, proc, openat, fstat, read, write, close)
fn cmd_test(b:int, argc:int) -> int =
  argc < 3 ? (put_e(b, 164496, 6961) != 999999999 ? 1 : 1) : (
  let cp0 = copy_cstr(b, 155648, 160084, 1024) in
  let z0 = cp0 >= 0 ? bslice_put_u64_le_ret(b, 157660, argc) : b in
  let z1 = bslice_put_u64_le_ret(z0, 157668, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 157676, 0) in
  let narg = argc > 2 ? (argc - 2) : 0 in
  let z3 = iterate(step_test_args, narg, z2) in
  bslice_get_u64_le(z3, 157676) == 1 ? (put_e(b, 161726, 14) != 999999999 ? 3 : 1) : (
    has_dotdot(z3, 155648) != 0 ? (put_e(b, 160829, 19) != 999999999 ? 3 : 1) : (
      let fd = fx_open_nf(z3 + 155648) in
      fd < 0 ? (put_e(b, 161741, 18) != 999999999 ? 3 : 1) : (
        let z4 = zero_mem(z3, 156672, 144) in
        let fs = fx_fstat(fd, z4 + 156672) in
        fs < 0 ? ((fx_close(fd) + put_e(b, 161760, 19)) != 999999999 ? 3 : 1) : (
          let sm = bslice_get_u32_le(z4, 156672 + 24) in
          (sm & 61440) != 32768 ? ((fx_close(fd) + put_e(b, 161780, 21)) != 999999999 ? 3 : 1) : (
            let z5 = zero_mem(z4, 156816, 4) in
            let r = fx_read(fd, z5 + 156816, 4) in
            let cl = r != 999999999 ? fx_close(fd) : (0 - 1) in
            (cl != 999999999 && (r != 4 || buf_byte(z5, 156816) != 127 || buf_byte(z5, 156816 + 1) != 69 || buf_byte(z5, 156816 + 2) != 76 || buf_byte(z5, 156816 + 3) != 70)) ? (
              put_e(b, 161802, 18) != 999999999 ? 3 : 1
            ) : (
              bslice_get_u64_le(z5, 157668) == 0 ? (
                let p = put_s(b, 161840, 28) + put_cstr(z5, 155648) + put_s(b, 161869, 30) in
                p != 999999999 ? 0 : 1
              ) : (
                let a0 = bslice_put_u64_le_ret(z5, 157136, z5 + 155648) in
                let a1 = bslice_put_u64_le_ret(a0, 157136 + 8, a0 + 160017) in
                let a2 = bslice_put_u64_le_ret(a1, 157136 + 16, 0) in
                let e0 = bslice_put_u64_le_ret(a2, 157168, 0) in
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
  (validate_json_object(b, 160184, 26) == 0 || bslice_get_u64_le(b, 157200) != 3) ? (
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
  let w0 = bslice_put_u64_le_ret(b, 160000, 3978425819141910832) in
  let w1 = bslice_put_u64_le_ret(b, 160008, 7378413942531504440) in
  let w2 = bslice_put_u64_le_ret(b, 160016, 8387510539003964672) in
  let w3 = bslice_put_u64_le_ret(b, 160024, 7881713198069740389) in
  let w4 = bslice_put_u64_le_ret(b, 160032, 7023474671494720624) in
  let w5 = bslice_put_u64_le_ret(b, 160040, 7023134316576927853) in
  let w6 = bslice_put_u64_le_ret(b, 160048, 7234307327512636524) in
  let w7 = bslice_put_u64_le_ret(b, 160056, 7277943940663371111) in
  let w8 = bslice_put_u64_le_ret(b, 160064, 3419188058521428344) in
  let w9 = bslice_put_u64_le_ret(b, 160072, 7809654265881064552) in
  let w10 = bslice_put_u64_le_ret(b, 160080, 7955942091349321068) in
  let w11 = bslice_put_u64_le_ret(b, 160088, 8028075772644648308) in
  let w12 = bslice_put_u64_le_ret(b, 160096, 7311146993654312814) in
  let w13 = bslice_put_u64_le_ret(b, 160104, 7308613719082496557) in
  let w14 = bslice_put_u64_le_ret(b, 160112, 7166460042653819949) in
  let w15 = bslice_put_u64_le_ret(b, 160120, 6877680937185259368) in
  let w16 = bslice_put_u64_le_ret(b, 160128, 7521983764486121828) in
  let w17 = bslice_put_u64_le_ret(b, 160136, 3275074605444523310) in
  let w18 = bslice_put_u64_le_ret(b, 160144, 8030879308033847139) in
  let w19 = bslice_put_u64_le_ret(b, 160152, 33888479228788846) in
  let w20 = bslice_put_u64_le_ret(b, 160160, 8243105097092919920) in
  let w21 = bslice_put_u64_le_ret(b, 160168, 8029355651322937459) in
  let w22 = bslice_put_u64_le_ret(b, 160176, 28254585835513198) in
  let w23 = bslice_put_u64_le_ret(b, 160184, 2462397222019474043) in
  let w24 = bslice_put_u64_le_ret(b, 160192, 6715760064130064994) in
  let w25 = bslice_put_u64_le_ret(b, 160200, 7741443917553541676) in
  let w26 = bslice_put_u64_le_ret(b, 160208, 4189017404128394530) in
  let w27 = bslice_put_u64_le_ret(b, 160216, 3628557844126772273) in
  let w28 = bslice_put_u64_le_ret(b, 160224, 8103229619579990828) in
  let w29 = bslice_put_u64_le_ret(b, 160232, 32762613647636269) in
  let w30 = bslice_put_u64_le_ret(b, 160240, 28549237342232898) in
  let w31 = bslice_put_u64_le_ret(b, 160248, 8083789207718276654) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 160256, 8315615668463694689) in
  let w1 = bslice_put_u64_le_ret(b, 160264, 7308626840223228416) in
  let w2 = bslice_put_u64_le_ret(b, 160272, 2481042943442515054) in
  let w3 = bslice_put_u64_le_ret(b, 160280, 6874581486586259200) in
  let w4 = bslice_put_u64_le_ret(b, 160288, 8391736016635522147) in
  let w5 = bslice_put_u64_le_ret(b, 160296, 8243128971772654437) in
  let w6 = bslice_put_u64_le_ret(b, 160304, 8375960156305645423) in
  let w7 = bslice_put_u64_le_ret(b, 160312, 8029460116537701746) in
  let w8 = bslice_put_u64_le_ret(b, 160320, 3476065807844011878) in
  let w9 = bslice_put_u64_le_ret(b, 160328, 2867733292134452) in
  let w10 = bslice_put_u64_le_ret(b, 160336, 7222212991414188593) in
  let w11 = bslice_put_u64_le_ret(b, 160344, 2335225758293717865) in
  let w12 = bslice_put_u64_le_ret(b, 160352, 7594299816736158567) in
  let w13 = bslice_put_u64_le_ret(b, 160360, 7290879623123005555) in
  let w14 = bslice_put_u64_le_ret(b, 160368, 7810775766611813996) in
  let w15 = bslice_put_u64_le_ret(b, 160376, 3602891197164909670) in
  let w16 = bslice_put_u64_le_ret(b, 160384, 7166135699340485690) in
  let w17 = bslice_put_u64_le_ret(b, 160392, 8101238474429984353) in
  let w18 = bslice_put_u64_le_ret(b, 160400, 8315667095194133868) in
  let w19 = bslice_put_u64_le_ret(b, 160408, 8316510674904638253) in
  let w20 = bslice_put_u64_le_ret(b, 160416, 7809653109287841391) in
  let w21 = bslice_put_u64_le_ret(b, 160424, 8026576055997391977) in
  let w22 = bslice_put_u64_le_ret(b, 160432, 753057083161452643) in
  let w23 = bslice_put_u64_le_ret(b, 160440, 8749475302779532032) in
  let w24 = bslice_put_u64_le_ret(b, 160448, 7235433442198578554) in
  let w25 = bslice_put_u64_le_ret(b, 160456, 5642820435954725985) in
  let w26 = bslice_put_u64_le_ret(b, 160464, 8315164890018966816) in
  let w27 = bslice_put_u64_le_ret(b, 160472, 7380959312236261236) in
  let w28 = bslice_put_u64_le_ret(b, 160480, 7166760226503288681) in
  let w29 = bslice_put_u64_le_ret(b, 160488, 8223614840161334644) in
  let w30 = bslice_put_u64_le_ret(b, 160496, 7582430097411630693) in
  let w31 = bslice_put_u64_le_ret(b, 160504, 7022864940488814701) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 160512, 7863396499913468268) in
  let w1 = bslice_put_u64_le_ret(b, 160520, 2338620985859206753) in
  let w2 = bslice_put_u64_le_ret(b, 160528, 8387223622006349867) in
  let w3 = bslice_put_u64_le_ret(b, 160536, 2318354800655298592) in
  let w4 = bslice_put_u64_le_ret(b, 160544, 2747302636537925190) in
  let w5 = bslice_put_u64_le_ret(b, 160552, 3819063914971886368) in
  let w6 = bslice_put_u64_le_ret(b, 160560, 7023146394158720058) in
  let w7 = bslice_put_u64_le_ret(b, 160568, 7090183278919249004) in
  let w8 = bslice_put_u64_le_ret(b, 160576, 8386112028831413353) in
  let w9 = bslice_put_u64_le_ret(b, 160584, 8243669183769767785) in
  let w10 = bslice_put_u64_le_ret(b, 160592, 8511924720519836517) in
  let w11 = bslice_put_u64_le_ret(b, 160600, 7308325565498335347) in
  let w12 = bslice_put_u64_le_ret(b, 160608, 3473169422622992416) in
  let w13 = bslice_put_u64_le_ret(b, 160616, 3539956258296575805) in
  let w14 = bslice_put_u64_le_ret(b, 160624, 8375065830847230003) in
  let w15 = bslice_put_u64_le_ret(b, 160632, 8103229620552495973) in
  let w16 = bslice_put_u64_le_ret(b, 160640, 2340014084472534586) in
  let w17 = bslice_put_u64_le_ret(b, 160648, 8315171517136730213) in
  let w18 = bslice_put_u64_le_ret(b, 160656, 7023132104920950831) in
  let w19 = bslice_put_u64_le_ret(b, 160664, 8676578446683761772) in
  let w20 = bslice_put_u64_le_ret(b, 160672, 8007442058047550836) in
  let w21 = bslice_put_u64_le_ret(b, 160680, 3963179102812463474) in
  let w22 = bslice_put_u64_le_ret(b, 160688, 8247343761545191994) in
  let w23 = bslice_put_u64_le_ret(b, 160696, 7162249965383348321) in
  let w24 = bslice_put_u64_le_ret(b, 160704, 7596553831445589876) in
  let w25 = bslice_put_u64_le_ret(b, 160712, 3107605167675302244) in
  let w26 = bslice_put_u64_le_ret(b, 160720, 8317981825891136288) in
  let w27 = bslice_put_u64_le_ret(b, 160728, 7305808869231632500) in
  let w28 = bslice_put_u64_le_ret(b, 160736, 2338330706182693664) in
  let w29 = bslice_put_u64_le_ret(b, 160744, 7236274654156762408) in
  let w30 = bslice_put_u64_le_ret(b, 160752, 8029744662812035625) in
  let w31 = bslice_put_u64_le_ret(b, 160760, 7150150922238456692) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_3(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 160768, 7810775823490966888) in
  let w1 = bslice_put_u64_le_ret(b, 160776, 7022836344799126373) in
  let w2 = bslice_put_u64_le_ret(b, 160784, 7957695015158049132) in
  let w3 = bslice_put_u64_le_ret(b, 160792, 7522819410547976992) in
  let w4 = bslice_put_u64_le_ret(b, 160800, 8247620832855356271) in
  let w5 = bslice_put_u64_le_ret(b, 160808, 7738140083766715747) in
  let w6 = bslice_put_u64_le_ret(b, 160816, 7307199441090912371) in
  let w7 = bslice_put_u64_le_ret(b, 160824, 5931879525673167715) in
  let w8 = bslice_put_u64_le_ret(b, 160832, 5932471373409636447) in
  let w9 = bslice_put_u64_le_ret(b, 160840, 742039864727656001) in
  let w10 = bslice_put_u64_le_ret(b, 160848, 4994579257575490816) in
  let w11 = bslice_put_u64_le_ret(b, 160856, 5498980088068529998) in
  let w12 = bslice_put_u64_le_ret(b, 160864, 6868642838000325445) in
  let w13 = bslice_put_u64_le_ret(b, 160872, 6004510262597797191) in
  let w14 = bslice_put_u64_le_ret(b, 160880, 5719381600341590026) in
  let w15 = bslice_put_u64_le_ret(b, 160888, 7308900609828266059) in
  let w16 = bslice_put_u64_le_ret(b, 160896, 8458727000956222820) in
  let w17 = bslice_put_u64_le_ret(b, 160904, 17280360487216493) in
  let w18 = bslice_put_u64_le_ret(b, 160912, 7235433442201987360) in
  let w19 = bslice_put_u64_le_ret(b, 160920, 7381239670448848957) in
  let w20 = bslice_put_u64_le_ret(b, 160928, 8247284400801999983) in
  let w21 = bslice_put_u64_le_ret(b, 160936, 6868642838000330101) in
  let w22 = bslice_put_u64_le_ret(b, 160944, 5638873280174968911) in
  let w23 = bslice_put_u64_le_ret(b, 160952, 4971985345907607113) in
  let w24 = bslice_put_u64_le_ret(b, 160960, 5494767914607137362) in
  let w25 = bslice_put_u64_le_ret(b, 160968, 742618207711347785) in
  let w26 = bslice_put_u64_le_ret(b, 160976, 8375044301870234368) in
  let w27 = bslice_put_u64_le_ret(b, 160984, 7885630470973912434) in
  let w28 = bslice_put_u64_le_ret(b, 160992, 6999220690275426669) in
  let w29 = bslice_put_u64_le_ret(b, 161000, 3180215863574552942) in
  let w30 = bslice_put_u64_le_ret(b, 161008, 4189037482990985762) in
  let w31 = bslice_put_u64_le_ret(b, 161016, 7299332720052808704) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_4(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 161024, 2482461295575328118) in
  let w1 = bslice_put_u64_le_ret(b, 161032, 7598263559170818106) in
  let w2 = bslice_put_u64_le_ret(b, 161040, 8317697073903593326) in
  let w3 = bslice_put_u64_le_ret(b, 161048, 8314040883079035426) in
  let w4 = bslice_put_u64_le_ret(b, 161056, 2478497625429732937) in
  let w5 = bslice_put_u64_le_ret(b, 161064, 4860335522740699194) in
  let w6 = bslice_put_u64_le_ret(b, 161072, 5724749592641170799) in
  let w7 = bslice_put_u64_le_ret(b, 161080, 4189037521560761456) in
  let w8 = bslice_put_u64_le_ret(b, 161088, 7945883979761200128) in
  let w9 = bslice_put_u64_le_ret(b, 161096, 16363427667210868) in
  let w10 = bslice_put_u64_le_ret(b, 161104, 3918467535517131308) in
  let w11 = bslice_put_u64_le_ret(b, 161112, 8462954193705640500) in
  let w12 = bslice_put_u64_le_ret(b, 161120, 28555881975513189) in
  let w13 = bslice_put_u64_le_ret(b, 161128, 6868642838000336162) in
  let w14 = bslice_put_u64_le_ret(b, 161136, 4710576383088151881) in
  let w15 = bslice_put_u64_le_ret(b, 161144, 5931879525675910994) in
  let w16 = bslice_put_u64_le_ret(b, 161152, 4707492300283989855) in
  let w17 = bslice_put_u64_le_ret(b, 161160, 2484579663788459858) in
  let w18 = bslice_put_u64_le_ret(b, 161168, 7310875413622975343) in
  let w19 = bslice_put_u64_le_ret(b, 161176, 7953758733700637228) in
  let w20 = bslice_put_u64_le_ret(b, 161184, 7021232117383832164) in
  let w21 = bslice_put_u64_le_ret(b, 161192, 7953758410449777763) in
  let w22 = bslice_put_u64_le_ret(b, 161200, 8747480814761371241) in
  let w23 = bslice_put_u64_le_ret(b, 161208, 7377215236987298419) in
  let w24 = bslice_put_u64_le_ret(b, 161216, 7585861009259324774) in
  let w25 = bslice_put_u64_le_ret(b, 161224, 2462343345950909804) in
  let w26 = bslice_put_u64_le_ret(b, 161232, 8241961617532940148) in
  let w27 = bslice_put_u64_le_ret(b, 161240, 8315180351164278119) in
  let w28 = bslice_put_u64_le_ret(b, 161248, 5719380565082257954) in
  let w29 = bslice_put_u64_le_ret(b, 161256, 5135305669428004176) in
  let w30 = bslice_put_u64_le_ret(b, 161264, 6868642838000325189) in
  let w31 = bslice_put_u64_le_ret(b, 161272, 6076848343954048324) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_5(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 161280, 5281982727917753409) in
  let w1 = bslice_put_u64_le_ret(b, 161288, 2894203780681043) in
  let w2 = bslice_put_u64_le_ret(b, 161296, 8389754706580808315) in
  let w3 = bslice_put_u64_le_ret(b, 161304, 5294382049697623913) in
  let w4 = bslice_put_u64_le_ret(b, 161312, 5936981759339358830) in
  let w5 = bslice_put_u64_le_ret(b, 161320, 8028074750225049445) in
  let w6 = bslice_put_u64_le_ret(b, 161328, 7593743402445447790) in
  let w7 = bslice_put_u64_le_ret(b, 161336, 7575181448255185012) in
  let w8 = bslice_put_u64_le_ret(b, 161344, 8007510506941477742) in
  let w9 = bslice_put_u64_le_ret(b, 161352, 7021802735250120806) in
  let w10 = bslice_put_u64_le_ret(b, 161360, 2462380923894199395) in
  let w11 = bslice_put_u64_le_ret(b, 161368, 7234316346693023845) in
  let w12 = bslice_put_u64_le_ret(b, 161376, 7161042455678630434) in
  let w13 = bslice_put_u64_le_ret(b, 161384, 3170598057190454644) in
  let w14 = bslice_put_u64_le_ret(b, 161392, 7163369285386335778) in
  let w15 = bslice_put_u64_le_ret(b, 161400, 8879447473025283169) in
  let w16 = bslice_put_u64_le_ret(b, 161408, 2482456962322952994) in
  let w17 = bslice_put_u64_le_ret(b, 161416, 7308332162359501370) in
  let w18 = bslice_put_u64_le_ret(b, 161424, 7234315315833733220) in
  let w19 = bslice_put_u64_le_ret(b, 161432, 7811882119938712064) in
  let w20 = bslice_put_u64_le_ret(b, 161440, 9007263174380319349) in
  let w21 = bslice_put_u64_le_ret(b, 161448, 5791438159120173693) in
  let w22 = bslice_put_u64_le_ret(b, 161456, 5931879525675193409) in
  let w23 = bslice_put_u64_le_ret(b, 161464, 6073208887284092767) in
  let w24 = bslice_put_u64_le_ret(b, 161472, 6148636463004078164) in
  let w25 = bslice_put_u64_le_ret(b, 161480, 6868642838000321874) in
  let w26 = bslice_put_u64_le_ret(b, 161488, 6864692323881995849) in
  let w27 = bslice_put_u64_le_ret(b, 161496, 5638873280209507400) in
  let w28 = bslice_put_u64_le_ret(b, 161504, 6052849256476526153) in
  let w29 = bslice_put_u64_le_ret(b, 161512, 5788344090891670341) in
  let w30 = bslice_put_u64_le_ret(b, 161520, 4995148757454112351) in
  let w31 = bslice_put_u64_le_ret(b, 161528, 6875149868613717855) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_6(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 161536, 4424051534693425506) in
  let w1 = bslice_put_u64_le_ret(b, 161544, 7306643368257069056) in
  let w2 = bslice_put_u64_le_ret(b, 161552, 4428016335135405171) in
  let w3 = bslice_put_u64_le_ret(b, 161560, 4427994409562415104) in
  let w4 = bslice_put_u64_le_ret(b, 161568, 6001413050246251776) in
  let w5 = bslice_put_u64_le_ret(b, 161576, 5714859429142088019) in
  let w6 = bslice_put_u64_le_ret(b, 161584, 6223781451533669204) in
  let w7 = bslice_put_u64_le_ret(b, 161592, 5928144528616016961) in
  let w8 = bslice_put_u64_le_ret(b, 161600, 5281668301935173458) in
  let w9 = bslice_put_u64_le_ret(b, 161608, 6076293021861830468) in
  let w10 = bslice_put_u64_le_ret(b, 161616, 4993442311230734674) in
  let w11 = bslice_put_u64_le_ret(b, 161624, 5928144528833729603) in
  let w12 = bslice_put_u64_le_ret(b, 161632, 5283647422714765138) in
  let w13 = bslice_put_u64_le_ret(b, 161640, 5284219095965716047) in
  let w14 = bslice_put_u64_le_ret(b, 161648, 5931051951328544082) in
  let w15 = bslice_put_u64_le_ret(b, 161656, 6004511405020023365) in
  let w16 = bslice_put_u64_le_ret(b, 161664, 5284202714924929620) in
  let w17 = bslice_put_u64_le_ret(b, 161672, 4920547911384646732) in
  let w18 = bslice_put_u64_le_ret(b, 161680, 5932458230726738432) in
  let w19 = bslice_put_u64_le_ret(b, 161688, 5423254552954490945) in
  let w20 = bslice_put_u64_le_ret(b, 161696, 2305918090816345695) in
  let w21 = bslice_put_u64_le_ret(b, 161704, 17297952455418228) in
  let w22 = bslice_put_u64_le_ret(b, 161712, 17281515749929760) in
  let w23 = bslice_put_u64_le_ret(b, 161720, 5928144748482490912) in
  let w24 = bslice_put_u64_le_ret(b, 161728, 5070864422064643922) in
  let w25 = bslice_put_u64_le_ret(b, 161736, 5931879525675123020) in
  let w26 = bslice_put_u64_le_ret(b, 161744, 5279449452960042847) in
  let w27 = bslice_put_u64_le_ret(b, 161752, 2894203780681811) in
  let w28 = bslice_put_u64_le_ret(b, 161760, 4707479072221057605) in
  let w29 = bslice_put_u64_le_ret(b, 161768, 6071222091313864532) in
  let w30 = bslice_put_u64_le_ret(b, 161776, 6868642838000322627) in
  let w31 = bslice_put_u64_le_ret(b, 161784, 6865532377038606158) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_7(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 161792, 5207098233667668292) in
  let w1 = bslice_put_u64_le_ret(b, 161800, 4702425768100429834) in
  let w2 = bslice_put_u64_le_ret(b, 161808, 4705521941204000580) in
  let w3 = bslice_put_u64_le_ret(b, 161816, 5931879525674862919) in
  let w4 = bslice_put_u64_le_ret(b, 161824, 6864988053922399583) in
  let w5 = bslice_put_u64_le_ret(b, 161832, 2889814190408006) in
  let w6 = bslice_put_u64_le_ret(b, 161840, 6147222585774130516) in
  let w7 = bslice_put_u64_le_ret(b, 161848, 6432337933782435156) in
  let w8 = bslice_put_u64_le_ret(b, 161856, 7166460042653819936) in
  let w9 = bslice_put_u64_le_ret(b, 161864, 7810684314146989416) in
  let w10 = bslice_put_u64_le_ret(b, 161872, 4423495151745064806) in
  let w11 = bslice_put_u64_le_ret(b, 161880, 7381239670448868175) in
  let w12 = bslice_put_u64_le_ret(b, 161888, 8247284400801999983) in
  let w13 = bslice_put_u64_le_ret(b, 161896, 5065499903670248821) in
  let w14 = bslice_put_u64_le_ret(b, 161904, 5715994125360383316) in
  let w15 = bslice_put_u64_le_ret(b, 161912, 5070846812865650510) in
  let w16 = bslice_put_u64_le_ret(b, 161920, 5495890179913435457) in
  let w17 = bslice_put_u64_le_ret(b, 161928, 6001714269203551302) in
  let w18 = bslice_put_u64_le_ret(b, 161936, 5070846752519573071) in
  let w19 = bslice_put_u64_le_ret(b, 161944, 5495890179913435457) in
  let w20 = bslice_put_u64_le_ret(b, 161952, 5711795043191575622) in
  let w21 = bslice_put_u64_le_ret(b, 161960, 4703551612088569411) in
  let w22 = bslice_put_u64_le_ret(b, 161968, 5065499903670242377) in
  let w23 = bslice_put_u64_le_ret(b, 161976, 6075149598573413716) in
  let w24 = bslice_put_u64_le_ret(b, 161984, 5496996590685278020) in
  let w25 = bslice_put_u64_le_ret(b, 161992, 4995695180055248906) in
  let w26 = bslice_put_u64_le_ret(b, 162000, 4993449930369487955) in
  let w27 = bslice_put_u64_le_ret(b, 162008, 2898627278561108) in
  let w28 = bslice_put_u64_le_ret(b, 162016, 6076276550511904083) in
  let w29 = bslice_put_u64_le_ret(b, 162024, 5278577613538739807) in
  let w30 = bslice_put_u64_le_ret(b, 162032, 5426942362259556940) in
  let w31 = bslice_put_u64_le_ret(b, 162040, 4995441180100747079) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_8(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 162048, 5791440362443916876) in
  let w1 = bslice_put_u64_le_ret(b, 162056, 8391736016634073921) in
  let w2 = bslice_put_u64_le_ret(b, 162064, 8030879247146775397) in
  let w3 = bslice_put_u64_le_ret(b, 162072, 7165055622034963822) in
  let w4 = bslice_put_u64_le_ret(b, 162080, 2327040757580259694) in
  let w5 = bslice_put_u64_le_ret(b, 162088, 5709847924351201124) in
  let w6 = bslice_put_u64_le_ret(b, 162096, 8387229093794881611) in
  let w7 = bslice_put_u64_le_ret(b, 162104, 3564157540017852221) in
  let w8 = bslice_put_u64_le_ret(b, 162112, 6004705722381581665) in
  let w9 = bslice_put_u64_le_ret(b, 162120, 7794936146488018753) in
  let w10 = bslice_put_u64_le_ret(b, 162128, 3255293823151272809) in
  let w11 = bslice_put_u64_le_ret(b, 162136, 8391162081330357619) in
  let w12 = bslice_put_u64_le_ret(b, 162144, 2338321961607789600) in
  let w13 = bslice_put_u64_le_ret(b, 162152, 2340781492049372251) in
  let w14 = bslice_put_u64_le_ret(b, 162160, 2334406643789426273) in
  let w15 = bslice_put_u64_le_ret(b, 162168, 8944217503994964540) in
  let w16 = bslice_put_u64_le_ret(b, 162176, 2338603376661326112) in
  let w17 = bslice_put_u64_le_ret(b, 162184, 4332531485567576636) in
  let w18 = bslice_put_u64_le_ret(b, 162192, 3327648020197828966) in
  let w19 = bslice_put_u64_le_ret(b, 162200, 2337207013867551776) in
  let w20 = bslice_put_u64_le_ret(b, 162208, 3346848967830105179) in
  let w21 = bslice_put_u64_le_ret(b, 162216, 7310503812620186484) in
  let w22 = bslice_put_u64_le_ret(b, 162224, 8242762890820482163) in
  let w23 = bslice_put_u64_le_ret(b, 162232, 3255394919517400441) in
  let w24 = bslice_put_u64_le_ret(b, 162240, 3268241540059068517) in
  let w25 = bslice_put_u64_le_ret(b, 162248, 7166460042653819949) in
  let w26 = bslice_put_u64_le_ret(b, 162256, 2332099708758015336) in
  let w27 = bslice_put_u64_le_ret(b, 162264, 7510443367565893756) in
  let w28 = bslice_put_u64_le_ret(b, 162272, 8244230935427445876) in
  let w29 = bslice_put_u64_le_ret(b, 162280, 8390047098057007197) in
  let w30 = bslice_put_u64_le_ret(b, 162288, 7375524481792636019) in
  let w31 = bslice_put_u64_le_ret(b, 162296, 2340781492066017644) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_9(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 162304, 7021802808247545698) in
  let w1 = bslice_put_u64_le_ret(b, 162312, 2336070118915914352) in
  let w2 = bslice_put_u64_le_ret(b, 162320, 746880001066690139) in
  let w3 = bslice_put_u64_le_ret(b, 162328, 4705770538307568896) in
  let w4 = bslice_put_u64_le_ret(b, 162336, 5139242002224404812) in
  let w5 = bslice_put_u64_le_ret(b, 162344, 6151726129309813331) in
  let w6 = bslice_put_u64_le_ret(b, 162352, 4854685060228336462) in
  let w7 = bslice_put_u64_le_ret(b, 162360, 7596496342764635213) in
  let w8 = bslice_put_u64_le_ret(b, 162368, 31644380183950451) in
  let w9 = bslice_put_u64_le_ret(b, 162376, 7205883014652898605) in
  let w10 = bslice_put_u64_le_ret(b, 162384, 7809644591735595887) in
  let w11 = bslice_put_u64_le_ret(b, 162392, 7021232116816247417) in
  let w12 = bslice_put_u64_le_ret(b, 162400, 31364004651758691) in
  let w13 = bslice_put_u64_le_ret(b, 162408, 8391446605969188212) in
  let w14 = bslice_put_u64_le_ret(b, 162416, 8391178552680251504) in
  let w15 = bslice_put_u64_le_ret(b, 162424, 8390047097519366514) in
  let w16 = bslice_put_u64_le_ret(b, 162432, 7521920056984499315) in
  let w17 = bslice_put_u64_le_ret(b, 162440, 8391162079619015525) in
  let w18 = bslice_put_u64_le_ret(b, 162448, 7306934683318430976) in
  let w19 = bslice_put_u64_le_ret(b, 162456, 8245937480766652532) in
  let w20 = bslice_put_u64_le_ret(b, 162464, 7599372962292891749) in
  let w21 = bslice_put_u64_le_ret(b, 162472, 8011108792038025587) in
  let w22 = bslice_put_u64_le_ret(b, 162480, 7594244849863259253) in
  let w23 = bslice_put_u64_le_ret(b, 162488, 7162263158347595890) in
  let w24 = bslice_put_u64_le_ret(b, 162496, 8227365626489679104) in
  let w25 = bslice_put_u64_le_ret(b, 162504, 8316288332107640437) in
  let w26 = bslice_put_u64_le_ret(b, 162512, 2450025715844014448) in
  let w27 = bslice_put_u64_le_ret(b, 162520, 2478497625429732969) in
  let w28 = bslice_put_u64_le_ret(b, 162528, 7811898643973349888) in
  let w29 = bslice_put_u64_le_ret(b, 162536, 7957695015408333413) in
  let w30 = bslice_put_u64_le_ret(b, 162544, 8247338198263407219) in
  let w31 = bslice_put_u64_le_ret(b, 162552, 7954801700793181545) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_pool_10(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 162560, 7809630981555057268) in
  let w1 = bslice_put_u64_le_ret(b, 162568, 6998643438096969313) in
  let w2 = bslice_put_u64_le_ret(b, 162576, 500069396333) in
  (w0 + w1 + w2) != 999999999 ? b : b;

effect(mmap)
fn init_ext_pool_0(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 163840, 8028074745930329389) in
  let w1 = bslice_put_u64_le_ret(b, 163848, 110) in
  let w2 = bslice_put_u64_le_ret(b, 163856, 31084746137298294) in
  let w3 = bslice_put_u64_le_ret(b, 163864, 11202049945136) in
  let w4 = bslice_put_u64_le_ret(b, 163872, 123610860105005) in
  let w5 = bslice_put_u64_le_ret(b, 163880, 1886152040) in
  let w6 = bslice_put_u64_le_ret(b, 163888, 26669) in
  let w7 = bslice_put_u64_le_ret(b, 163896, 30253) in
  let w8 = bslice_put_u64_le_ret(b, 163904, 7146479742956626286) in
  let w9 = bslice_put_u64_le_ret(b, 163912, 1801676136) in
  let w10 = bslice_put_u64_le_ret(b, 163920, 12777933201760622) in
  let w11 = bslice_put_u64_le_ret(b, 163928, 1802661751) in
  let w12 = bslice_put_u64_le_ret(b, 163936, 8028075858443859557) in
  let w13 = bslice_put_u64_le_ret(b, 163944, 110) in
  let w14 = bslice_put_u64_le_ret(b, 163952, 8028075772644649325) in
  let w15 = bslice_put_u64_le_ret(b, 163960, 11630) in
  let w16 = bslice_put_u64_le_ret(b, 163968, 2322261253009919557) in
  let w17 = bslice_put_u64_le_ret(b, 163976, 2335225762885431150) in
  let w18 = bslice_put_u64_le_ret(b, 163984, 2338053341489949030) in
  let w19 = bslice_put_u64_le_ret(b, 163992, 8245937412991248740) in
  let w20 = bslice_put_u64_le_ret(b, 164000, 2336916790226988153) in
  let w21 = bslice_put_u64_le_ret(b, 164008, 39) in
  let w22 = bslice_put_u64_le_ret(b, 164016, 2599) in
  let w23 = bslice_put_u64_le_ret(b, 164024, 8247280737127965307) in
  let w24 = bslice_put_u64_le_ret(b, 164032, 7885080994161386869) in
  let w25 = bslice_put_u64_le_ret(b, 164040, 7020586502197636705) in
  let w26 = bslice_put_u64_le_ret(b, 164048, 7307199442035566964) in
  let w27 = bslice_put_u64_le_ret(b, 164056, 8392847279490493283) in
  let w28 = bslice_put_u64_le_ret(b, 164064, 975336293) in
  let w29 = bslice_put_u64_le_ret(b, 164072, 3918467535517131308) in
  let w30 = bslice_put_u64_le_ret(b, 164080, 574235188) in
  let w31 = bslice_put_u64_le_ret(b, 164088, 687394) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 164096, 7018360988809241211) in
  let w1 = bslice_put_u64_le_ret(b, 164104, 8246765065116939116) in
  let w2 = bslice_put_u64_le_ret(b, 164112, 6147222323341718127) in
  let w3 = bslice_put_u64_le_ret(b, 164120, 5279430722793194836) in
  let w4 = bslice_put_u64_le_ret(b, 164128, 6864983707382400846) in
  let w5 = bslice_put_u64_le_ret(b, 164136, 2469464948024956242) in
  let w6 = bslice_put_u64_le_ret(b, 164144, 7953758733700637228) in
  let w7 = bslice_put_u64_le_ret(b, 164152, 574235236) in
  let w8 = bslice_put_u64_le_ret(b, 164160, 687394) in
  let w9 = bslice_put_u64_le_ret(b, 164168, 7022364309382498939) in
  let w10 = bslice_put_u64_le_ret(b, 164176, 6999192204945356148) in
  let w11 = bslice_put_u64_le_ret(b, 164184, 2478217237130404718) in
  let w12 = bslice_put_u64_le_ret(b, 164192, 7164770856388790828) in
  let w13 = bslice_put_u64_le_ret(b, 164200, 755232796572807016) in
  let w14 = bslice_put_u64_le_ret(b, 164208, 8531350560016703520) in
  let w15 = bslice_put_u64_le_ret(b, 164216, 2322206415573840745) in
  let w16 = bslice_put_u64_le_ret(b, 164224, 2314885530450147121) in
  let w17 = bslice_put_u64_le_ret(b, 164232, 7598819836007117602) in
  let w18 = bslice_put_u64_le_ret(b, 164240, 2322206389870610531) in
  let w19 = bslice_put_u64_le_ret(b, 164248, 7364904256046195234) in
  let w20 = bslice_put_u64_le_ret(b, 164256, 7377233963919684151) in
  let w21 = bslice_put_u64_le_ret(b, 164264, 3472663867139843385) in
  let w22 = bslice_put_u64_le_ret(b, 164272, 3618986882432710710) in
  let w23 = bslice_put_u64_le_ret(b, 164280, 3978701805922051634) in
  let w24 = bslice_put_u64_le_ret(b, 164288, 3832625075395506789) in
  let w25 = bslice_put_u64_le_ret(b, 164296, 7018406355625468467) in
  let w26 = bslice_put_u64_le_ret(b, 164304, 3905011441411895862) in
  let w27 = bslice_put_u64_le_ret(b, 164312, 2314885530450141795) in
  let w28 = bslice_put_u64_le_ret(b, 164320, 5216420091136406050) in
  let w29 = bslice_put_u64_le_ret(b, 164328, 3972773255351661409) in
  let w30 = bslice_put_u64_le_ret(b, 164336, 3832952940367262517) in
  let w31 = bslice_put_u64_le_ret(b, 164344, 7306588341169174323) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 164352, 7017227486722734385) in
  let w1 = bslice_put_u64_le_ret(b, 164360, 3762812688514115125) in
  let w2 = bslice_put_u64_le_ret(b, 164368, 7149857175532352357) in
  let w3 = bslice_put_u64_le_ret(b, 164376, 3618700781826500144) in
  let w4 = bslice_put_u64_le_ret(b, 164384, 7306587051907036976) in
  let w5 = bslice_put_u64_le_ret(b, 164392, 2477604752278643555) in
  let w6 = bslice_put_u64_le_ret(b, 164400, 7431537657464752684) in
  let w7 = bslice_put_u64_le_ret(b, 164408, 4189037500152770149) in
  let w8 = bslice_put_u64_le_ret(b, 164416, 3689355398994076192) in
  let w9 = bslice_put_u64_le_ret(b, 164424, 3832671461146047331) in
  let w10 = bslice_put_u64_le_ret(b, 164432, 4121415305721688116) in
  let w11 = bslice_put_u64_le_ret(b, 164440, 3833460919051301217) in
  let w12 = bslice_put_u64_le_ret(b, 164448, 7148117726609236785) in
  let w13 = bslice_put_u64_le_ret(b, 164456, 7293634788503664994) in
  let w14 = bslice_put_u64_le_ret(b, 164464, 7306072687358731833) in
  let w15 = bslice_put_u64_le_ret(b, 164472, 3474352515203938614) in
  let w16 = bslice_put_u64_le_ret(b, 164480, 755795634449180210) in
  let w17 = bslice_put_u64_le_ret(b, 164488, 2685) in
  let w18 = bslice_put_u64_le_ret(b, 164496, 7431003592361866069) in
  let w19 = bslice_put_u64_le_ret(b, 164504, 8583972371808071027) in
  let w20 = bslice_put_u64_le_ret(b, 164512, 7164771101206868591) in
  let w21 = bslice_put_u64_le_ret(b, 164520, 8386112020498509672) in
  let w22 = bslice_put_u64_le_ret(b, 164528, 7309469113275675509) in
  let w23 = bslice_put_u64_le_ret(b, 164536, 8030040672905753699) in
  let w24 = bslice_put_u64_le_ret(b, 164544, 7307502048469869939) in
  let w25 = bslice_put_u64_le_ret(b, 164552, 8317990652099132535) in
  let w26 = bslice_put_u64_le_ret(b, 164560, 8462656716635397477) in
  let w27 = bslice_put_u64_le_ret(b, 164568, 7957705966470067045) in
  let w28 = bslice_put_u64_le_ret(b, 164576, 8315650954453921148) in
  let w29 = bslice_put_u64_le_ret(b, 164584, 7020584488965989165) in
  let w30 = bslice_put_u64_le_ret(b, 164592, 7094703426805066100) in
  let w31 = bslice_put_u64_le_ret(b, 164600, 8386105185662167405) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_3(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 164608, 7310021024155006569) in
  let w1 = bslice_put_u64_le_ret(b, 164616, 4332531532862288995) in
  let w2 = bslice_put_u64_le_ret(b, 164624, 3347427302642378098) in
  let w3 = bslice_put_u64_le_ret(b, 164632, 2323344470221747050) in
  let w4 = bslice_put_u64_le_ret(b, 164640, 7311150271012089179) in
  let w5 = bslice_put_u64_le_ret(b, 164648, 7961360787260383346) in
  let w6 = bslice_put_u64_le_ret(b, 164656, 3709414018313188449) in
  let w7 = bslice_put_u64_le_ret(b, 164664, 8031718230170738781) in
  let w8 = bslice_put_u64_le_ret(b, 164672, 8299411113103357292) in
  let w9 = bslice_put_u64_le_ret(b, 164680, 8244230683182133108) in
  let w10 = bslice_put_u64_le_ret(b, 164688, 2332153714450916197) in
  let w11 = bslice_put_u64_le_ret(b, 164696, 7809651190461705563) in
  let w12 = bslice_put_u64_le_ret(b, 164704, 7162256579379619695) in
  let w13 = bslice_put_u64_le_ret(b, 164712, 2340781492167405428) in
  let w14 = bslice_put_u64_le_ret(b, 164720, 7146479742956626286) in

  let w15 = bslice_put_u64_le_ret(b, 164728, 2334385722887663215) in
  let w16 = bslice_put_u64_le_ret(b, 164736, 3271150899650719292) in
  let w17 = bslice_put_u64_le_ret(b, 164744, 8245937412991248740) in
  let w18 = bslice_put_u64_le_ret(b, 164752, 8462656716635389561) in
  let w19 = bslice_put_u64_le_ret(b, 164760, 7957705966470067045) in
  let w20 = bslice_put_u64_le_ret(b, 164768, 3255358300220173692) in
  let w21 = bslice_put_u64_le_ret(b, 164776, 6998719601037832051) in
  let w22 = bslice_put_u64_le_ret(b, 164784, 7598805598442845301) in
  let w23 = bslice_put_u64_le_ret(b, 164792, 6566350732385871222) in
  let w24 = bslice_put_u64_le_ret(b, 164800, 8391732706658299181) in
  let w25 = bslice_put_u64_le_ret(b, 164808, 8245937480770940777) in
  let w26 = bslice_put_u64_le_ret(b, 164816, 8386658473162842213) in
  let w27 = bslice_put_u64_le_ret(b, 164824, 3255358300224057967) in
  let w28 = bslice_put_u64_le_ret(b, 164832, 2334957443097059683) in
  let w29 = bslice_put_u64_le_ret(b, 164840, 8245937412991248740) in
  let w30 = bslice_put_u64_le_ret(b, 164848, 8386105066941078905) in
  let w31 = bslice_put_u64_le_ret(b, 164856, 8103229620333409897) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_4(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 164864, 4332595287289326637) in
  let w1 = bslice_put_u64_le_ret(b, 164872, 3346848989305528680) in
  let w2 = bslice_put_u64_le_ret(b, 164880, 8389754464751219559) in
  let w3 = bslice_put_u64_le_ret(b, 164888, 7311705303949408626) in
  let w4 = bslice_put_u64_le_ret(b, 164896, 4496118972796925283) in
  let w5 = bslice_put_u64_le_ret(b, 164904, 7598822094082497312) in
  let w6 = bslice_put_u64_le_ret(b, 164912, 8390328409824390767) in
  let w7 = bslice_put_u64_le_ret(b, 164920, 8030879308269383529) in
  let w8 = bslice_put_u64_le_ret(b, 164928, 7020584586608197230) in
  let w9 = bslice_put_u64_le_ret(b, 164936, 8391446549883152756) in
  let w10 = bslice_put_u64_le_ret(b, 164944, 3276497845987585392) in
  let w11 = bslice_put_u64_le_ret(b, 164952, 7510913924148324451) in
  let w12 = bslice_put_u64_le_ret(b, 164960, 7435005814771052129) in
  let w13 = bslice_put_u64_le_ret(b, 164968, 8247338198701719155) in
  let w14 = bslice_put_u64_le_ret(b, 164976, 7162263158598418041) in
  let w15 = bslice_put_u64_le_ret(b, 164984, 2323405973951181941) in
  let w16 = bslice_put_u64_le_ret(b, 164992, 8028075837015010651) in
  let w17 = bslice_put_u64_le_ret(b, 165000, 7598822094333309806) in
  let w18 = bslice_put_u64_le_ret(b, 165008, 7957705966470000239) in
  let w19 = bslice_put_u64_le_ret(b, 165016, 8386105066941078846) in
  let w20 = bslice_put_u64_le_ret(b, 165024, 7020097460226061929) in
  let w21 = bslice_put_u64_le_ret(b, 165032, 8244170566675687796) in
  let w22 = bslice_put_u64_le_ret(b, 165040, 3345160105270000672) in
  let w23 = bslice_put_u64_le_ret(b, 165048, 8316509631407813479) in
  let w24 = bslice_put_u64_le_ret(b, 165056, 7020584586606177903) in
  let w25 = bslice_put_u64_le_ret(b, 165064, 7810774668045347188) in
  let w26 = bslice_put_u64_le_ret(b, 165072, 7578840666087191649) in
  let w27 = bslice_put_u64_le_ret(b, 165080, 7237123231217641838) in
  let w28 = bslice_put_u64_le_ret(b, 165088, 8245859416414252133) in
  let w29 = bslice_put_u64_le_ret(b, 165096, 4332531485567576621) in
  let w30 = bslice_put_u64_le_ret(b, 165104, 8245937412991248740) in
  let w31 = bslice_put_u64_le_ret(b, 165112, 8388357179213627001) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_5(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 165120, 7957705966469538153) in
  let w1 = bslice_put_u64_le_ret(b, 165128, 7598805596900171838) in
  let w2 = bslice_put_u64_le_ret(b, 165136, 8386103164103648630) in
  let w3 = bslice_put_u64_le_ret(b, 165144, 7307199442269925225) in
  let w4 = bslice_put_u64_le_ret(b, 165152, 2338615505632389987) in
  let w5 = bslice_put_u64_le_ret(b, 165160, 7434999217567788348) in
  let w6 = bslice_put_u64_le_ret(b, 165168, 8030879303957687667) in
  let w7 = bslice_put_u64_le_ret(b, 165176, 7310021024402128494) in
  let w8 = bslice_put_u64_le_ret(b, 165184, 8944217551289676899) in
  let w9 = bslice_put_u64_le_ret(b, 165192, 3271150899650719264) in
  let w10 = bslice_put_u64_le_ret(b, 165200, 4332588637589893217) in
  let w11 = bslice_put_u64_le_ret(b, 165208, 8315666280055336813) in
  let w12 = bslice_put_u64_le_ret(b, 165216, 7957705966453157677) in
  let w13 = bslice_put_u64_le_ret(b, 165224, 7598805596900171838) in
  let w14 = bslice_put_u64_le_ret(b, 165232, 8371470910320633206) in
  let w15 = bslice_put_u64_le_ret(b, 165240, 2336349433541522021) in
  let w16 = bslice_put_u64_le_ret(b, 165248, 7434999217567788348) in
  let w17 = bslice_put_u64_le_ret(b, 165256, 8030879303957687667) in
  let w18 = bslice_put_u64_le_ret(b, 165264, 7022344802110815854) in
  let w19 = bslice_put_u64_le_ret(b, 165272, 3268241406949548386) in
  let w20 = bslice_put_u64_le_ret(b, 165280, 2338042715858498349) in
  let w21 = bslice_put_u64_le_ret(b, 165288, 2340781491831529838) in
  let w22 = bslice_put_u64_le_ret(b, 165296, 7002364554880770414) in
  let w23 = bslice_put_u64_le_ret(b, 165304, 8388925610217271408) in
  let w24 = bslice_put_u64_le_ret(b, 165312, 7306087010452664431) in
  let w25 = bslice_put_u64_le_ret(b, 165320, 3274802120052125292) in
  let w26 = bslice_put_u64_le_ret(b, 165328, 7222683354908291946) in
  let w27 = bslice_put_u64_le_ret(b, 165336, 4496126665098884193) in
  let w28 = bslice_put_u64_le_ret(b, 165344, 8533317934430116640) in
  let w29 = bslice_put_u64_le_ret(b, 165352, 6729905483401949797) in
  let w30 = bslice_put_u64_le_ret(b, 165360, 8532478930838387744) in
  let w31 = bslice_put_u64_le_ret(b, 165368, 7021724729969028453) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_6(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 165376, 8029139820727334003) in
  let w1 = bslice_put_u64_le_ret(b, 165384, 8011186199159661924) in
  let w2 = bslice_put_u64_le_ret(b, 165392, 2323415882726518130) in
  let w3 = bslice_put_u64_le_ret(b, 165400, 8314034557806535740) in
  let w4 = bslice_put_u64_le_ret(b, 165408, 7954873663400984165) in
  let w5 = bslice_put_u64_le_ret(b, 165416, 8015316889157315941) in
  let w6 = bslice_put_u64_le_ret(b, 165424, 7957911619285054581) in
  let w7 = bslice_put_u64_le_ret(b, 165432, 7599592569036619367) in
  let w8 = bslice_put_u64_le_ret(b, 165440, 6566350846838731876) in
  let w9 = bslice_put_u64_le_ret(b, 165448, 8388068008348101933) in
  let w10 = bslice_put_u64_le_ret(b, 165456, 7074360459077176864) in
  let w11 = bslice_put_u64_le_ret(b, 165464, 7959390453599265633) in
  let w12 = bslice_put_u64_le_ret(b, 165472, 2972701494170755172) in
  let w13 = bslice_put_u64_le_ret(b, 165480, 7598805596900171869) in
  let w14 = bslice_put_u64_le_ret(b, 165488, 7146491811675858294) in
  let w15 = bslice_put_u64_le_ret(b, 165496, 7956012745355388264) in
  let w16 = bslice_put_u64_le_ret(b, 165504, 7810759558480797812) in
  let w17 = bslice_put_u64_le_ret(b, 165512, 7650897163801814830) in
  let w18 = bslice_put_u64_le_ret(b, 165520, 7594260980837543795) in
  let w19 = bslice_put_u64_le_ret(b, 165528, 4501755125553128818) in
  let w20 = bslice_put_u64_le_ret(b, 165536, 8386112019168582432) in
  let w21 = bslice_put_u64_le_ret(b, 165544, 7954882391399607653) in
  let w22 = bslice_put_u64_le_ret(b, 165552, 2332131668434100324) in
  let w23 = bslice_put_u64_le_ret(b, 165560, 7311146993654308988) in
  let w24 = bslice_put_u64_le_ret(b, 165568, 7307199442219721005) in
  let w25 = bslice_put_u64_le_ret(b, 165576, 3275364228125453155) in
  let w26 = bslice_put_u64_le_ret(b, 165584, 7871201954719167857) in
  let w27 = bslice_put_u64_le_ret(b, 165592, 3275074803113223279) in
  let w28 = bslice_put_u64_le_ret(b, 165600, 4498655619282989679) in
  let w29 = bslice_put_u64_le_ret(b, 165608, 8386658473162849312) in
  let w30 = bslice_put_u64_le_ret(b, 165616, 7309971254360502895) in
  let w31 = bslice_put_u64_le_ret(b, 165624, 8316510739580155249) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_7(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 165632, 7020584586606177903) in
  let w1 = bslice_put_u64_le_ret(b, 165640, 8102082577243203956) in
  let w2 = bslice_put_u64_le_ret(b, 165648, 7871201933093923117) in
  let w3 = bslice_put_u64_le_ret(b, 165656, 3275074803113223279) in
  let w4 = bslice_put_u64_le_ret(b, 165664, 4498655619282989679) in
  let w5 = bslice_put_u64_le_ret(b, 165672, 7017278321874713632) in
  let w6 = bslice_put_u64_le_ret(b, 165680, 8391116892802016627) in
  let w7 = bslice_put_u64_le_ret(b, 165688, 7957705966469084257) in
  let w8 = bslice_put_u64_le_ret(b, 165696, 8391100203546991934) in
  let w9 = bslice_put_u64_le_ret(b, 165704, 7738135659048957025) in
  let w10 = bslice_put_u64_le_ret(b, 165712, 7306371813563723365) in
  let w11 = bslice_put_u64_le_ret(b, 165720, 8030604424891801693) in
  let w12 = bslice_put_u64_le_ret(b, 165728, 7307199665335527023) in
  let w13 = bslice_put_u64_le_ret(b, 165736, 7310575256332300320) in
  let w14 = bslice_put_u64_le_ret(b, 165744, 8031153322870793261) in
  let w15 = bslice_put_u64_le_ret(b, 165752, 8299339557721962866) in
  let w16 = bslice_put_u64_le_ret(b, 165760, 8458077250879122543) in
  let w17 = bslice_put_u64_le_ret(b, 165768, 8532478930844413812) in
  let w18 = bslice_put_u64_le_ret(b, 165776, 2340781490993527909) in
  let w19 = bslice_put_u64_le_ret(b, 165784, 7002364554880770414) in
  let w20 = bslice_put_u64_le_ret(b, 165792, 7311156825132200048) in
  let w21 = bslice_put_u64_le_ret(b, 165800, 3345160105270000672) in
  let w22 = bslice_put_u64_le_ret(b, 165808, 8316509631407813479) in
  let w23 = bslice_put_u64_le_ret(b, 165816, 8386094190542351983) in
  let w24 = bslice_put_u64_le_ret(b, 165824, 4332531446978798177) in
  let w25 = bslice_put_u64_le_ret(b, 165832, 3268241407201144688) in
  let w26 = bslice_put_u64_le_ret(b, 165840, 7957695011148363309) in
  let w27 = bslice_put_u64_le_ret(b, 165848, 7290533241190966373) in
  let w28 = bslice_put_u64_le_ret(b, 165856, 7957695015494119286) in
  let w29 = bslice_put_u64_le_ret(b, 165864, 7453010364987436333) in
  let w30 = bslice_put_u64_le_ret(b, 165872, 7453010364987436320) in
  let w31 = bslice_put_u64_le_ret(b, 165880, 6566350985603803694) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_8(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 165888, 3271148666268888365) in
  let w1 = bslice_put_u64_le_ret(b, 165896, 2334111888757186914) in
  let w2 = bslice_put_u64_le_ret(b, 165904, 3268241540092621428) in
  let w3 = bslice_put_u64_le_ret(b, 165912, 8030036210248868653) in
  let w4 = bslice_put_u64_le_ret(b, 165920, 7308057365108256361) in
  let w5 = bslice_put_u64_le_ret(b, 165928, 3345723085288644718) in
  let w6 = bslice_put_u64_le_ret(b, 165936, 3268241540244271978) in
  let w7 = bslice_put_u64_le_ret(b, 165944, 7146480812504018989) in
  let w8 = bslice_put_u64_le_ret(b, 165952, 7598258805770052449) in
  let w9 = bslice_put_u64_le_ret(b, 165960, 8244230739016835446) in
  let w10 = bslice_put_u64_le_ret(b, 165968, 2332153714450916197) in
  let w11 = bslice_put_u64_le_ret(b, 165976, 7311150271012089179) in
  let w12 = bslice_put_u64_le_ret(b, 165984, 7961360787260383346) in
  let w13 = bslice_put_u64_le_ret(b, 165992, 3709414018313188449) in
  let w14 = bslice_put_u64_le_ret(b, 166000, 7598805596900171869) in
  let w15 = bslice_put_u64_le_ret(b, 166008, 7310575247905613174) in
  let w16 = bslice_put_u64_le_ret(b, 166016, 4332580916177691437) in
  let w17 = bslice_put_u64_le_ret(b, 166024, 8315666280055336813) in
  let w18 = bslice_put_u64_le_ret(b, 166032, 7957705966453157677) in
  let w19 = bslice_put_u64_le_ret(b, 166040, 8030604424891801662) in
  let w20 = bslice_put_u64_le_ret(b, 166048, 7307199665335527023) in
  let w21 = bslice_put_u64_le_ret(b, 166056, 7310575256332300320) in
  let w22 = bslice_put_u64_le_ret(b, 166064, 8031153322870793261) in
  let w23 = bslice_put_u64_le_ret(b, 166072, 8299339557721962866) in
  let w24 = bslice_put_u64_le_ret(b, 166080, 8458077250879122543) in
  let w25 = bslice_put_u64_le_ret(b, 166088, 8532478930844413812) in
  let w26 = bslice_put_u64_le_ret(b, 166096, 2340781490993527909) in
  let w27 = bslice_put_u64_le_ret(b, 166104, 8299401247563473262) in
  let w28 = bslice_put_u64_le_ret(b, 166112, 7959393455748440436) in
  let w29 = bslice_put_u64_le_ret(b, 166120, 3345160105270000672) in
  let w30 = bslice_put_u64_le_ret(b, 166128, 8316509631407813479) in
  let w31 = bslice_put_u64_le_ret(b, 166136, 7022364421053640303) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_9(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 166144, 4498655619283051892) in
  let w1 = bslice_put_u64_le_ret(b, 166152, 8386109761144175648) in
  let w2 = bslice_put_u64_le_ret(b, 166160, 8241934902248763241) in
  let w3 = bslice_put_u64_le_ret(b, 166168, 3347146965563307367) in
  let w4 = bslice_put_u64_le_ret(b, 166176, 2340781358838674282) in
  let w5 = bslice_put_u64_le_ret(b, 166184, 8299401247563473262) in
  let w6 = bslice_put_u64_le_ret(b, 166192, 7597125265117176180) in
  let w7 = bslice_put_u64_le_ret(b, 166200, 7810759558480797812) in
  let w8 = bslice_put_u64_le_ret(b, 166208, 7650897163801814830) in
  let w9 = bslice_put_u64_le_ret(b, 166216, 7594260980837543795) in
  let w10 = bslice_put_u64_le_ret(b, 166224, 3276776026908353906) in
  let w11 = bslice_put_u64_le_ret(b, 166232, 7089075250099221103) in
  let w12 = bslice_put_u64_le_ret(b, 166240, 8303612007008269153) in
  let w13 = bslice_put_u64_le_ret(b, 166248, 8030879308034892148) in
  let w14 = bslice_put_u64_le_ret(b, 166256, 8299339557721947758) in
  let w15 = bslice_put_u64_le_ret(b, 166264, 7161112829610975604) in
  let w16 = bslice_put_u64_le_ret(b, 166272, 7310032827648468331) in
  let w17 = bslice_put_u64_le_ret(b, 166280, 8386105066941078885) in
  let w18 = bslice_put_u64_le_ret(b, 166288, 8386112019172259433) in
  let w19 = bslice_put_u64_le_ret(b, 166296, 7311150271066090853) in
  let w20 = bslice_put_u64_le_ret(b, 166304, 8387223622006357024) in
  let w21 = bslice_put_u64_le_ret(b, 166312, 2323413640502275373) in
  let w22 = bslice_put_u64_le_ret(b, 166320, 3271130047602193212) in
  let w23 = bslice_put_u64_le_ret(b, 166328, 4332531476808888173) in
  let w24 = bslice_put_u64_le_ret(b, 166336, 8299401166110158707) in
  let w25 = bslice_put_u64_le_ret(b, 166344, 7222683354757492596) in
  let w26 = bslice_put_u64_le_ret(b, 166352, 7598805598124405605) in
  let w27 = bslice_put_u64_le_ret(b, 166360, 7866993993492360815) in
  let w28 = bslice_put_u64_le_ret(b, 166368, 7863398673301925985) in
  let w29 = bslice_put_u64_le_ret(b, 166376, 7651166540862091361) in
  let w30 = bslice_put_u64_le_ret(b, 166384, 3255358300223336307) in
  let w31 = bslice_put_u64_le_ret(b, 166392, 6734963271388197488) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_10(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 166400, 8247620833068800800) in
  let w1 = bslice_put_u64_le_ret(b, 166408, 7310575247905613155) in
  let w2 = bslice_put_u64_le_ret(b, 166416, 7236833163134198317) in
  let w3 = bslice_put_u64_le_ret(b, 166424, 6566350946781262880) in
  let w4 = bslice_put_u64_le_ret(b, 166432, 3271148666268888365) in
  let w5 = bslice_put_u64_le_ret(b, 166440, 2334111888757186914) in
  let w6 = bslice_put_u64_le_ret(b, 166448, 8386105461696721524) in
  let w7 = bslice_put_u64_le_ret(b, 166456, 3255358300222748265) in
  let w8 = bslice_put_u64_le_ret(b, 166464, 7234316346693023845) in
  let w9 = bslice_put_u64_le_ret(b, 166472, 8028074707559739949) in
  let w10 = bslice_put_u64_le_ret(b, 166480, 3255358300223316078) in
  let w11 = bslice_put_u64_le_ret(b, 166488, 7234316346693023845) in
  let w12 = bslice_put_u64_le_ret(b, 166496, 7506767704422118189) in
  let w13 = bslice_put_u64_le_ret(b, 166504, 7526466502114440033) in
  let w14 = bslice_put_u64_le_ret(b, 166512, 7813590516382769245) in
  let w15 = bslice_put_u64_le_ret(b, 166520, 8031173095525082486) in
  let w16 = bslice_put_u64_le_ret(b, 166528, 8963700828647026300) in
  let w17 = bslice_put_u64_le_ret(b, 166536, 7020584586608194426) in
  let w18 = bslice_put_u64_le_ret(b, 166544, 7022364357790427508) in
  let w19 = bslice_put_u64_le_ret(b, 166552, 7021788471524943220) in
  let w20 = bslice_put_u64_le_ret(b, 166560, 7306087010452661620) in
  let w21 = bslice_put_u64_le_ret(b, 166568, 3274802120052125292) in
  let w22 = bslice_put_u64_le_ret(b, 166576, 8303547265477210986) in
  let w23 = bslice_put_u64_le_ret(b, 166584, 8391100444204758383) in
  let w24 = bslice_put_u64_le_ret(b, 166592, 7306030604685242991) in
  let w25 = bslice_put_u64_le_ret(b, 166600, 8028075772577674355) in
  let w26 = bslice_put_u64_le_ret(b, 166608, 8386658473162845550) in
  let w27 = bslice_put_u64_le_ret(b, 166616, 3255358299703964271) in
  let w28 = bslice_put_u64_le_ret(b, 166624, 7017221083164144755) in
  let w29 = bslice_put_u64_le_ret(b, 166632, 8247252433343179619) in
  let w30 = bslice_put_u64_le_ret(b, 166640, 7020584586608207205) in
  let w31 = bslice_put_u64_le_ret(b, 166648, 7022364357790427508) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_11(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 166656, 7738140083767567732) in
  let w1 = bslice_put_u64_le_ret(b, 166664, 7871201933177483120) in
  let w2 = bslice_put_u64_le_ret(b, 166672, 3275074803113223279) in
  let w3 = bslice_put_u64_le_ret(b, 166680, 4498655619282989679) in
  let w4 = bslice_put_u64_le_ret(b, 166688, 8386658473162849312) in
  let w5 = bslice_put_u64_le_ret(b, 166696, 3255358299703964271) in
  let w6 = bslice_put_u64_le_ret(b, 166704, 7017221083164144755) in
  let w7 = bslice_put_u64_le_ret(b, 166712, 8247252433343179619) in
  let w8 = bslice_put_u64_le_ret(b, 166720, 7020584586608207205) in
  let w9 = bslice_put_u64_le_ret(b, 166728, 7022364357790427508) in
  let w10 = bslice_put_u64_le_ret(b, 166736, 7308908379637638516) in
  let w11 = bslice_put_u64_le_ret(b, 166744, 3345160105270000672) in
  let w12 = bslice_put_u64_le_ret(b, 166752, 8316509631407813479) in
  let w13 = bslice_put_u64_le_ret(b, 166760, 8244230802280181359) in
  let w14 = bslice_put_u64_le_ret(b, 166768, 2323427990172885861) in
  let w15 = bslice_put_u64_le_ret(b, 166776, 8227360133465335356) in
  let w16 = bslice_put_u64_le_ret(b, 166784, 3270850754266625125) in
  let w17 = bslice_put_u64_le_ret(b, 166792, 7957695010998478194) in
  let w18 = bslice_put_u64_le_ret(b, 166800, 7598805596900171838) in
  let w19 = bslice_put_u64_le_ret(b, 166808, 7310575247905613174) in
  let w20 = bslice_put_u64_le_ret(b, 166816, 2338341774247097133) in
  let w21 = bslice_put_u64_le_ret(b, 166824, 7434999217567788348) in
  let w22 = bslice_put_u64_le_ret(b, 166832, 8030879303957687667) in
  let w23 = bslice_put_u64_le_ret(b, 166840, 7022344802110815854) in
  let w24 = bslice_put_u64_le_ret(b, 166848, 3268241406949548386) in
  let w25 = bslice_put_u64_le_ret(b, 166856, 7074422140194550573) in
  let w26 = bslice_put_u64_le_ret(b, 166864, 8367798532965098337) in
  let w27 = bslice_put_u64_le_ret(b, 166872, 7935479021874537842) in
  let w28 = bslice_put_u64_le_ret(b, 166880, 8391100444522935393) in
  let w29 = bslice_put_u64_le_ret(b, 166888, 8531350895246799969) in
  let w30 = bslice_put_u64_le_ret(b, 166896, 7237123231217837417) in
  let w31 = bslice_put_u64_le_ret(b, 166904, 8245859416414252133) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_12(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 166912, 4332531485567576621) in
  let w1 = bslice_put_u64_le_ret(b, 166920, 7310293695322153316) in
  let w2 = bslice_put_u64_le_ret(b, 166928, 7310874250628046910) in
  let w3 = bslice_put_u64_le_ret(b, 166936, 4498655619283055731) in
  let w4 = bslice_put_u64_le_ret(b, 166944, 8386112019168582432) in
  let w5 = bslice_put_u64_le_ret(b, 166952, 7954882391399607653) in
  let w6 = bslice_put_u64_le_ret(b, 166960, 2332131668434100324) in
  let w7 = bslice_put_u64_le_ret(b, 166968, 7311146993654308988) in
  let w8 = bslice_put_u64_le_ret(b, 166976, 7002364546156622637) in
  let w9 = bslice_put_u64_le_ret(b, 166984, 8029139820845232240) in
  let w10 = bslice_put_u64_le_ret(b, 166992, 8011186199159661924) in
  let w11 = bslice_put_u64_le_ret(b, 167000, 2323415882726518130) in
  let w12 = bslice_put_u64_le_ret(b, 167008, 8314034557806535740) in
  let w13 = bslice_put_u64_le_ret(b, 167016, 8462656716115295845) in
  let w14 = bslice_put_u64_le_ret(b, 167024, 7957705966470067045) in
  let w15 = bslice_put_u64_le_ret(b, 167032, 7022364356849115198) in
  let w16 = bslice_put_u64_le_ret(b, 167040, 7308044090248881524) in
  let w17 = bslice_put_u64_le_ret(b, 167048, 6729896760424031342) in
  let w18 = bslice_put_u64_le_ret(b, 167056, 8532478930838387744) in
  let w19 = bslice_put_u64_le_ret(b, 167064, 3271146527375175013) in
  let w20 = bslice_put_u64_le_ret(b, 167072, 7594260981743185513) in
  let w21 = bslice_put_u64_le_ret(b, 167080, 3276776026908353906) in
  let w22 = bslice_put_u64_le_ret(b, 167088, 7089075250099221103) in
  let w23 = bslice_put_u64_le_ret(b, 167096, 8303612007008269153) in
  let w24 = bslice_put_u64_le_ret(b, 167104, 8315666249957930351) in
  let w25 = bslice_put_u64_le_ret(b, 167112, 7957705966453157677) in
  let w26 = bslice_put_u64_le_ret(b, 167120, 7021788212756160574) in
  let w27 = bslice_put_u64_le_ret(b, 167128, 6733560035629885552) in
  let w28 = bslice_put_u64_le_ret(b, 167136, 7598805596900171869) in
  let w29 = bslice_put_u64_le_ret(b, 167144, 7310027691114980726) in
  let w30 = bslice_put_u64_le_ret(b, 167152, 7943259527131851053) in
  let w31 = bslice_put_u64_le_ret(b, 167160, 7594244785455068257) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_13(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 167168, 4501755125553128818) in
  let w1 = bslice_put_u64_le_ret(b, 167176, 7522819410548829472) in
  let w2 = bslice_put_u64_le_ret(b, 167184, 7020584586609718127) in
  let w3 = bslice_put_u64_le_ret(b, 167192, 8031170674321418612) in
  let w4 = bslice_put_u64_le_ret(b, 167200, 7021788471524943218) in
  let w5 = bslice_put_u64_le_ret(b, 167208, 8247620833319609716) in
  let w6 = bslice_put_u64_le_ret(b, 167216, 7310027691114980707) in
  let w7 = bslice_put_u64_le_ret(b, 167224, 7598825350591422526) in
  let w8 = bslice_put_u64_le_ret(b, 167232, 7218547202534433134) in
  let w9 = bslice_put_u64_le_ret(b, 167240, 8751179571608777321) in
  let w10 = bslice_put_u64_le_ret(b, 167248, 7598805596900171838) in
  let w11 = bslice_put_u64_le_ret(b, 167256, 7310027691114980726) in
  let w12 = bslice_put_u64_le_ret(b, 167264, 2338619929466004781) in
  let w13 = bslice_put_u64_le_ret(b, 167272, 8314034557806535740) in
  let w14 = bslice_put_u64_le_ret(b, 167280, 7599372963063807589) in
  let w15 = bslice_put_u64_le_ret(b, 167288, 2340781491982657907) in
  let w16 = bslice_put_u64_le_ret(b, 167296, 8299401247563473262) in
  let w17 = bslice_put_u64_le_ret(b, 167304, 8104338775103139700) in
  let w18 = bslice_put_u64_le_ret(b, 167312, 8386094190545891951) in
  let w19 = bslice_put_u64_le_ret(b, 167320, 3251667536409879137) in
  let w20 = bslice_put_u64_le_ret(b, 167328, 8315171538461486381) in
  let w21 = bslice_put_u64_le_ret(b, 167336, 7305808869231647520) in
  let w22 = bslice_put_u64_le_ret(b, 167344, 8531350804835297070) in
  let w23 = bslice_put_u64_le_ret(b, 167352, 7087294097285280617) in
  let w24 = bslice_put_u64_le_ret(b, 167360, 7599372962296591201) in
  let w25 = bslice_put_u64_le_ret(b, 167368, 2332122837913921907) in
  let w26 = bslice_put_u64_le_ret(b, 167376, 8029123382512611112) in
  let w27 = bslice_put_u64_le_ret(b, 167384, 8240215623199389028) in
  let w28 = bslice_put_u64_le_ret(b, 167392, 6732440991664010853) in
  let w29 = bslice_put_u64_le_ret(b, 167400, 7598805596900171817) in
  let w30 = bslice_put_u64_le_ret(b, 167408, 7310027691114980726) in
  let w31 = bslice_put_u64_le_ret(b, 167416, 4332589785218839341) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_14(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 167424, 7310293695322153316) in
  let w1 = bslice_put_u64_le_ret(b, 167432, 7598805596900171838) in
  let w2 = bslice_put_u64_le_ret(b, 167440, 7310027691114980726) in
  let w3 = bslice_put_u64_le_ret(b, 167448, 7306916064555987757) in
  let w4 = bslice_put_u64_le_ret(b, 167456, 8386658473162849312) in
  let w5 = bslice_put_u64_le_ret(b, 167464, 7935479021355758191) in
  let w6 = bslice_put_u64_le_ret(b, 167472, 8391100444522935393) in
  let w7 = bslice_put_u64_le_ret(b, 167480, 8101253776463458927) in
  let w8 = bslice_put_u64_le_ret(b, 167488, 8244230802283717473) in
  let w9 = bslice_put_u64_le_ret(b, 167496, 2323427990172885861) in
  let w10 = bslice_put_u64_le_ret(b, 167504, 7311146993654308988) in
  let w11 = bslice_put_u64_le_ret(b, 167512, 8462108926932052269) in
  let w12 = bslice_put_u64_le_ret(b, 167520, 2323421344766976882) in
  let w13 = bslice_put_u64_le_ret(b, 167528, 7525622121321278811) in
  let w14 = bslice_put_u64_le_ret(b, 167536, 7598805596900171869) in
  let w15 = bslice_put_u64_le_ret(b, 167544, 7598824251062052214) in
  let w16 = bslice_put_u64_le_ret(b, 167552, 4332574392054933862) in
  let w17 = bslice_put_u64_le_ret(b, 167560, 7434991512631734131) in
  let w18 = bslice_put_u64_le_ret(b, 167568, 7164793139148897907) in
  let w19 = bslice_put_u64_le_ret(b, 167576, 2340781358838671732) in
  let w20 = bslice_put_u64_le_ret(b, 167584, 7146479742956626286) in
  let w21 = bslice_put_u64_le_ret(b, 167592, 7017568532950184549) in
  let w22 = bslice_put_u64_le_ret(b, 167600, 7738140083767567732) in
  let w23 = bslice_put_u64_le_ret(b, 167608, 7305808869231639584) in
  let w24 = bslice_put_u64_le_ret(b, 167616, 8459515059246425902) in
  let w25 = bslice_put_u64_le_ret(b, 167624, 2323415882559415150) in
  let w26 = bslice_put_u64_le_ret(b, 167632, 7594873770463290172) in
  let w27 = bslice_put_u64_le_ret(b, 167640, 8030879308034892131) in
  let w28 = bslice_put_u64_le_ret(b, 167648, 7309954818001354350) in
  let w29 = bslice_put_u64_le_ret(b, 167656, 7957695015159100774) in
  let w30 = bslice_put_u64_le_ret(b, 167664, 2336353831738501933) in
  let w31 = bslice_put_u64_le_ret(b, 167672, 3275075138255810408) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_15(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 167680, 2340781491966140791) in
  let w1 = bslice_put_u64_le_ret(b, 167688, 8227343653525545326) in
  let w2 = bslice_put_u64_le_ret(b, 167696, 3273676477859720293) in
  let w3 = bslice_put_u64_le_ret(b, 167704, 7163369285420737891) in
  let w4 = bslice_put_u64_le_ret(b, 167712, 7162245557575316577) in
  let w5 = bslice_put_u64_le_ret(b, 167720, 8245922028364505195) in
  let w6 = bslice_put_u64_le_ret(b, 167728, 7006510572877852261) in
  let w7 = bslice_put_u64_le_ret(b, 167736, 4500053901858665574) in
  let w8 = bslice_put_u64_le_ret(b, 167744, 7308326720894024736) in
  let w9 = bslice_put_u64_le_ret(b, 167752, 6566316900743342638) in
  let w10 = bslice_put_u64_le_ret(b, 167760, 7022366801626541357) in
  let w11 = bslice_put_u64_le_ret(b, 167768, 8243112535842056564) in
  let w12 = bslice_put_u64_le_ret(b, 167776, 8391173023732622702) in
  let w13 = bslice_put_u64_le_ret(b, 167784, 7886754536947410812) in
  let w14 = bslice_put_u64_le_ret(b, 167792, 7598805596900171869) in
  let w15 = bslice_put_u64_le_ret(b, 167800, 7165919078634055030) in
  let w16 = bslice_put_u64_le_ret(b, 167808, 4332594118975171941) in
  let w17 = bslice_put_u64_le_ret(b, 167816, 7434991512631734131) in
  let w18 = bslice_put_u64_le_ret(b, 167824, 7381244141174275699) in
  let w19 = bslice_put_u64_le_ret(b, 167832, 7957705966469082217) in
  let w20 = bslice_put_u64_le_ret(b, 167840, 7598805596900171869) in
  let w21 = bslice_put_u64_le_ret(b, 167848, 7165919078634055030) in
  let w22 = bslice_put_u64_le_ret(b, 167856, 8390891584407285093) in
  let w23 = bslice_put_u64_le_ret(b, 167864, 7596553751166204960) in
  let w24 = bslice_put_u64_le_ret(b, 167872, 2323421344766911866) in
  let w25 = bslice_put_u64_le_ret(b, 167880, 7308332183992823899) in
  let w26 = bslice_put_u64_le_ret(b, 167888, 8944251588855425582) in
  let w27 = bslice_put_u64_le_ret(b, 167896, 3271150899650719264) in
  let w28 = bslice_put_u64_le_ret(b, 167904, 8299401166110158707) in
  let w29 = bslice_put_u64_le_ret(b, 167912, 7799144287416117623) in
  let w30 = bslice_put_u64_le_ret(b, 167920, 7234322969649046383) in
  let w31 = bslice_put_u64_le_ret(b, 167928, 8458670634316293934) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_16(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 167936, 8246140895806976626) in
  let w1 = bslice_put_u64_le_ret(b, 167944, 8316510675038463599) in
  let w2 = bslice_put_u64_le_ret(b, 167952, 8675461461717184111) in
  let w3 = bslice_put_u64_le_ret(b, 167960, 7811887657498193268) in
  let w4 = bslice_put_u64_le_ret(b, 167968, 2323415882726518373) in
  let w5 = bslice_put_u64_le_ret(b, 167976, 7311146993654308988) in
  let w6 = bslice_put_u64_le_ret(b, 167984, 3271130047602193197) in
  let w7 = bslice_put_u64_le_ret(b, 167992, 8386103224169493108) in
  let w8 = bslice_put_u64_le_ret(b, 168000, 8462108926931791721) in
  let w9 = bslice_put_u64_le_ret(b, 168008, 2323421344766976882) in
  let w10 = bslice_put_u64_le_ret(b, 168016, 7308332183992823868) in
  let w11 = bslice_put_u64_le_ret(b, 168024, 6566316900743342638) in
  let w12 = bslice_put_u64_le_ret(b, 168032, 7310308045059482994) in
  let w13 = bslice_put_u64_le_ret(b, 168040, 8944251588855425582) in
  let w14 = bslice_put_u64_le_ret(b, 168048, 3271150899650719264) in
  let w15 = bslice_put_u64_le_ret(b, 168056, 7722940413806735219) in
  let w16 = bslice_put_u64_le_ret(b, 168064, 7306919307206160238) in
  let w17 = bslice_put_u64_le_ret(b, 168072, 8315181416903236384) in
  let w18 = bslice_put_u64_le_ret(b, 168080, 2332141607004548724) in
  let w19 = bslice_put_u64_le_ret(b, 168088, 7311146993654308988) in
  let w20 = bslice_put_u64_le_ret(b, 168096, 2338042638581985837) in
  let w21 = bslice_put_u64_le_ret(b, 168104, 7881706611452047420) in
  let w22 = bslice_put_u64_le_ret(b, 168112, 8944217503994964526) in
  let w23 = bslice_put_u64_le_ret(b, 168120, 3271150899650719264) in
  let w24 = bslice_put_u64_le_ret(b, 168128, 7809632533397203056) in
  let w25 = bslice_put_u64_le_ret(b, 168136, 8083231682563498541) in
  let w26 = bslice_put_u64_le_ret(b, 168144, 7237123231217246572) in
  let w27 = bslice_put_u64_le_ret(b, 168152, 8245859416414252133) in
  let w28 = bslice_put_u64_le_ret(b, 168160, 4332531485567576621) in
  let w29 = bslice_put_u64_le_ret(b, 168168, 3347427302642378098) in
  let w30 = bslice_put_u64_le_ret(b, 168176, 2340781358838674282) in
  let w31 = bslice_put_u64_le_ret(b, 168184, 8083228465449689454) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_17(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 168192, 3273098108790339944) in
  let w1 = bslice_put_u64_le_ret(b, 168200, 7521905729007280482) in
  let w2 = bslice_put_u64_le_ret(b, 168208, 7237123231217050469) in
  let w3 = bslice_put_u64_le_ret(b, 168216, 8245859416414252133) in
  let w4 = bslice_put_u64_le_ret(b, 168224, 4332531485567576621) in
  let w5 = bslice_put_u64_le_ret(b, 168232, 3347427302642378098) in
  let w6 = bslice_put_u64_le_ret(b, 168240, 2340781358838674282) in
  let w7 = bslice_put_u64_le_ret(b, 168248, 8083228465449689454) in
  let w8 = bslice_put_u64_le_ret(b, 168256, 3273098108790339944) in
  let w9 = bslice_put_u64_le_ret(b, 168264, 8462876576151003490) in
  let w10 = bslice_put_u64_le_ret(b, 168272, 7810759558480797806) in
  let w11 = bslice_put_u64_le_ret(b, 168280, 7650897163801814830) in
  let w12 = bslice_put_u64_le_ret(b, 168288, 7309971254359781235) in
  let w13 = bslice_put_u64_le_ret(b, 168296, 8316510739580155249) in
  let w14 = bslice_put_u64_le_ret(b, 168304, 7020584586606177903) in
  let w15 = bslice_put_u64_le_ret(b, 168312, 8748365616445286772) in
  let w16 = bslice_put_u64_le_ret(b, 168320, 8244170536392026483) in
  let w17 = bslice_put_u64_le_ret(b, 168328, 3345160105270000672) in
  let w18 = bslice_put_u64_le_ret(b, 168336, 8316509631407813479) in
  let w19 = bslice_put_u64_le_ret(b, 168344, 7866993993492360815) in
  let w20 = bslice_put_u64_le_ret(b, 168352, 7020303100123508069) in
  let w21 = bslice_put_u64_le_ret(b, 168360, 2332141607004548720) in
  let w22 = bslice_put_u64_le_ret(b, 168368, 7311146993654308988) in
  let w23 = bslice_put_u64_le_ret(b, 168376, 7017568589052407853) in
  let w24 = bslice_put_u64_le_ret(b, 168384, 7810759558480797804) in
  let w25 = bslice_put_u64_le_ret(b, 168392, 7650897163801814830) in
  let w26 = bslice_put_u64_le_ret(b, 168400, 3255358299703242611) in
  let w27 = bslice_put_u64_le_ret(b, 168408, 7308895159548338530) in
  let w28 = bslice_put_u64_le_ret(b, 168416, 8241996530448015453) in
  let w29 = bslice_put_u64_le_ret(b, 168424, 7454127484640191847) in
  let w30 = bslice_put_u64_le_ret(b, 168432, 7866993993494393957) in
  let w31 = bslice_put_u64_le_ret(b, 168440, 7020303100123508069) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_18(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 168448, 2332141607004548720) in
  let w1 = bslice_put_u64_le_ret(b, 168456, 7311146993654308988) in
  let w2 = bslice_put_u64_le_ret(b, 168464, 7017568589052407853) in
  let w3 = bslice_put_u64_le_ret(b, 168472, 4332590837686152556) in
  let w4 = bslice_put_u64_le_ret(b, 168480, 8315666280055336813) in
  let w5 = bslice_put_u64_le_ret(b, 168488, 7957705966453157677) in
  let w6 = bslice_put_u64_le_ret(b, 168496, 7074723325057703998) in
  let w7 = bslice_put_u64_le_ret(b, 168504, 7074360459075153513) in
  let w8 = bslice_put_u64_le_ret(b, 168512, 6729906617244283745) in
  let w9 = bslice_put_u64_le_ret(b, 168520, 7454127484853639968) in
  let w10 = bslice_put_u64_le_ret(b, 168528, 7306934683317597285) in
  let w11 = bslice_put_u64_le_ret(b, 168536, 7308547443117809012) in
  let w12 = bslice_put_u64_le_ret(b, 168544, 8097873591232786285) in
  let w13 = bslice_put_u64_le_ret(b, 168552, 8944251588855425582) in
  let w14 = bslice_put_u64_le_ret(b, 168560, 3271150899650719264) in
  let w15 = bslice_put_u64_le_ret(b, 168568, 7809632533397203056) in
  let w16 = bslice_put_u64_le_ret(b, 168576, 4332580916177691437) in
  let w17 = bslice_put_u64_le_ret(b, 168584, 8315666280055336813) in
  let w18 = bslice_put_u64_le_ret(b, 168592, 7957705966453157677) in
  let w19 = bslice_put_u64_le_ret(b, 168600, 7074723325057703998) in
  let w20 = bslice_put_u64_le_ret(b, 168608, 8371397151757856361) in
  let w21 = bslice_put_u64_le_ret(b, 168616, 7022273403267019361) in
  let w22 = bslice_put_u64_le_ret(b, 168624, 3268241540344276850) in
  let w23 = bslice_put_u64_le_ret(b, 168632, 2340027304297983277) in
  let w24 = bslice_put_u64_le_ret(b, 168640, 7957705966469800301) in
  let w25 = bslice_put_u64_le_ret(b, 168648, 7598805596900171869) in
  let w26 = bslice_put_u64_le_ret(b, 168656, 7598550485769741686) in
  let w27 = bslice_put_u64_le_ret(b, 168664, 2336934389900665187) in
  let w28 = bslice_put_u64_le_ret(b, 168672, 7434999217567788348) in
  let w29 = bslice_put_u64_le_ret(b, 168680, 8030879303957687667) in
  let w30 = bslice_put_u64_le_ret(b, 168688, 8462656716115295854) in
  let w31 = bslice_put_u64_le_ret(b, 168696, 7957705966470067045) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_19(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 168704, 7882826763583823934) in
  let w1 = bslice_put_u64_le_ret(b, 168712, 3346281644460438127) in
  let w2 = bslice_put_u64_le_ret(b, 168720, 2340781491982660458) in
  let w3 = bslice_put_u64_le_ret(b, 168728, 7867055683335905646) in
  let w4 = bslice_put_u64_le_ret(b, 168736, 4332574366419673953) in
  let w5 = bslice_put_u64_le_ret(b, 168744, 7434991512631734131) in
  let w6 = bslice_put_u64_le_ret(b, 168752, 7164793139148897907) in
  let w7 = bslice_put_u64_le_ret(b, 168760, 3268241407100283252) in
  let w8 = bslice_put_u64_le_ret(b, 168768, 2338605601487156269) in
  let w9 = bslice_put_u64_le_ret(b, 168776, 8299347096443959416) in
  let w10 = bslice_put_u64_le_ret(b, 168784, 8533602631962489721) in
  let w11 = bslice_put_u64_le_ret(b, 168792, 7092454079664581943) in
  let w12 = bslice_put_u64_le_ret(b, 168800, 8030604424891801693) in
  let w13 = bslice_put_u64_le_ret(b, 168808, 7307199665335527023) in
  let w14 = bslice_put_u64_le_ret(b, 168816, 7310575256332300320) in
  let w15 = bslice_put_u64_le_ret(b, 168824, 8031153322870793261) in
  let w16 = bslice_put_u64_le_ret(b, 168832, 7020584586608212338) in
  let w17 = bslice_put_u64_le_ret(b, 168840, 7596839392094087540) in
  let w18 = bslice_put_u64_le_ret(b, 168848, 2333547907962383732) in
  let w19 = bslice_put_u64_le_ret(b, 168856, 3343187641640121148) in
  let w20 = bslice_put_u64_le_ret(b, 168864, 7959380324872254311) in
  let w21 = bslice_put_u64_le_ret(b, 168872, 6566316900742689891) in
  let w22 = bslice_put_u64_le_ret(b, 168880, 3271424703783251245) in
  let w23 = bslice_put_u64_le_ret(b, 168888, 8246126537630507363) in
  let w24 = bslice_put_u64_le_ret(b, 168896, 7594244785420990057) in
  let w25 = bslice_put_u64_le_ret(b, 168904, 6735540540728894834) in
  let w26 = bslice_put_u64_le_ret(b, 168912, 8532478930838387744) in
  let w27 = bslice_put_u64_le_ret(b, 168920, 8659705654659067237) in
  let w28 = bslice_put_u64_le_ret(b, 168928, 8247620833319597624) in
  let w29 = bslice_put_u64_le_ret(b, 168936, 4332531506903672163) in
  let w30 = bslice_put_u64_le_ret(b, 168944, 7957695015192261990) in
  let w31 = bslice_put_u64_le_ret(b, 168952, 8030604424891801662) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_20(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 168960, 7307199665335527023) in
  let w1 = bslice_put_u64_le_ret(b, 168968, 7310575256332300320) in
  let w2 = bslice_put_u64_le_ret(b, 168976, 8031153322870793261) in
  let w3 = bslice_put_u64_le_ret(b, 168984, 7020584586608212338) in
  let w4 = bslice_put_u64_le_ret(b, 168992, 7161124924239014260) in
  let w5 = bslice_put_u64_le_ret(b, 169000, 7450486697855183208) in
  let w6 = bslice_put_u64_le_ret(b, 169008, 7162245557575905129) in
  let w7 = bslice_put_u64_le_ret(b, 169016, 7165919078635020395) in
  let w8 = bslice_put_u64_le_ret(b, 169024, 7366798543067491941) in
  let w9 = bslice_put_u64_le_ret(b, 169032, 4498655576504626805) in
  let w10 = bslice_put_u64_le_ret(b, 169040, 7593683011970939936) in
  let w11 = bslice_put_u64_le_ret(b, 169048, 8386105066941070958) in
  let w12 = bslice_put_u64_le_ret(b, 169056, 7521962924179813993) in
  let w13 = bslice_put_u64_le_ret(b, 169064, 7162245557575315049) in
  let w14 = bslice_put_u64_le_ret(b, 169072, 7165919078635020395) in
  let w15 = bslice_put_u64_le_ret(b, 169080, 7366798543067491941) in
  let w16 = bslice_put_u64_le_ret(b, 169088, 4498655576504626805) in
  let w17 = bslice_put_u64_le_ret(b, 169096, 7593683011970939936) in
  let w18 = bslice_put_u64_le_ret(b, 169104, 3926068170793696878) in
  let w19 = bslice_put_u64_le_ret(b, 169112, 7955443210424172084) in
  let w20 = bslice_put_u64_le_ret(b, 169120, 7451613976715879525) in
  let w21 = bslice_put_u64_le_ret(b, 169128, 3255358299702584686) in
  let w22 = bslice_put_u64_le_ret(b, 169136, 8656046462682161524) in
  let w23 = bslice_put_u64_le_ret(b, 169144, 8751388203184764472) in
  let w24 = bslice_put_u64_le_ret(b, 169152, 3996502057367139955) in
  let w25 = bslice_put_u64_le_ret(b, 169160, 6729061144275987821) in
  let w26 = bslice_put_u64_le_ret(b, 169168, 8029762486744734496) in
  let w27 = bslice_put_u64_le_ret(b, 169176, 2334386757906410854) in
  let w28 = bslice_put_u64_le_ret(b, 169184, 3271148666301805168) in
  let w29 = bslice_put_u64_le_ret(b, 169192, 8245937412991248740) in
  let w30 = bslice_put_u64_le_ret(b, 169200, 8386105066941078905) in
  let w31 = bslice_put_u64_le_ret(b, 169208, 8461816663214749289) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_21(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 169216, 7165919078635020408) in
  let w1 = bslice_put_u64_le_ret(b, 169224, 7366798543067491941) in
  let w2 = bslice_put_u64_le_ret(b, 169232, 4498655576504626805) in
  let w3 = bslice_put_u64_le_ret(b, 169240, 8391722768137534496) in
  let w4 = bslice_put_u64_le_ret(b, 169248, 3268241406949089889) in
  let w5 = bslice_put_u64_le_ret(b, 169256, 7310575213483354413) in
  let w6 = bslice_put_u64_le_ret(b, 169264, 8030604424891801693) in
  let w7 = bslice_put_u64_le_ret(b, 169272, 7307199665335527023) in
  let w8 = bslice_put_u64_le_ret(b, 169280, 7310575256332300320) in
  let w9 = bslice_put_u64_le_ret(b, 169288, 8031153322870793261) in
  let w10 = bslice_put_u64_le_ret(b, 169296, 7020584586608212338) in
  let w11 = bslice_put_u64_le_ret(b, 169304, 7956009158958279028) in
  let w12 = bslice_put_u64_le_ret(b, 169312, 7738140083767572597) in
  let w13 = bslice_put_u64_le_ret(b, 169320, 7305808869231639584) in
  let w14 = bslice_put_u64_le_ret(b, 169328, 8459515059246425902) in
  let w15 = bslice_put_u64_le_ret(b, 169336, 2323415882559415150) in
  let w16 = bslice_put_u64_le_ret(b, 169344, 7022366788742047036) in
  let w17 = bslice_put_u64_le_ret(b, 169352, 3255358299702652002) in
  let w18 = bslice_put_u64_le_ret(b, 169360, 6729913179954967401) in
  let w19 = bslice_put_u64_le_ret(b, 169368, 8029762486744734496) in
  let w20 = bslice_put_u64_le_ret(b, 169376, 2334386757906410854) in
  let w21 = bslice_put_u64_le_ret(b, 169384, 3271148666301805168) in
  let w22 = bslice_put_u64_le_ret(b, 169392, 8245937412991248740) in
  let w23 = bslice_put_u64_le_ret(b, 169400, 8386105066941078905) in
  let w24 = bslice_put_u64_le_ret(b, 169408, 7813856834420569705) in
  let w25 = bslice_put_u64_le_ret(b, 169416, 4332590859027315055) in
  let w26 = bslice_put_u64_le_ret(b, 169424, 8245937412991248740) in
  let w27 = bslice_put_u64_le_ret(b, 169432, 8319681730187378297) in
  let w28 = bslice_put_u64_le_ret(b, 169440, 2323415882726518388) in
  let w29 = bslice_put_u64_le_ret(b, 169448, 8967640425736467260) in
  let w30 = bslice_put_u64_le_ret(b, 169456, 7161141683166734435) in
  let w31 = bslice_put_u64_le_ret(b, 169464, 8249580167961667956) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_ext_pool_22(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 169472, 8249594397540180837) in
  let w1 = bslice_put_u64_le_ret(b, 169480, 7795012310152471397) in
  let w2 = bslice_put_u64_le_ret(b, 169488, 4498662212364432225) in
  let w3 = bslice_put_u64_le_ret(b, 169496, 8315181416903236384) in
  let w4 = bslice_put_u64_le_ret(b, 169504, 2332141607004548724) in
  let w5 = bslice_put_u64_le_ret(b, 169512, 7311146993654308988) in
  let w6 = bslice_put_u64_le_ret(b, 169520, 8299422134072601645) in
  let w7 = bslice_put_u64_le_ret(b, 169528, 8462108926931789673) in
  let w8 = bslice_put_u64_le_ret(b, 169536, 2323421344766976882) in
  let w9 = bslice_put_u64_le_ret(b, 169544, 8028075781168391740) in
  let w10 = bslice_put_u64_le_ret(b, 169552, 7162263158598418030) in
  let w11 = bslice_put_u64_le_ret(b, 169560, 2323405973951181941) in
  let w12 = bslice_put_u64_le_ret(b, 169568, 7453010356247032636) in
  let w13 = bslice_put_u64_le_ret(b, 169576, 4332531485567576622) in
  let w14 = bslice_put_u64_le_ret(b, 169584, 7309464706571726437) in
  let w15 = bslice_put_u64_le_ret(b, 169592, 8944217503994964526) in
  let w16 = bslice_put_u64_le_ret(b, 169600, 3271150899650719264) in
  let w17 = bslice_put_u64_le_ret(b, 169608, 7598466991693654380) in
  let w18 = bslice_put_u64_le_ret(b, 169616, 3271146553143815783) in
  let w19 = bslice_put_u64_le_ret(b, 169624, 8303547458565531747) in
  let w20 = bslice_put_u64_le_ret(b, 169632, 8315666249957930351) in
  let w21 = bslice_put_u64_le_ret(b, 169640, 8386668381599440958) in
  let w22 = bslice_put_u64_le_ret(b, 169648, 8675406366383173481) in
  let w23 = bslice_put_u64_le_ret(b, 169656, 7308324466020672357) in
  let w24 = bslice_put_u64_le_ret(b, 169664, 7810779345260912702) in
  let w25 = bslice_put_u64_le_ret(b, 169672, 7957705966469083247) in
  let w26 = bslice_put_u64_le_ret(b, 169680, 8391179665158185022) in
  let w27 = bslice_put_u64_le_ret(b, 169688, 8944217503994964526) in
  let w28 = bslice_put_u64_le_ret(b, 169696, 3271150899650719264) in
  let w29 = bslice_put_u64_le_ret(b, 169704, 8243326163337767276) in
  let w30 = bslice_put_u64_le_ret(b, 169712, 4332573266841726575) in
  let w31 = bslice_put_u64_le_ret(b, 169720, 7089075335985461349) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_23(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 169728, 7866993993492358508) in
  let w1 = bslice_put_u64_le_ret(b, 169736, 3255394880711910511) in
  let w2 = bslice_put_u64_le_ret(b, 169744, 8243113893085146979) in
  let w3 = bslice_put_u64_le_ret(b, 169752, 8243121559580781948) in
  let w4 = bslice_put_u64_le_ret(b, 169760, 7450486696916575606) in
  let w5 = bslice_put_u64_le_ret(b, 169768, 7959317589831610217) in
  let w6 = bslice_put_u64_le_ret(b, 169776, 3255394876298716777) in
  let w7 = bslice_put_u64_le_ret(b, 169784, 6729625107925135203) in
  let w8 = bslice_put_u64_le_ret(b, 169792, 7813590774077807392) in
  let w9 = bslice_put_u64_le_ret(b, 169800, 7935479021874541665) in
  let w10 = bslice_put_u64_le_ret(b, 169808, 7596496585268753505) in
  let w11 = bslice_put_u64_le_ret(b, 169816, 7957704849762055534) in
  let w12 = bslice_put_u64_le_ret(b, 169824, 7307199442018264436) in
  let w13 = bslice_put_u64_le_ret(b, 169832, 7162263158598429539) in
  let w14 = bslice_put_u64_le_ret(b, 169840, 2323405973951181941) in
  let w15 = bslice_put_u64_le_ret(b, 169848, 7815263158107188571) in
  let w16 = bslice_put_u64_le_ret(b, 169856, 8101253776459791461) in
  let w17 = bslice_put_u64_le_ret(b, 169864, 8011109324680424553) in
  let w18 = bslice_put_u64_le_ret(b, 169872, 3277606188218676066) in
  let w19 = bslice_put_u64_le_ret(b, 169880, 8966226406638187053) in
  let w20 = bslice_put_u64_le_ret(b, 169888, 7307484473396112685) in
  let w21 = bslice_put_u64_le_ret(b, 169896, 7885080994346007652) in
  let w22 = bslice_put_u64_le_ret(b, 169904, 3255358300222680673) in
  let w23 = bslice_put_u64_le_ret(b, 169912, 6729913179954967401) in
  let w24 = bslice_put_u64_le_ret(b, 169920, 8532478930838387744) in
  let w25 = bslice_put_u64_le_ret(b, 169928, 7023202482069581157) in
  let w26 = bslice_put_u64_le_ret(b, 169936, 8247620833319609714) in
  let w27 = bslice_put_u64_le_ret(b, 169944, 4332531506903672163) in
  let w28 = bslice_put_u64_le_ret(b, 169952, 7598805550980558441) in
  let w29 = bslice_put_u64_le_ret(b, 169960, 7957705966470000239) in
  let w30 = bslice_put_u64_le_ret(b, 169968, 7306916042976796734) in
  let w31 = bslice_put_u64_le_ret(b, 169976, 3268241407099888174) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_24(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 169984, 8675390235374613549) in
  let w1 = bslice_put_u64_le_ret(b, 169992, 8083166775608177769) in
  let w2 = bslice_put_u64_le_ret(b, 170000, 7161113929139056498) in
  let w3 = bslice_put_u64_le_ret(b, 170008, 7022916609159226728) in
  let w4 = bslice_put_u64_le_ret(b, 170016, 7162256579380471156) in
  let w5 = bslice_put_u64_le_ret(b, 170024, 2340781492167405428) in
  let w6 = bslice_put_u64_le_ret(b, 170032, 7362652525070410094) in
  let w7 = bslice_put_u64_le_ret(b, 170040, 3271146467295588969) in
  let w8 = bslice_put_u64_le_ret(b, 170048, 8303547458565531747) in
  let w9 = bslice_put_u64_le_ret(b, 170056, 8315666249957930351) in
  let w10 = bslice_put_u64_le_ret(b, 170064, 7165075748753776702) in
  let w11 = bslice_put_u64_le_ret(b, 170072, 7651179735101830241) in
  let w12 = bslice_put_u64_le_ret(b, 170080, 7883898731872808819) in
  let w13 = bslice_put_u64_le_ret(b, 170088, 4498648948195813217) in
  let w14 = bslice_put_u64_le_ret(b, 170096, 7306643368257076256) in
  let w15 = bslice_put_u64_le_ret(b, 170104, 4498655619283055731) in
  let w16 = bslice_put_u64_le_ret(b, 170112, 8029762486744734496) in
  let w17 = bslice_put_u64_le_ret(b, 170120, 2334386757906410854) in
  let w18 = bslice_put_u64_le_ret(b, 170128, 3271148666301805168) in
  let w19 = bslice_put_u64_le_ret(b, 170136, 8245937412991248740) in
  let w20 = bslice_put_u64_le_ret(b, 170144, 8386105066941078905) in
  let w21 = bslice_put_u64_le_ret(b, 170152, 8388356062275008105) in
  let w22 = bslice_put_u64_le_ret(b, 170160, 8462108926932118061) in
  let w23 = bslice_put_u64_le_ret(b, 170168, 2323421344766976882) in
  let w24 = bslice_put_u64_le_ret(b, 170176, 7435005814704992091) in
  let w25 = bslice_put_u64_le_ret(b, 170184, 8944251312882458739) in
  let w26 = bslice_put_u64_le_ret(b, 170192, 3271150899650719264) in
  let w27 = bslice_put_u64_le_ret(b, 170200, 7024042487479300207) in
  let w28 = bslice_put_u64_le_ret(b, 170208, 8030828670521141620) in
  let w29 = bslice_put_u64_le_ret(b, 170216, 4500053901640430197) in
  let w30 = bslice_put_u64_le_ret(b, 170224, 3346848972394158880) in
  let w31 = bslice_put_u64_le_ret(b, 170232, 2332070957925036903) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_25(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 170240, 7311146993654308988) in
  let w1 = bslice_put_u64_le_ret(b, 170248, 7578831822581687085) in
  let w2 = bslice_put_u64_le_ret(b, 170256, 8243680180224925810) in
  let w3 = bslice_put_u64_le_ret(b, 170264, 4498655619283053921) in
  let w4 = bslice_put_u64_le_ret(b, 170272, 8029762486744734496) in
  let w5 = bslice_put_u64_le_ret(b, 170280, 2334386757906410854) in
  let w6 = bslice_put_u64_le_ret(b, 170288, 3271148666301805168) in
  let w7 = bslice_put_u64_le_ret(b, 170296, 8245937412991248740) in
  let w8 = bslice_put_u64_le_ret(b, 170304, 8030812233357352313) in
  let w9 = bslice_put_u64_le_ret(b, 170312, 8391720272660887148) in
  let w10 = bslice_put_u64_le_ret(b, 170320, 7311146993654332527) in
  let w11 = bslice_put_u64_le_ret(b, 170328, 7935479021871266428) in
  let w12 = bslice_put_u64_le_ret(b, 170336, 7521905716440429665) in
  let w13 = bslice_put_u64_le_ret(b, 170344, 8462108926931592037) in
  let w14 = bslice_put_u64_le_ret(b, 170352, 2323421344766976882) in
  let w15 = bslice_put_u64_le_ret(b, 170360, 7381240851582496091) in
  let w16 = bslice_put_u64_le_ret(b, 170368, 8079569230521000749) in
  let w17 = bslice_put_u64_le_ret(b, 170376, 7218537328270535026) in
  let w18 = bslice_put_u64_le_ret(b, 170384, 8751179571608777321) in
  let w19 = bslice_put_u64_le_ret(b, 170392, 7813590516382769245) in
  let w20 = bslice_put_u64_le_ret(b, 170400, 8031173095525082486) in
  let w21 = bslice_put_u64_le_ret(b, 170408, 8963700828647026300) in
  let w22 = bslice_put_u64_le_ret(b, 170416, 7020584586608194426) in
  let w23 = bslice_put_u64_le_ret(b, 170424, 8099005044197058932) in
  let w24 = bslice_put_u64_le_ret(b, 170432, 8462108926932052321) in
  let w25 = bslice_put_u64_le_ret(b, 170440, 3277621515816100722) in
  let w26 = bslice_put_u64_le_ret(b, 170448, 4498077258937540670) in
  let w27 = bslice_put_u64_le_ret(b, 170456, 8299339557718863406) in
  let w28 = bslice_put_u64_le_ret(b, 170464, 2340781526158046575) in
  let w29 = bslice_put_u64_le_ret(b, 170472, 8391737126163524909) in
  let w30 = bslice_put_u64_le_ret(b, 170480, 8315666327300619296) in
  let w31 = bslice_put_u64_le_ret(b, 170488, 8531274741948898622) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_26(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 170496, 3273676477861031023) in
  let w1 = bslice_put_u64_le_ret(b, 170504, 7222683522479125619) in
  let w2 = bslice_put_u64_le_ret(b, 170512, 8751179571608777321) in
  let w3 = bslice_put_u64_le_ret(b, 170520, 8386105066941078846) in
  let w4 = bslice_put_u64_le_ret(b, 170528, 2336934389900211817) in
  let w5 = bslice_put_u64_le_ret(b, 170536, 3343187641640121148) in
  let w6 = bslice_put_u64_le_ret(b, 170544, 7959380324872254311) in
  let w7 = bslice_put_u64_le_ret(b, 170552, 4332531485566923875) in
  let w8 = bslice_put_u64_le_ret(b, 170560, 8389754676633367137) in
  let w9 = bslice_put_u64_le_ret(b, 170568, 2323415882726518387) in
  let w10 = bslice_put_u64_le_ret(b, 170576, 7308060643405147483) in
  let w11 = bslice_put_u64_le_ret(b, 170584, 8966513430607459186) in
  let w12 = bslice_put_u64_le_ret(b, 170592, 8030604370378775886) in
  let w13 = bslice_put_u64_le_ret(b, 170600, 8944275795122350454) in
  let w14 = bslice_put_u64_le_ret(b, 170608, 7312290451387474208) in
  let w15 = bslice_put_u64_le_ret(b, 170616, 7306643368257076256) in
  let w16 = bslice_put_u64_le_ret(b, 170624, 8319324381174920307) in
  let w17 = bslice_put_u64_le_ret(b, 170632, 2323408160157495139) in
  let w18 = bslice_put_u64_le_ret(b, 170640, 8386654066593833084) in
  let w19 = bslice_put_u64_le_ret(b, 170648, 7306643368257076256) in
  let w20 = bslice_put_u64_le_ret(b, 170656, 8319324381174920307) in
  let w21 = bslice_put_u64_le_ret(b, 170664, 2323408160157495139) in
  let w22 = bslice_put_u64_le_ret(b, 170672, 6566316862037648956) in
  let w23 = bslice_put_u64_le_ret(b, 170680, 7142845487453711918) in
  let w24 = bslice_put_u64_le_ret(b, 170688, 4332590901977443951) in
  let w25 = bslice_put_u64_le_ret(b, 170696, 8391162021251277165) in
  let w26 = bslice_put_u64_le_ret(b, 170704, 8026385903720230701) in
  let w27 = bslice_put_u64_le_ret(b, 170712, 7366798542866310766) in
  let w28 = bslice_put_u64_le_ret(b, 170720, 7596546865511099497) in
  let w29 = bslice_put_u64_le_ret(b, 170728, 7813573121547265390) in
  let w30 = bslice_put_u64_le_ret(b, 170736, 7359018269571706229) in
  let w31 = bslice_put_u64_le_ret(b, 170744, 7953758521923170156) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_27(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 170752, 8245859420914148969) in
  let w1 = bslice_put_u64_le_ret(b, 170760, 7594879246295856173) in
  let w2 = bslice_put_u64_le_ret(b, 170768, 7308332183131799143) in
  let w3 = bslice_put_u64_le_ret(b, 170776, 8026097854319435838) in
  let w4 = bslice_put_u64_le_ret(b, 170784, 7021802451894287980) in
  let w5 = bslice_put_u64_le_ret(b, 170792, 2339461042803664227) in
  let w6 = bslice_put_u64_le_ret(b, 170800, 8315164890018966844) in
  let w7 = bslice_put_u64_le_ret(b, 170808, 7166199170618830196) in
  let w8 = bslice_put_u64_le_ret(b, 170816, 4332531455401291375) in
  let w9 = bslice_put_u64_le_ret(b, 170824, 4495833971970699120) in
  let w10 = bslice_put_u64_le_ret(b, 170832, 8242000126443674400) in
  let w11 = bslice_put_u64_le_ret(b, 170840, 7023200218487356516) in
  let w12 = bslice_put_u64_le_ret(b, 170848, 8026294678395380850) in
  let w13 = bslice_put_u64_le_ret(b, 170856, 7078568334402351213) in
  let w14 = bslice_put_u64_le_ret(b, 170864, 8316510675139520101) in
  let w15 = bslice_put_u64_le_ret(b, 170872, 8387498266891021935) in
  let w16 = bslice_put_u64_le_ret(b, 170880, 4498655619283055205) in
  let w17 = bslice_put_u64_le_ret(b, 170888, 3275369708582370336) in
  let w18 = bslice_put_u64_le_ret(b, 170896, 2334957443097059683) in
  let w19 = bslice_put_u64_le_ret(b, 170904, 8027793262296068924) in
  let w20 = bslice_put_u64_le_ret(b, 170912, 2323415882726518388) in
  let w21 = bslice_put_u64_le_ret(b, 170920, 7449361038751785788) in
  let w22 = bslice_put_u64_le_ret(b, 170928, 2323415882726518373) in
  let w23 = bslice_put_u64_le_ret(b, 170936, 8083244945172078716) in
  let w24 = bslice_put_u64_le_ret(b, 170944, 7378411574898090348) in
  let w25 = bslice_put_u64_le_ret(b, 170952, 7957705966469083759) in
  let w26 = bslice_put_u64_le_ret(b, 170960, 8243122676038377534) in
  let w27 = bslice_put_u64_le_ret(b, 170968, 4332531485567576622) in
  let w28 = bslice_put_u64_le_ret(b, 170976, 3343763759628050787) in
  let w29 = bslice_put_u64_le_ret(b, 170984, 7087293891110466410) in
  let w30 = bslice_put_u64_le_ret(b, 170992, 3271142103423742817) in
  let w31 = bslice_put_u64_le_ret(b, 171000, 3343763759628050787) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_28(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 171008, 2340781491982660458) in
  let w1 = bslice_put_u64_le_ret(b, 171016, 8026325070892854384) in
  let w2 = bslice_put_u64_le_ret(b, 171024, 7651180787134526574) in
  let w3 = bslice_put_u64_le_ret(b, 171032, 8223709397506748275) in
  let w4 = bslice_put_u64_le_ret(b, 171040, 4332590880502673765) in
  let w5 = bslice_put_u64_le_ret(b, 171048, 8386654075301556067) in
  let w6 = bslice_put_u64_le_ret(b, 171056, 8944217503994964526) in
  let w7 = bslice_put_u64_le_ret(b, 171064, 3275088233594315040) in
  let w8 = bslice_put_u64_le_ret(b, 171072, 8386654075301556067) in
  let w9 = bslice_put_u64_le_ret(b, 171080, 7310027630754020384) in
  let w10 = bslice_put_u64_le_ret(b, 171088, 4332531485567576622) in
  let w11 = bslice_put_u64_le_ret(b, 171096, 8316510730756318817) in
  let w12 = bslice_put_u64_le_ret(b, 171104, 7957688176477105775) in
  let w13 = bslice_put_u64_le_ret(b, 171112, 8316510739311456884) in
  let w14 = bslice_put_u64_le_ret(b, 171120, 8314034397481168495) in
  let w15 = bslice_put_u64_le_ret(b, 171128, 7092937851799170149) in
  let w16 = bslice_put_u64_le_ret(b, 171136, 8028075772712478067) in
  let w17 = bslice_put_u64_le_ret(b, 171144, 4498655619283055470) in
  let w18 = bslice_put_u64_le_ret(b, 171152, 7235424701590486048) in
  let w19 = bslice_put_u64_le_ret(b, 171160, 7310294849794962529) in
  let w20 = bslice_put_u64_le_ret(b, 171168, 8317708060514678386) in
  let w21 = bslice_put_u64_le_ret(b, 171176, 4332531485567576622) in
  let w22 = bslice_put_u64_le_ret(b, 171184, 7074422131838575970) in
  let w23 = bslice_put_u64_le_ret(b, 171192, 3347132671978663529) in
  let w24 = bslice_put_u64_le_ret(b, 171200, 7015236297072538474) in
  let w25 = bslice_put_u64_le_ret(b, 171208, 7955998164058993766) in
  let w26 = bslice_put_u64_le_ret(b, 171216, 8316510735084448100) in
  let w27 = bslice_put_u64_le_ret(b, 171224, 7311066762573606511) in
  let w28 = bslice_put_u64_le_ret(b, 171232, 7957688113548388722) in
  let w29 = bslice_put_u64_le_ret(b, 171240, 7078568398575202932) in
  let w30 = bslice_put_u64_le_ret(b, 171248, 8316510675139520101) in
  let w31 = bslice_put_u64_le_ret(b, 171256, 8387498266891021935) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;
effect(mmap)
fn init_ext_pool_29(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 171264, 4498655619283055205) in
  let w1 = bslice_put_u64_le_ret(b, 171272, 7021802786688023584) in
  let w2 = bslice_put_u64_le_ret(b, 171280, 4498655619283055715) in
  let w3 = bslice_put_u64_le_ret(b, 171288, 7596558217696656416) in
  let w4 = bslice_put_u64_le_ret(b, 171296, 8243121559580796270) in
  let w5 = bslice_put_u64_le_ret(b, 171304, 3347140372856070518) in
  let w6 = bslice_put_u64_le_ret(b, 171312, 7150625760870364010) in
  let w7 = bslice_put_u64_le_ret(b, 171320, 7310575179021971041) in
  let w8 = bslice_put_u64_le_ret(b, 171328, 7022926448983961389) in
  let w9 = bslice_put_u64_le_ret(b, 171336, 8316510735201954164) in
  let w10 = bslice_put_u64_le_ret(b, 171344, 7311066762571574895) in
  let w11 = bslice_put_u64_le_ret(b, 171352, 7305467655721740658) in
  let w12 = bslice_put_u64_le_ret(b, 171360, 8030879308034764646) in
  let w13 = bslice_put_u64_le_ret(b, 171368, 7310580662935764590) in
  let w14 = bslice_put_u64_le_ret(b, 171376, 2323415882726518386) in
  let w15 = bslice_put_u64_le_ret(b, 171384, 3343197472484912956) in
  let w16 = bslice_put_u64_le_ret(b, 171392, 7078568166832436074) in
  let w17 = bslice_put_u64_le_ret(b, 171400, 3271142103423742817) in
  let w18 = bslice_put_u64_le_ret(b, 171408, 8386114214840984175) in
  let w19 = bslice_put_u64_le_ret(b, 171416, 8030879308269383529) in
  let w20 = bslice_put_u64_le_ret(b, 171424, 7236828730069368430) in
  let w21 = bslice_put_u64_le_ret(b, 171432, 7092937851899307113) in
  let w22 = bslice_put_u64_le_ret(b, 171440, 8028075772712478067) in
  let w23 = bslice_put_u64_le_ret(b, 171448, 4498655619283055470) in
  let w24 = bslice_put_u64_le_ret(b, 171456, 10) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24) != 999999999 ? b : b;

effect(mmap)
fn init_ext_pool(b:int) -> int =
  let _ep0 = init_ext_pool_0(b) in
  let _ep1 = init_ext_pool_1(b) in
  let _ep2 = init_ext_pool_2(b) in
  let _ep3 = init_ext_pool_3(b) in
  let _ep4 = init_ext_pool_4(b) in
  let _ep5 = init_ext_pool_5(b) in
  let _ep6 = init_ext_pool_6(b) in
  let _ep7 = init_ext_pool_7(b) in
  let _ep8 = init_ext_pool_8(b) in
  let _ep9 = init_ext_pool_9(b) in
  let _ep10 = init_ext_pool_10(b) in
  let _ep11 = init_ext_pool_11(b) in
  let _ep12 = init_ext_pool_12(b) in
  let _ep13 = init_ext_pool_13(b) in
  let _ep14 = init_ext_pool_14(b) in
  let _ep15 = init_ext_pool_15(b) in
  let _ep16 = init_ext_pool_16(b) in
  let _ep17 = init_ext_pool_17(b) in
  let _ep18 = init_ext_pool_18(b) in
  let _ep19 = init_ext_pool_19(b) in
  let _ep20 = init_ext_pool_20(b) in
  let _ep21 = init_ext_pool_21(b) in
  let _ep22 = init_ext_pool_22(b) in
  let _ep23 = init_ext_pool_23(b) in
  let _ep24 = init_ext_pool_24(b) in
  let _ep25 = init_ext_pool_25(b) in
  let _ep26 = init_ext_pool_26(b) in
  let _ep27 = init_ext_pool_27(b) in
  let _ep28 = init_ext_pool_28(b) in
  let _ep29 = init_ext_pool_29(b) in
  (_ep0 + _ep1 + _ep2 + _ep3 + _ep4 + _ep5 + _ep6 + _ep7 + _ep8 + _ep9 + _ep10 + _ep11 + _ep12 + _ep13 + _ep14 + _ep15 + _ep16 + _ep17 + _ep18 + _ep19 + _ep20 + _ep21 + _ep22 + _ep23 + _ep24 + _ep25 + _ep26 + _ep27 + _ep28 + _ep29) != 999999999 ? b : b;

effect(mmap, write)
fn put_ecstr(b:int, off:int) -> int =
  put_e(b, off, st_len(b, off));

effect(mmap)
fn init_ext2_pool_0(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 172032, 125822818283105) in
  let w1 = bslice_put_u64_le_ret(b, 172040, 126948300911731) in
  let w2 = bslice_put_u64_le_ret(b, 172048, 32760384627895913) in
  let w3 = bslice_put_u64_le_ret(b, 172056, 28555895112692336) in
  let w4 = bslice_put_u64_le_ret(b, 172064, 131277444769138) in
  let w5 = bslice_put_u64_le_ret(b, 172072, 28555895112560483) in
  let w6 = bslice_put_u64_le_ret(b, 172080, 7234316346693023813) in
  let w7 = bslice_put_u64_le_ret(b, 172088, 5715993855064436512) in
  let w8 = bslice_put_u64_le_ret(b, 172096, 8315181416903221326) in
  let w9 = bslice_put_u64_le_ret(b, 172104, 2334391181802741876) in
  let w10 = bslice_put_u64_le_ret(b, 172112, 7956000668037182063) in
  let w11 = bslice_put_u64_le_ret(b, 172120, 8027775661514963753) in
  let w12 = bslice_put_u64_le_ret(b, 172128, 2338323018191609970) in
  let w13 = bslice_put_u64_le_ret(b, 172136, 7310874250626232174) in
  let w14 = bslice_put_u64_le_ret(b, 172144, 685171) in
  let w15 = bslice_put_u64_le_ret(b, 172152, 7234316346693023813) in
  let w16 = bslice_put_u64_le_ret(b, 172160, 7953674062766503712) in
  let w17 = bslice_put_u64_le_ret(b, 172168, 7022364697310488675) in
  let w18 = bslice_put_u64_le_ret(b, 172176, 8102941553908217204) in
  let w19 = bslice_put_u64_le_ret(b, 172184, 8101820082112717669) in
  let w20 = bslice_put_u64_le_ret(b, 172192, 7599372963621991279) in
  let w21 = bslice_put_u64_le_ret(b, 172200, 8030038460779493221) in
  let w22 = bslice_put_u64_le_ret(b, 172208, 681331) in
  let w23 = bslice_put_u64_le_ret(b, 172216, 7018360988809241211) in
  let w24 = bslice_put_u64_le_ret(b, 172224, 8246765065116939116) in
  let w25 = bslice_put_u64_le_ret(b, 172232, 6218988546798285423) in
  let w26 = bslice_put_u64_le_ret(b, 172240, 5715994125091294273) in
  let w27 = bslice_put_u64_le_ret(b, 172248, 6000295886084792142) in
  let w28 = bslice_put_u64_le_ret(b, 172256, 7885080994161369684) in
  let w29 = bslice_put_u64_le_ret(b, 172264, 8031926093519023713) in
  let w30 = bslice_put_u64_le_ret(b, 172272, 45049080690) in
  let w31 = bslice_put_u64_le_ret(b, 172280, 7018360988809241211) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_ext2_pool_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 172288, 8246765065116939116) in
  let w1 = bslice_put_u64_le_ret(b, 172296, 5931055038786073199) in
  let w2 = bslice_put_u64_le_ret(b, 172304, 5640002478650908491) in
  let w3 = bslice_put_u64_le_ret(b, 172312, 5138120500396837188) in
  let w4 = bslice_put_u64_le_ret(b, 172320, 8101731827611684425) in
  let w5 = bslice_put_u64_le_ret(b, 172328, 2243106) in
  let w6 = bslice_put_u64_le_ret(b, 172336, 8315180351695760418) in
  let w7 = bslice_put_u64_le_ret(b, 172344, 14882) in
  let w8 = bslice_put_u64_le_ret(b, 172352, 3918467535517131308) in
  let w9 = bslice_put_u64_le_ret(b, 172360, 574235188) in
  let w10 = bslice_put_u64_le_ret(b, 172368, 687394) in
  let w11 = bslice_put_u64_le_ret(b, 172376, 8028075858443859557) in
  let w12 = bslice_put_u64_le_ret(b, 172384, 7310027691115946094) in
  let w13 = bslice_put_u64_le_ret(b, 172392, 7598263538991439934) in
  let w14 = bslice_put_u64_le_ret(b, 172400, 7309971255014487394) in
  let w15 = bslice_put_u64_le_ret(b, 172408, 8316510739580155249) in
  let w16 = bslice_put_u64_le_ret(b, 172416, 8247252535111216751) in
  let w17 = bslice_put_u64_le_ret(b, 172424, 8171062701501210985) in
  let w18 = bslice_put_u64_le_ret(b, 172432, 8030879308286485877) in
  let w19 = bslice_put_u64_le_ret(b, 172440, 8030604370378767982) in
  let w20 = bslice_put_u64_le_ret(b, 172448, 7309971255014420336) in
  let w21 = bslice_put_u64_le_ret(b, 172456, 8316510739580155249) in
  let w22 = bslice_put_u64_le_ret(b, 172464, 8675375974688124527) in
  let w23 = bslice_put_u64_le_ret(b, 172472, 8389754676432758128) in
  let w24 = bslice_put_u64_le_ret(b, 172480, 8315181416903228448) in
  let w25 = bslice_put_u64_le_ret(b, 172488, 2323415882726518388) in
  let w26 = bslice_put_u64_le_ret(b, 172496, 8747795266263195772) in
  let w27 = bslice_put_u64_le_ret(b, 172504, 7598247055058091040) in
  let w28 = bslice_put_u64_le_ret(b, 172512, 4495833971970434413) in
  let w29 = bslice_put_u64_le_ret(b, 172520, 8315178070179666720) in
  let w30 = bslice_put_u64_le_ret(b, 172528, 8314330047391489384) in
  let w31 = bslice_put_u64_le_ret(b, 172536, 7309971255014617701) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_ext2_pool_2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 172544, 8316510739580155249) in
  let w1 = bslice_put_u64_le_ret(b, 172552, 7955925934215687791) in
  let w2 = bslice_put_u64_le_ret(b, 172560, 7309971255265748340) in
  let w3 = bslice_put_u64_le_ret(b, 172568, 8316510739580155249) in
  let w4 = bslice_put_u64_le_ret(b, 172576, 7309940862664732271) in
  let w5 = bslice_put_u64_le_ret(b, 172584, 7309971255315491190) in
  let w6 = bslice_put_u64_le_ret(b, 172592, 8316510739580155249) in
  let w7 = bslice_put_u64_le_ret(b, 172600, 7309940862664732271) in
  let w8 = bslice_put_u64_le_ret(b, 172608, 3255358300508217716) in
  let w9 = bslice_put_u64_le_ret(b, 172616, 8944251636049539169) in
  let w10 = bslice_put_u64_le_ret(b, 172624, 8392569456348324640) in
  let w11 = bslice_put_u64_le_ret(b, 172632, 8315181416903228448) in
  let w12 = bslice_put_u64_le_ret(b, 172640, 2323415882726518388) in
  let w13 = bslice_put_u64_le_ret(b, 172648, 6566358682083663996) in
  let w14 = bslice_put_u64_le_ret(b, 172656, 8316510761038214513) in
  let w15 = bslice_put_u64_le_ret(b, 172664, 7309940862666763887) in
  let w16 = bslice_put_u64_le_ret(b, 172672, 6566363033036219763) in
  let w17 = bslice_put_u64_le_ret(b, 172680, 8316510761038214513) in
  let w18 = bslice_put_u64_le_ret(b, 172688, 7449270976138538607) in
  let w19 = bslice_put_u64_le_ret(b, 172696, 8462645369436925541) in
  let w20 = bslice_put_u64_le_ret(b, 172704, 7957705966470394469) in
  let w21 = bslice_put_u64_le_ret(b, 172712, 7809652357573910621) in
  let w22 = bslice_put_u64_le_ret(b, 172720, 7310874206306661481) in
  let w23 = bslice_put_u64_le_ret(b, 172728, 6732441034458823026) in
  let w24 = bslice_put_u64_le_ret(b, 172736, 7953768590411332640) in
  let w25 = bslice_put_u64_le_ret(b, 172744, 8243123822692164963) in
  let w26 = bslice_put_u64_le_ret(b, 172752, 2332141607004548729) in
  let w27 = bslice_put_u64_le_ret(b, 172760, 7310575213315498108) in
  let w28 = bslice_put_u64_le_ret(b, 172768, 7310874250628046948) in
  let w29 = bslice_put_u64_le_ret(b, 172776, 4498655619283055731) in
  let w30 = bslice_put_u64_le_ret(b, 172784, 7021232144242474016) in
  let w31 = bslice_put_u64_le_ret(b, 172792, 8462656716115305842) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_ext2_pool_3(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 172800, 7957705966470067045) in
  let w1 = bslice_put_u64_le_ret(b, 172808, 2338605600113172542) in
  let w2 = bslice_put_u64_le_ret(b, 172816, 7286960675013028156) in
  let w3 = bslice_put_u64_le_ret(b, 172824, 8087374715358769272) in
  let w4 = bslice_put_u64_le_ret(b, 172832, 3273098177610280818) in
  let w5 = bslice_put_u64_le_ret(b, 172840, 7883868340177757289) in
  let w6 = bslice_put_u64_le_ret(b, 172848, 8458389160245489520) in
  let w7 = bslice_put_u64_le_ret(b, 172856, 8030879308034368622) in
  let w8 = bslice_put_u64_le_ret(b, 172864, 7309954818001354350) in
  let w9 = bslice_put_u64_le_ret(b, 172872, 7309971255131398499) in
  let w10 = bslice_put_u64_le_ret(b, 172880, 4495833971702263651) in
  let w11 = bslice_put_u64_le_ret(b, 172888, 2340781490904641056) in
  let w12 = bslice_put_u64_le_ret(b, 172896, 3271706165590122851) in
  let w13 = bslice_put_u64_le_ret(b, 172904, 4332590876375149929) in
  let w14 = bslice_put_u64_le_ret(b, 172912, 8245937412991248740) in
  let w15 = bslice_put_u64_le_ret(b, 172920, 8386092972313165433) in
  let w16 = bslice_put_u64_le_ret(b, 172928, 8104338775136496737) in
  let w17 = bslice_put_u64_le_ret(b, 172936, 7162256384970748527) in
  let w18 = bslice_put_u64_le_ret(b, 172944, 2323404860665655919) in
  let w19 = bslice_put_u64_le_ret(b, 172952, 8031153322870793276) in
  let w20 = bslice_put_u64_le_ret(b, 172960, 7956488884169111922) in
  let w21 = bslice_put_u64_le_ret(b, 172968, 3271134385250531183) in
  let w22 = bslice_put_u64_le_ret(b, 172976, 2335243303418754416) in
  let w23 = bslice_put_u64_le_ret(b, 172984, 8031153322870793276) in
  let w24 = bslice_put_u64_le_ret(b, 172992, 7017488361862363506) in
  let w25 = bslice_put_u64_le_ret(b, 173000, 7521905724913115508) in
  let w26 = bslice_put_u64_le_ret(b, 173008, 8244230802283127653) in
  let w27 = bslice_put_u64_le_ret(b, 173016, 2323427990172885861) in
  let w28 = bslice_put_u64_le_ret(b, 173024, 4332572167665557628) in
  let w29 = bslice_put_u64_le_ret(b, 173032, 8244230739233957232) in
  let w30 = bslice_put_u64_le_ret(b, 173040, 8011192844565111653) in
  let w31 = bslice_put_u64_le_ret(b, 173048, 6566316892203855218) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_ext2_pool_4(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 173056, 7308347615793065261) in
  let w1 = bslice_put_u64_le_ret(b, 173064, 3255358300222744420) in
  let w2 = bslice_put_u64_le_ret(b, 173072, 7214892426034571629) in
  let w3 = bslice_put_u64_le_ret(b, 173080, 8751179571608777321) in
  let w4 = bslice_put_u64_le_ret(b, 173088, 8243106225227309149) in
  let w5 = bslice_put_u64_le_ret(b, 173096, 4332574400930214701) in
  let w6 = bslice_put_u64_le_ret(b, 173104, 3271706165590122851) in
  let w7 = bslice_put_u64_le_ret(b, 173112, 8245937412991248740) in
  let w8 = bslice_put_u64_le_ret(b, 173120, 8390891584100515449) in
  let w9 = bslice_put_u64_le_ret(b, 173128, 6734134265155100765) in
  let w10 = bslice_put_u64_le_ret(b, 173136, 10) in
  let w11 = bslice_put_u64_le_ret(b, 173144, 8030604434708001583) in
  let w12 = bslice_put_u64_le_ret(b, 173152, 8315667409883325802) in
  let w13 = bslice_put_u64_le_ret(b, 173160, 7955942329249915693) in
  let w14 = bslice_put_u64_le_ret(b, 173168, 8028075772644648308) in
  let w15 = bslice_put_u64_le_ret(b, 173176, 8391732706658299758) in
  let w16 = bslice_put_u64_le_ret(b, 173184, 7310027616930393961) in
  let w17 = bslice_put_u64_le_ret(b, 173192, 7813594056276272943) in
  let w18 = bslice_put_u64_le_ret(b, 173200, 8026363888824579189) in
  let w19 = bslice_put_u64_le_ret(b, 173208, 112615740040562) in
  let w20 = bslice_put_u64_le_ret(b, 173216, 7018360988809241211) in
  let w21 = bslice_put_u64_le_ret(b, 173224, 8246765065116939116) in
  let w22 = bslice_put_u64_le_ret(b, 173232, 5716832790299964015) in
  let w23 = bslice_put_u64_le_ret(b, 173240, 5719376154223465804) in
  let w24 = bslice_put_u64_le_ret(b, 173248, 5641115111219289936) in
  let w25 = bslice_put_u64_le_ret(b, 173256, 6864983707666833223) in
  let w26 = bslice_put_u64_le_ret(b, 173264, 2469464948024956242) in
  let w27 = bslice_put_u64_le_ret(b, 173272, 7953758733700637228) in
  let w28 = bslice_put_u64_le_ret(b, 173280, 7813594055249109604) in
  let w29 = bslice_put_u64_le_ret(b, 173288, 2462380953975747701) in
  let w30 = bslice_put_u64_le_ret(b, 173296, 147004223599) in
  let w31 = bslice_put_u64_le_ret(b, 173304, 7018360988809241211) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_ext2_pool_5(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 173312, 8246765065116939116) in
  let w1 = bslice_put_u64_le_ret(b, 173320, 5932736192064942703) in
  let w2 = bslice_put_u64_le_ret(b, 173328, 5931033310968373061) in
  let w3 = bslice_put_u64_le_ret(b, 173336, 5070845670555213637) in
  let w4 = bslice_put_u64_le_ret(b, 173344, 2462380772880566593) in
  let w5 = bslice_put_u64_le_ret(b, 173352, 2478227059687386979) in
  let w6 = bslice_put_u64_le_ret(b, 173360, 8391732706658296378) in
  let w7 = bslice_put_u64_le_ret(b, 173368, 11532564852585) in
  let w8 = bslice_put_u64_le_ret(b, 173376, 7218537336994554222) in
  let w9 = bslice_put_u64_le_ret(b, 173384, 29382749080023913) in
  let w10 = bslice_put_u64_le_ret(b, 173392, 8030604434708001583) in
  let w11 = bslice_put_u64_le_ret(b, 173400, 8315667409883325802) in
  let w12 = bslice_put_u64_le_ret(b, 173408, 7955942329249915693) in
  let w13 = bslice_put_u64_le_ret(b, 173416, 8028075772644648308) in
  let w14 = bslice_put_u64_le_ret(b, 173424, 7311146993654312814) in
  let w15 = bslice_put_u64_le_ret(b, 173432, 7308613719082496557) in
  let w16 = bslice_put_u64_le_ret(b, 173440, 7166460042653819949) in
  let w17 = bslice_put_u64_le_ret(b, 173448, 6877680937185259368) in
  let w18 = bslice_put_u64_le_ret(b, 173456, 7521983764486121828) in
  let w19 = bslice_put_u64_le_ret(b, 173464, 1718379822) in
  let w20 = bslice_put_u64_le_ret(b, 173472, 7018360988809241211) in
  let w21 = bslice_put_u64_le_ret(b, 173480, 8246765065116939116) in
  let w22 = bslice_put_u64_le_ret(b, 173488, 5932736192064942703) in
  let w23 = bslice_put_u64_le_ret(b, 173496, 5931033310968373061) in
  let w24 = bslice_put_u64_le_ret(b, 173504, 5070845670555213637) in
  let w25 = bslice_put_u64_le_ret(b, 173512, 2462380772880566593) in
  let w26 = bslice_put_u64_le_ret(b, 173520, 2478227059687386979) in
  let w27 = bslice_put_u64_le_ret(b, 173528, 7311146993654309434) in
  let w28 = bslice_put_u64_le_ret(b, 173536, 7166460042653819949) in
  let w29 = bslice_put_u64_le_ret(b, 173544, 175972968) in
  let w30 = bslice_put_u64_le_ret(b, 173552, 8028075772644649325) in
  let w31 = bslice_put_u64_le_ret(b, 173560, 121364710174062) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_ext2_pool_6(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 173568, 8028075772644649325) in
  let w1 = bslice_put_u64_le_ret(b, 173576, 111516299177326) in
  let w2 = bslice_put_u64_le_ret(b, 173584, 8028075772644649325) in
  let w3 = bslice_put_u64_le_ret(b, 173592, 8747795266263199086) in
  let w4 = bslice_put_u64_le_ret(b, 173600, 0) in
  let w5 = bslice_put_u64_le_ret(b, 173608, 7018360988809241211) in
  let w6 = bslice_put_u64_le_ret(b, 173616, 8246765065116939116) in
  let w7 = bslice_put_u64_le_ret(b, 173624, 5136721659392324207) in
  let w8 = bslice_put_u64_le_ret(b, 173632, 4998800213844181330) in
  let w9 = bslice_put_u64_le_ret(b, 173640, 4994596738024687438) in
  let w10 = bslice_put_u64_le_ret(b, 173648, 5711513512296662094) in
  let w11 = bslice_put_u64_le_ret(b, 173656, 7885630470969509202) in
  let w12 = bslice_put_u64_le_ret(b, 173664, 9634068596416877) in
  let w13 = bslice_put_u64_le_ret(b, 173672, 7578825307184193902) in
  let w14 = bslice_put_u64_le_ret(b, 173680, 114) in
  let w15 = bslice_put_u64_le_ret(b, 173688, 8299401247563473262) in
  let w16 = bslice_put_u64_le_ret(b, 173696, 7022364357790166900) in
  let w17 = bslice_put_u64_le_ret(b, 173704, 29556) in
  let w18 = bslice_put_u64_le_ret(b, 173712, 8299401247563473262) in
  let w19 = bslice_put_u64_le_ret(b, 173720, 7597125265117048692) in
  let w20 = bslice_put_u64_le_ret(b, 173728, 116) in
  let w21 = bslice_put_u64_le_ret(b, 173736, 7146479742956626286) in
  let w22 = bslice_put_u64_le_ret(b, 173744, 32203791141135720) in
  let w23 = bslice_put_u64_le_ret(b, 173752, 8227343653525545326) in
  let w24 = bslice_put_u64_le_ret(b, 173760, 28277) in
  let w25 = bslice_put_u64_le_ret(b, 173768, 7867055683335905646) in
  let w26 = bslice_put_u64_le_ret(b, 173776, 111524889256801) in
  let w27 = bslice_put_u64_le_ret(b, 173784, 7794998089297977710) in
  let w28 = bslice_put_u64_le_ret(b, 173792, 2020961897) in
  let w29 = bslice_put_u64_le_ret(b, 173800, 7310580710873705773) in
  let w30 = bslice_put_u64_le_ret(b, 173808, 29811) in
  let w31 = bslice_put_u64_le_ret(b, 173816, 133480762729846) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_ext2_pool_7(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 173824, 7146478586603925097) in
  let w1 = bslice_put_u64_le_ret(b, 173832, 1801676136) in
  let w2 = bslice_put_u64_le_ret(b, 173840, 7378429390641065577) in
  let w3 = bslice_put_u64_le_ret(b, 173848, 7738140083767572585) in
  let w4 = bslice_put_u64_le_ret(b, 173856, 0) in
  let w5 = bslice_put_u64_le_ret(b, 173864, 7598247079570730601) in
  let w6 = bslice_put_u64_le_ret(b, 173872, 7020387745351432550) in
  let w7 = bslice_put_u64_le_ret(b, 173880, 31090) in
  let w8 = bslice_put_u64_le_ret(b, 173888, 7377289179903192681) in
  let w9 = bslice_put_u64_le_ret(b, 173896, 448612362285) in
  let w10 = bslice_put_u64_le_ret(b, 173904, 7953764182908104297) in
  let w11 = bslice_put_u64_le_ret(b, 173912, 29400259774736483) in
  let w12 = bslice_put_u64_le_ret(b, 173920, 3276778200027460977) in
  let w13 = bslice_put_u64_le_ret(b, 173928, 32760401606370678) in
  let w14 = bslice_put_u64_le_ret(b, 173936, 3276778200027460977) in
  let w15 = bslice_put_u64_le_ret(b, 173944, 7307199442018265451) in
  let w16 = bslice_put_u64_le_ret(b, 173952, 27491) in
  let w17 = bslice_put_u64_le_ret(b, 173960, 3276778200027460977) in
  let w18 = bslice_put_u64_le_ret(b, 173968, 8028075781017200996) in
  let w19 = bslice_put_u64_le_ret(b, 173976, 110) in
  let w20 = bslice_put_u64_le_ret(b, 173984, 3276778200027460977) in
  let w21 = bslice_put_u64_le_ret(b, 173992, 3271705053243533670) in
  let w22 = bslice_put_u64_le_ret(b, 174000, 25705) in
  let w23 = bslice_put_u64_le_ret(b, 174008, 3276778200027460977) in
  let w24 = bslice_put_u64_le_ret(b, 174016, 127978821219177) in
  let w25 = bslice_put_u64_le_ret(b, 174024, 8317976083554067301) in
  let w26 = bslice_put_u64_le_ret(b, 174032, 521392565620) in
  let w27 = bslice_put_u64_le_ret(b, 174040, 7238799923333784421) in
  let w28 = bslice_put_u64_le_ret(b, 174048, 126917046199655) in
  let w29 = bslice_put_u64_le_ret(b, 174056, 3270854873190594149) in
  let w30 = bslice_put_u64_le_ret(b, 174064, 12918) in
  let w31 = bslice_put_u64_le_ret(b, 174072, 7162245557575576675) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_ext2_pool_8(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 174080, 107) in
  let w1 = bslice_put_u64_le_ret(b, 174088, 8390891583333559395) in
  let w2 = bslice_put_u64_le_ret(b, 174096, 118074647274285) in
  (w0 + w1 + w2) != 999999999 ? b : b;

effect(mmap)
effect(mmap)
fn init_help_tail_0(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 174104, 7575089895587192864) in
  let w1 = bslice_put_u64_le_ret(b, 174112, 8030604489099864430) in
  let w2 = bslice_put_u64_le_ret(b, 174120, 8244230739267380586) in
  let w3 = bslice_put_u64_le_ret(b, 174128, 2323427990172885861) in
  let w4 = bslice_put_u64_le_ret(b, 174136, 7305808869231639643) in
  let w5 = bslice_put_u64_le_ret(b, 174144, 3255358299703568174) in
  let w6 = bslice_put_u64_le_ret(b, 174152, 3255394893662614119) in
  let w7 = bslice_put_u64_le_ret(b, 174160, 2314885437356601961) in
  let w8 = bslice_put_u64_le_ret(b, 174168, 7235443362128470048) in
  let w9 = bslice_put_u64_le_ret(b, 174176, 7163380306305294437) in
  let w10 = bslice_put_u64_le_ret(b, 174184, 2314885530818447965) in
  let w11 = bslice_put_u64_le_ret(b, 174192, 7142820490950043424) in
  let w12 = bslice_put_u64_le_ret(b, 174200, 4332590811782737519) in
  let w13 = bslice_put_u64_le_ret(b, 174208, 3275352116233728624) in
  let w14 = bslice_put_u64_le_ret(b, 174216, 8245937412991248740) in
  let w15 = bslice_put_u64_le_ret(b, 174224, 8027716008613527161) in
  let w16 = bslice_put_u64_le_ret(b, 174232, 8314054125409367155) in
  let w17 = bslice_put_u64_le_ret(b, 174240, 8603398620390239595) in
  let w18 = bslice_put_u64_le_ret(b, 174248, 2334950820475265837) in
  let w19 = bslice_put_u64_le_ret(b, 174256, 7310597203715908193) in
  let w20 = bslice_put_u64_le_ret(b, 174264, 3343757137006256941) in
  let w21 = bslice_put_u64_le_ret(b, 174272, 2314861604869469034) in
  let w22 = bslice_put_u64_le_ret(b, 174280, 7599093333933170720) in
  let w23 = bslice_put_u64_le_ret(b, 174288, 7522819410547991908) in
  let w24 = bslice_put_u64_le_ret(b, 174296, 8171062834645726063) in
  let w25 = bslice_put_u64_le_ret(b, 174304, 5715993855316419957) in
  let w26 = bslice_put_u64_le_ret(b, 174312, 7811887318195707982) in
  let w27 = bslice_put_u64_le_ret(b, 174320, 2314885530817027429) in
  let w28 = bslice_put_u64_le_ret(b, 174328, 8391732706658295840) in
  let w29 = bslice_put_u64_le_ret(b, 174336, 8031170737587777385) in
  let w30 = bslice_put_u64_le_ret(b, 174344, 7309464499251996018) in
  let w31 = bslice_put_u64_le_ret(b, 174352, 2323415882559414642) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_help_tail_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 174360, 8031718175276364584) in
  let w1 = bslice_put_u64_le_ret(b, 174368, 3251720355751163244) in
  let w2 = bslice_put_u64_le_ret(b, 174376, 2308703321812461613) in
  let w3 = bslice_put_u64_le_ret(b, 174384, 7020584191467200544) in
  let w4 = bslice_put_u64_le_ret(b, 174392, 7954892055144458612) in
  let w5 = bslice_put_u64_le_ret(b, 174400, 4332588637590024051) in
  let w6 = bslice_put_u64_le_ret(b, 174408, 8315666280055336813) in
  let w7 = bslice_put_u64_le_ret(b, 174416, 8314034333276643390) in
  let w8 = bslice_put_u64_le_ret(b, 174424, 6566350946931666021) in
  let w9 = bslice_put_u64_le_ret(b, 174432, 6730753206938709293) in
  let w10 = bslice_put_u64_le_ret(b, 174440, 7161124111545883424) in
  let w11 = bslice_put_u64_le_ret(b, 174448, 8246140895806975333) in
  let w12 = bslice_put_u64_le_ret(b, 174456, 8246126537698010735) in
  let w13 = bslice_put_u64_le_ret(b, 174464, 8316510675038463599) in
  let w14 = bslice_put_u64_le_ret(b, 174472, 2314885530453372527) in
  let w15 = bslice_put_u64_le_ret(b, 174480, 8532478930838364192) in
  let w16 = bslice_put_u64_le_ret(b, 174488, 8245936360724376933) in
  let w17 = bslice_put_u64_le_ret(b, 174496, 7308609247802847277) in
  let w18 = bslice_put_u64_le_ret(b, 174504, 7594880358905902190) in
  let w19 = bslice_put_u64_le_ret(b, 174512, 7306087010452661612) in
  let w20 = bslice_put_u64_le_ret(b, 174520, 7582971325181275756) in
  let w21 = bslice_put_u64_le_ret(b, 174528, 8316510735303012462) in
  let w22 = bslice_put_u64_le_ret(b, 174536, 8299339557719928431) in
  let w23 = bslice_put_u64_le_ret(b, 174544, 5629626413661318497) in
  let w24 = bslice_put_u64_le_ret(b, 174552, 7956009158016966749) in
  let w25 = bslice_put_u64_le_ret(b, 174560, 7021218897662730597) in
  let w26 = bslice_put_u64_le_ret(b, 174568, 8392847328032352611) in
  let w27 = bslice_put_u64_le_ret(b, 174576, 2314861604327420773) in
  let w28 = bslice_put_u64_le_ret(b, 174584, 8386105065397559328) in
  let w29 = bslice_put_u64_le_ret(b, 174592, 8317697111452120681) in
  let w30 = bslice_put_u64_le_ret(b, 174600, 7521983764246655599) in
  let w31 = bslice_put_u64_le_ret(b, 174608, 3345160105270000672) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_help_tail_2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 174616, 8171062701498200935) in
  let w1 = bslice_put_u64_le_ret(b, 174624, 8030879308286485877) in
  let w2 = bslice_put_u64_le_ret(b, 174632, 8531274741948890734) in
  let w3 = bslice_put_u64_le_ret(b, 174640, 3273676477861031023) in
  let w4 = bslice_put_u64_le_ret(b, 174648, 7594230491737191539) in
  let w5 = bslice_put_u64_le_ret(b, 174656, 6735540540728894834) in
  let w6 = bslice_put_u64_le_ret(b, 174664, 2314885530818453514) in
  let w7 = bslice_put_u64_le_ret(b, 174672, 8371458841601401198) in
  let w8 = bslice_put_u64_le_ret(b, 174680, 8462876619301940837) in
  let w9 = bslice_put_u64_le_ret(b, 174688, 7810759558480797806) in
  let w10 = bslice_put_u64_le_ret(b, 174696, 7955956325911062318) in
  let w11 = bslice_put_u64_le_ret(b, 174704, 8030879308269778288) in
  let w12 = bslice_put_u64_le_ret(b, 174712, 7017220842222272110) in
  let w13 = bslice_put_u64_le_ret(b, 174720, 2332131706937304435) in
  let w14 = bslice_put_u64_le_ret(b, 174728, 7308044090248867163) in
  let w15 = bslice_put_u64_le_ret(b, 174736, 6729905483401946222) in
  let w16 = bslice_put_u64_le_ret(b, 174744, 8227354613270797088) in
  let w17 = bslice_put_u64_le_ret(b, 174752, 7310315698720175983) in
  let w18 = bslice_put_u64_le_ret(b, 174760, 7020109258500546653) in
  let w19 = bslice_put_u64_le_ret(b, 174768, 8083244923696801123) in
  let w20 = bslice_put_u64_le_ret(b, 174776, 8079569247801864050) in
  let w21 = bslice_put_u64_le_ret(b, 174784, 7651164333248245618) in
  let w22 = bslice_put_u64_le_ret(b, 174792, 3255358300223336307) in
  let w23 = bslice_put_u64_le_ret(b, 174800, 7161128523522010999) in
  let w24 = bslice_put_u64_le_ret(b, 174808, 7594020531974909285) in
  let w25 = bslice_put_u64_le_ret(b, 174816, 8315180351696501108) in
  let w26 = bslice_put_u64_le_ret(b, 174824, 2314885530453364256) in
  let w27 = bslice_put_u64_le_ret(b, 174832, 8532478930838364192) in
  let w28 = bslice_put_u64_le_ret(b, 174840, 8245936360724376933) in
  let w29 = bslice_put_u64_le_ret(b, 174848, 7310012280675984173) in
  let w30 = bslice_put_u64_le_ret(b, 174856, 3345160105270000672) in
  let w31 = bslice_put_u64_le_ret(b, 174864, 8101528486646018919) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_help_tail_3(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 174872, 7957705966470001781) in
  let w1 = bslice_put_u64_le_ret(b, 174880, 7161112828669796414) in
  let w2 = bslice_put_u64_le_ret(b, 174888, 7881701908278044011) in
  let w3 = bslice_put_u64_le_ret(b, 174896, 8029404858473799013) in
  let w4 = bslice_put_u64_le_ret(b, 174904, 8459293014688231981) in
  let w5 = bslice_put_u64_le_ret(b, 174912, 2314885530453370227) in
  let w6 = bslice_put_u64_le_ret(b, 174920, 8532478930838364192) in
  let w7 = bslice_put_u64_le_ret(b, 174928, 8245936360724376933) in
  let w8 = bslice_put_u64_le_ret(b, 174936, 7871201894337703981) in
  let w9 = bslice_put_u64_le_ret(b, 174944, 4500053901757998191) in
  let w10 = bslice_put_u64_le_ret(b, 174952, 8319403537409326112) in
  let w11 = bslice_put_u64_le_ret(b, 174960, 4332531485567576622) in
  let w12 = bslice_put_u64_le_ret(b, 174968, 4496684151888308578) in
  let w13 = bslice_put_u64_le_ret(b, 174976, 8386104319403244576) in
  let w14 = bslice_put_u64_le_ret(b, 174984, 8462391747555369022) in
  let w15 = bslice_put_u64_le_ret(b, 174992, 2323415882726518388) in
  let w16 = bslice_put_u64_le_ret(b, 175000, 8103505641671044443) in
  let w17 = bslice_put_u64_le_ret(b, 175008, 6723346913928246061) in
  let w18 = bslice_put_u64_le_ret(b, 175016, 7450208748102834976) in
  let w19 = bslice_put_u64_le_ret(b, 175024, 7306919375752164453) in
  let w20 = bslice_put_u64_le_ret(b, 175032, 746874538170134132) in
  let w21 = bslice_put_u64_le_ret(b, 175040, 7935377865776832544) in
  let w22 = bslice_put_u64_le_ret(b, 175048, 7310518008930727009) in
  let w23 = bslice_put_u64_le_ret(b, 175056, 7809632275681735534) in
  let w24 = bslice_put_u64_le_ret(b, 175064, 4332574392055915113) in
  let w25 = bslice_put_u64_le_ret(b, 175072, 8315666280055336813) in
  let w26 = bslice_put_u64_le_ret(b, 175080, 7091318253804068926) in
  let w27 = bslice_put_u64_le_ret(b, 175088, 7651174241738711410) in
  let w28 = bslice_put_u64_le_ret(b, 175096, 3255358299703242611) in
  let w29 = bslice_put_u64_le_ret(b, 175104, 8079585779249345903) in
  let w30 = bslice_put_u64_le_ret(b, 175112, 7593681830921593697) in
  let w31 = bslice_put_u64_le_ret(b, 175120, 8316510683661952110) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_help_tail_4(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 175128, 2314885530453372527) in
  let w1 = bslice_put_u64_le_ret(b, 175136, 8532478930838364192) in
  let w2 = bslice_put_u64_le_ret(b, 175144, 8245936360724376933) in
  let w3 = bslice_put_u64_le_ret(b, 175152, 8243105122543297581) in
  let w4 = bslice_put_u64_le_ret(b, 175160, 3345160105270000672) in
  let w5 = bslice_put_u64_le_ret(b, 175168, 8303547265477210986) in
  let w6 = bslice_put_u64_le_ret(b, 175176, 8030879308269512052) in
  let w7 = bslice_put_u64_le_ret(b, 175184, 2314885530817019502) in
  let w8 = bslice_put_u64_le_ret(b, 175192, 7311146993654308896) in
  let w9 = bslice_put_u64_le_ret(b, 175200, 8606710280961353517) in
  let w10 = bslice_put_u64_le_ret(b, 175208, 7378429390636740197) in
  let w11 = bslice_put_u64_le_ret(b, 175216, 7306087010452666473) in
  let w12 = bslice_put_u64_le_ret(b, 175224, 2323407112201776748) in
  let w13 = bslice_put_u64_le_ret(b, 175232, 8391162085809418812) in
  let w14 = bslice_put_u64_le_ret(b, 175240, 2308726403017959982) in
  let w15 = bslice_put_u64_le_ret(b, 175248, 7020584191467200544) in
  let w16 = bslice_put_u64_le_ret(b, 175256, 8459843869712214388) in
  let w17 = bslice_put_u64_le_ret(b, 175264, 8246782937432993126) in
  let w18 = bslice_put_u64_le_ret(b, 175272, 7237123231217643109) in
  let w19 = bslice_put_u64_le_ret(b, 175280, 4496410364949195877) in
  let w20 = bslice_put_u64_le_ret(b, 175288, 8315181416903228448) in
  let w21 = bslice_put_u64_le_ret(b, 175296, 738148813892103796) in
  let w22 = bslice_put_u64_le_ret(b, 175304, 7935377865776832544) in
  let w23 = bslice_put_u64_le_ret(b, 175312, 7450974022309344353) in
  let w24 = bslice_put_u64_le_ret(b, 175320, 4332574370777884277) in
  let w25 = bslice_put_u64_le_ret(b, 175328, 7450975151600201581) in
  let w26 = bslice_put_u64_le_ret(b, 175336, 8171062701498197621) in
  let w27 = bslice_put_u64_le_ret(b, 175344, 8030879308286485877) in
  let w28 = bslice_put_u64_le_ret(b, 175352, 2314885530817019502) in
  let w29 = bslice_put_u64_le_ret(b, 175360, 7311146993654308896) in
  let w30 = bslice_put_u64_le_ret(b, 175368, 7955940134806316845) in
  let w31 = bslice_put_u64_le_ret(b, 175376, 7306087010452664166) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_help_tail_5(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 175384, 2323407112201776748) in
  let w1 = bslice_put_u64_le_ret(b, 175392, 8030883942551596379) in
  let w2 = bslice_put_u64_le_ret(b, 175400, 2314885530453373810) in
  let w3 = bslice_put_u64_le_ret(b, 175408, 8532478930838364192) in
  let w4 = bslice_put_u64_le_ret(b, 175416, 8083229560631930213) in
  let w5 = bslice_put_u64_le_ret(b, 175424, 4332590811782475634) in
  let w6 = bslice_put_u64_le_ret(b, 175432, 7450975151600201581) in
  let w7 = bslice_put_u64_le_ret(b, 175440, 8171062701498197621) in
  let w8 = bslice_put_u64_le_ret(b, 175448, 8030879308286485877) in
  let w9 = bslice_put_u64_le_ret(b, 175456, 2314885530817019502) in
  let w10 = bslice_put_u64_le_ret(b, 175464, 7311146993654308896) in
  let w11 = bslice_put_u64_le_ret(b, 175472, 7306858838511544109) in
  let w12 = bslice_put_u64_le_ret(b, 175480, 4332574392055915886) in
  let w13 = bslice_put_u64_le_ret(b, 175488, 7450975151600201581) in
  let w14 = bslice_put_u64_le_ret(b, 175496, 8171062701498197621) in
  let w15 = bslice_put_u64_le_ret(b, 175504, 8030879308286485877) in
  let w16 = bslice_put_u64_le_ret(b, 175512, 2314885530817019502) in
  let w17 = bslice_put_u64_le_ret(b, 175520, 7311146993654308896) in
  let w18 = bslice_put_u64_le_ret(b, 175528, 7147882681004223533) in
  let w19 = bslice_put_u64_le_ret(b, 175536, 8100677641950149664) in
  let w20 = bslice_put_u64_le_ret(b, 175544, 7955998168388102511) in
  let w21 = bslice_put_u64_le_ret(b, 175552, 7954882443255488574) in
  let w22 = bslice_put_u64_le_ret(b, 175560, 7955998168353962601) in
  let w23 = bslice_put_u64_le_ret(b, 175568, 8101253842009333822) in
  let w24 = bslice_put_u64_le_ret(b, 175576, 8031093708334055028) in
  let w25 = bslice_put_u64_le_ret(b, 175584, 2332106083330319723) in
  let w26 = bslice_put_u64_le_ret(b, 175592, 7308044090248867163) in
  let w27 = bslice_put_u64_le_ret(b, 175600, 6729905483401946222) in
  let w28 = bslice_put_u64_le_ret(b, 175608, 7162263158347619104) in
  let w29 = bslice_put_u64_le_ret(b, 175616, 8246126576403051637) in
  let w30 = bslice_put_u64_le_ret(b, 175624, 8105463816233513061) in
  let w31 = bslice_put_u64_le_ret(b, 175632, 3270850771313255794) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_help_tail_6(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 175640, 7310028825007714152) in
  let w1 = bslice_put_u64_le_ret(b, 175648, 7309955054397710704) in
  let w2 = bslice_put_u64_le_ret(b, 175656, 7240790318401218931) in
  let w3 = bslice_put_u64_le_ret(b, 175664, 2332129486505602681) in
  let w4 = bslice_put_u64_le_ret(b, 175672, 8245929725129469275) in
  let w5 = bslice_put_u64_le_ret(b, 175680, 8387223562211175801) in
  let w6 = bslice_put_u64_le_ret(b, 175688, 2332111739280769568) in
  let w7 = bslice_put_u64_le_ret(b, 175696, 7523097587057765723) in
  let w8 = bslice_put_u64_le_ret(b, 175704, 8386104319403240820) in
  let w9 = bslice_put_u64_le_ret(b, 175712, 6566350946914364960) in
  let w10 = bslice_put_u64_le_ret(b, 175720, 3274246050619534637) in
  let w11 = bslice_put_u64_le_ret(b, 175728, 746839014261811571) in
  let w12 = bslice_put_u64_le_ret(b, 175736, 7863320271738904608) in
  let w13 = bslice_put_u64_le_ret(b, 175744, 7957695015158966121) in
  let w14 = bslice_put_u64_le_ret(b, 175752, 7871201907189772333) in
  let w15 = bslice_put_u64_le_ret(b, 175760, 4500348806997044833) in
  let w16 = bslice_put_u64_le_ret(b, 175768, 2332131698346973984) in
  let w17 = bslice_put_u64_le_ret(b, 175776, 8243107317368565083) in
  let w18 = bslice_put_u64_le_ret(b, 175784, 3273676473566326829) in
  let w19 = bslice_put_u64_le_ret(b, 175792, 2308760509185292660) in
  let w20 = bslice_put_u64_le_ret(b, 175800, 7596763468793913376) in
  let w21 = bslice_put_u64_le_ret(b, 175808, 3273676477859721831) in
  let w22 = bslice_put_u64_le_ret(b, 175816, 8030828670369950054) in
  let w23 = bslice_put_u64_le_ret(b, 175824, 8967639025643123317) in
  let w24 = bslice_put_u64_le_ret(b, 175832, 8083509858973085555) in
  let w25 = bslice_put_u64_le_ret(b, 175840, 7164793139668991609) in
  let w26 = bslice_put_u64_le_ret(b, 175848, 3268241540244269428) in
  let w27 = bslice_put_u64_le_ret(b, 175856, 8083242686035683629) in
  let w28 = bslice_put_u64_le_ret(b, 175864, 8751669928226485369) in
  let w29 = bslice_put_u64_le_ret(b, 175872, 2314885437358040432) in
  let w30 = bslice_put_u64_le_ret(b, 175880, 8243673560336310304) in
  let w31 = bslice_put_u64_le_ret(b, 175888, 7311080997421413473) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) != 999999999 ? b : b;

effect(mmap)
fn init_help_tail_7(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 175896, 8030828670705101170) in
  let w1 = bslice_put_u64_le_ret(b, 175904, 8967639025643123317) in
  let w2 = bslice_put_u64_le_ret(b, 175912, 8083509858973085555) in
  let w3 = bslice_put_u64_le_ret(b, 175920, 7164793139148897913) in
  let w4 = bslice_put_u64_le_ret(b, 175928, 7150625760870361460) in
  let w5 = bslice_put_u64_le_ret(b, 175936, 8030879308268794721) in
  let w6 = bslice_put_u64_le_ret(b, 175944, 7955939889552309870) in
  let w7 = bslice_put_u64_le_ret(b, 175952, 7526774399948711270) in
  let w8 = bslice_put_u64_le_ret(b, 175960, 8315175953951977071) in
  let w9 = bslice_put_u64_le_ret(b, 175968, 2653) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) != 999999999 ? b : b;

effect(mmap)
fn init_ext2_pool(b:int) -> int =
  let _q0 = init_ext2_pool_0(b) in
  let _q1 = init_ext2_pool_1(b) in
  let _q2 = init_ext2_pool_2(b) in
  let _q3 = init_ext2_pool_3(b) in
  let _q4 = init_ext2_pool_4(b) in
  let _q5 = init_ext2_pool_5(b) in
  let _q6 = init_ext2_pool_6(b) in
  let _q7 = init_ext2_pool_7(b) in
  let _q8 = init_ext2_pool_8(b) in
  let _ht0 = init_help_tail_0(b) in
  let _ht1 = init_help_tail_1(b) in
  let _ht2 = init_help_tail_2(b) in
  let _ht3 = init_help_tail_3(b) in
  let _ht4 = init_help_tail_4(b) in
  let _ht5 = init_help_tail_5(b) in
  let _ht6 = init_help_tail_6(b) in
  let _ht7 = init_help_tail_7(b) in
  (_q0 + _q1 + _q2 + _q3 + _q4 + _q5 + _q6 + _q7 + _q8 + _ht0 + _ht1 + _ht2 + _ht3 + _ht4 + _ht5 + _ht6 + _ht7) != 999999999 ? b : b;

// --- Core runtime link helpers (zero-libc pure-GS) ---
effect(mmap, proc)
fn step_copy_shifted_argv(b:int, k:int) -> int =
  let start_idx = bslice_get_u64_le(b, 198000) in
  let total = bslice_get_u64_le(b, 198008) in
  let idx = start_idx + k in
  idx >= total ? b : (
    let dst = 180224 + (k + 1) * 1024 in
    let l = load_argv(b, idx, dst, 1024) in
    l < 0 ? b : bslice_put_u64_le_ret(b, 196608 + (k + 1) * 8, b + dst)
  );

effect(mmap, proc, openat, fstat, read, write, close)
fn exec_pure_gs_elf(b:int, elf_off:int, argc:int, start_idx:int, err_off:int, err_len:int) -> int =
  let cp0 = copy_cstr(b, 180224, elf_off, 1024) in
  cp0 < 0 ? (put_e(b, err_off, err_len) != 999999999 ? 127 : 127) : (
    has_dotdot(b, 180224) != 0 ? (put_e(b, err_off, err_len) != 999999999 ? 127 : 127) : (
      let fd = fx_open_nf(b + 180224) in
      fd < 0 ? (put_e(b, err_off, err_len) != 999999999 ? 127 : 127) : (
        let z4 = zero_mem(b, 197000, 144) in
        let fs = fx_fstat(fd, z4 + 197000) in
        fs < 0 ? ((fx_close(fd) + put_e(b, err_off, err_len)) != 999999999 ? 127 : 127) : (
          let sm = buf_byte(z4, 197024) | (buf_byte(z4, 197025) << 8) | (buf_byte(z4, 197026) << 16) | (buf_byte(z4, 197027) << 24) in
          (sm & 61440) != 32768 ? ((fx_close(fd) + put_e(b, err_off, err_len)) != 999999999 ? 127 : 127) : (
            let z5 = zero_mem(z4, 197152, 4) in
            let r = fx_read(fd, z5 + 197152, 4) in
            let cl = r != 999999999 ? fx_close(fd) : (0 - 1) in
            (cl != 999999999 && (r != 4 || buf_byte(z5, 197152) != 127 || buf_byte(z5, 197152 + 1) != 69 || buf_byte(z5, 197152 + 2) != 76 || buf_byte(z5, 197152 + 3) != 70)) ? (
              put_e(b, err_off, err_len) != 999999999 ? 127 : 127
            ) : (
              let n_extra = argc > start_idx ? (argc - start_idx) : 0 in
              let n_cap = n_extra > 14 ? 14 : n_extra in
              let s0 = bslice_put_u64_le_ret(z5, 198000, start_idx) in
              let s1 = bslice_put_u64_le_ret(s0, 198008, start_idx + n_cap) in
              let s2 = bslice_put_u64_le_ret(s1, 196608, s1 + 180224) in
              let s3 = iterate(step_copy_shifted_argv, n_cap, s2) in
              let s4 = bslice_put_u64_le_ret(s3, 196608 + (n_cap + 1) * 8, 0) in
              let s5 = bslice_put_u64_le_ret(s4, 196800, 0) in
              let ex = fx_execve(s5 + 180224, s5 + 196608, s5 + 196800) in
              (ex + put_e(b, err_off, err_len)) != 999999999 ? 127 : 127
            )
          )
        )
      )
    )
  );


// --- Stateful work / evolution / migration helpers (pure-GS zero-libc) ---
effect(mmap)
fn init_stateful_pool_0(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 200000, 2336936577129475669) in
  let w1 = bslice_put_u64_le_ret(b, 200008, 2338620986111386994) in
  let w2 = bslice_put_u64_le_ret(b, 200016, 2322295433015421286) in
  let w3 = bslice_put_u64_le_ret(b, 200024, 7953764182689868103) in
  let w4 = bslice_put_u64_le_ret(b, 200032, 7596848471616743523) in
  let w5 = bslice_put_u64_le_ret(b, 200040, 8675375872919806068) in
  let w6 = bslice_put_u64_le_ret(b, 200048, 8223692085299144052) in
  let w7 = bslice_put_u64_le_ret(b, 200056, 6998720764907057253) in
  let w8 = bslice_put_u64_le_ret(b, 200064, 7935470565364622706) in
  let w9 = bslice_put_u64_le_ret(b, 200072, 8458077195328910433) in
  let w10 = bslice_put_u64_le_ret(b, 200080, 754762408801560692) in
  let w11 = bslice_put_u64_le_ret(b, 200088, 0) in
  let w12 = bslice_put_u64_le_ret(b, 200096, 2477381552340955938) in
  let w13 = bslice_put_u64_le_ret(b, 200104, 0) in
  let w14 = bslice_put_u64_le_ret(b, 200112, 7310583690417932923) in
  let w15 = bslice_put_u64_le_ret(b, 200120, 3196811504475337581) in
  let w16 = bslice_put_u64_le_ret(b, 200128, 7022360263556866058) in
  let w17 = bslice_put_u64_le_ret(b, 200136, 2308706344191533676) in
  let w18 = bslice_put_u64_le_ret(b, 200144, 8387236764689834528) in
  let w19 = bslice_put_u64_le_ret(b, 200152, 2314861393370692130) in
  let w20 = bslice_put_u64_le_ret(b, 200160, 7597125488588714530) in
  let w21 = bslice_put_u64_le_ret(b, 200168, 733013754326968174) in
  let w22 = bslice_put_u64_le_ret(b, 200176, 8316308364994945056) in
  let w23 = bslice_put_u64_le_ret(b, 200184, 734122173319245673) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 200192, 2685) in
  let w1 = bslice_put_u64_le_ret(b, 200200, 7521982393043913339) in
  let w2 = bslice_put_u64_le_ret(b, 200208, 7431537769171742053) in
  let w3 = bslice_put_u64_le_ret(b, 200216, 8227906526269091187) in
  let w4 = bslice_put_u64_le_ret(b, 200224, 3271974472196125541) in
  let w5 = bslice_put_u64_le_ret(b, 200232, 3564086128738919788) in
  let w6 = bslice_put_u64_le_ret(b, 200240, 8531262590495108130) in
  let w7 = bslice_put_u64_le_ret(b, 200248, 2482168890276539489) in
  let w8 = bslice_put_u64_le_ret(b, 200256, 3834926340430241850) in
  let w9 = bslice_put_u64_le_ret(b, 200264, 3474865974181771364) in
  let w10 = bslice_put_u64_le_ret(b, 200272, 4051323458034937909) in
  let w11 = bslice_put_u64_le_ret(b, 200280, 7365416614821705828) in
  let w12 = bslice_put_u64_le_ret(b, 200288, 7076898162278031922) in
  let w13 = bslice_put_u64_le_ret(b, 200296, 4122027539569074483) in
  let w14 = bslice_put_u64_le_ret(b, 200304, 7004846963516716342) in
  let w15 = bslice_put_u64_le_ret(b, 200312, 4051099157726770788) in
  let w16 = bslice_put_u64_le_ret(b, 200320, 2314861393137252665) in
  let w17 = bslice_put_u64_le_ret(b, 200328, 8317129738655724322) in
  let w18 = bslice_put_u64_le_ret(b, 200336, 2314861393370692130) in
  let w19 = bslice_put_u64_le_ret(b, 200344, 7164780006066447394) in
  let w20 = bslice_put_u64_le_ret(b, 200352, 4189037482972627828) in
  let w21 = bslice_put_u64_le_ret(b, 200360, 7143307280944738336) in
  let w22 = bslice_put_u64_le_ret(b, 200368, 7008573462615847541) in
  let w23 = bslice_put_u64_le_ret(b, 200376, 3184080370609120627) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 200384, 7022360263556866058) in
  let w1 = bslice_put_u64_le_ret(b, 200392, 2308706344191533676) in
  let w2 = bslice_put_u64_le_ret(b, 200400, 8387236764689834528) in
  let w3 = bslice_put_u64_le_ret(b, 200408, 2314861393370692130) in
  let w4 = bslice_put_u64_le_ret(b, 200416, 7597125488588714530) in
  let w5 = bslice_put_u64_le_ret(b, 200424, 733013754326968174) in
  let w6 = bslice_put_u64_le_ret(b, 200432, 8317415637477629984) in
  let w7 = bslice_put_u64_le_ret(b, 200440, 2308706538453219874) in
  let w8 = bslice_put_u64_le_ret(b, 200448, 2478510793649496608) in
  let w9 = bslice_put_u64_le_ret(b, 200456, 8243121559043186746) in
  let w10 = bslice_put_u64_le_ret(b, 200464, 7017575154563966326) in
  let w11 = bslice_put_u64_le_ret(b, 200472, 7308895138223562860) in
  let w12 = bslice_put_u64_le_ret(b, 200480, 7598452624910283365) in
  let w13 = bslice_put_u64_le_ret(b, 200488, 8243593323036634727) in
  let w14 = bslice_put_u64_le_ret(b, 200496, 8746589041877611887) in
  let w15 = bslice_put_u64_le_ret(b, 200504, 7164780006066447392) in
  let w16 = bslice_put_u64_le_ret(b, 200512, 7234303221205311604) in
  let w17 = bslice_put_u64_le_ret(b, 200520, 2318917737707037472) in
  let w18 = bslice_put_u64_le_ret(b, 200528, 7164775612281090630) in
  let w19 = bslice_put_u64_le_ret(b, 200536, 8390045716468801657) in
  let w20 = bslice_put_u64_le_ret(b, 200544, 8388361561057882912) in
  let w21 = bslice_put_u64_le_ret(b, 200552, 7381240851581643897) in
  let w22 = bslice_put_u64_le_ret(b, 200560, 7306000097029287712) in
  let w23 = bslice_put_u64_le_ret(b, 200568, 8245844818041988454) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_3(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 200576, 7164775539133539616) in
  let w1 = bslice_put_u64_le_ret(b, 200584, 6998721782646841445) in
  let w2 = bslice_put_u64_le_ret(b, 200592, 8391162025513153312) in
  let w3 = bslice_put_u64_le_ret(b, 200600, 8390048297554830437) in
  let w4 = bslice_put_u64_le_ret(b, 200608, 8031924140501067112) in
  let w5 = bslice_put_u64_le_ret(b, 200616, 2308706284300626802) in
  let w6 = bslice_put_u64_le_ret(b, 200624, 7598532953533194784) in
  let w7 = bslice_put_u64_le_ret(b, 200632, 9010066919480520303) in
  let w8 = bslice_put_u64_le_ret(b, 200640, 10) in
  let w9 = bslice_put_u64_le_ret(b, 200648, 7521982393043913339) in
  let w10 = bslice_put_u64_le_ret(b, 200656, 7431537769171742053) in
  let w11 = bslice_put_u64_le_ret(b, 200664, 7147042615700172147) in
  let w12 = bslice_put_u64_le_ret(b, 200672, 8751735899025141103) in
  let w13 = bslice_put_u64_le_ret(b, 200680, 3270005229758144813) in
  let w14 = bslice_put_u64_le_ret(b, 200688, 2459000624606490998) in
  let w15 = bslice_put_u64_le_ret(b, 200696, 8031151192465831525) in
  let w16 = bslice_put_u64_le_ret(b, 200704, 7291386217398674034) in
  let w17 = bslice_put_u64_le_ret(b, 200712, 3760894032153425208) in
  let w18 = bslice_put_u64_le_ret(b, 200720, 3546692876114407481) in
  let w19 = bslice_put_u64_le_ret(b, 200728, 3991092197476022329) in
  let w20 = bslice_put_u64_le_ret(b, 200736, 3558461847553336887) in
  let w21 = bslice_put_u64_le_ret(b, 200744, 7076617796191478326) in
  let w22 = bslice_put_u64_le_ret(b, 200752, 3977582695620688180) in
  let w23 = bslice_put_u64_le_ret(b, 200760, 7293691953783529782) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_4(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 200768, 732998455638177848) in
  let w1 = bslice_put_u64_le_ret(b, 200776, 8316308364994945056) in
  let w2 = bslice_put_u64_le_ret(b, 200784, 3184080370608795497) in
  let w3 = bslice_put_u64_le_ret(b, 200792, 7022360263556866058) in
  let w4 = bslice_put_u64_le_ret(b, 200800, 2308706344191533676) in
  let w5 = bslice_put_u64_le_ret(b, 200808, 7020389940116660768) in
  let w6 = bslice_put_u64_le_ret(b, 200816, 3184080370608073076) in
  let w7 = bslice_put_u64_le_ret(b, 200824, 8232995056196263946) in
  let w8 = bslice_put_u64_le_ret(b, 200832, 3205853888102162789) in
  let w9 = bslice_put_u64_le_ret(b, 200840, 7152131145627344906) in
  let w10 = bslice_put_u64_le_ret(b, 200848, 8872155185475971444) in
  let w11 = bslice_put_u64_le_ret(b, 200856, 7381155835655367805) in
  let w12 = bslice_put_u64_le_ret(b, 200864, 3467835632731386726) in
  let w13 = bslice_put_u64_le_ret(b, 200872, 7882832213675346476) in
  let w14 = bslice_put_u64_le_ret(b, 200880, 4189024327320889697) in
  let w15 = bslice_put_u64_le_ret(b, 200888, 7575652845172305952) in
  let w16 = bslice_put_u64_le_ret(b, 200896, 6566312176346031476) in
  let w17 = bslice_put_u64_le_ret(b, 200904, 7166108953448426589) in
  let w18 = bslice_put_u64_le_ret(b, 200912, 4909521977844527215) in
  let w19 = bslice_put_u64_le_ret(b, 200920, 7358992178064487013) in
  let w20 = bslice_put_u64_le_ret(b, 200928, 2334386829831008114) in
  let w21 = bslice_put_u64_le_ret(b, 200936, 7953674066775469932) in
  let w22 = bslice_put_u64_le_ret(b, 200944, 8390891584407281764) in

  let w23 = bslice_put_u64_le_ret(b, 200952, 7306080452725466213) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_5(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 200960, 8097879392239575918) in
  let w1 = bslice_put_u64_le_ret(b, 200968, 2336086654250397288) in
  let w2 = bslice_put_u64_le_ret(b, 200976, 8103505641670210409) in
  let w3 = bslice_put_u64_le_ret(b, 200984, 7017488350082786405) in
  let w4 = bslice_put_u64_le_ret(b, 200992, 2336349386296946542) in
  let w5 = bslice_put_u64_le_ret(b, 201000, 7809558844407839092) in
  let w6 = bslice_put_u64_le_ret(b, 201008, 8532478930843755892) in
  let w7 = bslice_put_u64_le_ret(b, 201016, 7306922674572245861) in
  let w8 = bslice_put_u64_le_ret(b, 201024, 6998720739086529651) in
  let w9 = bslice_put_u64_le_ret(b, 201032, 7018142473870402930) in
  let w10 = bslice_put_u64_le_ret(b, 201040, 8318255607306543986) in
  let w11 = bslice_put_u64_le_ret(b, 201048, 8246126602173161516) in
  let w12 = bslice_put_u64_le_ret(b, 201056, 7214879230518521711) in
  let w13 = bslice_put_u64_le_ret(b, 201064, 8007527081185732197) in
  let w14 = bslice_put_u64_le_ret(b, 201072, 7809631459536740466) in
  let w15 = bslice_put_u64_le_ret(b, 201080, 7526485182236815136) in
  let w16 = bslice_put_u64_le_ret(b, 201088, 2952232243720297) in
  let w17 = bslice_put_u64_le_ret(b, 201096, 7521982393043913339) in
  let w18 = bslice_put_u64_le_ret(b, 201104, 7431537769171742053) in
  let w19 = bslice_put_u64_le_ret(b, 201112, 7723503368003595635) in
  let w20 = bslice_put_u64_le_ret(b, 201120, 7306919307206160238) in
  let w21 = bslice_put_u64_le_ret(b, 201128, 8751735890100187437) in
  let w22 = bslice_put_u64_le_ret(b, 201136, 2314861393136940589) in
  let w23 = bslice_put_u64_le_ret(b, 201144, 8386113089492641058) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_6(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 201152, 3473720209395839599) in
  let w1 = bslice_put_u64_le_ret(b, 201160, 3558180398380169317) in
  let w2 = bslice_put_u64_le_ret(b, 201168, 4062916673520286004) in
  let w3 = bslice_put_u64_le_ret(b, 201176, 7148678499836377393) in
  let w4 = bslice_put_u64_le_ret(b, 201184, 7075773361886213943) in
  let w5 = bslice_put_u64_le_ret(b, 201192, 3833236601482393137) in
  let w6 = bslice_put_u64_le_ret(b, 201200, 3690246024870835298) in
  let w7 = bslice_put_u64_le_ret(b, 201208, 4063988723918911031) in
  let w8 = bslice_put_u64_le_ret(b, 201216, 3180163906278013029) in
  let w9 = bslice_put_u64_le_ret(b, 201224, 7599372962107498506) in
  let w10 = bslice_put_u64_le_ret(b, 201232, 3467835632631376243) in
  let w11 = bslice_put_u64_le_ret(b, 201240, 8390052320731204140) in
  let w12 = bslice_put_u64_le_ret(b, 201248, 733013754326969441) in
  let w13 = bslice_put_u64_le_ret(b, 201256, 7955973201436221472) in
  let w14 = bslice_put_u64_le_ret(b, 201264, 733098807129678436) in
  let w15 = bslice_put_u64_le_ret(b, 201272, 7310299210289651744) in
  let w16 = bslice_put_u64_le_ret(b, 201280, 2308706344191533684) in
  let w17 = bslice_put_u64_le_ret(b, 201288, 7955997339208000032) in
  let w18 = bslice_put_u64_le_ret(b, 201296, 3184080370608336489) in
  let w19 = bslice_put_u64_le_ret(b, 201304, 7882834717674840074) in
  let w20 = bslice_put_u64_le_ret(b, 201312, 733063485318636147) in
  let w21 = bslice_put_u64_le_ret(b, 201320, 7309464668146376736) in
  let w22 = bslice_put_u64_le_ret(b, 201328, 7598246864632166946) in
  let w23 = bslice_put_u64_le_ret(b, 201336, 7599372962078418294) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_7(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 201344, 8245933070941714277) in
  let w1 = bslice_put_u64_le_ret(b, 201352, 8315168235715458420) in
  let w2 = bslice_put_u64_le_ret(b, 201360, 8247252502080004140) in
  let w3 = bslice_put_u64_le_ret(b, 201368, 8245918788854772853) in
  let w4 = bslice_put_u64_le_ret(b, 201376, 8246782798831973221) in
  let w5 = bslice_put_u64_le_ret(b, 201384, 7526747998566772325) in
  let w6 = bslice_put_u64_le_ret(b, 201392, 7809632533412408677) in
  let w7 = bslice_put_u64_le_ret(b, 201400, 8390321989971440160) in
  let w8 = bslice_put_u64_le_ret(b, 201408, 8031170932064136307) in
  let w9 = bslice_put_u64_le_ret(b, 201416, 7309940795038198130) in
  let w10 = bslice_put_u64_le_ret(b, 201424, 2318354852128318819) in
  let w11 = bslice_put_u64_le_ret(b, 201432, 8030029676445724257) in
  let w12 = bslice_put_u64_le_ret(b, 201440, 7018135580217537650) in
  let w13 = bslice_put_u64_le_ret(b, 201448, 8389754676365653363) in
  let w14 = bslice_put_u64_le_ret(b, 201456, 7214878162162294899) in
  let w15 = bslice_put_u64_le_ret(b, 201464, 2338603432378921833) in
  let w16 = bslice_put_u64_le_ret(b, 201472, 7305804402280461925) in
  let w17 = bslice_put_u64_le_ret(b, 201480, 3347130481645941536) in
  let w18 = bslice_put_u64_le_ret(b, 201488, 7956004993090276640) in
  let w19 = bslice_put_u64_le_ret(b, 201496, 8241987967223341159) in
  let w20 = bslice_put_u64_le_ret(b, 201504, 7310589519812650085) in
  let w21 = bslice_put_u64_le_ret(b, 201512, 7935465019258664056) in
  let w22 = bslice_put_u64_le_ret(b, 201520, 7089075327424558191) in
  let w23 = bslice_put_u64_le_ret(b, 201528, 7306080083414051180) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_8(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 201536, 8079576897038152814) in
  let w1 = bslice_put_u64_le_ret(b, 201544, 2336349386297276776) in
  let w2 = bslice_put_u64_le_ret(b, 201552, 7233184987983540087) in
  let w3 = bslice_put_u64_le_ret(b, 201560, 7809648991118831219) in
  let w4 = bslice_put_u64_le_ret(b, 201568, 7809645717553440108) in
  let w5 = bslice_put_u64_le_ret(b, 201576, 7809558848919904371) in
  let w6 = bslice_put_u64_le_ret(b, 201584, 8532478930843755892) in
  let w7 = bslice_put_u64_le_ret(b, 201592, 2338616625288999781) in
  let w8 = bslice_put_u64_le_ret(b, 201600, 7142830391067374192) in
  let w9 = bslice_put_u64_le_ret(b, 201608, 7163367052004322927) in
  let w10 = bslice_put_u64_le_ret(b, 201616, 5629550607522031988) in
  let w11 = bslice_put_u64_le_ret(b, 201624, 8603398620390236271) in
  let w12 = bslice_put_u64_le_ret(b, 201632, 7598539525067465760) in
  let w13 = bslice_put_u64_le_ret(b, 201640, 2338053341641140596) in
  let w14 = bslice_put_u64_le_ret(b, 201648, 7598543892949132656) in
  let w15 = bslice_put_u64_le_ret(b, 201656, 2334397743343300207) in
  let w16 = bslice_put_u64_le_ret(b, 201664, 3342908318323664995) in
  let w17 = bslice_put_u64_le_ret(b, 201672, 175966754) in
  let w18 = bslice_put_u64_le_ret(b, 201680, 7022364309382498939) in
  let w19 = bslice_put_u64_le_ret(b, 201688, 7935940927438419316) in
  let w20 = bslice_put_u64_le_ret(b, 201696, 7020389940116663663) in
  let w21 = bslice_put_u64_le_ret(b, 201704, 7742373267056585076) in
  let w22 = bslice_put_u64_le_ret(b, 201712, 7309942666547571746) in
  let w23 = bslice_put_u64_le_ret(b, 201720, 4189032028197579126) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_9(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 201728, 45047492640) in
  let w1 = bslice_put_u64_le_ret(b, 201736, 7018360988809241211) in
  let w2 = bslice_put_u64_le_ret(b, 201744, 8246765065116939116) in
  let w3 = bslice_put_u64_le_ret(b, 201752, 5716832790299964015) in
  let w4 = bslice_put_u64_le_ret(b, 201760, 5719376154223465804) in
  let w5 = bslice_put_u64_le_ret(b, 201768, 5786357298881257296) in
  let w6 = bslice_put_u64_le_ret(b, 201776, 4995142160301906260) in
  let w7 = bslice_put_u64_le_ret(b, 201784, 5138124782596083807) in
  let w8 = bslice_put_u64_le_ret(b, 201792, 5494759135894260319) in
  let w9 = bslice_put_u64_le_ret(b, 201800, 2466321612234959906) in
  let w10 = bslice_put_u64_le_ret(b, 201808, 0) in
  let w11 = bslice_put_u64_le_ret(b, 201816, 7598263538819410978) in
  let w12 = bslice_put_u64_le_ret(b, 201824, 975336293) in
  let w13 = bslice_put_u64_le_ret(b, 201832, 2685) in
  let w14 = bslice_put_u64_le_ret(b, 201840, 7018360988809241211) in
  let w15 = bslice_put_u64_le_ret(b, 201848, 8246765065116939116) in
  let w16 = bslice_put_u64_le_ret(b, 201856, 5716832790299964015) in
  let w17 = bslice_put_u64_le_ret(b, 201864, 6007606530375177548) in
  let w18 = bslice_put_u64_le_ret(b, 201872, 5714581252666969940) in
  let w19 = bslice_put_u64_le_ret(b, 201880, 7021149392020459077) in
  let w20 = bslice_put_u64_le_ret(b, 201888, 147004221556) in
  let w21 = bslice_put_u64_le_ret(b, 201896, 1684957542) in
  let w22 = bslice_put_u64_le_ret(b, 201904, 7521981565278315890) in
  let w23 = bslice_put_u64_le_ret(b, 201912, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_10(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 201920, 107083976763233) in
  let w1 = bslice_put_u64_le_ret(b, 201928, 34186468320703857) in
  let w2 = bslice_put_u64_le_ret(b, 201936, 28538298380477537) in
  let w3 = bslice_put_u64_le_ret(b, 201944, 8458438990455795555) in
  let w4 = bslice_put_u64_le_ret(b, 201952, 25972) in
  let w5 = bslice_put_u64_le_ret(b, 201960, 465490768500) in
  let w6 = bslice_put_u64_le_ret(b, 201968, 28555895112692336) in
  let w7 = bslice_put_u64_le_ret(b, 201976, 7308613710341240933) in
  let w8 = bslice_put_u64_le_ret(b, 201984, 29806) in
  let w9 = bslice_put_u64_le_ret(b, 201992, 133480762729846) in
  let w10 = bslice_put_u64_le_ret(b, 202000, 28559206348186223) in
  let w11 = bslice_put_u64_le_ret(b, 202008, 128017497353833) in
  let w12 = bslice_put_u64_le_ret(b, 202016, 131277444769138) in
  let w13 = bslice_put_u64_le_ret(b, 202024, 32783474438860643) in
  let w14 = bslice_put_u64_le_ret(b, 202032, 28259048196171122) in
  let w15 = bslice_put_u64_le_ret(b, 202040, 28554735471390563) in
  let w16 = bslice_put_u64_le_ret(b, 202048, 7628135) in
  let w17 = bslice_put_u64_le_ret(b, 202056, 128034844735589) in
  let w18 = bslice_put_u64_le_ret(b, 202064, 128034844732777) in
  let w19 = bslice_put_u64_le_ret(b, 202072, 3271706165590122851) in
  let w20 = bslice_put_u64_le_ret(b, 202080, 128034844732777) in
  let w21 = bslice_put_u64_le_ret(b, 202088, 7450191200112307819) in
  let w22 = bslice_put_u64_le_ret(b, 202096, 8316297357049212261) in
  let w23 = bslice_put_u64_le_ret(b, 202104, 104) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_11(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 202112, 3271706165590122851) in
  let w1 = bslice_put_u64_le_ret(b, 202120, 461229090915) in
  let w2 = bslice_put_u64_le_ret(b, 202128, 1668184435) in
  let w3 = bslice_put_u64_le_ret(b, 202136, 8243121332001531248) in
  let w4 = bslice_put_u64_le_ret(b, 202144, 25974) in
  let w5 = bslice_put_u64_le_ret(b, 202152, 121398885639538) in
  let w6 = bslice_put_u64_le_ret(b, 202160, 3271706165590122851) in
  let w7 = bslice_put_u64_le_ret(b, 202168, 128034844735589) in
  let w8 = bslice_put_u64_le_ret(b, 202176, 8028075772644649325) in
  let w9 = bslice_put_u64_le_ret(b, 202184, 121364710174062) in
  let w10 = bslice_put_u64_le_ret(b, 202192, 8028075772644649325) in
  let w11 = bslice_put_u64_le_ret(b, 202200, 111516299177326) in
  let w12 = bslice_put_u64_le_ret(b, 202208, 8028075772644649325) in
  let w13 = bslice_put_u64_le_ret(b, 202216, 8747795266263199086) in
  let w14 = bslice_put_u64_le_ret(b, 202224, 0) in
  let w15 = bslice_put_u64_le_ret(b, 202232, 3415246321998459751) in
  let w16 = bslice_put_u64_le_ret(b, 202240, 3275352116233728624) in
  let w17 = bslice_put_u64_le_ret(b, 202248, 12662) in
  let w18 = bslice_put_u64_le_ret(b, 202256, 7234316346693023813) in
  let w19 = bslice_put_u64_le_ret(b, 202264, 7306086967256770336) in
  let w20 = bslice_put_u64_le_ret(b, 202272, 8386658438904705071) in
  let w21 = bslice_put_u64_le_ret(b, 202280, 7597116742740047405) in
  let w22 = bslice_put_u64_le_ret(b, 202288, 44903392614) in
  let w23 = bslice_put_u64_le_ret(b, 202296, 7018360988809241211) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_12(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 202304, 8246765065116939116) in
  let w1 = bslice_put_u64_le_ret(b, 202312, 6218988546798285423) in
  let w2 = bslice_put_u64_le_ret(b, 202320, 5999150255080819777) in
  let w3 = bslice_put_u64_le_ret(b, 202328, 2472000464621622085) in
  let w4 = bslice_put_u64_le_ret(b, 202336, 2685) in
  let w5 = bslice_put_u64_le_ret(b, 202344, 7863349156589433685) in
  let w6 = bslice_put_u64_le_ret(b, 202352, 7957695015158966121) in
  let w7 = bslice_put_u64_le_ret(b, 202360, 7871201907189772333) in
  let w8 = bslice_put_u64_le_ret(b, 202368, 4500348806997044833) in
  let w9 = bslice_put_u64_le_ret(b, 202376, 746864629512559392) in
  let w10 = bslice_put_u64_le_ret(b, 202384, 0) in
  let w11 = bslice_put_u64_le_ret(b, 202392, 7863349156589433685) in
  let w12 = bslice_put_u64_le_ret(b, 202400, 7957695015158966121) in
  let w13 = bslice_put_u64_le_ret(b, 202408, 8303547432946984493) in
  let w14 = bslice_put_u64_le_ret(b, 202416, 8319325424655168879) in
  let w15 = bslice_put_u64_le_ret(b, 202424, 3343187641640121212) in
  let w16 = bslice_put_u64_le_ret(b, 202432, 7959380458016242032) in
  let w17 = bslice_put_u64_le_ret(b, 202440, 2917478664074339) in
  let w18 = bslice_put_u64_le_ret(b, 202448, 7863349156589433685) in
  let w19 = bslice_put_u64_le_ret(b, 202456, 7957695015158966121) in
  let w20 = bslice_put_u64_le_ret(b, 202464, 2340014084472534573) in
  let w21 = bslice_put_u64_le_ret(b, 202472, 3343187641640121148) in
  let w22 = bslice_put_u64_le_ret(b, 202480, 7165919078639235956) in
  let w23 = bslice_put_u64_le_ret(b, 202488, 7366798543168745061) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_13(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 202496, 4498655576504626805) in
  let w1 = bslice_put_u64_le_ret(b, 202504, 3347130494295948320) in
  let w2 = bslice_put_u64_le_ret(b, 202512, 11263257047914) in
  let w3 = bslice_put_u64_le_ret(b, 202520, 7521982393043913339) in
  let w4 = bslice_put_u64_le_ret(b, 202528, 7431537769171742053) in
  let w5 = bslice_put_u64_le_ret(b, 202536, 7867618556079451507) in
  let w6 = bslice_put_u64_le_ret(b, 202544, 7957695015158966121) in
  let w7 = bslice_put_u64_le_ret(b, 202552, 3564086107214475309) in
  let w8 = bslice_put_u64_le_ret(b, 202560, 7954801838191684642) in
  let w9 = bslice_put_u64_le_ret(b, 202568, 2459029315949324647) in
  let w10 = bslice_put_u64_le_ret(b, 202576, 7160555643686843239) in
  let w11 = bslice_put_u64_le_ret(b, 202584, 3180216902617033068) in
  let w12 = bslice_put_u64_le_ret(b, 202592, 7597116742772465674) in
  let w13 = bslice_put_u64_le_ret(b, 202600, 2459029316201309542) in
  let w14 = bslice_put_u64_le_ret(b, 202608, 0) in
  let w15 = bslice_put_u64_le_ret(b, 202616, 8746590947678759970) in
  let w16 = bslice_put_u64_le_ret(b, 202624, 35434058179956) in
  let w17 = bslice_put_u64_le_ret(b, 202632, 8747515645549087276) in
  let w18 = bslice_put_u64_le_ret(b, 202640, 540680819) in
  let w19 = bslice_put_u64_le_ret(b, 202648, 7956009110550350380) in
  let w20 = bslice_put_u64_le_ret(b, 202656, 138414289765) in
  let w21 = bslice_put_u64_le_ret(b, 202664, 8533870640667560492) in
  let w22 = bslice_put_u64_le_ret(b, 202672, 2459029315123568945) in
  let w23 = bslice_put_u64_le_ret(b, 202680, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_14(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 202688, 8391088052093201442) in
  let w1 = bslice_put_u64_le_ret(b, 202696, 2459029316184667233) in
  let w2 = bslice_put_u64_le_ret(b, 202704, 7234323038368525921) in
  let w3 = bslice_put_u64_le_ret(b, 202712, 175966754) in
  let w4 = bslice_put_u64_le_ret(b, 202720, 7521982393043913339) in
  let w5 = bslice_put_u64_le_ret(b, 202728, 7431537769171742053) in
  let w6 = bslice_put_u64_le_ret(b, 202736, 7867618556079451507) in
  let w7 = bslice_put_u64_le_ret(b, 202744, 7957695015158966121) in
  let w8 = bslice_put_u64_le_ret(b, 202752, 3564086068744119853) in
  let w9 = bslice_put_u64_le_ret(b, 202760, 7954801838191684642) in
  let w10 = bslice_put_u64_le_ret(b, 202768, 2459029315949324647) in
  let w11 = bslice_put_u64_le_ret(b, 202776, 7160555643686843239) in
  let w12 = bslice_put_u64_le_ret(b, 202784, 3180216902617033068) in
  let w13 = bslice_put_u64_le_ret(b, 202792, 7308332182695583754) in
  let w14 = bslice_put_u64_le_ret(b, 202800, 572537378) in
  let w15 = bslice_put_u64_le_ret(b, 202808, 8746590947678759970) in
  let w16 = bslice_put_u64_le_ret(b, 202816, 35434058179956) in
  let w17 = bslice_put_u64_le_ret(b, 202824, 7956009110550350380) in
  let w18 = bslice_put_u64_le_ret(b, 202832, 138414289765) in
  let w19 = bslice_put_u64_le_ret(b, 202840, 8533870640667560492) in
  let w20 = bslice_put_u64_le_ret(b, 202848, 2459029315123568945) in
  let w21 = bslice_put_u64_le_ret(b, 202856, 0) in
  let w22 = bslice_put_u64_le_ret(b, 202864, 8391088052093201442) in
  let w23 = bslice_put_u64_le_ret(b, 202872, 2459029316184667233) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_15(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 202880, 7310577382458617449) in
  let w1 = bslice_put_u64_le_ret(b, 202888, 45047489124) in
  let w2 = bslice_put_u64_le_ret(b, 202896, 7521982393043913339) in
  let w3 = bslice_put_u64_le_ret(b, 202904, 7431537769171742053) in
  let w4 = bslice_put_u64_le_ret(b, 202912, 7867618556079451507) in
  let w5 = bslice_put_u64_le_ret(b, 202920, 7957695015158966121) in
  let w6 = bslice_put_u64_le_ret(b, 202928, 7163369285386335789) in
  let w7 = bslice_put_u64_le_ret(b, 202936, 3564086107449160801) in
  let w8 = bslice_put_u64_le_ret(b, 202944, 7954801838191684642) in
  let w9 = bslice_put_u64_le_ret(b, 202952, 2459029315949324647) in
  let w10 = bslice_put_u64_le_ret(b, 202960, 7160555643686843239) in
  let w11 = bslice_put_u64_le_ret(b, 202968, 3180216902617033068) in
  let w12 = bslice_put_u64_le_ret(b, 202976, 7308332182695583754) in
  let w13 = bslice_put_u64_le_ret(b, 202984, 572537378) in
  let w14 = bslice_put_u64_le_ret(b, 202992, 8751376022282841122) in
  let w15 = bslice_put_u64_le_ret(b, 203000, 2459029316066828909) in
  let w16 = bslice_put_u64_le_ret(b, 203008, 0) in
  let w17 = bslice_put_u64_le_ret(b, 203016, 8751376022282841122) in
  let w18 = bslice_put_u64_le_ret(b, 203024, 7959390264704852589) in
  let w19 = bslice_put_u64_le_ret(b, 203032, 540680804) in
  let w20 = bslice_put_u64_le_ret(b, 203040, 8462108815257504300) in
  let w21 = bslice_put_u64_le_ret(b, 203048, 8315180351163294578) in
  let w22 = bslice_put_u64_le_ret(b, 203056, 2112034) in
  let w23 = bslice_put_u64_le_ret(b, 203064, 8314035385321654828) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_16(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 203072, 2482439370536285029) in
  let w1 = bslice_put_u64_le_ret(b, 203080, 8250) in
  let w2 = bslice_put_u64_le_ret(b, 203088, 8462108815257504300) in
  let w3 = bslice_put_u64_le_ret(b, 203096, 2479358456531084146) in
  let w4 = bslice_put_u64_le_ret(b, 203104, 2236474) in
  let w5 = bslice_put_u64_le_ret(b, 203112, 7017490165745200162) in
  let w6 = bslice_put_u64_le_ret(b, 203120, 2479358456532002163) in
  let w7 = bslice_put_u64_le_ret(b, 203128, 2236474) in
  let w8 = bslice_put_u64_le_ret(b, 203136, 8391088052093201442) in
  let w9 = bslice_put_u64_le_ret(b, 203144, 2459029316184667233) in
  let w10 = bslice_put_u64_le_ret(b, 203152, 3180214673650311526) in
  let w11 = bslice_put_u64_le_ret(b, 203160, 8314037927975854090) in
  let w12 = bslice_put_u64_le_ret(b, 203168, 6360527570540326511) in
  let w13 = bslice_put_u64_le_ret(b, 203176, 6867513658152665925) in
  let w14 = bslice_put_u64_le_ret(b, 203184, 6864697791541887298) in
  let w15 = bslice_put_u64_le_ret(b, 203192, 4919428642889614674) in
  let w16 = bslice_put_u64_le_ret(b, 203200, 175966754) in
  let w17 = bslice_put_u64_le_ret(b, 203208, 1702195828) in
  let w18 = bslice_put_u64_le_ret(b, 203216, 435728179558) in
  let w19 = bslice_put_u64_le_ret(b, 203224, 7018360988809241211) in
  let w20 = bslice_put_u64_le_ret(b, 203232, 8246765065116939116) in
  let w21 = bslice_put_u64_le_ret(b, 203240, 6071221880606585455) in
  let w22 = bslice_put_u64_le_ret(b, 203248, 5928239323057250120) in
  let w23 = bslice_put_u64_le_ret(b, 203256, 4992879356982083923) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_stateful_pool_17(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 203264, 2952335894860867) in
  (w0) != 999999999 ? b : b;

effect(mmap)
fn init_stateful_all(b:int) -> int =
  let _s0 = init_stateful_pool_0(b) in
  let _s1 = init_stateful_pool_1(b) in
  let _s2 = init_stateful_pool_2(b) in
  let _s3 = init_stateful_pool_3(b) in
  let _s4 = init_stateful_pool_4(b) in
  let _s5 = init_stateful_pool_5(b) in
  let _s6 = init_stateful_pool_6(b) in
  let _s7 = init_stateful_pool_7(b) in
  let _s8 = init_stateful_pool_8(b) in
  let _s9 = init_stateful_pool_9(b) in
  let _s10 = init_stateful_pool_10(b) in
  let _s11 = init_stateful_pool_11(b) in
  let _s12 = init_stateful_pool_12(b) in
  let _s13 = init_stateful_pool_13(b) in
  let _s14 = init_stateful_pool_14(b) in
  let _s15 = init_stateful_pool_15(b) in
  let _s16 = init_stateful_pool_16(b) in
  let _s17 = init_stateful_pool_17(b) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17) != 999999999 ? b : b;

effect(mmap)
fn step_ev_dir_inner(b:int, step:int) -> int =
  let pos = bslice_get_u64_le(b, 198056) in
  let nread = bslice_get_u64_le(b, 198064) in
  pos >= nread ? b : (
    let reclen = buf_byte(b, 131072 + pos + 16) | (buf_byte(b, 131072 + pos + 17) << 8) in
    let name_off = 131072 + pos + 19 in
    let npos = pos + (reclen > 0 ? reclen : nread) in
    let z0 = bslice_put_u64_le_ret(b, 198056, npos) in
    let c0 = buf_byte(z0, name_off) in
    let c1 = buf_byte(z0, name_off + 1) in
    let c2 = buf_byte(z0, name_off + 2) in
    let is_dot = (c0 == 46 && c1 == 0) ? 1 : 0 in
    let is_dotdot = (c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0 in
    (is_dot == 1 || is_dotdot == 1) ? z0 : bslice_put_u64_le_ret(z0, 198072, bslice_get_u64_le(z0, 198072) + 1)
  );

effect(mmap, openat, close)
fn count_dir_entries(b:int, dir_off:int) -> int =
  let dfd = fx_open_dir(b + dir_off) in
  dfd < 0 ? (0 - 1) : (
    let nread = fx_getdents64(dfd, b + 131072, 16384) in
    let cl = fx_close(dfd) in
    nread < 0 ? (cl != 999999999 ? (0 - 1) : (0 - 1)) : (
      let z0 = bslice_put_u64_le_ret(b, 198056, 0) in
      let z1 = bslice_put_u64_le_ret(z0, 198064, nread) in
      let z2 = bslice_put_u64_le_ret(z1, 198072, 0) in
      let z3 = iterate(step_ev_dir_inner, 512, z2) in
      cl != 999999999 ? bslice_get_u64_le(z3, 198072) : bslice_get_u64_le(z3, 198072)
    )
  );

effect(mmap)
fn is_ev_query_op(b:int) -> int =
  (st_eq(b, 151552, 201896) == 1 || st_eq(b, 151552, 201904) == 1 || st_eq(b, 151552, 201920) == 1 || st_eq(b, 151552, 201928) == 1 || st_eq(b, 151552, 201936) == 1) ? 1 : 0;

effect(mmap)
fn is_ev_known_op(b:int) -> int =
  (st_eq(b, 151552, 201896) == 1 || st_eq(b, 151552, 201904) == 1 || st_eq(b, 151552, 201920) == 1 || st_eq(b, 151552, 201928) == 1 || st_eq(b, 151552, 201936) == 1 || st_eq(b, 151552, 201944) == 1 || st_eq(b, 151552, 201960) == 1 || st_eq(b, 151552, 201968) == 1 || st_eq(b, 151552, 201976) == 1 || st_eq(b, 151552, 201992) == 1 || st_eq(b, 151552, 202000) == 1 || st_eq(b, 151552, 202008) == 1 || st_eq(b, 151552, 202016) == 1 || st_eq(b, 151552, 202024) == 1 || st_eq(b, 151552, 202032) == 1 || st_eq(b, 151552, 202040) == 1 || st_eq(b, 151552, 202048) == 1 || st_eq(b, 151552, 202056) == 1 || st_eq(b, 151552, 202064) == 1 || st_eq(b, 151552, 202072) == 1 || st_eq(b, 151552, 202088) == 1 || st_eq(b, 151552, 202112) == 1 || st_eq(b, 151552, 202128) == 1 || st_eq(b, 151552, 202136) == 1 || st_eq(b, 151552, 202152) == 1 || st_eq(b, 151552, 202160) == 1) ? 1 : 0;

effect(mmap)
fn is_ev_req1_op(b:int) -> int =
  (st_eq(b, 151552, 201944) == 1 || st_eq(b, 151552, 201960) == 1 || st_eq(b, 151552, 201968) == 1 || st_eq(b, 151552, 201976) == 1 || st_eq(b, 151552, 201992) == 1 || st_eq(b, 151552, 202000) == 1 || st_eq(b, 151552, 202008) == 1 || st_eq(b, 151552, 202016) == 1 || st_eq(b, 151552, 202024) == 1 || st_eq(b, 151552, 202032) == 1 || st_eq(b, 151552, 202040) == 1 || st_eq(b, 151552, 202048) == 1 || st_eq(b, 151552, 202056) == 1 || st_eq(b, 151552, 202064) == 1 || st_eq(b, 151552, 202072) == 1 || st_eq(b, 151552, 202088) == 1 || st_eq(b, 151552, 202112) == 1 || st_eq(b, 151552, 202128) == 1 || st_eq(b, 151552, 202136) == 1) ? 1 : 0;


// --- Pure-GS zero-libc Work Store & Schema Engine

effect(openat) fn fx_evj_open_rw(p:int, fl:int, m:int) -> int = sys_openat(0 - 100, p, fl, m);
effect(mkdirat) fn fx_evj_mkdirat(p:int, m:int) -> int = sys_mkdirat(0 - 100, p, m);
effect(fsync) fn fx_evj_fsync(fd:int) -> int = sys_fsync(fd);
effect(rename) fn fx_evj_rename(oldp:int, newp:int) -> int = sys_rename(oldp, newp);
effect(unlinkat) fn fx_evj_unlinkat(p:int) -> int = sys_unlinkat(0 - 100, p, 0);

effect(mmap)
fn init_evj_pool_0(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 327680, 8319390330368516911) in
  let w1 = bslice_put_u64_le_ret(b, 327688, 0) in
  let w2 = bslice_put_u64_le_ret(b, 327696, 8030036210248868655) in
  let w3 = bslice_put_u64_le_ret(b, 327704, 1937010281) in
  let w4 = bslice_put_u64_le_ret(b, 327712, 8319390330368516911) in
  let w5 = bslice_put_u64_le_ret(b, 327720, 8101259258016247343) in
  let w6 = bslice_put_u64_le_ret(b, 327728, 3347416341751489375) in
  let w7 = bslice_put_u64_le_ret(b, 327736, 1852797802) in
  let w8 = bslice_put_u64_le_ret(b, 327744, 8319390330368516911) in
  let w9 = bslice_put_u64_le_ret(b, 327752, 47) in
  let w10 = bslice_put_u64_le_ret(b, 327760, 474316237358) in
  let w11 = bslice_put_u64_le_ret(b, 327768, 3415246321998459751) in
  let w12 = bslice_put_u64_le_ret(b, 327776, 7650882901222121838) in
  let w13 = bslice_put_u64_le_ret(b, 327784, 8515581636148098415) in
  let w14 = bslice_put_u64_le_ret(b, 327792, 49) in
  let w15 = bslice_put_u64_le_ret(b, 327800, 2466321560683244322) in
  let w16 = bslice_put_u64_le_ret(b, 327808, 8028075858443859557) in
  let w17 = bslice_put_u64_le_ret(b, 327816, 8814) in
  let w18 = bslice_put_u64_le_ret(b, 327824, 7598819853036233339) in
  let w19 = bslice_put_u64_le_ret(b, 327832, 7161956107058051444) in
  let w20 = bslice_put_u64_le_ret(b, 327840, 3977353778967165233) in
  let w21 = bslice_put_u64_le_ret(b, 327848, 7306357439415412272) in
  let w22 = bslice_put_u64_le_ret(b, 327856, 7364340201494438710) in
  let w23 = bslice_put_u64_le_ret(b, 327864, 3617579292817516084) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_1(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 327872, 3761130432169587043) in
  let w1 = bslice_put_u64_le_ret(b, 327880, 7365746459787223858) in
  let w2 = bslice_put_u64_le_ret(b, 327888, 3905526012853773878) in
  let w3 = bslice_put_u64_le_ret(b, 327896, 2462380725318793526) in
  let w4 = bslice_put_u64_le_ret(b, 327904, 7287451066427140459) in
  let w5 = bslice_put_u64_le_ret(b, 327912, 7957695015494119286) in
  let w6 = bslice_put_u64_le_ret(b, 327920, 8028925695094828066) in
  let w7 = bslice_put_u64_le_ret(b, 327928, 7166109344728245345) in
  let w8 = bslice_put_u64_le_ret(b, 327936, 7431566254452598120) in
  let w9 = bslice_put_u64_le_ret(b, 327944, 7291157803776028019) in
  let w10 = bslice_put_u64_le_ret(b, 327952, 7957695015494119286) in
  let w11 = bslice_put_u64_le_ret(b, 327960, 3271139882960249389) in
  let w12 = bslice_put_u64_le_ret(b, 327968, 8246128492188676470) in
  let w13 = bslice_put_u64_le_ret(b, 327976, 4189037551625533029) in
  let w14 = bslice_put_u64_le_ret(b, 327984, 7309942719368689006) in
  let w15 = bslice_put_u64_le_ret(b, 327992, 7526466365816991587) in
  let w16 = bslice_put_u64_le_ret(b, 328000, 3904673900015008290) in
  let w17 = bslice_put_u64_le_ret(b, 328008, 3558178396086612788) in
  let w18 = bslice_put_u64_le_ret(b, 328016, 3761688996223465059) in
  let w19 = bslice_put_u64_le_ret(b, 328024, 3762869854494863970) in
  let w20 = bslice_put_u64_le_ret(b, 328032, 3617570505230923110) in
  let w21 = bslice_put_u64_le_ret(b, 328040, 7003210006186438758) in
  let w22 = bslice_put_u64_le_ret(b, 328048, 3546975261644173409) in
  let w23 = bslice_put_u64_le_ret(b, 328056, 7004050939358556982) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_2(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 328064, 7309942718126581048) in
  let w1 = bslice_put_u64_le_ret(b, 328072, 4189032028197579126) in
  let w2 = bslice_put_u64_le_ret(b, 328080, 7882821499124591664) in
  let w3 = bslice_put_u64_le_ret(b, 328088, 7146495070499906145) in
  let w4 = bslice_put_u64_le_ret(b, 328096, 7598805597150340207) in
  let w5 = bslice_put_u64_le_ret(b, 328104, 7958552612900267382) in
  let w6 = bslice_put_u64_le_ret(b, 328112, 35221967920262241) in
  let w7 = bslice_put_u64_le_ret(b, 328120, 7018360988809241211) in
  let w8 = bslice_put_u64_le_ret(b, 328128, 8246765065116939116) in
  let w9 = bslice_put_u64_le_ret(b, 328136, 5716832790299964015) in
  let w10 = bslice_put_u64_le_ret(b, 328144, 5359088184033826124) in
  let w11 = bslice_put_u64_le_ret(b, 328152, 5287028330926855503) in
  let w12 = bslice_put_u64_le_ret(b, 328160, 3180179368479643214) in
  let w13 = bslice_put_u64_le_ret(b, 328168, 2466321577963253794) in
  let w14 = bslice_put_u64_le_ret(b, 328176, 0) in
  let w15 = bslice_put_u64_le_ret(b, 328184, 7018360988809241211) in
  let w16 = bslice_put_u64_le_ret(b, 328192, 8246765065116939116) in
  let w17 = bslice_put_u64_le_ret(b, 328200, 5716832790299964015) in
  let w18 = bslice_put_u64_le_ret(b, 328208, 5935548936337249612) in
  let w19 = bslice_put_u64_le_ret(b, 328216, 5714609724223079237) in
  let w20 = bslice_put_u64_le_ret(b, 328224, 2469184624015073108) in
  let w21 = bslice_put_u64_le_ret(b, 328232, 9634068596073004) in
  let w22 = bslice_put_u64_le_ret(b, 328240, 7018360988809241211) in
  let w23 = bslice_put_u64_le_ret(b, 328248, 8246765065116939116) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_3(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 328256, 6218988546798285423) in
  let w1 = bslice_put_u64_le_ret(b, 328264, 5856177459586223169) in
  let w2 = bslice_put_u64_le_ret(b, 328272, 5715994125360383317) in
  let w3 = bslice_put_u64_le_ret(b, 328280, 175972942) in
  let w4 = bslice_put_u64_le_ret(b, 328288, 7018360988809241211) in
  let w5 = bslice_put_u64_le_ret(b, 328296, 8246765065116939116) in
  let w6 = bslice_put_u64_le_ret(b, 328304, 6218988546798285423) in
  let w7 = bslice_put_u64_le_ret(b, 328312, 4995988831246830657) in
  let w8 = bslice_put_u64_le_ret(b, 328320, 2472000464621623634) in
  let w9 = bslice_put_u64_le_ret(b, 328328, 2685) in
  let w10 = bslice_put_u64_le_ret(b, 328336, 7018360988809241211) in
  let w11 = bslice_put_u64_le_ret(b, 328344, 8246765065116939116) in
  let w12 = bslice_put_u64_le_ret(b, 328352, 5716832790299964015) in
  let w13 = bslice_put_u64_le_ret(b, 328360, 5359088184033826124) in
  let w14 = bslice_put_u64_le_ret(b, 328368, 6295834647457846607) in
  let w15 = bslice_put_u64_le_ret(b, 328376, 5278577613253921106) in
  let w16 = bslice_put_u64_le_ret(b, 328384, 11532562089292) in
  let w17 = bslice_put_u64_le_ret(b, 328392, 7310583690417932923) in
  let w18 = bslice_put_u64_le_ret(b, 328400, 100193972417389) in
  let w19 = bslice_put_u64_le_ret(b, 328408, 7598532953533194875) in
  let w20 = bslice_put_u64_le_ret(b, 328416, 975335023) in
  let w21 = bslice_put_u64_le_ret(b, 328424, 2482439370538361388) in
  let w22 = bslice_put_u64_le_ret(b, 328432, 58) in
  let w23 = bslice_put_u64_le_ret(b, 328440, 3918467535517131308) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_4(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 328448, 574235188) in
  let w1 = bslice_put_u64_le_ret(b, 328456, 32034) in
  let w2 = bslice_put_u64_le_ret(b, 328464, 44) in
  let w3 = bslice_put_u64_le_ret(b, 328472, 8031081556880272477) in
  let w4 = bslice_put_u64_le_ret(b, 328480, 35434057720180) in
  let w5 = bslice_put_u64_le_ret(b, 328488, 7378707231851678252) in
  let w6 = bslice_put_u64_le_ret(b, 328496, 3184080370609186163) in
  let w7 = bslice_put_u64_le_ret(b, 328504, 7020378935013679114) in
  let w8 = bslice_put_u64_le_ret(b, 328512, 2322206385492291177) in
  let w9 = bslice_put_u64_le_ret(b, 328520, 7309942666547571760) in
  let w10 = bslice_put_u64_le_ret(b, 328528, 4189032028197579126) in
  let w11 = bslice_put_u64_le_ret(b, 328536, 32) in
  let w12 = bslice_put_u64_le_ret(b, 328544, 687370) in
  let w13 = bslice_put_u64_le_ret(b, 328552, 7521982393043913339) in
  let w14 = bslice_put_u64_le_ret(b, 328560, 7431537769171742053) in
  let w15 = bslice_put_u64_le_ret(b, 328568, 8227906526269091187) in
  let w16 = bslice_put_u64_le_ret(b, 328576, 3271974472196125541) in
  let w17 = bslice_put_u64_le_ret(b, 328584, 3564086128738919788) in
  let w18 = bslice_put_u64_le_ret(b, 328592, 8531262590495108130) in
  let w19 = bslice_put_u64_le_ret(b, 328600, 2482168890276539489) in
  let w20 = bslice_put_u64_le_ret(b, 328608, 3834926340430241850) in
  let w21 = bslice_put_u64_le_ret(b, 328616, 3474865974181771364) in
  let w22 = bslice_put_u64_le_ret(b, 328624, 4051323458034937909) in
  let w23 = bslice_put_u64_le_ret(b, 328632, 7365416614821705828) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_5(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 328640, 7076898162278031922) in
  let w1 = bslice_put_u64_le_ret(b, 328648, 4122027539569074483) in
  let w2 = bslice_put_u64_le_ret(b, 328656, 7004846963516716342) in
  let w3 = bslice_put_u64_le_ret(b, 328664, 4051099157726770788) in
  let w4 = bslice_put_u64_le_ret(b, 328672, 2314861393137252665) in
  let w5 = bslice_put_u64_le_ret(b, 328680, 8317129738655724322) in
  let w6 = bslice_put_u64_le_ret(b, 328688, 2112034) in
  let w7 = bslice_put_u64_le_ret(b, 328696, 8316288284646967852) in
  let w8 = bslice_put_u64_le_ret(b, 328704, 8314000554266093940) in
  let w9 = bslice_put_u64_le_ret(b, 328712, 138414289765) in
  let w10 = bslice_put_u64_le_ret(b, 328720, 8247607290817940012) in
  let w11 = bslice_put_u64_le_ret(b, 328728, 7310293562496542066) in
  let w12 = bslice_put_u64_le_ret(b, 328736, 540680819) in
  let w13 = bslice_put_u64_le_ret(b, 328744, 8390052320731204140) in
  let w14 = bslice_put_u64_le_ret(b, 328752, 733013754326969441) in
  let w15 = bslice_put_u64_le_ret(b, 328760, 7310299210289651744) in
  let w16 = bslice_put_u64_le_ret(b, 328768, 2308706344191533684) in
  let w17 = bslice_put_u64_le_ret(b, 328776, 7955997339208000032) in
  let w18 = bslice_put_u64_le_ret(b, 328784, 3184080370608336489) in
  let w19 = bslice_put_u64_le_ret(b, 328792, 7882834717674840074) in
  let w20 = bslice_put_u64_le_ret(b, 328800, 733063485318636147) in
  let w21 = bslice_put_u64_le_ret(b, 328808, 7309464668146376736) in
  let w22 = bslice_put_u64_le_ret(b, 328816, 7310294712166922786) in
  let w23 = bslice_put_u64_le_ret(b, 328824, 7165064418548872818) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_6(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 328832, 7956003940567379041) in
  let w1 = bslice_put_u64_le_ret(b, 328840, 8295744237529621861) in
  let w2 = bslice_put_u64_le_ret(b, 328848, 7431066294489605993) in
  let w3 = bslice_put_u64_le_ret(b, 328856, 7070761801812897650) in
  let w4 = bslice_put_u64_le_ret(b, 328864, 7956018255764922489) in
  let w5 = bslice_put_u64_le_ret(b, 328872, 7307217257604609123) in
  let w6 = bslice_put_u64_le_ret(b, 328880, 3347130494295941220) in
  let w7 = bslice_put_u64_le_ret(b, 328888, 7954893446713591328) in
  let w8 = bslice_put_u64_le_ret(b, 328896, 8029390865705236835) in
  let w9 = bslice_put_u64_le_ret(b, 328904, 7598247080510038132) in
  let w10 = bslice_put_u64_le_ret(b, 328912, 8029762486526572916) in
  let w11 = bslice_put_u64_le_ret(b, 328920, 7214873394832941158) in
  let w12 = bslice_put_u64_le_ret(b, 328928, 8007449015860160101) in
  let w13 = bslice_put_u64_le_ret(b, 328936, 7954874720940531826) in
  let w14 = bslice_put_u64_le_ret(b, 328944, 2338601207764903267) in
  let w15 = bslice_put_u64_le_ret(b, 328952, 8315165981059260513) in
  let w16 = bslice_put_u64_le_ret(b, 328960, 8030051623728604532) in
  let w17 = bslice_put_u64_le_ret(b, 328968, 8583987786512951412) in
  let w18 = bslice_put_u64_le_ret(b, 328976, 732998422254809711) in
  let w19 = bslice_put_u64_le_ret(b, 328984, 8316308364994945056) in
  let w20 = bslice_put_u64_le_ret(b, 328992, 35434057854825) in
  let w21 = bslice_put_u64_le_ret(b, 329000, 7521982393043913339) in
  let w22 = bslice_put_u64_le_ret(b, 329008, 7431537769171742053) in
  let w23 = bslice_put_u64_le_ret(b, 329016, 7147042615700172147) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_7(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 329024, 8751735899025141103) in
  let w1 = bslice_put_u64_le_ret(b, 329032, 3270005229758144813) in
  let w2 = bslice_put_u64_le_ret(b, 329040, 2459000624606490998) in
  let w3 = bslice_put_u64_le_ret(b, 329048, 8031151192465831525) in
  let w4 = bslice_put_u64_le_ret(b, 329056, 7291386217398674034) in
  let w5 = bslice_put_u64_le_ret(b, 329064, 3760894032153425208) in
  let w6 = bslice_put_u64_le_ret(b, 329072, 3546692876114407481) in
  let w7 = bslice_put_u64_le_ret(b, 329080, 3991092197476022329) in
  let w8 = bslice_put_u64_le_ret(b, 329088, 3558461847553336887) in
  let w9 = bslice_put_u64_le_ret(b, 329096, 7076617796191478326) in
  let w10 = bslice_put_u64_le_ret(b, 329104, 3977582695620688180) in
  let w11 = bslice_put_u64_le_ret(b, 329112, 7293691953783529782) in
  let w12 = bslice_put_u64_le_ret(b, 329120, 732998455638177848) in
  let w13 = bslice_put_u64_le_ret(b, 329128, 8316308364994945056) in
  let w14 = bslice_put_u64_le_ret(b, 329136, 35434057854825) in
  let w15 = bslice_put_u64_le_ret(b, 329144, 8390052320731204140) in
  let w16 = bslice_put_u64_le_ret(b, 329152, 733013754326969441) in
  let w17 = bslice_put_u64_le_ret(b, 329160, 7885649520038649888) in
  let w18 = bslice_put_u64_le_ret(b, 329168, 3467835632446436449) in
  let w19 = bslice_put_u64_le_ret(b, 329176, 4717909983354685996) in
  let w20 = bslice_put_u64_le_ret(b, 329184, 9041856110933402994) in
  let w21 = bslice_put_u64_le_ret(b, 329192, 4717909983354685996) in
  let w22 = bslice_put_u64_le_ret(b, 329200, 2322206415573840995) in
  let w23 = bslice_put_u64_le_ret(b, 329208, 8007998409399893371) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_8(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 329216, 2322206441176524390) in
  let w1 = bslice_put_u64_le_ret(b, 329224, 7309942666547571760) in
  let w2 = bslice_put_u64_le_ret(b, 329232, 2479071518993768813) in
  let w3 = bslice_put_u64_le_ret(b, 329240, 2459000624607404090) in
  let w4 = bslice_put_u64_le_ret(b, 329248, 2322206437014860905) in
  let w5 = bslice_put_u64_le_ret(b, 329256, 8296228785551596891) in
  let w6 = bslice_put_u64_le_ret(b, 329264, 2459029315949457251) in
  let w7 = bslice_put_u64_le_ret(b, 329272, 2334102066134410564) in
  let w8 = bslice_put_u64_le_ret(b, 329280, 7307218078032425574) in
  let w9 = bslice_put_u64_le_ret(b, 329288, 6998712986469624864) in
  let w10 = bslice_put_u64_le_ret(b, 329296, 8245933057956144238) in
  let w11 = bslice_put_u64_le_ret(b, 329304, 7235444453054637428) in
  let w12 = bslice_put_u64_le_ret(b, 329312, 7021788157861654117) in
  let w13 = bslice_put_u64_le_ret(b, 329320, 7742373129396054128) in
  let w14 = bslice_put_u64_le_ret(b, 329328, 8462108012104083744) in
  let w15 = bslice_put_u64_le_ret(b, 329336, 7142842471366813040) in
  let w16 = bslice_put_u64_le_ret(b, 329344, 7809632533312663137) in
  let w17 = bslice_put_u64_le_ret(b, 329352, 6998704207775233056) in
  let w18 = bslice_put_u64_le_ret(b, 329360, 7598805598274417772) in
  let w19 = bslice_put_u64_le_ret(b, 329368, 7451053245830227318) in
  let w20 = bslice_put_u64_le_ret(b, 329376, 2338334056325084005) in
  let w21 = bslice_put_u64_le_ret(b, 329384, 7310298160996643425) in
  let w22 = bslice_put_u64_le_ret(b, 329392, 8097866993876824673) in
  let w23 = bslice_put_u64_le_ret(b, 329400, 8079585753440463987) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_9(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 329408, 2334675641786396530) in
  let w1 = bslice_put_u64_le_ret(b, 329416, 2338340601787213156) in
  let w2 = bslice_put_u64_le_ret(b, 329424, 7017293680773984879) in
  let w3 = bslice_put_u64_le_ret(b, 329432, 8318822986831306860) in
  let w4 = bslice_put_u64_le_ret(b, 329440, 755771454392396136) in
  let w5 = bslice_put_u64_le_ret(b, 329448, 0) in
  let w6 = bslice_put_u64_le_ret(b, 329456, 7521982393043913339) in
  let w7 = bslice_put_u64_le_ret(b, 329464, 7431537769171742053) in
  let w8 = bslice_put_u64_le_ret(b, 329472, 7723503368003595635) in
  let w9 = bslice_put_u64_le_ret(b, 329480, 7306919307206160238) in
  let w10 = bslice_put_u64_le_ret(b, 329488, 8751735890100187437) in
  let w11 = bslice_put_u64_le_ret(b, 329496, 2314861393136940589) in
  let w12 = bslice_put_u64_le_ret(b, 329504, 8386113089492641058) in
  let w13 = bslice_put_u64_le_ret(b, 329512, 3473720209395839599) in
  let w14 = bslice_put_u64_le_ret(b, 329520, 3558180398380169317) in
  let w15 = bslice_put_u64_le_ret(b, 329528, 4062916673520286004) in
  let w16 = bslice_put_u64_le_ret(b, 329536, 7148678499836377393) in
  let w17 = bslice_put_u64_le_ret(b, 329544, 7075773361886213943) in
  let w18 = bslice_put_u64_le_ret(b, 329552, 3833236601482393137) in
  let w19 = bslice_put_u64_le_ret(b, 329560, 3690246024870835298) in
  let w20 = bslice_put_u64_le_ret(b, 329568, 4063988723918911031) in
  let w21 = bslice_put_u64_le_ret(b, 329576, 3180163906278013029) in
  let w22 = bslice_put_u64_le_ret(b, 329584, 7599372962107498506) in
  let w23 = bslice_put_u64_le_ret(b, 329592, 9071118810835315) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_10(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 329600, 8390052320731204140) in
  let w1 = bslice_put_u64_le_ret(b, 329608, 733013754326969441) in
  let w2 = bslice_put_u64_le_ret(b, 329616, 7955973201436221472) in
  let w3 = bslice_put_u64_le_ret(b, 329624, 733098807129678436) in
  let w4 = bslice_put_u64_le_ret(b, 329632, 7310299210289651744) in
  let w5 = bslice_put_u64_le_ret(b, 329640, 2308706344191533684) in
  let w6 = bslice_put_u64_le_ret(b, 329648, 7955997339208000032) in
  let w7 = bslice_put_u64_le_ret(b, 329656, 3184080370608336489) in
  let w8 = bslice_put_u64_le_ret(b, 329664, 7882834717674840074) in
  let w9 = bslice_put_u64_le_ret(b, 329672, 733063485318636147) in
  let w10 = bslice_put_u64_le_ret(b, 329680, 7309464668146376736) in
  let w11 = bslice_put_u64_le_ret(b, 329688, 7598246864632166946) in
  let w12 = bslice_put_u64_le_ret(b, 329696, 7599372962078418294) in
  let w13 = bslice_put_u64_le_ret(b, 329704, 8245933070941714277) in
  let w14 = bslice_put_u64_le_ret(b, 329712, 8315168235715458420) in
  let w15 = bslice_put_u64_le_ret(b, 329720, 8247252502080004140) in
  let w16 = bslice_put_u64_le_ret(b, 329728, 8245918788854772853) in
  let w17 = bslice_put_u64_le_ret(b, 329736, 8246782798831973221) in
  let w18 = bslice_put_u64_le_ret(b, 329744, 7526747998566772325) in
  let w19 = bslice_put_u64_le_ret(b, 329752, 7809632533412408677) in
  let w20 = bslice_put_u64_le_ret(b, 329760, 8390321989971440160) in
  let w21 = bslice_put_u64_le_ret(b, 329768, 8031170932064136307) in
  let w22 = bslice_put_u64_le_ret(b, 329776, 7309940795038198130) in
  let w23 = bslice_put_u64_le_ret(b, 329784, 2318354852128318819) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_11(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 329792, 8030029676445724257) in
  let w1 = bslice_put_u64_le_ret(b, 329800, 7018135580217537650) in
  let w2 = bslice_put_u64_le_ret(b, 329808, 8389754676365653363) in
  let w3 = bslice_put_u64_le_ret(b, 329816, 7214878162162294899) in
  let w4 = bslice_put_u64_le_ret(b, 329824, 2338603432378921833) in
  let w5 = bslice_put_u64_le_ret(b, 329832, 7305804402280461925) in
  let w6 = bslice_put_u64_le_ret(b, 329840, 3347130481645941536) in
  let w7 = bslice_put_u64_le_ret(b, 329848, 7956004993090276640) in
  let w8 = bslice_put_u64_le_ret(b, 329856, 8241987967223341159) in
  let w9 = bslice_put_u64_le_ret(b, 329864, 7310589519812650085) in
  let w10 = bslice_put_u64_le_ret(b, 329872, 7935465019258664056) in
  let w11 = bslice_put_u64_le_ret(b, 329880, 7089075327424558191) in
  let w12 = bslice_put_u64_le_ret(b, 329888, 7306080083414051180) in
  let w13 = bslice_put_u64_le_ret(b, 329896, 8079576897038152814) in
  let w14 = bslice_put_u64_le_ret(b, 329904, 2336349386297276776) in
  let w15 = bslice_put_u64_le_ret(b, 329912, 7233184987983540087) in
  let w16 = bslice_put_u64_le_ret(b, 329920, 7809648991118831219) in
  let w17 = bslice_put_u64_le_ret(b, 329928, 7809645717553440108) in
  let w18 = bslice_put_u64_le_ret(b, 329936, 7809558848919904371) in
  let w19 = bslice_put_u64_le_ret(b, 329944, 8532478930843755892) in
  let w20 = bslice_put_u64_le_ret(b, 329952, 2338616625288999781) in
  let w21 = bslice_put_u64_le_ret(b, 329960, 7142830391067374192) in
  let w22 = bslice_put_u64_le_ret(b, 329968, 7163367052004322927) in
  let w23 = bslice_put_u64_le_ret(b, 329976, 5629550607522031988) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_12(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 329984, 8603398620390236271) in
  let w1 = bslice_put_u64_le_ret(b, 329992, 7598539525067465760) in
  let w2 = bslice_put_u64_le_ret(b, 330000, 2338053341641140596) in
  let w3 = bslice_put_u64_le_ret(b, 330008, 7598543892949132656) in
  let w4 = bslice_put_u64_le_ret(b, 330016, 2334397743343300207) in
  let w5 = bslice_put_u64_le_ret(b, 330024, 3342908318323664995) in
  let w6 = bslice_put_u64_le_ret(b, 330032, 175966754) in
  let w7 = bslice_put_u64_le_ret(b, 330040, 7022364309382498939) in
  let w8 = bslice_put_u64_le_ret(b, 330048, 7935940927438419316) in
  let w9 = bslice_put_u64_le_ret(b, 330056, 7020389940116663663) in
  let w10 = bslice_put_u64_le_ret(b, 330064, 7742373267056585076) in
  let w11 = bslice_put_u64_le_ret(b, 330072, 7309942666547571746) in
  let w12 = bslice_put_u64_le_ret(b, 330080, 4189032028197579126) in
  let w13 = bslice_put_u64_le_ret(b, 330088, 32) in
  let w14 = bslice_put_u64_le_ret(b, 330096, 4189021028785791611) in
  let w15 = bslice_put_u64_le_ret(b, 330104, 7598827579867817250) in
  let w16 = bslice_put_u64_le_ret(b, 330112, 2481605587241168495) in
  let w17 = bslice_put_u64_le_ret(b, 330120, 8762) in
  let w18 = bslice_put_u64_le_ret(b, 330128, 8028925695094828066) in
  let w19 = bslice_put_u64_le_ret(b, 330136, 975332449) in
  let w20 = bslice_put_u64_le_ret(b, 330144, 8028077988848345644) in
  let w21 = bslice_put_u64_le_ret(b, 330152, 147004224373) in
  let w22 = bslice_put_u64_le_ret(b, 330160, 8245918730096356386) in
  let w23 = bslice_put_u64_le_ret(b, 330168, 2466321577946466404) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_13(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 330176, 0) in
  let w1 = bslice_put_u64_le_ret(b, 330184, 8316308364994948130) in
  let w2 = bslice_put_u64_le_ret(b, 330192, 249685765993) in
  let w3 = bslice_put_u64_le_ret(b, 330200, 7020378893159965228) in
  let w4 = bslice_put_u64_le_ret(b, 330208, 8026308934579141154) in
  let w5 = bslice_put_u64_le_ret(b, 330216, 8532478930839364964) in
  let w6 = bslice_put_u64_le_ret(b, 330224, 7020674717823151461) in
  let w7 = bslice_put_u64_le_ret(b, 330232, 2952335579295084) in
  let w8 = bslice_put_u64_le_ret(b, 330240, 8247280737127965307) in
  let w9 = bslice_put_u64_le_ret(b, 330248, 7307199741554353525) in
  let w10 = bslice_put_u64_le_ret(b, 330256, 3275074750730363245) in
  let w11 = bslice_put_u64_le_ret(b, 330264, 8031718239700807523) in
  let w12 = bslice_put_u64_le_ret(b, 330272, 7146489608496510316) in
  let w13 = bslice_put_u64_le_ret(b, 330280, 3564086133118561647) in
  let w14 = bslice_put_u64_le_ret(b, 330288, 2466321612234959906) in
  let w15 = bslice_put_u64_le_ret(b, 330296, 0) in
  let w16 = bslice_put_u64_le_ret(b, 330304, 8316308364994948130) in
  let w17 = bslice_put_u64_le_ret(b, 330312, 249685765993) in
  let w18 = bslice_put_u64_le_ret(b, 330320, 8319683848551211564) in
  let w19 = bslice_put_u64_le_ret(b, 330328, 8245918730096359970) in
  let w20 = bslice_put_u64_le_ret(b, 330336, 7309942718126646628) in
  let w21 = bslice_put_u64_le_ret(b, 330344, 7526466365816991587) in
  let w22 = bslice_put_u64_le_ret(b, 330352, 2243106) in
  let w23 = bslice_put_u64_le_ret(b, 330360, 687394) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_14(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 330368, 7020378893159965307) in
  let w1 = bslice_put_u64_le_ret(b, 330376, 8026308934579141154) in
  let w2 = bslice_put_u64_le_ret(b, 330384, 7815838198360139108) in
  let w3 = bslice_put_u64_le_ret(b, 330392, 8387235420347786341) in
  let w4 = bslice_put_u64_le_ret(b, 330400, 8515583895217139301) in
  let w5 = bslice_put_u64_le_ret(b, 330408, 7813868915975266865) in
  let w6 = bslice_put_u64_le_ret(b, 330416, 249685108073) in
  let w7 = bslice_put_u64_le_ret(b, 330424, 1702195828) in
  let w8 = bslice_put_u64_le_ret(b, 330432, 435728179558) in
  let w9 = bslice_put_u64_le_ret(b, 330440, 7598532953533194796) in
  let w10 = bslice_put_u64_le_ret(b, 330448, 975335023) in
  let w11 = bslice_put_u64_le_ret(b, 330456, 8388356097741890092) in
  let w12 = bslice_put_u64_le_ret(b, 330464, 3809907) in
  let w13 = bslice_put_u64_le_ret(b, 330472, 8319683848551211564) in
  let w14 = bslice_put_u64_le_ret(b, 330480, 755798157289470498) in
  let w15 = bslice_put_u64_le_ret(b, 330488, 0) in
  let w16 = bslice_put_u64_le_ret(b, 330496, 7628135) in
  let w17 = bslice_put_u64_le_ret(b, 330504, 121398885639538) in
  let w18 = bslice_put_u64_le_ret(b, 330512, 8458438990455795555) in
  let w19 = bslice_put_u64_le_ret(b, 330520, 25972) in
  let w20 = bslice_put_u64_le_ret(b, 330528, 465490768500) in
  let w21 = bslice_put_u64_le_ret(b, 330536, 28555895112692336) in
  let w22 = bslice_put_u64_le_ret(b, 330544, 7308613710341240933) in
  let w23 = bslice_put_u64_le_ret(b, 330552, 29806) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool_15(b:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 330560, 28559206348186223) in
  let w1 = bslice_put_u64_le_ret(b, 330568, 128017497353833) in
  let w2 = bslice_put_u64_le_ret(b, 330576, 131277444769138) in
  let w3 = bslice_put_u64_le_ret(b, 330584, 34177702359543085) in
  let w4 = bslice_put_u64_le_ret(b, 330592, 3472328296227680304) in
  let w5 = bslice_put_u64_le_ret(b, 330600, 3472328296227680304) in
  let w6 = bslice_put_u64_le_ret(b, 330608, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6) != 999999999 ? b : b;
effect(mmap)
fn init_evj_pool(b:int) -> int =
  let p0 = init_evj_pool_0(b) in
  let p1 = init_evj_pool_1(b) in
  let p2 = init_evj_pool_2(b) in
  let p3 = init_evj_pool_3(b) in
  let p4 = init_evj_pool_4(b) in
  let p5 = init_evj_pool_5(b) in
  let p6 = init_evj_pool_6(b) in
  let p7 = init_evj_pool_7(b) in
  let p8 = init_evj_pool_8(b) in
  let p9 = init_evj_pool_9(b) in
  let p10 = init_evj_pool_10(b) in
  let p11 = init_evj_pool_11(b) in
  let p12 = init_evj_pool_12(b) in
  let p13 = init_evj_pool_13(b) in
  let p14 = init_evj_pool_14(b) in
  let p15 = init_evj_pool_15(b) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15) != 999999999 ? b : b;

effect(mmap)
fn evj_wr_reset(b:int, dst:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 342016, dst) in
  let z1 = bslice_put_u64_le_ret(z0, 342024, 0) in
  bslice_get_u64_le(z1, 342024);

effect(mmap)
fn evj_wr_byte(b:int, c:int) -> int =
  let pos = bslice_get_u64_le(b, 342024) in
  let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, c & 255) in
  let z1 = z0 != 999999999 ? bslice_put_u64_le_ret(b, 342024, pos + 1) : b in
  bslice_get_u64_le(z1, 342024);

effect(mmap)
fn step_evj_wr_bytes(b:int, i:int) -> int =
  let pos = bslice_get_u64_le(b, 342024) in
  let c = buf_byte(b, bslice_get_u64_le(b, 342032) + i) in
  let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, c) in
  z0 != 999999999 ? bslice_put_u64_le_ret(b, 342024, pos + 1) : b;

effect(mmap)
fn evj_wr_bytes(b:int, src:int, n:int) -> int =
  n <= 0 ? bslice_get_u64_le(b, 342024) : (
    let z0 = bslice_put_u64_le_ret(b, 342032, src) in
    let z1 = iterate(step_evj_wr_bytes, n, z0) in
    bslice_get_u64_le(z1, 342024)
  );

effect(mmap)
fn step_evj_wr_cstr(b:int, i:int) -> int =
  bslice_get_u64_le(b, 342040) != 0 ? b : (
    let c = buf_byte(b, bslice_get_u64_le(b, 342032) + i) in
    c == 0 ? bslice_put_u64_le_ret(b, 342040, 1) : (
      let pos = bslice_get_u64_le(b, 342024) in
      let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, c) in
      z0 != 999999999 ? bslice_put_u64_le_ret(b, 342024, pos + 1) : b
    )
  );

effect(mmap)
fn evj_wr_cstr(b:int, src:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 342032, src) in
  let z1 = bslice_put_u64_le_ret(z0, 342040, 0) in
  let z2 = iterate(step_evj_wr_cstr, 1024, z1) in
  bslice_get_u64_le(z2, 342024);

effect(mmap)
fn evj_wr_u64(b:int, v:int) -> int =
  v == 0 ? evj_wr_byte(b, 48) : (
    let z0 = bslice_put_u64_le_ret(b, 157760, v) in
    let z1 = bslice_put_u64_le_ret(z0, 157768, 0) in
    let z2 = iterate(step_digits, 24, z1) in
    let ln = bslice_get_u64_le(z2, 157768) in
    let z3 = iterate(step_rev_digits, ln, z2) in
    evj_wr_bytes(z3, 156880 + 32, ln)
  );

effect(mmap)
fn step_evj_wr_hex64(b:int, i:int) -> int =
  let nib = (bslice_get_u64_le(b, 342144) >> (60 - i * 4)) & 15 in
  let ch = nib < 10 ? (48 + nib) : (87 + nib) in
  let pos = bslice_get_u64_le(b, 342024) in
  let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, ch) in
  z0 != 999999999 ? bslice_put_u64_le_ret(b, 342024, pos + 1) : b;

effect(mmap)
fn evj_wr_hex64(b:int, v:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 342144, v) in
  let z1 = iterate(step_evj_wr_hex64, 16, z0) in
  bslice_get_u64_le(z1, 342024);

effect(mmap)
fn step_evj_wr_pad16(b:int, i:int) -> int =
  let v = bslice_get_u64_le(b, 342136) in
  let d = v % 10 in
  let pos = bslice_get_u64_le(b, 342024) + (15 - i) in
  let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, 48 + d) in
  z0 != 999999999 ? bslice_put_u64_le_ret(b, 342136, v / 10) : b;

effect(mmap)
fn evj_wr_pad16(b:int, v:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 342136, v) in
  let z1 = iterate(step_evj_wr_pad16, 16, z0) in
  let z2 = bslice_put_u64_le_ret(z1, 342024, bslice_get_u64_le(z1, 342024) + 16) in
  bslice_get_u64_le(z2, 342024);

effect(mmap)
fn evj_build_commits_dir(b:int, store_off:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327680, 8) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _3;

effect(mmap)
fn evj_build_checkpoints_dir(b:int, store_off:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327696, 12) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _3;

effect(mmap)
fn evj_build_tmp_commit(b:int, store_off:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327712, 26) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _3;

effect(mmap)
fn evj_build_commit_path(b:int, store_off:int, rev:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327744, 9) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_pad16(b, rev) : 0 in
  let _4 = _3 != 999999999 ? evj_wr_bytes(b, 327760, 5) : 0 in
  let _5 = _4 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _5;

effect(openat, close)
fn evj_is_dir_nofollow(b:int, path_off:int) -> int =
  let fd = fx_open_dir(b + path_off) in
  fd < 0 ? 0 : (let _c = fx_close(fd) in _c != 999999999 ? 1 : 1);

effect(mmap, openat, write, fsync, rename, unlinkat, close)
fn step_evj_write_loop(b:int, k:int) -> int =
  (bslice_get_u64_le(b, 342128) != 0 || bslice_get_u64_le(b, 342120) >= bslice_get_u64_le(b, 342112)) ? b : (
    let done = bslice_get_u64_le(b, 342120) in
    let rem = bslice_get_u64_le(b, 342112) - done in
    let chunk = rem > 65536 ? 65536 : rem in
    let w = fx_write(bslice_get_u64_le(b, 342104), b + bslice_get_u64_le(b, 342032) + done, chunk) in
    w <= 0 ? bslice_put_u64_le_ret(b, 342128, 1) : bslice_put_u64_le_ret(b, 342120, done + w)
  );

effect(mmap, openat, write, fsync, rename, unlinkat, close)
fn evj_write_file_atomic(b:int, tmp_off:int, dst_off:int, data_off:int, dlen:int) -> int =
  // O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW = 1+64+512+131072 = 131649, mode 0600 = 384
  let fd = fx_evj_open_rw(b + tmp_off, 131649, 384) in
  fd < 0 ? (0 - 1) : (
    let z0 = bslice_put_u64_le_ret(b, 342104, fd) in
    let z1 = bslice_put_u64_le_ret(z0, 342032, data_off) in
    let z2 = bslice_put_u64_le_ret(z1, 342112, dlen) in
    let z3 = bslice_put_u64_le_ret(z2, 342120, 0) in
    let z4 = bslice_put_u64_le_ret(z3, 342128, 0) in
    let z5 = iterate(step_evj_write_loop, 64, z4) in
    let _fs = fx_evj_fsync(fd) in
    let _cl = fx_close(fd) in
    (bslice_get_u64_le(z5, 342128) != 0 || _fs < 0) ? (
      let _u = fx_evj_unlinkat(b + tmp_off) in
      _u != 999999999 ? (0 - 1) : (0 - 1)
    ) : (
      let rn = fx_evj_rename(b + tmp_off, b + dst_off) in
      rn < 0 ? (
        let _u2 = fx_evj_unlinkat(b + tmp_off) in
        _u2 != 999999999 ? (0 - 1) : (0 - 1)
      ) : 0
    )
  );

effect(mmap, openat, fstat, read, close)
fn evj_read_commit(b:int, store_off:int, rev:int, dst_off:int, cap:int) -> int =
  let p_len = evj_build_commit_path(b, store_off, rev, 337920) in
  let sz = read_file_nofollow(b, 337920 + (p_len & 0), dst_off, cap) in
  sz == (0 - 2) ? (0 - 1) : (
    sz < 0 ? (0 - 2) : (
      (validate_json_object(b, dst_off, sz) == 1 &&
       find_sub(b, dst_off, sz, 327768, 25) == 1 &&
       find_sub(b, dst_off, sz, 327800, 18) == 1) ? sz : (0 - 2)
    )
  );

effect(mmap, openat, fstat, read, close)
fn step_evj_scan(b:int, i:int) -> int =
  bslice_get_u64_le(b, 342080) != 0 ? b : (
    let rev = i + 1 in
    let sz = evj_read_commit(b, 150528, rev, 344064, 65536) in
    sz == (0 - 1) ? bslice_put_u64_le_ret(b, 342080, 1) : (
      sz == (0 - 2) ? bslice_put_u64_le_ret(b, 342080, 2) : (
        let h = fnv1a_64(b, 344064, sz) in
        let z0 = bslice_put_u64_le_ret(b, 342048, rev) in
        let z1 = bslice_put_u64_le_ret(z0, 342056, bslice_get_u64_le(z0, 342056) + 1) in
        let z2 = bslice_put_u64_le_ret(z1, 342064, h) in
        bslice_put_u64_le_ret(z2, 342072, sz)
      )
    )
  );

// Returns:
//  -1 = ENOENT / not a directory
//  -2 = corrupt / non-journal non-empty store / symlink
//   0 = empty uninitialized directory
//  >=1 = valid journal with count = return value (max_rev = ret - 1)
effect(mmap, openat, fstat, read, close)
fn evj_scan_store(b:int, store_off:int) -> int =
  let cnt = count_dir_entries(b, store_off) in
  cnt < 0 ? (0 - 1) : (
    cnt == 0 ? 0 : (
      let p_len = evj_build_commits_dir(b, store_off, 335872) in
      evj_is_dir_nofollow(b, 335872 + (p_len & 0)) == 0 ? (0 - 2) : (
        let sz0 = evj_read_commit(b, store_off, 0, 344064, 65536) in
        sz0 < 0 ? (0 - 2) : (
          let h0 = fnv1a_64(b, 344064, sz0) in
          let z0 = bslice_put_u64_le_ret(b, 342048, 0) in
          let z1 = bslice_put_u64_le_ret(z0, 342056, 1) in
          let z2 = bslice_put_u64_le_ret(z1, 342064, h0) in
          let z3 = bslice_put_u64_le_ret(z2, 342072, sz0) in
          let z4 = bslice_put_u64_le_ret(z3, 342080, 0) in
          let z5 = iterate(step_evj_scan, 255, z4) in
          bslice_get_u64_le(z5, 342080) == 2 ? (0 - 2) : bslice_get_u64_le(z5, 342056)
        )
      )
    )
  );

effect(mmap)
fn is_ev_mut_op(b:int) -> int =
  (st_eq(b, 151552, 330512) == 1 ||
   st_eq(b, 151552, 330528) == 1 ||
   st_eq(b, 151552, 330536) == 1 ||
   st_eq(b, 151552, 330544) == 1 ||
   st_eq(b, 151552, 330560) == 1 ||
   st_eq(b, 151552, 330568) == 1 ||
   st_eq(b, 151552, 330576) == 1) ? 1 : 0;

effect(mmap, openat, fstat, read, write, close)
fn step_evj_find_item(b:int, i:int) -> int =
  let rev = i + 1 in
  let max_rev = bslice_get_u64_le(b, 342048) in
  rev > max_rev ? b : (
    let sz = evj_read_commit(b, 150528, rev, 344064, 65536) in
    sz < 0 ? b : (
      let h = fnv1a_64(b, 344064, sz) in
      let em = bslice_get_u64_le(b, 342096) in
      let _p = (em > 0 ? put_s(b, 328464, 1) : 0) +
               put_s(b, 328408, 12) +
               put_u64(b, rev) +
               put_s(b, 328424, 9) +
               put_u64(b, sz) +
               put_s(b, 328440, 12) +
               put_hex64(b, h) +
               put_s(b, 328456, 2) in
      _p != 999999999 ? bslice_put_u64_le_ret(b, 342096, em + 1) : b
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn evj_cmd_query(b:int, argc:int, scan_rc:int) -> int =
  let q_ok = argc == 5 ? (
    let l4 = load_argv(b, 4, 152576, 1024) in
    l4 < 0 ? 0 : (
      has_dotdot(b, 152576) != 0 ? 2 : (
        let qsz = read_file_nofollow(b, 152576, 409600, 65536) in
        qsz < 0 ? 0 : (validate_json_object(b, 409600, qsz) == 1 ? 1 : 0)
      )
    )
  ) : 1 in
  q_ok == 2 ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (
    q_ok == 0 ? (put_e(b, 328288, 42) != 999999999 ? 1 : 1) : (
      scan_rc <= 1 ? (
        // Empty or rev-0-only store: exact byte-for-byte parity with Node
        (st_eq(b, 151552, 201904) == 1 ? put_s(b, 200200, 441) : (
         st_eq(b, 151552, 201920) == 1 ? put_s(b, 200648, 447) : (
         st_eq(b, 151552, 201928) == 1 ? put_s(b, 201096, 580) : (
         st_eq(b, 151552, 201936) == 1 ? put_s(b, 201680, 53) :
         put_s(b, 200112, 82))))) != 999999999 ? 0 : 1
      ) : (
        let rev = bslice_get_u64_le(b, 342048) in
        st_eq(b, 151552, 201904) == 1 ? (
          let p = put_s(b, 328552, 139) + put_u64(b, rev) +
                  put_s(b, 328696, 21) + put_u64(b, rev) +
                  put_s(b, 328720, 20) + put_u64(b, rev) +
                  put_s(b, 328744, 254) + put_u64(b, rev) +
                  put_s(b, 328544, 3) in
          p != 999999999 ? 0 : 1
        ) : (
          st_eq(b, 151552, 201920) == 1 ? (
            let p = put_s(b, 329000, 142) + put_u64(b, rev) +
                    put_s(b, 329144, 304) in
            p != 999999999 ? 0 : 1
          ) : (
            st_eq(b, 151552, 201928) == 1 ? (
              let p = put_s(b, 329456, 143) + put_u64(b, rev) +
                      put_s(b, 329600, 436) in
              p != 999999999 ? 0 : 1
            ) : (
              st_eq(b, 151552, 201936) == 1 ? (
                let p = put_s(b, 330040, 49) + put_u64(b, rev) +
                        put_s(b, 328544, 3) in
                p != 999999999 ? 0 : 1
              ) : (
                // find: emit commit item summaries
                let z0 = bslice_put_u64_le_ret(b, 342096, 0) in
                let _h = put_s(b, 328392, 14) in
                let z1 = iterate(step_evj_find_item, rev, z0) in
                let em = bslice_get_u64_le(z1, 342096) in
                let _t = put_s(b, 328472, 14) + put_u64(b, em) +
                         put_s(b, 328488, 49) + put_u64(b, rev) +
                         put_s(b, 328544, 3) in
                (_h + _t) != 999999999 ? 0 : 1
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, fstat, read, close)
fn step_evj_get_match(b:int, i:int) -> int =
  bslice_get_u64_le(b, 342152) != 0 ? b : (
    let rev = i + 1 in
    let sz = evj_read_commit(b, 150528, rev, 344064, 65536) in
    sz < 0 ? b : (
      let id_len = st_len(b, 152576) in
      (id_len > 0 && find_sub(b, 344064, sz, 152576, id_len) == 1) ? (
        bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 342152, rev), 342160, sz)
      ) : b
    )
  );

effect(mmap, openat, fstat, read, write, close)
fn evj_cmd_get(b:int, argc:int, scan_rc:int) -> int =
  argc != 5 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
    let l4 = load_argv(b, 4, 152576, 1024) in
    l4 < 0 ? 1 : (
      scan_rc <= 1 ? (
        let e = put_e(b, 328184, 55) +
                put_ecstr(b, 152576) + put_e(b, 172368, 3) in
        e != 999999999 ? 1 : 1
      ) : (
        let max_rev = bslice_get_u64_le(b, 342048) in
        let z0 = bslice_put_u64_le_ret(b, 342152, 0) in
        let z1 = iterate(step_evj_get_match, max_rev, z0) in
        bslice_get_u64_le(z1, 342152) == 0 ? (
          let e = put_e(b, 328184, 55) +
                  put_ecstr(b, 152576) + put_e(b, 172368, 3) in
          e != 999999999 ? 1 : 1
        ) : (

          put_s(b, 344064, bslice_get_u64_le(z1, 342160)) != 999999999 ? 0 : 1
        )
      )
    )
  );

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn evj_ensure_initialized(b:int, store_off:int) -> int =
  let l1 = evj_build_commits_dir(b, store_off, 335872) in
  let m1 = fx_evj_mkdirat(b + 335872 + (l1 & 0), 448) in
  let l2 = evj_build_checkpoints_dir(b, store_off + (m1 & 0), 337920) in
  let m2 = fx_evj_mkdirat(b + 337920 + (l2 & 0), 448) in
  let lt = evj_build_tmp_commit(b, store_off + (m2 & 0), 339968) in
  let lc = evj_build_commit_path(b, store_off + (lt & 0), 0, 337920) in
  evj_write_file_atomic(b, 339968 + (lc & 0), 337920, 327824, 295);

effect(mmap, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn evj_cmd_mutate(b:int, argc:int, scan_rc:int) -> int =
  argc != 5 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
    let l4 = load_argv(b, 4, 152576, 1024) in
    l4 < 0 ? 1 : (
      has_dotdot(b, 152576) != 0 ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (
        let rsz = read_file_nofollow(b, 152576, 409600, 32768) in
        rsz < 0 ? (
          let e = put_e(b, 163968, 41) + put_ecstr(b, 152576) + put_e(b, 164016, 2) in
          e != 999999999 ? 1 : 1
        ) : (
          validate_json_object(b, 409600, rsz) == 0 ? (
            put_e(b, 328240, 44) != 999999999 ? 1 : 1
          ) : (
            let init_rc = scan_rc == 0 ? evj_ensure_initialized(b, 150528) : 0 in
            init_rc < 0 ? (put_e(b, 328336, 54) != 999999999 ? 1 : 1) : (
              let next_rev = scan_rc == 0 ? 1 : (bslice_get_u64_le(b, 342048) + 1) in
              let prev_h = scan_rc == 0 ? fnv1a_64(b, 327824, 295) : bslice_get_u64_le(b, 342064) in
              let req_h = fnv1a_64(b, 409600, rsz) in
              let _r0 = evj_wr_reset(b, 344064) in
              let _r1 = _r0 != 999999999 ? evj_wr_bytes(b, 330096, 26) : 0 in
              let _r2 = _r1 != 999999999 ? evj_wr_cstr(b, 151552) : 0 in
              let _r3 = _r2 != 999999999 ? evj_wr_bytes(b, 330128, 12) : 0 in
              let _r4 = _r3 != 999999999 ? evj_wr_bytes(b, 409600, rsz) : 0 in
              let _r5 = _r4 != 999999999 ? evj_wr_bytes(b, 330144, 13) : 0 in
              let _r6 = _r5 != 999999999 ? evj_wr_hex64(b, prev_h) : 0 in
              let _r7 = _r6 != 999999999 ? evj_wr_bytes(b, 330160, 16) : 0 in
              let _r8 = _r7 != 999999999 ? evj_wr_hex64(b, req_h) : 0 in
              let _r9 = _r8 != 999999999 ? evj_wr_bytes(b, 330184, 13) : 0 in
              let _r10 = _r9 != 999999999 ? evj_wr_u64(b, next_rev) : 0 in
              let _r = _r10 != 999999999 ? evj_wr_bytes(b, 330200, 39) : 0 in
              let clen = bslice_get_u64_le(b, 342024 + (_r & 0)) in
              let _tp = evj_build_tmp_commit(b, 150528 + (clen & 0), 339968) in
              let _dp = evj_build_commit_path(b, 150528 + (_tp & 0), next_rev, 337920) in
              let wrc = evj_write_file_atomic(b, 339968 + (_dp & 0), 337920, 344064, clen) in
              wrc < 0 ? (put_e(b, 328336, 54) != 999999999 ? 1 : 1) : (
                let new_h = fnv1a_64(b, 344064, clen) in
                let p = put_s(b, 330240, 56) +
                        put_cstr(b, 151552) +
                        put_s(b, 330304, 13) +
                        put_u64(b, next_rev) +
                        put_s(b, 330320, 35) +
                        put_hex64(b, new_h) +
                        put_s(b, 330360, 3) in
                (_r + p) != 999999999 ? 0 : 1
              )
            )
          )
        )
      )
    )
  );

effect(mmap, write)
fn evj_cmd_retain(b:int, argc:int, scan_rc:int) -> int =
  let apply = argc == 5 ? (
    let l4 = load_argv(b, 4, 152576, 1024) in
    l4 < 0 ? 2 : (st_eq(b, 152576, 330584) == 1 ? 1 : 2)
  ) : (argc == 4 ? 0 : 2) in
  apply == 2 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
    let rev = scan_rc <= 0 ? 0 : bslice_get_u64_le(b, 342048) in
    let cnt = scan_rc <= 0 ? 0 : scan_rc in
    let p = put_s(b, 330368, 53) +
            (apply == 1 ? put_s(b, 330424, 4) : put_s(b, 330432, 5)) +
            put_s(b, 330440, 12) + put_u64(b, rev) +
            put_s(b, 330456, 11) + put_u64(b, cnt) +
            put_s(b, 330472, 16) in
    p != 999999999 ? 0 : 1
  );

effect(mmap, proc, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn cmd_evolution_store(b:int, argc:int) -> int =
  let l3 = load_argv(b, 3, 151552, 1024) in
  l3 < 0 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
    is_ev_known_op(b) == 0 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
      has_dotdot(b, 150528) != 0 ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) : (
        let scan_rc = evj_scan_store(b, 150528) in
        scan_rc == (0 - 1) ? (
          let e = put_e(b, 201840, 53) + put_ecstr(b, 150528) + put_e(b, 172368, 3) in
          e != 999999999 ? 1 : 1
        ) : (
          scan_rc == (0 - 2) ? (
            let e = put_e(b, 328120, 56) + put_ecstr(b, 150528) + put_e(b, 172368, 3) in
            e != 999999999 ? 1 : 1
          ) : (
            is_ev_query_op(b) == 1 ? (
              argc > 5 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : evj_cmd_query(b, argc, scan_rc)
            ) : (
              st_eq(b, 151552, 330496) == 1 ? evj_cmd_get(b, argc, scan_rc) : (
                st_eq(b, 151552, 330504) == 1 ? evj_cmd_retain(b, argc, scan_rc) : (
                  is_ev_mut_op(b) == 1 ? evj_cmd_mutate(b, argc, scan_rc) : (
                    (is_ev_req1_op(b) == 1 && argc < 5) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
                      (st_eq(b, 151552, 202160) == 1 && argc != 6) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
                        let e = put_e(b, 173216, 85) + put_ecstr(b, 151552) + put_e(b, 172368, 3) in
                        e != 999999999 ? 1 : 1
                      )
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

effect(mmap, proc, openat, mkdirat, fstat, read, write, fsync, rename, unlinkat, close)
fn cmd_evolution(b:int, argc:int) -> int =
  argc < 3 ? (put_s(b, 172376, 761) != 999999999 ? 0 : 1) : (
    let l2 = load_argv(b, 2, 150528, 1024) in
    l2 < 0 ? 1 : (
      st_eq(b, 150528, 163872) == 1 ? (put_s(b, 172376, 761) != 999999999 ? 0 : 1) : (
        st_eq(b, 150528, 163888) == 1 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) : (
          (st_eq(b, 150528, 173800) == 1 || st_eq(b, 150528, 173816) == 1 || st_eq(b, 150528, 173824) == 1 || st_eq(b, 150528, 173840) == 1 || st_eq(b, 150528, 173864) == 1 || st_eq(b, 150528, 173888) == 1 || st_eq(b, 150528, 173904) == 1 || st_eq(b, 150528, 173920) == 1 || st_eq(b, 150528, 173936) == 1 || st_eq(b, 150528, 173960) == 1 || st_eq(b, 150528, 173984) == 1 || st_eq(b, 150528, 174008) == 1 || st_eq(b, 150528, 174024) == 1 || st_eq(b, 150528, 174040) == 1 || st_eq(b, 150528, 174056) == 1 || st_eq(b, 150528, 174072) == 1 || st_eq(b, 150528, 174088) == 1) ? (
            exec_pure_gs_elf(b, 173144, argc, 2, 173304, 70)
          ) : (
            argc >= 4 ? cmd_evolution_store(b, argc) : (
              put_e(b, 172376, 761) != 999999999 ? 1 : 1
            )
          )
        )
      )
    )
  );



effect(mmap, proc, fs_ro, fs_rw, openat, mkdirat, fstat, getdents64, read, write, fsync, rename, unlinkat, close, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(786432) in
  b <= 0 ? fx_exit(127) : (
    let _ip0 = init_pool_0(b) in
    let _ip1 = init_pool_1(b) in
    let _is0 = init_stateful_all(b) in
    let _iev = init_evj_pool(b) in
    let _ip2 = init_pool_2(b) in
    let _ip3 = init_pool_3(b) in
    let _ip4 = init_pool_4(b) in
    let _ip5 = init_pool_5(b) in
    let _ip6 = init_pool_6(b) in
    let _ip7 = init_pool_7(b) in
    let _ip8 = init_pool_8(b) in
    let _ip9 = init_pool_9(b) in
    let _ip10 = init_pool_10(b) in
    let _ipe = init_ext_pool(b) in
    let _ipe2 = init_ext2_pool(b) in
    let argc = cli_argc() in
    let rc = (_ip0 + _ip1 + _ip2 + _ip3 + _ip4 + _ip5 + _ip6 + _ip7 + _ip8 + _ip9 + _ip10 + _ipe + _ipe2 + _is0 + _iev) != 999999999 ? cmd_evolution(b, argc) : 127 in
    fx_exit(rc)
  );

