// Pure-GS zero-libc --cli port of gs_raster_png_decode.c
// DET=true, zero libc, zero heap, O_NOFOLLOW=0400000, env -i PATH=""
// Supports: selftest, inspect <file>, decode <file> [--depth 8|16] [--hex]
// Full RFC 1951 DEFLATE (BTYPE=0 stored, 1 fixed Huffman, 2 dynamic Huffman),
// Adler-32, CRC-32 IEEE, PNG filters 0..4 (incl. Paeth), color types 0/2/3/4/6,
// bit depths 1/2/4/8/16, PLTE, tRNS, non-interlaced and Adam7 interlaced.

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd16le(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8);
fn rd16be(p:int, off:int) -> int = (ub(p, off) << 8) | ub(p, off + 1);
fn rd32le(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd32be(p:int, off:int) -> int = ((ub(p, off) << 24) | (ub(p, off + 1) << 16) | (ub(p, off + 2) << 8) | ub(p, off + 3)) & 4294967295;
fn rd64le(p:int, off:int) -> int = (rd32le(p, off) & 4294967295) | ((rd32le(p, off + 4) & 4294967295) << 32);

fn wr32le(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);

fn wr64le(b:int, off:int, v:int) -> int =
  let b1 = wr32le(b, off, v & 4294967295) in wr32le(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn buf_alloc(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write, exit_group) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn fill_step(st:int, i:int) -> int =
  let x = wr_b(rd64le(st, 0), i, rd64le(st, 8)) in (x >= 0) ? st : st;

fn mem_fill(dst:int, v:int, n:int, st:int) -> int =
  (n <= 0) ? dst :
  let sf = iterate(fill_step, n, wr64le(wr64le(st, 0, dst), 8, v)) in (sf >= 0) ? dst : dst;

fn copy_step(st:int, i:int) -> int =
  let x = wr_b(rd64le(st, 0), i, ub(rd64le(st, 8), i)) in (x >= 0) ? st : st;

fn mem_copy(dst:int, src:int, n:int, st:int) -> int =
  (n <= 0) ? dst :
  let sf = iterate(copy_step, n, wr64le(wr64le(st, 0, dst), 8, src)) in (sf >= 0) ? dst : dst;

fn hex_nib(v:int) -> int =
  let x = v & 15 in (x < 10) ? (48 + x) : (87 + x);

fn u64_dec_step(st:int, i:int) -> int =
  let v = rd64le(st, 0) in
  (v == 0) ? st :
  let pos = rd64le(st, 8) - 1 in
  let x = wr_b(rd64le(st, 16), pos, 48 + (v % 10)) in
  (x >= 0) ? wr64le(wr64le(st, 0, v / 10), 8, pos) : st;

effect(write, exit_group)
fn emit_u64(v:int, out:int, st:int) -> int =
  (v == 0) ? sys_write_byte(1, 48) :
  let sf = iterate(u64_dec_step, 20, wr64le(wr64le(wr64le(st, 0, v), 8, 24), 16, out)) in
  let p = rd64le(sf, 8) in
  fx_write(1, out + p, 24 - p);

fn hex_chunk_step(hs:int, i:int) -> int =
  let b = ub(rd64le(hs, 0), i) in
  let out = rd64le(hs, 8) in
  let x1 = wr_b(out, i * 2, hex_nib(b >> 4)) in
  let x2 = wr_b(x1, i * 2 + 1, hex_nib(b)) in
  (x2 >= 0) ? hs : hs;

effect(write, exit_group)
fn out_hex_step(hs:int, k:int) -> int =
  let off = rd64le(hs, 16) in
  let n = rd64le(hs, 24) in
  (off >= n) ? hs :
  let rem = n - off in
  let ch = (rem > 256) ? 256 : rem in
  let _c = iterate(hex_chunk_step, ch, wr64le(wr64le(hs + 64, 0, rd64le(hs, 0) + off), 8, rd64le(hs, 8))) in
  let w = fx_write(1, rd64le(hs, 8) + (_c & 0), ch * 2) in
  (w >= 0) ? wr64le(hs, 16, off + ch) : hs;

effect(write, exit_group)
fn out_hex(buf:int, n:int, tmp:int, st:int) -> int =
  let sf = iterate(out_hex_step, (n + 255) / 256, wr64le(wr64le(wr64le(wr64le(st, 0, buf), 8, tmp), 16, 0), 24, n)) in
  (sf >= 0) ? 0 : 0;

// CRC-32 IEEE & Adler-32
fn crc32_bit_step(crc:int, b:int) -> int =
  let mask = ((crc & 1) != 0) ? 4294967295 : 0 in
  ((crc & 4294967295) >> 1) ^ (3988292384 & mask);

fn crc32_byte_step(cs:int, i:int) -> int =
  let c0 = (rd64le(cs, 16) ^ ub(rd64le(cs, 0), i)) & 4294967295 in
  let c1 = iterate(crc32_bit_step, 8, c0) in
  wr64le(cs, 16, c1);

fn crc32_calc(data:int, n:int, cs:int) -> int =
  let cf = iterate(crc32_byte_step, n, wr64le(wr64le(wr64le(cs, 0, data), 8, n), 16, 4294967295)) in
  (rd64le(cf, 16) ^ 4294967295) & 4294967295;

fn adler_step(ad:int, i:int) -> int =
  let b = ub(rd64le(ad, 0), i) in
  let s1 = (rd64le(ad, 8) + b) % 65521 in
  let s2 = (rd64le(ad, 16) + s1) % 65521 in
  wr64le(wr64le(ad, 8, s1), 16, s2);

fn adler32_calc(data:int, n:int, ad:int) -> int =
  let af = iterate(adler_step, n, wr64le(wr64le(wr64le(ad, 0, data), 8, 1), 16, 0)) in
  ((rd64le(af, 16) << 16) | rd64le(af, 8)) & 4294967295;

// RFC 1951 DEFLATE Inflater
// inf struct (64B): 0=src, 8=src_len, 16=byte_pos, 24=bit_buf, 32=bit_cnt, 40=dst, 48=dst_cap, 56=dst_len
fn inf_fill_step(inf:int, k:int) -> int =
  let bc = rd64le(inf, 32) in
  (bc >= rd64le(inf, 64)) ? inf :
  let bp = rd64le(inf, 16) in
  (bp >= rd64le(inf, 8)) ? wr64le(inf, 72, 1) :
  let b = ub(rd64le(inf, 0), bp) in
  let bb = (rd64le(inf, 24) | (b << bc)) & 4294967295 in
  wr64le(wr64le(wr64le(inf, 24, bb), 32, bc + 8), 16, bp + 1);

// Returns 1 on ok (writes out value to out_ptr), 0 on fail
fn inf_bits(inf:int, need:int, out_ptr:int) -> int =
  (need == 0) ? (let x = wr64le(out_ptr, 0, 0) in (x >= 0) ? 1 : 1) :
  let i0 = wr64le(wr64le(inf, 64, need), 72, 0) in
  let i1 = iterate(inf_fill_step, 4, i0) in
  (rd64le(i1, 72) != 0 || rd64le(i1, 32) < need) ? 0 :
  let mask = (need == 32) ? 4294967295 : ((1 << need) - 1) in
  let bb = rd64le(i1, 24) in
  let v = bb & mask in
  let x1 = wr64le(out_ptr, 0, v) in
  let x2 = wr64le(wr64le(i1, 24, bb >> need), 32, rd64le(i1, 32) - need) in
  (x1 >= 0 && x2 >= 0) ? 1 : 1;

// HuffTable layout: count[0..15] as u32 at +0 (64B), symbol[0..287] as u32 at +64 (1152B), total 1280B
fn h_zero_cnt(h:int, i:int) -> int =
  let x = wr32le(h, i * 4, 0) in (x >= 0) ? h : h;

fn h_cnt_step(bs:int, i:int) -> int =
  (rd64le(bs, 24) != 0) ? bs :
  let l = rd32le(rd64le(bs, 8), i * 4) in
  (l > 15) ? wr64le(bs, 24, 1) :
  let h = rd64le(bs, 0) in
  let x = wr32le(h, l * 4, rd32le(h, l * 4) + 1) in
  (x >= 0) ? bs : bs;

fn h_left_step(ls:int, k:int) -> int =
  let len = k + 1 in
  let left0 = (rd64le(ls, 8) << 1) - rd32le(rd64le(ls, 0), len * 4) in
  wr64le(ls, 8, left0);

fn h_offs_step(os:int, k:int) -> int =
  let len = k + 1 in
  let offs = rd64le(os, 8) in
  let h = rd64le(os, 0) in
  let x = wr32le(offs, (len + 1) * 4, rd32le(offs, len * 4) + rd32le(h, len * 4)) in
  (x >= 0) ? os : os;

fn h_sym_step(ss:int, sym:int) -> int =
  let l = rd32le(rd64le(ss, 8), sym * 4) in
  (l == 0) ? ss :
  let offs = rd64le(ss, 16) in
  let o = rd32le(offs, l * 4) in
  let h = rd64le(ss, 0) in
  let x1 = wr32le(h, 64 + o * 4, sym) in
  let x2 = wr32le(offs, l * 4, o + 1) in
  (x1 >= 0 && x2 >= 0) ? ss : ss;

fn huff_build(h:int, lens:int, n:int, scr:int) -> int =
  let _z = iterate(h_zero_cnt, 16, h) in
  let bf = iterate(h_cnt_step, n, wr64le(wr64le(wr64le(wr64le(scr, 0, h + (_z & 0)), 8, lens), 16, n), 24, 0)) in
  (rd64le(bf, 24) != 0) ? (0 - 1) :
  (rd32le(h, 0) == n) ? 0 :
  let lf = iterate(h_left_step, 15, wr64le(wr64le(scr + 64, 0, h), 8, 1)) in
  let left = rd64le(lf, 8) in
  (left < 0) ? (0 - 1) :
  let offs = scr + 128 in
  let _o0 = wr32le(offs, 4, 0) in
  let _of = iterate(h_offs_step, 14, wr64le(wr64le(scr + 256, 0, h), 8, offs + (_o0 & 0))) in
  let _sf = iterate(h_sym_step, n, wr64le(wr64le(wr64le(scr + 320, 0, h), 8, lens), 16, offs + (_of & 0))) in
  (left >= 0 && _sf >= 0) ? left : left;

// huff_decode: hs 0=inf, 8=h, 16=code, 24=first, 32=index, 40=found, 48=sym, 56=err
fn h_dec_step(hs:int, k:int) -> int =
  (rd64le(hs, 40) != 0 || rd64le(hs, 56) != 0) ? hs :
  let len = k + 1 in
  let inf = rd64le(hs, 0) in
  let bptr = hs + 64 in
  (inf_bits(inf, 1, bptr) == 0) ? wr64le(hs, 56, 1) :
  let code = rd64le(hs, 16) | rd64le(bptr, 0) in
  let h = rd64le(hs, 8) in
  let cnt = rd32le(h, len * 4) in
  let first = rd64le(hs, 24) in
  let idx = rd64le(hs, 32) in
  ((code - cnt) < first) ?
    wr64le(wr64le(hs, 48, rd32le(h, 64 + (idx + (code - first)) * 4)), 40, 1)
  :
    wr64le(wr64le(wr64le(hs, 32, idx + cnt), 24, (first + cnt) << 1), 16, code << 1);

fn huff_decode(inf:int, h:int, out_sym:int, scr:int) -> int =
  let sf = iterate(h_dec_step, 15, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr,0,inf),8,h),16,0),24,0),32,0),40,0),56,0)) in
  (rd64le(sf, 40) == 0) ? 0 :
  let x = wr64le(out_sym, 0, rd64le(sf, 48)) in
  (x >= 0) ? 1 : 1;

