// Pure-GS zero-libc MessagePack Wire Format Security Guard
// Strict linear s:ints, zero recursion, zero libc, no signed i32 bit-31 shifts.
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)
// Summary: (err=0, total, passed, failed, ok_cnt, abi_ver=1, magic=0x4d534750 "MSGP", det_ok)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u16be(s:ints, p:int) -> int = r(s, p) * 256 + r(s, p + 1);
fn u32hi(s:ints, p:int) -> int = r(s, p) * 256 + r(s, p + 1);
fn u32lo(s:ints, p:int) -> int = r(s, p + 2) * 256 + r(s, p + 3);
fn is_ext_type_ok(t:int) -> int = (t <= 127 || t == 255) ? 1 : 0;
fn is_fixext_len(l:int) -> int = (l == 1 || l == 2 || l == 4 || l == 8 || l == 16) ? 1 : 0;
fn is_canon_i16(b1:int, b2:int) -> int = ((b1 == 0 && b2 <= 127) || (b1 == 255 && b2 >= 128)) ? 0 : 1;
fn is_canon_i32(b1:int, b2:int, b3:int, b4:int) -> int = ((b1 == 0 && b2 == 0 && b3 <= 127) || (b1 == 255 && b2 == 255 && b3 >= 128)) ? 0 : 1;
fn is_canon_i64(s:ints, p:int) -> int = ((r(s, p)==0 && r(s, p+1)==0 && r(s, p+2)==0 && r(s, p+3)==0 && r(s, p+4)<=127) || (r(s, p)==255 && r(s, p+1)==255 && r(s, p+2)==255 && r(s, p+3)==255 && r(s, p+4)>=128)) ? 0 : 1;

fn ascii_step(s:ints, i:int) -> ints =
  (r(s, 1000) != 0 || i >= r(s, 1007)) ? s :
  ((r(s, r(s, 1006) + i) < 32 || r(s, r(s, 1006) + i) > 126) ? w(s, 1000, 6) : s);

fn cmp_bytes_step(s:ints, i:int) -> ints =
  (r(s, 1013) == 0 || i >= r(s, 1012)) ? s :
  (r(s, r(s, 1010) + i) != r(s, r(s, 1011) + i) ? w(s, 1013, 0) : s);

fn after_cmp(s:ints) -> ints = r(s, 1013) == 1 ? w(s, 1008, 1) : s;

fn check_one_prev_key(s:ints, prev_off:int, prev_len:int) -> ints =
  prev_len != r(s, 1014) ? s :
  after_cmp(iterate(cmp_bytes_step, prev_len, w(w(w(w(s, 1010, prev_off), 1011, r(s, 1005)), 1012, prev_len), 1013, 1)));

fn dup_key_step(s:ints, i:int) -> ints =
  (r(s, 1008) == 1 || i >= r(s, 1015)) ? s :
  check_one_prev_key(s, r(s, 2200 + r(s, 1016) * 32 + i), r(s, 2600 + r(s, 1016) * 32 + i));

fn after_dup_scan(s:ints, d:int, ks:int, kl:int, kc:int) -> ints =
  r(s, 1008) == 1 ? w(s, 1000, 8) :
  w(w(w(s, 2200 + d * 32 + kc, ks), 2600 + d * 32 + kc, kl), 2160 + d, kc + 1);

fn record_key_at(s:ints, d:int, ks:int, kl:int) -> ints =
  after_dup_scan(iterate(dup_key_step, r(s, 2160 + d), w(w(w(w(s, 1008, 0), 1014, kl), 1015, r(s, 2160 + d)), 1016, d)), d, ks, kl, r(s, 2160 + d));

fn pop_empty_step(s:ints, i:int) -> ints =
  (r(s, 1003) == 0 || r(s, 2100 + r(s, 1003) - 1) > 0) ? s :
  w(s, 1003, r(s, 1003) - 1);

