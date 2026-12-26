fn parse_imagesize(b:int, n:int) -> int =
  let b0 = buf_byte(b, 4096) in let b1 = buf_byte(b, 4097) in
  let b2 = buf_byte(b, 4098) in let b3 = buf_byte(b, 4099) in
  (n >= 24 && b0 == 137 && b1 == 80 && b2 == 78 && b3 == 71 &&
   buf_byte(b, 4100) == 13 && buf_byte(b, 4101) == 10 && buf_byte(b, 4102) == 26 && buf_byte(b, 4103) == 10 &&
   buf_byte(b, 4108) == 73 && buf_byte(b, 4109) == 72 && buf_byte(b, 4110) == 68 && buf_byte(b, 4111) == 82) ?
    (let w = u32be(b, 16) in let h = u32be(b, 20) in
     (w > 0 && h > 0) ? (let z = wr64(b, 700, w) + wr64(b, 708, h) in z != 999999999 ? 1 : 0) : 0) :
  ((n >= 10 && b0 == 71 && b1 == 73 && b2 == 70 && b3 == 56 &&
    (buf_byte(b, 4100) == 55 || buf_byte(b, 4100) == 57) && buf_byte(b, 4101) == 97) ?
    (let w = u16le(b, 6) in let h = u16le(b, 8) in
     (w > 0 && h > 0) ? (let z = wr64(b, 700, w) + wr64(b, 708, h) in z != 999999999 ? 1 : 0) : 0) :
  ((n >= 30 && b0 == 82 && b1 == 73 && b2 == 70 && b3 == 70 &&
    buf_byte(b, 4104) == 87 && buf_byte(b, 4105) == 69 && buf_byte(b, 4106) == 66 && buf_byte(b, 4107) == 80) ?
    ((buf_byte(b, 4108) == 86 && buf_byte(b, 4109) == 80 && buf_byte(b, 4110) == 56 && buf_byte(b, 4111) == 88) ?
      (let w = 1 + (buf_byte(b, 4120) | (buf_byte(b, 4121) << 8) | (buf_byte(b, 4122) << 16)) in
       let h = 1 + (buf_byte(b, 4123) | (buf_byte(b, 4124) << 8) | (buf_byte(b, 4125) << 16)) in
       let z = wr64(b, 700, w) + wr64(b, 708, h) in z != 999999999 ? 1 : 0) :
     ((buf_byte(b, 4108) == 86 && buf_byte(b, 4109) == 80 && buf_byte(b, 4110) == 56 && buf_byte(b, 4111) == 76 && buf_byte(b, 4116) == 47) ?
      (let w = 1 + ((buf_byte(b, 4117) | (buf_byte(b, 4118) << 8)) & 16383) in
       let h = 1 + (((buf_byte(b, 4118) | (buf_byte(b, 4119) << 8) | (buf_byte(b, 4120) << 16)) >> 6) & 16383) in
       let z = wr64(b, 700, w) + wr64(b, 708, h) in z != 999999999 ? 1 : 0) :
     ((buf_byte(b, 4108) == 86 && buf_byte(b, 4109) == 80 && buf_byte(b, 4110) == 56 && buf_byte(b, 4111) == 32 &&
       buf_byte(b, 4119) == 157 && buf_byte(b, 4120) == 1 && buf_byte(b, 4121) == 42) ?
      (let w = u16le(b, 26) & 16383 in let h = u16le(b, 28) & 16383 in
       (w > 0 && h > 0) ? (let z = wr64(b, 700, w) + wr64(b, 708, h) in z != 999999999 ? 1 : 0) : 0) : 0))) :
  ((n >= 4 && b0 == 255 && b1 == 216) ?
    (let z = wr64(b, 768, 2) + wr64(b, 784, 0) in
     let b1 = z != 999999999 ? iterate(jpeg_sof_step, 4096, b) : b in
     rd64(b1, 784) == 1 ? 1 : 0) : 0)));

// Route 3: SSRF netguard (IPv4 / IPv6)
fn v4_acc_forbidden(acc:int) -> int =
  let b0 = (acc >> 24) & 255 in let b1 = (acc >> 16) & 255 in let b2 = (acc >> 8) & 255 in
  (b0 == 0 || b0 == 10 || (b0 == 100 && b1 >= 64 && b1 <= 127) || b0 == 127 ||
   (b0 == 169 && b1 == 254) || (b0 == 172 && b1 >= 16 && b1 <= 31) ||
   (b0 == 192 && b1 == 0 && b2 == 0) || (b0 == 192 && b1 == 0 && b2 == 2) ||
   (b0 == 192 && b1 == 168) || (b0 == 198 && (b1 == 18 || b1 == 19)) ||
   (b0 == 198 && b1 == 51 && b2 == 100) || (b0 == 203 && b1 == 0 && b2 == 113) ||
   b0 >= 224) ? 1 : 0;

fn hex_v(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 97 && c <= 102) ? (c - 87) :
   ((c >= 65 && c <= 70) ? (c - 55) : (0 - 1)));