// Static lookup tables written into tbl buffer (u32 entries):
// +0: lens[29], +128: lext[29], +256: dists[30], +384: dext[30], +512: order[19]
fn init_tbls(t:int) -> int =
  let _l0 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,0,3),4,4),8,5),12,6),16,7),20,8),24,9),28,10) in
  let _l1 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,32,11),36,13),40,15),44,17),48,19),52,23),56,27),60,31) in
  let _l2 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,64,35),68,43),72,51),76,59),80,67),84,83),88,99),92,115) in
  let _l3 = wr32le(wr32le(wr32le(wr32le(wr32le(t,96,131),100,163),104,195),108,227),112,258) in
  let _e0 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,128,0),132,0),136,0),140,0),144,0),148,0),152,0),156,0) in
  let _e1 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,160,1),164,1),168,1),172,1),176,2),180,2),184,2),188,2) in
  let _e2 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,192,3),196,3),200,3),204,3),208,4),212,4),216,4),220,4) in
  let _e3 = wr32le(wr32le(wr32le(wr32le(wr32le(t,224,5),228,5),232,5),236,5),240,0) in
  let _d0 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,256,1),260,2),264,3),268,4),272,5),276,7),280,9),284,13) in
  let _d1 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,288,17),292,25),296,33),300,49),304,65),308,97),312,129),316,193) in
  let _d2 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,320,257),324,385),328,513),332,769),336,1025),340,1537),344,2049),348,3073) in
  let _d3 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,352,4097),356,6145),360,8193),364,12289),368,16385),372,24577) in
  let _x0 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,384,0),388,0),392,0),396,0),400,1),404,1),408,2),412,2) in
  let _x1 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,416,3),420,3),424,4),428,4),432,5),436,5),440,6),444,6) in
  let _x2 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,448,7),452,7),456,8),460,8),464,9),468,9),472,10),476,10) in
  let _x3 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,480,11),484,11),488,12),492,12),496,13),500,13) in
  let _o0 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,512,16),516,17),520,18),524,0),528,8),532,7),536,9),540,6) in
  let _o1 = wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(wr32le(t,544,10),548,5),552,11),556,4),560,12),564,3),568,13),572,2) in
  let _o2 = wr32le(wr32le(wr32le(t,576,14),580,1),584,15) in
  (_l0+_l1+_l2+_l3+_e0+_e1+_e2+_e3+_d0+_d1+_d2+_d3+_x0+_x1+_x2+_x3+_o0+_o1+_o2) & 0;

