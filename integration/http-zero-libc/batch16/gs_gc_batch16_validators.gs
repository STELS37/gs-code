// Pure-GS zero-libc port of integration/http-zero-libc/batch16/gs_gc_batch16_validators.c
// Memory layout (131072 B):
//   0..63:       scratch
//   600..663:    stdin state (600=st, 608=total)
//   700..799:    parse scratch (700=w, 708=h, 720..760=f[0..4], 768=cnt, 776=start, 784=err)
//   800..807:    jlen
//   816..959:    ipv6 left[0..7] at 816+k*8, right[0..7] at 880+k*8
//   960..1023:   ipv6 state (960=lc,968=rc,976=comp,984=digs,992=prev_c,1000=val,1008=err)
//   1024..2047:  g_jbuf (max 512 B)
//   4096..69631: g_body (max 65536 B)

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

effect(write)
fn wu64_step(fd:int, v:int, div:int, started:int) -> int =
  let d = (v / div) % 10 in
  (d != 0 || started != 0 || div == 1) ? sys_write_byte(fd, 48 + d) : 0;


// Iterative write_u64 (no recursion)
effect(mmap, write)
fn wu_iter(b:int, i:int) -> int =
  let div = rd64(b, 0) in
  let v = rd64(b, 8) in
  let st = rd64(b, 16) in
  let fd = rd64(b, 24) in
  let d = (v / div) % 10 in
  let ns = (d != 0 || st != 0) ? 1 : 0 in
  let w = (ns != 0 || div == 1) ? sys_write_byte(fd, 48 + d) : 0 in
  let z = wr64(b, 0, div == 1 ? 1 : div / 10) + wr64(b, 16, ns) + wr64(b, 32, rd64(b, 32) + w) in
  z != 999999999 ? b : b;

effect(mmap, write)
fn write_u64(b:int, fd:int, v:int) -> int =
  v == 0 ? sys_write_byte(fd, 48) :
  (let z = wr64(b, 0, 1000000000000000000) + wr64(b, 8, v) + wr64(b, 16, 0) + wr64(b, 24, fd) + wr64(b, 32, 0) in
   let b1 = z != 999999999 ? iterate(wu_iter, 19, b) : b in
   rd64(b1, 32));

fn eq_u56(idx:int, pos:int, target:int, n:int) -> int =
  let b0 = n > 0 ? cli_argv_byte(idx, pos) : 0 in
  let b1 = n > 1 ? cli_argv_byte(idx, pos + 1) : 0 in
  let b2 = n > 2 ? cli_argv_byte(idx, pos + 2) : 0 in
  let b3 = n > 3 ? cli_argv_byte(idx, pos + 3) : 0 in
  let b4 = n > 4 ? cli_argv_byte(idx, pos + 4) : 0 in
  let b5 = n > 5 ? cli_argv_byte(idx, pos + 5) : 0 in
  let b6 = n > 6 ? cli_argv_byte(idx, pos + 6) : 0 in
  let got = b0 | (b1 << 8) | (b2 << 16) | (b3 << 24) | (b4 << 32) | (b5 << 40) | (b6 << 48) in
  (got == target && (n == 7 || cli_argv_byte(idx, pos + n) == 0)) ? 1 : 0;

// parse_u64 from argv[idx], writes value to b[dst_off], returns 1 ok / 0 err
effect(mmap)
fn parse_u64_arg_step(b:int, i:int) -> int =
  let st = rd64(b, 784) in
  let idx = rd64(b, 768) in
  let c = cli_argv_byte(idx, i) in
  let z = st != 0 ? 0 :
    (c == 0 ? wr64(b, 784, i == 0 ? 2 : 1) :
     ((c < 48 || c > 57) ? wr64(b, 784, 2) :
      (let v = rd64(b, 776) in
       let d = c - 48 in
       (v > 1844674407370955161) ? wr64(b, 784, 2) :
       (wr64(b, 776, v * 10 + d))))) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_u64_arg(b:int, idx:int, dst:int) -> int =
  let z = wr64(b, 768, idx) + wr64(b, 776, 0) + wr64(b, 784, 0) in
  let b1 = z != 999999999 ? iterate(parse_u64_arg_step, 24, b) : b in
  let st = rd64(b1, 784) in
  let z2 = wr64(b1, dst, rd64(b1, 776)) in
  (st == 1 && z2 != 999999999) ? 1 : 0;

