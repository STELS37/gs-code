// Standalone Pure-GS Zero-Libc EA IFF 85 / AIFF / AIFC Security Guard Gate
//
// Standards:
//   - EA IFF 85 / AIFF container ("FORM" + BE32 size + "AIFF" / "AIFC")
//   - Even 2-byte chunk padding alignment, chunk count cap <= 24
//   - COMM validation (AIFF size=18, AIFC size>=22, channels 1..8,
//     sampleSize 8/16/24/32, numSampleFrames anti-bomb cap <= 65536,
//     IEEE 754 80-bit extended sampleRate sign=0, exp in 16395..16400, normal MSB)
//   - SSND validation (size>=8, offset+blockSize <= payload-8, audio consistency)
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (43)
//   s[16002] = checks_total (43)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = framing_passed (21)
//   s[16005] = comm_ssnd_ok (1 = checks 22..43 PASS)
//   s[16006] = magic (1095321137 = 0x41494631 "AIF1")
//   s[4096..4138] = per-check PASS(1)/FAIL(0) flags (checks 1..43)
//
// Parser error codes in s[2]:
//   0  = OK
//   1  = BAD_FORM_MAGIC_OR_SHORT
//   2  = FORM_SIZE_INVALID_OR_MISMATCH
//   3  = BAD_FORM_TYPE
//   4  = CHUNK_HEADER_TRUNCATED
//   5  = CHUNK_SIZE_INVALID_OR_TRUNCATED
//   6  = CHUNK_PAD_OVERFLOW
//   7  = CHUNK_CAP_EXCEEDED
//   8  = DUPLICATE_COMM
//   9  = DUPLICATE_SSND
//   10 = MISSING_COMM
//   11 = MISSING_SSND
//   12 = BAD_AIFF_COMM_SIZE
//   13 = BAD_CHANNELS
//   14 = BAD_SAMPLE_SIZE
//   15 = BAD_NUM_SAMPLE_FRAMES
//   16 = BAD_SAMPLE_RATE_EXT80
//   17 = BAD_SSND_SIZE
//   18 = BAD_SSND_OFFSET_OR_BLOCK
//   19 = SSND_AUDIO_TOO_SMALL
//   21 = BAD_AIFC_COMM_SIZE

// ---- Core linear buffer helpers (base 100) ----

fn pget(s:ints, off:int) -> int =
  ints_get(s, 100 + off, 0);

fn pset(s:ints, off:int, v:int) -> ints =
  ints_set(s, 100 + off, v);

fn clr_buf_step(s:ints, i:int) -> ints =
  ints_set(s, 100 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_buf_step, 300, s);

fn set_res(s:ints, err:int) -> ints =
  ints_set(s, 2, err);

fn u16be(s:ints, off:int) -> int =
  pget(s, off) * 256 + pget(s, off + 1);

fn u32be_safe(s:ints, off:int) -> int =
  pget(s, off) >= 128 ? -1 :
  ((pget(s, off) * 256 + pget(s, off + 1)) * 256 + pget(s, off + 2)) * 256 + pget(s, off + 3);

fn match4(s:ints, off:int, a:int, b:int, c:int, d:int) -> int =
  (pget(s, off) == a && pget(s, off + 1) == b && pget(s, off + 2) == c && pget(s, off + 3) == d) ? 1 : 0;

fn valid_sample_size(bits:int) -> int =
  (bits == 8 || bits == 16 || bits == 24 || bits == 32) ? 1 : 0;

// IEEE 754 80-bit extended big-endian float validator for sampleRate
// b0..b1: sign (1 bit) + exponent (15 bits, bias 16383)
// b2: MSB bit 7 must be 1 for normal 80-bit float
// Practical audio range: exp in 16395..16400 (~4096..262143 Hz; 44100 Hz has exp=16398 = 0x400E)
fn valid_ext80_rate_norm(s:ints, off:int) -> int =
  let exp = pget(s, off) * 256 + pget(s, off + 1) in
  let m0 = pget(s, off + 2) in
  (exp == 0 || exp == 32767) ? 0 :
  (m0 < 128 ? 0 :
   ((exp < 16395 || exp > 16400) ? 0 : 1));

