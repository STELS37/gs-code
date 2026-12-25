// GS-CODE-PURE-GS-IP-CIDR-ACL-FIREWALL-ENGINE-CLOSURE
// Standalone deterministic zero-libc Pure-GS IPv4/IPv6 CIDR parser,
// classifier, Longest-Prefix-Match (LPM) router, and stateless ACL firewall.
// Strict single-use linear s:ints, zero recursion, pure iterate().

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_hex_lower(c:int) -> int = (c >= 97 && c <= 102) ? 1 : 0;
fn is_hex_upper(c:int) -> int = (c >= 65 && c <= 70) ? 1 : 0;
fn is_hex(c:int) -> int = (is_digit(c) + is_hex_lower(c) + is_hex_upper(c)) > 0 ? 1 : 0;
fn hex_val(c:int) -> int = is_digit(c) == 1 ? (c - 48) : (is_hex_lower(c) == 1 ? (c - 87) : (c - 55));
fn is_f_char(c:int) -> int = (c == 102 || c == 70) ? 1 : 0;

fn err_empty() -> int = 1;
fn err_bad_char() -> int = 2;
fn err_leading_zero() -> int = 3;
fn err_overflow() -> int = 4;
fn err_arity() -> int = 5;
fn err_prefix() -> int = 6;
fn err_host_bits() -> int = 7;
fn err_double_dcolon() -> int = 8;
fn err_zone_id() -> int = 9;
fn err_table_full() -> int = 10;

fn class_unspec() -> int = 1;
fn class_loopback() -> int = 2;
fn class_rfc1918() -> int = 4;
fn class_linklocal() -> int = 8;
fn class_cgnat() -> int = 16;
fn class_multicast() -> int = 32;
fn class_ula() -> int = 64;
fn class_doc() -> int = 128;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, len:int) -> ints = iterate(zero_step, len, s, base);

fn set_err(s:ints, code:int) -> ints = w(w(s, 128, 0), 129, code);

fn init_parse(s:ints, strict_hb:int) -> ints =
  w(w(zero_range(zero_range(s, 64, 44), 128, 32), 128, 1), 140, strict_hb);

fn scan_slash_step(s:ints, i:int, start:int) -> ints =
  (r(s, 144) < 0 && r(s, start + i) == 47) ? w(s, 144, start + i) : s;

fn find_slash(s:ints, start:int, len:int) -> ints =
  iterate(scan_slash_step, len, w(s, 144, -1), start);

fn pfx_step(s:ints, i:int, pstart:int) -> ints =
  r(s, 128) == 0 ? s :
  (is_digit(r(s, pstart + i)) == 0 ? set_err(s, err_prefix()) :
   ((r(s, 133) == 1 && r(s, 132) == 0) ? set_err(s, err_leading_zero()) :
    w(w(s, 132, r(s, 132) * 10 + (r(s, pstart + i) - 48)), 133, r(s, 133) + 1)));

fn parse_prefix_after(s:ints, max_plen:int) -> ints =
  r(s, 128) == 0 ? s :
  (r(s, 132) > max_plen ? set_err(s, err_prefix()) : w(s, 130, r(s, 132)));

fn parse_prefix(s:ints, pstart:int, plen_str:int, max_plen:int) -> ints =
  plen_str <= 0 ? set_err(s, err_prefix()) :
  (plen_str > 3 ? set_err(s, err_prefix()) :
   parse_prefix_after(iterate(pfx_step, plen_str, w(w(s, 132, 0), 133, 0), pstart), max_plen));

fn v4_commit_octet(s:ints, dst_base:int) -> ints =
  r(s, 128) == 0 ? s :
  (r(s, 133) == 0 ? set_err(s, err_arity()) :
   (r(s, 132) > 255 ? set_err(s, err_overflow()) :
    (r(s, 134) >= 4 ? set_err(s, err_arity()) :
     w(w(w(w(s, dst_base + r(s, 134), r(s, 132)), 134, r(s, 134) + 1), 132, 0), 133, 0))));

fn v4_step(s:ints, i:int, start:int, dst_base:int) -> ints =
  r(s, 128) == 0 ? s :
  (r(s, start + i) == 46 ? v4_commit_octet(s, dst_base) :
   (is_digit(r(s, start + i)) == 0 ? set_err(s, err_bad_char()) :
    ((r(s, 133) == 1 && r(s, 132) == 0) ? set_err(s, err_leading_zero()) :
     (r(s, 133) >= 3 ? set_err(s, err_overflow()) :
      w(w(s, 132, r(s, 132) * 10 + (r(s, start + i) - 48)), 133, r(s, 133) + 1)))));

fn v4_check_cnt(s:ints) -> ints =
  r(s, 128) == 0 ? s : (r(s, 134) != 4 ? set_err(s, err_arity()) : s);

