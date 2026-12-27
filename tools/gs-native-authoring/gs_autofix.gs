import "tools/gs-arena/gs_file_io_common.gs";

import "std/slice.gs"

// Pure-GS zero-libc Authoring Kernel v2 CLI (tools/gs-native-authoring/gs_autofix.elf).
// Replaces tools/gs-native-authoring/gs-autofix.sh with standalone deterministic ELF64 (0 libc, 0 sh).
// Usage:
//   scripts/gs autofix [--json] [--check] [--repair] [--deterministic] [--max-passes N] [--build] [--selftest] [--classify] <file.gs|->

// ---- Basic C-string and buffer helpers ----
/// Return NUL-terminated length capped at 4096 bytes via std/slice.gs.
fn w34_fio_cstrlen(p:int) -> int = p == 0 ? 0 : bslice_cstr_len(p, 4096);

/// Compare two NUL-terminated strings up to 4096 bytes via std/slice.gs.
fn w22_gs_autofix_283134_cstreq(a:int, b:int) -> int = bslice_cstr_eq(a, b, 4096);

/// Execute one iteration step for cpy.
fn cpy_step(i:int, k:int, dst:int, src:int, n:int) -> int =
  i >= n ? i : (let u = w24_fio_wb(dst, i, c_b(src, i)) in i + 1 + (u & 0));

/// Execute one iteration step for gs autofix 283134 ccat.
fn w22_gs_autofix_283134_ccat_step(i:int, k:int, dst:int, off:int, src:int) -> int =
  i < 0 ? i :
  let c = c_b(src, i) in
  let u = w24_fio_wb(dst, off + i, c) in
  c == 0 ? (0 - 1 - i) : i + 1 + (u & 0);
/// Apply autofix transformation for gs autofix 283134 cappend.
fn w22_gs_autofix_283134_cappend(dst:int, off:int, src:int) -> int =
  let r = iterate(w22_gs_autofix_283134_ccat_step, 4096, 0, dst, off, src) in
  r < 0 ? (off + (0 - 1 - r)) : off + r;

/// Compare n bytes at a and b via std/slice.gs.
fn memeq(a:int, b:int, n:int) -> int = n <= 0 ? 1 : (bslice_cmp_n(a, 0, b, 0, n) == 0 ? 1 : 0);

// ---- Unsigned and signed integer formatting ----
/// Apply autofix transformation for gs autofix 283134 fmt u64 rev.
fn w22_gs_autofix_283134_fmt_u64_rev(st:int, k:int, buf:int) -> int =
  let cur = st >> 16 in
  let len = st & 65535 in
  (cur == 0 && len > 0) ? st :
  let d = cur % 10 in
  let u = w24_fio_wb(buf, len, 48 + d) in
  (((cur / 10) << 16) | (len + 1)) + (u & 0);

/// Execute one iteration step for gs autofix 283134 cpy rev.
fn w22_gs_autofix_283134_cpy_rev_step(i:int, k:int, dst:int, tmp:int, len:int) -> int =
  i >= len ? i : (let u = w24_fio_wb(dst, i, c_b(tmp, len - 1 - i)) in i + 1 + (u & 0));

/// Helper function fmt_u64 handling fmt u64.
fn fmt_u64(dst:int, off:int, v:int, tmp:int) -> int =
  v == 0 ? (let u = w24_fio_wb(dst, off, 48) in off + 1 + (u & 0)) :
  let st = iterate(w22_gs_autofix_283134_fmt_u64_rev, 24, (v << 16), tmp) in
  let len = st & 65535 in
  let u = iterate(w22_gs_autofix_283134_cpy_rev_step, len, 0, dst + off, tmp, len) in
  let z = w24_fio_wb(dst, off + len, 0) in
  off + len + ((u + z) & 0);

/// Helper function fmt_i64 handling fmt i64.
fn fmt_i64(dst:int, off:int, v:int, tmp:int) -> int =
  v < 0 ?
    (let u = w24_fio_wb(dst, off, 45) in
     fmt_u64(dst, off + 1 + (u & 0), 0 - v, tmp)) :
    fmt_u64(dst, off, v, tmp);

// ---- I/O helpers ----
effect(fs_rw)

/// Read or parse fio rd all.
fn w34_fio_rd_all(fd:int, buf:int, cap:int) -> int =
  cap <= 0 ? 0 : iterate(rd_all_step, 65536, 0, fd, buf, cap);

/// Format and emit gs autofix 283134 emit i64 to stdout.
fn w22_gs_autofix_283134_emit_i64(fd:int, v:int, sc:int) -> int =
  let n = fmt_i64(sc, 0, v, sc + 64) in w24_fio_wr_all(fd, sc, n);


/// Compare or query files equal.
fn files_equal(p1:int, p2:int, b1:int, b2:int, cap:int) -> int =
  let n1 = w24_fio_read_file(p1, b1, cap) in
  let n2 = w24_fio_read_file(p2, b2, cap) in
  (n1 < 0 || n2 < 0 || n1 != n2) ? 0 : memeq(b1, b2, n1);

/// Apply autofix transformation for gs autofix 283134 wait rc.
fn w22_gs_autofix_283134_wait_rc(stp:int) -> int =
  let w = load_i32(stp) in
  (w & 127) == 0 ? ((w >> 8) & 255) : (128 + (w & 127));

// Spawn child process with optional stdin_path (0=inherit) and stdout_path (0=inherit).
// Empty envp (ev[0] = 0). Returns exit code.
effect(proc, fs_ro, fs_rw, mmap)
/// Helper function spawn_io handling spawn io.
fn spawn_io(bin:int, av:int, ev:int, stp:int, in_path:int, out_path:int) -> int =
  let u = bslice_put_u64_le_ret(ev, 0, 0) in
  let pid = sys_fork() + (u & 0) in
  pid == 0 ? (
    let si = in_path == 0 ? 0 : (
      let fd = sys_openat(0 - 100, in_path, 131072, 0) in
      fd < 0 ? sys_exit(126) : (let d = sys_dup2(fd, 0) in sys_close(fd + (d & 0)))
    ) in
    let so = out_path == 0 ? (si & 0) : (
      let fd = sys_openat(0 - 100, out_path + (si & 0), 131649, 420) in
      fd < 0 ? sys_exit(126) : (let d = sys_dup2(fd, 1) in sys_close(fd + (d & 0)))
    ) in
    let ex = sys_execve(bin + (so & 0), av, ev) in
    sys_exit(127 + (ex & 0))
  ) :
  pid < 0 ? 127 :
  let wt = sys_wait4(pid, stp, 0, 0) in
  wt <= 0 ? 127 : w22_gs_autofix_283134_wait_rc(stp);

// Spawn child with stdout redirected to out_path and stderr to /dev/null
/// Helper function spawn_quiet_err handling spawn quiet err.
fn spawn_quiet_err(bin:int, av:int, ev:int, stp:int, in_path:int, out_path:int, devnull:int) -> int =
  let u = bslice_put_u64_le_ret(ev, 0, 0) in
  let pid = sys_fork() + (u & 0) in
  pid == 0 ? (
    let si = in_path == 0 ? 0 : (
      let fd = sys_openat(0 - 100, in_path, 131072, 0) in
      fd < 0 ? sys_exit(126) : (let d = sys_dup2(fd, 0) in sys_close(fd + (d & 0)))
    ) in
    let so = out_path == 0 ? (si & 0) : (
      let fd = sys_openat(0 - 100, out_path + (si & 0), 131649, 420) in
      fd < 0 ? sys_exit(126) : (let d = sys_dup2(fd, 1) in sys_close(fd + (d & 0)))
    ) in
    let se = (
      let fd = sys_openat(0 - 100, devnull + (so & 0), 131073, 0) in
      fd < 0 ? 0 : (let d = sys_dup2(fd, 2) in sys_close(fd + (d & 0)))
    ) in
    let ex = sys_execve(bin + (se & 0), av, ev) in
    sys_exit(127 + (ex & 0))
  ) :
  pid < 0 ? 127 :
  let wt = sys_wait4(pid, stp, 0, 0) in
  wt <= 0 ? 127 : w22_gs_autofix_283134_wait_rc(stp);

// ---- Path resolution (dirname of argv[0], then dirname(dirname(...))) ----
/// Execute one iteration step for gs autofix 283134 find last slash.
fn w22_gs_autofix_283134_find_last_slash_step(st:int, k:int, p:int) -> int =
  let idx = st >> 16 in
  let best = (st & 65535) - 1 in
  let c = c_b(p, idx) in
  c == 0 ? st :
  let nb = c == 47 ? idx : best in
  ((idx + 1) << 16) | (nb + 1);

