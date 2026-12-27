import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

// Pure-GS zero-libc orchestrator helper for scripts/zero-libc-generators/.
// Replaces shell readelf/grep/sha256sum checks, manifest directory checks, and
// tamper verification without libc or /bin/sh.
//
// Modes:
//   --self-test                    : validate ELF64 header parser (pos PT_LOAD + neg PT_INTERP)
//   --check-elf64 <path>           : verify ELF64 x86-64 with zero PT_INTERP and zero PT_DYNAMIC
//   --sha256 <path>                : emit lowercase 64-hex FIPS 180-4 SHA-256 digest
//   --verify-manifest <tsv_path>   : verify every non-empty line is an existing directory
//   --verify-sources <tsv_path>    : verify every non-empty line is a readable non-empty source file
//   --verify-sha256-eq <path> <h>  : fail closed (rc=1) if SHA-256(<path>) != <h>

effect(mmap)
/// Read little-endian 16-bit unsigned value from buffer at offset.
fn zlg_rd_u16(b:int, o:int) -> int = buf_byte(b, o) | (buf_byte(b, o + 1) << 8);

effect(mmap)
/// Read little-endian 32-bit unsigned value from buffer at offset.
fn zlg_rd_u32(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);


effect(mmap)
/// Iteration step validating one ELF64 program header entry.
fn zlg_phdr_step(bad:int, idx:int, b:int) -> int =
  bad != 0 ? bad :
  let e_phoff = bslice_get_u64_le(b, 32) in
  let e_phent = zlg_rd_u16(b, 54) in
  let pt = zlg_rd_u32(b, e_phoff + (idx * e_phent)) in
  (pt == 2 || pt == 3) ? pt : 0;

effect(mmap)
/// Verify ELF64 magic, static layout, and absence of PT_INTERP/DYNAMIC.
fn zlg_check_elf64_buf(b:int, n:int) -> int =
  n < 64 ? 1 :
  (buf_byte(b, 0) != 127 || buf_byte(b, 1) != 69 || buf_byte(b, 2) != 76 || buf_byte(b, 3) != 70) ? 2 :
  buf_byte(b, 4) != 2 ? 3 :
  zlg_rd_u16(b, 18) != 62 ? 4 :
  let e_phoff = bslice_get_u64_le(b, 32) in
  let e_phent = zlg_rd_u16(b, 54) in
  let e_phnum = zlg_rd_u16(b, 56) in
  (e_phent < 56 || e_phnum <= 0 || e_phoff + (e_phnum * e_phent) > n) ? 5 :
  iterate(zlg_phdr_step, e_phnum, 0, b);

effect(mmap)
/// Return 1 if CLI argument matches the ELF check flag.
fn zlg_eq_elf_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 &&
   buf_byte(p, 3) == 104 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 99 &&
   buf_byte(p, 6) == 107 && buf_byte(p, 7) == 45 && buf_byte(p, 8) == 101 &&
   buf_byte(p, 9) == 108 && buf_byte(p, 10) == 102 && buf_byte(p, 11) == 54 &&
   buf_byte(p, 12) == 52 && buf_byte(p, 13) == 0) ? 1 : 0;

effect(mmap)
/// Return 1 if CLI argument matches the self-test flag.
fn zlg_eq_selftest_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 &&
   buf_byte(p, 3) == 101 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 102 &&
   buf_byte(p, 6) == 45 && buf_byte(p, 7) == 116 && buf_byte(p, 8) == 101 &&
   buf_byte(p, 9) == 115 && buf_byte(p, 10) == 116 && buf_byte(p, 11) == 0) ? 1 : 0;

effect(mmap)
/// Return 1 if CLI argument matches the SHA-256 flag.
fn zlg_eq_sha_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 &&
   buf_byte(p, 3) == 104 && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 50 &&
   buf_byte(p, 6) == 53 && buf_byte(p, 7) == 54 && buf_byte(p, 8) == 0) ? 1 : 0;

effect(mmap)
/// Return 1 if CLI argument matches the manifest verification flag.
fn zlg_eq_manifest_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 118 &&
   buf_byte(p, 3) == 101 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 105 &&
   buf_byte(p, 6) == 102 && buf_byte(p, 7) == 121 && buf_byte(p, 8) == 45 &&
   buf_byte(p, 9) == 109 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 110 &&
   buf_byte(p, 12) == 105 && buf_byte(p, 13) == 102 && buf_byte(p, 14) == 101 &&
   buf_byte(p, 15) == 115 && buf_byte(p, 16) == 116 && buf_byte(p, 17) == 0) ? 1 : 0;