fn parse_v4_addr_to(s:ints, start:int, len:int, dst_base:int) -> ints =
  len <= 0 ? set_err(s, err_empty()) :
  v4_check_cnt(v4_commit_octet(iterate(v4_step, len, w(w(w(s, 132, 0), 133, 0), 134, 0), start, dst_base), dst_base));

fn hb_byte_ok(b:int, bit_off:int, plen:int) -> int =
  let rem = plen - bit_off in
  rem >= 8 ? 1 :
  (rem <= 0 ? (b == 0 ? 1 : 0) :
   let hb = 8 - rem in
   let mask = hb == 1 ? 1 : (hb == 2 ? 3 : (hb == 3 ? 7 : (hb == 4 ? 15 : (hb == 5 ? 31 : (hb == 6 ? 63 : 127))))) in
   u32_and(b, mask) == 0 ? 1 : 0);

fn check_v4_hb(s:ints) -> ints =
  r(s, 140) == 0 ? s :
  ((hb_byte_ok(r(s, 64), 0, r(s, 130)) == 1 &&
    hb_byte_ok(r(s, 65), 8, r(s, 130)) == 1 &&
    hb_byte_ok(r(s, 66), 16, r(s, 130)) == 1 &&
    hb_byte_ok(r(s, 67), 24, r(s, 130)) == 1) ? s : set_err(s, err_host_bits()));

fn parse_v4_after_addr(s:ints, start:int, len:int) -> ints =
  r(s, 128) == 0 ? s :
  check_v4_hb(r(s, 144) < 0 ? w(s, 130, 32) : parse_prefix(s, r(s, 144) + 1, (start + len) - (r(s, 144) + 1), 32));

fn parse_ipv4_cidr_after_slash(s:ints, start:int, len:int) -> ints =
  let sl = r(s, 144) in
  parse_v4_after_addr(parse_v4_addr_to(s, start, sl < 0 ? len : (sl - start), 64), start, len);

fn parse_ipv4_cidr(s:ints, start:int, len:int, strict_hb:int) -> ints =
  parse_ipv4_cidr_after_slash(find_slash(w(init_parse(s, strict_hb), 143, 4), start, len), start, len);

fn scan_v6_meta_step(s:ints, i:int, start:int) -> ints =
  w(w(s, 138, r(s, start + i) == 37 ? 1 : r(s, 138)), 147, r(s, start + i) == 46 ? 1 : r(s, 147));

fn v6_commit_group(s:ints) -> ints =
  r(s, 128) == 0 ? s :
  (r(s, 133) == 0 ? s :
   (r(s, 135) == 0 ?
     (r(s, 136) >= 8 ? set_err(s, err_arity()) :
      w(w(w(w(s, 92 + r(s, 136), r(s, 132)), 136, r(s, 136) + 1), 132, 0), 133, 0)) :
     (r(s, 137) >= 8 ? set_err(s, err_arity()) :
      w(w(w(w(s, 100 + r(s, 137), r(s, 132)), 137, r(s, 137) + 1), 132, 0), 133, 0))));

fn v6_colon_after_commit(s:ints, i:int, next_colon:int, prev_dig:int) -> ints =
  r(s, 128) == 0 ? s :
  (next_colon == 1 ?
    (r(s, 135) == 1 ? set_err(s, err_double_dcolon()) :
     w(w(s, 135, 1), 146, i + 1)) :
    (i == 0 ? set_err(s, err_bad_char()) :
     (prev_dig == 0 ? set_err(s, err_bad_char()) : s)));

fn v6_hex_step(s:ints, i:int, start:int, alen:int) -> ints =
  r(s, 128) == 0 ? s :
  (i == r(s, 146) ? s :
   (r(s, start + i) == 58 ?
     v6_colon_after_commit(v6_commit_group(s), i, (i + 1 < alen && r(s, start + i + 1) == 58) ? 1 : 0, r(s, 133)) :
    (is_hex(r(s, start + i)) == 0 ? set_err(s, err_bad_char()) :
     (r(s, 133) >= 4 ? set_err(s, err_overflow()) :
      w(w(s, 132, r(s, 132) * 16 + hex_val(r(s, start + i))), 133, r(s, 133) + 1)))));

fn v6_write_left_step(s:ints, i:int) -> ints =
  w(w(s, 68 + i * 2, u32_and(u32_shr(r(s, 92 + i), 8), 255)), 68 + i * 2 + 1, u32_and(r(s, 92 + i), 255));

fn v6_write_right_step(s:ints, i:int, rc:int) -> ints =
  w(w(s, 68 + (8 - rc + i) * 2, u32_and(u32_shr(r(s, 100 + i), 8), 255)),
    68 + (8 - rc + i) * 2 + 1, u32_and(r(s, 100 + i), 255));

fn v6_finalize_bytes(s:ints) -> ints =
  r(s, 128) == 0 ? s :
  (r(s, 135) == 0 ?
    (r(s, 136) != 8 ? set_err(s, err_arity()) : iterate(v6_write_left_step, 8, s)) :
    (r(s, 136) + r(s, 137) >= 8 ? set_err(s, err_arity()) :
     iterate(v6_write_right_step, r(s, 137), iterate(v6_write_left_step, r(s, 136), s), r(s, 137))));

