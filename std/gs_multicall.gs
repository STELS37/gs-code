// std/gs_multicall.gs — Contour 3 multicall CLI + `gs mcp` JSON-RPC 2.0 server.
// Compose: cat std/gmc_core.gs std/gmc_oracle.gs std/gmc_mcp.gs std/gs_multicall.gs
/// Multicall binary dispatcher: gmc emit cmd ok. params: (st:int, cmd_ptr:int, slot:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_cmd_ok(st:int, cmd_ptr:int, slot:int) -> int =
let s1 = gmc_o4(st, 123, 34, 111, 107) in
let s2 = gmc_o4(s1, 34, 58, 116, 114) in
let s3 = gmc_o4(s2, 117, 101, 44, 34) in
let s4 = gmc_o4(s3, 99, 109, 100, 34) in
let s5 = gmc_o2(s4, 58, 34) in
let s6 = gmc_emit_cstr(s5, cmd_ptr) in
let s7 = gmc_o4(s6, 34, 44, 34, 115) in
let s8 = gmc_o4(s7, 108, 111, 116, 34) in
let s9 = gmc_oc(s8, 58) in
let s10 = gmc_emit_u(s9, slot) in
let s11 = gmc_o4(s10, 44, 34, 109, 111) in
let s12 = gmc_o4(s11, 100, 101, 34, 58) in
let s13 = gmc_o4(s12, 34, 110, 97, 116) in
let s14 = gmc_o4(s13, 105, 118, 101, 95) in
let s15 = gmc_o4(s14, 122, 101, 114, 111) in
let s16 = gmc_o4(s15, 95, 108, 105, 98) in
gmc_o4(s16, 99, 34, 125, 10);
/// Multicall binary dispatcher: gmc emit unknown. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_unknown(st:int) -> int =
let s1 = gmc_o4(st, 123, 34, 101, 114) in
let s2 = gmc_o4(s1, 114, 111, 114, 34) in
let s3 = gmc_o4(s2, 58, 34, 117, 110) in
let s4 = gmc_o4(s3, 107, 110, 111, 119) in
let s5 = gmc_o4(s4, 110, 95, 99, 111) in
let s6 = gmc_o4(s5, 109, 109, 97, 110) in
let s7 = gmc_o4(s6, 100, 34, 44, 34) in
let s8 = gmc_o4(s7, 99, 111, 100, 101) in
let s9 = gmc_o4(s8, 34, 58, 50, 49) in
gmc_o3(s9, 49, 125, 10);
/// Multicall binary dispatcher: gmc emit help. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_help(st:int) -> int =
let s1 = gmc_o4(st, 117, 115, 97, 103) in
let s2 = gmc_o4(s1, 101, 58, 32, 103) in
let s3 = gmc_o4(s2, 115, 32, 60, 110) in
let s4 = gmc_o4(s3, 101, 119, 124, 98) in
let s5 = gmc_o4(s4, 117, 105, 108, 100) in
let s6 = gmc_o4(s5, 124, 114, 117, 110) in
let s7 = gmc_o4(s6, 124, 116, 101, 115) in
let s8 = gmc_o4(s7, 116, 124, 99, 104) in
let s9 = gmc_o4(s8, 101, 99, 107, 124) in
let s10 = gmc_o4(s9, 115, 121, 109, 124) in
let s11 = gmc_o4(s10, 99, 97, 115, 124) in
let s12 = gmc_o4(s11, 100, 111, 99, 116) in
let s13 = gmc_o4(s12, 111, 114, 124, 109) in
let s14 = gmc_o4(s13, 99, 112, 124, 98) in
let s15 = gmc_o4(s14, 111, 111, 116, 115) in
let s16 = gmc_o4(s15, 116, 114, 97, 112) in
gmc_o2(s16, 62, 10);
/// Multicall binary dispatcher: gmc emit version. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_version(st:int) -> int =
let s1 = gmc_o4(st, 103, 115, 45, 109) in
let s2 = gmc_o4(s1, 117, 108, 116, 105) in
let s3 = gmc_o4(s2, 99, 97, 108, 108) in
let s4 = gmc_o4(s3, 32, 48, 46, 49) in
gmc_o3(s4, 46, 48, 10);
/// Multicall binary dispatcher: gmc finish. params: (st:int, fd:int, rc:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap, read, write, exit_group)
/// [gs multicall] gmc finish. Params: (st, fd, rc). Returns: int (negative/non-zero signals contract error).
fn gmc_finish(st:int, fd:int, rc:int) -> int =
let len = gmc_get(st, 0) in
let w = len > 0 ? sys_write(fd, st + 69632, len) : 0 in
sys_exit(rc + (w & 0));
/// Multicall binary dispatcher: gmc emit new usage. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_new_usage(st:int) -> int =
let s1 = gmc_o4(st, 85, 115, 97, 103) in
let s2 = gmc_o4(s1, 101, 58, 32, 103) in
let s3 = gmc_o4(s2, 115, 32, 110, 101) in
let s4 = gmc_o4(s3, 119, 32, 60, 116) in
let s5 = gmc_o4(s4, 101, 115, 116, 124) in
let s6 = gmc_o4(s5, 115, 99, 114, 105) in
let s7 = gmc_o4(s6, 112, 116, 124, 107) in
let s8 = gmc_o4(s7, 105, 116, 45, 116) in
let s9 = gmc_o4(s8, 101, 115, 116, 124) in
let s10 = gmc_o4(s9, 107, 105, 116, 45) in
let s11 = gmc_o4(s10, 115, 99, 114, 105) in
let s12 = gmc_o4(s11, 112, 116, 124, 116) in
let s13 = gmc_o4(s12, 111, 111, 108, 62) in
let s14 = gmc_o4(s13, 32, 60, 110, 97) in
gmc_o4(s14, 109, 101, 62, 10);
/// Multicall binary dispatcher: gmc emit new ok. params: (st:int, kind_ptr:int, name_ptr:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_new_ok(st:int, kind_ptr:int, name_ptr:int) -> int =
let s1 = gmc_o4(st, 123, 34, 111, 107) in
let s2 = gmc_o4(s1, 34, 58, 116, 114) in
let s3 = gmc_o4(s2, 117, 101, 44, 34) in
let s4 = gmc_o4(s3, 99, 109, 100, 34) in
let s5 = gmc_o4(s4, 58, 34, 110, 101) in
let s6 = gmc_o4(s5, 119, 34, 44, 34) in
let s7 = gmc_o4(s6, 115, 108, 111, 116) in
let s8 = gmc_o4(s7, 34, 58, 49, 44) in
let s9 = gmc_o4(s8, 34, 107, 105, 110) in
let s10 = gmc_o4(s9, 100, 34, 58, 34) in
let s11 = gmc_emit_cstr(s10, kind_ptr) in
let s12 = gmc_o4(s11, 34, 44, 34, 110) in
let s13 = gmc_o4(s12, 97, 109, 101, 34) in
let s14 = gmc_o2(s13, 58, 34) in
let s15 = gmc_emit_cstr(s14, name_ptr) in
let s16 = gmc_o4(s15, 34, 44, 34, 109) in
let s17 = gmc_o4(s16, 111, 100, 101, 34) in
let s18 = gmc_o4(s17, 58, 34, 110, 97) in
let s19 = gmc_o4(s18, 116, 105, 118, 101) in
let s20 = gmc_o4(s19, 95, 122, 101, 114) in
let s21 = gmc_o4(s20, 111, 95, 108, 105) in
let s22 = gmc_o4(s21, 98, 99, 34, 125) in
gmc_oc(s22, 10);
/// Multicall binary dispatcher: gmc emit cas ok. params: (st:int, sub_ptr:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_cas_ok(st:int, sub_ptr:int) -> int =
let s1 = gmc_o4(st, 123, 34, 111, 107) in
let s2 = gmc_o4(s1, 34, 58, 116, 114) in
let s3 = gmc_o4(s2, 117, 101, 44, 34) in
let s4 = gmc_o4(s3, 99, 109, 100, 34) in
let s5 = gmc_o4(s4, 58, 34, 99, 97) in
let s6 = gmc_o4(s5, 115, 34, 44, 34) in
let s7 = gmc_o4(s6, 115, 108, 111, 116) in
let s8 = gmc_o4(s7, 34, 58, 55, 44) in
let s9 = gmc_o4(s8, 34, 115, 117, 98) in
let s10 = gmc_o3(s9, 34, 58, 34) in
let s11 = gmc_emit_cstr(s10, sub_ptr) in
let s12 = gmc_o4(s11, 34, 44, 34, 115) in
let s13 = gmc_o4(s12, 116, 111, 114, 101) in
let s14 = gmc_o4(s13, 34, 58, 34, 46) in
let s15 = gmc_o4(s14, 103, 115, 47, 99) in
let s16 = gmc_o4(s15, 97, 115, 34, 44) in
let s17 = gmc_o4(s16, 34, 109, 111, 100) in
let s18 = gmc_o4(s17, 101, 34, 58, 34) in
let s19 = gmc_o4(s18, 110, 97, 116, 105) in
let s20 = gmc_o4(s19, 118, 101, 95, 122) in
let s21 = gmc_o4(s20, 101, 114, 111, 95) in
let s22 = gmc_o4(s21, 108, 105, 98, 99) in
gmc_o3(s22, 34, 125, 10);
/// Multicall binary dispatcher: gmc is sym query. params: (p:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_is_sym_query(p:int) -> int =
(bslice_ub(p, 0) == 113 && bslice_ub(p, 1) == 117 && bslice_ub(p, 2) == 101 &&
bslice_ub(p, 3) == 114 && bslice_ub(p, 4) == 121 && bslice_ub(p, 5) == 0) ? 1 : 0;
/// Multicall binary dispatcher: gmc exec symstore. params: (st:int, sub_ptr:int, a1:int, a2:int, a3:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(execve, exit_group, time, fs_ro, fs_rw, mem)
/// [gs multicall] gmc exec symstore. Params: (st, sub_ptr, a1, a2, a3). Returns: int (negative/non-zero signals contract error).
fn gmc_exec_symstore(st:int, sub_ptr:int, a1:int, a2:int, a3:int) -> int =
let d = gmc_put_symstore_path(st, 140000) in
let av0 = gmc_wr64(d, 140512, st + 140000) in
let av1 = gmc_wr64(av0, 140520, sub_ptr) in
let av2 = gmc_wr64(av1, 140528, a1) in
let av3 = gmc_wr64(av2, 140536, a2) in
let av4 = gmc_wr64(av3, 140544, a3) in
let av5 = gmc_wr64(av4, 140552, 0) in
let ep0 = gmc_wr64(av5, 140608, 0) in
let rc = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608) in
gmc_fx_exit(rc < 0 ? 127 : 0);
/// Multicall binary dispatcher: gmc cas lookup. params: (st:int, name_ptr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(openat, close, mmap, time, proc)
/// [gs multicall] gmc cas lookup. Params: (st, name_ptr). Returns: int (negative/non-zero signals contract error).
fn gmc_cas_lookup(st:int, name_ptr:int) -> int =
let s0 = gmc_put_cas_dir(st, 146000) in
let s1 = gmc_set(s0, 11, name_ptr) in
let s2 = gmc_set(s1, 27, 146036) in
let c = iterate(gmc_copy_cstr_step, 128, 0, s2) in
let fd = gmc_fx_openat(0 - 100, s2 + 146000 + (c & 0), 131072, 0) in
let cl = fd >= 0 ? gmc_fx_close(fd) : 0 in
let ok = fd >= 0 ? 1 : 0 in
let e1 = gmc_o4(s2 + (cl & 0), 123, 34, 111, 107) in
let e2 = gmc_o4(e1, 34, 58, 116, 114) in
let e3 = gmc_o4(e2, 117, 101, 44, 34) in
let e4 = gmc_o4(e3, 99, 109, 100, 34) in
let e5 = gmc_o4(e4, 58, 34, 99, 97) in
let e6 = gmc_o4(e5, 115, 34, 44, 34) in
let e7 = gmc_o4(e6, 115, 108, 111, 116) in
let e8 = gmc_o4(e7, 34, 58, 55, 44) in
let e9 = gmc_o4(e8, 34, 101, 120, 105) in
let e10 = gmc_o4(e9, 115, 116, 115, 34) in
let e11 = gmc_oc(e10, 58) in
let e12 = gmc_emit_u(e11, ok) in
let e13 = gmc_o4(e12, 44, 34, 111, 98) in
let e14 = gmc_o4(e13, 106, 34, 58, 34) in
let e15 = gmc_emit_cstr(e14, name_ptr) in
let e16 = gmc_o3(e15, 34, 125, 10) in
gmc_set(e16, 28, ok == 1 ? 0 : 1);
/// Multicall binary dispatcher: gmc new write file. params: (st:int, kind_ptr:int, name_ptr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(openat, write, close, mmap)
/// [gs multicall] gmc new write file. Params: (st, kind_ptr, name_ptr). Returns: int (negative/non-zero signals contract error).
fn gmc_new_write_file(st:int, kind_ptr:int, name_ptr:int) -> int =
let t0 = gmc_wr_b(st, 146500, 47) in let t1 = gmc_wr_b(t0, 146501, 47) in
let t2 = gmc_wr_b(t1, 146502, 32) in let t3 = gmc_wr_b(t2, 146503, 103) in
let t4 = gmc_wr_b(t3, 146504, 115) in let t5 = gmc_wr_b(t4, 146505, 32) in
let t6 = gmc_wr_b(t5, 146506, 110) in let t7 = gmc_wr_b(t6, 146507, 101) in
let t8 = gmc_wr_b(t7, 146508, 119) in let t9 = gmc_wr_b(t8, 146509, 10) in
let t10 = gmc_wr_b(t9, 146510, 102) in let t11 = gmc_wr_b(t10, 146511, 110) in
let t12 = gmc_wr_b(t11, 146512, 32) in let t13 = gmc_wr_b(t12, 146513, 109) in
let t14 = gmc_wr_b(t13, 146514, 97) in let t15 = gmc_wr_b(t14, 146515, 105) in
let t16 = gmc_wr_b(t15, 146516, 110) in let t17 = gmc_wr_b(t16, 146517, 40) in
let t18 = gmc_wr_b(t17, 146518, 120) in let t19 = gmc_wr_b(t18, 146519, 58) in
let t20 = gmc_wr_b(t19, 146520, 105) in let t21 = gmc_wr_b(t20, 146521, 110) in
let t22 = gmc_wr_b(t21, 146522, 116) in let t23 = gmc_wr_b(t22, 146523, 41) in
let t24 = gmc_wr_b(t23, 146524, 32) in let t25 = gmc_wr_b(t24, 146525, 45) in
let t26 = gmc_wr_b(t25, 146526, 62) in let t27 = gmc_wr_b(t26, 146527, 32) in
let t28 = gmc_wr_b(t27, 146528, 105) in let t29 = gmc_wr_b(t28, 146529, 110) in
let t30 = gmc_wr_b(t29, 146530, 116) in let t31 = gmc_wr_b(t30, 146531, 32) in
let t32 = gmc_wr_b(t31, 146532, 61) in let t33 = gmc_wr_b(t32, 146533, 32) in
let t34 = gmc_wr_b(t33, 146534, 120) in let t35 = gmc_wr_b(t34, 146535, 32) in
let t36 = gmc_wr_b(t35, 146536, 38) in let t37 = gmc_wr_b(t36, 146537, 32) in
let t38 = gmc_wr_b(t37, 146538, 48) in let t39 = gmc_wr_b(t38, 146539, 59) in
let t40 = gmc_wr_b(t39, 146540, 10) in
let fd = gmc_fx_openat(0 - 100, name_ptr, 131649, 420) in
let wr = fd >= 0 ? gmc_fx_write(fd, t40 + 146500, 41) : 0 in
let cl = fd >= 0 ? gmc_fx_close(fd) : 0 in
let s1 = gmc_emit_new_ok(t40 + ((wr + cl) & 0), kind_ptr, name_ptr) in
gmc_set(s1, 28, (fd >= 0 && wr == 41) ? 0 : 1);
/// Multicall binary dispatcher: gmc is gsd port flag. params: (p:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_is_gsd_port_flag(p:int) -> int =
(bslice_ub(p, 0) == 45 && bslice_ub(p, 1) == 45 && bslice_ub(p, 2) == 103 &&
 bslice_ub(p, 3) == 115 && bslice_ub(p, 4) == 100 && bslice_ub(p, 5) == 45 &&
 bslice_ub(p, 6) == 112 && bslice_ub(p, 7) == 111 && bslice_ub(p, 8) == 114 &&
 bslice_ub(p, 9) == 116 && bslice_ub(p, 10) == 0) ? 1 : 0;
