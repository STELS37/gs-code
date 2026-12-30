// Module: selfhost-pure-gs/gates/parity-3775/parity_3775_runner_pure.gs
// Role: Pure-GS zero-libc replacement for parity_3775_runner.c (imports std/arena.gs, std/slice.gs).
// Returns: Exit code 0 on passing parity-3775 checks; non-zero on mismatch or runner failure.
// Effects: Standalone CLI execution (--cli --no-isolate --regions 0 --scalars 0); zero libc.
// Safety: Unsigned 8-bit byte masking (& 255) and explicit arena/slice buffer bounds checks.
// Invariants: DET=2/2 zero-libc ELF64, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
import "std/arena.gs"
import "std/slice.gs";
// Pure-GS zero-libc replacement for selfhost-pure-gs/gates/parity-3775/parity_3775_runner.c
// Built with: gs_driver_p3.elf --det-compile parity_3775_runner_pure.gs parity_3775_runner.elf --cli --no-isolate --regions 0 --scalars 0

/// Implements w27 p3775 ub (2 args) -> int.
fn w27_p3775_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Implements w27 p3775 wr b (3 args) -> int.
fn w27_p3775_wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;
/// Implements rd16le (2 args) -> int.
fn rd16le(p:int, off:int) -> int = w27_p3775_ub(p, off) | (w27_p3775_ub(p, off + 1) << 8);
/// Implements p3775 wr bn (4 args) -> int.
fn p3775_wr_bn(b:int, off:int, w:int, n:int) -> int =
  let b0 = w27_p3775_wr_b(b, off, w & 255) in
  let b1 = n > 1 ? w27_p3775_wr_b(b0, off + 1, (w >> 8) & 255) : b0 in
  let b2 = n > 2 ? w27_p3775_wr_b(b1, off + 2, (w >> 16) & 255) : b1 in
  let b3 = n > 3 ? w27_p3775_wr_b(b2, off + 3, (w >> 24) & 255) : b2 in
  let b4 = n > 4 ? w27_p3775_wr_b(b3, off + 4, (w >> 32) & 255) : b3 in
  let b5 = n > 5 ? w27_p3775_wr_b(b4, off + 5, (w >> 40) & 255) : b4 in
  let b6 = n > 6 ? w27_p3775_wr_b(b5, off + 6, (w >> 48) & 255) : b5 in
  n > 7 ? w27_p3775_wr_b(b6, off + 7, (w >> 56) & 255) : b6;
/// Implements w23 parity 3775 runner pure e3a824 rd32le (2 args) -> int.
fn w23_parity_3775_runner_pure_e3a824_rd32le(p:int, off:int) -> int =
  w27_p3775_ub(p, off) | (w27_p3775_ub(p, off + 1) << 8) | (w27_p3775_ub(p, off + 2) << 16) | (w27_p3775_ub(p, off + 3) << 24);
/// Implements w23 parity 3775 runner pure e3a824 rd64le (2 args) -> int.
fn w23_parity_3775_runner_pure_e3a824_rd64le(p:int, off:int) -> int =
  (w23_parity_3775_runner_pure_e3a824_rd32le(p, off) & 4294967295) | ((w23_parity_3775_runner_pure_e3a824_rd32le(p, off + 4) & 4294967295) << 32);
/// Implements w23 parity 3775 runner pure e3a824 wr32le (3 args) -> int.
fn w23_parity_3775_runner_pure_e3a824_wr32le(b:int, off:int, v:int) -> int =
  let b1 = w27_p3775_wr_b(b, off, v) in let b2 = w27_p3775_wr_b(b1, off + 1, v >> 8) in
  let b3 = w27_p3775_wr_b(b2, off + 2, v >> 16) in w27_p3775_wr_b(b3, off + 3, v >> 24);
/// Implements w23 parity 3775 runner pure e3a824 wr64le (3 args) -> int.
fn w23_parity_3775_runner_pure_e3a824_wr64le(b:int, off:int, v:int) -> int =
  let b1 = w23_parity_3775_runner_pure_e3a824_wr32le(b, off, v & 4294967295) in w23_parity_3775_runner_pure_e3a824_wr32le(b1, off + 4, (v >> 32) & 4294967295);

/// Perform w27 p3775 fx mmap (effect: mmap).
effect(mmap) fn w27_p3775_fx_mmap(n:int) -> int = sys_mmap_rw(n);
/// Perform w27 p3775 fx read (effect: read).
effect(read) fn w27_p3775_fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Perform w27 p3775 fx write (effect: write).
effect(write) fn w27_p3775_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Perform w27 p3775 fx close (effect: close).
/// Perform w27 p3775 fx dup2 (effect: dup2).
effect(dup2) fn w27_p3775_fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
/// Perform w27 p3775 fx fork (effect: fork).
effect(fork) fn w27_p3775_fx_fork() -> int = sys_fork();
/// Perform w27 p3775 fx execve (effect: execve).
effect(execve) fn w27_p3775_fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
/// Perform w27 p3775 fx exit (effect: exit_group).
/// Perform w27 p3775 fx wait4 (effect: wait4).
effect(wait4) fn w27_p3775_fx_wait4(pid:int, st:int, opt:int, ru:int) -> int = sys_wait4(pid, st, opt, ru);
/// Perform fx openat (effect: openat).
/// Perform fx unlinkat (effect: unlinkat).
effect(unlinkat) fn fx_unlinkat(dfd:int, p:int, fl:int) -> int = sys_unlinkat(dfd, p, fl);
/// Perform w27 p3775 fx pipe2 (effect: pipe2).
effect(pipe2) fn w27_p3775_fx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
/// Perform fx getpid (effect: getpid).
effect(getpid) fn fx_getpid() -> int = sys_getpid();
/// Perform fx clock gettime (effect: clock_gettime).
effect(clock_gettime) fn fx_clock_gettime(cid:int, tp:int) -> int = sys_clock_gettime(cid, tp);

/// Perform s dot (effect: mmap).
effect(mmap) fn s_dot(d:int) -> int =
  let w0 = w27_p3775_wr_b(d, 0, 46) in
  w27_p3775_wr_b(d, 1, 0) + ((w0) & 0);
/// Implements s manifest def (1 arg) -> int.
fn s_manifest_def(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 8391173024907027827) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 8315665150698156077) in
  let w2 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 16, 8083806735734761263) in
  let w3 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 24, 3977572895565640289) in
  let w4 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 32, 7379550829145961783) in
  let w5 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 40, 3834594301513593701) in
  let w9 = p3775_wr_bn(d, 48, 1987277870, 4) in
  w27_p3775_wr_b(d, 52, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w9) & 0);
/// Implements s tmp def (1 arg) -> int.
fn s_tmp_def(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 7521962881231054638) in
  let w1 = w27_p3775_wr_b(d, 8, 101) in
  w27_p3775_wr_b(d, 9, 0) + ((w0 + w1) & 0);
/// Implements s f root (1 arg) -> int.
fn s_f_root(d:int) -> int =
  let w5 = p3775_wr_bn(d, 0, 128021959945517, 6) in
  w27_p3775_wr_b(d, 6, 0) + ((w5) & 0);
/// Implements s f manifest (1 arg) -> int.
fn s_f_manifest(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 7306643368257072429) in
  let w2 = p3775_wr_bn(d, 8, 29811, 2) in
  w27_p3775_wr_b(d, 10, 0) + ((w0 + w2) & 0);
/// Implements s f tmpdir (1 arg) -> int.
fn s_f_tmpdir(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 7594244832549416237) in
  let w1 = w27_p3775_wr_b(d, 8, 114) in
  w27_p3775_wr_b(d, 9, 0) + ((w0 + w1) & 0);
/// Implements s f quick (1 arg) -> int.
fn s_f_quick(d:int) -> int = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 30227127101107501);
/// Implements s f full (1 arg) -> int.
fn s_f_full(d:int) -> int =
  let w5 = p3775_wr_bn(d, 0, 119213081898285, 6) in
  w27_p3775_wr_b(d, 6, 0) + ((w5) & 0);
/// Implements s f json (1 arg) -> int.
fn s_f_json(d:int) -> int =
  let w5 = p3775_wr_bn(d, 0, 121424956763437, 6) in
  w27_p3775_wr_b(d, 6, 0) + ((w5) & 0);
/// Implements s f jobs (1 arg) -> int.
fn s_f_jobs(d:int) -> int =
  let w5 = p3775_wr_bn(d, 0, 126866613218605, 6) in
  w27_p3775_wr_b(d, 6, 0) + ((w5) & 0);
/// Implements s gen dir (1 arg) -> int.
fn s_gen_dir(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 8391173024907027827) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 8315665150698156077) in
  let w5 = p3775_wr_bn(d, 16, 1852139311, 4) in
  w27_p3775_wr_b(d, 20, 0) + ((w0 + w1 + w5) & 0);
/// Implements s builder (1 arg) -> int.
fn s_builder(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 8299401247563473262) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 7955940130210084207) in
  let w2 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 16, 3276776026909074806) in
  let w3 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 24, 3274791361041757538) in
  let w4 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 32, 7810700223645116780) in
  let w5 = w27_p3775_wr_b(d, 40, 102) in
  w27_p3775_wr_b(d, 41, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
/// Implements s resolver (1 arg) -> int.
fn s_resolver(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 8299401247563473262) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 7955940130210084207) in
  let w2 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 16, 3276776026909074806) in
  let w3 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 24, 8243124901069940082) in
  let w4 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 32, 7290897292518321197) in
  let w6 = p3775_wr_bn(d, 40, 26220, 2) in
  w27_p3775_wr_b(d, 42, 0) + ((w0 + w1 + w2 + w3 + w4 + w6) & 0);
/// Implements s projector (1 arg) -> int.
fn s_projector(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 8227343653525545326) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 8246140827155260261) in
  let w2 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 16, 3274802424726252143) in
  let w3 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 24, 7810700223645116780) in
  let w4 = w27_p3775_wr_b(d, 32, 102) in
  w27_p3775_wr_b(d, 33, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);
/// Implements s emitter (1 arg) -> int.
fn s_emitter(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 8227343653525545326) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 7882756632221803365) in
  let w2 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 16, 7596496640818836585) in
  w23_parity_3775_runner_pure_e3a824_wr64le(d, 24, 28829629451629934) + ((w0 + w1 + w2) & 0);
/// Implements s linker (1 arg) -> int.
fn s_linker(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 8227343653525545326) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 7810699038183875429) in
  let w2 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 16, 8243112814930832742) in
  let w3 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 24, 7290897292518321197) in
  let w5 = p3775_wr_bn(d, 32, 26220, 2) in
  w27_p3775_wr_b(d, 34, 0) + ((w0 + w1 + w2 + w3 + w5) & 0);
/// Implements s atlas (1 arg) -> int.
fn s_atlas(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 8227343653525545326) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 7955940126166573925) in
  let w2 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 16, 8028075781285639283) in
  let w3 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 24, 3347126066503298414) in
  let w6 = p3775_wr_bn(d, 32, 3289971, 3) in
  w27_p3775_wr_b(d, 35, 0) + ((w0 + w1 + w2 + w3 + w6) & 0);
/// Implements s devnull (1 arg) -> int.
fn s_devnull(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 7815273878500238383) in
  let w1 = w27_p3775_wr_b(d, 8, 108) in
  w27_p3775_wr_b(d, 9, 0) + ((w0 + w1) & 0);
/// Implements s tag in (1 arg) -> int.
fn s_tag_in(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 7592846008035536942) in
  let w2 = p3775_wr_bn(d, 8, 24430, 2) in
  w27_p3775_wr_b(d, 10, 0) + ((w0 + w2) & 0);
/// Implements s tag out (1 arg) -> int.
fn s_tag_out(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 8025191572263104558) in
  let w3 = p3775_wr_bn(d, 8, 6255733, 3) in
  w27_p3775_wr_b(d, 11, 0) + ((w0 + w3) & 0);
