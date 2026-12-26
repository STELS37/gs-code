// Pure-GS zero-libc Linux ROMFS filesystem header parser & security verifier.
// Subsystem: selfhost-pure-gs/integrations/romfs-hdr-pure-gs/
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..1279]    : input byte buffer (1 byte per i32 word, & 255)
//   s[2000..2031] : parser state / scratch
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1380795987)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, off) & 255;

fn align16(x:int) -> int =
  let m = x & 15 in
  (m == 0) ? x : x + (16 - m);

fn is_printable(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;
fn is_bad_name_char(c:int) -> int =
  (c < 32 || c > 126 || c == 47 || c == 92) ? 1 : 0;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_step, 1280, s, 0);
fn clear_state(s:ints) -> ints = iterate(zero_step, 32, s, 2000);
fn init_region(s:ints) -> ints = clear_state(clear_buf(s));

fn put_be32_hl(s:ints, off:int, hi:int, lo:int) -> ints =
  w(w(w(w(s, off, (hi / 256) & 255), off + 1, hi & 255), off + 2, (lo / 256) & 255), off + 3, lo & 255);

fn put_be32(s:ints, off:int, v:int) -> ints = put_be32_hl(s, off, 0, v);
fn get_be16(s:ints, off:int) -> int = rb(s, off) * 256 + rb(s, off + 1);

// Accumulate one BE32 word at byte offset off into (sum_hi=s[2004], sum_lo=s[2005])
fn add_word_csum(s:ints, off:int) -> ints =
  let whi = get_be16(s, off) in
  let wlo = get_be16(s, off + 2) in
  let slo = r(s, 2005) + wlo in
  let carry = slo / 65536 in
  let nlo = slo & 65535 in
  let nhi = (r(s, 2004) + whi + carry) & 65535 in
  w(w(s, 2004, nhi), 2005, nlo);

fn csum_step(s:ints, idx:int, limit:int) -> ints =
  let off = idx * 4 in
  (off + 4 <= limit) ? add_word_csum(s, off) : s;

fn compute_csum(s:ints, byte_len:int) -> ints =
  let limit = (byte_len > 512) ? 512 : byte_len in
  iterate(csum_step, 128, w(w(s, 2004, 0), 2005, 0), limit);

fn __l_fix_csum(s:ints) -> ints =
  let shi = r(s, 2004) in
  let slo = r(s, 2005) in
  let borrow = (slo == 0) ? 0 : 1 in
  let nlo = (slo == 0) ? 0 : 65536 - slo in
  let nhi = (65536 - ((shi + borrow) & 65535)) & 65535 in
  put_be32_hl(s, 12, nhi, nlo);

fn fix_csum(s:ints, full_size:int) -> ints =
  __l_fix_csum(compute_csum(put_be32(s, 12, 0), full_size));

// Exact BE magic "-rom1fs-" = 45, 114, 111, 109, 49, 102, 115, 45
fn put_magic(s:ints) -> ints =
  w(w(w(w(w(w(w(w(s, 0, 45), 1, 114), 2, 111), 3, 109), 4, 49), 5, 102), 6, 115), 7, 45);

fn check_magic(s:ints) -> int =
  (rb(s, 0) == 45 && rb(s, 1) == 114 && rb(s, 2) == 111 && rb(s, 3) == 109 &&
   rb(s, 4) == 49 && rb(s, 5) == 102 && rb(s, 6) == 115 && rb(s, 7) == 45) ? 1 : 0;

// Scan NUL-terminated string starting at s[2024], max len in s[2025], mode in s[2026]
// (0 = volume name, 1 = filename). Writes s[2018]=nul_rel (-1 if none), s[2019]=bad_char.
fn scan_str_step(s:ints, i:int, unused:int) -> ints =
  let nul = r(s, 2018) in
  let max_len = r(s, 2025) in
  (nul >= 0 || i >= max_len) ? s :
  let base = r(s, 2024) in
  let c = rb(s, base + i) in
  (c == 0) ? w(s, 2018, i) :
  let mode = r(s, 2026) in
  let bad = (mode == 0) ? ((is_printable(c) == 1) ? 0 : 1) : is_bad_name_char(c) in
  (bad == 1) ? w(s, 2019, 1) : s;

