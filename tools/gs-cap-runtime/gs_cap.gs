import "tools/gs-arena/gs_file_io_common.gs";

import "std/slice.gs"
import "std/arena.gs"
import "std/fs_io.gs"
import "std/hash_io.gs"
import "cap_token_common.gs"

// Pure-GS zero-libc Capability-Based I/O Runtime CLI (tools/gs-cap-runtime/gs_cap.elf).
// Replaces tools/gs-cap-runtime/gs-cap.sh with standalone deterministic ELF64 (0 libc, 0 sh).
// Subcommands:
//   verify <manifest.json>
//   check-effect <file.gs> --manifest <manifest.json>
//   mint-token <manifest.json> [--caps <mask>] [--ttl <seconds>] [--out <token.tsv>]
//   verify-token <token.tsv> <syscall_nr> [arg_flags]

// ---- Inlined cap_token_kernel.gs ----


// ---- Total iterate-based byte helpers ----
/// Implements w34 fio cstrlen (1 arg) -> int.
fn w34_fio_cstrlen(p:int) -> int = iterate(cstrlen_step, 4096, 0, p);

/// Executes cpy step (5 args) -> int.
fn cpy_step(i:int, k:int, dst:int, src:int, n:int) -> int =
  i >= n ? i : (let w = w24_fio_wb(dst, i, c_b(src, i)) in (i + 1) + (w & 0));

/// Implements gcap cat c (3 args) -> int.
fn gcap_cat_c(dst:int, off:int, src:int) -> int =
  let n = w34_fio_cstrlen(src) in
  let w = cpy(dst + off, src, n) in
  let z = w24_fio_wb(dst, off + n, 0) in
  off + n + ((w + z) & 0);

/// Implements gcap cat n (4 args) -> int.
fn gcap_cat_n(dst:int, off:int, src:int, n:int) -> int =
  let w = cpy(dst + off, src, n) in
  let z = w24_fio_wb(dst, off + n, 0) in
  off + n + ((w + z) & 0);

/// Implements cat ch (3 args) -> int.
fn cat_ch(dst:int, off:int, ch:int) -> int =
  let w = w24_fio_wb(dst, off, ch) in
  let z = w24_fio_wb(dst, off + 1, 0) in
  off + 1 + ((w + z) & 0);

/// Executes gcap cstreq step (4 args) -> int.
fn gcap_cstreq_step(st:int, k:int, a:int, b:int) -> int =
  st < 0 ? st :
  let ca = c_b(a, st) in
  let cb = c_b(b, st) in
  ca != cb ? (0 - 1) : (ca == 0 ? st : st + 1);
/// Implements gcap cstreq (2 args) -> int.
fn gcap_cstreq(a:int, b:int) -> int =
  let r = iterate(gcap_cstreq_step, 4096, 0, a, b) in
  (r >= 0 && c_b(a, r) == 0 && c_b(b, r) == 0) ? 1 : 0;

/// Executes streq n step (5 args) -> int.
fn streq_n_step(i:int, k:int, a:int, b:int, n:int) -> int =
  (i < 0 || i >= n) ? i : (c_b(a, i) == c_b(b, i) ? i + 1 : (0 - 1));
/// Implements streq n (4 args) -> int.
fn streq_n(a:int, al:int, b:int, bl:int) -> int =
  al != bl ? 0 :
  let r = iterate(streq_n_step, al + 1, 0, a, b, al) in
  r == al ? 1 : 0;

/// Reads/parses gcap find ch step (5 args) -> int.
fn gcap_find_ch_step(i:int, k:int, p:int, lim:int, ch:int) -> int =
  i >= lim ? lim : (c_b(p, i) == ch ? i : i + 1);
/// Reads/parses find ch (4 args) -> int.
fn find_ch(p:int, start:int, lim:int, ch:int) -> int =
  start >= lim ? lim : iterate(gcap_find_ch_step, lim - start, start, p, lim, ch);

/// Executes rfind slash step (3 args) -> int.
fn rfind_slash_step(i:int, k:int, p:int) -> int =
  i < 0 ? i : (c_b(p, i) == 47 ? i : i - 1);
/// Implements gcap rfind slash (2 args) -> int.
fn gcap_rfind_slash(p:int, start:int) -> int =
  start < 0 ? (0 - 1) : iterate(rfind_slash_step, start + 1, start, p);

/// Executes gcap match at step (6 args) -> int.
fn gcap_match_at_step(i:int, k:int, hay:int, pos:int, ndl:int, nl:int) -> int =
  (i < 0 || i >= nl) ? i : (c_b(hay, pos + i) == c_b(ndl, i) ? i + 1 : (0 - 1));
/// Implements w23 gs cap 7d383d match at (5 args) -> int.
fn w23_gs_cap_7d383d_match_at(hay:int, pos:int, hl:int, ndl:int, nl:int) -> int =
  (pos + nl > hl) ? 0 : (iterate(gcap_match_at_step, nl + 1, 0, hay, pos, ndl, nl) == nl ? 1 : 0);

/// Reads/parses gcap find sub step (6 args) -> int.
fn gcap_find_sub_step(i:int, k:int, hay:int, hl:int, ndl:int, nl:int) -> int =
  (i < 0 || i + nl > hl) ? (0 - 1) :
  w23_gs_cap_7d383d_match_at(hay, i, hl, ndl, nl) == 1 ? i : (i + 1);
/// Reads/parses w23 gs cap 7d383d find sub (4 args) -> int.
fn w23_gs_cap_7d383d_find_sub(hay:int, start:int, hl:int, ndl:int) -> int =
  let nl = w34_fio_cstrlen(ndl) in
  (nl == 0 || start + nl > hl) ? (0 - 1) :
  iterate(gcap_find_sub_step, (hl - start) + 1, start, hay, hl, ndl, nl);

// ---- Integer formatting & parsing ----
/// Executes gcap is uint step (3 args) -> int.
fn gcap_is_uint_step(st:int, k:int, p:int) -> int =
  st < 0 ? st :
  let c = c_b(p, st) in
  c == 0 ? st : ((c >= 48 && c <= 57) ? st + 1 : (0 - 1));
/// Implements gcap is uint s (1 arg) -> int.
fn gcap_is_uint_s(p:int) -> int =
  c_b(p, 0) == 0 ? 0 : (iterate(gcap_is_uint_step, 32, 0, p) > 0 ? 1 : 0);

effect(mmap)
/// Parses an unsigned decimal integer in p[start..lim) using std/arena.gs:k_parse_i64 (fail-closed on lim<=start or leading '-').
fn parse_u64_slice(p:int, start:int, lim:int, tmp:int) -> int =
  (lim <= start || c_b(p, start) == 45) ? 0 : k_parse_i64(p, start, lim - start, tmp);
/// Reads/parses parse u64 c (2 args) -> int.
fn parse_u64_c(p:int, tmp:int) -> int = parse_u64_slice(p, 0, w34_fio_cstrlen(p), tmp);

