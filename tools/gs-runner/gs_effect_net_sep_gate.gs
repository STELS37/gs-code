// tools/gs-runner/gs_effect_net_sep_gate.gs
// Pure-GS zero-libc gate for effect_net_udp_tcp_sep_e2e (ci/checks.tsv:25)
// Zero /bin/sh: spawns bootstrap/gs-seed.x86_64.elf and child ELFs via vfork/execve/wait4.


/// Writes an 8-byte little-endian packed chunk into the literal scratch buffer.
effect(mmap) fn bsb_p8(b:int, o:int, v:int) -> int =
  (buf_set_byte(b,o,v&255)+buf_set_byte(b,o+1,(v>>8)&255)+buf_set_byte(b,o+2,(v>>16)&255)+buf_set_byte(b,o+3,(v>>24)&255)+buf_set_byte(b,o+4,(v>>32)&255)+buf_set_byte(b,o+5,(v>>40)&255)+buf_set_byte(b,o+6,(v>>48)&255)+buf_set_byte(b,o+7,(v>>56)&255)) & 0;

/// Writes the bootstrap gs-seed executable path literal into the buffer.
effect(mmap) fn lit_seed(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8391178552680263470)+bsb_p8(b,o+8,8299416575328412018)+bsb_p8(b,o+16,6860733171171091813)+buf_set_byte(b,o+24,54)+buf_set_byte(b,o+25,52)+buf_set_byte(b,o+26,46)+buf_set_byte(b,o+27,101)+buf_set_byte(b,o+28,108)+buf_set_byte(b,o+29,102)+buf_set_byte(b,o+30,0)) & 0;

/// Writes the '--det-compile' compiler flag literal into the buffer.
effect(mmap) fn lit_det(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8026308938844876077)+buf_set_byte(b,o+8,109)+buf_set_byte(b,o+9,112)+buf_set_byte(b,o+10,105)+buf_set_byte(b,o+11,108)+buf_set_byte(b,o+12,101)+buf_set_byte(b,o+13,0)) & 0;

/// Writes the '--bundle' compiler flag literal into the buffer.
effect(mmap) fn lit_bundle(b:int, o:int) -> int = (bsb_p8(b,o+0,7308326720894020909)+buf_set_byte(b,o+8,0)) & 0;

/// Writes the test bundle path literal into the buffer.
effect(mmap) fn lit_bpath(b:int, o:int) -> int =
  (bsb_p8(b,o+0,7310520268050621812)+bsb_p8(b,o+8,7521981564338795635)+bsb_p8(b,o+16,8458449937152439913)+buf_set_byte(b,o+24,110)+buf_set_byte(b,o+25,100)+buf_set_byte(b,o+26,108)+buf_set_byte(b,o+27,101)+buf_set_byte(b,o+28,0)) & 0;

/// Writes the combined all-7-effect test source filename literal.
effect(mmap) fn lit_all7_src(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8391102703642830196)+bsb_p8(b,o+8,8386658421572972388)+bsb_p8(b,o+16,7020090610810642783)+bsb_p8(b,o+24,7304683999914980468)+buf_set_byte(b,o+32,50)+buf_set_byte(b,o+33,101)+buf_set_byte(b,o+34,46)+buf_set_byte(b,o+35,103)+buf_set_byte(b,o+36,115)+buf_set_byte(b,o+37,0)) & 0;

/// Writes the '--cli' compiler flag literal into the buffer.
effect(mmap) fn lit_cli(b:int, o:int) -> int =
  (buf_set_byte(b,o+0,45)+buf_set_byte(b,o+1,45)+buf_set_byte(b,o+2,99)+buf_set_byte(b,o+3,108)+buf_set_byte(b,o+4,105)+buf_set_byte(b,o+5,0)) & 0;

/// Writes the '--isolated' compiler flag literal into the buffer.
effect(mmap) fn lit_iso(b:int, o:int) -> int = (bsb_p8(b,o+0,8386103207074016557)+buf_set_byte(b,o+8,101)+buf_set_byte(b,o+9,0)) & 0;