/// Implements s tag elf (1 arg) -> int.
fn s_tag_elf(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 7304615631883825198) in
  let w3 = p3775_wr_bn(d, 8, 6252140, 3) in
  w27_p3775_wr_b(d, 11, 0) + ((w0 + w3) & 0);
/// Write fail-closed --jobs WHAT/WHY/FIX diagnostic string into d.
fn s_err_j(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 3701775637264089424) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 4202511860193638199) in
  let w2 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 16, 7017238601478461216) in
  let w3 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 24, 6278144747167702884) in
  let w4 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 32, 7162254444799547720) in
  let w5 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 40, 8031148701166888308) in
  let w6 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 48, 4420363599801102687) in
  let w7 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 56, 7650821229954425200) in
  let w8 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 64, 3543820746376831599) in
  p3775_wr_bn(d, 72, 2614, 3) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) & 0);
/// Implements s err m (1 arg) -> int.
fn s_err_m(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 3701775637264089424) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 4202511860193638199) in
  let w2 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 16, 2338616626601091872) in
  let w3 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 24, 7953758402803492210) in
  let w9 = p3775_wr_bn(d, 32, 11495268509289, 6) in
  w27_p3775_wr_b(d, 38, 0) + ((w0 + w1 + w2 + w3 + w9) & 0);
/// Implements s err p (1 arg) -> int.
fn s_err_p(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 3701775637264089424) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 4202511860193638199) in
  let w2 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 16, 8315164890018966816) in
  let w3 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 24, 2334398916959674484) in
  w23_parity_3775_runner_pure_e3a824_wr64le(d, 32, 2925136540426598) + ((w0 + w1 + w2 + w3) & 0);
/// Implements s err a (1 arg) -> int.
fn s_err_a(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 3701775637264089424) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 4202511860193638199) in
  let w2 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 16, 2338616626601091872) in
  let w3 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 24, 7814978045145605490) in
  let w6 = p3775_wr_bn(d, 32, 684897, 3) in
  w27_p3775_wr_b(d, 35, 0) + ((w0 + w1 + w2 + w3 + w6) & 0);
/// Implements s ff1 (1 arg) -> int.
fn s_ff1(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 4703551676614854982) in
  let w6 = p3775_wr_bn(d, 8, 67497325775945, 6) in
  w27_p3775_wr_b(d, 14, 0) + ((w0 + w6) & 0);
/// Implements s ff2 (1 arg) -> int.
fn s_ff2(d:int) -> int =
  let w4 = p3775_wr_bn(d, 0, 263811592736, 5) in
  w27_p3775_wr_b(d, 5, 0) + ((w4) & 0);
/// Implements p3775 s nl (1 arg) -> int.
fn p3775_s_nl(d:int) -> int =
  let w0 = w27_p3775_wr_b(d, 0, 10) in
  w27_p3775_wr_b(d, 1, 0) + ((w0) & 0);
/// Implements s zero (1 arg) -> int.
fn s_zero(d:int) -> int =
  let w0 = w27_p3775_wr_b(d, 0, 48) in
  w27_p3775_wr_b(d, 1, 0) + ((w0) & 0);
/// Implements s j1 (1 arg) -> int.
fn s_j1(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 4189022085448540795) in
  let w1 = w27_p3775_wr_b(d, 8, 34) in
  w27_p3775_wr_b(d, 9, 0) + ((w0 + w1) & 0);
/// Implements s quick (1 arg) -> int.
fn s_quick(d:int) -> int =
  let w4 = p3775_wr_bn(d, 0, 461229356401, 5) in
  w27_p3775_wr_b(d, 5, 0) + ((w4) & 0);
/// Implements s full (1 arg) -> int.
fn s_full(d:int) -> int =
  let w3 = p3775_wr_bn(d, 0, 1819047270, 4) in
  w27_p3775_wr_b(d, 4, 0) + ((w3) & 0);
/// Implements s j2 (1 arg) -> int.
fn s_j2(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 6876840936184359970) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 8390039389713099116) in
  let w2 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 16, 8375044289073344607) in
  let w3 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 24, 8390052320937080178) in
  let w7 = p3775_wr_bn(d, 32, 975334497, 4) in
  w27_p3775_wr_b(d, 36, 0) + ((w0 + w1 + w2 + w3 + w7) & 0);
/// Implements s j3 (1 arg) -> int.
fn s_j3(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 4189037542801154604) in
  w27_p3775_wr_b(d, 8, 0) + ((w0) & 0);
/// Implements s j4 (1 arg) -> int.
fn s_j4(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 4189029803269431852) in
  w27_p3775_wr_b(d, 8, 0) + ((w0) & 0);
/// Implements s j5 (1 arg) -> int.
fn s_j5(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 6861288116345512492) in
  w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 16363397536051060) + ((w0) & 0);
/// Implements s j6 (1 arg) -> int.
fn s_j6(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 6861288116345512492) in
  let w6 = p3775_wr_bn(d, 8, 63919640240496, 6) in
  w27_p3775_wr_b(d, 14, 0) + ((w0 + w6) & 0);
/// Implements s j7 (1 arg) -> int.
fn s_j7(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 8390052582998024748) in
  let w4 = p3775_wr_bn(d, 8, 975334497, 4) in
  w27_p3775_wr_b(d, 12, 0) + ((w0 + w4) & 0);
/// Implements s j8 (1 arg) -> int.
fn s_j8(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 8314049941239636524) in
  let w3 = p3775_wr_bn(d, 8, 3809907, 3) in
  w27_p3775_wr_b(d, 11, 0) + ((w0 + w3) & 0);
/// Implements s j9 (1 arg) -> int.
fn s_j9(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 7809082816003187244) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 4189028729493873257) in
  w27_p3775_wr_b(d, 16, 0) + ((w0 + w1) & 0);
/// Implements s j10 (1 arg) -> int.
fn s_j10(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 7310310183885152812) in
  let w6 = p3775_wr_bn(d, 8, 63919639846756, 6) in
  w27_p3775_wr_b(d, 14, 0) + ((w0 + w6) & 0);
/// Implements s j11 (1 arg) -> int.
fn s_j11(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 4189037470021198380) in
  w27_p3775_wr_b(d, 8, 0) + ((w0) & 0);
/// Implements s j12 (1 arg) -> int.
fn s_j12(d:int) -> int =
  let w1 = p3775_wr_bn(d, 0, 2685, 2) in
  w27_p3775_wr_b(d, 2, 0) + ((w1) & 0);
/// Implements s t1 (1 arg) -> int.
fn s_t1(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 3701775637264089424) in
  let w1 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 8, 7306087009984263991) in
  let w2 = w27_p3775_wr_b(d, 16, 61) in
  w27_p3775_wr_b(d, 17, 0) + ((w0 + w1 + w2) & 0);
/// Implements s t2 (1 arg) -> int.
fn s_t2(d:int) -> int = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 17289139400438816);
/// Implements s t3 (1 arg) -> int.
fn s_t3(d:int) -> int =
  let w5 = p3775_wr_bn(d, 0, 67566066298912, 6) in
  w27_p3775_wr_b(d, 6, 0) + ((w5) & 0);
/// Implements s t4 (1 arg) -> int.
fn s_t4(d:int) -> int =
  let w5 = p3775_wr_bn(d, 0, 67535833753120, 6) in
  w27_p3775_wr_b(d, 6, 0) + ((w5) & 0);
/// Implements s t5 (1 arg) -> int.
fn s_t5(d:int) -> int = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 17231757496312352);
/// Implements s slash (1 arg) -> int.
fn s_slash(d:int) -> int =
  let w0 = w27_p3775_wr_b(d, 0, 47) in
  w27_p3775_wr_b(d, 1, 0) + ((w0) & 0);
/// Implements s t6 (1 arg) -> int.
fn s_t6(d:int) -> int =
  let w3 = p3775_wr_bn(d, 0, 1026585120, 4) in
  w27_p3775_wr_b(d, 4, 0) + ((w3) & 0);
/// Implements s t7 (1 arg) -> int.
fn s_t7(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 7596551603732445728) in
  let w3 = p3775_wr_bn(d, 8, 4023138, 3) in
  w27_p3775_wr_b(d, 11, 0) + ((w0 + w3) & 0);
/// Implements s t8 (1 arg) -> int.
fn s_t8(d:int) -> int =
  let w0 = w23_parity_3775_runner_pure_e3a824_wr64le(d, 0, 7234315302948594976) in
  let w4 = p3775_wr_bn(d, 8, 1030974815, 4) in
  w27_p3775_wr_b(d, 12, 0) + ((w0 + w4) & 0);

// Low-level memory/string helpers
/// Executes p3775 mem zero step (2 args) -> int.
fn p3775_mem_zero_step(st:int, i:int) -> int =
  let n = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  (i >= n) ? st : (let _w = w27_p3775_wr_b(w23_parity_3775_runner_pure_e3a824_rd64le(st, 8), i, 0) in st + (_w & 0));
/// Executes mem zero q step (2 args) -> int.
fn mem_zero_q_step(st:int, i:int) -> int =
  let n = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  (i >= n) ? st : (let _w = w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_rd64le(st, 8), i * 8, 0) in st + (_w & 0));
/// Implements p3775 mem zero (3 args) -> int.
fn p3775_mem_zero(dst:int, n:int, scr:int) -> int =
  let q = n / 8 in
  let r = n % 8 in
  let _q = (q > 0) ? iterate(mem_zero_q_step, q, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, q), 8, dst)) : 0 in
  let _r = (r > 0) ? iterate(p3775_mem_zero_step, r, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, r), 8, dst + q * 8 + (_q & 0))) : 0 in
  0 + ((_q + _r) & 0);

/// Executes p3775 copy step (2 args) -> int.
fn p3775_copy_step(st:int, i:int) -> int =
  let n = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  (i >= n) ? st : (let _w = w27_p3775_wr_b(w23_parity_3775_runner_pure_e3a824_rd64le(st, 16), i, w27_p3775_ub(w23_parity_3775_runner_pure_e3a824_rd64le(st, 8), i)) in st + (_w & 0));

/// Executes copy i32 from u8 step (2 args) -> int.
fn copy_i32_from_u8_step(st:int, i:int) -> int =
  let n = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  (i >= n) ? st : (let _w = w23_parity_3775_runner_pure_e3a824_wr32le(w23_parity_3775_runner_pure_e3a824_rd64le(st, 16), i * 4, w27_p3775_ub(w23_parity_3775_runner_pure_e3a824_rd64le(st, 8), i)) in st + (_w & 0));
/// Executes copy u8 from i32 step (2 args) -> int.
fn copy_u8_from_i32_step(st:int, i:int) -> int =
  let n = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  (i >= n) ? st : (let _w = w27_p3775_wr_b(w23_parity_3775_runner_pure_e3a824_rd64le(st, 16), i, w23_parity_3775_runner_pure_e3a824_rd32le(w23_parity_3775_runner_pure_e3a824_rd64le(st, 8), i * 4) & 255) in st + (_w & 0));

/// Executes copy words step (2 args) -> int.
fn copy_words_step(st:int, i:int) -> int =
  let n = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  (i >= n) ? st : (let _w = w23_parity_3775_runner_pure_e3a824_wr32le(w23_parity_3775_runner_pure_e3a824_rd64le(st, 16), i * 4, w23_parity_3775_runner_pure_e3a824_rd32le(w23_parity_3775_runner_pure_e3a824_rd64le(st, 8), i * 4)) in st + (_w & 0));
/// Implements copy words (4 args) -> int.
fn copy_words(src:int, dst:int, nw:int, scr:int) -> int =
  (nw <= 0) ? 0 : (iterate(copy_words_step, nw, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, nw), 8, src), 16, dst)) & 0);

/// Executes p3775 len step (2 args) -> int.
fn p3775_len_step(st:int, _i:int) -> int =
  (w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) != 0) ? st :
  (let p = w23_parity_3775_runner_pure_e3a824_rd64le(st, 8) in let n = w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) in
   (w27_p3775_ub(p, n) == 0) ? w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, 1) : w23_parity_3775_runner_pure_e3a824_wr64le(st, 16, n + 1));

