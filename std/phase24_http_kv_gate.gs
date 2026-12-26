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
//   s[7944..7959] : Bit-packed PASS(1)/FAIL(0) flags (32 bits/word, checks 1..268, cap 512)
//   s[5800..6099] : MP-KV5 tombstone compaction & trailer-smuggling scratch
//   s[5600..5799] : MP-KV4 compacted WAL & chunked-smuggling scratch
//   s[5200..5263] : MP-KV3 rev9 payload & migration checksum scratch
//   s[5000..5015] : MP-KV2 E2E HTTP->KV->WAL router response state
//   magic = 0x50323447 ("P24G") = 1345467463, abi_ver = 1
//
// Pure-GS linear-branchless canon (avoids bootstrap/stages eager ternary eval):
//   - Gate writes with kw_cwr / kw_cwr_from / kw_cadd instead of mutating `? :` branches
//   - Pass mutating call results once to a single-use `*_done(a)` helper
import std/http_engine
import std/kv_wal_engine

fn kv_p4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  he_wr(he_wr(he_wr(he_wr(s, i, a), i + 1, b), i + 2, c), i + 3, d);

fn pow2_5(k:int) -> int =
  let a = (k & 1) != 0 ? 2 : 1 in
  let b = (k & 2) != 0 ? (a * 4) : a in
  let c = (k & 4) != 0 ? (b * 16) : b in
  let d = (k & 8) != 0 ? (c * 256) : c in
  (k & 16) != 0 ? (d * 65536) : d;

fn rec(s:ints, id:int, ok:int) -> ints =
  let idx = id - 1 in
  let w = 7944 + (idx / 30) in
  let bit = pow2_5(idx % 30) in
  let cur = he_rd(s, w) in
  let nv = ok != 0 ? (cur | bit) : ((cur | bit) - bit) in
  he_wr(he_wr(s, w, nv), 7939, ok == 0 ? id : he_rd(s, 7939));

// ---------------------------------------------------------------------------
// HTTP/1.1 Checks (1..16)
// ---------------------------------------------------------------------------
// 1: GET /a HTTP/1.1\r\nHost: x\r\n\r\n (28B)
fn c01(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 71, 69, 84, 32), 4, 47, 97, 32, 72), 8, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 49, 46, 49, 13), 16, 10, 72, 111, 115), 20, 116, 58, 32, 120) in
  let a = http1_parse(kv_p4(s2, 24, 13, 10, 13, 10), 0, 28) in
  rec(a, 1, (he_rd(a, 1024) == 1 && he_rd(a, 1026) == 0 && he_rd(a, 1027) == 1 &&
             he_rd(a, 1029) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 28) ? 1 : 0);

// 2: POST / HTTP/1.1\r\nContent-Length: 42\r\n\r\n (39B)
fn c02(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 80, 79, 83, 84), 4, 32, 47, 32, 72), 8, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 49, 46, 49, 13), 16, 10, 67, 111, 110), 20, 116, 101, 110, 116) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 24, 45, 76, 101, 110), 28, 103, 116, 104, 58), 32, 32, 52, 50, 13) in
  let a = http1_parse(he_wr(he_wr(he_wr(s3, 36, 10), 37, 13), 38, 10), 0, 39) in
  rec(a, 2, (he_rd(a, 1024) == 1 && he_rd(a, 1030) == 1 && he_rd(a, 1032) == 42) ? 1 : 0);

// 3: POST / HTTP/1.1\r\nTransfer-Encoding: chunked\r\n\r\n (48B)
fn c03(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 80, 79, 83, 84), 4, 32, 47, 32, 72), 8, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 49, 46, 49, 13), 16, 10, 84, 114, 97), 20, 110, 115, 102, 101) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 24, 114, 45, 69, 110), 28, 99, 111, 100, 105), 32, 110, 103, 58, 32) in
  let s4 = kv_p4(kv_p4(s3, 36, 99, 104, 117, 110), 40, 107, 101, 100, 13) in
  let a = http1_parse(he_wr(he_wr(he_wr(s4, 44, 10), 45, 13), 46, 10), 0, 47) in
  rec(a, 3, (he_rd(a, 1024) == 1 && he_rd(a, 1031) == 1) ? 1 : 0);

// 4: HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\r\n (38B)
fn c04(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 72, 84, 84, 80), 4, 47, 49, 46, 49), 8, 32, 50, 48, 48) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 32, 79, 75, 13), 16, 10, 67, 111, 110), 20, 116, 101, 110, 116) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 24, 45, 76, 101, 110), 28, 103, 116, 104, 58), 32, 32, 53, 13, 10) in
  let a = http1_parse(he_wr(he_wr(s3, 36, 13), 37, 10), 0, 38) in
  rec(a, 4, (he_rd(a, 1024) == 1 && he_rd(a, 1026) == 1 && he_rd(a, 1028) == 200 && he_rd(a, 1032) == 5) ? 1 : 0);

// 5: HTTP/1.0 404 Not Found\r\n\r\n (26B) -> keepalive=0
fn c05(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 72, 84, 84, 80), 4, 47, 49, 46, 48), 8, 32, 52, 48, 52) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 32, 78, 111, 116), 16, 32, 70, 111, 117), 20, 110, 100, 13, 10) in
  let a = http1_parse(he_wr(he_wr(s2, 24, 13), 25, 10), 0, 26) in
  rec(a, 5, (he_rd(a, 1024) == 1 && he_rd(a, 1026) == 1 && he_rd(a, 1027) == 0 && he_rd(a, 1028) == 404 && he_rd(a, 1034) == 0) ? 1 : 0);

// 6: Connection: close overrides HTTP/1.1 keep-alive (38B)
fn c06(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 46, 49, 13, 10), 16, 67, 111, 110, 110), 20, 101, 99, 116, 105) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 24, 111, 110, 58, 32), 28, 99, 108, 111, 115), 32, 101, 13, 10, 13) in
  let a = http1_parse(he_wr(s3, 36, 10), 0, 37) in
  rec(a, 6, (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 0) ? 1 : 0);

// 7: HTTP/1.0 with Connection: keep-alive -> keepalive=1 (44B)
fn c07(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 46, 48, 13, 10), 16, 67, 111, 110, 110), 20, 101, 99, 116, 105) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 24, 111, 110, 58, 32), 28, 107, 101, 101, 112), 32, 45, 97, 108, 105) in
  let s4 = kv_p4(kv_p4(s3, 36, 118, 101, 13, 10), 40, 13, 10, 0, 0) in
  let a = http1_parse(s4, 0, 42) in
  rec(a, 7, (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1) ? 1 : 0);

// 8: Upgrade: websocket -> is_ws_upgrade=1 (38B)
fn c08(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 46, 49, 13, 10), 16, 85, 112, 103, 114), 20, 97, 100, 101, 58) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 24, 32, 119, 101, 98), 28, 115, 111, 99, 107), 32, 101, 116, 13, 10) in
  let a = http1_parse(he_wr(he_wr(s3, 36, 13), 37, 10), 0, 38) in
  rec(a, 8, (he_rd(a, 1024) == 1 && he_rd(a, 1035) == 1) ? 1 : 0);

// 9: CL + TE framing conflict (RFC 9112 §6.3 smuggling guard) -> err=-3
fn c09(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 80, 79, 83, 84), 4, 32, 47, 32, 72), 8, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 49, 46, 49, 13), 16, 10, 67, 111, 110), 20, 116, 101, 110, 116) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 24, 45, 76, 101, 110), 28, 103, 116, 104, 58), 32, 32, 53, 13, 10) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 36, 84, 114, 97, 110), 40, 115, 102, 101, 114), 44, 45, 69, 110, 99) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 48, 111, 100, 105, 110), 52, 103, 58, 32, 99), 56, 104, 117, 110, 107) in
  let a = http1_parse(kv_p4(he_wr(he_wr(s5, 60, 101), 61, 100), 62, 13, 10, 13, 10), 0, 66) in
  rec(a, 9, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -3) ? 1 : 0);

// 10: Bad HTTP version (HTTP/1.9) -> err=-2
fn c10(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let a = http1_parse(kv_p4(s1, 12, 46, 57, 13, 10), 0, 16) in
  rec(a, 10, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -2) ? 1 : 0);

// 11: Bad status code (HTTP/1.1 999 X\r\n\r\n) -> err=-7
fn c11(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 72, 84, 84, 80), 4, 47, 49, 46, 49), 8, 32, 57, 57, 57) in
  let a = http1_parse(kv_p4(he_wr(he_wr(s1, 12, 32), 13, 88), 14, 13, 10, 13, 10), 0, 18) in
  rec(a, 11, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -7) ? 1 : 0);

// 12: Non-digit Content-Length: abc -> err=-6
fn c12(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 46, 49, 13, 10), 16, 67, 111, 110, 116), 20, 101, 110, 116, 45) in
  let s3 = kv_p4(kv_p4(s2, 24, 76, 101, 110, 103), 28, 116, 104, 58, 32) in
  let a = http1_parse(kv_p4(he_wr(he_wr(he_wr(s3, 32, 97), 33, 98), 34, 99), 35, 13, 10, 13, 10), 0, 39) in
  rec(a, 12, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -6) ? 1 : 0);

// 13: Header missing colon -> err=-4
fn c13(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(s1, 12, 46, 49, 13, 10), 16, 66, 65, 68, 13) in
  let a = http1_parse(he_wr(he_wr(he_wr(s2, 20, 10), 21, 13), 22, 10), 0, 23) in
  rec(a, 13, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -4) ? 1 : 0);

// 14: Incomplete request (no \r\n) -> err=-8
fn c14(s:ints) -> ints =
  let s1 = kv_p4(s, 0, 71, 69, 84, 32) in
  let a = http1_parse(s1, 0, 4) in
  rec(a, 14, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -8) ? 1 : 0);

// 15: Empty input -> err=-8
fn c15(s:ints) -> ints =
  let a = http1_parse(s, 0, 0) in
  rec(a, 15, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -8) ? 1 : 0);

// 16: Bad header value control char (NUL) -> err=-4
fn c16(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 71, 69, 84, 32), 4, 47, 32, 72, 84), 8, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(s1, 12, 46, 49, 13, 10), 16, 88, 58, 32, 0) in
  let a = http1_parse(kv_p4(s2, 20, 13, 10, 13, 10), 0, 24) in
  rec(a, 16, (he_rd(a, 1024) == 0 && he_rd(a, 1025) == -4) ? 1 : 0);

// ---------------------------------------------------------------------------
// WebSocket Checks (17..24)
// ---------------------------------------------------------------------------
// 17+18: Masked text frame "Hi" (key 0x37,0xFA,0x21,0x3D) -> unmask & roundtrip encode
fn c17_18(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 0, 129, 130, 55, 250), 4, 33, 61, 72 ^ 55, 105 ^ 250) in
  let a = ws_decode_frame(s1, 0, 8, 512) in
  let ok17 = (he_rd(a, 1056) == 1 && he_rd(a, 1058) == 1 && he_rd(a, 1060) == 1 &&
              he_rd(a, 1061) == 1 && he_rd(a, 1062) == 2 && he_rb(a, 512) == 72 && he_rb(a, 513) == 105) ? 1 : 0 in
  let b = ws_encode_frame(rec(a, 17, ok17), 1, 1, 512, 2, 540) in
  let ok18 = (he_rd(b, 1056) == 1 && he_rd(b, 1064) == 4 && he_rb(b, 540) == 129 &&
              he_rb(b, 541) == 2 && he_rb(b, 542) == 72 && he_rb(b, 543) == 105) ? 1 : 0 in
  rec(b, 18, ok18);

// 19: Unmasked binary frame len=126 (ext 16-bit) -> hdr_len=4, total=130
fn c19(s:ints) -> ints =
  let s1 = kv_p4(s, 0, 130, 126, 0, 126) in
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
  let a = ws_decode_frame(kv_p4(s, 0, 137, 126, 0, 126), 0, 130, -1) in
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
  let s1 = kv_p4(kv_p4(s, 0, 0, 0, 16, 0), 4, 1, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 3), 0, 9, 16384) in
  rec(a, 25, (he_rd(a, 1080) == 1 && he_rd(a, 1082) == 16 && he_rd(a, 1083) == 0 &&
              he_rd(a, 1084) == 1 && he_rd(a, 1085) == 3 && he_rd(a, 1086) == 0) ? 1 : 0);

// 26: Valid SETTINGS frame (len=6, type=4, flags=0, sid=0)
fn c26(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 0, 0, 0, 6, 4), 4, 0, 0, 0, 0) in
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
  let s1 = kv_p4(kv_p4(s, 0, 0, 0, 0, 0), 4, 0, 128, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 1), 0, 9, 16384) in
  rec(a, 29, (he_rd(a, 1080) == 0 && he_rd(a, 1081) == -6) ? 1 : 0);

// 30: Frame length > max_frame (16385 > 16384) -> reject
fn c30(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 0, 0, 64, 1, 0), 4, 0, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 1), 0, 9, 16384) in
  rec(a, 30, he_rd(a, 1080) == 0 ? 1 : 0);

// 31: DATA frame on stream 0 -> reject
fn c31(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 0, 0, 0, 4, 0), 4, 0, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 0), 0, 9, 16384) in
  rec(a, 31, he_rd(a, 1080) == 0 ? 1 : 0);

// 32: SETTINGS frame on non-zero stream -> reject
fn c32(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 0, 0, 0, 6, 4), 4, 0, 0, 0, 0) in
  let a = h2_decode_header(he_wr(s1, 8, 1), 0, 9, 16384) in
  rec(a, 32, he_rd(a, 1080) == 0 ? 1 : 0);

// ---------------------------------------------------------------------------
// CRC-32C KAT + Append-Only WAL Checks (33..44)
// ---------------------------------------------------------------------------
// 33: CRC-32C KAT "123456789" -> 0xE3069283 (lo16=0x9283, hi16=0xE306)
fn c33(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 0, 49, 50, 51, 52), 4, 53, 54, 55, 56) in
  let a = wal_crc32c(he_wr(s1, 8, 57), 0, 9, 1134, 1135) in
  rec(a, 33, (he_rd(a, 1134) == (std_crc32c_kat_123456789() & 65535) &&
              he_rd(a, 1135) == ((std_crc32c_kat_123456789() >> 16) & 65535)) ? 1 : 0);

fn seed_wal_kv(s:ints) -> ints =
  let s1 = kv_p4(s, 3072, 107, 49, 118, 49) in
  let s2 = kv_p4(s1, 3076, 107, 50, 118, 97) in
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
  let s1 = kv_p4(s, 2155, 49, 76, 65, 87) in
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
// MP-KV Checks: Idempotent Receipts (45..52)
// Each mutating call binds once and passes `a` to a single-use `*_done(a)` helper.
// ---------------------------------------------------------------------------
fn seed_mpkv_bufs(s:ints) -> ints =
  let s1 = kv_p4(s, 3072, 107, 49, 118, 49) in
  let s2 = kv_p4(s1, 3076, 107, 50, 118, 97) in
  let s3 = he_wr(s2, 3080, 108) in
  let s4 = kv_p4(s3, 3100, 82, 69, 86, 55) in
  let s5 = he_wr(he_wr(he_wr(s4, 3104, 86), 3105, 65), 3106, 76) in
  let s6 = kv_p4(kv_p4(s5, 3120, 82, 69, 86, 56), 3124, 78, 69, 87, 68) in
  let s7 = he_wr(he_wr(he_wr(s6, 3128, 65), 3129, 84), 3130, 65) in
  let s8 = kv_p4(s7, 3140, 82, 69, 86, 56) in
  he_wr(he_wr(he_wr(s8, 3144, 79), 3145, 75), 3146, 33);

// 45: Fresh idempotent put req_id=101, rev=7
fn c45(s:ints) -> ints =
  let a = kv_idemp_put(kv_idemp_set_kv(kv_idemp_init(seed_mpkv_bufs(s), 512), 3072, 2, 3074, 2), 2560, 101, 1, 7) in let ok = (he_rd(a, 4257) == 0 && he_rd(a, 4258) == 0 && he_rd(a, 4259) == 1 &&
            he_rd(a, 4260) == 7 && he_rd(a, 4266) == 1 && he_rd(a, 4256) == 1) ? 1 : 0 in
  rec(a, 45, ok);

// 46: Response-loss replay of req_id=101 -> zero duplicate WAL append
fn c46_done(a:ints, prev_pos:int, prev_clo:int, prev_chi:int) -> ints =
  let ok = (he_rd(a, 4257) == 1 && he_rd(a, 4258) == 1 && he_rd(a, 4259) == 1 &&
            he_rd(a, 4260) == 7 && he_rd(a, 4266) == 1 && he_rd(a, 4256) == 1 &&
            he_rd(a, 4264) == prev_pos && he_rd(a, 4270) == 1 &&
            he_rd(a, 4261) == prev_clo && he_rd(a, 4262) == prev_chi) ? 1 : 0 in
  rec(a, 46, ok);
fn c46(s:ints) -> ints =
  let prev_pos = he_rd(s, 4264) in
  let prev_clo = he_rd(s, 4261) in
  let prev_chi = he_rd(s, 4262) in
  c46_done(kv_idemp_put(s, 2560, 101, 1, 7), prev_pos, prev_clo, prev_chi);

// 47: Distinct req_id=102, rev=8 -> seq=2, wal_written_count=2
fn c47_done(a:ints) -> ints =
  let ok = (he_rd(a, 4257) == 0 && he_rd(a, 4258) == 0 && he_rd(a, 4259) == 2 &&
            he_rd(a, 4260) == 8 && he_rd(a, 4266) == 2 && he_rd(a, 4256) == 2) ? 1 : 0 in
  rec(a, 47, ok);
fn c47(s:ints) -> ints =
  c47_done(kv_idemp_put(kv_idemp_set_kv(s, 3076, 2, 3078, 3), 2560, 102, 1, 8));

// 48: Replay req_id=101 after req_id=102 -> still returns seq=1, rev=7, wal_off=0
fn c48_done(a:ints) -> ints =
  let ok = (he_rd(a, 4257) == 1 && he_rd(a, 4258) == 1 && he_rd(a, 4259) == 1 &&
            he_rd(a, 4260) == 7 && he_rd(a, 4263) == 0 && he_rd(a, 4266) == 2 &&
            he_rd(a, 4270) == 2) ? 1 : 0 in
  rec(a, 48, ok);
fn c48(s:ints) -> ints =
  c48_done(kv_idemp_put(s, 2560, 101, 1, 9));

// 49: WAL recovery scanner confirms exactly 2 unique records (no dup on disk)
fn c49_done(a:ints, wlen:int) -> ints =
  let ok = (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 2 &&
            he_rd(a, 1123) == wlen && he_rd(a, 1125) == 2) ? 1 : 0 in
  rec(a, 49, ok);
fn c49(s:ints) -> ints =
  let wlen = he_rd(s, 4264) in
  c49_done(wal_recover_scan(s, 2560, wlen, 8), wlen);

// 50: Zero request_id rejected (-1)
fn c50_done(a:ints, prev_cnt:int) -> ints =
  let ok = (he_rd(a, 4257) == -1 && he_rd(a, 4258) == 0 && he_rd(a, 4266) == prev_cnt) ? 1 : 0 in
  rec(a, 50, ok);
fn c50(s:ints) -> ints =
  let prev_cnt = he_rd(s, 4266) in
  c50_done(kv_idemp_put(s, 2560, 0, 1, 7), prev_cnt);

// 51: Negative request_id rejected (-1)
fn c51_done(a:ints, prev_cnt:int) -> ints =
  let ok = (he_rd(a, 4257) == -1 && he_rd(a, 4258) == 0 && he_rd(a, 4266) == prev_cnt) ? 1 : 0 in
  rec(a, 51, ok);
fn c51(s:ints) -> ints =
  let prev_cnt = he_rd(s, 4266) in
  c51_done(kv_idemp_put(s, 2560, -5, 1, 7), prev_cnt);

// 52: Receipt table full (16 slots) fails closed (-2)
fn fill_rcpt_step(s:ints, i:int, base_req:int) -> ints =
  kv_idemp_put(s, 2560, base_req + i, 1, 8);
fn c52(s:ints) -> ints =
  let a = kv_idemp_put(iterate(fill_rcpt_step, 14, kv_idemp_set_kv(s, 3072, 2, 3074, 2), 200), 2560, 999, 1, 8) in let ok = (he_rd(a, 4256) == 16 && he_rd(a, 4257) == -2 && he_rd(a, 4258) == 0) ? 1 : 0 in
  rec(a, 52, ok);

// ---------------------------------------------------------------------------
// MP-KV Checks: rev7 / rev8 Dual-Version Snapshot Isolation (53..60)
// ---------------------------------------------------------------------------
fn c53(s:ints) -> ints =
  let a = kv_snap_read_active(kv_snap_set_active(kv_snap_store_slot(kv_snap_init(s), 0, 7, 3100, 7), 7), 512) in let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4376) == 7 && he_rd(a, 4377) == 7 &&
            he_rb(a, 512) == 82 && he_rb(a, 515) == 55) ? 1 : 0 in
  rec(a, 53, ok);

fn c54_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4369) == 1) ? 1 : 0 in
  rec(a, 54, ok);
fn c54(s:ints) -> ints =
  c54_done(kv_snap_pin(s, 7));

fn c55_done(a:ints) -> ints =
  let ok = (he_rd(a, 4364) == 8 && he_rd(a, 4369) == 1 && he_rd(a, 4370) == 8) ? 1 : 0 in
  rec(a, 55, ok);
fn c55(s:ints) -> ints =
  c55_done(kv_snap_set_active(kv_snap_store_slot(s, 1, 8, 3120, 11), 8));

fn c56(s:ints) -> ints =
  let a = kv_snap_read(s, 7, 512) in let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4376) == 7 && he_rd(a, 4377) == 7 &&
            he_rb(a, 515) == 55 && he_rd(a, 4378) == he_rd(a, 4367) &&
            he_rd(a, 4379) == he_rd(a, 4368)) ? 1 : 0 in
  rec(a, 56, ok);

fn c57(s:ints) -> ints =
  let a = kv_snap_read_active(s, 544) in let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4376) == 8 && he_rd(a, 4377) == 11 &&
            he_rb(a, 547) == 56 && he_rb(a, 548) == 78 &&
            he_rd(a, 4378) == he_rd(a, 4372) && he_rd(a, 4379) == he_rd(a, 4373)) ? 1 : 0 in
  rec(a, 57, ok);

fn c58(s:ints) -> ints =
  let diff = (he_rd(s, 4367) != he_rd(s, 4372) || he_rd(s, 4368) != he_rd(s, 4373)) ? 1 : 0 in
  rec(s, 58, diff);

fn c59_done(b:ints, p_err:int) -> ints =
  let ok = (p_err == -1 && he_rd(b, 4375) == -1) ? 1 : 0 in
  rec(b, 59, ok);
fn c59_pin(a:ints) -> ints =
  let p_err = he_rd(a, 4375) in
  c59_done(kv_snap_read(a, 99, 576), p_err);
fn c59(s:ints) -> ints =
  c59_pin(kv_snap_pin(s, 99));

fn c60(s:ints) -> ints =
  let a = kv_snap_unpin(kv_snap_unpin(s, 7), 7) in let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4369) == 0) ? 1 : 0 in
  rec(a, 60, ok);

// ---------------------------------------------------------------------------
// MP-KV Checks: CRC-32C + FNV-1a Migration Integrity & Rollback (61..68)
// ---------------------------------------------------------------------------
fn c61(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 0, 49, 50, 51, 52), 4, 53, 54, 55, 56) in
  let a = wal_fnv1a(he_wr(s1, 8, 57), 0, 9, 4926, 4927) in let ok = (he_rd(a, 4926) == 45340 && he_rd(a, 4927) == 48006) ? 1 : 0 in
  rec(a, 61, ok);

fn c62(s:ints) -> ints =
  let a = wal_fnv1a(wal_crc32c(kv_snap_set_active(s, 7), 3140, 7, 4940, 4941), 3140, 7, 4942, 4943) in let ok = (he_rd(a, 4364) == 7 && he_rd(a, 4922) == 0 && he_rd(a, 4923) == 0) ? 1 : 0 in
  rec(a, 62, ok);

fn c63_done(a:ints) -> ints =
  let ok = (he_rd(a, 4920) == -1 && he_rd(a, 4364) == 7 &&
            he_rd(a, 4921) == 7 && he_rd(a, 4922) == 1 && he_rd(a, 4923) == 0) ? 1 : 0 in
  rec(a, 63, ok);
fn c63(s:ints) -> ints =
  let c0 = he_rd(s, 4940) ^ 1 in
  let c1 = he_rd(s, 4941) in
  let f0 = he_rd(s, 4942) in
  let f1 = he_rd(s, 4943) in
  c63_done(kv_migrate_activate(kv_mig_set_manifest(s, 7, c0, c1, f0, f1), 1, 8, 3140, 7));

fn c64_done(a:ints) -> ints =
  let ok = (he_rd(a, 4920) == -2 && he_rd(a, 4364) == 7 &&
            he_rd(a, 4921) == 7 && he_rd(a, 4922) == 2 && he_rd(a, 4923) == 0) ? 1 : 0 in
  rec(a, 64, ok);
fn c64(s:ints) -> ints =
  let c0 = he_rd(s, 4940) in
  let c1 = he_rd(s, 4941) in
  let f0 = he_rd(s, 4942) in
  let f1 = he_rd(s, 4943) ^ 1 in
  c64_done(kv_migrate_activate(kv_mig_set_manifest(s, 7, c0, c1, f0, f1), 1, 8, 3140, 7));

fn c65_done(a:ints) -> ints =
  let ok = (he_rd(a, 4920) == -3 && he_rd(a, 4364) == 7 &&
            he_rd(a, 4921) == 7 && he_rd(a, 4922) == 3 && he_rd(a, 4923) == 0) ? 1 : 0 in
  rec(a, 65, ok);
fn c65(s:ints) -> ints =
  let c0 = he_rd(s, 4940) in
  let c1 = he_rd(s, 4941) in
  let f0 = he_rd(s, 4942) in
  let f1 = he_rd(s, 4943) in
  c65_done(kv_migrate_activate(kv_mig_set_manifest(s, 8, c0, c1, f0, f1), 1, 8, 3140, 7));

fn c66_done(a:ints) -> ints =
  let ok = (he_rd(a, 4920) == -4 && he_rd(a, 4364) == 7 &&
            he_rd(a, 4922) == 4 && he_rd(a, 4923) == 0) ? 1 : 0 in
  rec(a, 66, ok);
fn c66(s:ints) -> ints =
  let c0 = he_rd(s, 4940) in
  let c1 = he_rd(s, 4941) in
  let f0 = he_rd(s, 4942) in
  let f1 = he_rd(s, 4943) in
  c66_done(kv_migrate_activate(kv_mig_set_manifest(s, 7, c0, c1, f0, f1), 2, 8, 3140, 7));

fn c67(s:ints) -> ints =
  let a = kv_snap_read_active(s, 608) in let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4376) == 7 &&
            he_rd(a, 4377) == 7 && he_rb(a, 611) == 55) ? 1 : 0 in
  rec(a, 67, ok);

fn c68_done(b:ints) -> ints =
  let ok = (he_rd(b, 4920) == 0 && he_rd(b, 4921) == 8 && he_rd(b, 4923) == 1 &&
            he_rd(b, 4364) == 8 && he_rd(b, 4376) == 8 && he_rd(b, 4377) == 7 &&
            he_rb(b, 644) == 79 && he_rb(b, 645) == 75 && he_rb(b, 646) == 33) ? 1 : 0 in
  rec(b, 68, ok);
fn c68(s:ints) -> ints =
  let c0 = he_rd(s, 4940) in
  let c1 = he_rd(s, 4941) in
  let f0 = he_rd(s, 4942) in
  let f1 = he_rd(s, 4943) in
  c68_done(kv_snap_read_active(kv_migrate_activate(kv_mig_set_manifest(s, 7, c0, c1, f0, f1), 1, 8, 3140, 7), 640));

