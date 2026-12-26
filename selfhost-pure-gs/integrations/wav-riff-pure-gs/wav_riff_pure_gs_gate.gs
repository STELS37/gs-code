// Standalone Pure-GS Zero-Libc RIFF/WAVE Audio Container Security Guard Gate
//
// Standards:
//   - Microsoft/IBM RIFF/WAVE container ("RIFF" + LE32 size + "WAVE")
//   - Even 2-byte chunk padding alignment, chunk count cap <= 24
//   - fmt  validation (PCM=1 / IEEE_FLOAT=3, size 16/18/40, channels 1..8,
//     sample_rate 8000..192000, bits_per_sample 8/16/24/32, exact block_align/byte_rate)
//   - Exact data bounds & block_align divisibility, no duplicate fmt /data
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
//   s[16004] = framing_ok (1 = checks 1..21 PASS)
//   s[16005] = fmt_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1463899697 = 0x57415631 "WAV1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser error codes in s[2]:
//   0  = OK
//   1  = TRUNCATED
//   2  = BAD_RIFF_MAGIC
//   3  = BAD_WAVE_MAGIC
//   4  = RIFF_SIZE_OVERFLOW
//   5  = RIFF_SIZE_MISMATCH
//   6  = CHUNK_TRUNCATED
//   7  = CHUNK_SIZE_OVERFLOW
//   8  = CHUNK_CAP_EXCEEDED
//   9  = DUPLICATE_FMT
//   10 = DUPLICATE_DATA
//   11 = MISSING_FMT
//   12 = MISSING_DATA
//   13 = BAD_FMT_SIZE
//   14 = BAD_AUDIO_FORMAT
//   15 = BAD_CHANNELS
//   16 = BAD_SAMPLE_RATE
//   17 = BAD_BITS_PER_SAMPLE
//   18 = BAD_BLOCK_ALIGN
//   19 = BAD_BYTE_RATE
//   20 = DATA_UNALIGNED
//
// Layout:
//   s[2]        = last parser error code (0 = OK)
//   s[3]        = extracted audio_format
//   s[4]        = extracted channels
//   s[5]        = extracted sample_rate
//   s[6]        = extracted bits_per_sample
//   s[7]        = extracted chunk_count
//   s[8]        = extracted data_size
//   s[50]       = walk pos
//   s[51]       = walk err
//   s[52]       = walk done
//   s[53]       = walk chunk_count
//   s[54]       = walk fmt_seen (0/1)
//   s[55]       = walk fmt_off
//   s[56]       = walk fmt_size
//   s[57]       = walk data_seen (0/1)
//   s[58]       = walk data_size
//   s[59]       = group sum accumulator
//   s[100..599] = 500-byte RIFF/WAVE scratch buffer

// ---- Core linear buffer helpers (base 100) ----

fn pget(s:ints, off:int) -> int =
  ints_get(s, 100 + off, 0);

fn pset(s:ints, off:int, v:int) -> ints =
  ints_set(s, 100 + off, v);

fn clr_buf_step(s:ints, i:int) -> ints =
  ints_set(s, 100 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_buf_step, 500, s);

fn set_res(s:ints, err:int) -> ints =
  ints_set(s, 2, err);

fn u16le(s:ints, off:int) -> int =
  pget(s, off) + pget(s, off + 1) * 256;

fn u32le_safe(s:ints, off:int) -> int =
  // Caller checks pget(s, off + 3) < 128 to avoid bit-31 signed overflow
  pget(s, off) + pget(s, off + 1) * 256 + pget(s, off + 2) * 65536 + pget(s, off + 3) * 16777216;

// ---- Chunk Walker (single-level iterate, cap <= 24) ----

fn is_fmt_id(s:ints, off:int) -> int =
  (pget(s, off) == 102 && pget(s, off + 1) == 109 && pget(s, off + 2) == 116 && pget(s, off + 3) == 32) ? 1 : 0;

fn is_data_id(s:ints, off:int) -> int =
  (pget(s, off) == 100 && pget(s, off + 1) == 97 && pget(s, off + 2) == 116 && pget(s, off + 3) == 97) ? 1 : 0;

