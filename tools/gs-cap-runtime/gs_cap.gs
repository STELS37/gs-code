// Module: tools/gs-cap-runtime/gs_cap.gs
// Role: Pure-GS zero-libc Capability-Based I/O Runtime CLI (replaces gs-cap.sh).
// Returns: Exit code 0 on valid manifest/effect/token verification or minting; non-zero on violation.
// Effects: Reads manifests/tokens/GS sources and writes minted TSV tokens via std/fs_io.gs; zero libc.
// Safety: Enforces capability masks, TTL bounds, and syscall argument-flag checks across subcommands.
// Invariants: DET=2/2 zero-libc ELF64 (0 sh), fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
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

/// Implements gcap cstreq (2 args) -> int via std/slice.gs.
fn gcap_cstreq(a:int, b:int) -> int = bslice_cstr_eq(a, b, 4096);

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

/// Executes gcap match at step (5 args) -> int.
fn gcap_match_at_step(i:int, k:int, hay:int, ndl:int, nl:int) -> int =
  (i < 0 || i >= nl) ? i : (c_b(hay, i) == c_b(ndl, i) ? i + 1 : (0 - 1));
/// Implements w23 gs cap 7d383d match at (5 args) -> int.
fn w23_gs_cap_7d383d_match_at(hay:int, pos:int, hl:int, ndl:int, nl:int) -> int =
  (pos + nl > hl) ? 0 : (iterate(gcap_match_at_step, nl + 1, 0, hay + pos, ndl, nl) == nl ? 1 : 0);

/// Reads/parses gcap find sub step (5 args) -> int.
fn gcap_find_sub_step(i:int, k:int, hay:int, ndl:int, hlnl:int) -> int =
  let hl = hlnl >> 32 in
  let nl = hlnl & 4294967295 in
  (i < 0 || i + nl > hl) ? (0 - 1) :
  w23_gs_cap_7d383d_match_at(hay, i, hl, ndl, nl) == 1 ? i : (i + 1);
/// Reads/parses w23 gs cap 7d383d find sub (4 args) -> int.
fn w23_gs_cap_7d383d_find_sub(hay:int, start:int, hl:int, ndl:int) -> int =
  let nl = w34_fio_cstrlen(ndl) in
  (nl == 0 || start + nl > hl) ? (0 - 1) :
  iterate(gcap_find_sub_step, (hl - start) + 1, start, hay, ndl, (hl << 32) | (nl & 4294967295));

// ---- Integer formatting & parsing ----
/// Executes gcap is uint step (3 args) -> int.
fn gcap_is_uint_step(st:int, k:int, p:int) -> int =
  st < 0 ? st :
  let c = c_b(p, st) in
  c == 0 ? st : ((c >= 48 && c <= 57) ? st + 1 : (0 - 1));
/// Implements gcap is uint s (1 arg) -> int.
fn gcap_is_uint_s(p:int) -> int =
  c_b(p, 0) == 0 ? 0 : (iterate(gcap_is_uint_step, 32, 0, p) > 0 ? 1 : 0);

/// Parses an unsigned decimal integer in p[start..lim) using std/arena.gs:k_parse_i64 (fail-closed on lim<=start or leading '-').
effect(mmap)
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

/// Implements w34 fio rd all (3 args) -> int.
effect(fs_rw) fn w34_fio_rd_all(fd:int, buf:int, cap:int) -> int =
  cap <= 0 ? 0 : iterate(bslice_rd_all_step, 4096, 0, fd, buf, cap);



// ---- In-process SHA-256 via canonical std/hash_io.gs (0 fork/execve, 0 temp file) ----
/// [gs_cap] Compute SHA-256 hex digest of a file via std/hash_io.gs. Returns 64 or -1 on error.
effect(openat, read, close, mmap)
fn gcap_sha256_file(ctx:int, path:int, out_hex:int) -> int =
  let sctx = buf_u64(ctx, 128) in
  let h = sha256_file(sctx, path, sctx + 1536, 4096, sctx + 1024) in
  h == 0 ? (0 - 1) :
  let cp = cpy(out_hex, h, 64) in
  let z = w24_fio_wb(out_hex, 64, 0) in
  64 + ((cp + z) & 0);

/// [gs_cap] Compute SHA-256 hex digest of a memory buffer via std/hash_io.gs. Returns 64 or -1 on error.
effect(mmap)
fn gcap_sha256_str(ctx:int, buf:int, len:int, out_hex:int) -> int =
  len < 0 ? (0 - 1) :
  let sctx = buf_u64(ctx, 128) in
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