// parse_u32_span from b[4096+s .. 4096+e], returns value or -1 on error
effect(mmap)
fn pu32s_step(b:int, i:int) -> int =
  let st = rd64(b, 784) in
  let s = rd64(b, 768) in
  let e = rd64(b, 776) in
  let pos = s + i in
  let z = (st != 0 || pos >= e) ? 0 :
    (let c = buf_byte(b, 4096 + pos) in
     (c < 48 || c > 57) ? wr64(b, 784, 2) :
     (let v = rd64(b, 760) in
      let nv = v * 10 + (c - 48) in
      nv > 4294967295 ? wr64(b, 784, 2) : wr64(b, 760, nv))) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_u32_span(b:int, s:int, e:int) -> int =
  (e <= s || (e - s) > 10) ? (0 - 1) :
  (let z = wr64(b, 760, 0) + wr64(b, 768, s) + wr64(b, 776, e) + wr64(b, 784, 0) in
   let b1 = z != 999999999 ? iterate(pu32s_step, 12, b) : b in
   rd64(b1, 784) == 0 ? rd64(b1, 760) : (0 - 1));

// parse_colon_u32s(b, n, expected) -> writes f[0..4] at 720 + k*8, returns 1 ok / 0 err
effect(mmap)
fn pc_step(b:int, i:int) -> int =
  let err = rd64(b, 784) in
  let n = rd64(b, 608) in
  let z = (err != 0 || i > n) ? 0 :
    ((i == n || buf_byte(b, 4096 + i) == 58) ?
      (let cnt = rd64(b, 700) in
       let st = rd64(b, 708) in
       cnt >= 5 ? wr64(b, 784, 1) :
       (let v = parse_u32_span(b, st, i) in
        v < 0 ? wr64(b, 784, 1) :
        (wr64(b, 720 + cnt * 8, v) + wr64(b, 700, cnt + 1) + wr64(b, 708, i + 1)))) : 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_colon_u32s(b:int, n:int, expected:int) -> int =
  (n == 0 || n > 64) ? 0 :
  (let z = wr64(b, 700, 0) + wr64(b, 708, 0) + wr64(b, 784, 0) in
   let b1 = z != 999999999 ? iterate(pc_step, 66, b) : b in
   (rd64(b1, 784) == 0 && rd64(b1, 700) == expected) ? 1 : 0);

// stdin reader (max 65536 B into b[4096..69631])
effect(mmap, read)
fn rin_step(b:int, i:int) -> int =
  let st = rd64(b, 600) in
  let total = rd64(b, 608) in
  let z = st != 0 ? 0 :
    (total >= 65536 ?
      (let p = sys_read(0, b, 1) in
       wr64(b, 600, p > 0 ? 2 : 1)) :
      (let rem = 65536 - total in
       let chunk = rem > 4096 ? 4096 : rem in
       let n = sys_read(0, b + 4096 + total, chunk) in
       n < 0 ? wr64(b, 600, 2) :
       (n == 0 ? wr64(b, 600, 1) : wr64(b, 608, total + n)))) in
  z != 999999999 ? b : b;

// JSON builder & HTTP reply
effect(mmap)
fn j_push(b:int, c:int) -> int =
  let p = rd64(b, 800) in
  p < 511 ? (buf_set_byte(b, 1024 + p, c) + wr64(b, 800, p + 1)) : 0;

effect(mmap)
fn j_u64_step(b:int, i:int) -> int =
  let div = rd64(b, 0) in
  let v = rd64(b, 8) in
  let st = rd64(b, 16) in
  let d = (v / div) % 10 in
  let ns = (d != 0 || st != 0) ? 1 : 0 in
  let w = (ns != 0 || div == 1) ? j_push(b, 48 + d) : 0 in
  let z = wr64(b, 0, div == 1 ? 1 : div / 10) + wr64(b, 16, ns) + w in
  z != 999999999 ? b : b;

effect(mmap)
fn j_u64(b:int, v:int) -> int =
  v == 0 ? j_push(b, 48) :
  (let z = wr64(b, 0, 1000000000000000000) + wr64(b, 8, v) + wr64(b, 16, 0) in
   let b1 = z != 999999999 ? iterate(j_u64_step, 19, b) : b in
   rd64(b1, 800));

effect(mmap, write)
fn write_jbuf_step(b:int, i:int) -> int =
  let jlen = rd64(b, 800) in
  let w = i < jlen ? sys_write_byte(1, buf_byte(b, 1024 + i)) : 0 in
  w != 999999999 ? b : b;

effect(write)
fn w_http_200_hdr1_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 48) + sys_write_byte(1, 48) + sys_write_byte(1, 32) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116);
effect(write)
fn w_http_200_hdr1_c1() -> int = sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13);
effect(write)
fn w_http_200_hdr1_c2() -> int = sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104) + sys_write_byte(1, 58) + sys_write_byte(1, 32);
effect(write)
fn w_http_200_hdr1() -> int = w_http_200_hdr1_c0() + w_http_200_hdr1_c1() + w_http_200_hdr1_c2();