fn chunk_step_update(s:ints, pos:int, csize:int, padded:int, buf_len:int) -> ints =
  let is_f = is_fmt_id(s, pos) in
  let is_d = is_data_id(s, pos) in
  let f_seen = ints_get(s, 54, 0) in
  let d_seen = ints_get(s, 57, 0) in
  is_f == 1 && f_seen == 1 ? ints_set(s, 51, 9) :
  (is_d == 1 && d_seen == 1 ? ints_set(s, 51, 10) :
  let new_pos = pos + 8 + padded in
  let new_cnt = ints_get(s, 53, 0) + 1 in
  let s_base = ints_set(ints_set(ints_set(s, 50, new_pos), 53, new_cnt), 52, new_pos == buf_len ? 1 : 0) in
  is_f == 1 ?
    ints_set(ints_set(ints_set(s_base, 54, 1), 55, pos + 8), 56, csize) :
  (is_d == 1 ?
    ints_set(ints_set(s_base, 57, 1), 58, csize) :
  s_base));

fn chunk_walk_step(s:ints, i:int, buf_len:int) -> ints =
  ints_get(s, 51, 0) != 0 ? s :
  (ints_get(s, 52, 0) != 0 ? s :
  let pos = ints_get(s, 50, 0) in
  pos == buf_len ? ints_set(s, 52, 1) :
  (i >= 24 ? ints_set(s, 51, 8) :
  (pos + 8 > buf_len ? ints_set(s, 51, 6) :
  (pget(s, pos + 7) >= 128 ? ints_set(s, 51, 7) :
  let csize = u32le_safe(s, pos + 4) in
  let padded = csize + (csize % 2) in
  (padded < csize || pos + 8 + padded > buf_len ? ints_set(s, 51, 6) :
  chunk_step_update(s, pos, csize, padded, buf_len))))));

// ---- fmt  & data Semantic Verifier ----

fn verify_fmt_and_data(s:ints) -> ints =
  let werr = ints_get(s, 51, 0) in
  werr != 0 ? set_res(s, werr) :
  (ints_get(s, 52, 0) == 0 ? set_res(s, 8) :
  (ints_get(s, 54, 0) == 0 ? set_res(s, 11) :
  (ints_get(s, 57, 0) == 0 ? set_res(s, 12) :
  let foff = ints_get(s, 55, 0) in
  let fsize = ints_get(s, 56, 0) in
  let dsize = ints_get(s, 58, 0) in
  let ccnt = ints_get(s, 53, 0) in
  (fsize != 16 && fsize != 18 && fsize != 40 ? set_res(s, 13) :
  let afmt = u16le(s, foff) in
  let ch = u16le(s, foff + 2) in
  let sr_hi = pget(s, foff + 7) in
  let br_hi = pget(s, foff + 11) in
  (afmt != 1 && afmt != 3 ? set_res(s, 14) :
  (ch < 1 || ch > 8 ? set_res(s, 15) :
  (sr_hi >= 128 ? set_res(s, 16) :
  let sr = u32le_safe(s, foff + 4) in
  (sr < 8000 || sr > 192000 ? set_res(s, 16) :
  let bps = u16le(s, foff + 14) in
  (bps != 8 && bps != 16 && bps != 24 && bps != 32 ? set_res(s, 17) :
  let exp_align = ch * (bps / 8) in
  let balign = u16le(s, foff + 12) in
  (balign != exp_align ? set_res(s, 18) :
  (br_hi >= 128 ? set_res(s, 19) :
  let brate = u32le_safe(s, foff + 8) in
  let exp_brate = sr * balign in
  (brate != exp_brate ? set_res(s, 19) :
  (dsize % balign != 0 ? set_res(s, 20) :
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    2, 0),
    3, afmt),
    4, ch),
    5, sr),
    6, bps),
    7, ccnt),
    8, dsize))))))))))))));

// ---- Top-level RIFF/WAVE Verifier ----