/// Writes/updates gcap fmt rev step (3 args) -> int.
fn gcap_fmt_rev_step(st:int, k:int, buf:int) -> int =
  let v = st >> 16 in
  let i = st & 65535 in
  v == 0 ? st :
  let w = w24_fio_wb(buf, i, 48 + (v % 10)) in
  (((v / 10) << 16) | (i + 1)) + (w & 0);
/// Writes/updates fmt cp step (5 args) -> int.
fn fmt_cp_step(i:int, k:int, dst:int, tmp:int, n:int) -> int =
  i >= n ? i : (let w = w24_fio_wb(dst, i, c_b(tmp, n - 1 - i)) in (i + 1) + (w & 0));
/// Writes/updates fmt u64 (4 args) -> int.
fn fmt_u64(dst:int, off:int, v:int, tmp:int) -> int =
  v == 0 ? cat_ch(dst, off, 48) :
  let st = iterate(gcap_fmt_rev_step, 24, (v << 16), tmp) in
  let n = st & 65535 in
  let w = iterate(fmt_cp_step, n, 0, dst + off, tmp, n) in
  let z = w24_fio_wb(dst, off + n, 0) in
  off + n + ((w + z) & 0);

// ---- Low-level I/O ----
effect(fs_rw)

/// Implements w34 fio rd all (3 args) -> int.
fn w34_fio_rd_all(fd:int, buf:int, cap:int) -> int =
  cap <= 0 ? 0 : iterate(rd_all_step, 4096, 0, fd, buf, cap);



// ---- In-process SHA-256 via canonical std/hash_io.gs (0 fork/execve, 0 temp file) ----
effect(openat, read, close, mmap)
/// [gs_cap] Compute SHA-256 hex digest of a file via std/hash_io.gs. Returns 64 or -1 on error.
fn gcap_sha256_file(ctx:int, path:int, out_hex:int) -> int =
  let sctx = bslice_get_u64_le(ctx, 128) in
  let h = sha256_file(sctx, path, sctx + 1536, 4096, sctx + 1024) in
  h == 0 ? (0 - 1) :
  let cp = cpy(out_hex, h, 64) in
  let z = w24_fio_wb(out_hex, 64, 0) in
  64 + ((cp + z) & 0);

effect(mmap)
/// [gs_cap] Compute SHA-256 hex digest of a memory buffer via std/hash_io.gs. Returns 64 or -1 on error.
fn gcap_sha256_str(ctx:int, buf:int, len:int, out_hex:int) -> int =
  len < 0 ? (0 - 1) :
  let sctx = bslice_get_u64_le(ctx, 128) in
  let sl = slice_make(sctx + 1280, buf, len) in
  let h = sha256_bytes(sctx, sl) in
  let cp = cpy(out_hex, h, 64) in
  let z = w24_fio_wb(out_hex, 64, 0) in
  64 + ((cp + z) & 0);