effect(write)
fn w_http_hdr2_c0() -> int = sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn w_http_hdr2() -> int = w_http_hdr2_c0();


effect(mmap, write)
fn reply_http_200(b:int) -> int =
  let jlen = rd64(b, 800) in
  w_http_200_hdr1() + write_u64(b, 1, jlen) + w_http_hdr2() +
  iterate(write_jbuf_step, 512, b);

effect(write)
fn rep_health_hdr_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 48) + sys_write_byte(1, 48) + sys_write_byte(1, 32) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116);
effect(write)
fn rep_health_hdr_c1() -> int = sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13);
effect(write)
fn rep_health_hdr_c2() -> int = sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 56) + sys_write_byte(1, 54) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110);
effect(write)
fn rep_health_hdr_c3() -> int = sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn rep_health_hdr() -> int = rep_health_hdr_c0() + rep_health_hdr_c1() + rep_health_hdr_c2() + rep_health_hdr_c3();
effect(write)
fn rep_health_body_c0() -> int = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 111) + sys_write_byte(1, 107) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 116) + sys_write_byte(1, 114) + sys_write_byte(1, 117) + sys_write_byte(1, 101) + sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 114) + sys_write_byte(1, 118) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 101) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 34) + sys_write_byte(1, 103) + sys_write_byte(1, 114);
effect(write)
fn rep_health_body_c1() -> int = sys_write_byte(1, 101) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 99) + sys_write_byte(1, 104) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 103) + sys_write_byte(1, 117) + sys_write_byte(1, 97) + sys_write_byte(1, 114) + sys_write_byte(1, 100) + sys_write_byte(1, 45) + sys_write_byte(1, 104) + sys_write_byte(1, 117) + sys_write_byte(1, 98) + sys_write_byte(1, 34) + sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 118) + sys_write_byte(1, 101) + sys_write_byte(1, 114) + sys_write_byte(1, 115);
effect(write)
fn rep_health_body_c2() -> int = sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 50) + sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 114) + sys_write_byte(1, 111) + sys_write_byte(1, 117) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 115) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 49) + sys_write_byte(1, 49) + sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 114) + sys_write_byte(1, 117) + sys_write_byte(1, 110) + sys_write_byte(1, 116);
effect(write)
fn rep_health_body_c3() -> int = sys_write_byte(1, 105) + sys_write_byte(1, 109) + sys_write_byte(1, 101) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 34) + sys_write_byte(1, 103) + sys_write_byte(1, 115) + sys_write_byte(1, 45) + sys_write_byte(1, 101) + sys_write_byte(1, 108) + sys_write_byte(1, 102) + sys_write_byte(1, 34) + sys_write_byte(1, 125);
effect(write)
fn rep_health_body() -> int = rep_health_body_c0() + rep_health_body_c1() + rep_health_body_c2() + rep_health_body_c3();
effect(write)
fn rep_health(is_head:int) -> int =
  rep_health_hdr() + (is_head == 0 ? rep_health_body() : 0);