effect(mmap)
fn pv4_step(b:int, i:int) -> int =
  let err = rd64(b, 784) in
  let s = rd64(b, 768) in let e = rd64(b, 776) in
  let pos = s + i in
  let z = (err != 0 || pos >= e) ? 0 :
    (let c = buf_byte(b, 4096 + pos) in
     let oidx = rd64(b, 720) in let digs = rd64(b, 728) in
     let oval = rd64(b, 736) in let lz = rd64(b, 744) in let acc = rd64(b, 752) in
     c == 46 ?
       ((digs == 0 || oidx >= 3 || oval > 255) ? wr64(b, 784, 1) :
        (wr64(b, 752, (acc << 8) | oval) + wr64(b, 720, oidx + 1) + wr64(b, 728, 0) + wr64(b, 736, 0) + wr64(b, 744, 0))) :
       ((c >= 48 && c <= 57) ?
         (let d = c - 48 in
          (digs >= 3 || (digs > 0 && lz == 1) || (oval * 10 + d) > 255) ? wr64(b, 784, 1) :
          (wr64(b, 744, (digs == 0 && d == 0) ? 1 : lz) + wr64(b, 728, digs + 1) + wr64(b, 736, oval * 10 + d))) :
         wr64(b, 784, 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_v4_acc(b:int, s:int, e:int, dst:int) -> int =
  let len = e - s in
  (len < 7 || len > 15) ? 0 :
  (let z = wr64(b, 768, s) + wr64(b, 776, e) + wr64(b, 784, 0) +
           wr64(b, 720, 0) + wr64(b, 728, 0) + wr64(b, 736, 0) + wr64(b, 744, 0) + wr64(b, 752, 0) in
   let b1 = z != 999999999 ? iterate(pv4_step, 16, b) : b in
   (rd64(b1, 784) == 0 && rd64(b1, 720) == 3 && rd64(b1, 728) > 0 && rd64(b1, 736) <= 255) ?
     (let z2 = wr64(b1, dst, (rd64(b1, 752) << 8) | rd64(b1, 736)) in z2 != 999999999 ? 1 : 0) : 0);

fn v6_words_forbidden(w0:int, w1:int, w2:int, w3:int) -> int =
  let b0 = (w0 >> 24) & 255 in let b1 = (w0 >> 16) & 255 in
  let b2 = (w0 >> 8) & 255 in let b3 = w0 & 255 in
  ((w0 == 0 && w1 == 0 && w2 == 0 && w3 == 0) ||
   (w0 == 0 && w1 == 0 && w2 == 0 && w3 == 1) ||
   (b0 == 254 && (b1 & 192) == 128) ||
   ((b0 & 254) == 252) || (b0 == 255) ||
   (b0 == 32 && b1 == 1 && b2 == 13 && b3 == 184) ||
   (w0 == 0 && w1 == 0 && w2 == 65535 && v4_acc_forbidden(w3) == 1) ||
   (w0 == 65691 && w1 == 0 && w2 == 0 && v4_acc_forbidden(w3) == 1) ||
   (w0 == 536936448 && v4_acc_forbidden(w3 ^ 4294967295) == 1) ||
   (b0 == 32 && b1 == 2 && v4_acc_forbidden((b2 << 24) | (b3 << 16) | (w1 >> 16)) == 1)) ? 1 : 0;

effect(mmap)
fn v6_scan_dot(b:int, i:int) -> int =
  let n = rd64(b, 608) in
  let z = i >= n ? 0 :
    (let c = buf_byte(b, 4096 + i) in
     c == 46 ? wr64(b, 700, 1) :
     ((c == 58 && rd64(b, 700) == 0) ? wr64(b, 708, i) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn v6_hex_step(b:int, i:int) -> int =
  let err = rd64(b, 1008) in
  let hend = rd64(b, 716) in
  let z = (err != 0 || i >= hend) ? 0 :
    (let c = buf_byte(b, 4096 + i) in
     let lc = rd64(b, 960) in let rc = rd64(b, 968) in let comp = rd64(b, 976) in
     let digs = rd64(b, 984) in let prev = rd64(b, 992) in let val = rd64(b, 1000) in
     c == 58 ?
       (prev == 1 ?
         (comp != 0 ? wr64(b, 1008, 1) :
          (wr64(b, 976, 1) + wr64(b, 984, 0) + wr64(b, 1000, 0) + wr64(b, 992, 2))) :
        (prev == 2 ? wr64(b, 1008, 1) :
         (i == 0 ? wr64(b, 992, 1) :
          (digs == 0 ? wr64(b, 1008, 1) :
           (comp == 0 ?
             (lc >= 8 ? wr64(b, 1008, 1) : (wr64(b, 816 + lc * 8, val) + wr64(b, 960, lc + 1) + wr64(b, 984, 0) + wr64(b, 1000, 0) + wr64(b, 992, 1))) :
             (rc >= 8 ? wr64(b, 1008, 1) : (wr64(b, 880 + rc * 8, val) + wr64(b, 968, rc + 1) + wr64(b, 984, 0) + wr64(b, 1000, 0) + wr64(b, 992, 1)))))))) :
       (let hv = hex_v(c) in
        (hv < 0 || digs >= 4) ? wr64(b, 1008, 1) :
        (wr64(b, 1000, (val << 4) | hv) + wr64(b, 984, digs + 1) + wr64(b, 992, 0)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn v6_expand_zero(b:int, k:int) -> int =
  let lc = rd64(b, 960) in let m = rd64(b, 736) in
  let z = k < m ? wr64(b, 816 + (lc + k) * 8, 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn v6_expand_right(b:int, k:int) -> int =
  let lc = rd64(b, 960) in let rc = rd64(b, 968) in let m = rd64(b, 736) in
  let z = k < rc ? wr64(b, 816 + (lc + m + k) * 8, rd64(b, 880 + k * 8)) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn netguard_check_forbidden(b:int, n:int) -> int =
  (n == 0 || n > 45) ? 1 :
  (parse_v4_acc(b, 0, n, 760) == 1 ? v4_acc_forbidden(rd64(b, 760)) :
   (let z0 = wr64(b, 700, 0) + wr64(b, 708, 0 - 1) in
    let b1 = z0 != 999999999 ? iterate(v6_scan_dot, 46, b) : b in
    let has_dot = rd64(b1, 700) in let lcol = rd64(b1, 708) in
    (has_dot == 1 && (lcol < 0 || parse_v4_acc(b1, lcol + 1, n, 760) == 0)) ? 1 :
    (let tail_hi = has_dot == 1 ? (rd64(b1, 760) >> 16) : 0 in
     let tail_lo = has_dot == 1 ? (rd64(b1, 760) & 65535) : 0 in
     let hend = has_dot == 1 ? (lcol + 1) : n in
     let z1 = wr64(b1, 716, hend) + wr64(b1, 960, 0) + wr64(b1, 968, 0) + wr64(b1, 976, 0) +
              wr64(b1, 984, 0) + wr64(b1, 992, 0) + wr64(b1, 1000, 0) + wr64(b1, 1008, 0) in
     let b2 = z1 != 999999999 ? iterate(v6_hex_step, 46, b1) : b1 in
     rd64(b2, 1008) != 0 ? 1 :
     (let lc0 = rd64(b2, 960) in let rc0 = rd64(b2, 968) in let comp = rd64(b2, 976) in
      let digs = rd64(b2, 984) in let prev = rd64(b2, 992) in let val = rd64(b2, 1000) in
      let bad_fin = has_dot == 0 ?
        ((prev == 1) || (digs > 0 && ((comp == 0 && lc0 >= 8) || (comp != 0 && rc0 >= 8))) ||
         (digs == 0 && (comp == 0 || prev != 2))) :
        ((prev == 0) || (comp == 0 && (lc0 + 2) > 8) || (comp != 0 && (rc0 + 2) > 8)) in
      bad_fin ? 1 :
      (let z2 = has_dot == 0 ?
         (digs > 0 ?
           (comp == 0 ? (wr64(b2, 816 + lc0 * 8, val) + wr64(b2, 960, lc0 + 1)) :
                        (wr64(b2, 880 + rc0 * 8, val) + wr64(b2, 968, rc0 + 1))) : 0) :
         (comp == 0 ? (wr64(b2, 816 + lc0 * 8, tail_hi) + wr64(b2, 816 + (lc0 + 1) * 8, tail_lo) + wr64(b2, 960, lc0 + 2)) :
                      (wr64(b2, 880 + rc0 * 8, tail_hi) + wr64(b2, 880 + (rc0 + 1) * 8, tail_lo) + wr64(b2, 968, rc0 + 2))) in
       let b3 = z2 != 999999999 ? b2 : b2 in
       let lc = rd64(b3, 960) in let rc = rd64(b3, 968) in
       (comp == 0 && lc != 8) ? 1 :
       ((comp != 0 && (lc + rc) >= 8) ? 1 :
        (let b4 = comp == 0 ? b3 :
           (let m = 8 - lc - rc in
            let zm = wr64(b3, 736, m) in
            let bz = zm != 999999999 ? iterate(v6_expand_zero, 8, b3) : b3 in
            iterate(v6_expand_right, 8, bz)) in
         let w0 = (rd64(b4, 816) << 16) | rd64(b4, 824) in
         let w1 = (rd64(b4, 832) << 16) | rd64(b4, 840) in
         let w2 = (rd64(b4, 848) << 16) | rd64(b4, 856) in
         let w3 = (rd64(b4, 864) << 16) | rd64(b4, 872) in
         v6_words_forbidden(w0, w1, w2, w3))))))));

// Route 10: Trojan source scan
fn gcut_is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn gcut_is_bidi3(b0:int, b1:int, b2:int) -> int =
  (b0 == 226 && ((b1 == 128 && ((b2 >= 170 && b2 <= 174) || b2 == 142 || b2 == 143)) ||
                 (b1 == 129 && b2 >= 166 && b2 <= 169))) ? 1 : 0;

effect(mmap)
fn san_step(b:int, i:int) -> int =
  let n = rd64(b, 608) in
  let z = i >= n ? 0 :
    (let c0 = buf_byte(b, 4096 + i) in
     let hit = (gcut_is_ctrl(c0) == 1 ||
                ((i + 2) < n && gcut_is_bidi3(c0, buf_byte(b, 4096 + i + 1), buf_byte(b, 4096 + i + 2)) == 1)) ? 1 : 0 in
     hit == 1 ? (let fl = rd64(b, 700) in fl < 1000000 ? wr64(b, 700, fl + 1) : 0) : 0) in
  z != 999999999 ? b : b;

fn gcog_id_char(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 45 || c == 95) ? 1 : 0;

effect(mmap)
fn find_delim_step(b:int, i:int) -> int =
  let n = rd64(b, 608) in let d = rd64(b, 760) in
  let z = (rd64(b, 700) >= 0 || i >= n) ? 0 :
    (buf_byte(b, 4096 + i) == d ? wr64(b, 700, i) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn body_eq_gcoin(b:int, clen:int) -> int =
  (clen == 5 && buf_byte(b,4096)==103 && buf_byte(b,4097)==99 && buf_byte(b,4098)==111 && buf_byte(b,4099)==105 && buf_byte(b,4100)==110) ? 1 : 0;
effect(mmap)
fn body_eq_stable(b:int, clen:int) -> int =
  (clen == 6 && buf_byte(b,4096)==115 && buf_byte(b,4097)==116 && buf_byte(b,4098)==97 && buf_byte(b,4099)==98 && buf_byte(b,4100)==108 && buf_byte(b,4101)==101) ? 1 : 0;
effect(mmap)
fn body_eq_gfiat(b:int, clen:int) -> int =
  (clen == 5 && buf_byte(b,4096)==103 && buf_byte(b,4097)==102 && buf_byte(b,4098)==105 && buf_byte(b,4099)==97 && buf_byte(b,4100)==116) ? 1 : 0;
effect(mmap)
fn body_eq_demo(b:int, clen:int) -> int =
  (clen == 4 && buf_byte(b,4096)==100 && buf_byte(b,4097)==101 && buf_byte(b,4098)==109 && buf_byte(b,4099)==111) ? 1 : 0;

effect(mmap)
fn og_chk_step(b:int, i:int) -> int =
  let klen = rd64(b, 708) in
  let z = (rd64(b, 784) != 0 || i >= klen) ? 0 :
    (gcog_id_char(buf_byte(b, 4096 + i)) == 0 ? wr64(b, 784, 1) : 0) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn route_imagesize(b:int, n:int) -> int =
  parse_imagesize(b, n) == 0 ? rep_inv_img(0) :
  (let w = rd64(b, 700) in let h = rd64(b, 708) in
   let z0 = wr64(b, 800, 0) in
   let b0 = z0 != 999999999 ? b : b in
   let _ja = 0 in
  let _ja = _ja + j_push(b0, 123) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 111) in
  let _ja = _ja + j_push(b0, 107) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
  let _ja = _ja + j_push(b0, 116) in
  let _ja = _ja + j_push(b0, 114) in
  let _ja = _ja + j_push(b0, 117) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 44) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 119) in
  let _ja = _ja + j_push(b0, 105) in
  let _ja = _ja + j_push(b0, 100) in
  let _ja = _ja + j_push(b0, 116) in
  let _ja = _ja + j_push(b0, 104) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + j_u64(b0, w) in
  let _ja = _ja + j_push(b0, 44) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 104) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 105) in
  let _ja = _ja + j_push(b0, 103) in
  let _ja = _ja + j_push(b0, 104) in
  let _ja = _ja + j_push(b0, 116) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + j_u64(b0, h) in
  let _ja = _ja + j_push(b0, 125) in
   (_ja != 999999999 ? reply_http_200(b0) : 0));

effect(mmap, write)
fn route_fee_split(b:int, n:int) -> int =
  let z0 = wr64(b, 700, 0 - 1) + wr64(b, 760, 58) in
  let b1 = (n > 0 && n <= 32 && z0 != 999999999) ? iterate(find_delim_step, 33, b) : b in
  let col = rd64(b1, 700) in
  let fee = (col <= 0 || (col + 1) >= n) ? (0 - 1) : parse_u32_span(b1, col + 1, n) in
  fee < 0 ? rep_bad_req(0) :
  (let cls = body_eq_gcoin(b1, col) == 1 ? 1 :
             ((body_eq_stable(b1, col) == 1 || body_eq_gfiat(b1, col) == 1) ? 2 :
              (body_eq_demo(b1, col) == 1 ? 3 : 4)) in
   let toRev = (cls != 3 && fee != 0) ? ((fee * (cls == 1 ? 2500 : 2000)) / (cls == 1 ? 15000 : 10000)) : 0 in
   let toFees = fee - toRev in
   let z1 = wr64(b1, 800, 0) in
   let b0 = z1 != 999999999 ? b1 : b1 in
   let _ja = 0 in
  let _ja = _ja + j_push(b0, 123) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 116) in
  let _ja = _ja + j_push(b0, 111) in
  let _ja = _ja + j_push(b0, 70) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 115) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + j_u64(b0, toFees) in
  let _ja = _ja + j_push(b0, 44) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 116) in
  let _ja = _ja + j_push(b0, 111) in
  let _ja = _ja + j_push(b0, 82) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 118) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 110) in
  let _ja = _ja + j_push(b0, 117) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + j_u64(b0, toRev) in
  let _ja = _ja + j_push(b0, 125) in
   (_ja != 999999999 ? reply_http_200(b0) : 0));

