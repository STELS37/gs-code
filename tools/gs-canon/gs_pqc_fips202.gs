import "gs_pqc_keccak_lib.gs"
/// [gs_pqc_fips202] write 4 bytes into buffer b at offset o.
effect(mmap)
fn pk_e4(b:int, o:int, v0:int, v1:int, v2:int, v3:int) -> int =
  let _0 = pk_sb(b, o + 0, v0) in
  let _1 = pk_sb(b, o + 1, v1) in
  let _2 = pk_sb(b, o + 2, v2) in
  let _3 = pk_sb(b, o + 3, v3) in
  o + 4 + ((_0 + _1 + _2 + _3) & 0);

/// [gs_pqc_fips202] pk set abc (b) -> int.
effect(mmap)
fn pk_set_abc(b:int) -> int =
  let _0 = pk_sb(b, 1096, 97) in
  let _1 = pk_sb(b, 1097, 98) in
  let _2 = pk_sb(b, 1098, 99) in
  (_0 + _1 + _2) & 0;

/// NIST vector 1: SHA3-256("") = a7ffc6f8...80f8434a
/// [gs_pqc_fips202] vec sha3 256 empty (b) -> int.
effect(mmap)
fn vec_sha3_256_empty(b:int) -> int =
  let _h = fips202_one(b, 0, 136, 6, 32) in
  let o = pk_e4(b, 968, 167, 255, 198, 248) in
  let o = pk_e4(b, o, 191, 30, 215, 102) in
  let o = pk_e4(b, o, 81, 193, 71, 86) in
  let o = pk_e4(b, o, 160, 97, 214, 98) in
  let o = pk_e4(b, o, 245, 128, 255, 77) in
  let o = pk_e4(b, o, 228, 59, 73, 250) in
  let o = pk_e4(b, o, 130, 216, 10, 75) in
  let o = pk_e4(b, o, 128, 248, 67, 74) in
  iterate(pk_eq_step, 32, (_h + o) & 0, b) == 0 ? 1 : 0;

/// NIST vector 2: SHA3-256("abc") = 3a985da7...11431532
/// [gs_pqc_fips202] vec sha3 256 abc (b) -> int.
effect(mmap)
fn vec_sha3_256_abc(b:int) -> int =
  let _m = pk_set_abc(b) in
  let _h = fips202_one(b, 3, 136, 6, 32) in
  let o = pk_e4(b, 968, 58, 152, 93, 167) in
  let o = pk_e4(b, o, 79, 226, 37, 178) in
  let o = pk_e4(b, o, 4, 92, 23, 45) in
  let o = pk_e4(b, o, 107, 211, 144, 189) in
  let o = pk_e4(b, o, 133, 95, 8, 110) in
  let o = pk_e4(b, o, 62, 157, 82, 91) in
  let o = pk_e4(b, o, 70, 191, 226, 69) in
  let o = pk_e4(b, o, 17, 67, 21, 50) in
  iterate(pk_eq_step, 32, (_m + _h + o) & 0, b) == 0 ? 1 : 0;

/// NIST vector 3: SHA3-512("") = a69f73cc...281dcd26
/// [gs_pqc_fips202] vec sha3 512 empty (b) -> int.
effect(mmap)
fn vec_sha3_512_empty(b:int) -> int =
  let _h = fips202_one(b, 0, 72, 6, 64) in
  let o = pk_e4(b, 968, 166, 159, 115, 204) in
  let o = pk_e4(b, o, 162, 58, 154, 197) in
  let o = pk_e4(b, o, 200, 181, 103, 220) in
  let o = pk_e4(b, o, 24, 90, 117, 110) in
  let o = pk_e4(b, o, 151, 201, 130, 22) in
  let o = pk_e4(b, o, 79, 226, 88, 89) in
  let o = pk_e4(b, o, 224, 209, 220, 193) in
  let o = pk_e4(b, o, 71, 92, 128, 166) in
  let o = pk_e4(b, o, 21, 178, 18, 58) in
  let o = pk_e4(b, o, 241, 245, 249, 76) in
  let o = pk_e4(b, o, 17, 227, 233, 64) in
  let o = pk_e4(b, o, 44, 58, 197, 88) in
  let o = pk_e4(b, o, 245, 0, 25, 157) in
  let o = pk_e4(b, o, 149, 182, 211, 227) in
  let o = pk_e4(b, o, 1, 117, 133, 134) in
  let o = pk_e4(b, o, 40, 29, 205, 38) in
  iterate(pk_eq_step, 64, (_h + o) & 0, b) == 0 ? 1 : 0;

/// NIST vector 4: SHAKE128("", 32) = 7f9c2ba4...fa66ef26
/// [gs_pqc_fips202] vec shake128 empty (b) -> int.
effect(mmap)
fn vec_shake128_empty(b:int) -> int =
  let _h = fips202_one(b, 0, 168, 31, 32) in
  let o = pk_e4(b, 968, 127, 156, 43, 164) in
  let o = pk_e4(b, o, 232, 143, 130, 125) in
  let o = pk_e4(b, o, 97, 96, 69, 80) in
  let o = pk_e4(b, o, 118, 5, 133, 62) in
  let o = pk_e4(b, o, 215, 59, 128, 147) in
  let o = pk_e4(b, o, 246, 239, 188, 136) in
  let o = pk_e4(b, o, 235, 26, 110, 172) in
  let o = pk_e4(b, o, 250, 102, 239, 38) in
  iterate(pk_eq_step, 32, (_h + o) & 0, b) == 0 ? 1 : 0;