// Check padding bytes from start + nul + 1 to start + end_rel are all 0x00
fn check_pad_step(s:ints, i:int, end_rel:int) -> ints =
  let base = r(s, 2024) in
  let nul = r(s, 2018) in
  let pos = nul + 1 + i in
  (pos < end_rel && rb(s, base + pos) != 0) ? w(s, 2017, 0) : s;

fn __l_vol_pad_done(s:ints, nul:int, end_rel:int) -> ints =
  (r(s, 2017) == 0) ? w(s, 2008, 9) :
  w(w(w(s, 2002, nul), 2003, 16 + end_rel), 2007, 16 + end_rel);

fn __l_vol_check_pad(s:ints) -> ints =
  let nul = r(s, 2018) in
  let bad = r(s, 2019) in
  let full_size = r(s, 2001) in
  (nul < 0) ? w(s, 2008, 8) :
  ((nul == 0) ? w(s, 2008, 6) :
  ((bad == 1) ? w(s, 2008, 7) :
  let end_rel = align16(nul + 1) in
  (16 + end_rel > full_size) ? w(s, 2008, 8) :
  __l_vol_pad_done(iterate(check_pad_step, 16, w(s, 2017, 1), end_rel), nul, end_rel)));

fn __l_parse_volname(s:ints) -> ints =
  let full_size = r(s, 2001) in
  let rem = full_size - 16 in
  let max_scan = (rem > 128) ? 128 : rem in
  let s1 = w(w(w(w(w(s, 2024, 16), 2025, max_scan), 2026, 0), 2018, -1), 2019, 0) in
  __l_vol_check_pad(iterate(scan_str_step, 128, s1, 0));

fn __l_check_csum(s:ints) -> ints =
  let full_size = r(s, 2001) in
  let s1 = compute_csum(s, full_size) in
  (r(s1, 2004) != 0 || r(s1, 2005) != 0) ? w(s1, 2008, 5) : __l_parse_volname(s1);

fn parse_superblock(s:ints, buf_len:int) -> ints =
  let s1 = w(clear_state(s), 2000, buf_len) in
  (buf_len < 32) ? w(s1, 2008, 2) :
  ((check_magic(s1) == 0) ? w(s1, 2008, 1) :
  let fhi = get_be16(s1, 8) in
  let flo = get_be16(s1, 10) in
  (fhi != 0 || flo > buf_len) ? w(s1, 2008, 3) :
  ((flo < 32) ? w(s1, 2008, 2) :
  (((flo & 15) != 0) ? w(s1, 2008, 4) :
  __l_check_csum(w(s1, 2001, flo)))));

fn __l_fh_commit(s:ints, off:int, end_rel:int, nul:int) -> ints =
  let full_size = r(s, 2001) in
  let next_off = r(s, 2015) in
  let fsize = r(s, 2014) in
  let data_end = off + 16 + end_rel + fsize in
  (r(s, 2017) == 0) ? w(s, 2008, 21) :
  ((data_end > full_size) ? w(s, 2008, 15) :
  ((next_off != 0 && data_end > next_off) ? w(s, 2008, 16) :
  let c2006 = r(s, 2006) in
  let c2012 = r(s, 2012) in
  let s1 = w(w(w(s, 2006, c2006 + 1), 2012, c2012 + fsize), 2013, nul) in
  (next_off == 0) ? w(s1, 2011, 1) : w(s1, 2007, next_off)));

fn __l_fh_finish_entry(s:ints) -> ints =
  let off = r(s, 2007) in
  let full_size = r(s, 2001) in
  let nul = r(s, 2018) in
  let bad = r(s, 2019) in
  (nul < 0) ? w(s, 2008, 20) :
  ((nul == 0) ? w(s, 2008, 17) :
  ((bad == 1) ? w(s, 2008, 18) :
  ((nul == 2 && rb(s, off + 16) == 46 && rb(s, off + 17) == 46) ? w(s, 2008, 19) :
  let end_rel = align16(nul + 1) in
  (off + 16 + end_rel > full_size) ? w(s, 2008, 20) :
  __l_fh_commit(iterate(check_pad_step, 16, w(s, 2017, 1), end_rel), off, end_rel, nul))));

