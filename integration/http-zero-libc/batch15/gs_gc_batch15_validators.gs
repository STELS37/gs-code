// Pure-GS zero-libc replacement for batch15/gs_gc_batch15_validators.c
// Commands: geo-parse-ip, geo-parse-cidr, geo-lookup-batch, utxo-select,
//           sticker-mask-stats, sticker-apply-mask, guard-rpc
// mmap layout (131072 B):
//   0..4095:      scalar scratch & parser state
//   4096..8191:   g_rgba (4096 B)
//   8192..9215:   g_mask (1024 B)
//   9216..17407:  g_utxos (1024 * 8 B)
//   17408..25600: g_ranges (256 * 28 B -> 7168 B; use 32 B stride = 8192 B)
//   32768..98304: g_stdin (65536 B)
//   98304..102400: tmp string buffer (4096 B)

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

fn is_ws(c:int) -> int = (c == 32 || (c >= 9 && c <= 13)) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn to_lo(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn hex_v(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 65 && c <= 70) ? (c - 55) :
  ((c >= 97 && c <= 102) ? (c - 87) : (0 - 1)));
fn hex_ch(n:int) -> int = let d = n & 15 in d < 10 ? 48 + d : 87 + d;

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

effect(write)
fn p_dig(fd:int, v:int, div:int, s:int) -> int =
  let d = (v / div) % 10 in
  ((d != 0 || s != 0 || div == 1) ? sys_write_byte(fd, 48 + d) : 0);

effect(write)
fn write_u64(fd:int, v:int) -> int =
  v == 0 ? sys_write_byte(fd, 48) :
  let s0 = v >= 1000000000000000000 ? 1 : 0 in let w0 = p_dig(fd,v,1000000000000000000,0) in
  let s1 = (s0!=0 || v>=100000000000000000) ? 1 : 0 in let w1 = p_dig(fd,v,100000000000000000,s0) in
  let s2 = (s1!=0 || v>=10000000000000000) ? 1 : 0 in let w2 = p_dig(fd,v,10000000000000000,s1) in
  let s3 = (s2!=0 || v>=1000000000000000) ? 1 : 0 in let w3 = p_dig(fd,v,1000000000000000,s2) in
  let s4 = (s3!=0 || v>=100000000000000) ? 1 : 0 in let w4 = p_dig(fd,v,100000000000000,s3) in
  let s5 = (s4!=0 || v>=10000000000000) ? 1 : 0 in let w5 = p_dig(fd,v,10000000000000,s4) in
  let s6 = (s5!=0 || v>=1000000000000) ? 1 : 0 in let w6 = p_dig(fd,v,1000000000000,s5) in
  let s7 = (s6!=0 || v>=100000000000) ? 1 : 0 in let w7 = p_dig(fd,v,100000000000,s6) in
  let s8 = (s7!=0 || v>=10000000000) ? 1 : 0 in let w8 = p_dig(fd,v,10000000000,s7) in
  let s9 = (s8!=0 || v>=1000000000) ? 1 : 0 in let w9 = p_dig(fd,v,1000000000,s8) in
  let sa = (s9!=0 || v>=100000000) ? 1 : 0 in let wa = p_dig(fd,v,100000000,s9) in
  let sb = (sa!=0 || v>=10000000) ? 1 : 0 in let wb = p_dig(fd,v,10000000,sa) in
  let sc = (sb!=0 || v>=1000000) ? 1 : 0 in let wc = p_dig(fd,v,1000000,sb) in
  let sd = (sc!=0 || v>=100000) ? 1 : 0 in let wd = p_dig(fd,v,100000,sc) in
  let se = (sd!=0 || v>=10000) ? 1 : 0 in let we = p_dig(fd,v,10000,sd) in
  let sf = (se!=0 || v>=1000) ? 1 : 0 in let wf = p_dig(fd,v,1000,se) in
  let sg = (sf!=0 || v>=100) ? 1 : 0 in let wg = p_dig(fd,v,100,sf) in
  let sh = (sg!=0 || v>=10) ? 1 : 0 in let wh = p_dig(fd,v,10,sg) in
  let wi = p_dig(fd,v,1,sh) in
  w0+w1+w2+w3+w4+w5+w6+w7+w8+w9+wa+wb+wc+wd+we+wf+wg+wh+wi;

effect(write)
fn write_i64(fd:int, v:int) -> int =
  v < 0 ? sys_write_byte(fd, 45) + write_u64(fd, 0 - v) : write_u64(fd, v);

fn g_mask_word(bits:int, wi:int) -> int =
  let rem = bits - wi * 32 in
  rem <= 0 ? 0 : (rem >= 32 ? 4294967295 : (((4294967295 << (32 - rem))) & 4294967295));

// Copy argv[ai] to b[98304..] and return length
effect(mmap)
fn cp_arg_step(b:int, i:int) -> int =
  let done = rd64(b, 0) in
  let z = done != 0 ? 0 :
    let c = cli_argv_byte(rd64(b, 8), i) in
    c == 0 ? wr64(b, 0, 1) + wr64(b, 16, i) : buf_set_byte(b, 98304 + i, c) in
  z >= 0 ? b : b;
effect(mmap)
fn copy_arg(b:int, ai:int) -> int =
  let z = wr64(b, 0, 0) + wr64(b, 8, ai) + wr64(b, 16, 4096) in
  let b1 = z >= 0 ? iterate(cp_arg_step, 4096, b) : b in
  rd64(b1, 16);

// Strict u64 parser over argv[ai]; returns -1 on error, else value (safe up to i64 max for our CLI)
effect(mmap)
fn pu_step(b:int, i:int) -> int =
  let st = rd64(b, 24) in
  let z = st != 0 ? 0 :
    let c = cli_argv_byte(rd64(b, 8), i) in
    c == 0 ? (i == 0 ? wr64(b, 24, 2) : wr64(b, 24, 1)) :
    (is_dig(c) == 0 ? wr64(b, 24, 2) :
      let acc = rd64(b, 32) in
      let d = c - 48 in
      (acc > 922337203685477580 || (acc == 922337203685477580 && d > 7)) ? wr64(b, 24, 2) :
      wr64(b, 32, acc * 10 + d)) in
  z >= 0 ? b : b;
