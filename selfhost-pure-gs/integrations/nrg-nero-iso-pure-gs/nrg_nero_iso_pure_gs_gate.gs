// nrg_nero_iso_pure_gs_gate.gs
// Pure-GS zero-libc Nero Burning ROM (.nrg) v1/v2 footer & chunk directory validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 signed i32 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x4E524735 ("NRG5")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   10 + idx*3 .. +2: (ok, expected, got) for idx in 0..43
//   500: last err code
//   501: input buf_len
//   502: input mode (1=v1 NERO 8B footer, 2=v2 NER5 12B footer)
//   503: input n_chunks (0..16)
//   504: byte-range scan err
//   505: chunk scan err
//   506: chunk cur_off
//   507: chunk saw_end (0 or 1)
//   508: footer_offset
//   2000..2011: footer bytes (8B for v1, 12B for v2)
//   2016..2143: up to 16 x 8B chunk headers (4B ASCII tag + 4B BE32 size)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

// Error codes:
//   0 = ERR_OK
//   1 = ERR_VERSION
//   2 = ERR_LEN_SHORT
//   3 = ERR_LEN_OVER
//   4 = ERR_BYTE_RANGE
//   5 = ERR_MAGIC
//   6 = ERR_OFF_HI
//   7 = ERR_OFF_OVF
//   8 = ERR_OFF_OOB
//   9 = ERR_CHUNK_TAG
//  10 = ERR_CHUNK_OVF
//  11 = ERR_CHUNK_BOUNDS
//  12 = ERR_END_SIZE
//  13 = ERR_NO_END

fn be32_safe(s: ints, base: int) -> int =
    let b0 = r(s, base) in
    let b1 = r(s, base + 1) in
    let b2 = r(s, base + 2) in
    let b3 = r(s, base + 3) in
    (b0 >= 128) ? -1 : (b0 * 16777216 + b1 * 65536 + b2 * 256 + b3);

fn is_end_tag(s: ints, base: int) -> int =
    let c0 = r(s, base) in
    let c1 = r(s, base + 1) in
    let c2 = r(s, base + 2) in
    let c3 = r(s, base + 3) in
    (c0 == 69 && c1 == 78 && c2 == 68 && c3 == 33) ? 1 : 0; // "END!"

fn is_allowed_tag(s: ints, base: int) -> int =
    let c0 = r(s, base) in
    let c1 = r(s, base + 1) in
    let c2 = r(s, base + 2) in
    let c3 = r(s, base + 3) in
    ((c0 == 67 && c1 == 85 && c2 == 69 && c3 == 88) || // CUEX
     (c0 == 67 && c1 == 85 && c2 == 69 && c3 == 83) || // CUES
     (c0 == 68 && c1 == 65 && c2 == 79 && c3 == 88) || // DAOX
     (c0 == 68 && c1 == 65 && c2 == 79 && c3 == 73) || // DAOI
     (c0 == 83 && c1 == 73 && c2 == 78 && c3 == 70) || // SINF
     (c0 == 69 && c1 == 84 && c2 == 78 && c3 == 70) || // ETNF
     (c0 == 69 && c1 == 84 && c2 == 78 && c3 == 50) || // ETN2
     (c0 == 77 && c1 == 84 && c2 == 89 && c3 == 80) || // MTYP
     (c0 == 67 && c1 == 68 && c2 == 84 && c3 == 88) || // CDTX
     (c0 == 69 && c1 == 78 && c2 == 68 && c3 == 33)) ? 1 : 0; // END!

fn check_byte_range_step(s: ints, i: int, _p: int) -> ints =
    let err = r(s, 504) in
    let b = r(s, 2000 + i) in
    let bad = (b < 0 || b > 255) ? 1 : 0 in
    w(s, 504, (err != 0) ? err : ((bad != 0) ? 4 : 0));

fn check_chunk_step(s: ints, i: int, n_chunks: int) -> ints =
    let err = r(s, 505) in
    let cur = r(s, 506) in
    let saw_end = r(s, 507) in
    let foff = r(s, 508) in
    let base = 2016 + i * 8 in
    let active = (i < n_chunks && err == 0 && saw_end == 0) ? 1 : 0 in
    let tag_ok = is_allowed_tag(s, base) in
    let is_end = is_end_tag(s, base) in
    let sz = be32_safe(s, base + 4) in
    let rem = foff - cur in
    let step_err =
        (active == 0) ? 0 :
        ((tag_ok == 0) ? 9 :
         ((sz < 0) ? 10 :
          ((rem < 8 || sz > rem - 8) ? 11 :
           ((is_end == 1 && sz != 0) ? 12 : 0)))) in
    let next_err = (err != 0) ? err : step_err in
    let next_end = (active == 1 && step_err == 0 && is_end == 1) ? 1 : saw_end in
    let next_cur = (active == 1 && step_err == 0) ? (cur + 8 + sz) : cur in
    let s1 = w(s, 505, next_err) in
    let s2 = w(s1, 506, next_cur) in
    w(s2, 507, next_end);

