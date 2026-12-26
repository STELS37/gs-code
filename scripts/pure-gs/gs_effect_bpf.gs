// Pure-GS zero-libc static effect(...) checker & seccomp-BPF synthesizer (zero recursion).
// Usage: gs_effect_bpf.elf <--check|--emit-bpf-hex> <src.gs> [entry_fn]
//        gs_effect_bpf.elf --emit-bpf-bin <src.gs> <out.bpf> [entry_fn]

effect(pure) fn rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

effect(pure) fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + rd_u32(b, off + 4) * 4294967296;

fn wr_u16(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  w0 + w1;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let w2 = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let w3 = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  w0 + w1 + w2 + w3;

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

fn is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

fn is_alnum(c:int) -> int =
  (is_alpha(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

fn pow2(e:int) -> int =
  e == 0 ? 1 : e == 1 ? 2 : e == 2 ? 4 : e == 3 ? 8 :
  e == 4 ? 16 : e == 5 ? 32 : e == 6 ? 64 : e == 7 ? 128 :
  e == 8 ? 256 : e == 9 ? 512 : e == 10 ? 1024 : e == 11 ? 2048 :
  e == 12 ? 4096 : e == 13 ? 8192 : e == 14 ? 16384 : e == 15 ? 32768 :
  e == 16 ? 65536 : e == 17 ? 131072 : e == 18 ? 262144 : e == 19 ? 524288 :
  e == 20 ? 1048576 : e == 21 ? 2097152 : e == 22 ? 4194304 : e == 23 ? 8388608 :
  e == 24 ? 16777216 : e == 25 ? 33554432 : e == 26 ? 67108864 : e == 27 ? 134217728 :
  e == 28 ? 268435456 : e == 29 ? 536870912 : e == 30 ? 1073741824 : 2147483648;

fn or_u32_step(acc:int, i:int, b:int) -> int =
  let a = rd_u32(b, 440) in
  let c = rd_u32(b, 444) in
  let p = pow2(i) in
  (((a / p) % 2) == 1 || ((c / p) % 2) == 1) ? (acc + p) : acc;

fn or_u32(b:int, a:int, c:int) -> int =
  let u0 = wr_u32(b, 440, a) in
  let u1 = wr_u32(b, 444, c) in
  iterate(or_u32_step, 24 + (u0 + u1) * 0, 0, b);

effect(mmap)
fn cstr_len(p:int) -> int =
  let r = bslice_find_u8(p, 0, 4096, 0) in
  r < 0 ? 4096 : r;

effect(write, mmap)
fn wr_cstr(fd:int, p:int) -> int =
  sys_write(fd, p, cstr_len(p));

// Scanners on input @ b+65536
fn skip_ws_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = rd_u32(b, 448) in
  (p < e && is_ws(buf_byte(b, 65536 + p)) == 1) ? (p + 1) : (1048576 + p);

effect(pure) fn skip_ws(b:int, p:int, e:int) -> int =
  let u = wr_u32(b, 448, e) in
  (iterate(skip_ws_step, (e > p ? e - p : 0) + u * 0, p, b)) % 1048576;

fn trim_end_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let e = acc % 1048576 in
  done == 1 ? acc :
  let s = rd_u32(b, 448) in
  (e > s && is_ws(buf_byte(b, 65536 + e - 1)) == 1) ? (e - 1) : (1048576 + e);

fn trim_end_ws(b:int, s:int, e:int) -> int =
  let u = wr_u32(b, 448, s) in
  (iterate(trim_end_step, (e > s ? e - s : 0) + u * 0, e, b)) % 1048576;

fn skip_ident_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = rd_u32(b, 448) in
  (p < e && is_alnum(buf_byte(b, 65536 + p)) == 1) ? (p + 1) : (1048576 + p);

fn skip_ident(b:int, p:int, e:int) -> int =
  let u = wr_u32(b, 448, e) in
  (iterate(skip_ident_step, (e > p ? e - p : 0) + u * 0, p, b)) % 1048576;

fn find_ch_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = rd_u32(b, 448) in
  let ch = rd_u32(b, 452) in
  p >= e ? (1048576 + e) :
  buf_byte(b, 65536 + p) == ch ? (1048576 + p) : (p + 1);

effect(pure) fn find_char(b:int, p:int, e:int, ch:int) -> int =
  p >= e ? e :
  let u0 = wr_u32(b, 448, e) in
  let u1 = wr_u32(b, 452, ch) in
  (iterate(find_ch_step, (e - p) + (u0 + u1) * 0, p, b)) % 1048576;

fn strip_cmt_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let e = rd_u32(b, 448) in
  (p + 1 >= e) ? (1048576 + e) :
  (buf_byte(b, 65536 + p) == 47 && buf_byte(b, 65536 + p + 1) == 47) ? (1048576 + p) : (p + 1);

fn strip_cmt(b:int, s:int, e:int) -> int =
  s >= e ? e :
  let u = wr_u32(b, 448, e) in
  (iterate(strip_cmt_step, (e - s) + u * 0, s, b)) % 1048576;

// Compare input slice [s..e) with string literal cstr p
fn eq_lit_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let s = rd_u32(b, 448) in
  let p = rd_u32(b, 452) in
  buf_byte(b, 65536 + s + k) == buf_byte(p, k) ? 1 : 0;

effect(mmap)
fn eq_lit(b:int, s:int, e:int, p:int) -> int =
  let n = cstr_len(p) in
  (e - s) != n ? 0 :
  let u0 = wr_u32(b, 448, s) in
  let u1 = wr_u32(b, 452, p) in
  iterate(eq_lit_step, n + (u0 + u1) * 0, 1, b);

effect(mmap)
fn match_mode_id(mp:int) -> int =
  let n = cstr_len(mp) in
  (n == 7 && buf_byte(mp, 0) == 45 && buf_byte(mp, 1) == 45 && buf_byte(mp, 2) == 99 && buf_byte(mp, 3) == 104 && buf_byte(mp, 4) == 101 && buf_byte(mp, 5) == 99 && buf_byte(mp, 6) == 107) ? 0 :
  (n == 14 && buf_byte(mp, 0) == 45 && buf_byte(mp, 1) == 45 && buf_byte(mp, 2) == 101 && buf_byte(mp, 11) == 104 && buf_byte(mp, 12) == 101 && buf_byte(mp, 13) == 120) ? 1 :
  (n == 14 && buf_byte(mp, 0) == 45 && buf_byte(mp, 1) == 45 && buf_byte(mp, 2) == 101 && buf_byte(mp, 11) == 98 && buf_byte(mp, 12) == 105 && buf_byte(mp, 13) == 110) ? 2 : (0 - 1);

// Compare two arbitrary buffer slices using scratch 448=off_a, 452=off_b
fn eq_buf_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let oa = rd_u32(b, 448) in
  let ob = rd_u32(b, 452) in
  buf_byte(b, oa + k) == buf_byte(b, ob + k) ? 1 : 0;

fn tbl_lookup_step(acc:int, i:int, b:int) -> int =
  acc < 512 ? acc :
  let tbl = rd_u32(b, 460) in
  let len = rd_u32(b, 456) in
  let off = tbl + i * 64 in
  buf_byte(b, off + len) != 0 ? acc :
  let u = wr_u32(b, 452, off) in
  let m = iterate(eq_buf_step, len + u * 0, 1, b) in
  m == 1 ? i : acc;

effect(pure) fn tbl_lookup_src(b:int, tbl:int, cnt:int, src_s:int, src_l:int) -> int =
  cnt <= 0 ? (0 - 1) :
  let u0 = wr_u32(b, 448, 65536 + src_s) in
  let u1 = wr_u32(b, 452, tbl) in
  let u2 = wr_u32(b, 456, src_l) in
  let u3 = wr_u32(b, 460, tbl) in
  let r = iterate(tbl_lookup_step, cnt + (u0 + u1 + u2 + u3) * 0, 512, b) in
  r == 512 ? (0 - 1) : r;

fn copy_from_src_step(acc:int, k:int, b:int) -> int =
  let dst = rd_u32(b, 448) in
  let src = rd_u32(b, 452) in
  let w = buf_set_byte(b, dst + k, buf_byte(b, 65536 + src + k)) in
  acc + w * 0;

effect(pure) fn tbl_add_src(b:int, tbl:int, cnt:int, max_cnt:int, s:int, l:int) -> int =
  let cl = l > 63 ? 63 : l in
  cnt >= max_cnt ? cnt :
  let off = tbl + cnt * 64 in
  let u0 = wr_u32(b, 448, off) in
  let u1 = wr_u32(b, 452, s) in
  let cp = iterate(copy_from_src_step, cl + (u0 + u1) * 0, 0, b) in
  let tz = buf_set_byte(b, off + cl, 0) in
  cnt + 1 + (cp + tz) * 0;

fn tbl_lookup_abs_step(acc:int, i:int, b:int) -> int =
  acc < 512 ? acc :
  let tbl = rd_u32(b, 460) in
  let len = rd_u32(b, 456) in
  let off = tbl + i * 64 in
  buf_byte(b, off + len) != 0 ? acc :
  let u = wr_u32(b, 452, off) in
  let m = iterate(eq_buf_step, len + u * 0, 1, b) in
  m == 1 ? i : acc;

fn tbl_lookup_abs(b:int, tbl:int, cnt:int, qoff:int, qlen:int) -> int =
  cnt <= 0 ? (0 - 1) :
  let u0 = wr_u32(b, 448, qoff) in
  let u1 = wr_u32(b, 456, qlen) in
  let u2 = wr_u32(b, 460, tbl) in
  let r = iterate(tbl_lookup_abs_step, cnt + (u0 + u1 + u2) * 0, 512, b) in
  r == 512 ? (0 - 1) : r;

// Effect name -> canonical bit index:
//   -2 = pure/exit/exit_group (valid, no non-pure bit)
//   -1 = unknown effect (error)
//   0..21 = bit index
effect(pure) fn b_at(b:int, s:int, k:int) -> int = buf_byte(b, 65536 + s + k);

fn is_tok2(b:int, s:int, n:int, c0:int, c1:int) -> int =
  (n == 2 && b_at(b, s, 0) == c0 && b_at(b, s, 1) == c1) ? 1 : 0;

fn is_tok3(b:int, s:int, n:int, c0:int, c1:int, c2:int) -> int =
  (n == 3 && b_at(b, s, 0) == c0 && b_at(b, s, 1) == c1 && b_at(b, s, 2) == c2) ? 1 : 0;

fn is_tok4(b:int, s:int, n:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (n == 4 && b_at(b, s, 0) == c0 && b_at(b, s, 1) == c1 && b_at(b, s, 2) == c2 && b_at(b, s, 3) == c3) ? 1 : 0;

effect(pure) fn eff_name_to_bit(b:int, s:int, e:int) -> int =
  let n = e - s in
  let c0 = n > 0 ? b_at(b, s, 0) : 0 in
  let c1 = n > 1 ? b_at(b, s, 1) : 0 in
  let c2 = n > 2 ? b_at(b, s, 2) : 0 in
  let cl = n > 0 ? b_at(b, s, n - 1) : 0 in
  // pure, exit, exit_group -> -2
  (n == 4 && c0 == 112 && c1 == 117 && c2 == 114 && cl == 101) ? (0 - 2) :
  (n == 4 && c0 == 101 && c1 == 120 && c2 == 105 && cl == 116) ? (0 - 2) :
  (n == 10 && c0 == 101 && c1 == 120 && c2 == 105 && b_at(b, s, 4) == 95 && cl == 112) ? (0 - 2) :
  // stdin(0), stdout(1)
  (n == 5 && c0 == 115 && c1 == 116 && c2 == 100 && cl == 110) ? 0 :
  (n == 6 && c0 == 115 && c1 == 116 && c2 == 100 && cl == 116) ? 1 :
  // fs_read/fs_ro(2), fs_write/fs_rw(3)
  (n == 7 && c0 == 102 && c1 == 115 && c2 == 95 && b_at(b, s, 3) == 114 && cl == 100) ? 2 :
  (n == 5 && c0 == 102 && c1 == 115 && c2 == 95 && b_at(b, s, 3) == 114 && cl == 111) ? 2 :
  (n == 8 && c0 == 102 && c1 == 115 && c2 == 95 && b_at(b, s, 3) == 119 && cl == 101) ? 3 :
  (n == 5 && c0 == 102 && c1 == 115 && c2 == 95 && b_at(b, s, 3) == 114 && cl == 119) ? 3 :
  // clock/time(4), mem(5), net_unix/net_tcp(6)
  (n == 5 && c0 == 99 && c1 == 108 && c2 == 111 && cl == 107) ? 4 :
  (n == 4 && c0 == 116 && c1 == 105 && c2 == 109 && cl == 101) ? 4 :
  (n == 3 && c0 == 109 && c1 == 101 && c2 == 109) ? 5 :
  (n == 8 && c0 == 110 && c1 == 101 && c2 == 116 && b_at(b, s, 4) == 117 && cl == 120) ? 6 :
  (n == 7 && c0 == 110 && c1 == 101 && c2 == 116 && b_at(b, s, 4) == 116 && cl == 112) ? 6 :
  // raw syscalls: close(7), fstat(8), lseek(9), mmap(10), munmap(11), brk(12)
  (n == 5 && c0 == 99 && c1 == 108 && c2 == 111 && cl == 101) ? 7 :
  (n == 5 && c0 == 102 && c1 == 115 && c2 == 116 && cl == 116) ? 8 :
  (n == 5 && c0 == 108 && c1 == 115 && c2 == 101 && cl == 107) ? 9 :
  (n == 4 && c0 == 109 && c1 == 109 && c2 == 97 && cl == 112) ? 10 :
  (n == 6 && c0 == 109 && c1 == 117 && c2 == 110 && cl == 112) ? 11 :
  (n == 3 && c0 == 98 && c1 == 114 && c2 == 107) ? 12 :
  // socket(13), connect(14), sendto(15), recvfrom(16), fsync(17), openat(18)
  (n == 6 && c0 == 115 && c1 == 111 && c2 == 99 && cl == 116) ? 13 :
  (n == 7 && c0 == 99 && c1 == 111 && c2 == 110 && cl == 116) ? 14 :
  (n == 6 && c0 == 115 && c1 == 101 && c2 == 110 && cl == 111) ? 15 :
  (n == 8 && c0 == 114 && c1 == 101 && c2 == 99 && cl == 109) ? 16 :
  (n == 5 && c0 == 102 && c1 == 115 && c2 == 121 && cl == 99) ? 17 :
  (n == 6 && c0 == 111 && c1 == 112 && c2 == 101 && cl == 116) ? 18 :
  // read(19), write(20), clock_gettime(21)
  (n == 4 && c0 == 114 && c1 == 101 && c2 == 97 && cl == 100) ? 19 :
  (n == 5 && c0 == 119 && c1 == 114 && c2 == 105 && cl == 101) ? 20 :
  (n == 13 && c0 == 99 && c1 == 108 && c2 == 111 && b_at(b, s, 6) == 103 && cl == 101) ? 21 :
  (0 - 1);

effect(write)
fn wr_eff_name_fd(fd:int, bit:int) -> int =
  bit == 0 ? sys_write(fd, "stdin", 5) :
  bit == 1 ? sys_write(fd, "stdout", 6) :
  bit == 2 ? sys_write(fd, "fs_read", 7) :
  bit == 3 ? sys_write(fd, "fs_write", 8) :
  bit == 4 ? sys_write(fd, "clock", 5) :
  bit == 5 ? sys_write(fd, "mem", 3) :
  bit == 6 ? sys_write(fd, "net_unix", 8) :
  bit == 7 ? sys_write(fd, "close", 5) :
  bit == 8 ? sys_write(fd, "fstat", 5) :
  bit == 9 ? sys_write(fd, "lseek", 5) :
  bit == 10 ? sys_write(fd, "mmap", 4) :
  bit == 11 ? sys_write(fd, "munmap", 6) :
  bit == 12 ? sys_write(fd, "brk", 3) :
  bit == 13 ? sys_write(fd, "socket", 6) :
  bit == 14 ? sys_write(fd, "connect", 7) :
  bit == 15 ? sys_write(fd, "sendto", 6) :
  bit == 16 ? sys_write(fd, "recvfrom", 8) :
  bit == 17 ? sys_write(fd, "fsync", 5) :
  bit == 18 ? sys_write(fd, "openat", 6) :
  bit == 19 ? sys_write(fd, "read", 4) :
  bit == 20 ? sys_write(fd, "write", 5) :
  sys_write(fd, "clock_gettime", 13);

fn register_eff_bit(b:int, bit:int) -> int =
  let seen = buf_byte(b, 960 + bit) in
  seen == 1 ? 0 :
  let n = rd_u32(b, 296) in
  let ws = buf_set_byte(b, 960 + bit, 1) in
  let wo = buf_set_byte(b, 896 + n, bit) in
  wr_u32(b, 296, n + 1) + (ws + wo) * 0;

// Parse comma-separated effect list in [s..e), returns bitmask or -1 on unknown effect
fn parse_eff_tok_step(acc:int, k:int, b:int) -> int =
  let done = acc / 16777216 in
  done == 1 ? acc :
  let p = rd_u32(b, 464) in
  let e = rd_u32(b, 468) in
  p >= e ? (16777216 + (acc % 16777216)) :
  let c = find_char(b, p, e, 44) in
  let ts = skip_ws(b, p, c) in
  let te = trim_end_ws(b, ts, c) in
  let np = wr_u32(b, 464, c < e ? c + 1 : e) in
  ts >= te ? ((acc % 16777216) + np * 0) :
  let bit = eff_name_to_bit(b, ts, te) in
  bit == (0 - 1) ? (16777216 + 8388608 + ts * 0 + np * 0) :
  bit == (0 - 2) ? ((acc % 16777216) + np * 0) :
  let reg = register_eff_bit(b, bit) in
  let nm = or_u32(b, acc % 16777216, pow2(bit)) in
  nm + (reg + np) * 0;

fn parse_eff_list(b:int, s:int, e:int) -> int =
  let u0 = wr_u32(b, 464, s) in
  let u1 = wr_u32(b, 468, e) in
  let r = iterate(parse_eff_tok_step, 32 + (u0 + u1) * 0, 0, b) in
  let v = r % 16777216 in
  v >= 8388608 ? (0 - 1) : v;

effect(write, exit_group)
fn die_code(code:int) -> int =
  let w0 = sys_write(2, "GS_EFFECT_ERROR: ", 17) in
  let w1 =
    code == 1 ? sys_write(2, "missing source file\n", 20) :
    code == 2 ? sys_write(2, "failed to read source file\n", 27) :
    code == 3 ? sys_write(2, "unknown effect\n", 15) :
    code == 4 ? sys_write(2, "no functions found\n", 19) :
    sys_write(2, "unknown entry function\n", 23) in
  sys_exit((w0 + w1) >= 0 ? 1 : 1);

effect(write, exit_group)
fn die_unknown_eff(b:int, s:int, e:int) -> int =
  let w0 = sys_write(2, "GS_EFFECT_ERROR: unknown effect\n", 32) in
  sys_exit((w0 + b + s + e) >= 0 ? 1 : 1);

// Line parser state:
//   260 = cur_fn (256 if none)
//   264 = pending_eff mask
//   268 = has_pending (0/1)
//   272 = fn_count
//   280 = scan pos
//   284 = error flag (0/1)
fn process_line(b:int, s:int, e:int) -> int =
  let ce = trim_end_ws(b, s, strip_cmt(b, s, e)) in
  let cs = skip_ws(b, s, ce) in
  cs >= ce ? 0 :
  // Check if starts with "effect"
  (ce - cs >= 6 && b_at(b, cs, 0) == 101 && b_at(b, cs, 1) == 102 && b_at(b, cs, 2) == 102 && b_at(b, cs, 3) == 101 && b_at(b, cs, 4) == 99 && b_at(b, cs, 5) == 116 && is_alnum(buf_byte(b, 65536 + cs + 6)) == 0) ? (
    let p1 = skip_ws(b, cs + 6, ce) in
    (p1 < ce && buf_byte(b, 65536 + p1) == 40) ? (
      let p2 = find_char(b, p1 + 1, ce, 41) in
      p2 < ce ? (
        let mask = parse_eff_list(b, p1 + 1, p2) in
        mask < 0 ? wr_u32(b, 284, 1) :
        let p3 = skip_ws(b, p2 + 1, ce) in
        p3 >= ce ? (
          wr_u32(b, 264, mask) + wr_u32(b, 268, 1)
        ) : (
          (ce - p3 >= 3 && b_at(b, p3, 0) == 102 && b_at(b, p3, 1) == 110 && is_ws(buf_byte(b, 65536 + p3 + 2)) == 1) ? (
            let p4 = skip_ws(b, p3 + 2, ce) in
            let p5 = skip_ident(b, p4, ce) in
            let p6 = skip_ws(b, p5, ce) in
            (p5 > p4 && p6 < ce && buf_byte(b, 65536 + p6) == 40) ? (
              let fcnt = rd_u32(b, 272) in
              let ncnt = tbl_add_src(b, 4096, fcnt, 256, p4, p5 - p4) in
              let we = wr_u32(b, 22528 + fcnt * 4, mask) in
              let eq = find_char(b, p6, ce, 61) in
              let bs = eq < ce ? eq + 1 : ce in
              let ws0 = wr_u32(b, 20480 + fcnt * 4, bs) in
              let ws1 = wr_u32(b, 21504 + fcnt * 4, ce) in
              let wc = wr_u32(b, 260, fcnt) in
              let wf = wr_u32(b, 272, ncnt) in
              let wp = wr_u32(b, 268, 0) in
              (we + ws0 + ws1 + wc + wf + wp) * 0
            ) : 0
          ) : 0
        )
      ) : 0
    ) : 0
  ) :
  // Check if starts with "fn "
  (ce - cs >= 3 && b_at(b, cs, 0) == 102 && b_at(b, cs, 1) == 110 && is_ws(buf_byte(b, 65536 + cs + 2)) == 1) ? (
    let p4 = skip_ws(b, cs + 2, ce) in
    let p5 = skip_ident(b, p4, ce) in
    let p6 = skip_ws(b, p5, ce) in
    (p5 > p4 && p6 < ce && buf_byte(b, 65536 + p6) == 40) ? (
      let fcnt = rd_u32(b, 272) in
      let ncnt = tbl_add_src(b, 4096, fcnt, 256, p4, p5 - p4) in
      let mask = rd_u32(b, 268) == 1 ? rd_u32(b, 264) : 0 in
      let we = wr_u32(b, 22528 + fcnt * 4, mask) in
      let eq = find_char(b, p6, ce, 61) in
      let bs = eq < ce ? eq + 1 : ce in
      let ws0 = wr_u32(b, 20480 + fcnt * 4, bs) in
      let ws1 = wr_u32(b, 21504 + fcnt * 4, ce) in
      let wc = wr_u32(b, 260, fcnt) in
      let wf = wr_u32(b, 272, ncnt) in
      let wp = wr_u32(b, 268, 0) in
      (we + ws0 + ws1 + wc + wf + wp) * 0
    ) : 0
  ) : (
    let cf = rd_u32(b, 260) in
    cf < 256 ? wr_u32(b, 21504 + cf * 4, ce) * 0 : 0
  );

fn lines_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  done == 1 ? acc :
  rd_u32(b, 284) == 1 ? (1048576 + 0) :
  let sz = rd_u32(b, 256) in
  let p = rd_u32(b, 280) in
  p >= sz ? (1048576 + p) :
  let nl = find_char(b, p, sz, 10) in
  let pl = process_line(b, p, nl) in
  let np = wr_u32(b, 280, nl < sz ? nl + 1 : sz) in
  (pl + np) * 0;

// Call graph scanner: for each fn i, find identifier(...) inside [body_start..body_end)
fn add_edge(b:int, u:int, v:int) -> int =
  u == v ? 0 :
  let ec = rd_u32(b, 276) in
  ec >= 4096 ? 0 :
  let w = wr_u32(b, 25600 + ec * 4, u * 65536 + v) in
  wr_u32(b, 276, ec + 1) + w * 0;

fn scan_body_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  done == 1 ? acc :
  let p = rd_u32(b, 464) in
  let e = rd_u32(b, 468) in
  let fi = rd_u32(b, 472) in
  p >= e ? (1048576 + 0) :
  is_alpha(buf_byte(b, 65536 + p)) == 0 ? wr_u32(b, 464, p + 1) * 0 :
  let p1 = skip_ident(b, p, e) in
  let p2 = skip_ws(b, p1, e) in
  let ae = (p2 < e && buf_byte(b, 65536 + p2) == 40) ? (
    let ti = tbl_lookup_src(b, 4096, rd_u32(b, 272), p, p1 - p) in
    ti >= 0 ? add_edge(b, fi, ti) : 0
  ) : 0 in
  wr_u32(b, 464, p1) * 0 + ae * 0;

fn scan_fn_calls_step(acc:int, fi:int, b:int) -> int =
  let bs = rd_u32(b, 20480 + fi * 4) in
  let be = rd_u32(b, 21504 + fi * 4) in
  bs >= be ? acc :
  let u0 = wr_u32(b, 464, bs) in
  let u1 = wr_u32(b, 468, be) in
  let u2 = wr_u32(b, 472, fi) in
  let r = iterate(scan_body_step, (be - bs) + (u0 + u1 + u2) * 0, 0, b) in
  acc + r * 0;

fn copy_eff_step(acc:int, fi:int, b:int) -> int =
  wr_u32(b, 23552 + fi * 4, rd_u32(b, 22528 + fi * 4)) * 0 + acc;

fn prop_edge_step(acc:int, ei:int, b:int) -> int =
  let ev = rd_u32(b, 25600 + ei * 4) in
  let u = ev / 65536 in
  let v = ev % 65536 in
  let ru = rd_u32(b, 23552 + u * 4) in
  let rv = rd_u32(b, 23552 + v * 4) in
  let nr = or_u32(b, ru, rv) in
  nr != ru ? wr_u32(b, 23552 + u * 4, nr) * 0 + 1 : acc;

fn prop_pass(acc:int, pass:int, b:int) -> int =
  let ec = rd_u32(b, 276) in
  iterate(prop_edge_step, ec, acc, b);

// Check violations: if (req_eff[u] & ~decl_eff[u]) != 0
fn find_viol_bit_step(acc:int, bit:int, b:int) -> int =
  acc < 32 ? acc :
  let p = pow2(bit) in
  let req = rd_u32(b, 448) in
  let decl = rd_u32(b, 452) in
  ((req / p) % 2 == 1 && (decl / p) % 2 == 0) ? bit : acc;

fn find_viol_step(acc:int, u:int, b:int) -> int =
  acc < 512 ? acc :
  let req = rd_u32(b, 23552 + u * 4) in
  let decl = rd_u32(b, 22528 + u * 4) in
  req == decl ? acc :
  let u0 = wr_u32(b, 448, req) in
  let u1 = wr_u32(b, 452, decl) in
  let vb = iterate(find_viol_bit_step, 22 + (u0 + u1) * 0, 32, b) in
  vb < 32 ? (u * 32 + vb) : acc;

effect(write, mmap)
fn wr_entry_fd(fd:int, b:int, off:int) -> int =
  let r = bslice_find_u8(b + off, 0, 64, 0) in
  let l = r < 0 ? 64 : r in
  sys_write(fd, b + off, l);

effect(write, exit_group, mmap)
fn emit_violation(b:int, code:int) -> int =
  let u = code / 32 in
  let bit = code % 32 in
  let w0 = sys_write(2, "GS_EFFECT_ERROR: effect violation: fn ", 38) in
  let w1 = wr_entry_fd(2, b, 4096 + u * 64) in
  let w2 = sys_write(2, " transitively requires effect '", 31) in
  let w3 = wr_eff_name_fd(2, bit) in
  let w4 = sys_write(2, "' not declared in its effect(...) annotation\n", 45) in
  sys_exit((w0 + w1 + w2 + w3 + w4) >= 0 ? 1 : 1);

// Add syscall number to sc_seen[sc]
fn mark_sc(b:int, sc:int) -> int =
  buf_set_byte(b, 544 + sc, 1) * 0;

fn add_eff_syscalls(b:int, bit:int) -> int =
  bit == 0 ? mark_sc(b, 0) :
  bit == 1 ? mark_sc(b, 1) :
  bit == 2 ? (mark_sc(b, 0) + mark_sc(b, 3) + mark_sc(b, 5) + mark_sc(b, 8) + mark_sc(b, 257)) :
  bit == 3 ? (mark_sc(b, 1) + mark_sc(b, 3) + mark_sc(b, 5) + mark_sc(b, 74) + mark_sc(b, 257)) :
  bit == 4 ? mark_sc(b, 228) :
  bit == 5 ? (mark_sc(b, 9) + mark_sc(b, 11) + mark_sc(b, 12)) :
  bit == 6 ? (mark_sc(b, 3) + mark_sc(b, 41) + mark_sc(b, 42) + mark_sc(b, 44) + mark_sc(b, 45)) :
  bit == 7 ? mark_sc(b, 3) :
  bit == 8 ? mark_sc(b, 5) :
  bit == 9 ? mark_sc(b, 8) :
  bit == 10 ? mark_sc(b, 9) :
  bit == 11 ? mark_sc(b, 11) :
  bit == 12 ? mark_sc(b, 12) :
  bit == 13 ? mark_sc(b, 41) :
  bit == 14 ? mark_sc(b, 42) :
  bit == 15 ? mark_sc(b, 44) :
  bit == 16 ? mark_sc(b, 45) :
  bit == 17 ? mark_sc(b, 74) :
  bit == 18 ? mark_sc(b, 257) :
  bit == 19 ? mark_sc(b, 0) :
  bit == 20 ? mark_sc(b, 1) :
  mark_sc(b, 228);

fn collect_eff_sc_step(acc:int, idx:int, b:int) -> int =
  let bit = buf_byte(b, 896 + idx) in
  let mask = rd_u32(b, 448) in
  let p = pow2(bit) in
  (mask / p) % 2 == 1 ? (add_eff_syscalls(b, bit) + acc) : acc;

fn collect_sc_list_step(acc:int, sc:int, b:int) -> int =
  buf_byte(b, 544 + sc) == 1 ? (
    wr_u16(b, 480 + acc * 2, sc) * 0 + acc + 1
  ) : acc;

effect(write)
fn wr_eff_summary_step(acc:int, idx:int, b:int) -> int =
  let bit = buf_byte(b, 896 + idx) in
  let mask = rd_u32(b, 448) in
  let p = pow2(bit) in
  (mask / p) % 2 == 0 ? acc :
  let w0 = acc > 0 ? sys_write(1, ",", 1) : 0 in
  let w1 = wr_eff_name_fd(1, bit) in
  acc + 1 + (w0 + w1) * 0;

effect(write)
fn wr_i64_fd(fd:int, b:int, v:int) -> int =
  let d4 = v % 10 in
  let v3 = v / 10 in
  let d3 = v3 % 10 in
  let v2 = v3 / 10 in
  let d2 = v2 % 10 in
  let v1 = v2 / 10 in
  let d1 = v1 % 10 in
  let d0 = (v1 / 10) % 10 in
  let w0 = buf_set_byte(b, 1000, 48 + d0) in
  let w1 = buf_set_byte(b, 1001, 48 + d1) in
  let w2 = buf_set_byte(b, 1002, 48 + d2) in
  let w3 = buf_set_byte(b, 1003, 48 + d3) in
  let w4 = buf_set_byte(b, 1004, 48 + d4) in
  let st = v >= 10000 ? 0 : (v >= 1000 ? 1 : (v >= 100 ? 2 : (v >= 10 ? 3 : 4))) in
  sys_write(fd, b + 1000 + st + (w0 + w1 + w2 + w3 + w4) * 0, 5 - st);

effect(write)
fn wr_sc_list_step(acc:int, i:int, b:int) -> int =
  let w0 = i > 0 ? sys_write(1, ",", 1) : 0 in
  let w1 = wr_i64_fd(1, b, rd_u16(b, 480 + i * 2)) in
  acc + w0 + w1;

fn hex_dig(d:int) -> int =
  d < 10 ? (48 + d) : (87 + d);

effect(write)
fn wr_hex_byte(b:int, v:int) -> int =
  let w0 = buf_set_byte(b, 1000, hex_dig((v / 16) % 16)) in
  let w1 = buf_set_byte(b, 1001, hex_dig(v % 16)) in
  sys_write(1, b + 1000 + (w0 + w1) * 0, 2);

effect(write)
fn wr_hex_u16(b:int, v:int) -> int =
  wr_hex_byte(b, (v / 256) % 256) + wr_hex_byte(b, v % 256);

effect(write)
fn wr_hex_u32(b:int, v:int) -> int =
  wr_hex_u16(b, (v / 65536) % 65536) + wr_hex_u16(b, v % 65536);

effect(write)
fn emit_hex_insn(b:int, code:int, jt:int, jf:int, k:int) -> int =
  let w0 = wr_hex_u16(b, code) in
  let w1 = sys_write(1, " ", 1) in
  let w2 = wr_hex_byte(b, jt) in
  let w3 = sys_write(1, " ", 1) in
  let w4 = wr_hex_byte(b, jf) in
  let w5 = sys_write(1, " ", 1) in
  let w6 = wr_hex_u32(b, k) in
  let w7 = sys_write(1, "\n", 1) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

effect(write)
fn emit_hex_sc_step(acc:int, i:int, b:int) -> int =
  let sc_n = rd_u32(b, 448) in
  let jt = sc_n - i in
  let sc = rd_u16(b, 480 + i * 2) in
  acc + emit_hex_insn(b, 21, jt, 0, sc);

effect(write, exit_group, mmap)
fn emit_check(b:int, entry_i:int, fcnt:int, sc_n:int) -> int =
  let mask = rd_u32(b, 23552 + entry_i * 4) in
  let a0 = sys_write(1, "GS_EFFECT_CHECK=PASS entry=", 27) in
  let a1 = wr_entry_fd(1, b, 4096 + entry_i * 64) in
  let a2 = sys_write(1, " fns=", 5) in
  let a3 = wr_i64_fd(1, b, fcnt) in
  let a4 = sys_write(1, " effects=", 9) in
  let u0 = wr_u32(b, 448, mask) in
  let a5 = mask == 0 ? sys_write(1, "pure", 4) : iterate(wr_eff_summary_step, rd_u32(b, 296) + u0 * 0, 0, b) in
  let a6 = sys_write(1, " syscalls=", 10) in
  let a7 = iterate(wr_sc_list_step, sc_n, 0, b) in
  let a8 = sys_write(1, " bpf_insns=", 11) in
  let a9 = wr_i64_fd(1, b, sc_n + 6) in
  let aa = sys_write(1, "\n", 1) in
  sys_exit((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + aa) > 0 ? 0 : 1);

effect(write, exit_group)
fn emit_bpf_hex(b:int, sc_n:int) -> int =
  let w0 = emit_hex_insn(b, 32, 0, 0, 4) in
  let w1 = emit_hex_insn(b, 21, 1, 0, 3221225534) in
  let w2 = emit_hex_insn(b, 6, 0, 0, 2147483648) in
  let w3 = emit_hex_insn(b, 32, 0, 0, 0) in
  let u0 = wr_u32(b, 448, sc_n) in
  let w4 = iterate(emit_hex_sc_step, sc_n + u0 * 0, 0, b) in
  let w5 = emit_hex_insn(b, 6, 0, 0, 2147483648) in
  let w6 = emit_hex_insn(b, 6, 0, 0, 2147418112) in
  sys_exit((w0 + w1 + w2 + w3 + w4 + w5 + w6) > 0 ? 0 : 1);

fn wr_bin_insn(b:int, idx:int, code:int, jt:int, jf:int, k:int) -> int =
  let off = 1280 + idx * 8 in
  wr_u16(b, off, code) + buf_set_byte(b, off + 2, jt) + buf_set_byte(b, off + 3, jf) + wr_u32(b, off + 4, k);

fn wr_bin_sc_step(acc:int, i:int, b:int) -> int =
  let sc_n = rd_u32(b, 448) in
  let sc = rd_u16(b, 480 + i * 2) in
  acc + wr_bin_insn(b, 4 + i, 21, sc_n - i, 0, sc) * 0;

effect(openat, write, close, exit_group)
fn emit_bpf_bin(b:int, out_p:int, sc_n:int) -> int =
  let w0 = wr_bin_insn(b, 0, 32, 0, 0, 4) in
  let w1 = wr_bin_insn(b, 1, 21, 1, 0, 3221225534) in
  let w2 = wr_bin_insn(b, 2, 6, 0, 0, 2147483648) in
  let w3 = wr_bin_insn(b, 3, 32, 0, 0, 0) in
  let u0 = wr_u32(b, 448, sc_n) in
  let w4 = iterate(wr_bin_sc_step, sc_n + u0 * 0, 0, b) in
  let w5 = wr_bin_insn(b, 4 + sc_n, 6, 0, 0, 2147483648) in
  let w6 = wr_bin_insn(b, 5 + sc_n, 6, 0, 0, 2147418112) in
  let total = (sc_n + 6) * 8 in
  // O_WRONLY | O_CREAT | O_TRUNC = 1 | 64 | 512 = 577, mode 0644 = 420
  let fd = sys_openat(0 - 100, out_p, 577, 420) in
  fd < 0 ? sys_exit(1) :
  let wr = sys_write(fd, b + 1280 + (w0 + w1 + w2 + w3 + w4 + w5 + w6) * 0, total) in
  let cl = sys_close(fd) in
  sys_exit((wr == total && cl == 0) ? 0 : 1);

fn copy_entry_step(acc:int, k:int, b:int) -> int =
  let aidx = rd_u32(b, 448) in
  let p = cli_argv_ptr(aidx) in
  let c = buf_byte(p, k) in
  let w = buf_set_byte(b, 1024 + k, c) in
  acc + w * 0;

effect(mmap)
fn copy_entry_name(b:int, entry_p:int, aidx:int) -> int =
  let n = cstr_len(entry_p) in
  let cn = n > 63 ? 63 : n in
  let u = wr_u32(b, 448, aidx) in
  let r = iterate(copy_entry_step, cn + u * 0, 0, b) in
  let z = buf_set_byte(b, 1024 + cn, 0) in
  cn + (r + z) * 0;

effect(openat, read, write, close, mmap, exit_group)
fn run_effect(mode:int, src_p:int, out_p:int, entry_p:int, b:int) -> int =
  let fd = sys_openat(0 - 100, src_p, 0, 0) in
  fd < 0 ? die_code(1) :
  let fst = sys_fstat(fd, b) in
  let sz = fst == 0 ? rd_u64(b, 48) : 0 in
  let ok = (fst == 0 && sz > 0 && sz <= 262144) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 65536, sz) : 0 in
  let cl = sys_close(fd) in
  (ok == 0 || got != sz || cl != 0) ? die_code(2) :
  // Pre-seed canonical effects 0..6 in order
  let r0 = register_eff_bit(b, 0) in
  let r1 = register_eff_bit(b, 1) in
  let r2 = register_eff_bit(b, 2) in
  let r3 = register_eff_bit(b, 3) in
  let r4 = register_eff_bit(b, 4) in
  let r5 = register_eff_bit(b, 5) in
  let r6 = register_eff_bit(b, 6) in
  let u0 = wr_u32(b, 256, got + (r0 + r1 + r2 + r3 + r4 + r5 + r6) * 0) in
  let u1 = wr_u32(b, 260, 256) in
  let p0 = iterate(lines_step, 8192 + (u0 + u1) * 0, 0, b) in
  rd_u32(b, 284 + p0 * 0) == 1 ? die_code(3) :
  let fcnt = rd_u32(b, 272) in
  fcnt == 0 ? die_code(4) :
  let s0 = iterate(scan_fn_calls_step, fcnt, 0, b) in
  let s1 = iterate(copy_eff_step, fcnt + s0 * 0, 0, b) in
  let s2 = iterate(prop_pass, 8 + s1 * 0, 0, b) in
  let vcode = iterate(find_viol_step, fcnt + s2 * 0, 512, b) in
  vcode < 512 ? emit_violation(b, vcode) :
  let entry_i = entry_p == 0 ? (fcnt - 1) : (
    let aidx = mode == 2 ? 4 : 3 in
    let elen = copy_entry_name(b, entry_p, aidx) in
    tbl_lookup_abs(b, 4096, fcnt, 1024, elen)
  ) in
  entry_i < 0 ? die_code(5) :
  let m0 = mark_sc(b, 60) in
  let m1 = mark_sc(b, 231) in
  let emask = rd_u32(b, 23552 + entry_i * 4) in
  let ue = wr_u32(b, 448, emask + (m0 + m1) * 0) in
  let sc_a = iterate(collect_eff_sc_step, rd_u32(b, 296) + ue * 0, 0, b) in
  let sc_n = iterate(collect_sc_list_step, 260 + sc_a * 0, 0, b) in
  mode == 0 ? emit_check(b, entry_i, fcnt, sc_n) :
  mode == 1 ? emit_bpf_hex(b, sc_n) :
  emit_bpf_bin(b, out_p, sc_n);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let ac = cli_argc() in
  ac < 3 ? sys_exit(2) :
  let mp = cli_argv_ptr(1) in
  let mode = match_mode_id(mp) in
  mode < 0 ? sys_exit(2) :
  (mode == 2 && ac < 4) ? sys_exit(2) :
  let b = sys_mmap_rw(360000) in
  b <= 0 ? sys_exit(1) :
  let src_p = cli_argv_ptr(2) in
  let out_p = mode == 2 ? cli_argv_ptr(3) : 0 in
  let entry_p = (mode == 2 && ac >= 5) ? cli_argv_ptr(4) :
                (mode != 2 && ac >= 4) ? cli_argv_ptr(3) : 0 in
  run_effect(mode, src_p, out_p, entry_p, b);
