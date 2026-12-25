// Pure-GS Zero-Libc RFC 6455 WebSocket Upgrade & Binary-Frame Codec Gate
// Subsystem: selfhost-pure-gs/integrations/ws-revssh-pure-gs/ws_revssh_codec_gate.{gs,elf}
// Target service: myvpn-revssh-ws-bridge (wss://159-195-219-244.sslip.io/myvpn-revssh-v1 -> 127.0.0.1:20023)
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..2047]    : scratch shared by SHA-1 and std/base64 (std_base64_run uses 0..2042)
//   s[2048]       : magic 1465078065 ("WSR1")
//   s[2049]       : op
//                     1  = ws_accept           (A=Sec-WebSocket-Key -> out=28B Sec-WebSocket-Accept)
//                     2  = ws_parse_upgrade    (A=raw HTTP/1.1 request -> out=28B Sec-WebSocket-Accept, aux0=101, aux1=key_len)
//                     3  = ws_encode_frame     (A=payload, s[2051]=opcode(2/8/9/10), s[2052]=fin, s[2053]=masked, s[2054..2057]=mask -> out=wire frame)
//                     4  = ws_decode_frame     (A=wire frame, s[2053]=from_client(1/0) -> out=payload, aux0=fin, aux1=opcode, aux2=close_code)
//                     5  = ws_header_bounds    (s[2051]=len_hi, s[2052]=len_lo, s[2053]=opcode, s[2054]=from_client, s[2055]=masked, s[2056]=rsv, s[2057]=fin)
//                     99 = selftest            (8 internal RFC 6455 + 41B SSH banner checks; aux0=passed, aux1=total)
//   s[2050]       : lenA (0..2048)
//   s[2051..2057] : op parameters
//   s[2064..4111] : Input A bytes (0..255 each)
//   s[4128..6143] : Internal scratch (HTTP key extraction / selftest round-trip)
//   s[6144..8175] : Output bytes (max 2032 bytes)
//   s[8176]       : ok (1=PASS, 0=FAIL)
//   s[8177]       : err_code (0=OK, 1=bad_abi, 2=bad_len, 10..16=upgrade_err, 20..26=frame_err)
//   s[8178]       : out_len
//   s[8179]       : aux0 (HTTP 101 / fin / wire_len / selftest_passed)
//   s[8180]       : aux1 (key_len / opcode / selftest_total)
//   s[8181]       : aux2 (WS close code: 1002 protocol, 1003 unsupported data, 1009 message too big, or decoded close code)

import std/base64

// ---- Constants & ABI helpers ----

fn wsr_magic() -> int = 1465078065;
fn wsr_in() -> int = 2064;
fn wsr_scr() -> int = 4128;
fn wsr_out() -> int = 6144;
fn wsr_max_payload() -> int = 1048576; // 1 MiB

fn wsr_set_res(s:ints, ok:int, err:int, olen:int, a0:int, a1:int, a2:int) -> ints =
  let s0 = ints_set(s, 8176, ok) in
  let s1 = ints_set(s0, 8177, err) in
  let s2 = ints_set(s1, 8178, olen) in
  let s3 = ints_set(s2, 8179, a0) in
  let s4 = ints_set(s3, 8180, a1) in
  ints_set(s4, 8181, a2);

fn wsr_fail(s:ints, err:int, close_code:int) -> ints =
  wsr_set_res(s, 0, err, 0, 0, 0, close_code);

fn wsr_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

fn wsr_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc == 0 ? 0 : (ints_get(s, a + i, -1) == ints_get(s, b + i, -2) ? 1 : 0);

fn wsr_eq_slice(s:ints, a:int, b:int, n:int) -> int =
  n < 0 ? 0 : (n == 0 ? 1 : iterate(wsr_eq_step, n, 1, s, a, b));

fn wsr_to_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

fn wsr_eq_ci_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc == 0 ? 0 : (wsr_to_lower(ints_get(s, a + i, -1)) == wsr_to_lower(ints_get(s, b + i, -2)) ? 1 : 0);

fn wsr_eq_ci(s:ints, a:int, b:int, n:int) -> int =
  n < 0 ? 0 : (n == 0 ? 1 : iterate(wsr_eq_ci_step, n, 1, s, a, b));

// ---- Pure-GS FIPS 180-4 SHA-1 (for messages up to 119 bytes / 2 blocks) ----
// Scratch layout: s[0..4]=H0..H4, s[5..9]=a..e, s[16..31]=W[0..15],
//                 s[32..51]=20-byte BE digest, s[64..191]=128-byte padded message.

fn sha1_i32(x:int) -> int =
  let v = u32(x) in v >= 2147483648 ? v - 4294967296 : v;

fn sha1_get(s:ints, i:int) -> int = u32(ints_get(s, i, 0));

