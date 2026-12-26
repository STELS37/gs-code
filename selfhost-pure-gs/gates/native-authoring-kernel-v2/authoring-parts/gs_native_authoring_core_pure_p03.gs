fn ce_append_cstr(dst:int, cap:int, pos_p:int, s:int, scr:int) -> int =
  let sl = cstr_len(s, scr) in
  let p = rd64le(pos_p, 0) in
  let cp = (p + sl > cap) ? (cap - p) : sl in
  let _c = (cp > 0) ? copy_bytes(s, dst + p, cp, scr) : 0 in
  wr64le(pos_p, 0, p + cp) + (_c & 0);
fn format_ce1line(dst:int, fn_s:int, args_s:int, act_s:int, cl_s:int, raw:int, sp:int, scr:int) -> int =
  let pp = scr + 192 in
  let _p0 = wr64le(pp, 0, 0) in
  let _a1 = ce_append_cstr(raw, 512, pp + (_p0 & 0), fn_s, scr) in
  let p1 = rd64le(pp, 0) in
  let _a2 = (p1 < 512) ? (let _w = wr_b(raw, p1, 40) in wr64le(pp, 0, p1 + 1) + (_w & 0)) : 0 in
  let _a3 = ce_append_cstr(raw, 512, pp + ((_a1 + _a2) & 0), args_s, scr) in
  let _a4 = (rd64le(pp, 0) + 5 <= 512) ? (let _c = copy_bytes(sp + 1280, raw + rd64le(pp, 0), 5, scr) in wr64le(pp, 0, rd64le(pp, 0) + 5) + (_c & 0)) : 0 in
  let _a5 = ce_append_cstr(raw, 512, pp + ((_a3 + _a4) & 0), act_s, scr) in
  let _a6 = (rd64le(pp, 0) + 10 <= 512) ? (let _c = copy_bytes(sp + 1288, raw + rd64le(pp, 0), 10, scr) in wr64le(pp, 0, rd64le(pp, 0) + 10) + (_c & 0)) : 0 in
  let _a7 = ce_append_cstr(raw, 512, pp + ((_a5 + _a6) & 0), cl_s, scr) in
  let rlen = rd64le(pp, 0) + (_a7 & 0) in
  let _sn = (rlen > 0) ? iterate(ce_strip_nl_step, rlen, wr64le(wr64le(wr64le(scr, 0, 0), 8, rlen), 16, raw)) : 0 in
  (rlen <= 160) ? (let _c = copy_bytes(raw, dst, rlen, scr + (_sn & 0)) in rlen + (_c & 0)) :
  (let _h = copy_bytes(raw, dst, 96, scr + (_sn & 0)) in
   let _d1 = wr_b(dst, 96, 46) in let _d2 = wr_b(dst, 97, 46) in let _d3 = wr_b(dst, 98, 46) in
   let _t = copy_bytes(raw + (rlen - 61), dst + 99, 61, scr) in
   160 + ((_h + _d1 + _d2 + _d3 + _t) & 0));

effect(read)
fn read_all_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let got = rd64le(st, 24) in let cap = rd64le(st, 32) in
   (got >= cap) ? wr64le(st, 0, 1) :
   (let r = fx_read(rd64le(st, 8), rd64le(st, 16) + got, cap - got) in
    (r <= 0) ? wr64le(st, 0, (r == 0) ? 1 : 2) : wr64le(st, 24, got + r)));