effect(mmap)
fn parse_u64_arg(b:int, ai:int) -> int =
  let z = wr64(b, 8, ai) + wr64(b, 24, 0) + wr64(b, 32, 0) in
  let b1 = z >= 0 ? iterate(pu_step, 64, b) : b in
  rd64(b1, 24) == 1 ? rd64(b1, 32) : (0 - 1);
effect(mmap)
fn parse_u32_arg(b:int, ai:int) -> int =
  let v = parse_u64_arg(b, ai) in
  (v < 0 || v > 4294967295) ? (0 - 1) : v;

// Parse u32 from buffer span b[base+start .. base+end]
effect(mmap)
fn pus_step(b:int, i:int) -> int =
  let err = rd64(b, 64) in
  let end = rd64(b, 72) in
  let pos = rd64(b, 80) + i in
  let z = (err != 0 || pos >= end) ? 0 :
    let c = buf_byte(b, rd64(b, 56) + pos) & 255 in
    let acc = rd64(b, 88) in
    (is_dig(c) == 0 || acc > 429496729) ? wr64(b, 64, 1) :
    let nv = acc * 10 + (c - 48) in
    nv > 4294967295 ? wr64(b, 64, 1) : wr64(b, 88, nv) in
  z >= 0 ? b : b;
effect(mmap)
fn parse_u32_buf(b:int, base:int, st:int, en:int) -> int =
  en <= st ? (0 - 1) :
  let z = wr64(b, 56, base) + wr64(b, 64, 0) + wr64(b, 72, en) + wr64(b, 80, st) + wr64(b, 88, 0) in
  let b1 = z >= 0 ? iterate(pus_step, 16, b) : b in
  rd64(b1, 64) == 0 ? rd64(b1, 88) : (0 - 1);

// ============================================================
// IPv4 / IPv6 / CIDR parser over buffer b[base + start .. base + end]
// Results stored in b[200]=ver, b[208]=bits, b[216]=w0, b[224]=w1, b[232]=w2, b[240]=w3
// ============================================================
effect(mmap)
fn gv4_step(b:int, i:int) -> int =
  let err = rd64(b, 104) in
  let len = rd64(b, 112) in
  let z = (err != 0 || i >= len) ? 0 :
    let c = buf_byte(b, rd64(b, 120) + i) & 255 in
    let oct = rd64(b, 128) in
    let val = rd64(b, 136) in
    let dig = rd64(b, 144) in
    let lz  = rd64(b, 152) in
    let acc = rd64(b, 160) in
    c == 46 ?
      ((dig == 0 || oct >= 3 || val > 255) ? wr64(b, 104, 1) :
        wr64(b, 160, ((acc << 8) | val) & 4294967295) +
        wr64(b, 128, oct + 1) + wr64(b, 136, 0) + wr64(b, 144, 0) + wr64(b, 152, 0)) :
    (is_dig(c) == 1 ?
      ((dig >= 3 || (dig > 0 && lz == 1)) ? wr64(b, 104, 1) :
        let d = c - 48 in
        let nv = val * 10 + d in
        nv > 255 ? wr64(b, 104, 1) :
        wr64(b, 136, nv) + wr64(b, 152, (dig == 0 && d == 0) ? 1 : lz) + wr64(b, 144, dig + 1)) :
      wr64(b, 104, 1)) in
  z >= 0 ? b : b;
effect(mmap)
fn g_parse_v4(b:int, base:int, st:int, en:int) -> int =
  let len = en - st in
  (len < 7 || len > 15) ? (0 - 1) :
  let z = wr64(b, 104, 0) + wr64(b, 112, len) + wr64(b, 120, base + st) +
          wr64(b, 128, 0) + wr64(b, 136, 0) + wr64(b, 144, 0) + wr64(b, 152, 0) + wr64(b, 160, 0) in
  let b1 = z >= 0 ? iterate(gv4_step, 16, b) : b in
  (rd64(b1, 104) != 0 || rd64(b1, 128) != 3 || rd64(b1, 144) == 0 || rd64(b1, 136) > 255) ? (0 - 1) :
  (((rd64(b1, 160) << 8) | rd64(b1, 136)) & 4294967295);

// IPv6 hex groups parser over b[base+st .. base+hex_end]; head at 2048, tail at 2112, g at 2176
effect(mmap)
fn gv6_step(b:int, i:int) -> int =
  let err = rd64(b, 300) in
  let hen = rd64(b, 308) in
  let pos = rd64(b, 316) + i in
  let z = (err != 0 || pos >= hen) ? 0 :
    let c = buf_byte(b, rd64(b, 324) + pos) & 255 in
    let hc = rd64(b, 332) in let tc = rd64(b, 340) in
    let comp = rd64(b, 348) in let val = rd64(b, 356) in
    let dig = rd64(b, 364) in let pc = rd64(b, 372) in
    c == 58 ?
      (i == 0 ? wr64(b, 372, 1) :
      (pc != 0 ?
        (comp != 0 ? wr64(b, 300, 1) : wr64(b, 348, 1) + wr64(b, 372, 0)) :
      (dig == 0 ? wr64(b, 300, 1) :
        let push = comp == 0 ?
          (hc >= 8 ? wr64(b, 300, 1) : wr64(b, 2048 + hc * 8, val) + wr64(b, 332, hc + 1)) :
          (tc >= 8 ? wr64(b, 300, 1) : wr64(b, 2112 + tc * 8, val) + wr64(b, 340, tc + 1)) in
        push + wr64(b, 356, 0) + wr64(b, 364, 0) + wr64(b, 372, 1)))) :
    (let hv = hex_v(c) in
     ((hv < 0 || dig >= 4) ? wr64(b, 300, 1) :
     ((i == 1 && pc != 0 && comp == 0) ? wr64(b, 300, 1) :
       wr64(b, 356, ((val << 4) | hv) & 65535) + wr64(b, 364, dig + 1) + wr64(b, 372, 0)))) in
  z >= 0 ? b : b;