/// Implements w8 (4 args, packed lo4/hi4 bytes) -> int.
fn w8(s:int, o:int, lo4:int, hi4:int) -> int =
  w24_fio_wb(s, o, lo4 & 255) + w24_fio_wb(s, o+1, (lo4 >> 8) & 255) + w24_fio_wb(s, o+2, (lo4 >> 16) & 255) + w24_fio_wb(s, o+3, (lo4 >> 24) & 255) +
  w24_fio_wb(s, o+4, hi4 & 255) + w24_fio_wb(s, o+5, (hi4 >> 8) & 255) + w24_fio_wb(s, o+6, (hi4 >> 16) & 255) + w24_fio_wb(s, o+7, (hi4 >> 24) & 255);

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
  w8(s, gcap_O_sha_rel(), 1818587951, 1936681062) +
  w8(s, gcap_O_sha_rel()+8, 1970285940, 1731028338) +
  w8(s, gcap_O_sha_rel()+16, 1768042355, 1936142190) +
  w8(s, gcap_O_sha_rel()+24, 1634235231, 775304498) +
  gcap_w4(s, gcap_O_sha_rel()+32, 101,108,102,0) +
  // <tmpdir>/.gs_cap_
  w8(s, gcap_O_tmp_pfx(), 1886221359, 1936141871) +
  w8(s, gcap_O_tmp_pfx()+8, 1885430623, 95) +
  // Usage:
  //   gs-cap.sh verify <manifest.json>
  //   gs-cap.sh check-effect <file.gs> --manifest <manifest.json>
  //   gs-cap.sh mint-token <manifest.json> [--caps <mask>] [--ttl <seconds>] [--out <token.tsv>]
  //   gs-cap.sh verify-token <token.tsv> <syscall_nr> [arg_flags]
  init_usage(s);

/// Initializes init usage (1 arg) -> int.
fn init_usage(s:int) -> int =
  let o = gcap_O_usage() in
  w8(s, o, 1734439765, 537541221) +
  w8(s, o+8, 762537760, 779116899) +
  w8(s, o+16, 1981835379, 1718186597) +
  w8(s, o+24, 1832657017, 1718185569) +
  w8(s, o+32, 779383653, 1852797802) +
  w8(s, o+40, 538970686, 1663923047) +
  w8(s, o+48, 1932423265, 1751326824) +
  w8(s, o+56, 762012517, 1701209701) +
  w8(s, o+64, 1008759907, 1701603686) +
  w8(s, o+72, 1047750446, 1831677216) +
  w8(s, o+80, 1718185569, 544502629) +
  w8(s, o+88, 1851878716, 1936025193) +
  w8(s, o+96, 1936338548, 171863663) +
  w8(s, o+104, 1936138272, 1885430573) +
  w8(s, o+112, 543716142, 1953393005) +
  w8(s, o+120, 1802466349, 1008758373) +
  w8(s, o+128, 1768841581, 1953719654) +
  w8(s, o+136, 1869834798, 1528839790) +
  w8(s, o+144, 1633889581, 1008759664) +
  w8(s, o+152, 1802723693, 1528847678) +
  w8(s, o+160, 1953770797, 1933320300) +
  w8(s, o+168, 1852793701, 1564373860) +
  w8(s, o+176, 757947168, 544503151) +
  w8(s, o+184, 1802466364, 1949199973) +
  w8(s, o+192, 1564374643, 1730158602) +
  w8(s, o+200, 1633889651, 1752378992) +
  w8(s, o+208, 1919252000, 762930793) +
  w8(s, o+216, 1701539700, 1950097518) +
  w8(s, o+224, 1852140399, 1987277870) +
  w8(s, o+232, 1933320254, 1633907577) +
  w8(s, o+240, 1851747436, 1528839794) +
  w8(s, o+248, 1600615009, 1734437990) +
  gcap_w4(s, o+256, 115,93,10,0);