fn v6_copy_v4mapped_bytes(s:ints) -> ints =
  r(s, 128) == 0 ? s :
  w(w(w(w(w(w(s, 78, 255), 79, 255), 80, r(s, 112)), 81, r(s, 113)), 82, r(s, 114)), 83, r(s, 115));

fn parse_v6_v4mapped(s:ints, start:int, alen:int) -> ints =
  alen <= 7 ? set_err(s, err_bad_char()) :
  ((r(s, start + 0) == 58 && r(s, start + 1) == 58 &&
    is_f_char(r(s, start + 2)) == 1 && is_f_char(r(s, start + 3)) == 1 &&
    is_f_char(r(s, start + 4)) == 1 && is_f_char(r(s, start + 5)) == 1 &&
    r(s, start + 6) == 58) ?
   v6_copy_v4mapped_bytes(parse_v4_addr_to(s, start + 7, alen - 7, 112)) :
   set_err(s, err_bad_char()));

fn parse_v6_std(s:ints, start:int, alen:int) -> ints =
  v6_finalize_bytes(v6_commit_group(iterate(v6_hex_step, alen, w(w(w(w(w(w(s, 132, 0), 133, 0), 135, 0), 136, 0), 137, 0), 146, -1), start, alen)));

fn check_v6_hb_step(s:ints, i:int) -> ints =
  r(s, 128) == 0 ? s :
  (hb_byte_ok(r(s, 68 + i), i * 8, r(s, 130)) == 1 ? s : set_err(s, err_host_bits()));

fn check_v6_hb(s:ints) -> ints =
  r(s, 140) == 0 ? s : iterate(check_v6_hb_step, 16, s);

fn parse_v6_after_addr(s:ints, start:int, len:int) -> ints =
  r(s, 128) == 0 ? s :
  check_v6_hb(r(s, 144) < 0 ? w(s, 130, 128) : parse_prefix(s, r(s, 144) + 1, (start + len) - (r(s, 144) + 1), 128));

fn parse_v6_dispatch(s:ints, start:int, alen:int, len:int) -> ints =
  r(s, 138) == 1 ? set_err(s, err_zone_id()) :
  parse_v6_after_addr(r(s, 147) == 1 ? parse_v6_v4mapped(s, start, alen) : parse_v6_std(s, start, alen), start, len);

fn parse_ipv6_after_slash(s:ints, start:int, len:int) -> ints =
  let alen = r(s, 144) < 0 ? len : (r(s, 144) - start) in
  alen <= 0 ? set_err(s, err_empty()) :
  parse_v6_dispatch(iterate(scan_v6_meta_step, alen, w(w(s, 138, 0), 147, 0), start), start, alen, len);

fn parse_ipv6_cidr(s:ints, start:int, len:int, strict_hb:int) -> ints =
  parse_ipv6_after_slash(find_slash(w(init_parse(s, strict_hb), 143, 6), start, len), start, len);

fn classify_v4(s:ints) -> ints =
  let b0 = r(s, 64) in
  let b1 = r(s, 65) in
  let b2 = r(s, 66) in
  let b3 = r(s, 67) in
  let m =
    ((b0 == 0 && b1 == 0 && b2 == 0 && b3 == 0) ? class_unspec() : 0) +
    (b0 == 127 ? class_loopback() : 0) +
    ((b0 == 10 || (b0 == 172 && b1 >= 16 && b1 <= 31) || (b0 == 192 && b1 == 168)) ? class_rfc1918() : 0) +
    ((b0 == 169 && b1 == 254) ? class_linklocal() : 0) +
    ((b0 == 100 && b1 >= 64 && b1 <= 127) ? class_cgnat() : 0) +
    ((b0 >= 224 && b0 <= 239) ? class_multicast() : 0) +
    (((b0 == 192 && b1 == 0 && b2 == 2) || (b0 == 198 && b1 == 51 && b2 == 100) || (b0 == 203 && b1 == 0 && b2 == 113)) ? class_doc() : 0)
  in
  w(s, 142, m);

fn v6_zero15_step(s:ints, i:int) -> ints = r(s, 68 + i) != 0 ? w(s, 147, 0) : s;

fn classify_v6_finish(s:ints) -> ints =
  let z15 = r(s, 147) in
  let b0 = r(s, 68) in
  let b1 = r(s, 69) in
  let b2 = r(s, 70) in
  let b3 = r(s, 71) in
  let b15 = r(s, 83) in
  let m =
    ((z15 == 1 && b15 == 0) ? class_unspec() : 0) +
    ((z15 == 1 && b15 == 1) ? class_loopback() : 0) +
    ((b0 == 254 && u32_and(b1, 192) == 128) ? class_linklocal() : 0) +
    (b0 == 255 ? class_multicast() : 0) +
    (u32_and(b0, 254) == 252 ? class_ula() : 0) +
    ((b0 == 32 && b1 == 1 && b2 == 13 && b3 == 184) ? class_doc() : 0)
  in
  w(s, 142, m);