effect(openat, read, close, fstat)
fn read_input_file(path:int, buf:int, stat_buf:int, len_out:int, scr:int) -> int =
  let is_stdin = (ub(path, 0) == 45 && ub(path, 1) == 0) ? 1 : 0 in
  let fd = (is_stdin != 0) ? 0 : fx_openat(0 - 100, path, 655360, 0) in
  (fd < 0) ? 4 :
  (let fs_bad = (is_stdin != 0) ? 0 :
     ((fx_fstat(fd, stat_buf) != 0) ? 4 :
      (let mode = rd32le(stat_buf, 24) in
       let sz = rd64le(stat_buf, 48) in
       ((mode & 61440) != 32768 || sz < 0) ? 4 :
       ((sz > 65536) ? 5 : 0))) in
   (fs_bad != 0) ? (let _cl = (fd != 0) ? fx_close(fd) : 0 in fs_bad + (_cl & 0)) :
   (let rf = iterate(read_all_step, 1024, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, 65536)) in
    let st = rd64le(rf, 0) in let tot = rd64le(rf, 24) in
    let extra = (st == 1 && tot == 65536) ? fx_read(fd, scr + 48, 1) : 0 in
    let _cl = (fd != 0) ? fx_close(fd + (extra & 0)) : 0 in
    (st != 1) ? (4 + (_cl & 0)) :
    (extra > 0) ? (5 + (_cl & 0)) :
    (let _z = wr_b(buf, tot, 0) in let _l = wr64le(len_out, 0, tot) in 0 + ((_cl + _z + _l) & 0))));

fn emit_fix_step(st:int, i:int) -> int =
  let fc = rd64le(st, 0) in (i >= fc) ? st :
  (let g = rd64le(st, 8) in let sp = g_sp(g) in
   let fe = g_fixes(g) + i * 288 in
   let kid = rd64le(fe, 0) in
   let _cm = (i > 0) ? out_putc(g, 44) : 0 in
   let _o0 = out_putc(g, 123 + (_cm & 0)) in
   let _o1 = json_emit_kv_str(g, sp + 856, 4, sp + kind_off(kid), kind_len(kid)) in
   let _o2 = out_putc(g, 44) in
   let _o3 = json_emit_kv_i64(g, sp + 864, 6, rd64le(fe, 8)) in
   let _o4 = out_putc(g, 44) in
   let _o5 = json_emit_kv_str(g, sp + 872, 6, fe + 32, rd64le(fe, 16)) in
   let _o6 = out_putc(g, 44) in
   let _o7 = json_emit_kv_str(g, sp + 880, 5, fe + 160, rd64le(fe, 24)) in
   let _o8 = out_putc(g, 44) in
   let _o9 = json_emit_kv_str(g, sp + 888, 11, sp + 2456, 38) in
   let _o10 = out_putc(g, 125) in
   st + ((_o0 + _o1 + _o2 + _o3 + _o4 + _o5 + _o6 + _o7 + _o8 + _o9 + _o10) & 0));

effect(write)
fn run_json_output(g:int, sha:int, err_id:int, af_used:int, elapsed_us:int, det_mode:int) -> int =
  let sp = g_sp(g) in let scr = g_scr(g) in
  let hex = sha + 640 in
  let _sh = sha256_hex(g_cur(g), g_len(g), hex, sha, scr) in
  let _r0 = out_reset(g + (_sh & 0)) in
  let _0 = out_putc(g, 123 + (_r0 & 0)) in
  let _1 = json_emit_kv_str(g, sp + 776, 6, sp + 784, 29) in
  let _2 = out_put(g, sp + 1056, 6) in
  let _3 = (err_id != 0) ? out_put(g, sp + 1072, 5) : out_put(g, sp + 1064, 4) in
  let _4 = out_putc(g, 44) in
  let _5 = json_emit_kv_str(g, sp + 816, 5, sp + 824, 7) in
  let _6 = out_putc(g, 44) in
  let _7 = json_emit_kv_str(g, sp + 840, 12, hex, 64) in
  let _8 = (af_used != 0) ?
    (let _a0 = out_put(g, sp + 1080, 23) in
     let fc = g_fixc(g) in
     let _af = (fc > 0) ? iterate(emit_fix_step, fc, wr64le(wr64le(scr + 3200, 0, fc), 8, g + (_a0 & 0))) : 0 in
     let _a1 = out_put(g + ((_a0 + _af) & 0), sp + 1104, 2) in
     let _a2 = json_emit_kv_str(g + (_a1 & 0), sp + 904, 6, g_cur(g), g_len(g)) in
     out_putc(g + (_a2 & 0), 125)) : 0 in
  let _9 = out_put(g, sp + 1112, 16) in
  let _10 = (err_id != 0) ?
    (let _d0 = out_putc(g, 123) in
     let _d1 = json_emit_kv_str(g, sp + 912, 8, sp + 928, 5) in
     let _d2 = out_putc(g, 44) in
     let ec_p = (err_id == 1) ? (sp + 744) : (sp + 760) in
     let ec_l = (err_id == 1) ? 14 : 12 in
     let _d3 = json_emit_kv_str(g, sp + 936, 4, ec_p, ec_l) in
     let _d4 = out_putc(g, 44) in
     let _d5 = json_emit_kv_str(g, sp + 944, 7, sp + 952, 60) in
     out_putc(g, 125 + ((_d0 + _d1 + _d2 + _d3 + _d4 + _d5) & 0))) : 0 in
  let _11 = out_put(g, sp + 1104, 2) in
  let _12 = json_emit_kv_i64(g, sp + 1016, 9, (det_mode != 0) ? 0 : elapsed_us) in
  let _13 = out_putc(g, 125) in
  let _14 = out_putc(g, 10) in
  let _w = w_all(1, g_out(g), g_opos(g) + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14) & 0), scr) in
  ((err_id != 0) ? 1 : 0) + (_w & 0);

