// Standalone Pure-GS Zero-Libc Sony DSD Stream File (DSF) Security Guard Gate
//
// Standards:
//   - Sony DSF 1.0 specification (all integers Little-Endian):
//     * "DSD " chunk (28 B, LE64 chunk_size==28, LE64 total_file_size==buf_len,
//       LE64 metadata_offset==0 or >=92 && <total_file_size)
//     * "fmt " chunk (52 B at offset 28, LE64 chunk_size==52, version==1, format_id==0,
//       channel_type 1..7, channel_num 1..6, sampling_freq DSD64/128/256/512,
//       bits_per_sample 1/8, block_size_per_channel==4096, reserved==0)
//     * "data" chunk (at offset 80, LE64 chunk_size>=12, exact bounds & block alignment)
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not use reserved keyword `record`.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = framing_passed (21)
//   s[16005] = fmt_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1146308145 = 0x44534631 "DSF1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser error codes in s[2]:
//   0  = OK
//   1  = SHORT_BUFFER
//   2  = BAD_DSD_MAGIC
//   3  = BAD_DSD_CHUNK_SIZE
//   4  = BAD_TOTAL_FILE_SIZE
//   5  = BAD_METADATA_OFFSET
//   6  = BAD_FMT_MAGIC
//   7  = BAD_FMT_CHUNK_SIZE
//   8  = BAD_DATA_MAGIC
//   9  = BAD_DATA_CHUNK_SIZE
//   10 = TRAILING_GARBAGE_OR_META_GAP
//   11 = BAD_FORMAT_VERSION
//   12 = BAD_FORMAT_ID
//   13 = BAD_CHANNEL_TYPE
//   14 = BAD_CHANNEL_NUM
//   15 = BAD_SAMPLING_FREQ
//   16 = BAD_BITS_PER_SAMPLE
//   17 = BAD_SAMPLE_COUNT
//   18 = BAD_BLOCK_SIZE
//   19 = BAD_RESERVED
//   20 = DATA_BLOCK_UNALIGNED

// ---- Core linear buffer helpers (base 100) ----

fn pget(s:ints, off:int) -> int =
  ints_get(s, 100 + off, 0);

fn pset(s:ints, off:int, v:int) -> ints =
  ints_set(s, 100 + off, v);

fn clr_buf_step(s:ints, i:int) -> ints =
  ints_set(s, 100 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_buf_step, 128, s);

fn set_res(s:ints, err:int) -> ints =
  ints_set(s, 2, err);

fn u32le_safe(s:ints, off:int) -> int =
  pget(s, off + 3) >= 128 ? -1 :
  pget(s, off) + pget(s, off + 1) * 256 + pget(s, off + 2) * 65536 + pget(s, off + 3) * 16777216;

fn is_zero4(s:ints, off:int) -> int =
  (pget(s, off) == 0 && pget(s, off + 1) == 0 && pget(s, off + 2) == 0 && pget(s, off + 3) == 0) ? 1 : 0;

fn match4(s:ints, off:int, a:int, b:int, c:int, d:int) -> int =
  (pget(s, off) == a && pget(s, off + 1) == b && pget(s, off + 2) == c && pget(s, off + 3) == d) ? 1 : 0;

fn valid_dsd_freq(freq:int) -> int =
  (freq == 2822400 || freq == 5644800 || freq == 11289600 || freq == 22579200) ? 1 : 0;

// ---- Parser stages (flat, single-use linear s:ints) ----

fn parse_data_align(s:ints, ch_num:int, dsize:int) -> ints =
  let payload = dsize - 12 in
  let block_grp = ch_num * 4096 in
  payload % block_grp != 0 ? set_res(s, 20) : set_res(s, 0);

fn parse_fmt_tail(s:ints, ch_num:int, dsize:int) -> ints =
  let bits = u32le_safe(s, 60) in
  let sc_hi = is_zero4(s, 68) in
  let sc_lo = u32le_safe(s, 64) in
  let blk = u32le_safe(s, 72) in
  let rsv = u32le_safe(s, 76) in
  bits != 1 && bits != 8 ? set_res(s, 16) :
  (sc_hi == 0 || sc_lo < 0 || sc_lo > 1048576 ? set_res(s, 17) :
   (blk != 4096 ? set_res(s, 18) :
    (rsv != 0 ? set_res(s, 19) :
     parse_data_align(s, ch_num, dsize))));

