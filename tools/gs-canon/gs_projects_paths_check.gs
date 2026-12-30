// Pure-GS zero-libc *.projects.jsonl path existence gate.
// Verifies every JSON-string value for keys:
//   "path", "secondary_path", "entry", "dir", "bundle_entry"
// exists on disk via sys_openat(AT_FDCWD, path, O_RDONLY, 0).
// Usage: gs_projects_paths_check.elf <projects.jsonl>
// Exits 0 if all checked paths exist and >=1 line parsed; non-zero fail-closed otherwise.

/// [gs_projects_paths_check] cstr eq at (buf, off, end, w32) -> int [effect: mmap].
effect(mmap) fn cstr_eq_at(buf:int, off:int, end:int, w32:int) -> int =
  (off + 4 <= end) &&
  buf_byte(buf, off) == (w32 & 255) &&
  buf_byte(buf, off + 1) == ((w32 >> 8) & 255) &&
  buf_byte(buf, off + 2) == ((w32 >> 16) & 255) &&
  buf_byte(buf, off + 3) == ((w32 >> 24) & 255) ? 1 : 0;

/// [gs_projects_paths_check] is target key (buf, ks, ke) -> int [effect: mmap].
effect(mmap) fn is_target_key(buf:int, ks:int, ke:int) -> int =
  let kl = ke - ks in
  // "path" (4)
  (kl == 4 && cstr_eq_at(buf, ks, ke, 112 | (97 << 8) | (116 << 16) | (104 << 24)) == 1) ? 1 :
  // "dir" (3)
  (kl == 3 && buf_byte(buf, ks) == 100 && buf_byte(buf, ks + 1) == 105 && buf_byte(buf, ks + 2) == 114) ? 1 :
  // "entry" (5)
  (kl == 5 && cstr_eq_at(buf, ks, ke, 101 | (110 << 8) | (116 << 16) | (114 << 24)) == 1 && buf_byte(buf, ks + 4) == 121) ? 1 :
  // "bundle_entry" (12)
  (kl == 12 && cstr_eq_at(buf, ks, ke, 98 | (117 << 8) | (110 << 16) | (100 << 24)) == 1 &&
   cstr_eq_at(buf, ks + 4, ke, 108 | (101 << 8) | (95 << 16) | (101 << 24)) == 1 &&
   cstr_eq_at(buf, ks + 8, ke, 110 | (116 << 8) | (114 << 16) | (121 << 24)) == 1) ? 1 :
  // "secondary_path" (14)
  (kl == 14 && cstr_eq_at(buf, ks, ke, 115 | (101 << 8) | (99 << 16) | (111 << 24)) == 1 &&
   cstr_eq_at(buf, ks + 4, ke, 110 | (100 << 8) | (97 << 16) | (114 << 24)) == 1 &&
   cstr_eq_at(buf, ks + 8, ke, 121 | (95 << 8) | (112 << 16) | (97 << 24)) == 1 &&
   buf_byte(buf, ks + 12) == 116 && buf_byte(buf, ks + 13) == 104) ? 1 :
  0;

/// [gs_projects_paths_check] st u64 (b, off) -> int [effect: mmap].
effect(mmap) fn st_u64(b:int, off:int) -> int = buf_u64(b, off);

/// [gs_projects_paths_check] wr u64 (b, off, v) -> int [effect: mmap].
effect(mmap) fn wr_u64(b:int, off:int, v:int) -> int =
  let _w = buf_set_u64(b, off, v) in b;

/// [gs_projects_paths_check] copy val step (b, i) -> int [effect: mmap].
effect(mmap) fn copy_val_step(b:int, i:int) -> int =
  let done = st_u64(b, 8) in
  let src = st_u64(b, 16) in
  let lim = st_u64(b, 24) in
  let pos = src + i in
  done != 0 ? b :
  (pos >= lim || i >= 510) ? wr_u64(b, 8, 2) :
  let ch = buf_byte(b, pos) in
  ch == 34 ? (
    let _z = buf_set_byte(b, 512 + i, 0) in
    let _l = buf_set_u64(b, 32, i) in
    wr_u64(b, 8, 1)
  ) : (
    let _c = buf_set_byte(b, 512 + i, ch) in b
  );

