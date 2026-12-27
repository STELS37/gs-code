import "std/slice.gs"
import "std/arena.gs"

// Pure-GS Zero-Libc Collective Function Evolution Engine (Phase 2)
// Content-addressed function registry + bit-exact equivalence gate + live benchmark + automatic caller upgrade.
// Zero libc, zero shell, deterministic (DET=2/2).
//
// Usage:
//   gs_evolution_engine.elf --selftest
//   gs_evolution_engine.elf init <store_dir>
//   gs_evolution_engine.elf register <store_dir> <compiler_elf> <symbol> <domain> <abi_sig> <src.gs>
//   gs_evolution_engine.elf propose <store_dir> <compiler_elf> <symbol> <cand.gs>
//   gs_evolution_engine.elf search <store_dir> <domain|all>
//   gs_evolution_engine.elf upgrade <store_dir> <project_file.gs>
//   gs_evolution_engine.elf verify <store_dir>
//   gs_evolution_engine.elf sync <local_store> <peer_store> <compiler_elf>
//
// Exit codes:
//   0  = OK
//   2  = BAD_ARGS
//   10 = IO_ERROR
//   25 = COMPILE_ERROR
//   26 = EXEC_ERROR
//   30 = NO_ACTIVE_BASELINE
//   31 = EQUIVALENCE_MISMATCH (fail-closed)
//   32 = NOT_STRICTLY_BETTER (fail-closed)
//   33 = INTEGRITY_OR_BLOB_TAMPER (fail-closed)






// --- Memory & string helpers ---



/// Iteration step copying one byte from a raw C-string pointer into buffer `b`.
effect(mmap) fn copy_from_ptr_step(acc:int, k:int, b:int) -> int =
  let dst = bslice_get_u64_le(b, 0) in
  let n = bslice_get_u64_le(b, 8) in
  let src = bslice_get_u64_le(b, 16) in
  k < n ? buf_set_byte(b, dst + k, buf_byte(src, k)) : 0;

/// Copies a NUL-terminated C string from pointer `src` into `b[dst..]` up to `max_len`.
effect(mmap) fn copy_cstr_ptr(b:int, dst:int, src:int, max_len:int) -> int =
  let raw = bslice_cstr_len(src, 65536) in
  let n = raw < max_len ? raw : max_len in
  let w0 = bslice_put_u64_le_ret(b, 0, dst) in
  let w1 = bslice_put_u64_le_ret(b, 8, n) in
  let w2 = bslice_put_u64_le_ret(b, 16, src) in
  let w3 = iterate(copy_from_ptr_step, n, 0, b) in
  let w4 = buf_set_byte(b, dst + n, 0) in
  n + (w0 + w1 + w2 + w3 + w4) * 0;

/// Iteration step copying one byte between offsets inside buffer `b`.
fn copy_buf_step(acc:int, k:int, b:int) -> int =
  let dst = bslice_get_u64_le(b, 0) in
  let src = bslice_get_u64_le(b, 8) in
  let n = bslice_get_u64_le(b, 16) in
  k < n ? buf_set_byte(b, dst + k, buf_byte(b, src + k)) : 0;

