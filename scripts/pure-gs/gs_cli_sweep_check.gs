import "std/slice.gs"

// Pure-GS zero-libc CLI Sweep Differential Parity Orchestrator (scripts/pure-gs/gs_cli_sweep_check.elf).
// Replaces scripts/gs-cli-sweep-check.sh with standalone deterministic ELF64 (0 libc, 0 sh).
// Invokes scripts/pure-gs/gs_build_cli.elf directly (fixing the legacy `sh -n gs_build_cli.elf` bug).
//
// Usage:
//   gs_cli_sweep_check.elf --selftest
//   gs_cli_sweep_check.elf <dir> [--args "--selftest"] [--require-cli] [--limit N] [--no-fast-launcher]

/// W22 gs cli sweep check 9c27ee c b (p, i) -> int.
fn w22_gs_cli_sweep_check_9c27ee_c_b(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Wb (p, i, v) -> int.
fn wb(p:int, i:int, v:int) -> int =
  let rc = buf_set_byte(p, i, v & 255) in (rc >= 0) ? p : p;
/// W22 gs cli sweep check 9c27ee load i32 (p) -> int.
fn w22_gs_cli_sweep_check_9c27ee_load_i32(p:int) -> int = bslice_get_u32_le(p, 0);

// ---- Basic C-string helpers ----
/// W29 cli sweep cstrlen step (i, k, p) -> int.
fn w29_cli_sweep__cstrlen_step(i:int, k:int, p:int) -> int = w22_gs_cli_sweep_check_9c27ee_c_b(p, i) == 0 ? i : i + 1;
/// W29 cli sweep cstrlen (p) -> int.
fn w29_cli_sweep__cstrlen(p:int) -> int = p == 0 ? 0 : iterate(w29_cli_sweep__cstrlen_step, 4096, 0, p);

/// W22 gs cli sweep check 9c27ee cstreq step (st, k, a, b) -> int.
fn w22_gs_cli_sweep_check_9c27ee_cstreq_step(st:int, k:int, a:int, b:int) -> int =
  st < 0 ? st :
  let ca = w22_gs_cli_sweep_check_9c27ee_c_b(a, st) in
  let cb = w22_gs_cli_sweep_check_9c27ee_c_b(b, st) in
  ca != cb ? (0 - 1) : (ca == 0 ? (0 - 2) : st + 1);
/// W22 gs cli sweep check 9c27ee cstreq (a, b) -> int.
fn w22_gs_cli_sweep_check_9c27ee_cstreq(a:int, b:int) -> int =
  let r = iterate(w22_gs_cli_sweep_check_9c27ee_cstreq_step, 4096, 0, a, b) in r == (0 - 2) ? 1 : 0;

/// W22 gs cli sweep check 9c27ee cpy step (i, k, dst, src, n) -> int.
fn w22_gs_cli_sweep_check_9c27ee_cpy_step(i:int, k:int, dst:int, src:int, n:int) -> int =
  i >= n ? i : (let u = wb(dst, i, w22_gs_cli_sweep_check_9c27ee_c_b(src, i)) in i + 1 + (u & 0));
/// W22 gs cli sweep check 9c27ee cpy (dst, src, n) -> int.
fn w22_gs_cli_sweep_check_9c27ee_cpy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(w22_gs_cli_sweep_check_9c27ee_cpy_step, n, 0, dst, src, n);

/// W22 gs cli sweep check 9c27ee ccat step (i, k, dst, off, src) -> int.
fn w22_gs_cli_sweep_check_9c27ee_ccat_step(i:int, k:int, dst:int, off:int, src:int) -> int =
  i < 0 ? i :
  let c = w22_gs_cli_sweep_check_9c27ee_c_b(src, i) in
  let u = wb(dst, off + i, c) in
  c == 0 ? (0 - 1 - i) : i + 1 + (u & 0);
/// W22 gs cli sweep check 9c27ee cappend (dst, off, src) -> int.
fn w22_gs_cli_sweep_check_9c27ee_cappend(dst:int, off:int, src:int) -> int =
  let r = iterate(w22_gs_cli_sweep_check_9c27ee_ccat_step, 4096, 0, dst, off, src) in
  r < 0 ? (off + (0 - 1 - r)) : off + r;

/// W22 gs cli sweep check 9c27ee join path (dst, base, rel) -> int.
fn w22_gs_cli_sweep_check_9c27ee_join_path(dst:int, base:int, rel:int) -> int =
  let n1 = w22_gs_cli_sweep_check_9c27ee_cappend(dst, 0, base) in
  w22_gs_cli_sweep_check_9c27ee_cappend(dst, n1, rel);

// ---- Unsigned integer parse & format ----
/// W22 gs cli sweep check 9c27ee fmt u64 rev (st, k, buf) -> int.
fn w22_gs_cli_sweep_check_9c27ee_fmt_u64_rev(st:int, k:int, buf:int) -> int =
  let cur = st >> 16 in
  let len = st & 65535 in
  (cur == 0 && len > 0) ? st :
  let d = cur % 10 in
  let u = wb(buf, len, 48 + d) in
  (((cur / 10) << 16) | (len + 1)) + (u & 0);
/// W22 gs cli sweep check 9c27ee cpy rev step (i, k, dst, tmp, len) -> int.
fn w22_gs_cli_sweep_check_9c27ee_cpy_rev_step(i:int, k:int, dst:int, tmp:int, len:int) -> int =
  i >= len ? i : (let u = wb(dst, i, w22_gs_cli_sweep_check_9c27ee_c_b(tmp, len - 1 - i)) in i + 1 + (u & 0));
/// W22 gs cli sweep check 9c27ee fmt u64 (dst, off, v, tmp) -> int.
fn w22_gs_cli_sweep_check_9c27ee_fmt_u64(dst:int, off:int, v:int, tmp:int) -> int =
  v == 0 ? (let u = wb(dst, off, 48) in let z = wb(dst, off + 1, 0) in off + 1 + ((u + z) & 0)) :
  let st = iterate(w22_gs_cli_sweep_check_9c27ee_fmt_u64_rev, 24, (v << 16), tmp) in
  let len = st & 65535 in
  let u = iterate(w22_gs_cli_sweep_check_9c27ee_cpy_rev_step, len, 0, dst + off, tmp, len) in
  let z = wb(dst, off + len, 0) in
  off + len + ((u + z) & 0);

/// W22 gs cli sweep check 9c27ee parse u64 step (st, k, p) -> int.
fn w22_gs_cli_sweep_check_9c27ee_parse_u64_step(st:int, k:int, p:int) -> int =
  st < 0 ? st :
  let idx = st >> 32 in
  let acc = st & 4294967295 in
  let c = w22_gs_cli_sweep_check_9c27ee_c_b(p, idx) in
  c == 0 ? st :
  (c >= 48 && c <= 57) ? (((idx + 1) << 32) | (acc * 10 + (c - 48))) :
  (0 - 1);
/// W22 gs cli sweep check 9c27ee parse u64 (p) -> int.
fn w22_gs_cli_sweep_check_9c27ee_parse_u64(p:int) -> int =
  (p == 0 || w22_gs_cli_sweep_check_9c27ee_c_b(p, 0) == 0) ? 0 :
  let st = iterate(w22_gs_cli_sweep_check_9c27ee_parse_u64_step, 16, 0, p) in
  st < 0 ? 0 : (st & 4294967295);

// ---- Substring search for "--cli" in buffer ----
/// Check if cli at (buf, i) -> int.
fn has_cli_at(buf:int, i:int) -> int =
  (w22_gs_cli_sweep_check_9c27ee_c_b(buf, i) == 45 && w22_gs_cli_sweep_check_9c27ee_c_b(buf, i + 1) == 45 && w22_gs_cli_sweep_check_9c27ee_c_b(buf, i + 2) == 99 &&
   w22_gs_cli_sweep_check_9c27ee_c_b(buf, i + 3) == 108 && w22_gs_cli_sweep_check_9c27ee_c_b(buf, i + 4) == 105) ? 1 : 0;
/// Find cli step (st, k, buf, lim) -> int.
fn find_cli_step(st:int, k:int, buf:int, lim:int) -> int =
  st < 0 ? st :
  st >= lim ? st :
  has_cli_at(buf, st) == 1 ? (0 - 1) : st + 1;

// ---- I/O helpers ----
effect(fs_rw) fn wr_all_step(off:int, k:int, fd:int, buf:int, n:int) -> int =
  off >= n ? off :
  let r = sys_write(fd, buf + off, n - off) in
  r <= 0 ? n : off + r;
/// W22 gs cli sweep check 9c27ee wr all (fd, buf, n) -> int.
fn w22_gs_cli_sweep_check_9c27ee_wr_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : iterate(wr_all_step, 4096, 0, fd, buf, n);

/// W22 gs cli sweep check 9c27ee rd all step (off, k, fd, buf, cap) -> int.
fn w22_gs_cli_sweep_check_9c27ee_rd_all_step(off:int, k:int, fd:int, buf:int, cap:int) -> int =
  off >= cap ? off :
  let r = sys_read(fd, buf + off, cap - off) in
  r <= 0 ? off : off + r;
/// W22 gs cli sweep check 9c27ee rd all (fd, buf, cap) -> int.
fn w22_gs_cli_sweep_check_9c27ee_rd_all(fd:int, buf:int, cap:int) -> int =
  cap <= 0 ? 0 : iterate(w22_gs_cli_sweep_check_9c27ee_rd_all_step, 65536, 0, fd, buf, cap);

effect(mmap, fs_rw) fn emit_c(fd:int, p:int) -> int = w22_gs_cli_sweep_check_9c27ee_wr_all(fd, p, w29_cli_sweep__cstrlen(p));
/// W22 gs cli sweep check 9c27ee emit u64 (fd, v, sc) -> int.
fn w22_gs_cli_sweep_check_9c27ee_emit_u64(fd:int, v:int, sc:int) -> int =
  let n = w22_gs_cli_sweep_check_9c27ee_fmt_u64(sc, 0, v, sc + 64) in w22_gs_cli_sweep_check_9c27ee_wr_all(fd, sc, n);

/// W22 gs cli sweep check 9c27ee file exists (path) -> int.
fn w22_gs_cli_sweep_check_9c27ee_file_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 : (let c = sys_close(fd) in 1 + (c & 0));

/// Dir exists (path) -> int.
fn dir_exists(path:int) -> int =
  // O_RDONLY | O_DIRECTORY = 65536
  let fd = sys_openat(0 - 100, path, 65536, 0) in
  fd < 0 ? 0 : (let c = sys_close(fd) in 1 + (c & 0));

/// W22 gs cli sweep check 9c27ee read file (path, buf, cap) -> int.
fn w22_gs_cli_sweep_check_9c27ee_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = w22_gs_cli_sweep_check_9c27ee_rd_all(fd, buf, cap) in
  let c = sys_close(fd + (n & 0)) in
  n + (c & 0);

/// W22 gs cli sweep check 9c27ee wait rc (stp) -> int.
fn w22_gs_cli_sweep_check_9c27ee_wait_rc(stp:int) -> int =
  let w = w22_gs_cli_sweep_check_9c27ee_load_i32(stp) in
  (w & 127) == 0 ? ((w >> 8) & 255) : (128 + (w & 127));

// Spawn child with empty envp, optional stdin/stdout/stderr paths (0 = inherit).
effect(proc, mmap, fs_ro, fs_rw) fn spawn_redir(bin:int, av:int, ev:int, stp:int, in_p:int, out_p:int, err_p:int) -> int =
  let u = bslice_put_u64_le_ret(ev, 0, 0) in
  let pid = sys_fork() + (u & 0) in
  pid == 0 ? (
    let si = in_p == 0 ? 0 : (
      let fd = sys_openat(0 - 100, in_p, 131072, 0) in
      fd < 0 ? sys_exit(126) : (let d = sys_dup2(fd, 0) in sys_close(fd + (d & 0)))
    ) in
    let so = out_p == 0 ? (si & 0) : (
      let fd = sys_openat(0 - 100, out_p + (si & 0), 131649, 420) in
      fd < 0 ? sys_exit(126) : (let d = sys_dup2(fd, 1) in sys_close(fd + (d & 0)))
    ) in
    let se = err_p == 0 ? (so & 0) : (
      let fd = sys_openat(0 - 100, err_p + (so & 0), 131649, 420) in
      fd < 0 ? sys_exit(126) : (let d = sys_dup2(fd, 2) in sys_close(fd + (d & 0)))
    ) in
    let ex = sys_execve(bin + (se & 0), av, ev) in
    sys_exit(127 + (ex & 0))
  ) :
  pid < 0 ? 127 :
  let wt = sys_wait4(pid, stp, 0, 0) in
  wt <= 0 ? 127 : w22_gs_cli_sweep_check_9c27ee_wait_rc(stp);

// ---- Path dirname ----
/// W22 gs cli sweep check 9c27ee find last slash step (st, k, p) -> int.
fn w22_gs_cli_sweep_check_9c27ee_find_last_slash_step(st:int, k:int, p:int) -> int =
  let idx = st >> 16 in
  let best = (st & 65535) - 1 in
  let c = w22_gs_cli_sweep_check_9c27ee_c_b(p, idx) in
  c == 0 ? st :
  let nb = c == 47 ? idx : best in
  ((idx + 1) << 16) | (nb + 1);

/// W22 gs cli sweep check 9c27ee dirname of (dst, src) -> int.
fn w22_gs_cli_sweep_check_9c27ee_dirname_of(dst:int, src:int) -> int =
  let st = iterate(w22_gs_cli_sweep_check_9c27ee_find_last_slash_step, 4096, 0, src) in
  let best = (st & 65535) - 1 in
  best < 0 ? (let u = wb(dst, 0, 46) in let z = wb(dst, 1, 0) in dst + ((u + z) & 0)) :
  best == 0 ? (let u = wb(dst, 0, 47) in let z = wb(dst, 1, 0) in dst + ((u + z) & 0)) :
  let c = w22_gs_cli_sweep_check_9c27ee_cpy(dst, src, best) in
  let z = wb(dst, best, 0) in
  dst + ((c + z) & 0);

// ---- String table helpers ----
/// W22 gs cli sweep check 9c27ee ps1 (s, off, c0) -> int.
fn w22_gs_cli_sweep_check_9c27ee_ps1(s:int, off:int, c0:int) -> int = wb(s, off, c0);
/// W22 gs cli sweep check 9c27ee ps4 (s, off, c0, c1, ...) -> int.
fn w22_gs_cli_sweep_check_9c27ee_ps4(s:int, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  wb(s, off, c0) + wb(s, off + 1, c1) + wb(s, off + 2, c2) + wb(s, off + 3, c3);
/// W22 gs cli sweep check 9c27ee ps8 (s, off, c0, c1, ...) -> int.
fn w22_gs_cli_sweep_check_9c27ee_ps8(s:int, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  w22_gs_cli_sweep_check_9c27ee_ps4(s, off, c0, c1, c2, c3) + w22_gs_cli_sweep_check_9c27ee_ps4(s, off + 4, c4, c5, c6, c7);

// Offsets inside string table S
/// W22 gs cli sweep check 9c27ee O nl -> int.
fn w22_gs_cli_sweep_check_9c27ee_O_nl() -> int = 0;            // "\n"
/// O sp -> int.
fn O_sp() -> int = 4;            // " "
/// O dash2 -> int.
fn O_dash2() -> int = 8;         // "--"
/// W22 gs cli sweep check 9c27ee O devnull -> int.
fn w22_gs_cli_sweep_check_9c27ee_O_devnull() -> int = 16;      // "/dev/null"
/// O find -> int.
fn O_find() -> int = 32;         // "/usr/bin/find"
/// O f maxd -> int.
fn O_f_maxd() -> int = 56;       // "-maxdepth"
/// O two -> int.
fn O_two() -> int = 72;          // "2"
/// O f type -> int.
fn O_f_type() -> int = 76;       // "-type"
/// O f f -> int.
fn O_f_f() -> int = 84;          // "f"
/// O f name -> int.
fn O_f_name() -> int = 88;       // "-name"
/// O glob gs -> int.
fn O_glob_gs() -> int = 96;      // "*.gs"
/// O ext elf -> int.
fn O_ext_elf() -> int = 104;     // ".elf"
/// W22 gs cli sweep check 9c27ee O tmp pfx -> int.
fn w22_gs_cli_sweep_check_9c27ee_O_tmp_pfx() -> int = 112;     // "/tmp/gs-swp-"
/// O s list -> int.
fn O_s_list() -> int = 136;      // ".list"
/// O s cand -> int.
fn O_s_cand() -> int = 148;      // ".cand.elf"
/// O s err -> int.
fn O_s_err() -> int = 164;       // ".err"
/// O s zero -> int.
fn O_s_zero() -> int = 172;      // "0"
/// O s one -> int.
fn O_s_one() -> int = 176;       // "1"

// Flags
/// W22 gs cli sweep check 9c27ee O f help -> int.
fn w22_gs_cli_sweep_check_9c27ee_O_f_help() -> int = 184;      // "--help"
/// W22 gs cli sweep check 9c27ee O f h -> int.
fn w22_gs_cli_sweep_check_9c27ee_O_f_h() -> int = 196;         // "-h"
/// W22 gs cli sweep check 9c27ee O f self -> int.
fn w22_gs_cli_sweep_check_9c27ee_O_f_self() -> int = 204;      // "--selftest"
/// O f args -> int.
fn O_f_args() -> int = 220;      // "--args"
/// O f reqcli -> int.
fn O_f_reqcli() -> int = 232;    // "--require-cli"
/// O f limit -> int.
fn O_f_limit() -> int = 252;     // "--limit"
/// O f nofast -> int.
fn O_f_nofast() -> int = 264;    // "--no-fast-launcher"
/// O f cli -> int.
fn O_f_cli() -> int = 288;       // "--cli"
/// W22 gs cli sweep check 9c27ee O f reg -> int.
fn w22_gs_cli_sweep_check_9c27ee_O_f_reg() -> int = 296;       // "--regions"
/// W22 gs cli sweep check 9c27ee O f scl -> int.
fn w22_gs_cli_sweep_check_9c27ee_O_f_scl() -> int = 312;       // "--scalars"
/// W22 gs cli sweep check 9c27ee O f scres -> int.
fn w22_gs_cli_sweep_check_9c27ee_O_f_scres() -> int = 328;     // "--scalar-result"
/// O f exprc -> int.
fn O_f_exprc() -> int = 348;     // "--expect-rc"

// Rel paths
/// O p bcli -> int.
fn O_p_bcli() -> int = 368;      // "/gs_build_cli.elf"
/// W22 gs cli sweep check 9c27ee O p comp -> int.
fn w22_gs_cli_sweep_check_9c27ee_O_p_comp() -> int = 392;      // "/gs"

// Modes
/// O m en -> int.
fn O_m_en() -> int = 424;        // "enabled"
/// O m pend -> int.
fn O_m_pend() -> int = 436;      // "pending_s5"

// Messages
/// W22 gs cli sweep check 9c27ee O usage -> int.
fn w22_gs_cli_sweep_check_9c27ee_O_usage() -> int = 456;       // 96 bytes max
/// O msg missopt -> int.
fn O_msg_missopt() -> int = 560; // "GS_CLI_SWEEP_CHECK=FAIL reason=missing_option_value opt="
/// O msg unkopt -> int.
fn O_msg_unkopt() -> int = 624;  // "GS_CLI_SWEEP_CHECK=FAIL reason=unknown_option opt="
/// O msg missdir -> int.
fn O_msg_missdir() -> int = 688; // "GS_CLI_SWEEP_CHECK=FAIL reason=missing_dir dir="
/// O msg blocked -> int.
fn O_msg_blocked() -> int = 744; // "GS_CLI_SWEEP_CHECK=BLOCKED dir="
/// O msg blkr -> int.
fn O_msg_blkr() -> int = 784;    // " reason=cli_flag_unsupported_in_s5 cli_mode="
/// O msg done -> int.
fn O_msg_done() -> int = 840;    // "GS_CLI_SWEEP_CHECK=DONE dir="
/// O msg tot -> int.
fn O_msg_tot() -> int = 880;     // " total="
/// O msg pass -> int.
fn O_msg_pass() -> int = 892;    // " pass="
/// O msg fail -> int.
fn O_msg_fail() -> int = 904;    // " fail="
/// O msg blk -> int.
fn O_msg_blk() -> int = 916;     // " blocked_s5="
/// O msg skip -> int.
fn O_msg_skip() -> int = 936;    // " skip="
/// O msg cm -> int.
fn O_msg_cm() -> int = 948;      // " cli_mode="
/// O msg st mb -> int.
fn O_msg_st_mb() -> int = 968;   // "GS_CLI_SWEEP_SELFTEST=FAIL reason=missing_gs_build_cli\n"
/// O msg st ok -> int.
fn O_msg_st_ok() -> int = 1040;  // "GS_CLI_SWEEP_SELFTEST=PASS cli_mode="
/// O msg st end -> int.
fn O_msg_st_end() -> int = 1088; // " empty_dir=OK missing_dir=FAIL_CLOSED\n"

/// Initialize s1 (s) -> int.
fn init_s1(s:int) -> int =
  w22_gs_cli_sweep_check_9c27ee_ps1(s, w22_gs_cli_sweep_check_9c27ee_O_nl(), 10) +
  w22_gs_cli_sweep_check_9c27ee_ps1(s, O_sp(), 32) +
  w22_gs_cli_sweep_check_9c27ee_ps4(s, O_dash2(), 45, 45, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_devnull(), 47, 100, 101, 118, 47, 110, 117, 108) + w22_gs_cli_sweep_check_9c27ee_ps1(s, w22_gs_cli_sweep_check_9c27ee_O_devnull() + 8, 108) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_find(), 47, 117, 115, 114, 47, 98, 105, 110) + w22_gs_cli_sweep_check_9c27ee_ps8(s, O_find() + 8, 47, 102, 105, 110, 100, 0, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_f_maxd(), 45, 109, 97, 120, 100, 101, 112, 116) + w22_gs_cli_sweep_check_9c27ee_ps1(s, O_f_maxd() + 8, 104) +
  w22_gs_cli_sweep_check_9c27ee_ps1(s, O_two(), 50) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_f_type(), 45, 116, 121, 112, 101, 0, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps1(s, O_f_f(), 102) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_f_name(), 45, 110, 97, 109, 101, 0, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps4(s, O_glob_gs(), 42, 46, 103, 115) +
  w22_gs_cli_sweep_check_9c27ee_ps4(s, O_ext_elf(), 46, 101, 108, 102) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_tmp_pfx(), 47, 116, 109, 112, 47, 103, 115, 45) + w22_gs_cli_sweep_check_9c27ee_ps4(s, w22_gs_cli_sweep_check_9c27ee_O_tmp_pfx() + 8, 115, 119, 112, 45) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_s_list(), 46, 108, 105, 115, 116, 0, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_s_cand(), 46, 99, 97, 110, 100, 46, 101, 108) + w22_gs_cli_sweep_check_9c27ee_ps1(s, O_s_cand() + 8, 102) +
  w22_gs_cli_sweep_check_9c27ee_ps4(s, O_s_err(), 46, 101, 114, 114) +
  w22_gs_cli_sweep_check_9c27ee_ps1(s, O_s_zero(), 48) +
  w22_gs_cli_sweep_check_9c27ee_ps1(s, O_s_one(), 49);