/// Multicall binary dispatcher: gmc parse port step. params: (acc:int, i:int, p:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_parse_port_step(acc:int, i:int, p:int) -> int =
let stop = acc >> 32 in
stop == 1 ? acc :
let b = bslice_ub(p, i) in
(b < 48 || b > 57) ? ((1 << 32) | (acc & 4294967295)) :
(((acc & 4294967295) * 10) + (b - 48));
/// Multicall binary dispatcher: gmc parse port. params: (p:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_parse_port(p:int) -> int =
let v = iterate(gmc_parse_port_step, 6, 0, p) & 4294967295 in
(v > 0 && v < 65536) ? v : 0;
/// Multicall binary dispatcher: gmc gsd connect loopback. params: (st:int, port:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(socket, connect, close, mmap)
/// [gs multicall] gmc gsd connect loopback. Params: (st, port). Returns: int (negative/non-zero signals contract error).
fn gmc_gsd_connect_loopback(st:int, port:int) -> int =
port <= 0 ? (0 - 1) :
let fd = sys_socket(2, 1, 0) in
fd < 0 ? (0 - 1) :
let s0 = gmc_wr64(st, 170000, 0) in
let s1 = gmc_wr64(s0, 170008, 0) in
let s2 = gmc_wr_b(s1, 170000, 2) in
let s3 = gmc_wr_b(s2, 170001, 0) in
let s4 = gmc_wr_b(s3, 170002, (port >> 8) & 255) in
let s5 = gmc_wr_b(s4, 170003, port & 255) in
let s6 = gmc_wr_b(s5, 170004, 127) in
let s7 = gmc_wr_b(s6, 170005, 0) in
let s8 = gmc_wr_b(s7, 170006, 0) in
let s9 = gmc_wr_b(s8, 170007, 1) in
let rc = sys_connect(fd, s9 + 170000, 16) in
rc == 0 ? fd : (let cl = sys_close(fd) in (0 - 1) + (cl & 0));
/// Multicall binary dispatcher: gmc run mcp. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
/// [gs multicall] gmc run mcp. Params: (st). Returns: int (negative/non-zero signals contract error).
fn gmc_run_mcp(st:int) -> int =
let total = iterate(gmc_read_step, 16, 0, st) in
let s1 = gmc_set(st, 1, total) in
let s2 = gmc_set(s1, 2, 0) in
let processed = iterate(gmc_line_loop_step, 512, 0, s2) in
let sfd_enc = gmc_get(s2, 50) in
let cl = sfd_enc > 0 ? sys_close(sfd_enc - 1) : 0 in
let s3 = gmc_set(s2 + (cl & 0), 50, 0) in
gmc_finish(s3 + (processed & 0), 1, 0);
/// Multicall binary dispatcher: gmc nl put comp. params: (buf:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(time, proc)
effect(time, proc)
/// [gs multicall] gmc nl put comp. Params: (buf). Returns: int (negative/non-zero signals contract error).
fn gmc_nl_put_comp(buf:int) -> int =
let p1 = gmc_wr64(buf, 0, 7810774676920234799) in
let p2 = gmc_wr64(p1, 8, 8315667409632715109) in
let p3 = gmc_wr64(p2, 16, 8027716249287877421) in
let p4 = gmc_wr64(p3, 24, 3978145423027434611) in
let p5 = gmc_wr64(p4, 32, 3846980320749839920) in
let p6 = gmc_wr64(p5, 40, 3473742302574754104) in
let p7 = gmc_wr64(p6, 48, 3616497580306228790) in
let p8 = gmc_wr64(p7, 56, 7306353951076934965) in
let p9 = gmc_wr64(p8, 64, 3760849162563106402) in
let p10 = gmc_wr64(p9, 72, 3761409926394897717) in
let p11 = gmc_wr64(p10, 80, 3978478789745194809) in
let p12 = gmc_wr64(p11, 88, 8030814663588460386) in
let p13 = gmc_wr64(p12, 96, 7165916604501553781) in
let p14 = gmc_wr64(p13, 104, 8386109761109976879) in
let p15 = gmc_wr64(p14, 112, 8532478930839364709) in
let p16 = gmc_wr64(p15, 120, 7305808869231635813) in
let p17 = gmc_wr64(p16, 128, 7308332226908742445) in
let p18 = gmc_wr64(p17, 136, 3348555440025513330) in
gmc_wr64(p18, 144, 6712421);
/// Multicall binary dispatcher: gmc nl put link. params: (buf:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(time, proc)
effect(time, proc)
/// [gs multicall] gmc nl put link. Params: (buf). Returns: int (negative/non-zero signals contract error).
fn gmc_nl_put_link(buf:int) -> int =
let p1 = gmc_wr64(buf, 256, 7810774676920234799) in
let p2 = gmc_wr64(p1, 264, 8315667409632715109) in
let p3 = gmc_wr64(p2, 272, 8027716249287877421) in
let p4 = gmc_wr64(p3, 280, 3978145423027434611) in
let p5 = gmc_wr64(p4, 288, 3846980320749839920) in
let p6 = gmc_wr64(p5, 296, 3473742302574754104) in
let p7 = gmc_wr64(p6, 304, 3616497580306228790) in
let p8 = gmc_wr64(p7, 312, 7306353951076934965) in
let p9 = gmc_wr64(p8, 320, 3760849162563106402) in
let p10 = gmc_wr64(p9, 328, 3761409926394897717) in
let p11 = gmc_wr64(p10, 336, 3978478789745194809) in
let p12 = gmc_wr64(p11, 344, 8030814663588460386) in
let p13 = gmc_wr64(p12, 352, 7165916604501553781) in
let p14 = gmc_wr64(p13, 360, 8386109761109976879) in
let p15 = gmc_wr64(p14, 368, 8532478930839364709) in
let p16 = gmc_wr64(p15, 376, 7166121350005075301) in
let p17 = gmc_wr64(p16, 384, 7956009159175007329) in
let p18 = gmc_wr64(p17, 392, 3348555440025513323) in
gmc_wr64(p18, 400, 6712421);

