import "std/slice.gs"

// Pure-GS zero-libc Capability-Based I/O Runtime CLI (tools/gs-cap-runtime/gs_cap.elf).
// Replaces tools/gs-cap-runtime/gs-cap.sh with standalone deterministic ELF64 (0 libc, 0 sh).
// Subcommands:
//   verify <manifest.json>
//   check-effect <file.gs> --manifest <manifest.json>
//   mint-token <manifest.json> [--caps <mask>] [--ttl <seconds>] [--out <token.tsv>]
//   verify-token <token.tsv> <syscall_nr> [arg_flags]

fn c_b(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn wb(p:int, i:int, v:int) -> int =
  let rc = buf_set_byte(p, i, v & 255) in (rc >= 0) ? p : p;
fn load_i32(p:int) -> int = bslice_get_u32_le(p, 0);

// ---- Inlined cap_token_kernel.gs ----
fn ct_has(mask:int, bit:int) -> int =
  bit == 0 ? 1 : (((mask / bit) % 2) == 1 ? 1 : 0);

fn ct_is_hard_denied(nr:int) -> int =
  (nr == 59 || nr == 322 || nr == 101 || nr == 321 || nr == 165 || nr == 246 || nr == 425) ? 1 : 0;

fn ct_mmap_safe(prot:int) -> int =
  ((prot / 4) % 2) == 0 ? 1 : 0;

fn ct_within_scope(cap_mask:int, scope_mask:int) -> int =
  ((ct_has(cap_mask, 1) == 1 && ct_has(scope_mask, 1) == 0) ||
   (ct_has(cap_mask, 2) == 1 && ct_has(scope_mask, 2) == 0) ||
   (ct_has(cap_mask, 4) == 1 && ct_has(scope_mask, 4) == 0) ||
   (ct_has(cap_mask, 8) == 1 && ct_has(scope_mask, 8) == 0) ||
   (ct_has(cap_mask, 16) == 1 && ct_has(scope_mask, 16) == 0)) ? 0 : 1;

fn ct_pure_syscall(nr:int, arg_flags:int) -> int =
  nr == 0 ? 1 : nr == 1 ? 1 : nr == 9 ? ct_mmap_safe(arg_flags) :
  nr == 12 ? 1 : nr == 60 ? 1 : nr == 231 ? 1 : 0;

fn ct_event_loop_syscall(nr:int) -> int =
  (nr == 291 || nr == 233 || nr == 232 || nr == 281 || nr == 228 || nr == 3) ? 1 : 0;

fn ct_net_tcp_syscall(nr:int, arg_flags:int) -> int =
  nr == 41 ? ((arg_flags == 2 || arg_flags == 10) ? 1 : 0) :
  (nr == 49 || nr == 50 || nr == 288 || nr == 42 || nr == 54 || nr == 51 || nr == 52 || nr == 44 || nr == 45 || nr == 48 || nr == 3) ? 1 : 0;

fn ct_net_unix_syscall(nr:int, arg_flags:int) -> int =
  nr == 41 ? (arg_flags == 1 ? 1 : 0) :
  (nr == 49 || nr == 50 || nr == 288 || nr == 42 || nr == 44 || nr == 45 || nr == 48 || nr == 263 || nr == 3) ? 1 : 0;

fn ct_mmap_kv_syscall(nr:int, arg_flags:int) -> int =
  nr == 9 ? ct_mmap_safe(arg_flags) :
  (nr == 257 || nr == 5 || nr == 77 || nr == 11 || nr == 26 || nr == 74 || nr == 75 || nr == 17 || nr == 18 || nr == 316 || nr == 3) ? 1 : 0;

fn cap_token_check(cap_mask:int, scope_mask:int, ttl_s:int, nr:int, arg_flags:int) -> int =
  ttl_s <= 0 ? 0 :
  ct_is_hard_denied(nr) == 1 ? 0 :
  ct_within_scope(cap_mask, scope_mask) == 0 ? 0 :
  ct_pure_syscall(nr, arg_flags) == 1 ? 1 :
  (ct_has(cap_mask, 1) == 1 && ct_event_loop_syscall(nr) == 1) ? 1 :
  (ct_has(cap_mask, 16) == 1 && ct_event_loop_syscall(nr) == 1) ? 1 :
  (ct_has(cap_mask, 2) == 1 && ct_net_tcp_syscall(nr, arg_flags) == 1) ? 1 :
  (ct_has(cap_mask, 4) == 1 && ct_net_unix_syscall(nr, arg_flags) == 1) ? 1 :
  (ct_has(cap_mask, 8) == 1 && ct_mmap_kv_syscall(nr, arg_flags) == 1) ? 1 : 0;

// ---- Total iterate-based byte helpers ----
fn cstrlen_step(i:int, k:int, p:int) -> int = c_b(p, i) == 0 ? i : i + 1;
fn cstrlen(p:int) -> int = iterate(cstrlen_step, 4096, 0, p);

fn cpy_step(i:int, k:int, dst:int, src:int, n:int) -> int =
  i >= n ? i : (let w = wb(dst, i, c_b(src, i)) in (i + 1) + (w & 0));
fn cpy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(cpy_step, n, 0, dst, src, n);

fn cat_c(dst:int, off:int, src:int) -> int =
  let n = cstrlen(src) in
  let w = cpy(dst + off, src, n) in
  let z = wb(dst, off + n, 0) in
  off + n + ((w + z) & 0);

fn cat_n(dst:int, off:int, src:int, n:int) -> int =
  let w = cpy(dst + off, src, n) in
  let z = wb(dst, off + n, 0) in
  off + n + ((w + z) & 0);

fn cat_ch(dst:int, off:int, ch:int) -> int =
  let w = wb(dst, off, ch) in
  let z = wb(dst, off + 1, 0) in
  off + 1 + ((w + z) & 0);

fn cstreq_step(st:int, k:int, a:int, b:int) -> int =
  st < 0 ? st :
  let ca = c_b(a, st) in
  let cb = c_b(b, st) in
  ca != cb ? (0 - 1) : (ca == 0 ? st : st + 1);
fn cstreq(a:int, b:int) -> int =
  let r = iterate(cstreq_step, 4096, 0, a, b) in
  (r >= 0 && c_b(a, r) == 0 && c_b(b, r) == 0) ? 1 : 0;

fn streq_n_step(i:int, k:int, a:int, b:int, n:int) -> int =
  (i < 0 || i >= n) ? i : (c_b(a, i) == c_b(b, i) ? i + 1 : (0 - 1));
fn streq_n(a:int, al:int, b:int, bl:int) -> int =
  al != bl ? 0 :
  let r = iterate(streq_n_step, al + 1, 0, a, b, al) in
  r == al ? 1 : 0;

fn find_ch_step(i:int, k:int, p:int, lim:int, ch:int) -> int =
  i >= lim ? lim : (c_b(p, i) == ch ? i : i + 1);
fn find_ch(p:int, start:int, lim:int, ch:int) -> int =
  start >= lim ? lim : iterate(find_ch_step, lim - start, start, p, lim, ch);

fn rfind_slash_step(i:int, k:int, p:int) -> int =
  i < 0 ? i : (c_b(p, i) == 47 ? i : i - 1);
fn rfind_slash(p:int, start:int) -> int =
  start < 0 ? (0 - 1) : iterate(rfind_slash_step, start + 1, start, p);

fn match_at_step(i:int, k:int, hay:int, pos:int, ndl:int, nl:int) -> int =
  (i < 0 || i >= nl) ? i : (c_b(hay, pos + i) == c_b(ndl, i) ? i + 1 : (0 - 1));
fn match_at(hay:int, pos:int, hl:int, ndl:int, nl:int) -> int =
  (pos + nl > hl) ? 0 : (iterate(match_at_step, nl + 1, 0, hay, pos, ndl, nl) == nl ? 1 : 0);

fn find_sub_step(i:int, k:int, hay:int, hl:int, ndl:int, nl:int) -> int =
  (i < 0 || i + nl > hl) ? (0 - 1) :
  match_at(hay, i, hl, ndl, nl) == 1 ? i : (i + 1);
fn find_sub(hay:int, start:int, hl:int, ndl:int) -> int =
  let nl = cstrlen(ndl) in
  (nl == 0 || start + nl > hl) ? (0 - 1) :
  iterate(find_sub_step, (hl - start) + 1, start, hay, hl, ndl, nl);

// ---- Integer formatting & parsing ----
fn is_uint_step(st:int, k:int, p:int) -> int =
  st < 0 ? st :
  let c = c_b(p, st) in
  c == 0 ? st : ((c >= 48 && c <= 57) ? st + 1 : (0 - 1));
fn is_uint_s(p:int) -> int =
  c_b(p, 0) == 0 ? 0 : (iterate(is_uint_step, 32, 0, p) > 0 ? 1 : 0);

fn parse_u64_step(st:int, k:int, p:int, lim:int, out:int) -> int =
  st >= lim ? st :
  let c = c_b(p, st) in
  (c < 48 || c > 57) ? lim :
  let w = bslice_put_u64_le_ret(out, 0, bslice_get_u64_le(out, 0) * 10 + (c - 48)) in
  (st + 1) + (w & 0);
fn parse_u64_slice(p:int, start:int, lim:int, tmp:int) -> int =
  let z = bslice_put_u64_le_ret(tmp, 0, 0) in
  let r = iterate(parse_u64_step, 32, start, p, lim, tmp + (z & 0)) in
  bslice_get_u64_le(tmp + (r & 0), 0);
fn parse_u64_c(p:int, tmp:int) -> int = parse_u64_slice(p, 0, cstrlen(p), tmp);

fn fmt_rev_step(st:int, k:int, buf:int) -> int =
  let v = st >> 16 in
  let i = st & 65535 in
  v == 0 ? st :
  let w = wb(buf, i, 48 + (v % 10)) in
  (((v / 10) << 16) | (i + 1)) + (w & 0);
fn fmt_cp_step(i:int, k:int, dst:int, tmp:int, n:int) -> int =
  i >= n ? i : (let w = wb(dst, i, c_b(tmp, n - 1 - i)) in (i + 1) + (w & 0));
fn fmt_u64(dst:int, off:int, v:int, tmp:int) -> int =
  v == 0 ? cat_ch(dst, off, 48) :
  let st = iterate(fmt_rev_step, 24, (v << 16), tmp) in
  let n = st & 65535 in
  let w = iterate(fmt_cp_step, n, 0, dst + off, tmp, n) in
  let z = wb(dst, off + n, 0) in
  off + n + ((w + z) & 0);

// ---- Low-level I/O ----
effect(fs_rw)
fn wr_all_step(off:int, k:int, fd:int, buf:int, n:int) -> int =
  off >= n ? off :
  let r = sys_write(fd, buf + off, n - off) in
  r <= 0 ? n : off + r;
fn wr_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : iterate(wr_all_step, 4096, 0, fd, buf, n);

fn rd_all_step(off:int, k:int, fd:int, buf:int, cap:int) -> int =
  off >= cap ? off :
  let r = sys_read(fd, buf + off, cap - off) in
  r <= 0 ? off : off + r;
fn rd_all(fd:int, buf:int, cap:int) -> int =
  cap <= 0 ? 0 : iterate(rd_all_step, 4096, 0, fd, buf, cap);

effect(mmap, fs_rw) fn emit_c(fd:int, p:int) -> int = wr_all(fd, p, cstrlen(p));
fn emit_u64(fd:int, v:int, sc:int) -> int =
  let n = fmt_u64(sc, 0, v, sc + 64) in wr_all(fd, sc, n);

fn file_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 : (let c = sys_close(fd) in 1 + (c & 0));

fn read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let n = rd_all(fd, buf, cap) in
  let c = sys_close(fd + (n & 0)) in
  n + (c & 0);

fn write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 420) in
  fd < 0 ? (0 - 1) :
  let w = wr_all(fd, buf, n) in
  let c = sys_close(fd + (w & 0)) in
  w + (c & 0);