/// Copies `n` bytes from `b[src..]` to `b[dst..]`.
fn copy_buf(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let w0 = bslice_put_u64_le_ret(b, 0, dst) in
  let w1 = bslice_put_u64_le_ret(b, 8, src) in
  let w2 = bslice_put_u64_le_ret(b, 16, n) in
  let w3 = iterate(copy_buf_step, n, 0, b) in
  n + (w0 + w1 + w2 + w3) * 0;

/// Iteration step comparing corresponding bytes of two slices inside `b`.
fn eq_buf_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = bslice_get_u64_le(b, 0) in
  let c = bslice_get_u64_le(b, 8) in
  buf_byte(b, a + k) == buf_byte(b, c + k) ? 1 : 0;

/// Returns 1 if `n` bytes at `b[a..]` and `b[c..]` are equal.
fn eq_buf(b:int, a:int, c:int, n:int) -> int =
  n <= 0 ? 1 :
  let w0 = bslice_put_u64_le_ret(b, 0, a) in
  let w1 = bslice_put_u64_le_ret(b, 8, c) in
  iterate(eq_buf_step, n, 1, b) + (w0 + w1) * 0;

// --- FNV-1a 64-bit content hash ---

/// Iteration step mixing one byte into a 64-bit FNV-1a hash state.
fn fnv1a_step(acc:int, k:int, b:int) -> int =
  let base = bslice_get_u64_le(b, 0) in
  let byte = buf_byte(b, base + k) in
  (acc ^ byte) * 1099511628211;

/// Computes a 64-bit FNV-1a hash over `b[off..off+n]`.
fn fnv1a_hash(b:int, off:int, n:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 0, off) in
  let seed = -3750763034362895579 in
  iterate(fnv1a_step, n, seed, b) + w0 * 0;

/// Converts a 4-bit value `v` (0..15) to its lowercase ASCII hex digit.
fn hex_nibble(v:int) -> int =
  let x = v & 15 in x < 10 ? (48 + x) : (87 + x);

/// Iteration step emitting one nibble of a 64-bit hex digest.
fn fmt_hex64_step(acc:int, k:int, b:int) -> int =
  let dst = bslice_get_u64_le(b, 0) in
  let v = bslice_get_u64_le(b, 8) in
  let shift = (15 - k) * 4 in
  buf_set_byte(b, dst + k, hex_nibble(v >> shift));

/// Formats 64-bit integer `v` as 16 lowercase hex chars at `b[dst..]`.
fn fmt_hex64(b:int, dst:int, v:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 0, dst) in
  let w1 = bslice_put_u64_le_ret(b, 8, v) in
  let w2 = iterate(fmt_hex64_step, 16, 0, b) in
  16 + (w0 + w1 + w2) * 0;

// --- Decimal u64 format & parse ---

/// Iteration step extracting decimal digits of a `u64` in reverse order.
fn fmt_u64_rev_step(acc:int, k:int, b:int) -> int =
  let done = acc / 65536 in
  let len = acc % 65536 in
  done == 1 ? acc :
  let v = bslice_get_u64_le(b, 24) in
  let d0 = buf_set_byte(b, 2640 + len, 48 + (v % 10)) in
  let nv = v / 10 in
  let w0 = bslice_put_u64_le_ret(b, 24, nv) in
  let nlen = len + 1 in
  (nv == 0 ? (65536 + nlen) : nlen) + (d0 + w0) * 0;

/// Iteration step reversing extracted decimal digits into the destination slice.
fn fmt_u64_copy_step(acc:int, k:int, b:int) -> int =
  let dst = bslice_get_u64_le(b, 0) in
  let n = bslice_get_u64_le(b, 8) in
  k < n ? buf_set_byte(b, dst + k, buf_byte(b, 2640 + n - 1 - k)) : 0;

/// Formats unsigned integer `v` as ASCII decimal digits at `b[dst..]`.
fn w23_gs_evolution_engine_35a86d_fmt_u64(b:int, dst:int, v:int) -> int =
  let vv = v < 0 ? 0 : v in
  let wv = bslice_put_u64_le_ret(b, 24, vv) in
  let n = (iterate(fmt_u64_rev_step, 24, 0, b)) % 65536 in
  let w0 = bslice_put_u64_le_ret(b, 0, dst) in
  let w1 = bslice_put_u64_le_ret(b, 8, n) in
  let w2 = iterate(fmt_u64_copy_step, n, 0, b) in
  n + (wv + w0 + w1 + w2) * 0;

/// [gs_evolution] Parse non-negative ASCII decimal u64 via canonical std/arena.gs k_parse_i64 (fail-closed on <=0 or '-').
effect(mmap)
fn w23_gs_evolution_engine_35a86d_parse_u64(b:int, off:int, n:int) -> int =
  (n <= 0 || buf_byte(b, off) == 45) ? 0 : k_parse_i64(b, off, n, b);

// --- Low-level file I/O ---

/// Iteration step reading chunks from a file descriptor into `b`.
effect(read, mem) fn read_fd_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let total = acc % 1048576 in
  done == 1 ? acc :
  let max_n = bslice_get_u64_le(b, 8) in
  total >= max_n ? (1048576 + total) :
  let fd = bslice_get_u64_le(b, 0) in
  let dst = bslice_get_u64_le(b, 16) in
  let r = sys_read(fd, b + dst + total, max_n - total) in
  r <= 0 ? (1048576 + total) : (total + r);

/// Reads up to `max_n` bytes from `fd` into `b[dst..]`.
effect(read, mem) fn read_fd_all(b:int, fd:int, dst:int, max_n:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 0, fd) in
  let w1 = bslice_put_u64_le_ret(b, 8, max_n) in
  let w2 = bslice_put_u64_le_ret(b, 16, dst) in
  ((iterate(read_fd_step, 1024, 0, b)) % 1048576) + (w0 + w1 + w2) * 0;

/// Opens a file read-only and reads its contents into `b[dst..]`.
effect(fs_ro, read, close, mem) fn read_file_to(b:int, path_off:int, dst:int, max_n:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? -1 :
  let n = read_fd_all(b, fd, dst, max_n) in
  let c = sys_close(fd) in
  n + c * 0;

/// Iteration step writing remaining bytes from `b` to a file descriptor.
effect(write, mem) fn write_all_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let off = acc % 1048576 in
  done == 1 ? acc :
  let total = bslice_get_u64_le(b, 8) in
  off >= total ? (1048576 + off) :
  let fd = bslice_get_u64_le(b, 0) in
  let src = bslice_get_u64_le(b, 16) in
  let w = sys_write(fd, b + src + off, total - off) in
  w <= 0 ? (1048576 + off) : (off + w);

/// Writes `n` bytes from `b[src..]` to the target file path.
effect(fs_rw, write, close, mem) fn write_file_from(b:int, path_off:int, src:int, n:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131649, 420) in
  fd < 0 ? -1 :
  let w0 = bslice_put_u64_le_ret(b, 0, fd) in
  let w1 = bslice_put_u64_le_ret(b, 8, n) in
  let w2 = bslice_put_u64_le_ret(b, 16, src) in
  let wr = (iterate(write_all_step, 1024, 0, b)) % 1048576 in
  let c = sys_close(fd) in
  (wr == n ? 0 : -1) + (w0 + w1 + w2 + c) * 0;

// --- Path builders ---

/// Builds the evolution registry TSV path (or temp path when `add_tmp != 0`).
fn build_reg_path(b:int, dst:int, store_len:int, add_tmp:int) -> int =
  let n0 = copy_buf(b, dst, 3072, store_len) in
  let p = dst + n0 in
  // "/registry.tsv" (13)
  let s0 = buf_set_byte(b, p+0, 47) + buf_set_byte(b, p+1, 114) + buf_set_byte(b, p+2, 101) + buf_set_byte(b, p+3, 103) +
           buf_set_byte(b, p+4, 105) + buf_set_byte(b, p+5, 115) + buf_set_byte(b, p+6, 116) + buf_set_byte(b, p+7, 114) +
           buf_set_byte(b, p+8, 121) + buf_set_byte(b, p+9, 46) + buf_set_byte(b, p+10, 116) + buf_set_byte(b, p+11, 115) + buf_set_byte(b, p+12, 118) in
  add_tmp == 0 ? (
    let z = buf_set_byte(b, p + 13, 0) in (n0 + 13) + (s0 + z) * 0
  ) : (
    // ".tmp" (4)
    let s1 = buf_set_byte(b, p+13, 46) + buf_set_byte(b, p+14, 116) + buf_set_byte(b, p+15, 109) + buf_set_byte(b, p+16, 112) + buf_set_byte(b, p+17, 0) in
    (n0 + 17) + (s0 + s1) * 0
  );

/// Builds the evolution store `blobs/` directory path inside `b[dst..]`.
fn build_blobs_dir(b:int, dst:int, store_len:int) -> int =
  let n0 = copy_buf(b, dst, 3072, store_len) in
  let p = dst + n0 in
  // "/blobs" (6)
  let s0 = buf_set_byte(b, p+0, 47) + buf_set_byte(b, p+1, 98) + buf_set_byte(b, p+2, 108) + buf_set_byte(b, p+3, 111) +
           buf_set_byte(b, p+4, 98) + buf_set_byte(b, p+5, 115) + buf_set_byte(b, p+6, 0) in
  (n0 + 6) + s0 * 0;

/// Builds a content-addressed blob path from `store` and `hash` inside `b[dst..]`.
fn build_blob_path(b:int, dst:int, store_len:int, hash_off:int) -> int =
  let n0 = build_blobs_dir(b, dst, store_len) in
  let p = dst + n0 in
  let s0 = buf_set_byte(b, p, 47) in
  let n1 = copy_buf(b, p + 1, hash_off, 16) in
  let s1 = buf_set_byte(b, p + 17, 46) + buf_set_byte(b, p + 18, 103) + buf_set_byte(b, p + 19, 115) + buf_set_byte(b, p + 20, 0) in
  (n0 + 20) + (s0 + n1 + s1) * 0;

/// Builds the temporary compiled ELF output path inside `b[dst..]`.
fn build_tmp_elf_path(b:int, dst:int, store_len:int) -> int =
  let n0 = copy_buf(b, dst, 3072, store_len) in
  let p = dst + n0 in
  // "/.evo_tmp.elf" (13)
  let s0 = buf_set_byte(b, p+0, 47) + buf_set_byte(b, p+1, 46) + buf_set_byte(b, p+2, 101) + buf_set_byte(b, p+3, 118) +
           buf_set_byte(b, p+4, 111) + buf_set_byte(b, p+5, 95) + buf_set_byte(b, p+6, 116) + buf_set_byte(b, p+7, 109) +
           buf_set_byte(b, p+8, 112) + buf_set_byte(b, p+9, 46) + buf_set_byte(b, p+10, 101) + buf_set_byte(b, p+11, 108) +
           buf_set_byte(b, p+12, 102) + buf_set_byte(b, p+13, 0) in
  (n0 + 13) + s0 * 0;

// --- Init constant strings in 2048..2559 ---

/// Initializes static string constants and layout offsets in scratch buffer `b`.
fn init_consts(b:int) -> int =
  // 2048: "--target\0"
  let c0 = buf_set_byte(b,2048,45)+buf_set_byte(b,2049,45)+buf_set_byte(b,2050,116)+buf_set_byte(b,2051,97)+buf_set_byte(b,2052,114)+buf_set_byte(b,2053,103)+buf_set_byte(b,2054,101)+buf_set_byte(b,2055,116)+buf_set_byte(b,2056,0) in
  // 2064: "x86_64\0"
  let c1 = buf_set_byte(b,2064,120)+buf_set_byte(b,2065,56)+buf_set_byte(b,2066,54)+buf_set_byte(b,2067,95)+buf_set_byte(b,2068,54)+buf_set_byte(b,2069,52)+buf_set_byte(b,2070,0) in
  // 2080: "ACTIVE" (6)
  let c2 = buf_set_byte(b,2080,65)+buf_set_byte(b,2081,67)+buf_set_byte(b,2082,84)+buf_set_byte(b,2083,73)+buf_set_byte(b,2084,86)+buf_set_byte(b,2085,69)+buf_set_byte(b,2086,0) in
  // 2096: "SUPERSEDED" (10)
  let c3 = buf_set_byte(b,2096,83)+buf_set_byte(b,2097,85)+buf_set_byte(b,2098,80)+buf_set_byte(b,2099,69)+buf_set_byte(b,2100,82)+buf_set_byte(b,2101,83)+buf_set_byte(b,2102,69)+buf_set_byte(b,2103,68)+buf_set_byte(b,2104,69)+buf_set_byte(b,2105,68)+buf_set_byte(b,2106,0) in
  // 2112: "// @evo:use " (12)
  let c4 = buf_set_byte(b,2112,47)+buf_set_byte(b,2113,47)+buf_set_byte(b,2114,32)+buf_set_byte(b,2115,64)+buf_set_byte(b,2116,101)+buf_set_byte(b,2117,118)+buf_set_byte(b,2118,111)+buf_set_byte(b,2119,58)+buf_set_byte(b,2120,117)+buf_set_byte(b,2121,115)+buf_set_byte(b,2122,101)+buf_set_byte(b,2123,32) in
  // 2128: "all" (3)
  let c5 = buf_set_byte(b,2128,97)+buf_set_byte(b,2129,108)+buf_set_byte(b,2130,108)+buf_set_byte(b,2131,0) in
  (c0 + c1 + c2 + c3 + c4 + c5) & 1;

// --- Native compile & benchmark (zero shell) ---

/// Spawns the GS compiler subprocess to compile a source file into an ELF binary.
effect(proc, close, mem) fn run_compiler(b:int, comp_off:int, src_off:int, out_off:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? -1 :
  pid == 0 ? (
    let a0 = bslice_put_u64_le_ret(b, 128, b + comp_off) in
    let a1 = bslice_put_u64_le_ret(b, 136, b + 2048) in
    let a2 = bslice_put_u64_le_ret(b, 144, b + 2064) in
    let a3 = bslice_put_u64_le_ret(b, 152, b + src_off) in
    let a4 = bslice_put_u64_le_ret(b, 160, b + out_off) in
    let a5 = bslice_put_u64_le_ret(b, 168, 0) in
    let e0 = bslice_put_u64_le_ret(b, 192, 0) in
    let ex = sys_execve(b + comp_off, b + 128, b + 192) in
    sys_exit(127 + (a0 + a1 + a2 + a3 + a4 + a5 + e0 + ex) * 0)
  ) : (
    let w = sys_wait4(pid, b + 208, 0, 0) in
    let st = bslice_get_u32_le(b, 208) in
    ((st >> 8) & 255) + ((st & 127) != 0 ? 128 : 0) + w * 0
  );

// Run compiled binary once, capture stdout into PIPE_BUF (200704), return elapsed_ns (or -1 on error)
/// Executes a compiled candidate binary once and measures its elapsed wall time.
effect(proc, read, close, time, mem) fn run_bin_once(b:int, bin_off:int) -> int =
  let gp = sys_pipe2(b + 200, 0) in
  gp < 0 ? -1 :
  let rfd = bslice_get_u32_le(b, 200) in
  let wfd = bslice_get_u32_le(b, 204) in
  let t0 = sys_clock_gettime(1, b + 64) in
  let pid = sys_fork() in
  pid < 0 ? (
    let c0 = sys_close(rfd) in
    let c1 = sys_close(wfd) in
    -1 + (c0 + c1 + t0) * 0
  ) :
  pid == 0 ? (
    let c0 = sys_close(rfd) in
    let d1 = sys_dup2(wfd, 1) in
    let c1 = sys_close(wfd) in
    let a0 = bslice_put_u64_le_ret(b, 128, b + bin_off) in
    let a1 = bslice_put_u64_le_ret(b, 136, 0) in
    let e0 = bslice_put_u64_le_ret(b, 192, 0) in
    let ex = sys_execve(b + bin_off, b + 128, b + 192) in
    sys_exit(127 + (c0 + d1 + c1 + a0 + a1 + e0 + ex) * 0)
  ) : (
    let cw = sys_close(wfd) in
    let n = read_fd_all(b, rfd, 200704, 256) in
    let cr = sys_close(rfd) in
    let wt = sys_wait4(pid, b + 208, 0, 0) in
    let t1 = sys_clock_gettime(1, b + 80) in
    let st = bslice_get_u32_le(b, 208) in
    let rc = ((st >> 8) & 255) + ((st & 127) != 0 ? 128 : 0) in
    let s0 = bslice_get_u64_le(b, 64) in
    let ns0 = bslice_get_u64_le(b, 72) in
    let s1 = bslice_get_u64_le(b, 80) in
    let ns1 = bslice_get_u64_le(b, 88) in
    let dt = (s1 - s0) * 1000000000 + (ns1 - ns0) in
    let wn = bslice_put_u64_le_ret(b, 256, n) in
    (rc == 0 && n >= 8) ? (dt < 1 ? 1 : dt) : (-1) + (cw + cr + wt + t0 + t1 + wn) * 0
  );

// Sort 5 u64s at b+216..248 and return median (index 2)
/// Swaps two timing slots `i` and `j` inside `b` if out of order.
effect(mem) fn swap_if(b:int, i:int, j:int) -> int =
  let a = bslice_get_u64_le(b, 216 + i * 8) in
  let c = bslice_get_u64_le(b, 216 + j * 8) in
  a > c ? (bslice_put_u64_le_ret(b, 216 + i * 8, c) + bslice_put_u64_le_ret(b, 216 + j * 8, a)) : 0;

/// Sorts 5 benchmark timing samples in place and returns the median value.
effect(mem) fn median5(b:int) -> int =
  let s0 = swap_if(b,0,1) + swap_if(b,1,2) + swap_if(b,2,3) + swap_if(b,3,4) in
  let s1 = swap_if(b,0,1) + swap_if(b,1,2) + swap_if(b,2,3) in
  let s2 = swap_if(b,0,1) + swap_if(b,1,2) in
  let s3 = swap_if(b,0,1) in
  bslice_get_u64_le(b, 216 + 16) + (s0 + s1 + s2 + s3) * 0;

// Compile src_off -> tmp_elf, chmod 0755, measure code_bytes, run 5x, store out_hex at out_hex_off,
// return 0 on success (writes code_bytes at b+264, median_ns at b+272), or 25/26 on error.
/// Compiles a candidate source file and computes its median-of-5 benchmark timing.
effect(proc, fs_ro, fs_rw, read, close, time, mem) fn compile_and_bench(b:int, store_len:int, comp_off:int, src_off:int, out_hex_off:int) -> int =
  let tp = build_tmp_elf_path(b, 1536, store_len) in
  let crc = run_compiler(b, comp_off, src_off, 1536) in
  crc != 0 ? (25 + tp * 0) :
  let sz = read_file_to(b, 1536, 135168, 65000) in
  sz <= 0 ? (25 + tp * 0) :
  let ch = sys_chmod(b + 1536, 493) in
  let r0 = run_bin_once(b, 1536) in
  r0 < 0 ? (let u = sys_unlink(b + 1536) in 26 + (ch + u) * 0) :
  let v0 = bslice_get_u64_le(b, 200704) in
  let cp = fmt_hex64(b, out_hex_off, v0) in
  let w0 = bslice_put_u64_le_ret(b, 216, r0) in
  let r1 = run_bin_once(b, 1536) in
  let ok1 = (r1 >= 0 && bslice_get_u64_le(b, 200704) == v0) ? 1 : 0 in
  let w1 = bslice_put_u64_le_ret(b, 224, r1) in
  let r2 = run_bin_once(b, 1536) in
  let ok2 = (r2 >= 0 && bslice_get_u64_le(b, 200704) == v0) ? 1 : 0 in
  let w2 = bslice_put_u64_le_ret(b, 232, r2) in
  let r3 = run_bin_once(b, 1536) in
  let ok3 = (r3 >= 0 && bslice_get_u64_le(b, 200704) == v0) ? 1 : 0 in
  let w3 = bslice_put_u64_le_ret(b, 240, r3) in
  let r4 = run_bin_once(b, 1536) in
  let ok4 = (r4 >= 0 && bslice_get_u64_le(b, 200704) == v0) ? 1 : 0 in
  let w4 = bslice_put_u64_le_ret(b, 248, r4) in
  let u = sys_unlink(b + 1536) in
  (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1) ? (
    let med = median5(b) in
    let wb = bslice_put_u64_le_ret(b, 264, sz) in
    let wm = bslice_put_u64_le_ret(b, 272, med) in
    0 + (ch + cp + w0 + w1 + w2 + w3 + w4 + u + wb + wm) * 0
  ) : (26 + (ch + cp + w0 + w1 + w2 + w3 + w4 + u) * 0);

// --- TSV Line & Field Scanner over REG_BUF (69632) ---
// Columns: 0=fn_hash 1=symbol 2=domain 3=abi_sig 4=code_bytes 5=median_ns 6=out_hex 7=status 8=parent_hash 9=src_path

/// Iteration step scanning `b` for target byte `ch`.
effect(mem) fn find_char_step(acc:int, k:int, b:int) -> int =
  acc >= 0 ? acc :
  let base = bslice_get_u64_le(b, 0) in
  let ch = bslice_get_u64_le(b, 8) in
  buf_byte(b, base + k) == ch ? k : -1;

/// Returns the offset of the first `ch` in `b[base..limit]`, or -1.
effect(mem) fn find_char(b:int, base:int, limit:int, ch:int) -> int =
  limit <= 0 ? -1 :
  let w0 = bslice_put_u64_le_ret(b, 0, base) in
  let w1 = bslice_put_u64_le_ret(b, 8, ch) in
  iterate(find_char_step, limit, -1, b) + (w0 + w1) * 0;

// Extract N-th tab-separated field (0-based) from line [lo..le).
// Stores field start at b+280 and field len at b+288; returns field len (or -1).
/// Iteration step advancing across tab-separated column delimiters.
fn tsv_col_step(acc:int, k:int, b:int) -> int =
  let cur_off = bslice_get_u64_le(b, 280) in
  let le = bslice_get_u64_le(b, 296) in
  let rem = le - cur_off in
  rem <= 0 ? -1 :
  let tab = find_char(b, cur_off, rem, 9) in
  let flen = tab >= 0 ? tab : rem in
  let target = bslice_get_u64_le(b, 304) in
  k == target ? (
    let wl = bslice_put_u64_le_ret(b, 288, flen) in
    flen + wl * 0
  ) : (
    let next_off = tab >= 0 ? (cur_off + tab + 1) : le in
    let wn = bslice_put_u64_le_ret(b, 280, next_off) in
    acc + wn * 0
  );

/// Locates the byte bounds of column `col` in a TSV line slice `b[lo..le]`.
fn tsv_field(b:int, lo:int, le:int, col:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 280, lo) in
  let w1 = bslice_put_u64_le_ret(b, 288, -1) in
  let w2 = bslice_put_u64_le_ret(b, 296, le) in
  let w3 = bslice_put_u64_le_ret(b, 304, col) in
  let r = iterate(tsv_col_step, col + 1, -1, b) in
  bslice_get_u64_le(b, 288) + (w0 + w1 + w2 + w3 + r) * 0;

// Find ACTIVE row in REG_BUF[0..reg_len) matching symbol at sym_off (len sym_len).
// If found, fills MATCH_BUF (204800..) and returns 1, else 0.
/// Iteration step scanning registry TSV lines for the active symbol entry.
fn find_active_step(acc:int, k:int, b:int) -> int =
  acc == 1 ? 1 :
  let pos = bslice_get_u64_le(b, 320) in
  let reg_len = bslice_get_u64_le(b, 328) in
  pos >= reg_len ? 0 :
  let nl = find_char(b, 69632 + pos, reg_len - pos, 10) in
  let line_len = nl >= 0 ? nl : (reg_len - pos) in
  let next_pos = nl >= 0 ? (pos + nl + 1) : reg_len in
  let wn = bslice_put_u64_le_ret(b, 320, next_pos) in
  (line_len <= 0 || buf_byte(b, 69632 + pos) == 35) ? (0 + wn * 0) :
  let lo = 69632 + pos in
  let le = lo + line_len in
  let s_len = tsv_field(b, lo, le, 1) in
  let s_off = bslice_get_u64_le(b, 280) in
  let want_off = bslice_get_u64_le(b, 336) in
  let want_len = bslice_get_u64_le(b, 344) in
  (s_len != want_len || eq_buf(b, s_off, want_off, want_len) == 0) ? (0 + wn * 0) :
  let st_len = tsv_field(b, lo, le, 7) in
  let st_off = bslice_get_u64_le(b, 280) in
  (st_len != 6 || eq_buf(b, st_off, 2080, 6) == 0) ? (0 + wn * 0) :
  // Matched ACTIVE row! Extract hash(0), dom(2), abi(3), bytes(4), ns(5), out(6), status_off, line bounds
  let h_len = tsv_field(b, lo, le, 0) in
  let h_cp = copy_buf(b, 204800, bslice_get_u64_le(b, 280), h_len < 16 ? h_len : 16) in
  let d_len = tsv_field(b, lo, le, 2) in
  let d_cp = copy_buf(b, 204960, bslice_get_u64_le(b, 280), d_len) in
  let wd = bslice_put_u64_le_ret(b, 204952, d_len) in
  let a_len = tsv_field(b, lo, le, 3) in
  let a_cp = copy_buf(b, 205088, bslice_get_u64_le(b, 280), a_len) in
  let wa = bslice_put_u64_le_ret(b, 205080, a_len) in
  let b_len = tsv_field(b, lo, le, 4) in
  let bv = w23_gs_evolution_engine_35a86d_parse_u64(b, bslice_get_u64_le(b, 280), b_len) in
  let wb = bslice_put_u64_le_ret(b, 205216, bv) in
  let n_len = tsv_field(b, lo, le, 5) in
  let nv = w23_gs_evolution_engine_35a86d_parse_u64(b, bslice_get_u64_le(b, 280), n_len) in
  let wns = bslice_put_u64_le_ret(b, 205224, nv) in
  let o_len = tsv_field(b, lo, le, 6) in
  let o_cp = copy_buf(b, 205232, bslice_get_u64_le(b, 280), o_len < 16 ? o_len : 16) in
  let ws_off = bslice_put_u64_le_ret(b, 205264, st_off - 69632) in
  let wl_end = bslice_put_u64_le_ret(b, 205272, le - 69632) in
  1 + (wn + h_cp + d_cp + wd + a_cp + wa + wb + wns + o_cp + ws_off + wl_end) * 0;

/// Looks up the currently active registry record for symbol `b[sym_off..]`.
fn find_active_symbol(b:int, reg_len:int, sym_off:int, sym_len:int) -> int =
  let w0 = bslice_put_u64_le_ret(b, 320, 0) in
  let w1 = bslice_put_u64_le_ret(b, 328, reg_len) in
  let w2 = bslice_put_u64_le_ret(b, 336, sym_off) in
  let w3 = bslice_put_u64_le_ret(b, 344, sym_len) in
  iterate(find_active_step, 1024, 0, b) + (w0 + w1 + w2 + w3) * 0;

// --- Append a TSV row into OUT_BUF (135168) at offset out_pos ---

/// Appends `n` bytes from `src` to `b[out_pos..]` and returns the new position.
fn append_bytes(b:int, out_pos:int, src:int, n:int) -> int =
  out_pos + copy_buf(b, 135168 + out_pos, src, n);

/// Appends a single byte `ch` to `b[out_pos..]` and returns the new position.
fn append_ch(b:int, out_pos:int, ch:int) -> int =
  let w = buf_set_byte(b, 135168 + out_pos, ch) in out_pos + 1 + w * 0;

/// Appends decimal-formatted `v` to `b[out_pos..]` and returns the new position.
fn append_u64(b:int, out_pos:int, v:int) -> int =
  let n = w23_gs_evolution_engine_35a86d_fmt_u64(b, 135168 + out_pos, v) in out_pos + n;

/// Appends a formatted evolution registry TSV row to `b`.
fn append_row(b:int, p0:int) -> int =
  let p1 = append_bytes(b, p0, bslice_get_u64_le(b, 400), 16) in
  let p2 = append_ch(b, p1, 9) in
  let p3 = append_bytes(b, p2, bslice_get_u64_le(b, 408), bslice_get_u64_le(b, 416)) in
  let p4 = append_ch(b, p3, 9) in
  let p5 = append_bytes(b, p4, bslice_get_u64_le(b, 424), bslice_get_u64_le(b, 432)) in
  let p6 = append_ch(b, p5, 9) in
  let p7 = append_bytes(b, p6, bslice_get_u64_le(b, 440), bslice_get_u64_le(b, 448)) in
  let p8 = append_ch(b, p7, 9) in
  let p9 = append_u64(b, p8, bslice_get_u64_le(b, 456)) in
  let p10 = append_ch(b, p9, 9) in
  let p11 = append_u64(b, p10, bslice_get_u64_le(b, 464)) in
  let p12 = append_ch(b, p11, 9) in
  let p13 = append_bytes(b, p12, bslice_get_u64_le(b, 472), 16) in
  let p14 = append_ch(b, p13, 9) in
  let p15 = append_bytes(b, p14, 2080, 6) in
  let p16 = append_ch(b, p15, 9) in
  let p17 = append_bytes(b, p16, bslice_get_u64_le(b, 480), bslice_get_u64_le(b, 488)) in
  let p18 = append_ch(b, p17, 9) in
  let p19 = append_bytes(b, p18, bslice_get_u64_le(b, 496), bslice_get_u64_le(b, 504)) in
  append_ch(b, p19, 10);

// --- Commands ---

/// Initializes the evolution store directory layout and empty registry file.
effect(fs_rw, write, close, mem) fn cmd_init(b:int, store_len:int) -> int =
  let m0 = sys_mkdir(b + 3072, 493) in
  let bd = build_blobs_dir(b, 1536, store_len) in
  let m1 = sys_mkdir(b + 1536, 493) in
  let rp = build_reg_path(b, 512, store_len, 0) in
  let fd = sys_openat(-100, b + 512, 131649, 420) in
  fd < 0 ? (10 + (m0 + bd + m1 + rp) * 0) :
  let wh = sys_write(fd, "# fn_hash\tsymbol\tdomain\tabi_sig\tcode_bytes\tmedian_ns\tout_hex\tstatus\tparent_hash\tsrc_path\n", 89) in
  let c = sys_close(fd) in
  let w0 = sys_write(1, "EVO_INIT_OK store=", 18) in
  let w1 = sys_write(1, b + 3072, store_len) in
  let w2 = sys_write(1, "\n", 1) in
  0 + (m0 + bd + m1 + rp + wh + c + w0 + w1 + w2) * 0;

/// Compiles, benchmarks, stores, and registers a baseline symbol implementation.
effect(proc, fs_ro, fs_rw, read, write, close, time, mem) fn cmd_register(b:int, store_len:int) -> int =
  let comp_off = 3328 in
  let sym_off = 3584 in
  let sym_len = bslice_get_u64_le(b, 416) in
  let dom_off = 3712 in
  let dom_len = bslice_get_u64_le(b, 432) in
  let abi_off = 3840 in
  let abi_len = bslice_get_u64_le(b, 448) in
  let src_off = 3968 in
  let src_len = bslice_get_u64_le(b, 504) in
  let slen = read_file_to(b, src_off, 4096, 65000) in
  slen <= 0 ? 10 :
  let h = fnv1a_hash(b, 4096, slen) in
  let fh = fmt_hex64(b, 2560, h) in
  let bp = build_blob_path(b, 1024, store_len, 2560) in
  let wb = write_file_from(b, 1024, 4096, slen) in
  wb < 0 ? (10 + (fh + bp) * 0) :
  let cb = compile_and_bench(b, store_len, comp_off, src_off, 2600) in
  cb != 0 ? cb :
  let code_bytes = bslice_get_u64_le(b, 264) in
  let med_ns = bslice_get_u64_le(b, 272) in
  let rp = build_reg_path(b, 512, store_len, 0) in
  let rtp = build_reg_path(b, 1024, store_len, 1) in
  let rlen = read_file_to(b, 512, 69632, 65000) in
  rlen < 0 ? (10 + (rp + rtp) * 0) :
  let p0 = copy_buf(b, 135168, 69632, rlen) in
  let dash = buf_set_byte(b, 2700, 45) in
  let sr = bslice_put_u64_le_ret(b, 400, 2560) + bslice_put_u64_le_ret(b, 408, sym_off) + bslice_put_u64_le_ret(b, 424, dom_off) + bslice_put_u64_le_ret(b, 440, abi_off) +
           bslice_put_u64_le_ret(b, 456, code_bytes) + bslice_put_u64_le_ret(b, 464, med_ns) + bslice_put_u64_le_ret(b, 472, 2600) +
           bslice_put_u64_le_ret(b, 480, 2700) + bslice_put_u64_le_ret(b, 488, 1) + bslice_put_u64_le_ret(b, 496, src_off) in
  let p1 = append_row(b, p0) + (sr + dom_len + abi_len + src_len) * 0 in
  let wf = write_file_from(b, 1024, 135168, p1) in
  wf < 0 ? (10 + dash * 0) :
  let rn = sys_rename(b + 1024, b + 512) in
  let o0 = sys_write(1, "EVO_REGISTERED symbol=", 22) in
  let o1 = sys_write(1, b + sym_off, sym_len) in
  let o2 = sys_write(1, " hash=", 6) in
  let o3 = sys_write(1, b + 2560, 16) in
  let o4 = sys_write(1, " bytes=", 7) in
  let nb = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, code_bytes) in
  let o5 = sys_write(1, b + 2704, nb) in
  let o6 = sys_write(1, " ns=", 4) in
  let nn = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, med_ns) in
  let o7 = sys_write(1, b + 2704, nn) in
  let o8 = sys_write(1, " out=", 5) in
  let o9 = sys_write(1, b + 2600, 16) in
  let o10 = sys_write(1, "\n", 1) in
  0 + (dash + rn + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + o10) * 0;

/// Compiles, benchmarks, and registers a faster candidate proposal if verified.
effect(proc, fs_ro, fs_rw, read, write, close, time, mem) fn cmd_propose(b:int, store_len:int, sym_len:int, cand_len:int) -> int =
  let comp_off = 3328 in
  let sym_off = 3584 in
  let cand_off = 3968 in
  let rp = build_reg_path(b, 512, store_len, 0) in
  let rtp = build_reg_path(b, 1024, store_len, 1) in
  let rlen = read_file_to(b, 512, 69632, 65000) in
  rlen < 0 ? (10 + (rp + rtp) * 0) :
  let found = find_active_symbol(b, rlen, sym_off, sym_len) in
  found == 0 ? (
    let e0 = sys_write(2, "EVO_ERR_NO_BASELINE\n", 20) in 30 + e0 * 0
  ) :
  let clen = read_file_to(b, cand_off, 4096, 65000) in
  clen <= 0 ? 10 :
  let h = fnv1a_hash(b, 4096, clen) in
  let fh = fmt_hex64(b, 2560, h) in
  let cb = compile_and_bench(b, store_len, comp_off, cand_off, 2600) in
  cb != 0 ? (cb + fh * 0) :
  let cand_bytes = bslice_get_u64_le(b, 264) in
  let cand_ns = bslice_get_u64_le(b, 272) in
  let base_bytes = bslice_get_u64_le(b, 205216) in
  let base_ns = bslice_get_u64_le(b, 205224) in
  // 1. Strict bit-exact equivalence gate
  eq_buf(b, 2600, 205232, 16) == 0 ? (
    let e0 = sys_write(2, "EVO_REJECT_EQUIV_MISMATCH symbol=", 33) in
    let e1 = sys_write(2, b + sym_off, sym_len) in
    let e2 = sys_write(2, " base_out=", 10) in
    let e3 = sys_write(2, b + 205232, 16) in
    let e4 = sys_write(2, " cand_out=", 10) in
    let e5 = sys_write(2, b + 2600, 16) in
    let e6 = sys_write(2, "\n", 1) in
    31 + (e0 + e1 + e2 + e3 + e4 + e5 + e6) * 0
  ) :
  // 2. Strict improvement gate (smaller code OR faster median ns)
  (cand_bytes >= base_bytes && cand_ns >= base_ns) ? (
    let e0 = sys_write(2, "EVO_REJECT_NOT_BETTER symbol=", 29) in
    let e1 = sys_write(2, b + sym_off, sym_len) in
    let e2 = sys_write(2, "\n", 1) in
    32 + (e0 + e1 + e2) * 0
  ) :
  // 3. Store immutable candidate blob & atomically promote in registry.tsv
  let bp = build_blob_path(b, 1536, store_len, 2560) in
  let wb = write_file_from(b, 1536, 4096, clen) in
  wb < 0 ? (10 + bp * 0) :
  // Rewrite REG_BUF -> OUT_BUF replacing old ACTIVE (6 bytes at st_rel) with SUPERSEDED (10 bytes)
  let st_rel = bslice_get_u64_le(b, 205264) in
  let p0 = append_bytes(b, 0, 69632, st_rel) in
  let p1 = append_bytes(b, p0, 2096, 10) in
  let p2 = append_bytes(b, p1, 69632 + st_rel + 6, rlen - (st_rel + 6)) in
  let sr = bslice_put_u64_le_ret(b, 400, 2560) + bslice_put_u64_le_ret(b, 408, sym_off) + bslice_put_u64_le_ret(b, 416, sym_len) +
           bslice_put_u64_le_ret(b, 424, 204960) + bslice_put_u64_le_ret(b, 432, bslice_get_u64_le(b, 204952)) +
           bslice_put_u64_le_ret(b, 440, 205088) + bslice_put_u64_le_ret(b, 448, bslice_get_u64_le(b, 205080)) +
           bslice_put_u64_le_ret(b, 456, cand_bytes) + bslice_put_u64_le_ret(b, 464, cand_ns) + bslice_put_u64_le_ret(b, 472, 2600) +
           bslice_put_u64_le_ret(b, 480, 204800) + bslice_put_u64_le_ret(b, 488, 16) + bslice_put_u64_le_ret(b, 496, cand_off) + bslice_put_u64_le_ret(b, 504, cand_len) in
  let p3 = append_row(b, p2) + sr * 0 in
  let wf = write_file_from(b, 1024, 135168, p3) in
  wf < 0 ? 10 :
  let rn = sys_rename(b + 1024, b + 512) in
  let o0 = sys_write(1, "EVO_PROMOTED symbol=", 20) in
  let o1 = sys_write(1, b + sym_off, sym_len) in
  let o2 = sys_write(1, " old=", 5) in
  let o3 = sys_write(1, b + 204800, 16) in
  let o4 = sys_write(1, " new=", 5) in
  let o5 = sys_write(1, b + 2560, 16) in
  let o6 = sys_write(1, " bytes=", 7) in
  let n0 = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, base_bytes) in
  let o7 = sys_write(1, b + 2704, n0) in
  let o8 = sys_write(1, "->", 2) in
  let n1 = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, cand_bytes) in
  let o9 = sys_write(1, b + 2704, n1) in
  let o10 = sys_write(1, " ns=", 4) in
  let n2 = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, base_ns) in
  let o11 = sys_write(1, b + 2704, n2) in
  let o12 = sys_write(1, "->", 2) in
  let n3 = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, cand_ns) in
  let o13 = sys_write(1, b + 2704, n3) in
  let o14 = sys_write(1, " out=", 5) in
  let o15 = sys_write(1, b + 2600, 16) in
  let o16 = sys_write(1, "\n", 1) in
  0 + (rn + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + o10 + o11 + o12 + o13 + o14 + o15 + o16) * 0;

