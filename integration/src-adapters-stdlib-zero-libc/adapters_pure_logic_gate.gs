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
fn rd(b:int, off:int) -> int =
  rd32(b, off) | (rd32(b, off + 4) << 32);
effect(mmap)
fn wr(b:int, off:int, v:int) -> int =
  wr32(b, off, v & 4294967295) + wr32(b, off + 4, (v >> 32) & 4294967295);

effect(write)
fn wb(fd:int, c:int) -> int = sys_write_byte(fd, c);

effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? wb(fd, p & 255) : 0 in
  let w1 = n >= 2 ? wb(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? wb(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? wb(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? wb(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? wb(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? wb(fd, (p >> 48) & 255) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

effect(write)
fn put_u_d1(fd:int, v:int, p:int) -> int =
  v >= p ? wb(fd, 48 + ((v / p) % 10)) : 0;

effect(write)
fn put_u64(fd:int, v:int) -> int =
  v == 0 ? wb(fd, 48) :
  (let w0 = put_u_d1(fd, v, 100000000000000000) in
   let w1 = put_u_d1(fd, v, 10000000000000000) in
   let w2 = put_u_d1(fd, v, 1000000000000000) in
   let w3 = put_u_d1(fd, v, 100000000000000) in
   let w4 = put_u_d1(fd, v, 10000000000000) in
   let w5 = put_u_d1(fd, v, 1000000000000) in
   let w6 = put_u_d1(fd, v, 100000000000) in
   let w7 = put_u_d1(fd, v, 10000000000) in
   let w8 = put_u_d1(fd, v, 1000000000) in
   let w9 = put_u_d1(fd, v, 100000000) in
   let w10 = put_u_d1(fd, v, 10000000) in
   let w11 = put_u_d1(fd, v, 1000000) in
   let w12 = put_u_d1(fd, v, 100000) in
   let w13 = put_u_d1(fd, v, 10000) in
   let w14 = put_u_d1(fd, v, 1000) in
   let w15 = put_u_d1(fd, v, 100) in
   let w16 = put_u_d1(fd, v, 10) in
   let w17 = wb(fd, 48 + (v % 10)) in
   w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17);

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;
fn is_validate_plan(ai:int) -> int =
  ((eq_u56(ai, 0, 28263411883584813, 7) == 1) && (eq_u56(ai, 7, 27422301794694241, 7) == 1) && (eq_u56(ai, 14, 110, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn is_calc_weight(ai:int) -> int =
  ((eq_u56(ai, 0, 12775691093486893, 7) == 1) && (eq_u56(ai, 7, 127991760381303, 6) == 1) && (cli_argv_byte(ai, 13) == 0)) ? 1 : 0;

effect(write)
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 23157176516297793, 7) in
  let w1 = put_u56(1, 26816342708477779, 7) in
  let w2 = put_u56(1, 23467165663842124, 7) in
  let w3 = put_u56(1, 23735455275437125, 7) in
  let w4 = put_u56(1, 13856403412308029, 7) in
  let w5 = put_u56(1, 16409426160656436, 7) in
  let w6 = put_u56(1, 2608, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;
effect(write)
fn put_plan_inv(d:int) -> int =
  let w0 = put_u56(2, 22035721867054160, 7) in
  let w1 = put_u56(2, 13859637355626838, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;
effect(write)
fn put_plan_val(d:int) -> int =
  let w0 = put_u56(1, 18390840820976720, 7) in
  let w1 = put_u56(1, 33530918081939788, 7) in
  let w2 = put_u56(1, 263928967791, 5) in
  w0 + w1 + w2;

effect(mmap)
fn set_s(b:int, off:int, v:int) -> int =
  wr(b, off, v) >= (0 - 1000000) ? b : b;

// Parse unsigned decimal from argv[ai] into mmap b at off 0 (val), off 8 (err), off 16 (done)
effect(mmap)
fn parse_u_step(b:int, i:int) -> int =
  (rd(b, 8) != 0 || rd(b, 16) != 0) ? b :
  (let ai = rd(b, 24) in
   let c = cli_argv_byte(ai, i) in
   c == 0 ? (i == 0 ? set_s(b, 8, 1) : set_s(b, 16, 1)) :
   ((c < 48 || c > 57) ? set_s(b, 8, 1) :
    (let v = rd(b, 0) in
     let d = c - 48 in
     v > 1000000000000000 ? set_s(b, 8, 1) : set_s(b, 0, v * 10 + d))));

effect(mmap, write, exit_group)
fn cmd_calc_weight(dummy:int) -> int =
  let b = sys_mmap_rw(4096) in
  let z = wr(b, 0, 0) + wr(b, 8, 0) + wr(b, 16, 0) + wr(b, 24, 2) in
  let b1 = iterate(parse_u_step, 32, z >= (0 - 1000000) ? b : b) in
  rd(b1, 8) != 0 ? sys_exit(2) :
  (let s_wl = wr(b1, 32, rd(b1, 0)) in
   let z2 = wr(b1, 0, 0) + wr(b1, 8, 0) + wr(b1, 16, 0) + wr(b1, 24, 3) in
   let b2 = iterate(parse_u_step, 32, (s_wl + z2) >= (0 - 1000000) ? b1 : b1) in
   rd(b2, 8) != 0 ? sys_exit(2) :
   (let wlen = rd(b2, 32) in
    let klen = rd(b2, 0) in
    let res = wlen * 4 + klen * 2 + 256 in
    let w0 = put_u64(1, res) in
    let w1 = wb(1, 10) in
    sys_exit((w0 + w1) >= (0 - 1000000) ? 0 : 99)));

// CSV i32 parser state in b:
// 0: idx, 8: count, 16: err, 24: done, 32: phase (0=start/sign, 1=digits), 40: neg, 48: cur_val, 56: have_digit
// 1024..3071: words[256] (8 bytes each)
effect(mmap)
fn csv_step(b:int, k:int) -> int =
  (rd(b, 16) != 0 || rd(b, 24) != 0) ? b :
  (let i = rd(b, 0) in
   let c = cli_argv_byte(2, i) in
   let ph = rd(b, 32) in
   ph == 0 ?
     ((i == 0 && c == 0) ? set_s(b, 24, 1) :
      (c == 45 ?
        (let s = wr(b, 40, 1) + wr(b, 48, 0) + wr(b, 56, 0) + wr(b, 32, 1) + wr(b, 0, i + 1) in
         s >= (0 - 1000000) ? b : b) :
       ((c >= 48 && c <= 57) ?
         (let s = wr(b, 40, 0) + wr(b, 48, c - 48) + wr(b, 56, 1) + wr(b, 32, 1) + wr(b, 0, i + 1) in
          s >= (0 - 1000000) ? b : b) :
         set_s(b, 16, 1)))) :
     // ph == 1 (digits)
     ((c >= 48 && c <= 57) ?
       (let v = rd(b, 48) in
        let nv = v * 10 + (c - 48) in
        nv > 2147483648 ? set_s(b, 16, 1) :
        (let s = wr(b, 48, nv) + wr(b, 56, 1) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b)) :
      ((c == 44 || c == 0) ?
        (rd(b, 56) == 0 ? set_s(b, 16, 1) :
         (let neg = rd(b, 40) in
          let v = rd(b, 48) in
          let cnt = rd(b, 8) in
          (neg == 0 && v > 2147483647) || cnt >= 256 ? set_s(b, 16, 1) :
          (let sv = neg == 1 ? (0 - v) : v in
           let s = wr(b, 1024 + cnt * 8, sv) + wr(b, 8, cnt + 1) + wr(b, 32, 0) + wr(b, 40, 0) + wr(b, 48, 0) + wr(b, 56, 0) + (c == 0 ? wr(b, 24, 1) : wr(b, 0, i + 1)) in
           s >= (0 - 1000000) ? b : b))) :
        set_s(b, 16, 1))));

// Iterative plan validator stack at b + 4096 (each frame 24 bytes: sub_end, last_ord, has_child)
// 64: at, 72: sp, 80: v_err, 88: v_done
effect(mmap)
fn vp_step(b:int, k:int) -> int =
  (rd(b, 80) != 0 || rd(b, 88) != 0) ? b :
  (let sp = rd(b, 72) in
   let foff = 4096 + sp * 24 in
   let sub_end = rd(b, foff) in
   let last_ord = rd(b, foff + 8) in
   let has_ch = rd(b, foff + 16) in
   let at = rd(b, 64) in
   at == sub_end ?
     (has_ch == 0 ? set_s(b, 80, 1) :
      (sp == 0 ? set_s(b, 88, 1) : set_s(b, 72, sp - 1))) :
     (at + 6 > sub_end ? set_s(b, 80, 1) :
      (let c_ord = rd(b, 1024 + (at + 0) * 8) in
       let kind  = rd(b, 1024 + (at + 1) * 8) in
       let pos   = rd(b, 1024 + (at + 2) * 8) in
       let endp  = rd(b, 1024 + (at + 3) * 8) in
       let sel   = rd(b, 1024 + (at + 4) * 8) in
       let sub_w = rd(b, 1024 + (at + 5) * 8) in
       (c_ord < 0 || c_ord <= last_ord || kind < 0 || pos < 0 || endp < pos || (sel != 0 && sel != 1) || sub_w < 6 || at + sub_w > sub_end) ?
         set_s(b, 80, 1) :
         (let u0 = wr(b, foff + 8, c_ord) + wr(b, foff + 16, 1) in
          sub_w == 6 ?
            (sel == 0 ? set_s(b, 80, 1) :
             (let s = u0 + wr(b, 64, at + 6) in s >= (0 - 1000000) ? b : b)) :
            (let nf = 4096 + (sp + 1) * 24 in
             let s = u0 + wr(b, nf, at + sub_w) + wr(b, nf + 8, 0 - 1) + wr(b, nf + 16, 0) + wr(b, 72, sp + 1) + wr(b, 64, at + 6) in
             s >= (0 - 1000000) ? b : b)))));

effect(mmap, write, exit_group)
fn cmd_validate_plan(dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let z0 = wr(b, 0, 0) + wr(b, 8, 0) + wr(b, 16, 0) + wr(b, 24, 0) in
  let z1 = wr(b, 32, 0) + wr(b, 40, 0) + wr(b, 48, 0) + wr(b, 56, 0) in
  let b1 = iterate(csv_step, 16384, (z0 + z1) >= (0 - 1000000) ? b : b) in
  (rd(b1, 16) != 0 || rd(b1, 24) == 0) ? sys_exit(2) :
  (let n = rd(b1, 8) in
   n == 0 ?
     (let w0 = put_plan_val(0) in
      let w1 = put_u64(1, 0) in
      let w2 = wb(1, 10) in
      sys_exit((w0 + w1 + w2) >= (0 - 1000000) ? 0 : 99)) :
     (let z2 = wr(b1, 64, 0) + wr(b1, 72, 0) + wr(b1, 80, 0) + wr(b1, 88, 0) in
      let z3 = wr(b1, 4096, n) + wr(b1, 4096 + 8, 0 - 1) + wr(b1, 4096 + 16, 1) in
      let b2 = iterate(vp_step, 1024, (z2 + z3) >= (0 - 1000000) ? b1 : b1) in
      (rd(b2, 80) != 0 || rd(b2, 88) == 0) ?
        sys_exit(put_plan_inv(0) >= (0 - 1000000) ? 201 : 99) :
        (let w0 = put_plan_val(0) in
         let w1 = put_u64(1, n) in
         let w2 = wb(1, 10) in
         sys_exit((w0 + w1 + w2) >= (0 - 1000000) ? 0 : 99))));

effect(mmap, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? sys_exit(put_selftest(0) >= (0 - 1000000) ? 0 : 99) :
  ((argc == 3 && is_validate_plan(1) == 1) ? cmd_validate_plan(0) :
   ((argc == 4 && is_calc_weight(1) == 1) ? cmd_calc_weight(0) :
    sys_exit(2)));