/// Initialize s2 (s) -> int.
fn init_s2(s:int) -> int =
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_f_help(), 45, 45, 104, 101, 108, 112, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps4(s, w22_gs_cli_sweep_check_9c27ee_O_f_h(), 45, 104, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_f_self(), 45, 45, 115, 101, 108, 102, 116, 101) + w22_gs_cli_sweep_check_9c27ee_ps4(s, w22_gs_cli_sweep_check_9c27ee_O_f_self() + 8, 115, 116, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_f_args(), 45, 45, 97, 114, 103, 115, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_f_reqcli(), 45, 45, 114, 101, 113, 117, 105, 114) + w22_gs_cli_sweep_check_9c27ee_ps8(s, O_f_reqcli() + 8, 101, 45, 99, 108, 105, 0, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_f_limit(), 45, 45, 108, 105, 109, 105, 116, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_f_nofast(), 45, 45, 110, 111, 45, 102, 97, 115) + w22_gs_cli_sweep_check_9c27ee_ps8(s, O_f_nofast() + 8, 116, 45, 108, 97, 117, 110, 99, 104) + w22_gs_cli_sweep_check_9c27ee_ps4(s, O_f_nofast() + 16, 101, 114, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_f_cli(), 45, 45, 99, 108, 105, 0, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_f_reg(), 45, 45, 114, 101, 103, 105, 111, 110) + w22_gs_cli_sweep_check_9c27ee_ps1(s, w22_gs_cli_sweep_check_9c27ee_O_f_reg() + 8, 115) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_f_scl(), 45, 45, 115, 99, 97, 108, 97, 114) + w22_gs_cli_sweep_check_9c27ee_ps1(s, w22_gs_cli_sweep_check_9c27ee_O_f_scl() + 8, 115) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_f_scres(), 45, 45, 115, 99, 97, 108, 97, 114) + w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_f_scres() + 8, 45, 114, 101, 115, 117, 108, 116, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_f_exprc(), 45, 45, 101, 120, 112, 101, 99, 116) + w22_gs_cli_sweep_check_9c27ee_ps4(s, O_f_exprc() + 8, 45, 114, 99, 0);

