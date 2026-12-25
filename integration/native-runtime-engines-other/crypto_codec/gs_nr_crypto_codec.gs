effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? sys_write_byte(fd, p & 255) : 0 in
  let w1 = n >= 2 ? sys_write_byte(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? sys_write_byte(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? sys_write_byte(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? sys_write_byte(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? sys_write_byte(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? sys_write_byte(fd, (p >> 48) & 255) : 0 in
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
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071268477358933, 7) in
  let w1 = put_u56(2, 32763713042984237, 7) in
  let w2 = put_u56(2, 32405339814261605, 7) in
  let w3 = put_u56(2, 23397840259801448, 7) in
  let w4 = put_u56(2, 31074537145651796, 7) in
  let w5 = put_u56(2, 23173664089585270, 7) in
  let w6 = put_u56(2, 12798750885968928, 7) in
  let w7 = put_u56(2, 9118681294663269, 7) in
  let w8 = put_u56(2, 29309115068208211, 7) in
  let w9 = put_u56(2, 31353009538431077, 7) in
  let w10 = put_u56(2, 2911804353176932, 7) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;

effect(write)
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 22616207989363278, 7) in
  let w1 = put_u56(1, 19496880616460116, 7) in
  let w2 = put_u56(1, 23721191438245699, 7) in
  let w3 = put_u56(1, 2897554040968005, 7) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_err_sha(d:int) -> int =
  let w0 = put_u56(2, 18375396404908613, 7) in
  let w1 = put_u56(2, 11352795136351, 6) in
  w0 + w1;

effect(write)
fn put_err_fnv(d:int) -> int =
  let w0 = put_u56(2, 24292912151024197, 7) in
  let w1 = put_u56(2, 11352795136351, 6) in
  w0 + w1;

effect(write)
fn put_err_hex(d:int) -> int =
  let w0 = put_u56(2, 24845975089730117, 7) in
  let w1 = put_u56(2, 11352795136351, 6) in
  w0 + w1;

effect(write)
fn put_err_hex_odd(d:int) -> int =
  let w0 = put_u56(2, 24845975089730117, 7) in
  let w1 = put_u56(2, 44095000415, 5) in
  w0 + w1;

effect(write)
fn put_err_hex_len(d:int) -> int =
  let w0 = put_u56(2, 24845975089730117, 7) in
  let w1 = put_u56(2, 44262837343, 5) in
  w0 + w1;

effect(write)
fn put_err_hex_char(d:int) -> int =
  let w0 = put_u56(2, 24845975089730117, 7) in
  let w1 = put_u56(2, 11348398850911, 6) in
  w0 + w1;

effect(write)
fn put_err_cmd(d:int) -> int =
  let w0 = put_u56(2, 19225250173702725, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_sha256(ai:int) -> int =
  ((eq_u56(ai, 0, 59602106411123, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_fnv64(ai:int) -> int =
  ((eq_u56(ai, 0, 224252030566, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_hex_encode(ai:int) -> int =
  ((eq_u56(ai, 0, 27987403527972200, 7) == 1) && (eq_u56(ai, 7, 6644847, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_hex_decode(ai:int) -> int =
  ((eq_u56(ai, 0, 27977503628354920, 7) == 1) && (eq_u56(ai, 7, 6644847, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

// --- Hex output ---
effect(write)
fn put_hex_dig(d:int) -> int =
  sys_write_byte(1, d < 10 ? (48 + d) : (87 + d));

effect(write)
fn put_hex2(b:int) -> int =
  let w0 = put_hex_dig((b >> 4) & 15) in
  let w1 = put_hex_dig(b & 15) in
  w0 + w1;

effect(write)
fn put_hex32(v:int) -> int =
  let w0 = put_hex2((v >> 24) & 255) in
  let w1 = put_hex2((v >> 16) & 255) in
  let w2 = put_hex2((v >> 8) & 255) in
  let w3 = put_hex2(v & 255) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_hex64(v:int) -> int =
  let w0 = put_hex32((v >> 32) & 4294967295) in
  let w1 = put_hex32(v & 4294967295) in
  w0 + w1;

// --- argv[2] length (up to 520 bytes) ---
fn len1(p:int) -> int = cli_argv_byte(2, p) != 0 ? (p + 1) : p;
fn len4(p:int) -> int = len1(len1(len1(len1(p))));
fn len16(p:int) -> int = len4(len4(len4(len4(p))));
fn len64(p:int) -> int = len16(len16(len16(len16(p))));
fn len256(p:int) -> int = len64(len64(len64(len64(p))));
fn argv2_len(d:int) -> int = len16(len256(len256(0)));

// --- FNV-1a 64-bit (up to 256 bytes) ---
fn fnv_step(p:int, n:int, h:int) -> int =
  p >= n ? h : ((h ^ cli_argv_byte(2, p)) * 1099511628211);

fn fnv4(p:int, n:int, h:int) -> int =
  let h0 = fnv_step(p, n, h) in
  let h1 = fnv_step(p + 1, n, h0) in
  let h2 = fnv_step(p + 2, n, h1) in
  fnv_step(p + 3, n, h2);

fn fnv16(p:int, n:int, h:int) -> int =
  let h0 = fnv4(p, n, h) in
  let h1 = fnv4(p + 4, n, h0) in
  let h2 = fnv4(p + 8, n, h1) in
  fnv4(p + 12, n, h2);

fn fnv64_run(p:int, n:int, h:int) -> int =
  let h0 = fnv16(p, n, h) in
  let h1 = fnv16(p + 16, n, h0) in
  let h2 = fnv16(p + 32, n, h1) in
  fnv16(p + 48, n, h2);

fn fnv256_run(n:int) -> int =
  let init = 0 - 3750763034362895579 in
  let h0 = fnv64_run(0, n, init) in
  let h1 = fnv64_run(64, n, h0) in
  let h2 = fnv64_run(128, n, h1) in
  fnv64_run(192, n, h2);

// --- hex-encode (up to 256 bytes) ---
effect(write)
fn he1(p:int, n:int) -> int = p >= n ? 0 : put_hex2(cli_argv_byte(2, p));
effect(write)
fn he4(p:int, n:int) -> int = he1(p, n) + he1(p + 1, n) + he1(p + 2, n) + he1(p + 3, n);
effect(write)
fn he16(p:int, n:int) -> int = he4(p, n) + he4(p + 4, n) + he4(p + 8, n) + he4(p + 12, n);
effect(write)
fn he64(p:int, n:int) -> int = he16(p, n) + he16(p + 16, n) + he16(p + 32, n) + he16(p + 48, n);
effect(write)
fn he256(n:int) -> int = he64(0, n) + he64(64, n) + he64(128, n) + he64(192, n);

// --- hex-decode (up to 512 hex chars = 256 bytes) ---
fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 97 && c <= 102) ? (c - 87) :
   ((c >= 65 && c <= 70) ? (c - 55) : (0 - 1)));

fn hd_ok1(p:int, n:int) -> int = p >= n ? 1 : (hex_val(cli_argv_byte(2, p)) >= 0 ? 1 : 0);
fn hd_ok4(p:int, n:int) -> int =
  hd_ok1(p, n) == 0 ? 0 : (hd_ok1(p + 1, n) == 0 ? 0 : (hd_ok1(p + 2, n) == 0 ? 0 : hd_ok1(p + 3, n)));
fn hd_ok16(p:int, n:int) -> int =
  hd_ok4(p, n) == 0 ? 0 : (hd_ok4(p + 4, n) == 0 ? 0 : (hd_ok4(p + 8, n) == 0 ? 0 : hd_ok4(p + 12, n)));
fn hd_ok64(p:int, n:int) -> int =
  hd_ok16(p, n) == 0 ? 0 : (hd_ok16(p + 16, n) == 0 ? 0 : (hd_ok16(p + 32, n) == 0 ? 0 : hd_ok16(p + 48, n)));
fn hd_ok256(p:int, n:int) -> int =
  hd_ok64(p, n) == 0 ? 0 : (hd_ok64(p + 64, n) == 0 ? 0 : (hd_ok64(p + 128, n) == 0 ? 0 : hd_ok64(p + 192, n)));
fn hd_ok512(n:int) -> int = hd_ok256(0, n) == 0 ? 0 : hd_ok256(256, n);

effect(write)
fn hd_em1(i:int, m:int) -> int =
  i >= m ? 0 :
  sys_write_byte(1, (hex_val(cli_argv_byte(2, i * 2)) << 4) | hex_val(cli_argv_byte(2, i * 2 + 1)));
effect(write)
fn hd_em4(i:int, m:int) -> int = hd_em1(i, m) + hd_em1(i + 1, m) + hd_em1(i + 2, m) + hd_em1(i + 3, m);
effect(write)
fn hd_em16(i:int, m:int) -> int = hd_em4(i, m) + hd_em4(i + 4, m) + hd_em4(i + 8, m) + hd_em4(i + 12, m);
effect(write)
fn hd_em64(i:int, m:int) -> int = hd_em16(i, m) + hd_em16(i + 16, m) + hd_em16(i + 32, m) + hd_em16(i + 48, m);
effect(write)
fn hd_em256(m:int) -> int = hd_em64(0, m) + hd_em64(64, m) + hd_em64(128, m) + hd_em64(192, m);

// --- FIPS 180-4 SHA-256 (up to 4 blocks = 247 bytes) ---
fn rotr32(x:int, r:int) -> int =
  (((x & 4294967295) >> r) | ((x << (32 - r)) & 4294967295)) & 4294967295;

fn sha_wnext(w16:int, w15:int, w7:int, w2:int) -> int =
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ ((w15 & 4294967295) >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ ((w2 & 4294967295) >> 10) in
  (w16 + s0 + w7 + s1) & 4294967295;

fn sha_t1(e:int, f:int, g:int, h:int, w:int, k:int) -> int =
  let s1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = (e & f) ^ ((e ^ 4294967295) & g) in
  (h + s1 + ch + k + w) & 4294967295;

fn sha_t2(a:int, b:int, c:int) -> int =
  let s0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let maj = (a & b) ^ (a & c) ^ (b & c) in
  (s0 + maj) & 4294967295;

// Padded message byte at offset idx in nblk*64 bytes
fn sha_byte(idx:int, mlen:int, nblk:int) -> int =
  idx < mlen ? cli_argv_byte(2, idx) :
  (idx == mlen ? 128 :
   (let tot = nblk * 64 in
    idx >= (tot - 8) ?
      (let sh = (tot - 1 - idx) * 8 in
       ((mlen * 8) >> sh) & 255) :
      0));

fn sha_word(idx:int, mlen:int, nblk:int) -> int =
  (sha_byte(idx, mlen, nblk) << 24) |
  (sha_byte(idx + 1, mlen, nblk) << 16) |
  (sha_byte(idx + 2, mlen, nblk) << 8) |
  sha_byte(idx + 3, mlen, nblk);

fn sha256_compress(sel_blk:int, mlen:int, h01:int, h23:int, h45:int, h67:int) -> int =
  let sel = sel_blk >> 8 in
  let blk = sel_blk & 255 in
  let base = blk * 64 in
  let nblk = ((mlen + 9) + 63) / 64 in
  let w0 = sha_word(base + 0, mlen, nblk) in
  let w1 = sha_word(base + 4, mlen, nblk) in
  let w2 = sha_word(base + 8, mlen, nblk) in
  let w3 = sha_word(base + 12, mlen, nblk) in
  let w4 = sha_word(base + 16, mlen, nblk) in
  let w5 = sha_word(base + 20, mlen, nblk) in
  let w6 = sha_word(base + 24, mlen, nblk) in
  let w7 = sha_word(base + 28, mlen, nblk) in
  let w8 = sha_word(base + 32, mlen, nblk) in
  let w9 = sha_word(base + 36, mlen, nblk) in
  let w10 = sha_word(base + 40, mlen, nblk) in
  let w11 = sha_word(base + 44, mlen, nblk) in
  let w12 = sha_word(base + 48, mlen, nblk) in
  let w13 = sha_word(base + 52, mlen, nblk) in
  let w14 = sha_word(base + 56, mlen, nblk) in
  let w15 = sha_word(base + 60, mlen, nblk) in
  let w16 = sha_wnext(w0, w1, w9, w14) in
  let w17 = sha_wnext(w1, w2, w10, w15) in
  let w18 = sha_wnext(w2, w3, w11, w16) in
  let w19 = sha_wnext(w3, w4, w12, w17) in
  let w20 = sha_wnext(w4, w5, w13, w18) in
  let w21 = sha_wnext(w5, w6, w14, w19) in
  let w22 = sha_wnext(w6, w7, w15, w20) in
  let w23 = sha_wnext(w7, w8, w16, w21) in
  let w24 = sha_wnext(w8, w9, w17, w22) in
  let w25 = sha_wnext(w9, w10, w18, w23) in
  let w26 = sha_wnext(w10, w11, w19, w24) in
  let w27 = sha_wnext(w11, w12, w20, w25) in
  let w28 = sha_wnext(w12, w13, w21, w26) in
  let w29 = sha_wnext(w13, w14, w22, w27) in
  let w30 = sha_wnext(w14, w15, w23, w28) in
  let w31 = sha_wnext(w15, w16, w24, w29) in
  let w32 = sha_wnext(w16, w17, w25, w30) in
  let w33 = sha_wnext(w17, w18, w26, w31) in
  let w34 = sha_wnext(w18, w19, w27, w32) in
  let w35 = sha_wnext(w19, w20, w28, w33) in
  let w36 = sha_wnext(w20, w21, w29, w34) in
  let w37 = sha_wnext(w21, w22, w30, w35) in
  let w38 = sha_wnext(w22, w23, w31, w36) in
  let w39 = sha_wnext(w23, w24, w32, w37) in
  let w40 = sha_wnext(w24, w25, w33, w38) in
  let w41 = sha_wnext(w25, w26, w34, w39) in
  let w42 = sha_wnext(w26, w27, w35, w40) in
  let w43 = sha_wnext(w27, w28, w36, w41) in
  let w44 = sha_wnext(w28, w29, w37, w42) in
  let w45 = sha_wnext(w29, w30, w38, w43) in
  let w46 = sha_wnext(w30, w31, w39, w44) in
  let w47 = sha_wnext(w31, w32, w40, w45) in
  let w48 = sha_wnext(w32, w33, w41, w46) in
  let w49 = sha_wnext(w33, w34, w42, w47) in
  let w50 = sha_wnext(w34, w35, w43, w48) in
  let w51 = sha_wnext(w35, w36, w44, w49) in
  let w52 = sha_wnext(w36, w37, w45, w50) in
  let w53 = sha_wnext(w37, w38, w46, w51) in
  let w54 = sha_wnext(w38, w39, w47, w52) in
  let w55 = sha_wnext(w39, w40, w48, w53) in
  let w56 = sha_wnext(w40, w41, w49, w54) in
  let w57 = sha_wnext(w41, w42, w50, w55) in
  let w58 = sha_wnext(w42, w43, w51, w56) in
  let w59 = sha_wnext(w43, w44, w52, w57) in
  let w60 = sha_wnext(w44, w45, w53, w58) in
  let w61 = sha_wnext(w45, w46, w54, w59) in
  let w62 = sha_wnext(w46, w47, w55, w60) in
  let w63 = sha_wnext(w47, w48, w56, w61) in
  let h0 = (h01 >> 32) & 4294967295 in
  let h1 = h01 & 4294967295 in
  let h2 = (h23 >> 32) & 4294967295 in
  let h3 = h23 & 4294967295 in
  let h4 = (h45 >> 32) & 4294967295 in
  let h5 = h45 & 4294967295 in
  let h6 = (h67 >> 32) & 4294967295 in
  let h7 = h67 & 4294967295 in
  let t1_0 = sha_t1(h4, h5, h6, h7, w0, 1116352408) in
  let t2_0 = sha_t2(h0, h1, h2) in
  let a_0 = (t1_0 + t2_0) & 4294967295 in
  let e_0 = (h3 + t1_0) & 4294967295 in
  let t1_1 = sha_t1(e_0, h4, h5, h6, w1, 1899447441) in
  let t2_1 = sha_t2(a_0, h0, h1) in
  let a_1 = (t1_1 + t2_1) & 4294967295 in
  let e_1 = (h2 + t1_1) & 4294967295 in
  let t1_2 = sha_t1(e_1, e_0, h4, h5, w2, 3049323471) in
  let t2_2 = sha_t2(a_1, a_0, h0) in
  let a_2 = (t1_2 + t2_2) & 4294967295 in
  let e_2 = (h1 + t1_2) & 4294967295 in
  let t1_3 = sha_t1(e_2, e_1, e_0, h4, w3, 3921009573) in
  let t2_3 = sha_t2(a_2, a_1, a_0) in
  let a_3 = (t1_3 + t2_3) & 4294967295 in
  let e_3 = (h0 + t1_3) & 4294967295 in
  let t1_4 = sha_t1(e_3, e_2, e_1, e_0, w4, 961987163) in
  let t2_4 = sha_t2(a_3, a_2, a_1) in
  let a_4 = (t1_4 + t2_4) & 4294967295 in
  let e_4 = (a_0 + t1_4) & 4294967295 in
  let t1_5 = sha_t1(e_4, e_3, e_2, e_1, w5, 1508970993) in
  let t2_5 = sha_t2(a_4, a_3, a_2) in
  let a_5 = (t1_5 + t2_5) & 4294967295 in
  let e_5 = (a_1 + t1_5) & 4294967295 in
  let t1_6 = sha_t1(e_5, e_4, e_3, e_2, w6, 2453635748) in
  let t2_6 = sha_t2(a_5, a_4, a_3) in
  let a_6 = (t1_6 + t2_6) & 4294967295 in
  let e_6 = (a_2 + t1_6) & 4294967295 in
  let t1_7 = sha_t1(e_6, e_5, e_4, e_3, w7, 2870763221) in
  let t2_7 = sha_t2(a_6, a_5, a_4) in
  let a_7 = (t1_7 + t2_7) & 4294967295 in
  let e_7 = (a_3 + t1_7) & 4294967295 in
  let t1_8 = sha_t1(e_7, e_6, e_5, e_4, w8, 3624381080) in
  let t2_8 = sha_t2(a_7, a_6, a_5) in
  let a_8 = (t1_8 + t2_8) & 4294967295 in
  let e_8 = (a_4 + t1_8) & 4294967295 in
  let t1_9 = sha_t1(e_8, e_7, e_6, e_5, w9, 310598401) in
  let t2_9 = sha_t2(a_8, a_7, a_6) in
  let a_9 = (t1_9 + t2_9) & 4294967295 in
  let e_9 = (a_5 + t1_9) & 4294967295 in
  let t1_10 = sha_t1(e_9, e_8, e_7, e_6, w10, 607225278) in
  let t2_10 = sha_t2(a_9, a_8, a_7) in
  let a_10 = (t1_10 + t2_10) & 4294967295 in
  let e_10 = (a_6 + t1_10) & 4294967295 in
  let t1_11 = sha_t1(e_10, e_9, e_8, e_7, w11, 1426881987) in
  let t2_11 = sha_t2(a_10, a_9, a_8) in
  let a_11 = (t1_11 + t2_11) & 4294967295 in
  let e_11 = (a_7 + t1_11) & 4294967295 in
  let t1_12 = sha_t1(e_11, e_10, e_9, e_8, w12, 1925078388) in
  let t2_12 = sha_t2(a_11, a_10, a_9) in
  let a_12 = (t1_12 + t2_12) & 4294967295 in
  let e_12 = (a_8 + t1_12) & 4294967295 in
  let t1_13 = sha_t1(e_12, e_11, e_10, e_9, w13, 2162078206) in
  let t2_13 = sha_t2(a_12, a_11, a_10) in
  let a_13 = (t1_13 + t2_13) & 4294967295 in
  let e_13 = (a_9 + t1_13) & 4294967295 in
  let t1_14 = sha_t1(e_13, e_12, e_11, e_10, w14, 2614888103) in
  let t2_14 = sha_t2(a_13, a_12, a_11) in
  let a_14 = (t1_14 + t2_14) & 4294967295 in
  let e_14 = (a_10 + t1_14) & 4294967295 in
  let t1_15 = sha_t1(e_14, e_13, e_12, e_11, w15, 3248222580) in
  let t2_15 = sha_t2(a_14, a_13, a_12) in
  let a_15 = (t1_15 + t2_15) & 4294967295 in
  let e_15 = (a_11 + t1_15) & 4294967295 in
  let t1_16 = sha_t1(e_15, e_14, e_13, e_12, w16, 3835390401) in
  let t2_16 = sha_t2(a_15, a_14, a_13) in
  let a_16 = (t1_16 + t2_16) & 4294967295 in
  let e_16 = (a_12 + t1_16) & 4294967295 in
  let t1_17 = sha_t1(e_16, e_15, e_14, e_13, w17, 4022224774) in
  let t2_17 = sha_t2(a_16, a_15, a_14) in
  let a_17 = (t1_17 + t2_17) & 4294967295 in
  let e_17 = (a_13 + t1_17) & 4294967295 in
  let t1_18 = sha_t1(e_17, e_16, e_15, e_14, w18, 264347078) in
  let t2_18 = sha_t2(a_17, a_16, a_15) in
  let a_18 = (t1_18 + t2_18) & 4294967295 in
  let e_18 = (a_14 + t1_18) & 4294967295 in
  let t1_19 = sha_t1(e_18, e_17, e_16, e_15, w19, 604807628) in
  let t2_19 = sha_t2(a_18, a_17, a_16) in
  let a_19 = (t1_19 + t2_19) & 4294967295 in
  let e_19 = (a_15 + t1_19) & 4294967295 in
  let t1_20 = sha_t1(e_19, e_18, e_17, e_16, w20, 770255983) in
  let t2_20 = sha_t2(a_19, a_18, a_17) in
  let a_20 = (t1_20 + t2_20) & 4294967295 in
  let e_20 = (a_16 + t1_20) & 4294967295 in
  let t1_21 = sha_t1(e_20, e_19, e_18, e_17, w21, 1249150122) in
  let t2_21 = sha_t2(a_20, a_19, a_18) in
  let a_21 = (t1_21 + t2_21) & 4294967295 in
  let e_21 = (a_17 + t1_21) & 4294967295 in
  let t1_22 = sha_t1(e_21, e_20, e_19, e_18, w22, 1555081692) in
  let t2_22 = sha_t2(a_21, a_20, a_19) in
  let a_22 = (t1_22 + t2_22) & 4294967295 in
  let e_22 = (a_18 + t1_22) & 4294967295 in
  let t1_23 = sha_t1(e_22, e_21, e_20, e_19, w23, 1996064986) in
  let t2_23 = sha_t2(a_22, a_21, a_20) in
  let a_23 = (t1_23 + t2_23) & 4294967295 in
  let e_23 = (a_19 + t1_23) & 4294967295 in
  let t1_24 = sha_t1(e_23, e_22, e_21, e_20, w24, 2554220882) in
  let t2_24 = sha_t2(a_23, a_22, a_21) in
  let a_24 = (t1_24 + t2_24) & 4294967295 in
  let e_24 = (a_20 + t1_24) & 4294967295 in
  let t1_25 = sha_t1(e_24, e_23, e_22, e_21, w25, 2821834349) in
  let t2_25 = sha_t2(a_24, a_23, a_22) in
  let a_25 = (t1_25 + t2_25) & 4294967295 in
  let e_25 = (a_21 + t1_25) & 4294967295 in
  let t1_26 = sha_t1(e_25, e_24, e_23, e_22, w26, 2952996808) in
  let t2_26 = sha_t2(a_25, a_24, a_23) in
  let a_26 = (t1_26 + t2_26) & 4294967295 in
  let e_26 = (a_22 + t1_26) & 4294967295 in
  let t1_27 = sha_t1(e_26, e_25, e_24, e_23, w27, 3210313671) in
  let t2_27 = sha_t2(a_26, a_25, a_24) in
  let a_27 = (t1_27 + t2_27) & 4294967295 in
  let e_27 = (a_23 + t1_27) & 4294967295 in
  let t1_28 = sha_t1(e_27, e_26, e_25, e_24, w28, 3336571891) in
  let t2_28 = sha_t2(a_27, a_26, a_25) in
  let a_28 = (t1_28 + t2_28) & 4294967295 in
  let e_28 = (a_24 + t1_28) & 4294967295 in
  let t1_29 = sha_t1(e_28, e_27, e_26, e_25, w29, 3584528711) in
  let t2_29 = sha_t2(a_28, a_27, a_26) in
  let a_29 = (t1_29 + t2_29) & 4294967295 in
  let e_29 = (a_25 + t1_29) & 4294967295 in
  let t1_30 = sha_t1(e_29, e_28, e_27, e_26, w30, 113926993) in
  let t2_30 = sha_t2(a_29, a_28, a_27) in
  let a_30 = (t1_30 + t2_30) & 4294967295 in
  let e_30 = (a_26 + t1_30) & 4294967295 in
  let t1_31 = sha_t1(e_30, e_29, e_28, e_27, w31, 338241895) in
  let t2_31 = sha_t2(a_30, a_29, a_28) in
  let a_31 = (t1_31 + t2_31) & 4294967295 in
  let e_31 = (a_27 + t1_31) & 4294967295 in
  let t1_32 = sha_t1(e_31, e_30, e_29, e_28, w32, 666307205) in
  let t2_32 = sha_t2(a_31, a_30, a_29) in
  let a_32 = (t1_32 + t2_32) & 4294967295 in
  let e_32 = (a_28 + t1_32) & 4294967295 in
  let t1_33 = sha_t1(e_32, e_31, e_30, e_29, w33, 773529912) in
  let t2_33 = sha_t2(a_32, a_31, a_30) in
  let a_33 = (t1_33 + t2_33) & 4294967295 in
  let e_33 = (a_29 + t1_33) & 4294967295 in
  let t1_34 = sha_t1(e_33, e_32, e_31, e_30, w34, 1294757372) in
  let t2_34 = sha_t2(a_33, a_32, a_31) in
  let a_34 = (t1_34 + t2_34) & 4294967295 in
  let e_34 = (a_30 + t1_34) & 4294967295 in
  let t1_35 = sha_t1(e_34, e_33, e_32, e_31, w35, 1396182291) in
  let t2_35 = sha_t2(a_34, a_33, a_32) in
  let a_35 = (t1_35 + t2_35) & 4294967295 in
  let e_35 = (a_31 + t1_35) & 4294967295 in
  let t1_36 = sha_t1(e_35, e_34, e_33, e_32, w36, 1695183700) in
  let t2_36 = sha_t2(a_35, a_34, a_33) in
  let a_36 = (t1_36 + t2_36) & 4294967295 in
  let e_36 = (a_32 + t1_36) & 4294967295 in
  let t1_37 = sha_t1(e_36, e_35, e_34, e_33, w37, 1986661051) in
  let t2_37 = sha_t2(a_36, a_35, a_34) in
  let a_37 = (t1_37 + t2_37) & 4294967295 in
  let e_37 = (a_33 + t1_37) & 4294967295 in
  let t1_38 = sha_t1(e_37, e_36, e_35, e_34, w38, 2177026350) in
  let t2_38 = sha_t2(a_37, a_36, a_35) in
  let a_38 = (t1_38 + t2_38) & 4294967295 in
  let e_38 = (a_34 + t1_38) & 4294967295 in
  let t1_39 = sha_t1(e_38, e_37, e_36, e_35, w39, 2456956037) in
  let t2_39 = sha_t2(a_38, a_37, a_36) in
  let a_39 = (t1_39 + t2_39) & 4294967295 in
  let e_39 = (a_35 + t1_39) & 4294967295 in
  let t1_40 = sha_t1(e_39, e_38, e_37, e_36, w40, 2730485921) in
  let t2_40 = sha_t2(a_39, a_38, a_37) in
  let a_40 = (t1_40 + t2_40) & 4294967295 in
  let e_40 = (a_36 + t1_40) & 4294967295 in
  let t1_41 = sha_t1(e_40, e_39, e_38, e_37, w41, 2820302411) in
  let t2_41 = sha_t2(a_40, a_39, a_38) in
  let a_41 = (t1_41 + t2_41) & 4294967295 in
  let e_41 = (a_37 + t1_41) & 4294967295 in
  let t1_42 = sha_t1(e_41, e_40, e_39, e_38, w42, 3259730800) in
  let t2_42 = sha_t2(a_41, a_40, a_39) in
  let a_42 = (t1_42 + t2_42) & 4294967295 in
  let e_42 = (a_38 + t1_42) & 4294967295 in
  let t1_43 = sha_t1(e_42, e_41, e_40, e_39, w43, 3345764771) in
  let t2_43 = sha_t2(a_42, a_41, a_40) in
  let a_43 = (t1_43 + t2_43) & 4294967295 in
  let e_43 = (a_39 + t1_43) & 4294967295 in
  let t1_44 = sha_t1(e_43, e_42, e_41, e_40, w44, 3516065817) in
  let t2_44 = sha_t2(a_43, a_42, a_41) in
  let a_44 = (t1_44 + t2_44) & 4294967295 in
  let e_44 = (a_40 + t1_44) & 4294967295 in
  let t1_45 = sha_t1(e_44, e_43, e_42, e_41, w45, 3600352804) in
  let t2_45 = sha_t2(a_44, a_43, a_42) in
  let a_45 = (t1_45 + t2_45) & 4294967295 in
  let e_45 = (a_41 + t1_45) & 4294967295 in
  let t1_46 = sha_t1(e_45, e_44, e_43, e_42, w46, 4094571909) in
  let t2_46 = sha_t2(a_45, a_44, a_43) in
  let a_46 = (t1_46 + t2_46) & 4294967295 in
  let e_46 = (a_42 + t1_46) & 4294967295 in
  let t1_47 = sha_t1(e_46, e_45, e_44, e_43, w47, 275423344) in
  let t2_47 = sha_t2(a_46, a_45, a_44) in
  let a_47 = (t1_47 + t2_47) & 4294967295 in
  let e_47 = (a_43 + t1_47) & 4294967295 in
  let t1_48 = sha_t1(e_47, e_46, e_45, e_44, w48, 430227734) in
  let t2_48 = sha_t2(a_47, a_46, a_45) in
  let a_48 = (t1_48 + t2_48) & 4294967295 in
  let e_48 = (a_44 + t1_48) & 4294967295 in
  let t1_49 = sha_t1(e_48, e_47, e_46, e_45, w49, 506948616) in
  let t2_49 = sha_t2(a_48, a_47, a_46) in
  let a_49 = (t1_49 + t2_49) & 4294967295 in
  let e_49 = (a_45 + t1_49) & 4294967295 in
  let t1_50 = sha_t1(e_49, e_48, e_47, e_46, w50, 659060556) in
  let t2_50 = sha_t2(a_49, a_48, a_47) in
  let a_50 = (t1_50 + t2_50) & 4294967295 in
  let e_50 = (a_46 + t1_50) & 4294967295 in
  let t1_51 = sha_t1(e_50, e_49, e_48, e_47, w51, 883997877) in
  let t2_51 = sha_t2(a_50, a_49, a_48) in
  let a_51 = (t1_51 + t2_51) & 4294967295 in
  let e_51 = (a_47 + t1_51) & 4294967295 in
  let t1_52 = sha_t1(e_51, e_50, e_49, e_48, w52, 958139571) in
  let t2_52 = sha_t2(a_51, a_50, a_49) in
  let a_52 = (t1_52 + t2_52) & 4294967295 in
  let e_52 = (a_48 + t1_52) & 4294967295 in
  let t1_53 = sha_t1(e_52, e_51, e_50, e_49, w53, 1322822218) in
  let t2_53 = sha_t2(a_52, a_51, a_50) in
  let a_53 = (t1_53 + t2_53) & 4294967295 in
  let e_53 = (a_49 + t1_53) & 4294967295 in
  let t1_54 = sha_t1(e_53, e_52, e_51, e_50, w54, 1537002063) in
  let t2_54 = sha_t2(a_53, a_52, a_51) in
  let a_54 = (t1_54 + t2_54) & 4294967295 in
  let e_54 = (a_50 + t1_54) & 4294967295 in
  let t1_55 = sha_t1(e_54, e_53, e_52, e_51, w55, 1747873779) in
  let t2_55 = sha_t2(a_54, a_53, a_52) in
  let a_55 = (t1_55 + t2_55) & 4294967295 in
  let e_55 = (a_51 + t1_55) & 4294967295 in
  let t1_56 = sha_t1(e_55, e_54, e_53, e_52, w56, 1955562222) in
  let t2_56 = sha_t2(a_55, a_54, a_53) in
  let a_56 = (t1_56 + t2_56) & 4294967295 in
  let e_56 = (a_52 + t1_56) & 4294967295 in
  let t1_57 = sha_t1(e_56, e_55, e_54, e_53, w57, 2024104815) in
  let t2_57 = sha_t2(a_56, a_55, a_54) in
  let a_57 = (t1_57 + t2_57) & 4294967295 in
  let e_57 = (a_53 + t1_57) & 4294967295 in
  let t1_58 = sha_t1(e_57, e_56, e_55, e_54, w58, 2227730452) in
  let t2_58 = sha_t2(a_57, a_56, a_55) in
  let a_58 = (t1_58 + t2_58) & 4294967295 in
  let e_58 = (a_54 + t1_58) & 4294967295 in
  let t1_59 = sha_t1(e_58, e_57, e_56, e_55, w59, 2361852424) in
  let t2_59 = sha_t2(a_58, a_57, a_56) in
  let a_59 = (t1_59 + t2_59) & 4294967295 in
  let e_59 = (a_55 + t1_59) & 4294967295 in
  let t1_60 = sha_t1(e_59, e_58, e_57, e_56, w60, 2428436474) in
  let t2_60 = sha_t2(a_59, a_58, a_57) in
  let a_60 = (t1_60 + t2_60) & 4294967295 in
  let e_60 = (a_56 + t1_60) & 4294967295 in
  let t1_61 = sha_t1(e_60, e_59, e_58, e_57, w61, 2756734187) in
  let t2_61 = sha_t2(a_60, a_59, a_58) in
  let a_61 = (t1_61 + t2_61) & 4294967295 in
  let e_61 = (a_57 + t1_61) & 4294967295 in
  let t1_62 = sha_t1(e_61, e_60, e_59, e_58, w62, 3204031479) in
  let t2_62 = sha_t2(a_61, a_60, a_59) in
  let a_62 = (t1_62 + t2_62) & 4294967295 in
  let e_62 = (a_58 + t1_62) & 4294967295 in
  let t1_63 = sha_t1(e_62, e_61, e_60, e_59, w63, 3329325298) in
  let t2_63 = sha_t2(a_62, a_61, a_60) in
  let a_63 = (t1_63 + t2_63) & 4294967295 in
  let e_63 = (a_59 + t1_63) & 4294967295 in
  sel == 0 ? ((((h0 + a_63) & 4294967295) << 32) | ((h1 + a_62) & 4294967295)) :
  (sel == 1 ? ((((h2 + a_61) & 4294967295) << 32) | ((h3 + a_60) & 4294967295)) :
   (sel == 2 ? ((((h4 + e_63) & 4294967295) << 32) | ((h5 + e_62) & 4294967295)) :
    ((((h6 + e_61) & 4294967295) << 32) | ((h7 + e_60) & 4294967295))));

effect(write, exit_group)
fn sha_emit(d01:int, d23:int, d45:int, d67:int) -> int =
  let w0 = put_hex64(d01) in
  let w1 = put_hex64(d23) in
  let w2 = put_hex64(d45) in
  let w3 = put_hex64(d67) in
  let w4 = sys_write_byte(1, 10) in
  sys_exit((w0 + w1 + w2 + w3 + w4) < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn sha_blk3(mlen:int, nblk:int, c01:int, c23:int, c45:int, c67:int) -> int =
  nblk <= 3 ? sha_emit(c01, c23, c45, c67) :
  (let r0 = sha256_compress(3, mlen, c01, c23, c45, c67) in
   let r1 = sha256_compress(259, mlen, c01, c23, c45, c67) in
   let r2 = sha256_compress(515, mlen, c01, c23, c45, c67) in
   let r3 = sha256_compress(771, mlen, c01, c23, c45, c67) in
   sha_emit(r0, r1, r2, r3));

effect(write, exit_group)
fn sha_blk2(mlen:int, nblk:int, b01:int, b23:int, b45:int, b67:int) -> int =
  nblk <= 2 ? sha_emit(b01, b23, b45, b67) :
  (let r0 = sha256_compress(2, mlen, b01, b23, b45, b67) in
   let r1 = sha256_compress(258, mlen, b01, b23, b45, b67) in
   let r2 = sha256_compress(514, mlen, b01, b23, b45, b67) in
   let r3 = sha256_compress(770, mlen, b01, b23, b45, b67) in
   sha_blk3(mlen, nblk, r0, r1, r2, r3));

effect(write, exit_group)
fn sha_blk1(mlen:int, nblk:int, a01:int, a23:int, a45:int, a67:int) -> int =
  nblk <= 1 ? sha_emit(a01, a23, a45, a67) :
  (let r0 = sha256_compress(1, mlen, a01, a23, a45, a67) in
   let r1 = sha256_compress(257, mlen, a01, a23, a45, a67) in
   let r2 = sha256_compress(513, mlen, a01, a23, a45, a67) in
   let r3 = sha256_compress(769, mlen, a01, a23, a45, a67) in
   sha_blk2(mlen, nblk, r0, r1, r2, r3));

effect(write, exit_group)
fn sha_blk0(mlen:int, nblk:int, i01:int, i23:int, i45:int, i67:int) -> int =
  let r0 = sha256_compress(0, mlen, i01, i23, i45, i67) in
  let r1 = sha256_compress(256, mlen, i01, i23, i45, i67) in
  let r2 = sha256_compress(512, mlen, i01, i23, i45, i67) in
  let r3 = sha256_compress(768, mlen, i01, i23, i45, i67) in
  sha_blk1(mlen, nblk, r0, r1, r2, r3);

effect(write, exit_group)
fn cmd_sha256_run(mlen:int) -> int =
  sha_blk0(mlen, ((mlen + 9) + 63) / 64, 7640891576010911365, 4354685563439150394, 5840696474761259148, 2270897967128956185);

effect(write, exit_group)
fn cmd_sha256(argc:int) -> int =
  argc != 3 ? (let w = put_err_sha(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  cmd_sha256_run(argv2_len(0));

effect(write, exit_group)
fn cmd_fnv64(argc:int) -> int =
  argc != 3 ? (let w = put_err_fnv(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let n = argv2_len(0) in
   let h = fnv256_run(n) in
   let w0 = put_hex64(h) in
   let w1 = sys_write_byte(1, 10) in
   sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn cmd_hex_encode(argc:int) -> int =
  argc != 3 ? (let w = put_err_hex(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let n = argv2_len(0) in
   let w0 = he256(n) in
   let w1 = sys_write_byte(1, 10) in
   sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn cmd_hex_decode(argc:int) -> int =
  argc != 3 ? (let w = put_err_hex(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let n = argv2_len(0) in
   (n & 1) != 0 ? (let w = put_err_hex_odd(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (n > 512 ? (let w = put_err_hex_len(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
    (hd_ok512(n) == 0 ? (let w = put_err_hex_char(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
     (let w0 = hd_em256(n >> 1) in
      let w1 = sys_write_byte(1, 10) in
      sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0)))));

effect(write, exit_group)
fn crypto_codec_main(d:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (is_selftest(1) == 1 ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_sha256(1) == 1 ? cmd_sha256(argc) :
    (is_fnv64(1) == 1 ? cmd_fnv64(argc) :
     (is_hex_encode(1) == 1 ? cmd_hex_encode(argc) :
      (is_hex_decode(1) == 1 ? cmd_hex_decode(argc) :
       (let w = put_err_cmd(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)))))));