/// Compare two NUL-terminated C-strings (max 512 B) via canonical std/slice bslice_cstr_eq.
fn p3775_cstr_eq(a:int, b:int, _scr:int) -> int = bslice_cstr_eq(a, b, 512);

/// Reads/parses p3775 parse u64 (2 args) -> int.
fn p3775_parse_u64(p:int, scr:int) -> int =
  (p <= 0 || w27_p3775_ub(p, 0) == 45) ? 0 : k_parse_i64(p, 0, 32, scr);

/// Implements p3775 join path (5 args) -> int.
fn p3775_join_path(out:int, cap:int, a:int, b:int, scr:int) -> int =
  let la = bslice_cstr_len(a, 512) in
  let lb = bslice_cstr_len(b, 512) in
  let ns = (la > 0 && w27_p3775_ub(a, la - 1) != 47) ? 1 : 0 in
  (la + ns + lb + 1 > cap) ? (0 - 1) :
  (let _c1 = (bslice_copy_n(out, 0, a, 0, la) + (scr & 0)) in
   let _sl = (ns != 0) ? w27_p3775_wr_b(out, la, 47) : 0 in
   let _c2 = (bslice_copy_n(out + la + ns + ((_c1 + _sl) & 0), 0, b, 0, lb) + (scr & 0)) in
   let _zz = w27_p3775_wr_b(out, la + ns + lb, 0) in
   0 + ((_c1 + _sl + _c2 + _zz) & 0));

/// Executes digits step (2 args) -> int.
fn digits_step(st:int, _i:int) -> int =
  let v = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in let r = w23_parity_3775_runner_pure_e3a824_rd64le(st, 8) in
  (v <= 0) ? st :
  (let _w = w27_p3775_wr_b(w23_parity_3775_runner_pure_e3a824_rd64le(st, 16), r, 48 + (v % 10)) in
   w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, v / 10), 8, r + 1) + (_w & 0));
/// Executes p3rpw16 rev copy step (2 args) -> int.
fn p3rpw16_rev_copy_step(st:int, i:int) -> int =
  let r = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  (i >= r) ? st :
  (let _w = w27_p3775_wr_b(w23_parity_3775_runner_pure_e3a824_rd64le(st, 16), i, w27_p3775_ub(w23_parity_3775_runner_pure_e3a824_rd64le(st, 8), r - 1 - i)) in st + (_w & 0));

/// Writes/updates p3775 fmt u64 (4 args) -> int.
fn p3775_fmt_u64(dst:int, v:int, rev:int, scr:int) -> int =
  (v == 0) ? (let _a = w27_p3775_wr_b(dst, 0, 48) in let _b = w27_p3775_wr_b(dst, 1, 0) in 1 + ((_a + _b) & 0)) :
  (let df = iterate(digits_step, 24, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, v), 8, 0), 16, rev)) in
   let r = w23_parity_3775_runner_pure_e3a824_rd64le(df, 8) in
   let cf = iterate(p3rpw16_rev_copy_step, r, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, r), 8, rev), 16, dst)) in
   let _z = w27_p3775_wr_b(dst, r, 0) in
   r + ((cf + _z) & 0));

/// Writes/updates fmt worker path (5 args) -> int.
fn fmt_worker_path(out:int, dir:int, tag:int, pid:int, fctx:int) -> int =
  let num = w23_parity_3775_runner_pure_e3a824_rd64le(fctx, 0) in
  let rev = w23_parity_3775_runner_pure_e3a824_rd64le(fctx, 8) in
  let scr = w23_parity_3775_runner_pure_e3a824_rd64le(fctx, 16) in
  let ln = p3775_fmt_u64(num, pid, rev, scr) in
  let ld = bslice_cstr_len(dir, 512) in
  let lt = bslice_cstr_len(tag, 512) in
  let ns = (ld == 0 || w27_p3775_ub(dir, ld - 1) != 47) ? 1 : 0 in
  let _c1 = (bslice_copy_n(out, 0, dir, 0, ld) + (scr & 0)) in
  let _sl = (ns != 0) ? w27_p3775_wr_b(out, ld, 47) : 0 in
  let _c2 = (bslice_copy_n(out + ld + ns + ((_c1 + _sl) & 0), 0, tag, 0, lt) + (scr & 0)) in
  let _c3 = (bslice_copy_n(out + ld + ns + lt + (_c2 & 0), 0, num, 0, ln) + (scr & 0)) in
  let _zz = w27_p3775_wr_b(out, ld + ns + lt + ln, 0) in
  0 + ((_c1 + _sl + _c2 + _c3 + _zz) & 0);

// I/O helpers
/// Writes/updates p3775 write all step (2 args) -> int.
effect(write, mmap)
fn p3775_write_all_step(st:int, _i:int) -> int =
  (w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) != 0) ? st :
  (let off = w23_parity_3775_runner_pure_e3a824_rd64le(st, 24) in let tot = w23_parity_3775_runner_pure_e3a824_rd64le(st, 32) in
   (off >= tot) ? w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, 1) :
   (let w = w27_p3775_fx_write(w23_parity_3775_runner_pure_e3a824_rd64le(st, 8), w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) + off, tot - off) in
    (w <= 0) ? w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, 2) : w23_parity_3775_runner_pure_e3a824_wr64le(st, 24, off + w)));
/// Implements p3775 w all (4 args) -> int.
effect(write, mmap)
fn p3775_w_all(fd:int, buf:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 :
  (w23_parity_3775_runner_pure_e3a824_rd64le(iterate(p3775_write_all_step, 1024, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, n)), 0) == 1) ? 0 : (0 - 1);
/// Write a NUL-terminated string (bounded to 512 B) to fd.
effect(write, mmap)
fn w_str(fd:int, s:int, scr:int, wscr:int) -> int = p3775_w_all(fd, s, bslice_cstr_len(s, 512), wscr);
/// Implements w u64 (6 args) -> int.
effect(write, mmap)
fn w_u64(fd:int, v:int, num:int, rev:int, scr:int, wscr:int) -> int =
  let ln = p3775_fmt_u64(num, v, rev, scr) in p3775_w_all(fd, num, ln, wscr);

/// Reads/parses w23 parity 3775 runner pure e3a824 read all step (2 args) -> int.
effect(read, mmap)
fn w23_parity_3775_runner_pure_e3a824_read_all_step(st:int, _i:int) -> int =
  (w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) != 0) ? st :
  (let got = w23_parity_3775_runner_pure_e3a824_rd64le(st, 24) in let cap = w23_parity_3775_runner_pure_e3a824_rd64le(st, 32) in
   (got >= cap) ? w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, 1) :
   (let r = w27_p3775_fx_read(w23_parity_3775_runner_pure_e3a824_rd64le(st, 8), w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) + got, cap - got) in
    (r <= 0) ? w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, (r == 0) ? 1 : 2) : w23_parity_3775_runner_pure_e3a824_wr64le(st, 24, got + r)));

/// Reads/parses p3775 read file into (4 args) -> int.
effect(openat, read, close, mmap)
fn p3775_read_file_into(path:int, buf:int, cap:int, scr:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  (fd < 0) ? (0 - 1) :
  (let rf = iterate(w23_parity_3775_runner_pure_e3a824_read_all_step, 4096, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, cap)) in
   let st = w23_parity_3775_runner_pure_e3a824_rd64le(rf, 0) in
   let tot = w23_parity_3775_runner_pure_e3a824_rd64le(rf, 24) in
   let extra = (st == 1 && tot == cap) ? w27_p3775_fx_read(fd, scr + 48, 1) : 0 in
   let _cl = sys_close(fd + (extra & 0)) in
   (st != 1 || extra > 0) ? ((0 - 1) + (_cl & 0)) : (tot + (_cl & 0)));

/// Writes/updates write all to file (5 args) -> int.
effect(openat, write, close, mmap)
fn write_all_to_file(path:int, buf:int, n:int, mode:int, scr:int) -> int =
  let fd = sys_openat(0 - 100, path, 655937, mode) in
  (fd < 0) ? (0 - 1) :
  (let w = p3775_w_all(fd, buf, n, scr) in
   let _cl = sys_close(fd + (w & 0)) in
   ((w == 0) ? 0 : (0 - 1)) + (_cl & 0));

/// Writes/updates write pad step (2 args) -> int.
effect(write, mmap)
fn write_pad_step(st:int, _i:int) -> int =
  let rem = w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) in
  (rem <= 0) ? st :
  (let ch = (rem > 65536) ? 65536 : rem in
   let _w = p3775_w_all(w23_parity_3775_runner_pure_e3a824_rd64le(st, 0), w23_parity_3775_runner_pure_e3a824_rd64le(st, 8), ch, w23_parity_3775_runner_pure_e3a824_rd64le(st, 24)) in
   w23_parity_3775_runner_pure_e3a824_wr64le(st, 16, rem - ch) + (_w & 0));

/// Writes/updates write s3 file (6 args) -> int.
effect(openat, write, close, mmap)
fn write_s3_file(path:int, h3:int, s2_buf:int, s2_len:int, zbuf:int, scr:int) -> int =
  let fd = sys_openat(0 - 100, path, 655937, 384) in
  (fd < 0) ? (0 - 1) :
  (let _w1 = p3775_w_all(fd, h3, 16, scr) in
   let _w2 = p3775_w_all(fd + (_w1 & 0), s2_buf, s2_len * 4, scr) in
   let pad_bytes = (760000 - s2_len) * 4 in
   let _mz = p3775_mem_zero(zbuf, 65536, scr) in
   let _wp = iterate(write_pad_step, 64, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, fd + ((_w1 + _w2 + _mz) & 0)), 8, zbuf), 16, pad_bytes), 24, scr + 64)) in
   let _cl = sys_close(fd + (_wp & 0)) in
   0 + (_cl & 0));

// ELF64 zero-libc check
/// Executes ph loop step (2 args) -> int.
fn ph_loop_step(st:int, i:int) -> int =
  (w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) != 0) ? st :
  (let phnum = w23_parity_3775_runner_pure_e3a824_rd64le(st, 8) in
   (i >= phnum) ? st :
   (let b = w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) in
    let pt = w23_parity_3775_runner_pure_e3a824_rd32le(b, w23_parity_3775_runner_pure_e3a824_rd64le(st, 24) + i * w23_parity_3775_runner_pure_e3a824_rd64le(st, 32)) in
    (pt == 2 || pt == 3) ? w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, 1) : st));

/// Executes sh loop step (2 args) -> int.
fn sh_loop_step(st:int, i:int) -> int =
  (w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) != 0) ? st :
  (let shnum = w23_parity_3775_runner_pure_e3a824_rd64le(st, 8) in
   (i >= shnum) ? st :
   (let b = w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) in
    let stype = w23_parity_3775_runner_pure_e3a824_rd32le(b, w23_parity_3775_runner_pure_e3a824_rd64le(st, 24) + i * w23_parity_3775_runner_pure_e3a824_rd64le(st, 32) + 4) in
    (stype == 6) ? w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, 1) : st));

/// Verifies check elf64 zero libc (3 args) -> int.
fn check_elf64_zero_libc(b:int, len:int, scr:int) -> int =
  (len < 64) ? 0 :
  (w27_p3775_ub(b, 0) != 127 || w27_p3775_ub(b, 1) != 69 || w27_p3775_ub(b, 2) != 76 || w27_p3775_ub(b, 3) != 70) ? 0 :
  (w27_p3775_ub(b, 4) != 2 || w27_p3775_ub(b, 5) != 1) ? 0 :
  (rd16le(b, 18) != 62) ? 0 :
  (let phoff = w23_parity_3775_runner_pure_e3a824_rd64le(b, 32) in
   let phent = rd16le(b, 54) in
   let phnum = rd16le(b, 56) in
   (phoff == 0 || phent < 56 || phoff + phent * phnum > len) ? 0 :
   (let pf = iterate(ph_loop_step, phnum, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, 0), 8, phnum), 16, b), 24, phoff), 32, phent)) in
    (w23_parity_3775_runner_pure_e3a824_rd64le(pf, 0) != 0) ? 0 :
    (let shoff = w23_parity_3775_runner_pure_e3a824_rd64le(b, 40) in
     let shent = rd16le(b, 58) in
     let shnum = rd16le(b, 60) in
     (shoff != 0 && shent >= 64 && shoff + shent * shnum <= len) ?
       ((w23_parity_3775_runner_pure_e3a824_rd64le(iterate(sh_loop_step, shnum, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, 0), 8, shnum), 16, b), 24, shoff), 32, shent)), 0) == 0) ? 1 : 0) :
       1)));