/// Writes the '--regions' compiler flag literal into the buffer.
effect(mmap) fn lit_reg(b:int, o:int) -> int = (bsb_p8(b,o+0,7957694959391485229)+buf_set_byte(b,o+8,115)+buf_set_byte(b,o+9,0)) & 0;

/// Writes the '--scalars' compiler flag literal into the buffer.
effect(mmap) fn lit_sca(b:int, o:int) -> int = (bsb_p8(b,o+0,8241987958600838445)+buf_set_byte(b,o+8,115)+buf_set_byte(b,o+9,0)) & 0;

/// Writes the '0' flag value literal into the buffer.
effect(mmap) fn lit_zero(b:int, o:int) -> int = (buf_set_byte(b,o+0,48)+buf_set_byte(b,o+1,0)) & 0;

/// Writes the '/dev/null' path literal for suppressed child output.
effect(mmap) fn lit_devnull(b:int, o:int) -> int = (bsb_p8(b,o+0,7815273878500238383)+buf_set_byte(b,o+8,108)+buf_set_byte(b,o+9,0)) & 0;

/// Writes the source path literal for the udp-ok effect gate probe.
effect(mmap) fn lit_p_uok_gs(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8315666018247472175)+bsb_p8(b,o+8,8031430464007726431)+buf_set_byte(b,o+16,107)+buf_set_byte(b,o+17,46)+buf_set_byte(b,o+18,103)+buf_set_byte(b,o+19,115)+buf_set_byte(b,o+20,0)) & 0;

/// Writes the output ELF path literal for the udp-ok effect gate probe.
effect(mmap) fn lit_p_uok_elf(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8315666018247472175)+bsb_p8(b,o+8,8031430464007726431)+buf_set_byte(b,o+16,107)+buf_set_byte(b,o+17,46)+buf_set_byte(b,o+18,101)+buf_set_byte(b,o+19,108)+buf_set_byte(b,o+20,102)+buf_set_byte(b,o+21,0)) & 0;

/// Writes the source path literal for the udp-denied effect gate probe.
effect(mmap) fn lit_p_udt_gs(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8315666018247472175)+bsb_p8(b,o+8,7238796929590519135)+buf_set_byte(b,o+16,116)+buf_set_byte(b,o+17,46)+buf_set_byte(b,o+18,103)+buf_set_byte(b,o+19,115)+buf_set_byte(b,o+20,0)) & 0;

/// Writes the output ELF path literal for the udp-denied effect gate probe.
effect(mmap) fn lit_p_udt_elf(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8315666018247472175)+bsb_p8(b,o+8,7238796929590519135)+buf_set_byte(b,o+16,116)+buf_set_byte(b,o+17,46)+buf_set_byte(b,o+18,101)+buf_set_byte(b,o+19,108)+buf_set_byte(b,o+20,102)+buf_set_byte(b,o+21,0)) & 0;

/// Writes the source path literal for the tcp-ok effect gate probe.
effect(mmap) fn lit_p_tok_gs(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8315666018247472175)+bsb_p8(b,o+8,8031148989031015775)+buf_set_byte(b,o+16,107)+buf_set_byte(b,o+17,46)+buf_set_byte(b,o+18,103)+buf_set_byte(b,o+19,115)+buf_set_byte(b,o+20,0)) & 0;

/// Writes the output ELF path literal for the tcp-ok effect gate probe.
effect(mmap) fn lit_p_tok_elf(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8315666018247472175)+bsb_p8(b,o+8,8031148989031015775)+buf_set_byte(b,o+16,107)+buf_set_byte(b,o+17,46)+buf_set_byte(b,o+18,101)+buf_set_byte(b,o+19,108)+buf_set_byte(b,o+20,102)+buf_set_byte(b,o+21,0)) & 0;

/// Writes the source path literal for the tcp-denied effect gate probe.
effect(mmap) fn lit_p_tdu_gs(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8315666018247472175)+bsb_p8(b,o+8,7238515454613808479)+buf_set_byte(b,o+16,117)+buf_set_byte(b,o+17,46)+buf_set_byte(b,o+18,103)+buf_set_byte(b,o+19,115)+buf_set_byte(b,o+20,0)) & 0;

