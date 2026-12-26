// Phase 2.4 Production Gate: std/http_engine (HTTP/1.1 + WS + HTTP/2) & std/kv_wal_engine (CRC-32C + mmap WAL)
// Compiled with in-repo bootstrap/stages/ (zero new tracked .elf binaries):
//   GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" GS_LAUNCHER_PATH="$PWD/bootstrap/stages/gs_launcher_p2.elf"
//
// Region ABI (s: 8192 i32 words, 32768 B LE):
//   s[0..511]     : Scratch input buffer (HTTP/WS/H2/CRC)
//   s[512..767]   : Scratch output / unmask / encode buffer
//   s[1024..1047] : http_engine HTTP/1.1 state
//   s[1056..1071] : http_engine WS state
//   s[1080..1091] : http_engine HTTP/2 state
//   s[1120..1135] : kv_wal_engine recovery/append state
//   s[2048..3071] : WAL append-only mmap-like byte buffer
//   s[3072..3200] : WAL key/value source scratch
//   s[7936..7943] : Summary (overall_ok, passed, total, last_fail, http_ok, kv_ok, abi_ver, magic)
//   s[7944..7987] : Per-check PASS(1)/FAIL(0) flags for checks 1..44
//   magic = 0x50323447 ("P24G") = 1345467463, abi_ver = 1
import std/http_engine
import std/kv_wal_engine

fn p4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  he_wr(he_wr(he_wr(he_wr(s, i, a), i + 1, b), i + 2, c), i + 3, d);

fn rec(s:ints, id:int, ok:int) -> ints =
  let s1 = he_wr(s, 7944 + id - 1, ok) in
  ok == 0 ? he_wr(s1, 7939, id) : s1;

// ---------------------------------------------------------------------------
// HTTP/1.1 Checks (1..16)
// ---------------------------------------------------------------------------
// 1: GET /a HTTP/1.1\r\nHost: x\r\n\r\n (28B)
fn c01(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 71, 69, 84, 32), 4, 47, 97, 32, 72), 8, 84, 84, 80, 47) in
  let s2 = p4(p4(p4(s1, 12, 49, 46, 49, 13), 16, 10, 72, 111, 115), 20, 116, 58, 32, 120) in
  let a = http1_parse(p4(s2, 24, 13, 10, 13, 10), 0, 28) in
  rec(a, 1, (he_rd(a, 1024) == 1 && he_rd(a, 1026) == 0 && he_rd(a, 1027) == 1 &&
             he_rd(a, 1029) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 28) ? 1 : 0);

// 2: POST / HTTP/1.1\r\nContent-Length: 42\r\n\r\n (39B)
fn c02(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 80, 79, 83, 84), 4, 32, 47, 32, 72), 8, 84, 84, 80, 47) in
  let s2 = p4(p4(p4(s1, 12, 49, 46, 49, 13), 16, 10, 67, 111, 110), 20, 116, 101, 110, 116) in
  let s3 = p4(p4(p4(s2, 24, 45, 76, 101, 110), 28, 103, 116, 104, 58), 32, 32, 52, 50, 13) in
  let a = http1_parse(he_wr(he_wr(he_wr(s3, 36, 10), 37, 13), 38, 10), 0, 39) in
  rec(a, 2, (he_rd(a, 1024) == 1 && he_rd(a, 1030) == 1 && he_rd(a, 1032) == 42) ? 1 : 0);

// 3: POST / HTTP/1.1\r\nTransfer-Encoding: chunked\r\n\r\n (48B)
fn c03(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 80, 79, 83, 84), 4, 32, 47, 32, 72), 8, 84, 84, 80, 47) in
  let s2 = p4(p4(p4(s1, 12, 49, 46, 49, 13), 16, 10, 84, 114, 97), 20, 110, 115, 102, 101) in
  let s3 = p4(p4(p4(s2, 24, 114, 45, 69, 110), 28, 99, 111, 100, 105), 32, 110, 103, 58, 32) in
  let s4 = p4(p4(s3, 36, 99, 104, 117, 110), 40, 107, 101, 100, 13) in
  let a = http1_parse(he_wr(he_wr(he_wr(s4, 44, 10), 45, 13), 46, 10), 0, 47) in
  rec(a, 3, (he_rd(a, 1024) == 1 && he_rd(a, 1031) == 1) ? 1 : 0);