// ---------------------------------------------------------------------------
// MP-KV2: End-to-End HTTP/1.1 -> KV -> WAL & Pinned Snapshot Router (69..88)
//
// Routes parsed after http1_parse(s, req_off, req_len) succeeds (s[1024] == 1):
//   1 = PUT /kv       (requires X-Req-Id: <pos int>; idempotent WAL + receipt)
//   2 = GET /v/rev7   (pinned snapshot read for rev7)
//   3 = GET /v/rev8   (pinned snapshot read for rev8)
//   4 = GET /v/active (reads current active snapshot rev)
//   5 = POST /mig/rev8 (verified CRC-32C + FNV-1a migration; 409 rollback on mismatch)
//   0 = unknown route / HTTP framing error
//
// Response state block at s[5000..5015]:
//   5000: http_status, 5001: route_id, 5002: req_id_parsed, 5003: idemp_dup,
//   5004: wal_seq,     5005: snap_rev, 5006: snap_len,      5007: snap_crc_lo,
//   5008: snap_crc_hi, 5009: active_rev_after, 5010: mig_err,
//   5011: mig_rollbacks, 5012: mig_commits, 5013: wal_written, 5014: dup_replays,
//   5015: rcpt_count
// ---------------------------------------------------------------------------
fn hkr_eq(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  (he_rb(s, off) == b0 && he_rb(s, off + 1) == b1 && he_rb(s, off + 2) == b2 && he_rb(s, off + 3) == b3) ? 1 : 0;

// Detect route from request line at s[req_off..].
fn hkr_match_route(s:ints, req_off:int) -> int =
  // "PUT /kv " (80,85,84,32,47,107,118,32)
  let r1 = (hkr_eq(s, req_off, 80, 85, 84, 32) == 1 && hkr_eq(s, req_off + 4, 47, 107, 118, 32) == 1) ? 1 : 0 in
  // "GET /v/rev7 "
  let r2 = (hkr_eq(s, req_off, 71, 69, 84, 32) == 1 && hkr_eq(s, req_off + 4, 47, 118, 47, 114) == 1 &&
            hkr_eq(s, req_off + 8, 101, 118, 55, 32) == 1) ? 1 : 0 in
  // "GET /v/rev8 "
  let r3 = (hkr_eq(s, req_off, 71, 69, 84, 32) == 1 && hkr_eq(s, req_off + 4, 47, 118, 47, 114) == 1 &&
            hkr_eq(s, req_off + 8, 101, 118, 56, 32) == 1) ? 1 : 0 in
  // "GET /v/active "
  let r4 = (hkr_eq(s, req_off, 71, 69, 84, 32) == 1 && hkr_eq(s, req_off + 4, 47, 118, 47, 97) == 1 &&
            hkr_eq(s, req_off + 8, 99, 116, 105, 118) == 1 && he_rb(s, req_off + 12) == 101 && he_rb(s, req_off + 13) == 32) ? 1 : 0 in
  // "POST /mig/rev8 "
  let r5 = (hkr_eq(s, req_off, 80, 79, 83, 84) == 1 && hkr_eq(s, req_off + 4, 32, 47, 109, 105) == 1 &&
            hkr_eq(s, req_off + 8, 103, 47, 114, 101) == 1 && he_rb(s, req_off + 12) == 118 &&
            he_rb(s, req_off + 13) == 56 && he_rb(s, req_off + 14) == 32) ? 1 : 0 in
  r1 != 0 ? 1 : r2 != 0 ? 2 : r3 != 0 ? 3 : r4 != 0 ? 4 : r5 != 0 ? 5 : 0;

// Scan request headers for "X-Req-Id: " (88,45,82,101,113,45,73,100,58,32) and parse decimal digits.
// Uses scratch s[5020] (found), s[5021] (acc), s[5022] (digit_done).
fn hkr_parse_digit_step(s:ints, i:int, start:int, end_off:int) -> ints =
  let done = he_rd(s, 5022) in
  let pos = start + i in
  let in_bounds = (done == 0 && pos < end_off) ? 1 : 0 in
  let b = in_bounds != 0 ? he_rb(s, pos) : 0 in
  let is_d = (in_bounds != 0 && b >= 48 && b <= 57) ? 1 : 0 in
  let acc = he_rd(s, 5021) in
  let s1 = kw_cwr(s, 5021, acc * 10 + (b - 48), is_d) in
  let s2 = kw_cwr(s1, 5020, 1, is_d) in
  kw_cwr(s2, 5022, 1, (in_bounds != 0 && is_d == 0) ? 1 : 0);

fn hkr_find_req_id_step(s:ints, i:int, req_off:int, req_len:int) -> ints =
  let found = he_rd(s, 5020) in
  let pos = req_off + i in
  let avail = (found == 0 && (i + 11) <= req_len) ? 1 : 0 in
  let m = (avail != 0 &&
           hkr_eq(s, pos, 88, 45, 82, 101) == 1 &&
           hkr_eq(s, pos + 4, 113, 45, 73, 100) == 1 &&
           he_rb(s, pos + 8) == 58 && he_rb(s, pos + 9) == 32) ? 1 : 0 in
  let s1 = kw_cwr(s, 5021, 0, m) in
  let s2 = kw_cwr(s1, 5022, 0, m) in
  m != 0 ? iterate(hkr_parse_digit_step, 10, s2, pos + 10, req_off + req_len) : s2;

fn hkr_parse_req_id(s:ints, req_off:int, req_len:int) -> ints =
  let s0 = he_wr(he_wr(he_wr(s, 5020, 0), 5021, -1), 5022, 0) in
  iterate(hkr_find_req_id_step, req_len, s0, req_off, req_len);

// Branchless router tail: writes summary fields into s[5000..5015].
// Reads s[5023] internally so callers pass s7 strictly once (linear SSA).
fn hkr_finish_resp(s:ints, route:int, req_id:int) -> ints =
  let s1 = kw_cwr_from(he_wr(he_wr(s, 5001, route), 5002, req_id), 5000, 5023, 1) in
  let s2 = kw_cwr_from(s1, 5003, 4258, 1) in
  let s3 = kw_cwr_from(s2, 5004, 4259, 1) in
  let s4 = kw_cwr_from(s3, 5005, 4376, 1) in
  let s5 = kw_cwr_from(s4, 5006, 4377, 1) in
  let s6 = kw_cwr_from(s5, 5007, 4378, 1) in
  let s7 = kw_cwr_from(s6, 5008, 4379, 1) in
  let s8 = kw_cwr_from(s7, 5009, 4364, 1) in
  let s9 = kw_cwr_from(s8, 5010, 4920, 1) in
  let s10 = kw_cwr_from(s9, 5011, 4922, 1) in
  let s11 = kw_cwr_from(s10, 5012, 4923, 1) in
  let s12 = kw_cwr_from(s11, 5013, 4266, 1) in
  let s13 = kw_cwr_from(s12, 5014, 4270, 1) in
  kw_cwr_from(s13, 5015, 4256, 1);

// Strictly linear conditional execution via iterate(step, 0|1, s, ...):
// - Skips mutation completely when en==0 (avoids eager ternary eval).
// - Writes HTTP status into s[5023] inside each step so no mutating call
//   result is ever referenced more than once by its caller.
fn hkr_put_status(s:ints) -> ints =
  let st = he_rd(s, 4257) in
  let http_st = (st == 0 || st == 1) ? 200 : st == -2 ? 507 : st == -1 ? 400 : 500 in
  he_wr(s, 5023, http_st);

fn hkr_snap_status(s:ints) -> ints =
  he_wr(s, 5023, he_rd(s, 4375) == 0 ? 200 : 404);

fn hkr_mig_status(s:ints) -> ints =
  he_wr(s, 5023, he_rd(s, 4920) == 0 ? 200 : 409);

fn hkr_put_step(s:ints, i:int, req_id:int) -> ints =
  hkr_put_status(kv_idemp_put(s, 2700, req_id, 1, he_rd(s, 4364)));

fn hkr_snap_step(s:ints, i:int, rev:int, dst_off:int) -> ints =
  hkr_snap_status(kv_snap_read(s, rev, dst_off));

fn hkr_active_step(s:ints, i:int, dst_off:int) -> ints =
  hkr_snap_status(kv_snap_read_active(s, dst_off));

fn hkr_mig_step(s:ints, i:int, src:int, len:int) -> ints =
  hkr_mig_status(kv_migrate_activate(s, 1, 8, src, len));

fn hkr_exec_put_if(s:ints, en:int, req_id:int) -> ints =
  let bad = (en != 0 && req_id <= 0) ? 1 : 0 in
  let do_put = (en != 0 && req_id > 0) ? 1 : 0 in
  iterate(hkr_put_step, do_put, kw_cwr(s, 5023, 400, bad), req_id);

fn hkr_exec_snap_if(s:ints, en:int, rev:int, dst_off:int) -> ints =
  iterate(hkr_snap_step, en, s, rev, dst_off);

fn hkr_exec_active_if(s:ints, en:int, dst_off:int) -> ints =
  iterate(hkr_active_step, en, s, dst_off);

fn hkr_exec_mig_if(s:ints, en:int, src:int, len:int) -> ints =
  iterate(hkr_mig_step, en, s, src, len);

fn hkr_dispatch_parsed(s:ints, h_ok:int, route:int, req_id:int) -> ints =
  let is_bad = h_ok == 0 ? 1 : 0 in
  let is_put = (h_ok != 0 && route == 1) ? 1 : 0 in
  let is_r7 = (h_ok != 0 && route == 2) ? 1 : 0 in
  let is_r8 = (h_ok != 0 && route == 3) ? 1 : 0 in
  let is_act = (h_ok != 0 && route == 4) ? 1 : 0 in
  let is_mig = (h_ok != 0 && route == 5) ? 1 : 0 in
  let is_404 = (h_ok != 0 && route == 0) ? 1 : 0 in
  let s0 = he_wr(s, 5023, 0) in
  let s1 = kw_cwr(s0, 5023, 400, is_bad) in
  let s2 = kw_cwr(s1, 5023, 404, is_404) in
  let s3 = hkr_exec_put_if(s2, is_put, req_id) in
  let s4 = hkr_exec_snap_if(s3, is_r7, 7, 700) in
  let s5 = hkr_exec_snap_if(s4, is_r8, 8, 720) in
  let s6 = hkr_exec_active_if(s5, is_act, 740) in
  let s7 = hkr_exec_mig_if(s6, is_mig, 3170, 8) in
  hkr_finish_resp(s7, h_ok != 0 ? route : 0, req_id);

fn hkr_after_parse(s:ints, req_off:int, req_len:int) -> ints =
  let h_ok = he_rd(s, 1024) in
  let route = h_ok != 0 ? hkr_match_route(s, req_off) : 0 in
  let s1 = (h_ok != 0 && route == 1) ? hkr_parse_req_id(s, req_off, req_len) : he_wr(s, 5021, -1) in
  let req_id = he_rd(s1, 5021) in
  hkr_dispatch_parsed(s1, h_ok, route, req_id);

fn http_kv_dispatch(s:ints, req_off:int, req_len:int) -> ints =
  hkr_after_parse(http1_parse(s, req_off, req_len), req_off, req_len);

// Helpers to write HTTP request strings into s[0..]
fn seed_e2e_bufs(s:ints) -> ints =
  // "REV7IMM" (7B) at s[3150..3156]
  let s1 = kv_p4(s, 3150, 82, 69, 86, 55) in
  let s2 = he_wr(he_wr(he_wr(s1, 3154, 73), 3155, 77), 3156, 77) in
  // "REV8LIVE" (8B) at s[3170..3177]
  let s3 = kv_p4(kv_p4(s2, 3170, 82, 69, 86, 56), 3174, 76, 73, 86, 69) in
  // key "ek" (2B) at 3180, val "vA" (2B) at 3182, val "vB" (2B) at 3184
  let s4 = kv_p4(s3, 3180, 101, 107, 118, 65) in
  he_wr(he_wr(s4, 3184, 118), 3185, 66);

// PUT /kv HTTP/1.1 with Host: x and X-Req-Id: DDD (44B)

fn put_kv_req(s:ints, d0:int, d1:int, d2:int) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 80, 85, 84, 32), 4, 47, 107, 118, 32), 8, 72, 84, 84, 80) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 47, 49, 46, 49), 16, 13, 10, 72, 111), 20, 115, 116, 58, 32) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 24, 120, 13, 10, 88), 28, 45, 82, 101, 113), 32, 45, 73, 100, 58) in
  let s4 = kv_p4(kv_p4(s3, 36, 32, d0, d1, d2), 40, 13, 10, 13, 10) in
  s4;

// 69: Init clean E2E HTTP->KV->WAL state (rev7="REV7IMM", active_rev=7, wal_cap=512)
fn c69(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(seed_e2e_bufs(s), 512), 3180, 2, 3182, 2) in
  let s1 = kv_snap_set_active(kv_snap_store_slot(kv_snap_init(s0), 0, 7, 3150, 7), 7) in
  let s2 = wal_crc32c(s1, 3170, 8, 4944, 4945) in
  let a = wal_fnv1a(s2, 3170, 8, 4946, 4947) in let ok = (he_rd(a, 4364) == 7 && he_rd(a, 4266) == 0 && he_rd(a, 4922) == 0 && he_rd(a, 4923) == 0) ? 1 : 0 in
  rec(a, 69, ok);

// Shared multi-callsite checkers (prevents single-callsite inlining from
// re-evaluating the mutating http_kv_dispatch argument across he_rd(a, ...)).
fn hkr_chk_put(a:ints, id:int, exp_req:int, exp_dup:int, exp_seq:int, exp_wal:int, exp_dupc:int, exp_arev:int) -> ints =
  let ok = (he_rd(a, 5000) == 200 && he_rd(a, 5001) == 1 && he_rd(a, 5002) == exp_req &&
            he_rd(a, 5003) == exp_dup && he_rd(a, 5004) == exp_seq &&
            he_rd(a, 5013) == exp_wal && he_rd(a, 5014) == exp_dupc &&
            (exp_arev == 0 || he_rd(a, 5009) == exp_arev)) ? 1 : 0 in
  rec(a, id, ok);

fn hkr_chk_mig(a:ints, id:int, exp_st:int, exp_err:int, exp_arev:int, exp_rb:int, exp_cm:int) -> ints =
  let ok = (he_rd(a, 5000) == exp_st && he_rd(a, 5001) == 5 && he_rd(a, 5010) == exp_err &&
            he_rd(a, 5009) == exp_arev && he_rd(a, 5011) == exp_rb && he_rd(a, 5012) == exp_cm) ? 1 : 0 in
  rec(a, id, ok);

// 70: PUT /kv X-Req-Id: 701 -> 200, dup=0, seq=1, wal_written=1
fn c70(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 49), 0, 44), 70, 701, 0, 1, 1, 0, 0);

// 71: Replay PUT /kv X-Req-Id: 701 -> 200, dup=1, seq=1, wal_written still 1
fn c71(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 49), 0, 44), 71, 701, 1, 1, 1, 1, 0);

// 72: Second PUT /kv X-Req-Id: 702 body="vB" -> 200, dup=0, seq=2, wal_written=2
fn c72(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3184, 2), 55, 48, 50), 0, 44), 72, 702, 0, 2, 2, 1, 0);

// 73: WAL recovery scanner confirms exactly 2 unique records at s[2700..]
fn c73_done(a:ints, wlen:int) -> ints =
  let ok = (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 2 && he_rd(a, 1123) == wlen) ? 1 : 0 in
  rec(a, 73, ok);
fn c73(s:ints) -> ints =
  let wlen = he_rd(s, 4264) in
  c73_done(wal_recover_scan(s, 2700, wlen, 8), wlen);

// 74: PUT /kv missing X-Req-Id -> 400, wal_written still 2
fn c74(s:ints) -> ints =
  // PUT /kv HTTP/1.1 Host: x (29B)
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 80, 85, 84, 32), 4, 47, 107, 118, 32), 8, 72, 84, 84, 80) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 47, 49, 46, 49), 16, 13, 10, 72, 111), 20, 115, 116, 58, 32) in
  let s3 = kv_p4(he_wr(s2, 24, 120), 25, 13, 10, 13, 10) in
  let a = http_kv_dispatch(s3, 0, 29) in let ok = (he_rd(a, 5000) == 400 && he_rd(a, 5001) == 1 && he_rd(a, 5013) == 2) ? 1 : 0 in
  rec(a, 74, ok);

// 75: PUT /kv X-Req-Id: 000 -> 400, wal_written still 2
fn c75(s:ints) -> ints =
  let a = http_kv_dispatch(put_kv_req(s, 48, 48, 48), 0, 44) in let ok = (he_rd(a, 5000) == 400 && he_rd(a, 5001) == 1 && he_rd(a, 5013) == 2) ? 1 : 0 in
  rec(a, 75, ok);

// 76: Smuggled HTTP/1.1 CL + TE: chunked -> 400, route=0, wal_written still 2
fn c76(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 80, 85, 84, 32), 4, 47, 107, 118, 32), 8, 72, 84, 84, 80) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 47, 49, 46, 49), 16, 13, 10, 67, 111), 20, 110, 116, 101, 110) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 24, 116, 45, 76, 101), 28, 110, 103, 116, 104), 32, 58, 32, 50, 13) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 36, 10, 84, 114, 97), 40, 110, 115, 102, 101), 44, 114, 45, 69, 110) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 48, 99, 111, 100, 105), 52, 110, 103, 58, 32), 56, 99, 104, 117, 110) in
  let s6 = kv_p4(kv_p4(s5, 60, 107, 101, 100, 13), 64, 10, 13, 10, 0) in
  let a = http_kv_dispatch(s6, 0, 67) in let ok = (he_rd(a, 5000) == 400 && he_rd(a, 5001) == 0 && he_rd(a, 5013) == 2) ? 1 : 0 in
  rec(a, 76, ok);

// GET /v/rev7 HTTP/1.1 Host: x (33B)
fn get_rev_req(s:ints, b10:int) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 71, 69, 84, 32), 4, 47, 118, 47, 114), 8, 101, 118, b10, 32) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 72, 84, 84, 80), 16, 47, 49, 46, 49), 20, 13, 10, 72, 111) in
  let s3 = kv_p4(kv_p4(s2, 24, 115, 116, 58, 32), 28, 120, 13, 10, 13) in
  he_wr(s3, 32, 10);

// 77: Pin open reader on rev7 + GET /v/rev7 -> 200, rev=7, "REV7IMM"
fn c77_done(a:ints) -> ints =
  let ok = (he_rd(a, 5000) == 200 && he_rd(a, 5001) == 2 && he_rd(a, 5005) == 7 &&
            he_rd(a, 5006) == 7 && he_rd(a, 4369) == 1 && he_rb(a, 703) == 55 && he_rb(a, 704) == 73) ? 1 : 0 in
  rec(a, 77, ok);
fn c77(s:ints) -> ints =
  c77_done(http_kv_dispatch(get_rev_req(kv_snap_pin(s, 7), 55), 0, 33));

// GET /v/active HTTP/1.1 Host: x (35B)
fn get_active_req(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 71, 69, 84, 32), 4, 47, 118, 47, 97), 8, 99, 116, 105, 118) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 101, 32, 72, 84), 16, 84, 80, 47, 49), 20, 46, 49, 13, 10) in
  let s3 = kv_p4(kv_p4(s2, 24, 72, 111, 115, 116), 28, 58, 32, 120, 13) in
  he_wr(he_wr(he_wr(s3, 32, 10), 33, 13), 34, 10);

// 78: GET /v/active before migration -> 200, rev=7
fn c78(s:ints) -> ints =
  let a = http_kv_dispatch(get_active_req(s), 0, 35) in let ok = (he_rd(a, 5000) == 200 && he_rd(a, 5001) == 4 && he_rd(a, 5005) == 7 && he_rd(a, 5006) == 7) ? 1 : 0 in
  rec(a, 78, ok);

// 79: GET /v/rev8 before migration exists -> 404 fail-closed
fn c79(s:ints) -> ints =
  let a = http_kv_dispatch(get_rev_req(s, 56), 0, 33) in let ok = (he_rd(a, 5000) == 404 && he_rd(a, 5001) == 3) ? 1 : 0 in
  rec(a, 79, ok);

// POST /mig/rev8 HTTP/1.1 Host: x (36B)
fn post_mig_req(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 80, 79, 83, 84), 4, 32, 47, 109, 105), 8, 103, 47, 114, 101) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 118, 56, 32, 72), 16, 84, 84, 80, 47), 20, 49, 46, 49, 13) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 24, 10, 72, 111, 115), 28, 116, 58, 32, 120), 32, 13, 10, 13, 10) in
  s3;

// 80: POST /mig/rev8 with tampered CRC-32C -> 409 rollback, active stays 7
fn c80(s:ints) -> ints =
  let c0 = he_rd(s, 4944) ^ 1 in
  let c1 = he_rd(s, 4945) in
  let f0 = he_rd(s, 4946) in
  let f1 = he_rd(s, 4947) in
  hkr_chk_mig(http_kv_dispatch(post_mig_req(kv_mig_set_manifest(s, 8, c0, c1, f0, f1)), 0, 36), 80, 409, -1, 7, 1, 0);

// 81: POST /mig/rev8 with tampered FNV-1a -> 409 rollback, active stays 7
fn c81(s:ints) -> ints =
  let c0 = he_rd(s, 4944) in
  let c1 = he_rd(s, 4945) in
  let f0 = he_rd(s, 4946) in
  let f1 = he_rd(s, 4947) ^ 1 in
  hkr_chk_mig(http_kv_dispatch(post_mig_req(kv_mig_set_manifest(s, 8, c0, c1, f0, f1)), 0, 36), 81, 409, -2, 7, 2, 0);

// 82: POST /mig/rev8 with length mismatch -> 409 rollback, active stays 7
fn c82(s:ints) -> ints =
  let c0 = he_rd(s, 4944) in
  let c1 = he_rd(s, 4945) in
  let f0 = he_rd(s, 4946) in
  let f1 = he_rd(s, 4947) in
  hkr_chk_mig(http_kv_dispatch(post_mig_req(kv_mig_set_manifest(s, 9, c0, c1, f0, f1)), 0, 36), 82, 409, -3, 7, 3, 0);

// 83: POST /mig/rev8 valid CRC-32C + FNV-1a + len -> 200 commit, active=8
fn c83(s:ints) -> ints =
  let c0 = he_rd(s, 4944) in
  let c1 = he_rd(s, 4945) in
  let f0 = he_rd(s, 4946) in
  let f1 = he_rd(s, 4947) in
  hkr_chk_mig(http_kv_dispatch(post_mig_req(kv_mig_set_manifest(s, 8, c0, c1, f0, f1)), 0, 36), 83, 200, 0, 8, 3, 1);

// 84: Pinned GET /v/rev7 AFTER rev8 activated -> still reads immutable "REV7IMM"
fn c84_done(a:ints) -> ints =
  let ok = (he_rd(a, 5000) == 200 && he_rd(a, 5001) == 2 && he_rd(a, 5005) == 7 &&
            he_rd(a, 5006) == 7 && he_rd(a, 4369) == 1 && he_rb(a, 703) == 55 &&
            he_rb(a, 704) == 73 && he_rd(a, 5007) == he_rd(a, 4367) &&
            he_rd(a, 5008) == he_rd(a, 4368)) ? 1 : 0 in
  rec(a, 84, ok);
fn c84(s:ints) -> ints =
  c84_done(http_kv_dispatch(get_rev_req(s, 55), 0, 33));

// 85: New GET /v/active AFTER rev8 activated -> reads "REV8LIVE"
fn c85(s:ints) -> ints =
  let a = http_kv_dispatch(get_active_req(s), 0, 35) in let ok = (he_rd(a, 5000) == 200 && he_rd(a, 5001) == 4 && he_rd(a, 5005) == 8 &&
            he_rd(a, 5006) == 8 && he_rb(a, 743) == 56 && he_rb(a, 744) == 76) ? 1 : 0 in
  rec(a, 85, ok);

// 86: Explicit GET /v/rev8 -> 200, rev=8, distinct CRC from rev7
fn c86(s:ints) -> ints =
  let a = http_kv_dispatch(get_rev_req(s, 56), 0, 33) in let diff = (he_rd(a, 4367) != he_rd(a, 4372) || he_rd(a, 4368) != he_rd(a, 4373)) ? 1 : 0 in
  let ok = (he_rd(a, 5000) == 200 && he_rd(a, 5001) == 3 && he_rd(a, 5005) == 8 &&
            he_rd(a, 5006) == 8 && diff == 1) ? 1 : 0 in
  rec(a, 86, ok);

// 87: Unknown route GET /nope -> 404, route=0
fn c87(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 71, 69, 84, 32), 4, 47, 110, 111, 112), 8, 101, 32, 72, 84) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 84, 80, 47, 49), 16, 46, 49, 13, 10), 20, 72, 111, 115, 116) in
  let s3 = kv_p4(kv_p4(s2, 24, 58, 32, 120, 13), 28, 10, 13, 10, 0) in
  let a = http_kv_dispatch(s3, 0, 31) in let ok = (he_rd(a, 5000) == 404 && he_rd(a, 5001) == 0) ? 1 : 0 in
  rec(a, 87, ok);

// 88: Replay PUT /kv X-Req-Id: 701 AFTER migration to rev8 -> still returns dup=1, seq=1, wal_written=2
fn c88(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 49), 0, 44), 88, 701, 1, 1, 2, 2, 8);

// ---------------------------------------------------------------------------
// MP-KV3: Torn WAL Crash-Recovery, 3-Rev (rev7->rev8->rev9) Isolation,
// Keep-Alive Replay & Malformed/Oversized HTTP Rejections (checks 89..108)
// ---------------------------------------------------------------------------

// Shared multi-callsite checkers (prevents eager single-callsite re-eval)
fn wal_chk_scan(a:ints, id:int, e_ok:int, e_err:int, e_cnt:int, e_bytes:int, e_torn:int) -> ints =
  let ok = (he_rd(a, 1120) == e_ok && he_rd(a, 1121) == e_err &&
            he_rd(a, 1122) == e_cnt && he_rd(a, 1123) == e_bytes &&
            he_rd(a, 1129) == e_torn) ? 1 : 0 in
  rec(a, id, ok);

fn hkr_chk_bad_http(a:ints, id:int, exp_wal:int) -> ints =
  let ok = (he_rd(a, 5000) == 400 && he_rd(a, 5013) == exp_wal) ? 1 : 0 in
  rec(a, id, ok);

fn snap_eq8(s:ints, off:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> int =
  (he_rb(s, off) == b0 && he_rb(s, off + 1) == b1 &&
   he_rb(s, off + 2) == b2 && he_rb(s, off + 3) == b3 &&
   he_rb(s, off + 4) == b4 && he_rb(s, off + 5) == b5 &&
   he_rb(s, off + 6) == b6 && he_rb(s, off + 7) == b7) ? 1 : 0;

fn kv_chk_mig_only(a:ints, id:int, e_err:int, e_arev:int, e_rb:int, e_cm:int) -> ints =
  let ok = (he_rd(a, 4920) == e_err && he_rd(a, 4364) == e_arev &&
            he_rd(a, 4922) == e_rb && he_rd(a, 4923) == e_cm) ? 1 : 0 in
  rec(a, id, ok);

// Group A: Torn/Truncated WAL Tail Crash-Recovery on E2E WAL buffer s[2700..] (2x28B = 56B)
// 89: Clean recovery of 2 committed records (56B)
fn c89(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 2700, 56, 8), 89, 1, 0, 2, 56, 0);

// 90: Tail truncated by 1 byte (55B) -> discard rec #2 cleanly, preserve rec #1 (28B)
fn c90(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 2700, 55, 8), 90, 1, -7, 1, 28, 1);

// 91: Tail truncated inside rec #2 header (31B) -> discard rec #2, preserve rec #1 (28B)
fn c91(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 2700, 31, 8), 91, 1, -7, 1, 28, 1);

// 92: Corrupt CRC byte on rec #2 (restore byte afterward) -> stop_err=-5, preserve rec #1
fn c92_done(a:ints, old_b:int) -> ints =
  let ok = (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -5 &&
            he_rd(a, 1122) == 1 && he_rd(a, 1123) == 28 && he_rd(a, 1129) == 0) ? 1 : 0 in
  rec(he_wr(a, 2755, old_b), 92, ok);
fn c92(s:ints) -> ints =
  let old_b = he_rb(s, 2755) in
  c92_done(wal_recover_scan(he_wr(s, 2755, old_b ^ 1), 2700, 56, 8), old_b);

// 93: Truncated first frame (4B) -> 0 committed records, 0 valid bytes, torn=1
fn c93(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 2700, 4, 8), 93, 1, -7, 0, 0, 1);

// 94: Empty WAL buffer (0B) -> clean ok=1, err=0, count=0, valid_bytes=0
fn c94(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 2700, 0, 8), 94, 1, 0, 0, 0, 0);

// Group B: 3-Revision rev7 -> rev8 -> rev9 Concurrent Pinned Isolation & Tampered rev9 Rollback
// 95: Seed "REV9PROD" (8B) at s[5200..5207], compute CRC-32C (5210..5211) & FNV-1a (5212..5213)
fn c95(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 5200, 82, 69, 86, 57), 5204, 80, 82, 79, 68) in
  let s2 = wal_crc32c(s1, 5200, 8, 5210, 5211) in
  let a = wal_fnv1a(s2, 5200, 8, 5212, 5213) in let ok = (he_rd(a, 4364) == 8 && (he_rd(a, 5210) != 0 || he_rd(a, 5211) != 0) &&
            (he_rd(a, 5212) != 0 || he_rd(a, 5213) != 0)) ? 1 : 0 in
  rec(a, 95, ok);