fn after_pop(s:ints) -> ints = (r(s, 1000) == 0 && r(s, 1003) == 0) ? w(s, 1004, 1) : s;

fn finish_item_stack(s:ints, end_pos:int) -> ints =
  r(s, 1000) != 0 ? s :
  (r(s, 1003) == 0 ? w(w(s, 1001, end_pos), 1004, 1) :
  (r(s, 2120 + r(s, 1003) - 1) == 1 && r(s, 2140 + r(s, 1003) - 1) == 1 ?
    after_pop(iterate(pop_empty_step, 8,
      w(w(w(record_key_at(s, r(s, 1003) - 1, r(s, 1005), end_pos - r(s, 1005)),
        1001, end_pos),
        2140 + r(s, 1003) - 1, 0),
        2100 + r(s, 1003) - 1, r(s, 2100 + r(s, 1003) - 1) - 1))) :
    after_pop(iterate(pop_empty_step, 8,
      w(w(w(s, 1001, end_pos),
        2140 + r(s, 1003) - 1, r(s, 2120 + r(s, 1003) - 1) == 1 ? 1 : 0),
        2100 + r(s, 1003) - 1, r(s, 2100 + r(s, 1003) - 1) - 1)))));

fn push_container(s:ints, new_pos:int, is_map:int, count:int) -> ints =
  count > 32 ? w(s, 1000, 7) :
  (count == 0 ? finish_item_stack(s, new_pos) :
  (r(s, 1003) >= 8 ? w(s, 1000, 5) :
  w(w(w(w(w(w(s,
    2100 + r(s, 1003), is_map == 1 ? (count * 2) : count),
    2120 + r(s, 1003), is_map),
    2140 + r(s, 1003), is_map),
    2160 + r(s, 1003), 0),
    1003, r(s, 1003) + 1),
    1001, new_pos)));

fn consume_parent_before_push(s:ints, is_map:int, count:int) -> ints =
  r(s, 1003) == 0 ? s :
  (r(s, 2120 + r(s, 1003) - 1) == 1 && r(s, 2140 + r(s, 1003) - 1) == 1 ?
    w(s, 1000, 8) :
  w(w(s, 2140 + r(s, 1003) - 1, r(s, 2120 + r(s, 1003) - 1) == 1 ? 1 : 0),
    2100 + r(s, 1003) - 1, r(s, 2100 + r(s, 1003) - 1) - 1));

fn open_container(s:ints, new_pos:int, is_map:int, count:int) -> ints =
  count > 32 ? w(s, 1000, 7) :
  (count == 0 ? finish_item_stack(s, new_pos) :
  (r(s, 1003) >= 8 ? w(s, 1000, 5) :
  push_container(consume_parent_before_push(s, is_map, count), new_pos, is_map, count)));

fn parse_str_bytes(s:ints, soff:int, slen:int) -> ints =
  soff + slen > r(s, 1002) ? w(s, 1000, 1) :
  finish_item_stack(iterate(ascii_step, slen, w(w(s, 1006, soff), 1007, slen)), soff + slen);

fn parse_bin_bytes(s:ints, boff:int, blen:int) -> ints =
  boff + blen > r(s, 1002) ? w(s, 1000, 1) : finish_item_stack(s, boff + blen);

fn parse_ext_bytes(s:ints, toff:int, elen:int) -> ints =
  toff + 1 + elen > r(s, 1002) ? w(s, 1000, 1) :
  (is_ext_type_ok(r(s, toff)) == 0 ? w(s, 1000, 9) :
  (elen > 64 ? w(s, 1000, 9) : finish_item_stack(s, toff + 1 + elen)));