// Selftest (6/6)
fn t1_check_step(st:int, i:int) -> int =
  let m = rd64le(st, 0) in
  let bad = (i >= 16 && i < 31 && ub(m, i) != 32) ? 1 : ((i >= 33 && ub(m, i) != 32) ? 1 : 0) in
  (bad != 0) ? wr64le(st, 8, 0) : st;
fn load_test_src(g:int, src_p:int, slen:int) -> int =
  let _c = copy_bytes(src_p, g_cur(g), slen, g_scr(g)) in
  let _z = wr_b(g_cur(g), slen, 0) in
  wr64le(g, 16, slen) + ((_c + _z) & 0);

effect(write)
fn run_selftest(g:int, ce_buf:int, ce_raw:int) -> int =
  let sp = g_sp(g) in let scr = g_scr(g) in
  // T1
  let _t1m = mask_strings_and_comments(sp + 1344, 42, g_mask(g), scr) in
  let t1_ok = rd64le(iterate(t1_check_step, 42, wr64le(wr64le(scr + 3200, 0, g_mask(g) + (_t1m & 0)), 8, 1)), 8) in
  // T2
  let _l2 = load_test_src(g, sp + 1392, 56) in
  let _a2 = run_autofix(g + (_l2 & 0), 40) in
  let t2_ok = (check_residual_error(g + (_a2 & 0)) == 0 && g_fixc(g) >= 2) ? 1 : 0 in
  // T3
  let _l3 = load_test_src(g, sp + 1456, 139) in
  let _a3 = run_autofix(g + (_l3 & 0), 40) in
  let t3_ok = (check_residual_error(g + (_a3 & 0)) == 0) ? 1 : 0 in
  // T4
  let _l4 = load_test_src(g, sp + 1600, 109) in
  let _a4 = run_autofix(g + (_l4 & 0), 40) in
  let t4_ok = (check_residual_error(g + (_a4 & 0)) != 0) ? 1 : 0 in
  // T5
  let _l5 = load_test_src(g, sp + 1712, 69) in
  let _a5 = run_autofix(g + (_l5 & 0), 40) in
  let t5_ok = (check_residual_error(g + (_a5 & 0)) != 0) ? 1 : 0 in
  // T6
  let cel = format_ce1line(ce_buf, sp + 1784, sp + 1800, sp + 1816, sp + 1824, ce_raw, sp, scr) in
  let t6_ok = (cel == 160 && ub(ce_buf, 96) == 46 && ub(ce_buf, 97) == 46 && ub(ce_buf, 98) == 46) ? 1 : 0 in
  let passed = t1_ok + t2_ok + t3_ok + t4_ok + t5_ok + t6_ok in
  let _o0 = out_reset(g) in
  let _o1 = out_put(g, sp + 1304, 20) in
  let _o2 = out_put_i64(g, passed) in
  let _o3 = out_putc(g, 47) in
  let _o4 = out_put_i64(g, 6) in
  let _o5 = (passed == 6) ? out_put(g, sp + 1328, 6) : out_put(g, sp + 1336, 6) in
  let _w = w_all(1, g_out(g), g_opos(g) + ((_o0 + _o1 + _o2 + _o3 + _o4 + _o5) & 0), scr) in
  ((passed == 6) ? 0 : 1) + (_w & 0);