// LZ77 copy step
fn lz_copy_step(ls:int, i:int) -> int =
  let dst = rd64le(ls, 0) in
  let pos = rd64le(ls, 8) + i in
  let dist = rd64le(ls, 16) in
  let x = wr_b(dst, pos, ub(dst, pos - dist)) in
  (x >= 0) ? ls : ls;

// inf_codes_step: cs 0=inf, 8=lcode, 16=dcode, 24=tbl, 32=done, 40=err, 48=scr
fn inf_codes_step(cs:int, k:int) -> int =
  (rd64le(cs, 32) != 0 || rd64le(cs, 40) != 0) ? cs :
  let inf = rd64le(cs, 0) in
  let tbl = rd64le(cs, 24) in
  let scr = rd64le(cs, 48) in
  let sym_p = scr + 512 in
  (huff_decode(inf, rd64le(cs, 8), sym_p, scr) == 0) ? wr64le(cs, 40, 1) :
  let sym = rd64le(sym_p, 0) in
  (sym < 256) ?
    let dlen = rd64le(inf, 56) in
    (dlen >= rd64le(inf, 48)) ? wr64le(cs, 40, 1) :
    let x1 = wr_b(rd64le(inf, 40), dlen, sym) in
    let x2 = wr64le(inf, 56, dlen + 1) in
    (x1 >= 0 && x2 >= 0) ? cs : cs
  : (sym == 256) ?
    wr64le(cs, 32, 1)
  :
    let si = sym - 257 in
    (si >= 29) ? wr64le(cs, 40, 1) :
    let ex_p = scr + 520 in
    let lex = rd32le(tbl, 128 + si * 4) in
    (lex > 0 && inf_bits(inf, lex, ex_p) == 0) ? wr64le(cs, 40, 1) :
    let len = rd32le(tbl, si * 4) + ((lex > 0) ? rd64le(ex_p, 0) : 0) in
    let ds_p = scr + 528 in
    (huff_decode(inf, rd64le(cs, 16), ds_p, scr) == 0) ? wr64le(cs, 40, 1) :
    let dsym = rd64le(ds_p, 0) in
    (dsym < 0 || dsym >= 30) ? wr64le(cs, 40, 1) :
    let dex_p = scr + 536 in
    let dex = rd32le(tbl, 384 + dsym * 4) in
    (dex > 0 && inf_bits(inf, dex, dex_p) == 0) ? wr64le(cs, 40, 1) :
    let dist = rd32le(tbl, 256 + dsym * 4) + ((dex > 0) ? rd64le(dex_p, 0) : 0) in
    let dlen = rd64le(inf, 56) in
    (dist == 0 || dist > dlen || dlen + len > rd64le(inf, 48)) ? wr64le(cs, 40, 1) :
    let _c = iterate(lz_copy_step, len, wr64le(wr64le(wr64le(scr + 544, 0, rd64le(inf, 40)), 8, dlen), 16, dist)) in
    let _u = wr64le(inf, 56, dlen + len + (_c & 0)) in
    (_u >= 0) ? cs : cs;

fn inf_codes_chunk(cs:int, k:int) -> int =
  (rd64le(cs, 32) != 0 || rd64le(cs, 40) != 0) ? cs :
  iterate(inf_codes_step, 65535, cs);

fn inf_codes(inf:int, lcode:int, dcode:int, tbl:int, scr:int) -> int =
  let sf = iterate(inf_codes_chunk, 17, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 600,0,inf),8,lcode),16,dcode),24,tbl),32,0),40,0),48,scr)) in
  (rd64le(sf, 32) != 0 && rd64le(sf, 40) == 0) ? 1 : 0;

// Fixed Huffman length init helpers
fn fix_l_step(lens:int, i:int) -> int =
  let v = (i <= 143) ? 8 : (i <= 255) ? 9 : (i <= 279) ? 7 : 8 in
  let x = wr32le(lens, i * 4, v) in (x >= 0) ? lens : lens;

fn fix_d_step(lens:int, i:int) -> int =
  let x = wr32le(lens, i * 4, 5) in (x >= 0) ? lens : lens;

// Dynamic Huffman helpers
fn dyn_zero_step(lens:int, i:int) -> int =
  let x = wr32le(lens, i * 4, 0) in (x >= 0) ? lens : lens;

fn dyn_clen_step(ds:int, i:int) -> int =
  (rd64le(ds, 32) != 0) ? ds :
  let vp = ds + 64 in
  (inf_bits(rd64le(ds, 0), 3, vp) == 0) ? wr64le(ds, 32, 1) :
  let ord = rd32le(rd64le(ds, 16), 512 + i * 4) in
  let x = wr32le(rd64le(ds, 8), ord * 4, rd64le(vp, 0)) in
  (x >= 0) ? ds : ds;

fn dyn_rep_step(rs:int, r:int) -> int =
  let x = wr32le(rd64le(rs, 0), (rd64le(rs, 8) + r) * 4, rd64le(rs, 16)) in
  (x >= 0) ? rs : rs;

