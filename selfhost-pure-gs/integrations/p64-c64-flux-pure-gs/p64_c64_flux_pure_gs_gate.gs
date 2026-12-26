// p64_c64_flux_pure_gs_gate.gs
// Pure-GS zero-libc Commodore 64 .p64 (P64-1541) flux disk image
// header & chunk framing validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x50363447 ("P64G")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   10 + idx*3 .. +2: (ok, expected, got) for idx in 0..43
//   500: last err code
//   501: last parsed version
//   502: last parsed flags
//   503: last parsed data_size
//   504: last chunk count (including DONE)
//   505: walk pos
//   506: walk done (0/1)
//   507: walk err
//   508: walk chunks
//   509: byte-range scan err
//   510: input buf_len
//   511: htp_count
//   2000..2255: input bytes

// Error codes:
//   0 = OK
//   1 = ERR_LEN_SHORT (< 20 bytes)
//   2 = ERR_LEN_OVER (> 256 bytes)
//   3 = ERR_BYTE_RANGE (byte < 0 or > 255)
//   4 = ERR_MAGIC (not "P64-1541")
//   5 = ERR_VERSION (version != 0)
//   6 = ERR_FLAGS (bits outside 0x01)
//   7 = ERR_DATA_SIZE_OVERFLOW (bit-31 or > 256)
//   8 = ERR_DATA_SIZE_MISMATCH (data_size != buf_len - 20)
//   9 = ERR_CHUNK_HDR_TRUNC (pos + 8 > buf_len)
//  10 = ERR_CHUNK_ID (not HTP\x00..HTP\x54 or DONE)
//  11 = ERR_CHUNK_SIZE_OVERFLOW (bit-31 or > 256)
//  12 = ERR_CHUNK_OOB (size > buf_len - (pos + 8))
//  13 = ERR_DONE_NONZERO (DONE with size != 0)
//  14 = ERR_DONE_TRAILING (DONE not at exact EOF)
//  15 = ERR_MISSING_DONE (no DONE within 16 chunks)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

// Safe LE32 read for small non-negative values (caller guards b3 < 128).
fn read_le32_safe(s: ints, off: int) -> int =
    let b0 = r(s, 2000 + off) in
    let b1 = r(s, 2000 + off + 1) in
    let b2 = r(s, 2000 + off + 2) in
    let b3 = r(s, 2000 + off + 3) in
    b0 + b1 * 256 + b2 * 65536 + b3 * 16777216;

// Returns 1 iff LE32 at off is strictly 0 (no shifts needed).
fn is_le32_zero(s: ints, off: int) -> int =
    let b0 = r(s, 2000 + off) in
    let b1 = r(s, 2000 + off + 1) in
    let b2 = r(s, 2000 + off + 2) in
    let b3 = r(s, 2000 + off + 3) in
    (b0 == 0 && b1 == 0 && b2 == 0 && b3 == 0) ? 1 : 0;

// Returns 1 iff LE32 flags only uses bit 0 (0x01).
fn is_flags_valid(s: ints, off: int) -> int =
    let b0 = r(s, 2000 + off) in
    let b1 = r(s, 2000 + off + 1) in
    let b2 = r(s, 2000 + off + 2) in
    let b3 = r(s, 2000 + off + 3) in
    ((b0 == 0 || b0 == 1) && b1 == 0 && b2 == 0 && b3 == 0) ? 1 : 0;

// Returns 1 iff LE32 fits safely in 0..256 without bit-31 overflow.
fn is_le32_small_ok(s: ints, off: int) -> int =
    let b1 = r(s, 2000 + off + 1) in
    let b2 = r(s, 2000 + off + 2) in
    let b3 = r(s, 2000 + off + 3) in
    (b3 == 0 && b2 == 0 && b1 <= 1) ? 1 : 0;