/// Initialize s3 (s) -> int.
fn init_s3(s:int) -> int =
  // "/gs_build_cli.elf" (17)
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_p_bcli(), 47, 103, 115, 95, 98, 117, 105, 108) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_p_bcli() + 8, 100, 95, 99, 108, 105, 46, 101, 108) +
  w22_gs_cli_sweep_check_9c27ee_ps1(s, O_p_bcli() + 16, 102) +
  // "/gs" (3)
  w22_gs_cli_sweep_check_9c27ee_ps4(s, w22_gs_cli_sweep_check_9c27ee_O_p_comp(), 47, 103, 115, 0) +
  // "enabled"
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_m_en(), 101, 110, 97, 98, 108, 101, 100, 0) +
  // "pending_s5"
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_m_pend(), 112, 101, 110, 100, 105, 110, 103, 95) + w22_gs_cli_sweep_check_9c27ee_ps4(s, O_m_pend() + 8, 115, 53, 0, 0);

/// Initialize s4 (s) -> int.
fn init_s4(s:int) -> int =
  // "Usage: gs_cli_sweep_check.elf [--selftest | <dir> [--args STR] [--require-cli] [--limit N] [--no-fast-launcher]]\n"
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage(), 85, 115, 97, 103, 101, 58, 32, 103) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 8, 115, 95, 99, 108, 105, 95, 115, 119) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 16, 101, 101, 112, 95, 99, 104, 101, 99) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 24, 107, 46, 101, 108, 102, 32, 91, 45) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 32, 45, 115, 101, 108, 102, 116, 101, 115) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 40, 116, 32, 124, 32, 60, 100, 105, 114) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 48, 62, 32, 91, 45, 45, 97, 114, 103) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 56, 115, 32, 83, 84, 82, 93, 32, 91) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 64, 45, 45, 114, 101, 113, 117, 105, 114) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 72, 101, 45, 99, 108, 105, 93, 32, 91) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 80, 45, 45, 108, 105, 109, 105, 116, 32) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 88, 78, 93, 32, 91, 45, 45, 110, 111) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 96, 45, 102, 97, 115, 116, 45, 108, 97) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 104, 117, 110, 99, 104, 101, 114, 93, 93) +
  w22_gs_cli_sweep_check_9c27ee_ps1(s, w22_gs_cli_sweep_check_9c27ee_O_usage() + 112, 10);