fn parse_item(s:ints, p:int, n:int, b:int) -> ints =
  b <= 127 ? finish_item_stack(s, p + 1) :
  (b >= 224 ? finish_item_stack(s, p + 1) :
  ((b >= 128 && b <= 143) ? open_container(s, p + 1, 1, b - 128) :
  ((b >= 144 && b <= 159) ? open_container(s, p + 1, 0, b - 144) :
  ((b >= 160 && b <= 191) ? parse_str_bytes(s, p + 1, b - 160) :
  (b == 192 || b == 194 || b == 195 ? finish_item_stack(s, p + 1) :
  (b == 193 ? w(s, 1000, 2) :
  (b == 196 ? (p + 2 > n ? w(s, 1000, 1) : parse_bin_bytes(s, p + 2, r(s, p + 1))) :
  (b == 197 ? (p + 3 > n ? w(s, 1000, 1) : (u16be(s, p + 1) < 256 ? w(s, 1000, 3) : parse_bin_bytes(s, p + 3, u16be(s, p + 1)))) :
  (b == 198 ? (p + 5 > n ? w(s, 1000, 1) : (u32hi(s, p + 1) == 0 ? w(s, 1000, 3) : w(s, 1000, 1))) :
  (b == 199 ? (p + 3 > n ? w(s, 1000, 1) : (is_fixext_len(r(s, p + 1)) == 1 ? w(s, 1000, 3) : parse_ext_bytes(s, p + 2, r(s, p + 1)))) :
  (b == 200 ? (p + 4 > n ? w(s, 1000, 1) : (u16be(s, p + 1) < 256 ? w(s, 1000, 3) : parse_ext_bytes(s, p + 3, u16be(s, p + 1)))) :
  (b == 201 ? (p + 6 > n ? w(s, 1000, 1) : (u32hi(s, p + 1) == 0 ? w(s, 1000, 3) : w(s, 1000, 9))) :
  (b == 202 ? (p + 5 > n ? w(s, 1000, 1) : finish_item_stack(s, p + 5)) :
  (b == 203 ? (p + 9 > n ? w(s, 1000, 1) : finish_item_stack(s, p + 9)) :
  (b == 204 ? (p + 2 > n ? w(s, 1000, 1) : (r(s, p + 1) < 128 ? w(s, 1000, 3) : finish_item_stack(s, p + 2))) :
  (b == 205 ? (p + 3 > n ? w(s, 1000, 1) : (u16be(s, p + 1) < 256 ? w(s, 1000, 3) : finish_item_stack(s, p + 3))) :
  (b == 206 ? (p + 5 > n ? w(s, 1000, 1) : (u32hi(s, p + 1) == 0 ? w(s, 1000, 3) : finish_item_stack(s, p + 5))) :
  (b == 207 ? (p + 9 > n ? w(s, 1000, 1) : ((u32hi(s, p + 1) == 0 && u32lo(s, p + 1) == 0) ? w(s, 1000, 3) : finish_item_stack(s, p + 9))) :
  (b == 208 ? (p + 2 > n ? w(s, 1000, 1) : ((r(s, p + 1) < 128 || r(s, p + 1) >= 224) ? w(s, 1000, 3) : finish_item_stack(s, p + 2))) :
  (b == 209 ? (p + 3 > n ? w(s, 1000, 1) : (is_canon_i16(r(s, p + 1), r(s, p + 2)) == 0 ? w(s, 1000, 3) : finish_item_stack(s, p + 3))) :
  (b == 210 ? (p + 5 > n ? w(s, 1000, 1) : (is_canon_i32(r(s, p + 1), r(s, p + 2), r(s, p + 3), r(s, p + 4)) == 0 ? w(s, 1000, 3) : finish_item_stack(s, p + 5))) :
  (b == 211 ? (p + 9 > n ? w(s, 1000, 1) : (is_canon_i64(s, p + 1) == 0 ? w(s, 1000, 3) : finish_item_stack(s, p + 9))) :
  (b == 212 ? parse_ext_bytes(s, p + 1, 1) :
  (b == 213 ? parse_ext_bytes(s, p + 1, 2) :
  (b == 214 ? parse_ext_bytes(s, p + 1, 4) :
  (b == 215 ? parse_ext_bytes(s, p + 1, 8) :
  (b == 216 ? parse_ext_bytes(s, p + 1, 16) :
  (b == 217 ? (p + 2 > n ? w(s, 1000, 1) : (r(s, p + 1) < 32 ? w(s, 1000, 3) : parse_str_bytes(s, p + 2, r(s, p + 1)))) :
  (b == 218 ? (p + 3 > n ? w(s, 1000, 1) : (u16be(s, p + 1) < 256 ? w(s, 1000, 3) : parse_str_bytes(s, p + 3, u16be(s, p + 1)))) :
  (b == 219 ? (p + 5 > n ? w(s, 1000, 1) : (u32hi(s, p + 1) == 0 ? w(s, 1000, 3) : w(s, 1000, 1))) :
  (b == 220 ? (p + 3 > n ? w(s, 1000, 1) : (u16be(s, p + 1) < 16 ? w(s, 1000, 3) : open_container(s, p + 3, 0, u16be(s, p + 1)))) :
  (b == 221 ? (p + 5 > n ? w(s, 1000, 1) : ((u32hi(s, p + 1) == 0 && u32lo(s, p + 1) < 16) ? w(s, 1000, 3) : w(s, 1000, 7))) :
  (b == 222 ? (p + 3 > n ? w(s, 1000, 1) : (u16be(s, p + 1) < 16 ? w(s, 1000, 3) : open_container(s, p + 3, 1, u16be(s, p + 1)))) :
  (b == 223 ? (p + 5 > n ? w(s, 1000, 1) : ((u32hi(s, p + 1) == 0 && u32lo(s, p + 1) < 16) ? w(s, 1000, 3) : w(s, 1000, 7))) : w(s, 1000, 2)))))))))))))))))))))))))))))))))));

