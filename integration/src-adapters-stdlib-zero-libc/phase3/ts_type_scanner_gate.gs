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
fn is_check_bal(ai:int) -> int =
  ((eq_u56(ai, 0, 30227109702217005, 7) == 1) && (eq_u56(ai, 7, 27987387403559469, 7) == 1) && (eq_u56(ai, 14, 25701, 2) == 1) && (cli_argv_byte(ai, 16) == 0)) ? 1 : 0;
fn is_count_unions(ai:int) -> int =
  ((eq_u56(ai, 0, 32772547957435693, 7) == 1) && (eq_u56(ai, 7, 32491047110997293, 7) == 1) && (cli_argv_byte(ai, 14) == 0)) ? 1 : 0;

effect(write)
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 19510117990880084, 7) in
  let w1 = put_u56(1, 19507871402382175, 7) in
  let w2 = put_u56(1, 23721191438245714, 7) in
  let w3 = put_u56(1, 23434235949110085, 7) in
  let w4 = put_u56(1, 18372977614731859, 7) in
  let w5 = put_u56(1, 43758799945, 5) in
  w0 + w1 + w2 + w3 + w4 + w5;
effect(write)
fn put_bal0(d:int) -> int =
  let w0 = put_u56(2, 19495776775061826, 7) in
  let w1 = put_u56(2, 170933572, 4) in
  w0 + w1;
effect(write)
fn put_bal1(d:int) -> int =
  let w0 = put_u56(1, 19495776775061826, 7) in
  let w1 = put_u56(1, 29676321884945732, 7) in
  let w2 = put_u56(1, 1030975087, 4) in
  w0 + w1 + w2;

// Layout in mmap buf b:
// 0: idx, 8: pipes, 16: sp, 24: err, 32: done, 40: mode, 48: esc, 56: tdepth, 64: tq, 72: len
// 256..383: delimiter stack[128]
// 1024..65535: copied input bytes

fn closing_for(ch:int) -> int =
  ch == 40 ? 41 : (ch == 91 ? 93 : (ch == 123 ? 125 : 62));
fn is_open_d(ch:int) -> int =
  (ch == 40 || ch == 91 || ch == 123 || ch == 60) ? 1 : 0;
fn is_close_d(ch:int) -> int =
  (ch == 41 || ch == 93 || ch == 125 || ch == 62) ? 1 : 0;

effect(mmap)
fn load_argv_step(b:int, i:int) -> int =
  rd(b, 32) != 0 ? b :
  (let c = cli_argv_byte(2, i) in
   c == 0 ? (wr(b, 32, 1) >= (0 - 1000000) ? b : b) :
   (let s = buf_set_byte(b, 1024 + i, c) + wr(b, 72, i + 1) in
    s >= (0 - 1000000) ? b : b));

effect(mmap)
fn set_s(b:int, off:int, v:int) -> int =
  wr(b, off, v) >= (0 - 1000000) ? b : b;