fn sha1_rotl(x:int, n:int) -> int =
  u32_or(u32_shl(x, n), u32_shr(x, 32 - n));

fn sha1_not(x:int) -> int =
  u32_xor(x, 4294967295);

fn sha1_init_iv(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, sha1_i32(1732584193)),
          1, sha1_i32(4023233417)),
        2, sha1_i32(2562383102)),
      3, sha1_i32(271733878)),
    4, sha1_i32(3285377520));

fn sha1_zero_pad_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn sha1_load_word(s:ints, i:int, blk_off:int) -> ints =
  let p = blk_off + i * 4 in
  let b0 = u32_and(ints_get(s, p, 0), 255) in
  let b1 = u32_and(ints_get(s, p + 1, 0), 255) in
  let b2 = u32_and(ints_get(s, p + 2, 0), 255) in
  let b3 = u32_and(ints_get(s, p + 3, 0), 255) in
  let w = u32_or(u32_or(u32_shl(b0, 24), u32_shl(b1, 16)), u32_or(u32_shl(b2, 8), b3)) in
  ints_set(s, 16 + i, sha1_i32(w));

fn sha1_begin_work(s:ints, i:int) -> ints =
  ints_set(s, 5 + i, sha1_i32(sha1_get(s, i)));

fn sha1_round(s:ints, i:int) -> ints =
  let a = sha1_get(s, 5) in
  let b = sha1_get(s, 6) in
  let c = sha1_get(s, 7) in
  let d = sha1_get(s, 8) in
  let e = sha1_get(s, 9) in
  let j = u32_and(i, 15) in
  let w = i < 16 ? sha1_get(s, 16 + j) :
    sha1_rotl(
      u32_xor(
        u32_xor(sha1_get(s, 16 + u32_and(i - 3, 15)), sha1_get(s, 16 + u32_and(i - 8, 15))),
        u32_xor(sha1_get(s, 16 + u32_and(i - 14, 15)), sha1_get(s, 16 + j))),
      1) in
  let f = i < 20 ? u32_or(u32_and(b, c), u32_and(sha1_not(b), d)) :
          (i < 40 ? u32_xor(u32_xor(b, c), d) :
          (i < 60 ? u32_or(u32_or(u32_and(b, c), u32_and(b, d)), u32_and(c, d)) :
                    u32_xor(u32_xor(b, c), d))) in
  let k = i < 20 ? 1518500249 :
          (i < 40 ? 1859775393 :
          (i < 60 ? 2400959708 : 3395469782)) in
  let temp = u32_add(u32_add(u32_add(sha1_rotl(a, 5), f), u32_add(e, k)), w) in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 16 + j, sha1_i32(w)),
            5, sha1_i32(temp)),
          6, sha1_i32(a)),
        7, sha1_i32(sha1_rotl(b, 30))),
      8, sha1_i32(c)),
    9, sha1_i32(d));

fn sha1_accum(s:ints, i:int) -> ints =
  ints_set(s, i, sha1_i32(u32_add(sha1_get(s, i), sha1_get(s, 5 + i))));

fn sha1_compress_block(s:ints, blk_off:int) -> ints =
  let s0 = iterate(sha1_load_word, 16, s, blk_off) in
  let s1 = iterate(sha1_begin_work, 5, s0) in
  let s2 = iterate(sha1_round, 80, s1) in
  iterate(sha1_accum, 5, s2);

fn sha1_store_word(s:ints, i:int) -> ints =
  let w = sha1_get(s, i) in
  let p = 32 + i * 4 in
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, p, u32_and(u32_shr(w, 24), 255)),
        p + 1, u32_and(u32_shr(w, 16), 255)),
      p + 2, u32_and(u32_shr(w, 8), 255)),
    p + 3, u32_and(w, 255));

// Computes SHA-1 of s[msg_off..msg_off+msg_len-1] (0 <= msg_len <= 119).
// Writes 20-byte digest to s[32..51].
fn sha1_run(s:ints, msg_off:int, msg_len:int) -> ints =
  let nblk = msg_len <= 55 ? 1 : 2 in
  let total = nblk * 64 in
  let s0 = iterate(sha1_zero_pad_step, 128, s) in
  let s1 = iterate(wsr_copy_step, msg_len, s0, msg_off, 64) in
  let s2 = ints_set(s1, 64 + msg_len, 128) in
  let bit_len = msg_len * 8 in
  let len_pos = 64 + total - 4 in
  let s3 = ints_set(
    ints_set(
      ints_set(
        ints_set(s2, len_pos, u32_and(u32_shr(bit_len, 24), 255)),
        len_pos + 1, u32_and(u32_shr(bit_len, 16), 255)),
      len_pos + 2, u32_and(u32_shr(bit_len, 8), 255)),
    len_pos + 3, u32_and(bit_len, 255)) in
  let s4 = sha1_init_iv(s3) in
  let s5 = sha1_compress_block(s4, 64) in
  let s6 = nblk == 2 ? sha1_compress_block(s5, 128) : s5 in
  iterate(sha1_store_word, 5, s6);

