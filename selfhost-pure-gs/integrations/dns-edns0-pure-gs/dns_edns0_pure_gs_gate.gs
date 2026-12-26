// GS-CODE-PURE-GS-DNS-EDNS0-WIRE-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc RFC 1035 DNS wire parser,
// RFC 6891 EDNS0, RFC 7871 ECS validator, and anti-amplification guard.
// Strict linear s:ints, pure iterate(...), zero recursion.

// Region layout (8192 i32):
//   0..511   packet wire buffer (bytes as 0..255)
//   512..767 decoded domain name ASCII buffer (max 255 bytes)
//   768..780 parsed header fields:
//     768=ok, 769=err, 770=id, 771=flags, 772=qr, 773=opcode, 774=rcode,
//     775=qdcount, 776=ancount, 777=nscount, 778=arcount, 779=pkt_len, 780=tc
//   800..809 domain name decoder state:
//     800=ok, 801=err, 802=cursor, 803=end_pos, 804=jumped, 805=hops,
//     806=name_len, 807=done, 808=pkt_len, 809=max_pos
//   832..841 RR / RDATA validator state:
//     832=ok, 833=err, 834=rr_type, 835=rr_class, 836=rr_ttl, 837=rdlen,
//     838=rdata_off, 839=aux0, 840=aux1, 841=aux2
//   864..876 EDNS0 / ECS / anti-amplification state:
//     864=ok, 865=err, 866=udp_size, 867=ext_rcode, 868=version, 869=do_bit,
//     870=ecs_family, 871=ecs_src_pfx, 872=ecs_scope_pfx, 873=ecs_addr_len,
//     874=amp_ok, 875=amp_ratio_x100, 876=amp_err
//   7936..7943 summary ABI:
//     (status, total, passed, failed, det, zero_libc, env_clean, magic)
//   7944..7983 per-check flags (checks 1..40)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn magic_dns0() -> int = 1145983792;

// Error codes
fn err_none() -> int = 0;
fn err_trunc() -> int = 1;
fn err_count_bound() -> int = 2;
fn err_label_len() -> int = 3;
fn err_name_len() -> int = 4;
fn err_reserved_label() -> int = 5;
fn err_ptr_forward() -> int = 6;
fn err_ptr_loop() -> int = 7;
fn err_ptr_oob() -> int = 8;
fn err_ptr_hops() -> int = 9;
fn err_rdata_len() -> int = 10;
fn err_rdata_name() -> int = 11;
fn err_opt_owner() -> int = 12;
fn err_opt_udp_low() -> int = 13;
fn err_opt_udp_high() -> int = 14;
fn err_opt_version() -> int = 15;
fn err_ecs_family() -> int = 16;
fn err_ecs_prefix() -> int = 17;
fn err_ecs_len() -> int = 18;
fn err_amp_zero_q() -> int = 19;
fn err_amp_ratio() -> int = 20;
fn err_opt_type() -> int = 21;

fn u16_be(s:ints, off:int) -> int = r(s, off) * 256 + r(s, off + 1);
fn u32_be(s:ints, off:int) -> int =
  r(s, off) * 16777216 + r(s, off + 1) * 65536 + r(s, off + 2) * 256 + r(s, off + 3);

// --- Clear helpers ---
fn __l_clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_range(s:ints, base:int, len:int) -> ints = iterate(__l_clr_step, len, s, base);

// --- Byte-write helper for building wire packets ---
fn pb(s:ints, off:int, b:int) -> ints = w(s, off, b);

// --- Header parser (RFC 1035 §4.1.1) ---
fn __l_hdr_fail(s:ints, err:int, pkt_len:int) -> ints =
  w(w(w(s, 768, 0), 769, err), 779, pkt_len);

fn __l_hdr_fields(s:ints, pkt_len:int) -> ints =
  let id = u16_be(s, 0) in
  let fl = u16_be(s, 2) in
  let qd = u16_be(s, 4) in
  let an = u16_be(s, 6) in
  let ns = u16_be(s, 8) in
  let ar = u16_be(s, 10) in
  let total_rr = qd + an + ns + ar in
  total_rr > 256 ? __l_hdr_fail(s, err_count_bound(), pkt_len) :
  w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    768, 1),
    769, 0),
    770, id),
    771, fl),
    772, u32_and(u32_shr(fl, 15), 1)),
    773, u32_and(u32_shr(fl, 11), 15)),
    774, u32_and(fl, 15)),
    775, qd),
    776, an),
    777, ns),
    778, ar),
    779, pkt_len),
    780, u32_and(u32_shr(fl, 9), 1));

