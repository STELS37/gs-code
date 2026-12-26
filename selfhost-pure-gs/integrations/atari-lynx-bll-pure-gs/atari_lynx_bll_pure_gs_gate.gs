// Atari Lynx BLL executable (.o) 10-byte header & 65C02 load-address/bounds validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// 10-byte BLL header (0x00..0x09):
//   0x00..0x01  BE16 magic      == 0x8008 (32776)
//   0x02..0x03  BE16 load_addr  in 0x0200..0xFBFF (512..64511)
//   0x04..0x05  BE16 total_len  >= 10; == buf_len in exact mode; load_addr + (total_len - 10) <= 0xFBFF
//   0x06..0x09  ASCII signature == "BS93" (66, 83, 57, 51)
//
// Memory map (geo=16384,0,0):
//   0..63         input header buffer
//   1024          err_code (0=OK, 1..7=error)
//   1025          parsed magic
//   1026          parsed load_addr
//   1027          parsed total_len
//   1028          parsed payload_len (total_len - 10)
//   1029          parsed end_addr (load_addr + payload_len)
//   4096..4139    per-test pass flags (44 tests: 22 Group A + 22 Group B)
//   16000..16006  summary: overall_ok, passed, total, first_fail, group_a_passed, group_b_ok, magic (0x424C4C)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn read_be16(s:ints, off:int) -> int =
  r(s, off) * 256 + r(s, off + 1);

fn write_be16(s:ints, off:int, val:int) -> ints =
  w(w(s, off, (val / 256) % 256), off + 1, val % 256);

fn clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 64, s, 0);

fn write_bll_hdr(s:ints, magic:int, load:int, tlen:int, s0:int, s1:int, s2:int, s3:int) -> ints =
  let a = clear_buf(s) in
  let b = write_be16(a, 0, magic) in
  let c = write_be16(b, 2, load) in
  let d = write_be16(c, 4, tlen) in
  w(w(w(w(d, 6, s0), 7, s1), 8, s2), 9, s3);

fn write_valid_bll(s:ints, load:int, tlen:int) -> ints =
  write_bll_hdr(s, 32776, load, tlen, 66, 83, 57, 51);

fn validate_bll(s:ints, buf_len:int, exact_mode:int) -> ints =
  let magic = read_be16(s, 0) in
  let load = read_be16(s, 2) in
  let tlen = read_be16(s, 4) in
  let c0 = r(s, 6) in
  let c1 = r(s, 7) in
  let c2 = r(s, 8) in
  let c3 = r(s, 9) in
  let sig_ok = (c0 == 66 && c1 == 83 && c2 == 57 && c3 == 51) ? 1 : 0 in
  let load_ok = (load >= 512 && load <= 64511) ? 1 : 0 in
  let plen = tlen >= 10 ? tlen - 10 : 0 in
  let end_addr = load + plen in
  let err =
    buf_len < 10 ? 1 :
    magic != 32776 ? 2 :
    sig_ok == 0 ? 3 :
    load_ok == 0 ? 4 :
    tlen < 10 ? 5 :
    (exact_mode == 1 && tlen != buf_len) ? 6 :
    end_addr > 64511 ? 7 : 0 in
  let s1 = w(s, 1024, err) in
  let s2 = w(s1, 1025, magic) in
  let s3 = w(s2, 1026, load) in
  let s4 = w(s3, 1027, tlen) in
  let s5 = w(s4, 1028, plen) in
  w(s5, 1029, end_addr);

fn mark_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let v = r(s, slot) in
  w(s, 4096 + idx, v == expected ? 1 : 0);

fn mark_ok_field(s:ints, idx:int, slot:int, expected:int) -> ints =
  let e = r(s, 1024) in
  let v = r(s, slot) in
  w(s, 4096 + idx, (e == 0 && v == expected) ? 1 : 0);