// ---- String constants stored in arena at base s ----
/// Writes/updates w34 cap put b (3 args) -> int.
fn w34_cap_put_b(s:int, off:int, b:int) -> int = w24_fio_wb(s, off, b);
/// Writes/updates w23 gs cap 7d383d put s (6 args) -> int.
fn w23_gs_cap_7d383d_put_s(s:int, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  w24_fio_wb(s, off, c0) + w24_fio_wb(s, off + 1, c1) + w24_fio_wb(s, off + 2, c2) + w24_fio_wb(s, off + 3, c3);

/// Implements gcap O nl (no args) -> int.
fn gcap_O_nl() -> int = 0;
/// Implements O tab (no args) -> int.
fn O_tab() -> int = 2;
/// Implements gcap O dot (no args) -> int.
fn gcap_O_dot() -> int = 4;
/// Implements gcap O slash (no args) -> int.
fn gcap_O_slash() -> int = 6;
/// Implements O comma (no args) -> int.
fn O_comma() -> int = 8;
/// Implements O pipe (no args) -> int.
fn O_pipe() -> int = 10;
/// Implements gcap O sha rel (no args) -> int.
fn gcap_O_sha_rel() -> int = 16;
/// Implements gcap O tmp pfx (no args) -> int.
fn gcap_O_tmp_pfx() -> int = 64;
/// Implements gcap O usage (no args) -> int.
fn gcap_O_usage() -> int = 96;
/// Implements gcap O f help (no args) -> int.
fn gcap_O_f_help() -> int = 384;
/// Implements gcap O f h (no args) -> int.
fn gcap_O_f_h() -> int = 392;
/// Implements O f help w (no args) -> int.
fn O_f_help_w() -> int = 396;
/// Implements O sub ver (no args) -> int.
fn O_sub_ver() -> int = 404;
/// Implements O sub chk (no args) -> int.
fn O_sub_chk() -> int = 416;
/// Implements O sub mint (no args) -> int.
fn O_sub_mint() -> int = 432;
/// Implements O sub vtok (no args) -> int.
fn O_sub_vtok() -> int = 448;
/// Implements O f man (no args) -> int.
fn O_f_man() -> int = 464;
/// Implements O f caps (no args) -> int.
fn O_f_caps() -> int = 480;
/// Implements O f ttl (no args) -> int.
fn O_f_ttl() -> int = 488;
/// Implements gcap O f out (no args) -> int.
fn gcap_O_f_out() -> int = 496;
/// Implements O k name (no args) -> int.
fn O_k_name() -> int = 504;
/// Implements O k ver (no args) -> int.
fn O_k_ver() -> int = 516;
/// Implements O k entry (no args) -> int.
fn O_k_entry() -> int = 528;
/// Implements O k caps (no args) -> int.
fn O_k_caps() -> int = 540;
/// Implements O cap pfx (no args) -> int.
fn O_cap_pfx() -> int = 552;
/// Implements O cap pure (no args) -> int.
fn O_cap_pure() -> int = 560;
/// Implements O cap ev (no args) -> int.
fn O_cap_ev() -> int = 572;
/// Implements O cap tcp (no args) -> int.
fn O_cap_tcp() -> int = 588;
/// Implements O cap unix (no args) -> int.
fn O_cap_unix() -> int = 604;
/// Implements O cap mmap (no args) -> int.
fn O_cap_mmap() -> int = 620;
/// Implements O cap http (no args) -> int.
fn O_cap_http() -> int = 636;
/// Implements O tok hdr (no args) -> int.
fn O_tok_hdr() -> int = 652;
/// Implements O t ver (no args) -> int.
fn O_t_ver() -> int = 672;
/// Implements O t cm (no args) -> int.
fn O_t_cm() -> int = 688;
/// Implements O t sm (no args) -> int.
fn O_t_sm() -> int = 704;
/// Implements O t ttl (no args) -> int.
fn O_t_ttl() -> int = 720;
/// Implements O t msha (no args) -> int.
fn O_t_msha() -> int = 736;
/// Implements O t tsha (no args) -> int.
fn O_t_tsha() -> int = 760;

// Prefix messages
/// Implements O m unk sub (no args) -> int.
fn O_m_unk_sub() -> int = 800;
/// Implements O m miss man (no args) -> int.
fn O_m_miss_man() -> int = 840;
/// Implements O m miss fld (no args) -> int.
fn O_m_miss_fld() -> int = 896;
/// Checks predicate O m man eq (no args) -> int.
fn O_m_man_eq() -> int = 944;
/// Implements O m empty caps (no args) -> int.
fn O_m_empty_caps() -> int = 960;
/// Implements O m bad cap (no args) -> int.
fn O_m_bad_cap() -> int = 1008;
/// Checks predicate O m cap eq (no args) -> int.
fn O_m_cap_eq() -> int = 1056;
/// Implements O m hd fail (no args) -> int.
fn O_m_hd_fail() -> int = 1072;
/// Checks predicate O m nr eq (no args) -> int.
fn O_m_nr_eq() -> int = 1128;
/// Checks predicate O m fl eq (no args) -> int.
fn O_m_fl_eq() -> int = 1140;
/// Implements O m ver ok (no args) -> int.
fn O_m_ver_ok() -> int = 1152;
/// Checks predicate O m caps eq (no args) -> int.
fn O_m_caps_eq() -> int = 1180;
/// Checks predicate O m msha eq (no args) -> int.
fn O_m_msha_eq() -> int = 1192;
/// Implements O m ver tail (no args) -> int.
fn O_m_ver_tail() -> int = 1212;
/// Implements O m eff unk (no args) -> int.
fn O_m_eff_unk() -> int = 1244;
/// Implements O m eff msrc (no args) -> int.
fn O_m_eff_msrc() -> int = 1280;
/// Implements O m eff deny (no args) -> int.
fn O_m_eff_deny() -> int = 1320;
/// Implements O m eff pass (no args) -> int.
fn O_m_eff_pass() -> int = 1352;
/// Checks predicate O m req eq (no args) -> int.
fn O_m_req_eq() -> int = 1384;
/// Checks predicate O m gr eq (no args) -> int.
fn O_m_gr_eq() -> int = 1404;
/// Checks predicate O m miss eq (no args) -> int.
fn O_m_miss_eq() -> int = 1424;
/// Implements O m tok unk (no args) -> int.
fn O_m_tok_unk() -> int = 1440;
/// Implements O m tok inv (no args) -> int.
fn O_m_tok_inv() -> int = 1480;
/// Implements O m tok deny (no args) -> int.
fn O_m_tok_deny() -> int = 1528;
/// Checks predicate O m sm eq (no args) -> int.
fn O_m_sm_eq() -> int = 1592;
/// Checks predicate O m ttl eq (no args) -> int.
fn O_m_ttl_eq() -> int = 1608;
/// Implements O m tok mint (no args) -> int.
fn O_m_tok_mint() -> int = 1620;
/// Checks predicate O m cm eq (no args) -> int.
fn O_m_cm_eq() -> int = 1648;
/// Checks predicate O m tsha eq (no args) -> int.
fn O_m_tsha_eq() -> int = 1664;
/// Implements O m tc miss (no args) -> int.
fn O_m_tc_miss() -> int = 1680;
/// Implements O m tc tamp (no args) -> int.
fn O_m_tc_tamp() -> int = 1728;
/// Implements O m tc ok (no args) -> int.
fn O_m_tc_ok() -> int = 1784;
/// Implements O m tc no (no args) -> int.
fn O_m_tc_no() -> int = 1824;

// Effect scan patterns
/// Implements O p http1 (no args) -> int.
fn O_p_http1() -> int = 1872;
/// Implements O p stor (no args) -> int.
fn O_p_stor() -> int = 1892;
/// Implements O p mkv (no args) -> int.
fn O_p_mkv() -> int = 1912;
/// Implements O p epc (no args) -> int.
fn O_p_epc() -> int = 1928;
/// Implements O p epw (no args) -> int.
fn O_p_epw() -> int = 1948;
/// Implements O p epctl (no args) -> int.
fn O_p_epctl() -> int = 1968;
/// Implements O p afi (no args) -> int.
fn O_p_afi() -> int = 1984;
/// Implements O p tcpl (no args) -> int.
fn O_p_tcpl() -> int = 2000;
/// Implements O p tcpc (no args) -> int.
fn O_p_tcpc() -> int = 2016;
/// Implements O p afu (no args) -> int.
fn O_p_afu() -> int = 2032;
/// Implements O p uxl (no args) -> int.
fn O_p_uxl() -> int = 2048;
/// Implements O p uxc (no args) -> int.
fn O_p_uxc() -> int = 2064;

/// Implements wr str bytes (3 args) -> int.
fn wr_str_bytes(buf:int, off:int, a:int) -> int = w24_fio_wb(buf, off, a);

// Helper: copy ASCII string using packed byte writer via python-generated init below
/// Initializes gcap init strs (1 arg) -> int.
fn gcap_init_strs(s:int) -> int =
  let a = gcap_init_s1(s) in
  let b = gcap_init_s2(s + (a & 0)) in
  let c = gcap_init_s3(s + (b & 0)) in
  let d = gcap_init_s4(s + (c & 0)) in
  (a + b + c + d) & 0;

/// Implements w8 (10 args) -> int.
fn w8(s:int, o:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> int =
  w24_fio_wb(s, o, b0) + w24_fio_wb(s, o+1, b1) + w24_fio_wb(s, o+2, b2) + w24_fio_wb(s, o+3, b3) +
  w24_fio_wb(s, o+4, b4) + w24_fio_wb(s, o+5, b5) + w24_fio_wb(s, o+6, b6) + w24_fio_wb(s, o+7, b7);

/// Implements gcap w4 (6 args) -> int.
fn gcap_w4(s:int, o:int, b0:int, b1:int, b2:int, b3:int) -> int =
  w24_fio_wb(s, o, b0) + w24_fio_wb(s, o+1, b1) + w24_fio_wb(s, o+2, b2) + w24_fio_wb(s, o+3, b3);

/// Implements w1 (3 args) -> int.
fn w1(s:int, o:int, b0:int) -> int = w24_fio_wb(s, o, b0);

/// Initializes gcap init s1 (1 arg) -> int.
fn gcap_init_s1(s:int) -> int =
  w24_fio_wb(s, gcap_O_nl(), 10) + w24_fio_wb(s, gcap_O_nl()+1, 0) +
  w24_fio_wb(s, O_tab(), 9) + w24_fio_wb(s, O_tab()+1, 0) +
  w24_fio_wb(s, gcap_O_dot(), 46) + w24_fio_wb(s, gcap_O_dot()+1, 0) +
  w24_fio_wb(s, gcap_O_slash(), 47) + w24_fio_wb(s, gcap_O_slash()+1, 0) +
  w24_fio_wb(s, O_comma(), 44) + w24_fio_wb(s, O_comma()+1, 0) +
  w24_fio_wb(s, O_pipe(), 124) + w24_fio_wb(s, O_pipe()+1, 0) +
  // /selfhost-pure-gs/bin/gs_sha256.elf
  w8(s, gcap_O_sha_rel(), 47,115,101,108,102,104,111,115) +
  w8(s, gcap_O_sha_rel()+8, 116,45,112,117,114,101,45,103) +
  w8(s, gcap_O_sha_rel()+16, 115,47,98,105,110,47,103,115) +
  w8(s, gcap_O_sha_rel()+24, 95,115,104,97,50,53,54,46) +
  gcap_w4(s, gcap_O_sha_rel()+32, 101,108,102,0) +
  // /tmp/.gs_cap_
  w8(s, gcap_O_tmp_pfx(), 47,116,109,112,47,46,103,115) +
  w8(s, gcap_O_tmp_pfx()+8, 95,99,97,112,95,0,0,0) +
  // Usage:
  //   gs-cap.sh verify <manifest.json>
  //   gs-cap.sh check-effect <file.gs> --manifest <manifest.json>
  //   gs-cap.sh mint-token <manifest.json> [--caps <mask>] [--ttl <seconds>] [--out <token.tsv>]
  //   gs-cap.sh verify-token <token.tsv> <syscall_nr> [arg_flags]
  init_usage(s);

/// Initializes init usage (1 arg) -> int.
fn init_usage(s:int) -> int =
  let o = gcap_O_usage() in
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
  gcap_w4(s, o+256, 115,93,10,0);

/// Initializes gcap init s2 (1 arg) -> int.
fn gcap_init_s2(s:int) -> int =
  // --help, -h, help
  w8(s, gcap_O_f_help(), 45,45,104,101,108,112,0,0) +
  gcap_w4(s, gcap_O_f_h(), 45,104,0,0) +
  w8(s, O_f_help_w(), 104,101,108,112,0,0,0,0) +
  // verify, check-effect, mint-token, verify-token
  w8(s, O_sub_ver(), 118,101,114,105,102,121,0,0) +
  w8(s, O_sub_chk(), 99,104,101,99,107,45,101,102) +
  w8(s, O_sub_chk()+8, 102,101,99,116,0,0,0,0) +
  w8(s, O_sub_mint(), 109,105,110,116,45,116,111,107) +
  gcap_w4(s, O_sub_mint()+8, 101,110,0,0) +
  w8(s, O_sub_vtok(), 118,101,114,105,102,121,45,116) +
  w8(s, O_sub_vtok()+8, 111,107,101,110,0,0,0,0) +
  // --manifest, --caps, --ttl, --out
  w8(s, O_f_man(), 45,45,109,97,110,105,102,101) +
  gcap_w4(s, O_f_man()+8, 115,116,0,0) +
  w8(s, O_f_caps(), 45,45,99,97,112,115,0,0) +
  w8(s, O_f_ttl(), 45,45,116,116,108,0,0,0) +
  w8(s, gcap_O_f_out(), 45,45,111,117,116,0,0,0) +
  // "name", "version", "entry", "caps"
  w8(s, O_k_name(), 34,110,97,109,101,34,0,0) +
  w8(s, O_k_ver(), 34,118,101,114,115,105,111,110) +
  gcap_w4(s, O_k_ver()+8, 34,0,0,0) +
  w8(s, O_k_entry(), 34,101,110,116,114,121,34,0) +
  w8(s, O_k_caps(), 34,99,97,112,115,34,0,0) +
  // cap: strings
  w8(s, O_cap_pfx(), 99,97,112,58,0,0,0,0) +
  w8(s, O_cap_pure(), 99,97,112,58,112,117,114,101) + w1(s, O_cap_pure()+8, 0) +
  w8(s, O_cap_ev(), 99,97,112,58,101,118,101,110) +
  w8(s, O_cap_ev()+8, 116,45,108,111,111,112,0,0) +
  w8(s, O_cap_tcp(), 99,97,112,58,110,101,116,45) +
  gcap_w4(s, O_cap_tcp()+8, 116,99,112,0) +
  w8(s, O_cap_unix(), 99,97,112,58,110,101,116,45) +
  w8(s, O_cap_unix()+8, 117,110,105,120,0,0,0,0) +
  w8(s, O_cap_mmap(), 99,97,112,58,109,109,97,112) +
  gcap_w4(s, O_cap_mmap()+8, 45,107,118,0) +
  w8(s, O_cap_http(), 99,97,112,58,104,116,116,112) +
  gcap_w4(s, O_cap_http()+8, 49,0,0,0) +
  // gs-cap-tok-v1|
  w8(s, O_tok_hdr(), 103,115,45,99,97,112,45,116) +
  w8(s, O_tok_hdr()+8, 111,107,45,118,49,124,0,0) +
  // version\tv1\n
  w8(s, O_t_ver(), 118,101,114,115,105,111,110,9) +
  gcap_w4(s, O_t_ver()+8, 118,49,10,0) +
  // cap_mask\t
  w8(s, O_t_cm(), 99,97,112,95,109,97,115,107) + gcap_w4(s, O_t_cm()+8, 9,0,0,0) +
  // scope_mask\t
  w8(s, O_t_sm(), 115,99,111,112,101,95,109,97) + gcap_w4(s, O_t_sm()+8, 115,107,9,0) +
  // ttl_s\t
  w8(s, O_t_ttl(), 116,116,108,95,115,9,0,0) +
  // manifest_sha256\t
  w8(s, O_t_msha(), 109,97,110,105,102,101,115,116) +
  w8(s, O_t_msha()+8, 95,115,104,97,50,53,54,9) + w1(s, O_t_msha()+16, 0) +
  // token_sha256\t
  w8(s, O_t_tsha(), 116,111,107,101,110,95,115,104) +
  w8(s, O_t_tsha()+8, 97,50,53,54,9,0,0,0);

/// Initializes gcap init s3 (1 arg) -> int.
fn gcap_init_s3(s:int) -> int =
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
  gcap_w4(s, O_m_miss_man()+40, 61,0,0,0) +
  // GS_CAP=FAIL reason=schema_missing_field field=
  w8(s, O_m_miss_fld(), 71,83,95,67,65,80,61,70) +
  w8(s, O_m_miss_fld()+8, 65,73,76,32,114,101,97,115) +
  w8(s, O_m_miss_fld()+16, 111,110,61,115,99,104,101,109) +
  w8(s, O_m_miss_fld()+24, 97,95,109,105,115,115,105,110) +
  w8(s, O_m_miss_fld()+32, 103,95,102,105,101,108,100,32) +
  w8(s, O_m_miss_fld()+40, 102,105,101,108,100,61,0,0) +
  // " manifest="
  w8(s, O_m_man_eq(), 32,109,97,110,105,102,101,115) +
  gcap_w4(s, O_m_man_eq()+8, 116,61,0,0) +
  // GS_CAP=FAIL reason=empty_or_missing_caps manifest=
  w8(s, O_m_empty_caps(), 71,83,95,67,65,80,61,70) +
  w8(s, O_m_empty_caps()+8, 65,73,76,32,114,101,97,115) +
  w8(s, O_m_empty_caps()+16, 111,110,61,101,109,112,116,121) +
  w8(s, O_m_empty_caps()+24, 95,111,114,95,109,105,115,115) +
  w8(s, O_m_empty_caps()+32, 105,110,103,95,99,97,112,115) +
  w8(s, O_m_empty_caps()+40, 32,109,97,110,105,102,101,115) +
  gcap_w4(s, O_m_empty_caps()+48, 116,61,0,0) +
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
  gcap_w4(s, O_m_hd_fail()+48, 115,107,61,0) +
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
  gcap_w4(s, O_m_ver_tail()+24, 61,49,10,0);

/// Initializes gcap init s4 (1 arg) -> int.
fn gcap_init_s4(s:int) -> int =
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
  gcap_w4(s, O_m_eff_msrc()+32, 101,61,0,0) +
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
  w8(s, O_m_miss_eq(), 32,109,105,115,115,105,110,103) + gcap_w4(s, O_m_miss_eq()+8, 61,0,0,0) +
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
  w8(s, O_m_cm_eq(), 32,99,97,112,95,109,97,115) + gcap_w4(s, O_m_cm_eq()+8, 107,61,0,0) +
  w8(s, O_m_tsha_eq(), 32,116,111,107,101,110,95,115) + gcap_w4(s, O_m_tsha_eq()+8, 104,97,61,0) +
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
  gcap_w4(s, O_m_tc_ok()+24, 32,99,97,112) + w8(s, O_m_tc_ok()+28, 95,109,97,115,107,61,0,0) +
  // GS_CAP_TOKEN_CHECK=DENY cap_mask=
  w8(s, O_m_tc_no(), 71,83,95,67,65,80,95,84) +
  w8(s, O_m_tc_no()+8, 79,75,69,78,95,67,72,69) +
  w8(s, O_m_tc_no()+16, 67,75,61,68,69,78,89,32) +
  w8(s, O_m_tc_no()+24, 99,97,112,95,109,97,115,107) + gcap_w4(s, O_m_tc_no()+32, 61,0,0,0) +
  init_pats(s);

/// Initializes init pats (1 arg) -> int.
fn init_pats(s:int) -> int =
  // std/http1, std/storage, mmap_kv, epoll_create, epoll_wait, epoll_ctl
  w8(s, O_p_http1(), 115,116,100,47,104,116,116,112) + gcap_w4(s, O_p_http1()+8, 49,0,0,0) +
  w8(s, O_p_stor(), 115,116,100,47,115,116,111,114) + gcap_w4(s, O_p_stor()+8, 97,103,101,0) +
  w8(s, O_p_mkv(), 109,109,97,112,95,107,118,0) +
  w8(s, O_p_epc(), 101,112,111,108,108,95,99,114) + w8(s, O_p_epc()+8, 101,97,116,101,0,0,0,0) +
  w8(s, O_p_epw(), 101,112,111,108,108,95,119,97) + gcap_w4(s, O_p_epw()+8, 105,116,0,0) +
  w8(s, O_p_epctl(), 101,112,111,108,108,95,99,116) + gcap_w4(s, O_p_epctl()+8, 108,0,0,0) +
  // AF_INET, tcp_listen, tcp_connect, AF_UNIX, unix_listen, unix_connect
  w8(s, O_p_afi(), 65,70,95,73,78,69,84,0) +
  w8(s, O_p_tcpl(), 116,99,112,95,108,105,115,116) + gcap_w4(s, O_p_tcpl()+8, 101,110,0,0) +
  w8(s, O_p_tcpc(), 116,99,112,95,99,111,110,110) + gcap_w4(s, O_p_tcpc()+8, 101,99,116,0) +
  w8(s, O_p_afu(), 65,70,95,85,78,73,88,0) +
  w8(s, O_p_uxl(), 117,110,105,120,95,108,105,115) + gcap_w4(s, O_p_uxl()+8, 116,101,110,0) +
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

/// Checks predicate is cap char (1 arg) -> int.
fn is_cap_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45 || c == 58) ? 1 : 0;

/// Executes scan cap end step (4 args) -> int.
fn scan_cap_end_step(i:int, k:int, b:int, lim:int) -> int =
  i >= lim ? lim : (c_b(b, i) == 34 ? i : i + 1);

/// Implements cap bit for (2 args) -> int.
fn cap_bit_for(s:int, tok:int) -> int =
  gcap_cstreq(tok, s + O_cap_pure()) == 1 ? 0 :
  gcap_cstreq(tok, s + O_cap_ev()) == 1 ? 1 :
  gcap_cstreq(tok, s + O_cap_tcp()) == 1 ? 2 :
  gcap_cstreq(tok, s + O_cap_unix()) == 1 ? 4 :
  gcap_cstreq(tok, s + O_cap_mmap()) == 1 ? 8 :
  gcap_cstreq(tok, s + O_cap_http()) == 1 ? 16 : (0 - 1);

/// Reads/parses parse caps step (6 args) -> int.
fn parse_caps_step(st:int, k:int, ctx:int, b:int, lim:int, mf:int) -> int =
  let pos = st & 1048575 in
  let cnt = st >> 20 in
  pos >= lim ? st :
  let q = w23_gs_cap_7d383d_find_sub(b, pos, lim, bslice_get_u64_le(ctx, 0) + O_cap_pfx()) in
  q < 0 ? (lim | (cnt << 20)) :
  let s = bslice_get_u64_le(ctx, 0) in
  let e = iterate(scan_cap_end_step, 128, q, b, lim) in
  let tl = e - q in
  let tok = bslice_get_u64_le(ctx, 120) in
  let cw = gcap_cat_n(tok, 0, b + q, tl) in
  let bit = cap_bit_for(s, tok + (cw & 0)) in
  bit < 0 ? (
    let w = emit_c(2, s + O_m_bad_cap()) + emit_c(2, tok) +
            emit_c(2, s + O_m_man_eq()) + emit_c(2, mf) + emit_c(2, s + gcap_O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let m0 = bslice_get_u64_le(ctx, 80) in
  let csv = bslice_get_u64_le(ctx, 72) in
  let cl0 = bslice_get_u64_le(ctx, 88) in
  let cl1 = cl0 > 0 ? cat_ch(csv, cl0, 44) : 0 in
  let cl2 = gcap_cat_n(csv, cl1, tok, tl) in
  let u = bslice_put_u64_le_ret(ctx, 80, m0 | bit) + bslice_put_u64_le_ret(ctx, 88, cl2) in
  (e + 1) | (((cnt + 1) << 20) + (u & 0));

/// Verifies check manifest field (5 args) -> int.
fn check_manifest_field(ctx:int, b:int, blen:int, field_off:int, mf:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  w23_gs_cap_7d383d_find_sub(b, 0, blen, s + field_off) >= 0 ? 0 :
  let w = emit_c(2, s + O_m_miss_fld()) + emit_c(2, s + field_off) +
          emit_c(2, s + O_m_man_eq()) + emit_c(2, mf) + emit_c(2, s + gcap_O_nl()) in
  sys_exit(1 + (w & 0));

/// Verifies check manifest schema (2 args) -> int.
fn check_manifest_schema(ctx:int, mf:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  file_exists(mf) == 0 ? (
    let w = emit_c(2, s + O_m_miss_man()) + emit_c(2, mf) + emit_c(2, s + gcap_O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let b = bslice_get_u64_le(ctx, 8) in
  let blen = w24_fio_read_file(mf, b, 262144) in
  let f1 = check_manifest_field(ctx, b, blen, O_k_name(), mf) in
  let f2 = check_manifest_field(ctx + (f1 & 0), b, blen, O_k_ver(), mf) in
  let f3 = check_manifest_field(ctx + (f2 & 0), b, blen, O_k_entry(), mf) in
  let f4 = check_manifest_field(ctx + (f3 & 0), b, blen, O_k_caps(), mf) in
  let z = bslice_put_u64_le_ret(ctx + (f4 & 0), 80, 0) + bslice_put_u64_le_ret(ctx, 88, 0) in
  let p_caps = w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_k_caps()) in
  let p_arr = p_caps >= 0 ? find_ch(b, p_caps, blen, 91) : blen in
  let p_end = find_ch(b, p_arr, blen, 93) in
  let st = iterate(parse_caps_step, 128, p_arr + (z & 0), ctx, b, p_end, mf) in
  let cnt = st >> 20 in
  cnt == 0 ? (
    let w = emit_c(2, s + O_m_empty_caps()) + emit_c(2, mf) + emit_c(2, s + gcap_O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  cnt;

// ---- Hard-deny 8/8 check ----
/// Verifies hd pair check (4 args) -> int.
fn hd_pair_check(ctx:int, mask:int, nr:int, fl:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let sc = bslice_get_u64_le(ctx, 96) in
  cap_token_check(mask, mask, 60, nr, fl) == 0 ? 0 :
  let w = emit_c(2, s + O_m_hd_fail()) + emit_u64(2, mask, sc) +
          emit_c(2, s + O_m_nr_eq()) + emit_u64(2, nr, sc) +
          emit_c(2, s + O_m_fl_eq()) + emit_u64(2, fl, sc) + emit_c(2, s + gcap_O_nl()) in
  sys_exit(1 + (w & 0));

/// Verifies gcap cmd verify (2 args) -> int.
fn gcap_cmd_verify(ctx:int, ac:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  ac < 3 ? (let w = emit_c(2, s + gcap_O_usage()) in sys_exit(2 + (w & 0))) :
  let mf = cli_argv_ptr(2) in
  let cm = check_manifest_schema(ctx, mf) in
  let mask = bslice_get_u64_le(ctx + (cm & 0), 80) in
  let h = hd_pair_check(ctx, mask, 59, 0) + hd_pair_check(ctx, mask, 322, 0) +
          hd_pair_check(ctx, mask, 101, 0) + hd_pair_check(ctx, mask, 321, 0) +
          hd_pair_check(ctx, mask, 165, 0) + hd_pair_check(ctx, mask, 246, 0) +
          hd_pair_check(ctx, mask, 425, 0) + hd_pair_check(ctx, mask, 9, 7) in
  let h1 = bslice_get_u64_le(ctx, 104) in
  let sr = gcap_sha256_file(ctx + (h & 0), mf, h1) in
  let z = w24_fio_wb(h1 + (sr & 0), 12, 0) in
  let sc = bslice_get_u64_le(ctx, 96) in
  let w = emit_c(1, s + O_m_ver_ok()) + emit_u64(1, mask, sc) +
          emit_c(1, s + O_m_caps_eq()) + emit_c(1, bslice_get_u64_le(ctx, 72)) +
          emit_c(1, s + O_m_msha_eq()) + emit_c(1, h1 + (z & 0)) +
          emit_c(1, s + O_m_ver_tail()) in
  w & 0;

// ---- Static effect scan ----
/// Implements scan eff mask (3 args) -> int.
fn scan_eff_mask(s:int, b:int, blen:int) -> int =
  let m0 = 0 in
  let m1 = w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_p_http1()) >= 0 ? (m0 | 16) : m0 in
  let m2 = (w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_p_stor()) >= 0 || w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_p_mkv()) >= 0) ? (m1 | 8) : m1 in
  let m3 = (w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_p_epc()) >= 0 || w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_p_epw()) >= 0 || w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_p_epctl()) >= 0) ? (m2 | 1) : m2 in
  let m4 = (w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_p_afi()) >= 0 || w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_p_tcpl()) >= 0 || w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_p_tcpc()) >= 0) ? (m3 | 2) : m3 in
  (w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_p_afu()) >= 0 || w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_p_uxl()) >= 0 || w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_p_uxc()) >= 0) ? (m4 | 4) : m4;