effect(mmap)
fn gv6_fill(b:int, i:int) -> int =
  let hc = rd64(b, 332) in let tc = rd64(b, 340) in
  let v = i < hc ? rd64(b, 2048 + i * 8) :
          (i >= 8 - tc ? rd64(b, 2112 + (i - (8 - tc)) * 8) : 0) in
  let z = wr64(b, 2176 + i * 8, v) in z >= 0 ? b : b;

effect(mmap)
fn g_parse_v6_groups(b:int, base:int, st:int, hen:int, has_v4:int, v4_hi:int, v4_lo:int) -> int =
  let z0 = wr64(b, 300, 0) + wr64(b, 308, hen) + wr64(b, 316, st) + wr64(b, 324, base) +
           wr64(b, 332, 0) + wr64(b, 340, 0) + wr64(b, 348, 0) +
           wr64(b, 356, 0) + wr64(b, 364, 0) + wr64(b, 372, 0) in
  let b1 = z0 >= 0 ? iterate(gv6_step, 46, b) : b in
  rd64(b1, 300) != 0 ? 0 :
  let ok_fin = has_v4 == 1 ?
    (let comp = rd64(b1, 348) in let hc = rd64(b1, 332) in let tc = rd64(b1, 340) in
     comp == 0 ?
       (hc + 2 > 8 ? 0 : (let z = wr64(b1, 2048+hc*8, v4_hi)+wr64(b1, 2048+(hc+1)*8, v4_lo)+wr64(b1, 332, hc+2) in z>=0 ? 1 : 0)) :
       (tc + 2 > 8 ? 0 : (let z = wr64(b1, 2112+tc*8, v4_hi)+wr64(b1, 2112+(tc+1)*8, v4_lo)+wr64(b1, 340, tc+2) in z>=0 ? 1 : 0))) :
    (rd64(b1, 372) != 0 ? 0 :
     (let dig = rd64(b1, 364) in let comp = rd64(b1, 348) in let val = rd64(b1, 356) in
      let hc = rd64(b1, 332) in let tc = rd64(b1, 340) in
      dig > 0 ?
        (comp == 0 ?
          (hc >= 8 ? 0 : (let z = wr64(b1, 2048+hc*8, val)+wr64(b1, 332, hc+1) in z>=0 ? 1 : 0)) :
          (tc >= 8 ? 0 : (let z = wr64(b1, 2112+tc*8, val)+wr64(b1, 340, tc+1) in z>=0 ? 1 : 0))) :
        (comp == 0 ? 0 : 1))) in
  ok_fin == 0 ? 0 :
  let tot = rd64(b1, 332) + rd64(b1, 340) in
  let comp = rd64(b1, 348) in
  ((comp == 0 && tot != 8) || (comp != 0 && tot >= 8)) ? 0 :
  let b2 = iterate(gv6_fill, 8, b1) in
  let z = wr64(b2, 216, (rd64(b2,2176)<<16)|rd64(b2,2184)) +
          wr64(b2, 224, (rd64(b2,2192)<<16)|rd64(b2,2200)) +
          wr64(b2, 232, (rd64(b2,2208)<<16)|rd64(b2,2216)) +
          wr64(b2, 240, (rd64(b2,2224)<<16)|rd64(b2,2232)) in
  z >= 0 ? 1 : 1;

effect(mmap)
fn gv6_dot_step(b:int, i:int) -> int =
  let en = rd64(b, 408) in
  let pos = rd64(b, 400) + i in
  let z = pos >= en ? 0 :
    let c = buf_byte(b, rd64(b, 392) + pos) & 255 in
    c == 46 ? wr64(b, 416, 1) :
    ((c == 58 && rd64(b, 416) == 0) ? wr64(b, 424, pos) : 0) in
  z >= 0 ? b : b;

effect(mmap)
fn g_parse_v6(b:int, base:int, st:int, en:int) -> int =
  let len = en - st in
  (len < 2 || len > 45) ? 0 :
  let z = wr64(b, 392, base) + wr64(b, 400, st) + wr64(b, 408, en) + wr64(b, 416, 0) + wr64(b, 424, 0 - 1) in
  let b1 = z >= 0 ? iterate(gv6_dot_step, 46, b) : b in
  rd64(b1, 416) == 1 ?
    (let lc = rd64(b1, 424) in
     lc < st ? 0 :
     let v4 = g_parse_v4(b1, base, lc + 1, en) in
     v4 < 0 ? 0 : g_parse_v6_groups(b1, base, st, lc + 1, 1, (v4 >> 16) & 65535, v4 & 65535)) :
    (len > 39 ? 0 : g_parse_v6_groups(b1, base, st, en, 0, 0, 0));

effect(mmap)
fn gip_pct_step(b:int, i:int) -> int =
  let done = rd64(b, 440) in
  let en = rd64(b, 448) in
  let pos = rd64(b, 456) + i in
  let z = (done != 0 || pos >= en) ? 0 :
    ((buf_byte(b, rd64(b, 464) + pos) & 255) == 37 ? wr64(b, 440, 1) + wr64(b, 448, pos) : 0) in
  z >= 0 ? b : b;
effect(mmap)
fn gip_tl_step(b:int, i:int) -> int =
  let done = rd64(b, 440) in let st = rd64(b, 456) in let en = rd64(b, 448) in
  let z = (done != 0 || st >= en) ? 0 :
    (is_ws(buf_byte(b, rd64(b, 464) + st) & 255) == 1 ? wr64(b, 456, st + 1) : wr64(b, 440, 1)) in
  z >= 0 ? b : b;
effect(mmap)
fn gip_tr_step(b:int, i:int) -> int =
  let done = rd64(b, 440) in let st = rd64(b, 456) in let en = rd64(b, 448) in
  let z = (done != 0 || en <= st) ? 0 :
    (is_ws(buf_byte(b, rd64(b, 464) + en - 1) & 255) == 1 ? wr64(b, 448, en - 1) : wr64(b, 440, 1)) in
  z >= 0 ? b : b;