fn run_group_a(s:ints) -> ints =
  let a0 = mark_eq(validate_bll(write_valid_bll(s, 512, 10), 10, 1), 0, 1024, 0) in
  let a1 = mark_eq(validate_bll(write_valid_bll(a0, 512, 16), 16, 1), 1, 1024, 0) in
  let a2 = mark_eq(validate_bll(write_valid_bll(a1, 512, 256), 10, 0), 2, 1024, 0) in
  let a3 = mark_eq(validate_bll(write_valid_bll(a2, 512, 64009), 10, 0), 3, 1024, 0) in
  let a4 = mark_eq(validate_bll(write_valid_bll(a3, 64511, 10), 10, 1), 4, 1024, 0) in
  let a5 = mark_eq(validate_bll(write_valid_bll(a4, 64510, 11), 11, 1), 5, 1024, 0) in
  let a6 = mark_eq(validate_bll(write_valid_bll(a5, 4096, 1024), 10, 0), 6, 1024, 0) in
  let a7 = mark_eq(validate_bll(write_valid_bll(a6, 8192, 4096), 10, 0), 7, 1024, 0) in
  let a8 = mark_eq(validate_bll(write_valid_bll(a7, 16384, 8192), 10, 0), 8, 1024, 0) in
  let a9 = mark_eq(validate_bll(write_valid_bll(a8, 32768, 16384), 10, 0), 9, 1024, 0) in
  let a10 = mark_eq(validate_bll(write_valid_bll(a9, 49152, 1024), 10, 0), 10, 1024, 0) in
  let a11 = mark_eq(validate_bll(write_valid_bll(a10, 61440, 3081), 10, 0), 11, 1024, 0) in
  let a12 = mark_eq(validate_bll(write_valid_bll(a11, 1024, 32), 32, 1), 12, 1024, 0) in
  let a13 = mark_eq(validate_bll(write_valid_bll(a12, 2048, 64), 64, 1), 13, 1024, 0) in
  let a14 = mark_eq(validate_bll(write_valid_bll(a13, 513, 12), 12, 1), 14, 1024, 0) in
  let a15 = mark_eq(validate_bll(write_valid_bll(a14, 768, 11), 11, 1), 15, 1024, 0) in
  let a16 = mark_ok_field(validate_bll(write_valid_bll(a15, 512, 65), 65, 1), 16, 1028, 55) in
  let a17 = mark_ok_field(validate_bll(write_valid_bll(a16, 9216, 512), 10, 0), 17, 1026, 9216) in
  let a18 = mark_ok_field(validate_bll(write_valid_bll(a17, 9216, 512), 10, 0), 18, 1029, 9718) in
  let a19 = mark_ok_field(validate_bll(write_valid_bll(a18, 9216, 512), 10, 0), 19, 1025, 32776) in
  let a20 = mark_ok_field(validate_bll(write_valid_bll(a19, 9216, 512), 10, 0), 20, 1027, 512) in
  mark_eq(validate_bll(write_valid_bll(a20, 64256, 265), 10, 0), 21, 1024, 0);

