// std/gs_multicall.gs — Contour 3 multicall CLI + `gs mcp` JSON-RPC 2.0 server.
// Compose: cat std/gmc_core.gs std/gmc_oracle.gs std/gmc_mcp.gs std/gs_multicall.gs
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
fn gmc_emit_version(st:int) -> int =
let s1 = gmc_o4(st, 103, 115, 45, 109) in
let s2 = gmc_o4(s1, 117, 108, 116, 105) in
let s3 = gmc_o4(s2, 99, 97, 108, 108) in
let s4 = gmc_o4(s3, 32, 48, 46, 49) in
gmc_o3(s4, 46, 48, 10);
effect(mmap, read, write, exit_group)
fn gmc_finish(st:int, fd:int, rc:int) -> int =
let len = gmc_get(st, 0) in
let w = len > 0 ? sys_write(fd, st + 69632, len) : 0 in
sys_exit(rc + (w & 0));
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
fn gmc_is_sym_query(p:int) -> int =
(gmc_ub(p, 0) == 113 && gmc_ub(p, 1) == 117 && gmc_ub(p, 2) == 101 &&
gmc_ub(p, 3) == 114 && gmc_ub(p, 4) == 121 && gmc_ub(p, 5) == 0) ? 1 : 0;
effect(execve, exit_group)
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
effect(openat, close, mmap)
fn gmc_cas_lookup(st:int, name_ptr:int) -> int =
let s0 = gmc_put_cas_dir(st, 146000) in
let s1 = gmc_set(s0, 11, name_ptr) in
let s2 = gmc_set(s1, 27, 146036) in
let c = iterate(gmc_copy_cstr_step, 128, 0, s2) in
let fd = gmc_fx_openat(0 - 100, s2 + 146000 + (c & 0), 0, 0) in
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
effect(openat, write, close, mmap)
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
let fd = gmc_fx_openat(0 - 100, name_ptr, 577, 420) in
let wr = fd >= 0 ? gmc_fx_write(fd, t40 + 146500, 41) : 0 in
let cl = fd >= 0 ? gmc_fx_close(fd) : 0 in
let s1 = gmc_emit_new_ok(t40 + ((wr + cl) & 0), kind_ptr, name_ptr) in
gmc_set(s1, 28, (fd >= 0 && wr == 41) ? 0 : 1);
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, mmap)
fn gmc_run_mcp(st:int) -> int =
let total = iterate(gmc_read_step, 16, 0, st) in
let s1 = gmc_set(st, 1, total) in
let s2 = gmc_set(s1, 2, 0) in
let processed = iterate(gmc_line_loop_step, 512, 0, s2) in
gmc_finish(s2 + (processed & 0), 1, 0);
fn gmc_put_test_all_path(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 46) in let p1 = gmc_wr_b(p0, off+1, 103) in let p2 = gmc_wr_b(p1, off+2, 115) in let p3 = gmc_wr_b(p2, off+3, 45) in let p4 = gmc_wr_b(p3, off+4, 99) in let p5 = gmc_wr_b(p4, off+5, 97) in let p6 = gmc_wr_b(p5, off+6, 99) in let p7 = gmc_wr_b(p6, off+7, 104) in let p8 = gmc_wr_b(p7, off+8, 101) in let p9 = gmc_wr_b(p8, off+9, 47) in let p10 = gmc_wr_b(p9, off+10, 99) in let p11 = gmc_wr_b(p10, off+11, 97) in let p12 = gmc_wr_b(p11, off+12, 115) in let p13 = gmc_wr_b(p12, off+13, 47) in let p14 = gmc_wr_b(p13, off+14, 103) in let p15 = gmc_wr_b(p14, off+15, 115) in let p16 = gmc_wr_b(p15, off+16, 95) in let p17 = gmc_wr_b(p16, off+17, 116) in let p18 = gmc_wr_b(p17, off+18, 101) in let p19 = gmc_wr_b(p18, off+19, 115) in let p20 = gmc_wr_b(p19, off+20, 116) in let p21 = gmc_wr_b(p20, off+21, 95) in let p22 = gmc_wr_b(p21, off+22, 97) in let p23 = gmc_wr_b(p22, off+23, 108) in let p24 = gmc_wr_b(p23, off+24, 108) in let p25 = gmc_wr_b(p24, off+25, 46) in let p26 = gmc_wr_b(p25, off+26, 101) in let p27 = gmc_wr_b(p26, off+27, 108) in let p28 = gmc_wr_b(p27, off+28, 102) in gmc_wr_b(p28, off+29, 0);
fn gmc_put_flag_selftest(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 45) in let p1 = gmc_wr_b(p0, off+1, 45) in let p2 = gmc_wr_b(p1, off+2, 115) in let p3 = gmc_wr_b(p2, off+3, 101) in let p4 = gmc_wr_b(p3, off+4, 108) in let p5 = gmc_wr_b(p4, off+5, 102) in let p6 = gmc_wr_b(p5, off+6, 116) in let p7 = gmc_wr_b(p6, off+7, 101) in let p8 = gmc_wr_b(p7, off+8, 115) in let p9 = gmc_wr_b(p8, off+9, 116) in gmc_wr_b(p9, off+10, 0);
fn gmc_is_test_all_flag(p:int) -> int =
(gmc_ub(p, 0) == 45 && gmc_ub(p, 1) == 45 && (
  (gmc_ub(p, 2) == 97 && gmc_ub(p, 3) == 108 && gmc_ub(p, 4) == 108 && gmc_ub(p, 5) == 0) ||
  (gmc_ub(p, 2) == 100 && gmc_ub(p, 3) == 114 && gmc_ub(p, 4) == 121) ||
  (gmc_ub(p, 2) == 115 && gmc_ub(p, 3) == 101 && gmc_ub(p, 4) == 108) ||
  (gmc_ub(p, 2) == 108 && gmc_ub(p, 3) == 97 && gmc_ub(p, 4) == 110) ||
  (gmc_ub(p, 2) == 115 && gmc_ub(p, 3) == 116 && gmc_ub(p, 4) == 100) ||
  (gmc_ub(p, 2) == 101 && gmc_ub(p, 3) == 102 && gmc_ub(p, 4) == 102) ||
  (gmc_ub(p, 2) == 97 && gmc_ub(p, 3) == 114 && gmc_ub(p, 4) == 101)
)) ? 1 : 0;
effect(execve, exit_group)
fn gmc_exec_test_all(st:int, a1:int, a2:int) -> int =
let d = gmc_put_test_all_path(st, 140000) in
let av0 = gmc_wr64(d, 140512, st + 140000) in
let av1 = gmc_wr64(av0, 140520, a1) in
let av2 = gmc_wr64(av1, 140528, a2) in
let av3 = gmc_wr64(av2, 140536, 0) in
let ep0 = gmc_wr64(av3, 140608, 0) in
let rc = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608) in
gmc_fx_exit(rc < 0 ? 127 : 0);
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, mmap)
fn main(argc_dummy:int) -> int =
let argc = cli_argc() + (argc_dummy & 0) in
let st = sys_mmap_rw(262144) in
argc < 2 ? (let s1 = gmc_emit_help(st) in gmc_finish(s1, 1, 0)) :
let cmd_ptr = cli_argv_ptr(1) in
let slot = gmc_parse_cmd(cmd_ptr) in
slot == 90 ? (let s1 = gmc_emit_help(st) in gmc_finish(s1, 1, 0)) :
slot == 91 ? (let s1 = gmc_emit_version(st) in gmc_finish(s1, 1, 0)) :
slot == 9 ? gmc_run_mcp(st) :
(slot == 1 && argc >= 4) ? (let s1 = gmc_new_write_file(st, cli_argv_ptr(2), cli_argv_ptr(3)) in gmc_finish(s1, 1, gmc_get(s1, 28))) :
(slot == 1 && argc == 3 && gmc_ub(cli_argv_ptr(2), 0) == 45 && gmc_ub(cli_argv_ptr(2), 1) == 104) ? (let s1 = gmc_emit_new_usage(st) in gmc_finish(s1, 1, 0)) :
(slot == 1 && argc < 4) ? (let s1 = gmc_emit_new_usage(st) in gmc_finish(s1, 2, 2)) :
(slot == 2 && argc >= 4) ? (let s1 = gmc_put_flag_build(st, 140128) in gmc_exec_driver3(s1, s1 + 140128, cli_argv_ptr(2), cli_argv_ptr(3))) :
(slot == 3 && argc >= 3) ? gmc_exec_direct(st, cli_argv_ptr(2), argc >= 4 ? cli_argv_ptr(3) : 0) :
(slot == 4 && argc < 3) ? (let s1 = gmc_put_flag_selftest(st, 140128) in gmc_exec_test_all(s1, s1 + 140128, 0)) :
(slot == 4 && argc >= 3 && gmc_is_test_all_flag(cli_argv_ptr(2)) == 1) ? gmc_exec_test_all(st, cli_argv_ptr(2), argc >= 4 ? cli_argv_ptr(3) : 0) :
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
slot >= 1 && slot <= 13 ? (let s1 = gmc_emit_cmd_ok(st, cmd_ptr, slot) in gmc_finish(s1, 1, 0)) :
let s1 = gmc_emit_unknown(st) in gmc_finish(s1, 2, 211);