/// Apply autofix transformation for gs autofix 283134 dirname of.
fn w22_gs_autofix_283134_dirname_of(dst:int, src:int) -> int =
  let st = iterate(w22_gs_autofix_283134_find_last_slash_step, 4096, 0, src) in
  let best = (st & 65535) - 1 in
  best < 0 ? (let u = w24_fio_wb(dst, 0, 46) in let z = w24_fio_wb(dst, 1, 0) in dst + ((u + z) & 0)) :
  best == 0 ? (let u = w24_fio_wb(dst, 0, 47) in let z = w24_fio_wb(dst, 1, 0) in dst + ((u + z) & 0)) :
  let c = cpy(dst, src, best) in
  let z = w24_fio_wb(dst, best, 0) in
  dst + ((c + z) & 0);

// ---- String table writer helpers ----
/// Apply autofix transformation for gs autofix 283134 ps1.
fn w22_gs_autofix_283134_ps1(s:int, off:int, c0:int) -> int = w24_fio_wb(s, off, c0);
/// Apply autofix transformation for gs autofix 283134 ps4.
fn w22_gs_autofix_283134_ps4(s:int, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  w24_fio_wb(s, off, c0) + w24_fio_wb(s, off + 1, c1) + w24_fio_wb(s, off + 2, c2) + w24_fio_wb(s, off + 3, c3);
/// Apply autofix transformation for gs autofix 283134 ps8.
fn w22_gs_autofix_283134_ps8(s:int, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  w22_gs_autofix_283134_ps4(s, off, c0, c1, c2, c3) + w22_gs_autofix_283134_ps4(s, off + 4, c4, c5, c6, c7);

// Offsets inside string table S (generously spaced, zero overlap)
/// Apply autofix transformation for gs autofix 283134 O nl.
fn w22_gs_autofix_283134_O_nl() -> int = 0;            // "\n"
/// Helper function O_dash handling O dash.
fn O_dash() -> int = 4;          // "-"
/// Apply autofix transformation for gs autofix 283134 O devnull.
fn w22_gs_autofix_283134_O_devnull() -> int = 8;       // "/dev/null"
/// Helper function O_sh handling O sh.
fn O_sh() -> int = 24;           // "/bin/sh"
/// Apply autofix transformation for gs autofix 283134 O tmp pfx.
fn w22_gs_autofix_283134_O_tmp_pfx() -> int = 40;      // "/tmp/gs-af-"
/// Helper function O_tmp_in handling O tmp in.
fn O_tmp_in() -> int = 64;       // ".in.gs"
/// Helper function O_tmp_kin handling O tmp kin.
fn O_tmp_kin() -> int = 80;      // ".k.in"
/// Helper function O_tmp_kout handling O tmp kout.
fn O_tmp_kout() -> int = 96;     // ".k.out"
/// Helper function O_tmp_norm handling O tmp norm.
fn O_tmp_norm() -> int = 112;    // ".norm.gs"
/// Helper function O_tmp_wp handling O tmp wp.
fn O_tmp_wp() -> int = 128;      // ".wp.gs"
/// Helper function O_tmp_out handling O tmp out.
fn O_tmp_out() -> int = 144;     // ".out.gs"

// CLI flags
/// Helper function O_f_json handling O f json.
fn O_f_json() -> int = 160;      // "--json"
/// Run verification check for O f check.
fn O_f_check() -> int = 176;     // "--check"
/// Apply autofix transformation for O f repair.
fn O_f_repair() -> int = 192;    // "--repair"
/// Helper function O_f_det handling O f det.
fn O_f_det() -> int = 208;       // "--deterministic"
/// Helper function O_f_build handling O f build.
fn O_f_build() -> int = 228;     // "--build"
/// Apply autofix transformation for gs autofix 283134 O f self.
fn w22_gs_autofix_283134_O_f_self() -> int = 244;      // "--selftest"
/// Helper function O_f_cls handling O f cls.
fn O_f_cls() -> int = 260;       // "--classify"
/// Helper function O_f_maxp handling O f maxp.
fn O_f_maxp() -> int = 276;      // "--max-passes"
/// Apply autofix transformation for gs autofix 283134 O f h.
fn w22_gs_autofix_283134_O_f_h() -> int = 296;         // "-h"
/// Apply autofix transformation for gs autofix 283134 O f help.
fn w22_gs_autofix_283134_O_f_help() -> int = 304;      // "--help"
/// Apply autofix transformation for O f afix.
fn O_f_afix() -> int = 320;      // "--autofix"
/// Format and emit O f emit to stdout.
fn O_f_emit() -> int = 336;      // "--emit-source"
/// Helper function O_f_ord handling O f ord.
fn O_f_ord() -> int = 356;       // "--ordinal"
/// Apply autofix transformation for gs autofix 283134 O f reg.
fn w22_gs_autofix_283134_O_f_reg() -> int = 372;       // "--regions"
/// Apply autofix transformation for gs autofix 283134 O f scl.
fn w22_gs_autofix_283134_O_f_scl() -> int = 388;       // "--scalars"
/// Helper function O_f_geo handling O f geo.
fn O_f_geo() -> int = 404;       // "--geo"
/// Helper function O_f_geov handling O f geov.
fn O_f_geov() -> int = 416;      // "65536,0,0"
/// Apply autofix transformation for gs autofix 283134 O f scres.
fn w22_gs_autofix_283134_O_f_scres() -> int = 432;     // "--scalar-result"
/// Helper function O_zero handling O zero.
fn O_zero() -> int = 452;        // "0"
/// Helper function O_one handling O one.
fn O_one() -> int = 456;         // "1"

// Messages
/// Helper function O_m_miss_mp handling O m miss mp.
fn O_m_miss_mp() -> int = 464;   // "Missing value for --max-passes\n"
/// Helper function O_m_unk handling O m unk.
fn O_m_unk() -> int = 512;       // "Unknown option: "
/// Helper function O_m_miss handling O m miss.
fn O_m_miss() -> int = 544;      // "Missing "
/// Helper function O_m_misse handling O m misse.
fn O_m_misse() -> int = 560;     // "Missing executable "
/// Helper function O_m_missi handling O m missi.
fn O_m_missi() -> int = 592;     // "Missing input file: "
/// Helper function O_m_ksig handling O m ksig.
fn O_m_ksig() -> int = 624;      // "KERNEL_SIGNAL="

// Relative paths from ROOT
/// Helper function O_p_ksrc handling O p ksrc.
fn O_p_ksrc() -> int = 656;      // "/tools/gs-native-authoring/authoring_kernel.gs"
/// Helper function O_p_kelf handling O p kelf.
fn O_p_kelf() -> int = 720;      // "/tools/gs-native-authoring/gs_authoring_kernel.elf"
/// Helper function O_p_acore handling O p acore.
fn O_p_acore() -> int = 784;     // "/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf"
/// Helper function O_p_wcore handling O p wcore.
fn O_p_wcore() -> int = 880;     // "/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_wp_repair_core.elf"
/// Helper function O_p_bsh handling O p bsh.
fn O_p_bsh() -> int = 976;       // "/selfhost-pure-gs/gates/native-authoring-kernel-v2/build_and_test.sh"
/// Apply autofix transformation for gs autofix 283134 O p comp.
fn w22_gs_autofix_283134_O_p_comp() -> int = 1056;     // "/bootstrap/gs-seed.x86_64.elf"

// Usage string
/// Apply autofix transformation for gs autofix 283134 O usage.
fn w22_gs_autofix_283134_O_usage() -> int = 1120;

/// Helper function init_strs_a handling init strs a.
fn init_strs_a(s:int) -> int =
  w22_gs_autofix_283134_ps1(s, w22_gs_autofix_283134_O_nl(), 10) +
  w22_gs_autofix_283134_ps1(s, O_dash(), 45) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_devnull(), 47, 100, 101, 118, 47, 110, 117, 108) + w22_gs_autofix_283134_ps1(s, w22_gs_autofix_283134_O_devnull() + 8, 108) +
  w22_gs_autofix_283134_ps8(s, O_sh(), 47, 98, 105, 110, 47, 115, 104, 0) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_tmp_pfx(), 47, 116, 109, 112, 47, 103, 115, 45) + w22_gs_autofix_283134_ps4(s, w22_gs_autofix_283134_O_tmp_pfx() + 8, 97, 102, 45, 0) +
  w22_gs_autofix_283134_ps4(s, O_tmp_in(), 46, 105, 110, 46) + w22_gs_autofix_283134_ps4(s, O_tmp_in() + 4, 103, 115, 0, 0) +
  w22_gs_autofix_283134_ps4(s, O_tmp_kin(), 46, 107, 46, 105) + w22_gs_autofix_283134_ps1(s, O_tmp_kin() + 4, 110) +
  w22_gs_autofix_283134_ps4(s, O_tmp_kout(), 46, 107, 46, 111) + w22_gs_autofix_283134_ps4(s, O_tmp_kout() + 4, 117, 116, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_tmp_norm(), 46, 110, 111, 114, 109, 46, 103, 115) +
  w22_gs_autofix_283134_ps4(s, O_tmp_wp(), 46, 119, 112, 46) + w22_gs_autofix_283134_ps4(s, O_tmp_wp() + 4, 103, 115, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_tmp_out(), 46, 111, 117, 116, 46, 103, 115, 0);