effect(mmap, write)
fn route_yield_elig(b:int, n:int) -> int =
  parse_colon_u32s(b, n, 5) == 0 ? rep_bad_req(0) :
  (let amt = rd64(b, 720) in let minS = rd64(b, 728) in let lockD = rd64(b, 736) in
   let kyc = rd64(b, 744) in let susp = rd64(b, 752) in
   let reason = susp != 0 ? 1 : (kyc < 1 ? 2 : (amt < minS ? 3 : (lockD < 7 ? 4 : 0))) in
   let elig = reason == 0 ? 1 : 0 in
   let tier = elig == 1 ? (lockD >= 90 ? 3 : (lockD >= 30 ? 2 : 1)) : 0 in
   let z1 = wr64(b, 800, 0) in
   let b0 = z1 != 999999999 ? b : b in
   let _ja = 0 in
  let _ja = _ja + j_push(b0, 123) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 108) in
  let _ja = _ja + j_push(b0, 105) in
  let _ja = _ja + j_push(b0, 103) in
  let _ja = _ja + j_push(b0, 105) in
  let _ja = _ja + j_push(b0, 98) in
  let _ja = _ja + j_push(b0, 108) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + (elig == 1 ? (j_push(b0,116)+j_push(b0,114)+j_push(b0,117)+j_push(b0,101)) :
                         (j_push(b0,102)+j_push(b0,97)+j_push(b0,108)+j_push(b0,115)+j_push(b0,101))) in
  let _ja = _ja + j_push(b0, 44) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 116) in
  let _ja = _ja + j_push(b0, 105) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 114) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + j_u64(b0, tier) in
  let _ja = _ja + j_push(b0, 44) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 114) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 97) in
  let _ja = _ja + j_push(b0, 115) in
  let _ja = _ja + j_push(b0, 111) in
  let _ja = _ja + j_push(b0, 110) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + j_u64(b0, reason) in
  let _ja = _ja + j_push(b0, 125) in
   (_ja != 999999999 ? reply_http_200(b0) : 0));