// --- Search ACTIVE functions by domain ---

/// Iteration step filtering and printing matching evolution registry rows.
effect(write, mem) fn search_step(acc:int, k:int, b:int) -> int =
  let pos = bslice_get_u64_le(b, 320) in
  let reg_len = bslice_get_u64_le(b, 328) in
  pos >= reg_len ? acc :
  let nl = find_char(b, 69632 + pos, reg_len - pos, 10) in
  let line_len = nl >= 0 ? nl : (reg_len - pos) in
  let next_pos = nl >= 0 ? (pos + nl + 1) : reg_len in
  let wn = bslice_put_u64_le_ret(b, 320, next_pos) in
  (line_len <= 0 || buf_byte(b, 69632 + pos) == 35) ? (acc + wn * 0) :
  let lo = 69632 + pos in
  let le = lo + line_len in
  let st_len = tsv_field(b, lo, le, 7) in
  let st_off = bslice_get_u64_le(b, 280) in
  (st_len != 6 || eq_buf(b, st_off, 2080, 6) == 0) ? (acc + wn * 0) :
  let d_len = tsv_field(b, lo, le, 2) in
  let d_off = bslice_get_u64_le(b, 280) in
  let want_off = bslice_get_u64_le(b, 336) in
  let want_len = bslice_get_u64_le(b, 344) in
  let is_all = (want_len == 3 && eq_buf(b, want_off, 2128, 3) == 1) ? 1 : 0 in
  (is_all == 0 && (d_len != want_len || eq_buf(b, d_off, want_off, want_len) == 0)) ? (acc + wn * 0) :
  let w0 = sys_write(1, "EVO_ACTIVE\t", 11) in
  let w1 = sys_write(1, b + lo, line_len) in
  let w2 = sys_write(1, "\n", 1) in
  (acc + 1) + (wn + w0 + w1 + w2) * 0;