fn valid_ext80_rate(s:ints, off:int) -> int =
  pget(s, off) >= 128 ? 0 : valid_ext80_rate_norm(s, off);

// ---- Chunk Walker (single-level iterate, cap <= 24) ----
// State slots:
//   50 = walk pos
//   51 = walk err
//   52 = walk done
//   53 = walk chunk_count
//   54 = walk comm_seen
//   55 = walk comm_off
//   56 = walk comm_size
//   57 = walk ssnd_seen
//   58 = walk ssnd_off
//   59 = walk ssnd_size
//   60 = is_aifc (0=AIFF, 1=AIFC)

fn chunk_step_commit(s:ints, pos:int, csize:int, padded:int, buf_len:int) -> ints =
  let is_c = ints_get(s, 61, 0) in
  let is_s = ints_get(s, 62, 0) in
  let new_pos = pos + 8 + padded in
  let new_cnt = ints_get(s, 53, 0) + 1 in
  let s_base = ints_set(ints_set(ints_set(s, 50, new_pos), 53, new_cnt), 52, new_pos == buf_len ? 1 : 0) in
  is_c == 1 ?
    ints_set(ints_set(ints_set(s_base, 54, 1), 55, pos + 8), 56, csize) :
  (is_s == 1 ?
    ints_set(ints_set(ints_set(s_base, 57, 1), 58, pos + 8), 59, csize) :
   s_base);

fn chunk_step_update(s:ints, pos:int, csize:int, padded:int, buf_len:int) -> ints =
  let is_c = match4(s, pos, 67, 79, 77, 77) in
  let is_s = match4(s, pos, 83, 83, 78, 68) in
  let c_seen = ints_get(s, 54, 0) in
  let s_seen = ints_get(s, 57, 0) in
  is_c == 1 && c_seen == 1 ? ints_set(s, 51, 8) :
  (is_s == 1 && s_seen == 1 ? ints_set(s, 51, 9) :
   chunk_step_commit(ints_set(ints_set(s, 61, is_c), 62, is_s), pos, csize, padded, buf_len));

fn chunk_walk_padded(s:ints, pos:int, csize:int, buf_len:int) -> ints =
  let padded = csize + (csize % 2) in
  padded < csize || padded > buf_len || pos + 8 + padded > buf_len ? ints_set(s, 51, 6) :
  chunk_step_update(s, pos, csize, padded, buf_len);

fn chunk_walk_sized(s:ints, pos:int, buf_len:int) -> ints =
  let csize = u32be_safe(s, pos + 4) in
  csize < 0 || csize > buf_len || pos + 8 + csize > buf_len ? ints_set(s, 51, 5) :
  chunk_walk_padded(s, pos, csize, buf_len);

fn chunk_walk_active(s:ints, i:int, buf_len:int) -> ints =
  let pos = ints_get(s, 50, 0) in
  pos == buf_len ? ints_set(s, 52, 1) :
  (i >= 24 ? ints_set(s, 51, 7) :
   (pos + 8 > buf_len ? ints_set(s, 51, 4) :
    chunk_walk_sized(s, pos, buf_len)));

fn chunk_walk_step(s:ints, i:int, buf_len:int) -> ints =
  ints_get(s, 51, 0) != 0 ? s :
  (ints_get(s, 52, 0) != 0 ? s :
   chunk_walk_active(s, i, buf_len));

// ---- COMM & SSND Semantic Verifier ----