// ---- Run gs_sha256.elf on a file path under empty env ----
effect(proc, fs_ro, fs_rw, mmap)
fn sha256_file(ctx:int, path:int, out_hex:int) -> int =
  let pfd = bslice_get_u64_le(ctx, 16) in
  let stp = bslice_get_u64_le(ctx, 24) in
  let av = bslice_get_u64_le(ctx, 32) in
  let ev = bslice_get_u64_le(ctx, 40) in
  let ob = bslice_get_u64_le(ctx, 48) in
  let sha_elf = bslice_get_u64_le(ctx, 56) in
  let u = bslice_put_u64_le_ret(av, 0, sha_elf) + bslice_put_u64_le_ret(av, 8, path) + bslice_put_u64_le_ret(av, 16, 0) + bslice_put_u64_le_ret(ev, 0, 0) in
  let pr = sys_pipe2(pfd + (u & 0), 0) in
  pr < 0 ? (0 - 1) :
  let rfd = load_i32(pfd) in
  let wfd = load_i32(pfd + 4) in
  let pid = sys_fork() in
  pid == 0 ? (
    let c1 = sys_close(rfd) in
    let d1 = sys_dup2(wfd + (c1 & 0), 1) in
    let c2 = sys_close(wfd + (d1 & 0)) in
    let ex = sys_execve(sha_elf + (c2 & 0), av, ev) in
    sys_exit(127 + (ex & 0))
  ) :
  pid < 0 ? (let c1 = sys_close(rfd) in let c2 = sys_close(wfd) in (0 - 1) + ((c1 + c2) & 0)) :
  let c1 = sys_close(wfd) in
  let n = rd_all(rfd + (c1 & 0), ob, 256) in
  let c2 = sys_close(rfd + (n & 0)) in
  let wt = sys_wait4(pid + (c2 & 0), stp, 0, 0) in
  let w_ok = (wt > 0 && load_i32(stp) == 0 && n >= 64) ? 1 : 0 in
  w_ok == 0 ? (0 - 1) :
  let cp = cpy(out_hex, ob, 64) in
  let z = wb(out_hex, 64, 0) in
  64 + ((cp + z) & 0);

fn sha256_str(ctx:int, buf:int, len:int, out_hex:int) -> int =
  let tmp = bslice_get_u64_le(ctx, 64) in
  let w = write_file(tmp, buf, len) in
  let r = sha256_file(ctx + (w & 0), tmp, out_hex) in
  let u = sys_unlinkat(0 - 100, tmp + (r & 0), 0) in
  r + (u & 0);