effect(write)
fn rep_svc_health_hdr_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 48) + sys_write_byte(1, 48) + sys_write_byte(1, 32) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116);
effect(write)
fn rep_svc_health_hdr_c1() -> int = sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13);
effect(write)
fn rep_svc_health_hdr_c2() -> int = sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 54) + sys_write_byte(1, 53) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110);
effect(write)
fn rep_svc_health_hdr_c3() -> int = sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn rep_svc_health_hdr() -> int = rep_svc_health_hdr_c0() + rep_svc_health_hdr_c1() + rep_svc_health_hdr_c2() + rep_svc_health_hdr_c3();
effect(write)
fn rep_svc_health_body_c0() -> int = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 111) + sys_write_byte(1, 107) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 116) + sys_write_byte(1, 114) + sys_write_byte(1, 117) + sys_write_byte(1, 101) + sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 114) + sys_write_byte(1, 118) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 101) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 34) + sys_write_byte(1, 103) + sys_write_byte(1, 114);
effect(write)
fn rep_svc_health_body_c1() -> int = sys_write_byte(1, 101) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 99) + sys_write_byte(1, 104) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 110) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 118) + sys_write_byte(1, 101) + sys_write_byte(1, 45) + sys_write_byte(1, 103) + sys_write_byte(1, 117) + sys_write_byte(1, 97) + sys_write_byte(1, 114) + sys_write_byte(1, 100) + sys_write_byte(1, 34) + sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 114);
effect(write)
fn rep_svc_health_body_c2() -> int = sys_write_byte(1, 117) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 109) + sys_write_byte(1, 101) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 34) + sys_write_byte(1, 103) + sys_write_byte(1, 115) + sys_write_byte(1, 45) + sys_write_byte(1, 101) + sys_write_byte(1, 108) + sys_write_byte(1, 102) + sys_write_byte(1, 34) + sys_write_byte(1, 125);
effect(write)
fn rep_svc_health_body() -> int = rep_svc_health_body_c0() + rep_svc_health_body_c1() + rep_svc_health_body_c2();
effect(write)
fn rep_svc_health(is_head:int) -> int =
  rep_svc_health_hdr() + (is_head == 0 ? rep_svc_health_body() : 0);

effect(write)
fn rep_bad_req_hdr_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 52) + sys_write_byte(1, 48) + sys_write_byte(1, 48) + sys_write_byte(1, 32) + sys_write_byte(1, 66) + sys_write_byte(1, 97) + sys_write_byte(1, 100) + sys_write_byte(1, 32) + sys_write_byte(1, 82) + sys_write_byte(1, 101) + sys_write_byte(1, 113) + sys_write_byte(1, 117) + sys_write_byte(1, 101) + sys_write_byte(1, 115) + sys_write_byte(1, 116);
effect(write)
fn rep_bad_req_hdr_c1() -> int = sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116);
effect(write)
fn rep_bad_req_hdr_c2() -> int = sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104);
effect(write)
fn rep_bad_req_hdr_c3() -> int = sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 51) + sys_write_byte(1, 52) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13);
effect(write)
fn rep_bad_req_hdr_c4() -> int = sys_write_byte(1, 10) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn rep_bad_req_hdr() -> int = rep_bad_req_hdr_c0() + rep_bad_req_hdr_c1() + rep_bad_req_hdr_c2() + rep_bad_req_hdr_c3() + rep_bad_req_hdr_c4();
effect(write)
fn rep_bad_req_body_c0() -> int = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 111) + sys_write_byte(1, 107) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 102) + sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 101) + sys_write_byte(1, 114) + sys_write_byte(1, 114) + sys_write_byte(1, 111) + sys_write_byte(1, 114) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 34) + sys_write_byte(1, 98) + sys_write_byte(1, 97) + sys_write_byte(1, 100);
effect(write)
fn rep_bad_req_body_c1() -> int = sys_write_byte(1, 95) + sys_write_byte(1, 114) + sys_write_byte(1, 101) + sys_write_byte(1, 113) + sys_write_byte(1, 117) + sys_write_byte(1, 101) + sys_write_byte(1, 115) + sys_write_byte(1, 116) + sys_write_byte(1, 34) + sys_write_byte(1, 125);
effect(write)
fn rep_bad_req_body() -> int = rep_bad_req_body_c0() + rep_bad_req_body_c1();
effect(write)
fn rep_bad_req(is_head:int) -> int =
  rep_bad_req_hdr() + (is_head == 0 ? rep_bad_req_body() : 0);