// run_elf_files
/// Executes run elf files (6 args) -> int.
effect(fork, openat, dup2, close, execve, exit_group, wait4, mmap)
fn run_elf_files(exe:int, in_p:int, out_p:int, av:int, ep:int, ectx:int) -> int =
  let wst = w23_parity_3775_runner_pure_e3a824_rd64le(ectx, 0) in
  let scr = w23_parity_3775_runner_pure_e3a824_rd64le(ectx, 8) in
  let pid = w27_p3775_fx_fork() in
  (pid < 0) ? (0 - 1) :
  (pid == 0) ?
    (let in_fd = sys_openat(0 - 100, in_p, 655360, 0) in
     (in_fd < 0) ? sys_exit(126) :
     (let out_fd = sys_openat(0 - 100, out_p, 655937, 384) in
      (out_fd < 0) ? sys_exit(126) :
      (let dn = sys_openat(0 - 100, s_devnull(scr), 524289, 0) in
       let _d0 = w27_p3775_fx_dup2(in_fd, 0) in
       let _d1 = w27_p3775_fx_dup2(out_fd, 1) in
       let _d2 = (dn >= 0) ? w27_p3775_fx_dup2(dn, 2) : 0 in
       let _c0 = (in_fd > 2) ? sys_close(in_fd + (_d0 & 0)) : 0 in
       let _c1 = (out_fd > 2) ? sys_close(out_fd + (_d1 & 0)) : 0 in
       let _c2 = (dn > 2) ? sys_close(dn + (_d2 & 0)) : 0 in
       let _a0 = w23_parity_3775_runner_pure_e3a824_wr64le(av, 0, exe) in
       let _a1 = w23_parity_3775_runner_pure_e3a824_wr64le(av, 8, 0) in
       let _e0 = w23_parity_3775_runner_pure_e3a824_wr64le(ep, 0, 0) in
       let _ex = w27_p3775_fx_execve(exe + ((_c0 + _c1 + _c2 + _a0 + _a1 + _e0) & 0), av, ep) in
       sys_exit(127 + (_ex & 0))))) :
  (let _ws = w23_parity_3775_runner_pure_e3a824_wr32le(wst, 0, 0) in
   let r = w27_p3775_fx_wait4(pid, wst + (_ws & 0), 0, 0) in
   (r != pid) ? (0 - 1) :
   (let st = w23_parity_3775_runner_pure_e3a824_rd32le(wst, 0) in
    ((st & 127) != 0) ? (0 - 2) : ((st >> 8) & 255)));

// Manifest parser
// State in st:
//   0: i (cur byte offset in m)
//   8: mlen
//  16: manifest ptr
//  24: rel_pool ptr
//  32: rel_pool_used
//  40: entries ptr
//  48: entry_count
//  56: scr ptr (for p3775_parse_u64/copy)
//  64: f_ptrs[8] (8*8=64B)
// 128: f_lens[8] (8*8=64B)
/// Executes skip eol step (2 args) -> int.
fn skip_eol_step(st:int, _k:int) -> int =
  let i = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in let mlen = w23_parity_3775_runner_pure_e3a824_rd64le(st, 8) in
  (i >= mlen || w27_p3775_ub(w23_parity_3775_runner_pure_e3a824_rd64le(st, 16), i) == 10) ? st : w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, i + 1);

/// Executes split fields step (2 args) -> int.
fn split_fields_step(st:int, _k:int) -> int =
  (w23_parity_3775_runner_pure_e3a824_rd64le(st, 208) != 0) ? st :
  (let i = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in let mlen = w23_parity_3775_runner_pure_e3a824_rd64le(st, 8) in let m = w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) in
   let fc = w23_parity_3775_runner_pure_e3a824_rd64le(st, 192) in let fs = w23_parity_3775_runner_pure_e3a824_rd64le(st, 200) in
   (i == mlen || w27_p3775_ub(m, i) == 9 || w27_p3775_ub(m, i) == 10) ?
     (let _sf = (fc < 8) ? (let _p = w23_parity_3775_runner_pure_e3a824_wr64le(st, 64 + fc * 8, m + fs) in let _l = w23_parity_3775_runner_pure_e3a824_wr64le(st, 128 + fc * 8, i - fs) in w23_parity_3775_runner_pure_e3a824_wr64le(st, 192, fc + 1) + ((_p + _l) & 0)) : 0 in
      (i == mlen || w27_p3775_ub(m, i) == 10) ?
        w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, (i < mlen) ? (i + 1) : i), 208, 1) + (_sf & 0) :
        w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, i + 1), 200, i + 1) + (_sf & 0)) :
     w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, i + 1));

/// Reads/parses parse manifest step (2 args) -> int.
fn parse_manifest_step(st:int, _k:int) -> int =
  let i = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in let mlen = w23_parity_3775_runner_pure_e3a824_rd64le(st, 8) in let cnt = w23_parity_3775_runner_pure_e3a824_rd64le(st, 48) in
  (i >= mlen || cnt >= 4200 || w23_parity_3775_runner_pure_e3a824_rd64le(st, 216) != 0) ? st :
  (let m = w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) in
   let b = w27_p3775_ub(m, i) in
   (b == 35 || b == 10) ?
     (let _sk = iterate(skip_eol_step, 1024, st) in
      let ni = w23_parity_3775_runner_pure_e3a824_rd64le(_sk, 0) in
      w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, (ni < mlen) ? (ni + 1) : ni)) :
   (let _init = w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 192, 0), 200, i), 208, 0) in
    let _sp = iterate(split_fields_step, 1024, _init) in
    let fc = w23_parity_3775_runner_pure_e3a824_rd64le(_sp, 192) in
    (fc < 8) ? st :
    (let rp = w23_parity_3775_runner_pure_e3a824_rd64le(st, 24) in let rused = w23_parity_3775_runner_pure_e3a824_rd64le(st, 32) in
     let f0 = w23_parity_3775_runner_pure_e3a824_rd64le(st, 64) in let l0 = w23_parity_3775_runner_pure_e3a824_rd64le(st, 128) in
     (rused + l0 + 1 >= 2097152) ? w23_parity_3775_runner_pure_e3a824_wr64le(st, 216, 1) :
     (let scr = w23_parity_3775_runner_pure_e3a824_rd64le(st, 56) in
      let _cp = (bslice_copy_n(rp + rused, 0, f0, 0, l0) + (scr & 0)) in
      let _zz = w27_p3775_wr_b(rp, rused + l0, 0) in
      let _z1 = w27_p3775_wr_b(w23_parity_3775_runner_pure_e3a824_rd64le(st, 72), w23_parity_3775_runner_pure_e3a824_rd64le(st, 136), 0) in
      let _z3 = w27_p3775_wr_b(w23_parity_3775_runner_pure_e3a824_rd64le(st, 88), w23_parity_3775_runner_pure_e3a824_rd64le(st, 152), 0) in
      let _z4 = w27_p3775_wr_b(w23_parity_3775_runner_pure_e3a824_rd64le(st, 96), w23_parity_3775_runner_pure_e3a824_rd64le(st, 160), 0) in
      let _z5 = w27_p3775_wr_b(w23_parity_3775_runner_pure_e3a824_rd64le(st, 104), w23_parity_3775_runner_pure_e3a824_rd64le(st, 168), 0) in
      let _z6 = w27_p3775_wr_b(w23_parity_3775_runner_pure_e3a824_rd64le(st, 112), w23_parity_3775_runner_pure_e3a824_rd64le(st, 176), 0) in
      let _z7 = w27_p3775_wr_b(w23_parity_3775_runner_pure_e3a824_rd64le(st, 120), w23_parity_3775_runner_pure_e3a824_rd64le(st, 184), 0) in
      let e = w23_parity_3775_runner_pure_e3a824_rd64le(st, 40) + cnt * 32 in
      let f3 = w23_parity_3775_runner_pure_e3a824_rd64le(st, 88) in
      let grp = (w27_p3775_ub(f3, 0) == 114 && w27_p3775_ub(f3, 1) == 48) ? 1 : 0 in
      let _e0 = w23_parity_3775_runner_pure_e3a824_wr32le(e, 0, rused) in
      let _e1 = w23_parity_3775_runner_pure_e3a824_wr32le(e, 4, p3775_parse_u64(w23_parity_3775_runner_pure_e3a824_rd64le(st, 72), scr + (_z1 & 0))) in
      let _e2 = w23_parity_3775_runner_pure_e3a824_wr32le(e, 8, grp) in
      let _e3 = w23_parity_3775_runner_pure_e3a824_wr32le(e, 12, p3775_parse_u64(w23_parity_3775_runner_pure_e3a824_rd64le(st, 96), scr + (_z4 & 0))) in
      let _e4 = w23_parity_3775_runner_pure_e3a824_wr32le(e, 16, p3775_parse_u64(w23_parity_3775_runner_pure_e3a824_rd64le(st, 104), scr + (_z5 & 0))) in
      let _e5 = w23_parity_3775_runner_pure_e3a824_wr32le(e, 20, p3775_parse_u64(w23_parity_3775_runner_pure_e3a824_rd64le(st, 112), scr + (_z6 & 0))) in
      let _e6 = w23_parity_3775_runner_pure_e3a824_wr32le(e, 24, p3775_parse_u64(w23_parity_3775_runner_pure_e3a824_rd64le(st, 120), scr + (_z7 & 0))) in
      w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 32, rused + l0 + 1), 48, cnt + 1) + ((_cp + _zz + _z3 + _e0 + _e1 + _e2 + _e3 + _e4 + _e5 + _e6) & 0)))));

// Memory map offsets (base = mem, size = 31457280 bytes = 30 MiB)
//   0:          manifest (2 MiB = 2097152)
//   2097152:    rel_pool (2 MiB = 2097152)
//   4194304:    entries  (4200*32 = 134400)
//   4390912:    atlas    (64 KiB = 65536)
//   4456448:    src_buf  (512 KiB = 524288)
//   4980736:    in_buf   (12 MiB = 12582912)
//   17563648:   out_buf  (12 MiB = 12582912)
//   30146560:   elf_buf  (1 MiB = 1048576)
//   31195136:   sel      (4200*4 = 16800)
//   31215616:   meta/paths/scratch (241664 B)

/// Executes geo hdr step (2 args) -> int.
fn geo_hdr_step(st:int, k:int) -> int =
  let gn = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  let _w = w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_rd64le(st, 8), 16 + k * 8, (k < gn) ? 32 : 0) in st + (_w & 0);

/// Reads/parses run load src (6 args) -> int.
effect(openat, read, close, mmap)
fn run_load_src(root:int, rel:int, cached_rel:int, cached_len_p:int, full_p:int, lctx:int) -> int =
  let src_buf = w23_parity_3775_runner_pure_e3a824_rd64le(lctx, 0) in
  let scr = w23_parity_3775_runner_pure_e3a824_rd64le(lctx, 8) in
  let need_load = (p3775_cstr_eq(rel, cached_rel, scr) == 0 || w23_parity_3775_runner_pure_e3a824_rd64le(cached_len_p, 0) < 0) ? 1 : 0 in
  (need_load == 0) ? w23_parity_3775_runner_pure_e3a824_rd64le(cached_len_p, 0) :
  (let jp = p3775_join_path(full_p, 512, root, rel, scr) in
   (jp != 0) ? (0 - 1) :
   (let sl = p3775_read_file_into(full_p, src_buf, 524288, scr) in
    (sl <= 0) ? (0 - 1) :
    (let rl = bslice_cstr_len(rel, 512) in
     (rl >= 512) ? (0 - 1) :
     (let _cr = (bslice_copy_n(cached_rel, 0, rel, 0, rl + 1) + (scr & 0)) in
      let _cl = w23_parity_3775_runner_pure_e3a824_wr64le(cached_len_p, 0, sl) in
      sl + ((_cr + _cl) & 0)))));