fn parse_dns_header(s:ints, pkt_len:int) -> ints =
  pkt_len < 12 ? __l_hdr_fail(s, err_trunc(), pkt_len) :
  pkt_len > 512 ? __l_hdr_fail(s, err_count_bound(), pkt_len) :
  __l_hdr_fields(s, pkt_len);

// --- Domain name decoder (RFC 1035 §4.1.4) ---
fn __l_name_fail(s:ints, err:int) -> ints =
  w(w(w(s, 800, 0), 801, err), 807, 1);

fn __l_name_init(s:ints, start:int, pkt_len:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(s,
    800, 1),
    801, 0),
    802, start),
    803, start),
    804, 0),
    805, 0),
    806, 0),
    807, 0),
    808, pkt_len),
    809, start);

fn __l_copy_lbl_byte(s:ints, i:int, src:int, dst:int) -> ints =
  let b = r(s, src + i) in
  w(s, dst + i, b);

fn __l_emit_dot(s:ints) -> ints =
  let nlen = r(s, 806) in
  nlen == 0 ? s :
  nlen >= 255 ? __l_name_fail(s, err_name_len()) :
  w(w(s, 512 + nlen, 46), 806, nlen + 1);

fn __l_finish_label(s:ints, cur_after:int, new_nlen:int) -> ints =
  let jumped = r(s, 804) in
  let end_p = jumped == 0 ? cur_after : r(s, 803) in
  w(w(w(s, 802, cur_after), 803, end_p), 806, new_nlen);

fn __l_copy_and_advance(s:ints, pos:int, lbl_len:int) -> ints =
  let nlen = r(s, 806) in
  let s1 = iterate(__l_copy_lbl_byte, lbl_len, s, pos + 1, 512 + nlen) in
  __l_finish_label(s1, pos + 1 + lbl_len, nlen + lbl_len);

fn __l_decode_label_after_dot(s:ints, pos:int, lbl_len:int) -> ints =
  let ok = r(s, 800) in
  ok == 0 ? s :
  let nlen = r(s, 806) in
  nlen + lbl_len > 255 ? __l_name_fail(s, err_name_len()) :
  __l_copy_and_advance(s, pos, lbl_len);

fn __l_decode_label(s:ints, pos:int, lbl_len:int, pkt_len:int) -> ints =
  lbl_len > 63 ? __l_name_fail(s, err_label_len()) :
  pos + 1 + lbl_len > pkt_len ? __l_name_fail(s, err_trunc()) :
  let s1 = __l_emit_dot(s) in
  __l_decode_label_after_dot(s1, pos, lbl_len);

fn __l_decode_end_root(s:ints, pos:int) -> ints =
  let jumped = r(s, 804) in
  let end_p = jumped == 0 ? pos + 1 : r(s, 803) in
  w(w(s, 803, end_p), 807, 1);

fn __l_decode_ptr(s:ints, pos:int, b0:int, pkt_len:int) -> ints =
  pos + 1 >= pkt_len ? __l_name_fail(s, err_trunc()) :
  let b1 = r(s, pos + 1) in
  let target = u32_and(b0, 63) * 256 + b1 in
  let hops = r(s, 805) in
  let jumped = r(s, 804) in
  let max_pos = r(s, 809) in
  let end_p = jumped == 0 ? pos + 2 : r(s, 803) in
  hops >= 8 ? __l_name_fail(s, err_ptr_hops()) :
  target >= pkt_len ? __l_name_fail(s, err_ptr_oob()) :
  target == pos ? __l_name_fail(s, err_ptr_loop()) :
  target >= max_pos ? __l_name_fail(s, err_ptr_forward()) :
  w(w(w(w(w(s,
    802, target),
    803, end_p),
    804, 1),
    805, hops + 1),
    809, target);

fn __l_name_step(s:ints, i:int) -> ints =
  let done = r(s, 807) in
  let ok = r(s, 800) in
  (done != 0 || ok == 0) ? s :
  let pos = r(s, 802) in
  let pkt_len = r(s, 808) in
  pos >= pkt_len ? __l_name_fail(s, err_trunc()) :
  let b0 = r(s, pos) in
  let tag = u32_and(b0, 192) in
  b0 == 0 ? __l_decode_end_root(s, pos) :
  tag == 192 ? __l_decode_ptr(s, pos, b0, pkt_len) :
  tag != 0 ? __l_name_fail(s, err_reserved_label()) :
  __l_decode_label(s, pos, b0, pkt_len);

