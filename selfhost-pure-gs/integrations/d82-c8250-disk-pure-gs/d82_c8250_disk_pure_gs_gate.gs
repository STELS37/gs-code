// d82_c8250_disk_pure_gs_gate.gs
// Pure-GS zero-libc Commodore 8250 .d82 double-sided 1 MB disk image
// geometry & CBM DOS 2.7 track-39/sector-0 header validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x44383247 ("D82G")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   10 + idx*3 .. +2: (ok, expected, got) for idx in 0..43
//   500: last err code
//   501: last image type (0=header-only, 1=1066496 B, 2=1070662 B)
//   502: last disk_name printable char count
//   503: input hdr_len
//   504: input full_img_size
//   505: byte-range scan err
//   506: disk_name scan err
//   2000..2255: 256-byte track-39/sector-0 header block

// Error codes:
//   0 = OK
//   1 = ERR_HDR_SHORT (< 256)
//   2 = ERR_HDR_OVER (> 256)
//   3 = ERR_BYTE_RANGE (byte < 0 or > 255)
//   4 = ERR_IMG_SIZE (not 0, 1066496, or 1070662)
//   5 = ERR_BAM_TRACK (0x00 != 38)
//   6 = ERR_BAM_SECTOR (0x01 != 0)
//   7 = ERR_DOS_VERSION (0x02 != 0x43 'C')
//   8 = ERR_UNUSED_03 (0x03 != 0x00)
//   9 = ERR_DISK_NAME (0x06..0x15 invalid char)
//  10 = ERR_FILLER_16_17 (0x16..0x17 != 0xA0)
//  11 = ERR_DISK_ID (0x18..0x19 invalid char)
//  12 = ERR_FILLER_1A (0x1A != 0xA0)
//  13 = ERR_DOS_TYPE (0x1B..0x1C != "2C")
//  14 = ERR_FILLER_1D_20 (0x1D..0x20 != 0xA0)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_petscii_ok(b: int) -> int =
    ((b >= 32 && b <= 126) || b == 160) ? 1 : 0;

fn check_byte_step(s: ints, i: int, _p: int) -> ints =
    let err = r(s, 505) in
    let b = r(s, 2000 + i) in
    let bad = (b < 0 || b > 255) ? 1 : 0 in
    w(s, 505, (err != 0) ? err : ((bad != 0) ? 3 : 0));

fn name_step(s: ints, i: int, _p: int) -> ints =
    let err = r(s, 506) in
    let cnt = r(s, 502) in
    let b = r(s, 2006 + i) in
    let ok = is_petscii_ok(b) in
    let new_err = (err != 0) ? err : ((ok == 0) ? 9 : 0) in
    let add = (ok != 0 && b != 160) ? 1 : 0 in
    let s1 = w(s, 506, new_err) in
    w(s1, 502, cnt + add);

fn validate_d82_body(s: ints, img_sz: int) -> ints =
    let s1 = w(s, 506, 0) in
    let s2 = w(s1, 502, 0) in
    let s3 = iterate(name_step, 16, s2, 0) in
    let b00 = r(s3, 2000) in
    let b01 = r(s3, 2001) in
    let b02 = r(s3, 2002) in
    let b03 = r(s3, 2003) in
    let nerr = r(s3, 506) in
    let b16 = r(s3, 2022) in
    let b17 = r(s3, 2023) in
    let b18 = r(s3, 2024) in
    let b19 = r(s3, 2025) in
    let b1a = r(s3, 2026) in
    let b1b = r(s3, 2027) in
    let b1c = r(s3, 2028) in
    let b1d = r(s3, 2029) in
    let b1e = r(s3, 2030) in
    let b1f = r(s3, 2031) in
    let b20 = r(s3, 2032) in
    let img_type = (img_sz == 0) ? 0 : ((img_sz == 1066496) ? 1 : ((img_sz == 1070662) ? 2 : -1)) in
    let err =
        (img_type < 0) ? 4 :
        (b00 != 38) ? 5 :
        (b01 != 0) ? 6 :
        (b02 != 67) ? 7 :
        (b03 != 0) ? 8 :
        (nerr != 0) ? nerr :
        (b16 != 160 || b17 != 160) ? 10 :
        (is_petscii_ok(b18) == 0 || is_petscii_ok(b19) == 0) ? 11 :
        (b1a != 160) ? 12 :
        (b1b != 50 || b1c != 67) ? 13 :
        (b1d != 160 || b1e != 160 || b1f != 160 || b20 != 160) ? 14 : 0 in
    let s4 = w(s3, 501, (img_type >= 0) ? img_type : 0) in
    w(s4, 500, err);

