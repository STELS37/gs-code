// nintendo_gbx_hdr_pure_gs_gate.gs
// Pure-GS zero-libc Game Boy / GBC .gbx 64-byte metadata footer "GBX!"
// mapper, version, flag, and size validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x47425821 ("GBX!")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   16..59: per-vector ok flag (1=pass, 0=fail) for idx 0..43
//   92: last validation error code
//   100..163: 64-byte GBX footer buffer

// Error codes:
//   0 = OK
//   1 = ERR_TRUNC (< 64 bytes)
//   2 = ERR_MAGIC (not "GBX!" at 0x3C..0x3F)
//   3 = ERR_MAJOR_VER (!= 1)
//   4 = ERR_MINOR_VER (!= 0)
//   5 = ERR_FSIZE_OVF (footer_size bit 31 set)
//   6 = ERR_FOOTER_SIZE (< 64)
//   7 = ERR_MAPPER_ID (not in allowlist)
//   8 = ERR_BATTERY_FLAG (not in {0, 1})
//   9 = ERR_RUMBLE_FLAG (not in {0, 1})
//  10 = ERR_TIMER_FLAG (not in {0, 1})
//  11 = ERR_ROM_OVF (rom_size bit 31 set)
//  12 = ERR_ROM_SIZE (< 32768 or not multiple of 16384)
//  13 = ERR_RAM_OVF (ram_size bit 31 set)
//  14 = ERR_RAM_SIZE (not in valid SRAM size set)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn rd_be32_pos(s: ints, o: int) -> int =
    r(s, o) * 16777216 + r(s, o + 1) * 65536 + r(s, o + 2) * 256 + r(s, o + 3);

fn put_be32(s: ints, o: int, v: int) -> ints =
    let s1 = w(s, o + 0, (v / 16777216) % 256) in
    let s2 = w(s1, o + 1, (v / 65536) % 256) in
    let s3 = w(s2, o + 2, (v / 256) % 256) in
    w(s3, o + 3, v % 256);

fn put_m(s: ints, a: int, b: int, c: int, d: int) -> ints =
    w(w(w(w(s, 100, a), 101, b), 102, c), 103, d);

fn clear_step(s: ints, i: int, _p: int) -> ints =
    w(s, 100 + i, 0);

fn build_gbx(s: ints) -> ints =
    let s1 = iterate(clear_step, 64, s, 0) in
    let s2 = put_m(s1, 82, 79, 77, 0) in
    let s3 = put_be32(s2, 108, 32768) in
    let s4 = put_be32(s3, 112, 0) in
    let s5 = put_be32(s4, 148, 64) in
    let s6 = put_be32(s5, 152, 1) in
    let s7 = put_be32(s6, 156, 0) in
    w(w(w(w(s7, 160, 71), 161, 66), 162, 88), 163, 33);

fn is_valid_mapper(a: int, b: int, c: int, d: int) -> int =
    let m_rom = (a == 82 && b == 79 && c == 77 && d == 0) ? 1 : 0 in
    let m_mbc = (a == 77 && b == 66 && c == 67 && (d == 49 || d == 50 || d == 51 || d == 53 || d == 55)) ? 1 : 0 in
    let m_huc = (a == 72 && b == 117 && c == 67 && (d == 49 || d == 51)) ? 1 : 0 in
    (m_rom == 1 || m_mbc == 1 || m_huc == 1) ? 1 : 0;

fn is_valid_ram(v: int) -> int =
    (v == 0 || v == 512 || v == 2048 || v == 8192 || v == 32768 || v == 65536 || v == 131072) ? 1 : 0;

