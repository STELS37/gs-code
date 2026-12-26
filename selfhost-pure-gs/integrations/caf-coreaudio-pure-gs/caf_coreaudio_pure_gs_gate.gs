// Standalone Pure-GS Zero-Libc Apple Core Audio Format (CAF) Security Guard Gate
//
// Standards:
//   - Apple CAF header ("caff" + BE16 mFileVersion==1 + BE16 mFileFlags==0)
//   - Chunk walker with BE64 mChunkSize (high32==0 strict anti-bomb, -1 sentinel rejected)
//   - Chunk count cap <= 24, exact buffer bounds, no duplicate desc/data, no trailing garbage
//   - Mandatory desc (AudioStreamBasicDescription, size==32), mFormatID allowlist
//     ("lpcm", "alac", "aac ", "ulaw", "alaw"), mChannelsPerFrame 1..8,
//     mBitsPerChannel in {0, 8, 16, 24, 32}, mBytesPerPacket/mFramesPerPacket consistency
//   - Mandatory data chunk (size >= 4 for mEditCount, packet alignment for lpcm)
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = framing_passed (21)
//   s[16005] = desc_data_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1128351281 = 0x43414631 "CAF1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser error codes in s[2]:
//   0  = OK
//   1  = BAD_CAFF_MAGIC_OR_SHORT
//   2  = BAD_FILE_VERSION
//   3  = BAD_FILE_FLAGS
//   4  = CHUNK_HEADER_TRUNCATED
//   5  = CHUNK_SIZE_SENTINEL_OR_HIGH32
//   6  = CHUNK_SIZE_OVERFLOW_OR_TRUNCATED
//   7  = CHUNK_CAP_EXCEEDED
//   8  = DUPLICATE_DESC
//   9  = DUPLICATE_DATA
//   10 = MISSING_DESC
//   11 = MISSING_DATA
//   12 = BAD_DESC_SIZE
//   13 = BAD_SAMPLE_RATE_F64
//   14 = BAD_FORMAT_ID
//   15 = BAD_CHANNELS
//   16 = BAD_BITS_PER_CHANNEL
//   17 = BAD_PACKET_FRAME_CONSISTENCY
//   18 = BAD_DATA_SIZE
//   19 = DATA_UNALIGNED_TO_PACKET

// ---- Core linear buffer helpers (base 100) ----

fn pget(s:ints, off:int) -> int =
  ints_get(s, 100 + off, 0);

fn pset(s:ints, off:int, v:int) -> ints =
  ints_set(s, 100 + off, v);

fn clr_buf_step(s:ints, i:int) -> ints =
  ints_set(s, 100 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_buf_step, 360, s);

fn set_res(s:ints, err:int) -> ints =
  ints_set(s, 2, err);

fn u16be(s:ints, off:int) -> int =
  pget(s, off) * 256 + pget(s, off + 1);

fn u32be_safe(s:ints, off:int) -> int =
  pget(s, off) >= 128 ? -1 :
  ((pget(s, off) * 256 + pget(s, off + 1)) * 256 + pget(s, off + 2)) * 256 + pget(s, off + 3);

fn is_zero4(s:ints, off:int) -> int =
  (pget(s, off) == 0 && pget(s, off + 1) == 0 && pget(s, off + 2) == 0 && pget(s, off + 3) == 0) ? 1 : 0;

fn match4(s:ints, off:int, a:int, b:int, c:int, d:int) -> int =
  (pget(s, off) == a && pget(s, off + 1) == b && pget(s, off + 2) == c && pget(s, off + 3) == d) ? 1 : 0;

fn valid_bits(bits:int) -> int =
  (bits == 0 || bits == 8 || bits == 16 || bits == 24 || bits == 32) ? 1 : 0;

// Format ID classifier: 1=lpcm, 2=alac, 3="aac ", 4=ulaw, 5=alaw, 0=invalid
fn classify_fmt(s:ints, off:int) -> int =
  match4(s, off, 108, 112, 99, 109) == 1 ? 1 :
  (match4(s, off, 97, 108, 97, 99) == 1 ? 2 :
   (match4(s, off, 97, 97, 99, 32) == 1 ? 3 :
    (match4(s, off, 117, 108, 97, 119) == 1 ? 4 :
     (match4(s, off, 97, 108, 97, 119) == 1 ? 5 : 0))));