effect(mmap)
/// Return 1 if CLI argument matches the SHA-256 equality flag.
fn zlg_eq_sha_eq_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 118 &&
   buf_byte(p, 3) == 101 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 105 &&
   buf_byte(p, 6) == 102 && buf_byte(p, 7) == 121 && buf_byte(p, 8) == 45 &&
   buf_byte(p, 9) == 115 && buf_byte(p, 10) == 104 && buf_byte(p, 11) == 97 &&
   buf_byte(p, 12) == 50 && buf_byte(p, 13) == 53 && buf_byte(p, 14) == 54 &&
   buf_byte(p, 15) == 45 && buf_byte(p, 16) == 101 && buf_byte(p, 17) == 113 &&
   buf_byte(p, 18) == 0) ? 1 : 0;

effect(mmap)
/// Iteration step zeroing one byte slot in buffer.
fn zlg_zero_step(b:int, i:int, u:int) -> int =
  let w0 = buf_set_byte(b, i, 0) in b + (w0 & 0);

effect(mmap)
/// Run built-in ELF header and flag verification self-tests.
fn zlg_run_selftest(b:int) -> int =
  let c0 = iterate(zlg_zero_step, 128, b, 0) in
  let p0 = buf_set_byte(b, 0, 127) in
  let p1 = buf_set_byte(b, 1, 69) in
  let p2 = buf_set_byte(b, 2, 76) in
  let p3 = buf_set_byte(b, 3, 70) in
  let p4 = buf_set_byte(b, 4, 2) in
  let p5 = buf_set_byte(b, 18, 62) in
  let p6 = buf_set_byte(b, 32, 64) in
  let p7 = buf_set_byte(b, 54, 56) in
  let p8 = buf_set_byte(b, 56, 1) in
  let p9 = buf_set_byte(b, 64, 1) in
  let dep = (c0 + p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9) & 0 in
  let pos = zlg_check_elf64_buf(b + dep, 128) in
  let q0 = buf_set_byte(b, 64, 3) in
  let neg = zlg_check_elf64_buf(b + (q0 & 0), 128) in
  (pos == 0 && neg == 3) ? 0 : 1;

effect(openat, read, close, mmap)
/// Open file at path and validate it as a zero-libc ELF64 binary.
fn zlg_check_elf_path(b:int, p:int) -> int =
  let fd = sys_openat(0 - 100, p, 131072, 0) in
  fd < 0 ? 10 :
  let n = sys_read(fd, b + 8192, 65536) in
  let c0 = sys_close(fd) in
  zlg_check_elf64_buf(b + 8192 + (c0 & 0), n);

effect(openat, read, close, mmap)
/// Iteration step feeding one read chunk into SHA-256 context.
fn zlg_sha_step(done:int, step:int, b:int) -> int =
  done != 0 ? done :
  let fd = zlg_rd_u32(b, 4096) in
  let n = sys_read(fd, b + 8192, 65536) in
  n <= 0 ? 1 :
  let u0 = s256_update(b, b + 8192, n) in
  (u0 & 0);

effect(openat, read, close, mmap)
/// Compute SHA-256 digest of file at path into scratch buffer.
fn zlg_compute_sha(b:int, p:int) -> int =
  let fd = sys_openat(0 - 100, p, 131072, 0) in
  fd < 0 ? 1 :
  let s0 = s256_init(b) in
  let w0 = buf_set_byte(b + 4096, 0, fd & 255) in
  let w1 = buf_set_byte(b + 4096, 1, (fd >> 8) & 255) in
  let w2 = buf_set_byte(b + 4096, 2, (fd >> 16) & 255) in
  let w3 = buf_set_byte(b + 4096, 3, (fd >> 24) & 255) in
  let dep = (s0 + w0 + w1 + w2 + w3) & 0 in
  let lp = iterate(zlg_sha_step, 4096, 0, b + dep) in
  let f0 = s256_final_hex(b + (lp & 0)) in
  let c0 = sys_close(fd) in
  ((f0 + c0) & 0);

effect(openat, read, write, close, mmap)
/// Compute and print SHA-256 hex digest for the given file path.
fn zlg_sha_path(b:int, p:int) -> int =
  let rc = zlg_compute_sha(b, p) in
  rc != 0 ? 1 :
  let nl = buf_set_byte(b + 304, 0, 10) in
  let wr = sys_write(1, b + 240 + (nl & 0), 65) in
  wr == 65 ? 0 : 1;

effect(mmap)
/// Iteration step comparing one byte pair of two hex64 strings.
fn zlg_eq_hex64_step(bad:int, i:int, b:int) -> int =
  bad != 0 ? bad :
  buf_byte(b + 240, i) == buf_byte(b + 4128, i) ? 0 : 1;