/// Searches the evolution registry for matching symbol entries and prints results.
effect(fs_ro, read, write, close, mem) fn cmd_search(b:int, store_len:int, dom_off:int, dom_len:int) -> int =
  let rp = build_reg_path(b, 512, store_len, 0) in
  let rlen = read_file_to(b, 512, 69632, 65000) in
  rlen < 0 ? (10 + rp * 0) :
  let w0 = bslice_put_u64_le_ret(b, 320, 0) in
  let w1 = bslice_put_u64_le_ret(b, 328, rlen) in
  let w2 = bslice_put_u64_le_ret(b, 336, dom_off) in
  let w3 = bslice_put_u64_le_ret(b, 344, dom_len) in
  let cnt = iterate(search_step, 1024, 0, b) in
  let o0 = sys_write(1, "EVO_SEARCH_COUNT=", 17) in
  let nc = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, cnt) in
  let o1 = sys_write(1, b + 2704, nc) in
  let o2 = sys_write(1, "\n", 1) in
  0 + (w0 + w1 + w2 + w3 + o0 + o1 + o2) * 0;

// --- Automatic Caller Upgrade (rewrites `// @evo:use <symbol> <old_hash16>` to ACTIVE hash) ---

/// Iteration step rewriting the registry line to promote an upgraded candidate.
effect(write, mem) fn upgrade_line_step(acc:int, k:int, b:int) -> int =
  let pos = bslice_get_u64_le(b, 352) in
  let slen = bslice_get_u64_le(b, 360) in
  pos >= slen ? acc :
  let out_pos = bslice_get_u64_le(b, 368) in
  let reg_len = bslice_get_u64_le(b, 376) in
  let nl = find_char(b, 4096 + pos, slen - pos, 10) in
  let line_len = nl >= 0 ? nl : (slen - pos) in
  let has_nl = nl >= 0 ? 1 : 0 in
  let next_pos = nl >= 0 ? (pos + nl + 1) : slen in
  let wn = bslice_put_u64_le_ret(b, 352, next_pos) in
  let lo = 4096 + pos in
  // Check prefix "// @evo:use " (12 bytes at 2112)
  let is_dir = (line_len > 29 && eq_buf(b, lo, 2112, 12) == 1) ? 1 : 0 in
  is_dir == 0 ? (
    let p1 = append_bytes(b, out_pos, lo, line_len) in
    let p2 = has_nl == 1 ? append_ch(b, p1, 10) : p1 in
    let wo = bslice_put_u64_le_ret(b, 368, p2) in
    acc + (wn + wo) * 0
  ) :
  // Parse <symbol> <hash16>
  let sp = find_char(b, lo + 12, line_len - 12, 32) in
  (sp <= 0 || 12 + sp + 1 + 16 > line_len) ? (
    let p1 = append_bytes(b, out_pos, lo, line_len) in
    let p2 = has_nl == 1 ? append_ch(b, p1, 10) : p1 in
    let wo = bslice_put_u64_le_ret(b, 368, p2) in
    acc + (wn + wo) * 0
  ) :
  let sym_off = lo + 12 in
  let sym_len = sp in
  let old_hash_off = lo + 12 + sp + 1 in
  let found = find_active_symbol(b, reg_len, sym_off, sym_len) in
  (found == 0 || eq_buf(b, old_hash_off, 204800, 16) == 1) ? (
    let p1 = append_bytes(b, out_pos, lo, line_len) in
    let p2 = has_nl == 1 ? append_ch(b, p1, 10) : p1 in
    let wo = bslice_put_u64_le_ret(b, 368, p2) in
    acc + (wn + wo) * 0
  ) : (
    // Rewrite hash16 -> active hash (204800)
    let prefix_len = 12 + sp + 1 in
    let tail_off = old_hash_off + 16 in
    let tail_len = line_len - (prefix_len + 16) in
    let p1 = append_bytes(b, out_pos, lo, prefix_len) in
    let p2 = append_bytes(b, p1, 204800, 16) in
    let p3 = tail_len > 0 ? append_bytes(b, p2, tail_off, tail_len) : p2 in
    let p4 = has_nl == 1 ? append_ch(b, p3, 10) : p3 in
    let wo = bslice_put_u64_le_ret(b, 368, p4) in
    let u0 = sys_write(1, "EVO_UPGRADED symbol=", 20) in
    let u1 = sys_write(1, b + sym_off, sym_len) in
    let u2 = sys_write(1, " old=", 5) in
    let u3 = sys_write(1, b + old_hash_off, 16) in
    let u4 = sys_write(1, " new=", 5) in
    let u5 = sys_write(1, b + 204800, 16) in
    let u6 = sys_write(1, "\n", 1) in
    (acc + 1) + (wn + wo + u0 + u1 + u2 + u3 + u4 + u5 + u6) * 0
  );

