// Pure-GS zero-libc replacement for selfhost-pure-gs/gates/parity-3775/parity_3775_runner.c
// Built with: gs_driver_p3.elf --det-compile parity_3775_runner_pure.gs parity_3775_runner.elf --cli --no-isolate --regions 0 --scalars 0

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;
fn rd16le(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8);
fn rd32le(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64le(p:int, off:int) -> int =
  (rd32le(p, off) & 4294967295) | ((rd32le(p, off + 4) & 4294967295) << 32);
fn wr32le(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);
fn wr64le(b:int, off:int, v:int) -> int =
  let b1 = wr32le(b, off, v & 4294967295) in wr32le(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn fx_mmap(n:int) -> int = sys_mmap_rw(n);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(dup2) fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(fork) fn fx_fork() -> int = sys_fork();
effect(execve) fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);
effect(wait4) fn fx_wait4(pid:int, st:int, opt:int, ru:int) -> int = sys_wait4(pid, st, opt, ru);
effect(openat) fn fx_openat(dfd:int, p:int, fl:int, mode:int) -> int = sys_openat(dfd, p, fl, mode);
effect(unlinkat) fn fx_unlinkat(dfd:int, p:int, fl:int) -> int = sys_unlinkat(dfd, p, fl);
effect(pipe2) fn fx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
effect(getpid) fn fx_getpid() -> int = sys_getpid();
effect(clock_gettime) fn fx_clock_gettime(cid:int, tp:int) -> int = sys_clock_gettime(cid, tp);

effect(mmap) fn s_dot(d:int) -> int =
  let w0 = wr_b(d, 0, 46) in
  wr_b(d, 1, 0) + ((w0) & 0);
fn s_manifest_def(d:int) -> int =
  let w0 = wr64le(d, 0, 8391173024907027827) in
  let w1 = wr64le(d, 8, 8315665150698156077) in
  let w2 = wr64le(d, 16, 8083806735734761263) in
  let w3 = wr64le(d, 24, 3977572895565640289) in
  let w4 = wr64le(d, 32, 7379550829145961783) in
  let w5 = wr64le(d, 40, 3834594301513593701) in
  let w6 = wr_b(d, 48, 46) in
  let w7 = wr_b(d, 49, 116) in
  let w8 = wr_b(d, 50, 115) in
  let w9 = wr_b(d, 51, 118) in
  wr_b(d, 52, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) & 0);
fn s_tmp_def(d:int) -> int =
  let w0 = wr64le(d, 0, 7521962881231054638) in
  let w1 = wr_b(d, 8, 101) in
  wr_b(d, 9, 0) + ((w0 + w1) & 0);