fn validate_d82(s: ints, hdr_len: int, img_sz: int) -> ints =
    let s1 = w(s, 503, hdr_len) in
    let s2 = w(s1, 504, img_sz) in
    let s3 = w(s2, 505, 0) in
    let s4 = iterate(check_byte_step, 256, s3, 0) in
    let berr = r(s4, 505) in
    let herr =
        (hdr_len < 256) ? 1 :
        (hdr_len > 256) ? 2 :
        (berr != 0) ? berr : 0 in
    (herr != 0) ? w(s4, 500, herr) : validate_d82_body(s4, img_sz);

// Builders
fn clear_step(s: ints, i: int, _p: int) -> ints = w(s, 2000 + i, 0);
fn clear_buf(s: ints) -> ints = iterate(clear_step, 256, s, 0);

fn fill_a0_step(s: ints, i: int, _p: int) -> ints = w(s, 2006 + i, 160);

fn put_name_cbm(s: ints) -> ints =
    let s1 = iterate(fill_a0_step, 16, s, 0) in
    let s2 = w(s1, 2006, 67) in // 'C'
    let s3 = w(s2, 2007, 66) in // 'B'
    let s4 = w(s3, 2008, 77) in // 'M'
    let s5 = w(s4, 2009, 56) in // '8'
    let s6 = w(s5, 2010, 50) in // '2'
    let s7 = w(s6, 2011, 53) in // '5'
    w(s7, 2012, 48);            // '0'

fn put_tail_valid(s: ints) -> ints =
    let s1 = w(s, 2022, 160) in  // 0x16
    let s2 = w(s1, 2023, 160) in // 0x17
    let s3 = w(s2, 2024, 68) in  // 0x18 'D'
    let s4 = w(s3, 2025, 49) in  // 0x19 '1'
    let s5 = w(s4, 2026, 160) in // 0x1A
    let s6 = w(s5, 2027, 50) in  // 0x1B '2'
    let s7 = w(s6, 2028, 67) in  // 0x1C 'C'
    let s8 = w(s7, 2029, 160) in // 0x1D
    let s9 = w(s8, 2030, 160) in // 0x1E
    let s10 = w(s9, 2031, 160) in // 0x1F
    w(s10, 2032, 160);            // 0x20

fn build_valid_d82(s: ints) -> ints =
    let s1 = clear_buf(s) in
    let s2 = w(s1, 2000, 38) in // first_bam_track = 38
    let s3 = w(s2, 2001, 0) in  // first_bam_sector = 0
    let s4 = w(s3, 2002, 67) in // dos_version = 0x43 'C'
    let s5 = w(s4, 2003, 0) in  // unused_03 = 0x00
    let s6 = put_name_cbm(s5) in
    put_tail_valid(s6);

fn fill_name16_step(s: ints, i: int, _p: int) -> ints =
    w(s, 2006 + i, 65 + (i % 26));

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

fn rc(s: ints, idx: int, expected: int) -> ints = record_slot(s, idx, expected, 500);

// --- 44 Self-Test Vectors (idx 0..43) ---