// 4: HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\r\n (38B)
fn c04(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 72, 84, 84, 80), 4, 47, 49, 46, 49), 8, 32, 50, 48, 48) in
  let s2 = p4(p4(p4(s1, 12, 32, 79, 75, 13), 16, 10, 67, 111, 110), 20, 116, 101, 110, 116) in
  let s3 = p4(p4(p4(s2, 24, 45, 76, 101, 110), 28, 103, 116, 104, 58), 32, 32, 53, 13, 10) in
  let a = http1_parse(he_wr(he_wr(s3, 36, 13), 37, 10), 0, 38) in
  rec(a, 4, (he_rd(a, 1024) == 1 && he_rd(a, 1026) == 1 && he_rd(a, 1028) == 200 && he_rd(a, 1032) == 5) ? 1 : 0);

// 5: HTTP/1.0 404 Not Found\r\n\r\n (26B) -> keepalive=0
fn c05(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 72, 84, 84, 80), 4, 47, 49, 46, 48), 8, 32, 52, 48, 52) in
  let s2 = p4(p4(p4(s1, 12, 32, 78, 111, 116), 16, 32, 70, 111, 117), 20, 110, 100, 13, 10) in
  let a = http1_parse(he_wr(he_wr(s2, 24, 13), 25, 10), 0, 26) in
  rec(a, 5, (he_rd(a, 1024) == 1 && he_rd(a, 1026) == 1 && he_rd(a, 1027) == 0 && he_rd(a, 1028) == 404 && he_rd(a, 1034) == 0) ? 1 : 0);

// 6: Connection: close overrides HTTP/1.1 keep-alive (38B)
fn c06(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = p4(p4(p4(s1, 12, 46, 49, 13, 10), 16, 67, 111, 110, 110), 20, 101, 99, 116, 105) in
  let s3 = p4(p4(p4(s2, 24, 111, 110, 58, 32), 28, 99, 108, 111, 115), 32, 101, 13, 10, 13) in
  let a = http1_parse(he_wr(s3, 36, 10), 0, 37) in
  rec(a, 6, (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 0) ? 1 : 0);

// 7: HTTP/1.0 with Connection: keep-alive -> keepalive=1 (44B)
fn c07(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = p4(p4(p4(s1, 12, 46, 48, 13, 10), 16, 67, 111, 110, 110), 20, 101, 99, 116, 105) in
  let s3 = p4(p4(p4(s2, 24, 111, 110, 58, 32), 28, 107, 101, 101, 112), 32, 45, 97, 108, 105) in
  let s4 = p4(p4(s3, 36, 118, 101, 13, 10), 40, 13, 10, 0, 0) in
  let a = http1_parse(s4, 0, 42) in
  rec(a, 7, (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1) ? 1 : 0);

// 8: Upgrade: websocket -> is_ws_upgrade=1 (38B)
fn c08(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = p4(p4(p4(s1, 12, 46, 49, 13, 10), 16, 85, 112, 103, 114), 20, 97, 100, 101, 58) in
  let s3 = p4(p4(p4(s2, 24, 32, 119, 101, 98), 28, 115, 111, 99, 107), 32, 101, 116, 13, 10) in
  let a = http1_parse(he_wr(he_wr(s3, 36, 13), 37, 10), 0, 38) in
  rec(a, 8, (he_rd(a, 1024) == 1 && he_rd(a, 1035) == 1) ? 1 : 0);

// 9: CL + TE framing conflict (RFC 9112 §6.3 smuggling guard) -> err=-3
fn c09(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 80, 79, 83, 84), 4, 32, 47, 32, 72), 8, 84, 84, 80, 47) in
  let s2 = p4(p4(p4(s1, 12, 49, 46, 49, 13), 16, 10, 67, 111, 110), 20, 116, 101, 110, 116) in
  let s3 = p4(p4(p4(s2, 24, 45, 76, 101, 110), 28, 103, 116, 104, 58), 32, 32, 53, 13, 10) in
  let s4 = p4(p4(p4(s3, 36, 84, 114, 97, 110), 40, 115, 102, 101, 114), 44, 45, 69, 110, 99) in
  let s5 = p4(p4(p4(s4, 48, 111, 100, 105, 110), 52, 103, 58, 32, 99), 56, 104, 117, 110, 107) in
  let a = http1_parse(p4(he_wr(he_wr(s5, 60, 101), 61, 100), 62, 13, 10, 13, 10), 0, 66) in
  rec(a, 9, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -3) ? 1 : 0);