fn __l_fh_scan_name(s:ints) -> ints =
  let off = r(s, 2007) in
  let full_size = r(s, 2001) in
  let rem = full_size - (off + 16) in
  let max_scan = (rem > 64) ? 64 : rem in
  let s1 = w(w(w(w(w(s, 2024, off + 16), 2025, max_scan), 2026, 1), 2018, -1), 2019, 0) in
  __l_fh_finish_entry(iterate(scan_str_step, 64, s1, 0));

fn walk_one_fh(s:ints) -> ints =
  let off = r(s, 2007) in
  let full_size = r(s, 2001) in
  (off == full_size && r(s, 2006) == 0) ? w(s, 2011, 1) :
  ((off + 16 > full_size) ? w(s, 2008, 10) :
  let nhi = get_be16(s, off) in
  let nlo = get_be16(s, off + 2) in
  (nhi != 0) ? w(s, 2008, 11) :
  let next_off = nlo - (nlo & 15) in
  let ftype = nlo & 7 in
  let exec_bit = (nlo / 8) & 1 in
  (next_off != 0 && next_off <= off) ? w(s, 2008, 12) :
  ((next_off != 0 && next_off + 16 > full_size) ? w(s, 2008, 13) :
  let sphi = get_be16(s, off + 4) in
  let splo = get_be16(s, off + 6) in
  let szhi = get_be16(s, off + 8) in
  let szlo = get_be16(s, off + 10) in
  let spec_bad = ((ftype == 1 || ftype == 0) &&
    (sphi != 0 || splo >= full_size || (splo != 0 && (splo & 15) != 0))) ? 1 : 0 in
  (spec_bad == 1) ? w(s, 2008, 14) :
  ((szhi != 0) ? w(s, 2008, 15) :
  let old_exec = r(s, 2009) in
  __l_fh_scan_name(w(w(w(w(w(w(s, 2015, next_off), 2016, splo), 2014, szlo), 2010, ftype), 2022, exec_bit), 2009, old_exec + exec_bit)))));

fn walk_step(s:ints, i:int, unused:int) -> ints =
  (r(s, 2008) != 0 || r(s, 2011) != 0) ? s :
  ((i >= 32) ? w(s, 2008, 22) : walk_one_fh(s));

fn __l_walk_chain(s:ints) -> ints =
  (r(s, 2008) != 0) ? s : iterate(walk_step, 33, s, 0);

fn parse_romfs(s:ints, buf_len:int) -> ints =
  __l_walk_chain(parse_superblock(s, buf_len));

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------

fn build_sb_vol(s:ints, full_size:int) -> ints =
  w(w(w(put_be32(put_magic(init_region(s)), 8, full_size), 16, 118), 17, 111), 18, 108);

fn put_fh1(s:ints, off:int, next_raw:int, spec:int, sz:int, ch:int) -> ints =
  w(put_be32(put_be32(put_be32(put_be32(s, off, next_raw), off + 4, spec), off + 8, sz), off + 12, 0), off + 16, ch);

fn fix_single_file(s:ints) -> ints =
  fix_csum(w(put_fh1(build_sb_vol(s, 80), 32, 2, 0, 10, 102), 64, 65), 80);

fn fix_multi_entry(s:ints) -> ints =
  fix_csum(
    put_fh1(
      put_fh1(
        put_fh1(build_sb_vol(s, 160), 32, 64 + 8 + 1, 64, 0, 100),
        64, 112 + 8 + 2, 0, 12, 114),
      112, 3, 0, 4, 108),
    160);

fn put_a_step(s:ints, i:int, unused:int) -> ints = w(s, 16 + i, 97);

fn fix_long_vol16(s:ints) -> ints =
  fix_csum(iterate(put_a_step, 16, put_be32(put_magic(init_region(s)), 8, 48), 0), 48);