fn check_magic(s: ints) -> int =
    let c0 = r(s, 2000) in
    let c1 = r(s, 2001) in
    let c2 = r(s, 2002) in
    let c3 = r(s, 2003) in
    let c4 = r(s, 2004) in
    let c5 = r(s, 2005) in
    let c6 = r(s, 2006) in
    let c7 = r(s, 2007) in
    // "P64-1541" = 80,54,52,45,49,53,52,49
    (c0 == 80 && c1 == 54 && c2 == 52 && c3 == 45 &&
     c4 == 49 && c5 == 53 && c6 == 52 && c7 == 49) ? 0 : 4;

fn check_byte_step(s: ints, i: int, _p: int) -> ints =
    let n = r(s, 510) in
    let err = r(s, 509) in
    let b = r(s, 2000 + i) in
    let bad = (i < n && (b < 0 || b > 255)) ? 1 : 0 in
    let next_err = (err != 0) ? err : ((bad != 0) ? 3 : 0) in
    w(s, 509, next_err);

fn is_htp_id(s: ints, pos: int) -> int =
    let c0 = r(s, 2000 + pos) in
    let c1 = r(s, 2000 + pos + 1) in
    let c2 = r(s, 2000 + pos + 2) in
    let c3 = r(s, 2000 + pos + 3) in
    // "HTP" = 72, 84, 80, track in 0x00..0x54 (0..84)
    (c0 == 72 && c1 == 84 && c2 == 80 && c3 >= 0 && c3 <= 84) ? 1 : 0;

fn is_done_id(s: ints, pos: int) -> int =
    let c0 = r(s, 2000 + pos) in
    let c1 = r(s, 2000 + pos + 1) in
    let c2 = r(s, 2000 + pos + 2) in
    let c3 = r(s, 2000 + pos + 3) in
    // "DONE" = 68, 79, 78, 69
    (c0 == 68 && c1 == 79 && c2 == 78 && c3 == 69) ? 1 : 0;

fn set_walk_err(s: ints, err: int) -> ints =
    let s1 = w(s, 507, err) in
    w(s1, 506, 1);

fn chunk_step_update_ok(s: ints, next_pos: int, next_done: int, next_chunks: int, next_htp: int) -> ints =
    let s1 = w(s, 505, next_pos) in
    let s2 = w(s1, 506, next_done) in
    let s3 = w(s2, 508, next_chunks) in
    w(s3, 511, next_htp);

fn chunk_step(s: ints, _i: int, _p: int) -> ints =
    let done = r(s, 506) in
    let err = r(s, 507) in
    let pos = r(s, 505) in
    let n = r(s, 510) in
    let chunks = r(s, 508) in
    let htp = r(s, 511) in
    let active = (done == 0 && err == 0) ? 1 : 0 in
    let hdr_ok = (pos + 8 <= n) ? 1 : 0 in
    let htp_ok = (active != 0 && hdr_ok != 0) ? is_htp_id(s, pos) : 0 in
    let done_ok = (active != 0 && hdr_ok != 0) ? is_done_id(s, pos) : 0 in
    let sz_small = (active != 0 && hdr_ok != 0) ? is_le32_small_ok(s, pos + 4) : 0 in
    let sz_val = (active != 0 && hdr_ok != 0 && sz_small != 0) ? read_le32_safe(s, pos + 4) : 0 in
    let oob = (active != 0 && hdr_ok != 0 && sz_small != 0 && sz_val > n - (pos + 8)) ? 1 : 0 in
    let new_err =
        (active == 0) ? err :
        (hdr_ok == 0) ? 9 :
        (htp_ok == 0 && done_ok == 0) ? 10 :
        (sz_small == 0) ? 11 :
        (done_ok != 0 && sz_val != 0) ? 13 :
        (done_ok != 0 && pos + 8 != n) ? 14 :
        (oob != 0) ? 12 : 0 in
    let next_pos = (active != 0 && new_err == 0) ? (pos + 8 + sz_val) : pos in
    let next_done = (active != 0 && (new_err != 0 || done_ok != 0)) ? 1 : done in
    let next_chunks = (active != 0 && new_err == 0) ? (chunks + 1) : chunks in
    let next_htp = (active != 0 && new_err == 0 && htp_ok != 0) ? (htp + 1) : htp in
    let s1 = w(s, 507, new_err) in
    chunk_step_update_ok(s1, next_pos, next_done, next_chunks, next_htp);