// 10: Bad HTTP version (HTTP/1.9) -> err=-2
fn c10(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let a = http1_parse(p4(s1, 12, 46, 57, 13, 10), 0, 16) in
  rec(a, 10, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -2) ? 1 : 0);

// 11: Bad status code (HTTP/1.1 999 X\r\n\r\n) -> err=-7
fn c11(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 72, 84, 84, 80), 4, 47, 49, 46, 49), 8, 32, 57, 57, 57) in
  let a = http1_parse(p4(he_wr(he_wr(s1, 12, 32), 13, 88), 14, 13, 10, 13, 10), 0, 18) in
  rec(a, 11, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -7) ? 1 : 0);

// 12: Non-digit Content-Length: abc -> err=-6
fn c12(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = p4(p4(p4(s1, 12, 46, 49, 13, 10), 16, 67, 111, 110, 116), 20, 101, 110, 116, 45) in
  let s3 = p4(p4(s2, 24, 76, 101, 110, 103), 28, 116, 104, 58, 32) in
  let a = http1_parse(p4(he_wr(he_wr(he_wr(s3, 32, 97), 33, 98), 34, 99), 35, 13, 10, 13, 10), 0, 39) in
  rec(a, 12, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -6) ? 1 : 0);

// 13: Header missing colon -> err=-4
fn c13(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = p4(p4(s1, 12, 46, 49, 13, 10), 16, 66, 65, 68, 13) in
  let a = http1_parse(he_wr(he_wr(he_wr(s2, 20, 10), 21, 13), 22, 10), 0, 23) in
  rec(a, 13, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -4) ? 1 : 0);

// 14: Incomplete request (no \r\n) -> err=-8
fn c14(s:ints) -> ints =
  let s1 = p4(s, 0, 71, 69, 84, 32) in
  let a = http1_parse(s1, 0, 4) in
  rec(a, 14, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -8) ? 1 : 0);

// 15: Empty input -> err=-8
fn c15(s:ints) -> ints =
  let a = http1_parse(s, 0, 0) in
  rec(a, 15, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -8) ? 1 : 0);

// 16: Bad header value control char (NUL) -> err=-4
fn c16(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = p4(p4(s1, 12, 46, 49, 13, 10), 16, 88, 58, 32, 0) in
  let a = http1_parse(p4(s2, 20, 13, 10, 13, 10), 0, 24) in
  rec(a, 16, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -4) ? 1 : 0);

// ---------------------------------------------------------------------------
// WebSocket Checks (17..24)
// ---------------------------------------------------------------------------
// 17+18: Masked text frame "Hi" (key 0x37,0xFA,0x21,0x3D) -> unmask & roundtrip encode
fn c17_18(s:ints) -> ints =
  let s1 = p4(p4(s, 0, 129, 130, 55, 250), 4, 33, 61, 72 ^ 55, 105 ^ 250) in
  let a = ws_decode_frame(s1, 0, 8, 512) in
  let ok17 = (he_rd(a, 1056) == 1 && he_rd(a, 1058) == 1 && he_rd(a, 1060) == 1 &&
              he_rd(a, 1061) == 1 && he_rd(a, 1062) == 2 && he_rb(a, 512) == 72 && he_rb(a, 513) == 105) ? 1 : 0 in
  let b = ws_encode_frame(rec(a, 17, ok17), 1, 1, 512, 2, 540) in
  let ok18 = (he_rd(b, 1056) == 1 && he_rd(b, 1064) == 4 && he_rb(b, 540) == 129 &&
              he_rb(b, 541) == 2 && he_rb(b, 542) == 72 && he_rb(b, 543) == 105) ? 1 : 0 in
  rec(b, 18, ok18);

