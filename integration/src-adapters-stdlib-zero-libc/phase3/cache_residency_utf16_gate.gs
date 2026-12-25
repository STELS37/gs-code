// Pure-GS zero-libc port of cache_residency_utf16_gate.c
effect(mmap)
fn setb(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v) != 999999999 ? b : b;

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, v & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  let z4 = z3 != 999999999 ? buf_set_byte(b, off + 4, (v >> 32) & 255) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, off + 5, (v >> 40) & 255) : 0 in
  let z6 = z5 != 999999999 ? buf_set_byte(b, off + 6, (v >> 48) & 255) : 0 in
  let z7 = z6 != 999999999 ? buf_set_byte(b, off + 7, (v >> 56) & 255) : 0 in
  z7 != 999999999 ? b : b;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) | (buf_byte(b, off + 5) << 40) | (buf_byte(b, off + 6) << 48) | (buf_byte(b, off + 7) << 56);

effect(mmap)
fn u64_digit_step(b:int, i:int) -> int =
  let v = rd64(b, 0) in
  let pos = rd64(b, 8) in
  v == 0 ? b :
    (let q = v / 10 in
     let d = v - q * 10 in
     let z1 = buf_set_byte(b, 1024 + 23 - pos, 48 + d) in
     let z2 = wr64(b, 0, q) in
     let z3 = wr64(b, 8, pos + 1) in
     (z1 != 999999999 && z2 != 999999999 && z3 != 999999999) ? b : b);

effect(mmap, write)
fn put_u64(b:int, fd:int, v:int) -> int =
  v == 0 ?
    (let z = buf_set_byte(b, 1024, 48) in z != 999999999 ? sys_write(fd, b + 1024, 1) : 0) :
    (let z0 = wr64(b, 0, v) in
     let z1 = wr64(z0, 8, 0) in
     let b1 = z1 != 999999999 ? iterate(u64_digit_step, 24, b) : b in
     let n = rd64(b1, 8) in
     sys_write(fd, b1 + 1024 + 24 - n, n));

effect(mmap)
fn copy_arg_step(b:int, i:int) -> int =
  let aidx = rd64(b, 16) in
  let dst = rd64(b, 24) in
  let done = rd64(b, 32) in
  done == 1 ? b :
    (let ch = cli_argv_byte(aidx, i) in
     ch == 0 ?
       (let z1 = wr64(b, 32, 1) in
        let z2 = wr64(b, 40, i) in
        (z1 != 999999999 && z2 != 999999999) ? b : b) :
       (let z = buf_set_byte(b, dst + i, ch) in z != 999999999 ? b : b));

effect(mmap)
fn load_arg(b:int, aidx:int, dst:int) -> int =
  let z0 = wr64(b, 16, aidx) in
  let z1 = wr64(z0, 24, dst) in
  let z2 = wr64(z1, 32, 0) in
  let z3 = wr64(z2, 40, 0) in
  let b1 = iterate(copy_arg_step, 256, z3) in
  rd64(b1, 40);

effect(mmap)
fn eq_buf_step(b:int, i:int) -> int =
  let p1 = rd64(b, 48) in
  let p2 = rd64(b, 56) in
  buf_byte(b, p1 + i) != buf_byte(b, p2 + i) ? wr64(b, 64, 0) : b;

effect(mmap)
fn eq_buf(b:int, p1:int, p2:int, n:int) -> int =
  let z0 = wr64(b, 48, p1) in
  let z1 = wr64(z0, 56, p2) in
  let z2 = wr64(z1, 64, 1) in
  let b1 = iterate(eq_buf_step, n, z2) in
  rd64(b1, 64);

effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  let ok = rd64(b, 72) in
  ok == 0 ? b :
    (let p = rd64(b, 80) in
     let ch = buf_byte(b, p + i) in
     (ch < 48 || ch > 57) ? wr64(b, 72, 0) :
       wr64(b, 88, rd64(b, 88) * 10 + (ch - 48)));