effect(write)
fn rep_inv_img_hdr_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 52) + sys_write_byte(1, 50) + sys_write_byte(1, 50) + sys_write_byte(1, 32) + sys_write_byte(1, 85) + sys_write_byte(1, 110) + sys_write_byte(1, 112) + sys_write_byte(1, 114) + sys_write_byte(1, 111) + sys_write_byte(1, 99) + sys_write_byte(1, 101) + sys_write_byte(1, 115) + sys_write_byte(1, 115) + sys_write_byte(1, 97) + sys_write_byte(1, 98);
effect(write)
fn rep_inv_img_hdr_c1() -> int = sys_write_byte(1, 108) + sys_write_byte(1, 101) + sys_write_byte(1, 32) + sys_write_byte(1, 69) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 116) + sys_write_byte(1, 121) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58);
effect(write)
fn rep_inv_img_hdr_c2() -> int = sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101);
effect(write)
fn rep_inv_img_hdr_c3() -> int = sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 51) + sys_write_byte(1, 54) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111);
effect(write)
fn rep_inv_img_hdr_c4() -> int = sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn rep_inv_img_hdr() -> int = rep_inv_img_hdr_c0() + rep_inv_img_hdr_c1() + rep_inv_img_hdr_c2() + rep_inv_img_hdr_c3() + rep_inv_img_hdr_c4();
effect(write)
fn rep_inv_img_body_c0() -> int = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 111) + sys_write_byte(1, 107) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 102) + sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 101) + sys_write_byte(1, 114) + sys_write_byte(1, 114) + sys_write_byte(1, 111) + sys_write_byte(1, 114) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 34) + sys_write_byte(1, 105) + sys_write_byte(1, 110) + sys_write_byte(1, 118);
effect(write)
fn rep_inv_img_body_c1() -> int = sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 100) + sys_write_byte(1, 95) + sys_write_byte(1, 105) + sys_write_byte(1, 109) + sys_write_byte(1, 97) + sys_write_byte(1, 103) + sys_write_byte(1, 101) + sys_write_byte(1, 34) + sys_write_byte(1, 125);
effect(write)
fn rep_inv_img_body() -> int = rep_inv_img_body_c0() + rep_inv_img_body_c1();
effect(write)
fn rep_inv_img(is_head:int) -> int =
  rep_inv_img_hdr() + (is_head == 0 ? rep_inv_img_body() : 0);

effect(write)
fn rep_not_found_hdr_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 52) + sys_write_byte(1, 48) + sys_write_byte(1, 52) + sys_write_byte(1, 32) + sys_write_byte(1, 78) + sys_write_byte(1, 111) + sys_write_byte(1, 116) + sys_write_byte(1, 32) + sys_write_byte(1, 70) + sys_write_byte(1, 111) + sys_write_byte(1, 117) + sys_write_byte(1, 110) + sys_write_byte(1, 100) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn rep_not_found_hdr_c1() -> int = sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111);
effect(write)
fn rep_not_found_hdr_c2() -> int = sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104) + sys_write_byte(1, 58) + sys_write_byte(1, 32);
effect(write)
fn rep_not_found_hdr_c3() -> int = sys_write_byte(1, 51) + sys_write_byte(1, 50) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 13);
effect(write)
fn rep_not_found_hdr_c4() -> int = sys_write_byte(1, 10);
effect(write)
fn rep_not_found_hdr() -> int = rep_not_found_hdr_c0() + rep_not_found_hdr_c1() + rep_not_found_hdr_c2() + rep_not_found_hdr_c3() + rep_not_found_hdr_c4();
effect(write)
fn rep_not_found_body_c0() -> int = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 111) + sys_write_byte(1, 107) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 102) + sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 101) + sys_write_byte(1, 114) + sys_write_byte(1, 114) + sys_write_byte(1, 111) + sys_write_byte(1, 114) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 34) + sys_write_byte(1, 110) + sys_write_byte(1, 111) + sys_write_byte(1, 116);
effect(write)
fn rep_not_found_body_c1() -> int = sys_write_byte(1, 95) + sys_write_byte(1, 102) + sys_write_byte(1, 111) + sys_write_byte(1, 117) + sys_write_byte(1, 110) + sys_write_byte(1, 100) + sys_write_byte(1, 34) + sys_write_byte(1, 125);
effect(write)
fn rep_not_found_body() -> int = rep_not_found_body_c0() + rep_not_found_body_c1();
effect(write)
fn rep_not_found(is_head:int) -> int =
  rep_not_found_hdr() + (is_head == 0 ? rep_not_found_body() : 0);