fn fix_vol15(s:ints) -> ints =
  fix_csum(iterate(put_a_step, 15, put_be32(put_magic(init_region(s)), 8, 32), 0), 32);

fn chain_n_step(s:ints, i:int, n:int) -> ints =
  let off = 32 + i * 32 in
  let next_raw = (i + 1 < n) ? (off + 34) : 2 in
  (i >= n) ? s : put_fh1(s, off, next_raw, 0, 0, 97);

fn fix_chain_n(s:ints, n:int) -> ints =
  let full_size = 32 + n * 32 in
  fix_csum(iterate(chain_n_step, 33, build_sb_vol(s, full_size), n), full_size);

// ---------------------------------------------------------------------------
// Checks 1..42 -> s[7944..7985]
// ---------------------------------------------------------------------------

fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + (idx - 1), ok);
fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;

fn __l_c1_8(s:ints) -> ints =
  rec(rec(rec(rec(rec(rec(rec(rec(s,
    1, eq(r(s, 2008), 0)),
    2, eq(r(s, 2001), 80)),
    3, eq(r(s, 2002), 3)),
    4, eq(r(s, 2003), 32)),
    5, eq(r(s, 2006), 1)),
    6, eq(r(s, 2010), 2)),
    7, eq(r(s, 2014), 10)),
    8, eq(r(s, 2012), 10));
fn run_c1_8(s:ints) -> ints = __l_c1_8(parse_romfs(fix_single_file(s), 80));

fn __l_c9_12(s:ints) -> ints =
  rec(rec(rec(rec(s,
    9, eq(r(s, 2008), 0)),
    10, eq(r(s, 2006), 3)),
    11, eq(r(s, 2009), 2)),
    12, eq(r(s, 2012), 16));
fn run_c9_12(s:ints) -> ints = __l_c9_12(parse_romfs(fix_multi_entry(s), 160));

fn __l_c13(s:ints) -> ints = rec(s, 13, (r(s, 2008) == 0 && r(s, 2003) == 48) ? 1 : 0);
fn run_c13(s:ints) -> ints = __l_c13(parse_romfs(fix_long_vol16(s), 48));

fn __l_c14(s:ints) -> ints = rec(s, 14, (r(s, 2008) == 0 && r(s, 2003) == 32 && r(s, 2002) == 15) ? 1 : 0);
fn run_c14(s:ints) -> ints = __l_c14(parse_romfs(fix_vol15(s), 32));

fn __l_c15(s:ints) -> ints = rec(s, 15, eq(r(s, 2008), 0));
fn run_c15(s:ints) -> ints = __l_c15(parse_romfs(fix_csum(build_sb_vol(s, 32), 32), 32));

fn __l_c16(s:ints) -> ints = rec(s, 16, eq(r(s, 2006), 0));
fn run_c16(s:ints) -> ints = __l_c16(parse_romfs(fix_csum(build_sb_vol(s, 32), 32), 32));

fn __l_c17(s:ints) -> ints = rec(s, 17, eq(r(s, 2008), 1));
fn run_c17(s:ints) -> ints = __l_c17(parse_romfs(w(fix_single_file(s), 0, 88), 80));

fn __l_c18(s:ints) -> ints = rec(s, 18, eq(r(s, 2008), 1));
fn run_c18(s:ints) -> ints = __l_c18(parse_romfs(w(fix_single_file(s), 7, 88), 80));

fn __l_c19(s:ints) -> ints = rec(s, 19, eq(r(s, 2008), 1));
fn run_c19(s:ints) -> ints = __l_c19(parse_romfs(w(fix_single_file(s), 4, 50), 80));

fn __l_c20(s:ints) -> ints = rec(s, 20, eq(r(s, 2008), 2));
fn run_c20(s:ints) -> ints = __l_c20(parse_romfs(fix_single_file(s), 24));

fn __l_c21(s:ints) -> ints = rec(s, 21, eq(r(s, 2008), 3));
fn run_c21(s:ints) -> ints = __l_c21(parse_romfs(fix_single_file(s), 64));