// dyn_dec_step: ds 0=inf, 8=ccode, 16=lens, 24=idx, 32=total, 40=err, 48=scr
fn dyn_dec_step(ds:int, k:int) -> int =
  (rd64le(ds, 40) != 0) ? ds :
  let idx = rd64le(ds, 24) in
  let tot = rd64le(ds, 32) in
  (idx >= tot) ? ds :
  let inf = rd64le(ds, 0) in
  let lens = rd64le(ds, 16) in
  let scr = rd64le(ds, 48) in
  let sp = scr + 512 in
  (huff_decode(inf, rd64le(ds, 8), sp, scr) == 0) ? wr64le(ds, 40, 1) :
  let sym = rd64le(sp, 0) in
  (sym < 16) ?
    let x = wr32le(lens, idx * 4, sym) in
    (x >= 0) ? wr64le(ds, 24, idx + 1) : ds
  :
    let ep = scr + 520 in
    let val = (sym == 16 && idx > 0) ? rd32le(lens, (idx - 1) * 4) : 0 in
    let need = (sym == 16) ? 2 : (sym == 17) ? 3 : 7 in
    let base = (sym == 18) ? 11 : 3 in
    ((sym == 16 && idx == 0) || sym > 18 || inf_bits(inf, need, ep) == 0) ? wr64le(ds, 40, 1) :
    let rep = base + rd64le(ep, 0) in
    (idx + rep > tot) ? wr64le(ds, 40, 1) :
    let _r = iterate(dyn_rep_step, rep, wr64le(wr64le(wr64le(scr + 544, 0, lens), 8, idx), 16, val)) in
    wr64le(ds, 24, idx + rep + (_r & 0));

// zlib_block_step: zs 0=inf, 8=bfinal, 16=err, 24=tbl, 32=hbuf, 40=scr
fn zlib_block_step(zs:int, k:int) -> int =
  (rd64le(zs, 8) != 0 || rd64le(zs, 16) != 0) ? zs :
  let inf = rd64le(zs, 0) in
  let tbl = rd64le(zs, 24) in
  let hbuf = rd64le(zs, 32) in
  let scr = rd64le(zs, 40) in
  let p_bf = scr + 700 in
  let p_bt = scr + 708 in
  (inf_bits(inf, 1, p_bf) == 0 || inf_bits(inf, 2, p_bt) == 0) ? wr64le(zs, 16, 0 - 4) :
  let bfinal = rd64le(p_bf, 0) in
  let btype = rd64le(p_bt, 0) in
  let z1 = wr64le(zs, 8, bfinal) in
  (btype == 0) ?
    let i0 = wr64le(wr64le(inf, 24, 0), 32, 0) in
    let bp = rd64le(i0, 16) in
    (bp + 4 > rd64le(i0, 8)) ? wr64le(z1, 16, 0 - 4) :
    let len = rd16le(rd64le(i0, 0), bp) in
    let nlen = rd16le(rd64le(i0, 0), bp + 2) in
    ((len ^ 65535) != nlen) ? wr64le(z1, 16, 0 - 4) :
    let bp2 = bp + 4 in
    let dlen = rd64le(i0, 56) in
    (bp2 + len > rd64le(i0, 8) || dlen + len > rd64le(i0, 48)) ? wr64le(z1, 16, 0 - 4) :
    let _c = mem_copy(rd64le(i0, 40) + dlen, rd64le(i0, 0) + bp2, len, scr) in
    let _u = wr64le(wr64le(i0, 16, bp2 + len), 56, dlen + len + (_c & 0)) in
    (_u >= 0) ? z1 : z1
  : (btype == 1) ?
    let lcode = hbuf in
    let dcode = hbuf + 1280 in
    let ll = hbuf + 3840 in
    let dl = hbuf + 5120 in
    let _il = iterate(fix_l_step, 288, ll) in
    let _id = iterate(fix_d_step, 32, dl) in
    let lr = huff_build(lcode, ll + (_il & 0), 288, scr) in
    let dr = huff_build(dcode, dl + (_id & 0), 32, scr) in
    (lr < 0 || dr < 0) ? wr64le(z1, 16, 0 - 5) :
    (inf_codes(inf, lcode, dcode, tbl, scr) == 0) ? wr64le(z1, 16, 0 - 5) : z1
  : (btype == 2) ?
    let p_hl = scr + 716 in let p_hd = scr + 724 in let p_hc = scr + 732 in
    (inf_bits(inf, 5, p_hl) == 0 || inf_bits(inf, 5, p_hd) == 0 || inf_bits(inf, 4, p_hc) == 0) ? wr64le(z1, 16, 0 - 6) :
    let nlen = rd64le(p_hl, 0) + 257 in
    let ndist = rd64le(p_hd, 0) + 1 in
    let ncode = rd64le(p_hc, 0) + 4 in
    (nlen > 286 || ndist > 30) ? wr64le(z1, 16, 0 - 6) :
    let ccode = hbuf + 2560 in
    let lcode = hbuf in
    let dcode = hbuf + 1280 in
    let lens = hbuf + 3840 in
    let _zl = iterate(dyn_zero_step, 19, lens) in
    let _cl = iterate(dyn_clen_step, ncode, wr64le(wr64le(wr64le(wr64le(scr, 0, inf), 8, lens + (_zl & 0)), 16, tbl), 32, 0)) in
    (rd64le(_cl, 32) != 0) ? wr64le(z1, 16, 0 - 6) :
    (huff_build(ccode, lens, 19, scr) != 0) ? wr64le(z1, 16, 0 - 6) :
    let df = iterate(dyn_dec_step, nlen + ndist, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 800,0,inf),8,ccode),16,lens),24,0),32,nlen+ndist),40,0),48,scr)) in
    (rd64le(df, 40) != 0 || rd64le(df, 24) != nlen + ndist || rd32le(lens, 256 * 4) == 0) ? wr64le(z1, 16, 0 - 6) :
    let lr = huff_build(lcode, lens, nlen, scr) in
    (lr < 0 || (lr > 0 && nlen - rd32le(lcode, 0) != 1)) ? wr64le(z1, 16, 0 - 6) :
    let dr = huff_build(dcode, lens + nlen * 4, ndist, scr) in
    (dr < 0 || (dr > 0 && ndist - rd32le(dcode, 0) != 1)) ? wr64le(z1, 16, 0 - 6) :
    (inf_codes(inf, lcode, dcode, tbl, scr) == 0) ? wr64le(z1, 16, 0 - 6) : z1
  : wr64le(z1, 16, 0 - 4);

fn zlib_inflate(src:int, src_len:int, dst:int, dst_cap:int, tbl:int, hbuf:int, scr:int, out_len:int) -> int =
  (src_len < 6) ? (0 - 1) :
  let cmf = ub(src, 0) in let flg = ub(src, 1) in
  ((cmf & 15) != 8 || (cmf >> 4) > 7 || (((cmf << 8) + flg) % 31) != 0) ? (0 - 2) :
  ((flg & 32) != 0) ? (0 - 3) :
  let inf = scr + 1024 in
  let i0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(inf,0,src+2),8,src_len-6),16,0),24,0),32,0),40,dst),48,dst_cap),56,0) in
  let zf = iterate(zlib_block_step, 4096, wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr+1200,0,i0),8,0),16,0),24,tbl),32,hbuf),40,scr)) in
  (rd64le(zf, 16) != 0) ? rd64le(zf, 16) :
  (rd64le(zf, 8) == 0) ? (0 - 4) :
  let bp = rd64le(inf, 16) in
  let sl = rd64le(inf, 8) in
  let bc = rd64le(inf, 32) in
  (bp != sl && (bc < 8 || bp + (bc / 8) != sl)) ? (0 - 7) :
  let dlen = rd64le(inf, 56) in
  let want = rd32be(src, src_len - 4) in
  let got = adler32_calc(dst, dlen, scr) in
  (want != got) ? (0 - 8) :
  let x = wr64le(out_len, 0, dlen) in
  (x >= 0) ? 0 : 0;