// IEEE 754 BE64 double validator for mSampleRate
// Sign bit (b0 >= 128) must be 0.
// 11-bit exponent: (b0 * 16) + (b1 / 16) (bias 1023).
// Reject 0 (zero/subnormal), 2047 (inf/NaN), and outside 1034..1040 (~4096..262143 Hz).
fn valid_f64_rate_exp(s:ints, off:int) -> int =
  let exp = pget(s, off) * 16 + (pget(s, off + 1) / 16) in
  (exp == 0 || exp == 2047) ? 0 :
  ((exp < 1034 || exp > 1040) ? 0 : 1);

fn valid_f64_rate(s:ints, off:int) -> int =
  pget(s, off) >= 128 ? 0 : valid_f64_rate_exp(s, off);

// ---- Chunk Walker (single-level iterate, cap <= 24) ----
// State slots:
//   50 = walk pos
//   51 = walk err
//   52 = walk done
//   53 = walk chunk_count
//   54 = walk desc_seen
//   55 = walk desc_off
//   56 = walk desc_size
//   57 = walk data_seen
//   58 = walk data_off
//   59 = walk data_size
//   61 = is_desc
//   62 = is_data

fn chunk_step_commit(s:ints, pos:int, csize:int, buf_len:int) -> ints =
  let is_d = ints_get(s, 61, 0) in
  let is_a = ints_get(s, 62, 0) in
  let new_pos = pos + 12 + csize in
  let new_cnt = ints_get(s, 53, 0) + 1 in
  let s_base = ints_set(ints_set(ints_set(s, 50, new_pos), 53, new_cnt), 52, new_pos == buf_len ? 1 : 0) in
  is_d == 1 ?
    ints_set(ints_set(ints_set(s_base, 54, 1), 55, pos + 12), 56, csize) :
  (is_a == 1 ?
    ints_set(ints_set(ints_set(s_base, 57, 1), 58, pos + 12), 59, csize) :
   s_base);

fn chunk_step_update(s:ints, pos:int, csize:int, buf_len:int) -> ints =
  let is_d = match4(s, pos, 100, 101, 115, 99) in
  let is_a = match4(s, pos, 100, 97, 116, 97) in
  let d_seen = ints_get(s, 54, 0) in
  let a_seen = ints_get(s, 57, 0) in
  is_d == 1 && d_seen == 1 ? ints_set(s, 51, 8) :
  (is_a == 1 && a_seen == 1 ? ints_set(s, 51, 9) :
   chunk_step_commit(ints_set(ints_set(s, 61, is_d), 62, is_a), pos, csize, buf_len));

fn chunk_walk_low32(s:ints, pos:int, buf_len:int) -> ints =
  let csize = u32be_safe(s, pos + 8) in
  csize < 0 || csize > buf_len || pos + 12 + csize > buf_len ? ints_set(s, 51, 6) :
  chunk_step_update(s, pos, csize, buf_len);

fn chunk_walk_sized(s:ints, pos:int, buf_len:int) -> ints =
  is_zero4(s, pos + 4) == 0 ? ints_set(s, 51, 5) :
  chunk_walk_low32(s, pos, buf_len);

fn chunk_walk_active(s:ints, i:int, buf_len:int) -> ints =
  let pos = ints_get(s, 50, 0) in
  pos == buf_len ? ints_set(s, 52, 1) :
  (i >= 24 ? ints_set(s, 51, 7) :
   (pos + 12 > buf_len ? ints_set(s, 51, 4) :
    chunk_walk_sized(s, pos, buf_len)));

fn chunk_walk_step(s:ints, i:int, buf_len:int) -> ints =
  ints_get(s, 51, 0) != 0 ? s :
  (ints_get(s, 52, 0) != 0 ? s :
   chunk_walk_active(s, i, buf_len));

// ---- desc & data Semantic Verifier ----

fn verify_data(s:ints, fmt_kind:int, bpp:int, dsize:int) -> ints =
  dsize < 4 ? set_res(s, 18) :
  (fmt_kind == 1 && bpp > 0 && ((dsize - 4) % bpp != 0) ? set_res(s, 19) :
   set_res(s, 0));