fn parse_step(s:ints, i:int) -> ints =
  r(s, 1000) != 0 ? s :
  (r(s, 1003) == 0 && r(s, 1004) == 1 ?
    (r(s, 1001) < r(s, 1002) ? w(s, 1000, 4) : s) :
  (r(s, 1001) >= r(s, 1002) ? w(s, 1000, 1) :
  parse_item(w(s, 1005, r(s, 1001)), r(s, 1001), r(s, 1002), r(s, r(s, 1001)))));

fn finish_msgp(s:ints) -> ints =
  r(s, 1000) != 0 ? s :
  ((r(s, 1003) != 0 || r(s, 1004) != 1) ? w(s, 1000, 1) :
  (r(s, 1001) != r(s, 1002) ? w(s, 1000, 4) : s));

fn validate_msgp(s:ints, n:int) -> ints =
  n == 0 ? w(s, 1000, 1) :
  finish_msgp(iterate(parse_step, n + 2, w(w(w(w(w(s, 1000, 0), 1001, 0), 1002, n), 1003, 0), 1004, 0)));

fn rec_chk(s:ints, idx:int, exp:int) -> ints =
  w(w(w(w(w(s,
    3000 + idx, r(s, 1000)),
    1051, r(s, 1051) + 1),
    1052, r(s, 1052) + (r(s, 1000) == exp ? 1 : 0)),
    1053, r(s, 1053) + (r(s, 1000) == exp ? 0 : 1)),
    1054, r(s, 1054) + (r(s, 1000) == 0 ? 1 : 0));

fn run_chk(s:ints, idx:int, blen:int, exp:int) -> ints = rec_chk(validate_msgp(s, blen), idx, exp);