fn parse_fmt_fields(s:ints, dsize:int) -> ints =
  let ver = u32le_safe(s, 40) in
  let fid = u32le_safe(s, 44) in
  let ctype = u32le_safe(s, 48) in
  let cnum = u32le_safe(s, 52) in
  let freq = u32le_safe(s, 56) in
  ver != 1 ? set_res(s, 11) :
  (fid != 0 ? set_res(s, 12) :
   (ctype < 1 || ctype > 7 ? set_res(s, 13) :
    (cnum < 1 || cnum > 6 ? set_res(s, 14) :
     (valid_dsd_freq(freq) == 0 ? set_res(s, 15) :
      parse_fmt_tail(s, cnum, dsize)))));

fn parse_data_bounds(s:ints, total:int, meta:int) -> ints =
  let dsize = u32le_safe(s, 84) in
  is_zero4(s, 88) == 0 || dsize < 12 || 80 + dsize > total ? set_res(s, 9) :
  (meta == 0 && 80 + dsize != total ? set_res(s, 10) :
   (meta > 0 && 80 + dsize != meta ? set_res(s, 10) :
    parse_fmt_fields(s, dsize)));

fn parse_data_chunk(s:ints, total:int, meta:int) -> ints =
  match4(s, 80, 100, 97, 116, 97) == 0 ? set_res(s, 8) :
  parse_data_bounds(s, total, meta);

fn parse_fmt_chunk(s:ints, total:int, meta:int) -> ints =
  match4(s, 28, 102, 109, 116, 32) == 0 ? set_res(s, 6) :
  (is_zero4(s, 36) == 0 || u32le_safe(s, 32) != 52 ? set_res(s, 7) :
   parse_data_chunk(s, total, meta));

fn parse_dsd_meta(s:ints, total:int) -> ints =
  let meta = u32le_safe(s, 20) in
  is_zero4(s, 24) == 0 || meta < 0 || (meta != 0 && (meta < 92 || meta >= total)) ? set_res(s, 5) :
  parse_fmt_chunk(s, total, meta);

fn parse_dsd_total(s:ints, buf_len:int) -> ints =
  let total = u32le_safe(s, 12) in
  is_zero4(s, 16) == 0 || total < 0 || total != buf_len ? set_res(s, 4) :
  parse_dsd_meta(s, total);

fn parse_dsf(s:ints, buf_len:int) -> ints =
  buf_len < 92 ? set_res(s, 1) :
  (match4(s, 0, 68, 83, 68, 32) == 0 ? set_res(s, 2) :
   (is_zero4(s, 8) == 0 || u32le_safe(s, 4) != 28 ? set_res(s, 3) :
    parse_dsd_total(s, buf_len)));

// ---- Test buffer builders ----

fn w4(s:ints, off:int, a:int, b:int, c:int, d:int) -> ints =
  pset(pset(pset(pset(s, off, a), off + 1, b), off + 2, c), off + 3, d);

fn w32le(s:ints, off:int, v:int) -> ints =
  pset(pset(pset(pset(s, off, v % 256), off + 1, (v / 256) % 256), off + 2, (v / 65536) % 256), off + 3, (v / 16777216) % 256);

fn w64le(s:ints, off:int, lo:int, hi:int) -> ints =
  w32le(w32le(s, off, lo), off + 4, hi);

fn build_dsf_hdr(s:ints, total:int, meta:int) -> ints =
  let s1 = w4(s, 0, 68, 83, 68, 32) in
  let s2 = w64le(s1, 4, 28, 0) in
  let s3 = w64le(s2, 12, total, 0) in
  w64le(s3, 20, meta, 0);

fn build_fmt(s:ints, ctype:int, cnum:int, freq:int, bits:int, sc_lo:int, blk:int, rsv:int) -> ints =
  let s1 = w4(s, 28, 102, 109, 116, 32) in
  let s2 = w64le(s1, 32, 52, 0) in
  let s3 = w32le(s2, 40, 1) in
  let s4 = w32le(s3, 44, 0) in
  let s5 = w32le(s4, 48, ctype) in
  let s6 = w32le(s5, 52, cnum) in
  let s7 = w32le(s6, 56, freq) in
  let s8 = w32le(s7, 60, bits) in
  let s9 = w64le(s8, 64, sc_lo, 0) in
  let s10 = w32le(s9, 72, blk) in
  w32le(s10, 76, rsv);