fn verify_ssnd_body(s:ints, frames:int, ch:int, bits:int, ssnd_off:int, ssnd_size:int) -> ints =
  let off_val = u32be_safe(s, ssnd_off) in
  let blk_val = u32be_safe(s, ssnd_off + 4) in
  let avail = ssnd_size - 8 in
  let frame_bytes = ch * (bits / 8) in
  off_val < 0 || blk_val < 0 || off_val > avail || blk_val > avail - off_val ? set_res(s, 18) :
  (frames * frame_bytes > 65536 ? set_res(s, 15) :
   (frames * frame_bytes > avail - off_val ? set_res(s, 19) :
    set_res(s, 0)));

fn verify_ssnd(s:ints, frames:int, ch:int, bits:int, ssnd_off:int, ssnd_size:int) -> ints =
  ssnd_size < 8 ? set_res(s, 17) :
  verify_ssnd_body(s, frames, ch, bits, ssnd_off, ssnd_size);

fn verify_comm_fields(s:ints, coff:int, soff:int, ssize:int) -> ints =
  let ch = u16be(s, coff) in
  let frames = u32be_safe(s, coff + 2) in
  let bits = u16be(s, coff + 6) in
  ch < 1 || ch > 8 ? set_res(s, 13) :
  (frames < 0 || frames > 65536 ? set_res(s, 15) :
   (valid_sample_size(bits) == 0 ? set_res(s, 14) :
    (valid_ext80_rate(s, coff + 8) == 0 ? set_res(s, 16) :
     verify_ssnd(s, frames, ch, bits, soff, ssize))));

fn verify_comm_size(s:ints) -> ints =
  let is_aifc = ints_get(s, 60, 0) in
  let coff = ints_get(s, 55, 0) in
  let csize = ints_get(s, 56, 0) in
  let soff = ints_get(s, 58, 0) in
  let ssize = ints_get(s, 59, 0) in
  is_aifc == 0 && csize != 18 ? set_res(s, 12) :
  (is_aifc == 1 && csize < 22 ? set_res(s, 21) :
   verify_comm_fields(s, coff, soff, ssize));

fn verify_comm_and_ssnd(s:ints) -> ints =
  let werr = ints_get(s, 51, 0) in
  werr != 0 ? set_res(s, werr) :
  (ints_get(s, 52, 0) == 0 ? set_res(s, 7) :
   (ints_get(s, 54, 0) == 0 ? set_res(s, 10) :
    (ints_get(s, 57, 0) == 0 ? set_res(s, 11) :
     verify_comm_size(s))));

fn run_walk(s:ints, buf_len:int, is_aifc:int) -> ints =
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 50, 12), 51, 0), 52, 0), 53, 0) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 54, 0), 55, 0), 56, 0), 57, 0) in
  let s3 = ints_set(ints_set(ints_set(s2, 58, 0), 59, 0), 60, is_aifc) in
  let s4 = iterate(chunk_walk_step, 26, s3, buf_len) in
  verify_comm_and_ssnd(s4);

fn parse_aiff_form(s:ints, buf_len:int) -> ints =
  let fsize = u32be_safe(s, 4) in
  fsize < 4 || fsize + 8 != buf_len ? set_res(s, 2) :
  (match4(s, 8, 65, 73, 70, 70) == 1 ? run_walk(s, buf_len, 0) :
   (match4(s, 8, 65, 73, 70, 67) == 1 ? run_walk(s, buf_len, 1) :
    set_res(s, 3)));

fn parse_aiff(s:ints, buf_len:int) -> ints =
  buf_len < 12 ? set_res(s, 1) :
  (match4(s, 0, 70, 79, 82, 77) == 0 ? set_res(s, 1) :
   parse_aiff_form(s, buf_len));

// ---- Test buffer builders ----

fn w4(s:ints, off:int, a:int, b:int, c:int, d:int) -> ints =
  pset(pset(pset(pset(s, off, a), off + 1, b), off + 2, c), off + 3, d);

fn w16be(s:ints, off:int, v:int) -> ints =
  pset(pset(s, off, (v / 256) % 256), off + 1, v % 256);