// CLI argument parser state in ast:
//  0: i, 8: argc, 16: sp, 24: scr, 32: selftest, 40: autofix, 48: json, 56: det,
//  64: mask_only, 72: max_passes, 80: input_path, 88: ce_mode, 96: ce_i, 104: err
fn parse_args_step(st:int, _k:int) -> int =
  (rd64le(st, 104) != 0 || rd64le(st, 32) != 0 || rd64le(st, 88) != 0) ? st :
  (let i = rd64le(st, 0) in let ac = rd64le(st, 8) in
   (i >= ac) ? st :
   (let sp = rd64le(st, 16) in let scr = rd64le(st, 24) in
    let a = cli_argv_ptr(i) in
    (cstr_eq_lit(a, sp + 0, 10, scr) != 0) ?
      wr64le(wr64le(st, 32, 1), 0, i + 1) :
    (cstr_eq_lit(a, sp + 16, 9, scr) != 0) ?
      wr64le(wr64le(st, 40, 1), 0, i + 1) :
    (cstr_eq_lit(a, sp + 32, 6, scr) != 0) ?
      wr64le(wr64le(st, 48, 1), 0, i + 1) :
    (cstr_eq_lit(a, sp + 40, 15, scr) != 0) ?
      wr64le(wr64le(st, 56, 1), 0, i + 1) :
    (cstr_eq_lit(a, sp + 56, 11, scr) != 0) ?
      wr64le(wr64le(st, 64, 1), 0, i + 1) :
    (cstr_eq_lit(a, sp + 72, 12, scr) != 0) ?
      ((i + 1 >= ac || parse_u32(cli_argv_ptr(i + 1), st + 72, scr) == 0) ?
        wr64le(st, 104, 3) : wr64le(st, 0, i + 2)) :
    (cstr_eq_lit(a, sp + 88, 9, scr) != 0) ?
      ((i + 4 >= ac) ? wr64le(st, 104, 3) : wr64le(wr64le(st, 88, 1), 96, i)) :
    (ub(a, 0) == 45 && ub(a, 1) != 0) ? wr64le(st, 104, 3) :
    (rd64le(st, 80) != 0) ? wr64le(st, 104, 3) :
      wr64le(wr64le(st, 80, a), 0, i + 1)));