// ---- RFC 6455 GUID & Sec-WebSocket-Accept ----
// "258EAFA5-E914-47DA-95CA-C5AB0DC85B11" (36 bytes)

fn wsr_put_guid(s:ints, off:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, off, 50), off+1, 53), off+2, 56), off+3, 69) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, off+4, 65), off+5, 70), off+6, 65), off+7, 53) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, off+8, 45), off+9, 69), off+10, 57), off+11, 49) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, off+12, 52), off+13, 45), off+14, 52), off+15, 55) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, off+16, 68), off+17, 65), off+18, 45), off+19, 57) in
  let s5 = ints_set(ints_set(ints_set(ints_set(s4, off+20, 53), off+21, 67), off+22, 65), off+23, 45) in
  let s6 = ints_set(ints_set(ints_set(ints_set(s5, off+24, 67), off+25, 53), off+26, 65), off+27, 66) in
  let s7 = ints_set(ints_set(ints_set(ints_set(s6, off+28, 48), off+29, 68), off+30, 67), off+31, 56) in
  ints_set(ints_set(ints_set(ints_set(s7, off+32, 53), off+33, 66), off+34, 49), off+35, 49);

// Computes Sec-WebSocket-Accept for key at s[key_off..key_off+key_len-1] (1..64 bytes).
// Writes 28-byte Base64 output to s[wsr_out()..wsr_out()+27].
fn wsr_compute_accept(s:ints, key_off:int, key_len:int) -> ints =
  (key_len < 1 || key_len > 64) ? wsr_fail(s, 15, 0) :
  let s0 = iterate(wsr_copy_step, key_len, s, key_off, 256) in
  let s1 = wsr_put_guid(s0, 256 + key_len) in
  let s2 = sha1_run(s1, 256, key_len + 36) in
  let s3 = iterate(wsr_copy_step, 20, s2, 32, 0) in
  let s4 = std_base64_run(s3, 0, 20, 0) in
  ints_get(s4, 2040, 0) != 1 ? wsr_fail(s4, 15, 0) :
  let olen = ints_get(s4, 2041, 0) in
  let s5 = iterate(wsr_copy_step, olen, s4, 1024, wsr_out()) in
  wsr_set_res(s5, 1, 0, olen, 101, key_len, 0);

// ---- HTTP/1.1 Upgrade Request Parser ----
// Checks exact request line: "GET /myvpn-revssh-v1 HTTP/1.1\r\n" (31 bytes)

fn wsr_put_reqline(s:ints, off:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, off, 71), off+1, 69), off+2, 84), off+3, 32) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, off+4, 47), off+5, 109), off+6, 121), off+7, 118) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, off+8, 112), off+9, 110), off+10, 45), off+11, 114) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, off+12, 101), off+13, 118), off+14, 115), off+15, 115) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, off+16, 104), off+17, 45), off+18, 118), off+19, 49) in
  let s5 = ints_set(ints_set(ints_set(ints_set(s4, off+20, 32), off+21, 72), off+22, 84), off+23, 84) in
  let s6 = ints_set(ints_set(ints_set(ints_set(s5, off+24, 80), off+25, 47), off+26, 49), off+27, 46) in
  ints_set(ints_set(ints_set(s6, off+28, 49), off+29, 13), off+30, 10);

fn wsr_put_hdr_names(s:ints) -> ints =
  // "upgrade" at s[4128..4134] (len 7)
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 4128, 117), 4129, 112), 4130, 103), 4131, 114) in
  let s1 = ints_set(ints_set(ints_set(s0, 4132, 97), 4133, 100), 4134, 101) in
  // "websocket" at s[4144..4152] (len 9)
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 4144, 119), 4145, 101), 4146, 98), 4147, 115) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, 4148, 111), 4149, 99), 4150, 107), 4151, 101) in
  let s4 = ints_set(s3, 4152, 116) in
  // "connection" at s[4160..4169] (len 10)
  let s5 = ints_set(ints_set(ints_set(ints_set(s4, 4160, 99), 4161, 111), 4162, 110), 4163, 110) in
  let s6 = ints_set(ints_set(ints_set(ints_set(s5, 4164, 101), 4165, 99), 4166, 116), 4167, 105) in
  let s7 = ints_set(ints_set(s6, 4168, 111), 4169, 110) in
  // "sec-websocket-version" at s[4176..4196] (len 21)
  let s8 = ints_set(ints_set(ints_set(ints_set(s7, 4176, 115), 4177, 101), 4178, 99), 4179, 45) in
  let s9 = ints_set(ints_set(ints_set(ints_set(s8, 4180, 119), 4181, 101), 4182, 98), 4183, 115) in
  let s10 = ints_set(ints_set(ints_set(ints_set(s9, 4184, 111), 4185, 99), 4186, 107), 4187, 101) in
  let s11 = ints_set(ints_set(ints_set(ints_set(s10, 4188, 116), 4189, 45), 4190, 118), 4191, 101) in
  let s12 = ints_set(ints_set(ints_set(ints_set(s11, 4192, 114), 4193, 115), 4194, 105), 4195, 111) in
  let s13 = ints_set(s12, 4196, 110) in
  // "sec-websocket-key" at s[4208..4224] (len 17)
  let s14 = ints_set(ints_set(ints_set(ints_set(s13, 4208, 115), 4209, 101), 4210, 99), 4211, 45) in
  let s15 = ints_set(ints_set(ints_set(ints_set(s14, 4212, 119), 4213, 101), 4214, 98), 4215, 115) in
  let s16 = ints_set(ints_set(ints_set(ints_set(s15, 4216, 111), 4217, 99), 4218, 107), 4219, 101) in
  let s17 = ints_set(ints_set(ints_set(ints_set(s16, 4220, 116), 4221, 45), 4222, 107), 4223, 101) in
  ints_set(s17, 4224, 121);

