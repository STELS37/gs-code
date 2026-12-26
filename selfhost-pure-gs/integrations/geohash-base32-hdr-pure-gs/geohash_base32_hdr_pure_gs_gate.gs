// Geohash Base32 Encoding/Decoding & WGS84 Bounding-Box Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, flat iterate(...) (zero nested iterate),
// zero recursion, zero signed i32 bit-31 shifts, zero reserved keyword "record",
// zero eager ints_set inside nested ternaries (all conditional writes via helpers).
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..31]      : input ASCII geohash bytes (length 1..12)
//   s[1024..1063] : decoder state & outputs
//     1024=err (0=OK, 1=empty/len0, 2=len>12, 3=ctrl_byte, 4=bad_char_invalid_alpha,
//               5=bounds_err, 6=roundtrip_err, 7=containment_err)
//     1025=in_len, 1026=ctrl_err, 1027=alpha_err, 1028=bit_idx,
//     1029=min_lon_e6, 1030=max_lon_e6, 1031=min_lat_e6, 1032=max_lat_e6,
//     1033=mid_lon_e6, 1034=mid_lat_e6,
//     1035=lon_code, 1036=lat_code, 1037=lon_bits, 1038=lat_bits,
//     1039=rt_mismatch, 1072=parent_min_lon, 1073=parent_max_lon,
//     1074=parent_min_lat, 1075=parent_max_lat,
//     1044=enc_bits, 1045=enc_acc, 1046=enc_out_pos,
//     1047=enc_lon_lo, 1048=enc_lon_hi, 1049=enc_lat_lo, 1050=enc_lat_hi,
//     1051=wgs_err
//   s[2048..2063] : re-encoded ASCII geohash output bytes (up to 12 B)
//   s[2080..2143] : unpacked bit buffer (up to 60 bits: 5 * 12)
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, fmt_ok, abi_ver=1, magic=0x47484232)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn w_if(s:ints, slot:int, go:int, val:int) -> ints =
  let cur = r(s, slot) in w(s, slot, go == 1 ? val : cur);

fn set_flag(s:ints, slot:int, cond:int) -> ints =
  let cur = r(s, slot) in w(s, slot, cond == 1 ? 1 : cur);

fn inc_if(s:ints, slot:int, cond:int) -> ints =
  let cur = r(s, slot) in w(s, slot, cur + (cond == 1 ? 1 : 0));

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// Geohash Base32 alphabet: 0123456789bcdefghjkmnpqrstuvwxyz
// Explicitly rejects a(97), i(105), l(108), o(111), uppercase, whitespace, non-alnum.
fn b32_decode(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 98 && c <= 104) ? (c - 88) :     // b..h -> 10..16
  (c == 106 || c == 107) ? (c - 89) :    // j,k  -> 17,18
  (c == 109 || c == 110) ? (c - 90) :    // m,n  -> 19,20
  (c >= 112 && c <= 122) ? (c - 91) :    // p..z -> 21..31
  (0 - 1);

fn b32_encode(v:int) -> int =
  let x = v & 31 in
  x <= 9 ? (x + 48) :
  x <= 16 ? (x + 88) :
  x <= 18 ? (x + 89) :
  x <= 20 ? (x + 90) :
  (x + 91);

// Bisect a single bit into interval [lo_slot, hi_slot] (strictly signed-i32 safe: hi-lo <= 360_000_000)
fn bisect_interval_if(s:ints, go:int, lo_slot:int, hi_slot:int, bit:int) -> ints =
  let lo = r(s, lo_slot) in
  let hi = r(s, hi_slot) in
  let span = hi - lo in
  let mid = lo + (span >> 1) in
  let s1 = w_if(s, lo_slot, (go == 1 && bit == 1) ? 1 : 0, mid) in
  w_if(s1, hi_slot, (go == 1 && bit == 0) ? 1 : 0, mid);