fn verify_wav(s:ints, buf_len:int) -> ints =
  buf_len < 12 ? set_res(s, 1) :
  let riff_ok = (pget(s, 0) == 82 && pget(s, 1) == 73 && pget(s, 2) == 70 && pget(s, 3) == 70) ? 1 : 0 in
  let wave_ok = (pget(s, 8) == 87 && pget(s, 9) == 65 && pget(s, 10) == 86 && pget(s, 11) == 69) ? 1 : 0 in
  riff_ok == 0 ? set_res(s, 2) :
  (wave_ok == 0 ? set_res(s, 3) :
  (pget(s, 7) >= 128 ? set_res(s, 4) :
  let rsize = u32le_safe(s, 4) in
  (8 + rsize != buf_len ? set_res(s, 5) :
  let s_init = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s, 50, 12), 51, 0), 52, 0), 53, 0), 54, 0), 55, 0), 56, 0), 57, 0), 58, 0) in
  verify_fmt_and_data(iterate(chunk_walk_step, 25, s_init, buf_len)))));

// ---- Test Packet Builders ----

fn write_u16le(s:ints, off:int, v:int) -> ints =
  pset(pset(s, off, v % 256), off + 1, (v / 256) % 256);

fn write_u32le(s:ints, off:int, v:int) -> ints =
  pset(pset(pset(pset(
    s,
    off, v % 256),
    off + 1, (v / 256) % 256),
    off + 2, (v / 65536) % 256),
    off + 3, (v / 16777216) % 256);

fn write_fourcc(s:ints, off:int, a:int, b:int, c:int, d:int) -> ints =
  pset(pset(pset(pset(s, off, a), off + 1, b), off + 2, c), off + 3, d);

fn build_wav(s:ints, afmt:int, ch:int, sr:int, bps:int, dsize:int) -> ints =
  // "RIFF" + (36 + dsize) + "WAVE" + "fmt " + 16 + fmt + "data" + dsize
  let balign = ch * (bps / 8) in
  let brate = sr * balign in
  let rsize = 36 + dsize + (dsize % 2) in
  write_u32le(
    write_fourcc(
      write_u16le(
        write_u16le(
          write_u32le(
            write_u32le(
              write_u16le(
                write_u16le(
                  write_u32le(
                    write_fourcc(
                      write_fourcc(
                        write_u32le(
                          write_fourcc(clear_buf(s), 0, 82, 73, 70, 70),
                          4, rsize),
                        8, 87, 65, 86, 69),
                      12, 102, 109, 116, 32),
                    16, 16),
                  20, afmt),
                22, ch),
              24, sr),
            28, brate),
          32, balign),
        34, bps),
      36, 100, 97, 116, 97),
    40, dsize);

fn add_junk_step(s:ints, i:int, base:int) -> ints =
  // Each "JUNK" chunk with size 0 takes 8 bytes
  write_u32le(write_fourcc(s, base + i * 8, 74, 85, 78, 75), base + i * 8 + 4, 0);

fn build_wav_with_junks(s:ints, n_junk:int) -> ints =
  // Valid fmt (16B @12..35) + n_junk (8B each @36..) + data (0B)
  let data_off = 36 + n_junk * 8 in
  let buf_len = data_off + 8 in
  let rsize = buf_len - 8 in
  write_u32le(
    write_fourcc(
      iterate(add_junk_step, n_junk, write_u32le(build_wav(s, 1, 2, 48000, 16, 0), 4, rsize), 36),
      data_off, 100, 97, 116, 97),
    data_off + 4, 0);

fn build_wav_fmt_size(s:ints, fsize:int) -> ints =
  let data_off = 20 + fsize in
  let rsize = data_off + 8 - 8 in
  write_u32le(
    write_fourcc(
      write_u32le(
        write_u32le(build_wav(s, 1, 1, 44100, 16, 0), 4, rsize),
        16, fsize),
      data_off, 100, 97, 116, 97),
    data_off + 4, 0);

// ---- Test recording helpers (strict single-use s:ints) ----

