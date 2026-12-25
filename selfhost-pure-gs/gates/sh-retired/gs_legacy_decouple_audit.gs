// Pure-GS zero-libc legacy-archive & .mjs caller directory audit (W18/W19 cutover).
// Replaces scripts/gs-legacy-decouple-audit.sh using ABI v2 primitives:
//   sys_mmap_rw, sys_openat, sys_getdents64, sys_close, buf_byte, buf_set_byte,
//   sys_write, sys_write_byte, sys_write_i64, cli_argc, cli_argv_ptr, sys_exit.
// Layout of mmap(131072) buffer:
//   [0..65535]      getdents64 linux_dirent64 chunk buffer
//   [65536..65539]  u32 LE: pos (current byte offset inside chunk)
//   [65540..65543]  u32 LE: n   (bytes returned by sys_getdents64)
//   [65544..65547]  u32 LE: acc (matching file counter)
//   [65548]         u8:     mode (0 = non-README regular files, 1 = *.mjs regular files)
//   [65552..65555]  u32 LE: tmp name offset
//   [65556..65559]  u32 LE: tmp name len
//   [65560]         u8:     tmp done flag
// CLI:
//   gs_legacy_decouple_audit.elf <archive_dir> <archive_sub_dir> <src_dir> <test_dir>
//   (exits 2 if argc < 5, exits 11..14 if directory cannot be opened)
// Output (stdout, env -i PATH=""):
//   GS_LEGACY_DECOUPLE_AUDIT archive_files=<N> src_mjs=<S> test_mjs=<T>

fn rd_u16(buf:int, off:int) -> int =
  buf_byte(buf, off) + (buf_byte(buf, off + 1) << 8);

fn rd_u32(buf:int, off:int) -> int =
  buf_byte(buf, off) +
  (buf_byte(buf, off + 1) << 8) +
  (buf_byte(buf, off + 2) << 16) +
  (buf_byte(buf, off + 3) << 24);

