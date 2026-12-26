let p25 = gmc_wr_b(p24, off+25, 32) in
gmc_wr_b(p25, off+26, 0);
fn gmo_put_pure_eval_sfx(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 41) in
let p1 = gmc_wr_b(p0, off+1, 59) in
let p2 = gmc_wr_b(p1, off+2, 10) in
gmc_wr_b(p2, off+3, 0);
fn gmo_put_pure_law_sfx(st:int, off:int) -> int =
let p0 = gmc_wr_b(st, off+0, 41) in
let p1 = gmc_wr_b(p0, off+1, 32) in
let p2 = gmc_wr_b(p1, off+2, 61) in
let p3 = gmc_wr_b(p2, off+3, 61) in
let p4 = gmc_wr_b(p3, off+4, 32) in
let p5 = gmc_wr_b(p4, off+5, 49) in
let p6 = gmc_wr_b(p5, off+6, 32) in
let p7 = gmc_wr_b(p6, off+7, 63) in
let p8 = gmc_wr_b(p7, off+8, 32) in
let p9 = gmc_wr_b(p8, off+9, 48) in
let p10 = gmc_wr_b(p9, off+10, 32) in
let p11 = gmc_wr_b(p10, off+11, 58) in
let p12 = gmc_wr_b(p11, off+12, 32) in
let p13 = gmc_wr_b(p12, off+13, 49) in
let p14 = gmc_wr_b(p13, off+14, 59) in
let p15 = gmc_wr_b(p14, off+15, 10) in
gmc_wr_b(p15, off+16, 0);
effect(unlinkat)
fn gmo_wipe_file(st:int, path_ptr:int) -> int =
let rc = sys_unlinkat(0 - 100, path_ptr, 0) in
st + (rc & 0);
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_capture_det_compile_diag(st:int, src_ptr:int, out_ptr:int, timeout_ms:int) -> int =
let d0 = gmo_resolve_seed_path(st, 140000) in
let d1 = gmo_put_flag_compile(d0, 147600) in
let d2 = gmo_put_flag_diag_json(d1, 147648) in
let av0 = gmc_wr64(d2, 140512, d2 + 140000) in
let av1 = gmc_wr64(av0, 140520, av0 + 147600) in
let av2 = gmc_wr64(av1, 140528, src_ptr) in
let av3 = gmc_wr64(av2, 140536, out_ptr) in
let av4 = gmc_wr64(av3, 140544, av3 + 147648) in
let av5 = gmc_wr64(av4, 140552, 0) in
let ep0 = gmc_wr64(av5, 140608, 0) in
let p_rc = gmc_fx_pipe2(ep0 + 140640, 0) in
p_rc != 0 ? (let s1 = gmc_set(ep0, 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 125)) :
let r_fd = gmc_rd32(ep0, 140640) & 4294967295 in
let w_fd = gmc_rd32(ep0, 140644) & 4294967295 in
let pid = gmc_fx_fork() in
pid < 0 ?
(let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd + (c1 & 0)) in
let s1 = gmc_set(ep0 + (c2 & 0), 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 126)) :
pid == 0 ?
(let d_1 = gmc_fx_dup2(w_fd, 1) in let d_2 = gmc_fx_dup2(w_fd, 2) in
let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd) in
let ex = gmc_fx_execve(ep0 + 140000, ep0 + 140512, ep0 + 140608 + ((d_1 + d_2 + c1 + c2) & 0)) in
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
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_fallback_diag_mcp(st:int, cs:int, tm2:int, sym_ptr:int, aptr:int, is_law:int) -> int =
let s_chk = gmo_put_harness_chk_gs(cs, 152560) in
let s_pfx = gmo_put_pure_eval_pfx(s_chk, 152600) in
let s_sfx = is_law == 1 ? gmo_put_pure_law_sfx(s_pfx, 152640) : gmo_put_pure_eval_sfx(s_pfx, 152640) in
let u1 = gmo_append_cstr(s_sfx, tm2, s_sfx + 152600) in
let u2 = gmo_append_cstr(s_sfx, u1, sym_ptr) in
let u3 = gmo_append_b(s_sfx, u2, 40) in
let u4 = gmo_append_cstr(s_sfx, u3, aptr) in
let u5 = gmo_append_cstr(s_sfx, u4, s_sfx + 152640) in
let wfd = sys_openat(0 - 100, s_sfx + 152560, 577, 420) in
wfd < 0 ? cs :
(let s2 = gmc_set(s_sfx, 32, u5) in
let s3 = gmc_set(s2, 38, wfd) in
let wn = iterate(gmo_write_harness_step, 16, 0, s3) in
let wc = sys_close(wfd + (wn & 0)) in
let cs2 = gmo_capture_det_compile_diag(s3 + (wc & 0), s3 + 152560, s3 + 148200, 5000) in
gmc_get(cs2, 18) != 0 ? cs2 : cs);
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_emit_and_wipe_harness(st:int) -> int =
let e = gmc_emit_cap_response(st) in
let w1 = gmo_wipe_file(e, e + 148160) in
let w2 = gmo_wipe_file(w1, w1 + 148200) in
gmo_wipe_file(w2, w2 + 152560);
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_run_harness_mcp(st:int, path_ptr:int, has_sym:int, sym_ptr:int, has_args:int, args_ptr:int, has_mock:int, mock_ptr:int, is_law:int) -> int =
let hgs = gmo_put_harness_gs(st, 148160) in
let helf = gmo_put_harness_elf(hgs, 148200) in
let hchk = gmo_put_harness_chk_gs(helf, 152560) in
let s_pfx = gmo_put_eval_pfx(hchk, 148240) in
let s_sfx = is_law == 1 ? gmo_put_law_sfx(s_pfx, 148360) : gmo_put_eval_sfx(s_pfx, 148360) in
let s_za = gmo_put_zero_arg(s_sfx, 148392) in
let rfd = sys_openat(0 - 100, path_ptr, 0, 0) in
rfd < 0 ? gmc_emit_cap_response(gmo_capture_compile_harness(s_za, path_ptr, s_za + 148200, 5000)) :
let s0 = gmc_set(s_za, 32, rfd) in
let s1 = gmc_set(s0, 33, 0) in
let total0 = iterate(gmo_read_file_step, 32, 0, s1) in
let rc0 = sys_close(rfd) in
let tm0 = has_mock == 1 ? gmo_append_b(s1 + (rc0 & 0), total0, 10) : (total0 + (rc0 & 0)) in
let tm1 = has_mock == 1 ? gmo_append_cstr(s1, tm0, mock_ptr) : tm0 in
let tm2 = has_mock == 1 ? gmo_append_b(s1, tm1, 10) : tm1 in
let t1 = has_sym == 1 ? gmo_append_cstr(s1, tm2, s1 + 148240) : tm2 in
let t2 = has_sym == 1 ? gmo_append_cstr(s1, t1, sym_ptr) : t1 in
let t3 = has_sym == 1 ? gmo_append_b(s1, t2, 40) : t2 in
let aptr = has_args == 1 ? args_ptr : (s1 + 148392) in
let t4 = has_sym == 1 ? gmo_append_cstr(s1, t3, aptr) : t3 in
let t5 = has_sym == 1 ? gmo_append_cstr(s1, t4, s1 + 148360) : t4 in
let wfd = sys_openat(0 - 100, s1 + 148160, 577, 420) in
wfd < 0 ? (let s_err = gmc_set(s1, 15, 0) in let s_e2 = gmc_set(s_err, 23, 0) in gmc_emit_cap_response(gmc_set(s_e2, 18, 125))) :
let s2 = gmc_set(s1, 32, t5) in
let s3 = gmc_set(s2, 38, wfd) in
let wn = iterate(gmo_write_harness_step, 16, 0, s3) in
let wc = sys_close(wfd + (wn & 0)) in
let cs = gmo_capture_compile_harness(s3 + (wc & 0), s3 + 148160, s3 + 148200, 5000) in
gmc_get(cs, 18) != 0 ?
gmo_emit_and_wipe_harness(has_sym == 1 ? gmo_fallback_diag_mcp(cs, cs, tm2, sym_ptr, aptr, is_law) : cs) :
gmo_emit_and_wipe_harness(gmo_capture_bin(cs, cs + 148200, 2000));

effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_capture_v2(st:int, f1:int, a1:int, a2:int, f2:int, timeout_ms:int) -> int =
let d = gmo_resolve_seed_path(st, 140000) in
let av0 = gmc_wr64(d, 140512, st + 140000) in
let av1 = gmc_wr64(av0, 140520, f1) in
let av2 = gmc_wr64(av1, 140528, a1) in
let av3 = gmc_wr64(av2, 140536, a2) in
let av4 = gmc_wr64(av3, 140544, f2) in
let av5 = gmc_wr64(av4, 140552, 0) in
let ep0 = gmc_wr64(av5, 140608, 0) in
let p_rc = gmc_fx_pipe2(ep0 + 140640, 0) in
p_rc != 0 ? (let s1 = gmc_set(ep0, 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 125)) :
let r_fd = gmc_rd32(ep0, 140640) & 4294967295 in
let w_fd = gmc_rd32(ep0, 140644) & 4294967295 in
let pid = gmc_fx_fork() in
pid < 0 ?
(let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd + (c1 & 0)) in
let s1 = gmc_set(ep0 + (c2 & 0), 15, 0) in let s2 = gmc_set(s1, 23, 0) in gmc_set(s2, 18, 126)) :
pid == 0 ?
(let d1 = gmc_fx_dup2(w_fd, 1) in let d2 = gmc_fx_dup2(w_fd, 2) in
let c1 = sys_close(r_fd) in let c2 = sys_close(w_fd) in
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
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_run_check_json(st:int, path_ptr:int) -> int =
let s0 = gmo_put_flag_compile(st, 147600) in
let s1 = gmo_put_tmp_chk_elf(s0, 147616) in
let s2 = gmo_put_flag_diag_json(s1, 147648) in
gmo_capture_v2(s2, s2 + 147600, path_ptr, s2 + 147616, s2 + 147648, 5000);
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_run_normalize_json(st:int, path_ptr:int) -> int =
let s0 = gmo_put_flag_normalize(st, 147600) in
let s1 = gmo_put_flag_json(s0, 147616) in
gmo_capture_v2(s1, s1 + 147600, path_ptr, s1 + 147616, 0, 5000);
fn gmo_is_law_line(st:int, off:int, llen:int) -> int =
(llen >= 4 && gmo_sb(st, off) == 108 && gmo_sb(st, off+1) == 97 && gmo_sb(st, off+2) == 119 && gmo_sb(st, off+3) == 32) ? 1 : 0;
fn gmo_is_eff_line(st:int, off:int, llen:int) -> int =
(llen >= 7 && gmo_sb(st, off) == 101 && gmo_sb(st, off+1) == 102 && gmo_sb(st, off+2) == 102 && gmo_sb(st, off+3) == 101 && gmo_sb(st, off+4) == 99 && gmo_sb(st, off+5) == 116 && gmo_sb(st, off+6) == 40) ? 1 : 0;
fn gmo_law_scan_step(acc:int, i:int, st:int) -> int =
let pos = gmc_get(st, 33) in
let total = gmc_get(st, 32) in
pos >= total ? acc :
let rem = total - pos in
let cap = rem > 512 ? 512 : rem in
let nl = iterate(gmo_find_nl_step, cap, 0 - 1, st) in
let endp = nl < 0 ? (pos + cap) : nl in
let llen = endp - pos in
let s1 = gmo_is_law_line(st, pos, llen) == 1 ? gmc_set(st, 36, gmc_get(st, 36) + 1) : st in
let s2 = gmo_is_eff_line(s1, pos, llen) == 1 ? gmc_set(s1, 37, gmc_get(s1, 37) + 1) : s1 in
let nextp = (endp < total && gmo_sb(s2, endp) == 10) ? (endp + 1) : endp in
let s3 = gmc_set(s2, 33, nextp) in
acc + 1 + (s3 & 0);
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_handle_verify_laws_core(st:int, path_ptr:int) -> int =
let fd = sys_openat(0 - 100, path_ptr, 0, 0) in
fd < 0 ? (let s1 = gmo_run_check_json(st, path_ptr) in gmc_set(s1, 28, 1)) :
let s0 = gmc_set(st, 32, fd) in
let s1 = gmc_set(s0, 33, 0) in
let total = iterate(gmo_read_file_step, 32, 0, s1) in
let cl = sys_close(fd) in
let s2 = gmc_set(s1 + (cl & 0), 32, total) in
let s3 = gmc_set(s2, 33, 0) in
let s4 = gmc_set(s3, 36, 0) in
let s5 = gmc_set(s4, 37, 0) in
let n = iterate(gmo_law_scan_step, 2048, 0, s5) in
let laws = gmc_get(s5 + (n & 0), 36) in
let effs = gmc_get(s5, 37) in
let s6 = gmo_run_check_json(s5, path_ptr) in
let s7 = gmc_set(s6, 36, laws) in
let s8 = gmc_set(s7, 37, effs) in
gmc_set(s8, 28, gmc_get(s8, 18));
fn gmo_emit_cap_esc_byte(st:int, b:int) -> int =
b == 34 ? gmo_o2(st, 92, 34) :
b == 92 ? gmo_o2(st, 92, 92) :
b == 10 ? gmo_o2(st, 92, 110) :
b == 13 ? st :
b == 9 ? gmo_o2(st, 92, 116) :
(b < 32 ? gmo_oc(st, 32) : gmo_oc(st, b));
fn gmo_emit_cap_esc_step(st:int, i:int, cap_len:int) -> int =
i >= cap_len ? st : gmo_emit_cap_esc_byte(st, gmc_ub(st, 141024 + i));
fn gmo_emit_laws_json(st:int, is_mcp:int) -> int =
let s0 = is_mcp == 1 ? gmo_emit_ok_pfx(st) : st in
let s1 = gmc_set(s0, 34, is_mcp) in
let s2 = gmo_o4(s1, 123, 34, 111, 107) in
let s3 = gmo_o2(s2, 34, 58) in
let rc = gmc_get(s3, 18) in
let s4 = rc == 0 ? gmo_o4(s3, 116, 114, 117, 101) : (let x = gmo_o4(s3, 102, 97, 108, 115) in gmo_oc(x, 101)) in
let s5 = gmo_o4(s4, 44, 34, 108, 97) in
let s6 = gmo_o4(s5, 119, 115, 34, 58) in
let s7 = gmc_emit_u(s6, gmc_get(s6, 36)) in
let s8 = gmo_o4(s7, 44, 34, 101, 102) in
let s9 = gmo_o4(s8, 102, 101, 99, 116) in
let s10 = gmo_o3(s9, 115, 34, 58) in
let s11 = gmc_emit_u(s10, gmc_get(s10, 37)) in
let s12 = gmo_o4(s11, 44, 34, 114, 99) in
let s13 = gmo_o2(s12, 34, 58) in
let s14 = gmc_emit_u(s13, rc) in
let s15 = gmo_o4(s14, 44, 34, 100, 105) in
let s16 = gmo_o4(s15, 97, 103, 34, 58) in
let s17 = gmo_oc(s16, 34) in
let clen = gmc_get(s17, 15) in
let s18 = iterate(gmo_emit_cap_esc_step, clen > 4096 ? 4096 : clen, s17, clen) in
let s19 = gmo_o2(s18, 34, 125) in
let s20 = gmc_set(s19, 34, 0) in
is_mcp == 1 ? gmo_emit_ok_sfx(s20) : gmc_oc(s20, 10);
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_handle_verify_laws_mcp(st:int, path_ptr:int, has_sym:int, sym_ptr:int, has_args:int, args_ptr:int, has_mock:int, mock_ptr:int) -> int =
gmo_run_harness_mcp(st, path_ptr, has_sym, sym_ptr, has_args, args_ptr, has_mock, mock_ptr, 1);
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_handle_verify_laws_cli(st:int, path_ptr:int) -> int =
gmo_emit_laws_json(gmo_handle_verify_laws_core(st, path_ptr), 0);
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_handle_normalize_mcp(st:int, path_ptr:int) -> int =
gmc_emit_cap_response(gmo_run_normalize_json(st, path_ptr));
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_handle_eval_mcp(st:int, path_ptr:int, has_sym:int, sym_ptr:int, has_args:int, args_ptr:int, has_mock:int, mock_ptr:int) -> int =
gmo_run_harness_mcp(st, path_ptr, has_sym, sym_ptr, has_args, args_ptr, has_mock, mock_ptr, 0);
effect(pipe2, fork, dup2, close, execve, exit_group, read, openat, wait4, kill, nanosleep, time, mmap)
fn gmo_handle_check_auto_mcp(st:int, path_ptr:int) -> int =
gmo_is_gs_ext(path_ptr) == 1 ? gmc_emit_cap_response(gmo_run_check_json(st, path_ptr)) :
(let s0 = gmc_put_flag_check(st, 140128) in gmc_emit_cap_response(gmc_capture_driver3(s0, s0 + 140128, path_ptr, 0, 5000)));

fn gmo_agg_step(acc:int, i:int, codes_buf:int) -> int =
let c = gmc_ub(codes_buf, i) in
let passed = (acc >> 16) & 65535 in
let failed = (acc >> 32) & 65535 in
let total = acc & 65535 in
c == 0 ? ((failed << 32) | ((passed + 1) << 16) | (total + 1)) :
         (((failed + 1) << 32) | (passed << 16) | (total + 1));
fn gmo_batch_impact_aggregate(codes_buf:int, count:int) -> int =
(count < 0 || count > 256) ? (0 - 1) :
iterate(gmo_agg_step, count, 0, codes_buf);
fn gmo_copy_bytes_step(st:int, i:int, spec:int) -> int =
let dst = spec >> 32 in
let src = spec & 4294967295 in
gmc_wr_b(st, dst + i, gmc_ub(st, src + i));
fn gmo_copy_cstr_step(st:int, i:int, spec:int) -> int =
let dst = spec >> 32 in
let src = spec & 4294967295 in
let b = gmc_ub(st, src + i) in
b == 0 ? st : gmc_wr_b(st, dst + i, b);
fn gmo_imp_find_nl_step(acc:int, i:int, st:int) -> int =
acc >= 0 ? acc :
let p = gmc_get(st, 45) + i in
gmc_ub(st, 163840 + p) == 10 ? p : acc;
fn gmo_imp_is_summary(st:int, pos:int, llen:int) -> int =
(llen >= 9 &&
 gmc_ub(st, 163840 + pos + 0) == 71 &&
 gmc_ub(st, 163840 + pos + 1) == 83 &&
 gmc_ub(st, 163840 + pos + 2) == 95 &&
 gmc_ub(st, 163840 + pos + 3) == 73 &&
 gmc_ub(st, 163840 + pos + 4) == 77 &&
 gmc_ub(st, 163840 + pos + 5) == 80 &&
 gmc_ub(st, 163840 + pos + 6) == 95 &&
 gmc_ub(st, 163840 + pos + 7) == 79 &&
 gmc_ub(st, 163840 + pos + 8) == 75) ? 1 : 0;
fn gmo_imp_tok_step(acc:int, i:int, st:int) -> int =
let stop = acc >> 32 in
stop == 1 ? acc :
let pos = gmc_get(st, 45) in
let b = gmc_ub(st, 163840 + pos + i) in
(b == 0 || b == 32 || b == 9 || b == 10 || b == 13) ? ((1 << 32) | (acc & 65535)) :
let w = gmc_wr_b(st, 168320 + i, b) in
((0 << 32) | (i + 1)) + (w & 0);
fn gmo_imp_eq_step(acc:int, i:int, st:int) -> int =
acc == 0 ? 0 : (gmc_ub(st, 168320 + i) == gmc_ub(st, 168640 + i) ? 1 : 0);
fn gmo_imp_paths_eq(st:int, dlen:int, tlen:int) -> int =
dlen != tlen ? 0 : iterate(gmo_imp_eq_step, dlen, 1, st);
effect(openat, read, write, close)
fn gmo_imp_copy_fd_step(st:int, i:int, fd_in:int) -> int =
let fd_out = gmc_get(st, 49) in
let n = sys_read(fd_in, st + 172032, 4096) in
n <= 0 ? st :
let w = sys_write(fd_out, st + 172032, n) in
st + (w & 0);
effect(openat, read, write, close)
fn gmo_imp_append_file(st:int, fd_out:int, path_ptr:int) -> int =
let fd_in = sys_openat(0 - 100, path_ptr, 0, 0) in
fd_in < 0 ? (0 - 1) :
let s0 = gmc_set(st, 49, fd_out) in
let s1 = iterate(gmo_imp_copy_fd_step, 32, s0, fd_in) in
let cl = sys_close(fd_in) in
0 + ((s1 + cl) & 0);
effect(openat, read, write, close, unlinkat)
fn gmo_imp_build_pair(st:int, tgt_ptr:int, dep_ptr:int, out_ptr:int) -> int =
let fd = sys_openat(0 - 100, out_ptr, 577, 420) in
fd < 0 ? (0 - 1) :
let r1 = gmo_imp_append_file(st, fd, tgt_ptr) in
let nl = gmc_wr_b(st, 172032, 10) in
let wn = sys_write(fd, nl + 172032, 1) in
let r2 = gmo_imp_append_file(nl, fd, dep_ptr) in
let cl = sys_close(fd) in
(r1 < 0 || r2 < 0) ? (let u = gmo_wipe_file(nl, out_ptr) in (0 - 1) + ((wn + cl + u) & 0)) : (0 + ((wn + cl) & 0));
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap, unlinkat)
fn gmo_imp_check_one(st:int, dlen:int) -> int =
let tlen = gmc_get(st, 47) in
let is_self = gmo_imp_paths_eq(st, dlen, tlen) in
is_self == 1 ? (let cs = gmo_run_check_json(st, st + 168320) in gmc_get(cs, 18) == 0 ? 0 : 1) :
let s_chk = gmo_put_harness_chk_gs(st, 152560) in
let pr = gmo_imp_build_pair(s_chk, s_chk + 168640, s_chk + 168320, s_chk + 152560) in
pr < 0 ? 1 :
let cs = gmo_run_check_json(s_chk, s_chk + 152560) in
let rc = gmc_get(cs, 18) in
let w = gmo_wipe_file(cs, cs + 152560) in
(rc == 0 ? 0 : 1) + (w & 0);
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap, unlinkat)
fn gmo_imp_batch_step(st:int, i:int, dummy:int) -> int =
let pos = gmc_get(st, 45) in
let total = gmc_get(st, 44) in
pos >= total ? st :
let rem = total - pos in
let cap = rem > 512 ? 512 : rem in
let nl = iterate(gmo_imp_find_nl_step, cap, 0 - 1, st) in
let endp = nl < 0 ? (pos + cap) : nl in
let llen = endp - pos in
let nextp = (endp < total && gmc_ub(st, 163840 + endp) == 10) ? (endp + 1) : endp in
let skip = (llen == 0 || gmo_imp_is_summary(st, pos, llen) == 1) ? 1 : 0 in
skip == 1 ? gmc_set(st, 45, nextp) :
let cnt = gmc_get(st, 46) in
cnt >= 64 ? gmc_set(st, 45, nextp) :
let tcap = llen > 255 ? 255 : llen in
let tok = iterate(gmo_imp_tok_step, tcap, 0, st) in
let dlen = tok & 65535 in
let s0 = gmc_wr_b(st, 168320 + dlen, 0) in
dlen == 0 ? gmc_set(s0, 45, nextp) :
let code = gmo_imp_check_one(s0, dlen) in
let s1 = gmc_wr_b(s0, 168000 + cnt, code) in
let s2 = gmc_set(s1, 46, cnt + 1) in
gmc_set(s2, 45, nextp);
fn gmo_imp_emit_u_cap(st:int, pos:int, v:int) -> int =
v == 0 ? (let s1 = gmc_wr_b(st, 141024 + pos, 48) in pos + 1 + (s1 & 0)) :
v >= 100 ? (let d0 = v / 100 in let r0 = v - d0 * 100 in let d1 = r0 / 10 in let d2 = r0 - d1 * 10 in let s1 = gmc_wr_b(st, 141024 + pos, 48 + d0) in let s2 = gmc_wr_b(s1, 141024 + pos + 1, 48 + d1) in let s3 = gmc_wr_b(s2, 141024 + pos + 2, 48 + d2) in pos + 3 + (s3 & 0)) :
v >= 10 ? (let d0 = v / 10 in let d1 = v - d0 * 10 in let s1 = gmc_wr_b(st, 141024 + pos, 48 + d0) in let s2 = gmc_wr_b(s1, 141024 + pos + 1, 48 + d1) in pos + 2 + (s2 & 0)) :
(let s1 = gmc_wr_b(st, 141024 + pos, 48 + v) in pos + 1 + (s1 & 0));
fn gmo_imp_append_summary(st:int, base:int, tot:int, pass:int, fail:int) -> int =
let p = 141024 + base in
let s0 = gmc_wr_b(st, p+0, 71) in
let s1 = gmc_wr_b(s0, p+1, 83) in
let s2 = gmc_wr_b(s1, p+2, 95) in
let s3 = gmc_wr_b(s2, p+3, 66) in
let s4 = gmc_wr_b(s3, p+4, 65) in
let s5 = gmc_wr_b(s4, p+5, 84) in
let s6 = gmc_wr_b(s5, p+6, 67) in
let s7 = gmc_wr_b(s6, p+7, 72) in
let s8 = gmc_wr_b(s7, p+8, 95) in
let s9 = gmc_wr_b(s8, p+9, 73) in
let s10 = gmc_wr_b(s9, p+10, 77) in
let s11 = gmc_wr_b(s10, p+11, 80) in
let s12 = gmc_wr_b(s11, p+12, 32) in
let s13 = gmc_wr_b(s12, p+13, 116) in
let s14 = gmc_wr_b(s13, p+14, 111) in
let s15 = gmc_wr_b(s14, p+15, 116) in
let s16 = gmc_wr_b(s15, p+16, 61) in
let k1 = gmo_imp_emit_u_cap(s16, base + 17, tot) in
let q1 = 141024 + k1 in
let t0 = gmc_wr_b(s16, q1+0, 32) in
let t1 = gmc_wr_b(t0, q1+1, 112) in
let t2 = gmc_wr_b(t1, q1+2, 97) in
let t3 = gmc_wr_b(t2, q1+3, 115) in
let t4 = gmc_wr_b(t3, q1+4, 115) in
let t5 = gmc_wr_b(t4, q1+5, 61) in
let k2 = gmo_imp_emit_u_cap(t5, k1 + 6, pass) in
let q2 = 141024 + k2 in
let u0 = gmc_wr_b(t5, q2+0, 32) in
let u1 = gmc_wr_b(u0, q2+1, 102) in
let u2 = gmc_wr_b(u1, q2+2, 97) in
let u3 = gmc_wr_b(u2, q2+3, 105) in
let u4 = gmc_wr_b(u3, q2+4, 108) in
let u5 = gmc_wr_b(u4, q2+5, 61) in
let k3 = gmo_imp_emit_u_cap(u5, k2 + 6, fail) in
let q3 = 141024 + k3 in
let f0 = gmc_wr_b(u5, q3, 10) in
(k3 + 1) + (f0 & 0);
fn gmo_gsd_copy_code_step(st:int, i:int, spec:int) -> int =
let dst = spec >> 32 in
let src = spec & 4294967295 in
gmc_wr_b(st, dst + i, gmc_ub(st, src + i));
effect(read, write, close, mmap, time, proc)
fn gmo_gsd_batch_impact_transport(st:int, sock_fd:int, codes_buf:int, count:int) -> int =
(count < 0 || count > 256) ? (0 - 1) :
sock_fd < 0 ? gmo_batch_impact_aggregate(codes_buf, count) :
let tx = 169216 in
let rx = 169600 in
let s0 = gmc_wr_b(st, tx + 0, 71) in
let s1 = gmc_wr_b(s0, tx + 1, 83) in
let s2 = gmc_wr_b(s1, tx + 2, 68) in
let s3 = gmc_wr_b(s2, tx + 3, 49) in
let s4 = gmc_wr_b(s3, tx + 4, 4) in
let s5 = gmc_wr_b(s4, tx + 5, 0) in
let s6 = gmc_wr_b(s5, tx + 6, (count >> 8) & 255) in
let s7 = gmc_wr_b(s6, tx + 7, count & 255) in
let s8 = iterate(gmo_gsd_copy_code_step, count, s7, ((tx + 8) << 32) | (codes_buf - st)) in
let flen = 8 + count in
let wr = sys_write(sock_fd, s8 + tx, flen) in
wr != flen ? (let cl = sys_close(sock_fd) in let z = gmc_set(s8, 50, 0) in gmo_batch_impact_aggregate(codes_buf + ((cl + z) & 0), count)) :
let rr = sys_read(sock_fd, s8 + rx, 24) in
rr != 24 ? (let cl = sys_close(sock_fd) in let z = gmc_set(s8, 50, 0) in gmo_batch_impact_aggregate(codes_buf + ((cl + z) & 0), count)) :
let mag_ok = (gmc_ub(s8, rx + 0) == 71 && gmc_ub(s8, rx + 1) == 83 &&
              gmc_ub(s8, rx + 2) == 68 && gmc_ub(s8, rx + 3) == 49) ? 1 : 0 in