fn tests_a(s: ints) -> ints =
    // 0: valid header-only (256 B, img_sz=0)
    let s0 = rc(validate_d82(build_valid_d82(s), 256, 0), 0, 0) in
    // 1: disk_name printable count == 7 ("CBM8250")
    let s1 = record_slot(s0, 1, 7, 502) in
    // 2: image type == 0 (header-only)
    let s2 = record_slot(s1, 2, 0, 501) in
    // 3: valid standard full image size 1066496 (4166 * 256)
    let s3 = rc(validate_d82(build_valid_d82(s2), 256, 1066496), 3, 0) in
    // 4: image type == 1 (standard)
    let s4 = record_slot(s3, 4, 1, 501) in
    // 5: valid error-map full image size 1070662 (4166 * 257)
    let s5 = rc(validate_d82(build_valid_d82(s4), 256, 1070662), 5, 0) in
    // 6: image type == 2 (with error map)
    let s6 = record_slot(s5, 6, 2, 501) in
    // 7: valid all-0xA0 empty disk name
    let s7 = rc(validate_d82(iterate(fill_a0_step, 16, build_valid_d82(s6), 0), 256, 0), 7, 0) in
    // 8: printable count == 0
    let s8 = record_slot(s7, 8, 0, 502) in
    // 9: valid full 16-char printable disk name
    rc(validate_d82(iterate(fill_name16_step, 16, build_valid_d82(s8), 0), 256, 0), 9, 0);

fn tests_b(s: ints) -> ints =
    // 10: printable count == 16
    let s0 = record_slot(s, 10, 16, 502) in
    // 11: valid disk_id with 0xA0
    let b1 = w(w(build_valid_d82(s0), 2024, 160), 2025, 160) in
    let s1 = rc(validate_d82(b1, 256, 0), 11, 0) in
    // 12: valid disk_name with space (0x20)
    let s2 = rc(validate_d82(w(build_valid_d82(s1), 2006, 32), 256, 0), 12, 0) in
    // 13: valid disk_name with '~' (0x7E)
    let s3 = rc(validate_d82(w(build_valid_d82(s2), 2006, 126), 256, 0), 13, 0) in
    // 14: truncated 0 bytes
    let s4 = rc(validate_d82(clear_buf(s3), 0, 0), 14, 1) in
    // 15: truncated 128 bytes
    let s5 = rc(validate_d82(build_valid_d82(s4), 128, 0), 15, 1) in
    // 16: truncated 255 bytes
    let s6 = rc(validate_d82(build_valid_d82(s5), 255, 0), 16, 1) in
    // 17: hdr_len > 256
    let s7 = rc(validate_d82(build_valid_d82(s6), 257, 0), 17, 2) in
    // 18: negative byte in header
    let s8 = rc(validate_d82(w(build_valid_d82(s7), 2010, -1), 256, 0), 18, 3) in
    // 19: byte > 255 in header
    rc(validate_d82(w(build_valid_d82(s8), 2200, 256), 256, 0), 19, 3);

fn tests_c(s: ints) -> ints =
    // 20: wrong full image size (174848 = D64)
    let s0 = rc(validate_d82(build_valid_d82(s), 256, 174848), 20, 4) in
    // 21: wrong full image size (1066495 = 1 byte short)
    let s1 = rc(validate_d82(build_valid_d82(s0), 256, 1066495), 21, 4) in
    // 22: wrong full image size (1066497 = 1 byte over)
    let s2 = rc(validate_d82(build_valid_d82(s1), 256, 1066497), 22, 4) in
    // 23: wrong full image size (1070663)
    let s3 = rc(validate_d82(build_valid_d82(s2), 256, 1070663), 23, 4) in
    // 24: bad first_bam_track == 18 (D64 track)
    let s4 = rc(validate_d82(w(build_valid_d82(s3), 2000, 18), 256, 0), 24, 5) in
    // 25: bad first_bam_track == 39
    let s5 = rc(validate_d82(w(build_valid_d82(s4), 2000, 39), 256, 0), 25, 5) in
    // 26: bad first_bam_sector == 1
    let s6 = rc(validate_d82(w(build_valid_d82(s5), 2001, 1), 256, 0), 26, 6) in
    // 27: bad dos_version == 0x41 ('A', D64)
    let s7 = rc(validate_d82(w(build_valid_d82(s6), 2002, 65), 256, 0), 27, 7) in
    // 28: bad dos_version == 0x44 ('D', D81)
    let s8 = rc(validate_d82(w(build_valid_d82(s7), 2002, 68), 256, 0), 28, 7) in
    // 29: non-zero unused_03 (0x80)
    rc(validate_d82(w(build_valid_d82(s8), 2003, 128), 256, 0), 29, 8);

