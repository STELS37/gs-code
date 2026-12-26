// integration/multiarch-seccomp-gate/aarch64_kernel_61_runner.gs
// Pure-GS Zero-Libc ARM64 Linux 6.12.107 Kernel SIGSYS 61/61 Verifier & ttyAMA0 Runner
// CLI:
//   mode=0 (default): self-test 61/61 \r\n + \r\r\n parser (positive + negative tamper) -> A64_61_RUNNER_OK
//   mode=1: read raw ttyAMA0 QEMU console from stdin, strip \r, verify P0..P60 statuses -> A64_61_RUNNER_OK

fn r61_sb(b:int, off:int, v:int) -> int = buf_set_byte(b, off, v & 255);
fn r61_gb(b:int, off:int) -> int = buf_byte(b, off) & 255;

fn r61_put64(b:int, slot:int, v:int) -> int =
  let o = slot * 8 in
  let s = r61_sb(b, o, v) + r61_sb(b, o + 1, v >> 8) + r61_sb(b, o + 2, v >> 16) + r61_sb(b, o + 3, v >> 24) +
          r61_sb(b, o + 4, v >> 32) + r61_sb(b, o + 5, v >> 40) + r61_sb(b, o + 6, v >> 48) + r61_sb(b, o + 7, v >> 56) in
  s & 0;

fn r61_get64(b:int, slot:int) -> int =
  let o = slot * 8 in
  r61_gb(b, o) + (r61_gb(b, o + 1) << 8) + (r61_gb(b, o + 2) << 16) + (r61_gb(b, o + 3) << 24) +
  (r61_gb(b, o + 4) << 32) + (r61_gb(b, o + 5) << 40) + (r61_gb(b, o + 6) << 48) + (r61_gb(b, o + 7) << 56);

fn r61_exp_status(idx:int) -> int =
  (idx >= 4 && idx <= 8) ? 31 :
  (idx == 10 || idx == 11 || idx == 13 || idx == 14 || idx == 16 || idx == 19 || idx == 21 || idx == 23) ? 31 :
  (idx == 26 || idx == 28 || idx == 30 || idx == 32 || idx == 34 || idx == 36 || idx == 38) ? 31 :
  (idx == 41 || idx == 43 || idx == 45 || idx == 47 || idx == 49 || idx == 51 || idx == 52) ? 31 :
  (idx == 55 || idx == 56 || idx == 59 || idx == 60) ? 31 : 0;

fn r61_hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) : (0 - 1);

fn r61_parse_u32_hex(b:int, off:int) -> int =
  let h0 = r61_hex_val(r61_gb(b, off)) in
  let h1 = r61_hex_val(r61_gb(b, off + 1)) in
  let h2 = r61_hex_val(r61_gb(b, off + 2)) in
  let h3 = r61_hex_val(r61_gb(b, off + 3)) in
  let h4 = r61_hex_val(r61_gb(b, off + 4)) in
  let h5 = r61_hex_val(r61_gb(b, off + 5)) in
  let h6 = r61_hex_val(r61_gb(b, off + 6)) in
  let h7 = r61_hex_val(r61_gb(b, off + 7)) in
  (h0 < 0 || h1 < 0 || h2 < 0 || h3 < 0 || h4 < 0 || h5 < 0 || h6 < 0 || h7 < 0) ? (0 - 1) :
  (((((((h0 * 16 + h1) * 16 + h2) * 16 + h3) * 16 + h4) * 16 + h5) * 16 + h6) * 16 + h7);

fn r61_check_line(b:int, off:int, len:int) -> int =
  (len == 11 && r61_gb(b, off) == 80 && r61_gb(b, off + 2) == 58) ? (
    let d0 = r61_gb(b, off + 1) - 48 in
    let st = r61_parse_u32_hex(b, off + 3) in
    (d0 >= 0 && d0 <= 9 && st >= 0) ? (d0 * 2 + (st == r61_exp_status(d0) ? 1 : 0)) : (0 - 1)
  ) :
  (len == 12 && r61_gb(b, off) == 80 && r61_gb(b, off + 3) == 58) ? (
    let d0 = r61_gb(b, off + 1) - 48 in
    let d1 = r61_gb(b, off + 2) - 48 in
    let idx = d0 * 10 + d1 in
    let st = r61_parse_u32_hex(b, off + 4) in
    (d0 >= 0 && d0 <= 9 && d1 >= 0 && d1 <= 9 && idx >= 0 && idx < 61 && st >= 0) ?
      (idx * 2 + (st == r61_exp_status(idx) ? 1 : 0)) : (0 - 1)
  ) : (0 - 1);

fn r61_zero_step(acc:int, i:int, st:int) -> int =
  let _w = r61_sb(r61_get64(st, 2), i, 0) in acc + (_w & 0);

fn r61_strip_cr_step(acc:int, i:int, st:int) -> int =
  let c = r61_gb(r61_get64(st, 0), i) in
  c == 13 ? acc :
  let _w = r61_sb(r61_get64(st, 1), acc, c) in
  acc + 1 + (_w & 0);

fn r61_scan_step(acc:int, i:int, st:int) -> int =
  let clen = r61_get64(st, 3) in
  let clean = r61_get64(st, 1) in
  (i == clen || r61_gb(clean, i) == 10) ? (
    let r = r61_check_line(clean, acc, i - acc) in
    let _m = r >= 0 ? ((r & 1) == 1 ? r61_sb(r61_get64(st, 2), r >> 1, 1) : r61_sb(r61_get64(st, 2), r >> 1, 2)) : 0 in
    i + 1 + (_m & 0)
  ) : acc;