/// Helper function init_strs_b handling init strs b.
fn init_strs_b(s:int) -> int =
  w22_gs_autofix_283134_ps8(s, O_f_json(), 45, 45, 106, 115, 111, 110, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_check(), 45, 45, 99, 104, 101, 99, 107, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_repair(), 45, 45, 114, 101, 112, 97, 105, 114) +
  w22_gs_autofix_283134_ps8(s, O_f_det(), 45, 45, 100, 101, 116, 101, 114, 109) +
  w22_gs_autofix_283134_ps8(s, O_f_det() + 8, 105, 110, 105, 115, 116, 105, 99, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_build(), 45, 45, 98, 117, 105, 108, 100, 0) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_f_self(), 45, 45, 115, 101, 108, 102, 116, 101) + w22_gs_autofix_283134_ps4(s, w22_gs_autofix_283134_O_f_self() + 8, 115, 116, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_cls(), 45, 45, 99, 108, 97, 115, 115, 105) + w22_gs_autofix_283134_ps4(s, O_f_cls() + 8, 102, 121, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_maxp(), 45, 45, 109, 97, 120, 45, 112, 97) + w22_gs_autofix_283134_ps4(s, O_f_maxp() + 8, 115, 115, 101, 115) +
  w22_gs_autofix_283134_ps4(s, w22_gs_autofix_283134_O_f_h(), 45, 104, 0, 0) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_f_help(), 45, 45, 104, 101, 108, 112, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_afix(), 45, 45, 97, 117, 116, 111, 102, 105) + w22_gs_autofix_283134_ps4(s, O_f_afix() + 8, 120, 0, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_emit(), 45, 45, 101, 109, 105, 116, 45, 115) + w22_gs_autofix_283134_ps8(s, O_f_emit() + 8, 111, 117, 114, 99, 101, 0, 0, 0);

/// Helper function init_strs_c handling init strs c.
fn init_strs_c(s:int) -> int =
  w22_gs_autofix_283134_ps8(s, O_f_ord(), 45, 45, 111, 114, 100, 105, 110, 97) + w22_gs_autofix_283134_ps4(s, O_f_ord() + 8, 108, 0, 0, 0) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_f_reg(), 45, 45, 114, 101, 103, 105, 111, 110) + w22_gs_autofix_283134_ps4(s, w22_gs_autofix_283134_O_f_reg() + 8, 115, 0, 0, 0) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_f_scl(), 45, 45, 115, 99, 97, 108, 97, 114) + w22_gs_autofix_283134_ps4(s, w22_gs_autofix_283134_O_f_scl() + 8, 115, 0, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_geo(), 45, 45, 103, 101, 111, 0, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_geov(), 54, 53, 53, 51, 54, 44, 48, 44) + w22_gs_autofix_283134_ps4(s, O_f_geov() + 8, 48, 0, 0, 0) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_f_scres(), 45, 45, 115, 99, 97, 108, 97, 114) + w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_f_scres() + 8, 45, 114, 101, 115, 117, 108, 116, 0) +
  w22_gs_autofix_283134_ps1(s, O_zero(), 48) +
  w22_gs_autofix_283134_ps1(s, O_one(), 49);

/// Helper function init_strs_d handling init strs d.
fn init_strs_d(s:int) -> int =
  // "Missing value for --max-passes\n"
  w22_gs_autofix_283134_ps8(s, O_m_miss_mp(), 77, 105, 115, 115, 105, 110, 103, 32) +
  w22_gs_autofix_283134_ps8(s, O_m_miss_mp() + 8, 118, 97, 108, 117, 101, 32, 102, 111) +
  w22_gs_autofix_283134_ps8(s, O_m_miss_mp() + 16, 114, 32, 45, 45, 109, 97, 120, 45) +
  w22_gs_autofix_283134_ps8(s, O_m_miss_mp() + 24, 112, 97, 115, 115, 101, 115, 10, 0) +
  // "Unknown option: "
  w22_gs_autofix_283134_ps8(s, O_m_unk(), 85, 110, 107, 110, 111, 119, 110, 32) +
  w22_gs_autofix_283134_ps8(s, O_m_unk() + 8, 111, 112, 116, 105, 111, 110, 58, 32) +
  // "Missing "
  w22_gs_autofix_283134_ps8(s, O_m_miss(), 77, 105, 115, 115, 105, 110, 103, 32) +
  // "Missing executable "
  w22_gs_autofix_283134_ps8(s, O_m_misse(), 77, 105, 115, 115, 105, 110, 103, 32) +
  w22_gs_autofix_283134_ps8(s, O_m_misse() + 8, 101, 120, 101, 99, 117, 116, 97, 98) +
  w22_gs_autofix_283134_ps4(s, O_m_misse() + 16, 108, 101, 32, 0) +
  // "Missing input file: "
  w22_gs_autofix_283134_ps8(s, O_m_missi(), 77, 105, 115, 115, 105, 110, 103, 32) +
  w22_gs_autofix_283134_ps8(s, O_m_missi() + 8, 105, 110, 112, 117, 116, 32, 102, 105) +
  w22_gs_autofix_283134_ps4(s, O_m_missi() + 16, 108, 101, 58, 32) +
  // "KERNEL_SIGNAL="
  w22_gs_autofix_283134_ps8(s, O_m_ksig(), 75, 69, 82, 78, 69, 76, 95, 83) +
  w22_gs_autofix_283134_ps8(s, O_m_ksig() + 8, 73, 71, 78, 65, 76, 61, 0, 0);

/// Helper function init_strs_e handling init strs e.
fn init_strs_e(s:int) -> int =
  // "/tools/gs-native-authoring/authoring_kernel.gs" (46)
  w22_gs_autofix_283134_ps8(s, O_p_ksrc(), 47, 116, 111, 111, 108, 115, 47, 103) +
  w22_gs_autofix_283134_ps8(s, O_p_ksrc() + 8, 115, 45, 110, 97, 116, 105, 118, 101) +
  w22_gs_autofix_283134_ps8(s, O_p_ksrc() + 16, 45, 97, 117, 116, 104, 111, 114, 105) +
  w22_gs_autofix_283134_ps8(s, O_p_ksrc() + 24, 110, 103, 47, 97, 117, 116, 104, 111) +
  w22_gs_autofix_283134_ps8(s, O_p_ksrc() + 32, 114, 105, 110, 103, 95, 107, 101, 114) +
  w22_gs_autofix_283134_ps8(s, O_p_ksrc() + 40, 110, 101, 108, 46, 103, 115, 0, 0) +
  // "/tools/gs-native-authoring/gs_authoring_kernel.elf" (50)
  w22_gs_autofix_283134_ps8(s, O_p_kelf(), 47, 116, 111, 111, 108, 115, 47, 103) +
  w22_gs_autofix_283134_ps8(s, O_p_kelf() + 8, 115, 45, 110, 97, 116, 105, 118, 101) +
  w22_gs_autofix_283134_ps8(s, O_p_kelf() + 16, 45, 97, 117, 116, 104, 111, 114, 105) +
  w22_gs_autofix_283134_ps8(s, O_p_kelf() + 24, 110, 103, 47, 103, 115, 95, 97, 117) +
  w22_gs_autofix_283134_ps8(s, O_p_kelf() + 32, 116, 104, 111, 114, 105, 110, 103, 95) +
  w22_gs_autofix_283134_ps8(s, O_p_kelf() + 40, 107, 101, 114, 110, 101, 108, 46, 101) +
  w22_gs_autofix_283134_ps4(s, O_p_kelf() + 48, 108, 102, 0, 0);

/// Helper function init_strs_f handling init strs f.
fn init_strs_f(s:int) -> int =
  // "/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf" (79)
  w22_gs_autofix_283134_ps8(s, O_p_acore(), 47, 115, 101, 108, 102, 104, 111, 115) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 8, 116, 45, 112, 117, 114, 101, 45, 103) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 16, 115, 47, 103, 97, 116, 101, 115, 47) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 24, 110, 97, 116, 105, 118, 101, 45, 97) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 32, 117, 116, 104, 111, 114, 105, 110, 103) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 40, 45, 107, 101, 114, 110, 101, 108, 45) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 48, 118, 50, 47, 103, 115, 95, 110, 97) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 56, 116, 105, 118, 101, 95, 97, 117, 116) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 64, 104, 111, 114, 105, 110, 103, 95, 99) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 72, 111, 114, 101, 46, 101, 108, 102, 0);