// PNG meta layout (at meta):
// 0=w, 8=h, 16=bd, 24=ct, 32=itl, 40=idat_len, 48=bytes_read, 56=plte_len, 64=has_trns, 72=trns_gray,
// 80=trns_r, 88=trns_g, 96=trns_b, 104=seen_ihdr, 112=seen_plte, 120=seen_idat, 128=idat_ended, 136=seen_iend
// plte[256][3] at meta+256 (768B), trns_alpha[256] at meta+1024 (256B)
fn valid_ihdr(w:int, h:int, bd:int, ct:int, comp:int, flt:int, itl:int) -> int =
  (w == 0 || h == 0 || w > 16384 || h > 16384 || comp != 0 || flt != 0 || itl > 1) ? 0 :
  (ct == 0) ? ((bd==1||bd==2||bd==4||bd==8||bd==16)?1:0) :
  (ct == 2 || ct == 4 || ct == 6) ? ((bd==8||bd==16)?1:0) :
  (ct == 3) ? ((bd==1||bd==2||bd==4||bd==8)?1:0) : 0;

fn png_chunk_step(ps:int, k:int) -> int =
  (rd64le(ps, 32) != 0 || rd64le(ps, 40) != 0) ? ps :
  let pos = rd64le(ps, 16) in
  let len = rd64le(ps, 8) in
  (pos >= len) ? ps :
  (pos + 12 > len) ? wr64le(ps, 32, 0 - 2) :
  let buf = rd64le(ps, 0) in
  let clen = rd32be(buf, pos) in
  (pos + 12 + clen > len) ? wr64le(ps, 32, 0 - 2) :
  let ty = buf + pos + 4 in
  let da = buf + pos + 8 in
  let m = rd64le(ps, 24) in
  let want_crc = rd32be(buf, pos + 8 + clen) in
  let got_crc = crc32_calc(ty, 4 + clen, rd64le(ps, 56)) in
  (want_crc != got_crc) ? wr64le(ps, 32, 0 - 3) :
  let t0 = ub(ty, 0) in let t1 = ub(ty, 1) in let t2 = ub(ty, 2) in let t3 = ub(ty, 3) in
  (t0==73&&t1==72&&t2==68&&t3==82) ?
    (rd64le(m, 104) != 0 || clen != 13) ? wr64le(ps, 32, 0 - 4) :
    let w = rd32be(da, 0) in let h = rd32be(da, 4) in
    let bd = ub(da, 8) in let ct = ub(da, 9) in
    (valid_ihdr(w, h, bd, ct, ub(da, 10), ub(da, 11), ub(da, 12)) == 0) ? wr64le(ps, 32, 0 - 4) :
    let x = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(m,0,w),8,h),16,bd),24,ct),32,ub(da,12)),104,1) in
    (x >= 0) ? wr64le(ps, 16, pos + 12 + clen) : ps
  : (t0==80&&t1==76&&t2==84&&t3==69) ?
    (rd64le(m,104)==0 || rd64le(m,112)!=0 || rd64le(m,120)!=0 || clen==0 || (clen%3)!=0 || clen>768) ? wr64le(ps, 32, 0 - 5) :
    let ct = rd64le(m, 24) in
    (ct == 0 || ct == 4) ? wr64le(ps, 32, 0 - 5) :
    let _c = mem_copy(m + 256, da, clen, rd64le(ps, 56)) in
    let x = wr64le(wr64le(m, 56, clen / 3), 112, 1 + (_c & 0)) in
    (x >= 0) ? wr64le(ps, 16, pos + 12 + clen) : ps
  : (t0==116&&t1==82&&t2==78&&t3==83) ?
    (rd64le(m,104)==0 || rd64le(m,120)!=0 || rd64le(m,64)!=0) ? wr64le(ps, 32, 0 - 6) :
    let ct = rd64le(m, 24) in
    (ct == 3) ?
      (rd64le(m,112)==0 || clen > rd64le(m,56)) ? wr64le(ps, 32, 0 - 6) :
      let _c = mem_copy(m + 1024, da, clen, rd64le(ps, 56)) in
      let x = wr64le(m, 64, 1 + (_c & 0)) in
      (x >= 0) ? wr64le(ps, 16, pos + 12 + clen) : ps
    : (ct == 0) ?
      (clen != 2) ? wr64le(ps, 32, 0 - 6) :
      let x = wr64le(wr64le(m, 72, rd16be(da, 0)), 64, 1) in
      (x >= 0) ? wr64le(ps, 16, pos + 12 + clen) : ps
    : (ct == 2) ?
      (clen != 6) ? wr64le(ps, 32, 0 - 6) :
      let x = wr64le(wr64le(wr64le(wr64le(m, 80, rd16be(da, 0)), 88, rd16be(da, 2)), 96, rd16be(da, 4)), 64, 1) in
      (x >= 0) ? wr64le(ps, 16, pos + 12 + clen) : ps
    : wr64le(ps, 32, 0 - 6)
  : (t0==73&&t1==68&&t2==65&&t3==84) ?
    (rd64le(m,104)==0 || rd64le(m,128)!=0) ? wr64le(ps, 32, 0 - 7) :
    (rd64le(m,24)==3 && rd64le(m,112)==0) ? wr64le(ps, 32, 0 - 7) :
    let ilen = rd64le(m, 40) in
    let extr = rd64le(ps, 48) in
    (extr != 0 && ilen + clen > 524288) ? wr64le(ps, 32, 0 - 7) :
    let _c = (extr != 0) ? mem_copy(rd64le(ps, 64) + ilen, da, clen, rd64le(ps, 56)) : 0 in
    let x = wr64le(wr64le(m, 40, ilen + clen), 120, 1 + (_c & 0)) in
    (x >= 0) ? wr64le(ps, 16, pos + 12 + clen) : ps
  : (t0==73&&t1==69&&t2==78&&t3==68) ?
    (rd64le(m,104)==0 || rd64le(m,120)==0 || clen != 0) ? wr64le(ps, 32, 0 - 8) :
    let x = wr64le(m, 136, 1) in
    (x >= 0) ? wr64le(wr64le(ps, 16, pos + 12 + clen), 40, 1) : ps
  :
    (rd64le(m,104)==0 || (t0 & 32) == 0) ? wr64le(ps, 32, 0 - 9) :
    let x = (rd64le(m,120) != 0) ? wr64le(m, 128, 1) : 0 in
    (x >= 0) ? wr64le(ps, 16, pos + 12 + clen) : ps;