/// Initializes gcap init s2 (1 arg) -> int.
fn gcap_init_s2(s:int) -> int =
  // --help, -h, help
  w8(s, gcap_O_f_help(), 1701326125, 28780) +
  gcap_w4(s, gcap_O_f_h(), 45,104,0,0) +
  w8(s, O_f_help_w(), 1886152040, 0) +
  // verify, check-effect, mint-token, verify-token
  w8(s, O_sub_ver(), 1769104758, 31078) +
  w8(s, O_sub_chk(), 1667590243, 1717906795) +
  w8(s, O_sub_chk()+8, 1952671078, 0) +
  w8(s, O_sub_mint(), 1953393005, 1802466349) +
  gcap_w4(s, O_sub_mint()+8, 101,110,0,0) +
  w8(s, O_sub_vtok(), 1769104758, 1949137254) +
  w8(s, O_sub_vtok()+8, 1852140399, 0) +
  // --manifest, --caps, --ttl, --out
  w8(s, O_f_man(), 1634544941, 1701210478) +
  gcap_w4(s, O_f_man()+8, 115,116,0,0) +
  w8(s, O_f_caps(), 1633889581, 29552) +
  w8(s, O_f_ttl(), 1953770797, 108) +
  w8(s, gcap_O_f_out(), 1970220333, 116) +
  // "name", "version", "entry", "caps"
  w8(s, O_k_name(), 1835101730, 8805) +
  w8(s, O_k_ver(), 1919252002, 1852795251) +
  gcap_w4(s, O_k_ver()+8, 34,0,0,0) +
  w8(s, O_k_entry(), 1953391906, 2259314) +
  w8(s, O_k_caps(), 1885430562, 8819) +
  // cap: strings
  w8(s, O_cap_pfx(), 980443491, 0) +
  w8(s, O_cap_pure(), 980443491, 1701999984) + w1(s, O_cap_pure()+8, 0) +
  w8(s, O_cap_ev(), 980443491, 1852143205) +
  w8(s, O_cap_ev()+8, 1869360500, 28783) +
  w8(s, O_cap_tcp(), 980443491, 762602862) +
  gcap_w4(s, O_cap_tcp()+8, 116,99,112,0) +
  w8(s, O_cap_unix(), 980443491, 762602862) +
  w8(s, O_cap_unix()+8, 2020175477, 0) +
  w8(s, O_cap_mmap(), 980443491, 1885433197) +
  gcap_w4(s, O_cap_mmap()+8, 45,107,118,0) +
  w8(s, O_cap_http(), 980443491, 1886680168) +
  gcap_w4(s, O_cap_http()+8, 49,0,0,0) +
  // gs-cap-tok-v1|
  w8(s, O_tok_hdr(), 1663923047, 1949134945) +
  w8(s, O_tok_hdr()+8, 1982688111, 31793) +
  // version\tv1\n
  w8(s, O_t_ver(), 1936876918, 158232425) +
  gcap_w4(s, O_t_ver()+8, 118,49,10,0) +
  // cap_mask\t
  w8(s, O_t_cm(), 1601200483, 1802723693) + gcap_w4(s, O_t_cm()+8, 9,0,0,0) +
  // scope_mask\t
  w8(s, O_t_sm(), 1886348147, 1634557797) + gcap_w4(s, O_t_sm()+8, 115,107,9,0) +
  // ttl_s\t
  w8(s, O_t_ttl(), 1600943220, 2419) +
  // manifest_sha256\t
  w8(s, O_t_msha(), 1768841581, 1953719654) +
  w8(s, O_t_msha()+8, 1634235231, 154547506) + w1(s, O_t_msha()+16, 0) +
  // token_sha256\t
  w8(s, O_t_tsha(), 1701539700, 1752391534) +
  w8(s, O_t_tsha()+8, 909455969, 9);

/// Initializes gcap init s3 (1 arg) -> int.
fn gcap_init_s3(s:int) -> int =
  // GS_CAP=FAIL unknown_subcommand=
  w8(s, O_m_unk_sub(), 1130320711, 1178423361) +
  w8(s, O_m_unk_sub()+8, 541870401, 1852534389) +
  w8(s, O_m_unk_sub()+16, 1601075055, 1667396979) +
  w8(s, O_m_unk_sub()+24, 1634561391, 4023406) +
  // GS_CAP=FAIL reason=missing_manifest path=
  w8(s, O_m_miss_man(), 1130320711, 1178423361) +
  w8(s, O_m_miss_man()+8, 541870401, 1935762802) +
  w8(s, O_m_miss_man()+16, 1832742511, 1769173865) +
  w8(s, O_m_miss_man()+24, 1834968942, 1718185569) +
  w8(s, O_m_miss_man()+32, 544502629, 1752457584) +
  gcap_w4(s, O_m_miss_man()+40, 61,0,0,0) +
  // GS_CAP=FAIL reason=schema_missing_field field=
  w8(s, O_m_miss_fld(), 1130320711, 1178423361) +
  w8(s, O_m_miss_fld()+8, 541870401, 1935762802) +
  w8(s, O_m_miss_fld()+16, 1933405807, 1835362403) +
  w8(s, O_m_miss_fld()+24, 1768775521, 1852404595) +
  w8(s, O_m_miss_fld()+32, 1768316775, 543452261) +
  w8(s, O_m_miss_fld()+40, 1818585446, 15716) +
  // " manifest="
  w8(s, O_m_man_eq(), 1851878688, 1936025193) +
  gcap_w4(s, O_m_man_eq()+8, 116,61,0,0) +
  // GS_CAP=FAIL reason=empty_or_missing_caps manifest=
  w8(s, O_m_empty_caps(), 1130320711, 1178423361) +
  w8(s, O_m_empty_caps()+8, 541870401, 1935762802) +
  w8(s, O_m_empty_caps()+16, 1698524783, 2037674093) +
  w8(s, O_m_empty_caps()+24, 1601335135, 1936943469) +
  w8(s, O_m_empty_caps()+32, 1600613993, 1936744803) +
  w8(s, O_m_empty_caps()+40, 1851878688, 1936025193) +
  gcap_w4(s, O_m_empty_caps()+48, 116,61,0,0) +
  // GS_CAP=FAIL reason=forbidden_or_unknown_cap cap=
  w8(s, O_m_bad_cap(), 1130320711, 1178423361) +
  w8(s, O_m_bad_cap()+8, 541870401, 1935762802) +
  w8(s, O_m_bad_cap()+16, 1715301999, 1768059503) +
  w8(s, O_m_bad_cap()+24, 1852138596, 1601335135) +
  w8(s, O_m_bad_cap()+32, 1852534389, 1601075055) +
  w8(s, O_m_bad_cap()+40, 544235875, 1030775139) + w1(s, O_m_bad_cap()+48, 0) +
  // GS_CAP_VERIFY=FAIL reason=hard_deny_violation mask=
  w8(s, O_m_hd_fail(), 1130320711, 1449087041) +
  w8(s, O_m_hd_fail()+8, 1179210309, 1095122265) +
  w8(s, O_m_hd_fail()+16, 1914719305, 1869832549) +
  w8(s, O_m_hd_fail()+24, 1634221422, 1683973234) +
  w8(s, O_m_hd_fail()+32, 1601793637, 1819240822) +
  w8(s, O_m_hd_fail()+40, 1869182049, 1634541678) +
  gcap_w4(s, O_m_hd_fail()+48, 115,107,61,0) +
  // " nr=", " flags="
  w8(s, O_m_nr_eq(), 1030909472, 0) +
  w8(s, O_m_fl_eq(), 1634493984, 4027239) +
  // GS_CAP_VERIFY=PASS mask=
  w8(s, O_m_ver_ok(), 1130320711, 1449087041) +
  w8(s, O_m_ver_ok()+8, 1179210309, 1095777625) +
  w8(s, O_m_ver_ok()+16, 1830835027, 1030452065) + w1(s, O_m_ver_ok()+24, 0) +
  // " caps=", " manifest_sha=", " hard_deny=8/8 zero_libc=1\n"
  w8(s, O_m_caps_eq(), 1885430560, 15731) +
  w8(s, O_m_msha_eq(), 1851878688, 1936025193) +
  w8(s, O_m_msha_eq()+8, 1752391540, 15713) +
  w8(s, O_m_ver_tail(), 1918986272, 1701076836) +
  w8(s, O_m_ver_tail()+8, 943552878, 2048931887) +
  w8(s, O_m_ver_tail()+16, 1601139301, 1667393900) +
  gcap_w4(s, O_m_ver_tail()+24, 61,49,10,0);