effect(mmap, write)
fn route_evm_fees(b:int, n:int) -> int =
  parse_colon_u32s(b, n, 5) == 0 ? rep_bad_req(0) :
  (let baseF = rd64(b, 720) in let maxF = rd64(b, 728) in let prio = rd64(b, 736) in
   let gasL = rd64(b, 744) in let cap = rd64(b, 752) in
   let valid_hdr = (gasL > 0 && maxF >= baseF && prio <= maxF) ? 1 : 0 in
   let sumP = baseF + prio in
   let eff = valid_hdr == 1 ? (sumP < maxF ? sumP : maxF) : 0 in
   let cost = valid_hdr == 1 ? (gasL * maxF) : 0 in
   let cost32 = (valid_hdr == 1 && (cost >> 32) == 0) ? cost : 0 in
   let ok = (valid_hdr == 1 && (cost >> 32) == 0 && (cap == 0 || cost32 <= cap)) ? 1 : 0 in
   let z1 = wr64(b, 800, 0) in
   let b0 = z1 != 999999999 ? b : b in
   let _ja = 0 in
  let _ja = _ja + j_push(b0, 123) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 111) in
  let _ja = _ja + j_push(b0, 107) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + (ok == 1 ? (j_push(b0,116)+j_push(b0,114)+j_push(b0,117)+j_push(b0,101)) :
                       (j_push(b0,102)+j_push(b0,97)+j_push(b0,108)+j_push(b0,115)+j_push(b0,101))) in
  let _ja = _ja + j_push(b0, 44) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 102) in
  let _ja = _ja + j_push(b0, 102) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 99) in
  let _ja = _ja + j_push(b0, 116) in
  let _ja = _ja + j_push(b0, 105) in
  let _ja = _ja + j_push(b0, 118) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 71) in
  let _ja = _ja + j_push(b0, 97) in
  let _ja = _ja + j_push(b0, 115) in
  let _ja = _ja + j_push(b0, 80) in
  let _ja = _ja + j_push(b0, 114) in
  let _ja = _ja + j_push(b0, 105) in
  let _ja = _ja + j_push(b0, 99) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + j_u64(b0, eff) in
  let _ja = _ja + j_push(b0, 44) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 109) in
  let _ja = _ja + j_push(b0, 97) in
  let _ja = _ja + j_push(b0, 120) in
  let _ja = _ja + j_push(b0, 67) in
  let _ja = _ja + j_push(b0, 111) in
  let _ja = _ja + j_push(b0, 115) in
  let _ja = _ja + j_push(b0, 116) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + j_u64(b0, cost32) in
  let _ja = _ja + j_push(b0, 125) in
   (_ja != 999999999 ? reply_http_200(b0) : 0));