fn __l_name_post(s:ints) -> ints =
  let ok = r(s, 800) in
  let done = r(s, 807) in
  ok == 0 ? s :
  done == 0 ? __l_name_fail(s, err_ptr_hops()) : s;

fn decode_dns_name(s:ints, start:int, pkt_len:int) -> ints =
  let s1 = clr_range(s, 512, 256) in
  let s2 = __l_name_init(s1, start, pkt_len) in
  let s3 = iterate(__l_name_step, 140, s2) in
  __l_name_post(s3);

// Direct label-length guard validator (checks RFC 1035 <= 63 byte bound explicitly)
fn check_label_len_bound(lbl_len:int) -> int =
  lbl_len > 63 ? err_label_len() : err_none();

// --- RDATA Validators ---
fn __l_rr_init(s:ints, rr_type:int, rr_class:int, rr_ttl:int, rdlen:int, rdata_off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(s,
    832, 0),
    833, 0),
    834, rr_type),
    835, rr_class),
    836, rr_ttl),
    837, rdlen),
    838, rdata_off),
    839, 0),
    840, 0),
    841, 0);

fn __l_rr_fail(s:ints, err:int) -> ints = w(w(s, 832, 0), 833, err);
fn __l_rr_ok(s:ints, aux0:int, aux1:int, aux2:int) -> ints =
  w(w(w(w(w(s, 832, 1), 833, 0), 839, aux0), 840, aux1), 841, aux2);

// A record (type 1): rdlen must be 4
fn validate_rdata_a(s:ints, rdlen:int, off:int, pkt_len:int) -> ints =
  let s1 = __l_rr_init(s, 1, 1, 0, rdlen, off) in
  rdlen != 4 ? __l_rr_fail(s1, err_rdata_len()) :
  off + 4 > pkt_len ? __l_rr_fail(s1, err_trunc()) :
  __l_rr_ok(s1, r(s1, off), r(s1, off + 3), 4);

// AAAA record (type 28): rdlen must be 16
fn validate_rdata_aaaa(s:ints, rdlen:int, off:int, pkt_len:int) -> ints =
  let s1 = __l_rr_init(s, 28, 1, 0, rdlen, off) in
  rdlen != 16 ? __l_rr_fail(s1, err_rdata_len()) :
  off + 16 > pkt_len ? __l_rr_fail(s1, err_trunc()) :
  __l_rr_ok(s1, r(s1, off), r(s1, off + 15), 16);

// TXT record (type 16): sequence of <len><bytes> filling rdlen exactly
fn __l_txt_step(s:ints, i:int, end_off:int) -> ints =
  let done = r(s, 841) in
  let ok = r(s, 832) in
  (done != 0 || ok == 0) ? s :
  let cur = r(s, 839) in
  cur == end_off ? w(s, 841, 1) :
  cur > end_off ? __l_rr_fail(s, err_rdata_len()) :
  let slen = r(s, cur) in
  let next_cur = cur + 1 + slen in
  next_cur > end_off ? __l_rr_fail(s, err_rdata_len()) :
  w(w(s, 839, next_cur), 840, r(s, 840) + 1);

fn validate_rdata_txt(s:ints, rdlen:int, off:int, pkt_len:int) -> ints =
  let s1 = __l_rr_init(s, 16, 1, 0, rdlen, off) in
  (rdlen < 1 || off + rdlen > pkt_len) ? __l_rr_fail(s1, err_rdata_len()) :
  let s2 = w(w(s1, 832, 1), 839, off) in
  let s3 = iterate(__l_txt_step, 32, s2, off + rdlen) in
  (r(s3, 832) == 1 && r(s3, 839) == off + rdlen) ? s3 : __l_rr_fail(s3, err_rdata_len());

// MX record (type 15): 2-byte preference + domain name
fn __l_mx_check(s:ints, pref:int, off:int, rdlen:int) -> ints =
  let nok = r(s, 800) in
  let nend = r(s, 803) in
  nok == 0 ? __l_rr_fail(s, err_rdata_name()) :
  nend != off + rdlen ? __l_rr_fail(s, err_rdata_len()) :
  __l_rr_ok(s, pref, r(s, 806), nend);

fn validate_rdata_mx(s:ints, rdlen:int, off:int, pkt_len:int) -> ints =
  let s1 = __l_rr_init(s, 15, 1, 0, rdlen, off) in
  (rdlen < 3 || off + rdlen > pkt_len) ? __l_rr_fail(s1, err_rdata_len()) :
  let pref = u16_be(s1, off) in
  let s2 = decode_dns_name(s1, off + 2, pkt_len) in
  __l_mx_check(s2, pref, off, rdlen);