fn parse_png(buf:int, len:int, m:int, idat:int, extract:int, scr:int) -> int =
  (len < 8) ? (0 - 1) :
  (ub(buf,0)!=137||ub(buf,1)!=80||ub(buf,2)!=78||ub(buf,3)!=71||ub(buf,4)!=13||ub(buf,5)!=10||ub(buf,6)!=26||ub(buf,7)!=10) ? (0 - 1) :
  let _z = mem_fill(m, 0, 1280, scr) in
  let _a = mem_fill(m + 1024 + (_z & 0), 255, 256, scr) in
  let ps = scr + 1500 in
  let p0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(ps,0,buf),8,len),16,8),24,m+(_a&0)),32,0),40,0),48,extract),56,scr),64,idat) in
  let pf = iterate(png_chunk_step, 4096, p0) in
  (rd64le(pf, 32) != 0) ? rd64le(pf, 32) :
  (rd64le(m, 136) == 0 || rd64le(pf, 16) != len) ? (0 - 10) :
  let x = wr64le(m, 48, rd64le(pf, 16)) in
  (x >= 0) ? 0 : 0;

// Unfilter & pixel decode
fn iabs(x:int) -> int = (x < 0) ? (0 - x) : x;
fn paeth(a:int, b:int, c:int) -> int =
  let p = a + b - c in
  let pa = iabs(p - a) in let pb = iabs(p - b) in let pc = iabs(p - c) in
  (pa <= pb && pa <= pc) ? a : (pb <= pc) ? b : c;

fn unfilter_step(us:int, i:int) -> int =
  let cur = rd64le(us, 0) in
  let prev = rd64le(us, 8) in
  let bpp = rd64le(us, 16) in
  let flt = rd64le(us, 24) in
  let left = (i >= bpp) ? ub(cur, i - bpp) : 0 in
  let up = ub(prev, i) in
  let ul = (i >= bpp) ? ub(prev, i - bpp) : 0 in
  let v0 = ub(cur, i) in
  let v = (flt == 0) ? v0 :
          (flt == 1) ? ((v0 + left) & 255) :
          (flt == 2) ? ((v0 + up) & 255) :
          (flt == 3) ? ((v0 + ((left + up) >> 1)) & 255) :
          ((v0 + paeth(left, up, ul)) & 255) in
  let x = wr_b(cur, i, v) in (x >= 0) ? us : us;

fn sample_at(row:int, idx:int, bd:int) -> int =
  (bd == 16) ? rd16be(row, idx * 2) :
  (bd == 8) ? ub(row, idx) :
  let ppb = 8 / bd in
  let by = ub(row, idx / ppb) in
  let sh = 8 - bd * ((idx % ppb) + 1) in
  (by >> sh) & ((1 << bd) - 1);

fn scale16(v:int, bd:int) -> int =
  (bd == 16) ? v : (bd == 8) ? (v * 257) : (bd == 4) ? (v * 4369) : (bd == 2) ? (v * 21845) : (v != 0) ? 65535 : 0;

fn to8(v16:int) -> int = (v16 + 128) / 257;

fn write_px(m:int, row:int, rgba:int, sx:int, dx:int, dy:int, od:int) -> int =
  let ct = rd64le(m, 24) in let bd = rd64le(m, 16) in let w = rd64le(m, 0) in
  let has_t = rd64le(m, 64) in
  let r = (ct == 0 || ct == 4) ? scale16(sample_at(row, sx * ((ct == 4) ? 2 : 1), bd), bd) :
          (ct == 2 || ct == 6) ? scale16(sample_at(row, sx * ((ct == 6) ? 4 : 3), bd), bd) :
          (ub(m + 256, sample_at(row, sx, bd) * 3) * 257) in
  let g = (ct == 0 || ct == 4) ? r :
          (ct == 2 || ct == 6) ? scale16(sample_at(row, sx * ((ct == 6) ? 4 : 3) + 1, bd), bd) :
          (ub(m + 256, sample_at(row, sx, bd) * 3 + 1) * 257) in
  let b = (ct == 0 || ct == 4) ? r :
          (ct == 2 || ct == 6) ? scale16(sample_at(row, sx * ((ct == 6) ? 4 : 3) + 2, bd), bd) :
          (ub(m + 256, sample_at(row, sx, bd) * 3 + 2) * 257) in
  let a = (ct == 0) ? ((has_t != 0 && sample_at(row, sx, bd) == rd64le(m, 72)) ? 0 : 65535) :
          (ct == 2) ? ((has_t != 0 && sample_at(row, sx*3, bd) == rd64le(m, 80) && sample_at(row, sx*3+1, bd) == rd64le(m, 88) && sample_at(row, sx*3+2, bd) == rd64le(m, 96)) ? 0 : 65535) :
          (ct == 3) ? (ub(m + 1024, sample_at(row, sx, bd)) * 257) :
          (ct == 4) ? scale16(sample_at(row, sx * 2 + 1, bd), bd) :
          scale16(sample_at(row, sx * 4 + 3, bd), bd) in
  let idx = (dy * w + dx) * ((od == 16) ? 8 : 4) in
  (od == 16) ?
    let x = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(rgba,idx,r),idx+1,r>>8),idx+2,g),idx+3,g>>8),idx+4,b),idx+5,b>>8),idx+6,a),idx+7,a>>8) in
    (x >= 0) ? 1 : 1
  :
    let x = wr_b(wr_b(wr_b(wr_b(rgba,idx,to8(r)),idx+1,to8(g)),idx+2,to8(b)),idx+3,to8(a)) in
    (x >= 0) ? 1 : 1;

fn px_row_step(ps:int, sx:int) -> int =
  let dx = rd64le(ps, 32) + sx * rd64le(ps, 40) in
  let ok = write_px(rd64le(ps, 0), rd64le(ps, 8), rd64le(ps, 16), sx, dx, rd64le(ps, 24), rd64le(ps, 48)) in
  (ok >= 0) ? ps : ps;

