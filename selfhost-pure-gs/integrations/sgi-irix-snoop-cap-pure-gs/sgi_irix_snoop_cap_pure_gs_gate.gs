// sgi_irix_snoop_cap_pure_gs_gate.gs
// SGI / Sun snoop RFC 1761 16-byte BE header & 24-byte packet record validator.
// Output header at s[0..4]: MAGIC=0x534E4F50 ("SNOP"), PASS, FAIL, TOTAL, ALL_OK.

fn b(s: ints, idx: int) -> int = ints_get(s, 16 + idx, 0) & 255;

fn be32_ovf(s: ints, off: int) -> int = b(s, off) >= 128 ? 1 : 0;

fn be32(s: ints, off: int) -> int =
  b(s, off) * 16777216 + b(s, off + 1) * 65536 + b(s, off + 2) * 256 + b(s, off + 3);

fn is_snoop_magic(s: ints) -> int =
  b(s, 0) != 115 ? 0 :
  b(s, 1) != 110 ? 0 :
  b(s, 2) != 111 ? 0 :
  b(s, 3) != 111 ? 0 :
  b(s, 4) != 112 ? 0 :
  b(s, 5) != 0 ? 0 :
  b(s, 6) != 0 ? 0 :
  b(s, 7) != 0 ? 0 : 1;

fn is_datalink(d: int) -> int =
  (d >= 0 ? (d <= 10 ? 1 : 0) : 0) == 1 ? 1 :
  d == 16 ? 1 :
  d == 17 ? 1 :
  d == 26 ? 1 : 0;

fn pkt_step(s: ints, _i: int, buf_len: int) -> ints =
  let off = ints_get(s, 8, 0) in
  let err = ints_get(s, 9, 0) in
  let active = (err == 0 ? (off < buf_len ? 1 : 0) : 0) in
  let rem = buf_len - off in
  let trunc = (active == 1 ? (rem < 24 ? 1 : 0) : 0) in
  let ok_hdr = (active == 1 ? (trunc == 0 ? 1 : 0) : 0) in
  let any_ovf =
    ok_hdr == 0 ? 0 :
    (be32_ovf(s, off) | be32_ovf(s, off + 4) | be32_ovf(s, off + 8) |
     be32_ovf(s, off + 12) | be32_ovf(s, off + 16) | be32_ovf(s, off + 20)) in
  let orig_len = ok_hdr == 1 ? be32(s, off) : 0 in
  let incl_len = ok_hdr == 1 ? be32(s, off + 4) : 0 in
  let pkt_len = ok_hdr == 1 ? be32(s, off + 8) : 0 in
  let ts_usec = ok_hdr == 1 ? be32(s, off + 20) : 0 in
  let bad_incl = (ok_hdr == 1 ? (any_ovf == 0 ? (incl_len > orig_len ? 1 : 0) : 0) : 0) in
  let bad_plen = (ok_hdr == 1 ? (any_ovf == 0 ? (pkt_len < 24 + incl_len ? 1 : ((pkt_len & 3) != 0 ? 1 : 0)) : 0) : 0) in
  let bad_usec = (ok_hdr == 1 ? (any_ovf == 0 ? (ts_usec >= 1000000 ? 1 : 0) : 0) : 0) in
  let oob_plen = (ok_hdr == 1 ? (any_ovf == 0 ? (pkt_len > rem ? 1 : 0) : 0) : 0) in
  let nerr =
    err != 0 ? err :
    trunc == 1 ? 4 :
    any_ovf != 0 ? 5 :
    bad_incl == 1 ? 6 :
    bad_plen == 1 ? 7 :
    bad_usec == 1 ? 8 :
    oob_plen == 1 ? 9 : 0 in
  let noff = (active == 1 ? (nerr == 0 ? off + pkt_len : off) : off) in
  ints_set(ints_set(s, 8, noff), 9, nerr);

fn validate_snoop(s: ints, buf_len: int) -> ints =
  let s0 = ints_set(ints_set(s, 8, 16), 9, 0) in
  let s1 = iterate(pkt_step, 16, s0, buf_len) in
  let off = ints_get(s1, 8, 0) in
  let err = ints_get(s1, 9, 0) in
  let ver_ok = (be32_ovf(s1, 8) == 0 ? (be32(s1, 8) == 2 ? 1 : 0) : 0) in
  let dl_ok = (be32_ovf(s1, 12) == 0 ? is_datalink(be32(s1, 12)) : 0) in
  let rc =
    buf_len < 16 ? 1 :
    is_snoop_magic(s1) == 0 ? 2 :
    ver_ok == 0 ? 3 :
    dl_ok == 0 ? 3 :
    err != 0 ? err :
    off != buf_len ? 10 : 0 in
  ints_set(s1, 10, rc);

fn zero_buf_step(s: ints, i: int, _p: int) -> ints = ints_set(s, 16 + i, 0);

fn put_be32(s: ints, off: int, v: int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, 16 + off, (v >> 24) & 255),
        16 + off + 1, (v >> 16) & 255),
      16 + off + 2, (v >> 8) & 255),
    16 + off + 3, v & 255);

fn put_pkt(s: ints, off: int, orig: int, incl: int, plen: int, usec: int) -> ints =
  let s1 = put_be32(s, off, orig) in
  let s2 = put_be32(s1, off + 4, incl) in
  let s3 = put_be32(s2, off + 8, plen) in
  let s4 = put_be32(s3, off + 12, 0) in
  let s5 = put_be32(s4, off + 16, 1700000000) in
  put_be32(s5, off + 20, usec);