fn __l_c22(s:ints) -> ints = rec(s, 22, eq(r(s, 2008), 4));
fn run_c22(s:ints) -> ints = __l_c22(parse_romfs(fix_csum(build_sb_vol(s, 40), 40), 40));

fn __l_c23(s:ints) -> ints = rec(s, 23, eq(r(s, 2008), 2));
fn run_c23(s:ints) -> ints = __l_c23(parse_romfs(fix_csum(build_sb_vol(s, 16), 16), 32));

fn __l_c24_corrupt(s:ints) -> ints =
  let b15 = rb(s, 15) in
  w(s, 15, (b15 + 1) & 255);
fn __l_c24(s:ints) -> ints = rec(s, 24, eq(r(s, 2008), 5));
fn run_c24(s:ints) -> ints = __l_c24(parse_romfs(__l_c24_corrupt(fix_single_file(s)), 80));

fn __l_c25(s:ints) -> ints = rec(s, 25, eq(r(s, 2008), 6));
fn run_c25(s:ints) -> ints = __l_c25(parse_romfs(fix_csum(w(build_sb_vol(s, 32), 16, 0), 32), 32));

fn __l_c26(s:ints) -> ints = rec(s, 26, eq(r(s, 2008), 7));
fn run_c26(s:ints) -> ints = __l_c26(parse_romfs(fix_csum(w(build_sb_vol(s, 32), 17, 7), 32), 32));

fn __l_c27_build(s:ints) -> ints =
  fix_csum(iterate(put_a_step, 16, put_be32(put_magic(init_region(s)), 8, 32), 0), 32);
fn __l_c27(s:ints) -> ints = rec(s, 27, eq(r(s, 2008), 8));
fn run_c27(s:ints) -> ints = __l_c27(parse_romfs(__l_c27_build(s), 32));

fn __l_c28(s:ints) -> ints = rec(s, 28, eq(r(s, 2008), 9));
fn run_c28(s:ints) -> ints = __l_c28(parse_romfs(fix_csum(w(build_sb_vol(s, 32), 25, 1), 32), 32));

fn __l_c29(s:ints) -> ints = rec(s, 29, eq(r(s, 2008), 12));
fn run_c29(s:ints) -> ints = __l_c29(parse_romfs(fix_csum(put_fh1(build_sb_vol(s, 80), 32, 32 + 2, 0, 0, 102), 80), 80));

fn __l_c30(s:ints) -> ints = rec(s, 30, eq(r(s, 2008), 12));
fn run_c30(s:ints) -> ints = __l_c30(parse_romfs(fix_csum(put_fh1(put_fh1(build_sb_vol(s, 96), 32, 64 + 2, 0, 0, 102), 64, 32 + 2, 0, 0, 103), 96), 96));

fn __l_c31(s:ints) -> ints = rec(s, 31, eq(r(s, 2008), 13));
fn run_c31(s:ints) -> ints = __l_c31(parse_romfs(fix_csum(put_fh1(build_sb_vol(s, 80), 32, 80 + 2, 0, 0, 102), 80), 80));

fn __l_c32(s:ints) -> ints = rec(s, 32, eq(r(s, 2008), 11));
fn run_c32(s:ints) -> ints = __l_c32(parse_romfs(fix_csum(put_be32_hl(put_fh1(build_sb_vol(s, 80), 32, 2, 0, 0, 102), 32, 32768, 2), 80), 80));

fn __l_c33(s:ints) -> ints = rec(s, 33, eq(r(s, 2008), 14));
fn run_c33(s:ints) -> ints = __l_c33(parse_romfs(fix_csum(put_fh1(build_sb_vol(s, 80), 32, 1, 96, 0, 100), 80), 80));

fn __l_c34(s:ints) -> ints = rec(s, 34, eq(r(s, 2008), 15));
fn run_c34(s:ints) -> ints = __l_c34(parse_romfs(fix_csum(put_fh1(build_sb_vol(s, 80), 32, 2, 0, 20, 102), 80), 80));