fn s_f_root(d:int) -> int =
  let w0 = wr_b(d, 0, 45) in
  let w1 = wr_b(d, 1, 45) in
  let w2 = wr_b(d, 2, 114) in
  let w3 = wr_b(d, 3, 111) in
  let w4 = wr_b(d, 4, 111) in
  let w5 = wr_b(d, 5, 116) in
  wr_b(d, 6, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn s_f_manifest(d:int) -> int =
  let w0 = wr64le(d, 0, 7306643368257072429) in
  let w1 = wr_b(d, 8, 115) in
  let w2 = wr_b(d, 9, 116) in
  wr_b(d, 10, 0) + ((w0 + w1 + w2) & 0);
fn s_f_tmpdir(d:int) -> int =
  let w0 = wr64le(d, 0, 7594244832549416237) in
  let w1 = wr_b(d, 8, 114) in
  wr_b(d, 9, 0) + ((w0 + w1) & 0);
fn s_f_quick(d:int) -> int = wr64le(d, 0, 30227127101107501);
fn s_f_full(d:int) -> int =
  let w0 = wr_b(d, 0, 45) in
  let w1 = wr_b(d, 1, 45) in
  let w2 = wr_b(d, 2, 102) in
  let w3 = wr_b(d, 3, 117) in
  let w4 = wr_b(d, 4, 108) in
  let w5 = wr_b(d, 5, 108) in
  wr_b(d, 6, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn s_f_json(d:int) -> int =
  let w0 = wr_b(d, 0, 45) in
  let w1 = wr_b(d, 1, 45) in
  let w2 = wr_b(d, 2, 106) in
  let w3 = wr_b(d, 3, 115) in
  let w4 = wr_b(d, 4, 111) in
  let w5 = wr_b(d, 5, 110) in
  wr_b(d, 6, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn s_f_jobs(d:int) -> int =
  let w0 = wr_b(d, 0, 45) in
  let w1 = wr_b(d, 1, 45) in
  let w2 = wr_b(d, 2, 106) in
  let w3 = wr_b(d, 3, 111) in
  let w4 = wr_b(d, 4, 98) in
  let w5 = wr_b(d, 5, 115) in
  wr_b(d, 6, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn s_gen_dir(d:int) -> int =
  let w0 = wr64le(d, 0, 8391173024907027827) in
  let w1 = wr64le(d, 8, 8315665150698156077) in
  let w2 = wr_b(d, 16, 47) in
  let w3 = wr_b(d, 17, 103) in
  let w4 = wr_b(d, 18, 101) in
  let w5 = wr_b(d, 19, 110) in
  wr_b(d, 20, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn s_builder(d:int) -> int =
  let w0 = wr64le(d, 0, 8299401247563473262) in
  let w1 = wr64le(d, 8, 7955940130210084207) in
  let w2 = wr64le(d, 16, 3276776026909074806) in
  let w3 = wr64le(d, 24, 3274791361041757538) in
  let w4 = wr64le(d, 32, 7810700223645116780) in
  let w5 = wr_b(d, 40, 102) in
  wr_b(d, 41, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn s_resolver(d:int) -> int =
  let w0 = wr64le(d, 0, 8299401247563473262) in
  let w1 = wr64le(d, 8, 7955940130210084207) in
  let w2 = wr64le(d, 16, 3276776026909074806) in
  let w3 = wr64le(d, 24, 8243124901069940082) in
  let w4 = wr64le(d, 32, 7290897292518321197) in
  let w5 = wr_b(d, 40, 108) in
  let w6 = wr_b(d, 41, 102) in
  wr_b(d, 42, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn s_projector(d:int) -> int =
  let w0 = wr64le(d, 0, 8227343653525545326) in
  let w1 = wr64le(d, 8, 8246140827155260261) in
  let w2 = wr64le(d, 16, 3274802424726252143) in
  let w3 = wr64le(d, 24, 7810700223645116780) in
  let w4 = wr_b(d, 32, 102) in
  wr_b(d, 33, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);
fn s_emitter(d:int) -> int =
  let w0 = wr64le(d, 0, 8227343653525545326) in
  let w1 = wr64le(d, 8, 7882756632221803365) in
  let w2 = wr64le(d, 16, 7596496640818836585) in
  wr64le(d, 24, 28829629451629934) + ((w0 + w1 + w2) & 0);
fn s_linker(d:int) -> int =
  let w0 = wr64le(d, 0, 8227343653525545326) in
  let w1 = wr64le(d, 8, 7810699038183875429) in
  let w2 = wr64le(d, 16, 8243112814930832742) in
  let w3 = wr64le(d, 24, 7290897292518321197) in
  let w4 = wr_b(d, 32, 108) in
  let w5 = wr_b(d, 33, 102) in
  wr_b(d, 34, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn s_atlas(d:int) -> int =
  let w0 = wr64le(d, 0, 8227343653525545326) in
  let w1 = wr64le(d, 8, 7955940126166573925) in
  let w2 = wr64le(d, 16, 8028075781285639283) in
  let w3 = wr64le(d, 24, 3347126066503298414) in
  let w4 = wr_b(d, 32, 115) in
  let w5 = wr_b(d, 33, 51) in
  let w6 = wr_b(d, 34, 50) in
  wr_b(d, 35, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn s_devnull(d:int) -> int =
  let w0 = wr64le(d, 0, 7815273878500238383) in
  let w1 = wr_b(d, 8, 108) in
  wr_b(d, 9, 0) + ((w0 + w1) & 0);
fn s_tag_in(d:int) -> int =
  let w0 = wr64le(d, 0, 7592846008035536942) in
  let w1 = wr_b(d, 8, 110) in
  let w2 = wr_b(d, 9, 95) in
  wr_b(d, 10, 0) + ((w0 + w1 + w2) & 0);
fn s_tag_out(d:int) -> int =
  let w0 = wr64le(d, 0, 8025191572263104558) in
  let w1 = wr_b(d, 8, 117) in
  let w2 = wr_b(d, 9, 116) in
  let w3 = wr_b(d, 10, 95) in
  wr_b(d, 11, 0) + ((w0 + w1 + w2 + w3) & 0);
fn s_tag_elf(d:int) -> int =
  let w0 = wr64le(d, 0, 7304615631883825198) in
  let w1 = wr_b(d, 8, 108) in
  let w2 = wr_b(d, 9, 102) in
  let w3 = wr_b(d, 10, 95) in
  wr_b(d, 11, 0) + ((w0 + w1 + w2 + w3) & 0);
fn s_err_m(d:int) -> int =
  let w0 = wr64le(d, 0, 3701775637264089424) in
  let w1 = wr64le(d, 8, 4202511860193638199) in
  let w2 = wr64le(d, 16, 2338616626601091872) in
  let w3 = wr64le(d, 24, 7953758402803492210) in
  let w4 = wr_b(d, 32, 105) in
  let w5 = wr_b(d, 33, 102) in
  let w6 = wr_b(d, 34, 101) in
  let w7 = wr_b(d, 35, 115) in
  let w8 = wr_b(d, 36, 116) in
  let w9 = wr_b(d, 37, 10) in
  wr_b(d, 38, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) & 0);
fn s_err_p(d:int) -> int =
  let w0 = wr64le(d, 0, 3701775637264089424) in
  let w1 = wr64le(d, 8, 4202511860193638199) in
  let w2 = wr64le(d, 16, 8315164890018966816) in
  let w3 = wr64le(d, 24, 2334398916959674484) in
  wr64le(d, 32, 2925136540426598) + ((w0 + w1 + w2 + w3) & 0);
fn s_err_a(d:int) -> int =
  let w0 = wr64le(d, 0, 3701775637264089424) in
  let w1 = wr64le(d, 8, 4202511860193638199) in
  let w2 = wr64le(d, 16, 2338616626601091872) in
  let w3 = wr64le(d, 24, 7814978045145605490) in
  let w4 = wr_b(d, 32, 97) in
  let w5 = wr_b(d, 33, 115) in
  let w6 = wr_b(d, 34, 10) in
  wr_b(d, 35, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn s_ff1(d:int) -> int =
  let w0 = wr64le(d, 0, 4703551676614854982) in
  let w1 = wr_b(d, 8, 73) in
  let w2 = wr_b(d, 9, 76) in
  let w3 = wr_b(d, 10, 32) in
  let w4 = wr_b(d, 11, 114) in
  let w5 = wr_b(d, 12, 99) in
  let w6 = wr_b(d, 13, 61) in
  wr_b(d, 14, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn s_ff2(d:int) -> int =
  let w0 = wr_b(d, 0, 32) in
  let w1 = wr_b(d, 1, 114) in
  let w2 = wr_b(d, 2, 101) in
  let w3 = wr_b(d, 3, 108) in
  let w4 = wr_b(d, 4, 61) in
  wr_b(d, 5, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);
fn s_nl(d:int) -> int =
  let w0 = wr_b(d, 0, 10) in
  wr_b(d, 1, 0) + ((w0) & 0);
fn s_zero(d:int) -> int =
  let w0 = wr_b(d, 0, 48) in
  wr_b(d, 1, 0) + ((w0) & 0);
fn s_j1(d:int) -> int =
  let w0 = wr64le(d, 0, 4189022085448540795) in
  let w1 = wr_b(d, 8, 34) in
  wr_b(d, 9, 0) + ((w0 + w1) & 0);
fn s_quick(d:int) -> int =
  let w0 = wr_b(d, 0, 113) in
  let w1 = wr_b(d, 1, 117) in
  let w2 = wr_b(d, 2, 105) in
  let w3 = wr_b(d, 3, 99) in
  let w4 = wr_b(d, 4, 107) in
  wr_b(d, 5, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);
fn s_full(d:int) -> int =
  let w0 = wr_b(d, 0, 102) in
  let w1 = wr_b(d, 1, 117) in
  let w2 = wr_b(d, 2, 108) in
  let w3 = wr_b(d, 3, 108) in
  wr_b(d, 4, 0) + ((w0 + w1 + w2 + w3) & 0);
fn s_j2(d:int) -> int =
  let w0 = wr64le(d, 0, 6876840936184359970) in
  let w1 = wr64le(d, 8, 8390039389713099116) in
  let w2 = wr64le(d, 16, 8375044289073344607) in
  let w3 = wr64le(d, 24, 8390052320937080178) in
  let w4 = wr_b(d, 32, 97) in
  let w5 = wr_b(d, 33, 108) in
  let w6 = wr_b(d, 34, 34) in
  let w7 = wr_b(d, 35, 58) in
  wr_b(d, 36, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0);
fn s_j3(d:int) -> int =
  let w0 = wr64le(d, 0, 4189037542801154604) in
  wr_b(d, 8, 0) + ((w0) & 0);
fn s_j4(d:int) -> int =
  let w0 = wr64le(d, 0, 4189029803269431852) in
  wr_b(d, 8, 0) + ((w0) & 0);
fn s_j5(d:int) -> int =
  let w0 = wr64le(d, 0, 6861288116345512492) in
  wr64le(d, 8, 16363397536051060) + ((w0) & 0);
fn s_j6(d:int) -> int =
  let w0 = wr64le(d, 0, 6861288116345512492) in
  let w1 = wr_b(d, 8, 112) in
  let w2 = wr_b(d, 9, 97) in
  let w3 = wr_b(d, 10, 115) in
  let w4 = wr_b(d, 11, 115) in
  let w5 = wr_b(d, 12, 34) in
  let w6 = wr_b(d, 13, 58) in
  wr_b(d, 14, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn s_j7(d:int) -> int =
  let w0 = wr64le(d, 0, 8390052582998024748) in
  let w1 = wr_b(d, 8, 97) in
  let w2 = wr_b(d, 9, 108) in
  let w3 = wr_b(d, 10, 34) in
  let w4 = wr_b(d, 11, 58) in
  wr_b(d, 12, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);
fn s_j8(d:int) -> int =
  let w0 = wr64le(d, 0, 8314049941239636524) in
  let w1 = wr_b(d, 8, 115) in
  let w2 = wr_b(d, 9, 34) in
  let w3 = wr_b(d, 10, 58) in
  wr_b(d, 11, 0) + ((w0 + w1 + w2 + w3) & 0);
fn s_j9(d:int) -> int =
  let w0 = wr64le(d, 0, 7809082816003187244) in
  let w1 = wr64le(d, 8, 4189028729493873257) in
  wr_b(d, 16, 0) + ((w0 + w1) & 0);
fn s_j10(d:int) -> int =
  let w0 = wr64le(d, 0, 7310310183885152812) in
  let w1 = wr_b(d, 8, 100) in
  let w2 = wr_b(d, 9, 95) in
  let w3 = wr_b(d, 10, 109) in
  let w4 = wr_b(d, 11, 115) in
  let w5 = wr_b(d, 12, 34) in
  let w6 = wr_b(d, 13, 58) in
  wr_b(d, 14, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn s_j11(d:int) -> int =
  let w0 = wr64le(d, 0, 4189037470021198380) in
  wr_b(d, 8, 0) + ((w0) & 0);
fn s_j12(d:int) -> int =
  let w0 = wr_b(d, 0, 125) in
  let w1 = wr_b(d, 1, 10) in
  wr_b(d, 2, 0) + ((w0 + w1) & 0);
fn s_t1(d:int) -> int =
  let w0 = wr64le(d, 0, 3701775637264089424) in
  let w1 = wr64le(d, 8, 7306087009984263991) in
  let w2 = wr_b(d, 16, 61) in
  wr_b(d, 17, 0) + ((w0 + w1 + w2) & 0);
fn s_t2(d:int) -> int = wr64le(d, 0, 17289139400438816);
fn s_t3(d:int) -> int =
  let w0 = wr_b(d, 0, 32) in
  let w1 = wr_b(d, 1, 112) in
  let w2 = wr_b(d, 2, 97) in
  let w3 = wr_b(d, 3, 115) in
  let w4 = wr_b(d, 4, 115) in
  let w5 = wr_b(d, 5, 61) in
  wr_b(d, 6, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn s_t4(d:int) -> int =
  let w0 = wr_b(d, 0, 32) in
  let w1 = wr_b(d, 1, 102) in
  let w2 = wr_b(d, 2, 97) in
  let w3 = wr_b(d, 3, 105) in
  let w4 = wr_b(d, 4, 108) in
  let w5 = wr_b(d, 5, 61) in
  wr_b(d, 6, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn s_t5(d:int) -> int = wr64le(d, 0, 17231757496312352);
fn s_slash(d:int) -> int =
  let w0 = wr_b(d, 0, 47) in
  wr_b(d, 1, 0) + ((w0) & 0);
fn s_t6(d:int) -> int =
  let w0 = wr_b(d, 0, 32) in
  let w1 = wr_b(d, 1, 114) in
  let w2 = wr_b(d, 2, 48) in
  let w3 = wr_b(d, 3, 61) in
  wr_b(d, 4, 0) + ((w0 + w1 + w2 + w3) & 0);
fn s_t7(d:int) -> int =
  let w0 = wr64le(d, 0, 7596551603732445728) in
  let w1 = wr_b(d, 8, 98) in
  let w2 = wr_b(d, 9, 99) in
  let w3 = wr_b(d, 10, 61) in
  wr_b(d, 11, 0) + ((w0 + w1 + w2 + w3) & 0);
fn s_t8(d:int) -> int =
  let w0 = wr64le(d, 0, 7234315302948594976) in
  let w1 = wr_b(d, 8, 95) in
  let w2 = wr_b(d, 9, 109) in
  let w3 = wr_b(d, 10, 115) in
  let w4 = wr_b(d, 11, 61) in
  wr_b(d, 12, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);

// Low-level memory/string helpers
fn mem_zero_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n) ? st : (let _w = wr_b(rd64le(st, 8), i, 0) in st + (_w & 0));
fn mem_zero_q_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n) ? st : (let _w = wr64le(rd64le(st, 8), i * 8, 0) in st + (_w & 0));
fn mem_zero(dst:int, n:int, scr:int) -> int =
  let q = n / 8 in
  let r = n % 8 in
  let _q = (q > 0) ? iterate(mem_zero_q_step, q, wr64le(wr64le(scr, 0, q), 8, dst)) : 0 in
  let _r = (r > 0) ? iterate(mem_zero_step, r, wr64le(wr64le(scr, 0, r), 8, dst + q * 8 + (_q & 0))) : 0 in
  0 + ((_q + _r) & 0);

fn copy_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n) ? st : (let _w = wr_b(rd64le(st, 16), i, ub(rd64le(st, 8), i)) in st + (_w & 0));
fn copy_bytes(src:int, dst:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 : (iterate(copy_step, n, wr64le(wr64le(wr64le(scr, 0, n), 8, src), 16, dst)) & 0);

fn copy_i32_from_u8_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n) ? st : (let _w = wr32le(rd64le(st, 16), i * 4, ub(rd64le(st, 8), i)) in st + (_w & 0));
fn copy_u8_from_i32_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n) ? st : (let _w = wr_b(rd64le(st, 16), i, rd32le(rd64le(st, 8), i * 4) & 255) in st + (_w & 0));

fn copy_words_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n) ? st : (let _w = wr32le(rd64le(st, 16), i * 4, rd32le(rd64le(st, 8), i * 4)) in st + (_w & 0));
fn copy_words(src:int, dst:int, nw:int, scr:int) -> int =
  (nw <= 0) ? 0 : (iterate(copy_words_step, nw, wr64le(wr64le(wr64le(scr, 0, nw), 8, src), 16, dst)) & 0);

fn len_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let p = rd64le(st, 8) in let n = rd64le(st, 16) in
   (ub(p, n) == 0) ? wr64le(st, 0, 1) : wr64le(st, 16, n + 1));

fn eq_step(st:int, i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let ca = ub(rd64le(st, 8), i) in let cb = ub(rd64le(st, 16), i) in
   (ca != cb) ? wr64le(st, 0, 2) : ((ca == 0) ? wr64le(st, 0, 1) : st));
fn cstr_eq(a:int, b:int, scr:int) -> int =
  (rd64le(iterate(eq_step, 512, wr64le(wr64le(wr64le(scr, 0, 0), 8, a), 16, b)), 0) == 1) ? 1 : 0;

fn parse_u64_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let p = rd64le(st, 8) in let idx = rd64le(st, 16) in
   let c = ub(p, idx) in
   (c >= 48 && c <= 57) ?
     wr64le(wr64le(st, 16, idx + 1), 24, rd64le(st, 24) * 10 + (c - 48)) :
     wr64le(st, 0, 1));
fn parse_u64(p:int, scr:int) -> int =
  rd64le(iterate(parse_u64_step, 32, wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, p), 16, 0), 24, 0)), 24);

fn join_path(out:int, cap:int, a:int, b:int, scr:int) -> int =
  let la = bslice_cstr_len(a, scr) in
  let lb = bslice_cstr_len(b, scr) in
  let ns = (la > 0 && ub(a, la - 1) != 47) ? 1 : 0 in
  (la + ns + lb + 1 > cap) ? (0 - 1) :
  (let _c1 = copy_bytes(a, out, la, scr) in
   let _sl = (ns != 0) ? wr_b(out, la, 47) : 0 in
   let _c2 = copy_bytes(b, out + la + ns + ((_c1 + _sl) & 0), lb, scr) in
   let _zz = wr_b(out, la + ns + lb, 0) in
   0 + ((_c1 + _sl + _c2 + _zz) & 0));

fn digits_step(st:int, _i:int) -> int =
  let v = rd64le(st, 0) in let r = rd64le(st, 8) in
  (v <= 0) ? st :
  (let _w = wr_b(rd64le(st, 16), r, 48 + (v % 10)) in
   wr64le(wr64le(st, 0, v / 10), 8, r + 1) + (_w & 0));
fn rev_copy_step(st:int, i:int) -> int =
  let r = rd64le(st, 0) in
  (i >= r) ? st :
  (let _w = wr_b(rd64le(st, 16), i, ub(rd64le(st, 8), r - 1 - i)) in st + (_w & 0));

fn fmt_u64(dst:int, v:int, rev:int, scr:int) -> int =
  (v == 0) ? (let _a = wr_b(dst, 0, 48) in let _b = wr_b(dst, 1, 0) in 1 + ((_a + _b) & 0)) :
  (let df = iterate(digits_step, 24, wr64le(wr64le(wr64le(scr, 0, v), 8, 0), 16, rev)) in
   let r = rd64le(df, 8) in
   let cf = iterate(rev_copy_step, r, wr64le(wr64le(wr64le(scr, 0, r), 8, rev), 16, dst)) in
   let _z = wr_b(dst, r, 0) in
   r + ((cf + _z) & 0));

fn fmt_worker_path(out:int, dir:int, tag:int, pid:int, num:int, rev:int, scr:int) -> int =
  let ln = fmt_u64(num, pid, rev, scr) in
  let ld = bslice_cstr_len(dir, scr) in
  let lt = bslice_cstr_len(tag, scr) in
  let ns = (ld == 0 || ub(dir, ld - 1) != 47) ? 1 : 0 in
  let _c1 = copy_bytes(dir, out, ld, scr) in
  let _sl = (ns != 0) ? wr_b(out, ld, 47) : 0 in
  let _c2 = copy_bytes(tag, out + ld + ns + ((_c1 + _sl) & 0), lt, scr) in
  let _c3 = copy_bytes(num, out + ld + ns + lt + (_c2 & 0), ln, scr) in
  let _zz = wr_b(out, ld + ns + lt + ln, 0) in
  0 + ((_c1 + _sl + _c2 + _c3 + _zz) & 0);

// I/O helpers
effect(write, mmap)
fn write_all_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let off = rd64le(st, 24) in let tot = rd64le(st, 32) in
   (off >= tot) ? wr64le(st, 0, 1) :
   (let w = fx_write(rd64le(st, 8), rd64le(st, 16) + off, tot - off) in
    (w <= 0) ? wr64le(st, 0, 2) : wr64le(st, 24, off + w)));
effect(write, mmap)
fn w_all(fd:int, buf:int, n:int, scr:int) -> int =
  (n <= 0) ? 0 :
  (rd64le(iterate(write_all_step, 1024, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, n)), 0) == 1) ? 0 : (0 - 1);
effect(write, mmap)
fn w_str(fd:int, s:int, scr:int, wscr:int) -> int = w_all(fd, s, bslice_cstr_len(s, scr), wscr);
effect(write, mmap)
fn w_u64(fd:int, v:int, num:int, rev:int, scr:int, wscr:int) -> int =
  let ln = fmt_u64(num, v, rev, scr) in w_all(fd, num, ln, wscr);

effect(read, mmap)
fn read_all_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let got = rd64le(st, 24) in let cap = rd64le(st, 32) in
   (got >= cap) ? wr64le(st, 0, 1) :
   (let r = fx_read(rd64le(st, 8), rd64le(st, 16) + got, cap - got) in
    (r <= 0) ? wr64le(st, 0, (r == 0) ? 1 : 2) : wr64le(st, 24, got + r)));

effect(openat, read, close, mmap)
fn read_file_into(path:int, buf:int, cap:int, scr:int) -> int =
  let fd = fx_openat(0 - 100, path, 131072, 0) in
  (fd < 0) ? (0 - 1) :
  (let rf = iterate(read_all_step, 4096, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, cap)) in
   let st = rd64le(rf, 0) in
   let tot = rd64le(rf, 24) in
   let extra = (st == 1 && tot == cap) ? fx_read(fd, scr + 48, 1) : 0 in
   let _cl = fx_close(fd + (extra & 0)) in
   (st != 1 || extra > 0) ? ((0 - 1) + (_cl & 0)) : (tot + (_cl & 0)));

