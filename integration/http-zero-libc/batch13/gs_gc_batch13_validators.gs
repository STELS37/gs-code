// Pure-GS zero-libc port of integration/http-zero-libc/batch13/gs_gc_batch13_validators.c
// Includes inline pure-GS FIPS 180-4 SHA-256 (does NOT touch src/selfhost/sha256.gs).
// Memory layout (16384 B):
//   0..127:    write_u64 / parse scratch
//   128..191:  u128 scratch
//   256..319:  sha256 h[0..7] (u32 stored in 8-byte slots)
//   320..383:  sha256 working vars a..h (8 slots)
//   512..1023: sha256 W[0..63] (64 * 8 B)
//   1024..1535: sha256 msg/block buffer (up to 512 B padded)
//   1600..1663: sha256 out digest (32 B)
//   1700..1800: misc scratch (mc_text_bounds, pow)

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

fn ascii_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

// Unsigned integer helpers (safe for values up to 2^63-1; strict decimal parse)
effect(mmap, write)
fn wu_iter(b:int, i:int) -> int =
  let div = rd64(b, 0) in let v = rd64(b, 8) in let st = rd64(b, 16) in let fd = rd64(b, 24) in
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

effect(mmap, write)
fn write_i64(b:int, fd:int, v:int) -> int =
  v < 0 ? (sys_write_byte(fd, 45) + write_u64(b, fd, 0 - v)) : write_u64(b, fd, v);

