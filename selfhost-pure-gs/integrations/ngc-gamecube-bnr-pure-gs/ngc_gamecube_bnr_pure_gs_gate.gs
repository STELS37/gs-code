// Nintendo GameCube opening.bnr (BNR1/BNR2) Header & Metadata Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
//
// Modes:
//   mode=0 (meta slice): 32B header + meta_count * 320B metadata (BNR1: 1, BNR2: 1..6)
//   mode=1 (full BNR1) : 32B header + 6144B RGB5A3 icon (96*32*2) + 320B metadata = 6496B
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..6999]    : bounded input buffer
//   s[7000..7015] : parsed state
//     7000=err (0=OK, 1=trunc_hdr, 2=bad_magic, 3=bad_pad, 4=bad_size, 5=bad_text, 6=bad_mode)
//     7001=ver (1=BNR1, 2=BNR2), 7002=pad_ok, 7003=meta_off, 7004=meta_count,
//     7005=text_ok, 7006=bad_off, 7007=non_nul_chars, 7008=buf_len, 7009=mode
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, meta_ok, abi_ver=1, magic=0x424E5231)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn mk_hdr(s0:ints, ver:int, total_len:int) -> ints =
  let s1 = zero_range(s0, 0, total_len) in
  let s2 = w(w(w(s1, 0, 66), 1, 78), 2, 82) in
  w(s2, 3, ver == 2 ? 50 : 49);

fn write_sample_meta(s0:ints, off:int) -> ints =
  // Write ASCII title/maker/desc bytes across all 5 fields (32,32,64,64,128)
  let s1 = w(w(w(w(s0, off, 71), off + 1, 67), off + 2, 10), off + 32, 78) in
  let s2 = w(w(w(s1, off + 64, 71), off + 65, 97), off + 66, 109) in
  let s3 = w(w(w(s2, off + 128, 67), off + 129, 111), off + 192, 68) in
  w(w(s3, off + 193, 13), off + 194, 10);

fn pad_step(s:ints, i:int, _d:int) -> ints =
  let cur_ok = r(s, 7002) in
  let cur_bad = r(s, 7006) in
  let v = u8(s, 4 + i) in
  let is_bad = (cur_ok == 1 && v != 0) ? 1 : 0 in
  let s1 = w(s, 7002, is_bad == 1 ? 0 : cur_ok) in
  w(s1, 7006, is_bad == 1 ? (4 + i) : cur_bad);

fn text_step(s:ints, i:int, meta_off:int) -> ints =
  let cur_ok = r(s, 7005) in
  let cur_bad = r(s, 7006) in
  let cur_nn = r(s, 7007) in
  let off = meta_off + i in
  let b = u8(s, off) in
  let is_ok = (b == 0 || b == 10 || b == 13 || (b >= 32 && b <= 126)) ? 1 : 0 in
  let is_bad = (cur_ok == 1 && is_ok == 0) ? 1 : 0 in
  let s1 = w(s, 7005, is_bad == 1 ? 0 : cur_ok) in
  let s2 = w(s1, 7006, is_bad == 1 ? off : cur_bad) in
  w(s2, 7007, cur_nn + (b != 0 && is_ok == 1 ? 1 : 0));

fn parse_bnr(s_in:ints, buf_len:int, mode:int) -> ints =
  let s0 = zero_range(s_in, 7000, 16) in
  let s1 = w(w(w(w(s0, 7008, buf_len), 7009, mode), 7002, 1), 7005, 1) in
  let bad_mode = (mode != 0 && mode != 1) ? 1 : 0 in
  let trunc = buf_len < 32 ? 1 : 0 in
  let b0 = u8(s1, 0) in
  let b1 = u8(s1, 1) in
  let b2 = u8(s1, 2) in
  let b3 = u8(s1, 3) in
  let ver = (b0 == 66 && b1 == 78 && b2 == 82 && b3 == 49) ? 1 :
            (b0 == 66 && b1 == 78 && b2 == 82 && b3 == 50) ? 2 : 0 in
  let s2 = w(s1, 7001, ver) in
  let s3 = iterate(pad_step, 28, s2, 0) in
  let pad_ok = r(s3, 7002) in
  let meta_off = mode == 1 ? 6176 : 32 in
  let rem = buf_len - meta_off in
  let size_ok = mode == 1 ? (ver == 1 && buf_len == 6496 ? 1 : 0) :
    (rem >= 320 && (rem % 320) == 0 && (ver == 1 ? (rem == 320) : (rem <= 1920)) ? 1 : 0) in
  let meta_count = size_ok == 1 ? (rem / 320) : 0 in
  let hdr_err = bad_mode == 1 ? 6 :
    trunc == 1 ? 1 :
    ver == 0 ? 2 :
    pad_ok == 0 ? 3 :
    size_ok == 0 ? 4 : 0 in
  let s4 = w(w(s3, 7003, meta_off), 7004, meta_count) in
  let scan_len = hdr_err == 0 ? rem : 0 in
  let s5 = iterate(text_step, scan_len, s4, meta_off) in
  let text_ok = r(s5, 7005) in
  let final_err = hdr_err != 0 ? hdr_err : (text_ok == 0 ? 5 : 0) in
  w(s5, 7000, final_err);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn chk_err(s:ints, idx:int, want:int) -> ints =
  rec_chk(s, idx, r(s, 7000) == want ? 1 : 0);