effect(mmap, write)
fn route_econ_policy(b:int, n:int) -> int =
  (parse_colon_u32s(b, n, 4) == 0 || rd64(b, 744) > 10000) ? rep_bad_req(0) :
  (let fG = rd64(b, 720) in let tG = rd64(b, 728) in let amt = rd64(b, 736) in let bp = rd64(b, 744) in
   let par = (fG == 1 && tG == 1) ? 1 : 0 in
   let fee = (par == 0 && bp != 0 && amt != 0) ? ((amt * bp) / 10000) : 0 in
   let z1 = wr64(b, 800, 0) in
   let b0 = z1 != 999999999 ? b : b in
   let _ja = 0 in
  let _ja = _ja + j_push(b0, 123) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 112) in
  let _ja = _ja + j_push(b0, 97) in
  let _ja = _ja + j_push(b0, 114) in
  let _ja = _ja + j_push(b0, 83) in
  let _ja = _ja + j_push(b0, 119) in
  let _ja = _ja + j_push(b0, 97) in
  let _ja = _ja + j_push(b0, 112) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + (par == 1 ? (j_push(b0,116)+j_push(b0,114)+j_push(b0,117)+j_push(b0,101)) :
                        (j_push(b0,102)+j_push(b0,97)+j_push(b0,108)+j_push(b0,115)+j_push(b0,101))) in
  let _ja = _ja + j_push(b0, 44) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 102) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + j_u64(b0, fee) in
  let _ja = _ja + j_push(b0, 44) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 110) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 116) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + j_u64(b0, amt - fee) in
  let _ja = _ja + j_push(b0, 125) in
   (_ja != 999999999 ? reply_http_200(b0) : 0));