/// Writes the output ELF path literal for the tcp-denied effect gate probe.
effect(mmap) fn lit_p_tdu_elf(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8315666018247472175)+bsb_p8(b,o+8,7238515454613808479)+buf_set_byte(b,o+16,117)+buf_set_byte(b,o+17,46)+buf_set_byte(b,o+18,101)+buf_set_byte(b,o+19,108)+buf_set_byte(b,o+20,102)+buf_set_byte(b,o+21,0)) & 0;

/// Writes the source path literal for the indirect-net effect gate probe.
effect(mmap) fn lit_p_ind_gs(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8315666018247472175)+bsb_p8(b,o+8,7955995170249270623)+buf_set_byte(b,o+16,100)+buf_set_byte(b,o+17,46)+buf_set_byte(b,o+18,103)+buf_set_byte(b,o+19,115)+buf_set_byte(b,o+20,0)) & 0;

/// Writes the output ELF path literal for the indirect-net effect gate probe.
effect(mmap) fn lit_p_ind_elf(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8315666018247472175)+bsb_p8(b,o+8,7955995170249270623)+buf_set_byte(b,o+16,100)+buf_set_byte(b,o+17,46)+buf_set_byte(b,o+18,101)+buf_set_byte(b,o+19,108)+buf_set_byte(b,o+20,102)+buf_set_byte(b,o+21,0)) & 0;

/// Writes the source path literal for the all-7-effects probe.
effect(mmap) fn lit_p_all7_gs(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8315666018247472175)+bsb_p8(b,o+8,7809628182359729503)+buf_set_byte(b,o+16,108)+buf_set_byte(b,o+17,55)+buf_set_byte(b,o+18,46)+buf_set_byte(b,o+19,103)+buf_set_byte(b,o+20,115)+buf_set_byte(b,o+21,0)) & 0;

/// Writes the output ELF path literal for the all-7-effects probe.
effect(mmap) fn lit_p_all7_elf(b:int, o:int) -> int =
  (bsb_p8(b,o+0,8315666018247472175)+bsb_p8(b,o+8,7809628182359729503)+buf_set_byte(b,o+16,108)+buf_set_byte(b,o+17,55)+buf_set_byte(b,o+18,46)+buf_set_byte(b,o+19,101)+buf_set_byte(b,o+20,108)+buf_set_byte(b,o+21,102)+buf_set_byte(b,o+22,0)) & 0;

/// Writes the inline GS probe source for the allowed UDP effect case.
effect(mmap) fn lit_s_uok(b:int, o:int) -> int =
  (bsb_p8(b,o+0,7937722313492293221)+bsb_p8(b,o+8,732239991192646757)+bsb_p8(b,o+16,2913381876118875750)+bsb_p8(b,o+24,8389758743040827433)+bsb_p8(b,o+32,7359009770077961504)+bsb_p8(b,o+40,6877974591293956196)+bsb_p8(b,o+48,3614266679907020659)+bsb_p8(b,o+56,2317436397997400108)+bsb_p8(b,o+64,4332573231453073001)+bsb_p8(b,o+72,2319689297640304672)+bsb_p8(b,o+80,2879797889081402)) & 0;

/// Writes the inline GS probe source for the denied UDP effect case.
effect(mmap) fn lit_s_udt(b:int, o:int) -> int =
  (bsb_p8(b,o+0,7937722313492293221)+bsb_p8(b,o+8,732239991192646757)+bsb_p8(b,o+16,2913381876118875750)+bsb_p8(b,o+24,8389758743040827433)+bsb_p8(b,o+32,7359009770077961504)+bsb_p8(b,o+40,6877974591293956196)+bsb_p8(b,o+48,3614266679907020659)+bsb_p8(b,o+56,2317436397997334572)+bsb_p8(b,o+64,4332573231453073001)+bsb_p8(b,o+72,2319689297640304672)+bsb_p8(b,o+80,2879797889081402)) & 0;