/// [gs_projects_paths_check] find quote step (b, i) -> int [effect: mmap].
effect(mmap) fn find_quote_step(b:int, i:int) -> int =
  let done = st_u64(b, 40) in
  let pos = st_u64(b, 48) + i in
  let lim = st_u64(b, 56) in
  done != 0 ? b :
  pos >= lim ? wr_u64(b, 40, 2) :
  buf_byte(b, pos) == 34 ? (
    let _p = buf_set_u64(b, 64, pos) in
    wr_u64(b, 40, 1)
  ) : b;

/// [gs_projects_paths_check] check val exists (b, vlen) -> int [effect: mmap, openat, close].
effect(mmap, openat, close) fn check_val_exists(b:int, vlen:int) -> int =
  vlen <= 0 ? 0 :
  let fd = sys_openat(0 - 100, b + 512, 655360, 0) in
  fd < 0 ? 1 : (let _c = sys_close(fd) in 0 + (_c & 0));

/// [gs_projects_paths_check] scan key step (b, i) -> int [effect: mmap, openat, close].
effect(mmap, openat, close) fn scan_key_step(b:int, i:int) -> int =
  let err = st_u64(b, 0) in
  let cur = st_u64(b, 72) in
  let lim = st_u64(b, 56) in
  (err != 0 || cur >= lim) ? b :
  let _r1 = buf_set_u64(b, 40, 0) in
  let _r2 = buf_set_u64(b, 48, cur) in
  let b1 = iterate(find_quote_step, 1024, b) in
  let st1 = st_u64(b1, 40) in
  st1 != 1 ? wr_u64(b1, 72, st1 == 2 ? lim : cur + 1024) :
  let ks = st_u64(b1, 64) + 1 in
  let _r3 = buf_set_u64(b1, 40, 0) in
  let _r4 = buf_set_u64(b1, 48, ks) in
  let b2 = iterate(find_quote_step, 256, b1) in
  st_u64(b2, 40) != 1 ? wr_u64(b2, 72, ks + 256) :
  let ke = st_u64(b2, 64) in
  let after = ke + 1 in
  let is_k = is_target_key(b2, ks, ke) in
  (is_k == 1 && after < lim && buf_byte(b2, after) == 58 && (after + 1) < lim && buf_byte(b2, after + 1) == 34) ? (
    let vs = after + 2 in
    let _v1 = buf_set_u64(b2, 8, 0) in
    let _v2 = buf_set_u64(b2, 16, vs) in
    let _v3 = buf_set_u64(b2, 24, lim) in
    let _v4 = buf_set_u64(b2, 32, 0) in
    let b3 = iterate(copy_val_step, 512, b2) in
    let vst = st_u64(b3, 8) in
    let vlen = st_u64(b3, 32) in
    vst != 1 ? wr_u64(b3, 0, 21) :
    let bad = check_val_exists(b3, vlen) in
    bad != 0 ? wr_u64(b3, 0, 22) :
    let _ok = buf_set_u64(b3, 80, st_u64(b3, 80) + 1) in
    wr_u64(b3, 72, vs + vlen + 1)
  ) : wr_u64(b2, 72, after);

/// [gs_projects_paths_check] main (argc_dummy) -> int [effect: openat, read, close, mmap, exit].
effect(openat, read, close, mmap, exit) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc != 2 ? (let _e = sys_exit(2) in 2) :
  let b = sys_mmap_rw(2097152) in
  b < 0 ? (let _e = sys_exit(3) in 3) :
  let fd = sys_openat(0 - 100, cli_argv_ptr(1), 655360, 0) in
  fd < 0 ? (let _e = sys_exit(4) in 4) :
  let n = sys_read(fd, b + 4096, 1048572) in
  let _cl = sys_close(fd) in
  (n <= 0 || n >= 1048572) ? (let _e = sys_exit(5) in 5) :
  let _z0 = buf_set_u64(b, 0, 0) in
  let _z1 = buf_set_u64(b, 56, 4096 + n) in
  let _z2 = buf_set_u64(b, 72, 4096) in
  let _z3 = buf_set_u64(b, 80, 0) in
  let b_end = iterate(scan_key_step, 16384, b) in
  let err = st_u64(b_end, 0) in
  let checked = st_u64(b_end, 80) in
  err != 0 ? (let _e = sys_exit(err) in err) :
  checked <= 0 ? (let _e = sys_exit(6) in 6) :
  0 + (_cl & 0);