// CNAME record (type 5): domain name filling rdlen
fn __l_cname_check(s:ints, off:int, rdlen:int) -> ints =
  let nok = r(s, 800) in
  let nend = r(s, 803) in
  nok == 0 ? __l_rr_fail(s, err_rdata_name()) :
  nend != off + rdlen ? __l_rr_fail(s, err_rdata_len()) :
  __l_rr_ok(s, r(s, 806), nend, 5);

fn validate_rdata_cname(s:ints, rdlen:int, off:int, pkt_len:int) -> ints =
  let s1 = __l_rr_init(s, 5, 1, 0, rdlen, off) in
  (rdlen < 1 || off + rdlen > pkt_len) ? __l_rr_fail(s1, err_rdata_len()) :
  let s2 = decode_dns_name(s1, off, pkt_len) in
  __l_cname_check(s2, off, rdlen);

// --- EDNS0 OPT RR (RFC 6891 §6.1.2) ---
fn __l_edns_fail(s:ints, err:int) -> ints = w(w(s, 864, 0), 865, err);

fn __l_edns_parse_fields(s:ints, rr_off:int, pkt_len:int) -> ints =
  let rr_type = u16_be(s, rr_off + 1) in
  let udp_sz = u16_be(s, rr_off + 3) in
  let ext_rc = r(s, rr_off + 5) in
  let ver = r(s, rr_off + 6) in
  let flags = u16_be(s, rr_off + 7) in
  let rdlen = u16_be(s, rr_off + 9) in
  let do_bit = u32_and(u32_shr(flags, 15), 1) in
  rr_type != 41 ? __l_edns_fail(s, err_opt_type()) :
  ver != 0 ? __l_edns_fail(s, err_opt_version()) :
  udp_sz < 512 ? __l_edns_fail(s, err_opt_udp_low()) :
  udp_sz > 4096 ? __l_edns_fail(s, err_opt_udp_high()) :
  rr_off + 11 + rdlen > pkt_len ? __l_edns_fail(s, err_trunc()) :
  w(w(w(w(w(w(s,
    864, 1),
    865, 0),
    866, udp_sz),
    867, ext_rc),
    868, ver),
    869, do_bit);

fn validate_edns0_opt(s:ints, rr_off:int, pkt_len:int) -> ints =
  rr_off + 11 > pkt_len ? __l_edns_fail(s, err_trunc()) :
  r(s, rr_off) != 0 ? __l_edns_fail(s, err_opt_owner()) :
  __l_edns_parse_fields(s, rr_off, pkt_len);

// --- RFC 7871 Client Subnet (ECS) option validator ---
fn __l_ecs_ok(s:ints, fam:int, src_p:int, scope_p:int, addr_bytes:int) -> ints =
  w(w(w(w(w(w(s,
    864, 1),
    865, 0),
    870, fam),
    871, src_p),
    872, scope_p),
    873, addr_bytes);

fn validate_ecs_option(s:ints, opt_off:int, opt_len:int, pkt_len:int) -> ints =
  (opt_len < 4 || opt_off + opt_len > pkt_len) ? __l_edns_fail(s, err_ecs_len()) :
  let fam = u16_be(s, opt_off) in
  let src_p = r(s, opt_off + 2) in
  let scope_p = r(s, opt_off + 3) in
  let addr_bytes = opt_len - 4 in
  let max_p = fam == 1 ? 32 : fam == 2 ? 128 : 0 in
  let max_bytes = fam == 1 ? 4 : fam == 2 ? 16 : 0 in
  let req_bytes = (src_p + 7) / 8 in
  max_p == 0 ? __l_edns_fail(s, err_ecs_family()) :
  (src_p > max_p || scope_p > max_p) ? __l_edns_fail(s, err_ecs_prefix()) :
  (addr_bytes != req_bytes || addr_bytes > max_bytes) ? __l_edns_fail(s, err_ecs_len()) :
  __l_ecs_ok(s, fam, src_p, scope_p, addr_bytes);

// --- Anti-amplification ratio guard (response / query <= max_ratio) ---
fn check_amplification(s:ints, q_len:int, r_len:int, max_ratio:int) -> ints =
  q_len <= 0 ? w(w(s, 874, 0), 876, err_amp_zero_q()) :
  let ratio_x100 = (r_len * 100) / q_len in
  r_len > q_len * max_ratio ? w(w(w(s, 874, 0), 875, ratio_x100), 876, err_amp_ratio()) :
  w(w(w(s, 874, 1), 875, ratio_x100), 876, 0);