/// Writes the inline GS probe source for the allowed TCP effect case.
effect(mmap) fn lit_s_tok(b:int, o:int) -> int =
  (bsb_p8(b,o+0,7937722313492293221)+bsb_p8(b,o+8,732239986880902245)+bsb_p8(b,o+16,2913381876118875750)+bsb_p8(b,o+24,8389758743040827433)+bsb_p8(b,o+32,7359009770077961504)+bsb_p8(b,o+40,6877974591293956196)+bsb_p8(b,o+48,3614266679907020659)+bsb_p8(b,o+56,2317436397997334572)+bsb_p8(b,o+64,4332573231453073001)+bsb_p8(b,o+72,2319689297640304672)+bsb_p8(b,o+80,2879797889081402)) & 0;

/// Writes the inline GS probe source for the denied TCP effect case.
effect(mmap) fn lit_s_tdu(b:int, o:int) -> int =
  (bsb_p8(b,o+0,7937722313492293221)+bsb_p8(b,o+8,732239986880902245)+bsb_p8(b,o+16,2913381876118875750)+bsb_p8(b,o+24,8389758743040827433)+bsb_p8(b,o+32,7359009770077961504)+bsb_p8(b,o+40,6877974591293956196)+bsb_p8(b,o+48,3614266679907020659)+bsb_p8(b,o+56,2317436397997400108)+bsb_p8(b,o+64,4332573231453073001)+bsb_p8(b,o+72,2319689297640304672)+bsb_p8(b,o+80,2879797889081402)) & 0;

/// Writes the inline GS probe source for the indirect network call case.
effect(mmap) fn lit_s_ind(b:int, o:int) -> int =
  (bsb_p8(b,o+0,7937722313492293221)+bsb_p8(b,o+8,732239991192646757)+bsb_p8(b,o+16,2317427675924295270)+bsb_p8(b,o+24,4404648453127290413)+bsb_p8(b,o+32,7306640029604589856)+bsb_p8(b,o+40,2982916176921261155)+bsb_p8(b,o+48,7955997338050127370)+bsb_p8(b,o+56,7955925668143835432)+bsb_p8(b,o+64,2338605621583880308)+bsb_p8(b,o+72,8320808368845382758)+bsb_p8(b,o+80,2915066370719707999)+bsb_p8(b,o+88,2967907528628775986)+bsb_p8(b,o+96,2334102829413591328)+bsb_p8(b,o+104,3544649837212344380)+bsb_p8(b,o+112,737228259604838944)+buf_set_byte(b,o+120,0)) & 0;

/// Writes the 'PASS' status label literal into the output buffer.
effect(mmap) fn lit_pass(b:int, o:int) -> int = (bsb_p8(b,o+0,5647325105647666757)+bsb_p8(b,o+8,5781865755295306821)+bsb_p8(b,o+16,735827498638725953)+buf_set_byte(b,o+24,0)) & 0;

/// Writes the 'FAIL' status label literal into the output buffer.
effect(mmap) fn lit_fail(b:int, o:int) -> int =
  (bsb_p8(b,o+0,5647325105647666757)+bsb_p8(b,o+8,5061289814916027461)+buf_set_byte(b,o+16,65)+buf_set_byte(b,o+17,73)+buf_set_byte(b,o+18,76)+buf_set_byte(b,o+19,32)+buf_set_byte(b,o+20,109)+buf_set_byte(b,o+21,61)+buf_set_byte(b,o+22,0)) & 0;

/// Writes a 64-bit little-endian integer into memory buffer at offset.
effect(mmap) fn wr64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);
/// Reads a 32-bit little-endian integer from memory buffer at offset.
effect(mmap) fn rd32(b:int, o:int) -> int = buf_byte(b, o) + (buf_byte(b, o + 1) << 8) + (buf_byte(b, o + 2) << 16) + (buf_byte(b, o + 3) << 24);

/// Writes a byte slice to a file path on disk with O_NOFOLLOW.
effect(fs_rw, mmap) fn write_file(path:int, data:int, n:int) -> int =
  let fd = sys_openat(-100, path, 131649, 420) in
  fd < 0 ? -1 :
  let _w = sys_write(fd, data, n) in
  let _c = sys_close(fd) in
  (_w == n ? 0 : -1) + (_c & 0);