// 19: Unmasked binary frame len=126 (ext 16-bit) -> hdr_len=4, total=130
fn c19(s:ints) -> ints =
  let s1 = p4(s, 0, 130, 126, 0, 126) in
  let a = ws_decode_frame(s1, 0, 130, -1) in
  rec(a, 19, (he_rd(a, 1056) == 1 && he_rd(a, 1060) == 2 && he_rd(a, 1062) == 126 && he_rd(a, 1063) == 4 && he_rd(a, 1064) == 130) ? 1 : 0);

// 20: Truncated WS frame (<2B) -> err=-1
fn c20(s:ints) -> ints =
  let a = ws_decode_frame(he_wr(s, 0, 129), 0, 1, -1) in
  rec(a, 20, (he_rd(a, 1056) == 0 && he_rd(a, 1057) == -1) ? 1 : 0);

// 21: Non-zero RSV bits -> reject (ok=0)
fn c21(s:ints) -> ints =
  let a = ws_decode_frame(he_wr(he_wr(s, 0, 193), 1, 0), 0, 2, -1) in
  rec(a, 21, he_rd(a, 1056) == 0 ? 1 : 0);

// 22: Fragmented Ping control frame (FIN=0, op=9) -> reject
fn c22(s:ints) -> ints =
  let a = ws_decode_frame(he_wr(he_wr(s, 0, 9), 1, 0), 0, 2, -1) in
  rec(a, 22, he_rd(a, 1056) == 0 ? 1 : 0);

// 23: Control frame len=126 (>125) -> reject
fn c23(s:ints) -> ints =
  let a = ws_decode_frame(p4(s, 0, 137, 126, 0, 126), 0, 130, -1) in
  rec(a, 23, he_rd(a, 1056) == 0 ? 1 : 0);

// 24: 64-bit extended length (len7=127) -> err=-4
fn c24(s:ints) -> ints =
  let a = ws_decode_frame(he_wr(he_wr(s, 0, 130), 1, 127), 0, 10, -1) in
  rec(a, 24, (he_rd(a, 1056) == 0 && he_rd(a, 1057) == -4) ? 1 : 0);

// ---------------------------------------------------------------------------
// HTTP/2 9-Byte Frame Header Checks (25..32)
// ---------------------------------------------------------------------------
// 25: Valid DATA frame (len=16, type=0, flags=1, sid=3)
fn c25(s:ints) -> ints =
  let s1 = p4(p4(s, 0, 0, 0, 16, 0), 4, 1, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 3), 0, 9, 16384) in
  rec(a, 25, (he_rd(a, 1080) == 1 && he_rd(a, 1082) == 16 && he_rd(a, 1083) == 0 &&
              he_rd(a, 1084) == 1 && he_rd(a, 1085) == 3 && he_rd(a, 1086) == 0) ? 1 : 0);

// 26: Valid SETTINGS frame (len=6, type=4, flags=0, sid=0)
fn c26(s:ints) -> ints =
  let s1 = p4(p4(s, 0, 0, 0, 6, 4), 4, 0, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 0), 0, 9, 16384) in
  rec(a, 26, (he_rd(a, 1080) == 1 && he_rd(a, 1082) == 6 && he_rd(a, 1083) == 4 && he_rd(a, 1085) == 0) ? 1 : 0);

// 27: Encode + decode roundtrip (HEADERS len=258, type=1, flags=5, sid=7)
fn c27(s:ints) -> ints =
  let a = h2_encode_header(s, 560, 258, 1, 5, 7, 16384) in
  let b = h2_decode_header(a, 560, 9, 16384) in
  rec(b, 27, (he_rd(b, 1080) == 1 && he_rd(b, 1082) == 258 && he_rd(b, 1083) == 1 &&
              he_rd(b, 1084) == 5 && he_rd(b, 1085) == 7) ? 1 : 0);

// 28: Truncated H2 header (<9B) -> err=-1
fn c28(s:ints) -> ints =
  let a = h2_decode_header(s, 0, 8, 16384) in
  rec(a, 28, (he_rd(a, 1080) == 0 && he_rd(a, 1081) == -1) ? 1 : 0);

