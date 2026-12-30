import "std/slice.gs"
import "std/arena.gs"

// Pure-GS zero-libc replacement for scripts/gs-init.sh
// Usage: gs_init.elf <target-dir> [project-name]

// Migrated onto std/kit (--dep std/arena.gs: k_put_u32_le, k_get_u64_le, k_put_u64_le)
/// Read u16 LE.
fn rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

/// Iteration step copying one byte of a NUL-terminated CLI string.
effect(mmap) fn copy_cstr_step(acc:int, k:int, b:int) -> int =
  let dst = k_get_u32_le(b, 0) in
  let n = k_get_u32_le(b, 4) in
  let aidx = k_get_u32_le(b, 8) in
  let src = cli_argv_ptr(aidx) in
  k < n ? buf_set_byte(b, dst + k, buf_byte(src, k)) : 0;

/// Copy CLI argument aidx into buffer offset up to max_len bytes.
effect(mmap) fn copy_cstr_to(b:int, dst_off:int, aidx:int, max_len:int) -> int =
  let p = cli_argv_ptr(aidx) in
  let n = bslice_cstr_len(p, 1024) in
  let cn = n > max_len ? max_len : n in
  let u0 = k_put_u32_le(b, 0, dst_off) in
  let u1 = k_put_u32_le(b, 4, cn) in
  let u2 = k_put_u32_le(b, 8, aidx) in
  let r = iterate(copy_cstr_step, cn + (u0 + u1 + u2) * 0, 0, b) in
  let z = buf_set_byte(b, dst_off + cn, 0) in
  cn + (r + z) * 0;

/// Iteration step copying one byte between buffer offsets.
effect(mmap) fn copy_bytes_step(acc:int, i:int, b:int) -> int =
  let dst = k_get_u32_le(b, 0) in
  let src = k_get_u32_le(b, 4) in
  let w = buf_set_byte(b, dst + i, buf_byte(b, src + i)) in
  acc + 1 + w * 0;