fn build_hdr(s: ints, dl: int) -> ints =
  let s1 = iterate(zero_buf_step, 256, s, 0) in
  let s2 = ints_set(ints_set(ints_set(s1, 16, 115), 17, 110), 18, 111) in
  let s3 = ints_set(ints_set(s2, 19, 111), 20, 112) in
  put_be32(put_be32(s3, 8, 2), 12, dl);

fn build_vec(s: ints, vid: int) -> ints =
  let h = build_hdr(s, 4) in
  vid == 0 ? build_hdr(s, 0) :
  vid == 1 ? build_hdr(s, 1) :
  vid == 2 ? build_hdr(s, 2) :
  vid == 3 ? build_hdr(s, 3) :
  vid == 4 ? h :
  vid == 5 ? build_hdr(s, 5) :
  vid == 6 ? build_hdr(s, 6) :
  vid == 7 ? build_hdr(s, 8) :
  vid == 8 ? build_hdr(s, 10) :
  vid == 9 ? build_hdr(s, 16) :
  vid == 10 ? build_hdr(s, 17) :
  vid == 11 ? build_hdr(s, 26) :
  vid == 12 ? put_pkt(h, 16, 60, 60, 84, 0) :
  vid == 13 ? put_pkt(h, 16, 60, 42, 68, 999999) :
  vid == 14 ? put_pkt(put_pkt(h, 16, 10, 10, 36, 100), 52, 20, 20, 44, 200) :
  vid == 15 ? put_pkt(h, 16, 0, 0, 24, 500) :
  vid == 16 ? h :
  vid == 17 ? h :
  vid == 18 ? ints_set(h, 16, 83) :
  vid == 19 ? ints_set(h, 20, 80) :
  vid == 20 ? ints_set(h, 21, 1) :
  vid == 21 ? ints_set(h, 23, 255) :
  vid == 22 ? put_be32(h, 8, 1) :
  vid == 23 ? put_be32(h, 8, 3) :
  vid == 24 ? put_be32(h, 12, 11) :
  vid == 25 ? put_be32(h, 12, 15) :
  vid == 26 ? put_be32(h, 12, 18) :
  vid == 27 ? put_be32(h, 12, 25) :
  vid == 28 ? put_be32(h, 12, 99) :
  vid == 29 ? h :
  vid == 30 ? h :
  vid == 31 ? ints_set(put_pkt(h, 16, 10, 10, 36, 0), 32, 128) :
  vid == 32 ? ints_set(put_pkt(h, 16, 10, 10, 36, 0), 40, 128) :
  vid == 33 ? ints_set(put_pkt(h, 16, 10, 10, 36, 0), 48, 128) :
  vid == 34 ? put_pkt(h, 16, 10, 11, 36, 0) :
  vid == 35 ? put_pkt(h, 16, 0, 1, 28, 0) :
  vid == 36 ? put_pkt(h, 16, 10, 10, 32, 0) :
  vid == 37 ? put_pkt(h, 16, 10, 10, 35, 0) :
  vid == 38 ? put_pkt(h, 16, 0, 0, 20, 0) :
  vid == 39 ? put_pkt(h, 16, 10, 10, 36, 1000000) :
  vid == 40 ? put_pkt(h, 16, 10, 10, 36, 2000000) :
  vid == 41 ? put_pkt(h, 16, 10, 10, 40, 0) :
  vid == 42 ? put_pkt(h, 16, 10, 10, 80, 0) :
  put_pkt(put_pkt(h, 16, 10, 10, 36, 0), 52, 10, 10, 40, 0);

fn vec_len(vid: int) -> int =
  vid < 12 ? 16 :
  vid == 12 ? 100 :
  vid == 13 ? 84 :
  vid == 14 ? 96 :
  vid == 15 ? 40 :
  vid == 16 ? 0 :
  vid == 17 ? 15 :
  vid < 29 ? 16 :
  vid == 29 ? 17 :
  vid == 30 ? 39 :
  vid < 43 ? 52 : 88;

fn vec_expect(vid: int) -> int =
  vid < 16 ? 0 :
  vid < 18 ? 1 :
  vid < 22 ? 2 :
  vid < 29 ? 3 :
  vid < 31 ? 4 :
  vid < 34 ? 5 :
  vid < 36 ? 6 :
  vid < 39 ? 7 :
  vid < 41 ? 8 : 9;

fn run_vec(s: ints, vid: int, _p: int) -> ints =
  let s1 = build_vec(s, vid) in
  let s2 = validate_snoop(s1, vec_len(vid)) in
  let got = ints_get(s2, 10, 0) in
  let exp = vec_expect(vid) in
  let ok = got == exp ? 1 : 0 in
  let s3 = ints_set(s2, 300 + vid, got) in
  let p = ints_get(s3, 1, 0) in
  let f = ints_get(s3, 2, 0) in
  let s4 = ints_set(s3, 1, p + ok) in
  ints_set(s4, 2, f + (1 - ok));

fn main(s: ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, 0, 1397641040), 1, 0), 2, 0) in
  let s1 = iterate(run_vec, 44, s0, 0) in
  let p = ints_get(s1, 1, 0) in
  let f = ints_get(s1, 2, 0) in
  let all_ok = (p == 44 ? (f == 0 ? 1 : 0) : 0) in
  ints_set(ints_set(s1, 3, 44), 4, all_ok);