fn verify_consistency_lpcm(s:ints, ch:int, bits:int, bpp:int, fpp:int, dsize:int) -> ints =
  fpp != 1 || bits == 0 || bpp != ch * (bits / 8) ? set_res(s, 17) :
  verify_data(s, 1, bpp, dsize);

fn verify_consistency_pcm_comp(s:ints, ch:int, bits:int, bpp:int, fpp:int, dsize:int) -> ints =
  fpp != 1 || bpp != ch || (bits != 0 && bits != 8) ? set_res(s, 17) :
  verify_data(s, 4, bpp, dsize);

fn verify_consistency_vbr(s:ints, bpp:int, fpp:int, dsize:int) -> ints =
  fpp <= 0 || bpp < 0 ? set_res(s, 17) :
  verify_data(s, 2, bpp, dsize);

fn verify_desc_params(s:ints, doff:int, dsize:int) -> ints =
  let fmt_kind = classify_fmt(s, doff + 8) in
  let bpp = u32be_safe(s, doff + 16) in
  let fpp = u32be_safe(s, doff + 20) in
  let ch = u32be_safe(s, doff + 24) in
  let bits = u32be_safe(s, doff + 28) in
  valid_f64_rate(s, doff) == 0 ? set_res(s, 13) :
  (fmt_kind == 0 ? set_res(s, 14) :
   (ch < 1 || ch > 8 ? set_res(s, 15) :
    (bits < 0 || valid_bits(bits) == 0 ? set_res(s, 16) :
     (bpp < 0 || fpp < 0 ? set_res(s, 17) :
      (fmt_kind == 1 ? verify_consistency_lpcm(s, ch, bits, bpp, fpp, dsize) :
       (fmt_kind == 4 || fmt_kind == 5 ? verify_consistency_pcm_comp(s, ch, bits, bpp, fpp, dsize) :
        verify_consistency_vbr(s, bpp, fpp, dsize)))))));

fn verify_desc_and_data(s:ints) -> ints =
  let werr = ints_get(s, 51, 0) in
  let doff = ints_get(s, 55, 0) in
  let dsc_sz = ints_get(s, 56, 0) in
  let dat_sz = ints_get(s, 59, 0) in
  werr != 0 ? set_res(s, werr) :
  (ints_get(s, 52, 0) == 0 ? set_res(s, 7) :
   (ints_get(s, 54, 0) == 0 ? set_res(s, 10) :
    (ints_get(s, 57, 0) == 0 ? set_res(s, 11) :
     (dsc_sz != 32 ? set_res(s, 12) :
      verify_desc_params(s, doff, dat_sz)))));

fn run_walk(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 50, 8), 51, 0), 52, 0), 53, 0) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 54, 0), 55, 0), 56, 0), 57, 0) in
  let s3 = ints_set(ints_set(s2, 58, 0), 59, 0) in
  let s4 = iterate(chunk_walk_step, 26, s3, buf_len) in
  verify_desc_and_data(s4);

fn parse_caf(s:ints, buf_len:int) -> ints =
  buf_len < 8 ? set_res(s, 1) :
  (match4(s, 0, 99, 97, 102, 102) == 0 ? set_res(s, 1) :
   (u16be(s, 4) != 1 ? set_res(s, 2) :
    (u16be(s, 6) != 0 ? set_res(s, 3) :
     run_walk(s, buf_len))));

// ---- Test buffer builders ----

fn w4(s:ints, off:int, a:int, b:int, c:int, d:int) -> ints =
  pset(pset(pset(pset(s, off, a), off + 1, b), off + 2, c), off + 3, d);

fn w16be(s:ints, off:int, v:int) -> ints =
  pset(pset(s, off, (v / 256) % 256), off + 1, v % 256);

fn w32be(s:ints, off:int, v:int) -> ints =
  pset(pset(pset(pset(s, off, (v / 16777216) % 256), off + 1, (v / 65536) % 256), off + 2, (v / 256) % 256), off + 3, v % 256);

fn build_hdr(s:ints, ver:int, flags:int) -> ints =
  let s1 = w4(s, 0, 99, 97, 102, 102) in
  let s2 = w16be(s1, 4, ver) in
  w16be(s2, 6, flags);