/// Executes run stage1 (4 args) -> int.
effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn run_stage1(g_builder:int, ord:int, slen:int, sctx:int) -> int =
  let src_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 0) in
  let in_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 8) in
  let out_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 16) in
  let elf_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 24) in
  let in_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 32) in
  let out_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 40) in
  let elf_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 48) in
  let zok_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 56) in
  let av = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 64) in
  let ep = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 72) in
  let wst = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 80) in
  let scr = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 88) in
  let ectx = sctx + 96 in
  (32 + slen * 4 > 12582912) ? (0 - 1) :
  (let _h1a = w23_parity_3775_runner_pure_e3a824_wr64le(in_buf, 0, 1048576) in
   let _h1b = w23_parity_3775_runner_pure_e3a824_wr64le(in_buf, 8, slen) in
   let _h1c = w23_parity_3775_runner_pure_e3a824_wr64le(in_buf, 16, slen) in
   let _h1d = w23_parity_3775_runner_pure_e3a824_wr64le(in_buf, 24, ord) in
   let _s1i = iterate(copy_i32_from_u8_step, slen, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, slen), 8, src_buf), 16, in_buf + 32)) in
   let _w1 = write_all_to_file(in_p, in_buf, 32 + slen * 4 + ((_h1a + _h1b + _h1c + _h1d + _s1i) & 0), 384, scr) in
   (_w1 != 0) ? (0 - 1) :
   (let r1 = run_elf_files(g_builder, in_p, out_p, av, ep, ectx) in
    (r1 != 0) ? (0 - 2) :
    (let o1 = p3775_read_file_into(out_p, out_buf, 12582912, scr) in
     (o1 < 8196) ? (0 - 2) :
     (let s1_st = w23_parity_3775_runner_pure_e3a824_rd32le(out_buf, 0) in
      let s1_len = w23_parity_3775_runner_pure_e3a824_rd32le(out_buf, 4) in
      (s1_st != 1 || s1_len <= 0 || 8192 + s1_len * 4 > o1) ? (0 - 2) : s1_len))));

/// Executes run stage2 (4 args) -> int.
effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn run_stage2(g_resolver:int, regions:int, s1_len:int, sctx:int) -> int =
  let src_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 0) in
  let in_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 8) in
  let out_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 16) in
  let elf_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 24) in
  let in_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 32) in
  let out_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 40) in
  let elf_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 48) in
  let zok_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 56) in
  let av = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 64) in
  let ep = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 72) in
  let wst = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 80) in
  let scr = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 88) in
  let ectx = sctx + 96 in
  (80 + s1_len * 4 > 12582912) ? (0 - 3) :
  (let _h2a = w23_parity_3775_runner_pure_e3a824_wr64le(in_buf, 0, 1048576) in
   let _h2b = w23_parity_3775_runner_pure_e3a824_wr64le(in_buf, 8, s1_len) in
   let gn0 = (regions > 0) ? regions : 1 in
   let gn = (gn0 > 8) ? 8 : gn0 in
   let _hg = iterate(geo_hdr_step, 8, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, gn), 8, in_buf + ((_h2a + _h2b) & 0))) in
   let _c2 = copy_words(out_buf + 8192, in_buf + 80 + (_hg & 0), s1_len, scr) in
   let _w2 = write_all_to_file(in_p, in_buf, 80 + s1_len * 4 + (_c2 & 0), 384, scr) in
   (_w2 != 0) ? (0 - 3) :
   (let r2 = run_elf_files(g_resolver, in_p, out_p, av, ep, ectx) in
    (r2 != 0) ? (0 - 3) :
    (let o2 = p3775_read_file_into(out_p, out_buf, 12582912, scr) in
     (o2 < 8196) ? (0 - 3) :
     (let s2_st = w23_parity_3775_runner_pure_e3a824_rd32le(out_buf, 0) in
      let s2_len = w23_parity_3775_runner_pure_e3a824_rd32le(out_buf, 4) in
      (s2_st != 1 || s2_len <= 0 || s2_len > 760000 || 8192 + s2_len * 4 > o2) ? (0 - 3) : s2_len))));

/// Executes run stage3 (4 args) -> int.
effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn run_stage3(g_projector:int, h3:int, s2_len:int, sctx:int) -> int =
  let src_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 0) in
  let in_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 8) in
  let out_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 16) in
  let elf_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 24) in
  let in_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 32) in
  let out_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 40) in
  let elf_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 48) in
  let zok_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 56) in
  let av = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 64) in
  let ep = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 72) in
  let wst = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 80) in
  let scr = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 88) in
  let ectx = sctx + 96 in
  let _h3a = w23_parity_3775_runner_pure_e3a824_wr64le(h3, 0, 1048576) in
  let _h3b = w23_parity_3775_runner_pure_e3a824_wr64le(h3, 8, 760000) in
  let _w3 = write_s3_file(in_p, h3 + ((_h3a + _h3b) & 0), out_buf + 8192, s2_len, in_buf, scr) in
  (_w3 != 0) ? (0 - 4) :
  (let r3 = run_elf_files(g_projector, in_p, out_p, av, ep, ectx) in
   (r3 != 0) ? (0 - 4) :
   (let o3 = p3775_read_file_into(out_p, out_buf, 12582912, scr) in
    let off3 = 44016 in
    (off3 + 8 > o3) ? (0 - 4) :
    (let magic = w23_parity_3775_runner_pure_e3a824_rd32le(out_buf, off3) in
     let n = w23_parity_3775_runner_pure_e3a824_rd32le(out_buf, off3 + 4) in
     (magic != 91001 || n <= 0) ? (0 - 4) :
     (let ir_words = 4 + 5 * n in
      (off3 + ir_words * 4 > o3) ? (0 - 4) : ir_words))));

/// Executes run stage4 (5 args) -> int.
effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn run_stage4(g_emitter:int, atlas:int, atlas_bytes:int, ir_words:int, sctx:int) -> int =
  let src_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 0) in
  let in_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 8) in
  let out_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 16) in
  let elf_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 24) in
  let in_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 32) in
  let out_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 40) in
  let elf_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 48) in
  let zok_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 56) in
  let av = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 64) in
  let ep = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 72) in
  let wst = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 80) in
  let scr = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 88) in
  let ectx = sctx + 96 in
  let off3 = 44016 in
  let atlas_words = atlas_bytes / 4 in
  let loan_words = ir_words + atlas_words in
  (16 + loan_words * 4 > 12582912) ? (0 - 5) :
  (let _h4a = w23_parity_3775_runner_pure_e3a824_wr64le(in_buf, 0, 2097152) in
   let _h4b = w23_parity_3775_runner_pure_e3a824_wr64le(in_buf, 8, loan_words) in
   let _c4a = copy_words(out_buf + off3, in_buf + 16 + ((_h4a + _h4b) & 0), ir_words, scr) in
   let _c4b = copy_words(atlas, in_buf + 16 + ir_words * 4 + (_c4a & 0), atlas_words, scr) in
   let _w4 = write_all_to_file(in_p, in_buf, 16 + loan_words * 4 + (_c4b & 0), 384, scr) in
   (_w4 != 0) ? (0 - 5) :
   (let r4 = run_elf_files(g_emitter, in_p, out_p, av, ep, ectx) in
    (r4 != 0) ? (0 - 5) :
    (let o4 = p3775_read_file_into(out_p, out_buf, 12582912, scr) in
     (o4 < 16) ? (0 - 5) :
     (let s4_st = w23_parity_3775_runner_pure_e3a824_rd32le(out_buf, 0) in
      let s4_len = w23_parity_3775_runner_pure_e3a824_rd32le(out_buf, 4) in
      let s4_ok = w23_parity_3775_runner_pure_e3a824_rd32le(out_buf, 12) in
      let moff = 1048576 in
      (s4_st != 1 || s4_ok != 1 || s4_len <= 0 || moff + s4_len * 4 > o4) ? (0 - 5) : s4_len))));

/// Executes run stage5 (4 args) -> int.
effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn run_stage5(g_linker:int, e:int, s4_len:int, sctx:int) -> int =
  let src_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 0) in
  let in_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 8) in
  let out_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 16) in
  let elf_buf = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 24) in
  let in_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 32) in
  let out_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 40) in
  let elf_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 48) in
  let zok_p = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 56) in
  let av = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 64) in
  let ep = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 72) in
  let wst = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 80) in
  let scr = w23_parity_3775_runner_pure_e3a824_rd64le(sctx, 88) in
  let ectx = sctx + 96 in
  let regions = w23_parity_3775_runner_pure_e3a824_rd32le(e, 12) in
  let scalars = w23_parity_3775_runner_pure_e3a824_rd32le(e, 16) in
  let bool_mask = w23_parity_3775_runner_pure_e3a824_rd32le(e, 20) in
  let res_sc = w23_parity_3775_runner_pure_e3a824_rd32le(e, 24) in
  let s4_off = w23_parity_3775_runner_pure_e3a824_rd32le(out_buf, 8) in
  let moff = 1048576 in
  let flags = res_sc * 2 + 4 in
  let pay_words = 8 + s4_len in
  (16 + pay_words * 4 > 12582912) ? (0 - 6) :
  (let _h5a = w23_parity_3775_runner_pure_e3a824_wr64le(in_buf, 0, 2097152) in
   let _h5b = w23_parity_3775_runner_pure_e3a824_wr64le(in_buf, 8, pay_words) in
   let _p0 = w23_parity_3775_runner_pure_e3a824_wr32le(in_buf, 16, 92001) in
   let _p1 = w23_parity_3775_runner_pure_e3a824_wr32le(in_buf, 20, s4_len) in
   let _p2 = w23_parity_3775_runner_pure_e3a824_wr32le(in_buf, 24, s4_off) in
   let _p3 = w23_parity_3775_runner_pure_e3a824_wr32le(in_buf, 28, regions) in
   let _p4 = w23_parity_3775_runner_pure_e3a824_wr32le(in_buf, 32, scalars) in
   let _p5 = w23_parity_3775_runner_pure_e3a824_wr32le(in_buf, 36, bool_mask) in
   let _p6 = w23_parity_3775_runner_pure_e3a824_wr32le(in_buf, 40, flags) in
   let _p7 = w23_parity_3775_runner_pure_e3a824_wr32le(in_buf, 44, 0) in
   let _c5 = copy_words(out_buf + moff, in_buf + 48 + ((_h5a + _h5b + _p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7) & 0), s4_len, scr) in
   let _w5 = write_all_to_file(in_p, in_buf, 16 + pay_words * 4 + (_c5 & 0), 384, scr) in
   (_w5 != 0) ? (0 - 6) :
   (let r5 = run_elf_files(g_linker, in_p, out_p, av, ep, ectx) in
    (r5 != 0) ? (0 - 6) :
    (let o5 = p3775_read_file_into(out_p, out_buf, 12582912, scr) in
     (o5 < 256) ? (0 - 6) :
     (let s5_st = w23_parity_3775_runner_pure_e3a824_rd32le(out_buf, 0) in
      let elf_words = w23_parity_3775_runner_pure_e3a824_rd32le(out_buf, 4) in
      (s5_st != 1 || elf_words <= 176 || elf_words > 1048576 || 256 + elf_words * 4 > o5) ? (0 - 6) :
      (let _ce = iterate(copy_u8_from_i32_step, elf_words, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, elf_words), 8, out_buf + 256), 16, elf_buf)) in
       (check_elf64_zero_libc(elf_buf + (_ce & 0), elf_words, scr) == 0) ? (0 - 7) :
       (let _zz = w23_parity_3775_runner_pure_e3a824_wr64le(zok_p, 0, 1) in
        let _we = write_all_to_file(elf_p, elf_buf, elf_words + (_zz & 0), 448, scr) in
        (_we != 0) ? (0 - 8) :
        (let in_bytes = (regions * 32 + scalars) * 8 in
         let _mz = (in_bytes > 0) ? p3775_mem_zero(in_buf, in_bytes, scr) : 0 in
         let _wi = write_all_to_file(in_p, in_buf, in_bytes + (_mz & 0), 384, scr) in
         (_wi != 0) ? (0 - 8) :
         (let rc = run_elf_files(elf_p, in_p, out_p, av, ep, ectx) in
          (rc == 0) ? 0 : (0 - 9)))))))));

