// Pure-GS zero-libc *.projects.jsonl path existence gate.
// Verifies every JSON-string value for keys:
//   "path", "secondary_path", "entry", "dir", "bundle_entry"
// exists on disk via sys_openat(AT_FDCWD, path, O_RDONLY, 0).
// Usage: gs_projects_paths_check.elf <projects.jsonl>
// Requires the schema-valid JSONL input, actual EOF, exact lexical cursor, and >=1 checked path.
// Quoted nonpath values may contain escapes; escaped keys or path values are unsupported and rejected.
// Target values must be nonempty bounded strings. The strict passport schema validator remains separate.

/// [gs_projects_paths_check] cstr eq at (buf, off, end, b0, ...) -> int [effect: mmap].
effect(mmap) fn cstr_eq_at(buf:int, off:int, end:int, b0:int, b1:int, b2:int, b3:int) -> int =
  (off + 4 <= end) &&
  buf_byte(buf, off) == b0 &&
  buf_byte(buf, off + 1) == b1 &&
  buf_byte(buf, off + 2) == b2 &&
  buf_byte(buf, off + 3) == b3 ? 1 : 0;

/// [gs_projects_paths_check] is target key (buf, ks, ke) -> int [effect: mmap].
effect(mmap) fn is_target_key(buf:int, ks:int, ke:int) -> int =
  let kl = ke - ks in
  // "path" (4)
  (kl == 4 && cstr_eq_at(buf, ks, ke, 112, 97, 116, 104) == 1) ? 1 :
  // "dir" (3)
  (kl == 3 && buf_byte(buf, ks) == 100 && buf_byte(buf, ks + 1) == 105 && buf_byte(buf, ks + 2) == 114) ? 1 :
  // "entry" (5)
  (kl == 5 && cstr_eq_at(buf, ks, ke, 101, 110, 116, 114) == 1 && buf_byte(buf, ks + 4) == 121) ? 1 :
  // "bundle_entry" (12)
  (kl == 12 && cstr_eq_at(buf, ks, ke, 98, 117, 110, 100) == 1 &&
   cstr_eq_at(buf, ks + 4, ke, 108, 101, 95, 101) == 1 &&
   cstr_eq_at(buf, ks + 8, ke, 110, 116, 114, 121) == 1) ? 1 :
  // "secondary_path" (14)
  (kl == 14 && cstr_eq_at(buf, ks, ke, 115, 101, 99, 111) == 1 &&
   cstr_eq_at(buf, ks + 4, ke, 110, 100, 97, 114) == 1 &&
   cstr_eq_at(buf, ks + 8, ke, 121, 95, 112, 97) == 1 &&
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

/// [gs_projects_paths_check] Bounded input progress; require actual EOF.
effect(read,mmap) fn paths_read_step(n:int, i:int, fd:int, b:int) -> int =
  n < 0 || st_u64(b, 88) == 1 ? n :
  n >= 1048572 ? (0 - 1) :
  let g = sys_read(fd, b + 4096 + n, 1048572 - n) in
  g < 0 ? (0 - 1) : g == 0 ? n + (buf_set_u64(b, 88, 1) & 0) : n + g;

/// [gs_projects_paths_check] Validate one ASCII hex escape digit.
fn paths_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;

/// [gs_projects_paths_check] Enter a quoted token without losing its cursor.
effect(mmap) fn paths_begin_string(b:int, pos:int, mode:int) -> int =
  let z = buf_set_u64(b, 40, mode) + buf_set_u64(b, 48, pos + 1) +
    buf_set_u64(b, 96, 0) + buf_set_u64(b, 104, 0) in b + (z & 0);

/// [gs_projects_paths_check] Outside a string, preserve the opening quote.
effect(mmap) fn paths_outside(b:int, c:int, pos:int) -> int =
  c == 34 ? paths_begin_string(b, pos, 1) :
  (c < 32 && c != 9 && c != 10 && c != 13) ? wr_u64(b, 0, 21) :
  wr_u64(b, 40, 0);

/// [gs_projects_paths_check] Track escaped quotes and Unicode escape spelling.
effect(mmap) fn paths_plain_string(b:int, c:int, pos:int) -> int =
  let esc = st_u64(b, 96) in
  esc > 1 ? (paths_hex(c) == 1 ? wr_u64(b, 96, esc == 2 ? 0 : esc - 1) : wr_u64(b, 0, 21)) :
  esc == 1 ? (
    c == 117 ? wr_u64(b, 96, 5) :
    (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116) ?
      wr_u64(b, 96, 0) : wr_u64(b, 0, 21)
  ) :
  c < 32 ? wr_u64(b, 0, 21) :
  c == 92 ? (
    let z = buf_set_u64(b, 96, 1) + buf_set_u64(b, 104, 1) in b + (z & 0)
  ) :
  c == 34 ? (
    let z = buf_set_u64(b, 64, pos) + buf_set_u64(b, 40, 2) in b + (z & 0)
  ) : b;

/// [gs_projects_paths_check] Match only complete quoted keys followed by colon.
effect(mmap) fn paths_after_string(b:int, c:int, pos:int) -> int =
  (c == 32 || c == 9 || c == 13) ? b :
  c == 58 ? (
    st_u64(b, 104) != 0 ? wr_u64(b, 0, 21) :
    wr_u64(b, 40, is_target_key(b, st_u64(b, 48), st_u64(b, 64)) == 1 ? 3 : 0)
  ) : paths_outside(b, c, pos);

/// [gs_projects_paths_check] A supported path key must have a string value.
effect(mmap) fn paths_value_start(b:int, c:int, pos:int) -> int =
  (c == 32 || c == 9) ? b :
  c == 34 ? paths_begin_string(b, pos, 4) : wr_u64(b, 0, 21);

/// [gs_projects_paths_check] check val exists (b, vlen) -> int [effect: mmap, openat, close].
effect(mmap, openat, close) fn check_val_exists(b:int, vlen:int) -> int =
  vlen <= 0 ? 0 :
  let fd = sys_openat(0 - 100, b + 512, 655360, 0) in
  fd < 0 ? 1 : (let _c = sys_close(fd) in 0 + (_c & 0));

/// [gs_projects_paths_check] Validate one complete, unescaped bounded path.
effect(mmap, openat, close) fn paths_target_value(b:int, c:int, pos:int) -> int =
  let vs = st_u64(b, 48) in
  let vlen = pos - vs in
  c == 34 ? (
    (vlen <= 0 || vlen >= 510) ? wr_u64(b, 0, 21) :
    let z = buf_set_u64(b, 8, 0) + buf_set_u64(b, 16, vs) +
      buf_set_u64(b, 24, st_u64(b, 56)) + buf_set_u64(b, 32, 0) in
    let b1 = iterate(copy_val_step, vlen + 1, b + (z & 0)) in
    (st_u64(b1, 8) != 1 || st_u64(b1, 32) != vlen) ? wr_u64(b1, 0, 21) :
    check_val_exists(b1, vlen) != 0 ? wr_u64(b1, 0, 22) :
    let w = buf_set_u64(b1, 80, st_u64(b1, 80) + 1) + buf_set_u64(b1, 40, 0) in
    b1 + (w & 0)
  ) :
  (c < 32 || c == 92 || vlen >= 509) ? wr_u64(b, 0, 21) : b;

/// [gs_projects_paths_check] Linear quoted-token cursor; each step consumes one byte.
effect(mmap, openat, close) fn scan_key_step(b:int, i:int) -> int =
  let cur = st_u64(b, 72) in
  let lim = st_u64(b, 56) in
  (st_u64(b, 0) != 0 || cur >= lim) ? b :
  let c = buf_byte(b, cur) in
  let mode = st_u64(b, 40) in
  let b1 = mode == 0 ? paths_outside(b, c, cur) :
    mode == 1 ? paths_plain_string(b, c, cur) :
    mode == 2 ? paths_after_string(b, c, cur) :
    mode == 3 ? paths_value_start(b, c, cur) :
    mode == 4 ? paths_target_value(b, c, cur) : wr_u64(b, 0, 21) in
  wr_u64(b1, 72, cur + 1);

/// [gs_projects_paths_check] main (argc_dummy) -> int [effect: openat, read, close, mmap, exit].
effect(openat, read, close, mmap, exit) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc != 2 ? (let _e = sys_exit(2) in 2) :
  let b = sys_mmap_rw(2097152) in
  b <= 0 ? (let _e = sys_exit(3) in 3) :
  let fd = sys_openat(0 - 100, cli_argv_ptr(1), 655360, 0) in
  fd < 0 ? (let _e = sys_exit(4) in 4) :
  let r0 = buf_set_u64(b, 88, 0) in
  let n = iterate(paths_read_step, 4096, 0, fd, b + (r0 & 0)) in
  let cl = sys_close(fd) in
  (n <= 0 || n >= 1048572 || st_u64(b, 88) != 1 || cl != 0) ? (let _e = sys_exit(5) in 5) :
  let z = buf_set_u64(b, 0, 0) + buf_set_u64(b, 40, 0) + buf_set_u64(b, 56, 4096 + n) +
    buf_set_u64(b, 72, 4096) + buf_set_u64(b, 80, 0) + buf_set_u64(b, 96, 0) + buf_set_u64(b, 104, 0) in
  let b_end = iterate(scan_key_step, n, b + (z & 0)) in
  let err = st_u64(b_end, 0) in
  let checked = st_u64(b_end, 80) in
  err != 0 ? (let _e = sys_exit(err) in err) :
  (st_u64(b_end, 72) != 4096 + n || st_u64(b_end, 40) != 0 || st_u64(b_end, 96) != 0) ?
    (let _e = sys_exit(21) in 21) :
  checked <= 0 ? (let _e = sys_exit(6) in 6) :
  0 + (cl & 0);