/// Helper function init_strs_g handling init strs g.
fn init_strs_g(s:int) -> int =
  // "/selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_wp_repair_core.elf" (79)
  w22_gs_autofix_283134_ps8(s, O_p_wcore(), 47, 115, 101, 108, 102, 104, 111, 115) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 8, 116, 45, 112, 117, 114, 101, 45, 103) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 16, 115, 47, 103, 97, 116, 101, 115, 47) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 24, 110, 97, 116, 105, 118, 101, 45, 97) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 32, 117, 116, 104, 111, 114, 105, 110, 103) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 40, 45, 107, 101, 114, 110, 101, 108, 45) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 48, 118, 50, 47, 103, 115, 95, 110, 97) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 56, 116, 105, 118, 101, 95, 119, 112, 95) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 64, 114, 101, 112, 97, 105, 114, 95, 99) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 72, 111, 114, 101, 46, 101, 108, 102, 0);

/// Helper function init_strs_h handling init strs h.
fn init_strs_h(s:int) -> int =
  // "/selfhost-pure-gs/gates/native-authoring-kernel-v2/build_and_test.sh" (68)
  w22_gs_autofix_283134_ps8(s, O_p_bsh(), 47, 115, 101, 108, 102, 104, 111, 115) +
  w22_gs_autofix_283134_ps8(s, O_p_bsh() + 8, 116, 45, 112, 117, 114, 101, 45, 103) +
  w22_gs_autofix_283134_ps8(s, O_p_bsh() + 16, 115, 47, 103, 97, 116, 101, 115, 47) +
  w22_gs_autofix_283134_ps8(s, O_p_bsh() + 24, 110, 97, 116, 105, 118, 101, 45, 97) +
  w22_gs_autofix_283134_ps8(s, O_p_bsh() + 32, 117, 116, 104, 111, 114, 105, 110, 103) +
  w22_gs_autofix_283134_ps8(s, O_p_bsh() + 40, 45, 107, 101, 114, 110, 101, 108, 45) +
  w22_gs_autofix_283134_ps8(s, O_p_bsh() + 48, 118, 50, 47, 98, 117, 105, 108, 100) +
  w22_gs_autofix_283134_ps8(s, O_p_bsh() + 56, 95, 97, 110, 100, 95, 116, 101, 115) +
  w22_gs_autofix_283134_ps8(s, O_p_bsh() + 64, 116, 46, 115, 104, 0, 0, 0, 0) +
  // "/bootstrap/gs-seed.x86_64.elf" (29)
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_p_comp(), 47, 98, 111, 111, 116, 115, 116, 114) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_p_comp() + 8, 97, 112, 47, 103, 115, 45, 115, 101) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_p_comp() + 16, 101, 100, 46, 120, 56, 54, 95, 54) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_p_comp() + 24, 52, 46, 101, 108, 102, 0, 0, 0);

// Usage string matches gs-autofix.sh lines 57-68 verbatim
/// Helper function init_usage_1 handling init usage 1.
fn init_usage_1(u:int) -> int =
  // "Usage: scripts/gs autofix [--json] [--check] [--repair] [--deterministic] [--max-passes N] [--build] [--selftest] [--classify] <file.gs|->\n\n"
  w22_gs_autofix_283134_ps8(u, 0, 85, 115, 97, 103, 101, 58, 32, 115) +
  w22_gs_autofix_283134_ps8(u, 8, 99, 114, 105, 112, 116, 115, 47, 103) +
  w22_gs_autofix_283134_ps8(u, 16, 115, 32, 97, 117, 116, 111, 102, 105) +
  w22_gs_autofix_283134_ps8(u, 24, 120, 32, 91, 45, 45, 106, 115, 111) +
  w22_gs_autofix_283134_ps8(u, 32, 110, 93, 32, 91, 45, 45, 99, 104) +
  w22_gs_autofix_283134_ps8(u, 40, 101, 99, 107, 93, 32, 91, 45, 45) +
  w22_gs_autofix_283134_ps8(u, 48, 114, 101, 112, 97, 105, 114, 93, 32) +
  w22_gs_autofix_283134_ps8(u, 56, 91, 45, 45, 100, 101, 116, 101, 114) +
  w22_gs_autofix_283134_ps8(u, 64, 109, 105, 110, 105, 115, 116, 105, 99) +
  w22_gs_autofix_283134_ps8(u, 72, 93, 32, 91, 45, 45, 109, 97, 120) +
  w22_gs_autofix_283134_ps8(u, 80, 45, 112, 97, 115, 115, 101, 115, 32) +
  w22_gs_autofix_283134_ps8(u, 88, 78, 93, 32, 91, 45, 45, 98, 117) +
  w22_gs_autofix_283134_ps8(u, 96, 105, 108, 100, 93, 32, 91, 45, 45) +
  w22_gs_autofix_283134_ps8(u, 104, 115, 101, 108, 102, 116, 101, 115, 116) +
  w22_gs_autofix_283134_ps8(u, 112, 93, 32, 91, 45, 45, 99, 108, 97) +
  w22_gs_autofix_283134_ps8(u, 120, 115, 115, 105, 102, 121, 93, 32, 60) +
  w22_gs_autofix_283134_ps8(u, 128, 102, 105, 108, 101, 46, 103, 115, 124) +
  w22_gs_autofix_283134_ps4(u, 136, 45, 62, 10, 10);

/// Helper function init_usage_2 handling init usage 2.
fn init_usage_2(u:int) -> int =
  // "Thin pure-POSIX launcher for the zero-libc Authoring Kernel v2 ELF64 subsystem.\n" (80)
  w22_gs_autofix_283134_ps8(u, 140, 84, 104, 105, 110, 32, 112, 117, 114) +
  w22_gs_autofix_283134_ps8(u, 148, 101, 45, 80, 79, 83, 73, 88, 32) +
  w22_gs_autofix_283134_ps8(u, 156, 108, 97, 117, 110, 99, 104, 101, 114) +
  w22_gs_autofix_283134_ps8(u, 164, 32, 102, 111, 114, 32, 116, 104, 101) +
  w22_gs_autofix_283134_ps8(u, 172, 32, 122, 101, 114, 111, 45, 108, 105) +
  w22_gs_autofix_283134_ps8(u, 180, 98, 99, 32, 65, 117, 116, 104, 111) +
  w22_gs_autofix_283134_ps8(u, 188, 114, 105, 110, 103, 32, 75, 101, 114) +
  w22_gs_autofix_283134_ps8(u, 196, 110, 101, 108, 32, 118, 50, 32, 69) +
  w22_gs_autofix_283134_ps8(u, 204, 76, 70, 54, 52, 32, 115, 117, 98) +
  w22_gs_autofix_283134_ps8(u, 212, 115, 121, 115, 116, 101, 109, 46, 10);

/// Helper function init_usage_3 handling init usage 3.
fn init_usage_3(u:int) -> int =
  // "  --json          Emit strict schema-validated JSON from the zero-libc ELF64 kernel\n" (84)
  w22_gs_autofix_283134_ps8(u, 220, 32, 32, 45, 45, 106, 115, 111, 110) +
  w22_gs_autofix_283134_ps8(u, 228, 32, 32, 32, 32, 32, 32, 32, 32) +
  w22_gs_autofix_283134_ps8(u, 236, 32, 32, 69, 109, 105, 116, 32, 115) +
  w22_gs_autofix_283134_ps8(u, 244, 116, 114, 105, 99, 116, 32, 115, 99) +
  w22_gs_autofix_283134_ps8(u, 252, 104, 101, 109, 97, 45, 118, 97, 108) +
  w22_gs_autofix_283134_ps8(u, 260, 105, 100, 97, 116, 101, 100, 32, 74) +
  w22_gs_autofix_283134_ps8(u, 268, 83, 79, 78, 32, 102, 114, 111, 109) +
  w22_gs_autofix_283134_ps8(u, 276, 32, 116, 104, 101, 32, 122, 101, 114) +
  w22_gs_autofix_283134_ps8(u, 284, 111, 45, 108, 105, 98, 99, 32, 69) +
  w22_gs_autofix_283134_ps8(u, 292, 76, 70, 54, 52, 32, 107, 101, 114) +
  w22_gs_autofix_283134_ps4(u, 300, 110, 101, 108, 10);