// Header scanner state in s[4240..4249]:
//   4240 = line_start (abs index)
//   4241 = end_pos (abs index = base + len)
//   4242 = done (1 if empty line reached)
//   4243 = seen_upgrade (1)
//   4244 = seen_connection (1)
//   4245 = seen_version (1)
//   4246 = key_off (abs index)
//   4247 = key_len

fn wsr_find_byte_step(acc:int, i:int, s:ints, start:int, target:int) -> int =
  acc >= 0 ? acc : (ints_get(s, start + i, -1) == target ? (start + i) : -1);

fn wsr_find_byte(s:ints, start:int, stop:int, target:int) -> int =
  stop <= start ? -1 : iterate(wsr_find_byte_step, stop - start, -1, s, start, target);

fn wsr_skip_lws_step(acc:int, i:int, s:ints, start:int) -> int =
  acc >= 0 ? acc :
  let c = ints_get(s, start + i, -1) in
  (c == 32 || c == 9) ? -1 : (start + i);

fn wsr_trim_right_step(acc:int, i:int, s:ints, stop:int) -> int =
  let p = stop - 1 - i in
  acc != stop - i ? acc :
  let c = ints_get(s, p, -1) in
  (c == 32 || c == 9) ? p : acc;

fn wsr_contains_ci_step(acc:int, i:int, s:ints, v_off:int, needle_off:int, needle_len:int) -> int =
  acc == 1 ? 1 : (wsr_eq_ci(s, v_off + i, needle_off, needle_len) == 1 ? 1 : 0);

fn wsr_contains_ci(s:ints, v_off:int, v_len:int, needle_off:int, needle_len:int) -> int =
  v_len < needle_len ? 0 :
  iterate(wsr_contains_ci_step, v_len - needle_len + 1, 0, s, v_off, needle_off, needle_len);

fn wsr_parse_hdr_line(s:ints, iter_idx:int) -> ints =
  ints_get(s, 4242, 0) != 0 ? s :
  let pos = ints_get(s, 4240, 0) in
  let stop = ints_get(s, 4241, 0) in
  pos + 1 >= stop ? s :
  // Empty line CRLF ends headers
  (ints_get(s, pos, 0) == 13 && ints_get(s, pos + 1, 0) == 10) ? ints_set(s, 4242, 1) :
  let cr = wsr_find_byte(s, pos, stop, 13) in
  (cr < 0 || cr + 1 >= stop || ints_get(s, cr + 1, 0) != 10) ? ints_set(s, 4242, 2) :
  let colon = wsr_find_byte(s, pos, cr, 58) in
  colon <= pos ? ints_set(s, 4240, cr + 2) :
  let n_len = colon - pos in
  let raw_v = colon + 1 in
  let raw_vl = cr - raw_v in
  let v_start = raw_vl <= 0 ? raw_v :
    let fs = iterate(wsr_skip_lws_step, raw_vl, -1, s, raw_v) in
    fs < 0 ? cr : fs in
  let v_end = iterate(wsr_trim_right_step, cr - v_start, cr, s, cr) in
  let v_len = v_end - v_start in
  let s1 = (n_len == 7 && wsr_eq_ci(s, pos, 4128, 7) == 1) ?
    ((v_len == 9 && wsr_eq_ci(s, v_start, 4144, 9) == 1) ? ints_set(s, 4243, 1) : ints_set(s, 4243, 2)) :
  ((n_len == 10 && wsr_eq_ci(s, pos, 4160, 10) == 1) ?
    (wsr_contains_ci(s, v_start, v_len, 4128, 7) == 1 ? ints_set(s, 4244, 1) : ints_set(s, 4244, 2)) :
  ((n_len == 21 && wsr_eq_ci(s, pos, 4176, 21) == 1) ?
    ((v_len == 2 && ints_get(s, v_start, 0) == 49 && ints_get(s, v_start + 1, 0) == 51) ?
      ints_set(s, 4245, 1) : ints_set(s, 4245, 2)) :
  ((n_len == 17 && wsr_eq_ci(s, pos, 4208, 17) == 1) ?
    ints_set(ints_set(s, 4246, v_start), 4247, v_len) : s))) in
  ints_set(s1, 4240, cr + 2);