effect(openat, write, close, mmap)
fn write_all_to_file(path:int, buf:int, n:int, mode:int, scr:int) -> int =
  let fd = fx_openat(0 - 100, path, 131649, mode) in
  (fd < 0) ? (0 - 1) :
  (let w = w_all(fd, buf, n, scr) in
   let _cl = fx_close(fd + (w & 0)) in
   ((w == 0) ? 0 : (0 - 1)) + (_cl & 0));

effect(write, mmap)
fn write_pad_step(st:int, _i:int) -> int =
  let rem = rd64le(st, 16) in
  (rem <= 0) ? st :
  (let ch = (rem > 65536) ? 65536 : rem in
   let _w = w_all(rd64le(st, 0), rd64le(st, 8), ch, rd64le(st, 24)) in
   wr64le(st, 16, rem - ch) + (_w & 0));

effect(openat, write, close, mmap)
fn write_s3_file(path:int, h3:int, s2_buf:int, s2_len:int, zbuf:int, scr:int) -> int =
  let fd = fx_openat(0 - 100, path, 131649, 384) in
  (fd < 0) ? (0 - 1) :
  (let _w1 = w_all(fd, h3, 16, scr) in
   let _w2 = w_all(fd + (_w1 & 0), s2_buf, s2_len * 4, scr) in
   let pad_bytes = (760000 - s2_len) * 4 in
   let _mz = mem_zero(zbuf, 65536, scr) in
   let _wp = iterate(write_pad_step, 64, wr64le(wr64le(wr64le(wr64le(scr, 0, fd + ((_w1 + _w2 + _mz) & 0)), 8, zbuf), 16, pad_bytes), 24, scr + 64)) in
   let _cl = fx_close(fd + (_wp & 0)) in
   0 + (_cl & 0));

