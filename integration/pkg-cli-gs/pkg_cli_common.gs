// Shared zero-libc helpers for integration/pkg-cli-gs/{gs_pkg_cli,pkg-evo,pkg-work}.gs (salt=92901)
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

/// Checks whether ws.
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

effect(write)
/// Stores s.
fn put_s(b:int, off:int, n:int) -> int =
  let w = fx_write(1, b + off, n) in
  w != 999999999 ? 0 : 1;

effect(write)
/// Stores e.
fn put_e(b:int, off:int, n:int) -> int =
  let w = fx_write(2, b + off, n) in
  w != 999999999 ? 0 : 1;

effect(mmap)
/// Implements step zero.
fn step_zero(b:int, i:int) -> int =
  let z = buf_set_byte(b, bslice_get_u64_le(b, 157216) + i, 0) in
  z != 999999999 ? b : b;

effect(mmap)
/// Implements zero mem.
fn zero_mem(b:int, dst:int, n:int) -> int =
  let z = bslice_put_u64_le_ret(b, 157216, dst) in
  iterate(step_zero, n, z);

effect(mmap)
/// Implements step copy.
fn step_copy(b:int, i:int) -> int =
  let c = buf_byte(b, bslice_get_u64_le(b, 157224) + i) in
  let z = buf_set_byte(b, bslice_get_u64_le(b, 157216) + i, c) in
  z != 999999999 ? b : b;

effect(mmap)
/// Copies mem.
fn copy_mem(b:int, dst:int, src:int, n:int) -> int =
  let z1 = bslice_put_u64_le_ret(b, 157216, dst) in
  let z2 = bslice_put_u64_le_ret(z1, 157224, src) in
  iterate(step_copy, n, z2);

effect(mmap)
/// Implements step copy cstr.
fn step_copy_cstr(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    let c = buf_byte(b, bslice_get_u64_le(b, 157224) + i) in
    let z = buf_set_byte(b, bslice_get_u64_le(b, 157216) + i, c) in
    c == 0 ? (z != 999999999 ? bslice_put_u64_le_ret(b, 157264, 1) : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
/// Copies cstr.
fn copy_cstr(b:int, dst:int, src:int, cap:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157216, dst) in
  let z1 = bslice_put_u64_le_ret(z0, 157224, src) in
  let z2 = bslice_put_u64_le_ret(z1, 157264, 0) in
  let z3 = iterate(step_copy_cstr, cap - 1, z2) in
  let z4 = buf_set_byte(z3, dst + cap - 1, 0) in
  z4 != 999999999 ? 0 : 1;

effect(mmap)
/// Implements step load argv.
fn step_load_argv(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    let c = cli_argv_byte(bslice_get_u64_le(b, 157240), i) in
    let z = buf_set_byte(b, bslice_get_u64_le(b, 157216) + i, c) in
    c == 0 ? (z != 999999999 ? bslice_put_u64_le_ret(b, 157264, 1) : b) : (z != 999999999 ? b : b)
  );

effect(mmap)
/// Loads argv.
fn load_argv(b:int, idx:int, dst:int, cap:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157240, idx) in
  let z1 = bslice_put_u64_le_ret(z0, 157216, dst) in
  let z2 = bslice_put_u64_le_ret(z1, 157264, 0) in
  let z3 = iterate(step_load_argv, cap - 1, z2) in
  let z4 = buf_set_byte(z3, dst + cap - 1, 0) in
  z4 != 999999999 ? 0 : 1;

effect(mmap)
/// Implements step st len.
fn step_st_len(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    buf_byte(b, bslice_get_u64_le(b, 157224) + i) == 0 ? bslice_put_u64_le_ret(b, 157264, 1) : bslice_put_u64_le_ret(b, 157256, i + 1)
  );

effect(mmap)
/// Runs self-test check for len.
fn st_len(b:int, off:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157224, off) in
  let z1 = bslice_put_u64_le_ret(z0, 157264, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 157256, 0) in
  let z3 = iterate(step_st_len, 1024, z2) in
  bslice_get_u64_le(z3, 157256);

effect(mmap, write)
/// Stores cstr.
fn put_cstr(b:int, off:int) -> int =
  put_s(b, off, st_len(b, off));

effect(mmap)
/// Implements step st eq.
fn step_st_eq(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    let ba = buf_byte(b, bslice_get_u64_le(b, 157272) + i) in
    let bc = buf_byte(b, bslice_get_u64_le(b, 157280) + i) in
    ba != bc ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157256, 0), 157264, 1) : (
      ba == 0 ? bslice_put_u64_le_ret(b, 157264, 1) : b
    )
  );