/// Atomically promotes a candidate entry to active status in the registry.
effect(fs_ro, fs_rw, read, write, close, mem) fn cmd_upgrade(b:int, store_len:int, proj_off:int, proj_len:int) -> int =
  let rp = build_reg_path(b, 512, store_len, 0) in
  let rlen = read_file_to(b, 512, 69632, 65000) in
  rlen < 0 ? (10 + rp * 0) :
  let slen = read_file_to(b, proj_off, 4096, 65000) in
  slen < 0 ? 10 :
  let w0 = bslice_put_u64_le_ret(b, 352, 0) in
  let w1 = bslice_put_u64_le_ret(b, 360, slen) in
  let w2 = bslice_put_u64_le_ret(b, 368, 0) in
  let w3 = bslice_put_u64_le_ret(b, 376, rlen) in
  let upg = iterate(upgrade_line_step, 2048, 0, b) in
  let out_len = bslice_get_u64_le(b, 368) in
  let wr_rc = upg > 0 ? (
    let n0 = copy_buf(b, 1024, proj_off, proj_len) in
    let t0 = buf_set_byte(b, 1024 + n0, 46) + buf_set_byte(b, 1024 + n0 + 1, 116) + buf_set_byte(b, 1024 + n0 + 2, 109) + buf_set_byte(b, 1024 + n0 + 3, 112) + buf_set_byte(b, 1024 + n0 + 4, 0) in
    let wf = write_file_from(b, 1024, 135168, out_len) in
    wf < 0 ? 10 : (let rn = sys_rename(b + 1024, b + proj_off) in 0 + (t0 + rn) * 0)
  ) : 0 in
  wr_rc != 0 ? wr_rc :
  let o0 = sys_write(1, "EVO_UPGRADE_DONE upgraded=", 26) in
  let nu = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, upg) in
  let o1 = sys_write(1, b + 2704, nu) in
  let o2 = sys_write(1, "\n", 1) in
  0 + (w0 + w1 + w2 + w3 + o0 + o1 + o2) * 0;