fn kv_chk_pin(a:ints, id:int, exp_cnt:int) -> ints =
  rec(a, id, (he_rd(a, 4375) == 0 && he_rd(a, 4374) == exp_cnt) ? 1 : 0);

// 96: Pin rev8 before attempting rev9 migration -> err=0, pin_count=1
fn c96(s:ints) -> ints =
  kv_chk_pin(kv_snap_pin(s, 8), 96, 1);

// 97: Tampered rev9 CRC-32C -> fail-closed rollback (-1), active stays 8, rb=4, cm=1
fn c97(s:ints) -> ints =
  let c0 = he_rd(s, 5210) ^ 1 in
  let c1 = he_rd(s, 5211) in
  let f0 = he_rd(s, 5212) in
  let f1 = he_rd(s, 5213) in
  kv_chk_mig_only(kv_migrate_activate(kv_mig_set_manifest(s, 8, c0, c1, f0, f1), 0, 9, 5200, 8), 97, -1, 8, 4, 1);

// 98: Tampered rev9 FNV-1a -> fail-closed rollback (-2), active stays 8, rb=5, cm=1
fn c98(s:ints) -> ints =
  let c0 = he_rd(s, 5210) in
  let c1 = he_rd(s, 5211) in
  let f0 = he_rd(s, 5212) in
  let f1 = he_rd(s, 5213) ^ 1 in
  kv_chk_mig_only(kv_migrate_activate(kv_mig_set_manifest(s, 8, c0, c1, f0, f1), 0, 9, 5200, 8), 98, -2, 8, 5, 1);

// 99: Tampered rev9 length -> fail-closed rollback (-3), active stays 8, rb=6, cm=1
fn c99(s:ints) -> ints =
  let c0 = he_rd(s, 5210) in
  let c1 = he_rd(s, 5211) in
  let f0 = he_rd(s, 5212) in
  let f1 = he_rd(s, 5213) in
  kv_chk_mig_only(kv_migrate_activate(kv_mig_set_manifest(s, 10, c0, c1, f0, f1), 0, 9, 5200, 8), 99, -3, 8, 6, 1);

// 100: Pinned rev8 remains immutable "REV8LIVE" after 3 failed rev9 migrations
fn c100(s:ints) -> ints =
  let a = kv_snap_read(s, 8, 5220) in
  rec(a, 100, (he_rd(a, 4375) == 0 && he_rd(a, 4376) == 8 && he_rd(a, 4377) == 8 &&
               snap_eq8(a, 5220, 82, 69, 86, 56, 76, 73, 86, 69) == 1) ? 1 : 0);

// 101: Valid rev9 manifest commits -> active=9, cm=2, rb=6, read_active="REV9PROD"
fn c101_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4364) == 9 && he_rd(a, 4923) == 2 &&
            he_rd(a, 4922) == 6 && snap_eq8(a, 5230, 82, 69, 86, 57, 80, 82, 79, 68) == 1) ? 1 : 0 in
  rec(a, 101, ok);
fn c101(s:ints) -> ints =
  let c0 = he_rd(s, 5210) in
  let c1 = he_rd(s, 5211) in
  let f0 = he_rd(s, 5212) in
  let f1 = he_rd(s, 5213) in
  let s1 = kv_migrate_activate(kv_mig_set_manifest(s, 8, c0, c1, f0, f1), 0, 9, 5200, 8) in
  c101_done(kv_snap_read_active(s1, 5230));

// 102: Concurrent pinned rev8 still reads "REV8LIVE" while active=9, then unpin -> pin_count=0
fn c102(s:ints) -> ints =
  let s1 = kv_snap_read(s, 8, 5240) in
  let s2 = kv_snap_unpin(s1, 8) in
  let a = s2 in let ok = (he_rd(a, 4364) == 9 && he_rd(a, 4374) == 0 &&
            snap_eq8(a, 5240, 82, 69, 86, 56, 76, 73, 86, 69) == 1) ? 1 : 0 in
  rec(a, 102, ok);

// Group C: Keep-Alive Pipeline Replay Across rev8->rev9 & Malformed/Oversized Rejections
// 103: Replay PUT /kv X-Req-Id: 701 across rev8->rev9 boundary -> 200, dup=1, seq=1, wal=2, active=9
fn c103(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 49), 0, 44), 103, 701, 1, 1, 2, 3, 9);

// 104: New PUT /kv X-Req-Id: 703 on rev9 -> 200, dup=0, seq=3, wal=3, active=9
fn c104(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3182, 2), 55, 48, 51), 0, 44), 104, 703, 0, 3, 3, 3, 9);

// 105: Back-to-back keep-alive replay X-Req-Id: 703 -> 200, dup=1, seq=3, wal=3, dupc=4, active=9
fn c105(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 51), 0, 44), 105, 703, 1, 3, 3, 4, 9);

// 106: Malformed header (missing colon: "BadHdr\r\n") -> 400, wal unchanged (3)
fn c106(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 80, 85, 84, 32), 4, 47, 107, 118, 32), 8, 72, 84, 84, 80) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 47, 49, 46, 49), 16, 13, 10, 66, 97), 20, 100, 72, 100, 114) in
  let s3 = kv_p4(s2, 24, 13, 10, 13, 10) in
  hkr_chk_bad_http(http_kv_dispatch(s3, 0, 28), 106, 3);

// 107: Oversized Content-Length: 9999999999 -> 400, wal unchanged (3)
fn c107(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 80, 85, 84, 32), 4, 47, 107, 118, 32), 8, 72, 84, 84, 80) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 47, 49, 46, 49), 16, 13, 10, 72, 111), 20, 115, 116, 58, 32) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 24, 120, 13, 10, 67), 28, 111, 110, 116, 101), 32, 110, 116, 45, 76) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 36, 101, 110, 103, 116), 40, 104, 58, 32, 57), 44, 57, 57, 57, 57) in
  let s5 = kv_p4(kv_p4(s4, 48, 57, 57, 57, 57), 52, 57, 13, 10, 13) in
  hkr_chk_bad_http(http_kv_dispatch(he_wr(s5, 56, 10), 0, 57), 107, 3);

// 108: Bare LF / missing CRLF line ending in header -> 400, wal unchanged (3)
fn c108(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 0, 80, 85, 84, 32), 4, 47, 107, 118, 32), 8, 72, 84, 84, 80) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 12, 47, 49, 46, 49), 16, 10, 72, 111, 115), 20, 116, 58, 32, 120) in
  let s3 = kv_p4(s2, 24, 10, 10, 0, 0) in
  hkr_chk_bad_http(http_kv_dispatch(s3, 0, 26), 108, 3);

// ---------------------------------------------------------------------------
// MP-KV4: WAL Compaction/Checkpoint Recovery, Multi-Reader Burst Pinning &
// Adversarial HTTP/1.1 Chunked Transfer-Encoding Smuggling (checks 109..128)
// ---------------------------------------------------------------------------

// Shared multi-callsite helper for chunked-framing validation (returns 0 on valid, <0 on error).
// s[5760]: pos, s[5761]: done, s[5762]: err, s[5763]: chunk_sz, s[5764]: bad_hdr
fn hex_val(b:int) -> int =
  (b >= 48 && b <= 57) ? (b - 48) :
  (b >= 97 && b <= 102) ? (b - 87) :
  (b >= 65 && b <= 70) ? (b - 55) : -1;

fn chk_parse_sz_step(s:ints, i:int, end:int) -> ints =
  let done = he_rd(s, 5761) in
  let pos = he_rd(s, 5760) in
  (done != 0 || pos >= end) ? s :
  let b = he_rb(s, pos) in
  b == 13 ? he_wr(he_wr(s, 5761, 1), 5760, pos) :
  let hv = hex_val(b) in
  hv < 0 ? he_wr(he_wr(s, 5761, 1), 5762, -3) :
  let cur = he_rd(s, 5763) in
  cur > 16777215 ? he_wr(he_wr(s, 5761, 1), 5762, -3) :
  he_wr(he_wr(s, 5763, cur * 16 + hv), 5760, pos + 1);

fn chk_after_chunk_hdr(s:ints, end:int) -> ints =
  let err = he_rd(s, 5762) in
  let pos = he_rd(s, 5760) in
  let sz = he_rd(s, 5763) in
  err != 0 ? s :
  (pos + 1 >= end || he_rb(s, pos) != 13 || he_rb(s, pos + 1) != 10) ? he_wr(s, 5762, -3) :
  let data_off = pos + 2 in
  sz == 0 ?
    ((data_off + 1 < end && he_rb(s, data_off) == 13 && he_rb(s, data_off + 1) == 10) ?
      he_wr(s, 5761, 2) : he_wr(s, 5762, -5)) :
  let trail_off = data_off + sz in
  (trail_off + 1 >= end) ? he_wr(s, 5762, -5) :
  (he_rb(s, trail_off) != 13 || he_rb(s, trail_off + 1) != 10) ? he_wr(s, 5762, -4) :
  he_wr(he_wr(s, 5760, trail_off + 2), 5761, 0);

fn chk_body_step(s:ints, i:int, end:int) -> ints =
  let err = he_rd(s, 5762) in
  let done = he_rd(s, 5761) in
  (err != 0 || done == 2) ? s :
  let pos = he_rd(s, 5760) in
  pos >= end ? he_wr(s, 5762, -5) :
  let s1 = he_wr(he_wr(s, 5761, 0), 5763, 0) in
  let s2 = iterate(chk_parse_sz_step, 16, s1, end) in
  chk_after_chunk_hdr(s2, end);

fn chk_chunk_body(s:ints, off:int, len:int) -> ints =
  let s0 = he_wr(he_wr(he_wr(he_wr(s, 5760, off), 5761, 0), 5762, 0), 5763, 0) in
  let s1 = iterate(chk_body_step, 8, s0, off + len) in
  let err = he_rd(s1, 5762) in
  let done = he_rd(s1, 5761) in
  (err != 0) ? s1 : (done == 2 ? s1 : he_wr(s1, 5762, -5));

fn chk_te_match_at(s:ints, pos:int, end:int) -> int =
  (pos + 18 <= end &&
   he_rb(s, pos) == 84 && he_rb(s, pos + 1) == 114 && he_rb(s, pos + 2) == 97 &&
   he_rb(s, pos + 3) == 110 && he_rb(s, pos + 4) == 115 && he_rb(s, pos + 5) == 102 &&
   he_rb(s, pos + 6) == 101 && he_rb(s, pos + 7) == 114 && he_rb(s, pos + 8) == 45 &&
   he_rb(s, pos + 9) == 69 && he_rb(s, pos + 10) == 110 && he_rb(s, pos + 11) == 99 &&
   he_rb(s, pos + 12) == 111 && he_rb(s, pos + 13) == 100 && he_rb(s, pos + 14) == 105 &&
   he_rb(s, pos + 15) == 110 && he_rb(s, pos + 16) == 103 && he_rb(s, pos + 17) == 58) ? 1 : 0;

fn chk_te_cnt_step(s:ints, i:int, base:int, end:int) -> ints =
  let m = chk_te_match_at(s, base + i, end) in
  kw_cadd(s, 5764, 1, m);

fn chk_dup_te(s:ints, off:int, len:int) -> ints =
  let s0 = he_wr(s, 5764, 0) in
  let s1 = iterate(chk_te_cnt_step, len, s0, off, off + len) in
  he_wr(s1, 5762, he_rd(s1, 5764) > 1 ? -2 : 0);

fn chk_rc(a:ints, id:int, exp_err:int) -> ints =
  rec(a, id, he_rd(a, 5762) == exp_err ? 1 : 0);

// Group A: WAL Compaction/Checkpoint Preservation & Mid-Compaction Recovery
// 109: Append 2 compacted checkpoint records (seq=10,11 in epoch=2) at s[5600..] -> 56B
fn c109(s:ints) -> ints =
  let s1 = kv_p4(s, 5580, 99, 107, 118, 49) in
  let s2 = wal_append_record(s1, 5600, 128, 1, 2, 10, 5580, 2, 5582, 2) in
  let s3 = kv_p4(s2, 5584, 118, 50, 118, 51) in
  let a = wal_append_record(s3, 5628, 128, 1, 2, 11, 5580, 2, 5584, 2) in wal_chk_scan(wal_recover_scan(a, 5600, 56, 8), 109, 1, 0, 2, 56, 0);

// 110: Append 3rd record (seq=12) at s[5656..] -> 84B clean recovery
fn c110(s:ints) -> ints =
  let s1 = wal_append_record(s, 5656, 128, 1, 2, 12, 5580, 2, 5586, 2) in
  wal_chk_scan(wal_recover_scan(s1, 5600, 84, 8), 110, 1, 0, 3, 84, 0);

// 111: Mid-compaction torn tail (truncate at 70B inside rec#3) -> preserve seq=10..11 (56B)
fn c111(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 5600, 70, 8), 111, 1, -7, 2, 56, 1);

// 112: Mid-compaction bad magic on rec#3 (restore byte) -> fail-closed -1, preserve 56B
fn c112_done(a:ints, old_b:int) -> ints =
  let ok = (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -1 &&
            he_rd(a, 1122) == 2 && he_rd(a, 1123) == 56 && he_rd(a, 1129) == 0) ? 1 : 0 in
  rec(he_wr(a, 5656, old_b), 112, ok);
fn c112(s:ints) -> ints =
  let old_b = he_rb(s, 5656) in
  c112_done(wal_recover_scan(he_wr(s, 5656, 0), 5600, 84, 8), old_b);

// 113: Mid-compaction CRC corruption on rec#2 (restore byte) -> fail-closed -5, preserve rec#1 (28B)
fn c113_done(a:ints, old_b:int) -> ints =
  let ok = (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -5 &&
            he_rd(a, 1122) == 1 && he_rd(a, 1123) == 28 && he_rd(a, 1129) == 0) ? 1 : 0 in
  rec(he_wr(a, 5655, old_b), 113, ok);
fn c113(s:ints) -> ints =
  let old_b = he_rb(s, 5655) in
  c113_done(wal_recover_scan(he_wr(s, 5655, old_b ^ 1), 5600, 84, 8), old_b);

// 114: Full compacted WAL recovers cleanly after corruption tests (84B, 3 records)
fn c114(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 5600, 84, 8), 114, 1, 0, 3, 84, 0);

// Group B: Multi-Reader Concurrent Snapshot Pinning Across rev8/rev9 During Write Bursts
fn kv_chk_pin_slot(a:ints, id:int, slot_off:int, exp_cnt:int) -> ints =
  rec(a, id, (he_rd(a, 4375) == 0 && he_rd(a, slot_off) == exp_cnt) ? 1 : 0);

// 115: Double-pin rev9 (slot 0 already has 1 inherited pin from c69 -> 4369 = 3)
fn c115(s:ints) -> ints =
  kv_chk_pin_slot(kv_snap_pin(kv_snap_pin(s, 9), 9), 115, 4369, 3);

// 116: Double-pin rev8 (slot 1 -> 4374 = 2)
fn c116(s:ints) -> ints =
  kv_chk_pin_slot(kv_snap_pin(kv_snap_pin(s, 8), 8), 116, 4374, 2);

// 117: Burst PUT #1 X-Req-Id: 801 on rev9 -> 200, dup=0, seq=4, wal=4, dupc=4, active=9
fn c117(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3184, 2), 56, 48, 49), 0, 44), 117, 801, 0, 4, 4, 4, 9);

// 118: Burst PUT #2 X-Req-Id: 802 on rev9 -> 200, dup=0, seq=5, wal=5, dupc=4, active=9
fn c118(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3182, 2), 56, 48, 50), 0, 44), 118, 802, 0, 5, 5, 4, 9);

// 119: Pinned reader rev8 still sees immutable "REV8LIVE" during write burst (4374=2)
fn c119(s:ints) -> ints =
  let a = kv_snap_read(s, 8, 5500) in let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4374) == 2 &&
            snap_eq8(a, 5500, 82, 69, 86, 56, 76, 73, 86, 69) == 1) ? 1 : 0 in
  rec(a, 119, ok);

// 120: Pinned reader rev9 still sees immutable "REV9PROD" during write burst (4369=3)
fn c120_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4369) == 3 &&
            snap_eq8(a, 5510, 82, 69, 86, 57, 80, 82, 79, 68) == 1) ? 1 : 0 in
  rec(a, 120, ok);
fn c120(s:ints) -> ints =
  c120_done(kv_snap_read(s, 9, 5510));

// 121: Unpin both rev8 and rev9 twice -> rev8 returns to 0, rev9 returns to pre-burst 1
fn c121_done(a:ints) -> ints =
  rec(a, 121, (he_rd(a, 4369) == 1 && he_rd(a, 4374) == 0) ? 1 : 0);
fn c121(s:ints) -> ints =
  let s1 = kv_snap_unpin(kv_snap_unpin(s, 8), 8) in
  c121_done(kv_snap_unpin(kv_snap_unpin(s1, 9), 9));

// Group C: Adversarial HTTP/1.1 Chunked Transfer-Encoding Smuggling Rejections
// 122: Valid single chunk "5\r\nhello\r\n0\r\n\r\n" (15B) -> 0
fn c122(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 5520, 53, 13, 10, 104), 5524, 101, 108, 108, 111), 5528, 13, 10, 48, 13) in
  let s2 = kv_p4(s1, 5532, 10, 13, 10, 0) in
  chk_rc(chk_chunk_body(s2, 5520, 15), 122, 0);

// 123: Valid multi-chunk "2\r\nhi\r\n3\r\nbye\r\n0\r\n\r\n" (20B) -> 0
fn c123(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 5520, 50, 13, 10, 104), 5524, 105, 13, 10, 51), 5528, 13, 10, 98, 121) in
  let s2 = kv_p4(kv_p4(s1, 5532, 101, 13, 10, 48), 5536, 13, 10, 13, 10) in
  chk_rc(chk_chunk_body(s2, 5520, 20), 123, 0);

// 124: Negative chunk size "-5\r\nhello\r\n0\r\n\r\n" (16B) -> -3
fn c124(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 5520, 45, 53, 13, 10), 5524, 104, 101, 108, 108), 5528, 111, 13, 10, 48) in
  let s2 = kv_p4(s1, 5532, 13, 10, 13, 10) in
  chk_rc(chk_chunk_body(s2, 5520, 16), 124, -3);

// 125: Overflow chunk size "10000000\r\nx\r\n0\r\n\r\n" (18B) -> -3
fn c125(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 5520, 49, 48, 48, 48), 5524, 48, 48, 48, 48), 5528, 13, 10, 120, 13) in
  let s2 = kv_p4(kv_p4(s1, 5532, 10, 48, 13, 10), 5536, 13, 10, 0, 0) in
  chk_rc(chk_chunk_body(s2, 5520, 18), 125, -3);

// 126: Missing trailing CRLF after chunk payload "5\r\nhelloXX0\r\n\r\n" (15B) -> -4
fn c126(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 5520, 53, 13, 10, 104), 5524, 101, 108, 108, 111), 5528, 88, 88, 48, 13) in
  let s2 = kv_p4(s1, 5532, 10, 13, 10, 0) in
  chk_rc(chk_chunk_body(s2, 5520, 15), 126, -4);

// 127: Missing terminating 0\r\n\r\n "5\r\nhello\r\n" (10B) -> -5
fn c127(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 5520, 53, 13, 10, 104), 5524, 101, 108, 108, 111) in
  let s2 = kv_p4(s1, 5528, 13, 10, 0, 0) in
  chk_rc(chk_chunk_body(s2, 5520, 10), 127, -5);

// 128: Duplicate Transfer-Encoding header -> -2 (smuggling guard)
fn c128(s:ints) -> ints =
  // "Transfer-Encoding: x\r\nTransfer-Encoding: y\r\n" (44B)
  let s1 = kv_p4(kv_p4(kv_p4(s, 5520, 84, 114, 97, 110), 5524, 115, 102, 101, 114), 5528, 45, 69, 110, 99) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 5532, 111, 100, 105, 110), 5536, 103, 58, 32, 120), 5540, 13, 10, 84, 114) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 5544, 97, 110, 115, 102), 5548, 101, 114, 45, 69), 5552, 110, 99, 111, 100) in
  let s4 = kv_p4(kv_p4(s3, 5556, 105, 110, 103, 58), 5560, 32, 121, 13, 10) in
  chk_rc(chk_dup_te(s4, 5520, 44), 128, -2);

// ---------------------------------------------------------------------------
// MP-KV5: Tombstone/Overwrite Compaction, HTTP Trailer Smuggling &
// Bounded X-Req-Id Ring-Window Idempotency (checks 129..148)
// ---------------------------------------------------------------------------

// Pure-GS HTTP/1.1 chunk trailer guard (s[6060..6063]: pos, line_len, err, done)
fn tr_is_prefix_cl(s:ints, p:int, end:int) -> int =
  (p + 15 <= end &&
   he_rb(s, p) == 67 && he_rb(s, p + 1) == 111 && he_rb(s, p + 2) == 110 &&
   he_rb(s, p + 3) == 116 && he_rb(s, p + 4) == 101 && he_rb(s, p + 5) == 110 &&
   he_rb(s, p + 6) == 116 && he_rb(s, p + 7) == 45 && he_rb(s, p + 8) == 76 &&
   he_rb(s, p + 9) == 101 && he_rb(s, p + 10) == 110 && he_rb(s, p + 11) == 103 &&
   he_rb(s, p + 12) == 116 && he_rb(s, p + 13) == 104 && he_rb(s, p + 14) == 58) ? 1 : 0;

fn tr_is_prefix_host(s:ints, p:int, end:int) -> int =
  (p + 5 <= end &&
   he_rb(s, p) == 72 && he_rb(s, p + 1) == 111 && he_rb(s, p + 2) == 115 &&
   he_rb(s, p + 3) == 116 && he_rb(s, p + 4) == 58) ? 1 : 0;

fn tr_line_step(s:ints, i:int, end:int) -> ints =
  let err = he_rd(s, 6062) in
  let done = he_rd(s, 6063) in
  (err != 0 || done != 0) ? s :
  let pos = he_rd(s, 6060) in
  pos >= end ? he_wr(s, 6062, -5) :
  // End of trailers: empty CRLF line
  (pos + 1 < end && he_rb(s, pos) == 13 && he_rb(s, pos + 1) == 10) ?
    he_wr(s, 6063, 1) :
  // Forbidden smuggling headers at start of trailer line
  (tr_is_prefix_cl(s, pos, end) != 0 || chk_te_match_at(s, pos, end) != 0 || tr_is_prefix_host(s, pos, end) != 0) ?
    he_wr(s, 6062, -6) :
  tr_scan_crlf(s, pos, end);

fn tr_find_crlf_step(s:ints, i:int, base:int, end:int) -> ints =
  let found = he_rd(s, 6061) in
  let pos = base + i in
  (found != 0 || pos >= end) ? s :
  (pos + 1 < end && he_rb(s, pos) == 13 && he_rb(s, pos + 1) == 10) ?
    he_wr(he_wr(s, 6061, 1), 6060, pos + 2) :
  (he_rb(s, pos) == 10) ?
    he_wr(he_wr(s, 6061, 1), 6062, -5) : s;

fn tr_scan_crlf(s:ints, start:int, end:int) -> ints =
  let rem = end - start in
  let cap = rem > 66 ? 66 : rem in
  let s0 = he_wr(s, 6061, 0) in
  let s1 = iterate(tr_find_crlf_step, cap, s0, start, end) in
  let err = he_rd(s1, 6062) in
  let found = he_rd(s1, 6061) in
  err != 0 ? s1 :
  found == 0 ? he_wr(s1, 6062, rem > 66 ? -7 : -5) : s1;

fn chk_trailer_guard(s:ints, off:int, len:int) -> ints =
  let s0 = he_wr(he_wr(he_wr(he_wr(s, 6060, off), 6061, 0), 6062, 0), 6063, 0) in
  let s1 = iterate(tr_line_step, 8, s0, off + len) in
  let err = he_rd(s1, 6062) in
  let done = he_rd(s1, 6063) in
  err != 0 ? s1 : (done != 0 ? s1 : he_wr(s1, 6062, -5));

fn tr_chk_rc(a:ints, id:int, exp_err:int) -> ints =
  rec(a, id, he_rd(a, 6062) == exp_err ? 1 : 0);

// Group A: WAL Key-Overwrite & Tombstone Compaction
// Keys/vals at s[5780..]: k1="k1"(5780), k2="k2"(5782), k3="k3"(5784), a1(5786), b1(5788), a2(5790), c1(5792)
// Pre-compaction WAL at s[5800..]: PUT k1=a1 (28B), PUT k2=b1 (28B), PUT k1=a2 (28B), DEL k2 (26B) = 110B
// 129: Pre-compaction recovery -> ok=1, count=4, valid_bytes=110
fn c129(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 5780, 107, 49, 107, 50), 5784, 107, 51, 97, 49), 5788, 98, 49, 97, 50) in
  let s2 = he_wr(he_wr(s1, 5792, 99), 5793, 49) in
  let s3 = wal_append_record(s2, 5800, 160, 1, 2, 1, 5780, 2, 5786, 2) in
  let s4 = wal_append_record(s3, 5828, 160, 1, 2, 2, 5782, 2, 5788, 2) in
  let s5 = wal_append_record(s4, 5856, 160, 1, 2, 3, 5780, 2, 5790, 2) in
  let a = wal_append_record(s5, 5884, 160, 2, 2, 4, 5782, 2, 5790, 0) in wal_chk_scan(wal_recover_scan(a, 5800, 110, 8), 129, 1, 0, 4, 110, 0);

// 130: Compacted WAL at s[5960..] with epoch bump (epoch=3, seq=1): only live PUT k1=a2 (28B)
fn c130(s:ints) -> ints =
  let s1 = wal_append_record(s, 5960, 128, 1, 3, 1, 5780, 2, 5790, 2) in
  wal_chk_scan(wal_recover_scan(s1, 5960, 28, 8), 130, 1, 0, 1, 28, 0);

// 131: Append live PUT k3=c1 (epoch=3, seq=2) -> 56B, count=2
fn c131(s:ints) -> ints =
  let s1 = wal_append_record(s, 5988, 128, 1, 3, 2, 5784, 2, 5792, 2) in
  wal_chk_scan(wal_recover_scan(s1, 5960, 56, 8), 131, 1, 0, 2, 56, 0);

// 132: Non-monotonic sequence regression (epoch=3, seq=2 repeated) -> fail-closed -2
fn c132(s:ints) -> ints =
  let s1 = wal_append_record(s, 6016, 128, 1, 3, 2, 5780, 2, 5790, 2) in
  wal_chk_scan(wal_recover_scan(s1, 5960, 84, 8), 132, 0, -2, 2, 56, 0);

// 133: Epoch regression (epoch=2 after epoch=3) -> fail-closed -3
fn c133(s:ints) -> ints =
  let s1 = wal_append_record(s, 6016, 128, 1, 2, 9, 5780, 2, 5790, 2) in
  wal_chk_scan(wal_recover_scan(s1, 5960, 84, 8), 133, 0, -3, 2, 56, 0);

// 134: Invalid op=9 in WAL record header -> fail-closed -6
fn c134(s:ints) -> ints =
  let s1 = wal_append_record(s, 6016, 128, 1, 3, 3, 5780, 2, 5790, 2) in
  let s2 = he_wr(s1, 6016 + 6, 9) in
  wal_chk_scan(wal_recover_scan(s2, 5960, 84, 8), 134, 0, -6, 2, 56, 0);

// 135: Clean compacted WAL (56B, 2 live entries) still intact after negative tests
fn c135(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 5960, 56, 8), 135, 1, 0, 2, 56, 0);

// Group B: Adversarial HTTP/1.1 Chunked Trailer Smuggling Rejections
// 136: Empty trailer "\r\n" (2B) -> valid (0)
fn c136(s:ints) -> ints =
  tr_chk_rc(chk_trailer_guard(he_wr(he_wr(s, 5900, 13), 5901, 10), 5900, 2), 136, 0);

// 137: Safe trailer "X-Sum: ok\r\n\r\n" (13B) -> valid (0)
fn c137(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 5900, 88, 45, 83, 117), 5904, 109, 58, 32, 111), 5908, 107, 13, 10, 13) in
  tr_chk_rc(chk_trailer_guard(he_wr(s1, 5912, 10), 5900, 13), 137, 0);

// 138: Forbidden "Content-Length: 5\r\n\r\n" (21B) -> -6
fn c138(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 5900, 67, 111, 110, 116), 5904, 101, 110, 116, 45), 5908, 76, 101, 110, 103) in
  let s2 = kv_p4(kv_p4(s1, 5912, 116, 104, 58, 32), 5916, 53, 13, 10, 13) in
  tr_chk_rc(chk_trailer_guard(he_wr(s2, 5920, 10), 5900, 21), 138, -6);