effect(mmap)
/// Runs self-test check for eq.
fn st_eq(b:int, a:int, c:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157272, a) in
  let z1 = bslice_put_u64_le_ret(z0, 157280, c) in
  let z2 = bslice_put_u64_le_ret(z1, 157264, 0) in
  let z3 = bslice_put_u64_le_ret(z2, 157256, 1) in
  let z4 = iterate(step_st_eq, 1024, z3) in
  bslice_get_u64_le(z4, 157256);

effect(mmap)
/// Implements step st starts.
fn step_st_starts(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    let bp = buf_byte(b, bslice_get_u64_le(b, 157280) + i) in
    bp == 0 ? bslice_put_u64_le_ret(b, 157264, 1) : (
      buf_byte(b, bslice_get_u64_le(b, 157272) + i) != bp ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157256, 0), 157264, 1) : b
    )
  );

effect(mmap)
/// Runs self-test check for starts.
fn st_starts(b:int, s:int, pfx:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157272, s) in
  let z1 = bslice_put_u64_le_ret(z0, 157280, pfx) in
  let z2 = bslice_put_u64_le_ret(z1, 157264, 0) in
  let z3 = bslice_put_u64_le_ret(z2, 157256, 1) in
  let z4 = iterate(step_st_starts, 1024, z3) in
  bslice_get_u64_le(z4, 157256);

effect(mmap)
/// Implements step fsub in.
fn step_fsub_in(b:int, j:int) -> int =
  bslice_get_u64_le(b, 157740) == 0 ? b : (
    let bc = buf_byte(b, bslice_get_u64_le(b, 157700) + bslice_get_u64_le(b, 157748) + j) in
    let nc = buf_byte(b, bslice_get_u64_le(b, 157716) + j) in
    bc != nc ? bslice_put_u64_le_ret(b, 157740, 0) : b
  );

effect(mmap)
/// Implements step fsub out.
fn step_fsub_out(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157732) != 0 ? b : (
    let z0 = bslice_put_u64_le_ret(b, 157748, i) in
    let z1 = bslice_put_u64_le_ret(z0, 157740, 1) in
    let z2 = iterate(step_fsub_in, bslice_get_u64_le(b, 157724), z1) in
    bslice_get_u64_le(z2, 157740) == 1 ? bslice_put_u64_le_ret(z2, 157732, 1) : z2
  );

effect(mmap)
/// Finds sub.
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

effect(mmap)
/// Implements step digits.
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
/// Implements step rev digits.
fn step_rev_digits(b:int, j:int) -> int =
  let ln = bslice_get_u64_le(b, 157768) in
  let c = buf_byte(b, 156880 + (ln - 1 - j)) in
  let z = buf_set_byte(b, 156880 + 32 + j, c) in
  z != 999999999 ? b : b;

effect(mmap, write)
/// Stores u64.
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

effect(mmap)
/// Implements step hex.
fn step_hex(b:int, i:int) -> int =
  let v = bslice_get_u64_le(b, 157248) in
  let nib = (v >> ((15 - i) * 4)) & 15 in
  let ch = buf_byte(b, 160000 + nib) in
  let z = buf_set_byte(b, 156944 + i, ch) in
  z != 999999999 ? b : b;

effect(mmap, write)
/// Stores hex64.
fn put_hex64(b:int, v:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157248, v) in
  let z1 = iterate(step_hex, 16, z0) in
  put_s(z1, 156944, 16);

effect(mmap)
/// Implements step fnv.
fn step_fnv(b:int, i:int) -> int =
  let c = buf_byte(b, bslice_get_u64_le(b, 157224) + i) in
  let h = (bslice_get_u64_le(b, 157256) ^ c) * 1099511628211 in
  bslice_put_u64_le_ret(b, 157256, h);