fn validate_p64_walk(s: ints) -> ints =
    let s1 = w(s, 505, 20) in
    let s2 = w(s1, 506, 0) in
    let s3 = w(s2, 507, 0) in
    let s4 = w(s3, 508, 0) in
    let s5 = w(s4, 511, 0) in
    let s6 = iterate(chunk_step, 16, s5, 0) in
    let werr = r(s6, 507) in
    let wdone = r(s6, 506) in
    let wchunks = r(s6, 508) in
    let final_err = (werr != 0) ? werr : ((wdone == 0) ? 15 : 0) in
    let s7 = w(s6, 500, final_err) in
    w(s7, 504, wchunks);

fn validate_p64_hdr(s: ints, n: int) -> ints =
    let s1 = w(s, 509, 0) in
    let s2 = w(s1, 510, n) in
    let s3 = iterate(check_byte_step, 256, s2, 0) in
    let berr = r(s3, 509) in
    let merr = (n >= 20 && n <= 256 && berr == 0) ? check_magic(s3) : 0 in
    let v_ok = (n >= 20 && n <= 256 && berr == 0 && merr == 0) ? is_le32_zero(s3, 8) : 0 in
    let f_ok = (n >= 20 && n <= 256 && berr == 0 && merr == 0 && v_ok != 0) ? is_flags_valid(s3, 12) : 0 in
    let ds_small = (n >= 20 && n <= 256 && berr == 0 && merr == 0 && v_ok != 0 && f_ok != 0) ? is_le32_small_ok(s3, 16) : 0 in
    let ds_val = (ds_small != 0) ? read_le32_safe(s3, 16) : 0 in
    let herr =
        (n < 20) ? 1 :
        (n > 256) ? 2 :
        (berr != 0) ? berr :
        (merr != 0) ? merr :
        (v_ok == 0) ? 5 :
        (f_ok == 0) ? 6 :
        (ds_small == 0) ? 7 :
        (ds_val != n - 20) ? 8 : 0 in
    let fval = (f_ok != 0) ? r(s3, 2012) : 255 in
    let s4 = w(s3, 501, (v_ok != 0) ? 0 : 1) in
    let s5 = w(s4, 502, fval) in
    let s6 = w(s5, 503, ds_val) in
    (herr != 0) ? w(s6, 500, herr) : validate_p64_walk(s6);

// Helper builders
fn clear_step(s: ints, i: int, _p: int) -> ints = w(s, 2000 + i, 0);
fn clear_buf(s: ints) -> ints = iterate(clear_step, 256, s, 0);

fn put_magic(s: ints) -> ints =
    let s1 = w(s, 2000, 80) in // 'P'
    let s2 = w(s1, 2001, 54) in // '6'
    let s3 = w(s2, 2002, 52) in // '4'
    let s4 = w(s3, 2003, 45) in // '-'
    let s5 = w(s4, 2004, 49) in // '1'
    let s6 = w(s5, 2005, 53) in // '5'
    let s7 = w(s6, 2006, 52) in // '4'
    w(s7, 2007, 49);            // '1'

fn put_le32(s: ints, off: int, v: int) -> ints =
    let b0 = v % 256 in
    let b1 = (v / 256) % 256 in
    let b2 = (v / 65536) % 256 in
    let b3 = (v / 16777216) % 256 in
    let s1 = w(s, 2000 + off, b0) in
    let s2 = w(s1, 2000 + off + 1, b1) in
    let s3 = w(s2, 2000 + off + 2, b2) in
    w(s3, 2000 + off + 3, b3);