fn build_chdr(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, hi:int, lo:int) -> ints =
  let s1 = w4(s, off, c0, c1, c2, c3) in
  let s2 = w32be(s1, off + 4, hi) in
  w32be(s2, off + 8, lo);

fn build_desc_body(s:ints, off:int, rb0:int, rb1:int, f0:int, f1:int, f2:int, f3:int, bpp:int, fpp:int, ch:int, bits:int) -> ints =
  let s1 = pset(pset(s, off, rb0), off + 1, rb1) in
  let s2 = w4(s1, off + 8, f0, f1, f2, f3) in
  let s3 = w32be(s2, off + 16, bpp) in
  let s4 = w32be(s3, off + 20, fpp) in
  let s5 = w32be(s4, off + 24, ch) in
  w32be(s5, off + 28, bits);

// Standard valid CAF layout (total = 64 + audio_bytes):
//   [0..7]   header "caff", ver=1, flags=0
//   [8..19]  desc chunk hdr (size=32)
//   [20..51] desc body (32 B)
//   [52..63] data chunk hdr (size=4 + audio_bytes)
//   [64..67] mEditCount (4 B)
//   [68..]   audio_bytes
fn build_std_caf(s:ints, rb0:int, rb1:int, f0:int, f1:int, f2:int, f3:int, bpp:int, fpp:int, ch:int, bits:int, audio_bytes:int) -> ints =
  let s1 = build_hdr(s, 1, 0) in
  let s2 = build_chdr(s1, 8, 100, 101, 115, 99, 0, 32) in
  let s3 = build_desc_body(s2, 20, rb0, rb1, f0, f1, f2, f3, bpp, fpp, ch, bits) in
  build_chdr(s3, 52, 100, 97, 116, 97, 0, 4 + audio_bytes);

fn build_lpcm_caf(s:ints, ch:int, bits:int, audio_bytes:int) -> ints =
  let bpp = ch * (bits / 8) in
  build_std_caf(s, 64, 229, 108, 112, 99, 109, bpp, 1, ch, bits, audio_bytes);

// ---- Single-use linear result recorder ----

fn rec_set_fail(s:ints, idx:int, ok:int) -> ints =
  let prev_fail = ints_get(s, 16003, 0) in
  ints_set(s, 16003, (ok == 0 && prev_fail == 0) ? idx + 1 : prev_fail);

fn rec_after_flag(s:ints, idx:int, ok:int) -> ints =
  let prev_pass = ints_get(s, 16001, 0) in
  rec_set_fail(ints_set(s, 16001, prev_pass + ok), idx, ok);

fn rec_chk(s:ints, idx:int, expect_err:int) -> ints =
  let ok = ints_get(s, 2, 99) == expect_err ? 1 : 0 in
  rec_after_flag(ints_set(s, 4096 + idx, ok), idx, ok);

// ---- Group A: Header & BE64 Chunk Walker (checks 1..21) ----

fn t01(s:ints) -> ints =
  // Valid lpcm mono 16-bit 44100 Hz, 4 B audio (total 72)
  rec_chk(parse_caf(build_lpcm_caf(clear_buf(s), 1, 16, 4), 72), 0, 0);

fn t02(s:ints) -> ints =
  // Valid lpcm stereo 16-bit 44100 Hz, 8 B audio (total 76)
  rec_chk(parse_caf(build_lpcm_caf(clear_buf(s), 2, 16, 8), 76), 1, 0);

fn t03(s:ints) -> ints =
  // Valid CAF with auxiliary free chunk (12 + 4 = 16 B) before data
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = build_chdr(s1, 8, 100, 101, 115, 99, 0, 32) in
  let s3 = build_desc_body(s2, 20, 64, 229, 108, 112, 99, 109, 2, 1, 1, 16) in
  let s4 = build_chdr(s3, 52, 102, 114, 101, 101, 0, 4) in
  let s5 = build_chdr(s4, 68, 100, 97, 116, 97, 0, 8) in
  rec_chk(parse_caf(s5, 88), 2, 0);

fn t04(s:ints) -> ints =
  // Valid CAF with data before desc (order independent)
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = build_chdr(s1, 8, 100, 97, 116, 97, 0, 8) in
  let s3 = build_chdr(s2, 28, 100, 101, 115, 99, 0, 32) in
  let s4 = build_desc_body(s3, 40, 64, 229, 108, 112, 99, 109, 2, 1, 1, 16) in
  rec_chk(parse_caf(s4, 72), 3, 0);