fn pkt_0(s:ints) -> ints = w(s, 0, 192);
fn chk_0(s:ints) -> ints = run_chk(pkt_0(s), 0, 1, 0);
fn pkt_1(s:ints) -> ints = w(s, 0, 194);
fn chk_1(s:ints) -> ints = run_chk(pkt_1(s), 1, 1, 0);
fn pkt_2(s:ints) -> ints = w(s, 0, 195);
fn chk_2(s:ints) -> ints = run_chk(pkt_2(s), 2, 1, 0);
fn pkt_3(s:ints) -> ints = w(s, 0, 0);
fn chk_3(s:ints) -> ints = run_chk(pkt_3(s), 3, 1, 0);
fn pkt_4(s:ints) -> ints = w(s, 0, 127);
fn chk_4(s:ints) -> ints = run_chk(pkt_4(s), 4, 1, 0);
fn pkt_5(s:ints) -> ints = w(s, 0, 255);
fn chk_5(s:ints) -> ints = run_chk(pkt_5(s), 5, 1, 0);
fn pkt_6(s:ints) -> ints = w(s, 0, 224);
fn chk_6(s:ints) -> ints = run_chk(pkt_6(s), 6, 1, 0);
fn pkt_7(s:ints) -> ints = w(w(s, 0, 204), 1, 128);
fn chk_7(s:ints) -> ints = run_chk(pkt_7(s), 7, 2, 0);
fn pkt_8(s:ints) -> ints = w(w(w(s, 0, 205), 1, 1), 2, 0);
fn chk_8(s:ints) -> ints = run_chk(pkt_8(s), 8, 3, 0);
fn pkt_9(s:ints) -> ints = w(w(w(w(w(s, 0, 206), 1, 0), 2, 1), 3, 0), 4, 0);
fn chk_9(s:ints) -> ints = run_chk(pkt_9(s), 9, 5, 0);
fn pkt_10(s:ints) -> ints = w(w(s, 0, 208), 1, 223);
fn chk_10(s:ints) -> ints = run_chk(pkt_10(s), 10, 2, 0);
fn pkt_11(s:ints) -> ints = w(w(s, 0, 208), 1, 128);
fn chk_11(s:ints) -> ints = run_chk(pkt_11(s), 11, 2, 0);
fn pkt_12(s:ints) -> ints = w(w(w(s, 0, 209), 1, 0), 2, 128);
fn chk_12(s:ints) -> ints = run_chk(pkt_12(s), 12, 3, 0);
fn pkt_13(s:ints) -> ints = w(w(w(s, 0, 209), 1, 255), 2, 127);
fn chk_13(s:ints) -> ints = run_chk(pkt_13(s), 13, 3, 0);
fn pkt_14(s:ints) -> ints = w(w(w(w(w(w(s, 0, 165), 1, 104), 2, 101), 3, 108), 4, 108), 5, 111);
fn chk_14(s:ints) -> ints = run_chk(pkt_14(s), 14, 6, 0);
fn pkt_15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 217), 1, 32), 2, 97), 3, 97), 4, 97), 5, 97), 6, 97), 7, 97), 8, 97), 9, 97), 10, 97), 11, 97), 12, 97), 13, 97), 14, 97), 15, 97), 16, 97), 17, 97), 18, 97), 19, 97), 20, 97), 21, 97), 22, 97), 23, 97), 24, 97), 25, 97), 26, 97), 27, 97), 28, 97), 29, 97), 30, 97), 31, 97), 32, 97), 33, 97);
fn chk_15(s:ints) -> ints = run_chk(pkt_15(s), 15, 34, 0);
fn pkt_16(s:ints) -> ints = w(w(w(w(w(w(s, 0, 196), 1, 4), 2, 0), 3, 1), 4, 2), 5, 254);
fn chk_16(s:ints) -> ints = run_chk(pkt_16(s), 16, 6, 0);
fn pkt_17(s:ints) -> ints = w(w(w(w(w(s, 0, 202), 1, 63), 2, 128), 3, 0), 4, 0);
fn chk_17(s:ints) -> ints = run_chk(pkt_17(s), 17, 5, 0);
fn pkt_18(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 203), 1, 63), 2, 240), 3, 0), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0);
fn chk_18(s:ints) -> ints = run_chk(pkt_18(s), 18, 9, 0);
fn pkt_19(s:ints) -> ints = w(w(w(s, 0, 212), 1, 255), 2, 1);
fn chk_19(s:ints) -> ints = run_chk(pkt_19(s), 19, 3, 0);
fn pkt_20(s:ints) -> ints = w(w(w(w(w(w(s, 0, 199), 1, 3), 2, 1), 3, 97), 4, 98), 5, 99);
fn chk_20(s:ints) -> ints = run_chk(pkt_20(s), 20, 6, 0);
fn pkt_21(s:ints) -> ints = w(s, 0, 144);
fn chk_21(s:ints) -> ints = run_chk(pkt_21(s), 21, 1, 0);
fn pkt_22(s:ints) -> ints = w(s, 0, 128);
fn chk_22(s:ints) -> ints = run_chk(pkt_22(s), 22, 1, 0);
fn pkt_23(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 0, 130), 1, 161), 2, 97), 3, 1), 4, 161), 5, 98), 6, 146), 7, 195), 8, 162), 9, 111), 10, 107);
fn chk_23(s:ints) -> ints = run_chk(pkt_23(s), 23, 11, 0);
fn pkt_24(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 220), 1, 0), 2, 16), 3, 1), 4, 1), 5, 1), 6, 1), 7, 1), 8, 1), 9, 1), 10, 1), 11, 1), 12, 1), 13, 1), 14, 1), 15, 1), 16, 1), 17, 1), 18, 1);
fn chk_24(s:ints) -> ints = run_chk(pkt_24(s), 24, 19, 0);
fn pkt_25(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 222), 1, 0), 2, 16), 3, 0), 4, 192), 5, 1), 6, 192), 7, 2), 8, 192), 9, 3), 10, 192), 11, 4), 12, 192), 13, 5), 14, 192), 15, 6), 16, 192), 17, 7), 18, 192), 19, 8), 20, 192), 21, 9), 22, 192), 23, 10), 24, 192), 25, 11), 26, 192), 27, 12), 28, 192), 29, 13), 30, 192), 31, 14), 32, 192), 33, 15), 34, 192);
fn chk_25(s:ints) -> ints = run_chk(pkt_25(s), 25, 35, 0);
fn pkt_26(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 145), 1, 145), 2, 145), 3, 145), 4, 145), 5, 145), 6, 145), 7, 145), 8, 192);
fn chk_26(s:ints) -> ints = run_chk(pkt_26(s), 26, 9, 0);
fn pkt_27(s:ints) -> ints = s;
fn chk_27(s:ints) -> ints = run_chk(pkt_27(s), 27, 0, 1);
fn pkt_28(s:ints) -> ints = w(s, 0, 193);
fn chk_28(s:ints) -> ints = run_chk(pkt_28(s), 28, 1, 2);
fn pkt_29(s:ints) -> ints = w(w(s, 0, 192), 1, 0);
fn chk_29(s:ints) -> ints = run_chk(pkt_29(s), 29, 2, 4);
fn pkt_30(s:ints) -> ints = w(w(w(s, 0, 165), 1, 104), 2, 105);
fn chk_30(s:ints) -> ints = run_chk(pkt_30(s), 30, 3, 1);
fn pkt_31(s:ints) -> ints = w(w(s, 0, 205), 1, 1);
fn chk_31(s:ints) -> ints = run_chk(pkt_31(s), 31, 2, 1);
fn pkt_32(s:ints) -> ints = w(w(s, 0, 146), 1, 1);
fn chk_32(s:ints) -> ints = run_chk(pkt_32(s), 32, 2, 1);
fn pkt_33(s:ints) -> ints = w(w(w(s, 0, 129), 1, 161), 2, 97);
fn chk_33(s:ints) -> ints = run_chk(pkt_33(s), 33, 3, 1);
fn pkt_34(s:ints) -> ints = w(w(s, 0, 204), 1, 42);
fn chk_34(s:ints) -> ints = run_chk(pkt_34(s), 34, 2, 3);
fn pkt_35(s:ints) -> ints = w(w(w(s, 0, 205), 1, 0), 2, 200);
fn chk_35(s:ints) -> ints = run_chk(pkt_35(s), 35, 3, 3);
fn pkt_36(s:ints) -> ints = w(w(w(w(w(s, 0, 206), 1, 0), 2, 0), 3, 1), 4, 244);
fn chk_36(s:ints) -> ints = run_chk(pkt_36(s), 36, 5, 3);
fn pkt_37(s:ints) -> ints = w(w(s, 0, 208), 1, 10);
fn chk_37(s:ints) -> ints = run_chk(pkt_37(s), 37, 2, 3);
fn pkt_38(s:ints) -> ints = w(w(s, 0, 208), 1, 251);
fn chk_38(s:ints) -> ints = run_chk(pkt_38(s), 38, 2, 3);
fn pkt_39(s:ints) -> ints = w(w(w(s, 0, 209), 1, 0), 2, 100);
fn chk_39(s:ints) -> ints = run_chk(pkt_39(s), 39, 3, 3);
fn pkt_40(s:ints) -> ints = w(w(w(s, 0, 209), 1, 255), 2, 156);
fn chk_40(s:ints) -> ints = run_chk(pkt_40(s), 40, 3, 3);
fn pkt_41(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 217), 1, 5), 2, 104), 3, 101), 4, 108), 5, 108), 6, 111);
fn chk_41(s:ints) -> ints = run_chk(pkt_41(s), 41, 7, 3);
fn pkt_42(s:ints) -> ints = w(w(w(w(w(w(s, 0, 220), 1, 0), 2, 3), 3, 1), 4, 2), 5, 3);
fn chk_42(s:ints) -> ints = run_chk(pkt_42(s), 42, 6, 3);
fn pkt_43(s:ints) -> ints = w(w(w(w(w(w(s, 0, 222), 1, 0), 2, 1), 3, 161), 4, 97), 5, 1);
fn chk_43(s:ints) -> ints = run_chk(pkt_43(s), 43, 6, 3);
fn pkt_44(s:ints) -> ints = w(w(w(w(s, 0, 199), 1, 1), 2, 1), 3, 120);
fn chk_44(s:ints) -> ints = run_chk(pkt_44(s), 44, 4, 3);
fn pkt_45(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 199), 1, 4), 2, 1), 3, 97), 4, 98), 5, 99), 6, 100);
fn chk_45(s:ints) -> ints = run_chk(pkt_45(s), 45, 7, 3);
fn pkt_46(s:ints) -> ints = w(w(w(w(s, 0, 163), 1, 97), 2, 0), 3, 98);
fn chk_46(s:ints) -> ints = run_chk(pkt_46(s), 46, 4, 6);
fn pkt_47(s:ints) -> ints = w(w(w(w(s, 0, 163), 1, 97), 2, 10), 3, 98);
fn chk_47(s:ints) -> ints = run_chk(pkt_47(s), 47, 4, 6);
fn pkt_48(s:ints) -> ints = w(w(w(w(s, 0, 163), 1, 97), 2, 255), 3, 98);
fn chk_48(s:ints) -> ints = run_chk(pkt_48(s), 48, 4, 6);
fn pkt_49(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 145), 1, 145), 2, 145), 3, 145), 4, 145), 5, 145), 6, 145), 7, 145), 8, 145), 9, 192);
fn chk_49(s:ints) -> ints = run_chk(pkt_49(s), 49, 10, 5);
fn pkt_50(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 220), 1, 0), 2, 33), 3, 0), 4, 0), 5, 0), 6, 0), 7, 0), 8, 0), 9, 0), 10, 0), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 0), 31, 0), 32, 0), 33, 0), 34, 0), 35, 0);
fn chk_50(s:ints) -> ints = run_chk(pkt_50(s), 50, 36, 7);
fn pkt_51(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 222), 1, 0), 2, 33), 3, 0), 4, 0), 5, 1), 6, 0), 7, 2), 8, 0), 9, 3), 10, 0), 11, 4), 12, 0), 13, 5), 14, 0), 15, 6), 16, 0), 17, 7), 18, 0), 19, 8), 20, 0), 21, 9), 22, 0), 23, 10), 24, 0), 25, 11), 26, 0), 27, 12), 28, 0), 29, 13), 30, 0), 31, 14), 32, 0), 33, 15), 34, 0), 35, 16), 36, 0), 37, 17), 38, 0), 39, 18), 40, 0), 41, 19), 42, 0), 43, 20), 44, 0), 45, 21), 46, 0), 47, 22), 48, 0), 49, 23), 50, 0), 51, 24), 52, 0), 53, 25), 54, 0), 55, 26), 56, 0), 57, 27), 58, 0), 59, 28), 60, 0), 61, 29), 62, 0), 63, 30), 64, 0), 65, 31), 66, 0), 67, 32), 68, 0);
fn chk_51(s:ints) -> ints = run_chk(pkt_51(s), 51, 69, 7);
fn pkt_52(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 130), 1, 161), 2, 107), 3, 1), 4, 161), 5, 107), 6, 2);
fn chk_52(s:ints) -> ints = run_chk(pkt_52(s), 52, 7, 8);
fn pkt_53(s:ints) -> ints = w(w(w(w(w(s, 0, 130), 1, 5), 2, 194), 3, 5), 4, 195);
fn chk_53(s:ints) -> ints = run_chk(pkt_53(s), 53, 5, 8);
fn pkt_54(s:ints) -> ints = w(w(w(s, 0, 212), 1, 254), 2, 0);
fn chk_54(s:ints) -> ints = run_chk(pkt_54(s), 54, 3, 9);
fn pkt_55(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 199), 1, 65), 2, 1), 3, 120), 4, 120), 5, 120), 6, 120), 7, 120), 8, 120), 9, 120), 10, 120), 11, 120), 12, 120), 13, 120), 14, 120), 15, 120), 16, 120), 17, 120), 18, 120), 19, 120), 20, 120), 21, 120), 22, 120), 23, 120), 24, 120), 25, 120), 26, 120), 27, 120), 28, 120), 29, 120), 30, 120), 31, 120), 32, 120), 33, 120), 34, 120), 35, 120), 36, 120), 37, 120), 38, 120), 39, 120), 40, 120), 41, 120), 42, 120), 43, 120), 44, 120), 45, 120), 46, 120), 47, 120), 48, 120), 49, 120), 50, 120), 51, 120), 52, 120), 53, 120), 54, 120), 55, 120), 56, 120), 57, 120), 58, 120), 59, 120), 60, 120), 61, 120), 62, 120), 63, 120), 64, 120), 65, 120), 66, 120), 67, 120);
fn chk_55(s:ints) -> ints = run_chk(pkt_55(s), 55, 68, 9);

fn run_all(s:ints) -> ints = chk_55(chk_54(chk_53(chk_52(chk_51(chk_50(chk_49(chk_48(chk_47(chk_46(chk_45(chk_44(chk_43(chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_9(chk_8(chk_7(chk_6(chk_5(chk_4(chk_3(chk_2(chk_1(chk_0(w(w(w(w(s, 1051, 0), 1052, 0), 1053, 0), 1054, 0)))))))))))))))))))))))))))))))))))))))))))))))))))))))));

fn write_summary(s:ints) -> ints =
  w(w(w(w(w(w(w(w(s, 7936, r(s, 1053)), 7937, r(s, 1051)), 7938, r(s, 1052)), 7939, r(s, 1053)), 7940, r(s, 1054)), 7941, 1), 7942, 1297303376), 7943, r(s, 1051) == r(s, 1052) ? 1 : 0);

fn main(s:ints) -> ints = write_summary(run_all(s));