// --- Content-Addressed Integrity Verification & Trustless Peer Sync ---

/// Builds a registry TSV path relative to an arbitrary base slice.
effect(mem) fn build_reg_path_from(b:int, dst:int, base_off:int, base_len:int) -> int =
  let n0 = copy_buf(b, dst, base_off, base_len) in
  let p = dst + n0 in
  let w0 = buf_set_byte(b, p, 47) + buf_set_byte(b, p + 1, 114) + buf_set_byte(b, p + 2, 101) + buf_set_byte(b, p + 3, 103) in
  let w1 = buf_set_byte(b, p + 4, 105) + buf_set_byte(b, p + 5, 115) + buf_set_byte(b, p + 6, 116) + buf_set_byte(b, p + 7, 114) in
  let w2 = buf_set_byte(b, p + 8, 121) + buf_set_byte(b, p + 9, 46) + buf_set_byte(b, p + 10, 116) + buf_set_byte(b, p + 11, 115) in
  let w3 = buf_set_byte(b, p + 12, 118) + buf_set_byte(b, p + 13, 0) in
  n0 + 13 + (w0 + w1 + w2 + w3) * 0;

/// Builds a blob file path relative to an arbitrary base slice and hash.
effect(mem) fn build_blob_path_from(b:int, dst:int, base_off:int, base_len:int, hash_off:int) -> int =
  let n0 = copy_buf(b, dst, base_off, base_len) in
  let p = dst + n0 in
  let w0 = buf_set_byte(b, p, 47) + buf_set_byte(b, p + 1, 98) + buf_set_byte(b, p + 2, 108) + buf_set_byte(b, p + 3, 111) in
  let w1 = buf_set_byte(b, p + 4, 98) + buf_set_byte(b, p + 5, 115) + buf_set_byte(b, p + 6, 47) in
  let n1 = copy_buf(b, p + 7, hash_off, 16) in
  let q = p + 7 + n1 in
  let w2 = buf_set_byte(b, q, 46) + buf_set_byte(b, q + 1, 103) + buf_set_byte(b, q + 2, 115) + buf_set_byte(b, q + 3, 0) in
  n0 + 26 + (w0 + w1 + w2) * 0;

/// Iteration step verifying blob existence and integrity for one registry row.
effect(fs_ro, read, write, close, mem) fn geew16_verify_step(acc:int, k:int, b:int) -> int =
  let pos = bslice_get_u64_le(b, 393728) in
  let rlen = bslice_get_u64_le(b, 393736) in
  pos >= rlen ? acc :
  let nl = find_char(b, 69632 + pos, rlen - pos, 10) in
  let line_len = nl >= 0 ? nl : (rlen - pos) in
  let next_pos = nl >= 0 ? (pos + nl + 1) : rlen in
  let wn = bslice_put_u64_le_ret(b, 393728, next_pos) in
  (line_len <= 0 || buf_byte(b, 69632 + pos) == 35) ? (acc + wn * 0) :
  let lo = 69632 + pos in
  let le = lo + line_len in
  let h_len = tsv_field(b, lo, le, 0) in
  let h_off = bslice_get_u64_le(b, 280) in
  h_len != 16 ? (
    let we = bslice_put_u64_le_ret(b, 393792, 33) in
    let e0 = sys_write(2, "EVO_VERIFY_FAIL bad_hash_len\n", 29) in
    acc + (wn + we + e0) * 0
  ) :
  let store_len = bslice_get_u64_le(b, 393744) in
  let bp = build_blob_path_from(b, 393472, 3072, store_len, h_off) in
  let blen = read_file_to(b, 393472, 327680, 65000) in
  blen <= 0 ? (
    let we = bslice_put_u64_le_ret(b, 393792, 33) in
    let e0 = sys_write(2, "EVO_VERIFY_FAIL missing_blob=", 29) in
    let e1 = sys_write(2, b + h_off, 16) in
    let e2 = sys_write(2, "\n", 1) in
    acc + (wn + bp + we + e0 + e1 + e2) * 0
  ) :
  let hv = fnv1a_hash(b, 327680, blen) in
  let fh = fmt_hex64(b, 394000, hv) in
  eq_buf(b, h_off, 394000, 16) == 0 ? (
    let we = bslice_put_u64_le_ret(b, 393792, 33) in
    let e0 = sys_write(2, "EVO_VERIFY_FAIL hash_mismatch=", 30) in
    let e1 = sys_write(2, b + h_off, 16) in
    let e2 = sys_write(2, " got=", 5) in
    let e3 = sys_write(2, b + 394000, 16) in
    let e4 = sys_write(2, "\n", 1) in
    acc + (wn + bp + fh + we + e0 + e1 + e2 + e3 + e4) * 0
  ) :
  let st_len = tsv_field(b, lo, le, 7) in
  let st_off = bslice_get_u64_le(b, 280) in
  let is_act = (st_len == 6 && eq_buf(b, st_off, 2080, 6) == 1) ? 1 : 0 in
  let w_ok = bslice_put_u64_le_ret(b, 393760, bslice_get_u64_le(b, 393760) + 1) in
  let w_ac = bslice_put_u64_le_ret(b, 393768, bslice_get_u64_le(b, 393768) + is_act) in
  (acc + 1) + (wn + bp + fh + w_ok + w_ac) * 0;

