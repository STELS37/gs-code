// a26_atari2600_cart_pure_gs_gate.gs
// Pure-GS zero-libc Atari 2600 (.a26/.bin) cartridge ROM size &
// 6507 interrupt/reset vector block validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x41323647 ("A26G")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   10 + idx*3 .. +2: (ok, expected, got) for idx in 0..43
//   500: last err code
//   501: last parsed nmi_vec
//   502: last parsed reset_vec
//   503: last parsed irq_vec
//   504: last parsed rom_kib
//   505: byte-range scan err
//   2000..2005: 6-byte trailing 6507 vector block (NMI, RESET, IRQ/BRK LE16)

// Error codes:
//   0 = OK
//   1 = ERR_VEC_SHORT (< 6)
//   2 = ERR_VEC_OVER (> 6)
//   3 = ERR_BYTE_RANGE (byte < 0 or > 255)
//   4 = ERR_ROM_SIZE (not in 2K/4K/8K/12K/16K/32K/64K)
//   5 = ERR_VEC_ALL_ZERO
//   6 = ERR_VEC_ALL_FF
//   7 = ERR_RESET_RANGE (< 0x1000 or > 0xFFFF)
//   8 = ERR_RESET_MIRROR (A12==0, not cartridge ROM)
//   9 = ERR_NMI_INVALID (non-zero and not valid ROM space)
//  10 = ERR_IRQ_INVALID (non-zero and not valid ROM space)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn read_le16(s: ints, off: int) -> int =
    r(s, 2000 + off) + r(s, 2000 + off + 1) * 256;

fn is_rom_size_ok(sz: int) -> int =
    (sz == 2048 || sz == 4096 || sz == 8192 || sz == 12288 ||
     sz == 16384 || sz == 32768 || sz == 65536) ? 1 : 0;

// 6507 cartridge ROM select is A12 == 1 -> odd 4 KiB bank (0x1xxx, 0x3xxx, ..., 0xFxxx).
fn is_cart_rom_vec(vec: int) -> int =
    (vec >= 4096 && vec <= 65535 && ((vec / 4096) % 2 == 1)) ? 1 : 0;

fn check_byte_step(s: ints, i: int, _p: int) -> ints =
    let err = r(s, 505) in
    let b = r(s, 2000 + i) in
    let bad = (b < 0 || b > 255) ? 1 : 0 in
    w(s, 505, (err != 0) ? err : ((bad != 0) ? 3 : 0));

fn validate_a26_body(s: ints, rom_sz: int) -> ints =
    let b0 = r(s, 2000) in
    let b1 = r(s, 2001) in
    let b2 = r(s, 2002) in
    let b3 = r(s, 2003) in
    let b4 = r(s, 2004) in
    let b5 = r(s, 2005) in
    let all_zero = (b0 == 0 && b1 == 0 && b2 == 0 && b3 == 0 && b4 == 0 && b5 == 0) ? 1 : 0 in
    let all_ff = (b0 == 255 && b1 == 255 && b2 == 255 && b3 == 255 && b4 == 255 && b5 == 255) ? 1 : 0 in
    let nmi = read_le16(s, 0) in
    let rst = read_le16(s, 2) in
    let irq = read_le16(s, 4) in
    let rst_in_range = (rst >= 4096 && rst <= 65535) ? 1 : 0 in
    let rst_mirror_ok = (rst_in_range != 0 && ((rst / 4096) % 2 == 1)) ? 1 : 0 in
    let nmi_ok = (nmi == 0 || is_cart_rom_vec(nmi) != 0) ? 1 : 0 in
    let irq_ok = (irq == 0 || is_cart_rom_vec(irq) != 0) ? 1 : 0 in
    let err =
        (is_rom_size_ok(rom_sz) == 0) ? 4 :
        (all_zero != 0) ? 5 :
        (all_ff != 0) ? 6 :
        (rst_in_range == 0) ? 7 :
        (rst_mirror_ok == 0) ? 8 :
        (nmi_ok == 0) ? 9 :
        (irq_ok == 0) ? 10 : 0 in
    let s1 = w(s, 501, nmi) in
    let s2 = w(s1, 502, rst) in
    let s3 = w(s2, 503, irq) in
    let s4 = w(s3, 504, (is_rom_size_ok(rom_sz) != 0) ? (rom_sz / 1024) : 0) in
    w(s4, 500, err);