// ELF64 zero-libc check
fn ph_loop_step(st:int, i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let phnum = rd64le(st, 8) in
   (i >= phnum) ? st :
   (let b = rd64le(st, 16) in
    let pt = rd32le(b, rd64le(st, 24) + i * rd64le(st, 32)) in
    (pt == 2 || pt == 3) ? wr64le(st, 0, 1) : st));

fn sh_loop_step(st:int, i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let shnum = rd64le(st, 8) in
   (i >= shnum) ? st :
   (let b = rd64le(st, 16) in
    let stype = rd32le(b, rd64le(st, 24) + i * rd64le(st, 32) + 4) in
    (stype == 6) ? wr64le(st, 0, 1) : st));

fn check_elf64_zero_libc(b:int, len:int, scr:int) -> int =
  (len < 64) ? 0 :
  (ub(b, 0) != 127 || ub(b, 1) != 69 || ub(b, 2) != 76 || ub(b, 3) != 70) ? 0 :
  (ub(b, 4) != 2 || ub(b, 5) != 1) ? 0 :
  (rd16le(b, 18) != 62) ? 0 :
  (let phoff = rd64le(b, 32) in
   let phent = rd16le(b, 54) in
   let phnum = rd16le(b, 56) in
   (phoff == 0 || phent < 56 || phoff + phent * phnum > len) ? 0 :
   (let pf = iterate(ph_loop_step, phnum, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, phnum), 16, b), 24, phoff), 32, phent)) in
    (rd64le(pf, 0) != 0) ? 0 :
    (let shoff = rd64le(b, 40) in
     let shent = rd16le(b, 58) in
     let shnum = rd16le(b, 60) in
     (shoff != 0 && shent >= 64 && shoff + shent * shnum <= len) ?
       ((rd64le(iterate(sh_loop_step, shnum, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, shnum), 16, b), 24, shoff), 32, shent)), 0) == 0) ? 1 : 0) :
       1)));