/// Initializes gcap init s4 (1 arg) -> int.
fn gcap_init_s4(s:int) -> int =
  // GS_CAP_EFFECT=FAIL unknown_arg=
  w8(s, O_m_eff_unk(), 1130320711, 1163874369) +
  w8(s, O_m_eff_unk()+8, 1128613446, 1095122260) +
  w8(s, O_m_eff_unk()+16, 1965050953, 1869507438) +
  w8(s, O_m_eff_unk()+24, 1633644151, 4024178) +
  // GS_CAP_EFFECT=FAIL missing_source=
  w8(s, O_m_eff_msrc(), 1130320711, 1163874369) +
  w8(s, O_m_eff_msrc()+8, 1128613446, 1095122260) +
  w8(s, O_m_eff_msrc()+16, 1830833225, 1769173865) +
  w8(s, O_m_eff_msrc()+24, 1935632238, 1668445551) +
  gcap_w4(s, O_m_eff_msrc()+32, 101,61,0,0) +
  // GS_CAP_EFFECT=DENY file=
  w8(s, O_m_eff_deny(), 1130320711, 1163874369) +
  w8(s, O_m_eff_deny()+8, 1128613446, 1162100052) +
  w8(s, O_m_eff_deny()+16, 1713396046, 1030057065) + w1(s, O_m_eff_deny()+24, 0) +
  // GS_CAP_EFFECT=PASS file=
  w8(s, O_m_eff_pass(), 1130320711, 1163874369) +
  w8(s, O_m_eff_pass()+8, 1128613446, 1095777620) +
  w8(s, O_m_eff_pass()+16, 1713394515, 1030057065) + w1(s, O_m_eff_pass()+24, 0) +
  // " required_mask=", " granted_mask=", " missing="
  w8(s, O_m_req_eq(), 1902473760, 1701996917) +
  w8(s, O_m_req_eq()+8, 1634557796, 4025203) +
  w8(s, O_m_gr_eq(), 1634887456, 1684370542) +
  w8(s, O_m_gr_eq()+8, 1935764831, 15723) +
  w8(s, O_m_miss_eq(), 1936289056, 1735289203) + gcap_w4(s, O_m_miss_eq()+8, 61,0,0,0) +
  // GS_CAP_TOKEN=FAIL unknown_arg=
  w8(s, O_m_tok_unk(), 1130320711, 1415532609) +
  w8(s, O_m_tok_unk()+8, 1313164111, 1229014589) +
  w8(s, O_m_tok_unk()+16, 1853169740, 2003791467) +
  w8(s, O_m_tok_unk()+24, 1918984046, 15719) +
  // GS_CAP_TOKEN=FAIL invalid_numeric_param\n
  w8(s, O_m_tok_inv(), 1130320711, 1415532609) +
  w8(s, O_m_tok_inv()+8, 1313164111, 1229014589) +
  w8(s, O_m_tok_inv()+16, 1852383308, 1768710518) +
  w8(s, O_m_tok_inv()+24, 1970167652, 1769104749) +
  w8(s, O_m_tok_inv()+32, 1634754403, 174940530) + w1(s, O_m_tok_inv()+40, 0) +
  // GS_CAP_TOKEN=DENY reason=scope_escalation_or_expired cap_mask=
  w8(s, O_m_tok_deny(), 1130320711, 1415532609) +
  w8(s, O_m_tok_deny()+8, 1313164111, 1313162301) +
  w8(s, O_m_tok_deny()+16, 1701978201, 1852797793) +
  w8(s, O_m_tok_deny()+24, 1868788541, 1700750704) +
  w8(s, O_m_tok_deny()+32, 1818321779, 1869182049) +
  w8(s, O_m_tok_deny()+40, 1919901550, 1886938463) +
  w8(s, O_m_tok_deny()+48, 1684370025, 1885430560) +
  w8(s, O_m_tok_deny()+56, 1935764831, 15723) +
  // " scope_mask=", " ttl_s=", " cap_mask=", " token_sha="
  w8(s, O_m_sm_eq(), 1868788512, 1834968432) +
  w8(s, O_m_sm_eq()+8, 1030452065, 0) +
  w8(s, O_m_ttl_eq(), 1819571232, 4027231) +
  w8(s, O_m_cm_eq(), 1885430560, 1935764831) + gcap_w4(s, O_m_cm_eq()+8, 107,61,0,0) +
  w8(s, O_m_tsha_eq(), 1802466336, 1935634021) + gcap_w4(s, O_m_tsha_eq()+8, 104,97,61,0) +
  // GS_CAP_TOKEN=MINTED out=
  w8(s, O_m_tok_mint(), 1130320711, 1415532609) +
  w8(s, O_m_tok_mint()+8, 1313164111, 1313426749) +
  w8(s, O_m_tok_mint()+16, 541345108, 1031042415) + w1(s, O_m_tok_mint()+24, 0) +
  // GS_CAP_TOKEN_CHECK=FAIL missing_token=
  w8(s, O_m_tc_miss(), 1130320711, 1415532609) +
  w8(s, O_m_tc_miss()+8, 1313164111, 1162363743) +
  w8(s, O_m_tc_miss()+16, 1178422083, 541870401) +
  w8(s, O_m_tc_miss()+24, 1936943469, 1600613993) +
  w8(s, O_m_tc_miss()+32, 1701539700, 15726) +
  // GS_CAP_TOKEN_CHECK=DENY reason=tampered_token_sha256\n
  w8(s, O_m_tc_tamp(), 1130320711, 1415532609) +
  w8(s, O_m_tc_tamp()+8, 1313164111, 1162363743) +
  w8(s, O_m_tc_tamp()+16, 1144867651, 542723653) +
  w8(s, O_m_tc_tamp()+24, 1935762802, 1950183023) +
  w8(s, O_m_tc_tamp()+32, 1701866849, 1600415090) +
  w8(s, O_m_tc_tamp()+40, 1701539700, 1752391534) +
  w8(s, O_m_tc_tamp()+48, 909455969, 10) +
  // GS_CAP_TOKEN_CHECK=ALLOW cap_mask=
  w8(s, O_m_tc_ok(), 1130320711, 1415532609) +
  w8(s, O_m_tc_ok()+8, 1313164111, 1162363743) +
  w8(s, O_m_tc_ok()+16, 1094536003, 1464814668) +
  gcap_w4(s, O_m_tc_ok()+24, 32,99,97,112) + w8(s, O_m_tc_ok()+28, 1935764831, 15723) +
  // GS_CAP_TOKEN_CHECK=DENY cap_mask=
  w8(s, O_m_tc_no(), 1130320711, 1415532609) +
  w8(s, O_m_tc_no()+8, 1313164111, 1162363743) +
  w8(s, O_m_tc_no()+16, 1144867651, 542723653) +
  w8(s, O_m_tc_no()+24, 1601200483, 1802723693) + gcap_w4(s, O_m_tc_no()+32, 61,0,0,0) +
  init_pats(s);