/// Helper function init_usage_4 handling init usage 4.
fn init_usage_4(u:int) -> int =
  // "  --check         Exit 1 if normalization changes input or residual errors remain\n" (82)
  w22_gs_autofix_283134_ps8(u, 304, 32, 32, 45, 45, 99, 104, 101, 99) +
  w22_gs_autofix_283134_ps8(u, 312, 107, 32, 32, 32, 32, 32, 32, 32) +
  w22_gs_autofix_283134_ps8(u, 320, 32, 32, 69, 120, 105, 116, 32, 49) +
  w22_gs_autofix_283134_ps8(u, 328, 32, 105, 102, 32, 110, 111, 114, 109) +
  w22_gs_autofix_283134_ps8(u, 336, 97, 108, 105, 122, 97, 116, 105, 111) +
  w22_gs_autofix_283134_ps8(u, 344, 110, 32, 99, 104, 97, 110, 103, 101) +
  w22_gs_autofix_283134_ps8(u, 352, 115, 32, 105, 110, 112, 117, 116, 32) +
  w22_gs_autofix_283134_ps8(u, 360, 111, 114, 32, 114, 101, 115, 105, 100) +
  w22_gs_autofix_283134_ps8(u, 368, 117, 97, 108, 32, 101, 114, 114, 111) +
  w22_gs_autofix_283134_ps8(u, 376, 114, 115, 32, 114, 101, 109, 97, 105) +
  w22_gs_autofix_283134_ps4(u, 384, 110, 10, 0, 0);

/// Helper function init_usage_5 handling init usage 5.
fn init_usage_5(u:int) -> int =
  // "  --repair        Run WP precondition synthesis (gs_native_wp_repair_core.elf) after autofix\n" (93)
  w22_gs_autofix_283134_ps8(u, 386, 32, 32, 45, 45, 114, 101, 112, 97) +
  w22_gs_autofix_283134_ps8(u, 394, 105, 114, 32, 32, 32, 32, 32, 32) +
  w22_gs_autofix_283134_ps8(u, 402, 32, 32, 82, 117, 110, 32, 87, 80) +
  w22_gs_autofix_283134_ps8(u, 410, 32, 112, 114, 101, 99, 111, 110, 100) +
  w22_gs_autofix_283134_ps8(u, 418, 105, 116, 105, 111, 110, 32, 115, 121) +
  w22_gs_autofix_283134_ps8(u, 426, 110, 116, 104, 101, 115, 105, 115, 32) +
  w22_gs_autofix_283134_ps8(u, 434, 40, 103, 115, 95, 110, 97, 116, 105) +
  w22_gs_autofix_283134_ps8(u, 442, 118, 101, 95, 119, 112, 95, 114, 101) +
  w22_gs_autofix_283134_ps8(u, 450, 112, 97, 105, 114, 95, 99, 111, 114) +
  w22_gs_autofix_283134_ps8(u, 458, 101, 46, 101, 108, 102, 41, 32, 97) +
  w22_gs_autofix_283134_ps8(u, 466, 102, 116, 101, 114, 32, 97, 117, 116) +
  w22_gs_autofix_283134_ps8(u, 474, 111, 102, 105, 120, 10, 0, 0, 0);

/// Helper function init_usage_6 handling init usage 6.
fn init_usage_6(u:int) -> int =
  // "  --deterministic Zero elapsedUs for reproducible JSON output\n" (62)
  w22_gs_autofix_283134_ps8(u, 479, 32, 32, 45, 45, 100, 101, 116, 101) +
  w22_gs_autofix_283134_ps8(u, 487, 114, 109, 105, 110, 105, 115, 116, 105) +
  w22_gs_autofix_283134_ps8(u, 495, 99, 32, 90, 101, 114, 111, 32, 101) +
  w22_gs_autofix_283134_ps8(u, 503, 108, 97, 112, 115, 101, 100, 85, 115) +
  w22_gs_autofix_283134_ps8(u, 511, 32, 102, 111, 114, 32, 114, 101, 112) +
  w22_gs_autofix_283134_ps8(u, 519, 114, 111, 100, 117, 99, 105, 98, 108) +
  w22_gs_autofix_283134_ps8(u, 527, 101, 32, 74, 83, 79, 78, 32, 111) +
  w22_gs_autofix_283134_ps8(u, 535, 117, 116, 112, 117, 116, 10, 0, 0);

/// Helper function init_usage_7 handling init usage 7.
fn init_usage_7(u:int) -> int =
  // "  --max-passes N  Limit kernel autofix iterations (default: 40)\n" (64)
  w22_gs_autofix_283134_ps8(u, 541, 32, 32, 45, 45, 109, 97, 120, 45) +
  w22_gs_autofix_283134_ps8(u, 549, 112, 97, 115, 115, 101, 115, 32, 78) +
  w22_gs_autofix_283134_ps8(u, 557, 32, 32, 76, 105, 109, 105, 116, 32) +
  w22_gs_autofix_283134_ps8(u, 565, 107, 101, 114, 110, 101, 108, 32, 97) +
  w22_gs_autofix_283134_ps8(u, 573, 117, 116, 111, 102, 105, 120, 32, 105) +
  w22_gs_autofix_283134_ps8(u, 581, 116, 101, 114, 97, 116, 105, 111, 110) +
  w22_gs_autofix_283134_ps8(u, 589, 115, 32, 40, 100, 101, 102, 97, 117) +
  w22_gs_autofix_283134_ps8(u, 597, 108, 116, 58, 32, 52, 48, 41, 10);

/// Helper function init_usage_8 handling init usage 8.
fn init_usage_8(u:int) -> int =
  // "  --build         Rebuild pure-GS classifier and zero-libc authoring/WP ELF64 kernels\n" (86)
  w22_gs_autofix_283134_ps8(u, 605, 32, 32, 45, 45, 98, 117, 105, 108) +
  w22_gs_autofix_283134_ps8(u, 613, 100, 32, 32, 32, 32, 32, 32, 32) +
  w22_gs_autofix_283134_ps8(u, 621, 32, 32, 82, 101, 98, 117, 105, 108) +
  w22_gs_autofix_283134_ps8(u, 629, 100, 32, 112, 117, 114, 101, 45, 71) +
  w22_gs_autofix_283134_ps8(u, 637, 83, 32, 99, 108, 97, 115, 115, 105) +
  w22_gs_autofix_283134_ps8(u, 645, 102, 105, 101, 114, 32, 97, 110, 100) +
  w22_gs_autofix_283134_ps8(u, 653, 32, 122, 101, 114, 111, 45, 108, 105) +
  w22_gs_autofix_283134_ps8(u, 661, 98, 99, 32, 97, 117, 116, 104, 111) +
  w22_gs_autofix_283134_ps8(u, 669, 114, 105, 110, 103, 47, 87, 80, 32) +
  w22_gs_autofix_283134_ps8(u, 677, 69, 76, 70, 54, 52, 32, 107, 101) +
  w22_gs_autofix_283134_ps8(u, 685, 114, 110, 101, 108, 115, 10, 0, 0);

/// Helper function init_usage_9 handling init usage 9.
fn init_usage_9(u:int) -> int =
  // "  --selftest      Run built-in selftests on both zero-libc ELF64 kernels\n" (73)
  w22_gs_autofix_283134_ps8(u, 691, 32, 32, 45, 45, 115, 101, 108, 102) +
  w22_gs_autofix_283134_ps8(u, 699, 116, 101, 115, 116, 32, 32, 32, 32) +
  w22_gs_autofix_283134_ps8(u, 707, 32, 32, 82, 117, 110, 32, 98, 117) +
  w22_gs_autofix_283134_ps8(u, 715, 105, 108, 116, 45, 105, 110, 32, 115) +
  w22_gs_autofix_283134_ps8(u, 723, 101, 108, 102, 116, 101, 115, 116, 115) +
  w22_gs_autofix_283134_ps8(u, 731, 32, 111, 110, 32, 98, 111, 116, 104) +
  w22_gs_autofix_283134_ps8(u, 739, 32, 122, 101, 114, 111, 45, 108, 105) +
  w22_gs_autofix_283134_ps8(u, 747, 98, 99, 32, 69, 76, 70, 54, 52) +
  w22_gs_autofix_283134_ps8(u, 755, 32, 107, 101, 114, 110, 101, 108, 115) +
  w22_gs_autofix_283134_ps1(u, 763, 10) +
  // "  --classify      Print pure-GS gs_authoring_kernel.elf bitmask signal for input\n" (81)
  w22_gs_autofix_283134_ps8(u, 764, 32, 32, 45, 45, 99, 108, 97, 115) +
  w22_gs_autofix_283134_ps8(u, 772, 115, 105, 102, 121, 32, 32, 32, 32) +
  w22_gs_autofix_283134_ps8(u, 780, 32, 32, 80, 114, 105, 110, 116, 32) +
  w22_gs_autofix_283134_ps8(u, 788, 112, 117, 114, 101, 45, 71, 83, 32) +
  w22_gs_autofix_283134_ps8(u, 796, 103, 115, 95, 97, 117, 116, 104, 111) +
  w22_gs_autofix_283134_ps8(u, 804, 114, 105, 110, 103, 95, 107, 101, 114) +
  w22_gs_autofix_283134_ps8(u, 812, 110, 101, 108, 46, 101, 108, 102, 32) +
  w22_gs_autofix_283134_ps8(u, 820, 98, 105, 116, 109, 97, 115, 107, 32) +
  w22_gs_autofix_283134_ps8(u, 828, 115, 105, 103, 110, 97, 108, 32, 102) +
  w22_gs_autofix_283134_ps8(u, 836, 111, 114, 32, 105, 110, 112, 117, 116) +
  w22_gs_autofix_283134_ps4(u, 844, 10, 0, 0, 0);