/// Implements build missing csv (3 args) -> int.
fn build_missing_csv(s:int, out:int, om:int) -> int =
  let l0 = (om & 16) != 0 ? gcap_cat_c(out, 0, s + O_cap_http()) : 0 in
  let l1 = (om & 8) != 0 ? gcap_cat_c(out, l0 > 0 ? cat_ch(out, l0, 44) : 0, s + O_cap_mmap()) : l0 in
  let l2 = (om & 1) != 0 ? gcap_cat_c(out, l1 > 0 ? cat_ch(out, l1, 44) : 0, s + O_cap_ev()) : l1 in
  let l3 = (om & 2) != 0 ? gcap_cat_c(out, l2 > 0 ? cat_ch(out, l2, 44) : 0, s + O_cap_tcp()) : l2 in
  (om & 4) != 0 ? gcap_cat_c(out, l3 > 0 ? cat_ch(out, l3, 44) : 0, s + O_cap_unix()) : l3;

/// Reads/parses parse eff step (4 args) -> int.
fn parse_eff_step(i:int, k:int, ctx:int, ac:int) -> int =
  i >= ac ? i :
  let s = bslice_get_u64_le(ctx, 0) in
  let a = cli_argv_ptr(i) in
  gcap_cstreq(a, s + O_f_man()) == 1 ? (
    let v = i + 1 < ac ? cli_argv_ptr(i + 1) : (s + gcap_O_nl() + 1) in
    let u = bslice_put_u64_le_ret(ctx, 128, v) in (i + 2) + (u & 0)
  ) :
  let w = emit_c(2, s + O_m_eff_unk()) + emit_c(2, a) + emit_c(2, s + gcap_O_nl()) in
  sys_exit(2 + (w & 0));