/// Initializes init pats (1 arg) -> int.
fn init_pats(s:int) -> int =
  // std/http1, std/storage, mmap_kv, epoll_create, epoll_wait, epoll_ctl
  w8(s, O_p_http1(), 795112563, 1886680168) + gcap_w4(s, O_p_http1()+8, 49,0,0,0) +
  w8(s, O_p_stor(), 795112563, 1919906931) + gcap_w4(s, O_p_stor()+8, 97,103,101,0) +
  w8(s, O_p_mkv(), 1885433197, 7760735) +
  w8(s, O_p_epc(), 1819242597, 1919115116) + w8(s, O_p_epc()+8, 1702125925, 0) +
  w8(s, O_p_epw(), 1819242597, 1635213164) + gcap_w4(s, O_p_epw()+8, 105,116,0,0) +
  w8(s, O_p_epctl(), 1819242597, 1952669548) + gcap_w4(s, O_p_epctl()+8, 108,0,0,0) +
  // AF_INET, tcp_listen, tcp_connect, AF_UNIX, unix_listen, unix_connect
  w8(s, O_p_afi(), 1230980673, 5522766) +
  w8(s, O_p_tcpl(), 1601201012, 1953720684) + gcap_w4(s, O_p_tcpl()+8, 101,110,0,0) +
  w8(s, O_p_tcpc(), 1601201012, 1852731235) + gcap_w4(s, O_p_tcpc()+8, 101,99,116,0) +
  w8(s, O_p_afu(), 1432307265, 5785934) +
  w8(s, O_p_uxl(), 2020175477, 1936288863) + gcap_w4(s, O_p_uxl()+8, 116,101,110,0) +
  w8(s, O_p_uxc(), 2020175477, 1852793695) + w8(s, O_p_uxc()+8, 1952671086, 0);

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
fn parse_caps_step(st:int, k:int, ctx:int, lim:int, mf:int) -> int =
  let b = buf_u64(ctx, 8) in
  let pos = st & 1048575 in
  let cnt = st >> 20 in
  pos >= lim ? st :
  let q = w23_gs_cap_7d383d_find_sub(b, pos, lim, buf_u64(ctx, 0) + O_cap_pfx()) in
  q < 0 ? (lim | (cnt << 20)) :
  let s = buf_u64(ctx, 0) in
  let e = iterate(scan_cap_end_step, 128, q, b, lim) in
  let tl = e - q in
  let tok = buf_u64(ctx, 120) in
  let cw = gcap_cat_n(tok, 0, b + q, tl) in
  let bit = cap_bit_for(s, tok + (cw & 0)) in
  bit < 0 ? (
    let w = emit_c(2, s + O_m_bad_cap()) + emit_c(2, tok) +
            emit_c(2, s + O_m_man_eq()) + emit_c(2, mf) + emit_c(2, s + gcap_O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let m0 = buf_u64(ctx, 80) in
  let csv = buf_u64(ctx, 72) in
  let cl0 = buf_u64(ctx, 88) in
  let cl1 = cl0 > 0 ? cat_ch(csv, cl0, 44) : 0 in
  let cl2 = gcap_cat_n(csv, cl1, tok, tl) in
  let u = buf_set_u64(ctx, 80, m0 | bit) + buf_set_u64(ctx, 88, cl2) in
  (e + 1) | (((cnt + 1) << 20) + (u & 0));

/// Verifies check manifest field (5 args) -> int.
fn check_manifest_field(ctx:int, b:int, blen:int, field_off:int, mf:int) -> int =
  let s = buf_u64(ctx, 0) in
  w23_gs_cap_7d383d_find_sub(b, 0, blen, s + field_off) >= 0 ? 0 :
  let w = emit_c(2, s + O_m_miss_fld()) + emit_c(2, s + field_off) +
          emit_c(2, s + O_m_man_eq()) + emit_c(2, mf) + emit_c(2, s + gcap_O_nl()) in
  sys_exit(1 + (w & 0));

/// Verifies check manifest schema (2 args) -> int.
fn check_manifest_schema(ctx:int, mf:int) -> int =
  let s = buf_u64(ctx, 0) in
  file_exists(mf) == 0 ? (
    let w = emit_c(2, s + O_m_miss_man()) + emit_c(2, mf) + emit_c(2, s + gcap_O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let b = buf_u64(ctx, 8) in
  let blen = w24_fio_read_file(mf, b, 262144) in
  let f1 = check_manifest_field(ctx, b, blen, O_k_name(), mf) in
  let f2 = check_manifest_field(ctx + (f1 & 0), b, blen, O_k_ver(), mf) in
  let f3 = check_manifest_field(ctx + (f2 & 0), b, blen, O_k_entry(), mf) in
  let f4 = check_manifest_field(ctx + (f3 & 0), b, blen, O_k_caps(), mf) in
  let z = buf_set_u64(ctx + (f4 & 0), 80, 0) + buf_set_u64(ctx, 88, 0) in
  let p_caps = w23_gs_cap_7d383d_find_sub(b, 0, blen, s + O_k_caps()) in
  let p_arr = p_caps >= 0 ? find_ch(b, p_caps, blen, 91) : blen in
  let p_end = find_ch(b, p_arr, blen, 93) in
  let st = iterate(parse_caps_step, 128, p_arr + (z & 0), ctx, p_end, mf) in
  let cnt = st >> 20 in
  cnt == 0 ? (
    let w = emit_c(2, s + O_m_empty_caps()) + emit_c(2, mf) + emit_c(2, s + gcap_O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  cnt;

// ---- Hard-deny 8/8 check ----
/// Verifies hd pair check (4 args) -> int.
fn hd_pair_check(ctx:int, mask:int, nr:int, fl:int) -> int =
  let s = buf_u64(ctx, 0) in
  let sc = buf_u64(ctx, 96) in
  cap_token_check(mask, mask, 60, nr, fl) == 0 ? 0 :
  let w = emit_c(2, s + O_m_hd_fail()) + emit_u64(2, mask, sc) +
          emit_c(2, s + O_m_nr_eq()) + emit_u64(2, nr, sc) +
          emit_c(2, s + O_m_fl_eq()) + emit_u64(2, fl, sc) + emit_c(2, s + gcap_O_nl()) in
  sys_exit(1 + (w & 0));

/// Verifies gcap cmd verify (2 args) -> int.
fn gcap_cmd_verify(ctx:int, ac:int) -> int =
  let s = buf_u64(ctx, 0) in
  ac < 3 ? (let w = emit_c(2, s + gcap_O_usage()) in sys_exit(2 + (w & 0))) :
  let mf = cli_argv_ptr(2) in
  let cm = check_manifest_schema(ctx, mf) in
  let mask = buf_u64(ctx + (cm & 0), 80) in
  let h = hd_pair_check(ctx, mask, 59, 0) + hd_pair_check(ctx, mask, 322, 0) +
          hd_pair_check(ctx, mask, 101, 0) + hd_pair_check(ctx, mask, 321, 0) +
          hd_pair_check(ctx, mask, 165, 0) + hd_pair_check(ctx, mask, 246, 0) +
          hd_pair_check(ctx, mask, 425, 0) + hd_pair_check(ctx, mask, 9, 7) in
  let h1 = buf_u64(ctx, 104) in
  let sr = gcap_sha256_file(ctx + (h & 0), mf, h1) in
  let z = w24_fio_wb(h1 + (sr & 0), 12, 0) in
  let sc = buf_u64(ctx, 96) in
  let w = emit_c(1, s + O_m_ver_ok()) + emit_u64(1, mask, sc) +
          emit_c(1, s + O_m_caps_eq()) + emit_c(1, buf_u64(ctx, 72)) +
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
  let s = buf_u64(ctx, 0) in
  let a = cli_argv_ptr(i) in
  gcap_cstreq(a, s + O_f_man()) == 1 ? (
    let v = i + 1 < ac ? cli_argv_ptr(i + 1) : (s + gcap_O_nl() + 1) in
    let u = buf_set_u64(ctx, 128, v) in (i + 2) + (u & 0)
  ) :
  let w = emit_c(2, s + O_m_eff_unk()) + emit_c(2, a) + emit_c(2, s + gcap_O_nl()) in
  sys_exit(2 + (w & 0));

/// Verifies cmd check effect (2 args) -> int.
fn cmd_check_effect(ctx:int, ac:int) -> int =
  let s = buf_u64(ctx, 0) in
  ac < 5 ? (let w = emit_c(2, s + gcap_O_usage()) in sys_exit(2 + (w & 0))) :
  let src = cli_argv_ptr(2) in
  let z = buf_set_u64(ctx, 128, s + gcap_O_nl() + 1) in
  let pa = iterate(parse_eff_step, ac - 3, 3, ctx + (z & 0), ac) in
  let mf = buf_u64(ctx + (pa & 0), 128) in
  file_exists(src) == 0 ? (
    let w = emit_c(2, s + O_m_eff_msrc()) + emit_c(2, src) + emit_c(2, s + gcap_O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let cm = check_manifest_schema(ctx, mf) in
  let granted = buf_u64(ctx + (cm & 0), 80) in
  let b = buf_u64(ctx, 8) in
  let blen = w24_fio_read_file(src, b, 262144) in
  let req = scan_eff_mask(s, b, blen) in
  let omask = req & (granted ^ 255) in
  let sc = buf_u64(ctx, 96) in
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
/// Implements build tok payload (6 args) -> int.
fn build_tok_payload(ctx:int, dst:int, cm:int, sm:int, ttl:int, msha:int) -> int =
  let s = buf_u64(ctx, 0) in
  let sc = buf_u64(ctx, 96) in
  let l1 = gcap_cat_c(dst, 0, s + O_tok_hdr()) in
  let l2 = fmt_u64(dst, l1, cm, sc) in
  let l3 = cat_ch(dst, l2, 124) in
  let l4 = fmt_u64(dst, l3, sm, sc) in
  let l5 = cat_ch(dst, l4, 124) in
  let l6 = fmt_u64(dst, l5, ttl, sc) in
  let l7 = cat_ch(dst, l6, 124) in
  let l8 = gcap_cat_c(dst, l7, msha) in
  cat_ch(dst, l8, 10);

/// Implements build tok tsv (5 args, reads s/sc/msha/tsha from ctx) -> int.
fn build_tok_tsv(ctx:int, dst:int, cm:int, sm:int, ttl:int) -> int =
  let s = buf_u64(ctx, 0) in
  let sc = buf_u64(ctx, 96) in
  let msha = buf_u64(ctx, 104) in
  let tsha = buf_u64(ctx, 112) in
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
  let s = buf_u64(ctx, 0) in
  let a = cli_argv_ptr(i) in
  gcap_cstreq(a, s + O_f_caps()) == 1 ? (let u = buf_set_u64(ctx, 136, i + 1 < ac ? cli_argv_ptr(i + 1) : (s + gcap_O_nl() + 1)) in (i + 2) + (u & 0)) :
  gcap_cstreq(a, s + O_f_ttl()) == 1 ? (let u = buf_set_u64(ctx, 144, i + 1 < ac ? cli_argv_ptr(i + 1) : (s + gcap_O_nl() + 1)) in (i + 2) + (u & 0)) :
  gcap_cstreq(a, s + gcap_O_f_out()) == 1 ? (let u = buf_set_u64(ctx, 152, i + 1 < ac ? cli_argv_ptr(i + 1) : 0) in (i + 2) + (u & 0)) :
  let w = emit_c(2, s + O_m_tok_unk()) + emit_c(2, a) + emit_c(2, s + gcap_O_nl()) in
  sys_exit(2 + (w & 0));

/// Implements cmd mint token (2 args) -> int.
fn cmd_mint_token(ctx:int, ac:int) -> int =
  let s = buf_u64(ctx, 0) in
  ac < 3 ? (let w = emit_c(2, s + gcap_O_usage()) in sys_exit(2 + (w & 0))) :
  let mf = cli_argv_ptr(2) in
  let cm_n = check_manifest_schema(ctx, mf) in
  let scope = buf_u64(ctx + (cm_n & 0), 80) in
  let z = buf_set_u64(ctx, 136, 0) + buf_set_u64(ctx, 144, 0) + buf_set_u64(ctx, 152, 0) in
  let pa = ac > 3 ? iterate(parse_mint_step, ac - 3, 3, ctx + (z & 0), ac) : (z & 0) in
  let pv = pa & 0 in
  let sc = buf_u64(ctx + pv, 96) in
  let caps_s = buf_u64(ctx + pv, 136) in
  let ttl_s = buf_u64(ctx + pv, 144) in
  let out_p = buf_u64(ctx + pv, 152) in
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
  let h1 = buf_u64(ctx, 104) in
  let h2 = buf_u64(ctx, 112) in
  let r1 = gcap_sha256_file(ctx, mf, h1) in
  let pay = sc + 1024 in
  let pl = build_tok_payload(ctx, pay, req_m, scope, ttl_v, h1 + (r1 & 0)) in
  let r2 = gcap_sha256_str(ctx, pay, pl, h2) in
  let tsv = sc + 2048 in
  let tl = build_tok_tsv(ctx + (r2 & 0), tsv, req_m, scope, ttl_v) in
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
  let s = buf_u64(ctx, 0) in
  ac < 4 ? (let w = emit_c(2, s + gcap_O_usage()) in sys_exit(2 + (w & 0))) :
  let tok_p = cli_argv_ptr(2) in
  let nr_s = cli_argv_ptr(3) in
  let fl_s = ac >= 5 ? cli_argv_ptr(4) : 0 in
  file_exists(tok_p) == 0 ? (
    let w = emit_c(2, s + O_m_tc_miss()) + emit_c(2, tok_p) + emit_c(2, s + gcap_O_nl()) in
    sys_exit(1 + (w & 0))
  ) :
  let b = buf_u64(ctx, 8) in
  let blen = w24_fio_read_file(tok_p, b, 65536) in
  let sc = buf_u64(ctx, 96) in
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
  let pl = build_tok_payload(ctx, pay, cm, sm, ttl, ms_s) in
  let h1 = buf_u64(ctx, 104) in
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
  let s = buf_u64(ctx, 0) in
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

/// Executes main (1 arg) -> int.
effect(openat, read, write, close, unlinkat, pipe2, dup2, fork, execve, wait4, getpid, mmap, exit_group)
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
  let u = buf_set_u64(ctx, 0, s) + buf_set_u64(ctx, 8, mem + 16384) +
          buf_set_u64(ctx, 16, mem + 5632) + buf_set_u64(ctx, 24, mem + 5664) +
          buf_set_u64(ctx, 32, mem + 5696) + buf_set_u64(ctx, 40, mem + 5760) +
          buf_set_u64(ctx, 48, mem + 5800) + buf_set_u64(ctx, 56, sha_p) +
          buf_set_u64(ctx, 64, tmp_p) + buf_set_u64(ctx, 72, mem + 6144) +
          buf_set_u64(ctx, 80, 0) + buf_set_u64(ctx, 88, 0) +
          buf_set_u64(ctx, 96, mem + 294912) + buf_set_u64(ctx, 104, mem + 6656) +
          buf_set_u64(ctx, 112, mem + 6912) + buf_set_u64(ctx, 120, mem + 7168) +
          buf_set_u64(ctx, 128, mem + 786432) +
          ((sp2 + tp2) & 0) in
  gcap_dispatch(ctx + (u & 0), cli_argc());