/// Apply autofix transformation for gs autofix 283134 init strs.
fn w22_gs_autofix_283134_init_strs(s:int) -> int =
  init_strs_a(s) + init_strs_b(s) + init_strs_c(s) + init_strs_d(s) +
  init_strs_e(s) + init_strs_f(s) + init_strs_g(s) + init_strs_h(s) +
  init_usage_1(s + w22_gs_autofix_283134_O_usage()) + init_usage_2(s + w22_gs_autofix_283134_O_usage()) + init_usage_3(s + w22_gs_autofix_283134_O_usage()) +
  init_usage_4(s + w22_gs_autofix_283134_O_usage()) + init_usage_5(s + w22_gs_autofix_283134_O_usage()) + init_usage_6(s + w22_gs_autofix_283134_O_usage()) +
  init_usage_7(s + w22_gs_autofix_283134_O_usage()) + init_usage_8(s + w22_gs_autofix_283134_O_usage()) + init_usage_9(s + w22_gs_autofix_283134_O_usage());

// ---- Arg parsing state inside ctx ----
// ctx layout (offsets):
//   0:  s (string table base)
//   8:  sc (scratch 1024 B)
//   16: stp (wait4 status 16 B)
//   24: av (argv ptrs 256 B)
//   32: ev (envp ptrs 64 B)
//   40: root (path buffer 1024 B)
//   48: ksrc (1024 B)
//   56: kelf (1024 B)
//   64: acore (1024 B)
//   72: wcore (1024 B)
//   80: bsh (1024 B)
//   88: comp (1024 B)
//   96: p_in (256 B)
//   104: p_kin (256 B)
//   112: p_kout (256 B)
//   120: p_norm (256 B)
//   128: p_wp (256 B)
//   136: p_out (256 B)
//   144: buf_in (1 MiB)
//   152: buf_cmp (1 MiB)
//   160: buf_k (300 KiB for u64 + 65536 * i32le)
// Flags/values:
//   200: json_mode
//   208: check_mode
//   216: repair_mode
//   224: det_mode
//   232: build_mode
//   240: selftest_mode
//   248: classify_mode
//   256: max_passes_ptr (0 if unset)
//   264: target_ptr (0 if unset)
//   272: parse_err (0=ok, 1=help, 2=err)
//   280: skip_next (used for --max-passes value)

/// Execute one iteration step for gs autofix 283134 parse.
fn w22_gs_autofix_283134_parse_step(i:int, k:int, ctx:int, argc:int) -> int =
  let err = bslice_get_u64_le(ctx, 272) in
  (err != 0 || i >= argc) ? i :
  let s = bslice_get_u64_le(ctx, 0) in
  let skip = bslice_get_u64_le(ctx, 280) in
  skip != 0 ? (let u = bslice_put_u64_le_ret(ctx, 280, 0) in i + 1 + (u & 0)) :
  let a = cli_argv_ptr(i) in
  w22_gs_autofix_283134_cstreq(a, s + O_f_json()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 200, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + O_f_check()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 208, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + O_f_repair()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 216, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + O_f_det()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 224, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + O_f_build()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 232, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + w22_gs_autofix_283134_O_f_self()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 240, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + O_f_cls()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 248, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + O_f_maxp()) == 1 ? (
    (i + 1 >= argc) ? (
      let e = emit_c(2, s + O_m_miss_mp()) in
      let u = bslice_put_u64_le_ret(ctx, 272, 2) in
      i + 1 + ((e + u) & 0)
    ) : (
      let u1 = bslice_put_u64_le_ret(ctx, 256, cli_argv_ptr(i + 1)) in
      let u2 = bslice_put_u64_le_ret(ctx, 280, 1) in
      i + 1 + ((u1 + u2) & 0)
    )
  ) :
  (w22_gs_autofix_283134_cstreq(a, s + w22_gs_autofix_283134_O_f_h()) == 1 || w22_gs_autofix_283134_cstreq(a, s + w22_gs_autofix_283134_O_f_help()) == 1) ? (
    let e = emit_c(1, s + w22_gs_autofix_283134_O_usage()) in
    let u = bslice_put_u64_le_ret(ctx, 272, 1) in
    i + 1 + ((e + u) & 0)
  ) :
  w22_gs_autofix_283134_cstreq(a, s + O_dash()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 264, a) in i + 1 + (u & 0)) :
  c_b(a, 0) == 45 ? (
    let e1 = emit_c(2, s + O_m_unk()) in
    let e2 = emit_c(2, a) in
    let e3 = emit_c(2, s + w22_gs_autofix_283134_O_nl()) in
    let u = bslice_put_u64_le_ret(ctx, 272, 2) in
    i + 1 + ((e1 + e2 + e3 + u) & 0)
  ) :
  (let u = bslice_put_u64_le_ret(ctx, 264, a) in i + 1 + (u & 0));

// Helper to append base + rel into dst
/// Apply autofix transformation for gs autofix 283134 join path.
fn w22_gs_autofix_283134_join_path(dst:int, base:int, rel:int) -> int =
  let n1 = w22_gs_autofix_283134_cappend(dst, 0, base) in
  w22_gs_autofix_283134_cappend(dst, n1, rel);

// Helper to build /tmp/gs-af-<pid><suffix> into dst
/// Helper function make_tmp handling make tmp.
fn make_tmp(dst:int, s:int, pid:int, sc:int, suffix:int) -> int =
  let n1 = w22_gs_autofix_283134_cappend(dst, 0, s + w22_gs_autofix_283134_O_tmp_pfx()) in
  let n2 = fmt_u64(dst, n1, pid, sc) in
  w22_gs_autofix_283134_cappend(dst, n2, suffix);

