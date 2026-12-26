// tools/gs-cli/gs_dep_resolver.gs
// Phase 6: Pure-GS Zero-Libc Automatic Dependency Resolver & CAS Dep-Hash
// Detects std/slice.gs and shared_sha256_pure.gs usage automatically (kills manual --dep drift).

effect(mmap) fn dr_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn dr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap) fn dr_hex_d(d:int) -> int = d < 10 ? (48 + d) : (87 + d);

effect(mmap) fn dr_wr_hex64_step(acc:int, i:int, cfg:int) -> int =
  let b = buf_u64(cfg, 0) in
  let o = buf_u64(cfg, 8) in
  let v = buf_u64(cfg, 16) in
  let sh = (15 - i) * 4 in
  let u = dr_sb(b, o + i, dr_hex_d((v >> sh) & 15)) in
  acc + (u & 0);

effect(mmap) fn dr_wr_hex64(b:int, o:int, v:int, scratch:int) -> int =
  let u0 = buf_set_u64(scratch, 0, b) + buf_set_u64(scratch, 8, o) + buf_set_u64(scratch, 16, v) in
  let u1 = iterate(dr_wr_hex64_step, 16, 0, scratch) in
  o + 16 + ((u0 + u1) & 0);

effect(mmap) fn dr_match7_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? 1 : (
    let b = buf_u64(cfg, 0) in
    dr_ub(b, i) == buf_u64(cfg, 8) &&
    dr_ub(b, i + 1) == buf_u64(cfg, 16) &&
    dr_ub(b, i + 2) == buf_u64(cfg, 24) &&
    dr_ub(b, i + 3) == buf_u64(cfg, 32) &&
    dr_ub(b, i + 4) == buf_u64(cfg, 40) &&
    dr_ub(b, i + 5) == buf_u64(cfg, 48) &&
    dr_ub(b, i + 6) == buf_u64(cfg, 56) ? 1 : 0
  );

effect(mmap) fn dr_match7(b:int, len:int, sc:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  len < 7 ? 0 : (
    let u0 = buf_set_u64(sc, 0, b) + buf_set_u64(sc, 8, a0) +
             buf_set_u64(sc, 16, a1) + buf_set_u64(sc, 24, a2) +
             buf_set_u64(sc, 32, a3) + buf_set_u64(sc, 40, a4) +
             buf_set_u64(sc, 48, a5) + buf_set_u64(sc, 56, a6) in
    iterate(dr_match7_step, len - 6, 0, sc) + (u0 & 0)
  );

effect(mmap) fn dr_needs_slice(b:int, len:int, sc:int) -> int =
  // "bslice_" = 98,115,108,105,99,101,95
  dr_match7(b, len, sc, 98, 115, 108, 105, 99, 101, 95);

effect(mmap) fn dr_needs_sha(b:int, len:int, sc:int) -> int =
  // "sha256_" = 115,104,97,50,53,54,95
  dr_match7(b, len, sc, 115, 104, 97, 50, 53, 54, 95);

effect(mmap) fn dr_fnv_step(acc:int, i:int, b:int) -> int =
  let x = acc ^ dr_ub(b, i) in
  x * 1099511628211;

effect(mmap) fn dr_fnv64(b:int, len:int) -> int =
  iterate(dr_fnv_step, len, 2166136261, b);

effect(mmap) fn dr_eq_st(p:int) -> int =
  dr_ub(p, 0) == 45 && dr_ub(p, 1) == 45 && dr_ub(p, 2) == 115 &&
  dr_ub(p, 3) == 101 && dr_ub(p, 4) == 108 && dr_ub(p, 5) == 102 ? 1 : 0;

effect(mmap) fn dr_emit(ob:int, nslice:int, nsha:int, h:int, scratch:int) -> int =
  let u0 = dr_sb(ob, 0, 71) + dr_sb(ob, 1, 83) + dr_sb(ob, 2, 95) + dr_sb(ob, 3, 68) +
           dr_sb(ob, 4, 69) + dr_sb(ob, 5, 80) + dr_sb(ob, 6, 95) + dr_sb(ob, 7, 82) +
           dr_sb(ob, 8, 69) + dr_sb(ob, 9, 83) + dr_sb(ob, 10, 79) + dr_sb(ob, 11, 76) +
           dr_sb(ob, 12, 86) + dr_sb(ob, 13, 69) + dr_sb(ob, 14, 32) in
  let u1 = dr_sb(ob, 15, 115) + dr_sb(ob, 16, 108) + dr_sb(ob, 17, 105) + dr_sb(ob, 18, 99) +
           dr_sb(ob, 19, 101) + dr_sb(ob, 20, 61) + dr_sb(ob, 21, 48 + nslice) in
  let u2 = dr_sb(ob, 22, 32) + dr_sb(ob, 23, 115) + dr_sb(ob, 24, 104) + dr_sb(ob, 25, 97) +
           dr_sb(ob, 26, 50) + dr_sb(ob, 27, 53) + dr_sb(ob, 28, 54) + dr_sb(ob, 29, 61) +
           dr_sb(ob, 30, 48 + nsha) in
  let u3 = dr_sb(ob, 31, 32) + dr_sb(ob, 32, 104) + dr_sb(ob, 33, 97) + dr_sb(ob, 34, 115) +
           dr_sb(ob, 35, 104) + dr_sb(ob, 36, 61) in
  let p1 = dr_wr_hex64(ob, 37, h, scratch) in
  let u4 = dr_sb(ob, p1, 10) in
  p1 + 1 + ((u0 + u1 + u2 + u3 + u4) & 0);

effect(mmap, fs_ro, openat, read, write, close, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(262144) in
  let argc = cli_argc() in
  let is_st = argc >= 2 ? dr_eq_st(cli_argv_ptr(1)) : 1 in
  is_st == 1 ? (
    let tb = mem in
    let sc = mem + 1024 in
    let u0 = dr_sb(tb, 0, 98) + dr_sb(tb, 1, 115) + dr_sb(tb, 2, 108) + dr_sb(tb, 3, 105) +
             dr_sb(tb, 4, 99) + dr_sb(tb, 5, 101) + dr_sb(tb, 6, 95) + dr_sb(tb, 7, 103) in
    let ns = dr_needs_slice(tb, 8, sc) in
    let na = dr_needs_sha(tb, 8, sc) in
    let h = dr_fnv64(tb, 8) in
    let ob = mem + 512 in
    let ml = dr_emit(ob, ns, na, h, sc) in
    let w = (ns == 1 && na == 0) ? sys_write(1, ob + (u0 & 0), ml) : 0 in
    sys_exit(ns == 1 && na == 0 && w == ml ? 0 : 1)
  ) : (
    let path = cli_argv_ptr(1) in
    let fd = sys_openat(0 - 100, path, 0, 0) in
    fd < 0 ? sys_exit(2) : (
      let buf = mem + 4096 in
      let n = sys_read(fd, buf, 196608) in
      let cl = sys_close(fd) in
      n <= 0 ? sys_exit(3) : (
        let sc = mem + 1024 in
        let ns = dr_needs_slice(buf, n, sc) in
        let na = dr_needs_sha(buf, n, sc) in
        let h = dr_fnv64(buf, n) in
        let ob = mem + 512 in
        let ml = dr_emit(ob, ns, na, h, sc) in
        let w = sys_write(1, ob + (cl & 0), ml) in
        sys_exit(w == ml ? 0 : 1)
      )
    )
  );