/// Initialize s5 (s) -> int.
fn init_s5(s:int) -> int =
  // "GS_CLI_SWEEP_CHECK=FAIL reason=missing_option_value opt="
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missopt(), 71, 83, 95, 67, 76, 73, 95, 83) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missopt() + 8, 87, 69, 69, 80, 95, 67, 72, 69) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missopt() + 16, 67, 75, 61, 70, 65, 73, 76, 32) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missopt() + 24, 114, 101, 97, 115, 111, 110, 61, 109) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missopt() + 32, 105, 115, 115, 105, 110, 103, 95, 111) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missopt() + 40, 112, 116, 105, 111, 110, 95, 118, 97) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missopt() + 48, 108, 117, 101, 32, 111, 112, 116, 61) +
  // "GS_CLI_SWEEP_CHECK=FAIL reason=unknown_option opt="
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_unkopt(), 71, 83, 95, 67, 76, 73, 95, 83) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_unkopt() + 8, 87, 69, 69, 80, 95, 67, 72, 69) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_unkopt() + 16, 67, 75, 61, 70, 65, 73, 76, 32) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_unkopt() + 24, 114, 101, 97, 115, 111, 110, 61, 117) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_unkopt() + 32, 110, 107, 110, 111, 119, 110, 95, 111) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_unkopt() + 40, 112, 116, 105, 111, 110, 32, 111, 112) +
  w22_gs_cli_sweep_check_9c27ee_ps4(s, O_msg_unkopt() + 48, 116, 61, 0, 0);