fn w32be(s:ints, off:int, v:int) -> ints =
  pset(pset(pset(pset(s, off, (v / 16777216) % 256), off + 1, (v / 65536) % 256), off + 2, (v / 256) % 256), off + 3, v % 256);

fn w_rate(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = w4(s, off, b0, b1, b2, b3) in
  let s2 = w4(s1, off + 4, 0, 0, 0, 0) in
  pset(pset(s2, off + 8, 0), off + 9, 0);

fn build_form_hdr(s:ints, total:int, is_aifc:int) -> ints =
  let s1 = w4(s, 0, 70, 79, 82, 77) in
  let s2 = w32be(s1, 4, total - 8) in
  is_aifc == 0 ? w4(s2, 8, 65, 73, 70, 70) : w4(s2, 8, 65, 73, 70, 67);

fn build_comm(s:ints, off:int, csize:int, ch:int, frames:int, bits:int, rb0:int, rb1:int, rb2:int, rb3:int) -> ints =
  let s1 = w4(s, off, 67, 79, 77, 77) in
  let s2 = w32be(s1, off + 4, csize) in
  let s3 = w16be(s2, off + 8, ch) in
  let s4 = w32be(s3, off + 10, frames) in
  let s5 = w16be(s4, off + 14, bits) in
  w_rate(s5, off + 16, rb0, rb1, rb2, rb3);

fn build_ssnd(s:ints, off:int, ssnd_size:int, soff:int, sblk:int) -> ints =
  let s1 = w4(s, off, 83, 83, 78, 68) in
  let s2 = w32be(s1, off + 4, ssnd_size) in
  let s3 = w32be(s2, off + 8, soff) in
  w32be(s3, off + 12, sblk);

fn build_std_aiff(s:ints, ch:int, frames:int, bits:int, rb0:int, rb1:int, rb2:int, rb3:int, audio_bytes:int) -> ints =
  let total = 54 + audio_bytes in
  let s1 = build_form_hdr(s, total, 0) in
  let s2 = build_comm(s1, 12, 18, ch, frames, bits, rb0, rb1, rb2, rb3) in
  build_ssnd(s2, 38, 8 + audio_bytes, 0, 0);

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

// ---- Group A: FORM / AIFF / AIFC Framing & Chunk Walker (checks 1..21) ----

fn t01(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 2, 16, 64, 14, 172, 68, 4), 58), 0, 0);

fn t02(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 2, 2, 16, 64, 14, 172, 68, 8), 62), 1, 0);

fn t03(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 62, 1) in
  let s2 = build_comm(s1, 12, 22, 1, 2, 16, 64, 14, 172, 68) in
  let s3 = w4(s2, 38, 78, 79, 78, 69) in
  let s4 = build_ssnd(s3, 42, 12, 0, 0) in
  rec_chk(parse_aiff(s4, 62), 2, 0);

fn t04(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 72, 0) in
  let s2 = build_comm(s1, 12, 18, 1, 2, 16, 64, 14, 172, 68) in
  let s3 = w4(s2, 38, 78, 65, 77, 69) in
  let s4 = w32be(s3, 42, 5) in
  let s5 = build_ssnd(s4, 52, 12, 0, 0) in
  rec_chk(parse_aiff(s5, 72), 3, 0);

fn t05(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 94, 0) in
  let s2 = w4(s1, 12, 78, 65, 77, 69) in
  let s3 = w32be(s2, 16, 4) in
  let s4 = w4(s3, 24, 65, 85, 84, 72) in
  let s5 = w32be(s4, 28, 2) in
  let s6 = w4(s5, 34, 65, 78, 78, 79) in
  let s7 = w32be(s6, 38, 3) in
  let s8 = build_comm(s7, 46, 18, 1, 2, 16, 64, 14, 172, 68) in
  let s9 = build_ssnd(s8, 72, 14, 0, 0) in
  rec_chk(parse_aiff(s9, 94), 4, 0);