effect(mmap)
fn g_parse_ip(b:int, base:int, len:int) -> int =
  let z0 = wr64(b, 200, 0)+wr64(b, 216, 0)+wr64(b, 224, 0)+wr64(b, 232, 0)+wr64(b, 240, 0)+
           wr64(b, 440, 0)+wr64(b, 448, len)+wr64(b, 456, 0)+wr64(b, 464, base) in
  let b1 = z0 >= 0 ? iterate(gip_tl_step, 64, b) : b in
  let z1 = wr64(b1, 440, 0) in
  let b2 = z1 >= 0 ? iterate(gip_tr_step, 64, b1) : b1 in
  rd64(b2, 456) >= rd64(b2, 448) ? 0 :
  let z2 = wr64(b2, 440, 0) in
  let b3 = z2 >= 0 ? iterate(gip_pct_step, 128, b2) : b2 in
  let st = rd64(b3, 456) in let en = rd64(b3, 448) in
  st >= en ? 0 :
  let is_v4m = (en - st >= 7 &&
    (buf_byte(b3, base+st)&255)==58 && (buf_byte(b3, base+st+1)&255)==58 &&
    to_lo(buf_byte(b3, base+st+2)&255)==102 && to_lo(buf_byte(b3, base+st+3)&255)==102 &&
    to_lo(buf_byte(b3, base+st+4)&255)==102 && to_lo(buf_byte(b3, base+st+5)&255)==102 &&
    (buf_byte(b3, base+st+6)&255)==58) ? 1 : 0 in
  let m4 = is_v4m == 1 ? g_parse_v4(b3, base, st + 7, en) : (0 - 1) in
  m4 >= 0 ? (let z = wr64(b3, 200, 4) + wr64(b3, 216, m4) in z >= 0 ? 1 : 1) :
  let v4 = g_parse_v4(b3, base, st, en) in
  v4 >= 0 ? (let z = wr64(b3, 200, 4) + wr64(b3, 216, v4) in z >= 0 ? 1 : 1) :
  (g_parse_v6(b3, base, st, en) == 1 ? (let z = wr64(b3, 200, 6) in z >= 0 ? 1 : 1) : 0);

effect(mmap)
fn gc_sl_step(b:int, i:int) -> int =
  let sl = rd64(b, 504) in let len = rd64(b, 512) in
  let z = (sl >= 0 || i >= len) ? 0 :
    ((buf_byte(b, rd64(b, 520) + i) & 255) == 47 ? wr64(b, 504, i) : 0) in
  z >= 0 ? b : b;
effect(mmap)
fn gc_bl_step(b:int, i:int) -> int =
  let d = rd64(b, 528) in let s = rd64(b, 536) in let e = rd64(b, 544) in
  let z = (d != 0 || s >= e) ? 0 :
    (is_ws(buf_byte(b, rd64(b, 520) + s) & 255) == 1 ? wr64(b, 536, s + 1) : wr64(b, 528, 1)) in
  z >= 0 ? b : b;
effect(mmap)
fn gc_br_step(b:int, i:int) -> int =
  let d = rd64(b, 528) in let s = rd64(b, 536) in let e = rd64(b, 544) in
  let z = (d != 0 || e <= s) ? 0 :
    (is_ws(buf_byte(b, rd64(b, 520) + e - 1) & 255) == 1 ? wr64(b, 544, e - 1) : wr64(b, 528, 1)) in
  z >= 0 ? b : b;
effect(mmap)
fn gc_bp_step(b:int, i:int) -> int =
  let err = rd64(b, 552) in let p = rd64(b, 536) + i in let e = rd64(b, 544) in
  let z = (err != 0 || p >= e) ? 0 :
    let c = buf_byte(b, rd64(b, 520) + p) & 255 in
    let val = rd64(b, 560) in
    (is_dig(c) == 0 || val > 128) ? wr64(b, 552, 1) : wr64(b, 560, val * 10 + (c - 48)) in
  z >= 0 ? b : b;

effect(mmap)
fn g_parse_cidr(b:int, base:int, len:int) -> int =
  len == 0 ? 0 :
  let z0 = wr64(b, 504, 0 - 1) + wr64(b, 512, len) + wr64(b, 520, base) in
  let b1 = z0 >= 0 ? iterate(gc_sl_step, 128, b) : b in
  let sl = rd64(b1, 504) in
  let alen = sl >= 0 ? sl : len in
  g_parse_ip(b1, base, alen) == 0 ? 0 :
  let ver = rd64(b1, 200) in
  let tot = ver == 4 ? 32 : 128 in
  let bits = sl < 0 ? tot :
    (let z1 = wr64(b1, 528, 0) + wr64(b1, 536, sl + 1) + wr64(b1, 544, len) + wr64(b1, 552, 0) + wr64(b1, 560, 0) in
     let b2 = z1 >= 0 ? iterate(gc_bl_step, 32, b1) : b1 in
     let z2 = wr64(b2, 528, 0) in
     let b3 = z2 >= 0 ? iterate(gc_br_step, 32, b2) : b2 in
     rd64(b3, 536) >= rd64(b3, 544) ? 0 :
     (let b4 = iterate(gc_bp_step, 16, b3) in
      (rd64(b4, 552) != 0 || rd64(b4, 560) > tot) ? (0 - 1) : rd64(b4, 560))) in
  bits < 0 ? 0 :
  let z3 = wr64(b1, 208, bits) +
           wr64(b1, 216, rd64(b1, 216) & g_mask_word(bits, 0)) +
           wr64(b1, 224, ver == 6 ? (rd64(b1, 224) & g_mask_word(bits, 1)) : 0) +
           wr64(b1, 232, ver == 6 ? (rd64(b1, 232) & g_mask_word(bits, 2)) : 0) +
           wr64(b1, 240, ver == 6 ? (rd64(b1, 240) & g_mask_word(bits, 3)) : 0) in
  z3 >= 0 ? 1 : 1;