/// Executes run one (5 args) -> int.
effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn run_one(mem:int, meta:int, root:int, e:int, rctx:int) -> int =
  let in_p = w23_parity_3775_runner_pure_e3a824_rd64le(rctx, 0) in
  let out_p = w23_parity_3775_runner_pure_e3a824_rd64le(rctx, 8) in
  let elf_p = w23_parity_3775_runner_pure_e3a824_rd64le(rctx, 16) in
  let zok_p = w23_parity_3775_runner_pure_e3a824_rd64le(rctx, 24) in
  let src_buf = mem + 4456448 in
  let in_buf = mem + 4980736 in
  let out_buf = mem + 17563648 in
  let elf_buf = mem + 30146560 in
  let av = meta + 4608 in
  let ep = meta + 4672 in
  let wst = meta + 4736 in
  let scr = meta + 4864 in
  let sctx = meta + 14400 in
  let _sc0 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 0, src_buf) in
  let _sc1 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 8, in_buf) in
  let _sc2 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 16, out_buf) in
  let _sc3 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 24, elf_buf) in
  let _sc4 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 32, in_p) in
  let _sc5 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 40, out_p) in
  let _sc6 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 48, elf_p) in
  let _sc7 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 56, zok_p) in
  let _sc8 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 64, av) in
  let _sc9 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 72, ep) in
  let _sc10 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 80, wst) in
  let _sc11 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 88, scr) in
  let _ec0 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 96, wst) in
  let _ec1 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 104, scr) in
  let _lc0 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 112, src_buf) in
  let _lc1 = w23_parity_3775_runner_pure_e3a824_wr64le(sctx, 120, scr) in
  let _dep = (_sc0 + _sc1 + _sc2 + _sc3 + _sc4 + _sc5 + _sc6 + _sc7 + _sc8 + _sc9 + _sc10 + _sc11 + _ec0 + _ec1 + _lc0 + _lc1) & 0 in
  let slen = run_load_src(root, mem + 2097152 + w23_parity_3775_runner_pure_e3a824_rd32le(e, 0), meta + 2560, meta + 3072, meta + 3584, sctx + 112 + _dep) in
  (slen <= 0) ? (0 - 1) :
  (let s1_len = run_stage1(meta, w23_parity_3775_runner_pure_e3a824_rd32le(e, 4), slen, sctx) in
   (s1_len <= 0) ? s1_len :
   (let s2_len = run_stage2(meta + 512, w23_parity_3775_runner_pure_e3a824_rd32le(e, 12), s1_len, sctx) in
    (s2_len <= 0) ? s2_len :
    (let ir_words = run_stage3(meta + 1024, meta + 5120, s2_len, sctx) in
     (ir_words <= 0) ? ir_words :
     (let s4_len = run_stage4(meta + 1536, mem + 4390912, w23_parity_3775_runner_pure_e3a824_rd64le(meta + 4104, 0), ir_words, sctx) in
      (s4_len <= 0) ? s4_len :
      run_stage5(meta + 2048, e, s4_len, sctx)))));

// Worker loop step
/// Executes worker step (2 args) -> int.
effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn worker_step(st:int, _k:int) -> int =
  let idx = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  let sel_n = w23_parity_3775_runner_pure_e3a824_rd64le(st, 8) in
  (idx >= sel_n) ? st :
  (let mem = w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) in
   let meta = w23_parity_3775_runner_pure_e3a824_rd64le(st, 24) in
   let root = w23_parity_3775_runner_pure_e3a824_rd64le(st, 32) in
   let sel = mem + 31195136 in
   let entries = mem + 4194304 in
   let ei = w23_parity_3775_runner_pure_e3a824_rd32le(sel, idx * 4) in
   let e = entries + ei * 32 in
   let in_p = w23_parity_3775_runner_pure_e3a824_rd64le(st, 40) in
   let out_p = w23_parity_3775_runner_pure_e3a824_rd64le(st, 48) in
   let elf_p = w23_parity_3775_runner_pure_e3a824_rd64le(st, 56) in
   let ws = w23_parity_3775_runner_pure_e3a824_rd64le(st, 64) in
   let w = w23_parity_3775_runner_pure_e3a824_rd64le(st, 72) in
   let jobs = w23_parity_3775_runner_pure_e3a824_rd64le(st, 80) in
   let zok_p = meta + 5184 in
   let _zz = w23_parity_3775_runner_pure_e3a824_wr64le(zok_p, 0, 0) in
   let rctx = meta + 14368 in
     let _rc0 = w23_parity_3775_runner_pure_e3a824_wr64le(rctx, 0, in_p) in
     let _rc1 = w23_parity_3775_runner_pure_e3a824_wr64le(rctx, 8, out_p) in
     let _rc2 = w23_parity_3775_runner_pure_e3a824_wr64le(rctx, 16, elf_p) in
     let _rc3 = w23_parity_3775_runner_pure_e3a824_wr64le(rctx, 24, zok_p) in
     let rc = run_one(mem, meta, root, e, rctx + ((_zz + _rc0 + _rc1 + _rc2 + _rc3) & 0)) in
   let zok = w23_parity_3775_runner_pure_e3a824_rd64le(zok_p, 0) in
   let grp = w23_parity_3775_runner_pure_e3a824_rd32le(e, 8) in
   let _u0 = w23_parity_3775_runner_pure_e3a824_wr64le(ws, 0, w23_parity_3775_runner_pure_e3a824_rd64le(ws, 0) + 1) in
   let _u1 = (grp == 0) ? w23_parity_3775_runner_pure_e3a824_wr64le(ws, 24, w23_parity_3775_runner_pure_e3a824_rd64le(ws, 24) + 1) : w23_parity_3775_runner_pure_e3a824_wr64le(ws, 40, w23_parity_3775_runner_pure_e3a824_rd64le(ws, 40) + 1) in
   let _u2 = (zok != 0) ? w23_parity_3775_runner_pure_e3a824_wr64le(ws, 56, w23_parity_3775_runner_pure_e3a824_rd64le(ws, 56) + 1) : 0 in
   let _u3 = (rc == 0) ?
     (let _pa = w23_parity_3775_runner_pure_e3a824_wr64le(ws, 8, w23_parity_3775_runner_pure_e3a824_rd64le(ws, 8) + 1) in
      ((grp == 0) ? w23_parity_3775_runner_pure_e3a824_wr64le(ws, 32, w23_parity_3775_runner_pure_e3a824_rd64le(ws, 32) + 1) : w23_parity_3775_runner_pure_e3a824_wr64le(ws, 48, w23_parity_3775_runner_pure_e3a824_rd64le(ws, 48) + 1)) + (_pa & 0)) :
     (let prev_f = w23_parity_3775_runner_pure_e3a824_rd64le(ws, 16) in
      let _ff = (prev_f == 0 && w == 0) ?
        (let scr = meta + 4864 in
         let num = meta + 5200 in
         let rev = meta + 5264 in
         let wscr = meta + 5328 in
         let _a = w_str(2, s_ff1(scr + 48), scr, wscr) in
         let _b = w_u64(2, 0 - rc, num, rev, scr, wscr) in
         let _c = w_str(2, s_ff2(scr + 48), scr, wscr) in
         let _d = w_str(2, mem + 2097152 + w23_parity_3775_runner_pure_e3a824_rd32le(e, 0), scr, wscr) in
         let _e = w_str(2, p3775_s_nl(scr + 48), scr, wscr) in
         0 + ((_a + _b + _c + _d + _e) & 0)) : 0 in
      w23_parity_3775_runner_pure_e3a824_wr64le(ws, 16, prev_f + 1) + (_ff & 0)) in
   w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, idx + jobs) + ((_u0 + _u1 + _u2 + _u3) & 0));

// Quick/full selection
/// Executes sel quick step (2 args) -> int.
fn sel_quick_step(st:int, i:int) -> int =
  let cnt = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  (i >= cnt) ? st :
  (let entries = w23_parity_3775_runner_pure_e3a824_rd64le(st, 8) in
   let sel = w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) in
   let sn = w23_parity_3775_runner_pure_e3a824_rd64le(st, 24) in
   let qb = w23_parity_3775_runner_pure_e3a824_rd64le(st, 32) in
   let qr = w23_parity_3775_runner_pure_e3a824_rd64le(st, 40) in
   let grp = w23_parity_3775_runner_pure_e3a824_rd32le(entries + i * 32, 8) in
   (grp == 0 && qb < 64) ? (let _w = w23_parity_3775_runner_pure_e3a824_wr32le(sel, sn * 4, i) in w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 24, sn + 1), 32, qb + 1) + (_w & 0)) :
   (grp == 1 && qr < 64) ? (let _w = w23_parity_3775_runner_pure_e3a824_wr32le(sel, sn * 4, i) in w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 24, sn + 1), 40, qr + 1) + (_w & 0)) :
   st);

/// Executes sel full step (2 args) -> int.
fn sel_full_step(st:int, i:int) -> int =
  let cnt = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  (i >= cnt) ? st : (let _w = w23_parity_3775_runner_pure_e3a824_wr32le(w23_parity_3775_runner_pure_e3a824_rd64le(st, 16), i * 4, i) in st + (_w & 0));

// Argument parser step
/// Reads/parses p3775 parse args step (2 args) -> int.
fn p3775_parse_args_step(st:int, _k:int) -> int =
  let i = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in let ac = w23_parity_3775_runner_pure_e3a824_rd64le(st, 8) in
  (i >= ac) ? st :
  (let scr = w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) in
   let a = cli_argv_ptr(i) in
   (p3775_cstr_eq(a, s_f_root(scr + 48), scr) != 0 && i + 1 < ac) ?
     w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 24, cli_argv_ptr(i + 1)), 0, i + 2) :
   (p3775_cstr_eq(a, s_f_manifest(scr + 48), scr) != 0 && i + 1 < ac) ?
     w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 32, cli_argv_ptr(i + 1)), 0, i + 2) :
   (p3775_cstr_eq(a, s_f_tmpdir(scr + 48), scr) != 0 && i + 1 < ac) ?
     w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 40, cli_argv_ptr(i + 1)), 0, i + 2) :
   (p3775_cstr_eq(a, s_f_quick(scr + 48), scr) != 0) ?
     w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 48, 1), 0, i + 1) :
   (p3775_cstr_eq(a, s_f_full(scr + 48), scr) != 0) ?
     w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 48, 0), 0, i + 1) :
   (p3775_cstr_eq(a, s_f_json(scr + 48), scr) != 0) ?
     w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 56, 1), 0, i + 1) :
   (p3775_cstr_eq(a, s_f_jobs(scr + 48), scr) != 0) ?
     ((i + 1 >= ac) ? w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 72, 1), 0, ac) :
      (let j0 = p3775_parse_u64(cli_argv_ptr(i + 1), scr) in
       (j0 < 1 || j0 > 16) ?
         w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 72, 1), 0, ac) :
         w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(st, 64, j0), 0, i + 2))) :
   w23_parity_3775_runner_pure_e3a824_wr64le(st, 0, i + 1));