fn validate_gbx(s: ints, buf_len: int) -> ints =
    let mg_ok = (r(s, 160) == 71 && r(s, 161) == 66 && r(s, 162) == 88 && r(s, 163) == 33) ? 1 : 0 in
    let maj_ok = (r(s, 152) == 0 && r(s, 153) == 0 && r(s, 154) == 0 && r(s, 155) == 1) ? 1 : 0 in
    let min_ok = (r(s, 156) == 0 && r(s, 157) == 0 && r(s, 158) == 0 && r(s, 159) == 0) ? 1 : 0 in
    let fs_ovf = (r(s, 148) >= 128) ? 1 : 0 in
    let fs = (fs_ovf == 0) ? rd_be32_pos(s, 148) : 0 in
    let mp_ok = is_valid_mapper(r(s, 100), r(s, 101), r(s, 102), r(s, 103)) in
    let bat = r(s, 104) in
    let rum = r(s, 105) in
    let tim = r(s, 106) in
    let rom_ovf = (r(s, 108) >= 128) ? 1 : 0 in
    let rom_sz = (rom_ovf == 0) ? rd_be32_pos(s, 108) : 0 in
    let ram_ovf = (r(s, 112) >= 128) ? 1 : 0 in
    let ram_sz = (ram_ovf == 0) ? rd_be32_pos(s, 112) : 0 in
    let code =
        (buf_len < 64) ? 1 :
        ((mg_ok == 0) ? 2 :
        ((maj_ok == 0) ? 3 :
        ((min_ok == 0) ? 4 :
        ((fs_ovf == 1) ? 5 :
        ((fs < 64) ? 6 :
        ((mp_ok == 0) ? 7 :
        ((bat != 0 && bat != 1) ? 8 :
        ((rum != 0 && rum != 1) ? 9 :
        ((tim != 0 && tim != 1) ? 10 :
        ((rom_ovf == 1) ? 11 :
        ((rom_sz < 32768 || (rom_sz % 16384) != 0) ? 12 :
        ((ram_ovf == 1) ? 13 :
        ((is_valid_ram(ram_sz) == 0) ? 14 : 0))))))))))))) in
    w(s, 92, code);

fn rec_case(s: ints, idx: int, expected: int) -> ints =
    let got = r(s, 92) in
    let ok = (got == expected) ? 1 : 0 in
    let p = r(s, 1) in
    let f = r(s, 2) in
    let s1 = w(s, 16 + idx, ok) in
    let s2 = w(s1, 1, p + ok) in
    w(s2, 2, f + (1 - ok));

fn run_tests_a(s: ints) -> ints =
    let c0 = rec_case(validate_gbx(build_gbx(s), 64), 0, 0) in
    let c1 = rec_case(validate_gbx(put_be32(put_be32(w(put_m(build_gbx(c0), 77, 66, 67, 49), 104, 1), 108, 262144), 112, 8192), 64), 1, 0) in
    let c2 = rec_case(validate_gbx(put_be32(put_be32(w(put_m(build_gbx(c1), 77, 66, 67, 50), 104, 1), 108, 262144), 112, 512), 64), 2, 0) in
    let c3 = rec_case(validate_gbx(put_be32(put_be32(w(w(put_m(build_gbx(c2), 77, 66, 67, 51), 104, 1), 106, 1), 108, 2097152), 112, 32768), 64), 3, 0) in
    let c4 = rec_case(validate_gbx(put_be32(put_be32(w(w(put_m(build_gbx(c3), 77, 66, 67, 53), 104, 1), 105, 1), 108, 4194304), 112, 131072), 64), 4, 0) in
    let c5 = rec_case(validate_gbx(put_be32(put_be32(w(put_m(build_gbx(c4), 77, 66, 67, 55), 104, 1), 108, 2097152), 112, 2048), 64), 5, 0) in
    let c6 = rec_case(validate_gbx(put_be32(put_be32(w(put_m(build_gbx(c5), 72, 117, 67, 49), 104, 1), 108, 524288), 112, 32768), 64), 6, 0) in
    let c7 = rec_case(validate_gbx(put_be32(put_be32(w(w(put_m(build_gbx(c6), 72, 117, 67, 51), 104, 1), 106, 1), 108, 1048576), 112, 65536), 64), 7, 0) in
    let c8 = rec_case(validate_gbx(put_be32(build_gbx(c7), 108, 49152), 64), 8, 0) in
    let c9 = rec_case(validate_gbx(put_be32(build_gbx(c8), 108, 8388608), 64), 9, 0) in
    let c10 = rec_case(validate_gbx(put_be32(build_gbx(c9), 148, 96), 64), 10, 0) in
    let c11 = rec_case(validate_gbx(build_gbx(c10), 128), 11, 0) in
    let c12 = rec_case(validate_gbx(w(w(w(build_gbx(c11), 104, 1), 105, 1), 106, 1), 64), 12, 0) in
    let c13 = rec_case(validate_gbx(put_m(build_gbx(c12), 77, 66, 67, 53), 64), 13, 0) in
    let c14 = rec_case(validate_gbx(put_be32(put_m(build_gbx(c13), 77, 66, 67, 49), 112, 2048), 64), 14, 0) in
    rec_case(validate_gbx(w(build_gbx(c14), 116, 170), 64), 15, 0);