fn t05(s:ints) -> ints =
  // Valid CAF with empty audio (data size == 4, mEditCount only)
  rec_chk(parse_caf(build_lpcm_caf(clear_buf(s), 1, 16, 0), 68), 4, 0);

fn t06(s:ints) -> ints =
  // Valid CAF with multiple free chunks
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = build_chdr(s1, 8, 102, 114, 101, 101, 0, 0) in
  let s3 = build_chdr(s2, 20, 100, 101, 115, 99, 0, 32) in
  let s4 = build_desc_body(s3, 32, 64, 229, 108, 112, 99, 109, 2, 1, 1, 16) in
  let s5 = build_chdr(s4, 64, 102, 114, 101, 101, 0, 0) in
  let s6 = build_chdr(s5, 76, 100, 97, 116, 97, 0, 4) in
  rec_chk(parse_caf(s6, 92), 5, 0);

fn t07(s:ints) -> ints =
  // Reject short buffer (< 8)
  rec_chk(parse_caf(clear_buf(s), 7), 6, 1);

fn t08(s:ints) -> ints =
  // Reject bad magic ("RIFF")
  let s1 = w4(build_lpcm_caf(clear_buf(s), 1, 16, 4), 0, 82, 73, 70, 70) in
  rec_chk(parse_caf(s1, 72), 7, 1);

fn t09(s:ints) -> ints =
  // Reject mFileVersion != 1 (ver=2)
  let s1 = w16be(build_lpcm_caf(clear_buf(s), 1, 16, 4), 4, 2) in
  rec_chk(parse_caf(s1, 72), 8, 2);

fn t10(s:ints) -> ints =
  // Reject mFileVersion == 0
  let s1 = w16be(build_lpcm_caf(clear_buf(s), 1, 16, 4), 4, 0) in
  rec_chk(parse_caf(s1, 72), 9, 2);

fn t11(s:ints) -> ints =
  // Reject mFileFlags != 0 (flags=1)
  let s1 = w16be(build_lpcm_caf(clear_buf(s), 1, 16, 4), 6, 1) in
  rec_chk(parse_caf(s1, 72), 10, 3);

fn t12(s:ints) -> ints =
  // Reject truncated chunk header (< 12 B left)
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  rec_chk(parse_caf(s1, 15), 11, 4);

fn t13(s:ints) -> ints =
  // Reject BE64 -1 sentinel mChunkSize (0xFFFFFFFFFFFFFFFF)
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = build_chdr(s1, 8, 100, 101, 115, 99, 255, 255) in
  let s3 = w4(s2, 12, 255, 255, 255, 255) in
  let s4 = w4(s3, 16, 255, 255, 255, 255) in
  rec_chk(parse_caf(s4, 72), 12, 5);

fn t14(s:ints) -> ints =
  // Reject nonzero high32 in BE64 mChunkSize
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = build_chdr(s1, 8, 100, 101, 115, 99, 1, 32) in
  rec_chk(parse_caf(s2, 72), 13, 5);

fn t15(s:ints) -> ints =
  // Reject low32 high bit set (signed i32 overflow guard)
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = build_chdr(s1, 8, 100, 101, 115, 99, 0, 0) in
  let s3 = pset(s2, 16, 128) in
  rec_chk(parse_caf(s3, 72), 14, 6);

fn t16(s:ints) -> ints =
  // Reject chunk payload exceeding buffer
  let s1 = build_lpcm_caf(clear_buf(s), 1, 16, 4) in
  rec_chk(parse_caf(s1, 70), 15, 6);

fn t17(s:ints) -> ints =
  // Reject trailing garbage after valid chunks (4 extra bytes)
  let s1 = build_lpcm_caf(clear_buf(s), 1, 16, 4) in
  rec_chk(parse_caf(s1, 76), 16, 4);

fn t18(s:ints) -> ints =
  // Reject duplicate desc chunk
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = build_chdr(s1, 8, 100, 101, 115, 99, 0, 32) in
  let s3 = build_chdr(s2, 52, 100, 101, 115, 99, 0, 32) in
  let s4 = build_chdr(s3, 96, 100, 97, 116, 97, 0, 4) in
  rec_chk(parse_caf(s4, 112), 17, 8);