// pure-GS zero-libc native-linux route for gs_multicall
/// Multicall binary dispatcher: gmc is native linux. params: (p:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_is_native_linux(p:int) -> int =
(bslice_ub(p, 0) == 110 && bslice_ub(p, 1) == 97 && bslice_ub(p, 2) == 116 &&
 bslice_ub(p, 3) == 105 && bslice_ub(p, 4) == 118 && bslice_ub(p, 5) == 101 &&
 bslice_ub(p, 6) == 45 && bslice_ub(p, 7) == 108 && bslice_ub(p, 8) == 105 &&
 bslice_ub(p, 9) == 110 && bslice_ub(p, 10) == 117 && bslice_ub(p, 11) == 120 &&
 bslice_ub(p, 12) == 0) ? 1 : 0;

/// Multicall binary dispatcher: gmc emit nl usage. params: (st:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_nl_usage(st:int) -> int =
let s1 = gmc_o4(st, 117, 115, 97, 103) in
let s2 = gmc_o4(s1, 101, 58, 32, 103) in
let s3 = gmc_o4(s2, 115, 32, 110, 97) in
let s4 = gmc_o4(s3, 116, 105, 118, 101) in
let s5 = gmc_o4(s4, 45, 108, 105, 110) in
let s6 = gmc_o4(s5, 117, 120, 32, 60) in
let s7 = gmc_o4(s6, 115, 114, 99, 62) in
let s8 = gmc_o4(s7, 32, 60, 101, 110) in
let s9 = gmc_o4(s8, 116, 114, 121, 62) in
let s10 = gmc_o4(s9, 32, 60, 111, 117) in
gmc_o3(s10, 116, 62, 10);

/// Multicall binary dispatcher: gmc emit nl err. params: (st:int, code:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_nl_err(st:int, code:int) -> int =
let s1 = gmc_o4(st, 123, 34, 111, 107) in
let s2 = gmc_o4(s1, 34, 58, 102, 97) in
let s3 = gmc_o4(s2, 108, 115, 101, 44) in
let s4 = gmc_o4(s3, 34, 99, 111, 100) in
let s5 = gmc_o3(s4, 101, 34, 58) in
let s6 = gmc_emit_u(s5, code) in
gmc_o2(s6, 125, 10);

/// Multicall binary dispatcher: gmc nl emit u. params: (st:int, v:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_nl_emit_u(st:int, v:int) -> int =
let s1 = v >= 100000 ? gmc_oc(st, 48 + ((v / 100000) % 10)) : st in
let s2 = v >= 10000 ? gmc_oc(s1, 48 + ((v / 10000) % 10)) : s1 in
let s3 = v >= 1000 ? gmc_oc(s2, 48 + ((v / 1000) % 10)) : s2 in
let s4 = v >= 100 ? gmc_oc(s3, 48 + ((v / 100) % 10)) : s3 in
let s5 = v >= 10 ? gmc_oc(s4, 48 + ((v / 10) % 10)) : s4 in
gmc_oc(s5, 48 + (v % 10));

/// Multicall binary dispatcher: gmc emit nl ok. params: (st:int, elf_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_emit_nl_ok(st:int, elf_len:int) -> int =
let s1 = gmc_o4(st, 123, 34, 115, 99) in
let s2 = gmc_o4(s1, 104, 101, 109, 97) in
let s3 = gmc_o4(s2, 34, 58, 34, 103) in
let s4 = gmc_o4(s3, 115, 45, 99, 111) in
let s5 = gmc_o4(s4, 100, 101, 47, 110) in
let s6 = gmc_o4(s5, 97, 116, 105, 118) in
let s7 = gmc_o4(s6, 101, 45, 108, 105) in
let s8 = gmc_o4(s7, 110, 117, 120, 45) in
let s9 = gmc_o4(s8, 101, 120, 101, 99) in
let s10 = gmc_o4(s9, 117, 116, 97, 98) in
let s11 = gmc_o4(s10, 108, 101, 45, 118) in
let s12 = gmc_o4(s11, 49, 34, 44, 34) in
let s13 = gmc_o4(s12, 111, 107, 34, 58) in
let s14 = gmc_o4(s13, 116, 114, 117, 101) in
let s15 = gmc_o4(s14, 44, 34, 109, 111) in
let s16 = gmc_o4(s15, 100, 101, 34, 58) in
let s17 = gmc_o4(s16, 34, 110, 97, 116) in
let s18 = gmc_o4(s17, 105, 118, 101, 95) in
let s19 = gmc_o4(s18, 122, 101, 114, 111) in
let s20 = gmc_o4(s19, 95, 108, 105, 98) in
let s21 = gmc_o4(s20, 99, 34, 44, 34) in
let s22 = gmc_o4(s21, 98, 121, 116, 101) in
let s23 = gmc_o3(s22, 115, 34, 58) in
let s24 = gmc_nl_emit_u(s23, elf_len) in
gmc_o2(s24, 125, 10);

/// Multicall binary dispatcher: gmc nl read step. params: (acc:int, i:int, ctx:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(read)
/// [gs multicall] gmc nl read step. Params: (acc, i, ctx). Returns: int (negative/non-zero signals contract error).
fn gmc_nl_read_step(acc:int, i:int, ctx:int) -> int =
let fd = gmc_rd64(ctx, 0) in
let dst = gmc_rd64(ctx, 8) in
let cap = gmc_rd64(ctx, 16) in
let stop = acc >> 40 in
let n = acc & 1099511627775 in
(stop == 1 || n >= cap) ? acc :
let r = sys_read(fd, dst + n, cap - n) in
r <= 0 ? ((1 << 40) | n) : (n + r);