// ============================================================
// Commands
// ============================================================
effect(mmap, write, exit_group)
fn cmd_geo_parse_ip(b:int, argc:int) -> int =
  argc != 3 ? sys_exit(2) :
  let n = copy_arg(b, 2) in
  let ok = g_parse_ip(b, 98304, n) in
  let w = ok == 1 ? (write_u64(1, 1) + sys_write_byte(1, 32) +
          write_u64(1, rd64(b, 200)) + sys_write_byte(1, 32) +
          write_u64(1, rd64(b, 216)) + sys_write_byte(1, 32) +
          write_u64(1, rd64(b, 224)) + sys_write_byte(1, 32) +
          write_u64(1, rd64(b, 232)) + sys_write_byte(1, 32) +
          write_u64(1, rd64(b, 240)) + sys_write_byte(1, 10)) :
          (sys_write_byte(1, 48) + sys_write_byte(1, 32) +
          sys_write_byte(1, 48) + sys_write_byte(1, 32) +
          sys_write_byte(1, 48) + sys_write_byte(1, 32) +
          sys_write_byte(1, 48) + sys_write_byte(1, 32) +
          sys_write_byte(1, 48) + sys_write_byte(1, 32) +
          sys_write_byte(1, 48) + sys_write_byte(1, 10)) in
  sys_exit(w < (0 - 1000000) ? 99 : 0);

effect(mmap, write, exit_group)
fn cmd_geo_parse_cidr(b:int, argc:int) -> int =
  argc != 3 ? sys_exit(2) :
  let n = copy_arg(b, 2) in
  let ok = g_parse_cidr(b, 98304, n) in
  let w = ok == 1 ? (write_u64(1, 1) + sys_write_byte(1, 32) +
          write_u64(1, rd64(b, 200)) + sys_write_byte(1, 32) +
          write_u64(1, rd64(b, 208)) + sys_write_byte(1, 32) +
          write_u64(1, rd64(b, 216)) + sys_write_byte(1, 32) +
          write_u64(1, rd64(b, 224)) + sys_write_byte(1, 32) +
          write_u64(1, rd64(b, 232)) + sys_write_byte(1, 32) +
          write_u64(1, rd64(b, 240)) + sys_write_byte(1, 10)) :
          (sys_write_byte(1, 48) + sys_write_byte(1, 32) +
          sys_write_byte(1, 48) + sys_write_byte(1, 32) +
          sys_write_byte(1, 48) + sys_write_byte(1, 32) +
          sys_write_byte(1, 48) + sys_write_byte(1, 32) +
          sys_write_byte(1, 48) + sys_write_byte(1, 32) +
          sys_write_byte(1, 48) + sys_write_byte(1, 32) +
          sys_write_byte(1, 48) + sys_write_byte(1, 10)) in
  sys_exit(w < (0 - 1000000) ? 99 : 0);

// stdin reader for geo-lookup-batch (max 65536 B into b[32768..])
effect(mmap, read)
fn rin_step(b:int, i:int) -> int =
  let st = rd64(b, 600) in
  let tot = rd64(b, 608) in
  let z = st != 0 ? 0 :
    (tot >= 65536 ?
      (let r = sys_read(0, b + 616, 1) in r > 0 ? wr64(b, 600, 2) : wr64(b, 600, 1)) :
      (let n = sys_read(0, b + 32768 + tot, 65536 - tot) in
       n < 0 ? wr64(b, 600, 2) : (n == 0 ? wr64(b, 600, 1) : wr64(b, 608, tot + n)))) in
  z >= 0 ? b : b;

effect(mmap)
fn nl_step(b:int, i:int) -> int =
  let d = rd64(b, 640) in let p = rd64(b, 648) in let tot = rd64(b, 608) in
  let z = (d != 0 || p >= tot) ? 0 :
    let c = buf_byte(b, 32768 + p) & 255 in
    (c == 10 ? wr64(b, 640, 1) + wr64(b, 656, p) + wr64(b, 648, p + 1) :
               wr64(b, 648, p + 1)) in
  z >= 0 ? b : b;
effect(mmap)
fn next_line(b:int) -> int =
  let p = rd64(b, 648) in let tot = rd64(b, 608) in
  p >= tot ? 0 :
  let z0 = wr64(b, 664, p) + wr64(b, 640, 0) + wr64(b, 656, tot) in
  let b1 = z0 >= 0 ? iterate(nl_step, 1024, b) : b in
  let ls = rd64(b1, 664) in
  let le0 = rd64(b1, 656) in
  let le = (le0 > ls && (buf_byte(b1, 32768 + le0 - 1) & 255) == 13) ? (le0 - 1) : le0 in
  let z1 = wr64(b1, 672, le) in
  z1 >= 0 ? 1 : 1;

effect(mmap)
fn sp_step(b:int, i:int) -> int =
  let d = rd64(b, 680) in let sp = rd64(b, 688) in let le = rd64(b, 672) in
  let z = (d != 0 || sp >= le) ? 0 :
    ((buf_byte(b, 32768 + sp) & 255) == 32 ? wr64(b, 680, 1) : wr64(b, 688, sp + 1)) in
  z >= 0 ? b : b;

effect(mmap)
fn geo_load_row(b:int, i:int) -> int =
  let err = rd64(b, 700) in let tcnt = rd64(b, 708) in
  let z = (err != 0 || i >= tcnt) ? 0 :
    (next_line(b) == 0 ? wr64(b, 700, 1) :
     let ls = rd64(b, 664) in let le = rd64(b, 672) in
     let z0 = wr64(b, 680, 0) + wr64(b, 688, ls) in
     let b1 = z0 >= 0 ? iterate(sp_step, 64, b) : b in
     let sp = rd64(b1, 688) in
     sp >= le ? wr64(b1, 700, 1) :
     let rid = parse_u32_buf(b1, 32768, ls, sp) in
     rid < 0 ? wr64(b1, 700, 1) :
     (g_parse_cidr(b1, 32768 + sp + 1, le - (sp + 1)) == 0 ? wr64(b1, 700, 1) :
      let off = 17408 + i * 32 in
      wr32(b1, off, rid) + wr32(b1, off+4, rd64(b1,200)) + wr32(b1, off+8, rd64(b1,208)) +
      wr32(b1, off+12, rd64(b1,216)) + wr32(b1, off+16, rd64(b1,224)) +
      wr32(b1, off+20, rd64(b1,232)) + wr32(b1, off+24, rd64(b1,240)))) in
  z >= 0 ? b : b;

