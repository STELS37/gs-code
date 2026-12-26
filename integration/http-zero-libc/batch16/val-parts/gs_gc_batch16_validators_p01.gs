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
