// sfc_smc_hdr_pure_gs_gate.gs
// Pure-GS zero-libc Super Famicom / SNES (.smc/.sfc) 512-byte copier header &
// internal 64-byte LoROM/HiROM header + checksum/complement validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x53464347 ("SFCG")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (46)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   10 + idx*3 .. +2: (ok, expected, got) for idx in 0..45
//   500: last err code
//   501: last parsed csum
//   502: last parsed comp
//   503: input file_len
//   504: input slice_len (must be 64)
//   505: title scan err
//   506: byte-range scan err
//   507: xor_ok (1 iff all 16 bits of csum and comp differ)
//   508: xor_pow (current power of 2 in xor check)
//   509: has_copier (1 if file_len % 1024 == 512)
//   2000..2063: 64-byte SNES internal ROM header slice (0xFFC0..0xFFFF)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

// Error codes:
//   0 = ERR_OK
//   1 = ERR_SLICE_LEN
//   2 = ERR_FILE_LEN
//   3 = ERR_BYTE_RANGE
//   4 = ERR_TITLE_CHAR
//   5 = ERR_MAP_MODE
//   6 = ERR_ROM_TYPE
//   7 = ERR_ROM_SIZE
//   8 = ERR_SRAM_SIZE
//   9 = ERR_REGION
//  10 = ERR_CHECKSUM
//  11 = ERR_HIROM_SHORT

fn is_valid_map_mode(m: int) -> int =
    (m == 32 || m == 33 || m == 35 || m == 37 ||
     m == 48 || m == 49 || m == 50 || m == 53) ? 1 : 0;

fn is_hirom_mode(m: int) -> int =
    (m == 33 || m == 49 || m == 37 || m == 53) ? 1 : 0;

fn is_valid_rom_type(t: int) -> int =
    ((t >= 0 && t <= 5) ||
     (t >= 19 && t <= 21) || t == 26 || t == 37 ||
     (t >= 51 && t <= 53) || t == 67 || t == 69 ||
     t == 85 || t == 227 || t == 229 ||
     (t >= 243 && t <= 249)) ? 1 : 0;

fn check_byte_range_step(s: ints, i: int, _p: int) -> ints =
    let err = r(s, 506) in
    let b = r(s, 2000 + i) in
    let bad = (b < 0 || b > 255) ? 1 : 0 in
    w(s, 506, (err != 0) ? err : ((bad != 0) ? 3 : 0));

fn check_title_step(s: ints, i: int, _p: int) -> ints =
    let err = r(s, 505) in
    let b = r(s, 2000 + i) in
    let bad = (b < 32 || b > 126) ? 1 : 0 in
    w(s, 505, (err != 0) ? err : ((bad != 0) ? 4 : 0));

fn check_xor_bit_step(s: ints, _i: int, _p: int) -> ints =
    let ok = r(s, 507) in
    let p = r(s, 508) in
    let csum = r(s, 501) in
    let comp = r(s, 502) in
    let ba = (csum / p) % 2 in
    let bb = (comp / p) % 2 in
    let next_ok = (ok == 1 && (ba + bb == 1)) ? 1 : 0 in
    let s1 = w(s, 507, next_ok) in
    w(s1, 508, p * 2);

fn validate_snes(s: ints) -> ints =
    let file_len = r(s, 503) in
    let slice_len = r(s, 504) in
    let mod1k = (file_len >= 0) ? (file_len % 1024) : -1 in
    let has_copier = (mod1k == 512) ? 1 : 0 in
    let file_mod_ok = (mod1k == 0 || mod1k == 512) ? 1 : 0 in
    let rom_len = file_len - ((has_copier == 1) ? 512 : 0) in
    let file_len_ok = (file_len >= 32768 && file_len <= 16777728 && file_mod_ok == 1 && rom_len >= 32768) ? 1 : 0 in

    let s1 = w(s, 509, has_copier) in
    let s2 = w(s1, 506, 0) in
    let s3 = iterate(check_byte_range_step, 64, s2, 0) in
    let range_err = r(s3, 506) in

    let s4 = w(s3, 505, 0) in
    let s5 = iterate(check_title_step, 21, s4, 0) in
    let title_err = r(s5, 505) in

    let map_mode = r(s5, 2021) in   // 0x15
    let rom_type = r(s5, 2022) in   // 0x16
    let rom_size = r(s5, 2023) in   // 0x17
    let sram_size = r(s5, 2024) in  // 0x18
    let region = r(s5, 2025) in     // 0x19
    let comp_lo = r(s5, 2028) in    // 0x1C
    let comp_hi = r(s5, 2029) in    // 0x1D
    let csum_lo = r(s5, 2030) in    // 0x1E
    let csum_hi = r(s5, 2031) in    // 0x1F
    let comp = comp_lo + comp_hi * 256 in
    let csum = csum_lo + csum_hi * 256 in

    let s6 = w(s5, 501, csum) in
    let s7 = w(s6, 502, comp) in
    let s8 = w(s7, 507, 1) in
    let s9 = w(s8, 508, 1) in
    let s10 = iterate(check_xor_bit_step, 16, s9, 0) in
    let xor_ok = r(s10, 507) in
    let sum_ok = (csum + comp == 65535) ? 1 : 0 in

    let hirom_short = (is_hirom_mode(map_mode) == 1 && rom_len < 65536) ? 1 : 0 in
    let err =
        (slice_len != 64) ? 1 :
        ((file_len_ok == 0) ? 2 :
         ((range_err != 0) ? range_err :
          ((title_err != 0) ? title_err :
           ((is_valid_map_mode(map_mode) == 0) ? 5 :
            ((is_valid_rom_type(rom_type) == 0) ? 6 :
             ((rom_size < 7 || rom_size > 13) ? 7 :
              ((sram_size < 0 || sram_size > 7) ? 8 :
               ((region < 0 || region > 20) ? 9 :
                ((sum_ok == 0 || xor_ok == 0) ? 10 :
                 ((hirom_short == 1) ? 11 : 0)))))))))) in
    w(s10, 500, err);