effect(mmap, openat, read, write, close, fstat, clock_gettime, exit_group)
fn main() -> int =
  let mem = fx_mmap(524288) in
  (mem < 0) ? fx_exit(3) :
  (let g = mem + 424448 in
   let stat_buf = mem + 424704 in
   let t0 = mem + 424960 in
   let t1 = mem + 424992 in
   let sha = mem + 425024 in
   let ce_buf = mem + 426048 in
   let ce_raw = mem + 426304 in
   let scr = mem + 426816 in
   let sp = mem + 430912 in
   let ast = mem + 447296 in
   let _g0 = wr64le(g, 0, mem) in
   let _g1 = wr64le(g, 8, mem + 66048) in
   let _g2 = wr64le(g, 16, 0) in
   let _g3 = wr64le(g, 24, 0) in
   let _g4 = wr64le(g, 32, 0) in
   let _g5 = wr64le(g, 40, 0) in
   let _g6 = wr64le(g, 48, mem + 132096) in
   let _g7 = wr64le(g, 56, mem + 198144) in
   let _g8 = wr64le(g, 64, mem + 264192) in
   let _g9 = wr64le(g, 72, 0) in
   let _g10 = wr64le(g, 80, 131072) in
   let _g11 = wr64le(g, 88, mem + 403456) in
   let _g12 = wr64le(g, 96, mem + 421888) in
   let _g13 = wr64le(g, 104, scr) in
   let _g14 = wr64le(g, 112, sp) in
   let _g15 = wr64le(g, 120, 0) in
   let _is = init_strings(sp) in
   let ac = cli_argc() in
   let _a0 = wr64le(ast, 0, 1) in let _a1 = wr64le(ast, 8, ac) in
   let _a2 = wr64le(ast, 16, sp) in let _a3 = wr64le(ast, 24, scr) in
   let _a4 = wr64le(ast, 32, 0) in let _a5 = wr64le(ast, 40, 0) in
   let _a6 = wr64le(ast, 48, 0) in let _a7 = wr64le(ast, 56, 0) in
   let _a8 = wr64le(ast, 64, 0) in let _a9 = wr64le(ast, 72, 40) in
   let _a10 = wr64le(ast, 80, 0) in let _a11 = wr64le(ast, 88, 0) in
   let _a12 = wr64le(ast, 96, 0) in let _a13 = wr64le(ast, 104, 0) in
   let gd = _g0 + _g1 + _g2 + _g3 + _g4 + _g5 + _g6 + _g7 + _g8 + _g9 + _g10 + _g11 + _g12 + _g13 + _g14 + _g15 + _is in
   let ad = _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7 + _a8 + _a9 + _a10 + _a11 + _a12 + _a13 in
   let af = (ac > 1) ? iterate(parse_args_step, ac, ast + ((gd + ad) & 0)) : (ast + ((gd + ad) & 0)) in
   (rd64le(af, 104) != 0) ? fx_exit(rd64le(af, 104)) :
   (rd64le(af, 32) != 0) ? fx_exit(run_selftest(g, ce_buf, ce_raw)) :
   (rd64le(af, 88) != 0) ?
     (let ci = rd64le(af, 96) in
      let cel = format_ce1line(ce_buf, cli_argv_ptr(ci + 1), cli_argv_ptr(ci + 2), cli_argv_ptr(ci + 3), cli_argv_ptr(ci + 4), ce_raw, sp, scr) in
      let _cw = (rd64le(af, 48) != 0) ?
        (let _r0 = out_reset(g) in
         let _0 = out_put(g, sp + 1136, 133) in
         let _1 = json_emit_kv_str(g, sp + 1032, 20, ce_buf, cel) in
         let _2 = out_put(g, sp + 1272, 4) in
         w_all(1, g_out(g), g_opos(g) + ((_r0 + _0 + _1 + _2) & 0), scr)) :
        (let _w1 = w_all(1, ce_buf, cel, scr) in
         let _nl = wr_b(scr + 300, 0, 10) in
         w_all(1, scr + 300 + ((_w1 + _nl) & 0), 1, scr)) in
      fx_exit(2 + (_cw & 0))) :
   (let in_path = rd64le(af, 80) in
    (in_path == 0) ? fx_exit(3) :
    (let _ct0 = fx_clock_gettime(1, t0) in
     let rrc = read_input_file(in_path, g_cur(g), stat_buf, g + 16, scr + (_ct0 & 0)) in
     (rrc != 0) ? fx_exit(rrc) :
     (rd64le(af, 64) != 0) ?
       (let _mk = mask_strings_and_comments(g_cur(g), g_len(g), g_mask(g), scr) in
        let _w = w_all(1, g_mask(g) + (_mk & 0), g_len(g), scr) in
        fx_exit(0 + (_w & 0))) :
     (let af_used = rd64le(af, 40) in
      let af_rc = (af_used != 0) ? run_autofix(g, rd64le(af, 72)) : 0 in
      (af_rc < 0) ? fx_exit(5) :
      (let err_id = check_residual_error(g) in
       let _ct1 = fx_clock_gettime(1, t1 + (err_id & 0)) in
       let elapsed_us = (rd64le(t1, 0) - rd64le(t0, 0)) * 1000000 + (rd64le(t1, 8) - rd64le(t0, 8)) / 1000 + (_ct1 & 0) in
       (rd64le(af, 48) != 0) ?
         fx_exit(run_json_output(g, sha, err_id, af_used, elapsed_us, rd64le(af, 56))) :
         (let _w = w_all(1, g_cur(g), g_len(g), scr) in
          fx_exit(((err_id != 0) ? 1 : 0) + (_w & 0))))))));