fn t19(s:ints) -> ints =
  // Reject duplicate data chunk
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = build_chdr(s1, 8, 100, 101, 115, 99, 0, 32) in
  let s3 = build_chdr(s2, 52, 100, 97, 116, 97, 0, 4) in
  let s4 = build_chdr(s3, 68, 100, 97, 116, 97, 0, 4) in
  rec_chk(parse_caf(s4, 84), 18, 9);

fn t20(s:ints) -> ints =
  // Reject missing desc chunk
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = build_chdr(s1, 8, 100, 97, 116, 97, 0, 4) in
  rec_chk(parse_caf(s2, 24), 19, 10);

fn fill_free_step(s:ints, i:int) -> ints =
  build_chdr(s, 8 + i * 12, 102, 114, 101, 101, 0, 0);

fn t21(s:ints) -> ints =
  // Reject chunk count cap exceeded (25 empty free chunks: 8 + 25*12 = 308)
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = iterate(fill_free_step, 25, s1) in
  rec_chk(parse_caf(s2, 308), 20, 7);

// ---- Group B: desc ASBD / Format Allowlist / data & Anti-Bomb (checks 22..42) ----

fn t22(s:ints) -> ints =
  // Reject missing data chunk
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = build_chdr(s1, 8, 100, 101, 115, 99, 0, 32) in
  rec_chk(parse_caf(s2, 52), 21, 11);

fn t23(s:ints) -> ints =
  // Valid alac VBR (mBytesPerPacket=0, mFramesPerPacket=4096, ch=2, bits=16)
  let s1 = build_std_caf(clear_buf(s), 64, 229, 97, 108, 97, 99, 0, 4096, 2, 16, 12) in
  rec_chk(parse_caf(s1, 80), 22, 0);

fn t24(s:ints) -> ints =
  // Valid "aac " VBR (mBytesPerPacket=0, mFramesPerPacket=1024, ch=2, bits=0)
  let s1 = build_std_caf(clear_buf(s), 64, 231, 97, 97, 99, 32, 0, 1024, 2, 0, 10) in
  rec_chk(parse_caf(s1, 78), 23, 0);

fn t25(s:ints) -> ints =
  // Valid ulaw (8000 Hz exp=1035 -> b0=0x40=64, b1=0xBF=191, bpp=1, fpp=1, ch=1, bits=8)
  let s1 = build_std_caf(clear_buf(s), 64, 191, 117, 108, 97, 119, 1, 1, 1, 8, 8) in
  rec_chk(parse_caf(s1, 76), 24, 0);

fn t26(s:ints) -> ints =
  // Valid alaw (8000 Hz, bpp=2, fpp=1, ch=2, bits=8)
  let s1 = build_std_caf(clear_buf(s), 64, 191, 97, 108, 97, 119, 2, 1, 2, 8, 8) in
  rec_chk(parse_caf(s1, 76), 25, 0);

fn t27(s:ints) -> ints =
  // Valid lpcm 24-bit 4ch 96000 Hz (exp=1039 -> b0=0x40=64, b1=0xF7=247)
  let s1 = build_std_caf(clear_buf(s), 64, 247, 108, 112, 99, 109, 12, 1, 4, 24, 24) in
  rec_chk(parse_caf(s1, 92), 26, 0);

fn t28(s:ints) -> ints =
  // Valid lpcm 32-bit 8ch 192000 Hz (exp=1040 -> b0=0x41=65, b1=0x07=7)
  let s1 = build_std_caf(clear_buf(s), 65, 7, 108, 112, 99, 109, 32, 1, 8, 32, 32) in
  rec_chk(parse_caf(s1, 100), 27, 0);

fn t29(s:ints) -> ints =
  // Reject desc size != 32 (size=28)
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = build_chdr(s1, 8, 100, 101, 115, 99, 0, 28) in
  let s3 = build_chdr(s2, 48, 100, 97, 116, 97, 0, 4) in
  rec_chk(parse_caf(s3, 64), 28, 12);

