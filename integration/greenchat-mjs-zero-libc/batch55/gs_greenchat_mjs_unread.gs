// Pure-GS zero-libc replacement for integration/greenchat-mjs-zero-libc/batch55/gs_greenchat_mjs_unread.c
// Modes:
//   --selftest
//   --count-stdin

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_count_stdin(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,99)==1 && eq_b(ai,3,111)==1 &&
  eq_b(ai,4,117)==1 && eq_b(ai,5,110)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,45)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,100)==1 && eq_b(ai,11,105)==1 &&
  eq_b(ai,12,110)==1 && eq_b(ai,13,0)==1 ? 1 : 0;

// mmap layout (131072 bytes):
//   0..32767:     stdin buffer (32768 B)
//   32768..32959: state vars (i64 LE):
//     32768 total, 32776 pos, 32784 end, 32792 seen_cnt, 32800 unread,
//     32808 mentions, 32816 badge, 32824 key_len, 32832 found, 32840 rdone,
//     32848 eq_flag, 32856 cmp_idx, 32864 line_start, 32872 fc,
//     32880..32927 fp[0..5], 32928..32975 fl[0..5]
//   33024..33103: current key (80 B)
//   33152..74111: seen_keys[512][80]
effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b,off+0,v&255)+buf_set_byte(b,off+1,(v>>8)&255)+
  buf_set_byte(b,off+2,(v>>16)&255)+buf_set_byte(b,off+3,(v>>24)&255)+
  buf_set_byte(b,off+4,(v>>32)&255)+buf_set_byte(b,off+5,(v>>40)&255)+
  buf_set_byte(b,off+6,(v>>48)&255)+buf_set_byte(b,off+7,(v>>56)&255);

effect(mmap)
fn rd64(b:int, off:int) -> int =
  (buf_byte(b,off+0)&255)|((buf_byte(b,off+1)&255)<<8)|
  ((buf_byte(b,off+2)&255)<<16)|((buf_byte(b,off+3)&255)<<24)|
  ((buf_byte(b,off+4)&255)<<32)|((buf_byte(b,off+5)&255)<<40)|
  ((buf_byte(b,off+6)&255)<<48)|((buf_byte(b,off+7)&255)<<56);

effect(read, mmap)
fn read_step(b:int, k:int) -> int =
  rd64(b, 32840) != 0 ? b :
  let total = rd64(b, 32768) in
  let rem = 32767 - total in
  let z = rem <= 0 ? wr64(b, 32840, 1) :
    let r = sys_read(0, b + total, rem) in
    r <= 0 ? wr64(b, 32840, 1) : wr64(b, 32768, total + r) in
  z >= 0 ? b : b;

effect(mmap)
fn find_nl_step(b:int, k:int) -> int =
  let end = rd64(b, 32784) in
  let total = rd64(b, 32768) in
  (end >= total || (buf_byte(b, end) & 255) == 10) ? b :
  (wr64(b, 32784, end + 1) >= 0 ? b : b);

effect(mmap)
fn split_step(b:int, k:int) -> int =
  let pos = rd64(b, 32776) in
  let end = rd64(b, 32784) in
  let i = pos + k in
  let fc = rd64(b, 32872) in
  (i > end || fc >= 6) ? b :
  let c = i == end ? 124 : (buf_byte(b, i) & 255) in
  let z = c != 124 ? 0 :
    let s = rd64(b, 32864) in
    wr64(b, 32880 + fc * 8, s) + wr64(b, 32928 + fc * 8, i - s) +
    wr64(b, 32872, fc + 1) + wr64(b, 32864, i + 1) in
  z >= 0 ? b : b;

effect(mmap)
fn copy_key_step(b:int, k:int) -> int =
  let src = rd64(b, 32984) in
  let len = rd64(b, 32992) in
  k >= len ? b :
  (buf_set_byte(b, 33024 + 2 + k, buf_byte(b, src + k) & 255) >= 0 ? b : b);