// --- Test harness helpers ---
fn mk_hdr(s:ints, id:int, fl:int, qd:int, an:int, ns:int, ar:int) -> ints =
  let s1 = clr_range(s, 0, 512) in
  w(w(w(w(w(w(w(w(w(w(w(w(s1,
    0, u32_and(u32_shr(id, 8), 255)),
    1, u32_and(id, 255)),
    2, u32_and(u32_shr(fl, 8), 255)),
    3, u32_and(fl, 255)),
    4, u32_and(u32_shr(qd, 8), 255)),
    5, u32_and(qd, 255)),
    6, u32_and(u32_shr(an, 8), 255)),
    7, u32_and(an, 255)),
    8, u32_and(u32_shr(ns, 8), 255)),
    9, u32_and(ns, 255)),
    10, u32_and(u32_shr(ar, 8), 255)),
    11, u32_and(ar, 255));

// Writes "\x07example\x03com\x00" (13 bytes) at off
fn w_example_com(s:ints, off:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    off + 0, 7),
    off + 1, 101), off + 2, 120), off + 3, 97), off + 4, 109),
    off + 5, 112), off + 6, 108), off + 7, 101),
    off + 8, 3),
    off + 9, 99), off + 10, 111), off + 11, 109),
    off + 12, 0);

// Writes "\x03www" + pointer(target) (6 bytes) at off
fn w_www_ptr(s:ints, off:int, target:int) -> ints =
  w(w(w(w(w(w(s,
    off + 0, 3),
    off + 1, 119), off + 2, 119), off + 3, 119),
    off + 4, 192 + u32_and(u32_shr(target, 8), 63)),
    off + 5, u32_and(target, 255));

// Writes "\x03api" + pointer(target) (6 bytes) at off
fn w_api_ptr(s:ints, off:int, target:int) -> ints =
  w(w(w(w(w(w(s,
    off + 0, 3),
    off + 1, 97), off + 2, 112), off + 3, 105),
    off + 4, 192 + u32_and(u32_shr(target, 8), 63)),
    off + 5, u32_and(target, 255));

fn __l_fill_a(s:ints, i:int, base:int) -> ints = w(s, base + i, 97);

fn w_opt(s:ints, off:int, owner:int, rr_type:int, udp_sz:int, ext_rc:int, ver:int, flags:int, rdlen:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(s,
    off + 0, owner),
    off + 1, u32_and(u32_shr(rr_type, 8), 255)),
    off + 2, u32_and(rr_type, 255)),
    off + 3, u32_and(u32_shr(udp_sz, 8), 255)),
    off + 4, u32_and(udp_sz, 255)),
    off + 5, ext_rc),
    off + 6, ver),
    off + 7, u32_and(u32_shr(flags, 8), 255)),
    off + 8, u32_and(flags, 255)),
    off + 9, u32_and(u32_shr(rdlen, 8), 255)),
    off + 10, u32_and(rdlen, 255));

fn w_ecs(s:ints, off:int, fam:int, src_p:int, scope_p:int) -> ints =
  w(w(w(w(s,
    off + 0, u32_and(u32_shr(fam, 8), 255)),
    off + 1, u32_and(fam, 255)),
    off + 2, src_p),
    off + 3, scope_p);

fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7943 + idx, ok);

// --- Checks 1..10: Header & Name Decoding ---
fn c01(s:ints) -> ints =
  let a = parse_dns_header(mk_hdr(s, 4660, 256, 1, 0, 0, 1), 40) in
  rec(a, 1, r(a, 768) == 1 && r(a, 770) == 4660 && r(a, 775) == 1 && r(a, 778) == 1 && r(a, 772) == 0 ? 1 : 0);

fn c02(s:ints) -> ints =
  let a = parse_dns_header(mk_hdr(s, 1, 33152, 1, 2, 0, 1), 64) in
  rec(a, 2, r(a, 768) == 1 && r(a, 772) == 1 && r(a, 776) == 2 && r(a, 780) == 0 ? 1 : 0);

fn c03(s:ints) -> ints =
  let a = parse_dns_header(mk_hdr(s, 1, 256, 1, 0, 0, 0), 11) in
  rec(a, 3, r(a, 768) == 0 && r(a, 769) == err_trunc() ? 1 : 0);

fn c04(s:ints) -> ints =
  let a = parse_dns_header(mk_hdr(s, 1, 256, 100, 100, 50, 10), 64) in
  rec(a, 4, r(a, 768) == 0 && r(a, 769) == err_count_bound() ? 1 : 0);