effect(mmap, write)
fn route_social_media(b:int, n:int) -> int =
  parse_colon_u32s(b, n, 5) == 0 ? rep_bad_req(0) :
  (let kind = rd64(b, 720) in let w = rd64(b, 728) in let h = rd64(b, 736) in
   let dur = rd64(b, 744) in let sz = rd64(b, 752) in
   let aok = (w > 0 && h > 0 && w <= 65535 && h <= 65535 && (20 * w) >= h && w <= (20 * h)) ? 1 : 0 in
   let ok = kind == 1 ? ((aok == 1 && dur >= 1000 && dur <= 180000 && sz > 0 && sz <= 104857600) ? 1 : 0) :
            (kind == 2 ? ((aok == 1 && dur <= 60000 && sz > 0 && sz <= 52428800) ? 1 : 0) : 0) in
   (ok == 1 && aok == 1) ? rep_sm_tt(0) : (aok == 1 ? rep_sm_ft(0) : rep_sm_ff(0)));

effect(mmap, write)
fn route_conf_auth(b:int, n:int) -> int =
  let z0 = wr64(b, 700, 0 - 1) + wr64(b, 760, 124) in
  let b1 = (n > 0 && n <= 256 && z0 != 999999999) ? iterate(find_delim_step, 257, b) : b in
  let pipe = rd64(b1, 700) in
  let ttl = (pipe <= 0 || (pipe + 1) >= n) ? (0 - 1) : parse_u32_span(b1, pipe + 1, n) in
  ttl < 0 ? rep_bad_req(0) :
  (let allowed = ((pipe > 8 && buf_byte(b1,4096)==104 && buf_byte(b1,4097)==116 && buf_byte(b1,4098)==116 && buf_byte(b1,4099)==112 && buf_byte(b1,4100)==115 && buf_byte(b1,4101)==58 && buf_byte(b1,4102)==47 && buf_byte(b1,4103)==47) ||
                  (pipe >= 16 && buf_byte(b1,4096)==104 && buf_byte(b1,4097)==116 && buf_byte(b1,4098)==116 && buf_byte(b1,4099)==112 && buf_byte(b1,4100)==58 && buf_byte(b1,4101)==47 && buf_byte(b1,4102)==47 && buf_byte(b1,4103)==108 && buf_byte(b1,4104)==111 && buf_byte(b1,4105)==99 && buf_byte(b1,4106)==97 && buf_byte(b1,4107)==108 && buf_byte(b1,4108)==104 && buf_byte(b1,4109)==111 && buf_byte(b1,4110)==115 && buf_byte(b1,4111)==116) ||
                  (pipe >= 16 && buf_byte(b1,4096)==104 && buf_byte(b1,4097)==116 && buf_byte(b1,4098)==116 && buf_byte(b1,4099)==112 && buf_byte(b1,4100)==58 && buf_byte(b1,4101)==47 && buf_byte(b1,4102)==47 && buf_byte(b1,4103)==49 && buf_byte(b1,4104)==50 && buf_byte(b1,4105)==55 && buf_byte(b1,4106)==46 && buf_byte(b1,4107)==48 && buf_byte(b1,4108)==46 && buf_byte(b1,4109)==48 && buf_byte(b1,4110)==46 && buf_byte(b1,4111)==49)) ? 1 : 0 in
   let clamped = ttl < 30 ? 30 : (ttl > 3600 ? 3600 : ttl) in
   let z1 = wr64(b1, 800, 0) in
   let b0 = z1 != 999999999 ? b1 : b1 in
   let _ja = 0 in
  let _ja = _ja + j_push(b0, 123) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 97) in
  let _ja = _ja + j_push(b0, 108) in
  let _ja = _ja + j_push(b0, 108) in
  let _ja = _ja + j_push(b0, 111) in
  let _ja = _ja + j_push(b0, 119) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 100) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + (allowed == 1 ? (j_push(b0,116)+j_push(b0,114)+j_push(b0,117)+j_push(b0,101)) :
                            (j_push(b0,102)+j_push(b0,97)+j_push(b0,108)+j_push(b0,115)+j_push(b0,101))) in
  let _ja = _ja + j_push(b0, 44) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 116) in
  let _ja = _ja + j_push(b0, 116) in
  let _ja = _ja + j_push(b0, 108) in
  let _ja = _ja + j_push(b0, 67) in
  let _ja = _ja + j_push(b0, 108) in
  let _ja = _ja + j_push(b0, 97) in
  let _ja = _ja + j_push(b0, 109) in
  let _ja = _ja + j_push(b0, 112) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 100) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
   let _ja = _ja + j_u64(b0, clamped) in
  let _ja = _ja + j_push(b0, 125) in
   (_ja != 999999999 ? reply_http_200(b0) : 0));