// run_elf_files
effect(fork, openat, dup2, close, execve, exit_group, wait4, mmap)
fn run_elf_files(exe:int, in_p:int, out_p:int, av:int, ep:int, wst:int, scr:int) -> int =
  let pid = fx_fork() in
  (pid < 0) ? (0 - 1) :
  (pid == 0) ?
    (let in_fd = fx_openat(0 - 100, in_p, 655360, 0) in
     (in_fd < 0) ? fx_exit(126) :
     (let out_fd = fx_openat(0 - 100, out_p, 131649, 384) in
      (out_fd < 0) ? fx_exit(126) :
      (let dn = fx_openat(0 - 100, s_devnull(scr), 1, 0) in
       let _d0 = fx_dup2(in_fd, 0) in
       let _d1 = fx_dup2(out_fd, 1) in
       let _d2 = (dn >= 0) ? fx_dup2(dn, 2) : 0 in
       let _c0 = (in_fd > 2) ? fx_close(in_fd + (_d0 & 0)) : 0 in
       let _c1 = (out_fd > 2) ? fx_close(out_fd + (_d1 & 0)) : 0 in
       let _c2 = (dn > 2) ? fx_close(dn + (_d2 & 0)) : 0 in
       let _a0 = wr64le(av, 0, exe) in
       let _a1 = wr64le(av, 8, 0) in
       let _e0 = wr64le(ep, 0, 0) in
       let _ex = fx_execve(exe + ((_c0 + _c1 + _c2 + _a0 + _a1 + _e0) & 0), av, ep) in
       fx_exit(127 + (_ex & 0))))) :
  (let _ws = wr32le(wst, 0, 0) in
   let r = fx_wait4(pid, wst + (_ws & 0), 0, 0) in
   (r != pid) ? (0 - 1) :
   (let st = rd32le(wst, 0) in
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
//  56: scr ptr (for parse_u64/copy)
//  64: f_ptrs[8] (8*8=64B)
// 128: f_lens[8] (8*8=64B)
fn skip_eol_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let mlen = rd64le(st, 8) in
  (i >= mlen || ub(rd64le(st, 16), i) == 10) ? st : wr64le(st, 0, i + 1);

fn split_fields_step(st:int, _k:int) -> int =
  (rd64le(st, 208) != 0) ? st :
  (let i = rd64le(st, 0) in let mlen = rd64le(st, 8) in let m = rd64le(st, 16) in
   let fc = rd64le(st, 192) in let fs = rd64le(st, 200) in
   (i == mlen || ub(m, i) == 9 || ub(m, i) == 10) ?
     (let _sf = (fc < 8) ? (let _p = wr64le(st, 64 + fc * 8, m + fs) in let _l = wr64le(st, 128 + fc * 8, i - fs) in wr64le(st, 192, fc + 1) + ((_p + _l) & 0)) : 0 in
      (i == mlen || ub(m, i) == 10) ?
        wr64le(wr64le(st, 0, (i < mlen) ? (i + 1) : i), 208, 1) + (_sf & 0) :
        wr64le(wr64le(st, 0, i + 1), 200, i + 1) + (_sf & 0)) :
     wr64le(st, 0, i + 1));

fn parse_manifest_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let mlen = rd64le(st, 8) in let cnt = rd64le(st, 48) in
  (i >= mlen || cnt >= 4200 || rd64le(st, 216) != 0) ? st :
  (let m = rd64le(st, 16) in
   let b = ub(m, i) in
   (b == 35 || b == 10) ?
     (let _sk = iterate(skip_eol_step, 1024, st) in
      let ni = rd64le(_sk, 0) in
      wr64le(st, 0, (ni < mlen) ? (ni + 1) : ni)) :
   (let _init = wr64le(wr64le(wr64le(st, 192, 0), 200, i), 208, 0) in
    let _sp = iterate(split_fields_step, 1024, _init) in
    let fc = rd64le(_sp, 192) in
    (fc < 8) ? st :
    (let rp = rd64le(st, 24) in let rused = rd64le(st, 32) in
     let f0 = rd64le(st, 64) in let l0 = rd64le(st, 128) in
     (rused + l0 + 1 >= 2097152) ? wr64le(st, 216, 1) :
     (let scr = rd64le(st, 56) in
      let _cp = copy_bytes(f0, rp + rused, l0, scr) in
      let _zz = wr_b(rp, rused + l0, 0) in
      let _z1 = wr_b(rd64le(st, 72), rd64le(st, 136), 0) in
      let _z3 = wr_b(rd64le(st, 88), rd64le(st, 152), 0) in
      let _z4 = wr_b(rd64le(st, 96), rd64le(st, 160), 0) in
      let _z5 = wr_b(rd64le(st, 104), rd64le(st, 168), 0) in
      let _z6 = wr_b(rd64le(st, 112), rd64le(st, 176), 0) in
      let _z7 = wr_b(rd64le(st, 120), rd64le(st, 184), 0) in
      let e = rd64le(st, 40) + cnt * 32 in
      let f3 = rd64le(st, 88) in
      let grp = (ub(f3, 0) == 114 && ub(f3, 1) == 48) ? 1 : 0 in
      let _e0 = wr32le(e, 0, rused) in
      let _e1 = wr32le(e, 4, parse_u64(rd64le(st, 72), scr + (_z1 & 0))) in
      let _e2 = wr32le(e, 8, grp) in
      let _e3 = wr32le(e, 12, parse_u64(rd64le(st, 96), scr + (_z4 & 0))) in
      let _e4 = wr32le(e, 16, parse_u64(rd64le(st, 104), scr + (_z5 & 0))) in
      let _e5 = wr32le(e, 20, parse_u64(rd64le(st, 112), scr + (_z6 & 0))) in
      let _e6 = wr32le(e, 24, parse_u64(rd64le(st, 120), scr + (_z7 & 0))) in
      wr64le(wr64le(st, 32, rused + l0 + 1), 48, cnt + 1) + ((_cp + _zz + _z3 + _e0 + _e1 + _e2 + _e3 + _e4 + _e5 + _e6) & 0)))));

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

fn geo_hdr_step(st:int, k:int) -> int =
  let gn = rd64le(st, 0) in
  let _w = wr64le(rd64le(st, 8), 16 + k * 8, (k < gn) ? 32 : 0) in st + (_w & 0);

effect(openat, read, close, mmap)
fn run_load_src(root:int, rel:int, cached_rel:int, cached_len_p:int, full_p:int, src_buf:int, scr:int) -> int =
  let need_load = (cstr_eq(rel, cached_rel, scr) == 0 || rd64le(cached_len_p, 0) < 0) ? 1 : 0 in
  (need_load == 0) ? rd64le(cached_len_p, 0) :
  (let jp = join_path(full_p, 512, root, rel, scr) in
   (jp != 0) ? (0 - 1) :
   (let sl = read_file_into(full_p, src_buf, 524288, scr) in
    (sl <= 0) ? (0 - 1) :
    (let rl = bslice_cstr_len(rel, scr) in
     (rl >= 512) ? (0 - 1) :
     (let _cr = copy_bytes(rel, cached_rel, rl + 1, scr) in
      let _cl = wr64le(cached_len_p, 0, sl) in
      sl + ((_cr + _cl) & 0)))));

effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn run_stage1(g_builder:int, ord:int, slen:int, src_buf:int, in_buf:int, out_buf:int, in_p:int, out_p:int, av:int, ep:int, wst:int, scr:int) -> int =
  (32 + slen * 4 > 12582912) ? (0 - 1) :
  (let _h1a = wr64le(in_buf, 0, 1048576) in
   let _h1b = wr64le(in_buf, 8, slen) in
   let _h1c = wr64le(in_buf, 16, slen) in
   let _h1d = wr64le(in_buf, 24, ord) in
   let _s1i = iterate(copy_i32_from_u8_step, slen, wr64le(wr64le(wr64le(scr, 0, slen), 8, src_buf), 16, in_buf + 32)) in
   let _w1 = write_all_to_file(in_p, in_buf, 32 + slen * 4 + ((_h1a + _h1b + _h1c + _h1d + _s1i) & 0), 384, scr) in
   (_w1 != 0) ? (0 - 1) :
   (let r1 = run_elf_files(g_builder, in_p, out_p, av, ep, wst, scr) in
    (r1 != 0) ? (0 - 2) :
    (let o1 = read_file_into(out_p, out_buf, 12582912, scr) in
     (o1 < 8196) ? (0 - 2) :
     (let s1_st = rd32le(out_buf, 0) in
      let s1_len = rd32le(out_buf, 4) in
      (s1_st != 1 || s1_len <= 0 || 8192 + s1_len * 4 > o1) ? (0 - 2) : s1_len))));

effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn run_stage2(g_resolver:int, regions:int, s1_len:int, in_buf:int, out_buf:int, in_p:int, out_p:int, av:int, ep:int, wst:int, scr:int) -> int =
  (80 + s1_len * 4 > 12582912) ? (0 - 3) :
  (let _h2a = wr64le(in_buf, 0, 1048576) in
   let _h2b = wr64le(in_buf, 8, s1_len) in
   let gn0 = (regions > 0) ? regions : 1 in
   let gn = (gn0 > 8) ? 8 : gn0 in
   let _hg = iterate(geo_hdr_step, 8, wr64le(wr64le(scr, 0, gn), 8, in_buf + ((_h2a + _h2b) & 0))) in
   let _c2 = copy_words(out_buf + 8192, in_buf + 80 + (_hg & 0), s1_len, scr) in
   let _w2 = write_all_to_file(in_p, in_buf, 80 + s1_len * 4 + (_c2 & 0), 384, scr) in
   (_w2 != 0) ? (0 - 3) :
   (let r2 = run_elf_files(g_resolver, in_p, out_p, av, ep, wst, scr) in
    (r2 != 0) ? (0 - 3) :
    (let o2 = read_file_into(out_p, out_buf, 12582912, scr) in
     (o2 < 8196) ? (0 - 3) :
     (let s2_st = rd32le(out_buf, 0) in
      let s2_len = rd32le(out_buf, 4) in
      (s2_st != 1 || s2_len <= 0 || s2_len > 760000 || 8192 + s2_len * 4 > o2) ? (0 - 3) : s2_len))));

effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn run_stage3(g_projector:int, h3:int, s2_len:int, in_buf:int, out_buf:int, in_p:int, out_p:int, av:int, ep:int, wst:int, scr:int) -> int =
  let _h3a = wr64le(h3, 0, 1048576) in
  let _h3b = wr64le(h3, 8, 760000) in
  let _w3 = write_s3_file(in_p, h3 + ((_h3a + _h3b) & 0), out_buf + 8192, s2_len, in_buf, scr) in
  (_w3 != 0) ? (0 - 4) :
  (let r3 = run_elf_files(g_projector, in_p, out_p, av, ep, wst, scr) in
   (r3 != 0) ? (0 - 4) :
   (let o3 = read_file_into(out_p, out_buf, 12582912, scr) in
    let off3 = 44016 in
    (off3 + 8 > o3) ? (0 - 4) :
    (let magic = rd32le(out_buf, off3) in
     let n = rd32le(out_buf, off3 + 4) in
     (magic != 91001 || n <= 0) ? (0 - 4) :
     (let ir_words = 4 + 5 * n in
      (off3 + ir_words * 4 > o3) ? (0 - 4) : ir_words))));

effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn run_stage4(g_emitter:int, atlas:int, atlas_bytes:int, ir_words:int, in_buf:int, out_buf:int, in_p:int, out_p:int, av:int, ep:int, wst:int, scr:int) -> int =
  let off3 = 44016 in
  let atlas_words = atlas_bytes / 4 in
  let loan_words = ir_words + atlas_words in
  (16 + loan_words * 4 > 12582912) ? (0 - 5) :
  (let _h4a = wr64le(in_buf, 0, 2097152) in
   let _h4b = wr64le(in_buf, 8, loan_words) in
   let _c4a = copy_words(out_buf + off3, in_buf + 16 + ((_h4a + _h4b) & 0), ir_words, scr) in
   let _c4b = copy_words(atlas, in_buf + 16 + ir_words * 4 + (_c4a & 0), atlas_words, scr) in
   let _w4 = write_all_to_file(in_p, in_buf, 16 + loan_words * 4 + (_c4b & 0), 384, scr) in
   (_w4 != 0) ? (0 - 5) :
   (let r4 = run_elf_files(g_emitter, in_p, out_p, av, ep, wst, scr) in
    (r4 != 0) ? (0 - 5) :
    (let o4 = read_file_into(out_p, out_buf, 12582912, scr) in
     (o4 < 16) ? (0 - 5) :
     (let s4_st = rd32le(out_buf, 0) in
      let s4_len = rd32le(out_buf, 4) in
      let s4_ok = rd32le(out_buf, 12) in
      let moff = 1048576 in
      (s4_st != 1 || s4_ok != 1 || s4_len <= 0 || moff + s4_len * 4 > o4) ? (0 - 5) : s4_len))));

effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn run_stage5(g_linker:int, e:int, s4_len:int, in_buf:int, out_buf:int, elf_buf:int, in_p:int, out_p:int, elf_p:int, zok_p:int, av:int, ep:int, wst:int, scr:int) -> int =
  let regions = rd32le(e, 12) in
  let scalars = rd32le(e, 16) in
  let bool_mask = rd32le(e, 20) in
  let res_sc = rd32le(e, 24) in
  let s4_off = rd32le(out_buf, 8) in
  let moff = 1048576 in
  let flags = res_sc * 2 + 4 in
  let pay_words = 8 + s4_len in
  (16 + pay_words * 4 > 12582912) ? (0 - 6) :
  (let _h5a = wr64le(in_buf, 0, 2097152) in
   let _h5b = wr64le(in_buf, 8, pay_words) in
   let _p0 = wr32le(in_buf, 16, 92001) in
   let _p1 = wr32le(in_buf, 20, s4_len) in
   let _p2 = wr32le(in_buf, 24, s4_off) in
   let _p3 = wr32le(in_buf, 28, regions) in
   let _p4 = wr32le(in_buf, 32, scalars) in
   let _p5 = wr32le(in_buf, 36, bool_mask) in
   let _p6 = wr32le(in_buf, 40, flags) in
   let _p7 = wr32le(in_buf, 44, 0) in
   let _c5 = copy_words(out_buf + moff, in_buf + 48 + ((_h5a + _h5b + _p0 + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7) & 0), s4_len, scr) in
   let _w5 = write_all_to_file(in_p, in_buf, 16 + pay_words * 4 + (_c5 & 0), 384, scr) in
   (_w5 != 0) ? (0 - 6) :
   (let r5 = run_elf_files(g_linker, in_p, out_p, av, ep, wst, scr) in
    (r5 != 0) ? (0 - 6) :
    (let o5 = read_file_into(out_p, out_buf, 12582912, scr) in
     (o5 < 256) ? (0 - 6) :
     (let s5_st = rd32le(out_buf, 0) in
      let elf_words = rd32le(out_buf, 4) in
      (s5_st != 1 || elf_words <= 176 || elf_words > 1048576 || 256 + elf_words * 4 > o5) ? (0 - 6) :
      (let _ce = iterate(copy_u8_from_i32_step, elf_words, wr64le(wr64le(wr64le(scr, 0, elf_words), 8, out_buf + 256), 16, elf_buf)) in
       (check_elf64_zero_libc(elf_buf + (_ce & 0), elf_words, scr) == 0) ? (0 - 7) :
       (let _zz = wr64le(zok_p, 0, 1) in
        let _we = write_all_to_file(elf_p, elf_buf, elf_words + (_zz & 0), 448, scr) in
        (_we != 0) ? (0 - 8) :
        (let in_bytes = (regions * 32 + scalars) * 8 in
         let _mz = (in_bytes > 0) ? mem_zero(in_buf, in_bytes, scr) : 0 in
         let _wi = write_all_to_file(in_p, in_buf, in_bytes + (_mz & 0), 384, scr) in
         (_wi != 0) ? (0 - 8) :
         (let rc = run_elf_files(elf_p, in_p, out_p, av, ep, wst, scr) in
          (rc == 0) ? 0 : (0 - 9)))))))));

effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn run_one(mem:int, meta:int, root:int, e:int, in_p:int, out_p:int, elf_p:int, zok_p:int) -> int =
  let src_buf = mem + 4456448 in
  let in_buf = mem + 4980736 in
  let out_buf = mem + 17563648 in
  let elf_buf = mem + 30146560 in
  let av = meta + 4608 in
  let ep = meta + 4672 in
  let wst = meta + 4736 in
  let scr = meta + 4864 in
  let slen = run_load_src(root, mem + 2097152 + rd32le(e, 0), meta + 2560, meta + 3072, meta + 3584, src_buf, scr) in
  (slen <= 0) ? (0 - 1) :
  (let s1_len = run_stage1(meta, rd32le(e, 4), slen, src_buf, in_buf, out_buf, in_p, out_p, av, ep, wst, scr) in
   (s1_len <= 0) ? s1_len :
   (let s2_len = run_stage2(meta + 512, rd32le(e, 12), s1_len, in_buf, out_buf, in_p, out_p, av, ep, wst, scr) in
    (s2_len <= 0) ? s2_len :
    (let ir_words = run_stage3(meta + 1024, meta + 5120, s2_len, in_buf, out_buf, in_p, out_p, av, ep, wst, scr) in
     (ir_words <= 0) ? ir_words :
     (let s4_len = run_stage4(meta + 1536, mem + 4390912, rd64le(meta + 4104, 0), ir_words, in_buf, out_buf, in_p, out_p, av, ep, wst, scr) in
      (s4_len <= 0) ? s4_len :
      run_stage5(meta + 2048, e, s4_len, in_buf, out_buf, elf_buf, in_p, out_p, elf_p, zok_p, av, ep, wst, scr)))));

// Worker loop step
effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, mmap)
fn worker_step(st:int, _k:int) -> int =
  let idx = rd64le(st, 0) in
  let sel_n = rd64le(st, 8) in
  (idx >= sel_n) ? st :
  (let mem = rd64le(st, 16) in
   let meta = rd64le(st, 24) in
   let root = rd64le(st, 32) in
   let sel = mem + 31195136 in
   let entries = mem + 4194304 in
   let ei = rd32le(sel, idx * 4) in
   let e = entries + ei * 32 in
   let in_p = rd64le(st, 40) in
   let out_p = rd64le(st, 48) in
   let elf_p = rd64le(st, 56) in
   let ws = rd64le(st, 64) in
   let w = rd64le(st, 72) in
   let jobs = rd64le(st, 80) in
   let zok_p = meta + 5184 in
   let _zz = wr64le(zok_p, 0, 0) in
   let rc = run_one(mem, meta, root, e, in_p, out_p, elf_p, zok_p + (_zz & 0)) in
   let zok = rd64le(zok_p, 0) in
   let grp = rd32le(e, 8) in
   let _u0 = wr64le(ws, 0, rd64le(ws, 0) + 1) in
   let _u1 = (grp == 0) ? wr64le(ws, 24, rd64le(ws, 24) + 1) : wr64le(ws, 40, rd64le(ws, 40) + 1) in
   let _u2 = (zok != 0) ? wr64le(ws, 56, rd64le(ws, 56) + 1) : 0 in
   let _u3 = (rc == 0) ?
     (let _pa = wr64le(ws, 8, rd64le(ws, 8) + 1) in
      ((grp == 0) ? wr64le(ws, 32, rd64le(ws, 32) + 1) : wr64le(ws, 48, rd64le(ws, 48) + 1)) + (_pa & 0)) :
     (let prev_f = rd64le(ws, 16) in
      let _ff = (prev_f == 0 && w == 0) ?
        (let scr = meta + 4864 in
         let num = meta + 5200 in
         let rev = meta + 5264 in
         let wscr = meta + 5328 in
         let _a = w_str(2, s_ff1(scr + 48), scr, wscr) in
         let _b = w_u64(2, 0 - rc, num, rev, scr, wscr) in
         let _c = w_str(2, s_ff2(scr + 48), scr, wscr) in
         let _d = w_str(2, mem + 2097152 + rd32le(e, 0), scr, wscr) in
         let _e = w_str(2, s_nl(scr + 48), scr, wscr) in
         0 + ((_a + _b + _c + _d + _e) & 0)) : 0 in
      wr64le(ws, 16, prev_f + 1) + (_ff & 0)) in
   wr64le(st, 0, idx + jobs) + ((_u0 + _u1 + _u2 + _u3) & 0));

// Quick/full selection
fn sel_quick_step(st:int, i:int) -> int =
  let cnt = rd64le(st, 0) in
  (i >= cnt) ? st :
  (let entries = rd64le(st, 8) in
   let sel = rd64le(st, 16) in
   let sn = rd64le(st, 24) in
   let qb = rd64le(st, 32) in
   let qr = rd64le(st, 40) in
   let grp = rd32le(entries + i * 32, 8) in
   (grp == 0 && qb < 64) ? (let _w = wr32le(sel, sn * 4, i) in wr64le(wr64le(st, 24, sn + 1), 32, qb + 1) + (_w & 0)) :
   (grp == 1 && qr < 64) ? (let _w = wr32le(sel, sn * 4, i) in wr64le(wr64le(st, 24, sn + 1), 40, qr + 1) + (_w & 0)) :
   st);

fn sel_full_step(st:int, i:int) -> int =
  let cnt = rd64le(st, 0) in
  (i >= cnt) ? st : (let _w = wr32le(rd64le(st, 16), i * 4, i) in st + (_w & 0));

// Argument parser step
fn parse_args_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in let ac = rd64le(st, 8) in
  (i >= ac) ? st :
  (let scr = rd64le(st, 16) in
   let a = cli_argv_ptr(i) in
   (cstr_eq(a, s_f_root(scr + 48), scr) != 0 && i + 1 < ac) ?
     wr64le(wr64le(st, 24, cli_argv_ptr(i + 1)), 0, i + 2) :
   (cstr_eq(a, s_f_manifest(scr + 48), scr) != 0 && i + 1 < ac) ?
     wr64le(wr64le(st, 32, cli_argv_ptr(i + 1)), 0, i + 2) :
   (cstr_eq(a, s_f_tmpdir(scr + 48), scr) != 0 && i + 1 < ac) ?
     wr64le(wr64le(st, 40, cli_argv_ptr(i + 1)), 0, i + 2) :
   (cstr_eq(a, s_f_quick(scr + 48), scr) != 0) ?
     wr64le(wr64le(st, 48, 1), 0, i + 1) :
   (cstr_eq(a, s_f_full(scr + 48), scr) != 0) ?
     wr64le(wr64le(st, 48, 0), 0, i + 1) :
   (cstr_eq(a, s_f_json(scr + 48), scr) != 0) ?
     wr64le(wr64le(st, 56, 1), 0, i + 1) :
   (cstr_eq(a, s_f_jobs(scr + 48), scr) != 0 && i + 1 < ac) ?
     (let j0 = parse_u64(cli_argv_ptr(i + 1), scr) in
      let j1 = (j0 < 1) ? 1 : j0 in
      let j2 = (j1 > 16) ? 16 : j1 in
      wr64le(wr64le(st, 64, j2), 0, i + 2)) :
   wr64le(st, 0, i + 1));

// Spawn workers step
effect(openat, read, write, close, fork, dup2, execve, exit_group, wait4, pipe2, unlinkat, getpid, mmap)
fn spawn_step(st:int, w:int) -> int =
  let jobs = rd64le(st, 0) in
  (w >= jobs) ? st :
  (let mem = rd64le(st, 8) in
   let meta = rd64le(st, 16) in
   let root = rd64le(st, 24) in
   let tmp_dir = rd64le(st, 32) in
   let sel_n = rd64le(st, 40) in
   let pfds = rd64le(st, 48) in
   let pids = rd64le(st, 56) in
   let pfd = pfds + w * 8 in
   (fx_pipe2(pfd, 524288) != 0) ? fx_exit(3) :
   (let pid = fx_fork() in
    (pid < 0) ? fx_exit(3) :
    (pid == 0) ?
      (let p0 = rd32le(pfd, 0) in
       let p1 = rd32le(pfd, 4) in
       let _cp = fx_close(p0) in
       let mypid = fx_getpid() in
       let scr = meta + 4864 in
       let in_p = meta + 6144 in
       let out_p = meta + 6656 in
       let elf_p = meta + 7168 in
       let num = meta + 5200 in
       let rev = meta + 5264 in
       let ws = meta + 7680 in
       let _f1 = fmt_worker_path(in_p, tmp_dir, s_tag_in(scr + 48), mypid + (_cp & 0), num, rev, scr) in
       let _f2 = fmt_worker_path(out_p, tmp_dir, s_tag_out(scr + 48), mypid, num, rev, scr) in
       let _f3 = fmt_worker_path(elf_p, tmp_dir, s_tag_elf(scr + 48), mypid, num, rev, scr) in
       let _mz = mem_zero(ws, 64, scr) in
       let wst = meta + 8192 in
       let _s0 = wr64le(wst, 0, w) in
       let _s1 = wr64le(wst, 8, sel_n) in
       let _s2 = wr64le(wst, 16, mem) in
       let _s3 = wr64le(wst, 24, meta) in
       let _s4 = wr64le(wst, 32, root) in
       let _s5 = wr64le(wst, 40, in_p) in
       let _s6 = wr64le(wst, 48, out_p) in
       let _s7 = wr64le(wst, 56, elf_p) in
       let _s8 = wr64le(wst, 64, ws) in
       let _s9 = wr64le(wst, 72, w) in
       let _s10 = wr64le(wst, 80, jobs) in
       let _wk = iterate(worker_step, 4200, wst + ((_f1 + _f2 + _f3 + _mz + _s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10) & 0)) in
       let _u1 = fx_unlinkat(0 - 100, in_p + (_wk & 0), 0) in
       let _u2 = fx_unlinkat(0 - 100, out_p, 0) in
       let _u3 = fx_unlinkat(0 - 100, elf_p, 0) in
       let _ww = w_all(p1, ws + ((_u1 + _u2 + _u3) & 0), 64, scr) in
       let _cc = fx_close(p1 + (_ww & 0)) in
       fx_exit(0 + (_cc & 0))) :
      (let _cp1 = fx_close(rd32le(pfd, 4)) in
       let _sp = wr64le(pids, w * 8, pid) in
       st + ((_cp1 + _sp) & 0))));

// Reap workers step
effect(read, close, wait4, mmap)
fn reap_step(st:int, w:int) -> int =
  let jobs = rd64le(st, 0) in
  (w >= jobs) ? st :
  (let pfds = rd64le(st, 8) in
   let pids = rd64le(st, 16) in
   let tot = rd64le(st, 24) in
   let ws = rd64le(st, 32) in
   let scr = rd64le(st, 40) in
   let wst = rd64le(st, 48) in
   let fd = rd32le(pfds + w * 8, 0) in
   let _mz = mem_zero(ws, 64, scr) in
   let rf = iterate(read_all_step, 64, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd + (_mz & 0)), 16, ws), 24, 0), 32, 64)) in
   let got = rd64le(rf, 24) in
   let _cl = fx_close(fd + (got & 0)) in
   let _ww = wr32le(wst, 0, 0) in
   let _wt = fx_wait4(rd64le(pids, w * 8), wst + ((_cl + _ww) & 0), 0, 0) in
   let _a0 = wr64le(tot, 0, rd64le(tot, 0) + rd64le(ws, 0)) in
   let _a1 = wr64le(tot, 8, rd64le(tot, 8) + rd64le(ws, 8)) in
   let _a2 = wr64le(tot, 16, rd64le(tot, 16) + rd64le(ws, 16)) in
   let _a3 = wr64le(tot, 24, rd64le(tot, 24) + rd64le(ws, 24)) in
   let _a4 = wr64le(tot, 32, rd64le(tot, 32) + rd64le(ws, 32)) in
   let _a5 = wr64le(tot, 40, rd64le(tot, 40) + rd64le(ws, 40)) in
   let _a6 = wr64le(tot, 48, rd64le(tot, 48) + rd64le(ws, 48)) in
   let _a7 = wr64le(tot, 56, rd64le(tot, 56) + rd64le(ws, 56)) in
   st + ((_wt + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7) & 0));