// 29: Reserved bit set on stream_id -> err=-6
fn c29(s:ints) -> ints =
  let s1 = p4(p4(s, 0, 0, 0, 0, 0), 4, 0, 128, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 1), 0, 9, 16384) in
  rec(a, 29, (he_rd(a, 1080) == 0 && he_rd(a, 1081) == -6) ? 1 : 0);

// 30: Frame length > max_frame (16385 > 16384) -> reject
fn c30(s:ints) -> ints =
  let s1 = p4(p4(s, 0, 0, 64, 1, 0), 4, 0, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 1), 0, 9, 16384) in
  rec(a, 30, he_rd(a, 1080) == 0 ? 1 : 0);

// 31: DATA frame on stream 0 -> reject
fn c31(s:ints) -> ints =
  let s1 = p4(p4(s, 0, 0, 0, 4, 0), 4, 0, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 0), 0, 9, 16384) in
  rec(a, 31, he_rd(a, 1080) == 0 ? 1 : 0);

// 32: SETTINGS frame on non-zero stream -> reject
fn c32(s:ints) -> ints =
  let s1 = p4(p4(s, 0, 0, 0, 6, 4), 4, 0, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 1), 0, 9, 16384) in
  rec(a, 32, he_rd(a, 1080) == 0 ? 1 : 0);

// ---------------------------------------------------------------------------
// CRC-32C KAT + Append-Only WAL Checks (33..44)
// ---------------------------------------------------------------------------
// 33: CRC-32C KAT "123456789" -> 0xE3069283 (lo16=0x9283, hi16=0xE306)
fn c33(s:ints) -> ints =
  let s1 = p4(p4(s, 0, 49, 50, 51, 52), 4, 53, 54, 55, 56) in
  let a = wal_crc32c(he_wr(s1, 8, 57), 0, 9, 1134, 1135) in
  rec(a, 33, (he_rd(a, 1134) == (std_crc32c_kat_123456789() & 65535) &&
              he_rd(a, 1135) == ((std_crc32c_kat_123456789() >> 16) & 65535)) ? 1 : 0);

fn seed_wal_kv(s:ints) -> ints =
  let s1 = p4(s, 3072, 107, 49, 118, 49) in
  let s2 = p4(s1, 3076, 107, 50, 118, 97) in
  he_wr(s2, 3080, 108);

// 34..37: Append 4 WAL records into s[2048..] (total = 107B)
fn c34_37(s:ints) -> ints =
  let s0 = seed_wal_kv(s) in
  let s1 = wal_append_record(s0, 2048, 256, 1, 1, 1, 3072, 2, 3074, 2) in
  let s1r = rec(s1, 34, he_rd(s1, 1133) == 28 ? 1 : 0) in
  let s2 = wal_append_record(s1r, 2076, 228, 1, 1, 2, 3076, 2, 3078, 3) in
  let s2r = rec(s2, 35, he_rd(s2, 1133) == 29 ? 1 : 0) in
  let s3 = wal_append_record(s2r, 2105, 199, 2, 1, 3, 3072, 2, 3074, 0) in
  let s3r = rec(s3, 36, he_rd(s3, 1133) == 26 ? 1 : 0) in
  let s4 = wal_append_record(s3r, 2131, 173, 3, 2, 1, 3072, 0, 3074, 0) in
  rec(s4, 37, he_rd(s4, 1133) == 24 ? 1 : 0);

// 38: Recover all 4 clean records (107B)
fn c38(s:ints) -> ints =
  let a = wal_recover_scan(s, 2048, 107, 16) in
  rec(a, 38, (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 4 &&
              he_rd(a, 1123) == 107 && he_rd(a, 1124) == 2 && he_rd(a, 1125) == 1 &&
              he_rd(a, 1126) == 2 && he_rd(a, 1127) == 1 && he_rd(a, 1128) == 1 &&
              he_rd(a, 1129) == 0) ? 1 : 0);

// 39: Empty WAL recovery
fn c39(s:ints) -> ints =
  let a = wal_recover_scan(s, 2048, 0, 16) in
  rec(a, 39, (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 0 && he_rd(a, 1123) == 0) ? 1 : 0);