effect(mmap, write)
fn route_sanitize(b:int, n:int) -> int =
  let z0 = wr64(b, 700, 0) in
  let b1 = z0 != 999999999 ? iterate(san_step, n > 65536 ? 65536 : n, b) : b in
  let flagged = rd64(b1, 700) in
  let z1 = wr64(b1, 800, 0) in
  let b0 = z1 != 999999999 ? b1 : b1 in
   let _ja = 0 in
  let _ja = _ja + j_push(b0, 123) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 99) in
  let _ja = _ja + j_push(b0, 108) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 97) in
  let _ja = _ja + j_push(b0, 110) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
  let _ja = _ja + (flagged == 0 ? (j_push(b0,116)+j_push(b0,114)+j_push(b0,117)+j_push(b0,101)) :
                           (j_push(b0,102)+j_push(b0,97)+j_push(b0,108)+j_push(b0,115)+j_push(b0,101))) in
  let _ja = _ja + j_push(b0, 44) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 102) in
  let _ja = _ja + j_push(b0, 108) in
  let _ja = _ja + j_push(b0, 97) in
  let _ja = _ja + j_push(b0, 103) in
  let _ja = _ja + j_push(b0, 103) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 100) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
  let _ja = _ja + j_u64(b0, flagged) in
  let _ja = _ja + j_push(b0, 44) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 108) in
  let _ja = _ja + j_push(b0, 101) in
  let _ja = _ja + j_push(b0, 110) in
  let _ja = _ja + j_push(b0, 34) in
  let _ja = _ja + j_push(b0, 58) in
  let _ja = _ja + j_u64(b0, n) in
  let _ja = _ja + j_push(b0, 125) in
  (_ja != 999999999 ? reply_http_200(b0) : 0);

effect(mmap, write)
fn route_offgrid(b:int, n:int) -> int =
  let z0 = wr64(b, 700, 0 - 1) + wr64(b, 760, 124) in
  let b1 = (n > 0 && n <= 128 && z0 != 999999999) ? iterate(find_delim_step, 129, b) : b in
  let pipe = rd64(b1, 700) in
  let ttl = (pipe <= 0 || (pipe + 1) >= n) ? (0 - 1) : parse_u32_span(b1, pipe + 1, n) in
  ttl < 0 ? rep_bad_req(0) :
  ((pipe < 6 || pipe > 64 || ttl < 60 || ttl > 2592000) ? rep_og_f(0) :
   (let z1 = wr64(b1, 708, pipe) + wr64(b1, 784, 0) in
    let b2 = z1 != 999999999 ? iterate(og_chk_step, 64, b1) : b1 in
    rd64(b2, 784) == 0 ? rep_og_t(0) : rep_og_f(0)));