fn t06(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 58, 0) in
  let s2 = build_ssnd(s1, 12, 12, 0, 0) in
  let s3 = build_comm(s2, 32, 18, 1, 2, 16, 64, 14, 172, 68) in
  rec_chk(parse_aiff(s3, 58), 5, 0);

fn t07(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 0, 16, 64, 14, 172, 68, 0), 54), 6, 0);

fn t08(s:ints) -> ints =
  rec_chk(parse_aiff(clear_buf(s), 11), 7, 1);

fn t09(s:ints) -> ints =
  let s1 = w4(build_std_aiff(clear_buf(s), 1, 2, 16, 64, 14, 172, 68, 4), 0, 82, 73, 70, 70) in
  rec_chk(parse_aiff(s1, 58), 8, 1);

fn t10(s:ints) -> ints =
  let s1 = w4(build_std_aiff(clear_buf(s), 1, 2, 16, 64, 14, 172, 68, 4), 8, 87, 65, 86, 69) in
  rec_chk(parse_aiff(s1, 58), 9, 3);

fn t11(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 2, 16, 64, 14, 172, 68, 4), 60), 10, 2);

fn t12(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 2, 16, 64, 14, 172, 68, 4), 56), 11, 2);

fn t13(s:ints) -> ints =
  let s1 = pset(build_std_aiff(clear_buf(s), 1, 2, 16, 64, 14, 172, 68, 4), 4, 128) in
  rec_chk(parse_aiff(s1, 58), 12, 2);

fn t14(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 42, 0) in
  let s2 = build_comm(s1, 12, 18, 1, 2, 16, 64, 14, 172, 68) in
  rec_chk(parse_aiff(s2, 42), 13, 4);

fn t15(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 58, 0) in
  let s2 = build_comm(s1, 12, 18, 1, 2, 16, 64, 14, 172, 68) in
  let s3 = build_ssnd(s2, 38, 20, 0, 0) in
  rec_chk(parse_aiff(s3, 58), 14, 5);

fn t16(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 71, 0) in
  let s2 = build_comm(s1, 12, 18, 1, 2, 16, 64, 14, 172, 68) in
  let s3 = build_ssnd(s2, 38, 12, 0, 0) in
  let s4 = w4(s3, 58, 78, 65, 77, 69) in
  let s5 = w32be(s4, 62, 5) in
  rec_chk(parse_aiff(s5, 71), 15, 6);

fn t17(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 84, 0) in
  let s2 = build_comm(s1, 12, 18, 1, 2, 16, 64, 14, 172, 68) in
  let s3 = build_comm(s2, 38, 18, 1, 2, 16, 64, 14, 172, 68) in
  let s4 = build_ssnd(s3, 64, 12, 0, 0) in
  rec_chk(parse_aiff(s4, 84), 16, 8);

fn t18(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 78, 0) in
  let s2 = build_comm(s1, 12, 18, 1, 2, 16, 64, 14, 172, 68) in
  let s3 = build_ssnd(s2, 38, 12, 0, 0) in
  let s4 = build_ssnd(s3, 58, 12, 0, 0) in
  rec_chk(parse_aiff(s4, 78), 17, 9);

fn t19(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 32, 0) in
  let s2 = build_ssnd(s1, 12, 12, 0, 0) in
  rec_chk(parse_aiff(s2, 32), 18, 10);

fn t20(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 38, 0) in
  let s2 = build_comm(s1, 12, 18, 1, 2, 16, 64, 14, 172, 68) in
  rec_chk(parse_aiff(s2, 38), 19, 11);

fn fill_junk_step(s:ints, i:int) -> ints =
  let off = 12 + i * 8 in
  let s1 = w4(s, off, 74, 85, 78, 75) in
  w32be(s1, off + 4, 0);

fn t21(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 212, 0) in
  let s2 = iterate(fill_junk_step, 25, s1) in
  rec_chk(parse_aiff(s2, 212), 20, 7);

// ---- Group B: COMM / SSND / Extended 80-bit sampleRate & Anti-Bomb (checks 22..43) ----