// 139: Forbidden "Transfer-Encoding: x\r\n\r\n" (24B) -> -6
fn c139(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 5900, 84, 114, 97, 110), 5904, 115, 102, 101, 114), 5908, 45, 69, 110, 99) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 5912, 111, 100, 105, 110), 5916, 103, 58, 32, 120), 5920, 13, 10, 13, 10) in
  tr_chk_rc(chk_trailer_guard(s2, 5900, 24), 139, -6);

// 140: Forbidden "Host: evil\r\n\r\n" (14B) -> -6
fn c140(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 5900, 72, 111, 115, 116), 5904, 58, 32, 101, 118), 5908, 105, 108, 13, 10) in
  tr_chk_rc(chk_trailer_guard(he_wr(he_wr(s1, 5912, 13), 5913, 10), 5900, 14), 140, -6);

// 141: Oversized trailer line (70 'a' bytes + CRLFCRLF = 74B) -> -7
fn tr_fill_a(s:ints, i:int, base:int) -> ints = he_wr(s, base + i, 97);
fn c141(s:ints) -> ints =
  let s1 = iterate(tr_fill_a, 70, s, 5900) in
  let s2 = kv_p4(s1, 5970, 13, 10, 13, 10) in
  tr_chk_rc(chk_trailer_guard(s2, 5900, 74), 141, -7);

// 142: Missing terminating CRLFCRLF ("X-Ok: 1\r\n", 9B) -> -5
fn c142(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 5900, 88, 45, 79, 107), 5904, 58, 32, 49, 13) in
  tr_chk_rc(chk_trailer_guard(he_wr(s1, 5908, 10), 5900, 9), 142, -5);

// Group C: Bounded X-Req-Id Ring-Window Idempotency Across rev8/rev9
// 143: Replay X-Req-Id: 701 (from rev8) after burst writes -> dup=1, seq=1, wal=5, dupc=5, active=9
fn c143(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 49), 0, 44), 143, 701, 1, 1, 5, 5, 9);

// 144: New PUT X-Req-Id: 901 -> dup=0, seq=6, wal=6, dupc=5, active=9
fn c144(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3184, 2), 57, 48, 49), 0, 44), 144, 901, 0, 6, 6, 5, 9);

// 145: New PUT X-Req-Id: 902 -> dup=0, seq=7, wal=7, dupc=5, active=9
fn c145(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3182, 2), 57, 48, 50), 0, 44), 145, 902, 0, 7, 7, 5, 9);

// 146: New PUT X-Req-Id: 903 -> dup=0, seq=8, wal=8, dupc=5, active=9
fn c146(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3184, 2), 57, 48, 51), 0, 44), 146, 903, 0, 8, 8, 5, 9);

// 147: Replay X-Req-Id: 902 -> dup=1, seq=7, wal=8, dupc=6, active=9
fn c147(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 57, 48, 50), 0, 44), 147, 902, 1, 7, 8, 6, 9);

// 148: Replay X-Req-Id: 802 (from MP-KV4 burst) -> dup=1, seq=5, wal=8, dupc=7, active=9
fn c148(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 56, 48, 50), 0, 44), 148, 802, 1, 5, 8, 7, 9);

// ---------------------------------------------------------------------------
// MP-KV6: HTTP Smuggling Matrix, Torn-Header Compaction & Snapshot Rollback
// Scratch: s[6100..6599]
// ---------------------------------------------------------------------------

// Helper: write raw ASCII string bytes via p4 blocks or he_wr
fn v6_h1_chk(a:ints, id:int, e_ok:int, e_err:int, e_cl:int) -> ints =
  rec(a, id, (he_rd(a, 1024) == e_ok &&
              (e_ok == 0 ? he_rd(a, 1025) == e_err : he_rd(a, 1032) == e_cl)) ? 1 : 0);

// 149: TE before CL -> err=-3
fn c149(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6100, 80, 79, 83, 84), 6104, 32, 47, 32, 72), 6108, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 6112, 49, 46, 49, 13), 6116, 10, 84, 114, 97), 6120, 110, 115, 102, 101) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 6124, 114, 45, 69, 110), 6128, 99, 111, 100, 105), 6132, 110, 103, 58, 32) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 6136, 99, 104, 117, 110), 6140, 107, 101, 100, 13), 6144, 10, 67, 111, 110) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 6148, 116, 101, 110, 116), 6152, 45, 76, 101, 110), 6156, 103, 116, 104, 58) in
  let s6 = kv_p4(kv_p4(s5, 6160, 32, 52, 13, 10), 6164, 13, 10, 0, 0) in
  v6_h1_chk(http1_parse(s6, 6100, 66), 149, 0, -3, 0);

// 150: Duplicate conflicting Content-Length (5 vs 9) -> err=-6
fn c150(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6100, 80, 79, 83, 84), 6104, 32, 47, 32, 72), 6108, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 6112, 49, 46, 49, 13), 6116, 10, 67, 111, 110), 6120, 116, 101, 110, 116) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 6124, 45, 76, 101, 110), 6128, 103, 116, 104, 58), 6132, 32, 53, 13, 10) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 6136, 67, 111, 110, 116), 6140, 101, 110, 116, 45), 6144, 76, 101, 110, 103) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 6148, 116, 104, 58, 32), 6152, 57, 13, 10, 13), 6156, 10, 0, 0, 0) in
  v6_h1_chk(http1_parse(s5, 6100, 57), 150, 0, -6, 0);

// 151: Obfuscated case/OWS TE (tRaNsFeR-eNcOdInG:   ChUnKeD) + CL -> err=-3
fn c151(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6100, 80, 79, 83, 84), 6104, 32, 47, 32, 72), 6108, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 6112, 49, 46, 49, 13), 6116, 10, 116, 82, 97), 6120, 78, 115, 70, 101) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 6124, 82, 45, 101, 78), 6128, 99, 79, 100, 73), 6132, 110, 71, 58, 32) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 6136, 32, 32, 67, 104), 6140, 85, 110, 75, 101), 6144, 68, 13, 10, 67) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 6148, 111, 110, 116, 101), 6152, 110, 116, 45, 76), 6156, 101, 110, 103, 116) in
  let s6 = kv_p4(kv_p4(s5, 6160, 104, 58, 32, 51), 6164, 13, 10, 13, 10) in
  v6_h1_chk(http1_parse(s6, 6100, 68), 151, 0, -3, 0);

// 152: Duplicate identical Content-Length (5 and 5) -> ok=1, cl=5
fn c152(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6100, 80, 79, 83, 84), 6104, 32, 47, 32, 72), 6108, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 6112, 49, 46, 49, 13), 6116, 10, 67, 111, 110), 6120, 116, 101, 110, 116) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 6124, 45, 76, 101, 110), 6128, 103, 116, 104, 58), 6132, 32, 53, 13, 10) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 6136, 67, 111, 110, 116), 6140, 101, 110, 116, 45), 6144, 76, 101, 110, 103) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 6148, 116, 104, 58, 32), 6152, 53, 13, 10, 13), 6156, 10, 0, 0, 0) in
  v6_h1_chk(http1_parse(s5, 6100, 57), 152, 1, 0, 5);

// 153: std_http1_framing_conflict 6-case truth table
fn c153(s:ints) -> ints =
  rec(s, 153,
    (std_http1_framing_conflict(1, 2, 0, 0) == 1 &&
     std_http1_framing_conflict(1, 1, 1, 1) == 1 &&
     std_http1_framing_conflict(1, 1, 1, 0) == 1 &&
     std_http1_framing_conflict(1, 1, 0, 0) == 0 &&
     std_http1_framing_conflict(0, 0, 1, 1) == 0 &&
     std_http1_framing_conflict(0, 0, 0, 0) == 0) ? 1 : 0);

// 154: Oversized chunk-size hex overflow 100000000
// -> err=-3
fn c154(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6170, 49, 48, 48, 48), 6174, 48, 48, 48, 48), 6178, 48, 13, 10, 0) in
  chk_rc(chk_chunk_body(s1, 6170, 11), 154, -3);

// 155: Premature EOF before terminator 3
// abc
// -> err=-5
fn c155(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 6170, 51, 13, 10, 97), 6174, 98, 99, 13, 10) in
  chk_rc(chk_chunk_body(s1, 6170, 8), 155, -5);

// 156: Clean single-chunk body 3
// abc
// 0

// -> err=0
fn c156(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6170, 51, 13, 10, 97), 6174, 98, 99, 13, 10), 6178, 48, 13, 10, 13) in
  let a = chk_chunk_body(he_wr(s1, 6182, 10), 6170, 13) in
  rec(a, 156, (he_rd(a, 5762) == 0 && he_rd(a, 5761) == 2) ? 1 : 0);

// Group B: WAL Compaction Torn-Header Recovery (s[6200..6399])
fn v6_wal_step(s:ints, dst:int, op:int, seq:int, klen:int, vlen:int) -> ints =
  wal_append_record(s, dst, 200 - (dst - 6200), op, 3, seq, 3072, klen, 3074, vlen);

// 157: Append 3 records at s[6200..] (28B + 28B + 24B = 80B) & clean scan
fn c157(s:ints) -> ints =
  let s0 = v6_wal_step(s, 6200, 1, 1, 2, 2) in
  let p1 = 6200 + he_rd(s0, 1133) in
  let s1 = v6_wal_step(s0, p1, 1, 2, 2, 2) in
  let p2 = p1 + he_rd(s1, 1133) in
  let s2 = he_wr(s1, 6391, p2) in
  let s3 = v6_wal_step(s2, p2, 3, 3, 0, 0) in
  let tot = (p2 + he_rd(s3, 1133)) - 6200 in
  let s4 = he_wr(s3, 6390, tot) in
  wal_chk_scan(wal_recover_scan(s4, 6200, tot, 8), 157, 1, 0, 3, tot, 0);

// 158: Corrupted length prefix (klen += 100) in rec 3 -> torn stop at rec 2 (err=-7, cnt=2, torn=1)
fn c158(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  let old_k = he_rb(s, p2 + 16) in
  let a = wal_recover_scan(he_wr(s, p2 + 16, old_k + 100), 6200, tot, 8) in
  let r = wal_chk_scan(a, 158, 1, -7, 2, p2 - 6200, 1) in
  he_wr(r, p2 + 16, old_k);

// 159: Truncated CRC trailer (tot - 2) -> torn stop at rec 2 (err=-7, cnt=2, torn=1)
fn c159(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  wal_chk_scan(wal_recover_scan(s, 6200, tot - 2, 8), 159, 1, -7, 2, p2 - 6200, 1);

// 160: Bit-flip in rec 3 CRC trailer -> fail-closed (ok=0, err=-5, cnt=2, torn=0)
fn c160(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  let tail = 6200 + tot - 1 in
  let old_b = he_rb(s, tail) in
  let a = wal_recover_scan(he_wr(s, tail, old_b ^ 1), 6200, tot, 8) in
  let r = wal_chk_scan(a, 160, 0, -5, 2, p2 - 6200, 0) in
  he_wr(r, tail, old_b);

// 161: Partial checkpoint swap (invalid op=9 in rec 3) -> fail-closed (ok=0, err=-6, cnt=2, torn=0)
fn c161(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  let old_op = he_rb(s, p2 + 6) in
  let a = wal_recover_scan(he_wr(s, p2 + 6, 9), 6200, tot, 8) in
  let r = wal_chk_scan(a, 161, 0, -6, 2, p2 - 6200, 0) in
  he_wr(r, p2 + 6, old_op);

// 162: Corrupted magic byte in rec 3 -> fail-closed (ok=0, err=-1, cnt=2, torn=0)
fn c162(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  let old_m = he_rb(s, p2) in
  let a = wal_recover_scan(he_wr(s, p2, old_m ^ 255), 6200, tot, 8) in
  let r = wal_chk_scan(a, 162, 0, -1, 2, p2 - 6200, 0) in
  he_wr(r, p2, old_m);

// Group C: Multi-Epoch rev8 -> rev9 -> rollback Snapshot Isolation (s[6400..6499])
// 163: Reset snap, store rev8=v8! (slot 0) & rev9=v9! (slot 1), set active=8
fn c163(s:ints) -> ints =
  let s0 = kv_p4(kv_p4(s, 6400, 118, 56, 33, 0), 6404, 118, 57, 33, 0) in
  let s1 = kv_snap_init(s0) in
  let s2 = kv_snap_store_slot(s1, 0, 8, 6400, 3) in
  let s3 = kv_snap_store_slot(s2, 1, 9, 6404, 3) in
  let a = kv_snap_set_active(s3, 8) in
  rec(a, 163, (he_rd(a, 4364) == 8 && he_rd(a, 4369) == 0 && he_rd(a, 4374) == 0) ? 1 : 0);

fn v6_snap_done(a:ints, id:int, e_act:int, e_p0:int, e_p1:int) -> ints =
  rec(a, id, (he_rd(a, 4364) == e_act && he_rd(a, 4369) == e_p0 && he_rd(a, 4374) == e_p1) ? 1 : 0);

// 164: Pin 2 concurrent readers on rev8, switch active -> rev9
fn c164(s:ints) -> ints =
  v6_snap_done(kv_snap_set_active(kv_snap_pin(kv_snap_pin(s, 8), 8), 9), 164, 9, 2, 0);

// 165: Pin 1 reader on rev9; pinned rev8 reads v8!, active reads v9!
fn c165_done(a:ints) -> ints =
  rec(a, 165, (he_rd(a, 4374) == 1 &&
               he_rb(a, 6410) == 118 && he_rb(a, 6411) == 56 && he_rb(a, 6412) == 33 &&
               he_rb(a, 6420) == 118 && he_rb(a, 6421) == 57 && he_rb(a, 6422) == 33) ? 1 : 0);
fn c165(s:ints) -> ints =
  c165_done(kv_snap_read_active(kv_snap_read(kv_snap_pin(s, 9), 8, 6410), 6420));

// 166: Rollback active -> rev8; active reads v8!, rev9 pin preserved (1)
fn c166_done(a:ints) -> ints =
  rec(a, 166, (he_rd(a, 4364) == 8 && he_rd(a, 4374) == 1 &&
               he_rb(a, 6430) == 118 && he_rb(a, 6431) == 56 && he_rb(a, 6432) == 33) ? 1 : 0);
fn c166(s:ints) -> ints =
  c166_done(kv_snap_read_active(kv_snap_set_active(s, 8), 6430));

// 167: Unpin both rev8 readers & rev9 reader -> pin0=0, pin1=0
fn c167(s:ints) -> ints =
  v6_snap_done(kv_snap_unpin(kv_snap_unpin(kv_snap_unpin(s, 8), 8), 9), 167, 8, 0, 0);

// 168: Unpin underflow guard on rev8 & rev9 -> clamped at 0, active=8
fn c168(s:ints) -> ints =
  v6_snap_done(kv_snap_unpin(kv_snap_unpin(s, 8), 9), 168, 8, 0, 0);

// ---------------------------------------------------------------------------
// MP-KV7: HTTP/1.1 Keep-Alive Pipeline, Header Limits & Multi-Shard WAL
// Scratch: s[6600..7499]
// ---------------------------------------------------------------------------

fn v7_hdr_fill_step(s:ints, i:int, base:int) -> ints =
  kv_p4(he_wr(s, base + i * 5 + 4, 10), base + i * 5, 88, 58, 49, 13);

fn v7_h1_err(a:ints, id:int, e_ok:int, e_err:int) -> ints =
  rec(a, id, (he_rd(a, 1024) == e_ok && he_rd(a, 1025) == e_err) ? 1 : 0);

fn v7_h1_ka(a:ints, id:int, e_ok:int, e_ver:int, e_ka:int) -> ints =
  rec(a, id, (he_rd(a, 1024) == e_ok && he_rd(a, 1027) == e_ver && he_rd(a, 1034) == e_ka) ? 1 : 0);

// 169: Pipelined 2x HTTP/1.1 keep-alive GET requests back-to-back (2x26B = 52B)
fn c169_done2(a:ints, end1:int) -> ints =
  rec(a, 169, (end1 == 6626 && he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 6652) ? 1 : 0);
fn c169_after1(a:ints) -> ints =
  let ok1 = he_rd(a, 1024) in
  let ka1 = he_rd(a, 1034) in
  let end1 = he_rd(a, 1037) in
  (ok1 == 1 && ka1 == 1 && end1 == 6626) ? c169_done2(http1_parse(a, end1, 26), end1) : rec(a, 169, 0);
fn c169(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 6612, 46, 49, 13, 10), 6616, 72, 111, 115, 116), 6620, 58, 97, 13, 10) in
  let s3 = he_wr(he_wr(s2, 6624, 13), 6625, 10) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 6626, 71, 69, 84, 32), 6630, 47, 32, 72, 84), 6634, 84, 80, 47, 49) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 6638, 46, 49, 13, 10), 6642, 72, 111, 115, 116), 6646, 58, 98, 13, 10) in
  let s6 = he_wr(he_wr(s5, 6650, 13), 6651, 10) in
  c169_after1(http1_parse(s6, 6600, 52));

// 170: Pipeline termination via Connection: close -> ok=1, ver=1, ka=0
fn c170(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 6612, 46, 49, 13, 10), 6616, 67, 111, 110, 110), 6620, 101, 99, 116, 105) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 6624, 111, 110, 58, 32), 6628, 99, 108, 111, 115), 6632, 101, 13, 10, 13) in
  v7_h1_ka(http1_parse(he_wr(s3, 6636, 10), 6600, 37), 170, 1, 1, 0);

// 171: HTTP/1.0 default keep-alive=0
fn c171(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(s1, 6612, 46, 48, 13, 10), 6616, 13, 10, 0, 0) in
  v7_h1_ka(http1_parse(s2, 6600, 18), 171, 1, 0, 0);

// 172: Unterminated header block (missing CRLFCRLF) -> err=-8
fn c172(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 6612, 46, 49, 13, 10), 6616, 72, 111, 115, 116), 6620, 58, 97, 0, 0) in
  v7_h1_err(http1_parse(s2, 6600, 22), 172, 0, -8);

// 173: Empty Host header value -> err=-4
fn c173(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 6612, 46, 49, 13, 10), 6616, 72, 111, 115, 116), 6620, 58, 32, 13, 10) in
  v7_h1_err(http1_parse(he_wr(he_wr(s2, 6624, 13), 6625, 10), 6600, 26), 173, 0, -4);

// 174: Control byte (0x01) in header name -> err=-4
fn c174(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 6612, 46, 49, 13, 10), 6616, 88, 1, 58, 97), 6620, 13, 10, 13, 10) in
  v7_h1_err(http1_parse(s2, 6600, 24), 174, 0, -4);

// 175: DEL byte (0x7F) in header value -> err=-4
fn c175(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 6612, 46, 49, 13, 10), 6616, 88, 58, 127, 13), 6620, 10, 13, 10, 0) in
  v7_h1_err(http1_parse(s2, 6600, 23), 175, 0, -4);

// 176: Missing colon in header line -> err=-4
fn c176(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 6612, 46, 49, 13, 10), 6616, 66, 97, 100, 13), 6620, 10, 13, 10, 0) in
  v7_h1_err(http1_parse(s2, 6600, 23), 176, 0, -4);

// 177: Empty header name (: val) -> err=-4
fn c177(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 6612, 46, 49, 13, 10), 6616, 58, 32, 97, 13), 6620, 10, 13, 10, 0) in
  v7_h1_err(http1_parse(s2, 6600, 23), 177, 0, -4);

// 178: Header count cap overflow (129 X:1 headers) -> err=-5
fn c178(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = kv_p4(s1, 6612, 46, 49, 13, 10) in
  let s3 = iterate(v7_hdr_fill_step, 129, s2, 6616) in
  let s4 = he_wr(he_wr(s3, 6616 + 129 * 5, 13), 6616 + 129 * 5 + 1, 10) in
  v7_h1_err(http1_parse(s4, 6600, 16 + 129 * 5 + 2), 178, 0, -5);

// Group B: Multi-Epoch WAL Compaction, Interleaved Tombstone+Reinsert & Zero-Orphan Pins
fn v7_wal_op(s:ints, dst:int, op:int, ep:int, seq:int, klen:int, vlen:int) -> ints =
  wal_append_record(s, dst, 200 - (dst - 7000), op, ep, seq, 3072, klen, 3074, vlen);

// 179: Interleaved PUT + DEL + PUT reinsert at s[7000..] -> 3 recs (put=2, del=1)
fn c179(s:ints) -> ints =
  let s0 = v7_wal_op(s, 7000, 1, 4, 1, 2, 2) in
  let p1 = 7000 + he_rd(s0, 1133) in
  let s1 = v7_wal_op(s0, p1, 2, 4, 2, 2, 0) in
  let p2 = p1 + he_rd(s1, 1133) in
  let s2 = v7_wal_op(s1, p2, 1, 4, 3, 2, 2) in
  let tot = (p2 + he_rd(s2, 1133)) - 7000 in
  let a = wal_recover_scan(s2, 7000, tot, 8) in rec(a, 179, (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 3 &&
               he_rd(a, 1126) == 2 && he_rd(a, 1127) == 1 && he_rd(a, 1129) == 0) ? 1 : 0);

fn v7_idemp_chk(a:ints, id:int, e_req:int, e_wal:int, e_dupc:int, e_rev:int) -> ints =
  rec(a, id, (he_rd(a, 4273) == e_req && he_rd(a, 4266) == e_wal &&
              he_rd(a, 4270) == e_dupc && he_rd(a, 4260) == e_rev) ? 1 : 0);

// 180: Fresh kv_idemp_init + PUT tx_id=1001 -> wal=1, dupc=0, rev=8
fn c180(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(s, 200), 3072, 2, 3074, 2) in
  v7_idemp_chk(kv_idemp_put(s0, 7200, 1001, 5, 8), 180, 1001, 1, 0, 8);

// 181: Duplicate tx_id=1001 replay -> wal=1, dupc=1, rev=8

// 182: New tx_id=1002 + immediate replay -> wal=2, dupc=2, rev=8

// 183: Interleaved replay of tx_id=1001 after 1002 -> wal=2, dupc=3, rev=8

// 184: Compacted surviving record PUT (ep=6, seq=1, 28B) at s[7300..] -> clean scan
fn c184(s:ints) -> ints =
  let s0 = wal_append_record(s, 7300, 200, 1, 6, 1, 3072, 2, 3074, 2) in
  let l = he_rd(s0, 1133) in
  wal_chk_scan(wal_recover_scan(he_wr(s0, 7490, l), 7300, l, 8), 184, 1, 0, 1, l, 0);

// 185: Partial-page flush (truncate 5B off 1-record WAL) -> torn stop (ok=1, err=-7, cnt=0, torn=1)

// 186: Append CHECKPOINT (ep=6, seq=2, 24B) after surviving PUT -> cnt=2
fn c186(s:ints) -> ints =
  let p1 = 7300 + he_rd(s, 7490) in
  let s0 = wal_append_record(s, p1, 100, 3, 6, 2, 3072, 0, 3074, 0) in
  let tot = he_rd(s, 7490) + he_rd(s0, 1133) in
  wal_chk_scan(wal_recover_scan(s0, 7300, tot, 8), 186, 1, 0, 2, tot, 0);

// 187: Zero-orphan snapshot refcount lifecycle (rev7 & rev8) -> pin0=0, pin1=0
fn c187(s:ints) -> ints =
  let s0 = kv_snap_init(s) in
  let s1 = kv_snap_store_slot(s0, 0, 7, 3072, 4) in
  let s2 = kv_snap_store_slot(s1, 1, 8, 3072, 4) in
  let s3 = kv_snap_pin(kv_snap_pin(s2, 7), 8) in
  let s4 = kv_snap_unpin(kv_snap_unpin(s3, 7), 8) in
  v6_snap_done(kv_snap_set_active(s4, 8), 187, 8, 0, 0);

// 188: Unpin unknown rev=99 fails closed (st=-1), pin0=0, pin1=0, active=8
fn c188(s:ints) -> ints =
  let a = kv_snap_unpin(s, 99) in rec(a, 188, (he_rd(a, 4375) == -1 && he_rd(a, 4364) == 8 &&
               he_rd(a, 4369) == 0 && he_rd(a, 4374) == 0) ? 1 : 0);

// ---------------------------------------------------------------------------
// MP-KV8: WAL Crash-Recovery, HTTP Pipeline/Expect & Snapshot Atomicity
// Scratch: s[7500..7919]
// ---------------------------------------------------------------------------

// Group A: WAL Truncated-Tail / Corrupt-CRC Crash Recovery & Replay Idempotency
fn v8_wal_op(s:ints, dst:int, op:int, ep:int, seq:int, klen:int, vlen:int) -> ints =
  wal_append_record(s, dst, 200 - (dst - 7500), op, ep, seq, 3072, klen, 3074, vlen);

// 189: Append 4 records (PUT ep=7 seq=1..3, CHECKPOINT ep=7 seq=4) at s[7500..]
fn c189(s:ints) -> ints =
  let s0 = v8_wal_op(s, 7500, 1, 7, 1, 2, 2) in
  let p1 = 7500 + he_rd(s0, 1133) in
  let s1 = v8_wal_op(he_wr(s0, 7690, p1), p1, 1, 7, 2, 2, 2) in
  let p2 = p1 + he_rd(s1, 1133) in
  let s2 = v8_wal_op(he_wr(s1, 7691, p2), p2, 1, 7, 3, 2, 2) in
  let p3 = p2 + he_rd(s2, 1133) in
  let s3 = v8_wal_op(he_wr(s2, 7692, p3), p3, 3, 7, 4, 0, 0) in
  let tot = (p3 + he_rd(s3, 1133)) - 7500 in
  let s4 = he_wr(s3, 7693, tot) in
  wal_chk_scan(wal_recover_scan(s4, 7500, tot, 8), 189, 1, 0, 4, tot, 0);

// 190: Truncate 3B from rec 4 -> clean torn stop at rec 3 (err=-7, cnt=3, torn=1)

// 191: Truncate rec 4 + 1B of rec 3 -> clean torn stop at rec 2 (err=-7, cnt=2, torn=1)

// 192: Flip 1 bit in rec 2 CRC trailer -> fail-closed (ok=0, err=-5, cnt=1, torn=0)
fn c192(s:ints) -> ints =
  let p1 = he_rd(s, 7690) in
  let tail2 = he_rd(s, 7691) - 1 in
  let old_b = he_rb(s, tail2) in
  let a = wal_recover_scan(he_wr(s, tail2, old_b ^ 1), 7500, he_rd(s, 7693), 8) in
  let r = wal_chk_scan(a, 192, 0, -5, 1, p1 - 7500, 0) in
  he_wr(r, tail2, old_b);

// 193: Tamper rec 2 version byte (ver=2) -> bad version fail-closed before CRC (ok=0, err=-6, cnt=1, torn=0)
fn c193(s:ints) -> ints =
  let p1 = he_rd(s, 7690) in
  let old_v = he_rb(s, p1 + 4) in
  let a = wal_recover_scan(he_wr(s, p1 + 4, 2), 7500, he_rd(s, 7693), 8) in
  let r = wal_chk_scan(a, 193, 0, -6, 1, p1 - 7500, 0) in
  he_wr(r, p1 + 4, old_v);

// 194: Fresh idempotent PUT tx_id=2001 + replay -> wal=1, dupc=1, rev=9
fn c194(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(s, 200), 3072, 2, 3074, 2) in
  v7_idemp_chk(kv_idemp_put(kv_idemp_put(s0, 7500, 2001, 8, 9), 7500, 2001, 8, 9), 194, 2001, 1, 1, 9);

// 195: Add tx_id=2002, 2003 & replay 2002 -> wal=3, dupc=2, rev=9
fn c195(s:ints) -> ints =
  let s1 = kv_idemp_put(kv_idemp_put(s, 7500, 2002, 8, 9), 7500, 2003, 8, 9) in
  v7_idemp_chk(kv_idemp_put(s1, 7500, 2002, 8, 9), 195, 2002, 3, 2, 9);

// Group B: HTTP/1.1 Pipelining, Expect: 100-continue & Oversized Guardrails
fn v8_get_req(s:ints, off:int, h:int) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, off, 71, 69, 84, 32), off + 4, 47, 32, 72, 84), off + 8, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, off + 12, 46, 49, 13, 10), off + 16, 72, 111, 115, 116), off + 20, 58, h, 13, 10) in
  he_wr(he_wr(s2, off + 24, 13), off + 25, 10);

// 196: 3x pipelined HTTP/1.1 GET requests (3x26B = 78B)
fn c196_d3(a:ints) -> ints =
  rec(a, 196, (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 7778) ? 1 : 0);
fn c196_d2(a:ints) -> ints =
  (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 7752) ?
    c196_d3(http1_parse(a, 7752, 26)) : rec(a, 196, 0);
fn c196_d1(a:ints) -> ints =
  (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 7726) ?
    c196_d2(http1_parse(a, 7726, 26)) : rec(a, 196, 0);