effect(write)
fn rep_forb_t_hdr_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 48) + sys_write_byte(1, 48) + sys_write_byte(1, 32) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116);
effect(write)
fn rep_forb_t_hdr_c1() -> int = sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13);
effect(write)
fn rep_forb_t_hdr_c2() -> int = sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 49) + sys_write_byte(1, 56) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110);
effect(write)
fn rep_forb_t_hdr_c3() -> int = sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn rep_forb_t_hdr() -> int = rep_forb_t_hdr_c0() + rep_forb_t_hdr_c1() + rep_forb_t_hdr_c2() + rep_forb_t_hdr_c3();
effect(write)
fn rep_forb_t_body_c0() -> int = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 102) + sys_write_byte(1, 111) + sys_write_byte(1, 114) + sys_write_byte(1, 98) + sys_write_byte(1, 105) + sys_write_byte(1, 100) + sys_write_byte(1, 100) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 116) + sys_write_byte(1, 114) + sys_write_byte(1, 117) + sys_write_byte(1, 101) + sys_write_byte(1, 125);
effect(write)
fn rep_forb_t_body() -> int = rep_forb_t_body_c0();
effect(write)
fn rep_forb_t(is_head:int) -> int =
  rep_forb_t_hdr() + (is_head == 0 ? rep_forb_t_body() : 0);

effect(write)
fn rep_forb_f_hdr_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 48) + sys_write_byte(1, 48) + sys_write_byte(1, 32) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116);
effect(write)
fn rep_forb_f_hdr_c1() -> int = sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13);
effect(write)
fn rep_forb_f_hdr_c2() -> int = sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 49) + sys_write_byte(1, 57) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110);
effect(write)
fn rep_forb_f_hdr_c3() -> int = sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn rep_forb_f_hdr() -> int = rep_forb_f_hdr_c0() + rep_forb_f_hdr_c1() + rep_forb_f_hdr_c2() + rep_forb_f_hdr_c3();
effect(write)
fn rep_forb_f_body_c0() -> int = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 102) + sys_write_byte(1, 111) + sys_write_byte(1, 114) + sys_write_byte(1, 98) + sys_write_byte(1, 105) + sys_write_byte(1, 100) + sys_write_byte(1, 100) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 102) + sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 125);
effect(write)
fn rep_forb_f_body() -> int = rep_forb_f_body_c0();
effect(write)
fn rep_forb_f(is_head:int) -> int =
  rep_forb_f_hdr() + (is_head == 0 ? rep_forb_f_body() : 0);

effect(write)
fn rep_sm_tt_hdr_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 48) + sys_write_byte(1, 48) + sys_write_byte(1, 32) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116);
effect(write)
fn rep_sm_tt_hdr_c1() -> int = sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13);
effect(write)
fn rep_sm_tt_hdr_c2() -> int = sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 55) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110);
effect(write)
fn rep_sm_tt_hdr_c3() -> int = sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn rep_sm_tt_hdr() -> int = rep_sm_tt_hdr_c0() + rep_sm_tt_hdr_c1() + rep_sm_tt_hdr_c2() + rep_sm_tt_hdr_c3();
effect(write)
fn rep_sm_tt_body_c0() -> int = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 111) + sys_write_byte(1, 107) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 116) + sys_write_byte(1, 114) + sys_write_byte(1, 117) + sys_write_byte(1, 101) + sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 97) + sys_write_byte(1, 115) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 79) + sys_write_byte(1, 107) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 116) + sys_write_byte(1, 114);
effect(write)
fn rep_sm_tt_body_c1() -> int = sys_write_byte(1, 117) + sys_write_byte(1, 101) + sys_write_byte(1, 125);
effect(write)
fn rep_sm_tt_body() -> int = rep_sm_tt_body_c0() + rep_sm_tt_body_c1();
effect(write)
fn rep_sm_tt(is_head:int) -> int =
  rep_sm_tt_hdr() + (is_head == 0 ? rep_sm_tt_body() : 0);