fn put_done(s: ints, pos: int) -> ints =
    let s1 = w(s, 2000 + pos, 68) in     // 'D'
    let s2 = w(s1, 2000 + pos + 1, 79) in // 'O'
    let s3 = w(s2, 2000 + pos + 2, 78) in // 'N'
    let s4 = w(s3, 2000 + pos + 3, 69) in // 'E'
    put_le32(s4, pos + 4, 0);

fn put_htp(s: ints, pos: int, track: int, sz: int) -> ints =
    let s1 = w(s, 2000 + pos, 72) in     // 'H'
    let s2 = w(s1, 2000 + pos + 1, 84) in // 'T'
    let s3 = w(s2, 2000 + pos + 2, 80) in // 'P'
    let s4 = w(s3, 2000 + pos + 3, track) in
    put_le32(s4, pos + 4, sz);

fn build_min_valid(s: ints) -> ints =
    let s1 = clear_buf(s) in
    let s2 = put_magic(s1) in
    let s3 = put_le32(s2, 8, 0) in   // version 0
    let s4 = put_le32(s3, 12, 0) in  // flags 0
    let s5 = put_le32(s4, 16, 8) in  // data_size 8 (DONE chunk)
    put_done(s5, 20);

fn build_one_htp(s: ints, track: int, sz: int) -> ints =
    let total_data = 8 + sz + 8 in
    let s1 = clear_buf(s) in
    let s2 = put_magic(s1) in
    let s3 = put_le32(s2, 8, 0) in
    let s4 = put_le32(s3, 12, 0) in
    let s5 = put_le32(s4, 16, total_data) in
    let s6 = put_htp(s5, 20, track, sz) in
    put_done(s6, 20 + 8 + sz);

fn add_empty_htp_step(s: ints, i: int, _p: int) -> ints =
    put_htp(s, 20 + i * 8, i, 0);

fn build_n_empty_htp(s: ints, count: int) -> ints =
    let total_data = count * 8 + 8 in
    let s1 = clear_buf(s) in
    let s2 = put_magic(s1) in
    let s3 = put_le32(s2, 8, 0) in
    let s4 = put_le32(s3, 12, 0) in
    let s5 = put_le32(s4, 16, total_data) in
    let s6 = iterate(add_empty_htp_step, count, s5, 0) in
    put_done(s6, 20 + count * 8);

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let got = r(s, 500) in
    let ok = (got == expected) ? 1 : 0 in
    let base = 10 + idx * 3 in
    let s1 = w(s, base, ok) in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let p = r(s3, 1) in
    let f = r(s3, 2) in
    let s4 = w(s3, 1, p + ok) in
    w(s4, 2, f + (1 - ok));

fn record_slot(s: ints, idx: int, expected: int, slot: int) -> ints =
    let got = r(s, slot) in
    let ok = (got == expected) ? 1 : 0 in
    let base = 10 + idx * 3 in
    let s1 = w(s, base, ok) in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let p = r(s3, 1) in
    let f = r(s3, 2) in
    let s4 = w(s3, 1, p + ok) in
    w(s4, 2, f + (1 - ok));

// --- Test groups (44 vectors: idx 0..43) ---

fn tests_a(s: ints) -> ints =
    // 0: minimal valid (magic + v0 + flags0 + data_size=8 + DONE)
    let s0 = record_case(validate_p64_hdr(build_min_valid(s), 28), 0, 0) in
    // 1: valid with write-protect flag (0x01)
    let s1 = record_case(validate_p64_hdr(w(build_min_valid(s0), 2012, 1), 28), 1, 0) in
    // 2: parsed flags == 1
    let s2 = record_slot(s1, 2, 1, 502) in
    // 3: valid single HTP\x00 size 0 + DONE
    let s3 = record_case(validate_p64_hdr(build_one_htp(s2, 0, 0), 36), 3, 0) in
    // 4: parsed chunk count == 2 (HTP + DONE)
    let s4 = record_slot(s3, 4, 2, 504) in
    // 5: parsed htp_count == 1
    let s5 = record_slot(s4, 5, 1, 511) in
    // 6: valid single HTP\x00 size 16 + DONE
    let s6 = record_case(validate_p64_hdr(build_one_htp(s5, 0, 16), 52), 6, 0) in
    // 7: valid max half-track HTP\x54 (84) size 4 + DONE
    let s7 = record_case(validate_p64_hdr(build_one_htp(s6, 84, 4), 40), 7, 0) in
    // 8: valid 15 empty HTP chunks + DONE (= 16 total chunks, exact cap)
    let s8 = record_case(validate_p64_hdr(build_n_empty_htp(s7, 15), 148), 8, 0) in
    // 9: parsed chunk count == 16
    record_slot(s8, 9, 16, 504);