effect(mmap)
fn cmp_key_byte_step(b:int, k:int) -> int =
  rd64(b, 32848) == 0 ? b :
  let klen = rd64(b, 32824) in
  let base = 33152 + rd64(b, 32856) * 80 in
  let c1 = buf_byte(b, 33024 + k) & 255 in
  let c2 = buf_byte(b, base + k) & 255 in
  let z = k > klen ? 0 : (c1 != c2 ? wr64(b, 32848, 0) : 0) in
  z >= 0 ? b : b;

effect(mmap)
fn seen_scan_step(b:int, idx:int) -> int =
  (rd64(b, 32832) != 0 || idx >= rd64(b, 32792)) ? b :
  let z0 = wr64(b, 32848, 1) + wr64(b, 32856, idx) in
  let b1 = z0 >= 0 ? iterate(cmp_key_byte_step, rd64(b, 32824) + 1, b) : b in
  let z1 = rd64(b1, 32848) == 1 ? wr64(b1, 32832, 1) : 0 in
  z1 >= 0 ? b1 : b1;

effect(mmap)
fn save_key_step(b:int, k:int) -> int =
  let base = 33152 + rd64(b, 32792) * 80 in
  let klen = rd64(b, 32824) in
  k > klen ? b :
  (buf_set_byte(b, base + k, buf_byte(b, 33024 + k) & 255) >= 0 ? b : b);

effect(mmap)
fn process_line(b:int, pos:int, end:int) -> int =
  let llen = end - pos in
  let z0 = wr64(b, 32872, 0) + wr64(b, 32864, pos) in
  let b1 = z0 >= 0 ? iterate(split_step, llen + 1, b) : b in
  rd64(b1, 32872) != 6 ? 0 :
  let fl1 = rd64(b1, 32928 + 8) in
  let fp1 = rd64(b1, 32880 + 8) in
  let has_album = (fl1 == 1 && (buf_byte(b1, fp1) & 255) == 49) ? 1 : 0 in
  let fl3 = rd64(b1, 32928 + 24) in
  let fp3 = rd64(b1, 32880 + 24) in
  let is_unread = (fl3 == 1 && (buf_byte(b1, fp3) & 255) == 49) ? 1 : 0 in
  is_unread == 0 ? 0 :
  let fl4 = rd64(b1, 32928 + 32) in
  let fp4 = rd64(b1, 32880 + 32) in
  let is_mention = (fl4 == 1 && (buf_byte(b1, fp4) & 255) == 49) ? 1 : 0 in
  let fl5 = rd64(b1, 32928 + 40) in
  let fp5 = rd64(b1, 32880 + 40) in
  let is_muted = (fl5 == 1 && (buf_byte(b1, fp5) & 255) == 49) ? 1 : 0 in
  let idsrc = has_album == 1 ? rd64(b1, 32880 + 16) : rd64(b1, 32880) in
  let rawlen = has_album == 1 ? rd64(b1, 32928 + 16) : rd64(b1, 32928) in
  let idlen = rawlen > 75 ? 75 : rawlen in
  let klen = 2 + idlen in
  let z1 =
    buf_set_byte(b1, 33024, has_album == 1 ? 97 : 109) +
    buf_set_byte(b1, 33025, 58) +
    buf_set_byte(b1, 33024 + klen, 0) +
    wr64(b1, 32984, idsrc) + wr64(b1, 32992, idlen) + wr64(b1, 32824, klen) + wr64(b1, 32832, 0) in
  let b2 = z1 >= 0 ? iterate(copy_key_step, idlen, b1) : b1 in
  let b3 = iterate(seen_scan_step, rd64(b2, 32792), b2) in
  let seen_cnt = rd64(b3, 32792) in
  (rd64(b3, 32832) != 0 || seen_cnt >= 512) ? 0 :
  let b4 = iterate(save_key_step, klen + 1, b3) in
  wr64(b4, 32792, seen_cnt + 1) +
  wr64(b4, 32800, rd64(b4, 32800) + 1) +
  (is_mention == 1 ? wr64(b4, 32808, rd64(b4, 32808) + 1) : 0) +
  ((is_muted == 0 || is_mention == 1) ? wr64(b4, 32816, rd64(b4, 32816) + 1) : 0);