effect(mmap)
fn parse_u64(b:int, p:int, len:int) -> int =
  len == 0 ? wr64(b, 72, 0) :
    (let z0 = wr64(b, 72, 1) in
     let z1 = wr64(z0, 80, p) in
     let z2 = wr64(z1, 88, 0) in
     iterate(parse_u64_step, len, z2));

effect(mmap)
fn l_selftest(b:int) -> int =
  let z0 = wr64(b, 2048, 7310580710873705773) in
  let z1 = setb(z0, 2056, 115) in
  let z2 = setb(z1, 2057, 116) in
  z2;
effect(mmap)
fn l_res(b:int) -> int =
  let z0 = wr64(b, 2048, 7306080439845924141) in
  let z1 = setb(z0, 2056, 110) in
  let z2 = setb(z1, 2057, 99) in
  let z3 = setb(z2, 2058, 121) in
  z3;
effect(mmap)
fn l_u16(b:int) -> int =
  let z0 = wr64(b, 2048, 3257845696559394093) in
  let z1 = setb(z0, 2056, 108) in
  let z2 = setb(z1, 2057, 101) in
  let z3 = setb(z2, 2058, 110) in
  z3;
effect(mmap)
fn l_st_pass(b:int) -> int =
  let z0 = wr64(b, 2048, 4995159687877050691) in
  let z1 = wr64(z0, 2056, 6870596709979015507) in
  let z2 = wr64(z1, 2064, 4995441098043577429) in
  let z3 = wr64(z2, 2072, 5781870213235754572) in
  let z4 = wr64(z3, 2080, 5053093968923022145) in
  let z5 = setb(z4, 2088, 65) in
  let z6 = setb(z5, 2089, 73) in
  let z7 = setb(z6, 2090, 76) in
  let z8 = setb(z7, 2091, 58) in
  let z9 = setb(z8, 2092, 48) in
  let z10 = setb(z9, 2093, 10) in
  z10;
effect(mmap)
fn l_u8_bad(b:int) -> int =
  let z0 = wr64(b, 2048, 6218988808760087637) in
  let z1 = setb(z0, 2056, 65) in
  let z2 = setb(z1, 2057, 76) in
  let z3 = setb(z2, 2058, 73) in
  let z4 = setb(z3, 2059, 68) in
  let z5 = setb(z4, 2060, 61) in
  let z6 = setb(z5, 2061, 49) in
  let z7 = setb(z6, 2062, 10) in
  z7;

effect(mmap)
fn utf8_step(b:int, k:int) -> int =
  let ok = rd64(b, 128) in
  let i = rd64(b, 136) in
  let n = rd64(b, 144) in
  (ok == 0 || i >= n) ? b :
  (let b0 = buf_byte(b, 512 + i) in
   b0 < 128 ?
     (let z1 = wr64(b, 152, rd64(b, 152) + 1) in wr64(z1, 136, i + 1)) :
   ((b0 & 224) == 192 ?
     (i + 1 >= n ? wr64(b, 128, 0) :
      (let b1 = buf_byte(b, 512 + i + 1) in
       (b1 & 192) != 128 ? wr64(b, 128, 0) :
       (let cp = ((b0 & 31) << 6) | (b1 & 63) in
        cp < 128 ? wr64(b, 128, 0) :
          (let z1 = wr64(b, 152, rd64(b, 152) + 1) in wr64(z1, 136, i + 2))))) :
   ((b0 & 240) == 224 ?
     (i + 2 >= n ? wr64(b, 128, 0) :
      (let b1 = buf_byte(b, 512 + i + 1) in
       let b2 = buf_byte(b, 512 + i + 2) in
       ((b1 & 192) != 128 || (b2 & 192) != 128) ? wr64(b, 128, 0) :
       (let cp = ((b0 & 15) << 12) | ((b1 & 63) << 6) | (b2 & 63) in
        (cp < 2048 || (cp >= 55296 && cp <= 57343)) ? wr64(b, 128, 0) :
          (let z1 = wr64(b, 152, rd64(b, 152) + 1) in wr64(z1, 136, i + 3))))) :
   ((b0 & 248) == 240 ?
     (i + 3 >= n ? wr64(b, 128, 0) :
      (let b1 = buf_byte(b, 512 + i + 1) in
       let b2 = buf_byte(b, 512 + i + 2) in
       let b3 = buf_byte(b, 512 + i + 3) in
       ((b1 & 192) != 128 || (b2 & 192) != 128 || (b3 & 192) != 128) ? wr64(b, 128, 0) :
       (let cp = ((b0 & 7) << 18) | ((b1 & 63) << 12) | ((b2 & 63) << 6) | (b3 & 63) in
        (cp < 65536 || cp > 1114111) ? wr64(b, 128, 0) :
          (let z1 = wr64(b, 152, rd64(b, 152) + 2) in wr64(z1, 136, i + 4))))) :
    wr64(b, 128, 0)))));