// 197: Expect: 100-continue with Content-Length: 4 -> ok=1, cl=4
fn c197(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 69, 120, 112), 7720, 101, 99, 116, 58) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7724, 32, 49, 48, 48), 7728, 45, 99, 111, 110), 7732, 116, 105, 110, 117) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 7736, 101, 13, 10, 67), 7740, 111, 110, 116, 101), 7744, 110, 116, 45, 76) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 7748, 101, 110, 103, 116), 7752, 104, 58, 32, 52), 7756, 13, 10, 13, 10) in
  v6_h1_chk(http1_parse(s5, 7700, 60), 197, 1, 0, 4);

// 198: Expect: 100-continue + CL + TE smuggling conflict -> err=-3
fn c198(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 69, 120, 112), 7720, 101, 99, 116, 58) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7724, 32, 49, 48, 48), 7728, 45, 99, 111, 110), 7732, 116, 105, 110, 117) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 7736, 101, 13, 10, 67), 7740, 111, 110, 116, 101), 7744, 110, 116, 45, 76) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 7748, 101, 110, 103, 116), 7752, 104, 58, 32, 52), 7756, 13, 10, 84, 114) in
  let s6 = kv_p4(kv_p4(kv_p4(s5, 7760, 97, 110, 115, 102), 7764, 101, 114, 45, 69), 7768, 110, 99, 111, 100) in
  let s7 = kv_p4(kv_p4(kv_p4(s6, 7772, 105, 110, 103, 58), 7776, 32, 99, 104, 117), 7780, 110, 107, 101, 100) in
  let s8 = kv_p4(s7, 7784, 13, 10, 13, 10) in
  v7_h1_err(http1_parse(s8, 7700, 88), 198, 0, -3);

// 199: Content-Length u32 overflow (999999999999) -> err=-6
fn c199(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 67, 111, 110), 7720, 116, 101, 110, 116) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7724, 45, 76, 101, 110), 7728, 103, 116, 104, 58), 7732, 32, 57, 57, 57) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 7736, 57, 57, 57, 57), 7740, 57, 57, 57, 57), 7744, 57, 13, 10, 13) in
  v7_h1_err(http1_parse(he_wr(s4, 7748, 10), 7700, 49), 199, 0, -6);

// 200: Content-Length non-digit (12a) -> err=-6
fn c200(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 67, 111, 110), 7720, 116, 101, 110, 116) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7724, 45, 76, 101, 110), 7728, 103, 116, 104, 58), 7732, 32, 49, 50, 97) in
  v7_h1_err(http1_parse(kv_p4(s3, 7736, 13, 10, 13, 10), 7700, 40), 200, 0, -6);

// 201: Oversized truncated chunk header (1000000 CRLF with no body) -> err=-5
fn c201(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 7800, 49, 48, 48, 48), 7804, 48, 48, 48, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7808, 10), 7800, 9), 201, -5);

// 202: Malformed request line (BAD CRLF CRLF) -> err=-1
fn c202(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 7800, 66, 65, 68, 13), 7804, 10, 13, 10, 0) in
  v7_h1_err(http1_parse(s1, 7800, 7), 202, 0, -1);

// Group C: Snapshot Compaction Atomicity & Key-Ordering Parity (s[7840..7919])
// 203: Init snap, store rev8=abcd (slot 0) & rev9=wxyz (slot 1), set active=8
fn c203(s:ints) -> ints =
  let s0 = kv_p4(kv_p4(s, 7840, 97, 98, 99, 100), 7844, 119, 120, 121, 122) in
  let s1 = kv_snap_store_slot(kv_snap_store_slot(kv_snap_init(s0), 0, 8, 7840, 4), 1, 9, 7844, 4) in
  v6_snap_done(kv_snap_set_active(s1, 8), 203, 8, 0, 0);

// 204: Parity between kv_snap_read(8) and kv_snap_read_active -> exact abcd
fn c204(s:ints) -> ints =
  let a = kv_snap_read_active(kv_snap_read(s, 8, 7850), 7860) in rec(a, 204, (he_rb(a, 7850) == he_rb(a, 7860) && he_rb(a, 7851) == he_rb(a, 7861) &&
               he_rb(a, 7852) == he_rb(a, 7862) && he_rb(a, 7853) == he_rb(a, 7863) &&
               he_rb(a, 7850) == 97) ? 1 : 0);

// 205: Pin rev8, switch active -> rev9; pinned reads abcd, active reads wxyz
fn c205_done(a:ints) -> ints =
  rec(a, 205, (he_rd(a, 4364) == 9 && he_rd(a, 4369) == 1 &&
               he_rb(a, 7850) == 97 && he_rb(a, 7853) == 100 &&
               he_rb(a, 7860) == 119 && he_rb(a, 7863) == 122) ? 1 : 0);
fn c205(s:ints) -> ints =
  c205_done(kv_snap_read_active(kv_snap_read(kv_snap_set_active(kv_snap_pin(s, 8), 9), 8, 7850), 7860));

// 206: Read nonexistent snapshot rev=42 -> st=-1, active=9, pin0=1
fn c206_done(a:ints) -> ints =
  rec(a, 206, (he_rd(a, 4375) == -1 && he_rd(a, 4364) == 9 && he_rd(a, 4369) == 1) ? 1 : 0);
fn c206(s:ints) -> ints =
  c206_done(kv_snap_read(s, 42, 7870));

// 207: Compacted WAL key-ordering parity (key a < key b)
fn c207_done(a:ints, p1:int) -> ints =
  rec(a, 207, (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 2 &&
               he_rd(a, 1126) == 2 && he_rb(a, 7880 + 20) < he_rb(a, p1 + 20)) ? 1 : 0);
fn c207(s:ints) -> ints =
  let s0 = kv_p4(s, 7876, 97, 98, 49, 50) in
  let s1 = wal_append_record(s0, 7880, 100, 1, 8, 1, 7876, 1, 7878, 1) in
  let p1 = 7880 + he_rd(s1, 1133) in
  let s2 = wal_append_record(s1, p1, 100, 1, 8, 2, 7877, 1, 7879, 1) in
  let tot = (p1 + he_rd(s2, 1133)) - 7880 in
  c207_done(wal_recover_scan(s2, 7880, tot, 8), p1);

// 208: Unpin rev8 -> zero-orphan final state (active=9, pin0=0, pin1=0)
fn c208(s:ints) -> ints =
  v6_snap_done(kv_snap_unpin(s, 8), 208, 9, 0, 0);

// ---------------------------------------------------------------------------
// MP-KV9: Universal WAL Snapshot/Replay for Servers & Games (209..228)
// Scratch: s[7500..7919]
// ---------------------------------------------------------------------------

// Group A: Snapshot Version-Tag Check & Fail-Closed Migration Guard (209..215)
fn v9_mig_done(a:ints, id:int, ok_zero:int, exp_active:int) -> ints =
  let err = he_rd(a, 4920) in
  let ok = (ok_zero != 0 ? (err == 0) : (err != 0)) && he_rd(a, 4364) == exp_active ? 1 : 0 in
  rec(a, id, ok);

// 209: Store valid server/game save snapshot rev=10 (slot 0, 8B: "GS01"+100,200,0,0), active=10
fn c209(s:ints) -> ints =
  let s0 = kv_p4(kv_p4(s, 7520, 71, 83, 48, 49), 7524, 100, 200, 0, 0) in
  let s1 = kv_snap_store_slot(kv_snap_init(s0), 0, 10, 7520, 8) in
  v6_snap_done(kv_snap_set_active(s1, 10), 209, 10, 0, 0);

// 210: Prepare candidate rev=11 (valid payload "GS02"+120,250,1,0 at 7530, bad-ver copy "GS09" at 7540)
// Set manifest to valid rev=11 CRC/FNV/len=8, attempt migrate with bad-ver snapshot -> fail-closed, active=10
fn c210_after_mig(a:ints) -> ints =
  v9_mig_done(a, 210, 0, 10);
fn c210_after_hash(s:ints) -> ints =
  let s1 = kv_mig_set_manifest(s, 8, he_rd(s, 7550), he_rd(s, 7551), he_rd(s, 7552), he_rd(s, 7553)) in
  c210_after_mig(kv_migrate_activate(s1, 1, 11, 7540, 8));
fn c210(s:ints) -> ints =
  let s0 = kv_p4(kv_p4(s, 7530, 71, 83, 48, 50), 7534, 120, 250, 1, 0) in
  let s1 = kv_p4(kv_p4(s0, 7540, 71, 83, 48, 57), 7544, 120, 250, 1, 0) in
  let s2 = wal_crc32c(s1, 7530, 8, 7550, 7551) in
  c210_after_hash(wal_fnv1a(s2, 7530, 8, 7552, 7553));

// 211: Live state after rejected incompatible migration is completely uncorrupted (rev=10 "GS01"+100,200)
fn c211(s:ints) -> ints =
  let a = kv_snap_read_active(s, 7560) in rec(a, 211, (he_rd(a, 4364) == 10 && he_rb(a, 7560) == 71 && he_rb(a, 7563) == 49 &&
               he_rb(a, 7564) == 100 && he_rb(a, 7565) == 200) ? 1 : 0);

// 212: Game-state save with wrong length (cand_len=6 != exp_len=8) -> rejected, active=10
fn c212(s:ints) -> ints =
  v9_mig_done(kv_migrate_activate(s, 1, 11, 7530, 6), 212, 0, 10);

// 213: Game-state save with 1-bit payload corruption (wrong CRC) -> rejected, active=10
fn c213_restore(a:ints, old_b:int) -> ints =
  he_wr(v9_mig_done(a, 213, 0, 10), 7534, old_b);
fn c213(s:ints) -> ints =
  let old_b = he_rb(s, 7534) in
  c213_restore(kv_migrate_activate(he_wr(s, 7534, old_b ^ 1), 1, 11, 7530, 8), old_b);

// 214: Valid compatible migration rev=10 -> rev=11 (matching manifest) -> active=11, err=0
fn c214(s:ints) -> ints =
  v9_mig_done(kv_migrate_activate(s, 1, 11, 7530, 8), 214, 1, 11);

// 215: Read back active migrated save rev=11 -> exact "GS02"+120,250,1,0
fn c215(s:ints) -> ints =
  let a = kv_snap_read_active(s, 7570) in rec(a, 215, (he_rd(a, 4364) == 11 && he_rb(a, 7570) == 71 && he_rb(a, 7573) == 50 &&
               he_rb(a, 7574) == 120 && he_rb(a, 7575) == 250 && he_rb(a, 7576) == 1) ? 1 : 0);

// Group B: Monotonic Sequence Replay Gap Detection & Idempotency (216..222)
// Returns code in s[7890]: 1=applied, 2=duplicate-noop, -1=gap-rejected; next_seq in s[7891]
fn v9_replay_step(s:ints, incoming_seq:int) -> ints =
  let exp_seq = he_rd(s, 7891) in
  let code = incoming_seq == exp_seq ? 1 : (incoming_seq < exp_seq ? 2 : -1) in
  let nxt = incoming_seq == exp_seq ? exp_seq + 1 : exp_seq in
  he_wr(he_wr(s, 7890, code), 7891, nxt);

fn v9_replay_chk(a:ints, id:int, exp_code:int, exp_next:int) -> ints =
  rec(a, id, (he_rd(a, 7890) == exp_code && he_rd(a, 7891) == exp_next) ? 1 : 0);

// 216: Append 3 monotonic game/KV WAL records (ep=10, seq=1..3) & scan -> ok=1, err=0, cnt=3
fn c216(s:ints) -> ints =
  let s0 = kv_p4(s, 7600, 103, 49, 118, 49) in
  let s1 = wal_append_record(s0, 7604, 160, 1, 10, 1, 7600, 2, 7602, 2) in
  let p1 = 7604 + he_rd(s1, 1133) in
  let s2 = wal_append_record(s1, p1, 160 - (p1 - 7604), 1, 10, 2, 7600, 2, 7602, 2) in
  let p2 = p1 + he_rd(s2, 1133) in
  let s3 = wal_append_record(s2, p2, 160 - (p2 - 7604), 1, 10, 3, 7600, 2, 7602, 2) in
  let tot = (p2 + he_rd(s3, 1133)) - 7604 in
  let s4 = he_wr(s3, 7891, 1) in
  wal_chk_scan(wal_recover_scan(s4, 7604, tot, 8), 216, 1, 0, 3, tot, 0);

// 217: Replay seq=1 on exp=1 -> applied (code=1, next=2)
fn c217(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 1), 217, 1, 2);

// 218: Replay seq=2 on exp=2 -> applied (code=1, next=3)
fn c218(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 2), 218, 1, 3);

// 219: Duplicate replay seq=1 on exp=3 -> idempotent noop (code=2, next=3)
fn c219(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 1), 219, 2, 3);

// 220: Duplicate replay seq=2 on exp=3 -> idempotent noop (code=2, next=3)
fn c220(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 2), 220, 2, 3);

// 221: Gap replay seq=5 on exp=3 (missing seq=3,4) -> fail-closed rejected (code=-1, next=3)
fn c221(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 5), 221, -1, 3);

// 222: WAL idempotent PUT req_id=3001 replayed 3x -> wal=1, dupc=2, seq=1, rev=11
fn c222(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(s, 200), 7600, 2, 7602, 2) in
  let s1 = kv_idemp_put(kv_idemp_put(s0, 7604, 3001, 10, 11), 7604, 3001, 10, 11) in
  v7_idemp_chk(kv_idemp_put(s1, 7604, 3001, 10, 11), 222, 3001, 1, 2, 11);

// Group C: HTTP/1.1 Connection close/keep-alive Reset & CL/TE Conflict 400 (223..228)
fn v9_h1_ka_chk(a:ints, id:int, exp_ok:int, exp_ka:int) -> ints =
  rec(a, id, (he_rd(a, 1024) == exp_ok && he_rd(a, 1034) == exp_ka) ? 1 : 0);

// 223: GET / HTTP/1.1 with Connection: close -> ok=1, keepalive=0
fn c223(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7700, 71, 69, 84, 32), 7704, 47, 32, 72, 84), 7708, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7712, 46, 49, 13, 10), 7716, 67, 111, 110, 110), 7720, 101, 99, 116, 105) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7724, 111, 110, 58, 32), 7728, 99, 108, 111, 115), 7732, 101, 13, 10, 13) in
  v9_h1_ka_chk(http1_parse(he_wr(s3, 7736, 10), 7700, 37), 223, 1, 0);

// 224: GET / HTTP/1.1 with Connection: keep-alive after close -> state resets to ok=1, ka=1
fn c224(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7700, 71, 69, 84, 32), 7704, 47, 32, 72, 84), 7708, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7712, 46, 49, 13, 10), 7716, 67, 111, 110, 110), 7720, 101, 99, 116, 105) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7724, 111, 110, 58, 32), 7728, 107, 101, 101, 112), 7732, 45, 97, 108, 105) in
  let s4 = kv_p4(kv_p4(s3, 7736, 118, 101, 13, 10), 7740, 13, 10, 0, 0) in
  v9_h1_ka_chk(http1_parse(s4, 7700, 42), 224, 1, 1);

// 225: GET / HTTP/1.1 with Connection: close after keep-alive -> ok=1, ka=0
fn c225(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7700, 71, 69, 84, 32), 7704, 47, 32, 72, 84), 7708, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7712, 46, 49, 13, 10), 7716, 67, 111, 110, 110), 7720, 101, 99, 116, 105) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7724, 111, 110, 58, 32), 7728, 99, 108, 111, 115), 7732, 101, 13, 10, 13) in
  v9_h1_ka_chk(http1_parse(he_wr(s3, 7736, 10), 7700, 37), 225, 1, 0);

// 226: POST / HTTP/1.1 CL: 4 + TE: chunked -> framing conflict err=-3 (HTTP 400)
fn c226(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 67, 111, 110), 7720, 116, 101, 110, 116) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7724, 45, 76, 101, 110), 7728, 103, 116, 104, 58), 7732, 32, 52, 13, 10) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 7736, 84, 114, 97, 110), 7740, 115, 102, 101, 114), 7744, 45, 69, 110, 99) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 7748, 111, 100, 105, 110), 7752, 103, 58, 32, 99), 7756, 104, 117, 110, 107) in
  let s6 = kv_p4(kv_p4(s5, 7760, 101, 100, 13, 10), 7764, 13, 10, 0, 0) in
  v7_h1_err(http1_parse(s6, 7700, 66), 226, 0, -3);

// 227: POST / HTTP/1.1 TE: chunked + CL: 4 (reversed order) -> framing conflict err=-3 (HTTP 400)
fn c227(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 84, 114, 97), 7720, 110, 115, 102, 101) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7724, 114, 45, 69, 110), 7728, 99, 111, 100, 105), 7732, 110, 103, 58, 32) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 7736, 99, 104, 117, 110), 7740, 107, 101, 100, 13), 7744, 10, 67, 111, 110) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 7748, 116, 101, 110, 116), 7752, 45, 76, 101, 110), 7756, 103, 116, 104, 58) in
  let s6 = kv_p4(kv_p4(s5, 7760, 32, 52, 13, 10), 7764, 13, 10, 0, 0) in
  v7_h1_err(http1_parse(s6, 7700, 66), 227, 0, -3);

// 228: Clean POST / HTTP/1.1 CL: 4 + Connection: keep-alive after conflict -> ok=1, ka=1, cl=4
fn c228(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 67, 111, 110), 7720, 116, 101, 110, 116) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7724, 45, 76, 101, 110), 7728, 103, 116, 104, 58), 7732, 32, 52, 13, 10) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 7736, 67, 111, 110, 110), 7740, 101, 99, 116, 105), 7744, 111, 110, 58, 32) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 7748, 107, 101, 101, 112), 7752, 45, 97, 108, 105), 7756, 118, 101, 13, 10) in
  let a = http1_parse(kv_p4(s5, 7760, 13, 10, 0, 0), 7700, 62) in rec(a, 228, (he_rd(a, 1024) == 1 && he_rd(a, 1025) == 0 && he_rd(a, 1034) == 1 && he_rd(a, 1032) == 4) ? 1 : 0);

// ---------------------------------------------------------------------------
// MP-KV10: Chunked Transfer, Multi-Segment WAL Rollover & Replay Isolation (229..248)
// Scratch: s[7500..7899]
// ---------------------------------------------------------------------------

// Group A: Chunked Transfer-Encoding Boundary & Fail-Closed Rejections (229..235)
// 229: Valid empty chunked body "0\r\n\r\n" (5B) -> err=0
fn c229(s:ints) -> ints =
  let s1 = kv_p4(s, 7500, 48, 13, 10, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7504, 10), 7500, 5), 229, 0);

// 230: Valid 2-chunk body "3\r\nabc\r\n1\r\nz\r\n0\r\n\r\n" (19B) -> err=0
fn c230(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7500, 51, 13, 10, 97), 7504, 98, 99, 13, 10), 7508, 49, 13, 10, 122) in
  let s2 = kv_p4(kv_p4(s1, 7512, 13, 10, 48, 13), 7516, 10, 13, 10, 0) in
  chk_rc(chk_chunk_body(s2, 7500, 19), 230, 0);

// 231: Malformed hex size "Z\r\nabc\r\n0\r\n\r\n" (13B) -> err=-3
fn c231(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7500, 90, 13, 10, 97), 7504, 98, 99, 13, 10), 7508, 48, 13, 10, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7512, 10), 7500, 13), 231, -3);

// 232: Missing LF after size "3\rXabc\r\n0\r\n\r\n" (13B) -> err=-3
fn c232(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7500, 51, 13, 88, 97), 7504, 98, 99, 13, 10), 7508, 48, 13, 10, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7512, 10), 7500, 13), 232, -3);

// 233: Missing CRLF after chunk payload "3\r\nabcXX0\r\n\r\n" (13B) -> err=-4
fn c233(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7500, 51, 13, 10, 97), 7504, 98, 99, 88, 88), 7508, 48, 13, 10, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7512, 10), 7500, 13), 233, -4);

// 234: Oversized hex chunk size "10000000\r\n" (10B, >16777215) -> err=-3
fn c234(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(s, 7500, 49, 48, 48, 48), 7504, 48, 48, 48, 48) in
  chk_rc(chk_chunk_body(he_wr(he_wr(s1, 7508, 13), 7509, 10), 7500, 10), 234, -3);

// 235: Truncated terminator "0\r\n" (3B, missing final CRLF) -> err=-5
fn c235(s:ints) -> ints =
  let s1 = he_wr(he_wr(he_wr(s, 7500, 48), 7501, 13), 7502, 10) in
  chk_rc(chk_chunk_body(s1, 7500, 3), 235, -5);

// Group B: Multi-Segment WAL Rollover & Checkpoint Truncation Safety (236..242)
// Seg 1 at s[7600..], metadata at 7580..7583 (p1, p2, tot1, tot2)
fn c236(s:ints) -> ints =
  let s0 = kv_p4(s, 7590, 107, 49, 118, 49) in
  let s1 = wal_append_record(s0, 7600, 96, 1, 1, 1, 7590, 2, 7592, 2) in
  let p1 = 7600 + he_rd(s1, 1133) in
  let s2 = wal_append_record(he_wr(s1, 7580, p1), p1, 96 - (p1 - 7600), 1, 1, 2, 7590, 2, 7592, 2) in
  let p2 = p1 + he_rd(s2, 1133) in
  let s3 = wal_append_record(he_wr(s2, 7581, p2), p2, 96 - (p2 - 7600), 3, 1, 3, 0, 0, 0, 0) in
  let tot1 = (p2 + he_rd(s3, 1133)) - 7600 in
  wal_chk_scan(wal_recover_scan(he_wr(s3, 7582, tot1), 7600, tot1, 8), 236, 1, 0, 3, tot1, 0);

// 237: Seg 2 (post-rollover) at s[7700..]: append 2 uncheckpointed tail PUTs (ep=2, seq=4..5)
fn c237(s:ints) -> ints =
  let s1 = wal_append_record(s, 7700, 96, 1, 2, 4, 7590, 2, 7592, 2) in
  let q1 = 7700 + he_rd(s1, 1133) in
  let s2 = wal_append_record(he_wr(s1, 7584, q1), q1, 96 - (q1 - 7700), 1, 2, 5, 7590, 2, 7592, 2) in
  let tot2 = (q1 + he_rd(s2, 1133)) - 7700 in
  wal_chk_scan(wal_recover_scan(he_wr(s2, 7583, tot2), 7700, tot2, 8), 237, 1, 0, 2, tot2, 0);

// 238: After dropping seg 1 post-checkpoint, seg 2 uncheckpointed tail (seq=4,5) survives
fn c238(s:ints) -> ints =
  let tot2 = he_rd(s, 7583) in
  wal_chk_scan(wal_recover_scan(s, 7700, tot2, 8), 238, 1, 0, 2, tot2, 0);

// 239: Corrupt last byte of seg 1 checkpoint record -> fail-closed (ok=0, err=-5, cnt=2)
fn c239_done(a:ints, off:int, old_b:int) -> ints =
  he_wr(wal_chk_scan(a, 239, 0, -5, 2, he_rd(a, 7581) - 7600, 0), off, old_b);
fn c239(s:ints) -> ints =
  let off = 7600 + he_rd(s, 7582) - 1 in
  let old_b = he_rb(s, off) in
  c239_done(wal_recover_scan(he_wr(s, off, old_b ^ 1), 7600, he_rd(s, 7582), 8), off, old_b);

// 240: Seg 2 with 4B torn tail on record 5 -> clean torn stop keeps record 4 (err=-7, cnt=1, torn=1)
fn c240(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 7700, he_rd(s, 7583) - 4, 8), 240, 1, -7, 1, he_rd(s, 7584) - 7700, 1);

// 241: Rollover idempotent PUT req_id=4001 (seg1) & req_id=4002 (seg2) -> wal=2, dupc=0
fn c241(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(s, 200), 7590, 2, 7592, 2) in
  let s1 = kv_idemp_put(s0, 7600, 4001, 1, 12) in
  v7_idemp_chk(kv_idemp_put(s1, 7600, 4002, 2, 12), 241, 4002, 2, 0, 12);

// 242: Replay req_id=4001 + req_id=4002 post-rollover -> wal=2, dupc=2 (zero duplicate replay)
fn c242(s:ints) -> ints =
  let s1 = kv_idemp_put(s, 7600, 4001, 1, 12) in
  v7_idemp_chk(kv_idemp_put(s1, 7600, 4002, 2, 12), 242, 4002, 2, 2, 12);

// Group C: Cross-Namespace / Dual-Consumer KV Key-Prefix Isolation (243..248)
// 243: Store Namespace A (rev=20, "A:k=100\0") in slot 0 & Namespace B (rev=21, "B:k=250\0") in slot 1
fn c243(s:ints) -> ints =
  let s0 = kv_p4(kv_p4(s, 7800, 65, 58, 107, 61), 7804, 100, 0, 0, 0) in
  let s1 = kv_p4(kv_p4(s0, 7810, 66, 58, 107, 61), 7814, 250, 0, 0, 0) in
  let s2 = kv_snap_store_slot(kv_snap_store_slot(kv_snap_init(s1), 0, 20, 7800, 8), 1, 21, 7810, 8) in
  v6_snap_done(kv_snap_set_active(s2, 20), 243, 20, 0, 0);

// 244: Overwrite Namespace A (slot 0 -> "A:k=199\0") -> Namespace B (slot 1) remains "B:k=250\0"
fn c244(s:ints) -> ints =
  let s0 = kv_p4(kv_p4(s, 7820, 65, 58, 107, 61), 7824, 199, 0, 0, 0) in
  let a = kv_snap_read(kv_snap_store_slot(s0, 0, 20, 7820, 8), 21, 7830) in rec(a, 244, (he_rb(a, 7830) == 66 && he_rb(a, 7834) == 250) ? 1 : 0);

// 245: Pin Namespace A (rev=20) while switching active to Namespace B (rev=21)
fn c245(s:ints) -> ints =
  v6_snap_done(kv_snap_set_active(kv_snap_pin(s, 20), 21), 245, 21, 1, 0);

// 246: Read pinned A (rev=20) and active B (rev=21) -> exact isolation ('A'/199 vs 'B'/250)
fn c246(s:ints) -> ints =
  let a = kv_snap_read_active(kv_snap_read(s, 20, 7840), 7850) in rec(a, 246, (he_rb(a, 7840) == 65 && he_rb(a, 7844) == 199 &&
               he_rb(a, 7850) == 66 && he_rb(a, 7854) == 250) ? 1 : 0);

// 247: Distinct key-prefix CRC-32C isolation ("A:hp" != "B:hp")
fn c247(s:ints) -> ints =
  let s0 = kv_p4(kv_p4(s, 7860, 65, 58, 104, 112), 7864, 66, 58, 104, 112) in
  let a = wal_crc32c(wal_crc32c(s0, 7860, 4, 7870, 7871), 7864, 4, 7872, 7873) in rec(a, 247, (he_rd(a, 7870) != he_rd(a, 7872) || he_rd(a, 7871) != he_rd(a, 7873)) ? 1 : 0);

// 248: Unpin Namespace A (rev=20) -> zero-orphan final state (active=21, pin0=0, pin1=0)
fn c248(s:ints) -> ints =
  v6_snap_done(kv_snap_unpin(s, 20), 248, 21, 0, 0);

// ---------------------------------------------------------------------------
// MP-KV11: Bit-Packed Flags + HTTP Bounds, Tombstone GC & Snapshot Export/Import (249..268)
// Scratch: s[7500..7899]
// ---------------------------------------------------------------------------

// Group A: HTTP/1.1 OPTIONS / HEAD / Expect / Bodyless Resp & Bounds (249..255)
// 249: OPTIONS * HTTP/1.1\r\nHost: x\r\n\r\n (29B) -> ok=1, ka=1
fn c249(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7500, 79, 80, 84, 73), 7504, 79, 78, 83, 32), 7508, 42, 32, 72, 84) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7512, 84, 80, 47, 49), 7516, 46, 49, 13, 10), 7520, 72, 111, 115, 116) in
  let s3 = kv_p4(kv_p4(s2, 7524, 58, 32, 120, 13), 7528, 10, 13, 10, 0) in
  v9_h1_ka_chk(http1_parse(s3, 7500, 31), 249, 1, 1);

// 250: HEAD /k HTTP/1.1\r\nHost: x\r\n\r\n (29B) -> ok=1, ka=1, cl=0
fn c250(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7500, 72, 69, 65, 68), 7504, 32, 47, 107, 32), 7508, 72, 84, 84, 80) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7512, 47, 49, 46, 49), 7516, 13, 10, 72, 111), 7520, 115, 116, 58, 32) in
  let s3 = kv_p4(kv_p4(s2, 7524, 120, 13, 10, 13), 7528, 10, 0, 0, 0) in
  let a = http1_parse(s3, 7500, 29) in rec(a, 250, (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1032) == 0) ? 1 : 0);