fn validate_a26(s: ints, vec_len: int, rom_sz: int) -> ints =
    let s1 = w(s, 505, 0) in
    let s2 = iterate(check_byte_step, 6, s1, 0) in
    let berr = r(s2, 505) in
    let herr =
        (vec_len < 6) ? 1 :
        (vec_len > 6) ? 2 :
        (berr != 0) ? berr : 0 in
    (herr != 0) ? w(s2, 500, herr) : validate_a26_body(s2, rom_sz);

// Builders
fn put_vecs(s: ints, nmi: int, rst: int, irq: int) -> ints =
    let s1 = w(s, 2000, nmi % 256) in
    let s2 = w(s1, 2001, (nmi / 256) % 256) in
    let s3 = w(s2, 2002, rst % 256) in
    let s4 = w(s3, 2003, (rst / 256) % 256) in
    let s5 = w(s4, 2004, irq % 256) in
    w(s5, 2005, (irq / 256) % 256);

fn build_std_vecs(s: ints) -> ints =
    // Classic 4K cart: NMI=0xF000, RESET=0xF000, IRQ=0xF000
    put_vecs(s, 61440, 61440, 61440);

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
    // 0: valid 2K cart (2048 B)
    let s0 = rc(validate_a26(build_std_vecs(s), 6, 2048), 0, 0) in
    // 1: valid 4K cart (4096 B)
    let s1 = rc(validate_a26(build_std_vecs(s0), 6, 4096), 1, 0) in
    // 2: parsed rom_kib == 4
    let s2 = record_slot(s1, 2, 4, 504) in
    // 3: valid 8K cart (8192 B)
    let s3 = rc(validate_a26(build_std_vecs(s2), 6, 8192), 3, 0) in
    // 4: valid 12K cart (12288 B, FA/CBS)
    let s4 = rc(validate_a26(build_std_vecs(s3), 6, 12288), 4, 0) in
    // 5: valid 16K cart (16384 B)
    let s5 = rc(validate_a26(build_std_vecs(s4), 6, 16384), 5, 0) in
    // 6: valid 32K cart (32768 B)
    let s6 = rc(validate_a26(build_std_vecs(s5), 6, 32768), 6, 0) in
    // 7: valid 64K cart (65536 B)
    let s7 = rc(validate_a26(build_std_vecs(s6), 6, 65536), 7, 0) in
    // 8: parsed rom_kib == 64
    let s8 = record_slot(s7, 8, 64, 504) in
    // 9: parsed reset_vec == 0xF000 (61440)
    record_slot(s8, 9, 61440, 502);

fn tests_b(s: ints) -> ints =
    // 10: valid mirror 0x1000 (4096) for RESET
    let s0 = rc(validate_a26(put_vecs(s, 0, 4096, 0), 6, 4096), 10, 0) in
    // 11: valid mirror 0x3000 (12288)
    let s1 = rc(validate_a26(put_vecs(s0, 0, 12288, 0), 6, 4096), 11, 0) in
    // 12: valid mirror 0x5000 (20480)
    let s2 = rc(validate_a26(put_vecs(s1, 0, 20480, 0), 6, 4096), 12, 0) in
    // 13: valid mirror 0x7000 (28672)
    let s3 = rc(validate_a26(put_vecs(s2, 0, 28672, 0), 6, 4096), 13, 0) in
    // 14: valid mirror 0x9000 (36864)
    let s4 = rc(validate_a26(put_vecs(s3, 0, 36864, 0), 6, 4096), 14, 0) in
    // 15: valid mirror 0xB000 (45056)
    let s5 = rc(validate_a26(put_vecs(s4, 0, 45056, 0), 6, 4096), 15, 0) in
    // 16: valid mirror 0xD000 (53248)
    let s6 = rc(validate_a26(put_vecs(s5, 0, 53248, 0), 6, 4096), 16, 0) in
    // 17: valid 0xFFFA (65530) max normal reset
    let s7 = rc(validate_a26(put_vecs(s6, 61440, 65530, 61444), 6, 4096), 17, 0) in
    // 18: parsed nmi_vec == 61440
    let s8 = record_slot(s7, 18, 61440, 501) in
    // 19: parsed irq_vec == 61444
    record_slot(s8, 19, 61444, 503);