fn wsr_parse_upgrade(s:ints, base:int, len:int) -> ints =
  len < 33 ? wsr_fail(s, 10, 0) :
  // Check starts with "GET "
  (ints_get(s, base, 0) != 71 || ints_get(s, base + 1, 0) != 69 ||
   ints_get(s, base + 2, 0) != 84 || ints_get(s, base + 3, 0) != 32) ? wsr_fail(s, 10, 0) :
  let s0 = wsr_put_reqline(s, 4256) in
  // Check exact request line (strict path /myvpn-revssh-v1 + HTTP/1.1\r\n)
  wsr_eq_slice(s0, base, 4256, 31) != 1 ? wsr_fail(s0, 11, 0) :
  let s1 = wsr_put_hdr_names(s0) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 4240, base + 31), 4241, base + len), 4242, 0), 4243, 0) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, 4244, 0), 4245, 0), 4246, 0), 4247, 0) in
  // Parse up to 32 header lines
  let s4 = iterate(wsr_parse_hdr_line, 32, s3) in
  ints_get(s4, 4242, 0) != 1 ? wsr_fail(s4, 16, 0) :
  ints_get(s4, 4243, 0) != 1 ? wsr_fail(s4, 12, 0) :
  ints_get(s4, 4244, 0) != 1 ? wsr_fail(s4, 13, 0) :
  ints_get(s4, 4245, 0) != 1 ? wsr_fail(s4, 14, 0) :
  let k_off = ints_get(s4, 4246, 0) in
  let k_len = ints_get(s4, 4247, 0) in
  k_len != 24 ? wsr_fail(s4, 15, 0) :
  // Copy key to s[4300..4323] and compute Sec-WebSocket-Accept
  let s5 = iterate(wsr_copy_step, k_len, s4, k_off, 4300) in
  wsr_compute_accept(s5, 4300, k_len);

// ---- RFC 6455 Binary & Control Frame Codec ----

fn wsr_is_ctrl(op:int) -> int = (op == 8 || op == 9 || op == 10) ? 1 : 0;
fn wsr_is_allowed_op(op:int) -> int = (op == 2 || op == 8 || op == 9 || op == 10) ? 1 : 0;

fn wsr_xor_copy_step(s:ints, i:int, src:int, dst:int, m0:int, m1:int, m2:int, m3:int) -> ints =
  let k = (i % 4) == 0 ? m0 : ((i % 4) == 1 ? m1 : ((i % 4) == 2 ? m2 : m3)) in
  let b = u32_xor(u32_and(ints_get(s, src + i, 0), 255), u32_and(k, 255)) in
  ints_set(s, dst + i, b);

// Header-only bounds validation (supports 64-bit lengths including > 1 MiB)
fn wsr_check_bounds(s:ints, len_hi:int, len_lo:int, opcode:int, from_client:int, masked:int, rsv:int, fin:int) -> ints =
  rsv != 0 ? wsr_fail(s, 20, 1002) :
  opcode == 1 ? wsr_fail(s, 21, 1003) :
  wsr_is_allowed_op(opcode) == 0 ? wsr_fail(s, 24, 1002) :
  (from_client == 1 && masked == 0) ? wsr_fail(s, 25, 1002) :
  (from_client == 0 && masked != 0) ? wsr_fail(s, 25, 1002) :
  (wsr_is_ctrl(opcode) == 1 && (fin == 0 || len_hi != 0 || len_lo > 125)) ? wsr_fail(s, 22, 1002) :
  (len_hi != 0 || len_lo < 0 || len_lo > wsr_max_payload()) ? wsr_fail(s, 23, 1009) :
  wsr_set_res(s, 1, 0, 0, fin, opcode, 0);