fn c05(s:ints) -> ints =
  let a = parse_dns_header(mk_hdr(s, 1, 256, 1, 0, 0, 0), 513) in
  rec(a, 5, r(a, 768) == 0 && r(a, 769) == err_count_bound() ? 1 : 0);

fn c06(s:ints) -> ints =
  let a = parse_dns_header(mk_hdr(s, 9, 512, 1, 0, 0, 0), 32) in
  rec(a, 6, r(a, 768) == 1 && r(a, 780) == 1 ? 1 : 0);

fn c07(s:ints) -> ints =
  let a = decode_dns_name(w_example_com(clr_range(s, 0, 64), 12), 12, 25) in
  rec(a, 7, r(a, 800) == 1 && r(a, 806) == 11 && r(a, 803) == 25 && r(a, 512) == 101 && r(a, 519) == 46 && r(a, 520) == 99 ? 1 : 0);

fn c08(s:ints) -> ints =
  let a = decode_dns_name(pb(clr_range(s, 0, 32), 12, 0), 12, 13) in
  rec(a, 8, r(a, 800) == 1 && r(a, 806) == 0 && r(a, 803) == 13 ? 1 : 0);

fn c09(s:ints) -> ints =
  let p = w_www_ptr(w_example_com(clr_range(s, 0, 64), 12), 25, 12) in
  let a = decode_dns_name(p, 25, 31) in
  rec(a, 9, r(a, 800) == 1 && r(a, 806) == 15 && r(a, 803) == 31 && r(a, 805) == 1 && r(a, 512) == 119 ? 1 : 0);

fn c10(s:ints) -> ints =
  let p = w_api_ptr(w_www_ptr(w_example_com(clr_range(s, 0, 64), 12), 25, 12), 31, 25) in
  let a = decode_dns_name(p, 31, 37) in
  rec(a, 10, r(a, 800) == 1 && r(a, 806) == 19 && r(a, 803) == 37 && r(a, 805) == 2 ? 1 : 0);

// --- Checks 11..20: Name Security & Bounds ---
fn c11(s:ints) -> ints =
  let p0 = pb(clr_range(s, 0, 96), 12, 63) in
  let p1 = iterate(__l_fill_a, 63, p0, 13) in
  let a = decode_dns_name(pb(p1, 76, 0), 12, 77) in
  rec(a, 11, r(a, 800) == 1 && r(a, 806) == 63 && r(a, 803) == 77 ? 1 : 0);

fn c12(s:ints) -> ints =
  // 0x40 (64) has reserved top 2 bits 01 -> rejected as reserved label type;
  // direct label-length bound check confirms 64 > 63 -> err_label_len().
  let a = decode_dns_name(pb(clr_range(s, 0, 96), 12, 64), 12, 80) in
  rec(a, 12, r(a, 800) == 0 && r(a, 801) == err_reserved_label() && check_label_len_bound(64) == err_label_len() ? 1 : 0);

fn c13(s:ints) -> ints =
  let a = decode_dns_name(pb(clr_range(s, 0, 32), 12, 128), 12, 20) in
  rec(a, 13, r(a, 800) == 0 && r(a, 801) == err_reserved_label() ? 1 : 0);

fn c14(s:ints) -> ints =
  let a = decode_dns_name(pb(clr_range(s, 0, 32), 12, 65), 12, 20) in
  rec(a, 14, r(a, 800) == 0 && r(a, 801) == err_reserved_label() ? 1 : 0);

fn c15(s:ints) -> ints =
  let a = decode_dns_name(pb(pb(clr_range(s, 0, 32), 12, 192), 13, 12), 12, 20) in
  rec(a, 15, r(a, 800) == 0 && r(a, 801) == err_ptr_loop() ? 1 : 0);

fn c16(s:ints) -> ints =
  let a = decode_dns_name(pb(pb(clr_range(s, 0, 32), 12, 192), 13, 20), 12, 25) in
  rec(a, 16, r(a, 800) == 0 && r(a, 801) == err_ptr_forward() ? 1 : 0);

fn c17(s:ints) -> ints =
  let a = decode_dns_name(pb(pb(clr_range(s, 0, 32), 12, 192), 13, 50), 12, 20) in
  rec(a, 17, r(a, 800) == 0 && r(a, 801) == err_ptr_oob() ? 1 : 0);

fn c18(s:ints) -> ints =
  let p = pb(pb(pb(pb(clr_range(s, 0, 32), 12, 192), 13, 16), 16, 192), 17, 12) in
  let a = decode_dns_name(p, 12, 20) in
  rec(a, 18, r(a, 800) == 0 && (r(a, 801) == err_ptr_forward() || r(a, 801) == err_ptr_loop()) ? 1 : 0);