fn tests_b(s: ints) -> ints =
    // 10: valid 2 HTP chunks with payload + DONE
    let a0 = put_le32(put_le32(put_le32(put_magic(clear_buf(s)), 8, 0), 12, 0), 16, 36) in
    let a1 = put_done(put_htp(put_htp(a0, 20, 2, 10), 38, 4, 2), 48) in
    let s0 = record_case(validate_p64_hdr(a1, 56), 10, 0) in
    // 11: parsed htp_count == 2
    let s1 = record_slot(s0, 11, 2, 511) in
    // 12: truncated empty (0 bytes)
    let s2 = record_case(validate_p64_hdr(clear_buf(s1), 0), 12, 1) in
    // 13: truncated 8 bytes
    let s3 = record_case(validate_p64_hdr(build_min_valid(s2), 8), 13, 1) in
    // 14: truncated 12 bytes
    let s4 = record_case(validate_p64_hdr(build_min_valid(s3), 12), 14, 1) in
    // 15: truncated 19 bytes
    let s5 = record_case(validate_p64_hdr(build_min_valid(s4), 19), 15, 1) in
    // 16: buffer length > 256
    let s6 = record_case(validate_p64_hdr(build_min_valid(s5), 257), 16, 2) in
    // 17: negative byte value
    let s7 = record_case(validate_p64_hdr(w(build_min_valid(s6), 2005, -1), 28), 17, 3) in
    // 18: byte value > 255
    let s8 = record_case(validate_p64_hdr(w(build_min_valid(s7), 2010, 256), 28), 18, 3) in
    // 19: bad magic byte 0 ('Q')
    record_case(validate_p64_hdr(w(build_min_valid(s8), 2000, 81), 28), 19, 4);

fn tests_c(s: ints) -> ints =
    // 20: bad magic byte 3 ('_')
    let s0 = record_case(validate_p64_hdr(w(build_min_valid(s), 2003, 95), 28), 20, 4) in
    // 21: bad magic byte 7 ('2')
    let s1 = record_case(validate_p64_hdr(w(build_min_valid(s0), 2007, 50), 28), 21, 4) in
    // 22: bad version == 1
    let s2 = record_case(validate_p64_hdr(w(build_min_valid(s1), 2008, 1), 28), 22, 5) in
    // 23: bad version bit-31 set (b3=128)
    let s3 = record_case(validate_p64_hdr(w(build_min_valid(s2), 2011, 128), 28), 23, 5) in
    // 24: invalid flags == 2
    let s4 = record_case(validate_p64_hdr(w(build_min_valid(s3), 2012, 2), 28), 24, 6) in
    // 25: invalid flags == 0x80000000 (b3=128)
    let s5 = record_case(validate_p64_hdr(w(build_min_valid(s4), 2015, 128), 28), 25, 6) in
    // 26: invalid flags byte 1 non-zero
    let s6 = record_case(validate_p64_hdr(w(build_min_valid(s5), 2013, 1), 28), 26, 6) in
    // 27: data_size bit-31 overflow
    let s7 = record_case(validate_p64_hdr(w(build_min_valid(s6), 2019, 128), 28), 27, 7) in
    // 28: data_size too large (> 511)
    let s8 = record_case(validate_p64_hdr(w(build_min_valid(s7), 2017, 2), 28), 28, 7) in
    // 29: data_size mismatch (too small: 7 vs 8)
    record_case(validate_p64_hdr(w(build_min_valid(s8), 2016, 7), 28), 29, 8);