// Encodes frame from s[base..base+plen-1] into s[dst..]
fn wsr_encode_frame(s:ints, base:int, plen:int, opcode:int, fin:int, masked:int, m0:int, m1:int, m2:int, m3:int, dst:int) -> ints =
  opcode == 1 ? wsr_fail(s, 21, 1003) :
  wsr_is_allowed_op(opcode) == 0 ? wsr_fail(s, 24, 1002) :
  (wsr_is_ctrl(opcode) == 1 && (fin == 0 || plen > 125)) ? wsr_fail(s, 22, 1002) :
  (plen < 0 || plen > wsr_max_payload()) ? wsr_fail(s, 23, 1009) :
  plen > 2018 ? wsr_fail(s, 2, 1009) :
  let b0 = (fin != 0 ? 128 : 0) + opcode in
  let mbit = masked != 0 ? 128 : 0 in
  let s0 = ints_set(s, dst, b0) in
  let hdr_len = (plen <= 125 ? 2 : 4) + (masked != 0 ? 4 : 0) in
  let s1 = plen <= 125 ?
    ints_set(s0, dst + 1, mbit + plen) :
    ints_set(ints_set(ints_set(s0, dst + 1, mbit + 126), dst + 2, u32_and(u32_shr(plen, 8), 255)), dst + 3, u32_and(plen, 255)) in
  let mask_pos = plen <= 125 ? (dst + 2) : (dst + 4) in
  let s2 = masked != 0 ?
    ints_set(ints_set(ints_set(ints_set(s1, mask_pos, u32_and(m0, 255)), mask_pos + 1, u32_and(m1, 255)), mask_pos + 2, u32_and(m2, 255)), mask_pos + 3, u32_and(m3, 255)) :
    s1 in
  let pay_pos = dst + hdr_len in
  let s3 = masked != 0 ?
    iterate(wsr_xor_copy_step, plen, s2, base, pay_pos, m0, m1, m2, m3) :
    iterate(wsr_copy_step, plen, s2, base, pay_pos) in
  let wire_len = hdr_len + plen in
  wsr_set_res(s3, 1, 0, wire_len, wire_len, opcode, 0);

// Decodes wire frame at s[base..base+wlen-1] into s[dst..]
fn wsr_decode_frame(s:ints, base:int, wlen:int, from_client:int, dst:int) -> ints =
  wlen < 2 ? wsr_fail(s, 26, 1002) :
  let b0 = u32_and(ints_get(s, base, 0), 255) in
  let b1 = u32_and(ints_get(s, base + 1, 0), 255) in
  let fin = u32_shr(b0, 7) in
  let rsv = u32_and(u32_shr(b0, 4), 7) in
  let opcode = u32_and(b0, 15) in
  let masked = u32_shr(b1, 7) in
  let len7 = u32_and(b1, 127) in
  rsv != 0 ? wsr_fail(s, 20, 1002) :
  opcode == 1 ? wsr_fail(s, 21, 1003) :
  wsr_is_allowed_op(opcode) == 0 ? wsr_fail(s, 24, 1002) :
  (from_client == 1 && masked == 0) ? wsr_fail(s, 25, 1002) :
  (from_client == 0 && masked != 0) ? wsr_fail(s, 25, 1002) :
  let ext_bytes = len7 == 126 ? 2 : (len7 == 127 ? 8 : 0) in
  let hdr_len = 2 + ext_bytes + (masked != 0 ? 4 : 0) in
  wlen < hdr_len ? wsr_fail(s, 26, 1002) :
  let len_hi = len7 == 127 ?
    (ints_get(s, base + 2, 0) | ints_get(s, base + 3, 0) | ints_get(s, base + 4, 0) | ints_get(s, base + 5, 0)) : 0 in
  let plen = len7 <= 125 ? len7 :
             (len7 == 126 ?
               ((u32_and(ints_get(s, base + 2, 0), 255) * 256) + u32_and(ints_get(s, base + 3, 0), 255)) :
               ((u32_and(ints_get(s, base + 6, 0), 255) * 16777216) +
                (u32_and(ints_get(s, base + 7, 0), 255) * 65536) +
                (u32_and(ints_get(s, base + 8, 0), 255) * 256) +
                 u32_and(ints_get(s, base + 9, 0), 255))) in
  (wsr_is_ctrl(opcode) == 1 && (fin == 0 || len_hi != 0 || plen > 125)) ? wsr_fail(s, 22, 1002) :
  (len_hi != 0 || plen < 0 || plen > wsr_max_payload()) ? wsr_fail(s, 23, 1009) :
  wlen < hdr_len + plen ? wsr_fail(s, 26, 1002) :
  let mask_pos = base + 2 + ext_bytes in
  let pay_pos = base + hdr_len in
  let s1 = masked != 0 ?
    iterate(wsr_xor_copy_step, plen, s, pay_pos, dst,
            ints_get(s, mask_pos, 0), ints_get(s, mask_pos + 1, 0),
            ints_get(s, mask_pos + 2, 0), ints_get(s, mask_pos + 3, 0)) :
    iterate(wsr_copy_step, plen, s, pay_pos, dst) in
  let close_code = (opcode == 8 && plen >= 2) ?
    ((u32_and(ints_get(s1, dst, 0), 255) * 256) + u32_and(ints_get(s1, dst + 1, 0), 255)) : 0 in
  wsr_set_res(s1, 1, 0, plen, fin, opcode, close_code);