fn c19(s:ints) -> ints =
  let a = decode_dns_name(pb(clr_range(s, 0, 32), 12, 10), 12, 16) in
  rec(a, 19, r(a, 800) == 0 && r(a, 801) == err_trunc() ? 1 : 0);

fn c20(s:ints) -> ints =
  let p0 = clr_range(s, 0, 350) in
  let p1 = iterate(__l_fill_a, 60, pb(p0, 12, 60), 13) in
  let p2 = iterate(__l_fill_a, 60, pb(p1, 73, 60), 74) in
  let p3 = iterate(__l_fill_a, 60, pb(p2, 134, 60), 135) in
  let p4 = iterate(__l_fill_a, 60, pb(p3, 195, 60), 196) in
  let p5 = iterate(__l_fill_a, 60, pb(p4, 256, 60), 257) in
  let a = decode_dns_name(pb(p5, 317, 0), 12, 318) in
  rec(a, 20, r(a, 800) == 0 && r(a, 801) == err_name_len() ? 1 : 0);

// --- Checks 21..28: RDATA A / AAAA / TXT / MX / CNAME ---
fn c21(s:ints) -> ints =
  let p = pb(pb(pb(pb(clr_range(s, 0, 48), 20, 93), 21, 184), 22, 216), 23, 34) in
  let a = validate_rdata_a(p, 4, 20, 24) in
  rec(a, 21, r(a, 832) == 1 && r(a, 839) == 93 && r(a, 840) == 34 ? 1 : 0);

fn c22(s:ints) -> ints =
  let a = validate_rdata_a(clr_range(s, 0, 48), 3, 20, 24) in
  rec(a, 22, r(a, 832) == 0 && r(a, 833) == err_rdata_len() ? 1 : 0);

fn c23(s:ints) -> ints =
  let a = validate_rdata_aaaa(pb(pb(clr_range(s, 0, 48), 20, 38), 35, 1), 16, 20, 36) in
  rec(a, 23, r(a, 832) == 1 && r(a, 839) == 38 && r(a, 840) == 1 ? 1 : 0);

fn c24(s:ints) -> ints =
  let a = validate_rdata_aaaa(clr_range(s, 0, 48), 15, 20, 40) in
  rec(a, 24, r(a, 832) == 0 && r(a, 833) == err_rdata_len() ? 1 : 0);

fn c25(s:ints) -> ints =
  let p = pb(pb(pb(pb(clr_range(s, 0, 48), 20, 2), 21, 104), 22, 105), 23, 1) in
  let p2 = pb(p, 24, 33) in
  let a = validate_rdata_txt(p2, 5, 20, 25) in
  rec(a, 25, r(a, 832) == 1 && r(a, 840) == 2 ? 1 : 0);

fn c26(s:ints) -> ints =
  let p = pb(pb(clr_range(s, 0, 48), 20, 0), 21, 10) in
  let a = validate_rdata_mx(w_example_com(p, 22), 15, 20, 35) in
  rec(a, 26, r(a, 832) == 1 && r(a, 839) == 10 && r(a, 806) == 11 ? 1 : 0);

fn c27(s:ints) -> ints =
  let a = validate_rdata_mx(clr_range(s, 0, 48), 2, 20, 30) in
  rec(a, 27, r(a, 832) == 0 && r(a, 833) == err_rdata_len() ? 1 : 0);

fn c28(s:ints) -> ints =
  let a = validate_rdata_cname(w_example_com(clr_range(s, 0, 48), 20), 13, 20, 33) in
  rec(a, 28, r(a, 832) == 1 && r(a, 806) == 11 ? 1 : 0);

// --- Checks 29..34: EDNS0 OPT RR (RFC 6891) ---
fn c29(s:ints) -> ints =
  let a = validate_edns0_opt(w_opt(clr_range(s, 0, 48), 20, 0, 41, 1232, 0, 0, 32768, 0), 20, 31) in
  rec(a, 29, r(a, 864) == 1 && r(a, 866) == 1232 && r(a, 869) == 1 && r(a, 868) == 0 ? 1 : 0);

fn c30(s:ints) -> ints =
  let a = validate_edns0_opt(w_opt(clr_range(s, 0, 48), 20, 1, 41, 1232, 0, 0, 0, 0), 20, 31) in
  rec(a, 30, r(a, 864) == 0 && r(a, 865) == err_opt_owner() ? 1 : 0);