fn build_data_hdr(s:ints, dsize:int) -> ints =
  let s1 = w4(s, 80, 100, 97, 116, 97) in
  w64le(s1, 84, dsize, 0);

// Standard valid mono DSD64 DSF: data_chunk_size = 12 + 4096 = 4108, total = 80 + 4108 = 4188
fn build_std_dsf(s:ints) -> ints =
  let s1 = build_dsf_hdr(clear_buf(s), 4188, 0) in
  let s2 = build_fmt(s1, 1, 1, 2822400, 1, 32768, 4096, 0) in
  build_data_hdr(s2, 4108);

// ---- Single-use linear result recorder (no reserved `record` keyword) ----

fn rec_set_fail(s:ints, idx:int, ok:int) -> ints =
  let prev_fail = ints_get(s, 16003, 0) in
  ints_set(s, 16003, (ok == 0 && prev_fail == 0) ? idx + 1 : prev_fail);

fn rec_after_flag(s:ints, idx:int, ok:int) -> ints =
  let prev_pass = ints_get(s, 16001, 0) in
  rec_set_fail(ints_set(s, 16001, prev_pass + ok), idx, ok);

fn rec_chk(s:ints, idx:int, expect_err:int) -> ints =
  let ok = ints_get(s, 2, 99) == expect_err ? 1 : 0 in
  rec_after_flag(ints_set(s, 4096 + idx, ok), idx, ok);

// ---- Group A: DSD / fmt / data Framing & Bounds (checks 1..21) ----

fn t01(s:ints) -> ints =
  // Valid mono DSD64 (4188 B, 1 block)
  rec_chk(parse_dsf(build_std_dsf(s), 4188), 0, 0);

fn t02(s:ints) -> ints =
  // Valid stereo DSD64 (data = 12 + 8192 = 8204, total = 8284)
  let s1 = build_dsf_hdr(clear_buf(s), 8284, 0) in
  let s2 = build_fmt(s1, 2, 2, 2822400, 1, 32768, 4096, 0) in
  let s3 = build_data_hdr(s2, 8204) in
  rec_chk(parse_dsf(s3, 8284), 1, 0);

fn t03(s:ints) -> ints =
  // Valid mono DSD64 with ID3v2 metadata at offset 4188 (total = 4200)
  let s1 = build_dsf_hdr(clear_buf(s), 4200, 4188) in
  let s2 = build_fmt(s1, 1, 1, 2822400, 1, 32768, 4096, 0) in
  let s3 = build_data_hdr(s2, 4108) in
  rec_chk(parse_dsf(s3, 4200), 2, 0);

fn t04(s:ints) -> ints =
  // Valid empty audio (data_chunk_size == 12, total == 92)
  let s1 = build_dsf_hdr(clear_buf(s), 92, 0) in
  let s2 = build_fmt(s1, 1, 1, 2822400, 1, 0, 4096, 0) in
  let s3 = build_data_hdr(s2, 12) in
  rec_chk(parse_dsf(s3, 92), 3, 0);

fn t05(s:ints) -> ints =
  // Valid 6ch (5.1) DSD64 (data = 12 + 24576 = 24588, total = 24668)
  let s1 = build_dsf_hdr(clear_buf(s), 24668, 0) in
  let s2 = build_fmt(s1, 7, 6, 2822400, 1, 32768, 4096, 0) in
  let s3 = build_data_hdr(s2, 24588) in
  rec_chk(parse_dsf(s3, 24668), 4, 0);

fn t06(s:ints) -> ints =
  // Reject short buffer (< 92)
  rec_chk(parse_dsf(clear_buf(s), 91), 5, 1);

fn t07(s:ints) -> ints =
  // Reject bad "DSD " magic
  let s1 = w4(build_std_dsf(s), 0, 82, 73, 70, 70) in
  rec_chk(parse_dsf(s1, 4188), 6, 2);

fn t08(s:ints) -> ints =
  // Reject DSD chunk_size != 28 (24)
  let s1 = w64le(build_std_dsf(s), 4, 24, 0) in
  rec_chk(parse_dsf(s1, 4188), 7, 3);

fn t09(s:ints) -> ints =
  // Reject DSD chunk_size nonzero high32
  let s1 = w64le(build_std_dsf(s), 4, 28, 1) in
  rec_chk(parse_dsf(s1, 4188), 8, 3);