/// Verifies cmd check effect (2 args) -> int.
fn cmd_check_effect(ctx:int, ac:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  ac < 5 ? (let w = emit_c(2, s + gcap_O_usage()) in sys_exit(2 + (w & 0))) :
  let src = cli_argv_ptr(2) in
  let z = bslice_put_u64_le_ret(ctx, 128, s + gcap_O_nl() + 1) in
  let pa = iterate(parse_eff_step, ac - 3, 3, ctx + (z & 0), ac) in
  let mf = bslice_get_u64_le(ctx + (pa & 0), 128) in
  file_exists(src) == 0 ? (
    let w = emit_c(2, s + O_m_eff_msrc()) + emit_c(2, src) + emit_c(2, s + gcap_O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let cm = check_manifest_schema(ctx, mf) in
  let granted = bslice_get_u64_le(ctx + (cm & 0), 80) in
  let b = bslice_get_u64_le(ctx, 8) in
  let blen = w24_fio_read_file(src, b, 262144) in
  let req = scan_eff_mask(s, b, blen) in
  let omask = req & (granted ^ 255) in
  let sc = bslice_get_u64_le(ctx, 96) in
  omask != 0 ? (
    let ms = sc + 256 in
    let ml = build_missing_csv(s, ms, omask) in
    let w = emit_c(2, s + O_m_eff_deny()) + emit_c(2, src) +
            emit_c(2, s + O_m_req_eq()) + emit_u64(2, req, sc) +
            emit_c(2, s + O_m_gr_eq()) + emit_u64(2, granted, sc) +
            emit_c(2, s + O_m_miss_eq()) + emit_c(2, ms + (ml & 0)) + emit_c(2, s + gcap_O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let w = emit_c(1, s + O_m_eff_pass()) + emit_c(1, src) +
          emit_c(1, s + O_m_req_eq()) + emit_u64(1, req, sc) +
          emit_c(1, s + O_m_gr_eq()) + emit_u64(1, granted, sc) + emit_c(1, s + gcap_O_nl()) in
  w & 0;

// ---- mint-token ----
/// Implements build tok payload (7 args) -> int.
fn build_tok_payload(s:int, dst:int, cm:int, sm:int, ttl:int, msha:int, sc:int) -> int =
  let l1 = gcap_cat_c(dst, 0, s + O_tok_hdr()) in
  let l2 = fmt_u64(dst, l1, cm, sc) in
  let l3 = cat_ch(dst, l2, 124) in
  let l4 = fmt_u64(dst, l3, sm, sc) in
  let l5 = cat_ch(dst, l4, 124) in
  let l6 = fmt_u64(dst, l5, ttl, sc) in
  let l7 = cat_ch(dst, l6, 124) in
  let l8 = gcap_cat_c(dst, l7, msha) in
  cat_ch(dst, l8, 10);

/// Implements build tok tsv (8 args) -> int.
fn build_tok_tsv(s:int, dst:int, cm:int, sm:int, ttl:int, msha:int, tsha:int, sc:int) -> int =
  let l1 = gcap_cat_c(dst, 0, s + O_t_ver()) in
  let l2 = gcap_cat_c(dst, l1, s + O_t_cm()) in
  let l3 = fmt_u64(dst, l2, cm, sc) in
  let l4 = cat_ch(dst, l3, 10) in
  let l5 = gcap_cat_c(dst, l4, s + O_t_sm()) in
  let l6 = fmt_u64(dst, l5, sm, sc) in
  let l7 = cat_ch(dst, l6, 10) in
  let l8 = gcap_cat_c(dst, l7, s + O_t_ttl()) in
  let l9 = fmt_u64(dst, l8, ttl, sc) in
  let l10 = cat_ch(dst, l9, 10) in
  let l11 = gcap_cat_c(dst, l10, s + O_t_msha()) in
  let l12 = gcap_cat_c(dst, l11, msha) in
  let l13 = cat_ch(dst, l12, 10) in
  let l14 = gcap_cat_c(dst, l13, s + O_t_tsha()) in
  let l15 = gcap_cat_c(dst, l14, tsha) in
  cat_ch(dst, l15, 10);

/// Reads/parses parse mint step (4 args) -> int.
fn parse_mint_step(i:int, k:int, ctx:int, ac:int) -> int =
  i >= ac ? i :
  let s = bslice_get_u64_le(ctx, 0) in
  let a = cli_argv_ptr(i) in
  gcap_cstreq(a, s + O_f_caps()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 136, i + 1 < ac ? cli_argv_ptr(i + 1) : (s + gcap_O_nl() + 1)) in (i + 2) + (u & 0)) :
  gcap_cstreq(a, s + O_f_ttl()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 144, i + 1 < ac ? cli_argv_ptr(i + 1) : (s + gcap_O_nl() + 1)) in (i + 2) + (u & 0)) :
  gcap_cstreq(a, s + gcap_O_f_out()) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 152, i + 1 < ac ? cli_argv_ptr(i + 1) : 0) in (i + 2) + (u & 0)) :
  let w = emit_c(2, s + O_m_tok_unk()) + emit_c(2, a) + emit_c(2, s + gcap_O_nl()) in
  sys_exit(2 + (w & 0));

/// Implements cmd mint token (2 args) -> int.
fn cmd_mint_token(ctx:int, ac:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  ac < 3 ? (let w = emit_c(2, s + gcap_O_usage()) in sys_exit(2 + (w & 0))) :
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
  (caps_s != 0 && gcap_is_uint_s(caps_s) == 0) || (ttl_s != 0 && gcap_is_uint_s(ttl_s) == 0) ? (
    let w = emit_c(2, s + O_m_tok_inv()) in sys_exit(2 + (w & 0))
  ) :
  let req_m = caps_s != 0 ? parse_u64_c(caps_s, sc + 512) : scope in
  let ttl_v = ttl_s != 0 ? parse_u64_c(ttl_s, sc + 512) : 300 in
  cap_token_check(req_m, scope, ttl_v, 0, 0) != 1 ? (
    let w = emit_c(2, s + O_m_tok_deny()) + emit_u64(2, req_m, sc) +
            emit_c(2, s + O_m_sm_eq()) + emit_u64(2, scope, sc) +
            emit_c(2, s + O_m_ttl_eq()) + emit_u64(2, ttl_v, sc) + emit_c(2, s + gcap_O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let h1 = bslice_get_u64_le(ctx, 104) in
  let h2 = bslice_get_u64_le(ctx, 112) in
  let r1 = gcap_sha256_file(ctx, mf, h1) in
  let pay = sc + 1024 in
  let pl = build_tok_payload(s, pay, req_m, scope, ttl_v, h1 + (r1 & 0), sc) in
  let r2 = gcap_sha256_str(ctx, pay, pl, h2) in
  let tsv = sc + 2048 in
  let tl = build_tok_tsv(s, tsv, req_m, scope, ttl_v, h1, h2 + (r2 & 0), sc) in
  out_p != 0 ? (
    let wf = w24_fio_write_file(out_p, tsv, tl) in
    let z2 = w24_fio_wb(h2 + (wf & 0), 12, 0) in
    let w = emit_c(1, s + O_m_tok_mint()) + emit_c(1, out_p) +
            emit_c(1, s + O_m_cm_eq()) + emit_u64(1, req_m, sc) +
            emit_c(1, s + O_m_sm_eq()) + emit_u64(1, scope, sc) +
            emit_c(1, s + O_m_ttl_eq()) + emit_u64(1, ttl_v, sc) +
            emit_c(1, s + O_m_tsha_eq()) + emit_c(1, h2 + (z2 & 0)) + emit_c(1, s + gcap_O_nl()) in
    w & 0
  ) :
  (w24_fio_wr_all(1, tsv, tl) & 0);

// ---- verify-token ----
/// Reads/parses get tsv val (4 args) -> int.
fn get_tsv_val(b:int, blen:int, key:int, out:int) -> int =
  let p = w23_gs_cap_7d383d_find_sub(b, 0, blen, key) in
  p < 0 ? w24_fio_wb(out, 0, 0) :
  let vs = p + w34_fio_cstrlen(key) in
  let ve = find_ch(b, vs, blen, 10) in
  gcap_cat_n(out, 0, b + vs, ve - vs);

/// Verifies cmd verify token (2 args) -> int.
fn cmd_verify_token(ctx:int, ac:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  ac < 4 ? (let w = emit_c(2, s + gcap_O_usage()) in sys_exit(2 + (w & 0))) :
  let tok_p = cli_argv_ptr(2) in
  let nr_s = cli_argv_ptr(3) in
  let fl_s = ac >= 5 ? cli_argv_ptr(4) : 0 in
  file_exists(tok_p) == 0 ? (
    let w = emit_c(2, s + O_m_tc_miss()) + emit_c(2, tok_p) + emit_c(2, s + gcap_O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let b = bslice_get_u64_le(ctx, 8) in
  let blen = w24_fio_read_file(tok_p, b, 65536) in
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
  let sr = gcap_sha256_str(ctx, pay, pl, h1) in
  gcap_cstreq(ts_s, h1 + (sr & 0)) == 0 ? (
    let w = emit_c(2, s + O_m_tc_tamp()) in sys_exit(1 + (w & 0))
  ) :
  cap_token_check(cm, sm, ttl, nr, fl) == 1 ? (
    let w = emit_c(1, s + O_m_tc_ok()) + emit_u64(1, cm, sc) +
            emit_c(1, s + O_m_sm_eq()) + emit_u64(1, sm, sc) +
            emit_c(1, s + O_m_ttl_eq()) + emit_u64(1, ttl, sc) +
            emit_c(1, s + O_m_nr_eq()) + emit_u64(1, nr, sc) +
            emit_c(1, s + O_m_fl_eq()) + emit_u64(1, fl, sc) + emit_c(1, s + gcap_O_nl()) in
    w & 0
  ) :
  let w = emit_c(2, s + O_m_tc_no()) + emit_u64(2, cm, sc) +
          emit_c(2, s + O_m_sm_eq()) + emit_u64(2, sm, sc) +
          emit_c(2, s + O_m_ttl_eq()) + emit_u64(2, ttl, sc) +
          emit_c(2, s + O_m_nr_eq()) + emit_u64(2, nr, sc) +
          emit_c(2, s + O_m_fl_eq()) + emit_u64(2, fl, sc) + emit_c(2, s + gcap_O_nl()) in
  sys_exit(1 + (w & 0));

/// Implements derive root (3 args) -> int.
fn derive_root(dst:int, argv0:int, s:int) -> int =
  let sl1 = gcap_rfind_slash(argv0, w34_fio_cstrlen(argv0) - 1) in
  sl1 < 0 ? gcap_cat_c(dst, 0, s + gcap_O_dot()) :
  let sl2 = gcap_rfind_slash(argv0, sl1 - 1) in
  sl2 < 0 ? gcap_cat_c(dst, 0, s + gcap_O_dot()) :
  let sl3 = gcap_rfind_slash(argv0, sl2 - 1) in
  sl3 < 0 ? gcap_cat_c(dst, 0, s + gcap_O_dot()) :
  (sl3 == 0 ? gcap_cat_c(dst, 0, s + gcap_O_slash()) : gcap_cat_n(dst, 0, argv0, sl3));

/// Executes gcap dispatch (2 args) -> int.
fn gcap_dispatch(ctx:int, ac:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  ac < 2 ? (let w = emit_c(1, s + gcap_O_usage()) in sys_exit(w & 0)) :
  let sub = cli_argv_ptr(1) in
  (gcap_cstreq(sub, s + gcap_O_f_help()) == 1 || gcap_cstreq(sub, s + gcap_O_f_h()) == 1 || gcap_cstreq(sub, s + O_f_help_w()) == 1) ?
    (let w = emit_c(1, s + gcap_O_usage()) in sys_exit(w & 0)) :
  gcap_cstreq(sub, s + O_sub_ver()) == 1 ? gcap_cmd_verify(ctx, ac) :
  gcap_cstreq(sub, s + O_sub_chk()) == 1 ? cmd_check_effect(ctx, ac) :
  gcap_cstreq(sub, s + O_sub_mint()) == 1 ? cmd_mint_token(ctx, ac) :
  gcap_cstreq(sub, s + O_sub_vtok()) == 1 ? cmd_verify_token(ctx, ac) :
  let w = emit_c(2, s + O_m_unk_sub()) + emit_c(2, sub) + emit_c(2, s + gcap_O_nl()) + emit_c(2, s + gcap_O_usage()) in
  sys_exit(2 + (w & 0));

effect(openat, read, write, close, unlinkat, pipe2, dup2, fork, execve, wait4, getpid, mmap, exit_group)
/// Executes main (1 arg) -> int.
fn main(argc_in:int) -> int =
  let mem = sys_mmap_rw(1048576) in
  let ctx = mem in
  let s = mem + 512 in
  let is = gcap_init_strs(s) in
  let root = mem + 4096 in
  let rl = derive_root(root + (is & 0), cli_argv_ptr(0), s) in
  let sha_p = mem + 4608 in
  let sp1 = gcap_cat_c(sha_p, 0, root + (rl & 0)) in
  let sp2 = gcap_cat_c(sha_p, sp1, s + gcap_O_sha_rel()) in
  let tmp_p = mem + 5120 in
  let tp1 = gcap_cat_c(tmp_p, 0, s + gcap_O_tmp_pfx()) in
  let tp2 = fmt_u64(tmp_p, tp1, sys_getpid(), mem + 6000) in
  let u = bslice_put_u64_le_ret(ctx, 0, s) + bslice_put_u64_le_ret(ctx, 8, mem + 16384) +
          bslice_put_u64_le_ret(ctx, 16, mem + 5632) + bslice_put_u64_le_ret(ctx, 24, mem + 5664) +
          bslice_put_u64_le_ret(ctx, 32, mem + 5696) + bslice_put_u64_le_ret(ctx, 40, mem + 5760) +
          bslice_put_u64_le_ret(ctx, 48, mem + 5800) + bslice_put_u64_le_ret(ctx, 56, sha_p) +
          bslice_put_u64_le_ret(ctx, 64, tmp_p) + bslice_put_u64_le_ret(ctx, 72, mem + 6144) +
          bslice_put_u64_le_ret(ctx, 80, 0) + bslice_put_u64_le_ret(ctx, 88, 0) +
          bslice_put_u64_le_ret(ctx, 96, mem + 294912) + bslice_put_u64_le_ret(ctx, 104, mem + 6656) +
          bslice_put_u64_le_ret(ctx, 112, mem + 6912) + bslice_put_u64_le_ret(ctx, 120, mem + 7168) +
          bslice_put_u64_le_ret(ctx, 128, mem + 786432) +
          ((sp2 + tp2) & 0) in
  gcap_dispatch(ctx + (u & 0), cli_argc());
