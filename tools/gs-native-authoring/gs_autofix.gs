// Module: tools/gs-native-authoring/gs_autofix.gs
// Role: Pure-GS zero-libc Authoring Kernel v2 CLI (replaces tools/gs-native-authoring/gs-autofix.sh).
// Returns: Exit code 0 on passing check/repair/build/selftest/classify; non-zero on error.
// Effects: Reads/repairs target .gs files (or stdin '-') with bounded --max-passes N; zero libc, zero sh.
// Safety: Uses std/slice.gs and gs_file_io_common.gs with explicit --deterministic/--check gating.
// Invariants: DET=2/2 zero-libc ELF64, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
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

/// Read or parse fio rd all.
effect(fs_rw) fn w34_fio_rd_all(fd:int, buf:int, cap:int) -> int =
  cap <= 0 ? 0 : iterate(bslice_rd_all_step, 65536, 0, fd, buf, cap);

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
/// Helper function spawn_io handling spawn io.
effect(proc, fs_ro, fs_rw, mmap)
fn spawn_io(bin:int, av:int, ev:int, stp:int, in_path:int, out_path:int) -> int =
  let _u1 = buf_set_u64(ev, 0, 0) in
  let pid = sys_fork() + (ev & 0) in
  pid == 0 ? (
    let si = in_path == 0 ? 0 : (
      let fd = sys_openat(0 - 100, in_path, 655360, 0) in
      fd < 0 ? sys_exit(126) : (let d = sys_dup2(fd, 0) in sys_close(fd + (d & 0)))
    ) in
    let so = out_path == 0 ? (si & 0) : (
      let fd = sys_openat(0 - 100, out_path + (si & 0), 655937, 420) in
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
effect(openat, dup2, close, fork, execve, wait4, exit_group) fn spawn_quiet_err(bin:int, av:int, ev:int, stp:int, in_path:int, out_path:int) -> int =
  let devnull = buf_u64(ev, 8) in
  let _u1 = buf_set_u64(ev, 0, 0) in
  let pid = sys_fork() + (ev & 0) in
  pid == 0 ? (
    let si = in_path == 0 ? 0 : (
      let fd = sys_openat(0 - 100, in_path, 655360, 0) in
      fd < 0 ? sys_exit(126) : (let d = sys_dup2(fd, 0) in sys_close(fd + (d & 0)))
    ) in
    let so = out_path == 0 ? (si & 0) : (
      let fd = sys_openat(0 - 100, out_path + (si & 0), 655937, 420) in
      fd < 0 ? sys_exit(126) : (let d = sys_dup2(fd, 1) in sys_close(fd + (d & 0)))
    ) in
    let se = (
      let fd = sys_openat(0 - 100, devnull + (so & 0), 655361, 0) in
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
fn w22_gs_autofix_283134_ps8(s:int, off:int, w0:int, w1:int) -> int =
  w22_gs_autofix_283134_ps4(s, off, w0 & 255, (w0 >> 8) & 255, (w0 >> 16) & 255, (w0 >> 24) & 255) + w22_gs_autofix_283134_ps4(s, off + 4, w1 & 255, (w1 >> 8) & 255, (w1 >> 16) & 255, (w1 >> 24) & 255);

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
fn O_p_kelf() -> int = 720;      // "/.gs-cache/cas/gs_authoring_kernel.elf"
/// Helper function O_p_acore handling O p acore.
fn O_p_acore() -> int = 784;     // "/.gs-cache/cas/gs_native_authoring_core_pure.elf"
/// Helper function O_p_wcore handling O p wcore.
fn O_p_wcore() -> int = 880;     // "/.gs-cache/cas/gs_native_wp_repair_core_pure.elf"
/// Helper function O_p_bsh handling O p bsh.
fn O_p_bsh() -> int = 976;       // "--det-compile" (repurposed from removed legacy build_and_test.sh)
/// Apply autofix transformation for gs autofix 283134 O p comp.
fn w22_gs_autofix_283134_O_p_comp() -> int = 1056;     // "/bootstrap/gs-seed.x86_64.elf"

// Usage string
/// Apply autofix transformation for gs autofix 283134 O usage.
fn w22_gs_autofix_283134_O_usage() -> int = 1120;

/// Helper function init_strs_a handling init strs a.
fn init_strs_a(s:int) -> int =
  w22_gs_autofix_283134_ps1(s, w22_gs_autofix_283134_O_nl(), 10) +
  w22_gs_autofix_283134_ps1(s, O_dash(), 45) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_devnull(), ((47) & 255) | (((100) & 255) << 8) | (((101) & 255) << 16) | (((118) & 255) << 24), ((47) & 255) | (((110) & 255) << 8) | (((117) & 255) << 16) | (((108) & 255) << 24)) + w22_gs_autofix_283134_ps1(s, w22_gs_autofix_283134_O_devnull() + 8, 108) +
  w22_gs_autofix_283134_ps8(s, O_sh(), ((47) & 255) | (((98) & 255) << 8) | (((105) & 255) << 16) | (((110) & 255) << 24), ((47) & 255) | (((115) & 255) << 8) | (((104) & 255) << 16) | (((0) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_tmp_pfx(), ((47) & 255) | (((116) & 255) << 8) | (((109) & 255) << 16) | (((112) & 255) << 24), ((47) & 255) | (((103) & 255) << 8) | (((115) & 255) << 16) | (((45) & 255) << 24)) + w22_gs_autofix_283134_ps4(s, w22_gs_autofix_283134_O_tmp_pfx() + 8, 97, 102, 45, 0) +
  w22_gs_autofix_283134_ps4(s, O_tmp_in(), 46, 105, 110, 46) + w22_gs_autofix_283134_ps4(s, O_tmp_in() + 4, 103, 115, 0, 0) +
  w22_gs_autofix_283134_ps4(s, O_tmp_kin(), 46, 107, 46, 105) + w22_gs_autofix_283134_ps1(s, O_tmp_kin() + 4, 110) +
  w22_gs_autofix_283134_ps4(s, O_tmp_kout(), 46, 107, 46, 111) + w22_gs_autofix_283134_ps4(s, O_tmp_kout() + 4, 117, 116, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_tmp_norm(), ((46) & 255) | (((110) & 255) << 8) | (((111) & 255) << 16) | (((114) & 255) << 24), ((109) & 255) | (((46) & 255) << 8) | (((103) & 255) << 16) | (((115) & 255) << 24)) +
  w22_gs_autofix_283134_ps4(s, O_tmp_wp(), 46, 119, 112, 46) + w22_gs_autofix_283134_ps4(s, O_tmp_wp() + 4, 103, 115, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_tmp_out(), ((46) & 255) | (((111) & 255) << 8) | (((117) & 255) << 16) | (((116) & 255) << 24), ((46) & 255) | (((103) & 255) << 8) | (((115) & 255) << 16) | (((0) & 255) << 24));

/// Helper function init_strs_b handling init strs b.
fn init_strs_b(s:int) -> int =
  w22_gs_autofix_283134_ps8(s, O_f_json(), ((45) & 255) | (((45) & 255) << 8) | (((106) & 255) << 16) | (((115) & 255) << 24), ((111) & 255) | (((110) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_f_check(), ((45) & 255) | (((45) & 255) << 8) | (((99) & 255) << 16) | (((104) & 255) << 24), ((101) & 255) | (((99) & 255) << 8) | (((107) & 255) << 16) | (((0) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_f_repair(), ((45) & 255) | (((45) & 255) << 8) | (((114) & 255) << 16) | (((101) & 255) << 24), ((112) & 255) | (((97) & 255) << 8) | (((105) & 255) << 16) | (((114) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_f_det(), ((45) & 255) | (((45) & 255) << 8) | (((100) & 255) << 16) | (((101) & 255) << 24), ((116) & 255) | (((101) & 255) << 8) | (((114) & 255) << 16) | (((109) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_f_det() + 8, ((105) & 255) | (((110) & 255) << 8) | (((105) & 255) << 16) | (((115) & 255) << 24), ((116) & 255) | (((105) & 255) << 8) | (((99) & 255) << 16) | (((0) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_f_build(), ((45) & 255) | (((45) & 255) << 8) | (((98) & 255) << 16) | (((117) & 255) << 24), ((105) & 255) | (((108) & 255) << 8) | (((100) & 255) << 16) | (((0) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_f_self(), ((45) & 255) | (((45) & 255) << 8) | (((115) & 255) << 16) | (((101) & 255) << 24), ((108) & 255) | (((102) & 255) << 8) | (((116) & 255) << 16) | (((101) & 255) << 24)) + w22_gs_autofix_283134_ps4(s, w22_gs_autofix_283134_O_f_self() + 8, 115, 116, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_cls(), ((45) & 255) | (((45) & 255) << 8) | (((99) & 255) << 16) | (((108) & 255) << 24), ((97) & 255) | (((115) & 255) << 8) | (((115) & 255) << 16) | (((105) & 255) << 24)) + w22_gs_autofix_283134_ps4(s, O_f_cls() + 8, 102, 121, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_maxp(), ((45) & 255) | (((45) & 255) << 8) | (((109) & 255) << 16) | (((97) & 255) << 24), ((120) & 255) | (((45) & 255) << 8) | (((112) & 255) << 16) | (((97) & 255) << 24)) + w22_gs_autofix_283134_ps4(s, O_f_maxp() + 8, 115, 115, 101, 115) +
  w22_gs_autofix_283134_ps4(s, w22_gs_autofix_283134_O_f_h(), 45, 104, 0, 0) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_f_help(), ((45) & 255) | (((45) & 255) << 8) | (((104) & 255) << 16) | (((101) & 255) << 24), ((108) & 255) | (((112) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_f_afix(), ((45) & 255) | (((45) & 255) << 8) | (((97) & 255) << 16) | (((117) & 255) << 24), ((116) & 255) | (((111) & 255) << 8) | (((102) & 255) << 16) | (((105) & 255) << 24)) + w22_gs_autofix_283134_ps4(s, O_f_afix() + 8, 120, 0, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_emit(), ((45) & 255) | (((45) & 255) << 8) | (((101) & 255) << 16) | (((109) & 255) << 24), ((105) & 255) | (((116) & 255) << 8) | (((45) & 255) << 16) | (((115) & 255) << 24)) + w22_gs_autofix_283134_ps8(s, O_f_emit() + 8, ((111) & 255) | (((117) & 255) << 8) | (((114) & 255) << 16) | (((99) & 255) << 24), ((101) & 255) | (((0) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24));

/// Helper function init_strs_c handling init strs c.
fn init_strs_c(s:int) -> int =
  w22_gs_autofix_283134_ps8(s, O_f_ord(), ((45) & 255) | (((45) & 255) << 8) | (((111) & 255) << 16) | (((114) & 255) << 24), ((100) & 255) | (((105) & 255) << 8) | (((110) & 255) << 16) | (((97) & 255) << 24)) + w22_gs_autofix_283134_ps4(s, O_f_ord() + 8, 108, 0, 0, 0) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_f_reg(), ((45) & 255) | (((45) & 255) << 8) | (((114) & 255) << 16) | (((101) & 255) << 24), ((103) & 255) | (((105) & 255) << 8) | (((111) & 255) << 16) | (((110) & 255) << 24)) + w22_gs_autofix_283134_ps4(s, w22_gs_autofix_283134_O_f_reg() + 8, 115, 0, 0, 0) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_f_scl(), ((45) & 255) | (((45) & 255) << 8) | (((115) & 255) << 16) | (((99) & 255) << 24), ((97) & 255) | (((108) & 255) << 8) | (((97) & 255) << 16) | (((114) & 255) << 24)) + w22_gs_autofix_283134_ps4(s, w22_gs_autofix_283134_O_f_scl() + 8, 115, 0, 0, 0) +
  w22_gs_autofix_283134_ps8(s, O_f_geo(), ((45) & 255) | (((45) & 255) << 8) | (((103) & 255) << 16) | (((101) & 255) << 24), ((111) & 255) | (((0) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_f_geov(), ((54) & 255) | (((53) & 255) << 8) | (((53) & 255) << 16) | (((51) & 255) << 24), ((54) & 255) | (((44) & 255) << 8) | (((48) & 255) << 16) | (((44) & 255) << 24)) + w22_gs_autofix_283134_ps4(s, O_f_geov() + 8, 48, 0, 0, 0) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_f_scres(), ((45) & 255) | (((45) & 255) << 8) | (((115) & 255) << 16) | (((99) & 255) << 24), ((97) & 255) | (((108) & 255) << 8) | (((97) & 255) << 16) | (((114) & 255) << 24)) + w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_f_scres() + 8, ((45) & 255) | (((114) & 255) << 8) | (((101) & 255) << 16) | (((115) & 255) << 24), ((117) & 255) | (((108) & 255) << 8) | (((116) & 255) << 16) | (((0) & 255) << 24)) +
  w22_gs_autofix_283134_ps1(s, O_zero(), 48) +
  w22_gs_autofix_283134_ps1(s, O_one(), 49);

/// Helper function init_strs_d handling init strs d.
fn init_strs_d(s:int) -> int =
  // "Missing value for --max-passes\n"
  w22_gs_autofix_283134_ps8(s, O_m_miss_mp(), ((77) & 255) | (((105) & 255) << 8) | (((115) & 255) << 16) | (((115) & 255) << 24), ((105) & 255) | (((110) & 255) << 8) | (((103) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_m_miss_mp() + 8, ((118) & 255) | (((97) & 255) << 8) | (((108) & 255) << 16) | (((117) & 255) << 24), ((101) & 255) | (((32) & 255) << 8) | (((102) & 255) << 16) | (((111) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_m_miss_mp() + 16, ((114) & 255) | (((32) & 255) << 8) | (((45) & 255) << 16) | (((45) & 255) << 24), ((109) & 255) | (((97) & 255) << 8) | (((120) & 255) << 16) | (((45) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_m_miss_mp() + 24, ((112) & 255) | (((97) & 255) << 8) | (((115) & 255) << 16) | (((115) & 255) << 24), ((101) & 255) | (((115) & 255) << 8) | (((10) & 255) << 16) | (((0) & 255) << 24)) +
  // "Unknown option: "
  w22_gs_autofix_283134_ps8(s, O_m_unk(), ((85) & 255) | (((110) & 255) << 8) | (((107) & 255) << 16) | (((110) & 255) << 24), ((111) & 255) | (((119) & 255) << 8) | (((110) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_m_unk() + 8, ((111) & 255) | (((112) & 255) << 8) | (((116) & 255) << 16) | (((105) & 255) << 24), ((111) & 255) | (((110) & 255) << 8) | (((58) & 255) << 16) | (((32) & 255) << 24)) +
  // "Missing "
  w22_gs_autofix_283134_ps8(s, O_m_miss(), ((77) & 255) | (((105) & 255) << 8) | (((115) & 255) << 16) | (((115) & 255) << 24), ((105) & 255) | (((110) & 255) << 8) | (((103) & 255) << 16) | (((32) & 255) << 24)) +
  // "Missing executable "
  w22_gs_autofix_283134_ps8(s, O_m_misse(), ((77) & 255) | (((105) & 255) << 8) | (((115) & 255) << 16) | (((115) & 255) << 24), ((105) & 255) | (((110) & 255) << 8) | (((103) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_m_misse() + 8, ((101) & 255) | (((120) & 255) << 8) | (((101) & 255) << 16) | (((99) & 255) << 24), ((117) & 255) | (((116) & 255) << 8) | (((97) & 255) << 16) | (((98) & 255) << 24)) +
  w22_gs_autofix_283134_ps4(s, O_m_misse() + 16, 108, 101, 32, 0) +
  // "Missing input file: "
  w22_gs_autofix_283134_ps8(s, O_m_missi(), ((77) & 255) | (((105) & 255) << 8) | (((115) & 255) << 16) | (((115) & 255) << 24), ((105) & 255) | (((110) & 255) << 8) | (((103) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_m_missi() + 8, ((105) & 255) | (((110) & 255) << 8) | (((112) & 255) << 16) | (((117) & 255) << 24), ((116) & 255) | (((32) & 255) << 8) | (((102) & 255) << 16) | (((105) & 255) << 24)) +
  w22_gs_autofix_283134_ps4(s, O_m_missi() + 16, 108, 101, 58, 32) +
  // "KERNEL_SIGNAL="
  w22_gs_autofix_283134_ps8(s, O_m_ksig(), ((75) & 255) | (((69) & 255) << 8) | (((82) & 255) << 16) | (((78) & 255) << 24), ((69) & 255) | (((76) & 255) << 8) | (((95) & 255) << 16) | (((83) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_m_ksig() + 8, ((73) & 255) | (((71) & 255) << 8) | (((78) & 255) << 16) | (((65) & 255) << 24), ((76) & 255) | (((61) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24));

/// Helper function init_strs_e handling init strs e.
fn init_strs_e(s:int) -> int =
  // "/tools/gs-native-authoring/authoring_kernel.gs" (46)
  w22_gs_autofix_283134_ps8(s, O_p_ksrc(), ((47) & 255) | (((116) & 255) << 8) | (((111) & 255) << 16) | (((111) & 255) << 24), ((108) & 255) | (((115) & 255) << 8) | (((47) & 255) << 16) | (((103) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_ksrc() + 8, ((115) & 255) | (((45) & 255) << 8) | (((110) & 255) << 16) | (((97) & 255) << 24), ((116) & 255) | (((105) & 255) << 8) | (((118) & 255) << 16) | (((101) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_ksrc() + 16, ((45) & 255) | (((97) & 255) << 8) | (((117) & 255) << 16) | (((116) & 255) << 24), ((104) & 255) | (((111) & 255) << 8) | (((114) & 255) << 16) | (((105) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_ksrc() + 24, ((110) & 255) | (((103) & 255) << 8) | (((47) & 255) << 16) | (((97) & 255) << 24), ((117) & 255) | (((116) & 255) << 8) | (((104) & 255) << 16) | (((111) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_ksrc() + 32, ((114) & 255) | (((105) & 255) << 8) | (((110) & 255) << 16) | (((103) & 255) << 24), ((95) & 255) | (((107) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_ksrc() + 40, ((110) & 255) | (((101) & 255) << 8) | (((108) & 255) << 16) | (((46) & 255) << 24), ((103) & 255) | (((115) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24)) +
  // "/.gs-cache/cas/gs_authoring_kernel.elf" (39)
  w22_gs_autofix_283134_ps8(s, O_p_kelf(), ((47) & 255) | (((46) & 255) << 8) | (((103) & 255) << 16) | (((115) & 255) << 24), ((45) & 255) | (((99) & 255) << 8) | (((97) & 255) << 16) | (((99) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_kelf() + 8, ((104) & 255) | (((101) & 255) << 8) | (((47) & 255) << 16) | (((99) & 255) << 24), ((97) & 255) | (((115) & 255) << 8) | (((47) & 255) << 16) | (((103) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_kelf() + 16, ((115) & 255) | (((95) & 255) << 8) | (((97) & 255) << 16) | (((117) & 255) << 24), ((116) & 255) | (((104) & 255) << 8) | (((111) & 255) << 16) | (((114) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_kelf() + 24, ((105) & 255) | (((110) & 255) << 8) | (((103) & 255) << 16) | (((95) & 255) << 24), ((107) & 255) | (((101) & 255) << 8) | (((114) & 255) << 16) | (((110) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_kelf() + 32, ((101) & 255) | (((108) & 255) << 8) | (((46) & 255) << 16) | (((101) & 255) << 24), ((108) & 255) | (((102) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24));

/// Helper function init_strs_f handling init strs f.
fn init_strs_f(s:int) -> int =
  // "/.gs-cache/cas/gs_native_authoring_core_pure.elf" (48)
  w22_gs_autofix_283134_ps8(s, O_p_acore(), ((47) & 255) | (((46) & 255) << 8) | (((103) & 255) << 16) | (((115) & 255) << 24), ((45) & 255) | (((99) & 255) << 8) | (((97) & 255) << 16) | (((99) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 8, ((104) & 255) | (((101) & 255) << 8) | (((47) & 255) << 16) | (((99) & 255) << 24), ((97) & 255) | (((115) & 255) << 8) | (((47) & 255) << 16) | (((103) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 16, ((115) & 255) | (((95) & 255) << 8) | (((110) & 255) << 16) | (((97) & 255) << 24), ((116) & 255) | (((105) & 255) << 8) | (((118) & 255) << 16) | (((101) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 24, ((95) & 255) | (((97) & 255) << 8) | (((117) & 255) << 16) | (((116) & 255) << 24), ((104) & 255) | (((111) & 255) << 8) | (((114) & 255) << 16) | (((105) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 32, ((110) & 255) | (((103) & 255) << 8) | (((95) & 255) << 16) | (((99) & 255) << 24), ((111) & 255) | (((114) & 255) << 8) | (((101) & 255) << 16) | (((95) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 40, ((112) & 255) | (((117) & 255) << 8) | (((114) & 255) << 16) | (((101) & 255) << 24), ((46) & 255) | (((101) & 255) << 8) | (((108) & 255) << 16) | (((102) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_acore() + 48, ((0) & 255) | (((0) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24), ((0) & 255) | (((0) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24));

/// Helper function init_strs_g handling init strs g.
fn init_strs_g(s:int) -> int =
  // "/.gs-cache/cas/gs_native_wp_repair_core_pure.elf" (48)
  w22_gs_autofix_283134_ps8(s, O_p_wcore(), ((47) & 255) | (((46) & 255) << 8) | (((103) & 255) << 16) | (((115) & 255) << 24), ((45) & 255) | (((99) & 255) << 8) | (((97) & 255) << 16) | (((99) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 8, ((104) & 255) | (((101) & 255) << 8) | (((47) & 255) << 16) | (((99) & 255) << 24), ((97) & 255) | (((115) & 255) << 8) | (((47) & 255) << 16) | (((103) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 16, ((115) & 255) | (((95) & 255) << 8) | (((110) & 255) << 16) | (((97) & 255) << 24), ((116) & 255) | (((105) & 255) << 8) | (((118) & 255) << 16) | (((101) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 24, ((95) & 255) | (((119) & 255) << 8) | (((112) & 255) << 16) | (((95) & 255) << 24), ((114) & 255) | (((101) & 255) << 8) | (((112) & 255) << 16) | (((97) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 32, ((105) & 255) | (((114) & 255) << 8) | (((95) & 255) << 16) | (((99) & 255) << 24), ((111) & 255) | (((114) & 255) << 8) | (((101) & 255) << 16) | (((95) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 40, ((112) & 255) | (((117) & 255) << 8) | (((114) & 255) << 16) | (((101) & 255) << 24), ((46) & 255) | (((101) & 255) << 8) | (((108) & 255) << 16) | (((102) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_wcore() + 48, ((0) & 255) | (((0) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24), ((0) & 255) | (((0) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24));

/// Helper function init_strs_h handling init strs h.
fn init_strs_h(s:int) -> int =
  // "--det-compile" (13)
  w22_gs_autofix_283134_ps8(s, O_p_bsh(), ((45) & 255) | (((45) & 255) << 8) | (((100) & 255) << 16) | (((101) & 255) << 24), ((116) & 255) | (((45) & 255) << 8) | (((99) & 255) << 16) | (((111) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, O_p_bsh() + 8, ((109) & 255) | (((112) & 255) << 8) | (((105) & 255) << 16) | (((108) & 255) << 24), ((101) & 255) | (((0) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24)) +
  // "/bootstrap/gs-seed.x86_64.elf" (29)
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_p_comp(), ((47) & 255) | (((98) & 255) << 8) | (((111) & 255) << 16) | (((111) & 255) << 24), ((116) & 255) | (((115) & 255) << 8) | (((116) & 255) << 16) | (((114) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_p_comp() + 8, ((97) & 255) | (((112) & 255) << 8) | (((47) & 255) << 16) | (((103) & 255) << 24), ((115) & 255) | (((45) & 255) << 8) | (((115) & 255) << 16) | (((101) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_p_comp() + 16, ((101) & 255) | (((100) & 255) << 8) | (((46) & 255) << 16) | (((120) & 255) << 24), ((56) & 255) | (((54) & 255) << 8) | (((95) & 255) << 16) | (((54) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(s, w22_gs_autofix_283134_O_p_comp() + 24, ((52) & 255) | (((46) & 255) << 8) | (((101) & 255) << 16) | (((108) & 255) << 24), ((102) & 255) | (((0) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24));

// Usage string matches gs-autofix.sh lines 57-68 verbatim
/// Helper function init_usage_1 handling init usage 1.
fn init_usage_1(u:int) -> int =
  // "Usage: scripts/gs autofix [--json] [--check] [--repair] [--deterministic] [--max-passes N] [--build] [--selftest] [--classify] <file.gs|->\n\n"
  w22_gs_autofix_283134_ps8(u, 0, ((85) & 255) | (((115) & 255) << 8) | (((97) & 255) << 16) | (((103) & 255) << 24), ((101) & 255) | (((58) & 255) << 8) | (((32) & 255) << 16) | (((115) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 8, ((99) & 255) | (((114) & 255) << 8) | (((105) & 255) << 16) | (((112) & 255) << 24), ((116) & 255) | (((115) & 255) << 8) | (((47) & 255) << 16) | (((103) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 16, ((115) & 255) | (((32) & 255) << 8) | (((97) & 255) << 16) | (((117) & 255) << 24), ((116) & 255) | (((111) & 255) << 8) | (((102) & 255) << 16) | (((105) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 24, ((120) & 255) | (((32) & 255) << 8) | (((91) & 255) << 16) | (((45) & 255) << 24), ((45) & 255) | (((106) & 255) << 8) | (((115) & 255) << 16) | (((111) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 32, ((110) & 255) | (((93) & 255) << 8) | (((32) & 255) << 16) | (((91) & 255) << 24), ((45) & 255) | (((45) & 255) << 8) | (((99) & 255) << 16) | (((104) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 40, ((101) & 255) | (((99) & 255) << 8) | (((107) & 255) << 16) | (((93) & 255) << 24), ((32) & 255) | (((91) & 255) << 8) | (((45) & 255) << 16) | (((45) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 48, ((114) & 255) | (((101) & 255) << 8) | (((112) & 255) << 16) | (((97) & 255) << 24), ((105) & 255) | (((114) & 255) << 8) | (((93) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 56, ((91) & 255) | (((45) & 255) << 8) | (((45) & 255) << 16) | (((100) & 255) << 24), ((101) & 255) | (((116) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 64, ((109) & 255) | (((105) & 255) << 8) | (((110) & 255) << 16) | (((105) & 255) << 24), ((115) & 255) | (((116) & 255) << 8) | (((105) & 255) << 16) | (((99) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 72, ((93) & 255) | (((32) & 255) << 8) | (((91) & 255) << 16) | (((45) & 255) << 24), ((45) & 255) | (((109) & 255) << 8) | (((97) & 255) << 16) | (((120) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 80, ((45) & 255) | (((112) & 255) << 8) | (((97) & 255) << 16) | (((115) & 255) << 24), ((115) & 255) | (((101) & 255) << 8) | (((115) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 88, ((78) & 255) | (((93) & 255) << 8) | (((32) & 255) << 16) | (((91) & 255) << 24), ((45) & 255) | (((45) & 255) << 8) | (((98) & 255) << 16) | (((117) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 96, ((105) & 255) | (((108) & 255) << 8) | (((100) & 255) << 16) | (((93) & 255) << 24), ((32) & 255) | (((91) & 255) << 8) | (((45) & 255) << 16) | (((45) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 104, ((115) & 255) | (((101) & 255) << 8) | (((108) & 255) << 16) | (((102) & 255) << 24), ((116) & 255) | (((101) & 255) << 8) | (((115) & 255) << 16) | (((116) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 112, ((93) & 255) | (((32) & 255) << 8) | (((91) & 255) << 16) | (((45) & 255) << 24), ((45) & 255) | (((99) & 255) << 8) | (((108) & 255) << 16) | (((97) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 120, ((115) & 255) | (((115) & 255) << 8) | (((105) & 255) << 16) | (((102) & 255) << 24), ((121) & 255) | (((93) & 255) << 8) | (((32) & 255) << 16) | (((60) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 128, ((102) & 255) | (((105) & 255) << 8) | (((108) & 255) << 16) | (((101) & 255) << 24), ((46) & 255) | (((103) & 255) << 8) | (((115) & 255) << 16) | (((124) & 255) << 24)) +
  w22_gs_autofix_283134_ps4(u, 136, 45, 62, 10, 10);

/// Helper function init_usage_2 handling init usage 2.
fn init_usage_2(u:int) -> int =
  // "Thin pure-POSIX launcher for the zero-libc Authoring Kernel v2 ELF64 subsystem.\n" (80)
  w22_gs_autofix_283134_ps8(u, 140, ((84) & 255) | (((104) & 255) << 8) | (((105) & 255) << 16) | (((110) & 255) << 24), ((32) & 255) | (((112) & 255) << 8) | (((117) & 255) << 16) | (((114) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 148, ((101) & 255) | (((45) & 255) << 8) | (((80) & 255) << 16) | (((79) & 255) << 24), ((83) & 255) | (((73) & 255) << 8) | (((88) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 156, ((108) & 255) | (((97) & 255) << 8) | (((117) & 255) << 16) | (((110) & 255) << 24), ((99) & 255) | (((104) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 164, ((32) & 255) | (((102) & 255) << 8) | (((111) & 255) << 16) | (((114) & 255) << 24), ((32) & 255) | (((116) & 255) << 8) | (((104) & 255) << 16) | (((101) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 172, ((32) & 255) | (((122) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24), ((111) & 255) | (((45) & 255) << 8) | (((108) & 255) << 16) | (((105) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 180, ((98) & 255) | (((99) & 255) << 8) | (((32) & 255) << 16) | (((65) & 255) << 24), ((117) & 255) | (((116) & 255) << 8) | (((104) & 255) << 16) | (((111) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 188, ((114) & 255) | (((105) & 255) << 8) | (((110) & 255) << 16) | (((103) & 255) << 24), ((32) & 255) | (((75) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 196, ((110) & 255) | (((101) & 255) << 8) | (((108) & 255) << 16) | (((32) & 255) << 24), ((118) & 255) | (((50) & 255) << 8) | (((32) & 255) << 16) | (((69) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 204, ((76) & 255) | (((70) & 255) << 8) | (((54) & 255) << 16) | (((52) & 255) << 24), ((32) & 255) | (((115) & 255) << 8) | (((117) & 255) << 16) | (((98) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 212, ((115) & 255) | (((121) & 255) << 8) | (((115) & 255) << 16) | (((116) & 255) << 24), ((101) & 255) | (((109) & 255) << 8) | (((46) & 255) << 16) | (((10) & 255) << 24));

/// Helper function init_usage_3 handling init usage 3.
fn init_usage_3(u:int) -> int =
  // "  --json          Emit strict schema-validated JSON from the zero-libc ELF64 kernel\n" (84)
  w22_gs_autofix_283134_ps8(u, 220, ((32) & 255) | (((32) & 255) << 8) | (((45) & 255) << 16) | (((45) & 255) << 24), ((106) & 255) | (((115) & 255) << 8) | (((111) & 255) << 16) | (((110) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 228, ((32) & 255) | (((32) & 255) << 8) | (((32) & 255) << 16) | (((32) & 255) << 24), ((32) & 255) | (((32) & 255) << 8) | (((32) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 236, ((32) & 255) | (((32) & 255) << 8) | (((69) & 255) << 16) | (((109) & 255) << 24), ((105) & 255) | (((116) & 255) << 8) | (((32) & 255) << 16) | (((115) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 244, ((116) & 255) | (((114) & 255) << 8) | (((105) & 255) << 16) | (((99) & 255) << 24), ((116) & 255) | (((32) & 255) << 8) | (((115) & 255) << 16) | (((99) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 252, ((104) & 255) | (((101) & 255) << 8) | (((109) & 255) << 16) | (((97) & 255) << 24), ((45) & 255) | (((118) & 255) << 8) | (((97) & 255) << 16) | (((108) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 260, ((105) & 255) | (((100) & 255) << 8) | (((97) & 255) << 16) | (((116) & 255) << 24), ((101) & 255) | (((100) & 255) << 8) | (((32) & 255) << 16) | (((74) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 268, ((83) & 255) | (((79) & 255) << 8) | (((78) & 255) << 16) | (((32) & 255) << 24), ((102) & 255) | (((114) & 255) << 8) | (((111) & 255) << 16) | (((109) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 276, ((32) & 255) | (((116) & 255) << 8) | (((104) & 255) << 16) | (((101) & 255) << 24), ((32) & 255) | (((122) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 284, ((111) & 255) | (((45) & 255) << 8) | (((108) & 255) << 16) | (((105) & 255) << 24), ((98) & 255) | (((99) & 255) << 8) | (((32) & 255) << 16) | (((69) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 292, ((76) & 255) | (((70) & 255) << 8) | (((54) & 255) << 16) | (((52) & 255) << 24), ((32) & 255) | (((107) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24)) +
  w22_gs_autofix_283134_ps4(u, 300, 110, 101, 108, 10);

/// Helper function init_usage_4 handling init usage 4.
fn init_usage_4(u:int) -> int =
  // "  --check         Exit 1 if normalization changes input or residual errors remain\n" (82)
  w22_gs_autofix_283134_ps8(u, 304, ((32) & 255) | (((32) & 255) << 8) | (((45) & 255) << 16) | (((45) & 255) << 24), ((99) & 255) | (((104) & 255) << 8) | (((101) & 255) << 16) | (((99) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 312, ((107) & 255) | (((32) & 255) << 8) | (((32) & 255) << 16) | (((32) & 255) << 24), ((32) & 255) | (((32) & 255) << 8) | (((32) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 320, ((32) & 255) | (((32) & 255) << 8) | (((69) & 255) << 16) | (((120) & 255) << 24), ((105) & 255) | (((116) & 255) << 8) | (((32) & 255) << 16) | (((49) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 328, ((32) & 255) | (((105) & 255) << 8) | (((102) & 255) << 16) | (((32) & 255) << 24), ((110) & 255) | (((111) & 255) << 8) | (((114) & 255) << 16) | (((109) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 336, ((97) & 255) | (((108) & 255) << 8) | (((105) & 255) << 16) | (((122) & 255) << 24), ((97) & 255) | (((116) & 255) << 8) | (((105) & 255) << 16) | (((111) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 344, ((110) & 255) | (((32) & 255) << 8) | (((99) & 255) << 16) | (((104) & 255) << 24), ((97) & 255) | (((110) & 255) << 8) | (((103) & 255) << 16) | (((101) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 352, ((115) & 255) | (((32) & 255) << 8) | (((105) & 255) << 16) | (((110) & 255) << 24), ((112) & 255) | (((117) & 255) << 8) | (((116) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 360, ((111) & 255) | (((114) & 255) << 8) | (((32) & 255) << 16) | (((114) & 255) << 24), ((101) & 255) | (((115) & 255) << 8) | (((105) & 255) << 16) | (((100) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 368, ((117) & 255) | (((97) & 255) << 8) | (((108) & 255) << 16) | (((32) & 255) << 24), ((101) & 255) | (((114) & 255) << 8) | (((114) & 255) << 16) | (((111) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 376, ((114) & 255) | (((115) & 255) << 8) | (((32) & 255) << 16) | (((114) & 255) << 24), ((101) & 255) | (((109) & 255) << 8) | (((97) & 255) << 16) | (((105) & 255) << 24)) +
  w22_gs_autofix_283134_ps4(u, 384, 110, 10, 0, 0);

/// Helper function init_usage_5 handling init usage 5.
fn init_usage_5(u:int) -> int =
  // "  --repair        Run WP precondition synthesis (gs_native_wp_repair_core.elf) after autofix\n" (93)
  w22_gs_autofix_283134_ps8(u, 386, ((32) & 255) | (((32) & 255) << 8) | (((45) & 255) << 16) | (((45) & 255) << 24), ((114) & 255) | (((101) & 255) << 8) | (((112) & 255) << 16) | (((97) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 394, ((105) & 255) | (((114) & 255) << 8) | (((32) & 255) << 16) | (((32) & 255) << 24), ((32) & 255) | (((32) & 255) << 8) | (((32) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 402, ((32) & 255) | (((32) & 255) << 8) | (((82) & 255) << 16) | (((117) & 255) << 24), ((110) & 255) | (((32) & 255) << 8) | (((87) & 255) << 16) | (((80) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 410, ((32) & 255) | (((112) & 255) << 8) | (((114) & 255) << 16) | (((101) & 255) << 24), ((99) & 255) | (((111) & 255) << 8) | (((110) & 255) << 16) | (((100) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 418, ((105) & 255) | (((116) & 255) << 8) | (((105) & 255) << 16) | (((111) & 255) << 24), ((110) & 255) | (((32) & 255) << 8) | (((115) & 255) << 16) | (((121) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 426, ((110) & 255) | (((116) & 255) << 8) | (((104) & 255) << 16) | (((101) & 255) << 24), ((115) & 255) | (((105) & 255) << 8) | (((115) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 434, ((40) & 255) | (((103) & 255) << 8) | (((115) & 255) << 16) | (((95) & 255) << 24), ((110) & 255) | (((97) & 255) << 8) | (((116) & 255) << 16) | (((105) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 442, ((118) & 255) | (((101) & 255) << 8) | (((95) & 255) << 16) | (((119) & 255) << 24), ((112) & 255) | (((95) & 255) << 8) | (((114) & 255) << 16) | (((101) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 450, ((112) & 255) | (((97) & 255) << 8) | (((105) & 255) << 16) | (((114) & 255) << 24), ((95) & 255) | (((99) & 255) << 8) | (((111) & 255) << 16) | (((114) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 458, ((101) & 255) | (((46) & 255) << 8) | (((101) & 255) << 16) | (((108) & 255) << 24), ((102) & 255) | (((41) & 255) << 8) | (((32) & 255) << 16) | (((97) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 466, ((102) & 255) | (((116) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24), ((32) & 255) | (((97) & 255) << 8) | (((117) & 255) << 16) | (((116) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 474, ((111) & 255) | (((102) & 255) << 8) | (((105) & 255) << 16) | (((120) & 255) << 24), ((10) & 255) | (((0) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24));

/// Helper function init_usage_6 handling init usage 6.
fn init_usage_6(u:int) -> int =
  // "  --deterministic Zero elapsedUs for reproducible JSON output\n" (62)
  w22_gs_autofix_283134_ps8(u, 479, ((32) & 255) | (((32) & 255) << 8) | (((45) & 255) << 16) | (((45) & 255) << 24), ((100) & 255) | (((101) & 255) << 8) | (((116) & 255) << 16) | (((101) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 487, ((114) & 255) | (((109) & 255) << 8) | (((105) & 255) << 16) | (((110) & 255) << 24), ((105) & 255) | (((115) & 255) << 8) | (((116) & 255) << 16) | (((105) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 495, ((99) & 255) | (((32) & 255) << 8) | (((90) & 255) << 16) | (((101) & 255) << 24), ((114) & 255) | (((111) & 255) << 8) | (((32) & 255) << 16) | (((101) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 503, ((108) & 255) | (((97) & 255) << 8) | (((112) & 255) << 16) | (((115) & 255) << 24), ((101) & 255) | (((100) & 255) << 8) | (((85) & 255) << 16) | (((115) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 511, ((32) & 255) | (((102) & 255) << 8) | (((111) & 255) << 16) | (((114) & 255) << 24), ((32) & 255) | (((114) & 255) << 8) | (((101) & 255) << 16) | (((112) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 519, ((114) & 255) | (((111) & 255) << 8) | (((100) & 255) << 16) | (((117) & 255) << 24), ((99) & 255) | (((105) & 255) << 8) | (((98) & 255) << 16) | (((108) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 527, ((101) & 255) | (((32) & 255) << 8) | (((74) & 255) << 16) | (((83) & 255) << 24), ((79) & 255) | (((78) & 255) << 8) | (((32) & 255) << 16) | (((111) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 535, ((117) & 255) | (((116) & 255) << 8) | (((112) & 255) << 16) | (((117) & 255) << 24), ((116) & 255) | (((10) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24));

/// Helper function init_usage_7 handling init usage 7.
fn init_usage_7(u:int) -> int =
  // "  --max-passes N  Limit kernel autofix iterations (default: 40)\n" (64)
  w22_gs_autofix_283134_ps8(u, 541, ((32) & 255) | (((32) & 255) << 8) | (((45) & 255) << 16) | (((45) & 255) << 24), ((109) & 255) | (((97) & 255) << 8) | (((120) & 255) << 16) | (((45) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 549, ((112) & 255) | (((97) & 255) << 8) | (((115) & 255) << 16) | (((115) & 255) << 24), ((101) & 255) | (((115) & 255) << 8) | (((32) & 255) << 16) | (((78) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 557, ((32) & 255) | (((32) & 255) << 8) | (((76) & 255) << 16) | (((105) & 255) << 24), ((109) & 255) | (((105) & 255) << 8) | (((116) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 565, ((107) & 255) | (((101) & 255) << 8) | (((114) & 255) << 16) | (((110) & 255) << 24), ((101) & 255) | (((108) & 255) << 8) | (((32) & 255) << 16) | (((97) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 573, ((117) & 255) | (((116) & 255) << 8) | (((111) & 255) << 16) | (((102) & 255) << 24), ((105) & 255) | (((120) & 255) << 8) | (((32) & 255) << 16) | (((105) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 581, ((116) & 255) | (((101) & 255) << 8) | (((114) & 255) << 16) | (((97) & 255) << 24), ((116) & 255) | (((105) & 255) << 8) | (((111) & 255) << 16) | (((110) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 589, ((115) & 255) | (((32) & 255) << 8) | (((40) & 255) << 16) | (((100) & 255) << 24), ((101) & 255) | (((102) & 255) << 8) | (((97) & 255) << 16) | (((117) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 597, ((108) & 255) | (((116) & 255) << 8) | (((58) & 255) << 16) | (((32) & 255) << 24), ((52) & 255) | (((48) & 255) << 8) | (((41) & 255) << 16) | (((10) & 255) << 24));

/// Helper function init_usage_8 handling init usage 8.
fn init_usage_8(u:int) -> int =
  // "  --build         Rebuild pure-GS classifier and zero-libc authoring/WP ELF64 kernels\n" (86)
  w22_gs_autofix_283134_ps8(u, 605, ((32) & 255) | (((32) & 255) << 8) | (((45) & 255) << 16) | (((45) & 255) << 24), ((98) & 255) | (((117) & 255) << 8) | (((105) & 255) << 16) | (((108) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 613, ((100) & 255) | (((32) & 255) << 8) | (((32) & 255) << 16) | (((32) & 255) << 24), ((32) & 255) | (((32) & 255) << 8) | (((32) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 621, ((32) & 255) | (((32) & 255) << 8) | (((82) & 255) << 16) | (((101) & 255) << 24), ((98) & 255) | (((117) & 255) << 8) | (((105) & 255) << 16) | (((108) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 629, ((100) & 255) | (((32) & 255) << 8) | (((112) & 255) << 16) | (((117) & 255) << 24), ((114) & 255) | (((101) & 255) << 8) | (((45) & 255) << 16) | (((71) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 637, ((83) & 255) | (((32) & 255) << 8) | (((99) & 255) << 16) | (((108) & 255) << 24), ((97) & 255) | (((115) & 255) << 8) | (((115) & 255) << 16) | (((105) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 645, ((102) & 255) | (((105) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24), ((32) & 255) | (((97) & 255) << 8) | (((110) & 255) << 16) | (((100) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 653, ((32) & 255) | (((122) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24), ((111) & 255) | (((45) & 255) << 8) | (((108) & 255) << 16) | (((105) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 661, ((98) & 255) | (((99) & 255) << 8) | (((32) & 255) << 16) | (((97) & 255) << 24), ((117) & 255) | (((116) & 255) << 8) | (((104) & 255) << 16) | (((111) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 669, ((114) & 255) | (((105) & 255) << 8) | (((110) & 255) << 16) | (((103) & 255) << 24), ((47) & 255) | (((87) & 255) << 8) | (((80) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 677, ((69) & 255) | (((76) & 255) << 8) | (((70) & 255) << 16) | (((54) & 255) << 24), ((52) & 255) | (((32) & 255) << 8) | (((107) & 255) << 16) | (((101) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 685, ((114) & 255) | (((110) & 255) << 8) | (((101) & 255) << 16) | (((108) & 255) << 24), ((115) & 255) | (((10) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24));

/// Helper function init_usage_9 handling init usage 9.
fn init_usage_9(u:int) -> int =
  // "  --selftest      Run built-in selftests on both zero-libc ELF64 kernels\n" (73)
  w22_gs_autofix_283134_ps8(u, 691, ((32) & 255) | (((32) & 255) << 8) | (((45) & 255) << 16) | (((45) & 255) << 24), ((115) & 255) | (((101) & 255) << 8) | (((108) & 255) << 16) | (((102) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 699, ((116) & 255) | (((101) & 255) << 8) | (((115) & 255) << 16) | (((116) & 255) << 24), ((32) & 255) | (((32) & 255) << 8) | (((32) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 707, ((32) & 255) | (((32) & 255) << 8) | (((82) & 255) << 16) | (((117) & 255) << 24), ((110) & 255) | (((32) & 255) << 8) | (((98) & 255) << 16) | (((117) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 715, ((105) & 255) | (((108) & 255) << 8) | (((116) & 255) << 16) | (((45) & 255) << 24), ((105) & 255) | (((110) & 255) << 8) | (((32) & 255) << 16) | (((115) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 723, ((101) & 255) | (((108) & 255) << 8) | (((102) & 255) << 16) | (((116) & 255) << 24), ((101) & 255) | (((115) & 255) << 8) | (((116) & 255) << 16) | (((115) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 731, ((32) & 255) | (((111) & 255) << 8) | (((110) & 255) << 16) | (((32) & 255) << 24), ((98) & 255) | (((111) & 255) << 8) | (((116) & 255) << 16) | (((104) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 739, ((32) & 255) | (((122) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24), ((111) & 255) | (((45) & 255) << 8) | (((108) & 255) << 16) | (((105) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 747, ((98) & 255) | (((99) & 255) << 8) | (((32) & 255) << 16) | (((69) & 255) << 24), ((76) & 255) | (((70) & 255) << 8) | (((54) & 255) << 16) | (((52) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 755, ((32) & 255) | (((107) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24), ((110) & 255) | (((101) & 255) << 8) | (((108) & 255) << 16) | (((115) & 255) << 24)) +
  w22_gs_autofix_283134_ps1(u, 763, 10) +
  // "  --classify      Print pure-GS gs_authoring_kernel.elf bitmask signal for input\n" (81)
  w22_gs_autofix_283134_ps8(u, 764, ((32) & 255) | (((32) & 255) << 8) | (((45) & 255) << 16) | (((45) & 255) << 24), ((99) & 255) | (((108) & 255) << 8) | (((97) & 255) << 16) | (((115) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 772, ((115) & 255) | (((105) & 255) << 8) | (((102) & 255) << 16) | (((121) & 255) << 24), ((32) & 255) | (((32) & 255) << 8) | (((32) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 780, ((32) & 255) | (((32) & 255) << 8) | (((80) & 255) << 16) | (((114) & 255) << 24), ((105) & 255) | (((110) & 255) << 8) | (((116) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 788, ((112) & 255) | (((117) & 255) << 8) | (((114) & 255) << 16) | (((101) & 255) << 24), ((45) & 255) | (((71) & 255) << 8) | (((83) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 796, ((103) & 255) | (((115) & 255) << 8) | (((95) & 255) << 16) | (((97) & 255) << 24), ((117) & 255) | (((116) & 255) << 8) | (((104) & 255) << 16) | (((111) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 804, ((114) & 255) | (((105) & 255) << 8) | (((110) & 255) << 16) | (((103) & 255) << 24), ((95) & 255) | (((107) & 255) << 8) | (((101) & 255) << 16) | (((114) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 812, ((110) & 255) | (((101) & 255) << 8) | (((108) & 255) << 16) | (((46) & 255) << 24), ((101) & 255) | (((108) & 255) << 8) | (((102) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 820, ((98) & 255) | (((105) & 255) << 8) | (((116) & 255) << 16) | (((109) & 255) << 24), ((97) & 255) | (((115) & 255) << 8) | (((107) & 255) << 16) | (((32) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 828, ((115) & 255) | (((105) & 255) << 8) | (((103) & 255) << 16) | (((110) & 255) << 24), ((97) & 255) | (((108) & 255) << 8) | (((32) & 255) << 16) | (((102) & 255) << 24)) +
  w22_gs_autofix_283134_ps8(u, 836, ((111) & 255) | (((114) & 255) << 8) | (((32) & 255) << 16) | (((105) & 255) << 24), ((110) & 255) | (((112) & 255) << 8) | (((117) & 255) << 16) | (((116) & 255) << 24)) +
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
  let err = buf_u64(ctx, 272) in
  (err != 0 || i >= argc) ? i :
  let s = buf_u64(ctx, 0) in
  let skip = buf_u64(ctx, 280) in
  skip != 0 ? (let u = buf_set_u64(ctx, 280, 0) in i + 1 + (u & 0)) :
  let a = cli_argv_ptr(i) in
  w22_gs_autofix_283134_cstreq(a, s + O_f_json()) == 1 ? (let u = buf_set_u64(ctx, 200, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + O_f_check()) == 1 ? (let u = buf_set_u64(ctx, 208, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + O_f_repair()) == 1 ? (let u = buf_set_u64(ctx, 216, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + O_f_det()) == 1 ? (let u = buf_set_u64(ctx, 224, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + O_f_build()) == 1 ? (let u = buf_set_u64(ctx, 232, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + w22_gs_autofix_283134_O_f_self()) == 1 ? (let u = buf_set_u64(ctx, 240, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + O_f_cls()) == 1 ? (let u = buf_set_u64(ctx, 248, 1) in i + 1 + (u & 0)) :
  w22_gs_autofix_283134_cstreq(a, s + O_f_maxp()) == 1 ? (
    (i + 1 >= argc) ? (
      let e = emit_c(2, s + O_m_miss_mp()) in
      let u = buf_set_u64(ctx, 272, 2) in
      i + 1 + ((e + u) & 0)
    ) : (
      let _u1 = buf_set_u64(ctx, 256, cli_argv_ptr(i + 1)) in
      let _u2 = buf_set_u64(ctx, 280, 1) in
      i + 1 + ((ctx + ctx) & 0)
    )
  ) :
  (w22_gs_autofix_283134_cstreq(a, s + w22_gs_autofix_283134_O_f_h()) == 1 || w22_gs_autofix_283134_cstreq(a, s + w22_gs_autofix_283134_O_f_help()) == 1) ? (
    let e = emit_c(1, s + w22_gs_autofix_283134_O_usage()) in
    let u = buf_set_u64(ctx, 272, 1) in
    i + 1 + ((e + u) & 0)
  ) :
  w22_gs_autofix_283134_cstreq(a, s + O_dash()) == 1 ? (let u = buf_set_u64(ctx, 264, a) in i + 1 + (u & 0)) :
  c_b(a, 0) == 45 ? (
    let e1 = emit_c(2, s + O_m_unk()) in
    let e2 = emit_c(2, a) in
    let e3 = emit_c(2, s + w22_gs_autofix_283134_O_nl()) in
    let u = buf_set_u64(ctx, 272, 2) in
    i + 1 + ((e1 + e2 + e3 + u) & 0)
  ) :
  (let u = buf_set_u64(ctx, 264, a) in i + 1 + (u & 0));

// Helper to append base + rel into dst
/// Apply autofix transformation for gs autofix 283134 join path.
fn w22_gs_autofix_283134_join_path(dst:int, base:int, rel:int) -> int =
  let n1 = w22_gs_autofix_283134_cappend(dst, 0, base) in
  w22_gs_autofix_283134_cappend(dst, n1, rel);

// Helper to build <tmpdir>/gs-af-<pid><suffix> into dst
/// Helper function make_tmp handling make tmp.
fn make_tmp(dst:int, s:int, pid:int, sc:int, suffix:int) -> int =
  let n1 = w22_gs_autofix_283134_cappend(dst, 0, s + w22_gs_autofix_283134_O_tmp_pfx()) in
  let n2 = fmt_u64(dst, n1, pid, sc) in
  w22_gs_autofix_283134_cappend(dst, n2, suffix);

// Helper to build argv for auth_core: --autofix [--deterministic] [--max-passes N] [--json] <in_file>
/// Helper function build_auth_av handling build auth av.
fn build_auth_av(av:int, ctx:int, add_json:int, in_file:int) -> int =
  let s = buf_u64(ctx, 0) in
  let acore = buf_u64(ctx, 64) in
  let det = buf_u64(ctx, 224) in
  let mp = buf_u64(ctx, 256) in
  let u0 = buf_set_u64(av, 0, acore) + buf_set_u64(av, 8, s + O_f_afix()) in
  let idx1 = 2 + (u0 & 0) in
  let idx2 = det == 1 ? (let u = buf_set_u64(av, idx1 * 8, s + O_f_det()) in idx1 + 1 + (u & 0)) : idx1 in
  let idx3 = mp != 0 ? (
    let u = buf_set_u64(av, idx2 * 8, s + O_f_maxp()) + buf_set_u64(av, (idx2 + 1) * 8, mp) in
    idx2 + 2 + (u & 0)
  ) : idx2 in
  let idx4 = add_json == 1 ? (let u = buf_set_u64(av, idx3 * 8, s + O_f_json()) in idx3 + 1 + (u & 0)) : idx3 in
  let uf = buf_set_u64(av, idx4 * 8, in_file) + buf_set_u64(av, (idx4 + 1) * 8, 0) in
  idx4 + (uf & 0);

// Pack bytes into u64 len + i32le per byte
/// Execute one iteration step for pack k.
fn pack_k_step(i:int, k:int, dst:int, src:int, len:int) -> int =
  i >= len ? i : (let u = bslice_put_u32_le_ret(dst, 8 + i * 4, c_b(src, i)) in i + 1 + (u & 0));

/// Helper function run_cleanup handling run cleanup.
effect(unlinkat) fn run_cleanup(ctx:int) -> int =
  let u1 = sys_unlinkat(0 - 100, buf_u64(ctx, 96), 0) in
  let u2 = sys_unlinkat(0 - 100, buf_u64(ctx, 104), 0) in
  let u3 = sys_unlinkat(0 - 100, buf_u64(ctx, 112), 0) in
  let u4 = sys_unlinkat(0 - 100, buf_u64(ctx, 120), 0) in
  let u5 = sys_unlinkat(0 - 100, buf_u64(ctx, 128), 0) in
  let u6 = sys_unlinkat(0 - 100, buf_u64(ctx, 136), 0) in
  (u1 + u2 + u3 + u4 + u5 + u6) & 0;

/// Format and emit emit file to stdout.
fn emit_file(path:int, buf:int, cap:int) -> int =
  let n = w24_fio_read_file(path, buf, cap) in
  n <= 0 ? 0 : w24_fio_wr_all(1, buf, n);

/// Helper function afx_run_build handling afx run build.
fn afx_run_build(ctx:int) -> int =
  let s = buf_u64(ctx, 0) in
  let av = buf_u64(ctx, 24) in
  let ev = buf_u64(ctx, 32) in
  let stp = buf_u64(ctx, 16) in
  let comp = buf_u64(ctx, 88) in
  let u1 =
    buf_set_u64(av, 0, comp) +
    buf_set_u64(av, 8, s + O_p_bsh()) +
    buf_set_u64(av, 16, buf_u64(ctx, 48)) +
    buf_set_u64(av, 24, buf_u64(ctx, 56)) +
    buf_set_u64(av, 32, s + w22_gs_autofix_283134_O_f_reg()) +
    buf_set_u64(av, 40, s + O_one()) +
    buf_set_u64(av, 48, s + w22_gs_autofix_283134_O_f_scl()) +
    buf_set_u64(av, 56, s + O_zero()) +
    buf_set_u64(av, 64, 0) in
  spawn_io(comp + (u1 & 0), av, ev, stp, 0, 0);

/// Run verification check for autofix run selftest.
fn w34_autofix_run_selftest(ctx:int) -> int =
  let s = buf_u64(ctx, 0) in
  let av = buf_u64(ctx, 24) in
  let ev = buf_u64(ctx, 32) in
  let stp = buf_u64(ctx, 16) in
  let acore = buf_u64(ctx, 64) in
  let wcore = buf_u64(ctx, 72) in
  file_exists(acore) == 0 ? (
    let e = emit_c(2, s + O_m_miss()) + emit_c(2, acore) + emit_c(2, s + w22_gs_autofix_283134_O_nl()) in 1 + (e & 0)
  ) :
  file_exists(wcore) == 0 ? (
    let e = emit_c(2, s + O_m_miss()) + emit_c(2, wcore) + emit_c(2, s + w22_gs_autofix_283134_O_nl()) in 1 + (e & 0)
  ) :
  let u1 = buf_set_u64(av, 0, acore) + buf_set_u64(av, 8, s + w22_gs_autofix_283134_O_f_self()) + buf_set_u64(av, 16, 0) in
  let rc1 = spawn_io(acore + (u1 & 0), av, ev, stp, 0, 0) in
  rc1 != 0 ? rc1 :
  let u2 = buf_set_u64(av, 0, wcore) + buf_set_u64(av, 8, s + w22_gs_autofix_283134_O_f_self()) + buf_set_u64(av, 16, 0) in
  spawn_io(wcore + (u2 & 0), av, ev, stp, 0, 0);

/// Helper function run_classify handling run classify.
fn run_classify(ctx:int, in_len:int) -> int =
  let s = buf_u64(ctx, 0) in
  let sc = buf_u64(ctx, 8) in
  let av = buf_u64(ctx, 24) in
  let ev = buf_u64(ctx, 32) in
  let stp = buf_u64(ctx, 16) in
  let kelf = buf_u64(ctx, 56) in
  file_exists(kelf) == 0 ? (
    let e = emit_c(2, s + O_m_misse()) + emit_c(2, kelf) + emit_c(2, s + w22_gs_autofix_283134_O_nl()) in 1 + (e & 0)
  ) :
  let k_len = in_len > 65536 ? 65536 : (in_len < 0 ? 0 : in_len) in
  let buf_in = buf_u64(ctx, 144) in
  let buf_k = buf_u64(ctx, 160) in
  let p_kin = buf_u64(ctx, 104) in
  let p_kout = buf_u64(ctx, 112) in
  let _u1 = buf_set_u64(buf_k, 0, k_len) in
  let pk = k_len > 0 ? iterate(pack_k_step, k_len, 0, buf_k, buf_in, k_len) : 0 in
  let wk = w24_fio_write_file(p_kin + ((buf_k + pk) & 0), buf_k, 8 + k_len * 4) in
  let u = buf_set_u64(av, 0, kelf + (wk & 0)) + buf_set_u64(av, 8, 0) in
  let _dn = buf_set_u64(ev, 8, s + w22_gs_autofix_283134_O_devnull()) in
  let rc = spawn_quiet_err(kelf + (u & 0), av, ev, stp, p_kin, p_kout + (_dn & 0)) in
  let nb = rc == 0 ? w24_fio_read_file(p_kout, sc + 128, 16) : 0 in
  let sig = nb >= 8 ? buf_u64(sc + 128, 0) : 0 in
  let e1 = emit_c(1, s + O_m_ksig()) in
  let e2 = w22_gs_autofix_283134_emit_i64(1, sig, sc + (e1 & 0)) in
  let e3 = emit_c(1, s + w22_gs_autofix_283134_O_nl() + (e2 & 0)) in
  0 + (e3 & 0);

/// Apply autofix transformation for run repair.
fn run_repair(ctx:int) -> int =
  let s = buf_u64(ctx, 0) in
  let av = buf_u64(ctx, 24) in
  let ev = buf_u64(ctx, 32) in
  let stp = buf_u64(ctx, 16) in
  let acore = buf_u64(ctx, 64) in
  let wcore = buf_u64(ctx, 72) in
  let p_in = buf_u64(ctx, 96) in
  let p_norm = buf_u64(ctx, 120) in
  let p_wp = buf_u64(ctx, 128) in
  let json_m = buf_u64(ctx, 200) in
  let check_m = buf_u64(ctx, 208) in
  let buf_in = buf_u64(ctx, 144) in
  let buf_cmp = buf_u64(ctx, 152) in
  file_exists(wcore) == 0 ? (
    let e = emit_c(2, s + O_m_misse()) + emit_c(2, wcore) + emit_c(2, s + w22_gs_autofix_283134_O_nl()) in 1 + (e & 0)
  ) :
  let ba = build_auth_av(av, ctx, 0, p_in) in
  let auth_rc = spawn_io(acore + (ba & 0), av, ev, stp, 0, p_norm) in
  json_m == 1 ? (
    let u = buf_set_u64(av, 0, wcore + (auth_rc & 0)) + buf_set_u64(av, 8, s + O_f_json()) + buf_set_u64(av, 16, p_norm) + buf_set_u64(av, 24, 0) in
    spawn_io(wcore + (u & 0), av, ev, stp, 0, 0)
  ) :
  let u = buf_set_u64(av, 0, wcore + (auth_rc & 0)) + buf_set_u64(av, 8, s + O_f_emit()) + buf_set_u64(av, 16, p_norm) + buf_set_u64(av, 24, 0) in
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
  let av = buf_u64(ctx, 24) in
  let ev = buf_u64(ctx, 32) in
  let stp = buf_u64(ctx, 16) in
  let acore = buf_u64(ctx, 64) in
  let p_in = buf_u64(ctx, 96) in
  let p_out = buf_u64(ctx, 136) in
  let json_m = buf_u64(ctx, 200) in
  let check_m = buf_u64(ctx, 208) in
  let buf_in = buf_u64(ctx, 144) in
  let buf_cmp = buf_u64(ctx, 152) in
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
  let s = buf_u64(ctx, 0) in
  let acore = buf_u64(ctx, 64) in
  let cls_m = buf_u64(ctx, 248) in
  let rep_m = buf_u64(ctx, 216) in
  let tgt_raw = buf_u64(ctx, 264) in
  let tgt = tgt_raw == 0 ? (s + O_dash()) : tgt_raw in
  let p_in = buf_u64(ctx, 96) in
  let buf_in = buf_u64(ctx, 144) in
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
    buf_set_u64(ctx, 0, s) + buf_set_u64(ctx, 8, arena + 3072) + buf_set_u64(ctx, 16, arena + 4096) +
    buf_set_u64(ctx, 24, arena + 4128) + buf_set_u64(ctx, 32, arena + 4384) + buf_set_u64(ctx, 40, arena + 6496) +
    buf_set_u64(ctx, 48, arena + 7520) + buf_set_u64(ctx, 56, arena + 8544) + buf_set_u64(ctx, 64, arena + 9568) +
    buf_set_u64(ctx, 72, arena + 10592) + buf_set_u64(ctx, 80, arena + 11616) + buf_set_u64(ctx, 88, arena + 12640) in
  let u2 =
    buf_set_u64(ctx, 96, arena + 13664) + buf_set_u64(ctx, 104, arena + 13920) + buf_set_u64(ctx, 112, arena + 14176) +
    buf_set_u64(ctx, 120, arena + 14432) + buf_set_u64(ctx, 128, arena + 14688) + buf_set_u64(ctx, 136, arena + 14944) +
    buf_set_u64(ctx, 144, arena + 16384) + buf_set_u64(ctx, 152, arena + 1064960) + buf_set_u64(ctx, 160, arena + 2113536) in
  ctx + ((u0 + u1 + u2) & 0);

/// Write or encode gs autofix 283134 setup paths.
fn w22_gs_autofix_283134_setup_paths(ctx:int, arena:int) -> int =
  let s = buf_u64(ctx, 0) in
  let sc = buf_u64(ctx, 8) in
  let d1 = w22_gs_autofix_283134_dirname_of(arena + 4448, cli_argv_ptr(0)) in
  let d2 = w22_gs_autofix_283134_dirname_of(arena + 5472, d1) in
  let d3 = w22_gs_autofix_283134_dirname_of(arena + 6496, d2) in
  let jp =
    w22_gs_autofix_283134_join_path(buf_u64(ctx, 48), d3, s + O_p_ksrc()) +
    w22_gs_autofix_283134_join_path(buf_u64(ctx, 56), d3, s + O_p_kelf()) +
    w22_gs_autofix_283134_join_path(buf_u64(ctx, 64), d3, s + O_p_acore()) +
    w22_gs_autofix_283134_join_path(buf_u64(ctx, 72), d3, s + O_p_wcore()) +
    w22_gs_autofix_283134_join_path(buf_u64(ctx, 80), d3, s + O_p_bsh()) +
    w22_gs_autofix_283134_join_path(buf_u64(ctx, 88), d3, s + w22_gs_autofix_283134_O_p_comp()) in
  let pid = sys_getpid() + (jp & 0) in
  make_tmp(buf_u64(ctx, 96), s, pid, sc, s + O_tmp_in()) +
  make_tmp(buf_u64(ctx, 104), s, pid, sc, s + O_tmp_kin()) +
  make_tmp(buf_u64(ctx, 112), s, pid, sc, s + O_tmp_kout()) +
  make_tmp(buf_u64(ctx, 120), s, pid, sc, s + O_tmp_norm()) +
  make_tmp(buf_u64(ctx, 128), s, pid, sc, s + O_tmp_wp()) +
  make_tmp(buf_u64(ctx, 136), s, pid, sc, s + O_tmp_out());

/// Entry point for gs_autofix CLI.
effect(openat, read, write, close, unlinkat, pipe2, dup2, fork, execve, wait4, getpid, mmap, exit_group)
fn main(argc_in:int) -> int =
  let arena = sys_mmap_rw(2621440) in
  let ctx = w22_gs_autofix_283134_setup_ctx(arena) in
  let tp = w22_gs_autofix_283134_setup_paths(ctx, arena) in
  let argc = cli_argc() + ((tp + argc_in) & 0) in
  let _p = iterate(w22_gs_autofix_283134_parse_step, 128, 1, ctx, argc) in
  let err = buf_u64(ctx, 272 + (_p & 0)) in
  err == 1 ? 0 :
  err != 0 ? err :
  let build_m = buf_u64(ctx, 232) in
  let self_m = buf_u64(ctx, 240) in
  let cls_m = buf_u64(ctx, 248) in
  let tgt_raw = buf_u64(ctx, 264) in
  let brc = build_m == 1 ? afx_run_build(ctx) : 0 in
  brc != 0 ? brc :
  (build_m == 1 && tgt_raw == 0 && self_m == 0 && cls_m == 0) ? 0 :
  let src = self_m == 1 ? w34_autofix_run_selftest(ctx) : 0 in
  src != 0 ? src :
  (self_m == 1 && tgt_raw == 0 && cls_m == 0) ? 0 :
  run_main_work(ctx);