// Decode step: validate char i, unpack 5 bits MSB-first into s[2080..], bisect WGS84 bbox & pack lon/lat codes
fn unpack_char_bits(s:ints, go:int, base:int, v:int) -> ints =
  let s1 = w_if(s, base + 0, go, (v >> 4) & 1) in
  let s2 = w_if(s1, base + 1, go, (v >> 3) & 1) in
  let s3 = w_if(s2, base + 2, go, (v >> 2) & 1) in
  let s4 = w_if(s3, base + 3, go, (v >> 1) & 1) in
  w_if(s4, base + 4, go, v & 1);

fn char_step(s:ints, i:int, _d:int) -> ints =
  let c = u8(s, i) in
  let is_ctrl = ((c < 32) || c == 127) ? 1 : 0 in
  let d = b32_decode(c) in
  let bad = d < 0 ? 1 : 0 in
  let ok = (is_ctrl == 0 && bad == 0) ? 1 : 0 in
  let s1 = set_flag(s, 1026, is_ctrl) in
  let s2 = set_flag(s1, 1027, (is_ctrl == 0 && bad == 1) ? 1 : 0) in
  unpack_char_bits(s2, ok, 2080 + i * 5, d >= 0 ? d : 0);

// Process unpacked bit bi (0..5*len-1): even = longitude, odd = latitude
fn bit_step(s:ints, bi:int, _d:int) -> ints =
  let bit = r(s, 2080 + bi) in
  let is_lon = (bi & 1) == 0 ? 1 : 0 in
  let is_lat = (bi & 1) == 1 ? 1 : 0 in
  let lcode = r(s, 1035) in
  let tcode = r(s, 1036) in
  let s1 = bisect_interval_if(s, is_lon, 1029, 1030, bit) in
  let s2 = bisect_interval_if(s1, is_lat, 1031, 1032, bit) in
  let s3 = w_if(s2, 1035, is_lon, (lcode << 1) | bit) in
  let s4 = w_if(s3, 1036, is_lat, (tcode << 1) | bit) in
  let s5 = inc_if(s4, 1037, is_lon) in
  inc_if(s5, 1038, is_lat);

// Re-encode step: extract 5 bits for char i from packed (lon_code, lat_code)
fn get_packed_bit(s:ints, bi:int) -> int =
  let is_lon = (bi & 1) == 0 ? 1 : 0 in
  let lb = r(s, 1037) in
  let tb = r(s, 1038) in
  let lc = r(s, 1035) in
  let tc = r(s, 1036) in
  let pos = bi >> 1 in
  let shift_l = lb - 1 - pos in
  let shift_t = tb - 1 - pos in
  is_lon == 1 ? ((shift_l >= 0 ? (lc >> shift_l) : 0) & 1) :
                ((shift_t >= 0 ? (tc >> shift_t) : 0) & 1);

fn reenc_step(s:ints, i:int, _d:int) -> ints =
  let base = i * 5 in
  let b4 = get_packed_bit(s, base + 0) in
  let b3 = get_packed_bit(s, base + 1) in
  let b2 = get_packed_bit(s, base + 2) in
  let b1 = get_packed_bit(s, base + 3) in
  let b0 = get_packed_bit(s, base + 4) in
  let val = (b4 << 4) | (b3 << 3) | (b2 << 2) | (b1 << 1) | b0 in
  let ch = b32_encode(val) in
  let orig = u8(s, i) in
  let s1 = w(s, 2048 + i, ch) in
  set_flag(s1, 1039, ch != orig ? 1 : 0);

// Center-point WGS84 re-computation & bounds check
fn finish_bounds(s:ints) -> ints =
  let min_lon = r(s, 1029) in
  let max_lon = r(s, 1030) in
  let min_lat = r(s, 1031) in
  let max_lat = r(s, 1032) in
  let mid_lon = min_lon + ((max_lon - min_lon) >> 1) in
  let mid_lat = min_lat + ((max_lat - min_lat) >> 1) in
  let bad = (min_lon > max_lon || min_lat > max_lat ||
             min_lon < (0 - 180000000) || max_lon > 180000000 ||
             min_lat < (0 - 90000000) || max_lat > 90000000) ? 1 : 0 in
  let s1 = w(s, 1033, mid_lon) in
  let s2 = w(s1, 1034, mid_lat) in
  set_flag(s2, 1051, bad);