// ---- Internal Selftest Helpers ----

// "dGhlIHNhbXBsZSBub25jZQ==" (24 bytes)
fn wsr_put_rfc_key(s:ints, off:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, off, 100), off+1, 71), off+2, 104), off+3, 108) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, off+4, 73), off+5, 72), off+6, 78), off+7, 104) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, off+8, 98), off+9, 88), off+10, 66), off+11, 115) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, off+12, 90), off+13, 83), off+14, 66), off+15, 117) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, off+16, 98), off+17, 50), off+18, 53), off+19, 106) in
  ints_set(ints_set(ints_set(ints_set(s4, off+20, 90), off+21, 81), off+22, 61), off+23, 61);

// "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=" (28 bytes)
fn wsr_put_rfc_accept(s:ints, off:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, off, 115), off+1, 51), off+2, 112), off+3, 80) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, off+4, 76), off+5, 77), off+6, 66), off+7, 105) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, off+8, 84), off+9, 120), off+10, 97), off+11, 81) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, off+12, 57), off+13, 107), off+14, 89), off+15, 71) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, off+16, 122), off+17, 122), off+18, 104), off+19, 90) in
  let s5 = ints_set(ints_set(ints_set(ints_set(s4, off+20, 82), off+21, 98), off+22, 75), off+23, 43) in
  ints_set(ints_set(ints_set(ints_set(s5, off+24, 120), off+25, 79), off+26, 111), off+27, 61);

// Exact 41-byte banner: "SSH-2.0-OpenSSH_10.0p2 Debian-7+deb13u4\r\n"
fn wsr_put_ssh_banner(s:ints, off:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, off, 83), off+1, 83), off+2, 72), off+3, 45) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, off+4, 50), off+5, 46), off+6, 48), off+7, 45) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, off+8, 79), off+9, 112), off+10, 101), off+11, 110) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, off+12, 83), off+13, 83), off+14, 72), off+15, 95) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, off+16, 49), off+17, 48), off+18, 46), off+19, 48) in
  let s5 = ints_set(ints_set(ints_set(ints_set(s4, off+20, 112), off+21, 50), off+22, 32), off+23, 68) in
  let s6 = ints_set(ints_set(ints_set(ints_set(s5, off+24, 101), off+25, 98), off+26, 105), off+27, 97) in
  let s7 = ints_set(ints_set(ints_set(ints_set(s6, off+28, 110), off+29, 45), off+30, 55), off+31, 43) in
  let s8 = ints_set(ints_set(ints_set(ints_set(s7, off+32, 100), off+33, 101), off+34, 98), off+35, 49) in
  let s9 = ints_set(ints_set(ints_set(ints_set(s8, off+36, 51), off+37, 117), off+38, 52), off+39, 13) in
  ints_set(s9, off+40, 10);