// Spawn workers step
/// Executes w27 p3775 spawn step (2 args) -> int.
effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, pipe2, unlinkat, getpid, mmap)
fn w27_p3775_spawn_step(st:int, w:int) -> int =
  let jobs = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  (w >= jobs) ? st :
  (let mem = w23_parity_3775_runner_pure_e3a824_rd64le(st, 8) in
   let meta = w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) in
   let root = w23_parity_3775_runner_pure_e3a824_rd64le(st, 24) in
   let tmp_dir = w23_parity_3775_runner_pure_e3a824_rd64le(st, 32) in
   let sel_n = w23_parity_3775_runner_pure_e3a824_rd64le(st, 40) in
   let pfds = w23_parity_3775_runner_pure_e3a824_rd64le(st, 48) in
   let pids = w23_parity_3775_runner_pure_e3a824_rd64le(st, 56) in
   let pfd = pfds + w * 8 in
   (w27_p3775_fx_pipe2(pfd, 524288) != 0) ? sys_exit(3) :
   (let pid = w27_p3775_fx_fork() in
    (pid < 0) ? sys_exit(3) :
    (pid == 0) ?
      (let p0 = w23_parity_3775_runner_pure_e3a824_rd32le(pfd, 0) in
       let p1 = w23_parity_3775_runner_pure_e3a824_rd32le(pfd, 4) in
       let _cp = sys_close(p0) in
       let mypid = fx_getpid() in
       let scr = meta + 4864 in
       let in_p = meta + 6144 in
       let out_p = meta + 6656 in
       let elf_p = meta + 7168 in
       let num = meta + 5200 in
       let rev = meta + 5264 in
       let ws = meta + 7680 in
       let fctx = meta + 14336 in
       let _fc0 = w23_parity_3775_runner_pure_e3a824_wr64le(fctx, 0, num) in
       let _fc1 = w23_parity_3775_runner_pure_e3a824_wr64le(fctx, 8, rev) in
       let _fc2 = w23_parity_3775_runner_pure_e3a824_wr64le(fctx, 16, scr) in
       let _f1 = fmt_worker_path(in_p, tmp_dir, s_tag_in(scr + 48), mypid + ((_cp + _fc0 + _fc1 + _fc2) & 0), fctx) in
       let _f2 = fmt_worker_path(out_p, tmp_dir, s_tag_out(scr + 48), mypid, fctx) in
       let _f3 = fmt_worker_path(elf_p, tmp_dir, s_tag_elf(scr + 48), mypid, fctx) in
       let _mz = p3775_mem_zero(ws, 64, scr) in
       let wst = meta + 8192 in
       let _s0 = w23_parity_3775_runner_pure_e3a824_wr64le(wst, 0, w) in
       let _s1 = w23_parity_3775_runner_pure_e3a824_wr64le(wst, 8, sel_n) in
       let _s2 = w23_parity_3775_runner_pure_e3a824_wr64le(wst, 16, mem) in
       let _s3 = w23_parity_3775_runner_pure_e3a824_wr64le(wst, 24, meta) in
       let _s4 = w23_parity_3775_runner_pure_e3a824_wr64le(wst, 32, root) in
       let _s5 = w23_parity_3775_runner_pure_e3a824_wr64le(wst, 40, in_p) in
       let _s6 = w23_parity_3775_runner_pure_e3a824_wr64le(wst, 48, out_p) in
       let _s7 = w23_parity_3775_runner_pure_e3a824_wr64le(wst, 56, elf_p) in
       let _s8 = w23_parity_3775_runner_pure_e3a824_wr64le(wst, 64, ws) in
       let _s9 = w23_parity_3775_runner_pure_e3a824_wr64le(wst, 72, w) in
       let _s10 = w23_parity_3775_runner_pure_e3a824_wr64le(wst, 80, jobs) in
       let _wk = iterate(worker_step, 4200, wst + ((_f1 + _f2 + _f3 + _mz + _s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10) & 0)) in
       let _u1 = fx_unlinkat(0 - 100, in_p + (_wk & 0), 0) in
       let _u2 = fx_unlinkat(0 - 100, out_p, 0) in
       let _u3 = fx_unlinkat(0 - 100, elf_p, 0) in
       let _ww = p3775_w_all(p1, ws + ((_u1 + _u2 + _u3) & 0), 64, scr) in
       let _cc = sys_close(p1 + (_ww & 0)) in
       sys_exit(0 + (_cc & 0))) :
      (let _cp1 = sys_close(w23_parity_3775_runner_pure_e3a824_rd32le(pfd, 4)) in
       let _sp = w23_parity_3775_runner_pure_e3a824_wr64le(pids, w * 8, pid) in
       st + ((_cp1 + _sp) & 0))));

// Reap workers step
/// Executes w27 p3775 reap step (2 args) -> int.
effect(read, close, wait4, mmap)
fn w27_p3775_reap_step(st:int, w:int) -> int =
  let jobs = w23_parity_3775_runner_pure_e3a824_rd64le(st, 0) in
  (w >= jobs) ? st :
  (let pfds = w23_parity_3775_runner_pure_e3a824_rd64le(st, 8) in
   let pids = w23_parity_3775_runner_pure_e3a824_rd64le(st, 16) in
   let tot = w23_parity_3775_runner_pure_e3a824_rd64le(st, 24) in
   let ws = w23_parity_3775_runner_pure_e3a824_rd64le(st, 32) in
   let scr = w23_parity_3775_runner_pure_e3a824_rd64le(st, 40) in
   let wst = w23_parity_3775_runner_pure_e3a824_rd64le(st, 48) in
   let fd = w23_parity_3775_runner_pure_e3a824_rd32le(pfds + w * 8, 0) in
   let _mz = p3775_mem_zero(ws, 64, scr) in
   let rf = iterate(w23_parity_3775_runner_pure_e3a824_read_all_step, 64, w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(w23_parity_3775_runner_pure_e3a824_wr64le(scr, 0, 0), 8, fd + (_mz & 0)), 16, ws), 24, 0), 32, 64)) in
   let got = w23_parity_3775_runner_pure_e3a824_rd64le(rf, 24) in
   let _cl = sys_close(fd + (got & 0)) in
   let _ww = w23_parity_3775_runner_pure_e3a824_wr32le(wst, 0, 0) in
   let _wt = w27_p3775_fx_wait4(w23_parity_3775_runner_pure_e3a824_rd64le(pids, w * 8), wst + ((_cl + _ww) & 0), 0, 0) in
   let _a0 = w23_parity_3775_runner_pure_e3a824_wr64le(tot, 0, w23_parity_3775_runner_pure_e3a824_rd64le(tot, 0) + w23_parity_3775_runner_pure_e3a824_rd64le(ws, 0)) in
   let _a1 = w23_parity_3775_runner_pure_e3a824_wr64le(tot, 8, w23_parity_3775_runner_pure_e3a824_rd64le(tot, 8) + w23_parity_3775_runner_pure_e3a824_rd64le(ws, 8)) in
   let _a2 = w23_parity_3775_runner_pure_e3a824_wr64le(tot, 16, w23_parity_3775_runner_pure_e3a824_rd64le(tot, 16) + w23_parity_3775_runner_pure_e3a824_rd64le(ws, 16)) in
   let _a3 = w23_parity_3775_runner_pure_e3a824_wr64le(tot, 24, w23_parity_3775_runner_pure_e3a824_rd64le(tot, 24) + w23_parity_3775_runner_pure_e3a824_rd64le(ws, 24)) in
   let _a4 = w23_parity_3775_runner_pure_e3a824_wr64le(tot, 32, w23_parity_3775_runner_pure_e3a824_rd64le(tot, 32) + w23_parity_3775_runner_pure_e3a824_rd64le(ws, 32)) in
   let _a5 = w23_parity_3775_runner_pure_e3a824_wr64le(tot, 40, w23_parity_3775_runner_pure_e3a824_rd64le(tot, 40) + w23_parity_3775_runner_pure_e3a824_rd64le(ws, 40)) in
   let _a6 = w23_parity_3775_runner_pure_e3a824_wr64le(tot, 48, w23_parity_3775_runner_pure_e3a824_rd64le(tot, 48) + w23_parity_3775_runner_pure_e3a824_rd64le(ws, 48)) in
   let _a7 = w23_parity_3775_runner_pure_e3a824_wr64le(tot, 56, w23_parity_3775_runner_pure_e3a824_rd64le(tot, 56) + w23_parity_3775_runner_pure_e3a824_rd64le(ws, 56)) in
   st + ((_wt + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7) & 0));