fn compute_err(s:ints) -> int =
  let len = r(s, 1025) in
  let ce = r(s, 1026) in
  let ae = r(s, 1027) in
  let we = r(s, 1051) in
  let rt = r(s, 1039) in
  len <= 0 ? 1 :
  len > 12 ? 2 :
  ce == 1 ? 3 :
  ae == 1 ? 4 :
  we == 1 ? 5 :
  rt == 1 ? 6 : 0;

fn clear_state(s:ints) -> ints =
  let s1 = zero_range(zero_range(zero_range(s, 1024, 40), 2048, 16), 2080, 64) in
  w(w(w(w(s1, 1029, 0 - 180000000), 1030, 180000000), 1031, 0 - 90000000), 1032, 90000000);

fn decode_fin(s:ints) -> ints =
  w(s, 1024, compute_err(s));

fn decode_geohash(s:ints, in_len:int) -> ints =
  let ok_len = (in_len >= 1 && in_len <= 12) ? 1 : 0 in
  let s0 = w(clear_state(s), 1025, in_len) in
  let s1 = iterate(char_step, ok_len == 1 ? in_len : 0, s0, 0) in
  let s2 = iterate(bit_step, ok_len == 1 ? (in_len * 5) : 0, s1, 0) in
  let s3 = finish_bounds(s2) in
  let s4 = iterate(reenc_step, ok_len == 1 ? in_len : 0, s3, 0) in
  decode_fin(s4);

// Save current bbox into parent slots (1072..1075)
fn save_parent(s:ints) -> ints =
  let s1 = w(s, 1072, r(s, 1029)) in
  let s2 = w(s1, 1073, r(s1, 1030)) in
  let s3 = w(s2, 1074, r(s2, 1031)) in
  w(s3, 1075, r(s3, 1032));

// Check child bbox is strictly inside parent bbox
fn is_contained(s:ints) -> int =
  (r(s, 1024) == 0 &&
   r(s, 1072) <= r(s, 1029) && r(s, 1030) <= r(s, 1073) &&
   r(s, 1074) <= r(s, 1031) && r(s, 1032) <= r(s, 1075)) ? 1 : 0;

// Byte buffer helpers
fn pb(s:ints, p:int, v:int) -> ints = w(s, p, v & 255);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  pb(pb(pb(pb(s, p, a), p+1, b), p+2, c), p+3, d);
fn w5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> ints =
  pb(w4(s, p, a, b, c, d), p+4, e);
fn w12(s:ints, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, i:int, j:int, k:int, l:int) -> ints =
  w4(w4(w4(s, 0, a, b, c, d), 4, e, f, g, h), 8, i, j, k, l);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  let cur_p = r(s, 7937) in
  let cur_lf = r(s, 7939) in
  let s1 = w(s, 7944 + idx, ok == 1 ? 1 : 0) in
  let s2 = w(s1, 7937, ok == 1 ? (cur_p + 1) : cur_p) in
  w(s2, 7939, ok == 1 ? cur_lf : idx);

fn chk_err(v:ints, idx:int, want:int) -> ints =
  rec_chk(v, idx, r(v, 1024) == want ? 1 : 0);

fn chk_ok_len_bits(v:ints, idx:int, want_len:int, want_lb:int, want_tb:int) -> ints =
  rec_chk(v, idx, (r(v, 1024) == 0 && r(v, 1025) == want_len && r(v, 1037) == want_lb && r(v, 1038) == want_tb) ? 1 : 0);

fn chk_bbox_in(v:ints, idx:int, lo_lon:int, hi_lon:int, lo_lat:int, hi_lat:int) -> ints =
  rec_chk(v, idx, (r(v, 1024) == 0 &&
    r(v, 1033) >= lo_lon && r(v, 1033) <= hi_lon &&
    r(v, 1034) >= lo_lat && r(v, 1034) <= hi_lat) ? 1 : 0);

fn chk_parent_child(s:ints, idx:int, plen:int, clen:int) -> ints =
  let v1 = save_parent(decode_geohash(s, plen)) in
  let v2 = decode_geohash(v1, clen) in
  rec_chk(v2, idx, is_contained(v2));