fn validate_nrg(s: ints) -> ints =
    let buf_len = r(s, 501) in
    let mode = r(s, 502) in
    let n_chunks = r(s, 503) in
    let flen = (mode == 1) ? 8 : ((mode == 2) ? 12 : 0) in
    let foff = buf_len - flen in

    let s1 = w(s, 504, 0) in
    let s2 = iterate(check_byte_range_step, 144, s1, 0) in
    let range_err = r(s2, 504) in

    let m0 = r(s2, 2000) in
    let m1 = r(s2, 2001) in
    let m2 = r(s2, 2002) in
    let m3 = r(s2, 2003) in
    let magic_ok =
        ((mode == 1 && m0 == 78 && m1 == 69 && m2 == 82 && m3 == 79) || // "NERO"
         (mode == 2 && m0 == 78 && m1 == 69 && m2 == 82 && m3 == 53)) ? 1 : 0 in // "NER5"

    let hi0 = r(s2, 2004) in
    let hi1 = r(s2, 2005) in
    let hi2 = r(s2, 2006) in
    let hi3 = r(s2, 2007) in
    let hi_bad = (mode == 2 && (hi0 != 0 || hi1 != 0 || hi2 != 0 || hi3 != 0)) ? 1 : 0 in
    let chunk_off = (mode == 1) ? be32_safe(s2, 2004) : be32_safe(s2, 2008) in

    let s3 = w(s2, 505, 0) in
    let s4 = w(s3, 506, chunk_off) in
    let s5 = w(s4, 507, 0) in
    let s6 = w(s5, 508, foff) in
    let s7 = iterate(check_chunk_step, 16, s6, n_chunks) in
    let chunk_err = r(s7, 505) in
    let saw_end = r(s7, 507) in

    let err =
        (mode != 1 && mode != 2) ? 1 :
        ((buf_len < flen + 8) ? 2 :
         ((buf_len > 134217728) ? 3 :
          ((range_err != 0) ? range_err :
           ((magic_ok == 0) ? 5 :
            ((hi_bad == 1) ? 6 :
             ((chunk_off < 0) ? 7 :
              ((chunk_off >= foff) ? 8 :
               ((chunk_err != 0) ? chunk_err :
                ((saw_end == 0) ? 13 : 0))))))))) in
    w(s7, 500, err);

fn zero_buf_step(s: ints, i: int, _p: int) -> ints =
    w(s, 2000 + i, 0);

fn wtag(s: ints, idx: int, c0: int, c1: int, c2: int, c3: int, b0: int, b1: int, b2: int, b3: int) -> ints =
    let base = 2016 + idx * 8 in
    let s1 = w(s, base, c0) in
    let s2 = w(s1, base + 1, c1) in
    let s3 = w(s2, base + 2, c2) in
    let s4 = w(s3, base + 3, c3) in
    let s5 = w(s4, base + 4, b0) in
    let s6 = w(s5, base + 5, b1) in
    let s7 = w(s6, base + 6, b2) in
    w(s7, base + 7, b3);

fn wend(s: ints, idx: int) -> ints =
    wtag(s, idx, 69, 78, 68, 33, 0, 0, 0, 0); // "END!", 0

// Seed valid v2 NER5 .nrg: buf_len=4096, chunk_off=2048, chunks=[CUEX(32), DAOX(64), END!(0)]
fn seed_valid_v2(s: ints) -> ints =
    let s0 = iterate(zero_buf_step, 144, s, 0) in
    let s1 = w(s0, 501, 4096) in
    let s2 = w(s1, 502, 2) in
    let s3 = w(s2, 503, 3) in
    let s4 = w(w(w(w(s3, 2000, 78), 2001, 69), 2002, 82), 2003, 53) in // "NER5"
    let s5 = w(w(s4, 2010, 8), 2011, 0) in // chunk_off = 2048 (0x800)
    let s6 = wtag(s5, 0, 67, 85, 69, 88, 0, 0, 0, 32) in // CUEX, 32
    let s7 = wtag(s6, 1, 68, 65, 79, 88, 0, 0, 0, 64) in // DAOX, 64
    wend(s7, 2);