effect(write)
fn rep_sm_ft_hdr_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 48) + sys_write_byte(1, 48) + sys_write_byte(1, 32) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116);
effect(write)
fn rep_sm_ft_hdr_c1() -> int = sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13);
effect(write)
fn rep_sm_ft_hdr_c2() -> int = sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 56) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110);
effect(write)
fn rep_sm_ft_hdr_c3() -> int = sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn rep_sm_ft_hdr() -> int = rep_sm_ft_hdr_c0() + rep_sm_ft_hdr_c1() + rep_sm_ft_hdr_c2() + rep_sm_ft_hdr_c3();
effect(write)
fn rep_sm_ft_body_c0() -> int = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 111) + sys_write_byte(1, 107) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 102) + sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 97) + sys_write_byte(1, 115) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 79) + sys_write_byte(1, 107) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 116);
effect(write)
fn rep_sm_ft_body_c1() -> int = sys_write_byte(1, 114) + sys_write_byte(1, 117) + sys_write_byte(1, 101) + sys_write_byte(1, 125);
effect(write)
fn rep_sm_ft_body() -> int = rep_sm_ft_body_c0() + rep_sm_ft_body_c1();
effect(write)
fn rep_sm_ft(is_head:int) -> int =
  rep_sm_ft_hdr() + (is_head == 0 ? rep_sm_ft_body() : 0);

effect(write)
fn rep_sm_ff_hdr_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 48) + sys_write_byte(1, 48) + sys_write_byte(1, 32) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116);
effect(write)
fn rep_sm_ff_hdr_c1() -> int = sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13);
effect(write)
fn rep_sm_ff_hdr_c2() -> int = sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 57) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110);
effect(write)
fn rep_sm_ff_hdr_c3() -> int = sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn rep_sm_ff_hdr() -> int = rep_sm_ff_hdr_c0() + rep_sm_ff_hdr_c1() + rep_sm_ff_hdr_c2() + rep_sm_ff_hdr_c3();
effect(write)
fn rep_sm_ff_body_c0() -> int = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 111) + sys_write_byte(1, 107) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 102) + sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 44) + sys_write_byte(1, 34) + sys_write_byte(1, 97) + sys_write_byte(1, 115) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 79) + sys_write_byte(1, 107) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 102);
effect(write)
fn rep_sm_ff_body_c1() -> int = sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 125);
effect(write)
fn rep_sm_ff_body() -> int = rep_sm_ff_body_c0() + rep_sm_ff_body_c1();
effect(write)
fn rep_sm_ff(is_head:int) -> int =
  rep_sm_ff_hdr() + (is_head == 0 ? rep_sm_ff_body() : 0);

effect(write)
fn rep_og_t_hdr_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 48) + sys_write_byte(1, 48) + sys_write_byte(1, 32) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116);
effect(write)
fn rep_og_t_hdr_c1() -> int = sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13);
effect(write)
fn rep_og_t_hdr_c2() -> int = sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 49) + sys_write_byte(1, 52) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110);
effect(write)
fn rep_og_t_hdr_c3() -> int = sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn rep_og_t_hdr() -> int = rep_og_t_hdr_c0() + rep_og_t_hdr_c1() + rep_og_t_hdr_c2() + rep_og_t_hdr_c3();
effect(write)
fn rep_og_t_body_c0() -> int = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 118) + sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 100) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 116) + sys_write_byte(1, 114) + sys_write_byte(1, 117) + sys_write_byte(1, 101) + sys_write_byte(1, 125);
effect(write)
fn rep_og_t_body() -> int = rep_og_t_body_c0();
effect(write)
fn rep_og_t(is_head:int) -> int =
  rep_og_t_hdr() + (is_head == 0 ? rep_og_t_body() : 0);