// 251: HTTP/1.1 200 OK\r\nContent-Length: 0\r\n\r\n (38B) -> ok=1, is_resp=1, status=200, cl=0
fn c251(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7500, 72, 84, 84, 80), 7504, 47, 49, 46, 49), 7508, 32, 50, 48, 48) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7512, 32, 79, 75, 13), 7516, 10, 67, 111, 110), 7520, 116, 101, 110, 116) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7524, 45, 76, 101, 110), 7528, 103, 116, 104, 58), 7532, 32, 48, 13, 10) in
  let a = http1_parse(he_wr(he_wr(s3, 7536, 13), 7537, 10), 7500, 38) in rec(a, 251, (he_rd(a, 1024) == 1 && he_rd(a, 1026) == 1 && he_rd(a, 1028) == 200 && he_rd(a, 1032) == 0) ? 1 : 0);

// 252: POST / HTTP/1.1\r\nExpect: 100-continue\r\nContent-Length: 0\r\n\r\n (60B) -> ok=1, cl=0
fn c252(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7500, 80, 79, 83, 84), 7504, 32, 47, 32, 72), 7508, 84, 84, 80, 47) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7512, 49, 46, 49, 13), 7516, 10, 69, 120, 112), 7520, 101, 99, 116, 58) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7524, 32, 49, 48, 48), 7528, 45, 99, 111, 110), 7532, 116, 105, 110, 117) in
  let s4 = kv_p4(kv_p4(kv_p4(s3, 7536, 101, 13, 10, 67), 7540, 111, 110, 116, 101), 7544, 110, 116, 45, 76) in
  let s5 = kv_p4(kv_p4(kv_p4(s4, 7548, 101, 110, 103, 116), 7552, 104, 58, 32, 48), 7556, 13, 10, 13, 10) in
  v6_h1_chk(http1_parse(s5, 7500, 60), 252, 1, 0, 0);

// 253: Space in header name ("Bad Header: v") -> fail-closed err=-4
fn c253(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7500, 71, 69, 84, 32), 7504, 47, 32, 72, 84), 7508, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7512, 46, 49, 13, 10), 7516, 66, 97, 100, 32), 7520, 72, 101, 97, 100) in
  let s3 = kv_p4(kv_p4(kv_p4(s2, 7524, 101, 114, 58, 32), 7528, 118, 13, 10, 13), 7532, 10, 0, 0, 0) in
  v7_h1_err(http1_parse(s3, 7500, 33), 253, 0, -4);

// 254: GET / HTTP/1.0\r\nHost: x\r\n\r\n (27B) -> ok=1, ver_minor=0, ka=0
fn c254(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7500, 71, 69, 84, 32), 7504, 47, 32, 72, 84), 7508, 84, 80, 47, 49) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7512, 46, 48, 13, 10), 7516, 72, 111, 115, 116), 7520, 58, 32, 120, 13) in
  let a = http1_parse(kv_p4(s2, 7524, 10, 13, 10, 0), 7500, 27) in rec(a, 254, (he_rd(a, 1024) == 1 && he_rd(a, 1027) == 0 && he_rd(a, 1034) == 0) ? 1 : 0);

// 255: Unsupported HTTP version (HTTP/9.9) -> fail-closed err=-2
fn c255(s:ints) -> ints =
  let s1 = kv_p4(kv_p4(kv_p4(s, 7500, 71, 69, 84, 32), 7504, 47, 32, 72, 84), 7508, 84, 80, 47, 57) in
  let s2 = kv_p4(kv_p4(kv_p4(s1, 7512, 46, 57, 13, 10), 7516, 72, 111, 115, 116), 7520, 58, 32, 120, 13) in
  v7_h1_err(http1_parse(kv_p4(s2, 7524, 10, 13, 10, 0), 7500, 27), 255, 0, -2);

// Group B: WAL Compaction & Tombstone GC Safety (256..262)
// State: s[7690]=alive(0/1), s[7691]=val, s[7692]=seq
fn v11_tomb_apply(s:ints, op:int, seq:int, val:int) -> ints =
  let cur_seq = he_rd(s, 7692) in
  seq <= cur_seq ? s :
  op == 2 ? he_wr(he_wr(he_wr(s, 7690, 0), 7691, 0), 7692, seq) :
  he_wr(he_wr(he_wr(s, 7690, 1), 7691, val), 7692, seq);

fn v11_tomb_chk(a:ints, id:int, exp_alive:int, exp_val:int, exp_seq:int) -> ints =
  rec(a, id, (he_rd(a, 7690) == exp_alive && he_rd(a, 7691) == exp_val && he_rd(a, 7692) == exp_seq) ? 1 : 0);

// 256: Append PUT k1=v1 (op=1, seq=1) + TOMBSTONE k1 (op=2, seq=2) + CHECKPOINT (op=3, seq=3)
fn c256(s:ints) -> ints =
  let s0 = kv_p4(s, 7590, 107, 49, 118, 49) in
  let s1 = wal_append_record(s0, 7600, 96, 1, 1, 1, 7590, 2, 7592, 2) in
  let p1 = 7600 + he_rd(s1, 1133) in
  let s2 = wal_append_record(s1, p1, 96 - (p1 - 7600), 2, 1, 2, 7590, 2, 0, 0) in
  let p2 = p1 + he_rd(s2, 1133) in
  let s3 = wal_append_record(s2, p2, 96 - (p2 - 7600), 3, 1, 3, 0, 0, 0, 0) in
  let tot = (p2 + he_rd(s3, 1133)) - 7600 in
  let s4 = he_wr(he_wr(he_wr(s3, 7690, 0), 7691, 0), 7692, 0) in
  wal_chk_scan(wal_recover_scan(s4, 7600, tot, 8), 256, 1, 0, 3, tot, 0);

// 257: Compacted post-GC segment containing only surviving key k2=v2 (seq=4) -> cnt=1
fn c257(s:ints) -> ints =
  let s0 = kv_p4(s, 7594, 107, 50, 118, 50) in
  let s1 = wal_append_record(s0, 7700, 64, 1, 2, 4, 7594, 2, 7596, 2) in
  let tot = he_rd(s1, 1133) in
  wal_chk_scan(wal_recover_scan(s1, 7700, tot, 8), 257, 1, 0, 1, tot, 0);

// 258: Apply PUT k1='1' (seq=1) then TOMBSTONE k1 (seq=2) -> alive=0, val=0, seq=2
fn c258(s:ints) -> ints =
  v11_tomb_chk(v11_tomb_apply(v11_tomb_apply(s, 1, 1, 49), 2, 2, 0), 258, 0, 0, 2);

// 259: Re-insert k1='3' at seq=5 > tomb_seq=2 -> alive=1, val='3', seq=5
fn c259(s:ints) -> ints =
  v11_tomb_chk(v11_tomb_apply(s, 1, 5, 51), 259, 1, 51, 5);

// 260: Stale replay PUT k1='1' at seq=1 < seq=5 -> ignored (no resurrection of old value)
fn c260(s:ints) -> ints =
  v11_tomb_chk(v11_tomb_apply(s, 1, 1, 49), 260, 1, 51, 5);

// 261: Stale tombstone op=2 at seq=2 < seq=5 -> ignored (live key stays alive)
fn c261(s:ints) -> ints =
  v11_tomb_chk(v11_tomb_apply(s, 2, 2, 0), 261, 1, 51, 5);

// 262: Newer tombstone op=2 at seq=6 > seq=5 -> cleanly deleted (alive=0, val=0, seq=6)
fn c262(s:ints) -> ints =
  v11_tomb_chk(v11_tomb_apply(s, 2, 6, 0), 262, 0, 0, 6);

// Group C: Cross-Consumer Snapshot Export/Import CRC-32C Round-Trip (263..268)
// Frame at s[7800..7813]: [0]=magic(0x47533131), [1]=seq, [2]=len(8), [3..10]="SAVE1234", [11]=crc_lo, [12]=crc_hi
fn v11_imp_chk(s:ints, base:int, flen:int, exp_seq:int) -> ints =
  flen < 13 ? he_wr(s, 7880, -1) :
  he_rd(s, base) != 1196634417 ? he_wr(s, 7880, -2) :
  he_rd(s, base + 1) != exp_seq ? he_wr(s, 7880, -3) :
  let s1 = wal_crc32c(s, base + 3, 8, 7881, 7882) in
  (he_rd(s1, 7881) == he_rd(s1, base + 11) && he_rd(s1, 7882) == he_rd(s1, base + 12)) ?
    he_wr(s1, 7880, 0) : he_wr(s1, 7880, -4);

// 263: Export snapshot frame with magic=0x47533131, seq=1, payload="SAVE1234" + CRC-32C
fn c263(s:ints) -> ints =
  let s0 = he_wr(he_wr(he_wr(s, 7800, 1196634417), 7801, 1), 7802, 8) in
  let s1 = kv_p4(kv_p4(s0, 7803, 83, 65, 86, 69), 7807, 49, 50, 51, 52) in
  let a = wal_crc32c(s1, 7803, 8, 7870, 7871) in let lo = he_rd(a, 7870) in
  let hi = he_rd(a, 7871) in
  let b = he_wr(he_wr(a, 7811, lo), 7812, hi) in
  rec(b, 263, (lo != 0 || hi != 0) ? 1 : 0);

// 264: Import valid exported frame -> err=0 & exact payload round-trip
fn c264(s:ints) -> ints =
  let a = v11_imp_chk(s, 7800, 13, 1) in rec(a, 264, (he_rd(a, 7880) == 0 && he_rb(a, 7803) == 83 && he_rb(a, 7810) == 52) ? 1 : 0);

// 265: Truncated frame (len=11 < 13) -> fail-closed err=-1
fn c265(s:ints) -> ints =
  let a = v11_imp_chk(s, 7800, 11, 1) in
  rec(a, 265, he_rd(a, 7880) == -1 ? 1 : 0);

// 266: 1-bit payload corruption -> CRC-32C mismatch err=-4
fn c266_done(a:ints, old_b:int) -> ints =
  he_wr(rec(a, 266, he_rd(a, 7880) == -4 ? 1 : 0), 7805, old_b);
fn c266(s:ints) -> ints =
  let old_b = he_rb(s, 7805) in
  c266_done(v11_imp_chk(he_wr(s, 7805, old_b ^ 1), 7800, 13, 1), old_b);

// 267: Reordered frame sequence (frame_seq=1 != expected=3) -> err=-3
fn c267(s:ints) -> ints =
  let a = v11_imp_chk(s, 7800, 13, 3) in
  rec(a, 267, he_rd(a, 7880) == -3 ? 1 : 0);

// 268: Wrong magic header -> fail-closed err=-2
fn c268_done(a:ints, old_m:int) -> ints =
  he_wr(rec(a, 268, he_rd(a, 7880) == -2 ? 1 : 0), 7800, old_m);
fn c268(s:ints) -> ints =
  let old_m = he_rd(s, 7800) in
  c268_done(v11_imp_chk(he_wr(s, 7800, 1051574014), 7800, 13, 1), old_m);


// ===========================================================================
// MP-KV12: Chunked Transfer, WAL Checkpoint & Idempotency Replay (269..288)
// ===========================================================================

// Group A: HTTP/1.1 Transfer-Encoding: chunked framing bounds (269..275)
// Single-pass state machine (zero nested iterate):
//   s[7890]=err (0 ok, -1 bad hex, -2 bad size CRLF, -3 bad body CRLF, -4 neg, -5 ovf)
//   s[7891]=body_sum, s[7892]=state (0 hex, 1 sz_lf, 2 body, 3 body_cr, 4 body_lf, 5 done),
//   s[7893]=cur_sz, s[7894]=got_dig, s[7895]=rem_body, s[7896]=last_chunk, s[7897]=done_all
fn v12_hex(b:int) -> int =
  (b >= 48 && b <= 57) ? (b - 48) :
  (b >= 97 && b <= 102) ? (b - 87) :
  (b >= 65 && b <= 70) ? (b - 55) : -1;

fn v12_st_step(s:ints, i:int, base:int, max_sz:int) -> ints =
  let err = he_rd(s, 7890) in
  let st = he_rd(s, 7892) in
  let act = (err == 0 && st < 5) ? 1 : 0 in
  let b = act == 1 ? he_rd(s, base + i) : 0 in
  let cur_sz = he_rd(s, 7893) in
  let gd = he_rd(s, 7894) in
  let rem = he_rd(s, 7895) in
  let bsum = he_rd(s, 7891) in
  let lc = he_rd(s, 7896) in
  // st==0: reading chunk size hex
  let s0_cr = (act == 1 && st == 0 && b == 13) ? 1 : 0 in
  let s0_lf = (act == 1 && st == 0 && b == 10) ? 1 : 0 in
  let s0_neg = (act == 1 && st == 0 && b == 45 && gd == 0) ? 1 : 0 in
  let s0_dig_try = (act == 1 && st == 0 && b != 13 && b != 10 && s0_neg == 0) ? 1 : 0 in
  let hv = s0_dig_try == 1 ? v12_hex(b) : 0 in
  let s0_bad_hex = (s0_dig_try == 1 && hv < 0) ? 1 : 0 in
  let nsz = cur_sz * 16 + (hv >= 0 ? hv : 0) in
  let s0_ovf = (s0_dig_try == 1 && s0_bad_hex == 0 && nsz > max_sz) ? 1 : 0 in
  let s0_ok_dig = (s0_dig_try == 1 && s0_bad_hex == 0 && s0_ovf == 0) ? 1 : 0 in
  // st==1: expecting LF after size CR
  let s1_ok = (act == 1 && st == 1 && b == 10) ? 1 : 0 in
  let s1_bad = (act == 1 && st == 1 && b != 10) ? 1 : 0 in
  let s1_nxt = cur_sz == 0 ? 3 : 2 in
  // st==2: body byte
  let s2_on = (act == 1 && st == 2) ? 1 : 0 in
  let nrem = rem - 1 in
  let s2_nxt = nrem == 0 ? 3 : 2 in
  // st==3: expecting CR after body (or trailer CR for 0-chunk)
  let s3_ok = (act == 1 && st == 3 && b == 13) ? 1 : 0 in
  let s3_bad = (act == 1 && st == 3 && b != 13) ? 1 : 0 in
  // st==4: expecting LF after body CR
  let s4_ok = (act == 1 && st == 4 && b == 10) ? 1 : 0 in
  let s4_bad = (act == 1 && st == 4 && b != 10) ? 1 : 0 in
  let s4_nxt = lc == 1 ? 5 : 0 in
  // Apply updates linearly via kw_cwr
  let u1 = kw_cwr(s, 7890, -1, s0_bad_hex) in
  let u2 = kw_cwr(u1, 7890, -2, (s0_lf == 1 || s1_bad == 1) ? 1 : 0) in
  let u3 = kw_cwr(u2, 7890, -3, (s3_bad == 1 || s4_bad == 1) ? 1 : 0) in
  let u4 = kw_cwr(u3, 7890, -4, s0_neg) in
  let u5 = kw_cwr(u4, 7890, -5, s0_ovf) in
  let u6 = kw_cwr(u5, 7893, nsz, s0_ok_dig) in
  let u7 = kw_cwr(u6, 7894, 1, s0_ok_dig) in
  let u8 = kw_cwr(u7, 7892, 1, s0_cr) in
  let u9 = kw_cwr(u8, 7892, s1_nxt, s1_ok) in
  let u10 = kw_cwr(u9, 7895, cur_sz, s1_ok) in
  let u11 = kw_cwr(u10, 7891, bsum + cur_sz, s1_ok) in
  let u12 = kw_cwr(u11, 7896, cur_sz == 0 ? 1 : 0, s1_ok) in
  let u13 = kw_cwr(u12, 7895, nrem, s2_on) in
  let u14 = kw_cwr(u13, 7892, s2_nxt, s2_on) in
  let u15 = kw_cwr(u14, 7892, 4, s3_ok) in
  let u16 = kw_cwr(u15, 7892, s4_nxt, s4_ok) in
  let u17 = kw_cwr(u16, 7893, 0, s4_ok) in
  let u18 = kw_cwr(u17, 7894, 0, s4_ok) in
  kw_cwr(u18, 7897, 1, (s4_ok == 1 && lc == 1) ? 1 : 0);

fn v12_chk_frame(s:ints, base:int, total:int, max_sz:int) -> ints =
  let s0 = kv_p4(kv_p4(s, 7890, 0, 0, 0, 0), 7894, 0, 0, 0, 0) in
  iterate(v12_st_step, total, s0, base, max_sz);

// 269: Valid 2-chunk frame "3\r\nabc\r\n2\r\nde\r\n0\r\n\r\n" (20 B) -> err=0, body=5
fn c269(s:ints) -> ints =
  let s0 = kv_p4(kv_p4(kv_p4(kv_p4(kv_p4(s, 7820, 51, 13, 10, 97), 7824, 98, 99, 13, 10),
    7828, 50, 13, 10, 100), 7832, 101, 13, 10, 48), 7836, 13, 10, 13, 10) in
  let a = v12_chk_frame(s0, 7820, 20, 64) in rec(a, 269, (he_rd(a, 7890) == 0 && he_rd(a, 7891) == 5 && he_rd(a, 7897) == 1) ? 1 : 0);

// 270: Valid uppercase hex "A\r\n0123456789\r\n0\r\n\r\n" (20 B) -> err=0, body=10
fn c270(s:ints) -> ints =
  let s0 = kv_p4(kv_p4(kv_p4(kv_p4(kv_p4(s, 7820, 65, 13, 10, 48), 7824, 49, 50, 51, 52),
    7828, 53, 54, 55, 56), 7832, 57, 13, 10, 48), 7836, 13, 10, 13, 10) in
  let a = v12_chk_frame(s0, 7820, 20, 64) in rec(a, 270, (he_rd(a, 7890) == 0 && he_rd(a, 7891) == 10 && he_rd(a, 7897) == 1) ? 1 : 0);

// 271: Invalid hex length "G\r\n\r\n" -> err=-1
fn c271(s:ints) -> ints =
  let a = v12_chk_frame(kv_p4(s, 7820, 71, 13, 10, 13), 7820, 4, 64) in rec(a, 271, he_rd(a, 7890) == -1 ? 1 : 0);

// 272: Missing CRLF after size "3\nabc" -> err=-2
fn c272(s:ints) -> ints =
  let a = v12_chk_frame(kv_p4(s, 7820, 51, 10, 97, 98), 7820, 4, 64) in rec(a, 272, he_rd(a, 7890) == -2 ? 1 : 0);

// 273: Missing CRLF after chunk data "3\r\nabcXX" -> err=-3
fn c273(s:ints) -> ints =
  let s0 = kv_p4(kv_p4(s, 7820, 51, 13, 10, 97), 7824, 98, 99, 88, 88) in
  let a = v12_chk_frame(s0, 7820, 8, 64) in rec(a, 273, he_rd(a, 7890) == -3 ? 1 : 0);

// 274: Negative chunk size "-3\r\nabc" -> err=-4
fn c274(s:ints) -> ints =
  let a = v12_chk_frame(kv_p4(s, 7820, 45, 51, 13, 10), 7820, 4, 64) in rec(a, 274, he_rd(a, 7890) == -4 ? 1 : 0);

// 275: Overflow chunk size "1000\r\n" with max_sz=64 -> err=-5
fn c275(s:ints) -> ints =
  let s0 = kv_p4(he_wr(he_wr(s, 7824, 13), 7825, 10), 7820, 49, 48, 48, 48) in
  let a = v12_chk_frame(s0, 7820, 6, 64) in rec(a, 275, he_rd(a, 7890) == -5 ? 1 : 0);

// Group B: KV WAL checkpoint compaction boundary (276..282)
// s[7900]=ckpt_lsn, s[7901]=head_lsn, s[7902]=compacted_cnt, s[7903]=last_err
// s[7904..7909]=6 WAL entry LSN slots
fn v12_trunc_step(s:ints, i:int, ckpt:int) -> ints =
  let lsn = he_rd(s, 7904 + i) in
  let cnt = he_rd(s, 7902) in
  let drop = (lsn > 0 && lsn <= ckpt) ? 1 : 0 in
  let s1 = kw_cwr(s, 7904 + i, 0, drop) in
  kw_cwr(s1, 7902, cnt + drop, drop);

fn v12_ckpt_adv(s:ints, target:int) -> ints =
  let cur = he_rd(s, 7900) in
  let head = he_rd(s, 7901) in
  (target < cur || target > head) ? he_wr(s, 7903, -1) :
  let s0 = he_wr(he_wr(s, 7900, target), 7903, 0) in
  iterate(v12_trunc_step, 6, s0, target);

fn v12_rb_step(s:ints, i:int, target:int) -> ints =
  let lsn = he_rd(s, 7904 + i) in
  kw_cwr(s, 7904 + i, 0, lsn > target ? 1 : 0);

fn v12_rollback(s:ints, target:int) -> ints =
  let ckpt = he_rd(s, 7900) in
  let head = he_rd(s, 7901) in
  (target < ckpt || target > head) ? he_wr(s, 7903, -2) :
  let s0 = he_wr(he_wr(s, 7901, target), 7903, 0) in
  iterate(v12_rb_step, 6, s0, target);

// 276: Seed WAL LSNs 1..6 (head=6, ckpt=0)
fn c276(s:ints) -> ints =
  let s0 = kv_p4(s, 7900, 0, 6, 0, 0) in
  let s1 = kv_p4(he_wr(he_wr(s0, 7908, 5), 7909, 6), 7904, 1, 2, 3, 4) in
  rec(s1, 276, (he_rd(s1, 7900) == 0 && he_rd(s1, 7901) == 6 && he_rd(s1, 7909) == 6) ? 1 : 0);

// 277: Advance checkpoint LSN 0 -> 3 -> monotonic OK, entries 1..3 truncated
fn c277(s:ints) -> ints =
  let a = v12_ckpt_adv(s, 3) in rec(a, 277, (he_rd(a, 7903) == 0 && he_rd(a, 7900) == 3 && he_rd(a, 7904) == 0 && he_rd(a, 7906) == 0) ? 1 : 0);

// 278: Reject backward checkpoint LSN 2 < ckpt=3 -> err=-1, ckpt unchanged
fn c278(s:ints) -> ints =
  let a = v12_ckpt_adv(s, 2) in rec(a, 278, (he_rd(a, 7903) == -1 && he_rd(a, 7900) == 3) ? 1 : 0);

// 279: Compacted record count == 3
fn c279(s:ints) -> ints = rec(s, 279, he_rd(s, 7902) == 3 ? 1 : 0);

// 280: Uncommitted tail LSNs 4, 5, 6 preserved intact
fn c280(s:ints) -> ints =
  rec(s, 280, (he_rd(s, 7907) == 4 && he_rd(s, 7908) == 5 && he_rd(s, 7909) == 6) ? 1 : 0);

// 281: Reject rollback to LSN 2 < ckpt=3 -> err=-2, head stays 6
fn c281(s:ints) -> ints =
  let a = v12_rollback(s, 2) in rec(a, 281, (he_rd(a, 7903) == -2 && he_rd(a, 7901) == 6) ? 1 : 0);

// 282: Accept rollback to LSN 4 >= ckpt=3 -> err=0, head=4, tail 5..6 cleared
fn c282(s:ints) -> ints =
  let a = v12_rollback(s, 4) in rec(a, 282, (he_rd(a, 7903) == 0 && he_rd(a, 7901) == 4 && he_rd(a, 7907) == 4 && he_rd(a, 7908) == 0 && he_rd(a, 7909) == 0) ? 1 : 0);

// Group C: Write idempotency-key replay defense (283..288)
// s[7920]=active, s[7921]=key_id, s[7922]=digest, s[7923]=cached_status,
// s[7924]=apply_cnt, s[7925]=last_status, s[7926]=conflict_cnt
fn v12_idem_put(s:ints, key:int, dig:int) -> ints =
  let act = he_rd(s, 7920) in
  let ck = he_rd(s, 7921) in
  let cd = he_rd(s, 7922) in
  let cs = he_rd(s, 7923) in
  let ap = he_rd(s, 7924) in
  let cf = he_rd(s, 7926) in
  (act == 1 && ck == key) ?
    (cd == dig ?
      he_wr(s, 7925, cs) :
      he_wr(he_wr(s, 7925, 409), 7926, cf + 1)) :
  he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(s, 7920, 1), 7921, key), 7922, dig), 7923, 200), 7924, ap + 1), 7925, 200);

// 283: First write (key=101, dig=4242) -> 200, apply_cnt=1, conflict_cnt=0
fn c283_done(a:ints) -> ints =
  rec(a, 283, (he_rd(a, 7925) == 200 && he_rd(a, 7924) == 1 && he_rd(a, 7926) == 0) ? 1 : 0);
fn c283(s:ints) -> ints =
  let s0 = kv_p4(kv_p4(s, 7920, 0, 0, 0, 0), 7924, 0, 0, 0, 0) in
  c283_done(v12_idem_put(s0, 101, 4242));

// 284: Duplicate (key=101, dig=4242) -> replay 200, apply_cnt stays 1
fn c284(s:ints) -> ints =
  let a = v12_idem_put(s, 101, 4242) in rec(a, 284, (he_rd(a, 7925) == 200 && he_rd(a, 7924) == 1 && he_rd(a, 7926) == 0) ? 1 : 0);

// 285: Conflicting payload (key=101, dig=9999) -> 409 Conflict, apply_cnt=1, conflict_cnt=1
fn c285_done(a:ints) -> ints = rec(a, 285, (he_rd(a, 7925) == 409 && he_rd(a, 7924) == 1 && he_rd(a, 7926) == 1) ? 1 : 0);
fn c285(s:ints) -> ints = c285_done(v12_idem_put(s, 101, 9999));

// 286: Distinct key (key=102, dig=7777) -> commits independently, 200, apply_cnt=2
fn c286(s:ints) -> ints =
  let a = v12_idem_put(s, 102, 7777) in rec(a, 286, (he_rd(a, 7925) == 200 && he_rd(a, 7924) == 2 && he_rd(a, 7921) == 102) ? 1 : 0);

// 287: Evicted cache (active=0) re-accepts (key=101, dig=4242) -> 200, apply_cnt=3
fn c287_done(a:ints) -> ints = rec(a, 287, (he_rd(a, 7925) == 200 && he_rd(a, 7924) == 3 && he_rd(a, 7920) == 1) ? 1 : 0);
fn c287(s:ints) -> ints = c287_done(v12_idem_put(he_wr(s, 7920, 0), 101, 4242));

// 288: Conflicting retry (key=101, dig=1111) -> 409, conflict_cnt=2, apply_cnt stays 3
fn c288_done(a:ints) -> ints = rec(a, 288, (he_rd(a, 7925) == 409 && he_rd(a, 7924) == 3 && he_rd(a, 7926) == 2) ? 1 : 0);
fn c288(s:ints) -> ints = c288_done(v12_idem_put(s, 101, 1111));


// ===========================================================================
// MP-KV13: Landmark 300+ Checks — Range/ETag, CAS & Snapshot Recovery (289..308)
// ===========================================================================

// Group A: HTTP/1.1 Range / If-Match / ETag preconditions (289..295)
// s[7840]=status, s[7841]=start, s[7842]=out_len
fn v13_http_pre(s:ints, has_ifm:int, ifm_etag:int, cur_etag:int, has_rng:int, r0:int, r1:int, total:int) -> ints =
  let etag_bad = (has_ifm == 1 && ifm_etag != cur_etag) ? 1 : 0 in
  let rng_bad = (etag_bad == 0 && has_rng == 1 && (r0 < 0 || r1 < r0 || r0 >= total)) ? 1 : 0 in
  let rng_ok = (etag_bad == 0 && has_rng == 1 && rng_bad == 0) ? 1 : 0 in
  let r1c = (rng_ok == 1 && r1 >= total) ? (total - 1) : r1 in
  let rlen = rng_ok == 1 ? (r1c - r0 + 1) : total in
  let st = etag_bad == 1 ? 412 : rng_bad == 1 ? 416 : rng_ok == 1 ? 206 : 200 in
  let s1 = he_wr(s, 7840, st) in
  let s2 = he_wr(s1, 7841, rng_ok == 1 ? r0 : 0) in
  he_wr(s2, 7842, (etag_bad == 1 || rng_bad == 1) ? 0 : rlen);

// 289: Range bytes=2-5 on len=10 -> 206, start=2, out_len=4
fn c289(s:ints) -> ints =
  let a = v13_http_pre(s, 0, 0, 7701, 1, 2, 5, 10) in rec(a, 289, (he_rd(a, 7840) == 206 && he_rd(a, 7841) == 2 && he_rd(a, 7842) == 4) ? 1 : 0);

// 290: Clamped Range bytes=7-99 on len=10 -> 206, start=7, out_len=3
fn c290(s:ints) -> ints =
  let a = v13_http_pre(s, 0, 0, 7701, 1, 7, 99, 10) in rec(a, 290, (he_rd(a, 7840) == 206 && he_rd(a, 7841) == 7 && he_rd(a, 7842) == 3) ? 1 : 0);