// Seed valid v1 NERO .nrg: buf_len=4096, chunk_off=2048, chunks=[CUES(32), END!(0)]
fn seed_valid_v1(s: ints) -> ints =
    let s0 = iterate(zero_buf_step, 144, s, 0) in
    let s1 = w(s0, 501, 4096) in
    let s2 = w(s1, 502, 1) in
    let s3 = w(s2, 503, 2) in
    let s4 = w(w(w(w(s3, 2000, 78), 2001, 69), 2002, 82), 2003, 79) in // "NERO"
    let s5 = w(w(s4, 2006, 8), 2007, 0) in // chunk_off = 2048 (0x800)
    let s6 = wtag(s5, 0, 67, 85, 69, 83, 0, 0, 0, 32) in // CUES, 32
    wend(s6, 1);

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let s1 = validate_nrg(s) in
    let got = r(s1, 500) in
    let base = 10 + idx * 3 in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let g2 = r(s3, base + 2) in
    let e2 = r(s3, base + 1) in
    w(s3, base, (g2 == e2) ? 1 : 0);

fn run_valid_tests(s: ints) -> ints =
    let s0 = record_case(seed_valid_v2(s), 0, 0) in
    let s1 = record_case(seed_valid_v1(s0), 1, 0) in
    let s2 = record_case(w(wtag(seed_valid_v2(s1), 0, 68, 65, 79, 73, 0, 0, 0, 16), 503, 3), 2, 0) in // DAOI
    let s3 = record_case(wtag(seed_valid_v2(s2), 0, 83, 73, 78, 70, 0, 0, 0, 4), 3, 0) in             // SINF
    let s4 = record_case(wtag(seed_valid_v2(s3), 0, 69, 84, 78, 70, 0, 0, 0, 20), 4, 0) in            // ETNF
    let s5 = record_case(wtag(seed_valid_v2(s4), 0, 69, 84, 78, 50, 0, 0, 0, 32), 5, 0) in            // ETN2
    let s6 = record_case(wtag(seed_valid_v2(s5), 0, 77, 84, 89, 80, 0, 0, 0, 4), 6, 0) in             // MTYP
    let s7 = record_case(wtag(seed_valid_v2(s6), 0, 67, 68, 84, 88, 0, 0, 0, 18), 7, 0) in            // CDTX
    // 8: only END! chunk (minimal v2, buf_len=20, chunk_off=0)
    let s8a = w(w(w(w(seed_valid_v2(s7), 501, 20), 503, 1), 2010, 0), 2011, 0) in
    let s8 = record_case(wend(s8a, 0), 8, 0) in
    // 9: max 128 MiB buf_len
    record_case(w(seed_valid_v2(s8), 501, 134217728), 9, 0);

fn run_ver_len_range_magic(s: ints) -> ints =
    let s10 = record_case(w(seed_valid_v2(s), 502, 0), 10, 1) in
    let s11 = record_case(w(seed_valid_v2(s10), 502, 3), 11, 1) in
    let s12 = record_case(w(seed_valid_v2(s11), 501, 19), 12, 2) in
    let s13 = record_case(w(seed_valid_v1(s12), 501, 15), 13, 2) in
    let s14 = record_case(w(seed_valid_v2(s13), 501, 134217729), 14, 3) in
    let s15 = record_case(w(seed_valid_v2(s14), 2000, 256), 15, 4) in
    let s16 = record_case(w(seed_valid_v2(s15), 2016, -1), 16, 4) in
    let s17 = record_case(w(seed_valid_v2(s16), 2003, 79), 17, 5) in // "NERO" in v2 mode
    let s18 = record_case(w(seed_valid_v1(s17), 2003, 53), 18, 5) in // "NER5" in v1 mode
    let s19 = record_case(w(seed_valid_v2(s18), 2000, 88), 19, 5) in
    record_case(w(seed_valid_v1(s19), 2001, 88), 20, 5);