fn rec_check(s:ints, id:int, expected_err:int) -> ints =
  let ok = ints_get(s, 2, 0) == expected_err ? 1 : 0 in
  let prev_pass = ints_get(s, 16001, 0) in
  let prev_first = ints_get(s, 16003, 0) in
  let new_first = ok == 1 ? prev_first : (prev_first == 0 ? id : prev_first) in
  ints_set(ints_set(ints_set(s, 4095 + id, ok), 16001, prev_pass + ok), 16003, new_first);

fn rec_slot_eq(s:ints, id:int, slot:int, expected:int) -> ints =
  let ok = (ints_get(s, 2, 0) == 0 ? (ints_get(s, slot, 0) == expected ? 1 : 0) : 0) in
  let prev_pass = ints_get(s, 16001, 0) in
  let prev_first = ints_get(s, 16003, 0) in
  let new_first = ok == 1 ? prev_first : (prev_first == 0 ? id : prev_first) in
  ints_set(ints_set(ints_set(s, 4095 + id, ok), 16001, prev_pass + ok), 16003, new_first);

// ---- Checks 1..21: RIFF/WAVE Framing, Chunk Walker, Alignment, Duplicates ----

fn run_framing_checks_1(s:ints) -> ints =
  // 1. Valid PCM stereo 44100 Hz 16-bit, data=40 B
  let s1 = rec_check(verify_wav(build_wav(s, 1, 2, 44100, 16, 40), 84), 1, 0) in
  // 2. Valid IEEE_FLOAT mono 48000 Hz 32-bit, data=16 B
  let s2 = rec_check(verify_wav(build_wav(s1, 3, 1, 48000, 32, 16), 60), 2, 0) in
  // 3. Valid PCM 8-ch 192000 Hz 24-bit, data=48 B
  let s3 = rec_check(verify_wav(build_wav(s2, 1, 8, 192000, 24, 48), 92), 3, 0) in
  // 4. Valid PCM mono 8000 Hz 8-bit, odd data=5 B + 1 pad byte (buf=50)
  let s4 = rec_check(verify_wav(build_wav(s3, 1, 1, 8000, 8, 5), 50), 4, 0) in
  // 5. Extract sample_rate=44100
  let s5 = rec_slot_eq(verify_wav(build_wav(s4, 1, 2, 44100, 16, 40), 84), 5, 5, 44100) in
  // 6. Extract channels=2
  let s6 = rec_slot_eq(verify_wav(build_wav(s5, 1, 2, 44100, 16, 40), 84), 6, 4, 2) in
  // 7. Extract bits_per_sample=24
  rec_slot_eq(verify_wav(build_wav(s6, 1, 2, 48000, 24, 12), 56), 7, 6, 24);

fn run_framing_checks_2(s:ints) -> ints =
  // 8. Valid fmt_size=18
  let s1 = rec_check(verify_wav(build_wav_fmt_size(s, 18), 46), 8, 0) in
  // 9. Valid fmt_size=40 (WAVE_FORMAT_EXTENSIBLE container size)
  let s2 = rec_check(verify_wav(build_wav_fmt_size(s1, 40), 68), 9, 0) in
  // 10. Valid 24 total chunks (1 fmt + 22 JUNK + 1 data) -> exact cap
  let s3 = rec_slot_eq(verify_wav(build_wav_with_junks(s2, 22), 220), 10, 7, 24) in
  // 11. Reject truncated header (< 12 B) -> err 1
  let s4 = rec_check(verify_wav(build_wav(s3, 1, 2, 44100, 16, 0), 11), 11, 1) in
  // 12. Reject bad "RIFF" magic -> err 2
  let s5 = rec_check(verify_wav(pset(build_wav(s4, 1, 2, 44100, 16, 0), 0, 88), 44), 12, 2) in
  // 13. Reject bad "WAVE" magic -> err 3
  let s6 = rec_check(verify_wav(pset(build_wav(s5, 1, 2, 44100, 16, 0), 8, 88), 44), 13, 3) in
  // 14. Reject RIFF size bit-31 overflow (byte 7 = 128) -> err 4
  rec_check(verify_wav(pset(build_wav(s6, 1, 2, 44100, 16, 0), 7, 128), 44), 14, 4);