fn fill_space_step(s: ints, i: int, _p: int) -> ints =
    w(s, 2000 + i, (i < 21) ? 32 : 0);

// Seed a valid LoROM .sfc 64-byte header slice:
//   Title: "SUPER PURE GS        "
//   map_mode=0x20 (32), rom_type=0x02, rom_size=0x0A (10), sram=0x01, region=0x00
//   dev_id=0x33, version=0x00, comp=0xEDCB, csum=0x1234
fn seed_valid_lorom(s: ints, file_len: int) -> ints =
    let s0 = iterate(fill_space_step, 64, s, 0) in
    let s1 = w(s0, 503, file_len) in
    let s2 = w(s1, 504, 64) in
    let s3 = w(s2, 2000, 83) in  // 'S'
    let s4 = w(s3, 2001, 85) in  // 'U'
    let s5 = w(s4, 2002, 80) in  // 'P'
    let s6 = w(s5, 2003, 69) in  // 'E'
    let s7 = w(s6, 2004, 82) in  // 'R'
    let s8 = w(s7, 2021, 32) in  // map_mode = 0x20 (LoROM)
    let s9 = w(s8, 2022, 2) in   // rom_type = 0x02
    let s10 = w(s9, 2023, 10) in // rom_size = 0x0A
    let s11 = w(s10, 2024, 1) in // sram_size = 0x01
    let s12 = w(s11, 2025, 0) in // region = 0x00
    let s13 = w(s12, 2026, 51) in // dev_id = 0x33
    let s14 = w(s13, 2027, 0) in // version = 0x00
    let s15 = w(s14, 2028, 203) in // comp_lo = 0xCB
    let s16 = w(s15, 2029, 237) in // comp_hi = 0xED
    let s17 = w(s16, 2030, 52) in  // csum_lo = 0x34
    w(s17, 2031, 18);              // csum_hi = 0x12

fn set_csum(s: ints, csum_lo: int, csum_hi: int, comp_lo: int, comp_hi: int) -> ints =
    let s1 = w(s, 2028, comp_lo) in
    let s2 = w(s1, 2029, comp_hi) in
    let s3 = w(s2, 2030, csum_lo) in
    w(s3, 2031, csum_hi);

fn record_case(s: ints, idx: int, expected: int) -> ints =
    let s1 = validate_snes(s) in
    let got = r(s1, 500) in
    let base = 10 + idx * 3 in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let g2 = r(s3, base + 2) in
    let e2 = r(s3, base + 1) in
    w(s3, base, (g2 == e2) ? 1 : 0);

fn run_valid_tests(s: ints) -> ints =
    let s0 = record_case(seed_valid_lorom(s, 1048576), 0, 0) in
    let s1 = record_case(w(seed_valid_lorom(s0, 2097152), 2021, 48), 1, 0) in
    let s2 = record_case(w(seed_valid_lorom(s1, 2097152), 2021, 33), 2, 0) in
    let s3 = record_case(w(seed_valid_lorom(s2, 4194304), 2021, 49), 3, 0) in
    let s4 = record_case(w(seed_valid_lorom(s3, 6291456), 2021, 37), 4, 0) in
    let s5 = record_case(w(seed_valid_lorom(s4, 6291456), 2021, 53), 5, 0) in
    let s6 = record_case(w(w(seed_valid_lorom(s5, 1048576), 2021, 35), 2022, 52), 6, 0) in
    let s7 = record_case(w(seed_valid_lorom(s6, 1048576), 2021, 50), 7, 0) in
    let s8 = record_case(seed_valid_lorom(s7, 1049088), 8, 0) in
    let s9a = set_csum(w(seed_valid_lorom(s8, 2097664), 2021, 33), 0, 0, 255, 255) in
    record_case(s9a, 9, 0);