/// Copy len bytes from src_off to dst_off within scratch buffer.
effect(mmap) fn copy_bytes(b:int, dst_off:int, src_off:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = k_put_u32_le(b, 0, dst_off) in
  let u1 = k_put_u32_le(b, 4, src_off) in
  iterate(copy_bytes_step, len + (u0 + u1) * 0, 0, b);

/// Trim trailing slashes step.
fn strip_slash_step(acc:int, k:int, b:int) -> int =
  acc <= 1 ? acc :
  buf_byte(b, 1024 + acc - 1) == 47 ? (acc - 1) : acc;

/// Find last slash step.
fn find_last_slash_step(acc:int, i:int, b:int) -> int =
  buf_byte(b, 1024 + i) == 47 ? i : acc;

/// Derive project name from the basename of target path.
effect(mmap) fn derive_name_from_target(b:int, tlen:int) -> int =
  let nlen0 = iterate(strip_slash_step, 16, tlen, b) in
  let last_sl = iterate(find_last_slash_step, nlen0, 0 - 1, b) in
  let start = last_sl + 1 in
  let blen = nlen0 - start in
  blen <= 0 ? (
    let w = buf_set_byte(b, 2048, 47) in
    let w1 = buf_set_byte(b, 2049, 0) in
    1 + (w + w1) * 0
  ) : (
    let cp = copy_bytes(b, 2048, 1024 + start, blen) in
    let w = buf_set_byte(b, 2048 + blen, 0) in
    blen + (cp + w) * 0
  );

/// Iteration step checking directory entries beyond dot/dotdot.
effect(mmap) fn check_nonempty_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let pos = acc % 1048576 in
  done >= 1 ? acc :
  let dlen = k_get_u32_le(b, 16) in
  pos >= dlen ? (1048576 + pos) :
  let reclen = rd_u16(b, 4096 + pos + 16) in
  reclen <= 0 ? (1048576 + pos) :
  let c0 = buf_byte(b, 4096 + pos + 19) in
  let c1 = buf_byte(b, 4096 + pos + 20) in
  let c2 = buf_byte(b, 4096 + pos + 21) in
  let is_dot = (c0 == 46 && c1 == 0) ? 1 : 0 in
  let is_dotdot = (c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0 in
  (is_dot == 1 || is_dotdot == 1) ? (pos + reclen) : (2097152 + pos);

effect(openat, getdents64, close)
/// Return 1 if target directory contains any non-dot entries.
effect(mmap) fn dir_is_nonempty(b:int) -> int =
  let dfd = sys_openat(0 - 100, b + 1024, 720896, 0) in
  dfd < 0 ? 0 :
  let dlen = sys_getdents64(dfd, b + 4096, 16384) in
  let cl = sys_close(dfd) in
  dlen <= 0 ? (0 + cl * 0) :
  let u0 = k_put_u32_le(b, 16, dlen) in
  let r = iterate(check_nonempty_step, 512 + (u0 + cl) * 0, 0, b) in
  (r / 1048576) == 2 ? 1 : 0;

/// Create parent directory step.
effect(mkdir, write)
fn mkdir_p_step(acc:int, i:int, b:int) -> int =
  i <= 0 ? acc :
  buf_byte(b, 1024 + i) != 47 ? acc :
  let w0 = buf_set_byte(b, 1024 + i, 0) in
  let mr = sys_mkdir(b + 1024, 493 + w0 * 0) in
  let w1 = buf_set_byte(b, 1024 + i, 47 + mr * 0) in
  acc + w1 * 0;

/// Ensure target project directory.
effect(mkdir, write)
fn ensure_target_dir(b:int, tlen:int) -> int =
  let p = iterate(mkdir_p_step, tlen, 0, b) in
  let mr = sys_mkdir(b + 1024, 493 + p * 0) in
  (mr == 0 || mr == (0 - 17)) ? 0 : mr;

/// Write starter main.gs template.
effect(write, close)
fn write_main_gs(fd:int) -> int =
  let w = sys_write(fd, "// Universal pure-GS zero-libc project entrypoint.\n// Demonstrates transitive stdlib import: std/checksum -> std/math.\nimport std/checksum\n\nfn app_main(a:int, b:int) -> int =\n  std_checksum_pair(a, b);\n", 202) in
  let c = sys_close(fd) in
  (w == 202 && c == 0) ? 0 : 1;

/// Write starter build template.
effect(write, close)
fn write_build_sh(fd:int, b:int, nlen:int) -> int =
  let w1 = sys_write(fd, "#!/bin/sh\nset -eu\nDIR=\"$(CDPATH= cd -- \"$(dirname -- \"$0\")\" && pwd)\"\nif [ -n \"${GS_CODE_ROOT:-}\" ]; then\n  ROOT=\"$GS_CODE_ROOT\"\nelif [ -x \"$DIR/../../scripts/pure-gs/gs_build.elf\" ]; then\n  ROOT=\"$(CDPATH= cd -- \"$DIR/../..\" && pwd)\"\nelse\n  printf 'E_GS_CODE_ROOT_UNSET\\n' >&2\n  exit 1\nfi\n\"$ROOT/scripts/pure-gs/gs_build.elf\" \"$DIR/main.gs\" \"$DIR/", 347) in
  let w2 = sys_write(fd, b + 2048, nlen) in
  let w3 = sys_write(fd, ".elf\" --regions 0 --scalars 2 --scalar-result\n", 46) in
  let c = sys_close(fd) in
  (w1 == 347 && w2 == nlen && w3 == 46 && c == 0) ? 0 : 1;

/// Write starter smoke template.
effect(write, close)
fn write_smoke_sh(fd:int, b:int, nlen:int) -> int =
  let w1 = sys_write(fd, "#!/bin/sh\nset -eu\nDIR=\"$(CDPATH= cd -- \"$(dirname -- \"$0\")\" && pwd)\"\nif [ -n \"${GS_CODE_ROOT:-}\" ]; then\n  ROOT=\"$GS_CODE_ROOT\"\nelif [ -x \"$DIR/../../scripts/pure-gs/gs_build.elf\" ]; then\n  ROOT=\"$(CDPATH= cd -- \"$DIR/../..\" && pwd)\"\nelse\n  printf 'E_GS_CODE_ROOT_UNSET\\n' >&2\n  exit 1\nfi\nELF=\"$DIR/", 299) in
  let w2 = sys_write(fd, b + 2048, nlen) in
  let w3 = sys_write(fd, ".elf\"\nif [ ! -x \"$ELF\" ]; then\n  \"$DIR/build.sh\"\nfi\nPACK=\"$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf\"\nOD=\"$ROOT/selfhost-pure-gs/bin/gs_od_read.elf\"\nENV_EXEC=\"$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf\"\nTMP=\"$(mktemp)\"\ntrap 'rm -f \"$TMP\"' EXIT\n{\n  \"$PACK\" u64 42\n  \"$PACK\" u64 7\n} | \"$ENV_EXEC\" \"$ELF\" > \"$TMP\"\nRES=\"$(\"$OD\" i64 < \"$TMP\" | { read -r _first _rest; printf '%s' \"$_first\"; })\"\nEXPECTED=127880\nif [ \"$RES\" != \"$EXPECTED\" ]; then\n  echo \"SMOKE_FAIL: got=$RES expected=$EXPECTED\" >&2\n  exit 1\nfi\necho \"SMOKE_OK: ", 521) in
  let w4 = sys_write(fd, b + 2048, nlen) in
  let w5 = sys_write(fd, ".elf(42, 7) = $RES\"\n", 20) in
  let c = sys_close(fd) in
  (w1 == 299 && w2 == nlen && w3 == 521 && w4 == nlen && w5 == 20 && c == 0) ? 0 : 1;

/// Write starter README template.
effect(write, close)
fn write_readme(fd:int, b:int, nlen:int) -> int =
  let w1 = sys_write(fd, "# ", 2) in
  let w2 = sys_write(fd, b + 2048, nlen) in
  let w3 = sys_write(fd, "\n\nPure-GS zero-libc project scaffolded by `scripts/pure-gs/gs_init.elf`.\n\n- Build: `./build.sh`\n- Smoke test: `./smoke.sh`\n", 123) in
  let c = sys_close(fd) in
  (w1 == 2 && w2 == nlen && w3 == 123 && c == 0) ? 0 : 1;

effect(openat, read, write, close, mkdir, getdents64, exit_group)
/// Execute project initialization flow for CLI arguments.
effect(mmap) fn run_init(ac:int, b:int) -> int =
  let tlen = copy_cstr_to(b, 1024, 1, 512) in
  let wt = buf_set_byte(b, 1024 + tlen, 0) in
  let nlen = ac >= 3 ? copy_cstr_to(b, 2048, 2, 256) : derive_name_from_target(b, tlen + wt * 0) in
  let wn = buf_set_byte(b, 2048 + nlen, 0) in
  (tlen <= 0 || nlen <= 0) ? sys_exit(2 + wn * 0) :
  dir_is_nonempty(b) == 1 ? (
    let e0 = sys_write(2, "GS_INIT_ERROR: target directory is not empty: ", 46) in
    let e1 = sys_write(2, b + 1024, tlen) in
    let e2 = sys_write(2, "\n", 1) in
    sys_exit(1 + (e0 + e1 + e2) * 0)
  ) :
  let mk = ensure_target_dir(b, tlen) in
  mk != 0 ? (
    let e0 = sys_write(2, "GS_INIT_ERROR: cannot create target directory: ", 47) in
    let e1 = sys_write(2, b + 1024, tlen) in
    let e2 = sys_write(2, "\n", 1) in
    sys_exit(1 + (e0 + e1 + e2) * 0)
  ) :
  let dfd = sys_openat(0 - 100, b + 1024, 720896, 0) in
  dfd < 0 ? sys_exit(1) :
  let p_m = k_put_u32_le(b, 20480, 1852399981) + k_put_u32_le(b, 20484, 7563054) in
  let p_b = k_put_u32_le(b, 20512, 1818850658) + k_put_u32_le(b, 20516, 1752378980) + buf_set_byte(b, 20520, 0) in
  let p_s = k_put_u32_le(b, 20544, 1802464627) + k_put_u32_le(b, 20548, 1752378981) + buf_set_byte(b, 20552, 0) in
  let p_r = k_put_u32_le(b, 20576, 1145128274) + k_put_u32_le(b, 20580, 1831748941) + k_put_u32_le(b, 20584, 100) in
  let fd_main = sys_openat(dfd, b + 20480, 655937, 420 + p_m * 0) in
  let fd_bld = sys_openat(dfd, b + 20512, 655937, 493 + p_b * 0) in
  let fd_smk = sys_openat(dfd, b + 20544, 655937, 493 + p_s * 0) in
  let fd_rm = sys_openat(dfd, b + 20576, 655937, 420 + p_r * 0) in
  let cld = sys_close(dfd) in
  (fd_main < 0 || fd_bld < 0 || fd_smk < 0 || fd_rm < 0) ? sys_exit(1 + cld * 0) :
  let r0 = write_main_gs(fd_main) in
  let r1 = write_build_sh(fd_bld, b, nlen) in
  let r2 = write_smoke_sh(fd_smk, b, nlen) in
  let r3 = write_readme(fd_rm, b, nlen) in
  (r0 + r1 + r2 + r3) != 0 ? sys_exit(1) :
  let o0 = sys_write(1, "GS_INIT_OK dir=", 15) in
  let o1 = sys_write(1, b + 1024, tlen) in
  let o2 = sys_write(1, " name=", 6) in
  let o3 = sys_write(1, b + 2048, nlen) in
  let o4 = sys_write(1, "\n", 1) in
  sys_exit((o0 + o1 + o2 + o3 + o4) * 0);

/// Print usage and exit non-zero.
effect(write, exit_group)
fn die_usage(x:int) -> int =
  let u = sys_write(2, "Usage: gs_init.elf <target-dir> [project-name]\n", 47) in
  sys_exit(2 + u * 0);

/// Run project scaffolding CLI.
effect(openat, read, write, close, mkdir, getdents64, mmap, exit_group)
fn main(x:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? die_usage(0) :
  let b = sys_mmap_rw(32768) in
  b <= 0 ? sys_exit(1) :
  run_init(ac, b);