effect(write)
fn rep_og_f_hdr_c0() -> int = sys_write_byte(1, 72) + sys_write_byte(1, 84) + sys_write_byte(1, 84) + sys_write_byte(1, 80) + sys_write_byte(1, 47) + sys_write_byte(1, 49) + sys_write_byte(1, 46) + sys_write_byte(1, 49) + sys_write_byte(1, 32) + sys_write_byte(1, 50) + sys_write_byte(1, 48) + sys_write_byte(1, 48) + sys_write_byte(1, 32) + sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116);
effect(write)
fn rep_og_f_hdr_c1() -> int = sys_write_byte(1, 45) + sys_write_byte(1, 84) + sys_write_byte(1, 121) + sys_write_byte(1, 112) + sys_write_byte(1, 101) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 97) + sys_write_byte(1, 112) + sys_write_byte(1, 112) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 99) + sys_write_byte(1, 97) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 47) + sys_write_byte(1, 106) + sys_write_byte(1, 115) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 13);
effect(write)
fn rep_og_f_hdr_c2() -> int = sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 116) + sys_write_byte(1, 45) + sys_write_byte(1, 76) + sys_write_byte(1, 101) + sys_write_byte(1, 110) + sys_write_byte(1, 103) + sys_write_byte(1, 116) + sys_write_byte(1, 104) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 49) + sys_write_byte(1, 53) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 67) + sys_write_byte(1, 111) + sys_write_byte(1, 110);
effect(write)
fn rep_og_f_hdr_c3() -> int = sys_write_byte(1, 110) + sys_write_byte(1, 101) + sys_write_byte(1, 99) + sys_write_byte(1, 116) + sys_write_byte(1, 105) + sys_write_byte(1, 111) + sys_write_byte(1, 110) + sys_write_byte(1, 58) + sys_write_byte(1, 32) + sys_write_byte(1, 99) + sys_write_byte(1, 108) + sys_write_byte(1, 111) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 13) + sys_write_byte(1, 10) + sys_write_byte(1, 13) + sys_write_byte(1, 10);
effect(write)
fn rep_og_f_hdr() -> int = rep_og_f_hdr_c0() + rep_og_f_hdr_c1() + rep_og_f_hdr_c2() + rep_og_f_hdr_c3();
effect(write)
fn rep_og_f_body_c0() -> int = sys_write_byte(1, 123) + sys_write_byte(1, 34) + sys_write_byte(1, 118) + sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 105) + sys_write_byte(1, 100) + sys_write_byte(1, 34) + sys_write_byte(1, 58) + sys_write_byte(1, 102) + sys_write_byte(1, 97) + sys_write_byte(1, 108) + sys_write_byte(1, 115) + sys_write_byte(1, 101) + sys_write_byte(1, 125);
effect(write)
fn rep_og_f_body() -> int = rep_og_f_body_c0();
effect(write)
fn rep_og_f(is_head:int) -> int =
  rep_og_f_hdr() + (is_head == 0 ? rep_og_f_body() : 0);


// Route 2: parse_imagesize (PNG/GIF/WebP/JPEG SOF)
effect(mmap)
fn u16be(b:int, off:int) -> int = (buf_byte(b, 4096 + off) << 8) | buf_byte(b, 4096 + off + 1);
effect(mmap)
fn u16le(b:int, off:int) -> int = buf_byte(b, 4096 + off) | (buf_byte(b, 4096 + off + 1) << 8);
effect(mmap)
fn u32be(b:int, off:int) -> int = (u16be(b, off) << 16) | u16be(b, off + 2);

effect(mmap)
fn jpeg_sof_step(b:int, i:int) -> int =
  let st = rd64(b, 784) in
  let pos = rd64(b, 768) in
  let n = rd64(b, 608) in
  let z = (st != 0 || (pos + 1) >= n) ? (st == 0 ? wr64(b, 784, 2) : 0) :
    (let p0 = buf_byte(b, 4096 + pos) in
     p0 != 255 ? wr64(b, 784, 2) :
     (let m = buf_byte(b, 4096 + pos + 1) in
      m == 255 ? wr64(b, 768, pos + 1) :
      ((m == 217 || m == 218) ? wr64(b, 784, 2) :
       ((m == 0 || (m >= 208 && m <= 215) || m == 216 || m == 1) ? wr64(b, 768, pos + 2) :
        ((pos + 3) >= n ? wr64(b, 784, 2) :
         (let seg = u16be(b, pos + 2) in
          (seg < 2 || (pos + 2 + seg) > n) ? wr64(b, 784, 2) :
          (((m >= 192 && m <= 195) || (m >= 197 && m <= 199) || (m >= 201 && m <= 203) || (m >= 205 && m <= 207)) ?
            (seg < 7 ? wr64(b, 784, 2) :
             (let hh = u16be(b, pos + 5) in let ww = u16be(b, pos + 7) in
              (ww > 0 && hh > 0) ? (wr64(b, 700, ww) + wr64(b, 708, hh) + wr64(b, 784, 1)) : wr64(b, 784, 2))) :
           wr64(b, 768, pos + 2 + seg)))))))) in
  z != 999999999 ? b : b;

effect(mmap)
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