fn chk_exact_bounds(v:ints, idx:int, min_lon:int, max_lon:int, min_lat:int, max_lat:int) -> ints =
  rec_chk(v, idx, (r(v, 1024) == 0 &&
    r(v, 1029) == min_lon && r(v, 1030) == max_lon &&
    r(v, 1031) == min_lat && r(v, 1032) == max_lat) ? 1 : 0);

// 44 self-test vectors
// 0: "u4pruydqqvj" (classic 11-char, Jutland DK ~57.649N, 10.407E)
fn test_00(s:ints) -> ints =
  let b = w12(zero_range(s, 0, 16), 117,52,112,114,117,121,100,113,113,118,106,0) in
  chk_ok_len_bits(decode_geohash(b, 11), 0, 11, 28, 27);
// 1: "u4pruydqqvj" center WGS84 check
fn test_01(s:ints) -> ints =
  let b = w12(zero_range(s, 0, 16), 117,52,112,114,117,121,100,113,113,118,106,0) in
  chk_bbox_in(decode_geohash(b, 11), 1, 10400000, 10420000, 57640000, 57660000);
// 2: "ezs42" (classic 5-char, ~42.6N, -5.6W)
fn test_02(s:ints) -> ints =
  let b = w5(zero_range(s, 0, 16), 0, 101,122,115,52,50) in
  chk_bbox_in(decode_geohash(b, 5), 2, 0 - 5650000, 0 - 5550000, 42550000, 42650000);
// 3: "9q8yy" (classic 5-char, San Francisco ~37.77N, -122.42W)
fn test_03(s:ints) -> ints =
  let b = w5(zero_range(s, 0, 16), 0, 57,113,56,121,121) in
  chk_bbox_in(decode_geohash(b, 5), 3, 0 - 122460000, 0 - 122370000, 37740000, 37800000);
// 4: "gbsuv" (classic 5-char, ~48.66N, -4.33W)
fn test_04(s:ints) -> ints =
  let b = w5(zero_range(s, 0, 16), 0, 103,98,115,117,118) in
  chk_bbox_in(decode_geohash(b, 5), 4, 0 - 4360000, 0 - 4290000, 48640000, 48700000);
// 5: "0" (1 char: 3 lon bits, 2 lat bits -> [-180,-135] x [-90,-45])
fn test_05(s:ints) -> ints =
  chk_exact_bounds(decode_geohash(pb(zero_range(s, 0, 16), 0, 48), 1), 5, 0 - 180000000, 0 - 135000000, 0 - 90000000, 0 - 45000000);
// 6: "z" (1 char: [135,180] x [45,90])
fn test_06(s:ints) -> ints =
  chk_exact_bounds(decode_geohash(pb(zero_range(s, 0, 16), 0, 122), 1), 6, 135000000, 180000000, 45000000, 90000000);
// 7: "s" (1 char: [0,45] x [0,45])
fn test_07(s:ints) -> ints =
  chk_exact_bounds(decode_geohash(pb(zero_range(s, 0, 16), 0, 115), 1), 7, 0, 45000000, 0, 45000000);
// 8: "000000000000" (12-char min corner)
fn test_08(s:ints) -> ints =
  let b = w12(zero_range(s, 0, 16), 48,48,48,48,48,48,48,48,48,48,48,48) in
  chk_ok_len_bits(decode_geohash(b, 12), 8, 12, 30, 30);
// 9: "zzzzzzzzzzzz" (12-char max corner)
fn test_09(s:ints) -> ints =
  let b = w12(zero_range(s, 0, 16), 122,122,122,122,122,122,122,122,122,122,122,122) in
  chk_ok_len_bits(decode_geohash(b, 12), 9, 12, 30, 30);
// 10: "u4pruydqqvj" parent(10) contains child(11)
fn test_10(s:ints) -> ints =
  let b = w12(zero_range(s, 0, 16), 117,52,112,114,117,121,100,113,113,118,106,0) in
  chk_parent_child(b, 10, 10, 11);