/// Multicall binary dispatcher: gmc nl read all. params: (fd:int, dst:int, cap:int, ctx:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(read)
/// [gs multicall] gmc nl read all. Params: (fd, dst, cap, ctx). Returns: int (negative/non-zero signals contract error).
fn gmc_nl_read_all(fd:int, dst:int, cap:int, ctx:int) -> int =
let c0 = gmc_wr64(ctx, 0, fd) in
let c1 = gmc_wr64(c0, 8, dst) in
let c2 = gmc_wr64(c1, 16, cap) in
iterate(gmc_nl_read_step, 128, 0, c2) & 1099511627775;

/// Multicall binary dispatcher: gmc nl write step. params: (acc:int, i:int, ctx:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(write)
/// [gs multicall] gmc nl write step. Params: (acc, i, ctx). Returns: int (negative/non-zero signals contract error).
fn gmc_nl_write_step(acc:int, i:int, ctx:int) -> int =
let fd = gmc_rd64(ctx, 0) in
let src = gmc_rd64(ctx, 8) in
let total = gmc_rd64(ctx, 16) in
let stop = acc >> 40 in
let n = acc & 1099511627775 in
(stop == 1 || n >= total) ? acc :
let w = gmc_fx_write(fd, src + n, total - n) in
w <= 0 ? ((1 << 40) | n) : (n + w);

/// Multicall binary dispatcher: gmc nl write all. params: (fd:int, src:int, total:int, ctx:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(write)
/// [gs multicall] gmc nl write all. Params: (fd, src, total, ctx). Returns: int (negative/non-zero signals contract error).
fn gmc_nl_write_all(fd:int, src:int, total:int, ctx:int) -> int =
let c0 = gmc_wr64(ctx, 0, fd) in
let c1 = gmc_wr64(c0, 8, src) in
let c2 = gmc_wr64(c1, 16, total) in
iterate(gmc_nl_write_step, 128, 0, c2) & 1099511627775;