/// Forks and executes a child process, waits for exit, and returns status.
effect(fs_ro, fs_rw, proc, mmap) fn spawn_wait(prog:int, argv:int, envp:int, devnull:int, st:int) -> int =
  let _z = wr64(st, 0, 0) in
  let pid = sys_fork() in
  pid < 0 ? 255 :
  pid == 0 ? (
    let dn = sys_openat(-100, devnull, 131074, 0) in
    let _d1 = dn >= 0 ? sys_dup2(dn, 1) : 0 in
    let _d2 = dn >= 0 ? sys_dup2(dn, 2) : 0 in
    let _dc = dn >= 3 ? sys_close(dn) : 0 in
    let _ex = sys_execve(prog, argv, envp) in
    127 + ((_d1 + _d2 + _dc + _ex) & 0)
  ) : (
    let _wt = sys_wait4(pid, st, 0, 0) in
    let raw = rd32(st, 0) in
    let sig = raw & 127 in
    sig != 0 ? (128 + sig) : ((raw >> 8) & 255)
  ) + (_z & 0);

/// Compiles a probe GS source file with the seed compiler in deterministic mode.
effect(fs_ro, fs_rw, proc, mmap) fn det_c(m:int, src:int, out:int) -> int =
  let av = m + 8192 in
  let _a =
    wr64(av, 0, m) + wr64(av, 8, m + 2048) + wr64(av, 16, src) + wr64(av, 24, out) +
    wr64(av, 32, m + 2176) + wr64(av, 40, m + 2208) + wr64(av, 48, m + 2240) +
    wr64(av, 56, m + 2272) + wr64(av, 64, m + 2304) + wr64(av, 72, m + 2272) + wr64(av, 80, 0) in
  spawn_wait(m, av, m + 8704, m + 2432, m + 8832) + (_a & 0);

/// Compiles and checks expected rc for a single standalone probe case.
effect(fs_ro, fs_rw, proc, mmap) fn run_c(m:int, bin:int) -> int =
  let av = m + 8192 in
  let _a = wr64(av, 0, bin) + wr64(av, 8, 0) in
  spawn_wait(bin, av, m + 8704, m + 2432, m + 8832) + (_a & 0);

/// Compiles a probe case with the bundle flag and checks expected rc.
effect(fs_ro, fs_rw, proc, mmap) fn run_b(m:int, sname:int, dst:int) -> int =
  let av = m + 8192 in
  let _a = wr64(av, 0, m) + wr64(av, 8, m + 2080) + wr64(av, 16, m + 2112) + wr64(av, 24, sname) + wr64(av, 32, dst) + wr64(av, 40, 0) in
  spawn_wait(m, av, m + 8704, m + 2432, m + 8832) + (_a & 0);

/// Runs one network/effect separation probe and verifies pass/fail expectations.
effect(fs_ro, fs_rw, proc, mmap) fn check_one(m:int, gs:int, elf:int, want:int) -> int =
  let c = det_c(m, gs, elf) in
  c != 0 ? 0 : (run_c(m, elf) == want ? 1 : 0);

/// Verifies the combined all-7-effects probe compilation and execution result.
effect(fs_ro, fs_rw, proc, mmap) fn check_all7(m:int) -> int =
  let b = run_b(m, m + 2336, m + 3712) in
  b != 0 ? 0 : check_one(m, m + 3712, m + 3776, 42);

/// Initializes literal table group A (flags and common paths) in memory.
effect(mmap) fn init_lits_a(m:int) -> int =
  let a = lit_seed(m, 0) + lit_det(m, 2048) + lit_bundle(m, 2080) + lit_bpath(m, 2112) + lit_all7_src(m, 2336) in
  let b = lit_cli(m, 2176) + lit_iso(m, 2208) + lit_reg(m, 2240) + lit_zero(m, 2272) + lit_sca(m, 2304) in
  (a + b + lit_devnull(m, 2432)) & 0;

/// Initializes literal table group B (probe source and ELF paths) in memory.
effect(mmap) fn init_lits_b(m:int) -> int =
  let a = lit_p_uok_gs(m, 3072) + lit_p_uok_elf(m, 3136) + lit_p_udt_gs(m, 3200) + lit_p_udt_elf(m, 3264) in
  let b = lit_p_tok_gs(m, 3328) + lit_p_tok_elf(m, 3392) + lit_p_tdu_gs(m, 3456) + lit_p_tdu_elf(m, 3520) in
  let c = lit_p_ind_gs(m, 3584) + lit_p_ind_elf(m, 3648) + lit_p_all7_gs(m, 3712) + lit_p_all7_elf(m, 3776) in
  (a + b + c) & 0;