fn run_framing_checks_3(s:ints) -> ints =
  // 15. Reject RIFF size mismatch (trailing garbage: buf=48, riff_size=36) -> err 5
  let s1 = rec_check(verify_wav(build_wav(s, 1, 2, 44100, 16, 0), 48), 15, 5) in
  // 16. Reject RIFF size mismatch (truncated: buf=40, riff_size=36) -> err 5
  let s2 = rec_check(verify_wav(build_wav(s1, 1, 2, 44100, 16, 0), 40), 16, 5) in
  // 17. Reject chunk truncated (data claims 16B, only 4B present, riff_size=40) -> err 6
  let s3 = rec_check(verify_wav(write_u32le(write_u32le(build_wav(s2, 1, 2, 44100, 16, 0), 4, 40), 40, 16), 48), 17, 6) in
  // 18. Reject chunk size bit-31 overflow (byte 43 = 128) -> err 7
  let s4 = rec_check(verify_wav(pset(build_wav(s3, 1, 2, 44100, 16, 0), 43, 128), 44), 18, 7) in
  // 19. Reject 25 chunks (1 fmt + 23 JUNK + 1 data > 24 cap) -> err 8
  let s5 = rec_check(verify_wav(build_wav_with_junks(s4, 23), 228), 19, 8) in
  // 20. Reject duplicate "fmt " chunk -> err 9
  let s6 = rec_check(verify_wav(write_fourcc(build_wav(s5, 1, 2, 44100, 16, 0), 36, 102, 109, 116, 32), 44), 20, 9) in
  // 21. Reject duplicate "data" chunk (replace fmt+data+data) -> err 10
  rec_check(verify_wav(write_u32le(write_fourcc(write_u32le(build_wav(s6, 1, 2, 44100, 16, 0), 4, 44), 44, 100, 97, 116, 97), 48, 0), 52), 21, 10);

// ---- Checks 22..42: Missing Chunks, fmt  Fields, Sanity & Alignment Guards ----

fn run_fmt_checks_1(s:ints) -> ints =
  // 22. Reject missing "fmt " chunk (only "data") -> err 11
  let s1 = rec_check(verify_wav(write_fourcc(build_wav(s, 1, 2, 44100, 16, 0), 12, 74, 85, 78, 75), 44), 22, 11) in
  // 23. Reject missing "data" chunk (only "fmt ") -> err 12
  let s2 = rec_check(verify_wav(write_fourcc(build_wav(s1, 1, 2, 44100, 16, 0), 36, 74, 85, 78, 75), 44), 23, 12) in
  // 24. Reject bad fmt_size=14 -> err 13
  let s3 = rec_check(verify_wav(build_wav_fmt_size(s2, 14), 42), 24, 13) in
  // 25. Reject bad fmt_size=20 -> err 13
  let s4 = rec_check(verify_wav(build_wav_fmt_size(s3, 20), 48), 25, 13) in
  // 26. Reject bad audio_format=2 (ADPCM) -> err 14
  let s5 = rec_check(verify_wav(build_wav(s4, 2, 2, 44100, 16, 0), 44), 26, 14) in
  // 27. Reject bad audio_format=6 (A-law) -> err 14
  let s6 = rec_check(verify_wav(build_wav(s5, 6, 2, 44100, 16, 0), 44), 27, 14) in
  // 28. Reject channels=0 -> err 15
  rec_check(verify_wav(write_u16le(build_wav(s6, 1, 1, 44100, 16, 0), 22, 0), 44), 28, 15);