fn classify_v6(s:ints) -> ints =
  classify_v6_finish(iterate(v6_zero15_step, 15, w(s, 147, 1)));

fn byte_pfx_match(a:int, b:int, bit_off:int, plen:int) -> int =
  let rem = plen - bit_off in
  rem <= 0 ? 1 :
  (rem >= 8 ? (a == b ? 1 : 0) :
   (u32_shr(a, 8 - rem) == u32_shr(b, 8 - rem) ? 1 : 0));

fn v4_match(s:ints, abase:int, bbase:int, plen:int) -> int =
  byte_pfx_match(r(s, abase + 0), r(s, bbase + 0), 0, plen) *
  byte_pfx_match(r(s, abase + 1), r(s, bbase + 1), 8, plen) *
  byte_pfx_match(r(s, abase + 2), r(s, bbase + 2), 16, plen) *
  byte_pfx_match(r(s, abase + 3), r(s, bbase + 3), 24, plen);

fn lpm4_add(s:ints, idx:int, b0:int, b1:int, b2:int, b3:int, plen:int, nhop:int, metric:int) -> ints =
  let o = 256 + idx * 8 in
  w(w(w(w(w(w(w(w(s, o + 0, 1), o + 1, b0), o + 2, b1), o + 3, b2), o + 4, b3), o + 5, plen), o + 6, nhop), o + 7, metric);

fn lpm4_step(s:ints, i:int) -> ints =
  let o = 256 + i * 8 in
  r(s, o + 0) == 0 ? s :
  (v4_match(s, o + 1, 64, r(s, o + 5)) == 0 ? s :
   ((r(s, 1024) == 0 || r(s, o + 5) > r(s, 1025) || (r(s, o + 5) == r(s, 1025) && r(s, o + 7) < r(s, 1026))) ?
    w(w(w(w(s, 1024, 1), 1025, r(s, o + 5)), 1026, r(s, o + 7)), 1027, r(s, o + 6)) : s));

fn lpm4_lookup(s:ints) -> ints =
  iterate(lpm4_step, 16, w(w(w(w(s, 1024, 0), 1025, -1), 1026, 999999), 1027, 0));

fn lpm6_add_2001_db8(s:ints, idx:int, b4:int, b5:int, plen:int, nhop:int, metric:int) -> ints =
  let o = 512 + idx * 20 in
  w(w(w(w(w(w(w(w(w(w(zero_range(s, o + 1, 16), o + 0, 1), o + 1, 32), o + 2, 1), o + 3, 13), o + 4, 184), o + 5, b4), o + 6, b5), o + 17, plen), o + 18, nhop), o + 19, metric);

fn lpm6_add_default(s:ints, idx:int, nhop:int, metric:int) -> ints =
  let o = 512 + idx * 20 in
  w(w(w(w(zero_range(s, o + 1, 16), o + 0, 1), o + 17, 0), o + 18, nhop), o + 19, metric);

fn v6_match_step(s:ints, i:int, base:int, plen:int) -> ints =
  r(s, 147) == 0 ? s :
  (byte_pfx_match(r(s, base + i), r(s, 68 + i), i * 8, plen) == 1 ? s : w(s, 147, 0));

fn lpm6_apply(s:ints, o:int) -> ints =
  r(s, 147) == 0 ? s :
  ((r(s, 1024) == 0 || r(s, o + 17) > r(s, 1025) || (r(s, o + 17) == r(s, 1025) && r(s, o + 19) < r(s, 1026))) ?
   w(w(w(w(s, 1024, 1), 1025, r(s, o + 17)), 1026, r(s, o + 19)), 1027, r(s, o + 18)) : s);

fn lpm6_step(s:ints, i:int) -> ints =
  let o = 512 + i * 20 in
  r(s, o + 0) == 0 ? s :
  lpm6_apply(iterate(v6_match_step, 16, w(s, 147, 1), o + 1, r(s, o + 17)), o);

fn lpm6_lookup(s:ints) -> ints =
  iterate(lpm6_step, 8, w(w(w(w(s, 1024, 0), 1025, -1), 1026, 999999), 1027, 0));

fn acl_commit_rule(s:ints) -> ints =
  r(s, 1728) >= 16 ? w(s, 1729, err_table_full()) :
  let o = 1088 + r(s, 1728) * 20 in
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    o + 0, 1), o + 1, 4), o + 2, r(s, 1760)), o + 3, r(s, 1761)), o + 4, r(s, 1762)),
    o + 5, 0), o + 6, 65535), o + 7, r(s, 1763)), o + 8, r(s, 1764)),
    o + 9, r(s, 1765)), o + 10, r(s, 1766)), o + 11, r(s, 1767)), o + 12, r(s, 1768)), o + 13, r(s, 1769)),
    o + 14, r(s, 1770)), o + 15, r(s, 1771)), o + 16, r(s, 1772)), o + 17, r(s, 1773)), o + 18, r(s, 1774)),
    1728, r(s, 1728) + 1), 1729, 0);

