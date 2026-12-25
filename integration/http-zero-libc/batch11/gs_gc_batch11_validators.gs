// Pure-GS zero-libc replacement for gs_gc_batch11_validators.c
// Commands: chain-dest, imagesize, netguard

effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? sys_write_byte(fd, p & 255) : 0 in
  let w1 = n >= 2 ? sys_write_byte(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? sys_write_byte(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? sys_write_byte(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? sys_write_byte(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? sys_write_byte(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? sys_write_byte(fd, (p >> 48) & 255) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

effect(mmap)
fn rd16(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) | ((buf_byte(b, off + 1) & 255) << 8);
effect(mmap)
fn wr16(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255);
effect(mmap)
fn rd32(b:int, off:int) -> int =
  rd16(b, off) | (rd16(b, off + 2) << 16);
effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  wr16(b, off, v & 65535) + wr16(b, off + 2, (v >> 16) & 65535);
effect(mmap)
fn rd64(b:int, off:int) -> int =
  rd32(b, off) | (rd32(b, off + 4) << 32);
effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  wr32(b, off, v & 4294967295) + wr32(b, off + 4, (v >> 32) & 4294967295);

effect(write)
fn p_dig(fd:int, v:int, div:int, started:int) -> int =
  let d = (v / div) % 10 in
  ((d != 0 || started != 0 || div == 1) ? sys_write_byte(fd, 48 + d) : 0);

effect(write)
fn write_u64(fd:int, v:int) -> int =
  v == 0 ? sys_write_byte(fd, 48) :
  let s0 = v >= 1000000000 ? 1 : 0 in
  let w0 = p_dig(fd, v, 1000000000, 0) in
  let s1 = (s0 != 0 || v >= 100000000) ? 1 : 0 in
  let w1 = p_dig(fd, v, 100000000, s0) in
  let s2 = (s1 != 0 || v >= 10000000) ? 1 : 0 in
  let w2 = p_dig(fd, v, 10000000, s1) in
  let s3 = (s2 != 0 || v >= 1000000) ? 1 : 0 in
  let w3 = p_dig(fd, v, 1000000, s2) in
  let s4 = (s3 != 0 || v >= 100000) ? 1 : 0 in
  let w4 = p_dig(fd, v, 100000, s3) in
  let s5 = (s4 != 0 || v >= 10000) ? 1 : 0 in
  let w5 = p_dig(fd, v, 10000, s4) in
  let s6 = (s5 != 0 || v >= 1000) ? 1 : 0 in
  let w6 = p_dig(fd, v, 1000, s5) in
  let s7 = (s6 != 0 || v >= 100) ? 1 : 0 in
  let w7 = p_dig(fd, v, 100, s6) in
  let s8 = (s7 != 0 || v >= 10) ? 1 : 0 in
  let w8 = p_dig(fd, v, 10, s7) in
  let w9 = p_dig(fd, v, 1, s8) in
  w0+w1+w2+w3+w4+w5+w6+w7+w8+w9;

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 65 && c <= 70) ? (c - 55) :
  ((c >= 97 && c <= 102) ? (c - 87) : (0 - 1)));

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13 || c == 11 || c == 12) ? 1 : 0;
fn is_ctrl(c:int) -> int = (c <= 31 || c == 127) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

// String length via iterate up to 4096
effect(mmap)
fn slen_step(b:int, i:int) -> int =
  let done = rd64(b, 0) in
  let z = done != 0 ? 0 :
    (cli_argv_byte(rd64(b, 8), i) == 0 ? wr64(b, 0, 1) + wr64(b, 16, i) : 0) in
  z >= 0 ? b : b;
effect(mmap)
fn slen(b:int, ai:int) -> int =
  let z = wr64(b, 0, 0) + wr64(b, 8, ai) + wr64(b, 16, 4096) in
  let b1 = z >= 0 ? iterate(slen_step, 4096, b) : b in
  rd64(b1, 16);

// Strict i64 parser via mmap state; stores ok in b[32], val in b[40]
effect(mmap)
fn pi_step(b:int, i:int) -> int =
  let st = rd64(b, 24) in
  let z = st != 0 ? 0 :
    let ai = rd64(b, 8) in
    let neg = rd64(b, 48) in
    let pos = rd64(b, 56) + i in
    let c = cli_argv_byte(ai, pos) in
    c == 0 ? (i == 0 ? wr64(b, 24, 2) : wr64(b, 24, 1)) :
    (is_dig(c) == 0 ? wr64(b, 24, 2) :
      let d = c - 48 in
      let acc = rd64(b, 40) in
      let ov = (acc > 922337203685477580 || (acc == 922337203685477580 && d > (neg == 1 ? 8 : 7))) ? 1 : 0 in
      ov == 1 ? wr64(b, 24, 2) :
      (acc == 922337203685477580 && d == 8 && neg == 1 ?
        wr64(b, 40, 0 - 9223372036854775808) + wr64(b, 64, 1) :
        wr64(b, 40, acc * 10 + d))) in
  z >= 0 ? b : b;
effect(mmap)
fn parse_i64_into(b:int, ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 0 ? 0 :
  let neg = c0 == 45 ? 1 : 0 in
  let st = (c0 == 45 || c0 == 43) ? 1 : 0 in
  let z = wr64(b, 8, ai) + wr64(b, 24, 0) + wr64(b, 40, 0) + wr64(b, 48, neg) + wr64(b, 56, st) + wr64(b, 64, 0) in
  let b1 = z >= 0 ? iterate(pi_step, 128, b) : b in
  rd64(b1, 24) == 1 ? 1 : 0;
effect(mmap)
fn pi_val(b:int) -> int =
  rd64(b, 64) == 1 ? (0 - 9223372036854775808) : (rd64(b, 48) == 1 ? (0 - rd64(b, 40)) : rd64(b, 40));

// =====================================================================
// 1. chain-dest
// =====================================================================
effect(mmap)
fn trim_s_step(b:int, i:int) -> int =
  let done = rd64(b, 0) in
  let n = rd64(b, 16) in
  let z = (done != 0 || i >= n) ? 0 :
    (is_ws(cli_argv_byte(rd64(b, 8), i)) == 1 ? wr64(b, 24, i + 1) : wr64(b, 0, 1)) in
  z >= 0 ? b : b;
effect(mmap)
fn trim_e_step(b:int, i:int) -> int =
  let done = rd64(b, 0) in
  let a = rd64(b, 24) in
  let e = rd64(b, 32) in
  let z = (done != 0 || e <= a) ? 0 :
    (is_ws(cli_argv_byte(rd64(b, 8), e - 1)) == 1 ? wr64(b, 32, e - 1) : wr64(b, 0, 1)) in
  z >= 0 ? b : b;
effect(mmap)
fn trim_arg(b:int, ai:int) -> int =
  let n = slen(b, ai) in
  let z0 = wr64(b, 0, 0) + wr64(b, 8, ai) + wr64(b, 16, n) + wr64(b, 24, 0) + wr64(b, 32, n) in
  let b1 = z0 >= 0 ? iterate(trim_s_step, 1050, b) : b in
  let z1 = wr64(b1, 0, 0) in
  let b2 = z1 >= 0 ? iterate(trim_e_step, 1050, b1) : b1 in
  (rd64(b2, 24) << 32) | (rd64(b2, 32) - rd64(b2, 24));

effect(mmap)
fn ctrl_step(b:int, i:int) -> int =
  let l = rd64(b, 16) in
  let z = i >= l ? 0 :
    (is_ctrl(cli_argv_byte(rd64(b, 8), rd64(b, 24) + i)) == 1 ? wr64(b, 0, 1) : 0) in
  z >= 0 ? b : b;
effect(mmap)
fn has_ctrl(b:int, ai:int, st:int, l:int) -> int =
  let z = wr64(b, 0, 0) + wr64(b, 8, ai) + wr64(b, 24, st) + wr64(b, 16, l) in
  let b1 = z >= 0 ? iterate(ctrl_step, 1025, b) : b in
  rd64(b1, 0);

effect(mmap)
fn tag_step(b:int, i:int) -> int =
  let l = rd64(b, 16) in
  let z = i >= l ? 0 :
    (is_dig(cli_argv_byte(rd64(b, 8), rd64(b, 24) + i)) == 0 ? wr64(b, 0, 0) : 0) in
  z >= 0 ? b : b;
effect(mmap)
fn cd_tag_ok(b:int, ai:int, st:int, l:int) -> int =
  l == 1 ? is_dig(cli_argv_byte(ai, st)) :
  ((l < 2 || l > 20) ? 0 :
    let c0 = cli_argv_byte(ai, st) in
    ((c0 < 49 || c0 > 57) ? 0 :
      let z = wr64(b, 0, 1) + wr64(b, 8, ai) + wr64(b, 24, st) + wr64(b, 16, l) in
      let b1 = z >= 0 ? iterate(tag_step, 20, b) : b in
      rd64(b1, 0)));

effect(mmap)
fn eq_step(b:int, i:int) -> int =
  let l = rd64(b, 16) in
  let z = i >= l ? 0 :
    (cli_argv_byte(rd64(b, 8), rd64(b, 24) + i) != cli_argv_byte(rd64(b, 32), rd64(b, 40) + i) ? wr64(b, 0, 0) : 0) in
  z >= 0 ? b : b;
effect(mmap)
fn slice_eq(b:int, a:int, as0:int, al:int, c:int, cs:int, cl:int) -> int =
  al != cl ? 0 :
  let z = wr64(b, 0, 1) + wr64(b, 8, a) + wr64(b, 24, as0) + wr64(b, 16, al) + wr64(b, 32, c) + wr64(b, 40, cs) in
  let b1 = z >= 0 ? iterate(eq_step, 1025, b) : b in
  rd64(b1, 0);

// Returns 0, 1, 2 for valid flag values; 3 for any other valid i64; 9 for parse error.
effect(mmap)
fn parse_flag(b:int, ai:int) -> int =
  parse_i64_into(b, ai) == 0 ? 9 :
  let v = pi_val(b) in
  (v == 0 || v == 1 || v == 2) ? v : 3;

effect(mmap, write, exit_group)
fn cmd_chain_dest(b:int) -> int =
  let idx_ok = parse_flag(b, 2) in
  let addr_p = parse_flag(b, 3) in
  let memo_p = parse_flag(b, 4) in
  let tag_p  = parse_flag(b, 5) in
  let qr_p   = parse_flag(b, 6) in
  ((idx_ok == 9 || addr_p == 9 || memo_p == 9 || tag_p == 9 || qr_p == 9) ?
    (let w = put_u56(2, 280772104773, 5) + put_u56(2, 173229906, 4) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    let ta = trim_arg(b, 7) in let a_s = ta >> 32 in let a_l = ta & 4294967295 in
    let tm = trim_arg(b, 8) in let m_s = tm >> 32 in let m_l = tm & 4294967295 in
    let tt = trim_arg(b, 9) in let t_s = tt >> 32 in let t_l = tt & 4294967295 in
    let tq = trim_arg(b, 10) in let q_s = tq >> 32 in let q_l = tq & 4294967295 in
    let err =
      addr_p == 2 ? 1 :
      (addr_p == 0 ? 2 :
      ((a_l == 0 || a_l > 256 || has_ctrl(b, 7, a_s, a_l) == 1) ? 1 :
      (idx_ok != 1 ? 3 :
      ((memo_p == 2 || (memo_p == 1 && (m_l == 0 || m_l > 256 || has_ctrl(b, 8, m_s, m_l) == 1))) ? 4 :
      ((tag_p == 2 || (tag_p == 1 && (t_l == 0 || t_l > 128 || has_ctrl(b, 9, t_s, t_l) == 1))) ? 5 :
      ((memo_p == 1 && tag_p == 1) ? 6 :
      ((tag_p == 1 && cd_tag_ok(b, 9, t_s, t_l) == 0) ? 7 :
      ((qr_p == 2 || (qr_p == 1 && (q_l == 0 || q_l > 1024 || has_ctrl(b, 10, q_s, q_l) == 1))) ? 8 : 0)))))))) in
    (err != 0 ?
      (let w = put_u56(1, 542265925, 4) + sys_write_byte(1, 48 + err) + sys_write_byte(1, 10) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      let has_m = memo_p == 1 ? 1 : 0 in
      let has_t = tag_p == 1 ? 1 : 0 in
      let same_qa = ((qr_p == 1 && slice_eq(b, 10, q_s, q_l, 7, a_s, a_l) == 1) ? 1 : 0) in
      let qr_mode = ((has_m == 1 || has_t == 1) ? (qr_p == 1 ? 2 : 1) : ((qr_p == 1 && same_qa == 0) ? 2 : 0)) in
      let w = put_u56(1, 2116431, 3) + sys_write_byte(1, 48 + has_m) + sys_write_byte(1, 32) +
              sys_write_byte(1, 48 + has_t) + sys_write_byte(1, 32) +
              sys_write_byte(1, 48 + qr_mode) + sys_write_byte(1, 10) in
      sys_exit(w < (0 - 1000000) ? 99 : 0)));

// =====================================================================
// 2. imagesize
// =====================================================================
effect(mmap)
fn hex_dec_step(b:int, i:int) -> int =
  let bl = rd64(b, 16) in
  let z = i >= bl ? 0 :
    let hi = hex_val(cli_argv_byte(2, i * 2)) in
    let lo = hex_val(cli_argv_byte(2, i * 2 + 1)) in
    ((hi < 0 || lo < 0) ? wr64(b, 0, 0) : buf_set_byte(b, 1024 + i, (hi << 4) | lo)) in
  z >= 0 ? b : b;
effect(mmap)
fn img_b(b:int, i:int) -> int = buf_byte(b, 1024 + i) & 255;
effect(mmap)
fn img_u32_be(b:int, i:int) -> int =
  (img_b(b,i) << 24) | (img_b(b,i+1) << 16) | (img_b(b,i+2) << 8) | img_b(b,i+3);
effect(mmap)
fn img_u16_le(b:int, i:int) -> int = img_b(b,i) | (img_b(b,i+1) << 8);
effect(mmap)
fn img_u24_le(b:int, i:int) -> int = img_u16_le(b,i) | (img_b(b,i+2) << 16);
effect(mmap)
fn img_u32_le(b:int, i:int) -> int = img_u24_le(b,i) | (img_b(b,i+3) << 24);
effect(mmap)
fn img_m4(b:int, o:int, a:int, c:int, d:int, e:int) -> int =
  (img_b(b,o)==a && img_b(b,o+1)==c && img_b(b,o+2)==d && img_b(b,o+3)==e) ? 1 : 0;

effect(mmap, write, exit_group)
fn cmd_imagesize(b:int) -> int =
  let n = slen(b, 2) in
  let bl = n >> 1 in
  let z0 = ((n & 1) != 0 || bl > 256) ? 0 :
    (let z = wr64(b, 0, 1) + wr64(b, 16, bl) in
     let b1 = z >= 0 ? iterate(hex_dec_step, 256, b) : b in
     rd64(b1, 0)) in
  (z0 == 0 ?
    (let w = put_u56(2, 310836875845, 5) + put_u56(2, 677957, 3) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    let is_png = ((bl >= 24 && img_b(b,0)==137 && img_b(b,1)==80 && img_b(b,2)==78 && img_b(b,3)==71 &&
                   img_b(b,4)==13 && img_b(b,5)==10 && img_b(b,6)==26 && img_b(b,7)==10 &&
                   img_m4(b, 12, 73, 72, 68, 82) == 1) ? 1 : 0) in
    let is_webp = ((bl >= 30 && img_m4(b, 0, 82, 73, 70, 70) == 1 && img_m4(b, 8, 87, 69, 66, 80) == 1) ? 1 : 0) in
    let is_vp8 = ((is_webp == 1 && img_m4(b, 12, 86, 80, 56, 32) == 1 &&
                   img_b(b,23)==157 && img_b(b,24)==1 && img_b(b,25)==42) ? 1 : 0) in
    let is_vp8l = ((is_webp == 1 && img_m4(b, 12, 86, 80, 56, 76) == 1 && img_b(b,20)==47) ? 1 : 0) in
    let is_vp8x = ((is_webp == 1 && img_m4(b, 12, 86, 80, 56, 88) == 1) ? 1 : 0) in
    let fmt = is_png == 1 ? 1 : ((is_vp8 == 1 || is_vp8l == 1 || is_vp8x == 1) ? 2 : 0) in
    let wd = is_png == 1 ? img_u32_be(b, 16) :
             (is_vp8 == 1 ? (img_u16_le(b, 26) & 16383) :
             (is_vp8l == 1 ? ((img_u32_le(b, 21) & 16383) + 1) :
             (is_vp8x == 1 ? (img_u24_le(b, 24) + 1) : 0))) in
    let ht = is_png == 1 ? img_u32_be(b, 20) :
             (is_vp8 == 1 ? (img_u16_le(b, 28) & 16383) :
             (is_vp8l == 1 ? (((img_u32_le(b, 21) >> 14) & 16383) + 1) :
             (is_vp8x == 1 ? (img_u24_le(b, 27) + 1) : 0))) in
    let w = write_u64(1, fmt) + sys_write_byte(1, 32) +
            write_u64(1, wd) + sys_write_byte(1, 32) +
            write_u64(1, ht) + sys_write_byte(1, 10) in
    sys_exit(w < (0 - 1000000) ? 99 : 0));

// =====================================================================
// 3. netguard (IPv4 + IPv6 SSRF guard)
// =====================================================================
fn ng_v4_forb(b0:int, b1:int, b2:int) -> int =
  (b0 == 0 || b0 == 10 ||
   (b0 == 100 && b1 >= 64 && b1 <= 127) ||
   b0 == 127 ||
   (b0 == 169 && b1 == 254) ||
   (b0 == 172 && b1 >= 16 && b1 <= 31) ||
   (b0 == 192 && b1 == 0 && b2 == 0) ||
   (b0 == 192 && b1 == 0 && b2 == 2) ||
   (b0 == 192 && b1 == 168) ||
   (b0 == 198 && (b1 == 18 || b1 == 19)) ||
   (b0 == 198 && b1 == 51 && b2 == 100) ||
   (b0 == 203 && b1 == 0 && b2 == 113) ||
   b0 >= 224) ? 1 : 0;
fn ng_v4_acc_forb(acc:int) -> int =
  ng_v4_forb((acc >> 24) & 255, (acc >> 16) & 255, (acc >> 8) & 255);

// IPv4 parser using mmap scratch at b[100..159]
effect(mmap)
fn v4_step(b:int, i:int) -> int =
  let err = rd64(b, 104) in
  let len = rd64(b, 112) in
  let z = (err != 0 || i >= len) ? 0 :
    let c = cli_argv_byte(2, rd64(b, 120) + i) in
    let oct = rd64(b, 128) in
    let val = rd64(b, 136) in
    let dig = rd64(b, 144) in
    let lz  = rd64(b, 152) in
    let acc = rd64(b, 160) in
    c == 46 ?
      ((dig == 0 || oct >= 3 || val > 255) ? wr64(b, 104, 1) :
        wr64(b, 160, ((acc << 8) | val) & 4294967295) +
        wr64(b, 128, oct + 1) + wr64(b, 136, 0) + wr64(b, 144, 0) + wr64(b, 152, 0)) :
    ((c >= 48 && c <= 57) ?
      ((dig >= 3 || (dig > 0 && lz == 1)) ? wr64(b, 104, 1) :
        let d = c - 48 in
        let nv = val * 10 + d in
        nv > 255 ? wr64(b, 104, 1) :
        wr64(b, 136, nv) + wr64(b, 152, (dig == 0 && d == 0) ? 1 : lz) + wr64(b, 144, dig + 1)) :
      wr64(b, 104, 1)) in
  z >= 0 ? b : b;

effect(mmap)
fn ng_parse_v4(b:int, st:int, len:int) -> int =
  (len < 7 || len > 15) ? (0 - 1) :
  let z = wr64(b, 104, 0) + wr64(b, 112, len) + wr64(b, 120, st) +
          wr64(b, 128, 0) + wr64(b, 136, 0) + wr64(b, 144, 0) + wr64(b, 152, 0) + wr64(b, 160, 0) in
  let b1 = z >= 0 ? iterate(v4_step, 16, b) : b in
  (rd64(b1, 104) != 0 || rd64(b1, 128) != 3 || rd64(b1, 144) == 0 || rd64(b1, 136) > 255) ? (0 - 1) :
  (((rd64(b1, 160) << 8) | rd64(b1, 136)) & 4294967295);

// IPv6 parser using mmap scratch:
//   head[0..7] at b[2048..2048+63] (wr64)
//   tail[0..7] at b[2112..2112+63] (wr64)
//   g[0..7]    at b[2176..2176+63] (wr64)
//   state: 200=err, 208=done(stopped by v4), 216=eff, 224=hc, 232=tc, 240=comp,
//          248=val, 256=digits, 264=prev_colon, 272=group_start, 280=has_v4, 288=v4_start
effect(mmap)
fn v6_step(b:int, i:int) -> int =
  let stop = rd64(b, 200) | rd64(b, 208) in
  let eff = rd64(b, 216) in
  let z = (stop != 0 || i >= eff) ? 0 :
    let c = cli_argv_byte(2, i) in
    let hc = rd64(b, 224) in
    let tc = rd64(b, 232) in
    let comp = rd64(b, 240) in
    let val = rd64(b, 248) in
    let dig = rd64(b, 256) in
    let pc = rd64(b, 264) in
    c == 58 ?
      (i == 0 ? wr64(b, 264, 1) + wr64(b, 272, 1) :
      (pc != 0 ?
        (comp != 0 ? wr64(b, 200, 1) : wr64(b, 240, 1) + wr64(b, 264, 0) + wr64(b, 272, i + 1)) :
      (dig == 0 ? wr64(b, 200, 1) :
        let push = comp == 0 ?
          (hc >= 8 ? wr64(b, 200, 1) : wr64(b, 2048 + hc * 8, val) + wr64(b, 224, hc + 1)) :
          (tc >= 8 ? wr64(b, 200, 1) : wr64(b, 2112 + tc * 8, val) + wr64(b, 232, tc + 1)) in
        push + wr64(b, 248, 0) + wr64(b, 256, 0) + wr64(b, 264, 1) + wr64(b, 272, i + 1)))) :
    (c == 46 ?
      wr64(b, 280, 1) + wr64(b, 288, rd64(b, 272)) + wr64(b, 208, 1) :
    (let hv = hex_val(c) in
     ((hv < 0 || dig >= 4) ? wr64(b, 200, 1) :
     ((i == 1 && pc != 0 && comp == 0) ? wr64(b, 200, 1) :
       wr64(b, 248, ((val << 4) | hv) & 65535) + wr64(b, 256, dig + 1) + wr64(b, 264, 0))))) in
  z >= 0 ? b : b;

effect(mmap)
fn v6_fill_g(b:int, i:int) -> int =
  let hc = rd64(b, 224) in
  let tc = rd64(b, 232) in
  let gv = i < hc ? rd64(b, 2048 + i * 8) :
           (i >= 8 - tc ? rd64(b, 2112 + (i - (8 - tc)) * 8) : 0) in
  let z = wr64(b, 2176 + i * 8, gv) in
  z >= 0 ? b : b;

fn ng_v6_words_forb(w0:int, w1:int, w2:int, w3:int) -> int =
  let b0 = (w0 >> 24) & 255 in
  let b1 = (w0 >> 16) & 255 in
  let b2 = (w0 >> 8) & 255 in
  let b3 = w0 & 255 in
  let b4 = (w1 >> 24) & 255 in
  let b5 = (w1 >> 16) & 255 in
  ((w0 == 0 && w1 == 0 && w2 == 0 && w3 == 0) ||
   (w0 == 0 && w1 == 0 && w2 == 0 && w3 == 1) ||
   (b0 == 254 && (b1 & 192) == 128) ||
   ((b0 & 254) == 252) ||
   (b0 == 255) ||
   (w0 == 16777216 && w1 == 0) ||
   (w0 == 6619035 && b4 == 0 && b5 == 1) ||
   (w0 == 536936450 && b4 == 0 && b5 == 0) ||
   (w0 == 536939960) ||
   (b0 == 32 && b1 == 1 && b2 == 0 && (b3 & 240) == 32) ||
   (b0 == 254 && (b1 & 192) == 192)) ? 1 :
  ((b0 == 32 && b1 == 2) ? ng_v4_forb(b2, b3, b4) :
  ((w0 == 0 && w1 == 0 && w2 == 65535) ? ng_v4_acc_forb(w3) :
  ((w0 == 6619035 && w1 == 0 && w2 == 0) ? ng_v4_acc_forb(w3) :
  ((w0 == 0 && w1 == 0 && w2 == 0) ? ng_v4_acc_forb(w3) : 0))));

effect(mmap)
fn ng_eval_v6(b:int, eff:int) -> int =
  (eff < 2 || eff > 45) ? 1 :
  let z0 = wr64(b, 200, 0) + wr64(b, 208, 0) + wr64(b, 216, eff) +
           wr64(b, 224, 0) + wr64(b, 232, 0) + wr64(b, 240, 0) +
           wr64(b, 248, 0) + wr64(b, 256, 0) + wr64(b, 264, 0) +
           wr64(b, 272, 0) + wr64(b, 280, 0) + wr64(b, 288, 0) in
  let b1 = z0 >= 0 ? iterate(v6_step, 46, b) : b in
  rd64(b1, 200) != 0 ? 1 :
  let has_v4 = rd64(b1, 280) in
  let fin_ok = has_v4 == 1 ?
    (let vs = rd64(b1, 288) in
     let v4 = ng_parse_v4(b1, vs, eff - vs) in
     v4 < 0 ? 0 :
     let hi = (v4 >> 16) & 65535 in
     let lo = v4 & 65535 in
     let comp = rd64(b1, 240) in
     let hc = rd64(b1, 224) in
     let tc = rd64(b1, 232) in
     comp == 0 ?
       (hc + 2 > 8 ? 0 : (let z = wr64(b1, 2048 + hc * 8, hi) + wr64(b1, 2048 + (hc + 1) * 8, lo) + wr64(b1, 224, hc + 2) in z >= 0 ? 1 : 0)) :
       (tc + 2 > 8 ? 0 : (let z = wr64(b1, 2112 + tc * 8, hi) + wr64(b1, 2112 + (tc + 1) * 8, lo) + wr64(b1, 232, tc + 2) in z >= 0 ? 1 : 0))) :
    (rd64(b1, 264) != 0 ? 0 :
     (let dig = rd64(b1, 256) in
      let comp = rd64(b1, 240) in
      let val = rd64(b1, 248) in
      let hc = rd64(b1, 224) in
      let tc = rd64(b1, 232) in
      dig > 0 ?
        (comp == 0 ?
          (hc >= 8 ? 0 : (let z = wr64(b1, 2048 + hc * 8, val) + wr64(b1, 224, hc + 1) in z >= 0 ? 1 : 0)) :
          (tc >= 8 ? 0 : (let z = wr64(b1, 2112 + tc * 8, val) + wr64(b1, 232, tc + 1) in z >= 0 ? 1 : 0))) :
        (comp == 0 ? 0 : 1))) in
  fin_ok == 0 ? 1 :
  let tot = rd64(b1, 224) + rd64(b1, 232) in
  let comp = rd64(b1, 240) in
  ((comp == 0 && tot != 8) || (comp != 0 && tot >= 8)) ? 1 :
  let b2 = iterate(v6_fill_g, 8, b1) in
  let w0 = (rd64(b2, 2176) << 16) | rd64(b2, 2184) in
  let w1 = (rd64(b2, 2192) << 16) | rd64(b2, 2200) in
  let w2 = (rd64(b2, 2208) << 16) | rd64(b2, 2216) in
  let w3 = (rd64(b2, 2224) << 16) | rd64(b2, 2232) in
  ng_v6_words_forb(w0, w1, w2, w3);

effect(mmap)
fn zone_step(b:int, i:int) -> int =
  let done = rd64(b, 0) in
  let len = rd64(b, 16) in
  let z = (done != 0 || i >= len) ? 0 :
    (cli_argv_byte(2, i) == 37 ? wr64(b, 0, 1) + wr64(b, 24, i) : 0) in
  z >= 0 ? b : b;
effect(mmap)
fn colon_step(b:int, i:int) -> int =
  let eff = rd64(b, 24) in
  let z = i >= eff ? 0 :
    (cli_argv_byte(2, i) == 58 ? wr64(b, 32, 1) : 0) in
  z >= 0 ? b : b;

effect(mmap, write, exit_group)
fn cmd_netguard(b:int) -> int =
  let len = slen(b, 2) in
  let res = (len == 0 || len > 64) ? 1 :
    (let z0 = wr64(b, 0, 0) + wr64(b, 16, len) + wr64(b, 24, len) + wr64(b, 32, 0) in
     let b1 = z0 >= 0 ? iterate(zone_step, 64, b) : b in
     let eff = rd64(b1, 24) in
     (eff == 0 || eff > 45) ? 1 :
     let b2 = iterate(colon_step, 46, b1) in
     rd64(b2, 32) == 1 ? ng_eval_v6(b2, eff) :
     (let v4 = ng_parse_v4(b2, 0, eff) in v4 < 0 ? 1 : ng_v4_acc_forb(v4))) in
  let w = sys_write_byte(1, 48 + res) + sys_write_byte(1, 10) in
  sys_exit(w < (0 - 1000000) ? 99 : 0);

effect(mmap, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ?
    (let w = put_u56(2, 280772104773, 5) + put_u56(2, 173229906, 4) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  let b = sys_mmap_rw(4096) in
  let is_cd = ((eq_u56(1, 0, 28197449908709475, 7) == 1 && eq_u56(1, 7, 7631717, 4) == 1) ? 1 : 0) in
  let is_is = ((eq_u56(1, 0, 126879363329385, 6) == 1 && eq_u56(1, 6, 6650473, 4) == 1) ? 1 : 0) in
  let is_ng = ((eq_u56(1, 0, 107156874749294, 6) == 1 && eq_u56(1, 6, 25714, 3) == 1) ? 1 : 0) in
  is_cd == 1 ?
    (argc != 11 ? (let w = put_u56(2, 280772104773, 5) + put_u56(2, 173229906, 4) in sys_exit(w < (0 - 1000000) ? 99 : 2)) : cmd_chain_dest(b)) :
  is_is == 1 ?
    (argc != 3 ? (let w = put_u56(2, 280772104773, 5) + put_u56(2, 173229906, 4) in sys_exit(w < (0 - 1000000) ? 99 : 2)) : cmd_imagesize(b)) :
  is_ng == 1 ?
    (argc != 3 ? (let w = put_u56(2, 280772104773, 5) + put_u56(2, 173229906, 4) in sys_exit(w < (0 - 1000000) ? 99 : 2)) : cmd_netguard(b)) :
  (let w = put_u56(2, 86128578417221, 6) + put_u56(2, 104790076902987, 6) + put_u56(2, 172248387, 4) in sys_exit(w < (0 - 1000000) ? 99 : 2));