fn tests_d(s: ints) -> ints =
    // 30: data_size mismatch (too large: 9 vs 8)
    let s0 = record_case(validate_p64_hdr(w(build_min_valid(s), 2016, 9), 28), 30, 8) in
    // 31: truncated chunk header (header says data_size=0, 20 bytes total)
    let s1 = record_case(validate_p64_hdr(put_le32(build_min_valid(s0), 16, 0), 20), 31, 9) in
    // 32: truncated chunk header (data_size=4)
    let s2 = record_case(validate_p64_hdr(put_le32(build_min_valid(s1), 16, 4), 24), 32, 9) in
    // 33: unknown chunk ID "XXXX"
    let u0 = put_le32(put_le32(put_le32(put_magic(clear_buf(s2)), 8, 0), 12, 0), 16, 8) in
    let u1 = w(w(w(w(u0, 2020, 88), 2021, 88), 2022, 88), 2023, 88) in
    let s3 = record_case(validate_p64_hdr(u1, 28), 33, 10) in
    // 34: HTP\x55 (track 85 > 84) rejected
    let s4 = record_case(validate_p64_hdr(build_one_htp(s3, 85, 0), 36), 34, 10) in
    // 35: HTP\xff (track 255) rejected
    let s5 = record_case(validate_p64_hdr(build_one_htp(s4, 255, 0), 36), 35, 10) in
    // 36: chunk size bit-31 overflow
    let c0 = put_le32(build_one_htp(s5, 0, 0), 24, 0) in
    let s6 = record_case(validate_p64_hdr(w(c0, 2027, 128), 36), 36, 11) in
    // 37: chunk size too large (byte1=2 -> >=512)
    let s7 = record_case(validate_p64_hdr(w(build_one_htp(s6, 0, 0), 2025, 2), 36), 37, 11) in
    // 38: chunk size OOB (past EOF)
    let s8 = record_case(validate_p64_hdr(put_le32(build_one_htp(s7, 0, 0), 24, 9), 36), 38, 12) in
    // 39: DONE with non-zero size (size=1)
    let d0 = put_le32(build_min_valid(s8), 16, 9) in
    record_case(validate_p64_hdr(put_le32(d0, 24, 1), 29), 39, 13);

fn tests_e(s: ints) -> ints =
    // 40: DONE with trailing byte (data_size=9, DONE size=0 at 20..27, extra byte at 28)
    let s0 = record_case(validate_p64_hdr(put_le32(build_min_valid(s), 16, 9), 29), 40, 14) in
    // 41: missing DONE (16 empty HTP chunks, cap hit)
    let b1 = build_n_empty_htp(s0, 16) in
    let s1 = record_case(validate_p64_hdr(b1, 156), 41, 15) in
    // 42: single HTP chunk without DONE (EOF reached -> chunk hdr trunc)
    let b2 = put_htp(put_le32(put_le32(put_le32(put_magic(clear_buf(s1)), 8, 0), 12, 0), 16, 8), 20, 0, 0) in
    let s2 = record_case(validate_p64_hdr(b2, 28), 42, 9) in
    // 43: valid HTP\x2a (track 42) size 32 + DONE
    record_case(validate_p64_hdr(build_one_htp(s2, 42, 32), 68), 43, 0);

fn finalize(s: ints) -> ints =
    let p = r(s, 1) in
    let f = r(s, 2) in
    let s1 = w(s, 0, 1345729607) in // 0x50363447 "P64G"
    let s2 = w(s1, 3, 44) in
    w(s2, 4, (p == 44 && f == 0) ? 1 : 0);

fn main(s: ints) -> ints =
    let s1 = tests_a(s) in
    let s2 = tests_b(s1) in
    let s3 = tests_c(s2) in
    let s4 = tests_d(s3) in
    let s5 = tests_e(s4) in
    finalize(s5);