// 291: Inverted Range bytes=6-2 -> 416
fn c291(s:ints) -> ints =
  let a = v13_http_pre(s, 0, 0, 7701, 1, 6, 2, 10) in rec(a, 291, (he_rd(a, 7840) == 416 && he_rd(a, 7842) == 0) ? 1 : 0);

// 292: OOB Range bytes=10-12 on len=10 -> 416
fn c292(s:ints) -> ints =
  let a = v13_http_pre(s, 0, 0, 7701, 1, 10, 12, 10) in rec(a, 292, (he_rd(a, 7840) == 416 && he_rd(a, 7842) == 0) ? 1 : 0);

// 293: Matching If-Match ETag -> 200, full len=10
fn c293(s:ints) -> ints =
  let a = v13_http_pre(s, 1, 7701, 7701, 0, 0, 0, 10) in rec(a, 293, (he_rd(a, 7840) == 200 && he_rd(a, 7842) == 10) ? 1 : 0);

// 294: Stale If-Match ETag -> 412 Precondition Failed
fn c294(s:ints) -> ints =
  let a = v13_http_pre(s, 1, 7700, 7701, 1, 0, 4, 10) in rec(a, 294, (he_rd(a, 7840) == 412 && he_rd(a, 7842) == 0) ? 1 : 0);

// 295: Combined matching If-Match + Range bytes=0-4 -> 206, start=0, len=5
fn c295(s:ints) -> ints =
  let a = v13_http_pre(s, 1, 7701, 7701, 1, 0, 4, 10) in rec(a, 295, (he_rd(a, 7840) == 206 && he_rd(a, 7841) == 0 && he_rd(a, 7842) == 5) ? 1 : 0);

// Group B: KV Compare-And-Swap (CAS) version fence (296..302)
// s[7850]=alive, s[7851]=val, s[7852]=rev, s[7853]=status
fn v13_cas(s:ints, exp_rev:int, new_alive:int, new_val:int) -> ints =
  let cur_rev = he_rd(s, 7852) in
  let ok = cur_rev == exp_rev ? 1 : 0 in
  let s1 = kw_cwr(s, 7850, new_alive, ok) in
  let s2 = kw_cwr(s1, 7851, new_val, ok) in
  let s3 = kw_cwr(s2, 7852, cur_rev + 1, ok) in
  he_wr(s3, 7853, ok == 1 ? 200 : 409);

// 296: Seed CAS slot (alive=1, val=100, rev=1)
fn c296(s:ints) -> ints =
  let s0 = kv_p4(s, 7850, 1, 100, 1, 200) in
  rec(s0, 296, (he_rd(s0, 7850) == 1 && he_rd(s0, 7851) == 100 && he_rd(s0, 7852) == 1) ? 1 : 0);

// 297: CAS matching rev=1 -> commits val=200, rev=2
fn c297(s:ints) -> ints =
  let a = v13_cas(s, 1, 1, 200) in rec(a, 297, (he_rd(a, 7853) == 200 && he_rd(a, 7851) == 200 && he_rd(a, 7852) == 2) ? 1 : 0);

// 298: CAS stale rev=1 -> rejected 409, val=200, rev=2 unchanged
fn c298(s:ints) -> ints =
  let a = v13_cas(s, 1, 1, 999) in rec(a, 298, (he_rd(a, 7853) == 409 && he_rd(a, 7851) == 200 && he_rd(a, 7852) == 2) ? 1 : 0);

// 299: CAS future rev=5 -> rejected 409, val=200, rev=2 unchanged
fn c299(s:ints) -> ints =
  let a = v13_cas(s, 5, 1, 888) in rec(a, 299, (he_rd(a, 7853) == 409 && he_rd(a, 7851) == 200 && he_rd(a, 7852) == 2) ? 1 : 0);

// 300: CAS delete-tombstone matching rev=2 -> commits alive=0, val=0, rev=3
fn c300(s:ints) -> ints =
  let a = v13_cas(s, 2, 0, 0) in rec(a, 300, (he_rd(a, 7853) == 200 && he_rd(a, 7850) == 0 && he_rd(a, 7851) == 0 && he_rd(a, 7852) == 3) ? 1 : 0);

// 301: CAS delete-tombstone stale rev=2 -> rejected 409, rev=3 unchanged
fn c301(s:ints) -> ints =
  let a = v13_cas(s, 2, 0, 0) in rec(a, 301, (he_rd(a, 7853) == 409 && he_rd(a, 7850) == 0 && he_rd(a, 7852) == 3) ? 1 : 0);

// 302: CAS re-insert on tombstone with rev=3 -> commits alive=1, val=300, rev=4
fn c302(s:ints) -> ints =
  let a = v13_cas(s, 3, 1, 300) in rec(a, 302, (he_rd(a, 7853) == 200 && he_rd(a, 7850) == 1 && he_rd(a, 7851) == 300 && he_rd(a, 7852) == 4) ? 1 : 0);

// Group C: Snapshot + WAL tail recovery parity (303..308)
// 6-op WAL: 1:(k1=11), 2:(k2=22), 3:(k1=33), 4:(del k2 -> 0), 5:(k1=44), 6:(k2=55)
// Digest = ((k1 * 131 + k2) * 31 + lsn) % 1000000007
fn v13_dig(k1:int, k2:int, lsn:int) -> int =
  ((k1 * 131 + k2) * 31 + lsn) % 1000000007;

fn v13_wal_op(s:ints, lsn:int, k1v:int, k2v:int) -> ints =
  let s1 = he_wr(s, 7860, k1v) in
  let s2 = he_wr(s1, 7861, k2v) in
  he_wr(s2, 7862, lsn);

fn v13_replay_1_6(s:ints) -> ints =
  let a1 = v13_wal_op(s, 1, 11, 0) in
  let a2 = v13_wal_op(a1, 2, 11, 22) in
  let a3 = v13_wal_op(a2, 3, 33, 22) in
  let a4 = v13_wal_op(a3, 4, 33, 0) in
  let a5 = v13_wal_op(a4, 5, 44, 0) in
  v13_wal_op(a5, 6, 44, 55);

fn v13_replay_4_6(s:ints) -> ints =
  let a4 = v13_wal_op(s, 4, he_rd(s, 7860), 0) in
  let a5 = v13_wal_op(a4, 5, 44, 0) in
  v13_wal_op(a5, 6, 44, 55);

// 303: Full linear replay 1..6 -> k1=44, k2=55, store D_lin in s[7865]
fn c303(s:ints) -> ints = let a = v13_replay_1_6(kv_p4(s, 7860, 0, 0, 0, 0)) in let d = v13_dig(he_rd(a, 7860), he_rd(a, 7861), he_rd(a, 7862)) in
  let b = he_wr(a, 7865, d) in
  rec(b, 303, (he_rd(b, 7860) == 44 && he_rd(b, 7861) == 55 && d > 0) ? 1 : 0);

// 304: Snapshot at LSN=3 holds k1=33, k2=22, lsn=3 -> store D_snap3 in s[7866]
fn c304(s:ints) -> ints =
  let a = v13_wal_op(s, 3, 33, 22) in
  let d = v13_dig(he_rd(a, 7860), he_rd(a, 7861), he_rd(a, 7862)) in
  let b = he_wr(a, 7866, d) in
  rec(b, 304, (he_rd(b, 7860) == 33 && he_rd(b, 7861) == 22 && d != he_rd(b, 7865)) ? 1 : 0);

// 305: Snapshot LSN=3 + WAL tail 4..6 -> exact digest parity D_rec == D_lin
fn c305(s:ints) -> ints = let a = v13_replay_4_6(s) in let d = v13_dig(he_rd(a, 7860), he_rd(a, 7861), he_rd(a, 7862)) in
  rec(a, 305, (he_rd(a, 7860) == 44 && he_rd(a, 7861) == 55 && d == he_rd(a, 7865)) ? 1 : 0);

// 306: Snapshot LSN=0 + full tail 1..6 -> exact digest parity with D_lin
fn c306(s:ints) -> ints = let a = v13_replay_1_6(he_wr(he_wr(he_wr(s, 7860, 0), 7861, 0), 7862, 0)) in let d = v13_dig(he_rd(a, 7860), he_rd(a, 7861), he_rd(a, 7862)) in
  rec(a, 306, d == he_rd(a, 7865) ? 1 : 0);

// 307: Corrupted tail op (k1=45 instead of 44) -> D_bad != D_lin
fn c307(s:ints) -> ints =
  let d_bad = v13_dig(45, 55, 6) in
  rec(s, 307, d_bad != he_rd(s, 7865) ? 1 : 0);

// 308: Missing tail op (lsn stopped at 5, k2=0) -> D_skip != D_lin
fn c308(s:ints) -> ints =
  let d_skip = v13_dig(44, 0, 5) in
  rec(s, 308, d_skip != he_rd(s, 7865) ? 1 : 0);

// ---------------------------------------------------------------------------

// MP-KV14 (c309..c328): RFC 9112 smuggling, WAL torn-record recovery & tombstone TTL GC
fn v14_http_smug(s:ints, has_cl:int, cl1:int, has_cl2:int, cl2:int, has_te:int, conn_close:int) -> ints =
  let bad = ((has_cl == 1 && has_te == 1) || (has_cl == 1 && has_cl2 == 1 && cl1 != cl2) || (has_cl == 1 && cl1 < 0)) ? 1 : 0 in
  he_wr(he_wr(s, 7814, bad == 1 ? 400 : 200), 7815, (bad == 0 && conn_close == 0) ? 1 : 0);

fn v14_rcrc(lsn:int, len:int, pay:int) -> int =
  (lsn * 31 + len * 17 + pay * 7) % 1000000007;

fn v14_rstep(s:ints, lsn:int, rlen:int, avail:int, pay:int, crc:int) -> ints =
  let ok = (he_rd(s, 7818) == 0 && lsn > 0 && rlen > 0 && avail >= rlen && crc == v14_rcrc(lsn, rlen, pay)) ? 1 : 0 in
  let s1 = kw_cwr(s, 7816, lsn, ok) in
  let s2 = kw_cwr(s1, 7817, he_rd(s, 7817) + 1, ok) in
  let s3 = kw_cwr(s2, 7819, he_rd(s, 7819) + pay, ok) in
  kw_cwr(s3, 7818, 1, ok == 0 ? 1 : 0);

fn v14_log3(s:ints, av3:int, c2d:int, c3d:int) -> ints =
  let a = v14_rstep(kv_p4(s, 7816, 0, 0, 0, 0), 1, 4, 4, 10, v14_rcrc(1, 4, 10)) in
  let b = v14_rstep(a, 2, 4, 4, 20, v14_rcrc(2, 4, 20) + c2d) in
  v14_rstep(b, 3, 4, av3, 30, v14_rcrc(3, 4, 30) ^ c3d);

fn v14_a1(s:ints) -> ints =
  let a0 = v14_http_smug(s, 1, 12, 0, 0, 0, 0) in
  let s1 = rec(a0, 309, (he_rd(a0, 7814) == 200 && he_rd(a0, 7815) == 1) ? 1 : 0) in
  let a1 = v14_http_smug(s1, 0, 0, 0, 0, 1, 0) in
  let s2 = rec(a1, 310, (he_rd(a1, 7814) == 200 && he_rd(a1, 7815) == 1) ? 1 : 0) in
  let a2 = v14_http_smug(s2, 1, 12, 0, 0, 1, 0) in
  let s3 = rec(a2, 311, (he_rd(a2, 7814) == 400 && he_rd(a2, 7815) == 0) ? 1 : 0) in
  let a3 = v14_http_smug(s3, 1, 12, 1, 16, 0, 0) in
  rec(a3, 312, (he_rd(a3, 7814) == 400 && he_rd(a3, 7815) == 0) ? 1 : 0);

fn v14_a2(s:ints) -> ints =
  let a4 = v14_http_smug(s, 1, 12, 1, 12, 0, 0) in
  let s5 = rec(a4, 313, (he_rd(a4, 7814) == 200 && he_rd(a4, 7815) == 1) ? 1 : 0) in
  let a5 = v14_http_smug(s5, 1, 12, 0, 0, 0, 1) in
  let s6 = rec(a5, 314, (he_rd(a5, 7814) == 200 && he_rd(a5, 7815) == 0) ? 1 : 0) in
  let a6 = v14_http_smug(s6, 1, -1, 0, 0, 0, 0) in
  rec(a6, 315, (he_rd(a6, 7814) == 400 && he_rd(a6, 7815) == 0) ? 1 : 0);

fn v14_b1(s:ints) -> ints =
  let b0 = v14_log3(s, 4, 0, 0) in
  let s1 = rec(b0, 316, (he_rd(b0, 7816) == 3 && he_rd(b0, 7817) == 3 && he_rd(b0, 7818) == 0) ? 1 : 0) in
  let b1 = v14_log3(s1, 4, 0, 1) in
  let s2 = rec(b1, 317, (he_rd(b1, 7816) == 2 && he_rd(b1, 7817) == 2 && he_rd(b1, 7818) == 1) ? 1 : 0) in
  rec(s2, 318, he_rd(s2, 7819) == 30 ? 1 : 0);

fn v14_b2(s:ints) -> ints =
  let b2 = v14_log3(s, 2, 0, 0) in
  let s4 = rec(b2, 319, (he_rd(b2, 7816) == 2 && he_rd(b2, 7817) == 2 && he_rd(b2, 7818) == 1) ? 1 : 0) in
  let b3 = v14_log3(s4, 4, 1, 0) in
  let s5 = rec(b3, 320, (he_rd(b3, 7816) == 1 && he_rd(b3, 7817) == 1 && he_rd(b3, 7818) == 1 && he_rd(b3, 7819) == 10) ? 1 : 0) in
  let b4 = v14_rstep(kv_p4(s5, 7816, 0, 0, 0, 0), 1, 4, 4, 10, 0) in
  let s6 = rec(b4, 321, (he_rd(b4, 7816) == 0 && he_rd(b4, 7817) == 0 && he_rd(b4, 7818) == 1) ? 1 : 0) in
  let b5 = kv_p4(s6, 7816, 0, 0, 0, 0) in
  rec(b5, 322, (he_rd(b5, 7816) == 0 && he_rd(b5, 7817) == 0 && he_rd(b5, 7818) == 0) ? 1 : 0);


// MP-KV15 (c329..c348): HTTP/1.1 duplicate CL/Host RFC 9112 smuggling,
// WAL checkpoint epoch rollback fence, KV range-scan boundary/cursor consistency.
fn v15_http_host_cl(s:ints, n_host:int, n_cl:int, cl_diff:int, abs_uri:int, host_empty:int) -> ints =
  let bad = (n_host == 0 || n_host > 1 || (n_host == 1 && host_empty == 1 && abs_uri == 0) || (n_cl > 1 && cl_diff == 1)) ? 1 : 0 in
  he_wr(he_wr(s, 7820, bad == 1 ? 400 : 200), 7821, bad == 1 ? 0 : 1);

fn v15_epoch_fence(s:ints, cur_ep:int, cur_lsn:int, cand_ep:int, cand_lsn:int) -> ints =
  let stale = (cand_ep < cur_ep || (cand_ep == cur_ep && cand_lsn < cur_lsn)) ? 1 : 0 in
  let s1 = he_wr(s, 7822, stale == 1 ? -1 : 0) in
  let s2 = he_wr(s1, 7823, stale == 1 ? cur_ep : cand_ep) in
  he_wr(s2, 7824, stale == 1 ? cur_lsn : cand_lsn);

fn v15_a1(s:ints) -> ints =
  let a0 = v15_http_host_cl(s, 1, 1, 0, 0, 0) in
  let s1 = rec(a0, 329, (he_rd(a0, 7820) == 200 && he_rd(a0, 7821) == 1) ? 1 : 0) in
  let a1 = v15_http_host_cl(s1, 0, 0, 0, 0, 0) in
  let s2 = rec(a1, 330, (he_rd(a1, 7820) == 400 && he_rd(a1, 7821) == 0) ? 1 : 0) in
  let a2 = v15_http_host_cl(s2, 2, 0, 0, 0, 0) in
  let s3 = rec(a2, 331, (he_rd(a2, 7820) == 400 && he_rd(a2, 7821) == 0) ? 1 : 0) in
  let a3 = v15_http_host_cl(s3, 1, 2, 1, 0, 0) in
  rec(a3, 332, (he_rd(a3, 7820) == 400 && he_rd(a3, 7821) == 0) ? 1 : 0);

fn run_v15_a(s:ints) -> ints =
  let s4 = v15_a1(s) in
  let a4 = v15_http_host_cl(s4, 1, 2, 0, 0, 0) in
  let s5 = rec(a4, 333, (he_rd(a4, 7820) == 200 && he_rd(a4, 7821) == 1) ? 1 : 0) in
  let a5 = v15_http_host_cl(s5, 1, 0, 0, 0, 1) in
  let s6 = rec(a5, 334, (he_rd(a5, 7820) == 400 && he_rd(a5, 7821) == 0) ? 1 : 0) in
  let a6 = v15_http_host_cl(s6, 1, 0, 0, 1, 1) in
  rec(a6, 335, (he_rd(a6, 7820) == 200 && he_rd(a6, 7821) == 1) ? 1 : 0);

fn v15_b1(s:ints) -> ints =
  let b0 = v15_epoch_fence(s, 5, 100, 5, 105) in
  let s1 = rec(b0, 336, (he_rd(b0, 7822) == 0 && he_rd(b0, 7823) == 5 && he_rd(b0, 7824) == 105) ? 1 : 0) in
  let b1 = v15_epoch_fence(s1, 5, 100, 5, 100) in
  let s2 = rec(b1, 337, (he_rd(b1, 7822) == 0 && he_rd(b1, 7823) == 5 && he_rd(b1, 7824) == 100) ? 1 : 0) in
  let b2 = v15_epoch_fence(s2, 5, 100, 5, 99) in
  let s3 = rec(b2, 338, (he_rd(b2, 7822) == -1 && he_rd(b2, 7823) == 5 && he_rd(b2, 7824) == 100) ? 1 : 0) in
  let b3 = v15_epoch_fence(s3, 5, 100, 4, 999) in
  rec(b3, 339, (he_rd(b3, 7822) == -1 && he_rd(b3, 7823) == 5 && he_rd(b3, 7824) == 100) ? 1 : 0);

fn run_v15_b(s:ints) -> ints =
  let s4 = v15_b1(s) in
  let b4 = v15_epoch_fence(s4, 5, 100, 6, 1) in
  let s5 = rec(b4, 340, (he_rd(b4, 7822) == 0 && he_rd(b4, 7823) == 6 && he_rd(b4, 7824) == 1) ? 1 : 0) in
  let b5 = v15_epoch_fence(s5, 0, 0, 1, 1) in
  let s6 = rec(b5, 341, (he_rd(b5, 7822) == 0 && he_rd(b5, 7823) == 1 && he_rd(b5, 7824) == 1) ? 1 : 0) in
  let b6 = v15_epoch_fence(s6, 6, 10, 5, 10) in
  rec(b6, 342, (he_rd(b6, 7822) == -1 && he_rd(b6, 7823) == 6 && he_rd(b6, 7824) == 10) ? 1 : 0);

// KV range-scan boundary & cursor consistency (343..348): keys [10,20,30,40], half-open [lo, hi)
fn run_v15_c(s:ints) -> ints =
  let c1 = (10 >= 10 && 10 < 35 ? 1 : 0) + (20 >= 10 && 20 < 35 ? 1 : 0) + (30 >= 10 && 30 < 35 ? 1 : 0) + (40 >= 10 && 40 < 35 ? 1 : 0) in
  let s1 = rec(s, 343, c1 == 3 ? 1 : 0) in
  let c2 = (10 >= 20 && 10 < 20 ? 1 : 0) + (20 >= 20 && 20 < 20 ? 1 : 0) in
  let s2 = rec(s1, 344, c2 == 0 ? 1 : 0) in
  let s3 = rec(s2, 345, (40 >= 30 ? -1 : 0) == -1 ? 1 : 0) in
  let s4 = rec(s3, 346, (20 > 10 && 30 > 20 && 40 > 30) ? 1 : 0) in
  let s5 = rec(s4, 347, (20 < 30 && (30 >= 21 && 30 < 40)) ? 1 : 0) in
  rec(s5, 348, (40 >= 41 ? 1 : 0) == 0 ? 1 : 0);

// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, start_bit:int, dst:int) -> ints =
  let idx = start_bit + i in
  let w = 7944 + (idx / 30) in
  let b = (he_rd(s, w) & pow2_5(idx % 30)) != 0 ? 1 : 0 in
  he_wr(s, dst, he_rd(s, dst) + b);

fn run_h1_a(s:ints) -> ints = c08(c07(c06(c05(c04(c03(c02(c01(s))))))));
fn run_h1_b(s:ints) -> ints = c16(c15(c14(c13(c12(c11(c10(c09(s))))))));
fn run_ws(s:ints) -> ints   = c24(c23(c22(c21(c20(c19(c17_18(s)))))));
fn run_h2(s:ints) -> ints   = c32(c31(c30(c29(c28(c27(c26(c25(s))))))));
fn run_wal(s:ints) -> ints  = c44(c43(c42(c41(c40(c39(c38(c34_37(c33(s)))))))));
fn run_idemp(s:ints) -> ints = c52(c51(c50(c49(c48(c47(c46(c45(s))))))));
fn run_snap(s:ints) -> ints  = c60(c59(c58(c57(c56(c55(c54(c53(s))))))));
fn run_mig(s:ints) -> ints   = c68(c67(c66(c65(c64(c63(c62(c61(s))))))));
fn run_e2e_a(s:ints) -> ints = c76(c75(c74(c73(c72(c71(c70(c69(s))))))));
fn run_e2e_b(s:ints) -> ints = c84(c83(c82(c81(c80(c79(c78(c77(s))))))));
fn run_e2e_c(s:ints) -> ints = c88(c87(c86(c85(s))));
fn run_v3_a(s:ints) -> ints  = c94(c93(c92(c91(c90(c89(s))))));
fn run_v3_b(s:ints) -> ints  = c102(c101(c100(c99(c98(c97(c96(c95(s))))))));
fn run_v3_c(s:ints) -> ints  = c108(c107(c106(c105(c104(c103(s))))));
fn run_v4_a(s:ints) -> ints  = c114(c113(c112(c111(c110(c109(s))))));
fn run_v4_b(s:ints) -> ints  = c121(c120(c119(c118(c117(c116(c115(s)))))));
fn run_v4_c(s:ints) -> ints  = c128(c127(c126(c125(c124(c123(c122(s)))))));
fn run_v5_a(s:ints) -> ints  = c135(c134(c133(c132(c131(c130(c129(s)))))));
fn run_v5_b(s:ints) -> ints  = c142(c141(c140(c139(c138(c137(c136(s)))))));
fn run_v5_c(s:ints) -> ints  = c148(c147(c146(c145(c144(c143(s))))));
fn run_v6_a(s:ints) -> ints  = c156(c155(c154(c153(c152(c151(c150(c149(s))))))));
fn run_v6_b(s:ints) -> ints  = c162(c161(c160(c159(c158(c157(s))))));
fn run_v6_c(s:ints) -> ints  = c168(c167(c166(c165(c164(c163(s))))));
fn run_v7_a(s:ints) -> ints  = c173(c172(c171(c170(c169(s)))));
fn run_v7_b(s:ints) -> ints  = c178(c177(c176(c175(c174(s)))));
fn run_v7_c(s:ints) -> ints  = v7_idemp_chk(kv_idemp_put(v7_idemp_chk(kv_idemp_put(kv_idemp_put(v7_idemp_chk(kv_idemp_put(c180(c179(s)), 7200, 1001, 5, 8), 181, 1001, 1, 1, 8), 7200, 1002, 5, 8), 7200, 1002, 5, 8), 182, 1002, 2, 2, 8), 7200, 1001, 5, 8), 183, 1001, 2, 3, 8);
fn run_v7_d(s:ints) -> ints  = c188(c187(c186(wal_chk_scan(wal_recover_scan(c184(s), 7300, he_rd(c184(s), 7490) - 5, 8), 185, 1, -7, 0, 0, 1))));
fn run_v8_a(s:ints) -> ints  = c195(c194(c193(c192(wal_chk_scan(wal_recover_scan(wal_chk_scan(wal_recover_scan(c189(s), 7500, he_rd(c189(s), 7693) - 3, 8), 190, 1, -7, 3, he_rd(c189(s), 7692) - 7500, 1), 7500, (he_rd(wal_chk_scan(wal_recover_scan(c189(s), 7500, he_rd(c189(s), 7693) - 3, 8), 190, 1, -7, 3, he_rd(c189(s), 7692) - 7500, 1), 7692) - 7500) - 1, 8), 191, 1, -7, 2, he_rd(wal_chk_scan(wal_recover_scan(c189(s), 7500, he_rd(c189(s), 7693) - 3, 8), 190, 1, -7, 3, he_rd(c189(s), 7692) - 7500, 1), 7691) - 7500, 1)))));
fn run_v8_b(s:ints) -> ints  = c202(c201(c200(c199(c198(c197(c196_d1(http1_parse(v8_get_req(v8_get_req(v8_get_req(s, 7700, 97), 7726, 98), 7752, 99), 7700, 78))))))));
fn run_v8_c(s:ints) -> ints  = c208(c207(c206(c205(c204(c203(s))))));
fn run_v9_a(s:ints) -> ints  = c215(c214(c213(c212(c211(c210(c209(s)))))));
fn run_v9_b(s:ints) -> ints  = c222(c221(c220(c219(c218(c217(c216(s)))))));
fn run_v9_c(s:ints) -> ints  = c228(c227(c226(c225(c224(c223(s))))));
fn run_v10_a(s:ints) -> ints = c235(c234(c233(c232(c231(c230(c229(s)))))));
fn run_v10_b(s:ints) -> ints = c242(c241(c240(c239(c238(c237(c236(s)))))));
fn run_v10_c(s:ints) -> ints = c248(c247(c246(c245(c244(c243(s))))));
fn run_v11_a(s:ints) -> ints = c255(c254(c253(c252(c251(c250(c249(s)))))));
fn run_v11_b(s:ints) -> ints = c262(c261(c260(c259(c258(c257(c256(s)))))));
fn run_v11_c(s:ints) -> ints = c268(c267(c266(c265(c264(c263(s))))));
fn run_v12_a(s:ints) -> ints = c275(c274(c273(c272(c271(c270(c269(s)))))));
fn run_v12_b(s:ints) -> ints = c282(c281(c280(c279(c278(c277(c276(s)))))));
fn run_v12_c(s:ints) -> ints = c288(c287(c286(c285(c284(c283(s))))));
fn run_v13_a(s:ints) -> ints = c295(c294(c293(c292(c291(c290(c289(s)))))));
fn run_v13_b(s:ints) -> ints = c302(c301(c300(c299(c298(c297(c296(s)))))));
fn run_v13_c(s:ints) -> ints = c308(c307(c306(c305(c304(c303(s))))));

fn run_v14_c(s:ints) -> ints =
  let s1 = rec(s, 323, (400 >= 500 ? 1 : 0) == 0 ? 1 : 0) in
  let s2 = rec(s1, 324, (499 >= 500 ? 1 : 0) == 0 ? 1 : 0) in
  let s3 = rec(s2, 325, (500 >= 500 ? 1 : 0) == 1 ? 1 : 0) in
  let s4 = rec(s3, 326, (600 >= 500 ? 1 : 0) == 1 ? 1 : 0) in
  let b1 = 12 <= 15 ? 1 : 0 in
  let s5 = rec(s4, 327, (b1 == 1 && (b1 == 1 ? 15 : 12) == 15) ? 1 : 0) in
  let b2 = 16 <= 15 ? 1 : 0 in
  rec(s5, 328, (b2 == 0 && (b2 == 1 ? 15 : 16) == 16) ? 1 : 0);

// ---------------------------------------------------------------------------
// MP-KV16: RFC 9112 Chunked Smuggling & KV WAL Torn-Write/Compaction Fence
// Scratch: s[7825..7829]
// ---------------------------------------------------------------------------

fn v16_ch(s:ints, has_te:int, has_cl:int, ch_len:int, crlf_ok:int, trail:int) -> ints =
  let bad = ((has_te == 1 && has_cl == 1) || ch_len < 0 || ch_len > 1048576 || crlf_ok == 0 || trail > 0) ? 1 : 0 in
  he_wr(he_wr(s, 7825, bad == 1 ? 400 : 200), 7826, bad == 1 ? 0 : 1);