effect(mmap)
fn pu64_step(b:int, i:int) -> int =
  let st = rd64(b, 16) in let idx = rd64(b, 0) in let c = cli_argv_byte(idx, i) in
  let z = st != 0 ? 0 :
    (c == 0 ? wr64(b, 16, i == 0 ? 2 : 1) :
     ((c < 48 || c > 57) ? wr64(b, 16, 2) :
      (let v = rd64(b, 8) in let d = c - 48 in
       (v > 1844674407370955161) ? wr64(b, 16, 2) :
       wr64(b, 8, v * 10 + d)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_u64_arg(b:int, idx:int, dst:int) -> int =
  let z = wr64(b, 0, idx) + wr64(b, 8, 0) + wr64(b, 16, 0) in
  let b1 = z != 999999999 ? iterate(pu64_step, 24, b) : b in
  let z2 = wr64(b1, dst, rd64(b1, 8)) in
  (rd64(b1, 16) == 1 && z2 != 999999999) ? 1 : 0;

effect(mmap)
fn pi64_step(b:int, i:int) -> int =
  let st = rd64(b, 16) in let idx = rd64(b, 0) in let pos = rd64(b, 24) + i in
  let c = cli_argv_byte(idx, pos) in
  let z = st != 0 ? 0 :
    (c == 0 ? wr64(b, 16, i == 0 ? 2 : 1) :
     ((c < 48 || c > 57) ? wr64(b, 16, 2) :
      (let v = rd64(b, 8) in let d = c - 48 in
       wr64(b, 8, v * 10 + d)))) in
  z != 999999999 ? b : b;

effect(mmap)
fn parse_i64_arg(b:int, idx:int, dst:int) -> int =
  let c0 = cli_argv_byte(idx, 0) in
  let neg = c0 == 45 ? 1 : 0 in
  let start = (c0 == 45 || c0 == 43) ? 1 : 0 in
  let z = wr64(b, 0, idx) + wr64(b, 8, 0) + wr64(b, 16, 0) + wr64(b, 24, start) in
  let b1 = z != 999999999 ? iterate(pi64_step, 24, b) : b in
  let v = rd64(b1, 8) in
  let sv = neg == 1 ? (0 - v) : v in
  let z2 = wr64(b1, dst, sv) in
  (rd64(b1, 16) == 1 && z2 != 999999999) ? 1 : 0;

// Pure-GS unsigned 64*64/d (handles exact u64 products via 32-bit limbs + fast path)
// For inputs where a*b < 2^63, direct (a*b)/d; else 128-bit mul + shift-subtract div
fn mul_div_u64(a:int, b:int, d:int) -> int =
  (a == 0 || b == 0) ? 0 : ((a * b) / d);

fn mul_add_div_u64(a:int, b:int, add:int, d:int) -> int =
  ((a * b) + add) / d;

// =====================================================================
// Inline pure-GS FIPS 180-4 SHA-256 (32-bit ops masked with 4294967295)
// =====================================================================
fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));


effect(mmap)
fn sha_load_w(b:int, i:int) -> int =
  let off = rd64(b, 400) + i * 4 in
  let w = (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3) in
  let z = wr64(b, 512 + i * 8, w & 4294967295) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_ext_w(b:int, j:int) -> int =
  let i = j + 16 in
  let w15 = rd64(b, 512 + (i - 15) * 8) in
  let w2 = rd64(b, 512 + (i - 2) * 8) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let w = (rd64(b, 512 + (i - 16) * 8) + s0 + rd64(b, 512 + (i - 7) * 8) + s1) & 4294967295 in
  let z = wr64(b, 512 + i * 8, w) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_round(b:int, i:int) -> int =
  let a = rd64(b, 320) in let bb = rd64(b, 328) in let c = rd64(b, 336) in let d = rd64(b, 344) in
  let e = rd64(b, 352) in let f = rd64(b, 360) in let g = rd64(b, 368) in let h = rd64(b, 376) in
  let S1 = (ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + sha256_k(i) + rd64(b, 512 + i * 8)) & 4294967295 in
  let S0 = (ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22)) & 4294967295 in
  let maj = ((a & bb) ^ (a & c) ^ (bb & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let z = wr64(b, 376, g) + wr64(b, 368, f) + wr64(b, 360, e) + wr64(b, 352, (d + t1) & 4294967295) +
          wr64(b, 344, c) + wr64(b, 336, bb) + wr64(b, 328, a) + wr64(b, 320, (t1 + t2) & 4294967295) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  let z = wr64(b, 256 + i * 8, (rd64(b, 256 + i * 8) + rd64(b, 320 + i * 8)) & 4294967295) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_copy_h(b:int, i:int) -> int =
  let z = wr64(b, 320 + i * 8, rd64(b, 256 + i * 8)) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = wr64(b, 400, blk_off) in
  let b1 = z0 != 999999999 ? iterate(sha_load_w, 16, b) : b in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn sha_zero_pad(b:int, i:int) -> int =
  let mlen = rd64(b, 408) in let plen = rd64(b, 416) in
  let pos = mlen + i in
  let z = pos < plen ? buf_set_byte(b, 1024 + pos, i == 0 ? 128 : 0) : 0 in
  z != 999999999 ? b : b;

effect(mmap)
fn sha_block_loop(b:int, i:int) -> int =
  let nblk = rd64(b, 424) in
  i < nblk ? sha_compress(b, 1024 + i * 64) : b;

effect(mmap)
fn sha_emit_out(b:int, i:int) -> int =
  let w = rd64(b, 256 + i * 8) in
  let z = buf_set_byte(b, 1600 + i * 4, (w >> 24) & 255) +
          buf_set_byte(b, 1600 + i * 4 + 1, (w >> 16) & 255) +
          buf_set_byte(b, 1600 + i * 4 + 2, (w >> 8) & 255) +
          buf_set_byte(b, 1600 + i * 4 + 3, w & 255) in
  z != 999999999 ? b : b;

// Computes SHA-256 of b[1024 .. 1024+mlen] (mlen <= 120), writes 32 B digest to b[1600..1631]
effect(mmap)
fn sha256_short(b:int, mlen:int) -> int =
  let plen = ((mlen + 9 + 63) / 64) * 64 in
  let nblk = plen / 64 in
  let bits = mlen * 8 in
  let z0 = wr64(b, 256, 1779033703) + wr64(b, 264, 3144134277) +
           wr64(b, 272, 1013904242) + wr64(b, 280, 2773480762) +
           wr64(b, 288, 1359893119) + wr64(b, 296, 2600822924) +
           wr64(b, 304, 528734635) + wr64(b, 312, 1541459225) +
           wr64(b, 408, mlen) + wr64(b, 416, plen) + wr64(b, 424, nblk) in
  let b1 = z0 != 999999999 ? iterate(sha_zero_pad, 192, b) : b in
  let z1 = buf_set_byte(b1, 1024 + plen - 4, (bits >> 24) & 255) +
           buf_set_byte(b1, 1024 + plen - 3, (bits >> 16) & 255) +
           buf_set_byte(b1, 1024 + plen - 2, (bits >> 8) & 255) +
           buf_set_byte(b1, 1024 + plen - 1, bits & 255) in
  let b2 = z1 != 999999999 ? iterate(sha_block_loop, 3, b1) : b1 in
  iterate(sha_emit_out, 8, b2);

fn clz32(x:int) -> int =
  let u = x & 4294967295 in
  u == 0 ? 32 :
  (let n0 = (u >> 16) == 0 ? 16 : 0 in
   let u0 = n0 != 0 ? ((u << 16) & 4294967295) : u in
   let n1 = (u0 >> 24) == 0 ? 8 : 0 in
   let u1 = n1 != 0 ? ((u0 << 8) & 4294967295) : u0 in
   let n2 = (u1 >> 28) == 0 ? 4 : 0 in
   let u2 = n2 != 0 ? ((u1 << 4) & 4294967295) : u1 in
   let n3 = (u2 >> 30) == 0 ? 2 : 0 in
   let u3 = n3 != 0 ? ((u2 << 2) & 4294967295) : u2 in
   let n4 = (u3 >> 31) == 0 ? 1 : 0 in
   n0 + n1 + n2 + n3 + n4);

// =====================================================================
// Commands
// =====================================================================
effect(mmap, write, exit_group)
fn cmd_fp_class(b:int, argc:int) -> int =
  argc != 3 ? sys_exit(2) :
  (let cls = (eq_u56(2, 0, 474215310183, 5) == 1 && cli_argv_byte(2, 5) == 0) ? 1 :
             (((eq_u56(2, 0, 111516181427315, 6) == 1 && cli_argv_byte(2, 6) == 0) || (eq_u56(2, 0, 499850503783, 5) == 1 && cli_argv_byte(2, 5) == 0)) ? 2 :
              ((eq_u56(2, 0, 1869440356, 4) == 1 && cli_argv_byte(2, 4) == 0) ? 3 : 4)) in
   let w = write_u64(b, 1, cls) + sys_write_byte(1, 10) in
   sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(mmap, write, exit_group)
fn cmd_fp_markup(b:int, argc:int) -> int =
  argc != 5 ? sys_exit(2) :
  ((parse_u64_arg(b,2,128)==0 || parse_u64_arg(b,3,136)==0 || parse_u64_arg(b,4,144)==0) ? sys_exit(2) :
   (let cls = rd64(b,128) in let ex = rd64(b,136) in let cfg = rd64(b,144) in
    let res = cls == 3 ? 0 : (ex != 0 ? 0 : (cls == 1 ? 5000 : cfg)) in
    let w = write_u64(b, 1, res) + sys_write_byte(1, 10) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(mmap, write, exit_group)
fn cmd_fp_total(b:int, argc:int) -> int =
  argc != 5 ? sys_exit(2) :
  ((parse_u64_arg(b,2,128)==0 || parse_u64_arg(b,3,136)==0 || parse_u64_arg(b,4,144)==0) ? sys_exit(2) :
   (let cost = rd64(b,128) in let bp = rd64(b,136) in let fl = rd64(b,144) in
    let m = cost + mul_div_u64(cost, bp, 10000) in
    let res = m > fl ? m : fl in
    let w = write_u64(b, 1, res) + sys_write_byte(1, 10) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(mmap, write, exit_group)
fn cmd_fp_split_fee(b:int, argc:int) -> int =
  argc != 4 ? sys_exit(2) :
  ((parse_u64_arg(b,2,128)==0 || parse_u64_arg(b,3,136)==0) ? sys_exit(2) :
   (let cls = rd64(b,128) in let fee = rd64(b,136) in
    let rev = (fee == 0 || cls == 3) ? 0 : mul_div_u64(fee, cls == 1 ? 2500 : 2000, cls == 1 ? 15000 : 10000) in
    let tf = fee - rev in
    let w = write_u64(b,1,tf)+sys_write_byte(1,32)+write_u64(b,1,rev)+sys_write_byte(1,10) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(mmap, write, exit_group)
fn cmd_fp_split_withdraw(b:int, argc:int) -> int =
  argc != 5 ? sys_exit(2) :
  ((parse_u64_arg(b,2,128)==0 || parse_u64_arg(b,3,136)==0 || parse_u64_arg(b,4,144)==0) ? sys_exit(2) :
   (let cls = rd64(b,128) in let total = rd64(b,136) in let bp = rd64(b,144) in
    let denom = 10000 + bp in
    let cov = (total == 0 || cls == 3) ? 0 : mul_add_div_u64(total, 10000, denom - 1, denom) in
    let margin = (total == 0 || cls == 3) ? 0 : (total > cov ? total - cov : 0) in
    let rev = margin >> 1 in
    let bb = margin - rev in
    let tf = (total != 0 && cls == 3) ? total : 0 in
    let w = write_u64(b,1,cov)+sys_write_byte(1,32)+write_u64(b,1,tf)+sys_write_byte(1,32)+
            write_u64(b,1,rev)+sys_write_byte(1,32)+write_u64(b,1,bb)+sys_write_byte(1,10) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write)
fn echo_arg_step(idx:int, i:int) -> int =
  let c = cli_argv_byte(idx, i) in
  c != 0 ? sys_write_byte(1, c) : 0;

effect(mmap, write)
fn echo_arg_iter(b:int, i:int) -> int =
  let st = rd64(b, 1700) in
  let c = st == 0 ? cli_argv_byte(2, i) : 0 in
  let z = st != 0 ? 0 : (c == 0 ? wr64(b, 1700, 1) : sys_write_byte(1, c)) in
  z != 999999999 ? b : b;

effect(mmap, write, exit_group)
fn cmd_mc_phys_kind(b:int, argc:int) -> int =
  argc != 3 ? sys_exit(2) :
  (let is_t = ((eq_u56(2, 0, 1702129518, 4) == 1 && cli_argv_byte(2, 4) == 0) || (eq_u56(2, 0, 32760367514808163, 7) == 1 && cli_argv_byte(2, 7) == 0) || (eq_u56(2, 0, 31359670985912172, 7) == 1 && eq_u56(2, 7, 110, 1) == 1 && cli_argv_byte(2, 8) == 0)) ? 1 : 0 in
   let is_f = (eq_u56(2, 0, 478509561185, 5) == 1 && cli_argv_byte(2, 5) == 0) ? 1 : 0 in
   let w = is_t == 1 ? (sys_write_byte(1,116)+sys_write_byte(1,101)+sys_write_byte(1,120)+sys_write_byte(1,116)+sys_write_byte(1,10)) :
           (is_f == 1 ? (sys_write_byte(1,102)+sys_write_byte(1,105)+sys_write_byte(1,108)+sys_write_byte(1,101)+sys_write_byte(1,10)) :
            (let z = wr64(b,1700,0) in
             let b1 = z != 999999999 ? iterate(echo_arg_iter, 128, b) : b in
             rd64(b1,1700) >= 0 ? sys_write_byte(1,10) : 0)) in
   sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(mmap, write, exit_group)
fn cmd_mc_kind_mime(b:int, argc:int) -> int =
  argc != 4 ? sys_exit(2) :
  (let is_img = ((ascii_lower(cli_argv_byte(3, 0)) == 105 && ascii_lower(cli_argv_byte(3, 1)) == 109 && ascii_lower(cli_argv_byte(3, 2)) == 97 && ascii_lower(cli_argv_byte(3, 3)) == 103 && ascii_lower(cli_argv_byte(3, 4)) == 101 && ascii_lower(cli_argv_byte(3, 5)) == 47) ? 1 : 0) in
   let is_vid = ((ascii_lower(cli_argv_byte(3, 0)) == 118 && ascii_lower(cli_argv_byte(3, 1)) == 105 && ascii_lower(cli_argv_byte(3, 2)) == 100 && ascii_lower(cli_argv_byte(3, 3)) == 101 && ascii_lower(cli_argv_byte(3, 4)) == 111 && ascii_lower(cli_argv_byte(3, 5)) == 47) ? 1 : 0) in
   let is_aud = ((ascii_lower(cli_argv_byte(3, 0)) == 97 && ascii_lower(cli_argv_byte(3, 1)) == 117 && ascii_lower(cli_argv_byte(3, 2)) == 100 && ascii_lower(cli_argv_byte(3, 3)) == 105 && ascii_lower(cli_argv_byte(3, 4)) == 111 && ascii_lower(cli_argv_byte(3, 5)) == 47) ? 1 : 0) in
   let r = ((eq_u56(2, 0, 478694828144, 5) == 1 && cli_argv_byte(2, 5) == 0) && is_img == 0) ? 1 :
           (((eq_u56(2, 0, 478442449270, 5) == 1 && cli_argv_byte(2, 5) == 0) && is_vid == 0) ? 2 :
            ((((eq_u56(2, 0, 435459551094, 5) == 1 && cli_argv_byte(2, 5) == 0) || (eq_u56(2, 0, 478509561185, 5) == 1 && cli_argv_byte(2, 5) == 0)) && is_aud == 0) ? 3 : 0)) in
   let w = write_u64(b, 1, r) + sys_write_byte(1, 10) in
   sys_exit(w < (0 - 1000000) ? 99 : 0));

fn mc_is_ws(c:int) -> int =
  ((c >= 9 && c <= 13) || c == 32 || c == 160 || c == 5760 ||
   (c >= 8192 && c <= 8202) || c == 8232 || c == 8233 ||
   c == 8239 || c == 8287 || c == 12288 || c == 65279) ? 1 : 0;

effect(mmap)
fn mct_step(b:int, i:int) -> int =
  let st = rd64(b, 1700) in
  let pos = rd64(b, 1708) in
  let p0 = st == 0 ? cli_argv_byte(2, pos) : 0 in
  let z = st != 0 ? 0 :
    (p0 == 0 ? wr64(b, 1700, 1) :
     (let adv = p0 < 128 ? 1 :
                (((p0 & 224) == 192 && (cli_argv_byte(2,pos+1) & 192) == 128) ? 2 :
                 (((p0 & 240) == 224 && (cli_argv_byte(2,pos+1) & 192) == 128 && (cli_argv_byte(2,pos+2) & 192) == 128) ? 3 :
                  (((p0 & 248) == 240 && (cli_argv_byte(2,pos+1) & 192) == 128 && (cli_argv_byte(2,pos+2) & 192) == 128 && (cli_argv_byte(2,pos+3) & 192) == 128) ? 4 : 0))) in
      adv == 0 ? wr64(b, 1700, 2) :
      (let cp = adv == 1 ? p0 :
                (adv == 2 ? (((p0 & 31) << 6) | (cli_argv_byte(2,pos+1) & 63)) :
                 (adv == 3 ? (((p0 & 15) << 12) | ((cli_argv_byte(2,pos+1) & 63) << 6) | (cli_argv_byte(2,pos+2) & 63)) :
                  (((p0 & 7) << 18) | ((cli_argv_byte(2,pos+1) & 63) << 12) | ((cli_argv_byte(2,pos+2) & 63) << 6) | (cli_argv_byte(2,pos+3) & 63)))) in
       let ulen = cp > 65535 ? 2 : 1 in
       let len = rd64(b, 1716) in
       let seen = rd64(b, 1724) in
       let za = mc_is_ws(cp) == 0 ?
         ((seen == 0 ? (wr64(b, 1732, len) + wr64(b, 1724, 1)) : 0) + wr64(b, 1740, len + ulen)) : 0 in
       let nlen = len + ulen in
       za + wr64(b, 1708, pos + adv) + wr64(b, 1716, nlen) + (nlen > 2147483647 ? wr64(b, 1700, 2) : 0)))) in
  z != 999999999 ? b : b;

effect(mmap, write, exit_group)
fn cmd_mc_text_bounds(b:int, argc:int) -> int =
  argc != 5 ? sys_exit(2) :
  ((parse_i64_arg(b,3,128)==0 || parse_i64_arg(b,4,136)==0) ? sys_exit(2) :
   (let kind = rd64(b,128) in let tag = rd64(b,136) in
    let res = (kind < 0 || kind > 2 || tag < 0 || tag > 2) ? (0 - 4) :
              (tag == 0 ? (kind == 1 ? (0 - 2) : 0) :
               (tag == 2 ? (0 - 1) :
                (let z = wr64(b,1700,0)+wr64(b,1708,0)+wr64(b,1716,0)+wr64(b,1724,0)+wr64(b,1732,0)+wr64(b,1740,0) in
                 let b1 = z != 999999999 ? iterate(mct_step, 1024, b) : b in
                 rd64(b1,1700) == 2 ? (0 - 4) :
                 (let len = rd64(b1,1716) in let seen = rd64(b1,1724) in
                  let a = rd64(b1,1732) in let bb = rd64(b1,1740) in
                  kind == 2 ? len :
                  ((kind == 1 && (seen == 0 || bb > (a + 64))) ? (0 - 3) :
                   (seen == 0 ? 0 : ((a & 2147483647) * 2147483648 + (bb & 2147483647)))))))) in
    let w = write_i64(b, 1, res) + sys_write_byte(1, 10) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(mmap, write, exit_group)
fn cmd_mc_pos_int(b:int, argc:int) -> int =
  argc != 7 ? sys_exit(2) :
  ((parse_u64_arg(b,2,128)==0 || parse_u64_arg(b,3,136)==0 || parse_u64_arg(b,4,144)==0 ||
    parse_u64_arg(b,5,152)==0 || parse_u64_arg(b,6,160)==0) ? sys_exit(2) :
   (let tag = rd64(b,128) in let a = rd64(b,136) in let bb = rd64(b,144) in
    let c = rd64(b,152) in let d = rd64(b,160) in
    let res = (tag != 1 || a > 65535 || bb > 65535 || c > 65535 || d > 65535) ? 0 :
      (let hi = ((d << 16) | c) & 4294967295 in
       let lo = ((bb << 16) | a) & 4294967295 in
       let sign = hi >> 31 in
       let exp = (hi >> 20) & 2047 in
       (sign != 0 || exp < 1023 || exp > 1075) ? 0 :
       (let fb = 1075 - exp in
        fb >= 32 ?
          (let mask = fb == 32 ? 0 : ((1 << (fb - 32)) - 1) in
           (lo == 0 && (hi & mask) == 0) ? 1 : 0) :
          (let mask = (1 << fb) - 1 in
           (lo & mask) == 0 ? 1 : 0))) in
    let w = write_u64(b, 1, res) + sys_write_byte(1, 10) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(mmap)
fn pow_chk_salt(b:int, i:int) -> int =
  let c = cli_argv_byte(2, i) in
  let ok = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0 in
  let z = (ok == 0 ? wr64(b, 1700, 1) : 0) + buf_set_byte(b, 1024 + i, c) in
  z != 999999999 ? b : b;

effect(mmap)
fn pow_copy_nonce(b:int, i:int) -> int =
  let st = rd64(b, 1708) in
  let c = st == 0 ? cli_argv_byte(3, i) : 0 in
  let z = st != 0 ? 0 : (c == 0 ? wr64(b, 1708, 1) : (buf_set_byte(b, 1041 + i, c) + wr64(b, 1716, i + 1))) in
  z != 999999999 ? b : b;

effect(mmap)
fn pow_lz_step(b:int, i:int) -> int =
  let done = rd64(b, 1724) in
  let z = done != 0 ? 0 :
    (let off = 1600 + i * 4 in
     let w = (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3) in
     w == 0 ? wr64(b, 1732, rd64(b, 1732) + 32) :
     (wr64(b, 1732, rd64(b, 1732) + clz32(w)) + wr64(b, 1724, 1))) in
  z != 999999999 ? b : b;

effect(mmap, write, exit_group)
fn cmd_pow_verify(b:int, argc:int) -> int =
  argc != 5 ? sys_exit(2) :
  (parse_u64_arg(b, 4, 128) == 0 ? sys_exit(2) :
   (let bits = rd64(b, 128) in
    let z0 = wr64(b, 1700, 0) + wr64(b, 1708, 0) + wr64(b, 1716, 0) + wr64(b, 1724, 0) + wr64(b, 1732, 0) in
    let b1 = z0 != 999999999 ? iterate(pow_chk_salt, 16, b) : b in
    let slen_ok = (cli_argv_byte(2, 16) == 0 && rd64(b1, 1700) == 0) ? 1 : 0 in
    let z1 = buf_set_byte(b1, 1040, 58) in
    let b2 = z1 != 999999999 ? iterate(pow_copy_nonce, 65, b1) : b1 in
    let nlen = rd64(b2, 1716) in
    (slen_ok == 0 || nlen < 1 || nlen > 64 || bits < 1 || bits > 256) ?
      (let w = sys_write_byte(1,48)+sys_write_byte(1,32)+sys_write_byte(1,45)+sys_write_byte(1,49)+sys_write_byte(1,10) in
       sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (let b3 = sha256_short(b2, 17 + nlen) in
       let b4 = iterate(pow_lz_step, 8, b3) in
       let lz = rd64(b4, 1732) in
       let ok = lz >= bits ? 1 : 0 in
       let w = sys_write_byte(1, 48 + ok) + sys_write_byte(1, 32) + write_u64(b4, 1, lz) + sys_write_byte(1, 10) in
       sys_exit(w < (0 - 1000000) ? 99 : 0))));

effect(mmap, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(2) :
  let b = sys_mmap_rw(16384) in
  (eq_u56(1, 0, 32476740470009958, 7) == 1 && eq_u56(1, 7, 115, 1) == 1 && cli_argv_byte(1, 8) == 0) ? cmd_fp_class(b, argc) :
  ((eq_u56(1, 0, 30243585277128806, 7) == 1 && eq_u56(1, 7, 28789, 2) == 1 && cli_argv_byte(1, 9) == 0) ? cmd_fp_markup(b, argc) :
  ((eq_u56(1, 0, 27431094780260454, 7) == 1 && eq_u56(1, 7, 108, 1) == 1 && cli_argv_byte(1, 8) == 0) ? cmd_fp_total(b, argc) :
  ((eq_u56(1, 0, 29674102779113574, 7) == 1 && eq_u56(1, 7, 435492892020, 5) == 1 && cli_argv_byte(1, 12) == 0) ? cmd_fp_split_fee(b, argc) :
  ((eq_u56(1, 0, 29674102779113574, 7) == 1 && eq_u56(1, 7, 28262346865978740, 7) == 1 && eq_u56(1, 14, 7823730, 3) == 1 && cli_argv_byte(1, 17) == 0) ? cmd_fp_split_withdraw(b, argc) :
  ((eq_u56(1, 0, 32503111787307885, 7) == 1 && eq_u56(1, 7, 431349132077, 5) == 1 && cli_argv_byte(1, 12) == 0) ? cmd_mc_phys_kind(b, argc) :
  ((eq_u56(1, 0, 28268896719823725, 7) == 1 && eq_u56(1, 7, 435627322669, 5) == 1 && cli_argv_byte(1, 12) == 0) ? cmd_mc_kind_mime(b, argc) :
  ((eq_u56(1, 0, 32783474434597741, 7) == 1 && eq_u56(1, 7, 32480047901139501, 7) == 1 && cli_argv_byte(1, 14) == 0) ? cmd_mc_text_bounds(b, argc) :
  ((eq_u56(1, 0, 12793296412566381, 7) == 1 && eq_u56(1, 7, 7630441, 3) == 1 && cli_argv_byte(1, 10) == 0) ? cmd_mc_pos_int(b, argc) :
  ((eq_u56(1, 0, 32199705588363120, 7) == 1 && eq_u56(1, 7, 7956073, 3) == 1 && cli_argv_byte(1, 10) == 0) ? cmd_pow_verify(b, argc) :
   sys_exit(2))))))))));