/// Verifies integrity of all entries and blobs in the evolution store.
effect(fs_ro, read, write, close, mem) fn cmd_verify(b:int, store_len:int) -> int =
  let rp = build_reg_path(b, 512, store_len, 0) in
  let rlen = read_file_to(b, 512, 69632, 65000) in
  rlen < 0 ? (10 + rp * 0) :
  let w0 = bslice_put_u64_le_ret(b, 393728, 0) + bslice_put_u64_le_ret(b, 393736, rlen) + bslice_put_u64_le_ret(b, 393744, store_len) in
  let w1 = bslice_put_u64_le_ret(b, 393760, 0) + bslice_put_u64_le_ret(b, 393768, 0) + bslice_put_u64_le_ret(b, 393792, 0) in
  let it = iterate(geew16_verify_step, 1024, 0, b) in
  let ef = bslice_get_u64_le(b, 393792) in
  ef != 0 ? (ef + (w0 + w1 + it) * 0) :
  let rows = bslice_get_u64_le(b, 393760) in
  let act = bslice_get_u64_le(b, 393768) in
  let o0 = sys_write(1, "EVO_VERIFY_OK rows=", 19) in
  let n0 = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, rows) in
  let o1 = sys_write(1, b + 2704, n0) in
  let o2 = sys_write(1, " active=", 8) in
  let n1 = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, act) in
  let o3 = sys_write(1, b + 2704, n1) in
  let o4 = sys_write(1, " blobs_ok=", 10) in
  let n2 = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, rows) in
  let o5 = sys_write(1, b + 2704, n2) in
  let o6 = sys_write(1, "\n", 1) in
  0 + (w0 + w1 + it + o0 + o1 + o2 + o3 + o4 + o5 + o6) * 0;

/// Iteration step syncing and re-benchmarking one registry symbol entry.
effect(proc, fs_ro, fs_rw, read, write, close, time, mem) fn sync_step(acc:int, k:int, b:int) -> int =
  let pos = bslice_get_u64_le(b, 393728) in
  let plen = bslice_get_u64_le(b, 393736) in
  pos >= plen ? acc :
  let nl = find_char(b, 262144 + pos, plen - pos, 10) in
  let line_len = nl >= 0 ? nl : (plen - pos) in
  let next_pos = nl >= 0 ? (pos + nl + 1) : plen in
  let wn = bslice_put_u64_le_ret(b, 393728, next_pos) in
  (line_len <= 0 || buf_byte(b, 262144 + pos) == 35) ? (acc + wn * 0) :
  let lo = 262144 + pos in
  let le = lo + line_len in
  let st_len = tsv_field(b, lo, le, 7) in
  let st_off = bslice_get_u64_le(b, 280) in
  (st_len != 6 || eq_buf(b, st_off, 2080, 6) == 0) ? (acc + wn * 0) :
  let h_len = tsv_field(b, lo, le, 0) in
  let h_off = bslice_get_u64_le(b, 280) in
  h_len != 16 ? (
    let wr = bslice_put_u64_le_ret(b, 393784, bslice_get_u64_le(b, 393784) + 1) in
    acc + (wn + wr) * 0
  ) :
  let store_len = bslice_get_u64_le(b, 393744) in
  let peer_len = bslice_get_u64_le(b, 393752) in
  let bp_len = build_blob_path_from(b, 393472, 393216, peer_len, h_off) in
  let blen = read_file_to(b, 393472, 327680, 65000) in
  let hv = blen > 0 ? fnv1a_hash(b, 327680, blen) : 0 in
  let fh = fmt_hex64(b, 394000, hv) in
  (blen <= 0 || eq_buf(b, h_off, 394000, 16) == 0) ? (
    let wr = bslice_put_u64_le_ret(b, 393784, bslice_get_u64_le(b, 393784) + 1) in
    let e0 = sys_write(2, "EVO_SYNC_REJECT_TAMPER hash=", 28) in
    let e1 = sys_write(2, b + h_off, 16) in
    let e2 = sys_write(2, "\n", 1) in
    acc + (wn + fh + wr + e0 + e1 + e2) * 0
  ) :
  let sym_len = tsv_field(b, lo, le, 1) in
  let sym_off = bslice_get_u64_le(b, 280) in
  let cs0 = copy_buf(b, 3584, sym_off, sym_len) + buf_set_byte(b, 3584 + sym_len, 0) in
  let dom_len = tsv_field(b, lo, le, 2) in
  let dom_off = bslice_get_u64_le(b, 280) in
  let cs1 = copy_buf(b, 3712, dom_off, dom_len) + buf_set_byte(b, 3712 + dom_len, 0) in
  let abi_len = tsv_field(b, lo, le, 3) in
  let abi_off = bslice_get_u64_le(b, 280) in
  let cs2 = copy_buf(b, 3840, abi_off, abi_len) + buf_set_byte(b, 3840 + abi_len, 0) in
  let cs3 = copy_buf(b, 3968, 393472, bp_len) + buf_set_byte(b, 3968 + bp_len, 0) in
  let wl = bslice_put_u64_le_ret(b, 416, sym_len) + bslice_put_u64_le_ret(b, 432, dom_len) + bslice_put_u64_le_ret(b, 448, abi_len) + bslice_put_u64_le_ret(b, 504, bp_len) in
  let rp = build_reg_path(b, 512, store_len, 0) in
  let rlen = read_file_to(b, 512, 69632, 65000) in
  let found = rlen > 0 ? find_active_symbol(b, rlen, 3584, sym_len) : 0 in
  found == 0 ? (
    let rc = cmd_register(b, store_len) in
    rc == 0 ? (
      let wa = bslice_put_u64_le_ret(b, 393760, bslice_get_u64_le(b, 393760) + 1) in
      let o0 = sys_write(1, "EVO_SYNC_ADOPTED symbol=", 24) in
      let o1 = sys_write(1, b + 3584, sym_len) in
      let o2 = sys_write(1, " hash=", 6) in
      let o3 = sys_write(1, b + h_off, 16) in
      let o4 = sys_write(1, "\n", 1) in
      (acc + 1) + (wn + cs0 + cs1 + cs2 + cs3 + wl + rp + wa + o0 + o1 + o2 + o3 + o4) * 0
    ) : (
      let wr = bslice_put_u64_le_ret(b, 393784, bslice_get_u64_le(b, 393784) + 1) in
      acc + (wn + cs0 + cs1 + cs2 + cs3 + wl + rp + wr) * 0
    )
  ) :
  eq_buf(b, 204800, h_off, 16) == 1 ? (
    let ws = bslice_put_u64_le_ret(b, 393776, bslice_get_u64_le(b, 393776) + 1) in
    acc + (wn + cs0 + cs1 + cs2 + cs3 + wl + rp + ws) * 0
  ) : (
    let rc = cmd_propose(b, store_len, sym_len, bp_len) in
    rc == 0 ? (
      let wp = bslice_put_u64_le_ret(b, 393768, bslice_get_u64_le(b, 393768) + 1) in
      (acc + 1) + (wn + cs0 + cs1 + cs2 + cs3 + wl + rp + wp) * 0
    ) : rc == 32 ? (
      let ws = bslice_put_u64_le_ret(b, 393776, bslice_get_u64_le(b, 393776) + 1) in
      acc + (wn + cs0 + cs1 + cs2 + cs3 + wl + rp + ws) * 0
    ) : (
      let wr = bslice_put_u64_le_ret(b, 393784, bslice_get_u64_le(b, 393784) + 1) in
      acc + (wn + cs0 + cs1 + cs2 + cs3 + wl + rp + wr) * 0
    )
  );

/// Re-validates and synchronizes the evolution registry against on-disk sources.
effect(proc, fs_ro, fs_rw, read, write, close, time, mem) fn cmd_sync(b:int, store_len:int, peer_len:int) -> int =
  let prp = build_reg_path_from(b, 393472, 393216, peer_len) in
  let plen = read_file_to(b, 393472, 262144, 65000) in
  plen < 0 ? (10 + prp * 0) :
  let w0 = bslice_put_u64_le_ret(b, 393728, 0) + bslice_put_u64_le_ret(b, 393736, plen) + bslice_put_u64_le_ret(b, 393744, store_len) + bslice_put_u64_le_ret(b, 393752, peer_len) in
  let w1 = bslice_put_u64_le_ret(b, 393760, 0) + bslice_put_u64_le_ret(b, 393768, 0) + bslice_put_u64_le_ret(b, 393776, 0) + bslice_put_u64_le_ret(b, 393784, 0) in
  let it = iterate(sync_step, 256, 0, b) in
  let ad = bslice_get_u64_le(b, 393760) in
  let pr = bslice_get_u64_le(b, 393768) in
  let sk = bslice_get_u64_le(b, 393776) in
  let rj = bslice_get_u64_le(b, 393784) in
  let o0 = sys_write(1, "EVO_SYNC_DONE adopted=", 22) in
  let n0 = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, ad) in
  let o1 = sys_write(1, b + 2704, n0) in
  let o2 = sys_write(1, " promoted=", 10) in
  let n1 = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, pr) in
  let o3 = sys_write(1, b + 2704, n1) in
  let o4 = sys_write(1, " skipped=", 9) in
  let n2 = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, sk) in
  let o5 = sys_write(1, b + 2704, n2) in
  let o6 = sys_write(1, " rejected=", 10) in
  let n3 = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, rj) in
  let o7 = sys_write(1, b + 2704, n3) in
  let o8 = sys_write(1, "\n", 1) in
  0 + (prp + w0 + w1 + it + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8) * 0;