fn tests_d(s: ints) -> ints =
    // 30: invalid disk_name char 0x00
    let s0 = rc(validate_d82(w(build_valid_d82(s), 2006, 0), 256, 0), 30, 9) in
    // 31: invalid disk_name char 0x1F
    let s1 = rc(validate_d82(w(build_valid_d82(s0), 2010, 31), 256, 0), 31, 9) in
    // 32: invalid disk_name char 0x7F (DEL)
    let s2 = rc(validate_d82(w(build_valid_d82(s1), 2015, 127), 256, 0), 32, 9) in
    // 33: invalid disk_name char 0xFF
    let s3 = rc(validate_d82(w(build_valid_d82(s2), 2021, 255), 256, 0), 33, 9) in
    // 34: bad filler 0x16 (0x20 instead of 0xA0)
    let s4 = rc(validate_d82(w(build_valid_d82(s3), 2022, 32), 256, 0), 34, 10) in
    // 35: bad filler 0x17 (0x00 instead of 0xA0)
    let s5 = rc(validate_d82(w(build_valid_d82(s4), 2023, 0), 256, 0), 35, 10) in
    // 36: bad disk_id byte 0x18 (0x05)
    let s6 = rc(validate_d82(w(build_valid_d82(s5), 2024, 5), 256, 0), 36, 11) in
    // 37: bad disk_id byte 0x19 (0x80)
    let s7 = rc(validate_d82(w(build_valid_d82(s6), 2025, 128), 256, 0), 37, 11) in
    // 38: bad filler 0x1A (0x20 instead of 0xA0)
    let s8 = rc(validate_d82(w(build_valid_d82(s7), 2026, 32), 256, 0), 38, 12) in
    // 39: bad dos_type "2A" (D64)
    rc(validate_d82(w(build_valid_d82(s8), 2028, 65), 256, 0), 39, 13);

fn tests_e(s: ints) -> ints =
    // 40: bad dos_type "3D" (D81)
    let b0 = w(w(build_valid_d82(s), 2027, 51), 2028, 68) in
    let s0 = rc(validate_d82(b0, 256, 0), 40, 13) in
    // 41: bad filler 0x1D
    let s1 = rc(validate_d82(w(build_valid_d82(s0), 2029, 32), 256, 0), 41, 14) in
    // 42: bad filler 0x1F
    let s2 = rc(validate_d82(w(build_valid_d82(s1), 2031, 0), 256, 0), 42, 14) in
    // 43: bad filler 0x20
    rc(validate_d82(w(build_valid_d82(s2), 2032, 32), 256, 0), 43, 14);

fn finalize(s: ints) -> ints =
    let p = r(s, 1) in
    let f = r(s, 2) in
    let s1 = w(s, 0, 1144533575) in // 0x44383247 "D82G"
    let s2 = w(s1, 3, 44) in
    w(s2, 4, (p == 44 && f == 0) ? 1 : 0);

fn main(s: ints) -> ints =
    let s1 = tests_a(s) in
    let s2 = tests_b(s1) in
    let s3 = tests_c(s2) in
    let s4 = tests_d(s3) in
    let s5 = tests_e(s4) in
    finalize(s5);