effect(mmap)
fn scan_step(b:int, k:int) -> int =
  (rd(b, 24) != 0 || rd(b, 32) != 0) ? b :
  (let i = rd(b, 0) in
   let n = rd(b, 72) in
   i >= n ? set_s(b, 32, 1) :
   (let ch = buf_byte(b, 1024 + i) & 255 in
    let nxt = (i + 1 < n) ? (buf_byte(b, 1024 + i + 1) & 255) : 0 in
    let mode = rd(b, 40) in
    let esc = rd(b, 48) in
    mode == 1 ?
      ((ch == 10 || ch == 13) ?
        (let s = wr(b, 40, 0) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b) :
        set_s(b, 0, i + 1)) :
    (mode == 2 ?
      (i + 1 >= n ? set_s(b, 24, 1) :
        ((ch == 42 && nxt == 47) ?
          (let s = wr(b, 40, 0) + wr(b, 0, i + 2) in s >= (0 - 1000000) ? b : b) :
          set_s(b, 0, i + 1))) :
    (mode == 3 ?
      (esc == 1 ?
        (let s = wr(b, 48, 0) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b) :
        (ch == 92 ? (let s = wr(b, 0, i + 2) in s >= (0 - 1000000) ? b : b) :
         (ch == 39 ? (let s = wr(b, 40, 0) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b) :
          set_s(b, 0, i + 1)))) :
    (mode == 4 ?
      (ch == 92 ? set_s(b, 0, i + 2) :
       (ch == 34 ? (let s = wr(b, 40, 0) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b) :
        set_s(b, 0, i + 1))) :
    (mode == 5 ?
      (ch == 92 ? set_s(b, 0, i + 2) :
       ((ch == 36 && nxt == 123) ?
         (let s = wr(b, 40, 6) + wr(b, 56, 1) + wr(b, 64, 0) + wr(b, 0, i + 2) in s >= (0 - 1000000) ? b : b) :
        (ch == 96 ? (let s = wr(b, 40, 0) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b) :
         set_s(b, 0, i + 1)))) :
    (mode == 6 ?
      (let tq = rd(b, 64) in
       tq != 0 ?
         (ch == 92 ? set_s(b, 0, i + 2) :
          (ch == tq ? (let s = wr(b, 64, 0) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b) :
           set_s(b, 0, i + 1))) :
         (ch == 92 ? set_s(b, 0, i + 2) :
          ((ch == 34 || ch == 39) ?
            (let s = wr(b, 64, ch) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b) :
           (ch == 123 ?
             (let s = wr(b, 56, rd(b, 56) + 1) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b) :
            (ch == 125 ?
              (let td = rd(b, 56) - 1 in
               let s = (td == 0 ? wr(b, 40, 5) : 0) + wr(b, 56, td) + wr(b, 0, i + 1) in
               s >= (0 - 1000000) ? b : b) :
              set_s(b, 0, i + 1)))))) :
    // mode == 0 (normal)
    ((ch == 47 && nxt == 47) ? (let s = wr(b, 40, 1) + wr(b, 0, i + 2) in s >= (0 - 1000000) ? b : b) :
     ((ch == 47 && nxt == 42) ? (let s = wr(b, 40, 2) + wr(b, 0, i + 2) in s >= (0 - 1000000) ? b : b) :
      (ch == 39 ? (let s = wr(b, 40, 3) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b) :
       (ch == 34 ? (let s = wr(b, 40, 4) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b) :
        (ch == 96 ? (let s = wr(b, 40, 5) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b) :
         ((ch == 61 && nxt == 62) ? set_s(b, 0, i + 2) :
          (is_open_d(ch) == 1 ?
            (let sp = rd(b, 16) in
             sp >= 128 ? set_s(b, 24, 1) :
             (let s = buf_set_byte(b, 256 + sp, closing_for(ch)) + wr(b, 16, sp + 1) + wr(b, 0, i + 1) in
              s >= (0 - 1000000) ? b : b)) :
           (is_close_d(ch) == 1 ?
             (let sp = rd(b, 16) in
              (sp <= 0 || (buf_byte(b, 256 + sp - 1) & 255) != ch) ? set_s(b, 24, 1) :
              (let s = wr(b, 16, sp - 1) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b)) :
            ((ch == 124 && rd(b, 16) == 0) ?
              (let s = wr(b, 8, rd(b, 8) + 1) + wr(b, 0, i + 1) in s >= (0 - 1000000) ? b : b) :
              set_s(b, 0, i + 1)))))))))))))))));

effect(mmap, write, exit_group)
fn run_scan(is_count:int) -> int =
  let b = sys_mmap_rw(65536) in
  let z0 = wr(b, 0, 0) + wr(b, 8, 0) + wr(b, 16, 0) + wr(b, 24, 0) + wr(b, 32, 0) in
  let z1 = wr(b, 40, 0) + wr(b, 48, 0) + wr(b, 56, 0) + wr(b, 64, 0) + wr(b, 72, 0) in
  let b1 = iterate(load_argv_step, 16384, (z0 + z1) >= (0 - 1000000) ? b : b) in
  let b2 = wr(b1, 32, 0) >= (0 - 1000000) ? b1 : b1 in
  let b3 = iterate(scan_step, 16384, b2) in
  let err = rd(b3, 24) in
  let mode = rd(b3, 40) in
  let sp = rd(b3, 16) in
  let n = rd(b3, 72) in
  let bad = (err != 0 || sp != 0 || mode >= 2) ? 1 : 0 in
  bad == 1 ? sys_exit(put_bal0(0) >= (0 - 1000000) ? 201 : 99) :
  (let unions = (n == 0) ? 0 : (rd(b3, 8) + 1) in
   is_count == 1 ?
     (let w0 = put_u64(1, unions) in
      let w1 = wb(1, 10) in
      sys_exit((w0 + w1) >= (0 - 1000000) ? 0 : 99)) :
     (let w0 = put_bal1(0) in
      let w1 = put_u64(1, unions) in
      let w2 = wb(1, 10) in
      sys_exit((w0 + w1 + w2) >= (0 - 1000000) ? 0 : 99)));

effect(mmap, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? sys_exit(put_selftest(0) >= (0 - 1000000) ? 0 : 99) :
  ((argc == 3 && is_check_bal(1) == 1) ? run_scan(0) :
   ((argc == 3 && is_count_unions(1) == 1) ? run_scan(1) :
    sys_exit(2)));