/// Initializes literal table group C (probe payloads and status labels) in memory.
effect(mmap) fn init_lits_c(m:int) -> int =
  let a = lit_s_uok(m, 4096) + lit_s_udt(m, 4352) + lit_s_tok(m, 4608) + lit_s_tdu(m, 4864) in
  let b = lit_s_ind(m, 5120) + lit_pass(m, 6144) + lit_fail(m, 6208) in
  (a + b) & 0;

/// Removes temporary probe source and ELF files created during the gate run.
effect(fs_rw, mmap) fn cleanup_tmp(m:int) -> int =
  let a = sys_unlinkat(-100, m + 3072, 0) + sys_unlinkat(-100, m + 3136, 0) + sys_unlinkat(-100, m + 3200, 0) + sys_unlinkat(-100, m + 3264, 0) in
  let b = sys_unlinkat(-100, m + 3328, 0) + sys_unlinkat(-100, m + 3392, 0) + sys_unlinkat(-100, m + 3456, 0) + sys_unlinkat(-100, m + 3520, 0) in
  let c = sys_unlinkat(-100, m + 3584, 0) + sys_unlinkat(-100, m + 3648, 0) + sys_unlinkat(-100, m + 3712, 0) + sys_unlinkat(-100, m + 3776, 0) in
  (a + b + c) & 0;

/// Prints the formatted pass/fail summary line for a gate check.
effect(fs_rw, mmap) fn emit_res(m:int, mask:int) -> int =
  let _b =
    buf_set_byte(m + 6240, 0, 48 + ((mask >> 5) & 1)) +
    buf_set_byte(m + 6240, 1, 48 + ((mask >> 4) & 1)) +
    buf_set_byte(m + 6240, 2, 48 + ((mask >> 3) & 1)) +
    buf_set_byte(m + 6240, 3, 48 + ((mask >> 2) & 1)) +
    buf_set_byte(m + 6240, 4, 48 + ((mask >> 1) & 1)) +
    buf_set_byte(m + 6240, 5, 48 + (mask & 1)) +
    buf_set_byte(m + 6240, 6, 10) in
  let _w = mask == 63 ? sys_write(1, m + 6144, 24) : (sys_write(1, m + 6208, 22) + sys_write(1, m + 6240, 7)) in
  (mask == 63 ? 0 : 1) + ((_b + _w) & 0);

/// Materializes all inline probe GS source files into the temp directory.
effect(fs_ro, fs_rw, proc, mmap) fn write_all_src(m:int) -> int =
  let a = write_file(m + 3072, m + 4096, 87) + write_file(m + 3200, m + 4352, 87) in
  let b = write_file(m + 3328, m + 4608, 87) + write_file(m + 3456, m + 4864, 87) in
  (a + b + write_file(m + 3584, m + 5120, 120)) & 0;

/// Entry point running all network/effect separation probes and returning aggregate status.
effect(fs_ro, fs_rw, proc, mmap) fn main(argc_dummy:int) -> int =
  let m = sys_mmap_rw(65536) in
  m <= 0 ? 90 :
  let _i = init_lits_a(m) + init_lits_b(m) + init_lits_c(m) + wr64(m + 8704, 0, 0) in
  let _w = write_all_src(m + ((_i + argc_dummy) & 0)) in
  let m0 = check_one(m + (_w & 0), m + 3072, m + 3136, 42) in
  let m1 = check_one(m, m + 3200, m + 3264, 159) in
  let m2 = check_one(m, m + 3328, m + 3392, 42) in
  let m3 = check_one(m, m + 3456, m + 3520, 159) in
  let m4 = check_all7(m) in
  let m5 = det_c(m, m + 3584, m + 3648) != 0 ? 1 : 0 in
  let mask = m0 + 2 * m1 + 4 * m2 + 8 * m3 + 16 * m4 + 32 * m5 in
  let _u = cleanup_tmp(m) in
  emit_res(m + (_u & 0), mask);