fn t10(s:ints) -> ints =
  // Reject total_file_size nonzero high32
  let s1 = w64le(build_std_dsf(s), 12, 4188, 1) in
  rec_chk(parse_dsf(s1, 4188), 9, 4);

fn t11(s:ints) -> ints =
  // Reject total_file_size != buf_len (trailing garbage)
  rec_chk(parse_dsf(build_std_dsf(s), 4192), 10, 4);

fn t12(s:ints) -> ints =
  // Reject total_file_size != buf_len (truncated)
  rec_chk(parse_dsf(build_std_dsf(s), 4184), 11, 4);

fn t13(s:ints) -> ints =
  // Reject total_file_size high bit set (signed i32 overflow)
  let s1 = pset(build_std_dsf(s), 15, 128) in
  rec_chk(parse_dsf(s1, 4188), 12, 4);

fn t14(s:ints) -> ints =
  // Reject metadata_offset nonzero high32
  let s1 = w64le(build_std_dsf(s), 20, 4188, 1) in
  rec_chk(parse_dsf(s1, 4188), 13, 5);

fn t15(s:ints) -> ints =
  // Reject metadata_offset < 92 (points inside header)
  let s1 = w64le(build_std_dsf(s), 20, 64, 0) in
  rec_chk(parse_dsf(s1, 4188), 14, 5);

fn t16(s:ints) -> ints =
  // Reject metadata_offset >= total_file_size
  let s1 = w64le(build_std_dsf(s), 20, 4188, 0) in
  rec_chk(parse_dsf(s1, 4188), 15, 5);

fn t17(s:ints) -> ints =
  // Reject bad "fmt " magic
  let s1 = w4(build_std_dsf(s), 28, 70, 77, 84, 32) in
  rec_chk(parse_dsf(s1, 4188), 16, 6);

fn t18(s:ints) -> ints =
  // Reject fmt chunk_size != 52 (48)
  let s1 = w64le(build_std_dsf(s), 32, 48, 0) in
  rec_chk(parse_dsf(s1, 4188), 17, 7);

fn t19(s:ints) -> ints =
  // Reject fmt chunk_size nonzero high32
  let s1 = w64le(build_std_dsf(s), 32, 52, 1) in
  rec_chk(parse_dsf(s1, 4188), 18, 7);

fn t20(s:ints) -> ints =
  // Reject bad "data" magic
  let s1 = w4(build_std_dsf(s), 80, 68, 65, 84, 65) in
  rec_chk(parse_dsf(s1, 4188), 19, 8);

fn t21(s:ints) -> ints =
  // Reject data chunk_size < 12 (8)
  let s1 = w64le(build_std_dsf(s), 84, 8, 0) in
  rec_chk(parse_dsf(s1, 4188), 20, 9);

// ---- Group B: fmt Semantic & Security Guards (checks 22..42) ----

fn t22(s:ints) -> ints =
  // Reject data chunk_size nonzero high32
  let s1 = w64le(build_std_dsf(s), 84, 4108, 1) in
  rec_chk(parse_dsf(s1, 4188), 21, 9);

fn t23(s:ints) -> ints =
  // Reject data chunk overflowing total_file_size
  let s1 = w64le(build_std_dsf(s), 84, 4200, 0) in
  rec_chk(parse_dsf(s1, 4188), 22, 9);

fn t24(s:ints) -> ints =
  // Reject trailing garbage after data chunk (meta==0 && 80+dsize < total)
  let s1 = build_dsf_hdr(clear_buf(s), 4200, 0) in
  let s2 = build_fmt(s1, 1, 1, 2822400, 1, 32768, 4096, 0) in
  let s3 = build_data_hdr(s2, 4108) in
  rec_chk(parse_dsf(s3, 4200), 23, 10);

fn t25(s:ints) -> ints =
  // Reject gap between data end and metadata_offset
  let s1 = build_dsf_hdr(clear_buf(s), 4200, 4192) in
  let s2 = build_fmt(s1, 1, 1, 2822400, 1, 32768, 4096, 0) in
  let s3 = build_data_hdr(s2, 4108) in
  rec_chk(parse_dsf(s3, 4200), 24, 10);

fn t26(s:ints) -> ints =
  // Valid DSD128 (5644800 Hz)
  let s1 = w32le(build_std_dsf(s), 56, 5644800) in
  rec_chk(parse_dsf(s1, 4188), 25, 0);