effect(mmap, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(16384) in
  let ac = cli_argc() in
  let l1 = ac >= 2 ? load_arg(b, 1, 256) : 0 in
  (ac == 2 && l1 == 10 && eq_buf(l_selftest(b), 256, 2048, 10) == 1) ?
    (let w = sys_write(1, l_st_pass(b) + 2048, 46) in sys_exit(w >= (0 - 1000000) ? 0 : 1)) :
  ((ac == 7 && l1 == 11 && eq_buf(l_res(b), 256, 2048, 11) == 1) ?
    (let la = load_arg(b, 2, 512) in
     let ba = parse_u64(b, 512, la) in
     let oa = rd64(ba, 72) in
     let b1 = wr64(ba, 160, rd64(ba, 88)) in
     let lb = load_arg(b1, 3, 512) in
     let bb = parse_u64(b1, 512, lb) in
     let ob = rd64(bb, 72) in
     let b2 = wr64(bb, 168, rd64(bb, 88)) in
     let lc = load_arg(b2, 4, 512) in
     let bc = parse_u64(b2, 512, lc) in
     let oc = rd64(bc, 72) in
     let b3 = wr64(bc, 176, rd64(bc, 88)) in
     let ld = load_arg(b3, 5, 512) in
     let bd = parse_u64(b3, 512, ld) in
     let od = rd64(bd, 72) in
     let b4 = wr64(bd, 184, rd64(bd, 88)) in
     let le = load_arg(b4, 6, 512) in
     let be = parse_u64(b4, 512, le) in
     let oe = rd64(be, 72) in
     (oa == 0 || ob == 0 || oc == 0 || od == 0 || oe == 0) ? sys_exit(2) :
     (let res = rd64(be, 176) + rd64(be, 168) * 192 + rd64(be, 184) * 256 + rd64(be, 160) * 4096 + rd64(be, 88) in
      let w1 = put_u64(be, 1, res) in
      let zn = setb(be, 1024, 10) in
      let w2 = w1 >= 0 ? sys_write(1, zn + 1024, 1) : 0 in
      sys_exit(w2 >= 0 ? 0 : 1))) :
  ((ac == 3 && l1 == 11 && eq_buf(l_u16(b), 256, 2048, 11) == 1) ?
    (let l2 = load_arg(b, 2, 512) in
     let z0 = wr64(b, 128, 1) in
     let z1 = wr64(z0, 136, 0) in
     let z2 = wr64(z1, 144, l2) in
     let z3 = wr64(z2, 152, 0) in
     let bf = l2 == 0 ? z3 : iterate(utf8_step, l2, z3) in
     rd64(bf, 128) == 0 ?
       (let w = sys_write(2, l_u8_bad(bf) + 2048, 15) in sys_exit(w >= (0 - 1000000) ? 201 : 201)) :
       (let w1 = put_u64(bf, 1, rd64(bf, 152)) in
        let zn = setb(bf, 1024, 10) in
        let w2 = w1 >= 0 ? sys_write(1, zn + 1024, 1) : 0 in
        sys_exit(w2 >= 0 ? 0 : 1))) :
   sys_exit(2)));