effect(mmap)
fn geo_match_step(b:int, i:int) -> int =
  let found = rd64(b, 728) in let tcnt = rd64(b, 708) in
  let z = (found != 0 || i >= tcnt) ? 0 :
    let off = 17408 + i * 32 in
    let ver = rd64(b, 200) in
    let rver = rd32(b, off + 4) in
    rver != ver ? 0 :
    let bits = rd32(b, off + 8) in
    let w0 = rd64(b, 216) in
    ((w0 & g_mask_word(bits, 0)) != rd32(b, off + 12)) ? 0 :
    (ver == 4 ? wr64(b, 728, 1) + wr64(b, 736, rd32(b, off)) :
     (((rd64(b,224) & g_mask_word(bits,1)) == rd32(b,off+16) &&
       (rd64(b,232) & g_mask_word(bits,2)) == rd32(b,off+20) &&
       (rd64(b,240) & g_mask_word(bits,3)) == rd32(b,off+24)) ?
      wr64(b, 728, 1) + wr64(b, 736, rd32(b, off)) : 0)) in
  z >= 0 ? b : b;

effect(mmap, write)
fn geo_query_step(b:int, q:int) -> int =
  let err = rd64(b, 700) in let qcnt = rd64(b, 716) in
  let z = (err != 0 || q >= qcnt) ? 0 :
    (next_line(b) == 0 ? wr64(b, 700, 1) :
     let ls = rd64(b, 664) in let le = rd64(b, 672) in
     let ok = g_parse_ip(b, 32768 + ls, le - ls) in
     let rid = ok == 0 ? 0 :
       (let z0 = wr64(b, 728, 0) + wr64(b, 736, 0) in
        let b1 = z0 >= 0 ? iterate(geo_match_step, 256, b) : b in
        rd64(b1, 736)) in
     write_u64(1, rid) + sys_write_byte(1, 10)) in
  z >= 0 ? b : b;

effect(mmap, read, write, exit_group)
fn cmd_geo_lookup_batch(b:int, argc:int) -> int =
  argc != 2 ? sys_exit(2) :
  let z0 = wr64(b, 600, 0) + wr64(b, 608, 0) + wr64(b, 648, 0) + wr64(b, 700, 0) in
  let b1 = z0 >= 0 ? iterate(rin_step, 200, b) : b in
  rd64(b1, 600) == 2 ? sys_exit(2) :
  next_line(b1) == 0 ? sys_exit(2) :
  let tcnt = parse_u32_buf(b1, 32768, rd64(b1, 664), rd64(b1, 672)) in
  (tcnt < 0 || tcnt > 256) ? sys_exit(2) :
  let z1 = wr64(b1, 708, tcnt) in
  let b2 = z1 >= 0 ? iterate(geo_load_row, 256, b1) : b1 in
  rd64(b2, 700) != 0 ? sys_exit(2) :
  next_line(b2) == 0 ? sys_exit(2) :
  let qcnt = parse_u32_buf(b2, 32768, rd64(b2, 664), rd64(b2, 672)) in
  qcnt < 0 ? sys_exit(2) :
  let z2 = wr64(b2, 716, qcnt) in
  let b3 = z2 >= 0 ? iterate(geo_query_step, 1024, b2) : b2 in
  sys_exit(rd64(b3, 700) != 0 ? 2 : 0);

// utxo-select
fn utxo_fee(ins:int, outs:int, fr:int, iv:int, ov:int, hv:int) -> int =
  (ins>=1 && ins<=100000 && outs>=1 && outs<=100000 && fr>=1 && fr<=100000000 &&
   iv>=1 && iv<=10000 && ov>=1 && ov<=10000 && hv>=1 && hv<=10000) ?
  (fr * (hv + ins * iv + outs * ov)) : (0 - 1);

effect(mmap)
fn utxo_step(b:int, i:int) -> int =
  let done = rd64(b, 800) in let cnt = rd64(b, 808) in
  let z = (done != 0 || i >= cnt) ? 0 :
    let v_raw = parse_u64_arg(b, 8 + i) in
    v_raw < 0 ? wr64(b, 800, 2) :
    let v = v_raw <= 9007199254740991 ? v_raw : 0 in
    let acc = rd64(b, 816) in
    let ntot = (acc <= 4503599627370495 && v <= 4503599627370495) ? (acc + v) : 9007199254740991 in
    let c = i + 1 in
    let amt = rd64(b, 824) in let fr = rd64(b, 832) in let dust = rd64(b, 840) in
    let iv = rd64(b, 848) in let ov = rd64(b, 856) in let hv = rd64(b, 864) in
    let fwc = utxo_fee(c, 2, fr, iv, ov, hv) in
    let chg = (fwc >= 0 && fwc <= 9007199254740991) ? (ntot - amt - fwc) : (0 - 1) in
    let fnc = utxo_fee(c, 1, fr, iv, ov, hv) in
    let rem = (fnc >= 0 && fnc <= 9007199254740991) ? (ntot - amt - fnc) : (0 - 1) in
    ((fwc >= 0 && fwc <= 9007199254740991 && chg >= dust) ?
      (let r = (0 - (c * 4 + 1)) in wr64(b, 800, 1) + wr64(b, 872, (r < 0 && r >= (0 - 1000000)) ? (0 - r) : 0)) :
    ((fnc >= 0 && fnc <= 9007199254740991 && rem >= 0 && rem < dust) ?
      (let r = (0 - (c * 4 + 2)) in wr64(b, 800, 1) + wr64(b, 872, (r < 0 && r >= (0 - 1000000)) ? (0 - r) : 0)) :
      wr64(b, 816, ntot))) in
  z >= 0 ? b : b;