// Helper to build argv for auth_core: --autofix [--deterministic] [--max-passes N] [--json] <in_file>
/// Helper function build_auth_av handling build auth av.
fn build_auth_av(av:int, ctx:int, add_json:int, in_file:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let acore = bslice_get_u64_le(ctx, 64) in
  let det = bslice_get_u64_le(ctx, 224) in
  let mp = bslice_get_u64_le(ctx, 256) in
  let u0 = bslice_put_u64_le_ret(av, 0, acore) + bslice_put_u64_le_ret(av, 8, s + O_f_afix()) in
  let idx1 = 2 + (u0 & 0) in
  let idx2 = det == 1 ? (let u = bslice_put_u64_le_ret(av, idx1 * 8, s + O_f_det()) in idx1 + 1 + (u & 0)) : idx1 in
  let idx3 = mp != 0 ? (
    let u = bslice_put_u64_le_ret(av, idx2 * 8, s + O_f_maxp()) + bslice_put_u64_le_ret(av, (idx2 + 1) * 8, mp) in
    idx2 + 2 + (u & 0)
  ) : idx2 in
  let idx4 = add_json == 1 ? (let u = bslice_put_u64_le_ret(av, idx3 * 8, s + O_f_json()) in idx3 + 1 + (u & 0)) : idx3 in
  let uf = bslice_put_u64_le_ret(av, idx4 * 8, in_file) + bslice_put_u64_le_ret(av, (idx4 + 1) * 8, 0) in
  idx4 + (uf & 0);

// Pack bytes into u64 len + i32le per byte
/// Execute one iteration step for pack k.
fn pack_k_step(i:int, k:int, dst:int, src:int, len:int) -> int =
  i >= len ? i : (let u = bslice_put_u32_le_ret(dst, 8 + i * 4, c_b(src, i)) in i + 1 + (u & 0));

/// Helper function run_cleanup handling run cleanup.
fn run_cleanup(ctx:int) -> int =
  let u1 = sys_unlinkat(0 - 100, bslice_get_u64_le(ctx, 96), 0) in
  let u2 = sys_unlinkat(0 - 100, bslice_get_u64_le(ctx, 104), 0) in
  let u3 = sys_unlinkat(0 - 100, bslice_get_u64_le(ctx, 112), 0) in
  let u4 = sys_unlinkat(0 - 100, bslice_get_u64_le(ctx, 120), 0) in
  let u5 = sys_unlinkat(0 - 100, bslice_get_u64_le(ctx, 128), 0) in
  let u6 = sys_unlinkat(0 - 100, bslice_get_u64_le(ctx, 136), 0) in
  (u1 + u2 + u3 + u4 + u5 + u6) & 0;

/// Format and emit emit file to stdout.
fn emit_file(path:int, buf:int, cap:int) -> int =
  let n = w24_fio_read_file(path, buf, cap) in
  n <= 0 ? 0 : w24_fio_wr_all(1, buf, n);

/// Helper function afx_run_build handling afx run build.
fn afx_run_build(ctx:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let av = bslice_get_u64_le(ctx, 24) in
  let ev = bslice_get_u64_le(ctx, 32) in
  let stp = bslice_get_u64_le(ctx, 16) in
  let sh = s + O_sh() in
  let comp = bslice_get_u64_le(ctx, 88) in
  let u1 =
    bslice_put_u64_le_ret(av, 0, comp) +
    bslice_put_u64_le_ret(av, 8, bslice_get_u64_le(ctx, 48)) +
    bslice_put_u64_le_ret(av, 16, bslice_get_u64_le(ctx, 56)) +
    bslice_put_u64_le_ret(av, 24, s + w22_gs_autofix_283134_O_f_reg()) +
    bslice_put_u64_le_ret(av, 32, s + O_one()) +
    bslice_put_u64_le_ret(av, 40, s + w22_gs_autofix_283134_O_f_scl()) +
    bslice_put_u64_le_ret(av, 48, s + O_zero()) +
    bslice_put_u64_le_ret(av, 56, 0) in
  let rc1 = spawn_io(comp + (u1 & 0), av, ev, stp, 0, 0) in
  rc1 != 0 ? rc1 :
  let u2 = bslice_put_u64_le_ret(av, 0, sh) + bslice_put_u64_le_ret(av, 8, bslice_get_u64_le(ctx, 80)) + bslice_put_u64_le_ret(av, 16, 0) in
  spawn_io(sh + (u2 & 0), av, ev, stp, 0, 0);

/// Run verification check for autofix run selftest.
fn w34_autofix_run_selftest(ctx:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let av = bslice_get_u64_le(ctx, 24) in
  let ev = bslice_get_u64_le(ctx, 32) in
  let stp = bslice_get_u64_le(ctx, 16) in
  let acore = bslice_get_u64_le(ctx, 64) in
  let wcore = bslice_get_u64_le(ctx, 72) in
  file_exists(acore) == 0 ? (
    let e = emit_c(2, s + O_m_miss()) + emit_c(2, acore) + emit_c(2, s + w22_gs_autofix_283134_O_nl()) in 1 + (e & 0)
  ) :
  file_exists(wcore) == 0 ? (
    let e = emit_c(2, s + O_m_miss()) + emit_c(2, wcore) + emit_c(2, s + w22_gs_autofix_283134_O_nl()) in 1 + (e & 0)
  ) :
  let u1 = bslice_put_u64_le_ret(av, 0, acore) + bslice_put_u64_le_ret(av, 8, s + w22_gs_autofix_283134_O_f_self()) + bslice_put_u64_le_ret(av, 16, 0) in
  let rc1 = spawn_io(acore + (u1 & 0), av, ev, stp, 0, 0) in
  rc1 != 0 ? rc1 :
  let u2 = bslice_put_u64_le_ret(av, 0, wcore) + bslice_put_u64_le_ret(av, 8, s + w22_gs_autofix_283134_O_f_self()) + bslice_put_u64_le_ret(av, 16, 0) in
  spawn_io(wcore + (u2 & 0), av, ev, stp, 0, 0);

/// Helper function run_classify handling run classify.
fn run_classify(ctx:int, in_len:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let sc = bslice_get_u64_le(ctx, 8) in
  let av = bslice_get_u64_le(ctx, 24) in
  let ev = bslice_get_u64_le(ctx, 32) in
  let stp = bslice_get_u64_le(ctx, 16) in
  let kelf = bslice_get_u64_le(ctx, 56) in
  file_exists(kelf) == 0 ? (
    let e = emit_c(2, s + O_m_misse()) + emit_c(2, kelf) + emit_c(2, s + w22_gs_autofix_283134_O_nl()) in 1 + (e & 0)
  ) :
  let k_len = in_len > 65536 ? 65536 : (in_len < 0 ? 0 : in_len) in
  let buf_in = bslice_get_u64_le(ctx, 144) in
  let buf_k = bslice_get_u64_le(ctx, 160) in
  let p_kin = bslice_get_u64_le(ctx, 104) in
  let p_kout = bslice_get_u64_le(ctx, 112) in
  let h = bslice_put_u64_le_ret(buf_k, 0, k_len) in
  let pk = k_len > 0 ? iterate(pack_k_step, k_len, 0, buf_k, buf_in, k_len) : 0 in
  let wk = w24_fio_write_file(p_kin + ((h + pk) & 0), buf_k, 8 + k_len * 4) in
  let u = bslice_put_u64_le_ret(av, 0, kelf + (wk & 0)) + bslice_put_u64_le_ret(av, 8, 0) in
  let rc = spawn_quiet_err(kelf + (u & 0), av, ev, stp, p_kin, p_kout, s + w22_gs_autofix_283134_O_devnull()) in
  let nb = rc == 0 ? w24_fio_read_file(p_kout, sc + 128, 16) : 0 in
  let sig = nb >= 8 ? bslice_get_u64_le(sc + 128, 0) : 0 in
  let e1 = emit_c(1, s + O_m_ksig()) in
  let e2 = w22_gs_autofix_283134_emit_i64(1, sig, sc + (e1 & 0)) in
  let e3 = emit_c(1, s + w22_gs_autofix_283134_O_nl() + (e2 & 0)) in
  0 + (e3 & 0);

/// Apply autofix transformation for run repair.
fn run_repair(ctx:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let av = bslice_get_u64_le(ctx, 24) in
  let ev = bslice_get_u64_le(ctx, 32) in
  let stp = bslice_get_u64_le(ctx, 16) in
  let acore = bslice_get_u64_le(ctx, 64) in
  let wcore = bslice_get_u64_le(ctx, 72) in
  let p_in = bslice_get_u64_le(ctx, 96) in
  let p_norm = bslice_get_u64_le(ctx, 120) in
  let p_wp = bslice_get_u64_le(ctx, 128) in
  let json_m = bslice_get_u64_le(ctx, 200) in
  let check_m = bslice_get_u64_le(ctx, 208) in
  let buf_in = bslice_get_u64_le(ctx, 144) in
  let buf_cmp = bslice_get_u64_le(ctx, 152) in
  file_exists(wcore) == 0 ? (
    let e = emit_c(2, s + O_m_misse()) + emit_c(2, wcore) + emit_c(2, s + w22_gs_autofix_283134_O_nl()) in 1 + (e & 0)
  ) :
  let ba = build_auth_av(av, ctx, 0, p_in) in
  let auth_rc = spawn_io(acore + (ba & 0), av, ev, stp, 0, p_norm) in
  json_m == 1 ? (
    let u = bslice_put_u64_le_ret(av, 0, wcore + (auth_rc & 0)) + bslice_put_u64_le_ret(av, 8, s + O_f_json()) + bslice_put_u64_le_ret(av, 16, p_norm) + bslice_put_u64_le_ret(av, 24, 0) in
    spawn_io(wcore + (u & 0), av, ev, stp, 0, 0)
  ) :
  let u = bslice_put_u64_le_ret(av, 0, wcore + (auth_rc & 0)) + bslice_put_u64_le_ret(av, 8, s + O_f_emit()) + bslice_put_u64_le_ret(av, 16, p_norm) + bslice_put_u64_le_ret(av, 24, 0) in
  let wp_rc = spawn_io(wcore + (u & 0), av, ev, stp, 0, p_wp) in
  wp_rc == 0 ? (
    let e = emit_file(p_wp, buf_in, 1048576) in
    check_m == 1 ? (
      let eq = files_equal(p_in + (e & 0), p_wp, buf_in, buf_cmp, 1048576) in
      eq == 1 ? 0 : 1
    ) : (0 + (e & 0))
  ) :
  let e = emit_file(p_norm, buf_in, 1048576) in
  check_m == 1 ? (
    let eq = files_equal(p_in + (e & 0), p_norm, buf_in, buf_cmp, 1048576) in
    (auth_rc != 0 || eq == 0) ? 1 : 0
  ) : (auth_rc + (e & 0));

/// Apply autofix transformation for afx run autofix.
fn afx_run_autofix(ctx:int) -> int =
  let av = bslice_get_u64_le(ctx, 24) in
  let ev = bslice_get_u64_le(ctx, 32) in
  let stp = bslice_get_u64_le(ctx, 16) in
  let acore = bslice_get_u64_le(ctx, 64) in
  let p_in = bslice_get_u64_le(ctx, 96) in
  let p_out = bslice_get_u64_le(ctx, 136) in
  let json_m = bslice_get_u64_le(ctx, 200) in
  let check_m = bslice_get_u64_le(ctx, 208) in
  let buf_in = bslice_get_u64_le(ctx, 144) in
  let buf_cmp = bslice_get_u64_le(ctx, 152) in
  check_m == 1 ? (
    json_m == 1 ? (
      let b1 = build_auth_av(av, ctx, 1, p_in) in
      let arc = spawn_io(acore + (b1 & 0), av, ev, stp, 0, 0) in
      let b2 = build_auth_av(av, ctx, 0, p_in + (arc & 0)) in
      let _r = spawn_io(acore + (b2 & 0), av, ev, stp, 0, p_out) in
      let eq = files_equal(p_in + (_r & 0), p_out, buf_in, buf_cmp, 1048576) in
      (arc != 0 || eq == 0) ? 1 : 0
    ) : (
      let b1 = build_auth_av(av, ctx, 0, p_in) in
      let arc = spawn_io(acore + (b1 & 0), av, ev, stp, 0, p_out) in
      let e = emit_file(p_out + (arc & 0), buf_in, 1048576) in
      let eq = files_equal(p_in + (e & 0), p_out, buf_in, buf_cmp, 1048576) in
      (arc != 0 || eq == 0) ? 1 : 0
    )
  ) : (
    let b = build_auth_av(av, ctx, json_m, p_in) in
    spawn_io(acore + (b & 0), av, ev, stp, 0, 0)
  );

/// Helper function run_main_work handling run main work.
fn run_main_work(ctx:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let acore = bslice_get_u64_le(ctx, 64) in
  let cls_m = bslice_get_u64_le(ctx, 248) in
  let rep_m = bslice_get_u64_le(ctx, 216) in
  let tgt_raw = bslice_get_u64_le(ctx, 264) in
  let tgt = tgt_raw == 0 ? (s + O_dash()) : tgt_raw in
  let p_in = bslice_get_u64_le(ctx, 96) in
  let buf_in = bslice_get_u64_le(ctx, 144) in
  file_exists(acore) == 0 ? (
    let e = emit_c(2, s + O_m_misse()) + emit_c(2, acore) + emit_c(2, s + w22_gs_autofix_283134_O_nl()) in 1 + (e & 0)
  ) :
  let in_len = w22_gs_autofix_283134_cstreq(tgt, s + O_dash()) == 1 ? w34_fio_rd_all(0, buf_in, 1048576) : (
    file_exists(tgt) == 0 ? (0 - 2) : w24_fio_read_file(tgt, buf_in, 1048576)
  ) in
  in_len == (0 - 2) ? (
    let e = emit_c(2, s + O_m_missi()) + emit_c(2, tgt) + emit_c(2, s + w22_gs_autofix_283134_O_nl()) in 1 + (e & 0)
  ) :
  in_len < 0 ? 1 :
  let w = w24_fio_write_file(p_in, buf_in, in_len) in
  let rc = cls_m == 1 ? run_classify(ctx + (w & 0), in_len) :
           rep_m == 1 ? run_repair(ctx + (w & 0)) :
           afx_run_autofix(ctx + (w & 0)) in
  let cl = run_cleanup(ctx + (rc & 0)) in
  rc + (cl & 0);

/// Write or encode gs autofix 283134 setup ctx.
fn w22_gs_autofix_283134_setup_ctx(arena:int) -> int =
  let ctx = arena in
  let s = arena + 512 in
  let u0 = w22_gs_autofix_283134_init_strs(s) in
  let u1 =
    bslice_put_u64_le_ret(ctx, 0, s) + bslice_put_u64_le_ret(ctx, 8, arena + 3072) + bslice_put_u64_le_ret(ctx, 16, arena + 4096) +
    bslice_put_u64_le_ret(ctx, 24, arena + 4128) + bslice_put_u64_le_ret(ctx, 32, arena + 4384) + bslice_put_u64_le_ret(ctx, 40, arena + 6496) +
    bslice_put_u64_le_ret(ctx, 48, arena + 7520) + bslice_put_u64_le_ret(ctx, 56, arena + 8544) + bslice_put_u64_le_ret(ctx, 64, arena + 9568) +
    bslice_put_u64_le_ret(ctx, 72, arena + 10592) + bslice_put_u64_le_ret(ctx, 80, arena + 11616) + bslice_put_u64_le_ret(ctx, 88, arena + 12640) in
  let u2 =
    bslice_put_u64_le_ret(ctx, 96, arena + 13664) + bslice_put_u64_le_ret(ctx, 104, arena + 13920) + bslice_put_u64_le_ret(ctx, 112, arena + 14176) +
    bslice_put_u64_le_ret(ctx, 120, arena + 14432) + bslice_put_u64_le_ret(ctx, 128, arena + 14688) + bslice_put_u64_le_ret(ctx, 136, arena + 14944) +
    bslice_put_u64_le_ret(ctx, 144, arena + 16384) + bslice_put_u64_le_ret(ctx, 152, arena + 1064960) + bslice_put_u64_le_ret(ctx, 160, arena + 2113536) in
  ctx + ((u0 + u1 + u2) & 0);

/// Write or encode gs autofix 283134 setup paths.
fn w22_gs_autofix_283134_setup_paths(ctx:int, arena:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let sc = bslice_get_u64_le(ctx, 8) in
  let d1 = w22_gs_autofix_283134_dirname_of(arena + 4448, cli_argv_ptr(0)) in
  let d2 = w22_gs_autofix_283134_dirname_of(arena + 5472, d1) in
  let d3 = w22_gs_autofix_283134_dirname_of(arena + 6496, d2) in
  let jp =
    w22_gs_autofix_283134_join_path(bslice_get_u64_le(ctx, 48), d3, s + O_p_ksrc()) +
    w22_gs_autofix_283134_join_path(bslice_get_u64_le(ctx, 56), d3, s + O_p_kelf()) +
    w22_gs_autofix_283134_join_path(bslice_get_u64_le(ctx, 64), d3, s + O_p_acore()) +
    w22_gs_autofix_283134_join_path(bslice_get_u64_le(ctx, 72), d3, s + O_p_wcore()) +
    w22_gs_autofix_283134_join_path(bslice_get_u64_le(ctx, 80), d3, s + O_p_bsh()) +
    w22_gs_autofix_283134_join_path(bslice_get_u64_le(ctx, 88), d3, s + w22_gs_autofix_283134_O_p_comp()) in
  let pid = sys_getpid() + (jp & 0) in
  make_tmp(bslice_get_u64_le(ctx, 96), s, pid, sc, s + O_tmp_in()) +
  make_tmp(bslice_get_u64_le(ctx, 104), s, pid, sc, s + O_tmp_kin()) +
  make_tmp(bslice_get_u64_le(ctx, 112), s, pid, sc, s + O_tmp_kout()) +
  make_tmp(bslice_get_u64_le(ctx, 120), s, pid, sc, s + O_tmp_norm()) +
  make_tmp(bslice_get_u64_le(ctx, 128), s, pid, sc, s + O_tmp_wp()) +
  make_tmp(bslice_get_u64_le(ctx, 136), s, pid, sc, s + O_tmp_out());

effect(openat, read, write, close, unlinkat, pipe2, dup2, fork, execve, wait4, getpid, mmap, exit_group)
/// Entry point for gs_autofix CLI.
fn main(argc_in:int) -> int =
  let arena = sys_mmap_rw(2621440) in
  let ctx = w22_gs_autofix_283134_setup_ctx(arena) in
  let tp = w22_gs_autofix_283134_setup_paths(ctx, arena) in
  let argc = cli_argc() + ((tp + argc_in) & 0) in
  let _p = iterate(w22_gs_autofix_283134_parse_step, 128, 1, ctx, argc) in
  let err = bslice_get_u64_le(ctx, 272 + (_p & 0)) in
  err == 1 ? 0 :
  err != 0 ? err :
  let build_m = bslice_get_u64_le(ctx, 232) in
  let self_m = bslice_get_u64_le(ctx, 240) in
  let cls_m = bslice_get_u64_le(ctx, 248) in
  let tgt_raw = bslice_get_u64_le(ctx, 264) in
  let brc = build_m == 1 ? afx_run_build(ctx) : 0 in
  brc != 0 ? brc :
  (build_m == 1 && tgt_raw == 0 && self_m == 0 && cls_m == 0) ? 0 :
  let src = self_m == 1 ? w34_autofix_run_selftest(ctx) : 0 in
  src != 0 ? src :
  (self_m == 1 && tgt_raw == 0 && cls_m == 0) ? 0 :
  run_main_work(ctx);