// ---- String constants stored in arena at base s ----
fn put_b(s:int, off:int, b:int) -> int = wb(s, off, b);
fn put_s(s:int, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  wb(s, off, c0) + wb(s, off + 1, c1) + wb(s, off + 2, c2) + wb(s, off + 3, c3);

fn O_nl() -> int = 0;
fn O_tab() -> int = 2;
fn O_dot() -> int = 4;
fn O_slash() -> int = 6;
fn O_comma() -> int = 8;
fn O_pipe() -> int = 10;
fn O_sha_rel() -> int = 16;
fn O_tmp_pfx() -> int = 64;
fn O_usage() -> int = 96;
fn O_f_help() -> int = 384;
fn O_f_h() -> int = 392;
fn O_f_help_w() -> int = 396;
fn O_sub_ver() -> int = 404;
fn O_sub_chk() -> int = 416;
fn O_sub_mint() -> int = 432;
fn O_sub_vtok() -> int = 448;
fn O_f_man() -> int = 464;
fn O_f_caps() -> int = 480;
fn O_f_ttl() -> int = 488;
fn O_f_out() -> int = 496;
fn O_k_name() -> int = 504;
fn O_k_ver() -> int = 516;
fn O_k_entry() -> int = 528;
fn O_k_caps() -> int = 540;
fn O_cap_pfx() -> int = 552;
fn O_cap_pure() -> int = 560;
fn O_cap_ev() -> int = 572;
fn O_cap_tcp() -> int = 588;
fn O_cap_unix() -> int = 604;
fn O_cap_mmap() -> int = 620;
fn O_cap_http() -> int = 636;
fn O_tok_hdr() -> int = 652;
fn O_t_ver() -> int = 672;
fn O_t_cm() -> int = 688;
fn O_t_sm() -> int = 704;
fn O_t_ttl() -> int = 720;
fn O_t_msha() -> int = 736;
fn O_t_tsha() -> int = 760;

// Prefix messages
fn O_m_unk_sub() -> int = 800;
fn O_m_miss_man() -> int = 840;
fn O_m_miss_fld() -> int = 896;
fn O_m_man_eq() -> int = 944;
fn O_m_empty_caps() -> int = 960;
fn O_m_bad_cap() -> int = 1008;
fn O_m_cap_eq() -> int = 1056;
fn O_m_hd_fail() -> int = 1072;
fn O_m_nr_eq() -> int = 1128;
fn O_m_fl_eq() -> int = 1140;
fn O_m_ver_ok() -> int = 1152;
fn O_m_caps_eq() -> int = 1180;
fn O_m_msha_eq() -> int = 1192;
fn O_m_ver_tail() -> int = 1212;
fn O_m_eff_unk() -> int = 1244;
fn O_m_eff_msrc() -> int = 1280;
fn O_m_eff_deny() -> int = 1320;
fn O_m_eff_pass() -> int = 1352;
fn O_m_req_eq() -> int = 1384;
fn O_m_gr_eq() -> int = 1404;
fn O_m_miss_eq() -> int = 1424;
fn O_m_tok_unk() -> int = 1440;
fn O_m_tok_inv() -> int = 1480;
fn O_m_tok_deny() -> int = 1528;
fn O_m_sm_eq() -> int = 1592;
fn O_m_ttl_eq() -> int = 1608;
fn O_m_tok_mint() -> int = 1620;
fn O_m_cm_eq() -> int = 1648;
fn O_m_tsha_eq() -> int = 1664;
fn O_m_tc_miss() -> int = 1680;
fn O_m_tc_tamp() -> int = 1728;
fn O_m_tc_ok() -> int = 1784;
fn O_m_tc_no() -> int = 1824;

// Effect scan patterns
fn O_p_http1() -> int = 1872;
fn O_p_stor() -> int = 1892;
fn O_p_mkv() -> int = 1912;
fn O_p_epc() -> int = 1928;
fn O_p_epw() -> int = 1948;
fn O_p_epctl() -> int = 1968;
fn O_p_afi() -> int = 1984;
fn O_p_tcpl() -> int = 2000;
fn O_p_tcpc() -> int = 2016;
fn O_p_afu() -> int = 2032;
fn O_p_uxl() -> int = 2048;
fn O_p_uxc() -> int = 2064;

fn wr_str_bytes(buf:int, off:int, a:int) -> int = wb(buf, off, a);

// Helper: copy ASCII string using packed byte writer via python-generated init below
fn init_strs(s:int) -> int =
  let a = init_s1(s) in
  let b = init_s2(s + (a & 0)) in
  let c = init_s3(s + (b & 0)) in
  let d = init_s4(s + (c & 0)) in
  (a + b + c + d) & 0;

fn w8(s:int, o:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> int =
  wb(s, o, b0) + wb(s, o+1, b1) + wb(s, o+2, b2) + wb(s, o+3, b3) +
  wb(s, o+4, b4) + wb(s, o+5, b5) + wb(s, o+6, b6) + wb(s, o+7, b7);

fn w4(s:int, o:int, b0:int, b1:int, b2:int, b3:int) -> int =
  wb(s, o, b0) + wb(s, o+1, b1) + wb(s, o+2, b2) + wb(s, o+3, b3);

fn w1(s:int, o:int, b0:int) -> int = wb(s, o, b0);

fn init_s1(s:int) -> int =
  wb(s, O_nl(), 10) + wb(s, O_nl()+1, 0) +
  wb(s, O_tab(), 9) + wb(s, O_tab()+1, 0) +
  wb(s, O_dot(), 46) + wb(s, O_dot()+1, 0) +
  wb(s, O_slash(), 47) + wb(s, O_slash()+1, 0) +
  wb(s, O_comma(), 44) + wb(s, O_comma()+1, 0) +
  wb(s, O_pipe(), 124) + wb(s, O_pipe()+1, 0) +
  // /selfhost-pure-gs/bin/gs_sha256.elf
  w8(s, O_sha_rel(), 47,115,101,108,102,104,111,115) +
  w8(s, O_sha_rel()+8, 116,45,112,117,114,101,45,103) +
  w8(s, O_sha_rel()+16, 115,47,98,105,110,47,103,115) +
  w8(s, O_sha_rel()+24, 95,115,104,97,50,53,54,46) +
  w4(s, O_sha_rel()+32, 101,108,102,0) +
  // /tmp/.gs_cap_
  w8(s, O_tmp_pfx(), 47,116,109,112,47,46,103,115) +
  w8(s, O_tmp_pfx()+8, 95,99,97,112,95,0,0,0) +
  // Usage:
  //   gs-cap.sh verify <manifest.json>
  //   gs-cap.sh check-effect <file.gs> --manifest <manifest.json>
  //   gs-cap.sh mint-token <manifest.json> [--caps <mask>] [--ttl <seconds>] [--out <token.tsv>]
  //   gs-cap.sh verify-token <token.tsv> <syscall_nr> [arg_flags]
  init_usage(s);

fn init_usage(s:int) -> int =
  let o = O_usage() in
  w8(s, o, 85,115,97,103,101,58,10,32) +
  w8(s, o+8, 32,103,115,45,99,97,112,46) +
  w8(s, o+16, 115,104,32,118,101,114,105,102) +
  w8(s, o+24, 121,32,60,109,97,110,105,102) +
  w8(s, o+32, 101,115,116,46,106,115,111,110) +
  w8(s, o+40, 62,10,32,32,103,115,45,99) +
  w8(s, o+48, 97,112,46,115,104,32,99,104) +
  w8(s, o+56, 101,99,107,45,101,102,102,101) +
  w8(s, o+64, 99,116,32,60,102,105,108,101) +
  w8(s, o+72, 46,103,115,62,32,45,45,109) +
  w8(s, o+80, 97,110,105,102,101,115,116,32) +
  w8(s, o+88, 60,109,97,110,105,102,101,115) +
  w8(s, o+96, 116,46,106,115,111,110,62,10) +
  w8(s, o+104, 32,32,103,115,45,99,97,112) +
  w8(s, o+112, 46,115,104,32,109,105,110,116) +
  w8(s, o+120, 45,116,111,107,101,110,32,60) +
  w8(s, o+128, 109,97,110,105,102,101,115,116) +
  w8(s, o+136, 46,106,115,111,110,62,32,91) +
  w8(s, o+144, 45,45,99,97,112,115,32,60) +
  w8(s, o+152, 109,97,115,107,62,93,32,91) +
  w8(s, o+160, 45,45,116,116,108,32,60,115) +
  w8(s, o+168, 101,99,111,110,100,115,62,93) +
  w8(s, o+176, 32,91,45,45,111,117,116,32) +
  w8(s, o+184, 60,116,111,107,101,110,46,116) +
  w8(s, o+192, 115,118,62,93,10,32,32,103) +
  w8(s, o+200, 115,45,99,97,112,46,115,104) +
  w8(s, o+208, 32,118,101,114,105,102,121,45) +
  w8(s, o+216, 116,111,107,101,110,32,60,116) +
  w8(s, o+224, 111,107,101,110,46,116,115,118) +
  w8(s, o+232, 62,32,60,115,121,115,99,97) +
  w8(s, o+240, 108,108,95,110,114,62,32,91) +
  w8(s, o+248, 97,114,103,95,102,108,97,103) +
  w4(s, o+256, 115,93,10,0);

fn init_s2(s:int) -> int =
  // --help, -h, help
  w8(s, O_f_help(), 45,45,104,101,108,112,0,0) +
  w4(s, O_f_h(), 45,104,0,0) +
  w8(s, O_f_help_w(), 104,101,108,112,0,0,0,0) +
  // verify, check-effect, mint-token, verify-token
  w8(s, O_sub_ver(), 118,101,114,105,102,121,0,0) +
  w8(s, O_sub_chk(), 99,104,101,99,107,45,101,102) +
  w8(s, O_sub_chk()+8, 102,101,99,116,0,0,0,0) +
  w8(s, O_sub_mint(), 109,105,110,116,45,116,111,107) +
  w4(s, O_sub_mint()+8, 101,110,0,0) +
  w8(s, O_sub_vtok(), 118,101,114,105,102,121,45,116) +
  w8(s, O_sub_vtok()+8, 111,107,101,110,0,0,0,0) +
  // --manifest, --caps, --ttl, --out
  w8(s, O_f_man(), 45,45,109,97,110,105,102,101) +
  w4(s, O_f_man()+8, 115,116,0,0) +
  w8(s, O_f_caps(), 45,45,99,97,112,115,0,0) +
  w8(s, O_f_ttl(), 45,45,116,116,108,0,0,0) +
  w8(s, O_f_out(), 45,45,111,117,116,0,0,0) +
  // "name", "version", "entry", "caps"
  w8(s, O_k_name(), 34,110,97,109,101,34,0,0) +
  w8(s, O_k_ver(), 34,118,101,114,115,105,111,110) +
  w4(s, O_k_ver()+8, 34,0,0,0) +
  w8(s, O_k_entry(), 34,101,110,116,114,121,34,0) +
  w8(s, O_k_caps(), 34,99,97,112,115,34,0,0) +
  // cap: strings
  w8(s, O_cap_pfx(), 99,97,112,58,0,0,0,0) +
  w8(s, O_cap_pure(), 99,97,112,58,112,117,114,101) + w1(s, O_cap_pure()+8, 0) +
  w8(s, O_cap_ev(), 99,97,112,58,101,118,101,110) +
  w8(s, O_cap_ev()+8, 116,45,108,111,111,112,0,0) +
  w8(s, O_cap_tcp(), 99,97,112,58,110,101,116,45) +
  w4(s, O_cap_tcp()+8, 116,99,112,0) +
  w8(s, O_cap_unix(), 99,97,112,58,110,101,116,45) +
  w8(s, O_cap_unix()+8, 117,110,105,120,0,0,0,0) +
  w8(s, O_cap_mmap(), 99,97,112,58,109,109,97,112) +
  w4(s, O_cap_mmap()+8, 45,107,118,0) +
  w8(s, O_cap_http(), 99,97,112,58,104,116,116,112) +
  w4(s, O_cap_http()+8, 49,0,0,0) +
  // gs-cap-tok-v1|
  w8(s, O_tok_hdr(), 103,115,45,99,97,112,45,116) +
  w8(s, O_tok_hdr()+8, 111,107,45,118,49,124,0,0) +
  // version\tv1\n
  w8(s, O_t_ver(), 118,101,114,115,105,111,110,9) +
  w4(s, O_t_ver()+8, 118,49,10,0) +
  // cap_mask\t
  w8(s, O_t_cm(), 99,97,112,95,109,97,115,107) + w4(s, O_t_cm()+8, 9,0,0,0) +
  // scope_mask\t
  w8(s, O_t_sm(), 115,99,111,112,101,95,109,97) + w4(s, O_t_sm()+8, 115,107,9,0) +
  // ttl_s\t
  w8(s, O_t_ttl(), 116,116,108,95,115,9,0,0) +
  // manifest_sha256\t
  w8(s, O_t_msha(), 109,97,110,105,102,101,115,116) +
  w8(s, O_t_msha()+8, 95,115,104,97,50,53,54,9) + w1(s, O_t_msha()+16, 0) +
  // token_sha256\t
  w8(s, O_t_tsha(), 116,111,107,101,110,95,115,104) +
  w8(s, O_t_tsha()+8, 97,50,53,54,9,0,0,0);

fn init_s3(s:int) -> int =
  // GS_CAP=FAIL unknown_subcommand=
  w8(s, O_m_unk_sub(), 71,83,95,67,65,80,61,70) +
  w8(s, O_m_unk_sub()+8, 65,73,76,32,117,110,107,110) +
  w8(s, O_m_unk_sub()+16, 111,119,110,95,115,117,98,99) +
  w8(s, O_m_unk_sub()+24, 111,109,109,97,110,100,61,0) +
  // GS_CAP=FAIL reason=missing_manifest path=
  w8(s, O_m_miss_man(), 71,83,95,67,65,80,61,70) +
  w8(s, O_m_miss_man()+8, 65,73,76,32,114,101,97,115) +
  w8(s, O_m_miss_man()+16, 111,110,61,109,105,115,115,105) +
  w8(s, O_m_miss_man()+24, 110,103,95,109,97,110,105,102) +
  w8(s, O_m_miss_man()+32, 101,115,116,32,112,97,116,104) +
  w4(s, O_m_miss_man()+40, 61,0,0,0) +
  // GS_CAP=FAIL reason=schema_missing_field field=
  w8(s, O_m_miss_fld(), 71,83,95,67,65,80,61,70) +
  w8(s, O_m_miss_fld()+8, 65,73,76,32,114,101,97,115) +
  w8(s, O_m_miss_fld()+16, 111,110,61,115,99,104,101,109) +
  w8(s, O_m_miss_fld()+24, 97,95,109,105,115,115,105,110) +
  w8(s, O_m_miss_fld()+32, 103,95,102,105,101,108,100,32) +
  w8(s, O_m_miss_fld()+40, 102,105,101,108,100,61,0,0) +
  // " manifest="
  w8(s, O_m_man_eq(), 32,109,97,110,105,102,101,115) +
  w4(s, O_m_man_eq()+8, 116,61,0,0) +
  // GS_CAP=FAIL reason=empty_or_missing_caps manifest=
  w8(s, O_m_empty_caps(), 71,83,95,67,65,80,61,70) +
  w8(s, O_m_empty_caps()+8, 65,73,76,32,114,101,97,115) +
  w8(s, O_m_empty_caps()+16, 111,110,61,101,109,112,116,121) +
  w8(s, O_m_empty_caps()+24, 95,111,114,95,109,105,115,115) +
  w8(s, O_m_empty_caps()+32, 105,110,103,95,99,97,112,115) +
  w8(s, O_m_empty_caps()+40, 32,109,97,110,105,102,101,115) +
  w4(s, O_m_empty_caps()+48, 116,61,0,0) +
  // GS_CAP=FAIL reason=forbidden_or_unknown_cap cap=
  w8(s, O_m_bad_cap(), 71,83,95,67,65,80,61,70) +
  w8(s, O_m_bad_cap()+8, 65,73,76,32,114,101,97,115) +
  w8(s, O_m_bad_cap()+16, 111,110,61,102,111,114,98,105) +
  w8(s, O_m_bad_cap()+24, 100,100,101,110,95,111,114,95) +
  w8(s, O_m_bad_cap()+32, 117,110,107,110,111,119,110,95) +
  w8(s, O_m_bad_cap()+40, 99,97,112,32,99,97,112,61) + w1(s, O_m_bad_cap()+48, 0) +
  // GS_CAP_VERIFY=FAIL reason=hard_deny_violation mask=
  w8(s, O_m_hd_fail(), 71,83,95,67,65,80,95,86) +
  w8(s, O_m_hd_fail()+8, 69,82,73,70,89,61,70,65) +
  w8(s, O_m_hd_fail()+16, 73,76,32,114,101,97,115,111) +
  w8(s, O_m_hd_fail()+24, 110,61,104,97,114,100,95,100) +
  w8(s, O_m_hd_fail()+32, 101,110,121,95,118,105,111,108) +
  w8(s, O_m_hd_fail()+40, 97,116,105,111,110,32,109,97) +
  w4(s, O_m_hd_fail()+48, 115,107,61,0) +
  // " nr=", " flags="
  w8(s, O_m_nr_eq(), 32,110,114,61,0,0,0,0) +
  w8(s, O_m_fl_eq(), 32,102,108,97,103,115,61,0) +
  // GS_CAP_VERIFY=PASS mask=
  w8(s, O_m_ver_ok(), 71,83,95,67,65,80,95,86) +
  w8(s, O_m_ver_ok()+8, 69,82,73,70,89,61,80,65) +
  w8(s, O_m_ver_ok()+16, 83,83,32,109,97,115,107,61) + w1(s, O_m_ver_ok()+24, 0) +
  // " caps=", " manifest_sha=", " hard_deny=8/8 zero_libc=1\n"
  w8(s, O_m_caps_eq(), 32,99,97,112,115,61,0,0) +
  w8(s, O_m_msha_eq(), 32,109,97,110,105,102,101,115) +
  w8(s, O_m_msha_eq()+8, 116,95,115,104,97,61,0,0) +
  w8(s, O_m_ver_tail(), 32,104,97,114,100,95,100,101) +
  w8(s, O_m_ver_tail()+8, 110,121,61,56,47,56,32,122) +
  w8(s, O_m_ver_tail()+16, 101,114,111,95,108,105,98,99) +
  w4(s, O_m_ver_tail()+24, 61,49,10,0);

fn init_s4(s:int) -> int =
  // GS_CAP_EFFECT=FAIL unknown_arg=
  w8(s, O_m_eff_unk(), 71,83,95,67,65,80,95,69) +
  w8(s, O_m_eff_unk()+8, 70,70,69,67,84,61,70,65) +
  w8(s, O_m_eff_unk()+16, 73,76,32,117,110,107,110,111) +
  w8(s, O_m_eff_unk()+24, 119,110,95,97,114,103,61,0) +
  // GS_CAP_EFFECT=FAIL missing_source=
  w8(s, O_m_eff_msrc(), 71,83,95,67,65,80,95,69) +
  w8(s, O_m_eff_msrc()+8, 70,70,69,67,84,61,70,65) +
  w8(s, O_m_eff_msrc()+16, 73,76,32,109,105,115,115,105) +
  w8(s, O_m_eff_msrc()+24, 110,103,95,115,111,117,114,99) +
  w4(s, O_m_eff_msrc()+32, 101,61,0,0) +
  // GS_CAP_EFFECT=DENY file=
  w8(s, O_m_eff_deny(), 71,83,95,67,65,80,95,69) +
  w8(s, O_m_eff_deny()+8, 70,70,69,67,84,61,68,69) +
  w8(s, O_m_eff_deny()+16, 78,89,32,102,105,108,101,61) + w1(s, O_m_eff_deny()+24, 0) +
  // GS_CAP_EFFECT=PASS file=
  w8(s, O_m_eff_pass(), 71,83,95,67,65,80,95,69) +
  w8(s, O_m_eff_pass()+8, 70,70,69,67,84,61,80,65) +
  w8(s, O_m_eff_pass()+16, 83,83,32,102,105,108,101,61) + w1(s, O_m_eff_pass()+24, 0) +
  // " required_mask=", " granted_mask=", " missing="
  w8(s, O_m_req_eq(), 32,114,101,113,117,105,114,101) +
  w8(s, O_m_req_eq()+8, 100,95,109,97,115,107,61,0) +
  w8(s, O_m_gr_eq(), 32,103,114,97,110,116,101,100) +
  w8(s, O_m_gr_eq()+8, 95,109,97,115,107,61,0,0) +
  w8(s, O_m_miss_eq(), 32,109,105,115,115,105,110,103) + w4(s, O_m_miss_eq()+8, 61,0,0,0) +
  // GS_CAP_TOKEN=FAIL unknown_arg=
  w8(s, O_m_tok_unk(), 71,83,95,67,65,80,95,84) +
  w8(s, O_m_tok_unk()+8, 79,75,69,78,61,70,65,73) +
  w8(s, O_m_tok_unk()+16, 76,32,117,110,107,110,111,119) +
  w8(s, O_m_tok_unk()+24, 110,95,97,114,103,61,0,0) +
  // GS_CAP_TOKEN=FAIL invalid_numeric_param\n
  w8(s, O_m_tok_inv(), 71,83,95,67,65,80,95,84) +
  w8(s, O_m_tok_inv()+8, 79,75,69,78,61,70,65,73) +
  w8(s, O_m_tok_inv()+16, 76,32,105,110,118,97,108,105) +
  w8(s, O_m_tok_inv()+24, 100,95,110,117,109,101,114,105) +
  w8(s, O_m_tok_inv()+32, 99,95,112,97,114,97,109,10) + w1(s, O_m_tok_inv()+40, 0) +
  // GS_CAP_TOKEN=DENY reason=scope_escalation_or_expired cap_mask=
  w8(s, O_m_tok_deny(), 71,83,95,67,65,80,95,84) +
  w8(s, O_m_tok_deny()+8, 79,75,69,78,61,68,69,78) +
  w8(s, O_m_tok_deny()+16, 89,32,114,101,97,115,111,110) +
  w8(s, O_m_tok_deny()+24, 61,115,99,111,112,101,95,101) +
  w8(s, O_m_tok_deny()+32, 115,99,97,108,97,116,105,111) +
  w8(s, O_m_tok_deny()+40, 110,95,111,114,95,101,120,112) +
  w8(s, O_m_tok_deny()+48, 105,114,101,100,32,99,97,112) +
  w8(s, O_m_tok_deny()+56, 95,109,97,115,107,61,0,0) +
  // " scope_mask=", " ttl_s=", " cap_mask=", " token_sha="
  w8(s, O_m_sm_eq(), 32,115,99,111,112,101,95,109) +
  w8(s, O_m_sm_eq()+8, 97,115,107,61,0,0,0,0) +
  w8(s, O_m_ttl_eq(), 32,116,116,108,95,115,61,0) +
  w8(s, O_m_cm_eq(), 32,99,97,112,95,109,97,115) + w4(s, O_m_cm_eq()+8, 107,61,0,0) +
  w8(s, O_m_tsha_eq(), 32,116,111,107,101,110,95,115) + w4(s, O_m_tsha_eq()+8, 104,97,61,0) +
  // GS_CAP_TOKEN=MINTED out=
  w8(s, O_m_tok_mint(), 71,83,95,67,65,80,95,84) +
  w8(s, O_m_tok_mint()+8, 79,75,69,78,61,77,73,78) +
  w8(s, O_m_tok_mint()+16, 84,69,68,32,111,117,116,61) + w1(s, O_m_tok_mint()+24, 0) +
  // GS_CAP_TOKEN_CHECK=FAIL missing_token=
  w8(s, O_m_tc_miss(), 71,83,95,67,65,80,95,84) +
  w8(s, O_m_tc_miss()+8, 79,75,69,78,95,67,72,69) +
  w8(s, O_m_tc_miss()+16, 67,75,61,70,65,73,76,32) +
  w8(s, O_m_tc_miss()+24, 109,105,115,115,105,110,103,95) +
  w8(s, O_m_tc_miss()+32, 116,111,107,101,110,61,0,0) +
  // GS_CAP_TOKEN_CHECK=DENY reason=tampered_token_sha256\n
  w8(s, O_m_tc_tamp(), 71,83,95,67,65,80,95,84) +
  w8(s, O_m_tc_tamp()+8, 79,75,69,78,95,67,72,69) +
  w8(s, O_m_tc_tamp()+16, 67,75,61,68,69,78,89,32) +
  w8(s, O_m_tc_tamp()+24, 114,101,97,115,111,110,61,116) +
  w8(s, O_m_tc_tamp()+32, 97,109,112,101,114,101,100,95) +
  w8(s, O_m_tc_tamp()+40, 116,111,107,101,110,95,115,104) +
  w8(s, O_m_tc_tamp()+48, 97,50,53,54,10,0,0,0) +
  // GS_CAP_TOKEN_CHECK=ALLOW cap_mask=
  w8(s, O_m_tc_ok(), 71,83,95,67,65,80,95,84) +
  w8(s, O_m_tc_ok()+8, 79,75,69,78,95,67,72,69) +
  w8(s, O_m_tc_ok()+16, 67,75,61,65,76,76,79,87) +
  w4(s, O_m_tc_ok()+24, 32,99,97,112) + w8(s, O_m_tc_ok()+28, 95,109,97,115,107,61,0,0) +
  // GS_CAP_TOKEN_CHECK=DENY cap_mask=
  w8(s, O_m_tc_no(), 71,83,95,67,65,80,95,84) +
  w8(s, O_m_tc_no()+8, 79,75,69,78,95,67,72,69) +
  w8(s, O_m_tc_no()+16, 67,75,61,68,69,78,89,32) +
  w8(s, O_m_tc_no()+24, 99,97,112,95,109,97,115,107) + w4(s, O_m_tc_no()+32, 61,0,0,0) +
  init_pats(s);

fn init_pats(s:int) -> int =
  // std/http1, std/storage, mmap_kv, epoll_create, epoll_wait, epoll_ctl
  w8(s, O_p_http1(), 115,116,100,47,104,116,116,112) + w4(s, O_p_http1()+8, 49,0,0,0) +
  w8(s, O_p_stor(), 115,116,100,47,115,116,111,114) + w4(s, O_p_stor()+8, 97,103,101,0) +
  w8(s, O_p_mkv(), 109,109,97,112,95,107,118,0) +
  w8(s, O_p_epc(), 101,112,111,108,108,95,99,114) + w8(s, O_p_epc()+8, 101,97,116,101,0,0,0,0) +
  w8(s, O_p_epw(), 101,112,111,108,108,95,119,97) + w4(s, O_p_epw()+8, 105,116,0,0) +
  w8(s, O_p_epctl(), 101,112,111,108,108,95,99,116) + w4(s, O_p_epctl()+8, 108,0,0,0) +
  // AF_INET, tcp_listen, tcp_connect, AF_UNIX, unix_listen, unix_connect
  w8(s, O_p_afi(), 65,70,95,73,78,69,84,0) +
  w8(s, O_p_tcpl(), 116,99,112,95,108,105,115,116) + w4(s, O_p_tcpl()+8, 101,110,0,0) +
  w8(s, O_p_tcpc(), 116,99,112,95,99,111,110,110) + w4(s, O_p_tcpc()+8, 101,99,116,0) +
  w8(s, O_p_afu(), 65,70,95,85,78,73,88,0) +
  w8(s, O_p_uxl(), 117,110,105,120,95,108,105,115) + w4(s, O_p_uxl()+8, 116,101,110,0) +
  w8(s, O_p_uxc(), 117,110,105,120,95,99,111,110) + w8(s, O_p_uxc()+8, 110,101,99,116,0,0,0,0);

// ---- Manifest parsing ----
// ctx layout:
//  0: s (string table)
//  8: buf (file buf 262144)
// 16: pipe_fds
// 24: status_ptr
// 32: argv_buf
// 40: env_buf
// 48: sha_out_buf
// 56: sha_elf_path
// 64: tmp_file_path
// 72: cap_csv_buf
// 80: cap_mask (out)
// 88: cap_csv_len (out)
// 96: scratch (4096)
//104: hex1 (128)
//112: hex2 (128)
//120: cap_tok_buf (128)

fn is_cap_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45 || c == 58) ? 1 : 0;

fn scan_cap_end_step(i:int, k:int, b:int, lim:int) -> int =
  i >= lim ? lim : (c_b(b, i) == 34 ? i : i + 1);

fn cap_bit_for(s:int, tok:int) -> int =
  cstreq(tok, s + O_cap_pure()) == 1 ? 0 :
  cstreq(tok, s + O_cap_ev()) == 1 ? 1 :
  cstreq(tok, s + O_cap_tcp()) == 1 ? 2 :
  cstreq(tok, s + O_cap_unix()) == 1 ? 4 :
  cstreq(tok, s + O_cap_mmap()) == 1 ? 8 :
  cstreq(tok, s + O_cap_http()) == 1 ? 16 : (0 - 1);

fn parse_caps_step(st:int, k:int, ctx:int, b:int, lim:int, mf:int) -> int =
  let pos = st & 1048575 in
  let cnt = st >> 20 in
  pos >= lim ? st :
  let q = find_sub(b, pos, lim, bslice_get_u64_le(ctx, 0) + O_cap_pfx()) in
  q < 0 ? (lim | (cnt << 20)) :
  let s = bslice_get_u64_le(ctx, 0) in
  let e = iterate(scan_cap_end_step, 128, q, b, lim) in
  let tl = e - q in
  let tok = bslice_get_u64_le(ctx, 120) in
  let cw = cat_n(tok, 0, b + q, tl) in
  let bit = cap_bit_for(s, tok + (cw & 0)) in
  bit < 0 ? (
    let w = emit_c(2, s + O_m_bad_cap()) + emit_c(2, tok) +
            emit_c(2, s + O_m_man_eq()) + emit_c(2, mf) + emit_c(2, s + O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let m0 = bslice_get_u64_le(ctx, 80) in
  let csv = bslice_get_u64_le(ctx, 72) in
  let cl0 = bslice_get_u64_le(ctx, 88) in
  let cl1 = cl0 > 0 ? cat_ch(csv, cl0, 44) : 0 in
  let cl2 = cat_n(csv, cl1, tok, tl) in
  let u = bslice_put_u64_le_ret(ctx, 80, m0 | bit) + bslice_put_u64_le_ret(ctx, 88, cl2) in
  (e + 1) | (((cnt + 1) << 20) + (u & 0));

fn check_manifest_field(ctx:int, b:int, blen:int, field_off:int, mf:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  find_sub(b, 0, blen, s + field_off) >= 0 ? 0 :
  let w = emit_c(2, s + O_m_miss_fld()) + emit_c(2, s + field_off) +
          emit_c(2, s + O_m_man_eq()) + emit_c(2, mf) + emit_c(2, s + O_nl()) in
  sys_exit(1 + (w & 0));

fn check_manifest_schema(ctx:int, mf:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  file_exists(mf) == 0 ? (
    let w = emit_c(2, s + O_m_miss_man()) + emit_c(2, mf) + emit_c(2, s + O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let b = bslice_get_u64_le(ctx, 8) in
  let blen = read_file(mf, b, 262144) in
  let f1 = check_manifest_field(ctx, b, blen, O_k_name(), mf) in
  let f2 = check_manifest_field(ctx + (f1 & 0), b, blen, O_k_ver(), mf) in
  let f3 = check_manifest_field(ctx + (f2 & 0), b, blen, O_k_entry(), mf) in
  let f4 = check_manifest_field(ctx + (f3 & 0), b, blen, O_k_caps(), mf) in
  let z = bslice_put_u64_le_ret(ctx + (f4 & 0), 80, 0) + bslice_put_u64_le_ret(ctx, 88, 0) in
  let p_caps = find_sub(b, 0, blen, s + O_k_caps()) in
  let p_arr = p_caps >= 0 ? find_ch(b, p_caps, blen, 91) : blen in
  let p_end = find_ch(b, p_arr, blen, 93) in
  let st = iterate(parse_caps_step, 128, p_arr + (z & 0), ctx, b, p_end, mf) in
  let cnt = st >> 20 in
  cnt == 0 ? (
    let w = emit_c(2, s + O_m_empty_caps()) + emit_c(2, mf) + emit_c(2, s + O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  cnt;

// ---- Hard-deny 8/8 check ----
fn hd_pair_check(ctx:int, mask:int, nr:int, fl:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let sc = bslice_get_u64_le(ctx, 96) in
  cap_token_check(mask, mask, 60, nr, fl) == 0 ? 0 :
  let w = emit_c(2, s + O_m_hd_fail()) + emit_u64(2, mask, sc) +
          emit_c(2, s + O_m_nr_eq()) + emit_u64(2, nr, sc) +
          emit_c(2, s + O_m_fl_eq()) + emit_u64(2, fl, sc) + emit_c(2, s + O_nl()) in
  sys_exit(1 + (w & 0));

fn cmd_verify(ctx:int, ac:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  ac < 3 ? (let w = emit_c(2, s + O_usage()) in sys_exit(2 + (w & 0))) :
  let mf = cli_argv_ptr(2) in
  let cm = check_manifest_schema(ctx, mf) in
  let mask = bslice_get_u64_le(ctx + (cm & 0), 80) in
  let h = hd_pair_check(ctx, mask, 59, 0) + hd_pair_check(ctx, mask, 322, 0) +
          hd_pair_check(ctx, mask, 101, 0) + hd_pair_check(ctx, mask, 321, 0) +
          hd_pair_check(ctx, mask, 165, 0) + hd_pair_check(ctx, mask, 246, 0) +
          hd_pair_check(ctx, mask, 425, 0) + hd_pair_check(ctx, mask, 9, 7) in
  let h1 = bslice_get_u64_le(ctx, 104) in
  let sr = sha256_file(ctx + (h & 0), mf, h1) in
  let z = wb(h1 + (sr & 0), 12, 0) in
  let sc = bslice_get_u64_le(ctx, 96) in
  let w = emit_c(1, s + O_m_ver_ok()) + emit_u64(1, mask, sc) +
          emit_c(1, s + O_m_caps_eq()) + emit_c(1, bslice_get_u64_le(ctx, 72)) +
          emit_c(1, s + O_m_msha_eq()) + emit_c(1, h1 + (z & 0)) +
          emit_c(1, s + O_m_ver_tail()) in
  w & 0;

// ---- Static effect scan ----
fn scan_eff_mask(s:int, b:int, blen:int) -> int =
  let m0 = 0 in
  let m1 = find_sub(b, 0, blen, s + O_p_http1()) >= 0 ? (m0 | 16) : m0 in
  let m2 = (find_sub(b, 0, blen, s + O_p_stor()) >= 0 || find_sub(b, 0, blen, s + O_p_mkv()) >= 0) ? (m1 | 8) : m1 in
  let m3 = (find_sub(b, 0, blen, s + O_p_epc()) >= 0 || find_sub(b, 0, blen, s + O_p_epw()) >= 0 || find_sub(b, 0, blen, s + O_p_epctl()) >= 0) ? (m2 | 1) : m2 in
  let m4 = (find_sub(b, 0, blen, s + O_p_afi()) >= 0 || find_sub(b, 0, blen, s + O_p_tcpl()) >= 0 || find_sub(b, 0, blen, s + O_p_tcpc()) >= 0) ? (m3 | 2) : m3 in
  (find_sub(b, 0, blen, s + O_p_afu()) >= 0 || find_sub(b, 0, blen, s + O_p_uxl()) >= 0 || find_sub(b, 0, blen, s + O_p_uxc()) >= 0) ? (m4 | 4) : m4;

fn build_missing_csv(s:int, out:int, om:int) -> int =
  let l0 = (om & 16) != 0 ? cat_c(out, 0, s + O_cap_http()) : 0 in
  let l1 = (om & 8) != 0 ? cat_c(out, l0 > 0 ? cat_ch(out, l0, 44) : 0, s + O_cap_mmap()) : l0 in
  let l2 = (om & 1) != 0 ? cat_c(out, l1 > 0 ? cat_ch(out, l1, 44) : 0, s + O_cap_ev()) : l1 in
  let l3 = (om & 2) != 0 ? cat_c(out, l2 > 0 ? cat_ch(out, l2, 44) : 0, s + O_cap_tcp()) : l2 in
  (om & 4) != 0 ? cat_c(out, l3 > 0 ? cat_ch(out, l3, 44) : 0, s + O_cap_unix()) : l3;

fn parse_eff_step(i:int, k:int, ctx:int, ac:int) -> int =
  i >= ac ? i :
  let s = bslice_get_u64_le(ctx, 0) in
  let a = cli_argv_ptr(i) in
  cstreq(a, s + O_f_man()) == 1 ? (
    let v = i + 1 < ac ? cli_argv_ptr(i + 1) : (s + O_nl() + 1) in
    let u = bslice_put_u64_le_ret(ctx, 128, v) in (i + 2) + (u & 0)
  ) :
  let w = emit_c(2, s + O_m_eff_unk()) + emit_c(2, a) + emit_c(2, s + O_nl()) in
  sys_exit(2 + (w & 0));

fn cmd_check_effect(ctx:int, ac:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  ac < 5 ? (let w = emit_c(2, s + O_usage()) in sys_exit(2 + (w & 0))) :
  let src = cli_argv_ptr(2) in
  let z = bslice_put_u64_le_ret(ctx, 128, s + O_nl() + 1) in
  let pa = iterate(parse_eff_step, ac - 3, 3, ctx + (z & 0), ac) in
  let mf = bslice_get_u64_le(ctx + (pa & 0), 128) in
  file_exists(src) == 0 ? (
    let w = emit_c(2, s + O_m_eff_msrc()) + emit_c(2, src) + emit_c(2, s + O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let cm = check_manifest_schema(ctx, mf) in
  let granted = bslice_get_u64_le(ctx + (cm & 0), 80) in
  let b = bslice_get_u64_le(ctx, 8) in
  let blen = read_file(src, b, 262144) in
  let req = scan_eff_mask(s, b, blen) in
  let omask = req & (granted ^ 255) in
  let sc = bslice_get_u64_le(ctx, 96) in
  omask != 0 ? (
    let ms = sc + 256 in
    let ml = build_missing_csv(s, ms, omask) in
    let w = emit_c(2, s + O_m_eff_deny()) + emit_c(2, src) +
            emit_c(2, s + O_m_req_eq()) + emit_u64(2, req, sc) +
            emit_c(2, s + O_m_gr_eq()) + emit_u64(2, granted, sc) +
            emit_c(2, s + O_m_miss_eq()) + emit_c(2, ms + (ml & 0)) + emit_c(2, s + O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let w = emit_c(1, s + O_m_eff_pass()) + emit_c(1, src) +
          emit_c(1, s + O_m_req_eq()) + emit_u64(1, req, sc) +
          emit_c(1, s + O_m_gr_eq()) + emit_u64(1, granted, sc) + emit_c(1, s + O_nl()) in
  w & 0;

// ---- mint-token ----
fn build_tok_payload(s:int, dst:int, cm:int, sm:int, ttl:int, msha:int, sc:int) -> int =
  let l1 = cat_c(dst, 0, s + O_tok_hdr()) in
  let l2 = fmt_u64(dst, l1, cm, sc) in
  let l3 = cat_ch(dst, l2, 124) in
  let l4 = fmt_u64(dst, l3, sm, sc) in
  let l5 = cat_ch(dst, l4, 124) in
  let l6 = fmt_u64(dst, l5, ttl, sc) in
  let l7 = cat_ch(dst, l6, 124) in
  let l8 = cat_c(dst, l7, msha) in
  cat_ch(dst, l8, 10);

fn build_tok_tsv(s:int, dst:int, cm:int, sm:int, ttl:int, msha:int, tsha:int, sc:int) -> int =
  let l1 = cat_c(dst, 0, s + O_t_ver()) in
  let l2 = cat_c(dst, l1, s + O_t_cm()) in
  let l3 = fmt_u64(dst, l2, cm, sc) in
  let l4 = cat_ch(dst, l3, 10) in
  let l5 = cat_c(dst, l4, s + O_t_sm()) in
  let l6 = fmt_u64(dst, l5, sm, sc) in
  let l7 = cat_ch(dst, l6, 10) in
  let l8 = cat_c(dst, l7, s + O_t_ttl()) in
  let l9 = fmt_u64(dst, l8, ttl, sc) in
  let l10 = cat_ch(dst, l9, 10) in
  let l11 = cat_c(dst, l10, s + O_t_msha()) in
  let l12 = cat_c(dst, l11, msha) in
  let l13 = cat_ch(dst, l12, 10) in
  let l14 = cat_c(dst, l13, s + O_t_tsha()) in
  let l15 = cat_c(dst, l14, tsha) in
  cat_ch(dst, l15, 10);

fn parse_mint_step(i:int, k:int, ctx:int, ac:int) -> int =
  i >= ac ? i :
  let s = bslice_get_u64_le(ctx, 0) in
  let a = cli_argv_ptr(i) in
  cstreq(a, s + O_f_caps()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 136, i + 1 < ac ? cli_argv_ptr(i + 1) : (s + O_nl() + 1)) in (i + 2) + (u & 0)) :
  cstreq(a, s + O_f_ttl()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 144, i + 1 < ac ? cli_argv_ptr(i + 1) : (s + O_nl() + 1)) in (i + 2) + (u & 0)) :
  cstreq(a, s + O_f_out()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 152, i + 1 < ac ? cli_argv_ptr(i + 1) : 0) in (i + 2) + (u & 0)) :
  let w = emit_c(2, s + O_m_tok_unk()) + emit_c(2, a) + emit_c(2, s + O_nl()) in
  sys_exit(2 + (w & 0));

fn cmd_mint_token(ctx:int, ac:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  ac < 3 ? (let w = emit_c(2, s + O_usage()) in sys_exit(2 + (w & 0))) :
  let mf = cli_argv_ptr(2) in
  let cm_n = check_manifest_schema(ctx, mf) in
  let scope = bslice_get_u64_le(ctx + (cm_n & 0), 80) in
  let z = bslice_put_u64_le_ret(ctx, 136, 0) + bslice_put_u64_le_ret(ctx, 144, 0) + bslice_put_u64_le_ret(ctx, 152, 0) in
  let pa = ac > 3 ? iterate(parse_mint_step, ac - 3, 3, ctx + (z & 0), ac) : (z & 0) in
  let pv = pa & 0 in
  let sc = bslice_get_u64_le(ctx + pv, 96) in
  let caps_s = bslice_get_u64_le(ctx + pv, 136) in
  let ttl_s = bslice_get_u64_le(ctx + pv, 144) in
  let out_p = bslice_get_u64_le(ctx + pv, 152) in
  (caps_s != 0 && is_uint_s(caps_s) == 0) || (ttl_s != 0 && is_uint_s(ttl_s) == 0) ? (
    let w = emit_c(2, s + O_m_tok_inv()) in sys_exit(2 + (w & 0))
  ) :
  let req_m = caps_s != 0 ? parse_u64_c(caps_s, sc + 512) : scope in
  let ttl_v = ttl_s != 0 ? parse_u64_c(ttl_s, sc + 512) : 300 in
  cap_token_check(req_m, scope, ttl_v, 0, 0) != 1 ? (
    let w = emit_c(2, s + O_m_tok_deny()) + emit_u64(2, req_m, sc) +
            emit_c(2, s + O_m_sm_eq()) + emit_u64(2, scope, sc) +
            emit_c(2, s + O_m_ttl_eq()) + emit_u64(2, ttl_v, sc) + emit_c(2, s + O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let h1 = bslice_get_u64_le(ctx, 104) in
  let h2 = bslice_get_u64_le(ctx, 112) in
  let r1 = sha256_file(ctx, mf, h1) in
  let pay = sc + 1024 in
  let pl = build_tok_payload(s, pay, req_m, scope, ttl_v, h1 + (r1 & 0), sc) in
  let r2 = sha256_str(ctx, pay, pl, h2) in
  let tsv = sc + 2048 in
  let tl = build_tok_tsv(s, tsv, req_m, scope, ttl_v, h1, h2 + (r2 & 0), sc) in
  out_p != 0 ? (
    let wf = write_file(out_p, tsv, tl) in
    let z2 = wb(h2 + (wf & 0), 12, 0) in
    let w = emit_c(1, s + O_m_tok_mint()) + emit_c(1, out_p) +
            emit_c(1, s + O_m_cm_eq()) + emit_u64(1, req_m, sc) +
            emit_c(1, s + O_m_sm_eq()) + emit_u64(1, scope, sc) +
            emit_c(1, s + O_m_ttl_eq()) + emit_u64(1, ttl_v, sc) +
            emit_c(1, s + O_m_tsha_eq()) + emit_c(1, h2 + (z2 & 0)) + emit_c(1, s + O_nl()) in
    w & 0
  ) :
  (wr_all(1, tsv, tl) & 0);

// ---- verify-token ----
fn get_tsv_val(b:int, blen:int, key:int, out:int) -> int =
  let p = find_sub(b, 0, blen, key) in
  p < 0 ? wb(out, 0, 0) :
  let vs = p + cstrlen(key) in
  let ve = find_ch(b, vs, blen, 10) in
  cat_n(out, 0, b + vs, ve - vs);

fn cmd_verify_token(ctx:int, ac:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  ac < 4 ? (let w = emit_c(2, s + O_usage()) in sys_exit(2 + (w & 0))) :
  let tok_p = cli_argv_ptr(2) in
  let nr_s = cli_argv_ptr(3) in
  let fl_s = ac >= 5 ? cli_argv_ptr(4) : 0 in
  file_exists(tok_p) == 0 ? (
    let w = emit_c(2, s + O_m_tc_miss()) + emit_c(2, tok_p) + emit_c(2, s + O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let b = bslice_get_u64_le(ctx, 8) in
  let blen = read_file(tok_p, b, 65536) in
  let sc = bslice_get_u64_le(ctx, 96) in
  let cm_s = sc + 256 in
  let sm_s = sc + 320 in
  let ttl_s = sc + 384 in
  let ms_s = sc + 448 in
  let ts_s = sc + 576 in
  let u1 = get_tsv_val(b, blen, s + O_t_cm(), cm_s) +
           get_tsv_val(b, blen, s + O_t_sm(), sm_s) +
           get_tsv_val(b, blen, s + O_t_ttl(), ttl_s) +
           get_tsv_val(b, blen, s + O_t_msha(), ms_s) +
           get_tsv_val(b, blen, s + O_t_tsha(), ts_s) in
  let cm = parse_u64_c(cm_s + (u1 & 0), sc + 704) in
  let sm = parse_u64_c(sm_s, sc + 704) in
  let ttl = parse_u64_c(ttl_s, sc + 704) in
  let nr = parse_u64_c(nr_s, sc + 704) in
  let fl = fl_s != 0 ? parse_u64_c(fl_s, sc + 704) : 0 in
  let pay = sc + 1024 in
  let pl = build_tok_payload(s, pay, cm, sm, ttl, ms_s, sc) in
  let h1 = bslice_get_u64_le(ctx, 104) in
  let sr = sha256_str(ctx, pay, pl, h1) in
  cstreq(ts_s, h1 + (sr & 0)) == 0 ? (
    let w = emit_c(2, s + O_m_tc_tamp()) in sys_exit(1 + (w & 0))
  ) :
  cap_token_check(cm, sm, ttl, nr, fl) == 1 ? (
    let w = emit_c(1, s + O_m_tc_ok()) + emit_u64(1, cm, sc) +
            emit_c(1, s + O_m_sm_eq()) + emit_u64(1, sm, sc) +
            emit_c(1, s + O_m_ttl_eq()) + emit_u64(1, ttl, sc) +
            emit_c(1, s + O_m_nr_eq()) + emit_u64(1, nr, sc) +
            emit_c(1, s + O_m_fl_eq()) + emit_u64(1, fl, sc) + emit_c(1, s + O_nl()) in
    w & 0
  ) :
  let w = emit_c(2, s + O_m_tc_no()) + emit_u64(2, cm, sc) +
          emit_c(2, s + O_m_sm_eq()) + emit_u64(2, sm, sc) +
          emit_c(2, s + O_m_ttl_eq()) + emit_u64(2, ttl, sc) +
          emit_c(2, s + O_m_nr_eq()) + emit_u64(2, nr, sc) +
          emit_c(2, s + O_m_fl_eq()) + emit_u64(2, fl, sc) + emit_c(2, s + O_nl()) in
  sys_exit(1 + (w & 0));

fn derive_root(dst:int, argv0:int, s:int) -> int =
  let sl1 = rfind_slash(argv0, cstrlen(argv0) - 1) in
  sl1 < 0 ? cat_c(dst, 0, s + O_dot()) :
  let sl2 = rfind_slash(argv0, sl1 - 1) in
  sl2 < 0 ? cat_c(dst, 0, s + O_dot()) :
  let sl3 = rfind_slash(argv0, sl2 - 1) in
  sl3 < 0 ? cat_c(dst, 0, s + O_dot()) :
  (sl3 == 0 ? cat_c(dst, 0, s + O_slash()) : cat_n(dst, 0, argv0, sl3));

fn dispatch(ctx:int, ac:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  ac < 2 ? (let w = emit_c(1, s + O_usage()) in sys_exit(w & 0)) :
  let sub = cli_argv_ptr(1) in
  (cstreq(sub, s + O_f_help()) == 1 || cstreq(sub, s + O_f_h()) == 1 || cstreq(sub, s + O_f_help_w()) == 1) ?
    (let w = emit_c(1, s + O_usage()) in sys_exit(w & 0)) :
  cstreq(sub, s + O_sub_ver()) == 1 ? cmd_verify(ctx, ac) :
  cstreq(sub, s + O_sub_chk()) == 1 ? cmd_check_effect(ctx, ac) :
  cstreq(sub, s + O_sub_mint()) == 1 ? cmd_mint_token(ctx, ac) :
  cstreq(sub, s + O_sub_vtok()) == 1 ? cmd_verify_token(ctx, ac) :
  let w = emit_c(2, s + O_m_unk_sub()) + emit_c(2, sub) + emit_c(2, s + O_nl()) + emit_c(2, s + O_usage()) in
  sys_exit(2 + (w & 0));

effect(openat, read, write, close, unlinkat, pipe2, dup2, fork, execve, wait4, getpid, mmap, exit_group)
fn main(argc_in:int) -> int =
  let mem = sys_mmap_rw(1048576) in
  let ctx = mem in
  let s = mem + 512 in
  let is = init_strs(s) in
  let root = mem + 4096 in
  let rl = derive_root(root + (is & 0), cli_argv_ptr(0), s) in
  let sha_p = mem + 4608 in
  let sp1 = cat_c(sha_p, 0, root + (rl & 0)) in
  let sp2 = cat_c(sha_p, sp1, s + O_sha_rel()) in
  let tmp_p = mem + 5120 in
  let tp1 = cat_c(tmp_p, 0, s + O_tmp_pfx()) in
  let tp2 = fmt_u64(tmp_p, tp1, sys_getpid(), mem + 6000) in
  let u = bslice_put_u64_le_ret(ctx, 0, s) + bslice_put_u64_le_ret(ctx, 8, mem + 16384) +
          bslice_put_u64_le_ret(ctx, 16, mem + 5632) + bslice_put_u64_le_ret(ctx, 24, mem + 5664) +
          bslice_put_u64_le_ret(ctx, 32, mem + 5696) + bslice_put_u64_le_ret(ctx, 40, mem + 5760) +
          bslice_put_u64_le_ret(ctx, 48, mem + 5800) + bslice_put_u64_le_ret(ctx, 56, sha_p) +
          bslice_put_u64_le_ret(ctx, 64, tmp_p) + bslice_put_u64_le_ret(ctx, 72, mem + 6144) +
          bslice_put_u64_le_ret(ctx, 80, 0) + bslice_put_u64_le_ret(ctx, 88, 0) +
          bslice_put_u64_le_ret(ctx, 96, mem + 294912) + bslice_put_u64_le_ret(ctx, 104, mem + 6656) +
          bslice_put_u64_le_ret(ctx, 112, mem + 6912) + bslice_put_u64_le_ret(ctx, 120, mem + 7168) +
          ((sp2 + tp2) & 0) in
  dispatch(ctx + (u & 0), cli_argc());