/// Multicall binary dispatcher: gmc nl is idch. params: (c:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_nl_is_idch(c:int) -> int =
((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

/// Multicall binary dispatcher: gmc nl id end step. params: (pos:int, i:int, ctx:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_nl_id_end_step(pos:int, i:int, ctx:int) -> int =
let stop = pos >> 40 in
let cur = pos & 1099511627775 in
let src = gmc_rd64(ctx, 0) in
let slen = gmc_rd64(ctx, 8) in
(stop == 1 || cur >= slen) ? pos :
let c = bslice_ub(src, cur) in
gmc_nl_is_idch(c) == 1 ? (cur + 1) : ((1 << 40) | cur);

/// Multicall binary dispatcher: gmc nl ws step. params: (pos:int, i:int, ctx:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_nl_ws_step(pos:int, i:int, ctx:int) -> int =
let stop = pos >> 40 in
let cur = pos & 1099511627775 in
let src = gmc_rd64(ctx, 0) in
let slen = gmc_rd64(ctx, 8) in
(stop == 1 || cur >= slen) ? pos :
let c = bslice_ub(src, cur) in
(c == 32 || c == 9) ? (cur + 1) : ((1 << 40) | cur);

/// Multicall binary dispatcher: gmc nl eq target step. params: (acc:int, i:int, ctx:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_nl_eq_target_step(acc:int, i:int, ctx:int) -> int =
let stop = acc >> 8 in
let ok = acc & 1 in
let src = gmc_rd64(ctx, 0) in
let ids = gmc_rd64(ctx, 16) in
let idl = gmc_rd64(ctx, 24) in
let tgt = gmc_rd64(ctx, 32) in
stop == 1 ? acc :
i == idl ? (bslice_ub(tgt, i) == 0 ? 257 : 256) :
(bslice_ub(src, ids + i) == bslice_ub(tgt, i) && bslice_ub(tgt, i) != 0) ? ok : 256;

/// Multicall binary dispatcher: gmc nl count arity step. params: (acc:int, i:int, ctx:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_nl_count_arity_step(acc:int, i:int, ctx:int) -> int =
let stop = acc >> 40 in
let cur = (acc >> 16) & 16777215 in
let commas = (acc >> 8) & 255 in
let non_ws = acc & 1 in
let src = gmc_rd64(ctx, 0) in
let slen = gmc_rd64(ctx, 8) in
(stop == 1 || cur >= slen) ? acc :
let c = bslice_ub(src, cur) in
c == 41 ? ((1 << 40) | (cur << 16) | (commas << 8) | non_ws) :
c == 44 ? (((cur + 1) << 16) | ((commas + 1) << 8) | 1) :
(c == 32 || c == 9 || c == 10 || c == 13) ? (((cur + 1) << 16) | (commas << 8) | non_ws) :
(((cur + 1) << 16) | (commas << 8) | 1);

/// Multicall binary dispatcher: gmc nl to eol step. params: (pos:int, i:int, ctx:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_nl_to_eol_step(pos:int, i:int, ctx:int) -> int =
let stop = pos >> 40 in
let cur = pos & 1099511627775 in
let src = gmc_rd64(ctx, 0) in
let slen = gmc_rd64(ctx, 8) in
(stop == 1 || cur >= slen) ? pos :
bslice_ub(src, cur) == 10 ? ((1 << 40) | (cur + 1)) : (cur + 1);

/// Multicall binary dispatcher: gmc nl scan line step. params: (acc:int, i:int, ctx:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_nl_scan_line_step(acc:int, i:int, ctx:int) -> int =
let found = (acc >> 56) & 1 in
let cur = acc & 1099511627775 in
let ord = (acc >> 40) & 65535 in
let src = gmc_rd64(ctx, 0) in
let slen = gmc_rd64(ctx, 8) in
(found == 1 || cur >= slen) ? acc :
let c0 = gmc_wr64(ctx, 40, cur) in
let p0 = iterate(gmc_nl_ws_step, 128, cur, c0) & 1099511627775 in
let is_fn = (p0 + 3 <= slen && bslice_ub(src, p0) == 102 && bslice_ub(src, p0 + 1) == 110 && (bslice_ub(src, p0 + 2) == 32 || bslice_ub(src, p0 + 2) == 9)) ? 1 : 0 in
let next_cur = iterate(gmc_nl_to_eol_step, 1024, p0, c0) & 1099511627775 in
is_fn == 0 ? ((ord << 40) | next_cur) :
let p1 = iterate(gmc_nl_ws_step, 64, p0 + 2, c0) & 1099511627775 in
let p2 = iterate(gmc_nl_id_end_step, 128, p1, c0) & 1099511627775 in
let idl = p2 - p1 in
let p3 = iterate(gmc_nl_ws_step, 64, p2, c0) & 1099511627775 in
(idl <= 0 || p3 >= slen || bslice_ub(src, p3) != 40) ? ((ord << 40) | next_cur) :
let c1 = gmc_wr64(c0, 16, p1) in
let c2 = gmc_wr64(c1, 24, idl) in
let eq = iterate(gmc_nl_eq_target_step, 128, 1, c2) & 1 in
eq == 0 ? (((ord + 1) << 40) | next_cur) :
let ar_acc = iterate(gmc_nl_count_arity_step, 512, (p3 + 1) << 16, c2) in
let arity = (ar_acc & 1) == 0 ? 0 : (((ar_acc >> 8) & 255) + 1) in
let c3 = gmc_wr64(c2, 48, ord) in
let c4 = gmc_wr64(c3, 56, arity) in
((1 << 56) | (ord << 40) | (next_cur + (c4 & 0)));

/// Multicall binary dispatcher: gmc nl find fn. params: (src:int, slen:int, tgt:int, ctx:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_nl_find_fn(src:int, slen:int, tgt:int, ctx:int) -> int =
let c0 = gmc_wr64(ctx, 0, src) in
let c1 = gmc_wr64(c0, 8, slen) in
let c2 = gmc_wr64(c1, 32, tgt) in
let c3 = gmc_wr64(c2, 48, 0) in
let c4 = gmc_wr64(c3, 56, 0) in
let r = iterate(gmc_nl_scan_line_step, 4096, 0, c4) in
(r >> 56) & 1;

/// Multicall binary dispatcher: gmc nl run pipe. params: (bin_ptr:int, in_ptr:int, in_len:int, out_ptr:int, out_cap:int, st:int, ctx:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, wait4, mmap, time, proc, fs_rw, fs_ro, mem)
/// [gs multicall] gmc nl run pipe. Params: (bin_ptr, in_ptr, in_len, out_ptr, out_cap, st, ctx). Returns: int (negative/non-zero signals contract error).
fn gmc_nl_run_pipe(bin_ptr:int, in_ptr:int, in_len:int, out_ptr:int, out_cap:int, st:int, ctx:int) -> int =
let av0 = gmc_wr64(st, 140512, bin_ptr) in
let av1 = gmc_wr64(av0, 140520, 0) in
let ep0 = gmc_wr64(av1, 140608, 0) in
let p1 = gmc_fx_pipe2(ep0 + 140640, 0) in
let p2 = gmc_fx_pipe2(ep0 + 140648, 0) in
(p1 != 0 || p2 != 0) ? (0 - 1) :
let in_r = gmc_rd32(ep0, 140640) & 4294967295 in
let in_w = gmc_rd32(ep0, 140644) & 4294967295 in
let out_r = gmc_rd32(ep0, 140648) & 4294967295 in
let out_w = gmc_rd32(ep0, 140652) & 4294967295 in
let pid = gmc_fx_fork() in
pid < 0 ? (0 - 2) :
pid == 0 ? (
  let d0 = gmc_fx_dup2(in_r, 0) in
  let d1 = gmc_fx_dup2(out_w, 1) in
  let c0 = sys_close(in_r) in
  let c1 = sys_close(in_w) in
  let c2 = sys_close(out_r) in
  let c3 = sys_close(out_w) in
  let ex = gmc_fx_execve(bin_ptr, ep0 + 140512, ep0 + 140608 + ((d0 + d1 + c0 + c1 + c2 + c3) & 0)) in
  gmc_fx_exit(127 + (ex & 0))
) : (
  let c0 = sys_close(in_r) in
  let c1 = sys_close(out_w) in
  let wn = gmc_nl_write_all(in_w, in_ptr, in_len, ctx + ((c0 + c1) & 0)) in
  let c2 = sys_close(in_w) in
  let olen = gmc_nl_read_all(out_r, out_ptr, out_cap, ctx + ((wn + c2) & 0)) in
  let c3 = sys_close(out_r) in
  let w4 = gmc_fx_wait4(pid, ep0 + 140656 + (c3 & 0), 0, 0) in
  let ws = gmc_rd32(ep0 + (w4 & 0), 140656) in
  ((ws & 127) == 0 && ((ws >> 8) & 255) == 0) ? olen : (0 - 3)
);

/// Multicall binary dispatcher: gmc nl main. params: (st:int, src_path:int, entry_ptr:int, out_path:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(openat, close, read, write, pipe2, fork, dup2, execve, exit_group, wait4, mmap, time, proc, fs_rw, fs_ro, mem)
/// [gs multicall] gmc nl main. Params: (st, src_path, entry_ptr, out_path). Returns: int (negative/non-zero signals contract error).
fn gmc_nl_main(st:int, src_path:int, entry_ptr:int, out_path:int) -> int =
let buf = sys_mmap_rw(524288) in
let b1 = gmc_nl_put_comp(buf) in
let b2 = gmc_nl_put_link(b1) in
let ctx = b2 + 512 in
let sfd = gmc_fx_openat(0 - 100, src_path, 131072, 0) in
sfd < 0 ? (let e = gmc_emit_nl_err(st, 10) in gmc_finish(e, 2, 2)) :
let slen = gmc_nl_read_all(sfd, b2 + 65536, 131072, ctx) in
let sc = gmc_fx_close(sfd) in
(slen <= 0) ? (let e = gmc_emit_nl_err(st + (sc & 0), 11) in gmc_finish(e, 2, 2)) :
let found = gmc_nl_find_fn(b2 + 65536, slen, entry_ptr, ctx) in
found != 1 ? (let e = gmc_emit_nl_err(st, 12) in gmc_finish(e, 2, 2)) :
let ord = gmc_rd64(ctx, 48) in
let arity = gmc_rd64(ctx, 56) in
let h0 = gmc_wr64(b2, 65504, slen) in
let h1 = gmc_wr64(h0, 65512, ord) in
let h2 = gmc_wr64(h1, 65520, 0 - 1) in
let h3 = gmc_wr64(h2, 65528, 1) in
let code_len = gmc_nl_run_pipe(h3, h3 + 65504, 32 + slen, h3 + 262144, 65536, st, ctx) in
code_len <= 0 ? (let e = gmc_emit_nl_err(st, 13) in gmc_finish(e, 2, 2)) :
let cw = (code_len + 3) >> 2 in
let cap = 10 + ((code_len + 4096 + 3) >> 2) in
let l0 = gmc_wr64(h3, 262088, cap) in
let l1 = gmc_wr64(l0, 262096, cw) in
let l2 = gmc_wr64(l1, 262104, 0) in
let l3 = gmc_wr64(l2, 262112, arity) in
let l4 = gmc_wr64(l3, 262120, code_len) in
let l5 = gmc_wr64(l4, 262128, 0) in
let l6 = gmc_wr64(l5, 262136, 0) in
let elf_len = gmc_nl_run_pipe(l6 + 256, l6 + 262088, 56 + (cw * 4), l6 + 393216, 65536, st, ctx) in
(elf_len < 64 || bslice_ub(l6, 393216) != 127 || bslice_ub(l6, 393217) != 69 || bslice_ub(l6, 393218) != 76 || bslice_ub(l6, 393219) != 70) ? (let e = gmc_emit_nl_err(st, 14) in gmc_finish(e, 2, 2)) :
let ofd = gmc_fx_openat(0 - 100, out_path, 131649, 493) in
ofd < 0 ? (let e = gmc_emit_nl_err(st, 15) in gmc_finish(e, 2, 2)) :
let ow = gmc_nl_write_all(ofd, l6 + 393216, elf_len, ctx) in
let oc = gmc_fx_close(ofd) in
ow != elf_len ? (let e = gmc_emit_nl_err(st + (oc & 0), 16) in gmc_finish(e, 2, 2)) :
let ok = gmc_emit_nl_ok(st, elf_len) in
gmc_finish(ok, 1, 0);

/// Multicall binary dispatcher: gmc exec driver fwd. params: (st:int, flag_ptr:int, argc:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(execve, exit_group, time, fs_ro, fs_rw, mem)
/// [gs multicall] gmc exec driver fwd. Params: (st, flag_ptr, argc). Returns: int (negative/non-zero signals contract error).
fn gmc_exec_driver_fwd(st:int, flag_ptr:int, argc:int) -> int =
let d = gmc_put_driver_path(st, 140000) in
let av0 = gmc_wr64(d, 140512, st + 140000) in
let av1 = gmc_wr64(av0, 140520, flag_ptr) in
let n = argc > 10 ? 10 : argc in
let av2 = gmc_wr64(av1, 140528, n > 2 ? cli_argv_ptr(2) : 0) in
let av3 = gmc_wr64(av2, 140536, n > 3 ? cli_argv_ptr(3) : 0) in
let av4 = gmc_wr64(av3, 140544, n > 4 ? cli_argv_ptr(4) : 0) in
let av5 = gmc_wr64(av4, 140552, n > 5 ? cli_argv_ptr(5) : 0) in
let av6 = gmc_wr64(av5, 140560, n > 6 ? cli_argv_ptr(6) : 0) in
let av7 = gmc_wr64(av6, 140568, n > 7 ? cli_argv_ptr(7) : 0) in
let av8 = gmc_wr64(av7, 140576, n > 8 ? cli_argv_ptr(8) : 0) in
let av9 = gmc_wr64(av8, 140584, n > 9 ? cli_argv_ptr(9) : 0) in
let av10 = gmc_wr64(av9, 140592, 0) in
let ep0 = gmc_wr64(av10, 140608, 0) in
let rc = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608) in
gmc_fx_exit(rc < 0 ? 127 : 0);


// pure-GS zero-libc cas-run route for gs_multicall: cas-run <src> <cas> [expected_rc]
/// Multicall binary dispatcher: gmc is cas run. params: (p:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_is_cas_run(p:int) -> int =
(bslice_ub(p, 0) == 99 && bslice_ub(p, 1) == 97 && bslice_ub(p, 2) == 115 &&
 bslice_ub(p, 3) == 45 && bslice_ub(p, 4) == 114 && bslice_ub(p, 5) == 117 &&
 bslice_ub(p, 6) == 110 && bslice_ub(p, 7) == 0) ? 1 : 0;

/// Multicall binary dispatcher: gmc cr parse u. params: (p:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_cr_parse_u(p:int) -> int =
let b0 = bslice_ub(p, 0) in
(b0 < 48 || b0 > 57) ? 0 :
let a0 = b0 - 48 in
let b1 = bslice_ub(p, 1) in
(b1 < 48 || b1 > 57) ? a0 :
let a1 = a0 * 10 + (b1 - 48) in
let b2 = bslice_ub(p, 2) in
(b2 < 48 || b2 > 57) ? a1 : a1 * 10 + (b2 - 48);

/// Multicall binary dispatcher: gmc cr mtime ns. params: (st:int, path_ptr:int, sb_off:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(fs_ro)
/// [gs multicall] gmc cr mtime ns. Params: (st, path_ptr, sb_off). Returns: int (negative/non-zero signals contract error).
fn gmc_cr_mtime_ns(st:int, path_ptr:int, sb_off:int) -> int =
let rc = sys_stat(path_ptr, st + sb_off) in
rc != 0 ? (0 - 1) :
let sec = gmc_rd64(st, sb_off + 88) in
let nsec = gmc_rd64(st, sb_off + 96) in
sec * 1000000000 + nsec;

/// Multicall binary dispatcher: gmc cr is stale. params: (st:int, src_ptr:int, cas_ptr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(fs_ro)
/// [gs multicall] gmc cr is stale. Params: (st, src_ptr, cas_ptr). Returns: int (negative/non-zero signals contract error).
fn gmc_cr_is_stale(st:int, src_ptr:int, cas_ptr:int) -> int =
let sm = gmc_cr_mtime_ns(st, src_ptr, 142080) in
sm < 0 ? 2 :
let cm = gmc_cr_mtime_ns(st, cas_ptr, 142336) in
cm < 0 ? 1 :
let csz = gmc_rd64(st, 142336 + 48) in
(csz <= 0 || sm > cm) ? 1 : 0;

/// Multicall binary dispatcher: gmc cr wait rc. params: (st:int, pid:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(wait4)
/// [gs multicall] gmc cr wait rc. Params: (st, pid). Returns: int (negative/non-zero signals contract error).
fn gmc_cr_wait_rc(st:int, pid:int) -> int =
let w = gmc_fx_wait4(pid, st + 141056, 0, 0) in
w != pid ? 127 :
let status = gmc_rd32(st, 141056) in
(status & 127) != 0 ? (128 + (status & 127)) : ((status >> 8) & 255);

/// Multicall binary dispatcher: gmc cr put str cli. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_cr_put_str_cli(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off + 0, 45) in let p1 = gmc_wr_b(p0, off + 1, 45) in
let p2 = gmc_wr_b(p1, off + 2, 99) in let p3 = gmc_wr_b(p2, off + 3, 108) in
let p4 = gmc_wr_b(p3, off + 4, 105) in gmc_wr_b(p4, off + 5, 0);

/// Multicall binary dispatcher: gmc cr put str reg. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_cr_put_str_reg(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off + 0, 45) in let p1 = gmc_wr_b(p0, off + 1, 45) in
let p2 = gmc_wr_b(p1, off + 2, 114) in let p3 = gmc_wr_b(p2, off + 3, 101) in
let p4 = gmc_wr_b(p3, off + 4, 103) in let p5 = gmc_wr_b(p4, off + 5, 105) in
let p6 = gmc_wr_b(p5, off + 6, 111) in let p7 = gmc_wr_b(p6, off + 7, 110) in
let p8 = gmc_wr_b(p7, off + 8, 115) in gmc_wr_b(p8, off + 9, 0);

/// Multicall binary dispatcher: gmc cr put str sca. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_cr_put_str_sca(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off + 0, 45) in let p1 = gmc_wr_b(p0, off + 1, 45) in
let p2 = gmc_wr_b(p1, off + 2, 115) in let p3 = gmc_wr_b(p2, off + 3, 99) in
let p4 = gmc_wr_b(p3, off + 4, 97) in let p5 = gmc_wr_b(p4, off + 5, 108) in
let p6 = gmc_wr_b(p5, off + 6, 97) in let p7 = gmc_wr_b(p6, off + 7, 114) in
let p8 = gmc_wr_b(p7, off + 8, 115) in gmc_wr_b(p8, off + 9, 0);

/// Multicall binary dispatcher: gmc cr put str zero. params: (st:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gmc_cr_put_str_zero(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off + 0, 48) in gmc_wr_b(p0, off + 1, 0);

/// Multicall binary dispatcher: gmc cr compile. params: (st:int, src_ptr:int, cas_ptr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(fork, execve, wait4, exit_group, time, fs_ro, fs_rw, mem)
/// [gs multicall] gmc cr compile. Params: (st, src_ptr, cas_ptr). Returns: int (negative/non-zero signals contract error).
fn gmc_cr_compile(st:int, src_ptr:int, cas_ptr:int) -> int =
let s0 = gmc_put_driver_path(st, 140000) in
let s1 = gmc_put_flag_build(s0, 140128) in
let s2 = gmc_cr_put_str_cli(s1, 140160) in
let s3 = gmc_cr_put_str_reg(s2, 140192) in
let s4 = gmc_cr_put_str_sca(s3, 140224) in
let s5 = gmc_cr_put_str_zero(s4, 140256) in
let a0 = gmc_wr64(s5, 140512, st + 140000) in
let a1 = gmc_wr64(a0, 140520, st + 140128) in
let a2 = gmc_wr64(a1, 140528, src_ptr) in
let a3 = gmc_wr64(a2, 140536, cas_ptr) in
let a4 = gmc_wr64(a3, 140544, st + 140160) in
let a5 = gmc_wr64(a4, 140552, st + 140192) in
let a6 = gmc_wr64(a5, 140560, st + 140256) in
let a7 = gmc_wr64(a6, 140568, st + 140224) in
let a8 = gmc_wr64(a7, 140576, st + 140256) in
let dstr = gmc_cr_put_str_dep(a8, 140288) in
let dn = gmc_get(dstr, 72) in
let d0 = dn >= 1 ? gmc_wr64(gmc_wr64(dstr, 140584, dstr + 140288), 140592, gmc_get(dstr, 68)) : dstr in
let d1 = dn >= 2 ? gmc_wr64(gmc_wr64(d0, 140600, d0 + 140288), 140608, gmc_get(d0, 69)) : d0 in
let d2 = dn >= 3 ? gmc_wr64(gmc_wr64(d1, 140616, d1 + 140288), 140624, gmc_get(d1, 70)) : d1 in
let d3 = dn >= 4 ? gmc_wr64(gmc_wr64(d2, 140632, d2 + 140288), 140640, gmc_get(d2, 71)) : d2 in
let a9 = gmc_wr64(d3, 140584 + dn * 16, 0) in
let e0 = gmc_wr64(a9, 140800, 0) in
let pid = gmc_fx_fork() in
pid < 0 ? 127 :
pid == 0 ? (let rc = gmc_fx_execve(e0 + 140000, e0 + 140512, e0 + 140800) in gmc_fx_exit(rc < 0 ? 127 : 0)) :
gmc_cr_wait_rc(e0, pid);

/// Multicall binary dispatcher: gmc cr run empty. params: (st:int, cas_ptr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(fork, execve, wait4, exit_group, time, fs_ro, fs_rw, mem)
/// [gs multicall] gmc cr run empty. Params: (st, cas_ptr). Returns: int (negative/non-zero signals contract error).
fn gmc_cr_run_empty(st:int, cas_ptr:int) -> int =
let a0 = gmc_wr64(st, 140512, cas_ptr) in
let a1 = gmc_wr64(a0, 140520, 0) in
let e0 = gmc_wr64(a1, 140608, 0) in
let pid = gmc_fx_fork() in
pid < 0 ? 127 :
pid == 0 ? (let rc = gmc_fx_execve(cas_ptr, e0 + 140512, e0 + 140608) in gmc_fx_exit(rc < 0 ? 127 : 0)) :
gmc_cr_wait_rc(e0, pid);

effect(fs_rw)
/// [gs multicall] Atomic POSIX rename wrapper for cas-run temp artifacts. Params: (a, b). Returns: int (0 on success, negative errno on contract error).
fn gmc_cr_rename(a:int, b:int) -> int = sys_rename(a, b);
effect(fs_rw)
/// [gs multicall] POSIX chmod wrapper for compiled cas-run binaries. Params: (p, mode). Returns: int (0 on success, negative errno on contract error).
fn gmc_cr_chmod(p:int, mode:int) -> int = sys_chmod(p, mode);

/// [gs multicall] Compare NUL-terminated C string against up to 8 literal bytes. Params: (a, b0..b7, len). Returns: int (1 if exact match, 0 otherwise).
fn gmc_cr_eq_str(a:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int, len:int) -> int =
(len >= 1 && bslice_ub(a, 0) != b0) ? 0 :
(len >= 2 && bslice_ub(a, 1) != b1) ? 0 :
(len >= 3 && bslice_ub(a, 2) != b2) ? 0 :
(len >= 4 && bslice_ub(a, 3) != b3) ? 0 :
(len >= 5 && bslice_ub(a, 4) != b4) ? 0 :
(len >= 6 && bslice_ub(a, 5) != b5) ? 0 :
(len >= 7 && bslice_ub(a, 6) != b6) ? 0 :
(len >= 8 && bslice_ub(a, 7) != b7) ? 0 :
(bslice_ub(a, len) == 0 ? 1 : 0);

/// [gs multicall] Check whether argv token equals "--atomic". Params: (p). Returns: int (1 if "--atomic", 0 otherwise).
fn gmc_cr_is_atomic(p:int) -> int = gmc_cr_eq_str(p, 45, 45, 97, 116, 111, 109, 105, 99, 8);
/// [gs multicall] Check whether argv token equals "--cmp". Params: (p). Returns: int (1 if "--cmp", 0 otherwise).
fn gmc_cr_is_cmp(p:int) -> int = gmc_cr_eq_str(p, 45, 45, 99, 109, 112, 0, 0, 0, 5);
/// [gs multicall] Check whether argv token equals "--grep". Params: (p). Returns: int (1 if "--grep", 0 otherwise).
fn gmc_cr_is_grep(p:int) -> int = gmc_cr_eq_str(p, 45, 45, 103, 114, 101, 112, 0, 0, 6);
/// Check whether argv pointer equals "--dep".
fn gmc_cr_is_dep(p:int) -> int = gmc_cr_eq_str(p, 45, 45, 100, 101, 112, 0, 0, 0, 5);
/// Write "--dep" flag string into compiler argv buffer.
fn gmc_cr_put_str_dep(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off + 0, 45) in let p1 = gmc_wr_b(p0, off + 1, 45) in
let p2 = gmc_wr_b(p1, off + 2, 100) in let p3 = gmc_wr_b(p2, off + 3, 101) in
let p4 = gmc_wr_b(p3, off + 4, 112) in gmc_wr_b(p4, off + 5, 0);

/// [gs multicall] Iterate step locating NUL terminator up to 511 bytes. Params: (acc, i, p). Returns: int (index with bit 65536 set when terminated).
fn gmc_cr_slen_step(acc:int, i:int, p:int) -> int =
let done = acc & 65536 in
done != 0 ? acc :
bslice_ub(p, i) == 0 ? (i | 65536) : (i + 1);

/// [gs multicall] Bounded C string length (max 511 bytes). Params: (p). Returns: int (length in bytes; saturates at 511 if unterminated).
fn gmc_cr_slen(p:int) -> int =
let r = iterate(gmc_cr_slen_step, 511, 0, p) in
(r & 65535);

/// [gs multicall] Byte-copy step for cas-run derived path construction. Params: (acc, i, st). Returns: int (accumulated state token).
fn gmc_cr_copy_step(acc:int, i:int, st:int) -> int =
let src = gmc_get(st, 60) in
let dst_off = gmc_get(st, 61) in
let s1 = gmc_wr_b(st, dst_off + i, bslice_ub(src, i)) in
acc + (s1 & 0);

/// [gs multicall] Build derived NUL-terminated path with up to 4-byte suffix. Params: (st, dst_off, src_ptr, c0..c3, sfx_len). Returns: int (updated state pointer).
fn gmc_cr_mkpath(st:int, dst_off:int, src_ptr:int, c0:int, c1:int, c2:int, c3:int, sfx_len:int) -> int =
let sl = gmc_cr_slen(src_ptr) in
let s1 = gmc_set(st, 60, src_ptr) in
let s2 = gmc_set(s1, 61, dst_off) in
let xw = iterate(gmc_cr_copy_step, sl, 0, s2) in
let p0 = sfx_len >= 1 ? gmc_wr_b(s2 + (xw & 0), dst_off + sl, c0) : (s2 + (xw & 0)) in
let p1 = sfx_len >= 2 ? gmc_wr_b(p0, dst_off + sl + 1, c1) : p0 in
let p2 = sfx_len >= 3 ? gmc_wr_b(p1, dst_off + sl + 2, c2) : p1 in
let p3 = sfx_len >= 4 ? gmc_wr_b(p2, dst_off + sl + 3, c3) : p2 in
gmc_wr_b(p3, dst_off + sl + sfx_len, 0);

/// [gs multicall] Byte-equality step comparing 4 KiB scratch buffers. Params: (acc, i, st). Returns: int (1 if equal so far, 0 on mismatch).
fn gmc_cr_buf_eq_step(acc:int, i:int, st:int) -> int =
acc != 1 ? 0 :
(bslice_ub(st, 144000 + i) == bslice_ub(st, 148096 + i) ? 1 : 0);

effect(openat, read, close)
/// [gs multicall] Chunked file-compare loop step (4 KiB blocks). Params: (acc, i, st). Returns: int (1 continue, 2 EOF equal, 0 mismatch/read error).
fn gmc_cr_cmp_loop_step(acc:int, i:int, st:int) -> int =
(acc != 1) ? acc :
let f1 = gmc_get(st, 62) in
let f2 = gmc_get(st, 63) in
let n1 = gmc_fx_read(f1, st + 144000, 4096) in
let n2 = gmc_fx_read(f2, st + 148096, 4096) in
(n1 != n2 || n1 < 0) ? 0 :
n1 == 0 ? 2 :
let eq = iterate(gmc_cr_buf_eq_step, n1, 1, st + (i & 0)) in
eq == 1 ? 1 : 0;

effect(openat, read, close)
/// [gs multicall] Compare two files byte-for-byte up to 4 MiB for --cmp determinism check. Params: (st, p1, p2). Returns: int (1 identical, 0 differ/open error).
fn gmc_cr_files_eq(st:int, p1:int, p2:int) -> int =
let f1 = gmc_fx_openat(0 - 100, p1, 131072, 0) in
let f2 = gmc_fx_openat(0 - 100, p2, 131072, 0) in
(f1 < 0 || f2 < 0) ?
(let c1 = f1 >= 0 ? gmc_fx_close(f1) : 0 in let c2 = f2 >= 0 ? gmc_fx_close(f2) : 0 in 0 + ((c1 + c2) & 0)) :
let s1 = gmc_set(st, 62, f1) in
let s2 = gmc_set(s1, 63, f2) in
let res = iterate(gmc_cr_cmp_loop_step, 1024, 1, s2) in
let c1 = gmc_fx_close(f1) in
let c2 = gmc_fx_close(f2) in
(res == 2 ? 1 : 0) + ((c1 + c2) & 0);

/// [gs multicall] Byte-compare step matching needle at current offset. Params: (acc, j, st). Returns: int (1 if matched so far, 0 on mismatch).
fn gmc_cr_match_at_step(acc:int, j:int, st:int) -> int =
acc != 1 ? 0 :
let pos = gmc_get(st, 64) in
let needle = gmc_get(st, 65) in
(bslice_ub(st, 152192 + pos + j) == bslice_ub(needle, j) ? 1 : 0);

/// [gs multicall] Outer substring-scan step over captured stdout buffer. Params: (acc, i, st). Returns: int (1 if needle found, 0 otherwise).
fn gmc_cr_find_step(acc:int, i:int, st:int) -> int =
acc == 1 ? 1 :
let nlen = gmc_get(st, 66) in
let s1 = gmc_set(st, 64, i) in
let m = iterate(gmc_cr_match_at_step, nlen, 1, s1) in
m == 1 ? 1 : 0;

/// [gs multicall] Check whether captured stdout buffer contains NUL-terminated substring. Params: (st, hay_len, needle_ptr). Returns: int (1 found or empty needle, 0 otherwise).
fn gmc_cr_has_substr(st:int, hay_len:int, needle_ptr:int) -> int =
let nlen = gmc_cr_slen(needle_ptr) in
nlen <= 0 ? 1 :
hay_len < nlen ? 0 :
let s1 = gmc_set(st, 65, needle_ptr) in
let s2 = gmc_set(s1, 66, nlen) in
iterate(gmc_cr_find_step, hay_len - nlen + 1, 0, s2);

effect(pipe2, fork, dup2, close, execve, exit_group, read, wait4, time, fs_ro, fs_rw, mem)
/// [gs multicall] Execute CAS binary capturing up to 64 KiB stdout and assert substring match. Params: (st, cas_ptr, needle_ptr). Returns: int (child rc on match, 254 on grep miss, 127 on pipe/fork error).
fn gmc_cr_run_grep(st:int, cas_ptr:int, needle_ptr:int) -> int =
let p_rc = gmc_fx_pipe2(st + 140640, 0) in
p_rc != 0 ? 127 :
let r_fd = gmc_rd32(st, 140640) & 4294967295 in
let w_fd = gmc_rd32(st, 140644) & 4294967295 in
let a0 = gmc_wr64(st, 140512, cas_ptr) in
let a1 = gmc_wr64(a0, 140520, 0) in
let e0 = gmc_wr64(a1, 140608, 0) in
let pid = gmc_fx_fork() in
pid < 0 ? (let xc1 = gmc_fx_close(r_fd) in let xc2 = gmc_fx_close(w_fd) in 127 + ((xc1 + xc2) & 0)) :
pid == 0 ?
(let xc1 = gmc_fx_close(r_fd) in
 let xd1 = gmc_fx_dup2(w_fd, 1) in
 let xc2 = gmc_fx_close(w_fd) in
 let rc = gmc_fx_execve(cas_ptr, e0 + 140512 + ((xc1 + xd1 + xc2) & 0), e0 + 140608) in
 gmc_fx_exit(rc < 0 ? 127 : 0)) :
(let xc2 = gmc_fx_close(w_fd) in
 let n = gmc_fx_read(r_fd, e0 + 152192 + (xc2 & 0), 65536) in
 let xc1 = gmc_fx_close(r_fd) in
 let rrc = gmc_cr_wait_rc(e0 + (xc1 & 0), pid) in
 let s1 = gmc_set(e0, 67, n > 0 ? n : 0) in
 let xok = gmc_cr_has_substr(s1, gmc_get(s1, 67), needle_ptr) in
 xok == 1 ? rrc : 254);

/// [gs multicall] Parse one optional cas-run flag (--atomic, --cmp, --grep, or expected rc). Params: (acc, i, st). Returns: int (updated accumulator).
fn gmc_cr_scan_step(acc:int, i:int, st:int) -> int =
let skip = gmc_get(st, 59) in
skip == 1 ? (let s = gmc_set(st, 59, 0) in acc + (s & 0)) :
let a = cli_argv_ptr(4 + i) in
gmc_cr_is_atomic(a) == 1 ? (let s = gmc_set(st, 55, 1) in acc + (s & 0)) :
gmc_cr_is_cmp(a) == 1 ? (let s = gmc_set(st, 56, 1) in acc + (s & 0)) :
(gmc_cr_is_grep(a) == 1 && 4 + i + 1 < gmc_get(st, 54)) ?
  (let s1 = gmc_set(st, 57, cli_argv_ptr(4 + i + 1)) in let s2 = gmc_set(s1, 59, 1) in acc + (s2 & 0)) :
(gmc_cr_is_dep(a) == 1 && 4 + i + 1 < gmc_get(st, 54) && gmc_get(st, 72) < 4) ?
  (let dn = gmc_get(st, 72) in
   let s1 = gmc_set(st, 68 + dn, cli_argv_ptr(4 + i + 1)) in
   let s2 = gmc_set(s1, 72, dn + 1) in
   let s3 = gmc_set(s2, 59, 1) in acc + (s3 & 0)) :
(bslice_ub(a, 0) >= 48 && bslice_ub(a, 0) <= 57) ? (let s = gmc_set(st, 58, gmc_cr_parse_u(a)) in acc + (s & 0)) :
acc;

/// [gs multicall] Scan all optional cas-run CLI flags starting at idx into state slots 55..58. Params: (st, argc, idx). Returns: int (state pointer).
fn gmc_cr_scan_flags(st:int, argc:int, idx:int) -> int =
argc <= idx ? st :
let s1 = gmc_set(gmc_set(st, 54, argc), 59, 0) in
let w = iterate(gmc_cr_scan_step, argc - idx, 0, s1) in
s1 + (w & 0);

effect(pipe2, fork, dup2, close, execve, exit_group, stat, openat, read, wait4, time, fs_ro, fs_rw, mem)
/// [gs multicall] Entry point for cas-run supporting --atomic, --cmp, --grep, and expected rc. Params: (st, src_ptr, cas_ptr, argc). Returns: int (exits 0 match, 3 build/stat err, 4 rc mismatch, 5 non-det, 6 grep miss).
fn gmc_cas_run_main(st:int, src_ptr:int, cas_ptr:int, argc:int) -> int =
let s0 = gmc_set(gmc_set(gmc_set(gmc_set(gmc_set(st, 55, 0), 56, 0), 57, 0), 58, 0), 72, 0) in
let s1 = gmc_cr_scan_flags(s0, argc, 4) in
let is_atom = gmc_get(s1, 55) in
let is_cmp = gmc_get(s1, 56) in
let grep_ptr = gmc_get(s1, 57) in
let exp_rc = gmc_get(s1, 58) in
let stale = gmc_cr_is_stale(s1, src_ptr, cas_ptr) in
stale == 2 ? gmc_fx_exit(3) :
let build_ok = (stale == 0 && is_cmp == 0) ? 0 :
  (is_cmp == 1 ?
    (let pa = gmc_cr_mkpath(s1, 142592, cas_ptr, 46, 97, 0, 0, 2) in
     let pb = gmc_cr_mkpath(pa, 143104, cas_ptr, 46, 98, 0, 0, 2) in
     let c1 = gmc_cr_compile(pb, src_ptr, pb + 142592) in
     let c2 = c1 == 0 ? gmc_cr_compile(pb, src_ptr, pb + 143104) : 1 in
     (c1 != 0 || c2 != 0) ? 3 :
     gmc_cr_files_eq(pb, pb + 142592, pb + 143104) == 1 ?
       (let xcm = gmc_cr_chmod(pb + 142592, 493) in let rn = gmc_cr_rename(pb + 142592 + (xcm & 0), cas_ptr) in rn == 0 ? 0 : 3) : 5) :
   is_atom == 1 ?
    (let pt = gmc_cr_mkpath(s1, 142592, cas_ptr, 46, 116, 109, 112, 4) in
     let c1 = gmc_cr_compile(pt, src_ptr, pt + 142592) in
     c1 != 0 ? 3 :
     (let xcm = gmc_cr_chmod(pt + 142592, 493) in let rn = gmc_cr_rename(pt + 142592 + (xcm & 0), cas_ptr) in rn == 0 ? 0 : 3)) :
   (let c1 = gmc_cr_compile(s1, src_ptr, cas_ptr) in c1 == 0 ? 0 : 3)) in
build_ok != 0 ? gmc_fx_exit(build_ok) :
let rrc = grep_ptr != 0 ? gmc_cr_run_grep(s1, cas_ptr, grep_ptr) : gmc_cr_run_empty(s1, cas_ptr) in
rrc == 254 ? gmc_fx_exit(6) :
gmc_fx_exit(rrc == exp_rc ? 0 : 4);

effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap, socket, connect, stat, fs_ro, fs_rw, mem)
/// [gs multicall] main. Params: (argc_dummy). Returns: int (negative/non-zero signals contract error).
fn main(argc_dummy:int) -> int =
let argc = cli_argc() + (argc_dummy & 0) in
let st = sys_mmap_rw(262144) in
argc < 2 ? (let s1 = gmc_emit_help(st) in gmc_finish(s1, 1, 0)) :
let cmd_ptr = cli_argv_ptr(1) in
let slot = gmc_parse_cmd(cmd_ptr) in
(gmc_is_native_linux(cmd_ptr) == 1 && argc >= 5) ? gmc_nl_main(st, cli_argv_ptr(2), cli_argv_ptr(3), cli_argv_ptr(4)) :
(gmc_is_native_linux(cmd_ptr) == 1 && argc < 5) ? (let s1 = gmc_emit_nl_usage(st) in gmc_finish(s1, 2, 2)) :
(gmc_is_cas_run(cmd_ptr) == 1 && argc >= 4) ? gmc_cas_run_main(st, cli_argv_ptr(2), cli_argv_ptr(3), argc) :
(gmc_is_cas_run(cmd_ptr) == 1 && argc < 4) ? gmc_fx_exit(2) :
slot == 90 ? (let s1 = gmc_emit_help(st) in gmc_finish(s1, 1, 0)) :
slot == 91 ? (let s1 = gmc_emit_version(st) in gmc_finish(s1, 1, 0)) :
slot == 9 ? (let s_fd = (argc >= 4 && gmc_is_gsd_port_flag(cli_argv_ptr(2)) == 1) ? gmc_gsd_connect_loopback(st, gmc_parse_port(cli_argv_ptr(3))) : (0 - 1) in let s_m = gmc_set(st, 50, s_fd >= 0 ? (s_fd + 1) : 0) in gmc_run_mcp(s_m)) :
(slot == 1 && argc >= 4) ? (let s1 = gmc_new_write_file(st, cli_argv_ptr(2), cli_argv_ptr(3)) in gmc_finish(s1, 1, gmc_get(s1, 28))) :
(slot == 1 && argc == 3 && bslice_ub(cli_argv_ptr(2), 0) == 45 && bslice_ub(cli_argv_ptr(2), 1) == 104) ? (let s1 = gmc_emit_new_usage(st) in gmc_finish(s1, 1, 0)) :
(slot == 1 && argc < 4) ? (let s1 = gmc_emit_new_usage(st) in gmc_finish(s1, 2, 2)) :
(slot == 2 && argc >= 4) ? (let s1 = gmc_put_flag_build(st, 140128) in gmc_exec_driver_fwd(s1, s1 + 140128, argc)) :
(slot == 3 && argc >= 3) ? gmc_exec_direct(st, cli_argv_ptr(2), argc >= 4 ? cli_argv_ptr(3) : 0) :
(slot == 4 && argc >= 3) ? (let s1 = gmc_put_flag_check(st, 140128) in gmc_exec_driver3(s1, s1 + 140128, cli_argv_ptr(2), 0)) :
(slot == 5 && argc >= 3) ? (let s1 = gmc_put_flag_check(st, 140128) in gmc_exec_driver3(s1, s1 + 140128, cli_argv_ptr(2), 0)) :
(slot == 6 && argc >= 5 && gmc_is_sym_query(cli_argv_ptr(2)) == 1) ? (let s1 = gmc_put_flag_query(st, 140128) in gmc_exec_driver3(s1, s1 + 140128, cli_argv_ptr(3), cli_argv_ptr(4))) :
(slot == 6 && argc >= 3) ? gmc_exec_symstore(st, cli_argv_ptr(2), argc >= 4 ? cli_argv_ptr(3) : 0, argc >= 5 ? cli_argv_ptr(4) : 0, argc >= 6 ? cli_argv_ptr(5) : 0) :
(slot == 7 && argc >= 3) ? (let s1 = gmc_cas_lookup(st, cli_argv_ptr(2)) in gmc_finish(s1, 1, gmc_get(s1, 28))) :
(slot == 8 && argc >= 3) ? (let s1 = gmc_put_flag_doctor(st, 140128) in gmc_exec_driver3(s1, s1 + 140128, cli_argv_ptr(2), 0)) :
(slot == 10 && argc >= 3) ? (let s1 = gmc_put_flag_check(st, 140128) in let s2 = gmc_put_seed_path(s1, 140160) in gmc_exec_driver3(s2, s2 + 140128, s2 + 140160, 0)) :
slot == 11 ? (let s1 = gmo_handle_spec_cli(st) in gmc_finish(s1, 1, 0)) :
(slot == 12 && argc >= 3) ? (let s1 = gmo_scan_file(st, cli_argv_ptr(2), 0, 0, 0) in gmc_finish(s1, 1, gmc_get(s1, 28))) :
(slot == 13 && argc >= 4) ? (let s1 = gmo_handle_hole_cli(st, cli_argv_ptr(2), cli_argv_ptr(3)) in gmc_finish(s1, 1, gmc_get(s1, 28))) :
(slot == 14 && argc >= 3) ? (let s1 = gmo_run_normalize_json(st, cli_argv_ptr(2)) in let clen = gmc_get(s1, 15) in let rc = gmc_get(s1, 18) in let w = clen > 0 ? sys_write(1, s1 + 141024, clen) : 0 in sys_exit(rc + (w & 0))) :
(slot == 15 && argc >= 3) ? (let s1 = gmo_handle_verify_laws_cli(st, cli_argv_ptr(2)) in gmc_finish(s1, 1, gmc_get(s1, 28))) :
slot >= 1 && slot <= 15 ? (let s1 = gmc_emit_cmd_ok(st, cmd_ptr, slot) in gmc_finish(s1, 1, 0)) :
let s1 = gmc_emit_unknown(st) in gmc_finish(s1, 2, 211);