effect(mmap, write, exit_group)
fn cmd_utxo_select(b:int, argc:int) -> int =
  argc < 8 ? sys_exit(2) :
  let amt = parse_u64_arg(b, 2) in let fr = parse_u64_arg(b, 3) in
  let dust = parse_u64_arg(b, 4) in let iv = parse_u64_arg(b, 5) in
  let ov = parse_u64_arg(b, 6) in let hv = parse_u64_arg(b, 7) in
  let cnt = argc - 8 in
  ((amt<0 || fr<0 || dust<0 || iv<0 || ov<0 || hv<0 || cnt>1024) ? sys_exit(2) :
   ((amt<1 || amt>9007199254740991 || dust>9007199254740991 ||
     fr<1 || fr>100000000 || iv<1 || iv>10000 || ov<1 || ov>10000 || hv<1 || hv>10000) ?
    (let w = write_i64(1, 0 - 1) + sys_write_byte(1, 10) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let z = wr64(b,800,0)+wr64(b,808,cnt)+wr64(b,816,0)+wr64(b,824,amt)+wr64(b,832,fr)+
             wr64(b,840,dust)+wr64(b,848,iv)+wr64(b,856,ov)+wr64(b,864,hv)+wr64(b,872,0) in
     let b1 = z >= 0 ? iterate(utxo_step, 1024, b) : b in
     rd64(b1, 800) == 2 ? sys_exit(2) :
     let w = write_i64(1, rd64(b1, 872)) + sys_write_byte(1, 10) in
     sys_exit(w < (0 - 1000000) ? 99 : 0))));

// sticker-mask-stats / sticker-apply-mask
fn div510_u8(x:int) -> int =
  let b7 = x >= 65280 ? 128 : 0 in let r7 = x - b7 * 510 in
  let b6 = r7 >= 32640 ? 64 : 0 in let r6 = r7 - b6 * 510 in
  let b5 = r6 >= 16320 ? 32 : 0 in let r5 = r6 - b5 * 510 in
  let b4 = r5 >= 8160 ? 16 : 0 in let r4 = r5 - b4 * 510 in
  let b3 = r4 >= 4080 ? 8 : 0 in let r3 = r4 - b3 * 510 in
  let b2 = r3 >= 2040 ? 4 : 0 in let r2 = r3 - b2 * 510 in
  let b1 = r2 >= 1020 ? 2 : 0 in let r1 = r2 - b1 * 510 in
  let b0 = r1 >= 510 ? 1 : 0 in
  b7+b6+b5+b4+b3+b2+b1+b0;
fn alpha_blend(a:int, m:int) -> int = div510_u8(a * m * 2 + 255);

effect(mmap)
fn phex_step(b:int, i:int) -> int =
  let d = rd64(b, 900) in let err = rd64(b, 908) in
  let z = (d != 0 || err != 0) ? 0 :
    let ai = rd64(b, 916) in let dst = rd64(b, 924) in let cap = rd64(b, 932) in
    let c0 = cli_argv_byte(ai, i * 2) in
    c0 == 0 ? wr64(b, 900, 1) + wr64(b, 940, i) :
    (let c1 = cli_argv_byte(ai, i * 2 + 1) in
     (c1 == 0 || i >= cap) ? wr64(b, 908, 1) :
     (let h = hex_v(c0) in let l = hex_v(c1) in
      (h < 0 || l < 0) ? wr64(b, 908, 1) : buf_set_byte(b, dst + i, (h << 4) | l))) in
  z >= 0 ? b : b;
effect(mmap)
fn parse_hex_arg(b:int, ai:int, dst:int, cap:int) -> int =
  let z = wr64(b,900,0)+wr64(b,908,0)+wr64(b,916,ai)+wr64(b,924,dst)+wr64(b,932,cap)+wr64(b,940,0) in
  let b1 = z >= 0 ? iterate(phex_step, 4097, b) : b in
  (rd64(b1, 908) != 0 || rd64(b1, 900) == 0) ? (0 - 1) : rd64(b1, 940);

effect(mmap)
fn st_stat_step(b:int, i:int) -> int =
  let mlen = rd64(b, 956) in
  let z = i >= mlen ? 0 :
    let a = buf_byte(b, 4096 + i * 4 + 3) & 255 in
    let m = buf_byte(b, 8192 + i) & 255 in
    let nxt = alpha_blend(a, m) in
    let acc = rd64(b, 964) in
    let dv = a > 0 ? 1073741824 : 0 in
    let dc = (a - nxt) > 32 ? 1 : 0 in
    ((acc >= 0 && acc <= 18014398509481984) ? wr64(b, 964, acc + dv + dc) : 0) in
  z >= 0 ? b : b;

effect(mmap)
fn st_apply_step(b:int, i:int) -> int =
  let mlen = rd64(b, 956) in
  let z = i >= mlen ? 0 :
    let a = buf_byte(b, 4096 + i * 4 + 3) & 255 in
    let m = buf_byte(b, 8192 + i) & 255 in
    buf_set_byte(b, 4096 + i * 4 + 3, alpha_blend(a, m)) in
  z >= 0 ? b : b;

effect(mmap, write)
fn whex_step(b:int, i:int) -> int =
  let rlen = rd64(b, 948) in
  let z = i >= rlen ? 0 :
    let v = buf_byte(b, 4096 + i) & 255 in
    sys_write_byte(1, hex_ch(v >> 4)) + sys_write_byte(1, hex_ch(v)) in
  z >= 0 ? b : b;