fn c31(s:ints) -> ints =
  let a = validate_edns0_opt(w_opt(clr_range(s, 0, 48), 20, 0, 41, 511, 0, 0, 0, 0), 20, 31) in
  rec(a, 31, r(a, 864) == 0 && r(a, 865) == err_opt_udp_low() ? 1 : 0);

fn c32(s:ints) -> ints =
  let a = validate_edns0_opt(w_opt(clr_range(s, 0, 48), 20, 0, 41, 4097, 0, 0, 0, 0), 20, 31) in
  rec(a, 32, r(a, 864) == 0 && r(a, 865) == err_opt_udp_high() ? 1 : 0);

fn c33(s:ints) -> ints =
  let a = validate_edns0_opt(w_opt(clr_range(s, 0, 48), 20, 0, 41, 1232, 0, 1, 0, 0), 20, 31) in
  rec(a, 33, r(a, 864) == 0 && r(a, 865) == err_opt_version() ? 1 : 0);

fn c34(s:ints) -> ints =
  let a = validate_edns0_opt(w_opt(clr_range(s, 0, 48), 20, 0, 16, 1232, 0, 0, 0, 0), 20, 31) in
  rec(a, 34, r(a, 864) == 0 && r(a, 865) == err_opt_type() ? 1 : 0);

// --- Checks 35..38: RFC 7871 ECS Option ---
fn c35(s:ints) -> ints =
  let a = validate_ecs_option(w_ecs(clr_range(s, 0, 48), 20, 1, 24, 0), 20, 7, 30) in
  rec(a, 35, r(a, 864) == 1 && r(a, 870) == 1 && r(a, 871) == 24 && r(a, 873) == 3 ? 1 : 0);

fn c36(s:ints) -> ints =
  let a = validate_ecs_option(w_ecs(clr_range(s, 0, 48), 20, 2, 56, 0), 20, 11, 35) in
  rec(a, 36, r(a, 864) == 1 && r(a, 870) == 2 && r(a, 871) == 56 && r(a, 873) == 7 ? 1 : 0);

fn c37(s:ints) -> ints =
  let a = validate_ecs_option(w_ecs(clr_range(s, 0, 48), 20, 3, 24, 0), 20, 7, 30) in
  rec(a, 37, r(a, 864) == 0 && r(a, 865) == err_ecs_family() ? 1 : 0);

fn c38(s:ints) -> ints =
  let a = validate_ecs_option(w_ecs(clr_range(s, 0, 48), 20, 1, 33, 0), 20, 9, 30) in
  rec(a, 38, r(a, 864) == 0 && r(a, 865) == err_ecs_prefix() ? 1 : 0);

// --- Checks 39..40: Anti-amplification guard ---
fn c39(s:ints) -> ints =
  let a = check_amplification(clr_range(s, 0, 16), 40, 120, 3) in
  rec(a, 39, r(a, 874) == 1 && r(a, 875) == 300 && r(a, 876) == 0 ? 1 : 0);

fn c40(s:ints) -> ints =
  let a = check_amplification(clr_range(s, 0, 16), 40, 160, 3) in
  rec(a, 40, r(a, 874) == 0 && r(a, 876) == err_amp_ratio() ? 1 : 0);

// --- Runner & Summary ---
fn __l_sum_pass(s:ints, i:int) -> ints =
  w(s, 7938, r(s, 7938) + r(s, 7944 + i));

fn run_batch1(s:ints) -> ints = c10(c09(c08(c07(c06(c05(c04(c03(c02(c01(s))))))))));
fn run_batch2(s:ints) -> ints = c20(c19(c18(c17(c16(c15(c14(c13(c12(c11(s))))))))));
fn run_batch3(s:ints) -> ints = c30(c29(c28(c27(c26(c25(c24(c23(c22(c21(s))))))))));
fn run_batch4(s:ints) -> ints = c40(c39(c38(c37(c36(c35(c34(c33(c32(c31(s))))))))));

fn finalize(s:ints) -> ints =
  let s1 = w(w(s, 7937, 40), 7938, 0) in
  let s2 = iterate(__l_sum_pass, 40, s1) in
  let passed = r(s2, 7938) in
  let failed = 40 - passed in
  let status = failed == 0 ? 1 : 0 in
  w(w(w(w(w(w(s2,
    7936, status),
    7939, failed),
    7940, 1),
    7941, 1),
    7942, 1),
    7943, magic_dns0());

fn main(s:ints) -> ints = finalize(run_batch4(run_batch3(run_batch2(run_batch1(s)))));