fn tests_c(s: ints) -> ints =
    // 20: truncated 0 bytes
    let s0 = rc(validate_a26(build_std_vecs(s), 0, 4096), 20, 1) in
    // 21: truncated 5 bytes
    let s1 = rc(validate_a26(build_std_vecs(s0), 5, 4096), 21, 1) in
    // 22: vec_len > 6 (7 bytes)
    let s2 = rc(validate_a26(build_std_vecs(s1), 7, 4096), 22, 2) in
    // 23: negative byte in vector block
    let s3 = rc(validate_a26(w(build_std_vecs(s2), 2002, -1), 6, 4096), 23, 3) in
    // 24: byte > 255 in vector block
    let s4 = rc(validate_a26(w(build_std_vecs(s3), 2005, 256), 6, 4096), 24, 3) in
    // 25: invalid rom_size 0
    let s5 = rc(validate_a26(build_std_vecs(s4), 6, 0), 25, 4) in
    // 26: invalid rom_size 1024
    let s6 = rc(validate_a26(build_std_vecs(s5), 6, 1024), 26, 4) in
    // 27: invalid rom_size 4095
    let s7 = rc(validate_a26(build_std_vecs(s6), 6, 4095), 27, 4) in
    // 28: invalid rom_size 4097
    let s8 = rc(validate_a26(build_std_vecs(s7), 6, 4097), 28, 4) in
    // 29: invalid rom_size 6144
    rc(validate_a26(build_std_vecs(s8), 6, 6144), 29, 4);

fn tests_d(s: ints) -> ints =
    // 30: invalid rom_size 131072 (128K not in allowlist)
    let s0 = rc(validate_a26(build_std_vecs(s), 6, 131072), 30, 4) in
    // 31: all-zero vector block
    let s1 = rc(validate_a26(put_vecs(s0, 0, 0, 0), 6, 4096), 31, 5) in
    // 32: all-FF vector block
    let s2 = rc(validate_a26(put_vecs(s1, 65535, 65535, 65535), 6, 4096), 32, 6) in
    // 33: RESET == 0x0000 (< 0x1000)
    let s3 = rc(validate_a26(put_vecs(s2, 61440, 0, 61440), 6, 4096), 33, 7) in
    // 34: RESET == 0x0080 (RIOT RAM, < 0x1000)
    let s4 = rc(validate_a26(put_vecs(s3, 61440, 128, 61440), 6, 4096), 34, 7) in
    // 35: RESET == 0x0FFF (just below 0x1000)
    let s5 = rc(validate_a26(put_vecs(s4, 61440, 4095, 61440), 6, 4096), 35, 7) in
    // 36: RESET == 0x2000 (even mirror, A12==0)
    let s6 = rc(validate_a26(put_vecs(s5, 61440, 8192, 61440), 6, 4096), 36, 8) in
    // 37: RESET == 0x4000 (even mirror, A12==0)
    let s7 = rc(validate_a26(put_vecs(s6, 61440, 16384, 61440), 6, 4096), 37, 8) in
    // 38: RESET == 0x8000 (even mirror, A12==0)
    let s8 = rc(validate_a26(put_vecs(s7, 61440, 32768, 61440), 6, 4096), 38, 8) in
    // 39: RESET == 0xEFFF (even mirror, A12==0)
    rc(validate_a26(put_vecs(s8, 61440, 61439, 61440), 6, 4096), 39, 8);

fn tests_e(s: ints) -> ints =
    // 40: NMI non-zero in RAM (0x0080)
    let s0 = rc(validate_a26(put_vecs(s, 128, 61440, 61440), 6, 4096), 40, 9) in
    // 41: NMI in even mirror (0x2000)
    let s1 = rc(validate_a26(put_vecs(s0, 8192, 61440, 61440), 6, 4096), 41, 9) in
    // 42: IRQ non-zero in TIA space (0x0001)
    let s2 = rc(validate_a26(put_vecs(s1, 61440, 61440, 1), 6, 4096), 42, 10) in
    // 43: IRQ in even mirror (0xC000)
    rc(validate_a26(put_vecs(s2, 61440, 61440, 49152), 6, 4096), 43, 10);

fn finalize(s: ints) -> ints =
    let p = r(s, 1) in
    let f = r(s, 2) in
    let s1 = w(s, 0, 1093809735) in // 0x41323647 "A26G"
    let s2 = w(s1, 3, 44) in
    w(s2, 4, (p == 44 && f == 0) ? 1 : 0);

fn main(s: ints) -> ints =
    let s1 = tests_a(s) in
    let s2 = tests_b(s1) in
    let s3 = tests_c(s2) in
    let s4 = tests_d(s3) in
    let s5 = tests_e(s4) in
    finalize(s5);