effect(mmap)
/// Implements fnv1a 64.
fn fnv1a_64(b:int, off:int, n:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 157224, off) in
  let z1 = bslice_put_u64_le_ret(z0, 157256, 0 - 3750763034362895579) in
  let z2 = iterate(step_fnv, n, z1) in
  bslice_get_u64_le(z2, 157256);

effect(mmap)
/// Implements step parse u64.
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
/// Parses u64.
fn parse_u64(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? (0 - 1) : (
    let z0 = bslice_put_u64_le_ret(b, 157224, off) in
    let z1 = bslice_put_u64_le_ret(z0, 157264, 0) in
    let z2 = bslice_put_u64_le_ret(z1, 157256, 0) in
    let z3 = iterate(step_parse_u64, 64, z2) in
    bslice_get_u64_le(z3, 157256)
  );

effect(mmap)
/// Implements step dd.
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
/// Checks whether dotdot.
fn has_dotdot(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 1 : (
    let n = st_len(b, off) in
    let z0 = bslice_put_u64_le_ret(b, 157224, off) in
    let z1 = bslice_put_u64_le_ret(z0, 157232, n) in
    let z2 = bslice_put_u64_le_ret(z1, 157256, 0) in
    let z3 = iterate(step_dd, n, z2) in
    bslice_get_u64_le(z3, 157256)
  );

effect(mmap)
/// Implements join path.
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

effect(mmap, read)
/// Implements step read file.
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
/// Reads file nofollow.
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

effect(mmap)
/// Implements step skip ws jpos.
fn step_skip_ws_jpos(b:int, step:int) -> int =
  let p = bslice_get_u64_le(b, 157316) in
  let ln = bslice_get_u64_le(b, 157308) in
  (p < ln && is_ws(buf_byte(b, bslice_get_u64_le(b, 157300) + p)) == 1) ? bslice_put_u64_le_ret(b, 157316, p + 1) : b;

effect(mmap)
/// Implements step key scan.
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
/// Implements step key ws.
fn step_key_ws(b:int, step:int) -> int =
  let kp = bslice_get_u64_le(b, 157388) in
  let ln = bslice_get_u64_le(b, 157308) in
  (kp < ln && is_ws(buf_byte(b, bslice_get_u64_le(b, 157300) + kp)) == 1) ? bslice_put_u64_le_ret(b, 157388, kp + 1) : b;

effect(mmap)
/// Implements step json.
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
/// Validates json object.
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

effect(mmap)
/// Implements step docname.
fn step_docname(b:int, i:int) -> int =
  bslice_get_u64_le(b, 157264) != 0 ? b : (
    let c = buf_byte(b, bslice_get_u64_le(b, 157224) + i) in
    c == 0 ? bslice_put_u64_le_ret(b, 157264, 1) : (
      ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || (i > 0 && c == 45)) ? b : bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 157256, 0), 157264, 1)
    )
  );

effect(mmap)
/// Implements valid doc name.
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

effect(write)
/// Implements cmd list.
fn cmd_list(b:int) -> int =
  let a = put_s(b, 160281, 54) + put_s(b, 160336, 46) + put_s(b, 160383, 57) + put_s(b, 160441, 59) + put_s(b, 160501, 57) + put_s(b, 160559, 69) + put_s(b, 160629, 57) + put_s(b, 160687, 67) + put_s(b, 160755, 73) in
  a != 999999999 ? 0 : 1;

effect(mmap, openat, read, close)
/// Implements step docs inner.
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
/// Implements step docs outer.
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
/// Implements cmd docs.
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

effect(mmap, openat, read, write, close)
/// Implements cmd analyze.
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

effect(mmap, openat, read, close)
/// Implements step impact.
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
/// Implements cmd impact.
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

effect(mmap, openat, read, write, close)
/// Implements cmd demo.
fn cmd_demo(b:int, path_off:int) -> int =
  let sz = read_file_nofollow(b, path_off, 0, 65536) in
  sz < 0 ? (put_e(b, 161251, 16) != 999999999 ? 3 : 1) : (
    find_sub(b, 0, sz, 162565, 16) == 0 ? (put_e(b, 161268, 27) != 999999999 ? 3 : 1) : (
      let p = put_s(b, 161296, 94) + put_u64(b, 130) + put_s(b, 161391, 27) + put_s(b, 161419, 6) + put_s(b, 161433, 13) + put_u64(b, 1) + put_s(b, 161447, 3) in
      p != 999999999 ? 0 : 1
    )
  );

