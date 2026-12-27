// std/gmc_mcp.gs — MCP JSON-RPC 2.0 handlers, watchdog & symstore/cas tools.
/// GMC MCP protocol framing/dispatch: gmc tool eq doctor. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_tool_eq_doctor(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 9 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
gmc_b(st, o+3) == 100 && gmc_b(st, o+4) == 111 && gmc_b(st, o+5) == 99 &&
gmc_b(st, o+6) == 116 && gmc_b(st, o+7) == 111 && gmc_b(st, o+8) == 114) ? 1 : 0;
/// GMC MCP protocol framing/dispatch: gmc tool eq check. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_tool_eq_check(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 8 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
gmc_b(st, o+3) == 99 && gmc_b(st, o+4) == 104 && gmc_b(st, o+5) == 101 &&
gmc_b(st, o+6) == 99 && gmc_b(st, o+7) == 107) ? 1 : 0;
/// GMC MCP protocol framing/dispatch: gmc tool eq build. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_tool_eq_build(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 8 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
gmc_b(st, o+3) == 98 && gmc_b(st, o+4) == 117 && gmc_b(st, o+5) == 105 &&
gmc_b(st, o+6) == 108 && gmc_b(st, o+7) == 100) ? 1 : 0;
/// GMC MCP protocol framing/dispatch: gmc tool eq sym. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_tool_eq_sym(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 12 && gmc_b(st, o) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 &&
gmc_b(st, o+3) == 115 && gmc_b(st, o+4) == 121 && gmc_b(st, o+5) == 109 &&
gmc_b(st, o+6) == 95 && gmc_b(st, o+7) == 113 && gmc_b(st, o+8) == 117 &&
gmc_b(st, o+9) == 101 && gmc_b(st, o+10) == 114 && gmc_b(st, o+11) == 121) ? 1 : 0;
/// GMC MCP protocol framing/dispatch: gmc emit err params. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_err_params(st:int) -> int =
let s0 = gmc_emit_jsonrpc_pfx(st) in
let s1 = gmc_emit_id_or_null(s0) in
let s2 = gmc_o4(s1, 44, 34, 101, 114) in
let s3 = gmc_o4(s2, 114, 111, 114, 34) in
let s4 = gmc_o4(s3, 58, 123, 34, 99) in
let s5 = gmc_o4(s4, 111, 100, 101, 34) in
let s6 = gmc_o4(s5, 58, 45, 51, 50) in
let s7 = gmc_o4(s6, 54, 48, 50, 44) in
let s8 = gmc_o4(s7, 34, 109, 101, 115) in
let s9 = gmc_o4(s8, 115, 97, 103, 101) in
let s10 = gmc_o4(s9, 34, 58, 34, 73) in
let s11 = gmc_o4(s10, 110, 118, 97, 108) in
let s12 = gmc_o4(s11, 105, 100, 32, 112) in
let s13 = gmc_o4(s12, 97, 114, 97, 109) in
let s14 = gmc_o4(s13, 115, 34, 125, 125) in gmc_oc(s14, 10);
/// GMC MCP protocol framing/dispatch: gmc emit tool ok pfx. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_tool_ok_pfx(st:int) -> int =
let s0 = gmc_emit_res_pfx(st) in
let s1 = gmc_o4(s0, 123, 34, 99, 111) in
let s2 = gmc_o4(s1, 110, 116, 101, 110) in
let s3 = gmc_o4(s2, 116, 34, 58, 91) in
let s4 = gmc_o4(s3, 123, 34, 116, 121) in
let s5 = gmc_o4(s4, 112, 101, 34, 58) in
let s6 = gmc_o4(s5, 34, 116, 101, 120) in
let s7 = gmc_o4(s6, 116, 34, 44, 34) in
let s8 = gmc_o4(s7, 116, 101, 120, 116) in
gmc_o3(s8, 34, 58, 34);
/// GMC MCP protocol framing/dispatch: gmc emit tool ok sfx. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_tool_ok_sfx(st:int) -> int =
let s1 = gmc_o4(st, 34, 125, 93, 125) in
gmc_o2(s1, 125, 10);
/// GMC MCP protocol framing/dispatch: gmc put driver path. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_driver_path(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off + 0, 47) in
let p1 = gmc_wr_b(p0, off + 1, 117) in
let p2 = gmc_wr_b(p1, off + 2, 115) in
let p3 = gmc_wr_b(p2, off + 3, 114) in
let p4 = gmc_wr_b(p3, off + 4, 47) in
let p5 = gmc_wr_b(p4, off + 5, 108) in
let p6 = gmc_wr_b(p5, off + 6, 111) in
let p7 = gmc_wr_b(p6, off + 7, 99) in
let p8 = gmc_wr_b(p7, off + 8, 97) in
let p9 = gmc_wr_b(p8, off + 9, 108) in
let p10 = gmc_wr_b(p9, off + 10, 47) in
let p11 = gmc_wr_b(p10, off + 11, 98) in
let p12 = gmc_wr_b(p11, off + 12, 105) in
let p13 = gmc_wr_b(p12, off + 13, 110) in
let p14 = gmc_wr_b(p13, off + 14, 47) in
let p15 = gmc_wr_b(p14, off + 15, 103) in
let p16 = gmc_wr_b(p15, off + 16, 115) in
let p17 = gmc_wr_b(p16, off + 17, 45) in
let p18 = gmc_wr_b(p17, off + 18, 115) in
let p19 = gmc_wr_b(p18, off + 19, 101) in
let p20 = gmc_wr_b(p19, off + 20, 101) in
let p21 = gmc_wr_b(p20, off + 21, 100) in
gmc_wr_b(p21, off + 22, 0);
/// GMC MCP protocol framing/dispatch: gmc emit esc byte. params: (st:int, b:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(read) fn gmc_fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Perform fx write (effect: write).
effect(write) fn gmc_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Perform fx openat (effect: openat).
effect(openat) fn gmc_fx_openat(dirfd:int, p:int, flags:int, mode:int) -> int = sys_openat(dirfd, p, flags, mode);
/// Perform fx unlinkat (effect: unlinkat).
effect(unlinkat) fn gmc_fx_unlinkat(dirfd:int, p:int, flags:int) -> int = sys_unlinkat(dirfd, p, flags);
/// Perform fx close (effect: close).
effect(close) fn gmc_fx_close(fd:int) -> int = sys_close(fd);
/// Perform fx dup2 (effect: dup2).
effect(dup2) fn gmc_fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
/// Perform fx fork (effect: fork).
effect(fork) fn gmc_fx_fork() -> int = sys_fork();
/// Perform fx execve (effect: execve).
effect(execve) fn gmc_fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
/// Perform fx exit (effect: exit_group).
effect(exit_group) fn gmc_fx_exit(c:int) -> int = sys_exit(c);
/// Perform fx wait4 (effect: wait4).
effect(wait4) fn gmc_fx_wait4(pid:int, st:int, opt:int, ru:int) -> int = sys_wait4(pid, st, opt, ru);
/// Perform fx pipe2 (effect: pipe2).
effect(pipe2) fn gmc_fx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
/// Perform fx kill (effect: kill).
effect(kill) fn gmc_fx_kill(pid:int, sig:int) -> int = sys_kill(pid, sig);
/// Perform fx nanosleep (effect: nanosleep, time).
effect(nanosleep, time) fn gmc_fx_nanosleep(req:int, rem:int) -> int = sys_nanosleep(req, rem);
/// [gmc mcp] gmc emit esc byte. Params: (st, b). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_esc_byte(st:int, b:int) -> int =
b == 34 ? gmc_o2(st, 92, 34) :
b == 92 ? gmc_o2(st, 92, 92) :
b == 10 ? gmc_o2(st, 92, 110) :
b == 13 ? gmc_o2(st, 92, 114) :
b == 9  ? gmc_o2(st, 92, 116) :
b < 32  ? gmc_oc(st, 32) :
gmc_oc(st, b);
/// GMC MCP protocol framing/dispatch: gmc emit cap step. params: (st:int, i:int, cap_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_cap_step(st:int, i:int, cap_len:int) -> int =
i >= cap_len ? st :
let b = gmc_ub(st, 141024 + i) in
gmc_emit_esc_byte(st, b);
/// GMC MCP protocol framing/dispatch: gmc cap drain step. params: (acc:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(read, mmap)
/// [gmc mcp] gmc cap drain step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_cap_drain_step(acc:int, i:int, st:int) -> int =
let eof = gmc_get(st, 16) in
eof != 0 ? acc :
acc >= 4096 ? (let u = gmc_set(st, 16, 1) in acc + (u & 0)) :
let fd = gmc_get(st, 17) in
let r = sys_read(fd, st + 141024 + acc, 4096 - acc) in
r <= 0 ? (let u = gmc_set(st, 16, 1) in acc + (u & 0)) :
acc + r;
/// GMC MCP protocol framing/dispatch: gmc watch step. params: (st:int, i:int, unused:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(wait4, kill, nanosleep, time, mmap)
/// [gmc mcp] gmc watch step. Params: (st, i, unused). Returns: int (negative/non-zero signals contract error).
fn gmc_watch_step(st:int, i:int, unused:int) -> int =
let done = gmc_get(st, 25) in
done != 0 ? st :
let pid = gmc_get(st, 24) in
let w = gmc_fx_wait4(pid, st + 140656, 1, 0) in
(w == pid || w < 0) ? gmc_set(st, 25, 1) :
let mx = gmc_get(st, 26) in
i + 1 >= mx ?
(let k = gmc_fx_kill(pid, 9) in
let w2 = gmc_fx_wait4(pid, st + 140656 + (k & 0), 0, 0) in
let s1 = gmc_set(st + (w2 & 0), 25, 2) in
gmc_set(s1, 23, 1)) :
(let t0 = gmc_wr64(st, 140672, 0) in
let t1 = gmc_wr64(t0, 140680, 10000000) in
let sl = gmc_fx_nanosleep(t1 + 140672, 0) in
t1 + (sl & 0));
/// GMC MCP protocol framing/dispatch: gmc capture driver3. params: (st:int, flag_ptr:int, a1:int, a2:int, timeout_ms:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(pipe2, fork, dup2, close, execve, exit_group, read, wait4, kill, nanosleep, time, mmap, fs_rw)
/// [gmc mcp] gmc capture driver3. Params: (st, flag_ptr, a1, a2, timeout_ms). Returns: int (negative/non-zero signals contract error).
fn gmc_capture_driver3(st:int, flag_ptr:int, a1:int, a2:int, timeout_ms:int) -> int =
let d = gmc_put_driver_path(st, 140000) in
let av0 = gmc_wr64(d, 140512, st + 140000) in
let av1 = gmc_wr64(av0, 140520, flag_ptr) in
let av2 = gmc_wr64(av1, 140528, a1) in
let av3 = gmc_wr64(av2, 140536, a2) in
let av4 = gmc_wr64(av3, 140544, 0) in
let ep0 = gmc_wr64(av4, 140608, 0) in
let p_rc = gmc_fx_pipe2(ep0 + 140640, 0) in
p_rc != 0 ? (let s1 = gmc_set(ep0, 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 125)) :
let r_fd = gmc_rd32(ep0, 140640) & 4294967295 in
let w_fd = gmc_rd32(ep0, 140644) & 4294967295 in
let pid = gmc_fx_fork() in
pid < 0 ?
(let c1 = sys_close(r_fd) in
let c2 = sys_close(w_fd + (c1 & 0)) in
let s1 = gmc_set(ep0 + (c2 & 0), 15, 0) in
let s2 = gmc_set(s1, 23, 0) in
gmc_set(s2, 18, 126)) :
pid == 0 ?
(let d1 = gmc_fx_dup2(w_fd, 1) in
let d2 = gmc_fx_dup2(w_fd, 2) in
let c1 = sys_close(r_fd) in
let c2 = sys_close(w_fd) in
let ex = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608 + ((d1 + d2 + c1 + c2) & 0)) in
gmc_fx_exit(127 + (ex & 0))) :
(let cw = sys_close(w_fd) in
let ticks = timeout_ms <= 0 ? 500 : (timeout_ms / 10) in
let s0 = gmc_set(ep0 + (cw & 0), 23, 0) in
let s1 = gmc_set(s0, 24, pid) in
let s2 = gmc_set(s1, 25, 0) in
let s3 = gmc_set(s2, 26, ticks < 1 ? 1 : ticks) in
let s4 = iterate(gmc_watch_step, 500, s3, 0) in
let s5 = gmc_set(s4, 16, gmc_get(s4, 23)) in
let s6 = gmc_set(s5, 17, r_fd) in
let clen = iterate(gmc_cap_drain_step, 32, 0, s6) in
let cr = sys_close(r_fd) in
let to = gmc_get(s6 + (cr & 0), 23) in
let ws = gmc_rd32(s6, 140656) in
let code = to == 1 ? 124 : ((ws & 127) == 0 ? ((ws >> 8) & 255) : (128 + (ws & 127))) in
let s7 = gmc_set(s6, 15, clen) in
gmc_set(s7, 18, code));
/// GMC MCP protocol framing/dispatch: gmc put repo path. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_repo_path(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 47) in let p1 = gmc_wr_b(p0, off+1, 115) in
let p2 = gmc_wr_b(p1, off+2, 114) in let p3 = gmc_wr_b(p2, off+3, 118) in
let p4 = gmc_wr_b(p3, off+4, 47) in let p5 = gmc_wr_b(p4, off+5, 112) in
let p6 = gmc_wr_b(p5, off+6, 114) in let p7 = gmc_wr_b(p6, off+7, 111) in
let p8 = gmc_wr_b(p7, off+8, 106) in let p9 = gmc_wr_b(p8, off+9, 101) in
let p10 = gmc_wr_b(p9, off+10, 99) in let p11 = gmc_wr_b(p10, off+11, 116) in
let p12 = gmc_wr_b(p11, off+12, 115) in let p13 = gmc_wr_b(p12, off+13, 47) in
let p14 = gmc_wr_b(p13, off+14, 103) in let p15 = gmc_wr_b(p14, off+15, 115) in
let p16 = gmc_wr_b(p15, off+16, 45) in let p17 = gmc_wr_b(p16, off+17, 99) in
let p18 = gmc_wr_b(p17, off+18, 111) in let p19 = gmc_wr_b(p18, off+19, 100) in
let p20 = gmc_wr_b(p19, off+20, 101) in gmc_wr_b(p20, off+21, 0);
/// GMC MCP protocol framing/dispatch: gmc put seed path. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_seed_path(st:int, off:int) -> int =
let p0 = gmc_put_repo_path(st, off) in
let p1 = gmc_wr_b(p0, off+21, 47) in let p2 = gmc_wr_b(p1, off+22, 98) in
let p3 = gmc_wr_b(p2, off+23, 111) in let p4 = gmc_wr_b(p3, off+24, 111) in
let p5 = gmc_wr_b(p4, off+25, 116) in let p6 = gmc_wr_b(p5, off+26, 115) in
let p7 = gmc_wr_b(p6, off+27, 116) in let p8 = gmc_wr_b(p7, off+28, 114) in
let p9 = gmc_wr_b(p8, off+29, 97) in let p10 = gmc_wr_b(p9, off+30, 112) in
let p11 = gmc_wr_b(p10, off+31, 47) in let p12 = gmc_wr_b(p11, off+32, 103) in
let p13 = gmc_wr_b(p12, off+33, 115) in let p14 = gmc_wr_b(p13, off+34, 45) in
let p15 = gmc_wr_b(p14, off+35, 115) in let p16 = gmc_wr_b(p15, off+36, 101) in
let p17 = gmc_wr_b(p16, off+37, 101) in let p18 = gmc_wr_b(p17, off+38, 100) in
let p19 = gmc_wr_b(p18, off+39, 46) in let p20 = gmc_wr_b(p19, off+40, 120) in
let p21 = gmc_wr_b(p20, off+41, 56) in let p22 = gmc_wr_b(p21, off+42, 54) in
let p23 = gmc_wr_b(p22, off+43, 95) in let p24 = gmc_wr_b(p23, off+44, 54) in
let p25 = gmc_wr_b(p24, off+45, 52) in let p26 = gmc_wr_b(p25, off+46, 46) in
let p27 = gmc_wr_b(p26, off+47, 101) in let p28 = gmc_wr_b(p27, off+48, 108) in
let p29 = gmc_wr_b(p28, off+49, 102) in gmc_wr_b(p29, off+50, 0);
/// GMC MCP protocol framing/dispatch: gmc put io contract path. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_io_contract_path(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 115) in let p1 = gmc_wr_b(p0, off+1, 116) in
let p2 = gmc_wr_b(p1, off+2, 100) in let p3 = gmc_wr_b(p2, off+3, 47) in
let p4 = gmc_wr_b(p3, off+4, 105) in let p5 = gmc_wr_b(p4, off+5, 111) in
let p6 = gmc_wr_b(p5, off+6, 95) in let p7 = gmc_wr_b(p6, off+7, 99) in
let p8 = gmc_wr_b(p7, off+8, 111) in let p9 = gmc_wr_b(p8, off+9, 110) in
let p10 = gmc_wr_b(p9, off+10, 116) in let p11 = gmc_wr_b(p10, off+11, 114) in
let p12 = gmc_wr_b(p11, off+12, 97) in let p13 = gmc_wr_b(p12, off+13, 99) in
let p14 = gmc_wr_b(p13, off+14, 116) in let p15 = gmc_wr_b(p14, off+15, 46) in
let p16 = gmc_wr_b(p15, off+16, 103) in let p17 = gmc_wr_b(p16, off+17, 115) in
gmc_wr_b(p17, off+18, 0);
/// GMC MCP protocol framing/dispatch: gmc put sym name. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_sym_name(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 105) in let p1 = gmc_wr_b(p0, off+1, 111) in
let p2 = gmc_wr_b(p1, off+2, 95) in let p3 = gmc_wr_b(p2, off+3, 118) in
let p4 = gmc_wr_b(p3, off+4, 97) in let p5 = gmc_wr_b(p4, off+5, 108) in
let p6 = gmc_wr_b(p5, off+6, 105) in let p7 = gmc_wr_b(p6, off+7, 100) in
let p8 = gmc_wr_b(p7, off+8, 95) in let p9 = gmc_wr_b(p8, off+9, 102) in
let p10 = gmc_wr_b(p9, off+10, 100) in gmc_wr_b(p10, off+11, 0);
/// GMC MCP protocol framing/dispatch: gmc put tmp out elf. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_tmp_out_elf(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 47) in let p1 = gmc_wr_b(p0, off+1, 116) in
let p2 = gmc_wr_b(p1, off+2, 109) in let p3 = gmc_wr_b(p2, off+3, 112) in
let p4 = gmc_wr_b(p3, off+4, 47) in let p5 = gmc_wr_b(p4, off+5, 103) in
let p6 = gmc_wr_b(p5, off+6, 115) in let p7 = gmc_wr_b(p6, off+7, 95) in
let p8 = gmc_wr_b(p7, off+8, 109) in let p9 = gmc_wr_b(p8, off+9, 99) in
let p10 = gmc_wr_b(p9, off+10, 112) in let p11 = gmc_wr_b(p10, off+11, 95) in
let p12 = gmc_wr_b(p11, off+12, 98) in let p13 = gmc_wr_b(p12, off+13, 117) in
let p14 = gmc_wr_b(p13, off+14, 105) in let p15 = gmc_wr_b(p14, off+15, 108) in
let p16 = gmc_wr_b(p15, off+16, 100) in let p17 = gmc_wr_b(p16, off+17, 46) in
let p18 = gmc_wr_b(p17, off+18, 101) in let p19 = gmc_wr_b(p18, off+19, 108) in
let p20 = gmc_wr_b(p19, off+20, 102) in gmc_wr_b(p20, off+21, 0);
/// GMC MCP protocol framing/dispatch: gmc exec driver3. params: (st:int, flag_ptr:int, a1:int, a2:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(execve, exit_group, time, fs_ro, fs_rw, mem)
/// [gmc mcp] gmc exec driver3. Params: (st, flag_ptr, a1, a2). Returns: int (negative/non-zero signals contract error).
fn gmc_exec_driver3(st:int, flag_ptr:int, a1:int, a2:int) -> int =
let d = gmc_put_driver_path(st, 140000) in
let av0 = gmc_wr64(d, 140512, st + 140000) in
let av1 = gmc_wr64(av0, 140520, flag_ptr) in
let av2 = gmc_wr64(av1, 140528, a1) in
let av3 = gmc_wr64(av2, 140536, a2) in
let av4 = gmc_wr64(av3, 140544, 0) in
let ep0 = gmc_wr64(av4, 140608, 0) in
let rc = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608) in
gmc_fx_exit(rc < 0 ? 127 : 0);
/// GMC MCP protocol framing/dispatch: gmc exec direct. params: (st:int, bin_ptr:int, a1:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(execve, exit_group, time, fs_ro, fs_rw, mem)
/// [gmc mcp] gmc exec direct. Params: (st, bin_ptr, a1). Returns: int (negative/non-zero signals contract error).
fn gmc_exec_direct(st:int, bin_ptr:int, a1:int) -> int =
let av0 = gmc_wr64(st, 140512, bin_ptr) in
let av1 = gmc_wr64(av0, 140520, a1) in
let av2 = gmc_wr64(av1, 140528, 0) in
let ep0 = gmc_wr64(av2, 140608, 0) in
let rc = gmc_fx_execve(bin_ptr, ep0 + 140512, ep0 + 140608) in
gmc_fx_exit(rc < 0 ? 127 : 0);
/// GMC MCP protocol framing/dispatch: gmc put flag check. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_flag_check(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off, 45) in let p1 = gmc_wr_b(p0, off+1, 45) in
let p2 = gmc_wr_b(p1, off+2, 99) in let p3 = gmc_wr_b(p2, off+3, 104) in
let p4 = gmc_wr_b(p3, off+4, 101) in let p5 = gmc_wr_b(p4, off+5, 99) in
let p6 = gmc_wr_b(p5, off+6, 107) in let p7 = gmc_wr_b(p6, off+7, 45) in
let p8 = gmc_wr_b(p7, off+8, 101) in let p9 = gmc_wr_b(p8, off+9, 108) in
let p10 = gmc_wr_b(p9, off+10, 102) in let p11 = gmc_wr_b(p10, off+11, 54) in
let p12 = gmc_wr_b(p11, off+12, 52) in gmc_wr_b(p12, off+13, 0);
/// GMC MCP protocol framing/dispatch: gmc put flag query. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_flag_query(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off, 113) in let p1 = gmc_wr_b(p0, off+1, 117) in
let p2 = gmc_wr_b(p1, off+2, 101) in let p3 = gmc_wr_b(p2, off+3, 114) in
let p4 = gmc_wr_b(p3, off+4, 121) in gmc_wr_b(p4, off+5, 0);
/// GMC MCP protocol framing/dispatch: gmc put flag build. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_flag_build(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off, 45) in let p1 = gmc_wr_b(p0, off+1, 45) in
let p2 = gmc_wr_b(p1, off+2, 100) in let p3 = gmc_wr_b(p2, off+3, 101) in
let p4 = gmc_wr_b(p3, off+4, 116) in let p5 = gmc_wr_b(p4, off+5, 45) in
let p6 = gmc_wr_b(p5, off+6, 99) in let p7 = gmc_wr_b(p6, off+7, 111) in
let p8 = gmc_wr_b(p7, off+8, 109) in let p9 = gmc_wr_b(p8, off+9, 112) in
let p10 = gmc_wr_b(p9, off+10, 105) in let p11 = gmc_wr_b(p10, off+11, 108) in
let p12 = gmc_wr_b(p11, off+12, 101) in gmc_wr_b(p12, off+13, 0);
/// GMC MCP protocol framing/dispatch: gmc put flag doctor. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_flag_doctor(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off, 45) in let p1 = gmc_wr_b(p0, off+1, 45) in
let p2 = gmc_wr_b(p1, off+2, 100) in let p3 = gmc_wr_b(p2, off+3, 111) in
let p4 = gmc_wr_b(p3, off+4, 99) in let p5 = gmc_wr_b(p4, off+5, 116) in
let p6 = gmc_wr_b(p5, off+6, 111) in let p7 = gmc_wr_b(p6, off+7, 114) in
gmc_wr_b(p7, off+8, 0);
/// GMC MCP protocol framing/dispatch: gmc copy qstr step. params: (acc:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_copy_qstr_step(acc:int, i:int, st:int) -> int =
acc < 0 ? acc :
let src = gmc_get(st, 11) in
let dst = gmc_get(st, 27) in
let ch = gmc_b(st, src + i) in
(ch == 34 || ch == 0 || i >= 191) ?
(let u = gmc_wr_b(st, dst + i, 0) in (0 - 1 - i) + (u & 0)) :
(let u = gmc_wr_b(st, dst + i, ch) in i + 1 + (u & 0));
/// GMC MCP protocol framing/dispatch: gmc match path key. params: (st:int, p:int, endp:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_match_path_key(st:int, p:int, endp:int) -> int =
p + 7 > endp ? 0 :
(gmc_b(st, p) == 34 && gmc_b(st, p+1) == 112 && gmc_b(st, p+2) == 97 &&
gmc_b(st, p+3) == 116 && gmc_b(st, p+4) == 104 && gmc_b(st, p+5) == 34 &&
gmc_b(st, p+6) == 58) ?
(let q = (p + 7 < endp && gmc_b(st, p+7) == 32) ? (p + 8) : (p + 7) in
(q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) : 0;
/// GMC MCP protocol framing/dispatch: gmc match symbol key. params: (st:int, p:int, endp:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_match_symbol_key(st:int, p:int, endp:int) -> int =
p + 9 > endp ? 0 :
(gmc_b(st, p) == 34 && gmc_b(st, p+1) == 115 && gmc_b(st, p+2) == 121 &&
gmc_b(st, p+3) == 109 && gmc_b(st, p+4) == 98 && gmc_b(st, p+5) == 111 &&
gmc_b(st, p+6) == 108 && gmc_b(st, p+7) == 34 && gmc_b(st, p+8) == 58) ?
(let q = (p + 9 < endp && gmc_b(st, p+9) == 32) ? (p + 10) : (p + 9) in
(q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) : 0;
/// GMC MCP protocol framing/dispatch: gmc match out key. params: (st:int, p:int, endp:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_match_out_key(st:int, p:int, endp:int) -> int =
p + 6 > endp ? 0 :
(gmc_b(st, p) == 34 && gmc_b(st, p+1) == 111 && gmc_b(st, p+2) == 117 &&
gmc_b(st, p+3) == 116 && gmc_b(st, p+4) == 34 && gmc_b(st, p+5) == 58) ?
(let q = (p + 6 < endp && gmc_b(st, p+6) == 32) ? (p + 7) : (p + 6) in
(q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) : 0;
/// GMC MCP protocol framing/dispatch: gmc find path step. params: (found:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_find_path_step(found:int, i:int, st:int) -> int =
found != 0 ? found :
let loff = gmc_get(st, 3) in let llen = gmc_get(st, 4) in
let v = gmc_match_path_key(st, loff + i, loff + llen) in
v == 0 ? 0 :
let s0 = gmc_set(st, 11, v) in
let s1 = gmc_set(s0, 27, 145120) in
let c = iterate(gmc_copy_qstr_step, 192, 0, s1) in
1 + (c & 0);
/// GMC MCP protocol framing/dispatch: gmc find symbol step. params: (found:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_find_symbol_step(found:int, i:int, st:int) -> int =
found != 0 ? found :
let loff = gmc_get(st, 3) in let llen = gmc_get(st, 4) in
let v = gmc_match_symbol_key(st, loff + i, loff + llen) in
v == 0 ? 0 :
let s0 = gmc_set(st, 11, v) in
let s1 = gmc_set(s0, 27, 145376) in
let c = iterate(gmc_copy_qstr_step, 192, 0, s1) in
1 + (c & 0);
/// GMC MCP protocol framing/dispatch: gmc find out step. params: (found:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_find_out_step(found:int, i:int, st:int) -> int =
found != 0 ? found :
let loff = gmc_get(st, 3) in let llen = gmc_get(st, 4) in
let v = gmc_match_out_key(st, loff + i, loff + llen) in
v == 0 ? 0 :
let s0 = gmc_set(st, 11, v) in
let s1 = gmc_set(s0, 27, 145632) in
let c = iterate(gmc_copy_qstr_step, 192, 0, s1) in
1 + (c & 0);
/// GMC MCP protocol framing/dispatch: gmc put cas dir. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_cas_dir(st:int, off:int) -> int =
let p0 = gmc_put_repo_path(st, off) in
let p1 = gmc_wr_b(p0, off+21, 47) in let p2 = gmc_wr_b(p1, off+22, 46) in
let p3 = gmc_wr_b(p2, off+23, 103) in let p4 = gmc_wr_b(p3, off+24, 115) in
let p5 = gmc_wr_b(p4, off+25, 45) in let p6 = gmc_wr_b(p5, off+26, 99) in
let p7 = gmc_wr_b(p6, off+27, 97) in let p8 = gmc_wr_b(p7, off+28, 99) in
let p9 = gmc_wr_b(p8, off+29, 104) in let p10 = gmc_wr_b(p9, off+30, 101) in
let p11 = gmc_wr_b(p10, off+31, 47) in let p12 = gmc_wr_b(p11, off+32, 99) in
let p13 = gmc_wr_b(p12, off+33, 97) in let p14 = gmc_wr_b(p13, off+34, 115) in
gmc_wr_b(p14, off+35, 47);
/// GMC MCP protocol framing/dispatch: gmc put symstore path. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_symstore_path(st:int, off:int) -> int =
let p0 = gmc_put_cas_dir(st, off) in
let p1 = gmc_wr_b(p0, off+36, 103) in let p2 = gmc_wr_b(p1, off+37, 115) in
let p3 = gmc_wr_b(p2, off+38, 95) in let p4 = gmc_wr_b(p3, off+39, 115) in
let p5 = gmc_wr_b(p4, off+40, 121) in let p6 = gmc_wr_b(p5, off+41, 109) in
let p7 = gmc_wr_b(p6, off+42, 115) in let p8 = gmc_wr_b(p7, off+43, 116) in
let p9 = gmc_wr_b(p8, off+44, 111) in let p10 = gmc_wr_b(p9, off+45, 114) in
let p11 = gmc_wr_b(p10, off+46, 101) in let p12 = gmc_wr_b(p11, off+47, 95) in
let p13 = gmc_wr_b(p12, off+48, 111) in let p14 = gmc_wr_b(p13, off+49, 99) in
let p15 = gmc_wr_b(p14, off+50, 99) in let p16 = gmc_wr_b(p15, off+51, 46) in
let p17 = gmc_wr_b(p16, off+52, 101) in let p18 = gmc_wr_b(p17, off+53, 108) in
let p19 = gmc_wr_b(p18, off+54, 102) in gmc_wr_b(p19, off+55, 0);
/// GMC MCP protocol framing/dispatch: gmc copy cstr step. params: (acc:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_copy_cstr_step(acc:int, i:int, st:int) -> int =
acc < 0 ? acc :
let src = gmc_get(st, 11) in
let dst = gmc_get(st, 27) in
let ch = gmc_ub(src, i) in
(ch == 0 || i >= 127) ? (let u = gmc_wr_b(st, dst + i, 0) in (0 - 1 - i) + (u & 0)) :
(let u = gmc_wr_b(st, dst + i, ch) in i + 1 + (u & 0));
/// GMC MCP protocol framing/dispatch: gmc tool eq release. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_tool_eq_release(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 14 && gmc_b(st, o+0) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 && gmc_b(st, o+3) == 115 && gmc_b(st, o+4) == 121 && gmc_b(st, o+5) == 109 && gmc_b(st, o+6) == 95 && gmc_b(st, o+7) == 114 && gmc_b(st, o+8) == 101 && gmc_b(st, o+9) == 108 && gmc_b(st, o+10) == 101 && gmc_b(st, o+11) == 97 && gmc_b(st, o+12) == 115 && gmc_b(st, o+13) == 101) ? 1 : 0;
/// GMC MCP protocol framing/dispatch: gmc tool eq land. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_tool_eq_land(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 11 && gmc_b(st, o+0) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 && gmc_b(st, o+3) == 115 && gmc_b(st, o+4) == 121 && gmc_b(st, o+5) == 109 && gmc_b(st, o+6) == 95 && gmc_b(st, o+7) == 108 && gmc_b(st, o+8) == 97 && gmc_b(st, o+9) == 110 && gmc_b(st, o+10) == 100) ? 1 : 0;
/// GMC MCP protocol framing/dispatch: gmc put sub release. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_sub_release(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 114) in
let p1 = gmc_wr_b(p0, off+1, 101) in
let p2 = gmc_wr_b(p1, off+2, 108) in
let p3 = gmc_wr_b(p2, off+3, 101) in
let p4 = gmc_wr_b(p3, off+4, 97) in
let p5 = gmc_wr_b(p4, off+5, 115) in
let p6 = gmc_wr_b(p5, off+6, 101) in
gmc_wr_b(p6, off+7, 0);
/// GMC MCP protocol framing/dispatch: gmc put sub land. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_sub_land(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 108) in
let p1 = gmc_wr_b(p0, off+1, 97) in
let p2 = gmc_wr_b(p1, off+2, 110) in
let p3 = gmc_wr_b(p2, off+3, 100) in
gmc_wr_b(p3, off+4, 0);
/// GMC MCP protocol framing/dispatch: gmc tool eq lease. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_tool_eq_lease(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 12 && gmc_b(st, o+0) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 && gmc_b(st, o+3) == 115 && gmc_b(st, o+4) == 121 && gmc_b(st, o+5) == 109 && gmc_b(st, o+6) == 95 && gmc_b(st, o+7) == 108 && gmc_b(st, o+8) == 101 && gmc_b(st, o+9) == 97 && gmc_b(st, o+10) == 115 && gmc_b(st, o+11) == 101) ? 1 : 0;
/// GMC MCP protocol framing/dispatch: gmc tool eq commit. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_tool_eq_commit(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 13 && gmc_b(st, o+0) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 && gmc_b(st, o+3) == 115 && gmc_b(st, o+4) == 121 && gmc_b(st, o+5) == 109 && gmc_b(st, o+6) == 95 && gmc_b(st, o+7) == 99 && gmc_b(st, o+8) == 111 && gmc_b(st, o+9) == 109 && gmc_b(st, o+10) == 109 && gmc_b(st, o+11) == 105 && gmc_b(st, o+12) == 116) ? 1 : 0;
/// GMC MCP protocol framing/dispatch: gmc tool eq cas get. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_tool_eq_cas_get(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 10 && gmc_b(st, o+0) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 && gmc_b(st, o+3) == 99 && gmc_b(st, o+4) == 97 && gmc_b(st, o+5) == 115 && gmc_b(st, o+6) == 95 && gmc_b(st, o+7) == 103 && gmc_b(st, o+8) == 101 && gmc_b(st, o+9) == 116) ? 1 : 0;
/// GMC MCP protocol framing/dispatch: gmc tool eq test. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_tool_eq_test(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 7 && gmc_b(st, o+0) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 && gmc_b(st, o+3) == 116 && gmc_b(st, o+4) == 101 && gmc_b(st, o+5) == 115 && gmc_b(st, o+6) == 116) ? 1 : 0;
/// GMC MCP protocol framing/dispatch: gmc put sub lease. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_sub_lease(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 108) in
let p1 = gmc_wr_b(p0, off+1, 101) in
let p2 = gmc_wr_b(p1, off+2, 97) in
let p3 = gmc_wr_b(p2, off+3, 115) in
let p4 = gmc_wr_b(p3, off+4, 101) in
gmc_wr_b(p4, off+5, 0);
/// GMC MCP protocol framing/dispatch: gmc put sub commit. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_sub_commit(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 99) in
let p1 = gmc_wr_b(p0, off+1, 111) in
let p2 = gmc_wr_b(p1, off+2, 109) in
let p3 = gmc_wr_b(p2, off+3, 109) in
let p4 = gmc_wr_b(p3, off+4, 105) in
let p5 = gmc_wr_b(p4, off+5, 116) in
gmc_wr_b(p5, off+6, 0);
/// GMC MCP protocol framing/dispatch: gmc put flag base. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_flag_base(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 45) in
let p1 = gmc_wr_b(p0, off+1, 45) in
let p2 = gmc_wr_b(p1, off+2, 98) in
let p3 = gmc_wr_b(p2, off+3, 97) in
let p4 = gmc_wr_b(p3, off+4, 115) in
let p5 = gmc_wr_b(p4, off+5, 101) in
gmc_wr_b(p5, off+6, 0);
/// GMC MCP protocol framing/dispatch: gmc put base none. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_base_none(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 78) in
let p1 = gmc_wr_b(p0, off+1, 79) in
let p2 = gmc_wr_b(p1, off+2, 78) in
let p3 = gmc_wr_b(p2, off+3, 69) in
gmc_wr_b(p3, off+4, 0);
/// GMC MCP protocol framing/dispatch: gmc match store key. params: (st:int, p:int, endp:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_match_store_key(st:int, p:int, endp:int) -> int =
(p + 8 < endp && gmc_b(st, p+0) == 34 && gmc_b(st, p+1) == 115 && gmc_b(st, p+2) == 116 && gmc_b(st, p+3) == 111 && gmc_b(st, p+4) == 114 && gmc_b(st, p+5) == 101 && gmc_b(st, p+6) == 34 && gmc_b(st, p+7) == 58) ? (p + 9) : 0;
/// GMC MCP protocol framing/dispatch: gmc match base key. params: (st:int, p:int, endp:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_match_base_key(st:int, p:int, endp:int) -> int =
(p + 7 < endp && gmc_b(st, p+0) == 34 && gmc_b(st, p+1) == 98 && gmc_b(st, p+2) == 97 && gmc_b(st, p+3) == 115 && gmc_b(st, p+4) == 101 && gmc_b(st, p+5) == 34 && gmc_b(st, p+6) == 58) ? (p + 8) : 0;
/// GMC MCP protocol framing/dispatch: gmc match obj key. params: (st:int, p:int, endp:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_match_obj_key(st:int, p:int, endp:int) -> int =
(p + 6 < endp && gmc_b(st, p+0) == 34 && gmc_b(st, p+1) == 111 && gmc_b(st, p+2) == 98 && gmc_b(st, p+3) == 106 && gmc_b(st, p+4) == 34 && gmc_b(st, p+5) == 58) ? (p + 7) : 0;
/// GMC MCP protocol framing/dispatch: gmc find store step. params: (found:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_find_store_step(found:int, i:int, st:int) -> int =
found != 0 ? found :
let loff = gmc_get(st, 3) in let llen = gmc_get(st, 4) in
let v = gmc_match_store_key(st, loff + i, loff + llen) in
v == 0 ? 0 :
let s0 = gmc_set(st, 11, v) in let s1 = gmc_set(s0, 27, 146800) in
let c = iterate(gmc_copy_qstr_step, 192, 0, s1) in 1 + (c & 0);
/// GMC MCP protocol framing/dispatch: gmc find base step. params: (found:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_find_base_step(found:int, i:int, st:int) -> int =
found != 0 ? found :
let loff = gmc_get(st, 3) in let llen = gmc_get(st, 4) in
let v = gmc_match_base_key(st, loff + i, loff + llen) in
v == 0 ? 0 :
let s0 = gmc_set(st, 11, v) in let s1 = gmc_set(s0, 27, 147056) in
let c = iterate(gmc_copy_qstr_step, 192, 0, s1) in 1 + (c & 0);
/// GMC MCP protocol framing/dispatch: gmc find obj step. params: (found:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_find_obj_step(found:int, i:int, st:int) -> int =
found != 0 ? found :
let loff = gmc_get(st, 3) in let llen = gmc_get(st, 4) in
let v = gmc_match_obj_key(st, loff + i, loff + llen) in
v == 0 ? 0 :
let s0 = gmc_set(st, 11, v) in let s1 = gmc_set(s0, 27, 147312) in
let c = iterate(gmc_copy_qstr_step, 192, 0, s1) in 1 + (c & 0);
/// GMC MCP protocol framing/dispatch: gmc capture symstore. params: (st:int, timeout_ms:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(pipe2, fork, dup2, close, execve, exit_group, read, wait4, kill, nanosleep, time, mmap, fs_rw)
/// [gmc mcp] gmc capture symstore. Params: (st, timeout_ms). Returns: int (negative/non-zero signals contract error).
fn gmc_capture_symstore(st:int, timeout_ms:int) -> int =
let d = gmc_put_symstore_path(st, 140000) in
let av0 = gmc_wr64(d, 140512, st + 140000) in
let ep0 = gmc_wr64(av0, 140608, 0) in
let p_rc = gmc_fx_pipe2(ep0 + 140640, 0) in
p_rc != 0 ? (let s1 = gmc_set(ep0, 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 125)) :
let r_fd = gmc_rd32(ep0, 140640) & 4294967295 in
let w_fd = gmc_rd32(ep0, 140644) & 4294967295 in
let pid = gmc_fx_fork() in
pid < 0 ? (let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd + (c1 & 0)) in let s1 = gmc_set(ep0 + (c2 & 0), 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 126)) :
pid == 0 ? (let d1 = gmc_fx_dup2(w_fd, 1) in let d2 = gmc_fx_dup2(w_fd, 2) in let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd) in let ex = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608 + ((d1 + d2 + c1 + c2) & 0)) in gmc_fx_exit(127 + (ex & 0))) :
(let cw = sys_close(w_fd) in
let ticks = timeout_ms <= 0 ? 500 : (timeout_ms / 10) in
let s0 = gmc_set(ep0 + (cw & 0), 23, 0) in let s1 = gmc_set(s0, 24, pid) in
let s2 = gmc_set(s1, 25, 0) in let s3 = gmc_set(s2, 26, ticks < 1 ? 1 : ticks) in
let s4 = iterate(gmc_watch_step, 500, s3, 0) in
let s5 = gmc_set(s4, 16, gmc_get(s4, 23)) in let s6 = gmc_set(s5, 17, r_fd) in
let clen = iterate(gmc_cap_drain_step, 32, 0, s6) in
let cr = sys_close(r_fd) in let to = gmc_get(s6 + (cr & 0), 23) in
let ws = gmc_rd32(s6, 140656) in
let code = to == 1 ? 124 : ((ws & 127) == 0 ? ((ws >> 8) & 255) : (128 + (ws & 127))) in
let s7 = gmc_set(s6, 15, clen) in gmc_set(s7, 18, code));
/// GMC MCP protocol framing/dispatch: gmc emit cas get mcp. params: (st:int, obj_ptr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(openat, close, mmap, time, proc)
/// [gmc mcp] gmc emit cas get mcp. Params: (st, obj_ptr). Returns: int (negative/non-zero signals contract error).
fn gmc_emit_cas_get_mcp(st:int, obj_ptr:int) -> int =
let s0 = gmc_put_cas_dir(st, 146000) in
let s1 = gmc_set(s0, 11, obj_ptr) in let s2 = gmc_set(s1, 27, 146036) in
let c = iterate(gmc_copy_cstr_step, 128, 0, s2) in
let fd = sys_openat(0 - 100, s2 + 146000 + (c & 0), 131072, 0) in
let cl = fd >= 0 ? sys_close(fd) : 0 in let ok = fd >= 0 ? 1 : 0 in
let e0 = gmc_emit_tool_ok_pfx(s2 + (cl & 0)) in
let e1 = gmc_o4(e0, 123, 92, 34, 111) in let e2 = gmc_o4(e1, 107, 92, 34, 58) in
let e3 = ok == 1 ? gmc_o4(e2, 116, 114, 117, 101) : (let f0 = gmc_o4(e2, 102, 97, 108, 115) in gmc_oc(f0, 101)) in
let e4 = gmc_o4(e3, 44, 92, 34, 101) in let e5 = gmc_o4(e4, 120, 105, 115, 116) in
let e6 = gmc_o4(e5, 115, 92, 34, 58) in let e7 = gmc_emit_u(e6, ok) in
let e8 = gmc_o4(e7, 44, 92, 34, 111) in let e9 = gmc_o4(e8, 98, 106, 92, 34) in
let e10 = gmc_o3(e9, 58, 92, 34) in let e11 = gmc_emit_cstr(e10, obj_ptr) in
let e12 = gmc_o3(e11, 92, 34, 125) in gmc_emit_tool_ok_sfx(e12);
/// GMC MCP protocol framing/dispatch: gmc emit cap response. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_cap_response(st:int) -> int =
let clen = gmc_get(st, 15) in let code = gmc_get(st, 18) in let to = gmc_get(st, 23) in
let s0 = gmc_emit_res_pfx(st) in
let s1 = gmc_o4(s0, 123, 34, 101, 120) in let s2 = gmc_o4(s1, 105, 116, 95, 99) in
let s3 = gmc_o4(s2, 111, 100, 101, 34) in let s4 = gmc_oc(s3, 58) in
let s5 = gmc_emit_u(s4, code) in let s6 = gmc_o4(s5, 44, 34, 116, 105) in
let s7 = gmc_o4(s6, 109, 101, 100, 95) in let s8 = gmc_o4(s7, 111, 117, 116, 34) in
let s9 = gmc_oc(s8, 58) in
let s10 = to == 1 ? gmc_o4(s9, 116, 114, 117, 101) : (let f0 = gmc_o4(s9, 102, 97, 108, 115) in gmc_oc(f0, 101)) in
let s11 = gmc_o4(s10, 44, 34, 99, 111) in let s12 = gmc_o4(s11, 110, 116, 101, 110) in
let s13 = gmc_o4(s12, 116, 34, 58, 91) in let s14 = gmc_o4(s13, 123, 34, 116, 121) in
let s15 = gmc_o4(s14, 112, 101, 34, 58) in let s16 = gmc_o4(s15, 34, 116, 101, 120) in
let s17 = gmc_o4(s16, 116, 34, 44, 34) in let s18 = gmc_o4(s17, 116, 101, 120, 116) in
let s19 = gmc_o3(s18, 34, 58, 34) in
let s20 = to == 1 ? (let t1 = gmc_o4(s19, 84, 73, 77, 69) in let t2 = gmc_o4(t1, 79, 85, 84, 95) in let t3 = gmc_o4(t2, 50, 48, 48, 48) in gmc_o3(t3, 77, 83, 32)) : s19 in
let s21 = iterate(gmc_emit_cap_step, clen, s20, clen) in gmc_emit_tool_ok_sfx(s21);
/// GMC MCP protocol framing/dispatch: gmc find query step. params: (found:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
/// [gmc mcp] gmc find query step. Params: (found, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_find_query_step(found:int, i:int, st:int) -> int =
found != 0 ? found :
let loff = gmc_get(st, 3) in let llen = gmc_get(st, 4) in
let v = gmo_match_query_key(st, loff + i, loff + llen) in
v == 0 ? 0 :
let s0 = gmc_set(st, 11, v) in let s1 = gmc_set(s0, 27, 147700) in
let c = iterate(gmc_copy_qstr_step, 192, 0, s1) in 1 + (c & 0);
/// GMC MCP protocol framing/dispatch: gmc match args key. params: (st:int, p:int, endp:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_match_args_key(st:int, p:int, endp:int) -> int =
p + 7 > endp ? 0 :
(gmc_b(st, p) == 34 && gmc_b(st, p+1) == 97 && gmc_b(st, p+2) == 114 &&
gmc_b(st, p+3) == 103 && gmc_b(st, p+4) == 115 && gmc_b(st, p+5) == 34 &&
gmc_b(st, p+6) == 58) ?
(let q = (p + 7 < endp && gmc_b(st, p+7) == 32) ? (p + 8) : (p + 7) in
(q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) : 0;
/// GMC MCP protocol framing/dispatch: gmc find args step. params: (found:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_find_args_step(found:int, i:int, st:int) -> int =
found != 0 ? found :
let loff = gmc_get(st, 3) in let llen = gmc_get(st, 4) in
let v = gmc_match_args_key(st, loff + i, loff + llen) in
v == 0 ? 0 :
let s0 = gmc_set(st, 11, v) in let s1 = gmc_set(s0, 27, 147952) in
let c = iterate(gmc_copy_qstr_step, 192, 0, s1) in 1 + (c & 0);
/// GMC MCP protocol framing/dispatch: gmc match mock key. params: (st:int, p:int, endp:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_match_mock_key(st:int, p:int, endp:int) -> int =
p + 15 > endp ? 0 :
(gmc_b(st, p) == 34 && gmc_b(st, p+1) == 109 && gmc_b(st, p+2) == 111 &&
gmc_b(st, p+3) == 99 && gmc_b(st, p+4) == 107 && gmc_b(st, p+5) == 95 &&
gmc_b(st, p+6) == 101 && gmc_b(st, p+7) == 102 && gmc_b(st, p+8) == 102 &&
gmc_b(st, p+9) == 101 && gmc_b(st, p+10) == 99 && gmc_b(st, p+11) == 116 &&
gmc_b(st, p+12) == 115 && gmc_b(st, p+13) == 34 && gmc_b(st, p+14) == 58) ?
(let q = (p + 15 < endp && gmc_b(st, p+15) == 32) ? (p + 16) : (p + 15) in
(q < endp && gmc_b(st, q) == 34) ? (q + 1) : 0) : 0;
/// GMC MCP protocol framing/dispatch: gmc copy mock step. params: (acc:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_copy_mock_step(acc:int, i:int, st:int) -> int =
let done = gmc_get(st, 41) in
done != 0 ? acc :
(let src = gmc_get(st, 11) in
let dst = gmc_get(st, 27) in
let pos = gmc_get(st, 42) in
let esc = gmc_get(st, 43) in
let ch = gmc_b(st, src + i) in
esc == 1 ?
(let out = ch == 110 ? 10 : (ch == 116 ? 9 : (ch == 114 ? 13 : ch)) in
let u = gmc_wr_b(st, dst + pos, out) in
let s0 = gmc_set(st + (u & 0), 42, pos + 1) in
let s1 = gmc_set(s0, 43, 0) in
(pos + 1) + (s1 & 0)) :
(ch == 92 ?
(let s0 = gmc_set(st, 43, 1) in
pos + (s0 & 0)) :
((ch == 34 || ch == 0 || pos >= 4095) ?
(let u = gmc_wr_b(st, dst + pos, 0) in
let s0 = gmc_set(st + (u & 0), 41, 1) in
(0 - 1 - pos) + (s0 & 0)) :
(let u = gmc_wr_b(st, dst + pos, ch) in
let s0 = gmc_set(st + (u & 0), 42, pos + 1) in
(pos + 1) + (s0 & 0)))));
/// GMC MCP protocol framing/dispatch: gmc find mock step. params: (found:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_find_mock_step(found:int, i:int, st:int) -> int =
found != 0 ? found :
let loff = gmc_get(st, 3) in let llen = gmc_get(st, 4) in
let v = gmc_match_mock_key(st, loff + i, loff + llen) in
v == 0 ? 0 :
let s0 = gmc_set(st, 11, v) in
let s1 = gmc_set(s0, 27, 148448) in
let s2 = gmc_set(s1, 41, 0) in
let s3 = gmc_set(s2, 42, 0) in
let s4 = gmc_set(s3, 43, 0) in
let c = iterate(gmc_copy_mock_step, 4095, 0, s4) in
let endpos = gmc_get(s4 + (c & 0), 42) in
let z = gmc_wr_b(s4, 148448 + endpos, 0) in
1 + (z & 0);
/// GMC MCP protocol framing/dispatch: gmc tool eq impact. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_tool_eq_impact(st:int) -> int =
let o = gmc_get(st, 13) in let l = gmc_get(st, 14) in
(l == 13 && gmc_b(st, o+0) == 103 && gmc_b(st, o+1) == 115 && gmc_b(st, o+2) == 95 && gmc_b(st, o+3) == 115 && gmc_b(st, o+4) == 121 && gmc_b(st, o+5) == 109 && gmc_b(st, o+6) == 95 && gmc_b(st, o+7) == 105 && gmc_b(st, o+8) == 109 && gmc_b(st, o+9) == 112 && gmc_b(st, o+10) == 97 && gmc_b(st, o+11) == 99 && gmc_b(st, o+12) == 116) ? 1 : 0;
/// GMC MCP protocol framing/dispatch: gmc put sub scan. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_sub_scan(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 115) in
let p1 = gmc_wr_b(p0, off+1, 99) in
let p2 = gmc_wr_b(p1, off+2, 97) in
let p3 = gmc_wr_b(p2, off+3, 110) in
gmc_wr_b(p3, off+4, 0);
/// GMC MCP protocol framing/dispatch: gmc put impact rel path. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_impact_rel_path(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 46) in
let p1 = gmc_wr_b(p0, off+1, 103) in
let p2 = gmc_wr_b(p1, off+2, 115) in
let p3 = gmc_wr_b(p2, off+3, 45) in
let p4 = gmc_wr_b(p3, off+4, 99) in
let p5 = gmc_wr_b(p4, off+5, 97) in
let p6 = gmc_wr_b(p5, off+6, 99) in
let p7 = gmc_wr_b(p6, off+7, 104) in
let p8 = gmc_wr_b(p7, off+8, 101) in
let p9 = gmc_wr_b(p8, off+9, 47) in
let p10 = gmc_wr_b(p9, off+10, 99) in
let p11 = gmc_wr_b(p10, off+11, 97) in
let p12 = gmc_wr_b(p11, off+12, 115) in
let p13 = gmc_wr_b(p12, off+13, 47) in
let p14 = gmc_wr_b(p13, off+14, 103) in
let p15 = gmc_wr_b(p14, off+15, 115) in
let p16 = gmc_wr_b(p15, off+16, 95) in
let p17 = gmc_wr_b(p16, off+17, 105) in
let p18 = gmc_wr_b(p17, off+18, 109) in
let p19 = gmc_wr_b(p18, off+19, 112) in
let p20 = gmc_wr_b(p19, off+20, 97) in
let p21 = gmc_wr_b(p20, off+21, 99) in
let p22 = gmc_wr_b(p21, off+22, 116) in
let p23 = gmc_wr_b(p22, off+23, 46) in
let p24 = gmc_wr_b(p23, off+24, 101) in
let p25 = gmc_wr_b(p24, off+25, 108) in
let p26 = gmc_wr_b(p25, off+26, 102) in
gmc_wr_b(p26, off+27, 0);
/// GMC MCP protocol framing/dispatch: gmc put impact abs path. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_put_impact_abs_path(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 47) in
let p1 = gmc_wr_b(p0, off+1, 115) in
let p2 = gmc_wr_b(p1, off+2, 114) in
let p3 = gmc_wr_b(p2, off+3, 118) in
let p4 = gmc_wr_b(p3, off+4, 47) in
let p5 = gmc_wr_b(p4, off+5, 112) in
let p6 = gmc_wr_b(p5, off+6, 114) in
let p7 = gmc_wr_b(p6, off+7, 111) in
let p8 = gmc_wr_b(p7, off+8, 106) in
let p9 = gmc_wr_b(p8, off+9, 101) in
let p10 = gmc_wr_b(p9, off+10, 99) in
let p11 = gmc_wr_b(p10, off+11, 116) in
let p12 = gmc_wr_b(p11, off+12, 115) in
let p13 = gmc_wr_b(p12, off+13, 47) in
let p14 = gmc_wr_b(p13, off+14, 103) in
let p15 = gmc_wr_b(p14, off+15, 115) in
let p16 = gmc_wr_b(p15, off+16, 45) in
let p17 = gmc_wr_b(p16, off+17, 99) in
let p18 = gmc_wr_b(p17, off+18, 111) in
let p19 = gmc_wr_b(p18, off+19, 100) in
let p20 = gmc_wr_b(p19, off+20, 101) in
let p21 = gmc_wr_b(p20, off+21, 47) in
let p22 = gmc_wr_b(p21, off+22, 46) in
let p23 = gmc_wr_b(p22, off+23, 103) in
let p24 = gmc_wr_b(p23, off+24, 115) in
let p25 = gmc_wr_b(p24, off+25, 45) in
let p26 = gmc_wr_b(p25, off+26, 99) in
let p27 = gmc_wr_b(p26, off+27, 97) in
let p28 = gmc_wr_b(p27, off+28, 99) in
let p29 = gmc_wr_b(p28, off+29, 104) in
let p30 = gmc_wr_b(p29, off+30, 101) in
let p31 = gmc_wr_b(p30, off+31, 47) in
let p32 = gmc_wr_b(p31, off+32, 99) in
let p33 = gmc_wr_b(p32, off+33, 97) in
let p34 = gmc_wr_b(p33, off+34, 115) in
let p35 = gmc_wr_b(p34, off+35, 47) in
let p36 = gmc_wr_b(p35, off+36, 103) in
let p37 = gmc_wr_b(p36, off+37, 115) in
let p38 = gmc_wr_b(p37, off+38, 95) in
let p39 = gmc_wr_b(p38, off+39, 105) in
let p40 = gmc_wr_b(p39, off+40, 109) in
let p41 = gmc_wr_b(p40, off+41, 112) in
let p42 = gmc_wr_b(p41, off+42, 97) in
let p43 = gmc_wr_b(p42, off+43, 99) in
let p44 = gmc_wr_b(p43, off+44, 116) in
let p45 = gmc_wr_b(p44, off+45, 46) in
let p46 = gmc_wr_b(p45, off+46, 101) in
let p47 = gmc_wr_b(p46, off+47, 108) in
let p48 = gmc_wr_b(p47, off+48, 102) in
gmc_wr_b(p48, off+49, 0);
/// GMC MCP protocol framing/dispatch: gmc resolve impact path. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(openat, close, time, mem, proc)
/// [gmc mcp] gmc resolve impact path. Params: (st, off). Returns: int (negative/non-zero signals contract error).
fn gmc_resolve_impact_path(st:int, off:int) -> int =
let s0 = gmc_put_impact_rel_path(st, off) in
let fd0 = sys_openat(0 - 100, s0 + off, 131072, 0) in
fd0 >= 0 ? (let c0 = sys_close(fd0) in s0 + (c0 & 0)) :
gmc_put_impact_abs_path(s0, off);
/// GMC MCP protocol framing/dispatch: gmc capture impact. params: (st:int, has_store:int, timeout_ms:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
/// [gmc mcp] gmc capture impact. Params: (st, has_store, timeout_ms). Returns: int (negative/non-zero signals contract error).
fn gmc_capture_impact(st:int, has_store:int, timeout_ms:int) -> int =
let d0 = gmc_resolve_impact_path(st, 140000) in
let d1 = gmc_put_sub_scan(d0, 147600) in
let av0 = gmc_wr64(d1, 140512, d1 + 140000) in
let av1 = gmc_wr64(av0, 140520, av0 + 147600) in
let av2 = gmc_wr64(av1, 140528, av1 + 145376) in
let av3 = gmc_wr64(av2, 140536, av2 + 145120) in
let av4 = has_store == 1 ? gmc_wr64(av3, 140544, av3 + 146800) : gmc_wr64(av3, 140544, 0) in
let av5 = has_store == 1 ? gmc_wr64(av4, 140552, 0) : av4 in
let ep0 = gmc_wr64(av5, 140608, 0) in
let p_rc = gmc_fx_pipe2(ep0 + 140640, 0) in
p_rc != 0 ? (let s1 = gmc_set(ep0, 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 125)) :
let r_fd = gmc_rd32(ep0, 140640) & 4294967295 in
let w_fd = gmc_rd32(ep0, 140644) & 4294967295 in
let pid = gmc_fx_fork() in
pid < 0 ? (let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd + (c1 & 0)) in let s1 = gmc_set(ep0 + (c2 & 0), 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 126)) :
pid == 0 ? (let d_1 = gmc_fx_dup2(w_fd, 1) in let d_2 = gmc_fx_dup2(w_fd, 2) in let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd) in let ex = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608 + ((d_1 + d_2 + c1 + c2) & 0)) in gmc_fx_exit(127 + (ex & 0))) :
(let cw = sys_close(w_fd) in
let ticks = timeout_ms <= 0 ? 500 : (timeout_ms / 10) in
let s0 = gmc_set(ep0 + (cw & 0), 23, 0) in let s1 = gmc_set(s0, 24, pid) in
let s2 = gmc_set(s1, 25, 0) in let s3 = gmc_set(s2, 26, ticks < 1 ? 1 : ticks) in
let s4 = iterate(gmc_watch_step, 500, s3, 0) in
let s5 = gmc_set(s4, 16, gmc_get(s4, 23)) in let s6 = gmc_set(s5, 17, r_fd) in
let clen = iterate(gmc_cap_drain_step, 32, 0, s6) in
let cr = sys_close(r_fd) in let to = gmc_get(s6 + (cr & 0), 23) in
let ws = gmc_rd32(s6, 140656) in
let code = to == 1 ? 124 : ((ws & 127) == 0 ? ((ws >> 8) & 255) : (128 + (ws & 127))) in
let s7 = gmc_set(s6, 15, clen) in gmc_set(s7, 18, code));
/// GMC MCP protocol framing/dispatch: gmc handle tools call. params: (st:int, tlen:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
/// [gmc mcp] gmc handle tools call. Params: (st, tlen). Returns: int (negative/non-zero signals contract error).
fn gmc_handle_tools_call(st:int, tlen:int) -> int =
let has_name = iterate(gmc_find_name_step, tlen, 0, st) in
has_name == 0 ? gmc_emit_err_params(st) :
let has_path = iterate(gmc_find_path_step, tlen, 0, st) in
let has_sym = iterate(gmc_find_symbol_step, tlen, 0, st) in
let has_out = iterate(gmc_find_out_step, tlen, 0, st) in
let has_store = iterate(gmc_find_store_step, tlen, 0, st) in
let has_base = iterate(gmc_find_base_step, tlen, 0, st) in
let has_obj = iterate(gmc_find_obj_step, tlen, 0, st) in
let has_query = iterate(gmc_find_query_step, tlen, 0, st) in
let has_args = iterate(gmc_find_args_step, tlen, 0, st) in
let has_mock = iterate(gmc_find_mock_step, tlen, 0, st) in
gmc_tool_eq_doctor(st) == 1 ? (let s0 = gmc_put_flag_doctor(st, 140128) in let s1 = has_path == 1 ? s0 : gmc_put_repo_path(s0, 140160) in let p_arg = has_path == 1 ? (s1 + 145120) : (s1 + 140160) in gmc_emit_cap_response(gmc_capture_driver3(s1, s1 + 140128, p_arg, 0, 2000))) :
gmc_tool_eq_check(st) == 1 ? (let s1 = has_path == 1 ? st : gmc_put_seed_path(st, 140160) in let p_arg = has_path == 1 ? (s1 + 145120) : (s1 + 140160) in gmo_handle_check_auto_mcp(s1, p_arg)) :
gmc_tool_eq_test(st) == 1 ? (let s0 = gmc_put_flag_check(st, 140128) in let s1 = has_path == 1 ? s0 : gmc_put_seed_path(s0, 140160) in let p_arg = has_path == 1 ? (s1 + 145120) : (s1 + 140160) in gmc_emit_cap_response(gmc_capture_driver3(s1, s1 + 140128, p_arg, 0, 5000))) :
gmc_tool_eq_sym(st) == 1 ? (let s0 = gmc_put_flag_query(st, 140128) in let s1 = has_path == 1 ? s0 : gmc_put_io_contract_path(s0, 140160) in let s2 = has_sym == 1 ? s1 : gmc_put_sym_name(s1, 140224) in let p_arg = has_path == 1 ? (s2 + 145120) : (s2 + 140160) in let sym_arg = has_sym == 1 ? (s2 + 145376) : (s2 + 140224) in gmc_emit_cap_response(gmc_capture_driver3(s2, s2 + 140128, p_arg, sym_arg, 5000))) :
gmc_tool_eq_build(st) == 1 ? (let s0 = gmc_put_flag_build(st, 140128) in let s1 = has_path == 1 ? s0 : gmc_put_io_contract_path(s0, 140160) in let s2 = has_out == 1 ? s1 : gmc_put_tmp_out_elf(s1, 140224) in let p_arg = has_path == 1 ? (s2 + 145120) : (s2 + 140160) in let out_arg = has_out == 1 ? (s2 + 145632) : (s2 + 140224) in gmc_emit_cap_response(gmc_capture_driver3(s2, s2 + 140128, p_arg, out_arg, 5000))) :
gmc_tool_eq_lease(st) == 1 ? ((has_store == 0 || has_sym == 0) ? gmc_emit_err_params(st) : (let s0 = gmc_put_sub_lease(st, 147600) in let a1 = gmc_wr64(s0, 140520, s0 + 147600) in let a2 = gmc_wr64(a1, 140528, a1 + 146800) in let a3 = gmc_wr64(a2, 140536, a2 + 145376) in let a4 = gmc_wr64(a3, 140544, 0) in gmc_emit_cap_response(gmc_capture_symstore(a4, 3000)))) :
gmc_tool_eq_commit(st) == 1 ? ((has_store == 0 || has_sym == 0 || has_path == 0) ? gmc_emit_err_params(st) : (let s0 = gmc_put_sub_commit(st, 147600) in let s1 = gmc_put_flag_base(s0, 147616) in let s2 = has_base == 1 ? s1 : gmc_put_base_none(s1, 147056) in let a1 = gmc_wr64(s2, 140520, s2 + 147600) in let a2 = gmc_wr64(a1, 140528, a1 + 146800) in let a3 = gmc_wr64(a2, 140536, a2 + 145376) in let a4 = gmc_wr64(a3, 140544, a3 + 147616) in let a5 = gmc_wr64(a4, 140552, a4 + 147056) in let a6 = gmc_wr64(a5, 140560, a5 + 145120) in let a7 = gmc_wr64(a6, 140568, 0) in gmc_emit_cap_response(gmc_capture_symstore(a7, 3000)))) :
gmc_tool_eq_release(st) == 1 ? ((has_store == 0 || has_sym == 0) ? gmc_emit_err_params(st) : (let s0 = gmc_put_sub_release(st, 147600) in let a1 = gmc_wr64(s0, 140520, s0 + 147600) in let a2 = gmc_wr64(a1, 140528, a1 + 146800) in let a3 = gmc_wr64(a2, 140536, a2 + 145376) in let a4 = gmc_wr64(a3, 140544, 0) in gmc_emit_cap_response(gmc_capture_symstore(a4, 3000)))) :
gmc_tool_eq_land(st) == 1 ? ((has_store == 0 || has_out == 0) ? gmc_emit_err_params(st) : (let s0 = gmc_put_sub_land(st, 147600) in let a1 = gmc_wr64(s0, 140520, s0 + 147600) in let a2 = gmc_wr64(a1, 140528, a1 + 146800) in let a3 = gmc_wr64(a2, 140536, a2 + 145632) in let a4 = gmc_wr64(a3, 140544, 0) in gmc_emit_cap_response(gmc_capture_symstore(a4, 3000)))) :
gmc_tool_eq_cas_get(st) == 1 ? (has_obj == 0 ? gmc_emit_err_params(st) : gmc_emit_cas_get_mcp(st, st + 147312)) :
gmo_tool_eq_spec(st) == 1 ? gmo_handle_spec_mcp(st) :
gmo_tool_eq_context(st) == 1 ? (let s1 = has_path == 1 ? st : gmc_put_io_contract_path(st, 140160) in let p_arg = has_path == 1 ? (s1 + 145120) : (s1 + 140160) in gmo_handle_context_mcp(s1, p_arg)) :
gmo_tool_eq_hole(st) == 1 ? (has_query == 0 ? gmc_emit_err_params(st) : (let s1 = has_path == 1 ? st : gmc_put_io_contract_path(st, 140160) in let p_arg = has_path == 1 ? (s1 + 145120) : (s1 + 140160) in gmo_handle_hole_mcp(s1, p_arg))) :
gmo_tool_eq_normalize(st) == 1 ? (has_path == 0 ? gmc_emit_err_params(st) : gmo_handle_normalize_mcp(st, st + 145120)) :
gmo_tool_eq_verify_laws(st) == 1 ? (has_path == 0 ? gmc_emit_err_params(st) : gmo_handle_verify_laws_mcp(st, st + 145120, has_sym, st + 145376, has_args, st + 147952, has_mock, st + 148448)) :
gmo_tool_eq_eval(st) == 1 ? (has_path == 0 ? gmc_emit_err_params(st) : gmo_handle_eval_mcp(st, st + 145120, has_sym, st + 145376, has_args, st + 147952, has_mock, st + 148448)) :
gmc_tool_eq_impact(st) == 1 ? ((has_sym == 0 || has_path == 0) ? gmc_emit_err_params(st) : gmo_handle_impact_batch_mcp(st, has_store)) :
gmc_emit_err_params(st);
/// GMC MCP protocol framing/dispatch: gmc handle line. params: (st:int, loff:int, llen:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
/// [gmc mcp] gmc handle line. Params: (st, loff, llen). Returns: int (negative/non-zero signals contract error).
fn gmc_handle_line(st:int, loff:int, llen:int) -> int =
let s0 = gmc_set(st, 3, loff) in
let s1 = gmc_set(s0, 4, llen) in
let s2 = gmc_set(s1, 6, 0) in
let s3 = gmc_set(s2, 7, 0) in
let s4 = gmc_set(s3, 8, 0) in
let s5 = gmc_set(s4, 9, 0) in
let s6 = gmc_set(s5, 10, 0) in
let ts = iterate(gmc_trim_start_step, llen, 0, s6) in
let te = iterate(gmc_trim_end_step, llen, llen, s6) in
te <= ts ? s6 :
let tlen = te - ts in
let s7 = gmc_set(s6, 3, loff + ts) in
let s8 = gmc_set(s7, 4, tlen) in
let first = gmc_b(s8, loff + ts) in
let last = gmc_b(s8, loff + te - 1) in
let bal = iterate(gmc_brace_step, tlen, 0, s8) in
(first != 123 || last != 125 || bal != 0) ? gmc_emit_err_parse(s8) :
let has_id = iterate(gmc_find_id_step, tlen, 0, s8) in
let has_meth = iterate(gmc_find_method_step, tlen, 0, s8) in
let has_jrpc = iterate(gmc_find_jsonrpc_step, tlen, 0, s8) in
(has_jrpc == 0 || has_meth == 0) ? gmc_emit_err_invalid(s8) :
(has_id == 0 && gmc_meth_is_notif(s8) == 1) ? s8 :
(has_id == 0) ? gmc_emit_err_invalid(s8) :
gmc_meth_is_init(s8) == 1 ? gmc_emit_init(s8) :
gmc_meth_is_ping(s8) == 1 ? gmc_emit_ping(s8) :
gmc_meth_is_tools_list(s8) == 1 ? gmc_emit_tools_list(s8) :
gmc_meth_is_res_list(s8) == 1 ? gmc_emit_resources_list(s8) :
gmc_meth_is_tools_call(s8) == 1 ? gmc_handle_tools_call(s8, tlen) :
gmc_emit_err_method(s8);
/// GMC MCP protocol framing/dispatch: gmc read step. params: (acc:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(read)
/// [gmc mcp] gmc read step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_read_step(acc:int, i:int, st:int) -> int =
let done = gmc_get(st, 5) in
done != 0 ? acc :
acc >= 65500 ? (let u = gmc_set(st, 5, 1) in acc + (u & 0)) :
let n = sys_read(0, st + 4096 + acc, 65500 - acc) in
n <= 0 ? (let u = gmc_set(st, 5, 1) in acc + (u & 0)) :
acc + n;
/// GMC MCP protocol framing/dispatch: gmc find nl step. params: (found:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_find_nl_step(found:int, i:int, st:int) -> int =
found >= 0 ? found :
let pos = gmc_get(st, 2) in
let total = gmc_get(st, 1) in
pos + i >= total ? (pos + i) :
gmc_b(st, pos + i) == 10 ? (pos + i) : (0 - 1);
/// GMC MCP protocol framing/dispatch: gmc line loop step. params: (acc:int, i:int, st:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
/// [gmc mcp] gmc line loop step. Params: (acc, i, st). Returns: int (negative/non-zero signals contract error).
fn gmc_line_loop_step(acc:int, i:int, st:int) -> int =
let pos = gmc_get(st, 2) in
let total = gmc_get(st, 1) in
pos >= total ? acc :
let rem = total - pos in
let nl = iterate(gmc_find_nl_step, rem, 0 - 1, st) in
let endp = nl < 0 ? total : nl in
let llen = endp - pos in
let s1 = gmc_handle_line(st, pos, llen) in
let nextp = (endp < total && gmc_b(s1, endp) == 10) ? (endp + 1) : endp in
let s2 = gmc_set(s1, 2, nextp) in
acc + 1 + (s2 & 0);