fn __l_c35(s:ints) -> ints = rec(s, 35, eq(r(s, 2008), 16));
fn run_c35(s:ints) -> ints = __l_c35(parse_romfs(fix_csum(put_fh1(put_fh1(build_sb_vol(s, 112), 32, 64 + 2, 0, 8, 102), 64, 2, 0, 0, 103), 112), 112));

fn __l_c36(s:ints) -> ints = rec(s, 36, eq(r(s, 2008), 19));
fn run_c36(s:ints) -> ints = __l_c36(parse_romfs(fix_csum(w(put_fh1(build_sb_vol(s, 80), 32, 2, 0, 0, 46), 49, 46), 80), 80));

fn __l_c37(s:ints) -> ints = rec(s, 37, eq(r(s, 2008), 18));
fn run_c37(s:ints) -> ints = __l_c37(parse_romfs(fix_csum(put_fh1(build_sb_vol(s, 80), 32, 2, 0, 0, 47), 80), 80));

fn __l_c38(s:ints) -> ints = rec(s, 38, eq(r(s, 2008), 18));
fn run_c38(s:ints) -> ints = __l_c38(parse_romfs(fix_csum(put_fh1(build_sb_vol(s, 80), 32, 2, 0, 0, 92), 80), 80));

fn __l_c39(s:ints) -> ints = rec(s, 39, eq(r(s, 2008), 18));
fn run_c39(s:ints) -> ints = __l_c39(parse_romfs(fix_csum(put_fh1(build_sb_vol(s, 80), 32, 2, 0, 0, 1), 80), 80));

fn __l_c40(s:ints) -> ints = rec(s, 40, eq(r(s, 2008), 21));
fn run_c40(s:ints) -> ints = __l_c40(parse_romfs(fix_csum(w(put_fh1(build_sb_vol(s, 80), 32, 2, 0, 0, 102), 52, 1), 80), 80));

fn __l_c41(s:ints) -> ints = rec(s, 41, eq(r(s, 2008), 22));
fn run_c41(s:ints) -> ints = __l_c41(parse_romfs(fix_chain_n(s, 33), 32 + 33 * 32));

fn __l_c42(s:ints) -> ints = rec(s, 42, (r(s, 2008) == 0 && r(s, 2006) == 32) ? 1 : 0);
fn run_c42(s:ints) -> ints = __l_c42(parse_romfs(fix_chain_n(s, 32), 32 + 32 * 32));

fn sum_checks_step(s:ints, i:int, unused:int) -> ints =
  let ok = r(s, 7944 + i) in
  let cur = r(s, 2029) in
  (ok == 1) ? w(s, 2029, cur + 1) : w(s, 2030, i + 1);

fn __l_emit_summary(s:ints) -> ints =
  let passed = r(s, 2029) in
  let last_fail = r(s, 2030) in
  let overall = (passed == 42) ? 1 : 0 in
  w(w(w(w(w(w(w(w(s,
    7936, overall),
    7937, passed),
    7938, 42),
    7939, last_fail),
    7940, overall),
    7941, overall),
    7942, 1),
    7943, 1380795987);

fn write_summary(s:ints) -> ints =
  __l_emit_summary(iterate(sum_checks_step, 42, w(w(s, 2029, 0), 2030, 0), 0));

fn run_p1(s:ints) -> ints =
  run_c18(run_c17(run_c16(run_c15(run_c14(run_c13(run_c9_12(run_c1_8(s))))))));
fn run_p2(s:ints) -> ints =
  run_c26(run_c25(run_c24(run_c23(run_c22(run_c21(run_c20(run_c19(s))))))));
fn run_p3(s:ints) -> ints =
  run_c34(run_c33(run_c32(run_c31(run_c30(run_c29(run_c28(run_c27(s))))))));
fn run_p4(s:ints) -> ints =
  run_c42(run_c41(run_c40(run_c39(run_c38(run_c37(run_c36(run_c35(s))))))));

fn main(s:ints) -> ints =
  write_summary(run_p4(run_p3(run_p2(run_p1(s)))));