fn wr_u32(buf:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(buf, off, v & 255) in
  let b1 = buf_set_byte(buf, off + 1, (v >> 8) & 255) in
  let b2 = buf_set_byte(buf, off + 2, (v >> 16) & 255) in
  let b3 = buf_set_byte(buf, off + 3, (v >> 24) & 255) in
  (b0 >= 0 && b1 >= 0 && b2 >= 0 && b3 >= 0) ? buf : buf;

fn is_dot_or_dotdot(buf:int, off:int) -> int =
  let b0 = buf_byte(buf, off) in
  let b1 = buf_byte(buf, off + 1) in
  let b2 = buf_byte(buf, off + 2) in
  (b0 == 46 && b1 == 0) ? 1 :
  ((b0 == 46 && b1 == 46 && b2 == 0) ? 1 : 0);

fn is_readme_md(buf:int, off:int) -> int =
  (buf_byte(buf, off) == 82 &&
   buf_byte(buf, off + 1) == 69 &&
   buf_byte(buf, off + 2) == 65 &&
   buf_byte(buf, off + 3) == 68 &&
   buf_byte(buf, off + 4) == 77 &&
   buf_byte(buf, off + 5) == 69 &&
   buf_byte(buf, off + 6) == 46 &&
   buf_byte(buf, off + 7) == 109 &&
   buf_byte(buf, off + 8) == 100 &&
   buf_byte(buf, off + 9) == 0) ? 1 : 0;

fn step_nlen(buf:int, i:int) -> int =
  let done = buf_byte(buf, 65560) in
  done != 0 ? buf :
  let off = rd_u32(buf, 65552) in
  (buf_byte(buf, off + i) == 0) ?
    (let s1 = wr_u32(buf, 65556, i) in
     let s2 = buf_set_byte(s1, 65560, 1) in
     (s2 >= 0) ? buf : buf) :
    buf;

fn is_mjs(buf:int, off:int) -> int =
  let s1 = wr_u32(buf, 65552, off) in
  let s2 = wr_u32(s1, 65556, 256) in
  let s3 = buf_set_byte(s2, 65560, 0) in
  let s4 = iterate(step_nlen, 256, (s3 >= 0) ? s2 : s2) in
  let n = rd_u32(s4, 65556) in
  (n < 5) ? 0 :
  ((buf_byte(s4, off + n - 4) == 46 &&
    buf_byte(s4, off + n - 3) == 109 &&
    buf_byte(s4, off + n - 2) == 106 &&
    buf_byte(s4, off + n - 1) == 115) ? 1 : 0);

fn count_entry(buf:int, pos:int, mode:int) -> int =
  let dt = buf_byte(buf, pos + 18) in
  let off = pos + 19 in
  (dt != 8) ? 0 :
  ((is_dot_or_dotdot(buf, off) == 1) ? 0 :
  ((mode == 0) ? ((is_readme_md(buf, off) == 1) ? 0 : 1) :
   is_mjs(buf, off)));

fn step_dirent(buf:int, i:int) -> int =
  let pos = rd_u32(buf, 65536) in
  let n = rd_u32(buf, 65540) in
  (pos >= n) ? buf :
  let rl = rd_u16(buf, pos + 16) in
  (rl <= 0) ? wr_u32(buf, 65536, n) :
  let mode = buf_byte(buf, 65548) in
  let acc = rd_u32(buf, 65544) in
  let inc = count_entry(buf, pos, mode) in
  let s1 = wr_u32(buf, 65544, acc + inc) in
  wr_u32(s1, 65536, pos + rl);

effect(openat, read, close)
fn scan_dir(path_ptr:int, buf:int, mode:int) -> int =
  let dfd = sys_openat(0 - 100, path_ptr, 65536, 0) in
  (dfd < 0) ? (0 - 1) :
  let n = sys_getdents64(dfd, buf, 65536) in
  let c = sys_close(dfd) in
  (c != 0 || n < 0) ? (0 - 1) :
  (n == 0) ? 0 :
  let s1 = wr_u32(buf, 65536, 0) in
  let s2 = wr_u32(s1, 65540, n) in
  let s3 = wr_u32(s2, 65544, 0) in
  let s4 = buf_set_byte(s3, 65548, mode) in
  let s5 = iterate(step_dirent, 512, (s4 >= 0) ? s3 : s3) in
  rd_u32(s5, 65544);

effect(write)
fn emit_report(arch_n:int, src_n:int, test_n:int) -> int =
  let p = sys_write(1, "GS_LEGACY_DECOUPLE_AUDIT archive_files=", 39) in
  let v1 = sys_write_i64(1, arch_n) in
  let l2 = sys_write(1, " src_mjs=", 9) in
  let v2 = sys_write_i64(1, src_n) in
  let l3 = sys_write(1, " test_mjs=", 10) in
  let v3 = sys_write_i64(1, test_n) in
  let nl = sys_write_byte(1, 10) in
  (p == 39 && v1 > 0 && l2 == 9 && v2 > 0 && l3 == 10 && v3 > 0 && nl > 0) ? 0 : 30;

effect(openat, read, write, close, mmap)
fn run_audit(buf:int) -> int =
  (buf <= 0) ? 3 :
  let a1 = scan_dir(cli_argv_ptr(1), buf, 0) in
  (a1 < 0) ? 11 :
  let a2 = scan_dir(cli_argv_ptr(2), buf, 0) in
  (a2 < 0) ? 12 :
  let s1 = scan_dir(cli_argv_ptr(3), buf, 1) in
  (s1 < 0) ? 13 :
  let t1 = scan_dir(cli_argv_ptr(4), buf, 1) in
  (t1 < 0) ? 14 :
  emit_report(a1 + a2, s1, t1);

effect(openat, read, write, close, mmap, exit_group)
fn audit_main(x:int) -> int =
  (cli_argc() < 5) ? sys_exit(2) :
  sys_exit(run_audit(sys_mmap_rw(131072)));