fn acl_set_meta(s:ints, prio:int, action:int, proto:int, dmin:int, dmax:int) -> ints =
  w(w(w(w(w(s, 1760, prio), 1761, action), 1762, proto), 1763, dmin), 1764, dmax);

fn acl_set_src(s:ints, a:int, b:int, c:int, d:int, plen:int) -> ints =
  w(w(w(w(w(s, 1765, a), 1766, b), 1767, c), 1768, d), 1769, plen);

fn acl_set_dst(s:ints, a:int, b:int, c:int, d:int, plen:int) -> ints =
  w(w(w(w(w(s, 1770, a), 1771, b), 1772, c), 1773, d), 1774, plen);

fn acl_eval_step(s:ints, i:int) -> ints =
  let o = 1088 + i * 20 in
  r(s, o + 0) == 0 ? s :
  ((r(s, o + 1) == r(s, 1734) &&
    (r(s, o + 4) == 0 || r(s, o + 4) == r(s, 1735)) &&
    r(s, 1737) >= r(s, o + 7) && r(s, 1737) <= r(s, o + 8) &&
    v4_match(s, o + 9, 64, r(s, o + 13)) == 1 &&
    v4_match(s, o + 14, 112, r(s, o + 18)) == 1) ?
   ((r(s, 1730) == 0 || r(s, o + 2) > r(s, 1731)) ?
    w(w(w(s, 1730, 1), 1731, r(s, o + 2)), 1732, r(s, o + 3)) : s) : s);

fn acl_eval(s:ints, proto:int, dport:int) -> ints =
  iterate(acl_eval_step, 16, w(w(w(w(w(w(s, 1730, 0), 1731, -1), 1732, 0), 1734, 4), 1735, proto), 1737, dport));

fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7943 + idx, ok == 1 ? 1 : 0);

fn s_192_168_1_10(s:ints) -> ints = p4(p4(p4(s, 0, 49,57,50,46), 4, 49,54,56,46), 8, 49,46,49,48);
fn s_10_0_0_0_8(s:ints) -> ints = w(w(p4(p4(s, 0, 49,48,46,48), 4, 46,48,46,48), 8, 47), 9, 56);
fn s_0_0_0_0_0(s:ints) -> ints = w(p4(p4(s, 0, 48,46,48,46), 4, 48,46,48,47), 8, 48);
fn s_bcast_32(s:ints) -> ints = w(w(p4(p4(p4(p4(s, 0, 50,53,53,46), 4, 50,53,53,46), 8, 50,53,53,46), 12, 50,53,53,47), 16, 51), 17, 50);
fn s_192_168_1_5_24(s:ints) -> ints = w(w(p4(p4(p4(s, 0, 49,57,50,46), 4, 49,54,56,46), 8, 49,46,53,47), 12, 50), 13, 52);
fn s_lzero(s:ints) -> ints = p4(p4(s, 0, 48,49,46,50), 4, 46,51,46,52);
fn s_octal(s:ints) -> ints = w(p4(p4(s, 0, 49,48,46,48), 4, 56,46,49,46), 8, 49);
fn s_gt255(s:ints) -> ints = w(p4(p4(s, 0, 50,53,54,46), 4, 48,46,48,46), 8, 49);
fn s_extradot(s:ints) -> ints = w(p4(p4(s, 0, 49,46,50,46), 4, 51,46,52,46), 8, 53);
fn s_badpfx4(s:ints) -> ints = w(w(w(p4(p4(s, 0, 49,48,46,48), 4, 46,48,46,48), 8, 47), 9, 51), 10, 51);
fn s_v6_unspec(s:ints) -> ints = w(w(s, 0, 58), 1, 58);
fn s_v6_loop(s:ints) -> ints = w(w(w(s, 0, 58), 1, 58), 2, 49);
fn s_v6_doc_32(s:ints) -> ints = w(w(p4(p4(p4(s, 0, 50,48,48,49), 4, 58,100,98,56), 8, 58,58,49,47), 12, 51), 13, 50);
fn s_v6_ll_10(s:ints) -> ints = w(w(p4(p4(s, 0, 102,101,56,48), 4, 58,58,49,47), 8, 49), 9, 48);
fn s_v4mapped(s:ints) -> ints = w(w(p4(p4(p4(p4(s, 0, 58,58,102,102), 4, 102,102,58,49), 8, 57,50,46,48), 12, 46,50,46,49), 16, 50), 17, 56);
fn s_v6_dbl(s:ints) -> ints = p4(p4(p4(s, 0, 50,48,48,49), 4, 58,58,100,98), 8, 56,58,58,49);
fn s_v6_zone(s:ints) -> ints = p4(p4(p4(s, 0, 102,101,56,48), 4, 58,58,49,37), 8, 101,116,104,48);
fn s_v6_badpfx(s:ints) -> ints = w(w(p4(p4(p4(s, 0, 50,48,48,49), 4, 58,100,98,56), 8, 58,58,47,49), 12, 50), 13, 57);
fn s_v6_5hex(s:ints) -> ints = w(p4(p4(p4(s, 0, 50,48,48,49), 4, 58,100,98,56), 8, 48,48,58,58), 12, 49);
fn s_127(s:ints) -> ints = w(p4(p4(s, 0, 49,50,55,46), 4, 48,46,48,46), 8, 49);
fn s_172(s:ints) -> ints = w(w(p4(p4(s, 0, 49,55,50,46), 4, 50,48,46,49), 8, 46), 9, 49);
fn s_169(s:ints) -> ints = w(w(w(p4(p4(s, 0, 49,54,57,46), 4, 50,53,52,46), 8, 49), 9, 46), 10, 49);
fn s_cgnat(s:ints) -> ints = w(w(p4(p4(s, 0, 49,48,48,46), 4, 54,52,46,53), 8, 46), 9, 49);
fn s_mcast(s:ints) -> ints = w(p4(p4(s, 0, 50,50,52,46), 4, 48,46,48,46), 8, 49);
fn s_ula(s:ints) -> ints = w(w(w(p4(s, 0, 102,100,48,48), 4, 58), 5, 58), 6, 49);
fn s_doc4(s:ints) -> ints = w(p4(p4(s, 0, 49,57,50,46), 4, 48,46,50,46), 8, 49);