effect(mmap, openat, read, write, close, fork, dup2, execve, exit_group, wait4, pipe2, unlinkat, getpid, clock_gettime)
fn main() -> int =
  let mem = fx_mmap(31457280) in
  (mem < 0) ? fx_exit(3) :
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
   let _cl0 = wr64le(cached_len_p, 0, 0 - 1) in
   let _dr = s_dot(def_root) in
   let _dm = s_manifest_def(def_man) in
   let _dt = s_tmp_def(def_tmp) in
   let ac = cli_argc() in
   let _ap0 = wr64le(ast, 0, 1) in
   let _ap1 = wr64le(ast, 8, ac) in
   let _ap2 = wr64le(ast, 16, scr) in
   let _ap3 = wr64le(ast, 24, def_root) in
   let _ap4 = wr64le(ast, 32, def_man) in
   let _ap5 = wr64le(ast, 40, def_tmp) in
   let _ap6 = wr64le(ast, 48, 0) in
   let _ap7 = wr64le(ast, 56, 0) in
   let _ap8 = wr64le(ast, 64, 8) in
   let af = iterate(parse_args_step, 32, ast + ((_cl0 + _dr + _dm + _dt + _ap0 + _ap1 + _ap2 + _ap3 + _ap4 + _ap5 + _ap6 + _ap7 + _ap8) & 0)) in
   let root = rd64le(af, 24) in
   let man_rel = rd64le(af, 32) in
   let tmp_dir = rd64le(af, 40) in
   let quick_mode = rd64le(af, 48) in
   let json_mode = rd64le(af, 56) in
   let jobs = rd64le(af, 64) in
   let jm = (ub(man_rel, 0) == 47) ?
     (let ml = bslice_cstr_len(man_rel, scr) in
      (ml >= 512) ? (0 - 1) : copy_bytes(man_rel, mpath, ml + 1, scr)) :
     join_path(mpath, 512, root, man_rel, scr) in
   (jm != 0) ? fx_exit(2) :
   (let jg = join_path(gen_dir, 512, root, s_gen_dir(scr + 48), scr) in
    let jb = join_path(g_builder, 512, gen_dir, s_builder(scr + 48), scr) in
    let jr = join_path(g_resolver, 512, gen_dir, s_resolver(scr + 48), scr) in
    let jp = join_path(g_projector, 512, gen_dir, s_projector(scr + 48), scr) in
    let je = join_path(g_emitter, 512, gen_dir, s_emitter(scr + 48), scr) in
    let jl = join_path(g_linker, 512, gen_dir, s_linker(scr + 48), scr) in
    let ja = join_path(atlas_p, 512, gen_dir, s_atlas(scr + 48), scr) in
    (jg != 0 || jb != 0 || jr != 0 || jp != 0 || je != 0 || jl != 0 || ja != 0) ? fx_exit(2) :
    (let mlen = read_file_into(mpath, manifest, 2097152, scr) in
     (mlen <= 0) ? (let _e = w_str(2, s_err_m(scr + 48), scr, wscr) in fx_exit(2 + (_e & 0))) :
     (let _ps0 = wr64le(pst, 0, 0) in
      let _ps1 = wr64le(pst, 8, mlen) in
      let _ps2 = wr64le(pst, 16, manifest) in
      let _ps3 = wr64le(pst, 24, rel_pool) in
      let _ps4 = wr64le(pst, 32, 0) in
      let _ps5 = wr64le(pst, 40, entries) in
      let _ps6 = wr64le(pst, 48, 0) in
      let _ps7 = wr64le(pst, 56, scr) in
      let _ps8 = wr64le(pst, 216, 0) in
      let pf = iterate(parse_manifest_step, 4500, pst + ((_ps0 + _ps1 + _ps2 + _ps3 + _ps4 + _ps5 + _ps6 + _ps7 + _ps8) & 0)) in
      let ecnt = rd64le(pf, 48) in
      (rd64le(pf, 216) != 0 || ecnt == 0) ? (let _e = w_str(2, s_err_p(scr + 48), scr, wscr) in fx_exit(2 + (_e & 0))) :
      (let alen = read_file_into(atlas_p, atlas, 65536, scr) in
       (alen <= 0) ? (let _e = w_str(2, s_err_a(scr + 48), scr, wscr) in fx_exit(2 + (_e & 0))) :
       (let _ab = wr64le(atlas_bytes_p, 0, alen) in
        let _ss0 = wr64le(sst, 0, ecnt) in
        let _ss1 = wr64le(sst, 8, entries) in
        let _ss2 = wr64le(sst, 16, sel) in
        let _ss3 = wr64le(sst, 24, 0) in
        let _ss4 = wr64le(sst, 32, 0) in
        let _ss5 = wr64le(sst, 40, 0) in
        let sf = (quick_mode != 0) ?
          iterate(sel_quick_step, ecnt, sst + ((_ab + _ss0 + _ss1 + _ss2 + _ss3 + _ss4 + _ss5) & 0)) :
          (let _sf = iterate(sel_full_step, ecnt, sst + ((_ab + _ss0 + _ss1 + _ss2 + _ss3 + _ss4 + _ss5) & 0)) in wr64le(_sf, 24, ecnt)) in
        let sel_n = rd64le(sf, 24) in
        let _ct0 = fx_clock_gettime(1, t0) in
        let _zt = mem_zero(tot, 64, scr) in
        let _sp0 = wr64le(sst, 0, jobs) in
        let _sp1 = wr64le(sst, 8, mem) in
        let _sp2 = wr64le(sst, 16, meta) in
        let _sp3 = wr64le(sst, 24, root) in
        let _sp4 = wr64le(sst, 32, tmp_dir) in
        let _sp5 = wr64le(sst, 40, sel_n) in
        let _sp6 = wr64le(sst, 48, pfds) in
        let _sp7 = wr64le(sst, 56, pids) in
        let _spn = iterate(spawn_step, jobs, sst + ((_ct0 + _zt + _sp0 + _sp1 + _sp2 + _sp3 + _sp4 + _sp5 + _sp6 + _sp7) & 0)) in
        let _rp0 = wr64le(sst, 0, jobs) in
        let _rp1 = wr64le(sst, 8, pfds) in
        let _rp2 = wr64le(sst, 16, pids) in
        let _rp3 = wr64le(sst, 24, tot) in
        let _rp4 = wr64le(sst, 32, ws) in
        let _rp5 = wr64le(sst, 40, scr) in
        let _rp6 = wr64le(sst, 48, wst) in
        let _rpn = iterate(reap_step, jobs, sst + ((_spn + _rp0 + _rp1 + _rp2 + _rp3 + _rp4 + _rp5 + _rp6) & 0)) in
        let _ct1 = fx_clock_gettime(1, t1 + (_rpn & 0)) in
        let elapsed_ms = (rd64le(t1, 0) - rd64le(t0, 0)) * 1000 + (rd64le(t1, 8) - rd64le(t0, 8)) / 1000000 + (_ct1 & 0) in
        let total_n = rd64le(tot, 0) in
        let pass_n = rd64le(tot, 8) in
        let fail_n = rd64le(tot, 16) in
        let bl_t = rd64le(tot, 24) in
        let bl_p = rd64le(tot, 32) in
        let r0_t = rd64le(tot, 40) in
        let r0_p = rd64le(tot, 48) in
        let z_ok = rd64le(tot, 56) in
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
           let _o21 = w_str(1, s_nl(scr + 48), scr, wscr) in
           0 + ((_o1 + _o2 + _o3 + _o4 + _o5 + _o6 + _o7 + _o8 + _o9 + _o10 + _o11 + _o12 + _o13 + _o14 + _o15 + _o16 + _o17 + _o18 + _o19 + _o20 + _o21) & 0)) in
        fx_exit(((fail_n == 0 && pass_n == total_n) ? 0 : 1) + (_out & 0))))))));