fn run_group_b(s:ints) -> ints =
  let b0 = mark_eq(validate_bll(write_valid_bll(s, 512, 10), 0, 1), 22, 1024, 1) in
  let b1 = mark_eq(validate_bll(write_valid_bll(b0, 512, 10), 9, 1), 23, 1024, 1) in
  let b2 = mark_eq(validate_bll(write_valid_bll(b1, 512, 10), 5, 0), 24, 1024, 1) in
  let b3 = mark_eq(validate_bll(write_bll_hdr(b2, 0, 512, 10, 66, 83, 57, 51), 10, 1), 25, 1024, 2) in
  let b4 = mark_eq(validate_bll(write_bll_hdr(b3, 32777, 512, 10, 66, 83, 57, 51), 10, 1), 26, 1024, 2) in
  let b5 = mark_eq(validate_bll(write_bll_hdr(b4, 2176, 512, 10, 66, 83, 57, 51), 10, 1), 27, 1024, 2) in
  let b6 = mark_eq(validate_bll(write_bll_hdr(b5, 65535, 512, 10, 66, 83, 57, 51), 10, 1), 28, 1024, 2) in
  let b7 = mark_eq(validate_bll(write_bll_hdr(b6, 32776, 512, 10, 66, 83, 57, 50), 10, 1), 29, 1024, 3) in
  let b8 = mark_eq(validate_bll(write_bll_hdr(b7, 32776, 512, 10, 98, 115, 57, 51), 10, 1), 30, 1024, 3) in
  let b9 = mark_eq(validate_bll(write_bll_hdr(b8, 32776, 512, 10, 66, 83, 57, 0), 10, 1), 31, 1024, 3) in
  let b10 = mark_eq(validate_bll(write_bll_hdr(b9, 32776, 512, 10, 88, 83, 57, 51), 10, 1), 32, 1024, 3) in
  let b11 = mark_eq(validate_bll(write_bll_hdr(b10, 32776, 512, 10, 66, 82, 57, 51), 10, 1), 33, 1024, 3) in
  let b12 = mark_eq(validate_bll(write_valid_bll(b11, 0, 10), 10, 1), 34, 1024, 4) in
  let b13 = mark_eq(validate_bll(write_valid_bll(b12, 511, 10), 10, 1), 35, 1024, 4) in
  let b14 = mark_eq(validate_bll(write_valid_bll(b13, 64512, 10), 10, 1), 36, 1024, 4) in
  let b15 = mark_eq(validate_bll(write_valid_bll(b14, 65535, 10), 10, 1), 37, 1024, 4) in
  let b16 = mark_eq(validate_bll(write_valid_bll(b15, 512, 0), 10, 0), 38, 1024, 5) in
  let b17 = mark_eq(validate_bll(write_valid_bll(b16, 512, 9), 10, 0), 39, 1024, 5) in
  let b18 = mark_eq(validate_bll(write_valid_bll(b17, 512, 20), 16, 1), 40, 1024, 6) in
  let b19 = mark_eq(validate_bll(write_valid_bll(b18, 512, 16), 20, 1), 41, 1024, 6) in
  let b20 = mark_eq(validate_bll(write_valid_bll(b19, 64511, 11), 11, 1), 42, 1024, 7) in
  mark_eq(validate_bll(write_valid_bll(b20, 61440, 3082), 10, 0), 43, 1024, 7);

fn tally_a_step(s:ints, i:int, ctx:int) -> ints =
  let ok = r(s, 4096 + i) in
  let cur = r(s, 16004) in
  w(s, 16004, cur + ok);

fn tally_b_step(s:ints, i:int, ctx:int) -> ints =
  let ok = r(s, 4118 + i) in
  let cur = r(s, 16001) in
  w(s, 16001, cur + ok);

fn first_fail_step(s:ints, i:int, ctx:int) -> ints =
  let ff = r(s, 16003) in
  let ok = r(s, 4096 + i) in
  let nff = (ff == 0 && ok != 1) ? i + 1 : ff in
  w(s, 16003, nff);

fn main(s:ints) -> ints =
  let s1 = run_group_a(s) in
  let s2 = run_group_b(s1) in
  let s3 = w(w(w(s2, 16004, 0), 16001, 0), 16003, 0) in
  let s4 = iterate(tally_a_step, 22, s3, 0) in
  let s5 = iterate(tally_b_step, 22, s4, 0) in
  let s6 = iterate(first_fail_step, 44, s5, 0) in
  let a_pass = r(s6, 16004) in
  let b_pass = r(s6, 16001) in
  let passed = a_pass + b_pass in
  let overall = passed == 44 ? 1 : 0 in
  let b_ok = b_pass == 22 ? 1 : 0 in
  let s7 = w(s6, 16000, overall) in
  let s8 = w(s7, 16001, passed) in
  let s9 = w(s8, 16002, 44) in
  let s10 = w(s9, 16005, b_ok) in
  w(s10, 16006, 4344908);