fn chk_01(s:ints) -> ints =
  let a = parse_ipv4_cidr(s_192_168_1_10(s), 0, 12, 0) in
  rec(a, 1, (r(a, 128) == 1 && r(a, 64) == 192 && r(a, 65) == 168 && r(a, 66) == 1 && r(a, 67) == 10 && r(a, 130) == 32) ? 1 : 0);
fn chk_02(s:ints) -> ints =
  let a = parse_ipv4_cidr(s_10_0_0_0_8(s), 0, 10, 1) in
  rec(a, 2, (r(a, 128) == 1 && r(a, 64) == 10 && r(a, 130) == 8) ? 1 : 0);
fn chk_03(s:ints) -> ints =
  let a = parse_ipv4_cidr(s_0_0_0_0_0(s), 0, 9, 1) in
  rec(a, 3, (r(a, 128) == 1 && r(a, 130) == 0) ? 1 : 0);
fn chk_04(s:ints) -> ints =
  let a = parse_ipv4_cidr(s_bcast_32(s), 0, 18, 1) in
  rec(a, 4, (r(a, 128) == 1 && r(a, 64) == 255 && r(a, 67) == 255 && r(a, 130) == 32) ? 1 : 0);
fn chk_05(s:ints) -> ints =
  let a = parse_ipv4_cidr(s_192_168_1_5_24(s), 0, 14, 0) in
  rec(a, 5, (r(a, 128) == 1 && r(a, 67) == 5 && r(a, 130) == 24) ? 1 : 0);
fn chk_06(s:ints) -> ints =
  let a = parse_ipv4_cidr(s_lzero(s), 0, 8, 0) in
  rec(a, 6, (r(a, 128) == 0 && r(a, 129) == err_leading_zero()) ? 1 : 0);
fn chk_07(s:ints) -> ints =
  let a = parse_ipv4_cidr(s_octal(s), 0, 9, 0) in
  rec(a, 7, (r(a, 128) == 0 && r(a, 129) == err_leading_zero()) ? 1 : 0);
fn chk_08(s:ints) -> ints =
  let a = parse_ipv4_cidr(s_gt255(s), 0, 9, 0) in
  rec(a, 8, (r(a, 128) == 0 && r(a, 129) == err_overflow()) ? 1 : 0);
fn chk_09(s:ints) -> ints =
  let a = parse_ipv4_cidr(s_extradot(s), 0, 9, 0) in
  rec(a, 9, (r(a, 128) == 0 && r(a, 129) == err_arity()) ? 1 : 0);
fn chk_10(s:ints) -> ints =
  let a = parse_ipv4_cidr(s_badpfx4(s), 0, 11, 0) in
  rec(a, 10, (r(a, 128) == 0 && r(a, 129) == err_prefix()) ? 1 : 0);