effect(mmap)
/// Iteration step copying one byte of a hex digest string.
fn zlg_copy_hex_step(dst:int, i:int, src:int) -> int =
  let ch = buf_byte(src, i) in
  let w0 = buf_set_byte(dst, i, ch) in
  dst + (w0 & 0);

effect(openat, read, close, mmap)
/// Verify file SHA-256 digest equals expected 64-char hex string.
fn zlg_verify_sha_eq(b:int, p:int, exp_p:int) -> int =
  let rc = zlg_compute_sha(b, p) in
  rc != 0 ? 1 :
  let cp = iterate(zlg_copy_hex_step, 64, b + 4128, exp_p) in
  let bad = iterate(zlg_eq_hex64_step, 64, 0, b + (cp & 0)) in
  let nul = buf_byte(exp_p, 64) in
  (bad == 0 && nul == 0) ? 0 : 1;

effect(openat, close, mmap)
/// Verify target directory path exists and is accessible.
fn zlg_check_dir(p:int) -> int =
  // O_RDONLY | O_DIRECTORY = 0x10000 = 65536
  let fd = sys_openat(0 - 100, p, 196608, 0) in
  fd < 0 ? 1 :
  let c0 = sys_close(fd) in
  (c0 & 0);

effect(mmap)
/// Iteration step locating the next newline byte in buffer.
fn zlg_find_nl_step(st:int, i:int, p:int) -> int =
  let done = (st >> 16) & 1 in
  done == 1 ? st :
  let ch = buf_byte(p, i) in
  (ch == 10 || ch == 13 || ch == 0) ? (i | (1 << 16)) : (i + 1);

effect(openat, close, mmap)
/// Iteration step validating one entry line in the manifest file.
fn zlg_manifest_step(st:int, idx:int, b:int) -> int =
  let total = zlg_rd_u32(b, 4096) in
  let failed = (st >> 32) & 1 in
  let done = (st >> 33) & 1 in
  let off = st & 65535 in
  let cnt = (st >> 16) & 65535 in
  (failed == 1 || done == 1 || off >= total) ? (st | (1 << 33)) :
  let c = buf_byte(b + 8192, off) in
  let line_len = iterate(zlg_find_nl_step, 512, 0, b + 8192 + off) & 65535 in
  let eff_len = (off + line_len > total) ? (total - off) : line_len in
  let nxt = off + eff_len + 1 in
  (eff_len == 0 || c == 35) ? (nxt | (cnt << 16)) :
  let cp = iterate(zlg_copy_hex_step, eff_len, b + 4128, b + 8192 + off) in
  let z0 = buf_set_byte(b + 4128, eff_len, 0) in
  let drc = zlg_check_dir(b + 4128 + ((cp + z0) & 0)) in
  drc != 0 ? (nxt | (cnt << 16) | (1 << 32)) :
  (nxt | ((cnt + 1) << 16));

effect(openat, read, close, mmap)
/// Verify all SHA-256 entries listed in the specified manifest file.
fn zlg_verify_manifest(b:int, p:int) -> int =
  let fd = sys_openat(0 - 100, p, 131072, 0) in
  fd < 0 ? 1 :
  let n = sys_read(fd, b + 8192, 65535) in
  let c0 = sys_close(fd) in
  n <= 0 ? 1 :
  let z0 = buf_set_byte(b + 8192, n, 0) in
  let w0 = buf_set_byte(b + 4096, 0, n & 255) in
  let w1 = buf_set_byte(b + 4096, 1, (n >> 8) & 255) in
  let w2 = buf_set_byte(b + 4096, 2, (n >> 16) & 255) in
  let w3 = buf_set_byte(b + 4096, 3, (n >> 24) & 255) in
  let dep = (c0 + z0 + w0 + w1 + w2 + w3) & 0 in
  let res = iterate(zlg_manifest_step, 1024, 0, b + dep) in
  let failed = (res >> 32) & 1 in
  let cnt = (res >> 16) & 65535 in
  (failed == 0 && cnt > 0) ? 0 : 1;


effect(mmap)
/// Return 1 if CLI argument matches the sources check flag.
fn zlg_eq_sources_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 118 &&
   buf_byte(p, 3) == 101 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 105 &&
   buf_byte(p, 6) == 102 && buf_byte(p, 7) == 121 && buf_byte(p, 8) == 45 &&
   buf_byte(p, 9) == 115 && buf_byte(p, 10) == 111 && buf_byte(p, 11) == 117 &&
   buf_byte(p, 12) == 114 && buf_byte(p, 13) == 99 && buf_byte(p, 14) == 101 &&
   buf_byte(p, 15) == 115 && buf_byte(p, 16) == 0) ? 1 : 0;