let op_ok = gmc_ub(s8, rx + 4) == 4 ? 1 : 0 in
let st_be = (gmc_ub(s8, rx + 8) << 24) | (gmc_ub(s8, rx + 9) << 16) |
            (gmc_ub(s8, rx + 10) << 8) | gmc_ub(s8, rx + 11) in
(mag_ok == 0 || op_ok == 0 || st_be != 0) ? (0 - 1) :
let a0 = gmc_ub(s8, rx + 16) | (gmc_ub(s8, rx + 17) << 8) |
         (gmc_ub(s8, rx + 18) << 16) | (gmc_ub(s8, rx + 19) << 24) in
let a1 = gmc_ub(s8, rx + 20) | (gmc_ub(s8, rx + 21) << 8) |
         (gmc_ub(s8, rx + 22) << 16) | (gmc_ub(s8, rx + 23) << 24) in
a0 | (a1 << 32);
effect(pipe2, fork, dup2, close, execve, exit_group, read, write, openat, wait4, kill, nanosleep, time, mmap, unlinkat)
fn gmo_handle_impact_batch_mcp(st:int, has_store:int) -> int =
let s0 = gmc_capture_impact(st, has_store, 5000) in
gmc_get(s0, 18) != 0 ? gmc_emit_cap_response(s0) :
let clen0 = gmc_get(s0, 15) in
let clen = clen0 > 4096 ? 4096 : clen0 in
let s1 = iterate(gmo_copy_bytes_step, clen, s0, (163840 << 32) | 141024) in
let tlen0 = gmc_clen(s1 + 145120) in
let tlen = tlen0 > 255 ? 255 : tlen0 in
let s2 = iterate(gmo_copy_cstr_step, tlen, s1, (168640 << 32) | 145120) in
let s3 = gmc_wr_b(s2, 168640 + tlen, 0) in
let s4 = gmc_set(s3, 44, clen) in
let s5 = gmc_set(s4, 45, 0) in
let s6 = gmc_set(s5, 46, 0) in
let s7 = gmc_set(s6, 47, tlen) in
let s8 = iterate(gmo_imp_batch_step, 64, s7, 0) in
let cnt = gmc_get(s8, 46) in
let sfd_enc = gmc_get(s8, 50) in
let sfd = sfd_enc > 0 ? (sfd_enc - 1) : (0 - 1) in
let agg = gmo_gsd_batch_impact_transport(s8, sfd, s8 + 168000, cnt) in
let tot = agg < 0 ? 0 : (agg & 65535) in
let pass = agg < 0 ? 0 : ((agg >> 16) & 65535) in
let fail = agg < 0 ? 1 : ((agg >> 32) & 65535) in
let s_elf = gmo_put_tmp_chk_elf(s8, 147616) in
let s_w = gmo_wipe_file(s_elf, s_elf + 147616) in
let s9 = iterate(gmo_copy_bytes_step, clen, s_w, (141024 << 32) | 163840) in
let nlen = gmo_imp_append_summary(s9, clen, tot, pass, fail) in
let s10 = gmc_set(s9, 15, nlen) in
let s11 = gmc_set(s10, 18, fail == 0 ? 0 : 1) in
let s12 = gmc_set(s11, 23, 0) in
gmc_emit_cap_response(s12);