fn t22(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 4, 8, 64, 11, 250, 0, 4), 58), 21, 0);

fn t23(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 2, 2, 24, 64, 14, 187, 128, 12), 66), 22, 0);

fn t24(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 4, 1, 32, 64, 15, 187, 128, 16), 70), 23, 0);

fn t25(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 8, 1, 16, 64, 14, 172, 68, 16), 70), 24, 0);

fn t26(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 60, 0) in
  let s2 = build_comm(s1, 12, 18, 1, 2, 16, 64, 14, 172, 68) in
  let s3 = build_ssnd(s2, 38, 14, 2, 0) in
  rec_chk(parse_aiff(s3, 60), 25, 0);

fn t27(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 56, 0) in
  let s2 = build_comm(s1, 12, 16, 1, 2, 16, 64, 14, 172, 68) in
  let s3 = build_ssnd(s2, 36, 12, 0, 0) in
  rec_chk(parse_aiff(s3, 56), 26, 12);

fn t28(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 58, 1) in
  let s2 = build_comm(s1, 12, 18, 1, 2, 16, 64, 14, 172, 68) in
  let s3 = build_ssnd(s2, 38, 12, 0, 0) in
  rec_chk(parse_aiff(s3, 58), 27, 21);

fn t29(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 0, 2, 16, 64, 14, 172, 68, 4), 58), 28, 13);

fn t30(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 9, 2, 16, 64, 14, 172, 68, 36), 90), 29, 13);

fn t31(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 2, 12, 64, 14, 172, 68, 4), 58), 30, 14);

fn t32(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 2, 64, 64, 14, 172, 68, 16), 70), 31, 14);

fn t33(s:ints) -> ints =
  let s1 = pset(build_std_aiff(clear_buf(s), 1, 2, 16, 64, 14, 172, 68, 4), 22, 128) in
  rec_chk(parse_aiff(s1, 58), 32, 15);

fn t34(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 70000, 16, 64, 14, 172, 68, 4), 58), 33, 15);

fn t35(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 2, 16, 192, 14, 172, 68, 4), 58), 34, 16);

fn t36(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 2, 16, 0, 0, 172, 68, 4), 58), 35, 16);

fn t37(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 2, 16, 127, 255, 128, 0, 4), 58), 36, 16);

fn t38(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 2, 16, 64, 14, 44, 68, 4), 58), 37, 16);

fn t39(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 2, 16, 64, 10, 172, 68, 4), 58), 38, 16);

fn t40(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 1, 2, 16, 64, 17, 172, 68, 4), 58), 39, 16);

fn t41(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 50, 0) in
  let s2 = build_comm(s1, 12, 18, 1, 2, 16, 64, 14, 172, 68) in
  let s3 = build_ssnd(s2, 38, 4, 0, 0) in
  rec_chk(parse_aiff(s3, 50), 40, 17);

fn t42(s:ints) -> ints =
  let s1 = build_form_hdr(clear_buf(s), 58, 0) in
  let s2 = build_comm(s1, 12, 18, 1, 2, 16, 64, 14, 172, 68) in
  let s3 = build_ssnd(s2, 38, 12, 3, 2) in
  rec_chk(parse_aiff(s3, 58), 41, 18);

fn t43(s:ints) -> ints =
  rec_chk(parse_aiff(build_std_aiff(clear_buf(s), 2, 4, 16, 64, 14, 172, 68, 4), 58), 42, 19);

fn run_a(s:ints) -> ints =
  t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s))))))))))))))))))))));

fn finalize(s:ints) -> ints =
  let passed = ints_get(s, 16001, 0) in
  let a_ok = ints_get(s, 16004, 0) in
  let s1 = ints_set(s, 16000, passed == 43 ? 1 : 0) in
  let s2 = ints_set(s1, 16002, 43) in
  let s3 = ints_set(s2, 16005, (passed - a_ok) == 22 ? 1 : 0) in
  ints_set(s3, 16006, 1095321137);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