/// Initialize s6 (s) -> int.
fn init_s6(s:int) -> int =
  // "GS_CLI_SWEEP_CHECK=FAIL reason=missing_dir dir="
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missdir(), 71, 83, 95, 67, 76, 73, 95, 83) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missdir() + 8, 87, 69, 69, 80, 95, 67, 72, 69) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missdir() + 16, 67, 75, 61, 70, 65, 73, 76, 32) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missdir() + 24, 114, 101, 97, 115, 111, 110, 61, 109) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missdir() + 32, 105, 115, 115, 105, 110, 103, 95, 100) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_missdir() + 40, 105, 114, 32, 100, 105, 114, 61, 0) +
  // "GS_CLI_SWEEP_CHECK=BLOCKED dir="
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_blocked(), 71, 83, 95, 67, 76, 73, 95, 83) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_blocked() + 8, 87, 69, 69, 80, 95, 67, 72, 69) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_blocked() + 16, 67, 75, 61, 66, 76, 79, 67, 75) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_blocked() + 24, 69, 68, 32, 100, 105, 114, 61, 0) +
  // " reason=cli_flag_unsupported_in_s5 cli_mode="
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_blkr(), 32, 114, 101, 97, 115, 111, 110, 61) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_blkr() + 8, 99, 108, 105, 95, 102, 108, 97, 103) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_blkr() + 16, 95, 117, 110, 115, 117, 112, 112, 111) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_blkr() + 24, 114, 116, 101, 100, 95, 105, 110, 95) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_blkr() + 32, 115, 53, 32, 99, 108, 105, 95, 109) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_blkr() + 40, 111, 100, 101, 61, 0, 0, 0, 0);

/// Initialize s7 (s) -> int.
fn init_s7(s:int) -> int =
  // "GS_CLI_SWEEP_CHECK=DONE dir="
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_done(), 71, 83, 95, 67, 76, 73, 95, 83) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_done() + 8, 87, 69, 69, 80, 95, 67, 72, 69) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_done() + 16, 67, 75, 61, 68, 79, 78, 69, 32) +
  w22_gs_cli_sweep_check_9c27ee_ps4(s, O_msg_done() + 24, 100, 105, 114, 61) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_tot(), 32, 116, 111, 116, 97, 108, 61, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_pass(), 32, 112, 97, 115, 115, 61, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_fail(), 32, 102, 97, 105, 108, 61, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_blk(), 32, 98, 108, 111, 99, 107, 101, 100) + w22_gs_cli_sweep_check_9c27ee_ps4(s, O_msg_blk() + 8, 95, 115, 53, 61) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_skip(), 32, 115, 107, 105, 112, 61, 0, 0) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_cm(), 32, 99, 108, 105, 95, 109, 111, 100) + w22_gs_cli_sweep_check_9c27ee_ps4(s, O_msg_cm() + 8, 101, 61, 0, 0);

/// Initialize s8 (s) -> int.
fn init_s8(s:int) -> int =
  // "GS_CLI_SWEEP_SELFTEST=FAIL reason=missing_gs_build_cli\n"
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_mb(), 71, 83, 95, 67, 76, 73, 95, 83) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_mb() + 8, 87, 69, 69, 80, 95, 83, 69, 76) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_mb() + 16, 70, 84, 69, 83, 84, 61, 70, 65) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_mb() + 24, 73, 76, 32, 114, 101, 97, 115, 111) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_mb() + 32, 110, 61, 109, 105, 115, 115, 105, 110) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_mb() + 40, 103, 95, 103, 115, 95, 98, 117, 105) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_mb() + 48, 108, 100, 95, 99, 108, 105, 10, 0) +
  // "GS_CLI_SWEEP_SELFTEST=PASS cli_mode="
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_ok(), 71, 83, 95, 67, 76, 73, 95, 83) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_ok() + 8, 87, 69, 69, 80, 95, 83, 69, 76) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_ok() + 16, 70, 84, 69, 83, 84, 61, 80, 65) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_ok() + 24, 83, 83, 32, 99, 108, 105, 95, 109) +
  w22_gs_cli_sweep_check_9c27ee_ps4(s, O_msg_st_ok() + 32, 111, 100, 101, 61) +
  // " empty_dir=OK missing_dir=FAIL_CLOSED\n"
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_end(), 32, 101, 109, 112, 116, 121, 95, 100) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_end() + 8, 105, 114, 61, 79, 75, 32, 109, 105) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_end() + 16, 115, 115, 105, 110, 103, 95, 100, 105) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_end() + 24, 114, 61, 70, 65, 73, 76, 95, 67) +
  w22_gs_cli_sweep_check_9c27ee_ps8(s, O_msg_st_end() + 32, 76, 79, 83, 69, 68, 10, 0, 0);

/// W22 gs cli sweep check 9c27ee init strs (s) -> int.
fn w22_gs_cli_sweep_check_9c27ee_init_strs(s:int) -> int =
  init_s1(s) + init_s2(s) + init_s3(s) + init_s4(s) +
  init_s5(s) + init_s6(s) + init_s7(s) + init_s8(s);

// ---- ctx layout ----
//  0: s (string table)
//  8: sc (scratch 1024 B)
// 16: stp (wait4 status)
// 24: av (argv ptrs)
// 32: ev (envp ptrs)
// 40: bcli (path to gs_build_cli.elf)
// 48: comp (path to scripts/gs)
// 56: p_list (tmp list path)
// 64: p_cand (tmp cand elf path)
// 72: p_err (tmp err path)
// 80: buf_comp (256 KiB)
// 88: buf_list (256 KiB)
// 96: cur_gs (1024 B)
// 104: cur_elf (1024 B)
// 112: rc_str (64 B)
// 128: smoke_args_ptr (default "--selftest")
// 136: require_cli
// 144: limit
// 152: no_fast
// 160: parse_err
// 168: skip_next
// 176: total
// 184: pass
// 192: fail
// 200: blocked_s5
// 208: skip
// 216: target_dir