fn run_len_and_range(s: ints) -> ints =
    let s10 = record_case(w(seed_valid_lorom(s, 1048576), 504, 63), 10, 1) in
    let s11 = record_case(w(seed_valid_lorom(s10, 1048576), 504, 65), 11, 1) in
    let s12 = record_case(seed_valid_lorom(s11, 32767), 12, 2) in
    let s13 = record_case(seed_valid_lorom(s12, 1048832), 13, 2) in
    let s14 = record_case(seed_valid_lorom(s13, 16778240), 14, 2) in
    let s15 = record_case(w(seed_valid_lorom(s14, 32768), 2021, 33), 15, 11) in
    let s16 = record_case(w(seed_valid_lorom(s15, 1048576), 2000, 256), 16, 3) in
    record_case(w(seed_valid_lorom(s16, 1048576), 2063, -1), 17, 3);

fn run_title_and_map(s: ints) -> ints =
    let s18 = record_case(w(seed_valid_lorom(s, 1048576), 2000, 0), 18, 4) in
    let s19 = record_case(w(seed_valid_lorom(s18, 1048576), 2005, 10), 19, 4) in
    let s20 = record_case(w(seed_valid_lorom(s19, 1048576), 2010, 31), 20, 4) in
    let s21 = record_case(w(seed_valid_lorom(s20, 1048576), 2020, 127), 21, 4) in
    let s22 = record_case(w(seed_valid_lorom(s21, 1048576), 2003, 128), 22, 4) in
    let s23 = record_case(w(seed_valid_lorom(s22, 1048576), 2021, 0), 23, 5) in
    let s24 = record_case(w(seed_valid_lorom(s23, 1048576), 2021, 16), 24, 5) in
    let s25 = record_case(w(seed_valid_lorom(s24, 1048576), 2021, 34), 25, 5) in
    let s26 = record_case(w(seed_valid_lorom(s25, 1048576), 2021, 36), 26, 5) in
    record_case(w(seed_valid_lorom(s26, 1048576), 2021, 255), 27, 5);

fn run_type_size_sram_region(s: ints) -> ints =
    let s28 = record_case(w(seed_valid_lorom(s, 1048576), 2022, 6), 28, 6) in
    let s29 = record_case(w(seed_valid_lorom(s28, 1048576), 2022, 18), 29, 6) in
    let s30 = record_case(w(seed_valid_lorom(s29, 1048576), 2022, 128), 30, 6) in
    let s31 = record_case(w(seed_valid_lorom(s30, 1048576), 2022, 255), 31, 6) in
    let s32 = record_case(w(seed_valid_lorom(s31, 1048576), 2023, 6), 32, 7) in
    let s33 = record_case(w(seed_valid_lorom(s32, 1048576), 2023, 0), 33, 7) in
    let s34 = record_case(w(seed_valid_lorom(s33, 1048576), 2023, 14), 34, 7) in
    let s35 = record_case(w(seed_valid_lorom(s34, 1048576), 2023, 255), 35, 7) in
    let s36 = record_case(w(seed_valid_lorom(s35, 1048576), 2024, 8), 36, 8) in
    let s37 = record_case(w(seed_valid_lorom(s36, 1048576), 2024, 255), 37, 8) in
    let s38 = record_case(w(seed_valid_lorom(s37, 1048576), 2025, 21), 38, 9) in
    record_case(w(seed_valid_lorom(s38, 1048576), 2025, 255), 39, 9);

fn run_checksum_tests(s: ints) -> ints =
    let s40 = record_case(set_csum(seed_valid_lorom(s, 1048576), 52, 18, 202, 237), 40, 10) in
    let s41 = record_case(set_csum(seed_valid_lorom(s40, 1048576), 52, 18, 204, 237), 41, 10) in
    let s42 = record_case(set_csum(seed_valid_lorom(s41, 1048576), 0, 0, 0, 0), 42, 10) in
    let s43 = record_case(set_csum(seed_valid_lorom(s42, 1048576), 255, 255, 255, 255), 43, 10) in
    let s44 = record_case(set_csum(seed_valid_lorom(s43, 1048576), 170, 170, 84, 85), 44, 10) in
    record_case(set_csum(seed_valid_lorom(s44, 1048576), 85, 85, 170, 170), 45, 0);

fn tally_step(s: ints, i: int, _p: int) -> ints =
    let ok = r(s, 10 + i * 3) in
    let pass = r(s, 1) in
    let fail = r(s, 2) in
    let s1 = w(s, 1, pass + ((ok == 1) ? 1 : 0)) in
    w(s1, 2, fail + ((ok == 1) ? 0 : 1));

fn finalize_summary(s: ints, total: int) -> ints =
    let s0 = w(s, 0, 1397113671) in // 0x53464347 ("SFCG")
    let s1 = w(s0, 1, 0) in
    let s2 = w(s1, 2, 0) in
    let s3 = w(s2, 3, total) in
    let s4 = iterate(tally_step, total, s3, 0) in
    let pass = r(s4, 1) in
    let fail = r(s4, 2) in
    w(s4, 4, (pass == total && fail == 0) ? 1 : 0);

fn main(s: ints) -> ints =
    let s1 = run_valid_tests(s) in
    let s2 = run_len_and_range(s1) in
    let s3 = run_title_and_map(s2) in
    let s4 = run_type_size_sram_region(s3) in
    let s5 = run_checksum_tests(s4) in
    finalize_summary(s5, 46);