/// Executes main (no args) -> int.
effect(mmap, openat, read, write, close, fork, dup2, execve, exit_group, wait4, pipe2, unlinkat, getpid, clock_gettime)
fn main() -> int =
  let mem = w27_p3775_fx_mmap(31457280) in
  (mem < 0) ? sys_exit(3) :
  (let manifest = mem in
   let rel_pool = mem + 2097152 in
   let entries = mem + 4194304 in
   let atlas = mem + 4390912 in
   let sel = mem + 31195136 in
   let meta = mem + 31215616 in
   let g_builder = meta in
   let g_resolver = meta + 512 in
   let g_projector = meta + 1024 in
   let g_emitter = meta + 1536 in
   let g_linker = meta + 2048 in
   let cached_len_p = meta + 3072 in
   let atlas_bytes_p = meta + 4104 in
   let scr = meta + 4864 in
   let num = meta + 5200 in
   let rev = meta + 5264 in
   let wscr = meta + 5328 in
   let ast = meta + 9216 in
   let def_root = meta + 9472 in
   let def_man = meta + 9728 in
   let def_tmp = meta + 9984 in
   let mpath = meta + 10240 in
   let gen_dir = meta + 10752 in
   let atlas_p = meta + 11264 in
   let pst = meta + 11776 in
   let sst = meta + 12288 in
   let t0 = meta + 12544 in
   let t1 = meta + 12608 in
   let tot = meta + 12672 in
   let pfds = meta + 12800 in
   let pids = meta + 13056 in
   let ws = meta + 13312 in
   let wst = meta + 13440 in
   let _cl0 = w23_parity_3775_runner_pure_e3a824_wr64le(cached_len_p, 0, 0 - 1) in
   let _dr = s_dot(def_root) in
   let _dm = s_manifest_def(def_man) in
   let _dt = s_tmp_def(def_tmp) in
   let ac = cli_argc() in
   let _ap0 = w23_parity_3775_runner_pure_e3a824_wr64le(ast, 0, 1) in
   let _ap1 = w23_parity_3775_runner_pure_e3a824_wr64le(ast, 8, ac) in
   let _ap2 = w23_parity_3775_runner_pure_e3a824_wr64le(ast, 16, scr) in
   let _ap3 = w23_parity_3775_runner_pure_e3a824_wr64le(ast, 24, def_root) in
   let _ap4 = w23_parity_3775_runner_pure_e3a824_wr64le(ast, 32, def_man) in
   let _ap5 = w23_parity_3775_runner_pure_e3a824_wr64le(ast, 40, def_tmp) in
   let _ap6 = w23_parity_3775_runner_pure_e3a824_wr64le(ast, 48, 0) in
   let _ap7 = w23_parity_3775_runner_pure_e3a824_wr64le(ast, 56, 0) in
   let _ap8 = w23_parity_3775_runner_pure_e3a824_wr64le(ast, 64, 8) in
   let _ap9 = w23_parity_3775_runner_pure_e3a824_wr64le(ast, 72, 0) in
   let af = iterate(p3775_parse_args_step, 32, ast + ((_cl0 + _dr + _dm + _dt + _ap0 + _ap1 + _ap2 + _ap3 + _ap4 + _ap5 + _ap6 + _ap7 + _ap8 + _ap9) & 0)) in
   let root = w23_parity_3775_runner_pure_e3a824_rd64le(af, 24) in
   let man_rel = w23_parity_3775_runner_pure_e3a824_rd64le(af, 32) in
   let tmp_dir = w23_parity_3775_runner_pure_e3a824_rd64le(af, 40) in
   let quick_mode = w23_parity_3775_runner_pure_e3a824_rd64le(af, 48) in
   let json_mode = w23_parity_3775_runner_pure_e3a824_rd64le(af, 56) in
   let jobs = w23_parity_3775_runner_pure_e3a824_rd64le(af, 64) in
   let arg_err = w23_parity_3775_runner_pure_e3a824_rd64le(af, 72) in
   (arg_err != 0) ? (let _e = w_str(2, s_err_j(scr + 48), scr, wscr) in sys_exit(2 + (_e & 0))) :
   (let jm = (w27_p3775_ub(man_rel, 0) == 47) ?
     (let ml = bslice_cstr_len(man_rel, 512) in
      (ml >= 512) ? (0 - 1) : (let _cp = bslice_copy_n(mpath, 0, man_rel, 0, ml + 1) in 0 + ((_cp + scr) & 0))) :
     p3775_join_path(mpath, 512, root, man_rel, scr) in
   (jm != 0) ? (let _e = w_str(2, s_err_m(scr + 48), scr, wscr) in sys_exit(2 + (_e & 0))) :
   (let jg = p3775_join_path(gen_dir, 512, root, s_gen_dir(scr + 48), scr) in
    let jb = p3775_join_path(g_builder, 512, gen_dir, s_builder(scr + 48), scr) in
    let jr = p3775_join_path(g_resolver, 512, gen_dir, s_resolver(scr + 48), scr) in
    let jp = p3775_join_path(g_projector, 512, gen_dir, s_projector(scr + 48), scr) in
    let je = p3775_join_path(g_emitter, 512, gen_dir, s_emitter(scr + 48), scr) in
    let jl = p3775_join_path(g_linker, 512, gen_dir, s_linker(scr + 48), scr) in
    let ja = p3775_join_path(atlas_p, 512, gen_dir, s_atlas(scr + 48), scr) in
    (jg != 0 || jb != 0 || jr != 0 || jp != 0 || je != 0 || jl != 0 || ja != 0) ? sys_exit(2) :
    (let mlen = p3775_read_file_into(mpath, manifest, 2097152, scr) in
     (mlen <= 0) ? (let _e = w_str(2, s_err_m(scr + 48), scr, wscr) in sys_exit(2 + (_e & 0))) :
     (let _ps0 = w23_parity_3775_runner_pure_e3a824_wr64le(pst, 0, 0) in
      let _ps1 = w23_parity_3775_runner_pure_e3a824_wr64le(pst, 8, mlen) in
      let _ps2 = w23_parity_3775_runner_pure_e3a824_wr64le(pst, 16, manifest) in
      let _ps3 = w23_parity_3775_runner_pure_e3a824_wr64le(pst, 24, rel_pool) in
      let _ps4 = w23_parity_3775_runner_pure_e3a824_wr64le(pst, 32, 0) in
      let _ps5 = w23_parity_3775_runner_pure_e3a824_wr64le(pst, 40, entries) in
      let _ps6 = w23_parity_3775_runner_pure_e3a824_wr64le(pst, 48, 0) in
      let _ps7 = w23_parity_3775_runner_pure_e3a824_wr64le(pst, 56, scr) in
      let _ps8 = w23_parity_3775_runner_pure_e3a824_wr64le(pst, 216, 0) in
      let pf = iterate(parse_manifest_step, 4500, pst + ((_ps0 + _ps1 + _ps2 + _ps3 + _ps4 + _ps5 + _ps6 + _ps7 + _ps8) & 0)) in
      let ecnt = w23_parity_3775_runner_pure_e3a824_rd64le(pf, 48) in
      (w23_parity_3775_runner_pure_e3a824_rd64le(pf, 216) != 0 || ecnt == 0) ? (let _e = w_str(2, s_err_p(scr + 48), scr, wscr) in sys_exit(2 + (_e & 0))) :
      (let alen = p3775_read_file_into(atlas_p, atlas, 65536, scr) in
       (alen <= 0) ? (let _e = w_str(2, s_err_a(scr + 48), scr, wscr) in sys_exit(2 + (_e & 0))) :
       (let _ab = w23_parity_3775_runner_pure_e3a824_wr64le(atlas_bytes_p, 0, alen) in
        let _ss0 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 0, ecnt) in
        let _ss1 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 8, entries) in
        let _ss2 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 16, sel) in
        let _ss3 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 24, 0) in
        let _ss4 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 32, 0) in
        let _ss5 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 40, 0) in
        let sf = (quick_mode != 0) ?
          iterate(sel_quick_step, ecnt, sst + ((_ab + _ss0 + _ss1 + _ss2 + _ss3 + _ss4 + _ss5) & 0)) :
          (let _sf = iterate(sel_full_step, ecnt, sst + ((_ab + _ss0 + _ss1 + _ss2 + _ss3 + _ss4 + _ss5) & 0)) in w23_parity_3775_runner_pure_e3a824_wr64le(_sf, 24, ecnt)) in
        let sel_n = w23_parity_3775_runner_pure_e3a824_rd64le(sf, 24) in
        let _ct0 = fx_clock_gettime(1, t0) in
        let _zt = p3775_mem_zero(tot, 64, scr) in
        let _sp0 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 0, jobs) in
        let _sp1 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 8, mem) in
        let _sp2 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 16, meta) in
        let _sp3 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 24, root) in
        let _sp4 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 32, tmp_dir) in
        let _sp5 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 40, sel_n) in
        let _sp6 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 48, pfds) in
        let _sp7 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 56, pids) in
        let _spn = iterate(w27_p3775_spawn_step, jobs, sst + ((_ct0 + _zt + _sp0 + _sp1 + _sp2 + _sp3 + _sp4 + _sp5 + _sp6 + _sp7) & 0)) in
        let _rp0 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 0, jobs) in
        let _rp1 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 8, pfds) in
        let _rp2 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 16, pids) in
        let _rp3 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 24, tot) in
        let _rp4 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 32, ws) in
        let _rp5 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 40, scr) in
        let _rp6 = w23_parity_3775_runner_pure_e3a824_wr64le(sst, 48, wst) in
        let _rpn = iterate(w27_p3775_reap_step, jobs, sst + ((_spn + _rp0 + _rp1 + _rp2 + _rp3 + _rp4 + _rp5 + _rp6) & 0)) in
        let _ct1 = fx_clock_gettime(1, t1 + (_rpn & 0)) in
        let elapsed_ms = (w23_parity_3775_runner_pure_e3a824_rd64le(t1, 0) - w23_parity_3775_runner_pure_e3a824_rd64le(t0, 0)) * 1000 + (w23_parity_3775_runner_pure_e3a824_rd64le(t1, 8) - w23_parity_3775_runner_pure_e3a824_rd64le(t0, 8)) / 1000000 + (_ct1 & 0) in
        let total_n = w23_parity_3775_runner_pure_e3a824_rd64le(tot, 0) in
        let pass_n = w23_parity_3775_runner_pure_e3a824_rd64le(tot, 8) in
        let fail_n = w23_parity_3775_runner_pure_e3a824_rd64le(tot, 16) in
        let bl_t = w23_parity_3775_runner_pure_e3a824_rd64le(tot, 24) in
        let bl_p = w23_parity_3775_runner_pure_e3a824_rd64le(tot, 32) in
        let r0_t = w23_parity_3775_runner_pure_e3a824_rd64le(tot, 40) in
        let r0_p = w23_parity_3775_runner_pure_e3a824_rd64le(tot, 48) in
        let z_ok = w23_parity_3775_runner_pure_e3a824_rd64le(tot, 56) in
        let _out = (json_mode != 0) ?
          (let _o1 = w_str(1, s_j1(scr + 48), scr, wscr) in
           let _o2 = w_str(1, (quick_mode != 0) ? s_quick(scr + 48) : s_full(scr + 48), scr, wscr) in
           let _o3 = w_str(1, s_j2(scr + 48), scr, wscr) in
           let _o4 = w_u64(1, total_n, num, rev, scr, wscr) in
           let _o5 = w_str(1, s_j3(scr + 48), scr, wscr) in
           let _o6 = w_u64(1, pass_n, num, rev, scr, wscr) in
           let _o7 = w_str(1, s_j4(scr + 48), scr, wscr) in
           let _o8 = w_u64(1, fail_n, num, rev, scr, wscr) in
           let _o9 = w_str(1, s_j5(scr + 48), scr, wscr) in
           let _o10 = w_u64(1, bl_t, num, rev, scr, wscr) in
           let _o11 = w_str(1, s_j6(scr + 48), scr, wscr) in
           let _o12 = w_u64(1, bl_p, num, rev, scr, wscr) in
           let _o13 = w_str(1, s_j7(scr + 48), scr, wscr) in
           let _o14 = w_u64(1, r0_t, num, rev, scr, wscr) in
           let _o15 = w_str(1, s_j8(scr + 48), scr, wscr) in
           let _o16 = w_u64(1, r0_p, num, rev, scr, wscr) in
           let _o17 = w_str(1, s_j9(scr + 48), scr, wscr) in
           let _o18 = w_u64(1, z_ok, num, rev, scr, wscr) in
           let _o19 = w_str(1, s_j10(scr + 48), scr, wscr) in
           let _o20 = w_u64(1, elapsed_ms, num, rev, scr, wscr) in
           let _o21 = w_str(1, s_j11(scr + 48), scr, wscr) in
           let _o22 = w_u64(1, jobs, num, rev, scr, wscr) in
           let _o23 = w_str(1, s_j12(scr + 48), scr, wscr) in
           0 + ((_o1 + _o2 + _o3 + _o4 + _o5 + _o6 + _o7 + _o8 + _o9 + _o10 + _o11 + _o12 + _o13 + _o14 + _o15 + _o16 + _o17 + _o18 + _o19 + _o20 + _o21 + _o22 + _o23) & 0)) :
          (let _o1 = w_str(1, s_t1(scr + 48), scr, wscr) in
           let _o2 = w_str(1, (quick_mode != 0) ? s_quick(scr + 48) : s_full(scr + 48), scr, wscr) in
           let _o3 = w_str(1, s_t2(scr + 48), scr, wscr) in
           let _o4 = w_u64(1, total_n, num, rev, scr, wscr) in
           let _o5 = w_str(1, s_t3(scr + 48), scr, wscr) in
           let _o6 = w_u64(1, pass_n, num, rev, scr, wscr) in
           let _o7 = w_str(1, s_t4(scr + 48), scr, wscr) in
           let _o8 = w_u64(1, fail_n, num, rev, scr, wscr) in
           let _o9 = w_str(1, s_t5(scr + 48), scr, wscr) in
           let _o10 = w_u64(1, bl_p, num, rev, scr, wscr) in
           let _o11 = w_str(1, s_slash(scr + 48), scr, wscr) in
           let _o12 = w_u64(1, bl_t, num, rev, scr, wscr) in
           let _o13 = w_str(1, s_t6(scr + 48), scr, wscr) in
           let _o14 = w_u64(1, r0_p, num, rev, scr, wscr) in
           let _o15 = w_str(1, s_slash(scr + 48), scr, wscr) in
           let _o16 = w_u64(1, r0_t, num, rev, scr, wscr) in
           let _o17 = w_str(1, s_t7(scr + 48), scr, wscr) in
           let _o18 = w_u64(1, z_ok, num, rev, scr, wscr) in
           let _o19 = w_str(1, s_t8(scr + 48), scr, wscr) in
           let _o20 = w_u64(1, elapsed_ms, num, rev, scr, wscr) in
           let _o21 = w_str(1, p3775_s_nl(scr + 48), scr, wscr) in
           0 + ((_o1 + _o2 + _o3 + _o4 + _o5 + _o6 + _o7 + _o8 + _o9 + _o10 + _o11 + _o12 + _o13 + _o14 + _o15 + _o16 + _o17 + _o18 + _o19 + _o20 + _o21) & 0)) in
        sys_exit(((fail_n == 0 && pass_n == total_n) ? 0 : 1) + (_out & 0)))))))));