effect(mmap, write, exit_group)
fn cmd_sticker(b:int, argc:int, is_stats:int) -> int =
  argc != 4 ? sys_exit(2) :
  let rlen = parse_hex_arg(b, 2, 4096, 4096) in
  let mlen = parse_hex_arg(b, 3, 8192, 1024) in
  (rlen < 0 || mlen < 0) ? sys_exit(2) :
  is_stats == 1 ?
    ((mlen == 0 || rlen != mlen * 4) ?
      (let w = write_i64(1, 0 - 1) + sys_write_byte(1, 10) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (let z = wr64(b, 956, mlen) + wr64(b, 964, 0) in
       let b1 = z >= 0 ? iterate(st_stat_step, 1024, b) : b in
       let w = write_i64(1, rd64(b1, 964)) + sys_write_byte(1, 10) in
       sys_exit(w < (0 - 1000000) ? 99 : 0))) :
    (let z = wr64(b, 948, rlen) + wr64(b, 956, mlen) in
     let b1 = (z >= 0 && mlen > 0 && rlen == mlen * 4) ? iterate(st_apply_step, 1024, b) : b in
     let b2 = iterate(whex_step, 4096, b1) in
     let w = sys_write_byte(1, 10) in
     sys_exit((w + (b2 >= 0 ? 0 : 0)) < (0 - 1000000) ? 99 : 0));

// guard-rpc (opcodes 1..8)
fn rpc_v4_forb(b0:int, b1:int, b2:int) -> int =
  (b0==0 || b0==10 || (b0==100 && b1>=64 && b1<=127) || b0==127 ||
   (b0==169 && b1==254) || (b0==172 && b1>=16 && b1<=31) ||
   (b0==192 && b1==0 && b2==0) || (b0==192 && b1==0 && b2==2) ||
   (b0==192 && b1==168) || (b0==198 && (b1==18 || b1==19)) ||
   (b0==198 && b1==51 && b2==100) || (b0==203 && b1==0 && b2==113) || b0>=224) ? 1 : 0;

effect(mmap, write, exit_group)
fn cmd_guard_rpc(b:int, argc:int) -> int =
  argc != 8 ? sys_exit(2) :
  let op = parse_u32_arg(b, 2) in let a0 = parse_u32_arg(b, 3) in
  let a1 = parse_u32_arg(b, 4) in let a2 = parse_u32_arg(b, 5) in
  let a3 = parse_u32_arg(b, 6) in let a4 = parse_u32_arg(b, 7) in
  (op<0 || a0<0 || a1<0 || a2<0 || a3<0 || a4<0) ? sys_exit(2) :
  let o0 = (op==5 && a3>10000) || (op<1 || op>8) ? 1 : 0 in
  let o1 =
    op==1 ? rpc_v4_forb(a0,a1,a2) :
    (op==2 ? ((a0==3 || a1==0) ? a1 : (a1 - (a1 * (a0==1 ? 2500 : 2000)) / (a0==1 ? 15000 : 10000))) :
    (op==3 ? ((a4==0 && a3>=1 && a0>=a1 && a2>=7) ? 1 : 0) :
    (op==4 ? ((a3>0 && a1>=a0 && a2<=a1 && ((a3*a1)>>32)==0 && (a4==0 || (a3*a1)<=a4)) ? 1 : 0) :
    (op==5 ? ((a3<=10000 && a0==1 && a1==1) ? 1 : 0) :
    (op==6 ? (let aok = (a1>0 && a2>0 && a1<=65535 && a2<=65535 && 20*a1>=a2 && a1<=20*a2) ? 1 : 0 in
              ((a0==1 && aok==1 && a3>=1000 && a3<=180000 && a4>0 && a4<=104857600) ||
               (a0==2 && aok==1 && a3<=60000 && a4>0 && a4<=52428800)) ? 1 : 0) :
    (op==7 ? (((a0==1 || a0==2) && a1!=0) ? 1 : 0) :
    (op==8 ? ((a2==1 && a0>=6 && a0<=64 && a1>=60 && a1<=2592000) ? 1 : 0) : 0))))))) in
  let o2 =
    op==2 ? ((a0==3 || a1==0) ? 0 : ((a1 * (a0==1 ? 2500 : 2000)) / (a0==1 ? 15000 : 10000))) :
    (op==3 ? ((a4==0 && a3>=1 && a0>=a1 && a2>=7) ? (a2>=90 ? 3 : (a2>=30 ? 2 : 1)) : 0) :
    (op==4 ? ((a3>0 && a1>=a0 && a2<=a1) ? ((a0+a2)<a1 ? (a0+a2) : a1) : 0) :
    (op==5 ? ((a3>10000 || (a0==1 && a1==1) || a3==0 || a2==0) ? 0 : ((a2 * a3) / 10000)) :
    (op==6 ? ((a1>0 && a2>0 && a1<=65535 && a2<=65535 && 20*a1>=a2 && a1<=20*a2) ? 1 : 0) :
    (op==7 ? ((a0==2 && a3==0 && a2!=0) ? 1 : 0) : 0))))) in
  let o3 =
    op==3 ? (a4!=0 ? 1 : (a3<1 ? 2 : (a0<a1 ? 3 : (a2<7 ? 4 : 0)))) :
    (op==4 ? ((a3>0 && a1>=a0 && a2<=a1 && ((a3*a1)>>32)==0) ? (a3*a1) : 0) :
    (op==5 ? (a3>10000 ? 0 : ((a0==1 && a1==1) ? a2 : ((a3==0 || a2==0) ? a2 : (a2 - (a2*a3)/10000)))) :
    (op==7 ? ((a0!=1 && a0!=2) ? 1 : 0) : 0))) in
  let w = write_u64(1,o0)+sys_write_byte(1,32)+write_u64(1,o1)+sys_write_byte(1,32)+
          write_u64(1,o2)+sys_write_byte(1,32)+write_u64(1,o3)+sys_write_byte(1,32)+
          sys_write_byte(1,48)+sys_write_byte(1,10) in
  sys_exit(w < (0 - 1000000) ? 99 : 0);

effect(mmap, read, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(2) :
  let b = sys_mmap_rw(131072) in
  (eq_u56(1,0,32195281771521383,7)==1 && eq_u56(1,7,482800919923,6)==1) ? cmd_geo_parse_ip(b, argc) :
  (eq_u56(1,0,32195281771521383,7)==1 && eq_u56(1,7,32198551143277939,7)==1 && cli_argv_byte(1,14)==0) ? cmd_geo_parse_cidr(b, argc) :
  (eq_u56(1,0,31366232824309095,7)==1 && eq_u56(1,7,32758171595470187,7)==1 && eq_u56(1,14,26723,3)==1) ? cmd_geo_lookup_batch(b, argc) :
  (eq_u56(1,0,28555611628663925,7)==1 && eq_u56(1,7,1952671084,5)==1) ? cmd_utxo_select(b, argc) :
  (eq_u56(1,0,32199659248776307,7)==1 && eq_u56(1,7,32419561842240813,7)==1 && eq_u56(1,14,1937006964,5)==1) ? cmd_sticker(b, argc, 1) :
  (eq_u56(1,0,32199659248776307,7)==1 && eq_u56(1,7,12799880601821485,7)==1 && eq_u56(1,14,1802723693,5)==1) ? cmd_sticker(b, argc, 0) :
  (eq_u56(1,0,32138056783983975,7)==1 && eq_u56(1,7,25456,3)==1) ? cmd_guard_rpc(b, argc) :
  sys_exit(2);