// decode_row_pass: rs 0=m, 8=infl, 16=in_pos, 24=prev, 32=cur, 40=rgba, 48=row_bytes, 56=bpp, 64=pw, 72=x0, 80=dx, 88=y0, 96=dy, 104=od, 112=err, 120=scr
fn pass_row_step(rs:int, sy:int) -> int =
  (rd64le(rs, 112) != 0) ? rs :
  let in_pos = rd64le(rs, 16) in
  let infl = rd64le(rs, 8) in
  let rb = rd64le(rs, 48) in
  let cur = rd64le(rs, 32) in
  let prev = rd64le(rs, 24) in
  let scr = rd64le(rs, 120) in
  let flt = ub(infl, in_pos) in
  (flt > 4) ? wr64le(rs, 112, 0 - 42) :
  let _c = mem_copy(cur, infl + in_pos + 1, rb, scr) in
  let _u = iterate(unfilter_step, rb, wr64le(wr64le(wr64le(wr64le(scr + 64, 0, cur + (_c & 0)), 8, prev), 16, rd64le(rs, 56)), 24, flt)) in
  let dy = rd64le(rs, 88) + sy * rd64le(rs, 96) in
  let _p = iterate(px_row_step, rd64le(rs, 64), wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr+128,0,rd64le(rs,0)),8,cur+(_u&0)),16,rd64le(rs,40)),24,dy),32,rd64le(rs,72)),40,rd64le(rs,80)),48,rd64le(rs,104))) in
  let _mv = mem_copy(prev, cur + (_p & 0), rb, scr) in
  wr64le(rs, 16, in_pos + 1 + rb + (_mv & 0));

fn adam_pass_step(as0:int, pass:int) -> int =
  let rs = rd64le(as0, 0) in
  (rd64le(rs, 112) != 0) ? as0 :
  let m = rd64le(rs, 0) in
  let w = rd64le(m, 0) in let h = rd64le(m, 8) in
  let x0 = (pass==1)?4:(pass==3)?2:(pass==5)?1:0 in
  let y0 = (pass==2)?4:(pass==4)?2:(pass==6)?1:0 in
  let dx = (pass<2)?8:(pass<4)?4:(pass<6)?2:1 in
  let dy = (pass<3)?8:(pass<5)?4:2 in
  (w <= x0 || h <= y0) ? as0 :
  let pw = (w - x0 + dx - 1) / dx in
  let ph = (h - y0 + dy - 1) / dy in
  let bpx = rd64le(as0, 8) in
  let rb = (pw * bpx + 7) / 8 in
  let in_pos = rd64le(rs, 16) in
  (in_pos + ph * (1 + rb) > rd64le(as0, 16)) ? wr64le(as0, 0, wr64le(rs, 112, 0 - 44)) :
  let _z = mem_fill(rd64le(rs, 24), 0, rb, rd64le(rs, 120)) in
  let rs1 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(rs,48,rb+(_z&0)),64,pw),72,x0),80,dx),88,y0),96,dy) in
  let rf = iterate(pass_row_step, ph, rs1) in
  wr64le(as0, 0, rf);

fn decode_png(buf:int, len:int, od:int, m:int, idat:int, infl:int, rgba:int, prev:int, cur:int, tbl:int, hbuf:int, scr:int, out_bytes:int) -> int =
  (od != 8 && od != 16) ? (0 - 20) :
  let prc = parse_png(buf, len, m, idat, 1, scr) in
  (prc != 0) ? prc :
  let w = rd64le(m, 0) in let h = rd64le(m, 8) in
  let want_out = w * h * ((od == 16) ? 8 : 4) in
  (want_out > 1048576) ? (0 - 21) :
  let ilp = scr + 1600 in
  let zrc = zlib_inflate(idat, rd64le(m, 40), infl, 1048576, tbl, hbuf, scr, ilp) in
  (zrc != 0) ? (0 - 30 + zrc) :
  let infl_len = rd64le(ilp, 0) in
  let ct = rd64le(m, 24) in
  let ch = (ct == 0 || ct == 3) ? 1 : (ct == 2) ? 3 : (ct == 4) ? 2 : 4 in
  let bpx = ch * rd64le(m, 16) in
  let bpp = (bpx + 7) / 8 in
  let rs0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr+1664,0,m),8,infl),16,0),24,prev),32,cur),40,rgba),56,bpp),104,od),112,0),120,scr) in
  (rd64le(m, 32) == 0) ?
    let rb = (w * bpx + 7) / 8 in
    let need = h * (1 + rb) in
    (infl_len != need) ? (0 - 41) :
    let _z = mem_fill(prev, 0, rb, scr) in
    let rs1 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(rs0,48,rb+(_z&0)),64,w),72,0),80,1),88,0),96,1) in
    let rf = iterate(pass_row_step, h, rs1) in
    (rd64le(rf, 112) != 0) ? rd64le(rf, 112) :
    let x = wr64le(out_bytes, 0, want_out) in (x >= 0) ? 0 : 0
  :
    let af = iterate(adam_pass_step, 7, wr64le(wr64le(wr64le(scr + 1900, 0, rs0), 8, bpx), 16, infl_len)) in
    let rf = rd64le(af, 0) in
    (rd64le(rf, 112) != 0) ? rd64le(rf, 112) :
    (rd64le(rf, 16) != infl_len) ? (0 - 47) :
    let x = wr64le(out_bytes, 0, want_out) in (x >= 0) ? 0 : 0;

effect(openat, fstat, read, close)
fn read_all_step(st:int, k:int) -> int =
  (rd64le(st, 24) != 0) ? st :
  let got = rd64le(st, 16) in let want = rd64le(st, 8) in
  (got >= want) ? st :
  let r = fx_read(rd64le(st, 0), rd64le(st, 32) + got, want - got) in
  (r <= 0) ? wr64le(st, 24, 1) : wr64le(st, 16, got + r);

effect(openat, fstat, read, close)
fn read_file_nofollow(path:int, fbuf:int, stbuf:int, rst:int) -> int =
  let fd = fx_open_ro(path) in
  (fd < 0) ? (0 - 1) :
  let sr = fx_fstat(fd, stbuf) in
  let mode = rd32le(stbuf, 24) in
  let sz = rd64le(stbuf, 48) in
  (sr < 0 || (mode & 61440) != 32768 || sz < 0 || sz > 524288) ?
    let c = fx_close(fd) in (c >= 0) ? (0 - 2) : (0 - 2)
  : (sz == 0) ?
    let c = fx_close(fd) in (c >= 0) ? 0 : 0
  :
    let sf = iterate(read_all_step, 1024, wr64le(wr64le(wr64le(wr64le(wr64le(rst, 0, fd), 8, sz), 16, 0), 24, 0), 32, fbuf)) in
    let c = fx_close(fd) in
    (c < 0 || rd64le(sf, 24) != 0 || rd64le(sf, 16) != sz) ? (0 - 3) : sz;