effect(mmap, openat, read, write, close)
/// Implements cmd test http.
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

effect(mmap)
/// Implements step bootstrap.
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
/// Implements cmd bootstrap.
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

effect(mmap)
/// Implements step test args.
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
/// Implements cmd test.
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

effect(mmap, write)
/// Implements cmd selftest.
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

effect(unlinkat) fn fx_evj_unlinkat(p:int) -> int = sys_unlinkat(0 - 100, p, 0);

// --- Shared evj writer helpers (salt=102801) ---

effect(mmap)
/// Implements evj wr reset.
fn evj_wr_reset(b:int, dst:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 342016, dst) in
  let z1 = bslice_put_u64_le_ret(z0, 342024, 0) in
  bslice_get_u64_le(z1, 342024);

effect(mmap)
/// Implements evj wr byte.
fn evj_wr_byte(b:int, c:int) -> int =
  let pos = bslice_get_u64_le(b, 342024) in
  let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, c & 255) in
  let z1 = z0 != 999999999 ? bslice_put_u64_le_ret(b, 342024, pos + 1) : b in
  bslice_get_u64_le(z1, 342024);

effect(mmap)
/// Implements step evj wr bytes.
fn step_evj_wr_bytes(b:int, i:int) -> int =
  let pos = bslice_get_u64_le(b, 342024) in
  let c = buf_byte(b, bslice_get_u64_le(b, 342032) + i) in
  let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, c) in
  z0 != 999999999 ? bslice_put_u64_le_ret(b, 342024, pos + 1) : b;

effect(mmap)
/// Implements evj wr bytes.
fn evj_wr_bytes(b:int, src:int, n:int) -> int =
  n <= 0 ? bslice_get_u64_le(b, 342024) : (
    let z0 = bslice_put_u64_le_ret(b, 342032, src) in
    let z1 = iterate(step_evj_wr_bytes, n, z0) in
    bslice_get_u64_le(z1, 342024)
  );

effect(mmap)
/// Implements step evj wr cstr.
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
/// Implements evj wr cstr.
fn evj_wr_cstr(b:int, src:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 342032, src) in
  let z1 = bslice_put_u64_le_ret(z0, 342040, 0) in
  let z2 = iterate(step_evj_wr_cstr, 1024, z1) in
  bslice_get_u64_le(z2, 342024);

effect(mmap)
/// Implements step evj wr pad16.
fn step_evj_wr_pad16(b:int, i:int) -> int =
  let v = bslice_get_u64_le(b, 342136) in
  let d = v % 10 in
  let pos = bslice_get_u64_le(b, 342024) + (15 - i) in
  let z0 = buf_set_byte(b, bslice_get_u64_le(b, 342016) + pos, 48 + d) in
  z0 != 999999999 ? bslice_put_u64_le_ret(b, 342136, v / 10) : b;

effect(mmap)
/// Implements evj wr pad16.
fn evj_wr_pad16(b:int, v:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 342136, v) in
  let z1 = iterate(step_evj_wr_pad16, 16, z0) in
  let z2 = bslice_put_u64_le_ret(z1, 342024, bslice_get_u64_le(z1, 342024) + 16) in
  bslice_get_u64_le(z2, 342024);

effect(mmap)
/// Implements evj build commits dir.
fn evj_build_commits_dir(b:int, store_off:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327680, 8) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _3;

effect(mmap)
/// Implements evj build commit path.
fn evj_build_commit_path(b:int, store_off:int, rev:int, dst:int) -> int =
  let _0 = evj_wr_reset(b, dst) in
  let _1 = _0 != 999999999 ? evj_wr_cstr(b, store_off) : 0 in
  let _2 = _1 != 999999999 ? evj_wr_bytes(b, 327744, 9) : 0 in
  let _3 = _2 != 999999999 ? evj_wr_pad16(b, rev) : 0 in
  let _4 = _3 != 999999999 ? evj_wr_bytes(b, 327760, 5) : 0 in
  let _5 = _4 != 999999999 ? evj_wr_byte(b, 0) : 0 in
  _5;