// 11: "ezs42" parent(4) contains child(5)
fn test_11(s:ints) -> ints =
  chk_parent_child(w5(zero_range(s, 0, 16), 0, 101,122,115,52,50), 11, 4, 5);
// 12: "9q8yy" parent(1) contains child(5)
fn test_12(s:ints) -> ints =
  chk_parent_child(w5(zero_range(s, 0, 16), 0, 57,113,56,121,121), 12, 1, 5);
// 13: "gbsuv" parent(3) contains child(5)
fn test_13(s:ints) -> ints =
  chk_parent_child(w5(zero_range(s, 0, 16), 0, 103,98,115,117,118), 13, 3, 5);
// 14: "s000" (equator / prime meridian edge)
fn test_14(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 115,48,48,48), 4), 14, 0);
// 15: "7zzz" (equator / prime meridian SW edge)
fn test_15(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 55,122,122,122), 4), 15, 0);
// 16: "0123456789" (all digits valid)
fn test_16(s:ints) -> ints =
  let b = w12(zero_range(s, 0, 16), 48,49,50,51,52,53,54,55,56,57,0,0) in
  chk_err(decode_geohash(b, 10), 16, 0);
// 17: "bcdefghjkmnp" (first half alpha valid)
fn test_17(s:ints) -> ints =
  let b = w12(zero_range(s, 0, 16), 98,99,100,101,102,103,104,106,107,109,110,112) in
  chk_err(decode_geohash(b, 12), 17, 0);
// 18: "qrstuvwxyz" (second half alpha valid)
fn test_18(s:ints) -> ints =
  let b = w12(zero_range(s, 0, 16), 113,114,115,116,117,118,119,120,121,122,0,0) in
  chk_err(decode_geohash(b, 10), 18, 0);
// 19: "u4" (len 2: 5 lon bits, 5 lat bits)
fn test_19(s:ints) -> ints =
  chk_ok_len_bits(decode_geohash(w4(zero_range(s, 0, 16), 0, 117,52,0,0), 2), 19, 2, 5, 5);
// 20: "u4p" (len 3: 8 lon bits, 7 lat bits)
fn test_20(s:ints) -> ints =
  chk_ok_len_bits(decode_geohash(w4(zero_range(s, 0, 16), 0, 117,52,112,0), 3), 20, 3, 8, 7);
// 21: "u4pr" (len 4: 10 lon bits, 10 lat bits)
fn test_21(s:ints) -> ints =
  chk_ok_len_bits(decode_geohash(w4(zero_range(s, 0, 16), 0, 117,52,112,114), 4), 21, 4, 10, 10);
// 22: "u4pruyd" (len 7: 18 lon bits, 17 lat bits)
fn test_22(s:ints) -> ints =
  let b = w12(zero_range(s, 0, 16), 117,52,112,114,117,121,100,0,0,0,0,0) in
  chk_ok_len_bits(decode_geohash(b, 7), 22, 7, 18, 17);
// 23: "u4pruydqq" (len 9: 23 lon bits, 22 lat bits)
fn test_23(s:ints) -> ints =
  let b = w12(zero_range(s, 0, 16), 117,52,112,114,117,121,100,113,113,0,0,0) in
  chk_ok_len_bits(decode_geohash(b, 9), 23, 9, 23, 22);
// Invalid vectors (24..43)
// 24: empty (len 0) -> err 1
fn test_24(s:ints) -> ints =
  chk_err(decode_geohash(zero_range(s, 0, 16), 0), 24, 1);
// 25: negative len (-1) -> err 1
fn test_25(s:ints) -> ints =
  chk_err(decode_geohash(zero_range(s, 0, 16), 0 - 1), 25, 1);
// 26: len 13 (>12) -> err 2
fn test_26(s:ints) -> ints =
  chk_err(decode_geohash(zero_range(s, 0, 16), 13), 26, 2);
// 27: len 20 (>12) -> err 2
fn test_27(s:ints) -> ints =
  chk_err(decode_geohash(zero_range(s, 0, 16), 20), 27, 2);