fn run_fmt_checks_2(s:ints) -> ints =
  // 29. Reject channels=9 (> 8) -> err 15
  let s1 = rec_check(verify_wav(build_wav(s, 1, 9, 44100, 16, 0), 44), 29, 15) in
  // 30. Reject sample_rate=7999 (< 8000) -> err 16
  let s2 = rec_check(verify_wav(build_wav(s1, 1, 1, 7999, 16, 0), 44), 30, 16) in
  // 31. Reject sample_rate=192001 (> 192000) -> err 16
  let s3 = rec_check(verify_wav(build_wav(s2, 1, 1, 192001, 16, 0), 44), 31, 16) in
  // 32. Reject sample_rate bit-31 overflow (byte 27 = 128) -> err 16
  let s4 = rec_check(verify_wav(pset(build_wav(s3, 1, 1, 44100, 16, 0), 27, 128), 44), 32, 16) in
  // 33. Reject bits_per_sample=12 -> err 17
  let s5 = rec_check(verify_wav(write_u16le(build_wav(s4, 1, 1, 44100, 16, 0), 34, 12), 44), 33, 17) in
  // 34. Reject bits_per_sample=64 -> err 17
  let s6 = rec_check(verify_wav(write_u16le(build_wav(s5, 1, 1, 44100, 16, 0), 34, 64), 44), 34, 17) in
  // 35. Reject bad block_align (wrong value 5 instead of 4) -> err 18
  rec_check(verify_wav(write_u16le(build_wav(s6, 1, 2, 44100, 16, 0), 32, 5), 44), 35, 18);

fn run_fmt_checks_3(s:ints) -> ints =
  // 36. Reject bad byte_rate (off by 1) -> err 19
  let s1 = rec_check(verify_wav(write_u32le(build_wav(s, 1, 2, 44100, 16, 0), 28, 176401), 44), 36, 19) in
  // 37. Reject byte_rate bit-31 overflow (byte 31 = 128) -> err 19
  let s2 = rec_check(verify_wav(pset(build_wav(s1, 1, 2, 44100, 16, 0), 31, 128), 44), 37, 19) in
  // 38. Reject data_size not divisible by block_align (stereo 16-bit align=4, data=6) -> err 20
  let s3 = rec_check(verify_wav(build_wav(s2, 1, 2, 44100, 16, 6), 50), 38, 20) in
  // 39. Reject odd data_size not divisible by block_align (mono 16-bit align=2, data=3+pad) -> err 20
  let s4 = rec_check(verify_wav(build_wav(s3, 1, 1, 44100, 16, 3), 48), 39, 20) in
  // 40. Valid audio_format extraction (IEEE_FLOAT = 3)
  let s5 = rec_slot_eq(verify_wav(build_wav(s4, 3, 2, 48000, 32, 16), 60), 40, 3, 3) in
  // 41. Valid data_size extraction (24 B)
  let s6 = rec_slot_eq(verify_wav(build_wav(s5, 1, 2, 48000, 24, 24), 68), 41, 8, 24) in
  // 42. Valid odd-byte chunk padding (mono 8-bit data=1 + 1 pad = 46 B total, dsize=1)
  rec_slot_eq(verify_wav(build_wav(s6, 1, 1, 8000, 8, 1), 46), 42, 8, 1);

// ---- Summary finalizer ----

fn sum_group(s:ints, i:int, base:int) -> ints =
  ints_set(s, 59, ints_get(s, 59, 0) + ints_get(s, base + i, 0));

fn finalize_after_fmt(s:ints, framing_ok:int) -> ints =
  let fmt_ok = ints_get(s, 59, 0) == 21 ? 1 : 0 in
  let passed = ints_get(s, 16001, 0) in
  let overall = passed == 42 ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    16000, overall),
    16002, 42),
    16004, framing_ok),
    16005, fmt_ok),
    16006, 1463899697);

fn finalize_after_framing(s:ints) -> ints =
  let framing_ok = ints_get(s, 59, 0) == 21 ? 1 : 0 in
  finalize_after_fmt(iterate(sum_group, 21, ints_set(s, 59, 0), 4117), framing_ok);

fn finalize(s:ints) -> ints =
  finalize_after_framing(iterate(sum_group, 21, ints_set(s, 59, 0), 4096));

fn main(s:ints) -> ints =
  finalize(
    run_fmt_checks_3(
      run_fmt_checks_2(
        run_fmt_checks_1(
          run_framing_checks_3(
            run_framing_checks_2(
              run_framing_checks_1(
                ints_set(ints_set(ints_set(s, 16001, 0), 16002, 42), 16003, 0)
              )
            )
          )
        )
      )
    )
  );