fn eq_selftest(s:int) -> int = (ub(s,0)==115&&ub(s,1)==101&&ub(s,2)==108&&ub(s,3)==102&&ub(s,4)==116&&ub(s,5)==101&&ub(s,6)==115&&ub(s,7)==116&&ub(s,8)==0)?1:0;
fn eq_inspect(s:int) -> int = (ub(s,0)==105&&ub(s,1)==110&&ub(s,2)==115&&ub(s,3)==112&&ub(s,4)==101&&ub(s,5)==99&&ub(s,6)==116&&ub(s,7)==0)?1:0;
fn eq_decode(s:int) -> int = (ub(s,0)==100&&ub(s,1)==101&&ub(s,2)==99&&ub(s,3)==111&&ub(s,4)==100&&ub(s,5)==101&&ub(s,6)==0)?1:0;
fn eq_depth(s:int) -> int = (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==100&&ub(s,3)==101&&ub(s,4)==112&&ub(s,5)==116&&ub(s,6)==104&&ub(s,7)==0)?1:0;
fn eq_hex(s:int) -> int = (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==104&&ub(s,3)==101&&ub(s,4)==120&&ub(s,5)==0)?1:0;

fn parse_dec_flags(fs:int, i:int) -> int =
  let argc = rd64le(fs, 0) in
  let idx = i + 3 in
  (idx >= argc || rd64le(fs, 24) != 0) ? fs :
  (rd64le(fs, 32) != 0) ? wr64le(fs, 32, 0) :
  let a = cli_argv_ptr(idx) in
  (eq_hex(a) != 0) ? wr64le(fs, 16, 1) :
  (eq_depth(a) != 0 && idx + 1 < argc) ?
    let d = cli_argv_ptr(idx + 1) in
    (ub(d,0)==56 && ub(d,1)==0) ? wr64le(wr64le(fs, 8, 8), 32, 1) :
    (ub(d,0)==49 && ub(d,1)==54 && ub(d,2)==0) ? wr64le(wr64le(fs, 8, 16), 32, 1) :
    wr64le(fs, 24, 1)
  : fs;

effect(mmap, openat, fstat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(4194304) in
  (mem <= 0) ? 1 :
  let png = mem in
  let idat = mem + 524288 in
  let infl = mem + 1048576 in
  let rgba = mem + 2097152 in
  let prev = mem + 3145728 in
  let cur = mem + 3211264 in
  let meta = mem + 3276800 in
  let hbuf = mem + 3342336 in
  let tbl = mem + 3407872 in
  let out = mem + 3473408 in
  let stbuf = mem + 3477504 in
  let scr = mem + 3481600 in
  let _it = init_tbls(tbl) in
  let argc = cli_argc() in
  (argc >= 2 && eq_selftest(cli_argv_ptr(1)) != 0) ?
    // Verify CRC-32 ("123456789") == 0xCBF43926 & Adler-32 ("Wikipedia") == 0x11E60398
    let c0 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(out,0,49),1,50),2,51),3,52),4,53),5,54),6,55),7,56),8,57) in
    let crc = crc32_calc(c0, 9, scr) in
    let a0 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(out+32,0,87),1,105),2,107),3,105),4,112),5,101),6,100),7,105),8,97) in
    let adl = adler32_calc(a0, 9, scr) in
    (crc == 3421780262 && adl == 300286872 && _it == 0) ?
      let w = sys_write(1, "RASTER_PNG_DECODE_SELFTEST=PASS", 31) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
    : 1
  : (argc == 3 && eq_inspect(cli_argv_ptr(1)) != 0) ?
    let n = read_file_nofollow(cli_argv_ptr(2), png, stbuf, scr) in
    (n < 0) ?
      let w = sys_write(2, "E_READ_FAIL", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
    let rc = parse_png(png, n, meta, idat, 0, scr) in
    (rc != 0) ?
      let w = sys_write(2, "E_PNG_INVALID", 13) + sys_write_byte(2, 10) in (w >= 0) ? 3 : 3
    :
      let w1 = sys_write(1, "width=", 6) + emit_u64(rd64le(meta, 0), out, scr) in
      let w2 = sys_write(1, " height=", 8) + emit_u64(rd64le(meta, 8), out, scr) in
      let w3 = sys_write(1, " bitDepth=", 10) + emit_u64(rd64le(meta, 16), out, scr) in
      let w4 = sys_write(1, " colorType=", 11) + emit_u64(rd64le(meta, 24), out, scr) in
      let w5 = sys_write(1, " interlaced=", 12) + ((rd64le(meta, 32) != 0) ? sys_write(1, "true", 4) : sys_write(1, "false", 5)) in
      let w6 = sys_write(1, " compressedBytes=", 17) + emit_u64(rd64le(meta, 40), out, scr) in
      let w7 = sys_write(1, " bytesRead=", 11) + emit_u64(rd64le(meta, 48), out, scr) + sys_write_byte(1, 10) in
      ((w1+w2+w3+w4+w5+w6+w7) >= 0) ? 0 : 0
  : (argc >= 3 && eq_decode(cli_argv_ptr(1)) != 0) ?
    let ff = iterate(parse_dec_flags, 8, wr64le(wr64le(wr64le(wr64le(wr64le(scr + 2048, 0, argc), 8, 8), 16, 0), 24, 0), 32, 0)) in
    (rd64le(ff, 24) != 0) ?
      let w = sys_write(2, "E_BAD_DEPTH", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
    let od = rd64le(ff, 8) in
    let hex_mode = rd64le(ff, 16) in
    let n = read_file_nofollow(cli_argv_ptr(2), png, stbuf, scr) in
    (n < 0) ?
      let w = sys_write(2, "E_READ_FAIL", 11) + sys_write_byte(2, 10) in (w >= 0) ? 2 : 2
    :
    let obp = scr + 2100 in
    let rc = decode_png(png, n, od, meta, idat, infl, rgba, prev, cur, tbl + (_it & 0), hbuf, scr, obp) in
    (rc != 0) ?
      let w = sys_write(2, "E_PNG_DECODE", 12) + sys_write_byte(2, 10) in (w >= 0) ? 3 : 3
    :
    let ob = rd64le(obp, 0) in
    (hex_mode != 0) ?
      let w = out_hex(rgba, ob, out, scr) + sys_write_byte(1, 10) in (w >= 0) ? 0 : 0
    :
      let w = fx_write(1, rgba, ob) in (w >= 0) ? 0 : 0
  :
    let w = sys_write(2, "USAGE: selftest | inspect <file> | decode <file> [--depth 8|16] [--hex]", 71) + sys_write_byte(2, 10) in
    (w >= 0) ? 2 : 2;