fn chk_11(s:ints) -> ints =
  let a = parse_ipv4_cidr(s_192_168_1_5_24(s), 0, 14, 1) in
  rec(a, 11, (r(a, 128) == 0 && r(a, 129) == err_host_bits()) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let a = parse_ipv6_cidr(s_v6_unspec(s), 0, 2, 1) in
  rec(a, 12, (r(a, 128) == 1 && r(a, 68) == 0 && r(a, 83) == 0 && r(a, 130) == 128) ? 1 : 0);
fn chk_13(s:ints) -> ints =
  let a = parse_ipv6_cidr(s_v6_loop(s), 0, 3, 1) in
  rec(a, 13, (r(a, 128) == 1 && r(a, 68) == 0 && r(a, 83) == 1) ? 1 : 0);
fn chk_14(s:ints) -> ints =
  let a = parse_ipv6_cidr(s_v6_doc_32(s), 0, 14, 0) in
  rec(a, 14, (r(a, 128) == 1 && r(a, 68) == 32 && r(a, 69) == 1 && r(a, 70) == 13 && r(a, 71) == 184 && r(a, 83) == 1 && r(a, 130) == 32) ? 1 : 0);
fn chk_15(s:ints) -> ints =
  let a = parse_ipv6_cidr(s_v6_ll_10(s), 0, 10, 0) in
  rec(a, 15, (r(a, 128) == 1 && r(a, 68) == 254 && r(a, 69) == 128 && r(a, 83) == 1 && r(a, 130) == 10) ? 1 : 0);
fn chk_16(s:ints) -> ints =
  let a = parse_ipv6_cidr(s_v4mapped(s), 0, 18, 1) in
  rec(a, 16, (r(a, 128) == 1 && r(a, 78) == 255 && r(a, 79) == 255 && r(a, 80) == 192 && r(a, 81) == 0 && r(a, 82) == 2 && r(a, 83) == 128) ? 1 : 0);
fn chk_17(s:ints) -> ints =
  let a = parse_ipv6_cidr(s_v6_dbl(s), 0, 12, 0) in
  rec(a, 17, (r(a, 128) == 0 && r(a, 129) == err_double_dcolon()) ? 1 : 0);
fn chk_18(s:ints) -> ints =
  let a = parse_ipv6_cidr(s_v6_zone(s), 0, 12, 0) in
  rec(a, 18, (r(a, 128) == 0 && r(a, 129) == err_zone_id()) ? 1 : 0);
fn chk_19(s:ints) -> ints =
  let a = parse_ipv6_cidr(s_v6_badpfx(s), 0, 14, 0) in
  rec(a, 19, (r(a, 128) == 0 && r(a, 129) == err_prefix()) ? 1 : 0);
fn chk_20(s:ints) -> ints =
  let a = parse_ipv6_cidr(s_v6_5hex(s), 0, 13, 0) in
  rec(a, 20, (r(a, 128) == 0 && r(a, 129) == err_overflow()) ? 1 : 0);
fn chk_21(s:ints) -> ints =
  let a = parse_ipv6_cidr(s_v6_doc_32(s), 0, 14, 1) in
  rec(a, 21, (r(a, 128) == 0 && r(a, 129) == err_host_bits()) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let a = classify_v4(parse_ipv4_cidr(s_127(s), 0, 9, 0)) in
  rec(a, 22, r(a, 142) == class_loopback() ? 1 : 0);
fn chk_23(s:ints) -> ints =
  let a = classify_v4(parse_ipv4_cidr(s_172(s), 0, 10, 0)) in
  rec(a, 23, r(a, 142) == class_rfc1918() ? 1 : 0);
fn chk_24(s:ints) -> ints =
  let a = classify_v4(parse_ipv4_cidr(s_169(s), 0, 11, 0)) in
  rec(a, 24, r(a, 142) == class_linklocal() ? 1 : 0);
fn chk_25(s:ints) -> ints =
  let a = classify_v4(parse_ipv4_cidr(s_cgnat(s), 0, 10, 0)) in
  rec(a, 25, r(a, 142) == class_cgnat() ? 1 : 0);
fn chk_26(s:ints) -> ints =
  let a = classify_v4(parse_ipv4_cidr(s_mcast(s), 0, 9, 0)) in
  rec(a, 26, r(a, 142) == class_multicast() ? 1 : 0);
fn chk_27(s:ints) -> ints =
  let a = classify_v6(parse_ipv6_cidr(s_ula(s), 0, 7, 0)) in
  rec(a, 27, r(a, 142) == class_ula() ? 1 : 0);
fn chk_28_b(s:ints, ok4:int) -> ints =
  let b = classify_v6(parse_ipv6_cidr(s_v6_doc_32(s), 0, 14, 0)) in
  rec(b, 28, (ok4 == 1 && r(b, 142) == class_doc()) ? 1 : 0);
fn chk_28(s:ints) -> ints =
  let a = classify_v4(parse_ipv4_cidr(s_doc4(s), 0, 9, 0)) in
  chk_28_b(a, r(a, 142) == class_doc() ? 1 : 0);
fn chk_29_b(s:ints, ok4:int) -> ints =
  let b = classify_v6(parse_ipv6_cidr(s_v6_unspec(s), 0, 2, 0)) in
  rec(b, 29, (ok4 == 1 && r(b, 142) == class_unspec()) ? 1 : 0);
fn chk_29(s:ints) -> ints =
  let a = classify_v4(parse_ipv4_cidr(s_0_0_0_0_0(s), 0, 9, 0)) in
  chk_29_b(a, r(a, 142) == class_unspec() ? 1 : 0);

fn run_lpm(s:ints) -> ints =
  let t2 = lpm4_add(lpm4_add(lpm4_add(s, 0, 0,0,0,0, 0, 100, 10), 1, 10,0,0,0, 8, 200, 10), 2, 10,20,30,0, 24, 300, 50) in
  let q30 = lpm4_lookup(p4(t2, 64, 10,20,30,42)) in
  let b30 = rec(q30, 30, (r(q30, 1024) == 1 && r(q30, 1025) == 24 && r(q30, 1027) == 300) ? 1 : 0) in
  let q31 = lpm4_lookup(p4(w(b30, 256, 0), 64, 198,51,100,1)) in
  let b31 = rec(q31, 31, r(q31, 1024) == 0 ? 1 : 0) in
  let v2 = lpm6_add_2001_db8(lpm6_add_2001_db8(lpm6_add_default(b31, 0, 600, 100), 1, 0, 0, 32, 601, 20), 2, 0, 1, 48, 602, 50) in
  let q32 = lpm6_lookup(w(w(parse_ipv6_cidr(s_v6_doc_32(v2), 0, 14, 0), 72, 0), 73, 1)) in
  let b32 = rec(q32, 32, (r(q32, 1024) == 1 && r(q32, 1025) == 48 && r(q32, 1027) == 602) ? 1 : 0) in
  let q33 = lpm6_lookup(parse_ipv6_cidr(s_ula(b32), 0, 7, 0)) in
  rec(q33, 33, (r(q33, 1024) == 1 && r(q33, 1025) == 0 && r(q33, 1027) == 600) ? 1 : 0);

fn run_acl(s:ints) -> ints =
  let a0 = w(w(s, 1728, 0), 1729, 0) in
  let a1 = acl_commit_rule(acl_set_dst(acl_set_src(acl_set_meta(a0, 100, 1, 6, 443, 443), 10,0,0,0,8), 192,0,2,0,24)) in
  let a2 = acl_commit_rule(acl_set_dst(acl_set_src(acl_set_meta(a1, 50, 1, 0, 1, 1024), 10,0,0,0,8), 10,1,0,0,16)) in
  let a3 = acl_commit_rule(acl_set_dst(acl_set_src(acl_set_meta(a2, 200, 0, 17, 53, 53), 10,0,0,0,8), 10,1,0,0,16)) in
  let a4 = acl_commit_rule(acl_set_dst(acl_set_src(acl_set_meta(a3, 120, 1, 1, 0, 0), 192,168,0,0,16), 10,0,0,0,8)) in
  let q34 = acl_eval(p4(p4(a4, 64, 10,5,6,7), 112, 192,0,2,10), 6, 443) in
  let b34 = rec(q34, 34, (r(q34, 1730) == 1 && r(q34, 1732) == 1) ? 1 : 0) in
  let q35 = acl_eval(p4(p4(b34, 64, 10,5,6,7), 112, 10,1,2,3), 17, 53) in
  let b35 = rec(q35, 35, (r(q35, 1730) == 1 && r(q35, 1732) == 0 && r(q35, 1731) == 200) ? 1 : 0) in
  let q36 = acl_eval(p4(p4(b35, 64, 192,168,1,5), 112, 10,9,8,7), 1, 0) in
  let b36 = rec(q36, 36, (r(q36, 1730) == 1 && r(q36, 1732) == 1) ? 1 : 0) in
  let q37 = acl_eval(p4(p4(b36, 64, 203,0,113,9), 112, 192,0,2,10), 6, 443) in
  let b37 = rec(q37, 37, (r(q37, 1730) == 0 && r(q37, 1732) == 0) ? 1 : 0) in
  let ov = acl_commit_rule(acl_set_dst(acl_set_src(acl_set_meta(w(b37, 1728, 16), 1, 1, 6, 80, 80), 0,0,0,0,0), 0,0,0,0,0)) in
  rec(ov, 38, (r(ov, 1728) == 16 && r(ov, 1729) == err_table_full()) ? 1 : 0);

fn run_g1(s:ints) -> ints = chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s)))))))))));
fn run_g2(s:ints) -> ints = chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(s))))))))));
fn run_g3(s:ints) -> ints = chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(s))))))));

fn sum_flags_step(s:ints, i:int) -> ints = w(s, 7938, r(s, 7938) + r(s, 7944 + i));

fn write_summary(s:ints) -> ints =
  let p = r(s, 7938) in
  let f = 38 - p in
  w(w(w(w(w(w(w(s, 7936, f == 0 ? 0 : 1), 7937, 38), 7939, f), 7940, 1), 7941, 1), 7942, 1), 7943, 1229996876);

fn main(s:ints) -> ints =
  write_summary(iterate(sum_flags_step, 38, w(run_acl(run_lpm(run_g3(run_g2(run_g1(zero_range(s, 7936, 64)))))), 7938, 0)));