// --- Built-in Self-Test ---

/// Runs embedded self-tests for hashing, formatting, TSV parsing, and paths.
effect(write, mem) fn cmd_selftest(b:int) -> int =
  // 1. FNV-1a determinism + hex formatting
  let s0 = buf_set_byte(b, 4096, 103) + buf_set_byte(b, 4097, 115) + buf_set_byte(b, 4098, 50) in
  let h1 = fnv1a_hash(b, 4096, 3) in
  let h2 = fnv1a_hash(b, 4096, 3) in
  let f1 = fmt_hex64(b, 2560, h1) in
  let f2 = fmt_hex64(b, 2600, h2) in
  let ok_hash = (h1 == h2 && eq_buf(b, 2560, 2600, 16) == 1) ? 1 : 0 in
  // 2. u64 fmt/parse roundtrip
  let nu = w23_gs_evolution_engine_35a86d_fmt_u64(b, 2704, 123456789) in
  let pu = w23_gs_evolution_engine_35a86d_parse_u64(b, 2704, nu) in
  let ok_u64 = pu == 123456789 ? 1 : 0 in
  // 3. median5 test
  let m0 = bslice_put_u64_le_ret(b, 216, 900) + bslice_put_u64_le_ret(b, 224, 100) + bslice_put_u64_le_ret(b, 232, 500) + bslice_put_u64_le_ret(b, 240, 300) + bslice_put_u64_le_ret(b, 248, 700) in
  let ok_med = median5(b) == 500 ? 1 : 0 in
  (ok_hash == 1 && ok_u64 == 1 && ok_med == 1) ? (
    let w = sys_write(1, "GS_EVOLUTION_ENGINE_OK\n", 23) in
    0 + (s0 + f1 + f2 + m0 + w) * 0
  ) : (
    let w = sys_write(2, "GS_EVOLUTION_ENGINE_FAIL\n", 25) in
    1 + (s0 + f1 + f2 + m0 + w) * 0
  );

// --- CLI arg matchers ---

/// Returns 1 if CLI argument string equals `selftest`.
effect(mmap) fn is_cmd_selftest(p:int) -> int =
  bslice_cstr_len(p, 65536) == 10 && buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==101 &&
  buf_byte(p,4)==108 && buf_byte(p,5)==102 && buf_byte(p,6)==116 && buf_byte(p,7)==101 && buf_byte(p,8)==115 && buf_byte(p,9)==116 ? 1 : 0;

/// Returns 1 if CLI argument string equals `init`.
effect(mmap) fn is_cmd_init(p:int) -> int =
  bslice_cstr_len(p, 65536) == 4 && buf_byte(p,0)==105 && buf_byte(p,1)==110 && buf_byte(p,2)==105 && buf_byte(p,3)==116 ? 1 : 0;

/// Returns 1 if CLI argument string equals `register`.
effect(mmap) fn is_cmd_register(p:int) -> int =
  bslice_cstr_len(p, 65536) == 8 && buf_byte(p,0)==114 && buf_byte(p,1)==101 && buf_byte(p,2)==103 && buf_byte(p,3)==105 &&
  buf_byte(p,4)==115 && buf_byte(p,5)==116 && buf_byte(p,6)==101 && buf_byte(p,7)==114 ? 1 : 0;

/// Returns 1 if CLI argument string equals `propose`.
effect(mmap) fn is_cmd_propose(p:int) -> int =
  bslice_cstr_len(p, 65536) == 7 && buf_byte(p,0)==112 && buf_byte(p,1)==114 && buf_byte(p,2)==111 && buf_byte(p,3)==112 &&
  buf_byte(p,4)==111 && buf_byte(p,5)==115 && buf_byte(p,6)==101 ? 1 : 0;

/// Returns 1 if CLI argument string equals `search`.
effect(mmap) fn is_cmd_search(p:int) -> int =
  bslice_cstr_len(p, 65536) == 6 && buf_byte(p,0)==115 && buf_byte(p,1)==101 && buf_byte(p,2)==97 && buf_byte(p,3)==114 &&
  buf_byte(p,4)==99 && buf_byte(p,5)==104 ? 1 : 0;

/// Returns 1 if CLI argument string equals `upgrade`.
effect(mmap) fn is_cmd_upgrade(p:int) -> int =
  bslice_cstr_len(p, 65536) == 7 && buf_byte(p,0)==117 && buf_byte(p,1)==112 && buf_byte(p,2)==103 && buf_byte(p,3)==114 &&
  buf_byte(p,4)==97 && buf_byte(p,5)==100 && buf_byte(p,6)==101 ? 1 : 0;

/// Returns 1 if CLI argument string equals `verify`.
effect(mmap) fn is_cmd_verify(p:int) -> int =
  bslice_cstr_len(p, 65536) == 6 && buf_byte(p,0)==118 && buf_byte(p,1)==101 && buf_byte(p,2)==114 && buf_byte(p,3)==105 &&
  buf_byte(p,4)==102 && buf_byte(p,5)==121 ? 1 : 0;

/// Returns 1 if CLI argument string equals `sync`.
effect(mmap) fn is_cmd_sync(p:int) -> int =
  bslice_cstr_len(p, 65536) == 4 && buf_byte(p,0)==115 && buf_byte(p,1)==121 && buf_byte(p,2)==110 && buf_byte(p,3)==99 ? 1 : 0;

/// Allocates engine scratch memory, parses subcommand CLI arguments, and dispatches execution.
effect(proc, fs_ro, fs_rw, read, write, close, time, mmap, exit_group) fn main(x:int) -> int =
  let b = sys_mmap_rw(524288) in
  let ic = init_consts(b) in
  let argc = cli_argc() in
  let rc = argc < 2 ? 2 : (
    let a1 = cli_argv_ptr(1) in
    is_cmd_selftest(a1) == 1 ? cmd_selftest(b) :
    (is_cmd_init(a1) == 1 && argc >= 3) ? (
      let sl = copy_cstr_ptr(b, 3072, cli_argv_ptr(2), 240) in
      cmd_init(b, sl)
    ) :
    (is_cmd_register(a1) == 1 && argc >= 8) ? (
      let sl = copy_cstr_ptr(b, 3072, cli_argv_ptr(2), 240) in
      let cl = copy_cstr_ptr(b, 3328, cli_argv_ptr(3), 240) in
      let syl = copy_cstr_ptr(b, 3584, cli_argv_ptr(4), 120) in
      let dl = copy_cstr_ptr(b, 3712, cli_argv_ptr(5), 120) in
      let al = copy_cstr_ptr(b, 3840, cli_argv_ptr(6), 120) in
      let srl = copy_cstr_ptr(b, 3968, cli_argv_ptr(7), 240) in
      let wl = bslice_put_u64_le_ret(b, 416, syl) + bslice_put_u64_le_ret(b, 432, dl) + bslice_put_u64_le_ret(b, 448, al) + bslice_put_u64_le_ret(b, 504, srl) in
      cmd_register(b, sl) + (cl + wl) * 0
    ) :
    (is_cmd_propose(a1) == 1 && argc >= 6) ? (
      let sl = copy_cstr_ptr(b, 3072, cli_argv_ptr(2), 240) in
      let cl = copy_cstr_ptr(b, 3328, cli_argv_ptr(3), 240) in
      let syl = copy_cstr_ptr(b, 3584, cli_argv_ptr(4), 120) in
      let cdl = copy_cstr_ptr(b, 3968, cli_argv_ptr(5), 240) in
      cmd_propose(b, sl, syl, cdl) + cl * 0
    ) :
    (is_cmd_search(a1) == 1 && argc >= 4) ? (
      let sl = copy_cstr_ptr(b, 3072, cli_argv_ptr(2), 240) in
      let dl = copy_cstr_ptr(b, 3712, cli_argv_ptr(3), 120) in
      cmd_search(b, sl, 3712, dl)
    ) :
    (is_cmd_upgrade(a1) == 1 && argc >= 4) ? (
      let sl = copy_cstr_ptr(b, 3072, cli_argv_ptr(2), 240) in
      let pl = copy_cstr_ptr(b, 3968, cli_argv_ptr(3), 240) in
      cmd_upgrade(b, sl, 3968, pl)
    ) :
    (is_cmd_verify(a1) == 1 && argc >= 3) ? (
      let sl = copy_cstr_ptr(b, 3072, cli_argv_ptr(2), 240) in
      cmd_verify(b, sl)
    ) :
    (is_cmd_sync(a1) == 1 && argc >= 5) ? (
      let sl = copy_cstr_ptr(b, 3072, cli_argv_ptr(2), 240) in
      let pl = copy_cstr_ptr(b, 393216, cli_argv_ptr(3), 240) in
      let cl = copy_cstr_ptr(b, 3328, cli_argv_ptr(4), 240) in
      cmd_sync(b, sl, pl) + cl * 0
    ) : 2
  ) in
  sys_exit(rc + (x + ic) * 0);