fn wsr_selftest(s:ints) -> ints =
  // 1. RFC 6455 §4.2.2 Sec-WebSocket-Accept vector
  let s1 = wsr_put_rfc_key(s, 2064) in
  let s1e = wsr_put_rfc_accept(s1, 4500) in
  let r1 = wsr_compute_accept(s1e, 2064, 24) in
  let p1 = (ints_get(r1, 8176, 0) == 1 && ints_get(r1, 8178, 0) == 28 &&
            wsr_eq_slice(r1, 6144, 4500, 28) == 1) ? 1 : 0 in
  // 2. 41-byte SSH banner server->client binary frame encode + decode round-trip
  let s2 = wsr_put_ssh_banner(r1, 2064) in
  let r2e = wsr_encode_frame(s2, 2064, 41, 2, 1, 0, 0, 0, 0, 0, 4600) in
  let w2 = ints_get(r2e, 8178, 0) in
  let r2d = wsr_decode_frame(r2e, 4600, w2, 0, 6144) in
  let p2 = (ints_get(r2d, 8176, 0) == 1 && ints_get(r2d, 8178, 0) == 41 &&
            ints_get(r2d, 8180, 0) == 2 && wsr_eq_slice(r2d, 2064, 6144, 41) == 1) ? 1 : 0 in
  // 3. 41-byte SSH banner client->server masked encode + XOR unmask round-trip
  let r3e = wsr_encode_frame(r2d, 2064, 41, 2, 1, 1, 55, 194, 17, 143, 4700) in
  let w3 = ints_get(r3e, 8178, 0) in
  let r3d = wsr_decode_frame(r3e, 4700, w3, 1, 6144) in
  let p3 = (ints_get(r3d, 8176, 0) == 1 && ints_get(r3d, 8178, 0) == 41 &&
            wsr_eq_slice(r3d, 2064, 6144, 41) == 1) ? 1 : 0 in
  // 4. Reject unmasked client->server frame
  let r4 = wsr_decode_frame(r3d, 4600, w2, 1, 6144) in
  let p4 = (ints_get(r4, 8176, 0) == 0 && ints_get(r4, 8177, 0) == 25 &&
            ints_get(r4, 8181, 0) == 1002) ? 1 : 0 in
  // 5. Reject text frame opcode=0x1 with close 1003
  let s5 = ints_set(ints_set(r4, 4800, 129), 4801, 128) in
  let s5b = ints_set(ints_set(ints_set(ints_set(s5, 4802, 1), 4803, 2), 4804, 3), 4805, 4) in
  let r5 = wsr_decode_frame(s5b, 4800, 6, 1, 6144) in
  let p5 = (ints_get(r5, 8176, 0) == 0 && ints_get(r5, 8177, 0) == 21 &&
            ints_get(r5, 8181, 0) == 1003) ? 1 : 0 in
  // 6. Reject > 1 MiB payload (1048577) with close 1009
  let r6 = wsr_check_bounds(r5, 0, 1048577, 2, 1, 1, 0, 1) in
  let p6 = (ints_get(r6, 8176, 0) == 0 && ints_get(r6, 8177, 0) == 23 &&
            ints_get(r6, 8181, 0) == 1009) ? 1 : 0 in
  // 7. Accept exact 1 MiB payload (1048576)
  let r7 = wsr_check_bounds(r6, 0, 1048576, 2, 1, 1, 0, 1) in
  let p7 = ints_get(r7, 8176, 0) == 1 ? 1 : 0 in
  // 8. Ping (0x9) / Pong (0xA) / Close (0x8, 1000) round-trip
  let r8p = wsr_encode_frame(r7, 2064, 4, 9, 1, 0, 0, 0, 0, 0, 4900) in
  let r8pd = wsr_decode_frame(r8p, 4900, ints_get(r8p, 8178, 0), 0, 6144) in
  let ok_ping = (ints_get(r8pd, 8176, 0) == 1 && ints_get(r8pd, 8180, 0) == 9) ? 1 : 0 in
  let r8q = wsr_encode_frame(r8pd, 6144, 4, 10, 1, 0, 0, 0, 0, 0, 4950) in
  let r8qd = wsr_decode_frame(r8q, 4950, ints_get(r8q, 8178, 0), 0, 6144) in
  let ok_pong = (ints_get(r8qd, 8176, 0) == 1 && ints_get(r8qd, 8180, 0) == 10) ? 1 : 0 in
  let s8c = ints_set(ints_set(r8qd, 5000, 3), 5001, 232) in // 1000 = 0x03E8
  let r8ce = wsr_encode_frame(s8c, 5000, 2, 8, 1, 0, 0, 0, 0, 0, 5010) in
  let r8cd = wsr_decode_frame(r8ce, 5010, ints_get(r8ce, 8178, 0), 0, 6144) in
  let ok_close = (ints_get(r8cd, 8176, 0) == 1 && ints_get(r8cd, 8180, 0) == 8 &&
                  ints_get(r8cd, 8181, 0) == 1000) ? 1 : 0 in
  let p8 = (ok_ping == 1 && ok_pong == 1 && ok_close == 1) ? 1 : 0 in
  let passed = p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 in
  wsr_set_res(r8cd, passed == 8 ? 1 : 0, passed == 8 ? 0 : 1, 0, passed, 8, 0);

fn wsr_dispatch(s:ints) -> ints =
  ints_len(s) < 8192 ? wsr_fail(s, 1, 0) :
  ints_get(s, 2048, 0) != wsr_magic() ? wsr_fail(s, 1, 0) :
  let op = ints_get(s, 2049, 0) in
  let la = ints_get(s, 2050, 0) in
  (la < 0 || la > 2048) ? wsr_fail(s, 2, 1009) :
  op == 1 ? wsr_compute_accept(s, wsr_in(), la) :
  op == 2 ? wsr_parse_upgrade(s, wsr_in(), la) :
  op == 3 ? wsr_encode_frame(
    s, wsr_in(), la,
    ints_get(s, 2051, 2), ints_get(s, 2052, 1), ints_get(s, 2053, 0),
    ints_get(s, 2054, 0), ints_get(s, 2055, 0), ints_get(s, 2056, 0), ints_get(s, 2057, 0),
    wsr_out()) :
  op == 4 ? wsr_decode_frame(s, wsr_in(), la, ints_get(s, 2053, 1), wsr_out()) :
  op == 5 ? wsr_check_bounds(
    s,
    ints_get(s, 2051, 0), ints_get(s, 2052, 0), ints_get(s, 2053, 2),
    ints_get(s, 2054, 1), ints_get(s, 2055, 1), ints_get(s, 2056, 0), ints_get(s, 2057, 1)) :
  op == 99 ? wsr_selftest(s) :
  wsr_fail(s, 1, 0);

fn main(s:ints) -> ints = wsr_dispatch(s);