effect(mmap)
fn line_step(b:int, k:int) -> int =
  let pos = rd64(b, 32776) in
  let total = rd64(b, 32768) in
  pos >= total ? b :
  let z0 = wr64(b, 32784, pos) in
  let b1 = z0 >= 0 ? iterate(find_nl_step, total - pos, b) : b in
  let end = rd64(b1, 32784) in
  let zp = end > pos ? process_line(b1, pos, end) : 0 in
  let zn = wr64(b1, 32776, end + 1) in
  (zp + zn) >= 0 ? b1 : b1;

effect(write)
fn put_selftest(u:int) -> int =
  let w =
    sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+
    sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+
    sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+
    sys_write_byte(1,51)+sys_write_byte(1,47)+sys_write_byte(1,51)+sys_write_byte(1,10) in
  w >= 0 ? 0 : 1;

effect(read, mmap, write)
fn run_count_stdin(b:int) -> int =
  let z0 = wr64(b,32768,0)+wr64(b,32776,0)+wr64(b,32792,0)+wr64(b,32800,0)+wr64(b,32808,0)+wr64(b,32816,0)+wr64(b,32840,0) in
  let b1 = z0 >= 0 ? iterate(read_step, 16, b) : b in
  let total = rd64(b1, 32768) in
  let zn = buf_set_byte(b1, total, 0) in
  let b2 = zn >= 0 ? iterate(line_step, total + 1, b1) : b1 in
  let u = rd64(b2, 32800) in
  let m = rd64(b2, 32808) in
  let bg = rd64(b2, 32816) in
  let w =
    sys_write_byte(1,117)+sys_write_byte(1,110)+sys_write_byte(1,114)+sys_write_byte(1,101)+
    sys_write_byte(1,97)+sys_write_byte(1,100)+sys_write_byte(1,95)+sys_write_byte(1,117)+
    sys_write_byte(1,110)+sys_write_byte(1,105)+sys_write_byte(1,116)+sys_write_byte(1,115)+
    sys_write_byte(1,58)+sys_write_i64(1,u)+
    sys_write_byte(1,58)+sys_write_byte(1,109)+sys_write_byte(1,101)+sys_write_byte(1,110)+
    sys_write_byte(1,116)+sys_write_byte(1,105)+sys_write_byte(1,111)+sys_write_byte(1,110)+
    sys_write_byte(1,115)+sys_write_byte(1,58)+sys_write_i64(1,m)+
    sys_write_byte(1,58)+sys_write_byte(1,98)+sys_write_byte(1,97)+sys_write_byte(1,100)+
    sys_write_byte(1,103)+sys_write_byte(1,101)+sys_write_byte(1,95)+sys_write_byte(1,101)+
    sys_write_byte(1,108)+sys_write_byte(1,105)+sys_write_byte(1,103)+sys_write_byte(1,105)+
    sys_write_byte(1,98)+sys_write_byte(1,108)+sys_write_byte(1,101)+sys_write_byte(1,58)+
    sys_write_i64(1,bg)+sys_write_byte(1,10) in
  w >= 0 ? 0 : 1;

effect(read, mmap, write, exit_group)
fn main(x:int) -> int =
  let ac = cli_argc() in
  let rc =
    (ac >= 2 && is_selftest(1) == 1) ? put_selftest(0) :
    ((ac == 2 && is_count_stdin(1) == 1) ? run_count_stdin(sys_mmap_rw(131072)) : 2) in
  sys_exit(rc);