fn r61_count_step(acc:int, i:int, st:int) -> int =
  acc + (r61_gb(r61_get64(st, 2), i) == 1 ? 1 : 0);

fn r61_verify_buf(st:int, rlen:int) -> int =
  let _z = iterate(r61_zero_step, 64, 0, st) in
  let clen = iterate(r61_strip_cr_step, rlen, 0, st) in
  let _sc = r61_put64(st, 3, clen) in
  let _s = iterate(r61_scan_step, clen + 1, 0, st) in
  iterate(r61_count_step, 61, 0, st) + ((_z + _sc + _s) & 0);

fn r61_put_hex_digit(b:int, off:int, v:int) -> int =
  let d = v & 15 in
  r61_sb(b, off, d < 10 ? 48 + d : 87 + d);

fn r61_synth_step(acc:int, idx:int, st:int) -> int =
  let b = r61_get64(st, 0) in
  let tamper_idx = r61_get64(st, 4) in
  let exp = r61_exp_status(idx) in
  let sv = (idx == tamper_idx) ? (exp == 31 ? 0 : 31) : exp in
  let _0 = r61_sb(b, acc, 80) in
  let o1 = idx < 10 ? (
    let _d = r61_sb(b, acc + 1, 48 + idx) in acc + 2 + (_d & 0)
  ) : (
    let _d0 = r61_sb(b, acc + 1, 48 + (idx / 10)) in
    let _d1 = r61_sb(b, acc + 2, 48 + (idx - (idx / 10) * 10)) in
    acc + 3 + ((_d0 + _d1) & 0)
  ) in
  let _c = r61_sb(b, o1, 58) in
  let _h = r61_put_hex_digit(b, o1 + 1, 0) + r61_put_hex_digit(b, o1 + 2, 0) +
           r61_put_hex_digit(b, o1 + 3, 0) + r61_put_hex_digit(b, o1 + 4, 0) +
           r61_put_hex_digit(b, o1 + 5, 0) + r61_put_hex_digit(b, o1 + 6, 0) +
           r61_put_hex_digit(b, o1 + 7, sv >> 4) + r61_put_hex_digit(b, o1 + 8, sv) in
  let _e = r61_sb(b, o1 + 9, 13) + r61_sb(b, o1 + 10, 13) + r61_sb(b, o1 + 11, 10) in
  o1 + 12 + ((_0 + _c + _h + _e) & 0);

effect(fs_ro)
fn r61_read_step(acc:int, i:int, st:int) -> int =
  r61_get64(st, 5) != 0 ? acc :
  acc >= 4095 ? (let _e = r61_put64(st, 5, 1) in acc + (_e & 0)) :
  let n = sys_read(0, r61_get64(st, 0) + acc, 4095 - acc) in
  n <= 0 ? (let _e = r61_put64(st, 5, 1) in acc + (_e & 0)) : (acc + n + (i & 0));

fn r61_write_ok(b:int) -> int =
  let _s = r61_sb(b, 0, 65) + r61_sb(b, 1, 54) + r61_sb(b, 2, 52) + r61_sb(b, 3, 95) +
           r61_sb(b, 4, 54) + r61_sb(b, 5, 49) + r61_sb(b, 6, 95) + r61_sb(b, 7, 82) +
           r61_sb(b, 8, 85) + r61_sb(b, 9, 78) + r61_sb(b, 10, 78) + r61_sb(b, 11, 69) +
           r61_sb(b, 12, 82) + r61_sb(b, 13, 95) + r61_sb(b, 14, 79) + r61_sb(b, 15, 75) +
           r61_sb(b, 16, 10) in
  17 + (_s & 0);

fn r61_parse_mode() -> int =
  cli_argc() < 2 ? 0 : (cli_argv_byte(1, 0) - 48);

effect(fs_ro, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  let outb = mem + 8320 in
  let st = mem + 8448 in
  let _i = r61_put64(st, 0, mem) + r61_put64(st, 1, mem + 4096) +
           r61_put64(st, 2, mem + 8192) + r61_put64(st, 3, 0) +
           r61_put64(st, 4, 999) + r61_put64(st, 5, 0) in
  let mode = r61_parse_mode() + ((argc_dummy - argc_dummy) + (_i & 0)) in
  mode == 1 ? (
    let n = iterate(r61_read_step, 16, 0, st) in
    let pass = r61_verify_buf(st, n) in
    pass == 61 ? (
      let olen = r61_write_ok(outb) in
      let _w = sys_write(1, outb, olen) in 0
    ) : (20 + (pass & 63))
  ) : (
    let _t0 = r61_put64(st, 4, 999) in
    let n_pos = iterate(r61_synth_step, 61, 0, st) in
    let p_pos = r61_verify_buf(st, n_pos) in
    let _t1 = r61_put64(st, 4, 55) in
    let n_neg = iterate(r61_synth_step, 61, 0, st) in
    let p_neg = r61_verify_buf(st, n_neg) in
    (p_pos == 61 && p_neg == 60 && ((_t0 + _t1) & 0) == 0) ? (
      let olen = r61_write_ok(outb) in
      let _w = sys_write(1, outb, olen) in 0
    ) : 41
  );