fn run_t1a(s_in:ints) -> ints =
  let z0 = zero_range(s_in, 7936, 64) in
  // 0..1: valid BNR1 meta slice (352B, all NUL metadata)
  let a0 = chk_err(parse_bnr(mk_hdr(z0, 1, 352), 352, 0), 0, 0) in
  let k1 = (r(a0, 7001) == 1 && r(a0, 7002) == 1 && r(a0, 7004) == 1 && r(a0, 7005) == 1) ? 1 : 0 in
  let a1 = rec_chk(a0, 1, k1) in
  // 2..3: valid BNR1 meta slice with printable ASCII + CR/LF
  let t2 = write_sample_meta(mk_hdr(a1, 1, 352), 32) in
  let a2 = chk_err(parse_bnr(t2, 352, 0), 2, 0) in
  let k3 = (r(a2, 7007) == 12 && r(a2, 7003) == 32) ? 1 : 0 in
  let a3 = rec_chk(a2, 3, k3) in
  // 4..5: valid BNR2 meta slice with 1 locale (352B)
  let a4 = chk_err(parse_bnr(mk_hdr(a3, 2, 352), 352, 0), 4, 0) in
  let k5 = (r(a4, 7001) == 2 && r(a4, 7004) == 1) ? 1 : 0 in
  rec_chk(a4, 5, k5);

fn run_t1b(b0:ints) -> ints =
  // 6..7: valid BNR2 meta slice with 6 locales (32 + 1920 = 1952B)
  let b1 = chk_err(parse_bnr(mk_hdr(b0, 2, 1952), 1952, 0), 6, 0) in
  let k7 = (r(b1, 7001) == 2 && r(b1, 7004) == 6) ? 1 : 0 in
  let b2 = rec_chk(b1, 7, k7) in
  // 8..9: valid full BNR1 (32 + 6144 RGB5A3 + 320 = 6496B)
  let t8 = write_sample_meta(mk_hdr(b2, 1, 6496), 6176) in
  let b3 = chk_err(parse_bnr(t8, 6496, 1), 8, 0) in
  let k9 = (r(b3, 7003) == 6176 && r(b3, 7004) == 1 && r(b3, 7007) == 12) ? 1 : 0 in
  let b4 = rec_chk(b3, 9, k9) in
  // 10: valid printable boundary bytes 0x20 (space) and 0x7E (~)
  let t10 = w(w(mk_hdr(b4, 1, 352), 32, 32), 351, 126) in
  let b5 = chk_err(parse_bnr(t10, 352, 0), 10, 0) in
  // 11: valid BNR2 with 2 locales (672B) and non-zero pixel/text boundary
  let t11 = write_sample_meta(mk_hdr(b5, 2, 672), 352) in
  chk_err(parse_bnr(t11, 672, 0), 11, 0);

fn run_t2(c0:ints) -> ints =
  // 12..14: truncated header (< 32B)
  let c1 = chk_err(parse_bnr(mk_hdr(c0, 1, 32), 0, 0), 12, 1) in
  let c2 = chk_err(parse_bnr(mk_hdr(c1, 1, 32), 3, 0), 13, 1) in
  let c3 = chk_err(parse_bnr(mk_hdr(c2, 1, 32), 31, 0), 14, 1) in
  // 15..19: bad magic
  let c4 = chk_err(parse_bnr(w(mk_hdr(c3, 1, 352), 0, 65), 352, 0), 15, 2) in
  let c5 = chk_err(parse_bnr(w(mk_hdr(c4, 1, 352), 1, 65), 352, 0), 16, 2) in
  let c6 = chk_err(parse_bnr(w(mk_hdr(c5, 1, 352), 2, 65), 352, 0), 17, 2) in
  let c7 = chk_err(parse_bnr(w(mk_hdr(c6, 1, 352), 3, 48), 352, 0), 18, 2) in
  let c8 = chk_err(parse_bnr(w(mk_hdr(c7, 1, 352), 3, 51), 352, 0), 19, 2) in
  // 20..23: non-zero padding in 0x04..0x1F
  let c9 = parse_bnr(w(mk_hdr(c8, 1, 352), 4, 1), 352, 0) in
  let k20 = (r(c9, 7000) == 3 && r(c9, 7006) == 4) ? 1 : 0 in
  let c10 = rec_chk(c9, 20, k20) in
  let c11 = chk_err(parse_bnr(w(mk_hdr(c10, 1, 352), 15, 255), 352, 0), 21, 3) in
  let c12 = parse_bnr(w(mk_hdr(c11, 2, 352), 31, 1), 352, 0) in
  let k22 = (r(c12, 7000) == 3 && r(c12, 7006) == 31) ? 1 : 0 in
  let c13 = rec_chk(c12, 22, k22) in
  chk_err(parse_bnr(w(mk_hdr(c13, 1, 6496), 20, 42), 6496, 1), 23, 3);