fn t27(s:ints) -> ints =
  // Valid DSD256 (11289600 Hz)
  let s1 = w32le(build_std_dsf(s), 56, 11289600) in
  rec_chk(parse_dsf(s1, 4188), 26, 0);

fn t28(s:ints) -> ints =
  // Valid DSD512 (22579200 Hz)
  let s1 = w32le(build_std_dsf(s), 56, 22579200) in
  rec_chk(parse_dsf(s1, 4188), 27, 0);

fn t29(s:ints) -> ints =
  // Valid bits_per_sample == 8
  let s1 = w32le(build_std_dsf(s), 60, 8) in
  rec_chk(parse_dsf(s1, 4188), 28, 0);

fn t30(s:ints) -> ints =
  // Reject format_version != 1 (ver=2)
  let s1 = w32le(build_std_dsf(s), 40, 2) in
  rec_chk(parse_dsf(s1, 4188), 29, 11);

fn t31(s:ints) -> ints =
  // Reject format_id != 0 (fid=1)
  let s1 = w32le(build_std_dsf(s), 44, 1) in
  rec_chk(parse_dsf(s1, 4188), 30, 12);

fn t32(s:ints) -> ints =
  // Reject channel_type == 0
  let s1 = w32le(build_std_dsf(s), 48, 0) in
  rec_chk(parse_dsf(s1, 4188), 31, 13);

fn t33(s:ints) -> ints =
  // Reject channel_type == 8 (> 7)
  let s1 = w32le(build_std_dsf(s), 48, 8) in
  rec_chk(parse_dsf(s1, 4188), 32, 13);

fn t34(s:ints) -> ints =
  // Reject channel_num == 0
  let s1 = w32le(build_std_dsf(s), 52, 0) in
  rec_chk(parse_dsf(s1, 4188), 33, 14);

fn t35(s:ints) -> ints =
  // Reject channel_num == 7 (> 6)
  let s1 = w32le(build_std_dsf(s), 52, 7) in
  rec_chk(parse_dsf(s1, 4188), 34, 14);

fn t36(s:ints) -> ints =
  // Reject sampling_frequency not in allowlist (44100 Hz)
  let s1 = w32le(build_std_dsf(s), 56, 44100) in
  rec_chk(parse_dsf(s1, 4188), 35, 15);

fn t37(s:ints) -> ints =
  // Reject bits_per_sample == 16
  let s1 = w32le(build_std_dsf(s), 60, 16) in
  rec_chk(parse_dsf(s1, 4188), 36, 16);

fn t38(s:ints) -> ints =
  // Reject sample_count nonzero high32 (anti-bomb)
  let s1 = w64le(build_std_dsf(s), 64, 32768, 1) in
  rec_chk(parse_dsf(s1, 4188), 37, 17);

fn t39(s:ints) -> ints =
  // Reject sample_count > 1048576 (anti-bomb cap)
  let s1 = w64le(build_std_dsf(s), 64, 2000000, 0) in
  rec_chk(parse_dsf(s1, 4188), 38, 17);

fn t40(s:ints) -> ints =
  // Reject block_size_per_channel != 4096 (2048)
  let s1 = w32le(build_std_dsf(s), 72, 2048) in
  rec_chk(parse_dsf(s1, 4188), 39, 18);

fn t41(s:ints) -> ints =
  // Reject reserved != 0 (1)
  let s1 = w32le(build_std_dsf(s), 76, 1) in
  rec_chk(parse_dsf(s1, 4188), 40, 19);

fn t42(s:ints) -> ints =
  // Reject data payload not aligned to channel_num * 4096
  let s1 = build_dsf_hdr(clear_buf(s), 4180, 0) in
  let s2 = build_fmt(s1, 1, 1, 2822400, 1, 32768, 4096, 0) in
  let s3 = build_data_hdr(s2, 4100) in
  rec_chk(parse_dsf(s3, 4180), 41, 20);

fn run_a(s:ints) -> ints =
  t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))))))))))))));

fn finalize(s:ints) -> ints =
  let passed = ints_get(s, 16001, 0) in
  let a_ok = ints_get(s, 16004, 0) in
  let s1 = ints_set(s, 16000, passed == 42 ? 1 : 0) in
  let s2 = ints_set(s1, 16002, 42) in
  let s3 = ints_set(s2, 16005, (passed - a_ok) == 21 ? 1 : 0) in
  ints_set(s3, 16006, 1146308145);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