/// Detect cli mode (ctx) -> int.
fn detect_cli_mode(ctx:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let comp = bslice_get_u64_le(ctx, 48) in
  let buf = bslice_get_u64_le(ctx, 80) in
  let n = w22_gs_cli_sweep_check_9c27ee_read_file(comp, buf, 262144) in
  n <= 0 ? (s + O_m_pend()) : (s + O_m_en());

/// W22 gs cli sweep check 9c27ee parse step (i, k, ctx, argc) -> int.
fn w22_gs_cli_sweep_check_9c27ee_parse_step(i:int, k:int, ctx:int, argc:int) -> int =
  let err = bslice_get_u64_le(ctx, 160) in
  (err != 0 || i >= argc) ? i :
  let skip = bslice_get_u64_le(ctx, 168) in
  skip != 0 ? (let u = bslice_put_u64_le_ret(ctx, 168, 0) in i + 1 + (u & 0)) :
  let s = bslice_get_u64_le(ctx, 0) in
  let a = cli_argv_ptr(i) in
  w22_gs_cli_sweep_check_9c27ee_cstreq(a, s + O_f_args()) == 1 ? (
    i + 1 >= argc ? (
      let e = emit_c(2, s + O_msg_missopt()) + emit_c(2, s + O_f_args()) + emit_c(2, s + w22_gs_cli_sweep_check_9c27ee_O_nl()) in
      let u = bslice_put_u64_le_ret(ctx, 160, 2) in i + 1 + ((e + u) & 0)
    ) : (
      let u = bslice_put_u64_le_ret(ctx, 128, cli_argv_ptr(i + 1)) + bslice_put_u64_le_ret(ctx, 168, 1) in i + 1 + (u & 0)
    )
  ) :
  w22_gs_cli_sweep_check_9c27ee_cstreq(a, s + O_f_limit()) == 1 ? (
    i + 1 >= argc ? (
      let e = emit_c(2, s + O_msg_missopt()) + emit_c(2, s + O_f_limit()) + emit_c(2, s + w22_gs_cli_sweep_check_9c27ee_O_nl()) in
      let u = bslice_put_u64_le_ret(ctx, 160, 2) in i + 1 + ((e + u) & 0)
    ) : (
      let u = bslice_put_u64_le_ret(ctx, 144, w22_gs_cli_sweep_check_9c27ee_parse_u64(cli_argv_ptr(i + 1))) + bslice_put_u64_le_ret(ctx, 168, 1) in i + 1 + (u & 0)
    )
  ) :
  w22_gs_cli_sweep_check_9c27ee_cstreq(a, s + O_f_reqcli()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 136, 1) in i + 1 + (u & 0)) :
  w22_gs_cli_sweep_check_9c27ee_cstreq(a, s + O_f_nofast()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 152, 1) in i + 1 + (u & 0)) :
  (
    let e = emit_c(2, s + O_msg_unkopt()) + emit_c(2, a) + emit_c(2, s + w22_gs_cli_sweep_check_9c27ee_O_nl()) in
    let u = bslice_put_u64_le_ret(ctx, 160, 2) in i + 1 + ((e + u) & 0)
  );