effect(mmap, read, write, exit_group)
fn cmd_guard_hub(b:int, argc:int) -> int =
  argc != 4 ? sys_exit(2) :
  (let z0 = wr64(b, 600, 0) + wr64(b, 608, 0) in
   let b1 = z0 != 999999999 ? iterate(rin_step, 200, b) : b in
   rd64(b1, 600) == 2 ? sys_exit(2) :
   (let n = rd64(b1, 608) in
    let is_head = (eq_u56(2, 0, 1145128264, 4) == 1 && cli_argv_byte(2, 4) == 0) ? 1 : 0 in
    let is_get = (eq_u56(2, 0, 5522759, 3) == 1 && cli_argv_byte(2, 3) == 0) ? 1 : 0 in
    let is_post = (eq_u56(2, 0, 1414745936, 4) == 1 && cli_argv_byte(2, 4) == 0) ? 1 : 0 in
    let w =
      ((is_get == 1 || is_head == 1) && (eq_u56(3, 0, 29401406417233967, 7) == 1 && cli_argv_byte(3, 7) == 0)) ? rep_health(is_head) :
      ((is_post == 1 && (eq_u56(3, 0, 27423371271697967, 7) == 1 && eq_u56(3, 7, 111576429585767, 6) == 1 && cli_argv_byte(3, 13) == 0)) ? route_imagesize(b1, n) :
      ((is_post == 1 && (eq_u56(3, 0, 32762621211014703, 7) == 1 && eq_u56(3, 7, 431415719271, 5) == 1 && cli_argv_byte(3, 12) == 0)) ? (netguard_check_forbidden(b1, n) == 1 ? rep_forb_t(0) : rep_forb_f(0)) :
      ((is_post == 1 && (eq_u56(3, 0, 28540462200616495, 7) == 1 && eq_u56(3, 7, 127996139696941, 6) == 1 && cli_argv_byte(3, 13) == 0)) ? route_fee_split(b1, n) :
      ((is_post == 1 && (eq_u56(3, 0, 28544941851506223, 7) == 1 && eq_u56(3, 7, 29107836876055660, 7) == 1 && eq_u56(3, 14, 34186468321223273, 7) == 1 && cli_argv_byte(3, 21) == 0)) ? route_yield_elig(b1, n) :
      ((is_post == 1 && (eq_u56(3, 0, 30810949417006639, 7) == 1 && eq_u56(3, 7, 495622383149, 5) == 1 && cli_argv_byte(3, 12) == 0)) ? route_evm_fees(b1, n) :
      ((is_post == 1 && (eq_u56(3, 0, 31353008649500207, 7) == 1 && eq_u56(3, 7, 31575102385385326, 7) == 1 && eq_u56(3, 14, 521358896239, 5) == 1 && cli_argv_byte(3, 19) == 0)) ? route_econ_policy(b1, n) :
      ((is_post == 1 && (eq_u56(3, 0, 27988563198047791, 7) == 1 && eq_u56(3, 7, 28259017258983785, 7) == 1 && eq_u56(3, 14, 24937, 2) == 1 && cli_argv_byte(3, 16) == 0)) ? route_social_media(b1, n) :
      ((is_post == 1 && (eq_u56(3, 0, 31084719222388271, 7) == 1 && eq_u56(3, 7, 28538298447324518, 7) == 1 && eq_u56(3, 14, 448630448429, 5) == 1 && cli_argv_byte(3, 19) == 0)) ? route_conf_auth(b1, n) :
      ((is_post == 1 && (eq_u56(3, 0, 31069394779076143, 7) == 1 && eq_u56(3, 7, 32701011167114345, 7) == 1 && eq_u56(3, 14, 7632997, 3) == 1 && cli_argv_byte(3, 17) == 0)) ? route_sanitize(b1, n) :
      ((is_post == 1 && (eq_u56(3, 0, 28823075343660591, 7) == 1 && eq_u56(3, 7, 28546815350108775, 7) == 1 && eq_u56(3, 14, 121, 1) == 1 && cli_argv_byte(3, 15) == 0)) ? route_offgrid(b1, n) :
       rep_not_found(is_head))))))))))) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(mmap, write, exit_group)
fn cmd_cursor(b:int, argc:int) -> int =
  argc != 9 ? sys_exit(2) :
  ((parse_u64_arg(b, 2, 700) == 0 || parse_u64_arg(b, 3, 708) == 0 ||
    parse_u64_arg(b, 4, 716) == 0 || parse_u64_arg(b, 5, 724) == 0 ||
    parse_u64_arg(b, 6, 732) == 0 || parse_u64_arg(b, 7, 740) == 0 ||
    parse_u64_arg(b, 8, 748) == 0) ? sys_exit(2) :
   (let up_to = rd64(b, 700) in let ceiling = rd64(b, 708) in
    let read_p = rd64(b, 716) in let last_r = rd64(b, 724) in
    let pref = rd64(b, 732) in let is_req = rd64(b, 740) in let shield = rd64(b, 748) in
    up_to > 9007199254740991 ?
      (let w = sys_write_byte(1,45)+sys_write_byte(1,49)+sys_write_byte(1,32)+sys_write_byte(1,45)+sys_write_byte(1,49)+sys_write_byte(1,10) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (let capped = up_to < ceiling ? up_to : ceiling in
       let adv = (read_p != 0 && last_r > capped) ? last_r : capped in
       let cur = adv < ceiling ? adv : ceiling in
       let tgt = (pref == 0 || is_req != 0 || shield != 0) ? 1 : 0 in
       let w = write_u64(b, 1, cur) + sys_write_byte(1, 32) + sys_write_byte(1, 48 + tgt) + sys_write_byte(1, 10) in
       sys_exit(w < (0 - 1000000) ? 99 : 0))));

effect(mmap, write, exit_group)
fn cmd_badge(b:int, argc:int) -> int =
  argc != 7 ? sys_exit(2) :
  ((parse_u64_arg(b, 2, 700) == 0 || parse_u64_arg(b, 3, 708) == 0 ||
    parse_u64_arg(b, 4, 716) == 0 || parse_u64_arg(b, 5, 724) == 0 ||
    parse_u64_arg(b, 6, 732) == 0) ? sys_exit(2) :
   (let total = rd64(b, 700) in let chats = rd64(b, 708) in let overlap = rd64(b, 716) in
    let marked = rd64(b, 724) in let mentions = rd64(b, 732) in
    overlap > chats ? sys_exit(2) :
    (let uc = (chats - overlap) + marked in
     let w = write_u64(b, 1, total) + sys_write_byte(1, 32) +
             write_u64(b, 1, uc) + sys_write_byte(1, 32) +
             write_u64(b, 1, mentions) + sys_write_byte(1, 10) in
     sys_exit(w < (0 - 1000000) ? 99 : 0))));

effect(mmap, read, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(2) :
  let b = sys_mmap_rw(131072) in
  (eq_u56(1, 0, 29323307016877415, 7) == 1 && eq_u56(1, 7, 32780218815832693, 7) == 1 && eq_u56(1, 14, 101, 1) == 1 && cli_argv_byte(1, 15) == 0) ? cmd_guard_hub(b, argc) :
  ((eq_u56(1, 0, 28555611645178984, 7) == 1 && eq_u56(1, 7, 29323311060711026, 7) == 1 && eq_u56(1, 14, 448629858661, 5) == 1 && cli_argv_byte(1, 19) == 0) ? (argc != 2 ? sys_exit(2) : (let w = rep_svc_health(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))) :
  ((eq_u56(1, 0, 12776743428583029, 7) == 1 && eq_u56(1, 7, 28554512049529197, 7) == 1 && eq_u56(1, 14, 32495470822384737, 7) == 1 && eq_u56(1, 21, 29295, 2) == 1 && cli_argv_byte(1, 23) == 0) ? cmd_cursor(b, argc) :
  ((eq_u56(1, 0, 12776743428583029, 7) == 1 && eq_u56(1, 7, 435526328674, 5) == 1 && cli_argv_byte(1, 12) == 0) ? cmd_badge(b, argc) :
   sys_exit(2))));