// 40: Torn tail (append 10 partial bytes after 107B -> buf_len=117)
fn c40(s:ints) -> ints =
  let s1 = p4(s, 2155, 49, 76, 65, 87) in
  let a = wal_recover_scan(s1, 2048, 117, 16) in
  rec(a, 40, (he_rd(a, 1120) == 1 && he_rd(a, 1121) == -7 && he_rd(a, 1122) == 4 &&
              he_rd(a, 1123) == 107 && he_rd(a, 1129) == 1) ? 1 : 0);

// 41: Corrupt CRC on record 1 -> ok=0, stop_err=-5 (strict single-use helper)
fn c41_done(a:ints, old_b:int) -> ints =
  let ok = (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -5 && he_rd(a, 1122) == 0) ? 1 : 0 in
  rec(he_wr(a, 2068, old_b), 41, ok);

fn c41(s:ints) -> ints =
  let old_b = he_rb(s, 2068) in
  c41_done(wal_recover_scan(he_wr(s, 2068, old_b ^ 1), 2048, 107, 16), old_b);

// 42: Bad magic on record 1 -> ok=0, stop_err=-1 (strict single-use helper)
fn c42_done(a:ints, old_b:int) -> ints =
  let ok = (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -1) ? 1 : 0 in
  rec(he_wr(a, 2048, old_b), 42, ok);

fn c42(s:ints) -> ints =
  let old_b = he_rb(s, 2048) in
  c42_done(wal_recover_scan(he_wr(s, 2048, 0), 2048, 107, 16), old_b);

// 43: Non-monotonic seq (append e=1,seq=2 then e=1,seq=2 into s[2200..]) -> ok=0, stop_err=-2
fn c43(s:ints) -> ints =
  let s1 = wal_append_record(s, 2200, 128, 1, 1, 2, 3072, 2, 3074, 2) in
  let s2 = wal_append_record(s1, 2228, 100, 1, 1, 2, 3072, 2, 3074, 2) in
  let a = wal_recover_scan(s2, 2200, 56, 8) in
  rec(a, 43, (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -2 && he_rd(a, 1122) == 1 && he_rd(a, 1123) == 28) ? 1 : 0);

// 44: Buffer too small for append -> out_written == -1
fn c44(s:ints) -> ints =
  let a = wal_append_record(s, 2400, 20, 1, 1, 1, 3072, 2, 3074, 2) in
  rec(a, 44, he_rd(a, 1133) == -1 ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, base:int, dst:int) -> ints =
  he_wr(s, dst, he_rd(s, dst) + he_rd(s, base + i));

fn run_h1_a(s:ints) -> ints = c08(c07(c06(c05(c04(c03(c02(c01(s))))))));
fn run_h1_b(s:ints) -> ints = c16(c15(c14(c13(c12(c11(c10(c09(s))))))));
fn run_ws(s:ints) -> ints   = c24(c23(c22(c21(c20(c19(c17_18(s)))))));
fn run_h2(s:ints) -> ints   = c32(c31(c30(c29(c28(c27(c26(c25(s))))))));
fn run_wal(s:ints) -> ints  = c44(c43(c42(c41(c40(c39(c38(c34_37(c33(s)))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_step, 32, he_wr(s, 1598, 0), 7944, 1598) in
  let s2 = iterate(sum_step, 12, he_wr(s1, 1597, 0), 7976, 1597) in
  let http_ok = he_rd(s2, 1598) == 32 ? 1 : 0 in
  let kv_ok = he_rd(s2, 1597) == 12 ? 1 : 0 in
  let passed = he_rd(s2, 1598) + he_rd(s2, 1597) in
  let ok = (passed == 44 && http_ok == 1 && kv_ok == 1) ? 1 : 0 in
  he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(s2,
    7936, ok), 7937, passed), 7938, 44), 7940, http_ok), 7941, kv_ok), 7942, 1), 7943, 1345467463);

fn main(s:ints) -> ints =
  finish(run_wal(run_h2(run_ws(run_h1_b(run_h1_a(he_zero_range(s, 7936, 56)))))));
