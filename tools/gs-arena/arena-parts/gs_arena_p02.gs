fn rd_all(fd:int, buf:int, cap:int, got0:int) -> int =
  let r = iterate(rd_all_step, 512, got0, fd, buf, cap) in
  r < 0 ? (0 - 1 - r) : r;

effect(fs_ro)
fn read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let n = rd_all(fd, buf, cap, 0) in
  let c = sys_close(fd + (n & 0)) in
  n + (c & 0);

effect(fs_ro)
fn write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 420) in
  fd < 0 ? (0 - 1) :
  let w = wr_all(fd, buf, n) in
  let c = sys_close(fd + (w & 0)) in
  w + (c & 0);

effect(fs_ro)
fn file_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 : (let c = sys_close(fd) in 1 + (c & 0));

effect(fs_ro)
fn file_size(path:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let r = sys_fstat(fd, st) in
  let sz = r == 0 ? rd64(st, 48) : (0 - 1) in
  let c = sys_close(fd + (sz & 0)) in
  sz + (c & 0);

fn is_uint_step(st:int, i:int, p:int) -> int =
  st >= 0 ? st :
  let c = ub(p, i) in
  c == 0 ? (i > 0 ? 1 : 0) :
  ((c >= 48 && c <= 57) ? (0 - 1) : 0);
fn is_uint_s(p:int, i:int) -> int =
  let r = iterate(is_uint_step, 64, 0 - 1, p) in r < 0 ? 0 : r;

fn parse_i64_step(acc:int, i:int, p:int) -> int =
  let c = ub(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : acc;
fn parse_i64_go(p:int, i0:int, acc:int) -> int =
  let n = cstrlen(p, 0) in
  iterate(parse_i64_step, n > i0 ? (n - i0) : 0, 0, p + i0);
fn parse_i64(p:int) -> int =
  ub(p, 0) == 45 ? (0 - parse_i64_go(p, 1, 0)) : parse_i64_go(p, 0, 0);

fn parse_sl_step(acc:int, i:int, p:int, end:int) -> int =
  i >= end ? acc :
  let c = ub(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : acc;
fn parse_i64_slice(p:int, i0:int, end:int, acc:int) -> int =
  end <= i0 ? 0 : iterate(parse_sl_step, end - i0, 0, p + i0, end - i0);
fn parse_signed_slice(p:int, i:int, end:int) -> int =
  i >= end ? 0 :
  (ub(p, i) == 45 ? (0 - parse_i64_slice(p, i + 1, end, 0)) : parse_i64_slice(p, i, end, 0));

fn fmt_rev_step(st:int, i:int, buf:int) -> int =
  let v = st >> 8 in
  let n = st & 255 in
  (i > 0 && v == 0) ? st :
  let q = v / 10 in
  let r = v - q * 10 in
  let w = wb(buf, n, 48 + r) in
  ((q << 8) | (n + 1)) + (w & 0);
fn fmt_copy_step(pos:int, i:int, dst:int, rev:int, n:int) -> int =
  let w = wb(dst, pos, ub(rev, n - 1 - i)) in
  pos + 1 + (w & 0);
fn cat_i64(dst:int, pos:int, v:int, scratch:int) -> int =
  v < 0 ? (
    let w = wb(dst, pos, 45) in
    let st = iterate(fmt_rev_step, 24, ((0 - v) << 8), scratch) in
    let n = st & 255 in
    iterate(fmt_copy_step, n, pos + 1 + (w & 0), dst, scratch, n)
  ) : (
    let st = iterate(fmt_rev_step, 24, (v << 8), scratch) in
    let n = st & 255 in
    iterate(fmt_copy_step, n, pos, dst, scratch, n)
  );
fn emit_i64(fd:int, v:int, scratch:int) -> int =
  let n = cat_i64(scratch, 0, v, scratch + 64) in
  wr_all(fd, scratch, n);

fn find_ch_step(st:int, i:int, p:int, ch:int) -> int =
  st >= 0 ? st : (ub(p, i) == ch ? i : (0 - 1));
fn find_ch(p:int, i0:int, end:int, ch:int) -> int =
  end <= i0 ? end :
  let r = iterate(find_ch_step, end - i0, 0 - 1, p + i0, ch) in
  r < 0 ? end : (i0 + r);

fn rfind_sl_step(st:int, i:int, p:int, n:int) -> int =
  st >= 0 ? st : (ub(p, n - 1 - i) == 47 ? (n - 1 - i) : (0 - 1));
fn rfind_slash(p:int, i0:int) -> int =
  i0 < 0 ? (0 - 1) : iterate(rfind_sl_step, i0 + 1, 0 - 1, p, i0 + 1);

fn match_at_step(ok:int, i:int, hay:int, ndl:int, nlen:int) -> int =
  (ok == 0 || i >= nlen) ? ok : (ub(hay, i) == ub(ndl, i) ? 1 : 0);
fn match_at(hay:int, pos:int, ndl:int, nlen:int, i:int) -> int =
  nlen <= 0 ? 1 : iterate(match_at_step, nlen, 1, hay + pos, ndl, nlen);

fn find_sub_step(st:int, pos:int, hay:int, ndl:int, nlen:int) -> int =
  st != 0 ? st : match_at(hay, pos, ndl, nlen, 0);
fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, pos:int) -> int =
  hlen < nlen ? 0 : iterate(find_sub_step, hlen - nlen + 1, 0, hay, ndl, nlen);

// Inlined arena_score_kernel.gs
fn arena_score(exp_v:int, got_v:int, dms:int, ams:int, ebytes:int) -> int =
  exp_v != got_v ? 0 :
  let lat_b = ams <= dms ? 100 : (ams <= (dms * 2) ? 50 : 0) in
  let sz_b = ebytes <= 8192 ? 50 : 0 in
  1000 + lat_b + sz_b;

// Inlined ops_policy_oracle_gs.elf (mode 0 = bytes, mode 1 = score)
fn bytes_ok(cb:int, bb:int, pct:int) -> int =
  cb <= bb + (bb * pct) / 100 ? 1 : 0;
fn score_ok(cs:int, bs:int, drop:int) -> int =
  cs >= bs - drop ? 1 : 0;

// /proc/uptime -> monotonic centiseconds * 10 = ms
effect(fs_ro)
fn now_ms(ctx:int) -> int =
  let s = rd64(ctx, 0) in
  let b = rd64(ctx, 112) in
  let fd = sys_openat(0 - 100, s + O_uptime(), 0, 0) in
  fd < 0 ? 0 :
  let n = rd_all(fd, b, 128, 0) in
  let c = sys_close(fd + (n & 0)) in
  let dot = find_ch(b, 0, n, 46) in
  let sec = parse_i64_slice(b, 0, dot, 0) in
  let cs = (dot + 2 < n) ? ((ub(b, dot + 1) - 48) * 10 + (ub(b, dot + 2) - 48)) : 0 in
  (sec * 1000 + cs * 10) + (c & 0);

// run_proc(ctx, argv, envp, in_b, in_len, merge_err)
// captures stdout (and stderr if merge_err==1) into ctx->out_buf (1MB cap)
effect(fork, execve, wait4, getpid, fs_ro, read, write)
fn run_proc(ctx:int, argv:int, envp:int, in_b:int, in_len:int, merge_err:int) -> int =
  let pfd = rd64(ctx, 240) in
  let wstat = rd64(ctx, 248) in
  let out_b = rd64(ctx, 120) in
  let argv0 = rd64(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let r1 = in_len > 0 ? sys_pipe2(pfd + (r0 & 0) + 8, 0) : (0 + (r0 & 0)) in
  let pr = rd32(pfd + ((r0 + r1) & 0), 0) in
  let pw = rd32(pfd + ((r0 + r1) & 0), 4) in
  let ir = in_len > 0 ? rd32(pfd + ((r0 + r1) & 0), 8) : (0 - 1) in
  let iw = in_len > 0 ? rd32(pfd + ((r0 + r1) & 0), 12) : (0 - 1) in
  let pid = sys_fork() + ((pr + pw + ir + iw) & 0) in
  pid < 0 ? (0 - 2) :
  pid == 0 ? (
    let c0 = sys_close(pr) in
    let d1 = sys_dup2(pw + (c0 & 0), 1) in
    let d2 = merge_err == 1 ? sys_dup2(pw + (d1 & 0), 2) : (0 + (d1 & 0)) in
    let c1 = sys_close(pw + (d2 & 0)) in
    let c2 = in_len > 0 ? sys_close(iw + (c1 & 0)) : (0 + (c1 & 0)) in
    let d0 = in_len > 0 ? sys_dup2(ir + (c2 & 0), 0) : (0 + (c2 & 0)) in
    let c3 = in_len > 0 ? sys_close(ir + (d0 & 0)) : (0 + (d0 & 0)) in
    let ex = sys_execve(argv0 + (c3 & 0), argv, envp) in
    sys_exit(127 + (ex & 0))
  ) : (
    let c1 = sys_close(pw) in
    let c2 = in_len > 0 ? sys_close(ir + (c1 & 0)) : (0 + (c1 & 0)) in
    let wi = in_len > 0 ? sys_write(iw + (c2 & 0), in_b, in_len) : (0 + (c2 & 0)) in
    let c3 = in_len > 0 ? sys_close(iw + (wi & 0)) : (0 + (wi & 0)) in
    let n = rd_all(pr + (c3 & 0), out_b, 1048576, 0) in
    let c0 = sys_close(pr + (n & 0)) in
    let wp = sys_wait4(pid + (c0 & 0), wstat, 0, 0) in
    let raw = rd32(wstat + (wp & 0), 0) in
    let rc = (raw & 127) != 0 ? (128 + (raw & 127)) : ((raw >> 8) & 255) in
    let u = wr64(ctx, 224, n) + wr64(ctx, 232, rc) in
    rc + (u & 0)
  );

// Run gs_sha256.elf on file path, writes 64-byte hex digest + NUL into dst
effect(fs_ro, read, write, fork, execve, wait4, getpid)
fn sha256_file(ctx:int, path:int, dst:int) -> int =
  let argv = rd64(ctx, 136) in
  let env_e = rd64(ctx, 152) in
  let out_b = rd64(ctx, 120) in
  let u = wr64(argv, 0, rd64(ctx, 328)) + wr64(argv, 8, path) + wr64(argv, 16, 0) in
  let rc = run_proc(ctx + (u & 0), argv, env_e, 0, 0, 0) in
  let n = rd64(ctx, 224) in
  rc != 0 || n < 64 ? (0 - 1) :
  (let c = cpy(dst, out_b, 64, 0) in
   let z = wb(dst, 64, 0) in
   64 + ((c + z) & 0));

effect(fs_ro)
fn copy_file(src:int, dst:int, buf:int, cap:int) -> int =
  let n = read_file(src, buf, cap) in
  n < 0 ? (0 - 1) : write_file(dst, buf, n);

fn skip_tab_step(st:int, k:int, b:int, end:int) -> int =
  st >= end ? end : find_ch(b, st, end, 9) + 1;
fn skip_tabs(b:int, i:int, end:int, rem:int) -> int =
  rem <= 0 ? i :
  let p = rem == 1 ? i : iterate(skip_tab_step, rem - 1, i, b, end) in
  find_ch(b, p, end, 9);

fn make_c12_step(st:int, k:int, in_b:int, in_len:int, out_b:int) -> int =
  let i = st >> 32 in
  let o = st & 4294967295 in
  i >= in_len ? st :
  let nl = find_ch(in_b, i, in_len, 10) in
  let c12_end = skip_tabs(in_b, i, nl, 12) in
  let w = cpy(out_b + o, in_b + i, c12_end - i, 0) in
  let z = wb(out_b + o + w, 0, 10) in
  (((nl + 1) << 32) | (o + w + 1)) + (z & 0);
fn make_c12(in_b:int, in_len:int, out_b:int) -> int =
  let st = iterate(make_c12_step, 2048, 0, in_b, in_len, out_b) in
  st & 4294967295;

// Parse TSV report into ctx stats buffer (0:total 8:dok 16:aok 24:ajok 32:det 40:score 48:bytes)
fn parse_report(b:int, blen:int, stats:int) -> int =
  let z = wr64(stats, 0, 0) + wr64(stats, 8, 0) + wr64(stats, 16, 0) +
          wr64(stats, 24, 0) + wr64(stats, 32, 0) + wr64(stats, 40, 0) + wr64(stats, 48, 0) in
  let nl = find_ch(b, 0, blen, 10) in
  parse_report_go(b, blen, nl + 1, stats + (z & 0));
fn parse_report_step(i:int, k:int, b:int, blen:int, stats:int) -> int =
  i >= blen ? i :
  let nl = find_ch(b, i, blen, 10) in
  nl <= i ? (nl + 1) :
  let t1 = find_ch(b, i, nl, 9) in
  let t2 = find_ch(b, t1 + 1, nl, 9) in
  let t3 = find_ch(b, t2 + 1, nl, 9) in
  let t4 = find_ch(b, t3 + 1, nl, 9) in
  let t5 = find_ch(b, t4 + 1, nl, 9) in
  let t6 = find_ch(b, t5 + 1, nl, 9) in
  let t7 = find_ch(b, t6 + 1, nl, 9) in
  let t8 = find_ch(b, t7 + 1, nl, 9) in
  let t9 = find_ch(b, t8 + 1, nl, 9) in
  let t10 = find_ch(b, t9 + 1, nl, 9) in
  let t11 = find_ch(b, t10 + 1, nl, 9) in
  let t12 = find_ch(b, t11 + 1, nl, 9) in
  let u = wr64(stats, 0, rd64(stats, 0) + 1) +
          wr64(stats, 8, rd64(stats, 8) + parse_signed_slice(b, t5 + 1, t6)) +
          wr64(stats, 16, rd64(stats, 16) + parse_signed_slice(b, t6 + 1, t7)) +
          wr64(stats, 24, rd64(stats, 24) + parse_signed_slice(b, t10 + 1, t11)) +
          wr64(stats, 32, rd64(stats, 32) + parse_signed_slice(b, t7 + 1, t8)) +
          wr64(stats, 40, rd64(stats, 40) + parse_signed_slice(b, t12 + 1, nl)) +
          wr64(stats, 48, rd64(stats, 48) + parse_signed_slice(b, t8 + 1, t9)) in
  (nl + 1) + (u & 0);
fn parse_report_go(b:int, blen:int, i0:int, stats:int) -> int =
  iterate(parse_report_step, 2048, i0, b, blen, stats);

fn fail_2(p1:int, p2:int, rc:int) -> int =
  let a = emit_c(2, p1) in
  let b = emit_c(2, p2) in
  let c = wr_all(2, p1 - (p1 & 0), 0) in
  let d = sys_exit(rc + ((a + b + c) & 0)) in d;

fn emit_nl(fd:int, s:int) -> int = wr_all(fd, s + O_nl(), 1);

fn fail_kv(ctx:int, p1:int, v1:int) -> int =
  let s = rd64(ctx, 0) in
  let a = emit_c(2, p1) in
  let b = emit_c(2, v1) in
  let c = emit_nl(2, s) in
  sys_exit(1 + ((a + b + c) & 0));

fn fail_kv2(ctx:int, p1:int, v1:int, rc:int) -> int =
  let s = rd64(ctx, 0) in
  let a = emit_c(2, p1) in
  let b = emit_c(2, v1) in
  let c = emit_nl(2, s) in
  sys_exit(rc + ((a + b + c) & 0));

effect(fs_ro, read, write, fork, execve, wait4, getpid)
fn check_regression(ctx:int, cand_path:int) -> int =
  let s = rd64(ctx, 0) in
  let bf = rd64(ctx, 48) in
  let bs = rd64(ctx, 56) in
  let b_buf = rd64(ctx, 112) in
  let sh1 = rd64(ctx, 256) in
  let sh2 = rd64(ctx, 264) in
  let st = rd64(ctx, 384) in
  file_exists(bf) == 0 ? fail_kv(ctx, s + O_p_miss_base(), bf) :
  file_exists(bs) == 0 ? fail_kv(ctx, s + O_p_miss_sums(), bs) :
  let sn = read_file(bs, b_buf, 4096) in
  sn <= 0 ? fail_kv(ctx, s + O_p_emp_sums(), bs) :
  let sp = find_ch(b_buf, 0, sn, 32) in
  let exp_len = sp in
  exp_len <= 0 ? fail_kv(ctx, s + O_p_emp_sums(), bs) :
  let z1 = cpy(sh1, b_buf, exp_len, 0) in
  let z2 = wb(sh1, exp_len, 0) in
  let sr = sha256_file(ctx + ((z1 + z2) & 0), bf, sh2) in
  (sr < 0 || cstreq(sh1, sh2, 0) == 0) ? (
    let a = emit_c(2, s + O_p_bad_sums()) in
    let b = emit_c(2, sh1) in
    let c = emit_c(2, s + O_p_act()) in
    let d = emit_c(2, sh2) in
    let e = emit_nl(2, s) in
    sys_exit(1 + ((a + b + c + d + e) & 0))
  ) :
  file_exists(cand_path) == 0 ? fail_kv(ctx, s + O_p_miss_cand(), cand_path) :
  check_reg_body(ctx, bf, cand_path, st);

effect(fs_ro, read, write, fork, execve, wait4, getpid)
fn check_reg_body(ctx:int, bf:int, cf:int, st:int) -> int =
  let s = rd64(ctx, 0) in
  let b_buf = rd64(ctx, 112) in
  let b_c12 = rd64(ctx, 288) in
  let c_c12 = rd64(ctx, 296) in
  let bs_arr = st in
  let cs_arr = st + 64 in
  let c_buf = rd64(ctx, 120) in
  let bn = read_file(bf, b_buf, 524288) in
  let p1 = parse_report(b_buf, bn, bs_arr) in
  let bc12n = make_c12(b_buf, bn, b_c12) in
  let cn = read_file(cf, c_buf, 524288) in
  let p2 = parse_report(c_buf, cn, cs_arr) in
  let cc12n = make_c12(c_buf, cn, c_c12) in
  let bt = rd64(bs_arr + (p1 & 0), 0) in
  let bd = rd64(bs_arr + (p1 & 0), 32) in
  let bsc = rd64(bs_arr + (p1 & 0), 40) in
  let bb = rd64(bs_arr + (p1 & 0), 48) in
  let ct = rd64(cs_arr + (p2 & 0), 0) in
  let cdok = rd64(cs_arr + (p2 & 0), 8) in
  let caok = rd64(cs_arr + (p2 & 0), 16) in
  let caj = rd64(cs_arr + (p2 & 0), 24) in
  let cd = rd64(cs_arr + (p2 & 0), 32) in
  let csc = rd64(cs_arr + (p2 & 0), 40) in
  let cb = rd64(cs_arr + (p2 & 0), 48) in
  let sc = b_buf + 524288 in
  (bt == 0 || ct != bt) ? (
    let w = emit_c(2, s + O_p_cnt_mm()) + emit_i64(2, ct, sc) + emit_c(2, s + O_p_base_eq()) + emit_i64(2, bt, sc) + emit_nl(2, s) in
    sys_exit(1 + ((w + p2) & 0))
  ) :
  (cdok != ct || caok != ct || caj != ct) ? (
    let w = emit_c(2, s + O_p_pass_loss()) + emit_i64(2, cdok, sc) + emit_c(2, s + O_slash()) + emit_i64(2, ct, sc) +
            emit_c(2, s + O_p_autofix_eq()) + emit_i64(2, caok, sc) + emit_c(2, s + O_slash()) + emit_i64(2, ct, sc) +
            emit_c(2, s + O_p_json_eq()) + emit_i64(2, caj, sc) + emit_c(2, s + O_slash()) + emit_i64(2, ct, sc) + emit_nl(2, s) in
    sys_exit(1 + (w & 0))
  ) :
  (cd < bd || cd != ct) ? (
    let w = emit_c(2, s + O_p_det_loss()) + emit_i64(2, cd, sc) + emit_c(2, s + O_slash()) + emit_i64(2, ct, sc) +
            emit_c(2, s + O_p_base_eq()) + emit_i64(2, bd, sc) + emit_c(2, s + O_slash()) + emit_i64(2, bt, sc) + emit_nl(2, s) in
    sys_exit(1 + (w & 0))
  ) :
  check_reg_sha(ctx, bc12n, cc12n, bs_arr, cs_arr, sc);

effect(fs_ro, read, write, fork, execve, wait4, getpid)
fn check_reg_sha(ctx:int, bc12n:int, cc12n:int, bs_arr:int, cs_arr:int, sc:int) -> int =
  let s = rd64(ctx, 0) in
  let wd = rd64(ctx, 104) in
  let b_c12 = rd64(ctx, 288) in
  let c_c12 = rd64(ctx, 296) in
  let sh1 = rd64(ctx, 256) in
  let sh2 = rd64(ctx, 264) in
  let bp = rd64(ctx, 128) in
  let cp = bp + 512 in
  let bpl = cat_c(bp, 0, wd) in
  let bpl2 = cat_c(bp, bpl, s + O_bdet_name()) in
  let cpl = cat_c(cp, 0, wd) in
  let cpl2 = cat_c(cp, cpl, s + O_cdet_name()) in
  let w1 = write_file(bp, b_c12, bc12n) in
  let w2 = write_file(cp, c_c12, cc12n) in
  let r1 = sha256_file(ctx + ((w1 + w2 + bpl2 + cpl2) & 0), bp, sh1) in
  let r2 = sha256_file(ctx + (r1 & 0), cp, sh2) in
  let u1 = sys_unlinkat(0 - 100, bp, 0) in
  let u2 = sys_unlinkat(0 - 100, cp, 0) in
  let sha_ok = (r1 >= 0 && r2 >= 0 && cstreq(sh1, sh2, 0) == 1) ? 1 : 0 in
  let allow = rd64(ctx, 88) in
  (sha_ok == 0 && allow == 0) ? (
    let w = emit_c(2, s + O_p_sha_drift()) + emit_c(2, sh2) + emit_c(2, s + O_p_base_eq()) + emit_c(2, sh1) + emit_nl(2, s) in
    sys_exit(1 + ((w + u1 + u2) & 0))
  ) :
  check_reg_limits(ctx, bs_arr, cs_arr, sha_ok, sc);

fn check_reg_limits(ctx:int, bs_arr:int, cs_arr:int, sha_ok:int, sc:int) -> int =
  let s = rd64(ctx, 0) in
  let bt = rd64(bs_arr, 0) in
  let bd = rd64(bs_arr, 32) in
  let bsc = rd64(bs_arr, 40) in
  let bb = rd64(bs_arr, 48) in
  let ct = rd64(cs_arr, 0) in
  let cd = rd64(cs_arr, 32) in
  let csc = rd64(cs_arr, 40) in
  let cb = rd64(cs_arr, 48) in
  let pct = rd64(ctx, 72) in
  let drop = rd64(ctx, 80) in
  let blim = bb + (bb * pct) / 100 in
  let bdlt = cb - bb in
  let sflr = bsc - drop in
  let sdlt = csc - bsc in
  bytes_ok(cb, bb, pct) == 0 ? (
    let w = emit_c(2, s + O_p_bytes_gr()) + emit_i64(2, cb, sc) + emit_c(2, s + O_p_lim_eq()) + emit_i64(2, blim, sc) +
            emit_c(2, s + O_p_base_eq()) + emit_i64(2, bb, sc) + emit_c(2, s + O_p_delta_eq()) + emit_i64(2, bdlt, sc) + emit_nl(2, s) in
    sys_exit(1 + (w & 0))
  ) :
  score_ok(csc, bsc, drop) == 0 ? (
    let w = emit_c(2, s + O_p_score_dr()) + emit_i64(2, csc, sc) + emit_c(2, s + O_p_floor_eq()) + emit_i64(2, sflr, sc) +
            emit_c(2, s + O_p_base_eq()) + emit_i64(2, bsc, sc) + emit_c(2, s + O_p_delta_eq()) + emit_i64(2, sdlt, sc) + emit_nl(2, s) in
    sys_exit(1 + (w & 0))
  ) :
  let w = emit_c(1, s + O_p_reg_ok()) + emit_i64(1, ct, sc) + emit_c(1, s + O_slash()) + emit_i64(1, bt, sc) +
          emit_c(1, s + O_p_dm_eq()) + emit_i64(1, cd, sc) + emit_c(1, s + O_slash()) + emit_i64(1, bd, sc) +
          emit_c(1, s + O_p_sc_eq()) + emit_i64(1, csc, sc) + emit_c(1, s + O_p_bsc_eq()) + emit_i64(1, bsc, sc) +
          emit_c(1, s + O_p_scd_eq()) + emit_i64(1, sdlt, sc) + emit_c(1, s + O_p_eb_eq()) + emit_i64(1, cb, sc) +
          emit_c(1, s + O_p_bb_eq()) + emit_i64(1, bb, sc) + emit_c(1, s + O_p_bd_eq()) + emit_i64(1, bdlt, sc) +
          emit_c(1, s + O_p_sm_eq()) + emit_i64(1, sha_ok, sc) + emit_c(1, s + O_p_reg_tail()) in
  (w & 0);

// Run compiled 2-scalar i64 zero-libc task ELF under empty env
effect(fs_ro, read, write, fork, execve, wait4, getpid)
fn run_task_elf(ctx:int, elf_path:int, a_val:int, b_val:int) -> int =
  let argv = rd64(ctx, 136) in
  let env_e = rd64(ctx, 152) in
  let in_b = rd64(ctx, 128) + 2048 in
  let out_b = rd64(ctx, 120) in
  let u = wr64(in_b, 0, a_val) + wr64(in_b, 8, b_val) +
          wr64(argv, 0, elf_path) + wr64(argv, 8, 0) in
  let rc = run_proc(ctx + (u & 0), argv, env_e, in_b, 16, 0) in
  let n = rd64(ctx, 224) in
  (rc != 0 || n < 8) ? (0 - 999999999999) : rd64(out_b, 0);

effect(fs_ro, read, write, fork, execve, wait4, getpid)
fn run_gs_build(ctx:int, src:int, out_elf:int) -> int =
  let s = rd64(ctx, 0) in
  let argv = rd64(ctx, 136) in
  let env_sh = rd64(ctx, 144) in
  let u = wr64(argv, 0, s + O_sh_path()) +
          wr64(argv, 8, rd64(ctx, 320)) +
          wr64(argv, 16, s + O_c_build()) +
          wr64(argv, 24, src) +
          wr64(argv, 32, out_elf) +
          wr64(argv, 40, s + O_c_regions()) +
          wr64(argv, 48, s + O_c_0()) +
          wr64(argv, 56, s + O_c_scalars()) +
          wr64(argv, 64, s + O_c_2()) +
          wr64(argv, 72, s + O_c_sres()) +
          wr64(argv, 80, 0) in
  run_proc(ctx + (u & 0), argv, env_sh, 0, 0, 1);

effect(fs_ro, read, write, fork, execve, wait4, getpid)
fn run_gs_autofix(ctx:int, src:int, is_json:int) -> int =
  let s = rd64(ctx, 0) in
  let argv = rd64(ctx, 136) in
  let env_sh = rd64(ctx, 144) in
  let u = is_json == 1 ? (
    wr64(argv, 0, s + O_sh_path()) +
    wr64(argv, 8, rd64(ctx, 320)) +
    wr64(argv, 16, s + O_c_autofix()) +
    wr64(argv, 24, s + O_c_json()) +
    wr64(argv, 32, src) +
    wr64(argv, 40, 0)
  ) : (
    wr64(argv, 0, s + O_sh_path()) +
    wr64(argv, 8, rd64(ctx, 320)) +
    wr64(argv, 16, s + O_c_autofix()) +
    wr64(argv, 24, src) +
    wr64(argv, 32, 0)
  ) in
  run_proc(ctx + (u & 0), argv, env_sh, 0, 0, 0);

fn build_path2(dst:int, p1:int, p2:int, p3:int) -> int =
  let l1 = cat_c(dst, 0, p1) in
  let l2 = cat_c(dst, l1, p2) in
  cat_c(dst, l2, p3);

effect(fs_ro, read, write, fork, execve, wait4, getpid)
fn run_one_task(ctx:int, id_p:int, dom_p:int, a_val:int, b_val:int, exp_v:int) -> int =
  let s = rd64(ctx, 0) in
  let wd = rd64(ctx, 104) in
  let tdir = rd64(ctx, 360) in
  let pb = rd64(ctx, 128) + 4096 in
  let src = pb in
  let d_elf = pb + 512 in
  let a_src = pb + 1024 in
  let a_elf = pb + 1536 in
  let d_sha = rd64(ctx, 256) in
  let a_sha = rd64(ctx, 264) in
  let sl = cat_c(src, 0, tdir) in
  let sl2 = cat_c(src, sl, s + O_slash()) in
  let sl3 = cat_c(src, sl2, id_p) in
  let sl4 = cat_c(src, sl3, s + O_sfx_gs()) in
  file_exists(src + (sl4 & 0)) == 0 ? fail_kv(ctx, s + O_p_miss_src(), src) :
  let dl = cat_c(d_elf, 0, wd) in
  let dl2 = cat_c(d_elf, dl, s + O_slash()) in
  let dl3 = cat_c(d_elf, dl2, id_p) in
  let dl4 = cat_c(d_elf, dl3, s + O_sfx_del()) in
  let al = cat_c(a_src, 0, wd) in
  let al2 = cat_c(a_src, al, s + O_slash()) in
  let al3 = cat_c(a_src, al2, id_p) in
  let al4 = cat_c(a_src, al3, s + O_sfx_ags()) in
  let ael = cat_c(a_elf, 0, wd) in
  let ael2 = cat_c(a_elf, ael, s + O_slash()) in
  let ael3 = cat_c(a_elf, ael2, id_p) in
  let ael4 = cat_c(a_elf, ael3, s + O_sfx_ael()) in
  let t0 = now_ms(ctx + ((dl4 + al4 + ael4) & 0)) in
  let br = run_gs_build(ctx, src, d_elf) in
  let d_ms = now_ms(ctx + (br & 0)) - t0 in
  let d_bytes = file_size(d_elf, rd64(ctx, 384)) in
  let ds_r = sha256_file(ctx + (d_bytes & 0), d_elf, d_sha) in
  let d_got = run_task_elf(ctx + (ds_r & 0), d_elf, a_val, b_val) in
  let d_ok = d_got == exp_v ? 1 : 0 in
  let t1 = now_ms(ctx + (d_ok & 0)) in
  let jr = run_gs_autofix(ctx, src, 1) in
  let a_jok = (jr == 0 && find_sub(rd64(ctx, 120), rd64(ctx, 224), s + O_ok_true(), L_ok_true(), 0) == 1) ? 1 : 0 in
  let ar = run_gs_autofix(ctx + (a_jok & 0), src, 0) in
  let aw = write_file(a_src, rd64(ctx, 120), rd64(ctx, 224) + (ar & 0)) in
  let abr = run_gs_build(ctx + (aw & 0), a_src, a_elf) in
  let a_ms = now_ms(ctx + (abr & 0)) - t1 in
  let a_bytes = file_size(a_elf, rd64(ctx, 384)) in
  let as_r = sha256_file(ctx + (a_bytes & 0), a_elf, a_sha) in
  let a_got = run_task_elf(ctx + (as_r & 0), a_elf, a_val, b_val) in
  let a_ok = (a_got == exp_v && a_jok == 1) ? 1 : 0 in
  let det = cstreq(d_sha, a_sha, 0) in
  let sc = arena_score(exp_v, a_got, d_ms, a_ms, a_bytes) in
  let rm1 = sys_unlinkat(0 - 100, d_elf, 0) in
  let rm2 = sys_unlinkat(0 - 100, a_src, 0) in
  let rm3 = sys_unlinkat(0 - 100, a_elf, 0) in
  let u = wr64(ctx, 160, rd64(ctx, 160) + 1) +
          wr64(ctx, 168, rd64(ctx, 168) + d_ok) +
          wr64(ctx, 176, rd64(ctx, 176) + a_ok) +
          wr64(ctx, 184, rd64(ctx, 184) + det) +
          wr64(ctx, 192, rd64(ctx, 192) + sc) +
          wr64(ctx, 200, rd64(ctx, 200) + d_ms) +
          wr64(ctx, 208, rd64(ctx, 208) + a_ms) +
          wr64(ctx, 216, rd64(ctx, 216) + d_bytes) in
  append_row(ctx + ((u + rm1 + rm2 + rm3) & 0), id_p, dom_p, exp_v, d_got, a_got) +
  append_row_tail(ctx, d_ok, a_ok, det, d_bytes, a_bytes) +
  append_row_end(ctx, a_jok, d_sha, sc);

fn append_ch(ctx:int, ch:int) -> int =
  let rb = rd64(ctx, 272) in
  let rl = rd64(ctx, 280) in
  let w = wb(rb, rl, ch) in
  wr64(ctx, 280, rl + 1 + (w & 0));
fn append_c(ctx:int, p:int) -> int =
  let rb = rd64(ctx, 272) in
  let rl = rd64(ctx, 280) in
  let n = cat_c(rb, rl, p) in
  wr64(ctx, 280, n);
fn append_i(ctx:int, v:int) -> int =
  let rb = rd64(ctx, 272) in
  let rl = rd64(ctx, 280) in
  let n = cat_i64(rb, rl, v, rd64(ctx, 128) + 8192) in
  wr64(ctx, 280, n);
fn append_n(ctx:int, p:int, len:int) -> int =
  let rb = rd64(ctx, 272) in
  let rl = rd64(ctx, 280) in
  let n = cat_n(rb, rl, p, len) in
  wr64(ctx, 280, n);

fn append_row(ctx:int, id_p:int, dom_p:int, exp_v:int, d_got:int, a_got:int) -> int =
  append_c(ctx, id_p) + append_ch(ctx, 9) + append_c(ctx, dom_p) + append_ch(ctx, 9) +
  append_i(ctx, exp_v) + append_ch(ctx, 9) + append_i(ctx, d_got) + append_ch(ctx, 9) +
  append_i(ctx, a_got) + append_ch(ctx, 9);
fn append_row_tail(ctx:int, d_ok:int, a_ok:int, det:int, d_by:int, a_by:int) -> int =
  append_i(ctx, d_ok) + append_ch(ctx, 9) + append_i(ctx, a_ok) + append_ch(ctx, 9) +
  append_i(ctx, det) + append_ch(ctx, 9) + append_i(ctx, d_by) + append_ch(ctx, 9) +
  append_i(ctx, a_by) + append_ch(ctx, 9);
fn append_row_end(ctx:int, ajok:int, d_sha:int, sc:int) -> int =
  append_i(ctx, ajok) + append_ch(ctx, 9) + append_n(ctx, d_sha, 12) + append_ch(ctx, 9) +
  append_i(ctx, sc) + append_ch(ctx, 10);

effect(fs_ro, read, write, fork, execve, wait4, getpid)
fn tasks_step(pos:int, k:int, ctx:int) -> int =
  let tb = rd64(ctx, 304) in
  let tl = rd64(ctx, 312) in
  pos >= tl ? pos :
  let nl = find_ch(tb, pos, tl, 10) in
  let c0 = ub(tb, pos) in
  (nl <= pos || c0 == 35) ? (nl + 1) :
  let lim = rd64(ctx, 96) in
  let tot = rd64(ctx, 160) in
  (lim > 0 && tot >= lim) ? tl :
  let t1 = find_ch(tb, pos, nl, 9) in
  let t2 = find_ch(tb, t1 + 1, nl, 9) in
  let t3 = find_ch(tb, t2 + 1, nl, 9) in
  let t4 = find_ch(tb, t3 + 1, nl, 9) in
  let id_p = rd64(ctx, 128) + 1024 in
  let dom_p = id_p + 256 in
  let w1 = cat_n(id_p, 0, tb + pos, t1 - pos) in
  let w2 = cat_n(dom_p, 0, tb + t1 + 1, t2 - (t1 + 1)) in
  let a_val = parse_signed_slice(tb, t2 + 1, t3) in
  let b_val = parse_signed_slice(tb, t3 + 1, t4) in
  let exp_v = parse_signed_slice(tb, t4 + 1, nl) in
  let r = run_one_task(ctx + ((w1 + w2) & 0), id_p, dom_p, a_val, b_val, exp_v) in
  (nl + 1) + (r & 0);
fn tasks_loop(ctx:int, pos0:int) -> int =
  iterate(tasks_step, 1024, pos0, ctx);

effect(fs_ro)
fn run_arena_report(ctx:int, rep_path:int) -> int =
  let s = rd64(ctx, 0) in
  let tf = rd64(ctx, 16) in
  file_exists(tf) == 0 ? fail_kv(ctx, s + O_p_miss_tasks(), tf) :
  let tb = rd64(ctx, 304) in
  let tn = read_file(tf, tb, 262144) in
  let tdir = rd64(ctx, 360) in
  let sl = rfind_slash(tf, cstrlen(tf, 0) - 1) in
  let td = sl >= 0 ? cat_n(tdir, 0, tf, sl) : cat_c(tdir, 0, s + O_dot()) in
  let u = wr64(ctx, 312, tn) + wr64(ctx, 280, 0) +
          wr64(ctx, 160, 0) + wr64(ctx, 168, 0) + wr64(ctx, 176, 0) +
          wr64(ctx, 184, 0) + wr64(ctx, 192, 0) + wr64(ctx, 200, 0) +
          wr64(ctx, 208, 0) + wr64(ctx, 216, 0) in
  let h = append_c(ctx + ((u + td) & 0), s + O_hdr_tsv()) in
  let lp = tasks_loop(ctx + (h & 0), 0) in
  write_file(rep_path, rd64(ctx, 272), rd64(ctx, 280) + (lp & 0));

fn is_kv_flag(s:int, arg:int) -> int =
  (cstreq(arg, s + O_f_tasks(), 0) == 1 ||
   cstreq(arg, s + O_f_out(), 0) == 1 ||
   cstreq(arg, s + O_f_base(), 0) == 1 ||
   cstreq(arg, s + O_f_sums(), 0) == 1 ||
   cstreq(arg, s + O_f_cand(), 0) == 1 ||
   cstreq(arg, s + O_f_mbp(), 0) == 1 ||
   cstreq(arg, s + O_f_msd(), 0) == 1 ||
   cstreq(arg, s + O_f_lim(), 0) == 1) ? 1 : 0;

fn parse_arg_kv(ctx:int, arg:int, i:int, ac:int) -> int =
  let s = rd64(ctx, 0) in
  is_kv_flag(s, arg) == 0 ? fail_kv2(ctx, s + O_p_unk(), arg, 2) :
  i + 1 >= ac ? fail_kv2(ctx, s + O_p_miss_arg(), arg, 2) :
  let v = cli_argv_ptr(i + 1) in
  cstreq(arg, s + O_f_tasks(), 0) == 1 ? (let u = wr64(ctx, 16, v) in (i + 2) + (u & 0)) :
  cstreq(arg, s + O_f_out(), 0) == 1 ? (let u = wr64(ctx, 24, v) in (i + 2) + (u & 0)) :
  cstreq(arg, s + O_f_base(), 0) == 1 ? (let u = wr64(ctx, 48, v) in (i + 2) + (u & 0)) :
  cstreq(arg, s + O_f_sums(), 0) == 1 ? (let u = wr64(ctx, 56, v) in (i + 2) + (u & 0)) :
  cstreq(arg, s + O_f_cand(), 0) == 1 ? (let u = wr64(ctx, 64, v) in (i + 2) + (u & 0)) :
  cstreq(arg, s + O_f_mbp(), 0) == 1 ? (is_uint_s(v, 0) == 0 ? fail_kv2(ctx, s + O_p_inv_pct(), v, 2) : (let u = wr64(ctx, 72, parse_i64(v)) in (i + 2) + (u & 0))) :
  cstreq(arg, s + O_f_msd(), 0) == 1 ? (is_uint_s(v, 0) == 0 ? fail_kv2(ctx, s + O_p_inv_drop(), v, 2) : (let u = wr64(ctx, 80, parse_i64(v)) in (i + 2) + (u & 0))) :
  (let u = wr64(ctx, 96, parse_i64(v)) in (i + 2) + (u & 0));

fn parse_args_step(i:int, k:int, ctx:int, ac:int) -> int =
  i >= ac ? i :
  let s = rd64(ctx, 0) in
  let arg = cli_argv_ptr(i) in
  (cstreq(arg, s + O_f_help(), 0) == 1 || cstreq(arg, s + O_f_h(), 0) == 1) ?
    (let w = emit_c(1, s + O_usage()) in sys_exit(w & 0)) :
  cstreq(arg, s + O_f_rec(), 0) == 1 ?
    (let u = wr64(ctx, 32, 1) in (i + 1) + (u & 0)) :
  cstreq(arg, s + O_f_chk(), 0) == 1 ?
    (let u = wr64(ctx, 40, 1) in (i + 1) + (u & 0)) :
  cstreq(arg, s + O_f_asd(), 0) == 1 ?
    (let u = wr64(ctx, 88, 1) in (i + 1) + (u & 0)) :
  parse_arg_kv(ctx, arg, i, ac);
fn parse_args(ctx:int, i0:int, ac:int) -> int =
  ac <= i0 ? 0 : iterate(parse_args_step, ac - i0, i0, ctx, ac);

effect(read, write, fork, execve, wait4, getpid)
fn record_evo(ctx:int, rep_path:int) -> int =
  let s = rd64(ctx, 0) in
  let ed = rd64(ctx, 336) in
  let et = rd64(ctx, 344) in
  let es = rd64(ctx, 352) in
  let mk = sys_mkdirat(0 - 100, ed, 493) in
  let cp = copy_file(rep_path, et, rd64(ctx, 112) + (mk & 0), 524288) in
  let sh = rd64(ctx, 256) in
  let sr = sha256_file(ctx + (cp & 0), et, sh) in
  let sb = rd64(ctx, 128) + 12288 in
  let l1 = cat_c(sb, 0, sh) in
  let l2 = cat_c(sb, l1, s + O_p_sum_sep()) in
  write_file(es, sb, l2 + (sr & 0));

fn derive_root(dst:int, argv0:int, s:int) -> int =
  let sl1 = rfind_slash(argv0, cstrlen(argv0, 0) - 1) in
  sl1 < 0 ? cat_c(dst, 0, s + O_dot()) :
  let sl2 = rfind_slash(argv0, sl1 - 1) in
  sl2 < 0 ? cat_c(dst, 0, s + O_dot()) :
  let sl3 = rfind_slash(argv0, sl2 - 1) in
  sl3 < 0 ? cat_c(dst, 0, s + O_dot()) :
  (sl3 == 0 ? cat_c(dst, 0, s + O_slash()) : cat_n(dst, 0, argv0, sl3));

effect(read, write, fork, execve, wait4, getpid)
fn run_main(ctx:int) -> int =
  let s = rd64(ctx, 0) in
  let wd = rd64(ctx, 104) in
  let mk = sys_mkdirat(0 - 100, wd, 493) in
  let rp = rd64(ctx, 128) + 16384 in
  let rpl = cat_c(rp, 0, wd) in
  let rpl2 = cat_c(rp, rpl, s + O_rep_name()) in
  let chk = rd64(ctx, 40) in
  let cand = rd64(ctx, 64) in
  let outf = rd64(ctx, 24) in
  let sc = rd64(ctx, 128) + 8192 in
  chk == 1 ? (
    cand != 0 ? (
      let r = check_regression(ctx + ((mk + rpl2) & 0), cand) in
      let rm = sys_unlinkat(0 - 100, wd, 512) in
      sys_exit(0 + ((r + rm) & 0))
    ) : (
      let ra = run_arena_report(ctx + ((mk + rpl2) & 0), rp) in
      let co = outf != 0 ? copy_file(rp, outf, rd64(ctx, 112), 524288) : 0 in
      let cr = check_regression(ctx + ((ra + co) & 0), rp) in
      let u1 = sys_unlinkat(0 - 100, rp, 0) in
      let u2 = sys_unlinkat(0 - 100, wd, 512) in
      sys_exit(0 + ((cr + u1 + u2) & 0))
    )
  ) : (
    let ra = run_arena_report(ctx + ((mk + rpl2) & 0), rp) in
    let co = outf != 0 ? copy_file(rp, outf, rd64(ctx, 112) + (ra & 0), 524288) : (ra & 0) in
    let re = rd64(ctx, 32) == 1 ? record_evo(ctx + ((ra + co) & 0), rp) : ((ra + co) & 0) in
    let u1 = sys_unlinkat(0 - 100, rp + (re & 0), 0) in
    let u2 = sys_unlinkat(0 - 100, wd + (u1 & 0), 512) in
    let ev = (ra + co + re + u1 + u2) & 0 in
    let tot = rd64(ctx + ev, 160) in
    let dp = rd64(ctx + ev, 168) in
    let ap = rd64(ctx + ev, 176) in
    let dm = rd64(ctx + ev, 184) in
    let ss = rd64(ctx + ev, 192) in
    let dms = rd64(ctx + ev, 200) in
    let ams = rd64(ctx + ev, 208) in
    let bs = rd64(ctx + ev, 216) in
    (tot == 0 || dp != tot || ap != tot || dm != tot) ? (
      let w = emit_c(2, s + O_p_ar_fail()) + emit_i64(2, tot, sc) +
              emit_c(2, s + O_p_dp_eq()) + emit_i64(2, dp, sc) + emit_c(2, s + O_slash()) + emit_i64(2, tot, sc) +
              emit_c(2, s + O_p_ap_eq()) + emit_i64(2, ap, sc) + emit_c(2, s + O_slash()) + emit_i64(2, tot, sc) +
              emit_c(2, s + O_p_dm_eq()) + emit_i64(2, dm, sc) + emit_c(2, s + O_slash()) + emit_i64(2, tot, sc) + emit_nl(2, s) in
      sys_exit(1 + ((w + re + u1 + u2) & 0))
    ) : (
      let w = emit_c(1, s + O_p_ar_ok()) + emit_i64(1, tot, sc) + emit_c(1, s + O_slash()) + emit_i64(1, tot, sc) +
              emit_c(1, s + O_p_dp_eq()) + emit_i64(1, dp, sc) + emit_c(1, s + O_slash()) + emit_i64(1, tot, sc) +
              emit_c(1, s + O_p_ap_eq()) + emit_i64(1, ap, sc) + emit_c(1, s + O_slash()) + emit_i64(1, tot, sc) +
              emit_c(1, s + O_p_dm_eq()) + emit_i64(1, dm, sc) + emit_c(1, s + O_slash()) + emit_i64(1, tot, sc) +
              emit_c(1, s + O_p_sc_eq()) + emit_i64(1, ss, sc) +
              emit_c(1, s + O_p_dms_eq()) + emit_i64(1, dms, sc) +
              emit_c(1, s + O_p_ams_eq()) + emit_i64(1, ams, sc) +
              emit_c(1, s + O_p_ebs_eq()) + emit_i64(1, bs, sc) +
              emit_c(1, s + O_p_ar_tail()) in
      sys_exit(0 + ((w + re + u1 + u2) & 0))
    )
  );

effect(fork, execve, wait4, getpid)
fn init_ctx_paths(ctx:int, s:int, paths:int) -> int =
  let root = paths in
  let tf = paths + 512 in
  let bf = paths + 1024 in
  let bs = paths + 1536 in
  let gs_p = paths + 2048 in
  let sh_p = paths + 2560 in
  let ed = paths + 3072 in
  let et = paths + 3584 in
  let es = paths + 4096 in
  let wd = paths + 4608 in
  let tdir = paths + 5120 in
  let dr = derive_root(root, cli_argv_ptr(0), s) in
  let p1 = build_path2(tf, root + (dr & 0), s + O_tasks_rel(), s + O_nl() + 1) in
  let p2 = build_path2(bf, root, s + O_base_rel(), s + O_nl() + 1) in
  let p3 = build_path2(bs, root, s + O_sums_rel(), s + O_nl() + 1) in
  let p4 = build_path2(gs_p, root, s + O_gs_rel(), s + O_nl() + 1) in
  let p5 = build_path2(sh_p, root, s + O_sha_rel(), s + O_nl() + 1) in
  let p6 = build_path2(ed, root, s + O_evo_dir_rel(), s + O_nl() + 1) in
  let p7 = build_path2(et, ed, s + O_slash(), s + O_evo_tsv_name()) in
  let p8 = build_path2(es, ed, s + O_slash(), s + O_sums_rel() + 19) in
  let wdl1 = cat_c(wd, 0, s + O_tmp_pfx()) in
  let wdl2 = cat_i64(wd, wdl1, sys_getpid(), ctx + 16384) in
  wr64(ctx, 8, root) + wr64(ctx, 16, tf) + wr64(ctx, 48, bf) + wr64(ctx, 56, bs) +
  wr64(ctx, 104, wd) + wr64(ctx, 320, gs_p) + wr64(ctx, 328, sh_p) +
  wr64(ctx, 336, ed) + wr64(ctx, 344, et) + wr64(ctx, 352, es) + wr64(ctx, 360, tdir) +
  ((p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + wdl2) & 0);

fn init_ctx_bufs(ctx:int, mem:int, s:int) -> int =
  let e1 = wr64(mem + 3457024, 0, s + O_path_env()) + wr64(mem + 3457024, 8, 0) + wr64(mem + 3457536, 0, 0) in
  wr64(ctx, 0, s) + wr64(ctx, 24, 0) + wr64(ctx, 32, 0) + wr64(ctx, 40, 0) +
  wr64(ctx, 64, 0) + wr64(ctx, 72, 0) + wr64(ctx, 80, 0) + wr64(ctx, 88, 0) + wr64(ctx, 96, 0) +
  wr64(ctx, 112, mem + 32768) + wr64(ctx, 120, mem + 1081344) + wr64(ctx, 128, mem + 2129920) +
  wr64(ctx, 136, mem + 3440640) + wr64(ctx, 144, mem + 3457024) + wr64(ctx, 152, mem + 3457536) +
  wr64(ctx, 240, mem + 3457600) + wr64(ctx, 248, mem + 3457632) +
  wr64(ctx, 256, mem + 3457664) + wr64(ctx, 264, mem + 3457800) +
  wr64(ctx, 272, mem + 2392064) + wr64(ctx, 288, mem + 2654208) +
  wr64(ctx, 296, mem + 2916352) + wr64(ctx, 304, mem + 3178496) +
  wr64(ctx, 384, mem + 3458048) + (e1 & 0);

effect(openat, read, write, close, unlinkat, mkdirat, fstat, pipe2, dup2, fork, execve, wait4, getpid, mmap, exit_group)
fn main(argc_in:int) -> int =
  let mem = sys_mmap_rw(4194304) in
  let ctx = mem in
  let s = mem + 512 in
  let is = init_strs(s) in
  let u1 = init_ctx_bufs(ctx + (is & 0), mem, s) in
  let u2 = init_ctx_paths(ctx + (u1 & 0), s, s + 2624) in
  let pa = parse_args(ctx + (u2 & 0), 1, cli_argc()) in
  run_main(ctx + (pa & 0));