effect(openat, read, close, mmap)
/// Verify file at path exists and contains at least one byte.
fn zlg_check_nonempty_file(p:int, scratch:int) -> int =
  let fd = sys_openat(0 - 100, p, 131072, 0) in
  fd < 0 ? 1 :
  let n = sys_read(fd, scratch, 1) in
  let c0 = sys_close(fd) in
  (n > 0 && (c0 & 0) == 0) ? 0 : 1;

effect(openat, read, close, mmap)
/// Iteration step validating one listed source file path.
fn zlg_sources_step(st:int, idx:int, b:int) -> int =
  let total = zlg_rd_u32(b, 4096) in
  let failed = (st >> 32) & 1 in
  let done = (st >> 33) & 1 in
  let off = st & 65535 in
  let cnt = (st >> 16) & 65535 in
  (failed == 1 || done == 1 || off >= total) ? (st | (1 << 33)) :
  let c = buf_byte(b + 8192, off) in
  let line_len = iterate(zlg_find_nl_step, 512, 0, b + 8192 + off) & 65535 in
  let eff_len = (off + line_len > total) ? (total - off) : line_len in
  let nxt = off + eff_len + 1 in
  (eff_len == 0 || c == 35) ? (nxt | (cnt << 16)) :
  let cp = iterate(zlg_copy_hex_step, eff_len, b + 4128, b + 8192 + off) in
  let z0 = buf_set_byte(b + 4128, eff_len, 0) in
  let frc = zlg_check_nonempty_file(b + 4128 + ((cp + z0) & 0), b + 4640) in
  frc != 0 ? (nxt | (cnt << 16) | (1 << 32)) :
  (nxt | ((cnt + 1) << 16));

effect(openat, read, close, mmap)
/// Verify all source files listed in the sources manifest are non-empty.
fn zlg_verify_sources(b:int, p:int) -> int =
  let fd = sys_openat(0 - 100, p, 131072, 0) in
  fd < 0 ? 1 :
  let n = sys_read(fd, b + 8192, 65535) in
  let c0 = sys_close(fd) in
  n <= 0 ? 1 :
  let z0 = buf_set_byte(b + 8192, n, 0) in
  let w0 = buf_set_byte(b + 4096, 0, n & 255) in
  let w1 = buf_set_byte(b + 4096, 1, (n >> 8) & 255) in
  let w2 = buf_set_byte(b + 4096, 2, (n >> 16) & 255) in
  let w3 = buf_set_byte(b + 4096, 3, (n >> 24) & 255) in
  let dep = (c0 + z0 + w0 + w1 + w2 + w3) & 0 in
  let res = iterate(zlg_sources_step, 1024, 0, b + dep) in
  let failed = (res >> 32) & 1 in
  let cnt = (res >> 16) & 65535 in
  (failed == 0 && cnt > 0) ? 0 : 1;

effect(openat, read, write, close, mmap, exit_group)
/// Entry point dispatching ELF, SHA, manifest, sources, or self-test.
fn main(x:int) -> int =
  let b = sys_mmap_rw(131072) in
  b <= 0 ? sys_exit(2) :
  let argc = cli_argc() in
  argc == 2 ?
    (let a1 = cli_argv_ptr(1) in
     zlg_eq_selftest_flag(a1) == 1 ? sys_exit(zlg_run_selftest(b + 8192)) : sys_exit(1)) :
  argc == 3 ?
    (let a1 = cli_argv_ptr(1) in
     let a2 = cli_argv_ptr(2) in
     zlg_eq_elf_flag(a1) == 1 ? sys_exit(zlg_check_elf_path(b, a2) == 0 ? 0 : 1) :
     zlg_eq_sha_flag(a1) == 1 ? sys_exit(zlg_sha_path(b, a2)) :
     zlg_eq_manifest_flag(a1) == 1 ? sys_exit(zlg_verify_manifest(b, a2)) :
     zlg_eq_sources_flag(a1) == 1 ? sys_exit(zlg_verify_sources(b, a2)) :
     sys_exit(1)) :
  argc == 4 ?
    (let a1 = cli_argv_ptr(1) in
     let a2 = cli_argv_ptr(2) in
     let a3 = cli_argv_ptr(3) in
     zlg_eq_sha_eq_flag(a1) == 1 ? sys_exit(zlg_verify_sha_eq(b, a2, a3)) :
     sys_exit(1)) :
  sys_exit(1);