// Process one line (offset in buf_list, length len)
/// Test one pair (ctx, off, len) -> int.
fn test_one_pair(ctx:int, off:int, len:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let buf = bslice_get_u64_le(ctx, 88) in
  let cur_gs = bslice_get_u64_le(ctx, 96) in
  let cur_elf = bslice_get_u64_le(ctx, 104) in
  let c1 = w22_gs_cli_sweep_check_9c27ee_cpy(cur_gs, buf + off, len) in
  let z1 = wb(cur_gs, len, 0) in
  // Build <base>.elf (replace trailing ".gs")
  let base_len = len > 3 ? (len - 3) : len in
  let c2 = w22_gs_cli_sweep_check_9c27ee_cpy(cur_elf, buf + off, base_len) in
  let c3 = w22_gs_cli_sweep_check_9c27ee_cappend(cur_elf, base_len, s + O_ext_elf()) in
  let exists = w22_gs_cli_sweep_check_9c27ee_file_exists(cur_elf + ((c1 + z1 + c2 + c3) & 0)) in
  exists == 0 ? (
    let sk = bslice_get_u64_le(ctx, 208) in bslice_put_u64_le_ret(ctx, 208, sk + 1) & 0
  ) :
  let lim = bslice_get_u64_le(ctx, 144) in
  let tot = bslice_get_u64_le(ctx, 176) in
  (lim > 0 && tot >= lim) ? 0 :
  let ut = bslice_put_u64_le_ret(ctx, 176, tot + 1) in
  let av = bslice_get_u64_le(ctx, 24) in
  let ev = bslice_get_u64_le(ctx, 32) in
  let stp = bslice_get_u64_le(ctx, 16) in
  let smoke = bslice_get_u64_le(ctx, 128) in
  // 1. Run reference ELF with smoke arg
  let u1 = bslice_put_u64_le_ret(av, 0, cur_elf + (ut & 0)) + bslice_put_u64_le_ret(av, 8, smoke) + bslice_put_u64_le_ret(av, 16, 0) in
  let ref_rc = spawn_redir(cur_elf + (u1 & 0), av, ev, stp, s + w22_gs_cli_sweep_check_9c27ee_O_devnull(), s + w22_gs_cli_sweep_check_9c27ee_O_devnull(), s + w22_gs_cli_sweep_check_9c27ee_O_devnull()) in
  let rc_str = bslice_get_u64_le(ctx, 112) in
  let _rn = w22_gs_cli_sweep_check_9c27ee_fmt_u64(rc_str, 0, ref_rc, bslice_get_u64_le(ctx, 8)) in
  // 2. Run gs_build_cli.elf directly (zero sh!)
  let bcli = bslice_get_u64_le(ctx, 40) in
  let p_cand = bslice_get_u64_le(ctx, 64) in
  let p_err = bslice_get_u64_le(ctx, 72) in
  let req_cli = bslice_get_u64_le(ctx, 136) in
  let no_fast = bslice_get_u64_le(ctx, 152) in
  let h =
    bslice_put_u64_le_ret(av, 0, bcli + (_rn & 0)) + bslice_put_u64_le_ret(av, 8, cur_gs) + bslice_put_u64_le_ret(av, 16, p_cand) +
    bslice_put_u64_le_ret(av, 24, s + O_f_cli()) + bslice_put_u64_le_ret(av, 32, s + w22_gs_cli_sweep_check_9c27ee_O_f_reg()) + bslice_put_u64_le_ret(av, 40, s + O_s_zero()) +
    bslice_put_u64_le_ret(av, 48, s + w22_gs_cli_sweep_check_9c27ee_O_f_scl()) + bslice_put_u64_le_ret(av, 56, s + O_s_one()) + bslice_put_u64_le_ret(av, 64, s + w22_gs_cli_sweep_check_9c27ee_O_f_scres()) +
    bslice_put_u64_le_ret(av, 72, s + O_f_exprc()) + bslice_put_u64_le_ret(av, 80, rc_str) in
  let idx1 = 11 + (h & 0) in
  let idx2 = no_fast == 1 ? (let u = bslice_put_u64_le_ret(av, idx1 * 8, s + O_f_nofast()) in idx1 + 1 + (u & 0)) : idx1 in
  let idx3 = req_cli == 1 ? (let u = bslice_put_u64_le_ret(av, idx2 * 8, s + O_f_reqcli()) in idx2 + 1 + (u & 0)) : idx2 in
  let uf = bslice_put_u64_le_ret(av, idx3 * 8, s + O_dash2()) + bslice_put_u64_le_ret(av, (idx3 + 1) * 8, smoke) + bslice_put_u64_le_ret(av, (idx3 + 2) * 8, 0) in
  let brc = spawn_redir(bcli + (uf & 0), av, ev, stp, 0, s + w22_gs_cli_sweep_check_9c27ee_O_devnull(), p_err) in
  let _u1 = sys_unlinkat(0 - 100, p_cand, 0) in
  let _u2 = sys_unlinkat(0 - 100, p_err, 0) in
  brc == 0 ? (bslice_put_u64_le_ret(ctx, 184, bslice_get_u64_le(ctx, 184) + 1) & 0) :
  brc == 3 ? (bslice_put_u64_le_ret(ctx, 200, bslice_get_u64_le(ctx, 200) + 1) & 0) :
  (bslice_put_u64_le_ret(ctx, 192, bslice_get_u64_le(ctx, 192) + 1) & 0) + ((_u1 + _u2) & 0);

// Scan buf_list line by line
/// W22 gs cli sweep check 9c27ee scan lines step (pos, k, ctx, n) -> int.
fn w22_gs_cli_sweep_check_9c27ee_scan_lines_step(pos:int, k:int, ctx:int, n:int) -> int =
  pos >= n ? pos :
  let buf = bslice_get_u64_le(ctx, 88) in
  let eol = iterate(w22_gs_cli_sweep_check_9c27ee_find_nl_step, n - pos, pos, buf, n) in
  let len = eol - pos in
  let r = len > 0 ? test_one_pair(ctx, pos, len) : 0 in
  (eol + 1) + (r & 0);

/// W22 gs cli sweep check 9c27ee find nl step (i, k, buf, n) -> int.
fn w22_gs_cli_sweep_check_9c27ee_find_nl_step(i:int, k:int, buf:int, n:int) -> int =
  i >= n ? i : (w22_gs_cli_sweep_check_9c27ee_c_b(buf, i) == 10 ? i : i + 1);

/// W29 cli sweep run selftest (ctx) -> int.
fn w29_cli_sweep__run_selftest(ctx:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let bcli = bslice_get_u64_le(ctx, 40) in
  let av = bslice_get_u64_le(ctx, 24) in
  let ev = bslice_get_u64_le(ctx, 32) in
  let stp = bslice_get_u64_le(ctx, 16) in
  w22_gs_cli_sweep_check_9c27ee_file_exists(bcli) == 0 ? (
    let e = emit_c(2, s + O_msg_st_mb()) in 1 + (e & 0)
  ) :
  let u = bslice_put_u64_le_ret(av, 0, bcli) + bslice_put_u64_le_ret(av, 8, s + w22_gs_cli_sweep_check_9c27ee_O_f_help()) + bslice_put_u64_le_ret(av, 16, 0) in
  let hrc = spawn_redir(bcli + (u & 0), av, ev, stp, s + w22_gs_cli_sweep_check_9c27ee_O_devnull(), s + w22_gs_cli_sweep_check_9c27ee_O_devnull(), s + w22_gs_cli_sweep_check_9c27ee_O_devnull()) in
  hrc != 0 ? (
    let e = emit_c(2, s + O_msg_st_mb()) in 1 + (e & 0)
  ) :
  let mode = detect_cli_mode(ctx) in
  let e = emit_c(1, s + O_msg_st_ok()) + emit_c(1, mode) + emit_c(1, s + O_msg_st_end()) in
  0 + (e & 0);

/// Run sweep (ctx) -> int.
fn run_sweep(ctx:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let sc = bslice_get_u64_le(ctx, 8) in
  let tgt = bslice_get_u64_le(ctx, 216) in
  dir_exists(tgt) == 0 ? (
    let e = emit_c(2, s + O_msg_missdir()) + emit_c(2, tgt) + emit_c(2, s + w22_gs_cli_sweep_check_9c27ee_O_nl()) in 1 + (e & 0)
  ) :
  let mode = detect_cli_mode(ctx) in
  let req = bslice_get_u64_le(ctx, 136) in
  (req == 1 && w22_gs_cli_sweep_check_9c27ee_cstreq(mode, s + O_m_en()) == 0) ? (
    let e = emit_c(1, s + O_msg_blocked()) + emit_c(1, tgt) + emit_c(1, s + O_msg_blkr()) + emit_c(1, mode) + emit_c(1, s + w22_gs_cli_sweep_check_9c27ee_O_nl()) in
    3 + (e & 0)
  ) :
  let av = bslice_get_u64_le(ctx, 24) in
  let ev = bslice_get_u64_le(ctx, 32) in
  let stp = bslice_get_u64_le(ctx, 16) in
  let p_list = bslice_get_u64_le(ctx, 56) in
  let uf =
    bslice_put_u64_le_ret(av, 0, s + O_find()) + bslice_put_u64_le_ret(av, 8, tgt) + bslice_put_u64_le_ret(av, 16, s + O_f_maxd()) +
    bslice_put_u64_le_ret(av, 24, s + O_two()) + bslice_put_u64_le_ret(av, 32, s + O_f_type()) + bslice_put_u64_le_ret(av, 40, s + O_f_f()) +
    bslice_put_u64_le_ret(av, 48, s + O_f_name()) + bslice_put_u64_le_ret(av, 56, s + O_glob_gs()) + bslice_put_u64_le_ret(av, 64, 0) in
  let _fr = spawn_redir(s + O_find() + (uf & 0), av, ev, stp, s + w22_gs_cli_sweep_check_9c27ee_O_devnull(), p_list, s + w22_gs_cli_sweep_check_9c27ee_O_devnull()) in
  let n = w22_gs_cli_sweep_check_9c27ee_read_file(p_list + (_fr & 0), bslice_get_u64_le(ctx, 88), 262144) in
  let _ul = sys_unlinkat(0 - 100, p_list + (n & 0), 0) in
  let _sc = n > 0 ? iterate(w22_gs_cli_sweep_check_9c27ee_scan_lines_step, 4096, 0, ctx, n) : 0 in
  let tot = bslice_get_u64_le(ctx, 176 + ((_ul + _sc) & 0)) in
  let ps = bslice_get_u64_le(ctx, 184) in
  let fl = bslice_get_u64_le(ctx, 192) in
  let bl = bslice_get_u64_le(ctx, 200) in
  let sk = bslice_get_u64_le(ctx, 208) in
  let e =
    emit_c(1, s + O_msg_done()) + emit_c(1, tgt) +
    emit_c(1, s + O_msg_tot()) + w22_gs_cli_sweep_check_9c27ee_emit_u64(1, tot, sc) +
    emit_c(1, s + O_msg_pass()) + w22_gs_cli_sweep_check_9c27ee_emit_u64(1, ps, sc) +
    emit_c(1, s + O_msg_fail()) + w22_gs_cli_sweep_check_9c27ee_emit_u64(1, fl, sc) +
    emit_c(1, s + O_msg_blk()) + w22_gs_cli_sweep_check_9c27ee_emit_u64(1, bl, sc) +
    emit_c(1, s + O_msg_skip()) + w22_gs_cli_sweep_check_9c27ee_emit_u64(1, sk, sc) +
    emit_c(1, s + O_msg_cm()) + emit_c(1, mode) + emit_c(1, s + w22_gs_cli_sweep_check_9c27ee_O_nl()) in
  fl > 0 ? (1 + (e & 0)) : bl > 0 ? (3 + (e & 0)) : (0 + (e & 0));

/// W22 gs cli sweep check 9c27ee setup ctx (arena) -> int.
fn w22_gs_cli_sweep_check_9c27ee_setup_ctx(arena:int) -> int =
  let ctx = arena in
  let s = arena + 512 in
  let u0 = w22_gs_cli_sweep_check_9c27ee_init_strs(s) in
  let u1 =
    bslice_put_u64_le_ret(ctx, 0, s) + bslice_put_u64_le_ret(ctx, 8, arena + 2048) + bslice_put_u64_le_ret(ctx, 16, arena + 3072) +
    bslice_put_u64_le_ret(ctx, 24, arena + 3104) + bslice_put_u64_le_ret(ctx, 32, arena + 3360) + bslice_put_u64_le_ret(ctx, 40, arena + 4096) +
    bslice_put_u64_le_ret(ctx, 48, arena + 5120) + bslice_put_u64_le_ret(ctx, 56, arena + 6144) + bslice_put_u64_le_ret(ctx, 64, arena + 6400) +
    bslice_put_u64_le_ret(ctx, 72, arena + 6656) + bslice_put_u64_le_ret(ctx, 80, arena + 16384) + bslice_put_u64_le_ret(ctx, 88, arena + 278528) in
  let u2 =
    bslice_put_u64_le_ret(ctx, 96, arena + 540672) + bslice_put_u64_le_ret(ctx, 104, arena + 541696) + bslice_put_u64_le_ret(ctx, 112, arena + 542720) +
    bslice_put_u64_le_ret(ctx, 128, s + w22_gs_cli_sweep_check_9c27ee_O_f_self()) in
  ctx + ((u0 + u1 + u2) & 0);

/// W22 gs cli sweep check 9c27ee setup paths (ctx, arena) -> int.
fn w22_gs_cli_sweep_check_9c27ee_setup_paths(ctx:int, arena:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let sc = bslice_get_u64_le(ctx, 8) in
  let pg_dir = w22_gs_cli_sweep_check_9c27ee_dirname_of(arena + 7168, cli_argv_ptr(0)) in
  let sc_dir = w22_gs_cli_sweep_check_9c27ee_dirname_of(arena + 8192, pg_dir) in
  let j1 = w22_gs_cli_sweep_check_9c27ee_join_path(bslice_get_u64_le(ctx, 40), pg_dir, s + O_p_bcli()) in
  let j2 = w22_gs_cli_sweep_check_9c27ee_join_path(bslice_get_u64_le(ctx, 48), sc_dir, s + w22_gs_cli_sweep_check_9c27ee_O_p_comp()) in
  let pid = sys_getpid() + ((j1 + j2) & 0) in
  let t1 = w22_gs_cli_sweep_check_9c27ee_cappend(bslice_get_u64_le(ctx, 56), 0, s + w22_gs_cli_sweep_check_9c27ee_O_tmp_pfx()) in
  let t2 = w22_gs_cli_sweep_check_9c27ee_fmt_u64(bslice_get_u64_le(ctx, 56), t1, pid, sc) in
  let t3 = w22_gs_cli_sweep_check_9c27ee_cappend(bslice_get_u64_le(ctx, 56), t2, s + O_s_list()) in
  let c1 = w22_gs_cli_sweep_check_9c27ee_cappend(bslice_get_u64_le(ctx, 64), 0, s + w22_gs_cli_sweep_check_9c27ee_O_tmp_pfx()) in
  let c2 = w22_gs_cli_sweep_check_9c27ee_fmt_u64(bslice_get_u64_le(ctx, 64), c1, pid, sc) in
  let c3 = w22_gs_cli_sweep_check_9c27ee_cappend(bslice_get_u64_le(ctx, 64), c2, s + O_s_cand()) in
  let e1 = w22_gs_cli_sweep_check_9c27ee_cappend(bslice_get_u64_le(ctx, 72), 0, s + w22_gs_cli_sweep_check_9c27ee_O_tmp_pfx()) in
  let e2 = w22_gs_cli_sweep_check_9c27ee_fmt_u64(bslice_get_u64_le(ctx, 72), e1, pid, sc) in
  w22_gs_cli_sweep_check_9c27ee_cappend(bslice_get_u64_le(ctx, 72), e2, s + O_s_err()) + ((t3 + c3) & 0);

effect(openat, read, write, close, unlinkat, pipe2, dup2, fork, execve, wait4, getpid, mmap, exit_group)
/// Entry point for gs_cli_sweep_check.
fn main(argc_in:int) -> int =
  let arena = sys_mmap_rw(1048576) in
  let ctx = w22_gs_cli_sweep_check_9c27ee_setup_ctx(arena) in
  let tp = w22_gs_cli_sweep_check_9c27ee_setup_paths(ctx, arena) in
  let s = bslice_get_u64_le(ctx, 0) in
  let ac = cli_argc() + ((tp + argc_in) & 0) in
  ac < 2 ? (let e = emit_c(2, s + w22_gs_cli_sweep_check_9c27ee_O_usage()) in 2 + (e & 0)) :
  let a1 = cli_argv_ptr(1) in
  (w22_gs_cli_sweep_check_9c27ee_cstreq(a1, s + w22_gs_cli_sweep_check_9c27ee_O_f_help()) == 1 || w22_gs_cli_sweep_check_9c27ee_cstreq(a1, s + w22_gs_cli_sweep_check_9c27ee_O_f_h()) == 1) ?
    (let e = emit_c(2, s + w22_gs_cli_sweep_check_9c27ee_O_usage()) in 0 + (e & 0)) :
  w22_gs_cli_sweep_check_9c27ee_cstreq(a1, s + w22_gs_cli_sweep_check_9c27ee_O_f_self()) == 1 ? w29_cli_sweep__run_selftest(ctx) :
  let ut = bslice_put_u64_le_ret(ctx, 216, a1) in
  let _p = iterate(w22_gs_cli_sweep_check_9c27ee_parse_step, 64, 2, ctx, ac + (ut & 0)) in
  let err = bslice_get_u64_le(ctx, 160 + (_p & 0)) in
  err != 0 ? err : run_sweep(ctx);