// 28: NUL byte -> err 3
fn test_28(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 101,122,0,52), 4), 28, 3);
// 29: control byte 0x0A -> err 3
fn test_29(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 101,122,115,10), 4), 29, 3);
// 30: DEL byte 0x7F -> err 3
fn test_30(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 127,122,115,52), 4), 30, 3);
// 31: forbidden 'a' -> err 4
fn test_31(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 97,122,115,52), 4), 31, 4);
// 32: forbidden 'i' -> err 4
fn test_32(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 101,105,115,52), 4), 32, 4);
// 33: forbidden 'l' -> err 4
fn test_33(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 101,122,108,52), 4), 33, 4);
// 34: forbidden 'o' -> err 4
fn test_34(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 101,122,115,111), 4), 34, 4);
// 35: uppercase 'U' -> err 4
fn test_35(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 85,52,112,114), 4), 35, 4);
// 36: uppercase 'Z' -> err 4
fn test_36(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 90,52,112,114), 4), 36, 4);
// 37: leading space -> err 4
fn test_37(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 32,117,52,112), 4), 37, 4);
// 38: trailing space -> err 4
fn test_38(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 117,52,112,32), 4), 38, 4);
// 39: hyphen '-' -> err 4
fn test_39(s:ints) -> ints =
  chk_err(decode_geohash(w4(zero_range(s, 0, 16), 0, 117,45,112,114), 4), 39, 4);
// 40: single 'a' -> err 4
fn test_40(s:ints) -> ints =
  chk_err(decode_geohash(pb(zero_range(s, 0, 16), 0, 97), 1), 40, 4);
// 41: single 'i' -> err 4
fn test_41(s:ints) -> ints =
  chk_err(decode_geohash(pb(zero_range(s, 0, 16), 0, 105), 1), 41, 4);
// 42: single 'l' -> err 4
fn test_42(s:ints) -> ints =
  chk_err(decode_geohash(pb(zero_range(s, 0, 16), 0, 108), 1), 42, 4);
// 43: single 'o' -> err 4
fn test_43(s:ints) -> ints =
  chk_err(decode_geohash(pb(zero_range(s, 0, 16), 0, 111), 1), 43, 4);

fn set_overall(s:ints) -> ints =
  let p = r(s, 7937) in
  w(s, 7936, p == 44 ? 1 : 0);

fn main(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(w(
    zero_range(s, 7936, 56),
    7936, 0), 7937, 0), 7938, 44), 7939, 0 - 1),
    7940, 1), 7941, 1), 7942, 1), 7943, 1195917874) in
  let s1 = test_00(s0) in let s2 = test_01(s1) in let s3 = test_02(s2) in let s4 = test_03(s3) in
  let s5 = test_04(s4) in let s6 = test_05(s5) in let s7 = test_06(s6) in let s8 = test_07(s7) in
  let s9 = test_08(s8) in let s10 = test_09(s9) in let s11 = test_10(s10) in let s12 = test_11(s11) in
  let s13 = test_12(s12) in let s14 = test_13(s13) in let s15 = test_14(s14) in let s16 = test_15(s15) in
  let s17 = test_16(s16) in let s18 = test_17(s17) in let s19 = test_18(s18) in let s20 = test_19(s19) in
  let s21 = test_20(s20) in let s22 = test_21(s21) in let s23 = test_22(s22) in let s24 = test_23(s23) in
  let s25 = test_24(s24) in let s26 = test_25(s25) in let s27 = test_26(s26) in let s28 = test_27(s27) in
  let s29 = test_28(s28) in let s30 = test_29(s29) in let s31 = test_30(s30) in let s32 = test_31(s31) in
  let s33 = test_32(s32) in let s34 = test_33(s33) in let s35 = test_34(s34) in let s36 = test_35(s35) in
  let s37 = test_36(s36) in let s38 = test_37(s37) in let s39 = test_38(s38) in let s40 = test_39(s39) in
  let s41 = test_40(s40) in let s42 = test_41(s41) in let s43 = test_42(s42) in let s44 = test_43(s43) in
  set_overall(s44);