fn run_t3(d0:ints) -> ints =
  // 24..31: size mismatch (meta slice & full mode)
  let d1 = chk_err(parse_bnr(mk_hdr(d0, 1, 352), 32, 0), 24, 4) in
  let d2 = chk_err(parse_bnr(mk_hdr(d1, 1, 352), 351, 0), 25, 4) in
  let d3 = chk_err(parse_bnr(mk_hdr(d2, 1, 353), 353, 0), 26, 4) in
  let d4 = chk_err(parse_bnr(mk_hdr(d3, 1, 672), 672, 0), 27, 4) in
  let d5 = chk_err(parse_bnr(mk_hdr(d4, 2, 500), 500, 0), 28, 4) in
  let d6 = chk_err(parse_bnr(mk_hdr(d5, 2, 2272), 2272, 0), 29, 4) in
  let d7 = chk_err(parse_bnr(mk_hdr(d6, 1, 6496), 6495, 1), 30, 4) in
  let d8 = chk_err(parse_bnr(mk_hdr(d7, 1, 6497), 6497, 1), 31, 4) in
  // 32..33: BNR2 rejected in full BNR1 mode; invalid mode=2
  let d9 = chk_err(parse_bnr(mk_hdr(d8, 2, 6496), 6496, 1), 32, 4) in
  chk_err(parse_bnr(mk_hdr(d9, 1, 352), 352, 2), 33, 6);

fn run_t4(e0:ints) -> ints =
  // 34..41: non-printable / control bytes in metadata rejected (err=5)
  let e1 = chk_err(parse_bnr(w(mk_hdr(e0, 1, 352), 32, 1), 352, 0), 34, 5) in
  let e2 = chk_err(parse_bnr(w(mk_hdr(e1, 1, 352), 33, 7), 352, 0), 35, 5) in
  let e3 = chk_err(parse_bnr(w(mk_hdr(e2, 1, 352), 64, 9), 352, 0), 36, 5) in
  let e4 = chk_err(parse_bnr(w(mk_hdr(e3, 1, 352), 96, 27), 352, 0), 37, 5) in
  let e5 = chk_err(parse_bnr(w(mk_hdr(e4, 1, 352), 160, 31), 352, 0), 38, 5) in
  let e6 = chk_err(parse_bnr(w(mk_hdr(e5, 1, 352), 224, 127), 352, 0), 39, 5) in
  let e7 = chk_err(parse_bnr(w(mk_hdr(e6, 1, 352), 351, 255), 352, 0), 40, 5) in
  // 41..42: bad byte in 2nd locale of BNR2 and exact bad_off in full BNR1 mode
  let e8 = parse_bnr(w(mk_hdr(e7, 2, 672), 400, 127), 672, 0) in
  let k41 = (r(e8, 7000) == 5 && r(e8, 7006) == 400) ? 1 : 0 in
  let e9 = rec_chk(e8, 41, k41) in
  let e10 = parse_bnr(w(mk_hdr(e9, 1, 6496), 6200, 8), 6496, 1) in
  let k42 = (r(e10, 7000) == 5 && r(e10, 7006) == 6200) ? 1 : 0 in
  let e11 = rec_chk(e10, 42, k42) in
  // 43: full BNR1 ignores arbitrary RGB5A3 pixel bytes in 0x20..0x181F
  let t43 = w(w(mk_hdr(e11, 1, 6496), 32, 255), 6175, 1) in
  chk_err(parse_bnr(t43, 6496, 1), 43, 0);

fn sum_step(s:ints, i:int, _d:int) -> ints =
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  let ok = r(s, 7944 + i) in
  let s1 = w(s, 7937, passed + (ok == 1 ? 1 : 0)) in
  w(s1, 7939, ok == 1 ? last_fail : i);

fn finalize_sum(s:ints) -> ints =
  let passed = r(s, 7937) in
  let s1 = w(s, 7936, passed == 44 ? 1 : 0) in
  let s2 = w(s1, 7938, 44) in
  let s3 = w(s2, 7940, passed == 44 ? 1 : 0) in
  let s4 = w(s3, 7941, passed == 44 ? 1 : 0) in
  let s5 = w(s4, 7942, 1) in
  w(s5, 7943, 1112429105);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_t4(run_t3(run_t2(run_t1b(run_t1a(s))))), 0));