/// NIST vector 5: SHAKE128("abc", 32) = 5881092d...940f2cc8
/// [gs_pqc_fips202] vec shake128 abc (b) -> int.
effect(mmap)
fn vec_shake128_abc(b:int) -> int =
  let _m = pk_set_abc(b) in
  let _h = fips202_one(b, 3, 168, 31, 32) in
  let o = pk_e4(b, 968, 88, 129, 9, 45) in
  let o = pk_e4(b, o, 216, 24, 191, 92) in
  let o = pk_e4(b, o, 248, 163, 221, 183) in
  let o = pk_e4(b, o, 147, 251, 203, 167) in
  let o = pk_e4(b, o, 64, 151, 213, 197) in
  let o = pk_e4(b, o, 38, 166, 211, 95) in
  let o = pk_e4(b, o, 151, 184, 51, 81) in
  let o = pk_e4(b, o, 148, 15, 44, 200) in
  iterate(pk_eq_step, 32, (_m + _h + o) & 0, b) == 0 ? 1 : 0;

/// NIST vector 6: SHAKE256("", 64) = 46b9dd2b...b3b7c4be
/// [gs_pqc_fips202] vec shake256 empty (b) -> int.
effect(mmap)
fn vec_shake256_empty(b:int) -> int =
  let _h = fips202_one(b, 0, 136, 31, 64) in
  let o = pk_e4(b, 968, 70, 185, 221, 43) in
  let o = pk_e4(b, o, 11, 168, 141, 19) in
  let o = pk_e4(b, o, 35, 59, 63, 235) in
  let o = pk_e4(b, o, 116, 62, 235, 36) in
  let o = pk_e4(b, o, 63, 205, 82, 234) in
  let o = pk_e4(b, o, 98, 184, 27, 130) in
  let o = pk_e4(b, o, 181, 12, 39, 100) in
  let o = pk_e4(b, o, 110, 213, 118, 47) in
  let o = pk_e4(b, o, 215, 93, 196, 221) in
  let o = pk_e4(b, o, 216, 192, 242, 0) in
  let o = pk_e4(b, o, 203, 5, 1, 157) in
  let o = pk_e4(b, o, 103, 181, 146, 246) in
  let o = pk_e4(b, o, 252, 130, 28, 73) in
  let o = pk_e4(b, o, 71, 154, 180, 134) in
  let o = pk_e4(b, o, 64, 41, 46, 172) in
  let o = pk_e4(b, o, 179, 183, 196, 190) in
  iterate(pk_eq_step, 64, (_h + o) & 0, b) == 0 ? 1 : 0;

/// NIST vector 7: SHAKE256("abc", 64) = 48336660...01e751e4
/// [gs_pqc_fips202] vec shake256 abc (b) -> int.
effect(mmap)
fn vec_shake256_abc(b:int) -> int =
  let _m = pk_set_abc(b) in
  let _h = fips202_one(b, 3, 136, 31, 64) in
  let o = pk_e4(b, 968, 72, 51, 102, 96) in
  let o = pk_e4(b, o, 19, 96, 168, 119) in
  let o = pk_e4(b, o, 28, 104, 99, 8) in
  let o = pk_e4(b, o, 12, 196, 17, 77) in
  let o = pk_e4(b, o, 141, 180, 69, 48) in
  let o = pk_e4(b, o, 248, 241, 225, 238) in
  let o = pk_e4(b, o, 79, 148, 234, 55) in
  let o = pk_e4(b, o, 231, 139, 87, 57) in
  let o = pk_e4(b, o, 213, 161, 91, 239) in
  let o = pk_e4(b, o, 24, 106, 83, 134) in
  let o = pk_e4(b, o, 199, 87, 68, 192) in
  let o = pk_e4(b, o, 82, 126, 31, 170) in
  let o = pk_e4(b, o, 159, 135, 38, 228) in
  let o = pk_e4(b, o, 98, 161, 42, 79) in
  let o = pk_e4(b, o, 235, 6, 189, 136) in
  let o = pk_e4(b, o, 1, 231, 81, 228) in
  iterate(pk_eq_step, 64, (_m + _h + o) & 0, b) == 0 ? 1 : 0;

/// [gs_pqc_fips202] pk emit status (b, pass) -> int.
effect(mmap, write)
fn pk_emit_status(b:int, pass:int) -> int =
  let o = pk_e4(b, 1200, 70, 73, 80, 83) in
  let o = pk_e4(b, o, 50, 48, 50, 95) in
  let o = pk_e4(b, o, pass == 7 ? 80 : 70, pass == 7 ? 65 : 65, pass == 7 ? 83 : 73, pass == 7 ? 83 : 76) in
  let o = pk_e4(b, o, 32, 48 + pass, 47, 55) in
  let _nl = pk_sb(b, o, 10) in
  let _w = sys_write(1, b + 1200, 17) in
  (_nl + _w) & 0;

/// [gs_pqc_fips202] pk run all (b) -> int.
effect(mmap, write)
fn pk_run_all(b:int) -> int =
  let _rc = pk_init_rc(b) in
  let p1 = vec_sha3_256_empty(b) in
  let p2 = vec_sha3_256_abc(b) in
  let p3 = vec_sha3_512_empty(b) in
  let p4 = vec_shake128_empty(b) in
  let p5 = vec_shake128_abc(b) in
  let p6 = vec_shake256_empty(b) in
  let p7 = vec_shake256_abc(b) in
  let total = p1 + p2 + p3 + p4 + p5 + p6 + p7 + (_rc & 0) in
  let _out = pk_emit_status(b, total) in
  total == 7 ? 0 : (10 + total);

/// Entry point: runs all 7 official NIST FIPS 202 vectors, returns 0 iff 7/7 pass.
/// [gs_pqc_fips202] main (argc_dummy) -> int.
effect(mmap, write, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(4096) in
  b <= 0 ? sys_exit(90) : sys_exit(pk_run_all(b));