fn run_offset_tests(s: ints) -> ints =
    let s21 = record_case(w(seed_valid_v2(s), 2004, 1), 21, 6) in
    let s22 = record_case(w(seed_valid_v2(s21), 2007, 1), 22, 6) in
    let s23 = record_case(w(seed_valid_v2(s22), 2008, 128), 23, 7) in
    let s24 = record_case(w(seed_valid_v1(s23), 2004, 128), 24, 7) in
    let s25 = record_case(w(w(seed_valid_v2(s24), 2010, 16), 2011, 0), 25, 8) in // off=4096 >= foff=4084
    let s26a = w(w(seed_valid_v2(s25), 2010, 15), 2011, 244) in                 // off=4084 == foff
    let s26 = record_case(s26a, 26, 8) in
    let s27a = w(w(seed_valid_v1(s26), 2006, 16), 2007, 0) in                   // off=4096 >= foff=4088
    record_case(s27a, 27, 8);

fn run_chunk_tests(s: ints) -> ints =
    let s28 = record_case(wtag(seed_valid_v2(s), 0, 66, 65, 68, 33, 0, 0, 0, 4), 28, 9) in     // "BAD!"
    let s29 = record_case(wtag(seed_valid_v2(s28), 0, 0, 0, 0, 0, 0, 0, 0, 0), 29, 9) in
    let s30 = record_case(wtag(seed_valid_v2(s29), 1, 88, 88, 88, 88, 0, 0, 0, 8), 30, 9) in
    let s31 = record_case(wtag(seed_valid_v2(s30), 0, 67, 85, 69, 88, 128, 0, 0, 0), 31, 10) in // size ovf
    let s32 = record_case(wtag(seed_valid_v2(s31), 1, 68, 65, 79, 88, 255, 0, 0, 0), 32, 10) in
    let s33 = record_case(wtag(seed_valid_v2(s32), 0, 67, 85, 69, 88, 0, 1, 0, 0), 33, 11) in   // bounds
    let s34 = record_case(wtag(seed_valid_v2(s33), 1, 68, 65, 79, 88, 0, 0, 8, 0), 34, 11) in   // bounds
    let s35 = record_case(wtag(seed_valid_v2(s34), 2, 69, 78, 68, 33, 0, 0, 0, 1), 35, 12) in   // END! size=1
    let s36 = record_case(wtag(seed_valid_v2(s35), 2, 69, 78, 68, 33, 0, 0, 0, 16), 36, 12) in  // END! size=16
    let s37 = record_case(w(seed_valid_v2(s36), 503, 2), 37, 13) in                             // missing END!
    let s38 = record_case(w(seed_valid_v2(s37), 503, 0), 38, 13) in                             // 0 chunks
    // 39: valid exact fit ending right at footer_offset (buf_len=2048+8+32+8+64+8+12=2180)
    let s39 = record_case(w(seed_valid_v2(s38), 501, 2180), 39, 0) in
    // 40: 1 byte short of footer_offset (buf_len=2179) -> ERR_CHUNK_BOUNDS(11)
    let s40 = record_case(w(seed_valid_v2(s39), 501, 2179), 40, 11) in
    // 41: valid v1 minimal (buf_len=16, chunk_off=0, END!)
    let s41a = w(w(w(w(seed_valid_v1(s40), 501, 16), 503, 1), 2006, 0), 2007, 0) in
    let s41 = record_case(wend(s41a, 0), 41, 0) in
    // 42: valid v2 with chunk_off=0
    let s42 = record_case(w(w(seed_valid_v2(s41), 2010, 0), 2011, 0), 42, 0) in
    // 43: v2 with 0-byte CUEX payload before END!
    record_case(wtag(seed_valid_v2(s42), 0, 67, 85, 69, 88, 0, 0, 0, 0), 43, 0);

fn tally_step(s: ints, i: int, _p: int) -> ints =
    let ok = r(s, 10 + i * 3) in
    let pass = r(s, 1) in
    let fail = r(s, 2) in
    let s1 = w(s, 1, pass + ((ok == 1) ? 1 : 0)) in
    w(s1, 2, fail + ((ok == 1) ? 0 : 1));

fn finalize_summary(s: ints, total: int) -> ints =
    let s0 = w(s, 0, 1314015029) in // 0x4E524735 ("NRG5")
    let s1 = w(s0, 1, 0) in
    let s2 = w(s1, 2, 0) in
    let s3 = w(s2, 3, total) in
    let s4 = iterate(tally_step, total, s3, 0) in
    let pass = r(s4, 1) in
    let fail = r(s4, 2) in
    w(s4, 4, (pass == total && fail == 0) ? 1 : 0);

fn main(s: ints) -> ints =
    let s1 = run_valid_tests(s) in
    let s2 = run_ver_len_range_magic(s1) in
    let s3 = run_offset_tests(s2) in
    let s4 = run_chunk_tests(s3) in
    finalize_summary(s4, 44);