fn run_tests_b(s: ints) -> ints =
    let c16 = rec_case(validate_gbx(build_gbx(s), 0), 16, 1) in
    let c17 = rec_case(validate_gbx(build_gbx(c16), 32), 17, 1) in
    let c18 = rec_case(validate_gbx(build_gbx(c17), 63), 18, 1) in
    let c19 = rec_case(validate_gbx(w(build_gbx(c18), 160, 72), 64), 19, 2) in
    let c20 = rec_case(validate_gbx(w(build_gbx(c19), 161, 67), 64), 20, 2) in
    let c21 = rec_case(validate_gbx(w(build_gbx(c20), 162, 89), 64), 21, 2) in
    let c22 = rec_case(validate_gbx(w(build_gbx(c21), 163, 63), 64), 22, 2) in
    let c23 = rec_case(validate_gbx(put_be32(build_gbx(c22), 152, 0), 64), 23, 3) in
    let c24 = rec_case(validate_gbx(put_be32(build_gbx(c23), 152, 2), 64), 24, 3) in
    let c25 = rec_case(validate_gbx(w(build_gbx(c24), 152, 1), 64), 25, 3) in
    let c26 = rec_case(validate_gbx(put_be32(build_gbx(c25), 156, 1), 64), 26, 4) in
    let c27 = rec_case(validate_gbx(put_be32(build_gbx(c26), 156, 2), 64), 27, 4) in
    let c28 = rec_case(validate_gbx(w(build_gbx(c27), 148, 128), 64), 28, 5) in
    let c29 = rec_case(validate_gbx(put_be32(build_gbx(c28), 148, 63), 64), 29, 6) in
    rec_case(validate_gbx(put_be32(build_gbx(c29), 148, 0), 64), 30, 6);

fn run_tests_c(s: ints) -> ints =
    let c31 = rec_case(validate_gbx(put_m(build_gbx(s), 77, 66, 67, 52), 64), 31, 7) in
    let c32 = rec_case(validate_gbx(put_m(build_gbx(c31), 77, 77, 77, 49), 64), 32, 7) in
    let c33 = rec_case(validate_gbx(put_m(build_gbx(c32), 82, 79, 77, 32), 64), 33, 7) in
    let c34 = rec_case(validate_gbx(put_m(build_gbx(c33), 0, 0, 0, 0), 64), 34, 7) in
    let c35 = rec_case(validate_gbx(w(build_gbx(c34), 104, 2), 64), 35, 8) in
    let c36 = rec_case(validate_gbx(w(build_gbx(c35), 105, 2), 64), 36, 9) in
    let c37 = rec_case(validate_gbx(w(build_gbx(c36), 106, 2), 64), 37, 10) in
    let c38 = rec_case(validate_gbx(w(build_gbx(c37), 108, 128), 64), 38, 11) in
    let c39 = rec_case(validate_gbx(put_be32(build_gbx(c38), 108, 16384), 64), 39, 12) in
    let c40 = rec_case(validate_gbx(put_be32(build_gbx(c39), 108, 40960), 64), 40, 12) in
    let c41 = rec_case(validate_gbx(w(build_gbx(c40), 112, 128), 64), 41, 13) in
    let c42 = rec_case(validate_gbx(put_be32(build_gbx(c41), 112, 1024), 64), 42, 14) in
    rec_case(validate_gbx(put_be32(build_gbx(c42), 112, 4096), 64), 43, 14);

fn main(s: ints) -> ints =
    let s0 = w(w(w(s, 0, 1195530273), 1, 0), 2, 0) in
    let sa = run_tests_a(s0) in
    let sb = run_tests_b(sa) in
    let sc = run_tests_c(sb) in
    let p = r(sc, 1) in
    let f = r(sc, 2) in
    let total = p + f in
    let all_ok = (f == 0 && total == 44) ? 1 : 0 in
    let s1 = w(sc, 3, total) in
    w(s1, 4, all_ok);