fn t30(s:ints) -> ints =
  // Reject negative mSampleRate (sign bit set)
  let s1 = build_std_caf(clear_buf(s), 192, 229, 108, 112, 99, 109, 2, 1, 1, 16, 4) in
  rec_chk(parse_caf(s1, 72), 29, 13);

fn t31(s:ints) -> ints =
  // Reject zero/subnormal mSampleRate (exp == 0)
  let s1 = build_std_caf(clear_buf(s), 0, 0, 108, 112, 99, 109, 2, 1, 1, 16, 4) in
  rec_chk(parse_caf(s1, 72), 30, 13);

fn t32(s:ints) -> ints =
  // Reject inf/NaN mSampleRate (exp == 2047 -> 0x7FF0)
  let s1 = build_std_caf(clear_buf(s), 127, 240, 108, 112, 99, 109, 2, 1, 1, 16, 4) in
  rec_chk(parse_caf(s1, 72), 31, 13);

fn t33(s:ints) -> ints =
  // Reject out-of-range low mSampleRate (exp=1033 -> 0x4090)
  let s1 = build_std_caf(clear_buf(s), 64, 144, 108, 112, 99, 109, 2, 1, 1, 16, 4) in
  rec_chk(parse_caf(s1, 72), 32, 13);

fn t34(s:ints) -> ints =
  // Reject unsupported mFormatID ("flac")
  let s1 = build_std_caf(clear_buf(s), 64, 229, 102, 108, 97, 99, 2, 1, 1, 16, 4) in
  rec_chk(parse_caf(s1, 72), 33, 14);

fn t35(s:ints) -> ints =
  // Reject mChannelsPerFrame == 0
  let s1 = build_std_caf(clear_buf(s), 64, 229, 108, 112, 99, 109, 2, 1, 0, 16, 4) in
  rec_chk(parse_caf(s1, 72), 34, 15);

fn t36(s:ints) -> ints =
  // Reject mChannelsPerFrame == 9 (> 8)
  let s1 = build_std_caf(clear_buf(s), 64, 229, 108, 112, 99, 109, 18, 1, 9, 16, 18) in
  rec_chk(parse_caf(s1, 86), 35, 15);

fn t37(s:ints) -> ints =
  // Reject mBitsPerChannel == 12
  let s1 = build_std_caf(clear_buf(s), 64, 229, 108, 112, 99, 109, 2, 1, 1, 12, 4) in
  rec_chk(parse_caf(s1, 72), 36, 16);

fn t38(s:ints) -> ints =
  // Reject lpcm with mismatched mBytesPerPacket (bpp=3 for 1ch/16bit)
  let s1 = build_std_caf(clear_buf(s), 64, 229, 108, 112, 99, 109, 3, 1, 1, 16, 6) in
  rec_chk(parse_caf(s1, 74), 37, 17);

fn t39(s:ints) -> ints =
  // Reject lpcm with mFramesPerPacket != 1 (fpp=2)
  let s1 = build_std_caf(clear_buf(s), 64, 229, 108, 112, 99, 109, 2, 2, 1, 16, 4) in
  rec_chk(parse_caf(s1, 72), 38, 17);

fn t40(s:ints) -> ints =
  // Reject alac with mFramesPerPacket == 0
  let s1 = build_std_caf(clear_buf(s), 64, 229, 97, 108, 97, 99, 0, 0, 2, 16, 8) in
  rec_chk(parse_caf(s1, 76), 39, 17);

fn t41(s:ints) -> ints =
  // Reject data chunk size < 4 (missing mEditCount)
  let s1 = build_hdr(clear_buf(s), 1, 0) in
  let s2 = build_chdr(s1, 8, 100, 101, 115, 99, 0, 32) in
  let s3 = build_desc_body(s2, 20, 64, 229, 108, 112, 99, 109, 2, 1, 1, 16) in
  let s4 = build_chdr(s3, 52, 100, 97, 116, 97, 0, 2) in
  rec_chk(parse_caf(s4, 66), 40, 18);

fn t42(s:ints) -> ints =
  // Reject lpcm data payload unaligned to mBytesPerPacket (3 B for 2ch/16bit bpp=4)
  let s1 = build_lpcm_caf(clear_buf(s), 2, 16, 3) in
  rec_chk(parse_caf(s1, 71), 41, 19);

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
  ints_set(s3, 16006, 1128351281);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