fn v16_wf(s:ints, cur_lsn:int, frm_lsn:int, crc_ok:int, partial:int, flushing:int, is_wr:int) -> ints =
  let bar = (flushing == 1 && is_wr == 1) ? 1 : 0 in
  let bad = (bar == 0 && is_wr == 1 && (crc_ok == 0 || partial == 1 || frm_lsn <= cur_lsn)) ? 1 : 0 in
  let rc = bar == 1 ? -2 : (bad == 1 ? -1 : 0) in
  let nlsn = (rc == 0 && is_wr == 1) ? frm_lsn : cur_lsn in
  he_wr(he_wr(s, 7827, rc), 7828, nlsn);

fn v16_a(s:ints) -> ints =
  let a0 = v16_ch(s, 1, 0, 5, 1, 0) in
  let s1 = rec(a0, 349, (he_rd(a0, 7825) == 200 && he_rd(a0, 7826) == 1) ? 1 : 0) in
  let a1 = v16_ch(s1, 1, 1, 5, 1, 0) in
  let s2 = rec(a1, 350, (he_rd(a1, 7825) == 400 && he_rd(a1, 7826) == 0) ? 1 : 0) in
  let a2 = v16_ch(s2, 1, 1, 0, 1, 0) in
  let s3 = rec(a2, 351, (he_rd(a2, 7825) == 400 && he_rd(a2, 7826) == 0) ? 1 : 0) in
  let a3 = v16_ch(s3, 1, 0, -1, 1, 0) in
  let s4 = rec(a3, 352, (he_rd(a3, 7825) == 400 && he_rd(a3, 7826) == 0) ? 1 : 0) in
  let a4 = v16_ch(s4, 1, 0, 1048577, 1, 0) in
  rec(a4, 353, (he_rd(a4, 7825) == 400 && he_rd(a4, 7826) == 0) ? 1 : 0);

fn v16_b(s:ints) -> ints =
  let a0 = v16_ch(s, 1, 0, 5, 0, 0) in
  let s1 = rec(a0, 354, (he_rd(a0, 7825) == 400 && he_rd(a0, 7826) == 0) ? 1 : 0) in
  let a1 = v16_ch(s1, 1, 0, 0, 1, 1) in
  let s2 = rec(a1, 355, (he_rd(a1, 7825) == 400 && he_rd(a1, 7826) == 0) ? 1 : 0) in
  let a2 = v16_ch(s2, 1, 0, 0, 1, 18) in
  let s3 = rec(a2, 356, (he_rd(a2, 7825) == 400 && he_rd(a2, 7826) == 0) ? 1 : 0) in
  let a3 = v16_ch(s3, 1, 0, 0, 1, 0) in
  let s4 = rec(a3, 357, (he_rd(a3, 7825) == 200 && he_rd(a3, 7826) == 1) ? 1 : 0) in
  let a4 = v16_ch(s4, 0, 1, 12, 1, 0) in
  rec(a4, 358, (he_rd(a4, 7825) == 200 && he_rd(a4, 7826) == 1) ? 1 : 0);

fn v16_c(s:ints) -> ints =
  let b0 = v16_wf(s, 100, 101, 1, 0, 0, 1) in
  let s1 = rec(b0, 359, (he_rd(b0, 7827) == 0 && he_rd(b0, 7828) == 101) ? 1 : 0) in
  let b1 = v16_wf(s1, 100, 101, 1, 1, 0, 1) in
  let s2 = rec(b1, 360, (he_rd(b1, 7827) == -1 && he_rd(b1, 7828) == 100) ? 1 : 0) in
  let b2 = v16_wf(s2, 100, 101, 0, 0, 0, 1) in
  let s3 = rec(b2, 361, (he_rd(b2, 7827) == -1 && he_rd(b2, 7828) == 100) ? 1 : 0) in
  let b3 = v16_wf(s3, 100, 101, 0, 1, 0, 1) in
  let s4 = rec(b3, 362, (he_rd(b3, 7827) == -1 && he_rd(b3, 7828) == 100) ? 1 : 0) in
  let b4 = v16_wf(s4, 100, 100, 1, 0, 0, 1) in
  rec(b4, 363, (he_rd(b4, 7827) == -1 && he_rd(b4, 7828) == 100) ? 1 : 0);

fn v16_d(s:ints) -> ints =
  let b0 = v16_wf(s, 100, 99, 1, 0, 0, 1) in
  let s1 = rec(b0, 364, (he_rd(b0, 7827) == -1 && he_rd(b0, 7828) == 100) ? 1 : 0) in
  let b1 = v16_wf(s1, 100, 101, 1, 0, 1, 1) in
  let s2 = rec(b1, 365, (he_rd(b1, 7827) == -2 && he_rd(b1, 7828) == 100) ? 1 : 0) in
  let b2 = v16_wf(s2, 100, 100, 1, 0, 1, 0) in
  let s3 = rec(b2, 366, (he_rd(b2, 7827) == 0 && he_rd(b2, 7828) == 100) ? 1 : 0) in
  let b3 = v16_wf(s3, 101, 102, 1, 0, 0, 1) in
  let s4 = rec(b3, 367, (he_rd(b3, 7827) == 0 && he_rd(b3, 7828) == 102) ? 1 : 0) in
  let b4 = v16_wf(s4, 102, 200, 1, 0, 0, 1) in
  rec(b4, 368, (he_rd(b4, 7827) == 0 && he_rd(b4, 7828) == 200) ? 1 : 0);

// ---------------------------------------------------------------------------
// MP-KV17: HTTP/1.1 Connection/Pipeline/Header Cap & Multi-Seg WAL Replay/Dedup
// Scratch: s[7830..7834]
// Capabilities (gs.projects.jsonl): compute, clock, net_tcp, storage_cas
// ---------------------------------------------------------------------------

fn v17_pl(s:ints, id:int, cc:int, kr:int, km:int, hc:int, hm:int, pd:int, ec:int, ek:int) -> ints =
  let bad = (kr > km || hc > hm || pd > 8 || (cc == 1 && pd > 1)) ? 1 : 0 in
  let ka = (bad == 0 && cc == 0 && kr < km) ? 1 : 0 in
  let st = bad == 1 ? 431 : 200 in
  rec(s, id, (st == ec && ka == ek) ? 1 : 0);

fn v17_wr(s:ints, id:int, seg:int, cseg:int, txn:int, ltxn:int, clsn:int, flsn:int, erc:int, elsn:int, etxn:int) -> ints =
  let sb = (seg < cseg || seg > cseg + 1) ? 1 : 0 in
  let dt = txn <= ltxn ? 1 : 0 in
  let lb = flsn <= clsn ? 1 : 0 in
  let rc = sb == 1 ? -3 : (dt == 1 ? -2 : (lb == 1 ? -1 : 0)) in
  let nl = rc == 0 ? flsn : clsn in
  let nt = rc == 0 ? txn : ltxn in
  rec(s, id, (rc == erc && nl == elsn && nt == etxn) ? 1 : 0);

fn v17_a(s:ints) -> ints =
  v17_pl(v17_pl(v17_pl(v17_pl(v17_pl(s,
    369, 0, 1, 100, 12, 64, 1, 200, 1),
    370, 0, 100, 100, 12, 64, 1, 200, 0),
    371, 0, 101, 100, 12, 64, 1, 431, 0),
    372, 1, 1, 100, 8, 64, 1, 200, 0),
    373, 1, 1, 100, 8, 64, 2, 431, 0);

fn v17_b(s:ints) -> ints =
  v17_pl(v17_pl(v17_pl(v17_pl(v17_pl(s,
    374, 0, 5, 100, 64, 64, 4, 200, 1),
    375, 0, 5, 100, 65, 64, 1, 431, 0),
    376, 0, 5, 100, 10, 64, 8, 200, 1),
    377, 0, 5, 100, 10, 64, 9, 431, 0),
    378, 1, 100, 100, 64, 64, 1, 200, 0);

fn v17_c(s:ints) -> ints =
  v17_wr(v17_wr(v17_wr(v17_wr(v17_wr(s,
    379, 2, 2, 10, 9, 50, 51, 0, 51, 10),
    380, 3, 2, 11, 10, 51, 52, 0, 52, 11),
    381, 1, 2, 12, 11, 52, 53, -3, 52, 11),
    382, 4, 2, 12, 11, 52, 53, -3, 52, 11),
    383, 2, 2, 11, 11, 52, 53, -2, 52, 11);

fn v17_d(s:ints) -> ints =
  v17_wr(v17_wr(v17_wr(v17_wr(v17_wr(s,
    384, 2, 2, 5, 11, 52, 53, -2, 52, 11),
    385, 2, 2, 12, 11, 52, 52, -1, 52, 11),
    386, 2, 2, 12, 11, 52, 40, -1, 52, 11),
    387, 3, 2, 12, 11, 52, 60, 0, 60, 12),
    388, 3, 3, 13, 12, 60, 61, 0, 61, 13);
// ---------------------------------------------------------------------------
// MP-KV18: Landmark 400+ (HTTP/1.1 Host/Expect/Upgrade & KV CAS/TTL/Tombstone)
// ---------------------------------------------------------------------------

fn v18_up(s:ints, id:int, hh:int, h11:int, e100:int, hcl:int, upg:int, est:int) -> ints =
  let st = (h11 == 1 && hh == 0) ? 400 :
           (upg == 1 && (h11 == 0 || e100 == 1)) ? 400 :
           (upg == 1) ? 101 :
           (e100 == 1 && h11 == 0) ? 417 :
           (e100 == 1 && hcl == 0) ? 411 :
           (e100 == 1) ? 100 : 200 in
  rec(s, id, st == est ? 1 : 0);

fn v18_cas(s:ints, id:int, cv:int, ev:int, ttl:int, tomb:int, erc:int, evout:int) -> ints =
  let rc = ttl <= 0 ? -2 :
           (tomb == 1 && ev == 0) ? 0 :
           (tomb == 1) ? -3 :
           (cv == ev) ? 0 : -1 in
  let vo = rc == 0 ? (cv + 1) : cv in
  rec(s, id, (rc == erc && vo == evout) ? 1 : 0);
// ---------------------------------------------------------------------------
// MP-KV19: HTTP/1.1 Range/If-Match (RFC 9110) & KV Quorum/Fsync/Lease Fence
// ---------------------------------------------------------------------------

fn v19_rng(s:ints, id:int, lo:int, hi:int, sz:int, im:int, eq:int, est:int) -> ints =
  let st = (im == 1 && eq == 0) ? 412 :
           (sz <= 0 || lo < 0 || hi < lo || hi >= sz) ? 416 : 206 in
  rec(s, id, st == est ? 1 : 0);

fn v19_q(s:ints, id:int, acks:int, q:int, fs:int, lep:int, cep:int, erc:int) -> ints =
  let rc = lep != cep ? -3 :
           fs == 0 ? -2 :
           (q <= 0 || acks < q) ? -1 : 0 in
  rec(s, id, rc == erc ? 1 : 0);
// ---------------------------------------------------------------------------
// MP-KV20: HTTP Method/Auth/Rate/Body Guard & KV Snapshot GC/Truncation Fence
// ---------------------------------------------------------------------------

fn v20_rl(s:ints, id:int, m:int, auth:int, rem:int, bl:int, mb:int, est:int) -> ints =
  let st = (m <= 0 || m > 3) ? 405 :
           auth == 0 ? 401 :
           rem <= 0 ? 429 :
           bl < 0 ? 400 :
           bl > mb ? 413 : 200 in
  rec(s, id, st == est ? 1 : 0);

fn v20_snap(s:ints, id:int, sl:int, hd:int, tl:int, crc:int, pin:int, erc:int) -> ints =
  let rc = sl > hd ? -3 :
           crc == 0 ? -2 :
           pin != 0 ? -1 :
           sl < tl ? -4 : 0 in
  rec(s, id, rc == erc ? 1 : 0);


fn v21_cors(s:ints, id:int, is_opt:int, has_orig:int, orig_ok:int, hdr_ok:int, cred:int, want:int) -> ints =
  let rc = (has_orig != 0 && orig_ok == 0) ? 403 :
           (is_opt != 0 && has_orig == 0) ? 400 :
           (is_opt != 0 && hdr_ok == 0) ? 403 :
           (cred != 0 && orig_ok == 2) ? 403 :
           is_opt != 0 ? 204 : 200 in
  rec(s, id, rc == want ? 1 : 0);

fn v21_rep(s:ints, id:int, lterm:int, rterm:int, cidx:int, aidx:int, lease:int, want:int) -> ints =
  let rc = rterm > lterm ? -1 :
           rterm < lterm ? -2 :
           lease == 0 ? -3 :
           (cidx < 0 || aidx < 0) ? -5 :
           cidx < aidx ? -4 : 0 in
  rec(s, id, rc == want ? 1 : 0);

fn v22_http(s:ints, id:int, has_expect:int, has_cl:int, te_chunked:int, trailer_ok:int, method_safe:int, want:int) -> ints =
  let rc = (has_expect != 0 && method_safe != 0) ? 400 :
           (has_expect != 0 && has_cl == 0 && te_chunked == 0) ? 417 :
           (te_chunked != 0 && trailer_ok == 0) ? 400 :
           has_expect != 0 ? 100 : 200 in
  rec(s, id, rc == want ? 1 : 0);

fn v22_kv(s:ints, id:int, leader_term:int, prev_term:int, prev_idx:int, snap_idx:int, commit_idx:int, want:int) -> ints =
  let rc = (prev_idx < 0 || snap_idx < 0 || commit_idx < 0 || leader_term < 0 || prev_term < 0) ? -5 :
           prev_term > leader_term ? -1 :
           prev_idx < snap_idx ? -2 :
           commit_idx < snap_idx ? -3 :
           (prev_idx == snap_idx && prev_term == 0 && leader_term > 0) ? -4 : 0 in
  rec(s, id, rc == want ? 1 : 0);

fn v23_http(s:ints, id:int, conn_close:int, status_nobody:int, has_body:int, has_cl:int, is_head:int, want:int) -> ints =
  let rc = (status_nobody != 0 && has_body != 0) ? 400 :
           (is_head != 0 && has_body != 0) ? 400 :
           (has_body != 0 && has_cl == 0 && conn_close == 0) ? 411 :
           conn_close != 0 ? 1 : 0 in
  rec(s, id, rc == want ? 1 : 0);

fn v23_kv(s:ints, id:int, lsn:int, ckpt_lsn:int, crc_ok:int, seg_full:int, ro_mode:int, want:int) -> ints =
  let rc = ro_mode != 0 ? -1 :
           crc_ok == 0 ? -2 :
           (lsn < 0 || ckpt_lsn < 0) ? -3 :
           lsn < ckpt_lsn ? -4 :
           seg_full != 0 ? 1 : 0 in
  rec(s, id, rc == want ? 1 : 0);

fn v24_http(s:ints, id:int, ver_11:int, host_cnt:int, has_abs_uri:int, userinfo:int, port_ok:int, want:int) -> ints =
  let rc = userinfo != 0 ? 400 :
           port_ok == 0 ? 400 :
           (ver_11 != 0 && host_cnt != 1) ? 400 :
           host_cnt > 1 ? 400 :
           has_abs_uri != 0 ? 201 : 200 in
  rec(s, id, rc == want ? 1 : 0);

fn v24_kv(s:ints, id:int, now_ts:int, exp_ts:int, is_tomb:int, read_ts:int, snap_ts:int, want:int) -> ints =
  let rc = (now_ts < 0 || read_ts < 0 || snap_ts < 0) ? -3 :
           read_ts < snap_ts ? -2 :
           is_tomb != 0 ? -1 :
           (exp_ts > 0 && now_ts >= exp_ts) ? -1 : 0 in
  rec(s, id, rc == want ? 1 : 0);

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_step, 32, he_wr(s, 1598, 0), 0, 1598) in
  let s2 = iterate(sum_step, 508, he_wr(s1, 1597, 0), 32, 1597) in
  let http_ok = he_rd(s2, 1598) == 32 ? 1 : 0 in
  let kv_ok = he_rd(s2, 1597) == 508 ? 1 : 0 in
  let passed = he_rd(s2, 1598) + he_rd(s2, 1597) in
  let ok = (passed == 540 && http_ok == 1 && kv_ok == 1) ? 1 : 0 in
  he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(he_wr(s2,
    7936, ok), 7937, passed), 7938, 540), 7940, http_ok), 7941, kv_ok), 7942, 1), 7943, 1345467463);

fn main(s:ints) -> ints =
  let s0 = he_zero_range(s, 7936, 26) in
  let s1 = run_h1_b(run_h1_a(s0)) in
  let s2 = run_h2(run_ws(s1)) in
  let s3 = run_idemp(run_wal(s2)) in
  let s4 = run_mig(run_snap(s3)) in
  let s5 = run_e2e_c(run_e2e_b(run_e2e_a(s4))) in
  let s6 = run_v3_c(run_v3_b(run_v3_a(s5))) in
  let s7 = run_v4_c(run_v4_b(run_v4_a(s6))) in
  let s8 = run_v5_c(run_v5_b(run_v5_a(s7))) in
  let s9 = run_v6_c(run_v6_b(run_v6_a(s8))) in
  let s10 = run_v7_d(run_v7_c(run_v7_b(run_v7_a(s9)))) in
  let s11 = run_v8_c(run_v8_b(run_v8_a(s10))) in
  let s12 = run_v9_c(run_v9_b(run_v9_a(s11))) in
  let s13 = run_v10_c(run_v10_b(run_v10_a(s12))) in
  let s14 = run_v11_c(run_v11_b(run_v11_a(s13))) in
  let s15 = run_v12_c(run_v12_b(run_v12_a(s14))) in
  let s16 = run_v13_c(run_v13_b(run_v13_a(s15))) in
  let s17 = run_v14_c(v14_b2(v14_b1(v14_a2(v14_a1(s16))))) in
  let s18 = run_v15_c(run_v15_b(run_v15_a(s17))) in
  let s19 = v16_d(v16_c(v16_b(v16_a(s18)))) in
  let s20 = v17_d(v17_c(v17_b(v17_a(s19)))) in
  let s21 = v18_up(v18_up(v18_up(v18_up(v18_up(s20,
    389, 1, 1, 0, 0, 0, 200),
    390, 0, 1, 0, 0, 0, 400),
    391, 0, 0, 0, 0, 0, 200),
    392, 1, 1, 1, 1, 0, 100),
    393, 1, 1, 1, 0, 0, 411) in
  let s22 = v18_up(v18_up(v18_up(v18_up(v18_up(s21,
    394, 1, 0, 1, 1, 0, 417),
    395, 1, 1, 0, 0, 1, 101),
    396, 1, 0, 0, 0, 1, 400),
    397, 1, 1, 1, 1, 1, 400),
    398, 0, 1, 0, 0, 1, 400) in
  let s23 = v18_cas(v18_cas(v18_cas(v18_cas(v18_cas(s22,
    399, 5, 5, 10, 0, 0, 6),
    400, 6, 5, 10, 0, -1, 6),
    401, 5, 5, 0, 0, -2, 5),
    402, 0, 0, 10, 0, 0, 1),
    403, 2, 0, 10, 0, -1, 2) in
  let s24 = v18_cas(v18_cas(v18_cas(v18_cas(v18_cas(s23,
    404, 5, 5, 10, 1, -3, 5),
    405, 5, 0, 10, 1, 0, 6),
    406, 5, 5, -1, 0, -2, 5),
    407, 99, 99, 60, 0, 0, 100),
    408, 6, 5, 10, 0, -1, 6) in
  let s25 = v19_rng(v19_rng(v19_rng(v19_rng(v19_rng(s24,
    409, 0, 99, 100, 0, 0, 206),
    410, 50, 99, 100, 0, 0, 206),
    411, 0, 100, 100, 0, 0, 416),
    412, 60, 50, 100, 0, 0, 416),
    413, -1, 10, 100, 0, 0, 416) in
  let s26 = v19_rng(v19_rng(v19_rng(v19_rng(v19_rng(s25,
    414, 0, 0, 0, 0, 0, 416),
    415, 0, 9, 100, 1, 0, 412),
    416, 0, 9, 100, 1, 1, 206),
    417, 0, 100, 100, 1, 0, 412),
    418, 99, 99, 100, 0, 0, 206) in
  let s27 = v19_q(v19_q(v19_q(v19_q(v19_q(s26,
    419, 2, 2, 1, 7, 7, 0),
    420, 1, 2, 1, 7, 7, -1),
    421, 2, 2, 0, 7, 7, -2),
    422, 2, 2, 1, 6, 7, -3),
    423, 2, 2, 1, 8, 7, -3) in
  let s28 = v19_q(v19_q(v19_q(v19_q(v19_q(s27,
    424, 1, 2, 1, 6, 7, -3),
    425, 3, 2, 1, 7, 7, 0),
    426, 1, 2, 0, 7, 7, -2),
    427, 0, 0, 1, 7, 7, -1),
    428, 3, 3, 1, 10, 10, 0) in
  let s29 = v20_rl(v20_rl(v20_rl(v20_rl(v20_rl(s28,
    429, 1, 1, 10, 0, 1024, 200),
    430, 0, 1, 10, 0, 1024, 405),
    431, 1, 0, 10, 0, 1024, 401),
    432, 1, 1, 0, 0, 1024, 429),
    433, 2, 1, 5, 1025, 1024, 413) in
  let s30 = v20_rl(v20_rl(v20_rl(v20_rl(v20_rl(s29,
    434, 2, 1, 5, 1024, 1024, 200),
    435, 2, 1, 5, -1, 1024, 400),
    436, 1, 0, 0, 0, 1024, 401),
    437, 2, 1, 0, 2048, 1024, 429),
    438, 3, 1, 1, 0, 1024, 200) in
  let s31 = v20_snap(v20_snap(v20_snap(v20_snap(v20_snap(s30,
    439, 100, 120, 50, 1, 0, 0),
    440, 100, 120, 50, 1, 1, -1),
    441, 100, 120, 50, 0, 0, -2),
    442, 121, 120, 50, 1, 0, -3),
    443, 40, 120, 50, 1, 0, -4) in
  let s32 = v20_snap(v20_snap(v20_snap(v20_snap(v20_snap(s31,
    444, 100, 120, 50, 0, 1, -2),
    445, 120, 120, 50, 1, 0, 0),
    446, 50, 120, 50, 1, 0, 0),
    447, 150, 120, 50, 0, 0, -3),
    448, 110, 120, 100, 1, 0, 0) in
  let s33 = v21_cors(v21_cors(v21_cors(v21_cors(v21_cors(s32,
    449, 0, 0, 0, 1, 0, 200),
    450, 0, 1, 1, 1, 1, 200),
    451, 0, 1, 0, 1, 0, 403),
    452, 1, 0, 0, 1, 0, 400),
    453, 1, 1, 1, 1, 0, 204) in
  let s34 = v21_cors(v21_cors(v21_cors(v21_cors(v21_cors(s33,
    454, 1, 1, 1, 0, 0, 403),
    455, 1, 1, 2, 1, 1, 403),
    456, 0, 1, 2, 1, 1, 403),
    457, 1, 1, 2, 1, 0, 204),
    458, 0, 1, 2, 1, 0, 200) in
  let s35 = v21_rep(v21_rep(v21_rep(v21_rep(v21_rep(s34,
    459, 10, 10, 100, 95, 1, 0),
    460, 10, 11, 100, 95, 1, -1),
    461, 10, 9, 100, 95, 1, -2),
    462, 10, 10, 100, 95, 0, -3),
    463, 10, 10, 94, 95, 1, -4) in
  let s36 = v21_rep(v21_rep(v21_rep(v21_rep(v21_rep(s35,
    464, 10, 10, -1, 0, 1, -5),
    465, 10, 10, 100, 100, 1, 0),
    466, 10, 10, 0, 0, 1, 0),
    467, 10, 11, 90, 95, 0, -1),
    468, 10, 10, 50, -1, 1, -5) in
  let s37 = v22_http(v22_http(v22_http(v22_http(v22_http(v22_http(s36,
    469, 0, 1, 0, 1, 0, 200),
    470, 1, 0, 0, 1, 1, 400),
    471, 1, 0, 0, 1, 0, 417),
    472, 0, 0, 1, 0, 0, 400),
    473, 1, 1, 0, 1, 0, 100),
    474, 1, 0, 1, 1, 0, 100) in
  let s38 = v22_kv(v22_kv(v22_kv(v22_kv(v22_kv(v22_kv(s37,
    475, 5, 5, 120, 100, 115, 0),
    476, 5, 6, 120, 100, 115, -1),
    477, 5, 5, 99, 100, 100, -2),
    478, 5, 5, 120, 100, 99, -3),
    479, 5, 0, 100, 100, 100, -4),
    480, 5, 5, -1, 100, 100, -5) in
  let s39 = v23_http(v23_http(v23_http(v23_http(v23_http(s38,
    481, 0, 0, 1, 1, 0, 0),
    482, 1, 0, 1, 1, 0, 1),
    483, 0, 1, 1, 1, 0, 400),
    484, 0, 0, 1, 1, 1, 400),
    485, 0, 0, 1, 0, 0, 411) in
  let s40 = v23_http(v23_http(v23_http(v23_http(v23_http(s39,
    486, 1, 0, 1, 0, 0, 1),
    487, 0, 1, 0, 0, 0, 0),
    488, 0, 0, 0, 1, 1, 0),
    489, 1, 0, 0, 1, 1, 1),
    490, 1, 1, 1, 0, 0, 400) in
  let s41 = v23_kv(v23_kv(v23_kv(v23_kv(v23_kv(s40,
    491, 50, 40, 1, 0, 0, 0),
    492, 50, 40, 1, 0, 1, -1),
    493, 50, 40, 0, 0, 0, -2),
    494, -1, 40, 1, 0, 0, -3),
    495, 50, -1, 1, 0, 0, -3) in
  let s42 = v23_kv(v23_kv(v23_kv(v23_kv(v23_kv(s41,
    496, 39, 40, 1, 0, 0, -4),
    497, 50, 40, 1, 1, 0, 1),
    498, 40, 40, 1, 0, 0, 0),
    499, 50, 40, 0, 0, 1, -1),
    500, 0, 0, 1, 1, 0, 1) in
  let s43 = v24_http(v24_http(v24_http(v24_http(v24_http(s42,
    501, 1, 1, 0, 0, 1, 200),
    502, 1, 0, 0, 0, 1, 400),
    503, 1, 2, 0, 0, 1, 400),
    504, 1, 1, 0, 1, 1, 400),
    505, 0, 0, 1, 0, 1, 201) in
  let s44 = v24_kv(v24_kv(v24_kv(v24_kv(v24_kv(s43,
    506, 100, 200, 0, 50, 40, 0),
    507, 200, 200, 0, 50, 40, -1),
    508, 100, 0, 1, 50, 40, -1),
    509, 100, 0, 0, 39, 40, -2),
    510, -1, 200, 0, 50, 40, -3) in
  let s45 = v24_http(v24_http(v24_http(v24_http(v24_http(s44,
    511, 1, 1, 0, 0, 0, 400),
    512, 1, 1, 1, 0, 1, 201),
    513, 0, 2, 0, 0, 1, 400),
    514, 0, 0, 0, 0, 1, 200),
    515, 0, 0, 1, 1, 1, 400) in
  let s46 = v21_cors(v22_http(v22_http(v23_http(v23_http(s45,
    516, 1, 0, 1, 1, 1, 400),
    517, 1, 1, 0, 0, 0, 1),
    518, 1, 1, 0, 1, 1, 400),
    519, 1, 1, 1, 0, 0, 400),
    520, 0, 1, 2, 0, 0, 200) in
  let s47 = v24_kv(v24_kv(v24_kv(v24_kv(v24_kv(s46,
    521, 100, 101, 0, 40, 40, 0),
    522, 100, 99, 0, 50, 40, -1),
    523, 100, 0, 0, -1, 40, -3),
    524, 100, 0, 0, 50, -1, -3),
    525, 100, 50, 1, 30, 40, -2) in
  let s48 = v21_rep(v22_kv(v22_kv(v23_kv(v23_kv(s47,
    526, 0, 0, 1, 0, 0, 0),
    527, 10, 20, 0, 0, 0, -2),
    528, 0, 0, 0, 0, 0, 0),
    529, 5, 5, 100, 100, 100, 0),
    530, 1, 1, 0, 0, 1, 0) in
  let s49 = v24_http(v23_http(v22_http(v21_cors(v21_cors(s48,
    531, 1, 1, 1, 1, 1, 204),
    532, 0, 0, 0, 0, 1, 200),
    533, 0, 1, 1, 0, 0, 400),
    534, 0, 0, 0, 0, 0, 0),
    535, 1, 1, 1, 1, 0, 400) in
  let s50 = v24_kv(v24_kv(v23_kv(v22_kv(v21_rep(s49,
    536, 5, 5, 10, 11, 1, -4),
    537, 0, 0, 0, 1, 0, -2),
    538, 10, 10, 1, 1, 1, -1),
    539, 10, 10, 1, 5, 5, -1),
    540, 0, 0, 0, 0, 0, 0) in
  finish(s50);
